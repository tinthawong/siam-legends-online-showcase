// เทสต์ "สั่งเดินอัตโนมัติไปวาปแล้วต้องวาปจริง" (บั๊ก: เดินไปหยุดหน้าวาป ไม่เดินเข้าช่องวาป) ด้วย MapRoom จริงในโหนด (ไม่มี wrangler/DB)
// ที่มา: GameScene.goToExitTo หยุดห่างทางออก 3 ช่องโดยตั้งใจ (ไว้ให้บอท) แต่ปุ่มของผู้เล่น (แผนที่โลก "นำไป" / เควส "ไปทางออก") เรียกตัวเดียวกัน
// เทสต์: ก) เป้าหมายแบบเดิม (หยุดห่าง 3 ช่อง) ไม่วาปเลย = ทำให้เกิดซ้ำ ข) exitEntryCell ทุกทางออกที่เปิด จากหลายจุดเริ่ม → ส่ง move ผ่านข้อความจริง → เดินตาม tick จนวาปไปแมพที่ถูก ค) ทางออกไปแมพที่ยังไม่เปิด = ไม่เดินเข้า
// รัน: node tools/run_test_exit_walk.mjs
import { MapRoom } from "../server/src/MapRoom";
import { MAPS, getMap } from "../shared/map";
import { exitEntryCell } from "../shared/exitWalk";
import { pathTo, type Cell } from "../shared/pathfind";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
type Msg = Record<string, any> & { t: string };

function makeRoom(mapId: string, at: Cell) {
  const room = new MapRoom({ getWebSockets: () => [] } as never, {} as never) as unknown as Record<string, any>;
  room.map = getMap(mapId);
  room.save = async () => {}; room.chatLeft = () => {}; room.stopLoop = () => {};
  const log: Msg[] = [];
  const ws = { send: (s: string) => log.push(JSON.parse(s)), close: () => {}, deserializeAttachment: () => ({ id: "p1" }) };
  const p: Record<string, any> = {
    id: "p1", kind: "player", name: "เทสต์", userId: "u1", x: at.x, y: at.y, hp: 999, maxHp: 999, dead: false, mapId, seq: 1, warpLockUntil: 0,
    ws, path: [], nextStepAt: 0, target: null, auto: false, moveMs: 150, skill: null, pickup: null, talk: null,
  };
  room.players.set(p.id, p);
  return { room, p, log, ws };
}
/** ส่ง move จริง แล้วเดินตามเวลาจนวาป/หยุด (นาฬิกาจำลอง) · คืนข้อความ warp ถ้ามี */
async function walkTo(mapId: string, from: Cell, target: Cell): Promise<{ warp?: Msg; p: Record<string, any> }> {
  const { room, p, log, ws } = makeRoom(mapId, from);
  await room.webSocketMessage(ws, JSON.stringify({ t: "move", x: target.x, y: target.y }));
  let now = Date.now();
  for (let i = 0; i < 4000 && p.path.length && !p.warping; i++) { now += 100; room.advance(p, now); }
  await new Promise((r) => setTimeout(r, 5));
  return { warp: log.find((m) => m.t === "warp"), p };
}

/** เป้าหมายแบบเดิมของ goToExitTo: ช่องเดินได้ใกล้จุดที่ห่างกึ่งกลางทางออก (ครึ่งกว้าง + 3) ไปทางผู้เล่น */
function oldStop(m: ReturnType<typeof getMap>, e: { x0: number; y0: number; x1: number; y1: number }, from: Cell): Cell | null {
  const cx = (e.x0 + e.x1 + 1) / 2, cy = (e.y0 + e.y1 + 1) / 2, d = Math.hypot(from.x + 0.5 - cx, from.y + 0.5 - cy) || 1;
  const far = Math.max(e.x1 - e.x0 + 1, e.y1 - e.y0 + 1) / 2 + 3;
  const wx = cx + ((from.x + 0.5 - cx) / d) * far, wy = cy + ((from.y + 0.5 - cy) / d) * far;
  const tx = Math.floor(wx), ty = Math.floor(wy);
  let best: Cell | null = null, bd = Infinity;
  for (let r = 0; r <= 25 && !best; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    const x = tx + dx, y = ty + dy;
    if (!m.isWalkable(x, y)) continue;
    const dd = Math.hypot(x + 0.5 - wx, y + 0.5 - wy);
    if (dd < bd) { bd = dd; best = { x, y }; }
  }
  return best && !m.exitAt(best.x, best.y) ? best : null;
}

