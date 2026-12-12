-- ศึกชิงเมือง (สงครามกิลด์ 10 ต่อ 10 · guild_siege_pack 2026-12-07 · shared/guildSiege.ts · server/src/chat/gsHub.ts)
-- server สร้างตารางเองถ้ายังไม่มี (server/src/gsStore.ts) ไฟล์นี้มีไว้ให้ฐานใหม่ตรงกัน · ไม่แตะตารางเดิม
-- รายชื่อตัวแทนต่อสัปดาห์ต่อกิลด์ (main/subs = JSON uid) · เจ้าเมืองลงชื่อฟอร์มเดียวกัน = รายชื่อฝ่ายป้องกัน
CREATE TABLE IF NOT EXISTS gs_reg (
  week     INTEGER NOT NULL,
  guild_id TEXT NOT NULL,
  name     TEXT NOT NULL,
  main     TEXT NOT NULL,
  subs     TEXT NOT NULL,
  avg      REAL NOT NULL DEFAULT 0,
  by_uid   TEXT NOT NULL,
  at       INTEGER NOT NULL,
  PRIMARY KEY (week, guild_id)
);
-- ล็อกผู้เล่นต่อสัปดาห์: ลงชื่อได้กิลด์เดียว ตัวละครเดียวต่อบัญชี (ck = user_id#created_at) · ถอดชื่อออกแล้วล็อกยังอยู่
CREATE TABLE IF NOT EXISTS gs_lock (
  week     INTEGER NOT NULL,
  user_id  TEXT NOT NULL,
  guild_id TEXT NOT NULL,
  ck       TEXT NOT NULL,
  at       INTEGER NOT NULL,
  PRIMARY KEY (week, user_id)
);
-- สถานะสัปดาห์ (JSON: สายแข่ง รอบที่เริ่มแล้ว ศึกวันอาทิตย์ แมตช์ที่สร้างแล้วพร้อมรายชื่อ)
CREATE TABLE IF NOT EXISTS gs_week (
  week       INTEGER PRIMARY KEY,
  data       TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
-- เจ้าเมืองปัจจุบัน (1 แถว k = 'main' · guild_id NULL = ยังไม่มี)
CREATE TABLE IF NOT EXISTS gs_city (
  k          TEXT PRIMARY KEY,
  guild_id   TEXT,
  name       TEXT,
  since      INTEGER NOT NULL DEFAULT 0,
  updated_at INTEGER NOT NULL
);
-- ประวัติเจ้าเมืองรายสัปดาห์
CREATE TABLE IF NOT EXISTS gs_owner_log (
  week     INTEGER PRIMARY KEY,
  guild_id TEXT,
  name     TEXT,
  prev_id  TEXT,
  reason   TEXT NOT NULL,
  at       INTEGER NOT NULL
);
-- ผู้เล่นต่อตัวละคร (ck): เหรียญศึก + data JSON (ได้สัปดาห์นี้ ฉายาผู้พิชิตเมือง/ขุนศึก)
CREATE TABLE IF NOT EXISTS gs_player (
  ck         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL,
  coins      INTEGER NOT NULL DEFAULT 0,
  data       TEXT NOT NULL DEFAULT '{}',
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_gs_player_user ON gs_player (user_id);
-- ต่อบัญชี: โควตาร้านรายสัปดาห์ ของครั้งเดียว กล่องคลังเมืองรายวัน (สลับตัวละครแล้วไม่ได้เพิ่ม)
CREATE TABLE IF NOT EXISTS gs_account (
  user_id    TEXT PRIMARY KEY,
  data       TEXT NOT NULL DEFAULT '{}',
  updated_at INTEGER NOT NULL
);
-- ประวัติแมตช์ (inst = ห้อง)
CREATE TABLE IF NOT EXISTS gs_matches (
  inst       TEXT PRIMARY KEY,
  match_id   TEXT NOT NULL,
  week       INTEGER NOT NULL,
  mode       TEXT NOT NULL,
  red        TEXT,
  blue       TEXT,
  winner     TEXT NOT NULL,
  reason     TEXT NOT NULL,
  data       TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  ended_at   INTEGER NOT NULL
);
-- สาส์นอวยพรกิลด์ (ทั้งกิลด์ EXP +20% ถึงเวลา until)
CREATE TABLE IF NOT EXISTS gs_bless (
  guild_id TEXT PRIMARY KEY,
  until    INTEGER NOT NULL
);
