import { Key, t } from "../i18n";
import { cmd, Ctx, cypher } from "../api";
import { availableFormats, exportFileName, exportSummary, ExportWhat, GENERIC_FORMATS } from "../logic";
import { clear, field, h, icon, select, showError, toast } from "./dom";

const APPROACHES = "MATCH (l:TraceLink {projectId: $projectId, active: true}) RETURN DISTINCT l.approach AS approach ORDER BY approach";

const FORMAT_LABELS: Record<string, Key> = {
  csv: "export.formatCsv",
  json: "export.formatJson",
  "ardoco-sad-sam": "export.formatArdocoSadSam",
  "ardoco-sad-code": "export.formatArdocoSadCode",
  "ardoco-sam-code": "export.formatArdocoSamCode",
  lissa: "export.formatLissa",
};

function formatDisplay(fmt: string): string {
  return fmt in FORMAT_LABELS ? t(FORMAT_LABELS[fmt]) : fmt;
}

export async function renderExport(root: HTMLElement, ctx: Ctx): Promise<void> {
  const id = ctx.project.id;
  const errSlot = h("div", {});
  let approaches: string[] = [];
  try {
    const res = await cypher(id, APPROACHES);
    approaches = res.rows.map((row) => String(row[0])).filter(Boolean);
  } catch (e) {
    showError(errSlot, t("export.approachesError", { error: e instanceof Error ? e.message : String(e) }));
  }

  function block(what: ExportWhat): HTMLElement {
    const formats = availableFormats(ctx.project, what);
    const format = select(formats.map((f): [string, string] => [f.format, formatDisplay(f.format)]), "csv");
    formats.forEach((f, i) => { format.options[i].disabled = f.disabled; });
    const approach = select([["", t("export.allApproaches")], ...approaches.map((a): [string, string] => [a, a])], "");
    const min = h("input", { type: "number", min: "0", max: "1", step: "0.05", value: "0" });
    const rejected = h("input", { type: "checkbox" });
    const codeRoot = h("input", { type: "text" });
    const fApproach = field(t("common.approach"), approach);
    const fMin = field(t("export.minConfidence"), min);
    const fRejected = h("label", { class: "check-row" }, rejected, h("span", {}, t("export.includeRejected")));
    const fCode = field(t("export.codeRoot"), codeRoot, t("export.codeRootHint"));
    const out = h("div", {});
    const button = h("button", { type: "button", onclick: () => void save() }, icon("export"), t("export.button"));
    const generic = () => GENERIC_FORMATS.includes(format.value);

    const sync = () => {
      fApproach.hidden = what !== "tracelinks";
      fMin.hidden = fRejected.hidden = what !== "tracelinks" || !generic();
      fCode.hidden = format.value !== "ardoco-sad-code";
    };
    format.addEventListener("change", sync);
    sync();

    async function save(): Promise<void> {
      clear(out);
      const choice = what === "tracelinks" ? approach.value : "";
      const path = await cmd<string | null>("pick_save", { fileName: exportFileName(ctx.project.id, what, format.value, choice) }).catch((e) => { showError(out, e); return null; });
      if (!path) return;
      button.disabled = true;
      clear(out, h("p", { class: "muted" }, t("export.working")));
      try {
        const common = { projectId: id, format: format.value, approach: choice || undefined, path };
        const r = await cmd<{ rows: number; path: string }>(
          generic() ? "export_generic" : "export_benchmark",
          generic()
            ? { ...common, what, minConfidence: what === "tracelinks" ? Number(min.value) || 0 : undefined, includeRejected: what === "tracelinks" ? rejected.checked : undefined }
            : { ...common, codeRoot: format.value === "ardoco-sad-code" ? codeRoot.value.trim() || undefined : undefined },
        );
        const text = exportSummary(r.rows, r.path);
        toast(text, "ok");
        clear(
          out,
          h(
            "div",
            { class: "alert alert-ok" },
            icon("check"),
            h("div", { class: "alert-body" }, text),
            h("button", { type: "button", class: "secondary btn-sm", onclick: () => void cmd("reveal_file", { path: r.path }).catch((e) => showError(out, e)) }, icon("folder"), t("export.reveal")),
          ),
        );
      } catch (e) { clear(out); showError(out, e); }
      button.disabled = false;
    }

    return h(
      "section",
      { class: "card stack" },
      h(
        "div",
        { class: "stack-sm" },
        h("h3", {}, t(what === "tracelinks" ? "tab.traceLinks" : "tab.findings")),
        h("p", { class: "muted" }, t(what === "tracelinks" ? "export.traceLinksDesc" : "export.findingsDesc")),
      ),
      h("div", { class: "row-end" }, field(t("export.format"), format), fApproach, fMin),
      fCode,
      fRejected,
      formats.some((f) => f.disabled) ? h("small", { class: "muted" }, t("export.noCli")) : null,
      h("div", { class: "row" }, button),
      out,
    );
  }

  clear(
    root,
    h(
      "div",
      { class: "page-header" },
      h("div", { class: "page-header-text" }, h("h1", {}, t("export.title")), h("p", { class: "page-subtitle" }, t("export.subtitle"))),
    ),
    h("div", { class: "form-shell" }, errSlot, block("tracelinks"), block("findings")),
  );
}
