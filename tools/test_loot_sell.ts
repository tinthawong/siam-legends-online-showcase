// เทสต์ "ขายของมอนแทนดรอปเบี้ย" (LOOT_SELL_ENABLED): ราคา/รายได้เทียบก่อน-หลัง (ฟังก์ชันล้วน) + MapRoom จริง + SQLite จริงในหน่วยความจำ (migration จริงทั้งชุด) · ไม่ใช้ wrangler/D1 ของเกม
// รัน 2 รอบ: node tools/run_test_loot_sell.mjs  (ปิด = ค่าจริงในไฟล์ false · เปิด = --loot-flag=on แพตช์เฉพาะ bundle)
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { derive, newStats, MOBS } from "../shared/game";
import { NPCS } from "../shared/quests";
import { ITEMS, DROP_OF_MOB } from "../shared/items";
import { gearOf } from "../shared/equipment";
import MONS from "../shared/data/monsters.json";
import DROPS from "../shared/data/drops.json";
import { LOOT_DROP_CHANCE, LOOT_SELL_ENABLED, MONSTER_MONEY_ENABLED, mobMoneyRange } from "../shared/lootSellConfig";
import { highLvMoneyMult } from "../shared/lootSellConfig";
import { CATALOG } from "../shared/itemSources";
import { NPC_SELL_MULT, avgMoneyOf as avgRaw, gearSellPrice, isBuyerNpc, planSell, sellPriceFor, sellPriceOf } from "../shared/lootSell";
const avgMoneyOf = (id: string) => avgRaw(id) * NPC_SELL_MULT;   // ราคารับซื้อคูณ NPC_SELL_MULT (ลดครึ่ง 2026-10-21)
import { SHOP_ERROR_TH } from "../shared/classErrors";
import { equipOf, type D1Like, type ItemInst } from "../server/src/gearStore";

let pass = 0, fail = 0;
/** พาผู้เล่นไปยืนที่ NPC (สลับห้องเป็นแมพของ NPC นั้น · NPC อยู่หลายแมพ 2026-10-20) */
const goNpc = (r: { room: Record<string, any>; p: Record<string, any> }, id: string) => { const n = NPCS[id]; r.room.map = getMap(n.map); r.p.mapId = n.map; r.p.x = n.x; r.p.y = n.y; };

const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
const J = JSON.stringify;
const ON = LOOT_SELL_ENABLED;
console.log(`ขายของมอน: ${ON ? "เปิด" : "ปิด"} (LOOT_SELL_ENABLED=${LOOT_SELL_ENABLED} · โอกาสดรอป ${LOOT_DROP_CHANCE})`);

