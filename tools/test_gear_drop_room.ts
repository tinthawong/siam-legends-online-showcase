// เทสต์ดรอปอุปกรณ์เมื่อเปิดเซ็ตอุปกรณ์ (GEAR_SET_ENABLED) บน MapRoom จริง + SQLite ในหน่วยความจำ (ไม่แตะ D1 จริง)
// รัน: node tools/run_test_gear_drop_room.mjs (ใช้ --sources-flag=on เพื่อเปิดแหล่งได้ของอุปกรณ์ · เปิดเซ็ตอุปกรณ์ตามค่าจริง) · ปิดเซ็ต = ข้ามเงียบ ๆ (พฤติกรรมเดิมทดสอบใน test_sources)
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { derive, newStats, MOBS } from "../shared/game";
import { NPCS } from "../shared/quests";
import { ITEM_SOURCES_ACTIVE } from "../shared/sourceConfig";
import { GEAR_SET_ENABLED } from "../shared/gearSetConfig";
import { gearOf } from "../shared/equipment";
import { ITEMS } from "../shared/items";
import { STAT_ROWS } from "../shared/equipment";
import { tierNumber } from "../shared/gearSets";
import { resetRollsProbe, rollsEnabled, equipOf, type D1Like, type ItemInst } from "../server/src/gearStore";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
const J = JSON.stringify;
console.log(`โหมด: GEAR_SET_ENABLED=${GEAR_SET_ENABLED} · ITEM_SOURCES_ACTIVE=${ITEM_SOURCES_ACTIVE}`);

const D1_MAX_VARS = 100;
type S = { sql: string; params: unknown[]; bind(...v: unknown[]): S; all<T>(): Promise<{ results: T[] }>; first<T>(): Promise<T | null> };
function makeDb() {
  const db = new DatabaseSync(":memory:");
  for (const f of readdirSync("migrations").filter((x) => x.endsWith(".sql")).sort()) db.exec(readFileSync(`migrations/${f}`, "utf8"));
  const state = { failNextBatch: false, batches: 0 };
  const mk = (sql: string, params: unknown[] = []): S => ({
    sql, params,
    bind: (...v) => { if (v.length > D1_MAX_VARS) throw new Error("D1_ERROR: too many SQL variables"); return mk(sql, v.map((x) => (x === undefined ? null : x))); },
    all: async <T,>() => ({ results: db.prepare(sql).all(...(params as never[])) as T[] }),
    first: async <T,>() => ((db.prepare(sql).get(...(params as never[])) as T | undefined) ?? null),
  });
  const d1 = {
    prepare: (sql: string) => mk(sql),
    batch: async (stmts: S[]) => {
      state.batches++; db.exec("BEGIN");
      try { for (const s of stmts) db.prepare(s.sql).run(...(s.params as never[])); if (state.failNextBatch) { state.failNextBatch = false; throw new Error("จำลองบันทึกล้มกลางทาง"); } db.exec("COMMIT"); }
      catch (e) { db.exec("ROLLBACK"); throw e; }
    },
  };
  const q = <T,>(sql: string, ...p: unknown[]) => db.prepare(sql).all(...(p as never[])) as T[];
  return { db, d1: d1 as unknown as D1Like & { batch: (s: unknown[]) => Promise<void> }, state, q };
}
const seedChar = (db: DatabaseSync, uid: string, level: number, money: number, cls: string | null = null) => {
  db.prepare("INSERT INTO characters (user_id, name, level, exp, map, x, y, gender, hair, eyes, str, agi, vit, int, dex, luk, stat_points, created_at, updated_at, equip, money, \"class\") VALUES (?, ?, ?, 0, 'ban-pak-ao', 5, 5, 'male', 'black', 'brown', 5, 5, 5, 5, 5, 5, 0, 0, 0, '{}', ?, ?)").run(uid, "ชื่อ" + uid, level, money, cls);
};
const origErr = console.error; let saveFailed = 0;
console.error = (...a: unknown[]) => { const t = String(a[0]); if (t.includes("save failed")) saveFailed++; else origErr(...a); };

