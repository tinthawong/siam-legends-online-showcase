// ย้ายตีบวก (ผู้ใช้สั่ง 2026-11-01 · แพ็ก blacksmith_pack): ค่าบวกทั้งหมดของชิ้นเดิมย้ายไปชิ้นใหม่ช่องเดียวกัน · ชิ้นเดิมกลับ +0 · สำเร็จ 100%
// ใช้ยันต์ย้ายตีบวกสีเดียวกับคุณภาพของชิ้นใหม่ 1 ใบ + เบี้ย (ค่าบวก × ENHANCE_MOVE_COST_PER_LV) · server ตัดสินทั้งหมด (MapRoom.enhanceMove)
import { ENHANCE_TOP, enhanceCapOf, enhanceQOf } from "./enhanceConfig";
import { isTplus } from "./tplus";

export const ENHANCE_MOVE_ENABLED = true;
export const ENHANCE_MOVE_COST_PER_LV = 20_000;
/** คุณภาพ (roll.q: 0 ขาว · 4 เขียว · 1 ฟ้า · 2 ม่วง · 3 ส้ม · 5 แดง) → ไอเทมยันต์ */
export const MOVE_YANTRA_OF_Q: Readonly<Record<number, string>> = { 0: "yan_move_wht", 4: "yan_move_grn", 1: "yan_move_blu", 2: "yan_move_pur", 3: "yan_move_org", 5: "yan_move_red" };
export const MOVE_YANTRAS: readonly { item: string; q: number; name: string; icon: string }[] = [
  { item: "yan_move_wht", q: 0, name: "ยันต์ย้ายตีบวกขาว", icon: "yan-move-wht" },
  { item: "yan_move_grn", q: 4, name: "ยันต์ย้ายตีบวกเขียว", icon: "yan-move-grn" },
  { item: "yan_move_blu", q: 1, name: "ยันต์ย้ายตีบวกฟ้า", icon: "yan-move-blu" },
  { item: "yan_move_pur", q: 2, name: "ยันต์ย้ายตีบวกม่วง", icon: "yan-move-pur" },
  { item: "yan_move_org", q: 3, name: "ยันต์ย้ายตีบวกส้ม", icon: "yan-move-org" },
  { item: "yan_move_red", q: 5, name: "ยันต์ย้ายตีบวกแดง", icon: "yan-move-red" },
];
export type MoveErrorCode = "DISABLED" | "BAD_REQUEST" | "NOT_FOUND" | "SAME_ITEM" | "NO_ENHANCE" | "SLOT_MISMATCH" | "OVER_CAP" | "NO_YANTRA" | "NO_MONEY" | "BUSY" | "SAVE_FAILED";
export const MOVE_ERROR_TEXT: Readonly<Record<MoveErrorCode, string>> = {
  DISABLED: "ระบบย้ายตีบวกยังไม่เปิด", BAD_REQUEST: "คำขอไม่ถูกต้อง", NOT_FOUND: "ไม่พบอุปกรณ์ในกระเป๋า", SAME_ITEM: "เลือกชิ้นเดิมกับชิ้นใหม่ซ้ำกัน",
  NO_ENHANCE: "ชิ้นเดิมยังไม่มีค่าบวก", SLOT_MISMATCH: "ต้องเป็นอุปกรณ์ช่องเดียวกัน", OVER_CAP: "ชิ้นใหม่รับค่าบวกนี้ไม่ได้ (เกินเพดานตามสี)",
  NO_YANTRA: "ยันต์ย้ายตีบวกสีนี้ไม่พอ", NO_MONEY: "เบี้ยไม่พอ", BUSY: "กำลังทำรายการอยู่", SAVE_FAILED: "บันทึกไม่สำเร็จ ลองใหม่ (ของไม่หาย)",
};
export interface MoveSide { item: string; enhance: number; q: number | null | undefined; slot: string | undefined }
export type MovePlan = { ok: true; level: number; yantra: string; cost: number } | { ok: false; code: MoveErrorCode };
/** ตรวจก่อนย้าย (ฟังก์ชันล้วน · client ใช้แสดงผล server ใช้ตัดสิน) · cap = เพดานตีบวกตามสีชิ้นใหม่ (ของเดิมที่เคยตีเกิน +20 ย้ายได้ไม่เกินเพดานใหม่) */
export function planMove(from: MoveSide, to: MoveSide, have: { money: number; count: (item: string) => number }): MovePlan {
  if (!ENHANCE_MOVE_ENABLED) return { ok: false, code: "DISABLED" };
  if (from.enhance <= 0) return { ok: false, code: "NO_ENHANCE" };
  if (isTplus(from.item) || isTplus(to.item)) return { ok: false, code: "SLOT_MISMATCH" };   // ของ T+ ย้ายด้วยใบย้ายทิพย์ที่ยักษ์ช่างทองเท่านั้น
  if (!from.slot || from.slot !== to.slot) return { ok: false, code: "SLOT_MISMATCH" };
  const cap = Math.min(ENHANCE_TOP, enhanceCapOf(enhanceQOf(to.item, to.q)));
  if (from.enhance > cap) return { ok: false, code: "OVER_CAP" };
  const yantra = MOVE_YANTRA_OF_Q[enhanceQOf(to.item, to.q) ?? 0] ?? MOVE_YANTRA_OF_Q[0];
  if (have.count(yantra) < 1) return { ok: false, code: "NO_YANTRA" };
  const cost = from.enhance * ENHANCE_MOVE_COST_PER_LV;
  if (have.money < cost) return { ok: false, code: "NO_MONEY" };
  return { ok: true, level: from.enhance, yantra, cost };
}
