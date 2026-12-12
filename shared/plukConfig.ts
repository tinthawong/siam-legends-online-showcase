// ปลุกเสกอุปกรณ์ (แพ็ก blacksmith_pack ชุดใหม่ · ผู้ใช้สั่ง 2026-11-09 "เอาลงเลย ระบบใหม่")
// - ขั้น 0–5 แยกจากค่าตีบวก · ใช้หินปลุกเสก 1 ก้อน + เบี้ยต่อครั้ง · พลาด = ขั้นไม่ลด ของไม่แตก เสียหินและเบี้ย
// - สะสมโชค: พลาดแต่ละครั้ง +5% ให้ครั้งถัดไป (ต่อชิ้น) · สำเร็จแล้วรีเซ็ต
// - ผล: ค่าพื้นฐานทั้งชิ้น (ATK/MATK/DEF/MDEF/MAX HP/SP/FLEE ที่คูณด้วยตัวคูณคุณภาพอยู่แล้ว) +X%
// - หินปลุกเสก: หลอมหินแดง 10 ก้อน + 20,000 เบี้ย = 1 ก้อน สำเร็จ 100% · พรศักดิ์สิทธิ์ 5% ได้เพิ่ม 1 ก้อน
//   ใช้หินแดงผูกตัวละครก่อน · หลอมที่ใช้หินผูกตัว (ทั้งหมดหรือบางส่วน) ได้หินปลุกเสกผูกตัว
// - เก็บขั้น/แต้มโชคใน roll ของชิ้น (p, pl) จึงติดไปกับชิ้นทุกที่ (คลัง ตลาด เทรด เมล) โดยไม่ต้องแก้ตาราง
// ฟังก์ชันล้วน ไม่มี I/O · server ตัดสิน/สุ่ม · client ใช้แสดงผล
export const PLUK_ENABLED = true;
export const PLUK_ITEM = "pluk_stone";
export const PLUK_MAX = 5;
/** ตารางขั้น: index = ขั้นที่จะได้ − 1 · rate = โอกาสสำเร็จ % · cost = เบี้ยต่อครั้ง · pct = ค่าพื้นฐานทั้งชิ้น +% ของขั้นนั้น (รวม ไม่ใช่ทบ) */
export const PLUK_LEVELS: readonly { rate: number; cost: number; pct: number }[] = [
  { rate: 100, cost: 50_000, pct: 2 },
  { rate: 80, cost: 100_000, pct: 4 },
  { rate: 60, cost: 200_000, pct: 7 },
  { rate: 40, cost: 400_000, pct: 10 },
  { rate: 20, cost: 800_000, pct: 15 },
];
/** พลาดแล้วโอกาสครั้งถัดไป +% (ต่อชิ้น · สำเร็จรีเซ็ต) */
export const PLUK_LUCK_PER_FAIL = 5;
/** หลอมหินปลุกเสก */
export const PLUK_CRAFT = { red: 10, money: 20_000, bonusPct: 5, maxPerReq: 500 } as const;
/** ย้ายตีบวกย้ายขั้นปลุกเสกไปด้วยไหม (แพ็ก: ยังไม่ตัดสิน · ค่าเริ่มต้น ไม่ย้าย) */
export const PLUK_MOVE_WITH_ENHANCE = false;

const clampLv = (lv: unknown): number => (typeof lv === "number" && Number.isInteger(lv) ? Math.max(0, Math.min(PLUK_MAX, lv)) : 0);
/** ค่าพื้นฐานทั้งชิ้น +% ของขั้นนี้ (0 = ยังไม่ปลุกเสก) */
export const plukPct = (lv: unknown): number => { const l = clampLv(lv); return l > 0 ? PLUK_LEVELS[l - 1].pct : 0; };
/** โอกาสสำเร็จ % จากขั้นปัจจุบันไปขั้นถัดไป รวมแต้มโชค (ขั้นเต็ม = 0) */
export const plukRate = (lv: unknown, fails: unknown): number => {
  const l = clampLv(lv);
  if (l >= PLUK_MAX) return 0;
  const f = typeof fails === "number" && fails > 0 ? Math.floor(fails) : 0;
  return Math.min(100, PLUK_LEVELS[l].rate + f * PLUK_LUCK_PER_FAIL);
};
/** เบี้ยต่อครั้งจากขั้นปัจจุบัน (ขั้นเต็ม = 0) */
export const plukCost = (lv: unknown): number => { const l = clampLv(lv); return l >= PLUK_MAX ? 0 : PLUK_LEVELS[l].cost; };

