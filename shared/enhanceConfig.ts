// ระบบตีบวกอุปกรณ์ (ฟังก์ชันล้วน ใช้ร่วม server/client) ค่าทั้งหมดอยู่ที่ shared/data/enhance.json
// ไม่ import equipment.ts / items.ts (equipment.ts เรียกไฟล์นี้ ไม่ให้วนกัน) — ผู้เรียกส่ง "ช่องตามชีตอุปกรณ์" (EQUIP[item].slot) เข้ามาเอง
import { GEAR_RETIER_ENABLED, retierName } from "./gearTiers";
import { qRank } from "./gearRoll";
import DATA from "./data/enhance.json";
import STATS from "./data/equipment_stats.json";
import { EQUIP_WEARABLE_ENABLED } from "./equipmentConfig";
import { BOSS_DROP_DEFS } from "./bossDropItems";
import { isTplus } from "./tplus";

export const ENH = DATA;
/** จุดเซฟ (ผู้ใช้สั่ง 2026-10-23): ตีจากระดับนี้แล้วล้ม = ระดับคงเดิม (ไม่ลดต่ำกว่าจุดเซฟที่ถึงแล้ว · ล้มลดทีละ 1 จึงพอแค่ระดับนี้ไม่ลด) */
export const ENHANCE_SAFE_POINTS: readonly number[] = [];   // ผู้ใช้สั่ง 2026-10-25 เอาจุดเซฟออก (เดิม +10 / +15 / +20) · ตั้งแต่ failDropFrom ล้มแล้วลด 1 ทุกระดับ
/** ตีจาก +k แล้วล้ม ระดับลดไหม (ไม่นับยันต์กันลดระดับ) · ต่ำกว่า failDropFrom หรือเป็นจุดเซฟ = ไม่ลด */
export const failDrops = (k: number): boolean => k >= DATA.failDropFrom && !ENHANCE_SAFE_POINTS.includes(k);
export const ENHANCE_MAX = DATA.maxLevel;
/** เพดานตีบวกจริง (ผู้ใช้สั่ง 2026-10-31 "ตีบวกตันแค่ +20") · ENHANCE_MAX (+25) ยังใช้คิดโบนัสของเดิม +21–25 ที่ผู้เล่นมีอยู่ (ผู้ใช้สั่งคงไว้) */
export const ENHANCE_TOP = 20;
/** NPC ช่างตีบวก: คุยแล้วเปิดหน้าตีบวกทันที (server ส่ง enhance_open ตอนถึงตัว) แทนบทสนทนาเควส */
export const ENHANCE_NPC = "npc_smith";
/** ตีบวกต่อเนื่องได้อย่างน้อยกี่ ms ต่อครั้ง (server จำกัดอัตรา) */
export const ENHANCE_MIN_GAP_MS = 400;
/** จำนวนผลลัพธ์ที่ server จำไว้เทียบ reqId ซ้ำ */
export const ENHANCE_MEMORY = 50;

export type EnhanceErrorCode = "NOT_FOUND" | "MAX_LEVEL" | "NO_MONEY" | "NO_MATERIAL" | "NO_CHARM" | "BAD_REQUEST" | "RATE_LIMITED" | "BUSY" | "SAVE_FAILED";   // SAVE_FAILED = บันทึกลง D1 ไม่สำเร็จ ย้อนกลับแล้ว ของไม่เสีย (ลองใหม่ได้) · BUSY = กำลังทำรายการก่อนหน้าอยู่
export type EnhanceOutcome = "success" | "fail_keep" | "fail_drop" | "fail_protected";
export type EnhanceTable = "weapon" | "armor" | "accessory";
export interface EnhanceSpent { money: number; mats: { item: string; count: number }[]; luck: number; protect: number }

/** ตารางโบนัสของช่อง (ช่องตามชีตอุปกรณ์): null = ตีบวกไม่ได้ (เช่น เครื่องประดับ) */
export const enhanceTableOf = (slot: string): EnhanceTable | null => ((DATA.slotTable as Record<string, EnhanceTable>)[slot] ?? null);

