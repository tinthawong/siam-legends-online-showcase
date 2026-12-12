// เทสต์แมพ nakhon-suwan (นครสุวรรณ เมืองหลัก ไม่มี NPC/มอน) ด้วยโค้ดแมพจริงของเกม · รัน: node tools/run_test_nakhon_suwan.mjs
import { existsSync, readFileSync } from "node:fs";
import { MAPS, PROP_SETS, PROP_SET_OF, FLAT_PROPS, getMap, isSolidProp } from "../shared/map";
import { pathTo } from "../shared/pathfind";
import { NPCS } from "../shared/quests";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
const ID = "nakhon-suwan";
const M = getMap(ID);

group("ข้อมูลแมพ (ผัง v7 ผู้ใช้ส่ง 2026-11-02 · tools/assemble_nakhon_suwan.py)");
ok(!!MAPS[ID] && M.id === ID && M.name === "นครสุวรรณ", "ลงทะเบียนใน MAPS · ชื่อ นครสุวรรณ");
ok(M.W === 48 && M.H === 32, "ขนาด 48×32 ช่อง (ผัง v7)", [M.W, M.H]);
ok(M.isWalkable(M.spawn.x, M.spawn.y), "จุดเกิดเดินได้", M.spawn);
ok(Object.keys(M.npcPos).sort().join() === "npc_deva,npc_dual_sword,npc_gunner,npc_hermit,npc_monk_ns,npc_muay,npc_newbie,npc_potion,npc_shaman,npc_smith,npc_storage,npc_yak_kind", "NPC เมือง 12 ตัว (8 ตามผัง + คลัง เทพธิดา ยักษ์แจกขนม + ครูหมอผี · ผู้นำทางดันเจี้ยนเอาออก 2026-11-02)", Object.keys(M.npcPos));
for (const [k, n] of Object.entries(M.npcPos)) ok(M.isWalkable(n.x, n.y) && !!pathTo(M, M.spawn.x, M.spawn.y, n.x, n.y) && !M.exitAt(n.x, n.y), `${k} ยืนช่องเดินได้ เดินถึงจากจุดเกิด ไม่อยู่ในทางออก`, n);
const npcCells = Object.values(M.npcPos).map((n) => `${n.x},${n.y}`);
ok(new Set(npcCells).size === npcCells.length && !npcCells.includes(`${M.spawn.x},${M.spawn.y}`), "NPC ไม่ยืนซ้อนกัน และไม่ทับจุดเกิด", npcCells);
const at = (k: string, x: number, y: number) => M.npcPos[k]?.x === x && M.npcPos[k]?.y === y;
ok(at("npc_muay", 8, 8) && at("npc_dual_sword", 8, 13) && at("npc_gunner", 8, 24) && at("npc_hermit", 39, 7) && at("npc_monk_ns", 41, 13) && at("npc_smith", 16, 23) && at("npc_newbie", 23, 11) && at("npc_potion", 32, 23), "NPC ตามไฟล์ผัง (ผู้ใหญ่ในผัง = ชาวบ้าน npc_newbie · หลวงพี่ = npc_monk_ns · ครูแม่นปืนขยับลง (8,24) ผู้ใช้สั่ง)", M.npcPos);
ok(at("npc_storage", 32, 7) && !M.npcPos.npc_hw_yaksha && at("npc_deva", 36, 7), "คลัง ขวาบน · ยักษ์แจกขนม ซ้ายบน · เทพธิดา บนขวาใกล้ฤๅษี (ผู้ใช้จัดจากภาพทดสอบ 2026-11-02)", M.npcPos);
ok(NPCS.npc_hermit?.map === ID && NPCS.npc_newbie?.map === ID && NPCS.npc_monk_ns?.map === ID && NPCS.npc_headman?.map !== ID, "ฤๅษีอยู่นครสุวรรณ (npcs.json) · ผู้ใหญ่ทองดีไม่อยู่นครสุวรรณ", { hermit: NPCS.npc_hermit?.map, headman: NPCS.npc_headman?.map });
ok(M.spawn.x === 23 && M.spawn.y === 15 && M.entryCell("newchar").x === 23 && M.entryCell("newchar").y === 15, "จุดเกิดเมือง/ตัวละครใหม่ = start ในผัง (23,15)", M.spawn);
ok(Object.keys(M.zones).every((k) => k === "training_dummy"), "ไม่มีเขตมอน (เมืองหลัก) · มีแต่หุ่นซ้อม", M.zones);
ok(existsSync("client/public/maps/nakhon-suwan/ground.webp"), "มีภาพพื้น ground.webp");

