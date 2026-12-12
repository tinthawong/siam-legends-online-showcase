// เทสต์ตัวละครประกอบฉาก (shared/ambientBots.ts + server/src/ambientCrowd.ts) บน MapRoom จริง + SQLite ในหน่วยความจำ (ไม่แตะ D1 จริง)
// รัน: node tools/run_test_ambient_bots.mjs (รันสองรอบ: สวิตช์เปิดตามไฟล์ + --ambient-flag=off)
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { MapRoom } from "../server/src/MapRoom";
import { MAPS, getMap } from "../shared/map";
import { newStats, MOBS } from "../shared/game";
import { NAME_RE } from "../shared/constants";
import { AMBIENT_BOTS_ENABLED, AMBIENT_MAPS, ambientSpecs, ambientSpecsFor, ambientByName, isAmbientId } from "../shared/ambientBots";
import { isDungeonMap } from "../shared/dungeon";
import { isArenaMap } from "../shared/arenaConfig";
import { isDuelMap } from "../shared/duelRanked";
import { isWbMap } from "../shared/worldBoss";
import { TOWER_ID } from "../shared/tower";
import { ProfileEngine } from "../server/src/chat/profileRank";
import type { D1Like } from "../server/src/gearStore";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
const J = JSON.stringify;
const realSleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
console.log(`โหมด: AMBIENT_BOTS_ENABLED=${AMBIENT_BOTS_ENABLED}`);

// เวลาจำลอง (ทุกอย่างใน MapRoom อ่าน Date.now)
let T = Date.now();
Date.now = () => T;

type S = { sql: string; params: unknown[]; bind(...v: unknown[]): S; all<T>(): Promise<{ results: T[] }>; first<T>(): Promise<T | null>; run(): Promise<unknown> };
function makeDb() {
  const db = new DatabaseSync(":memory:");
  for (const f of readdirSync("migrations").filter((x) => x.endsWith(".sql")).sort()) db.exec(readFileSync(`migrations/${f}`, "utf8"));
  const stat = { selects: 0, maxVars: 0 };
  const mk = (sql: string, params: unknown[] = []): S => ({
    sql, params,
    bind: (...v) => { stat.maxVars = Math.max(stat.maxVars, v.length); if (v.length > 100) throw new Error("D1_ERROR: too many SQL variables"); return mk(sql, v.map((x) => (x === undefined ? null : x))); },
    all: async <T,>() => { if (/^SELECT name FROM characters WHERE name IN/.test(sql)) stat.selects++; return { results: db.prepare(sql).all(...(params as never[])) as T[] }; },
    first: async <T,>() => ((db.prepare(sql).get(...(params as never[])) as T | undefined) ?? null),
    run: async () => db.prepare(sql).run(...(params as never[])),
  });
  const d1 = {
    prepare: (sql: string) => mk(sql),
    batch: async (stmts: S[]) => { db.exec("BEGIN"); try { for (const s of stmts) db.prepare(s.sql).run(...(s.params as never[])); db.exec("COMMIT"); } catch (e) { db.exec("ROLLBACK"); throw e; } return []; },
  };
  const q = <T,>(sql: string, ...p: unknown[]) => db.prepare(sql).all(...(p as never[])) as T[];
  return { db, d1: d1 as unknown as D1Like, q, stat };
}
type Db = ReturnType<typeof makeDb>;
const seed = (d: Db, uid: string, name: string, level = 20, map = "ban-pak-ao") =>
  d.db.prepare("INSERT INTO characters (user_id, name, level, exp, map, x, y, gender, hair, eyes, str, agi, vit, int, dex, luk, stat_points, created_at, updated_at, money) VALUES (?, ?, ?, 0, ?, 5, 5, 'male', 'black', 'brown', 5, 5, 5, 5, 5, 5, 0, 0, 0, 100)").run(uid, name, level, map);

