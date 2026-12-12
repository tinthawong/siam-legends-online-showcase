// เทสต์ "ของหายหลังรีเฟรช": MapRoom จริง (fetch → webSocketMessage buy/use → webSocketClose) + SQLite จริง (migrations/*.sql ทั้งชุด)
// จำลอง Worker: อ่าน characters + inventory จาก D1 ก่อนส่ง X-Character เข้าห้อง เหมือน server/src/index.ts (/ws)
// รัน: node tools/run_test_inventory_persist.mjs
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { newStats } from "../shared/game";
import type { D1Like } from "../server/src/gearStore";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const J = JSON.stringify;

// ---------- SQLite จริง ห่อเป็น D1 (batch = transaction เดียว · หน่วงเวลา/ฉีดความล้มได้) ----------
type S = { sql: string; params: unknown[]; bind(...v: unknown[]): S; all<T>(): Promise<{ results: T[] }>; first<T>(): Promise<T | null> };
function makeDb() {
  const db = new DatabaseSync(":memory:");
  for (const f of readdirSync("migrations").filter((x) => x.endsWith(".sql")).sort()) db.exec(readFileSync(`migrations/${f}`, "utf8"));
  const st = { failBatches: 0, batchMs: 0, batches: 0 };
  const mk = (sql: string, params: unknown[] = []): S => ({
    sql, params, bind: (...v) => mk(sql, v.map((x) => (x === undefined ? null : x))),
    all: async <T,>() => ({ results: db.prepare(sql).all(...(params as never[])) as T[] }),
    first: async <T,>() => ((db.prepare(sql).get(...(params as never[])) as T | undefined) ?? null),
  });
  const d1 = {
    prepare: (sql: string) => mk(sql),
    batch: async (stmts: S[]) => {
      st.batches++;
      if (st.batchMs) await sleep(st.batchMs);   // เวลาเขียน D1 จริง (ระหว่างนี้ยังไม่ commit)
      db.exec("BEGIN");
      try {
        for (const s of stmts) db.prepare(s.sql).run(...(s.params as never[]));
        if (st.failBatches > 0) { st.failBatches--; throw new Error("จำลอง D1 ล้ม"); }
        db.exec("COMMIT");
      } catch (e) { db.exec("ROLLBACK"); throw e; }
      return [];
    },
  };
  const q = <T,>(sql: string, ...p: unknown[]) => db.prepare(sql).all(...(p as never[])) as T[];
  return { db, d1: d1 as unknown as D1Like, st, q };
}
type Db = ReturnType<typeof makeDb>;
const seed = (d: Db, uid: string, money: number, inv: [string, number][] = []) => {
  d.db.prepare("INSERT INTO characters (user_id, name, level, exp, map, x, y, gender, hair, eyes, str, agi, vit, int, dex, luk, stat_points, created_at, updated_at, money) VALUES (?, ?, 20, 0, 'ban-pak-ao', 5, 5, 'male', 'black', 'brown', 5, 5, 5, 5, 5, 5, 0, 0, 0, ?)").run(uid, "n-" + uid, money);
  for (const [item, count] of inv) d.db.prepare("INSERT INTO inventory (user_id, item, count) VALUES (?, ?, ?)").run(uid, item, count);
};
const dbInv = (d: Db, uid: string, item: string) => (d.q<{ count: number }>("SELECT count FROM inventory WHERE user_id = ? AND item = ?", uid, item)[0]?.count ?? 0);
const dbMoney = (d: Db, uid: string) => d.q<{ money: number }>("SELECT money FROM characters WHERE user_id = ?", uid)[0].money;

// ---------- ห้อง + "Worker" จำลอง ----------
class FakeWs {
  sent: Record<string, any>[] = []; attach: unknown = null; closed = false;
  send(s: string) { this.sent.push(JSON.parse(s)); }
  serializeAttachment(a: unknown) { this.attach = a; }
  deserializeAttachment() { return this.attach; }
  close() { this.closed = true; }
}
(globalThis as Record<string, unknown>).WebSocketPair = class { 0 = new FakeWs(); 1 = new FakeWs(); };
(globalThis as Record<string, unknown>).Response = class { constructor(public body: unknown, public init: unknown) {} };
const CHAT = { idFromName: () => "w", get: () => new Proxy({}, { get: () => async () => undefined }) };

