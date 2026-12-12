// กิจกรรมลอยกระทงสวรรค์ (pack-20261117 05_loy_krathong_event · event_data.json · ผู้ใช้อนุมัติ 2026-11-17)
// ค่าทั้งหมด + ฟังก์ชันล้วน ใช้ร่วม client/server · server เป็นผู้สุ่ม/หักตั๋ว-แต้มบุญ-เหรียญ/ตรวจขีดจำกัด/ให้ของทุกอย่าง
// สถานะต่อตัวละคร: quests.loy (LoyState) · ขีดจำกัดร้านแลก + รางวัลโปรเติม = ต่อบัญชี (mall_log user_id "loy:<บัญชี>" · server/src/loyStore.ts)
import { LOY_CARDS, loyCardItem, loyCardsOfTier } from "./loyCards";

// ---------- เวลา (ms · เวลาไทย = UTC+7) ตั้งที่นี่ที่เดียว ----------
const TH = (y: number, mo: number, d: number, h = 0, mi = 0): number => Date.UTC(y, mo - 1, d, h - 7, mi);
/** เริ่มกิจกรรม: 18 พ.ย. 2569 00:00 (ผู้ใช้สั่ง "เริ่มทันทีที่ deploy" · ข่าวในเกมเขียน 18 ถึง 30 พ.ย.) */
export const LOY_START = TH(2026, 11, 18);
/** จบกิจกรรม (ลอย/ดรอปวัตถุดิบ/ภารกิจ/แลกแต้มบุญ): 1 ธ.ค. 00:00 = สิ้นวันที่ 30 พ.ย. (eventEndUTC 2026-11-30T17:00:00Z) */
export const LOY_END = TH(2026, 12, 11);   // ต่อ 10 วัน (ผู้ใช้สั่ง 2026-11-24 "ต่อช่วงเวลา กิจกรรมลอยกระทงอีก 10 วัน" · เดิม TH(2026, 12, 1) = สิ้นวันที่ 30 พ.ย.) → สิ้นวันที่ 10 ธ.ค. · x2 EXP/ดรอป (eventConfig) ต่อตามด้วย
/** ร้านแลก/รับรางวัลสะสม/รับโปรเติม เปิดต่อหลังจบกิจกรรม 3 วัน: ถึงสิ้นวันที่ 13 ธ.ค. (เดิม 3 ธ.ค. · ต่อ 10 วันตาม LOY_END) */
export const LOY_SHOP_END = TH(2026, 12, 14);
/** ยอดเติมสะสมนับตั้งแต่ 17 พ.ย. 00:00 ถึงจบกิจกรรม */
export const LOY_TOPUP_FROM = TH(2026, 11, 17);
export const LOY_TOPUP_TO = LOY_END;
/** คืนวันเพ็ญ 24 พ.ย. 19:00 ถึง 23:00: ดรอปวัตถุดิบและแต้มบุญ ×2 */
export const LOY_MOON_FROM = TH(2026, 11, 24, 19);
export const LOY_MOON_TO = TH(2026, 11, 24, 23);
export const LOY_MOON_MULT = 2;
export const loyActive = (now: number): boolean => now >= LOY_START && now < LOY_END;
export const loyShopOpen = (now: number): boolean => now >= LOY_START && now < LOY_SHOP_END;
export const loyFullMoon = (now: number): boolean => now >= LOY_MOON_FROM && now < LOY_MOON_TO;
export const loyMult = (now: number): number => (loyFullMoon(now) ? LOY_MOON_MULT : 1);
/** วันของภารกิจ/โควตาแลก: รีเซ็ต 05:00 เวลาไทย */
const DAY = 86_400_000;
export const loyDay = (now: number): number => Math.floor((now + 7 * 3_600_000 - 5 * 3_600_000) / DAY);
/** เวลารีเซ็ตถัดไป (ms) */
export const loyNextReset = (now: number): number => (loyDay(now) + 1) * DAY - 2 * 3_600_000;

// ---------- ไอเทม ----------
export const LOY_NPC = "npc_yak_kind";   // นางยักษ์นพมาศ (นครสุวรรณ 16,11)
export const LOY_TICKET = "loy_ticket";
export const LOY_POTION = "loy_potion";
export const LOY_POTION_HEAL = 500, LOY_POTION_SP = 500;
/** วัตถุดิบ 5 ชนิด: แต้มบุญต่อชิ้น · มอนเลเวลตั้งแต่ minLv ดรอป pct% ต่อตัว (สุ่มแยกทุกชนิด) · boss = โอกาสจากบอสสนาม */
export interface LoyMat { item: string; name: string; pt: number; minLv: number; pct: number; boss?: number; img: string }
export const LOY_MATS: readonly LoyMat[] = [
  { item: "loy_m1", name: "ใบตอง", pt: 1, minLv: 1, pct: 5, img: "mat_leaf" },
  { item: "loy_m2", name: "ดอกดาวเรือง", pt: 5, minLv: 30, pct: 1, img: "mat_marigold" },
  { item: "loy_m3", name: "ธูปเทียนแพ", pt: 25, minLv: 80, pct: 0.2, img: "mat_candle" },
  { item: "loy_m4", name: "กระทงใบตอง", pt: 100, minLv: 140, pct: 0.04, boss: 10, img: "mat_krathong" },
  { item: "loy_m5", name: "กระทงทองคำ", pt: 500, minLv: 200, pct: 0.008, img: "mat_goldkt" },
];
export const LOY_LEAF = LOY_MATS[0].item;
export const loyMatDesc = (m: LoyMat): string => `ดรอป ${m.pct}% · มอน Lv.${m.minLv}+${m.boss ? ` · บอสสนาม ${m.boss}%` : ""}`;
/** ดรอปวัตถุดิบตอนมอนตาย (เรียกเฉพาะช่วงกิจกรรม · ไม่ใช่ดันเจี้ยน/หอคอย/บอสโลก) · mult = คืนวันเพ็ญ ×2 */
export function rollLoyMats(level: number, boss: boolean, mult = 1, rnd: () => number = Math.random): string[] {
  const out: string[] = [];
  for (const m of LOY_MATS) {
    const pct = boss && m.boss ? m.boss : level >= m.minLv ? m.pct : 0;
    if (pct > 0 && rnd() * 100 < pct * mult) out.push(m.item);
  }
  return out;
}

