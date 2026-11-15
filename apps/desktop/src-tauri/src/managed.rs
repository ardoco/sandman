use crate::{errcode::coded, env, stack, store, AppState};
use serde_json::json;
use std::{
    fs,
    path::{Component, Path, PathBuf},
};
use tauri::State;

pub const STACK_DIR: &str = ".sandman";
const COMPOSE_FILE: &str = "deploy/docker-compose.yml";

pub fn source_ref() -> String {
    std::env::var("SANDMAN_REF").ok().filter(|r| !r.is_empty()).unwrap_or_else(|| format!("v{}", env!("CARGO_PKG_VERSION")))
}

fn safe_token(s: &str) -> bool {
    !s.is_empty() && s.len() <= 128 && s.chars().all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_'))
}

pub fn tarball_url(reference: &str) -> Result<String, String> {
    if !safe_token(reference) {
        return Err(coded("download_failed", json!({"detail": "invalid ref"}), format!("The SANDMAN ref {reference:?} is invalid.")));
    }
    let is_tag = reference.strip_prefix('v').is_some_and(|r| r.starts_with(|c: char| c.is_ascii_digit()));
    let kind = if is_tag { "tags" } else { "heads" };
    Ok(format!("https://github.com/ardoco/sandman/archive/refs/{kind}/{reference}.tar.gz"))
}

pub fn download_args(url: &str, out: &Path) -> Vec<String> {
    ["--fail", "--silent", "--show-error", "--location", "--proto", "=https", "--retry", "2", "--output"]
        .map(String::from)
        .into_iter()
        .chain([out.to_string_lossy().into_owned(), url.to_string()])
        .collect()
}

pub fn download_failed(code: i32, url: &str, tail: &str) -> String {
    let hint = match code {
        22 => "HTTP error. The tag may not exist, or the repository is private.",
        6 | 7 => "Cannot reach github.com. Check the network connection.",
        28 => "The download timed out.",
        _ => "The download failed.",
    };
    coded("download_failed", json!({"code": code, "url": url, "hint": hint, "tail": tail}), format!("Cannot download {url} (curl exit code {code}). {hint}\n{tail}"))
}

fn bundle_invalid(detail: impl std::fmt::Display) -> String {
    coded("bundle_invalid", json!({"detail": detail.to_string()}), format!("The downloaded SANDMAN archive is invalid: {detail}"))
}

pub fn unpack(archive: &Path, dest: &Path, strip_first: bool) -> Result<(), String> {
    let file = fs::File::open(archive).map_err(bundle_invalid)?;
    let mut tar = tar::Archive::new(flate2::read::GzDecoder::new(file));
    for entry in tar.entries().map_err(bundle_invalid)? {
        let mut entry = entry.map_err(bundle_invalid)?;
        let kind = entry.header().entry_type();
        if kind.is_pax_global_extensions() || kind.is_pax_local_extensions() {
            continue;
        }
        let full = entry.path().map_err(bundle_invalid)?.into_owned();
        let rel: PathBuf = if strip_first { full.components().skip(1).collect() } else { full.clone() };
        if !full.components().all(|c| matches!(c, Component::Normal(_) | Component::CurDir)) {
            return Err(bundle_invalid(format!("unsafe path {}", full.display())));
        }
        if rel.as_os_str().is_empty() {
            continue;
        }
        let target = dest.join(&rel);
        if kind.is_dir() {
            fs::create_dir_all(&target).map_err(bundle_invalid)?;
        } else if kind.is_file() {
            if rel.starts_with("deploy/secrets") && target.exists() {
                continue;
            }
            if fs::symlink_metadata(&target).is_ok_and(|m| m.file_type().is_symlink()) {
                return Err(bundle_invalid(format!("symlink at {}", rel.display())));
            }
            fs::create_dir_all(target.parent().ok_or_else(|| bundle_invalid("no parent"))?).map_err(bundle_invalid)?;
            entry.unpack(&target).map_err(bundle_invalid)?;
        } else {
            return Err(bundle_invalid(format!("unsupported entry {}", rel.display())));
        }
    }
    Ok(())
}

