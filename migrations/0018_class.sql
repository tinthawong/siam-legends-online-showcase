-- ระบบอาชีพ (ขั้น 1): อาชีพถาวรของตัวละคร · NULL = ยังไม่มีอาชีพ (ตัวละครเดิมทุกตัวเป็น NULL ไม่ต้องแปลงข้อมูล)
-- เพิ่มอย่างเดียว ไม่แก้/ลบข้อมูลเดิม · ค่าที่ใส่ได้ตรงกับ classes ในข้อมูลอุปกรณ์ (shared/classConfig.ts CLASS_IDS)
-- server เขียนผ่านคำสั่ง choose_class เท่านั้น (db.batch เดียว: UPDATE ... WHERE "class" IS NULL + ชุดเริ่มต้น) ไม่ผ่าน save() รอบ 30 วินาที
-- โค้ดที่ยังไม่ได้รัน migration นี้ไม่พัง: SELECT * ไม่มีคอลัมน์ = ถือเป็น NULL และสวิตช์ CLASS_SYSTEM_ENABLED ปิดอยู่จึงไม่มีการเขียน
-- ต้องรันก่อนเปิดสวิตช์ CLASS_SYSTEM_ENABLED (shared/classConfig.ts) · ผู้ช่วยไม่ได้รัน: ให้เจ้าของเกมสำรอง .wrangler\state แล้วรัน npm run db:migrate เอง

ALTER TABLE characters ADD COLUMN "class" TEXT CHECK ("class" IS NULL OR "class" IN ('muay', 'gun', 'mage', 'twinblade'));
