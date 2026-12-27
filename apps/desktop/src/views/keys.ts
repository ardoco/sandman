import { formatDateTime, t } from "../i18n";
import { cmd, KeyInfo } from "../api";
import { KEY_KINDS, KeyKind, kindName, maskKey } from "../logic";
import { badge, clear, confirmDialog, emptyState, field, h, icon, promptDialog, select, showError, table, toast } from "./dom";

export async function renderKeys(root: HTMLElement, back?: () => void): Promise<void> {
  const list = h("div", {});
  const msg = h("div", {});

  const run = async (f: () => Promise<unknown>) => {
    clear(msg);
    try { await f(); } catch (e) { showError(msg, e); }
    await load();
  };

  async function load(): Promise<void> {
    const keys = await cmd<KeyInfo[]>("list_keys").catch((e) => { showError(msg, e); return [] as KeyInfo[]; });
    clear(
      list,
      keys.length
        ? table(
          [t("keys.colLabel"), t("keys.colKind"), t("keys.colValue"), t("keys.colLastUsed"), ""],
          keys.map((k) => [
            h("strong", {}, k.label),
            badge(kindName(k.kind), "neutral"),
            h("code", {}, maskKey(k.kind, k.hint)),
            h("span", { class: "muted tabular" }, k.lastUsed ? formatDateTime(new Date(k.lastUsed * 1000)) : t("keys.neverUsed")),
            h(
              "div",
              { class: "row" },
              h("button", {
                type: "button",
                class: "secondary btn-sm",
                onclick: () => void run(async () => {
                  await navigator.clipboard.writeText(await cmd<string>("get_key_value", { id: k.id }));
                  toast(t("keys.copied"), "ok");
                }),
              }, icon("copy"), t("keys.copy")),
              h("button", {
                type: "button",
                class: "secondary btn-sm",
                onclick: async () => {
                  const v = await promptDialog(t("keys.renameTitle"), t("keys.newLabel"), k.label, t("common.save"), t("common.cancel"));
                  if (v !== null && v.trim()) await run(() => cmd("rename_key", { id: k.id, label: v.trim() }));
                },
              }, icon("edit"), t("keys.rename")),
              h("button", {
                type: "button",
                class: "ghost icon-btn",
                "aria-label": `${t("keys.delete")} ${k.label}`,
                title: t("keys.delete"),
                onclick: async () => {
                  const ok = await confirmDialog(
                    t("keys.deleteTitle"),
                    t("keys.confirmDelete", { label: k.label }),
                    t("keys.delete"),
                    t("common.cancel"),
                    true,
                  );
                  if (ok) await run(() => cmd("delete_key", { id: k.id }));
                },
              }, icon("trash")),
            ),
          ]),
        )
        : emptyState("keys", t("keys.emptyTitle"), t("keys.emptyDesc")),
    );
  }

  const kind = select(KEY_KINDS.map((k): [string, string] => [k, kindName(k)]), KEY_KINDS[0]);
  const label = h("input", { type: "text", maxlength: "100", class: "flex-1", placeholder: t("keys.labelPlaceholder") });
  const value = h("input", { type: "password", autocomplete: "off", class: "flex-1", placeholder: t("keys.valuePlaceholder") });
  kind.addEventListener("change", () => { value.type = kind.value === "SELFHOSTED_LLM_URL" ? "text" : "password"; });

  const addForm = h(
    "form",
    {
      class: "card stack",
      onsubmit: async (ev: Event) => {
        ev.preventDefault();
        await run(async () => {
          await cmd("save_key", { kind: kind.value as KeyKind, label: label.value, value: value.value });
          label.value = value.value = "";
          toast(t("common.saved"), "ok");
        });
      },
    },
    h("h3", {}, t("keys.addTitle")),
    h(
      "div",
      { class: "row-end" },
      field(t("keys.colKind"), kind),
      field(t("keys.colLabel"), label),
      field(t("keys.colValue"), value),
      h("button", { type: "submit" }, icon("plus"), t("keys.add")),
    ),
  );

  const inner = h(
    "div",
    { class: "stack" },
    h(
      "div",
      { class: "page-header" },
      h("div", { class: "page-header-text" }, h("h1", {}, t("common.keys")), h("p", { class: "page-subtitle" }, t("keys.subtitle"))),
      back ? h("button", { type: "button", class: "secondary", onclick: back }, t("common.back")) : null,
    ),
    h("div", { class: "alert alert-info" }, icon("info"), h("div", { class: "alert-body" }, t("keys.warning"))),
    msg,
    list,
    addForm,
  );

  clear(root, back ? h("div", { class: "standalone-shell" }, inner) : inner);
  await load();
}
