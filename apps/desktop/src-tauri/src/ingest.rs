use crate::{api, errcode::coded, managed, stack, store, AppState};
use std::{
    fs,
    path::{Path, PathBuf},
    process::Stdio,
    sync::Arc,
};
use tokio::sync::Notify;
use tauri::{AppHandle, Emitter, State};

pub fn common_parent(files: &[PathBuf]) -> PathBuf {
    let mut base = files[0].parent().map(Path::to_path_buf).unwrap_or_default();
    while !files.iter().all(|f| f.starts_with(&base)) {
        base.pop();
    }
    base
}

pub fn stage_files(files: &[PathBuf], dest: &Path) -> std::io::Result<()> {
    let base = common_parent(files);
    for f in files {
        let target = dest.join(f.strip_prefix(&base).expect("below common parent"));
        fs::create_dir_all(target.parent().expect("has parent"))?;
        fs::copy(f, target)?;
    }
    Ok(())
}

pub fn cli_parts(cli: Option<&str>, checkout: Option<&str>) -> Result<Vec<String>, String> {
    match (cli, checkout) {
        (Some(c), _) if !c.trim().is_empty() => Ok(c.split_whitespace().map(String::from).collect()),
        (_, Some(co)) => Ok(["uv", "run", "--project", co, "sandman"].map(String::from).to_vec()),
        _ => Err("set the CLI command in the project settings".into()),
    }
}

pub fn build_command(
    cli: Option<&str>,
    checkout: Option<&str>,
    project: &str,
    mode: &str,
    revision: Option<&str>,
    no_review: bool,
    dir: &str,
) -> Result<(String, Vec<String>), String> {
    let mut parts = cli_parts(cli, checkout)?;
    parts.extend(["ingest", "--project", project, "--mode", mode].map(String::from));
    if let Some(r) = revision {
        parts.push(format!("--revision={r}"));
    }
    if no_review {
        parts.push("--no-review".into());
    }
    parts.extend(["--".to_string(), dir.to_string()]);
    Ok((parts.remove(0), parts))
}

pub fn container_url(url: &str) -> String {
    let rewritten = url::Url::parse(url).ok().filter(|u| matches!(u.host_str(), Some("localhost" | "127.0.0.1" | "[::1]"))).and_then(|mut u| {
        u.set_host(Some("host.docker.internal")).ok()?;
        Some(u.as_str().trim_end_matches('/').to_string())
    });
    rewritten.unwrap_or_else(|| url.to_string())
}

pub fn build_managed_command(
    version: &str,
    url: &str,
    project: &str,
    mode: &str,
    revision: Option<&str>,
    no_review: bool,
    dir: &str,
) -> Result<(String, Vec<String>), String> {
    if dir.contains(':') {
        return Err(coded("ingest_path_colon", serde_json::json!({}), "The folder path must not contain a colon."));
    }
    let mut parts: Vec<String> = ["run", "--rm", "-v"].map(String::from).to_vec();
    parts.extend([
        format!("{dir}:/ingest:ro"),
        "-e".into(),
        "SANDMAN_TOKEN".into(),
        "-e".into(),
        format!("SANDMAN_URL={}", container_url(url)),
        "--add-host".into(),
        "host.docker.internal:host-gateway".into(),
        format!("sandman/cli:{version}"),
        "ingest".into(),
        "--project".into(),
        project.into(),
        "--mode".into(),
        mode.into(),
    ]);
    if let Some(r) = revision {
        parts.push(format!("--revision={r}"));
    }
    if no_review {
        parts.push("--no-review".into());
    }
    parts.extend(["--".to_string(), "/ingest".to_string()]);
    Ok(("docker".into(), parts))
}

pub fn missing_project(tail: &str) -> Option<String> {
    tail.lines().filter(|l| l.contains("404")).find_map(|l| {
        let rest = &l[l.find("project ")? + "project ".len()..];
        let (name, _) = rest.split_once(" not found")?;
        (!name.is_empty() && name.chars().all(|c| c.is_ascii_alphanumeric() || c == '-')).then(|| name.to_string())
    })
}

async fn ensure_cli_image(app: &AppHandle, checkout: &str, version: &str) -> Result<(), String> {
    let present = stack::command("docker").args(managed::cli_inspect_args(version)).stdout(Stdio::null()).stderr(Stdio::null()).status().await.is_ok_and(|s| s.success());
    if present {
        return Ok(());
    }
    let mut build = stack::command("docker");
    build.args(managed::cli_build_args(version)).current_dir(checkout);
    let run = stack::run_streamed(app, "ingest-log", build, None).await?;
    match run.code {
        0 => Ok(()),
        code => Err(coded("cli_build_failed", serde_json::json!({"code": code, "tail": run.tail}), format!("Building the CLI image failed with exit code {code}.\n{}", run.tail))),
    }
}

