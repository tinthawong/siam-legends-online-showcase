// ตลาดผู้เล่น: คำสั่ง D1 ทั้งหมด (ตาราง market_* ใน migrations_pending/0025_market.sql · ยังไม่รัน = ทุกฟังก์ชันที่อ่านคืน null ปิดเงียบ ๆ)
// ซื้อ/ลงขาย/ยกเลิก/รับจดหมาย = D1 batch เดียว (ทั้งหมดหรือไม่ทำเลย) · เงื่อนไขที่เช็กกลางทางใช้ "ตัวกันพัง" market_guard (INSERT NULL → ล้ม → batch ย้อนกลับทั้งชุด)
// เงินของผู้เล่นตั้งเป็นค่าสัมบูรณ์จากหน่วยความจำห้อง (แบบเดียวกับร้านค้า/ขายของ) · ผู้ขายได้เงินผ่านจดหมาย (ผู้ขายออฟไลน์ก็ได้ ไม่ต้องแตะเงินคนอื่นตรง ๆ)
import { ENHANCE_MAX } from "../../shared/enhanceConfig";   // เพดานตีบวก (+25) · เดิมตัดที่ +10/+20 ตอนโหลด = ของ +11 ขึ้นไปแสดง/ได้รับเป็น +10
import { ITEMS } from "../../shared/items";
import { entryOf } from "../../shared/itemSources";
import { catOf, MARKET_PAGE_SIZE, sellable } from "../../shared/marketConfig";
import { WEAPON_CLASS_OF } from "../../shared/classConfig";
import type { MarketHistRow, MarketListing, MarketMailRow, MarketMine, MarketQuery, MarketRow } from "../../shared/protocol";
import { rollJson, sanitizeRoll, type GearRoll } from "../../shared/gearRoll";
import type { PDb, PStmt } from "./premiumStore";
import { UPSERT_INST_ROLL_SQL, UPSERT_INST_SQL } from "./gearStore";

export interface GearSnap { item: string; enhance: number; element?: string | null; roll?: GearRoll | null; origin?: string | null; locked?: boolean }   // locked = ล็อกไว้ตอนฝากคลัง (ถอนแล้วได้รหัสชิ้นใหม่ ล็อกตามไป · ผู้เล่นแจ้ง 2026-11-17 ฝาก/ถอนแล้วล็อกหาย ขายได้)
const parseInst = (s: string | null | undefined): GearSnap | null => { try { const o = s ? JSON.parse(s) : null; return o && typeof o.item === "string" ? { item: o.item, enhance: Math.max(0, Math.min(ENHANCE_MAX, Number(o.enhance) || 0)), element: o.element ?? null, roll: o.roll ? sanitizeRoll(o.roll) : null, origin: typeof o.origin === "string" ? o.origin.slice(0, 40) : null, ...(o.locked === true ? { locked: true } : {}) } : null; } catch { return null; } };
const GUARD_IF = (cond: string) => `INSERT INTO market_guard (ok) SELECT NULL WHERE ${cond}`;
export const instJson = (g: GearSnap): string => JSON.stringify({ item: g.item, enhance: g.enhance, element: g.element ?? null, roll: g.roll ?? null, origin: g.origin ?? null, ...(g.locked ? { locked: true } : {}) });

/** ของที่หมดเวลา → ส่งกลับจดหมายผู้ขาย (ของที่เหลือ) + ปิดรายการ · เรียกก่อนอ่านตลาด/จดหมาย · null = ตารางยังไม่มี
 *  + คืนรายการของที่ขายในตลาดไม่ได้แล้ว (returnUnsellable · เว้นช่วงอย่างน้อย UNSELLABLE_SWEEP_MS ต่อโปรเซส) */
export async function expireDue(db: PDb, now: number): Promise<boolean> {
  try {
    await db.batch([
      db.prepare("INSERT INTO market_mail (user_id, kind, item, qty, inst, money, note, created_at) SELECT seller_id, 'return', item, qty, inst, 0, 'หมดเวลาลงขาย', ? FROM market_listings WHERE status = 'active' AND expires_at <= ? AND qty > 0").bind(now, now),
      db.prepare("UPDATE market_listings SET status = 'expired' WHERE status = 'active' AND expires_at <= ?").bind(now),
    ]);
  } catch { return false; }
  if (now - sweepAt >= UNSELLABLE_SWEEP_MS) { sweepAt = now; await returnUnsellable(db, now).catch(() => 0); }
  return true;
}

