// หน้ากิจกรรมฮาโลวีน (แพ็กผู้ใช้ siam_halloween_pack_v2 · ผู้ใช้เลือก 2026-10-24) — ค่าทั้งหมด + ฟังก์ชันล้วน ใช้ร่วม client/server · server เป็นผู้สุ่ม/หักแต้ม/ให้ของ
//   กาชา: สุ่ม 1 ครั้ง 100 แต้ม · 10 ครั้ง 900 แต้ม · ธรรมดา 94.5% · หายาก (กรอบชื่อ) 4% · ตำนาน (สกินอาวุธ) 1% · ตำนานสูงสุด (ปีก) 0.5% · ไม่มีการันตี
//   ทุกครั้งที่สุ่ม 70% ได้เหรียญแลก 1–4 เหรียญ · ของหายากขึ้นไปที่มีแล้ว (ของซ้ำ) = ได้เหรียญแลกแทนตามค่า coins (ผู้ใช้สั่ง 2026-10-24 ลด 60% จากค่า sh ในแพ็ก: กรอบชื่อ 8 · สกิน 60 · ปีก 24)
//   ร้านแลก: กรอบชื่อ 100 · สกินอาวุธ 300 · ปีก 500 เหรียญ · ซื้อแต้มด้วยทอง 500 แต้ม = 500 ทอง ไม่จำกัด
//   ภารกิจวันนี้ (ล่ามอน 100 ตัว +60 · เข้าเกมประจำวัน +40) · รางวัลสะสมจากแต้มแลกแคนดี้ (ไม่มีปีก/สกิน ตามที่ผู้ใช้สั่ง)
import { thaiDay, type HwState } from "./halloween";

export const HW_PULL_PTS = 100;
export const HW_PULL10_PTS = 900;
/** ซื้อแต้มด้วยทอง: ครั้งละ 500 แต้ม = 500 ทอง (1 ทอง = 1 แต้ม · ผู้ใช้ยืนยัน 2026-10-24) ไม่จำกัด · บันทึก mall_log product HW_POINTS_PRODUCT */
export const HW_BUY_PTS = 500;
export const HW_BUY_GOLD = 500;
export const HW_POINTS_PRODUCT = "hw_points";
/** ตั๋วกาชา: สุ่ม 1 ครั้งฟรี (ได้จากรางวัลสะสม) */
export const HW_TICKET = "hw_ticket";

export type HwRarity = 0 | 1 | 2 | 3;
export const HW_RARITY_TH = ["ธรรมดา", "หายาก", "ตำนาน", "ตำนานสูงสุด"] as const;
export const HW_RATES: readonly number[] = [94.5, 4, 1, 0.5];
export const HW_COIN_CHANCE = 0.7;
export const HW_COIN_MIN = 1;
export const HW_COIN_MAX = 4;

/** ของรางวัล · item ว่าง = เหรียญแลก (count เหรียญ) · w = น้ำหนักในช่องธรรมดา · coins = ได้เหรียญเท่านี้เมื่อเป็นของซ้ำ · price = ราคาในร้านแลก (เหรียญ) */
export interface HwPrize { id: string; r: HwRarity; name: string; item: string; count: number; icon: string; w?: number; coins?: number; price?: number; cat: "common" | "np" | "wskin" | "wing" }
/** ช่องธรรมดา (ผู้ใช้เลือก "ตามที่ตกลง ยาเน้น" แทน ผงตีบวก/ยา/ทอง ในแพ็ก) · น้ำหนักตามสัดส่วนเดิม 25/20/10/20/6.8/2 · เศษขนมเดิม = เหรียญแลก */
const COMMON: HwPrize[] = [
  { id: "c_red", r: 0, name: "ยาแดงใหญ่ ×10", item: "potion_red_big", count: 10, icon: "potion-red-big", w: 25, cat: "common" },
  { id: "c_sky", r: 0, name: "ยาฟ้าใหญ่ ×10", item: "potion_sky_big", count: 10, icon: "potion-sky-big", w: 20, cat: "common" },
  { id: "c_buff", r: 0, name: "ยาบัฟฮาโลวีน ×5", item: "hw_potion", count: 5, icon: "hw-potion", w: 10, cat: "common" },
  { id: "c_coin", r: 0, name: "เหรียญแลก ×15", item: "", count: 15, icon: "", w: 20, cat: "common" },
  { id: "c_exp", r: 0, name: "บัตร x2 EXP 1 ชม.", item: "exp_ticket_1h", count: 1, icon: "exp-x2-card", w: 6.8, cat: "common" },
  { id: "c_drop", r: 0, name: "บัตร x2 ดรอป 1 ชม.", item: "drop_ticket_1h", count: 1, icon: "drop-x2-card", w: 2, cat: "common" },
];
/** กรอบชื่อ 4 แบบ (ภาพ ui/nameplate/np-hw_<k>) */
export const HW_NAMEPLATES = [
  { kind: "hw_wisp", name: "กรอบชื่อไฟกระสือ", h: 30, cl: 30, cr: 30 },
  { kind: "hw_pumpkin", name: "กรอบชื่อฟักทองลายกนก", h: 30, cl: 35, cr: 35 },
  { kind: "hw_tree", name: "กรอบชื่อต้นตะเคียน", h: 30, cl: 31, cr: 31 },
  { kind: "hw_skull", name: "กรอบชื่อกะโหลกจันทน์", h: 30, cl: 27, cr: 27 },
] as const;
/** ปีก 4 แบบ (ภาพ sprites/wings/gacha/<kind>.png) · สวมแล้ว HP สูงสุด +4% INT +4% (HW_WING_PCT) · ความเป็นเจ้าของ = มีไอเทมในกระเป๋า (แบบปีกบอสโลก) */
export const HW_WINGS = [
  { kind: "hw_pumpkin", name: "ปีกฟักทอง" },
  { kind: "hw_batcandy", name: "ปีกค้างคาว" },
  { kind: "hw_ghost", name: "ปีกผีสาง" },
  { kind: "hw_skull", name: "ปีกกะโหลก" },
] as const;
export const HW_WING_PCT = 4;
export const isHwWing = (kind: unknown): boolean => HW_WINGS.some((w) => w.kind === kind);
/** สกินอาวุธ 4 แบบ (ธีม client/src/weaponSkin · item wskin_<kind>_item) */
export const HW_WSKINS = [
  { kind: "hw_pumpkin", name: "สกินอาวุธฟักทองไฟผี" },
  { kind: "hw_wisp", name: "สกินอาวุธไฟกระสือ" },
  { kind: "hw_candy", name: "สกินอาวุธลูกอมสาปแช่ง" },
  { kind: "hw_bone", name: "สกินอาวุธจันทน์ผีหลอก" },
] as const;

