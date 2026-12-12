// กาชาปีก (ผู้ใช้สั่ง 2026-10-21 · แพ็ก art/gacha/wing) — ลอจิกล้วนใช้ร่วม client/server · server เป็นผู้สุ่มและหักทองเท่านั้น
//   สุ่มได้ "ชิ้นส่วนปีก" ของปีก 1 ใบในระดับที่สุ่มได้ · ครบจำนวนแล้วกด "ประกอบปีก" · ดวงดีได้ปีกเต็มใบทันที
//   การันตีชิ้นส่วนตำนานเมื่อสุ่มครบ pityPulls ครั้ง (นับใหม่เมื่อได้ตำนาน) · สุ่ม 10 ครั้ง: ไม่ได้มหากาพย์ขึ้นไปใน 9 ครั้งแรก = ครั้งที่ 10 เป็นมหากาพย์
//   ระดับที่สุ่มได้มีปีกครบทุกใบแล้ว = คืนทอง refundWhenTierComplete แทนชิ้นส่วน (25 ทอง · ผู้ใช้สั่ง 2026-11-02 หลังผู้เล่นได้ "คืน 0" แล้วเสียทองฟรี)
//   2026-11-01: ปีกชุด v2 8 แบบแทนชุดแรก · ชุดแรก = ลิมิเต็ด (limited ใน JSON) สุ่มไม่ได้ แต่ใส่/ประกอบจากชิ้นส่วนเดิมได้ (WG_POOL vs GACHA_WINGS)
//   ปีกที่ได้ = ไอเทม wing_<kind>_item (ช่องมอล กดใส่/ถอด · ผูกตัวละคร) · ความเป็นเจ้าของบันทึกใน mall_log (product gacha_wing_<kind>) แบบปีกร้านทอง
import CFG from "./data/wingGacha.json";

export type GachaTier = 3 | 4 | 5;
export interface GachaWingDef { kind: string; th: string; en: string; tier: GachaTier; color: string; item: string; product: string; limited: boolean }
export interface GachaTierDef { name: string; color: string; ratePercent: number; fragmentsPerDrop: [number, number]; fragmentsToAssemble: number; luckyFullWingChance: number }

