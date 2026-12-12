// ธีมหน้าต่างกระเป๋าแบบใหม่ (ช่องไอเทมใหม่ + ตารางเลื่อนได้ + แผ่นเงินเบี้ย/ทอง + กล่องรายละเอียด) · สี/ขนาด/ระยะ/ไฟล์ภาพ อยู่ไฟล์นี้ไฟล์เดียว (อ่าน BAG_WINDOW.md)
// พิกัดเป็นพิกเซลของภาพกรอบเต็ม 962×1490 (เหมือน shared/data/inventory-layout.json) → แปลงเป็น % ของกรอบ · ขนาดตัวอักษร/ช่องว่างใช้ cqw ตามความกว้างกรอบ
// สวิตช์: ค่าตั้งต้น = ใหม่ · ?inv=classic = ช่อง/หน้ากระเป๋าเดิม (โค้ดเดิมยังอยู่ ไม่ลบ)

export const bagWindowEnabled = () => { try { return new URLSearchParams(location.search).get("inv") !== "classic"; } catch { return true; } };

/** แผ่น "ทอง" (เงินเติม) ข้างแผ่นเบี้ยในกระเป๋า: แสดงเสมอ (ระบบเติมเงินเปิดแล้ว) · ยอดทองมาจากข้อความ premium ของ server · ปิดชั่วคราวด้วย ?showGold=0 */
export const showGold = () => {
  try { return new URLSearchParams(location.search).get("showGold") !== "0"; } catch { return true; }
};

/** ภาพกรอบ: เปลี่ยนไฟล์ที่นี่ได้โดยไม่ต้องแก้โค้ดอื่น (ต้องเป็นภาพ 962×1490 ที่ลบช่อง/รางเลื่อน/เหรียญเดิมแล้ว) */
export const BAG_ASSET = {
  frame: "/ui/inventory-panel-clean2.webp",
  frameClassic: "/ui/inventory-panel.webp",
  track: "/assets/ui/theme/skin_red/sb_track.png",
  thumb: "/assets/ui/theme/skin_red/sb_thumb.png",
  cowrie: { src: "/assets/ui/currency/cowrie_36.png", set: "/assets/ui/currency/cowrie_18.png 18w, /assets/ui/currency/cowrie_36.png 36w, /assets/ui/currency/cowrie_54.png 54w, /assets/ui/currency/cowrie_128.png 128w" },
  goldBars: { src: "/assets/ui/currency/gold_bars_32w.png", set: "/assets/ui/currency/gold_bars_32w.png 1x, /assets/ui/currency/gold_bars_64w.png 2x, /assets/ui/currency/gold_bars_96w.png 3x" },
} as const;

export type Box = { x: number; y: number; w: number; h: number };
export const BAG_GEO = {
  /** พื้นที่ครีมที่ตารางเลื่อน (ในกรอบ) */
  scroll: { x: 140, y: 306, w: 652, h: 860 } as Box,   // เลื่อนลง 36 ให้มีแถบปุ่ม จัดเรียง/เลือกหลายชิ้น เหนือช่องไอเทม (y 244–296)
  /** รางแถบเลื่อนด้านขวา (พื้นกรมท่าที่ลบของเก่าแล้ว) */
  rail: { x: 810, y: 312, w: 34, h: 848 } as Box,
  /** แผ่นเงิน: ไอคอน + ตัวเลข */
  left: { icon: { x: 180, y: 1218, w: 50, h: 48 } as Box, text: { x: 238, y: 1222, w: 196, h: 40 } as Box },
  right: { icon: { x: 526, y: 1220, w: 56, h: 44 } as Box, text: { x: 592, y: 1222, w: 168, h: 40 } as Box },
} as const;

export const BAG_SIZE = {
  columns: 4, minRows: 6,
  gap: 1.8,             // cqw ระหว่างช่อง (≈9px ที่กรอบกว้าง 505)
  pad: 1.8,             // cqw ขอบในของตาราง
  arrow: 3.6,           // cqw ปุ่มลูกศร (กว้างเท่ารางแถบเลื่อน)
  thumbMinPx: 36,       // ตัวเลื่อนต่ำสุดเป็นพิกเซลจริง
  trackSlice: 7,        // 9-slice ของ sb_track/sb_thumb (พิกเซลภาพต้นทาง)
  moveSlopPx: 8,        // ขยับเกินนี้ = เลื่อน ไม่ใช่เลือก
  arrowStepRows: 1,     // ลูกศร 1 คลิก = เลื่อน 1 แถว (≈90px ที่ขนาดตัวอย่าง)
  pageFrac: 0.9,        // PageUp/PageDown และแตะรางเลื่อน = 90% ของความสูงที่มองเห็น
  moneyFont: 3.3,       // cqw
  moneyBigAbbrev: 1_000_000,   // ตั้งแต่เท่านี้ย่อเป็น 1.2M
} as const;

export const BAG_COLOR = {
  money: "#ffe39a", moneyShadow: "#000",
  arrow: "#f2b94a", arrowOff: "rgba(242, 185, 74, 0.28)",
  trackTap: "rgba(255, 255, 255, 0.06)",
  detailEdge: "rgba(242, 193, 78, 0.55)",
} as const;

