// กติกากิลด์ส่วนขยาย (v2 · ตามดีไซน์หน้ากิลด์) — ฟังก์ชัน/ค่าคงที่ล้วน ไม่มี I/O · server ตัดสิน · client ใช้แสดง
// ตัวเลขที่ดีไซน์ระบุว่า "ข้อเสนอ" (ค่าสร้าง ราคาอัปเกรด ตัวเลขบัฟ) อยู่ที่นี่ที่เดียว แก้แล้วมีผลทั้งสองฝั่ง
import { GUILD_NOTICE_MAX } from "./guildConfig";

/** ตราสัญลักษณ์ 8 แบบ (ดัชนีเก็บใน D1) */
/** ตรากิลด์: 0–7 = ตราสัญลักษณ์เดิม (ตัวอักษรบนวงกลมสี) · 8–15 = ตราภาพวาด (img = ไฟล์ใน /ui/guild/emblems/ · ผู้ใช้เพิ่ม: นาค ครุฑ เสือ บัว ภูเขา ปู มงกุฎ จันทร์) · ห้ามสลับลำดับ (เก็บเป็นเลขลำดับใน D1) */
export const GUILD_EMBLEMS: readonly { glyph: string; c1: string; c2: string; img?: string }[] = [
  { glyph: "⚔", c1: "#e0453a", c2: "#8a1418" }, { glyph: "♛", c1: "#f0b030", c2: "#a8601a" }, { glyph: "☸", c1: "#3b9be0", c2: "#1a4a8a" }, { glyph: "✦", c1: "#a45cf0", c2: "#4a1a8a" },
  { glyph: "❂", c1: "#3fae4a", c2: "#1a5a2a" }, { glyph: "☀", c1: "#f08a1e", c2: "#9a3a08" }, { glyph: "☾", c1: "#6a7ae0", c2: "#2a2a7a" }, { glyph: "❖", c1: "#e0527a", c2: "#7a1a3a" },
  ...["naga", "garuda", "tiger", "lotus", "mountain", "crab", "crown", "moon"].map((n, i) => ({ glyph: "", c1: "#e8c872", c2: "#7a4a0c", img: `/ui/guild/emblems/e${8 + i}.png` })),
];
export const GUILD_NAME_MAX_V2 = 12;   // ดีไซน์: ชื่อ 2–12 ตัวอักษร
/** ค่าสร้างกิลด์ (เบี้ย) — หักที่ MapRoom (แหล่งความจริงของเบี้ย) ก่อนสร้าง */
export const GUILD_CREATE_COST = 100_000;
/** ตำแหน่ง: ผู้อาวุโส (elder) = สมาชิกธรรมดาที่มีธง elder ใน D1 (คอลัมน์ role ยังเป็น member) */
export type GuildRank = "leader" | "officer" | "elder" | "member";
export const GUILD_RANK_NAME: Record<GuildRank, string> = { leader: "หัวกิลด์", officer: "รองหัวกิลด์", elder: "ผู้อาวุโส", member: "สมาชิก" };
export const GUILD_RANK_ORDER: Record<GuildRank, number> = { leader: 4, officer: 3, elder: 2, member: 1 };
export const rankOf = (role: "leader" | "officer" | "member", elder: boolean): GuildRank => (role === "member" ? (elder ? "elder" : "member") : role);
/** สิทธิ์ตามตำแหน่ง (ตามดีไซน์ "ตำแหน่งและสิทธิ์") */
export const canManage = (r: GuildRank): boolean => GUILD_RANK_ORDER[r] >= GUILD_RANK_ORDER.officer;     // รับ/เชิญออก ประกาศ อัปเกรดสกิล ตั้งผู้อาวุโส
export const canReviewApps = (r: GuildRank): boolean => GUILD_RANK_ORDER[r] >= GUILD_RANK_ORDER.elder;   // รับสมัครสมาชิก

/** วัน/สัปดาห์ของกิลด์: เปลี่ยนวัน 05:00 เวลาไทย (ดีไซน์: ภารกิจรีเซ็ตทุกวัน 05:00) */
export const guildDay = (now: number): number => Math.floor((now + 2 * 3_600_000) / 86_400_000);   // UTC+7 ลบ 5 ชม. = UTC+2
export const guildWeek = (now: number): number => Math.floor((guildDay(now) + 3) / 7);              // สัปดาห์เริ่มวันจันทร์ (วัน 0 = พฤหัสบดี 1970-01-01)

