-- ตีบวกสูงสุด +25 (ENHANCE_MAX · enhance.json maxLevel) แต่ตารางเดิม (0015) จำกัด CHECK enhance 0–10
-- = ตีติด +11 แล้วบันทึกไม่ได้ (CHECK constraint failed) ระบบย้อนกลับทุกครั้ง (ผู้ใช้แจ้ง 2026-10-23 "+11 กดไป 20 30 ทีไม่ติด")
-- SQLite แก้ CHECK ตรง ๆ ไม่ได้ → สร้างตารางใหม่ คัดลอกทุกแถวเหมือนเดิมทุกคอลัมน์ (ไม่แก้ข้อมูลผู้เล่น) แล้วสลับชื่อ + สร้าง index เดิม
CREATE TABLE item_instances_new (
  id         TEXT PRIMARY KEY,
  owner_id   TEXT NOT NULL,
  item       TEXT NOT NULL,
  enhance    INTEGER NOT NULL DEFAULT 0 CHECK (enhance BETWEEN 0 AND 25),
  slot       TEXT,
  created_at INTEGER NOT NULL,
  element    TEXT CHECK (element IS NULL OR element IN ('fire', 'water', 'wind', 'earth', 'light', 'dark')),
  roll       TEXT CHECK (roll IS NULL OR json_valid(roll))
);
INSERT INTO item_instances_new (id, owner_id, item, enhance, slot, created_at, element, roll)
  SELECT id, owner_id, item, enhance, slot, created_at, element, roll FROM item_instances;
DROP TABLE item_instances;
ALTER TABLE item_instances_new RENAME TO item_instances;
CREATE INDEX idx_item_instances_owner ON item_instances (owner_id);
CREATE UNIQUE INDEX uq_item_instances_slot ON item_instances (owner_id, slot) WHERE slot IS NOT NULL;
