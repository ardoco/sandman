# SANDMAN desktop app

The app works on one SANDMAN project at a time. It starts or connects to the system, stores settings, ingests folders and files, and shows progress and results. Decisions: [ADR-0019](../../adr/0019-desktop-app.md), [ADR-0021](../../adr/0021-self-contained-desktop-app.md).

## Prerequisites

| Tool | Version | Install hint |
|---|---|---|
| Node.js | 22 or newer | https://nodejs.org or `brew install node` |
| Rust | stable | `curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs \| sh` |
| Tauri system libraries | n/a | see below |
| Docker with Compose | n/a | https://docs.docker.com/get-docker/ (local projects only, also for users of the built app) |
| uv | recent | `brew install uv` or https://docs.astral.sh/uv/ (checkout projects only) |
| curl, sh, openssl | n/a | preinstalled on macOS and Linux (managed projects) |

Tauri system libraries:

* macOS: run `xcode-select --install`.
* Linux (Debian, Ubuntu): run `sudo apt-get install libwebkit2gtk-4.1-dev libgtk-3-dev libayatana-appindicator3-dev librsvg2-dev libsoup-3.0-dev libjavascriptcoregtk-4.1-dev build-essential`.
* Windows: install the Microsoft C++ Build Tools and the WebView2 runtime.

The OS keychain stores all tokens and key store values in one item (service `sandman-desktop`, account `secrets`, JSON map). The app reads the item once per run. Older per-secret items move into it on first read. Labels and URL values are in `keystore.json`. On Linux, a Secret Service provider (for example GNOME Keyring) must run.

## Install dependencies

```sh
cd apps/desktop
npm ci
```

## Run in development

```sh
make desktop-dev          # from the repository root
npm run tauri dev         # or, from apps/desktop
```

The first Rust build takes several minutes.

## Build

```sh
make desktop-build        # from the repository root
npm run tauri build       # or, from apps/desktop
```

Add `-- --no-bundle` to build only the binary.

| Output | Path (below `apps/desktop/src-tauri/target/release/`) |
|---|---|
| Binary | `sandman-desktop` (`sandman-desktop.exe` on Windows) |
| macOS app | `bundle/macos/SANDMAN.app` |
| macOS disk image | `bundle/dmg/SANDMAN_<version>_<arch>.dmg` |
| Linux packages | `bundle/deb/`, `bundle/appimage/`, `bundle/rpm/` |
| Windows installers | `bundle/msi/`, `bundle/nsis/` |

## Start the built app

* macOS: run `open apps/desktop/src-tauri/target/release/bundle/macos/SANDMAN.app`. Or open the `.dmg` and drag the app to Applications.
* Linux: run `apps/desktop/src-tauri/target/release/sandman-desktop`. Or install the `.deb` or run the AppImage.
* Windows: run `apps\desktop\src-tauri\target\release\sandman-desktop.exe`. Or run the installer.

The bundles are not signed. On macOS, open the app with right click and Open on the first start.

## Test

```sh
make desktop-test         # npm test and cargo test
npm run typecheck         # from apps/desktop
```

## Use

### Managed project (no checkout)

A managed project needs the app, Docker, `sh`, `curl` and `openssl`. Windows is not supported.

1. Click New project. Enter a name and an id. Select mode local. Keep the box "Download SANDMAN from GitHub" ticked. The form shows the project folder `~/.sandman/projects/<id>` as read-only text.
2. The app downloads `https://github.com/ardoco/sandman/archive/refs/tags/v<app version>.tar.gz` with `curl`. It unpacks the archive into `~/.sandman/projects/<id>`. If that folder exists, the app reports `project_exists`. Set the environment variable `SANDMAN_REF` (for example `develop`) to download another ref. Set `SANDMAN_HOME` to use another folder than `~/.sandman`.
3. Click Start. The app generates the secrets, runs `deploy/check-env.sh` and runs `docker compose up -d --build`. Warning: The first start builds all images. It takes many minutes.
4. Click Stop. The app runs `docker compose down`.
5. Ingest builds the image `sandman/cli:<version>` once. Then it runs it with `docker run`. The app mounts the folder read-only. The folder path must not contain a colon.

The Settings view shows the project folder as read-only text. Remove deletes only the entry in the app and keeps the folder.

If the project files are older than the app, the project view shows the button Update. Update downloads the files of the app version. It keeps `deploy/secrets`, `deploy/.env`, `data` and `experiments`. If the stack runs, restart it to apply the update. The command `check_app_update` asks the GitHub releases API once per launch. The start screen shows a notice if a newer app exists. The app never installs updates.

