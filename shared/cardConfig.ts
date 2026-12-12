// การ์ดมอน (ผู้ใช้สั่ง 2026-11-01 · แพ็ก card_wing_book): ข้อมูลจาก shared/data/cards.json (ค่าตามแพ็ก · ผู้ใช้ "เอาตามนั้น")
// ดรอปจากมอน (ทั่วไป 0.01% · บอสแมพ 0.05% · บอสโลก 0.1% · ปรับ 2026-11-03) · ใส่ช่องบนอุปกรณ์ที่สวมอยู่ตามชนิดช่อง (slot) · ถอดได้ฟรี การ์ดกลับเข้ากระเป๋า
// ช่องตามสีอุปกรณ์: ขาว/เขียว 0–1 (ครึ่งหนึ่งได้ 1 · กำหนดจากรหัสชิ้น) · ฟ้า/ม่วง 1 · ส้ม/แดง 2 · การ์ดบอสดันเจี้ยน (ระดับ d) มีแล้วตั้งแต่แพ็ก card_book_embed 2026-11-04 แต่ใช้ฝังสมุดอย่างเดียว
import RAW from "./data/cards.json";
import { MOBS } from "./game";
import { ITEMS } from "./items";
import type { StatKey } from "./game";
import { DUNGEON_DEFS } from "./dungeon";
import { GACHA_CARDS, LOY_GC_CARDS, emptyGcFx, gcApplyFx } from "./cardGachaConfig";   // การ์ดกาชา 20 ใบ (แพ็ก card_gacha 2026-11-12) ต่อท้าย CARDS · ระดับ gc/gr/ge/gl/gd
import S2 from "./data/siam_pass_s2.json";   // การ์ดปลาอานนท์มหานที (รางวัลพรีเมียมขั้น 10 Siam Pass ฤดู 2)   // การ์ดกาชา 20 ใบ (แพ็ก card_gacha 2026-11-12) ต่อท้าย CARDS · ระดับ gc/gr/ge/gl/gd

export const CARDS_ENABLED = true;

export type CardSlot = "weapon" | "helm" | "armor" | "cloak" | "shoes" | "acc";
export type CardTier = "n" | "b" | "w" | "d" | "gc" | "gr" | "ge" | "gl" | "gd";   // g* = การ์ดกาชา (shared/cardGachaConfig.ts · ธรรมดา หายาก ล้ำค่า ตำนาน เทพ) ·   // d = บอสดันเจี้ยน (แพ็ก card_book_embed 2026-11-04 · ใช้ฝังสมุด · ดรอปจากรางวัลเคลียร์ดัน shared/dungeonRewards.ts DG_CARD_DROP)
/** ระดับการ์ดในสมุด (shared/cardBookConfig.ts) */
export type BookTier = CardTier;
export type Element = "fire" | "water" | "wind" | "earth" | "light" | "dark";
const EL_OF: Record<string, Element> = { ไฟ: "fire", น้ำ: "water", ลม: "wind", ดิน: "earth", แสง: "light", มืด: "dark" };

/** ผลของการ์ด (แปลงจากข้อความ fx ใน cards.json) */
export interface CardMods {
  stats: Partial<Record<StatKey, number>>;   // STR/AGI/VIT/INT/DEX/LUK +N (ทุกสเตตัส +N ลงทุกตัว)
  hpPct: number; atkPct: number; critPct: number; fleePct: number; movePct: number;
  matkPct: number;           // MATK +% อย่างเดียว (บรรทัด "MATK +N%" · การ์ดปลาอานนท์ Siam Pass ฤดู 2) · "ATK +N%" เดิม = ทั้ง ATK และ MATK
  bossDmgPct: number;        // ดาเมจกับบอส +%
  physReducePct: number;     // ลดดาเมจกายภาพที่ได้รับ %
  statusResPct: number;      // ต้านสถานะผิดปกติ %
  skillDmgPct: number;       // ดาเมจสกิล +%
  elemRes: Partial<Record<Element, number>>;   // ต้านธาตุ % (ดาเมจจากศัตรูธาตุนั้นลดลง)
  elemDmg: Partial<Record<Element, number>>;   // ดาเมจธาตุ % (ตีด้วยธาตุนั้นแรงขึ้น)
  aspdPct: number;           // ความเร็วโจมตี +% (การ์ดสมุดสวรรค์ · คิดแบบยันต์ลม)
}
export const emptyCardMods = (): CardMods => ({ stats: {}, hpPct: 0, atkPct: 0, critPct: 0, fleePct: 0, movePct: 0, bossDmgPct: 0, physReducePct: 0, statusResPct: 0, skillDmgPct: 0, elemRes: {}, elemDmg: {}, matkPct: 0, aspdPct: 0 });

