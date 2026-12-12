-- ตลาดผู้เล่น — ยังไม่รัน (รอผู้ใช้สั่ง) · โค้ดทุกจุดจับ error ตารางไม่มี = ตลาดปิดเงียบ ๆ ไม่กระทบเกม
-- รายการขาย: kind stack (ของซ้อนกอง · qty = จำนวนที่เหลือ) / gear (อุปกรณ์ชิ้นเดียว · inst = JSON {item,enhance,element,roll}) · ราคาเป็นเบี้ยต่อชิ้น
CREATE TABLE IF NOT EXISTS market_listings (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  seller_id  TEXT NOT NULL,
  seller     TEXT NOT NULL,
  kind       TEXT NOT NULL,
  item       TEXT NOT NULL,
  cat        TEXT NOT NULL,
  qty        INTEGER NOT NULL,
  qty0       INTEGER NOT NULL,
  price      INTEGER NOT NULL,
  inst       TEXT,
  q          INTEGER NOT NULL DEFAULT 0,
  tier       INTEGER NOT NULL DEFAULT 0,
  cls        TEXT,
  el         TEXT,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  status     TEXT NOT NULL DEFAULT 'active'      -- active | sold | cancelled | expired
);
CREATE INDEX IF NOT EXISTS idx_market_active ON market_listings (status, cat, price);
CREATE INDEX IF NOT EXISTS idx_market_item ON market_listings (item, status, price);
CREATE INDEX IF NOT EXISTS idx_market_seller ON market_listings (seller_id, status);

-- กล่องจดหมาย: sale = เงินจากการขาย (หักภาษีแล้ว) · return = ไอเทมคืน (หมดเวลา/ยกเลิก) · รับแล้ว claimed = 1
CREATE TABLE IF NOT EXISTS market_mail (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    TEXT NOT NULL,
  kind       TEXT NOT NULL,
  item       TEXT,
  qty        INTEGER NOT NULL DEFAULT 0,
  inst       TEXT,
  money      INTEGER NOT NULL DEFAULT 0,
  note       TEXT,
  created_at INTEGER NOT NULL,
  claimed    INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_market_mail_user ON market_mail (user_id, claimed);

-- ประวัติการซื้อขาย (ใช้หาราคากลาง 7 วัน + หน้า "ประวัติการค้า")
CREATE TABLE IF NOT EXISTS market_sales (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  item       TEXT NOT NULL,
  qty        INTEGER NOT NULL,
  unit       INTEGER NOT NULL,
  buyer_id   TEXT NOT NULL,
  seller_id  TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_market_sales_item ON market_sales (item, created_at);
CREATE INDEX IF NOT EXISTS idx_market_sales_buyer ON market_sales (buyer_id, created_at);
CREATE INDEX IF NOT EXISTS idx_market_sales_seller ON market_sales (seller_id, created_at);

-- ตัวกันพัง: INSERT NULL ตั้งใจให้ล้ม → D1 batch ย้อนกลับทั้งชุด (ใช้ตอนเงื่อนไขซื้อ/ลงขายไม่ผ่านกลางทาง)
CREATE TABLE IF NOT EXISTS market_guard (ok INTEGER NOT NULL);
