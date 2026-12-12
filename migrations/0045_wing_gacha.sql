-- กาชาปีก (ผู้ใช้สั่ง 2026-10-21 · shared/wingGacha.ts): สถานะต่อตัวละคร (owner = charOwner "<user_id>#<created_at>")
-- state = JSON { pity, pulls, frags{ปีก: ชิ้นส่วน}, hist[] } · ปีกที่ได้แล้วบันทึกใน mall_log (product gacha_wing_<kind>) ไม่อยู่ที่นี่
-- สร้างตารางใหม่อย่างเดียว ไม่แตะข้อมูลเดิม
CREATE TABLE IF NOT EXISTS wing_gacha (
  owner      TEXT PRIMARY KEY,
  state      TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
