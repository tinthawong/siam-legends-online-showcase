-- ระบบสกิล ขั้น B1: ระดับสกิลที่เรียน + แต้มสกิลที่ใช้ไป · เพิ่มอย่างเดียว ไม่แตะข้อมูลเดิม (ตัวละครเดิมทุกตัว skill_points_spent = 0, ไม่มีแถวใน character_skills)
-- แต้มคงเหลือไม่เก็บ: คำนวณจากเลเวล (shared/skillRules.ts skillPointsTotal) − skill_points_spent
-- server เขียนทันทีตอนยืนยันเรียน/รีเซ็ต (db.batch = transaction เดียว) ไม่ผ่าน save() รอบ 30 วินาที (saveDiff ไม่เขียนคอลัมน์นี้ทับ)
-- ต้องรันก่อนเปิดสวิตช์ SKILL_LEARN_ENABLED (shared/skillConfig.ts) · ผู้ช่วยไม่ได้รัน: ให้เจ้าของเกมสำรอง .wrangler\state แล้วรัน npm run db:migrate เอง (local เท่านั้น)

ALTER TABLE characters ADD COLUMN skill_points_spent INTEGER NOT NULL DEFAULT 0;

CREATE TABLE character_skills (
  user_id  TEXT NOT NULL,                                   -- = characters.user_id
  skill_id TEXT NOT NULL,                                   -- id ใน shared/data/skills.json ส่วน learnable
  level    INTEGER NOT NULL CHECK (level BETWEEN 1 AND 99), -- ระดับที่เรียน (ไม่เก็บแถวระดับ 0)
  PRIMARY KEY (user_id, skill_id)
);