export const WG_PRICE_1: number = CFG.pricePerPull;
export const WG_PRICE_10: number = CFG.pullTen;
export const WG_PITY: number = CFG.pityPulls;
export const WG_REFUND: number = CFG.refundWhenTierComplete;
/** สุ่มด้วยเบี้ย (ผู้ใช้สั่ง 2026-10-22 · ตามต้นแบบ wing_ui18.html): ราคา/การันตี/อัตรา/โอกาสปีกเต็มใบ แยกจากสุ่มด้วยทอง */
const BIA = (CFG as unknown as { bia: { price: number; pity: number; rates: Record<string, number>; lucky: Record<string, number> } }).bia;
/** สุ่มด้วยเบี้ย: ปิด (ผู้ใช้สั่ง 2026-10-22 "เอาระบบสุ่มกาชากับเบี้ยออก") · โค้ดยังอยู่ เปิดใหม่ = true */
export const WG_BIA_ENABLED = false;
export const WG_BIA_PRICE: number = BIA.price;
export const WG_BIA_PITY: number = BIA.pity;
export const WG_BIA_RATES: Readonly<Record<"3" | "4", number>> = BIA.rates as Record<"3" | "4", number>;
export const WG_BIA_LUCKY: Readonly<Record<"3" | "4", number>> = BIA.lucky as Record<"3" | "4", number>;
export type WgCur = "gold" | "bia";
export const WG_TIERS = CFG.tiers as unknown as Record<"3" | "4" | "5", GachaTierDef>;
export const tierDef = (t: GachaTier): GachaTierDef => WG_TIERS[String(t) as "3" | "4" | "5"];
/** สวมปีกกาชา = ค่าพลังหลักทุกค่า +N% ของค่าพลังตัวละคร (ปัดขึ้น) ทุกสีเท่ากัน (ผู้ใช้สั่ง 2026-10-21 · เดิม ฟ้า +1 ม่วง +2 ส้ม +3) */
export const WG_STAT_PCT: number = (CFG as { statPct?: number }).statPct ?? 0;
/** สวมปีกกาชา: HP สูงสุด +% (ผู้ใช้สั่ง 2026-11-01 แทนสเตตัส +3% และดรอป/EXP) */
export const WG_HP_PCT: number = (CFG as { hpPct?: number }).hpPct ?? 0;   // ค่าสูงสุด (ตำนาน) · ใช้ wgHpPct(kind) แยกตามระดับ
/** โบนัสปีกกาชาตามระดับ (ผู้ใช้สั่ง 2026-11-02): HP สูงสุด +% และ ATK/MATK +% · ตำนาน (ส้ม) 10/10 · มหากาพย์ (ม่วง) 5/5 · หายาก (ฟ้า) 3/3 */
export const WG_HP_BY_TIER: Readonly<Record<number, number>> = { 5: 10, 4: 5, 3: 3 };
export const WG_ATK_BY_TIER: Readonly<Record<number, number>> = { 5: 10, 4: 5, 3: 3 };
export const wgHpPctOfTier = (t: number): number => WG_HP_BY_TIER[t] ?? 0;
export const wgAtkPctOfTier = (t: number): number => WG_ATK_BY_TIER[t] ?? 0;
const wgTierOf = (kind: string | null | undefined): number | null => GACHA_WINGS.find((x) => x.kind === kind)?.tier ?? null;
export const wgHpPct = (kind: string | null | undefined): number => { const t = wgTierOf(kind); return t ? wgHpPctOfTier(t) : 0; };
export const wgAtkPct = (kind: string | null | undefined): number => { const t = wgTierOf(kind); return t ? wgAtkPctOfTier(t) : 0; };
/** ข้อความโบนัสตามระดับ (หน้ากาชา/กระเป๋า) */
export const wgBonusText = (t: number): string => `HP สูงสุด +${wgHpPctOfTier(t)}% · ATK/MATK +${wgAtkPctOfTier(t)}%`;
export const wgTierStat = (_t: GachaTier): number => WG_STAT_PCT;
/** ค่าที่เพิ่มจริงจากค่าพลังฐาน */
export const wgStatAdd = (base: number, pct: number): number => (pct > 0 && base > 0 ? Math.ceil((base * pct) / 100) : 0);
/** ปีกกาชาทุกใบ (ชุดปัจจุบัน + ลิมิเต็ด) = ความเป็นเจ้าของ/ไอเทม/ชิ้นส่วน/ประกอบ/โบนัส HP ใช้รายการนี้ */
export const GACHA_WINGS: readonly GachaWingDef[] = (CFG.wings as { kind: string; th: string; en: string; tier: number; color: string; limited?: boolean }[])
  .map((w) => ({ ...w, tier: w.tier as GachaTier, item: `wing_${w.kind}_item`, product: `gacha_wing_${w.kind}`, limited: !!w.limited }));
/** ปีกที่สุ่มได้จากกาชาตอนนี้ (ชุด v2 · ผู้ใช้สั่ง 2026-11-01) · ปีกชุดแรก limited = ไม่ดรอปแล้ว (ทั้งชิ้นส่วนและปีกเต็มใบ) แต่ชิ้นส่วนที่มีอยู่ยังประกอบได้ */
export const WG_POOL: readonly GachaWingDef[] = GACHA_WINGS.filter((w) => !w.limited);
export const WG_LIMITED: readonly GachaWingDef[] = GACHA_WINGS.filter((w) => w.limited);
export const gachaWingByKind = (k: unknown): GachaWingDef | undefined => GACHA_WINGS.find((w) => w.kind === k);
export const isGachaWing = (k: unknown): boolean => !!gachaWingByKind(k);
export const WG_HISTORY_MAX = 50;