group("ของตั้ง (ชุด ns)");
const ns = PROP_SETS.ns ?? [];
ok(ns.length === 18 && ns.every((k) => k.startsWith("ns-")), "ชุด ns 18 ชนิด (ที่ผัง v7 ใช้) ทุกชื่อขึ้นต้น ns-", ns.length);
ok(M.props.length === 22 && M.props.every((p) => PROP_SET_OF[p.kind] === "ns"), "ของตั้ง 22 ชิ้น ใช้ภาพชุด ns ทั้งหมด", M.props.length);
ok(ns.every((k) => existsSync(`client/public/sprites/props/ns/${k}.png`) && existsSync(`client/public/sprites/props/hires/${k}.png`)), "ไฟล์ภาพครบทุกชนิด (รวม hires)");
const flat = ns.filter((k) => k.startsWith("ns-decor-") || k.startsWith("ns-decal-"));
ok(flat.every((k) => FLAT_PROPS.has(k)), `ns-decor-*/ns-decal-* ${flat.length} ชนิด เป็นของแบนพื้น (FLAT_PROPS)`);
const raw = JSON.parse(readFileSync("shared/data/maps/nakhon-suwan.json", "utf8")) as { props: { name: string; solid?: boolean }[] };
ok(raw.props.length > 0 && raw.props.every((p) => p.solid === false), "ของตั้ง/อาคารทุกชิ้นเดินทะลุได้ (ผู้ใช้สั่ง 2026-11-02 · อาคารโปร่งเมื่อเดินไปหลัง)", raw.props.filter((p) => p.solid !== false).map((p) => p.name));
ok(M.npcPos.npc_yak_kind?.x === 16 && M.npcPos.npc_yak_kind?.y === 11, "นางยักษ์ใจดี ลานซ้ายบน (16,11) แถวเดียวกับชาวบ้าน (ผู้ใช้วงจุด 2026-11-17)", M.npcPos.npc_yak_kind);
ok(M.npcPos.npc_shaman?.x === 42 && M.npcPos.npc_shaman?.y === 24 && M.isWalkable(42, 24), "ครูหมอผีหน้าอาศรมมุมขวาล่าง (42,24)", M.npcPos.npc_shaman);
ok(isSolidProp("ns-ns-palace"), "พระราชวังขวางทาง");
ok(M.isWalkable(23, 27) && M.isWalkable(24, 30) && !M.isWalkable(21, 27) && !M.isWalkable(26, 27), "บันไดใต้ (22–25) เดินได้ ข้างทางขวาง");
ok(M.isWalkable(0, 15) && M.isWalkable(3, 16) && M.isWalkable(47, 16) && !M.isWalkable(2, 14) && !M.isWalkable(45, 18), "สะพานตะวันตก/ตะวันออก (แถว 15–17) เดินได้");

