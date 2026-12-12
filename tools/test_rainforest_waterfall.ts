// เทสต์แมพ rainforest-waterfall (ป่าดิบชื้นน้ำตก Lv.60-80 · แมพที่ 6 · โล่ง ไม่มีของตั้ง/NPC) ผังจาก tools/assemble_waterfall.py
import { existsSync } from "node:fs";
import { MAPS, getMap, PROP_SET_OF } from "../shared/map";
import { MOBS } from "../shared/game";
import { pathTo } from "../shared/pathfind";
import { ZONE_MAP } from "../shared/worldmap";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
const ID = "rainforest-waterfall";
const M = getMap(ID);

group("ข้อมูลแมพ");
ok(!!MAPS[ID] && M.id === ID && M.name === "ป่าดิบชื้นน้ำตก" && M.W === 64 && M.H === 45, "ลงทะเบียน · ชื่อ · 64×45 (ผัง v2)", [M.id, M.name, M.W, M.H]);
ok(M.props.length === 153 && Object.keys(M.npcPos).join() === "npc_forest_keeper", "ของตกแต่ง 153 ชิ้น (จาก 250 ในผัง: อีก 97 ชิ้น 24 ชนิดยังไม่มีภาพในเกม) · NPC เควสประจำแมพ 1 ตัว (2026-10-30)", M.props.length);
ok(M.props.every((p) => !!PROP_SET_OF[p.kind]), "ของตกแต่งทุกชิ้นมีภาพในชุด prop ของเกม");
ok(["", "tones/comfort/", "tones/soft/"].every((d) => existsSync(`client/public/${d}maps/${ID}/ground.webp`)), "มีภาพพื้นครบ 3 โทน");
ok(M.isWalkable(M.spawn.x, M.spawn.y), "จุดเกิดเดินได้", M.spawn);
ok(ZONE_MAP.fall === ID, "โซน fall บนแผนที่โลกผูกกับแมพนี้");

group("มอน 6 เขต = มอนแมพที่ 6 (Lv.60–80) ตามลำดับเลเวล");
const want: [string, number, number][] = [["forest_leech", 8, 60], ["poison_butterfly", 8, 64], ["pig_tailed_macaque", 6, 68], ["leopard", 5, 72], ["gaur", 5, 76], ["musth_elephant", 1, 80]];
ok(Object.keys(M.zones).sort().join() === want.map((w) => w[0]).sort().join(), "เขตมอนเป็น 6 ชนิดนี้เท่านั้น", Object.keys(M.zones));
for (const [id, cnt, lv] of want) {
  const z = M.zones[id], def = MOBS[id];
  ok(!!z && z.count === cnt, `${id} จำนวน ${cnt}`, z);
  ok(!!def && def.level === lv, `${id} Lv.${lv} ตามตารางสมดุล`, def?.level);
  let reach = 0;
  if (z) for (let y = z.y0; y <= z.y1; y++) for (let x = z.x0; x <= z.x1; x++) if (M.isWalkable(x, y) && pathTo(M, M.spawn.x, M.spawn.y, x, y)) reach++;
  ok(reach / cnt >= 4, `${id}: เดินถึง ${reach} ช่อง (≥ 4 ช่องต่อตัว)`);
}
ok(!!MOBS["musth_elephant"].boss, "ตัวที่ 6 (พลายคลั่ง) เป็นบอส");

group("ทางเข้า/ทางออก (ประตูวาป)");
const ex = M.exits;
const se = ex.find((e) => e.to === "emerald-cave")!, wst = ex.find((e) => e.to === "red-field")!;
ok(ex.length === 2 && !!se && se.entry === "west" && se.label === "ถ้ำมรกต", "ทางออกมุมขวาล่าง → emerald-cave entry west", ex);
ok(!!wst && wst.entry === "south" && wst.label === "ทุ่งดินแดง" && wst.x0 === 0, "ทางออกขอบซ้าย → ทุ่งดินแดง (ด่านถัดไป)", wst);
ok(!!MAPS["red-field"] && MAPS["red-field"].exits.some((e) => e.to === ID && e.entry === "west") && !!MAPS["red-field"].entries.south, "ทุ่งดินแดงมีแล้ว: ชี้กลับน้ำตก entry west · มีจุดเข้า south");
const EC = getMap("emerald-cave");
ok(EC.exits.some((e) => e.to === ID && e.entry === "south") && !!M.entries.south && !!EC.entries.west, "ถ้ำชี้มาที่ entry south ของแมพนี้ · แมพนี้มี south · ถ้ำมี west");
const s0 = M.entryCell("south"), w0 = M.entryCell("west");
ok(M.isWalkable(s0.x, s0.y) && !M.exitAt(s0.x, s0.y) && !!pathTo(M, M.spawn.x, M.spawn.y, s0.x, s0.y), "จุดเข้า south (มาจากถ้ำ) · เดินได้ · ไม่อยู่ในพื้นที่วาป", s0);
ok(M.isWalkable(w0.x, w0.y) && !M.exitAt(w0.x, w0.y) && !!pathTo(M, s0.x, s0.y, w0.x, w0.y), "จุดเข้า west เดินได้ · ไม่อยู่ในพื้นที่วาป · เดินถึง", w0);
ex.forEach((e, i) => {
  const cells: { x: number; y: number }[] = [];
  for (let y = e.y0; y <= e.y1; y++) for (let x = e.x0; x <= e.x1; x++) if (M.isWalkable(x, y)) cells.push({ x, y });
  ok(cells.length > 0 && cells.some((c) => !!pathTo(M, s0.x, s0.y, c.x, c.y)), `ทางออก ${e.to}: เดินถึงจากจุดเกิด (A* จริง)`);
  const r = M.exitReach(i);
  ok(r.x1 - r.x0 >= e.x1 - e.x0 && r.y1 - r.y0 >= e.y1 - e.y0, `ทางออก ${e.to}: พื้นที่วาปขยายจากกรอบเดิม`);
});

group("เดินทั่วแมพได้");
let reach = 0, total = 0;
for (let y = 0; y < M.H; y++) for (let x = 0; x < M.W; x++) if (M.isWalkable(x, y)) { total++; if (pathTo(M, s0.x, s0.y, x, y)) reach++; }
ok(total === 956 && reach === total, `ช่องเดินได้ ${total} · เดินถึงครบ ${reach}`, { total, reach });

console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
