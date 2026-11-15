import { cmd, DockerStatus } from "../api";
import { t } from "../i18n";
import { dockerBanner } from "../logic";
import { clear, h, progressBar, toast } from "./dom";

const INSTALL_URL = "https://docs.docker.com/get-docker/";
const POLL_MS = 5000;

export interface DockerBox {
  el: HTMLElement;
  ready: () => boolean;
  stop: () => void;
}

export function dockerBox(onChange: (ready: boolean) => void = () => undefined): DockerBox {
  const el = h("div", { class: "notice", hidden: true });
  let ready = true;
  let starting = false;
  let timer: ReturnType<typeof setInterval> | undefined;
  const stop = () => { clearInterval(timer); timer = undefined; };

  function show(s: DockerStatus | null): void {
    const kind = dockerBanner(s);
    const nowReady = kind === null;
    el.hidden = nowReady;
    if (nowReady !== ready) { ready = nowReady; onChange(ready); }
    if (nowReady) { stop(); return; }
    timer ??= setInterval(() => void check(), POLL_MS);
    if (starting) return;
    const button = h("button", { type: "button", onclick: async () => {
      starting = true;
      clear(el, t("docker.starting"), progressBar(t("docker.starting"), false));
      try { await cmd("start_docker"); } catch (e) { toast(String(e instanceof Error ? e.message : e), "error"); }
      starting = false;
      await check();
    } }, t("docker.start"));
    switch (kind) {
      case "install":
        clear(el, h("span", {}, t("docker.notInstalled")), " ",
          h("button", { type: "button", onclick: () => void cmd("open_external", { url: INSTALL_URL }).catch((e) => toast(String(e), "error")) }, t("docker.install")));
        break;
      case "start": clear(el, h("span", {}, t("docker.notRunning")), " ", button); break;
      case "command":
        clear(el, h("span", {}, t("docker.runCommand")), " ", h("code", {}, s!.hint), " ",
          h("button", { type: "button", class: "secondary", onclick: () => void navigator.clipboard?.writeText(s!.hint) }, t("docker.copy")));
        break;
      default: clear(el, h("span", {}, `${t("docker.notRunning")} ${t("docker.manual")}`));
    }
  }

  async function check(): Promise<void> {
    if (starting) return;
    if (!el.isConnected && timer) { stop(); return; }
    show(await cmd<DockerStatus>("docker_status").catch(() => null));
  }

  void check();
  return { el, ready: () => ready, stop };
}
