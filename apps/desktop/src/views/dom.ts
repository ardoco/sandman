import { t } from "../i18n";

export type Child = Node | string | null | undefined | false;
export type BadgeVariant = "ok" | "warn" | "bad" | "info" | "neutral";

const SVG_NS = "http://www.w3.org/2000/svg";

const ICONS = {
  sandman: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><path d="M10 6.5h4M6.5 10v4M17.5 10v4M10 17.5h4"/>',
  overview: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  ingest: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M4 19h16"/>',
  classification: '<path d="M3 6h6l2 2h10v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6z"/><path d="M9 14h6"/><path d="M9 11h3"/>',
  findings: '<path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  links: '<path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>',
  traceview: '<rect x="3" y="4" width="4" height="16" rx="1"/><rect x="10" y="4" width="4" height="16" rx="1"/><rect x="17" y="4" width="4" height="16" rx="1"/>',
  ask: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M9.5 9a2.5 2.5 0 0 1 5 0c0 1.5-2.5 2-2.5 3.5"/><path d="M12 16h.01"/>',
  graph: '<circle cx="6" cy="6" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="M8.5 6h7M6 8.5v7M18 8.5v7M8 16.5l8-9"/>',
  workflows: '<circle cx="12" cy="12" r="9"/><path d="m10 8 6 4-6 4V8z"/>',
  export: '<path d="M12 15V3"/><path d="m7 8 5-5 5 5"/><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
  keys: '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m11 12 9-9"/><path d="m17 6 3 3"/><path d="m14 9 2 2"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  switch: '<path d="M16 3h5v5"/><path d="M4 20 21 3"/><path d="M21 16v5h-5"/><path d="M15 15 21 21"/><path d="M4 4l5 5"/>',
  play: '<polygon points="6 4 20 12 6 20 6 4"/>',
  stop: '<rect x="5" y="5" width="14" height="14" rx="2"/>',
  terminal: '<polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/>',
  "chevron-right": '<polyline points="9 18 15 12 9 6"/>',
  "chevron-down": '<polyline points="6 9 12 15 18 9"/>',
  sidebar: '<rect x="3" y="4" width="18" height="16" rx="2"/><line x1="9" y1="4" x2="9" y2="20"/>',
  plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  folder: '<path d="M3 6a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6z"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>',
  search: '<circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
  filter: '<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>',
  "zoom-in": '<circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="11" y1="8" x2="11" y2="14"/><line x1="8" y1="11" x2="14" y2="11"/>',
  "zoom-out": '<circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/><line x1="8" y1="11" x2="14" y2="11"/>',
  fit: '<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>',
  edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>',
  external: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>',
  check: '<polyline points="20 6 9 17 4 12"/>',
  alert: '<circle cx="12" cy="12" r="9"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>',
  info: '<circle cx="12" cy="12" r="9"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
  x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  server: '<rect x="3" y="4" width="18" height="6" rx="1.5"/><rect x="3" y="14" width="18" height="6" rx="1.5"/><line x1="7" y1="7" x2="7.01" y2="7"/><line x1="7" y1="17" x2="7.01" y2="17"/>',
  laptop: '<rect x="4" y="4" width="16" height="11" rx="1.5"/><path d="M2 19h20"/>',
  layers: '<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 12 12 17 22 12"/><polyline points="2 17 12 22 22 17"/>',
  "arrow-right": '<line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>',
} as const;

export type IconName = keyof typeof ICONS;

export function icon(name: IconName, className = ""): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.5");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", className ? `icon ${className}` : "icon");
  svg.innerHTML = ICONS[name];
  return svg;
}

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Record<string, unknown> = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v as EventListener);
    else if (k === "class") el.className = String(v);
    else if (typeof v === "boolean" || k === "value" || k === "checked" || k === "disabled") (el as any)[k] = v;
    else if (v !== undefined && v !== null) el.setAttribute(k, String(v));
  }
  el.append(...children.filter((c): c is Node | string => c !== null && c !== undefined && c !== false).map((c) => (typeof c === "string" ? document.createTextNode(c) : c)));
  return el;
}

export function clear(el: Element, ...children: Child[]): void {
  el.replaceChildren(...children.filter((c): c is Node | string => c !== null && c !== undefined && c !== false).map((c) => (typeof c === "string" ? document.createTextNode(c) : c)));
}

export function trapFocus(container: HTMLElement): () => void {
  const selector = 'a[href], button:not(:disabled), input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';
  const getFocusable = () =>
    [...container.querySelectorAll<HTMLElement>(selector)].filter((el) => !el.closest("[hidden]") && el.tabIndex !== -1);
  const onKeyDown = (ev: KeyboardEvent) => {
    if (ev.key !== "Tab") return;
    const focusables = getFocusable();
    if (!focusables.length) return;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement as HTMLElement | null;
    if (ev.shiftKey) {
      if (!active || active === first || !container.contains(active)) {
        ev.preventDefault();
        last.focus();
      }
    } else if (!active || active === last || !container.contains(active)) {
      ev.preventDefault();
      first.focus();
    }
  };
  container.addEventListener("keydown", onKeyDown);
  return () => container.removeEventListener("keydown", onKeyDown);
}

