// รางวัลล็อกอินรายวัน 30 วัน (แพ็ก daily_login · ผู้ใช้สั่ง 2026-11-01) · ตารางรางวัล shared/data/daily-login.json (จาก daily_rewards.json ของแพ็ก)
// กติกา: รอบละ 30 ช่องตามเดือนปฏิทิน (เวลาไทย) · วันละ 1 ช่อง ไม่ต้องเข้าติดกัน · ช่องที่ N = ครั้งที่ N ที่รับในเดือนนั้น (รับได้สูงสุด 30 ครั้ง)
//   ขึ้นเดือนใหม่ = รอบใหม่ ช่องที่ยังไม่ได้รับหายไป · วันเปลี่ยนเวลา 05:00 น. (เวลาไทย UTC+7) · รอบใหม่จึงเริ่ม 05:00 น. ของวันที่ 1
// ข้อมูลเก็บที่ characters.login_claims / login_last (migration 0022 · เป็นของบัญชี ไม่สลับตามช่องตัวละคร) ไม่ต้องมี migration ใหม่:
//   login_claims = รอบ × 100 + จำนวนช่องที่รับในรอบนั้น (รอบ = ปี × 12 + เดือน 0..11) · ค่าน้อยกว่า DAILY_ROUND_MIN = ข้อมูลระบบ 14 วันเดิม (นับเป็น 0 ช่อง)
//   login_last = เลขวันที่รับล่าสุด (วันเปลี่ยน 05:00 น.) · ข้อมูลเดิมเป็นเลขวันแบบเที่ยงคืนซึ่งไม่น้อยกว่าเลขวันแบบใหม่ของเวลาเดียวกัน จึงรับซ้ำในวันที่รับไปแล้วไม่ได้
import DATA from "./data/daily-login.json";
import { ITEMS } from "./items";

export const DAILY_ENABLED = true;
export const DAILY_DAYS = 30;
/** วันที่ได้หีบบนแถบความคืบหน้า (วันที่ 30 = หินแดง) */
export const DAILY_CHESTS: readonly number[] = [7, 14, 21, 28];
export const DAILY_RESET_HOUR = 5;
/** ยันต์ย้ายตีบวกที่แจก (ช่อง "move" ในแพ็ก) */
export const DAILY_MOVE_YANTRA = "yan_move_wht";

/** รหัสในแพ็ก → ของจริงในเกม · bound = ให้แบบผูกตัวละคร (<รหัส>_cb) */
const PACK: Readonly<Record<string, { item?: string; money?: true; gold?: true }>> = {
  el_fire: { item: "yantra_fire" }, el_water: { item: "yantra_water" }, el_wind: { item: "yantra_wind" },
  el_earth: { item: "yantra_earth" }, el_light: { item: "yantra_light" }, el_dark: { item: "yantra_dark" },
  hp: { item: "potion_red_big" }, mp: { item: "potion_sky_big" },
  luck: { item: "charm_luck" }, guard: { item: "charm_protect" }, move: { item: DAILY_MOVE_YANTRA },
  lock: { item: "reroll_lock" }, scroll: { item: "reroll_scroll" }, unel: { item: "yan_unelem" }, uncard: { item: "yan_uncard" }, red: { item: "stone_red" },
  bia: { money: true }, gold: { gold: true },
};

export interface DailyGrant {
  /** รหัสในแพ็ก (ไอคอน /ui/daily-login/items/<key>.webp) */
  key: string;
  qty: number;
  bound: boolean;
  /** ไอเทมที่เข้ากระเป๋าจริง (ของผูกตัวละครเป็น <รหัส>_cb) */
  item?: string;
  /** เบี้ย */
  money?: number;
  /** ทอง (characters.gold ของบัญชี) */
  gold?: number;
  /** ชื่อที่แสดง (ชื่อไอเทมในเกม) */
  name: string;
}
export interface DailyDay { day: number; big: boolean; items: DailyGrant[] }