/** ปีก 4 แบบ (ไม่กระพือ · วาดด้วย V2Wings) · ATK หรือ MATK +5% ขณะสวม */
export interface LoyWing { id: string; kind: string; item: string; name: string; atk: number; matk: number; dup: number; img: string }
export const LOY_WINGS: readonly LoyWing[] = [
  { id: "wLeaf", kind: "v2_loyleaf", item: "wing_v2_loyleaf_item", name: "ปีกใบตองกระทง", atk: 5, matk: 0, dup: 10, img: "leaf" },
  { id: "wLantern", kind: "v2_loylantern", item: "wing_v2_loylantern_item", name: "ปีกโคมลอย", atk: 5, matk: 0, dup: 25, img: "lantern" },
  { id: "wRiver", kind: "v2_loyriver", item: "wing_v2_loyriver_item", name: "ปีกสายน้ำจันทรา", atk: 0, matk: 5, dup: 25, img: "river" },
  { id: "wMoon", kind: "v2_loymoon", item: "wing_v2_loymoon_item", name: "ปีกจันทร์เพ็ญสวรรค์", atk: 0, matk: 5, dup: 60, img: "moon" },
];
export const loyWingOf = (kind: unknown): LoyWing | undefined => LOY_WINGS.find((w) => w.kind === kind);
export const loyWingPct = (kind: unknown): { atk: number; matk: number } | null => { const w = loyWingOf(kind); return w ? { atk: w.atk, matk: w.matk } : null; };
export const loyWingStatText = (w: LoyWing): string => (w.atk ? `ATK +${w.atk}%` : `MATK +${w.matk}%`);
/** กรอบชื่อ 6 แบบ (ภาพ ui/nameplate/np-<kind>_L/M/R) */
export interface LoyNp { id: string; kind: string; item: string; name: string; img: string }
export const LOY_NAMEPLATES: readonly LoyNp[] = [
  { id: "npLeaf", kind: "loy_leaf", item: "np_loy_leaf_item", name: "กรอบชื่อใบตองดาวเรือง", img: "np_leaf" },
  { id: "npLantern", kind: "loy_lantern", item: "np_loy_lantern_item", name: "กรอบชื่อโคมลอย", img: "np_lantern" },
  { id: "npMoon", kind: "loy_moon", item: "np_loy_moon_item", name: "กรอบชื่อจันทร์เพ็ญ", img: "np_moon" },
  { id: "npLotus", kind: "loy_lotus", item: "np_loy_lotus_item", name: "กรอบชื่อบัวทิพย์", img: "np_lotus" },
  { id: "npGold", kind: "loy_gold", item: "np_loy_gold_item", name: "กรอบชื่อกระทงทอง", img: "np_goldkt" },
  { id: "npFull", kind: "loy_full", item: "np_loy_full_item", name: "กรอบชื่อเพ็ญเดือนสิบสอง", img: "np_fullmoon" },
];
/** สกินอาวุธ 5 แบบ (ธีม client/src/weaponSkin loy_*) */
export const LOY_WSKINS: readonly { id: string; kind: string; item: string; name: string; desc: string }[] = [
  { id: "ws_leaf", kind: "loy_leaf", item: "wskin_loy_leaf_item", name: "สกินอาวุธใบตองกระทง", desc: "อาวุธลายใบตอง + เลขดาเมจกระทง" },
  { id: "ws_river", kind: "loy_river", item: "wskin_loy_river_item", name: "สกินอาวุธสายน้ำจันทรา", desc: "อาวุธคลื่นน้ำ + เลขดาเมจระลอกน้ำ" },
  { id: "ws_candle", kind: "loy_candle", item: "wskin_loy_candle_item", name: "สกินอาวุธประทีปดาวเรือง", desc: "อาวุธทองลายไหม + เลขดาเมจดาวเรือง" },
  { id: "ws_lantern", kind: "loy_lantern", item: "wskin_loy_lantern_item", name: "สกินอาวุธโคมลอยเพลิงทอง", desc: "อาวุธไฟส้มทอง โคมลอยจิ๋ว + เลขดาเมจโคมลอย" },
  { id: "ws_moon", kind: "loy_moon", item: "wskin_loy_moon_item", name: "สกินอาวุธจันทร์เพ็ญ", desc: "อาวุธเงินนวลแสงจันทร์ + เลขดาเมจจันทร์เต็มดวง" },
];

