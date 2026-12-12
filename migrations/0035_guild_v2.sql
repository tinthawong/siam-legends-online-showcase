-- ระบบกิลด์ส่วนขยาย (ตามดีไซน์หน้ากิลด์) — shared/guild2.ts · ต้องรัน 0030_guild.sql ก่อน
-- เพิ่มคอลัมน์ให้ตารางกิลด์เดิม (ค่าเริ่มต้นทุกคอลัมน์ ไม่กระทบแถวเดิม) + ตารางใหม่ 4 ตาราง
-- ผู้อาวุโส = สมาชิกธรรมดาที่ elder = 1 (คอลัมน์ role ยังเป็น leader | officer | member ตามเดิม ไม่ต้องแก้ CHECK)
ALTER TABLE guilds ADD COLUMN emblem   INTEGER NOT NULL DEFAULT 0 CHECK (emblem BETWEEN 0 AND 7);
ALTER TABLE guilds ADD COLUMN approval INTEGER NOT NULL DEFAULT 0 CHECK (approval IN (0, 1));            -- 1 = ต้องอนุมัติใบสมัคร
ALTER TABLE guilds ADD COLUMN level    INTEGER NOT NULL DEFAULT 1 CHECK (level >= 1);
ALTER TABLE guilds ADD COLUMN exp      INTEGER NOT NULL DEFAULT 0 CHECK (exp >= 0);
ALTER TABLE guilds ADD COLUMN points   INTEGER NOT NULL DEFAULT 0 CHECK (points >= 0);                  -- แต้มกิลด์ (ใช้อัปเกรดสกิล)
ALTER TABLE guilds ADD COLUMN beads    INTEGER NOT NULL DEFAULT 0 CHECK (beads >= 0);                   -- เบี้ยที่บริจาครวม
ALTER TABLE guilds ADD COLUMN skills   TEXT    NOT NULL DEFAULT '0,0,0,0';                               -- ระดับสกิล 4 สาย (exp,drop,atk,hp)
ALTER TABLE guild_members ADD COLUMN elder     INTEGER NOT NULL DEFAULT 0 CHECK (elder IN (0, 1));
ALTER TABLE guild_members ADD COLUMN week      INTEGER NOT NULL DEFAULT 0;                               -- สัปดาห์ของ week_pts
ALTER TABLE guild_members ADD COLUMN week_pts  INTEGER NOT NULL DEFAULT 0;
ALTER TABLE guild_members ADD COLUMN day       INTEGER NOT NULL DEFAULT 0;                               -- วัน (05:00 เวลาไทย) ของ checked/donations
ALTER TABLE guild_members ADD COLUMN checked   INTEGER NOT NULL DEFAULT 0;
ALTER TABLE guild_members ADD COLUMN donations INTEGER NOT NULL DEFAULT 0;
ALTER TABLE guild_members ADD COLUMN seen      INTEGER NOT NULL DEFAULT 0;                               -- ออนไลน์ล่าสุด (ms)

-- ใบสมัคร (กิลด์แบบต้องอนุมัติ) · 1 กิลด์ต่อ 1 ผู้สมัคร 1 แถว · ยุบกิลด์/ลบตัวละคร → แถวหายเอง
CREATE TABLE guild_apps (
  guild_id   TEXT NOT NULL REFERENCES guilds (id) ON DELETE CASCADE,
  user_id    TEXT NOT NULL REFERENCES characters (user_id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (guild_id, user_id)
);
CREATE INDEX idx_guild_apps_user ON guild_apps (user_id);
-- ความคืบหน้าภารกิจรายวัน (kill / donate / dungeon) · checkin นับจาก guild_members.checked · claimed = รับรางวัลแล้ว
CREATE TABLE guild_quest (
  guild_id TEXT NOT NULL REFERENCES guilds (id) ON DELETE CASCADE,
  day      INTEGER NOT NULL,
  q        TEXT NOT NULL,
  cur      INTEGER NOT NULL DEFAULT 0 CHECK (cur >= 0),
  claimed  INTEGER NOT NULL DEFAULT 0 CHECK (claimed IN (0, 1)),
  PRIMARY KEY (guild_id, day, q)
);
-- ความเคลื่อนไหวล่าสุด (เก็บ ~50 แถวล่าสุดต่อกิลด์ ลบตอนเขียนใหม่)
CREATE TABLE guild_log (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id TEXT NOT NULL REFERENCES guilds (id) ON DELETE CASCADE,
  at       INTEGER NOT NULL,
  who      TEXT NOT NULL,
  text     TEXT NOT NULL
);
CREATE INDEX idx_guild_log_guild ON guild_log (guild_id, id);
-- ออกจากกิลด์เอง → เข้ากิลด์ใหม่ได้หลังครบ GUILD_LEAVE_COOLDOWN_MS (บันทึกเวลาที่ออก)
CREATE TABLE guild_left (
  user_id TEXT PRIMARY KEY REFERENCES characters (user_id) ON DELETE CASCADE,
  at      INTEGER NOT NULL
);
