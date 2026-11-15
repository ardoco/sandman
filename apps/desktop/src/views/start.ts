import { AppUpdate, cmd, connectSystem, createManagedProject, hasToken, loadAppSettings, loginConnect, Project, saveToken, SettingsInput, SettingsView } from "../api";
import { localizeError, t } from "../i18n";
import { connectSummary, localProject, LoginMode, loginFields, managedPath, prefillUrl, slugify, validSlug, wizardField, wizardProject } from "../logic";
import { clear, field, h, select, setFieldError, showError, toast } from "./dom";
import { dockerBox } from "./docker";
import { keyField } from "./keyfield";
import { renderAppSettings } from "./appsettings";
import { renderKeys } from "./keys";
import { secretsBox } from "./secrets";

let loginMode: LoginMode = "password";
let appUpdate: Promise<AppUpdate | null> | undefined;
let updateDismissed = false;

function updateBanner(): HTMLElement {
  const box = h("div", { class: "notice", hidden: true });
  appUpdate ??= cmd<AppUpdate>("check_app_update").catch(() => null);
  void appUpdate.then((u) => {
    if (!u?.newer || updateDismissed) return;
    box.hidden = false;
    clear(box, h("span", {}, t("update.app", { latest: u.latest })), " ",
      h("button", { type: "button", class: "secondary", title: u.url, onclick: () => void cmd("open_external", { url: u.url }).catch((e) => toast(String(e), "error")) }, t("update.release")), " ",
      h("button", { type: "button", class: "secondary", onclick: () => { updateDismissed = true; box.hidden = true; } }, t("common.dismiss")));
  });
  return box;
}

export async function renderStart(root: HTMLElement, open: (p: Project) => void): Promise<void> {
  let selected: Project | undefined;
  const list = h("div", {});
  const open_ = h("button", { disabled: true, onclick: () => selected && open(selected) }, t("start.open"));
  const remove = h("button", { disabled: true, class: "secondary", onclick: async () => {
    if (!selected) return;
    await cmd("delete_project", { projectId: selected.id }).catch((e) => toast(String(e), "error"));
    load();
  } }, t("start.remove"));
  const connectUrl = h("input", { type: "text", placeholder: "https://sandman.example" });
  const connectUser = h("input", { type: "text", autocomplete: "username" });
  const connectPassword = h("input", { type: "password", autocomplete: "off" });
  const connectToken = h("input", { type: "password", autocomplete: "off" });
  const connectMsg = h("div", {});
  const connect = h("button", { type: "submit" }, t("start.connect"));
  const fields = {
    Username: field(t("start.username"), connectUser),
    Password: field(t("start.password"), connectPassword, t("start.passwordHint")),
    Token: field(t("common.token"), connectToken, t("start.tokenHint")),
  };
  const switchMode = h("button", { type: "button", class: "secondary" }, "");
  const showMode = () => {
    const shown = loginFields(loginMode);
    for (const [name, el] of Object.entries(fields)) el.hidden = !shown.includes(name);
    switchMode.textContent = loginMode === "password" ? t("start.useToken") : t("start.usePassword");
  };
  switchMode.onclick = () => { loginMode = loginMode === "password" ? "token" : "password"; clear(connectMsg); showMode(); };
  showMode();
  const connectForm = h("form", { onsubmit: async (ev: Event) => {
    ev.preventDefault();
    clear(connectMsg);
    connect.disabled = true;
    try {
      const r = loginMode === "password"
        ? await loginConnect(connectUrl.value, connectUser.value, connectPassword.value)
        : await connectSystem(connectUrl.value, connectToken.value);
      connectPassword.value = "";
      if (!r.ok) return showError(connectMsg, r.message);
      connectToken.value = "";
      connectMsg.append(...connectSummary(r.result).map((t) => h("p", {}, t)));
      await load();
    } catch (e) { connectPassword.value = ""; showError(connectMsg, e); } finally { connect.disabled = false; }
  } }, h("h3", {}, t("start.connectTitle")), switchMode, field(t("common.url"), connectUrl), fields.Username, fields.Password, fields.Token, connect, connectMsg);
  const runLocally = async () => {
    const local = localProject(await cmd<Project[]>("list_projects"));
    if (local) open(local);
    else wizard(root, open, () => renderStart(root, open));
  };
  async function load(): Promise<void> {
    selected = undefined;
    open_.disabled = remove.disabled = true;
    const projects = await cmd<Project[]>("list_projects");
    connectUrl.value ||= prefillUrl(projects);
    const missing = new Set<string>();
    for (const p of projects) if (!(await hasToken(p.id).catch(() => true))) missing.add(p.id);
    clear(
      list,
      projects.length ? h("button", { class: "continue", onclick: () => open(projects[0]) }, t("start.continue", { name: projects[0].name })) : null,
      projects.length === 0 ? h("p", { class: "muted" }, t("start.noProject")) : null,
      ...projects.map((p) => {
        const row: HTMLElement = h("div", { class: "project-row", onclick: () => {
          selected = p;
          open_.disabled = remove.disabled = false;
          list.querySelectorAll(".project-row").forEach((r) => r.classList.remove("selected"));
          row.classList.add("selected");
        }, ondblclick: () => open(p) },
        h("strong", {}, p.name), h("span", { class: "muted" }, ` ${p.id} · ${t(`mode.${p.mode}`)} · ${p.url}`),
        missing.has(p.id) ? tokenPrompt(p, load) : null);
        return row;
      }),
    );
  }
  clear(root, h("h1", {}, h("img", { src: "/logo.png", alt: "", class: "logo" }), "SANDMAN"), updateBanner(), dockerBox().el, connectForm,
    h("hr", {}), h("button", { type: "button", onclick: () => void runLocally().catch((e) => showError(root, e)) }, t("start.runLocally")), h("hr", {}), list,
    h("div", { class: "row" }, h("button", { onclick: () => wizard(root, open, () => renderStart(root, open)) }, t("start.newProject")), open_, remove,
      h("button", { class: "secondary", onclick: () => renderKeys(root, () => renderStart(root, open)) }, t("common.keys")),
      h("button", { class: "secondary", onclick: () => void renderAppSettings(root, { back: () => renderStart(root, open) }) }, t("common.settings"))));
  await load().catch((e) => showError(root, e));
}

