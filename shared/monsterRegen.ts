// กติกาเลือดมอนฟื้น (ฟังก์ชันล้วน ไม่มี I/O · server เรียกใน tick · ค่าจาก monsterRegenConfig.ts)
import { BOSS_REGEN_TIME_MULT, REGEN_DELAY_MS, REGEN_FULL_MS } from "./monsterRegenConfig";

/** สถานะจับเวลาต่อมอน: hurtAt = เวลาที่ถูกทำดาเมจล่าสุด · hpBase = เลือดหลังโดนครั้งนั้น · hpSeen = เลือดที่เห็นรอบ tick ก่อน */
export interface RegenState { hurtAt: number; hpBase: number; hpSeen: number }

export const newRegenState = (hp: number, now: number): RegenState => ({ hurtAt: now, hpBase: hp, hpSeen: hp });

/** เวลาที่ใช้ฟื้นจากศูนย์จนเต็ม (ms) */
export const regenDurationMs = (boss: boolean): number => REGEN_FULL_MS * (boss ? BOSS_REGEN_TIME_MULT : 1);

/** เลือดที่ควรเป็น ณ เวลา now ถ้าไม่ถูกตีเพิ่ม (เพิ่มด้วยอัตราคงที่ maxHp ÷ ระยะฟื้น เริ่มหลังรอ REGEN_DELAY_MS จน maxHp) */
export function regenHpAt(s: RegenState, maxHp: number, now: number, boss: boolean): number {
  const t = now - s.hurtAt - REGEN_DELAY_MS;
  if (t <= 0) return s.hpBase;
  return Math.min(maxHp, s.hpBase + Math.ceil((maxHp * t) / regenDurationMs(boss)));
}

/**
 * ก้าวหนึ่ง tick: ตรวจว่าเลือดลดลงจากที่เห็น (= ถูกทำดาเมจไม่ว่าทางไหน: ตี สกิล ไหม้ พิษ) → จับเวลาใหม่
 * fighting = มอนกำลังไล่/ตีผู้เล่น → ไม่ฟื้น และจับเวลาใหม่ (เริ่มนับ 10 วินาทีหลังเลิกสู้)
 * คืนเลือดใหม่ (ผู้เรียกตั้ง m.hp) · แก้ s ในที่
 */
export function regenStep(s: RegenState, hp: number, maxHp: number, now: number, boss: boolean, fighting: boolean): number {
  if (hp < s.hpSeen || fighting) { s.hurtAt = now; s.hpBase = hp; }
  let out = hp;
  if (!fighting && hp < maxHp) out = Math.max(hp, regenHpAt(s, maxHp, now, boss));
  s.hpSeen = out;
  return out;
}
