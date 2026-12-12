// กาชาการ์ด: กติกาล้วน (สุ่ม/การันตี/การ์ดเด่น/ใส่-ถอดการ์ด) ใช้ร่วม server (ตัดสินจริง) + client (แสดงผล) · ตัวเลข shared/cardGachaConfig.ts
// สถานะต่อตัวละคร: characters.card_gacha (JSON · migration 0058) · การ์ดที่เคยได้ใช้ quests.cardSeen ร่วมกับสมุดมอน
// กติกาการันตี (card_gacha.json pityRules):
//   · ตัวนับแยกต่อตู้ ไม่รีเซ็ตเมื่อจบรอบการ์ดเด่น
//   · pityLegendPlus: ครบ N ครั้งโดยไม่ได้ตำนาน/เทพ ครั้งที่ N ได้ตำนานขึ้นไป (สุ่ม l/d ตามสัดส่วนอัตรา) · ได้ l หรือ d รีเซ็ต
//   · pityDeva: ครบ N ครั้งโดยไม่ได้เทพ ครั้งที่ N ได้เทพ · ได้ d รีเซ็ตทั้งสองตัวนับ
//   · guarantee10: สุ่ม 10 ครั้ง ถ้า 9 ใบแรกไม่มีระดับนี้ขึ้นไป ใบที่ 10 ยกขึ้นเป็นระดับนี้
//   · การ์ดเด่น 50/50: ได้เทพ 50% เป็นการ์ดเด่น พลาด = เทพใบถัดไปในตู้นั้นเป็นการ์ดเด่นแน่นอน
//   · ผู้เล่นเลือกการ์ดเด่นเองได้ต่อตู้ (fx · ผู้ใช้สั่ง 2026-12-07) ไม่เลือก = การ์ดเด่นของรอบ (featured ในแพ็ก)
import type { CardSlot } from "./cardConfig";
import {
  GC_BANNER, GC_BANNERS, GC_DEVA_LIMIT, GC_EQUIP_SLOTS, GC_HIST_MAX, GC_RANKS, GC_RANK_ORDER, GC_UNEQUIP_BIA, gcCard, gcCardsOf, gcRankOf,
  type GcBanner, type GcRank,
} from "./cardGachaConfig";

export interface GcBannerState { l: number; d: number; f: 0 | 1; n: number }   // l/d = สุ่มมาแล้วกี่ครั้งโดยยังไม่ได้ ตำนานขึ้นไป / เทพ · f = เทพใบถัดไปได้การ์ดเด่นแน่ · n = สุ่มรวม
export interface GcState {
  b: Record<GcBanner, GcBannerState>;
  day: number; dn: number;                         // โควต้าตู้เบี้ย: วัน (thaiDayKey) + จำนวนครั้งที่สุ่มวันนั้น
  h: Record<GcBanner, [number, string][]>;         // ประวัติล่าสุด [เวลา ms, รหัสการ์ด]
  eq: Partial<Record<CardSlot, string>>;           // ช่องการ์ดกาชาของตัวละคร → รหัสการ์ด
  fx?: Partial<Record<GcBanner, string>>;          // การ์ดเด่นที่ผู้เล่นเลือกเอง (การ์ดเทพ) ต่อตู้
}
const emptyB = (): GcBannerState => ({ l: 0, d: 0, f: 0, n: 0 });
export const emptyGc = (): GcState => ({ b: { coin: emptyB(), gold: emptyB() }, day: 0, dn: 0, h: { coin: [], gold: [] }, eq: {} });
const int0 = (v: unknown, max = 1e9): number => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.min(Math.floor(v), max) : 0);
/** อ่านจากคอลัมน์ (JSON) · ค่าเสีย/การ์ดที่ไม่มีแล้ว = ทิ้ง */
export function parseGc(raw: unknown): GcState {
  let v: Partial<GcState> | null = null;
  try { v = typeof raw === "string" ? JSON.parse(raw) as Partial<GcState> : (raw as Partial<GcState> | null); } catch { v = null; }
  const out = emptyGc();
  if (!v || typeof v !== "object") return out;
  for (const k of GC_BANNERS) {
    const b = v.b?.[k];
    if (b) out.b[k] = { l: int0(b.l), d: int0(b.d), f: b.f ? 1 : 0, n: int0(b.n) };
    const h = v.h?.[k];
    if (Array.isArray(h)) out.h[k] = h.filter((x): x is [number, string] => Array.isArray(x) && typeof x[0] === "number" && !!gcCard(x[1])).slice(-GC_HIST_MAX);
  }
  out.day = int0(v.day); out.dn = int0(v.dn);
  for (const k of GC_BANNERS) { const f = v.fx?.[k]; if (typeof f === "string" && isDevaCard(f)) (out.fx ??= {})[k] = f; }
  for (const s of GC_EQUIP_SLOTS) { const id = v.eq?.[s]; const c = gcCard(id); if (c && c.slot === s && typeof id === "string") out.eq[s] = id; }   // เก็บรหัสไอเทมจริง (ใบปกติ/ใบผูก)
  return out;
}
export const gcJson = (s: GcState): string => JSON.stringify(s);
const clone = (s: GcState): GcState => JSON.parse(gcJson(s)) as GcState;

