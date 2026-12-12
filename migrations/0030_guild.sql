-- ระบบกิลด์ (ตารางใหม่ล้วน ไม่แตะตารางเดิม) — ผูกกับ "บัญชี" = characters.user_id เหมือน friendships
-- ไฟล์นี้ให้เจ้าของเกมตรวจก่อน แล้วรันเอง (ผู้ช่วยไม่ได้รัน) · ฟีเจอร์ปิดอยู่ (GUILD_ENABLED=false) ตารางว่างไว้ก่อนได้
-- guilds: 1 แถวต่อกิลด์ · ชื่อไม่ซ้ำไม่สนตัวพิมพ์ (UNIQUE COLLATE NOCASE) · leader = บัญชีหัวหน้า
-- guild_members: 1 บัญชีอยู่ได้ 1 กิลด์ (PRIMARY KEY user_id) · role = leader | officer | member · ลบตัวละคร/ยุบกิลด์ → แถวหายเอง (ON DELETE CASCADE)
-- guild_invites: คำเชิญรอตอบ (1 กิลด์ต่อ 1 ผู้ถูกเชิญ 1 แถว) · หมดอายุ 3 วัน: server ล้างตอนอ่าน (WHERE created_at < ?) ไม่มี cron
CREATE TABLE guilds (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL UNIQUE COLLATE NOCASE,
  leader     TEXT NOT NULL,
  notice     TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL
);
CREATE TABLE guild_members (
  user_id   TEXT PRIMARY KEY REFERENCES characters (user_id) ON DELETE CASCADE,
  guild_id  TEXT NOT NULL REFERENCES guilds (id) ON DELETE CASCADE,
  role      TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('leader', 'officer', 'member')),
  joined_at INTEGER NOT NULL
);
CREATE INDEX idx_guild_members_guild ON guild_members (guild_id);
CREATE TABLE guild_invites (
  guild_id   TEXT NOT NULL REFERENCES guilds (id) ON DELETE CASCADE,
  user_id    TEXT NOT NULL REFERENCES characters (user_id) ON DELETE CASCADE,
  inviter    TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (guild_id, user_id)
);
CREATE INDEX idx_guild_invites_user ON guild_invites (user_id, created_at);
