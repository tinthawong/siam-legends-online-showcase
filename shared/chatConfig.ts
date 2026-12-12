// ค่าตั้งของระบบแชท — ปรับที่ไฟล์นี้ไฟล์เดียว (server บังคับทุกข้อ client ใช้ไฟล์นี้แค่แสดงผล/เตือนล่วงหน้า)

export const CHANNELS = ["world", "map", "trade", "lfg", "party", "guild", "whisper", "sys", "exp"] as const;
export type Channel = (typeof CHANNELS)[number];

export interface ChannelRule {
  /** ผู้เล่นส่งได้ไหม (sys/exp = อ่านอย่างเดียว ส่งจาก server เท่านั้น) */
  send: boolean;
  /** เลเวลขั้นต่ำที่ส่งได้ (ต่ำกว่านี้ อ่านได้ ส่งไม่ได้) */
  minLevel: number;
  /** คูลดาวน์ต่อช่อง (ms) ต่อบัญชี */
  cooldownMs: number;
}

export const CHANNEL_RULES: Record<Channel, ChannelRule> = {
  world:   { send: true,  minLevel: 5, cooldownMs: 8000 },
  map:     { send: true,  minLevel: 0, cooldownMs: 3000 },
  trade:   { send: true,  minLevel: 5, cooldownMs: 10000 },
  lfg:     { send: true,  minLevel: 5, cooldownMs: 8000 },
  party:   { send: true,  minLevel: 0, cooldownMs: 1000 },
  guild:   { send: true,  minLevel: 0, cooldownMs: 1000 },
  whisper: { send: true,  minLevel: 0, cooldownMs: 1000 },
  sys:     { send: false, minLevel: 0, cooldownMs: 0 },
  exp:     { send: false, minLevel: 0, cooldownMs: 0 },
};

/** ช่องที่ยังไม่มีระบบรองรับในเกม (ยังไม่มีปาร์ตี้/กิลด์) → ส่งไม่ได้จนกว่าจะต่อ: ตั้ง true เมื่อระบบพร้อม แล้วให้ ChatDeps.membersOf ตอบสมาชิก */
export const CHANNEL_ENABLED: Record<Channel, boolean> = {
  world: true, map: true, trade: true, lfg: true, party: false, guild: false, whisper: true, sys: true, exp: true,
};

/** ปาตี้ (ขั้น A1: ฝั่ง server) — ทุกค่าปรับได้ที่นี่ที่เดียว · PARTY_ENABLED = สวิตช์ฝั่ง server (ปิด = ทุกคำสั่งปาตี้ตอบ DISABLED, MapRoom ไม่แบ่ง EXP)
 *  CHANNEL_ENABLED.party ด้านบนคุมแค่ "ช่องแชทปาตี้ใน UI" (client) ยังปิดไว้จนกว่าขั้น A2 */
export const PARTY_ENABLED = true;
export const PARTY_MAX = 4;                         // สมาชิกสูงสุด (รวมหัวหน้า)
export const PARTY_INVITE_TTL_MS = 30_000;          // คำเชิญหมดอายุ
export const PARTY_DISCONNECT_GRACE_MS = 120_000;    // socket /chat หลุดเกินนี้ → เอาออกจากปาตี้
export const PARTY_INVITE_RATE = { max: 5, windowMs: 60_000 };   // คำเชิญต่อผู้ส่ง
/** EXP ปาร์ตี้แบบหาร (ผู้ใช้สั่ง 2026-10-23 "หารสิ" · ผู้เล่นแจ้งว่าตี้คูณ EXP · 2026-10-21–23 เคยเป็นแบบได้เต็มทุกคน + โบนัส 10%):
 *  กองกลาง = EXP มอน × (1 + 10% × สมาชิกอื่นที่เข้าเกณฑ์) แล้วหารเท่ากัน (2 คน คนละ 55% · 3 คน 40% · 4 คน 32.5%) */
