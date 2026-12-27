import { AppSettings, cmd, Ctx, loadAppSettings, Project, saveAppSettings } from "../api";
import { t } from "../i18n";
import { applySettings, DEFAULT_SETTINGS, SettingsTab, settingsTabState } from "../logic";
import { clear, confirmDialog, field, h, icon, select, showError, toast } from "./dom";
import { renderSettings } from "./settings";

interface Options { ctx?: Ctx; back?: () => void; tab?: SettingsTab; }

const choice = (options: [string, string][], value: string, onchange: (v: string) => void): HTMLSelectElement => {
  const el = select(options, value);
  el.addEventListener("change", () => onchange(el.value));
  return el;
};

export async function renderAppSettings(root: HTMLElement, { ctx, back, tab }: Options): Promise<void> {
  const { first, projectDisabled } = settingsTabState(!!ctx);
  const seg = h("div", { class: "segmented", role: "tablist" });
  const panel = h("div", { class: "form-shell" });
  const tabs: [SettingsTab, string][] = [["general", t("settings.tabGeneral")], ["project", t("settings.tabProject")]];
  const settings: AppSettings = await loadAppSettings().catch(() => ({ ...DEFAULT_SETTINGS } as AppSettings));

  const update = async (patch: Partial<AppSettings>) => {
    const languageChanged = patch.language !== undefined && patch.language !== settings.language;
    Object.assign(settings, patch);
    applySettings(settings);
    try { await saveAppSettings(settings); toast(t("common.saved"), "ok"); } catch (e) { toast(String(e instanceof Error ? e.message : e), "error"); }
    if (languageChanged) { ctx?.onLanguage?.(); void renderAppSettings(root, { ctx, back, tab: current }); }
  };

  const systems = h("div", { class: "stack-sm" });
  const showSystems = async () => {
    const remote = (await cmd<Project[]>("list_projects").catch(() => [] as Project[])).filter((p) => p.mode === "remote");
    const urls = [...new Set(remote.map((p) => p.url))];
    clear(
      systems,
      ...(urls.length
        ? urls.map((url) => {
          const count = remote.filter((p) => p.url === url).length;
          return h(
            "div",
            { class: "row-between inline-band" },
            h("span", { class: "mono" }, count === 1 ? t("settings.systemLineOne", { url }) : t("settings.systemLine", { url, count })),
            h("button", {
              type: "button",
              class: "danger-outline btn-sm",
              onclick: async () => {
                const ok = await confirmDialog(
                  t("settings.forgetTitle"),
                  count === 1 ? t("settings.forgetConfirmOne", { url }) : t("settings.forgetConfirm", { url, count }),
                  t("settings.forget"),
                  t("common.cancel"),
                  true,
                );
                if (!ok) return;
                try { await cmd("forget_system", { url }); toast(t("settings.forgotten"), "ok"); } catch (e) { toast(String(e instanceof Error ? e.message : e), "error"); }
                await showSystems();
              },
            }, icon("trash"), t("settings.forget")),
          );
        })
        : [h("p", { class: "muted" }, t("settings.noSystems"))]),
    );
  };

  const checkout = h("input", { type: "text", class: "flex-1 mono", value: settings.defaultCheckout ?? "", placeholder: t("wizard.checkoutPlaceholder") });
  checkout.addEventListener("change", () => void update({ defaultCheckout: checkout.value }));
  const version = h("span", { class: "mono" });
  void cmd<string>("app_version").then((v) => { version.textContent = v; }).catch(() => undefined);

  const general = () => {
    void showSystems();
    clear(
      panel,
      h(
        "section",
        { class: "card stack" },
        h("h3", {}, t("settings.appearance")),
        h(
          "div",
          { class: "row-end" },
          field(t("settings.language"), choice([["system", t("settings.languageSystem")], ["en", "English"], ["de", "Deutsch"]], settings.language, (language) => void update({ language: language as AppSettings["language"] }))),
          field(t("settings.theme"), choice([["system", t("settings.themeSystem")], ["light", t("settings.themeLight")], ["dark", t("settings.themeDark")]], settings.theme, (theme) => void update({ theme: theme as AppSettings["theme"] }))),
          field(t("settings.fontSize"), choice([["small", t("settings.fontSmall")], ["normal", t("settings.fontNormal")], ["large", t("settings.fontLarge")]], settings.fontSize, (fontSize) => void update({ fontSize: fontSize as AppSettings["fontSize"] }))),
        ),
      ),
      h(
        "section",
        { class: "card stack" },
        h("h3", {}, t("settings.workspace")),
        field(
          t("settings.defaultCheckout"),
          h(
            "div",
            { class: "row" },
            checkout,
            h("button", {
              class: "secondary",
              type: "button",
              onclick: async () => {
                const p = await cmd<string | null>("pick_folder");
                if (p) { checkout.value = p; void update({ defaultCheckout: p }); }
              },
            }, icon("folder"), t("wizard.browse")),
          ),
        ),
      ),
      h("section", { class: "card stack" }, h("h3", {}, t("settings.systems")), systems),
      h("small", { class: "muted" }, t("settings.version"), " ", version),
    );
  };

  let current: SettingsTab = tab ?? first;
  const subtitle = h("p", { class: "page-subtitle" });

  const show = async (next: SettingsTab) => {
    current = next;
    subtitle.textContent = next === "general" ? t("settings.generalSubtitle") : t("settings.projectSubtitle");
    seg.querySelectorAll("button").forEach((b) => {
      const active = b.dataset.tab === next;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", active ? "true" : "false");
    });
    if (next === "general") return general();
    const view = h("div", { class: "stack" });
    clear(panel, view);
    try { await renderSettings(view, ctx!); } catch (e) { showError(view, e); }
  };

  seg.append(...tabs.map(([id, label]) => {
    const disabled = id === "project" && projectDisabled;
    return h("button", { type: "button", role: "tab", "aria-selected": "false", "data-tab": id, disabled, onclick: () => void show(id) }, label);
  }));

  const inner = h(
    "div",
    { class: "stack" },
    h(
      "div",
      { class: "page-header" },
      h("div", { class: "page-header-text" }, h("h1", {}, t("settings.title")), subtitle),
      back ? h("button", { type: "button", class: "secondary", onclick: back }, t("common.back")) : null,
    ),
    h("div", { class: "row" }, seg, projectDisabled ? h("small", { class: "muted" }, t("settings.openProjectFirst")) : null),
    panel,
  );

  clear(root, back ? h("div", { class: "standalone-shell" }, inner) : inner);
  await show(current);
}
