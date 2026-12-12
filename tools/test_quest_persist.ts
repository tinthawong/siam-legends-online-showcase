// เทสต์ "โหลดตัวละครกลับแล้วเควสยังอยู่": รับเควส → นับ kill → save (MapRoom.save จริง) → โหลดผ่าน parseLog เหมือน server/src/index.ts → active/done ต้องเท่าเดิม
// และ id ที่ build นี้ไม่รู้จักต้องไม่ถูกลบตอน save · ใช้ migrations/*.sql จริงบน SQLite ในหน่วยความจำ (ไม่แตะ D1/wrangler)
// รัน: node tools/run_test_quest_persist.mjs
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { derive, newStats } from "../shared/game";
import { NO_GEAR } from "../shared/equipment";
import { QUESTS, parseLog, type QuestLog } from "../shared/quests";
import { equipOf, type D1Like } from "../server/src/gearStore";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
const J = JSON.stringify;

const D1_MAX_VARS = 100;   // ขีดจำกัดตัวแปรที่ผูกต่อคำสั่งของ D1
type S = { sql: string; params: unknown[]; bind(...v: unknown[]): S; all<T>(): Promise<{ results: T[] }>; first<T>(): Promise<T | null> };
function makeDb() {
  const db = new DatabaseSync(":memory:");
  for (const f of readdirSync("migrations").filter((x) => x.endsWith(".sql")).sort()) db.exec(readFileSync(`migrations/${f}`, "utf8"));
  const mk = (sql: string, params: unknown[] = []): S => ({
    sql, params,
    bind: (...v) => { if (v.length > D1_MAX_VARS) throw new Error(`D1_ERROR: too many SQL variables (${v.length} > ${D1_MAX_VARS}): SQLITE_ERROR`); return mk(sql, v.map((x) => (x === undefined ? null : x))); },   // เหมือน D1: ผูกได้ไม่เกิน 100 ตัวต่อคำสั่ง
    all: async <T,>() => ({ results: db.prepare(sql).all(...(params as never[])) as T[] }),
    first: async <T,>() => ((db.prepare(sql).get(...(params as never[])) as T | undefined) ?? null),
  });
  const d1 = {
    prepare: (sql: string) => mk(sql),
    batch: async (stmts: S[]) => {
      db.exec("BEGIN");
      try { for (const s of stmts) db.prepare(s.sql).run(...(s.params as never[])); db.exec("COMMIT"); } catch (e) { db.exec("ROLLBACK"); throw e; }
    },
  };
  return { db, d1: d1 as unknown as D1Like };
}
const seedChar = (db: DatabaseSync, uid: string, quests?: string) => {
  db.prepare("INSERT INTO characters (user_id, name, level, exp, map, x, y, gender, hair, eyes, str, agi, vit, int, dex, luk, stat_points, created_at, updated_at) VALUES (?, ?, 20, 0, 'ban-pak-ao', 5, 5, 'male', 'black', 'brown', 5, 5, 5, 5, 5, 5, 0, 1, 1)").run(uid, `ตัว-${uid}`);
  if (quests !== undefined) db.prepare("UPDATE characters SET quests = ? WHERE user_id = ?").run(quests, uid);
};
/** เหมือน server/src/index.ts: อ่านแถว → parseLog → ผ่าน JSON (header X-Character) */
const loadLog = (db: DatabaseSync, uid: string): QuestLog => {
  const row = db.prepare("SELECT quests FROM characters WHERE user_id = ?").get(uid) as { quests: string };
  return JSON.parse(J(parseLog(row.quests)));
};
const rawQuests = (db: DatabaseSync, uid: string) => JSON.parse((db.prepare("SELECT quests FROM characters WHERE user_id = ?").get(uid) as { quests: string }).quests);

function makeRoom(d1: D1Like, uid: string, quests: QuestLog) {
  const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: d1, CHAT_HUB: { idFromName: () => "w", get: () => new Proxy({}, { get: () => async () => undefined }) } } as never) as unknown as Record<string, any>;
  room.map = getMap("ban-pak-ao");
  const log: Record<string, any>[] = [];
  const ws = { send: (s: string) => log.push(JSON.parse(s)), deserializeAttachment: () => ({ id: "p1" }), close: () => {} };
  const st = newStats(), der = derive(20, st, NO_GEAR);
  const p: Record<string, any> = {
    id: "p1", kind: "player", name: "เทสต์", userId: uid, x: 5, y: 5, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp, level: 20, dead: false,
    ws, der, st: { ...st }, points: 0, gear: NO_GEAR, money: 0, quests, inv: new Map(), equip: equipOf([]), items: [], gearV: 1, gearRemoved: new Set(),
    exp: 0, path: [], target: null, auto: false, skillReady: {}, skill: null, mapId: "ban-pak-ao", coat: null, weaponEl: null,
  };
  room.players.set(p.id, p);
  return { room, p, log, ws, save: () => room.save([p]) as Promise<void> };
}
let saveFailed = 0;
const origErr = console.error;
console.error = (...a: unknown[]) => { if (String(a[0]).includes("save failed")) saveFailed++; else origErr(...a); };

const kq = Object.values(QUESTS).find((q) => q.type === "kill" && q.count >= 3)!;
const known = Object.keys(QUESTS).filter((k) => k !== kq.id).slice(0, 2);