pub fn valid_folder(folder: &str) -> Result<PathBuf, String> {
    let p = Path::new(folder);
    if folder.chars().any(char::is_control) || !p.is_absolute() {
        return Err(coded("folder_invalid", json!({"detail": "absolute path required"}), "The folder must be an absolute path without control characters."));
    }
    Ok(p.to_path_buf())
}

pub fn version(checkout: &str) -> Result<String, String> {
    let v = fs::read_to_string(Path::new(checkout).join("VERSION")).map_err(bundle_invalid)?;
    let v = v.trim();
    if v.is_empty() || v.len() > 128 || !v.chars().all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_')) {
        return Err(bundle_invalid("VERSION has an invalid value"));
    }
    Ok(v.to_string())
}

pub fn corenlp_mode(checkout: &str) -> String {
    std::env::var("SANDMAN_CORENLP_MODE")
        .ok()
        .filter(|m| !m.is_empty())
        .or_else(|| env::get_var(&env::read_text(&Path::new(checkout).join("deploy/.env")), "SANDMAN_CORENLP_MODE").filter(|m| !m.is_empty()))
        .unwrap_or_else(|| "remote".into())
}

pub fn compose_args(mode: &str, tail: &[&str]) -> Vec<String> {
    let mut a: Vec<String> = ["compose", "-f", COMPOSE_FILE].map(String::from).to_vec();
    if mode == "local" {
        a.extend(["--profile", "corenlp-local"].map(String::from));
    }
    a.extend(tail.iter().map(|s| s.to_string()));
    a
}

pub fn up_args(mode: &str) -> Vec<String> {
    compose_args(mode, &["up", "-d", "--build"])
}

pub fn down_args(mode: &str) -> Vec<String> {
    compose_args(mode, &["down"])
}

