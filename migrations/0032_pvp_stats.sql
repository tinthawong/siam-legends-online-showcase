-- คะแนนดวล PVP (ตารางใหม่ล้วน ไม่แตะตารางเดิม) — ผูกกับ "บัญชี" = characters.user_id
-- ไฟล์นี้ให้เจ้าของเกมตรวจก่อนแล้วรันเอง (ผู้ช่วยไม่ได้รัน) · ฟีเจอร์ปิดอยู่ (PVP_ENABLED=false) · ไม่รัน = ดวลได้ แต่ไม่บันทึกคะแนน/อันดับ
-- rating = Elo (เริ่ม 1000) · ลบตัวละคร → แถวหายเอง (ON DELETE CASCADE)
CREATE TABLE pvp_stats (
  user_id TEXT PRIMARY KEY REFERENCES characters (user_id) ON DELETE CASCADE,
  rating  INTEGER NOT NULL DEFAULT 1000,
  wins    INTEGER NOT NULL DEFAULT 0 CHECK (wins >= 0),
  losses  INTEGER NOT NULL DEFAULT 0 CHECK (losses >= 0),
  draws   INTEGER NOT NULL DEFAULT 0 CHECK (draws >= 0),
  updated_at INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_pvp_stats_rating ON pvp_stats (rating DESC);
