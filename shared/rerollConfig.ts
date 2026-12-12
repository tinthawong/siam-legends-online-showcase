// รีออฟที่ช่างตีบวก (ผู้ใช้สั่ง 2026-11-01 · แพ็ก blacksmith_pack "หน้ารีออฟ"): รีแถวนี้ (ยันต์รีแถว) · รีทั้งหมด (ยันต์รีออฟ + ยันต์ล็อครีออฟต่อแถวที่ล็อค)
// ค่าแต่ละแถวสุ่มในช่วง ครึ่งตัน..ค่าตัน แบ่ง 4 ระดับ ธรรมดา 30% / ดี 40% / ดีมาก 25% / สูงสุด 5% (2026-11-03 · เดิม 1..ตัน 70/25/5/0.2) (เฉพาะตอนรี · ของดรอปได้ค่าแบบเดิม · ผู้ใช้เลือก)
// ค่าตัน = ค่าเดิมของระดับนั้น × REROLL_CAP_MUL (ค่าเดิมอยู่ราวระดับดีมาก · ผู้ใช้เลือก "สูงสุดเกินค่าเดิม") · เบี้ยต่อครั้ง = เทียร์ของชิ้น × REROLL_BIA_PER_TIER
// ฟังก์ชันล้วน · client ใช้แสดงผล server ใช้ตัดสิน
import { lineValue, poolOf, MAX_LINES, type GearRoll, type RollKind, type RollLine } from "./gearRoll";
import { EQUIP, offKindOf, rollTierOf } from "./equipment";
import { CATALOG } from "./itemSources";
import { BOSS_DROP_DEFS } from "./bossDropItems";
import { REROLL_CAP_MUL, REROLL_FLOOR, lineCapOf, lineTier, offTierFrom, tierRanges } from "./offCap";
export { REROLL_CAP_MUL, REROLL_FLOOR, lineTier, tierRanges };
import EXTRA from "./data/gear_sets.json";
import { CHALAWAN_BY_ITEM, CHALAWAN_ROW_KINDS, chalawanRowCap } from "./chalawanGear";   // ชุดเกล็ดเพชร: รีออฟตามกติกาของชุด (จำนวนแถว/เพดาน/ชนิด)
import { PUROI_AMULET_BY_ITEM, PUROI_ROW_KINDS, puroiRowCap } from "./puroiAmulets";   // พระเครื่อง: รีออฟตามกติกาพระ (จำนวนแถวตามระดับ · ชนิด str..luk + ATK% · เพดาน rowMax) · เดิมใช้กติกาเครื่องประดับทั่วไป รีแล้วแถวเพิ่ม/ค่าเกินเพดาน (พบ 2026-11-15 พระ 49 ชิ้นผิดสเปก)

export const SMITH_REROLL_ENABLED = true;
export const REROLL_ALL_ITEM = "reroll_scroll";     // ยันต์รีออฟ (ของเดิม)
export const REROLL_LINE_ITEM = "reroll_line";      // ยันต์รีแถว
export const REROLL_LOCK_ITEM = "reroll_lock";      // ยันต์ล็อครีออฟ
export const REROLL_BIA_PER_TIER = 5_000;
/** ระดับค่า: น้ำหนักสุ่ม (รวม 100) · ชื่อ/เปอร์เซ็นต์ที่ผู้เล่นเห็น (ตามแพ็ก) */
// 2026-11-03 ผู้ใช้เลือก "ค": เดิม 70/25/5/0.2 ช่วง 1..ตัน → รีแล้วได้ต่ำกว่าของดรอปเกือบทุกครั้ง (ผู้เล่นร้องเรียน) · ใหม่ 30/40/25/5 + พื้นครึ่งตัน (REROLL_FLOOR)
export const REROLL_TIERS: readonly { name: string; weight: number; pct: string }[] = [
  { name: "ธรรมดา", weight: 30, pct: "30%" }, { name: "ดี", weight: 40, pct: "40%" }, { name: "ดีมาก", weight: 25, pct: "25%" }, { name: "สูงสุด", weight: 5, pct: "5%" },
];

