-- ชื่อเจ้าของแรกของอุปกรณ์รายชิ้น — ยังไม่รัน (รอผู้ใช้สั่ง) · โค้ดทุกจุดจับ error ตารางไม่มี = ไม่แสดงชื่อเจ้าของ ไม่กระทบเกม
-- id = รหัสอุปกรณ์ (item_instances.id) · name = ชื่อตัวละครที่ได้ชิ้นนั้นมาครั้งแรก (ดรอป/ซื้อร้าน/แจก) · เพิ่มอย่างเดียว ไม่แก้ตารางเดิม
CREATE TABLE IF NOT EXISTS item_origin (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
