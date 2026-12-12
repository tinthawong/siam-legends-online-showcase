-- ระบบดวล 1v1 จัดอันดับ (สนามดวล · duel_1v1_pack 2026-12-03 · shared/duelRanked.ts)
-- 1 แถวต่อบัญชี (user_id) · points/tier/season แยกคอลัมน์ไว้เรียงอันดับ · ที่เหลือ (สถิติ ชนะติดกัน รอบ/เหรียญรายวัน คู่ล่าสุด) อยู่ใน data (JSON)
-- server สร้างตารางเองถ้ายังไม่มี (server/src/rdStore.ts) ไฟล์นี้มีไว้ให้ฐานใหม่ตรงกัน
CREATE TABLE IF NOT EXISTS duel_ranked (
  user_id    TEXT PRIMARY KEY,
  points     INTEGER NOT NULL DEFAULT 1000,
  tier       INTEGER NOT NULL DEFAULT 2,
  season     INTEGER NOT NULL DEFAULT 1,
  data       TEXT NOT NULL DEFAULT '{}',
  updated_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_duel_ranked_season_points ON duel_ranked (season, points DESC);
-- ประวัติแมตช์ (ไว้ตรวจย้อนหลัง/กันโกงฟาร์มแต้ม)
CREATE TABLE IF NOT EXISTS duel_matches (
  id         TEXT PRIMARY KEY,
  red        TEXT NOT NULL,
  blue       TEXT NOT NULL,
  map        TEXT NOT NULL,
  ranked     INTEGER NOT NULL,
  winner     TEXT,
  score      TEXT NOT NULL,
  reason     TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  ended_at   INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_duel_matches_red ON duel_matches (red, ended_at);
CREATE INDEX IF NOT EXISTS idx_duel_matches_blue ON duel_matches (blue, ended_at);