const STAT_OF: Record<string, StatKey> = { STR: "str", AGI: "agi", VIT: "vit", INT: "int", DEX: "dex", LUK: "luk" };
/** ข้อความ fx 1 บรรทัด → บวกเข้า mods (ไม่รู้จัก = ไม่มีผล · tools/test_cards.ts ตรวจว่าทุกบรรทัดรู้จัก) */
export function applyFxLine(m: CardMods, line: string): boolean {
  const num = Number((/([\d.]+)/.exec(line) ?? [])[1] ?? NaN);
  if (!Number.isFinite(num)) return false;
  const st = /^(STR|AGI|VIT|INT|DEX|LUK) \+/.exec(line);
  if (st) { const k = STAT_OF[st[1]]; m.stats[k] = (m.stats[k] ?? 0) + num; return true; }
  if (/^ทุกสเตตัส/.test(line)) { for (const k of Object.values(STAT_OF)) m.stats[k] = (m.stats[k] ?? 0) + num; return true; }
  if (/^HP สูงสุด/.test(line)) { m.hpPct += num; return true; }
  if (/^ATK/.test(line)) { m.atkPct += num; return true; }
  if (/^MATK/.test(line)) { m.matkPct += num; return true; }
  if (/^ความเร็วโจมตี/.test(line)) { m.aspdPct += num; return true; }
  if (/^คริติคอล/.test(line)) { m.critPct += num; return true; }
  if (/^หลบหลีก/.test(line)) { m.fleePct += num; return true; }
  if (/^ความเร็วเดิน/.test(line)) { m.movePct += num; return true; }
  if (/^ดาเมจกับบอส/.test(line)) { m.bossDmgPct += num; return true; }
  if (/^ลดดาเมจกายภาพ/.test(line)) { m.physReducePct += num; return true; }
  if (/^ต้านสถานะผิดปกติ/.test(line)) { m.statusResPct += num; return true; }
  if (/^ดาเมจสกิล/.test(line)) { m.skillDmgPct += num; return true; }
  const er = /^ต้านธาตุ(\S+)/.exec(line);
  if (er && EL_OF[er[1]]) { const e = EL_OF[er[1]]; m.elemRes[e] = (m.elemRes[e] ?? 0) + num; return true; }
  const ed = /^ดาเมจธาตุ(\S+)/.exec(line);
  if (ed && EL_OF[ed[1]]) { const e = EL_OF[ed[1]]; m.elemDmg[e] = (m.elemDmg[e] ?? 0) + num; return true; }
  return false;
}

