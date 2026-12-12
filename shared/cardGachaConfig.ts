// กาชาการ์ด (แพ็ก card_gacha · ผู้ใช้ส่ง 2026-11-12): การ์ดตัวละครในตำนานไทย 20 ใบ 5 ระดับ · ตู้เบี้ย / ตู้ทอง
// ตัวเลขทั้งหมดจาก shared/data/cardGacha.json (ค่าตามแพ็ก) ยกเว้นที่ผู้ใช้เลือกตอนถาม 2026-11-12:
//   · ค่าฝังสมุด = statAtStar5 × ดาว / 5 × GC_EMBED_SCALE (0.25) · แพ็กเดิมฝังครบ 20 ใบได้ ATK +164% (สมุดมอนทั้งเล่ม ~ATK +11–14%)
//   · ค่าใส่อุปกรณ์ = ตามแพ็ก · ค่าที่เกมไม่มีตรง ๆ แปลงเป็นค่าที่ใกล้ที่สุด (gcFxKey) · บวกเพิ่มจากยันต์ (ไม่ใช่นับชิ้นที่ดีสุด)
//   · เก็บต่อตัวละคร (characters.card_gacha) · ช่องใส่การ์ดกาชาแยก 6 ตำแหน่งต่อตัวละคร (ไม่ใช้ช่องการ์ดมอนบนชิ้นอุปกรณ์)
//   · การ์ดเด่น: GC_FEATURED ด้านล่าง (เปลี่ยนรอบเมื่อผู้ใช้สั่ง)
// ไฟล์นี้ห้าม import ค่าจาก cardConfig.ts (cardConfig ดึงการ์ดกาชาจากที่นี่ไปต่อท้าย CARDS) · import type ได้
import RAW from "./data/cardGacha.json";
import type { CardDef, CardSlot, CardTier, Element } from "./cardConfig";
import { LOY_CARDS, loyCardBaseItem } from "./loyCards";

export const CARD_GACHA_ENABLED = true;

/** ระดับในแพ็ก (c r e l d) → ระดับการ์ดในเกม (CardTier ขึ้นต้นด้วย g) */
export type GcRank = "c" | "r" | "e" | "l" | "d";
export type GcTier = "gc" | "gr" | "ge" | "gl" | "gd";
export const GC_RANKS: readonly GcRank[] = ["c", "r", "e", "l", "d"];
export const GC_TIER_OF: Readonly<Record<GcRank, GcTier>> = { c: "gc", r: "gr", e: "ge", l: "gl", d: "gd" };
export const GC_RANK_OF: Readonly<Record<GcTier, GcRank>> = { gc: "c", gr: "r", ge: "e", gl: "l", gd: "d" };
export const isGcTier = (t: string): t is GcTier => t === "gc" || t === "gr" || t === "ge" || t === "gl" || t === "gd";
export const GC_RANK_NAME: Readonly<Record<GcRank, string>> = (RAW as { tiers: Record<GcRank, string> }).tiers;
/** สีที่คั่น/ป้ายตามระดับ (แพ็ก: ธรรมดา เงิน · หายาก น้ำเงิน · ล้ำค่า ม่วง · ตำนาน ส้ม · เทพ ทอง) */
export const GC_RANK_COLOR: Readonly<Record<GcRank, string>> = { c: "#9aa3ad", r: "#2f74d0", e: "#8a3fe0", l: "#e07a1f", d: "#d6a63a" };

