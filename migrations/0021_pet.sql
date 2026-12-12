-- สัตว์เลี้ยง (เก็บของอัตโนมัติ) — ออกแบบใน docs/pet-system.md
-- รันแล้วให้ย้ายไฟล์ไป migrations/ · โค้ดฝั่ง server อ่านคอลัมน์นี้แบบ try/catch: DB ที่ยังไม่มีคอลัมน์ = ไม่มีใครมีสัตว์เลี้ยง (ไม่พัง)
-- เพิ่มคอลัมน์เดียว ไม่แตะข้อมูลเดิม: แถวเดิมทุกแถว = NULL = ไม่มีสัตว์เลี้ยง · ค่า = รหัสสัตว์ใน shared/data/pets.json (เช่น 'pet_01')

ALTER TABLE characters ADD COLUMN pet TEXT;
ALTER TABLE characters ADD COLUMN pet_name TEXT;   -- ชื่อสัตว์เลี้ยงที่ผู้เล่นตั้งเอง (ว่าง = ใช้ชื่อเริ่มต้นของสัตว์)