const isBossItem = (item: string): boolean => BOSS_DROP_DEFS.some((d) => d.item === item);
/** ขั้นที่ใช้สุ่มออฟตอนดรอป: ชิ้นที่มีขั้น (T1–T26) = rollTierOf · เครื่องประดับไม่มีขั้น = ตามเลเวลของชิ้น (shared/gearDrops.ts accTier) */
export const offTierOf = (item: string): number => offTierFrom(EQUIP[item]?.rollTier != null || /^T\d+$/.test(EQUIP[item]?.tier ?? "") ? rollTierOf(item) : null, CATALOG.find((e) => e.id === item)?.level);
/** ค่าตันของแถวชนิด k บนชิ้นนี้ (อาวุธบอสใช้ขั้น/คุณภาพของออฟบอส) */
export const lineCap = (item: string, q: number | null | undefined, k: RollKind): number => { const cg = CHALAWAN_BY_ITEM.get(item), pa = PUROI_AMULET_BY_ITEM.get(item); return cg ? chalawanRowCap(cg.color, k) : pa ? puroiRowCap(pa, k) : lineCapOf(k, offKindOf(item), offTierOf(item), q, isBossItem(item)); };
/** สุ่มค่า 1 แถว: สุ่มระดับตามน้ำหนัก → สุ่มค่าในช่วงของระดับ (ระดับว่าง = ใช้ระดับต่ำกว่าที่มี · ไม่มีเลย = สูงกว่า) */
export function rollValue(cap: number, rng: () => number = Math.random): number {
  let r = rng() * 100, t = 0;
  for (; t < REROLL_TIERS.length - 1; t++) { r -= REROLL_TIERS[t].weight; if (r < 0) break; }
  const rs = tierRanges(cap);
  let pick = rs[t];
  for (let i = t; !pick && i >= 0; i--) pick = rs[i];
  for (let i = t; !pick && i < rs.length; i++) pick = rs[i];
  const [lo, hi] = pick ?? [cap, cap];
  return lo + Math.floor(rng() * (hi - lo + 1));
}
/** สุ่มชนิดใหม่ 1 แถว (ไม่ซ้ำชนิดใน avoid) */
function pickKind(item: string, avoid: ReadonlySet<RollKind>, rng: () => number): RollKind | null {
  const pool = (CHALAWAN_BY_ITEM.has(item) ? CHALAWAN_ROW_KINDS.map((k) => ({ k, weight: 1 })) : PUROI_AMULET_BY_ITEM.has(item) ? PUROI_ROW_KINDS.map((k) => ({ k, weight: 1 })) : poolOf(offKindOf(item))).filter((k) => !avoid.has(k.k));
  if (!pool.length) return null;
  let r = rng() * pool.reduce((a, b) => a + b.weight, 0), idx = 0;
  for (; idx < pool.length - 1; idx++) { r -= pool[idx].weight; if (r < 0) break; }
  return pool[idx].k;
}
const newLine = (item: string, q: number, avoid: ReadonlySet<RollKind>, rng: () => number): RollLine | null => {
  const k = pickKind(item, avoid, rng);
  return k ? { k, v: rollValue(lineCap(item, q, k), rng) } : null;
};

/** รีแถวนี้: แถว idx ได้ชนิด+ค่าใหม่ (ไม่ซ้ำแถวอื่น) แถวอื่นไม่เปลี่ยน */
export function rerollOneLine(item: string, roll: GearRoll, idx: number, rng: () => number = Math.random): GearRoll | null {
  if (!roll.x[idx]) return null;
  const nl = newLine(item, roll.q, new Set(roll.x.filter((_, i) => i !== idx).map((l) => l.k)), rng);
  if (!nl) return null;
  return { ...roll, x: roll.x.map((l, i) => (i === idx ? nl : l)) };
}
/** รีทั้งหมด: แถวที่ล็อคไม่เปลี่ยน (ชนิดและค่า) แถวอื่นสุ่มใหม่ ไม่ซ้ำชนิดกับแถวที่ล็อคและกันเอง · จำนวนแถวเท่าเดิม (ไม่ต่ำกว่าขั้นต่ำของคุณภาพ) */
export function rerollAllLines(item: string, roll: GearRoll, locks: readonly number[], rng: () => number = Math.random): GearRoll | null {
  if (!roll.x.length) return null;
  const minN = (EXTRA.quality.extraLines as number[][])[Math.max(0, Math.min(5, Math.floor(roll.q) || 0))]?.[0] ?? 1;
  const cg = CHALAWAN_BY_ITEM.get(item), pa = PUROI_AMULET_BY_ITEM.get(item);
  const n = cg ? cg.rows : pa ? pa.rows : Math.min(MAX_LINES, Math.max(roll.x.length, minN));   // ชุดเกล็ดเพชร/พระ: จำนวนแถวตามกติกาของชิ้น (ไม่เพิ่มแถว)
  const lock = new Set(locks), avoid = new Set<RollKind>(roll.x.filter((_, i) => lock.has(i)).map((l) => l.k));
  const x: RollLine[] = [];
  for (let i = 0; i < n; i++) {
    const old = roll.x[i];
    if (old && lock.has(i)) { x.push(old); continue; }
    const nl = newLine(item, roll.q, avoid, rng);
    if (!nl) break;
    avoid.add(nl.k); x.push(nl);
  }
  return { ...roll, x };
}