export interface CardDef {
  id: string;          // ไอเทม card_<mob key>
  mob: string;         // คีย์ใน MOBS
  slug: string;        // ภาพ /sprites/cards/<slug>.webp (เต็ม /sprites/cards/full/<slug>.webp)
  name: string; monster: string; map: string; lv: number | null;
  tier: CardTier; element: Element | null; slot: CardSlot; fx: string[]; stars: number;
  /** การ์ดบอสดันเจี้ยน: คีย์ดันเจี้ยน (DUNGEON_DEFS) */
  dg?: string;
  /** ใช้ฝังสมุดได้อย่างเดียว ยังใส่อุปกรณ์ไม่ได้ (ยังไม่มีเอฟเฟกต์ใส่อุปกรณ์ · รอผู้ใช้กำหนด) */
  bookOnly?: boolean;
  /** ได้จาก Siam Pass เท่านั้น: ไม่ดรอป ไม่อยู่ในร้านแลกผง ไม่อยู่ในกาชา (หน้าสมุด SPASS_PAGE) */
  passOnly?: boolean;
}
/** ชื่อหน้าสมุดของการ์ดบอสดันเจี้ยน */
export const DUNGEON_PAGE = "ดันเจี้ยน";
const norm = (s: string) => s.replace(/อสุร/g, "อสูร");   // cards.json สะกด "อสุร" 3 ใบ · ในเกมสะกด "อสูร"
const raw = (RAW as { cards: { name: string; monster: string; map: string; lv: number | null; tier: CardTier; element: string; slot: CardSlot; fx: string[]; stars: number }[] }).cards;
const mobByName = new Map(Object.entries(MOBS).filter(([, d]) => !d.towerOnly && !d.dummy).map(([k, d]) => [d.name.replace(/ \([^)]*\)$/, ""), k] as const));   // ชื่อในเกมมีวงเล็บต่อท้าย เช่น " (บอสโลก)" " (ร่างอวตาร)"
/** ค่าใส่อุปกรณ์ของการ์ดบอสดันเจี้ยน (แพ็ก card_book_1203 dungeon_cards_3/dg_card_stats.json "fx" · เจ้าของเกมสั่งให้แรงขึ้นระดับของดันเจี้ยน · แทนค่าเดิม 2026-11-06
 *  mirror ATK +6% บอส +8% ต้านไฟ +12% · tiger ATK +5% คริ +6% บอส +6%) · ใส่ช่องอาวุธ · ทั้ง 5 ใบไม่เป็น bookOnly แล้ว
 *  บรรทัดที่การ์ดมอน (applyFxLine) ไม่รู้จัก ใช้ช่องของการ์ดกาชา (gcApplyFx: DEF% สะท้อนดาเมจ ลดดาเมจที่ได้รับ ลดคูลดาวน์ ดาเมจคริ ดูดเลือด) · cardGcLinesOf
 *  ดันใหม่ที่ยังไม่มีในนี้ = ไม่มีการ์ด (dungeonCards) */
