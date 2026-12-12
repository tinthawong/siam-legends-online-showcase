// ธีมหน้าต่างค่าพลังแบบใหม่ (จองแต้มแล้วยืนยัน) · สี/ขนาด/ระยะ/ไฟล์ภาพ ทั้งหมดอยู่ไฟล์นี้ไฟล์เดียว (อ่านวิธีใช้ที่ STAT_WINDOW.md)
// หน่วยของขนาด/ตำแหน่ง = "พิกเซลดีไซน์" ที่กรอบกว้าง 765 px (สัดส่วนเดียวกับภาพอ้างอิง) → แปลงเป็น cqw ให้ย่อขยายตามกรอบเอง
// ภาพ: ใช้ภาพกรอบสะอาด stat-panel-clean.webp (ลบแถว/ช่องเก่าแล้ว) + ลูกแก้ว stat_gems + ไอคอนความสามารถเดิมของเกม ไม่มีภาพที่วาดใหม่

export const STAT_ASSET = {
  frame: "/ui/stats/stat-panel-clean.webp",
  gem: (key: string, px: 36 | 72 | 108) => `/assets/ui/stat_gems/${key.toUpperCase()}_${px}.png`,
  derivedIcon: (name: string) => `/ui/stats/icons/${name}.webp`,
} as const;

export const STAT_COLOR = {
  ink: "#3b2412", inkSoft: "#7a5a38",
  gold: "#c8870e", goldLine: "#b8873a", goldHi: "#ffe08a",
  rowTop: "#fdf4dc", rowBot: "#efdcb0", rowLine: "#b87a3a",
  valueBg: "#ffffff", valueLine: "#c8993e", bookedBg: "#fff1d0", bookedInk: "#b4440c",
  bonusBg: "rgba(0, 0, 0, 0.04)", bonusInk: "#1f6b3a", diffInk: "#1f8a4c",
  plusTop: "#e0524a", plusBot: "#8e1a22", plusGlyph: "#fff4d6", plusOff: "#9a8a78",
  minusLine: "#8a5a2c", minusInk: "#6a4220",
  barInk: "#f6e4b0", barDim: "rgba(246, 228, 176, 0.45)", barOutline: "#102034", usedInk: "#7fe0a4", errorInk: "#ffb08a",
  resetBg: "#13243a", resetLine: "#d6a53a", resetInk: "#f6e4b0",
  confirmTop: "#ffd96a", confirmBot: "#d9962a", confirmInk: "#3b2412",
} as const;

/** ขนาด/ตำแหน่ง (พิกเซลดีไซน์ที่กรอบกว้าง 765) */
export const STAT_SIZE = {
  // แถวค่าพลังหลัก (6 แถว) ในพื้นครีมซ้าย
  rows: { x: 61.5, y: 148, w: 278, h: 46.5, pitch: 51, pad: 5, gap: 5, radius: 8 },
  gem: 38, name: 46, nameFont: 16, valueW: 52, valueH: 30, valueFont: 17, bonusW: 38, bonusFont: 14, minus: 26, plus: 34,
  // ช่องความสามารถ (2 คอลัมน์ x 5 แถว) ในพื้นครีมขวา
  cells: { xs: [370, 541], w: [160, 162], y: 141.5, h: 52, pitch: 58.4, pad: 5, gap: 5, radius: 9 },
  cellIcon: 43, cellNameFont: 13, cellValueFont: 16, cellDiffFont: 12,
  // แถบล่าง
  bar: { y: 472, h: 31, reset: { x: 128, w: 84 }, confirm: { x: 570, w: 84 }, points: { x: 343, w: 160 }, used: { x: 500, w: 66 }, font: 20, btnFont: 15, usedFont: 15 },
  minTouch: 44,   // พื้นที่กดขั้นต่ำ (px จริง) ของปุ่ม +/− (ขยายด้วย ::before ไม่เปลี่ยนขนาดภาพ)
  popMs: 140,     // ตัวเลขเด้งเมื่อเปลี่ยน
  repeatDelayMs: 400, repeatEveryMs: 110,   // กด + ค้าง = จองต่อเนื่อง
  replyTimeoutMs: 8000, okFallbackMs: 1500, errorShowMs: 4500,
} as const;

/** ลำดับค่าความสามารถ 2 คอลัมน์ (ตามเลย์เอาต์เดิมของเกม): ซ้าย = ATK MATK HIT CRITICAL MAX HP · ขวา = DEF MDEF FLEE ASPD MAX SP */
export const STAT_CELL_ORDER = ["ATK", "DEF", "MATK", "MDEF", "HIT", "FLEE", "CRITICAL", "ASPD", "MAX HP", "MAX SP"] as const;

const d = (n: number) => `${((n / 765) * 100).toFixed(3)}cqw`;
const C = STAT_COLOR, S = STAT_SIZE;

