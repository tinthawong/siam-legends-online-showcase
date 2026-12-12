// ระบบหลอม/เลื่อนขั้นอุปกรณ์ (สเปกผู้ใช้ 2026-10-17) — ตรรกะล้วน ไม่มี I/O · server ตัดสินจริง client ใช้แสดงผล
//   หลอม: อุปกรณ์สีเดียวกัน ขั้น T เดียวกัน 5 ชิ้น (ชิ้นไหนก็ได้) → หินสีถัดไปของขั้นนั้น 1 ก้อน (สำเร็จเสมอ)
//     ขาว → หินเขียว · เขียว → หินฟ้า · ฟ้า → หินม่วง · ม่วง → หินส้ม   (ส้ม/แดง หลอมไม่ได้)
//   เลื่อนขั้น: หิน 1 ก้อน (ขั้น T เดียวกับอุปกรณ์ · หินแดงใช้ได้ทุกขั้น) ล้ม = เสียหิน อุปกรณ์คงเดิม
//     ขาว→เขียว 100% · เขียว→ฟ้า 80% · ฟ้า→ม่วง 60% · ม่วง→ส้ม 40% · ส้ม→แดง 20%
//   สำเร็จ = เก็บค่าสุ่มเดิม + เพิ่มให้ครบจำนวนของสีใหม่ (gearRoll.upgradeRoll) · ระดับตีบวก/ธาตุคงเดิม
//   ชิ้นที่ไม่มีขั้น T (เครื่องประดับพิเศษ/อาวุธดรอปบอสดันเจี้ยน) หลอม/อัพไม่ได้
//   หลอมหิน (ผู้ใช้สั่ง 2026-10-19): หินสีเดียวกัน T เดียวกัน 5 ก้อน → หินสีถัดไป T เดียวกัน 1 ก้อน · เขียว → ฟ้า → ม่วง → ส้ม (ส้มหลอมต่อไม่ได้)
//     หินแดงมีชนิดเดียว ได้จากดันเจี้ยน/บอสโลกเท่านั้น · ใช้เลื่อนขั้น ส้ม→แดง ได้ทุก T
import { FORGE_TIER_MAX, ITEMS, RED_STONE, stoneId, type ForgeStoneColor } from "./items";
import { BOSS_DROP_DEFS } from "./bossDropItems";
import { EQUIP } from "./equipment";
import { isPuroiAmulet } from "./puroiAmulets";
import { isChalawanGear } from "./chalawanGear";
import { isTplus } from "./tplus";

export const FORGE_ENABLED = true;
/** หลอมอุปกรณ์ 5 ชิ้นเป็นหิน: ปิด (ผู้ใช้สั่ง 2026-10-21 "เอาระบบหลอมออก" · เลือกปิดเฉพาะหลอมของ) · เลื่อนขั้นส้ม→แดงและหลอมหินยังใช้ได้ */
export const SMELT_ENABLED = false;
/** หลอมหิน (หินสีเดียวกัน T เดียวกัน 5 ก้อน → สีถัดไป 1 ก้อน): ปิด (ผู้ใช้สั่ง 2026-10-22 "เอาระบบหลอมหินนี้ออก") · ซ่อนแท็บ + server ปฏิเสธ */
export const STONE_MERGE_ENABLED = false;
/** มอนทุกตัว (รวมบอส) ดรอปอุปกรณ์สีขาวเท่านั้น (shared/gearDrops.ts) · false = สุ่มคุณภาพแบบเดิม */
export const WHITE_ONLY_DROPS = false;   // ผู้ใช้สั่ง 2026-10-21: กรอบสีกลับมาดรอปจากมอนทุกตัว อัตราน้อยมาก (DROP_QUALITY_PCT) · เดิม true = ขาวเท่านั้น
/** อัตราดรอปกรอบสีต่ออุปกรณ์ 1 ชิ้นที่ดรอป (%) ทุกมอนรวมบอส · ที่เหลือเป็นสีขาว (ผู้ใช้สั่ง 2026-10-21) */
export const DROP_QUALITY_PCT: Readonly<Record<number, number>> = { 4: 0.5, 1: 0.1, 2: 0.01, 3: 0.002 };   // เขียว · ฟ้า · ม่วง · ส้ม
/** สุ่มสีของอุปกรณ์ที่ดรอป (ดัชนีคุณภาพ gearRoll) */
export function rollDropQuality(rng: () => number = Math.random): number {
  let r = rng() * 100;
  for (const q of [3, 2, 1, 4]) { r -= DROP_QUALITY_PCT[q]; if (r < 0) return q; }   // หายากก่อน
  return 0;
}
export const FORGE_INPUT = 5;
/** หินแดงดรอปจากบอสดันเจี้ยน (% ต่อผู้ได้แบ่งรางวัล) */
export const RED_STONE_DUNGEON_PCT = 10;

