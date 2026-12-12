// อุปกรณ์ T+ (T1+ ถึง T5+) · แพ็ก siam_update_20261117/01_tplus_smith (ผู้ใช้อนุมัติตัวเลข 2026-11-17 · ข้อมูล shared/data/tplus.json)
//   5 สาย × 5 เทียร์ × 5 ช่อง = 125 ชิ้น · id tp_<สาย>_t<เทียร์>_<ช่อง> · สวมได้เมื่อจุติ + เลเวลถึง (requireRebirth / requireLv)
//   ค่าหลักจริง = round(ค่าฐาน × mainStatMul[เทียร์] × (1 + โบนัสตีบวก%[ระดับ]/100)) · ตีบวกที่ยักษ์ช่างทองเท่านั้น (บาร์รุ้ง · ถึง +20)
//   สายมวยใช้ค่าฐานในแพ็ก · สายอื่นใช้สัดส่วนชุดเดิมของสายนั้น (อาวุธเวท MATK = ×1.3 แบบชุด T10 เดิม) · ค่ารองของเกราะ (MDEF/DEF/FLEE) ใช้ของชุด T10 เดิม × ตัวคูณเทียร์ (ผมเติมเอง กัน T+ ด้อยกว่าของเก่า)
//   ออปชั่นสุ่ม = ค่าร่าง (ผู้ใช้ให้ใช้ไปก่อน 2026-11-18): จำนวนแถวตามแพ็ก · เพดานต่อแถวเท่าชุดเกล็ดเพชรสีเดียวกัน
//   ดรอปมา = ซื้อขายได้ · สวมครั้งแรก = ผูกตัวละคร (roll.b = 1)
// ไฟล์นี้ไม่ import items/equipment (กัน import วน)
import DATA from "./data/tplus.json";
import ENH from "./data/enhance.json";
import type { GearRoll, RollKind, RollLine } from "./gearRoll";

export const TPLUS_CLASSES = ["muay", "twinblade", "gun", "mage", "shaman"] as const;
export type TplusClass = (typeof TPLUS_CLASSES)[number];
export const TPLUS_SLOTS = ["weapon", "helm", "armor", "cape", "boots"] as const;
export type TplusSlot = (typeof TPLUS_SLOTS)[number];
export const TPLUS_TIER_NS = [1, 2, 3, 4, 5] as const;
/** ชื่อชุดของสายในแพ็ก (ชื่อไฟล์ไอคอน assets/gear/<ชื่อ>_t<n>_<ช่อง>.png) */
export const TPLUS_PACK_CLASS: Readonly<Record<TplusClass, string>> = { muay: "kotchasi", twinblade: "garuda", gun: "hunter", mage: "hermit", shaman: "spell" };
/** ชื่อชุดภาษาไทย (สายมวย = คชสีห์ ตามแพ็ก · สายอื่นผมตั้งตามชื่อชุดในแพ็ก) */
export const TPLUS_SET_NAME: Readonly<Record<TplusClass, string>> = { muay: "คชสีห์", twinblade: "ครุฑ", gun: "พรานเทพ", mage: "ฤาษี", shaman: "มนตร์ผี" };
/** ช่องของแพ็ก → ช่องสวมใส่ในเกม */
export const TPLUS_SLOT_KEY: Readonly<Record<TplusSlot, "weapon" | "head_top" | "armor" | "garment" | "shoes">> = { weapon: "weapon", helm: "head_top", armor: "armor", cape: "garment", boots: "shoes" };
const SLOT_NAME: Readonly<Record<TplusSlot, string>> = { weapon: "อาวุธ", helm: "หมวก", armor: "เกราะ", cape: "ผ้าคลุม", boots: "รองเท้า" };
const WEAPON_NAME: Readonly<Record<TplusClass, string>> = { muay: "สนับมือ", twinblade: "ดาบคู่", gun: "ปืน", mage: "คทา", shaman: "คัมภีร์" };

