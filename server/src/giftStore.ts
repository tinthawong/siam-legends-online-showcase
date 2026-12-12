// ส่งของขวัญจากร้านทอง (shared/mallGift.ts): คำสั่งฐานข้อมูลทั้งหมดของฟีเจอร์นี้
// ตาราง mall_gift_log สร้างเองตอนใช้ครั้งแรก (CREATE TABLE IF NOT EXISTS แบบเดียวกับ avatars · ไม่ต้องรัน migration) = บันทึกตรวจสอบทุกครั้งที่ส่ง
// ส่ง = batch เดียว: หักทองผู้ส่ง (เงื่อนไขทุกข้ออยู่ใน WHERE: ทองพอ · เป็นเพื่อนครบวัน · ยังไม่เกินเพดานวันนี้ · ผู้รับยังไม่มี · คำขอนี้ยังไม่เคยสำเร็จ)
//   → mall_log ของผู้ส่ง (product gift:<id> · ยอดทองที่ใช้นับรวมความสำเร็จ "ใช้ทอง" · ไม่ใช่สิทธิ์ซื้อครั้งเดียว) → mall_gift_log → จดหมายของผู้รับ
//   ทุกคำสั่งหลังคำสั่งแรกทำเฉพาะเมื่อคำสั่งก่อนหน้าเปลี่ยนแถวจริง (changes() > 0) · ล้ม/ไม่ผ่าน = ไม่มีอะไรเปลี่ยน
import { MAIL_MAX, MAIL_TTL_MS } from "../../shared/mailConfig";
import { GIFT_DAILY_MAX, GIFT_ENTRIES, GIFT_FRIEND_MIN_MS, giftDayStart, isPermItem, type GiftEntry, type GiftErr } from "../../shared/mallGift";
import type { MallProduct } from "../../shared/mallConfig";
import { deleteMail, hasAttach } from "./mailStore";
import type { PDb, PStmt } from "./premiumStore";

export const GIFT_TABLE_SQL = "CREATE TABLE IF NOT EXISTS mall_gift_log (" +
  "req TEXT PRIMARY KEY, sender_id TEXT NOT NULL, sender_owner TEXT NOT NULL, sender_name TEXT NOT NULL, " +
  "receiver_id TEXT NOT NULL, receiver_owner TEXT NOT NULL, receiver_name TEXT NOT NULL, product TEXT NOT NULL, qty INTEGER NOT NULL, dur INTEGER NOT NULL DEFAULT 0, " +
  "gold INTEGER NOT NULL, items TEXT NOT NULL, message TEXT NOT NULL DEFAULT '', mail_id INTEGER, created_at INTEGER NOT NULL)";
const INDEX_SQL = [
  "CREATE INDEX IF NOT EXISTS idx_mall_gift_sender ON mall_gift_log (sender_id, created_at)",
  "CREATE INDEX IF NOT EXISTS idx_mall_gift_receiver ON mall_gift_log (receiver_owner, product)",
];
let tableOk = false;
/** สร้างตารางถ้ายังไม่มี (ครั้งเดียวต่อโปรเซส) · ล้ม = throw (ผู้เรียกตอบ NOT_READY) */
export async function ensureGiftTable(db: PDb): Promise<void> {
  if (tableOk) return;
  await db.batch([db.prepare(GIFT_TABLE_SQL), ...INDEX_SQL.map((s) => db.prepare(s))]);
  tableOk = true;
}
/** เทสต์: เริ่มฐานใหม่ */
export const _resetGiftTable = () => { tableOk = false; };

/** รหัสเจ้าของของร้านทองของตัวละครผู้รับ (= charOwner ใน mallStore.ts) เป็นนิพจน์ SQL ของ user id ที่ผูกไว้ */
const OWNER_OF = (uidParam: string) => `(SELECT c.user_id || '#' || COALESCE(c.created_at, 0) FROM characters c WHERE c.user_id = ${uidParam})`;
/** นิพจน์ "ผู้รับมีสินค้านี้แล้ว" (ใช้เฉพาะสินค้าครั้งเดียว/ของถาวร): ซื้อเอง (mall_log) · มีคนส่งให้แล้ว (mall_gift_log) · มีไอเทมถาวรในกระเป๋า (แบบปกติหรือ _cb) · ไก่ถาวรใช้แล้ว (quests.roosterPerm)
 *  พารามิเตอร์: ?R = user id ผู้รับ · ?P = id สินค้า */
