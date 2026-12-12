// ฝังการ์ดลงสมุดมอน (แพ็ก card_book_embed 2026-11-04) · กติกาล้วน ใช้ร่วม client (แสดง/วางแผนสรุปก่อนยืนยัน) + server (ตัดสินจริง)
// ตัวเลขทั้งหมด: shared/cardBookConfig.ts · สถานะต่อตัวละครเก็บในคอลัมน์ characters.card_book (JSON · migration 0056) → ติดตัวละครตอนสลับช่อง (char_vault)
// ฝังแล้วการ์ดหายจากกระเป๋า ถอนคืนไม่ได้ · ฝังได้เฉพาะการ์ดที่เคยได้ (seen) · การ์ดที่ "ล็อกในสมุด" ไม่ถูกฝัง/ย่อย/ฝังทั้งหมด/ย่อยเกิน
import { CARDS, DUNGEON_PAGE, SPASS_PAGE, boundCardId, type BookTier, type CardDef } from "./cardConfig";
import {
  BOOK_EXP_PER_CARD, BOOK_LEVEL_EXP_MUL, BOOK_LEVEL_HP_EVERY, BOOK_LEVEL_HP_PCT, BOOK_MAX_STAR, DUST_BUY_CARD, DUST_MAX, DUST_PER_CARD, DUST_SHOP,
  NEED_PER_STAR, PAGE_BONUS_CYCLE, PAGE_BONUS_NAME, PAGE_BONUS_STARS, PAGE_TITLE_PREFIX, STAT_PER_STAR, DG_BOOK_STAT, PASS_BOOK_STAT, PASS_PAGE_BONUS, PASS_PAGE_TITLE, type DgBookKey, type PageBonusKind,
} from "./cardBookConfig";
import { GC_PAGE_TITLE, GC_RANKS, GC_RANK_OF, gcEmbedStat, isGcTier, type GcRank } from "./cardGachaConfig";
import HEAVEN_ZONES from "./data/heavenmap-zones.json";

/** การ์ดที่อยู่ในสมุด (CARDS) · ไม่ใช่ CARD_BY_ID ของ cardConfig ที่รวมการ์ดลอยกระทง (EXTRA_CARDS: ฝัง/ย่อย/แลกผง/ล็อกในสมุดไม่ได้ ไม่มีค่าฝัง) */
const CARD_BY_ID: ReadonlyMap<string, CardDef> = new Map(CARDS.map((c) => [c.id, c]));

// ---------- หน้าสมุด ----------
/**
 * key = รหัสหน้าคงที่ (ส่งใน cbook_embed_all / cbook_dust_extra) · หน้าแมพ = ชื่อแมพ · หน้าพิเศษ = WORLD_BOSS_PAGE_KEY / DUNGEON_PAGE_KEY
 * index = ลำดับคงที่ที่ใช้คิดโบนัสหน้า (PAGE_BONUS_CYCLE) และ mapIndex ในสูตรค่าพลัง · ไม่ใช่ลำดับในอาร์เรย์
 *   หน้าแมพ = ลำดับแมพ (0, 1, 2 … ตามลำดับที่แมพปรากฏใน cards.json · แมพใหม่ต่อท้ายเสมอ ค่าของแมพเดิมไม่เลื่อน)
 *   หน้าบอสโลก/ดันเจี้ยน = ค่าตายตัว 15 / 16 (ค่าตอนเปิดสมุด 2026-11-04 · เพิ่มแมพแล้วโบนัสหน้าพิเศษไม่เปลี่ยน)
 */
export interface BookPage { key: string; index: number; name: string; cards: CardDef[]; book: BookKind }
/** หน้านี้แสดงในสมุดไหน (แท็บ): mon = สมุดมอน (แมพโลกมนุษย์ + บอสโลก + ดันเจี้ยน) · heaven = สมุดสวรรค์ (แพ็ก card_book_1203) · gc = สมุดการ์ด (กาชา)
 *  ย้ายแค่ "แสดงในสมุดไหน" · key/index ของหน้าไม่เปลี่ยน (ดาว โบนัสหน้า ฉายา เลเวลสมุด ของผู้เล่นเดิมเหมือนเดิม) · ค่ารวม/เลเวลสมุดนับทุกสมุดรวมกัน */
