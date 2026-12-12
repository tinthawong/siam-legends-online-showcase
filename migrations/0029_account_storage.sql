-- คลังฝากของรวมของบัญชี (ใช้ร่วมทุกตัวละครในไอดีเดียวกัน) — shared/storageConfig.ts · server/src/storageStore.ts
-- ตารางใหม่ล้วน ไม่แตะตารางเดิม · ไม่รัน = คลังแสดง ready=false (ฝาก/เบิกไม่ได้ ส่วนอื่นของเกมไม่กระทบ)
-- ผูกกับ user_id ของบัญชี (ตัวเดียวกับ characters.user_id) ไม่ผูกกับช่องตัวละคร จึงไม่ถูกสลับตอนเปลี่ยนตัวละคร
-- รันแล้วให้ย้ายไฟล์ไป migrations/

CREATE TABLE IF NOT EXISTS account_storage (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    TEXT NOT NULL,
  kind       TEXT NOT NULL CHECK (kind IN ('stack', 'gear')),
  item       TEXT NOT NULL,                       -- key ใน shared/items.ts
  qty        INTEGER NOT NULL CHECK (qty > 0),    -- อุปกรณ์ = 1
  inst       TEXT,                                -- อุปกรณ์: JSON {item, enhance, element, roll, origin} (รูปแบบเดียวกับ market_listings.inst)
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_account_storage_user ON account_storage (user_id);
-- ของซ้อนกอง 1 ชนิด = 1 แถวต่อบัญชี
CREATE UNIQUE INDEX IF NOT EXISTS uq_account_storage_stack ON account_storage (user_id, item) WHERE kind = 'stack';

-- ตัวกันพัง batch (INSERT NULL ลงคอลัมน์ NOT NULL = ทั้ง batch ย้อนกลับ) แบบเดียวกับ market_guard
CREATE TABLE IF NOT EXISTS storage_guard (ok INTEGER NOT NULL);