/** ไอเทมในแคตตาล็อกที่ลงขายตลาดไม่ได้ (sellable() = false เช่น ของถาวรร้านทองที่ผูกตัวละคร 2026-11-05) → ประโยค SQL ซ่อนรายการค้าง
 *  ค่าในประโยคเป็นรหัสจากแคตตาล็อกของเกมเองเท่านั้น (ไม่มีค่าจากผู้เล่น) · ว่าง = "1" */
let HIDE_SQL: string | null = null;
export function hideUnsellableClause(): string {
  if (HIDE_SQL !== null) return HIDE_SQL;
  const ids = Object.keys(ITEMS).filter((k) => !sellable(k)).map((k) => `'${k.replace(/'/g, "''")}'`);
  return (HIDE_SQL = ids.length ? `item NOT IN (${ids.join(",")})` : "1");
}

/** คืนรายการค้างของที่ขายไม่ได้แล้ว: ปิดรายการ (status 'cancelled') + ส่งของที่เหลือกลับจดหมายผู้ขาย (แบบเดียวกับยกเลิก/หมดเวลา)
 *  ทีละรายการ = batch เดียว · UPDATE มีเงื่อนไข status = 'active' + ตัวกันพัง changes() = 0 → หลายโปรเซส/เรียกซ้อนกัน คืนได้ครั้งเดียวต่อรายการ
 *  เฉพาะไอเทมที่ยังอยู่ในแคตตาล็อก (ของที่ถูกลบจากเกมไม่แตะ) · คืนจำนวนรายการที่คืนสำเร็จ */
export const UNSELLABLE_SWEEP_MS = 10 * 60_000;
let sweepAt = -Infinity;
/** เทสต์: ให้รอบถัดไปของ expireDue สแกนทันที */
export const resetUnsellableSweep = () => { sweepAt = -Infinity; };
export async function returnUnsellable(db: PDb, now: number, log: (s: string) => void = (s) => console.info(s)): Promise<number> {
  const items = (await db.prepare("SELECT DISTINCT item FROM market_listings WHERE status = 'active'").all<{ item: string }>()).results.map((r) => r.item).filter((it) => ITEMS[it] && !sellable(it));
  if (!items.length) return 0;
  const rows = (await db.prepare(`SELECT id, item, qty, seller, seller_id FROM market_listings WHERE status = 'active' AND qty > 0 AND item IN (${items.map(() => "?").join(",")}) ORDER BY id`).bind(...items).all<{ id: number; item: string; qty: number; seller: string; seller_id: string }>()).results;
  let n = 0;
  for (const r of rows) {
    try {
      await db.batch([
        db.prepare("UPDATE market_listings SET status = 'cancelled' WHERE id = ? AND status = 'active' AND qty > 0").bind(r.id),
        db.prepare(GUARD_IF("changes() = 0")),
        db.prepare("INSERT INTO market_mail (user_id, kind, item, qty, inst, money, note, created_at) SELECT seller_id, 'return', item, qty, inst, 0, 'ไอเทมนี้ขายในตลาดไม่ได้แล้ว ระบบส่งคืน', ? FROM market_listings WHERE id = ?").bind(now, r.id),
      ]);
      n++;
      log(`[market] คืนของขายไม่ได้ listing=${r.id} item=${r.item} qty=${r.qty} seller=${r.seller} (${r.seller_id.slice(0, 8)})`);
    } catch { /* ถูกซื้อ/ยกเลิก/คืนไปแล้วโดยโปรเซสอื่น = ข้าม */ }
  }
  return n;
}

export async function usedSlots(db: PDb, userId: string, now: number): Promise<number | null> {
  try { const r = await db.prepare("SELECT COUNT(*) AS n FROM market_listings WHERE seller_id = ? AND status = 'active' AND expires_at > ?").bind(userId, now).first<{ n: number }>(); return r?.n ?? 0; } catch { return null; }
}
export async function mailCount(db: PDb, userId: string): Promise<number> {
  try { const r = await db.prepare("SELECT COUNT(*) AS n FROM market_mail WHERE user_id = ? AND claimed = 0").bind(userId).first<{ n: number }>(); return r?.n ?? 0; } catch { return 0; }
}