export type BookKind = "mon" | "heaven" | "gc";
/** ชื่อแมพบนโลกสวรรค์ (shared/data/heavenmap-zones.json) · หน้าแมพที่ชื่ออยู่ในนี้เข้าสมุดสวรรค์เอง (แมพสวรรค์ใหม่ไม่ต้องแก้ทีละแมพ) */
export const HEAVEN_BOOK_MAPS: ReadonlySet<string> = new Set((HEAVEN_ZONES as { zones: { name: string }[] }).zones.map((z) => z.name));
export const WORLD_BOSS_PAGE_KEY = "world_boss";
export const DUNGEON_PAGE_KEY = "dungeon";
/** index คงที่ของหน้าพิเศษ (ห้ามเปลี่ยน: โบนัสหน้าของผู้เล่นจะเปลี่ยนตาม) */
export const WORLD_BOSS_PAGE_INDEX = 15;
export const DUNGEON_PAGE_INDEX = 16;
/** หน้าสมุดตามลำดับแสดง: หน้าแมพตามลำดับแมพ → บอสโลก → ดันเจี้ยน */
/** หน้าการ์ดกาชา (แท็บสมุดการ์ด · 1 ระดับ = 1 หน้า): key gacha_<ระดับ> · index คงที่ 20–24 */
export const GACHA_PAGE_INDEX0 = 20;
/** หน้า Siam Pass (การ์ดรางวัลพาส · Siam Pass ฤดู 2): index คงที่ 25 ต่อจากหน้ากาชา */
export const SPASS_PAGE_KEY = "spass";
export const SPASS_PAGE_INDEX = 25;
export const gachaPageKey = (r: GcRank): string => `gacha_${r}`;
export const isGachaPage = (pg: BookPage | undefined): boolean => !!pg && pg.key.startsWith("gacha_");
export function buildBookPages(cards: readonly CardDef[]): BookPage[] {
  const maps: BookPage[] = [], special = new Map<string, BookPage>(), gacha = new Map<GcRank, BookPage>();
  for (const c of cards) {
    if (isGcTier(c.tier)) {
      const r = GC_RANK_OF[c.tier];
      let g = gacha.get(r);
      if (!g) { g = { key: gachaPageKey(r), index: GACHA_PAGE_INDEX0 + GC_RANKS.indexOf(r), name: c.map, cards: [], book: "gc" }; gacha.set(r, g); }
      g.cards.push(c); continue;
    }
    const sp = c.map === SPASS_PAGE ? SPASS_PAGE_KEY : c.map === DUNGEON_PAGE || c.tier === "d" ? DUNGEON_PAGE_KEY : c.tier === "w" ? WORLD_BOSS_PAGE_KEY : null;
    let g = sp ? special.get(sp) : maps.find((x) => x.name === c.map);
    if (!g) {
      g = { key: sp ?? c.map, index: sp === SPASS_PAGE_KEY ? SPASS_PAGE_INDEX : sp === DUNGEON_PAGE_KEY ? DUNGEON_PAGE_INDEX : sp ? WORLD_BOSS_PAGE_INDEX : maps.length, name: c.map, cards: [], book: sp === SPASS_PAGE_KEY ? "gc" : !sp && HEAVEN_BOOK_MAPS.has(c.map) ? "heaven" : "mon" };   // หน้า Pass อยู่สมุดการ์ด ต่อจากหน้าเทพ (card_book_1203 ข้อ 3)
      if (sp) special.set(sp, g); else maps.push(g);
    }
    g.cards.push(c);
  }
  return [...maps, ...[WORLD_BOSS_PAGE_KEY, DUNGEON_PAGE_KEY, SPASS_PAGE_KEY].flatMap((k) => special.get(k) ?? []), ...GC_RANKS.flatMap((r) => gacha.get(r) ?? [])];
}
export const BOOK_PAGES: readonly BookPage[] = buildBookPages(CARDS);
const PAGE_BY_KEY = new Map<string, BookPage>(BOOK_PAGES.map((p) => [p.key, p]));
/** หน้าจากรหัสหน้า (ไม่มี = undefined) */
export const pageByKey = (key: unknown): BookPage | undefined => (typeof key === "string" ? PAGE_BY_KEY.get(key) : undefined);
const PAGE_OF = new Map<string, BookPage>(BOOK_PAGES.flatMap((p) => p.cards.map((c) => [c.id, p] as const)));
export const pageOfCard = (id: string): BookPage | undefined => PAGE_OF.get(id);
/** หน้าของสมุดนี้ตามลำดับแสดง */
export const pagesOfBook = (book: BookKind, pages: readonly BookPage[] = BOOK_PAGES): BookPage[] => pages.filter((p) => p.book === book);
/** การ์ดใบนี้อยู่ในสมุดไหน (ไม่อยู่ในสมุด = undefined) */
export const bookOfCard = (id: string): BookKind | undefined => PAGE_OF.get(id)?.book;