class FakeWs {
  sent: Record<string, any>[] = []; attach: unknown = null; closed = false;
  send(s: string) { const v = JSON.parse(s); if (Array.isArray(v)) this.sent.push(...v); else this.sent.push(v); }
  serializeAttachment(a: unknown) { this.attach = a; }
  deserializeAttachment() { return this.attach; }
  close() { this.closed = true; }
}
(globalThis as Record<string, unknown>).WebSocketPair = class { 0 = new FakeWs(); 1 = new FakeWs(); };
(globalThis as Record<string, unknown>).Response = class { constructor(public body: unknown, public init: unknown) {} };
const CHAT = { idFromName: () => "w", get: () => new Proxy({}, { get: () => async () => undefined }) };
const origErr = console.error;
const errs: string[] = [];
console.error = (...a: unknown[]) => { errs.push(a.map(String).join(" ")); origErr(...a); };

const rooms: Record<string, any>[] = [];
function makeWorld(d: Db, mapId: string, ch?: number) {
  const room = new MapRoom({ getWebSockets: () => [], acceptWebSocket() {} } as never, { DB: d.d1, CHAT_HUB: CHAT } as never) as unknown as Record<string, any>;
  rooms.push(room);
  const map = getMap(mapId);
  const join = async (uid: string) => {
    const row = d.q<Record<string, any>>("SELECT * FROM characters WHERE user_id = ?", uid)[0];
    const chr = {
      userId: uid, name: row.name, level: row.level, exp: 0, x: map.spawn.x, y: map.spawn.y, look: { gender: "male", hair: "black", eyes: "brown" },
      inv: [], money: row.money ?? 0, stats: newStats(), points: 0, map: mapId, quests: { active: {}, done: [] }, equip: {}, class: null,
    };
    const headers: Record<string, string> = { "X-Character": J(chr) };
    if (ch) headers["X-Channel"] = String(ch);
    await room.fetch(new Request("http://x/ws", { headers }));
    const p = [...room.players.values()].find((x: any) => x.userId === uid) as Record<string, any>;
    return { p, ws: p.ws as FakeWs };
  };
  const msg = (w: { ws: FakeWs }, m: object) => room.webSocketMessage(w.ws, J(m));
  const close = (w: { ws: FakeWs }) => room.webSocketClose(w.ws, 1001);
  const run = (ms: number) => { for (let t = 0; t < ms; t += 100) { T += 100; room.tick(); } };
  return { room, map, join, msg, close, run };
}
const botIds = (map: string) => new Set(ambientSpecsFor(map).map((s) => s.id));

// ---------- 1) ตาราง ----------
group("ตาราง: 80 ตัว · แมพปกติเท่านั้น · ชื่อ/id ถูกกติกา");
{
  const all = ambientSpecs();
  ok(all.length === 80 && AMBIENT_MAPS.reduce((n, m) => n + m.count, 0) === 80, "รวม 80 ตัว", all.length);
  ok(ambientSpecsFor("nakhon-suwan").length === 22, "เมืองหลัก 22 ตัว");
  ok(AMBIENT_MAPS.every((m) => !!MAPS[m.map]), "ทุกแมพในตารางมีอยู่จริง", AMBIENT_MAPS.filter((m) => !MAPS[m.map]).map((m) => m.map));
  ok(AMBIENT_MAPS.every((m) => !isDungeonMap(m.map) && !isArenaMap(m.map) && !isDuelMap(m.map) && !isWbMap(m.map) && m.map !== TOWER_ID && !/lobby/.test(m.map)), "ไม่มีแมพดันเจี้ยน/หอคอย/ดวล/แมพนัว/บอสโลก/ล็อบบี้");
  const ids = new Set(all.map((s) => s.id));
  ok(ids.size === all.length && all.every((s) => isAmbientId(s.id) && !/^p[0-9a-f]{8}$/.test(s.id) && !/^m/.test(s.id)), "id ไม่ซ้ำ ไม่ชนรูปแบบ id ผู้เล่นจริง/มอน");
  const names = all.flatMap((s) => s.names);
  ok(names.every((n) => NAME_RE.test(n) && n.length >= 2 && n.length <= 16), "ทุกชื่อผ่าน NAME_RE (2–16 ตัว)", names.filter((n) => !NAME_RE.test(n)));
  ok(new Set(names.map((n) => n.toLowerCase())).size === names.length, "ชื่อไม่ซ้ำกันทั้งตาราง (ไม่สนตัวพิมพ์)");
  ok(all.every((s) => s.names.length >= 4), "มีชื่อสำรองทุกตัว");
  ok(all.every((s) => { const m = AMBIENT_MAPS.find((x) => x.map === s.map)!; return s.level >= m.lv[0] && s.level <= m.lv[1]; }), "เลเวลอยู่ในช่วงของแมพ");
  ok(all.every((s) => (s.level < 10 ? s.cls === null : !!s.cls)), "ต่ำกว่า Lv.10 ไม่มีอาชีพ · ที่เหลือมีอาชีพ");
  ok(all.filter((s) => s.level > 250).every((s) => s.rb >= 1), "เลเวลเกิน 250 = จุติแล้ว");
  ok(new Set(all.map((s) => J(s.look))).size >= 10 && new Set(all.map((s) => s.cls)).size >= 4, "หน้าตา/อาชีพหลากหลาย");
  ok(J(ambientSpecs()) === J(all) && (ambientByName(all[3].names[0].toUpperCase())?.id === all[3].id) === AMBIENT_BOTS_ENABLED && ambientByName("ไม่มีชื่อนี้แน่นอน") === null, "กำหนดได้ (เรียกซ้ำได้ค่าเดิม) · หาตามชื่อไม่สนตัวพิมพ์");
}

