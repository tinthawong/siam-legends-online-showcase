// เทสต์เดินสองทิศ ban-pak-ao ↔ thung-na ด้วย MapRoom จริงในโหนด (ไม่มี wrangler/ฐานข้อมูล: save/chat ถูกแทนด้วยตัวจำลอง)
// ตรวจ: เดินเข้าทางออกแล้ว server วาป (warp) ไปแมพ/จุดเข้าที่ถูก · จุดโผล่ไม่อยู่ในทางออกของแมพนั้น (ไม่เด้งกลับทันที) · ทุกจุดเข้าเดินถึงทุกทางออก
// รัน: node tools/run_test_thung_na_warp.mjs
import { MapRoom } from "../server/src/MapRoom";
import { MAPS, getMap } from "../shared/map";
import { pathNear, pathTo } from "../shared/pathfind";
import { readFileSync } from "node:fs";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
const J = (v: unknown) => JSON.stringify(v);
type Msg = Record<string, unknown> & { t: string };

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
const cells = (m: ReturnType<typeof getMap>, e: { x0: number; y0: number; x1: number; y1: number }) => {
  const out: { x: number; y: number }[] = [];
  for (let y = e.y0; y <= e.y1; y++) for (let x = e.x0; x <= e.x1; x++) out.push({ x, y });
  return out;
};
async function walkInto(mapId: string, from: { x: number; y: number }, exitIdx: number) {
  const { room, p, log, saved } = makeRoom(mapId);
  const m = getMap(mapId), ex = m.exits[exitIdx];
  p.x = from.x; p.y = from.y;
  // เดินด้วยเส้นทางจริงจาก A* ของเกม ไปช่องของทางออกที่ถึงได้ช่องแรก
  let path = null;
  for (const c of cells(m, ex)) { path = pathTo(m, from.x, from.y, c.x, c.y); if (path) break; }
  if (!path) return { path: null as null, ex };
  p.path = path.slice();
  room.advance(p, Date.now() + 1e9);   // เวลาล้ำหน้า = เดินจนจบ path ในครั้งเดียว
  await new Promise((r) => setTimeout(r, 5));
  return { path, p, log, saved, ex, m };
}

