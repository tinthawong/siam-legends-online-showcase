// เทสต์จำกัดการคำนวณเส้นทางของคำสั่ง move (2026-11-05: A* ต่อข้อความ 40 ครั้ง/วิต่อ socket = ห้องค้าง)
// โควตา MOVE_PATH_RATE · เกินโควตา = รวมเป็นปลายทางล่าสุดทำใน tick · ปลายทางที่ไปไม่ได้จำไว้ NO_PATH_CACHE_MS · เส้นทางยาวข้ามแมพใหญ่ยังได้
// รัน: node tools/run_ts.mjs tools/test_move_rate.ts
import { MapRoom, MOVE_PATH_RATE, NO_PATH_CACHE_MS } from "../server/src/MapRoom";
import { getMap, MAPS } from "../shared/map";
import { derive, newStats } from "../shared/game";
import { NO_GEAR } from "../shared/equipment";
import { PLAYER_MOVE_MS } from "../shared/constants";
import { pathTo } from "../shared/pathfind";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, i?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", n, i ?? ""); } };
const group = (n: string) => console.log("•", n);

const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: { prepare: () => ({}), batch: async () => [] } } as never) as unknown as Record<string, any>;
const map = getMap("ban-pak-ao");
room.map = map;
const cells: { x: number; y: number }[] = [];
for (let y = 0; y < map.H; y++) for (let x = 0; x < map.W; x++) if (map.isWalkable(x, y)) cells.push({ x, y });
const st = newStats(), der = derive(5, st, NO_GEAR);
const start = map.spawn ?? cells[0];
const p: Record<string, any> = { id: "p1", kind: "player", name: "A", userId: "u1", x: start.x, y: start.y, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp, level: 5, dead: false, ws: { send: () => {} }, der, st: { ...st }, gear: NO_GEAR, money: 0, quests: { active: {}, done: [] }, inv: new Map(), equip: {}, items: [], path: [], target: null, auto: false, skillReady: {}, skill: null, mapId: map.id, moveMs: PLAYER_MOVE_MS, nextAttackAt: 0, dashEndAt: 0, cls: null };
room.players.set("p1", p);
let repaths = 0;
const rp = room.repath.bind(room);
room.repath = (...a: unknown[]) => { repaths++; return rp(...a); };
const reachable = cells.filter((c) => Math.abs(c.x - start.x) + Math.abs(c.y - start.y) > 3 && pathTo(map, start.x, start.y, c.x, c.y)).slice(0, 40);
ok(reachable.length >= 20, "มีปลายทางให้ทดสอบ", reachable.length);

group("โควตา");
const t0 = 1_000_000;
for (let i = 0; i < 20; i++) room.moveCmd(p, reachable[i].x, reachable[i].y, t0);
ok(repaths === MOVE_PATH_RATE.burst, `20 คำสั่งพร้อมกัน คำนวณเส้นทาง ${MOVE_PATH_RATE.burst} ครั้ง`, repaths);
ok(p.moveWant && p.moveWant.x === reachable[19].x && p.moveWant.y === reachable[19].y, "ที่เกินโควตา = จำปลายทางล่าสุด", p.moveWant);
room.movePending(p, t0 + 50);
ok(repaths === MOVE_PATH_RATE.burst, "ยังไม่มีโควตา = รอ", repaths);
room.movePending(p, t0 + 250);
ok(repaths === MOVE_PATH_RATE.burst + 1 && !p.moveWant, "มีโควตาใหม่ = ทำปลายทางล่าสุดครั้งเดียว", { repaths, w: p.moveWant });
const last = p.path[p.path.length - 1];
ok(last && last.x === reachable[19].x && last.y === reachable[19].y, "เส้นทางไปปลายทางล่าสุด", last);
// อัตราต่อเนื่อง 40 คำสั่ง/วิ 3 วิ → คำนวณไม่เกิน burst + 5/วิ × 3
repaths = 0; p.moveTok = undefined;
for (let i = 0; i < 120; i++) { const now = t0 + 10_000 + i * 25; room.moveCmd(p, reachable[i % 20].x, reachable[i % 20].y, now); room.movePending(p, now); }
ok(repaths <= MOVE_PATH_RATE.burst + MOVE_PATH_RATE.perSec * 3 + 1, "สแปม 40/วิ 3 วิ = คำนวณไม่เกินโควตา", repaths);
ok(repaths >= MOVE_PATH_RATE.perSec * 3 - 1, "ยังเดินได้ตามโควตา", repaths);
p.dead = true; p.moveWant = { x: 1, y: 1 }; room.movePending(p, t0 + 99_000);
ok(p.moveWant === null, "สลบ = ทิ้งคำสั่งค้าง"); p.dead = false;

