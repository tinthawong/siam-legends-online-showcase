// เทสต์ขยายช่องกระเป๋าร้านทอง (+10 ช่อง 100 ทอง · ผู้ใช้สั่ง 2026-10-21)
// รัน: node <runt.mjs> tools/test_bag_slots.ts
import { BAG_SLOT_PRODUCT, GEAR_BAG_MAX, VIP_BAG_BONUS, gearBagMax } from "../shared/bagLimit";
import { mallProductById, planMallBuy } from "../shared/mallConfig";
let pass = 0, fail = 0;
const ok = (c: boolean, name: string, ...x: unknown[]) => { if (c) pass++; else { fail++; console.log("  ✗", name, ...x); } };
const prod = mallProductById(BAG_SLOT_PRODUCT);
ok(!!prod && prod.price === 100 && !prod.once && !prod.soon && prod.grant.length === 0, "สินค้า bag10 ราคา 100 ซื้อซ้ำได้", prod);
const plan = planMallBuy({ product: BAG_SLOT_PRODUCT, qty: 1, dur: undefined, gold: 100, counts: { [BAG_SLOT_PRODUCT]: 7 } });
ok(plan.ok && plan.cost === 100, "ซื้อได้แม้ซื้อมาแล้วหลายชุด (ไม่จำกัด)", plan);
ok(!planMallBuy({ product: BAG_SLOT_PRODUCT, qty: 1, dur: undefined, gold: 99, counts: {} }).ok, "ทองไม่พอ = ซื้อไม่ได้");
ok(gearBagMax(false) === GEAR_BAG_MAX && gearBagMax(false, 3) === GEAR_BAG_MAX + 30, "ไม่มี VIP: 100 + 10/ชุด");
ok(gearBagMax(true, 2) === GEAR_BAG_MAX + VIP_BAG_BONUS + 20, "VIP + ชุดที่ซื้อ บวกกัน");
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
