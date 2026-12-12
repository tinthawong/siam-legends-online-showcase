// ข่าวแมพ 24 พ.ย. (แพ็ก announce_1124): บนสุด 2 ข่าว · ปุ่มมีตัวฟัง · ข้อความตรงเกม · ไฟล์ภาพครบ
// รัน: node tools/run_test_golden_tree_mobs.mjs แบบเดียวกัน (bundle แล้วรัน)
import { existsSync, readFileSync } from "node:fs";
import ANN from "../shared/data/announcements.json";
import { ANN_EVENTS, goOk, parseNotices } from "../client/src/ui/announceModel";
import { MOBS } from "../shared/game";

let pass = 0, fail = 0;
const ok = (c: boolean, m: string, ...x: unknown[]) => { if (c) pass++; else { fail++; console.log("  ✗", m, ...x); } };
const list = parseNotices(ANN)!;
const i4 = list.findIndex((n) => n.id === "map_heaven4");
ok(i4 > 0 && list[i4 - 1]?.id === "map_heaven5", "ข่าวแมพเรียง heaven-11 ลงมา: ต้นไม้ทองคำ แล้วบึงบัว (announce_1127)", list.slice(0, 15).map((n) => n.id));
const h4 = list[i4], h5 = list.find((n) => n.id === "map_heaven5")!;
ok(goOk(h4) && h4.go!.event === "go-map" && h4.go!.map === "golden-lotus-marsh" && ANN_EVENTS.has("go-map"), "ปุ่มวาปไปบึงบัว (go-map)");
ok(goOk(h5) && h5.go!.event === "go-map" && h5.go!.map === "golden-tree" && h5.go!.label === "วาปไปต้นไม้ทองคำ", "ปุ่มวาปไปต้นไม้ทองคำ (announce_1127)");
const main = readFileSync("client/src/main.ts", "utf8");
ok(main.includes('addEventListener("go-heaven4"') && main.includes("ต้องจุติครั้งที่ 1 ก่อน จึงจะไปบึงบัวมังกรทองได้"), "go-heaven4 มีตัวฟัง + แจ้งจุติ");
ok(!h4.body.includes("แร่รุ้ง") && !h4.body.includes("วันที่เปิด") && h4.body.includes("เปิดให้เล่นแล้ววันนี้!") && h4.isNew === 1, "บึงบัว: ตัดแร่รุ้ง (ไม่ดรอป) · เปิดให้เล่นแล้ว · NEW (announce_1127)");
ok(h5.title.startsWith("แมพใหม่!") && h5.body.includes(MOBS.golden_giant_guardian.name) && !h5.body.includes("รุกขเทพ") && !h5.body.includes("เร็วๆ นี้"), "ต้นไม้ทองคำ: เปิดแล้ว · ชื่อบอสตรงเกม");
ok(h4.title.includes(`Lv.${MOBS.golden_lotus_crab.level} ถึง ${MOBS.dragon_scale_guard.level}`), "เลเวลบึงบัวตรงมอน");
ok(h5.title.includes(`Lv.${MOBS.golden_fruit_squirrel.level} ถึง ${MOBS.golden_giant_guardian.level}`), "เลเวลต้นไม้ทองคำตรงมอน");
for (const n of [h4, h5]) {
  ok(existsSync(`client/public/ui/announce/banners/${n.banner}`), `แบนเนอร์ ${n.banner}`);
  for (const [ic] of [...n.body.matchAll(/<rewards>(.*?)<\/rewards>/g)].flatMap((m) => JSON.parse(m[1]) as [string, string][])) ok(existsSync(`client/public/ui/announce/icons/${ic}.webp`), `ไอคอน ${ic}`);
  ok(!/—/.test(n.title + n.body), `${n.id} ไม่มีขีดยาว`);
}
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
