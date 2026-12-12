// เทสต์แมพ pa-chai-len (ป่าชายเลน) ขั้น A+B (เขตมอน): พื้น/การเดิน/ของตั้ง/ทางออก/แผนที่โลก — ไม่มี wrangler/ฐานข้อมูล
// รัน: node tools/run_test_pa_chai_len.mjs
import { readFileSync, existsSync } from "node:fs";
import { MapRoom } from "../server/src/MapRoom";
import { FLAT_PROPS, PCL_FLAT_PROPS, MAPS, PROP_SETS, PROP_SET_OF, getMap, isSolidProp } from "../shared/map";
import { pathTo } from "../shared/pathfind";
import { CLOSED_MAPS, ZONE_MAP, goDecision, mapGraph, mapOfZone, zoneOfMap } from "../shared/worldmap";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
const J = (v: unknown) => JSON.stringify(v);
const readJson = <T>(p: string): T => JSON.parse(readFileSync(p, "utf8"));
type Msg = Record<string, unknown> & { t: string };
type PropMeta = Record<string, { file: string; width: number; height: number; anchor: { x: number; y: number }; shadowWidth: number }>;

const SRC = "art/_incoming/map/pa-chai-len";
const ID = "pa-chai-len";
const src = readJson<{ size: number[]; walk: string[]; start: number[]; props: { name: string; x: number; y: number; scale?: number; flipX?: boolean }[]; zones: unknown[]; npcs: unknown[] }>(`${SRC}/mangrove-map.json`);
const layout = readJson<{ id: string; name: string; width: number; height: number; props: { name: string; x: number; y: number; scale?: number; flipX?: boolean; solid?: boolean }[]; exits: { to: string; entry: string; x: number; y: number; w: number; h: number }[]; entries: { name: string; x: number; y: number }[]; spawns: unknown[]; npcs: unknown[]; start: { x: number; y: number }; terrain: string[] }>(`shared/data/maps/${ID}.json`);
const pclMeta = readJson<PropMeta>("client/public/sprites/props/pcl/props.json");
const RENAME: Record<string, string> = { bamboo: "mg-bamboo", "coconut-palm": "mg-coconut-palm", "coconut-palm-leaning": "mg-coconut-palm-leaning" };

const pngSize = (p: string) => { const b = readFileSync(p); if (b.toString("latin1", 1, 4) !== "PNG") throw new Error(`${p} ไม่ใช่ PNG`); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }; };
const webpSize = (p: string) => {
  const b = readFileSync(p);
  if (b.toString("latin1", 0, 4) !== "RIFF" || b.toString("latin1", 8, 12) !== "WEBP") throw new Error(`${p} ไม่ใช่ WebP`);
  const k = b.toString("latin1", 12, 16);
  if (k === "VP8X") return { w: 1 + (b[24] | (b[25] << 8) | (b[26] << 16)), h: 1 + (b[27] | (b[28] << 8) | (b[29] << 16)) };
  if (k === "VP8 ") return { w: (b[26] | (b[27] << 8)) & 0x3fff, h: (b[28] | (b[29] << 8)) & 0x3fff };
  if (k === "VP8L") return { w: 1 + (((b[22] & 0x3f) << 8) | b[21]) , h: 1 + (((b[24] & 0x0f) << 10) | (b[23] << 2) | ((b[22] & 0xc0) >> 6)) };
  throw new Error("WebP ไม่รู้จัก");
};

function makeRoom(mapId: string) {
  const room = new MapRoom({ getWebSockets: () => [] } as never, {} as never) as unknown as Record<string, any>;
  room.map = getMap(mapId);
  const saved: Record<string, any>[] = [];
  room.save = async (list: Record<string, any>[]) => { for (const p of list) saved.push({ mapId: p.mapId, x: p.x, y: p.y }); };
  room.chatLeft = () => {};
  room.stopLoop = () => {};
  const log: Msg[] = [];
  const p: Record<string, any> = {
    id: "p1", kind: "player", name: "เทสต์", userId: "u1", x: 0, y: 0, hp: 999, maxHp: 999, dead: false, mapId,
    ws: { send: (s: string) => log.push(JSON.parse(s)), close: () => { log.push({ t: "__closed" }); } },
    path: [], nextStepAt: 0, target: null, auto: false, moveMs: 200, skill: null, pickup: null, talk: null,
  };
  room.players.set(p.id, p);
  return { room, p, log, saved };
}
const cellsOf = (e: { x0: number; y0: number; x1: number; y1: number }) => {
  const out: { x: number; y: number }[] = [];
  for (let y = e.y0; y <= e.y1; y++) for (let x = e.x0; x <= e.x1; x++) out.push({ x, y });
  return out;
};
async function walkInto(mapId: string, from: { x: number; y: number }, exitIdx: number) {
  const { room, p, log, saved } = makeRoom(mapId);
  const m = getMap(mapId), ex = m.exits[exitIdx];
  p.x = from.x; p.y = from.y;
  let path = null;
  for (const c of cellsOf(ex)) { path = pathTo(m, from.x, from.y, c.x, c.y); if (path) break; }
  if (!path) return { path: null as null, ex, p, log, saved, m };
  p.path = path.slice();
  room.advance(p, Date.now() + 1e9);
  await new Promise((r) => setTimeout(r, 5));
  return { path, p, log, saved, ex, m };
}

