// แถบข้อความวิ่งขวา→ซ้ายกลางจอด้านบน ตอนมีคนลงขายในตลาด (ผู้ใช้สั่ง 2026-10-30 "อยากให้ลูกศรวิ่งบนหน้าจอแบบนี้ด้วยตอนมีคนลงขายอะไร จากขวามาซ้าย")
// รับข้อความ announce ที่มี ticker (server: MapRoom.marketSell) · ชื่อของสีตามคุณภาพ · วิ่งทีละข้อความตามคิว (ไม่เกิน MAX_QUEUE · เกินทิ้งอันเก่าสุด)
// แถบไม่รับคลิก (กดทะลุไปที่แมพได้) · ปิดแจ้งเตือนประกาศในแชท = ไม่ขึ้นแถบนี้ด้วย (ผู้เรียกตรวจ)
import type { ItemSnap } from "../../../shared/protocol";
import { QUALITY_GLOW } from "../../../shared/gearRoll";

export const TICKER_PX_PER_SEC = 140, MAX_QUEUE = 6;
const CSS = `
#mk-ticker { position: fixed; left: 0; right: 0; top: calc(22vh + env(safe-area-inset-top)); z-index: 8; height: 34px; overflow: hidden; pointer-events: none;
  opacity: 0.8; }   /* ไม่มีแถบดำ เห็นแค่ตัวหนังสือจาง ๆ (ผู้ใช้สั่ง 2026-10-30) */
#mk-ticker[hidden] { display: none; }
#mk-ticker .tk { position: absolute; top: 0; left: 0; height: 34px; display: block; white-space: pre; font: 700 15px/34px var(--font-ui, Sarabun, sans-serif); color: #f3eefb; text-shadow: 0 1px 2px #000, 0 0 3px rgba(0, 0, 0, 0.85); will-change: transform; }
#mk-ticker .tk b { color: #f0d58a; }
#mk-ticker .tk .pr { color: #ffd76b; }
@media (max-width: 560px) { #mk-ticker { height: 28px; top: calc(16vh + env(safe-area-inset-top)); } #mk-ticker .tk { height: 28px; font-size: 13px; line-height: 28px; } }
`;
let bar: HTMLElement | null = null, busy = false;
const queue: HTMLElement[] = [];

function mount(): HTMLElement {
  if (bar) return bar;
  const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
  bar = document.createElement("div"); bar.id = "mk-ticker"; bar.hidden = true; bar.setAttribute("aria-hidden", "true");
  document.body.appendChild(bar);
  return bar;
}

/** text มีลิงก์ [#1] แทนด้วยชื่อของ (สีตามคุณภาพ) · ราคา (ตัวเลข + เบี้ย) สีทอง */
export function pushTicker(text: string, items: readonly ItemSnap[] = []): void {
  const line = document.createElement("div"); line.className = "tk";
  for (const part of text.replace(/^🛒\s*/, "").split(/(\[#[1-9]\]|[\d,]+ เบี้ย)/)) {
    if (!part) continue;
    const m = /^\[#([1-9])\]$/.exec(part), it = m ? items[Number(m[1]) - 1] : undefined;
    if (it) { const b = document.createElement("b"); b.textContent = `"${it.name}"`; const qc = it.q ? QUALITY_GLOW[it.q] : null; if (qc) b.style.color = qc; line.appendChild(b); }
    else if (/^[\d,]+ เบี้ย$/.test(part)) { const s = document.createElement("span"); s.className = "pr"; s.textContent = part; line.appendChild(s); }
    else line.appendChild(document.createTextNode(part));
  }
  queue.push(line);
  while (queue.length > MAX_QUEUE) queue.shift();
  if (!busy) next();
}

function next(): void {
  const el = queue.shift(), root = mount();
  if (!el) { busy = false; root.hidden = true; return; }
  busy = true; root.hidden = false; root.appendChild(el);
  const w = root.clientWidth, tw = el.offsetWidth, dist = w + tw, ms = (dist / TICKER_PX_PER_SEC) * 1000;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) { el.style.transform = `translateX(${Math.max(8, (w - tw) / 2)}px)`; setTimeout(() => { el.remove(); next(); }, 4000); return; }   // ลดการเคลื่อนไหว: แสดงนิ่งกลางแถบ 4 วิ
  const a = el.animate([{ transform: `translateX(${w}px)` }, { transform: `translateX(${-tw}px)` }], { duration: ms, easing: "linear" });
  a.onfinish = () => { el.remove(); next(); };
}
