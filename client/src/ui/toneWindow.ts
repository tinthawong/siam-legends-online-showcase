// หน้าต่าง "ตั้งค่า > กราฟิก > โทนสี" ตามดีไซน์ art/_incoming/ui/graphics_tone/graphics_tone_settings.html
// กรอบ/ป้ายหัวข้อ/ปุ่มปิดใช้ภาพเดียวกับหน้าค่าพลัง (ui/stats/stat-panel-clean.webp ไม่มีข้อความฝัง) ข้อความทั้งหมดเป็น DOM · พิกัดเป็นพิกเซลดีไซน์ 765×591 → cqw
// การ์ดเลือก 3 โทน (สดใส/สบายตา/นุ่ม) · สวิตช์มุมมืด · ตัวอย่างฉากหลังเปลี่ยนตามโทน (ภาพที่สร้างด้วย tools/build_tones.py ไม่ใช้ตัวกรอง CSS)
// บันทึกลง localStorage (tone.ts) · มีผลเมื่อเข้าแมพใหม่/โหลดเกมใหม่ (ภาพฉากหลังปรับที่ตัวภาพ) · มุมมืดมีผลทันที
import { DEFAULT_TONE, TONE_IDS, TONE_LABEL, VIGNETTE_DEFAULT, getSavedTone, getVignette, setTone, setVignette, type ToneId } from "../tone";

export const TONE_PANEL_ID = "tone-panel";

const CARDS: Record<ToneId, { desc: string; caption: string; rec?: boolean }> = {
  vivid: { desc: "สีสดตามต้นฉบับ จัดจ้านที่สุด", caption: "สีสดตามภาพต้นฉบับ" },
  comfort: { desc: "ลดความจัดจ้านของสี ถนอมสายตา เหมาะเล่นนานๆ", caption: "ลดความอิ่มสีราว 25% โทนอุ่นนิดหน่อย", rec: true },
  soft: { desc: "ลดมากขึ้น โทนอุ่นนุ่ม สำหรับคนที่แสบตาง่าย", caption: "ลดความอิ่มสีราว 38% โทนอุ่นชัดขึ้น" },
};

const C = { frame: "/ui/stats/stat-panel-clean.webp", preview: (t: ToneId) => `/ui/tone/preview-${t}.webp`, minTouch: 44 };
// กรอบเดียวกับหน้าค่าพลัง: ตำแหน่งป้ายหัวข้อ/ปุ่มปิด (พิกเซลดีไซน์ ฐาน 765) อ่านจาก stat-panel-layout.json
import STAT_LAYOUT from "../../../shared/data/stat-panel-layout.json";