/** โควต้าที่ใช้ไปวันนี้ (ตู้เบี้ย) */
export const gcUsedToday = (s: GcState, day: number): number => (s.day === day ? s.dn : 0);
/** สุ่มได้อีกกี่ครั้งวันนี้ (ไม่จำกัด = Infinity) */
export function gcLeftToday(s: GcState, b: GcBanner, day: number): number {
  const cap = GC_BANNER[b].dailyCap;
  return cap == null ? Infinity : Math.max(0, cap - gcUsedToday(s, day));
}

// ---------- การ์ดเด่น (เลือกเองได้) ----------
const isDevaCard = (id: string): boolean => gcCardsOf("d").some((c) => c.id === id);
/** การ์ดเด่นของตู้นี้สำหรับผู้เล่น: ที่เลือกเอง (ถ้าเป็นการ์ดเทพที่ยังมีอยู่) ไม่งั้นการ์ดเด่นของรอบ */
export function gcFeaturedOf(s: { fx?: Partial<Record<GcBanner, string>> } | null | undefined, b: GcBanner): string {
  const f = s?.fx?.[b];
  return f && isDevaCard(f) ? f : GC_BANNER[b].featured;
}
/** เลือกการ์ดเด่น (การ์ดเทพเท่านั้น) · คืนสถานะใหม่ */
export function planGcFeature(s: GcState, b: unknown, card: unknown): GcState | GcErr {
  if (b !== "coin" && b !== "gold") return "BAD_REQUEST";
  if (typeof card !== "string" || !isDevaCard(card)) return "BAD_REQUEST";
  const n = clone(s);
  n.fx = { ...(n.fx ?? {}), [b]: card };
  return n;
}

// ---------- สุ่ม ----------
export interface GcPullResult { card: string; rank: GcRank; pity?: "legend" | "deva" | "ten" }
export interface GcPullPlan { state: GcState; results: GcPullResult[]; before: GcBannerState; after: GcBannerState }
/** สุ่มระดับตามอัตรา (rng 0..1) */
export function rollRank(b: GcBanner, rng: () => number): GcRank {
  const rates = GC_BANNER[b].rates;
  let x = rng() * 100;
  for (const r of ["d", "l", "e", "r"] as GcRank[]) { if (x < rates[r]) return r; x -= rates[r]; }
  return "c";
}
const pick = <T>(a: readonly T[], rng: () => number): T => a[Math.min(a.length - 1, Math.floor(rng() * a.length))];