export const rerollCost = (item: string): number => offTierOf(item) * REROLL_BIA_PER_TIER;

export type RerollErrorCode = "DISABLED" | "BAD_REQUEST" | "NOT_FOUND" | "NO_OFF" | "BAD_LINE" | "NO_SCROLL" | "NO_LINE_SCROLL" | "NO_LOCK" | "BAD_LOCK" | "NO_MONEY" | "BUSY" | "SAVE_FAILED";
export const REROLL_ERROR_TEXT: Readonly<Record<RerollErrorCode, string>> = {
  DISABLED: "ระบบรีออฟยังไม่เปิด", BAD_REQUEST: "คำขอไม่ถูกต้อง", NOT_FOUND: "ไม่พบอุปกรณ์ในกระเป๋า", NO_OFF: "อุปกรณ์ชิ้นนี้ไม่มีออฟ",
  BAD_LINE: "ไม่พบแถวนี้", NO_SCROLL: "ยันต์รีออฟไม่พอ", NO_LINE_SCROLL: "ยันต์รีแถวไม่พอ", NO_LOCK: "ยันต์ล็อครีออฟไม่พอ",
  BAD_LOCK: "ต้องเหลือแถวที่สุ่มใหม่อย่างน้อย 1 แถว", NO_MONEY: "เบี้ยไม่พอ", BUSY: "กำลังทำรายการอยู่", SAVE_FAILED: "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง (ของไม่หาย)",
};
export interface RerollReq { mode: "line" | "all"; idx?: number; locks?: readonly number[] }
export type RerollPlan = { ok: true; cost: number; use: { item: string; n: number }[] } | { ok: false; code: RerollErrorCode };
/** ตรวจก่อนรี (ไม่สุ่ม) · ยันต์ล็อคใช้กับรีแถวนี้ไม่ได้ · ล็อคได้สูงสุด จำนวนแถว - 1 */
export function planReroll(item: string, roll: GearRoll | null | undefined, req: RerollReq, have: { money: number; count: (item: string) => number }): RerollPlan {
  if (!SMITH_REROLL_ENABLED) return { ok: false, code: "DISABLED" };
  if (!roll || !roll.x.length) return { ok: false, code: "NO_OFF" };
  const cost = rerollCost(item);
  if (req.mode === "line") {
    const i = req.idx;
    if (typeof i !== "number" || !Number.isInteger(i) || !roll.x[i]) return { ok: false, code: "BAD_LINE" };
    if (have.count(REROLL_LINE_ITEM) < 1) return { ok: false, code: "NO_LINE_SCROLL" };
    if (have.money < cost) return { ok: false, code: "NO_MONEY" };
    return { ok: true, cost, use: [{ item: REROLL_LINE_ITEM, n: 1 }] };
  }
  const locks = req.locks ?? [];
  if (!Array.isArray(locks) || locks.some((i) => typeof i !== "number" || !Number.isInteger(i) || !roll.x[i]) || new Set(locks).size !== locks.length) return { ok: false, code: "BAD_REQUEST" };
  if (locks.length > roll.x.length - 1) return { ok: false, code: "BAD_LOCK" };
  if (have.count(REROLL_ALL_ITEM) < 1) return { ok: false, code: "NO_SCROLL" };
  if (locks.length && have.count(REROLL_LOCK_ITEM) < locks.length) return { ok: false, code: "NO_LOCK" };
  if (have.money < cost) return { ok: false, code: "NO_MONEY" };
  return { ok: true, cost, use: [{ item: REROLL_ALL_ITEM, n: 1 }, ...(locks.length ? [{ item: REROLL_LOCK_ITEM, n: locks.length }] : [])] };
}
