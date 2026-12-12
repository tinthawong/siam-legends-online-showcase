// ระบบจดหมาย (ผู้ใช้สั่ง 2026-10-20 · shared/mailConfig.ts · ตาราง mail จาก migrations/0042_mail.sql)
// ฟังก์ชัน D1 ล้วน: อ่านรายการ · ทำเครื่องหมายอ่าน · คำสั่ง batch รับของ/ลบ · ส่งจดหมาย (ให้ระบบ/GM ใช้)
// ไม่มีตาราง (ยังไม่รัน migration) = คืน null → MapRoom แจ้ง NOT_READY ไม่ทำให้เกมพัง
import { ENHANCE_MAX } from "../../shared/enhanceConfig";   // เพดานตีบวก (+25) · เดิมตัดที่ +10/+20 ตอนโหลด = ของ +11 ขึ้นไปแสดง/ได้รับเป็น +10
import { ITEMS } from "../../shared/items";
import { MAIL_MAX, MAIL_TTL_MS, type MailItem, type MailTab, type MailView } from "../../shared/mailConfig";
import type { PDb, PStmt } from "./premiumStore";
import { instInsert, type GearSnap } from "./marketStore";

interface Row { id: number; tab: string; title: string; body: string; sender: string; sign: string | null; money: number; items: string | null; created_at: number; expires_at: number; read_at: number | null; claimed_at: number | null }
const TABS: readonly MailTab[] = ["sys", "rw", "pl"];

/** ของแนบจาก JSON (ไอเทมที่เกมไม่รู้จัก = ทิ้ง · จำนวน 1–9999) */
export function parseItems(raw: string | null): MailItem[] {
  if (!raw) return [];
  try {
    const a = JSON.parse(raw) as unknown;
    if (!Array.isArray(a)) return [];
    return a.flatMap((x): MailItem[] => {
      const o = x as Record<string, unknown>, item = typeof o.item === "string" ? o.item : "", qty = Math.floor(Number(o.qty) || 0);
      if (!ITEMS[item] || qty < 1 || qty > 9999) return [];
      const enh = Math.floor(Number(o.enhance) || 0);
      const q = Math.floor(Number(o.q) || 0);   // คุณภาพอุปกรณ์ที่ทีมงานส่ง (1–5) · รับแล้วสุ่มค่าตามคุณภาพนี้ (MapRoom mail_claim)
      return [{ item, qty, ...(enh > 0 ? { enhance: Math.min(ENHANCE_MAX, enh) } : {}), ...(q >= 1 && q <= 5 ? { q } : {}) }];
    });
  } catch { return []; }
}
export const hasAttach = (r: { money: number; items: string | null }): boolean => (r.money | 0) > 0 || parseItems(r.items).length > 0;
export const toView = (r: Row): MailView => ({
  id: `n${r.id}`, tab: TABS.includes(r.tab as MailTab) ? (r.tab as MailTab) : "sys", title: r.title, from: r.sender, body: r.body, ...(r.sign ? { sign: r.sign } : {}),
  at: r.created_at, exp: r.expires_at, read: r.read_at != null, claimed: r.claimed_at != null || !hasAttach(r), money: r.money | 0, items: parseItems(r.items),
});

const COLS = "id, tab, title, body, sender, sign, money, items, created_at, expires_at, read_at, claimed_at";
/** ฉบับที่มีของค้างรับขึ้นก่อนเสมอ (ตรวจบั๊ก 2026-11-15: เดิมเรียงใหม่→เก่าอย่างเดียว ค้างรับเกิน MAIL_MAX ฉบับ = ฉบับเก่าถูกซ่อนแล้วหายตอนหมดอายุ) */
export async function listMail(db: PDb, userId: string, now: number): Promise<Row[] | null> {
  try { return (await db.prepare(`SELECT ${COLS} FROM mail WHERE user_id = ? AND deleted = 0 AND expires_at > ? ORDER BY (claimed_at IS NULL AND (money > 0 OR (items IS NOT NULL AND items <> '[]'))) DESC, id DESC LIMIT ?`).bind(userId, now, MAIL_MAX).all<Row>()).results; } catch { return null; }
}
export async function mailById(db: PDb, userId: string, id: number, now: number): Promise<Row | null> {
  try { return await db.prepare(`SELECT ${COLS} FROM mail WHERE id = ? AND user_id = ? AND deleted = 0 AND expires_at > ?`).bind(id, userId, now).first<Row>(); } catch { return null; }
}
/** ป้ายแดง: ยังไม่อ่าน หรือมีของค้างรับ */
export async function unreadCount(db: PDb, userId: string, now: number): Promise<number> {
  const rows = await listMail(db, userId, now);
  return rows ? rows.filter((r) => r.read_at == null || (r.claimed_at == null && hasAttach(r))).length : 0;
}
export async function markRead(db: PDb, userId: string, id: number, now: number): Promise<void> {
  try { await db.batch([db.prepare("UPDATE mail SET read_at = ? WHERE id = ? AND user_id = ? AND read_at IS NULL").bind(now, id, userId)]); } catch { /* ไม่มีตาราง */ }
}