/** โบนัสสะสมเป็นสัดส่วน (0.12 = 12%) ของอุปกรณ์ชนิดตาราง table ที่ระดับ level */
export function bonusFraction(table: EnhanceTable, level: number): number {
  if (table === "accessory") return (ACC_ENHANCE_PCT * Math.max(0, Math.min(ENHANCE_MAX, Math.floor(level)))) / 100;
  const t = table === "weapon" ? DATA.bonusWeapon : DATA.bonusArmor;
  return (t[Math.max(0, Math.min(ENHANCE_MAX, Math.floor(level)))] ?? 0) / 100;
}

/** ค่าแสดง = max(ฐาน+1 ถ้ามีโบนัส, round(ฐาน×(1+โบนัส))) */
export function enhancedValue(base: number, bonus: number): number {
  const v = Math.round(base * (1 + bonus));
  return bonus > 0 ? Math.max(base + 1, v) : v;
}

/** ค่าสถานะ 1 ตัวของอุปกรณ์ที่ระดับ level: ตีบวกไม่ได้/ระดับ 0/ฐานเป็น 0 = ค่าฐาน (ที่เดียวที่ gearOf และหน้าตีบวกใช้ร่วมกัน) */
export function enhancedStat(base: number, table: EnhanceTable | null, level: number): number {
  if (!table || level <= 0 || base <= 0) return base;
  if (table === "accessory") return Math.round(base * (1 + bonusFraction(table, level)));   // เครื่องประดับ: +5% ของค่าที่มีต่อระดับ (ไม่บังคับ +1 ต่อระดับ)
  // ตีบวกทุกระดับต้องเห็นค่าขึ้น: อย่างน้อย +1 ต่อระดับ (ของขั้นต่ำฐานน้อย ๆ เปอร์เซ็นต์ปัดแล้วไม่ขึ้น = สเตตัสไม่เพิ่มเลย · ผู้ใช้แจ้ง 2026-10-12)
  return Math.max(enhancedValue(base, bonusFraction(table, level)), base + Math.floor(level));
}

/** เกราะ/ชุดตีบวกเพิ่ม MAX HP % ต่อชิ้น (ตาม armorHpPct ใน enhance.json · +0.5% ต่อระดับ ครบ +10 = +5% ต่อชิ้น) · ของตารางอาวุธ = 0 */
export function enhanceHpPct(table: EnhanceTable | null, level: number): number {
  if (table !== "armor") return 0;
  return (DATA.armorHpPct[Math.max(0, Math.min(ENHANCE_MAX, Math.floor(level)))] ?? 0);
}

/** เกรดของชิ้น: itemTier ใน enhance.json ก่อน · สวิตช์อุปกรณ์เล่นได้จริงเปิด → ใช้เกรด T1–T10 จาก equipment_stats.json (เครื่องประดับไม่มีเกรด = ค่าเริ่มต้น และตีบวกไม่ได้อยู่แล้ว) */
export const tierOf = (item: string): string =>
  ((t) => (t && GEAR_RETIER_ENABLED ? retierName(t) ?? t : t))((DATA.itemTier as Record<string, string>)[item]) ?? (EQUIP_WEARABLE_ENABLED ? ((t) => (GEAR_RETIER_ENABLED ? retierName(t) ?? t : t))((STATS.items as Record<string, { tier?: string }>)[item]?.tier) : undefined) ?? DATA.defaultTier;
export const tierMultOf = (item: string): number => (DATA.tierMult as Record<string, number>)[tierOf(item)] ?? 1;
/** VIP ตีบวกใช้เบี้ยลดลง % (ผู้ใช้สั่ง 2026-10-21) */
export const VIP_ENHANCE_DISCOUNT_PCT = 20;
/** เหรียญ (เบี้ย) ที่ใช้ตีบวกจากระดับ k: คงที่ตามช่วงใน costBase ไม่คูณเทียร์ (ผู้ใช้สั่ง 2026-10-27 · +1–5 2,500 · +6–9 5,000 · +10–15 30,000 · +16–20 40,000 · +21–25 60,000) · VIP −20% */
export const enhanceCost = (_item: string, k: number, vip = false): number => Math.round(DATA.costBase[k] * (vip ? 1 - VIP_ENHANCE_DISCOUNT_PCT / 100 : 1));
/** วัสดุที่ใช้ตีบวกจากระดับ k: ทุกอุปกรณ์ (รวมเครื่องประดับ) ใช้ "เหล็กกล้า" (A) และ "แก่นเสริมแกร่ง" (B) อย่างละ matCount[k] (= 1) ชิ้นต่อครั้ง (ผู้ใช้สั่ง 2026-10-20) */
export const enhanceMats = (k: number, _slot?: string): { item: string; count: number }[] => [DATA.matItem.A, DATA.matItem.B].map((item) => ({ item, count: DATA.matCount[k] }));