/** วางแผนสุ่ม n ครั้ง (ยังไม่หักเงิน/ไม่ตรวจโควต้า · ผู้เรียกตรวจก่อน) · คืนสถานะใหม่ + ผลทีละใบ */
export function planGcPull(s0: GcState, b: GcBanner, n: 1 | 10, rng: () => number, now: number, day: number): GcPullPlan {
  const s = clone(s0), def = GC_BANNER[b], st = s.b[b], before = { ...st }, results: GcPullResult[] = [], featured = gcFeaturedOf(s, b);
  for (let i = 0; i < n; i++) {
    let rank = rollRank(b, rng), pity: GcPullResult["pity"];
    if (st.d + 1 >= def.pityDeva) { rank = "d"; pity = "deva"; }
    else if (st.l + 1 >= def.pityLegendPlus && GC_RANK_ORDER[rank] < GC_RANK_ORDER.l) { rank = rng() * (def.rates.l + def.rates.d) < def.rates.d ? "d" : "l"; pity = "legend"; }
    if (n === 10 && i === 9 && GC_RANK_ORDER[rank] < GC_RANK_ORDER[def.guarantee10] && results.every((x) => GC_RANK_ORDER[x.rank] < GC_RANK_ORDER[def.guarantee10])) { rank = def.guarantee10; pity = "ten"; }
    let card: string;
    if (rank === "d") {
      const others = gcCardsOf("d").filter((c) => c.id !== featured);
      if (st.f || rng() < 0.5 || !others.length) { card = featured; st.f = 0; }
      else { card = pick(others, rng).id; st.f = 1; }
    } else card = pick(gcCardsOf(rank), rng).id;
    if (rank === "d") { st.d = 0; st.l = 0; } else if (rank === "l") { st.l = 0; st.d++; } else { st.l++; st.d++; }
    st.n++;
    results.push({ card, rank, ...(pity ? { pity } : {}) });
    s.h[b].push([now, card]);
  }
  if (s.h[b].length > GC_HIST_MAX) s.h[b] = s.h[b].slice(-GC_HIST_MAX);
  if (def.dailyCap != null) { s.dn = gcUsedToday(s, day) + n; s.day = day; }
  return { state: s, results, before, after: { ...st } };
}

