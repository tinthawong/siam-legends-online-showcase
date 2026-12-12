// เขียน D1 ของการคืนชีพด้วยเบี้ย — db.batch เดียว (เหมือน purchaseStatements ของร้านค้า) · ผู้เรียกแตะหน่วยความจำหลังสำเร็จเท่านั้น
import type { D1Like } from "./gearStore";

/** ตั้งเบี้ยเหลือเป็นค่าสัมบูรณ์ (ไม่ติดลบ) — ล้ม = ไม่เปลี่ยนอะไร */
export function reviveStatements(db: D1Like, userId: string, moneyAfter: number) {
  return [db.prepare("UPDATE characters SET money = ? WHERE user_id = ?").bind(moneyAfter, userId)];
}