// ---------- สถานะต่อตัวละคร ----------
export interface CardBookState {
  s: Record<string, number>;   // ดาวที่ฝังแล้ว card id → 1..5
  d: number;                   // ผงการ์ด
  x: number;                   // exp สมุดสะสม (รวมทั้งหมด · เลเวลคิดจากค่านี้)
  l: string[];                 // การ์ดที่ล็อกในสมุด (ไม่ถูกฝัง/ย่อย/ฝังทั้งหมด/ย่อยเกิน · ยังใส่อุปกรณ์/ขายได้)
  c: string[];                 // การ์ดที่ยืนยันการฝังครั้งแรกแล้ว (ครั้งต่อไปไม่ถาม)
  t?: 1;                       // เห็นคำแนะนำครั้งแรกแล้ว
}
export const emptyCardBook = (): CardBookState => ({ s: {}, d: 0, x: 0, l: [], c: [] });
const int0 = (v: unknown, max: number): number => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.min(Math.floor(v), max) : 0);
const idList = (v: unknown): string[] => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string" && CARD_BY_ID.has(x)))] : []);
/** อ่านจากคอลัมน์ (JSON) · ค่าเสีย/การ์ดที่ไม่มีแล้ว = ทิ้ง */
export function parseCardBook(raw: unknown): CardBookState {
  let v: Partial<CardBookState> | null = null;
  try { v = typeof raw === "string" ? JSON.parse(raw) as Partial<CardBookState> : (raw as Partial<CardBookState> | null); } catch { v = null; }
  const out = emptyCardBook();
  if (!v || typeof v !== "object") return out;
  for (const [k, n] of Object.entries(v.s ?? {})) { const st = int0(n, BOOK_MAX_STAR); if (st > 0 && CARD_BY_ID.has(k)) out.s[k] = st; }
  out.d = int0(v.d, DUST_MAX); out.x = int0(v.x, 1e9);
  out.l = idList(v.l); out.c = idList(v.c);
  if (v.t) out.t = 1;
  return out;
}
export const cardBookJson = (s: CardBookState): string => JSON.stringify(s);
/** ส่งให้ client (อยู่ใน book_state.book) */
export interface CardBookWire { s: Record<string, number>; d: number; x: number; l: string[]; c: string[]; t: boolean }
export const cardBookWire = (s: CardBookState): CardBookWire => ({ s: { ...s.s }, d: s.d, x: s.x, l: [...s.l], c: [...s.c], t: !!s.t });

// ---------- ดาว / จำนวนการ์ด ----------
export const bookTierOf = (c: CardDef): BookTier => c.tier;
export const starOf = (s: { s: Record<string, number> }, id: string): number => s.s[id] ?? 0;
/** การ์ดที่ใช้ฝังดาว star+1 (เต็มแล้ว = 0) */
export const needForNext = (tier: BookTier, star: number): number => (star >= BOOK_MAX_STAR ? 0 : NEED_PER_STAR[tier][star] ?? 0);
/** การ์ดที่ยังต้องใช้จากดาวตอนนี้จนถึง ★5 */
export const needToMax = (tier: BookTier, star: number): number => { let n = 0; for (let k = star; k < BOOK_MAX_STAR; k++) n += NEED_PER_STAR[tier][k] ?? 0; return n; };

