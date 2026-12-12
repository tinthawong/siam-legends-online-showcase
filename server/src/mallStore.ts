// ร้านทอง: คำสั่ง D1 ทั้งหมด (ตาราง mall_log / mall_state ใน migrations_pending/0024_mall.sql · ยังไม่รัน = loadMall คืน null ทุกอย่างเงียบ)
// ซื้อ = D1 batch เดียว: หักทอง (WHERE gold >= ราคา) → บันทึก mall_log (เฉพาะเมื่อหักสำเร็จ) → ให้ของ/ตั้งบัตร (เฉพาะเมื่อมี mall_log ของคำขอนี้) · ล้ม = ไม่มีอะไรเปลี่ยน
import type { PDb, PStmt } from "./premiumStore";
import { MALL_PRODUCTS } from "../../shared/mallConfig";

const DAILY_IDS = MALL_PRODUCTS.filter((p) => p.daily !== undefined).map((p) => p.id);
/** เที่ยงคืนวันนี้ตามเวลาไทย (ms) */
const thaiDayStart = (now: number) => Math.floor((now + 7 * 3600_000) / 86_400_000) * 86_400_000 - 7 * 3600_000;

export interface MallRow { gold: number; counts: Record<string, number>; cardUntil: number; boostMs: number; giftDay: number }

/** เจ้าของของจากร้านทอง = ตัวละคร (ผู้ใช้สั่ง 2026-10-21: ซื้อแล้วได้เฉพาะตัวที่ซื้อ ตัวอื่นในช่องใช้ไม่ได้ · VIP ด้วย)
 *  รหัส = "<user_id>#<characters.created_at>" (created_at คงที่ตอนสลับช่อง) ใช้แทน user_id ใน mall_log / mall_state / pet_roster / pet_food / pet_account
 *  ทอง (characters.gold) และกระเป๋า (inventory) ยังใช้ user_id จริง · migration 0043 ย้ายของเดิมให้ตัวที่เล่นอยู่ */
export const charOwner = (userId: string, createdAt: number): string => `${userId}#${Number(createdAt) || 0}`;

/** userId = บัญชี (อ่านทอง) · owner = ตัวละคร (charOwner) อ่านประวัติซื้อ/บัตร */
export async function loadMall(db: PDb, userId: string, owner: string): Promise<MallRow | null> {
  try {
    const g = await db.prepare("SELECT gold FROM characters WHERE user_id = ?").bind(userId).first<{ gold: number }>();
    if (!g) return null;
    const rows = await db.prepare("SELECT product, SUM(qty) AS n FROM mall_log WHERE user_id = ? GROUP BY product").bind(owner).all<{ product: string; n: number }>();
    const st = await db.prepare("SELECT card_until, boost_ms, gift_day FROM mall_state WHERE user_id = ?").bind(owner).first<{ card_until: number; boost_ms: number; gift_day: number }>();
    const counts: Record<string, number> = {};
    for (const r of rows.results) counts[r.product] = r.n | 0;
    if (DAILY_IDS.length) {   // สินค้ารายวัน (daily): นับเฉพาะที่ซื้อตั้งแต่เที่ยงคืนวันนี้ (เวลาไทย)
      for (const id of DAILY_IDS) delete counts[id];
      const td = await db.prepare(`SELECT product, SUM(qty) AS n FROM mall_log WHERE user_id = ? AND created_at >= ? AND product IN (${DAILY_IDS.map(() => "?").join(",")}) GROUP BY product`).bind(owner, thaiDayStart(Date.now()), ...DAILY_IDS).all<{ product: string; n: number }>();
      for (const r of td.results) counts[r.product] = r.n | 0;
    }
    return { gold: g.gold | 0, counts, cardUntil: Number(st?.card_until) || 0, boostMs: Number(st?.boost_ms) || 0, giftDay: Number(st?.gift_day) || 0 };
  } catch (e) { console.error("loadMall failed", String(e)); return null; }   // ยังไม่รัน migration / คอลัมน์ gold ไม่มี = ปิดเงียบ ๆ
}