// ---------- การ์ด ----------
interface RawCard { id: string; name: string; tier: GcRank; stars: number; slot: CardSlot; equipFx: string[] }
const RAW_CARDS = (RAW as { cards: RawCard[] }).cards;
/** รหัสไอเทมของการ์ดกาชา (ภาพ /sprites/cards/g-<id>.webp · ไอคอนกระเป๋า card-g-<id>-16/32/64.png) */
export const gcItemId = (id: string): string => `card_g_${id}`;
/** ชื่อหน้าในสมุด (แท็บสมุดการ์ด · 1 ระดับ = 1 หน้า) */
export const gcPageName = (r: GcRank): string => `กาชา ${GC_RANK_NAME[r]}`;
export const GACHA_CARDS: readonly CardDef[] = RAW_CARDS.map((c) => ({
  id: gcItemId(c.id), mob: "", slug: `g-${c.id}`, name: c.name, monster: c.name, map: gcPageName(c.tier), lv: null,
  tier: GC_TIER_OF[c.tier] as CardTier, element: null as Element | null, slot: c.slot, fx: [...c.equipFx], stars: c.stars,
}));
// ---------- การ์ดลอยกระทง (กิจกรรม 2026-11 · shared/loyCards.ts) ----------
// ใส่ช่องการ์ดกาชาของตัวละครได้เหมือนการ์ดกาชา (ระดับ 1..5 = gc..gd · การ์ดเทพนับรวมเพดาน GC_DEVA_LIMIT) แต่ไม่อยู่ใน GACHA_CARDS/CARDS:
// ไม่อยู่ในตู้สุ่ม/การ์ดเด่น/อัตรา/คลังกาชา 20 ใบ · ไม่อยู่ในสมุด (ไม่มีหน้า/ค่าฝัง/ย่อย/แลกผง) · ไม่ดรอปจากมอน · ได้จากกิจกรรมเท่านั้น (ใบผูกตัวละคร loyCardItem)
// ข้อความ st ในแพ็กแปลงเป็นบรรทัดที่ gcApplyFx รู้จัก (ความเร็วเดิน → SPD · SP สูงสุด → MP สูงสุด · DEF/MDEF → DEF · หลบ → หลบหลีก · ต้านธาตุน้ำ → ต้านน้ำ · ฟื้น HP/SP แยก 2 บรรทัด)
const LOY_TIER: Readonly<Record<number, GcTier>> = { 1: "gc", 2: "gr", 3: "ge", 4: "gl", 5: "gd" };
export const LOY_GC_FX: Readonly<Record<string, { slot: CardSlot; fx: readonly string[] }>> = {
  c01_kid: { slot: "helm", fx: ["EXP +3%"] },
  c02_vendor: { slot: "acc", fx: ["เบี้ยที่ได้ +5%"] },
  c03_boatman: { slot: "shoes", fx: ["SPD +3%"] },
  c04_ranat: { slot: "cloak", fx: ["ฟื้น SP +5%"] },
  c05_lantern_girl: { slot: "weapon", fx: ["ดรอป +2%"] },
  c06_grandma_leaf: { slot: "armor", fx: ["HP สูงสุด +3%"] },
  c07_dancer: { slot: "shoes", fx: ["ATK/MATK +4%", "หลบหลีก +3%"] },
  c08_fish: { slot: "acc", fx: ["เบี้ยที่ได้ +8%", "ดรอป +3%"] },
  c09_turtle: { slot: "armor", fx: ["DEF +6%", "HP สูงสุด +4%"] },
  c10_firefly: { slot: "helm", fx: ["MP สูงสุด +6%", "ลดคูลดาวน์ 2%"] },
  c11_lantern_maker: { slot: "weapon", fx: ["ATK/MATK +3%", "คริ +3%"] },
  c12_giantess: { slot: "cloak", fx: ["ATK/MATK +7%", "HP สูงสุด +5%"] },
  c13_bua_thip: { slot: "helm", fx: ["EXP +8%", "ฟื้น HP +10%", "ฟื้น SP +10%"] },
  c14_kinnari: { slot: "shoes", fx: ["ATK/MATK +6%", "ความเร็วตี +5%"] },
  c15_phra_ruang: { slot: "weapon", fx: ["ATK +8%", "ดาเมจกับบอส +5%"] },
  c16_noppamas: { slot: "helm", fx: ["ATK/MATK +11%", "ลดคูลดาวน์ 4%", "HP สูงสุด +5%"] },
  c17_naga: { slot: "armor", fx: ["ATK/MATK +10%", "ต้านน้ำ +15%", "ดาเมจกับบอส +8%"] },
  c18_hamsa: { slot: "cloak", fx: ["ATK/MATK +10%", "คริ +6%", "SPD +5%"] },
  c19_khongkha: { slot: "acc", fx: ["ATK/MATK +15%", "HP สูงสุด +10%", "ฮีลที่ได้รับ +10%"] },
  c20_moon_god: { slot: "weapon", fx: ["ATK/MATK +16%", "คริ +7%", "ดาเมจกับบอส +12%"] },
};
/** หน้า/กลุ่มของการ์ดลอยกระทง (CardDef.map · ไม่ใช่หน้าสมุด) */
export const LOY_GC_MAP = "ลอยกระทง";
export const LOY_GC_CARDS: readonly CardDef[] = LOY_CARDS.flatMap((c) => {
  const q = LOY_GC_FX[c.id];
  return q ? [{ id: loyCardBaseItem(c.id), mob: "", slug: `g-loy-${c.id}`, name: c.name, monster: c.name, map: LOY_GC_MAP, lv: null, tier: LOY_TIER[c.t] as CardTier, element: null as Element | null, slot: q.slot, fx: [...q.fx], stars: c.t }] : [];
});
const LOY_IDS = new Set(LOY_GC_CARDS.map((c) => c.id));
/** การ์ดลอยกระทงไหม (รับใบผูก _cb ด้วย) */
export const isLoyGcCard = (id: unknown): boolean => typeof id === "string" && LOY_IDS.has(id.endsWith("_cb") ? id.slice(0, -3) : id);

