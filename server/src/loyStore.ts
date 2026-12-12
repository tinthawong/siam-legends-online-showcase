// กิจกรรมลอยกระทง: คำสั่ง D1 (ไม่มีตารางใหม่ · ใช้ mall_log / payments ที่มีอยู่)
// ของที่จำกัด "ต่อบัญชี" (ขีดจำกัดร้านแลก + รับรางวัลโปรเติม) บันทึกใน mall_log ด้วย user_id = "loy:<บัญชี>" (ไม่ชนประวัติร้านทองของตัวละคร ซึ่งใช้ "<บัญชี>#<created_at>")
//   · ร้านแลก: แถวละ 1 ครั้งที่แลก (qty 1) · INSERT เฉพาะเมื่อยอดเดิม + 1 ≤ ขีดจำกัด ในคำสั่งเดียว (กดซ้อน/หลายตัวละครพร้อมกันก็ไม่เกิน)
//   · โปรเติม: req = "loy:top:<บัญชี>:<บาท>" เป็น PRIMARY KEY → รับได้ครั้งเดียวต่อบัญชี (INSERT OR IGNORE · changes = 1 = รับสำเร็จ)
import type { PDb } from "./premiumStore";
import { LOY_TOPUP_FROM, LOY_TOPUP_TO, loyShopProduct, loyTopProduct } from "../../shared/loyEvent";

export const loyAcct = (userId: string): string => `loy:${userId}`;

/** ยอดเติมเงิน (บาท) ของบัญชีในช่วงนับยอดกิจกรรม · นับจาก payments ของ server เท่านั้น */
export async function loyTopupThb(db: PDb, userId: string): Promise<number> {
  const r = await db.prepare("SELECT COALESCE(SUM(thb), 0) AS n FROM payments WHERE user_id = ? AND thb > 0 AND created_at >= ? AND created_at < ?").bind(userId, LOY_TOPUP_FROM, LOY_TOPUP_TO).first<{ n: number }>();
  return Number(r?.n) || 0;
}
/** จำนวนที่แลกต่อรายการร้าน + ขั้นโปรเติมที่รับแล้ว (ของบัญชี) */
export async function loyAcctCounts(db: PDb, userId: string): Promise<{ shop: Record<string, number>; topGot: number[] }> {
  const rows = await db.prepare("SELECT product, SUM(qty) AS n FROM mall_log WHERE user_id = ? GROUP BY product").bind(loyAcct(userId)).all<{ product: string; n: number }>();
  const shop: Record<string, number> = {}, topGot: number[] = [];
  for (const r of rows.results) {
    if (r.product.startsWith("loy_shop_")) shop[r.product.slice(9)] = Number(r.n) || 0;
    else if (r.product.startsWith("loy_top_")) topGot.push(Number(r.product.slice(8)));
  }
  return { shop, topGot };
}
/** บันทึกการแลก 1 ครั้ง ถ้ายังไม่เกินขีดจำกัด · true = บันทึกแล้ว (ให้ของได้) · false = ครบแล้ว/req ซ้ำ */
export async function loyShopRecord(db: PDb, a: { userId: string; req: string; id: string; lim: number; now: number }): Promise<boolean> {
  const acct = loyAcct(a.userId), product = loyShopProduct(a.id);
  const r = await db.batch([db.prepare("INSERT OR IGNORE INTO mall_log (req, user_id, product, qty, gold, created_at) SELECT ?1, ?2, ?3, 1, 0, ?4 WHERE (SELECT COALESCE(SUM(qty), 0) FROM mall_log WHERE user_id = ?2 AND product = ?3) + 1 <= ?5")
    .bind(`loy:shop:${a.userId}:${a.req}`, acct, product, a.now, a.lim)]);
  return (r[0]?.meta?.changes ?? 0) > 0;
}
/** ถอนการบันทึก (ให้ของไม่สำเร็จหลังบันทึกแล้ว) */
export async function loyShopUndo(db: PDb, userId: string, req: string): Promise<void> {
  try { await db.batch([db.prepare("DELETE FROM mall_log WHERE req = ?").bind(`loy:shop:${userId}:${req}`)]); } catch { /* ข้าม */ }
}
/** รับรางวัลโปรเติมขั้นนี้ (ครั้งเดียวต่อบัญชี) · true = รับสำเร็จตอนนี้ */
export async function loyTopClaim(db: PDb, userId: string, baht: number, now: number): Promise<boolean> {
  const r = await db.batch([db.prepare("INSERT OR IGNORE INTO mall_log (req, user_id, product, qty, gold, created_at) VALUES (?, ?, ?, 1, 0, ?)").bind(`loy:top:${userId}:${baht}`, loyAcct(userId), loyTopProduct(baht), now)]);
  return (r[0]?.meta?.changes ?? 0) > 0;
}
