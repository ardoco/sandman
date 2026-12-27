import { cmd, connectSystem, hasToken, loadAppSettings, loginConnect, Project, saveToken, SettingsInput, SettingsView } from "../api";
import { localizeError, t } from "../i18n";
import { connectSummary, localProject, LoginMode, loginFields, prefillUrl, slugify, validSlug } from "../logic";
import { badge, clear, collapsible, confirmDialog, emptyState, field, h, icon, select, showError, toast } from "./dom";
import { keyField } from "./keyfield";
import { renderAppSettings } from "./appsettings";
import { renderKeys } from "./keys";
import { secretsBox } from "./secrets";

let loginMode: LoginMode = "password";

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

  const tabPass = h("button", { type: "button", onclick: () => setMode("password") }, t("start.modePassword"));
  const tabTok = h("button", { type: "button", onclick: () => setMode("token") }, t("start.modeToken"));
  const modeSwitch = h("div", { class: "segmented", role: "tablist" }, tabPass, tabTok);

  const setMode = (m: LoginMode) => {
    loginMode = m;
    clear(connectMsg);
    const shown = loginFields(loginMode);
    for (const [name, el] of Object.entries(fields)) el.hidden = !shown.includes(name);
    tabPass.classList.toggle("active", loginMode === "password");
    tabTok.classList.toggle("active", loginMode === "token");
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
    h(
      "div",
      { class: "row" },
      localBtn,
      h("button", { type: "button", class: "ghost", onclick: () => void wizard(root, open, () => void renderStart(root, open)) }, icon("plus"), t("start.newProject")),
    ),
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
            tabindex: "0",
            role: "button",
            onclick: () => open(p),
            onkeydown: (ev: KeyboardEvent) => {
              if (ev.target !== card) return;
              if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); open(p); }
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
                h("strong", {}, p.name),
                badge(t(`mode.${p.mode}`), p.mode === "local" ? "info" : "neutral"),
                needsTok ? badge(t("start.tokenMissing"), "warn") : badge(t("start.tokenSet"), "ok"),
              ),
              h("div", { class: "project-card-meta mono" }, subtitle),
            ),
            h(
              "div",
              { class: "project-card-actions", onclick: (e: Event) => e.stopPropagation() },
              needsTok
                ? h("button", { type: "button", class: "secondary btn-sm", onclick: toggleTokenForm }, t("start.tokenNeeded"))
                : null,
              h("button", { type: "button", class: "btn-sm", onclick: () => open(p) }, t("start.open")),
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
      h("div", { class: "brand-mark" }, icon("sandman", "icon-brand")),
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

  clear(root, h("div", { class: "start-shell" }, header, h("div", { class: "start-grid" }, projectsCol, addCol)));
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
  const secrets = secretsBox();

  // Fix: immediately check secrets once defaultCheckout populates checkout.value
  void loadAppSettings().then((s) => {
    if (!checkout.value && s.defaultCheckout) {
      checkout.value = s.defaultCheckout;
      void secrets.check(checkout.value);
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

  checkout.addEventListener("change", () => void secrets.check(checkout.value));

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

  const localBox = h(
    "div",
    { class: "stack" },
    field(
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
              await secrets.check(p);
            }
          },
        }, icon("folder"), t("wizard.browse")),
      ),
    ),
    secrets.el,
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
  };
  mode.addEventListener("change", sync);
  sync();

  const create = h("button", { type: "submit" }, icon("plus"), t("wizard.create"));
  const form = h(
    "form",
    {
      class: "card stack",
      onsubmit: async (ev: Event) => {
        ev.preventDefault();
        clear(msg);
        if (!validSlug(id.value)) return showError(msg, t("wizard.idInvalid"));
        create.disabled = true;
        try {
          const local = mode.value === "local";
          if (local && !(await secrets.check(checkout.value))) throw new Error(t("wizard.secretsMissing"));
          const warning = await cmd<string | null>("save_project", {
            project: {
              id: id.value,
              name: name.value,
              mode: mode.value,
              url: local ? "" : url.value,
              checkout: local ? checkout.value : undefined,
              lastUsed: 0,
            },
          });
          if (local) {
            const settings: SettingsInput = {
              openaiApiKey: kf.openaiApiKey.input.value,
              openrouterApiKey: kf.openrouterApiKey.input.value,
              selfhostedLlmKey: kf.selfhostedLlmKey.input.value,
              selfhostedLlmUrl: kf.selfhostedLlmUrl.input.value,
              corenlpMode: corenlp.value,
            };
            await cmd("write_local_settings", { checkout: checkout.value, settings, fromDefaults: true });
            for (const k of Object.values(kf)) await k.save();
            if (saveDefault.checked) await cmd("save_defaults", { settings });
          } else if (token.value) {
            await cmd("set_token", { projectId: id.value, token: token.value });
          }
          if (warning) toast(localizeError(warning), "error");
          const created = (await cmd<Project[]>("list_projects")).find((p) => p.id === id.value)!;
          open(created);
        } catch (e) {
          showError(msg, e);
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