function ownedExpr(p: MallProduct): string {
  const perm = p.grant.map((g) => g.item).filter(isPermItem);
  const inv = perm.flatMap((i) => [i, `${i}_cb`]).map((i) => `'${i.replace(/'/g, "''")}'`);
  const rooster = p.grant.some((g) => g.item === "rooster_perm");
  return "(EXISTS (SELECT 1 FROM mall_log WHERE user_id = " + OWNER_OF("?R") + " AND product = ?P)" +
    " OR EXISTS (SELECT 1 FROM mall_gift_log WHERE receiver_owner = " + OWNER_OF("?R") + " AND product = ?P)" +
    (inv.length ? ` OR EXISTS (SELECT 1 FROM inventory WHERE user_id = ?R AND item IN (${inv.join(", ")}) AND count > 0)` : "") +
    (rooster ? " OR EXISTS (SELECT 1 FROM characters WHERE user_id = ?R AND json_valid(quests) AND json_extract(quests, '$.roosterPerm') = 1)" : "") + ")";
}
const named = (sql: string, map: Record<string, number>) => sql.replace(/\?([A-Z])\b/g, (_, k: string) => `?${map[k]}`);

export interface GiftInfo { friend: "none" | "new" | "ok"; sent: number; owned: string[]; gold: number; receiverName: string | null }
/** สถานะสำหรับหน้าต่าง/ตรวจก่อนส่ง: ความเป็นเพื่อน · ส่งไปแล้ววันนี้กี่ครั้ง · สินค้าที่ผู้รับมีแล้ว · ทองผู้ส่ง */
export async function giftInfo(db: PDb, senderId: string, receiverId: string, now: number, entries: readonly GiftEntry[] = GIFT_ENTRIES): Promise<GiftInfo> {
  await ensureGiftTable(db);
  const [a, b] = senderId < receiverId ? [senderId, receiverId] : [receiverId, senderId];
  const fr = await db.prepare("SELECT status, accepted_at FROM friendships WHERE a_id = ? AND b_id = ?").bind(a, b).first<{ status: string; accepted_at: number | null }>();
  const friend = !fr || fr.status !== "accepted" ? "none" : (Number(fr.accepted_at) || now) <= now - GIFT_FRIEND_MIN_MS ? "ok" : "new";
  const sent = (await db.prepare("SELECT COUNT(*) AS n FROM mall_gift_log WHERE sender_id = ? AND created_at >= ?").bind(senderId, giftDayStart(now)).first<{ n: number }>())?.n ?? 0;
  const g = await db.prepare("SELECT gold FROM characters WHERE user_id = ?").bind(senderId).first<{ gold: number }>();
  const rc = await db.prepare("SELECT name FROM characters WHERE user_id = ?").bind(receiverId).first<{ name: string }>();
  const owned: string[] = [];
  const seen = new Set<string>();
  for (const e of entries) {
    if (!e.once || seen.has(e.p.id)) continue;
    seen.add(e.p.id);
    const r = await db.prepare(`SELECT ${named(ownedExpr(e.p), { R: 1, P: 2 })} AS x`).bind(receiverId, e.p.id).first<{ x: number }>();
    if (r?.x) owned.push(e.p.id);
  }
  return { friend, sent: Number(sent) || 0, owned, gold: (g?.gold ?? 0) | 0, receiverName: rc?.name ?? null };
}