/** เลเวลกิลด์: EXP ที่ต้องใช้ = เลเวล × 1000 (ตามดีไซน์) · เพดานเลเวลเป็นค่าสมมติ */
export const GUILD_LEVEL_MAX = 10;
export const guildNeed = (level: number): number => Math.max(1, Math.floor(level)) * 1000;
export function addGuildExp(level: number, exp: number, gain: number): { level: number; exp: number; ups: number } {
  let l = level, e = exp + Math.max(0, gain), ups = 0;
  while (l < GUILD_LEVEL_MAX && e >= guildNeed(l)) { e -= guildNeed(l); l++; ups++; }
  if (l >= GUILD_LEVEL_MAX) e = Math.min(e, guildNeed(l) - 1);
  return { level: l, exp: e, ups };
}

/** เช็กชื่อ: +10 แต้มกิลด์ต่อคนต่อวัน · บริจาค: เลือก 3 ยอด · 1 แต้มต่อ 100 เบี้ย (แต้มเดียวกับ EXP กิลด์) · วันละ 5 ครั้ง */
export const GUILD_CHECKIN_POINTS = 10;
export const GUILD_DONATE_AMOUNTS: readonly number[] = [1000, 5000, 20000];
export const GUILD_DONATE_PER_POINT = 100;
export const GUILD_DONATE_DAILY = 5;
export const donatePoints = (amount: number): number => Math.floor(amount / GUILD_DONATE_PER_POINT);

/** สกิลกิลด์ 4 สาย · ระดับ 0–10 (ขยายจาก 5 · 2026-11-24) · อัปเกรดตาม guildSkillCost(ระดับ) แต้มกิลด์ · ค่าบัฟตามระดับ (ข้อเสนอ ปรับได้) */
export interface GuildSkillDef { id: "exp" | "drop" | "atk" | "hp"; icon: string; name: string; effect: string; unit: "%" | ""; values: readonly number[] }
export const GUILD_SKILLS: readonly GuildSkillDef[] = [
  { id: "exp", icon: "📖", name: "กิลด์ผู้ล้ำลึก", effect: "EXP ที่ได้รับ", unit: "%", values: [0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] },
  { id: "drop", icon: "🍀", name: "กิลด์ผู้โชคดี", effect: "โอกาสดรอป", unit: "%", values: [0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] },
  { id: "atk", icon: "⚔️", name: "กิลด์ผู้แข็งแกร่ง", effect: "ATK ทุกคน", unit: "%", values: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10] },
  { id: "hp", icon: "🛡️", name: "กิลด์ผู้พิทักษ์", effect: "HP สูงสุด", unit: "%", values: [0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] },
];
export const GUILD_SKILL_MAX = 10;   // ขยาย 5 → 10 (ผู้ใช้สั่ง 2026-11-24 · +1% ต่อระดับ)
/** แต้มกิลด์ที่ใช้อัปจากระดับ lv → lv+1: 10,000 · 20,000 · ... · 100,000 (ระดับ 10) (= บริจาค 1M–5M เบี้ย · ผู้ใช้สั่ง 2026-10-31 "บัฟกิลด์ใช้เงินเยอะขึ้นมาก ๆ หลัก M" · เดิม 200 แต้มทุกระดับ) */
export const guildSkillCost = (lv: number): number => (Math.max(0, Math.floor(lv)) + 1) * 10_000;
export interface GuildBuffs { exp: number; drop: number; atk: number; hp: number }   // เปอร์เซ็นต์
export const NO_BUFFS: GuildBuffs = { exp: 0, drop: 0, atk: 0, hp: 0 };
export const parseSkills = (s: unknown): number[] => {
  const a = typeof s === "string" ? s.split(",").map((x) => Math.floor(Number(x))) : [];
  return GUILD_SKILLS.map((_, i) => (Number.isFinite(a[i]) ? Math.max(0, Math.min(GUILD_SKILL_MAX, a[i])) : 0));
};
export const serializeSkills = (lv: number[]): string => GUILD_SKILLS.map((_, i) => Math.max(0, Math.min(GUILD_SKILL_MAX, lv[i] ?? 0))).join(",");
export const buffsOfSkills = (lv: number[]): GuildBuffs => {
  const v = (i: number) => GUILD_SKILLS[i].values[Math.max(0, Math.min(GUILD_SKILL_MAX, lv[i] ?? 0))] ?? 0;
  return { exp: v(0), drop: v(1), atk: v(2), hp: v(3) };
};

