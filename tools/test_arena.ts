// เทสต์แมพนัว (ผู้ใช้สั่ง 2026-10-31): ตีได้ทุกคน (ไม่สนเลเวลห่าง/ปาร์ตี้/กิลด์ · ช่องไหนก็ได้) · Lv.30+ · ตายไม่เสียเบี้ย · คืนชีพฟรีจุดสุ่ม · เกราะ 3 วิ · ขึ้นชื่อใครฆ่าใคร · ปุ่มเข้าแมพ
// รัน: node tools/run_ts.mjs tools/test_arena.ts
import { MapRoom } from "../server/src/MapRoom";
import { getMap, MAPS } from "../shared/map";
import { derive, newStats } from "../shared/game";
import { NO_GEAR } from "../shared/equipment";
import { ARENA_ENABLED, ARENA_MAP, ARENA_SPAWNS, isPkZone } from "../shared/arenaConfig";
let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const sql: string[] = [];
const mkSt = (q: string): any => ({ bind: () => mkSt(q), first: async () => ({ created_at: 1 }), all: async () => ({ results: [{ name: "a", kills: 3 }] }), run: async () => { sql.push(q); return {}; } });
const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: { prepare: (q: string) => mkSt(q), batch: async () => [] } } as never) as unknown as Record<string, any>;
room.map = getMap(ARENA_MAP); room.channel = 1;
const logs: Record<string, any[]> = {};
const mkP = (id: string, level: number, money: number) => {
  const st = newStats(), der = derive(level, st, NO_GEAR); logs[id] = [];
  const p: Record<string, any> = { id, kind: "player", name: id, userId: "u-" + id, x: 24, y: 13, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp, level, dead: false,
    ws: { send: (s: string) => logs[id].push(...[].concat(JSON.parse(s))) }, der, st, points: 0, gear: NO_GEAR, money, quests: { active: {}, done: [] }, inv: new Map(), items: [], equip: {}, exp: 0, path: [], target: null, auto: false, skillReady: {}, cls: null, party: null };
  room.players.set(id, p); return p;
};
(async () => {
  ok(!!MAPS[ARENA_MAP] && MAPS[ARENA_MAP].name === "แมพนัว", "ลงทะเบียนแมพนัวแล้ว");
  ok(isPkZone(1, ARENA_MAP) && !isPkZone(1, "nakhon-suwan"), "แมพนัว = ตีผู้เล่นได้ทุกช่อง");
  const a = mkP("a", 200, 0), b = mkP("b", 31, 100_000), c = mkP("c", 29, 0);
  a.party = { members: ["u-a", "u-b"] }; b.party = a.party; a.gTag = "G"; b.gTag = "G";
  ok(room.pkBlock(a, b) === null, "เลเวลห่าง 169 + ปาร์ตี้/กิลด์เดียวกัน = ตีได้ (ช่อง 1)", room.pkBlock(a, b));
  ok(/Lv\.30/.test(room.pkBlock(a, c) ?? ""), "ต่ำกว่า Lv.30 ตีไม่ได้");
  b.hp = 1; room.pkDamage(a, b, 999, false, false, Date.now());
  ok(b.dead && b.money === 100_000 && a.money === 0, "ตายในแมพนัวไม่เสียเบี้ย", [b.money, a.money]);
  const kill = logs.a.find((m) => m.t === "arena_kill");
  ok(kill?.killer === "a" && kill?.victim === "b" && logs.b.some((m) => m.t === "arena_kill"), "ขึ้นชื่อใครฆ่าใคร (ทุกคนในห้อง)", kill);
  await new Promise((r) => setTimeout(r, 30));
  ok(sql.some((q) => /INSERT INTO arena_kills/.test(q)), "บันทึกคิลรายวัน", sql);
  const offer = [...logs.b].reverse().find((m) => m.t === "revive_offer");
  ok(offer?.cost === 0 && !offer?.pkTown, "คืนชีพที่แมพนัวฟรี", offer);
  await room.revivePaid(b, { reqId: "r1" }, Date.now());
  ok(!b.dead && ARENA_SPAWNS.some(([x, y]) => x === b.x && y === b.y), "คืนชีพที่จุดเกิดสุ่ม", [b.x, b.y]);
  ok(b.pkShieldUntil - Date.now() <= 3000 && b.pkShieldUntil - Date.now() > 2000, "เกราะอมตะ 3 วิ", b.pkShieldUntil - Date.now());
  for (let i = 0; i < 4; i++) { b.pkShieldUntil = 0; b.hp = 1; room.pkDamage(a, b, 999, false, false, Date.now()); await room.revivePaid(b, { reqId: "x" + i }, Date.now()); }
  ok(!b.dead, "แมพนัวตายกี่ครั้งก็คืนชีพในแมพได้ (ไม่ใช้กติกา PK 3 ครั้งกลับเมือง)");
  // ปุ่มเข้าแมพ (ห้องอื่น)
  const r2 = new MapRoom({ getWebSockets: () => [] } as never, { DB: { prepare: (q: string) => mkSt(q), batch: async () => [] } } as never) as unknown as Record<string, any>;
  r2.map = getMap("nakhon-suwan"); r2.channel = 1;
  let warped: unknown[] | null = null; r2.warp = async (...x: unknown[]) => { warped = x; };
  const lo: any[] = []; const q = { id: "q", kind: "player", name: "q", userId: "u-q", level: 20, dead: false, ws: { send: (s: string) => lo.push(JSON.parse(s)) } };
  r2.players.set("q", q);
  await r2.webSocketMessage({ deserializeAttachment: () => ({ id: "q" }) }, JSON.stringify({ t: "arena_go" }));
  if (ARENA_ENABLED) ok(!warped && lo.some((m) => m.t === "notice" && /Lv\.30/.test(m.text)), "Lv.20 กดปุ่ม = เข้าไม่ได้", lo);
  else ok(!warped && lo.some((m) => m.t === "notice" && /เร็ว ๆ นี้/.test(m.text)), "ปิดแมพนัว (ARENA_ENABLED=false): กดปุ่ม = เร็ว ๆ นี้ ไม่วาป", lo);
  q.level = 40; await r2.webSocketMessage({ deserializeAttachment: () => ({ id: "q" }) }, JSON.stringify({ t: "arena_go" }));
  if (ARENA_ENABLED) ok(Array.isArray(warped) && (warped as unknown[])[1] === ARENA_MAP && /^spawn\d$/.test(String((warped as unknown[])[2])), "Lv.40 กดปุ่ม = วาปเข้าแมพนัวจุดสุ่ม", warped);
  else ok(!warped, "ปิดแมพนัว: Lv.40 ก็เข้าไม่ได้", warped);
  console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
  process.exit(fail ? 1 : 0);
})();
