import { localizeError, t } from "../i18n";
import { cmd, SecretsState } from "../api";
import { badge, clear, h, icon, showError, toast } from "./dom";
import { logBegin, logEnd } from "./log";

export function secretsBox(onChange?: (present: boolean) => void): {
  el: HTMLElement;
  check: (checkout: string) => Promise<boolean>;
  error: () => string | undefined;
} {
  let checkout = "";
  let error: string | undefined;
  const statusSlot = h("span", {});
  const btn = h("button", { type: "button", class: "btn-sm", disabled: true }, icon("keys"), t("secrets.generate"));
  const hint = h("small", {}, t("secrets.hint"));
  const msg = h("div", {});
  clear(statusSlot, badge(t("secrets.missing"), "warn"));
  const el = h("div", { class: "inline-band stack-sm" }, h("div", { class: "row-between" }, statusSlot, btn), hint, msg);

  async function check(path: string): Promise<boolean> {
    checkout = path.trim();
    error = undefined;
    if (!checkout) {
      el.className = "inline-band stack-sm";
      clear(statusSlot, badge(t("secrets.missing"), "warn"));
      btn.disabled = true;
      clear(el, h("div", { class: "row-between" }, statusSlot, btn), hint, msg);
      return false;
    }
    try {
      const s = await cmd<SecretsState>("secrets_state", { checkout });
      if (s.present) {
        el.className = "row";
        clear(el, badge(t("secrets.present"), "ok"));
      } else {
        el.className = "inline-band stack-sm";
        clear(statusSlot, badge(t("secrets.missing"), "warn"));
        btn.disabled = false;
        clear(el, h("div", { class: "row-between" }, statusSlot, btn), hint, msg);
      }
      onChange?.(s.present);
      return s.present;
    } catch (e) {
      error = localizeError(e instanceof Error ? e.message : String(e));
      clear(statusSlot);
      btn.disabled = true;
      return false;
    }
  }

  btn.addEventListener("click", async () => {
    clear(msg);
    btn.disabled = true;
    logBegin("stack-log", t("log.secrets"));
    let exit: number | undefined;
    try {
      await cmd("generate_secrets", { checkout });
      exit = 0;
      toast(t("secrets.done"), "ok");
    } catch (e) { showError(msg, e); }
    logEnd("stack-log", exit);
    await check(checkout);
  });

  return { el, check, error: () => error };
}