const GC_BY_ID = new Map([...GACHA_CARDS, ...LOY_GC_CARDS].map((c) => [c.id, c]));
/** ข้อมูลการ์ดกาชาจากรหัส (รับใบผูกตัวละคร <รหัส>_cb ด้วย · ช่องการ์ดเก็บรหัสไอเทมจริงที่ใส่ ถอดแล้วคืนแบบเดิม) · รวมการ์ดลอยกระทง (ใส่ช่องได้) */
export const gcCard = (id: unknown): CardDef | undefined => (typeof id === "string" ? GC_BY_ID.get(id.endsWith("_cb") ? id.slice(0, -3) : id) : undefined);
export const isGachaCard = (id: unknown): boolean => !!gcCard(id);
export const gcRankOf = (c: CardDef): GcRank => GC_RANK_OF[c.tier as GcTier];
/** การ์ดในระดับนี้ (ลำดับตามแพ็ก) */
export const gcCardsOf = (r: GcRank): CardDef[] => GACHA_CARDS.filter((c) => c.tier === GC_TIER_OF[r]);

// ---------- ตู้ ----------
export type GcBanner = "coin" | "gold";
export const GC_BANNERS: readonly GcBanner[] = ["coin", "gold"];
export interface GcBannerDef {
  name: string; currency: "bia" | "gold"; cost1: number; cost10: number; dailyCap: number | null;
  rates: Record<GcRank, number>; guarantee10: GcRank; pityLegendPlus: number; pityDeva: number; featured: string;
}
const RAW_B = (RAW as unknown as { banners: Record<GcBanner, Omit<GcBannerDef, "featured"> & { featured: string }> }).banners;
/** การ์ดเด่นของรอบนี้ (รหัสในแพ็ก เช่น "indra") · เปลี่ยนรอบ = แก้ค่านี้ (ผู้ใช้สั่ง) · ตัวนับการันตีไม่รีเซ็ต */
export const GC_FEATURED: Readonly<Record<GcBanner, string>> = { coin: RAW_B.coin.featured, gold: RAW_B.gold.featured };
export const GC_BANNER: Readonly<Record<GcBanner, GcBannerDef>> = {
  coin: { ...RAW_B.coin, featured: gcItemId(GC_FEATURED.coin) },
  gold: { ...RAW_B.gold, featured: gcItemId(GC_FEATURED.gold) },
};
export const gcCost = (b: GcBanner, n: 1 | 10): number => (n === 10 ? GC_BANNER[b].cost10 : GC_BANNER[b].cost1);
export const GC_RANK_ORDER: Readonly<Record<GcRank, number>> = { c: 0, r: 1, e: 2, l: 3, d: 4 };
/** ข้อความ "รวมการันตีแล้ว โอกาสเฉลี่ยจริง" (ค่าจากแพ็ก) */
export const GC_EFFECTIVE: Readonly<Record<GcBanner, { l: string; d: string }>> = (RAW as unknown as { effectiveRateInfo: Record<GcBanner, { l: string; d: string }> }).effectiveRateInfo;
/** ประวัติต่อตู้เก็บกี่รายการล่าสุด */
export const GC_HIST_MAX = 50;