// =============== ฟังก์ชันล้วน (ทุกรอบ) ===============
type Mon = { id: string; name: string; level: number; boss: boolean; moneyMin: number; moneyMax: number };
const MON = MONS as unknown as Mon[];
group("ราคาขาย · ครบทุกมอน และรายได้ต่อการฆ่า 1 ตัวเท่าเดิม");
{
  const drops = DROPS as { mob: string; item: string; name: string }[];
  // มอน 90 ตัว (สวนซากุระ mob079–084 เพิ่ม 2026-10-30 · ป่าไผ่สิงห์หิน mob085–090 เพิ่ม 2026-11-04 · เดิม 78)
  ok(drops.length === 138 && MON.length === 138, "มอน 138 ตัว มีวัตถุดิบประจำตัวครบ 138 ชิ้น", [drops.length, MON.length]);
  ok(drops.every((d) => ITEMS[d.item]?.kind === "material" && sellPriceOf(d.item) !== undefined && sellPriceOf(d.item)! >= 1), "วัตถุดิบทุกชิ้นเป็น material และมีราคาขาย ≥ 1");
  ok(new Set(drops.map((d) => d.item)).size === drops.length && new Set(drops.map((d) => d.mob)).size === MON.length, "วัตถุดิบ 1 ชิ้นต่อ 1 มอน ไม่ซ้ำกัน (ราคาไม่ปนกัน)");
  ok(MON.every((m) => DROP_OF_MOB[m.id] && sellPriceOf(DROP_OF_MOB[m.id]) === sellPriceFor(m.id)), "ราคาขายของแต่ละชิ้น = sellPriceFor(มอนที่ดรอป)");
  const adj = (m: { id: string; level: number }) => avgMoneyOf(m.id) * highLvMoneyMult(m.level);   // Lv.150+ ราคาลดตาม highLvMoneyMult (2026-11-01)
  let maxErr = 0, worst = "";
  for (const m of MON) {
    const exp = adj(m), got = sellPriceFor(m.id, 1);
    const e = Math.abs(got - exp) / exp; if (e > maxErr) { maxErr = e; worst = m.name; }
  }
  ok(maxErr <= 0.25, `โอกาสดรอป 1: ราคาขายเทียบเบี้ยเฉลี่ยเดิมคลาดเคลื่อนไม่เกิน 25% (ปัดเศษมอนเลเวล 1 ที่เบี้ย 2 → 2 เป๊ะ · สูงสุด ${(maxErr * 100).toFixed(1)}% ที่ ${worst})`);
  const big = MON.filter((m) => adj(m) >= 100);
  ok(big.every((m) => Math.abs(sellPriceFor(m.id, 1) - adj(m)) <= 0.5), "มอนที่เบี้ยเฉลี่ย ≥ 100: ราคาขายคลาดไม่เกิน 0.5 เบี้ย");
  for (const c of [0.5, 0.25, 0.1]) ok(MON.filter((m) => adj(m) >= 20).every((m) => Math.abs(c * sellPriceFor(m.id, c) - adj(m)) / adj(m) <= 0.05), `ลดโอกาสดรอปเหลือ ${c}: ราคาเพิ่มชดเชย รายได้ต่อการฆ่าคลาดไม่เกิน 5% (มอนเบี้ย ≥ 20)`);
  console.log("   รายได้เบี้ยต่อการฆ่า 1 ตัว (ก่อน = สุ่มตรง ๆ เฉลี่ย · หลัง = โอกาสดรอป × ราคาขาย)  [ที่โอกาสดรอป 1 / 0.5 / 0.25]");
  for (const lv of [1, 10, 20, 30]) {
    const m = MON.filter((x) => !x.boss).reduce((a, b) => (Math.abs(b.level - lv) < Math.abs(a.level - lv) ? b : a));
    console.log(`   L${String(lv).padStart(2)} ${m.name}(${m.level}): ก่อน ${avgMoneyOf(m.id).toFixed(1)} → ราคา ${sellPriceFor(m.id, 1)} / ${sellPriceFor(m.id, 0.5)} / ${sellPriceFor(m.id, 0.25)} · หลัง ${(1 * sellPriceFor(m.id, 1)).toFixed(1)} / ${(0.5 * sellPriceFor(m.id, 0.5)).toFixed(1)} / ${(0.25 * sellPriceFor(m.id, 0.25)).toFixed(1)}`);
  }
  const bs = MON.filter((m) => m.boss).slice(0, 3);
  for (const m of bs) console.log(`   บอส ${m.name}(${m.level}): ก่อน ${avgMoneyOf(m.id).toFixed(0)} → ราคา ${sellPriceFor(m.id, 1)} (ดรอป 1 ชิ้น)`);
}
group("ราคาขาย · ของที่ไม่ใช่วัตถุดิบมอนไม่มีราคา");
{
  ok(["potion_red", "potion_sky", "armor_t2", "mat_enh_a", "nope", "__proto__", "constructor", "toString", ""].every((i) => sellPriceOf(i) === undefined), "ยา / อุปกรณ์ / วัสดุตีบวก / ไม่รู้จัก / ชื่อพิเศษของ Object = ขายไม่ได้");
  ok(!isBuyerNpc("npc_weapon") && isBuyerNpc("npc_potion") && !isBuyerNpc("npc_smith") && !isBuyerNpc("") && !isBuyerNpc("__proto__"), "NPC รับซื้อ = แม่ค้ายาเท่านั้น (พ่อค้าอาวุธ/ช่างตีบวกไม่รับ)");
}
group("planSell · กติกาล้วน");
{
  const item = DROP_OF_MOB["mob001"], price = sellPriceOf(item)!;
  const mk = (o: Partial<{ npc: unknown; item: unknown; count: unknown; have: number; near: boolean }> = {}) =>
    planSell({ npc: "npc_potion", item, count: 2, ...o, have: () => o.have ?? 5, nearNpc: () => o.near ?? true });
  const good = mk();
  ok(good.ok && good.gain === 2 * price && good.count === 2, "ขาย 2 จาก 5 ใกล้ร้าน = ผ่าน ได้ 2 × ราคา", good);
  ok(mk({ have: 2 }).ok, "ขายพอดีที่มี (2 จาก 2) ผ่าน");
  const code = (o: Parameters<typeof mk>[0]) => { const r = mk(o); return r.ok ? "OK" : r.code; };
  ok(code({ have: 1 }) === "NOT_ENOUGH_ITEM", "ของไม่พอ (มี 1 ขาย 2) → NOT_ENOUGH_ITEM");
  ok(code({ have: 0 }) === "NOT_ENOUGH_ITEM", "ไม่มีเลย → NOT_ENOUGH_ITEM");
  ok(code({ near: false }) === "TOO_FAR", "ไกลร้าน → TOO_FAR");
  ok(code({ item: "potion_red" }) === "NOT_SELLABLE" && code({ item: "armor_t2" }) === "NOT_SELLABLE", "ยา/อุปกรณ์ → NOT_SELLABLE");
  ok(code({ npc: "npc_smith" }) === "BAD_REQUEST" && code({ npc: 5 }) === "BAD_REQUEST" && code({ item: 5 }) === "BAD_REQUEST", "NPC ไม่ใช่ร้าน / ชนิดข้อมูลผิด → BAD_REQUEST");
  for (const c of [0, -1, 1.5, NaN, Infinity, -Infinity, "2", null, undefined, true, {}, [], 2 ** 53]) {
    const r = mk({ count: c });
    ok(!r.ok && (r.code === "BAD_REQUEST" || r.code === "NOT_ENOUGH_ITEM"), `จำนวน ${typeof c === "object" ? J(c) : String(c)} ถูกปฏิเสธ`, r);
  }
  ok(Object.keys(SHOP_ERROR_TH).includes("NOT_SELLABLE") && Object.keys(SHOP_ERROR_TH).includes("NOT_ENOUGH_ITEM"), "มีข้อความไทยของรหัสผิดพลาดใหม่");
}