const d = (n: number) => `${((n / 765) * 100).toFixed(3)}cqw`;
/** ความสูง/ตำแหน่งแนวตั้ง: ดีไซน์วาดบนกรอบ 765×591 แต่กรอบจริง (stat-panel-clean) สัดส่วน 765×563 → ย่อแนวตั้งตามสัดส่วนความสูงกรอบ (ตัวหนังสือยังคิดตามความกว้าง) */
const dv = (n: number) => `${((n / 591) * 100).toFixed(3)}%`;
const CSS = `
#${TONE_PANEL_ID}.tw-on { position: fixed; left: 50%; top: 50%; right: auto; bottom: auto; transform: translate(-50%, -50%); z-index: var(--z-win, 6); aspect-ratio: 1440 / 1060;
  width: min(720px, calc(100vw - 16px), calc((100dvh - 16px) * 1440 / 1060)); max-height: none; padding: 0; overflow: visible; border: 0; outline: 0; border-radius: 0; background: none; box-shadow: none;
  container-type: inline-size; font-family: var(--font); color: #2a1206; }
@media (max-width: 900px) and (pointer: coarse), (max-width: 560px) { #${TONE_PANEL_ID}.tw-on { width: min(100vw, calc(100dvh * 1440 / 1060)); } }
#${TONE_PANEL_ID}.tw-on .sp-frame { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
#${TONE_PANEL_ID}.tw-on .sp-box { position: absolute; display: flex; align-items: center; box-sizing: border-box; min-width: 0; }
#${TONE_PANEL_ID}.tw-on .sp-title { justify-content: center; font-family: var(--font-title); font-weight: 700; font-size: 3.4cqw; color: #f6e4b0; text-shadow: 0 0.2cqw 0.4cqw #000; }
#${TONE_PANEL_ID}.tw-on .sp-head { justify-content: center; font-size: 1.9cqw; font-weight: 500; color: #f1dfae; }
#${TONE_PANEL_ID}.tw-on .sp-close { position: absolute; padding: 0; border: 0; border-radius: 50%; background: transparent; cursor: pointer; font-size: 0; }
#${TONE_PANEL_ID}.tw-on .sp-close:hover, #${TONE_PANEL_ID}.tw-on .sp-close:focus-visible { box-shadow: 0 0 1.2cqw 0.3cqw rgba(255, 200, 120, 0.75); outline: none; }
.tw { position: absolute; inset: 0; }
.tw button { font: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.tw button:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
.tw-card { position: absolute; left: ${d(62)}; width: ${d(268)}; height: ${dv(72)}; border: 0; border-radius: ${d(12)}; padding: 0 ${d(10)} 0 ${d(8)}; display: flex; align-items: center; gap: ${d(10)}; text-align: left;
  background: linear-gradient(180deg, #f9f0da, #efe0bf); box-shadow: inset 0 0 0 ${d(2)} #9c7742, inset 0 0 0 ${d(3)} rgba(255, 248, 225, 0.7); color: #3a1a10; }
.tw-card[aria-checked="true"] { box-shadow: inset 0 0 0 ${d(3)} #a86b12, inset 0 0 0 ${d(5)} #ffd87a, 0 0 0 ${d(2)} #fff; }
.tw-card::before, .tw-btn::before, .tw-tg::before { content: ""; position: absolute; position: absolute; left: min(0px, calc((100% - ${C.minTouch}px) / 2)); right: min(0px, calc((100% - ${C.minTouch}px) / 2)); top: min(0px, calc((100% - ${C.minTouch}px) / 2)); bottom: min(0px, calc((100% - ${C.minTouch}px) / 2)); }
.tw-sw { position: relative; width: ${d(76)}; height: ${d(53)}; border-radius: ${d(8)}; flex: none; background-size: cover; background-position: center; box-shadow: 0 0 0 ${d(1.5)} rgba(90, 60, 25, 0.6); }
.tw-nm { font-size: ${d(15)}; font-weight: 600; line-height: 1.15; }
.tw-ds { font-size: ${d(11.5)}; color: #6e5036; line-height: 1.25; margin-top: ${d(2)}; }
.tw-tag { display: inline-block; margin-left: ${d(6)}; padding: 0 ${d(7)}; height: ${d(17)}; line-height: ${d(17)}; border-radius: ${d(9)}; background: #1f7a4f; color: #fff; font-size: ${d(11)}; font-weight: 600; vertical-align: ${d(1)}; }
.tw-radio { margin-left: auto; width: ${d(20)}; height: ${d(20)}; border-radius: 50%; box-shadow: inset 0 0 0 ${d(2)} #9c7742; background: #fff6dc; flex: none; position: relative; }
.tw-card[aria-checked="true"] .tw-radio::after { content: ""; position: absolute; inset: ${d(4)}; border-radius: 50%; background: #1f7a4f; }
.tw-row { position: absolute; left: ${d(66)}; width: ${d(262)}; height: ${dv(36)}; display: flex; align-items: center; justify-content: space-between; font-size: ${d(14)}; font-weight: 600; color: #3a1a10; }
.tw-sub { font-size: ${d(11.5)}; font-weight: 400; color: #6e5036; display: block; line-height: 1.1; }
.tw-tg { position: relative; width: ${d(52)}; height: ${d(28)}; border-radius: ${d(14)}; border: 0; background: #7b6a55; box-shadow: inset 0 0 0 ${d(2)} #4a3320; flex: none; }
.tw-tg::after { content: ""; position: absolute; top: ${d(3)}; left: ${d(3)}; width: ${d(22)}; height: ${d(22)}; border-radius: 50%; background: #fff; box-shadow: 0 1px 2px rgba(0, 0, 0, 0.5); transition: left 0.15s; }
.tw-tg[aria-checked="true"] { background: #1f7a4f; } .tw-tg[aria-checked="true"]::after { left: ${d(27)}; }
.tw-note { position: absolute; left: ${d(66)}; width: ${d(262)}; font-size: ${d(11.5)}; color: #6e5036; line-height: 1.3; }
.tw-prev { position: absolute; left: ${d(374)}; width: ${d(334)}; height: ${d(223)}; border-radius: ${d(10)}; overflow: hidden; background: #000 center / cover no-repeat;
  box-shadow: 0 0 0 ${d(3)} #9c7742, 0 0 0 ${d(5)} rgba(255, 248, 225, 0.75), 0 ${d(3)} ${d(8)} rgba(0, 0, 0, 0.4); }
.tw-vg { position: absolute; inset: 0; background: radial-gradient(ellipse at 50% 50%, rgba(0, 0, 0, 0) 55%, rgba(0, 0, 0, 0.28) 100%); transition: opacity 0.2s; }
.tw-pl { position: absolute; left: ${d(374)}; width: ${d(334)}; font-size: ${d(12)}; color: #3a1a10; line-height: 1.35; text-align: center; }
.tw-btn { position: absolute; top: ${d(492)}; height: ${dv(32)}; padding: 0 ${d(16)}; border: 0; border-radius: 999px; font-size: ${d(14)}; font-weight: 600; min-width: ${d(96)}; background: rgba(10, 16, 30, 0.6); box-shadow: inset 0 0 0 ${d(2)} #a86b12; color: #ffe9a8; }
.tw-btn.main { background: linear-gradient(180deg, #ffe08a, #f2c14e); color: #2a1206; box-shadow: inset 0 -${d(3)} 0 #a86b12, 0 ${d(2)} 0 #12070a; }
.tw-cur { position: absolute; left: ${d(382)}; top: ${d(508)}; transform: translate(-50%, -50%); font-size: ${d(15)}; font-weight: 600; color: #fff4d0; white-space: nowrap; text-shadow: -1px 0 #0b1222, 1px 0 #0b1222, 0 -1px #0b1222, 0 1px #0b1222; }
@media (prefers-reduced-motion: reduce) { .tw-tg::after, .tw-vg { transition: none; } }
`;

