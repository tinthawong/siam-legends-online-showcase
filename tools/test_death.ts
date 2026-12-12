// เทสต์ระบบตาย: "กลับเมือง" (ฟรี) / "คืนชีพ" ที่เดิมด้วยเบี้ย ตามสวิตช์ DEATH_REVIVE_ENABLED (shared/deathConfig.ts)
// ฝั่ง server ใช้ MapRoom จริง + SQLite จริงในหน่วยความจำ (migrations ทั้งชุด) — ไม่แตะ D1 ของเกม ไม่ใช้ wrangler
// รัน: node tools/run_ts.mjs tools/test_death.ts (ค่าจริง = เปิด) · node tools/run_ts.mjs tools/test_death.ts --death-flag=off (ปิด = เท่าเดิม)
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { derive, newStats, MOBS } from "../shared/game";
import { gearOf } from "../shared/equipment";
import { DEATH_AUTO_TOWN_MS, DEATH_REVIVE_ENABLED, DEATH_TOWN_MAP, REVIVE_COST, REVIVE_GRACE_MS, reviveCost } from "../shared/deathConfig";
import { equipOf, type D1Like } from "../server/src/gearStore";
import { reviveButtonView, autoLeftSec } from "../client/src/ui/deathUi";
import { deathUiEnabled } from "../client/src/ui/deathFlag";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
const J = JSON.stringify;
const ON = DEATH_REVIVE_ENABLED;
console.log(`โหมดระบบตาย: ${ON ? "เปิด" : "ปิด"} (DEATH_REVIVE_ENABLED=${DEATH_REVIVE_ENABLED})`);

// =============== ราคา/หน้าจอ (ฟังก์ชันล้วน · ทุกรอบ) ===============
group("ราคาคืนชีพ + ปุ่ม (ฟังก์ชันล้วน)");
{
  ok(reviveCost(250) === 100_000 && reviveCost(250, 1) === 500_000 && reviveCost(250, 2) === 1_000_000 && reviveCost(250, 9) === 1_000_000 && reviveCost(100) === 16_000, "คืนชีพที่เดิม Lv250: 100,000 → 500,000 → 1,000,000 (ผู้ใช้สั่ง 2026-11-15)");
  ok(REVIVE_COST === 25_000 && REVIVE_GRACE_MS === 3000 && DEATH_TOWN_MAP === "nakhon-suwan" && DEATH_AUTO_TOWN_MS === 60_000, "ค่าเริ่มต้น: 25,000 · ป้องกัน 3 วิ · เมือง nakhon-suwan · รอ 60 วิ");
  ok(reviveButtonView(0, 0).disabled === false && reviveButtonView(0, 0).sub.includes("ฟรี"), "ฟรี: กดได้ บอกว่าฟรี");
  const poor = reviveButtonView(200, 150);
  ok(poor.disabled && poor.sub.includes("200") && poor.sub.includes("150") && poor.sub.includes("ไม่พอ"), "เบี้ยไม่พอ: กดไม่ได้ บอกว่าต้องใช้เท่าไหร่ (และมีเท่าไหร่)", poor);
  const rich = reviveButtonView(200, 200);
  ok(!rich.disabled && rich.sub.includes("200"), "เบี้ยพอพอดี: กดได้ บอกราคา", rich);
  ok(autoLeftSec(10_000, 9_001) === 1 && autoLeftSec(10_000, 20_000) === 0, "นับถอยหลังกลับเมืองอัตโนมัติ ไม่ติดลบ");
  ok(deathUiEnabled("") && deathUiEnabled("?x=1") && !deathUiEnabled("?deathui=0") && deathUiEnabled("?deathui=1"), "?deathui=0 ปิดหน้าต่างใหม่ (ค่าอื่น/ไม่ใส่ = เปิด)");
}