// ---------- ค่าพลังต่อช่อง ----------
export interface BookStat { hp: number; atk: number; atkPct: number; critPct: number; bossPct: number; hpPct: number; stat: number; matkPct: number; defPct: number; reflect: number; reduce: number; cdr: number }   // hpPct = HP สูงสุด % (การ์ดกาชา · แยกจาก HP บวกตรง) · stat = ทุกสเตตัส +N (สมุดสวรรค์)
//   matkPct = MATK % อย่างเดียว · defPct = DEF % · reflect/reduce/cdr = สะท้อนดาเมจ/ลดดาเมจที่ได้รับ/ลดคูลดาวน์ % (การ์ดบอสดันเจี้ยน DG_BOOK_STAT · แพ็ก card_book_1203)
export const emptyBookStat = (): BookStat => ({ hp: 0, atk: 0, atkPct: 0, critPct: 0, bossPct: 0, hpPct: 0, stat: 0, matkPct: 0, defPct: 0, reflect: 0, reduce: 0, cdr: 0 });
const r2 = (n: number) => Math.round(n * 100) / 100;
/** ค่าพลังของช่องเมื่อฝังถึง star (ค่ารวม ไม่ใช่ขั้นละ) */
export function cardBookStat(c: CardDef, star: number): BookStat {
  const o = emptyBookStat();
  if (star <= 0) return o;
  if (isGcTier(c.tier)) { const g = gcEmbedStat(GC_RANK_OF[c.tier], star); o.atkPct = g.atkPct; o.critPct = g.critPct; o.hpPct = g.hpPct; o.bossPct = g.bossPct; return o; }   // การ์ดกาชา: % ตามระดับ (shared/cardGachaConfig.ts)
  const pg = pageOfCard(c.id), mi = pg?.index ?? 0, n = STAT_PER_STAR.n;
  if (c.tier === "n" || c.tier === "b") {
    const hv = pg?.book === "heaven" ? STAT_PER_STAR.heaven : null;   // สมุดสวรรค์: สูตรแยก แรงกว่าสมุดมอน
    const mul = (c.tier === "b" ? STAT_PER_STAR.b.bossMul : 1) * (hv ? hv.hpAtkMul : 1);
    o.hp = Math.round((n.hpBase + mi * n.hpPerMap) * star * mul);
    o.atk = Math.round((n.atkBase + mi * n.atkPerMap) * star * mul);
    if (hv) {
      o.stat = star * (c.tier === "b" ? hv.statB : hv.statN);
      if (c.tier === "b") o.bossPct = r2(star * hv.bossPctB); else o.atkPct = r2(star * hv.atkPctN);
    }
  } else if (c.tier === "w") { o.atkPct = r2(star * STAT_PER_STAR.w.atkPct); o.critPct = r2(star * STAT_PER_STAR.w.critPct); }
  else if (c.passOnly && PASS_BOOK_STAT[c.id]) { for (const [k, v] of Object.entries(PASS_BOOK_STAT[c.id]) as [DgBookKey, number][]) o[k] = r2(star * v); }   // การ์ดหน้า Pass (card_book_1203 ข้อ 3)
  else if (c.dg && DG_BOOK_STAT[c.dg]) { for (const [k, v] of Object.entries(DG_BOOK_STAT[c.dg]) as [DgBookKey, number][]) o[k] = r2(star * v); }   // การ์ดบอสดันเจี้ยน: ค่ารายใบ (แพ็ก card_book_1203)
  else { o.atkPct = r2(star * STAT_PER_STAR.d.atkPct); o.bossPct = r2(star * STAT_PER_STAR.d.bossPct); }
  return o;
}
/** ข้อความค่าพลัง เช่น "HP +420 · ATK +34" / "ATK +1% · คริ +0.5%" */
export function bookStatText(b: BookStat): string {
  const f = (n: number) => Math.round(n).toLocaleString("en-US"), p = (n: number) => `${r2(n)}%`;
  const out: string[] = [];
  if (b.hp) out.push(`HP +${f(b.hp)}`);
  if (b.stat) out.push(`ทุกสเตตัส +${f(b.stat)}`);
  if (b.hpPct) out.push(`HP สูงสุด +${p(b.hpPct)}`);
  // ATK จากสมุดให้ MATK เท่ากันด้วย (MapRoom: matk += atk · matkPct += atkPct) · แสดงคู่กันให้สายเวทเห็น (ผู้เล่นแจ้ง 2026-11-06 "เห็นมีแต่ได้ atk")
  if (b.atk) out.push(`ATK/MATK +${f(b.atk)}`);
  if (b.atkPct) out.push(`ATK/MATK +${p(b.atkPct)}`);
  if (b.matkPct) out.push(`MATK +${p(b.matkPct)}`);
  if (b.critPct) out.push(`คริ +${p(b.critPct)}`);
  if (b.defPct) out.push(`DEF +${p(b.defPct)}`);
  if (b.bossPct) out.push(`ดาเมจกับบอส +${p(b.bossPct)}`);
  if (b.reflect) out.push(`สะท้อนดาเมจ ${p(b.reflect)}`);
  if (b.reduce) out.push(`ลดดาเมจที่ได้รับ ${p(b.reduce)}`);
  if (b.cdr) out.push(`ลดคูลดาวน์ ${p(b.cdr)}`);
  return out.join(" · ") || "-";
}

// ---------- โบนัสหน้า ----------
export interface PageBonusRow { stars: number; label: string; text: string; got: number; total: number; done: boolean; kind: PageBonusKind | "title"; pct: number; legacy?: boolean }   // legacy = นับจากชุดเดิมของหน้าดันเจี้ยน (DUNGEON_LEGACY_CARDS)
/** หน้าดันเจี้ยนก่อนแพ็ก card_book_1203 มีการ์ด 2 ใบ (เสือ + กระจก) · แพ็กเพิ่มชาละวัน/ปู่ร้อยพระ/อโนดาต แต่สั่ง "ค่าพลังและดาวของผู้เล่นเดิมห้ามหาย"
 *  → โบนัสหน้าดันเจี้ยนแต่ละขั้น (ครบหน้า / ★3 / ★5 ฉายา) ปลดเมื่อถึงเกณฑ์บนหน้าเต็ม 5 ใบ "หรือ" บนชุดเดิม 2 ใบนี้ (เกณฑ์ดาวเดียวกัน)
 *  ชุดเดิมเป็นส่วนหนึ่งของหน้าเต็ม = ผลจริงคือนับแค่ 2 ใบนี้ · ใช้กับทุกคน (ผู้เล่นใหม่ก็ใช้กติกาเดียวกัน) · ความคืบหน้าในสมุดจึงแสดงเป็น x/2 */
