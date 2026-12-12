// ขายของอัตโนมัติ + เก็บของอัตโนมัติ (เฉพาะ VIP) — ฟังก์ชันล้วน ไม่มี I/O · server ตัดสินจริง (MapRoom.vipAutoSell / MapRoom.vipDirectLoot)
// เก็บวัตถุดิบมอนที่แม่ค้ายา (npc_potion) รับซื้อ = ขายเป็นเบี้ยทันที ไม่เข้ากระเป๋า · ราคาเดียวกับขายเองที่ร้าน (sellPriceOf · ร้านไม่มีโบนัส VIP)
// อุปกรณ์ (ผู้เล่นขอ 2026-11-05 · เจ้าของอนุมัติ): เลือกสี/ประเภทที่จะขายได้ · ราคาเดียวกับขายอุปกรณ์ให้แม่ค้ายาเอง (gearSellPrice) · ค่าเริ่มต้นไม่ขายอุปกรณ์
import { ITEMS } from "./items";
import { LOOT_SELL_ENABLED } from "./lootSellConfig";
import { gearSellPrice, sellPriceOf, SELLABLE_LEGACY } from "./lootSell";
import { isLockedIn } from "./itemLock";
import { STAT_ROWS } from "./equipment";
import { isWbw } from "./worldBossWeapons";
import { isTplus } from "./tplus";

/** สวิตช์รวม · ปิด = ไม่มีขายอัตโนมัติเลย (ช่องในหน้าต่างบอทยังเห็นแต่ไม่มีผล) */
export const VIP_AUTOSELL_ENABLED = true;
/** ค่าเริ่มต้นของช่อง "ขายของอัตโนมัติ (VIP)" ในหน้าต่างบอท (ผู้เล่นต้องเปิดเอง) */
export const VIP_AUTOSELL_DEFAULT = false;
/** รวมข้อความแจ้ง/บันทึก log ทุกกี่ ms (กันข้อความถี่ตอนเก็บของรัว ๆ) */
export const VIP_AUTOSELL_BATCH_MS = 5000;
/** log ตรวจสอบ [autosell] รวมต่อผู้เล่นทุกกี่ ms (เดิม 1 บรรทัดต่อรอบแจ้ง 5 วิ = ~158k บรรทัด/วัน) · ออกเกม/บอทออฟไลน์ = เขียนทันที */
export const VIP_AUTOSELL_LOG_MS = 10 * 60_000;

/** สวิตช์รวม "เก็บของอัตโนมัติ (VIP)": ของที่ดรอปให้ผู้เล่น VIP เข้ากระเป๋าทันที ไม่หล่นพื้น (กระเป๋าเต็ม/ตัวกรองไม่เก็บ = หล่นพื้นตามเดิม) */
export const VIP_AUTOLOOT_ENABLED = true;
/** ค่าเริ่มต้นของช่อง "เก็บของอัตโนมัติ (VIP)" ในหน้าต่างบอท (เปิดไว้ · ปิดเองได้) */
export const VIP_AUTOLOOT_DEFAULT = true;

/** สีอุปกรณ์ที่เลือกขายอัตโนมัติได้ (คุณภาพ 0 ขาว 4 เขียว 1 ฟ้า 2 ม่วง 3 ส้ม · แดง 5 จากดันเจี้ยนไม่ขายเด็ดขาด) */
export const GEAR_SELL_QS: readonly number[] = [0, 4, 1, 2, 3];
/** ประเภทอุปกรณ์ที่เลือกขายอัตโนมัติได้ (= ช่องในชีตอุปกรณ์ STAT_ROWS[item].slot) */
export const GEAR_SELL_TYPES: readonly { k: string; t: string }[] = [
  { k: "weapon", t: "อาวุธ" }, { k: "armor", t: "ชุด" }, { k: "head_top", t: "หมวก" },
  { k: "garment", t: "ผ้าคลุม" }, { k: "shoes", t: "รองเท้า" }, { k: "accessory", t: "เครื่องประดับ" },
];
/** ประเภทของอุปกรณ์ชิ้นนี้ (ไม่มีในชีต = undefined) */
export const gearTypeOf = (item: string): string | undefined => (STAT_ROWS as Record<string, { slot?: string } | undefined>)[item]?.slot;
/** ค่าจาก client: สีที่ขาย (เฉพาะใน GEAR_SELL_QS · ไม่ซ้ำ) */
export const parseGearQs = (v: unknown): number[] => (Array.isArray(v) ? [...new Set(v.map((x) => Math.round(Number(x))).filter((x) => GEAR_SELL_QS.includes(x)))] : []);
/** ค่าจาก client: ประเภทที่ขาย · null/ไม่ใช่ array/ครบทุกประเภท = ทุกประเภท (null) */
export const parseGearTypes = (v: unknown): string[] | null => {
  if (!Array.isArray(v)) return null;
  const ks = [...new Set(v.filter((x): x is string => typeof x === "string" && GEAR_SELL_TYPES.some((t) => t.k === x)))];
  return ks.length === GEAR_SELL_TYPES.length ? null : ks;
};

