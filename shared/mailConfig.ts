// ระบบจดหมาย (ผู้ใช้สั่ง 2026-10-20 · ต้นแบบ art/ui/mail/mail.html) — ค่าและชนิดข้อมูลที่ server/client ใช้ร่วมกัน
// - จดหมายระบบ/รางวัล/ผู้เล่น: ตาราง mail (migrations/0042_mail.sql) · ของแนบ = เบี้ย + ไอเทม (ซ้อนกอง / อุปกรณ์ +ตีบวก)
// - กล่องตลาดเดิม (market_mail: เงินขายของ · ของที่ลงขายคืน · อุปกรณ์ล้นกระเป๋า) แสดงรวมในหน้าเดียวกัน (id ขึ้นต้น "m")
// - หมดอายุ 30 วัน · เพดาน 50 ฉบับ (เกินแล้วฉบับเก่าสุดที่ไม่มีของค้างรับถูกลบเอง) · ลบได้เมื่อรับของแนบแล้ว
export const MAIL_ENABLED = true;
export const MAIL_MAX = 50;
export const MAIL_TTL_MS = 30 * 86_400_000;
export type MailTab = "sys" | "rw" | "pl";
export const MAIL_TABS: readonly [MailTab | "all", string][] = [["all", "ทั้งหมด"], ["sys", "ระบบ"], ["rw", "รางวัล"], ["pl", "ผู้เล่น"]];
export interface MailItem { item: string; qty: number; enhance?: number; q?: number }
/** จดหมาย 1 ฉบับที่ส่งให้หน้าต่าง · id "n<เลข>" = ตาราง mail · "m<เลข>" = กล่องตลาด */
export interface MailView { id: string; tab: MailTab; title: string; from: string; body: string; sign?: string; at: number; exp: number; read: boolean; claimed: boolean; money: number; items: MailItem[] }
export type MailErrCode = "NOT_READY" | "NOTHING" | "MAT_FULL" | "BAG_FULL" | "SAVE_FAILED" | "BUSY" | "HAS_ITEMS" | "BAD_REQUEST" | "ERROR";
export const MAIL_ERR_TEXT: Record<MailErrCode, string> = {
  NOT_READY: "ระบบจดหมายยังไม่พร้อม ลองใหม่อีกครั้ง", NOTHING: "ไม่มีของแนบให้รับ", MAT_FULL: "วัตถุดิบในกระเป๋าเต็ม รับของไม่ได้",
  BAG_FULL: "กระเป๋าอุปกรณ์เต็ม รับของไม่ได้", SAVE_FAILED: "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง", BUSY: "กำลังทำรายการก่อนหน้า",
  HAS_ITEMS: "รับของแนบก่อนจึงจะลบได้", BAD_REQUEST: "คำขอไม่ถูกต้อง", ERROR: "เกิดข้อผิดพลาด",
};