export interface GiftArgs {
  req: string; senderId: string; senderOwner: string; senderName: string; receiverId: string;
  entry: GiftEntry; qty: number; cost: number; items: { item: string; qty: number }[]; message: string; now: number;
  title: string; body: string;
}
/** คำสั่ง batch ของการส่ง 1 ครั้ง · res[0].changes = 0 = ไม่ผ่านเงื่อนไขใดเงื่อนไขหนึ่ง (ผู้เรียกตรวจซ้ำเพื่อบอกเหตุ) */
export function giftStatements(db: PDb, a: GiftArgs): PStmt[] {
  const [fa, fb] = a.senderId < a.receiverId ? [a.senderId, a.receiverId] : [a.receiverId, a.senderId];
  // ?1 ราคา ?2 ผู้ส่ง ?3 ผู้รับ ?4 friend a ?5 friend b ?6 เส้นตัดวันเป็นเพื่อน ?7 เริ่มวันนี้ ?8 เพดาน/วัน ?9 req ?10 สินค้า
  const owned = a.entry.once ? ` AND NOT ${named(ownedExpr(a.entry.p), { R: 3, P: 10 })}` : "";
  const upd = "UPDATE characters SET gold = gold - ?1 WHERE user_id = ?2 AND gold >= ?1 AND ?2 <> ?3" +
    " AND EXISTS (SELECT 1 FROM characters WHERE user_id = ?3)" +
    " AND EXISTS (SELECT 1 FROM friendships WHERE a_id = ?4 AND b_id = ?5 AND status = 'accepted' AND accepted_at IS NOT NULL AND accepted_at <= ?6)" +
    " AND (SELECT COUNT(*) FROM mall_gift_log WHERE sender_id = ?2 AND created_at >= ?7) < ?8" +
    " AND NOT EXISTS (SELECT 1 FROM mall_gift_log WHERE req = ?9)" + owned;
  const items = JSON.stringify(a.items.map((i) => ({ item: i.item, qty: i.qty })));
  return [
    db.prepare(upd).bind(...[a.cost, a.senderId, a.receiverId, fa, fb, a.now - GIFT_FRIEND_MIN_MS, giftDayStart(a.now), GIFT_DAILY_MAX, a.req, ...(a.entry.once ? [a.entry.p.id] : [])]),
    db.prepare("INSERT INTO mall_log (req, user_id, product, qty, gold, created_at) SELECT ?, ?, ?, ?, ?, ? WHERE changes() > 0").bind(a.req, a.senderOwner, `gift:${a.entry.p.id}`, a.qty, a.cost, a.now),
    db.prepare("INSERT INTO mall_gift_log (req, sender_id, sender_owner, sender_name, receiver_id, receiver_owner, receiver_name, product, qty, dur, gold, items, message, created_at) " +
      `SELECT ?1, ?2, ?3, ?4, ?5, ${OWNER_OF("?5")}, (SELECT name FROM characters WHERE user_id = ?5), ?6, ?7, ?8, ?9, ?10, ?11, ?12 WHERE changes() > 0`)
      .bind(a.req, a.senderId, a.senderOwner, a.senderName, a.receiverId, a.entry.p.id, a.qty, a.entry.dur ?? 0, a.cost, items, a.message, a.now),
    db.prepare("INSERT INTO mail (user_id, tab, title, body, sender, sign, money, items, created_at, expires_at) SELECT ?, 'pl', ?, ?, ?, NULL, 0, ?, ?, ? WHERE changes() > 0")
      .bind(a.receiverId, a.title.slice(0, 80), a.body.slice(0, 4000), a.senderName.slice(0, 40), items, a.now, a.now + MAIL_TTL_MS),
    db.prepare("UPDATE mall_gift_log SET mail_id = last_insert_rowid() WHERE req = ? AND changes() > 0").bind(a.req),
  ];
}
/** คำขอนี้ส่งสำเร็จไปแล้วหรือยัง (ส่งซ้ำ = ตอบผลเดิม ไม่หักซ้ำ) */
export async function giftDone(db: PDb, req: string): Promise<{ product: string; qty: number; receiver_id: string } | null> {
  return db.prepare("SELECT product, qty, receiver_id FROM mall_gift_log WHERE req = ?").bind(req).first<{ product: string; qty: number; receiver_id: string }>();
}
/** กล่องจดหมายผู้รับเกินเพดาน: ลบฉบับเก่าสุดที่ไม่มีของค้างรับ (กติกาเดียวกับ sendMail) */
export async function pruneMailbox(db: PDb, userId: string, now: number): Promise<void> {
  try {
    const c = await db.prepare("SELECT COUNT(*) AS n FROM mail WHERE user_id = ? AND deleted = 0 AND expires_at > ?").bind(userId, now).first<{ n: number }>();
    if ((c?.n ?? 0) <= MAIL_MAX) return;
    const old = await db.prepare("SELECT id, money, items, claimed_at FROM mail WHERE user_id = ? AND deleted = 0 AND expires_at > ? ORDER BY id ASC LIMIT 20").bind(userId, now).all<{ id: number; money: number; items: string | null; claimed_at: number | null }>();
    const x = old.results.find((r) => r.claimed_at != null || !hasAttach(r));
    if (x) await deleteMail(db, userId, [x.id]);
  } catch { /* ไม่ได้ลบ = กล่องเกินชั่วคราว */ }
}
/** เหตุที่ไม่ผ่าน (ตรวจหลัง batch ไม่เปลี่ยนอะไร) */
export function giftFailCode(info: GiftInfo, entry: GiftEntry, cost: number): GiftErr {
  if (info.friend === "none") return "NOT_FRIENDS";
  if (info.friend === "new") return "FRIEND_TOO_NEW";
  if (info.sent >= GIFT_DAILY_MAX) return "DAILY_LIMIT";
  if (entry.once && info.owned.includes(entry.p.id)) return "ALREADY_OWNED";
  if (info.gold < cost) return "NOT_ENOUGH_GOLD";
  return "BUSY";
}
