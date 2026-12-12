// เทสต์ฝั่ง server ของค่าสุ่มอุปกรณ์ (gearStore + SQL): SQLite ในหน่วยความจำ (node:sqlite) เท่านั้น — ไม่แตะ D1 จริงทั้งในเครื่องและบนเซิร์ฟเวอร์
// ใช้ migrations/*.sql จริงทั้งชุด · migrations/0020_item_roll.sql ข้ามเฉพาะเคสที่จำลองฐานที่ยังไม่รัน 0020
// รัน: node tools/run_test_gear_roll_store.mjs
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import {
  UPSERT_INST_ROLL_SQL, UPSERT_INST_SQL, gearStatements, loadGear, mint, probeRolls, resetRollsProbe, rollsEnabled, rollsOf, upsertInstArgs, upsertInstSql, type D1Like, type ItemInst,
} from "../server/src/gearStore";
import { rollGear, type GearRoll } from "../shared/gearRoll";
import { GEAR_SET_ENABLED } from "../shared/gearSetConfig";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
const J = JSON.stringify;

type S = { sql: string; params: unknown[]; bind(...v: unknown[]): S; all<T>(): Promise<{ results: T[] }>; first<T>(): Promise<T | null> };
function makeDb(withRoll: boolean) {
  const db = new DatabaseSync(":memory:");
  for (const f of readdirSync("migrations").filter((x) => x.endsWith(".sql")).sort()) db.exec(readFileSync(`migrations/${f}`, "utf8"));
  // withRoll=false: จำลองฐานที่ยังไม่รัน 0020 — ข้าม 0020 ไม่ได้แล้ว เพราะ migration ทีหลัง (0046 สร้างตาราง item_instances ใหม่) อ่าน/สร้างคอลัมน์ roll เอง → รันครบแล้วลบคอลัมน์ออก (แบบเดียวกับ test_gear_drop_room)
  if (!withRoll) db.exec("ALTER TABLE item_instances DROP COLUMN roll");
  const mk = (sql: string, params: unknown[] = []): S => ({
    sql, params,
    bind: (...v) => mk(sql, v.map((x) => (x === undefined ? null : x))),
    all: async <T,>() => ({ results: db.prepare(sql).all(...(params as never[])) as T[] }),
    first: async <T,>() => ((db.prepare(sql).get(...(params as never[])) as T | undefined) ?? null),
  });
  const d1 = {
    prepare: (sql: string) => mk(sql),
    batch: async (stmts: S[]) => { db.exec("BEGIN"); try { for (const s of stmts) db.prepare(s.sql).run(...(s.params as never[])); db.exec("COMMIT"); } catch (e) { db.exec("ROLLBACK"); throw e; } },
  };
  db.prepare("INSERT INTO characters (user_id, name, level, exp, map, x, y, gender, hair, eyes, str, agi, vit, int, dex, luk, stat_points, created_at, updated_at, equip) VALUES ('u1','ทดสอบ',20,0,'ban-pak-ao',5,5,'male','black','brown',5,5,5,5,5,5,0,0,0,'{}')").run();
  return { db, d1: d1 as unknown as D1Like & { batch: (s: unknown[]) => Promise<void> } };
}
const rollA: GearRoll = { q: 2, m: 1.15, x: [{ k: "hit", v: 5 }, { k: "dex", v: 2 }] };
const inst = (id: string, roll?: GearRoll | null, slot: ItemInst["slot"] = null): ItemInst => ({ id, item: "armor_t3", enhance: 0, slot, ...(roll ? { roll } : {}) });

group("SQL ตามสวิตช์ (ปิด = คำสั่งเดิมเป๊ะ)");
{
  ok(upsertInstSql(false) === UPSERT_INST_SQL && !UPSERT_INST_SQL.includes("roll"), "ปิด: ใช้ UPSERT_INST_SQL เดิม (ไม่มีคอลัมน์ roll)");
  ok(upsertInstSql(true) === UPSERT_INST_ROLL_SQL && UPSERT_INST_ROLL_SQL.includes("element, roll") && UPSERT_INST_ROLL_SQL.includes("DO UPDATE SET owner_id = excluded.owner_id, slot = excluded.slot") && !UPSERT_INST_ROLL_SQL.includes("roll = excluded"), "เปิด: เพิ่มคอลัมน์ roll ตอนสร้างแถวเท่านั้น · ตอนชนรหัสซ้ำไม่ทับ roll");
  ok(upsertInstArgs("u1", inst("a", rollA), 5, false).length === 7 && upsertInstArgs("u1", inst("a", rollA), 5, true).length === 8, "ค่าที่ผูก: ปิด 7 ค่า (เดิม) · เปิด 8 ค่า");
  ok(J(upsertInstArgs("u1", inst("a", rollA), 5, false)) === J(["a", "u1", "armor_t3", 0, null, 5, null]), "ปิด: ค่าที่ผูกเหมือนเดิมทุกตัว แม้ชิ้นมี roll ในหน่วยความจำ");
  ok(upsertInstArgs("u1", inst("a"), 5, true)[7] === null && typeof upsertInstArgs("u1", inst("a", rollA), 5, true)[7] === "string", "เปิด: ไม่มี roll = NULL · มี roll = ข้อความ JSON");
}