/** ดัชนีคุณภาพ (gearRoll): 0 ขาว · 4 เขียว · 1 ฟ้า · 2 ม่วง · 3 ส้ม · 5 แดง */
export const Q_WHITE = 0, Q_GREEN = 4, Q_BLUE = 1, Q_PURPLE = 2, Q_ORANGE = 3, Q_RED = 5;
/** มอนธรรมดา: โอกาสได้อุปกรณ์ต่อการฆ่า 1 ตัว แยกตามสี (%) — ผู้ใช้สั่ง 2026-10-21 "ขาว 2% เขียว 1% ฟ้า 0.5% ม่วง 0.1% ส้ม 0.01%" (ต่อการฆ่า · ทุกแมพเท่ากัน)
 *  สุ่มสีก่อน แล้วเลือกชิ้นจากของที่แมพนั้นดรอปได้ (ถ่วงตามโอกาสเดิมของแต่ละเทียร์/กลุ่ม) · บอสใช้ตารางบอสเดิม + DROP_QUALITY_PCT */
export const KILL_DROP_PCT: Readonly<Record<number, number>> = { [Q_WHITE]: 2, [Q_GREEN]: 1, [Q_BLUE]: 0.5, [Q_PURPLE]: 0.1, [Q_ORANGE]: 0.01 };
/** สุ่มว่าการฆ่านี้ได้อุปกรณ์สีอะไร (null = ไม่ได้) · mult = ตัวคูณดรอป (กิจกรรม/บัตร/ช่อง PK) */
export function rollKillQuality(rng: () => number = Math.random, mult = 1): number | null {
  let r = rng() * 100;
  for (const q of [Q_ORANGE, Q_PURPLE, Q_BLUE, Q_GREEN, Q_WHITE]) { r -= KILL_DROP_PCT[q] * mult; if (r < 0) return q; }
  return null;
}
/** เลื่อนขั้นจากคุณภาพ q → ไปคุณภาพไหน ใช้หินสีอะไร โอกาสสำเร็จ (%) */
// ผู้ใช้สั่ง 2026-10-21: เลื่อนขั้นได้แค่ ส้ม → แดง (ขั้นอื่นปิด · สีได้จากดรอปเท่านั้น) · เดิม ขาว→เขียว 100 · เขียว→ฟ้า 80 · ฟ้า→ม่วง 60 · ม่วง→ส้ม 40
export const UPGRADE_STEP: Readonly<Record<number, { to: number; stone: ForgeStoneColor; rate: number }>> = {
  [Q_ORANGE]: { to: Q_RED, stone: "red", rate: 20 },
};
/** ค่าเบี้ยต่อการเลื่อนขั้น 1 ครั้ง (จ่ายทั้งสำเร็จและล้ม · ผู้ใช้สั่ง 2026-10-31 "เลื่อนขั้นสี ให้ หินแดง กับ เงินเบี้ย (1 M) และโอกาส 20%") */
export const UPGRADE_MONEY = 200_000;   // แพ็ก blacksmith v2 (ผู้ใช้เลือก 2026-11-01 · เดิม 1,000,000)
/** หลอมของคุณภาพ q 5 ชิ้น → หินสีอะไร (null = หลอมไม่ได้) */
export const SMELT_STONE: Readonly<Record<number, ForgeStoneColor>> = { [Q_WHITE]: "green", [Q_GREEN]: "blue", [Q_BLUE]: "purple", [Q_PURPLE]: "orange" };
export const COLOR_NAME: Readonly<Record<ForgeStoneColor, string>> = { green: "เขียว", blue: "ฟ้า", purple: "ม่วง", orange: "ส้ม", red: "แดง" };
export const Q_COLOR_NAME: Readonly<Record<number, string>> = { [Q_WHITE]: "ขาว", [Q_GREEN]: "เขียว", [Q_BLUE]: "ฟ้า", [Q_PURPLE]: "ม่วง", [Q_ORANGE]: "ส้ม", [Q_RED]: "แดง" };