export const DUNGEON_LEGACY_CARDS: readonly string[] = ["card_dg_tiger", "card_dg_mirror"];
export const pageTitle = (page: BookPage): string => (page.key === SPASS_PAGE_KEY ? PASS_PAGE_TITLE : isGachaPage(page) ? GC_PAGE_TITLE[page.key.slice(6) as GcRank] ?? page.name : `${PAGE_TITLE_PREFIX}${page.name}`);   // หน้ากาชา: ฉายาตามแพ็ก (นักสะสมสามัญ ฯลฯ)
export function pageBonusOf(page: BookPage, step: 0 | 1 | 2): { kind: PageBonusKind | "title"; pct: number; text: string } {
  if (step === 2) return { kind: "title", pct: 0, text: `ฉายา「${pageTitle(page)}」` };
  const b = page.key === SPASS_PAGE_KEY ? PASS_PAGE_BONUS[step] : PAGE_BONUS_CYCLE[(page.index + step) % PAGE_BONUS_CYCLE.length];   // หน้า Pass: โบนัสตามแพ็ก
  return { kind: b.kind, pct: b.pct, text: `${PAGE_BONUS_NAME[b.kind]} +${b.pct}%` };
}
/** 3 แถวโบนัสของหน้า: ครบหน้า / ครบ ★3 / ครบ ★5 */
export function pageBonusRows(page: BookPage, s: { s: Record<string, number> }): PageBonusRow[] {
  const legacy = page.key === DUNGEON_PAGE_KEY ? page.cards.filter((c) => DUNGEON_LEGACY_CARDS.includes(c.id)) : [];
  const useLegacy = legacy.length === DUNGEON_LEGACY_CARDS.length && legacy.length < page.cards.length;   // ชุดเดิมครบในหน้า (กันกรณีการ์ดเดิมถูกถอด)
  return ([0, 1, 2] as const).map((step) => {
    const need = PAGE_BONUS_STARS[step], b = pageBonusOf(page, step);
    const got = page.cards.filter((c) => starOf(s, c.id) >= need).length, done = page.cards.length > 0 && got === page.cards.length;
    const row = { stars: need, label: step === 0 ? "ครบหน้า" : `ครบ ★${need}`, text: b.text, got, total: page.cards.length, done, kind: b.kind, pct: b.pct };
    if (!useLegacy || done) return row;
    const lg = legacy.filter((c) => starOf(s, c.id) >= need).length;   // หน้าเต็มยังไม่ถึง → ใช้ชุดเดิม (ถึงเกณฑ์ง่ายกว่าเสมอ · แสดง x/2)
    return { ...row, got: lg, total: legacy.length, done: lg === legacy.length, legacy: true };
  });
}

// ---------- เลเวลสมุด ----------
/** exp สมุด → เลเวล (เริ่ม Lv.1 · L → L+1 ใช้ L × 30) */
export function bookLevel(exp: number): { lv: number; cur: number; need: number } {
  let lv = 1, left = Math.max(0, Math.floor(exp));
  while (left >= lv * BOOK_LEVEL_EXP_MUL) { left -= lv * BOOK_LEVEL_EXP_MUL; lv++; }
  return { lv, cur: left, need: lv * BOOK_LEVEL_EXP_MUL };
}
export const bookLevelHpPct = (lv: number): number => Math.floor(lv / BOOK_LEVEL_HP_EVERY) * BOOK_LEVEL_HP_PCT;

