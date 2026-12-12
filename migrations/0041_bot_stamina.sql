-- สตามิน่าบอท + บอทออฟไลน์ (shared/botStamina.ts · ผู้ใช้สั่ง 2026-10-18) · 1 แถวต่อบัญชี
-- day = วันของสตามิน่า (รีเซ็ต 05:00 เวลาไทย) · used_ms = เวลา auto ที่ใช้ไปวันนี้
-- off_at = เวลาที่ออกเกมขณะเปิด auto (0 = ไม่มีบอทออฟไลน์ค้าง) · off = JSON แมพ/มอน/สตามิน่าที่เหลือ/ตัวกรองเก็บของ
-- ไม่รัน = ไม่จำกัดเวลาบอท และไม่มีบอทออฟไลน์ (server ตรวจว่ามีตารางก่อน)
CREATE TABLE IF NOT EXISTS bot_stamina (
  user_id TEXT PRIMARY KEY,
  day     INTEGER NOT NULL DEFAULT 0,
  used_ms INTEGER NOT NULL DEFAULT 0,
  off_at  INTEGER NOT NULL DEFAULT 0,
  off     TEXT
);
