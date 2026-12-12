// ตลาดผู้เล่น (ซื้อขายระหว่างผู้เล่นทั้งเซิร์ฟเวอร์) — กติกา/ค่าธรรมเนียม/ช่วงราคา แก้ที่ไฟล์นี้ที่เดียว · ฟังก์ชันล้วน ไม่มี I/O (ใช้ทั้ง server ตัดสินและ client แสดงยอด)
// ดีไซน์จากผู้ใช้ (artifact ตลาดผู้เล่น): ลงขายสูงสุด 10 รายการ · ค่าลงขาย 2% (ขั้นต่ำ 10) จ่ายตอนลง ไม่คืน · ภาษี 5% หักเมื่อขายได้ · อยู่ในตลาด 48 ชม. · ซื้อบางส่วนได้ (ของซ้อนกอง)
import { ITEMS } from "./items";
import { entryOf, formulaPrice } from "./itemSources";
import { sellPriceOf, gearSellPrice } from "./lootSell";
import { EQUIP_BASE } from "./equipmentBase";
import { qPriceStep } from "./gearRoll";
import { MAX_Q } from "./gearRoll";
import { WBW_DEFS } from "./worldBossWeapons";
import { BOSS_DROP_DEFS } from "./bossDropItems";

export const MARKET_ENABLED = true;
export const MARKET_MAX_LISTINGS = 10;
export const MARKET_HOURS = 48;
export const MARKET_FEE_PCT = 2;
export const MARKET_FEE_MIN = 10;
export const MARKET_TAX_PCT = 5;
/** ภาษีขั้นบันได (ผู้ใช้สั่ง 2026-11-01 "ทำให้เบี้ยมีค่า"): ยอดขายส่วนที่เกิน MARKET_TAX_HIGH_FROM คิด MARKET_TAX_HIGH_PCT (ส่วนแรกยัง 5%) · คิดแบบส่วนเกิน ไม่มีหน้าผาตรง 10 ล้าน */
export const MARKET_TAX_HIGH_FROM = 10_000_000, MARKET_TAX_HIGH_PCT = 10;
export const MARKET_PAGE_SIZE = 12;
export const MARKET_MAIL_LIMIT = 100;
/** ราคาอ้างอิงของอุปกรณ์ = ราคาร้านตามสูตรของชิ้น (ตามเลเวล/ช่อง) × ตัวคูณนี้ (0.5 = สูงกว่าราคาที่ร้าน NPC รับซื้อ 0.3 เพื่อให้ตลาดคุ้มกว่าขายร้าน) × คุณภาพ × ตีบวก — ฐานของ "ขั้นต่ำ/เพดานราคา" (กันของระดับสูงขายถูกเกิน/ราคาเฟ้อ) */
export const MARKET_GEAR_REF = 0.5;
/** ช่วงราคาที่ตั้งได้ = [ref × MIN_X, ref × MAX_X] (ขั้นต่ำไม่ต่ำกว่าราคาที่ร้านรับซื้อ NPC) */
export const MARKET_MIN_X = 0.5;
export const MARKET_MAX_X = 4;

export type MarketCat = "all" | "weapon" | "armor" | "acc" | "use" | "mat" | "card" | "scroll" | "pet";
export const MARKET_CATS: readonly { id: MarketCat; label: string }[] = [
  { id: "all", label: "ทั้งหมด" }, { id: "weapon", label: "อาวุธ" }, { id: "armor", label: "เกราะ" }, { id: "acc", label: "เครื่องประดับ" }, { id: "use", label: "ของใช้" },
  { id: "mat", label: "วัตถุดิบ" }, { id: "card", label: "การ์ด" }, { id: "scroll", label: "ยันต์ธาตุ" }, { id: "pet", label: "สัตว์เลี้ยง" },
];

