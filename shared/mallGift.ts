// ส่งของขวัญจากร้านทองให้เพื่อน (สเปก friends_ui 2026-11-03 + ผู้ใช้ตัดสิน): ซื้อด้วยทองของผู้ส่ง → ของเข้าจดหมายของผู้รับ (ผูกตัวละครผู้รับ)
// ฟังก์ชันล้วน (server ตัดสิน · client ใช้แสดงยอด/ปุ่ม) · ราคา/ของที่ได้มาจาก MALL_PRODUCTS ใน shared/mallConfig.ts เท่านั้น
// - ของทุกชิ้นที่ขายในร้านทองส่งได้ ยกเว้นสินค้าที่ไม่มีรูปไอเทม (ส่งทางจดหมายไม่ได้): ขยายกระเป๋า (bag10 · นับจากประวัติซื้อ) และอาหารสัตว์ (เข้าคลังอาหาร ไม่ใช่ไอเทม)
// - บัตร VIP (card) ส่งเป็นไอเทมบัตร VIP ตามจำนวนวัน (vip_card_<วัน>d) · ของที่ไม่ผูกตัวละครแปลงเป็นแบบ _cb (ระบบผูกตัวละครเดิม shared/items.ts)
// - สินค้า "ครั้งเดียว" (once): การส่งไม่ใช้สิทธิ์ของผู้ส่ง · ผู้รับได้ได้ครั้งเดียว (ซื้อเองหรือมีคนส่งให้แล้ว = "เพื่อนมีแล้ว")
import { CARD_DURATIONS, MALL_PRODUCTS, mallProductById, type MallCat, type MallProduct } from "./mallConfig";
import { ITEMS, giftItemOf } from "./items";

/** สวิตช์ฝั่ง server (ปิด = ตอบ DISABLED · ไม่แตะฐาน) */
export const MALL_GIFT_ENABLED = true;
/** ส่งของขวัญได้กี่ครั้งต่อวันต่อผู้ส่ง (วันตามเวลาไทย UTC+7 · ผู้ใช้กำหนด) */
export const GIFT_DAILY_MAX = 5;
/** ต้องเป็นเพื่อนกันครบกี่วัน (นับจาก friendships.accepted_at) */
export const GIFT_FRIEND_MIN_DAYS = 3;
export const GIFT_FRIEND_MIN_MS = GIFT_FRIEND_MIN_DAYS * 86_400_000;
/** ข้อความอวยพรยาวสุดกี่ตัวอักษร */
export const GIFT_MSG_MAX = 40;
/** จำนวนชุดต่อครั้งของของใช้ (ของถาวร/ครั้งเดียว = 1) */
export const GIFT_QTY_MAX = 10;

/** เวลาเที่ยงคืนวันนี้ตามเวลาไทย (ms) */
export const giftDayStart = (now: number): number => Math.floor((now + 7 * 3600_000) / 86_400_000) * 86_400_000 - 7 * 3600_000;

/** สินค้าที่ส่งเป็นของขวัญไม่ได้ (ไม่มีรูปไอเทมให้แนบจดหมาย) */
export const giftExcluded = (p: MallProduct): boolean => !!p.soon || (p.id !== "card" && (p.grant.length === 0 || (p.food?.length ?? 0) > 0));

/** ไอเทมที่ "เป็นของถาวร" (มีแล้วไม่ต้องมีซ้ำ): ปีก/สกินอาวุธ/สกินชุด/กรอบชื่อ (กดใส่-ถอด) และตั๋วสัตว์ขี่ถาวร */
export const isPermItem = (id: string): boolean => {
  const d = ITEMS[id];
  return !!d && !!(d.wingToggle || d.wskinToggle || d.costumeToggle || d.npToggle || (d.roosterRent && d.roosterDays === 0));
};

/** 1 รายการในหน้าต่างส่งของขวัญ: สินค้า 1 ชิ้น หรือบัตร VIP แยกตามจำนวนวัน (key = card:<วัน>) */
export interface GiftEntry { key: string; p: MallProduct; dur?: number; price: number; name: string; perm: boolean; once: boolean; qtyMax: number }
const entryOf = (p: MallProduct, dur?: number): GiftEntry => {
  const d = dur !== undefined ? CARD_DURATIONS.find((x) => x.d === dur) : undefined;
  const perm = p.grant.some((g) => isPermItem(g.item));
  const once = !!p.once || perm;
  return {
    key: d ? `card:${d.d}` : p.id, p, ...(d ? { dur: d.d } : {}), price: d ? d.p : p.price, name: d ? `บัตร VIP ${d.d} วัน` : p.name,
    perm, once, qtyMax: once ? 1 : p.daily !== undefined ? Math.max(1, Math.min(GIFT_QTY_MAX, p.daily)) : GIFT_QTY_MAX,
  };
};
/** รายการทั้งหมดที่ส่งได้ (เรียงตามร้านทอง) */
export const GIFT_ENTRIES: readonly GiftEntry[] = MALL_PRODUCTS.filter((p) => !giftExcluded(p)).flatMap((p) => (p.id === "card" ? [...CARD_DURATIONS].map((d) => entryOf(p, d.d)) : [entryOf(p)]));
/** หมวดในหน้าต่าง (ใช้หมวดจริงของร้านทอง · หมวดที่ไม่มีของส่งได้ไม่แสดง) */
const CAT_NAMES: [MallCat, string][] = [["starter", "แพ็กเริ่มต้น"], ["supply", "ของใช้เสริม"], ["pet", "สัตว์เลี้ยง"], ["mount", "สัตว์ขี่"], ["wing", "ปีก"], ["wskin", "สกินอาวุธ"], ["costume", "คอสตูม"], ["nameplate", "กรอบชื่อ"], ["card", "บัตร VIP"]];
export const GIFT_CATS: readonly { id: MallCat | "all"; name: string }[] = [{ id: "all", name: "ทั้งหมด" }, ...CAT_NAMES.filter(([c]) => GIFT_ENTRIES.some((e) => e.p.cat === c)).map(([id, name]) => ({ id, name }))];
/** สินค้าที่ไม่ได้อยู่ในรายการส่งของขวัญ (รายงาน/เทสต์) */
export const GIFT_EXCLUDED_IDS: readonly string[] = MALL_PRODUCTS.filter(giftExcluded).map((p) => p.id);

