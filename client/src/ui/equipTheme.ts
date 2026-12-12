// ธีมหน้าต่างอุปกรณ์แบบใหม่ (ช่องสวมใส่ 10 ช่อง + ค่าที่ได้จากอุปกรณ์ + ตัวละครกลาง) · สี/ขนาด/ระยะ/ตำแหน่ง/ภาพ อยู่ไฟล์นี้ไฟล์เดียว (อ่าน EQUIP_WINDOW.md)
// กรอบ ป้ายหัวข้อ ปุ่มปิด ใช้ภาพเดียวกับหน้าค่าพลัง (ui/stats/stat-panel-clean.webp ลบเนื้อเก่าแล้ว) · หน่วยตำแหน่ง/ขนาด = พิกเซลดีไซน์ที่กรอบกว้าง 765 (แปลงเป็น cqw)
// สวิตช์: ค่าตั้งต้น = ใหม่ · ?equip=classic กลับหน้าอุปกรณ์เดิม (รายการ 2 คอลัมน์) โค้ดเดิมยังอยู่ ไม่ลบ
import type { SlotKey } from "../../../shared/equipment";
import { STAT_COLOR, STAT_SIZE } from "./statTheme";

export const equipWindowEnabled = () => { try { return new URLSearchParams(location.search).get("equip") !== "classic"; } catch { return true; } };

export const EQUIP_ASSET = {
  frame: "/ui/stats/stat-panel-clean.webp",
  /** ไฟล์ไอคอนเงาประจำช่อง (ผู้ใช้จะส่งให้) ใส่ชื่อไฟล์ที่นี่เมื่อมี เช่น head_top: "/assets/ui/equip/slot-head.png" · ไม่มี = วาดเงาด้วยโค้ด (SIL ด้านล่าง) */
  silhouetteFile: {} as Partial<Record<SlotKey, string>>,
  icon: (icon: string) => `/sprites/items/${icon}-64.png`,
} as const;

/** ปุ่ม "ใส่อัตโนมัติ/ถอดทั้งหมด/ช่างตีบวก": ซ่อนอยู่ (server ยังไม่มีคำสั่ง · ผู้ใช้สั่งซ่อน) เปิดเมื่อมีระบบรองรับ */
export const EQUIP_FEATURES = { autoEquip: false, stripAll: false, smith: false, inspectToggle: false, tabs: false, allClasses: false, coatSlot: false } as const;

/** ตำแหน่งช่อง (พิกเซลดีไซน์) ตามเลย์เอาต์อ้างอิง: ซ้าย ศีรษะบน/ศีรษะล่าง/มือขวา/ผ้าคลุม/เครื่องประดับ 1 · ขวา ศีรษะกลาง/ลำตัว/มือซ้าย/รองเท้า/เครื่องประดับ 2 */
export const EQUIP_SLOTS: { key: SlotKey; label: string; col: 0 | 1; row: number; sil: keyof typeof SIL }[] = [
  // หัวกลาง/หัวล่าง เอาออกจากเกม (ผู้ใช้สั่ง 2026-10-19): เหลือข้างละ 4 ช่อง ระยะแถวกว้างขึ้นให้เต็มความสูงเดิม
  { key: "head_top", label: "ศีรษะบน", col: 0, row: 0, sil: "head" },
  { key: "weapon", label: "มือขวา", col: 0, row: 1, sil: "weapon" },
  { key: "garment", label: "ผ้าคลุม", col: 0, row: 2, sil: "cloak" },
  { key: "acc1", label: "เครื่องประดับ 1", col: 0, row: 3, sil: "acc" },
  { key: "armor", label: "ลำตัว", col: 1, row: 0, sil: "body" },
  { key: "shield", label: "มือซ้าย", col: 1, row: 1, sil: "shield" },
  { key: "shoes", label: "รองเท้า", col: 1, row: 2, sil: "shoes" },
  { key: "acc2", label: "เครื่องประดับ 2", col: 1, row: 3, sil: "acc" },
];

export const EQUIP_SIZE = {
  slot: 46, labelFont: 12, labelGap: 2,
  colX: [76, 279],                 // x ซ้ายของช่อง (คอลัมน์ซ้าย/ขวา) ในแผ่นครีมซ้าย
  rowY0: 143, rowPitch: 81,        // แถวแรก / ระยะห่างแถว (4 แถว · เดิม 5 แถวระยะ 61)
  char: { x: 135, y: 168, w: 140, h: 226 },   // กรอบตัวละครกลาง
  cells: STAT_SIZE.cells,          // ค่าที่ได้จากอุปกรณ์ 10 ช่อง (ขนาด/ตำแหน่งเดียวกับหน้าค่าพลัง)
  cellDiffFont: 11.5, cellValueFont: 16, cellNameFont: 13,
  count: { x: 343, w: 160, y: 472, h: 31, font: 20 },
  pop: { w: 196, pad: 10, font: 12.5, titleFont: 15, listCols: 4, listGap: 6, maxListH: 118, gap: 6 },
  charScale: 2.2, charFps: 5,
  minTouch: 44,
} as const;