if (!AMBIENT_BOTS_ENABLED) {
  group("สวิตช์ปิด: ห้องไม่มีตัวละครประกอบฉาก");
  const d = makeDb(); seed(d, "u1", "RealOne");
  for (const mapId of ["ban-pak-ao", "nakhon-suwan"]) {
    const w = makeWorld(d, mapId);
    if (mapId !== "ban-pak-ao") d.db.prepare("UPDATE characters SET map = ? WHERE user_id = 'u1'").run(mapId);
    const a = await w.join("u1"); await realSleep(30);
    const ids = botIds(mapId);
    ok(!a.ws.sent.some((m) => (m.t === "spawn" && ids.has(m.e.id)) || (m.t === "welcome" && m.entities.some((e: any) => ids.has(e.id)))), `${mapId}: ไม่มี spawn/welcome ของตัวละครประกอบฉาก`);
    w.run(20_000);
    ok(!a.ws.sent.some((m) => m.t === "move" && ids.has(m.id)) && !w.room.ambient, `${mapId}: ไม่มีการเดิน · ไม่สร้างตัวจัดการ`);
    await w.close(a);
  }
  ok(d.stat.selects === 0, "ไม่ถามฐานเรื่องชื่อเลย");
} else {
  // ---------- 2) เข้าห้องบ้านปากอ่าว ช่อง 1 ----------
  group("บ้านปากอ่าว ช่อง 1: ชื่อชนตัวละครจริง = ใช้ชื่อสำรอง · spawn ตามมาหลังตรวจชื่อ");
  const d = makeDb();
  const specs = ambientSpecsFor("ban-pak-ao"), ids = botIds("ban-pak-ao");
  seed(d, "u1", "RealOne"); seed(d, "u2", "RealTwo"); seed(d, "u3", specs[0].names[0].toUpperCase(), 30);   // ตัวจริงชื่อเดียวกับชื่อแรกของบอทตัวแรก (ตัวพิมพ์ต่าง)
  const before = d.q<{ n: number }>("SELECT COUNT(*) n FROM characters")[0].n;
  const w = makeWorld(d, "ban-pak-ao");
  const a = await w.join("u1");
  await realSleep(30);
  const spawns = a.ws.sent.filter((m) => m.t === "spawn" && ids.has(m.e.id)).map((m) => m.e);
  ok(spawns.length === specs.length, "ผู้เล่นคนแรกได้ spawn ครบทุกตัว", spawns.length);
  const sel0 = d.stat.selects;   // ชื่อเยอะ = แบ่งถามเป็นชุด ชุดละไม่เกิน 100 ตัวแปร (80 ตัว · 2026-12-08)
  ok(sel0 >= 1 && sel0 <= Math.ceil(specs.length * 8 / 50) && d.stat.maxVars <= 100, "ถามฐานรอบเดียว (แบ่งชุด ไม่เกินตัวแปร 100)", d.stat);
  const b0 = spawns.find((e) => e.id === specs[0].id);
  ok(b0 && b0.name === specs[0].names[1], "ชื่อที่ชนตัวละครจริง (ไม่สนตัวพิมพ์) → ชื่อถัดไป", b0?.name);
  ok(spawns.every((e) => e.kind === "player" && e.look && typeof e.hp === "number" && e.hp === e.maxHp && NAME_RE.test(e.name) && w.map.isWalkable(e.x, e.y)), "รูปร่างข้อมูลเหมือนผู้เล่นจริง · ยืนบนช่องเดินได้");
  ok(spawns.every((e) => !w.room.players.has(e.id)), "ไม่อยู่ใน room.players");
  const realNames = new Set(d.q<{ name: string }>("SELECT name FROM characters").map((r) => r.name.toLowerCase()));
  ok(spawns.every((e) => !realNames.has(e.name.toLowerCase())), "ไม่มีชื่อตรงกับตัวละครจริง");

  group("คนที่สองเห็นใน welcome · เดินด้วย move ที่ server ส่ง");
  const b = await w.join("u2");
  const wel = b.ws.sent.find((m) => m.t === "welcome");
  ok(wel && wel.entities.filter((e: any) => ids.has(e.id)).length === specs.length, "welcome มีตัวละครประกอบฉากครบ");
  const mobHp0 = new Map([...w.room.mobs.values()].map((m: any) => [m.id, m.hp]));
  a.ws.sent.length = 0; b.ws.sent.length = 0;
  w.run(5 * 60_000);   // 5 นาทีจำลอง
  const moves = a.ws.sent.filter((m) => m.t === "move" && ids.has(m.id));
  ok(new Set(moves.map((m) => m.id)).size === specs.length, "ทุกตัวเดิน (ได้ move)", new Set(moves.map((m) => m.id)).size);
  ok(moves.every((m) => m.path.length > 0 && m.path.length <= 40 && m.path.every((c: any) => w.map.isWalkable(c.x, c.y) && !w.map.exitAt(c.x, c.y))), "ทุกเส้นทางเดินได้ ไม่ผ่านทางออกแมพ");
  const perBot = specs.map((s) => moves.filter((m) => m.id === s.id).length);
  ok(perBot.every((n) => n >= 5 && n <= 120), "เดินเป็นช่วง ๆ (หยุดพักระหว่างทาง)", perBot);
  ok(!a.ws.sent.some((m) => ["hit", "skill_hit", "proc", "cast", "drop", "chat", "die"].includes(m.t) && (ids.has(m.src) || ids.has(m.id) || ids.has(m.dst))), "ไม่มีการตี/ร่าย/ดรอป/แชทจากตัวละครประกอบฉาก");
  ok([...w.room.mobs.values()].every((m: any) => !ids.has(m.aggro) && !ids.has(m.aggroFrom)), "มอนไม่ไล่ตัวละครประกอบฉาก");
  const hpChanged = [...w.room.mobs.values()].filter((m: any) => m.hp !== mobHp0.get(m.id));
  ok(hpChanged.length === 0, "เลือดมอนไม่เปลี่ยนหลัง 5 นาที", hpChanged.map((m: any) => m.type));
  ok([...w.room.ambient.all()].every((x: any) => w.map.isWalkable(x.x, x.y)), "ตำแหน่ง server อยู่บนช่องเดินได้");
  ok(errs.every((e) => !/ambient/.test(e)), "ไม่มี tick-error ของตัวละครประกอบฉาก", errs.filter((e) => /ambient/.test(e)));

  group("ผู้เล่นกดใส่ตัวละครประกอบฉาก: ไม่พัง ไม่ได้เป้า");
  const bot = [...w.room.ambient.all()][1] as Record<string, any>;
  a.ws.sent.length = 0;
  let threw = false;
  try {
    await w.msg(a, { t: "attack", target: bot.id });
    await w.msg(a, { t: "trade_request", name: bot.name });
    await w.msg(a, { t: "duel_request", name: bot.name });
  } catch (e) { threw = true; console.log(e); }
  ok(!threw, "attack/trade/duel ใส่ตัวละครประกอบฉาก ไม่ throw");
  ok(!a.ws.sent.some((m) => m.t === "target") && a.p.target === null, "ไม่ได้เป็นเป้าโจมตี", a.ws.sent.map((m) => m.t));

  group("ไม่ถูกบันทึก");
  await w.room.save([a.p, b.p], { full: true });
  const after = d.q<{ name: string }>("SELECT name FROM characters");
  ok(after.length === before && !after.some((r) => ambientByName(r.name) && r.name.toLowerCase() !== specs[0].names[0].toLowerCase()), "ตาราง characters ไม่มีแถวเพิ่ม", after);
  const otherRows = ["inventory", "item_instances"].map((t) => { try { return d.q<{ n: number }>(`SELECT COUNT(*) n FROM ${t} WHERE ${t === "inventory" ? "user_id" : "owner_id"} LIKE 'pz%'`)[0].n; } catch { return 0; } });
  ok(otherRows.every((n) => n === 0), "ไม่มีข้อมูลของตัวละครประกอบฉากในตารางอื่น");

  group("ห้องว่าง: ลูปหยุด ตัวละครประกอบฉากหาย · เข้าใหม่เห็นใน welcome ทันที (ไม่ถามฐานซ้ำ)");
  await w.close(a);
  ok(w.room.loop !== null && w.room.ambient.size === specs.length, "ยังมีผู้เล่นอีกคน: ลูปเดินต่อ");
  await w.close(b);
  ok(w.room.loop === null, "คนสุดท้ายออก: ลูปหยุด");
  ok(w.room.ambient.size === 0, "ตัวละครประกอบฉากถูกล้าง");
  const T0 = T; w.room.tick(); ok(T === T0 && w.room.ambient.size === 0, "tick ห้องว่างไม่สร้างกลับ");
  const c = await w.join("u1");
  const wel2 = c.ws.sent.find((m) => m.t === "welcome");
  ok(wel2 && wel2.entities.filter((e: any) => ids.has(e.id)).length === specs.length && d.stat.selects === sel0, "เข้าใหม่: อยู่ใน welcome ทันที · ไม่ถามฐานซ้ำ", d.stat.selects);
  await w.close(c);

  // ---------- 3) ห้องที่ต้องไม่มี ----------
  group("ช่อง 2 / ช่อง PK / แมพนอกตาราง: ไม่มีตัวละครประกอบฉาก");
  for (const [mapId, ch] of [["ban-pak-ao", 2], ["ban-pak-ao", 21], ["ban-pak-ao", 10], ["siam-beach", 1], ["dungeon-lobby", 1]] as const) {
    const dd = makeDb(); seed(dd, "u9", "PkGuy", 60, mapId);
    const ww = makeWorld(dd, mapId, ch);
    const x = await ww.join("u9"); await realSleep(20); ww.run(10_000);
    const bad = x.ws.sent.some((m) => (m.t === "spawn" && isAmbientId(m.e.id)) || (m.t === "move" && isAmbientId(m.id)) || (m.t === "welcome" && m.entities.some((e: any) => isAmbientId(e.id))));
    ok(!bad && !ww.room.ambient && dd.stat.selects === 0, `${mapId} ช่อง ${ch}: ไม่มี`);
    await ww.close(x);
  }

  // ---------- 4) เมืองหลัก ----------
  group("นครสุวรรณ: 22 ตัว เดินวนแถว NPC/ลานกลาง");
  {
    const dd = makeDb(); seed(dd, "u5", "TownGuy", 40, "nakhon-suwan");
    const ww = makeWorld(dd, "nakhon-suwan");
    const x = await ww.join("u5"); await realSleep(30);
    ok(ww.room.ambient?.size === 22, "สร้างครบ 22 ตัว", ww.room.ambient?.size);
    ww.run(3 * 60_000);
    const anchors = [ww.map.spawn, ...Object.values(ww.map.npcPos)];
    const far = [...ww.room.ambient.all()].filter((bb: any) => !anchors.some((p) => Math.max(Math.abs(p.x - bb.x), Math.abs(p.y - bb.y)) <= 12));
    ok(far.length === 0, "ทุกตัวอยู่ใกล้ NPC/ลานกลาง", far.map((bb: any) => [bb.x, bb.y]));
    ok(x.ws.sent.filter((m) => m.t === "move" && isAmbientId(m.id)).length > 8, "มีการเดิน");
    await ww.close(x);
    ok(ww.room.loop === null && ww.room.ambient.size === 0, "ออกแล้วลูปหยุด");
  }

  // ---------- 5) ตรวจชื่อล้ม = ยังไม่สร้าง (ไม่เสี่ยงชื่อชน) ----------
  group("ตรวจชื่อกับฐานล้ม: ไม่สร้าง (ไม่เสี่ยงชื่อชนตัวจริง) · ห้องเล่นต่อได้");
  {
    const dd = makeDb(); seed(dd, "u6", "Unlucky");
    const prep = (dd.d1 as any).prepare;
    (dd.d1 as any).prepare = (sql: string) => { if (/WHERE name IN/.test(sql)) throw new Error("D1 ล่ม"); return prep(sql); };
    const ww = makeWorld(dd, "ban-pak-ao");
    const x = await ww.join("u6"); await realSleep(20); ww.run(5000);
    ok(ww.room.ambient.size === 0 && !x.ws.sent.some((m) => m.t === "spawn" && isAmbientId(m.e.id)), "ไม่มีตัวละครประกอบฉาก");
    ok(ww.room.players.size === 1, "ผู้เล่นอยู่ในห้องปกติ");
    await ww.close(x);
  }
}

