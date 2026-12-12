// บัตรเปลี่ยนอาชีพ (ผู้ใช้สั่ง 2026-10-21): กดใช้ในกระเป๋า → เลือกอาชีพใหม่ (4 อาชีพ ยกเว้นอาชีพปัจจุบัน) → ยืนยัน → ส่ง use { cls } · server ตรวจ/รีเซ็ตเอง
import { ensureUiTheme } from "./theme/uiTheme";
import { button, confirmDialog } from "./theme/uiKit";
import { PICKABLE_CLASS_IDS, type ClassId } from "../../../shared/classConfig";
import { classNameOf } from "../../../shared/classNames";

export function pickClassCard(current: ClassId | null | undefined, onPick: (cls: ClassId) => void): void {
  ensureUiTheme();
  const back = document.createElement("div"); back.className = "uw-back";
  const dlg = document.createElement("div"); dlg.className = "uw-dialog"; dlg.setAttribute("role", "dialog"); dlg.setAttribute("aria-modal", "true");
  const h = document.createElement("h3"); h.textContent = "บัตรเปลี่ยนอาชีพ";
  const p = document.createElement("p"); p.textContent = `อาชีพปัจจุบัน: ${classNameOf(current ?? null)} · เลือกอาชีพใหม่ (ค่าพลัง สกิล และสายจะถูกรีเซ็ต คืนแต้มทั้งหมด)`;
  const list = document.createElement("div"); list.style.cssText = "display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:10px 0";
  const close = () => back.remove();
  for (const c of PICKABLE_CLASS_IDS) {
    const b = button(classNameOf(c), { variant: c === current ? undefined : "main" });
    if (c === current) { b.disabled = true; b.title = "อาชีพปัจจุบัน"; }
    b.onclick = async () => {
      close();
      if (await confirmDialog({ title: `เปลี่ยนเป็น${classNameOf(c)}?`, text: "ค่าพลัง สกิล และสายจะถูกรีเซ็ต คืนแต้มทั้งหมด · อาวุธของอาชีพเดิมถูกถอดเข้ากระเป๋า · ใช้บัตร 1 ใบ", okText: "เปลี่ยนอาชีพ", cancelText: "ยกเลิก" })) onPick(c);
    };
    list.appendChild(b);
  }
  const cancel = button("ยกเลิก"); cancel.onclick = close;
  const acts = document.createElement("div"); acts.className = "acts"; acts.appendChild(cancel);
  dlg.append(h, p, list, acts); back.appendChild(dlg); document.body.appendChild(back);
  back.addEventListener("pointerdown", (e) => { if (e.target === back) close(); });
}