/** รับของแนบ (batch เดียว): ปิดจดหมายที่ยังไม่รับ (รับซ้ำ = ทั้ง batch ล้ม) → เบี้ย/ของเข้าตัว */
export function claimStatements(db: PDb, userId: string, ids: number[], moneyAfter: number, stacks: { item: string; countAfter: number }[], gears: { id: string; snap: GearSnap }[], now: number): PStmt[] {
  const out: PStmt[] = [];
  for (const id of ids) {
    out.push(db.prepare("UPDATE mail SET claimed_at = ?, read_at = COALESCE(read_at, ?) WHERE id = ? AND user_id = ? AND claimed_at IS NULL AND deleted = 0").bind(now, now, id, userId));
    out.push(db.prepare("INSERT INTO market_guard (ok) SELECT NULL WHERE changes() = 0"));
  }
  out.push(db.prepare("UPDATE characters SET money = ? WHERE user_id = ?").bind(moneyAfter, userId));
  for (const s of stacks) out.push(db.prepare("INSERT INTO inventory (user_id, item, count) VALUES (?, ?, ?) ON CONFLICT (user_id, item) DO UPDATE SET count = excluded.count").bind(userId, s.item, s.countAfter));
  for (const g of gears) out.push(...instInsert(db, userId, g.id, g.snap, now));
  return out;
}
export async function deleteMail(db: PDb, userId: string, ids: number[]): Promise<number> {
  let n = 0;
  for (const id of ids) {
    try { const r = await db.batch([db.prepare("UPDATE mail SET deleted = 1 WHERE id = ? AND user_id = ? AND deleted = 0").bind(id, userId)]); n += r[0]?.meta?.changes ?? 0; } catch { return n; }
  }
  return n;
}

/** ส่งจดหมาย (ระบบ/รางวัล/GM) · เกินเพดานแล้วลบฉบับเก่าสุดที่ไม่มีของค้างรับ · คืน id หรือ null (ไม่มีตาราง/ล้ม) */
export async function sendMail(db: PDb, userId: string, m: { tab?: MailTab; title: string; body?: string; from?: string; sign?: string; money?: number; items?: MailItem[]; ttlMs?: number }, now: number): Promise<number | null> {
  const items = (m.items ?? []).filter((i) => ITEMS[i.item] && i.qty > 0);
  try {
    const r = await db.batch([db.prepare("INSERT INTO mail (user_id, tab, title, body, sender, sign, money, items, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .bind(userId, m.tab ?? "sys", m.title.slice(0, 80), (m.body ?? "").slice(0, 4000), (m.from ?? "ระบบ").slice(0, 40), m.sign ?? null, Math.max(0, Math.floor(m.money ?? 0)), items.length ? JSON.stringify(items) : null, now, now + (m.ttlMs ?? MAIL_TTL_MS))]);
    const c = await db.prepare("SELECT COUNT(*) AS n FROM mail WHERE user_id = ? AND deleted = 0 AND expires_at > ?").bind(userId, now).first<{ n: number }>();
    if ((c?.n ?? 0) > MAIL_MAX) {   // เกินเพดาน: ลบฉบับเก่าสุดที่ไม่มีของค้างรับ
      const old = await db.prepare(`SELECT ${COLS} FROM mail WHERE user_id = ? AND deleted = 0 AND expires_at > ? ORDER BY id ASC LIMIT 20`).bind(userId, now).all<Row>();
      const x = old.results.find((r) => r.claimed_at != null || !hasAttach(r));
      if (x) await deleteMail(db, userId, [x.id]);
    }
    return (r[0]?.meta as { last_row_id?: number } | undefined)?.last_row_id ?? 0;
  } catch { return null; }
}
