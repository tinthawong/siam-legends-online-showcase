-- ระบบลงยันต์ (shared/yantraConfig.ts · แพ็ก blacksmith_pack 2 · 2026-11-09)
-- ต่อบัญชี: pity = จำนวนครั้งที่สุ่มแล้วไม่ได้ล้ำค่า/ตำนาน (การันตีครั้งที่ 150) · buy_day/buy_n = ซื้อผ้ายันต์วันไหน กี่ผืน (thaiDayKey)
-- ยันต์ที่ลงแล้วเก็บใน item_instances.roll (ฟิลด์ y) ไม่ต้องมีตารางเพิ่ม
CREATE TABLE IF NOT EXISTS yantra_state (
  owner      TEXT PRIMARY KEY,
  pity       INTEGER NOT NULL DEFAULT 0,
  buy_day    INTEGER NOT NULL DEFAULT 0,
  buy_n      INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL DEFAULT 0
);