/** เครื่องประดับตีบวก: ค่าพลังทุกบรรทัดของชิ้น +ACC_ENHANCE_PCT % ต่อระดับ (ผู้ใช้สั่ง 2026-10-18) */
export const ACC_ENHANCE_PCT = 5;
/** เพดานตีบวกตามสีอุปกรณ์ (ผู้ใช้สั่ง 2026-10-18): ขาว +5 · เขียว +10 · ฟ้า +15 · ม่วง +20 · ส้ม +25 · แดง +25 · เกินนี้ต้องอัพสีก่อน
 *  key = รหัสสีใน forgeConfig (Q_WHITE 0 · Q_BLUE 1 · Q_PURPLE 2 · Q_ORANGE 3 · Q_GREEN 4 · Q_RED 5) — ไม่ import forgeConfig กันวน import
 *  ยังถูกตัดที่ ENHANCE_MAX (ความยาวตาราง enhance.json) · ไม่มีค่าสุ่ม/สี (ของเก่า) = ถือเป็นขาว */
export const ENHANCE_CAP_BY_Q: Readonly<Record<number, number>> = { 0: 5, 4: 10, 1: 15, 2: 20, 3: 25, 5: 25 };
export const enhanceCapOf = (q: number | null | undefined): number => Math.min(ENHANCE_TOP, ENHANCE_CAP_BY_Q[q ?? 0] ?? 5);   // ม่วง/ส้ม/แดง ตันที่ +20 (2026-10-31)
const BOSS_DROP_IDS = new Set(BOSS_DROP_DEFS.map((d) => d.item));
/** สีที่ใช้คิดเพดานตีบวก/การโอน: อาวุธบอสดันเจี้ยน (ระดับแดง "Special" · roll.q เป็น 0 ตั้งแต่ดรอป) = แดง (ผู้ใช้แจ้ง 2026-10-23 ติด +5) · นอกนั้นตาม roll.q */
export const enhanceQOf = (item: string, q: number | null | undefined): number => (BOSS_DROP_IDS.has(item) ? 5 : q ?? 0);
/** โอนตีบวกตอนสวมชิ้นใหม่ได้ไหม (ผู้ใช้สั่ง 2026-10-19): ชิ้นใหม่สีเดียวกันหรือสูงกว่า (ลำดับ qRank) · ส้ม↔แดงโอนกันได้ (เพดาน +25 เท่ากัน) · ไม่มีค่าสุ่ม = ขาว */
export const canTransferEnhance = (fromQ: number | null | undefined, toQ: number | null | undefined): boolean => {
  const a = fromQ ?? 0, b = toQ ?? 0;
  return qRank(b) >= qRank(a) || (enhanceCapOf(a) >= ENHANCE_MAX && enhanceCapOf(b) >= ENHANCE_MAX);
};
/** ระดับที่ชิ้นใหม่ได้ + ชิ้นเก่าเหลือ หลังโอน · null = ไม่โอน (ชิ้นใหม่ตีบวกเท่ากัน/สูงกว่าอยู่แล้ว หรือสีต่ำกว่า) — ย้ายไป ชิ้นเก่าเหลือ +0 */
export function planEnhanceTransfer(from: { enhance: number; q?: number | null }, to: { enhance: number; q?: number | null }): { to: number; from: number } | null {
  if (!(from.enhance > to.enhance) || !canTransferEnhance(from.q, to.q)) return null;
  return { to: Math.min(from.enhance, enhanceCapOf(to.q)), from: 0 };
}
/** อัตราสำเร็จ (%) จากระดับ k · luck = ใช้ยันต์เสริมโชค (+luckBonus จุดเปอร์เซ็นต์ สูงสุด 100) */
export const enhanceRate = (k: number, luck = false): number => Math.min(100, DATA.rate[k] + (luck ? DATA.luckBonus : 0));