/** ภารกิจกิลด์ 4 อย่าง (รีเซ็ตทุกวัน 05:00) · รางวัลเป็นแต้มกิลด์ · kill/dungeon นับจากสมาชิกทุกคนรวมกัน · donate = เบี้ยที่บริจาครวม · checkin = จำนวนคนที่เช็กชื่อวันนี้ */
export interface GuildQuestDef { id: "kill" | "donate" | "dungeon" | "checkin"; icon: string; name: string; max: number; reward: number }
export const GUILD_QUESTS: readonly GuildQuestDef[] = [
  { id: "kill", icon: "👹", name: "ล่ามอนสเตอร์รวมกัน 5,000 ตัว", max: 5000, reward: 30 },
  { id: "donate", icon: "🪙", name: "บริจาคเบี้ยรวม 100,000", max: 100_000, reward: 30 },
  { id: "dungeon", icon: "🏰", name: "ผ่านดันเจี้ยนกิลด์ 10 ครั้ง", max: 10, reward: 50 },
  { id: "checkin", icon: "📜", name: "เช็กชื่อ 20 คน", max: 20, reward: 20 },
];

export const GUILD_LOG_KEEP = 50;
export const GUILD_SEARCH_LIMIT = 30;
export const GUILD_APPLY_MAX = 5;                         // ใบสมัครค้างต่อผู้เล่นได้ไม่เกิน
export const GUILD_LEAVE_COOLDOWN_MS = 24 * 3_600_000;    // ออกเอง → เข้ากิลด์ใหม่ได้หลัง 24 ชม. (ตามดีไซน์)
export const GUILD_PROGRESS_FLUSH_MS = 5 * 60_000;        // ความคืบหน้าฆ่ามอน/ดันเจี้ยนรวมในหน่วยความจำ แล้วเขียน D1 ทุกกี่ ms (ลด rows written)
export const GUILD_MSG_RATE = { max: 20, windowMs: 10_000 };

/** คำย่อที่หัวกิลด์/รองตั้งเอง: 1–5 ตัวอักษร (ไทย/อังกฤษ/ตัวเลข · สระ/วรรณยุกต์ไม่นับเป็นตัวแยก) */
export const GUILD_TAG_MAX = 5;
export const validGuildTag = (s: unknown): s is string => typeof s === "string" && /^[\p{L}\p{M}\p{N}]+$/u.test(s) && (s.match(/\P{M}\p{M}*/gu) ?? []).length >= 1 && (s.match(/\P{M}\p{M}*/gu) ?? []).length <= GUILD_TAG_MAX && /\P{M}/u.test(s[0]);
/** คำย่อที่แสดง: ที่ตั้งเอง (ถ้ามี) ไม่งั้นตัดจากชื่อกิลด์ */
export const guildTagShown = (name: string, custom?: string | null): string => (custom && validGuildTag(custom) ? custom : guildTagOf(name));

/** คำย่อกิลด์หน้าชื่อผู้เล่น: ตัวอักษรแรก 3 ตัวของชื่อกิลด์ (สระ/วรรณยุกต์ไทยติดไปกับตัวอักษร) · อังกฤษแปลงเป็นตัวพิมพ์ใหญ่ */
export const guildTagOf = (name: string): string => (name.match(/\P{M}\p{M}*/gu) ?? []).slice(0, 3).join("").toUpperCase();

/** บรรทัดแรกของประกาศ ตัดให้พอดีรายการค้นหา (คำอธิบายกิลด์) */
export const guildBlurb = (notice: string): string => notice.split("\n")[0].slice(0, Math.min(60, GUILD_NOTICE_MAX));