interface Tier { tier: number; quality: string; qualityTh: string; color: string; mainStatMul: number; requireRebirth: number; requireLv: number; plaque: string; plaqueTextBox: Record<string, number | string> }
interface EnhRow { to: number; ratePct: number; bars: number; bia: number; dropOnFail: boolean; bonusPctAtLevel: number }
const D = DATA as unknown as {
  tiers: Tier[]; slots: Record<TplusSlot, { nameTh: string; mainStat: string; baseBeforeTierMul: number }>;
  enhance: { maxLevel: number; failDropFrom: number; table: EnhRow[] };
  smelt: { input: { rainbow_ore: number; bia: number }; output: { rainbow_bar: number } };
  items: Record<string, { nameTh: string; cost?: { rainbow_bar: number; bia: number }; mallPriceGold?: number }>;
  inheritOld: { feeBia: number };
  dropRates: { byDifficulty: Record<string, Record<string, number>> };
  awakenBonusPct: number[];
  materialTooltips: Record<string, { name: string; color: string; line1: string; line2: string; tag: string }>;
  setBonus: { pieces: number; effect: string }[];
  yantraOnTplus: Record<string, { nameTh: string; tier: string; category: string; effect: string; range: [number, number] }>;
};
export const TPLUS_DATA = D;
export const TPLUS_TIERS: readonly Tier[] = D.tiers;
export const tplusTier = (n: number): Tier | undefined => D.tiers.find((t) => t.tier === n);

// ---------- วัสดุ ----------
export const RAINBOW_ORE = "rainbow_ore";            // แร่รุ้ง (ลงตลาดได้) · ดรอปแดนสวรรค์
export const RAINBOW_BAR = "rainbow_bar";            // บาร์รุ้ง (ผูกตัวละคร) · หลอมจากแร่รุ้ง 5 + 200,000 เบี้ย
export const SCROLL_TRANSFER = "scroll_transfer";    // ใบย้ายทิพย์ (ลด 2 ขั้น)
export const SCROLL_TRANSFER_SUPREME = "scroll_transfer_supreme";   // ใบย้ายทิพย์ชั้นเอก (ครบทุกขั้น · มอลล์ 100 ทอง)
export const SMELT_ORE = D.smelt.input.rainbow_ore, SMELT_BIA = D.smelt.input.bia;
export const INHERIT_FEE = D.inheritOld.feeBia;
export const TPLUS_ENH_MAX = D.enhance.maxLevel;
export const TPLUS_FAIL_DROP_FROM = D.enhance.failDropFrom;
/** แถวตีบวกไประดับ to (1..20) */
export const tplusEnhRow = (to: number): EnhRow | undefined => D.enhance.table.find((r) => r.to === to);
/**
 * ความแรง T+ (ผู้ใช้สั่ง 2026-11-18 "T1+ ต้องโหดกว่า T10 แบบเห็นได้ชัด"): ตัวเลขในแพ็กทำให้ T1+ +20 อ่อนกว่า T10 แดง +20 (4,697 กับ 7,725)
 *  · ตัวคูณเทียร์ × TPLUS_POWER_BOOST → T1+ = T10 แดงค่าสูงสุด (×1.45) +25% · เทียร์ถัดไปไล่สัดส่วนเดิมของแพ็ก (1.15 : 1.3 : 1.45 : 1.6 : 1.8)
 *  · โบนัสตีบวกใช้ตารางอาวุธเดิมของเกมทุกช่อง (+10 = 55% · +15 = 115% · +20 = 200%) แทนตารางแพ็ก (+20 = 130%) ระดับเท่ากันจึงชนะ T10 ทุกระดับ
 *  · ชิ้นที่ไม่ใช่อาวุธได้ MAX HP % ตามระดับเหมือนเกราะเดิม (+20 = +10%)
 */
export const TPLUS_POWER_BOOST = (1.45 * 1.25) / 1.15;
/** โบนัสค่าหลักสะสม % ที่ระดับ lv (0 = 0) · ตารางอาวุธเดิมของเกม */
export const tplusBonusPct = (lv: number): number => (lv <= 0 ? 0 : (ENH.bonusWeapon as number[])[Math.min(TPLUS_ENH_MAX, Math.floor(lv))] ?? 0);
/** MAX HP % ของชิ้นที่ไม่ใช่อาวุธ ที่ระดับ lv (เหมือนเกราะตีบวกเดิม) */
export const tplusHpPct = (slot: TplusSlot, lv: number): number => (slot === "weapon" || lv <= 0 ? 0 : (ENH.armorHpPct as number[])[Math.min(TPLUS_ENH_MAX, Math.floor(lv))] ?? 0);

