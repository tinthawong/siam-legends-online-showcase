// ทดสอบคำสั่ง D1 ของคลังฝากของรวม ด้วย node:sqlite (ฐานชั่วคราวในหน่วยความจำ ไม่แตะฐานจริง) · รัน: npx tsx tools/test_storage.ts
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { expandCardStatements, expandGoldStatements, moneyInStatements, moneyOutStatements, putGearStatements, putStackStatements, takeGearStatements, takeStackStatements, storageMeta, storageRows, storageRow, storageView } from "../server/src/storageStore";
import { STORAGE_BEI_MAX, STORAGE_EXPAND_GOLD, STORAGE_EXPAND_STEP, storageCapMax } from "../shared/storageConfig";

const sq = new DatabaseSync(":memory:");
sq.exec(readFileSync("migrations/0029_account_storage.sql", "utf8"));
sq.exec("CREATE TABLE inventory (user_id TEXT NOT NULL, item TEXT NOT NULL, count INTEGER NOT NULL, PRIMARY KEY (user_id, item));");
sq.exec("CREATE TABLE item_instances (id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, item TEXT NOT NULL, enhance INTEGER NOT NULL DEFAULT 0, slot TEXT, created_at INTEGER NOT NULL, element TEXT, roll TEXT);");

// shim ให้หน้าตาเหมือน D1 (prepare/bind/all/first + batch เป็น transaction)
type St = { sql: string; args: unknown[] };
const db = {
  prepare(sql: string) { const s: St & Record<string, unknown> = { sql, args: [] };
    s.bind = (...a: unknown[]) => { s.args = a; return s; };
    s.all = async () => ({ results: sq.prepare(sql).all(...(s.args as never[])) });
    s.first = async () => sq.prepare(sql).get(...(s.args as never[])) ?? null;
    return s; },
  async batch(list: St[]) {
    sq.exec("BEGIN");
    try { for (const s of list) sq.prepare(s.sql).run(...(s.args as never[])); sq.exec("COMMIT"); } catch (e) { sq.exec("ROLLBACK"); throw e; }
  },
} as never as Parameters<typeof storageRows>[0] & { batch(l: unknown[]): Promise<void> };

let pass = 0, fail = 0;
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log("FAIL", m); } };
const throws = async (f: () => Promise<unknown>) => { try { await f(); return false; } catch { return true; } };
const U = "u1", now = 1000;

// ฝากของซ้อนกอง 2 ครั้ง → แถวเดียว จำนวนรวม
await db.batch(putStackStatements(db, { userId: U, item: "potion_red", qty: 5, stackAfter: 10, max: 3, now }) as never);
await db.batch(putStackStatements(db, { userId: U, item: "potion_red", qty: 3, stackAfter: 7, max: 3, now }) as never);
let rows = (await storageRows(db, U))!;
ok(rows.length === 1 && rows[0].qty === 8, "stack รวมแถวเดียว 8");
ok((sq.prepare("SELECT count FROM inventory WHERE user_id='u1' AND item='potion_red'").get() as { count: number }).count === 7, "inventory ตั้งค่าสัมบูรณ์");

// อุปกรณ์: ฝากแล้วชิ้นหายจากกระเป๋า / ชิ้นที่สวมอยู่ฝากไม่ได้
sq.prepare("INSERT INTO item_instances (id, owner_id, item, enhance, slot, created_at) VALUES ('a1', 'u1', 'x', 3, NULL, 1), ('a2', 'u1', 'x', 0, 'weapon', 1)").run();
const snap = { item: "x", enhance: 3, element: null, roll: null, origin: "Me" };
await db.batch(putGearStatements(db, { userId: U, instId: "a1", snap, max: 3, now }) as never);
ok(sq.prepare("SELECT COUNT(*) n FROM item_instances WHERE id='a1'").get()!.n === 0, "ชิ้นถูกลบจากกระเป๋า");
ok(await throws(() => db.batch(putGearStatements(db, { userId: U, instId: "a2", snap, max: 5, now }) as never)), "ชิ้นที่สวมอยู่ฝากไม่ได้");
ok(sq.prepare("SELECT COUNT(*) n FROM account_storage WHERE kind='gear'").get()!.n === 1, "ฝากล้มเหลว = ไม่มีแถวคลังเพิ่ม (rollback)");

