// ระบบเรียกผี (อาชีพหมอผี · docs/shaman-class.md) — ค่าทั้งหมดอยู่ที่นี่ · server ตัดสินทุกอย่าง (MapRoom: summon*)
// ภาพ = id ใน MOBS ที่มี sheet (กุมารทอง/ผีพราย ภาพจริงจาก shaman_skills_pack · tools/import_summon_sprites.py · ผีอาฆาตยังยืมภาพมอน)

/** สวิตช์ระบบ: ปิด = ไม่มีผีในเกมเลย (คำสั่ง GM ก็ไม่ทำงาน) */
export const SUMMON_ENABLED = true;

export interface SummonDef {
  name: string;
  /** ภาพชั่วคราว: id มอนใน MOBS ที่ยืม sheet มาวาด (ได้ภาพจริงแล้วเปลี่ยนเป็นมอน/sheet ของผีเอง) */
  look: string;
  /** ดาเมจต่อครั้ง = % ของ MATK เจ้าของ (เวท ไม่พลาด ไม่คริ) */
  atkPct: number;
  /** เลือดผี = % ของเลือดสูงสุดเจ้าของ */
  hpPct: number;
  durationMs: number;
  attackMs: number;
  /** ระยะตี (ช่อง) */
  range: number;
  moveMs: number;
  /** จำนวนสูงสุดของชนิดนี้ต่อเจ้าของ (เกิน = ตัวที่เรียกนานสุดหายก่อน) */
  max: number;
}

export const SUMMONS: Readonly<Record<string, SummonDef>> = {
  kumarn: { name: "กุมารทอง", look: "summon_kuman", atkPct: 100, hpPct: 50, durationMs: 30_000, attackMs: 1500, range: 1, moveMs: 300, max: 1 },   // เดินเร็วขึ้น 360 → 300 ms/ช่อง (ผู้ใช้สั่ง 2026-10-29 "เร็วกว่านี้อีกนิด")
  phrai: { name: "ผีพราย", look: "summon_phrai", atkPct: 60, hpPct: 20, durationMs: 20_000, attackMs: 1500, range: 1, moveMs: 300, max: 3 },   // เดินเร็วขึ้น 360 → 300 ms/ช่อง (ผู้ใช้สั่ง 2026-10-29)
  arkhat: { name: "ผีอาฆาต", look: "fog_wraith", atkPct: 50, hpPct: 15, durationMs: 15_000, attackMs: 1500, range: 1, moveMs: 360, max: 5 },
};
export const isSummonKind = (v: unknown): v is string => typeof v === "string" && Object.prototype.hasOwnProperty.call(SUMMONS, v);

/** กุมารทองร่างล่ำ (บัฟพลังกุมารทอง shaman_v3_b1 · ผู้ใช้สั่ง 2026-10-29 "ต่อยครบสามครั้งปล่อยพลังคลื่นเต่า มอนที่โดนลำแสงโดนดาเมจ"):
 *  ต่อยครบ every ครั้ง → คลื่นพลังจากตัวกุมารไปทางเป้า ยาว len ช่อง กว้าง ±width ช่อง · มอนทุกตัวในแนวโดน mul × แรงหมัดกุมาร (เวท) · ตัวเลข mul/len ผมตั้งเอง ปรับได้ */
export const KUMAN_WAVE = { buff: "shaman_v3_b1", every: 3, len: 5, width: 1, mul: 2, chargeMs: 900, beamMs: 800 } as const;   // chargeMs = เบ่งพลังก่อนปล่อย (ดาเมจลงตอนปล่อย · ผู้ใช้สั่ง 2026-10-29) · beamMs = ลำแสงค้าง
/** ผีรวมทุกชนิดต่อเจ้าของไม่เกินนี้ */
export const SUMMON_TOTAL_MAX = 8;
/** มอนที่ไล่ตีเจ้าของอยู่ในระยะนี้จากผี (ช่อง) = หันมาตีผีแทน (ผีรับมอนแทนเจ้าของ) */
export const SUMMON_TAUNT_RANGE = 4;
/** ไม่มีเป้า: เดินตามให้ห่างเจ้าของไม่เกินนี้ (ช่อง) */
export const SUMMON_FOLLOW = 2;
/** ห่างเจ้าของเกินนี้ (ช่อง) = วาปไปข้างเจ้าของ · เป้าอยู่ไกลเจ้าของเกินนี้ = เลิกตี */
export const SUMMON_LEASH = 10;
/** หาเป้าเองรอบตัวเจ้าของ (มอนที่กำลังไล่เจ้าของ/ผี) ในระยะนี้ */
export const SUMMON_SEEK = 6;
/** ช่อง PK: ผีตีผู้เล่นที่เจ้าของเล็ง แรง × นี้ (สเปก 2026-10-27) แล้วผ่านสูตร PK เดิม (pkDamage) */
export const SUMMON_PK_MUL = 0.5;

/**
 * ข้อมูลสกิลที่ใช้กับระบบผี (ใส่ในไฟล์สกิลตอนผู้ใช้ส่งสกิลหมอผีมา · ระบบอ่านเองไม่ต้องแก้โค้ด)
 * - สกิล active ที่มี `summon: "<ชนิดใน SUMMONS>"` = สกิลเรียกผี (target "self" · ไม่ต้องมีเป้า) · effects ตามระดับ:
 *   summonCount = ตนต่อครั้ง (ไม่มี = 1) · summonAtkPct / summonHpPct = แทนค่าใน SUMMONS · durationSec = อยู่นาน (วิ)
 * - พาสซีฟ (เรียนแล้ว) และบัฟ (ที่ติดตัวอยู่) ใช้ effects เหล่านี้ได้ รวมกันทุกสกิล:
 */
export const SUMMON_BONUS_STATS = ["summonDmgPct", "summonHpUpPct", "summonDurSec", "summonAspdPct", "summonLeechPct", "summonMaxAdd"] as const;
export type SummonBonus = Record<(typeof SUMMON_BONUS_STATS)[number], number>;
//   summonDmgPct = ผีตีแรง +% · summonHpUpPct = เลือดผี +% · summonDurSec = อยู่นาน +วิ · summonAspdPct = ผีตีเร็ว +%
//   summonLeechPct = ผีตีโดน ฟื้นเลือดเจ้าของ % ของดาเมจ · summonMaxAdd = เรียกได้เพิ่มต่อชนิด +ตน
export const emptySummonBonus = (): SummonBonus => ({ summonDmgPct: 0, summonHpUpPct: 0, summonDurSec: 0, summonAspdPct: 0, summonLeechPct: 0, summonMaxAdd: 0 });