/** ช่องที่ปลุกเสกได้: อาวุธ (แพ็ก blacksmith_pack 2 · 2026-11-09) + ชุด หมวก ผ้าคลุม รองเท้า (ผู้ใช้สั่ง 2026-11-10 · +% เท่าอาวุธ คิดกับ DEF/MDEF ของชิ้น) + เครื่องประดับ (ผู้ใช้สั่ง 2026-11-12) */
export const PLUK_SLOTS: ReadonlySet<string> = new Set(["weapon", "armor", "head_top", "garment", "shoes", "accessory"]);
export const plukableSlot = (slot: string | undefined): boolean => !!slot && PLUK_SLOTS.has(slot);
/** ชิ้นที่ปลุกเสกไม่ได้แม้อยู่ในช่องที่ปลุกเสกได้: พระเครื่องตำหนักปู่ร้อยพระ (แพ็ก dungeon_puroi "ห้ามแสดงแถบปลุกเสกในของประดับ") */
export const plukableItem = (item: string | undefined, slot: string | undefined): boolean => plukableSlot(slot) && !(item ?? "").startsWith("amulet_pr_");
export type PlukErr = "DISABLED" | "BUSY" | "NO_ITEM" | "NOT_WEAPON" | "MAXED" | "NO_STONE" | "NO_MONEY" | "BAD_N" | "NO_RED" | "LISTED" | "SAVE_FAILED";
export const PLUK_ERR_TH: Record<PlukErr, string> = {
  DISABLED: "ระบบปลุกเสกยังไม่เปิด", BUSY: "กำลังทำรายการอยู่ รอสักครู่", NO_ITEM: "ไม่พบอุปกรณ์ชิ้นนี้", NOT_WEAPON: "ปลุกเสกได้เฉพาะอาวุธ ชุด หมวก ผ้าคลุม รองเท้า เครื่องประดับ", MAXED: "ปลุกเสกเต็มขั้นแล้ว",
  NO_STONE: "หินปลุกเสกไม่พอ", NO_MONEY: "เบี้ยไม่พอ", BAD_N: "จำนวนหลอมไม่ถูกต้อง", NO_RED: "หินแดงไม่พอ", LISTED: "อุปกรณ์ชิ้นนี้ลงขายอยู่", SAVE_FAILED: "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง",
};

/** จำนวนหลอมสูงสุดที่หินแดง (ปกติ + ผูกตัว) และเบี้ยพอ */
export const plukCraftMax = (redTotal: number, money: number): number =>
  Math.max(0, Math.min(PLUK_CRAFT.maxPerReq, Math.floor(Math.max(0, redTotal) / PLUK_CRAFT.red), Math.floor(Math.max(0, money) / PLUK_CRAFT.money)));

/**
 * แผนหลอม n ก้อน: ใช้หินแดงผูกตัวก่อน · ก้อนที่ใช้หินผูกตัว (ทั้งหมดหรือบางส่วน) ได้หินปลุกเสกผูกตัว
 * rng = ตัวสุ่ม 0..1 ต่อก้อน (พรศักดิ์สิทธิ์) · คืน null = ของไม่พอ
 */
export function planPlukCraft(n: number, redBound: number, redNormal: number, money: number, rng: () => number = Math.random):
  { n: number; useBound: number; useNormal: number; cost: number; outBound: number; outNormal: number; bonus: number } | null {
  if (!Number.isInteger(n) || n < 1 || n > PLUK_CRAFT.maxPerReq) return null;
  const need = n * PLUK_CRAFT.red, cost = n * PLUK_CRAFT.money;
  const b = Math.max(0, Math.floor(redBound)), u = Math.max(0, Math.floor(redNormal));
  if (b + u < need || money < cost) return null;
  const useBound = Math.min(b, need), useNormal = need - useBound;
  const boundCrafts = Math.ceil(useBound / PLUK_CRAFT.red);   // ก้อนที่มีหินผูกตัวปนอยู่ = ผูกตัว
  let outBound = 0, outNormal = 0, bonus = 0;
  for (let i = 0; i < n; i++) {
    const extra = rng() * 100 < PLUK_CRAFT.bonusPct ? 1 : 0;
    bonus += extra;
    if (i < boundCrafts) outBound += 1 + extra; else outNormal += 1 + extra;
  }
  return { n, useBound, useNormal, cost, outBound, outNormal, bonus };
}