/** สถานะกาชาของตัวละคร (ตาราง wing_gacha · JSON) */
export interface WgHist { at: number; kind: string; tier: GachaTier; frags: number; full: boolean; refund: number }
export interface WgState { pity: number; pityB?: number; pulls: number; frags: Record<string, number>; hist: WgHist[] }   // pityB = นับการันตีของสุ่มด้วยเบี้ย
export const emptyWg = (): WgState => ({ pity: 0, pityB: 0, pulls: 0, frags: {}, hist: [] });
export function parseWg(raw: unknown): WgState {
  let v: Partial<WgState> | null = null;
  try { v = (typeof raw === "string" ? JSON.parse(raw) : raw) as Partial<WgState> | null; } catch { v = null; }
  const n = (x: unknown) => (Number.isFinite(x) && (x as number) > 0 ? Math.floor(x as number) : 0);
  const frags: Record<string, number> = {};
  for (const w of GACHA_WINGS) { const f = n(v?.frags?.[w.kind]); if (f) frags[w.kind] = f; }
  const hist = Array.isArray(v?.hist) ? v!.hist.filter((h) => h && (h.kind === "" || isGachaWing(h.kind))).slice(0, WG_HISTORY_MAX) : [];
  return { pity: n(v?.pity), pityB: n(v?.pityB), pulls: n(v?.pulls), frags, hist };
}

export interface WgPullResult { kind: string; tier: GachaTier; frags: number; before: number; after: number; need: number; done: boolean; full: boolean; refund: number }
/** สุ่ม n ครั้ง (1 หรือ 10) ตามกติกาต้นแบบ (art/gacha/wing source rollMany/dropFor) · owned = ปีกที่มีแล้ว
 *  ระดับที่สุ่มได้ไม่มีปีกเหลือ (มีแล้ว/ชิ้นส่วนครบแล้ว) = ไล่ลงระดับต่ำกว่า · ไม่เหลือเลยสักระดับ = คืนทอง · ชิ้นส่วนเต็มที่จำนวนที่ต้องใช้ */
/** สุ่มด้วยเบี้ยไม่ได้อีกแล้ว: ปีกหายาก/มหากาพย์ทุกใบมีแล้วหรือชิ้นส่วนครบ */
export const wgBiaPoolDone = (state: WgState, owned: ReadonlySet<string>): boolean =>
  WG_POOL.filter((w) => w.tier < 5).every((w) => owned.has(w.kind) || (state.frags[w.kind] ?? 0) >= tierDef(w.tier).fragmentsToAssemble);