export const HW_PRIZES: readonly HwPrize[] = [
  ...COMMON,
  ...HW_NAMEPLATES.map((n): HwPrize => ({ id: `n_${n.kind}`, r: 1, name: n.name, item: `np_${n.kind}_item`, count: 1, icon: `np-${n.kind}`, coins: 8, price: 100, cat: "np" })),
  ...HW_WSKINS.map((s): HwPrize => ({ id: `x_${s.kind}`, r: 2, name: s.name, item: `wskin_${s.kind}_item`, count: 1, icon: `wskin-${s.kind.replace("_", "-")}`, coins: 60, price: 300, cat: "wskin" })),
  ...HW_WINGS.map((w): HwPrize => ({ id: `w_${w.kind}`, r: 3, name: w.name, item: `wing_${w.kind}_item`, count: 1, icon: `wing-${w.kind}`, coins: 24, price: 500, cat: "wing" })),
];
export const hwPrize = (id: unknown): HwPrize | undefined => HW_PRIZES.find((p) => p.id === id);

/** สุ่ม 1 ชิ้น: ระดับตาม HW_RATES → ช่องธรรมดาสุ่มตามน้ำหนัก · ระดับอื่นสุ่มเท่ากัน */
export function rollPrize(rnd: () => number = Math.random): HwPrize {
  let x = rnd() * 100, r: HwRarity = 0;
  for (let i = 0; i < HW_RATES.length; i++) { if ((x -= HW_RATES[i]) < 0) { r = i as HwRarity; break; } r = 3; }
  const pool = HW_PRIZES.filter((p) => p.r === r);
  if (r) return pool[Math.floor(rnd() * pool.length) % pool.length];
  let y = rnd() * pool.reduce((a, p) => a + (p.w ?? 0), 0);
  for (const p of pool) if ((y -= p.w ?? 0) < 0) return p;
  return pool[pool.length - 1];
}

export interface HwPullOut { id: string; dup: boolean; coins: number }
/** แผนสุ่ม n ครั้ง · owned = ไอเทมของรางวัลที่มีอยู่แล้ว (ซ้ำ = เหรียญ) · ได้ของชิ้นเดียวกันสองครั้งในรอบเดียว ครั้งหลังนับเป็นของซ้ำ */
export function planPull(n: 1 | 10, owned: ReadonlySet<string>, rnd: () => number = Math.random): { results: HwPullOut[]; bonus: number; coins: number; grant: [string, number][] } {
  const have = new Set(owned), results: HwPullOut[] = [], grant = new Map<string, number>();
  let bonus = 0, coins = 0;
  for (let i = 0; i < n; i++) {
    const p = rollPrize(rnd);
    if (!p.item) { coins += p.count; results.push({ id: p.id, dup: false, coins: p.count }); }
    else if (p.r > 0 && have.has(p.item)) { coins += p.coins ?? 0; results.push({ id: p.id, dup: true, coins: p.coins ?? 0 }); }
    else { have.add(p.item); grant.set(p.item, (grant.get(p.item) ?? 0) + p.count); results.push({ id: p.id, dup: false, coins: 0 }); }
    if (rnd() < HW_COIN_CHANCE) bonus += HW_COIN_MIN + Math.floor(rnd() * (HW_COIN_MAX - HW_COIN_MIN + 1));
  }
  return { results, bonus, coins: coins + bonus, grant: [...grant] };
}

