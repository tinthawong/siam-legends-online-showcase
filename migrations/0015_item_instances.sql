-- อุปกรณ์แบบ item-instance (ระบบตีบวก ขั้น A): อุปกรณ์ทุกชิ้นเป็นแถวของตัวเอง มีระดับตีบวก (enhance) และช่องที่สวม
-- เพิ่มอย่างเดียว ไม่ลบ/แก้ข้อมูลเดิม: inventory (จำนวนต่อชนิด) และ characters.equip (JSON) ยังอยู่ครบ
-- การแปลงข้อมูลเดิมเป็น instance ทำในโค้ดตอนผู้เล่นเข้าเกมครั้งแรก (server/src/gearStore.ts convertLegacy) แล้วตั้ง gear_v = 1
-- characters.equip ยังถูกเขียนต่อเป็นสำเนา (ย้อนกลับได้) ไฟล์นี้ให้เจ้าของเกมตรวจ สำรอง .wrangler\state แล้วรันเองด้วย npm run db:migrate (ผู้ช่วยไม่ได้รัน)

ALTER TABLE characters ADD COLUMN gear_v INTEGER NOT NULL DEFAULT 0;   -- 0 = ยังเป็นข้อมูลเดิม, 1 = แปลงเป็น instance แล้ว

CREATE TABLE item_instances (
  id         TEXT PRIMARY KEY,                                          -- สุ่ม 16 ตัว (ของแปลงจากเดิม: lg:<user>:<ชนิด>:<ลำดับ|eq:ช่อง> กำหนดได้ ซ้ำกี่ครั้งก็ได้ชุดเดิม)
  owner_id   TEXT NOT NULL,                                             -- = characters.user_id
  item       TEXT NOT NULL,                                             -- key ใน shared/items.ts
  enhance    INTEGER NOT NULL DEFAULT 0 CHECK (enhance BETWEEN 0 AND 10),
  slot       TEXT,                                                      -- NULL = กระเป๋า · มีค่า = สวมช่องนั้น (shared/equipment.ts SLOTS)
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_item_instances_owner ON item_instances (owner_id);
CREATE UNIQUE INDEX uq_item_instances_slot ON item_instances (owner_id, slot) WHERE slot IS NOT NULL;   -- 1 ช่อง = 1 ชิ้น
