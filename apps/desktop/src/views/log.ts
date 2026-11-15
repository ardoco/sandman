import { listen } from "@tauri-apps/api/event";
import { t } from "../i18n";
import { entryMarker, LogBook, LogScroll, scrollTarget, trackScroll } from "../logic";
import { clear, h } from "./dom";

export const book = new LogBook();
const CHANNELS = ["stack-log", "ingest-log"];
let scroll: LogScroll = { top: 0, follow: true };
const listeners = new Set<() => void>();
export const notify = (): void => listeners.forEach((l) => l());

export const logBegin = (channel: string, title: string): void => { book.begin(channel, title); notify(); };
export const logEnd = (channel: string, code?: number): void => { book.end(channel, code); notify(); };

export async function logPanel(): Promise<{ el: HTMLElement; stop: () => void }> {
  const body = h("div", {});
  const summary = h("summary", {});
  const el = h("details", { class: "logpanel" }, summary, body);
  const draw = () => {
    const last = book.entries.at(-1);
    clear(summary, `${t("log.title")} (${book.entries.length})${last ? ` - ${entryMarker(last)}` : ""}`);
    if (!el.open) return;
    clear(body, ...(book.entries.length ? book.entries.map((e) => h("div", { class: "logentry" },
      h("strong", {}, e.title), " ", h("span", { class: e.state === "failed" ? "failed" : "muted" }, entryMarker(e)),
      e.lines.length ? h("pre", { class: "log" }, e.lines.join("\n")) : null)) : [h("span", { class: "muted" }, t("log.empty"))]));
    body.scrollTop = scrollTarget(scroll, body.clientHeight, body.scrollHeight);
  };
  body.addEventListener("scroll", () => { scroll = trackScroll(body.scrollTop, body.clientHeight, body.scrollHeight); });
  listeners.add(draw);
  el.addEventListener("toggle", draw);
  const unlisten = await Promise.all(CHANNELS.map((c) => listen<string>(c, (e) => { book.append(c, e.payload); if (el.open) draw(); })));
  draw();
  return { el, stop: () => { listeners.delete(draw); unlisten.forEach((u) => u()); } };
}