const grantOf = (r: { id: string; qty: number; bound: boolean }): DailyGrant => {
  const m = PACK[r.id];
  if (!m) throw new Error(`daily-login: unknown id ${r.id}`);
  if (m.money) return { key: r.id, qty: r.qty, bound: false, money: r.qty, name: "เบี้ย" };
  if (m.gold) return { key: r.id, qty: r.qty, bound: false, gold: r.qty, name: "ทอง" };
  const base = m.item!, item = r.bound ? `${base}_cb` : base;
  if (!ITEMS[item] || (r.bound && !ITEMS[item].charBound)) throw new Error(`daily-login: missing item ${item}`);
  return { key: r.id, qty: r.qty, bound: r.bound, item, name: ITEMS[base].name };
};
type Raw = { days: { day: number; big: boolean; items: { id: string; qty: number; bound: boolean }[] }[] };
export const DAILY_REWARDS: readonly DailyDay[] = (DATA as Raw).days.map((d) => ({ day: d.day, big: d.big, items: d.items.map(grantOf) }));
if (DAILY_REWARDS.length !== DAILY_DAYS || DAILY_REWARDS.some((d, i) => d.day !== i + 1)) throw new Error("daily-login: table must be days 1..30");

const DAY_MS = 86_400_000;
/** เลขวันไทยแบบเปลี่ยนเที่ยงคืน (ระบบอื่นใน MapRoom ใช้อยู่ · รางวัลล็อกอินใช้ loginDayKey) */
export const thaiDayKey = (ms: number): number => Math.floor((ms + 7 * 3600_000) / DAY_MS);
const SHIFT_MS = (7 - DAILY_RESET_HOUR) * 3_600_000;   // เวลาไทย − 5 ชม.
/** เลขวันของเวลา ms (วันเปลี่ยน 05:00 น. เวลาไทย) */
export const loginDayKey = (ms: number): number => Math.floor((ms + SHIFT_MS) / DAY_MS);
/** รอบ (เดือน) ของเลขวัน: ปี × 12 + เดือน (0..11) */
export const roundOfDay = (dayKey: number): number => { const d = new Date(dayKey * DAY_MS); return d.getUTCFullYear() * 12 + d.getUTCMonth(); };
/** login_claims ตั้งแต่ค่านี้ = รูปแบบรอบ (ต่ำกว่า = ข้อมูลระบบ 14 วันเดิม) */
export const DAILY_ROUND_MIN = 2000 * 12 * 100;
export const encodeClaims = (round: number, n: number): number => round * 100 + n;

export interface DailyState { claims: number; last: number }
export interface DailyView {
  /** ช่องที่รับแล้วในรอบนี้ (0..30) */
  claims: number;
  canClaim: boolean;
  /** ปี ค.ศ. · เดือน 1..12 · จำนวนวันของเดือน · วันที่ของวันนี้ (นับแบบเปลี่ยนวัน 05:00) */
  y: number; m: number; days: number; date: number;
  /** เวลา (ms) ที่ขึ้นวันใหม่ครั้งถัดไป */
  nextAt: number;
}
/** สถานะของรอบปัจจุบันจากค่าใน DB */
export function dailyView(s: DailyState, now: number): DailyView {
  const key = loginDayKey(now), round = roundOfDay(key), d = new Date(key * DAY_MS);
  const claims = s.claims >= DAILY_ROUND_MIN && Math.floor(s.claims / 100) === round ? Math.min(DAILY_DAYS, s.claims % 100) : 0;
  const y = d.getUTCFullYear(), m = d.getUTCMonth() + 1;
  return {
    claims, canClaim: s.last < key && claims < DAILY_DAYS,
    y, m, days: new Date(Date.UTC(y, m, 0)).getUTCDate(), date: d.getUTCDate(), nextAt: (key + 1) * DAY_MS - SHIFT_MS,
  };
}
/** ค่าที่จะบันทึกเมื่อรับช่องถัดไป (null = วันนี้รับไม่ได้) */
export function dailyNext(s: DailyState, now: number): { slot: number; claims: number; last: number } | null {
  const v = dailyView(s, now);
  if (!v.canClaim) return null;
  const key = loginDayKey(now);
  return { slot: v.claims + 1, claims: encodeClaims(roundOfDay(key), v.claims + 1), last: key };
}