// ---------- ไอเทม ----------
export const tplusId = (cls: TplusClass, tier: number, slot: TplusSlot): string => `tp_${cls}_t${tier}_${slot}`;
const RE = /^tp_(muay|twinblade|gun|mage|shaman)_t([1-5])_(weapon|helm|armor|cape|boots)$/;
export interface TplusDef { item: string; cls: TplusClass; tier: number; slot: TplusSlot; slotKey: "weapon" | "head_top" | "armor" | "garment" | "shoes"; name: string; color: string; qi: number; requireRb: number; requireLv: number; icon: string }
/** คุณภาพในเกม (ดัชนีเดียวกับ forgeConfig/ชาละวัน: เขียว 4 · ฟ้า 1 · ม่วง 2 · ส้ม 3 · แดง 5) */
export const TPLUS_Q: Readonly<Record<number, number>> = { 1: 4, 2: 1, 3: 2, 4: 3, 5: 5 };
export const parseTplus = (item: string | null | undefined): { cls: TplusClass; tier: number; slot: TplusSlot } | null => {
  const m = item ? RE.exec(item) : null;
  return m ? { cls: m[1] as TplusClass, tier: Number(m[2]), slot: m[3] as TplusSlot } : null;
};
export const isTplus = (item: string | null | undefined): boolean => !!item && RE.test(item);
/** ชื่อไอคอนอุปกรณ์ (sprites/items/eq/<ชื่อ>-48|96|144.png) */
export const tplusEqIcon = (cls: TplusClass, tier: number, slot: TplusSlot): string => `tp-${TPLUS_PACK_CLASS[cls]}-t${tier}-${slot}`;
export const tplusName = (cls: TplusClass, tier: number, slot: TplusSlot): string => `${cls === "muay" ? D.slots[slot].nameTh : slot === "weapon" ? WEAPON_NAME[cls] : SLOT_NAME[slot]}${TPLUS_SET_NAME[cls]} T${tier}+`;
export const TPLUS_GEAR: readonly TplusDef[] = TPLUS_CLASSES.flatMap((cls) => TPLUS_TIER_NS.flatMap((tier) => TPLUS_SLOTS.map((slot): TplusDef => {
  const t = tplusTier(tier)!;
  return { item: tplusId(cls, tier, slot), cls, tier, slot, slotKey: TPLUS_SLOT_KEY[slot], name: tplusName(cls, tier, slot), color: t.color, qi: TPLUS_Q[tier], requireRb: t.requireRebirth, requireLv: t.requireLv, icon: tplusEqIcon(cls, tier, slot) };
})));
export const TPLUS_BY_ITEM: ReadonlyMap<string, TplusDef> = new Map(TPLUS_GEAR.map((d) => [d.item, d]));

/** ค่าพื้นฐานของชิ้น (ก่อนตีบวก · หลังคูณเทียร์) ในรูปแบบแถว equipment_stats.json */
const SECONDARY: Readonly<Record<TplusSlot, { def?: number; mdef?: number; flee?: number }>> = { weapon: {}, helm: { mdef: 106 }, armor: { mdef: 212 }, cape: { def: 169 }, boots: { flee: 27 } };   // ค่ารองจากชุด T10 เดิม (หมวก/เกราะ/ผ้าคลุม/รองเท้าสนธยา)
export function tplusBaseStats(cls: TplusClass, tier: number, slot: TplusSlot): { atk?: number; matk?: number; def?: number; mdef?: number; flee?: number } {
  const mul = (tplusTier(tier)?.mainStatMul ?? 1) * TPLUS_POWER_BOOST, base = D.slots[slot].baseBeforeTierMul, r = (v: number) => Math.round(v * mul);
  const magic = cls === "mage" || cls === "shaman";
  if (slot === "weapon") return magic ? { matk: r(base * 1.3) } : { atk: r(base) };
  const s: { def?: number; mdef?: number; flee?: number } = {};
  const main = D.slots[slot].mainStat;
  if (main === "DEF") s.def = r(base); else if (main === "MDEF") s.mdef = r(base);
  const sec = SECONDARY[slot];
  if (sec.def && !s.def) s.def = r(sec.def);
  if (sec.mdef && !s.mdef) s.mdef = r(sec.mdef);
  if (sec.flee) s.flee = r(sec.flee);
  return s;
}
/** ค่าหลักของชิ้น (ATK/MATK/DEF/MDEF ตามช่อง) ที่ระดับตีบวก lv · ใช้แสดงในหน้าช่าง/ทูลทิป */
export const tplusMainStat = (item: string, lv: number): { key: "atk" | "matk" | "def" | "mdef"; label: string; value: number } | null => {
  const t = parseTplus(item);
  if (!t) return null;
  const b = tplusBaseStats(t.cls, t.tier, t.slot);
  const key = t.slot === "weapon" ? (b.matk ? "matk" : "atk") : D.slots[t.slot].mainStat === "MDEF" ? "mdef" : "def";
  const v = (b as Record<string, number | undefined>)[key] ?? 0;
  return { key, label: key.toUpperCase(), value: Math.round(v * (1 + tplusBonusPct(lv) / 100)) };
};
export const TPLUS_ROWS = Object.fromEntries(TPLUS_GEAR.map((d) => [d.item, { slot: d.slotKey, level: d.requireLv, cls: d.cls, rollTier: 26, ...tplusBaseStats(d.cls, d.tier, d.slot) }]));   // ไม่ใส่ tier (ไม่นับเป็นเซ็ต T เดิม · แบบชาละวัน)

