// ผลพิเศษตอนตีสำเร็จตามอาวุธ/อาชีพ (ผู้ใช้สั่ง 2026-10-11: "ตีสำเร็จแล้วยังไม่มีเพิ่มอะไร") — ตีธรรมดาที่โดนเท่านั้น (ตีพลาดไม่ติด) · server สุ่มและให้ผลเอง
// ตัวเลขทั้งหมดอยู่ที่นี่ที่เดียว (ผมตั้งค่าเริ่มต้นอ่อน ๆ ไว้ ปรับได้) · ปิดทั้งระบบ = WEAPON_PROC_ENABLED = false
import type { ClassId } from "./classConfig";

export const WEAPON_PROC_ENABLED = true;

export type ProcEffect =
  | { type: "stun"; ms: number }                          // มึน: เป้าขยับ/ตีไม่ได้ชั่วครู่ (บอส/มอนที่กันมึนได้ไม่ติด)
  | { type: "armor_break"; pct: number; ms: number }      // เกราะแตก: DEF เป้าลด pct จุด% ชั่วคราว
  | { type: "poison"; atkPct: number; ms: number }        // แผลเลือด: ดาเมจต่อวินาที = atkPct% ของ ATK ผู้ตี (ไม่คริ ไม่หัก DEF)
  | { type: "sp"; pct: number };                          // ดูดมานา: คืน SP pct% ของ SP สูงสุดให้ผู้ตี

export interface WeaponProc {
  id: string;
  name: string;      // ข้อความลอยเหนือเป้าหมาย
  chance: number;    // โอกาสต่อการตีที่โดน (0–1)
  color: number;     // สีเอฟเฟกต์ฝั่ง client
  effect: ProcEffect;
}

export const CLASS_PROCS: Partial<Record<ClassId, WeaponProc>> = {   // หมอผียังไม่มีผลพิเศษ (ผู้ใช้ยังไม่กำหนด)
  muay: { id: "quake", name: "หมัดสะเทือน!", chance: 0.08, color: 0xffa040, effect: { type: "stun", ms: 800 } },
  gun: { id: "pierce", name: "เจาะเกราะ!", chance: 0.1, color: 0x8ad8ff, effect: { type: "armor_break", pct: 15, ms: 5000 } },
  mage: { id: "siphon", name: "ดูดมานา", chance: 0.1, color: 0x9a7bff, effect: { type: "sp", pct: 3 } },
  twinblade: { id: "bleed", name: "แผลเลือด!", chance: 0.12, color: 0xff4a6a, effect: { type: "poison", atkPct: 12, ms: 5000 } },
};

/** ผลพิเศษของอาชีพนี้ (ไม่มีอาชีพ/ปิดระบบ = null) */
export const procOf = (cls: string | null | undefined): WeaponProc | null =>
  WEAPON_PROC_ENABLED && cls && Object.prototype.hasOwnProperty.call(CLASS_PROCS, cls) ? CLASS_PROCS[cls as ClassId] ?? null : null;

/** สุ่มว่าตีนี้ติดผลพิเศษไหม (ฟังก์ชันล้วน: rand คือเลข 0–1 ที่ผู้เรียกสุ่มมา) */
export const rollProc = (cls: string | null | undefined, rand: number): WeaponProc | null => {
  const p = procOf(cls);
  return p && rand < p.chance ? p : null;
};
