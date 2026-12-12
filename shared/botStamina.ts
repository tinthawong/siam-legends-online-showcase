// สตามิน่าบอท + บอทออฟไลน์ (ผู้ใช้สั่ง 2026-10-18 · กันการยึดจุดบอท) — ค่าและฟังก์ชันล้วน ใช้ร่วม server/client
// - เวลา auto ต่อวันต่อบัญชี: ผู้เล่นทั่วไป 6 ชม. · VIP (บัตร VIP ยังไม่หมด) 8 ชม. · รีเซ็ตทุกวัน 05:00 (เวลาไทย เหมือนกิลด์/โควตาเทรด)
// - นับเฉพาะตอนเปิด auto และยังไม่สลบ · หมด = auto/บอทออฟไลน์ทำงานต่อได้ แต่ฆ่ามอน/บอสในแมพไม่ได้ EXP และไอเท็มจนรีเซ็ต 05:00 (ผู้ใช้สั่ง 2026-10-20 · MapRoom botDry)
// - ออกเกมตอนเปิด auto (สตามิน่ายังเหลือ) = บอทออฟไลน์ต่อที่จุดเดิมจนสตามิน่าหมด · เข้าเกมใหม่คิดผลตามเวลา (server/src/MapRoom.ts botSettle)
// ข้อมูลเก็บที่ตาราง bot_stamina (migration 0041) · ไม่มีตาราง = ไม่จำกัดเวลา (ไม่ทำให้เกมพัง)
import { guildDay } from "./guild2";
import DATA from "./data/shop.json";

export const BOT_STAMINA_ENABLED = true;
/** ไม่จำกัดเวลาบอท (ผู้ใช้สั่ง 2026-10-21): auto ได้ EXP/ของตลอด ไม่มีสตามิน่ารายวัน · บอทออฟไลน์ฝึกได้ตลอดช่วงที่ออกเกม
 *  ระบบโหลด/บันทึก bot_stamina ยังทำงาน (บอทออฟไลน์ใช้) · false = กลับไปใช้สตามิน่า 6/8 ชม. ตามเดิม */
export const BOT_UNLIMITED = true;
/** บอทออฟไลน์ตอนไม่จำกัดเวลา: เวลาที่จำไว้ตอนออกเกม (ใหญ่พอ = ฝึกตลอดที่ออฟไลน์) */
export const OFFLINE_UNLIMITED_MS = 3650 * 86_400_000;
export const BOT_STAMINA_MS = 6 * 3_600_000;
export const BOT_STAMINA_VIP_MS = 8 * 3_600_000;
/** วันของสตามิน่า (เปลี่ยนวันตอน 05:00 เวลาไทย) */
export const botDay = (now: number): number => guildDay(now);
export const botLimitMs = (vip: boolean): number => (vip ? BOT_STAMINA_VIP_MS : BOT_STAMINA_MS);
/** บอทออฟไลน์: วินาทีต่อการฆ่า 1 ตัว = ค่าเดียวกับที่ร้านใช้คิดราคา (shop.json params.secPerKill) */
export const OFFLINE_SEC_PER_KILL: number = DATA.params.secPerKill;

/** "5 ชม. 20 นาที" */
export const fmtStamina = (ms: number): string => {
  const m = Math.max(0, Math.floor(ms / 60_000)), h = Math.floor(m / 60), mm = m % 60;
  return h > 0 ? `${h} ชม.${mm ? ` ${mm} นาที` : ""}` : `${mm} นาที`;
};