export function buyStatements(db: PDb, a: { userId: string; owner: string; req: string; product: string; qty: number; cost: number; now: number; once: boolean; inv: { item: string; countAfter: number }[]; cardUntilAfter?: number; food?: { id: string; count: number }[] }): PStmt[] {
  const guard = "EXISTS (SELECT 1 FROM mall_log WHERE req = ?)";
  const out: PStmt[] = [
    a.once
      ? db.prepare("UPDATE characters SET gold = gold - ?1 WHERE user_id = ?2 AND gold >= ?1 AND NOT EXISTS (SELECT 1 FROM mall_log WHERE user_id = ?4 AND product = ?3)").bind(a.cost, a.userId, a.product, a.owner)   // ซื้อครั้งเดียว = ต่อตัวละคร
      : db.prepare("UPDATE characters SET gold = gold - ?1 WHERE user_id = ?2 AND gold >= ?1").bind(a.cost, a.userId),
    db.prepare("INSERT INTO mall_log (req, user_id, product, qty, gold, created_at) SELECT ?, ?, ?, ?, ?, ? WHERE changes() > 0").bind(a.req, a.owner, a.product, a.qty, a.cost, a.now),   // ประวัติซื้อของตัวละคร
  ];
  for (const i of a.inv) out.push(db.prepare(`INSERT INTO inventory (user_id, item, count) SELECT ?, ?, ? WHERE ${guard} ON CONFLICT (user_id, item) DO UPDATE SET count = excluded.count`).bind(a.userId, i.item, i.countAfter, a.req));
  for (const f of a.food ?? []) out.push(db.prepare(`INSERT INTO pet_food (user_id, food, count) SELECT ?, ?, ? WHERE ${guard} ON CONFLICT (user_id, food) DO UPDATE SET count = count + excluded.count`).bind(a.owner, f.id, f.count, a.req));   // อาหารสัตว์เข้าคลังอาหารในชุดคำสั่งเดียวกับการหักทอง
  if (a.cardUntilAfter !== undefined) out.push(db.prepare(`INSERT INTO mall_state (user_id, card_until) SELECT ?, ? WHERE ${guard} ON CONFLICT (user_id) DO UPDATE SET card_until = excluded.card_until`).bind(a.owner, a.cardUntilAfter, a.req));
  return out;
}

/** ของขวัญรายวันของบัตร: ตั้ง gift_day = วันนี้ (เฉพาะเมื่อยังไม่เท่า) · คืน true = ได้รับสิทธิ์วันนี้ · userId = เจ้าของบัตร (charOwner) */
export async function claimGiftDay(db: PDb, userId: string, day: number): Promise<boolean> {
  try {
    await db.batch([db.prepare("INSERT OR IGNORE INTO mall_state (user_id) VALUES (?)").bind(userId)]);
    const r = await db.batch([db.prepare("UPDATE mall_state SET gift_day = ?1 WHERE user_id = ?2 AND gift_day <> ?1").bind(day, userId)]);
    return (r[0]?.meta?.changes ?? 0) > 0;
  } catch { return false; }
}
export function inventoryStatements(db: PDb, userId: string, inv: { item: string; countAfter: number }[]): PStmt[] {
  return inv.map((i) => db.prepare("INSERT INTO inventory (user_id, item, count) VALUES (?, ?, ?) ON CONFLICT (user_id, item) DO UPDATE SET count = excluded.count").bind(userId, i.item, i.countAfter));
}
/** เวลาบัตร EXP ที่เหลือ (ms) · userId = เจ้าของ (charOwner) */
export function boostStatement(db: PDb, userId: string, boostMs: number): PStmt {
  return db.prepare("INSERT INTO mall_state (user_id, boost_ms) VALUES (?, ?) ON CONFLICT (user_id) DO UPDATE SET boost_ms = excluded.boost_ms").bind(userId, Math.max(0, Math.floor(boostMs)));
}

// ---------- กาชาปีก (shared/wingGacha.ts · ตาราง wing_gacha migrations/0045) ----------
/** อ่านสถานะกาชาของตัวละคร (owner = charOwner) · ยังไม่มีแถว = null · ยังไม่มีตาราง = throw (ผู้เรียกปิดระบบ) */
export async function wgLoad(db: PDb, owner: string): Promise<string | null> {
  const r = await db.prepare("SELECT state FROM wing_gacha WHERE owner = ?").bind(owner).first<{ state: string }>();
  return r?.state ?? null;
}
/** สุ่ม: D1 batch เดียว — หักทอง (คืนทองระดับที่ครบแล้วในคำสั่งเดียวกัน · WHERE gold >= ราคา) → บันทึก mall_log (เฉพาะเมื่อหักสำเร็จ)
 *  → บันทึกสถานะ + ปีกเต็มใบที่ได้ (เฉพาะเมื่อมี mall_log ของคำขอนี้) · res[0].changes = 0 = ทองไม่พอ */