function tokenPrompt(p: Project, reload: () => Promise<void>): HTMLElement {
  const box: HTMLElement = h("span", { class: "token-needed", onclick: (ev: Event) => ev.stopPropagation() });
  const ask = () => {
    const input = h("input", { type: "password", autocomplete: "off", placeholder: t("start.tokenFor", { url: p.url }) });
    clear(box, input, h("button", { type: "button", onclick: async () => {
      const r = await saveToken(p.id, input.value.trim()).catch((e) => ({ ok: false, message: String(e) }));
      if (r.ok) await reload();
      else toast(r.message, "error");
    } }, t("common.save")));
    input.focus();
  };
  clear(box, h("button", { type: "button", class: "secondary", onclick: ask }, t("start.tokenNeeded")));
  return box;
}

function secretInput(name: string, set: boolean): HTMLInputElement {
  return h("input", { type: "password", name, autocomplete: "off", placeholder: set ? t("common.keepPlaceholder") : "" });
}

async function wizard(root: HTMLElement, open: (p: Project) => void, back: () => void): Promise<void> {
  const defaults = await cmd<SettingsView>("get_defaults").catch(() => ({ selfhostedLlmUrl: "", corenlpMode: "", keysSet: [] } as SettingsView));
  const name = h("input", { type: "text", maxlength: "100" });
  const id = h("input", { type: "text", maxlength: "63" });
  let idTouched = false;
  id.addEventListener("input", () => (idTouched = true));
  name.addEventListener("input", () => { if (!idTouched) id.value = slugify(name.value); });
  const mode = select([["local", t("mode.local")], ["remote", t("mode.remote")]], "local");
  const checkout = h("input", { type: "text", placeholder: t("wizard.checkoutPlaceholder") });
  void loadAppSettings().then((s) => { if (!checkout.value) checkout.value = s.defaultCheckout; if (checkout.value) void verify(); }).catch(() => undefined);
  const folder = h("input", { type: "text", readOnly: true });
  const download = h("input", { type: "checkbox", checked: true });
  const pn = () => name.value;
  const kf = {
    openaiApiKey: keyField(t("key.openaiApiKey"), "OPENAI_API_KEY", secretInput("openai", defaults.keysSet.includes("openaiApiKey")), pn),
    openrouterApiKey: keyField(t("key.openrouterApiKey"), "OPENROUTER_API_KEY", secretInput("openrouter", defaults.keysSet.includes("openrouterApiKey")), pn),
    selfhostedLlmKey: keyField(t("key.selfhostedLlmKey"), "SELFHOSTED_LLM_KEY", secretInput("selfhosted", defaults.keysSet.includes("selfhostedLlmKey")), pn),
    selfhostedLlmUrl: keyField(t("key.selfhostedLlmUrl"), "SELFHOSTED_LLM_URL",
      h("input", { type: "text", value: defaults.selfhostedLlmUrl, placeholder: "http://ollama:11434" }), pn),
  };
  const keys = { openaiApiKey: kf.openaiApiKey.input, openrouterApiKey: kf.openrouterApiKey.input, selfhostedLlmKey: kf.selfhostedLlmKey.input };
  const llmUrl = kf.selfhostedLlmUrl.input;
  const secrets = secretsBox();
  const checkoutField = field(t("wizard.checkout"), h("div", { class: "row" }, checkout, h("button", { class: "secondary", type: "button", onclick: async () => {
    const p = await cmd<string | null>("pick_folder");
    if (p) { checkout.value = p; void verify(); }
  } }, t("wizard.browse"))));
  const showPath = () => { folder.value = managedPath(id.value || "<id>"); };
  id.addEventListener("input", showPath);
  name.addEventListener("input", showPath);
  showPath();
  const folderField = field(t("wizard.folder"), folder, t("wizard.folderHint"));
  const verify = async (): Promise<boolean> => {
    const ok = await secrets.check(checkout.value);
    setFieldError(checkoutField, secrets.error());
    return ok;
  };
  checkout.addEventListener("change", () => void verify());
  const corenlp = select([["remote", t("mode.remote")], ["local", t("mode.local")]], defaults.corenlpMode || "remote");
  const saveDefault = h("input", { type: "checkbox" });
  const url = h("input", { type: "text", placeholder: "https://sandman.example" });
  const token = h("input", { type: "password", autocomplete: "off" });
  const msg = h("div", {});
  const secretsAuto = h("p", { class: "muted" }, t("secrets.auto"));
  const localBox = h("div", {},
    h("label", {}, download, t("wizard.download")),
    h("p", { class: "muted" }, t("wizard.downloadHint")),
    folderField,
    checkoutField,
    secrets.el,
    secretsAuto,
    h("h3", {}, t("settings.keys")),
    kf.openaiApiKey.el, kf.openrouterApiKey.el, kf.selfhostedLlmUrl.el, kf.selfhostedLlmKey.el,
    field(t("settings.coreNlpMode"), corenlp),
    h("label", {}, saveDefault, t("wizard.saveDefault")));
  const remoteBox = h("div", {}, field(t("common.url"), url), field(t("common.token"), token, t("common.keychainHint")));
  const sync = () => {
    localBox.hidden = mode.value !== "local";
    remoteBox.hidden = mode.value !== "remote";
    folderField.hidden = secretsAuto.hidden = !download.checked;
    checkoutField.hidden = secrets.el.hidden = download.checked;
  };
  mode.addEventListener("change", sync);
  download.addEventListener("change", sync);
  sync();
  const create = h("button", { type: "submit" }, t("wizard.create"));
  const form = h("form", { onsubmit: async (ev: Event) => {
    ev.preventDefault();
    clear(msg);
    for (const el of [name, id, url, checkout, secrets.el]) setFieldError(el);
    if (!validSlug(id.value)) return setFieldError(id, t("wizard.idInvalid"));
    const local = mode.value === "local";
    if (!name.value.trim()) return setFieldError(name, t("err.project_name"));
    const managed = local && download.checked;
    if (local && !managed) {
      if (!checkout.value) return setFieldError(checkout, t("err.checkout_needed"));
      if (!(await verify())) return secrets.error() ? undefined : setFieldError(secrets.el, t("wizard.secretsMissing"));
    }
    create.disabled = true;
    try {
      const project = wizardProject({ id: id.value, name: name.value, mode: mode.value as "local" | "remote", url: url.value, checkout: checkout.value, managed });
      let warning: string | null = null;
      let dir = checkout.value;
      if (managed) {
        dir = (await createManagedProject(project)).checkout!;
      } else warning = await cmd<string | null>("save_project", { project });
      if (local) {
        const settings: SettingsInput = {
          openaiApiKey: keys.openaiApiKey.value, openrouterApiKey: keys.openrouterApiKey.value,
          selfhostedLlmKey: keys.selfhostedLlmKey.value, selfhostedLlmUrl: llmUrl.value, corenlpMode: corenlp.value };
        await cmd("write_local_settings", { checkout: dir, settings, fromDefaults: true });
        for (const k of Object.values(kf)) await k.save();
        if (saveDefault.checked) await cmd("save_defaults", { settings });
      } else if (token.value) await cmd("set_token", { projectId: id.value, token: token.value });
      if (warning) toast(localizeError(warning), "error");
      open((await cmd<Project[]>("list_projects")).find((p) => p.id === id.value)!);
    } catch (e) {
      const code = (e as { code?: string }).code ?? "";
      const fieldName = wizardField(code);
      const target = fieldName && { id, name, url, checkout }[fieldName];
      if (target) setFieldError(target, e instanceof Error ? e.message : String(e));
      else showError(msg, e);
      create.disabled = false;
    }
  } }, field(t("wizard.name"), name), field(t("wizard.id"), id, t("wizard.idHint")), field(t("wizard.mode"), mode), localBox, remoteBox, msg,
  h("div", { class: "row" }, create, h("button", { type: "button", class: "secondary", onclick: back }, t("common.cancel"))));
  clear(root, h("h1", {}, t("wizard.title")), form);
}
