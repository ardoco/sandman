import { listen } from "@tauri-apps/api/event";
import { cmd, Ctx, Lifecycle, ManagedStatus, Project, StackState } from "../api";
import { Key, localizeError, t } from "../i18n";
import { lastLines, stackActive, stackLabel, windowTitle } from "../logic";
import { clear, h, progressBar, toast } from "./dom";
import { book, logBegin, logEnd, logPanel } from "./log";
import { dockerBox } from "./docker";
import { renderAsk } from "./ask";
import { renderClassification } from "./classification";
import { renderFindings } from "./findings";
import { renderExport } from "./export";
import { renderGraph } from "./graph";
import { renderIngest } from "./ingest";
import { renderLinks } from "./links";
import { renderOverview } from "./overview";
import { renderTraceView } from "./traceview";
import { renderKeys } from "./keys";
import { renderAppSettings } from "./appsettings";
import { renderWorkflows } from "./workflows";

const TABS = ["Overview", "Ingest", "Classification", "Workflows", "Findings", "Trace links", "Trace viewer", "Ask", "Graph", "Export"];
const TAB_KEYS: Record<string, Key> = { "Overview": "tab.overview", "Ingest": "tab.ingest", "Classification": "tab.classification", "Workflows": "tab.workflows", "Findings": "tab.findings", "Trace links": "tab.traceLinks", "Trace viewer": "tab.traceViewer", "Ask": "tab.ask", "Graph": "tab.graph", "Export": "tab.export" };

