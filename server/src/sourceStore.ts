// เขียน D1 ของการซื้อในร้าน (แหล่งได้ของอุปกรณ์) — db.batch เดียว (transaction: ทั้งก้อนหรือไม่ทำเลย)
import type { D1Like, ItemInst } from "./gearStore";

/**
 * ซื้อของ: ตั้งเบี้ยเหลือ (ค่าสัมบูรณ์ เหมือนรีเซ็ตสกิล) + เพิ่ม instance อุปกรณ์เข้ากระเป๋า (slot NULL · รหัสสุ่มที่สร้างล่วงหน้า)
 * ล้มกลางทาง = ย้อนทั้งหมด (เบี้ยไม่หัก ไม่มีไอเทม) · ผู้เรียกแตะหน่วยความจำหลังสำเร็จเท่านั้น
 */
export function purchaseStatements(db: D1Like, userId: string, moneyAfter: number, insts: ItemInst[], now: number) {
  const ins = db.prepare("INSERT INTO item_instances (id, owner_id, item, enhance, slot, created_at, element) VALUES (?, ?, ?, 0, NULL, ?, NULL)");
  return [
    db.prepare("UPDATE characters SET money = ? WHERE user_id = ?").bind(moneyAfter, userId),
    ...insts.map((i) => ins.bind(i.id, userId, i.item, now)),
  ];
}

/** ขายอุปกรณ์ชิ้นเดียว: ตั้งเบี้ยเป็นค่าสัมบูรณ์ + ลบแถว instance ชิ้นนั้น (ของเจ้าของเท่านั้น) ในก้อนเดียว */
export function gearSaleStatements(db: D1Like, userId: string, moneyAfter: number, instId: string) {
  return [
    db.prepare("UPDATE characters SET money = ? WHERE user_id = ?").bind(moneyAfter, userId),
    db.prepare("DELETE FROM item_instances WHERE id = ? AND owner_id = ?").bind(instId, userId),
  ];
}

/**
 * ขายวัตถุดิบมอน: ตั้งเบี้ยเป็นค่าสัมบูรณ์ + ตั้งจำนวนกองของชิ้นนั้นเหลือเท่าใด (SQL เดียวกับ save ปกติ) — db.batch เดียว ล้ม = ไม่เปลี่ยนอะไร
 * ผู้เรียกแตะหน่วยความจำหลังสำเร็จเท่านั้น (เหมือน purchaseStatements)
 */
export function saleStatements(db: D1Like, userId: string, moneyAfter: number, item: string, countAfter: number) {
  return [
    db.prepare("UPDATE characters SET money = ? WHERE user_id = ?").bind(moneyAfter, userId),
    db.prepare("INSERT INTO inventory (user_id, item, count) VALUES (?, ?, ?) ON CONFLICT (user_id, item) DO UPDATE SET count = excluded.count").bind(userId, item, countAfter),
  ];
}
