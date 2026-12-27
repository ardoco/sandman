import { t } from "../i18n";
import { cmd, SecretsState } from "../api";
import { badge, clear, h, icon, showError, toast } from "./dom";

export function secretsBox(onChange?: (present: boolean) => void): { el: HTMLElement; check: (checkout: string) => Promise<boolean> } {
  let checkout = "";
  const statusSlot = h("span", {});
  const btn = h("button", { type: "button", class: "btn-sm" }, icon("keys"), t("secrets.generate"));
  const msg = h("div", {});
  const el = h(
    "div",
    { class: "inline-band stack-sm" },
    h("div", { class: "row-between" }, statusSlot, btn),
    h("small", {}, t("secrets.hint")),
    msg,
  );
  el.hidden = true;

  async function check(path: string): Promise<boolean> {
    checkout = path.trim();
    if (!checkout) {
      el.hidden = true;
      return false;
    }
    try {
      const s = await cmd<SecretsState>("secrets_state", { checkout });
      clear(statusSlot, badge(t(s.present ? "secrets.present" : "secrets.missing"), s.present ? "ok" : "warn"));
      btn.disabled = s.present;
      btn.className = s.present ? "secondary btn-sm" : "btn-sm";
      el.hidden = false;
      onChange?.(s.present);
      return s.present;
    } catch {
      el.hidden = true;
      return false;
    }
  }

  btn.addEventListener("click", async () => {
    clear(msg);
    btn.disabled = true;
    try {
      await cmd("generate_secrets", { checkout });
      toast(t("secrets.done"), "ok");
    } catch (e) { showError(msg, e); }
    await check(checkout);
  });

  return { el, check };
}
