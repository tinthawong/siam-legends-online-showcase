// ม้วนคาถาธาตุ: ใส่ธาตุให้อาวุธ (ฟังก์ชันล้วน ใช้ร่วม server/client) · สำเร็จเสมอ ใช้ 1 ใบ ธาตุเก็บที่ instance อาวุธ
// ไม่ import equipment.ts/items.ts (ผู้เรียกส่งข้อมูลเข้ามา) — ตรวจทั้งหมดก่อนหักของ ตามลำดับด้านล่าง
import type { Element } from "./elementConfig";

/** ชื่อธาตุภาษาไทย (ใช้ร่วม server/client) */
export const ELEMENT_NAME: Record<Element, string> = { fire: "ไฟ", water: "น้ำ", wind: "ลม", earth: "ดิน", light: "แสง", dark: "มืด" };

/** ป้ายชื่ออุปกรณ์: "เคียว +3 (ไฟ)" — ระดับ 0 ไม่ใส่ +N · ไม่มีธาตุไม่ใส่วงเล็บ (ธาตุบอกด้วยข้อความ ไม่พึ่งสีอย่างเดียว) */
export const itemLabel = (name: string, enhance: number, element?: Element | null): string => `${name}${enhance > 0 ? ` +${enhance}` : ""}${element ? ` (${ELEMENT_NAME[element]})` : ""}`;

export type ElementErrorCode =
  | "NOT_FOUND"      // ไม่พบอุปกรณ์ชิ้นนี้ (ไม่ใช่ของผู้เล่น)
  | "NOT_WEAPON"     // ใส่ธาตุได้เฉพาะอาวุธ
  | "NO_SCROLL"      // ม้วนคาถาไม่พอ
  | "NEEDS_CONFIRM"  // อาวุธมีธาตุอื่นอยู่ ต้องยืนยันใส่ทับ (confirmReplace) — server บังคับ
  | "SAME_ELEMENT"   // ธาตุเดิมอยู่แล้ว ปฏิเสธโดยไม่หักม้วน
  | "BAD_REQUEST"    // ไม่ใช่ม้วนคาถาธาตุ / ข้อมูลเพี้ยน
  | "RATE_LIMITED" | "BUSY" | "SAVE_FAILED";

export interface ApplyElementInput {
  weapon: boolean;               // ชิ้นนี้เป็นอาวุธ (ช่อง weapon ตามชีตอุปกรณ์)
  current: Element | null;       // ธาตุที่อาวุธมีอยู่
  scrollElement: Element | null; // ธาตุของม้วนคาถาที่เลือก (null = ไม่ใช่ม้วนคาถา)
  scrollHave: number;            // จำนวนม้วนคาถาชนิดนั้นที่มี
  confirmReplace: boolean;       // ผู้เล่นกดยืนยันใส่ทับแล้ว
}
export type ApplyElementPlan =
  | { ok: false; code: ElementErrorCode }
  | { ok: true; from: Element | null; to: Element; scrolls: 1 };

/** ลำดับตรวจ: BAD_REQUEST → NOT_WEAPON → SAME_ELEMENT (ไม่หักม้วน) → NO_SCROLL → NEEDS_CONFIRM (มีธาตุอื่นอยู่) → สำเร็จเสมอ */
export function planApplyElement(i: ApplyElementInput): ApplyElementPlan {
  if (!i.scrollElement) return { ok: false, code: "BAD_REQUEST" };
  if (!i.weapon) return { ok: false, code: "NOT_WEAPON" };
  if (i.current === i.scrollElement) return { ok: false, code: "SAME_ELEMENT" };
  if (i.scrollHave < 1) return { ok: false, code: "NO_SCROLL" };
  if (i.current && !i.confirmReplace) return { ok: false, code: "NEEDS_CONFIRM" };
  return { ok: true, from: i.current, to: i.scrollElement, scrolls: 1 };
}
