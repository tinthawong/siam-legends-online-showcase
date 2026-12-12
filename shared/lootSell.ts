// ขายของมอนให้ร้านแทนดรอปเบี้ย (ฟังก์ชันล้วน ไม่มี I/O · server ตัดสินจริง) — ใช้เมื่อ LOOT_SELL_ENABLED เปิด
import { ITEMS } from "./items";
import MONSTERS from "./data/monsters.json";
import DROPS from "./data/drops.json";
import { BUYER_NPC_IDS, LOOT_DROP_CHANCE, highLvMoneyMult } from "./lootSellConfig";
import { entryOf, formulaPrice, shopNpcIds, shopRows } from "./itemSources";
import { CLASS_SHOP } from "./classRules";
import { STAT_ROWS } from "./equipment";
import { qPriceStep } from "./gearRoll";
import type { ShopErrorCode } from "./classErrors";

type Mon = { id: string; moneyMin: number; moneyMax: number; level: number };
const MON_BY_ID = new Map((MONSTERS as unknown as Mon[]).map((m) => [m.id, m]));

/** เบี้ยเฉลี่ยต่อตัวที่มอนเคยให้ตรง ๆ (ก่อนมีระบบขายของ) */
export const avgMoneyOf = (mobId: string): number => { const m = MON_BY_ID.get(mobId); return m ? (m.moneyMin + m.moneyMax) / 2 : 0; };

/** ราคาขายต่อชิ้นของวัตถุดิบมอน (เบี้ยเฉลี่ย ÷ โอกาสดรอป ปัดเป็นจำนวนเต็ม ≥ 1) · chance ใส่ค่าอื่นได้เพื่อทดสอบ */
/** ตัวคูณราคาที่แม่ค้ารับซื้อ (ผู้ใช้สั่ง 2026-10-21 "ปรับราคาขายของกับแม่ค้าลงมา 1 เท่า และต้องให้เงิน M มีค่า") · ใช้ทั้งของดรอปและอุปกรณ์ */
export const NPC_SELL_MULT = 0.5;
export const sellPriceFor = (mobId: string, chance: number = LOOT_DROP_CHANCE): number => Math.max(1, Math.round((avgMoneyOf(mobId) / chance) * NPC_SELL_MULT * highLvMoneyMult(MON_BY_ID.get(mobId)?.level ?? 1)));   // Lv.150+ ราคาลดตาม highLvMoneyMult (2026-11-01)

// ---------- เพดานราคารับซื้อของที่ร้าน NPC ขาย (กันซื้อถูกขายแพง · ช่องโหว่ 2026-11-05: armor_t1 ซื้อ 40 ขายได้ 615) ----------
/** สัดส่วนสูงสุดของราคาร้านที่ร้านรับซื้อคืน (ทุกคุณภาพ/ตีบวก) */
export const SHOP_BUYBACK_MAX = 0.5;
let shopMin: Map<string, number> | null = null;
/** ราคาต่ำสุดที่ซื้อจากร้าน NPC ได้ (เบี้ย) ต่อชิ้น: ทุก NPC ใน shop.json + ร้านชุดมือใหม่ (classes.json) + ไอเทมที่มี price (คำสั่ง buy) · ไม่มีขาย = undefined */
export function shopMinPrice(item: string): number | undefined {
  if (!shopMin) {
    const m = new Map<string, number>();
    const add = (id: string, price: number | undefined) => { if (typeof price === "number" && price > 0 && !(m.get(id)! <= price)) m.set(id, price); };
    for (const npc of shopNpcIds()) for (const r of shopRows(npc)) add(r.item, r.price);
    for (const r of CLASS_SHOP.items) add(r.item, r.price);
    for (const [id, d] of Object.entries(ITEMS)) add(id, (d as { price?: number }).price);
    shopMin = m;
  }
  return shopMin.get(item);
}
/** ใช้เพดานกับราคารับซื้อ: ของที่ร้านขาย = ไม่เกิน floor(ราคาร้านต่ำสุด × SHOP_BUYBACK_MAX) (อย่างน้อย 0) */
export const capBuyback = (item: string, price: number): number => {
  const sp = shopMinPrice(item);
  return sp === undefined ? price : Math.min(price, Math.floor(sp * SHOP_BUYBACK_MAX));
};

const PRICE: Record<string, number> = {
  ...Object.fromEntries((DROPS as { mob: string; item: string }[]).filter((d) => MON_BY_ID.has(d.mob)).map((d) => [d.item, sellPriceFor(d.mob)])),
  ...Object.fromEntries(Object.entries(ITEMS).filter(([, d]) => typeof (d as { npcSell?: number }).npcSell === "number").map(([id, d]) => [id, (d as { npcSell: number }).npcSell])),   // ไอเทมที่ตั้งราคารับซื้อเอง (ผอบ/โกศยา ครึ่งราคา · 2026-11-26)
};
/** ราคาขายของไอเทม (ไม่มี = ร้านไม่รับซื้อ) · ของที่ร้าน NPC ขายด้วย = ไม่เกินครึ่งราคาร้าน */
export const sellPriceOf = (item: string): number | undefined => (Object.prototype.hasOwnProperty.call(PRICE, item) ? capBuyback(item, PRICE[item]) : undefined);
/** NPC ที่รับซื้อ = แม่ค้ายา (BUYER_NPC_IDS) · ต้องเป็น NPC ร้านใน shop.json ด้วย */
export const isBuyerNpc = (npc: string): boolean => BUYER_NPC_IDS.includes(npc) && shopNpcIds().includes(npc);