export interface EnhanceInput {
  item: string;
  slot: string;        // ช่องตามชีตอุปกรณ์ (EQUIP[item].slot)
  level: number;       // ระดับปัจจุบัน k
  money: number;
  matHave: Readonly<Record<string, number>>;   // จำนวนวัสดุที่มี (รหัสไอเทม → จำนวน)
  luckHave: number;
  protectHave: number;
  q?: number | null;   // สีอุปกรณ์ (roll.q) → เพดานตีบวก enhanceCapOf · ไม่ส่ง = ขาว
  vip?: boolean;       // บัตร VIP ยังไม่หมด = ค่าเบี้ย −VIP_ENHANCE_DISCOUNT_PCT %
  luck: boolean;       // ผู้เล่นติ๊กใช้ยันต์เสริมโชค
  protect: boolean;    // ผู้เล่นติ๊กใช้ยันต์กันลดระดับ
}
export type EnhancePlan =
  | { ok: false; code: EnhanceErrorCode }
  | { ok: true; outcome: EnhanceOutcome; from: number; to: number; rate: number; spent: EnhanceSpent };

/**
 * ตัดสินผลตีบวก (ล้วน ไม่แตะสถานะ) · roll = เลขสุ่มในช่วง [0,100) จาก server
 * ตรวจทั้งหมดก่อนสุ่ม · ล้มแล้วเหรียญ+วัสดุถูกหักเสมอ ไอเทมไม่ถูกทำลาย · ยันต์โชคหักทุกครั้งที่ใช้ (ถ้าอัตราเต็ม 100 อยู่แล้ว = ไม่ใช้ ไม่หัก ไม่ผิดพลาด)
 * ยันต์กันลดระดับหักเฉพาะเมื่อ k ≥ failDropFrom แล้วล้มจริง (k ต่ำกว่านั้นติ๊กไว้ก็ไม่ผิดพลาด ไม่หัก)
 */
export function planEnhance(inp: EnhanceInput, roll: number): EnhancePlan {
  const k = Math.floor(inp.level);
  if (isTplus(inp.item) || enhanceTableOf(inp.slot) === null || !Number.isFinite(k) || k < 0) return { ok: false, code: "BAD_REQUEST" };   // ของ T+ ตีที่ยักษ์ช่างทองเท่านั้น (shared/tplusSmith.ts)
  if (k >= enhanceCapOf(enhanceQOf(inp.item, inp.q))) return { ok: false, code: "MAX_LEVEL" };
  const money = enhanceCost(inp.item, k, !!inp.vip), mats = enhanceMats(k, inp.slot);
  if (inp.money < money) return { ok: false, code: "NO_MONEY" };
  if (mats.some((m) => (inp.matHave[m.item] ?? 0) < m.count)) return { ok: false, code: "NO_MATERIAL" };
  const luckUsed = inp.luck && DATA.rate[k] < 100;
  const protectOn = inp.protect && failDrops(k);   // จุดเซฟ/ต่ำกว่า failDropFrom: ไม่ลดอยู่แล้ว ไม่หักยันต์
  if ((luckUsed && inp.luckHave < 1) || (protectOn && inp.protectHave < 1)) return { ok: false, code: "NO_CHARM" };
  const rate = enhanceRate(k, luckUsed);
  const success = roll < rate;
  let outcome: EnhanceOutcome, to = k, protect = 0;
  if (success) { outcome = "success"; to = k + 1; }
  else if (!failDrops(k)) outcome = "fail_keep";
  else if (protectOn) { outcome = "fail_protected"; protect = 1; }
  else { outcome = "fail_drop"; to = k - 1; }
  return { ok: true, outcome, from: k, to, rate, spent: { money, mats, luck: luckUsed ? 1 : 0, protect } };
}