export const EQUIP_COLOR = {
  ...STAT_COLOR,
  slotTop: "#3a1a20", slotBot: "#1d0b12", slotLine: "rgba(242, 193, 78, 0.45)", sel: "#ffffff",
  silhouette: "#c9a96e", silAlpha: 0.38,
  popTop: "#2e151b", popBot: "#120709", popLine: "#a86b12",
  ok: "#7be39a", bad: "#e8404a", badBg: "#b02a35", mute: "#cdb68c", pill: "#2f6f4a",
  diffInk: "#1f8a4c",
} as const;

/** เงาไอคอนประจำช่อง (วาดด้วยโค้ดระหว่างรอไฟล์จริง) */
export const SIL = {
  head: '<svg viewBox="0 0 48 48"><path d="M8 30a16 16 0 0 1 32 0v6H8z" fill="currentColor"/></svg>',
  body: '<svg viewBox="0 0 48 48"><path d="M8 12l10-4 6 5 6-5 10 4-4 10-6-2v22H18V20l-6 2z" fill="currentColor"/></svg>',
  weapon: '<svg viewBox="0 0 48 48"><path d="M8 8l4 0 28 28-3 5-5-1L6 12z M38 38l4 4" fill="currentColor"/></svg>',
  shield: '<svg viewBox="0 0 48 48"><path d="M24 5l15 5v12c0 11-7 17-15 21C16 39 9 33 9 22V10z" fill="currentColor"/></svg>',
  acc: '<svg viewBox="0 0 48 48"><circle cx="24" cy="26" r="12" fill="none" stroke="currentColor" stroke-width="6"/><path d="M24 8l5 6h-10z" fill="currentColor"/></svg>',
  cloak: '<svg viewBox="0 0 48 48"><path d="M14 6h20l6 8-4 30H12L8 14z" fill="currentColor"/></svg>',
  shoes: '<svg viewBox="0 0 48 48"><path d="M6 14h14v14c6 2 14 4 22 10v6H6z" fill="currentColor"/></svg>',
} as const;

const d = (n: number) => `${((n / 765) * 100).toFixed(3)}cqw`;
const Z = EQUIP_SIZE, C = EQUIP_COLOR;