export async function renderProject(root: HTMLElement, project: Project, leave: () => void): Promise<void> {
  const local = project.mode === "local";
  let stack: StackState | null = null;
  let cleanup: (() => void) | void = undefined;
  let tab = "Overview";
  const state = h("span", { class: "muted" });
  const header = h("header", {});
  const notice = h("p", { class: "notice" });
  const updateBox = h("div", { class: "notice", hidden: true });
  let missing: string[] = [];
  const nav = h("nav", {});
  const content = h("div", { class: "content" });
  const busy = progressBar(t("header.working"));
  const start = h("button", { onclick: () => run("stack_up") }, t("header.start"));
  const stop = h("button", { class: "secondary", onclick: () => run("stack_down") }, t("header.stop"));
  start.hidden = stop.hidden = !local;
  const docker = local ? dockerBox((ready) => { start.disabled = !ready; }) : null;
  const ctx: Ctx = { project, go: (t) => select(t) };

  async function run(command: "stack_up" | "stack_down"): Promise<void> {
    busy.hidden = false;
    start.disabled = stop.disabled = true;
    logBegin("stack-log", t(command === "stack_up" ? "log.start" : "log.stop", { project: project.name }));
    let exit: number | undefined;
    try {
      const r = await cmd<Lifecycle>(command, { projectId: project.id });
      exit = r.code;
      if (r.code === 0) toast(t("common.done"));
      else {
        const tail = lastLines(book.tail("stack-log"));
        toast(`${r.hint ? localizeError(r.hint) : t("project.commandFailed", { code: r.code })}${tail ? `\n${tail}` : ""}`, "error");
      }
    } catch (e) { toast(String(e instanceof Error ? e.message : e), "error"); }
    logEnd("stack-log", exit);
    busy.hidden = true;
    stop.disabled = false;
    start.disabled = !(docker?.ready() ?? true);
    await refresh();
    select(tab);
  }
  async function refresh(): Promise<void> {
    if (!local) return;
    try { stack = await cmd<StackState>("stack_state", { projectId: project.id }); } catch { stack = null; }
    clear(state, stack ? `${stackLabel(stack.state)}${stack.ready ? ` (${t("stack.ready")})` : ""}` : stackLabel("unknown"));
    void cmd("set_title", { title: windowTitle(project.name, local ? (stack?.state ?? "unknown") : null) }).catch(() => undefined);
  }
  async function checkManaged(): Promise<void> {
    const s = await cmd<ManagedStatus>("managed_update_status", { id: project.id }).catch(() => null);
    if (s?.status !== "outdated") return;
    const bar = progressBar(t("update.button"));
    const button = h("button", { onclick: async () => {
      button.disabled = true;
      bar.hidden = false;
      try {
        await cmd("update_managed_project", { id: project.id });
        clear(updateBox, t(stackActive(stack?.state) ? "update.restart" : "update.done"));
      } catch (e) { button.disabled = false; bar.hidden = true; toast(String(e instanceof Error ? e.message : e), "error"); }
    } }, t("update.button"));
    updateBox.hidden = false;
    clear(updateBox, h("span", {}, t("update.project", { installed: s.installed, app: s.app })), " ", button, bar);
  }
  async function select(t: string): Promise<void> {
    tab = t;
    cleanup?.();
    cleanup = undefined;
    nav.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b.dataset.tab === t));
    const view = h("div", {});
    clear(content, view);
    try {
      switch (t) {
        case "Overview": cleanup = await renderOverview(view, ctx, stack); break;
        case "Ingest": cleanup = await renderIngest(view, ctx); break;
        case "Classification": cleanup = await renderClassification(view, ctx); break;
        case "Workflows": cleanup = await renderWorkflows(view, ctx); break;
        case "Findings": await renderFindings(view, ctx); break;
        case "Trace links": await renderLinks(view, ctx); break;
        case "Trace viewer": cleanup = await renderTraceView(view, ctx); break;
        case "Ask": renderAsk(view, ctx); break;
        case "Graph": cleanup = await renderGraph(view, ctx); break;
        case "Export": await renderExport(view, ctx); break;
        case "Keys": await renderKeys(view); break;
        case "Settings": await renderAppSettings(view, { ctx }); break;
      }
    } catch (e) { view.append(h("p", { class: "error" }, e instanceof Error ? e.message : String(e))); }
  }
  async function confirmClose(): Promise<boolean> {
    if (!local) return true;
    await refresh();
    if (!stack || stack.state === "stopped") return true;
    return new Promise((resolve) => {
      const done = (v: boolean) => { dlg.remove(); resolve(v); };
      const command = project.managed ? `docker compose -f ${project.checkout}/deploy/docker-compose.yml down` : `make -C ${project.checkout} down`;
      const dlg = h("div", { class: "modal" }, h("div", { class: "dialog" },
        h("p", {}, t("project.stackRunning")),
        h("pre", {}, command),
        h("div", { class: "row" },
          h("button", { onclick: async () => { await cmd("stack_down", { projectId: project.id }).catch(() => undefined); done(true); } }, t("project.stopContainers")),
          h("button", { class: "secondary", onclick: () => { navigator.clipboard?.writeText(command); done(true); } }, t("project.keepRunning")),
          h("button", { class: "secondary", onclick: () => done(false) }, t("common.cancel")))));
      document.body.append(dlg);
    });
  }

  const logs = await logPanel();
  const unClose = await listen("close-requested", async () => { if (await confirmClose()) await cmd("quit_app"); });
  const timer = setInterval(refresh, 5000);
  const onKey = (e: KeyboardEvent) => {
    const n = Number(e.key);
    if ((e.ctrlKey || e.metaKey) && n >= 1 && n <= TABS.length) { e.preventDefault(); void select(TABS[n - 1]); }
  };
  document.addEventListener("keydown", onKey);
  const teardown = () => {
    clearInterval(timer); docker?.stop(); logs.stop(); unClose(); cleanup?.();
    document.removeEventListener("keydown", onKey);
    void cmd("set_title", { title: "SANDMAN" }).catch(() => undefined);
  };

  const relabel = () => {
    start.textContent = t("header.start");
    stop.textContent = t("header.stop");
    clear(header, h("img", { src: "/logo.png", alt: "", class: "logo" }), h("strong", {}, project.name), state, start, stop,
      h("button", { class: "secondary", onclick: () => select("Keys") }, t("common.keys")),
      h("button", { class: "secondary", onclick: () => select("Settings") }, t("common.settings")),
      h("button", { class: "secondary", onclick: async () => { if (await confirmClose()) { teardown(); leave(); } } }, t("header.switchProject")));
    clear(nav, ...TABS.map((id) => h("button", { class: "tab", "data-tab": id, onclick: () => select(id) }, t(TAB_KEYS[id]))));
    nav.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
    notice.textContent = t(missing.length > 1 ? "project.missingMany" : "project.missingOne", { names: missing.join(", ") });
    void refresh();
  };
  ctx.onLanguage = relabel;
  clear(root, header, busy, nav, docker?.el, updateBox, content, logs.el);
  relabel();
  if (local) {
    const names = project.managed ? ["docker", "sh"] : project.cliCommand ? ["make", "docker"] : ["make", "docker", "uv"];
    missing = await cmd<string[]>("missing_tools", { names }).catch(() => []);
    if (missing.length) { relabel(); content.before(notice); }
  }
  await refresh();
  if (project.managed) void checkManaged();
  await select("Overview");
}