### Docker check

The app calls `docker info` (10 second timeout) at start and when you open a local project. It shows a banner while Docker is not installed or not running. The app checks again every 5 seconds. On macOS, the button Start Docker runs `open -a Docker` and waits up to 90 seconds (`docker_start_timeout`). On Linux, the banner shows `sudo systemctl start docker`. The app never runs `sudo`. Start, ingest and the image build return `docker_not_ready` if Docker is not ready. A remote project needs no Docker.

### Local project (checkout, for developers)

1. Click New project. Enter a name and an id.
2. Select mode local. Untick the box "Download SANDMAN from GitHub". Select the SANDMAN checkout folder. The app compares the `version` in `pyproject.toml` of the checkout with the app version. If the checkout is older, the app reports `checkout_outdated`. The folder must contain `deploy/docker-compose.yml`.
3. If the line shows `Secrets: missing`, click Generate secrets. The button runs `make secrets` in a checkout and `sh deploy/gen-secrets.sh` in a managed project. It never overwrites files.
4. Enter the keys. Use From store to fill a field. Keys are saved to the key store unless you clear "Save to key store". Tick "Save as default" to reuse them for new projects.
5. Click Create. The app writes `deploy/secrets/gateway.env` and `deploy/.env`.
6. Click Start in the project header. The app runs `make up` in the checkout. The URL is `http://127.0.0.1:8080`.
7. Create a token (see below) and paste it in Settings, tab Project.

When you close the app or switch the project while the stack runs, a dialog asks what to do. Choose Stop containers, Keep running, or Cancel.

### Remote project

1. Click New project. Select mode remote.
2. Enter the URL of the SANDMAN system. Use `https://` for hosts that are not on this machine.
3. Paste the token. The app stores it in the OS keychain.

The app does not start or stop a remote system.

### Create a token

The Overview tab shows numbered steps when the project has no token.

1. Click Copy admin password. The initial password is in `deploy/secrets/admin_bootstrap_password`. The app never shows it.
2. Click Open console login. Sign in as `admin`. Change the password if the console asks for it.
3. Click Open console tokens page. Create a personal API token.
4. Paste the token and click Save and check. The app calls `GET /v1/auth/me` before it stores the token.

### Ingest

1. Open the Ingest tab. Click Pick folder or Pick files.
2. Select the mode. Enter a revision if you want one.
3. Check the command preview. Click Ingest. Click Cancel to stop the CLI.
4. The app keeps the selection per project while it runs. It shows the files per kind after the classification.
5. The button Ingest stays off until the run ends. A status and a progress bar show the state.
6. The Log panel at the bottom shows the CLI and Docker output with a marker per command. The app follows the new workflow until it ends.

Before the run, the app calls `GET /v1/projects`. If the project is missing, the tab offers Create project (`PUT /v1/admin/projects/{id}`, admin token or an unrestricted token of a user with the global role `projectCreator`). The console has no create-project form. If the app cannot create the project, the hint tells the user to sign in to the console as admin, create an unrestricted token on the Tokens page and send that `PUT` request. A CLI failure with `project <id> not found` returns the code `ingest_project_missing`.

A checkout project runs `uv run --project <checkout> sandman ingest`. Set a CLI command in Settings, tab Project, to use another command. Single files are staged in a temporary folder and sent with mode partial.

### Export

1. Open the Export tab. Select the format in the block of the trace links or of the findings.
2. Click Export and select the target file in the save dialog.
3. The app shows the number of rows and the path. Click Show file to open the folder.

The formats `csv` and `json` use the REST API. The formats `ardoco-sad-sam`, `ardoco-sad-code`, `ardoco-sam-code` and `lissa` run `sandman export tracelinks --format <format>`. The token goes to this command in `SANDMAN_TOKEN`. Without a CLI command or a checkout, the benchmark formats are off. See [docs/user/desktop-app.md](../../docs/user/desktop-app.md).

### Shortcuts

Press Ctrl+1 to Ctrl+9 (Cmd on macOS) to select one of the first nine tabs. The start screen offers Connect for a running system, Run locally, Continue for the last project and Settings. Settings has the tabs General (language, theme, font size, default checkout, saved systems) and Project.

## Limitations

* The app has no administration, no token management and no password change.
* The app does not update itself. The bundles are not signed.
* A checkout project needs the `sandman` CLI for ingestion. A remote project without a checkout needs a CLI command in Settings, tab Project.
* Linux and Windows builds were not tested.
* The app was not tested against a running stack in this version.