group("parseLog: id ที่รู้จักครบ ไม่มีฟิลด์ unknown (รูปร่างเดิม)");
{
  const l = parseLog(J({ active: { [kq.id]: 3 }, done: [known[0]] }));
  ok(J(l) === J({ active: { [kq.id]: 3 }, done: [known[0]] }), "รู้จักทั้งหมด = {active, done} เท่านั้น", J(l));
  ok(J(parseLog("ไม่ใช่ json")) === J({ active: {}, done: [] }) && J(parseLog(null)) === J({ active: {}, done: [] }), "ข้อมูลเสีย = log ว่าง");
}
group("parseLog: id ที่ไม่รู้จักไม่ถูกใช้ แต่ไม่ถูกลบ");
{
  const l = parseLog(J({ active: { [kq.id]: 2, old_q: 5 }, done: [known[0], "old_done"] }));
  ok(l.active[kq.id] === 2 && !("old_q" in l.active) && J(l.done) === J([known[0]]), "ส่วนใช้งานมีเฉพาะที่รู้จัก", J(l));
  ok(l.unknown?.active.old_q === 5 && J(l.unknown?.done) === J(["old_done"]), "unknown เก็บ old_q / old_done", J(l.unknown));
  const again = parseLog(J(l));   // ผ่าน JSON/parseLog ซ้ำ (X-Character → save → โหลดใหม่) ต้องไม่หาย
  ok(J(again) === J(l), "parse ซ้ำได้ผลเดิม (ไม่ซ้อน/ไม่หาย)", J(again));
}

group("รับเควส → นับ kill → save → โหลดกลับ: active/done เท่าเดิม");
{
  const { db, d1 } = makeDb(); seedChar(db, "u1");
  ok(J(loadLog(db, "u1")) === J({ active: {}, done: [] }), "ตัวละครใหม่: log ว่าง");
  const r = makeRoom(d1, "u1", loadLog(db, "u1"));
  r.p.quests.active[kq.id] = 0;
  r.p.quests.done.push(known[0]);
  for (let i = 0; i < 2; i++) r.room.countKill(r.p, kq.target);
  ok(r.p.quests.active[kq.id] === 2, "นับ kill ได้ 2", r.p.quests.active[kq.id]);
  await r.save();
  ok(saveFailed === 0, "save สำเร็จ");
  const back = loadLog(db, "u1");
  ok(back.active[kq.id] === 2 && J(back.done) === J([known[0]]) && back.unknown === undefined, "โหลดกลับ: progress 2 / done ครบ", J(back));
  // รอบที่ 2: ห้องใหม่จากข้อมูลที่โหลด → นับต่อ → save → โหลด
  const r2 = makeRoom(d1, "u1", back);
  r2.room.countKill(r2.p, kq.target);
  await r2.save();
  ok(loadLog(db, "u1").active[kq.id] === 3, "รีเฟรชแล้วนับต่อ: progress ต่อจากเดิม", J(loadLog(db, "u1")));
}
group("ออกจากห้องกลางคัน (drop) แล้วโหลดใหม่: เควสไม่หาย");
{
  const { db, d1 } = makeDb(); seedChar(db, "u2");
  const r = makeRoom(d1, "u2", loadLog(db, "u2"));
  r.p.quests.active[kq.id] = 1;
  await r.room.drop(r.ws);
  ok(!r.room.players.has("p1"), "drop ลบผู้เล่นออกจากห้อง");
  ok(loadLog(db, "u2").active[kq.id] === 1, "drop บันทึกเควสแล้ว (await เสร็จ → D1 มี progress)", J(rawQuests(db, "u2")));
}
group("id ที่ไม่รู้จักใน D1 ต้องรอดผ่านการ save ของตัวละครที่เล่นอยู่");
{
  const { db, d1 } = makeDb();
  seedChar(db, "u3", J({ active: { [kq.id]: 1, gone_quest: 4 }, done: [known[1], "gone_done"] }));
  const r = makeRoom(d1, "u3", loadLog(db, "u3"));
  ok(!("gone_quest" in r.p.quests.active) && r.p.quests.unknown?.active.gone_quest === 4, "ในเกมไม่เห็น gone_quest แต่ unknown มี");
  r.room.countKill(r.p, kq.target);
  await r.save(); await r.save();
  const raw = rawQuests(db, "u3");
  ok(raw.active.gone_quest === undefined && raw.unknown?.active.gone_quest === 4 && raw.unknown?.done.includes("gone_done"), "D1 ยังมี gone_quest/gone_done (ใต้ unknown)", J(raw));
  ok(raw.active[kq.id] === 2 && raw.done.includes(known[1]), "เควสที่รู้จักบันทึกถูก", J(raw));
  const back = loadLog(db, "u3");
  ok(back.unknown?.active.gone_quest === 4 && back.unknown?.done[0] === "gone_done", "โหลดซ้ำก็ยังอยู่", J(back));
}
group("build ที่รู้จัก id นั้นภายหลัง: unknown กลับมาใช้ได้");
{
  const saved = J({ active: { [kq.id]: 2 }, done: [], unknown: { active: { [known[0]]: 1 }, done: [known[1]] } });
  const l = parseLog(saved);
  ok(l.active[known[0]] === 1 && l.done.includes(known[1]) && l.unknown === undefined, "id ที่ build นี้รู้จักถูกยกขึ้นมาใช้ และ unknown ว่างจึงไม่ใส่ฟิลด์", J(l));
}

console.error = origErr;
console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