/** หมวดของไอเทม (ใช้กรองในตลาด) */
export function catOf(item: string): MarketCat | null {
  const d = ITEMS[item]; if (!d) return null;
  if (d.kind === "equip") {
    const e = entryOf(item), slot = e?.slot ?? EQUIP_BASE[item]?.slot;
    if (!slot) return null;
    return slot === "weapon" ? "weapon" : slot === "accessory" ? "acc" : "armor";
  }
  if (d.card) return "card";   // การ์ดมอน (kind "use" เพื่อให้อยู่แท็บใช้ได้ในกระเป๋า) ต้องอยู่หมวดการ์ดในตลาด (ผู้ใช้แจ้ง 2026-11-01)
  if (d.scroll) return "scroll";
  if (d.kind === "material") return "mat";
  if (d.kind === "use") return "use";
  return null;
}
const WBW_ITEMS = new Set(WBW_DEFS.map((d) => d.item));
const BOSS_ITEMS = new Set([...WBW_ITEMS, ...BOSS_DROP_DEFS.map((d) => d.item)]);   // ของตกจากบอส (บอสโลก + บอสดันเจี้ยน)
/** ของแดงที่ได้จากการเลื่อนขั้น = ผูกตัวละคร (ผู้ใช้สั่ง 2026-10-26 "ของแดงที่อัพขั้นแล้วไม่สามารถเทรดได้"): ขายตลาด/เทรด/ฝากคลังรวมไม่ได้
 *  แดงในเกมได้จากเลื่อนขั้นส้ม→แดงเท่านั้น (มอนไม่ดรอปแดง) ยกเว้นอาวุธบอสโลกที่ดรอปมาเป็นแดง (เทรดได้ตามเดิม) */
/** ของแดงที่ตีบวกแล้ว (+1 ขึ้นไป) = ผูกตัวละคร (เทรด/ขายตลาด/ฝากคลังทุกแบบไม่ได้ · ขายให้ NPC ได้) · แดง +0 ขาย/เทรด/ฝากได้ทุกชิ้น
 *  "แดง" = คุณภาพแดง (q MAX_Q: เลื่อนขั้นสี/อาวุธบอสโลก) หรือของตกจากบอส (อาวุธบอสโลก · อาวุธบอสดันเจี้ยน ระดับแดง) · ผู้ใช้สั่ง 2026-10-28 (แทนกฎ "แดงเลื่อนขั้นผูกเสมอ") */
export const isRedBound = (item: string, q: number | null | undefined, enhance: number | null | undefined): boolean =>
  (BOSS_ITEMS.has(item) || (q ?? 0) >= MAX_Q) && (enhance ?? 0) > 0;
export const RED_BOUND_TEXT = "อุปกรณ์แดงที่ตีบวกแล้ว ผูกตัวละคร (เทรด/ขายในตลาด/ฝากคลังไม่ได้)";
/** ลงขายได้ไหม (ไม่ใช่ไอเทมเควส/ของเก่าที่ตัดออก/ของที่ได้ไม่ได้) */
export function sellable(item: string): boolean {
  const d = ITEMS[item];
  if (!d || d.legacy || d.bound || d.charBound || d.noTrade || d.kind === "quest" || (d.unobtainable && d.kind !== "equip")) return false;   // อุปกรณ์ฐานติดธง unobtainable ในข้อมูล แต่ดรอป/ขายจริงตามระบบเซ็ต จึงไม่ใช้ธงนี้กับอุปกรณ์
  return catOf(item) !== null;
}

/** ค่าลงขายตามเลเวลผู้ขาย (ผู้ใช้สั่ง 2026-11-15 "เอาค่าธรรมเนียมตลาดด้วย" · ดูดเบี้ยเฟ้อ เบี้ยกระจุกที่ Lv200+): Lv200 ขึ้นไป 5% · ต่ำกว่า 2% */
export const MARKET_FEE_HIGH_LV = 200, MARKET_FEE_HIGH_PCT = 5;
export const marketFeePct = (level = 0): number => (level >= MARKET_FEE_HIGH_LV ? MARKET_FEE_HIGH_PCT : MARKET_FEE_PCT);
export const feeOf = (total: number, level = 0): number => Math.max(MARKET_FEE_MIN, Math.round(total * marketFeePct(level) / 100));
export const taxOf = (total: number): number => Math.round(Math.min(total, MARKET_TAX_HIGH_FROM) * MARKET_TAX_PCT / 100 + Math.max(0, total - MARKET_TAX_HIGH_FROM) * MARKET_TAX_HIGH_PCT / 100);
/** ข้อความอัตราภาษีบนหน้าตลาด */
export const MARKET_TAX_TEXT = `${MARKET_TAX_PCT}% (ส่วนที่เกิน ${(MARKET_TAX_HIGH_FROM / 1_000_000).toLocaleString("en-US")} ล้าน ${MARKET_TAX_HIGH_PCT}%)`;

