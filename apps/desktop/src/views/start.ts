import { AppUpdate, cmd, connectSystem, createManagedProject, hasToken, loadAppSettings, loginConnect, Project, saveToken, SettingsInput, SettingsView } from "../api";
import { localizeError, t } from "../i18n";
import { connectSummary, localProject, LoginMode, loginFields, managedPath, prefillUrl, slugify, validSlug, wizardField, wizardProject } from "../logic";
import { badge, clear, collapsible, confirmDialog, emptyState, field, h, icon, select, setFieldError, showError, toast } from "./dom";
import { dockerBox } from "./docker";
import { keyField } from "./keyfield";
import { renderAppSettings } from "./appsettings";
import { renderKeys } from "./keys";
import { secretsBox } from "./secrets";

let loginMode: LoginMode = "password";
let appUpdate: Promise<AppUpdate | null> | undefined;
let updateDismissed = false;

function updateBanner(): HTMLElement {
  const box = h("div", { class: "alert alert-info", hidden: true });
  appUpdate ??= cmd<AppUpdate>("check_app_update").catch(() => null);
  void appUpdate.then((u) => {
    if (!u?.newer || updateDismissed) return;
    box.hidden = false;
    clear(
      box,
      icon("info"),
      h("div", { class: "alert-body" }, t("update.app", { latest: u.latest })),
      h(
        "div",
        { class: "alert-actions" },
        h("button", { type: "button", class: "secondary btn-sm", title: u.url, onclick: () => void cmd("open_external", { url: u.url }).catch((e) => toast(String(e), "error")) }, t("update.release")),
        h("button", { type: "button", class: "ghost btn-sm", onclick: () => { updateDismissed = true; box.hidden = true; } }, t("common.dismiss")),
      ),
    );
  });
  return box;
}

