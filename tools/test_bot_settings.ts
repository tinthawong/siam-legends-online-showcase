// เทสต์ตรรกะตั้งค่าบอทส่วนขยาย (client/src/bot/botSettings.ts)
import { LOOT_KINDS, defaults, kindOf, parse, toWire } from "../client/src/bot/botSettings";
import { ITEMS } from "../shared/items";
let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
ok(JSON.stringify(parse(null)) === JSON.stringify(defaults()) && JSON.stringify(parse("{{bad")) === JSON.stringify(defaults()), "ไม่มี/เสีย = ค่าเริ่มต้น");
const d = defaults(), w0 = toWire(d, 12);
ok(w0.lootKinds === null && w0.radius === 12 && w0.keepMp === 0 && w0.mode === "loot" && !w0.atkAll && !w0.buffOnly && w0.lootOff.length === 0, "ค่าเริ่มต้น → เก็บทุกหมวด (null) · รัศมี 12 · ไม่เก็บ SP", w0);
const e = parse(JSON.stringify({ kinds: { mat: false, use: "x" }, off: ["a", 5, "b"], mode: "exp", atkAll: true, buffOnly: 1, keepMpOn: true, keepMp: 55, limitOn: false }));
ok(e.kinds.mat === false && e.kinds.use === true && e.off.join() === "a,b" && e.mode === "exp" && e.atkAll && !e.buffOnly && e.keepMpOn && e.keepMp === 55 && !e.limitOn, "แยกชนิดทีละช่อง ค่าผิดชนิดถูกทิ้ง", e);
const w = toWire(e, 20);
ok(w.radius === 0 && JSON.stringify(w.lootKinds) === JSON.stringify(["use", "tal", "eq"]) && w.keepMp === 55 && w.mode === "exp", "ปิดจำกัดพื้นที่ → radius 0 · หมวดที่เปิดเป็นรายการ · keepMp ส่งค่า", w);
ok(parse(JSON.stringify({ keepMp: 5 })).keepMp === 30 && parse(JSON.stringify({ keepMp: 95 })).keepMp === 30, "keepMp นอกช่วง 10–90 = ค่าเริ่มต้น");
ok(toWire({ ...d, kinds: { use: false, mat: false, tal: false, eq: false } }, 12).lootKinds!.length === 0, "ปิดทุกหมวด = รายการว่าง (ไม่เก็บอะไร)");
ok(kindOf(ITEMS["potion_red"]) === "use" && kindOf(ITEMS["red_crab_claw"]) === "mat" && kindOf(ITEMS["yantra_fire"]) === "tal" && kindOf(undefined) === "mat", "หมวดของไอเทม ตรงกับฝั่ง server");
ok(Object.values(ITEMS).some((i) => kindOf(i) === "eq") && LOOT_KINDS.length === 4, "มีอุปกรณ์ในหมวด eq");
{   // เลือกสีอุปกรณ์ที่บอทเก็บ (ผู้ใช้สั่ง 2026-10-22: ไม่เก็บขาว เก็บแต่ฟ้า/ม่วง)
  const d = defaults();
  ok(JSON.stringify(toWire(d, 12).lootQs) === "[0,1,2,3,4]", "ค่าเริ่มต้น: ทุกสี (ไม่กรอง)");
  ok(JSON.stringify(toWire({ ...d, colors: [1, 2] }, 12).lootQs) === "[1,2,5]", "เลือกฟ้า+ม่วง → ส่ง [1,2] + แดงเสมอ");
  ok(JSON.stringify(parse(JSON.stringify({ colors: [1, 2, 9, "x"] })).colors) === "[1,2]" && parse(JSON.stringify({ colors: [] })).colors.length === 5, "อ่านค่าที่บันทึก: ตัดค่าเสีย · ว่าง = ทุกสี");
}
{   // โหมดบอทช่อง PK (2026-10-22)
  const d = defaults();
  ok(d.pk === "both" && toWire(d, 12).pk === true && toWire(d, 12).pkOnly === false, "ค่าเริ่มต้น: ทั้งคนและมอน");
  ok(toWire({ ...d, pk: "players" }, 12).pkOnly === true && toWire({ ...d, pk: "mobs" }, 12).pk === false, "ยิงคนอย่างเดียว / ยิงมอนอย่างเดียว");
  ok(parse(JSON.stringify({ pk: false })).pk === "mobs" && parse(JSON.stringify({ pk: true })).pk === "both", "ค่าเก่า true/false อ่านได้");
}
console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
