// กติกาสัตว์เลี้ยง (ฟังก์ชันล้วน ไม่มี I/O) — server ใช้ตัดสิน · client ใช้แสดงตัวอย่าง "ความอิ่ม x → y" ให้ตรงกัน
import {
  PET_FAVORITE, PET_HUNGER_DECAY_MS, PET_HUNGER_MAX, PET_HUNGRY_BELOW, PET_LEVEL_MAX, PET_RANGES, PET_RARITY_ALL, petNeed, petRarityOf,
  type PetFood,
} from "./petSystemConfig";

export interface PetState { kind: string; hunger: number; level: number; exp: number }

export const isHungry = (hunger: number): boolean => hunger < PET_HUNGRY_BELOW;
export const rangeUnlocked = (idx: number, level: number): boolean => !!PET_RANGES[idx] && level >= PET_RANGES[idx].minLevel;
/** รัศมีเก็บ (ช่อง) ตามระยะที่เลือก — ถ้าระยะนั้นยังไม่ปลดล็อก (เช่นเลเวลลดจากการแก้ข้อมูล) ถอยไประยะสูงสุดที่ใช้ได้ */
export const radiusOf = (idx: number, level: number): number => {
  let i = Math.max(0, Math.min(PET_RANGES.length - 1, Math.floor(idx) || 0));
  while (i > 0 && !rangeUnlocked(i, level)) i--;
  return PET_RANGES[i].radius;
};
/** ถูกกรองระดับหรือไม่: mask = บิตของแต่ละระดับ (bit i = เก็บระดับ PET_RARITIES[i]) */
export const rarityAllowed = (mask: number, q: number | undefined | null): boolean => ((mask & PET_RARITY_ALL) >> petRarityOf(q) & 1) === 1;
/** สัตว์เก็บของให้ได้ไหม (เปิดเก็บ + ไม่หิว) */
export const canPick = (autoPick: boolean, hunger: number): boolean => autoPick && !isHungry(hunger);

/** ความอิ่มลดตามเวลา (ms ที่สัตว์ออกมา + ผู้เล่นออนไลน์): คืนค่าใหม่ + เวลาเศษที่ยังไม่ครบหน่วย (ส่งกลับเข้ารอบถัดไป) */
export function decayHunger(hunger: number, elapsedMs: number): { hunger: number; restMs: number } {
  const steps = Math.floor(Math.max(0, elapsedMs) / PET_HUNGER_DECAY_MS);
  return { hunger: Math.max(0, hunger - steps), restMs: Math.max(0, elapsedMs) - steps * PET_HUNGER_DECAY_MS };
}

export interface FeedResult { qty: number; hunger: number; gain: number; level: number; exp: number; expGain: number; levelUps: number; fav: boolean }
/** จำนวนชิ้นสูงสุดที่ให้แล้วยังไม่เกินอิ่มเต็ม (ปัดขึ้น 1 ชิ้นสุดท้ายให้เต็มพอดี · ขั้นต่ำ 1) */
export const maxUseful = (hunger: number, food: PetFood): number => Math.max(1, Math.ceil((PET_HUNGER_MAX - hunger) / food.hunger));
/** ให้อาหาร qty ชิ้น: อิ่มเพิ่มได้ไม่เกินเต็ม · ความสนิทได้เต็มต่อชิ้น (ของโปรด ×2) · เลเวลอัปต่อเนื่องได้ · เลเวลสูงสุดแล้ว EXP ไม่สะสมเกินเพดานถัดไป */
export function applyFeed(pet: PetState, food: PetFood, qty: number): FeedResult {
  const n = Math.max(1, Math.floor(qty));
  const fav = PET_FAVORITE[pet.kind] === food.id;
  const hunger = Math.min(PET_HUNGER_MAX, pet.hunger + food.hunger * n);
  const expGain = food.exp * n * (fav ? 2 : 1);
  let level = pet.level, exp = pet.exp + expGain, levelUps = 0;
  while (level < PET_LEVEL_MAX && exp >= petNeed(level)) { exp -= petNeed(level); level++; levelUps++; }
  if (level >= PET_LEVEL_MAX) exp = Math.min(exp, petNeed(level) - 1);   // เต็มเลเวลแล้ว: แถบ EXP ค้างที่ใกล้เต็ม ไม่ล้น
  return { qty: n, hunger, gain: hunger - pet.hunger, level, exp, expGain, levelUps, fav };
}