export interface ToneWindowHooks { toast: (text: string) => void; onVignette: (on: boolean) => void }

/** ติดชั้นมุมมืดระดับหน้าจอ (เหนือ canvas ใต้ UI) ตามค่าที่บันทึก */
export function applyVignette(on: boolean) {
  const el = document.getElementById("vignette");
  if (el) el.hidden = !on;
}

export function createToneWindow(root: HTMLElement, hooks: ToneWindowHooks) {
  if (!document.getElementById("tone-window-css")) { const st = document.createElement("style"); st.id = "tone-window-css"; st.textContent = CSS; document.head.appendChild(st); }
  const closeBtn = root.querySelector<HTMLElement>(".panel-close");
  root.replaceChildren(); root.classList.add("tw-on"); root.classList.remove("gold-panel-theme");
  const frame = document.createElement("img"); frame.className = "sp-frame"; frame.src = C.frame; frame.alt = ""; frame.draggable = false; root.appendChild(frame);
  const [PW, PH] = STAT_LAYOUT.size;
  type Box = { x: number; y: number; w: number; h: number };
  const place = <T extends HTMLElement>(el: T, b: Box): T => { el.style.left = `${(b.x / PW) * 100}%`; el.style.top = `${(b.y / PH) * 100}%`; el.style.width = `${(b.w / PW) * 100}%`; el.style.height = `${(b.h / PH) * 100}%`; return el; };
  const label = (cls: string, b: Box, text: string) => { const el = document.createElement("div"); el.className = `sp-box ${cls}`; el.textContent = text; root.appendChild(place(el, b)); };
  label("sp-title", STAT_LAYOUT.title, "ตั้งค่า");
  label("sp-head", STAT_LAYOUT.leftHeader, "กราฟิก · โทนสี");
  label("sp-head", STAT_LAYOUT.rightHeader, "ตัวอย่างฉากหลัง");
  if (closeBtn) {
    closeBtn.textContent = ""; closeBtn.classList.add("sp-close");
    const cl = STAT_LAYOUT.close;
    place(closeBtn, { x: cl.cx - cl.r, y: cl.cy - cl.r, w: cl.r * 2, h: cl.r * 2 });
    root.appendChild(closeBtn);
  }
  const wrap = document.createElement("div"); wrap.className = "tw"; root.appendChild(wrap);
  const top = (px: number) => `${((px / 591) * 100).toFixed(3)}%`;   // y เป็นสัดส่วนความสูงกรอบ (ตรงกับ cqw ของ aspect 765:591 ของดีไซน์)

  let cur: ToneId = getSavedTone(), vg = getVignette();
  const cards = new Map<ToneId, HTMLButtonElement>();
  TONE_IDS.forEach((id, i) => {
    const c = CARDS[id], b = document.createElement("button"); b.type = "button"; b.className = "tw-card"; b.setAttribute("role", "radio"); b.style.top = top(150 + i * 78);
    b.innerHTML = `<span class="tw-sw" style="background-image:url(${C.preview(id)})"></span><span><div class="tw-nm">${TONE_LABEL[id]}${c.rec ? '<span class="tw-tag">แนะนำ</span>' : ""}</div><div class="tw-ds">${c.desc}</div></span><span class="tw-radio"></span>`;
    b.onclick = () => { cur = id; paint(); };
    cards.set(id, b); wrap.appendChild(b);
  });
  const row = document.createElement("div"); row.className = "tw-row"; row.style.top = top(386);
  row.innerHTML = '<span>มุมมืดที่ขอบจอ<span class="tw-sub">ไล่เงานุ่มๆ ให้สายตาโฟกัสกลางจอ</span></span>';
  const tg = document.createElement("button"); tg.type = "button"; tg.className = "tw-tg"; tg.setAttribute("role", "switch"); tg.setAttribute("aria-label", "มุมมืดที่ขอบจอ");
  tg.onclick = () => { vg = !vg; paint(); }; row.appendChild(tg); wrap.appendChild(row);
  const note = document.createElement("div"); note.className = "tw-note"; note.style.top = top(432); note.textContent = "การเปลี่ยนโทนสีมีผลเมื่อเข้าแมพใหม่หรือโหลดเกมใหม่ ตัวละคร มอน ไอเทม และหน้าต่างต่างๆ ไม่เปลี่ยนสี"; wrap.appendChild(note);
  const prev = document.createElement("div"); prev.className = "tw-prev"; prev.style.top = top(152);
  const pvg = document.createElement("div"); pvg.className = "tw-vg"; prev.appendChild(pvg); wrap.appendChild(prev);
  const pl = document.createElement("div"); pl.className = "tw-pl"; pl.style.top = top(394); wrap.appendChild(pl);
  const curTxt = document.createElement("span"); curTxt.className = "tw-cur"; curTxt.style.top = top(508); wrap.appendChild(curTxt);
  const mk = (txt: string, cls: string, left: string | null, right: string | null, fn: () => void) => {
    const b = document.createElement("button"); b.type = "button"; b.className = `tw-btn ${cls}`; b.textContent = txt; b.style.top = top(492);
    if (left) b.style.left = left; if (right) b.style.right = right; b.onclick = fn; wrap.appendChild(b); return b;
  };
  mk("ค่าเริ่มต้น", "", d(140), null, () => { cur = DEFAULT_TONE; vg = VIGNETTE_DEFAULT; paint(); hooks.toast("คืนค่าเริ่มต้น (ยังไม่บันทึก)"); });
  mk("บันทึก", "main", null, d(100), () => {
    setTone(cur); setVignette(vg); hooks.onVignette(vg);
    hooks.toast(`บันทึกแล้ว: โทนสี${TONE_LABEL[cur]} · จะมีผลเมื่อเข้าแมพใหม่หรือโหลดเกมใหม่`);
  });

  function paint() {
    prev.style.backgroundImage = `url(${C.preview(cur)})`;
    pvg.style.opacity = vg ? "1" : "0";
    for (const [id, b] of cards) b.setAttribute("aria-checked", String(id === cur));
    tg.setAttribute("aria-checked", String(vg));
    pl.textContent = CARDS[cur].caption;
    curTxt.textContent = `โทนสี: ${TONE_LABEL[cur]}`;
  }
  paint();
  /** เปิดหน้าต่าง: แสดงค่าที่บันทึกไว้ล่าสุดเสมอ (ค่าที่เลือกค้างแต่ไม่บันทึกถูกทิ้ง) */
  return { refresh() { cur = getSavedTone(); vg = getVignette(); paint(); } };
}
