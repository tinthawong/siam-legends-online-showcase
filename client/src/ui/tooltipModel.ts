// โมเดลทูลทิปไอเทม (ฟังก์ชันล้วน ไม่แตะ DOM) · ใช้ข้อมูลจริงของเกมเท่านั้น: ITEMS / EQUIP / EQUIP_BASE / ตารางตีบวก
// ฟิลด์ที่เกมยังไม่มีข้อมูล (ออฟชั่นพิเศษ, rarity, ราคาขาย, สายอาชีพของไอเทมที่เล่นได้จริง) เป็น null = UI ซ่อน
// เมื่อมีข้อมูลจริง ให้เติมที่ itemExtras() ที่เดียว — ไม่ต้องแก้ UI
import { plukableItem } from "../../../shared/plukConfig";
import { PUROI_AMULET_BY_ITEM, PUROI_MAIN_FIELD, puroiMainOf, puroiRowCap } from "../../../shared/puroiAmulets";
import { CHALAWAN_BY_ITEM, CHALAWAN_SET_LINES, CHALAWAN_SET_NAME, chalawanDefOf, chalawanRowCap, chalawanSetCount } from "../../../shared/chalawanGear";
import { isRedBound, sellable } from "../../../shared/marketConfig";
import { EQUIP, SLOTS, offKindOf, rollTierOf, slotsFor, type SlotKey } from "../../../shared/equipment";
import { OFF_NO_CATALOG, lineCapOf, lineTier, offTierFrom } from "../../../shared/offCap";
import { YAN_BY_ID, YAN_CAT, YAN_TIER, yanQuality, yanQualityName, yanText, type YanTier } from "../../../shared/yantraConfig";
import { CLASS_IDS, WEAPON_CLASS_OF, type ClassId } from "../../../shared/classConfig";
import { CLASS_NAME as CLASS_TITLE } from "../../../shared/classNames";
import { EQUIP_BASE, type BaseClass } from "../../../shared/equipmentBase";
import { EQUIP_WEARABLE_ENABLED } from "../../../shared/equipmentConfig";
import { WBW_TIER_LABEL, isWbw } from "../../../shared/worldBossWeapons";
import { BOSS_DROP_DEFS, BOSS_DROP_TIER_LABEL } from "../../../shared/bossDropItems";
import { ENHANCE_MAX, ENHANCE_TOP, enhanceHpPct, enhanceTableOf, enhancedStat, tierOf } from "../../../shared/enhanceConfig";
import { ELEMENT_NAME } from "../../../shared/elementScroll";
import type { Element } from "../../../shared/elementConfig";
import { ITEMS } from "../../../shared/items";
import { CARD_SLOT_NAME, ELEMENT_NAME as CARD_ELEMENT_NAME, cardDefOf, isBoundCard } from "../../../shared/cardConfig";
import { isLoyGcCard } from "../../../shared/cardGachaConfig";
import { LOY_CARD_TIER_NAME } from "../../../shared/loyCards";
import type { ItemRef } from "../../../shared/protocol";
import { QUALITY_GLOW, QUALITY_NAMES, rollStatMul, scaleStat, type GearRoll } from "../../../shared/gearRoll";
import { GEAR_SET_ENABLED } from "../../../shared/gearSetConfig";
import { rollLineText, setBonusText } from "../../../shared/gearText";
import { SET_OF, SET_SLOTS, SET_PIECES_B2, SET_PIECES_B4, tierNumber, setTierNumber } from "../../../shared/gearSets";
import { TPLUS_BY_ITEM, TPLUS_DATA, TPLUS_ENH_MAX, TPLUS_POWER_BOOST, TPLUS_SET_NAME, parseTplus, tplusBonusPct, tplusHpPct, tplusMainStat, tplusRowCap, tplusTier } from "../../../shared/tplus";   // ของ T+ (ยักษ์ช่างทอง)
import { tplusBound } from "../../../shared/tplusSmith";

/** ระดับความหายากของออฟชั่น: b ฟ้า / p ม่วง / o ส้ม / r แดง (เรียงจากต่ำไปสูง) */
export type Rarity = "g" | "b" | "p" | "o" | "r";
export const RARITY_ORDER: readonly Rarity[] = ["g", "b", "p", "o", "r"];

/** ข้อมูลเสริมที่เกมยังไม่มี · ทุกค่า null = ซ่อน */
export interface ItemExtras {
  options: { text: string; rarity: Rarity }[] | null;
  /** ราคาขาย (เบี้ย) */
  sellPrice: number | null;
}
/** จุดเดียวที่ต้องแก้เมื่อเกมมีออฟชั่น/ราคาขายจริง (ตอนนี้ไม่มีทั้งข้อมูลและระบบขาย → null ทั้งหมด) */
/** ระดับความหายากของออฟชั่นตามคุณภาพของชิ้น (0 ธรรมดา/1 ดี → ฟ้า · 2 ดีเยี่ยม → ม่วง · 3 ยอด → ส้ม) */
const RARITY_OF_Q: Rarity[] = ["b", "b", "p", "o", "g", "r"];   // ดัชนี q: 0 ธรรมดา · 1 ฟ้า · 2 ม่วง · 3 ส้ม · 4 เขียว
// ออฟชั่นพิเศษ = บรรทัดโบนัสสุ่มของชิ้น (ค่าสุ่มตอนได้ของ · มีเมื่อเปิดเซ็ตอุปกรณ์) · ไม่มี = ซ่อน
export const itemExtras = (_item: string, ref?: ItemRef | null): ItemExtras => ({
  options: ref?.roll?.x.length ? ref.roll.x.map((l) => ({ text: rollLineText(l), rarity: RARITY_OF_Q[ref.roll!.q] ?? "b" })) : null,
  sellPrice: null,
});