const BOSS_IDS = new Set(BOSS_DROP_DEFS.map((d) => d.item));
/** ขั้น T ของอุปกรณ์ (0 = ไม่มีขั้น/หลอมไม่ได้) */
export function forgeTier(item: string): number {
  if (BOSS_IDS.has(item) || ITEMS[item]?.kind !== "equip") return 0;
  const t = EQUIP[item]?.tier;
  return t && /^T(\d+)$/.test(t) ? Number(t.slice(1)) : 0;
}
/** หินที่ใช้อัพชิ้นนี้ (null = อัพไม่ได้: ไม่มีขั้น/สีสูงสุดแล้ว) */
export function upgradeStone(item: string, q: number): { id: string; to: number; rate: number; color: ForgeStoneColor } | null {
  const t = forgeTier(item), st = UPGRADE_STEP[q];
  if (!t || !st || isPuroiAmulet(item) || isChalawanGear(item) || isTplus(item)) return null;   // + T+: สีตายตัวตามเทียร์   // ของดันเจี้ยน: คุณภาพตายตัวตามระดับดัน เลื่อนขั้นสีไม่ได้ (เดิมพระระดับยากอัพเป็นแดงได้ · พบ 2026-11-15)
  return { id: stoneId(st.stone, t), to: st.to, rate: st.rate, color: st.stone };   // ส้ม→แดง = หินแดง (ใช้ได้ทุก T)   // alt = หินแดงแบบเดิม ใช้แทนได้
}
/** หินที่จะใช้จริง: หินของขั้นนั้นก่อน · ไม่มี = หินสำรอง (หินแดงแบบเดิม) · null = ไม่มีหิน */
export function pickUpgradeStone(up: { id: string }, count: (id: string) => number): string | null {
  return count(up.id) > 0 ? up.id : null;
}

/** หลอมหิน: สีต้นทาง → สีปลายทาง (ส้ม/แดง หลอมต่อไม่ได้) */
export const STONE_MERGE: Readonly<Partial<Record<ForgeStoneColor, ForgeStoneColor>>> = { green: "blue", blue: "purple", purple: "orange" };
export const STONE_COLORS_ALL: readonly ForgeStoneColor[] = ["green", "blue", "purple", "orange"];   // มีขั้น T (หินแดงชนิดเดียว แสดงแยก)
/** รหัสหิน → สี + ขั้น (ไม่ใช่หินมีขั้น = null) */
export function parseStone(id: string): { color: ForgeStoneColor; tier: number } | null {
  const m = /^stone_(green|blue|purple|orange)_t(\d+)$/.exec(id);
  const t = m ? Number(m[2]) : 0;
  return m && t >= 1 && t <= FORGE_TIER_MAX ? { color: m[1] as ForgeStoneColor, tier: t } : null;
}
export type StoneMergeError = "NOT_STONE" | "TOP_STONE" | "NO_STONE";
/** ตรวจหลอมหิน: ต้นทาง FORGE_INPUT ก้อน → ปลายทาง 1 ก้อน (T เดียวกัน) */
export function planStoneMerge(stone: string, have: number): { ok: true; from: string; to: string; color: ForgeStoneColor; tier: number } | { ok: false; code: StoneMergeError } {
  const s = parseStone(stone);
  if (!s) return { ok: false, code: "NOT_STONE" };
  const to = STONE_MERGE[s.color];
  if (!to) return { ok: false, code: "TOP_STONE" };
  if (have < FORGE_INPUT) return { ok: false, code: "NO_STONE" };
  return { ok: true, from: stone, to: stoneId(to, s.tier), color: to, tier: s.tier };
}