export const DG_CARD_FX: Readonly<Record<string, readonly string[]>> = {
  tiger: ["ATK/MATK +10%", "คริติคอล +12%", "ดาเมจคริติคอล +20%", "ต้านธาตุมืด +15%"],      // เจ้าพยัคฆ์ยันต์ทอง (ธาตุแสง)
  mirror: ["DEF +14%", "สะท้อนดาเมจ 10%", "ลดดาเมจกายภาพ +10%", "ต้านธาตุแสง +15%"],      // จอมพลออร์คผลึกกระจก (ธาตุไฟ)
  chalawan: ["HP สูงสุด +15%", "ลดดาเมจที่ได้รับ +10%", "ฟื้น HP เมื่อตี 3%", "ต้านธาตุน้ำ +20%"],   // พญาชาละวัน (ธาตุน้ำ) · "ฟื้น HP เมื่อตี 3%" = ดูดเลือด 3% ของดาเมจที่ทำ (เจ้าของเกมกำหนด 2026-12-03 · ช่อง leech ของการ์ดกาชา)
  puroi: ["MATK +14%", "ลดคูลดาวน์ 10%", "ดาเมจสกิล +15%", "ต้านธาตุมืด +20%"],           // ปู่ร้อยพระ (ธาตุมืด)
  anodat: ["ATK/MATK +12%", "ดาเมจกับบอส +18%", "ดูดเลือด 5%", "ต้านธาตุน้ำ +20%"],       // พญานาคบัวสวรรค์ (สระอโนดาต · บอสในเกม พญามกรบัว)
};
/** หน้าสมุด "Siam Pass" (การ์ดรางวัลพาส · หน้าใหม่ตามแพ็ก siam_pass_s2_river: ไม่ใส่หน้าดันเจี้ยนเพราะโบนัสครบหน้าเดิมของผู้เล่นจะหลุด) */
export const SPASS_PAGE = "Siam Pass";
/** การ์ดรางวัล Siam Pass (ฤดู 2: การ์ดปลาอานนท์มหานที · ค่าจาก shared/data/siam_pass_s2.json card) · ภาพ /sprites/cards/pass-anon.webp (tools/import_spass_s2.py) */
function passCards(): CardDef[] {
  const c = S2.card;
  return [{ id: c.item, mob: "", slug: "pass-anon", name: c.name, monster: c.name.replace(/^การ์ด/, ""), map: SPASS_PAGE, lv: null, tier: c.tier as CardTier, element: (c.element as Element) ?? null, slot: c.slot as CardSlot, fx: [...c.fx], stars: c.stars, passOnly: true }];
}
/** บรรทัดในแพ็กที่เกมยังไม่มีระบบรองรับ (แพ็กสั่ง "ถามก่อน ห้ามเปลี่ยนเป็นค่าอื่นเอง") · ยังไม่ใส่ใน fx (ไม่แสดง ไม่มีผล) จนกว่าเจ้าของเกมกำหนดวิธีคิด */
export const DG_CARD_FX_PENDING: Readonly<Record<string, readonly string[]>> = {};   // ว่าง: ชาละวัน "ฟื้น HP เมื่อตี" ได้คำตอบแล้ว (= ดูดเลือด)
/** ชื่อบนการ์ดบอสดันเจี้ยนที่ต่างจากชื่อบอสในเกม (ภาพการ์ด baked เขียนชื่อนี้ไว้แล้ว) */
const DG_CARD_MONSTER: Readonly<Record<string, string>> = { anodat: "พญานาคบัวสวรรค์" };
export const CARDS: readonly CardDef[] = raw.flatMap((c): CardDef[] => {
  const nm = mobByName.has(norm(c.monster)) ? norm : (x: string) => x;   // การ์ดสวรรค์ "พระราหูอสุราผลึก" ในเกมสะกด "อสุรา" ตรงกัน (ไม่แปลง)
  const mob = mobByName.get(nm(c.monster));
  const d = mob ? MOBS[mob] : undefined;
  if (!mob || !d?.sheet) return [];
  return [{ id: `card_${mob}`, mob, slug: d.sheet, name: nm(c.name), monster: nm(c.monster), map: c.map, lv: c.lv, tier: c.tier, element: EL_OF[c.element] ?? null, slot: c.slot, fx: c.fx, stars: c.stars }];
}).concat(dungeonCards(), GACHA_CARDS, passCards());
/** หน้าสมุด "ดันเจี้ยน" (แพ็ก card_book_embed): การ์ดบอสดันเจี้ยน 1 ใบต่อดันเจี้ยน สร้างจาก DUNGEON_DEFS เอง (เพิ่มดันใหม่ = การ์ดเข้าหน้านี้เอง)
 *  id card_dg_<คีย์ดัน> · ภาพ /sprites/cards/dg-<คีย์ดัน>.webp · มอน = บอสระดับสุดท้าย · ค่าใส่อุปกรณ์จาก DG_CARD_FX (ไม่มี = bookOnly) */
