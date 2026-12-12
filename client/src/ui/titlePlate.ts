// ป้ายฉายาแบบภาพ (ฉายาบอสดันเจี้ยน · แพ็ก dungeon_titles 2026-11-14) — ใช้ร่วม: ใต้ชื่อในแมพ · หน้าความสำเร็จ · ป๊อปอัปได้ฉายา · โปรไฟล์ · อันดับ
// ภาพ /ui/titles/<id>-s.webp (เล็ก) | -l.webp (ใหญ่) · ข้อความ Sarabun ตัวหนาทับกลางป้าย สีตาม textColor ขอบเข้ม 1px
// แสงวิ่ง: ระดับ 2 ช้า · ระดับ 3/ฉายาพิเศษ เร็ว (ใช้ภาพป้ายเป็น mask) · ตั้งค่า "ปิดแสงวิ่งบนป้ายฉายา" = body.no-title-shine
import { titleOf, type AchPlate } from "../../../shared/achievements";

const CSS = `
.tplate { position: relative; display: inline-block; flex: none; background: center / 100% 100% no-repeat; font-family: Sarabun, sans-serif; line-height: 1; pointer-events: none; vertical-align: middle; }
.tplate::before { content: ""; display: block; padding-top: var(--tp-ar, 30%); }
.tplate > b { position: absolute; left: 14%; right: 14%; top: 50%; transform: translateY(-56%); text-align: center; white-space: nowrap; font-weight: 800; font-size: var(--tp-fs, 11px); letter-spacing: 0.01em;
  text-shadow: -1px 0 #2a1204, 1px 0 #2a1204, 0 -1px #2a1204, 0 1px #2a1204, 0 1px 3px rgba(0, 0, 0, 0.7); }
.tplate > i { position: absolute; inset: 0; overflow: hidden; -webkit-mask: var(--tp-img) center / 100% 100% no-repeat; mask: var(--tp-img) center / 100% 100% no-repeat; }
.tplate > i::after { content: ""; position: absolute; top: 0; bottom: 0; width: 28%; left: -40%; background: linear-gradient(100deg, transparent, rgba(255, 255, 255, 0.75), transparent); transform: skewX(-18deg); animation: tp-shine var(--tp-sp, 3.2s) ease-in-out infinite; mix-blend-mode: screen; }
@keyframes tp-shine { 0% { left: -40%; } 60%, 100% { left: 120%; } }
body.no-title-shine .tplate > i { display: none; }
@media (prefers-reduced-motion: reduce) { .tplate > i { display: none; } }
`;
let injected = false;
function inject() {
  if (injected || typeof document === "undefined") return;
  injected = true;
  const st = document.createElement("style"); st.id = "title-plate-css"; st.textContent = CSS; document.head.appendChild(st);
  try { document.body?.classList.toggle("no-title-shine", localStorage.getItem("titleShineOff") === "1"); } catch { /* ไม่มี storage */ }
}
/** ตั้งค่า "ปิดแสงวิ่งบนป้ายฉายา" (ประหยัดเครื่อง) */
export const titleShineOff = (): boolean => { try { return localStorage.getItem("titleShineOff") === "1"; } catch { return false; } };
export function setTitleShineOff(on: boolean) {
  try { if (on) localStorage.setItem("titleShineOff", "1"); else localStorage.removeItem("titleShineOff"); } catch { /* ไม่มี storage */ }
  document.body.classList.toggle("no-title-shine", on);
}

