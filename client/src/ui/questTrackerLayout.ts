// กล่องเควสแบบใหม่ (ค่าเริ่มต้น · ?questui=0 = กล่องเดิม) — ตรรกะล้วนของ "ขนาด/โหมดจอ/พับ-ขยาย/ความสูงสูงสุด" (ไม่มี DOM · ทดสอบด้วย node: tools/test_quest_tracker.ts)
// ตำแหน่งจริงยังตัดสินด้วย questTrackSlot.chooseSlot (หาที่ว่างจากกรอบ HUD จริง) — ที่นี่กำหนดแค่ค่าที่ chooseSlot/placeTrack ต้องใช้เมื่อเปิดกล่องใหม่
// ของเดิม (ไม่มี flag) ไม่ใช้ไฟล์นี้เลย

/** pc = จอกว้างที่ไม่เตี้ย · portrait = มือถือแนวตั้ง (กว้าง ≤ 560) · landscape = จอเตี้ย (สูง ≤ 450 เช่นมือถือแนวนอน) — เงื่อนไขเดียวกับ media query ใน questTracker.css */
export type TrackerMode = "pc" | "portrait" | "landscape";
export const trackerMode = (vw: number, vh: number): TrackerMode => (vh <= 450 ? "landscape" : vw <= 560 ? "portrait" : "pc");

/** ความกว้างตอนขยาย: PC 320 · แนวตั้ง min(300, จอ − 28) · แนวนอน 300 (ตรงกับ --qt-w ใน CSS) */
export const expandedWidth = (vw: number, vh: number): number => { const m = trackerMode(vw, vh); return m === "pc" ? 320 : m === "portrait" ? Math.max(170, Math.min(250, vw - 28)) : 240; };   // มือถือเล็กลง (ผู้ใช้แจ้งบังจอ): แนวตั้ง ≤250 · แนวนอน 240
/** ความกว้างตอนพับ: แนวนอนเป็นป้ายเล็ก 190 · โหมดอื่นกว้างเท่าตอนขยาย */
export const collapsedWidth = (vw: number, vh: number): number => { const m = trackerMode(vw, vh); return m === "pc" ? expandedWidth(vw, vh) : Math.max(120, Math.min(150, Math.floor(vw * 0.36))); };   // มือถือ: ปุ่มเล็ก (ชื่อ "เควส" + ตัวเลข) ไม่เกิน ~45% ของจอ
export const widthFor = (vw: number, vh: number, open: boolean): number => (open ? expandedWidth(vw, vh) : collapsedWidth(vw, vh));

/** เริ่มต้น: PC ขยาย · มือถือ (แนวตั้ง/แนวนอน) พับ */
export const defaultOpen = (mode: TrackerMode): boolean => mode === "pc";
/** ความสูงของกล่องตอนพับ (หัวอย่างเดียว · วัดจากหน้าพรีวิวแล้วตรวจซ้ำในเทสต์เบราว์เซอร์) */
export const collapsedHeight = (mode: TrackerMode): number => (mode === "pc" ? 106 : 46);   // มือถือ: ปุ่มเล็กสูง 46 (ตรงกับ .qt.collapsed ใน questTracker.css)
/** ความสูงต่ำสุดที่ chooseSlot ใช้ตัดสินว่า "ที่ว่างพอ": PC = พอให้เห็นเควสที่เลือก · มือถือ = แค่แถบหัว/ป้ายที่พับ (ตอนขยายเป็นเลเยอร์ลอย ไม่ต้องหลบแชท) */
export const anchorMinH = (mode: TrackerMode): number => (mode === "pc" ? 150 : collapsedHeight(mode));
/** มือถือ (แนวตั้ง/แนวนอน) ตอนขยาย = เลเยอร์ลอยทับเกม ยึดจุดเดียวกับแถบ/ป้ายที่พับ (แตะนอกกล่องเพื่อพับกลับ) · PC = แผงถาวร */
export const isFloating = (mode: TrackerMode, open: boolean): boolean => mode !== "pc" && open;
/** แตะนอกกล่องแล้วต้องพับไหม: มือถือ (แนวตั้ง/แนวนอน) ที่ขยายอยู่และแตะนอกกล่อง · PC ไม่ (กล่องเป็นแผงถาวร) */
export const collapseOnOutsideTap = (mode: TrackerMode, open: boolean, insideTrack: boolean): boolean => mode !== "pc" && open && !insideTrack;

export const DEFAULT_CHROME = 118;   // ความสูงของกรอบ+หัวที่กินพื้นที่ (ใช้ก่อนวัดจริงได้)
export interface RowsMaxArgs { mode: TrackerMode; open: boolean; top: number; slotMaxBottom: number; vh: number; safeBottom: number; chrome: number }
/** ความสูงสูงสุดของส่วนเนื้อหา (เลื่อนภายในกล่อง): ไม่เกินขอบล่างที่ผู้เรียกคำนวณจาก HUD จริง (slotMaxBottom: แผงถาวร = หยุดเหนือแชท/จอย/ปุ่ม · เลเยอร์ลอย = หยุดเหนือจอย/ปุ่ม/EXP แต่ทับแชทได้) และไม่เกินขอบจอ */
export function rowsMax(a: RowsMaxArgs): number {
  const bottom = Math.min(a.slotMaxBottom, a.vh - 12 - a.safeBottom);
  const rows = Math.max(0, Math.floor(bottom - a.top - a.chrome));
  // มือถือตอนขยาย (เลเยอร์ลอย): กล่องสูงไม่เกิน ~30% ของจอ (เหลือเนื้อหาอย่างน้อย 1 แถว 44px) เลื่อนในกล่อง
  return a.mode !== "pc" && a.open ? Math.min(rows, Math.max(44, Math.floor(a.vh * 0.3) - a.chrome)) : rows;
}

// ---- จำสถานะพับ/ขยายตลอดเซสชัน (sessionStorage ครอบ try/catch · ไม่มี storage = จำในหน่วยความจำของหน้า) ----
export const QT_OPEN_KEY = "questTrackerOpen";
export interface OpenStore { getItem(k: string): string | null; setItem(k: string, v: string): void }
const mem: Partial<Record<TrackerMode, boolean>> = {};
const parse = (raw: string | null): Partial<Record<TrackerMode, boolean>> => { try { const v = JSON.parse(raw ?? "null"); return v && typeof v === "object" ? v : {}; } catch { return {}; } };
export function readOpen(store: OpenStore | null, mode: TrackerMode): boolean {
  let v: boolean | undefined;
  try { const o = parse(store?.getItem(QT_OPEN_KEY) ?? null)[mode]; if (typeof o === "boolean") v = o; } catch { /* ใช้ค่าในหน่วยความจำ/ค่าเริ่มต้น */ }
  return v ?? mem[mode] ?? defaultOpen(mode);
}
export function writeOpen(store: OpenStore | null, mode: TrackerMode, open: boolean): void {
  mem[mode] = open;
  try { if (store) store.setItem(QT_OPEN_KEY, JSON.stringify({ ...parse(store.getItem(QT_OPEN_KEY)), [mode]: open })); } catch { /* ไม่มีที่เก็บ = ใช้แค่รอบนี้ */ }
}
export const _resetMemForTest = (): void => { for (const k of Object.keys(mem) as TrackerMode[]) delete mem[k]; };
