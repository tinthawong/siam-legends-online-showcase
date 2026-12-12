// ยักษ์ช่างทอง (แพ็ก 20261117/01_tplus_smith): ตีบวก T+ · หลอมบาร์รุ้ง · สืบทอดของเก่า · ย้ายตีบวก T+
// ฟังก์ชันล้วน (ไม่แตะสถานะ) ใช้ร่วม server/client/เทสต์ · server สุ่มและหักของเองทุกครั้ง · ตัวเลขทั้งหมดมาจาก shared/data/tplus.json
import { ENH } from "./enhanceConfig";
import type { GearRoll } from "./gearRoll";
import { INHERIT_FEE, SCROLL_TRANSFER, SCROLL_TRANSFER_SUPREME, SMELT_BIA, SMELT_ORE, TPLUS_DATA, TPLUS_ENH_MAX, TPLUS_SLOT_KEY, parseTplus, tplusEnhRow } from "./tplus";

/** NPC ยักษ์ช่างทอง (ลานบัวทิพย์ · ใช้ภาพยักษ์ถือค้อนทองเดิม npcs/demon-smith) */
export const TPLUS_SMITH_NPC = "npc_demon_smith";
/** ยันต์ตัวเดิมของเกม (ช่างตีบวก): เสริมโชค +10% หายทุกครั้งที่ใช้ · กันลดระดับ หายเฉพาะตอนล้มจริง */
export const TPLUS_LUCK_ITEM: string = ENH.luckCharm, TPLUS_GUARD_ITEM: string = ENH.protectCharm;
export const TPLUS_LUCK_PCT = 10;
/** กดรัว: คำขอห่างกันอย่างน้อยกี่ ms (ตีออโต้ฝั่ง client ส่งทุก 700 ms) */
export const TPLUS_SMITH_GAP_MS = 400;
/** หลอมได้สูงสุดกี่แท่งต่อครั้ง */
export const TPLUS_SMELT_MAX = 999;
/** ตีออโต้ (client เท่านั้น · server ตัดสินทุกครั้ง) */
export const TPLUS_AUTO_MS = 700;

export const TPLUS_AT_NORMAL_TEXT = "ของ T+ ตีบวก/ย้ายตีบวกที่ช่างตีบวกไม่ได้ ไปที่ยักษ์ช่างทอง (ลานบัวทิพย์)";
export const TPLUS_BOUND_TEXT = "ของ T+ ที่สวมแล้วผูกตัวละคร: เทรด ลงตลาด ฝากคลังรวม และทิ้งไม่ได้";
/** ชิ้นนี้ผูกตัวละครแล้วไหม (สวมครั้งแรก / รับการสืบทอด) */
export const tplusBound = (roll: GearRoll | null | undefined): boolean => roll?.b === 1;

export type TpErr = "NOT_TPLUS" | "MAX" | "NO_BAR" | "NO_MONEY" | "NO_CHARM" | "NO_ORE" | "BAD" | "OLD_BAD" | "OLD_NO_ENH" | "DST_NOT_ZERO" | "SLOT_MISMATCH" | "TIER_LOW" | "NO_SCROLL" | "SAME" | "NO_ENH";
export const TPLUS_ERR_TEXT: Readonly<Record<TpErr, string>> = {
  NOT_TPLUS: "ยักษ์ช่างทองตีได้เฉพาะของ T1+ ถึง T5+",
  MAX: "ตีครบ +20 แล้ว",
  NO_BAR: "บาร์รุ้งไม่พอ",
  NO_MONEY: "เบี้ยไม่พอ",
  NO_CHARM: "ยันต์ไม่พอ",
  NO_ORE: "แร่รุ้งไม่พอ",
  BAD: "คำขอไม่ถูกต้อง",
  OLD_BAD: "ของชิ้นนี้สืบทอดไม่ได้",
  OLD_NO_ENH: "ของเก่าต้องตีบวกแล้ว",
  DST_NOT_ZERO: "ของ T+ ปลายทางต้องยัง +0",
  SLOT_MISMATCH: "ต้องเป็นช่องสวมใส่เดียวกัน",
  TIER_LOW: "ปลายทางต้องเทียร์เท่ากันหรือสูงกว่า",
  NO_SCROLL: "ไม่มีใบย้าย",
  SAME: "เลือกของคนละชิ้น",
  NO_ENH: "ของต้นทางยังไม่ได้ตีบวก",
};