/** รหัสของรางวัลในแพ็ก → ไอเทมในเกม (ของจากกิจกรรมผูกตัวละครทุกชิ้น ยกเว้นผ้ายันต์ที่เกมยังไม่มีแบบผูก) */
export const LOY_ITEM: Readonly<Record<string, string>> = {
  ticket: LOY_TICKET, potLoy: LOY_POTION,
  luck: "charm_luck_cb", guard: "charm_protect_cb", yReoff: "reroll_scroll_cb", yLine: "reroll_line_cb", yLock: "reroll_lock_cb",
  yUnel: "yan_unelem_cb", yUncard: "yan_uncard_cb", yPha: "pha_yant",
  mvW: "yan_move_wht_cb", mvG: "yan_move_grn_cb", mvB: "yan_move_blu_cb", mvP: "yan_move_pur_cb", mvO: "yan_move_org_cb", mvR: "yan_move_red_cb",
  bar: "rainbow_bar",
  expX2: "exp_ticket_1h_cb", dropX2: "drop_ticket_1h_cb",   // บัตร x2 EXP / x2 ดรอป 1 ชม. แบบผูกตัวละคร (ผู้ใช้สั่ง 2026-11-22 "เพิ่มบัตรคูณสอง คูณดรอปในกิจกรรมกระทง")
  ...Object.fromEntries(LOY_WINGS.map((w) => [w.id, w.item])),
  ...Object.fromEntries(LOY_NAMEPLATES.map((n) => [n.id, n.item])),
  ...Object.fromEntries(LOY_WSKINS.map((s) => [s.id, s.item])),
  ...Object.fromEntries(LOY_CARDS.map((c) => [`cd_${c.id}`, loyCardItem(c.id)])),
};

// ---------- สกุลเงิน ----------
export const LOY_FLOAT_MERIT = 90;          // ลอย 1 ใบ = ตั๋ว 1 ใบ หรือ 90 แต้มบุญ (ใช้ตั๋วก่อน)
export const LOY_COIN_CHANCE = 0.5;          // ลอยแต่ละใบ 50% ได้เหรียญแลก 1 ถึง 3 (เดิม 15% ได้ 1 ถึง 2 · ผู้เล่นบ่นเหรียญน้อย ผู้ใช้สั่ง 2026-11-23)
export const LOY_EX_DAILY = 5000;            // แลกวัตถุดิบเป็นแต้มบุญได้วันละ 5,000 แต้ม (เดิม 1,500 · ผู้เล่นขอ ผู้ใช้สั่ง 2026-11-22 "เอาตามนี้") · รีเซ็ต 05:00
export const LOY_BUY_MERIT = 500, LOY_BUY_GOLD = 500, LOY_MERIT_PRODUCT = "loy_merit";   // ซื้อแต้มบุญด้วยทอง 500 = 500 ไม่จำกัด (mall_log ของตัวละคร)

