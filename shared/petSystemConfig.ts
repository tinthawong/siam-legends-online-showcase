// ระบบสัตว์เลี้ยงแบบเต็ม (ตามดีไซน์หน้าสัตว์เลี้ยง): มีได้หลายตัว · ความอิ่ม · ความสนิท · ให้อาหาร · ระยะเก็บ 3 ระดับ · กรองระดับของ
// สวิตช์ปิดไว้ (PET_SYSTEM_ENABLED=false) = เกมทำงานเหมือนเดิมทุกอย่าง (สัตว์ตัวเดียวแบบ shared/petConfig.ts) · เปิดแล้วต้องรัน migrations_pending/0034_pet_roster.sql ก่อน
// ตัวเลขทั้งหมดมาจากดีไซน์ (หน้า "สัตว์เลี้ยง") ยกเว้นที่ระบุ "สมมติ" — แก้ที่นี่ที่เดียว (client/server ใช้ไฟล์เดียวกัน)

export const PET_SYSTEM_ENABLED = true;

/** ช่องสัตว์: เริ่มต้น 4 ช่อง · ปลดล็อกเพิ่มได้ถึง 6 ช่อง (ช่องที่ 5–6 ที่ร้านทอง — ยังไม่ผูกกับร้าน) */
export const PET_SLOTS_BASE = 4;
export const PET_SLOTS_MAX = 6;

export const PET_HUNGER_MAX = 100;
/** ความอิ่มต่ำกว่านี้ = สัตว์หยุดเก็บของ */
export const PET_HUNGRY_BELOW = 20;
/** สมมติ: ความอิ่มลด 1 ทุก 3 นาที เฉพาะตัวที่ออกมาข้างนอกและผู้เล่นออนไลน์ (ตามดีไซน์: "ลดเฉพาะตอนออนไลน์") → เต็มถึงเกณฑ์หยุดเก็บ ≈ 4 ชม. */
export const PET_HUNGER_DECAY_MS = 180_000;

/** ความสนิท: เลเวลถัดไปต้องใช้ EXP = เลเวล × 100 (ตามดีไซน์) · เพดานเลเวลเป็นค่าสมมติ */
export const PET_LEVEL_MAX = 10;
export const petNeed = (level: number): number => Math.max(1, Math.floor(level)) * 100;

/** ระยะเก็บของ (ช่อง · วัดจากตัวผู้เล่น) · "กลาง" = 8 ช่อง ตรงกับค่าเดิมของเกม · "ไกล" ต้องสนิท Lv.6 (ตามดีไซน์) · ใกล้/ไกลเป็นค่าสมมติ */
export const PET_RANGES: readonly { name: string; radius: number; minLevel: number }[] = [
  { name: "ใกล้", radius: 4, minLevel: 1 },
  { name: "กลาง", radius: 8, minLevel: 1 },
  { name: "ไกล", radius: 12, minLevel: 6 },
];
export const PET_RANGE_DEFAULT = 1;

/** กรองระดับของที่เก็บ: 6 ระดับตามดีไซน์ · q = ดัชนีคุณภาพอุปกรณ์ในเกม (shared/gearRoll.ts: 0 ธรรมดา 1 ดี(ฟ้า) 2 ดีเยี่ยม(ม่วง) 3 ยอด(ส้ม) 4 เขียว) · แดงยังไม่มีในเกม (q = null) */
export const PET_RARITIES: readonly { name: string; color: string; q: number | null }[] = [
  { name: "ปกติ", color: "#9aa3b8", q: 0 },
  { name: "เขียว", color: "#3fae4a", q: 4 },
  { name: "ฟ้า", color: "#3b9be0", q: 1 },
  { name: "ม่วง", color: "#a45cf0", q: 2 },
  { name: "ส้ม", color: "#f08a1e", q: 3 },
  { name: "แดง", color: "#e0453a", q: null },
];
export const PET_RARITY_ALL = (1 << PET_RARITIES.length) - 1;   // 63 = เก็บทุกระดับ
/** ระดับของไอเท็มบนพื้น → ดัชนีใน PET_RARITIES (ของที่ไม่มีคุณภาพ เช่น วัตถุดิบ/ยา = ปกติ) */
export const petRarityOf = (q: number | undefined | null): number => {
  if (q === undefined || q === null) return 0;
  const i = PET_RARITIES.findIndex((r) => r.q === q);
  return i < 0 ? 0 : i;
};

/** อาหารสัตว์ (ตามดีไซน์) · hunger = ความอิ่มที่ได้ต่อชิ้น · exp = ความสนิทต่อชิ้น (ของโปรด ×2) · gold = ซื้อจากร้านทอง
 *  ยังไม่มีช่องทางได้อาหารในเกม (ดรอป/ร้าน) — ใช้ grantFood ใน server/src/petRoster.ts ตอนผูก */
