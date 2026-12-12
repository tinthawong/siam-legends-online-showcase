// ตำแหน่งแผงติดตามเควส (#qa-track): ตรรกะล้วน ไม่มี DOM (ทดสอบด้วย node: tools/test_quest_track_slot.ts)
// หาที่ว่างที่ไม่ทับ HUD: 1) คอลัมน์ซ้ายใต้ของที่อยู่ซ้ายบน (การ์ดตัวละคร/เมนูเหรียญ/มินิแมพ/แถบสถานะ) 2) ถ้าไม่พอ → แถบด้านบนขวาของการ์ด
// "stack" = ของที่กล่องหลบได้โดยเลื่อนลงมาใต้มัน · "fixed" = ของที่ห้ามทับและเลื่อนไม่ได้ (แชท จอยสติ๊ก ปุ่ม AUTO/โจมตี แถบ EXP มินิแมพ/เมนูฝั่งขวา) กล่องจะหยุดเหนือมัน
export type Rect = [number, number, number, number];   // [ซ้าย, บน, ขวา, ล่าง]

export interface SlotEnv {
  vw: number; vh: number;
  stack: Rect[]; fixed: Rect[];
  /** ความกว้างปกติของกล่อง */
  width: number;
  /** ความสูงต่ำสุดที่ยอมรับว่า "พอ" (หัว + แถวเควสอย่างน้อยบางส่วน) */
  minH: number;
  /** ขอบซ้ายของจอ (รวมขอบปลอดภัย) */
  leftEdge: number;
  /** กรอบห้ามทับที่ "ไม่นับแชท" (ใช้กับเลเยอร์ลอยของกล่องใหม่บนมือถือ: ทับแชทได้ชั่วคราว แต่ห้ามทับจอย/ปุ่มโจมตี/ปุ่มสกิล/EXP) · ไม่ใส่ = ใช้ fixed */
  fixedNoChat?: Rect[];
  /** จอคอม: เริ่มวางที่ความสูงนี้ (≈ 1/3 ของจอ) · null = ชิดใต้ของบนซ้ายทันที */
  desktopTop: number | null;
}
export interface Slot { left: number; top: number; width: number; maxBottom: number; mode: "column" | "band"; fits: boolean }

export const SLOT_GAP = 8;
const hOver = (a: Rect, l: number, r: number) => !(a[2] <= l || a[0] >= r);

function tryPlace(env: SlotEnv, x: number, y0: number, w: number): { top: number; maxBottom: number; fits: boolean } {
  let y = y0;
  for (let i = 0; i < 12; i++) {   // เลื่อนลงใต้ของใน stack ที่ซ้อนบริเวณเริ่มต้น
    const hit = env.stack.find((s) => hOver(s, x, x + w) && s[3] > y && s[1] < y + env.minH);
    if (!hit) break;
    y = hit[3] + SLOT_GAP;
  }
  let maxBottom = env.vh - 12;
  for (const f of env.fixed) {
    if (!hOver(f, x, x + w)) continue;
    if (f[3] > y && f[1] < y + env.minH) return { top: y, maxBottom: y, fits: false };   // ของห้ามทับอยู่ตรงจุดเริ่มพอดี
    if (f[1] >= y) maxBottom = Math.min(maxBottom, f[1] - SLOT_GAP);
  }
  for (const s of env.stack) if (hOver(s, x, x + w) && s[1] >= y) maxBottom = Math.min(maxBottom, s[1] - SLOT_GAP);
  return { top: y, maxBottom, fits: maxBottom - y >= env.minH };
}

/** ขอบล่างสูงสุดของกล่องที่วางที่ (x, y) กว้าง w: หยุดเหนือของห้ามทับ/ของใน stack ที่อยู่ใต้และซ้อนกันทางแนวนอน (ใช้ตัวเดียวกับ tryPlace) */
export function bottomLimit(env: SlotEnv, x: number, y: number, w: number, fixed: Rect[] = env.fixed): number {
  let maxBottom = env.vh - 12;
  for (const f of fixed) if (hOver(f, x, x + w) && f[1] >= y) maxBottom = Math.min(maxBottom, f[1] - SLOT_GAP);
  for (const s of env.stack) if (hOver(s, x, x + w) && s[1] >= y) maxBottom = Math.min(maxBottom, s[1] - SLOT_GAP);
  return maxBottom;
}

export function chooseSlot(env: SlotEnv): Slot {
  // ก) คอลัมน์ซ้าย
  const a = tryPlace(env, env.leftEdge, Math.max(8, env.desktopTop ?? 8), env.width);
  const colSlot: Slot = { left: env.leftEdge, top: a.top, width: env.width, maxBottom: a.maxBottom, mode: "column", fits: a.fits };
  if (a.fits) return colSlot;
  // ข) แถบบนขวาของการ์ด/เมนูซ้าย: เริ่มถัดจากของ stack ที่อยู่ฝั่งซ้ายสุด
  const leftStack = env.stack.filter((s) => s[0] < env.vw * 0.25);   // ของที่ยึดมุมซ้าย (การ์ด/เมนู) · แถบสถานะกลางจอไม่นับ (แค่เป็นสิ่งกีดขวางแนวตั้ง)
  const x = Math.max(env.leftEdge, ...leftStack.map((s) => s[2])) + 12;
  let rightLimit = env.vw - 12;
  for (const r of [...env.fixed, ...env.stack]) if ((r[0] + r[2]) / 2 > env.vw / 2 && r[3] > 8 && r[1] < 8 + env.minH) rightLimit = Math.min(rightLimit, r[0] - SLOT_GAP);
  const w = Math.min(env.width, rightLimit - x);
  if (w >= 180) {
    const b = tryPlace(env, x, 8, w);
    const bandSlot: Slot = { left: x, top: b.top, width: w, maxBottom: b.maxBottom, mode: "band", fits: b.fits };
    if (b.fits) return bandSlot;
    if (b.maxBottom - b.top > colSlot.maxBottom - colSlot.top) return bandSlot;
  }
  return colSlot;
}
