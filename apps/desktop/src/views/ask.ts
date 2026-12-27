import { getLanguage, Key, t } from "../i18n";
import { api, ApiError, Ctx } from "../api";
import { ASK_EXAMPLES, ASK_STRATEGIES, AskForm, asOfSummary, askErrorMessage, buildAskBody, pushHistory } from "../logic";
import { badge, clear, collapsible, emptyState, field, fmt, h, icon, isMacPlatform, select, showError, table, toast } from "./dom";

const histories = new Map<string, string[]>();

const STRATEGY_LABEL: Record<string, Key> = {
  auto: "ask.strategyAuto",
  cypher: "ask.strategyCypher",
  graphrag: "ask.strategyGraphrag",
  explore: "ask.strategyExplore",
};

function renderResult(r: any): Node[] {
  const rows: unknown[][] = r.rows ?? [];
  const cls = r.classification;
  const cypher = (r.cypher ?? "") as string;
  const meta: HTMLElement[] = [];
  if (r.strategy) meta.push(badge(t("ask.strategyUsed", { strategy: r.strategy }), "info"));
  if (cls) meta.push(badge(t("ask.classification", { strategy: cls.strategy, confidence: Number(cls.confidence).toFixed(2) }), "neutral"));

  const out: (Node | null)[] = [
    h(
      "div",
      { class: "card stack" },
      meta.length ? h("div", { class: "row" }, ...meta) : null,
      r.answer ? h("p", { class: "answer-prose" }, r.answer) : null,
      r.asOf ? h("small", { class: "muted" }, asOfSummary(r.asOf)) : null,
      ...(r.warnings ?? []).map((w: string) => h("div", { class: "alert alert-warn" }, icon("findings"), h("div", { class: "alert-body" }, w))),
    ),
    r.columns?.length && rows.length
      ? h("div", { class: "stack-sm" }, h("h3", {}, t("ask.resultsSection", { count: rows.length })), table(r.columns, rows.map((row) => row.map(fmt))))
      : r.rows
        ? h("p", { class: "muted" }, t("ask.noRows"))
        : null,
    r.truncated ? h("p", { class: "muted" }, t("ask.truncated")) : null,
    cypher
      ? collapsible(
        t("ask.querySection"),
        [
          h("pre", {}, cypher),
          h("div", { class: "row" }, h("button", {
            type: "button",
            class: "secondary btn-sm",
            onclick: () => void navigator.clipboard.writeText(cypher).then(() => toast(t("ask.copied"), "ok")),
          }, icon("copy"), t("ask.copy"))),
        ],
        false,
      )
      : null,
    (r.evidence ?? []).length
      ? collapsible(
        t("ask.evidence", { count: r.evidence.length }),
        r.evidence.map((e: any) =>
          h("div", { class: "involved-item" },
            h("strong", { class: "mono" }, fmt(e.key)),
            e.score !== undefined ? h("span", { class: "muted tabular" }, ` (${Number(e.score).toFixed(2)})`) : null,
            e.path?.length ? h("div", { class: "muted" }, e.path.join(" → ")) : null),
        ),
        false,
      )
      : null,
    (r.steps ?? []).length
      ? collapsible(
        t("ask.steps", { count: r.steps.length }),
        r.steps.map((s: any) => h("pre", {}, `${s.tool} ${s.input ? JSON.stringify(s.input) : ""}${s.error ? `\n${s.error}` : ""}`)),
        false,
      )
      : null,
    (r.attempts ?? []).length
      ? collapsible(
        t("ask.attempts", { count: r.attempts.length }),
        r.attempts.map((a: any) => h("pre", {}, a.cypher + (a.error ? `\n-- ${a.error}` : ""))),
        false,
      )
      : null,
  ];
  return out.filter((n): n is Node => !!n);
}

