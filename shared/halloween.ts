// อีเวนต์ฮาโลวีน (สเปก docs/halloween-event.md · ผู้ใช้สั่ง 2026-10-24) — ค่าทั้งหมด + ฟังก์ชันล้วน ใช้ร่วม client/server
// ขั้นที่ 1: แคนดี้ 5 ระดับ = ไอเทมวัตถุดิบ (มอนดรอปตามเลเวล) → คุยยักษ์แจกขนม (npc_hw_yaksha) แลกเป็นแต้มแคนดี้ · แต้มเก็บใน quests.hw ของตัวละคร
// แลกกับยักษ์ได้วันละ 6,000 แต้ม (HW_DAILY_EXCHANGE_PTS)
// ขั้นที่ 2: หน้ากิจกรรม (กาชา · ร้านแลกด้วยเหรียญ · ซื้อแต้มด้วยทอง · ภารกิจรายวัน · รางวัลสะสม) อยู่ที่ shared/halloweenGacha.ts

/** NPC ยักษ์แจกขนม (นครสุวรรณ · ภาพ sprites/npcs/hw-yaksha) · คุยแล้ว server ส่ง hw_state เปิดหน้าแลก */
export const HW_NPC = "npc_hw_yaksha";
/** ช่วงอีเวนต์ (ms เวลาไทยคิดใน Date.UTC ลบ 7 ชม.) · ยังไม่กำหนดวันเริ่ม = 0 (มอนไม่ดรอปแคนดี้) · ผู้ใช้กำหนดแล้วใส่ที่นี่ */
export const HW_START = Date.UTC(2026, 9, 23, 17);   // 24 ต.ค. 2569 00:00 เวลาไทย (ผู้ใช้สั่ง "เปิดเลยเริ่มวันนี้" 2026-10-24) · สุ่ม/ดรอปถึง 6 พ.ย. · ร้านแลก/แลกแคนดี้ถึง 9 พ.ย.
export const HW_DAYS = 17;               // สุ่ม/ดรอปได้ 17 วัน (เดิม 14 · ผู้ใช้สั่ง 2026-11-08 "เพิ่มเวลากิจกรรมอีก 2 วัน" = ถึง 10 พ.ย. 00:00 · ร้านแลกถึง 13 พ.ย. 00:00)
export const HW_SHOP_EXTRA_DAYS = 3;     // ร้านแลก/แลกแต้มเปิดต่อหลังจบ 3 วัน
const DAY = 86_400_000;
export const hwDropActive = (now: number): boolean => HW_START > 0 && now >= HW_START && now < HW_START + HW_DAYS * DAY;
/** สุ่มกาชา/ซื้อแต้ม/ภารกิจได้ (14 วัน) · ยังไม่กำหนดวันเริ่ม = ปิด (เปิดทดสอบในเครื่องด้วย hwTestOpen ฝั่ง server) */
export const hwPullOpen = (now: number): boolean => hwDropActive(now);
/** ร้านแลกด้วยเหรียญ / รับรางวัลสะสม: 14 วัน + ต่อเวลา 3 วัน */
export const hwShopOpen = (now: number): boolean => HW_START > 0 && now >= HW_START && now < HW_START + (HW_DAYS + HW_SHOP_EXTRA_DAYS) * DAY;
/** เวลาจบช่วงสุ่ม (นับถอยหลังในหน้ากิจกรรม) · ยังไม่กำหนด = 0 */
export const hwEnd = (): number => (HW_START > 0 ? HW_START + HW_DAYS * DAY : 0);
/** แลกแคนดี้เป็นแต้มได้: ระหว่างอีเวนต์ + ช่วงต่อเวลา · ยังไม่กำหนดวันเริ่ม = แลกได้ (ใช้ทดสอบ/ของที่ได้จาก GM) */
export const hwExchangeOpen = (now: number): boolean => HW_START === 0 || (now >= HW_START && now < HW_START + (HW_DAYS + HW_SHOP_EXTRA_DAYS) * DAY);