export interface PetFood { id: string; name: string; hunger: number; exp: number; gold?: boolean }
export const PET_FOODS: readonly PetFood[] = [
  // ชื่อเปลี่ยนตามรูปที่ผู้ใช้ส่ง 2026-10-20 (id เดิม · ของในคลังผู้เล่นไม่หาย) · รูป sprites/items/<id>-{16,32,64}.png (tools/import_pet_food_icons.py)
  { id: "pf_banana", name: "มะม่วงสุก", hunger: 15, exp: 10 },
  { id: "pf_cane", name: "มะพร้าวอ่อน", hunger: 30, exp: 20 },
  { id: "pf_paddy", name: "ฟ่อนข้าว", hunger: 10, exp: 8 },
  { id: "pf_bone", name: "หมูปิ้ง", hunger: 25, exp: 18 },
  { id: "pf_fish", name: "ไข่ต้ม", hunger: 35, exp: 25 },
  { id: "pf_sticky", name: "ข้าวเหนียวห่อใบตอง", hunger: 20, exp: 15 },
  { id: "pf_special", name: "อาหารสัตว์สูตรพิเศษ", hunger: 60, exp: 50, gold: true },
  { id: "pf_honey", name: "แตงโมหวานฉ่ำ", hunger: 40, exp: 40, gold: true },
];
/** ราคาอาหารสัตว์ในร้านเบี้ย (หน้าเบี้ยในกระเป๋า) ต่อ 1 ชิ้น · ผู้ใช้สั่ง 2026-10-16 · ขายเฉพาะอาหารที่ไม่ใช่ของร้านทอง (gold ≠ true) */
export const PET_FOOD_BEI_PRICE = 1_000;   // ผู้ใช้สั่ง 2026-10-18 (เบี้ยหายากขึ้น · เดิม 10,000) · ค่าอ้างอิง (ราคาจริงต่อชนิดดู petFoodBeiPrice)
/** ราคาเบี้ยต่อชิ้นตามค่าสนิทที่ได้ (ผู้ใช้สั่ง 2026-10-20 "สมดุลกับค่าที่ได้"): 100 เบี้ย × สนิท/ชิ้น · เช่น ฟ่อนข้าว 8 → 800 · ไข่ต้ม 25 → 2,500 */
export const PET_FOOD_BEI_PER_EXP = 100;
export const petFoodBeiPrice = (f: PetFood): number => f.exp * PET_FOOD_BEI_PER_EXP;
/** รูปอาหาร (กระเป๋า/ร้าน/หน้าสัตว์เลี้ยง) */
export const petFoodIcon = (id: string, size: 16 | 32 | 64 = 64): string => `/sprites/items/${id}-${size}.png`;
export const petFoodBeiBuyable = (f: PetFood): boolean => !f.gold;
export const petFoodById = (id: unknown): PetFood | undefined => (typeof id === "string" ? PET_FOODS.find((f) => f.id === id) : undefined);
/** ของโปรดต่อชนิดสัตว์ (id ใน shared/data/pets.json) · ชนิดที่ไม่อยู่ในรายการ = ไม่มีของโปรด */
export const PET_FAVORITE: Record<string, string> = { pet_01: "pf_cane", pet_monkey: "pf_banana", pet_dog: "pf_bone", pet_chick: "pf_paddy" };
/** ให้อาหารครั้งละไม่เกิน (กันส่งตัวเลขใหญ่ผิดปกติ) */
export const PET_FEED_MAX_QTY = 100;

/** จำกัดอัตราคำสั่ง (ต่อผู้เล่น): ไม่เกิน N ครั้งใน 10 วิ */
export const PET_MSG_RATE = 12;

export const PET_NAME_MAX = 12;

export type PetErrorCode = "DISABLED" | "NOT_READY" | "RATE_LIMITED" | "BAD_REQUEST" | "NOT_FOUND" | "BAD_NAME" | "NOT_ENOUGH_FOOD" | "FULL_ALREADY" | "LOCKED_RANGE" | "SLOTS_FULL" | "ERROR";
export const PET_ERRORS: Record<PetErrorCode, string> = {
  DISABLED: "ระบบสัตว์เลี้ยงยังไม่เปิด",
  NOT_READY: "ระบบสัตว์เลี้ยงยังไม่พร้อม",
  RATE_LIMITED: "ทำเร็วเกินไป รอสักครู่",
  BAD_REQUEST: "คำขอไม่ถูกต้อง",
  NOT_FOUND: "ไม่พบสัตว์เลี้ยงตัวนี้",
  BAD_NAME: "ชื่อไม่ถูกต้อง (1–12 ตัวอักษร ไทย/อังกฤษ/ตัวเลข และต้องไม่มีคำหยาบ)",
  NOT_ENOUGH_FOOD: "อาหารไม่พอ",
  FULL_ALREADY: "อิ่มเต็มแล้ว ให้อาหารเพิ่มไม่ได้",
  LOCKED_RANGE: "ต้องสนิทถึงเลเวลที่กำหนดก่อนถึงจะใช้ระยะนี้",
  SLOTS_FULL: "ช่องสัตว์เลี้ยงเต็ม",
  ERROR: "เกิดข้อผิดพลาด",
};
