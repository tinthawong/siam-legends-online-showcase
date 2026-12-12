// ล็อกไอเทม (ผู้ใช้สั่ง 2026-10-19: "ล็อกไปเลย" ขายไม่ได้ ทิ้งไม่ได้ หลอมไม่ได้) — server ตัดสิน · เก็บใน QuestLog.locks (คอลัมน์ quests เดิม ไม่ต้อง migration)
// อุปกรณ์ล็อกรายชิ้น (i:<id ชิ้น>) · ของกองซ้อน (ยา/วัตถุดิบ) ล็อกทั้งชนิด (s:<item>)
export const LOCK_MAX = 600;
const KEY_RE = /^[is]:[A-Za-z0-9_\-:.]{1,80}$/;

export const lockKey = (item: string, instId?: string | null): string => (instId ? `i:${instId}` : `s:${item}`);

/** อ่านรายการล็อกจาก D1/ข้อความ (กรองรูปแบบแปลก ซ้ำ เกินจำนวน) · ไม่มี = undefined */
export function parseLocks(v: unknown): string[] | undefined {
  if (!Array.isArray(v)) return undefined;
  return [...new Set(v.filter((x): x is string => typeof x === "string" && KEY_RE.test(x)))].slice(0, LOCK_MAX);
}

export const isLockedIn = (locks: readonly string[] | undefined, item: string, instId?: string | null): boolean => !!locks?.includes(lockKey(item, instId));

export const LOCKED_TEXT = "ไอเทมนี้ล็อกอยู่ (ขาย/ทิ้ง/หลอมไม่ได้) ปลดล็อกในกระเป๋าก่อน";