// คลังเต็ม: ชนิดใหม่ไม่ได้ แต่ชนิดเดิมเพิ่มได้
await db.batch(putStackStatements(db, { userId: U, item: "mat_b", qty: 1, stackAfter: 0, max: 3, now }) as never);   // แถวที่ 3
ok(await throws(() => db.batch(putStackStatements(db, { userId: U, item: "mat_c", qty: 1, stackAfter: 0, max: 3, now }) as never)), "คลังเต็ม ชนิดใหม่ถูกปฏิเสธ");
await db.batch(putStackStatements(db, { userId: U, item: "mat_b", qty: 2, stackAfter: 0, max: 3, now }) as never);
ok((await storageRows(db, U))!.find((r) => r.item === "mat_b")!.qty === 3, "คลังเต็มแต่ชนิดเดิมเพิ่มได้");
ok(await throws(() => db.batch(putGearStatements(db, { userId: U, instId: "zz", snap, max: 3, now }) as never)), "คลังเต็ม อุปกรณ์ถูกปฏิเสธ");

// บัญชีอื่นเห็น/เบิกของเราไม่ได้
const potion = rows[0];
ok((await storageRow(db, "u2", potion.id)) === null, "บัญชีอื่นอ่านแถวเราไม่ได้");
ok(await throws(() => db.batch(takeStackStatements(db, { userId: "u2", row: potion, qty: 1, stackAfter: 1 }) as never)), "บัญชีอื่นเบิกไม่ได้");

// เบิกบางส่วน / หมด
const row = (await storageRow(db, U, potion.id))!;
await db.batch(takeStackStatements(db, { userId: U, row, qty: 3, stackAfter: 10 }) as never);
ok((await storageRow(db, U, potion.id))!.qty === 5, "เบิกบางส่วนเหลือ 5");
ok(await throws(() => db.batch(takeStackStatements(db, { userId: U, row, qty: 3, stackAfter: 13 }) as never)), "ใช้แถวเก่า (จำนวนเปลี่ยนแล้ว) ซ้ำไม่ได้ — กันเบิกซ้ำ");
await db.batch(takeStackStatements(db, { userId: U, row: (await storageRow(db, U, potion.id))!, qty: 5, stackAfter: 15 }) as never);
ok((await storageRow(db, U, potion.id)) === null, "เบิกหมดแถวหายไป");

// เบิกอุปกรณ์ → ได้ชิ้นใหม่ + แถวคลังหาย · เบิกซ้ำไม่ได้
const g = (await storageRows(db, U))!.find((r) => r.kind === "gear")!;
await db.batch(takeGearStatements(db, { userId: U, rowId: g.id, newInstId: "n1", snap, now }) as never);
ok(sq.prepare("SELECT enhance FROM item_instances WHERE id='n1' AND slot IS NULL").get()?.enhance === 3, "ได้ชิ้นใหม่ enhance 3");
ok(await throws(() => db.batch(takeGearStatements(db, { userId: U, rowId: g.id, newInstId: "n2", snap, now }) as never)), "เบิกอุปกรณ์ซ้ำไม่ได้");
ok(sq.prepare("SELECT COUNT(*) n FROM item_instances WHERE id='n2'").get()!.n === 0, "เบิกซ้ำ = ไม่เกิดชิ้นเพิ่ม (ไม่ดูป)");

// ---- คลังตัวละคร (owner = userId#ช่อง · ตารางเดียวกัน) แยกจากคลังรวมของบัญชี ----
{
  const C1 = "u9#1", C2 = "u9#2", V = "u9";
  sq.exec("INSERT INTO inventory (user_id, item, count) VALUES ('u9', 'herb_potion', 20)");
  await db.batch(putStackStatements(db, { userId: V, owner: C1, item: "herb_potion", qty: 5, stackAfter: 15, max: 100, now }) as never);
  await db.batch(putStackStatements(db, { userId: V, owner: V, item: "herb_potion", qty: 3, stackAfter: 12, max: 300, now }) as never);
  await db.batch(putStackStatements(db, { userId: V, owner: C2, item: "herb_potion", qty: 2, stackAfter: 10, max: 100, now }) as never);
  ok((await storageRows(db, C1))!.length === 1 && (await storageRows(db, C1))![0].qty === 5, "คลังตัวละครช่อง 1 มีของของตัวเอง");
  ok((await storageRows(db, V))!.length === 1 && (await storageRows(db, V))![0].qty === 3, "คลังรวมแยกจากคลังตัวละคร");
  ok((await storageRows(db, C2))![0].qty === 2, "ช่อง 2 แยกจากช่อง 1");
  ok(sq.prepare("SELECT count FROM inventory WHERE user_id='u9' AND item='herb_potion'").get()!.count === 10, "กระเป๋าใช้ userId จริง (ไม่ใช่ owner)");
  const r1 = (await storageRows(db, C1))![0];
  ok((await storageRow(db, V, r1.id)) === null, "เบิกแถวของคลังอื่นด้วยเจ้าของผิดไม่ได้");
  await db.batch(takeStackStatements(db, { userId: V, owner: C1, row: r1, qty: 5, stackAfter: 15 }) as never);
  ok((await storageRows(db, C1))!.length === 0 && (await storageRows(db, V))![0].qty === 3, "เบิกจากคลังตัวละครไม่กระทบคลังรวม");
  // เพดานต่อเจ้าของ: max 1 แถว
  await db.batch(putStackStatements(db, { userId: V, owner: C1, item: "herb_potion", qty: 1, stackAfter: 14, max: 1, now }) as never);
  ok(await throws(() => db.batch(putStackStatements(db, { userId: V, owner: C1, item: "mp_potion", qty: 1, stackAfter: 0, max: 1, now }) as never)), "เต็มตามเพดานของคลังนั้น");
}

