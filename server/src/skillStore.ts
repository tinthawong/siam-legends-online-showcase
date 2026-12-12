// อ่าน/เขียนสกิลที่เรียนใน D1 (ขั้น B1) — เขียนด้วย db.batch (transaction เดียว ทั้งก้อนหรือไม่เลย) · แต่ละคำสั่งผูกตัวแปร ≤ 3 ตัว (เพดาน D1 = 100)
import type { D1Like } from "./gearStore";

export interface SkillLoaded { levels: Record<string, number>; spent: number }

export async function loadSkills(db: D1Like, userId: string): Promise<SkillLoaded> {
  const rows = await db.prepare("SELECT skill_id, level FROM character_skills WHERE user_id = ?").bind(userId).all<{ skill_id: string; level: number }>();
  const row = await db.prepare("SELECT skill_points_spent FROM characters WHERE user_id = ?").bind(userId).first<{ skill_points_spent: number }>();
  const levels: Record<string, number> = {};
  for (const r of rows.results) if (r.level > 0) levels[r.skill_id] = r.level;
  return { levels, spent: row?.skill_points_spent ?? 0 };
}

/** เรียน: เขียนระดับใหม่ + แต้มที่ใช้ไปรวมใหม่ในก้อนเดียว */
export function learnStatements(db: D1Like, userId: string, writes: { skill: string; level: number }[], newSpent: number) {
  const up = db.prepare("INSERT INTO character_skills (user_id, skill_id, level) VALUES (?, ?, ?) ON CONFLICT (user_id, skill_id) DO UPDATE SET level = excluded.level");
  return [
    ...writes.map((w) => up.bind(userId, w.skill, w.level)),
    db.prepare("UPDATE characters SET skill_points_spent = ? WHERE user_id = ?").bind(newSpent, userId),
  ];
}

/** เลือกสาย: เขียนแถวพิเศษ `path:<id>` ระดับ 1 ในตารางเดิม (ไม่มี migration · ไม่นับแต้ม) · รีเซ็ตลบแถวนี้เองพร้อมสกิลอื่น */
export function pathStatements(db: D1Like, userId: string, rowId: string) {
  return [db.prepare("INSERT INTO character_skills (user_id, skill_id, level) VALUES (?, ?, 1) ON CONFLICT (user_id, skill_id) DO UPDATE SET level = 1").bind(userId, rowId)];
}

/** รีเซ็ต: ลบทุกระดับ + แต้มที่ใช้ไป = 0 + เบี้ยคงเหลือ (ค่าสัมบูรณ์ เหมือนตีบวก) ในก้อนเดียว */
export function resetStatements(db: D1Like, userId: string, moneyAfter: number) {
  return [
    db.prepare("DELETE FROM character_skills WHERE user_id = ?").bind(userId),
    db.prepare("UPDATE characters SET skill_points_spent = 0, money = ? WHERE user_id = ?").bind(moneyAfter, userId),
  ];
}

/** ถอนสาย (ผู้ใช้สั่ง 2026-10-20 · ย้ายการเลือกสายไปขั้น 3 Lv100): ลบแถว path:<id> + สกิลของสาย แล้วตั้งแต้มที่ใช้ไปใหม่ (คืนแต้มที่ลงในสาย) ในก้อนเดียว */
export function pathRevokeStatements(db: D1Like, userId: string, rowIds: string[], newSpent: number) {
  const del = db.prepare("DELETE FROM character_skills WHERE user_id = ? AND skill_id = ?");
  return [
    ...rowIds.map((id) => del.bind(userId, id)),
    db.prepare("UPDATE characters SET skill_points_spent = ? WHERE user_id = ?").bind(newSpent, userId),
  ];
}