// ---------- ตีบวก ----------
export type TpOutcome = "success" | "fail_keep" | "fail_drop" | "fail_protected";
export interface TpEnhInput { item: string; level: number; money: number; bars: number; luckHave: number; guardHave: number; luck: boolean; guard: boolean }
export type TpEnhPlan =
  | { ok: false; code: TpErr }
  | { ok: true; outcome: TpOutcome; from: number; to: number; rate: number; bars: number; bia: number; luck: 0 | 1; guard: 0 | 1 };
/** โอกาสสำเร็จ (%) ของการตีจาก +lv (ยันต์เสริมโชค +10 สูงสุด 100) */
export const tplusRate = (lv: number, luck = false): number => Math.min(100, (tplusEnhRow(lv + 1)?.ratePct ?? 0) + (luck ? TPLUS_LUCK_PCT : 0));
/**
 * ตัดสินผลตีบวก T+ 1 ครั้ง · roll = เลขสุ่ม [0,100) จาก server
 * ตีไป +1..+5 ล้มไม่ลด · ตีไป +6 ขึ้นไปล้มลด 1 · ของไม่แตก · ยันต์เสริมโชคหักทุกครั้งที่ใช้ (อัตราเต็ม 100 = ไม่ใช้ ไม่หัก)
 * ยันต์กันลดระดับหักเฉพาะตอนล้มจริงในขั้นที่ล้มแล้วลด (ติ๊กไว้ในขั้นที่ไม่ลด = ไม่หัก)
 */
export function planTplusEnhance(inp: TpEnhInput, roll: number): TpEnhPlan {
  if (!parseTplus(inp.item)) return { ok: false, code: "NOT_TPLUS" };
  const k = Math.floor(inp.level);
  if (!Number.isFinite(k) || k < 0) return { ok: false, code: "BAD" };
  if (k >= TPLUS_ENH_MAX) return { ok: false, code: "MAX" };
  const row = tplusEnhRow(k + 1);
  if (!row) return { ok: false, code: "BAD" };
  if (inp.bars < row.bars) return { ok: false, code: "NO_BAR" };
  if (inp.money < row.bia) return { ok: false, code: "NO_MONEY" };
  const luckUsed = inp.luck && row.ratePct < 100, guardOn = inp.guard && row.dropOnFail;
  if ((luckUsed && inp.luckHave < 1) || (guardOn && inp.guardHave < 1)) return { ok: false, code: "NO_CHARM" };
  const rate = tplusRate(k, luckUsed);
  let outcome: TpOutcome, to = k, guard: 0 | 1 = 0;
  if (roll < rate) { outcome = "success"; to = k + 1; }
  else if (!row.dropOnFail) outcome = "fail_keep";
  else if (guardOn) { outcome = "fail_protected"; guard = 1; }
  else { outcome = "fail_drop"; to = Math.max(0, k - 1); }
  return { ok: true, outcome, from: k, to, rate, bars: row.bars, bia: row.bia, luck: luckUsed ? 1 : 0, guard };
}

// ---------- หลอมบาร์รุ้ง ----------
/** หลอมได้มากสุดกี่แท่งด้วยแร่/เบี้ยที่มี */
export const tplusSmeltMax = (ore: number, money: number): number => Math.max(0, Math.min(TPLUS_SMELT_MAX, Math.floor(ore / SMELT_ORE), Math.floor(money / SMELT_BIA)));
/** แร่ 5 + 200,000 เบี้ย = บาร์ 1 · ไม่มีล้ม · ขอเกินที่มี = หลอมเท่าที่พอ */
export function planTplusSmelt(ore: number, money: number, want: unknown): { ok: false; code: TpErr } | { ok: true; n: number; ore: number; bia: number } {
  const w = typeof want === "number" && Number.isInteger(want) ? want : NaN;
  if (!(w >= 1 && w <= TPLUS_SMELT_MAX)) return { ok: false, code: "BAD" };
  if (ore < SMELT_ORE) return { ok: false, code: "NO_ORE" };
  if (money < SMELT_BIA) return { ok: false, code: "NO_MONEY" };
  const n = Math.min(w, tplusSmeltMax(ore, money));
  return { ok: true, n, ore: n * SMELT_ORE, bia: n * SMELT_BIA };
}