interface LRow { id: number; kind: string; item: string; qty: number; price: number; seller: string; seller_id: string; expires_at: number; q: number; inst: string | null; status?: string; qty0?: number }
const toListing = (r: LRow, viewer?: string): MarketListing => {
  const g = parseInst(r.inst);
  return { id: r.id, item: r.item, qty: r.qty, price: r.price, seller: r.seller, expiresAt: r.expires_at, q: r.q | 0, ...(viewer && r.seller_id === viewer ? { own: true as const } : {}), ...(g ? { enhance: g.enhance, element: g.element ?? null, roll: g.roll ?? null, origin: g.origin ?? null } : {}) };
};

/** เลเวลที่ใส่ได้ของอุปกรณ์: ต่อระดับ T (ทุกชิ้นใน T เดียวกันเลเวลเท่ากัน · คอลัมน์ tier ของรายการขาย) + ชิ้นที่ไม่มี T (กรองด้วยรหัส) */
let LV_INDEX: { tierLv: Map<string, number>; untiered: { id: string; level: number }[] } | null = null;   // คีย์ "เทียร์|acc" / "เทียร์|gear": เทียร์ใหม่ ประดับเลเวลไม่เท่าชุด (shared/gearTiers.ts)
function lvIndex() {
  if (LV_INDEX) return LV_INDEX;
  const tierLv = new Map<string, number>(), untiered: { id: string; level: number }[] = [];
  for (const id of Object.keys(ITEMS)) {
    const e = entryOf(id); if (!e) continue;
    const t = e.tier && /^T(\d+)$/.test(e.tier) ? Number(/^T(\d+)$/.exec(e.tier)![1]) : 0;
    const k = `${t}|${e.slot === "accessory" ? "acc" : "gear"}`;
    if (t) { if (!tierLv.has(k)) tierLv.set(k, e.level); } else if (/^[a-z0-9_]+$/.test(id)) untiered.push({ id, level: e.level });
  }
  return (LV_INDEX = { tierLv, untiered });
}
/** เงื่อนไข SQL กรองช่วงเลเวล (ค่าในประโยคเป็นตัวเลข/รหัสจากแคตตาล็อกของเกมเองเท่านั้น ไม่มีค่าจากผู้เล่น) · null = ไม่กรอง */
export function levelClause(lvMin: unknown, lvMax: unknown): string | null {
  const ok = (v: unknown) => typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 999;
  if (!ok(lvMin) && !ok(lvMax)) return null;
  const lo = ok(lvMin) ? (lvMin as number) : 1, hi = ok(lvMax) ? (lvMax as number) : 999;
  const { tierLv, untiered } = lvIndex();
  const hit = [...tierLv].filter(([, l]) => l >= lo && l <= hi).map(([k]) => k.split("|") as [string, string]);
  const tiers = (g: string) => hit.filter(([, x]) => x === g).map(([t]) => Number(t));
  const acc = tiers("acc"), gear = tiers("gear");
  const ids = untiered.filter((u) => u.level >= lo && u.level <= hi).map((u) => `'${u.id}'`);
  const parts = ["kind = 'stack'", ...(gear.length ? [`(tier IN (${gear.join(",")}) AND cat <> 'acc')`] : []), ...(acc.length ? [`(tier IN (${acc.join(",")}) AND cat = 'acc')`] : []), ...(ids.length ? [`(COALESCE(tier, 0) = 0 AND item IN (${ids.join(",")}))`] : [])];
  return `(${parts.join(" OR ")})`;
}

