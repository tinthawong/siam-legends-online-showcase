// เทสต์แจกช้างเผือกน้อยฟรี (ผู้ใช้สั่ง 2026-11-04 · shared/mountConfig.ts ELEPH_GIFT_* · MapRoom.elephGift / useElephPass)
// MapRoom จริง + SQLite ในหน่วยความจำ (migrations ทั้งชุด) — รัน: node tools/run_ts.mjs tools/test_eleph_gift.ts
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { derive, newStats } from "../shared/game";
import { gearOf } from "../shared/equipment";
import { equipOf, type ItemInst } from "../server/src/gearStore";
import { ITEMS } from "../shared/items";
import { sellable } from "../shared/marketConfig";
import { parseLog } from "../shared/quests";
import { ELEPHANT_ID, ELEPH_GIFT_ENABLED, ELEPH_GIFT_ITEM, ELEPH_GIFT_PRODUCT } from "../shared/mountConfig";
import { annFeatureOn } from "../client/src/ui/announceFeatures";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
type S = { sql: string; params: unknown[]; bind: (...v: unknown[]) => S; all: <T>() => Promise<{ results: T[] }>; first: <T>() => Promise<T | null> };
const db = new DatabaseSync(":memory:");
for (const f of readdirSync("migrations").filter((x) => x.endsWith(".sql")).sort()) db.exec(readFileSync(`migrations/${f}`, "utf8"));
const mk = (sql: string, params: unknown[] = []): S => ({
  sql, params,
  bind: (...v) => mk(sql, v.map((x) => (x === undefined ? null : x))),
  all: async <T,>() => ({ results: db.prepare(sql).all(...(params as never[])) as T[] }),
  first: async <T,>() => ((db.prepare(sql).get(...(params as never[])) as T | undefined) ?? null),
});
const d1 = {
  prepare: (sql: string) => mk(sql),
  batch: async (stmts: S[]) => {
    db.exec("BEGIN"); const out: { meta: { changes: number; last_row_id: number } }[] = [];
    try { for (const s of stmts) { const r = db.prepare(s.sql).run(...(s.params as never[])); out.push({ meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }); } db.exec("COMMIT"); }
    catch (e) { db.exec("ROLLBACK"); throw e; }
    return out;
  },
};
const seed = (uid: string, createdAt: number) => {
  db.prepare("INSERT INTO characters (user_id, name, level, exp, map, x, y, gender, hair, eyes, str, agi, vit, int, dex, luk, stat_points, created_at, updated_at, equip, money, \"class\") VALUES (?, ?, 10, 0, 'ban-pak-ao', 5, 5, 'male', 'black', 'brown', 5, 5, 5, 5, 5, 5, 0, ?, 0, '{}', 0, NULL)").run(uid, "ชื่อ" + uid, createdAt);
};
const wait = () => new Promise((r) => setTimeout(r, 10));
async function mkRoom(uid: string, quests: Record<string, unknown> = { active: {}, done: [] }) {
  const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: d1, CHAT_HUB: { idFromName: () => "w", get: () => new Proxy({}, { get: () => () => Promise.resolve() }) } } as never) as unknown as Record<string, any>;
  room.map = getMap("nakhon-suwan");
  const log: Record<string, any>[] = [];
  const id = "p_" + uid;
  const ws = { send: (s: string) => log.push(JSON.parse(s)), deserializeAttachment: () => ({ id }), close: () => {} };
  const items: ItemInst[] = [];
  const st = newStats(), gear = gearOf(equipOf(items), {}), der = derive(10, st, gear);
  const p: Record<string, any> = {
    id, kind: "player", name: "ชื่อ" + uid, userId: uid, x: 5, y: 5, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp, level: 10, dead: false,
    ws, der, st: { ...st }, points: 0, gear, money: 0, quests, inv: new Map(), equip: equipOf(items), items, gearV: 1, gearRemoved: new Set(),
    exp: 0, path: [], target: null, auto: false, skillReady: {}, skill: null, mapId: "nakhon-suwan", cls: null, party: null, dashEndAt: 0,
  };
  room.players.set(id, p);
  const send = async (m: unknown) => { log.length = 0; await room.webSocketMessage(ws, JSON.stringify(m)); await wait(); };
  return { room, p, log, send };
}
const mails = (uid: string) => db.prepare("SELECT * FROM mail WHERE user_id = ? AND items LIKE ?").all(uid, `%${ELEPH_GIFT_ITEM}%`) as { id: number; expires_at: number; body: string }[];

// ---------- ของ / สวิตช์ ----------
{
  const d = ITEMS[ELEPH_GIFT_ITEM];
  ok(!!d && d.elephPass === true && d.charBound === true && d.kind === "use", "บัตรช้างเผือกน้อย: ใช้ได้ + ผูกตัวละคร", d);
  ok(!sellable(ELEPH_GIFT_ITEM) && d.price === undefined, "ลงตลาด/ขายร้านไม่ได้");
  ok(ELEPH_GIFT_ENABLED && annFeatureOn("eleph_gift"), "สวิตช์เปิด → ประกาศ eleph ขึ้น");
  ok(parseLog(JSON.stringify({ active: {}, done: [], elephGift: true })).elephGift === true, "ธง elephGift บันทึก/โหลดกลับได้");
}