function dungeonCards(): CardDef[] {
  return Object.values(DUNGEON_DEFS).filter((g) => DG_CARD_FX[g.key]).flatMap((g) => {   // เฉพาะดันที่มีการ์ดจริง (เดิมดันที่ไม่มีการ์ดโผล่เป็นช่องที่เก็บไม่ได้ · พบ 2026-11-15) · แพ็ก card_book_1203: ชาละวัน/ปู่ร้อยพระ/อโนดาต มีการ์ดแล้ว (ดรอปจากรางวัลเคลียร์ DG_CARD_DROP)
    const t = g.tiers[g.tiers.length - 1], d = t ? MOBS[t.mob] : undefined;
    if (!t || !d) return [];
    const monster = DG_CARD_MONSTER[g.key] ?? d.name.replace(/ \([^)]*\)$/, "");
    return [{ id: `card_dg_${g.key}`, mob: t.mob, slug: `dg-${g.key}`, name: `การ์ด${monster}`, monster, map: DUNGEON_PAGE, lv: null, tier: "d" as const, element: (d.element as Element | undefined) ?? null, slot: "weapon" as const, fx: [...(DG_CARD_FX[g.key] ?? [])], stars: 6, dg: g.key, ...(DG_CARD_FX[g.key] ? {} : { bookOnly: true }) }];
  });
}
/** การ์ดในเกมที่ไม่อยู่ใน CARDS (ไม่มีหน้าสมุด/ไม่ดรอป/ไม่อยู่ในตู้): การ์ดลอยกระทง (ใส่ช่องการ์ดกาชา) · มีไอเทม + อยู่ใน CARD_BY_ID/cardDefOf */
export const EXTRA_CARDS: readonly CardDef[] = LOY_GC_CARDS;
export const CARD_BY_ID: ReadonlyMap<string, CardDef> = new Map([...CARDS, ...EXTRA_CARDS].map((c) => [c.id, c]));
export const CARD_BY_MOB: ReadonlyMap<string, CardDef> = new Map(CARDS.filter((c) => c.tier !== "d" && c.mob).map((c) => [c.mob, c]));   // การ์ดกาชาไม่มีมอน (mob ว่าง)   // ดรอปตอนมอนตาย (การ์ดดันเจี้ยนดรอปจากรางวัลเคลียร์ ไม่ใช่ตอนบอสตาย)
export const isCardItem = (id: string): boolean => CARD_BY_ID.has(id);
// ไอเทมการ์ด (ลงทะเบียนที่นี่ ไม่ใช่ใน items.ts: items ← game ← cardConfig จะวนกัน) · ไอคอน card-<slug>-16/32/64.png ย่อจากภาพการ์ด · ใครใช้ไอเทมการ์ดต้อง import โมดูลนี้
for (const c of [...CARDS, ...EXTRA_CARDS]) ITEMS[c.id] = { name: c.name, kind: "use", icon: `card-${c.slug}`, card: true };   // แท็บ "ใช้ได้" ในกระเป๋า (ผู้ใช้สั่ง 2026-11-01) · กดใช้ = เปิดสมุดสะสม (client main.ts bagUseItem)

// การ์ดผูกตัวละคร (ผู้ใช้สั่ง 2026-11-04 กันปั๊ม "ย่อยการ์ดถูก → แลกการ์ดแพง → ขายตลาด"): การ์ดที่แลกด้วยผงเข้ากระเป๋าเป็น <การ์ด>_cb
// ใช้ระบบ charBound เดิม (ลงตลาด/เทรด/ฝากคลัง/ทิ้งไม่ได้ · server ตรวจทุกทางแบบของผูกตัวละครอื่น) · ฝังสมุด/ย่อย/ใส่อุปกรณ์ได้เหมือนการ์ดปกติ (ใช้ใบผูกก่อน)
// CARD_BY_ID มีเฉพาะรหัสปกติ (สถานะสมุด/การ์ดที่เคยได้เก็บรหัสปกติเสมอ) · จุดที่รับได้ทั้งสองแบบใช้ cardDefOf
export const CARD_BOUND_SUFFIX = "_cb";
export const boundCardId = (id: string): string => `${id}${CARD_BOUND_SUFFIX}`;
/** รหัสนี้เป็นการ์ดผูกตัวละครไหม */
export const isBoundCard = (id: string): boolean => id.endsWith(CARD_BOUND_SUFFIX) && CARD_BY_ID.has(id.slice(0, -CARD_BOUND_SUFFIX.length));
/** การ์ดผูกตัวละคร → รหัสปกติ (อื่น ๆ คืนตัวเดิม) */
export const cardBaseId = (id: string): string => (isBoundCard(id) ? id.slice(0, -CARD_BOUND_SUFFIX.length) : id);
/** ข้อมูลการ์ดของรหัสปกติหรือแบบผูกตัวละคร */
export const cardDefOf = (id: string | null | undefined): CardDef | undefined => (id ? CARD_BY_ID.get(id) ?? (isBoundCard(id) ? CARD_BY_ID.get(cardBaseId(id)) : undefined) : undefined);
/** จำนวนการ์ด (รหัสปกติ) ที่ใช้ได้ = ใบปกติ + ใบผูกตัวละคร */
export const cardTotal = (id: string, count: (item: string) => number): number => count(id) + count(boundCardId(id));
/** หัก n ใบของการ์ด (รหัสปกติ): ใบผูกตัวละครก่อน แล้วค่อยใบปกติ · คืน [รหัสไอเทม, จำนวน] (เฉพาะ > 0) */
export const cardSplit = (id: string, n: number, count: (item: string) => number): [string, number][] => {
  const b = Math.min(n, Math.max(0, count(boundCardId(id))));
  return ([[boundCardId(id), b], [id, n - b]] as [string, number][]).filter(([, k]) => k > 0);
};
for (const c of [...CARDS, ...EXTRA_CARDS]) ITEMS[boundCardId(c.id)] = { name: `${c.name} (ผูกตัวละคร)`, kind: "use", icon: `card-${c.slug}`, card: true, charBound: true };

