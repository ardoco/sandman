import { t } from "../i18n";
import { cmd, SecretsState } from "../api";
import { badge, clear, h, icon, showError, toast } from "./dom";

export function secretsBox(onChange?: (present: boolean) => void): { el: HTMLElement; check: (checkout: string) => Promise<boolean> } {
  let checkout = "";
  const statusSlot = h("span", {});
  const btn = h("button", { type: "button", class: "btn-sm" }, icon("keys"), t("secrets.generate"));
  const hint = h("small", {}, t("secrets.hint"));
  const msg = h("div", {});
  const el = h("div", { hidden: true });

  async function check(path: string): Promise<boolean> {
    checkout = path.trim();
    if (!checkout) {
      el.hidden = true;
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
