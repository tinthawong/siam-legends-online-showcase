// บอทฟาร์มของ "ผู้ชำนาญ MMORPG" (ขั้น B1) = ค่าเริ่มต้น · ?veteranbot=0 = ปิดทั้งหมด (ผู้ชำนาญเข้าเกมเล่นเองเหมือนผู้เล่นทั่วไป: ไม่มีบอท ไม่ปิดคำแนะนำเควส ไม่โหลดโค้ดบอท)
// ตรรกะล้วนและเล็ก ไม่ import CSS/ภาพ/บอท: main.ts เรียกได้โดยไม่ลากบอทเข้า main chunk (ตัวบอทโหลดด้วย dynamic import เฉพาะเมื่อเข้าเงื่อนไข) · แบบเดียวกับ skillUiEnabled/onboardEnabled
import { getOnboardPath, type StorageLike } from "./onboardFlag";

export const veteranBotEnabled = (search: string): boolean => {
  try { return new URLSearchParams(search).get("veteranbot") === "1"; } catch { return false; }   // ผู้ใช้สั่งเอาบอทผู้ชำนาญ/แถบ "กำลังฟาร์ม…แตะเพื่อหยุด" ออก (2026-10-12): ปิดเป็นค่าเริ่มต้น · ?veteranbot=1 เปิดทดสอบ
};

/** ผู้ชำนาญ = เลือกเส้นทาง "veteran" ไว้ (ขั้น A) และไม่ได้ปิดด้วย ?veteranbot=0 · ยังไม่เคยเลือก (null) / ผู้เล่นใหม่ = false → เหมือนเดิมทุกอย่าง */
export function isVeteran(userId: string, search: string, storage?: StorageLike | null): boolean {
  return veteranBotEnabled(search) && (storage === undefined ? getOnboardPath(userId) : getOnboardPath(userId, storage)) === "veteran";
}
