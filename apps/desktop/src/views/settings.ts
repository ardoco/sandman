import { cmd, Ctx, hasToken, saveToken, SettingsInput, SettingsView } from "../api";
import { t } from "../i18n";
import { dashboardUrl } from "../logic";
import { badge, clear, collapsible, field, h, icon, select, showError, toast } from "./dom";
import { keyField } from "./keyfield";
import { secretsBox } from "./secrets";

export async function renderSettings(root: HTMLElement, ctx: Ctx): Promise<void> {
  const p = ctx.project;
  const token = h("input", { type: "password", autocomplete: "off", placeholder: (await hasToken(p.id)) ? t("common.keepPlaceholder") : "" });
  const cli = h("input", { type: "text", class: "mono", value: p.cliCommand ?? "", placeholder: t("settings.cliPlaceholder") });
  const msg = h("div", {});
  const openExt = (u: string) => cmd("open_external", { url: u }).catch((e) => showError(msg, e));

  const save = async (extra?: () => Promise<void>) => {
    clear(msg);
    try {
      if (token.value) {
        const r = await saveToken(p.id, token.value.trim());
        if (!r.ok) return showError(msg, r.message);
        token.value = "";
      }
      await cmd("save_project", { project: { ...p, cliCommand: cli.value || undefined } });
      await extra?.();
      toast(t("common.saved"), "ok");
    } catch (e) { showError(msg, e); }
  };

  const connectionCard = h(
    "section",
    { class: "card stack" },
    h(
      "div",
      { class: "row-between" },
      h("h3", {}, t("settings.connection")),
      badge(t(`mode.${p.mode}`), p.mode === "local" ? "info" : "neutral"),
    ),
    h("p", { class: "muted mono" }, t("settings.projectLine", { mode: t(`mode.${p.mode}`), url: p.url })),
    field(t("common.token"), token, t("common.keychainHint")),
    field(t("settings.cliCommand"), cli),
  );

  let keys: (() => Promise<void>) | undefined;
  const localSections: HTMLElement[] = [];

  if (p.mode === "local" && p.checkout) {
    const s = await cmd<SettingsView>("read_local_settings", { checkout: p.checkout });
    const mk = (n: string) => h("input", { type: "password", autocomplete: "off", placeholder: s.keysSet.includes(n) ? t("common.keepPlaceholder") : "" });
    const pn = () => p.name;
    const kf = {
      openaiApiKey: keyField(t("key.openaiApiKey"), "OPENAI_API_KEY", mk("openaiApiKey"), pn),
      openrouterApiKey: keyField(t("key.openrouterApiKey"), "OPENROUTER_API_KEY", mk("openrouterApiKey"), pn),
      selfhostedLlmKey: keyField(t("key.selfhostedLlmKey"), "SELFHOSTED_LLM_KEY", mk("selfhostedLlmKey"), pn),
      selfhostedLlmUrl: keyField(t("key.selfhostedLlmUrl"), "SELFHOSTED_LLM_URL", h("input", { type: "text", value: s.selfhostedLlmUrl, placeholder: "http://ollama:11434" }), pn),
    };
    const secrets = secretsBox();
    void secrets.check(p.checkout);
    const nlp = select([["remote", t("mode.remote")], ["local", t("mode.local")]], s.corenlpMode || "remote");

    localSections.push(
      h(
        "section",
        { class: "card stack" },
        h("h3", {}, t("settings.keys")),
        secrets.el,
        kf.openaiApiKey.el,
        collapsible(t("settings.moreProviders"), [kf.openrouterApiKey.el, kf.selfhostedLlmUrl.el, kf.selfhostedLlmKey.el], false),
        collapsible(t("settings.advancedOptions"), [field(t("settings.coreNlpMode"), nlp)], false),
        h("small", { class: "muted" }, t("settings.restartHint")),
      ),
    );

    keys = async () => {
      const settings: SettingsInput = {
        openaiApiKey: kf.openaiApiKey.input.value,
        openrouterApiKey: kf.openrouterApiKey.input.value,
        selfhostedLlmKey: kf.selfhostedLlmKey.input.value,
        selfhostedLlmUrl: kf.selfhostedLlmUrl.input.value,
        corenlpMode: nlp.value,
      };
      await cmd("write_local_settings", { checkout: p.checkout, settings, fromDefaults: false });
      for (const f of Object.values(kf)) await f.save();
    };
  }

  const linksCard = h(
    "section",
    { class: "card stack" },
    h("h3", {}, t("settings.links")),
    h(
      "div",
      { class: "row" },
      h("button", { type: "button", class: "secondary", onclick: () => void openExt(p.url) }, icon("external"), t("settings.openConsole")),
      h("button", { type: "button", class: "secondary", onclick: () => void openExt(dashboardUrl(p.url)) }, icon("external"), t("settings.openDashboard")),
    ),
  );

  clear(
    root,
    connectionCard,
    ...localSections,
    msg,
    h("div", { class: "row" }, h("button", { type: "button", onclick: () => void save(keys) }, icon("check"), t("common.save"))),
    linksCard,
  );
}
