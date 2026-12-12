// ธีมของ "ช่องไอเทม" (ItemSlot): ภาพ สี ขนาด สัญลักษณ์ธาตุ อยู่ที่ไฟล์นี้ + client/public/assets/ui/slot/ เท่านั้น (ดู README.md ในโฟลเดอร์นั้น)
// ตรรกะ (itemSlot.ts) และสไตล์ (slotStyles.ts) อ้างตัวแปร --slot-* ที่ applySlotTheme() ตั้งไว้ ห้ามฝังพาธ/สี/ขนาดเอง

export const SLOT_ASSET_BASE = "/assets/ui/slot/";

export type SlotElement = "fire" | "water" | "wind" | "earth" | "light" | "dark";
export const SLOT_ELEMENTS: SlotElement[] = ["fire", "water", "wind", "earth", "light", "dark"];
/** ค่าที่ไม่รู้จัก/ว่าง = ไม่มีธาตุ (ช่องพื้นฐาน ห้ามพัง) */
export const asElement = (v: unknown): SlotElement | null => (typeof v === "string" && (SLOT_ELEMENTS as string[]).includes(v) ? (v as SlotElement) : null);

export const ELEMENT_STYLE: Record<SlotElement, { name: string; color: string; glyph: string }> = {
  fire:  { name: "ไฟ",  color: "#e2434c", glyph: '<svg viewBox="0 0 12 12" fill="currentColor" aria-hidden="true"><path d="M6 .8c.6 2.1 3.2 3.1 3.2 6.1a3.2 3.2 0 0 1-6.4 0c0-1.1.6-2 1.1-2.5.3 1.1.8 1.4 1 1.4C4.8 4.2 5.2 2.5 6 .8z"/></svg>' },
  water: { name: "น้ำ", color: "#3e8fe0", glyph: '<svg viewBox="0 0 12 12" fill="currentColor" aria-hidden="true"><path d="M6 .8c1.6 2.6 3.7 4.1 3.7 6.4a3.7 3.7 0 0 1-7.4 0C2.3 4.9 4.4 3.4 6 .8z"/></svg>' },
  wind:  { name: "ลม",  color: "#3fbf6a", glyph: '<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" aria-hidden="true"><path d="M1.5 4h5.5a1.7 1.7 0 1 0-1.7-1.7M1.5 7h7.5a1.7 1.7 0 1 1-1.7 1.7M1.5 10h3.5"/></svg>' },
  earth: { name: "ดิน", color: "#f2b04a", glyph: '<svg viewBox="0 0 12 12" fill="currentColor" aria-hidden="true"><rect x="3.5" y="1.5" width="5" height="3.6" rx=".6"/><rect x="1.5" y="6" width="9" height="4.5" rx=".8"/></svg>' },
  light: { name: "แสง", color: "#fff2b0", glyph: '<svg viewBox="0 0 12 12" fill="currentColor" stroke="currentColor" aria-hidden="true"><circle cx="6" cy="6" r="2.3" stroke="none"/><path d="M6 .8v1.6M6 9.6v1.6M.8 6h1.6M9.6 6h1.6M2.3 2.3l1.1 1.1M8.6 8.6l1.1 1.1M2.3 9.7l1.1-1.1M8.6 3.4l1.1-1.1" stroke-width="1.2" stroke-linecap="round"/></svg>' },
  dark:  { name: "มืด", color: "#a56af0", glyph: '<svg viewBox="0 0 12 12" fill="currentColor" aria-hidden="true"><path d="M8.7 1.4a4.8 4.8 0 1 0 0 9.2 3.9 3.9 0 1 1 0-9.2z"/></svg>' },
};