export interface CandyDef { item: string; name: string; icon: string; pts: number; minLv: number; pct: number }
/** แคนดี้ 5 ระดับ: แต้มต่อชิ้น · มอนเลเวลตั้งแต่ minLv ดรอประดับนี้ · โอกาสดรอปต่อตัว % (ผู้ใช้ยืนยัน 2026-10-24) */
export const CANDIES: readonly CandyDef[] = [
  { item: "candy_t1", name: "ลูกอมเดี่ยว", icon: "candy-t1", pts: 1, minLv: 1, pct: 40 },
  { item: "candy_t2", name: "กองลูกอม", icon: "candy-t2", pts: 5, minLv: 30, pct: 8 },
  { item: "candy_t3", name: "ถุงผ้า", icon: "candy-t3", pts: 25, minLv: 80, pct: 1.6 },
  { item: "candy_t4", name: "ฟักทองแจ็ค", icon: "candy-t4", pts: 100, minLv: 140, pct: 0.4 },
  { item: "candy_t5", name: "โถทองผี", icon: "candy-t5", pts: 500, minLv: 200, pct: 0.08 },
];
export const candyOf = (item: string): CandyDef | undefined => CANDIES.find((c) => c.item === item);
/** ระดับแคนดี้ของมอนเลเวลนี้ (ระดับสูงสุดที่ minLv ≤ เลเวล) */
export const candyTierFor = (level: number): CandyDef => [...CANDIES].reverse().find((c) => level >= c.minLv) ?? CANDIES[0];
/** มอนปกติตายแล้วได้แคนดี้ไหม → รหัสไอเทม หรือ null · บอสสนาม: t3 แน่นอน + 20% เป็น t4 แทน */
export function rollCandy(level: number, boss: boolean, rnd: () => number = Math.random): string | null {
  if (boss) return rnd() < 0.2 ? "candy_t4" : "candy_t3";
  const c = candyTierFor(level);
  return rnd() * 100 < c.pct ? c.item : null;
}

/** แลกแคนดี้กับยักษ์ได้วันละไม่เกินกี่แต้มต่อตัวละคร (ผู้ใช้สั่ง 2026-10-24 · ซื้อแต้มด้วยทอง/สุ่มด้วยทองไม่จำกัด) · วันใหม่ = เที่ยงคืนเวลาไทย */
export const HW_DAILY_EXCHANGE_PTS = 6000;
/** เลขวันตามเวลาไทย (UTC+7) */
export const thaiDay = (now: number): number => Math.floor((now + 7 * 3_600_000) / DAY);

/** สถานะต่อตัวละคร (quests.hw · บันทึกพร้อมกระเป๋า)
 *  pts = แต้มที่ได้ในเกม (แลกแคนดี้ + ภารกิจ) − แต้มที่ใช้ไป · ติดลบได้ เพราะแต้มที่ซื้อด้วยทองนับจาก mall_log (product hw_points) แยก → ยอดใช้ได้ = pts + ที่ซื้อ
 *  day/today = วันที่แลกล่าสุด + แต้มที่แลกวันนั้น · total = แต้มแลกแคนดี้สะสมทั้งหมด (รางวัลสะสม) · mile = รางวัลสะสมที่รับแล้ว
 *  coins = เหรียญแลก · ms = ภารกิจวันนี้ (วัน · ฆ่ามอน · ตีบวก · ที่รับแล้ว) · bday/buys = ครั้งที่ซื้อแต้มวันนี้ (แสดงผล) */