group("ฐานข้อมูลที่ยังไม่รัน migration 0020 (สวิตช์ปิด ต้องใช้งานได้ปกติ)");
{
  const { d1, db } = makeDb(false);
  const cols = (db.prepare("PRAGMA table_info(item_instances)").all() as { name: string }[]).map((c) => c.name);
  ok(!cols.includes("roll"), "ฐานทดสอบนี้ไม่มีคอลัมน์ roll (เหมือนฐานจริงตอนนี้)");
  await d1.batch(gearStatements(d1, "u1", [inst("a", rollA), inst("b")], 1, 100, [], false) as never[]);
  const g = await loadGear(d1, "u1", false);
  ok(g.insts.length === 2 && g.insts.every((i) => !("roll" in i)), "ปิด: บันทึก/โหลดอุปกรณ์ได้ ไม่แตะ roll", g.insts);
  let threw = false;
  try { await d1.batch(gearStatements(d1, "u1", [inst("c", rollA)], 1, 100, [], true) as never[]); } catch { threw = true; }
  ok(threw, "เปิดสวิตช์ทั้งที่ยังไม่รัน migration = ล้ม (เป็นเหตุผลที่ห้ามเปิดก่อนรัน 0020)");
}

group("เปิดสวิตช์ + migration 0020 (ฐานทดสอบในหน่วยความจำ)");
{
  const { d1, db } = makeDb(true);
  await d1.batch(gearStatements(d1, "u1", [inst("a", rollA), inst("b"), inst("e", rollA, "armor")], 1, 100, [], true) as never[]);
  const row = (id: string) => db.prepare("SELECT roll, slot FROM item_instances WHERE id = ?").get(id) as { roll: string | null; slot: string | null };
  ok(J(JSON.parse(row("a").roll!)) === J(rollA) && row("b").roll === null && row("e").slot === "armor", "เขียน roll ตอนสร้างแถว · ชิ้นไม่มี roll = NULL");
  const g = await loadGear(d1, "u1", true);
  const a = g.insts.find((i) => i.id === "a")!, b = g.insts.find((i) => i.id === "b")!;
  ok(J(a.roll) === J(rollA) && !("roll" in b), "โหลดกลับ: roll ครบ · ชิ้นเดิมไม่มี roll = ธรรมดา");
  // upsert ซ้ำพร้อม roll ใหม่ในหน่วยความจำ → DB ไม่เปลี่ยน (ค่าสุ่มเขียนครั้งเดียว) · เปลี่ยนช่องได้
  const changed: ItemInst = { ...inst("a", { q: 3, m: 1.3, x: [] }, "shoes") };
  await d1.batch(gearStatements(d1, "u1", [changed], 1, 200, [], true) as never[]);
  ok(J(JSON.parse(row("a").roll!)) === J(rollA) && row("a").slot === "shoes", "บันทึกซ้ำ: roll ไม่ถูกทับ (เขียนครั้งเดียว) · ช่องเปลี่ยนตามปกติ");
  // ตีบวกไม่ล้าง roll
  db.prepare("UPDATE item_instances SET enhance = 3 WHERE id = 'a'").run();
  const g2 = await loadGear(d1, "u1", true);
  ok(J(g2.insts.find((i) => i.id === "a")!.roll) === J(rollA) && g2.insts.find((i) => i.id === "a")!.enhance === 3, "ตีบวก (+3) แล้วค่าสุ่มยังอยู่");
  // ข้อมูลเสียใน DB → ถือเป็นธรรมดา ไม่ล้ม
  db.prepare("INSERT INTO item_instances (id, owner_id, item, enhance, slot, created_at, roll) VALUES ('bad', 'u1', 'armor_t3', 0, NULL, 1, ?)").run('{"q":9,"m":1,"x":[]}');
  const g3 = await loadGear(d1, "u1", true);
  ok(g3.insts.find((i) => i.id === "bad")!.roll === null, "roll ผิดรูปใน DB → sanitize เป็น null (ธรรมดา) ไม่ทำให้โหลดล้ม");
  ok(rollsOf(g3.insts).shoes?.q === 2 && Object.keys(rollsOf(g3.insts)).length === 1, "rollsOf: เฉพาะชิ้นที่สวมอยู่และมี roll (ช่อง → ค่าสุ่ม)", rollsOf(g3.insts));
  // ค่าจาก rollGear จริงเขียน/อ่านวนกลับได้
  const rng = (() => { let s = 3; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); })();
  const real = Array.from({ length: 50 }, (_, i) => inst(`r${i}`, rollGear(1 + (i % 10), 0.5, rng, i % 4)));
  await d1.batch(gearStatements(d1, "u1", real, 1, 300, [], true) as never[]);
  const back = await loadGear(d1, "u1", true);
  ok(real.every((r) => J(back.insts.find((i) => i.id === r.id)!.roll) === J(r.roll)), "ค่าจาก rollGear 50 ชิ้น เขียน → อ่าน ตรงกันทุกชิ้น");
}

