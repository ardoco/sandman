import { listenEvent } from "../events";
import { t } from "../i18n";
import { entryMarker, LogBook, LogScroll, scrollTarget, trackScroll } from "../logic";
import { clear, h } from "./dom";

export const book = new LogBook();
const CHANNELS = ["stack-log", "ingest-log"];
let scroll: LogScroll = { top: 0, follow: true };
const listeners = new Set<() => void>();
export const notify = (): void => listeners.forEach((l) => l());

let started: Promise<void> | undefined;
export const startLog = (): Promise<void> => started ??= Promise.all(CHANNELS.map((c) => listenEvent<string>(c, (payload) => { book.append(c, payload); notify(); }))).then(() => undefined);

export const logBegin = (channel: string, title: string): void => { book.begin(channel, title); notify(); };
export const logEnd = (channel: string, code?: number): void => { book.end(channel, code); notify(); };

export async function logPanel(): Promise<{ el: HTMLElement; stop: () => void }> {
  await startLog();
  const body = h("div", {});
  const summary = h("summary", {});
  const el = h("details", { class: "logpanel" }, summary, body);
  let drawing = false;
  const draw = () => {
    const last = book.entries.at(-1);
    clear(summary, `${t("log.title")} (${book.entries.length})${last ? ` - ${entryMarker(last)}` : ""}`);
    if (!el.open) return;
    clear(body, ...(book.entries.length ? book.entries.map((e) => h("div", { class: "logentry" },
      h("strong", {}, e.title), " ", h("span", { class: e.state === "failed" ? "failed" : "muted" }, entryMarker(e)),
      e.lines.length ? h("pre", { class: "log" }, e.lines.join("\n")) : null)) : [h("span", { class: "muted" }, t("log.empty"))]));
    const place = () => { body.scrollTop = scrollTarget(scroll, body.clientHeight, body.scrollHeight); };
    drawing = true;
    place();
    requestAnimationFrame(() => { place(); drawing = false; });
  };
  body.addEventListener("scroll", () => { if (!drawing) scroll = trackScroll(body.scrollTop, body.clientHeight, body.scrollHeight); });
  listeners.add(draw);
  el.addEventListener("toggle", draw);
  draw();
  return { el, stop: () => { listeners.delete(draw); } };
}