(async () => {
  group("โครงทางออก/จุดเข้า (เส้นทางใหม่ 2026-10-20: บ้านปากอ่าว ↔ นครสุวรรณ ↔ ทุ่งนา)");
  const SB = getMap("ban-pak-ao"), TN = getMap("thung-na"), NS0 = getMap("nakhon-suwan");
  ok(TN.W === 64 && TN.H === 43, "thung-na ขนาด 64×43", [TN.W, TN.H]);
  const sbToNs = SB.exits.find((e) => e.to === "nakhon-suwan")!, tnWest = TN.exits[0];
  ok(SB.exits.length === 2 && SB.exits.some((e) => e.to === "siam-beach") && !!sbToNs && sbToNs.entry === "pakao" && !!NS0.entries.pakao, "บ้านปากอ่าว → นครสุวรรณ (entry pakao) + หาดสยาม (2026-10-21) และนครสุวรรณมี pakao", SB.exits);
  ok(tnWest.to === "nakhon-suwan" && tnWest.entry === "south" && !!NS0.entries.south, "ทุ่งนาฝั่งตะวันตก → นครสุวรรณ (entry south) · เดิมไปบ้านปากอ่าว", tnWest);
  ok(!TN.exits.some((e) => e.to === "ban-pak-ao") && !SB.exits.some((e) => e.to === "thung-na"), "ไม่มีทางตรงบ้านปากอ่าว ↔ ทุ่งนาแล้ว");
  ok(TN.exits.some((e) => e.to === "nakhon-suwan" && e.label === "นครสุวรรณ" && e.entry === "south"), "ทางออกบน = นครสุวรรณ (nakhon-suwan, entry south)");
  const nsTo = (to: string) => NS0.exits.filter((e) => e.to === to);
  ok(nsTo("ban-pak-ao").length === 1 && nsTo("ban-pak-ao").every((e) => e.entry === "north") && nsTo("thung-na").length === 1 && nsTo("thung-na")[0].entry === "north", "นครสุวรรณ: 1 ทาง → บ้านปากอ่าว (north) · 1 ทาง → ทุ่งนา (north)", NS0.exits);

  group("บ้านปากอ่าว → นครสุวรรณ (เดินเข้าทางออกเหนือ)");
  const a = await walkInto("ban-pak-ao", SB.entryCell("north"), SB.exits.indexOf(sbToNs));
  ok(!!a.path, "มีเส้นทางจากจุดเข้า north ของบ้านปากอ่าวไปทางออก");
  if (a.p) {
    const w = a.log.find((m) => m.t === "warp");
    ok(!!w && w.map === "nakhon-suwan", "server ส่ง warp ไป nakhon-suwan", w);
    const want = NS0.entryCell("pakao");
    ok(a.p.mapId === "nakhon-suwan" && a.p.x === want.x && a.p.y === want.y, "ตำแหน่งใหม่ = จุดเข้า pakao (ถนนใต้)", { mapId: a.p.mapId, x: a.p.x, y: a.p.y, want });
    ok(a.saved.length === 1 && a.saved[0].mapId === "nakhon-suwan", "บันทึกแมพ+ตำแหน่งใหม่ก่อนวาป", a.saved);
    ok(!NS0.exitAt(a.p.x, a.p.y), "จุดโผล่ไม่อยู่ในทางออกของนครสุวรรณ (ไม่วาปกลับทันที)");
    ok(a.log.some((m) => m.t === "__closed"), "ปิด socket หลังวาป");
  }

  group("นครสุวรรณ → บ้านปากอ่าว / ทุ่งนา (ทุกทางออก จากจุดเข้า pakao / south)");
  for (const [idx, e] of NS0.exits.entries()) for (const from of ["pakao", "south"]) {
    if (!MAPS[e.to]) {   // สะพานตะวันออก (ผัง v7) = ยังไม่เปิด
      const r = await walkInto("nakhon-suwan", NS0.entryCell(from), idx);
      ok(!!r.path && !r.log.some((m) => m.t === "warp") && r.log.some((m) => m.t === "notice" && m.text === "เส้นทางนี้ยังไม่เปิด"), `จาก ${from} → ${e.to} (ยังไม่เปิด): แจ้ง "เส้นทางนี้ยังไม่เปิด" ไม่วาป`, r.log.filter((m) => m.t !== "path"));
      continue;
    }
    const r = await walkInto("nakhon-suwan", NS0.entryCell(from), idx);
    ok(!!r.path, `จาก ${from} เดินถึงทางออก → ${e.to} #${idx}`);
    if (!r.p) continue;
    const w = r.log.find((m) => m.t === "warp"), dest = getMap(e.to), want = dest.entryCell(e.entry ?? "");
    ok(!!w && w.map === e.to && r.p.x === want.x && r.p.y === want.y && !dest.exitAt(r.p.x, r.p.y), `จาก ${from} → ${e.to} โผล่ที่จุดเข้า ${e.entry} ไม่อยู่ในทางออก`, { w, x: r.p.x, y: r.p.y, want });
  }

  group("ทุ่งนาฝั่งตะวันตก → นครสุวรรณ");
  {
    const b = await walkInto("thung-na", TN.entryCell("west"), 0);
    ok(!!b.path, "มีเส้นทางจากจุดเข้า west ไปทางออกซ้าย");
    if (b.p) {
      const w = b.log.find((m) => m.t === "warp"), want = NS0.entryCell("south");
      ok(!!w && w.map === "nakhon-suwan" && b.p.x === want.x && b.p.y === want.y, "server วาปไปนครสุวรรณ จุดเข้า south (ข้างพอร์ทัลริมน้ำตก)", { w, x: b.p.x, y: b.p.y, want });
    }
  }

  group("ทางออกบน → นครสุวรรณ (เปิดแล้ว): วาปไป nakhon-suwan จุดเข้า south");
  const NS = getMap("nakhon-suwan");
  const c = await walkInto("thung-na", TN.entryCell("west"), TN.exits.findIndex((e) => e.to === "nakhon-suwan"));
  ok(!!c.path, "เดินถึงทางออกบนได้");
  if (c.p) {
    const w = c.log.find((m) => m.t === "warp");
    ok(!!w && w.map === "nakhon-suwan", "server ส่ง warp ไป nakhon-suwan", w);
    const want = NS.entryCell("south");
    ok(c.p.mapId === "nakhon-suwan" && c.p.x === want.x && c.p.y === want.y, "ตำแหน่งใหม่ = จุดเข้า south ของนครสุวรรณ", { mapId: c.p.mapId, x: c.p.x, y: c.p.y, want });
    ok(!NS.exitAt(c.p.x, c.p.y), "จุดโผล่ไม่อยู่ในทางออกของนครสุวรรณ (ไม่วาปกลับทันที)");
  }

  group("ทุกจุดเข้า/จุดเกิด เดินถึงทุกทางออก และ NPC (ด้วย A* จริง)");
  const starts: [string, { x: number; y: number }][] = [["spawn", TN.spawn], ["west", TN.entryCell("west")], ["north", TN.entryCell("north")]];
  for (const [name, s] of starts) {
    ok(TN.isWalkable(s.x, s.y), `${name} เดินได้`, s);
    for (const e of TN.exits) ok(cells(TN, e).some((cc) => !!pathTo(TN, s.x, s.y, cc.x, cc.y)), `${name} → ทางออก ${e.to}`);
    const npc = TN.npcPos["npc_farmer"];
    ok(!!npc && !!pathTo(TN, s.x, s.y, npc.x, npc.y), `${name} → ลุงบุญ`, npc);
  }
  for (const e of SB.exits.filter((e) => e.to === "nakhon-suwan")) ok(cells(SB, e).some((cc) => !!pathTo(SB, SB.entryCell("north").x, SB.entryCell("north").y, cc.x, cc.y)), "ban-pak-ao: จุดเข้า north → ทางออกไป thung-na");
  group("ผู้เล่นที่บันทึกตำแหน่งไว้ในแมพเก่า");
  ok(!TN.isWalkable(10, 43) && !TN.isWalkable(0, 0), "แถว 43 / ช่องมุมที่เดินไม่ได้ → เกมใช้จุดเกิด (MapRoom: isWalkable ? ตำแหน่งเดิม : spawn)");
  // ---------- C1: ทางเชื่อมทุ่งนา ↔ ป่าชายเลน (pa-chai-len) ----------
  group("C1: ทางออกเดิมของทุ่งนาทุกทางเหมือนเดิม + ทางใหม่ต่อท้าย");
  const PL = getMap("pa-chai-len");
  const toPl = TN.exits.find((e) => e.to === "pa-chai-len")!, plIdx = TN.exits.indexOf(toPl);
  ok(TN.exits.length === 3 && plIdx === 2, "ทุ่งนามี 3 ทางออก ทางใหม่เป็นลำดับที่ 3 (ต่อท้าย)", TN.exits.map((e) => e.to));
  ok(TN.exits[0].to === "nakhon-suwan" && TN.exits[0].entry === "south" && TN.exits[0].x0 === 0 && TN.exits[0].y0 === 3 && TN.exits[0].x1 === 1 && TN.exits[0].y1 === 4, "ทางออกซ้าย → ban-pak-ao (entry north) ช่อง x0–1 y3–4 เหมือนเดิม", TN.exits[0]);
  ok(TN.exits[1].to === "nakhon-suwan" && TN.exits[1].entry === "south" && TN.exits[1].x0 === 31 && TN.exits[1].x1 === 32 && TN.exits[1].y0 === 0 && TN.exits[1].y1 === 1 && !!MAPS["nakhon-suwan"], "ทางออกบน x31–32 → todo-nakhon (ไม่มีแมพ 'ยังไม่เปิด') เหมือนเดิม", TN.exits[1]);
  ok(J(TN.entries.west) === J({ x: 5, y: 4 }) && J(TN.entries.north) === J({ x: 31, y: 3 }) && J(TN.entries.east) === J({ x: 58, y: 15 }), "entry west (5,4) / north (31,3) (ย้ายลง 1 ช่อง ให้ห่างกรอบทางออกนครสุวรรณ ≥ 2 ช่อง) · east (58,15) ใหม่");
  ok(toPl.entry === "south" && toPl.x0 === 60 && toPl.y0 === 14 && toPl.x1 === 61 && toPl.y1 === 16, "ทางออกใหม่ (60,14)–(61,16) → pa-chai-len entry south", toPl);
  ok(PL.entries.south && PL.entryCell("south").x === 40 && PL.entryCell("south").y === 53, "จุดเข้า south ของป่าชายเลน = (40,53)");

  group("C1: ทางออกใหม่ไม่ทับเขตมอน เดินถึงจากจุดเข้า west/north · entry east ไม่วาปเอง");
  const exitCells = cells(TN, toPl), walkable = exitCells.filter((cc) => TN.isWalkable(cc.x, cc.y));
  ok(walkable.length >= 4, `ช่องเดินได้ในทางออกใหม่ ≥ 4 (ได้ ${walkable.length})`);
  for (const [zn, z] of Object.entries(TN.zones)) ok(exitCells.every((cc) => !(cc.x >= z.x0 && cc.x <= z.x1 && cc.y >= z.y0 && cc.y <= z.y1)), `ทางออกใหม่ไม่ทับเขตมอน ${zn}`);
  for (const nm of ["west", "north"]) { const f = TN.entryCell(nm); ok(walkable.every((cc) => !!pathTo(TN, f.x, f.y, cc.x, cc.y)), `จุดเข้า ${nm} → ทุกช่องเดินได้ของทางออกใหม่`); }
  const east = TN.entryCell("east");
  ok(east.x === 58 && east.y === 15 && TN.isWalkable(east.x, east.y) && !TN.exitAt(east.x, east.y) && !exitCells.some((cc) => cc.x === east.x && cc.y === east.y), "entry east เดินได้ ไม่อยู่ในทางออกใด", east);
  {
    const { room, p, log, saved } = makeRoom("thung-na");
    p.x = east.x; p.y = east.y; p.path = [];
    room.advance(p, Date.now() + 1e9);   // ยืนอยู่เฉย ๆ ที่ entry east: ไม่มี path = ไม่ก้าว ไม่วาป
    await new Promise((r) => setTimeout(r, 5));
    ok(!log.some((m) => m.t === "warp") && p.mapId === "thung-na" && p.x === 58 && p.y === 15 && saved.length === 0, "ผู้เล่นที่ยืนที่ entry east ไม่วาปเอง", { log: log.map((m) => m.t), x: p.x, y: p.y });
  }

  group("C1: ทุ่งนา → ป่าชายเลน (เดินเข้าทางออกใหม่จาก west และ north) โผล่ที่จุดเกิดใต้ (40,53)");
  for (const nm of ["west", "north"]) {
    const r = await walkInto("thung-na", TN.entryCell(nm), plIdx);
    ok(!!r.path, `มีเส้นทางจากจุดเข้า ${nm} ถึงทางออกใหม่`);
    if (r.p) {
      const w = r.log.find((m) => m.t === "warp");
      ok(!!w && w.map === "pa-chai-len", `(${nm}) server ส่ง warp ไป pa-chai-len`, w);
      ok(r.p.mapId === "pa-chai-len" && r.p.x === 40 && r.p.y === 53, `(${nm}) ตำแหน่งใหม่ = (40,53)`, { mapId: r.p.mapId, x: r.p.x, y: r.p.y });
      ok(r.saved.length === 1 && r.saved[0].mapId === "pa-chai-len", `(${nm}) บันทึกแมพ+ตำแหน่งใหม่ก่อนวาป`, r.saved);
      ok(!PL.exitAt(r.p.x, r.p.y), `(${nm}) จุดโผล่ไม่อยู่ในทางออกของป่าชายเลน (ไม่วาปกลับทันที)`);
      ok(r.log.some((m) => m.t === "__closed"), `(${nm}) ปิด socket หลังวาป`);
    }
  }

  group("C1: ป่าชายเลน → ทุ่งนา (ทางออกใต้) โผล่ที่ entry east (58,15) ไม่ใช่ north");
  {
    const south = PL.exits.find((e) => e.to === "thung-na")!;
    const r = await walkInto("pa-chai-len", PL.entryCell("south"), PL.exits.indexOf(south));
    ok(!!r.path, "มีเส้นทางจากจุดเข้า south ถึงทางออกใต้");
    if (r.p) {
      const w = r.log.find((m) => m.t === "warp");
      ok(!!w && w.map === "thung-na", "server ส่ง warp ไป thung-na", w);
      ok(r.p.mapId === "thung-na" && r.p.x === 58 && r.p.y === 15, "ตำแหน่งใหม่ = entry east (58,15)", { x: r.p.x, y: r.p.y });
      ok(!TN.exitAt(r.p.x, r.p.y), "จุดโผล่ไม่อยู่ในทางออกของทุ่งนา (ไม่วาปกลับทันที)");
    }
  }
  group("C1: ทางออกเหนือของป่าชายเลน → peat (เปิดแล้ว)");
  {
    const north = PL.exits.find((e) => e.to === "peat")!;
    const r = await walkInto("pa-chai-len", PL.entryCell("south"), PL.exits.indexOf(north));
    ok(!!r.path && r.log.some((m) => m.t === "warp" && m.map === "peat") && !!MAPS["peat"], "เดินถึงแล้ววาปไป peat", r.log.map((m) => m.t));
  }

  group("ป่าพรุ ↔ ถ้ำมรกต (เดินเข้าประตูแล้ววาปจริง)");
  {
    const PE = getMap("peat"), EC = getMap("emerald-cave");
    const toCave = PE.exits.find((e) => e.to === "emerald-cave")!;
    const r1 = await walkInto("peat", PE.entryCell("south"), PE.exits.indexOf(toCave));
    ok(!!r1.path, "มีเส้นทางจากจุดเข้า south ของป่าพรุไปประตูถ้ำมรกต");
    if (r1.p) {
      const w = r1.log.find((m) => m.t === "warp");
      ok(!!w && w.map === "emerald-cave", "server ส่ง warp ไป emerald-cave", w);
      const want = EC.entryCell("south");
      ok(r1.p.mapId === "emerald-cave" && r1.p.x === want.x && r1.p.y === want.y, "ตำแหน่งใหม่ = entry south ของถ้ำ", { x: r1.p.x, y: r1.p.y, want });
    }
    {   // แตะบนพื้นที่วาปที่เดินไม่ได้ (ป่าไม้ข้างทางแคบ) = เดินไปช่องเดินได้ใกล้สุดแล้ววาป ไม่เงียบ
      const rr = PE.exitReach(PE.exits.indexOf(toCave));
      let bad: { x: number; y: number } | null = null;
      for (let y = rr.y0; y <= rr.y1 && !bad; y++) for (let x = rr.x0; x <= rr.x1; x++) if (!PE.isWalkable(x, y)) { bad = { x, y }; break; }
      ok(!!bad, "มีช่องเดินไม่ได้ในพื้นที่วาปของประตูถ้ำ (ทางแคบ)", rr);
      const nb = (await import("../shared/pathfind")).nearestWalkable(PE, bad!.x, bad!.y, 8);
      ok(!!nb && PE.isWalkable(nb.x, nb.y) && Math.max(Math.abs(nb.x - bad!.x), Math.abs(nb.y - bad!.y)) <= 8, "nearestWalkable หาช่องเดินได้ใกล้สุดเจอ", nb);
      const { room, p, log } = makeRoom("peat");
      const s0 = PE.entryCell("north"); p.x = s0.x; p.y = s0.y;
      p.ws.deserializeAttachment = () => ({ id: p.id });
      await room.webSocketMessage(p.ws, JSON.stringify({ t: "move", x: bad!.x, y: bad!.y }));
      ok(p.path.length > 0, "สั่งเดินไปที่ช่องเดินไม่ได้ในพื้นที่วาป → server ตั้งเส้นทางให้ (ไม่เงียบ)", { bad, path: p.path.length });
      room.advance(p, Date.now() + 1e9);
      await new Promise((r) => setTimeout(r, 5));
      ok(log.some((m) => m.t === "warp" && m.map === "emerald-cave"), "เดินถึงแล้ววาปไปถ้ำมรกต", log.map((m) => m.t));
      const far = { x: 5, y: 5 };
      p.path = []; const before = p.path.length;
      await room.webSocketMessage(p.ws, JSON.stringify({ t: "move", x: far.x, y: far.y }));
      ok(p.path.length === before, "แตะช่องเดินไม่ได้นอกพื้นที่วาป = ยังไม่ทำอะไรเหมือนเดิม");
    }
    const back = EC.exits.find((e) => e.to === "peat")!;
    const r2 = await walkInto("emerald-cave", EC.entryCell("south"), EC.exits.indexOf(back));
    ok(!!r2.path, "มีเส้นทางจากจุดเข้าถ้ำไปประตูกลับป่าพรุ");
    if (r2.p) {
      const w = r2.log.find((m) => m.t === "warp");
      const want = PE.entryCell("north");
      ok(!!w && w.map === "peat" && r2.p.x === want.x && r2.p.y === want.y, "ถ้ำ → ป่าพรุ: warp + ตำแหน่ง = entry north", { w, x: r2.p.x, y: r2.p.y, want });
    }
    const next = EC.exits.find((e) => e.to === "rainforest-waterfall")!;
    const r3 = await walkInto("emerald-cave", EC.entryCell("south"), EC.exits.indexOf(next));
    const RW = getMap("rainforest-waterfall");
    ok(!!r3.path && r3.log.some((m) => m.t === "warp" && m.map === "rainforest-waterfall") && r3.p!.x === RW.entryCell("south").x && r3.p!.y === RW.entryCell("south").y, "ประตูซ้ายของถ้ำ → ป่าดิบชื้นน้ำตก (entry south)", r3.log?.map((m) => m.t));
    const back2 = RW.exits.find((e) => e.to === "emerald-cave")!;
    const r4 = await walkInto("rainforest-waterfall", RW.entryCell("south"), RW.exits.indexOf(back2));
    ok(!!r4.path && r4.log.some((m) => m.t === "warp" && m.map === "emerald-cave") && r4.p!.x === EC.entryCell("west").x && r4.p!.y === EC.entryCell("west").y, "ป่าดิบชื้นน้ำตก → ถ้ำ: warp + ตำแหน่ง = entry west", r4.log?.map((m) => m.t));
    const toRed = RW.exits.find((e) => e.to === "red-field")!;
    const RF = getMap("red-field");
    const r5 = await walkInto("rainforest-waterfall", RW.entryCell("south"), RW.exits.indexOf(toRed));
    ok(!!r5.path && r5.log.some((m) => m.t === "warp" && m.map === "red-field") && r5.p!.x === RF.entryCell("south").x && r5.p!.y === RF.entryCell("south").y, "ประตูซ้ายของน้ำตก → ทุ่งดินแดง: warp + ตำแหน่ง = จุดเข้า south")
  }

  group("C1: ซอกตัน (61,17),(61,18) ถูกบล็อก — ไม่ให้ auto/มอนเข้าพอร์ทัลเอง");
  ok(!TN.isWalkable(61, 17) && !TN.isWalkable(61, 18), "(61,17) และ (61,18) เดินไม่ได้");
  ok(TN.isWalkable(60, 14) && TN.isWalkable(60, 15) && TN.isWalkable(60, 16) && TN.isWalkable(61, 16) && !TN.isWalkable(61, 15), "ช่องทางออกใหม่ (60,14),(60,15),(60,16),(61,16) ยังเดินได้ (4 ช่อง)");
  const tnLayout = JSON.parse(readFileSync("shared/data/maps/thung-na.json", "utf8")) as { blocked: number[][] };
  ok(J(tnLayout.blocked) === J([[61, 17], [61, 18]]), "ไฟล์ผังมี blocked เฉพาะสองช่องนี้ (มาจากสคริปต์ EXTRA_BLOCKED)", tnLayout.blocked);
  const kz = TN.zones.banded_krait;
  let kReach = 0;
  for (const [zn, z] of Object.entries(TN.zones)) {
    let r = 0;
    for (let y = z.y0; y <= z.y1; y++) for (let x = z.x0; x <= z.x1; x++) if (TN.isWalkable(x, y) && pathTo(TN, TN.spawn.x, TN.spawn.y, x, y)) r++;
    ok(r / z.count >= 4, `เขต ${zn}: ช่องเดินถึง ${r} ช่อง ≥ 4 ช่องต่อตัว (${(r / z.count).toFixed(1)})`);
    if (zn === "banded_krait") kReach = r;
  }
  ok(kReach === 125, "เขตงูสามเหลี่ยมเดินถึง 125 ช่อง (เดิม 127 หัก 2 ช่องซอก)", kReach);
  ok(cells(TN, toPl).filter((cc) => TN.isWalkable(cc.x, cc.y)).length === 4 && ["west", "north", "east"].every((nm) => cells(TN, toPl).filter((cc) => TN.isWalkable(cc.x, cc.y)).every((cc) => !!pathTo(TN, TN.entryCell(nm).x, TN.entryCell(nm).y, cc.x, cc.y))), "ทางออกใหม่ยังเดินถึงครบ 4 ช่องจากจุดเข้า west / north / east");
  // มอนไม่เกิดในช่องที่บล็อก (ปล่อยมอนจริง 40 รอบ)
  {
    let bad = 0, total = 0;
    for (let i = 0; i < 40; i++) {
      const { room } = makeRoom("thung-na"); room.spawnMobs();
      for (const m of (room.mobs as Map<string, { x: number; y: number }>).values()) { total++; if ((m.x === 61 && (m.y === 17 || m.y === 18)) || !TN.isWalkable(m.x, m.y)) bad++; }
    }
    ok(total === 40 * 69 && bad === 0,   // 34 ตัว ×2 (MOB_COUNT_MUL) + บอส 1
       "ปล่อยมอน 40 รอบ: ไม่มีมอนในช่องที่บล็อก/ช่องเดินไม่ได้", { total, bad });
  }
  // ประเมินเส้นทางตีมอนของ auto (pathNear ระยะ 1 ช่อง รัศมี auto 12) ทุกคู่ ช่องมอน × จุดเริ่มผู้เล่น: ต้องไม่ผ่านช่องทางออกใหม่
  {
    const inEx = (x: number, y: number) => x >= toPl.x0 && x <= toPl.x1 && y >= toPl.y0 && y <= toPl.y1;
    let paths = 0, hit = 0;
    for (const z of [TN.zones.banded_krait, TN.zones.haunted_scarecrow]) {
      for (let my = z.y0; my <= z.y1; my++) for (let mx = z.x0; mx <= z.x1; mx++) {
        if (!TN.isWalkable(mx, my)) continue;
        for (let sy = Math.max(0, my - 12); sy <= Math.min(TN.H - 1, my + 12); sy++) for (let sx = Math.max(0, mx - 12); sx <= Math.min(TN.W - 1, mx + 12); sx++) {
          if (!TN.isWalkable(sx, sy) || inEx(sx, sy)) continue;
          const pth = pathNear(TN, sx, sy, mx, my, 1);
          if (!pth) continue;
          paths++;
          if (pth.some((c) => inEx(c.x, c.y))) hit++;
        }
      }
    }
    ok(paths > 80000 && hit === 0, `เส้นทางตีมอนของ auto ในเขตงู+หุ่นไล่กา ${paths} เส้น ไม่มีเส้นผ่านช่องทางออกใหม่ (พบ ${hit})`, { paths, hit });
  }
  // ผู้เล่นที่บันทึกตำแหน่งไว้ในช่องที่บล็อก: เข้าเกมแล้วใช้จุดเกิด (MapRoom: isWalkable ? ตำแหน่งเดิม : spawn) ไม่ค้าง
  {
    const src = readFileSync("server/src/MapRoom.ts", "utf8");
    ok(/const pos = this\.map\.isWalkable\(ch\.x, ch\.y\) \? \{ x: ch\.x, y: ch\.y \} : this\.map\.spawn;/.test(src), "MapRoom ตอนเข้าแมพ: ตำแหน่งที่เดินไม่ได้ → จุดเกิด");
    for (const [x, y] of [[61, 17], [61, 18]]) {
      const pos = TN.isWalkable(x, y) ? { x, y } : TN.spawn;
      ok(pos.x === 5 && pos.y === 4 && TN.isWalkable(pos.x, pos.y) && !TN.exitAt(pos.x, pos.y), `ผู้เล่นที่บันทึกไว้ที่ (${x},${y}) → จุดเกิด (5,4) เดินได้ ไม่อยู่ในทางออก`, pos);
    }
  }

  console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
  process.exit(fail ? 1 : 0);
})();