// ---------- ลอยกระทง ----------
export type LoyRarity = 0 | 1 | 2 | 3;
export const LOY_RARITY_TH = ["ธรรมดา", "หายาก", "ตำนาน", "ตำนานสูงสุด"] as const;
export const LOY_RATES: readonly number[] = [97.8, 1.8, 0.35, 0.05];
/** ของในกระทง · w = น้ำหนักในช่องธรรมดา (ระดับอื่นสุ่มเท่ากัน) · coin = เหรียญแลกล้วน · dup = ของซ้ำแตกเป็นเหรียญ · cardT = การ์ดสุ่มระดับนั้น */
export interface LoyPrize { id: string; r: LoyRarity; name: string; item?: string; count: number; w?: number; coin?: number; dup?: number; cardT?: number; icon: string }
export const LOY_PRIZES: readonly LoyPrize[] = [
  { id: "potLoy", r: 0, name: "ยาลอยกระทง ×3", item: LOY_POTION, count: 3, w: 50, icon: "potLoy" },
  { id: "coin3", r: 0, name: "เหรียญแลก ×3", count: 3, w: 8, coin: 3, icon: "coin" },
  { id: "luck", r: 0, name: "ยันต์เสริมโชค", item: LOY_ITEM.luck, count: 1, w: 20, icon: "luck" },
  { id: "guard", r: 0, name: "ยันต์กันลดระดับ", item: LOY_ITEM.guard, count: 1, w: 12, icon: "guard" },
  { id: "yLine", r: 0, name: "ยันต์รีแถว", item: LOY_ITEM.yLine, count: 1, w: 10, icon: "yLine" },
  { id: "card1", r: 0, name: "การ์ด ★1 สุ่ม 1 ใน 6 ใบ", count: 1, w: 4, cardT: 1, icon: "card1" },
  { id: "wLeaf", r: 1, name: "ปีกใบตองกระทง", item: LOY_ITEM.wLeaf, count: 1, dup: 10, icon: "wLeaf" },
  { id: "npLeaf", r: 1, name: "กรอบชื่อใบตองดาวเรือง", item: LOY_ITEM.npLeaf, count: 1, dup: 3, icon: "npLeaf" },
  { id: "npLantern", r: 1, name: "กรอบชื่อโคมลอย", item: LOY_ITEM.npLantern, count: 1, dup: 3, icon: "npLantern" },
  { id: "npMoon", r: 1, name: "กรอบชื่อจันทร์เพ็ญ", item: LOY_ITEM.npMoon, count: 1, dup: 3, icon: "npMoon" },
  { id: "npLotus", r: 1, name: "กรอบชื่อบัวทิพย์", item: LOY_ITEM.npLotus, count: 1, dup: 3, icon: "npLotus" },
  { id: "card2", r: 1, name: "การ์ด ★2 สุ่ม 1 ใน 5 ใบ", count: 1, cardT: 2, icon: "card2" },
  { id: "wLantern", r: 2, name: "ปีกโคมลอย", item: LOY_ITEM.wLantern, count: 1, dup: 25, icon: "wLantern" },
  { id: "wRiver", r: 2, name: "ปีกสายน้ำจันทรา", item: LOY_ITEM.wRiver, count: 1, dup: 25, icon: "wRiver" },
  { id: "wMoon", r: 3, name: "ปีกจันทร์เพ็ญสวรรค์", item: LOY_ITEM.wMoon, count: 1, dup: 60, icon: "wMoon" },
];
export const loyPrize = (id: unknown): LoyPrize | undefined => LOY_PRIZES.find((p) => p.id === id);
/** โอกาสต่อชิ้น (%) สำหรับตารางในหน้าลอยกระทง */
export function loyPrizePct(p: LoyPrize): number {
  const pool = LOY_PRIZES.filter((x) => x.r === p.r);
  if (p.r > 0) return LOY_RATES[p.r] / pool.length;
  return (LOY_RATES[0] * (p.w ?? 0)) / pool.reduce((a, x) => a + (x.w ?? 0), 0);
}
export function rollLoyPrize(rnd: () => number = Math.random): LoyPrize {
  let x = rnd() * 100, r: LoyRarity = 3;
  for (let i = 0; i < LOY_RATES.length; i++) { if ((x -= LOY_RATES[i]) < 0) { r = i as LoyRarity; break; } }
  const pool = LOY_PRIZES.filter((p) => p.r === r);
  if (r) return pool[Math.floor(rnd() * pool.length) % pool.length];
  let y = rnd() * pool.reduce((a, p) => a + (p.w ?? 0), 0);
  for (const p of pool) if ((y -= p.w ?? 0) < 0) return p;
  return pool[pool.length - 1];
}
/** ผลลอย 1 ใบ: id ของรางวัล · item ที่ได้ (การ์ด = ใบที่สุ่มได้) · dup = ของซ้ำแตกเป็นเหรียญ · coins = เหรียญจากใบนี้ (ของซ้ำ/เหรียญล้วน/แถม 50%) */
export interface LoyFloatOut { id: string; item?: string; count: number; dup: boolean; coins: number; bonus: number }
/** วางแผนลอย n ใบ · owned = ปีก/กรอบชื่อที่มีแล้ว (ซ้ำ = เหรียญ) · ได้ซ้ำในรอบเดียวกัน ใบหลังนับเป็นของซ้ำ */
export function planLoyFloat(n: number, owned: ReadonlySet<string>, rnd: () => number = Math.random): { results: LoyFloatOut[]; coins: number; grant: [string, number][] } {
  const have = new Set(owned), results: LoyFloatOut[] = [], grant = new Map<string, number>();
  let coins = 0;
  for (let i = 0; i < n; i++) {
    const p = rollLoyPrize(rnd);
    let out: LoyFloatOut;
    if (p.coin) out = { id: p.id, count: p.coin, dup: false, coins: p.coin, bonus: 0 };
    else if (p.cardT) {
      const pool = loyCardsOfTier(p.cardT), c = pool[Math.floor(rnd() * pool.length) % pool.length], item = loyCardItem(c.id);
      out = { id: p.id, item, count: 1, dup: false, coins: 0, bonus: 0 };
    } else if (p.dup !== undefined && p.item && have.has(p.item)) out = { id: p.id, item: p.item, count: 1, dup: true, coins: p.dup, bonus: 0 };
    else { if (p.dup !== undefined && p.item) have.add(p.item); out = { id: p.id, item: p.item, count: p.count, dup: false, coins: 0, bonus: 0 }; }
    if (!out.dup && out.item) grant.set(out.item, (grant.get(out.item) ?? 0) + out.count);
    if (rnd() < LOY_COIN_CHANCE) { out.bonus = 1 + Math.min(2, Math.floor(rnd() * 3)); out.coins += out.bonus; }
    coins += out.coins;
    results.push(out);
  }
  return { results, coins, grant: [...grant] };
}
/** ค่าลอย n ใบ: ใช้ตั๋วก่อน ที่เหลือใบละ 90 แต้มบุญ */
export const loyFloatCost = (n: number, tickets: number): { tickets: number; merit: number } => {
  const t = Math.max(0, Math.min(n, Math.floor(tickets)));
  return { tickets: t, merit: (n - t) * LOY_FLOAT_MERIT };
};

