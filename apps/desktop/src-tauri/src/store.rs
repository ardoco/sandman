use crate::errcode::coded;
use serde::{Deserialize, Serialize};
use serde_json::json;
use std::{
    collections::{BTreeMap, BTreeSet},
    fs,
    sync::Mutex,
    path::{Path, PathBuf},
    time::{SystemTime, UNIX_EPOCH},
};

pub const SERVICE: &str = "sandman-desktop";
pub const LOCAL_URL: &str = "http://127.0.0.1:8080";

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Project {
    pub id: String,
    pub name: String,
    pub mode: String,
    pub url: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub checkout: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub cli_command: Option<String>,
    #[serde(default, skip_serializing_if = "std::ops::Not::not")]
    pub managed: bool,
    #[serde(default)]
    pub last_used: u64,
}

pub fn valid_slug(id: &str) -> bool {
    let b = id.as_bytes();
    (2..=63).contains(&b.len())
        && (b[0].is_ascii_lowercase() || b[0].is_ascii_digit())
        && b.iter().all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || *c == b'-')
}

fn is_loopback(host: &str) -> bool {
    matches!(host, "localhost" | "127.0.0.1" | "[::1]" | "::1")
}

pub fn valid_url(raw: &str) -> Result<(String, Option<String>), String> {
    let u = url::Url::parse(raw.trim()).map_err(|e| coded("url_invalid", json!({"detail": e.to_string()}), format!("invalid URL: {e}")))?;
    if !matches!(u.scheme(), "http" | "https") {
        return Err(coded("url_scheme", json!({}), "URL must use http or https"));
    }
    let host = u.host_str().ok_or_else(|| coded("url_host", json!({}), "URL has no host"))?;
    if !u.username().is_empty() || u.password().is_some() || u.query().is_some() || u.fragment().is_some() {
        return Err(coded("url_extras", json!({}), "URL must not contain credentials, a query or a fragment"));
    }
    let warning = (u.scheme() == "http" && !is_loopback(host))
        .then(|| coded("url_insecure", json!({}), "The token is sent without encryption. Use https for a remote system."));
    Ok((u.as_str().trim_end_matches('/').to_string(), warning))
}

pub fn valid_checkout(path: &str) -> Result<PathBuf, String> {
    let p = fs::canonicalize(path).map_err(|e| coded("checkout_path", json!({"detail": e.to_string()}), format!("checkout path: {e}")))?;
    if !p.join("deploy/docker-compose.yml").is_file() {
        return Err(coded("checkout_compose", json!({}), "checkout must contain deploy/docker-compose.yml"));
    }
    Ok(p)
}

pub fn parse_semver(v: &str) -> Option<(u64, u64, u64)> {
    let mut parts = v.trim().split('.').map(|p| p.split(|c: char| !c.is_ascii_digit()).next().filter(|d| !d.is_empty())?.parse::<u64>().ok());
    Some((parts.next()??, parts.next()??, parts.next()??))
}

pub fn checkout_version(checkout: &Path) -> Option<String> {
    fs::read_to_string(checkout.join("pyproject.toml"))
        .ok()?
        .lines()
        .find_map(|l| l.strip_prefix("version")?.trim_start().strip_prefix('=').map(|v| v.trim().trim_matches('"').to_string()))
}

pub fn check_version(found: Option<&str>, required: &str) -> Result<(), String> {
    match (found.and_then(parse_semver), parse_semver(required)) {
        (Some(f), Some(r)) if f < r => Err(coded(
            "checkout_outdated",
            json!({"found": found, "required": required}),
            format!("The checkout has version {}, but the app needs {required} or newer.", found.unwrap_or_default()),
        )),
        _ => Ok(()),
    }
}

fn no_control(s: &str) -> bool {
    !s.chars().any(char::is_control)
}