// =============== ฝั่ง server (MapRoom จริง + SQLite จริง) ===============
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
const seedChar = (db: DatabaseSync, uid: string, level: number, money: number) => {
  db.prepare("INSERT INTO characters (user_id, name, level, exp, map, x, y, gender, hair, eyes, str, agi, vit, int, dex, luk, stat_points, created_at, updated_at, equip, money, \"class\") VALUES (?, ?, ?, 0, 'ban-pak-ao', 5, 5, 'male', 'black', 'brown', 5, 5, 5, 5, 5, 5, 0, 0, 0, '{}', ?, NULL)").run(uid, "ชื่อ" + uid, level, money);
};
const origErr = console.error; let saveFailed = 0, sellFailed = 0;
console.error = (...a: unknown[]) => { const t = String(a[0]); if (t.includes("shop sell save failed")) sellFailed++; else if (t.includes("save failed")) saveFailed++; else origErr(...a); };

function makeRoom(d1: D1Like, uid: string, level: number, o: { at?: string; mobs?: boolean; money?: number; inv?: Record<string, number> } = {}) {
  const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: d1, CHAT_HUB: { idFromName: () => "w", get: () => new Proxy({}, { get: () => () => Promise.resolve() }) } } as never) as unknown as Record<string, any>;
  const at = o.mobs ? null : o.at ?? "npc_potion";   // ปกติยืนที่แม่ค้ายา (แมพของแม่ค้า) · mobs = ตีมอนที่บ้านปากอ่าว (แม่ค้าย้ายไปนครสุวรรณ 2026-10-20)
  room.map = getMap(at ? NPCS[at].map : "ban-pak-ao");
  const log: Record<string, any>[] = [];
  const id = "p1";
  const ws = { send: (s: string) => log.push({ ...JSON.parse(s), _to: id }), deserializeAttachment: () => ({ id }), close: () => {} };
  const items: ItemInst[] = [];
  const st = newStats(), gear = gearOf(equipOf(items), {}), der = derive(level, st, gear), pos = at ? NPCS[at] : room.map.spawn;
  const p: Record<string, any> = {
    id, kind: "player", name: "เทสต์", userId: uid, x: pos.x, y: pos.y, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp, level, dead: false,
    ws, der, st: { ...st }, points: 0, gear, money: o.money ?? 0, quests: { active: {}, done: [] }, inv: new Map(Object.entries(o.inv ?? {})), equip: equipOf(items), items, gearV: 1, gearRemoved: new Set(),
    exp: 0, path: [], target: null, auto: false, skillReady: {}, skill: null, mapId: room.map.id, cls: null, party: null,
  };
  room.players.set(id, p);
  const errors: unknown[] = [];
  let resetRate = true;
  const send = async (m: unknown) => { log.length = 0; if (resetRate) p.shopTimes = []; try { await room.webSocketMessage(ws, J(m)); for (let i = 0; i < 500 && p.shopBusy; i++) await new Promise((r) => setTimeout(r, 1)); } catch (e) { errors.push(e); } };
  return { room, p, log, send, errors, keepRate: () => { resetRate = false; }, save: () => room.save([p]) as Promise<void>, types: () => log.map((m) => m.t) };
}
const moneyDb = (q: ReturnType<typeof makeDb>["q"], uid: string) => q<{ money: number }>("SELECT money FROM characters WHERE user_id = ?", uid)[0].money;
const stackDb = (q: ReturnType<typeof makeDb>["q"], uid: string, item: string) => q<{ count: number }>("SELECT count FROM inventory WHERE user_id = ? AND item = ?", uid, item)[0]?.count;
let rq = 0; const rid = () => `l${++rq}`;
const CLAW = DROP_OF_MOB["mob001"], CLAW_PRICE = sellPriceOf(CLAW)!;
const sell = (item: string, count: unknown, o: { npc?: string; reqId?: string | null } = {}) => ({ t: "shop_sell", npc: o.npc ?? "npc_potion", item, count, ...(o.reqId === null ? {} : { reqId: o.reqId ?? rid() }) });
const crab = (room: Record<string, any>) => [...room.mobs.values()].find((m: any) => m.type === "mud_crab") as Record<string, any>;