function makeRoom(d1: D1Like, uid: string, level: number, o: { at?: string; money?: number; cls?: string | null; bag?: string[]; id?: string; party?: string[] } = {}) {
  const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: d1, CHAT_HUB: { idFromName: () => "w", get: () => new Proxy({}, { get: () => () => Promise.resolve() }) } } as never) as unknown as Record<string, any>;
  room.map = getMap("ban-pak-ao");
  const log: Record<string, any>[] = [];
  const mkPlayer = (id: string, userId: string, lv: number, cls: string | null, at: string, money: number, bag: string[]) => {
    const ws = { send: (s: string) => log.push({ ...JSON.parse(s), _to: id }), deserializeAttachment: () => ({ id }), close: () => {} };
    const items: ItemInst[] = bag.map((item, i) => ({ id: `b${id}${i}`, item, enhance: 0, slot: null }));
    const st = newStats(), gear = gearOf(equipOf(items), {}), der = derive(lv, st, gear), pos = NPCS[at];
    const p: Record<string, any> = {
      id, kind: "player", name: "เทสต์" + id, userId, x: pos.x, y: pos.y, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp, level: lv, dead: false,
      ws, der, st: { ...st }, points: 0, gear, money, quests: { active: {}, done: [] }, inv: new Map(), equip: equipOf(items), items, gearV: 1, gearRemoved: new Set(),
      exp: 0, path: [], target: null, auto: false, skillReady: {}, skill: null, mapId: "ban-pak-ao", cls, party: null,
    };
    room.players.set(id, p);
    return { p, ws };
  };
  const a = mkPlayer(o.id ?? "p1", uid, level, o.cls ?? null, o.at ?? "npc_weapon", o.money ?? 0, o.bag ?? []);
  const errors: unknown[] = [];
  const send = async (m: unknown, who = a) => { log.length = 0; if (RESET_RATE) who.p.shopTimes = []; try { await room.webSocketMessage(who.ws, J(m)); for (let i = 0; i < 500 && (who.p.shopBusy || who.p.clsBusy); i++) await new Promise((r) => setTimeout(r, 1)); } catch (e) { errors.push(e); } };
  const sendRaw = (m: unknown, who = a) => room.webSocketMessage(who.ws, J(m));
  return { room, p: a.p, log, send, sendRaw, errors, save: () => room.save([a.p]) as Promise<void>, add: (id: string, uid2: string, lv: number, cls: string | null, at = "npc_weapon") => mkPlayer(id, uid2, lv, cls, at, 0, []), types: () => log.map((m) => m.t) };
}

if (!GEAR_SET_ENABLED || !ITEM_SOURCES_ACTIVE) { console.log("ข้าม: ต้องเปิดทั้งเซ็ตอุปกรณ์และแหล่งได้ของอุปกรณ์"); console.log("\nผ่าน 0 · ไม่ผ่าน 0"); process.exit(0); }
const countOf = (p: Record<string, any>, item: string) => p.items.filter((i: ItemInst) => i.item === item && i.slot === null).length;