const p = (n: number, of: number) => `${(n / of) * 100}%`;
const W = 962, H = 1490;
export const placeBox = (el: HTMLElement, b: Box) => {
  el.style.left = p(b.x, W); el.style.top = p(b.y, H); el.style.width = p(b.w, W); el.style.height = p(b.h, H);
  return el;
};

/** เงิน: มีจุลภาค (265,418) · ตั้งแต่ 1,000,000 ย่อ 1.2M / 3.4B ไม่ให้ล้นแผ่น */
export function formatMoney(n: number): string {
  if (!Number.isFinite(n)) return "0";
  const v = Math.max(0, Math.floor(n));
  if (v < BAG_SIZE.moneyBigAbbrev) return v.toLocaleString("en-US");
  const units: [number, string][] = [[1e12, "T"], [1e9, "B"], [1e6, "M"]];
  for (const [u, s] of units) if (v >= u) { const x = Math.floor((v / u) * 10) / 10; return `${x.toFixed(1).replace(/\.0$/, "")}${s}`; }
  return String(v);
}

const S = BAG_SIZE, C = BAG_COLOR;
export const BAG_CSS = `
.bg-sc { position: absolute; overflow-y: auto; overflow-x: hidden; scrollbar-width: none; overscroll-behavior: contain; touch-action: pan-y; -webkit-overflow-scrolling: touch;
  border-radius: 1.2cqw; outline: none; scroll-behavior: auto; }
.bg-sc::-webkit-scrollbar { display: none; }
.bg-sc:focus-visible { box-shadow: inset 0 0 0 0.45cqw rgba(255, 226, 140, 0.9); }
.bg-grid { display: grid; grid-template-columns: repeat(${S.columns}, minmax(0, 1fr)); gap: ${S.gap}cqw; padding: ${S.pad}cqw; box-sizing: border-box; }
.bg-cell { position: relative; aspect-ratio: 1; min-width: 0; }
.bg-cell > * { position: absolute; inset: 0; width: 100%; height: 100%; }
.bg-rail { position: absolute; display: flex; flex-direction: column; align-items: stretch; user-select: none; touch-action: none; }
.bg-arrow { flex: none; height: ${S.arrow}cqw; padding: 0; border: 0; background: none; cursor: pointer; position: relative; -webkit-tap-highlight-color: transparent; }
.bg-arrow::after { content: ""; position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); border-left: 0.9cqw solid transparent; border-right: 0.9cqw solid transparent; }
.bg-arrow.up::after { border-bottom: 1.3cqw solid ${C.arrow}; }
.bg-arrow.down::after { border-top: 1.3cqw solid ${C.arrow}; }
.bg-arrow:disabled { cursor: default; } .bg-arrow:disabled.up::after { border-bottom-color: ${C.arrowOff}; } .bg-arrow:disabled.down::after { border-top-color: ${C.arrowOff}; }
.bg-arrow::before { content: ""; position: absolute; left: -30%; right: -30%; top: -25%; bottom: -25%; }
.bg-track { position: relative; flex: 1; min-height: 0; margin: 0 auto; width: 52%; image-rendering: pixelated;
  border-image: url("${BAG_ASSET.track}") ${S.trackSlice} 0 fill / ${S.trackSlice * 1.4}px 0 stretch; cursor: pointer; }
.bg-thumb { position: absolute; left: 0; right: 0; top: 0; image-rendering: pixelated; cursor: grab; touch-action: none;
  border-image: url("${BAG_ASSET.thumb}") ${S.trackSlice} 0 fill / ${S.trackSlice * 1.4}px 0 stretch; }
.bg-thumb:active { cursor: grabbing; }
.bg-thumb::before { content: ""; position: absolute; left: -90%; right: -90%; top: -4px; bottom: -4px; }
.bg-rail.fits .bg-thumb { display: none; } .bg-rail.fits .bg-track { cursor: default; }
.bg-plate-icon { position: absolute; display: grid; place-items: center; pointer-events: none; }
.bg-plate-icon img { max-width: 100%; max-height: 100%; object-fit: contain; display: block; filter: drop-shadow(0 0.2cqw 0.2cqw rgba(0, 0, 0, 0.5)); }
.bg-plate { position: absolute; display: flex; align-items: center; justify-content: flex-start; box-sizing: border-box; padding-left: 2%; overflow: hidden; white-space: nowrap;
  font-size: ${S.moneyFont}cqw; font-weight: 700; color: ${C.money}; text-shadow: 0 0.2cqw 0.3cqw ${C.moneyShadow}; font-variant-numeric: tabular-nums; }
.bg-detail { position: absolute; z-index: 3; width: 46cqw; max-width: 94%; box-sizing: border-box; pointer-events: auto; }
.bg-detail[hidden] { display: none; }
.bg-detail .uw-tip { position: static; width: auto; max-width: none; font-size: 3.1cqw; box-shadow: 0 0.6cqw 2cqw rgba(0, 0, 0, 0.55), inset 0 0 0 1px ${C.detailEdge}; }
.bg-detail .acts { display: flex; gap: 1.6cqw; margin-top: 1.6cqw; }
.bg-detail .acts .uw-btn { flex: 1; font-size: 3cqw; min-height: 44px; }
`;