// ---------- แลกวัตถุดิบเป็นแต้มบุญ ----------
export type LoyExErr = "CLOSED" | "BAD_REQUEST" | "NOT_ENOUGH" | "NOTHING" | "DAILY_CAP";
export function planLoyExchange(sel: unknown, have: (item: string) => number, left: number): { ok: true; take: [string, number][]; pts: number } | { ok: false; code: LoyExErr } {
  if (!Array.isArray(sel) || sel.length !== LOY_MATS.length) return { ok: false, code: "BAD_REQUEST" };
  const take: [string, number][] = []; let pts = 0;
  for (let i = 0; i < LOY_MATS.length; i++) {
    const n = sel[i];
    if (typeof n !== "number" || !Number.isInteger(n) || n < 0 || n > 1_000_000) return { ok: false, code: "BAD_REQUEST" };
    if (!n) continue;
    if (have(LOY_MATS[i].item) < n) return { ok: false, code: "NOT_ENOUGH" };
    take.push([LOY_MATS[i].item, n]); pts += n * LOY_MATS[i].pt;
  }
  if (!take.length) return { ok: false, code: "NOTHING" };
  return pts > left ? { ok: false, code: "DAILY_CAP" } : { ok: true, take, pts };
}

// ---------- ร้านแลก (เหรียญ · จำกัดต่อบัญชีตลอดกิจกรรม) ----------
export type LoyShopCat = "cos" | "yan" | "card" | "etc";
export const LOY_SHOP_CATS: readonly [LoyShopCat | "all", string][] = [["all", "ทั้งหมด"], ["cos", "ปีกและกรอบชื่อ"], ["yan", "ยันต์"], ["card", "การ์ด"], ["etc", "อื่นๆ"]];
export interface LoyShopItem { id: string; c: LoyShopCat; name: string; item: string; count: number; price: number; lim: number; desc?: string; icon: string; ws?: string; card?: string; wing?: string }
const S = (id: string, c: LoyShopCat, name: string, price: number, lim: number, extra: Partial<LoyShopItem> = {}): LoyShopItem => ({ id, c, name, item: LOY_ITEM[id], count: 1, price, lim, icon: id, ...extra });
export const LOY_SHOP: readonly LoyShopItem[] = [
  S("npLeaf", "cos", "กรอบชื่อใบตองดาวเรือง", 100, 1), S("npLantern", "cos", "กรอบชื่อโคมลอย", 100, 1), S("npMoon", "cos", "กรอบชื่อจันทร์เพ็ญ", 100, 1), S("npLotus", "cos", "กรอบชื่อบัวทิพย์", 100, 1),
  S("wLeaf", "cos", "ปีกใบตองกระทง", 250, 1, { wing: "v2_loyleaf", desc: "ATK +5%" }), S("wLantern", "cos", "ปีกโคมลอย", 450, 1, { wing: "v2_loylantern", desc: "ATK +5%" }),
  S("wRiver", "cos", "ปีกสายน้ำจันทรา", 450, 1, { wing: "v2_loyriver", desc: "MATK +5%" }), S("wMoon", "cos", "ปีกจันทร์เพ็ญสวรรค์", 900, 1, { wing: "v2_loymoon", desc: "MATK +5%" }),
  S("ws_leaf", "cos", "สกินอาวุธใบตองกระทง", 300, 1, { ws: "loy_leaf", desc: "อาวุธลายใบตอง + เลขดาเมจกระทง" }),
  S("ws_river", "cos", "สกินอาวุธสายน้ำจันทรา", 450, 1, { ws: "loy_river", desc: "อาวุธคลื่นน้ำ + เลขดาเมจระลอกน้ำ" }),
  S("ws_candle", "cos", "สกินอาวุธประทีปดาวเรือง", 600, 1, { ws: "loy_candle", desc: "อาวุธทองลายไหม + เลขดาเมจดาวเรือง" }),
  S("guard", "yan", "ยันต์กันลดระดับ", 10, 10, { desc: "ตีบวกล้มแล้วไม่ลดระดับ" }), S("luck", "yan", "ยันต์เสริมโชค", 20, 10, { desc: "โอกาสตีบวกสำเร็จ +10%" }),
  S("yReoff", "yan", "ยันต์รีออฟ", 10, 10, { desc: "สุ่มออฟใหม่ทั้งชิ้น" }), S("yLine", "yan", "ยันต์รีแถว", 6, 30, { desc: "สุ่มออฟใหม่ 1 แถว" }),
  S("yLock", "yan", "ยันต์ล็อครีออฟ", 30, 5, { desc: "ล็อก 1 แถวตอนรีออฟ" }), S("yUnel", "yan", "ยันต์ถอดธาตุ", 15, 5, { desc: "ถอดธาตุ ได้ม้วนคืน" }),
  S("yUncard", "yan", "ยันต์ถอดการ์ด", 15, 5, { desc: "ถอดการ์ดคืนกระเป๋า" }), S("yPha", "yan", "ผ้ายันต์", 10, 10, { desc: "ใช้ลงยันต์อาวุธหรือชุด" }),
  S("mvW", "yan", "ยันต์ย้ายตีบวกขาว", 4, 5, { desc: "ย้ายค่าบวกไปชิ้นขาว" }), S("mvG", "yan", "ยันต์ย้ายตีบวกเขียว", 8, 5, { desc: "ย้ายค่าบวกไปชิ้นเขียว" }),
  S("mvB", "yan", "ยันต์ย้ายตีบวกฟ้า", 16, 3, { desc: "ย้ายค่าบวกไปชิ้นฟ้า" }), S("mvP", "yan", "ยันต์ย้ายตีบวกม่วง", 30, 3, { desc: "ย้ายค่าบวกไปชิ้นม่วง" }),
  S("mvO", "yan", "ยันต์ย้ายตีบวกส้ม", 60, 2, { desc: "ย้ายค่าบวกไปชิ้นส้ม" }),
  S("cd_c12_giantess", "card", "การ์ดนางยักษ์นพมาศ", 150, 1, { card: "c12_giantess", desc: "การ์ด ★3 · ATK/MATK +7% · HP +5%" }),
  S("cd_c13_bua_thip", "card", "การ์ดยายบัวทิพย์", 150, 1, { card: "c13_bua_thip", desc: "การ์ด ★3 · EXP +8% · ฟื้น HP/SP +10%" }),
  S("cd_c14_kinnari", "card", "การ์ดกินรีคืนเพ็ญ", 150, 1, { card: "c14_kinnari", desc: "การ์ด ★3 · ATK/MATK +6% · ตีเร็ว +5%" }),
  S("ticket", "etc", "ตั๋วลอยกระทง", 12, 30, { desc: "ลอยกระทงฟรี 1 ครั้ง" }),
  S("potLoy", "etc", "ยาลอยกระทง ×5", 3, 30, { count: 5, desc: "HP +500 · SP +500" }),
  S("expX2", "etc", "บัตร x2 EXP 1 ชม.", 10, 10, { desc: "EXP x2 นาน 1 ชม. (นับเวลาออนไลน์)" }),
  S("dropX2", "etc", "บัตร x2 ดรอป 1 ชม.", 10, 10, { desc: "ดรอป x2 นาน 1 ชม. (นับเวลาออนไลน์)" }),
];
export const loyShopItem = (id: unknown): LoyShopItem | undefined => LOY_SHOP.find((s) => s.id === id);
/** ชื่อ product ใน mall_log ของรายการร้าน (นับต่อบัญชี) */
export const loyShopProduct = (id: string): string => `loy_shop_${id}`;

