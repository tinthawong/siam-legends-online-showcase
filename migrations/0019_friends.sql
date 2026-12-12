-- ระบบเพื่อน (ตารางใหม่ล้วน ไม่แตะตารางเดิม) — ผูกกับ "บัญชี" = characters.user_id (1 บัญชี = 1 ตัวละคร) ตัวเดียวกับที่ปาตี้/บล็อกแชทใช้
-- ไฟล์นี้ให้เจ้าของเกมตรวจก่อน แล้วรันเอง (ผู้ช่วยไม่ได้รัน) · ฟีเจอร์ปิดอยู่ (FRIENDS_ENABLED=false) ตารางว่างไว้ก่อนได้
-- 1 แถวต่อ 1 คู่ (normalize: a_id < b_id เสมอ) · status pending = คำขอรอตอบ (requester = ผู้ส่ง) · accepted = เป็นเพื่อนกันแล้ว
-- ลบตัวละคร (แถวใน characters) → แถวเพื่อนของคนนั้นถูกลบตามอัตโนมัติ (ON DELETE CASCADE) และตอนอ่านรายชื่อ server ล้างแถวกำพร้าซ้ำอีกชั้น
-- คำขอหมดอายุ 14 วัน: server ล้างตอนอ่าน (WHERE status='pending' AND created_at < ?) ไม่มี cron
CREATE TABLE friendships (
  a_id        TEXT NOT NULL REFERENCES characters (user_id) ON DELETE CASCADE,
  b_id        TEXT NOT NULL REFERENCES characters (user_id) ON DELETE CASCADE,
  requester   TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted')),
  created_at  INTEGER NOT NULL,
  accepted_at INTEGER,
  PRIMARY KEY (a_id, b_id),
  CHECK (a_id < b_id),
  CHECK (requester = a_id OR requester = b_id)
);
-- a_id นำหน้าอยู่ใน PRIMARY KEY แล้ว · b_id ค้นหาฝั่งหลัง · requester ใช้นับคำขอส่งออก/ดึงคำขอเข้า
CREATE INDEX idx_friendships_b ON friendships (b_id, status);
CREATE INDEX idx_friendships_requester ON friendships (requester, status);
CREATE INDEX idx_friendships_created ON friendships (status, created_at);
