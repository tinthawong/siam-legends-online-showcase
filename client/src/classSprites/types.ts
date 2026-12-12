// ชนิดข้อมูลของสไปรต์รายอาชีพ (ตรงกับ client/public/sprites/class/class_anims.json ที่ tools/build_class_sprites.py สร้าง)
// โมดูลทั้งโฟลเดอร์ classSprites/ โหลดด้วย dynamic import หลัง ?class=1 เท่านั้น — main chunk ห้าม import ไฟล์ในนี้ (ใช้ import type ได้)
import type { ClassId } from "../../../shared/classConfig";

/** คีย์ชุดสไปรต์อาชีพ: ชาย = id อาชีพ · หญิง = "<id>_f" (แผ่นภาพคนละชุด) */
export type ClassKey = ClassId | `${ClassId}_f` | "twinblade_garuda" | "mage_monk" | "twinblade_bangrachan" | "gun_royal" | "muay_boran";   // twinblade_garuda = ดาบคู่ชายใส่ชุดครุฑ · mage_monk = ฤๅษีใส่ชุดพระ (classSprites/costume.ts)
export const classKey = (cls: ClassId, gender: string | undefined): ClassKey => (gender === "female" ? `${cls}_f` : cls) as ClassKey;
export const isFemaleKey = (k: string): boolean => k.endsWith("_f");

export type Side = "left" | "right";
export type AnimEvent = "hit" | "projectile" | "heal" | "buff" | "aoe";

/** ท่าหนึ่งในทิศหนึ่ง (แถวเดียวในแผ่น) */
export interface AnimLeaf {
  anim: string;
  row: number;                       // แถวในแผ่น (0-based) · เฟรมที่ i = row × columns + i
  frames: number;
  frameMs: number;
  loop: boolean;
  events: Record<string, string>;    // เลขเฟรม (นับจาก 1) → ชื่อเหตุการณ์
  holds: Record<string, number>;     // เลขเฟรม (นับจาก 1) → ms ที่ค้างเพิ่ม
  move: null | { dx: number; dy: number };   // ระยะพุ่งตัว (พิกเซล) ระหว่างท่า — null = ไม่ขยับ (ตอนนี้ไม่ใช้)
}

export interface ComboRules { meleeOnly: string[]; farRepeat: string | null }

export interface ClassCfg {
  art: string;
  cell: number;
  columns: number;
  rows: number;
  sheet: string;                     // เส้นทางรูปแผ่นเทียบกับ client/public
  foot: number;                      // แถวพิกเซลของเท้าในช่อง (จุดยึด y = foot / cell)
  head: number;                      // แถวพิกเซลของยอดหัว
  melee: number;                     // ระยะประชิด (ช่อง)
  combos: string[];                  // ลำดับท่าคอมโบ
  comboRules: ComboRules;
  reuse: Record<string, string>;     // ท่าที่ไม่มีในแผ่น → ใช้ท่าไหนแทน
  skillEvents: Record<string, string>;   // id สกิล → เหตุการณ์ที่เฟรมเกิดผล
  anims: Record<string, Record<string, AnimLeaf>>;   // ชื่อท่า → ทิศ → ท่า
}

export interface ClassAnimsFile {
  version: number;
  timing: {
    attackFrameMs: number; skillFrameMs: number; idleFrameMs: number; walkFrameMs: number;
    hurtFrameMs: number; pickupFrameMs: number; dashFrameMs: number; comboWindowMs: number; skillEventAt: number;
  };
  skillPose: Record<string, string>;
  skillFallback: Record<string, string[]>;
  classes: Partial<Record<ClassKey, ClassCfg>>;
}
