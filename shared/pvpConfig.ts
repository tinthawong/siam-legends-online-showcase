// PVP แบบดวล 1 ต่อ 1 (ยินยอมทั้งคู่) · เขียนเสร็จ สวิตช์ปิดจนเจ้าของเกมสั่งเปิด · กติกาเริ่มต้นด้านล่างผู้ใช้ยังไม่ได้กำหนด ปรับได้ที่ไฟล์นี้
// หลักการ: ไม่แตะระบบต่อสู้กับมอน — ดวลใช้ "เลือดดวล" แยกจากเลือดจริง (เริ่มเท่า MAX HP) ตีกายภาพด้วยสูตร physicalAttack ตัวเดียวกับเกม
// ไม่เสีย EXP/ของ/เลือดจริง ทั้งผู้ชนะและผู้แพ้ · ยังไม่รองรับสกิลในดวล (ตีปกติเท่านั้น) · คะแนนอันดับ (Elo) เก็บใน pvp_stats (migrations_pending/0032_pvp_stats.sql)
export const PVP_ENABLED = false;
export const PVP_MIN_LEVEL = 10;
/** ระยะ (ช่อง) ที่ท้าได้ · ห่างเกินนี้ระหว่างดวล = เสมอ */
export const DUEL_CHALLENGE_RANGE = 8;
export const DUEL_LEAVE_RANGE = 20;
export const DUEL_INVITE_TTL_MS = 30_000;
export const DUEL_COUNTDOWN_MS = 5_000;
export const DUEL_MAX_MS = 3 * 60_000;
/** ระยะตี (ช่อง): อาชีพยิงไกลตีได้ไกลกว่า */
export const DUEL_MELEE_RANGE = 2.2;
export const DUEL_RANGED_RANGE = 7;
/** ท้าได้กี่ครั้งต่อช่วง */
export const DUEL_RATE = { max: 10, windowMs: 10_000 };
/** อันดับ Elo */
export const ELO_START = 1000;
export const ELO_K = 24;
export const DUEL_RANK_TOP_N = 20;

export const DUEL_ERRORS = {
  DISABLED: "ระบบดวลยังไม่เปิด", BAD_REQUEST: "คำขอไม่ถูกต้อง", NOT_FOUND: "ไม่พบผู้เล่นคนนี้ในแมพ", SELF: "ดวลกับตัวเองไม่ได้",
  LEVEL: `ต้องเลเวล ${PVP_MIN_LEVEL} ขึ้นไปทั้งสองฝ่าย`, TOO_FAR: "อยู่ไกลกันเกินไป", BUSY_ME: "คุณกำลังดวลอยู่", BUSY_THEM: "อีกฝ่ายกำลังดวลอยู่",
  NO_DUEL: "ไม่มีการดวล", NOT_STARTED: "ยังไม่เริ่ม รอนับถอยหลัง", OUT_OF_RANGE: "อยู่ไกลเกินระยะตี", COOLDOWN: "ตียังไม่ทัน",
  RATE_LIMITED: "ทำเร็วเกินไป รอสักครู่", DEAD: "ทำไม่ได้ตอนสลบ",
} as const;
export type DuelErrorCode = keyof typeof DUEL_ERRORS;
export type DuelEndReason = "ko" | "timeout" | "forfeit" | "declined" | "expired" | "left" | "far" | "dead";
export type DuelResult = "win" | "lose" | "draw";

/** ปรับคะแนน Elo: คืนคะแนนใหม่ของผู้ชนะ/ผู้แพ้ (เสมอ = ผลต่างตามคะแนนคาดหวัง) */
export function eloUpdate(ra: number, rb: number, scoreA: 0 | 0.5 | 1, k = ELO_K): { a: number; b: number } {
  const ea = 1 / (1 + 10 ** ((rb - ra) / 400));
  const da = Math.round(k * (scoreA - ea));
  return { a: ra + da, b: rb - da };
}