function makeWorld(d: Db) {
  const room = new MapRoom({ getWebSockets: () => [], acceptWebSocket() {} } as never, { DB: d.d1, CHAT_HUB: CHAT } as never) as unknown as Record<string, any>;
  room.ensureLoop = () => {};   // ไม่เดิน tick จริง; autosave 30 วิ ทดสอบแยกด้วยการเรียก save เอง
  const map = getMap("ban-pak-ao");
  /** เหมือน index.ts /ws: อ่านแถวตัวละคร + inventory จาก D1 แล้วส่ง X-Character เข้าห้อง */
  const join = async (uid: string) => {
    const row = d.q<Record<string, any>>("SELECT * FROM characters WHERE user_id = ?", uid)[0];
    const inv = d.q<{ item: string; count: number }>("SELECT item, count FROM inventory WHERE user_id = ? AND count > 0", uid);
    const ch = {
      userId: uid, name: row.name, level: row.level, exp: row.exp, x: map.spawn.x, y: map.spawn.y, look: { gender: "male", hair: "black", eyes: "brown" },
      inv, money: row.money ?? 0, stats: newStats(), points: row.stat_points, map: "ban-pak-ao", quests: { active: {}, done: [] }, equip: {}, class: null,
    };
    await room.fetch(new Request("http://x/ws", { headers: { "X-Character": J(ch) } }));
    const p = [...room.players.values()].find((x: any) => x.userId === uid) as Record<string, any>;
    return { p, ws: p.ws as FakeWs };
  };
  const msg = (w: { ws: FakeWs }, m: object) => room.webSocketMessage(w.ws, J(m));
  const close = (w: { ws: FakeWs }) => room.webSocketClose(w.ws, 1001);
  return { room, join, msg, close };
}

/** ผลของการซื้อยาในหน่วยความจำห้อง (เท่ากับ case "buy" ราคา 10) — ไม่ผ่านข้อความ buy เพราะบน release/round2 เมื่อเปิด ITEM_SOURCES ต้องยืนใกล้ NPC; สิ่งที่ทดสอบคือการบันทึก ไม่ใช่กติการ้าน */
const buyPotion = (w: { room: Record<string, any> }, a: { p: Record<string, any> }, n: number) => { a.p.money -= 10 * n; w.room.give(a.p, "potion_red", n); };
const UID = "u1";

// ---------- 1) ซื้อ 150 ขวด → ปิดทันที → เข้าใหม่ ----------
group("ซื้อยาแดง 150 ขวด (99 + 51) → ปิด socket ทันที → Worker อ่าน D1 → เข้าใหม่");
{
  const d = makeDb(); seed(d, UID, 5000);
  const w = makeWorld(d);
  const a = await w.join(UID);
  buyPotion(w, a, 99);
  buyPotion(w, a, 51);
  ok(a.p.inv.get("potion_red") === 150 && a.p.money === 3500, "ก่อนปิด: หน่วยความจำ 150 ขวด เหลือเบี้ย 3500", { inv: a.p.inv.get("potion_red"), money: a.p.money });
  ok(dbInv(d, UID, "potion_red") === 0, "ซื้อแล้ว D1 ยังไม่มี (รอ autosave/ปิด) — พฤติกรรมเดิม");
  await w.close(a);
  ok(dbInv(d, UID, "potion_red") === 150 && dbMoney(d, UID) === 3500, "ปิดแล้ว D1 มี 150 ขวด / 3500 เบี้ย", { inv: dbInv(d, UID, "potion_red"), money: dbMoney(d, UID) });
  const b = await w.join(UID);
  ok(b.p.inv.get("potion_red") === 150 && b.p.money === 3500, "เข้าใหม่: ได้ 150 ขวด / 3500 เบี้ย", { inv: b.p.inv.get("potion_red"), money: b.p.money });
}

// ---------- 2) รีเฟรชแบบ socket เก่ายังไม่ปิด (เตะตัวเก่า) ----------
group("เข้าซ้ำขณะ socket เก่ายังไม่ปิด (เตะ) → ปิดตัวใหม่ → เข้าอีกรอบ");
{
  const d = makeDb(); seed(d, UID, 5000);
  const w = makeWorld(d);
  const a = await w.join(UID);
  buyPotion(w, a, 99);
  const b = await w.join(UID);   // รีเฟรช: Worker อ่าน D1 (ยังไม่มียา) แต่ห้องใช้ค่าสดของตัวเก่า
  ok(b.p.inv.get("potion_red") === 99, "ตัวใหม่ได้ 99 ขวดจากหน่วยความจำของตัวเก่า (ไม่ใช่จาก D1 ที่ยังว่าง)", b.p.inv.get("potion_red"));
  await w.room.webSocketClose(a.ws, 4001);   // close ของ socket เก่ามาทีหลัง ต้องไม่บันทึกทับ
  await w.close(b);
  ok(dbInv(d, UID, "potion_red") === 99, "หลังปิดตัวใหม่ D1 = 99", dbInv(d, UID, "potion_red"));
  const c = await w.join(UID);
  ok(c.p.inv.get("potion_red") === 99, "เข้าอีกรอบ ได้ 99", c.p.inv.get("potion_red"));
}

