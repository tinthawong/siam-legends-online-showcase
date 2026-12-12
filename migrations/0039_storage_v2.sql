-- คลังฝากของ v2: ขยายช่อง + เบี้ยในคลัง + ป้ายผู้ฝาก — shared/storageConfig.ts · server/src/storageStore.ts
-- ต้องรัน 0029_account_storage.sql ก่อน (ตาราง account_storage) · ไม่รันไฟล์นี้ = ฝาก/เบิกของใช้ได้เหมือนเดิม แต่ขยายช่อง/ฝากเบี้ยไม่ได้ (server ตอบ NOT_READY)
-- ALTER TABLE ADD COLUMN รันซ้ำไม่ได้ (error "duplicate column") → รันครั้งเดียว · รันแล้วให้ย้ายไฟล์ไป migrations/

-- ข้อมูลต่อคลัง: owner = รหัสเจ้าของเดียวกับ account_storage.user_id (คลังรวม = userId · คลังตัวละคร = userId#ช่อง)
CREATE TABLE IF NOT EXISTS storage_meta (
  owner TEXT PRIMARY KEY,
  extra INTEGER NOT NULL DEFAULT 0 CHECK (extra >= 0),   -- ช่องที่ขยายเพิ่ม
  bei   INTEGER NOT NULL DEFAULT 0 CHECK (bei >= 0)      -- เบี้ยที่ฝากไว้
);

-- ป้ายผู้ฝาก (ตัวละครที่ฝากล่าสุด): อาชีพ (muay/twinblade/gun/mage) + ชื่อตัวละคร — แถวเก่าเป็น NULL (ไม่มีป้าย)
ALTER TABLE account_storage ADD COLUMN by_cls TEXT;
ALTER TABLE account_storage ADD COLUMN by_name TEXT;