for (const withRoll of [true, false]) {
  group(withRoll ? "ฐานที่รัน migration 0020 แล้ว: ดรอปลงพื้นพร้อมคุณภาพ" : "ฐานที่ยังไม่รัน 0020: ดรอปเป็นชิ้นธรรมดา ไม่พัง");
  resetRollsProbe();
  const { db, d1 } = makeDb(); seedChar(db, "u1", 5, 0, null);
  if (!withRoll) db.exec("ALTER TABLE item_instances DROP COLUMN roll");
  const r = makeRoom(d1, "u1", 5, { at: "npc_weapon" });
  // โหลดอุปกรณ์ผ่านเส้นทางจริงของผู้เล่นเข้าเกมจะ probe เอง · ที่นี่เรียก probe ตรง ๆ เหมือนตอน join
  const { probeRolls } = await import("../server/src/gearStore");
  await probeRolls(d1);
  ok(rollsEnabled() === withRoll, withRoll ? "พบคอลัมน์ roll → เปิดค่าสุ่ม" : "ไม่พบคอลัมน์ roll → ปิดค่าสุ่ม");
  r.room.spawnMobs();
  const mobs = [...r.room.mobs.values()] as Record<string, any>[];
  const normal = mobs.find((x) => !MOBS[x.type].boss && MOBS[x.type].level >= 10) ?? mobs.find((x) => !MOBS[x.type].boss)!;
  const kill = (m: Record<string, any>) => { r.log.length = 0; const sv = Math.random; Math.random = () => 0.999; try { r.room.killMob(m, r.p, Date.now()); } finally { Math.random = sv; } };
  r.room.gearRng = () => 0;   // ติดทุกกลุ่ม · เลือกชิ้นแรก · คุณภาพต่ำสุด
  kill(normal);
  const drops = r.log.filter((m) => m.t === "drop");
  const gearDrops = drops.filter((m) => ITEMS[m.g.item]?.kind === "equip");
  // มอนธรรมดาสุ่มสีต่อการฆ่า ได้ไม่เกิน 1 ชิ้นต่อตัว (rollKillGear ใน shared/gearDrops.ts · 2026-10-21 "ดรอปสีต่อตัว") — เดิมทุกกลุ่มติดพร้อมกัน ≥4 ชิ้น
  ok(gearDrops.length === 1, "อุปกรณ์ตกลงพื้น (ไม่เข้ากระเป๋าตรง): มอนธรรมดาได้ 1 ชิ้นต่อตัว", gearDrops.map((m) => m.g.item));
  ok(r.p.items.length === 0 && !r.log.some((m) => m.t === "gear_drop"), "ไม่มีอุปกรณ์เข้ากระเป๋าตรง ไม่ส่ง gear_drop (หล่นพื้นเท่านั้น)");
  ok(gearDrops.every((m) => tierNumber(STAT_ROWS[m.g.item]?.tier) !== null || STAT_ROWS[m.g.item]?.slot === "accessory"), "ชิ้นที่ได้เป็นอุปกรณ์ในตาราง (ชุด/อาวุธ มีขั้น · หรือเครื่องประดับ)");
  const withQ = gearDrops.filter((m) => typeof m.g.q === "number");
  ok(withRoll ? withQ.length === gearDrops.length : withQ.length === 0, withRoll ? "ทุกชิ้นมีคุณภาพ q (ส่งไปให้ client วาดแสง)" : "ไม่มีค่าสุ่ม → ไม่ส่ง q");
  // เก็บของ: เดินไปถึงแล้วเข้ากระเป๋าพร้อม roll (ถ้าระบบเปิดค่าสุ่ม)
  const g0 = gearDrops[0].g, ent = (r.room.ground as Map<string, any>).get(g0.id);
  ok(!!ent && ent.owner === r.p.id, "ของบนพื้นเป็นของผู้ฆ่า");
  ok(withRoll ? !!ent.roll && ent.roll.q === g0.q : !ent.roll, withRoll ? "server เก็บค่าสุ่มเต็มกับของบนพื้น" : "ไม่เก็บค่าสุ่ม");
  r.p.x = g0.x; r.p.y = g0.y; r.p.pickup = g0.id; r.p.pickAt = 0;
  r.room.updatePickup(r.p, Date.now()); r.room.updatePickup(r.p, Date.now() + 1000);
  const got = r.p.items.find((i: ItemInst) => i.item === g0.item);
  ok(!!got && J(got.roll ?? null) === J(withRoll ? ent.roll : null), withRoll ? "เก็บแล้วชิ้นในกระเป๋ามี roll เดียวกับที่หล่น" : "เก็บแล้วเป็นชิ้นธรรมดา (ไม่มี roll)", got);
  // บันทึกลง DB (ฐานในหน่วยความจำ) แล้วโหลดกลับ
  await (r.save() as Promise<void>);
  const row = db.prepare("SELECT id, item FROM item_instances WHERE owner_id = 'u1'").all() as { id: string; item: string }[];
  ok(row.length >= 1, "บันทึกอุปกรณ์ที่เก็บลงฐานได้ (ไม่ล้ม)", row);
  if (withRoll) { const rr = db.prepare("SELECT roll FROM item_instances WHERE id = ?").get(got.id) as { roll: string | null }; ok(!!rr.roll && J(JSON.parse(rr.roll)) === J(got.roll), "roll ถูกเขียนลงคอลัมน์ในฐาน"); }
  // ตัวสุ่มพลาด = ไม่ได้อะไร
  r.room.gearRng = () => 0.9999; kill(normal);
  ok(!r.log.some((m) => m.t === "drop" && ITEMS[m.g.item]?.kind === "equip"), "ตัวสุ่มพลาด = ไม่มีอุปกรณ์หล่น");
}
{ // ดรอป T+ แมพสวรรค์ (2026-12-03): ฆ่ามอนในพายุฟ้าม่วง ด้วย rng ต่ำสุด = ได้ T2+/T3+/T4+ ตามอาชีพ หล่นพื้นของผู้ฆ่าพร้อม roll
  group("ดรอป T+ แมพสวรรค์");
  resetRollsProbe();
  const { db, d1 } = makeDb(); seedChar(db, "ut", 350, 0, "gun");
  const r = makeRoom(d1, "ut", 350, { cls: "gun" });
  const { probeRolls } = await import("../server/src/gearStore"); await probeRolls(d1);
  r.room.map = getMap("violet-storm"); r.p.mapId = "violet-storm";
  r.room.spawnMobs();
  const live = () => ([...r.room.mobs.values()] as Record<string, any>[]).filter((x) => !MOBS[x.type].boss && !x.dead);
  r.room.gearRng = () => 0.999999;
  r.log.length = 0; const sv = Math.random; Math.random = () => 0; try { r.room.killMob(live()[0], r.p, Date.now()); } finally { Math.random = sv; }
  const tp = r.log.filter((x) => x.t === "drop" && String(x.g.item).startsWith("tp_"));
  ok(tp.length === 3 && tp.every((x) => String(x.g.item).startsWith("tp_gun_t") && typeof x.g.q === "number"), "ฆ่ามอนพายุฟ้าม่วง (rng ต่ำสุด) = T+ 3 เทียร์ตามอาชีพ หล่นพื้น", tp.map((x) => x.g.item));
  const ent = (r.room.ground as Map<string, any>).get(tp[0]?.g.id);
  ok(!!ent && ent.owner === r.p.id && !!ent.roll && Array.isArray(ent.roll.x), "ของบนพื้นเป็นของผู้ฆ่า มี roll ของ T+");
  r.log.length = 0; Math.random = () => 0.5; try { r.room.killMob(live()[0], r.p, Date.now()); } finally { Math.random = sv; }
  ok(!r.log.some((x) => x.t === "drop" && String(x.g.item).startsWith("tp_")), "rng ปกติ = ไม่ได้ T+");
  ok(r.room.lootWanted({ ...r.p, autoMinTier: 9, autoMinQ: 3 }, "tp_gun_t2_helm", 1) === true, "ตัวกรองเก็บของ (ขั้น/สี) ไม่ทิ้ง T+");
}
resetRollsProbe();
console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