export type GiftErr =
  | "DISABLED" | "BAD_REQUEST" | "UNKNOWN_PRODUCT" | "BAD_QTY" | "NOT_ENOUGH_GOLD" | "NOT_FRIENDS" | "FRIEND_TOO_NEW" | "DAILY_LIMIT"
  | "ALREADY_OWNED" | "SELF" | "BUSY" | "RATE_LIMITED" | "NOT_READY" | "SAVE_FAILED" | "WRONG_CLASS";
export const GIFT_ERR_TEXT: Record<GiftErr, string> = {
  DISABLED: "ระบบส่งของขวัญยังไม่เปิด", BAD_REQUEST: "คำขอไม่ถูกต้อง", UNKNOWN_PRODUCT: "สินค้านี้ส่งเป็นของขวัญไม่ได้", BAD_QTY: "จำนวนไม่ถูกต้อง",
  NOT_ENOUGH_GOLD: "ทองไม่พอ", NOT_FRIENDS: "ต้องเป็นเพื่อนกันก่อนจึงส่งของขวัญได้", FRIEND_TOO_NEW: `ต้องเป็นเพื่อนกันครบ ${GIFT_FRIEND_MIN_DAYS} วันก่อนจึงส่งของขวัญได้`,
  DAILY_LIMIT: `วันนี้ส่งของขวัญครบ ${GIFT_DAILY_MAX} ครั้งแล้ว (รีเที่ยงคืน)`, ALREADY_OWNED: "เพื่อนมีของชิ้นนี้แล้ว", WRONG_CLASS: "อาชีพของเพื่อนใส่คอสตูมนี้ไม่ได้", SELF: "ส่งของขวัญให้ตัวเองไม่ได้",
  BUSY: "กำลังทำรายการก่อนหน้า รอสักครู่", RATE_LIMITED: "ทำรายการถี่เกินไป รอสักครู่", NOT_READY: "ระบบยังไม่พร้อม ลองใหม่อีกครั้ง", SAVE_FAILED: "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง",
};

/** ทำความสะอาดข้อความอวยพร: ตัดอักขระควบคุม/ขึ้นบรรทัด · รวมช่องว่าง · ตัดหัวท้าย · ยาวไม่เกิน GIFT_MSG_MAX ตัว (นับตามโค้ดพอยต์) · กรองคำหยาบทำที่ server */
export function cleanGiftMessage(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const s = raw.replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2064\ufeff]/g, " ").replace(/\s+/g, " ").trim();
  return [...s].slice(0, GIFT_MSG_MAX).join("").trim();
}

export interface GiftPlan { entry: GiftEntry; qty: number; cost: number; items: { item: string; qty: number }[] }
/** แผนส่งของขวัญ (ไม่รวมเงื่อนไขที่ต้องดูฐาน: เพื่อนครบวัน / เพดานรายวัน / ผู้รับมีแล้ว) */
export function planGift(a: { product: unknown; qty: unknown; dur: unknown; gold: number }): { ok: true; plan: GiftPlan } | { ok: false; code: GiftErr } {
  const p = mallProductById(a.product);
  if (!p || giftExcluded(p)) return { ok: false, code: "UNKNOWN_PRODUCT" };
  const e = GIFT_ENTRIES.find((x) => x.p.id === p.id && (p.id !== "card" || x.dur === a.dur));
  if (!e) return { ok: false, code: p.id === "card" ? "BAD_QTY" : "UNKNOWN_PRODUCT" };
  const qty = a.qty === undefined ? 1 : a.qty;
  if (typeof qty !== "number" || !Number.isInteger(qty) || qty < 1 || qty > e.qtyMax) return { ok: false, code: "BAD_QTY" };
  const cost = e.price * qty;
  const base = p.id === "card" ? [{ item: `vip_card_${e.dur}d`, count: 1 }] : p.grant;
  const items: { item: string; qty: number }[] = [];
  for (const g of base) {
    const it = giftItemOf(g.item);
    if (!it) return { ok: false, code: "UNKNOWN_PRODUCT" };
    const prev = items.find((x) => x.item === it);
    if (prev) prev.qty += g.count * qty; else items.push({ item: it, qty: g.count * qty });
  }
  if (a.gold < cost) return { ok: false, code: "NOT_ENOUGH_GOLD" };
  return { ok: true, plan: { entry: e, qty, cost, items } };
}
