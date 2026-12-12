// ลากหน้าต่างวางตรงไหนก็ได้ + เปิดซ้อนหลายบาน (คอมจอกว้าง/เมาส์) · ปิดด้วย ?drag=0
// ลากจากพื้นที่ว่างของหน้าต่าง (ไม่ใช่ปุ่ม/ช่องกรอก/รายการเลื่อน) · ลากเกิน 4px ถึงนับว่าลาก (แตะธรรมดาไม่ขยับ) · ตำแหน่งจำไว้ในเครื่อง (localStorage)
// ใช้คุณสมบัติ CSS `translate` (แยกจาก `transform` เดิมของหน้าต่างที่จัดกึ่งกลางด้วย translate(-50%,-50%)) · คลิก/แตะหน้าต่างไหน = ขึ้นมาอยู่บนสุด
import { canMulti } from "./multiWindow";

export const windowDragEnabled = (): boolean => { try { return new URLSearchParams(location.search).get("drag") !== "0" && canMulti(); } catch { return false; } };

export interface DragWindow { el: HTMLElement; id: string; /** ชิ้นที่เลื่อนจริง (ไม่ใส่ = el) เช่นกระเป๋าดีไซน์ใหม่เลื่อนกล่องข้างใน */ target?: () => HTMLElement | null }

const KEY = "winpos";
const Z_BASE = 6, Z_LEVELS = 4;   // ชั้นหน้าต่าง = --z-win (6) ถึง 9 · ต่ำกว่า popup/ทูลทิป (10+)
const INTERACTIVE = "button, input, select, textarea, a, label, canvas, [data-nodrag], .scroll, .sd-in, .itp, .itp-back";
const read = (): Record<string, [number, number]> => { try { return JSON.parse(localStorage.getItem(KEY) ?? "{}") ?? {}; } catch { return {}; } };
const write = (m: Record<string, [number, number]>) => { try { localStorage.setItem(KEY, JSON.stringify(m)); } catch { /* ไม่มีที่เก็บ: ข้าม */ } };

export function enableWindowDrag(wins: DragWindow[], enabled: () => boolean = windowDragEnabled): { front(id: string): void } {
  const saved = read();
  const order: string[] = [];   // ล่าง → บน
  const pos = new Map<string, [number, number]>(Object.entries(saved));
  const targetOf = (w: DragWindow) => w.target?.() ?? w.el;
  const apply = (w: DragWindow) => { const t = targetOf(w), p = pos.get(w.id); t.style.translate = enabled() && p ? `${p[0]}px ${p[1]}px` : ""; };
  const restack = () => { order.forEach((id, i) => { const w = wins.find((x) => x.id === id); if (w) w.el.style.zIndex = String(Z_BASE + Math.max(0, i - (order.length - Z_LEVELS))); }); };
  const front = (id: string) => { const i = order.indexOf(id); if (i >= 0) order.splice(i, 1); order.push(id); restack(); };

  /** ให้หน้าต่างอยู่ในจอเสมอ (เหลือส่วนที่จับได้อย่างน้อย 80px) */
  const clamp = (w: DragWindow) => {
    const t = targetOf(w), p = pos.get(w.id); if (!p) return;
    const prev = t.style.translate; t.style.translate = "0px 0px";
    const r = t.getBoundingClientRect(); t.style.translate = prev;
    const M = 80, vw = innerWidth, vh = innerHeight;
    const x = Math.min(Math.max(p[0], M - (r.left + r.width)), vw - M - r.left), y = Math.min(Math.max(p[1], -r.top), vh - M - r.top);
    if (x !== p[0] || y !== p[1]) { pos.set(w.id, [x, y]); apply(w); }
  };

  for (const w of wins) {
    apply(w);
    w.el.addEventListener("pointerdown", (e) => {
      if (!enabled() || e.button !== 0) return;
      front(w.id);
      const tg = e.target as HTMLElement;
      if (tg.closest(INTERACTIVE)) return;
      const t = targetOf(w); if (!t.contains(tg) && t !== tg) return;
      const [bx, by] = pos.get(w.id) ?? [0, 0], sx = e.clientX, sy = e.clientY;
      let moving = false;
      const prev = t.style.translate; t.style.translate = "0px 0px";
      const r0 = t.getBoundingClientRect(); t.style.translate = prev;   // ตำแหน่งตั้งต้น (ก่อนเลื่อน) ไว้ขอบเขต
      const move = (ev: PointerEvent) => {
        const dx = ev.clientX - sx, dy = ev.clientY - sy;
        if (!moving && Math.hypot(dx, dy) < 4) return;
        moving = true; ev.preventDefault();
        const M = 80;
        const x = Math.min(Math.max(bx + dx, M - (r0.left + r0.width)), innerWidth - M - r0.left), y = Math.min(Math.max(by + dy, -r0.top), innerHeight - M - r0.top);
        pos.set(w.id, [x, y]); t.style.translate = `${x}px ${y}px`;
      };
      const up = () => {
        removeEventListener("pointermove", move, true); removeEventListener("pointerup", up, true); removeEventListener("pointercancel", up, true);
        if (moving) { const o = read(); o[w.id] = pos.get(w.id)!; write(o); }
      };
      addEventListener("pointermove", move, true); addEventListener("pointerup", up, true); addEventListener("pointercancel", up, true);
    }, true);
    // เปิดหน้าต่าง = ขึ้นบนสุด + ดึงกลับเข้าจอถ้าจอเปลี่ยนขนาด
    new MutationObserver(() => { if (w.el.hidden) { const i = order.indexOf(w.id); if (i >= 0) { order.splice(i, 1); restack(); } w.el.style.zIndex = ""; } else { front(w.id); requestAnimationFrame(() => { apply(w); clamp(w); }); } }).observe(w.el, { attributes: true, attributeFilter: ["hidden"] });
  }
  addEventListener("resize", () => { for (const w of wins) if (!w.el.hidden) clamp(w); });
  return { front };
}