export async function renderStart(root: HTMLElement, open: (p: Project) => void): Promise<void> {
  const list = h("div", { class: "project-list" }, h("div", { class: "skeleton" }), h("div", { class: "skeleton" }));
  const localBtn = h("button", { type: "button", class: "secondary" }, icon("laptop"), t("start.createLocal"));

  const connectUrl = h("input", { type: "text", placeholder: "https://sandman.example" });
  const connectUser = h("input", { type: "text", autocomplete: "username" });
  const connectPassword = h("input", { type: "password", autocomplete: "off" });
  const connectToken = h("input", { type: "password", autocomplete: "off" });
  const connectMsg = h("div", {});
  const connectBtn = h("button", { type: "submit" }, icon("server"), t("start.connect"));

  const fields = {
    Username: field(t("start.username"), connectUser),
    Password: field(t("start.password"), connectPassword, t("start.passwordHint")),
    Token: field(t("common.token"), connectToken, t("start.tokenHint")),
  };

  const tabPass = h("button", { type: "button", role: "tab", onclick: () => setMode("password") }, t("start.modePassword"));
  const tabTok = h("button", { type: "button", role: "tab", onclick: () => setMode("token") }, t("start.modeToken"));
  const modeSwitch = h("div", { class: "segmented", role: "tablist" }, tabPass, tabTok);

  const setMode = (m: LoginMode) => {
    loginMode = m;
    clear(connectMsg);
    const shown = loginFields(loginMode);
    for (const [name, el] of Object.entries(fields)) el.hidden = !shown.includes(name);
    tabPass.classList.toggle("active", loginMode === "password");
    tabTok.classList.toggle("active", loginMode === "token");
    tabPass.setAttribute("aria-selected", loginMode === "password" ? "true" : "false");
    tabTok.setAttribute("aria-selected", loginMode === "token" ? "true" : "false");
  };
  setMode(loginMode);

  const connectForm = h(
    "form",
    {
      class: "card stack",
      onsubmit: async (ev: Event) => {
        ev.preventDefault();
        clear(connectMsg);
        connectBtn.disabled = true;
        try {
          const r = loginMode === "password"
            ? await loginConnect(connectUrl.value, connectUser.value, connectPassword.value)
            : await connectSystem(connectUrl.value, connectToken.value);
          connectPassword.value = "";
          if (!r.ok) return showError(connectMsg, r.message);
          connectToken.value = "";
          connectMsg.append(
            h("div", { class: "alert alert-ok" }, icon("check"), h("div", { class: "alert-body" }, connectSummary(r.result).join("\n"))),
          );
          await load();
        } catch (e) {
          connectPassword.value = "";
          showError(connectMsg, e);
        } finally {
          connectBtn.disabled = false;
        }
      },
    },
    h(
      "div",
      { class: "stack-sm" },
      h("h3", {}, t("start.connectTitle")),
      h("p", { class: "muted" }, t("start.connectSubtitle")),
    ),
    modeSwitch,
    field(t("common.url"), connectUrl),
    fields.Username,
    fields.Password,
    fields.Token,
    h("div", { class: "row" }, connectBtn),
    connectMsg,
  );

  const runLocally = async () => {
    const local = localProject(await cmd<Project[]>("list_projects").catch(() => [] as Project[]));
    if (local) open(local);
    else void wizard(root, open, () => void renderStart(root, open));
  };
  localBtn.onclick = () => void runLocally().catch((e) => showError(root, e));

  const localCard = h(
    "div",
    { class: "card stack" },
    h(
      "div",
      { class: "stack-sm" },
      h("h3", {}, t("start.localTitle")),
      h("p", { class: "muted" }, t("start.localSubtitle")),
    ),
    h("div", { class: "row" }, localBtn),
  );

  async function load(): Promise<void> {
    const projects = await cmd<Project[]>("list_projects");
    connectUrl.value ||= prefillUrl(projects);
    const hasLocal = !!localProject(projects);
    clear(localBtn, icon("laptop"), hasLocal ? t("start.openLocal") : t("start.createLocal"));

    const missing = new Set<string>();
    for (const p of projects) {
      if (!(await hasToken(p.id).catch(() => true))) missing.add(p.id);
    }

    if (projects.length === 0) {
      clear(
        list,
        emptyState(
          "layers",
          t("start.noProject"),
          t("start.noProjectsDesc"),
          h("button", { type: "button", onclick: () => void wizard(root, open, () => void renderStart(root, open)) }, icon("plus"), t("start.newProject")),
        ),
      );
      return;
    }

    clear(
      list,
      h(
        "button",
        { type: "button", class: "continue-banner", onclick: () => open(projects[0]) },
        h("span", {}, t("start.continue", { name: projects[0].name })),
        icon("arrow-right"),
      ),
      ...projects.map((p) => {
        const needsTok = missing.has(p.id);
        const tokenArea = h("div", {});
        let tokenOpen = false;

        const toggleTokenForm = (ev?: Event) => {
          ev?.stopPropagation();
          tokenOpen = !tokenOpen;
          if (!tokenOpen) { clear(tokenArea); return; }
          const input = h("input", {
            type: "password",
            autocomplete: "off",
            class: "flex-1",
            placeholder: t("start.tokenFor", { url: p.url }),
            onclick: (e: Event) => e.stopPropagation(),
          });
          const saveBtn = h("button", {
            type: "button",
            class: "btn-sm",
            onclick: async (e: Event) => {
              e.stopPropagation();
              saveBtn.disabled = true;
              const r = await saveToken(p.id, input.value.trim()).catch((err) => ({ ok: false, message: String(err) }));
              saveBtn.disabled = false;
              if (r.ok) { toast(r.message, "ok"); await load(); }
              else toast(r.message, "error");
            },
          }, t("common.save"));
          clear(
            tokenArea,
            h(
              "div",
              { class: "token-inline", onclick: (e: Event) => e.stopPropagation() },
              input,
              saveBtn,
              h("button", { type: "button", class: "ghost btn-sm", onclick: toggleTokenForm }, t("common.cancel")),
            ),
          );
          input.focus();
        };

        const subtitle = p.mode === "local" && p.checkout ? `${p.id} · ${p.checkout}` : `${p.id} · ${p.url}`;
        const card = h(
          "div",
          {
            class: "project-card",
            onclick: (ev: Event) => {
              if ((ev.target as HTMLElement | null)?.closest("button, input, a")) return;
              open(p);
            },
          },
          h(
            "div",
            { class: "project-card-top" },
            h(
              "div",
              { class: "project-card-info" },
              h(
                "div",
                { class: "project-card-title" },
                h("button", { type: "button", class: "project-title-btn", onclick: () => open(p) }, p.name),
                badge(t(`mode.${p.mode}`), p.mode === "local" ? "info" : "neutral"),
                needsTok ? badge(t("start.tokenMissing"), "warn") : badge(t("start.tokenSet"), "neutral"),
              ),
              h("div", { class: "project-card-meta mono" }, subtitle),
            ),
            h(
              "div",
              { class: "project-card-actions" },
              needsTok
                ? h("button", { type: "button", class: "secondary btn-sm", onclick: toggleTokenForm }, t("start.tokenNeeded"))
                : null,
              h("button", { type: "button", class: "secondary btn-sm", onclick: () => open(p) }, t("start.open")),
              h("button", {
                type: "button",
                class: "ghost icon-btn",
                "aria-label": `${t("start.remove")} ${p.name}`,
                title: t("start.remove"),
                onclick: async () => {
                  const ok = await confirmDialog(
                    t("start.removeTitle"),
                    t("start.removeConfirm", { name: p.name }),
                    t("start.remove"),
                    t("common.cancel"),
                    true,
                  );
                  if (!ok) return;
                  await cmd("delete_project", { projectId: p.id }).catch((e) => toast(String(e), "error"));
                  toast(t("start.removed"));
                  await load();
                },
              }, icon("trash")),
            ),
          ),
          tokenArea,
        );
        return card;
      }),
    );
  }

  const header = h(
    "header",
    { class: "start-header" },
    h(
      "div",
      { class: "brand-lockup" },
      h("div", { class: "brand-mark" }, h("img", { src: "/logo.png", alt: "", width: "28", height: "28" })),
      h("div", {}, h("h1", {}, "SANDMAN"), h("p", { class: "page-subtitle" }, t("start.subtitle"))),
    ),
    h(
      "div",
      { class: "row" },
      h("button", { type: "button", class: "secondary", onclick: () => void renderKeys(root, () => void renderStart(root, open)) }, icon("keys"), t("common.keys")),
      h("button", { type: "button", class: "secondary", onclick: () => void renderAppSettings(root, { back: () => void renderStart(root, open) }) }, icon("settings"), t("common.settings")),
    ),
  );

  const projectsCol = h(
    "section",
    {},
    h(
      "div",
      { class: "section-heading" },
      h("h2", {}, t("start.yourProjects")),
      h("button", { type: "button", class: "secondary btn-sm", onclick: () => void wizard(root, open, () => void renderStart(root, open)) }, icon("plus"), t("start.newProject")),
    ),
    list,
  );

  const addCol = h(
    "section",
    { class: "stack" },
    h("div", { class: "section-heading" }, h("h2", {}, t("start.addWorkspace"))),
    connectForm,
    localCard,
  );

  clear(root, h("div", { class: "start-shell" }, header, updateBanner(), dockerBox().el, h("div", { class: "start-grid" }, projectsCol, addCol)));
  await load().catch((e) => { clear(list); showError(list, e, () => void load()); });
}