export function renderAsk(root: HTMLElement, ctx: Ctx): void {
  const pid = ctx.project.id;
  let busy = false;

  const q = h("textarea", { rows: "3", placeholder: t("ask.placeholder"), "aria-label": t("ask.inputLabel") });
  const submitBtn = h("button", { type: "submit" }, icon("ask"), t("ask.button"));
  const strategy = select(ASK_STRATEGIES.map((s): [string, string] => [s, t(STRATEGY_LABEL[s] ?? "ask.strategyAuto")]), "auto");
  const cypherOnly = h("input", { type: "checkbox" });
  const when = select([["none", t("ask.earlierNone")], ["time", t("ask.earlierTime")], ["revision", t("ask.earlierRevision")]], "none");
  const time = h("input", { type: "datetime-local" });
  const revision = h("input", { type: "text", placeholder: t("ask.revisionPlaceholder") });
  const timeField = field(t("ask.earlierTime"), time);
  const revisionField = field(t("ask.earlierRevision"), revision);
  const out = h("div", { class: "stack" }, emptyState("ask", t("ask.emptyTitle"), t("ask.emptyDesc")));
  const hist = h("div", { class: "chips" });

  const sync = (): void => {
    timeField.hidden = when.value !== "time";
    revisionField.hidden = when.value !== "revision";
  };

  const drawHistory = (): void => {
    const list = histories.get(pid) ?? [];
    clear(
      hist,
      ...(list.length
        ? [h("small", { class: "muted" }, t("ask.history")), ...list.map((x) =>
          h("button", { type: "button", class: "secondary chip", onclick: () => { q.value = x; q.focus(); } }, x))]
        : []),
    );
  };

  const go = async (): Promise<void> => {
    if (busy) return;
    if (q.value.trim().length < 3) {
      clear(out);
      showError(out, t("ask.tooShort"));
      q.focus();
      return;
    }
    busy = true;
    submitBtn.disabled = true;
    clear(submitBtn, icon("ask"), t("ask.working"));
    clear(out, h("div", { class: "card muted" }, t("ask.working")));

    const form: AskForm = {
      question: q.value,
      strategy: strategy.value,
      cypherOnly: cypherOnly.checked,
      when: when.value as AskForm["when"],
      time: time.value,
      revision: revision.value,
    };
    try {
      const r = await api(pid, "POST", "/v1/query/nl", undefined, buildAskBody(pid, form));
      histories.set(pid, pushHistory(histories.get(pid) ?? [], q.value));
      drawHistory();
      clear(out, ...renderResult(r));
    } catch (e) {
      const msg = e instanceof ApiError ? askErrorMessage(e.status, e.message) : e instanceof Error ? e.message : String(e);
      clear(out);
      showError(out, msg, () => void go());
    } finally {
      busy = false;
      submitBtn.disabled = false;
      clear(submitBtn, icon("ask"), t("ask.button"));
    }
  };

  const chips = ASK_EXAMPLES.map((ex) => h("button", {
    type: "button",
    class: "secondary chip",
    onclick: () => {
      q.value = ex.text;
      q.focus();
      q.setSelectionRange(ex.text.length, ex.text.length);
    },
  }, ex.label));

  when.addEventListener("change", sync);
  q.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      void go();
    }
  });
  sync();
  drawHistory();

  const options = collapsible(
    t("ask.options"),
    [
      h("div", { class: "row-end" }, field(t("ask.strategy"), strategy), field(t("ask.earlier"), when), timeField, revisionField),
      h("label", { class: "check-row" }, cypherOnly, h("span", {}, t("ask.cypherOnly"))),
    ],
    false,
  );

  const submitShortcut = isMacPlatform()
    ? "⌘ + Enter"
    : getLanguage() === "de"
      ? "Strg + Enter"
      : "Ctrl + Enter";

  const queryCard = h(
    "form",
    { class: "card stack", onsubmit: (ev: Event) => { ev.preventDefault(); void go(); } },
    q,
    h("div", { class: "row-between" }, h("small", { class: "muted" }, t("ask.submitHint", { shortcut: submitShortcut })), submitBtn),
    h("div", { class: "chips" }, h("small", { class: "muted" }, t("ask.examples")), ...chips),
    hist,
  );

  clear(
    root,
    h(
      "div",
      { class: "page-header" },
      h("div", { class: "page-header-text" }, h("h1", {}, t("ask.title")), h("p", { class: "page-subtitle" }, t("ask.subtitle"))),
    ),
    queryCard,
    options,
    out,
  );
}