export function bindSlashFocus(input: HTMLInputElement): () => void {
  const onKey = (ev: KeyboardEvent) => {
    if (
      ev.key === "/" &&
      !ev.ctrlKey &&
      !ev.metaKey &&
      !ev.altKey &&
      !(ev.target instanceof HTMLInputElement) &&
      !(ev.target instanceof HTMLTextAreaElement) &&
      !(ev.target instanceof HTMLSelectElement) &&
      !(ev.target instanceof HTMLElement && ev.target.isContentEditable) &&
      !document.querySelector(".modal")
    ) {
      ev.preventDefault();
      input.focus();
      input.select();
    }
  };
  document.addEventListener("keydown", onKey);
  return () => document.removeEventListener("keydown", onKey);
}

export function isMacPlatform(): boolean {
  return typeof navigator !== "undefined" && /Mac|iPhone|iPad/i.test(navigator.platform || navigator.userAgent);
}

export function table(headers: string[], rows: Child[][], onRow?: (i: number) => void, selectedIndex?: number): HTMLDivElement {
  const rowEls: HTMLTableRowElement[] = [];
  const tbody = h(
    "tbody",
    {},
    ...rows.map((r, i) => {
      const cls = [onRow ? "click" : "", selectedIndex === i ? "selected" : ""].filter(Boolean).join(" ");
      const tr = h(
        "tr",
        {
          ...(cls ? { class: cls } : {}),
          ...(onRow
            ? {
              tabindex: "0",
              "aria-selected": selectedIndex === i ? "true" : "false",
              onclick: () => onRow(i),
              onkeydown: (ev: KeyboardEvent) => {
                if (ev.key === "Enter" || ev.key === " ") {
                  ev.preventDefault();
                  onRow(i);
                } else if (ev.key === "ArrowDown") {
                  ev.preventDefault();
                  rowEls[i + 1]?.focus();
                } else if (ev.key === "ArrowUp") {
                  ev.preventDefault();
                  rowEls[i - 1]?.focus();
                }
              },
            }
            : {}),
        },
        ...r.map((c) => h("td", {}, c)),
      );
      rowEls.push(tr);
      return tr;
    }),
  );
  const tbl = h(
    "table",
    {},
    h("thead", {}, h("tr", {}, ...headers.map((hd) => h("th", {}, hd)))),
    tbody,
  );
  return h("div", { class: "table-wrap" }, tbl);
}

/** Fixed: assigns el.value AFTER appending <option> children so defaults always apply. */
export function select(options: (string | [string, string])[], value = ""): HTMLSelectElement {
  const el = h("select", {}, ...options.map((o) => {
    const [v, label] = typeof o === "string" ? [o, o || t("common.any")] : o;
    return h("option", { value: v }, label);
  }));
  el.value = value;
  return el;
}

export function field(label: string, input: HTMLElement, hint?: string): HTMLLabelElement {
  return h("label", { class: "field" }, h("span", {}, label), input, hint ? h("small", {}, hint) : null);
}

export function badge(text: string, variant: BadgeVariant = "neutral"): HTMLSpanElement {
  const dot = variant === "ok" ? icon("check")
    : variant === "bad" ? icon("alert")
    : variant === "warn" ? icon("findings")
    : h("span", { class: "badge-dot", "aria-hidden": "true" });
  return h("span", { class: `badge badge-${variant}` }, dot, text);
}

export function emptyState(iconName: IconName, title: string, description: string, actionButton?: HTMLElement): HTMLDivElement {
  return h(
    "div",
    { class: "empty-state" },
    h("div", { class: "empty-state-icon" }, icon(iconName, "icon-lg")),
    h("h3", {}, title),
    h("p", {}, description),
    actionButton ?? null,
  );
}

export function collapsible(summaryText: string, content: Child | Child[], defaultOpen = false): HTMLDetailsElement {
  const items = Array.isArray(content) ? content : [content];
  const det = h(
    "details",
    { class: "collapsible", open: defaultOpen },
    h("summary", {}, icon("chevron-right", "collapsible-chevron"), h("span", {}, summaryText)),
    h("div", { class: "collapsible-body" }, ...items),
  );
  return det;
}

function getToastContainer(): HTMLElement {
  let c = document.querySelector<HTMLElement>(".toast-container");
  if (!c) {
    c = h("div", { class: "toast-container", role: "status", "aria-live": "polite" });
    document.body.append(c);
  }
  return c;
}

export function toast(message: string, kind: "info" | "error" | "ok" = "info"): void {
  const container = getToastContainer();
  const ic = kind === "error" ? icon("alert") : kind === "ok" ? icon("check") : icon("info");
  const el = h(
    "div",
    { class: `toast ${kind}` },
    ic,
    h("span", { class: "toast-msg" }, message),
    h("button", { type: "button", class: "toast-close", "aria-label": t("common.dismiss"), onclick: () => el.remove() }, icon("x")),
  );
  container.append(el);
  setTimeout(() => el.remove(), 6000);
}