group("กันพลาดตอน deploy: ตรวจคอลัมน์ roll ก่อนอ่าน/เขียน (probeRolls)");
{
  resetRollsProbe();
  const no = makeDb(false), yes = makeDb(true);
  ok(!rollsEnabled(), "เริ่มต้น: ยังไม่รู้ว่าฐานมีคอลัมน์ roll → ปิดการอ่าน/เขียนค่าสุ่ม");
  ok((await probeRolls(no.d1)) === false && !rollsEnabled() && upsertInstSql() === UPSERT_INST_SQL && upsertInstArgs("u1", inst("a", rollA), 5).length === 7, "ฐานที่ยังไม่รัน 0020: probe = false · ใช้ SQL เดิม 7 ค่า (ไม่พัง แม้สวิตช์เปิด)");
  const gOld = await loadGear(no.d1, "u1");   // ไม่ส่งแฟล็ก = ตรวจเอง
  ok(gOld.insts.every((i) => !("roll" in i)) && !rollsEnabled(), "ฐานที่ยังไม่รัน 0020: loadGear อัตโนมัติไม่ล้ม ไม่อ่าน roll");
  await no.d1.batch(gearStatements(no.d1, "u1", [inst("a", rollA)], 1, 100) as never[]);
  ok((await loadGear(no.d1, "u1")).insts.length === 1, "ฐานที่ยังไม่รัน 0020: บันทึก/โหลดอุปกรณ์ด้วยค่าเริ่มต้นได้ปกติ (roll ในหน่วยความจำไม่ถูกเขียน)");
  const upYes = await probeRolls(yes.d1);
  ok(upYes === GEAR_SET_ENABLED && rollsEnabled() === GEAR_SET_ENABLED, "ฐานที่รัน 0020 แล้ว: probe ตามสวิตช์ (เปิด = true · ปิด = false โดยไม่แตะฐาน)", [upYes, GEAR_SET_ENABLED]);
  if (GEAR_SET_ENABLED) {
    ok(upsertInstSql() === UPSERT_INST_ROLL_SQL && upsertInstArgs("u1", inst("a", rollA), 5).length === 8, "หลังพบคอลัมน์: ค่าเริ่มต้นเปลี่ยนเป็น SQL แบบมี roll 8 ค่า");
    await yes.d1.batch(gearStatements(yes.d1, "u1", [inst("z", rollA)], 1, 100) as never[]);
    ok(J((await loadGear(yes.d1, "u1")).insts.find((i) => i.id === "z")?.roll) === J(rollA), "ค่าเริ่มต้น (ไม่ส่งแฟล็ก): เขียนและโหลด roll วนกลับได้");
  }
  resetRollsProbe();
}

group("mint ใส่ค่าสุ่ม");
{
  let n = 0; const gen = () => `m${++n}`;
  const bag: ItemInst[] = [];
  mint(bag, "armor_t3", 2, gen, rollA);
  mint(bag, "armor_t3", 1, gen);
  ok(bag.length === 3 && bag[0].roll === rollA && bag[1].roll === rollA && !("roll" in bag[2]), "mint(..., roll): ใส่ค่าสุ่มให้ชิ้นที่สร้าง · ไม่ส่ง = ไม่มีฟิลด์ (เท่าเดิม)");
}

console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