if (!ON) {
  group("สวิตช์ปิด · พฤติกรรมเดิม 100% (มอนให้เบี้ยตรง ๆ · ไม่รับขาย · หน้าร้านไม่มีช่องขาย)");
  const { db, d1, q, state } = makeDb(); seedChar(db, "u1", 5, 100);
  const r = makeRoom(d1, "u1", 5, { mobs: true, money: 100, inv: { [CLAW]: 3 } });
  r.room.spawnMobs();
  const m = crab(r.room); const def = MOBS[m.type];
  ok(!!m && def.money![0] === def.money![1], "ปูนา: เบี้ยคงที่ในข้อมูล (ไว้ตรวจแบบเป๊ะ)", def.money);
  // ดรอปมอนปกติในแมพหาร MOB_COUNT_MUL ของแมพ (fieldDropMul · ผู้ใช้สั่ง 2026-10-28) → โอกาสจริง < 1 · ตรึงตัวสุ่มให้ติดแน่นอนในการฆ่าครั้งนี้
  { const sv = Math.random; Math.random = () => 0.01; try { r.log.length = 0; r.room.killMob(m, r.p, Date.now()); } finally { Math.random = sv; } }
  // MONSTER_MONEY_ENABLED เปิด = เบี้ยตรง ๆ เหมือนเดิม · ปิด (ค่าตอนนี้ ผู้ใช้สั่ง จะทำระบบขายของจากมอนภายหลัง) = ฆ่ามอนไม่ได้เบี้ย แต่ยังส่งข้อความ exp (money = 0)
  const wantMoney = MONSTER_MONEY_ENABLED ? mobMoneyRange(def.money![0], def.money![1])[0] : 0;   // เบี้ยมอนคูณ MONSTER_MONEY_MULT (ลดครึ่ง 2026-10-21 · mobMoneyRange)
  ok(r.p.money === 100 + wantMoney, MONSTER_MONEY_ENABLED ? "ปิดสวิตช์ขายของ: ฆ่ามอน → ได้เบี้ยตรง ๆ เหมือนเดิม" : "ปิดเบี้ยจากมอน: ฆ่ามอน → ไม่ได้เบี้ย (เบี้ยคงเดิม)", r.p.money);
  ok(r.log.some((x) => x.t === "exp" && x.money === wantMoney), "ข้อความ exp มีเบี้ยตามสวิตช์ (ปิด = 0)");
  ok(r.log.some((x) => x.t === "drop" && x.g.item === CLAW), "ยังดรอปวัตถุดิบประจำมอน (ก้ามปูนา) เหมือนเดิม");
  ok(def.drop?.chance === 1, "โอกาสดรอปวัตถุดิบ = 1 เหมือนเดิม");
  r.p.money = 100;
  await r.send(sell(CLAW, 1));
  ok(r.log[0]?.t === "shop_error" && r.log[0].code === "DISABLED" && r.p.money === 100 && r.p.inv.get(CLAW) === 3 && state.batches === 0, "shop_sell ปิดอยู่ → DISABLED ไม่เปลี่ยนเบี้ย/ของ ไม่แตะ D1", r.log[0]);
  r.log.length = 0; r.room.openDialog(r.p, "npc_weapon");
  ok(r.log.every((x) => !("sell" in x)), "หน้าร้านพ่อค้าอาวุธ: ไม่มีช่อง sell");
  r.log.length = 0; r.room.openDialog(r.p, "npc_potion");
  // ร้านแม่ค้ายามียาหลายขนาด (shop.json) + อาหารสัตว์เลี้ยง pf_* (PET_FOODS) เพิ่มทีหลัง — เดิมยา 4 รายการ
  const potionShopOk = (o: Record<string, any> | undefined) => !!o && ["potion_red", "potion_sky"].every((id) => o.items.some((x: { item: string }) => x.item === id)) && o.items.every((x: { item: string }) => ITEMS[x.item]?.kind === "use" || x.item.startsWith("pf_"));
  ok(r.log[0]?.t === "shop_open" && potionShopOk(r.log[0]) && !("sell" in r.log[0]), "แม่ค้ายา (ปิดขายของมอน): เปิดร้านขายยาแดง/ยาฟ้า (+ยา/อาหารสัตว์อื่น) ไม่มีช่องรับซื้อ", J(r.log));
  goNpc(r, "npc_potion");   // ซื้อยาต้องอยู่ใกล้แม่ค้า (กติกา ITEM_SOURCES เดิม)
  r.p.money = 400;
  await r.send({ t: "buy", item: "potion_red", count: 2 });
  ok(r.p.money === 400 - 2 * ITEMS.potion_red.price! && r.p.inv.get("potion_red") === 2, "buy ยาทำงาน (2 × ราคายาแดง · 50 เบี้ย ผู้ใช้สั่ง 2026-10-18 เดิม 200)", [r.p.money, r.p.inv.get("potion_red"), r.log]);
  ok(moneyDb(q, "u1") === 100 && r.errors.length === 0, "D1 ไม่ถูกแตะ ไม่มี exception");
}