export type SellPlan = { ok: true; item: string; count: number; gain: number; price: number } | { ok: false; code: ShopErrorCode };
/** ตรวจก่อนขาย: ชนิดข้อมูล/จำนวนเต็ม ≥ 1 → NPC รับซื้อ → ไอเทมขายได้ → ระยะ → จำนวนที่มี */
export function planSell(inp: { npc: unknown; item: unknown; count: unknown; have: (item: string) => number; nearNpc: (npc: string) => boolean }): SellPlan {
  const n = typeof inp.count === "number" && Number.isInteger(inp.count) ? inp.count : NaN;
  if (typeof inp.npc !== "string" || typeof inp.item !== "string" || !(n >= 1) || !isBuyerNpc(inp.npc)) return { ok: false, code: "BAD_REQUEST" };
  const price = sellPriceOf(inp.item);
  if (price === undefined) return { ok: false, code: "NOT_SELLABLE" };
  if (!inp.nearNpc(inp.npc)) return { ok: false, code: "TOO_FAR" };
  if (n > inp.have(inp.item)) return { ok: false, code: "NOT_ENOUGH_ITEM" };
  return { ok: true, item: inp.item, count: n, gain: price * n, price };
}


// ---------- ขายอุปกรณ์/ชุดเกราะให้แม่ค้ายา (ผู้ใช้สั่ง) ----------
/** ราคารับซื้ออุปกรณ์ = ราคาร้านตามสูตร (นาทีฟาร์มของช่อง × เบี้ยต่อนาทีที่เลเวลที่ใส่ได้) × 30% × คุณภาพ (+25% ต่อขั้น ดี/ดีเยี่ยม/ยอด) × ตีบวก (+10% ต่อ +1) · อย่างน้อย 1 · ไม่มีในตาราง = ไม่รับซื้อ */
/** เพดานราคารับซื้ออุปกรณ์ต่อชิ้นที่แม่ค้ายา (ผู้ใช้สั่ง 2026-10-11: ขายชุดแต่ละประเภทไม่เกิน 1,000,000 เบี้ย) */
export const GEAR_SELL_MAX = 50_000;   // ผู้ใช้สั่ง 2026-10-18 (แก้เงินเฟ้อ · เดิม 1,000,000)
export const SELLABLE_LEGACY: readonly string[] = ["straw_hat", "iron_helmet"];
export const GEAR_SELL_RATE = 0.3;   // คืนค่าเดิมตามผู้ใช้สั่ง (2026-10-11: เคยลดเหลือ 0.02 แล้วสั่งให้กลับเป็นเหมือนเดิม)
export function gearSellPrice(item: string, enhance: number = 0, quality: number = 0): number | undefined {
  // หมวกฟาง/หมวกเหล็ก (legacy ไม่อยู่ใน CATALOG แต่ดรอปจริง ดู DROPPABLE_LEGACY ใน gearDrops.ts) ขายได้ด้วย: ใช้เลเวล/ช่องจากตารางค่าอุปกรณ์
  if (ITEMS[item]?.packBound) return 0;   // อุปกรณ์ Siam Pack: ขายร้านได้ 0 เบี้ย (shared/siamPack.ts)
  const row = STAT_ROWS[item];
  const e = entryOf(item) ?? (SELLABLE_LEGACY.includes(item) && row ? { slot: row.slot, level: row.level } : undefined);
  if (!e) return undefined;
  const base = formulaPrice(e.slot === "accessory" ? "armor" : e.slot, e.level);   // เครื่องประดับไม่มีนาทีใน shop.json (เดิมได้ 1 เบี้ย) → ราคาเท่าชุด/อาวุธเลเวลเดียวกัน (ผู้ใช้สั่ง 2026-10-28)
  const q = qPriceStep(quality), n = Math.max(0, Math.min(10, Math.floor(enhance) || 0));
  const price = Math.max(1, Math.min(GEAR_SELL_MAX, Math.round(base * GEAR_SELL_RATE * NPC_SELL_MULT * (1 + 0.25 * q) * (1 + 0.1 * n))));   // ไม่เกินเพดานต่อชิ้น (ผู้ใช้สั่ง 2026-10-11)
  return capBuyback(item, price);   // ของที่ร้าน NPC ขาย: รับซื้อคืนไม่เกินครึ่งราคาร้าน (ทุกคุณภาพ/ตีบวก · กันปั๊มเบี้ย)
}

export type GearSellPlan = { ok: true; inst: string; item: string; gain: number } | { ok: false; code: ShopErrorCode };
/** ตรวจก่อนขายอุปกรณ์ชิ้นเดียว: ชนิดข้อมูล → NPC รับซื้อ → ระยะ → ชิ้นนั้นอยู่ในกระเป๋า (ไม่ใช่ที่สวมอยู่) → มีราคา · ราคาคิดที่ server จากข้อมูลของชิ้นนั้นเอง ไม่เชื่อ client */
export function planSellGear(inp: { npc: unknown; inst: unknown; item: unknown; nearNpc: (npc: string) => boolean; find: (inst: string) => { item: string; enhance: number; quality: number } | null }): GearSellPlan {
  if (typeof inp.npc !== "string" || typeof inp.inst !== "string" || typeof inp.item !== "string" || !inp.inst || !isBuyerNpc(inp.npc)) return { ok: false, code: "BAD_REQUEST" };
  if (!inp.nearNpc(inp.npc)) return { ok: false, code: "TOO_FAR" };
  const g = inp.find(inp.inst);
  if (!g || g.item !== inp.item) return { ok: false, code: "NOT_ENOUGH_ITEM" };
  const gain = gearSellPrice(g.item, g.enhance, g.quality);
  if (gain === undefined) return { ok: false, code: "NOT_SELLABLE" };
  return { ok: true, inst: inp.inst, item: g.item, gain };
}
