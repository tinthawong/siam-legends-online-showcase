-- กาชาการ์ด (shared/cardGacha.ts · แพ็ก card_gacha 2026-11-12) · ต่อตัวละคร (ผู้ใช้เลือก 2026-11-12)
-- card_gacha = JSON {b: ตัวนับการันตี/การ์ดเด่นแยกตู้, day/dn: โควต้าตู้เบี้ยรายวัน, h: ประวัติ, eq: ช่องการ์ดกาชา 6 ตำแหน่ง}
-- ดาวฝังสมุด/ผงการ์ดใช้ characters.card_book เดิม (migration 0056) · การ์ดอยู่ในตาราง inventory เหมือนการ์ดมอน
ALTER TABLE characters ADD COLUMN card_gacha TEXT;

-- log ทุกการสุ่ม (ตู้ ผล ตัวนับก่อน/หลัง) และใส่/ถอด · req ไม่ซ้ำ (กันยิงซ้ำ)
CREATE TABLE IF NOT EXISTS card_gacha_log (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  req        TEXT UNIQUE,
  user_id    TEXT NOT NULL,
  name       TEXT NOT NULL,
  op         TEXT NOT NULL,
  banner     TEXT,
  cost       INTEGER NOT NULL DEFAULT 0,
  detail     TEXT,
  at         INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS card_gacha_log_user ON card_gacha_log (user_id, at);