// =============== ฝั่ง server ===============
type S = { sql: string; params: unknown[]; bind(...v: unknown[]): S; all<T>(): Promise<{ results: T[] }>; first<T>(): Promise<T | null> };
function makeDb() {
  const db = new DatabaseSync(":memory:");
  for (const f of readdirSync("migrations").filter((x) => x.endsWith(".sql")).sort()) db.exec(readFileSync(`migrations/${f}`, "utf8"));
  const state = { failNextBatch: false, batches: 0 };
  const mk = (sql: string, params: unknown[] = []): S => ({
    sql, params,
    bind: (...v) => mk(sql, v.map((x) => (x === undefined ? null : x))),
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
const seedChar = (db: DatabaseSync, uid: string, level: number, money: number, map = DEATH_TOWN_MAP) => {
  db.prepare("INSERT INTO characters (user_id, name, level, exp, map, x, y, gender, hair, eyes, str, agi, vit, int, dex, luk, stat_points, created_at, updated_at, equip, money) VALUES (?, ?, ?, 0, ?, 5, 5, 'male', 'black', 'brown', 5, 5, 5, 5, 5, 5, 0, 0, 0, '{}', ?)").run(uid, "ชื่อ" + uid, level, map, money);
};
const origErr = console.error; let saveFailed = 0;
console.error = (...a: unknown[]) => { const t = String(a[0]); if (t.includes("save failed")) saveFailed++; else origErr(...a); };

function makeRoom(d1: D1Like, uid: string, level: number, o: { map?: string; money?: number } = {}) {
  const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: d1, CHAT_HUB: { idFromName: () => "w", get: () => new Proxy({}, { get: () => () => Promise.resolve() }) } } as never) as unknown as Record<string, any>;
  const mapId = o.map ?? DEATH_TOWN_MAP;   // ห้องเริ่มต้น = เมือง (ตายในเมือง = ฟื้นที่จุดเกิด)
  room.map = getMap(mapId);
  const log: Record<string, any>[] = [];
  const closes: number[] = [];
  const ws = { send: (s: string) => log.push(JSON.parse(s)), deserializeAttachment: () => ({ id: "p1" }), close: (c: number) => closes.push(c) };
  const st = newStats(), gear = gearOf(equipOf([]), {}), der = derive(level, st, gear);
  const p: Record<string, any> = {
    id: "p1", kind: "player", name: "เทสต์", userId: uid, x: 20, y: 20, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp, level, dead: false,
    ws, der, st: { ...st }, points: 0, gear, money: o.money ?? 0, quests: { active: {}, done: [] }, inv: new Map(), equip: {}, items: [], gearV: 1, gearRemoved: new Set(),
    exp: 0, path: [], target: null, auto: false, skillReady: {}, skill: null, mapId, cls: null, party: null,
  };
  room.players.set("p1", p);
  const errors: unknown[] = [];
  let n = 0;
  const send = async (m: unknown, reset = true) => { log.length = 0; if (reset) p.reviveTimes = []; try { await room.webSocketMessage(ws, J(m)); for (let i = 0; i < 500 && (p.reviveBusy || p.warping); i++) await new Promise((r) => setTimeout(r, 1)); } catch (e) { errors.push(e); } };
  const kill = () => { log.length = 0; room.knockOut(p, "ทดสอบ", Date.now()); };
  return { room, p, log, closes, errors, send, kill, rid: () => `r${++n}` };
}
const moneyDb = (q: ReturnType<typeof makeDb>["q"], uid: string) => q<{ money: number }>("SELECT money FROM characters WHERE user_id = ?", uid)[0].money;
const rowOf = (q: ReturnType<typeof makeDb>["q"], uid: string) => q<{ map: string; x: number; y: number; money: number }>("SELECT map, x, y, money FROM characters WHERE user_id = ?", uid)[0];
const paid = (reqId: string) => ({ t: "revive_paid", reqId });

if (ON) {
  const C10 = reviveCost(10);   // ค่าคืนชีพที่เดิม Lv10 (ตามเลเวล · ผู้ใช้สั่ง 2026-11-15)
  group("เปิด · ตาย: server เสนอทางเลือก (revive_offer) ราคาจากเลเวล");
  {
    const { db, d1 } = makeDb(); seedChar(db, "u1", 10, 0);
    const r = makeRoom(d1, "u1", 10);
    r.kill();
    const offer = r.log.find((m) => m.t === "revive_offer");
    ok(r.p.dead && r.log.some((m) => m.t === "dead") && !!offer && offer.cost === C10 && offer.autoMs === DEATH_AUTO_TOWN_MS, "ตายแล้วได้ dead + revive_offer (Lv10 = ค่าตามเลเวล เบี้ย · เวลาอัตโนมัติ 60 วิ)", r.log);
    const r1 = makeRoom(d1, "u1", 2); r1.kill();
    ok(r1.log.find((m) => m.t === "revive_offer")?.cost === reviveCost(2), "Lv2: ราคาตามเลเวล (ไม่มีฟรี)");
  }

  group("เปิด · กลับเมือง (ฟรี)");
  {
    const { db, d1, state } = makeDb(); seedChar(db, "u1", 10, 500);
    const r = makeRoom(d1, "u1", 10, { money: 500 });
    r.p.hp = 0; r.kill();
    await r.send({ t: "revive" });
    const sp = getMap(DEATH_TOWN_MAP).spawn;
    ok(!r.p.dead && r.p.hp === r.p.maxHp && r.p.x === sp.x && r.p.y === sp.y && r.log.some((m) => m.t === "respawn" && m.x === sp.x && m.y === sp.y), "ตายในเมือง: ฟื้นที่จุดเกิด เลือดเต็ม + respawn", r.log);
    ok(r.p.money === 500 && state.batches === 0, "กลับเมืองไม่เสียเบี้ย ไม่เขียน D1");
    ok(r.errors.length === 0, "ไม่มี exception");
  }
  {
    // ตายนอกเมือง (ทุ่งนา) → วาปไปบ้านปากอ่าว
    const { db, d1, q } = makeDb(); seedChar(db, "u1", 10, 500, "thung-na");
    const r = makeRoom(d1, "u1", 10, { money: 500, map: "thung-na" });
    r.kill();
    await r.send({ t: "revive" });
    const warp = r.log.find((m) => m.t === "warp");
    const town = getMap(DEATH_TOWN_MAP).entryCell(null);
    ok(!!warp && warp.map === DEATH_TOWN_MAP && r.closes.includes(4002), "ตายที่ทุ่งนา: กลับเมือง = warp ไปนครสุวรรณ (ปิด socket 4002)", [r.log, r.closes]);
    const row = rowOf(q, "u1");
    ok(row.map === DEATH_TOWN_MAP && row.x === town.x && row.y === town.y && row.money === 500, "D1 บันทึกแมพ/จุดเกิดเมือง เบี้ยไม่เปลี่ยน", row);
    ok(r.p.hp === r.p.maxHp && !r.p.dead && r.room.players.size === 0, "ฟื้นเลือดเต็ม ไม่ติดสถานะตาย ออกจากห้องเดิมแล้ว", [r.p.hp, r.p.dead]);
    await r.send({ t: "revive" });
    ok(r.log.length === 0 && r.errors.length === 0, "ส่งซ้ำหลังวาป: เงียบ ไม่วาปซ้ำ ไม่ error");
  }

  group("VIP · เกิดจุดเดิมฟรีวันละ 5 ครั้ง (ผู้ใช้สั่ง 2026-10-21)");
  {
    const { db, d1 } = makeDb(); seedChar(db, "u1", 10, 100000);
    const r = makeRoom(d1, "u1", 10, { money: 100000 });
    (r.p as Record<string, unknown>).mall = { cardUntil: Date.now() + 86_400_000, boostMs: 0, at: Date.now(), savedBoostS: 0, busy: null, done: new Map(), times: [] };
    for (let i = 1; i <= 5; i++) {
      r.kill();
      const offer = r.log.find((m) => m.t === "revive_offer");
      ok(offer?.cost === 0 && offer.vipFree === 6 - i, `VIP ครั้งที่ ${i}: ราคา 0 · เหลือ ${6 - i}`, offer);
      r.p.reviveTimes = []; await r.send(paid(r.rid()));
      ok(r.log.some((m) => m.t === "revive_ok" && m.spent === 0) && !r.p.dead && r.p.money === 100000, `VIP ครั้งที่ ${i}: ฟื้นฟรี ไม่เสียเบี้ย`);
    }
    r.kill();
    const o6 = r.log.find((m) => m.t === "revive_offer");
    ok(o6?.cost === C10 && o6.vipFree === 0, "ครั้งที่ 6: กลับมาเสียค่าตามเลเวล", o6);
    r.p.reviveTimes = []; await r.send(paid(r.rid()));
    ok(r.p.money === 100000 - C10, "ครั้งที่ 6 หักค่าตามเลเวล", r.p.money);
    const n = makeRoom(d1, "u1", 10, { money: 100000 }); n.kill();
    ok(n.log.find((m) => m.t === "revive_offer")?.cost === C10 && n.log.find((m) => m.t === "revive_offer")?.vipFree === undefined, "ไม่ใช่ VIP: 25,000 ไม่มีสิทธิ์ฟรี");
  }
  group("เปิด · คืนชีพด้วยเบี้ย");
  {
    const { db, d1, q, state } = makeDb(); seedChar(db, "u1", 10, 40000);
    const r = makeRoom(d1, "u1", 10, { money: 40000 });
    r.p.x = 33; r.p.y = 12; r.p.hp = 0; r.kill();
    const id = r.rid();
    await r.send(paid(id));
    const okm = r.log.find((m) => m.t === "revive_ok");
    ok(!!okm && okm.reqId === id && okm.spent === C10, "เบี้ยพอ: revive_ok spent=25000", r.log);
    ok(!r.p.dead && r.p.hp === r.p.maxHp && r.p.x === 33 && r.p.y === 12, "ฟื้นทันทีที่เดิม เลือดเต็ม ไม่ย้ายตำแหน่ง", [r.p.dead, r.p.x, r.p.y]);
    ok(r.p.money === 40000 - C10 && moneyDb(q, "u1") === 40000 - C10 && state.batches === 1, "หัก 25000 พอดี ทั้งหน่วยความจำและ D1 (batch เดียว)", [r.p.money, moneyDb(q, "u1")]);
    await new Promise((res) => setTimeout(res, 600));   // stats ที่ถี่เกินรวมส่งภายใน 0.5 วิ (MapRoom.coalesceSelf)
    ok(r.log.some((m) => m.t === "respawn" && m.x === 33 && m.y === 12) && r.log.some((m) => m.t === "stats" && m.self.money === 40000 - C10), "ส่ง respawn + stats เบี้ยใหม่");
    await r.send(paid(id));
    ok(r.log[0]?.t === "revive_ok" && r.p.money === 40000 - C10 && moneyDb(q, "u1") === 40000 - C10 && state.batches === 1, "ส่ง reqId ซ้ำ = ผลเดิม ไม่หักซ้ำ ไม่เขียน D1 ซ้ำ", r.log);
    await r.send(paid(r.rid()));
    ok(r.log[0]?.t === "revive_error" && r.log[0].code === "NOT_DEAD" && r.p.money === 40000 - C10, "ยังมีชีวิตแล้วส่งใหม่ = NOT_DEAD ไม่หักเบี้ย");
    r.kill(); ok(r.log.find((m) => m.t === "revive_offer")?.cost === reviveCost(10, 1), "ตายอีกวันเดียวกัน: ราคาครั้งที่ 2 (×5)", r.log.find((m) => m.t === "revive_offer"));
    ok(r.errors.length === 0, "ไม่มี exception");
  }
  {
    const { db, d1, q, state } = makeDb(); seedChar(db, "u1", 10, C10 - 1);
    const r = makeRoom(d1, "u1", 10, { money: C10 - 1 });
    r.kill();
    await r.send(paid(r.rid()));
    ok(r.log[0]?.t === "revive_error" && r.log[0].code === "NOT_ENOUGH_MONEY" && r.p.dead && r.p.money === C10 - 1 && moneyDb(q, "u1") === C10 - 1 && state.batches === 0, "ขาด 1 เบี้ย (24,999/25,000): NOT_ENOUGH_MONEY ยังสลบ ไม่หัก ไม่เขียน D1", r.log);
    r.p.money = C10;
    await r.send(paid(r.rid()));
    ok(r.log.some((m) => m.t === "revive_ok") && r.p.money === 0, "พอดี 25000: คืนชีพได้ เหลือ 0 (ไม่ติดลบ)");
  }
  {
    const { db, d1, state } = makeDb();
    for (const lv of [1, 2, 3, 4]) {
      seedChar(db, "u" + lv, lv, 0);
      const r = makeRoom(d1, "u" + lv, lv, { money: 0 });
      r.kill(); await r.send(paid(r.rid()));
      ok(r.log.some((m) => m.t === "revive_error" && m.code === "NOT_ENOUGH_MONEY") && r.p.dead, `Lv.${lv}: ไม่ฟรีแล้ว เบี้ย 0 = NOT_ENOUGH_MONEY (ผู้ใช้สั่ง 2026-10-20)`, r.log);
    }
    ok(state.batches === 0, "เบี้ยไม่พอไม่เขียน D1");
    seedChar(db, "u5", 5, reviveCost(5) - 1);
    const r4 = makeRoom(d1, "u5", 5, { money: reviveCost(5) - 1 }); r4.kill(); await r4.send(paid(r4.rid()));
    ok(r4.log[0]?.code === "NOT_ENOUGH_MONEY" && r4.p.dead, "Lv.5 เริ่มเสียเบี้ย (5²×40 = 1,000) — มี 999 ไม่พอ");
  }
  group("เปิด · บันทึกล้ม / กดรัว / อัตรา");
  {
    const { db, d1, q, state } = makeDb(); seedChar(db, "u1", 10, 40000);
    const r = makeRoom(d1, "u1", 10, { money: 40000 });
    r.kill();
    state.failNextBatch = true; saveFailed = 0;
    const id = r.rid();
    await r.send(paid(id));
    ok(r.log.length === 1 && r.log[0].t === "revive_error" && r.log[0].code === "SAVE_FAILED" && r.log[0].reqId === id, "batch ล้ม → SAVE_FAILED", r.log);
    ok(r.p.dead && r.p.money === 40000 && moneyDb(q, "u1") === 40000 && r.p.reviveBusy === null && !r.log.some((m) => m.t === "respawn"), "ล้ม = ยังสลบ ไม่ฟื้น เบี้ยไม่หักทั้งหน่วยความจำและ D1 ไม่ค้าง busy");
    await r.send(paid(id));
    ok(r.log.some((m) => m.t === "revive_ok") && !r.p.dead && r.p.money === 40000 - C10 && moneyDb(q, "u1") === 40000 - C10, "ลองใหม่ด้วย reqId เดิมสำเร็จ หัก 25000 ครั้งเดียว");
  }
  {
    const { db, d1, q, state } = makeDb(); seedChar(db, "u1", 10, 40000);
    const r = makeRoom(d1, "u1", 10, { money: 40000 });
    r.kill();
    const a = r.room.webSocketMessage(r.p.ws, J(paid("A"))), a2 = r.room.webSocketMessage(r.p.ws, J(paid("A"))), b = r.room.webSocketMessage(r.p.ws, J(paid("B")));
    await Promise.all([a, a2, b]);
    for (let i = 0; i < 500 && r.p.reviveBusy; i++) await new Promise((x) => setTimeout(x, 1));
    // คิวข้อความต่อ socket (2026-11-01): คำขอที่ส่งซ้อนรอตัวแรกจบก่อน · reqId เดิม = ได้ผลเดิม (ไม่หักซ้ำ) · reqId ใหม่หลังฟื้นแล้ว = NOT_DEAD
    const oks = r.log.filter((m) => m.t === "revive_ok");
    ok(oks.length >= 1 && oks.every((m) => m.reqId === "A") && r.log.some((m) => m.t === "revive_error" && m.code === "NOT_DEAD" && m.reqId === "B") && !r.log.some((m) => m.code === "BUSY") && r.p.money === 40000 - C10 && moneyDb(q, "u1") === 40000 - C10, "ส่งซ้อนระหว่างบันทึก: รอคิว · reqId เดิมได้ผลเดิม · reqId ใหม่ = NOT_DEAD · หักเบี้ยครั้งเดียว", r.log.map((m) => m.t + (m.code ?? "")));
    ok(r.p.money === 40000 - C10 && moneyDb(q, "u1") === 40000 - C10 && state.batches === 1, "หักครั้งเดียว (15000) batch เดียว", [r.p.money, moneyDb(q, "u1"), state.batches]);
  }
  {
    const { db, d1 } = makeDb(); seedChar(db, "u1", 10, 5);
    const r = makeRoom(d1, "u1", 10, { money: 5 });
    r.kill();
    const codes: string[] = [];
    for (let i = 0; i < 9; i++) { await r.send(paid("q" + i), false); codes.push(r.log[0]?.code); }
    ok(codes.slice(0, 6).every((c) => c === "NOT_ENOUGH_MONEY") && codes.slice(6).every((c) => c === "RATE_LIMITED"), "กดถี่เกิน 6 ครั้ง/10 วิ = RATE_LIMITED", codes);
    await r.send({ t: "revive_paid" });
    ok(r.log[0]?.code === "BAD_REQUEST" && r.p.dead, "ไม่มี reqId → BAD_REQUEST");
  }
  {
    // เบี้ยจาก client ไม่มีผล: ราคา/จำนวนเบี้ยมาจาก server เสมอ
    const { db, d1, q } = makeDb(); seedChar(db, "u1", 10, 40000);
    const r = makeRoom(d1, "u1", 10, { money: 40000 });
    r.kill();
    await r.send({ t: "revive_paid", reqId: "Z", cost: 0, money: 99999 });
    ok(r.p.money === 40000 - C10 && moneyDb(q, "u1") === 40000 - C10, "ส่ง cost=0 / money มาเอง ไม่มีผล (ราคาจาก server)", [r.p.money]);
  }

  group("เปิด · ช่วงป้องกันหลังฟื้น 3 วิ (มอนตีไม่เจ็บ)");
  {
    const { db, d1 } = makeDb(); seedChar(db, "u1", 10, 40000);
    const mob = () => ({ id: "m1", type: Object.keys(MOBS)[0], x: 20, y: 20, nextAttackAt: 0, elem: { lavaUntil: 0 }, fx: [] });
    // คืนชีพด้วยเบี้ย
    const r = makeRoom(d1, "u1", 10, { money: 40000 });
    r.kill(); await r.send(paid(r.rid()));
    ok(!r.p.dead && r.p.graceUntil > Date.now() && r.p.graceUntil <= Date.now() + REVIVE_GRACE_MS, "คืนชีพด้วยเบี้ย: ตั้งช่วงป้องกัน ≤ 3 วิ", r.p.graceUntil);
    const hp0 = r.p.hp; r.log.length = 0;
    for (let i = 0; i < 5; i++) r.room.mobAttack(mob(), r.p, Date.now());
    ok(r.p.hp === hp0 && !r.log.some((m) => m.t === "hit"), "ภายใน 3 วิ: มอนตีไม่เจ็บ ไม่มี hit", r.log);
    const m2 = mob(); r.room.mobAttack(m2, r.p, Date.now());
    ok(m2.nextAttackAt === r.p.graceUntil, "มอนรอจนครบช่วงป้องกันค่อยตีใหม่ (ไม่ยิงถี่ทุก tick)");
    // เกิน 3 วิ = เจ็บปกติ
    r.p.graceUntil = Date.now() - 1; r.log.length = 0;
    r.room.mobAttack(mob(), r.p, Date.now());
    ok(r.p.hp < hp0 && r.log.some((m) => m.t === "hit" && m.dst === "p1" && m.dmg > 0), "เกิน 3 วิ: เจ็บปกติ", [r.p.hp, hp0]);
    // ผู้เล่นขยับ/โจมตีได้ระหว่างป้องกัน (ไม่เป็นอมตะที่ห้ามทำอะไร)
    const r2 = makeRoom(d1, "u1", 10, { money: 40000, map: "ban-pak-ao" });
    r2.kill(); await r2.send(paid(r2.rid()));
    await r2.send({ t: "move", x: 22, y: 20 });
    ok(r2.p.path.length > 0 || r2.p.x !== 20, "ระหว่างป้องกัน: สั่งเดินได้ปกติ");
    // กลับเมือง (ฟื้นในห้องเดิม)
    const r3 = makeRoom(d1, "u1", 10, { money: 40000 });
    r3.kill(); await r3.send({ t: "revive" });
    const h3 = r3.p.hp; r3.room.mobAttack(mob(), r3.p, Date.now());
    ok(r3.p.graceUntil > Date.now() && r3.p.hp === h3, "กลับเมือง: มีช่วงป้องกัน 3 วิ มอนตีไม่เจ็บ");
    // ฟรี Lv.1–4 ก็ได้ช่วงป้องกัน · ไม่ซ้อนสถานะ fx
    const r4 = makeRoom(d1, "u1", 4, { money: 40000 }); r4.kill(); await r4.send(paid(r4.rid()));
    ok(r4.p.graceUntil > Date.now() && r4.p.fx === undefined, "คืนชีพ (Lv.4) ได้ช่วงป้องกัน · ไม่ใช้ระบบ fx (ไม่ซ้อนสถานะอื่น)");
    ok(r.errors.length + r2.errors.length + r3.errors.length === 0, "ไม่มี exception");
  }

  group("เปิด · ไม่เลือกภายในเวลา = กลับเมืองให้เอง");
  {
    const { db, d1, state } = makeDb(); seedChar(db, "u1", 10, 1000);
    const r = makeRoom(d1, "u1", 10, { money: 1000 });
    r.kill();
    r.room.tick();
    ok(r.p.dead, "ยังไม่ครบเวลา: ยังสลบ");
    r.p.deadAt = Date.now() - DEATH_AUTO_TOWN_MS - 1;
    r.room.tick();
    ok(!r.p.dead && r.log.some((m) => m.t === "respawn"), "ครบเวลา: กลับเมืองให้เอง", r.log);
    ok(r.p.money === 1000 && state.batches === 0, "กลับเมืองอัตโนมัติฟรี ไม่เสียเบี้ย");
    // ระหว่างกำลังบันทึกคืนชีพ ห้ามกลับเมืองให้เอง
    const r2 = makeRoom(d1, "u1", 10, { money: 1000 });
    r2.kill(); r2.p.deadAt = Date.now() - DEATH_AUTO_TOWN_MS - 1; r2.p.reviveBusy = "X";
    r2.room.tick();
    ok(r2.p.dead, "ระหว่างบันทึกคืนชีพ: ไม่กลับเมืองให้เอง");
  }

  group("เปิด · เข้าเกมใหม่ไม่ติดสถานะตาย");
  {
    const src = readFileSync("server/src/MapRoom.ts", "utf8");
    ok(/pickup: null, pickAt: 0, autoSkip: new Set\(\), dead: false,/.test(src), "ตัวละครที่เข้าห้อง (join) เริ่มด้วย dead: false เสมอ (สถานะตายอยู่ในหน่วยความจำ ไม่เก็บ D1)");
    const { db } = makeDb();
    const cols = db.prepare("PRAGMA table_info(characters)").all() as { name: string }[];
    ok(!cols.some((c) => /dead|hp/i.test(c.name)), "ตาราง characters ไม่มีคอลัมน์สถานะตาย/เลือด", cols.map((c) => c.name));
    const { db: db2, d1, q } = makeDb(); seedChar(db2, "u1", 10, 300, "thung-na");
    const r = makeRoom(d1, "u1", 10, { money: 300, map: "thung-na" });
    r.kill();
    await r.room.webSocketClose(r.p.ws, 1000);   // ออกเกมตอนสลบ
    const row = rowOf(q, "u1");
    const town = getMap(DEATH_TOWN_MAP);   // 2026-11-01: ออก/ถูกเตะตอนสลบ = เข้าใหม่ที่จุดเกิดของเมือง (เหมือนกลับเมือง)
    ok(row.map === DEATH_TOWN_MAP && row.x === town.spawn.x && row.y === town.spawn.y && row.money === 300, "ออกเกมตอนสลบ: บันทึกที่จุดเกิดของเมืองตาย (DEATH_TOWN_MAP) เบี้ยไม่เสีย", row);
  }
} else {
  group("ปิด · พฤติกรรมเดิม 100%");
  {
    const { db, d1, state } = makeDb(); seedChar(db, "u1", 10, 1000, "thung-na");
    const r = makeRoom(d1, "u1", 10, { money: 1000, map: "thung-na" });
    r.kill();
    ok(!r.log.some((m) => m.t === "revive_offer") && r.log.some((m) => m.t === "dead"), "ตาย: ส่ง dead อย่างเดียว ไม่มี revive_offer");
    await r.send(paid(r.rid()));
    ok(r.log.length === 0 && r.p.dead && r.p.money === 1000 && state.batches === 0, "revive_paid ถูกเมิน (เงียบ ยังสลบ ไม่หักเบี้ย ไม่เขียน D1)", r.log);
    await r.send({ t: "revive" });
    const sp = getMap("thung-na").spawn;
    ok(!r.p.dead && r.p.x === sp.x && r.p.y === sp.y && r.log.some((m) => m.t === "respawn") && !r.log.some((m) => m.t === "warp") && r.room.players.size === 1, "revive: ฟื้นที่จุดเกิดของแมพที่ตาย (ไม่วาป) เหมือนเดิม");
    const r2 = makeRoom(d1, "u1", 10, { money: 1000 }); r2.kill(); r2.p.deadAt = 0;
    r2.room.tick();
    ok(r2.p.dead, "ไม่มีกลับเมืองอัตโนมัติ (รอผู้เล่นกดเหมือนเดิม)");
    ok(r.errors.length === 0, "ไม่มี exception");
    const r3 = makeRoom(d1, "u1", 10, { money: 1000 }); r3.kill(); await r3.send({ t: "revive" });
    const h3 = r3.p.hp; r3.room.mobAttack({ id: "m1", type: Object.keys(MOBS)[0], x: 20, y: 20, nextAttackAt: 0, elem: { lavaUntil: 0 }, fx: [] }, r3.p, Date.now());
    ok(r3.p.graceUntil === undefined && r3.p.hp < h3, "ไม่มีช่วงป้องกันหลังกลับเมือง: มอนตีเจ็บทันที");
  }
}

console.error = origErr;
console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