group("จำปลายทางที่ไปไม่ได้");
// หาช่องเดินได้ที่ไปไม่ถึงจากจุดเกิด (อยู่คนละเกาะ) ในแมพใดก็ได้
let un: { map: string; from: { x: number; y: number }; to: { x: number; y: number } } | null = null;
for (const id of Object.keys(MAPS)) {
  const m = getMap(id), s0 = m.spawn;
  if (!s0) continue;
  for (let y = 0; y < m.H && !un; y += 3) for (let x = 0; x < m.W && !un; x += 3) if (m.isWalkable(x, y) && !pathTo(m, s0.x, s0.y, x, y)) un = { map: id, from: s0, to: { x, y } };
  if (un) break;
}
// ไม่มีเกาะในแมพจริง = แมพจำลอง 20×20 มีกำแพงคอลัมน์ x=10 (ฝั่งขวาไปไม่ถึง)
const fake = { id: "fake", W: 20, H: 20, isWalkable: (x: number, y: number) => x >= 0 && y >= 0 && x < 20 && y < 20 && x !== 10, exitAt: () => null };
if (!un) un = { map: "fake", from: { x: 2, y: 2 }, to: { x: 15, y: 15 } };
if (un) {
  room.map = un.map === "fake" ? fake : getMap(un.map); p.x = un.from.x; p.y = un.from.y; p.path = []; p.moveTok = undefined; p.noPath = undefined;
  room.moveCmd(p, un.to.x, un.to.y, t0 + 200_000);
  ok(p.noPath && p.noPath.until === t0 + 200_000 + NO_PATH_CACHE_MS, "ไปไม่ได้ = จำไว้", p.noPath);
  const tokBefore = p.moveTok.n;
  room.moveCmd(p, un.to.x, un.to.y, t0 + 200_000);
  ok(p.noPath.until === t0 + 200_000 + NO_PATH_CACHE_MS && p.moveTok.n === tokBefore - 1, "ซ้ำภายในเวลา = ไม่รัน A* (ไม่ต่ออายุแคช)");
  room.moveCmd(p, un.to.x, un.to.y, t0 + 200_000 + NO_PATH_CACHE_MS + 1);
  ok(p.noPath.until === t0 + 200_000 + 2 * NO_PATH_CACHE_MS + 1, "หมดเวลาแล้วลองใหม่", p.noPath);
} else console.log("  (ไม่มีช่องที่ไปไม่ถึงในแมพ ข้าม)");

group("เส้นทางยาวในแมพใหญ่ (maxNodes เดิม 6000)");
for (const id of Object.keys(MAPS)) {
  const m = getMap(id), s0 = m.spawn;
  if (!s0 || m.W * m.H < 4000) continue;
  let far: { x: number; y: number; d: number } | null = null;
  for (let y = 0; y < m.H; y += 2) for (let x = 0; x < m.W; x += 2) { const d = Math.abs(x - s0.x) + Math.abs(y - s0.y); if (m.isWalkable(x, y) && (!far || d > far.d)) far = { x, y, d }; }
  if (!far) continue;
  const path = pathTo(m, s0.x, s0.y, far.x, far.y);
  if (path) ok(path.length > 0, `${id} (${m.W}×${m.H}): ไปจุดไกลสุด ${path.length} ก้าว`);
}

console.log(`\nผล: ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