/** สัดส่วนสูง/กว้างของภาพป้าย (ภาพแพ็ก ~2100×560–720) · ฉายาพิเศษมีปีกสูงกว่า */
const AR: Record<string, number> = { chalawan_1: 27.7, chalawan_2: 30.6, chalawan_3: 31.3, dungeon_master: 33.3, mirror_1: 31.7, mirror_2: 31.6, mirror_3: 31.5, puroi_1: 32.3, puroi_2: 32.7, puroi_3: 33.4, tiger_1: 26.4, tiger_2: 32.4, tiger_3: 33.2, rebirth_1: 31.7, rebirth_2: 32.5, rebirth_3: 32.9, rebirth_4: 33, rebirth_5: 32.6, loy_1: 20.1, loy_2: 25.3, loy_3: 32.7, lord_river: 33 };   // lord_river = ฉายาเจ้ามหานที (Siam Pass ฤดู 2)   // rebirth_* = ฉายาจุติ
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const HEX = /^#[0-9a-f]{6}$/i;
/** text-shadow ขอบ 1px 8 ทิศ + เรืองแสงจาง (glow ไม่ใช่ #rrggbb = ไม่มีเรือง) · ใช้ร่วมกับกรอบชื่อสายน้ำ (worldLabels / หน้าลองใส่) */
export function strokeShadow(stroke: string, glow?: string): string {
  const s = HEX.test(stroke) ? stroke : "#2a1204";
  const o = `-1px 0 ${s}, 1px 0 ${s}, 0 -1px ${s}, 0 1px ${s}, -1px -1px ${s}, 1px -1px ${s}, -1px 1px ${s}, 1px 1px ${s}`;
  return glow && HEX.test(glow) ? `${o}, 0 0 4px ${glow}aa, 0 0 9px ${glow}66` : `${o}, 0 1px 3px rgba(0, 0, 0, 0.7)`;
}
/** HTML ป้าย: w = ความกว้าง px · big = ใช้ภาพใหญ่ (โปรไฟล์/หน้าต่าง) */
export function plateHtml(p: AchPlate, text: string, w: number, big = false): string {
  inject();
  const img = `/ui/titles/${p.id}-${big || w > 200 ? "l" : "s"}.webp`, ar = AR[p.id] ?? 31;
  const bx = p.box, fs = Math.max(8, Math.round(bx ? Math.min(w * (bx.x[1] - bx.x[0]) / Math.max(4, text.length * 0.62), w * (ar / 100) * bx.h * 1.05) : w * (p.id === "dungeon_master" ? 0.062 : 0.078)));   // ป้ายที่มีกรอบช่องกลาง (ฉายาจุติ): ขนาดตัวอักษรตามช่อง ไม่ล้น
  const shine = p.shine === "none" ? "" : `<i style="--tp-sp:${p.shine === "fast" ? "1.7s" : "3.4s"}"></i>`;
  const pos = bx ? `left:${(bx.x[0] * 100).toFixed(1)}%;right:${((1 - bx.x[1]) * 100).toFixed(1)}%;top:${(bx.cy * 100).toFixed(1)}%;transform:translateY(-52%);` : "";
  const sh = p.stroke ? `text-shadow:${strokeShadow(p.stroke, p.glow)};` : "";   // ขอบ/เรืองแสงตามแพ็ก (ฉายาเจ้ามหานที: ขอบ #06204a เรืองฟ้าจาง)
  return `<span class="tplate" style="width:${w}px;background-image:url(${img});--tp-img:url(${img});--tp-ar:${ar}%;--tp-fs:${fs}px"><b style="${pos}${sh}color:${esc(p.color)}">${esc(text)}</b>${shine}</span>`;
}
/** ป้ายของฉายา id (ไม่ใช่ฉายาแบบภาพ = null) */
export function titlePlateHtml(id: number | null | undefined, w: number, big = false): string | null {
  const t = titleOf(id);
  return t?.plate ? plateHtml(t.plate, t.text, w, big) : null;
}
/** ฉายาใดก็ได้ (ภาพ = ป้าย · ข้อความ = 「ฉายา」 สีตามระดับ ผ่าน cls) */
export function anyTitleHtml(id: number | null | undefined, w: number, textCls = ""): string {
  const t = titleOf(id);
  if (!t) return "";
  return t.plate ? plateHtml(t.plate, t.text, w, w > 200) : `<span class="${textCls} r${t.rarity}">「${esc(t.text)}」</span>`;
}

/** ป๊อปอัปได้ฉายาแบบภาพ (กลางจอ 3.5 วิ · แตะเพื่อปิด) */
export function showTitlePopup(id: number) {
  const h = titlePlateHtml(id, 360, true);
  if (!h) return;
  const el = document.createElement("div");
  el.setAttribute("role", "status");
  el.style.cssText = "position:fixed;left:50%;top:22%;transform:translate(-50%,-50%) scale(.7);z-index:9000;opacity:0;transition:opacity .25s,transform .35s cubic-bezier(.2,1.4,.4,1);text-align:center;font-family:Sarabun,sans-serif;cursor:pointer;max-width:calc(100vw - 32px)";
  el.innerHTML = `<div style="color:#ffe6a0;font-weight:800;font-size:15px;text-shadow:0 1px 3px #000;margin-bottom:6px">ได้รับฉายาใหม่!</div>${h.replace("width:360px", "width:min(360px, calc(100vw - 32px))")}`;
  document.body.appendChild(el);
  requestAnimationFrame(() => { el.style.opacity = "1"; el.style.transform = "translate(-50%,-50%) scale(1)"; });
  const close = () => { el.style.opacity = "0"; setTimeout(() => el.remove(), 300); };
  el.addEventListener("click", close);
  setTimeout(close, 3500);
}