export const CARD_DROP: Readonly<Record<CardTier, number>> = { ...(RAW as { dropRate: Record<"n" | "b" | "w", number> }).dropRate, d: 0, gc: 0, gr: 0, ge: 0, gl: 0, gd: 0 };   // g*: การ์ดกาชาไม่ดรอปจากมอน   // d: ดรอปจากรางวัลเคลียร์ดันเจี้ยน (shared/dungeonRewards.ts DG_CARD_DROP) ไม่ใช่ตรงนี้   // n 0.0001 · b 0.0005 · w 0.001 (2026-11-03 ผู้ใช้สั่ง "ยากขึ้น 2 เท่าพอ": มอนทั่วไป ÷2 · บอสแมพ ÷2 · บอสโลกเท่าเดิม · เดิม n 0.0002 b 0.001)

/** ผลรวมของการ์ดหลายใบ */
export function cardModsOf(ids: readonly (string | null | undefined)[]): CardMods {
  const m = emptyCardMods();
  for (const id of ids) { const c = cardDefOf(id); if (c) for (const l of c.fx) applyFxLine(m, l); }
  return m;
}
/** บรรทัด fx ของการ์ดหลายใบที่ applyFxLine ไม่รู้จักแต่ช่องการ์ดกาชารู้จัก (การ์ดบอสดันเจี้ยน: DEF% สะท้อน ลดดาเมจที่ได้รับ ลดคูลดาวน์ ดาเมจคริ ดูดเลือด)
 *  server ใส่ลง GcFx (gcApplyFx) ที่ใช้ระบบเดียวกับการ์ดกาชา/ยันต์ · ไม่มี = [] */
export function cardGcLinesOf(ids: readonly (string | null | undefined)[]): string[] {
  const out: string[] = [];
  for (const id of ids) { const c = cardDefOf(id); if (c) for (const l of c.fx) if (!applyFxLine(emptyCardMods(), l) && gcApplyFx(emptyGcFx(), l)) out.push(l); }
  return out;
}