// ---------- 3) เวลาแข่ง: Worker อ่าน D1 ระหว่างที่ save ตอนปิดยังไม่ commit ----------
group("แข่งเวลา: ปิด socket เก่า (save กำลังเขียน D1) พร้อมกับที่ Worker อ่าน D1 ให้การเข้าใหม่");
{
  const d = makeDb(); seed(d, UID, 5000);
  d.st.batchMs = 40;
  const w = makeWorld(d);
  const a = await w.join(UID);
  buyPotion(w, a, 99);
  buyPotion(w, a, 51);
  const closing = w.close(a);             // เริ่มบันทึก (ใช้เวลา 40ms) — ตัวเก่าถูกลบออกจากห้องแล้ว
  const b = await w.join(UID);            // ระหว่างนั้น Worker อ่าน D1 → ยังไม่เห็น 150 ขวด และห้องก็ไม่มีตัวเก่าให้ยกค่าสด
  await closing;
  ok(dbInv(d, UID, "potion_red") === 150, "D1 หลัง save เก่าเสร็จ = 150", dbInv(d, UID, "potion_red"));
  ok(b.p.inv.get("potion_red") === 150 && b.p.money === 3500, "ตัวใหม่ที่เข้าระหว่าง save ต้องได้ 150 ขวด / 3500 เบี้ย", { inv: b.p.inv.get("potion_red") ?? 0, money: b.p.money });
  await w.room.save([b.p]);   // autosave 30 วิ ของตัวใหม่
  ok(dbInv(d, UID, "potion_red") === 150 && dbMoney(d, UID) === 3500, "autosave ของตัวใหม่ ต้องไม่เขียนทับ D1 ด้วยค่าเก่า", { inv: dbInv(d, UID, "potion_red"), money: dbMoney(d, UID) });
}

// ---------- 4) save ตอนปิดล้ม (D1 error) ----------
group("save ตอนปิดล้ม (D1 error 1 ครั้ง): ข้อมูลต้องไม่หายเงียบ");
{
  const d = makeDb(); seed(d, UID, 5000);
  const w = makeWorld(d);
  const a = await w.join(UID);
  buyPotion(w, a, 99);
  buyPotion(w, a, 51);
  d.st.failBatches = 1;
  const err = console.error; console.error = () => {};
  await w.close(a);
  console.error = err;
  ok(dbInv(d, UID, "potion_red") === 150, "ปิดแล้ว save ล้มครั้งเดียว: ต้องลองใหม่จนบันทึกได้ (ไม่ทิ้ง)", { inv: dbInv(d, UID, "potion_red") });
}

// ---------- 5) มีของเดิมใน D1 + ได้ของหลายชนิด (ดรอป/ซื้อ) แล้วปิดทันที ----------
group("มีของเดิมใน D1 แล้วได้เพิ่ม (ยา + ก้ามปู + เบี้ย) → ปิดระหว่าง save → เข้าใหม่ → autosave");
{
  const d = makeDb(); seed(d, UID, 5000, [["potion_red", 10], ["crab_claw", 4]]);
  d.st.batchMs = 30;
  const w = makeWorld(d);
  const a = await w.join(UID);
  buyPotion(w, a, 99);
  buyPotion(w, a, 41);
  a.p.inv.set("crab_claw", 9); a.p.money += 321;   // ดรอป/ขายของ: เปลี่ยนในหน่วยความจำ ยังไม่ถึงรอบ autosave
  const closing = w.close(a);
  const b = await w.join(UID);
  await closing;
  await w.room.save([b.p]);
  ok(dbInv(d, UID, "potion_red") === 150 && dbInv(d, UID, "crab_claw") === 9 && dbMoney(d, UID) === 3600 + 321, "D1 หลัง autosave ของตัวใหม่: ยา 150 · ก้ามปู 9 · เบี้ย 3921", { potion: dbInv(d, UID, "potion_red"), claw: dbInv(d, UID, "crab_claw"), money: dbMoney(d, UID) });
  const c = await w.join(UID); await w.close(c); const e = await w.join(UID);
  ok(e.p.inv.get("potion_red") === 150 && e.p.inv.get("crab_claw") === 9 && e.p.money === 3921, "เข้าออกซ้ำ ๆ ค่ายังเท่าเดิม", { p: e.p.inv.get("potion_red"), c: e.p.inv.get("crab_claw"), m: e.p.money });
}

// ---------- 6) ล้มทุกครั้ง: ต้องมี log ชัด ไม่เงียบ ----------
group("save ตอนปิดล้มครบทุกครั้งที่ลอง: ลองครบ SAVE_FINAL_TRIES และมี log [save-final] ยอมแพ้");
{
  const d = makeDb(); seed(d, UID, 5000);
  const w = makeWorld(d);
  const a = await w.join(UID);
  buyPotion(w, a, 99);
  d.st.failBatches = 99;
  const logs: string[] = []; const err = console.error; console.error = (...x: unknown[]) => { logs.push(x.map(String).join(" ")); };
  const before = d.st.batches;
  await w.close(a);
  console.error = err;
  ok(d.st.batches - before === 3, "ลอง 3 ครั้ง", d.st.batches - before);
  ok(logs.some((l) => l.includes("[save-final] ยอมแพ้") && l.includes(UID)), "มี log ยอมแพ้ระบุ user", logs.slice(-2));
}

console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
