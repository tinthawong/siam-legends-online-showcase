// ทดสอบตรรกะการ์ดตัวละคร (ล้วน ไม่มี DOM) — node tools/run_test_hud_card.mjs
import assert from "node:assert/strict";
import { LOW_HP, NAME_MAX, chooseSize, fmtCoins, graphemes, isLowHp, pct, ratio, trailMode, truncateName } from "../client/src/ui/hudCardLogic";

let n = 0;
const pass = (s: string) => console.log(`PASS ${++n}. ${s}`);

// ---- เปอร์เซ็นต์ HP/SP
assert.equal(pct(0, 100), 0); assert.equal(pct(100, 100), 100); assert.equal(pct(50, 100), 50); assert.equal(pct(79, 79), 100);
assert.equal(pct(150, 100), 100); assert.equal(pct(-5, 100), 0);                 // เกิน/ติดลบ
assert.equal(pct(10, 0), 0); assert.equal(pct(0, 0), 0); assert.equal(pct(10, -3), 0);   // หารศูนย์
assert.equal(pct(NaN, 100), 0); assert.equal(pct(10, NaN), 0); assert.equal(pct(Infinity, 100), 0);
assert.equal(ratio(1, 4), 0.25); assert.equal(ratio(5, 0), 0);
pass("% แถบ: 0 / เต็ม / กลาง · เกิน→100 · ติดลบ→0 · หารศูนย์/NaN/Infinity→0");

// ---- HP ต่ำ (25%)
assert.equal(LOW_HP, 0.25);
assert.equal(isLowHp(24, 100), true); assert.equal(isLowHp(25, 100), false); assert.equal(isLowHp(26, 100), false);
assert.equal(isLowHp(1, 310), true); assert.equal(isLowHp(0, 100), false);       // สลบ (0) ไม่ใช่ "ต่ำ"
assert.equal(isLowHp(10, 0), false); assert.equal(isLowHp(NaN, 100), false); assert.equal(isLowHp(100, 100), false);
assert.equal(isLowHp(29, 100, 0.3), true);                                       // รับเกณฑ์อื่นได้
pass("HP ต่ำ: < 25% จริง (24 ใช่ · 25 ไม่) · สลบ/หารศูนย์/NaN ไม่ใช่ · เต็มไม่ใช่");

// ---- แถบ HP ที่เพิ่งเสีย
assert.equal(trailMode(100, 80), "follow"); assert.equal(trailMode(50, 50), "snap"); assert.equal(trailMode(20, 60), "snap");
pass("แถบเพิ่งเสีย: HP ลด = ค้างแล้วหดตาม · HP เพิ่ม/เท่าเดิม = ตามทันที");

// ---- เหรียญ
assert.equal(fmtCoins(0), "0"); assert.equal(fmtCoins(999), "999"); assert.equal(fmtCoins(1000), "1,000"); assert.equal(fmtCoins(2877), "2,877");
assert.equal(fmtCoins(1234567), "1,234,567"); assert.equal(fmtCoins(-5), "0"); assert.equal(fmtCoins(12.9), "12"); assert.equal(fmtCoins(NaN), "0");
pass("เหรียญ: คอมมาคั่นหลักพัน · ติดลบ→0 · ทศนิยมตัดทิ้ง · NaN→0");

// ---- เลือกขนาดการ์ด
const E = (device: "mobile" | "desktop", width: number, height: number) => chooseSize({ device, width, height });
assert.equal(E("desktop", 1917, 910), "full"); assert.equal(E("desktop", 900, 560), "full"); assert.equal(E("desktop", 899, 700), "compact");
assert.equal(E("desktop", 1200, 559), "compact"); assert.equal(E("mobile", 390, 844), "compact"); assert.equal(E("mobile", 360, 740), "compact");
assert.equal(E("mobile", 844, 390), "mini"); assert.equal(E("mobile", 667, 375), "mini"); assert.equal(E("desktop", 1200, 450), "mini");
assert.equal(E("mobile", 1024, 768), "compact");                                  // แท็บเล็ตใช้นิ้ว ไม่ใช่เต็ม
pass("เลือกขนาด: คอม ≥ 900×560 = เต็ม · มือถือแนวตั้ง/หน้าต่างเล็ก = กะทัดรัด · สูง ≤ 450 = มินิ");

// ---- ตัดชื่อยาว (ไทยผสมอังกฤษ ไม่ตัดกลางสระ/วรรณยุกต์)
const startsBad = (g: string) => /^[\p{M}ำ]/u.test(g);
const names = ["ผู้พิทักษ์แห่งสยามประเทศไทย", "Siam_ไทยแลนด์99", "นักรบเมืองหลวงกรุงเทพมหานคร", "กำนันผู้ใหญ่บ้านหนองจอก", "Lotus_Fairy_Warrior_99", "ตัวเทสครับผม"];
for (const nm of names) for (const max of [1, 2, 5, 8, 10, 14, 16]) {
  const t = truncateName(nm, max), g = graphemes(t.replace(/…$/, ""));
  assert.ok(graphemes(t).length <= max, `${nm}/${max}`);
  assert.ok(g.every((x) => !startsBad(x)), `ขึ้นต้นด้วยเครื่องหมายผสม: ${nm}/${max} → ${t}`);
  assert.ok(nm.startsWith(t.replace(/…$/, "")), `ไม่ใช่คำนำหน้า: ${nm}/${max}`);
  if (graphemes(nm).length <= max) assert.equal(t, nm); else assert.ok(t.endsWith("…"));
}
assert.equal(truncateName("ab", 2), "ab"); assert.equal(truncateName("abc", 2), "a…"); assert.equal(truncateName("abc", 0), "");
assert.equal(graphemes("กำ").length, 1); assert.equal(graphemes("ที่").length, 1); assert.equal(graphemes("ปู่").length, 1);   // สระ/วรรณยุกต์ติดตัวอักษร
assert.ok(NAME_MAX.mini < NAME_MAX.compact && NAME_MAX.compact <= NAME_MAX.full);
pass("ตัดชื่อยาว: ไทย/อังกฤษ/ผสม · ไม่ตัดกลางสระ-วรรณยุกต์ · ไม่เกินจำนวนที่กำหนด · ใส่ … เฉพาะตอนตัด");

console.log(`\nผ่านทั้งหมด ${n} กลุ่ม`);