export interface TipContext {
  /** เลเวลผู้เล่น */
  level: number;
  /** ของที่สวมอยู่: ช่อง → ชนิดไอเทม (PlayerStats.equip) */
  equip: Partial<Record<SlotKey, string>>;
  /** ช่อง → ชิ้น+ระดับตีบวก (PlayerStats.equipInst) ไม่มี = ถือว่า +0 */
  equipInst?: Partial<Record<SlotKey, ItemRef>>;
  /** อาชีพผู้เล่น (ป้ายทองในแถวอาชีพ) · ไม่มี = ไม่ไฮไลต์ */
  cls?: ClassId | null;
}
export interface TipInput {
  item: string;
  ref?: ItemRef | null;
  ctx: TipContext;
  /** ข้อความท้ายกล่องด้านซ้าย (ผู้เรียกบอกตามบริบท เช่น "คลิกเพื่อดูรายละเอียด / สวมใส่") */
  hint?: string;
  extras?: ItemExtras;
  /** แสดงการ์ดเซ็ตหรือไม่ (ไม่ส่ง = ตามสวิตช์ GEAR_SET_ENABLED) */
  sets?: boolean;
}

/** การ์ดเซ็ตอุปกรณ์: ชื่อเซ็ต · จำนวนชิ้นขั้นเดียวกันที่สวมอยู่ · โบนัส 2/4 ชิ้น (on = เปิดอยู่) */
export interface SetCard { name: string; count: number; total: number; lines: { need: number; text: string; on: boolean }[] }
export interface QualityTag { q: number; name: string; color: string | null; mult: number; /** ขั้นปลุกเสก 0–5 (shared/plukConfig.ts) */ pk?: number }
export interface StatRow { label: string; value: string; base: string; bonus: number }
export interface ClassChip { key: BaseClass; label: string; state: "ok" | "dim" }
export interface TooltipModel {
  /** "+N ชื่อ" (N>0 เท่านั้น และเฉพาะตีบวกได้) */
  name: string;
  rarity: Rarity | null;
  tier: string;
  /** ของดันเจี้ยน (พระเครื่อง/ชุดเกล็ดเพชร): ป้าย EXCLUSIVE แทนป้าย T · ค่า = สีป้าย (green/blue/purple/orange/red/crimson) */
  excl?: string;
  /** ชื่อช่อง เช่น อาวุธ / ชุด / เครื่องประดับ */
  kindText: string;
  icon: { item: string };
  /** เพชร 10 เม็ด (true = เปิด) · null = ตีบวกไม่ได้ (ซ่อนเพชร) */
  pips: boolean[] | null;
  /** ค่าหลัก (ตัวใหญ่) · null = ไม่มีค่าสถานะ */
  main: (StatRow & { hasBonus: boolean }) | null;
  rest: { label: string; value: string }[];
  reqLevel: number | null;
  reqOk: boolean;
  /** แถบเตือนแดงใต้หัว (เช่น เลเวลไม่ถึง) · null = ไม่มี */
  warn: string | null;
  element: { key: Element; name: string } | null;
  /** คุณภาพจากค่าสุ่ม (null = ไม่มีค่าสุ่ม/ชิ้นเก่า) */
  quality: QualityTag | null;
  /** ชื่อกำกับ "เจ้าของแรก" = ผู้เล่นที่ได้ชิ้นนี้มาครั้งแรก (server ตั้งตอนได้ของ · ชิ้นเก่าที่ยังไม่มีข้อมูล = null) */
  origin: string | null;
  /** เซ็ตอุปกรณ์ (null = ปิดสวิตช์ / ชิ้นนี้ไม่เข้าเซ็ต) */
  set: SetCard | null;
  classes: ClassChip[] | null;
  slotText: string;
  enhText: string;
  options: { text: string; rarity: Rarity }[] | null;
  compare: { text: string; up: boolean | null } | null;
  /** เทียบทุกค่ากับของที่สวมอยู่ในช่องเดียวกัน (null = ไม่มีให้เทียบ/ชิ้นเดียวกัน) */
  compareRows: CompareResult | null;
  hint: string;
  sellPrice: number | null;
  /** แทนแถวข้อมูล "ช่องสวม/ตีบวก" (การ์ด) */
  info?: [string, string][];
  // ---------- ทูลทิปแบบใหม่ (แพ็ก blacksmith_pack 2 · 2026-11-09) ----------
  /** สีคุณภาพของชิ้น (กรอบไอคอน/ชื่อ/แสงรอบทูลทิป) */
  qKey?: QKey;
  /** เลขขั้น 1–10 (ป้าย T) · null = ป้ายข้อความ (บอสโลก ฯลฯ) */
  tierNum?: number | null;
  /** ระดับตีบวก/ระดับสูงสุด (เพชร 20 เม็ด) · null = ตีบวกไม่ได้ */
  enh?: { lv: number; max: number } | null;
  /** ขั้นปลุกเสก (อาวุธ/ชุด/หมวก/ผ้าคลุม/รองเท้า/เครื่องประดับ) · null = ปลุกเสกไม่ได้ */
  pk?: number | null;
  /** ออฟชั่นพิเศษแบบแยกค่า: ระดับ 0 ธรรมดา … 3 สูงสุด เทียบค่าตัน */
  optRows?: { name: string; val: string; cap: string; tier: number }[] | null;
  /** ช่องการ์ด 1 ช่อง: null = ไม่มีช่อง · empty = ว่าง */
  cardSlot?: { empty: true } | { empty: false; item: string; name: string; fx: string } | null;
  /** ชิ้นนี้คือชิ้นที่สวมอยู่ */
  equipped?: boolean;
  /** ผูกตัวละคร (ซื้อขายไม่ได้) */
  bound?: boolean;
  /** แถวอาชีพ: me = อาชีพเรา (ป้ายทอง) · ok = ใส่ได้ · no = ใส่ไม่ได้ (ขีดฆ่า) */
  clsRow?: { label: string; state: "me" | "ok" | "no" }[] | null;
  /** ยันต์ที่ลงไว้ (อาวุธ · shared/yantraConfig.ts) */
  yan?: { id: string; name: string; t: YanTier; tierName: string; color: string; cat: string; text: string; tpl: string; v: number; a: number; b: number; f: number; qName: string } | null;
  /** ของ T+ (ยักษ์ช่างทอง): ป้ายเทียร์ใหญ่ใต้ชื่อ · บรรทัดโบนัสตีบวกพร้อมค่าถัดไป · จุติที่ต้องการ */
  tplus?: { tier: number; color: string; bonusPct: number; next: string; rb: number } | null;
}
export type QKey = "wht" | "grn" | "blu" | "pur" | "org" | "red";
/** ดัชนีคุณภาพ (q ใน roll) → สี: 0 ธรรมดา · 1 ดี(ฟ้า) · 2 ดีเยี่ยม(ม่วง) · 3 ยอด(ส้ม) · 4 เขียว · 5 แดง */
const QKEY_OF_Q: QKey[] = ["wht", "blu", "pur", "org", "grn", "red"];
const QKEY_OF_RARITY: Record<Rarity, QKey> = { g: "grn", b: "blu", p: "pur", o: "org", r: "red" };

