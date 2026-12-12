// ระบบโปรไฟล์ผู้เล่น + อันดับ (เขียนเสร็จ · สวิตช์ปิดจนกว่าเจ้าของเกมสั่งเปิด)
// ข้อมูลอ่านจากตาราง characters เดิม (ไม่มีตารางใหม่) · migration แนะนำ: migrations_pending/0031_ranking_index.sql (index อย่างเดียว)
export const PROFILE_ENABLED = true;
export const RANKING_ENABLED = true;   // เปิดตามที่เจ้าของเกมสั่ง (มีผลเมื่อ deploy) · ปิดชั่วคราว = false

export const RANK_BOARDS = ["level", "power", "tower", "heart", "guild", "rebirth"] as const;   // rebirth = แท็บจุติ (แพ็ก rebirth_ui v2 · ไม่มีรางวัลรายสัปดาห์)
export type RankBoard = (typeof RANK_BOARDS)[number];
/** แถวในอันดับ (แสดงสูงสุดเท่านี้) */
export const RANK_TOP_N = 100;
/** แคชอันดับฝั่ง server (ms) — ทุกคนที่ขอใน 1 นาทีได้ผลชุดเดียวกัน ไม่ยิง D1 ซ้ำ */
export const RANK_CACHE_MS = 6 * 3_600_000;   // อันดับอัปเดตทุก 6 ชั่วโมง (ผู้ใช้สั่ง · ดีไซน์เดิม 10 นาที)
/** ขอได้ 10 ครั้ง / 10 วินาที ต่อคน (โปรไฟล์ + อันดับรวมกัน) */
export const PROFILE_RATE = { max: 10, windowMs: 10_000 };
/** อันดับ: ขอได้ 30 ครั้ง / 10 วินาที ต่อคน (กดสลับแท็บ/ตัวกรอง/พิมพ์ค้นหา) */
export const RANK_RATE = { max: 30, windowMs: 10_000 };
export const PROFILE_NAME_MAX = 16;

export const PROFILE_ERRORS = ["DISABLED", "BAD_REQUEST", "NOT_FOUND", "RATE_LIMITED", "BUSY", "HEART_SELF", "HEART_DONE", "HEART_LOW_LEVEL"] as const;
export type ProfileErrorCode = (typeof PROFILE_ERRORS)[number];
