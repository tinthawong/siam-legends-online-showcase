// ระบบกิลด์ — ค่าตั้งทั้งหมดอยู่ที่นี่ที่เดียว (server บังคับทุกข้อ client ใช้แสดง/ตรวจเบื้องต้น)
// กิลด์ผูกกับ "บัญชี" (characters.user_id · 1 บัญชี = 1 ตัวละครที่เล่นอยู่) เหมือนเพื่อน/ปาร์ตี้ · 1 บัญชีอยู่ได้ 1 กิลด์
// สถานะ: เขียนครบแล้วแต่ **ปิดสวิตช์** (GUILD_ENABLED=false) จนกว่าผู้ใช้สั่งเปิด + รัน migrations_pending/0030_guild.sql (ดู docs/guild.md)

/** สวิตช์ฝั่ง server (ปิด = ทุกข้อความ guild_* ตอบ guild_error DISABLED และไม่แตะ D1 เลย) · เปลี่ยนแล้วต้อง deploy ใหม่ · ฝั่ง client เปิดด้วย ?guild=1 */
export const GUILD_ENABLED = true;

export const GUILD_MIN_LEVEL = 30;              // เลเวลต่ำสุดที่สร้างกิลด์ได้ (เข้าร่วมได้ทุกเลเวล)
export const GUILD_MAX_MEMBERS = 40;            // สมาชิกสูงสุดต่อกิลด์ (รวมหัวหน้า)
export const GUILD_OFFICER_MAX = 3;             // รองหัวหน้าสูงสุด
export const GUILD_NAME_MIN = 2, GUILD_NAME_MAX = 16;   // ชื่อกิลด์: ไทย/อังกฤษ/ตัวเลข/_ (NAME_RE เดียวกับชื่อตัวละคร) ไม่ซ้ำ (ไม่สนตัวพิมพ์เล็ก/ใหญ่)
export const GUILD_NOTICE_MAX = 200;            // ประกาศกิลด์ (ตัวอักษร)
export const GUILD_INVITE_TTL_MS = 3 * 86_400_000;   // คำเชิญหมดอายุ 3 วัน (ล้างตอนอ่าน ไม่มี cron)
export const GUILD_INVITE_RATE = { max: 10, windowMs: 60_000 };   // ส่งคำเชิญต่อผู้เล่น (นับทุกความพยายาม)
export const GUILD_CREATE_COOLDOWN_MS = 0;      // เว้นระยะสร้างกิลด์ใหม่หลังออก/ยุบ (0 = ไม่มี)
export const GUILD_ID_MAX_LEN = 64;

export type GuildRole = "leader" | "officer" | "member";
export const GUILD_ROLE_NAME: Record<GuildRole, string> = { leader: "หัวหน้า", officer: "รองหัวหน้า", member: "สมาชิก" };

export const GUILD_ERRORS = [
  "DISABLED", "BAD_REQUEST", "BAD_NAME", "NOT_FOUND", "SELF", "LEVEL", "NAME_TAKEN", "ALREADY_IN_GUILD", "NOT_IN_GUILD", "NOT_ALLOWED",
  "GUILD_FULL", "TARGET_IN_GUILD", "ALREADY_INVITED", "NO_INVITE", "OFFICER_LIMIT", "LEADER_MUST_TRANSFER", "RATE_LIMITED", "BUSY",
] as const;
export type GuildErrorCode = (typeof GUILD_ERRORS)[number];

/** ส่วนขยายตามดีไซน์หน้ากิลด์ (v2): ค้นหา/สมัคร/อนุมัติ · ตรา · เลเวล/EXP/แต้ม · เช็กชื่อ · บริจาค · สกิล · ภารกิจ · ผู้อาวุโส
 *  ปิดอยู่ (ต้องเปิด GUILD_ENABLED ด้วย + รัน migrations_pending/0035_guild_v2.sql หลัง 0030) · กติกา/ตัวเลขอยู่ shared/guild2.ts */
export const GUILD_V2_ENABLED = true;
export type GuildError2 = "NOT_READY" | "COOLDOWN" | "ALREADY_CHECKED" | "DONATE_LIMIT" | "NO_POINTS" | "MAX_LEVEL" | "NOT_DONE" | "ALREADY_CLAIMED" | "APPLIED" | "NOT_MEMBER" | "BAD_TAG";
export const GUILD_ERRORS_V2: GuildError2[] = ["NOT_READY", "COOLDOWN", "ALREADY_CHECKED", "DONATE_LIMIT", "NO_POINTS", "MAX_LEVEL", "NOT_DONE", "ALREADY_CLAIMED", "APPLIED", "NOT_MEMBER", "BAD_TAG"];