// ---------- ภารกิจรายวัน (รีเซ็ต 05:00) ----------
export type LoyCounter = "login" | "pray" | "kill" | "fboss" | "dg" | "leaf" | "ex" | "float" | "enh";
export const LOY_COUNTERS: readonly LoyCounter[] = ["login", "pray", "kill", "fboss", "dg", "leaf", "ex", "float", "enh"];
export interface LoyMission { id: string; name: string; desc: string; target: number; merit: number; counter: LoyCounter; icon: string }
export const LOY_MISSIONS: readonly LoyMission[] = [
  { id: "login", name: "เข้าเกมวันนี้", desc: "ล็อกอินครั้งแรกของวัน", target: 1, merit: 30, counter: "login", icon: "ms_login" },
  { id: "pray", name: "อธิษฐานริมน้ำ", desc: "คุยกับนางยักษ์นพมาศ เลือก \"อธิษฐานรับพร\"", target: 1, merit: 30, counter: "pray", icon: "ms_pray" },
  { id: "kill1", name: "ล่ามอน 200 ตัว", desc: "มอนทุกแมพ", target: 200, merit: 40, counter: "kill", icon: "ms_kill1" },
  { id: "kill2", name: "ล่ามอน 1,000 ตัว", desc: "มอนทุกแมพ", target: 1000, merit: 60, counter: "kill", icon: "ms_kill2" },
  { id: "fboss", name: "ล่าบอสสนาม 1 ตัว", desc: "บอสสนามทุกแมพ ต้องร่วมตีหรือได้แบ่ง EXP", target: 1, merit: 50, counter: "fboss", icon: "ms_fboss" },
  { id: "dg", name: "เคลียร์ดันเจี้ยน 1 ครั้ง", desc: "ดันเจี้ยนใดก็ได้", target: 1, merit: 50, counter: "dg", icon: "ms_dg" },
  { id: "leaf", name: "เก็บใบตอง 20 ใบ", desc: "ดรอปจากมอน ช่วงกิจกรรม", target: 20, merit: 30, counter: "leaf", icon: "ms_leaf" },
  { id: "ex", name: "แลกแต้มบุญ 1 ครั้ง", desc: "แท็บแลกแต้มบุญ", target: 1, merit: 20, counter: "ex", icon: "ms_ex" },
  { id: "f1", name: "ลอยกระทง 1 ครั้ง", desc: "แท็บลอยกระทง", target: 1, merit: 30, counter: "float", icon: "ms_f1" },
  { id: "f10", name: "ลอยกระทงรวม 10 ครั้ง", desc: "แท็บลอยกระทง", target: 10, merit: 50, counter: "float", icon: "ms_f10" },
  { id: "enh", name: "ตีบวกอุปกรณ์ 3 ครั้ง", desc: "ช่างตีบวก สำเร็จหรือล้มก็นับ", target: 3, merit: 20, counter: "enh", icon: "ms_enh" },
];
export const LOY_ALL_ID = "all";
export const LOY_ALL_BONUS = 90;
export const LOY_DAILY_TOTAL = LOY_MISSIONS.reduce((a, m) => a + m.merit, 0) + LOY_ALL_BONUS;   // 500
const COUNTER_MAX: Record<LoyCounter, number> = Object.fromEntries(LOY_COUNTERS.map((c) => [c, Math.max(...LOY_MISSIONS.filter((m) => m.counter === c).map((m) => m.target))])) as Record<LoyCounter, number>;