export const PARTY_EXP_BONUS_PER_MEMBER = 0.1;
/** โบนัสกองกลาง (สัดส่วน) ของปาร์ตี้ที่แบ่ง EXP กัน k คน (รวมตัวเอง) */
export const partyExpBonus = (k: number): number => PARTY_EXP_BONUS_PER_MEMBER * Math.max(0, k - 1);
export const PARTY_EXP_RANGE = Infinity;            // สมาชิกต้องห่างมอนไม่เกินกี่ช่อง (cheb) ถึงเข้าเกณฑ์ · ผู้ใช้สั่ง 2026-10-26 "แชร์ปาร์ตี้ทั้งแมพไม่ต้องยืนใกล้" (เดิม 20) = อยู่แมพ+ช่องเดียวกันและยังไม่ตายก็ได้
export const PARTY_SYNC_BEAT_MS = 15_000;           // MapRoom ถาม/รายงาน hub ซ้ำทุกกี่ ms ขณะอยู่ในปาตี้ (ซ่อมสถานะเองถ้า hub ถูกโหลดใหม่)
/** แบ่ง EXP ปาตี้เฉพาะสมาชิกที่เลเวลห่างจากผู้ฆ่าไม่เกินนี้ (ผู้ใช้สั่ง 2026-10-31: 10 → 20 เลเวล) */
export const PARTY_EXP_LEVEL_GAP = 20;
/** ปาตี้เปิดรับ (ผู้ใช้สั่ง 2026-10-11): เลเวลสมาชิกทุกคนในปาตี้ห่างกันไม่เกิน PARTY_EXP_LEVEL_GAP เพื่อให้ได้ EXP ร่วมกัน → คนที่เข้าได้ = เลเวลอยู่ในช่วง [สูงสุดในปาตี้ − GAP, ต่ำสุดในปาตี้ + GAP] เช่น ปาตี้มีเลเวล 67 → รับ 57–77 */
export function partyLevelRange(levels: readonly number[]): { min: number; max: number } {
  const ls = levels.filter((n) => Number.isFinite(n) && n > 0);
  if (!ls.length) return { min: 1, max: 9999 };
  return { min: Math.max(1, Math.max(...ls) - PARTY_EXP_LEVEL_GAP), max: Math.min(...ls) + PARTY_EXP_LEVEL_GAP };
}
export const PARTY_LIST_MAX = 40;   // รายการปาตี้เปิดรับที่ส่งให้ผู้ค้นหาต่อครั้ง (หน้าต่างค้นหาปาร์ตี้จัดกลุ่มตามแมพ)
/** หน้าต่างค้นหาปาร์ตี้ (ต้นแบบผู้ใช้ 2026-10-19): หัวหน้าตั้งช่วงเลเวลที่รับเอง (0 = ไม่จำกัด) · คนที่เลเวลห่างหัวหน้าเกิน PARTY_EXP_LEVEL_GAP เข้าได้แต่ไม่แชร์ EXP
 *  approve = ต้องขอเข้า (หัวหน้ากดรับ) · ไม่ติ๊ก "รับอัตโนมัติ" = approve · loot "random" = ของดรอปสุ่มให้สมาชิก ("แบ่งของเท่ากัน") */
export const PARTY_REQUEST_TTL_MS = 60_000;   // คำขอเข้าปาร์ตี้หมดอายุ
export const PARTY_REQUEST_MAX = 10;          // คำขอค้างต่อปาร์ตี้สูงสุด
export type PartyLoot = "killer" | "random";
export interface PartySettings { approve: boolean; lvMin: number; lvMax: number; loot: PartyLoot }
export const PARTY_DEFAULT_SETTINGS: PartySettings = { approve: false, lvMin: 0, lvMax: 0, loot: "random" };
/** ตรวจ/ทำความสะอาดค่าตั้งปาร์ตี้จาก client (ค่าไม่ถูก = ใช้ค่าเดิม) */
export function cleanPartySettings(raw: unknown, base: PartySettings = PARTY_DEFAULT_SETTINGS): PartySettings {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const lv = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(999, Math.floor(v))) : d);
  const out: PartySettings = {
    approve: typeof o.approve === "boolean" ? o.approve : base.approve,
    lvMin: lv(o.lvMin, base.lvMin), lvMax: lv(o.lvMax, base.lvMax),
    loot: o.loot === "killer" || o.loot === "random" ? o.loot : base.loot,
  };
  if (out.lvMax && out.lvMin > out.lvMax) [out.lvMin, out.lvMax] = [out.lvMax, out.lvMin];
  return out;
}
/** เลเวลนี้เข้าปาร์ตี้ที่ตั้งช่วงไว้ได้ไหม */
export const levelFits = (lv: number, s: Pick<PartySettings, "lvMin" | "lvMax">): boolean => lv >= (s.lvMin || 0) && (!s.lvMax || lv <= s.lvMax);
export const PARTY_VITALS_MIN_MS = 1000;            // MapRoom ส่ง HP ขึ้น hub ไม่ถี่กว่านี้ต่อคน

export const PARTY_ERRORS = [
  "DISABLED", "BAD_REQUEST", "NOT_FOUND", "SELF", "ALREADY_IN_PARTY", "TARGET_IN_PARTY", "PARTY_FULL", "NOT_LEADER",
  "NOT_IN_PARTY", "INVITE_PENDING", "INVITE_EXPIRED", "INVITE_REFUSED", "RATE_LIMITED", "NOT_OPEN", "LEVEL_RANGE",
  "REQUEST_PENDING", "REQUEST_EXPIRED", "REQUEST_FULL",
] as const;
export type PartyErrorCode = (typeof PARTY_ERRORS)[number];