group("ก. ทำให้เกิดซ้ำ: เป้าหมายแบบเดิม (หยุดห่าง 3 ช่อง) ไม่วาป");
{
  let tried = 0, warped = 0;
  for (const [id, m] of Object.entries(MAPS)) for (const e of m.exits) {
    if (!MAPS[e.to]) continue;
    const from = m.entryCell(Object.keys(m.entries)[0] ?? null);
    const t = oldStop(m, e, from);
    if (!t) continue;
    const r = await walkTo(id, from, t); tried++; if (r.warp) warped++;
  }
  ok(tried >= 3 && warped === 0, `เดินไปเป้าแบบเดิมของทุกทางออกที่เปิด (${tried} เส้นทาง) → วาป ${warped} ครั้ง (ต้องเป็น 0 = ไปหยุดหน้าวาป ตรงกับอาการที่ผู้เล่นรายงาน)`);
}

group("ข. exitEntryCell: เดินเข้าวาปจริง ทุกทางออกที่เปิด จากหลายจุดเริ่ม");
for (const [id, m] of Object.entries(MAPS)) {
  const starts: Cell[] = [m.spawn, ...Object.keys(m.entries).map((n) => m.entryCell(n))];
  for (const e of m.exits) {
    if (!MAPS[e.to]) continue;
    for (const from of starts) {
      const cell = exitEntryCell(m, e.to, from);
      ok(!!cell && !!m.exitAt(cell.x, cell.y) && m.isWalkable(cell.x, cell.y), `${id}→${e.to} จาก (${from.x},${from.y}): เป้าหมายเป็นช่องเดินได้ในกรอบทางออก`, cell);
      if (!cell) continue;
      const r = await walkTo(id, from, cell);
      ok(!!r.warp && r.warp.map === e.to, `${id}→${e.to} จาก (${from.x},${from.y}): เดินถึงแล้ววาปไป ${e.to}`, { warp: r.warp, pos: [r.p.x, r.p.y] });
      ok(r.warp?.seq === 1, "ข้อความ warp แนบ seq");
    }
  }
}

group("ค. ทางออกไปแมพที่ยังไม่เปิด / ไม่มีทางออก");
{
  const ban = getMap("ban-pak-ao");
  ok(exitEntryCell(getMap("thung-na"), "nakhon-suwan", { x: 5, y: 5 }) !== null, "thung-na → nakhon-suwan (มีแมพแล้ว) = มีช่องเดินเข้าทางออก");
  ok(exitEntryCell(getMap("thung-na"), "todo-nakhon", { x: 5, y: 5 }) === null, "ทางออกไปแมพที่ไม่มีอยู่ (todo-nakhon) = null");
  ok(exitEntryCell(ban, "pa-chai-len", ban.spawn) === null, "ban-pak-ao ไม่มีทางออกตรงไป pa-chai-len = null");
  ok(exitEntryCell(ban, "nope", ban.spawn) === null, "แมพที่ไม่มีอยู่ = null");
}
group("ง. เลือกช่องที่ใกล้สุดตามเส้นทางจริง");
{
  const m = getMap("pa-chai-len"), a = exitEntryCell(m, "thung-na", { x: 35, y: 50 })!, b = exitEntryCell(m, "thung-na", { x: 44, y: 50 })!;
  ok(a.x < b.x, "ผู้เล่นอยู่ซ้าย → เลือกช่องฝั่งซ้ายของทางออกกว้าง · อยู่ขวา → ฝั่งขวา (ไม่ลากข้ามกรอบ)", { a, b });
  const pl = (c: Cell, f: Cell) => pathTo(m, f.x, f.y, c.x, c.y)!.length;
  ok(pl(a, { x: 35, y: 50 }) <= pl(b, { x: 35, y: 50 }) && pl(b, { x: 44, y: 50 }) <= pl(a, { x: 44, y: 50 }), "ช่องที่เลือกมีเส้นทางสั้นกว่าหรือเท่ากับอีกฝั่งเสมอ");
}
console.log(`\nผ่าน ${pass} ข้อ ไม่ผ่าน ${fail} ข้อ`); process.exit(fail ? 1 : 0);