export function wgPullStatements(db: PDb, a: { userId: string; owner: string; req: string; n: number; cost: number; refund: number; state: string; newWings: string[]; now: number }): PStmt[] {
  const guard = "EXISTS (SELECT 1 FROM mall_log WHERE req = ?)";
  return [
    db.prepare("UPDATE characters SET gold = gold - ?1 + ?3 WHERE user_id = ?2 AND gold >= ?1").bind(a.cost, a.userId, a.refund),
    db.prepare("INSERT INTO mall_log (req, user_id, product, qty, gold, created_at) SELECT ?, ?, 'wing_gacha', ?, ?, ? WHERE changes() > 0").bind(a.req, a.owner, a.n, a.cost - a.refund, a.now),
    db.prepare(`INSERT INTO wing_gacha (owner, state, updated_at) SELECT ?, ?, ? WHERE ${guard} ON CONFLICT (owner) DO UPDATE SET state = excluded.state, updated_at = excluded.updated_at`).bind(a.owner, a.state, a.now, a.req),
    ...a.newWings.map((k) => db.prepare(`INSERT OR IGNORE INTO mall_log (req, user_id, product, qty, gold, created_at) SELECT ?, ?, ?, 1, 0, ? WHERE ${guard}`).bind(`${a.req}:${k}`, a.owner, `gacha_wing_${k}`, a.now, a.req)),
  ];
}
/** สุ่มกาชาด้วยเบี้ย (2026-10-22): เขียนเบี้ยคงเหลือ (ค่าในหน่วยความจำ − ราคา) แล้วบันทึก log/สถานะ/ปีกใหม่ในก้อนเดียว · ไม่แตะทอง */
export function wgBiaPullStatements(db: PDb, a: { userId: string; owner: string; req: string; n: number; moneyAfter: number; state: string; newWings: string[]; now: number }): PStmt[] {
  const guard = "EXISTS (SELECT 1 FROM mall_log WHERE req = ?)";
  return [
    db.prepare("UPDATE characters SET money = ? WHERE user_id = ?").bind(a.moneyAfter, a.userId),
    db.prepare("INSERT INTO mall_log (req, user_id, product, qty, gold, created_at) SELECT ?, ?, 'wing_gacha_bia', ?, 0, ? WHERE changes() > 0").bind(a.req, a.owner, a.n, a.now),
    db.prepare(`INSERT INTO wing_gacha (owner, state, updated_at) SELECT ?, ?, ? WHERE ${guard} ON CONFLICT (owner) DO UPDATE SET state = excluded.state, updated_at = excluded.updated_at`).bind(a.owner, a.state, a.now, a.req),
    ...a.newWings.map((k) => db.prepare(`INSERT OR IGNORE INTO mall_log (req, user_id, product, qty, gold, created_at) SELECT ?, ?, ?, 1, 0, ? WHERE ${guard}`).bind(`${a.req}:${k}`, a.owner, `gacha_wing_${k}`, a.now, a.req)),
  ];
}
/** ประกอบปีก: บันทึกความเป็นเจ้าของ (mall_log) แล้วสถานะ (หักชิ้นส่วน) เฉพาะเมื่อยังไม่มีปีกนี้ · res[0].changes = 0 = มีแล้ว */
export function wgAssembleStatements(db: PDb, a: { owner: string; req: string; kind: string; state: string; now: number }): PStmt[] {
  return [
    db.prepare("INSERT INTO mall_log (req, user_id, product, qty, gold, created_at) SELECT ?1, ?2, ?3, 1, 0, ?4 WHERE NOT EXISTS (SELECT 1 FROM mall_log WHERE user_id = ?2 AND product = ?3)").bind(a.req, a.owner, `gacha_wing_${a.kind}`, a.now),
    db.prepare("INSERT INTO wing_gacha (owner, state, updated_at) SELECT ?, ?, ? WHERE changes() > 0 ON CONFLICT (owner) DO UPDATE SET state = excluded.state, updated_at = excluded.updated_at").bind(a.owner, a.state, a.now),
  ];
}