pub fn compose_env(version: &str, mode: &str) -> [(&'static str, String); 2] {
    [("SANDMAN_VERSION", version.to_string()), ("SANDMAN_CORENLP_MODE", mode.to_string())]
}

pub fn cli_image(version: &str) -> String {
    format!("sandman/cli:{version}")
}

pub fn cli_inspect_args(version: &str) -> Vec<String> {
    ["image".to_string(), "inspect".to_string(), cli_image(version)].to_vec()
}

pub fn cli_build_args(version: &str) -> Vec<String> {
    ["build", "-f", "tools/cli/Dockerfile", "-t"].map(String::from).into_iter().chain([cli_image(version), ".".to_string()]).collect()
}

pub async fn create(state: &AppState, mut project: store::Project, folder: &str) -> Result<store::Project, String> {
    let root = valid_folder(folder)?.join(STACK_DIR);
    let reference = source_ref();
    let url = tarball_url(&reference)?;
    fs::create_dir_all(&root).map_err(|e| coded("folder_invalid", json!({"detail": e.to_string()}), format!("Cannot create the folder: {e}")))?;
    let tmp = root.join(".download.tar.gz");
    let out = stack::command("curl").args(download_args(&url, &tmp)).output().await.map_err(|e| stack::spawn_error("curl", &e))?;
    if !out.status.success() {
        let _ = fs::remove_file(&tmp);
        return Err(download_failed(out.status.code().unwrap_or(-1), &url, String::from_utf8_lossy(&out.stderr).trim()));
    }
    let unpacked = unpack(&tmp, &root, true);
    let _ = fs::remove_file(&tmp);
    unpacked?;
    fs::write(root.join("VERSION"), format!("{reference}\n")).map_err(bundle_invalid)?;
    project.mode = "local".into();
    project.managed = true;
    project.checkout = Some(root.to_string_lossy().into_owned());
    store::validate(&mut project)?;
    project.last_used = store::now();
    store::upsert(&state.dir, project.clone())?;
    Ok(project)
}

#[tauri::command]
pub async fn create_managed_project(state: State<'_, AppState>, project: store::Project, folder: String) -> Result<store::Project, String> {
    create(&state, project, &folder).await
}

#[cfg(test)]
mod tests {
    use super::*;

    fn archive(path: &Path, build: impl FnOnce(&mut tar::Builder<flate2::write::GzEncoder<fs::File>>)) {
        let enc = flate2::write::GzEncoder::new(fs::File::create(path).unwrap(), flate2::Compression::fast());
        let mut b = tar::Builder::new(enc);
        build(&mut b);
        b.into_inner().unwrap().finish().unwrap();
    }

    fn add(b: &mut tar::Builder<flate2::write::GzEncoder<fs::File>>, name: &str, data: &[u8]) {
        let mut h = tar::Header::new_gnu();
        h.set_size(data.len() as u64);
        h.set_mode(0o644);
        h.set_cksum();
        b.append_data(&mut h, name, data).unwrap();
    }

    #[test]
    fn unpacks_and_keeps_existing_secrets() {
        let d = tempfile::tempdir().unwrap();
        let tgz = d.path().join("s.tar.gz");
        archive(&tgz, |b| {
            add(b, "VERSION", b"1.2.3\n");
            add(b, "deploy/docker-compose.yml", b"services: {}");
            add(b, "deploy/secrets/gateway.env", b"bundle");
        });
        let dest = d.path().join(".sandman");
        fs::create_dir_all(dest.join("deploy/secrets")).unwrap();
        fs::write(dest.join("deploy/secrets/gateway.env"), "mine").unwrap();
        unpack(&tgz, &dest, false).unwrap();
        assert!(dest.join("deploy/docker-compose.yml").is_file());
        assert_eq!(fs::read_to_string(dest.join("deploy/secrets/gateway.env")).unwrap(), "mine");
        assert_eq!(version(dest.to_str().unwrap()).unwrap(), "1.2.3");
        assert!(store::valid_checkout(dest.to_str().unwrap()).is_ok());
    }

    #[test]
    fn rejects_traversal_absolute_and_symlinks() {
        let d = tempfile::tempdir().unwrap();
        for (i, name) in ["../evil", "/abs"].iter().enumerate() {
            let tgz = d.path().join(format!("{i}.tar.gz"));
            archive(&tgz, |b| {
                let mut h = tar::Header::new_gnu();
                h.set_size(1);
                h.set_mode(0o644);
                let raw = h.as_old_mut();
                raw.name[..name.len()].copy_from_slice(name.as_bytes());
                h.set_cksum();
                b.append(&h, &b"x"[..]).unwrap();
            });
            let dest = d.path().join(format!("dest{i}"));
            fs::create_dir_all(&dest).unwrap();
            assert!(unpack(&tgz, &dest, false).is_err(), "{name}");
            assert!(unpack(&tgz, &dest, true).is_err(), "{name}");
        }
        assert!(!d.path().join("evil").exists());
        let tgz = d.path().join("link.tar.gz");
        archive(&tgz, |b| {
            let mut h = tar::Header::new_gnu();
            h.set_entry_type(tar::EntryType::Symlink);
            h.set_size(0);
            b.append_link(&mut h, "link", "/etc/passwd").unwrap();
        });
        let dest = d.path().join("destl");
        fs::create_dir_all(&dest).unwrap();
        assert!(unpack(&tgz, &dest, false).is_err());
    }

    #[test]
    fn rejects_bad_folders_and_versions() {
        assert!(valid_folder("relative/dir").is_err());
        assert!(valid_folder("/tmp/a\nb").is_err());
        assert!(valid_folder("/tmp/ok").is_ok());
        let d = tempfile::tempdir().unwrap();
        fs::write(d.path().join("VERSION"), "1.0; rm -rf").unwrap();
        assert!(version(d.path().to_str().unwrap()).is_err());
        fs::write(d.path().join("VERSION"), "1.0+abc").unwrap();
        assert!(version(d.path().to_str().unwrap()).is_err());
    }

    #[test]
    fn builds_compose_commands() {
        assert_eq!(up_args("remote").join(" "), "compose -f deploy/docker-compose.yml up -d --build");
        assert_eq!(up_args("local").join(" "), "compose -f deploy/docker-compose.yml --profile corenlp-local up -d --build");
        assert_eq!(down_args("local").join(" "), "compose -f deploy/docker-compose.yml --profile corenlp-local down");
        assert_eq!(down_args("remote").join(" "), "compose -f deploy/docker-compose.yml down");
        assert_eq!(compose_env("1.2.3", "remote")[0], ("SANDMAN_VERSION", "1.2.3".to_string()));
    }

    #[test]
    fn builds_cli_image_commands() {
        assert_eq!(cli_inspect_args("v1.2.3").join(" "), "image inspect sandman/cli:v1.2.3");
        assert_eq!(cli_build_args("v1.2.3").join(" "), "build -f tools/cli/Dockerfile -t sandman/cli:v1.2.3 .");
    }

    #[test]
    fn builds_download_url_and_curl_args() {
        assert_eq!(tarball_url("v0.1.0").unwrap(), "https://github.com/ardoco/sandman/archive/refs/tags/v0.1.0.tar.gz");
        assert_eq!(tarball_url("develop").unwrap(), "https://github.com/ardoco/sandman/archive/refs/heads/develop.tar.gz");
        assert!(tarball_url("a/b").is_err());
        assert!(tarball_url("").is_err());
        let a = download_args("https://x/y.tar.gz", Path::new("/t/d.tgz"));
        assert_eq!(a.join(" "), "--fail --silent --show-error --location --proto =https --retry 2 --output /t/d.tgz https://x/y.tar.gz");
        assert!(download_failed(22, "https://x", "404").contains("private"));
        assert!(download_failed(22, "https://x", "404").contains("download_failed"));
    }

    #[test]
    fn default_ref_is_the_app_version_and_env_overrides_it() {
        if std::env::var("SANDMAN_REF").is_err() {
            assert_eq!(source_ref(), format!("v{}", env!("CARGO_PKG_VERSION")));
        }
    }

    #[test]
    fn strips_the_top_level_directory() {
        let d = tempfile::tempdir().unwrap();
        let tgz = d.path().join("s.tar.gz");
        archive(&tgz, |b| {
            let mut h = tar::Header::new_gnu();
            h.set_entry_type(tar::EntryType::Directory);
            h.set_size(0);
            h.set_mode(0o755);
            b.append_data(&mut h, "sandman-0.1.0/", &b""[..]).unwrap();
            add(b, "sandman-0.1.0/deploy/docker-compose.yml", b"services: {}");
            add(b, "sandman-0.1.0/deploy/secrets/gateway.env", b"bundle");
        });
        let dest = d.path().join(".sandman");
        fs::create_dir_all(dest.join("deploy/secrets")).unwrap();
        fs::write(dest.join("deploy/secrets/gateway.env"), "mine").unwrap();
        unpack(&tgz, &dest, true).unwrap();
        assert!(dest.join("deploy/docker-compose.yml").is_file());
        assert!(!dest.join("sandman-0.1.0").exists());
        assert_eq!(fs::read_to_string(dest.join("deploy/secrets/gateway.env")).unwrap(), "mine");
    }

    #[test]
    fn reads_corenlp_mode_from_dotenv() {
        let d = tempfile::tempdir().unwrap();
        fs::create_dir_all(d.path().join("deploy")).unwrap();
        fs::write(d.path().join("deploy/.env"), "SANDMAN_CORENLP_MODE=local\n").unwrap();
        if std::env::var("SANDMAN_CORENLP_MODE").is_err() {
            assert_eq!(corenlp_mode(d.path().to_str().unwrap()), "local");
        }
    }
}