// ---- v2: ขยายช่อง · เบี้ยในคลัง · ป้ายผู้ฝาก (migrations/0039_storage_v2.sql · ย้ายจาก migrations_pending ตอนลงฐานจริงแล้ว) ----
{
  const m0 = await storageMeta(db, "w1");
  ok(!m0.v2 && m0.extra === 0 && m0.bei === 0, "ยังไม่รัน 0039: meta v2=false (ขยาย/เบี้ยไม่ได้ ที่เหลือใช้ได้)");
  sq.exec(readFileSync("migrations/0039_storage_v2.sql", "utf8"));
  sq.exec("CREATE TABLE characters (user_id TEXT PRIMARY KEY, gold INTEGER NOT NULL DEFAULT 0, money INTEGER NOT NULL DEFAULT 0);");
  sq.exec("INSERT INTO characters (user_id, gold, money) VALUES ('w1', 120, 5000000), ('w2', 10, 100)");
  sq.exec("INSERT INTO inventory (user_id, item, count) VALUES ('w1', 'storage_card', 2), ('w1', 'herb_potion', 9)");
  const m1 = await storageMeta(db, "w1");
  ok(m1.v2 && m1.extra === 0 && m1.bei === 0, "รัน 0039 แล้ว: meta v2=true ค่าเริ่ม 0");

  // ป้ายผู้ฝาก
  await db.batch(putStackStatements(db, { userId: "w1", item: "herb_potion", qty: 4, stackAfter: 5, max: 300, now, by: { cls: "muay", name: "นักมวย1" } }) as never);
  await db.batch(putStackStatements(db, { userId: "w1", item: "herb_potion", qty: 1, stackAfter: 4, max: 300, now, by: { cls: "gun", name: "มือปืน1" } }) as never);
  const wr = (await storageRows(db, "w1"))![0];
  ok(wr.qty === 5 && wr.by_cls === "gun" && wr.by_name === "มือปืน1", "ฝากซ้ำ: จำนวนรวม + ป้ายผู้ฝากล่าสุด");
  ok(storageView(wr).by === "gun" && storageView(wr).byName === "มือปืน1", "storageView ส่ง by/byName");
  ok(storageView({ id: 1, kind: "stack", item: "x", qty: 1, inst: null }).by === undefined, "แถวเก่าไม่มีป้าย");
  sq.prepare("INSERT INTO item_instances (id, owner_id, item, enhance, slot, created_at) VALUES ('gw', 'w1', 'x', 1, NULL, 1)").run();
  await db.batch(putGearStatements(db, { userId: "w1", instId: "gw", snap: { item: "x", enhance: 1, element: null, roll: null, origin: null }, max: 300, now, by: { cls: "mage", name: "ฤๅษี1" } }) as never);
  ok((await storageRows(db, "w1"))!.find((r) => r.kind === "gear")!.by_cls === "mage", "ฝากอุปกรณ์: ป้ายผู้ฝาก");

  // ขยายช่องด้วยทอง: หักทอง 50 + เพิ่ม 10 ช่อง
  await db.batch(expandGoldStatements(db, { userId: "w1", owner: "w1", step: 10, maxExtra: 100, cost: 50 }) as never);
  ok((await storageMeta(db, "w1")).extra === 10, "ขยายด้วยทอง +10 ช่อง");
  ok(sq.prepare("SELECT gold g FROM characters WHERE user_id='w1'").get()!.g === 70, "หักทอง 50");
  ok(await throws(() => db.batch(expandGoldStatements(db, { userId: "w2", owner: "w2", step: 10, maxExtra: 100, cost: 50 }) as never)), "ทองไม่พอ = ย้อนกลับทั้งชุด");
  ok((await storageMeta(db, "w2")).extra === 0 && sq.prepare("SELECT gold g FROM characters WHERE user_id='w2'").get()!.g === 10, "ทองไม่พอ: ไม่เพิ่มช่อง ไม่หักทอง");
  // เพดานขยาย: maxExtra 10 แล้วขยายอีกไม่ได้ (ไม่หักทอง)
  ok(await throws(() => db.batch(expandGoldStatements(db, { userId: "w1", owner: "w1", step: 10, maxExtra: 10, cost: 50 }) as never)), "ชนเพดานขยาย = ย้อนกลับ");
  ok(sq.prepare("SELECT gold g FROM characters WHERE user_id='w1'").get()!.g === 70 && (await storageMeta(db, "w1")).extra === 10, "ชนเพดาน: ทอง/ช่องไม่เปลี่ยน");

  // ขยายด้วยบัตร
  await db.batch(expandCardStatements(db, { userId: "w1", owner: "w1", step: 10, maxExtra: 100, item: "storage_card", cardsAfter: 1 }) as never);
  ok((await storageMeta(db, "w1")).extra === 20 && sq.prepare("SELECT count c FROM inventory WHERE user_id='w1' AND item='storage_card'").get()!.c === 1, "ขยายด้วยบัตร +10 ช่อง บัตรเหลือ 1");
  ok(await throws(() => db.batch(expandCardStatements(db, { userId: "w1", owner: "w1", step: 10, maxExtra: 20, item: "storage_card", cardsAfter: 0 }) as never)), "บัตร: ชนเพดาน = ย้อนกลับ");
  ok(sq.prepare("SELECT count c FROM inventory WHERE user_id='w1' AND item='storage_card'").get()!.c === 1, "บัตร: ชนเพดานไม่หักบัตร");

  // เบี้ย: ฝาก/ถอน/เพดาน/ไม่พอ · แต่ละคลังแยกกัน
  await db.batch(moneyInStatements(db, { userId: "w1", owner: "w1", amount: 3_000_000, max: 10_000_000, moneyAfter: 2_000_000 }) as never);
  ok((await storageMeta(db, "w1")).bei === 3_000_000 && sq.prepare("SELECT money m FROM characters WHERE user_id='w1'").get()!.m === 2_000_000, "ฝากเบี้ย 3M");
  ok(await throws(() => db.batch(moneyInStatements(db, { userId: "w1", owner: "w1", amount: 7_000_001, max: 10_000_000, moneyAfter: 0 }) as never)), "เกินเพดาน 10M = ย้อนกลับ");
  ok((await storageMeta(db, "w1")).bei === 3_000_000 && sq.prepare("SELECT money m FROM characters WHERE user_id='w1'").get()!.m === 2_000_000, "เกินเพดาน: เบี้ยไม่เปลี่ยน");
  await db.batch(moneyInStatements(db, { userId: "w1", owner: "w1#1", amount: 500, max: 10_000_000, moneyAfter: 1_999_500 }) as never);
  ok((await storageMeta(db, "w1#1")).bei === 500 && (await storageMeta(db, "w1")).bei === 3_000_000, "เบี้ยแต่ละคลังแยกกัน");
  await db.batch(moneyOutStatements(db, { userId: "w1", owner: "w1", amount: 1_000_000, moneyAfter: 2_999_500 }) as never);
  ok((await storageMeta(db, "w1")).bei === 2_000_000 && sq.prepare("SELECT money m FROM characters WHERE user_id='w1'").get()!.m === 2_999_500, "ถอนเบี้ย 1M");
  ok(await throws(() => db.batch(moneyOutStatements(db, { userId: "w1", owner: "w1", amount: 2_000_001, moneyAfter: 0 }) as never)), "ถอนเกินที่มี = ย้อนกลับ");
  ok((await storageMeta(db, "w1")).bei === 2_000_000, "ถอนเกิน: เบี้ยในคลังไม่เปลี่ยน");
  ok(STORAGE_BEI_MAX === 50_000_000 && STORAGE_EXPAND_GOLD === 50 && STORAGE_EXPAND_STEP === 10 && storageCapMax("shared") === 400 && storageCapMax("char") === 200, "ค่าคงที่ตามที่ผู้ใช้กำหนด (เบี้ย 50M · 50 ทอง · +10 · เพดาน 400/200)");
}

// ล็อกติดชิ้นที่ฝาก (ผู้เล่นแจ้ง 2026-11-17: ฝาก/ถอนแล้วรหัสชิ้นใหม่ ล็อกหาย ขายได้) · ไม่ล็อก = ไม่มีช่อง locked ในข้อมูล (ของเดิมเหมือนเดิม)
{
  const { instJson, parseInst } = await import("../server/src/marketStore");
  const a = parseInst(instJson({ item: "sword", enhance: 3, roll: null, locked: true }));
  ok(a?.locked === true && a.enhance === 3, "ฝากตอนล็อก: อ่านกลับยังล็อก", a);
  const b = instJson({ item: "sword", enhance: 0 });
  ok(!b.includes("locked") && parseInst(b)?.locked === undefined, "ไม่ล็อก: ไม่มีช่อง locked", b);
  ok(parseInst(JSON.stringify({ item: "sword", enhance: 0, locked: "yes" }))?.locked === undefined, "locked ต้องเป็น true เท่านั้น");
}

console.log(`storage: ${pass} pass, ${fail} fail`);
process.exit(fail ? 1 : 0);
