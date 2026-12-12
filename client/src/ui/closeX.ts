// ตัวช่วยปุ่มปิด (X) ใช้ร่วมกันทุกหน้าต่างที่ยังไม่มีปุ่มปิดของตัวเอง (ตอนนี้: กระเป๋า) — หน้าตาเดียวกับปุ่มปิดหน้าต่างสกิล
// ใช้: attachCloseX(windowEl, () => ปิดหน้าต่าง()) · หน้าต่างต้องเป็น position: fixed/absolute/relative (ปุ่มวางมุมขวาบนของหน้าต่าง)
// safe-area: หน้าต่างที่ชิดขอบจอ (มีรอยบาก/แถบระบบ) → ขยับปุ่มเข้ามาไม่ให้อยู่ใต้รอยบาก · ไม่ตั้ง z-index เอง (ใช้ --z-win ใน closeX.css)
import "./closeX.css";

const GAP = 8;   // ระยะจากมุมหน้าต่างถึงปุ่ม
const SAFE_PAD = 4;   // เว้นจากขอบ safe-area อีกเล็กน้อย
let probe: HTMLElement | null = null;

/** ขนาด safe-area (px) ของจอตอนนี้ — อ่านผ่านตัวตรวจ padding: env(...) เพราะ JS อ่าน env() ตรง ๆ ไม่ได้ */
export function safeInsets(): { top: number; right: number } {
  try {
    if (!probe || !probe.isConnected) {
      probe = document.createElement("div");
      probe.setAttribute("aria-hidden", "true");
      probe.style.cssText = "position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) 0 0";
      document.body.appendChild(probe);
    }
    const cs = getComputedStyle(probe);
    return { top: parseFloat(cs.paddingTop) || 0, right: parseFloat(cs.paddingRight) || 0 };
  } catch { return { top: 0, right: 0 }; }
}

/** ระยะปุ่มจากขอบบน/ขวาของหน้าต่าง (ตรรกะล้วน): ขั้นต่ำ GAP · ถ้าหน้าต่างชิดขอบจอจนล้ำ safe-area ให้เพิ่มพอพ้น */
export function closeOffset(win: { top: number; right: number }, vp: { w: number }, inset: { top: number; right: number }): { top: number; right: number } {
  return { top: Math.max(GAP, inset.top + SAFE_PAD - win.top), right: Math.max(GAP, inset.right + SAFE_PAD - (vp.w - win.right)) };
}

export interface CloseX { el: HTMLButtonElement; destroy(): void }

export function attachCloseX(win: HTMLElement, onClose: () => void, opts: { label?: string } = {}): CloseX {
  // ปุ่มอยู่ใน "ราง" สูง 0 ที่ตรึง (sticky) ไว้ชิดบนของกรอบที่เลื่อนอยู่ → หน้าต่างที่สูงเกินจอแล้วเลื่อนทั้งก้อน (มือถือแนวนอน: #bag-scroll) ปุ่มปิดยังอยู่ในจอ
  // ราง = ลูกคนแรกของหน้าต่าง (สูง 0 จึงไม่ดันเนื้อหา) · หน้าต่างที่ไม่เลื่อน: ราง/ปุ่มอยู่มุมขวาบนของหน้าต่างตามปกติ
  const rail = document.createElement("div"); rail.className = "win-x-rail";
  const el = document.createElement("button");
  el.type = "button"; el.className = "win-x"; el.setAttribute("aria-label", opts.label ?? "ปิด");
  el.addEventListener("click", (e) => { e.stopPropagation(); onClose(); });
  rail.appendChild(el); win.prepend(rail);
  const fit = () => {
    if (win.hidden) return;
    const r = win.getBoundingClientRect(), rr = rail.getBoundingClientRect();
    if (!r.width) return;
    const o = closeOffset({ top: rr.top, right: r.right }, { w: innerWidth }, safeInsets());
    el.style.top = `${Math.round(o.top)}px`; el.style.right = `${Math.round(o.right)}px`;
  };
  const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(fit) : null;
  ro?.observe(win);
  const mo = new MutationObserver(fit); mo.observe(win, { attributes: true, attributeFilter: ["hidden"] });
  window.addEventListener("resize", fit);
  document.addEventListener("scroll", fit, { capture: true, passive: true });   // ตรึงตามการเลื่อน: ระยะจาก safe-area เปลี่ยนตามตำแหน่งราง
  fit();
  return { el, destroy() { ro?.disconnect(); mo.disconnect(); window.removeEventListener("resize", fit); document.removeEventListener("scroll", fit, true); rail.remove(); } };
}