pub fn validate(p: &mut Project) -> Result<Option<String>, String> {
    if !valid_slug(&p.id) {
        return Err(coded("project_id", json!({}), "project id must match ^[a-z0-9][a-z0-9-]{1,62}$"));
    }
    if p.name.trim().is_empty() || p.name.len() > 100 || !no_control(&p.name) {
        return Err(coded("project_name", json!({}), "project name must have 1 to 100 characters"));
    }
    if p.cli_command.as_deref().is_some_and(|c| !no_control(c)) {
        return Err(coded("cli_control", json!({}), "CLI command must not contain control characters"));
    }
    p.cli_command = p.cli_command.take().filter(|c| !c.trim().is_empty());
    match p.mode.as_str() {
        "local" => {
            let c = valid_checkout(p.checkout.as_deref().ok_or_else(|| coded("checkout_needed", json!({}), "local project needs a checkout"))?)?;
            if !p.managed {
                check_version(checkout_version(&c).as_deref(), env!("CARGO_PKG_VERSION"))?;
            }
            p.checkout = Some(c.to_string_lossy().into_owned());
            p.url = LOCAL_URL.into();
            Ok(None)
        }
        "remote" => {
            let (url, warning) = valid_url(&p.url)?;
            p.url = url;
            p.checkout = p.checkout.take().filter(|c| valid_checkout(c).is_ok());
            p.managed = false;
            Ok(warning)
        }
        _ => Err(coded("mode_invalid", json!({}), "mode must be local or remote")),
    }
}

pub fn now() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0)
}

pub fn load_projects(dir: &Path) -> Result<Vec<Project>, String> {
    match fs::read_to_string(dir.join("projects.json")) {
        Ok(s) => serde_json::from_str(&s).map_err(|e| format!("projects.json: {e}")),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(vec![]),
        Err(e) => Err(e.to_string()),
    }
}

pub fn write_json<T: Serialize>(dir: &Path, name: &str, v: &T) -> Result<(), String> {
    fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    let s = serde_json::to_string_pretty(v).map_err(|e| e.to_string())?;
    fs::write(dir.join(name), s).map_err(|e| e.to_string())
}

pub fn upsert(dir: &Path, p: Project) -> Result<(), String> {
    let mut list = load_projects(dir)?;
    list.retain(|x| x.id != p.id);
    list.push(p);
    list.sort_by(|a, b| b.last_used.cmp(&a.last_used));
    write_json(dir, "projects.json", &list)
}

pub fn remove(dir: &Path, id: &str) -> Result<(), String> {
    let mut list = load_projects(dir)?;
    list.retain(|x| x.id != id);
    write_json(dir, "projects.json", &list)
}

pub fn forget_system(list: &[Project], url: &str) -> (Vec<Project>, Vec<String>) {
    let gone = |p: &Project| p.mode == "remote" && p.url == url;
    let ids = list.iter().filter(|p| gone(p)).map(|p| p.id.clone()).collect();
    (list.iter().filter(|p| !gone(p)).cloned().collect(), ids)
}

pub fn find(dir: &Path, id: &str) -> Result<Project, String> {
    load_projects(dir)?.into_iter().find(|p| p.id == id).ok_or_else(|| format!("unknown project {id}"))
}

#[derive(Serialize, Deserialize, Default, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Defaults {
    #[serde(default)]
    pub selfhosted_llm_url: String,
    #[serde(default)]
    pub corenlp_mode: String,
}

pub fn load_defaults(dir: &Path) -> Defaults {
    fs::read_to_string(dir.join("defaults.json")).ok().and_then(|s| serde_json::from_str(&s).ok()).unwrap_or_default()
}

pub fn save_defaults(dir: &Path, d: &Defaults) -> Result<(), String> {
    write_json(dir, "defaults.json", d)
}

#[derive(Serialize, Deserialize, Default, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum Language {
    #[default]
    System,
    En,
    De,
}

#[derive(Serialize, Deserialize, Default, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum Theme {
    #[default]
    System,
    Light,
    Dark,
}

#[derive(Serialize, Deserialize, Default, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum FontSize {
    Small,
    #[default]
    Normal,
    Large,
}

fn lenient<'de, D, T>(d: D) -> Result<T, D::Error>
where
    D: serde::Deserializer<'de>,
    T: serde::de::DeserializeOwned + Default,
{
    Ok(serde_json::Value::deserialize(d)
        .ok()
        .and_then(|v| serde_json::from_value(v).ok())
        .unwrap_or_default())
}

#[derive(Serialize, Deserialize, Default, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct AppSettings {
    #[serde(default, deserialize_with = "lenient")]
    pub language: Language,
    #[serde(default, deserialize_with = "lenient")]
    pub theme: Theme,
    #[serde(default, deserialize_with = "lenient")]
    pub font_size: FontSize,
    #[serde(default)]
    pub default_checkout: String,
}

