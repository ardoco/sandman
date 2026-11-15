import { localizeError, t } from "../i18n";
import { cmd, SecretsState } from "../api";
import { h, showError, toast } from "./dom";
import { logBegin, logEnd } from "./log";

export function secretsBox(onChange?: (present: boolean) => void): { el: HTMLElement; check: (checkout: string) => Promise<boolean>; error: () => string | undefined } {
  let checkout = "";
  let error: string | undefined;
  const status = h("span", {});
  const btn = h("button", { type: "button", class: "secondary" }, t("secrets.generate"));
  const msg = h("div", {});
  const el = h("div", { class: "field" }, h("div", { class: "row" }, status, btn),
    h("small", {}, t("secrets.hint")), msg);
  status.textContent = t("secrets.missing");
  btn.disabled = true;
  async function check(path: string): Promise<boolean> {
    checkout = path;
    error = undefined;
    if (!path) {
      status.textContent = t("secrets.missing");
      btn.disabled = true;
      return false;
    }
    try {
      const s = await cmd<SecretsState>("secrets_state", { checkout });
      status.textContent = t(s.present ? "secrets.present" : "secrets.missing");
      btn.disabled = s.present;
      onChange?.(s.present);
      return s.present;
    } catch (e) {
      error = localizeError(e instanceof Error ? e.message : String(e));
      status.textContent = "";
      btn.disabled = true;
      return false;
    }
  }
  btn.addEventListener("click", async () => {
    msg.replaceChildren();
    btn.disabled = true;
    logBegin("stack-log", t("log.secrets"));
    let exit: number | undefined;
    try {
      await cmd("generate_secrets", { checkout });
      exit = 0;
      toast(t("secrets.done"));
    } catch (e) { showError(msg, e); }
    logEnd("stack-log", exit);
    await check(checkout);
  });
  return { el, check, error: () => error };
}
