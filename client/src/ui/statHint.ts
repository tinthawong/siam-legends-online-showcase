// แถบแนะนำค่าพลังตามอาชีพ ใต้หน้าต่างค่าพลัง (shared/statGuide.ts) · ยังไม่มีอาชีพ = ซ่อน
import { STAT_RESET_COST } from "../../../shared/game";
import { statGuideText } from "../../../shared/statGuide";
import type { ClassId } from "../../../shared/classConfig";

export function mountStatHint(panel: HTMLElement, onReset?: () => void) {
  const el = document.createElement("div");
  el.id = "stat-guide"; el.hidden = true;
  el.style.cssText = "position:absolute;left:8px;right:8px;bottom:-4px;transform:translateY(100%);padding:6px 10px;border-radius:8px;border:1px solid #c9962e;background:rgba(21,13,34,.92);color:#ffe9a8;font-size:13px;line-height:1.35;pointer-events:none;";
  panel.appendChild(el);
  if (onReset) {   // ปุ่มรีเซ็ตค่าพลัง (STAT_RESET_COST เบี้ย) มุมล่างขวาของหน้าต่าง
    const b = document.createElement("button");
    b.type = "button"; b.id = "stat-reset"; b.innerHTML = `รีเซ็ตค่าพลัง<br>ครั้งแรกฟรี · ต่อไป ${STAT_RESET_COST.toLocaleString("en-US")} เบี้ย`;
    b.style.cssText = "position:absolute;left:11.5cqw;top:7.4cqw;transform:translateY(-50%);width:15.5cqw;min-height:44px;padding:0.5cqw 0.8cqw;border-radius:8px;border:1px solid #c9962e;background:rgba(21,13,34,.92);color:#ffe9a8;font:inherit;font-size:max(11px,1.55cqw);line-height:1.2;cursor:pointer;z-index:5;pointer-events:auto;touch-action:manipulation;";
    // ไม่ใช้ confirm() (มือถือ/โหมดเต็มจอ/แอปบางตัวบล็อกกล่องยืนยัน จึงกดแล้วเงียบ): แตะครั้งแรก = ถามยืนยันบนปุ่มเอง · แตะอีกครั้งภายใน 5 วิ = รีเซ็ต
    const label = b.innerHTML; let armed: ReturnType<typeof setTimeout> | null = null;
    const disarm = () => { if (armed) clearTimeout(armed); armed = null; b.innerHTML = label; b.style.background = "rgba(21,13,34,.92)"; };
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      if (armed) { disarm(); onReset(); return; }
      b.innerHTML = "แตะอีกครั้ง<br>เพื่อยืนยัน"; b.style.background = "#8a2a2a";
      armed = setTimeout(disarm, 5000);
    });
    panel.appendChild(b);
  }
  return (cls: ClassId | null | undefined) => { const t = statGuideText(cls); el.textContent = t; el.hidden = !t; };
}