// ---------- รางวัลสะสม (นับจากแต้มบุญที่แลกกับนางยักษ์นพมาศสะสม · ตามหน้าต้นแบบ) + ฉายา ----------
export interface LoyMile { at: number; key: string; name: string; item: string; count: number; card?: string }
export const LOY_MILES: readonly LoyMile[] = [
  { at: 1000, key: "ticket", name: "ตั๋วลอยกระทง ×1", item: LOY_TICKET, count: 1 },
  { at: 3000, key: "luck", name: "ยันต์เสริมโชค ×2", item: LOY_ITEM.luck, count: 2 },
  { at: 6000, key: "yReoff", name: "ยันต์รีออฟ ×3", item: LOY_ITEM.yReoff, count: 3 },
  { at: 10000, key: "ticket", name: "ตั๋วลอยกระทง ×5", item: LOY_TICKET, count: 5 },
  { at: 20000, key: "cd_c15_phra_ruang", name: "การ์ดพระร่วงเจ้า ★3", item: LOY_ITEM.cd_c15_phra_ruang, count: 1, card: "c15_phra_ruang" },
  { at: 40000, key: "npGold", name: "กรอบชื่อกระทงทอง", item: LOY_ITEM.npGold, count: 1 },
];
export interface LoyTitle { id: "t1" | "t2" | "t3"; n: 1 | 2 | 3; name: string; fl?: number; top?: number; box: readonly [number, number, number, number]; ar: number }
export const LOY_TITLES: readonly LoyTitle[] = [
  { id: "t1", n: 1, name: "ศิษย์นางนพมาศ", fl: 100, box: [0.142, 0.268, 0.857, 0.817], ar: 1115 / 224 },
  { id: "t2", n: 2, name: "ผู้ถวายประทีป", fl: 500, box: [0.14, 0.368, 0.86, 0.826], ar: 1182 / 299 },
  { id: "t3", n: 3, name: "เจ้าแห่งคืนเพ็ญ", top: 0, box: [0.182, 0.49, 0.819, 0.817], ar: 1371 / 449 },
];

// ---------- โปรเติม (ยอดเติมสะสมต่อบัญชี · รับได้ทุกขั้นที่ถึง ขั้นละครั้งต่อบัญชี) ----------
export type LoyTopReward = { key: string; name: string; item?: string; count?: number; tbox?: 1 | 2; monkey?: true; title?: 3; card?: string; ws?: string; wing?: string; np?: true };
const R = (key: string, name: string, count = 1, extra: Partial<LoyTopReward> = {}): LoyTopReward => ({ key, name, item: LOY_ITEM[key], count, ...extra });
export const LOY_TOPUP: readonly { baht: number; rewards: LoyTopReward[] }[] = [];
export const loyTopTier = (baht: unknown) => LOY_TOPUP.find((t) => t.baht === baht);
export const LOY_TBOX_ENHANCE = 5;   // กล่อง T2+ ตีบวก +5 แล้ว
export const loyTopProduct = (baht: number): string => `loy_top_${baht}`;

// ---------- สถานะต่อตัวละคร (quests.loy · บันทึกพร้อมตัวละคร) ----------
/** merit = แต้มบุญที่ได้ในเกม − ที่ใช้ไป (ติดลบได้ เพราะแต้มที่ซื้อด้วยทองนับจาก mall_log แยก) · coins = เหรียญแลก · fl = ลอยรวม
 *  ex = แต้มบุญที่แลกวัตถุดิบสะสม (รางวัลสะสม) · xd/xt = วันที่แลก/แต้มที่แลกวันนั้น (โควตา) · mile = รางวัลสะสมที่รับแล้ว · tt = ฉายาที่รับแล้ว
 *  ms = ภารกิจของวัน d: ตัวนับ c + ที่รับแล้ว got */