if (ON) {
  group("เปิดสวิตช์ · ฆ่ามอน: ไม่ให้เบี้ยตรง ๆ แต่ดรอปวัตถุดิบ");
  {
    const { db, d1 } = makeDb(); seedChar(db, "u1", 5, 100);
    const r = makeRoom(d1, "u1", 5, { mobs: true, money: 100 });
    r.room.spawnMobs();
    const m = crab(r.room); const def = MOBS[m.type];
    // โอกาสดรอปวัตถุดิบ = LOOT_DROP_CHANCE (0.5 · 2026-10-16) → ตรึงตัวสุ่มให้ติดแน่นอนในการฆ่าครั้งนี้ (เดิมโอกาส 1 จึงไม่ต้องตรึง)
    { const sv = Math.random; Math.random = () => 0.01; try { r.log.length = 0; r.room.killMob(m, r.p, Date.now()); } finally { Math.random = sv; } }
    const g = r.log.find((x) => x.t === "exp")?.money ?? 0;   // ผู้ใช้สั่ง 2026-10-21: มอนดรอปเบี้ยตามตาราง monsters.json คู่กับขายของดรอป
    ok(g > 0 && r.p.money === 100 + g, "ฆ่ามอน → ได้เบี้ยตามตาราง (เข้ากระเป๋าทันที)", [r.p.money, g]);
    ok(r.log.some((x) => x.t === "exp" && x.money === g), "ข้อความ exp บอกเบี้ยที่ได้");
    ok(r.log.some((x) => x.t === "drop" && x.g.item === CLAW), "ดรอปก้ามปูนาที่พื้นให้ผู้ฆ่า");
    ok(def.drop?.chance === LOOT_DROP_CHANCE, "โอกาสดรอปวัตถุดิบ = LOOT_DROP_CHANCE", def.drop);
    // ดรอปจริงกี่ครั้งใน 200 ตัว (โอกาส 1 = ทุกตัว)
    let drops = 0;
    for (let i = 0; i < 200; i++) { m.alive = true; r.log.length = 0; r.room.killMob(m, r.p, Date.now()); if (r.log.some((x) => x.t === "drop" && x.g.item === CLAW)) drops++; r.p.money = 100; }
    ok(drops === Math.round(drops) && (LOOT_DROP_CHANCE === 1 ? drops === 200 : drops > 0), `ฆ่า 200 ตัว ดรอปวัตถุดิบ ${drops} ครั้ง (โอกาส ${LOOT_DROP_CHANCE})`);
  }
  group("เปิดสวิตช์ · หน้าร้าน: มีช่องขาย");
  {
    const { db, d1 } = makeDb(); seedChar(db, "u1", 5, 0);
    const r = makeRoom(d1, "u1", 5, { mobs: true, inv: { [CLAW]: 4, potion_red: 3, [DROP_OF_MOB["mob002"]]: 0 } });   // หน้าร้าน + รายการรับซื้อของมอนในแมพ (บ้านปากอ่าว) · openDialog ไม่ตรวจระยะ
    r.log.length = 0; r.room.openDialog(r.p, "npc_weapon");
    const o = r.log.find((x) => x.t === "shop_open");
    ok(!o || !("sell" in o) || !o.sell?.length, "พ่อค้าอาวุธ: ไม่รับซื้อ (ไม่มีช่อง sell)", o?.sell);
    r.room.spawnMobs();   // มอนในแมพ (ใช้ทำรายการรับซื้อ)
    r.log.length = 0; r.room.openDialog(r.p, "npc_potion");
    const o2 = r.log.find((x) => x.t === "shop_open");
    const potionShopOk2 = (o: Record<string, any>) => ["potion_red", "potion_sky"].every((id) => o.items.some((x: { item: string }) => x.item === id)) && o.items.every((x: { item: string }) => ITEMS[x.item]?.kind === "use" || x.item.startsWith("pf_"));   // ยา + อาหารสัตว์ (เดิม 4 รายการ)
    ok(!!o2 && o2.npc === "npc_potion" && potionShopOk2(o2) && o2.sell?.length === 1 && o2.sell[0].item === CLAW && o2.sell[0].count === 4 && o2.sell[0].price === CLAW_PRICE, "แม่ค้ายา: เปิดหน้าต่างร้านที่มีช่องขาย = ก้ามปูนา ×4 ราคาตามตาราง (ไม่มียา ไม่มีกองศูนย์)", o2?.sell);
    ok(Array.isArray(o2?.buys) && o2.buys.some((b: { item: string; price: number }) => b.item === CLAW && b.price === CLAW_PRICE), "แม่ค้ายา: มีรายการรับซื้อ (buys) ของมอนในแมพนี้ พร้อมราคา (แม้กระเป๋าว่าง ผู้เล่นก็รู้ว่าเก็บอะไรมาขาย)", o2?.buys);
    goNpc(r, "npc_smith");
    r.log.length = 0; r.room.openDialog(r.p, "npc_smith");
    ok(r.log[0]?.t === "enhance_open" && !r.log.some((x) => x.t === "shop_open"), "ช่างตีบวก (ไม่ใช่ร้าน): เปิดหน้าตีบวก ไม่เปิดร้าน");
  }
  group("เปิดสวิตช์ · ขายสำเร็จ (DB.batch เดียว หักของ+เพิ่มเบี้ย ตามเส้นทางเดียวกับการซื้อ)");
  {
    const { db, d1, q, state } = makeDb(); seedChar(db, "u1", 5, 1000);
    db.prepare("INSERT INTO inventory (user_id, item, count) VALUES ('u1', ?, 5)").run(CLAW);
    const r = makeRoom(d1, "u1", 5, { money: 1000, inv: { [CLAW]: 5 } });
    const id = rid();
    await r.send(sell(CLAW, 3, { reqId: id }));
    const res = r.log.find((m) => m.t === "shop_sold");
    ok(!!res && res.reqId === id && res.item === CLAW && res.count === 3 && res.gain === 3 * CLAW_PRICE, "ตอบ shop_sold พร้อม reqId / จำนวน / เบี้ยที่ได้", r.log);
    ok(r.p.money === 1000 + 3 * CLAW_PRICE && r.p.inv.get(CLAW) === 2, "หน่วยความจำ: เบี้ยเพิ่ม ของเหลือ 2", [r.p.money, r.p.inv.get(CLAW)]);
    ok(moneyDb(q, "u1") === 1000 + 3 * CLAW_PRICE && stackDb(q, "u1", CLAW) === 2 && state.batches === 1, "D1 ถูกเขียนทันที (ก่อนรอบ save) ด้วย batch เดียว: เบี้ยและจำนวนกองถูกต้อง = รีเฟรชทันทีไม่หาย", [moneyDb(q, "u1"), stackDb(q, "u1", CLAW), state.batches]);
    ok(r.log.some((m) => m.t === "inv") && r.log.some((m) => m.t === "stats" && m.self.money === 1000 + 3 * CLAW_PRICE), "ส่ง inv + stats ใหม่");
    await r.send(sell(CLAW, 3, { reqId: id }));
    ok(r.log[0].t === "shop_sold" && r.p.money === 1000 + 3 * CLAW_PRICE && r.p.inv.get(CLAW) === 2 && state.batches === 1, "reqId ซ้ำ = ผลเดิม ไม่ขายซ้ำ ไม่เขียน D1 ซ้ำ");
    await r.save();
    ok(saveFailed === 0 && moneyDb(q, "u1") === 1000 + 3 * CLAW_PRICE && stackDb(q, "u1", CLAW) === 2, "save รอบถัดไปไม่ทับค่าเดิม");
    await r.send(sell(CLAW, 2));
    ok(r.p.inv.get(CLAW) === 0 && moneyDb(q, "u1") === 1000 + 5 * CLAW_PRICE && stackDb(q, "u1", CLAW) === 0, "ขายที่เหลือทั้งหมด → กองเป็น 0 ทั้งในความจำและ D1");
    await r.save();
    ok(moneyDb(q, "u1") === 1000 + 5 * CLAW_PRICE && (stackDb(q, "u1", CLAW) ?? 0) === 0, "save หลังขายหมด ค่ายังถูก");
    ok(r.errors.length === 0, "ไม่มี exception");
  }
  group("เปิดสวิตช์ · ปฏิเสธ (ของไม่พอ / ไกลร้าน / จำนวนผิด / ขายไม่ได้ / ร้านผิด) และต้องไม่เปลี่ยนอะไรเลย");
  {
    const { db, d1, q, state } = makeDb(); seedChar(db, "u1", 5, 500);
    db.prepare("INSERT INTO inventory (user_id, item, count) VALUES ('u1', ?, 2)").run(CLAW);
    const r = makeRoom(d1, "u1", 5, { money: 500, inv: { [CLAW]: 2, potion_red: 4 } });
    const snap = () => J([r.p.money, [...r.p.inv], moneyDb(q, "u1"), stackDb(q, "u1", CLAW), state.batches]);
    const s0 = snap();
    const expectErr = async (label: string, msg: unknown, code: string) => { await r.send(msg); ok(r.log[0]?.t === "shop_error" && r.log[0].code === code && snap() === s0, `${label} → ${code} และไม่เปลี่ยนอะไร`, [r.log[0], snap() === s0]); };
    await expectErr("ของไม่พอ (มี 2 ขาย 3)", sell(CLAW, 3), "NOT_ENOUGH_ITEM");
    await expectErr("จำนวนมหาศาล", sell(CLAW, 2 ** 40), "NOT_ENOUGH_ITEM");
    for (const c of [0, -1, 1.5, NaN, "1", null, true]) await expectErr(`จำนวน ${String(c)}`, sell(CLAW, c), "BAD_REQUEST");
    r.p.x = 3; r.p.y = 3;
    await expectErr("ไกลร้าน", sell(CLAW, 1), "TOO_FAR");
    goNpc(r, "npc_weapon");
    await expectErr("ขายยา (ไม่รับซื้อ)", sell("potion_red", 1), "NOT_SELLABLE");
    await expectErr("ขายของที่ไม่มีในเกม", sell("nope", 1), "NOT_SELLABLE");
    await expectErr("ชื่อพิเศษ __proto__", sell("__proto__", 1), "NOT_SELLABLE");
    await expectErr("ขายกับ NPC ที่ไม่ใช่ร้าน", sell(CLAW, 1, { npc: "npc_smith" }), "BAD_REQUEST");
    await expectErr("NPC ไม่มีจริง", sell(CLAW, 1, { npc: "nobody" }), "BAD_REQUEST");
    await expectErr("ไม่ส่ง reqId", sell(CLAW, 1, { reqId: null }), "BAD_REQUEST");
    r.p.dead = true; await r.send(sell(CLAW, 1)); ok(!r.log.some((m) => m.t === "shop_sold") && snap() === s0, "สลบอยู่ → ไม่ขาย ไม่เปลี่ยนอะไร"); r.p.dead = false;
    ok(state.batches === 0 && r.errors.length === 0, "ไม่เรียก DB.batch เลยตลอดการปฏิเสธ ไม่มี exception");
  }
  group("เปิดสวิตช์ · ขายได้เฉพาะแม่ค้ายา / ส่งชื่อร้านอื่น (พ่อค้าอาวุธ) = ปฏิเสธ");
  {
    const { db, d1, q } = makeDb(); seedChar(db, "u1", 5, 0);
    const r = makeRoom(d1, "u1", 5, { at: "npc_potion", inv: { [CLAW]: 2 } });
    await r.send(sell(CLAW, 1, { npc: "npc_potion" }));
    ok(r.log.some((m) => m.t === "shop_sold") && r.p.money === CLAW_PRICE && moneyDb(q, "u1") === CLAW_PRICE, "ยืนที่แม่ค้ายา ขายให้แม่ค้ายาได้");
    await r.send(sell(CLAW, 1, { npc: "npc_weapon" }));
    ok(r.log[0]?.code === "BAD_REQUEST", "ส่งชื่อพ่อค้าอาวุธ (ไม่รับซื้อ) → BAD_REQUEST ไม่ได้เบี้ย", r.log[0]);
  }
  group("เปิดสวิตช์ · ขายอุปกรณ์/ชุดเกราะให้แม่ค้ายา (รายชิ้น ราคาคิดที่ server)");
  {
    const arm = CATALOG.find((e) => e.slot === "armor" && e.tier === "T2")!, hat = CATALOG.find((e) => e.slot === "head_top")!;
    const expect = (it: string, en = 0, q = 0) => gearSellPrice(it, en, q)!;
    ok(expect(arm.id) >= 1 && expect(arm.id, 3, 2) > expect(arm.id) && expect(arm.id, 0, 3) > expect(arm.id, 0, 1), "ราคารับซื้ออุปกรณ์: ขั้นต่ำ 1 · ตีบวก/คุณภาพสูง = แพงขึ้น", [expect(arm.id), expect(arm.id, 3, 2)]);
    ok(gearSellPrice("ไม่มีไอเทมนี้") === undefined && gearSellPrice("potion_red") === undefined && gearSellPrice(CLAW) === undefined, "ของที่ไม่ใช่อุปกรณ์ในตาราง = ไม่มีราคารับซื้อ");
    ok(typeof gearSellPrice("straw_hat") === "number" && gearSellPrice("straw_hat")! >= 1 && typeof gearSellPrice("iron_helmet") === "number" && gearSellPrice("iron_helmet")! === gearSellPrice("straw_hat")!, "หมวกฟาง/หมวกเหล็ก (legacy ที่ดรอปจริง) ขายให้แม่ค้ายาได้ · ราคาเท่ากัน (เทียร์ใหม่: ทั้งคู่ T1 Lv10 ค่าเท่ากัน · gearTiers 2026-10-18 · เดิมหมวกเหล็กแพงกว่า)", [gearSellPrice("straw_hat"), gearSellPrice("iron_helmet")]);
    ok(gearSellPrice("sickle") === undefined && gearSellPrice("sai_sin") === undefined, "legacy ที่ไม่ดรอป (เคียว/สายสิญจน์) ยังขายไม่ได้");
    const { db, d1, q, state } = makeDb(); seedChar(db, "u1", 20, 100);
    db.prepare("INSERT INTO item_instances (id, owner_id, item, enhance, slot, created_at) VALUES ('i1', 'u1', ?, 2, NULL, 1)").run(arm.id);
    db.prepare("INSERT INTO item_instances (id, owner_id, item, enhance, slot, created_at) VALUES ('i2', 'u1', ?, 0, 'head_top', 1)").run(hat.id);
    const r = makeRoom(d1, "u1", 20, { at: "npc_potion", money: 100 });
    r.p.items.push({ id: "i1", item: arm.id, enhance: 2, slot: null } as never, { id: "i2", item: hat.id, enhance: 0, slot: "head_top" } as never);
    r.log.length = 0; r.room.openDialog(r.p, "npc_potion");
    const o = r.log.find((x) => x.t === "shop_open");
    ok(!!o && Array.isArray(o.sellGear) && o.sellGear.length === 1 && o.sellGear[0].inst === "i1" && o.sellGear[0].price === expect(arm.id, 2) && o.sellGear[0].enhance === 2, "หน้าร้านแม่ค้ายา: รายการขายอุปกรณ์ = ชิ้นในกระเป๋าเท่านั้น (ที่สวมอยู่ไม่ติดมา) พร้อมราคา", o?.sellGear);
    const sg = (inst: string, item: string, o2: { npc?: string } = {}) => ({ t: "shop_sell", npc: o2.npc ?? "npc_potion", item, count: 1, inst, reqId: rid() });
    await r.send(sg("i2", hat.id)); ok(r.log.at(-1)?.t === "shop_error" && r.log.at(-1).code === "NOT_ENOUGH_ITEM" && r.p.items.some((x) => x.id === "i2"), "ชิ้นที่สวมอยู่ขายไม่ได้ (NOT_ENOUGH_ITEM)", r.log.at(-1));
    await r.send(sg("i1", hat.id)); ok(r.log.at(-1)?.t === "shop_error" && r.p.items.some((x) => x.id === "i1"), "ชื่อไอเท็มไม่ตรงกับ instance → ปฏิเสธ", r.log.at(-1));
    await r.send(sg("i1", arm.id, { npc: "npc_weapon" })); ok(r.log.at(-1)?.code === "BAD_REQUEST" && r.p.money === 100, "พ่อค้าอาวุธไม่รับซื้อ (BAD_REQUEST)", r.log.at(-1));
    r.p.x = 3; r.p.y = 3; await r.send(sg("i1", arm.id)); ok(r.log.at(-1)?.code === "TOO_FAR" && r.p.money === 100, "ไกลร้าน → TOO_FAR ไม่ได้เบี้ย", r.log.at(-1));
    goNpc(r, "npc_potion");
    state.failNextBatch = true; await r.send(sg("i1", arm.id));
    ok(r.log.at(-1)?.code === "SAVE_FAILED" && r.p.money === 100 && r.p.items.some((x) => x.id === "i1") && q("SELECT id FROM item_instances WHERE id='i1'").length === 1, "บันทึก D1 ล้ม → ย้อนทั้งหมด ชิ้นยังอยู่ ไม่ได้เบี้ย", r.log.at(-1));
    const id = rid(); const msg = { ...sg("i1", arm.id), reqId: id };
    await r.send(msg);
    const sold = r.log.find((x) => x.t === "shop_sold" && x.reqId === id);
    ok(!!sold && sold.gain === expect(arm.id, 2) && sold.inst === "i1" && r.p.money === 100 + expect(arm.id, 2) && !r.p.items.some((x) => x.id === "i1"), `ขายสำเร็จ ได้ ${expect(arm.id, 2)} เบี้ย ชิ้นหายจากกระเป๋า`, sold);
    ok(q("SELECT id FROM item_instances WHERE id='i1'").length === 0 && q<{ money: number }>("SELECT money FROM characters WHERE user_id='u1'")[0].money === 100 + expect(arm.id, 2) && q("SELECT id FROM item_instances WHERE id='i2'").length === 1, "D1: ลบแถว instance ที่ขาย + เบี้ยตรง · ชิ้นที่สวมอยู่ไม่ถูกแตะ");
    await r.send(msg); ok(r.log.filter((x) => x.t === "shop_sold" && x.reqId === id).length === 1 && r.log.find((x) => x.t === "shop_sold")?.gain === expect(arm.id, 2) && r.p.money === 100 + expect(arm.id, 2), "ส่ง reqId เดิมซ้ำ = ผลเดิม ไม่ขายซ้ำ ไม่เพิ่มเบี้ย", { n: r.log.filter((x) => x.t === "shop_sold" && x.reqId === id).length, money: r.p.money });
  }
  group("เปิดสวิตช์ · บันทึก D1 ล้ม / จำกัดอัตรา / ระหว่างบันทึก");
  {
    const { db, d1, q, state } = makeDb(); seedChar(db, "u1", 5, 100);
    db.prepare("INSERT INTO inventory (user_id, item, count) VALUES ('u1', ?, 5)").run(CLAW);
    const r = makeRoom(d1, "u1", 5, { money: 100, inv: { [CLAW]: 5 } });
    const id = rid();
    state.failNextBatch = true;
    await r.send(sell(CLAW, 2, { reqId: id }));
    ok(r.log[0]?.t === "shop_error" && r.log[0].code === "SAVE_FAILED" && r.p.money === 100 && r.p.inv.get(CLAW) === 5 && moneyDb(q, "u1") === 100 && stackDb(q, "u1", CLAW) === 5 && !r.p.shopBusy, "บันทึกล้ม → SAVE_FAILED ไม่เปลี่ยนเบี้ย/ของทั้งความจำและ D1", r.log[0]);
    await r.send(sell(CLAW, 2, { reqId: id }));
    ok(r.log.some((m) => m.t === "shop_sold") && r.p.money === 100 + 2 * CLAW_PRICE && r.p.inv.get(CLAW) === 3 && moneyDb(q, "u1") === 100 + 2 * CLAW_PRICE, "ลองใหม่ด้วย reqId เดิม → สำเร็จ ขายครั้งเดียว");
    // ระหว่างบันทึก: ซื้อ (buy) ถูกปฏิเสธ ไม่ทำให้เบี้ยเพี้ยน
    r.p.shopBusy = "other"; const m0 = r.p.money;
    await r.send({ t: "buy", item: "potion_red", count: 1 });
    ok(r.p.money === m0 && !r.p.inv.get("potion_red"), "ระหว่างบันทึกการขาย buy ถูกปฏิเสธ (กันเบี้ยเพี้ยน)");
    await r.send(sell(CLAW, 1));
    ok(r.log[0]?.code === "BUSY", "ระหว่างบันทึก คำขอขายใหม่ → BUSY");
    r.p.shopBusy = null;
    // จำกัดอัตรา
    r.keepRate(); r.p.shopTimes = [];
    let limited = false;
    for (let i = 0; i < 68; i++) { (r.room as unknown as { flood: WeakMap<object, unknown> }).flood = new WeakMap(); await r.send(sell(CLAW, 1));   // ล้างเพดานข้อความต่อวินาที (ชุด B) ให้เหลือแต่ SHOP_RATE ที่ทดสอบ
      if (r.log[0]?.code === "RATE_LIMITED") { limited = true; break; } }
    ok(limited, "ส่งรัวเกิน 60 ครั้งใน 10 วิ (SHOP_RATE) → RATE_LIMITED");
    ok(r.errors.length === 0 && sellFailed === 1, "ไม่มี exception (log ล้มจำลอง 1 ครั้ง)", sellFailed);
  }
  group("เปิดสวิตช์ · ขายแล้วออกเกม/เข้าใหม่ ค่าที่ D1 ตรงกับในเกม");
  {
    const { db, d1, q } = makeDb(); seedChar(db, "u1", 5, 0);
    db.prepare("INSERT INTO inventory (user_id, item, count) VALUES ('u1', ?, 7)").run(CLAW);
    const r = makeRoom(d1, "u1", 5, { inv: { [CLAW]: 7 } });
    await r.send(sell(CLAW, 7));
    const row = q<{ money: number }>("SELECT money FROM characters WHERE user_id = 'u1'")[0];
    const inv = q<{ item: string; count: number }>("SELECT item, count FROM inventory WHERE user_id = 'u1' AND item = ?", CLAW)[0];
    ok(row.money === 7 * CLAW_PRICE && inv.count === 0, "อ่าน D1 ตรง ๆ (เหมือนเข้าเกมใหม่ทันทีหลังขาย): เบี้ยครบ ของหมด", [row, inv]);
  }
}

{ const { aoeMoneyMult, highLvMoneyMult: hm } = await import("../shared/lootSellConfig"); const { highLvHpMult } = await import("../shared/monsterTuningConfig");   // เศรษฐกิจเลเวลสูง (2026-11-01)
  const five = [1, 2, 3, 4, 5].reduce((a, k) => a + aoeMoneyMult(k), 0);
  ok(aoeMoneyMult(1) === 1 && five > 2.8 && five < 3.1, "ตีวงฆ่า 5 ตัวพร้อมกัน ได้เบี้ยรวมราว 3 ตัว", five);
  ok(hm(100) === 1 && hm(150) === 1 && Math.abs(hm(245) - 0.5) < 1e-9 && hm(200) < 1, "เบี้ย Lv.150+ ลดถึง ×0.5 ที่ Lv.245", [hm(200), hm(245)]);
  ok(highLvHpMult(149) === 1 && highLvHpMult(150) === 1.5 && highLvHpMult(245) === 3 && highLvHpMult(245, true) === 1, "เลือดมอน Lv.150 ×1.5 → Lv.245 ×3 · บอสไม่คูณ"); }
console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