(async () => {
  const M = getMap(ID);

  group("ขนาด / พื้น / ลงทะเบียน");
  ok(!!MAPS[ID] && M.id === ID && M.name === "ป่าชายเลน", "ลงทะเบียนใน MAPS: id pa-chai-len ชื่อ ป่าชายเลน", M.id);
  ok(M.W === 80 && M.H === 56 && layout.width === 80 && layout.height === 56 && J(src.size) === J([2560, 1792]), "ขนาด 80×56 ช่อง = 2560×1792 px ตามไฟล์ต้นฉบับ");
  for (const f of [`client/public/maps/${ID}/ground.webp`, `${SRC}/ground_bare_2560x1792.webp`]) {
    const s = webpSize(f);
    ok(s.w === 2560 && s.h === 1792, `${f} เป็น WebP 2560×1792 (ไม่ย่อ)`, s);
  }
  // แมพเพิ่มภายหลัง (หาดสยาม แมพ 9–13 ล็อบบี้ดันเจี้ยน/หอคอย เกาะสวรรค์) · ตรวจว่ามีป่าชายเลนและแมพทั้งหมดตรงรายการปัจจุบัน
  ok(Object.keys(MAPS).sort().join() === ["ban-pak-ao", ID, "nakhon-suwan", "peat", "thung-na", "emerald-cave", "rainforest-waterfall", "red-field", "lost-jungle-city", "siam-beach", "mist-mountain", "naga-river", "himmapan-forest", "phu-pha-yak", "khao-rahu", "dungeon-lobby", "tower-lobby", "lotus-landing", "sakura-garden", "bamboo-lion", "golden-lotus-marsh", "golden-tree", "flame-barge", "asura-crystal", "violet-storm", "wind-gate", "frost-isle", "golden-falls", "pvp-arena"].sort().join(), "แมพในเกมมี 29 แมพ (รวมป่าชายเลน)", Object.keys(MAPS));

  group("การเดิน: walk ในไฟล์ = ช่องเดินได้ของเกม");
  let walkCells = 0, mismatch = 0;
  for (let y = 0; y < 56; y++) for (let x = 0; x < 80; x++) {
    const want = src.walk[y][x] === "1";
    if (want) walkCells++;
    if (layout.terrain[y][x] !== (want ? "G" : "W")) mismatch++;
  }
  ok(walkCells === 2625 && mismatch === 0, "terrain G/W ตรงกับ walk ทุกช่อง (เดินได้ 2,625 ช่อง)", { walkCells, mismatch });
  // ช่องที่ walk=1 แล้วเกมเดินได้ = ไม่ถูกฐานของตั้งทับ และเดินถึงจากจุดเกิด (ช่องที่ตัดขาดเกมกั้นให้เอง)
  let reach = 0, openAny = 0;
  for (let y = 0; y < 56; y++) for (let x = 0; x < 80; x++) if (M.isWalkable(x, y)) { openAny++; if (pathTo(M, M.spawn.x, M.spawn.y, x, y)) reach++; }
  ok(openAny > 0 && reach === openAny, "ช่องเดินได้ของเกมทุกช่องเดินถึงจากจุดเกิด (ไม่มีเกาะตัน)", { openAny, reach });
  ok(openAny === 1803, "ช่องเดินได้หลังหักของตั้ง = 1,803 (ผลคำนวณที่รายงาน)", openAny);
  ok(M.isWalkable(40, 53) && M.spawn.x === 40 && M.spawn.y === 53, "จุดเกิด (40,53) เดินได้", M.spawn);
  ok(J(src.start) === J([40, 53]), "start ในไฟล์ต้นฉบับ [40,53]");
  for (let y = 0; y < 56; y++) for (let x = 0; x < 80; x++) if (src.walk[y][x] !== "1") { if (M.isWalkable(x, y)) { ok(false, "ช่อง walk=0 ต้องเดินไม่ได้", [x, y]); y = 99; break; } }

  group("ทางออก/จุดเข้า");
  ok(M.exits.length === 2, "มี 2 ทางออก", M.exits.length);
  const south = M.exits.find((e) => e.to === "thung-na")!, north = M.exits.find((e) => e.to === "peat")!;
  ok(!!south && south.entry === "east" && south.x0 === 34 && south.x1 === 45 && south.y0 === 55 && south.y1 === 55, "ทางออกใต้ x34–45 แถว 55 → thung-na (entry east ของทุ่งนา)", south);
  ok(!!north && north.entry === "south" && north.x0 === 35 && north.x1 === 41 && north.y0 === 0 && north.y1 === 0, "ทางออกเหนือ x35–41 แถว 0 → peat (entry south)", north);
  const walkSouth = cellsOf(south).filter((c) => M.isWalkable(c.x, c.y)), walkNorth = cellsOf(north).filter((c) => M.isWalkable(c.x, c.y));
  ok(walkSouth.length === 12 && walkSouth.every((c) => !!pathTo(M, M.spawn.x, M.spawn.y, c.x, c.y)), "ทางออกใต้: เดินถึงครบ 12 ช่อง", walkSouth.length);
  ok(J(walkNorth.map((c) => c.x)) === J([38, 39, 40, 41]) && walkNorth.every((c) => !!pathTo(M, M.spawn.x, M.spawn.y, c.x, c.y)), "ทางออกเหนือ: เดินถึงเฉพาะ x38–41 (x35–37 ถูกต้นไม้ mg-grove-large ทับ ตามที่ตัดสินใจไว้)", walkNorth.map((c) => c.x));
  ok(!M.isWalkable(35, 0) && !M.isWalkable(36, 0) && !M.isWalkable(37, 0) && src.walk[0][35] === "1", "x35–37 แถวบนสุดเป็นช่อง walk=1 ในไฟล์ แต่เดินไม่ได้เพราะของตั้ง");
  const es = M.entryCell("south"), en = M.entryCell("north");
  ok(es.x === 40 && es.y === 53 && M.isWalkable(es.x, es.y) && !M.exitAt(es.x, es.y), "จุดเข้า south = (40,53) เดินได้ ไม่อยู่ในทางออก", es);
  ok(M.isWalkable(en.x, en.y) && !M.exitAt(en.x, en.y) && !!pathTo(M, es.x, es.y, en.x, en.y), "จุดเข้า north เดินได้ เดินถึงจากจุดเข้าใต้ ไม่อยู่ในทางออก", en);

  group("ของตั้ง: ชื่อ/ภาพ/ขนาด/จุดยึด");
  ok(layout.props.length === 659 && src.props.length === 659, "ของตั้ง 659 ชิ้นเท่าต้นฉบับ", layout.props.length);
  let scaleBad = 0, posBad = 0, nameBad = 0;
  src.props.forEach((p, i) => {
    const q = layout.props[i];
    if (q.name !== (RENAME[p.name] ?? p.name)) nameBad++;
    if (q.x !== p.x || q.y !== p.y || !!q.flipX !== !!p.flipX) posBad++;
    if ((q.scale ?? 1) !== (p.scale ?? 1)) scaleBad++;
  });
  ok(nameBad === 0 && posBad === 0 && scaleBad === 0, "ชื่อ (เปลี่ยนเฉพาะ 3 ชนิดเป็น mg-*) / ตำแหน่ง / scale ตรงต้นฉบับทุกชิ้น (ไม่แก้ค่า scale)", { nameBad, posBad, scaleBad });
  ok(!layout.props.some((p) => p.name in RENAME) && layout.props.some((p) => p.name === "mg-bamboo") && layout.props.some((p) => p.name === "mg-coconut-palm") && layout.props.some((p) => p.name === "mg-coconut-palm-leaning"), "ชื่อ bamboo / coconut-palm / coconut-palm-leaning ในผังเปลี่ยนเป็น mg-* หมด");
  const kinds = [...new Set(layout.props.map((p) => p.name))];
  ok(kinds.length === 58 && kinds.every((k) => !!PROP_SET_OF[k]), "58 ชนิดทุกชนิดอยู่ในชุดภาพของเกม (PROP_SET_OF)", kinds.filter((k) => !PROP_SET_OF[k]));
  ok(PROP_SETS.pcl.length === 52 && J(PROP_SETS.pcl) === J(Object.keys(pclMeta)), "ชุด pcl 52 ชนิด ตรงกับ props.json");
  const allMeta: PropMeta = {};
  for (const set of Object.keys(PROP_SETS)) Object.assign(allMeta, readJson<PropMeta>(`client/public/sprites/props/${set}/props.json`));
  let missing: string[] = [], sizeBad: string[] = [];
  for (const k of kinds) {
    const set = PROP_SET_OF[k], m = allMeta[k];
    const f = `client/public/sprites/props/${set}/${m?.file}`;
    if (!m || !existsSync(f)) { missing.push(k); continue; }
    const s = pngSize(f);
    if (s.w !== m.width || s.h !== m.height || m.anchor.x < 0 || m.anchor.y >= m.height) sizeBad.push(k);
  }
  ok(missing.length === 0 && sizeBad.length === 0, "ทุกชนิดมีรายการ props.json + ไฟล์ภาพ ขนาดภาพ = width/height และจุดยึดอยู่ในภาพ", { missing, sizeBad });
  // hires: 35 ชนิดใหม่ (ซิป) มีภาพ 2 เท่าขนาด base · ชนิดของเกมเดิม 6 ชนิดใช้ hires เดิมของเกม
  const man = readJson<{ name: string; w: number; h: number; ax: number; ay: number; sh: number }[]>(`${SRC}/props_manifest.json`);
  ok(man.length === 35, "ชนิดใหม่จากซิป 35 ชนิด", man.length);
  let hiBad: string[] = [];
  for (const p of man) {
    const f = `client/public/sprites/props/hires/${p.name}.png`;
    if (!existsSync(f)) { hiBad.push(p.name); continue; }
    const s = pngSize(f), m = pclMeta[p.name];
    if (s.w !== 2 * p.w || s.h !== 2 * p.h || m.width !== p.w || m.height !== p.h || m.anchor.x !== p.ax || m.anchor.y !== p.ay || m.shadowWidth !== p.sh) hiBad.push(p.name);
  }
  ok(hiBad.length === 0, "hires ของ 35 ชนิด = 2 เท่าของ base พอดี และ props.json ใช้ขนาด/จุดยึด/เงาของ base (ขนาดบนจอเท่าชุดเดิม)", hiBad);
  const gameKept = ["boulder-mossy", "boulder-pile", "mangrove", "mangrove-large-clump", "mangrove-small-clump", "rock-cluster"];
  ok(gameKept.every((k) => kinds.includes(k) && PROP_SET_OF[k] !== "pcl" && !(k in pclMeta) && existsSync(`client/public/sprites/props/hires/${k}.png`)), "ชนิดของเกมเดิม 6 ชนิดใช้ภาพ/ชุดเดิม (ไม่ซ้ำใน pcl) และมี hires เดิม");
  const p2 = readJson<PropMeta>("client/public/sprites/props/set2/props.json");
  ok(p2.bamboo.width === 52 && p2.bamboo.height === 56 && p2["coconut-palm"].width === 64 && p2["coconut-palm"].height === 81 && p2["coconut-palm-leaning"].width === 68 && p2["coconut-palm-leaning"].height === 58, "ภาพ/ข้อมูลเดิมของ bamboo / coconut-palm / coconut-palm-leaning ในชุด set2 ไม่ถูกแตะ");
  ok(PROP_SET_OF["bamboo"] === "set2" && PROP_SET_OF["mg-bamboo"] === "pcl", "ชื่อเดิมยังอยู่ชุดเดิม · mg-* อยู่ชุด pcl");

  group("decor-/decal- ไม่ขวางและอยู่ใน FLAT_PROPS");
  const flatKinds = Object.keys(pclMeta).filter((k) => /^(decor-|decal-)/.test(k));
  ok(flatKinds.length === 22 && flatKinds.every((k) => FLAT_PROPS.has(k)) && PCL_FLAT_PROPS.length === 22 && PCL_FLAT_PROPS.every((k) => flatKinds.includes(k)), "decor-/decal- 22 ชนิดอยู่ใน FLAT_PROPS (รายชื่อชัดเจน)", { flatKinds: flatKinds.length, list: PCL_FLAT_PROPS.length });
  const flatInMap = layout.props.filter((p) => /^(decor-|decal-)/.test(p.name));
  ok(flatInMap.length > 200 && flatInMap.every((p) => p.solid === false), "ทุกชิ้น decor-/decal- ในผังมี solid:false", flatInMap.filter((p) => p.solid !== false).length);
  ok(layout.props.filter((p) => !/^(decor-|decal-)/.test(p.name)).every((p) => p.solid === undefined), "ชิ้นอื่นไม่มี solid (ใช้กฎของเกม)");
  ok(M.props.filter((p) => /^(decor-|decal-)/.test(p.kind)).every((p) => p.solid === false), "GameMap อ่าน solid:false ครบ");
  ok(!/startsWith\(["'](decor-|decal-)/.test(readFileSync("shared/map.ts", "utf8")), "shared/map.ts ไม่มีกฎ prefix decor-/decal-");
  ok(!!M.props.find((p) => p.kind === "mg-tree-tall") && isSolidProp("mg-tree-tall", 1.9), "mg-tree-tall ขวางทางตามกฎฐานเดิม");

  group("ขั้น B: เขตมอน 6 เขต (NPC เดียว = ครูหมอผี)");
  // วาง NPC ครูหมอผีภายหลัง (commit 867fff20 · ช่อง 8,9 ลานทรายข้างกระท่อม) · นอกนั้นยังไม่มี NPC
  ok(J(Object.keys(M.npcPos)) === J(["npc_shaman", "npc_mangrove_fisher"]) && layout.npcs.length === 2 && M.npcPos.npc_shaman.x === 8 && M.npcPos.npc_shaman.y === 9 && M.npcPos.npc_mangrove_fisher.x === 37 && M.npcPos.npc_mangrove_fisher.y === 50, "NPC: ครูหมอผี (8,9) + ป้าแจ่ม ให้เควสแมพ (37,50 · 2026-10-30)", M.npcPos);
  const TNL = readJson<{ spawns: Record<string, unknown>[] }>("shared/data/maps/thung-na.json");
  ok(layout.spawns.length === 6 && Object.keys(M.zones).length === 6, "6 เขต / 6 ชนิดมอน (หนึ่งสี่เหลี่ยมต่อชนิด)", Object.keys(M.zones));
  ok(layout.spawns.every((z) => J(Object.keys(z as object)) === J(Object.keys(TNL.spawns[0]))), "รูปแบบเขต = ของ thung-na (monster/count/x/y/w/h หน่วยพิกเซล)", Object.keys(layout.spawns[0]));
  const WANT: [string, string, number, number, number, number, number][] = [
    ["macaque", "macaque", 6, 33, 40, 47, 47], ["mangrove-crab", "mangrove_crab", 6, 1, 29, 24, 46], ["horseshoe-crab", "horseshoe_crab", 6, 56, 24, 78, 35],
    ["fishing-tiger", "fishing_tiger", 6, 32, 24, 49, 32], ["mangrove-python", "mangrove_python", 6, 50, 4, 62, 16], ["water-spirit", "water_spirit", 1, 63, 4, 76, 16],
  ];
  const lv: Record<string, number> = { macaque: 20, mangrove_crab: 22, horseshoe_crab: 24, fishing_tiger: 26, mangrove_python: 28, water_spirit: 30 };
  const guard = new Set<string>(); const addC = (x0: number, y0: number, x1: number, y1: number, s: Set<string>) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) s.add(`${x},${y}`); };
  addC(40, 53, 40, 53, guard); addC(es.x, es.y, es.x, es.y, guard); addC(en.x, en.y, en.x, en.y, guard); addC(34, 55, 45, 55, guard); addC(35, 0, 41, 0, guard);
  const camp = new Set<string>(); addC(2, 5, 22, 15, camp);
  const seenZ: Record<string, Set<string>> = {};
  for (const [slug, id, cnt, x0, y0, x1, y1] of WANT) {
    const sp = layout.spawns.find((z) => (z as { monster: string }).monster === slug) as { count: number; x: number; y: number; w: number; h: number } | undefined, z = M.zones[id];
    ok(!!sp && sp.count === cnt && sp.x === x0 * 32 && sp.y === y0 * 32 && sp.w === (x1 - x0 + 1) * 32 && sp.h === (y1 - y0 + 1) * 32, `${slug} ×${cnt}: ผัง = (${x0},${y0})–(${x1},${y1}) แปลงเป็นพิกเซลถูกต้อง`, sp);
    ok(!!z && z.x0 === x0 && z.y0 === y0 && z.x1 === x1 && z.y1 === y1 && z.count === cnt, `${slug}: GameMap อ่านเป็นช่อง (${x0},${y0})–(${x1},${y1})`, z);
    const cs = new Set<string>(); addC(x0, y0, x1, y1, cs); seenZ[slug] = cs;
    let reach = 0; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (M.isWalkable(x, y) && pathTo(M, M.spawn.x, M.spawn.y, x, y)) reach++;
    ok(reach / cnt >= 4, `${slug}: ช่องเดินถึง ${reach} ช่อง ≥ 4 ช่องต่อตัว (${(reach / cnt).toFixed(1)})`, reach);
    ok([...cs].every((c) => !guard.has(c)), `${slug}: ไม่ทับจุดเกิด/จุดเข้า/ทางออก`);
    ok([...cs].every((c) => !camp.has(c)), `${slug}: ไม่ทับค่ายนายพราน (2,5)–(22,15)`);
  }
  // ลิงแสมต้องอยู่บก: สัดส่วนช่องเดินถึงที่ไม่ใช่น้ำ ≥ 85% (จำแนกจากสีพื้นด้วยสคริปต์ประกอบ → land_water.txt W=น้ำ L=บก)
  const lw = readFileSync(`${SRC}/land_water.txt`, "utf8").split(/\r?\n/).filter(Boolean);
  ok(lw.length === 56 && lw.every((r) => r.length === 80 && /^[LW]+$/.test(r)), "land_water.txt 80×56 ตัวอักษร L/W");
  const landOf = (x0: number, y0: number, x1: number, y1: number) => { let n = 0, l = 0; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (M.isWalkable(x, y)) { n++; if (lw[y][x] === "L") l++; } return { n, l, pct: n ? l / n : 0 }; };
  const mz = M.zones.macaque, ml = landOf(mz.x0, mz.y0, mz.x1, mz.y1);
  ok(ml.pct >= 0.85 && ml.n >= 24, `เขตลิงแสม: ช่องเดินถึงเป็นบก ${ml.l}/${ml.n} = ${(ml.pct * 100).toFixed(1)}% ≥ 85%`, ml);
  ok(mz.x0 >= 29 && mz.y0 >= 40 && mz.x1 <= 50 && mz.y1 <= 49, "เขตลิงแสมอยู่ภายในกรอบเดิม (29,40)–(50,49)");
  ok(53 - mz.y1 >= 6, "แถวล่างสุดของเขตลิงห่างจุดเกิดผู้เล่นอย่างน้อย 6 ช่อง (ไม่ตีรุมตอนเกิด)", mz.y1);
  const slugs = WANT.map((w) => w[0]);
  ok(slugs.every((a, i) => slugs.slice(i + 1).every((b) => [...seenZ[a]].every((c) => !seenZ[b].has(c)))), "เขตไม่ซ้อนกัน");
  const { MOBS } = await import("../shared/game");
  const { ITEMS } = await import("../shared/items");
  ok(WANT.every(([, id]) => !!MOBS[id] && MOBS[id].level === lv[id] && !!MOBS[id].sheet && existsSync(`client/public/sprites/monsters/${MOBS[id].sheet}/sheet.json`) && !!MOBS[id].drop && !!ITEMS[MOBS[id].drop!.item]), "ชนิดมอนตรงตาราง: มีใน MOBS เลเวลตรง มีภาพ (sheet.json) และของดรอป", WANT.map(([, id]) => [id, MOBS[id]?.level]));
  ok(MOBS.water_spirit.boss === true && WANT.filter(([, id]) => id !== "water_spirit").every(([, id]) => !MOBS[id].boss), "พรายน้ำเป็นบอสตัวเดียว");
  // MapRoom จริง: ปล่อยมอนทั้งเขต แล้วตรวจแต่ละตัวอยู่ในเขตตัวเอง เดินได้ เดินถึงจากจุดเกิด และห่างจุดเกิดผู้เล่น > 4 ช่อง
  let spawnBad = 0, total = 0;
  for (let run = 0; run < 15; run++) {
    const { room } = makeRoom(ID);
    room.spawnMobs();
    const mobs = [...(room.mobs as Map<string, { type: string; x: number; y: number }>).values()];
    total = mobs.length;
    const per: Record<string, number> = {};
    for (const m of mobs) {
      per[m.type] = (per[m.type] ?? 0) + 1;
      if (!M.inZone(m.type, m.x, m.y) || !M.isWalkable(m.x, m.y) || !pathTo(M, M.spawn.x, M.spawn.y, m.x, m.y) || Math.max(Math.abs(m.x - 40), Math.abs(m.y - 53)) <= 4) spawnBad++;
    }
    if (J(per) !== J({ macaque: 12, mangrove_crab: 12, horseshoe_crab: 12, fishing_tiger: 12, mangrove_python: 12, water_spirit: 1 })) spawnBad++;
  }
  ok(total === 61 && spawnBad === 0, "ปล่อยมอนจริง 15 รอบ: 61 ตัว/ครั้ง (6×5 ×2 ตาม MOB_COUNT_MUL + บอส 1) ทุกตัวอยู่ในเขตตัวเอง เดินถึงได้ ไม่อยู่ใกล้จุดเกิดผู้เล่นเกิน 4 ช่อง", { total, spawnBad });
  const { MOB_RESPAWN_MS } = await import("../shared/constants");
  ok(MOB_RESPAWN_MS === 2300, "กฎ respawn ใช้ค่ากลางเดียวกับทุกแมพ (MOB_RESPAWN_MS 2300 ms)");

  group("C1: ทุ่งนา ↔ ป่าชายเลน · ทางออก/จุดเข้าเดิมของทุ่งนาไม่เปลี่ยน");
  const SB = getMap("ban-pak-ao"), TN = getMap("thung-na");
  ok(!SB.exits.some((e) => e.to === ID) && TN.exits.filter((e) => e.to === ID).length === 1, "ทุ่งนามีทางออกไป pa-chai-len ทางเดียว · ban-pak-ao ไม่มี");
  ok(J(SB.exits.map((e) => e.to)) === J(["nakhon-suwan", "siam-beach"]) && J(TN.exits.slice(0, 2).map((e) => [e.to, e.entry, e.label, e.x0, e.y0, e.x1, e.y1])) === J([["nakhon-suwan", "south", "นครสุวรรณ", 0, 3, 1, 4], ["nakhon-suwan", "south", "นครสุวรรณ", 31, 0, 32, 1]]) && TN.exits.length === 3, "ทางออกเดิมของทุ่งนา 2 ทาง (ซ้าย→ban-pak-ao, บน x31–32→todo-nakhon) ค่าและลำดับเหมือนเดิม + ทางใหม่ต่อท้าย", TN.exits);
  const newEx = TN.exits.find((e) => e.to === ID)!;
  ok(!!newEx && newEx.entry === "south" && newEx.label === "ป่าชายเลน" && newEx.x0 === 60 && newEx.y0 === 14 && newEx.x1 === 61 && newEx.y1 === 16, "ทางออกใหม่ (60,14)–(61,16) → pa-chai-len entry south (จุดเกิดใต้ (40,53))", newEx);
  ok(J(TN.entries) === J({ west: { x: 5, y: 4 }, north: { x: 31, y: 3 }, east: { x: 58, y: 15 } }), "จุดเข้าทุ่งนา: west (5,4) / north (31,3) (ย้ายลง 1 ช่อง ห่างทางออกนครสุวรรณ ≥ 2 ช่อง) + east (58,15) ใหม่", TN.entries);
  const newCells = cellsOf(newEx).filter((c) => TN.isWalkable(c.x, c.y));
  ok(newCells.length === 4 && newCells.every((c) => !!pathTo(TN, TN.entryCell("west").x, TN.entryCell("west").y, c.x, c.y) && !!pathTo(TN, TN.entryCell("north").x, TN.entryCell("north").y, c.x, c.y)), "ทางออกใหม่: ช่องเดินได้ 4 ช่อง เดินถึงจากจุดเข้า west และ north", newCells.length);
  ok(Object.values(TN.zones).every((z) => cellsOf(newEx).every((c) => !(c.x >= z.x0 && c.x <= z.x1 && c.y >= z.y0 && c.y <= z.y1))), "ทางออกใหม่ไม่ทับเขตมอนใดของทุ่งนา");
  const ee = TN.entryCell("east");
  ok(ee.x === 58 && ee.y === 15 && TN.isWalkable(ee.x, ee.y) && !TN.exitAt(ee.x, ee.y), "entry east (58,15) เดินได้ และอยู่นอกทางออกทุกทาง (ไม่วาปเอง)", ee);
  ok(!!TN.entries.north && TN.isWalkable(TN.entryCell("north").x, TN.entryCell("north").y) && !TN.exitAt(TN.entryCell("north").x, TN.entryCell("north").y), "entry north เดิมยังเดินได้และไม่อยู่ในทางออก");
  // ปากอ่าว 430 ชิ้น: เอาต้นกล้วยที่บังแม่ค้ายาออก (commit c3e08120)
  ok(SB.props.length === 430 && TN.props.length === 484 && SB.W === 60 && SB.H === 40 && TN.W === 64 && TN.H === 43, "ขนาด/จำนวนของตั้งของแมพเก่าเท่าเดิม", { sb: SB.props.length, tn: TN.props.length, sbW: SB.W, sbH: SB.H, tnW: TN.W, tnH: TN.H });

  group("วาป: ใต้ → thung-na entry east · เหนือ → ยังไม่เปิด");
  const a = await walkInto(ID, M.entryCell("south"), M.exits.indexOf(south));
  ok(!!a.path, "เดินจากจุดเข้าใต้ไปทางออกใต้ได้");
  if (a.p) {
    const w = a.log.find((m) => m.t === "warp"), want = TN.entryCell("east");
    ok(!!w && w.map === "thung-na", "server ส่ง warp ไป thung-na", w);
    ok(a.p.mapId === "thung-na" && a.p.x === want.x && a.p.y === want.y, "ตำแหน่งใหม่ = จุดเข้า east (58,15) ของทุ่งนา", { x: a.p.x, y: a.p.y, want });
    ok(a.saved.length === 1 && a.saved[0].mapId === "thung-na", "บันทึกแมพ+ตำแหน่งก่อนวาป", a.saved);
    ok(!TN.exitAt(a.p.x, a.p.y), "จุดโผล่ในทุ่งนาไม่อยู่ในทางออก");
  }
  const b = await walkInto(ID, M.entryCell("south"), M.exits.indexOf(north));
  ok(!!b.path, "เดินถึงทางออกเหนือได้");
  if (b.p) {
    const w = b.log.find((m) => m.t === "warp");
    ok(!!w && w.map === "peat", "ทางออกเหนือวาปไป peat (ป่าพรุเปิดแล้ว)", w);
    const want = getMap("peat").entryCell("south");
    ok(b.p.mapId === "peat" && b.p.x === want.x && b.p.y === want.y, "ตำแหน่งใหม่ = จุดเข้า south ของป่าพรุ", { mapId: b.p.mapId, x: b.p.x, y: b.p.y, want });
  }
  const g = mapGraph(MAPS);
  ok(J(g[ID]) === J(["thung-na", "peat"]) && g["thung-na"].includes(ID) && !g["ban-pak-ao"].includes(ID), "กราฟแมพ: ทุ่งนา ↔ ป่าชายเลน สองทาง · ปากอ่าวไม่ติดป่าชายเลนโดยตรง", g);

  group("แผนที่โลก: เปิดแล้ว (CLOSED_MAPS ว่าง) ปุ่ม นำไป ใช้ตามกราฟ");
  ok(ZONE_MAP.mangrove === ID && mapOfZone("mangrove") === ID && zoneOfMap(ID)?.id === "mangrove", "ZONE_MAP.mangrove = pa-chai-len");
  ok(CLOSED_MAPS.size === 0 && !CLOSED_MAPS.has(ID), "CLOSED_MAPS ไม่มี pa-chai-len แล้ว (เปิดพร้อมทางเชื่อม)");
  const fromTn = goDecision("mangrove", "thung-na", g);
  ok(fromTn.enabled && fromTn.exitTo === ID && fromTn.reason === null, "จากทุ่งนา: ปุ่ม 'นำไป' ใช้ได้ → goToExitTo('pa-chai-len')", fromTn);
  const fromBay = goDecision("mangrove", "ban-pak-ao", g);
  ok(fromBay.enabled && fromBay.exitTo === "pa-chai-len" && fromBay.reason === null, "จากปากอ่าว: กดนำไปได้เลย (เดินข้ามแมพหลายทอดอัตโนมัติ — ผู้ใช้สั่ง 2026-10-10)", fromBay);
  const dIn = goDecision("mangrove", ID, g);
  ok(dIn.label === "อยู่ที่นี่แล้ว" && !dIn.enabled, "ยืนในป่าชายเลน: ปุ่มขึ้น 'อยู่ที่นี่แล้ว'", dIn);
  ok(goDecision("paddy", ID, g).enabled && goDecision("paddy", ID, g).exitTo === "thung-na", "จากป่าชายเลน → โซนทุ่งนา: ใช้ได้ (ทางออกใต้)");
  const dNone = goDecision("mangrove", null, g);
  ok(!dNone.enabled && dNone.exitTo === null, "ไม่ทราบแมพปัจจุบัน: ปิดปุ่ม", dNone);
  const exitTn = (() => { const ex = M.exits.find((e) => e.to === "thung-na")!; return ex; })();
  ok(!!exitTn, "ป่าชายเลนยังมีทางออกใต้ไปทุ่งนา (goToExitTo ใช้ทางออกแรกที่ to ตรง)");
  // แมพ 9–13 (mist/naga/hima/giant/rahu) ผูกโซนภายหลัง → ผูกครบ 14 โซน
  ok(Object.values(ZONE_MAP).filter(Boolean).length === 14 && ZONE_MAP.mangrove === ID, "โซนที่ผูกกับแมพ 14 โซน (bay/paddy/mangrove/city/peat/cave/fall/red/ruin/mist/naga/hima/giant/rahu) · mangrove = ป่าชายเลน", ZONE_MAP);
  ok(!/pa-chai-len|mangrove/.test(readFileSync("client/src/ui/worldMapWindow.ts", "utf8").replace(/ป่าชายเลน/g, "")), "หน้าต่างแผนที่โลกไม่มีโค้ดเฉพาะแมพนี้ (ผูกผ่านตาราง ZONE_MAP เท่านั้น)");
  ok(/"pa-chai-len": \[\d+, \d+\]/.test(readFileSync("client/src/worldmap.ts", "utf8")), "แผนที่โลกแบบเก่า (client/src/worldmap.ts) มีพิกัดจุดของแมพนี้");

  group("ชุดโทนสี");
  ok(/MAPS = \[[^\]]*"pa-chai-len"[^\]]*\]/.test(readFileSync("tools/build_tones.py", "utf8")), "build_tones.py มี pa-chai-len ในลิสต์ MAPS");
  for (const tone of ["comfort", "soft"]) {
    const f = `client/public/tones/${tone}/maps/${ID}/ground.webp`;
    ok(existsSync(f) && webpSize(f).w === 2560 && webpSize(f).h === 1792, `โทน ${tone}: ground.webp 2560×1792`);
    ok(["mg-tree-tall", "decor-pond-reeds", "mg-bamboo"].every((k) => existsSync(`client/public/tones/${tone}/sprites/props/pcl/${k}.png`)) && existsSync(`client/public/tones/${tone}/sprites/props/hires/mg-tree-tall.png`), `โทน ${tone}: ภาพ props ของชุด pcl + hires`);
  }

  console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
  process.exit(fail ? 1 : 0);
})();