group("ทางเข้า/ทางออก");
const toTn = M.exits.filter((e) => e.to === "thung-na");
const toBpa = M.exits.filter((e) => e.to === "ban-pak-ao");
const closed = M.exits.filter((e) => !MAPS[e.to]);
ok(M.exits.length === 3 && M.exits[0].to === "thung-na", "ทางออก 3 ทาง (ทางใต้เป็นอันแรก)", M.exits);
ok(toBpa.length === 1 && toBpa[0].x0 === 0 && toBpa[0].y0 === 15 && toBpa[0].y1 === 16 && toBpa[0].entry === "north" && !!getMap("ban-pak-ao").entries.north, "สะพานตะวันตก → บ้านปากอ่าว (north มีจริง)", toBpa);
ok(toTn.length === 1 && toTn[0].entry === "north" && toTn[0].label === "ทุ่งนาริมคลอง" && toTn[0].x0 === 22 && toTn[0].x1 === 25 && toTn[0].y1 === 31, "บันไดใต้ (22–25) → thung-na entry north", toTn);
ok(closed.length === 1 && closed[0].x1 === 47 && closed[0].y0 === 15, "สะพานตะวันออก → ยังไม่เปิด (ไม่มีแมพปลายทาง)", closed);
ok(!!M.entries.south && !!M.entries.west && !!M.entries.east && !!M.entries.pakao && !!M.entries.newchar && !!M.entries.dungeon, "จุดเข้า south/west/east/pakao/newchar/dungeon ครบ", M.entries);
ok(M.entries.pakao.x === M.entries.west.x && M.entries.pakao.y === M.entries.west.y, "pakao = ปลายสะพานตะวันตก (บ้านปากอ่าวเข้ามาตรงนี้)", M.entries.pakao);
for (const [name, e] of Object.entries(M.entries)) ok(M.isWalkable(e.x, e.y) && !M.exitAt(e.x, e.y) && !!pathTo(M, M.spawn.x, M.spawn.y, e.x, e.y), `จุดเข้า ${name} เดินได้ เดินถึง ไม่อยู่ในทางออก`, e);
for (const [id, m] of Object.entries(MAPS)) for (const e of m.exits) if (e.to === ID) ok(!e.entry || !!M.entries[e.entry] || e.entry === "north", `${id} → นครสุวรรณ จุดเข้า ${e.entry} มีจริง (north = ใช้จุดเกิด)`, e);
for (const e of M.exits) {
  const cs = [] as { x: number; y: number }[];
  for (let y = e.y0; y <= e.y1; y++) for (let x = e.x0; x <= e.x1; x++) cs.push({ x, y });
  ok(cs.some((c) => !!pathTo(M, M.spawn.x, M.spawn.y, c.x, c.y)), `จากจุดเกิดเดินถึงทางออก → ${e.to}`);
}
const TN = getMap("thung-na");
ok(!!TN.entries[toTn[0].entry], "ทุ่งนามีจุดเข้า north ที่ทางออกนี้ชี้ไป");
const back = TN.exits.find((e) => e.to === ID);
ok(!!back && back.entry === "south" && !!M.entries[back.entry], "ทุ่งนา → นครสุวรรณ ใช้ entry south และนครสุวรรณมี south", back);
const entry = M.entryCell("south");
ok(M.isWalkable(entry.x, entry.y) && !M.exitAt(entry.x, entry.y), "จุดเข้า south เดินได้ และไม่อยู่ในทางออก (ไม่วาปกลับทันที)", entry);
const cells = [] as { x: number; y: number }[];
for (const e of toTn) for (let y = e.y0; y <= e.y1; y++) for (let x = e.x0; x <= e.x1; x++) cells.push({ x, y });
ok(cells.some((c) => !!pathTo(M, M.spawn.x, M.spawn.y, c.x, c.y)), "จากจุดเกิดเดินถึงทางออก (A* จริง)");
ok(cells.some((c) => !!pathTo(M, entry.x, entry.y, c.x, c.y)), "จากจุดเข้า south เดินถึงทางออก");

group("เดินในเมืองได้จริง");
let reach = 0, total = 0;
for (let y = 0; y < M.H; y++) for (let x = 0; x < M.W; x++) if (M.isWalkable(x, y)) { total++; if (pathTo(M, M.spawn.x, M.spawn.y, x, y)) reach++; }
ok(total > 600 && reach / total > 0.95, `เดินถึงจากจุดเกิด ${reach}/${total} ช่อง (≥ 95%)`);

console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