/** ค้นหา/เรียกดู: ของซ้อนกองรวมเป็นแถวเดียวต่อชนิด · อุปกรณ์แยกชิ้น · query.item = เปิดดูทุกรายการของชนิดนั้น */
export async function listMarket(db: PDb, qy: MarketQuery, now: number, viewer?: string): Promise<{ rows: MarketRow[]; total: number; page: number; pages: number } | null> {
  const w: string[] = ["status = 'active'", "expires_at > ?", hideUnsellableClause()]; const p: unknown[] = [now];   // ของที่ขายไม่ได้แล้ว = ไม่แสดง/ไม่นับ
  if (qy.item) { w.push("item = ?"); p.push(qy.item); }
  else {
    if (qy.cat && qy.cat !== "all") { w.push("cat = ?"); p.push(qy.cat); }
    let text = (qy.q ?? "").trim().toLowerCase();
    const tm = /(^|\s)t(\d{1,2})(?=\s|$)/.exec(text);   // พิมพ์ "T10" (หรือ "หมวก T10") ในช่องค้นหา = กรองระดับ T นั้น
    if (tm && Number(tm[2]) >= 1 && Number(tm[2]) <= 26) { w.push("(kind = 'stack' OR tier = ?)"); p.push(Number(tm[2])); text = text.replace(tm[0], " ").trim(); }
    if (text) {
      const ids = Object.keys(ITEMS).filter((k) => !ITEMS[k].legacy && ITEMS[k].name.toLowerCase().includes(text)).slice(0, 30);
      if (!ids.length) return { rows: [], total: 0, page: 0, pages: 1 };
      w.push(`item IN (${ids.map(() => "?").join(",")})`); p.push(...ids);
    }
    const rar = (qy.rar ?? []).filter((x) => Number.isInteger(x) && x >= 0 && x <= 5).slice(0, 6);
    if (rar.length) { w.push(`(kind = 'stack' OR q IN (${rar.map(() => "?").join(",")}))`); p.push(...rar); }
    if (Number.isInteger(qy.tier) && qy.tier! >= 1 && qy.tier! <= 26) { w.push("(kind = 'stack' OR tier = ?)"); p.push(qy.tier); }
    if (qy.cls && /^[a-z_]{2,16}$/.test(qy.cls)) { w.push("(kind = 'stack' OR cls = ? OR cls = 'all')"); p.push((WEAPON_CLASS_OF as Record<string, string | undefined>)[qy.cls] ?? qy.cls); }   // หมอผี = อาวุธสายนักบุญ (shared/classConfig.ts WEAPON_CLASS_OF)
    if (qy.el && /^[a-z]{3,8}$/.test(qy.el)) { w.push("(kind = 'stack' OR el = ?)"); p.push(qy.el); }
    const lv = levelClause(qy.lvMin, qy.lvMax); if (lv) w.push(lv);   // ช่วงเลเวลอุปกรณ์ (ผู้ใช้สั่ง 2026-10-17)
  }
  const W = w.join(" AND ");
  // เรียงตามระดับ (T): สูง→ต่ำ / ต่ำ→สูง (กลับด้านกันจริง · ของซ้อนกองไม่มีระดับ = 0: สูง→ต่ำ อยู่ท้าย ต่ำ→สูง อยู่ต้น · แก้ 2026-10-20) แล้วราคาถูกก่อน · ของซ้อนกอง (ไม่มีระดับ = 0) ไปท้ายรายการเสมอ
  const order = qy.sort === "price_desc" ? "price DESC, id DESC" : qy.sort === "time" ? "exp ASC, id ASC" : qy.sort === "new" ? "id DESC"
    : qy.sort === "level_desc" ? "tier DESC, price ASC, id ASC" : qy.sort === "level_asc" ? "tier ASC, price ASC, id ASC" : "price ASC, id ASC";
  const page = Math.max(0, Math.floor(qy.page) || 0);
  try {
    let rows: MarketRow[], total: number;
    if (qy.item) {
      const c = await db.prepare(`SELECT COUNT(*) AS n FROM market_listings WHERE ${W}`).bind(...p).first<{ n: number }>(); total = c?.n ?? 0;
      const r = await db.prepare(`SELECT id, kind, item, qty, price, seller, seller_id, expires_at, q, inst FROM market_listings WHERE ${W} ORDER BY ${qy.sort === "price_desc" ? "price DESC" : "price ASC"}, id ASC LIMIT ? OFFSET ?`).bind(...p, MARKET_PAGE_SIZE, page * MARKET_PAGE_SIZE).all<LRow>();
      rows = r.results.map((x) => ({ kind: "one" as const, l: toListing(x, viewer) }));
    } else {
      const U = `SELECT 'g' AS t, item, MIN(price) AS price, SUM(qty) AS qty, COUNT(DISTINCT seller_id) AS sellers, 0 AS id, MIN(expires_at) AS exp, 0 AS q, '' AS seller, NULL AS inst, 0 AS tier, '' AS sid FROM market_listings WHERE ${W} AND kind = 'stack' GROUP BY item
        UNION ALL SELECT 'o', item, price, qty, 1, id, expires_at, q, seller, inst, COALESCE(tier, 0), seller_id FROM market_listings WHERE ${W} AND kind = 'gear'`;
      const params2 = [...p, ...p];
      const c = await db.prepare(`SELECT COUNT(*) AS n FROM (${U})`).bind(...params2).first<{ n: number }>(); total = c?.n ?? 0;
      const r = await db.prepare(`SELECT * FROM (${U}) ORDER BY ${order} LIMIT ? OFFSET ?`).bind(...params2, MARKET_PAGE_SIZE, page * MARKET_PAGE_SIZE).all<{ t: string; item: string; price: number; qty: number; sellers: number; id: number; exp: number; q: number; seller: string; inst: string | null; sid: string }>();
      rows = r.results.map((x) => x.t === "g" ? { kind: "stack" as const, item: x.item, minPrice: x.price, total: x.qty, sellers: x.sellers } : { kind: "one" as const, l: toListing({ id: x.id, kind: "gear", item: x.item, qty: x.qty, price: x.price, seller: x.seller, seller_id: x.sid, expires_at: x.exp, q: x.q, inst: x.inst }) });
    }
    return { rows, total, page, pages: Math.max(1, Math.ceil(total / MARKET_PAGE_SIZE)) };
  } catch { return null; }
}

