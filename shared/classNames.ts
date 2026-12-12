// ชื่ออาชีพที่แสดงผล (ไฟล์เล็ก main chunk ใช้ได้ · ตรงกับ shared/data/classes.json ที่เทสต์ตรวจให้)
import type { ClassId } from "./classConfig";

export const CLASS_NAME: Record<ClassId, string> = {
  muay: "นักมวยไทย",
  gun: "พลแม่นปืน",
  mage: "นักบุญ",
  twinblade: "นักดาบคู่",
  shaman: "หมอผี",
};

/**
 * ชื่ออาชีพในหน้าต่างสกิล: server ไม่ส่ง cls (สวิตช์ปิด) = "นักมวยไทย" เหมือนเดิม · ส่ง null = ยังไม่มีอาชีพ · ส่งค่า = ชื่ออาชีพนั้น
 */
export const classNameOf = (cls: ClassId | null | undefined): string => (cls === undefined ? "นักมวยไทย" : cls === null ? "ยังไม่มีอาชีพ" : CLASS_NAME[cls]);