export interface AutoSellCtx {
  on: boolean;                          // ผู้เล่นเปิดช่องขายอัตโนมัติ
  vip: boolean;                         // บัตร VIP ยังไม่หมดอายุ
  locks?: readonly string[];            // ของที่ล็อกไว้ (itemLock)
  questNeed?: (item: string) => number; // เควสเก็บของ (collect) ที่รับอยู่ยังต้องการชิ้นนี้อีกกี่ชิ้น (นับจากของในกระเป๋า)
  gearQs?: readonly number[];           // อุปกรณ์: สีที่เลือกขาย · ว่าง/ไม่ส่ง = ไม่ขายอุปกรณ์ (ค่าเริ่มต้น)
  gearTypes?: readonly string[] | null; // อุปกรณ์: ประเภทที่เลือกขาย · null/ไม่ส่ง = ทุกประเภท
}
/** ข้อมูลอุปกรณ์ชิ้นที่จะขาย (ของที่เพิ่งดรอป: ตีบวก 0 ไม่มีการ์ด) */
export interface AutoSellGear { q?: number; enhance?: number; cards?: readonly (string | null)[] | null; inst?: string | null; equipped?: boolean }

/** ราคาที่ขายอัตโนมัติได้ต่อชิ้น · undefined = ไม่ขาย (เก็บเข้ากระเป๋าตามปกติ) */
export function autoSellPrice(item: string, c: AutoSellCtx, g?: AutoSellGear): number | undefined {
  if (!VIP_AUTOSELL_ENABLED || !LOOT_SELL_ENABLED || !c.on || !c.vip) return undefined;
  const def = ITEMS[item];
  if (def?.kind === "equip") return autoSellGearPrice(item, c, g);
  if (!def || def.kind !== "material" || def.card || def.mall || def.bound || def.packBound || def.scroll || def.legacy) return undefined;   // เฉพาะวัตถุดิบซ้อนกองธรรมดา
  const price = sellPriceOf(item);   // ของที่แม่ค้ายารับซื้อเท่านั้น (วัตถุดิบประจำมอน)
  if (price === undefined) return undefined;
  if (isLockedIn(c.locks, item)) return undefined;   // ล็อกไว้ = อยากเก็บไว้
  if ((c.questNeed?.(item) ?? 0) > 0) return undefined;   // เควสเก็บของยังต้องใช้ = เข้ากระเป๋า
  return price;
}

/** อุปกรณ์: ขายเฉพาะสี/ประเภทที่เลือก · ไม่ขาย ของผูกตัว/ร้านทอง/Siam Pack/อาวุธบอสโลก/ตีบวกแล้ว/มีการ์ด/สวมอยู่/ล็อก/สีแดง */
function autoSellGearPrice(item: string, c: AutoSellCtx, g: AutoSellGear = {}): number | undefined {
  const def = ITEMS[item];
  if (!def || !c.gearQs?.length) return undefined;
  if (def.bound || def.charBound || def.packBound || def.mall || (def.legacy && !SELLABLE_LEGACY.includes(item)) || def.card || isWbw(item) || isTplus(item)) return undefined;   // T+ ไม่ขายอัตโนมัติ (ดรอปแมพสวรรค์ 2026-12-03)
  const q = g.q ?? 0;
  if (!c.gearQs.includes(q) || !GEAR_SELL_QS.includes(q)) return undefined;
  if ((g.enhance ?? 0) > 0 || g.cards?.some(Boolean) || g.equipped) return undefined;
  if (c.gearTypes) { const t = gearTypeOf(item); if (!t || !c.gearTypes.includes(t)) return undefined; }
  if (isLockedIn(c.locks, item) || (g.inst && isLockedIn(c.locks, item, g.inst))) return undefined;
  if ((c.questNeed?.(item) ?? 0) > 0) return undefined;
  const price = gearSellPrice(item, 0, q);
  return price && price > 0 ? price : undefined;
}

/** ตัวรวมยอดต่อผู้เล่น: เพิ่มทีละชิ้น แล้วดึงสรุปเมื่อครบรอบ */
export type AutoSellBatch = { since: number; gain: number; items: Map<string, number> };
export const autoSellAdd = (b: AutoSellBatch | undefined, item: string, n: number, gain: number, now: number): AutoSellBatch => {   // อุปกรณ์รวมตามรหัสชิ้น (ไม่แยกสี)
  const x = b ?? { since: now, gain: 0, items: new Map<string, number>() };
  x.gain += gain; x.items.set(item, (x.items.get(item) ?? 0) + n);
  return x;
};
export const autoSellDue = (b: AutoSellBatch | undefined, now: number): boolean => !!b && b.items.size > 0 && now - b.since >= VIP_AUTOSELL_BATCH_MS;
/** รวมยอดรอบหนึ่งเข้ายอดสะสมสำหรับ log (since = เวลาเริ่มสะสมครั้งแรก) */
export const autoSellMerge = (into: AutoSellBatch | undefined, b: AutoSellBatch): AutoSellBatch => {
  const x = into ?? { since: b.since, gain: 0, items: new Map<string, number>() };
  x.gain += b.gain; for (const [it, n] of b.items) x.items.set(it, (x.items.get(it) ?? 0) + n);
  return x;
};
/** ข้อความแจ้งผู้เล่น เช่น "ขายอัตโนมัติ: ก้ามปูนา ×3, เปลือกหอย ×1 +120 เบี้ย" (เกิน 3 ชนิด = "และอีก N ชนิด") */
export function autoSellText(b: AutoSellBatch): string {
  const list = [...b.items].map(([it, n]) => `${ITEMS[it]?.name ?? it} ×${n}`);
  const head = list.slice(0, 3).join(", ") + (list.length > 3 ? ` และอีก ${list.length - 3} ชนิด` : "");
  return `ขายอัตโนมัติ: ${head} +${b.gain.toLocaleString("en-US")} เบี้ย`;
}