function secretInput(name: string, set: boolean): HTMLInputElement {
  return h("input", { type: "password", name, autocomplete: "off", placeholder: set ? t("common.keepPlaceholder") : "" });
}

type ProviderId = "openai" | "openrouter" | "selfhosted";

async function wizard(root: HTMLElement, open: (p: Project) => void, back: () => void): Promise<void> {
  const defaults = await cmd<SettingsView>("get_defaults").catch(() => ({ selfhostedLlmUrl: "", corenlpMode: "", keysSet: [] } as SettingsView));
  const name = h("input", { type: "text", maxlength: "100", placeholder: t("wizard.namePlaceholder") });
  const id = h("input", { type: "text", maxlength: "63", class: "mono" });
  let idTouched = false;
  id.addEventListener("input", () => (idTouched = true));
  name.addEventListener("input", () => { if (!idTouched) id.value = slugify(name.value); });

  const mode = select([["local", t("mode.local")], ["remote", t("mode.remote")]], "local");
  const checkout = h("input", { type: "text", class: "flex-1 mono", placeholder: t("wizard.checkoutPlaceholder") });
  const folder = h("input", { type: "text", class: "mono", readOnly: true });
  const download = h("input", { type: "checkbox", checked: true });
  const secrets = secretsBox();

  const checkoutField = field(
    t("wizard.checkout"),
    h(
      "div",
      { class: "row" },
      checkout,
      h("button", {
        class: "secondary",
        type: "button",
        onclick: async () => {
          const p = await cmd<string | null>("pick_folder");
          if (p) {
            checkout.value = p;
            void verify();
          }
        },
      }, icon("folder"), t("wizard.browse")),
    ),
  );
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

  // Immediately check secrets once defaultCheckout populates checkout.value
  void loadAppSettings().then((s) => {
    if (!checkout.value && s.defaultCheckout) {
      checkout.value = s.defaultCheckout;
      void verify();
    }
  }).catch(() => undefined);

  const pn = () => name.value;
  const kf = {
    openaiApiKey: keyField(t("key.openaiApiKey"), "OPENAI_API_KEY", secretInput("openai", defaults.keysSet.includes("openaiApiKey")), pn),
    openrouterApiKey: keyField(t("key.openrouterApiKey"), "OPENROUTER_API_KEY", secretInput("openrouter", defaults.keysSet.includes("openrouterApiKey")), pn),
    selfhostedLlmKey: keyField(t("key.selfhostedLlmKey"), "SELFHOSTED_LLM_KEY", secretInput("selfhosted", defaults.keysSet.includes("selfhostedLlmKey")), pn),
    selfhostedLlmUrl: keyField(t("key.selfhostedLlmUrl"), "SELFHOSTED_LLM_URL",
      h("input", { type: "text", value: defaults.selfhostedLlmUrl, placeholder: "http://ollama:11434" }), pn),
  };

  checkout.addEventListener("change", () => void verify());

  const provider = select([
    ["openai", t("wizard.providerOpenai")],
    ["openrouter", t("wizard.providerOpenrouter")],
    ["selfhosted", t("wizard.providerSelfhosted")],
  ], "openai");

  const primarySlot = h("div", { class: "stack" });
  const moreSlot = h("div", { class: "stack" });

  const renderProviders = () => {
    const p = provider.value as ProviderId;
    clear(primarySlot);
    clear(moreSlot);
    if (p === "openai") {
      primarySlot.append(kf.openaiApiKey.el);
      moreSlot.append(kf.openrouterApiKey.el, kf.selfhostedLlmUrl.el, kf.selfhostedLlmKey.el);
    } else if (p === "openrouter") {
      primarySlot.append(kf.openrouterApiKey.el);
      moreSlot.append(kf.openaiApiKey.el, kf.selfhostedLlmUrl.el, kf.selfhostedLlmKey.el);
    } else {
      primarySlot.append(kf.selfhostedLlmUrl.el, kf.selfhostedLlmKey.el);
      moreSlot.append(kf.openaiApiKey.el, kf.openrouterApiKey.el);
    }
  };
  provider.addEventListener("change", renderProviders);
  renderProviders();

  const corenlp = select([["remote", t("mode.remote")], ["local", t("mode.local")]], defaults.corenlpMode || "remote");
  const saveDefault = h("input", { type: "checkbox" });
  const url = h("input", { type: "text", placeholder: "https://sandman.example" });
  const token = h("input", { type: "password", autocomplete: "off" });
  const msg = h("div", {});

  const secretsAuto = h("p", { class: "muted" }, t("secrets.auto"));
  const localBox = h(
    "div",
    { class: "stack" },
    h("label", { class: "check-row" }, download, h("span", {}, t("wizard.download"))),
    h("small", { class: "muted" }, t("wizard.downloadHint")),
    folderField,
    checkoutField,
    secrets.el,
    secretsAuto,
    h("div", { class: "stack" },
      h("h3", {}, t("wizard.primaryLlm")),
      field(t("wizard.provider"), provider),
      primarySlot,
    ),
    collapsible(t("wizard.moreLlm"), moreSlot, false),
    collapsible(
      t("wizard.advancedStack"),
      [
        field(t("settings.coreNlpMode"), corenlp),
        h("label", { class: "check-row" }, saveDefault, h("span", {}, t("wizard.saveDefault"))),
      ],
      false,
    ),
  );

  const remoteBox = h(
    "div",
    { class: "stack" },
    field(t("common.url"), url),
    field(t("common.token"), token, t("common.keychainHint")),
  );

  const sync = () => {
    localBox.hidden = mode.value !== "local";
    remoteBox.hidden = mode.value !== "remote";
    folderField.hidden = secretsAuto.hidden = !download.checked;
    checkoutField.hidden = secrets.el.hidden = download.checked;
  };
  mode.addEventListener("change", sync);
  download.addEventListener("change", sync);
  sync();

  const create = h("button", { type: "submit" }, icon("plus"), t("wizard.create"));
  const form = h(
    "form",
    {
      class: "card stack",
      onsubmit: async (ev: Event) => {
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
          const project = wizardProject({
            id: id.value,
            name: name.value,
            mode: mode.value as "local" | "remote",
            url: url.value,
            checkout: checkout.value,
            managed,
          });
          let warning: string | null = null;
          let dir = checkout.value;
          if (managed) {
            dir = (await createManagedProject(project)).checkout!;
          } else {
            warning = await cmd<string | null>("save_project", { project });
          }
          if (local) {
            const settings: SettingsInput = {
              openaiApiKey: kf.openaiApiKey.input.value,
              openrouterApiKey: kf.openrouterApiKey.input.value,
              selfhostedLlmKey: kf.selfhostedLlmKey.input.value,
              selfhostedLlmUrl: kf.selfhostedLlmUrl.input.value,
              corenlpMode: corenlp.value,
            };
            await cmd("write_local_settings", { checkout: dir, settings, fromDefaults: true });
            for (const k of Object.values(kf)) await k.save();
            if (saveDefault.checked) await cmd("save_defaults", { settings });
          } else if (token.value) {
            await cmd("set_token", { projectId: id.value, token: token.value });
          }
          if (warning) toast(localizeError(warning), "error");
          const created = (await cmd<Project[]>("list_projects")).find((p) => p.id === id.value)!;
          open(created);
        } catch (e) {
          const code = (e as { code?: string }).code ?? "";
          const fieldName = wizardField(code);
          const target = fieldName && { id, name, url, checkout }[fieldName];
          if (target) setFieldError(target, e instanceof Error ? e.message : String(e));
          else showError(msg, e);
          create.disabled = false;
        }
      },
    },
    field(t("wizard.name"), name),
    field(t("wizard.id"), id, t("wizard.idHint")),
    field(t("wizard.mode"), mode),
    localBox,
    remoteBox,
    msg,
    h("div", { class: "row" }, create, h("button", { type: "button", class: "secondary", onclick: back }, t("common.cancel"))),
  );

  clear(
    root,
    h(
      "div",
      { class: "wizard-shell" },
      h(
        "div",
        { class: "page-header" },
        h("div", { class: "page-header-text" }, h("h1", {}, t("wizard.title")), h("p", { class: "page-subtitle" }, t("wizard.subtitle"))),
        h("button", { type: "button", class: "secondary", onclick: back }, t("common.back")),
      ),
      form,
    ),
  );
  name.focus();
}
