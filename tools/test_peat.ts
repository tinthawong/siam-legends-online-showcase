// เทสต์แมพ peat (ป่าพรุสวนยาง Lv.30-45 · โล่ง ไม่มีของตั้ง/NPC) ด้วยโค้ดแมพจริงของเกม · รัน: node tools/run_test_peat.mjs
import { existsSync } from "node:fs";
import { MAPS, getMap } from "../shared/map";
import { MOBS } from "../shared/game";
import { pathTo } from "../shared/pathfind";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
const ID = "peat";
const M = getMap(ID);

group("ข้อมูลแมพ");
ok(!!MAPS[ID] && M.id === ID && M.name === "ป่าพรุสวนยาง" && M.W === 80 && M.H === 56, "ลงทะเบียน · ชื่อ · 80×56", [M.id, M.name, M.W, M.H]);
ok(M.props.length === 0 && Object.keys(M.npcPos).join() === "npc_peat_hunter", "โล่ง: ไม่มีของตั้ง (ผู้ใช้สั่ง) · NPC เควสประจำแมพ 1 ตัว (2026-10-30)");
ok(existsSync("client/public/maps/peat/ground.webp"), "มีภาพพื้น ground.webp");
ok(M.isWalkable(M.spawn.x, M.spawn.y), "จุดเกิดเดินได้", M.spawn);

group("มอน 6 เขต = มอนแมพที่ 4 (Lv.30–45) ตามลำดับเลเวล");
const want: [string, number, number][] = [["giant_mosquito", 6, 30], ["fruit_bat", 8, 33], ["swamp_boar", 8, 36], ["king_cobra", 5, 39], ["krasue", 5, 42], ["were_tiger", 1, 45]];
ok(Object.keys(M.zones).sort().join() === want.map((w) => w[0]).sort().join(), "เขตมอนเป็น 6 ชนิดนี้เท่านั้น", Object.keys(M.zones));
for (const [id, cnt, lv] of want) {
  const z = M.zones[id], def = MOBS[id];
  ok(!!z && z.count === cnt, `${id} จำนวน ${cnt}`, z);
  ok(!!def && def.level === lv, `${id} Lv.${lv} ตามตารางสมดุล`, def?.level);
  let reach = 0;
  if (z) for (let y = z.y0; y <= z.y1; y++) for (let x = z.x0; x <= z.x1; x++) if (M.isWalkable(x, y) && pathTo(M, M.spawn.x, M.spawn.y, x, y)) reach++;
  ok(reach / cnt >= 4, `${id}: เดินถึง ${reach} ช่อง (≥ 4 ช่องต่อตัว)`);
}
ok(!!MOBS["were_tiger"].boss, "ตัวที่ 6 (เสือสมิง) เป็นบอส");

group("ทางเข้า/ทางออก");
const ex = M.exits;
ok(ex.length === 2 && ex[0].to === "pa-chai-len" && ex[0].entry === "north" && ex[0].label === "ป่าชายเลน", "ทางออกใต้ → pa-chai-len entry north", ex);
ok(ex[1].to === "emerald-cave" && ex[1].entry === "south" && ex[1].label === "ถ้ำมรกต" && !!MAPS["emerald-cave"]?.entries.south, "ทางออกเหนือ → emerald-cave entry south (ถ้ำมรกตมีจุดเข้า south)", ex[1]);
{ const nb = M.entryCell("north"); ok(M.isWalkable(nb.x, nb.y) && !M.exitAt(nb.x, nb.y) && !!MAPS["emerald-cave"].exits.some((e) => e.to === ID && e.entry === "north"), "จุดเข้า north (กลับจากถ้ำ) เดินได้ ไม่อยู่ในพื้นที่วาป · ถ้ำมีทางออกกลับมา entry north", nb); }
const PL = getMap("pa-chai-len");
ok(!!PL.entries.north && PL.exits.some((e) => e.to === ID && e.entry === "south") && !!M.entries.south, "ป่าชายเลนมีจุดเข้า north · ทางออกเหนือของป่าชายเลนชี้เข้า peat entry south · peat มี south");
const en = M.entryCell("south");
ok(M.isWalkable(en.x, en.y) && !M.exitAt(en.x, en.y) && en.x === M.spawn.x && en.y === M.spawn.y, "จุดเข้า south = จุดเกิด · เดินได้ · ไม่อยู่ในทางออก", en);
const r = M.exitReach(0);
ok(r.y0 < ex[0].y0 && r.y1 === ex[0].y1 && r.x1 - r.x0 >= ex[0].x1 - ex[0].x0, "พื้นที่วาปขยายเข้าด้านในแมพ (กดง่ายบนมือถือ)", { ex: ex[0], r });
const cells: { x: number; y: number }[] = [];
for (let y = ex[0].y0; y <= ex[0].y1; y++) for (let x = ex[0].x0; x <= ex[0].x1; x++) if (M.isWalkable(x, y)) cells.push({ x, y });
ok(cells.some((c) => !!pathTo(M, en.x, en.y, c.x, c.y)), "จากจุดเข้าเดินถึงทางออก (A* จริง)");

group("เดินทั่วแมพได้");
let reach = 0, total = 0;
for (let y = 0; y < M.H; y++) for (let x = 0; x < M.W; x++) if (M.isWalkable(x, y)) { total++; if (pathTo(M, en.x, en.y, x, y)) reach++; }
ok(total === 964 && reach === total, `เดินถึงทุกช่อง ${reach}/${total}`);

console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