/** ราคาสุ่ม (แต้ม) */
export const hwPullCost = (n: 1 | 10): number => (n === 10 ? HW_PULL10_PTS : HW_PULL_PTS);

export type HwGachaErr = "CLOSED" | "BAD_REQUEST" | "NOT_ENOUGH_PTS" | "NOT_ENOUGH_COINS" | "NOT_ENOUGH_GOLD" | "OWNED" | "NOT_READY" | "BUSY" | "DONE" | "SAVE_FAILED";
export const HW_GACHA_ERR_TH: Record<HwGachaErr, string> = {
  CLOSED: "ไม่อยู่ในช่วงกิจกรรม", BAD_REQUEST: "คำขอไม่ถูกต้อง", NOT_ENOUGH_PTS: "แต้มแคนดี้ไม่พอ", NOT_ENOUGH_COINS: "เหรียญแลกไม่พอ",
  NOT_ENOUGH_GOLD: "ทองไม่พอ", OWNED: "มีของชิ้นนี้แล้ว", NOT_READY: "ระบบยังไม่พร้อม ลองใหม่อีกครั้ง", BUSY: "กำลังทำรายการอยู่", DONE: "รับไปแล้ว", SAVE_FAILED: "ทำรายการไม่สำเร็จ ลองใหม่อีกครั้ง (ไม่เสียทอง)",
};

/** รางวัลสะสม (นับแต้มที่แลกแคนดี้สะสม HwState.total) · ผู้ใช้สั่งเอาปีกสุ่ม (5,000) / สกินอาวุธ (8,000) ออก */
export interface HwMile { at: number; label: string; coins?: number; item?: string; count?: number; np?: boolean }
export const HW_MILES: readonly HwMile[] = [
  { at: 500, label: "เหรียญแลก ×20", coins: 20 },
  { at: 1500, label: "ตั๋วกาชา ×2", item: HW_TICKET, count: 2 },
  { at: 3000, label: "กรอบชื่อสุ่ม 1 ชิ้น", np: true },
];
/** กรอบชื่อสุ่มของรางวัลสะสม: สุ่มจากแบบที่ยังไม่มี · มีครบแล้ว = เหรียญเท่าของซ้ำ */
export function rollMileNameplate(owned: ReadonlySet<string>, rnd: () => number = Math.random): { item: string } | { coins: number } {
  const left = HW_PRIZES.filter((p) => p.cat === "np" && !owned.has(p.item));
  return left.length ? { item: left[Math.floor(rnd() * left.length) % left.length].item } : { coins: 8 };
}

/** ภารกิจวันนี้ · "ล้มมอนอีเวนต์ 5 ตัว +100" ในแพ็ก ผู้ใช้สั่งเปลี่ยนเป็น "ตีบวก 50 ครั้ง" (2026-10-24 · สำเร็จหรือไม่ก็นับ) */
export interface HwMission { id: string; name: string; need: number; pts: number; icon: "sw" | "cal" | "bolt" }
export const HW_MISSIONS: readonly HwMission[] = [
  { id: "kill", name: "ล่ามอน 100 ตัว", need: 100, pts: 60, icon: "sw" },
  { id: "login", name: "เข้าเกมประจำวัน", need: 1, pts: 40, icon: "cal" },
  { id: "enh", name: "ตีบวก 50 ครั้ง", need: 50, pts: 100, icon: "bolt" },
];
/** ภารกิจของวันนี้ (วันใหม่ = เริ่มนับใหม่) */
export const hwMsToday = (st: HwState | undefined, now: number): { day: number; kills: number; enh?: number; got: string[] } => {
  const day = thaiDay(now);
  return st?.ms && st.ms.day === day ? st.ms : { day, kills: 0, got: [] };
};
export const hwMsProgress = (m: HwMission, ms: { kills: number; enh?: number }): number => Math.min(m.need, m.id === "kill" ? ms.kills : m.id === "enh" ? ms.enh ?? 0 : 1);
/** ครั้งที่ซื้อแต้มวันนี้ */
export const hwBuysToday = (st: HwState | undefined, now: number): number => (st?.bday === thaiDay(now) ? st.buys ?? 0 : 0);

/** ข้อมูลหน้ากิจกรรม (server → client) */
export interface HwView {
  pts: number; gold: number; coins: number; total: number; mile: number[]; tickets: number; buys: number;
  ms: { id: string; cur: number; got: boolean }[]; owned: string[]; end: number; pull: boolean; shop: boolean;
}
