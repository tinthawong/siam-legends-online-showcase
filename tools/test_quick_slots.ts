// เทสต์ตรรกะ hotkey ยา (ตั้งยาให้ปุ่มยาเลือด Q / ปุ่มยา SP E ที่มีอยู่แล้ว): ชนิดยา · โหลด · ตั้ง · ยาใหญ่
import { itemOfBagKey, parseSlots, slotOfItem, withItem, hotkeyable } from "../client/src/ui/quickSlots";
import { potionSlots, tryUsePotion, type PotionState } from "../client/src/ui/skillBarModel";
let pass = 0, fail = 0;
const ok = (c: boolean, n: string, i?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", n, i ?? ""); } };
ok(slotOfItem("potion_red") === "hp" && slotOfItem("potion_red_big") === "hp", "ยาเลือด (รวมยาแดงใหญ่) → ปุ่ม hp");
ok(slotOfItem("potion_sky") === "sp" && slotOfItem("potion_sky_big") === "sp", "ยา SP (รวมยาฟ้าใหญ่) → ปุ่ม sp");
ok(slotOfItem("nope") === null && slotOfItem("crab_claw") === null && !hotkeyable("crab_claw"), "ของที่ไม่ใช่ยา/ไม่มีอยู่ ใส่ไม่ได้");
const d = parseSlots(null);
ok(d.hp === "potion_red" && d.sp === "potion_sky", "ไม่มีข้อมูล = ยาแดง/ยาฟ้าเดิม", d);
ok(parseSlots("{bad").hp === "potion_red", "ข้อมูลเสีย = ค่าเดิม");
ok(parseSlots('{"hp":"potion_sky","sp":"potion_sky_big"}').hp === "potion_red" && parseSlots('{"hp":"potion_sky","sp":"potion_sky_big"}').sp === "potion_sky_big", "ยาผิดชนิดต่อปุ่ม = ใช้ค่าเดิมของปุ่มนั้น");
const a = withItem(d, "potion_red_big");
ok(a.hp === "potion_red_big" && a.sp === "potion_sky", "ตั้งยาแดงใหญ่ → เปลี่ยนเฉพาะปุ่มเลือด (ไม่เกิดปุ่มที่สอง)", a);
ok(withItem(a, "crab_claw") === a, "ของที่ไม่ใช่ยา = ไม่เปลี่ยน");
ok(itemOfBagKey("potion_red") === "potion_red" && itemOfBagKey("sword#12") === "sword" && itemOfBagKey(undefined) === null, "key ช่องกระเป๋า → ชนิดไอเทม");
// โมเดลปุ่มยาใช้ยาที่ตั้ง
const st: PotionState = { count: (i) => (i === "potion_red_big" ? 3 : 0), hp: 10, maxHp: 100, sp: 5, maxSp: 5, now: 0, readyAt: 0 };
const socks = [{ item: a.hp, gauge: "hp" as const }, { item: a.sp, gauge: "sp" as const }];
ok(potionSlots(st, socks)[0].item === "potion_red_big" && potionSlots(st, socks)[0].count === 3, "ปุ่มยาเลือดแสดงยาแดงใหญ่และจำนวน");
const u = tryUsePotion(0, st, socks);
ok(u.send === true && u.item === "potion_red_big", "กดปุ่มยาเลือด = ส่งใช้ยาแดงใหญ่", u);
ok(tryUsePotion(0, st).send === false, "ค่าเริ่มต้น (ยาแดง) ไม่มีของ = ไม่ส่ง");
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