/** ไอคอนยันต์เคลือบธาตุ (ไฟล์ใน SLOT_ASSET_BASE: yantra_<ธาตุ>_128.png / _512.png สำหรับ HiDPI) */
/** ลูกแก้วธาตุ (กรอบทอง) ชุดย่อคมไว้แล้ว: element_icons/sharp/<ธาตุ>_24 (1x) / _48 (2x) / _72 (3x) ห้ามให้เบราว์เซอร์ย่อไฟล์ใหญ่เอง · ใหญ่ (128/512) ไว้แสดงขนาดใหญ่ */
export const gemIconUrls = (el: SlotElement) => ({ src: `${SLOT_ASSET_BASE}element_icons/sharp/${el}_24.png`, srcset: `${SLOT_ASSET_BASE}element_icons/sharp/${el}_48.png 2x, ${SLOT_ASSET_BASE}element_icons/sharp/${el}_72.png 3x` });
export const yantraIconUrl = (el: SlotElement, hidpi = false) => `${SLOT_ASSET_BASE}yantra_${el}_${hidpi ? 512 : 128}.png`;

export const SLOT_THEME = {
  sizes: { small: 48, medium: 60, large: 72 } as const,
  defaultSize: "medium" as "small" | "medium" | "large",
  radius: 9, minTouch: 44, iconInsetPct: 8,
  bgTop: "#3a1a20", bgBot: "#1d0b12", line: "rgba(242,193,78,.45)", shadow: "#12070a",
  elementBorder: 2, glowPct: 42, gemPct: 38, gemMin: 22, gemOutset: 7,
  gold: "#f2c14e", ring: "#ffffff", ringGap: 2, ringOuterDark: "#2a1206",
  qtyFont: 12, qtyInk: "#ffffff", qtyOutline: "#12070a",
  activeBg: "#2f9a68", activeEdge: "#fff3c4", timeBg: "rgba(0,0,0,.72)", timeInk: "#bff3ea", timeFill: "rgba(95,224,208,.3)", timeBarH: 16,
  lockedBgTop: "#2a2224", lockedBgBot: "#161012", lockedLine: "rgba(160,140,120,.4)", lockInk: "#ffc98f", lockBg: "rgba(0,0,0,.75)",
  emptyBg: "rgba(0,0,0,.16)", emptyLine: "rgba(168,107,18,.4)", emptyDash: "rgba(168,107,18,.45)",
  gemBgA: "#4a2630", gemBgB: "#14080b",
  columns: 6, columnsNarrow: 5, narrowBelowPx: 480,   // จำนวนคอลัมน์ (มือถือแนวตั้ง < 480px = 5)
};

/** ตั้งตัวแปร CSS ของช่องไอเทมบน :root (เรียกครั้งเดียวตอนเริ่ม) */
export function applySlotTheme(root: HTMLElement = document.documentElement) {
  const T = SLOT_THEME, set = (k: string, v: string | number) => root.style.setProperty(`--slot-${k}`, String(v));
  SLOT_ELEMENTS.forEach((e) => set(`el-${e}`, ELEMENT_STYLE[e].color));
  set("size", `${T.sizes[T.defaultSize]}px`); set("radius", `${T.radius}px`); set("min", `${T.minTouch}px`); set("inset", `${T.iconInsetPct}%`);
  set("bg-top", T.bgTop); set("bg-bot", T.bgBot); set("line", T.line); set("shadow", T.shadow);
  set("el-border", `${T.elementBorder}px`); set("glow", `${T.glowPct}%`); set("gem", `${T.gemPct}%`); set("gem-min", `${T.gemMin}px`); set("gem-out", `${T.gemOutset}px`);
  set("gold", T.gold); set("ring", T.ring); set("ring-gap", `${T.ringGap}px`); set("ring-dark", T.ringOuterDark);
  set("qty-font", `${T.qtyFont}px`); set("qty-ink", T.qtyInk); set("qty-outline", T.qtyOutline);
  set("active-bg", T.activeBg); set("active-edge", T.activeEdge); set("time-bg", T.timeBg); set("time-ink", T.timeInk); set("time-fill", T.timeFill); set("time-h", `${T.timeBarH}px`);
  set("lk-top", T.lockedBgTop); set("lk-bot", T.lockedBgBot); set("lk-line", T.lockedLine); set("lock-ink", T.lockInk); set("lock-bg", T.lockBg);
  set("empty-bg", T.emptyBg); set("empty-line", T.emptyLine); set("empty-dash", T.emptyDash); set("gem-a", T.gemBgA); set("gem-b", T.gemBgB);
}