#[tauri::command]
pub async fn ingest(
    app: AppHandle,
    state: State<'_, AppState>,
    project_id: String,
    paths: Vec<String>,
    mode: String,
    revision: Option<String>,
    no_review: Option<bool>,
) -> Result<i32, String> {
    if !matches!(mode.as_str(), "full" | "partial") {
        return Err("mode must be full or partial".into());
    }
    let revision = revision.filter(|r| !r.trim().is_empty());
    if revision.as_deref().is_some_and(|r| r.len() > 200 || r.chars().any(char::is_control)) {
        return Err("invalid revision".into());
    }
    let project = store::find(&state.dir, &project_id)?;
    let token = api::token(&state, &project_id)?;
    let paths: Vec<PathBuf> = paths.iter().map(fs::canonicalize).collect::<Result<_, _>>().map_err(|e| format!("path: {e}"))?;
    let stage = tempfile::tempdir().map_err(|e| e.to_string())?;
    let (dir, mode) = match paths.as_slice() {
        [] => return Err("no path given".into()),
        [d] if d.is_dir() => (d.clone(), mode),
        files if files.iter().all(|f| f.is_file()) => {
            stage_files(files, stage.path()).map_err(|e| e.to_string())?;
            (stage.path().to_path_buf(), "partial".to_string())
        }
        _ => return Err("pick one folder or one or more files".into()),
    };
    let no_review = no_review.unwrap_or(false) || dir == stage.path();
    let managed_checkout = project.checkout.as_deref().filter(|c| project.managed && project.cli_command.is_none() && stack::is_managed(c));
    let managed_version = managed_checkout.map(managed::version).transpose()?;
    if let (Some(c), Some(v)) = (managed_checkout, &managed_version) {
        stack::require_docker().await?;
        ensure_cli_image(&app, c, v).await?;
    }
    let (program, args) = match &managed_version {
        Some(v) => build_managed_command(v, &project.url, &project_id, &mode, revision.as_deref(), no_review, &dir.to_string_lossy())?,
        None => build_command(
            project.cli_command.as_deref(),
            project.checkout.as_deref(),
            &project_id,
            &mode,
            revision.as_deref(),
            no_review,
            &dir.to_string_lossy(),
        )?,
    };
    let _ = app.emit("ingest-log", format!("$ {program} {}", args.join(" ")));
    let mut cmd = stack::command(&program);
    cmd.args(args).env("SANDMAN_TOKEN", token).env("SANDMAN_URL", &project.url);
    if let Some(c) = project.checkout.as_deref().filter(|_| managed_checkout.is_none()) {
        cmd.current_dir(c);
    }
    let cancel = Arc::new(Notify::new());
    state.ingests.lock().unwrap().insert(project_id.clone(), cancel.clone());
    let run = stack::run_streamed(&app, "ingest-log", cmd, Some(cancel)).await;
    state.ingests.lock().unwrap().remove(&project_id);
    let run = run?;
    match missing_project(&run.tail).filter(|_| run.code != 0) {
        Some(name) => Err(coded("ingest_project_missing", serde_json::json!({"project": name}), format!("Project '{name}' does not exist on the server."))),
        None => Ok(run.code),
    }
}

#[tauri::command]
pub fn ingest_cancel(state: State<'_, AppState>, project_id: String) {
    if let Some(n) = state.ingests.lock().unwrap().get(&project_id) {
        n.notify_one();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn staged_layout_keeps_paths_below_common_parent() {
        let src = tempfile::tempdir().unwrap();
        let a = src.path().join("docs/a.md");
        let b = src.path().join("docs/sub/b.md");
        fs::create_dir_all(b.parent().unwrap()).unwrap();
        fs::write(&a, "a").unwrap();
        fs::write(&b, "b").unwrap();
        let dest = tempfile::tempdir().unwrap();
        stage_files(&[a.clone(), b], dest.path()).unwrap();
        assert_eq!(fs::read_to_string(dest.path().join("a.md")).unwrap(), "a");
        assert_eq!(fs::read_to_string(dest.path().join("sub/b.md")).unwrap(), "b");
        let one = tempfile::tempdir().unwrap();
        stage_files(&[a], one.path()).unwrap();
        assert!(one.path().join("a.md").is_file());
    }

    #[test]
    fn builds_uv_and_custom_commands() {
        let (p, a) = build_command(None, Some("/co"), "demo", "full", Some("abc"), false, "/dir").unwrap();
        assert_eq!(p, "uv");
        assert_eq!(a.join(" "), "run --project /co sandman ingest --project demo --mode full --revision=abc -- /dir");
        let (p, a) = build_command(Some("uvx  sandman"), None, "demo", "partial", None, true, "/d").unwrap();
        assert_eq!((p.as_str(), a.join(" ")), ("uvx", "sandman ingest --project demo --mode partial --no-review -- /d".to_string()));
        assert!(build_command(None, None, "demo", "full", None, false, "/d").is_err());
    }

    #[test]
    fn builds_managed_docker_command_without_token_in_argv() {
        let (p, a) = build_managed_command("1.2.3", "http://127.0.0.1:8080", "demo", "full", Some("abc"), true, "/data/docs").unwrap();
        assert_eq!(p, "docker");
        assert_eq!(
            a.join(" "),
            "run --rm -v /data/docs:/ingest:ro -e SANDMAN_TOKEN -e SANDMAN_URL=http://host.docker.internal:8080 --add-host host.docker.internal:host-gateway sandman/cli:1.2.3 ingest --project demo --mode full --revision=abc --no-review -- /ingest"
        );
        assert!(!a.iter().any(|x| x.contains("secret-token")));
        assert!(build_managed_command("1", "http://x", "d", "full", None, false, "/a:b").is_err());
    }

    #[test]
    fn finds_the_missing_project_in_cli_output() {
        let tail = "Review: nothing to review.\nsandman: POST /v1/projects/teastore/ingestions/check: 404 {\"detail\":\"project teastore not found\"}";
        assert_eq!(missing_project(tail), Some("teastore".to_string()));
        assert_eq!(missing_project("sandman: 500 project x not found"), None);
        assert_eq!(missing_project("404 ingestion abc not found"), None);
        assert_eq!(missing_project("all fine"), None);
    }

    #[test]
    fn rewrites_loopback_urls_for_containers() {
        assert_eq!(container_url("http://localhost:8080"), "http://host.docker.internal:8080");
        assert_eq!(container_url("http://127.0.0.1:8080"), "http://host.docker.internal:8080");
        assert_eq!(container_url("https://sandman.example"), "https://sandman.example");
    }
}
