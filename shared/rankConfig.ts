// ระบบอันดับ (ดีไซน์ผู้ใช้): 5 แท็บ เลเวล/พลังรบ/หอคอย/ความนิยม(หัวใจ)/กิลด์ · ค่าคงที่ + เวลารีเซ็ต + รางวัล · ใช้ร่วม server/client
// ตัวเลขรางวัลเป็นของดีไซน์ (ข้อเสนอ ปรับได้ที่นี่ที่เดียว) · เกมยังไม่มี "ฉายา" และ "หีบ" จึงใช้เบี้ย + ยาแทน
import type { RankBoard } from "./profileConfig";

export const RANK_BOARD_NAME: Record<RankBoard, string> = { level: "เลเวล", power: "พลังรบ", tower: "หอคอย", heart: "ความนิยม", guild: "กิลด์", rebirth: "จุติ" };
/** ช่วงเวลาของแท็บความนิยม: 0 = สัปดาห์นี้ · 1 = เดือนนี้ · 2 = ตลอดกาล */
export const RANK_PERIOD_NAME = ["สัปดาห์นี้", "เดือนนี้", "ตลอดกาล"] as const;
/** ลำดับชิปอาชีพตามดีไซน์ */
export const RANK_CLASS_ORDER = ["muay", "twinblade", "gun", "mage"] as const;
/** ส่งหัวใจให้คนเดิมได้สัปดาห์ละกี่ครั้ง (เดิมวันละ 1 · 2026-11-05 กันปั๊มอันดับความนิยมด้วยบัญชี Guest หลายตัว) */
export const HEART_PER_TARGET_WEEKLY = 1;
/** ผู้ส่งหัวใจต้องมีตัวละครเลเวลอย่างน้อยเท่านี้ (หัวใจจากตัวเลเวลต่ำไม่นับ = ส่งไม่ได้) */
export const HEART_MIN_LEVEL = 30;
export const RANK_SEARCH_MAX = 16;
/** ผู้เล่นที่นำมาจัดอันดับ: เลเวลสูงสุดกี่คน · คำนวณพลังรบให้กี่คนแรก (พลังรบต้องอ่านอุปกรณ์ทีละคน จึงจำกัด) */
export const RANK_POOL = 300;
export const RANK_POWER_POOL = RANK_POOL;   // 2026-11-10 ผู้เล่นแจ้ง: Lv200 อันดับเลเวล #215 พลังรบ 16,668 ไม่ขึ้นบอร์ด (เดิม 150 คนแรก) → คำนวณทุกคนในกลุ่มอันดับ

// ---- วัน/สัปดาห์/เดือน: เปลี่ยนรอบ 05:00 เวลาไทย (เหมือนภารกิจกิลด์) ----
const SHIFT = 2 * 3_600_000;   // UTC+7 ลบ 5 ชม.
const DAY_MS = 86_400_000;
export const rankDay = (now: number): number => Math.floor((now + SHIFT) / DAY_MS);
/** สัปดาห์เริ่มวันจันทร์ 05:00 (วัน 0 = พฤหัสบดี 1970-01-01) */
export const rankWeek = (now: number): number => Math.floor((rankDay(now) + 3) / 7);
export const rankMonth = (now: number): number => { const d = new Date(now + SHIFT); return d.getUTCFullYear() * 12 + d.getUTCMonth(); };
export const weekResetAt = (now: number): number => ((rankWeek(now) + 1) * 7 - 3) * DAY_MS - SHIFT;
export const monthResetAt = (now: number): number => { const d = new Date(now + SHIFT); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) - SHIFT; };
/** เวลารีเซ็ตของช่วงนั้น (ตลอดกาล = null) */
export const periodResetAt = (period: number, now: number): number | null => (period === 0 ? weekResetAt(now) : period === 1 ? monthResetAt(now) : null);

// ---- รางวัลอันดับ (ส่งทางกล่องจดหมายตอนจบสัปดาห์ · ทุกแท็บใช้ตารางเดียวกัน) ----
export interface RankRewardTier { from: number; to: number; money: number; item?: string; qty?: number }
export const RANK_REWARDS: readonly RankRewardTier[] = [
  { from: 1, to: 1, money: 5000, item: "potion_red_big", qty: 10 },
  { from: 2, to: 3, money: 3000, item: "potion_red_big", qty: 5 },
  { from: 4, to: 10, money: 1500, item: "potion_red_big", qty: 3 },
  { from: 11, to: 50, money: 800, item: "potion_sky_big", qty: 2 },
  { from: 51, to: 100, money: 400 },
];
export const rewardOf = (rank: number): RankRewardTier | null => RANK_REWARDS.find((t) => rank >= t.from && rank <= t.to) ?? null;
export const rewardRangeText = (t: RankRewardTier): string => (t.from === t.to ? `อันดับ ${t.from}` : `อันดับ ${t.from}–${t.to}`);
