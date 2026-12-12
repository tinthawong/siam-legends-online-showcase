// เทสต์ตลาดผู้เล่น: กติการาคา/ค่าธรรมเนียม (ฟังก์ชันล้วน) + ซื้อ-ขาย-ยกเลิก-หมดเวลา-รับจดหมายผ่าน MapRoom จริง (D1 จำลองด้วย node:sqlite + migrations + 0025_market)
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { derive, newStats } from "../shared/game";
import { gearOf } from "../shared/equipment";
import { equipOf, type ItemInst } from "../server/src/gearStore";
import { formulaPrice } from "../shared/itemSources";
// ตลาดตั้งราคาเองได้อิสระ (ผู้ใช้สั่ง 2026-10-22 · MARKET_FREE_PRICE ใน shared/marketConfig.ts): priceBand = { ref, min: 1, max: MARKET_PRICE_MAX }
//   ไม่มีช่วง ref × 0.5–4 / พื้นราคาร้านรับซื้ออีกแล้ว → ข้อที่ตรวจช่วงราคาเดิมเปลี่ยนเป็นตรวจกติกาใหม่ · ยาแดงราคาร้าน 50 (items.ts ผู้ใช้สั่ง 2026-10-18)
import { MARKET_FREE_PRICE, MARKET_GEAR_REF, MARKET_PRICE_MAX, MARKET_MAX_LISTINGS, feeOf, netOf, planMarketSell, priceBand, refPrice, sellable, taxOf, catOf } from "../shared/marketConfig";
import { sellPriceOf } from "../shared/lootSell";
import { ITEMS } from "../shared/items";
import { levelClause, resetUnsellableSweep, returnUnsellable } from "../server/src/marketStore";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };

// ---------- ฟังก์ชันล้วน ----------
ok(feeOf(10000, 199) === 200 && feeOf(10000, 200) === 500 && feeOf(10000, 250) === 500, "ค่าลงขาย Lv200+ 5% (ต่ำกว่า 2%)");
ok(feeOf(120) === 10 && feeOf(10000) === 200 && taxOf(120) === 6 && netOf(120) === 114, "ค่าลงขาย 2% ขั้นต่ำ 10 · ภาษี 5% (ตัวอย่างในดีไซน์: 120 → ค่าลงขาย 10, ภาษี 6, ได้ 114)");
ok(sellable("potion_red") && sellable("crab_claw") && sellable("armor_t5") && !sellable("nope"), "ลงขายได้: ยา/วัตถุดิบ/อุปกรณ์ · ไอเทมที่ไม่มี = ไม่ได้");
ok(catOf("potion_red") === "use" && catOf("crab_claw") === "mat" && catOf("armor_t5") === "armor" && catOf("wpn_gun_pistol_t5") === "weapon", "หมวด: ของใช้/วัตถุดิบ/เกราะ/อาวุธ");
{
  ok(MARKET_FREE_PRICE, "สวิตช์ตั้งราคาอิสระเปิดอยู่ (ผู้ใช้สั่ง 2026-10-22)");
  const b = priceBand("potion_red"); ok(b.ref === ITEMS.potion_red.price && b.ref === 50 && b.min === 1 && b.max === MARKET_PRICE_MAX, "ยาแดง: ราคาแนะนำ = ราคาร้าน 50 · ตั้งได้ 1–เพดานระบบ", b);
  const m = priceBand("crab_claw"); ok(m.ref === Math.max(1, Math.round((sellPriceOf("crab_claw") ?? 0) * 1.5)) && m.min === 1 && m.max === MARKET_PRICE_MAX, "วัตถุดิบ: ราคาแนะนำ = ราคาร้านรับซื้อ × 1.5 · ไม่มีพื้นขั้นต่ำแล้ว (ตั้งได้ 1)", m);
  const t1 = priceBand("armor_t1"), t10 = priceBand("armor_t26");   // เทียร์ใหม่: armor_t1 = T1 · armor_t26 = T10
  ok(t10.ref > t1.ref * 20 && t1.min === 1 && t10.min === 1, "ตั้งราคาอิสระ (2026-10-22): ขั้นต่ำ 1 ทุกชิ้น · ราคาแนะนำ T10 สูงกว่า T1 มาก", [t1, t10]);
  const q0 = priceBand("armor_t5", 0, 0), q3 = priceBand("armor_t5", 3, 10);
  ok(q3.ref > q0.ref && q3.max === MARKET_PRICE_MAX, "คุณภาพ/ตีบวกสูง = ราคาแนะนำสูงขึ้น · เพดานเดียวกัน", [q0, q3]);
  ok(MARKET_GEAR_REF === 0.5 && refPrice("armor_t1") === Math.round(formulaPrice("armor", 10) * 0.5) && refPrice("armor_t1") === 2050, "ราคาอ้างอิงเกราะ T1 (เทียร์ใหม่ Lv10) = ราคาร้านสูตร (4,100 ตามเบี้ยมอนปัจจุบัน) × 0.5", refPrice("armor_t1"));
}
{
  const base = { item: "potion_red", gear: false, qty: 10, price: 200, quality: 0, enhance: 0, have: 50, used: 0, money: 1000 };
  { const h = planMarketSell({ ...base, level: 220 }); ok(h.ok && h.fee === 100, "Lv220 ลงขายรวม 2,000 ค่าลงขาย 5% = 100", h); }
  const a = planMarketSell(base); ok(a.ok && a.total === 2000 && a.fee === 40, "ลงขายยา 10 ขวด × 200 → รวม 2,000 ค่าลงขาย 40", a);
  ok(planMarketSell({ ...base, price: 1 }).ok && planMarketSell({ ...base, price: 5_000_000, money: 10_000_000 }).ok, "ตั้งราคาเองได้: 1 เบี้ย หรือ 5,000,000 เบี้ยก็ลงได้");
  ok((planMarketSell({ ...base, price: MARKET_PRICE_MAX + 1 }) as { code: string }).code === "PRICE_HIGH" && (planMarketSell({ ...base, price: 0 }) as { code: string }).code === "BAD_PRICE", "เกินเพดานระบบ / 0 = ถูกปฏิเสธ");
  ok((planMarketSell({ ...base, qty: 51 }) as { code: string }).code === "NOT_ENOUGH_ITEM" && (planMarketSell({ ...base, qty: 0 }) as { code: string }).code === "BAD_QTY" && (planMarketSell({ ...base, qty: 1.5 }) as { code: string }).code === "BAD_QTY", "จำนวนเกิน/ศูนย์/ทศนิยม");
  ok((planMarketSell({ ...base, used: MARKET_MAX_LISTINGS }) as { code: string }).code === "NO_SLOT", "ช่องลงขายเต็ม 10");
  ok((planMarketSell({ ...base, money: 39 }) as { code: string }).code === "NOT_ENOUGH_MONEY", "เบี้ยไม่พอจ่ายค่าลงขาย");
  ok((planMarketSell({ ...base, item: "nope" }) as { code: string }).code === "NOT_SELLABLE", "ไอเทมขายไม่ได้");
}

