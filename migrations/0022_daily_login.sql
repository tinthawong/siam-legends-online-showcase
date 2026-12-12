-- รางวัลล็อกอินรายวัน 30 วัน — shared/dailyLogin.ts
-- ไม่มีคอลัมน์ = ฟีเจอร์ปิดเงียบ ๆ (server อ่านแบบ try/catch) · รันแล้วให้ย้ายไป migrations/
-- เพิ่ม 2 คอลัมน์ ไม่แตะข้อมูลเดิม: login_claims = จำนวนวันที่รับแล้ว · login_last = เลขวัน (ไทย) ที่รับล่าสุด (0 = ยังไม่เคยรับ)

ALTER TABLE characters ADD COLUMN login_claims INTEGER NOT NULL DEFAULT 0;
ALTER TABLE characters ADD COLUMN login_last INTEGER NOT NULL DEFAULT 0;