// ---------- ค่ารวมทั้งเล่ม (server ใส่เข้าค่าตัวละคร · client โชว์หน้าต่างค่ารวม) ----------
export interface BookTotals extends BookStat {
  lv: number; lvHpPct: number;   // เลเวลสมุด + HP ทั้งหมด +% จากเลเวล
  page: Record<PageBonusKind, number>;   // โบนัสหน้าที่ปลดแล้ว รวมชนิดเดียวกัน (%)
  pageCount: number;   // จำนวนโบนัสหน้าที่ปลด (ไม่นับฉายา)
  titles: string[];    // ฉายาที่ปลดแล้ว (ยังเป็นข้อความ ไม่ผูกระบบฉายา)
}
export function bookTotals(s: CardBookState | { s: Record<string, number>; x: number }): BookTotals {
  const o: BookTotals = { ...emptyBookStat(), lv: 1, lvHpPct: 0, page: { exp: 0, drop: 0, money: 0, hp: 0, atk: 0, def: 0 }, pageCount: 0, titles: [] };
  for (const [id, st] of Object.entries(s.s)) {
    const c = CARD_BY_ID.get(id); if (!c) continue;
    const b = cardBookStat(c, st);
    o.hp += b.hp; o.atk += b.atk; o.atkPct += b.atkPct; o.critPct += b.critPct; o.bossPct += b.bossPct; o.hpPct += b.hpPct; o.stat += b.stat;
    o.matkPct += b.matkPct; o.defPct += b.defPct; o.reflect += b.reflect; o.reduce += b.reduce; o.cdr += b.cdr;
  }
  o.atkPct = r2(o.atkPct); o.critPct = r2(o.critPct); o.bossPct = r2(o.bossPct); o.hpPct = r2(o.hpPct);
  o.matkPct = r2(o.matkPct); o.defPct = r2(o.defPct); o.reflect = r2(o.reflect); o.reduce = r2(o.reduce); o.cdr = r2(o.cdr);
  for (const pg of BOOK_PAGES) for (const r of pageBonusRows(pg, s)) {
    if (!r.done) continue;
    if (r.kind === "title") o.titles.push(pageTitle(pg));
    else { o.page[r.kind] += r.pct; o.pageCount++; }
  }
  const lv = bookLevel(s.x); o.lv = lv.lv; o.lvHpPct = bookLevelHpPct(lv.lv);
  return o;
}
/** ค่าที่ server ใส่เข้าสูตรค่าตัวละคร (สรุปจาก bookTotals) */
export interface BookMods { hp: number; atk: number; hpPct: number; atkPct: number; critPct: number; bossPct: number; defPct: number; expPct: number; dropPct: number; moneyPct: number; stat: number; matkPct: number; reflect: number; reduce: number; cdr: number }   // stat = ทุกสเตตัส +N (สมุดสวรรค์) · matkPct/reflect/reduce/cdr = การ์ดบอสดันเจี้ยน · defPct = โบนัสหน้า DEF + การ์ดดัน DEF
export const NO_BOOK_MODS: BookMods = { hp: 0, atk: 0, hpPct: 0, atkPct: 0, critPct: 0, bossPct: 0, defPct: 0, expPct: 0, dropPct: 0, moneyPct: 0, stat: 0, matkPct: 0, reflect: 0, reduce: 0, cdr: 0 };
export function bookMods(t: BookTotals): BookMods {
  return { hp: t.hp, atk: t.atk, hpPct: r2(t.page.hp + t.lvHpPct + t.hpPct), atkPct: r2(t.atkPct + t.page.atk), critPct: t.critPct, bossPct: t.bossPct, defPct: r2(t.page.def + t.defPct), expPct: t.page.exp, dropPct: t.page.drop, moneyPct: t.page.money, stat: t.stat,
    matkPct: t.matkPct, reflect: t.reflect, reduce: t.reduce, cdr: t.cdr };
}