pub fn load_app_settings(dir: &Path) -> AppSettings {
    fs::read_to_string(dir.join("settings.json"))
        .ok()
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default()
}

pub fn save_app_settings(dir: &Path, s: &AppSettings) -> Result<(), String> {
    write_json(dir, "settings.json", s)
}

const BLOB: &str = "secrets";

trait Slot {
    fn read(&self, user: &str) -> Result<Option<String>, String>;
    fn write(&self, user: &str, value: &str) -> Result<(), String>;
    fn remove(&self, user: &str) -> Result<(), String>;
}

struct Native;

fn entry(user: &str) -> Result<keyring::Entry, String> {
    keyring::Entry::new(SERVICE, user).map_err(|e| format!("keychain: {e}"))
}

impl Slot for Native {
    fn read(&self, user: &str) -> Result<Option<String>, String> {
        match entry(user)?.get_password() {
            Ok(v) => Ok(Some(v)),
            Err(keyring::Error::NoEntry) => Ok(None),
            Err(e) => Err(format!("keychain: {e}")),
        }
    }
    fn write(&self, user: &str, value: &str) -> Result<(), String> {
        entry(user)?.set_password(value).map_err(|e| format!("keychain: {e}"))
    }
    fn remove(&self, user: &str) -> Result<(), String> {
        match entry(user)?.delete_credential() {
            Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
            Err(e) => Err(format!("keychain: {e}")),
        }
    }
}

struct Secrets {
    map: Option<BTreeMap<String, String>>,
    legacy_done: BTreeSet<String>,
}

impl Secrets {
    const fn new() -> Self {
        Self { map: None, legacy_done: BTreeSet::new() }
    }

    fn map<S: Slot>(&mut self, s: &S) -> Result<&mut BTreeMap<String, String>, String> {
        if self.map.is_none() {
            let m = match s.read(BLOB)? {
                Some(json) => serde_json::from_str(&json).map_err(|e| format!("keychain: {e}"))?,
                None => BTreeMap::new(),
            };
            self.map = Some(m);
        }
        Ok(self.map.as_mut().unwrap())
    }

    fn flush<S: Slot>(&mut self, s: &S) -> Result<(), String> {
        let json = serde_json::to_string(self.map(s)?).map_err(|e| e.to_string())?;
        s.write(BLOB, &json)
    }

    fn set<S: Slot>(&mut self, s: &S, user: &str, value: &str) -> Result<(), String> {
        let old = self.map(s)?.insert(user.to_string(), value.to_string());
        self.flush(s).inspect_err(|_| {
            let m = self.map.as_mut().unwrap();
            match old {
                Some(v) => m.insert(user.to_string(), v),
                None => m.remove(user),
            };
        })
    }

    fn get<S: Slot>(&mut self, s: &S, user: &str) -> Result<Option<String>, String> {
        if let Some(v) = self.map(s)?.get(user) {
            return Ok(Some(v.clone()));
        }
        if self.legacy_done.contains(user) {
            return Ok(None);
        }
        if let Some(v) = s.read(user)? {
            self.set(s, user, &v)?;
            s.remove(user)?;
            self.legacy_done.insert(user.to_string());
            return Ok(Some(v));
        }
        self.legacy_done.insert(user.to_string());
        Ok(None)
    }

    fn delete<S: Slot>(&mut self, s: &S, user: &str) -> Result<(), String> {
        if self.map(s)?.remove(user).is_some() {
            self.flush(s)?;
        }
        if self.legacy_done.insert(user.to_string()) {
            s.remove(user)?;
        }
        Ok(())
    }
}

static SECRETS: Mutex<Secrets> = Mutex::new(Secrets::new());

fn secrets() -> std::sync::MutexGuard<'static, Secrets> {
    SECRETS.lock().unwrap_or_else(|e| e.into_inner())
}

pub fn secret_set(user: &str, value: &str) -> Result<(), String> {
    secrets().set(&Native, user, value)
}

pub fn secret_get(user: &str) -> Result<Option<String>, String> {
    secrets().get(&Native, user)
}

