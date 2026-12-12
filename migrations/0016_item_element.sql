-- ธาตุของอาวุธ (ม้วนคาถาธาตุ): เก็บเป็นคุณสมบัติของ instance อาวุธ ติดชิ้นนั้นตลอด (ถอด/สวม/ย้ายกระเป๋าไม่หาย)
-- เพิ่มคอลัมน์เดียว ไม่แตะข้อมูลเดิม: แถวเดิมทุกแถว = NULL = ไร้ธาตุ
-- ค่าที่ใส่ได้ตามชนิดใน shared/elementConfig.ts (ไฟ น้ำ ลม ดิน แสง มืด) · server ตัดสินและเขียนผ่านคำสั่งเฉพาะ (gearStore.elementStatement)
-- save() รอบ 30 วินาทีไม่เขียนคอลัมน์นี้ทับ (เหมือน enhance) · ต้องรันก่อนเปิดเซิร์ฟเวอร์ที่ใช้ branch นี้: ผู้ช่วยไม่ได้รัน ให้เจ้าของเกมสำรอง .wrangler\state แล้วรัน npm run db:migrate เอง

ALTER TABLE item_instances ADD COLUMN element TEXT CHECK (element IS NULL OR element IN ('fire', 'water', 'wind', 'earth', 'light', 'dark'));