export const STAT_CSS = `
.sw { position: absolute; inset: 0; pointer-events: none; font-family: var(--font); color: ${C.ink}; }
.sw > * { pointer-events: auto; }
.sw button { font-family: inherit; }
.sw-row { position: absolute; display: flex; align-items: center; box-sizing: border-box; left: ${d(S.rows.x)}; width: ${d(S.rows.w)}; height: ${d(S.rows.h)};
  padding: 0 ${d(S.rows.pad)}; gap: ${d(S.rows.gap)}; border-radius: ${d(S.rows.radius)}; border: ${d(1.4)} solid ${C.rowLine};
  background: linear-gradient(180deg, ${C.rowTop}, ${C.rowBot}); box-shadow: inset 0 ${d(1)} 0 rgba(255, 255, 255, 0.7), 0 ${d(1)} ${d(1.5)} rgba(0, 0, 0, 0.25); }
.sw-gem { flex: none; width: ${d(S.gem)}; height: ${d(S.gem)}; cursor: help; }
.sw-gem img { width: 100%; height: 100%; display: block; pointer-events: none; }
.sw-name { flex: none; width: ${d(S.name)}; font-size: ${d(S.nameFont)}; font-weight: 700; cursor: help; }
.sw-val { flex: none; width: ${d(S.valueW)}; height: ${d(S.valueH)}; display: grid; place-items: center; box-sizing: border-box; border-radius: ${d(5)};
  border: ${d(1.4)} solid ${C.valueLine}; background: ${C.valueBg}; font-size: ${d(S.valueFont)}; font-weight: 700; font-variant-numeric: tabular-nums; }
.sw-val.booked { background: ${C.bookedBg}; color: ${C.bookedInk}; border-color: ${C.bookedInk}; }
.sw-val.pop > b { animation: sw-pop ${S.popMs}ms ease-out; }
.sw-val > b { font-weight: 700; display: block; }
.sw-bonus { flex: none; width: ${d(S.bonusW)}; height: ${d(S.valueH)}; display: grid; place-items: center; box-sizing: border-box; border-radius: ${d(5)};
  border: ${d(1.2)} solid rgba(184, 135, 58, 0.45); background: ${C.bonusBg}; font-size: ${d(S.bonusFont)}; font-weight: 700; color: ${C.bonusInk}; }
.sw-minus, .sw-plus { position: relative; flex: none; padding: 0; border-radius: 50%; cursor: pointer; touch-action: none; user-select: none; -webkit-tap-highlight-color: transparent; }
.sw-minus { width: ${d(S.minus)}; height: ${d(S.minus)}; border: ${d(1.6)} solid ${C.minusLine}; background: rgba(255, 250, 235, 0.7); color: ${C.minusInk}; }
.sw-plus { width: ${d(S.plus)}; height: ${d(S.plus)}; border: ${d(2)} solid ${C.goldLine}; background: radial-gradient(circle at 35% 30%, ${C.plusTop}, ${C.plusBot}); box-shadow: 0 ${d(1.2)} ${d(2)} rgba(0, 0, 0, 0.45), inset 0 0 0 ${d(1)} rgba(255, 224, 138, 0.45); }
.sw-minus::after, .sw-plus::after { content: ""; position: absolute; left: 50%; top: 50%; background: currentColor; transform: translate(-50%, -50%); border-radius: 1px; }
.sw-minus::after { width: 46%; height: ${d(2.4)}; }
.sw-plus { color: ${C.plusGlyph}; }
.sw-plus::after { width: 46%; height: ${d(3)}; box-shadow: none; }
.sw-plus > i { position: absolute; left: 50%; top: 50%; width: ${d(3)}; height: 46%; background: currentColor; transform: translate(-50%, -50%); border-radius: 1px; pointer-events: none; }
.sw-plus:active:not(:disabled) { transform: translateY(${d(1)}); }
.sw-plus:disabled { background: ${C.plusOff}; border-color: rgba(120, 100, 80, 0.5); box-shadow: none; opacity: 0.55; cursor: default; }
.sw-minus:disabled { visibility: hidden; }
/* พื้นที่กด: ปุ่ม +/− อยู่ติดกันและแถวห่างกันแค่ pitch → ขยายเต็มช่วงที่ไม่ซ้อนปุ่มข้างเคียง (สูง = pitch ของแถว, กว้างครึ่งช่องว่างทั้งสองข้าง) ·
   จอใหญ่ pitch ≥ ${S.minTouch}px ได้ครบ จอเล็กที่กรอบถูกย่อได้ต่ำกว่านั้น (รายงานค่าจริงใน README) */
.sw-minus::before, .sw-plus::before { content: ""; position: absolute; top: 50%; height: ${d(S.rows.pitch)}; transform: translateY(-50%); }
.sw-minus::before { left: -${d(2.5)}; right: -${d(2.5)}; }
.sw-plus::before { left: -${d(2.5)}; right: -${d(4)}; }
.sw-row:focus-within { box-shadow: 0 0 0 ${d(1.5)} ${C.goldHi}; }
.sw button:focus-visible { outline: ${d(2)} solid ${C.goldHi}; outline-offset: ${d(1)}; }

.sw-cell { position: absolute; display: flex; align-items: center; box-sizing: border-box; height: ${d(S.cells.h)}; padding: 0 ${d(S.cells.pad)}; gap: ${d(S.cells.gap)};
  border-radius: ${d(S.cells.radius)}; border: ${d(1.4)} solid ${C.rowLine}; background: linear-gradient(180deg, ${C.rowTop}, ${C.rowBot}); box-shadow: inset 0 ${d(1)} 0 rgba(255, 255, 255, 0.7), 0 ${d(1)} ${d(1.5)} rgba(0, 0, 0, 0.22); cursor: help; }
.sw-cell img { flex: none; width: ${d(S.cellIcon)}; height: ${d(S.cellIcon)}; object-fit: contain; pointer-events: none; }
.sw-cname { flex: none; font-size: ${d(S.cellNameFont)}; font-weight: 700; letter-spacing: 0; white-space: nowrap; }
.sw-cval { flex: 1 1 auto; min-width: 0; display: flex; justify-content: flex-end; align-items: baseline; gap: ${d(3)}; white-space: nowrap; font-size: ${d(S.cellValueFont)}; font-weight: 700; font-variant-numeric: tabular-nums; }
.sw-cval small { font-size: ${d(S.cellDiffFont)}; font-weight: 700; color: ${C.diffInk}; }
.sw-cval.pop b { animation: sw-pop ${S.popMs}ms ease-out; }

.sw-bar { position: absolute; left: 0; width: 100%; top: ${d(S.bar.y)}; height: ${d(S.bar.h)}; pointer-events: none; }
.sw-bar > * { position: absolute; top: 0; height: 100%; display: flex; align-items: center; justify-content: center; pointer-events: auto; }
.sw-points { left: ${d(S.bar.points.x)}; width: ${d(S.bar.points.w)}; font-size: ${d(S.bar.font)}; font-weight: 700; color: ${C.barInk}; white-space: nowrap; gap: ${d(5)};
  text-shadow: 0 0 ${d(1.5)} ${C.barOutline}, 0 ${d(1)} 0 ${C.barOutline}, ${d(1)} 0 0 ${C.barOutline}, -${d(1)} 0 0 ${C.barOutline}; }
.sw-points.zero b { opacity: 0.5; }
.sw-points.error { color: ${C.errorInk}; font-size: ${d(S.bar.btnFont)}; white-space: normal; text-align: center; line-height: 1.1; }
.sw-used { left: ${d(S.bar.used.x)}; width: ${d(S.bar.used.w)}; justify-content: flex-start; font-size: ${d(S.bar.usedFont)}; font-weight: 700; color: ${C.usedInk}; white-space: nowrap; text-shadow: 0 ${d(1)} 0 ${C.barOutline}; }
.sw-auto::before { content: ""; position: absolute; left: 0; right: 0; top: 50%; height: max(100%, ${S.minTouch}px); transform: translateY(-50%); }
.sw-reset, .sw-confirm { cursor: pointer; border-radius: ${d(14)}; font-size: ${d(S.bar.btnFont)}; font-weight: 700; padding: 0; -webkit-tap-highlight-color: transparent; position: absolute; }
.sw-reset { left: ${d(S.bar.reset.x)}; width: ${d(S.bar.reset.w)}; background: ${C.resetBg}; color: ${C.resetInk}; border: ${d(2)} solid ${C.resetLine}; }
.sw-confirm { left: ${d(S.bar.confirm.x)}; width: ${d(S.bar.confirm.w)}; background: linear-gradient(180deg, ${C.confirmTop}, ${C.confirmBot}); color: ${C.confirmInk}; border: ${d(1.5)} solid #8a5a12; box-shadow: 0 ${d(1.6)} 0 #8a5a12; }
.sw-auto { left: ${d(222)}; width: ${d(112)}; cursor: pointer; border-radius: ${d(14)}; font-size: ${d(S.bar.btnFont)}; font-weight: 700; padding: 0; position: absolute; -webkit-tap-highlight-color: transparent; background: ${C.resetBg}; color: ${C.confirmTop}; border: ${d(2)} solid ${C.resetLine}; }
.sw-auto.armed { background: linear-gradient(180deg, ${C.confirmTop}, ${C.confirmBot}); color: ${C.confirmInk}; }
.sw-auto[hidden] { display: none; }
.sw-auto:disabled { opacity: 0.4; cursor: default; }
.sw-reset:disabled, .sw-confirm:disabled { opacity: 0.4; cursor: default; box-shadow: none; }
.sw-reset::before, .sw-confirm::before { content: ""; position: absolute; left: 0; right: 0; top: 50%; height: max(100%, ${S.minTouch}px); transform: translateY(-50%); }

@keyframes sw-pop { 0% { transform: scale(1); } 45% { transform: scale(1.22); } 100% { transform: scale(1); } }
@media (prefers-reduced-motion: reduce) { .sw-val.pop > b, .sw-cval.pop b { animation: none; } .sw-plus:active:not(:disabled) { transform: none; } }
`;
