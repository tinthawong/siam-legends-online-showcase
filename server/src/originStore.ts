// ชื่อเจ้าของแรกของอุปกรณ์รายชิ้น (ผู้เล่นที่ได้ชิ้นนั้นมาครั้งแรก · ติดตัวชิ้นไปตลอดแม้เปลี่ยนมือผ่านตลาด) — ตาราง item_origin (migrations/0026_item_origin.sql)
// แยกตารางจาก item_instances เพื่อไม่แตะคำสั่งบันทึก/โหลดอุปกรณ์เดิม · ยังไม่รัน migration = อ่านคืนว่าง/เขียนข้ามเงียบ ๆ ไม่กระทบเกม · ของที่ได้มาก่อนมีระบบนี้ = ไม่มีชื่อ (ไม่แสดง)
import type { PDb } from "./premiumStore";

/** ชื่อเจ้าของแรกของอุปกรณ์ทุกชิ้นที่ผู้เล่นคนนี้ถืออยู่ (id → ชื่อ) */
export async function loadOrigins(db: PDb, userId: string): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  try {
    const r = await db.prepare("SELECT o.id AS id, o.name AS name FROM item_origin o JOIN item_instances i ON i.id = o.id WHERE i.owner_id = ?").bind(userId).all<{ id: string; name: string }>();
    for (const x of r.results) out.set(x.id, x.name);
  } catch { /* ยังไม่มีตาราง = ไม่มีข้อมูล */ }
  return out;
}

/** บันทึกชื่อเจ้าของแรก (INSERT OR IGNORE: ชิ้นเดิมไม่ถูกทับ) · คืน false = เขียนไม่ได้ (ไม่มีตาราง/ล้ม) ผู้เรียกทิ้งรายการได้ */
export async function saveOrigins(db: PDb, rows: [string, string][], now: number): Promise<boolean> {
  if (!rows.length) return true;
  try {
    await db.batch(rows.map(([id, name]) => db.prepare("INSERT OR IGNORE INTO item_origin (id, name, created_at) VALUES (?, ?, ?)").bind(id, name, now)));
    return true;
  } catch { return false; }
}