{
  // กรองช่วงเลเวล (levelClause): เทียร์ใหม่ ประดับเลเวลไม่เท่าชุดในเทียร์เดียวกัน (T1 ชุด Lv10 · ประดับ Lv15 · T2 ชุด Lv25 · ประดับ Lv30) → รันประโยคจริงกับตาราง sqlite จำลอง
  const ldb = new DatabaseSync(":memory:");
  ldb.exec("CREATE TABLE market_listings (item TEXT, kind TEXT, cat TEXT, tier INTEGER)");
  const rowsL: [string, string, string, number | null][] = [["armor_t1", "one", "armor", 1], ["wpn_muay_knuckle_t1", "one", "weapon", 1], ["amulet_hi", "one", "acc", 1], ["armor_t5", "one", "armor", 2], ["bracelet_hi", "one", "acc", 2], ["takrut", "one", "acc", null], ["potion_red", "stack", "use", null]];
  for (const r of rowsL) ldb.prepare("INSERT INTO market_listings (item, kind, cat, tier) VALUES (?, ?, ?, ?)").run(...r);
  const hits = (lo: number, hi: number) => (ldb.prepare(`SELECT item FROM market_listings WHERE ${levelClause(lo, hi)} ORDER BY item`).all() as { item: string }[]).map((r) => r.item).join();
  ok(hits(15, 15) === "amulet_hi,potion_red", "กรองเลเวล 15: เจอประดับเทียร์ 1 (Lv15) · ไม่เจอชุด/อาวุธเทียร์ 1 (Lv10)", hits(15, 15));
  ok(hits(10, 14) === "armor_t1,potion_red,takrut,wpn_muay_knuckle_t1", "กรองเลเวล 10–14: เจอชุด/อาวุธเทียร์ 1 + ประดับไม่มีเทียร์ Lv10 · ไม่เจอประดับเทียร์ 1 (Lv15)", hits(10, 14));
  ok(hits(25, 25) === "armor_t5,potion_red" && hits(30, 30) === "bracelet_hi,potion_red", "กรองเลเวล 25 = ชุดเทียร์ 2 · เลเวล 30 = ประดับเทียร์ 2", [hits(25, 25), hits(30, 30)]);
  ldb.close();
}

