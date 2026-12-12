-- แมพนัว (ผู้ใช้สั่ง 2026-10-31): คิลรายวันต่อตัวละคร · day = thaiDayKey (เลขวันเวลาไทย) · owner = user_id#created_at (charOwner)
-- server สร้างตารางเองด้วย CREATE TABLE IF NOT EXISTS ตอนใช้ครั้งแรก (MapRoom.arenaTable) ไฟล์นี้ไว้ให้ฐานใหม่มีตารางตั้งแต่แรก
CREATE TABLE IF NOT EXISTS arena_kills (day INTEGER NOT NULL, owner TEXT NOT NULL, name TEXT NOT NULL, kills INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, owner));