// ---------- 6) โปรไฟล์ ----------
group("โปรไฟล์ (ChatHub): ชื่อตัวละครประกอบฉาก = โปรไฟล์พื้นฐาน · ชื่อจริงยังใช้แถวจริง");
{
  const s = ambientSpecs()[5];
  const real = { id: "uR", name: s.names[1], level: 77, exp: 1, cls: "gun", gender: "male", hair: "black", eyes: "grey", equip: "{}" };
  const eng = new ProfileEngine({ now: () => T, online: () => false, store: { byName: async (n: string) => (n.toLowerCase() === real.name.toLowerCase() ? real : null), byId: async () => null, top: async () => [], rankOf: async () => 1, guildOf: async () => null } }, { profile: true, ranking: false });
  const r1 = await eng.handle("uX", { t: "profile_get", name: s.names[0] }) as any;
  if (AMBIENT_BOTS_ENABLED) ok(r1.ok && r1.msg.t === "profile_view" && r1.msg.profile.level === s.level && r1.msg.profile.name === s.names[0] && r1.msg.profile.online === true, "บอท → profile_view เลเวล/ชื่อตรง", r1);
  else ok(!r1.ok && r1.code === "NOT_FOUND", "สวิตช์ปิด: ชื่อบอท → NOT_FOUND ตามปกติ", r1);
  const r2 = await eng.handle("uX", { t: "profile_get", name: s.names[1] }) as any;
  ok(r2.ok && r2.msg.profile.level === 77, "ชื่อที่มีตัวจริง → โปรไฟล์ตัวจริง");
  const r3 = await eng.handle("uX", { t: "profile_get", name: "NoSuchGuy" }) as any;
  ok(!r3.ok && r3.code === "NOT_FOUND", "ชื่ออื่น → NOT_FOUND เหมือนเดิม");
}

for (const r of rooms) { try { if (r.loop) clearInterval(r.loop); } catch { /* */ } }
console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