export interface HwState { pts: number; day?: number; today?: number; total?: number; mile?: number[]; coins?: number; ms?: { day: number; kills: number; enh?: number; got: string[] }; bday?: number; buys?: number }
const nat = (x: unknown) => { const n = Math.floor(Number(x)); return Number.isFinite(n) && n > 0 ? Math.min(n, 1e9) : 0; };
const int = (x: unknown) => { const n = Math.floor(Number(x)); return Number.isFinite(n) ? Math.max(-1e9, Math.min(n, 1e9)) : 0; };
export function parseHw(raw: unknown): HwState | undefined {
  const v = raw as Partial<HwState> | null | undefined;
  if (!v || typeof v !== "object") return undefined;
  const st: HwState = { pts: int(v.pts) };
  if (v.day != null) { st.day = nat(v.day); st.today = nat(v.today); }
  if (v.total) st.total = nat(v.total);
  if (Array.isArray(v.mile)) st.mile = v.mile.map(nat).filter(Boolean).slice(0, 20);
  if (v.coins) st.coins = nat(v.coins);
  if (v.ms && typeof v.ms === "object") st.ms = { day: nat(v.ms.day), kills: nat(v.ms.kills), ...(v.ms.enh ? { enh: nat(v.ms.enh) } : {}), got: Array.isArray(v.ms.got) ? v.ms.got.filter((x) => typeof x === "string").slice(0, 10) : [] };
  if (v.bday != null) { st.bday = nat(v.bday); st.buys = nat(v.buys); }
  return st;
}
/** วันนี้แลกได้อีกกี่แต้ม */
export const hwExchangeLeft = (st: HwState | undefined, now: number): number =>
  Math.max(0, HW_DAILY_EXCHANGE_PTS - (st && st.day === thaiDay(now) ? st.today ?? 0 : 0));
/** บวกแต้มที่แลกเข้าสถานะ (นับโควตาวันนี้) */
export function hwAddExchanged(st: HwState | undefined, pts: number, now: number): HwState {
  const day = thaiDay(now), used = st && st.day === day ? st.today ?? 0 : 0;
  return { ...st, pts: (st?.pts ?? 0) + pts, day, today: used + pts, total: (st?.total ?? 0) + pts };
}

/** แผนแลก: sel = จำนวนที่จะแลกต่อระดับ (t1..t5) · have = จำนวนที่มี · left = โควตาแต้มที่เหลือวันนี้ · ตรวจทั้งหมดก่อนหักของ */
export type HwExchangeErr = "CLOSED" | "BAD_REQUEST" | "NOT_ENOUGH" | "NOTHING" | "DAILY_CAP";
export function planExchange(sel: unknown, have: (item: string) => number, open: boolean, left = Infinity): { ok: true; take: [string, number][]; pts: number } | { ok: false; code: HwExchangeErr } {
  if (!open) return { ok: false, code: "CLOSED" };
  if (!Array.isArray(sel) || sel.length !== CANDIES.length) return { ok: false, code: "BAD_REQUEST" };
  const take: [string, number][] = []; let pts = 0;
  for (let i = 0; i < CANDIES.length; i++) {
    const n = sel[i];
    if (typeof n !== "number" || !Number.isInteger(n) || n < 0 || n > 1_000_000) return { ok: false, code: "BAD_REQUEST" };
    if (!n) continue;
    if (have(CANDIES[i].item) < n) return { ok: false, code: "NOT_ENOUGH" };
    take.push([CANDIES[i].item, n]); pts += n * CANDIES[i].pts;
  }
  if (!take.length) return { ok: false, code: "NOTHING" };
  return pts > left ? { ok: false, code: "DAILY_CAP" } : { ok: true, take, pts };
}
export const HW_ERROR_TH: Record<HwExchangeErr, string> = {
  CLOSED: "หมดเวลาแลกแคนดี้แล้ว", BAD_REQUEST: "คำขอไม่ถูกต้อง", NOT_ENOUGH: "แคนดี้ในกระเป๋าไม่พอ", NOTHING: "ยังไม่ได้เลือกแคนดี้",
  DAILY_CAP: `แลกได้วันละไม่เกิน ${HW_DAILY_EXCHANGE_PTS.toLocaleString("en-US")} แต้ม`,
};
