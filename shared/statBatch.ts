// แจกแต้มค่าพลังเป็นชุดเดียว (stat_batch) · ตรวจแบบ "ทำทั้งหมดหรือไม่ทำเลย" ใช้ร่วมกัน server (ตัดสินจริง) / client (พรีวิวราคา)
// ราคาและเพดานใช้ statCostN / STAT_MAX เดิมของ shared/game.ts ไม่มีสูตรใหม่
import { STAT_KEYS, STAT_MAX, statCostN, type StatKey, type Stats } from "./game";

export type StatBatchKey = "STR" | "AGI" | "VIT" | "INT" | "DEX" | "LUK";
export type StatBatchAdd = Partial<Record<StatBatchKey, number>>;
export type StatErrorCode = "NOT_ENOUGH_POINTS" | "STAT_CAP" | "BAD_REQUEST" | "RATE_LIMITED";

/** จำกัดการส่งซ้ำ: ไม่เกิน RATE_MAX ครั้งต่อ RATE_MS ต่อผู้เล่น */
export const STAT_BATCH_RATE = { max: 5, ms: 10_000 } as const;
/** จำนวนรหัสคำขอที่จำไว้ต่อผู้เล่น (กันส่งซ้ำ) */
export const STAT_BATCH_MEMORY = 20;
export const STAT_ERROR_TH: Record<StatErrorCode, string> = {
  NOT_ENOUGH_POINTS: "แต้มไม่พอ", STAT_CAP: "ค่าพลังถึงเพดานแล้ว", BAD_REQUEST: "คำขอไม่ถูกต้อง ลองใหม่อีกครั้ง", RATE_LIMITED: "กดเร็วเกินไป รอสักครู่แล้วลองใหม่",
};

export type StatBatchPlan = { ok: true; cost: number; next: Stats; add: Partial<Stats> } | { ok: false; code: StatErrorCode };

/** st = ค่าหลักปัจจุบัน (จาก server เท่านั้น) · points = แต้มว่าง · add = สิ่งที่ client ขอ (ไม่เชื่อรูปแบบใด ๆ) */
export function planStatBatch(st: Stats, points: number, add: unknown): StatBatchPlan {
  if (!add || typeof add !== "object" || Array.isArray(add)) return { ok: false, code: "BAD_REQUEST" };
  const entries = Object.entries(add as Record<string, unknown>);
  if (entries.length === 0 || entries.length > STAT_KEYS.length) return { ok: false, code: "BAD_REQUEST" };
  const want: Partial<Stats> = {};
  for (const [name, n] of entries) {
    const key = name.toLowerCase() as StatKey;
    if (name !== name.toUpperCase() || !STAT_KEYS.includes(key) || key in want) return { ok: false, code: "BAD_REQUEST" };
    if (typeof n !== "number" || !Number.isSafeInteger(n) || n < 1) return { ok: false, code: "BAD_REQUEST" };
    want[key] = n;
  }
  // เพดานก่อนคิดราคา (กัน n ใหญ่มาก)
  for (const k of STAT_KEYS) if (want[k] !== undefined && st[k] + want[k]! > STAT_MAX) return { ok: false, code: "STAT_CAP" };
  let cost = 0;
  const next = { ...st };
  for (const k of STAT_KEYS) { const n = want[k]; if (n) { cost += statCostN(st[k], n); next[k] += n; } }
  if (!(points >= cost)) return { ok: false, code: "NOT_ENOUGH_POINTS" };
  return { ok: true, cost, next, add: want };
}