// ---------- ใส่ / ถอดการ์ด ----------
export type GcErr = "DISABLED" | "NOT_READY" | "BAD_REQUEST" | "BUSY" | "RATE_LIMITED" | "NO_MONEY" | "NO_GOLD" | "DAILY_CAP" | "NO_CARD" | "BAG_LOCKED" | "DEVA_LIMIT" | "EMPTY_SLOT" | "SAVE_FAILED";
export const GC_ERR_TEXT: Readonly<Record<GcErr, string>> = {
  DISABLED: "ระบบกาชาการ์ดยังไม่เปิด", NOT_READY: "ระบบกาชาการ์ดยังไม่พร้อม ลองใหม่อีกครั้ง", BAD_REQUEST: "คำขอไม่ถูกต้อง",
  BUSY: "กำลังทำรายการอยู่", RATE_LIMITED: "กดเร็วเกินไป รอสักครู่", NO_MONEY: "เบี้ยไม่พอ", NO_GOLD: "ทองไม่พอ",
  DAILY_CAP: "สุ่มตู้เบี้ยครบโควต้าวันนี้แล้ว", NO_CARD: "ไม่มีการ์ดนี้ในกระเป๋า", BAG_LOCKED: "การ์ดนี้ล็อกอยู่ในกระเป๋า ปลดล็อกก่อน",
  DEVA_LIMIT: `การ์ดเทพใส่ได้ ${GC_DEVA_LIMIT} ใบต่อตัวละคร`, EMPTY_SLOT: "ช่องนี้ยังไม่มีการ์ด", SAVE_FAILED: "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง",
};
export interface GcEquipPlan { slot: CardSlot; card: string; old: string | null; cost: number; eq: Partial<Record<CardSlot, string>> }
/** ใส่การ์ด (ช่อง = ชนิดช่องของการ์ด · card = รหัสปกติ · have = ใบปกติ + ใบผูก · eq ที่คืนเก็บรหัสปกติ ผู้เรียกแทนด้วยรหัสไอเทมที่หักจริง) · ช่องมีการ์ดอยู่ = ถอดใบเดิมคืนกระเป๋า เสีย GC_UNEQUIP_BIA · การ์ดเทพไม่เกิน GC_DEVA_LIMIT ใบ */
export function planGcEquip(s: GcState, cardId: string, have: number, money: number, bagLocked: boolean): GcEquipPlan | GcErr {
  const c = gcCard(cardId);
  if (!c || !GC_EQUIP_SLOTS.includes(c.slot)) return "BAD_REQUEST";
  if (have < 1) return "NO_CARD";
  if (bagLocked) return "BAG_LOCKED";
  const old = s.eq[c.slot] ?? null;
  if (old && gcCard(old)?.id === c.id) return "BAD_REQUEST";   // ใบเดิมอยู่แล้ว
  if (gcRankOf(c) === "d") {
    const devas = Object.entries(s.eq).filter(([sl, id]) => sl !== c.slot && id && gcRankOf(gcCard(id)!) === "d").length;
    if (devas >= GC_DEVA_LIMIT) return "DEVA_LIMIT";
  }
  const cost = old ? GC_UNEQUIP_BIA : 0;
  if (money < cost) return "NO_MONEY";
  return { slot: c.slot, card: c.id, old, cost, eq: { ...s.eq, [c.slot]: c.id } };
}
export interface GcUnequipPlan { slot: CardSlot; old: string; cost: number; eq: Partial<Record<CardSlot, string>> }
export function planGcUnequip(s: GcState, slot: unknown, money: number): GcUnequipPlan | GcErr {
  const sl = GC_EQUIP_SLOTS.find((x) => x === slot);
  if (!sl) return "BAD_REQUEST";
  const old = s.eq[sl];
  if (!old) return "EMPTY_SLOT";
  if (money < GC_UNEQUIP_BIA) return "NO_MONEY";
  const eq = { ...s.eq }; delete eq[sl];
  return { slot: sl, old, cost: GC_UNEQUIP_BIA, eq };
}

// ---------- ส่งให้ client ----------
export interface GcWire {
  b: Record<GcBanner, GcBannerState>; usedToday: number; eq: Partial<Record<CardSlot, string>>;
  h: Record<GcBanner, [number, string][]>;
  fx?: Partial<Record<GcBanner, string>>;
}
export const gcWire = (s: GcState, day: number): GcWire => ({ b: { coin: { ...s.b.coin }, gold: { ...s.b.gold } }, usedToday: gcUsedToday(s, day), eq: { ...s.eq }, h: { coin: [...s.h.coin], gold: [...s.h.gold] }, ...(s.fx ? { fx: { ...s.fx } } : {}) });
/** อัตราต่อใบสำหรับตารางอัตรา (เทพ: การ์ดเด่นได้ครึ่งหนึ่ง ที่เหลือแบ่งเท่ากัน) */
export function gcCardRates(b: GcBanner, featured: string = GC_BANNER[b].featured): { rank: GcRank; rate: number; cards: { id: string; rate: number; featured: boolean }[] }[] {
  const def = GC_BANNER[b];
  return [...GC_RANKS].reverse().map((r) => {
    const cs = gcCardsOf(r), rate = def.rates[r];
    if (r === "d") {
      const others = cs.filter((c) => c.id !== featured);
      return { rank: r, rate, cards: cs.map((c) => ({ id: c.id, rate: c.id === featured ? rate / 2 : rate / 2 / Math.max(1, others.length), featured: c.id === featured })) };
    }
    return { rank: r, rate, cards: cs.map((c) => ({ id: c.id, rate: rate / cs.length, featured: false })) };
  });
}