/** จำนวนช่องการ์ดของอุปกรณ์ 1 ชิ้น (q: 0 ขาว · 4 เขียว · 1 ฟ้า · 2 ม่วง · 3 ส้ม · 5 แดง) · ขาว/เขียว: ครึ่งหนึ่งได้ 1 ช่อง ตามรหัสชิ้น (ชิ้นเดิมได้ผลเดิมเสมอ) */
export function socketCount(_q?: number | null, _instId?: string): number { return 1; }   // แพ็ก blacksmith v2 (ผู้ใช้เลือก 2026-11-01): อุปกรณ์ทุกชิ้นทุกสี 1 ช่อง (เดิมตามสี 0–2 · ของที่ใส่ไว้ 2 ใบ ใบที่ 2 คืนกระเป๋าตอนเข้าเกม)
/** ใส่การ์ดที่ช่างตีบวก: เบี้ย = ดาวการ์ด × ค่านี้ (สำเร็จ 100% · ช่องเต็มต้องถอดก่อน) */
export const CARD_INSERT_BIA_PER_STAR = 20_000;
/** ถอดการ์ด: ใช้ยันต์ถอดการ์ด 1 ใบ ไม่ใช้เบี้ย การ์ดคืนกระเป๋า */
export const UNCARD_ITEM = "yan_uncard";
export const cardInsertCost = (card: string): number => (cardDefOf(card)?.stars ?? 1) * CARD_INSERT_BIA_PER_STAR;
export type CardErrorCode = "DISABLED" | "BAD_REQUEST" | "NOT_FOUND" | "NO_CARD" | "WRONG_SLOT" | "SLOT_FULL" | "NO_SLOT_CARD" | "NO_MONEY" | "NO_UNCARD" | "BUSY" | "SAVE_FAILED" | "BOOK_ONLY" | "GACHA_CARD";
export const CARD_ERROR_TEXT: Readonly<Record<CardErrorCode, string>> = {
  DISABLED: "ระบบการ์ดยังไม่เปิด", BAD_REQUEST: "คำขอไม่ถูกต้อง", NOT_FOUND: "ไม่พบอุปกรณ์ในกระเป๋า", NO_CARD: "ไม่มีการ์ดนี้ในกระเป๋า",
  WRONG_SLOT: "การ์ดนี้ใส่อุปกรณ์ชนิดนี้ไม่ได้", SLOT_FULL: "ชิ้นนี้ใส่การ์ดแล้ว ถอดก่อนถึงใส่ใหม่ได้", NO_SLOT_CARD: "ชิ้นนี้ยังไม่มีการ์ด",
  NO_MONEY: "เบี้ยไม่พอ", NO_UNCARD: "ยันต์ถอดการ์ดไม่พอ", BUSY: "กำลังทำรายการอยู่", SAVE_FAILED: "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง",
  BOOK_ONLY: "การ์ดนี้ยังใส่อุปกรณ์ไม่ได้ ใช้ฝังสมุดได้อย่างเดียว",
  GACHA_CARD: "การ์ดกาชาใส่ที่ช่องการ์ดกาชา (หน้ากาชาการ์ด แท็บค่าพลัง)",
};
/** ชนิดช่องของการ์ด ↔ ช่องสวมใส่ของอุปกรณ์ (shared/equipment.ts SlotKey) */
export const CARD_SLOT_EQUIP: Readonly<Record<CardSlot, readonly string[]>> = {
  weapon: ["weapon"], helm: ["head_top"], armor: ["armor"], cloak: ["garment"], shoes: ["shoes"], acc: ["acc1", "acc2"],
};
export const CARD_SLOT_NAME: Readonly<Record<CardSlot, string>> = { weapon: "อาวุธ", helm: "หมวก", armor: "เสื้อ", cloak: "ผ้าคลุม", shoes: "รองเท้า", acc: "ของประดับ" };
export const ELEMENT_NAME: Readonly<Record<Element, string>> = { fire: "ไฟ", water: "น้ำ", wind: "ลม", earth: "ดิน", light: "แสง", dark: "มืด" };

/** สถานะสมุด (server → client ข้อความ book_state · ส่งตอนเปิดสมุดและหลังทุกคำสั่งของสมุด) */
export interface BookState {
  cards: Record<string, number>;   // การ์ดในกระเป๋า (id → จำนวน) · รวมใบผูกตัวละคร (<id>_cb) แล้ว
  bound?: Record<string, number>;  // ในนั้นเป็นใบผูกตัวละครกี่ใบ (ได้จากแลกผง · ใช้ก่อนใบปกติ)
  seen: string[];                  // การ์ดที่เคยได้ (บันทึกในสมุด)
  equip: { slot: string; inst: string; item: string; q: number; sockets: (string | null)[] }[];   // อุปกรณ์ที่สวมอยู่ + ช่องการ์ด
  wings: { registered: string[]; inBag: string[] };   // ปีก (kind) ที่เก็บเข้าสมุดแล้ว / มีในกระเป๋ายังไม่เก็บ
  bonus: { hp: number; statPct: number };             // โบนัสรวมสมุดปีก
  book?: import("./cardBook").CardBookWire;
  gcEq?: Partial<Record<CardSlot, string>>;   // ช่องการ์ดกาชาของตัวละคร (ช่อง → รหัสไอเทมที่ใส่ · อาจเป็นใบผูก _cb) · ไม่มี = ระบบกาชาการ์ดยังไม่พร้อม           // ฝังสมุด (shared/cardBook.ts) · ไม่มี = ระบบยังไม่พร้อม (ยังไม่รัน migration 0056)
}
