-- ดัชนีสำหรับอันดับเลเวล (ORDER BY level DESC, exp DESC LIMIT 50 + นับอันดับของตัวเอง) — เพิ่มดัชนีล้วน ไม่แตะข้อมูล
-- ไฟล์นี้ให้เจ้าของเกมตรวจก่อนแล้วรันเอง (ผู้ช่วยไม่ได้รัน) · ฟีเจอร์ปิดอยู่ (RANKING_ENABLED=false) ไม่รันก็ไม่พัง แค่อ่านช้ากว่า
CREATE INDEX IF NOT EXISTS idx_characters_rank ON characters (level DESC, exp DESC);