pub fn secret_delete(user: &str) -> Result<(), String> {
    secrets().delete(&Native, user)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn project(id: &str, used: u64) -> Project {
        Project {
            id: id.into(),
            name: id.into(),
            mode: "remote".into(),
            url: "https://sandman.example".into(),
            checkout: None,
            cli_command: None,
            managed: false,
            last_used: used,
        }
    }

    #[test]
    fn store_round_trip_sorted_by_last_used() {
        let d = tempfile::tempdir().unwrap();
        upsert(d.path(), project("aa", 1)).unwrap();
        upsert(d.path(), project("bb", 5)).unwrap();
        upsert(d.path(), project("aa", 9)).unwrap();
        let ids: Vec<_> = load_projects(d.path()).unwrap().into_iter().map(|p| (p.id, p.last_used)).collect();
        assert_eq!(ids, vec![("aa".to_string(), 9), ("bb".to_string(), 5)]);
        remove(d.path(), "aa").unwrap();
        assert_eq!(load_projects(d.path()).unwrap().len(), 1);
        assert!(find(d.path(), "zz").is_err());
    }

    #[test]
    fn slug() {
        for ok in ["ab", "a-1", "0x"] {
            assert!(valid_slug(ok), "{ok}");
        }
        for bad in ["a", "-a", "A1", "a_b", "a b", "a\n", &"a".repeat(64)] {
            assert!(!valid_slug(bad), "{bad}");
        }
    }

    #[test]
    fn urls() {
        assert_eq!(valid_url("http://127.0.0.1:8080/").unwrap(), ("http://127.0.0.1:8080".into(), None));
        assert!(valid_url("http://sandman.example").unwrap().1.is_some());
        assert!(valid_url("https://sandman.example/x").unwrap().1.is_none());
        for bad in ["ftp://x.example", "file:///etc", "https://u:p@x.example", "https://x.example/?a=1", "nope"] {
            assert!(valid_url(bad).is_err(), "{bad}");
        }
    }

    #[test]
    fn checkout_needs_compose_file() {
        let d = tempfile::tempdir().unwrap();
        assert!(valid_checkout(d.path().to_str().unwrap()).is_err());
        fs::create_dir(d.path().join("deploy")).unwrap();
        fs::write(d.path().join("deploy/docker-compose.yml"), "").unwrap();
        assert!(valid_checkout(d.path().to_str().unwrap()).is_ok());
    }

    #[test]
    fn app_settings_defaults_and_round_trip() {
        let d = tempfile::tempdir().unwrap();
        let def = load_app_settings(d.path());
        assert_eq!(def, AppSettings::default());
        let set = AppSettings {
            language: Language::De,
            theme: Theme::Dark,
            font_size: FontSize::Large,
            default_checkout: "/work/sandman".into(),
        };
        save_app_settings(d.path(), &set).unwrap();
        assert_eq!(load_app_settings(d.path()), set);
        let raw = fs::read_to_string(d.path().join("settings.json")).unwrap();
        assert!(raw.contains("\"fontSize\": \"large\""), "{raw}");
    }

    #[test]
    fn app_settings_tolerate_bad_files() {
        let d = tempfile::tempdir().unwrap();
        let write = |s: &str| fs::write(d.path().join("settings.json"), s).unwrap();
        write("{not json");
        assert_eq!(load_app_settings(d.path()), AppSettings::default());
        write(r#"{"language":"de","extra":1,"theme":"dark"}"#);
        let s = load_app_settings(d.path());
        assert_eq!(s.language, Language::De);
        assert_eq!(s.theme, Theme::Dark);
        assert_eq!(s.font_size, FontSize::Normal);
        write(r#"{"language":"fr","theme":"dark","fontSize":7}"#);
        let s = load_app_settings(d.path());
        assert_eq!(s.language, Language::System);
        assert_eq!(s.theme, Theme::Dark);
        assert_eq!(s.font_size, FontSize::Normal);
    }

    #[test]
    fn checkout_version_check() {
        assert!(check_version(Some("0.1.0"), "0.1.0").is_ok());
        assert!(check_version(Some("0.2.0"), "0.1.5").is_ok());
        assert!(check_version(Some("1.0.0-rc1"), "0.9.9").is_ok());
        assert!(check_version(None, "0.1.0").is_ok());
        assert!(check_version(Some("garbage"), "0.1.0").is_ok());
        let e = check_version(Some("0.0.9"), "0.1.0").unwrap_err();
        assert!(e.contains("checkout_outdated") && e.contains("0.0.9") && e.contains("0.1.0"));
        assert!(check_version(Some("0.9.0"), "0.10.0").is_err());
        let d = tempfile::tempdir().unwrap();
        assert_eq!(checkout_version(d.path()), None);
        fs::write(d.path().join("pyproject.toml"), "[project]\nname = \"x\"\nversion = \"0.3.1\"\n").unwrap();
        assert_eq!(checkout_version(d.path()).as_deref(), Some("0.3.1"));
    }

    #[test]
    fn forget_system_removes_only_remote_projects_of_that_url() {
        let p = |id: &str, mode: &str, url: &str| Project { id: id.into(), name: id.into(), mode: mode.into(), url: url.into(), checkout: None, cli_command: None, managed: false, last_used: 0 };
        let list = vec![p("aa", "remote", "https://s.example"), p("bb", "remote", "https://t.example"), p("cc", "remote", "https://s.example"), p("dd", "local", "")];
        let (kept, ids) = forget_system(&list, "https://s.example");
        assert_eq!(ids, vec!["aa", "cc"]);
        assert_eq!(kept.iter().map(|x| x.id.as_str()).collect::<Vec<_>>(), vec!["bb", "dd"]);
        assert_eq!(forget_system(&list, "https://none.example").1, Vec::<String>::new());
    }

    #[test]
    fn settings_file_holds_no_secret_fields() {
        let d = tempfile::tempdir().unwrap();
        save_app_settings(d.path(), &AppSettings::default()).unwrap();
        let raw = fs::read_to_string(d.path().join("settings.json")).unwrap().to_lowercase();
        assert!(!raw.contains("token") && !raw.contains("key") && !raw.contains("password"), "{raw}");
    }

    #[derive(Default)]
    struct Mem {
        items: std::cell::RefCell<BTreeMap<String, String>>,
        reads: std::cell::Cell<usize>,
        fail_blob_write: std::cell::Cell<bool>,
    }

    impl Slot for Mem {
        fn read(&self, user: &str) -> Result<Option<String>, String> {
            self.reads.set(self.reads.get() + 1);
            Ok(self.items.borrow().get(user).cloned())
        }
        fn write(&self, user: &str, value: &str) -> Result<(), String> {
            if user == BLOB && self.fail_blob_write.get() {
                return Err("denied".into());
            }
            self.items.borrow_mut().insert(user.into(), value.into());
            Ok(())
        }
        fn remove(&self, user: &str) -> Result<(), String> {
            self.items.borrow_mut().remove(user);
            Ok(())
        }
    }

    #[test]
    fn secrets_read_keychain_once_and_write_through() {
        let m = Mem::default();
        let mut s = Secrets::new();
        s.set(&m, "token:a", "1").unwrap();
        assert_eq!(s.get(&m, "token:a").unwrap().as_deref(), Some("1"));
        assert_eq!(s.get(&m, "token:a").unwrap().as_deref(), Some("1"));
        assert_eq!(m.reads.get(), 1);
        let stored: BTreeMap<String, String> = serde_json::from_str(&m.items.borrow()[BLOB]).unwrap();
        assert_eq!(stored["token:a"], "1");
        s.delete(&m, "token:a").unwrap();
        assert_eq!(s.get(&m, "token:a").unwrap(), None);
        assert_eq!(serde_json::from_str::<BTreeMap<String, String>>(&m.items.borrow()[BLOB]).unwrap().len(), 0);
    }

    #[test]
    fn secrets_migrate_legacy_items_once() {
        let m = Mem::default();
        m.items.borrow_mut().insert("token:a".into(), "old".into());
        let mut s = Secrets::new();
        assert_eq!(s.get(&m, "token:a").unwrap().as_deref(), Some("old"));
        assert!(!m.items.borrow().contains_key("token:a"));
        assert_eq!(Secrets::new().get(&m, "token:a").unwrap().as_deref(), Some("old"));
        let reads = m.reads.get();
        assert_eq!(s.get(&m, "token:none").unwrap(), None);
        assert_eq!(s.get(&m, "token:none").unwrap(), None);
        assert_eq!(m.reads.get(), reads + 1);
    }

    #[test]
    fn secrets_keep_legacy_item_when_blob_write_fails() {
        let m = Mem::default();
        m.items.borrow_mut().insert("token:a".into(), "old".into());
        m.fail_blob_write.set(true);
        let mut s = Secrets::new();
        assert!(s.get(&m, "token:a").is_err());
        assert_eq!(m.items.borrow()["token:a"], "old");
        assert!(s.map(&m).unwrap().is_empty());
    }
}
