// ระบบตาย: เลือก "กลับเมือง" (ฟรี) หรือ "คืนชีพ" ที่เดิมด้วยเบี้ย — ปรับราคา/สวิตช์ที่ไฟล์นี้ที่เดียว · ไฟล์เล็ก ไม่ import ข้อมูล (main chunk ใช้ได้)

/**
 * สวิตช์ฝั่ง server: เปิด = ตายแล้ว server เสนอ 2 ทาง (revive_offer) · `revive` = กลับเมือง (วาปไป DEATH_TOWN_MAP) · `revive_paid` = คืนชีพที่เดิม
 * ปิด = เท่าเดิมทุกอย่าง (ปุ่มเดียว "กลับเมือง" ฟื้นที่จุดเกิดของแมพที่ตาย ไม่มี revive_offer / revive_paid)
 * ไม่ต้องมี migration (ใช้คอลัมน์ characters.money เดิม) · เป็นค่าคงที่ที่ build เข้าโค้ด
 */
export const DEATH_REVIVE_ENABLED = true;

/** เมืองที่ "กลับเมือง" พาไป (ชั่วคราวใช้เมืองเดียวทุกแมพ — เปลี่ยนจุดได้ที่นี่ที่เดียว) · ไปที่จุดเกิด (start) ของแมพนั้น */
export const DEATH_TOWN_MAP = "nakhon-suwan";   // ผู้ใช้สั่ง 2026-10-20: ตายแล้วกลับเมืองนครสุวรรณ (จุดเกิด = ลานหน้าวัง ระหว่างน้ำพุ · เดิม ban-pak-ao)

/** ราคาคืนชีพที่เดิม = 25,000 เบี้ยทุกเลเวล (ผู้ใช้สั่ง 2026-10-20 · เดิม เลเวล² × 40 ฟรีถึง Lv.4) */
export const REVIVE_COST = 25_000;   // ราคาเดิม (ไม่ใช้แล้ว · คงไว้ให้เทสต์/เอกสารเดิม)
/** ค่าคืนชีพที่เดิม (ผู้ใช้สั่ง 2026-11-15 · ดูดเบี้ยเฟ้อ · กลับเมืองฟรี): ฐานตามเลเวล × ขั้นตามครั้งที่จ่ายวันนี้
 *  ฐาน = เลเวล² × 1.6 (Lv50 4,000 · Lv100 16,000 · Lv200 64,000 · Lv250 100,000)
 *  ครั้งที่ 1 ×1 · ครั้งที่ 2 ×5 · ครั้งที่ 3 ขึ้นไป ×10 (Lv250 = 100,000 → 500,000 → 1,000,000 ตามตัวอย่างผู้ใช้) · นับใหม่ทุกวัน (วันไทย)
 *  สิทธิ์ฟรี VIP วันละ 5 ครั้ง / แมพนัว ฟรีเหมือนเดิม และไม่นับเป็นครั้ง */
export const REVIVE_BASE_PER_LV2 = 1.6;
export const REVIVE_STEP_MUL: readonly number[] = [1, 5, 10];
export const reviveBase = (level: number): number => Math.floor(Math.max(0, Math.floor(level)) ** 2 * REVIVE_BASE_PER_LV2);
/** n = จำนวนครั้งที่จ่ายคืนชีพที่เดิมไปแล้ววันนี้ */
export const reviveCost = (level: number, n = 0): number => reviveBase(level) * REVIVE_STEP_MUL[Math.min(REVIVE_STEP_MUL.length - 1, Math.max(0, Math.floor(n)))];

/** หลังคืนชีพ/กลับเมือง (ฟื้นในห้องเดิม) มอนทำดาเมจผู้เล่นไม่ได้เป็นเวลานี้ (ms) · ขยับ/โจมตีได้ปกติ · สวิตช์ปิด = ไม่มี */
export const REVIVE_GRACE_MS = 3000;

/** ไม่เลือกภายในเวลานี้ = กลับเมืองให้เอง (ms) */
export const DEATH_AUTO_TOWN_MS = 60_000;

/** จำกัดอัตราคำขอคืนชีพ (ต่อผู้เล่น) และจำนวนผลที่จำไว้เทียบ reqId ซ้ำ */
export const DEATH_RATE = { max: 6, ms: 10_000 };
export const DEATH_MEMORY = 10;

export type ReviveErrorCode = "BAD_REQUEST" | "NOT_DEAD" | "NOT_ENOUGH_MONEY" | "BUSY" | "RATE_LIMITED" | "SAVE_FAILED" | "PK_TOWN" | "NO_REVIVE";
export const REVIVE_ERROR_TH: Record<ReviveErrorCode, string> = {
  BAD_REQUEST: "คำขอไม่ถูกต้อง",
  NOT_DEAD: "ตอนนี้ไม่ได้สลบอยู่",
  NOT_ENOUGH_MONEY: "เบี้ยไม่พอสำหรับคืนชีพ",
  BUSY: "กำลังดำเนินการอยู่ รอสักครู่",
  RATE_LIMITED: "กดถี่เกินไป รอสักครู่",
  SAVE_FAILED: "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง (ไม่เสียเบี้ย)",
  PK_TOWN: "ตายจาก PK ครบ 3 ครั้งแล้ว ต้องกลับเมือง",
  NO_REVIVE: "ตายในสระอโนดาตฟื้นที่นี่ไม่ได้ รอจบรอบหรือกลับเมือง",
};