// ---------- ได้ครั้งเดียว ----------
{
  seed("u1", 1000);
  const a = await mkRoom("u1");
  await a.room.elephGift(a.p); await wait();
  const m1 = mails("u1");
  ok(m1.length === 1 && a.p.quests.elephGift === true, "เข้าเกมครั้งแรก: ได้จดหมาย 1 ฉบับ + ตั้งธง", m1);
  ok(m1[0]?.expires_at - Date.now() > 50 * 365 * 86_400_000, "จดหมายไม่มีวันหมดเขต");
  ok(a.log.some((m) => m.t === "notice" && String(m.text).includes("ช้างเผือกน้อย")), "แจ้งเตือนในเกม");
  await a.room.elephGift(a.p); await wait();
  ok(mails("u1").length === 1, "เข้าแมพ/เข้าเกมซ้ำ (ธงตั้งแล้ว): ไม่ส่งซ้ำ");
  const b = await mkRoom("u1");   // ธงยังไม่ถูกบันทึก (เซิร์ฟล่ม) แต่ mall_log มีแล้ว
  await b.room.elephGift(b.p); await wait();
  ok(mails("u1").length === 1 && b.p.quests.elephGift === true, "ธงหาย แต่มีแถวสิทธิ์ใน mall_log: ไม่ส่งซ้ำ + ตั้งธงคืน");
  // เข้าพร้อมกัน 2 ห้อง
  seed("u2", 2000);
  const c1 = await mkRoom("u2"), c2 = await mkRoom("u2");
  await Promise.all([c1.room.elephGift(c1.p), c2.room.elephGift(c2.p)]); await wait();
  ok(mails("u2").length === 1, "เข้าพร้อมกัน 2 ห้อง: ส่งฉบับเดียว", mails("u2").length);
}

// ---------- สลับตัวละคร = นับแยก ----------
{
  db.prepare("UPDATE characters SET created_at = 5000 WHERE user_id = 'u1'").run();   // ช่องตัวละครอื่นของบัญชีเดียวกัน
  const r = await mkRoom("u1");
  await r.room.elephGift(r.p); await wait();
  ok(mails("u1").length === 2, "ตัวละครอื่นในบัญชีเดียวกัน: ได้ของตัวเอง 1 ฉบับ", mails("u1").length);
  ok(db.prepare("SELECT COUNT(*) AS n FROM mall_log WHERE product = ? AND user_id LIKE 'u1#%'").get(ELEPH_GIFT_PRODUCT)!.n === 2, "mall_log แยกแถวต่อตัวละคร");
}

// ---------- มีช้างอยู่แล้ว ----------
{
  seed("u3", 3000);
  const r = await mkRoom("u3", { active: {}, done: [], elephant: true });
  await r.room.elephGift(r.p); await wait();
  ok(mails("u3").length === 0 && r.p.quests.elephGift === true, "มีช้างอยู่แล้ว: ไม่ส่ง + ตั้งธง");
}

// ---------- รับของ + ใช้บัตร ----------
{
  seed("u4", 4000);
  const r = await mkRoom("u4");
  await r.room.elephGift(r.p); await wait();
  const mid = mails("u4")[0]?.id;
  await r.send({ t: "mail_claim", reqId: "c1", id: `n${mid}` });
  ok((r.p.inv.get(ELEPH_GIFT_ITEM) ?? 0) === 1, "รับของแนบ: บัตรเข้ากระเป๋า", [...r.p.inv]);
  ok(!r.room.mountOwned(r.p, ELEPHANT_ID), "ยังไม่ใช้บัตร = ยังไม่มีช้าง");
  await r.send({ t: "drop", item: ELEPH_GIFT_ITEM, count: 1 });
  ok((r.p.inv.get(ELEPH_GIFT_ITEM) ?? 0) === 1, "ทิ้งไม่ได้ (ผูกตัวละคร)");
  await r.send({ t: "use", item: ELEPH_GIFT_ITEM });
  ok(r.p.quests.elephant === true && r.room.mountOwned(r.p, ELEPHANT_ID) && (r.p.inv.get(ELEPH_GIFT_ITEM) ?? 0) === 0, "ใช้บัตร: ได้ช้างเผือกน้อยถาวร + บัตรหมด", r.p.quests);
  ok(r.p.quests.mountSel === ELEPHANT_ID && r.log.some((m) => m.t === "mount_state"), "ตั้งเป็นตัวหลัก + ส่ง mount_state");
  r.p.inv.set(ELEPH_GIFT_ITEM, 1);
  await r.send({ t: "use", item: ELEPH_GIFT_ITEM });
  ok((r.p.inv.get(ELEPH_GIFT_ITEM) ?? 0) === 1 && r.log.some((m) => m.t === "notice" && String(m.text).includes("อยู่แล้ว")), "มีช้างแล้วใช้บัตรอีก: ไม่หักบัตร");
}

console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