export function planPulls(state: WgState, owned: ReadonlySet<string>, n: 1 | 10, rnd: () => number = Math.random, now = Date.now(), cur: WgCur = "gold"): { results: WgPullResult[]; state: WgState; newWings: string[]; refund: number } {
  const st: WgState = { pity: state.pity, pityB: state.pityB ?? 0, pulls: state.pulls + n, frags: { ...state.frags }, hist: [...state.hist] };
  const bia = cur === "bia";
  const have = new Set(owned), results: WgPullResult[] = [], newWings: string[] = [];
  const r5 = tierDef(5).ratePercent, r4 = tierDef(4).ratePercent;
  const tiers: GachaTier[] = [];
  for (let i = 0; i < n; i++) {   // ระดับก่อน (นับการันตีตำนาน) แล้วค่อยการันตี 10 ครั้ง
    if (bia) {   // เบี้ย: หายาก/มหากาพย์เท่านั้น · การันตีมหากาพย์ครบ WG_BIA_PITY ครั้ง (นับแยก)
      const tb: GachaTier = (st.pityB ?? 0) >= WG_BIA_PITY - 1 ? 4 : rnd() * 100 < WG_BIA_RATES["4"] ? 4 : 3;
      st.pityB = tb === 4 ? 0 : (st.pityB ?? 0) + 1;
      tiers.push(tb);
      continue;
    }
    const t: GachaTier = st.pity >= WG_PITY - 1 ? 5 : (() => { const x = rnd() * 100; return x < r5 ? 5 : x < r5 + r4 ? 4 : 3; })();
    st.pity = t === 5 ? 0 : st.pity + 1;
    tiers.push(t);
  }
  if (!bia && n >= 10 && !tiers.some((t) => t >= 4)) tiers[n - 1] = 4;   // การันตี 10 ครั้งเฉพาะสุ่มด้วยทอง
  let refund = 0;
  for (const t of tiers) {
    let drop: { tier: GachaTier; w: GachaWingDef } | null = null;
    for (let k = t; k >= 3 && !drop; k--) {
      const pool = WG_POOL.filter((w) => w.tier === k && !have.has(w.kind) && (st.frags[w.kind] ?? 0) < tierDef(k as GachaTier).fragmentsToAssemble);
      if (pool.length) drop = { tier: k as GachaTier, w: pool[Math.floor(rnd() * pool.length) % pool.length] };
    }
    if (!drop) { const rf = bia ? 0 : WG_REFUND; refund += rf; results.push({ kind: "", tier: t, frags: 0, before: 0, after: 0, need: 0, done: false, full: false, refund: rf }); continue; }   // เบี้ยไม่คืน
    const td = tierDef(drop.tier), need = td.fragmentsToAssemble, before = st.frags[drop.w.kind] ?? 0;
    if (rnd() < (bia ? WG_BIA_LUCKY[String(drop.tier) as "3" | "4"] ?? 0 : td.luckyFullWingChance)) {   // ดวงดี: ได้ปีกเต็มใบทันที
      have.add(drop.w.kind); newWings.push(drop.w.kind); delete st.frags[drop.w.kind];
      results.push({ kind: drop.w.kind, tier: drop.tier, frags: need - before, before, after: need, need, done: true, full: true, refund: 0 });
      continue;
    }
    const [a, b] = td.fragmentsPerDrop, q = a + Math.floor(rnd() * (b - a + 1)), after = Math.min(need, before + q);
    st.frags[drop.w.kind] = after;
    results.push({ kind: drop.w.kind, tier: drop.tier, frags: after - before, before, after, need, done: after >= need, full: false, refund: 0 });
  }
  st.hist = [...results.map((r) => ({ at: now, kind: r.kind, tier: r.tier, frags: r.frags, full: r.full, refund: r.refund })).reverse(), ...st.hist].slice(0, WG_HISTORY_MAX);
  return { results, state: st, newWings, refund };
}

/** ประกอบปีก: ชิ้นส่วนครบ + ยังไม่มีปีกนี้ → หักชิ้นส่วน · null = ทำไม่ได้ */
export function planAssemble(state: WgState, owned: ReadonlySet<string>, kind: unknown): WgState | null {
  const w = gachaWingByKind(kind);
  if (!w || owned.has(w.kind)) return null;
  const need = tierDef(w.tier).fragmentsToAssemble, have = state.frags[w.kind] ?? 0;
  if (have < need) return null;
  const frags = { ...state.frags };
  if (have - need > 0) frags[w.kind] = have - need; else delete frags[w.kind];
  return { ...state, frags };
}
/** ค่าพลังที่ปีกกาชาชนิดนี้ให้ (ไม่ใช่ปีกกาชา = 0) */
/** สวมปีกกาชา: ดรอป +% และ EXP +% ตามระดับปีก (ผู้ใช้สั่ง 2026-10-22: ฟ้า 1% · ม่วง 3% · ส้ม 5%) · ใช้คู่กับค่าพลัง +statPct% */
const WG_DROP_EXP = ((CFG as { dropExpPct?: Record<string, number> }).dropExpPct ?? {}) as Record<string, number>;
export const wgTierDropExp = (t: GachaTier): number => WG_DROP_EXP[String(t)] ?? 0;
export const wgDropExpPct = (kind: string | null | undefined): number => { const w = GACHA_WINGS.find((x) => x.kind === kind); return w ? wgTierDropExp(w.tier) : 0; };
export const wgStatBonus = (kind: string | null | undefined): number => { const w = GACHA_WINGS.find((x) => x.kind === kind); return w ? wgTierStat(w.tier) : 0; };