/** ตลาดตอนนี้ของไอเทมหนึ่งชนิด: จำนวนที่ขายอยู่/ราคาต่ำสุด/ราคากลาง 7 วัน (จากการซื้อขายจริง · ไม่มี = null ให้ผู้เรียกใช้ราคาอ้างอิง) */
export async function quoteItem(db: PDb, item: string, now: number): Promise<{ listed: number; lowest: number; median: number | null } | null> {
  try {
    const a = await db.prepare(`SELECT COALESCE(SUM(qty), 0) AS n, MIN(price) AS lo FROM market_listings WHERE item = ? AND status = 'active' AND expires_at > ? AND ${hideUnsellableClause()}`).bind(item, now).first<{ n: number; lo: number | null }>();
    const s = await db.prepare("SELECT unit FROM market_sales WHERE item = ? AND created_at > ? ORDER BY unit").bind(item, now - 7 * 86_400_000).all<{ unit: number }>();
    const u = s.results.map((x) => x.unit), median = u.length >= 3 ? u[Math.floor(u.length / 2)] : null;
    return { listed: a?.n ?? 0, lowest: a?.lo ?? 0, median };
  } catch { return null; }
}

export async function myListings(db: PDb, userId: string, now: number): Promise<MarketMine[] | null> {
  try {
    const r = await db.prepare("SELECT id, kind, item, qty, qty0, price, seller, seller_id, expires_at, q, inst, status FROM market_listings WHERE seller_id = ? AND status = 'active' AND expires_at > ? ORDER BY expires_at ASC").bind(userId, now).all<LRow>();
    return r.results.map((x) => ({ ...toListing(x), status: x.status ?? "active", qty0: x.qty0 ?? x.qty }));
  } catch { return null; }
}
export async function listingById(db: PDb, id: number): Promise<(LRow & { cat: string }) | null> {
  try { return await db.prepare("SELECT id, kind, item, cat, qty, qty0, price, seller, seller_id, expires_at, q, inst, status FROM market_listings WHERE id = ?").bind(id).first<LRow & { cat: string }>(); } catch { return null; }
}
export { toListing, parseInst };