// ---------- สืบทอดของเก่า ----------
export interface TpOldSide { item: string; enhance: number; slot: string | undefined; bound?: boolean }
/** ช่องสวมใส่ในเกมของชิ้น T+ (weapon/head_top/armor/garment/shoes) */
export const tplusSlotKey = (item: string): string | null => { const t = parseTplus(item); return t ? TPLUS_SLOT_KEY[t.slot] : null; };
/** ของธรรมดาที่ตีแล้ว → ของ T+ ช่องเดียวกันที่ยัง +0 · ได้ระดับเท่าของเก่า (ตันที่ +20) · ค่าสืบทอด 500,000 เบี้ย */
export function planTplusInherit(old: TpOldSide, dst: { item: string; enhance: number }, money: number): { ok: false; code: TpErr } | { ok: true; level: number; fee: number } {
  if (parseTplus(old.item) || !old.slot || old.bound) return { ok: false, code: "OLD_BAD" };
  if (!(old.enhance > 0)) return { ok: false, code: "OLD_NO_ENH" };
  const key = tplusSlotKey(dst.item);
  if (!key) return { ok: false, code: "NOT_TPLUS" };
  if (dst.enhance > 0) return { ok: false, code: "DST_NOT_ZERO" };
  if (old.slot !== key) return { ok: false, code: "SLOT_MISMATCH" };
  if (money < INHERIT_FEE) return { ok: false, code: "NO_MONEY" };
  return { ok: true, level: Math.min(TPLUS_ENH_MAX, Math.floor(old.enhance)), fee: INHERIT_FEE };
}

// ---------- ย้ายตีบวก T+ ----------
export const tplusScrollOf = (supreme: boolean): string => (supreme ? SCROLL_TRANSFER_SUPREME : SCROLL_TRANSFER);
/** ค่าใช้ใบย้าย: ใบธรรมดา บาร์ 5 + 1,000,000 · ชั้นเอก บาร์ 10 + 2,000,000 */
export const tplusTransferCost = (supreme: boolean): { bars: number; bia: number } => {
  const c = TPLUS_DATA.items[tplusScrollOf(supreme)]?.cost;
  return { bars: c?.rainbow_bar ?? (supreme ? 10 : 5), bia: c?.bia ?? (supreme ? 2_000_000 : 1_000_000) };
};
/** ระดับที่ปลายทางได้: ใบธรรมดาลด 2 ขั้น · ชั้นเอกได้ครบ */
export const tplusTransferLevel = (lv: number, supreme: boolean): number => (supreme ? lv : Math.max(0, lv - 2));
export function planTplusTransfer(src: { item: string; enhance: number }, dst: { item: string; enhance: number }, supreme: boolean, have: { money: number; bars: number; scrolls: number }):
  { ok: false; code: TpErr } | { ok: true; level: number; bars: number; bia: number; scroll: string } {
  const a = parseTplus(src.item), b = parseTplus(dst.item);
  if (!a || !b) return { ok: false, code: "NOT_TPLUS" };
  if (!(src.enhance > 0)) return { ok: false, code: "NO_ENH" };
  if (a.slot !== b.slot) return { ok: false, code: "SLOT_MISMATCH" };
  if (b.tier < a.tier) return { ok: false, code: "TIER_LOW" };
  if (dst.enhance > 0) return { ok: false, code: "DST_NOT_ZERO" };
  if (have.scrolls < 1) return { ok: false, code: "NO_SCROLL" };
  const c = tplusTransferCost(supreme);
  if (have.bars < c.bars) return { ok: false, code: "NO_BAR" };
  if (have.money < c.bia) return { ok: false, code: "NO_MONEY" };
  return { ok: true, level: tplusTransferLevel(Math.min(TPLUS_ENH_MAX, src.enhance), supreme), bars: c.bars, bia: c.bia, scroll: tplusScrollOf(supreme) };
}