// ---------- ฝังสมุด ----------
/** ตัวคูณค่าฝังสมุด (ผู้ใช้เลือก "คูณ 0.25" 2026-11-12) */
export const GC_EMBED_SCALE = 0.25;
type EmbedKey = "ATK%" | "CRIT%" | "HP%" | "BossDmg%";
const RAW_E = (RAW as unknown as { bookEmbed: { needPerStar: number[]; statAtStar5: Record<GcRank, Partial<Record<EmbedKey, number>>>; bookExpPerCard: Record<GcRank, number>; pageBonus: { titles: Record<GcRank, string> } } }).bookEmbed;
export const GC_NEED_PER_STAR: readonly number[] = RAW_E.needPerStar;
export const GC_BOOK_EXP: Readonly<Record<GcRank, number>> = RAW_E.bookExpPerCard;
export const GC_PAGE_TITLE: Readonly<Record<GcRank, string>> = RAW_E.pageBonus.titles;
export interface GcEmbedStat { atkPct: number; critPct: number; hpPct: number; bossPct: number }
const r2 = (n: number) => Math.round(n * 100) / 100;
/** ค่าฝังสมุดของการ์ดระดับ r ที่ดาว star (ค่ารวม) */
export function gcEmbedStat(r: GcRank, star: number): GcEmbedStat {
  const s = RAW_E.statAtStar5[r] ?? {}, k = Math.max(0, Math.min(5, star)) / 5 * GC_EMBED_SCALE;
  return { atkPct: r2((s["ATK%"] ?? 0) * k), critPct: r2((s["CRIT%"] ?? 0) * k), hpPct: r2((s["HP%"] ?? 0) * k), bossPct: r2((s["BossDmg%"] ?? 0) * k) };
}
export const GC_DUST_PER_CARD: Readonly<Record<GcRank, number>> = (RAW as unknown as { dustPerCard: Record<GcRank, number> }).dustPerCard;
export const GC_DUST_BUY: Readonly<Record<GcRank, number>> = (RAW as unknown as { dustBuyCard: Record<GcRank, number> }).dustBuyCard;

// ---------- ใส่อุปกรณ์ (ช่องการ์ดกาชาของตัวละคร) ----------
const RAW_Q = (RAW as unknown as { equip: { slots: CardSlot[]; devaLimitPerChar: number; unequipCostBia: number } }).equip;
export const GC_EQUIP_SLOTS: readonly CardSlot[] = RAW_Q.slots;
export const GC_DEVA_LIMIT = RAW_Q.devaLimitPerChar;
export const GC_UNEQUIP_BIA = RAW_Q.unequipCostBia;
export const GC_SLOT_NAME: Readonly<Record<CardSlot, string>> = { weapon: "อาวุธ", armor: "เสื้อ", helm: "หมวก", shoes: "รองเท้า", acc: "ของประดับ", cloak: "ผ้าคลุม" };