/** สิ่งที่จำไว้ตอนออกเกมขณะเปิด auto (ใช้คิดผลบอทออฟไลน์ตอนเข้าเกมครั้งถัดไป) */
export interface BotOffline {
  map: string;                 // แมพที่บอทอยู่
  mobs: string[];              // ชนิดมอนที่บอทตี (ในวงบอท ตามตัวกรอง) · ว่าง = ไม่คิดผล
  leftMs: number;              // สตามิน่าที่เหลือตอนออก
  lootOff: string[]; kinds: string[] | null; minTier: number; minQ: number; qs: number[] | null;   // ตัวกรองเก็บของของบอท
  sell?: boolean;              // เปิดขายของอัตโนมัติ (VIP) ตอนออกเกม (shared/vipAutoSell.ts)
  gs?: number[]; gt?: string[] | null;   // ขายอุปกรณ์อัตโนมัติ (VIP): สีที่ขาย / ประเภทที่ขาย (null = ทุกประเภท) ตอนออกเกม · ไม่มี = ไม่ขายอุปกรณ์
  vip?: boolean;               // เป็น VIP ตอนออกเกม = EXP ออฟไลน์ +OFFLINE_VIP_EXP_PCT%
  spk?: number;                // วินาทีต่อการฆ่า 1 ตัว จากที่ฆ่าได้จริงก่อนออกเกม (ไม่มี = ค่ากลาง OFFLINE_SEC_PER_KILL · ข้อมูลก่อน 2026-11-01)
}
export interface BotState { day: number; usedMs: number; offAt: number; off: BotOffline | null }

/** VIP ได้ EXP บอทออฟไลน์เพิ่มกี่ % (ผู้ใช้สั่ง 2026-10-19) */
export const OFFLINE_VIP_EXP_PCT = 20;
/** รายงานบอทออฟไลน์ (ส่งให้ client ตอนเข้าเกม · หน้าต่าง client/src/bot/offlineReport.ts) */
export interface BotReport {
  awayMs: number;              // ออฟไลน์นานเท่าไหร่
  ms: number;                  // บอทฝึกจริง (ไม่เกินสตามิน่าที่เหลือตอนออก)
  out: boolean;                // true = สตามิน่าหมดก่อนกลับมา (บอทหยุดไปก่อน)
  map: string; kills: number; exp: number; vip: boolean;
  lv0: number; lv1: number; pct0: number; pct1: number;   // เลเวล/เปอร์เซ็นต์ EXP ก่อน-หลัง
  mons: { type: string; n: number }[];
  items: { item: string; n: number; q?: number }[];   // q = ระดับคุณภาพของอุปกรณ์ (ไม่มี = ของทั่วไป)
  mailed: number;              // อุปกรณ์ที่ส่งเข้าจดหมายเพราะกระเป๋าเต็ม
}

/** จำนวนตัวที่บอทออฟไลน์ฆ่าได้ในเวลา ms */
export const offlineKills = (ms: number, spk: number = OFFLINE_SEC_PER_KILL): number => Math.max(0, Math.floor(ms / 1000 / Math.max(OFFLINE_SEC_PER_KILL, spk)));

/** บอทออฟไลน์คิดจากที่ฆ่าได้จริง (ชุด C 2026-11-01 · เดิมคิดจากเวลาอย่างเดียว = ยืนข้างมอนแรงที่ฆ่าไม่ได้แล้วออกเกมก็ได้ของ):
 *  ดูการฆ่าตอนเปิด auto ใน OFFLINE_RATE_WINDOW_MS ล่าสุดก่อนออกเกม · ฆ่าไม่ถึง OFFLINE_MIN_KILLS ตัว = ไม่มีบอทออฟไลน์ */
export const OFFLINE_RATE_WINDOW_MS = 10 * 60_000;
export const OFFLINE_MIN_KILLS = 3;
export interface AutoKill { t: number; type: string }
/** อัตราฆ่าจริง: มอนที่ฆ่าได้ (ซ้ำตามจำนวน = สุ่มตามสัดส่วนที่ฆ่าจริง · เฉพาะชนิดที่ยังอยู่ในวงบอท) + วินาทีต่อตัว (นับถึงตอนออก ไม่เร็วกว่าค่ากลาง) · null = ไม่พอคิด */
export function offlineRate(kills: readonly AutoKill[], now: number, inCircle: (type: string) => boolean): { mobs: string[]; spk: number } | null {
  const k = kills.filter((x) => now - x.t <= OFFLINE_RATE_WINDOW_MS && x.t <= now && inCircle(x.type));
  if (k.length < OFFLINE_MIN_KILLS) return null;
  const first = Math.min(...k.map((x) => x.t));
  return { mobs: k.slice(-200).map((x) => x.type), spk: Math.max(OFFLINE_SEC_PER_KILL, (now - first) / 1000 / (k.length - 1)) };
}
