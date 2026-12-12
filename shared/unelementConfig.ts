// ถอดธาตุอาวุธที่ช่างตีบวก (ผู้ใช้สั่ง 2026-11-01 · แพ็ก blacksmith v2): สำเร็จ 100% อาวุธกลับเป็นไม่มีธาตุ ค่าบวก/ออปชั่น/การ์ดไม่หาย เคลือบใหม่ได้ทันที
// ถอดธรรมดา = เบี้ย UNELEM_BIA คัมภีร์ไม่คืน · ถอดเก็บคัมภีร์ = เบี้ย + ยันต์ถอดธาตุ 1 ใบ ได้ม้วนคาถาธาตุเดิมคืน 1 ใบ · ฟังก์ชันล้วน client แสดงผล server ตัดสิน
import { ELEMENTS, type Element } from "./elementConfig";

export const UNELEM_ENABLED = true;
export const UNELEM_BIA = 50_000;
export const UNELEM_ITEM = "yan_unelem";
/** ม้วนคาถาธาตุที่คืนตอนถอดเก็บคัมภีร์ (shared/items.ts yantra_<ธาตุ>) */
export const scrollOfElement = (el: Element): string => `yantra_${el}`;

export type UnelemErrorCode = "DISABLED" | "BAD_REQUEST" | "NOT_FOUND" | "NOT_WEAPON" | "NO_ELEMENT" | "NO_MONEY" | "NO_YANTRA" | "BUSY" | "SAVE_FAILED";
export const UNELEM_ERROR_TEXT: Readonly<Record<UnelemErrorCode, string>> = {
  DISABLED: "ระบบถอดธาตุยังไม่เปิด", BAD_REQUEST: "คำขอไม่ถูกต้อง", NOT_FOUND: "ไม่พบอาวุธในกระเป๋า", NOT_WEAPON: "ถอดธาตุได้เฉพาะอาวุธ",
  NO_ELEMENT: "อาวุธชิ้นนี้ไม่มีธาตุ", NO_MONEY: "เบี้ยไม่พอ", NO_YANTRA: "ยันต์ถอดธาตุไม่พอ", BUSY: "กำลังทำรายการอยู่", SAVE_FAILED: "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง",
};
export type UnelemPlan = { ok: true; from: Element; cost: number; yantra: number; scroll: string | null } | { ok: false; code: UnelemErrorCode };
export function planUnelement(i: { weapon: boolean; element: unknown; keep: boolean; money: number; yantraHave: number }): UnelemPlan {
  if (!UNELEM_ENABLED) return { ok: false, code: "DISABLED" };
  if (!i.weapon) return { ok: false, code: "NOT_WEAPON" };
  const el = (ELEMENTS as readonly unknown[]).includes(i.element) ? (i.element as Element) : null;
  if (!el) return { ok: false, code: "NO_ELEMENT" };
  if (i.keep && i.yantraHave < 1) return { ok: false, code: "NO_YANTRA" };
  if (i.money < UNELEM_BIA) return { ok: false, code: "NO_MONEY" };
  return { ok: true, from: el, cost: UNELEM_BIA, yantra: i.keep ? 1 : 0, scroll: i.keep ? scrollOfElement(el) : null };
}