// ---------- เซ็ต (ชิ้น T+ สายเดียวกัน เทียร์ไหนก็ได้) ----------
// ยกขึ้น 2026-11-22 (ผู้เล่นบ่น "ของ t+ ก็อย่างง่อย" ผู้ใช้เลือกชุด D · เดิม 2 ชิ้น HP +8% · 4 ชิ้น ATK +30% บอส +5%) · ช่อง PK ใช้ค่าเดิม TPLUS_SET_PK (server recalc หักส่วนเพิ่ม)
export const TPLUS_SET = { 2: { hpPct: 15 }, 4: { atkPct: 36, bossPct: 10 }, 5: { ultCdPct: 15 } } as const;
/** ค่าเซ็ต T+ ในช่อง PK/ลานประลอง (ค่าก่อนยก · ดาเมจบอสไม่มีผลกับ PK อยู่แล้ว) */
export const TPLUS_SET_PK = { 2: { hpPct: 8 }, 4: { atkPct: 30 } } as const;   // 5 ชิ้น: ท่าไม้ตายยังไม่มีในเกม (แสดงในทูลทิปเท่านั้น)
/** จำนวนชิ้น T+ ของสายที่ใส่มากสุด */
export function tplusSetCount(items: readonly (string | undefined | null)[]): { cls: TplusClass | null; n: number } {
  const c = new Map<TplusClass, number>();
  for (const it of items) { const t = parseTplus(it); if (t) c.set(t.cls, (c.get(t.cls) ?? 0) + 1); }
  let best: TplusClass | null = null, n = 0;
  for (const [k, v] of c) if (v > n) { best = k; n = v; }
  return { cls: best, n };
}

// ---------- ออปชั่นสุ่ม (ค่าร่าง) ----------
const ROWS: Readonly<Record<number, [number, number]>> = { 1: [2, 3], 2: [3, 3], 3: [3, 4], 4: [4, 4], 5: [4, 5] };
const ROW_CAP: Readonly<Record<number, [number, number, number]>> = { 1: [8, 24, 3], 2: [12, 36, 5], 3: [14, 44, 6], 4: [15, 52, 7], 5: [18, 64, 8] };   // STR..LUK / HIT FLEE / CRIT
/** เพดานออปชั่น % (2026-11-22 ชุด D): HP%/ATK% · DEF% ตามเทียร์ · T1+ เท่าออปชั่นแดง rollTier 24 · ไม่เกินของแดงในเทียร์นั้น */
const PCT_CAP: Readonly<Record<number, [number, number]>> = { 1: [11, 5], 2: [11, 5], 3: [12, 5], 4: [12, 6], 5: [13, 6] };
const ROW_KINDS: readonly RollKind[] = ["str", "agi", "vit", "int", "dex", "luk", "hit", "flee", "crit"];
/** ชนิดออปชั่นที่สุ่มได้ตามช่อง: อาวุธ + ATK% · ชิ้นอื่น + HP% และ DEF% */
export const tplusRowKinds = (slot: string): readonly RollKind[] => slot === "weapon" ? [...ROW_KINDS, "atkPct"] : [...ROW_KINDS, "hpPct", "defPct"];
export const TPLUS_ROW_KINDS = ROW_KINDS;
export const tplusRowCap = (tier: number, k: RollKind): number => {
  const c = ROW_CAP[tier] ?? ROW_CAP[1], p = PCT_CAP[tier] ?? PCT_CAP[1];
  return k === "hit" || k === "flee" ? c[1] : k === "crit" ? c[2] : k === "hpPct" || k === "atkPct" ? p[0] : k === "defPct" ? p[1] : c[0];
};
/** ค่าต่ำสุดของออปชั่น = ครึ่งเพดาน (ปัดขึ้น · เดิมสุ่ม 1 ถึงเพดาน) */
export const tplusRowMin = (tier: number, k: RollKind): number => Math.ceil(tplusRowCap(tier, k) / 2);
const rint = (a: number, b: number, rng: () => number) => a + Math.min(b - a, Math.floor(rng() * (b - a + 1)));
/** ค่าสุ่มประจำชิ้น T+ (ตอนได้ของ) · q = สีเทียร์ · m = 1 · x = ออปชั่นสุ่ม */
export function tplusRoll(item: string, rng: () => number = Math.random): GearRoll {
  const t = parseTplus(item);
  if (!t) return { q: 0, m: 1, x: [] };
  const [a, b] = ROWS[t.tier], n = rint(a, b, rng), pool = [...tplusRowKinds(t.slot)], x: RollLine[] = [];
  for (let i = 0; i < n && pool.length; i++) { const k = pool.splice(Math.min(pool.length - 1, Math.floor(rng() * pool.length)), 1)[0]; x.push({ k, v: rint(tplusRowMin(t.tier, k), tplusRowCap(t.tier, k), rng) }); }
  return { q: TPLUS_Q[t.tier], m: 1, x };
}