/** ราคาสูตรของชิ้นสำหรับตลาด: ช่อง accessory ไม่มีนาทีฟาร์มในชีตร้าน (shop.json) → สูตรได้ 0 → ขั้นต่ำตลาดเหลือ 1 เบี้ย · ใช้สูตรเดียวกับหมวก (head_top) แทน */
const gearBase = (slot: string, level: number): number => formulaPrice(slot, level) || (slot === "accessory" ? formulaPrice("head_top", level) : 0);
/** ราคาอ้างอิงต่อชิ้น (เบี้ย) */
export function refPrice(item: string, quality = 0, enhance = 0): number {
  const e = entryOf(item), d = ITEMS[item];
  if (e) { const q = qPriceStep(quality), n = Math.max(0, Math.min(10, Math.floor(enhance) || 0)); return Math.max(1, Math.round(gearBase(e.slot, e.level) * MARKET_GEAR_REF * (1 + 0.25 * q) * (1 + 0.1 * n))); }
  if (d?.kind === "use" && d.price) return d.price;
  const s = sellPriceOf(item);
  return s ? Math.max(1, Math.round(s * 1.5)) : 10;
}
/** ราคาที่ร้าน NPC รับซื้อ (พื้นขั้นต่ำ — ตั้งต่ำกว่านี้ไม่มีประโยชน์/ใช้ทิ้งของ) */
const npcFloor = (item: string, quality: number, enhance: number): number => (ITEMS[item]?.kind === "equip" ? gearSellPrice(item, enhance, quality) ?? 1 : (sellPriceOf(item) ?? 1));
/** ตั้งราคาเองได้อิสระ (ผู้ใช้สั่ง 2026-10-22 "ตลาดตั้งราคาเองได้"): ไม่บังคับช่วง ref × MIN_X–MAX_X · ยังต้องเป็นจำนวนเต็ม 1–MARKET_PRICE_MAX · ref ยังใช้เป็นราคาแนะนำ */
export const MARKET_FREE_PRICE = true;
export const MARKET_PRICE_MAX = 999_999_999;
export function priceBand(item: string, quality = 0, enhance = 0): { ref: number; min: number; max: number } {
  const ref = refPrice(item, quality, enhance);
  if (MARKET_FREE_PRICE) return { ref, min: 1, max: MARKET_PRICE_MAX };
  const min = Math.max(1, Math.ceil(ref * MARKET_MIN_X), npcFloor(item, quality, enhance));
  return { ref, min, max: Math.max(min, Math.ceil(ref * MARKET_MAX_X)) };
}

export type MarketSellErr = "NOT_SELLABLE" | "BAD_QTY" | "BAD_PRICE" | "PRICE_LOW" | "PRICE_HIGH" | "NO_SLOT" | "NOT_ENOUGH_MONEY" | "NOT_ENOUGH_ITEM";
/** ตรวจก่อนลงขาย (ฟังก์ชันล้วน): ขายได้ → จำนวน → ช่วงราคา → ช่องลงขาย → เบี้ยพอจ่ายค่าลงขาย */
export function planMarketSell(p: { item: unknown; gear: boolean; qty: unknown; price: unknown; quality: number; enhance: number; have: number; used: number; money: number; level?: number }):
  { ok: true; item: string; qty: number; price: number; total: number; fee: number } | { ok: false; code: MarketSellErr } {
  if (typeof p.item !== "string" || !sellable(p.item) || (p.gear && isRedBound(p.item, p.quality, p.enhance))) return { ok: false, code: "NOT_SELLABLE" };   // แดงจากเลื่อนขั้น = ขายไม่ได้
  const qty = p.gear ? 1 : p.qty;
  if (typeof qty !== "number" || !Number.isInteger(qty) || qty < 1) return { ok: false, code: "BAD_QTY" };
  if (qty > p.have) return { ok: false, code: "NOT_ENOUGH_ITEM" };
  if (typeof p.price !== "number" || !Number.isInteger(p.price) || p.price < 1) return { ok: false, code: "BAD_PRICE" };
  const b = priceBand(p.item, p.quality, p.enhance);
  if (p.price < b.min) return { ok: false, code: "PRICE_LOW" };
  if (p.price > b.max) return { ok: false, code: "PRICE_HIGH" };
  if (p.used >= MARKET_MAX_LISTINGS) return { ok: false, code: "NO_SLOT" };
  const total = p.price * qty, fee = feeOf(total, p.level ?? 0);
  if (p.money < fee) return { ok: false, code: "NOT_ENOUGH_MONEY" };
  return { ok: true, item: p.item, qty, price: p.price, total, fee };
}
/** ยอดที่ผู้ขายได้รับจากการขาย 1 ครั้ง (หลังหักภาษี) */
export const netOf = (total: number): number => Math.max(0, total - taxOf(total));