// ---------- ผ่านห้องจริง ----------
type S = { sql: string; params: unknown[]; bind: (...v: unknown[]) => S; all: <T>() => Promise<{ results: T[] }>; first: <T>() => Promise<T | null> };
function makeDb(withMarket: boolean) {
  const db = new DatabaseSync(":memory:");
  for (const f of readdirSync("migrations").filter((x) => x.endsWith(".sql") && (withMarket || !(x.startsWith("0025") || x.startsWith("0026")))).sort()) db.exec(readFileSync(`migrations/${f}`, "utf8"));
  const mk = (sql: string, params: unknown[] = []): S => ({
    sql, params,
    bind: (...v) => mk(sql, v.map((x) => (x === undefined ? null : x))),
    all: async <T,>() => ({ results: db.prepare(sql).all(...(params as never[])) as T[] }),
    first: async <T,>() => ((db.prepare(sql).get(...(params as never[])) as T | undefined) ?? null),
  });
  const d1 = {
    prepare: (sql: string) => mk(sql),
    batch: async (stmts: S[]) => {
      db.exec("BEGIN"); const out: { meta: { changes: number } }[] = [];
      try { for (const s of stmts) { const r = db.prepare(s.sql).run(...(s.params as never[])); out.push({ meta: { changes: Number(r.changes) } }); } db.exec("COMMIT"); }
      catch (e) { db.exec("ROLLBACK"); throw e; }
      return out;
    },
  };
  const q = <T,>(sql: string, ...p: unknown[]) => db.prepare(sql).all(...(p as never[])) as T[];
  return { db, d1, q };
}
const seed = (db: DatabaseSync, uid: string, money: number) => {
  db.prepare("INSERT INTO characters (user_id, name, level, exp, map, x, y, gender, hair, eyes, str, agi, vit, int, dex, luk, stat_points, created_at, updated_at, equip, money, \"class\") VALUES (?, ?, 10, 0, 'ban-pak-ao', 5, 5, 'male', 'black', 'brown', 5, 5, 5, 5, 5, 5, 0, 0, 0, '{}', ?, NULL)").run(uid, "ชื่อ" + uid, money);
};
function addPlayer(room: Record<string, any>, uid: string, id: string, money: number, inv: Record<string, number> = {}) {
  const log: Record<string, any>[] = [];
  const ws = { send: (s: string) => log.push(JSON.parse(s)), deserializeAttachment: () => ({ id }), close: () => {} };
  const items: ItemInst[] = [];
  const st = newStats(), gear = gearOf(equipOf(items), {}), der = derive(10, st, gear);
  const p: Record<string, any> = {
    id, kind: "player", name: "ชื่อ" + uid, userId: uid, x: 5, y: 5, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp, level: 10, dead: false,
    ws, der, st: { ...st }, points: 0, gear, money, quests: { active: {}, done: [] }, inv: new Map(Object.entries(inv)), equip: equipOf(items), items, gearV: 1, gearRemoved: new Set(),
    exp: 0, path: [], target: null, auto: false, skillReady: {}, skill: null, mapId: "ban-pak-ao", cls: null, party: null, dashEndAt: 0,
  };
  room.players.set(id, p);
  const send = async (m: unknown) => { log.length = 0; p.market && (p.market.times = []); await room.webSocketMessage(ws, JSON.stringify(m)); await new Promise((r) => setTimeout(r, 4)); };
  return { p, log, send };
}
function mkRoom(d1: unknown) {
  const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: d1, CHAT_HUB: { idFromName: () => "w", get: () => new Proxy({}, { get: () => () => Promise.resolve() }) } } as never) as unknown as Record<string, any>;
  room.map = getMap("ban-pak-ao");
  return room;
}
let rq = 0; const rid = () => `k${++rq}`;
const last = (log: Record<string, any>[], t: string) => [...log].reverse().find((m) => m.t === t);