/** ผลของการ์ดที่ใส่ (รวมทุกช่อง) · % ทั้งหมด */
export interface GcFx {
  atkPct: number; matkPct: number; critPct: number; hpPct: number; spPct: number; defPct: number; fleePct: number;
  bossPct: number; skillPct: number; reduce: number; reflect: number; leech: number; cdr: number; spCost: number; critDmg: number;
  expPct: number; moneyPct: number; dropPct: number; healRecv: number; healGiven: number; regenPct: number; movePct: number;
  spRegenPct: number; aspdPct: number;   // การ์ดลอยกระทง: ฟื้น SP % (คูณโบนัสฟื้น SP แบบ regenPct) · ความเร็วตี % (แบบยันต์ลม)
  elemRes: Partial<Record<Element, number>>;
}
export const emptyGcFx = (): GcFx => ({ atkPct: 0, matkPct: 0, critPct: 0, hpPct: 0, spPct: 0, defPct: 0, fleePct: 0, bossPct: 0, skillPct: 0, reduce: 0, reflect: 0, leech: 0, cdr: 0, spCost: 0, critDmg: 0, expPct: 0, moneyPct: 0, dropPct: 0, healRecv: 0, healGiven: 0, regenPct: 0, movePct: 0, spRegenPct: 0, aspdPct: 0, elemRes: {} });
const ALL_EL: readonly Element[] = ["fire", "water", "wind", "earth", "light", "dark"];
const EL_TH: Readonly<Record<string, Element>> = { ไฟ: "fire", น้ำ: "water", ลม: "wind", ดิน: "earth", แสง: "light", มืด: "dark" };
type NumKey = Exclude<keyof GcFx, "elemRes">;
/** ข้อความเอฟเฟกต์ 1 บรรทัด → ช่องในเกม (ลำดับสำคัญ: คำยาวก่อนคำสั้น) · แปลงตามที่ผู้ใช้อนุมัติ 2026-11-12 */
const FX_RULES: readonly [RegExp, NumKey[]][] = [
  [/^ATK\/MATK/, ["atkPct", "matkPct"]], [/^MATK/, ["matkPct"]], [/^ATK/, ["atkPct"]],
  [/^คริเวท/, ["critPct"]], [/^ดาเมจคริ/, ["critDmg"]], [/^คริ/, ["critPct"]],
  [/^HP สูงสุด/, ["hpPct"]], [/^MP สูงสุด/, ["spPct"]], [/^DEF/, ["defPct"]], [/^หลบหลีก/, ["fleePct"]],
  [/^ดาเมจกับบอส/, ["bossPct"]], [/^ดาเมจสกิล/, ["skillPct"]], [/^ลดดาเมจ/, ["reduce"]], [/^สะท้อนดาเมจ/, ["reflect"]],
  [/^ดูดเลือด/, ["leech"]], [/^ลดคูลดาวน์/, ["cdr"]], [/^ใช้ MP/, ["spCost"]],
  [/^EXP/, ["expPct"]], [/^เบี้ยที่ได้/, ["moneyPct"]], [/^ดรอป/, ["dropPct"]],
  [/^ฮีลที่ได้รับ/, ["healRecv"]], [/^ฮีล/, ["healGiven"]], [/^ฟื้น HP เมื่อตี/, ["leech"]], [/^ฟื้น HP/, ["regenPct"]], [/^SPD/, ["movePct"]],   // "ฟื้น HP เมื่อตี" (การ์ดชาละวัน) = ดูดเลือด % ของดาเมจที่ทำ (เจ้าของเกมกำหนด 2026-12-03)
  [/^ฟื้น SP/, ["spRegenPct"]], [/^ความเร็วตี/, ["aspdPct"]],   // การ์ดลอยกระทง
];
/** ใส่ผลของบรรทัดลง fx · คืน false = ไม่รู้จัก (tools/test_card_gacha.ts ตรวจว่าทุกบรรทัดรู้จัก) */
export function gcApplyFx(fx: GcFx, line: string): boolean {
  const num = Number((/([\d.]+)/.exec(line) ?? [])[1] ?? NaN);
  if (!Number.isFinite(num)) return false;
  const er = /^ต้าน(ทุกธาตุ|ไฟ|น้ำ|ลม|ดิน|แสง|มืด)/.exec(line);
  if (er) { for (const e of er[1] === "ทุกธาตุ" ? ALL_EL : [EL_TH[er[1]]]) fx.elemRes[e] = (fx.elemRes[e] ?? 0) + num; return true; }
  for (const [re, keys] of FX_RULES) if (re.test(line)) { for (const k of keys) fx[k] += num; return true; }
  return false;
}
/** ผลรวมของการ์ดที่ใส่อยู่ (ช่อง → รหัสการ์ด) */
export function gcFxOf(eq: Partial<Record<CardSlot, string>>): GcFx {
  const fx = emptyGcFx();
  for (const id of Object.values(eq)) { const c = gcCard(id); if (c) for (const l of c.fx) gcApplyFx(fx, l); }
  return fx;
}