/** EXP ต่อคนเมื่อมอนตายโดยผู้ฆ่าอยู่ในปาตี้ · k = จำนวนสมาชิกที่เข้าเกณฑ์ (รวมผู้ฆ่า) · k ≤ 1 = ได้ EXP เต็มเหมือนไม่มีปาตี้ */
export function partyExpShare(exp: number, k: number): number {
  if (!(k > 1)) return exp;
  const pool = exp * (1 + partyExpBonus(k));
  return Math.floor(Math.round((pool / k) * 1e6) / 1e6);   // กองกลาง + โบนัส แล้วหาร
}

export const MAX_TEXT_LEN = 60;          // ความยาวสูงสุด (นับหลัง normalize)
export const RAW_GUARD_LEN = 300;        // ข้อความดิบยาวเกินนี้ปฏิเสธทันที (กันส่งก้อนใหญ่มาให้ประมวลผล)
export const GLOBAL_RATE = { max: 5, windowMs: 10_000 };   // อัตราส่งรวมข้ามช่อง
export const DUP_WINDOW_MS = 30_000;     // ข้อความซ้ำ (หลัง normalize) จากบัญชีเดียวกันข้ามช่อง
export const MAX_ITEM_TOKENS = 2;        // โทเค็นไอเทม [#1] [#2] ต่อข้อความ

/** ผลเมื่อเจอคำหยาบ: "mask" = แทนเฉพาะคำด้วย *** · "reject" = ปฏิเสธทั้งข้อความ (FILTERED) */
export const BADWORD_MODE: "mask" | "reject" = "mask";
export const MASK = "***";
export const FILTER_STRIKES = { count: 3, windowMs: 5 * 60_000, muteMs: 10 * 60_000 };   // ถูกกรอง 3 ครั้งใน 5 นาที → จำกัดแชท 10 นาที

export const BLOCK_LIMIT = 100;          // จำนวนบล็อกต่อบัญชี
export type WhisperFrom = "all" | "friends" | "off";
export const WHISPER_DEFAULT: WhisperFrom = "all";

export const REPORT_REASONS = ["spam", "ads", "abuse", "scam", "other"] as const;   // สแปม, โฆษณา/ชวนไปช่องทางอื่น, คำหยาบ/ก่อกวน, หลอกลวง, อื่นๆ
export type ReportReason = (typeof REPORT_REASONS)[number];
export const REPORT_LIMIT = { count: 5, windowMs: 60 * 60_000 };   // 5 รายงาน/ชั่วโมงต่อผู้รายงาน
export const REPORT_DUP_MS = 10 * 60_000;                           // ผู้รายงาน+ผู้ถูกรายงานซ้ำภายใน 10 นาทีไม่ได้
export const REPORT_CONTEXT_LINES = 10;                             // บรรทัดบริบทที่ server แนบ

export const RING_SIZE: Record<Channel, number> = { world: 150, map: 100, trade: 100, lfg: 100, party: 100, guild: 100, whisper: 100, sys: 0, exp: 0 };
export const HISTORY_ON_JOIN = 30;       // ส่งประวัติช่องโลกล่าสุดกี่บรรทัดให้คนที่เพิ่งเข้า

/** อายุเก็บ chat_reports / chat_sanctions (วัน) — เจ้าของเกมต้องแจ้งในนโยบายผู้เล่นและตรวจเรื่องข้อมูลส่วนบุคคลกับผู้เชี่ยวชาญ */
export const ADMIN_MUTE_MAX_MIN = 60 * 24 * 30;   // ทีมงานจำกัดแชทได้นานสุดต่อครั้ง (นาที) = 30 วัน
export const RETENTION_DAYS = 90;

/** รหัสข้อผิดพลาดที่ server ตอบกลับ (client แสดงข้อความเอง) */
export const CHAT_ERRORS = [
  "UNAUTHENTICATED", "CHANNEL_DISABLED", "CHANNEL_READONLY", "LEVEL_LOCKED", "MUTED_UNTIL", "TOO_LONG", "EMPTY",
  "RATE_LIMITED", "DUPLICATE", "LINK_BLOCKED", "FILTERED", "NOT_IN_MAP", "PLAYER_OFFLINE", "WHISPER_REFUSED",
  "BAD_ITEM", "BAD_REQUEST", "BLOCK_LIMIT", "REPORT_LIMIT", "REPORT_DUPLICATE", "NOT_FOUND",
] as const;
export type ChatErrorCode = (typeof CHAT_ERRORS)[number];