interface MRow { id: number; kind: string; item: string | null; qty: number; inst: string | null; money: number; note: string | null; created_at: number }
export async function unclaimedMail(db: PDb, userId: string, limit = 100): Promise<MRow[] | null> {
  try { return (await db.prepare("SELECT id, kind, item, qty, inst, money, note, created_at FROM market_mail WHERE user_id = ? AND claimed = 0 ORDER BY id DESC LIMIT ?").bind(userId, limit).all<MRow>()).results; } catch { return null; }
}
export const mailView = (r: MRow): MarketMailRow => { const g = parseInst(r.inst); return { id: r.id, kind: r.kind, item: r.item, qty: r.qty, money: r.money, note: r.note, at: r.created_at, ...(g ? { enhance: g.enhance, q: g.roll?.q ?? 0 } : {}) }; };

export async function history(db: PDb, userId: string, limit = 50): Promise<MarketHistRow[] | null> {
  try {
    const r = await db.prepare("SELECT s.created_at AS at, s.item AS item, s.qty AS qty, s.unit AS unit, s.buyer_id AS buyer_id, c.name AS other FROM market_sales s LEFT JOIN characters c ON c.user_id = (CASE WHEN s.buyer_id = ?1 THEN s.seller_id ELSE s.buyer_id END) WHERE s.buyer_id = ?1 OR s.seller_id = ?1 ORDER BY s.id DESC LIMIT ?2").bind(userId, limit).all<{ at: number; item: string; qty: number; unit: number; buyer_id: string; other: string | null }>();
    return r.results.map((x) => ({ at: x.at, side: x.buyer_id === userId ? "buy" as const : "sell" as const, item: x.item, qty: x.qty, unit: x.unit, other: x.other ?? "" }));
  } catch { return null; }
}

/** ลงขาย: ตรวจช่อง → หักค่าลงขาย → เอาของออก (ซ้อนกอง = ตั้งจำนวนคงเหลือ · อุปกรณ์ = ลบชิ้น) → เพิ่มรายการ */
export function sellStatements(db: PDb, a: { userId: string; seller: string; kind: "stack" | "gear"; item: string; qty: number; price: number; moneyAfter: number; stackAfter?: number; instId?: string; snap?: GearSnap; q: number; max: number; now: number; expiresAt: number }): PStmt[] {
  const e = entryOf(a.item), cat = catOf(a.item) ?? "mat";
  const tier = e?.tier && /^T(\d+)$/.test(e.tier) ? Number(/^T(\d+)$/.exec(e.tier)![1]) : 0;
  const out: PStmt[] = [
    db.prepare(GUARD_IF("(SELECT COUNT(*) FROM market_listings WHERE seller_id = ? AND status = 'active' AND expires_at > ?) >= ?")).bind(a.userId, a.now, a.max),
    db.prepare("UPDATE characters SET money = ? WHERE user_id = ?").bind(a.moneyAfter, a.userId),
  ];
  if (a.kind === "stack") out.push(db.prepare("INSERT INTO inventory (user_id, item, count) VALUES (?, ?, ?) ON CONFLICT (user_id, item) DO UPDATE SET count = excluded.count").bind(a.userId, a.item, a.stackAfter ?? 0));
  else { out.push(db.prepare("DELETE FROM item_instances WHERE id = ? AND owner_id = ? AND slot IS NULL").bind(a.instId, a.userId)); out.push(db.prepare(GUARD_IF("changes() = 0"))); }
  const snap = a.snap ? instJson(a.snap) : null;
  const el = a.snap?.element ?? null;
  out.push(db.prepare("INSERT INTO market_listings (seller_id, seller, kind, item, cat, qty, qty0, price, inst, q, tier, cls, el, created_at, expires_at, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')")
    .bind(a.userId, a.seller, a.kind, a.item, cat, a.qty, a.qty, a.price, snap, a.q, tier, e?.cls ?? null, el, a.now, a.expiresAt));
  return out;
}