/** แถวเทียบค่า: now = ชิ้นที่กำลังจะใส่ · old = ชิ้นที่สวมอยู่ (0 = ไม่มีค่านี้) */
export interface CompareRow { label: string; unit: string; now: number; old: number }
export interface CompareResult { rows: CompareRow[]; oldName: string | null }
const EXTRA_LABEL: Record<string, [string, string]> = { str: ["STR", ""], agi: ["AGI", ""], vit: ["VIT", ""], int: ["INT", ""], dex: ["DEX", ""], luk: ["LUK", ""], hit: ["HIT", ""], flee: ["FLEE", ""], crit: ["CRIT", "%"], atkPct: ["ATK/MATK", "%"], defPct: ["DEF", "%"], hpPct: ["MAX HP", "%"], spPct: ["MAX SP", "%"] };

/** ค่าทุกอย่างของชิ้นนี้สำหรับเทียบ: ค่าหลัก(ตีบวก/คุณภาพแล้ว) + โบนัสค่าพลังของชิ้น + บรรทัดพิเศษจากค่าสุ่ม · key → ป้าย/หน่วย/ค่า */
function gearValues(item: string, ref?: ItemRef | null): Map<string, { label: string; unit: string; value: number }> {
  const out = new Map<string, { label: string; unit: string; value: number }>();
  const eq = EQUIP[item]; if (!eq) return out;
  const canEnh = enhanceTableOf(eq.slot) !== null, lv = canEnh ? Math.max(0, Math.min(ENHANCE_MAX, Math.floor(ref?.enhance ?? 0))) : 0;
  const roll = ref?.roll ?? null;
  for (const r of statValues(item, lv, roll)) out.set(r.key, { label: r.label.replace(/ [฀-๿(].*$/, ""), unit: r.unit, value: r.value });
  const add = (key: string, label: string, unit: string, v: number) => { const o = out.get(key); if (o) o.value += v; else out.set(key, { label, unit, value: v }); };
  const acc = accEnh(enhanceTableOf(eq.slot), lv);
  for (const [k, v] of Object.entries(eq.bonus)) if (v) add(`x_${k}`, k.toUpperCase(), "", acc(v));
  if (roll) for (const l of roll.x) { const [lab, unit] = EXTRA_LABEL[l.k] ?? [String(l.k).toUpperCase(), ""]; add(`x_${l.k}`, lab, unit, l.v); }
  return out;
}

/** เทียบอุปกรณ์ที่กำลังจะใส่กับของที่สวมอยู่ในช่องเดียวกัน (เครื่องประดับ: ช่องแรกที่มีของ · ช่องว่าง = เทียบกับ 0) · ชิ้นเดียวกับที่สวมอยู่ = null */
export function compareRows(inp: { item: string; ref?: ItemRef | null; ctx: TipContext }): CompareResult | null {
  const eq = EQUIP[inp.item]; if (!eq) return null;
  const slotKeys = slotsFor(inp.item);
  const wornKey = slotKeys.find((k) => inp.ctx.equip[k]);
  const wornItem = wornKey ? inp.ctx.equip[wornKey]! : null;
  const wornRef = wornKey ? inp.ctx.equipInst?.[wornKey] ?? null : null;
  if (wornRef && inp.ref && wornRef.id === inp.ref.id) return null;
  const a = gearValues(inp.item, inp.ref), b = wornItem ? gearValues(wornItem, wornRef) : new Map<string, { label: string; unit: string; value: number }>();
  const rows: CompareRow[] = [];
  for (const k of new Set([...a.keys(), ...b.keys()])) {
    const x = a.get(k), y = b.get(k), m = x ?? y!;
    const now = x?.value ?? 0, old = y?.value ?? 0;
    if (now === 0 && old === 0) continue;
    rows.push({ label: m.label, unit: m.unit, now, old });
  }
  if (!rows.length) return null;
  const nm = wornItem ? `${wornRef && wornRef.enhance > 0 && enhanceTableOf(EQUIP[wornItem]?.slot ?? "") !== null ? `+${wornRef.enhance} ` : ""}${ITEMS[wornItem]?.name ?? wornItem}` : null;
  return { rows, oldName: nm };
}

export const CLASS_NAME: Record<string, string> = { muay: "มวยไทย", gun: "แม่นปืน", mage: "นักบุญ", twinblade: "ดาบคู่" };
const CLASS_KEYS = ["muay", "gun", "mage", "twinblade"] as const;
/** แถวอาชีพของอุปกรณ์: ชิ้นที่ระบุอาชีพ (cls) → อาชีพที่ใส่ได้ (หมอผีใช้ของฤๅษี) · all/ไม่ระบุ = ทุกอาชีพ */
function classRow(item: string, me: ClassId | null | undefined): TooltipModel["clsRow"] {
  const c = EQUIP[item]?.cls;
  if (!c) return null;
  const can = (k: ClassId) => c === "all" || c === k || WEAPON_CLASS_OF[k] === c;
  return CLASS_IDS.map((k) => ({ label: CLASS_TITLE[k], state: can(k) ? (k === me ? "me" : "ok") : "no" }));
}
/** ออฟชั่นพิเศษแยกค่า + ระดับเทียบค่าตัน (สูตรเดียวกับรีออฟ shared/offCap.ts) */
function optionRows(item: string, roll: GearRoll | null): TooltipModel["optRows"] {
  if (!roll?.x.length) return null;
  const eq = EQUIP[item], kind = offKindOf(item), boss = BOSS_DROP_DEFS.some((d) => d.item === item);
  const tier = offTierFrom(eq?.rollTier != null || /^T\d+$/.test(eq?.tier ?? "") ? rollTierOf(item) : null, OFF_NO_CATALOG.has(item) ? undefined : eq?.level);   // เหมือน rerollConfig.offTierOf (ชิ้นที่ไม่อยู่ใน CATALOG = เลเวล 100)
  const cg = CHALAWAN_BY_ITEM.get(item);   // ชุดเกล็ดเพชร: เพดานออปของชุด (เดียวกับหน้าต่างแลก)
  const pa = PUROI_AMULET_BY_ITEM.get(item);   // พระเครื่อง: เพดานแถว = rowMax ของพระ (เดียวกับหน้ารีออฟ rerollConfig.lineCap) · เดิมใช้เพดานเครื่องประดับทั่วไป → ทูลทิปโชว์ "/ 17" แต่หน้ารีออฟโชว์ "/ 15" (ผู้เล่นแจ้ง 2026-11-21)
  return roll.x.map((l) => {
    const [lab, unit] = EXTRA_LABEL[l.k] ?? [String(l.k).toUpperCase(), ""];
    const tp = parseTplus(item);
    const cap = tp ? tplusRowCap(tp.tier, l.k) : cg ? chalawanRowCap(cg.color, l.k) : (pa && puroiRowCap(pa, l.k)) || lineCapOf(l.k, kind, tier, roll.q, boss);   // T+: เพดานต่อแถวตามเทียร์ (shared/tplus.ts) · พระชนิดแถวนอกกติกา (ของเก่า) = เพดานทั่วไป
    return { name: lab, val: `+${l.v}${unit}`, cap: `${cap}${unit}`, tier: lineTier(l.v, cap) };
  });
}
const SLOT_NAME = Object.fromEntries(SLOTS.map((s) => [s.key, s.name])) as Record<string, string>;

/** เครื่องประดับตีบวก +5% ต่อระดับกับทุกค่าของชิ้น รวมโบนัสค่าพลัง (gearOf ฝั่ง server) · ช่องอื่น/+0 = ค่าเดิม */
const accEnh = (table: ReturnType<typeof enhanceTableOf>, level: number) => (v: number): number => (table === "accessory" && level > 0 ? enhancedStat(v, table, level) : v);

/** ค่าสถานะหลักของช่อง: ตีบวกกระทบเฉพาะ ATK ของอาวุธ และ DEF/MDEF ของเกราะ (เหมือน gearOf) */
function statValues(item: string, level: number, roll?: GearRoll | null) {
  const e0 = EQUIP[item];
  // ค่าสุ่ม: ตัวคูณคูณค่าหลักก่อนตีบวก (เหมือน gearOf)
  const sc = (v: number | undefined): number => (roll && v ? scaleStat(v, rollStatMul(roll)) : v ?? 0);   // คุณภาพ × ปลุกเสก
  const cg = CHALAWAN_BY_ITEM.get(item);   // ชุดเกล็ดเพชร: DEF ของชิ้น = ค่าที่สุ่มได้ (roll.pa.mv) เหมือน gearOf · เดิมโชว์ค่าสูงสุดของช่วง
  const e = e0 && roll ? { ...e0, atk: sc(e0.atk), def: cg && roll.pa ? chalawanDefOf(cg, roll) : sc(e0.def), mdef: sc(e0.mdef), matk: sc(e0.matk), maxHp: sc(e0.maxHp), maxSp: sc(e0.maxSp), flee: sc(e0.flee) } : e0;
  const am = PUROI_AMULET_BY_ITEM.get(item), af = am ? PUROI_MAIN_FIELD[am.main[0]] : undefined;   // พระเครื่อง: ค่าหลัก = ค่าที่สุ่มได้ (roll.pa.mv) เหมือน gearOf · เดิมโชว์ค่าสูงสุด × ตัวคูณคุณภาพ
  if (e && am && af && roll?.pa) (e as unknown as Record<string, number>)[af] = puroiMainOf(am, roll);
  if (!e) return [] as { key: string; label: string; unit: string; base: number; value: number }[];
  if (TPLUS_BY_ITEM.has(item)) {   // T+: ตีบวกคูณค่าทั้งชิ้น (1 + โบนัสสะสม%) เหมือน gearOf · ค่าหลักของช่องขึ้นก่อน
    const f = 1 + tplusBonusPct(level) / 100, mk = tplusMainStat(item, 0)?.key, ev = e as unknown as Record<string, number | undefined>;
    const cols: [string, string][] = [["atk", "ATK พลังโจมตี"], ["matk", "MATK พลังเวท"], ["def", "DEF ป้องกัน"], ["mdef", "MDEF ป้องกันเวท"], ["flee", "FLEE หลบหลีก"]];
    const rs = cols.sort((a, b) => (a[0] === mk ? -1 : b[0] === mk ? 1 : 0)).map(([key, label]) => ({ key, label, unit: "", base: ev[key] ?? 0, value: Math.round((ev[key] ?? 0) * f) })).filter((r) => r.base > 0);
    const hp = tplusHpPct(TPLUS_BY_ITEM.get(item)!.slot, level);   // ชิ้นที่ไม่ใช่อาวุธ: MAX HP % ตามระดับ (เหมือนเกราะเดิม · gearOf)
    if (hp > 0) rs.push({ key: "enhHp", label: "MAX HP (จากตีบวก)", unit: "%", base: 0, value: hp });
    return rs;
  }
  const table = enhanceTableOf(e.slot);
  const acc = accEnh(table, level);   // เครื่องประดับตีบวก: ทุกค่าของชิ้น +5% ต่อระดับ (เหมือน gearOf)
  const rows = [
    { key: "atk", label: "ATK พลังโจมตี", unit: "", base: e.atk, value: table === "weapon" ? enhancedStat(e.atk, table, level) : acc(e.atk) },
    { key: "defPct", label: "DEF ป้องกัน", unit: "%", base: e.defPct, value: table === "armor" ? enhancedStat(e.defPct, table, level) : acc(e.defPct) },
    { key: "mdefPct", label: "MDEF ป้องกันเวท", unit: "%", base: e.mdefPct, value: table === "armor" ? enhancedStat(e.mdefPct, table, level) : acc(e.mdefPct) },
    // ชุดอุปกรณ์ฐาน (สวิตช์เปิดเท่านั้น): ค่าดิบ ไม่ใช่ % (หน้าค่าพลังรวมทุกชิ้นแล้วแปลงเป็น %)
    { key: "def", label: "DEF ป้องกัน", unit: "", base: e.def ?? 0, value: table === "armor" ? enhancedStat(e.def ?? 0, table, level) : acc(e.def ?? 0) },
    { key: "mdef", label: "MDEF ป้องกันเวท", unit: "", base: e.mdef ?? 0, value: table === "armor" ? enhancedStat(e.mdef ?? 0, table, level) : acc(e.mdef ?? 0) },
    { key: "matk", label: "MATK พลังเวท", unit: "", base: e.matk ?? 0, value: table === "weapon" ? enhancedStat(e.matk ?? 0, table, level) : acc(e.matk ?? 0) },
    { key: "maxHp", label: "MAX HP", unit: "", base: e.maxHp ?? 0, value: acc(e.maxHp ?? 0) },
    { key: "maxSp", label: "MAX SP", unit: "", base: e.maxSp ?? 0, value: acc(e.maxSp ?? 0) },
    { key: "flee", label: "FLEE หลบหลีก", unit: "", base: e.flee ?? 0, value: acc(e.flee ?? 0) },
  ];
  const rs = rows.filter((r) => r.base > 0);
  if (table === "armor" && level > 0) rs.push({ key: "enhHp", label: "MAX HP (จากตีบวก)", unit: "%", base: 0, value: enhanceHpPct(table, level) });   // เกราะตีบวก: MAX HP % เพิ่มตามระดับ
  return rs;
}

const slotLabel = (slot: string) => (slot === "accessory" ? "เครื่องประดับ" : SLOT_NAME[slot] ?? slot);

/** การ์ด: ชื่อ · ระดับ · เอฟเฟกต์ · ช่องที่ใส่ได้ (ผู้ใช้สั่ง 2026-11-04 "เอาเมาส์ชี้ดู tip ได้") */
const CARD_TIER_LABEL = { n: "ปกติ", b: "บอสแมพ", w: "บอสโลก", d: "บอสดันเจี้ยน", gc: "กาชา ธรรมดา", gr: "กาชา หายาก", ge: "กาชา ล้ำค่า", gl: "กาชา ตำนาน", gd: "กาชา เทพ" } as const;
function buildCardTooltip(item: string): TooltipModel | null {
  const c = cardDefOf(item);   // รวมใบผูกตัวละคร (<การ์ด>_cb จากแลกผง)
  if (!c) return null;
  const rest = c.fx.map((f) => { const i = f.lastIndexOf(" "); return i > 0 ? { label: f.slice(0, i), value: f.slice(i + 1) } : { label: f, value: "" }; });
  const info: [string, string][] = [["ใส่ในช่อง", CARD_SLOT_NAME[c.slot]], ...(c.element ? [["ธาตุ", CARD_ELEMENT_NAME[c.element]] as [string, string]] : []), ["ระดับ", "★".repeat(Math.max(1, c.stars))]];
  const first = rest.shift();   // เอฟเฟกต์แรก = ตัวเลขใหญ่แบบค่าหลักของอาวุธ (ผู้ใช้สั่ง "อยากให้ tooltip เหมือนอาวุธ")
  const main = first ? { label: first.label, value: first.value, base: first.value, bonus: 0, hasBonus: false } : null;
  const loy = isLoyGcCard(item);   // การ์ดลอยกระทง: ใส่ช่องการ์ดกาชา (หน้ากาชาการ์ด) · ไม่อยู่ในสมุด
  return { name: ITEMS[item]?.name ?? c.name, rarity: null, tier: loy ? `ลอยกระทง ${LOY_CARD_TIER_NAME[c.stars] ?? ""}` : CARD_TIER_LABEL[c.tier], kindText: `การ์ด · ${CARD_SLOT_NAME[c.slot]}`, icon: { item }, pips: null, main, rest, reqLevel: null, reqOk: true, warn: null,
    element: null, quality: null, origin: null, set: null, classes: null, slotText: CARD_SLOT_NAME[c.slot], enhText: "", options: null, compare: null, compareRows: null,
    hint: loy ? `ใส่ที่ช่องการ์ดกาชา (หน้ากาชาการ์ด) · การ์ดกิจกรรม ฝังสมุด/ย่อยไม่ได้${isBoundCard(item) ? " · 🔒 ผูกตัวละคร: ลงตลาด/เทรด/ฝากคลังไม่ได้" : ""}` : `ใส่การ์ดที่ช่างตีบวก (ช่องว่างบนอุปกรณ์ที่สวมอยู่)${isBoundCard(item) ? " · 🔒 ผูกตัวละคร: ลงตลาด/เทรด/ฝากคลังไม่ได้ (ฝังสมุด/ย่อย/ใส่อุปกรณ์ได้)" : ""}`, sellPrice: null, info };
}

export function buildTooltip(inp: TipInput): TooltipModel | null {
  const card = buildCardTooltip(inp.item);
  if (card) return card;
  const def = ITEMS[inp.item];
  if (!def || def.kind !== "equip") return null;   // ทูลทิปออกแบบสำหรับอุปกรณ์เท่านั้น
  const eq = EQUIP[inp.item], base = EQUIP_BASE[inp.item];
  const slot = eq?.slot ?? base?.slot ?? "";
  const table = slot ? enhanceTableOf(slot) : null;
  const canEnhance = table !== null;
  const lv = canEnhance ? Math.max(0, Math.min(ENHANCE_MAX, Math.floor(inp.ref?.enhance ?? 0))) : 0;
  const extras = inp.extras ?? itemExtras(inp.item, inp.ref);
  const roll = inp.ref?.roll ?? null;

  const options = extras.options && extras.options.length ? extras.options : null;
  // มีค่าสุ่ม: สีชื่อ = ตามคุณภาพ (ธรรมดา = ไม่มีสี) · ไม่มี = ตามออฟชั่นเดิม
  const rarity = roll ? (roll.q > 0 ? RARITY_OF_Q[roll.q] : null) : options ? options.reduce<Rarity>((a, o) => (RARITY_ORDER.indexOf(o.rarity) > RARITY_ORDER.indexOf(a) ? o.rarity : a), options[0].rarity) : null;

  const rows = statValues(inp.item, lv, roll);
  const fmt = (v: number, unit: string) => `${TPLUS_BY_ITEM.has(inp.item) ? v.toLocaleString("en-US") : v}${unit}`;   // T+ ค่าหลักหลักพัน: ใส่จุลภาค
  const first = rows[0];
  const main = first ? { label: first.label, value: fmt(first.value, first.unit), base: fmt(first.base, first.unit), bonus: first.value - first.base, hasBonus: first.value > first.base } : null;
  const rest = rows.slice(1).map((r) => ({ label: r.label, value: fmt(r.value, r.unit) }));
  if (eq) { const acc = accEnh(table, lv); for (const [k, v0] of Object.entries(eq.bonus)) if (v0) { const v = acc(v0); rest.push({ label: k.toUpperCase(), value: `${v > 0 ? "+" : ""}${v}` }); } }
  const pa = PUROI_AMULET_BY_ITEM.get(inp.item);   // พระเครื่องปู่ร้อยพระ: ค่าที่เป็น % (ไม่อยู่ในตารางอุปกรณ์) · ค่าหลัก % = แถวใหญ่ · ค่ารอง = แถวรอง
  let mainRow = main;
  if (pa) {   // แพ็ก 3: สเตตัสพื้นฐาน + ออปชั่นประจำพระ (ค่าของชิ้น) + ความสามารถ 2 อย่าง (ค่าตายตัว) · ค่าหลักมาจาก statValues (gearOf ใช้ roll.pa.mv)
    const pv = roll?.pa;
    rest.push({ label: pa.base[0], value: pv ? `+${pv.b}` : `+${pa.base[1]}–${pa.base[2]}` });
    rest.push({ label: pa.sig[0], value: pv ? `+${pv.s}%` : `+${pa.sig[1]}–${pa.sig[2]}%` });
    for (const [e, v] of pa.abil) rest.push({ label: e, value: `+${v}%` });
  }
  const cg = CHALAWAN_BY_ITEM.get(inp.item);   // ชุดเกล็ดเพชรชาละวัน: MAX HP % + ความสามารถ (ค่าตายตัว) · DEF = ค่าหลัก (roll.pa.mv ผ่าน statValues/gearOf)
  if (cg) {
    rest.push({ label: "MAX HP", value: `+${cg.hpPct}%` });
    for (const [e, v] of cg.abil) rest.push({ label: e === "ตีมอนธาตุน้ำ" ? "ตีธาตุน้ำ" : e === "ลดดาเมจจากบอส" ? "ลดดาเมจบอส" : e, value: `+${v}%` });   // ข้อความสั้น (ทูลทิปไม่สูงเกินจอ)
    if (cg.lowHp) rest.push({ label: "HP<30% ลดดาเมจ", value: `+${cg.lowHp}%` });
  }

  const reqLevel = eq?.level ?? base?.level ?? null;
  const reqOk = reqLevel === null || inp.ctx.level >= reqLevel;
  const warn = reqOk ? null : `เลเวลไม่ถึง ต้องการเลเวล ${reqLevel} (${EQUIP_WEARABLE_ENABLED ? "สวมใหม่ไม่ได้" : "ยังสวมได้"})`;   // ข้อความตามกติกาเดิมของหน้าอุปกรณ์: ต่ำกว่าเลเวลยังสวมได้

  const elKey = inp.ref?.element ?? null;
  const classesRaw = base?.classes ?? null;   // มีเฉพาะไอเทมฐาน; ไอเทมที่เล่นได้จริงยังไม่มีฟิลด์ → ซ่อนแถว
  const classes: ClassChip[] | null = !classesRaw ? null : classesRaw === "all" ? [{ key: "all", label: "ทุกสาย", state: "ok" }] : CLASS_KEYS.map((k) => ({ key: k, label: CLASS_NAME[k], state: k === classesRaw ? "ok" : "dim" }));

  // เทียบกับของที่สวมอยู่ในช่องเดียวกัน (เครื่องประดับ: ช่องแรกที่มีของ) · ชิ้นเดียวกันที่สวมอยู่เอง = ไม่เทียบ
  let compare: TooltipModel["compare"] = null;
  const slotKeys = eq ? slotsFor(inp.item) : [];
  const wornKey = slotKeys.find((k) => inp.ctx.equip[k]);
  const wornItem = wornKey ? inp.ctx.equip[wornKey]! : null;
  const wornRef = wornKey ? inp.ctx.equipInst?.[wornKey] ?? null : null;
  if (first && wornItem && !(wornRef && inp.ref && wornRef.id === inp.ref.id)) {
    const w = statValues(wornItem, wornRef?.enhance ?? 0, wornRef?.roll ?? null).find((r) => r.key === first.key);
    const d = first.value - (w?.value ?? 0), name = first.label.split(" ")[0];
    compare = { text: d === 0 ? `${name} เท่ากัน` : `${name} ${d > 0 ? "▲" : "▼"} ${Math.abs(d)}${first.unit}`, up: d === 0 ? null : d > 0 };
  }

  const quality: QualityTag | null = roll ? { q: roll.q, name: QUALITY_NAMES[roll.q] ?? "", color: QUALITY_GLOW[roll.q] ?? null, mult: roll.m, ...(roll.p ? { pk: roll.p } : {}) } : null;

  // การ์ดเซ็ต: เฉพาะช่องชุด 4 ช่องที่มีขั้น T1–T10 และเปิดสวิตช์ · นับชิ้นขั้นเดียวกันที่สวมอยู่ (รวมชิ้นนี้ถ้าสวมอยู่)
  let setCard: SetCard | null = null;
  const setNo = (e: { set?: number; tier?: string } | undefined) => e?.set ?? setTierNumber(e?.tier);   // เทียร์ใหม่: เซ็ต = เลขชุดเดิม (set)
  const tn = setNo(eq);
  if ((inp.sets ?? GEAR_SET_ENABLED) && tn !== null && SET_SLOTS.includes(slot) && SET_OF(tn)) {
    const d = SET_OF(tn)!;
    const worn = SET_SLOTS.filter((s) => { const id = (inp.ctx.equip as Record<string, string | undefined>)[s]; return !!id && setNo(EQUIP[id]) === tn; }).length;
    setCard = { name: d.name, count: worn, total: SET_PIECES_B4, lines: [{ need: SET_PIECES_B2, text: setBonusText(d.b2), on: worn >= SET_PIECES_B2 }, { need: SET_PIECES_B4, text: setBonusText(d.b4), on: worn >= SET_PIECES_B4 }] };
  }

  if (cg) {   // การ์ดเซ็ตเกล็ดเพชร (ใส่สีผสมได้ · นับช่องหมวก/ชุด/รองเท้า)
    const n = chalawanSetCount(Object.values(inp.ctx.equip as Record<string, string | undefined>));
    setCard = { name: CHALAWAN_SET_NAME, count: n, total: 3, lines: CHALAWAN_SET_LINES.map((l) => ({ ...l, on: n >= l.need })) };
  }
  const tierText = BOSS_DROP_DEFS.some((d) => d.item === inp.item) ? BOSS_DROP_TIER_LABEL : isWbw(inp.item) ? WBW_TIER_LABEL : PUROI_AMULET_BY_ITEM.get(inp.item)?.tLabel ?? tierOf(inp.item);   // พระเครื่อง: ป้าย T ของชิ้น (T13/T18/T23/T26)
  const tierMatch = /^T(\d+)$/.exec(tierText), tierNum = tierMatch && +tierMatch[1] >= 1 && +tierMatch[1] <= 10 ? +tierMatch[1] : null;
  const cardIn = inp.ref?.cards?.find((c) => !!c) ?? null, cdef = cardDefOf(cardIn);
  const equipped = !!inp.ref && Object.values(inp.ctx.equipInst ?? {}).some((r) => r?.id === inp.ref!.id);
  const tpd = TPLUS_BY_ITEM.get(inp.item);
  const bound = !sellable(inp.item) || isRedBound(inp.item, roll?.q, inp.ref?.enhance) || tplusBound(roll);   // ผูกตัว: ซื้อขายไม่ได้ (ของเริ่มต้น/แพ็ก/ของเก่า) หรือแดงผูกตัว หรือ T+ ที่สวมแล้ว
  let tplus: TooltipModel["tplus"] = null, tpInfo: [string, string][] | undefined, tpQuality = quality, tpHint = "";
  if (tpd) {   // ของ T+: เซ็ตสายเดียวกัน 2/4/5 ชิ้น · ข้อมูลชิ้น · โบนัสตีบวก + ค่าถัดไป
    const t = tplusTier(tpd.tier), lvT = Math.min(TPLUS_ENH_MAX, lv), ms = tplusMainStat(inp.item, lvT), mul = rollStatMul(roll);
    const nxt = lvT < TPLUS_ENH_MAX ? tplusMainStat(inp.item, lvT + 1) : null, fmtN = (v: number) => Math.round(v * mul).toLocaleString("en-US");
    tplus = { tier: tpd.tier, color: tpd.color, bonusPct: tplusBonusPct(lvT), next: nxt ? `+${lvT + 1} ➜ ${fmtN(nxt.value)}` : "สูงสุด", rb: tpd.requireRb };
    const worn = Object.values(inp.ctx.equip as Record<string, string | undefined>).filter((id) => parseTplus(id)?.cls === tpd.cls).length;
    setCard = { name: `ชุด${TPLUS_SET_NAME[tpd.cls]}`, count: worn, total: 5, lines: TPLUS_DATA.setBonus.map((b) => ({ need: b.pieces, text: b.effect, on: worn >= b.pieces })) };
    tpInfo = [["ช่องสวม", slotLabel(slot)], ["ค่าฐาน", ms ? fmtN(tplusMainStat(inp.item, 0)!.value) : "-"], ["ตีบวก", "บาร์รุ้ง · ยักษ์ช่างทอง"]];
    if (quality && t) tpQuality = { ...quality, name: t.qualityTh, mult: Math.round(t.mainStatMul * TPLUS_POWER_BOOST * 100) / 100 };
    tpHint = tplusBound(roll) ? "สวมแล้ว ผูกตัวละคร" : "สวมครั้งแรกจะผูกตัวละคร";
  }
  return {
    ...(tpd ? { tplus, info: tpInfo } : {}),
    qKey: roll ? QKEY_OF_Q[roll.q] ?? "wht" : rarity ? QKEY_OF_RARITY[rarity] : "wht",
    ...(cg ? { excl: cg.color } : PUROI_AMULET_BY_ITEM.has(inp.item) ? { excl: (["crimson", "blue", "purple", "orange", "green", "red"] as const)[roll?.q ?? 0] ?? "crimson" } : {}),   // ป้าย EXCLUSIVE (แพ็ก dungeon_ui_v3 (1))
    tierNum, enh: canEnhance ? { lv, max: Math.max(ENHANCE_TOP, lv) } : null,
    pk: plukableItem(inp.item, slot) ? Math.max(0, Math.floor(roll?.p ?? 0)) : null,   // อาวุธ + ชุด + เครื่องประดับ
    optRows: optionRows(inp.item, roll),
    cardSlot: !eq ? null : cardIn && cdef ? { empty: false, item: cardIn, name: ITEMS[cardIn]?.name ?? cdef.name, fx: cdef.fx.join(" · ") } : { empty: true },
    equipped, bound, clsRow: classRow(inp.item, inp.ctx.cls),
    yan: ((y) => { const d = y ? YAN_BY_ID.get(y.i) : undefined; return d && y ? { id: d.id, name: d.name, t: d.t, tierName: YAN_TIER[d.t].name, color: YAN_TIER[d.t].color, cat: YAN_CAT[d.c], text: yanText(d, y.v), tpl: d.fx, v: y.v, a: d.a, b: d.b, f: yanQuality(d, y.v), qName: yanQualityName(d, y.v) } : null; })(roll?.y),
    name: `${canEnhance && lv > 0 ? `+${lv} ` : ""}${def.name}`,
    rarity, tier: tierText, kindText: slotLabel(slot), icon: { item: inp.item },
    pips: canEnhance ? Array.from({ length: Math.max(ENHANCE_TOP, lv) }, (_, i) => i < lv) : null,   // ตันที่ +20 (2026-10-31) · ของเดิม +21–25 แสดงครบ
    main: mainRow, rest, reqLevel, reqOk, warn,
    element: elKey ? { key: elKey, name: ELEMENT_NAME[elKey] } : null,
    quality: tpQuality, origin: inp.ref?.origin ? String(inp.ref.origin) : null, set: setCard,
    classes,
    slotText: slot === "accessory" ? "เครื่องประดับ (ช่อง 1 หรือ 2)" : slotLabel(slot),
    enhText: canEnhance ? `+${lv} / +${ENHANCE_TOP}${lv < ENHANCE_TOP ? ` (เหลืออีก ${ENHANCE_TOP - lv})` : " (สูงสุด)"}` : "ตีบวกไม่ได้",
    options, compare, compareRows: compareRows({ item: inp.item, ref: inp.ref, ctx: inp.ctx }), hint: [inp.hint ?? "", isRedBound(inp.item, roll?.q, inp.ref?.enhance) ? "🔒 ผูกตัวละคร: ขายในตลาด/เทรด/ฝากคลังไม่ได้ (ขายให้ NPC ได้)" : "", tpHint].filter(Boolean).join(" · "), sellPrice: extras.sellPrice,
  };
}