export interface ForgePiece { id: string; item: string; q: number; equipped: boolean }
export type SmeltError = "COUNT" | "DUP" | "EQUIPPED" | "NOT_GEAR" | "MIXED_Q" | "MIXED_T" | "TOP_Q";
/** ตรวจหลอม: ต้อง 5 ชิ้นไม่ซ้ำ อยู่ในกระเป๋า สีเดียวกัน ขั้น T เดียวกัน · ผล = หินที่ได้ */
export function planSmelt(pieces: ForgePiece[]): { ok: true; stone: string; color: ForgeStoneColor; tier: number } | { ok: false; code: SmeltError } {
  if (pieces.length !== FORGE_INPUT) return { ok: false, code: "COUNT" };
  if (new Set(pieces.map((p) => p.id)).size !== pieces.length) return { ok: false, code: "DUP" };
  if (pieces.some((p) => p.equipped)) return { ok: false, code: "EQUIPPED" };
  const tiers = pieces.map((p) => forgeTier(p.item));
  if (tiers.some((t) => !t)) return { ok: false, code: "NOT_GEAR" };
  if (pieces.some((p) => isPuroiAmulet(p.item) || isChalawanGear(p.item) || isTplus(p.item))) return { ok: false, code: "NOT_GEAR" };   // + T+   // ของดันเจี้ยนหลอมเป็นหินไม่ได้ (เดิมพระ 5 องค์ = หินขั้นสูงที่ขายตลาดได้ · พบ 2026-11-15)
  if (new Set(pieces.map((p) => p.q)).size !== 1) return { ok: false, code: "MIXED_Q" };
  if (new Set(tiers).size !== 1) return { ok: false, code: "MIXED_T" };
  const color = SMELT_STONE[pieces[0].q];
  if (!color) return { ok: false, code: "TOP_Q" };
  return { ok: true, stone: stoneId(color, tiers[0]), color, tier: tiers[0] };
}
export const SMELT_ERROR_TEXT: Readonly<Record<SmeltError | StoneMergeError | "STONE_FULL" | "NO_STONE" | "NO_MONEY" | "CANT_UP" | "BUSY" | "SAVE_FAILED" | "DISABLED" | "LOCKED", string>> = {
  LOCKED: "มีชิ้นที่ล็อกอยู่ หลอมไม่ได้ ปลดล็อกในกระเป๋าก่อน",
  NOT_STONE: "หินชนิดนี้หลอมไม่ได้", TOP_STONE: "หินส้มและหินแดงหลอมต่อไม่ได้",
  COUNT: `ต้องเลือก ${FORGE_INPUT} ชิ้น`, DUP: "เลือกชิ้นซ้ำ", EQUIPPED: "ชิ้นที่สวมอยู่หลอมไม่ได้ ถอดก่อน", NOT_GEAR: "ชิ้นนี้หลอมไม่ได้ (ไม่มีขั้น T)",
  MIXED_Q: "ต้องเป็นสีเดียวกันทั้ง 5 ชิ้น", MIXED_T: "ต้องเป็นขั้น T เดียวกันทั้ง 5 ชิ้น", TOP_Q: "สีส้มและสีแดงหลอมไม่ได้",
  STONE_FULL: "หินชนิดนี้เต็มแล้ว (สูงสุด 100 ก้อน)", NO_STONE: "หินไม่พอ", NO_MONEY: "เบี้ยไม่พอ (เลื่อนขั้นใช้ 1,000,000 เบี้ย)", CANT_UP: "ชิ้นนี้เลื่อนขั้นไม่ได้", BUSY: "กำลังทำรายการอยู่", SAVE_FAILED: "บันทึกไม่สำเร็จ ลองใหม่ (ของไม่หาย)", DISABLED: "ระบบหลอมยังไม่เปิด",
};
export type ForgeErrorCode = keyof typeof SMELT_ERROR_TEXT;
export { RED_STONE };