// ---------- ฝัง / ย่อย / แลก (วางแผนล้วน · server เรียกซ้ำด้วยข้อมูลจริงทุกครั้ง) ----------
export type BookErr = "DISABLED" | "NOT_READY" | "BAD_REQUEST" | "NOT_SEEN" | "LOCKED" | "BAG_LOCKED" | "MAXED" | "NO_CARD" | "NO_DUST" | "NOTHING" | "BUSY" | "SAVE_FAILED";
export const BOOK_ERR_TEXT: Readonly<Record<BookErr, string>> = {
  DISABLED: "ระบบฝังสมุดยังไม่เปิด", NOT_READY: "สมุดยังโหลดไม่เสร็จ ลองใหม่อีกครั้ง", BAD_REQUEST: "คำขอไม่ถูกต้อง",
  NOT_SEEN: "ยังไม่เคยได้การ์ดใบนี้", LOCKED: "การ์ดนี้ล็อกในสมุดอยู่ ปลดล็อกก่อน", BAG_LOCKED: "การ์ดนี้ล็อกอยู่ในกระเป๋า ปลดล็อกในกระเป๋าก่อน", MAXED: "ฝังเต็ม ★5 แล้ว",
  NO_CARD: "การ์ดในกระเป๋าไม่พอ", NO_DUST: "ผงการ์ดไม่พอ", NOTHING: "ไม่มีการ์ดที่ทำได้ในหน้านี้",
  BUSY: "กำลังทำรายการอยู่", SAVE_FAILED: "บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง",
};
/** จำนวนการ์ดตามรหัสปกติ (ผู้เรียกนับรวมใบผูกตัวละครแล้ว · cardTotal ใน shared/cardConfig.ts) */
type Inv = (id: string) => number;
/** การ์ดที่ล็อกในกระเป๋า (QuestLog.locks · ใบปกติหรือใบผูกตัวละคร) = ห้ามฝัง/ย่อย เหมือนล็อกในสมุด · ไม่ส่ง = ไม่มีล็อก */
export type BagLock = (id: string) => boolean;
const NO_BAG_LOCK: BagLock = () => false;
export interface EmbedStep { card: string; from: number; to: number; used: number }
/** ฝัง 1 ขั้นของการ์ดใบนี้ */
export function planEmbed(s: CardBookState, id: string, inv: Inv, seen: (id: string) => boolean, bagLock: BagLock = NO_BAG_LOCK): EmbedStep | BookErr {
  const c = CARD_BY_ID.get(id);
  if (!c) return "BAD_REQUEST";
  if (!seen(id) && inv(id) <= 0) return "NOT_SEEN";
  if (s.l.includes(id)) return "LOCKED";
  if (bagLock(id)) return "BAG_LOCKED";
  const st = starOf(s, id);
  if (st >= BOOK_MAX_STAR) return "MAXED";
  const need = needForNext(c.tier, st);
  if (inv(id) < need) return "NO_CARD";
  return { card: id, from: st, to: st + 1, used: need };
}
/** ฝังทั้งหมดในหน้า: ทุกช่องที่ไม่ล็อก/เคยได้ ไล่ดาวขึ้นจนการ์ดไม่พอ (ช่องละ 1 รายการ from→to) */
export function planEmbedAll(s: CardBookState, page: BookPage, inv: Inv, seen: (id: string) => boolean, bagLock: BagLock = NO_BAG_LOCK): EmbedStep[] {
  const out: EmbedStep[] = [];
  for (const c of page.cards) {
    if (s.l.includes(c.id) || bagLock(c.id) || (!seen(c.id) && inv(c.id) <= 0)) continue;
    const from = starOf(s, c.id);
    let st = from, left = inv(c.id), used = 0;
    while (st < BOOK_MAX_STAR && left >= needForNext(c.tier, st)) { const n = needForNext(c.tier, st); left -= n; used += n; st++; }
    if (st > from) out.push({ card: c.id, from, to: st, used });
  }
  return out;
}
export interface DustStep { card: string; count: number; dust: number; boss: boolean }
/** ย่อยต้องยืนยัน: การ์ดบอส (ทุกระดับที่ไม่ใช่มอนปกติ) · การ์ดกาชาเฉพาะตำนาน/เทพ (แพ็ก card_gacha) */
export const confirmDust = (c: CardDef): boolean => (isGcTier(c.tier) ? c.tier === "gl" || c.tier === "gd" : c.tier !== "n");
/** ย่อยเกิน: เฉพาะการ์ดที่เกินจำนวนที่ยังต้องใช้จนถึง ★5 (ไม่แตะการ์ดที่ยังต้องใช้ · ไม่แตะการ์ดล็อก) */
export function planDustExtra(s: CardBookState, page: BookPage, inv: Inv, bagLock: BagLock = NO_BAG_LOCK): DustStep[] {
  const out: DustStep[] = [];
  for (const c of page.cards) {
    if (s.l.includes(c.id) || bagLock(c.id)) continue;
    const extra = inv(c.id) - needToMax(c.tier, starOf(s, c.id));
    if (extra > 0) out.push({ card: c.id, count: extra, dust: extra * DUST_PER_CARD[c.tier], boss: confirmDust(c) });
  }
  return out;
}
/** ย่อย n ใบ (ย่อยได้ทุกเมื่อ ไม่ต้องรอ ★5) */
export function planDust(s: CardBookState, id: string, n: number, inv: Inv, bagLock: BagLock = NO_BAG_LOCK): DustStep | BookErr {
  const c = CARD_BY_ID.get(id);
  if (!c || !(n >= 1) || !Number.isInteger(n)) return "BAD_REQUEST";
  if (s.l.includes(id)) return "LOCKED";
  if (bagLock(id)) return "BAG_LOCKED";
  if (inv(id) < n) return "NO_CARD";
  return { card: id, count: n, dust: n * DUST_PER_CARD[c.tier], boss: confirmDust(c) };
}
/** สินค้าในร้านแลกผงของหน้านี้: การ์ดในหน้า (★5 แล้วก็แลกได้) + ยันต์ · item = ไอเทมที่ได้จริง (การ์ดที่แลก = แบบผูกตัวละคร <การ์ด>_cb · key = รหัสการ์ดปกติ) */
export interface DustOffer { key: string; kind: "card" | "item"; item: string; cost: number }
export function dustOffers(s: CardBookState, page: BookPage): DustOffer[] {
  return [
    ...page.cards.filter((c) => !c.passOnly).map((c) => ({ key: c.id, kind: "card" as const, item: boundCardId(c.id), cost: DUST_BUY_CARD[c.tier] })),
    ...DUST_SHOP.map((x) => ({ key: x.item, kind: "item" as const, item: x.item, cost: x.cost })),
  ];
}
/** แลก 1 ชิ้น (key = card id ในหน้า หรือ item ของร้าน) */
export function planBuy(s: CardBookState, key: string): DustOffer | BookErr {
  const c = CARD_BY_ID.get(key);
  let o: DustOffer | undefined;
  if (c?.passOnly) return "BAD_REQUEST";   // การ์ด Siam Pass: ได้จากพาสเท่านั้น (แลกผงไม่ได้)
  // ★5 แล้วก็แลกได้ (ผู้เล่นขอ 2026-12-07: เอาไปใส่อุปกรณ์) · ใบผูกตัวละคร ย่อยคืนได้ผงน้อยกว่าราคาแลก จึงไม่เกิดวนผง
  if (c) { o = { key, kind: "card", item: boundCardId(key), cost: DUST_BUY_CARD[c.tier] }; }
  else { const x = DUST_SHOP.find((y) => y.item === key); if (x) o = { key, kind: "item", item: x.item, cost: x.cost }; }
  if (!o) return "BAD_REQUEST";
  if (s.d < o.cost) return "NO_DUST";
  return o;
}