export function fmt(v: unknown): string {
  return v === null || v === undefined ? "" : typeof v === "string" ? v : JSON.stringify(v);
}

export function setFieldError(el: HTMLElement, message?: string): void {
  const host = el.closest(".field") ?? el;
  host.querySelector(":scope > .field-error")?.remove();
  host.querySelectorAll("input, select").forEach((i) => i.toggleAttribute("aria-invalid", !!message));
  if (message) host.append(h("small", { class: "field-error error", role: "alert" }, message));
}

export const progressBar = (label?: string, hidden = true): HTMLProgressElement => h("progress", { "aria-label": label, hidden });

export function showError(root: Element, e: unknown, retry?: () => void): void {
  const text = e instanceof Error ? e.message : String(e);
  const el = h(
    "div",
    { class: "alert alert-bad", role: "alert" },
    icon("alert"),
    h("div", { class: "alert-body" }, text),
    h(
      "div",
      { class: "alert-actions" },
      retry ? h("button", { type: "button", class: "secondary btn-sm", onclick: () => { el.remove(); retry(); } }, t("common.retry")) : null,
      h("button", { type: "button", class: "ghost icon-btn", "aria-label": t("common.dismiss"), onclick: () => el.remove() }, icon("x")),
    ),
  );
  root.append(el);
}

export function jsonView(v: unknown): HTMLPreElement {
  return h("pre", {}, JSON.stringify(v, null, 2));
}

export function confirmDialog(
  title: string,
  message: string,
  confirmLabel = t("common.confirm"),
  cancelLabel = t("common.cancel"),
  danger = false,
): Promise<boolean> {
  return new Promise((resolve) => {
    const prev = document.activeElement as HTMLElement | null;
    const titleId = `dlg-${Math.random().toString(36).slice(2, 9)}`;
    let untrap: (() => void) | undefined;
    const finish = (val: boolean) => {
      untrap?.();
      document.removeEventListener("keydown", onKey);
      backdrop.remove();
      prev?.focus?.();
      resolve(val);
    };
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") { ev.preventDefault(); finish(false); }
    };
    const cancelBtn = h("button", { type: "button", class: "secondary", onclick: () => finish(false) }, cancelLabel);
    const okBtn = h("button", { type: "button", class: danger ? "danger" : "", onclick: () => finish(true) }, confirmLabel);
    const dlg = h(
      "div",
      { class: "dialog", role: "dialog", "aria-modal": "true", "aria-labelledby": titleId, onclick: (e: Event) => e.stopPropagation() },
      h("h3", { id: titleId }, title),
      h("p", { class: "muted" }, message),
      h("div", { class: "dialog-actions" }, cancelBtn, okBtn),
    );
    const backdrop = h("div", { class: "modal", onclick: () => finish(false) }, dlg);
    untrap = trapFocus(dlg);
    document.addEventListener("keydown", onKey);
    document.body.append(backdrop);
    (danger ? cancelBtn : okBtn).focus();
  });
}

export function promptDialog(
  title: string,
  label: string,
  initialValue = "",
  confirmLabel = t("common.save"),
  cancelLabel = t("common.cancel"),
): Promise<string | null> {
  return new Promise((resolve) => {
    const prev = document.activeElement as HTMLElement | null;
    const titleId = `dlg-${Math.random().toString(36).slice(2, 9)}`;
    const input = h("input", { type: "text", value: initialValue });
    let untrap: (() => void) | undefined;
    const finish = (val: string | null) => {
      untrap?.();
      document.removeEventListener("keydown", onKey);
      backdrop.remove();
      prev?.focus?.();
      resolve(val);
    };
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") { ev.preventDefault(); finish(null); }
    };
    const form = h(
      "form",
      { class: "stack", onsubmit: (ev: Event) => { ev.preventDefault(); finish(input.value); } },
      field(label, input),
      h(
        "div",
        { class: "dialog-actions" },
        h("button", { type: "button", class: "secondary", onclick: () => finish(null) }, cancelLabel),
        h("button", { type: "submit" }, confirmLabel),
      ),
    );
    const dlg = h(
      "div",
      { class: "dialog", role: "dialog", "aria-modal": "true", "aria-labelledby": titleId, onclick: (e: Event) => e.stopPropagation() },
      h("h3", { id: titleId }, title),
      form,
    );
    const backdrop = h("div", { class: "modal", onclick: () => finish(null) }, dlg);
    untrap = trapFocus(dlg);
    document.addEventListener("keydown", onKey);
    document.body.append(backdrop);
    input.focus();
    input.select();
  });
}

export function autoRefresh(load: () => Promise<boolean>, ms = 3000): (() => void) & { kick: () => void } {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;
  const tick = async () => {
    clearTimeout(timer);
    if (stopped || document.hidden) return;
    const again = await load().catch(() => false);
    if (again && !stopped) timer = setTimeout(tick, ms);
  };
  const onVisible = () => { if (!document.hidden) void tick(); };
  document.addEventListener("visibilitychange", onVisible);
  void tick();
  return Object.assign(() => { stopped = true; clearTimeout(timer); document.removeEventListener("visibilitychange", onVisible); }, { kick: () => void tick() });
}