export const EQUIP_CSS = `
#equip-panel.ew-on { position: fixed; left: 50%; top: 50%; right: auto; bottom: auto; transform: translate(-50%, -50%); z-index: var(--z-win, 6); aspect-ratio: 1440 / 1060;
  width: min(720px, calc(100vw - 16px), calc((100dvh - 16px) * 1440 / 1060)); max-height: none; padding: 0; overflow: visible; border: 0; outline: 0; border-radius: 0; background: none; box-shadow: none;
  container-type: inline-size; font-family: var(--font); color: ${C.ink}; }
@media (max-width: 900px) and (pointer: coarse), (max-width: 560px) { #equip-panel.ew-on { width: min(100vw, calc(100dvh * 1440 / 1060)); top: 50%; } }
#equip-panel.ew-on .sp-frame { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
#equip-panel.ew-on .sp-box { position: absolute; display: flex; align-items: center; box-sizing: border-box; min-width: 0; }
#equip-panel.ew-on .sp-title { justify-content: center; font-family: var(--font-title); font-weight: 700; font-size: 3.4cqw; color: #f6e4b0; text-shadow: 0 0.2cqw 0.4cqw #000; }
#equip-panel.ew-on .sp-head { justify-content: center; font-size: 1.9cqw; font-weight: 500; color: #f1dfae; }
#equip-panel.ew-on .sp-close { position: absolute; padding: 0; border: 0; border-radius: 50%; background: transparent; cursor: pointer; font-size: 0; }
#equip-panel.ew-on .sp-close:hover, #equip-panel.ew-on .sp-close:focus-visible { box-shadow: 0 0 1.2cqw 0.3cqw rgba(255, 200, 120, 0.75); outline: none; }
.ew { position: absolute; inset: 0; pointer-events: none; }
.ew > * { pointer-events: auto; }
.ew button { font-family: inherit; }
.ew-slot { position: absolute; width: ${d(Z.slot)}; height: ${d(Z.slot)}; padding: 0; border: 0; border-radius: ${d(8)}; cursor: pointer; -webkit-tap-highlight-color: transparent;
  background: linear-gradient(180deg, ${C.slotTop}, ${C.slotBot}); box-shadow: inset 0 0 0 1px ${C.slotLine}, 0 ${d(1.5)} 0 #12070a; }
.ew-slot > .islot, .ew-slot > button { position: absolute; inset: 0; width: 100%; height: 100%; }
.ew-slot .sil { position: absolute; inset: 22%; color: ${C.silhouette}; opacity: ${C.silAlpha}; pointer-events: none; }
.ew-slot .sil svg, .ew-slot .sil img { width: 100%; height: 100%; display: block; object-fit: contain; }
.ew-slot::before { content: ""; position: absolute; left: min(0px, calc((100% - ${Z.minTouch}px) / 2)); right: min(0px, calc((100% - ${Z.minTouch}px) / 2)); top: -${d((Z.rowPitch - Z.slot) / 2)}; bottom: -${d((Z.rowPitch - Z.slot) / 2)}; }
.ew-slot.sel { outline: ${d(2.4)} solid ${C.sel}; outline-offset: ${d(1.5)}; }
.ew-slot:focus-visible { outline: ${d(2.4)} solid ${C.goldHi}; outline-offset: ${d(1.5)}; }
.ew-slot .lvbad { position: absolute; left: 50%; bottom: -${d(3)}; transform: translateX(-50%); padding: 0 ${d(4)}; height: ${d(11)}; border-radius: ${d(6)}; background: ${C.badBg}; color: #fff; font-size: ${d(9.5)}; font-weight: 700; line-height: ${d(11)}; white-space: nowrap; box-shadow: 0 0 0 ${d(1)} #12070a; pointer-events: none; z-index: 3; }
.ew-lab { position: absolute; width: ${d(74)}; text-align: center; font-size: ${d(Z.labelFont)}; font-weight: 600; line-height: 1.1; color: ${C.ink}; transform: translateX(-${d((74 - Z.slot) / 2)}); pointer-events: none; white-space: nowrap; }
.ew-char { position: absolute; display: grid; place-items: end center; pointer-events: none; }
.ew-char canvas { image-rendering: pixelated; display: block; }
.ew-char::before { content: ""; position: absolute; bottom: ${d(6)}; left: 50%; width: 62%; height: ${d(14)}; transform: translateX(-50%); border-radius: 50%; background: rgba(40, 20, 8, 0.28); filter: blur(${d(2)}); }
.ew-cell { position: absolute; display: flex; align-items: center; box-sizing: border-box; height: ${d(Z.cells.h)}; padding: 0 ${d(Z.cells.pad)}; gap: ${d(Z.cells.gap)};
  border-radius: ${d(Z.cells.radius)}; border: ${d(1.4)} solid ${C.rowLine}; background: linear-gradient(180deg, ${C.rowTop}, ${C.rowBot}); box-shadow: inset 0 ${d(1)} 0 rgba(255, 255, 255, 0.7), 0 ${d(1)} ${d(1.5)} rgba(0, 0, 0, 0.22); }
.ew-cell img { flex: none; width: ${d(STAT_SIZE.cellIcon)}; height: ${d(STAT_SIZE.cellIcon)}; object-fit: contain; pointer-events: none; }
.ew-cname { flex: none; font-size: ${d(Z.cellNameFont)}; font-weight: 700; white-space: nowrap; }
.ew-cval { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; align-items: flex-end; justify-content: center; line-height: 1.05; white-space: nowrap; font-size: ${d(Z.cellValueFont)}; font-weight: 700; font-variant-numeric: tabular-nums; }
.ew-cval small { font-size: ${d(Z.cellDiffFont)}; font-weight: 700; color: ${C.diffInk}; min-height: ${d(Z.cellDiffFont)}; }
.ew-auto { position: absolute; left: ${d(Z.count.x + Z.count.w + 24)}; width: ${d(116)}; top: ${d(Z.count.y)}; height: ${d(Z.count.h)}; border-radius: ${d(14)}; font-size: ${d(15)}; font-weight: 700; padding: 0; cursor: pointer; background: linear-gradient(180deg, #f1cf6a, #c8912a); color: #3b2314; border: ${d(1.5)} solid #8a5a12; box-shadow: 0 ${d(1.6)} 0 #8a5a12; -webkit-tap-highlight-color: transparent; }
.ew-auto:active { transform: translateY(1px); box-shadow: none; }
.ew-count { position: absolute; left: ${d(Z.count.x)}; width: ${d(Z.count.w)}; top: ${d(Z.count.y)}; height: ${d(Z.count.h)}; display: flex; align-items: center; justify-content: center; font-size: ${d(Z.count.font)}; font-weight: 700; color: ${C.barInk};
  text-shadow: 0 0 ${d(1.5)} ${C.barOutline}, 0 ${d(1)} 0 ${C.barOutline}, ${d(1)} 0 0 ${C.barOutline}, -${d(1)} 0 0 ${C.barOutline}; pointer-events: none; }
.ew-pop { position: absolute; z-index: 5; box-sizing: border-box; width: ${d(Z.pop.w)}; padding: ${d(Z.pop.pad)}; border-radius: ${d(12)}; color: #fbf0d4; font-size: ${d(Z.pop.font)};
  background: linear-gradient(180deg, ${C.popTop}, ${C.popBot}); box-shadow: inset 0 0 0 ${d(2)} ${C.popLine}, 0 ${d(6)} ${d(18)} rgba(0, 0, 0, 0.6); }
.ew-pop[hidden] { display: none; }
.ew-pop h3 { margin: 0 0 ${d(3)}; font-size: ${d(Z.pop.titleFont)}; font-weight: 600; line-height: 1.2; }
.ew-pop .sub { color: ${C.mute}; margin-bottom: ${d(4)}; line-height: 1.3; }
.ew-pop .ln { line-height: 1.45; } .ew-pop .ln.g { color: ${C.ok}; }
.ew-pop .pill { display: inline-block; padding: 0 ${d(7)}; height: ${d(18)}; border-radius: ${d(10)}; font-size: ${d(11.5)}; font-weight: 600; line-height: ${d(18)}; color: #fff; background: ${C.pill}; box-shadow: 0 0 0 ${d(1.5)} #12070a; margin: 0 ${d(5)} ${d(4)} 0; }
.ew-pop .pill.bad { background: ${C.badBg}; }
.ew-pop .hint { margin: ${d(4)} 0 0; color: ${C.mute}; font-size: ${d(11.5)}; }
.ew-pop .acts { display: flex; gap: ${d(6)}; margin-top: ${d(6)}; }
.ew-pop .pbtn { flex: 1; min-height: ${Z.minTouch}px; border: 0; border-radius: 999px; padding: 0 ${d(8)}; font-size: ${d(13)}; font-weight: 600; background: transparent; color: #ffe9a8; box-shadow: inset 0 0 0 ${d(2)} #a86b12; cursor: pointer; }
.ew-pop .pbtn.m { background: linear-gradient(#ffe08a, #f2c14e); color: ${C.ink}; }
.ew-pop .pbtn:disabled { opacity: 0.4; cursor: default; }
.ew-pop .pl-title { margin: ${d(6)} 0 ${d(3)}; color: ${C.mute}; font-size: ${d(11.5)}; }
.ew-pop .plist { display: grid; grid-template-columns: repeat(${Z.pop.listCols}, minmax(0, 1fr)); gap: ${d(Z.pop.listGap)}; max-height: ${d(Z.pop.maxListH)}; overflow-y: auto; overscroll-behavior: contain; touch-action: pan-y; scrollbar-width: thin; padding: ${d(2)}; }
.ew-pop .plist .ew-cand { position: relative; aspect-ratio: 1; padding: 0; border: 0; border-radius: ${d(7)}; background: linear-gradient(180deg, ${C.slotTop}, ${C.slotBot}); box-shadow: inset 0 0 0 1px ${C.slotLine}; cursor: pointer; }
.ew-pop .plist .ew-cand::before { content: ""; position: absolute; inset: -${d(3)}; }
.ew-pop .plist .ew-cand > .islot, .ew-pop .plist .ew-cand > button { position: absolute; inset: 0; width: 100%; height: 100%; }
.ew-pop .plist .ew-cand.bad .islot, .ew-pop .plist .ew-cand.bad img { filter: grayscale(1) brightness(0.6); }
.ew-pop .plist .ew-cand .lvbad { position: absolute; left: 50%; bottom: -${d(2)}; transform: translateX(-50%); padding: 0 ${d(3)}; height: ${d(10)}; border-radius: ${d(5)}; background: ${C.badBg}; color: #fff; font-size: ${d(9)}; font-weight: 700; line-height: ${d(10)}; white-space: nowrap; z-index: 3; }
.ew button:focus-visible { outline: ${d(2)} solid ${C.goldHi}; outline-offset: ${d(1)}; }
@media (prefers-reduced-motion: reduce) { .ew-pop { transition: none; } }
`;