{
  const { db, d1, q } = makeDb(true); seed(db, "s", 500); seed(db, "b", 50_000);
  const room = mkRoom(d1);
  const S = addPlayer(room, "s", "ps", 500, { potion_red: 100 }), B = addPlayer(room, "b", "pb", 50_000);
  await S.send({ t: "market_open" });
  ok(last(S.log, "market_state")?.ready === true && last(S.log, "market_state").used === 0, "เปิดตลาด: ready · ใช้ช่อง 0/10", S.log);
  await S.send({ t: "market_sell", reqId: rid(), item: "potion_red", qty: 60, price: 200 });
  ok(last(S.log, "market_ok")?.op === "sell" && S.p.inv.get("potion_red") === 40 && S.p.money === 500 - 240, "ลงขายยา 60 ขวด × 200: ของออกจากย่าม · จ่ายค่าลงขาย 2% (240)", [S.log.map((m) => m.t), S.p.money]);
  ok(q<{ n: number }>("SELECT COUNT(*) AS n FROM market_listings WHERE status = 'active'")[0].n === 1 && q<{ count: number }>("SELECT count FROM inventory WHERE user_id = 's' AND item = 'potion_red'")[0].count === 40, "รายการอยู่ใน D1 · จำนวนในย่ามถูกบันทึก");
  const same = rid();
  await S.send({ t: "market_sell", reqId: same, item: "potion_red", qty: 5, price: 150 }); await S.send({ t: "market_sell", reqId: same, item: "potion_red", qty: 5, price: 150 });
  ok(S.p.inv.get("potion_red") === 35 && q<{ n: number }>("SELECT COUNT(*) AS n FROM market_listings")[0].n === 2, "reqId ซ้ำ = ไม่ลงขายซ้ำ", S.p.inv.get("potion_red"));
  // ราคาอิสระ: ไม่มี PRICE_LOW แล้ว → ตรวจด่านราคาที่ยังเหลือ (เกินเพดานระบบ) ว่าปฏิเสธโดยไม่หักของ
  await S.send({ t: "market_sell", reqId: rid(), item: "potion_red", qty: 5, price: MARKET_PRICE_MAX + 1 });
  ok(last(S.log, "market_error")?.code === "PRICE_HIGH" && S.p.inv.get("potion_red") === 35, "ราคาเกินเพดานระบบ: ปฏิเสธ ไม่หักของ", S.log);
  // ค้นหา
  await B.send({ t: "market_list", reqId: rid(), query: { cat: "use", sort: "price_asc", page: 0 } });
  const pg = last(B.log, "market_page");
  ok(pg?.rows.length === 1 && pg.rows[0].kind === "stack" && pg.rows[0].minPrice === 150 && pg.rows[0].total === 65 && pg.rows[0].sellers === 1, "ค้นหาหมวดของใช้: ยาแดงรวมเป็นแถวเดียว ราคาต่ำสุด 150 รวม 65 ชิ้น", pg?.rows);
  await B.send({ t: "market_list", reqId: rid(), query: { cat: "all", sort: "price_asc", page: 0, item: "potion_red" } });
  const lst = last(B.log, "market_page").rows;
  ok(lst.length === 2 && lst[0].l.price === 150 && lst[1].l.price === 200, "ดูรายการของยาแดง: เรียงราคาต่ำ→สูง", lst);
  await B.send({ t: "market_list", reqId: rid(), query: { cat: "all", q: "ยาแดง", sort: "price_asc", page: 0 } });
  ok(last(B.log, "market_page").rows.length === 1, "ค้นหาชื่อไอเทม");
  // ซื้อบางส่วน
  const id150 = lst[0].l.id, id200 = lst[1].l.id;
  await B.send({ t: "market_buy", reqId: rid(), listing: id200, qty: 10 });
  ok(last(B.log, "market_ok")?.op === "buy" && B.p.inv.get("potion_red") === 10 && B.p.money === 50_000 - 2000, "ซื้อบางส่วน 10 ขวด × 200: ได้ของ · หักเบี้ย 2,000", [B.log.map((m) => m.t), B.p.money]);
  ok(q<{ qty: number; status: string }>("SELECT qty, status FROM market_listings WHERE id = ?", id200)[0].qty === 50 && q<{ money: number }>("SELECT money FROM characters WHERE user_id = 'b'")[0].money === 48_000, "รายการเหลือ 50 · เบี้ยผู้ซื้อใน D1 หักแล้ว");
  const mail = q<{ money: number; kind: string; qty: number }>("SELECT money, kind, qty FROM market_mail WHERE user_id = 's'");
  ok(mail.length === 1 && mail[0].kind === "sale" && mail[0].money === 1900 && mail[0].qty === 10, "ผู้ขายได้จดหมายเงิน 2,000 − ภาษี 5% = 1,900", mail);
  ok(q<{ n: number }>("SELECT COUNT(*) AS n FROM market_sales")[0].n === 1, "บันทึกประวัติการขาย");
  await S.send({ t: "market_buy", reqId: rid(), listing: id200, qty: 1 });
  ok(last(S.log, "market_error")?.code === "OWN_LISTING", "ซื้อของตัวเองไม่ได้");
  await B.send({ t: "market_buy", reqId: rid(), listing: id200, qty: 51 });
  ok(last(B.log, "market_error")?.code === "BAD_QTY", "ซื้อเกินจำนวนที่เหลือ");
  B.p.money = 100; await B.send({ t: "market_buy", reqId: rid(), listing: id200, qty: 5 });
  ok(last(B.log, "market_error")?.code === "NOT_ENOUGH_MONEY" && q<{ qty: number }>("SELECT qty FROM market_listings WHERE id = ?", id200)[0].qty === 50, "เบี้ยไม่พอ: ปฏิเสธ รายการไม่ถูกตัด"); B.p.money = 48_000;
  // ซื้อจนหมด + แข่งกันซื้อ
  await B.send({ t: "market_buy", reqId: rid(), listing: id150, qty: 5 });
  ok(q<{ status: string; qty: number }>("SELECT status, qty FROM market_listings WHERE id = ?", id150)[0].status === "sold", "ซื้อจนหมด: สถานะ sold");
  await B.send({ t: "market_buy", reqId: rid(), listing: id150, qty: 1 });
  ok(last(B.log, "market_error")?.code === "LISTING_GONE", "รายการที่ขายหมดแล้ว: ซื้อไม่ได้");
  // ตัวกันพังย้อนกลับ: ผู้ซื้อ 2 คนแย่งกัน (จำลองด้วยลดจำนวนใน D1 ก่อนส่งคำสั่ง)
  const money0 = B.p.money;
  db.prepare("UPDATE market_listings SET qty = 3 WHERE id = ?").run(id200);
  const fake = { ...(await (async () => ({}))()) };
  await B.send({ t: "market_buy", reqId: rid(), listing: id200, qty: 4 });
  ok(last(B.log, "market_error") && B.p.money === money0, "จำนวนไม่พอตอนซื้อ: ไม่หักเบี้ย", B.log);
  db.prepare("UPDATE market_listings SET qty = 50 WHERE id = ?").run(id200);
  // ยกเลิก + จดหมาย + รับ
  await S.send({ t: "market_mine" });
  ok(last(S.log, "market_mine_r").rows.length === 1, "รายการของฉัน: 1 รายการที่ยังขายอยู่ (อีกรายการขายหมดแล้ว)");
  await S.send({ t: "market_cancel", reqId: rid(), listing: id200 });
  ok(last(S.log, "market_ok")?.op === "cancel" && q<{ status: string }>("SELECT status FROM market_listings WHERE id = ?", id200)[0].status === "cancelled", "ยกเลิกรายการ");
  await S.send({ t: "market_cancel", reqId: rid(), listing: id200 });
  ok(last(S.log, "market_error")?.code === "LISTING_GONE", "ยกเลิกซ้ำไม่ได้");
  await S.send({ t: "market_mailbox" });
  const mb = last(S.log, "market_mailbox_r").rows;
  ok(mb.length === 3 && mb.filter((r: any) => r.kind === "sale").length === 2 && mb.some((r: any) => r.kind === "return" && r.item === "potion_red" && r.qty === 50), "จดหมาย: เงินขาย 2 ฉบับ + ของคืนจากการยกเลิก 50 ขวด", mb);
  const before = S.p.money;
  await S.send({ t: "market_claim", reqId: rid() });
  ok(last(S.log, "market_ok")?.op === "claim" && S.p.money === before + 1900 + 712 && S.p.inv.get("potion_red") === 85, "รับทั้งหมด: เงิน 1,900 + 712 (750 − ภาษี 38) · ยาคืน 50 → 85 ขวด", [S.p.money - before, S.p.inv.get("potion_red")]);
  await S.send({ t: "market_claim", reqId: rid() });
  ok(last(S.log, "market_error")?.code === "NOTHING", "จดหมายรับหมดแล้ว");
  await S.send({ t: "market_history" });
  ok(last(S.log, "market_hist_r").rows.length === 2 && last(S.log, "market_hist_r").rows[0].side === "sell", "ประวัติการค้า");
  void fake;
}
// ---- อุปกรณ์ + หมดเวลา + ช่องเต็ม ----
{
  const { db, d1, q } = makeDb(true); seed(db, "s", 1_000_000); seed(db, "b", 5_000_000);
  const room = mkRoom(d1);
  const S = addPlayer(room, "s", "ps", 1_000_000, { crab_claw: 500 }), B = addPlayer(room, "b", "pb", 5_000_000);
  const inst: ItemInst = { id: "gear0001", item: "armor_t5", enhance: 3, slot: null, origin: "นักล่าคนแรก", roll: { q: 2, m: 1.1, x: [] } as never };
  S.p.items.push(inst);
  db.prepare("INSERT INTO item_instances (id, owner_id, item, enhance, slot, created_at) VALUES ('gear0001', 's', 'armor_t5', 3, NULL, 0)").run();
  const band = priceBand("armor_t5", 2, 3);
  await S.send({ t: "market_sell", reqId: rid(), item: "armor_t5", inst: "gear0001", qty: 1, price: 0 });
  ok(last(S.log, "market_error")?.code === "BAD_PRICE", "อุปกรณ์: ราคา 0 ถูกปฏิเสธ (ตั้งราคาอิสระ ขั้นต่ำ 1)");
  await S.send({ t: "market_sell", reqId: rid(), item: "armor_t5", inst: "gear0001", qty: 1, price: band.min });
  ok(last(S.log, "market_ok")?.op === "sell" && !S.p.items.some((i: ItemInst) => i.id === "gear0001") && q<{ n: number }>("SELECT COUNT(*) AS n FROM item_instances WHERE id = 'gear0001'")[0].n === 0, "ลงขายอุปกรณ์: ชิ้นออกจากย่ามและตาราง item_instances");
  {   // ของที่ยังไม่ได้บันทึกลงฐาน (ได้มาหลังรอบ save ล่าสุด) / ถอดหลัง save (แถวยังเป็นช่องที่สวม) ต้องลงขายได้ (log เซิร์ฟ 2026-10-30: market_guard ล้ม 188 ครั้ง/วัน)
    S.p.items.push({ id: "gearNEW1", item: "armor_t5", enhance: 0, slot: null, origin: null } as never);
    S.p.items.push({ id: "gearOLD1", item: "armor_t5", enhance: 0, slot: null, origin: null } as never);
    db.prepare("INSERT INTO item_instances (id, owner_id, item, enhance, slot, created_at) VALUES ('gearOLD1', 's', 'armor_t5', 0, 'armor', 0)").run();
    for (const id of ["gearNEW1", "gearOLD1"]) {
      await S.send({ t: "market_sell", reqId: rid(), item: "armor_t5", inst: id, qty: 1, price: priceBand("armor_t5", 0, 0).min });
      ok(last(S.log, "market_ok")?.op === "sell" && !S.p.items.some((i: ItemInst) => i.id === id) && q<{ n: number }>(`SELECT COUNT(*) AS n FROM item_instances WHERE id = '${id}'`)[0].n === 0, `ลงขายอุปกรณ์ที่ฐานยังไม่ตรง (${id}) ได้ · ไม่เหลือแถวค้าง`);
      S.log.length = 0;
    }
    db.prepare("UPDATE market_listings SET status = 'cancelled' WHERE inst LIKE '%armor_t5%' AND q = 0").run();   // ไม่ให้ไปปนเทสต์ค้นหาข้างล่าง
  }
  await B.send({ t: "market_list", reqId: rid(), query: { cat: "armor", sort: "price_asc", page: 0 } });
  const row = last(B.log, "market_page").rows[0];
  ok(row.kind === "one" && row.l.enhance === 3 && row.l.q === 2 && row.l.price === band.min, "ผลค้นหาเกราะ: เห็น +3 · คุณภาพ 2 · ราคา", row);
  await B.send({ t: "market_list", reqId: rid(), query: { cat: "armor", sort: "price_asc", page: 0, rar: [0, 1] } });
  ok(last(B.log, "market_page").rows.length === 0, "กรองความหายาก (ปกติ/ดี): ไม่เจอเกราะคุณภาพดีเยี่ยม");
  await B.send({ t: "market_list", reqId: rid(), query: { cat: "armor", sort: "price_asc", page: 0, rar: [2], tier: 2 } });
  ok(last(B.log, "market_page").rows.length === 1, "กรองคุณภาพดีเยี่ยม + T2 (armor_t5 = เทียร์ใหม่ T2): เจอ");
  for (const sort of ["level_desc", "level_asc"]) {   // เรียงตามระดับ: คำสั่งค้นต้องทำงานได้ (รวมถึงตอนรวมกองของกับอุปกรณ์) และเจอชิ้นเดิม
    await B.send({ t: "market_list", reqId: rid(), query: { cat: "all", sort, page: 0 } });
    const pg = last(B.log, "market_page");
    ok(Array.isArray(pg?.rows) && pg.rows.some((r: { kind: string; l?: { enhance?: number } }) => r.kind === "one" && r.l?.enhance === 3), `เรียงตามระดับ (${sort}): ค้นสำเร็จและเจอเกราะ +3`, pg?.rows?.length);
  }
  await B.send({ t: "market_buy", reqId: rid(), listing: row.l.id, qty: 1 });
  const got = B.p.items.find((i: ItemInst) => i.item === "armor_t5");
  ok(!!got && got.id !== "gear0001" && got.enhance === 3 && got.roll?.q === 2 && q<{ n: number }>("SELECT COUNT(*) AS n FROM item_instances WHERE owner_id = 'b' AND enhance = 3")[0].n === 1, "ซื้ออุปกรณ์: ได้ชิ้นใหม่ (รหัสใหม่) คง +3 และคุณภาพ", got);
  ok(got?.origin === "นักล่าคนแรก" && B.p.originNew?.get(got.id) === "นักล่าคนแรก", "ซื้อผ่านตลาด: ชื่อเจ้าของแรกติดชิ้นไปด้วย (ไม่ใช่ชื่อผู้ขาย)", got);
  await room.save([B.p], { full: true });
  ok(q<{ name: string }>("SELECT name FROM item_origin WHERE id = ?", got.id)[0]?.name === "นักล่าคนแรก" && !B.p.originNew.size, "บันทึกชื่อเจ้าของแรกลง item_origin");
  room.give(B.p, "armor_t1", 1);
  const fresh = B.p.items.find((i: ItemInst) => i.item === "armor_t1");
  ok(fresh?.origin === B.p.name && B.p.originNew.get(fresh.id) === B.p.name, "ของที่ได้ใหม่ (give): ตั้งเจ้าของแรก = ผู้ได้", fresh);
  const inv0 = room.invOf(B.p).find((x: any) => x.item === "armor_t5");
  ok(inv0?.inst?.[0]?.origin === "นักล่าคนแรก", "กระเป๋าส่งชื่อเจ้าของแรกให้ client", inv0);
  // ช่องเต็ม 10
  for (let i = 0; i < MARKET_MAX_LISTINGS; i++) await S.send({ t: "market_sell", reqId: rid(), item: "crab_claw", qty: 1, price: priceBand("crab_claw").min });
  await S.send({ t: "market_sell", reqId: rid(), item: "crab_claw", qty: 1, price: priceBand("crab_claw").min });
  ok(last(S.log, "market_error")?.code === "NO_SLOT", "ช่องลงขายเต็ม 10: รายการที่ 11 ถูกปฏิเสธ", S.log);
  // หมดเวลา → จดหมายคืนของ
  db.prepare("UPDATE market_listings SET expires_at = 1 WHERE seller_id = 's' AND status = 'active'").run();
  await S.send({ t: "market_mailbox" });
  const mb = last(S.log, "market_mailbox_r").rows;
  ok(mb.filter((r: any) => r.kind === "return").length >= 10 && q<{ n: number }>("SELECT COUNT(*) AS n FROM market_listings WHERE status = 'active'")[0].n === 0, "หมดเวลา: ทุกรายการปิด + ส่งของคืนจดหมาย", mb.length);
  await S.send({ t: "market_open" });
  ok(last(S.log, "market_state").used === 0 && last(S.log, "market_state").mail === mb.length, "ช่องลงขายว่างหลังหมดเวลา · จำนวนจดหมายตรง");
}
// ---- ของที่ขายไม่ได้แล้ว (ของถาวรร้านทองผูกตัวละคร 2026-11-05): ซ่อนจากตลาด + คืนผู้ขายครั้งเดียว ----
{
  const { db, d1, q } = makeDb(true); seed(db, "s", 1000); seed(db, "b", 1_000_000);
  const room = mkRoom(d1);
  const S = addPlayer(room, "s", "ps", 1000, { costume_monk_item: 1 }), B = addPlayer(room, "b", "pb", 1_000_000);
  const UB = "costume_monk_item", NP = "np_makara_item", far = Date.now() + 86_400_000;
  ok(!sellable(UB) && !sellable(NP) && ITEMS[UB].charBound === true, "ชุดพระ/กรอบชื่อ = ขายในตลาดไม่ได้ (charBound)");
  const put = (uid: string, item: string, qty: number, price: number, cat: string) => Number(db.prepare("INSERT INTO market_listings (seller_id, seller, kind, item, cat, qty, qty0, price, inst, q, tier, cls, el, created_at, expires_at, status) VALUES (?, ?, 'stack', ?, ?, ?, ?, ?, NULL, 0, 0, NULL, NULL, 0, ?, 'active')").run(uid, "ชื่อ" + uid, item, cat, qty, qty, price, far).lastInsertRowid);
  const l1 = put("s", UB, 3, 500, "use"), l2 = put("s", NP, 1, 900, "use"), lp = put("s", "potion_red", 5, 60, "use");
  await S.send({ t: "market_sell", reqId: rid(), item: UB, qty: 1, price: 100 });
  ok(last(S.log, "market_error")?.code === "NOT_SELLABLE" && S.p.inv.get(UB) === 1, "ลงขายชุดพระใหม่ไม่ได้ (NOT_SELLABLE) ไม่เสียของ", S.log);
  await B.send({ t: "market_list", reqId: rid(), query: { cat: "all", sort: "price_asc", page: 0 } });
  let pg = last(B.log, "market_page");
  ok(pg?.total === 1 && pg.rows.length === 1 && pg.rows[0].item === "potion_red", "เรียกดูทั้งหมด: เห็นแค่ยาแดง · ไม่นับชุดพระ/กรอบชื่อ", pg);
  await B.send({ t: "market_list", reqId: rid(), query: { cat: "use", sort: "price_asc", page: 0 } });
  ok(last(B.log, "market_page")?.total === 1, "หมวดของใช้: ไม่นับของที่ขายไม่ได้");
  await B.send({ t: "market_list", reqId: rid(), query: { cat: "all", q: ITEMS[UB].name, sort: "price_asc", page: 0 } });
  ok(last(B.log, "market_page")?.total === 0 && last(B.log, "market_page").rows.length === 0, "ค้นชื่อชุดพระ: ไม่เจอ", last(B.log, "market_page"));
  await B.send({ t: "market_list", reqId: rid(), query: { cat: "all", sort: "price_asc", page: 0, item: UB } });
  ok(last(B.log, "market_page")?.total === 0, "เปิดดูรายการของชุดพระ: 0 รายการ");
  await B.send({ t: "market_quote", item: UB });
  ok(last(B.log, "market_quote_r")?.listed === 0, "ราคาตลาดชุดพระ: ไม่นับรายการค้าง");
  await B.send({ t: "market_buy", reqId: rid(), listing: l1, qty: 1 });
  ok(last(B.log, "market_error")?.code === "LISTING_GONE" && B.p.money === 1_000_000 && !B.p.inv.get(UB), "ซื้อรายการค้างชุดพระไม่ได้ ไม่หักเบี้ย");
  // คืนพร้อมกัน 2 ทาง (จำลองหลายโปรเซส): คืนได้ครั้งเดียวต่อรายการ
  const logs: string[] = [];
  const [a, b] = await Promise.all([returnUnsellable(d1 as never, 1000, (x) => logs.push(x)), returnUnsellable(d1 as never, 1000, (x) => logs.push(x))]);
  const mails = q<{ item: string; qty: number; kind: string }>("SELECT item, qty, kind FROM market_mail WHERE user_id = 's' ORDER BY id");
  ok(a + b === 2 && mails.length === 2 && mails.every((m) => m.kind === "return") && mails.some((m) => m.item === UB && m.qty === 3) && mails.some((m) => m.item === NP && m.qty === 1), "คืนพร้อมกัน 2 ทาง: ได้จดหมายคืนของ 2 ฉบับ (ไม่ซ้ำ)", [a, b, mails]);
  ok(logs.length === 2 && logs.every((x) => x.startsWith("[market] คืนของขายไม่ได้")), "log ทุกรายการที่คืน", logs);
  const st = (id: number) => q<{ status: string }>("SELECT status FROM market_listings WHERE id = ?", id)[0].status;
  ok(st(l1) === "cancelled" && st(l2) === "cancelled" && st(lp) === "active", "รายการชุดพระ/กรอบชื่อปิด · ยาแดงยังขายอยู่");
  ok(await returnUnsellable(d1 as never, 1000, () => {}) === 0 && q<{ n: number }>("SELECT COUNT(*) AS n FROM market_mail")[0].n === 2, "เรียกซ้ำ: ไม่คืนซ้ำ");
  // ทางอัตโนมัติ: เปิดตลาด (expireDue) สแกนเอง
  const l3 = put("b", UB, 1, 700, "use"); resetUnsellableSweep();
  await B.send({ t: "market_open" });
  ok(st(l3) === "cancelled" && q<{ n: number }>("SELECT COUNT(*) AS n FROM market_mail WHERE user_id = 'b' AND kind = 'return' AND item = ?", UB)[0].n === 1 && last(B.log, "market_state")?.mail === 1, "เปิดตลาด: คืนรายการค้างของผู้ขายอัตโนมัติ (จดหมายคืนของ)", B.log);
  await S.send({ t: "market_claim", reqId: rid() });
  ok(last(S.log, "market_ok")?.op === "claim" && S.p.inv.get(UB) === 4 && S.p.inv.get(NP) === 1, "ผู้ขายรับของคืนเข้ากระเป๋า (ชุดพระ 1+3 · กรอบชื่อ 1)", [S.log.map((m) => m.t), S.p.inv.get(UB), S.p.inv.get(NP)]);
}
// ---- ยังไม่รัน migration ----
{
  const { db, d1 } = makeDb(false); seed(db, "x", 1000);
  const room = mkRoom(d1); const X = addPlayer(room, "x", "px", 1000, { potion_red: 5 });
  await X.send({ t: "market_open" });
  ok(last(X.log, "market_state")?.ready === false, "ยังไม่รัน migration: market_state ready = false");
  await X.send({ t: "market_sell", reqId: rid(), item: "potion_red", qty: 1, price: 200 });
  ok(last(X.log, "market_error")?.code === "NOT_READY" && X.p.inv.get("potion_red") === 5 && X.p.money === 1000, "ลงขายไม่ได้ (NOT_READY) ไม่เสียของ/เบี้ย");
}
ok(ITEMS.potion_red.price === 50, "ตรวจฐาน: ยาแดง 50 (ผู้ใช้สั่ง 2026-10-18 แก้เงินเฟ้อ · เดิม 200)");
{ const { taxOf: t } = await import("../shared/marketConfig");   // ภาษีขั้นบันได (2026-11-01)
  ok(t(1_000_000) === 50_000 && t(10_000_000) === 500_000 && t(30_000_000) === 500_000 + 2_000_000, "ภาษี 5% · ส่วนที่เกิน 10 ล้านคิด 10%", [t(1_000_000), t(10_000_000), t(30_000_000)]); }
{ const { CARDS } = await import("../shared/cardConfig");   // การ์ดมอนอยู่หมวดการ์ด ไม่ใช่ของใช้ (ผู้ใช้แจ้ง 2026-11-01)
  ok(CARDS.length > 0 && CARDS.every((c) => catOf(c.id) === "card"), "การ์ดมอนทุกใบอยู่หมวดการ์ดในตลาด", catOf(CARDS[0]?.id ?? "")); }
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);   // เดิมไม่ส่งรหัสออก → wrapper รายงานผ่านเสมอแม้มีข้อไม่ผ่าน
