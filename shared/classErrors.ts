// รหัสข้อผิดพลาดของระบบอาชีพ + ข้อความไทย — ไฟล์เล็กไม่ import ข้อมูล (main chunk ใช้ได้)
export type ClassErrorCode =
  | "DISABLED"           // สวิตช์ปิด
  | "BAD_REQUEST"        // รูปแบบคำขอผิด
  | "BAD_CLASS"          // ไม่มีอาชีพนี้
  | "ALREADY_HAS_CLASS"  // มีอาชีพแล้ว (เปลี่ยนไม่ได้)
  | "LEVEL_TOO_LOW"      // เลเวลต่ำกว่าเกณฑ์
  | "TOO_FAR"            // ไม่ได้อยู่ใกล้ครูของอาชีพนั้น
  | "INV_FULL"           // กระเป๋าเต็ม (ใช้เมื่อมีเพดานกระเป๋า)
  | "RATE_LIMITED"
  | "BUSY"               // กำลังบันทึกคำขอก่อนหน้า
  | "SAVE_FAILED";       // บันทึก D1 ล้ม (ไม่มีอะไรเปลี่ยน)

export const CLASS_ERROR_TH: Record<ClassErrorCode, string> = {
  DISABLED: "ระบบอาชีพยังไม่เปิด",
  BAD_REQUEST: "คำขอไม่ถูกต้อง ลองใหม่อีกครั้ง",
  BAD_CLASS: "ไม่มีอาชีพนี้",
  ALREADY_HAS_CLASS: "ท่านเลือกอาชีพไปแล้ว เปลี่ยนไม่ได้",
  LEVEL_TOO_LOW: "ต้องถึงเลเวล 10 ก่อนจึงเลือกอาชีพได้",
  TOO_FAR: "ต้องอยู่ใกล้ครูของอาชีพนั้น",
  INV_FULL: "กระเป๋าเต็ม รับชุดเริ่มต้นไม่ได้",
  RATE_LIMITED: "ทำเร็วเกินไป รอสักครู่",
  BUSY: "กำลังบันทึก รอสักครู่",
  SAVE_FAILED: "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง",
};

/** ร้านชุด T1 */
export type ShopErrorCode = "DISABLED" | "BAD_REQUEST" | "TOO_FAR" | "NOT_FOR_SALE" | "LEVEL_TOO_HIGH" | "NOT_ENOUGH_MONEY"
  | "NO_CLASS" | "WRONG_CLASS" | "LEVEL_TOO_LOW" | "INV_FULL" | "RATE_LIMITED" | "BUSY" | "SAVE_FAILED"
  | "NOT_SELLABLE" | "NOT_ENOUGH_ITEM" | "LOCKED";   // 7 รหัสก่อนหน้าใช้เมื่อเปิดแหล่งได้ของอุปกรณ์ (ITEM_SOURCES_ENABLED) · 2 รหัสท้ายใช้เมื่อเปิดขายของมอน (LOOT_SELL_ENABLED)
export const SHOP_ERROR_TH: Record<ShopErrorCode, string> = {
  DISABLED: "ร้านนี้ยังไม่เปิด",
  LOCKED: "ไอเทมนี้ล็อกอยู่ ปลดล็อกในกระเป๋าก่อน",
  BAD_REQUEST: "คำขอไม่ถูกต้อง",
  TOO_FAR: "อยู่ไกลร้านเกินไป",
  NOT_FOR_SALE: "ร้านนี้ไม่ขายของชิ้นนั้น",
  LEVEL_TOO_HIGH: "ชุดมือใหม่ขายให้เลเวล 1–9 เท่านั้น",
  NOT_ENOUGH_MONEY: "เบี้ยไม่พอ",
  NO_CLASS: "ต้องเลือกอาชีพก่อนจึงซื้ออาวุธสายได้",
  WRONG_CLASS: "อาวุธชิ้นนี้ไม่ใช่สายอาชีพของท่าน",
  LEVEL_TOO_LOW: "เลเวลยังไม่ถึงเลเวลที่ใส่ได้",
  INV_FULL: "กระเป๋าเต็ม ซื้อไม่ได้",
  RATE_LIMITED: "ทำเร็วเกินไป รอสักครู่",
  BUSY: "กำลังบันทึก รอสักครู่",
  SAVE_FAILED: "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง",
  NOT_SELLABLE: "ร้านไม่รับซื้อของชิ้นนั้น",
  NOT_ENOUGH_ITEM: "ของในกระเป๋าไม่พอ",
};
