-- ฝังการ์ดลงสมุดมอน (แพ็ก card_book_embed 2026-11-04 · shared/cardBook.ts · server/src/cardBookServer.ts)
-- สถานะต่อตัวละคร = คอลัมน์ใน characters (ติดตัวละครตอนสลับช่อง/เก็บตู้ char_vault เหมือนคอลัมน์อื่น)
--   JSON {"s":{card id: ดาว 1-5},"d":ผงการ์ด,"x":exp สมุด,"l":[การ์ดที่ล็อกในสมุด],"c":[การ์ดที่ยืนยันฝังครั้งแรกแล้ว],"t":1 เห็นคำแนะนำแล้ว}
--   NULL = ยังไม่เคยใช้ (ว่าง) · เขียนพร้อมจำนวนการ์ดในกระเป๋าใน batch เดียวทุกครั้งที่ฝัง/ย่อย/แลก
ALTER TABLE characters ADD COLUMN card_book TEXT;
-- บันทึกการฝัง/ย่อย/แลก (op: embed / embed_all / dust / dust_extra / buy) · detail = JSON สิ่งที่ใช้/ได้ · ไว้ตรวจย้อนหลัง
CREATE TABLE IF NOT EXISTS card_book_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT '',
  op TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '{}',
  dust_after INTEGER NOT NULL DEFAULT 0,
  at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS card_book_log_user ON card_book_log (user_id, at);
