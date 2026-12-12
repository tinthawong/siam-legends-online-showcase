// เขียน/อ่านอาชีพใน D1 (ระบบอาชีพ ขั้น 1) — เขียนด้วย db.batch (transaction เดียว ทั้งก้อนหรือไม่ทำเลย)
import type { D1Like } from "./gearStore";
import { kitInstanceId } from "../../shared/classRules";
import type { ClassId } from "../../shared/classConfig";

/**
 * เลือกอาชีพ: (1) ใส่ชุดเริ่มต้นเป็น instance ในกระเป๋า (slot NULL) ก็ต่อเมื่อ class ยังเป็น NULL (INSERT OR IGNORE · รหัสกำหนดได้ = ไม่ซ้ำ)
 * (2) ตั้ง class เฉพาะ WHERE "class" IS NULL — ลำดับสำคัญ: ใส่ของก่อนตั้งอาชีพ (ตั้งแล้วเงื่อนไขของข้อ 1 จะเป็นเท็จ)
 * คำขอที่สอง/มีอาชีพอยู่แล้ว = ทั้งสองคำสั่งไม่เปลี่ยนอะไร (ไม่แจกซ้ำ ไม่ทับ) · การสวมใส่ทำในหน่วยความจำแล้วเขียนตามรอบ save ปกติ
 */
export function chooseStatements(db: D1Like, userId: string, cls: ClassId, items: string[], now: number, cAt = 0) {   // cAt = created_at ของตัวละคร (รหัสชิ้นไม่ชนข้ามตัวละครในบัญชี · kitInstanceId)
  const ins = db.prepare(
    `INSERT OR IGNORE INTO item_instances (id, owner_id, item, enhance, slot, created_at, element)
     SELECT ?, ?, ?, 0, NULL, ?, NULL WHERE EXISTS (SELECT 1 FROM characters WHERE user_id = ? AND "class" IS NULL)`,
  );
  return [
    ...items.map((item) => ins.bind(kitInstanceId(userId, item, cAt), userId, item, now, userId)),
    db.prepare(`UPDATE characters SET "class" = ? WHERE user_id = ? AND "class" IS NULL`).bind(cls, userId),
  ];
}

/** อ่านอาชีพปัจจุบันใน D1 (ใช้ยืนยันผลหลัง batch · undefined = ไม่พบตัวละคร) */
export async function readClass(db: D1Like, userId: string): Promise<string | null | undefined> {
  const row = await db.prepare(`SELECT "class" FROM characters WHERE user_id = ?`).bind(userId).first<{ class: string | null }>();
  return row ? row.class : undefined;
}
