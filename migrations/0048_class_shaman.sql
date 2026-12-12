-- อาชีพหมอผี (shaman · ผู้ใช้สั่ง 2026-10-28): migration 0018 ตั้ง CHECK คอลัมน์ class ไว้แค่ 4 อาชีพ → GM /class shaman บันทึกไม่ได้ (CHECK constraint failed)
-- SQLite แก้ CHECK ตรง ๆ ไม่ได้ → สลับคอลัมน์แบบ 0038 (ไม่สร้างตารางใหม่ ไม่แตะตารางที่อ้าง characters) · ค่าอาชีพเดิมคัดลอกครบทุกแถว
ALTER TABLE characters ADD COLUMN class2 TEXT CHECK (class2 IS NULL OR class2 IN ('muay', 'gun', 'mage', 'twinblade', 'shaman'));
UPDATE characters SET class2 = "class" WHERE 1 = 1;
ALTER TABLE characters DROP COLUMN "class";
ALTER TABLE characters RENAME COLUMN class2 TO "class";