// ---------- ใช้ผลกับสถานะ (server ใช้หลังบันทึกสำเร็จ · client ใช้คิดสรุปล่วงหน้า) ----------
export interface EmbedResult { lvFrom: number; lvTo: number; pagesUnlocked: string[]; exp: number }
/** ใส่ดาวที่ฝังลงสถานะ + exp สมุด + ยืนยันครั้งแรก · คืนเลเวลก่อน/หลัง และโบนัสหน้าที่เพิ่งปลด */
export function applyEmbeds(s: CardBookState, steps: readonly EmbedStep[]): EmbedResult {
  const before = new Set(unlockedKeys(s)), lvFrom = bookLevel(s.x).lv;
  let exp = 0;
  for (const st of steps) {
    const c = CARD_BY_ID.get(st.card); if (!c) continue;
    s.s[st.card] = st.to;
    exp += st.used * BOOK_EXP_PER_CARD[c.tier];
    if (!s.c.includes(st.card)) s.c.push(st.card);
  }
  s.x += exp;
  const pagesUnlocked = unlockedKeys(s).filter((k) => !before.has(k)).map((k) => k.split("|")[1]);
  return { lvFrom, lvTo: bookLevel(s.x).lv, pagesUnlocked, exp };
}
/** โบนัสหน้าที่ปลดแล้ว (คีย์ "<หน้า>#<ขั้น>|<ข้อความ>") */
function unlockedKeys(s: { s: Record<string, number> }): string[] {
  const out: string[] = [];
  for (const pg of BOOK_PAGES) pageBonusRows(pg, s).forEach((r, i) => { if (r.done) out.push(`${pg.key}#${i}|${r.kind === "title" ? `ฉายา「${pageTitle(pg)}」` : r.text}`); });
  return out;
}
export const addDust = (s: CardBookState, n: number): void => { s.d = Math.min(DUST_MAX, s.d + Math.max(0, Math.floor(n))); };

/** การ์ดในหน้านี้ที่ฝังขั้นถัดไปได้ทันที (จุดเขียว "+" / จุดแดงที่คั่นหน้า / จุดแดงปุ่มสมุดบน HUD) */
export const canEmbedCard = (s: CardBookState | CardBookWire, c: CardDef, inv: Inv, seen: (id: string) => boolean, bagLock: BagLock = NO_BAG_LOCK): boolean => {
  const st = starOf(s, c.id);
  return !s.l.includes(c.id) && !bagLock(c.id) && (seen(c.id) || inv(c.id) > 0) && st < BOOK_MAX_STAR && inv(c.id) >= needForNext(c.tier, st);
};
export const pageCanEmbed = (s: CardBookState | CardBookWire, page: BookPage, inv: Inv, seen: (id: string) => boolean, bagLock: BagLock = NO_BAG_LOCK): boolean => page.cards.some((c) => canEmbedCard(s, c, inv, seen, bagLock));