/** ซื้อ: ลดจำนวนรายการ (ต้องยังขายอยู่/ไม่หมดเวลา/ไม่ใช่ของตัวเอง) → หักเบี้ยผู้ซื้อ → จดหมายเงินให้ผู้ขาย (หักภาษีแล้ว) → บันทึกประวัติ → ผู้ซื้อได้ของ */
export function buyStatements(db: PDb, a: { buyerId: string; listing: number; qty: number; unit: number; net: number; tax: number; moneyAfter: number; kind: "stack" | "gear"; item: string; stackAfter?: number; newInstId?: string; snap?: GearSnap | null; now: number }): PStmt[] {
  const out: PStmt[] = [
    db.prepare("UPDATE market_listings SET qty = qty - ?1, status = CASE WHEN qty - ?1 <= 0 THEN 'sold' ELSE status END WHERE id = ?2 AND status = 'active' AND qty >= ?1 AND expires_at > ?3 AND seller_id <> ?4 AND price = ?5").bind(a.qty, a.listing, a.now, a.buyerId, a.unit),
    db.prepare(GUARD_IF("changes() = 0")),
    db.prepare("UPDATE characters SET money = ? WHERE user_id = ?").bind(a.moneyAfter, a.buyerId),
    db.prepare("INSERT INTO market_mail (user_id, kind, item, qty, inst, money, note, created_at) SELECT seller_id, 'sale', item, ?, NULL, ?, ?, ? FROM market_listings WHERE id = ?").bind(a.qty, a.net, `ภาษี ${a.tax}`, a.now, a.listing),
    db.prepare("INSERT INTO market_sales (item, qty, unit, buyer_id, seller_id, created_at) SELECT item, ?, price, ?, seller_id, ? FROM market_listings WHERE id = ?").bind(a.qty, a.buyerId, a.now, a.listing),
  ];
  if (a.kind === "stack") out.push(db.prepare("INSERT INTO inventory (user_id, item, count) VALUES (?, ?, ?) ON CONFLICT (user_id, item) DO UPDATE SET count = excluded.count").bind(a.buyerId, a.item, a.stackAfter ?? 0));
  else out.push(...instInsert(db, a.buyerId, a.newInstId!, a.snap!, a.now));
  return out;
}

/** แถว item_instances ของชิ้นที่ได้มาใหม่ (รหัสใหม่เสมอ ไม่ซ้ำกับของเดิม) */
export function instInsert(db: PDb, userId: string, id: string, g: GearSnap, now: number): PStmt[] {
  const roll = g.roll ? rollJson(g.roll) : null;
  return [roll
    ? db.prepare(UPSERT_INST_ROLL_SQL).bind(id, userId, g.item, g.enhance, null, now, g.element ?? null, roll)
    : db.prepare(UPSERT_INST_SQL).bind(id, userId, g.item, g.enhance, null, now, g.element ?? null)];
}

/** ยกเลิก: ปิดรายการ (ของผู้ขายเอง · ยังขายอยู่) → ส่งของที่เหลือกลับจดหมาย (ค่าลงขายไม่คืน) */
export function cancelStatements(db: PDb, userId: string, listing: number, now: number): PStmt[] {
  return [
    db.prepare("UPDATE market_listings SET status = 'cancelled' WHERE id = ? AND seller_id = ? AND status = 'active' AND qty > 0").bind(listing, userId),
    db.prepare(GUARD_IF("changes() = 0")),
    db.prepare("INSERT INTO market_mail (user_id, kind, item, qty, inst, money, note, created_at) SELECT seller_id, 'return', item, qty, inst, 0, 'ยกเลิกการขาย', ? FROM market_listings WHERE id = ?").bind(now, listing),
  ];
}

/** รับจดหมาย: ปิดจดหมายที่รับ (ต้องยังไม่รับ/เป็นของเรา) → เงิน/ของเข้าตัว */
export function claimStatements(db: PDb, userId: string, mailIds: number[], moneyAfter: number, stacks: { item: string; countAfter: number }[], gears: { id: string; snap: GearSnap }[], now: number): PStmt[] {
  const out: PStmt[] = [];
  for (const id of mailIds) { out.push(db.prepare("UPDATE market_mail SET claimed = 1 WHERE id = ? AND user_id = ? AND claimed = 0").bind(id, userId)); out.push(db.prepare(GUARD_IF("changes() = 0"))); }
  out.push(db.prepare("UPDATE characters SET money = ? WHERE user_id = ?").bind(moneyAfter, userId));
  for (const s of stacks) out.push(db.prepare("INSERT INTO inventory (user_id, item, count) VALUES (?, ?, ?) ON CONFLICT (user_id, item) DO UPDATE SET count = excluded.count").bind(userId, s.item, s.countAfter));
  for (const g of gears) out.push(...instInsert(db, userId, g.id, g.snap, now));
  return out;
}
