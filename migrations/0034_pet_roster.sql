-- ระบบสัตว์เลี้ยงแบบเต็ม (หลายตัว/ความอิ่ม/ความสนิท/อาหาร) — shared/petSystemConfig.ts (ตารางใหม่ล้วน ไม่แตะตารางเดิม)
-- 1 แถว = สัตว์ 1 ตัวของบัญชี (user_id = บัญชี ใช้ร่วมทุกตัวละคร) · ออกมาข้างนอกได้ทีละตัว (ดัชนีเฉพาะส่วนกันซ้ำ)
CREATE TABLE IF NOT EXISTS pet_roster (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     TEXT NOT NULL,
  kind        TEXT NOT NULL,                                   -- id ใน shared/data/pets.json
  name        TEXT NOT NULL DEFAULT '',
  hunger      INTEGER NOT NULL DEFAULT 100 CHECK (hunger BETWEEN 0 AND 100),
  level       INTEGER NOT NULL DEFAULT 1 CHECK (level >= 1),
  exp         INTEGER NOT NULL DEFAULT 0 CHECK (exp >= 0),
  is_out      INTEGER NOT NULL DEFAULT 0 CHECK (is_out IN (0, 1)),
  auto_pick   INTEGER NOT NULL DEFAULT 1 CHECK (auto_pick IN (0, 1)),
  range_idx   INTEGER NOT NULL DEFAULT 1 CHECK (range_idx BETWEEN 0 AND 2),
  rar_mask    INTEGER NOT NULL DEFAULT 63 CHECK (rar_mask BETWEEN 0 AND 63),
  day         INTEGER NOT NULL DEFAULT 0,                      -- วัน (เวลาไทย) ของตัวนับวันนี้
  day_items   INTEGER NOT NULL DEFAULT 0,
  total_items INTEGER NOT NULL DEFAULT 0,
  expires_at  INTEGER NOT NULL DEFAULT 0,                      -- 0 = ไม่หมดอายุ (ms epoch)
  created_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_pet_roster_user ON pet_roster (user_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_pet_roster_one_out ON pet_roster (user_id) WHERE is_out = 1;

-- อาหารสัตว์ของบัญชี (id อาหารจาก shared/petSystemConfig.ts) · ห้ามติดลบ
CREATE TABLE IF NOT EXISTS pet_food (
  user_id TEXT NOT NULL,
  food    TEXT NOT NULL,
  count   INTEGER NOT NULL DEFAULT 0 CHECK (count >= 0),
  PRIMARY KEY (user_id, food)
);

-- ช่องสัตว์ที่ปลดล็อกเพิ่ม (เกินช่องเริ่มต้น PET_SLOTS_BASE · สูงสุดรวม PET_SLOTS_MAX)
CREATE TABLE IF NOT EXISTS pet_account (
  user_id     TEXT PRIMARY KEY,
  extra_slots INTEGER NOT NULL DEFAULT 0 CHECK (extra_slots BETWEEN 0 AND 2)
);
