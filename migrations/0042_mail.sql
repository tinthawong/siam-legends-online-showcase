-- ระบบจดหมาย (ผู้ใช้สั่ง 2026-10-20 · shared/mailConfig.ts) · ของแนบ items = JSON [{item, qty, enhance?}]
CREATE TABLE IF NOT EXISTS mail (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL,
  tab TEXT NOT NULL DEFAULT 'sys',
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  sender TEXT NOT NULL DEFAULT 'ระบบ',
  sign TEXT,
  money INTEGER NOT NULL DEFAULT 0,
  items TEXT,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  read_at INTEGER,
  claimed_at INTEGER,
  deleted INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_mail_user ON mail (user_id, deleted, expires_at);
