// เทสต์ flag แผนที่โลก (ค่าเริ่มต้น = แบบใหม่ · ?worldmap=0 = แบบเดิม) + ตรวจโครงสร้างไม่ให้มีหน้าต่างแผนที่ซ้อนสองตัว · รัน: node tools/run_test_worldmap_flag.mjs
import { readFileSync } from "node:fs";
import { worldMapEnabled } from "../client/src/ui/worldMapFlag";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);

group("flag: ไม่ใส่ = แบบใหม่ · ?worldmap=0 = แบบเดิม");
{
  ok(worldMapEnabled("") && worldMapEnabled("?") && worldMapEnabled("?hudcard=0") && worldMapEnabled("?x=1&y=2"), "ไม่ใส่ flag = แบบใหม่");
  ok(!worldMapEnabled("?worldmap=0") && !worldMapEnabled("?a=1&worldmap=0") && !worldMapEnabled("worldmap=0"), "worldmap=0 = แบบเดิม (ไม่ว่าอยู่ตำแหน่งไหนของ query)");
  ok(worldMapEnabled("?worldmap=2") && worldMapEnabled("?worldmap=1") && worldMapEnabled("?worldmap="), "worldmap=2 (ค่าเดิมที่เคยใช้) และค่าอื่น = แบบใหม่ ไม่พัง");
  ok(worldMapEnabled("?worldmap=00") && worldMapEnabled("?WORLDMAP=0"), "ปิดด้วย '0' เท่านั้น (ไม่ใช่ 00 / ชื่อพารามิเตอร์ต้องตรงตัวพิมพ์)");
}

group("โครงสร้าง: มีหน้าต่างแผนที่เดียว ไม่ซ้ำปุ่ม/คีย์ M ของเดิม");
{
  const html = readFileSync("client/index.html", "utf8"), main = readFileSync("client/src/main.ts", "utf8");
  const count = (s: string, re: RegExp) => (s.match(re) ?? []).length;
  ok(count(html, /id="map-panel"/g) === 1, "index.html มี #map-panel เดียว", count(html, /id="map-panel"/g));
  ok(count(html, /id="wm-pin"/g) === 1, "จุด 'คุณอยู่ที่นี่' เดิมมีตัวเดียว");
  ok(count(html, /data-panel="map-panel"/g) === 1, "ปุ่มเมนูแผนที่ตัวเดียว");
  ok(count(main, /mountWorldMap\(/g) === 1, "main.ts เรียก mountWorldMap จุดเดียว (ไม่สร้างหน้าต่างใหม่เป็นอีกหน้าต่างแยก)", count(main, /mountWorldMap\(/g));
  ok(count(main, /worldMapEnabled\(location\.search\)/g) === 2 && !/get\("worldmap"\) === "2"/.test(main), "main.ts ใช้ flag ใหม่ (ไม่ค้างเงื่อนไขเก่าที่ต้องใส่ =2)");
  ok(/\bm: "map-panel"/.test(main) && count(main, /toggle\("map-panel"\)/g) >= 1, "คีย์ M และมินิแมพสลับ #map-panel เดิม (ตัวเดียวกับที่หน้าต่างใหม่ใช้)");
  const win = readFileSync("client/src/ui/worldMapWindow.ts", "utf8");
  ok(/WeakMap<HTMLElement, WorldMapApi>/.test(win) && /mounted\.get\(root\)/.test(win), "mountWorldMap กันเรียกซ้ำ (ใช้ตัวเดิม)");
  ok(!/document\.createElement\("section"\)|id = "map-panel"/.test(win), "หน้าต่างใหม่ไม่สร้าง #map-panel ใหม่ (สร้างลงในของเดิม)");
  ok(!/worldmap=2/.test(win + readFileSync("client/src/ui/worldMap.css", "utf8")), "คอมเมนต์ในโค้ดไม่อ้างว่าต้องใส่ ?worldmap=2");
}

console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