// ---------- ดรอป ----------
/** สายของชุดที่ผู้เล่นได้ (อาชีพของผู้เล่น · ยังไม่มีอาชีพ = มวย) */
export const tplusClassOf = (cls: string | null | undefined): TplusClass => ((TPLUS_CLASSES as readonly string[]).includes(cls ?? "") ? (cls as TplusClass) : "muay");
/** สุ่ม 1 ชิ้นของเทียร์นี้ตามอาชีพผู้เล่น (ช่องสุ่ม) */
export const tplusPick = (cls: string | null | undefined, tier: number, rng: () => number = Math.random): string => tplusId(tplusClassOf(cls), Math.max(1, Math.min(5, Math.floor(tier))), TPLUS_SLOTS[Math.min(TPLUS_SLOTS.length - 1, Math.floor(rng() * TPLUS_SLOTS.length))]);
/** ดรอป T+ ในแมพแดนสวรรค์ (ผู้ใช้ยืนยัน 2026-12-03): โอกาส % ต่อมอน 1 ตัว (ธรรมดาและบอส) แยกทุกเทียร์ · ได้ชิ้นตามอาชีพผู้ฆ่า ช่องสุ่ม
 *  โอกาสคงที่ ไม่คูณกิจกรรม x2/บัตรดรอป/ยันต์/การ์ด · T5+ (แดง) ไม่ดรอปในแมพ (สระอโนดาตโหมดนรกเท่านั้น) · สวนซากุระทิพย์ (h2) ไม่มี */
export const TPLUS_MAP_DROP_PCT: Readonly<Record<string, Readonly<Partial<Record<1 | 2 | 3 | 4 | 5, number>>>>> = {
  "bamboo-lion": { 1: 0.002 },
  "golden-lotus-marsh": { 1: 0.002 },
  "golden-tree": { 1: 0.003, 2: 0.0005 },
  "flame-barge": { 1: 0.003, 2: 0.001 },
  "asura-crystal": { 2: 0.0015, 3: 0.0003 },
  "violet-storm": { 2: 0.002, 3: 0.0005, 4: 0.0001 },
  "wind-gate": { 2: 0.002, 3: 0.0005, 4: 0.0001 },
  "frost-isle": { 2: 0.002, 3: 0.0005, 4: 0.0001 },
  "golden-falls": { 2: 0.002, 3: 0.0005, 4: 0.0001 },
};
/** สุ่มดรอป T+ ของการฆ่า 1 ตัวในแมพนี้ (คืนรหัสไอเท็ม 0+ ชิ้น · แต่ละเทียร์สุ่มแยก) */
export function rollTplusMapDrop(mapId: string, cls: string | null | undefined, rng: () => number = Math.random): string[] {
  const t = TPLUS_MAP_DROP_PCT[mapId];
  if (!t) return [];
  const out: string[] = [];
  for (const [k, pct] of Object.entries(t)) if (pct && rng() * 100 < pct) out.push(tplusPick(cls, Number(k), rng));
  return out;
}
/** ชุดครบ 5 ช่องของเทียร์นี้ตามอาชีพ (กล่องเลือกชุด) */
export const tplusFullSet = (cls: string | null | undefined, tier: number): string[] => TPLUS_SLOTS.map((s) => tplusId(tplusClassOf(cls), tier, s));
/** ผ่านเงื่อนไขจุติไหม (เลเวลตรวจด้วย equipDenied ปกติ) */
export const tplusRbOk = (item: string, rb: number): boolean => { const d = TPLUS_BY_ITEM.get(item); return !d || rb >= d.requireRb; };
