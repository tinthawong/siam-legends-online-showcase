// เทสต์ทองยกยอด VPS (server/src/goldCarry.ts) บน SQLite ในหน่วยความจำ — ไม่ใช้ wrangler/ฐานข้อมูลของเกม
// รัน: node tools/run_ts.mjs tools/test_gold_carry.ts
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { claimGoldCarry } from "../server/src/goldCarry";
import { createChar, deleteSlot } from "../server/src/charSlots";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };

function mkDb(withCarry = true) {
  const db = new DatabaseSync(":memory:");
  for (const f of readdirSync("migrations").filter((x) => x.endsWith(".sql") && (withCarry || !x.startsWith("0040_"))).sort()) db.exec(readFileSync(`migrations/${f}`, "utf8"));
  const mk = (sql: string, params: unknown[] = []) => ({
    bind: (...v: unknown[]) => mk(sql, v.map((x) => (x === undefined ? null : x))),
    all: async <T,>() => ({ results: db.prepare(sql).all(...(params as never[])) as T[] }),
    first: async <T,>() => ((db.prepare(sql).get(...(params as never[])) as T | undefined) ?? null),
    sql, params,
  });
  const d1 = {
    prepare: (sql: string) => mk(sql),
    batch: async (stmts: ReturnType<typeof mk>[]) => {
      db.exec("BEGIN");
      try { const out = []; for (const s of stmts) { const r = db.prepare(s.sql).run(...(s.params as never[])); out.push({ meta: { changes: Number(r.changes) } }); } db.exec("COMMIT"); return out; }
      catch (e) { db.exec("ROLLBACK"); throw e; }
    },
  };
  return { db, d1: d1 as never };
}
const LOOK = { gender: "male", hair: "black", eyes: "grey" };
const T = 1_700_000_000_000;
const gold = (db: DatabaseSync, u: string) => (db.prepare("SELECT gold FROM characters WHERE user_id = ?").get(u) as { gold: number } | undefined)?.gold;

// ---- บัญชีที่มียอด: ตัวแรกได้ทองครบ · เรียกซ้ำไม่ได้เพิ่ม
{
  const { db, d1 } = mkDb();
  db.exec("INSERT INTO gold_carry (user_id, gold) VALUES ('u1', 3000), ('u2', 500)");
  const r = await createChar(d1, "u1", 1, "Alpha", LOOK, T, { femaleOk: false });
  ok(r.ok && "activated" in r && r.activated, "สร้างตัวแรก = ตัวที่เล่นอยู่", r);
  ok((await claimGoldCarry(d1, "u1", T)) === 3000, "รับ 3000");
  ok(gold(db, "u1") === 3000, "ทองในตัวละคร = 3000", gold(db, "u1"));
  ok((await claimGoldCarry(d1, "u1", T + 1)) === 0 && gold(db, "u1") === 3000, "รับซ้ำไม่ได้");
  const row = db.prepare("SELECT claimed_at, claim FROM gold_carry WHERE user_id = 'u1'").get() as { claimed_at: number; claim: string };
  ok(row.claimed_at === T && row.claim.length > 10, "บันทึกเวลา+รหัสรอบที่รับ", row);
  // ลบตัวแล้วสร้างใหม่ = ไม่ได้อีก
  await deleteSlot(d1, "u1", 1, T + 2);
  const r2 = await createChar(d1, "u1", 1, "Alpha2", LOOK, T + 3, { femaleOk: false });
  ok(r2.ok, "สร้างใหม่หลังลบ", r2);
  ok((await claimGoldCarry(d1, "u1", T + 3)) === 0, "ลบแล้วสร้างใหม่ไม่ได้ทองซ้ำ");
  // บัญชีอื่นไม่โดน
  ok(db.prepare("SELECT claimed_at FROM gold_carry WHERE user_id = 'u2'").get()!.claimed_at === 0, "บัญชีอื่นยังไม่ถูกรับ");
}

// ---- บัญชีไม่มียอด / ยังไม่มีตัวละคร
{
  const { db, d1 } = mkDb();
  db.exec("INSERT INTO gold_carry (user_id, gold) VALUES ('u3', 800)");
  await createChar(d1, "u9", 1, "Nobody", LOOK, T, { femaleOk: false });
  ok((await claimGoldCarry(d1, "u9", T)) === 0 && gold(db, "u9") === 0, "ไม่มียอด = 0");
  // ยังไม่มีแถว characters: ไม่เติม และไม่ทำเครื่องหมายว่ารับแล้ว? (เครื่องหมายติด แต่ไม่มีตัวให้เติม) — เส้นทางจริงเรียกหลังสร้างตัวสำเร็จเท่านั้น
}

// ---- คำขอซ้อนกัน (เรียกพร้อมกัน) ได้ทองรอบเดียว
{
  const { db, d1 } = mkDb();
  db.exec("INSERT INTO gold_carry (user_id, gold) VALUES ('u4', 1000)");
  await createChar(d1, "u4", 1, "Racer", LOOK, T, { femaleOk: false });
  const got = await Promise.all([claimGoldCarry(d1, "u4", T), claimGoldCarry(d1, "u4", T), claimGoldCarry(d1, "u4", T)]);
  ok(gold(db, "u4") === 1000, "เรียกพร้อมกัน 3 ครั้ง ได้ 1000 ครั้งเดียว", gold(db, "u4"));
  ok(got.filter((g) => g > 0).length === 1, "รายงานว่าเติมแค่ครั้งเดียว", got);
}

// ---- ไม่มีตาราง (Cloudflare เดิม): ไม่ล้ม คืน 0
{
  const { db, d1 } = mkDb(false);
  await createChar(d1, "u5", 1, "OldCf", LOOK, T, { femaleOk: false });
  ok((await claimGoldCarry(d1, "u5", T)) === 0 && gold(db, "u5") === 0, "ไม่มีตาราง gold_carry = ข้ามเงียบ");
}

console.log(`gold_carry: ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