export interface LoyState { merit: number; coins?: number; fl?: number; ex?: number; xd?: number; xt?: number; mile?: number[]; tt?: string[]; ms?: { d: number; c: Partial<Record<LoyCounter, number>>; got: string[] } }
const nat = (x: unknown, max = 1e9) => { const n = Math.floor(Number(x)); return Number.isFinite(n) && n > 0 ? Math.min(n, max) : 0; };
const int = (x: unknown) => { const n = Math.floor(Number(x)); return Number.isFinite(n) ? Math.max(-1e9, Math.min(n, 1e9)) : 0; };
export function parseLoy(raw: unknown): LoyState | undefined {
  const v = raw as Partial<LoyState> | null | undefined;
  if (!v || typeof v !== "object") return undefined;
  const st: LoyState = { merit: int(v.merit) };
  if (v.coins) st.coins = nat(v.coins);
  if (v.fl) st.fl = nat(v.fl);
  if (v.ex) st.ex = nat(v.ex);
  if (v.xd != null) { st.xd = nat(v.xd); st.xt = nat(v.xt); }
  if (Array.isArray(v.mile)) st.mile = [...new Set(v.mile.map((x) => nat(x)).filter((x) => LOY_MILES.some((m) => m.at === x)))];
  if (Array.isArray(v.tt)) st.tt = [...new Set(v.tt.filter((x): x is string => typeof x === "string" && LOY_TITLES.some((t) => t.id === x)))];
  if (v.ms && typeof v.ms === "object") {
    const c: Partial<Record<LoyCounter, number>> = {};
    for (const k of LOY_COUNTERS) { const n = nat((v.ms.c as Record<string, unknown> | undefined)?.[k], COUNTER_MAX[k]); if (n) c[k] = n; }
    st.ms = { d: nat(v.ms.d), c, got: Array.isArray(v.ms.got) ? [...new Set(v.ms.got.filter((x): x is string => typeof x === "string" && (x === LOY_ALL_ID || LOY_MISSIONS.some((m) => m.id === x))))] : [] };
  }
  return st;
}
/** ภารกิจของวันนี้ (วันใหม่ = เริ่มนับใหม่) */
export const loyMsToday = (st: LoyState | undefined, now: number): { d: number; c: Partial<Record<LoyCounter, number>>; got: string[] } => {
  const d = loyDay(now);
  return st?.ms && st.ms.d === d ? st.ms : { d, c: {}, got: [] };
};
/** บวกตัวนับภารกิจ (ไม่เกินเป้าสูงสุดของตัวนับนั้น) · คืน true = เปลี่ยน */
export function loyAddCount(st: LoyState, counter: LoyCounter, n: number, now: number): boolean {
  const ms = loyMsToday(st, now), cur = ms.c[counter] ?? 0, next = Math.min(COUNTER_MAX[counter], cur + Math.max(0, Math.floor(n)));
  if (next === cur && st.ms === ms) return false;
  st.ms = { d: ms.d, c: { ...ms.c, [counter]: next }, got: ms.got };
  return next !== cur;
}
export const loyMsProgress = (m: LoyMission, ms: { c: Partial<Record<LoyCounter, number>> }): number => Math.min(m.target, ms.c[m.counter] ?? 0);
export const loyMsDone = (m: LoyMission, ms: { c: Partial<Record<LoyCounter, number>> }): boolean => loyMsProgress(m, ms) >= m.target;
/** วันนี้แลกได้อีกกี่แต้ม */
export const loyExLeft = (st: LoyState | undefined, now: number): number => Math.max(0, LOY_EX_DAILY - (st && st.xd === loyDay(now) ? st.xt ?? 0 : 0));

/** รับรางวัลภารกิจ (id ภารกิจ หรือ "all") · คืนแต้มบุญที่ได้ (คืนวันเพ็ญ ×2) หรือรหัสผิดพลาด · แก้ st ในที่ */
export function loyClaimMission(st: LoyState, id: unknown, now: number): { merit: number } | "BAD_REQUEST" | "NOT_DONE" | "DONE" {
  const ms = loyMsToday(st, now);
  let merit = 0;
  if (id === LOY_ALL_ID) {
    if (!LOY_MISSIONS.every((m) => loyMsDone(m, ms))) return "NOT_DONE";
    merit = LOY_ALL_BONUS;
  } else {
    const m = LOY_MISSIONS.find((x) => x.id === id);
    if (!m) return "BAD_REQUEST";
    if (!loyMsDone(m, ms)) return "NOT_DONE";
    merit = m.merit;
  }
  if (ms.got.includes(String(id))) return "DONE";
  merit *= loyMult(now);
  st.ms = { d: ms.d, c: ms.c, got: [...ms.got, String(id)] };
  st.merit += merit;
  return { merit };
}

/** ข้อมูลหน้ากิจกรรม (server → client) */
export interface LoyView {
  merit: number; coins: number; tickets: number; gold: number; fl: number; ex: number; exLeft: number;
  mile: number[]; tt: string[]; ms: { c: Partial<Record<LoyCounter, number>>; got: string[] }; reset: number;
  owned: string[]; shop: Record<string, number>; top: number; topGot: number[]; topOk: boolean;
  mats: number[]; prayed: boolean; active: boolean; shopOpen: boolean; moon: boolean;
}
export type LoyErr = "CLOSED" | "BAD_REQUEST" | "NOT_ENOUGH_MERIT" | "NOT_ENOUGH_COINS" | "NOT_ENOUGH_GOLD" | "NOT_ENOUGH" | "NOTHING" | "DAILY_CAP" | "LIMIT" | "NOT_DONE" | "DONE" | "NOT_READY" | "BUSY" | "SAVE_FAILED" | "FAR" | "NEED_CLASS";
export const LOY_ERR_TH: Record<LoyErr, string> = {
  CLOSED: "ไม่อยู่ในช่วงกิจกรรม", BAD_REQUEST: "คำขอไม่ถูกต้อง", NOT_ENOUGH_MERIT: "แต้มบุญไม่พอ", NOT_ENOUGH_COINS: "เหรียญแลกไม่พอ", NOT_ENOUGH_GOLD: "ทองไม่พอ",
  NOT_ENOUGH: "วัตถุดิบในกระเป๋าไม่พอ", NOTHING: "ยังไม่ได้เลือกวัตถุดิบ", DAILY_CAP: `แลกได้วันละไม่เกิน ${LOY_EX_DAILY.toLocaleString("en-US")} แต้ม`,
  LIMIT: "แลกครบจำนวนที่จำกัดแล้ว", NOT_DONE: "ยังทำไม่ครบ", DONE: "รับไปแล้ว", NOT_READY: "ระบบยังไม่พร้อม ลองใหม่อีกครั้ง", BUSY: "กำลังทำรายการอยู่",
  SAVE_FAILED: "ทำรายการไม่สำเร็จ ลองใหม่อีกครั้ง", FAR: "ต้องอยู่ใกล้นางยักษ์นพมาศ", NEED_CLASS: "เลือกอาชีพของชุดก่อน",
};
