// ระบบเพื่อน — ค่าตั้งทั้งหมดอยู่ที่นี่ที่เดียว (server บังคับทุกข้อ client ใช้ไฟล์นี้แค่แสดงผล/เตือนล่วงหน้า)
// เพื่อนผูกกับ "บัญชี" (Supabase user id = characters.user_id, 1 บัญชี = 1 ตัวละคร) ตัวเดียวกับที่ปาตี้/บล็อก/แชทใช้

/**
 * สวิตช์ฝั่ง server (ค่าเริ่มต้นปิด): ปิด = ทุกข้อความ friend_* ตอบ friend_error DISABLED สุภาพ ๆ และไม่แตะ D1 เลย (ไม่โหลด ไม่เขียน ไม่ลบ)
 * เป็นค่าคงที่ที่ build เข้าโค้ด: เปลี่ยนแล้วต้อง deploy ใหม่ · ฝั่ง client เปิดด้วย ?friends=1 (client/src/ui/friendsFlag.ts)
 */
export const FRIENDS_ENABLED = true;

export const FRIEND_MAX = 50;                                   // เพื่อน (accepted) สูงสุดต่อคน
export const FRIEND_OUTGOING_MAX = 20;                          // คำขอค้างที่ "ส่งออก" สูงสุดต่อคน
export const FRIEND_REQUEST_RATE = { max: 10, windowMs: 60_000 };   // ส่งคำขอ (นับทุกความพยายาม) ต่อผู้เล่น
export const FRIEND_REQUEST_TTL_MS = 14 * 86_400_000;           // คำขอค้างหมดอายุ 14 วัน (ล้างตอนอ่าน ไม่มี cron)
export const FRIEND_ID_MAX_LEN = 64;                            // ความยาว id ที่ยอมรับจาก client (uuid 36)

export const FRIEND_ERRORS = [
  "DISABLED", "BAD_REQUEST", "NOT_FOUND", "SELF", "ALREADY_FRIENDS", "ALREADY_SENT", "FRIEND_LIMIT", "TARGET_FRIEND_LIMIT",
  "OUTGOING_LIMIT", "RATE_LIMITED", "NO_REQUEST", "NOT_FRIENDS", "BUSY",
] as const;
export type FriendErrorCode = (typeof FRIEND_ERRORS)[number];
