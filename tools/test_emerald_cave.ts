// เทสต์แมพ emerald-cave (เขาหินปูนถ้ำมรกต Lv.45-60 · โล่ง ไม่มีของตั้ง/NPC) ด้วยโค้ดแมพจริงของเกม · ผังจาก tools/assemble_cave.py
import { existsSync } from "node:fs";
import { MAPS, getMap } from "../shared/map";
import { MOBS } from "../shared/game";
import { pathTo } from "../shared/pathfind";
import { ZONE_MAP } from "../shared/worldmap";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
const ID = "emerald-cave";
const M = getMap(ID);

group("ข้อมูลแมพ");
ok(!!MAPS[ID] && M.id === ID && M.name === "เขาหินปูนถ้ำมรกต" && M.W === 64 && M.H === 45, "ลงทะเบียน · ชื่อ · 64×45 (ผังใหม่ของผู้ใช้ 2026-10-11)", [M.id, M.name, M.W, M.H]);
ok(M.props.length === 86 && Object.keys(M.npcPos).join() === "npc_cave_explorer", "ของตกแต่ง 86 ชิ้น (จาก 104: อีก 18 ชิ้นยังไม่มีภาพ) · NPC เควสประจำแมพ 1 ตัว (2026-10-30)", M.props.length);
ok(existsSync("client/public/maps/emerald-cave/ground.webp") && existsSync("client/public/tones/comfort/maps/emerald-cave/ground.webp") && existsSync("client/public/tones/soft/maps/emerald-cave/ground.webp"), "มีภาพพื้นครบ 3 โทน");
ok(M.isWalkable(M.spawn.x, M.spawn.y), "จุดเกิดเดินได้", M.spawn);
ok(ZONE_MAP.cave === ID, "โซน cave บนแผนที่โลกผูกกับแมพนี้");

group("มอน 6 เขต = มอนแมพที่ 5 (Lv.45–60) ตามลำดับเลเวล");
const want: [string, number, number][] = [["cave_bat", 8, 45], ["limestone_spider", 8, 48], ["cave_langur", 6, 51], ["stalagmite_golem", 5, 54], ["hungry_ghost", 5, 57], ["emerald_scorpion", 1, 60]];
ok(Object.keys(M.zones).sort().join() === want.map((w) => w[0]).sort().join(), "เขตมอนเป็น 6 ชนิดนี้เท่านั้น", Object.keys(M.zones));
for (const [id, cnt, lv] of want) {
  const z = M.zones[id], def = MOBS[id];
  ok(!!z && z.count === cnt, `${id} จำนวน ${cnt}`, z);
  ok(!!def && def.level === lv, `${id} Lv.${lv} ตามตารางสมดุล`, def?.level);
  let reach = 0;
  if (z) for (let y = z.y0; y <= z.y1; y++) for (let x = z.x0; x <= z.x1; x++) if (M.isWalkable(x, y) && pathTo(M, M.spawn.x, M.spawn.y, x, y)) reach++;
  ok(reach / cnt >= 4, `${id}: เดินถึง ${reach} ช่อง (≥ 4 ช่องต่อตัว)`);
}
ok(!!MOBS["emerald_scorpion"].boss, "ตัวที่ 6 (พญาแมงป่องมรกต) เป็นบอส");

group("ทางเข้า/ทางออก (ประตูวาป)");
const ex = M.exits;
ok(ex.length === 2, "มี 2 ทางออก", ex);
const se = ex.find((e) => e.to === "peat")!, wst = ex.find((e) => e.to === "rainforest-waterfall")!;
ok(!!se && se.entry === "north" && se.label === "ป่าพรุสวนยาง" && se.x1 === 58 && se.y1 === 37, "ทางออกมุมขวาล่าง → peat entry north", se);
ok(!!wst && wst.entry === "south" && wst.label === "ป่าดิบชื้นน้ำตก" && wst.x0 === 0, "ทางออกตะวันตก → ป่าดิบชื้นน้ำตก (ด่านถัดไป ขอบซ้าย · เปิดแล้ว)", wst);
ok(!!MAPS["rainforest-waterfall"]?.entries.south && MAPS["rainforest-waterfall"].exits.some((e) => e.to === ID && e.entry === "west"), "ป่าดิบชื้นน้ำตกมีจุดเข้า south และทางออกกลับถ้ำ entry west");
const PEAT = getMap("peat");
ok(!!PEAT.entries.north && PEAT.exits.some((e) => e.to === ID && e.entry === "south") && !!M.entries.south, "peat มีทางออก→ถ้ำ และจุดเข้า north · ถ้ำมีจุดเข้า south");
const s0 = M.entryCell("south"), w0 = M.entryCell("west");
ok(M.isWalkable(s0.x, s0.y) && !M.exitAt(s0.x, s0.y), "จุดเข้า south (มาจากป่าพรุ) เดินได้ · ไม่อยู่ในพื้นที่วาป", s0);
ok(M.isWalkable(w0.x, w0.y) && !M.exitAt(w0.x, w0.y), "จุดเข้า west เดินได้ · ไม่อยู่ในพื้นที่วาป", w0);
ex.forEach((e, i) => {
  const cells: { x: number; y: number }[] = [];
  for (let y = e.y0; y <= e.y1; y++) for (let x = e.x0; x <= e.x1; x++) if (M.isWalkable(x, y)) cells.push({ x, y });
  ok(cells.length > 0 && cells.some((c) => !!pathTo(M, s0.x, s0.y, c.x, c.y)), `ทางออก ${e.to}: เดินถึงจากจุดเกิด (A* จริง)`);
  const r = M.exitReach(i);
  ok(r.x1 - r.x0 >= e.x1 - e.x0 && r.y1 - r.y0 >= e.y1 - e.y0, `ทางออก ${e.to}: พื้นที่วาปขยายจากกรอบเดิม (กดง่ายบนมือถือ)`);
});
ok(!!pathTo(M, s0.x, s0.y, w0.x, w0.y), "จุดเข้า west เดินถึงจากจุดเกิด");

group("เดินทั่วแมพได้");
let reach = 0, total = 0;
for (let y = 0; y < M.H; y++) for (let x = 0; x < M.W; x++) if (M.isWalkable(x, y)) { total++; if (pathTo(M, s0.x, s0.y, x, y)) reach++; }
ok(total === 475 && reach === total, `ช่องเดินได้ในเกม ${total} · เดินถึงครบ ${reach} (เกาะเล็กเดินไม่ถึง 85 ช่องในไฟล์ walk ถูกตัดทิ้งโดยเกม)`, { total, reach });

console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
