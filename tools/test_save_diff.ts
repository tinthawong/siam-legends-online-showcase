// เทสต์ "บันทึกเฉพาะส่วนที่เปลี่ยน" (server/src/saveDiff.ts + MapRoom.save) บน SQLite จริง (node:sqlite) ใช้ migrations/*.sql ทั้งชุด + ตัวจำลองขีดจำกัด 100 ตัวแปรของ D1
// หัวใจ: property test — ลำดับการกระทำสุ่ม (เก็บ/ใช้/สวม/ถอด/ตีบวก/ธาตุ/เควส/เงิน/EXP/ขยับ/วาป/save ล้ม/save ซ้อน) แล้วผลใน DB ต้องเท่ากับ "เขียนเต็มทุกรอบ" ทุกแถว
// รัน: node tools/run_test_save_diff.mjs
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { derive, newStats } from "../shared/game";
import { NO_GEAR } from "../shared/equipment";
import {
  GEAR_ITEM_IDS, elementStatement, enhanceStatement, equipInst, equipOf, isGear, loadPlayerGear, mint, takeFromBag, unequipInst, type D1Like, type ItemInst,
} from "../server/src/gearStore";
import { HEAL_EVERY_MS, planSave, snapshotOf } from "../server/src/saveDiff";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
const J = JSON.stringify;

// ---------- SQLite จริง ห่อให้หน้าตาเหมือน D1 (นับจำนวนคำสั่ง/แถวที่เปลี่ยนต่อ batch · ฉีดความล้มได้ · ลำดับเริ่ม-จบของ batch) ----------
const D1_MAX_VARS = 100;
type S = { sql: string; params: unknown[]; bind(...v: unknown[]): S; all<T>(): Promise<{ results: T[] }>; first<T>(): Promise<T | null> };
interface BatchLog { statements: number; changes: number }
function makeDb() {
  const db = new DatabaseSync(":memory:");
  for (const f of readdirSync("migrations").filter((x) => x.endsWith(".sql")).sort()) db.exec(readFileSync(`migrations/${f}`, "utf8"));
  const st = { failNext: false, batches: [] as BatchLog[], events: [] as string[], delay: false, seq: 0 };
  const mk = (sql: string, params: unknown[] = []): S => ({
    sql, params,
    bind: (...v) => { if (v.length > D1_MAX_VARS) throw new Error(`D1_ERROR: too many SQL variables (${v.length})`); return mk(sql, v.map((x) => (x === undefined ? null : x))); },
    all: async <T,>() => ({ results: db.prepare(sql).all(...(params as never[])) as T[] }),
    first: async <T,>() => ((db.prepare(sql).get(...(params as never[])) as T | undefined) ?? null),
  });
  const d1 = {
    prepare: (sql: string) => mk(sql),
    batch: async (stmts: S[]) => {
      const id = ++st.seq; st.events.push(`start${id}`);
      if (st.delay) for (let i = 0; i < 5; i++) await Promise.resolve();   // ให้ batch อื่นมีโอกาสแทรก ถ้าไม่ได้เรียงคิว
      let changes = 0;
      db.exec("BEGIN");
      try {
        const out: { meta: { rows_written: number } }[] = [];
        for (const s of stmts) { const r = db.prepare(s.sql).run(...(s.params as never[])); changes += Number(r.changes); out.push({ meta: { rows_written: Number(r.changes) } }); }
        if (st.failNext) { st.failNext = false; throw new Error("จำลองบันทึกล้มกลางทาง"); }
        db.exec("COMMIT"); st.batches.push({ statements: stmts.length, changes }); st.events.push(`end${id}`);
        return out;
      } catch (e) { db.exec("ROLLBACK"); st.events.push(`fail${id}`); throw e; }
    },
  };
  const q = <T,>(sql: string, ...p: unknown[]) => db.prepare(sql).all(...(p as never[])) as T[];
  return { db, d1: d1 as unknown as D1Like & { batch: (s: unknown[]) => Promise<{ meta: { rows_written: number } }[]> }, st, q };
}
type Db = ReturnType<typeof makeDb>;
const seedChar = (db: DatabaseSync, uid: string) => db.prepare("INSERT INTO characters (user_id, name, level, exp, map, x, y, gender, hair, eyes, str, agi, vit, int, dex, luk, stat_points, created_at, updated_at) VALUES (?, ?, 20, 0, 'ban-pak-ao', 5, 5, 'male', 'black', 'brown', 5, 5, 5, 5, 5, 5, 0, 1, 1)").run(uid, `ตัว-${uid}`);
/** ทุกอย่างที่ save เขียน (ไม่รวม updated_at / created_at) — กองที่ count = 0 ถือเท่ากับ "ไม่มี" */
const dump = (q: Db["q"], uid: string) => J({
  c: q("SELECT level, exp, x, y, money, str, agi, vit, int, dex, luk, stat_points, quests, equip, gear_v, map FROM characters WHERE user_id = ?", uid),
  inv: q("SELECT item, count FROM inventory WHERE user_id = ? AND count > 0 ORDER BY item", uid),
  inst: q("SELECT id, owner_id, item, enhance, slot, element FROM item_instances WHERE owner_id = ? ORDER BY id", uid),
});

// ---------- MapRoom จริง + ผู้เล่นจำลอง (รูปร่างเดียวกับ Player) ----------
const CHAT = { idFromName: () => "w", get: () => new Proxy({}, { get: () => async () => undefined }) };
function makeRoom(d1: D1Like, uid: string, items: ItemInst[] = [], inv: [string, number][] = []) {
  const room = new MapRoom({ getWebSockets: () => [], acceptWebSocket() {} } as never, { DB: d1, CHAT_HUB: CHAT } as never) as unknown as Record<string, any>;
  room.map = getMap("ban-pak-ao");
  const ws = { send: () => {}, deserializeAttachment: () => ({ id: "p1" }), close: () => {} };
  const stt = newStats(), der = derive(20, stt, NO_GEAR);
  const p: Record<string, any> = {
    id: "p1", kind: "player", name: "เทสต์", userId: uid, x: 5, y: 5, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp, level: 20, dead: false,
    ws, der, st: { ...stt }, points: 0, gear: NO_GEAR, money: 0, quests: { active: {}, done: [] }, inv: new Map(inv), equip: equipOf(items), items, gearV: 1, gearRemoved: new Set(),
    exp: 0, path: [], target: null, auto: false, skillReady: {}, skill: null, mapId: "ban-pak-ao", coat: null, weaponEl: null, saved: null, nextHealAt: 0,
  };
  room.players.set(p.id, p);
  return { room, p, ws, save: (opts?: { full?: boolean }) => room.save([p], opts) as Promise<void> };
}
let saveFailed = 0;
const origErr = console.error;
console.error = (...a: unknown[]) => { if (String(a[0]).includes("save failed")) saveFailed++; else origErr(...a); };

let seqN = 0; const genId = () => `g${++seqN}`;
const lastBatch = (d: Db) => d.st.batches[d.st.batches.length - 1];
/** เขียนเต็มของสถานะปัจจุบันลง DB อ้างอิง (เทียบกับผลของ diff) */
async function referenceDump(p: Record<string, any>, uid: string) {
  const ref = makeDb(); seedChar(ref.db, uid);
  const plan = planSave(ref.d1, p as never, null, "full", Date.now());
  await ref.d1.batch(plan.stmts as unknown[]);
  return dump(ref.q, uid);
}

// ---------- 1) พื้นฐาน: รอบที่ไม่มีอะไรเปลี่ยน = ไม่เขียน ----------
group("งบแถวเขียน: ว่าง = 0 · เดินอย่างเดียว = 1 · ล่ามอน = เงิน/EXP + กองที่เปลี่ยน");
{
  const d = makeDb(); seedChar(d.db, "u1");
  const items: ItemInst[] = []; mint(items, "sickle", 1, genId); equipInst(items, "sickle"); mint(items, "straw_hat", 1, genId); equipInst(items, "straw_hat"); mint(items, "iron_helmet", 2, genId);
  const inv: [string, number][] = [["potion_red", 5], ["herb_potion", 3], ["crab_claw", 8], ["mat_enh_a", 4], ["potion_sky", 2], ["red_crab_claw", 1], ["yantra_fire", 2], ["mat_enh_b", 1]];
  const r = makeRoom(d.d1, "u1", items, inv);
  await r.save();
  const first = lastBatch(d);
  ok(first.statements >= 1 + inv.length + items.length && r.p.saved !== null && r.p.gearV === 1, "รอบแรก = เขียนเต็ม (ไม่มี snapshot)", first);
  const before = d.st.batches.length;
  await r.save();
  ok(d.st.batches.length === before, "รอบที่สอง ไม่มีอะไรเปลี่ยน → ไม่เรียก D1 เลย (0 คำสั่ง)", d.st.batches.length - before);
  r.p.x += 3; await r.save();
  ok(lastBatch(d).statements === 1 && lastBatch(d).changes === 1, "ขยับอย่างเดียว → 1 คำสั่ง 1 แถว (characters)", lastBatch(d));
  r.p.money += 20; r.p.exp += 50; r.p.inv.set("crab_claw", 9); await r.save();
  ok(lastBatch(d).statements === 2, "ล่ามอน (เงิน+EXP+ของ 1 กอง) → 2 คำสั่ง", lastBatch(d));
  const full = planSave(d.d1, r.p as never, null, "full", Date.now()).stmts.length;
  ok(full >= 12 && lastBatch(d).statements * 5 <= full, `เทียบเขียนเต็ม ${full} คำสั่ง → ลดเกิน 80% (กลางเกมจริงมากกว่านี้)`, [full, lastBatch(d).statements]);
  ok(dump(d.q, "u1") === await referenceDump(r.p, "u1"), "ผลใน DB เท่ากับเขียนเต็ม");
}

// ---------- 2) ทุกชนิดการเปลี่ยนแปลงต้องถูกบันทึก ----------
group("ทุกชนิดการเปลี่ยน (เงิน EXP เลเวล ค่าพลัง เควส กอง ใหม่/หมด สวม ถอด สลับ ลบ ย้ายแมพ) ถูกบันทึกโดย diff");
{
  const d = makeDb(); seedChar(d.db, "u2");
  const items: ItemInst[] = []; mint(items, "sickle", 2, genId); equipInst(items, "sickle"); mint(items, "straw_hat", 1, genId);
  const r = makeRoom(d.d1, "u2", items, [["potion_red", 5], ["crab_claw", 2]]);
  await r.save();
  const steps: [string, () => void][] = [
    ["เงิน", () => { r.p.money += 7; }], ["EXP", () => { r.p.exp += 9; }], ["เลเวล", () => { r.p.level = 21; }], ["ค่าพลัง+แต้ม", () => { r.p.st.str += 2; r.p.points = 4; }],
    ["เควส", () => { r.p.quests.active.q101 = 3; }], ["กองเปลี่ยน", () => { r.p.inv.set("potion_red", 2); }], ["กองใหม่", () => { r.p.inv.set("herb_potion", 6); }],
    ["กองหมด (>0 → 0)", () => { r.p.inv.set("crab_claw", 0); }], ["ได้ของชิ้นใหม่", () => { mint(r.p.items, "iron_helmet", 1, genId); }],
    ["สวมของจากกระเป๋า", () => { equipInst(r.p.items, "straw_hat"); }], ["สวมสลับ (อาวุธชิ้นที่สอง)", () => { equipInst(r.p.items, "sickle"); }], ["ถอด", () => { unequipInst(r.p.items, "weapon"); }],
    ["ลบชิ้น (ส่งเควสเก็บของ)", () => { for (const i of takeFromBag(r.p.items, "iron_helmet", 1)) r.p.gearRemoved.add(i.id); }],
    ["ย้ายแมพ", () => { r.p.mapId = "thung-na"; }],
  ];
  const before = saveFailed;
  for (const [name, change] of steps) {
    change(); await r.save();
    ok(dump(d.q, "u2") === await referenceDump(r.p, "u2"), `หลัง "${name}" DB = เขียนเต็ม`);
  }
  ok(saveFailed === before, "ไม่มี save ล้ม (ไม่ชน unique ช่อง / ไม่เกิน 100 ตัวแปร)");
  // สลับของ 2 ชิ้นในรอบเดียว (A↔B ช่องเดียวกัน)
  const w = r.p.items.filter((i: ItemInst) => i.item === "sickle"); const [a, b] = w;
  for (const i of r.p.items) if (i.slot === "weapon") i.slot = null;
  a.slot = "weapon"; await r.save(); b.slot = "weapon"; a.slot = null; await r.save();
  ok(saveFailed === before && dump(d.q, "u2") === await referenceDump(r.p, "u2"), "สลับอาวุธ 2 ชิ้นต่อเนื่อง ไม่ชน unique");
  ok(snapshotOf(r.p as never).inv.crab_claw === undefined && !("herb_potion" in snapshotOf(r.p as never).inv && snapshotOf(r.p as never).inv.herb_potion === 0), "snapshot ไม่เก็บกองที่ count = 0");
}

group("กองที่ count = 0 เท่ากับไม่มี (ไม่เขียนแถวศูนย์ค้าง · แต่ลดจาก >0 เป็น 0 ต้องเขียน)");
{
  const d = makeDb(); seedChar(d.db, "u3");
  const r = makeRoom(d.d1, "u3", [], [["potion_red", 4]]);
  await r.save();
  r.p.inv.set("herb_potion", 2); r.p.inv.set("herb_potion", 0);   // ได้แล้วใช้หมดในรอบเดียว
  const n = d.st.batches.length; await r.save();
  ok(d.st.batches.length === n, "ได้-ใช้หมดในรอบเดียว: ไม่เขียนอะไร");
  ok(q1(d, "u3", "herb_potion") === null, "ไม่มีแถว herb_potion ใน DB");
  r.p.inv.set("potion_red", 0); await r.save();
  ok(q1(d, "u3", "potion_red") === null, "ลดจาก 4 เป็น 0: ลบแถว (ไม่ค้างแถวศูนย์ · ตรวจบั๊ก 2026-11-15)");
  const n2 = d.st.batches.length; await r.save();
  ok(d.st.batches.length === n2, "หลังนั้นไม่เขียนซ้ำ");
}
function q1(d: Db, uid: string, item: string): number | null { const r = d.q<{ count: number }>("SELECT count FROM inventory WHERE user_id = ? AND item = ?", uid, item)[0]; return r ? r.count : null; }

// ---------- 3) property test: สุ่มลำดับการกระทำ เทียบกับการเขียนเต็ม ----------
group("property test: สุ่มลำดับการกระทำ (รวม save ล้ม/ซ้อน/ซ่อมตัวเอง/เข้าใหม่) → DB = เขียนเต็ม ทุกแถว");
{
  const mulberry = (a: number) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const STACKS = ["potion_red", "potion_sky", "herb_potion", "crab_claw", "red_crab_claw", "mat_enh_a", "mat_enh_b", "yantra_fire", "sai_sin_x"].filter((x) => !isGear(x));
  const ELEMS = ["fire", "water", "wind", "earth", "light", "dark", null] as const;
  const SEEDS = 60, OPS = 160;
  let bad = 0, firstBad = "", totalSaves = 0, totalDiff = 0, fails = 0;
  for (let seed = 1; seed <= SEEDS; seed++) {
    const rnd = mulberry(seed), pick = <T,>(a: readonly T[]): T => a[Math.floor(rnd() * a.length)];
    const d = makeDb(); const uid = `s${seed}`; seedChar(d.db, uid);
    const r = makeRoom(d.d1, uid, [], []);
    const log: string[] = [];
    for (let k = 0; k < OPS; k++) {
      const op = Math.floor(rnd() * 20); log.push(String(op));
      const p = r.p;
      try {
        if (op === 0) { const it = pick(STACKS); p.inv.set(it, (p.inv.get(it) ?? 0) + 1 + Math.floor(rnd() * 5)); }
        else if (op === 1) { const it = pick(STACKS); p.inv.set(it, Math.max(0, (p.inv.get(it) ?? 0) - 1 - Math.floor(rnd() * 4))); }
        else if (op === 2) { mint(p.items, pick(GEAR_ITEM_IDS), 1, genId); }
        else if (op === 3) { const bag = p.items.filter((i: ItemInst) => !i.slot); if (bag.length) { const x = pick(bag) as ItemInst; for (const i of takeFromBag(p.items, x.item, 1)) p.gearRemoved.add(i.id); } }
        else if (op === 4) { const bag = p.items.filter((i: ItemInst) => !i.slot); if (bag.length) equipInst(p.items, (pick(bag) as ItemInst).item); }
        else if (op === 5) { const eq = p.items.filter((i: ItemInst) => i.slot); if (eq.length) unequipInst(p.items, (pick(eq) as ItemInst).slot!); }
        else if (op === 6 || op === 7) {   // ตีบวก / ใส่ธาตุ: เขียนตรงลง D1 เหมือนของจริง (แถวต้องมีใน DB แล้ว = save ก่อน)
          if (p.items.length) {
            await r.save(); const i = pick(p.items) as ItemInst;
            if (op === 6) { i.enhance = Math.min(10, i.enhance + 1); await d.d1.batch([enhanceStatement(d.d1, uid, i.id, i.enhance)] as unknown[]); }
            else { i.element = pick(ELEMS) as never; await d.d1.batch([elementStatement(d.d1, uid, i.id, i.element ?? null)] as unknown[]); }
          }
        }
        else if (op === 8) { p.money += Math.floor(rnd() * 50); }
        else if (op === 9) { p.exp += Math.floor(rnd() * 90); if (rnd() < 0.15) p.level += 1; }
        else if (op === 10) { p.st.str += 1; p.points = Math.max(0, p.points + (rnd() < 0.5 ? 3 : -1)); }
        else if (op === 11) { p.quests.active[`q${100 + Math.floor(rnd() * 20)}`] = Math.floor(rnd() * 9); if (rnd() < 0.2) p.quests.done.push(`q${100 + Math.floor(rnd() * 20)}`); }
        else if (op === 12) { p.x = Math.floor(rnd() * 60); p.y = Math.floor(rnd() * 40); }
        else if (op === 13) { p.mapId = pick(["ban-pak-ao", "thung-na"]); }
        else if (op === 14 || op === 15) { totalSaves++; await r.save(); }
        else if (op === 16) { d.st.failNext = true; fails++; await r.save(); d.st.failNext = false; }   // ถ้ารอบนั้นไม่มีคำสั่ง (ไม่เรียก D1) ต้องล้างธงเอง
        else if (op === 17) { const a = r.save(), b = r.save(); d.st.delay = true; await Promise.all([a, b]); d.st.delay = false; }
        else if (op === 18) { p.nextHealAt = 0; await r.save(); }
        else if (op === 19) { p.saved = null; p.nextHealAt = 0; }   // เข้าใหม่/ถูกเตะ: snapshot หาย → เขียนเต็มรอบหน้า
      } catch (e) { bad++; firstBad ||= `seed ${seed} op ${op}: ${String(e)}`; }
    }
    d.st.failNext = false; await r.save(); await r.save();   // รอบสุดท้าย (ถ้ารอบก่อนล้ม รอบนี้เขียนเต็ม)
    if (dump(d.q, uid) !== await referenceDump(r.p, uid)) { bad++; firstBad ||= `seed ${seed}: DB ≠ เขียนเต็ม · ops ${log.join(",").slice(-120)}`; }
    totalDiff += d.st.batches.length;
  }
  ok(bad === 0, `${SEEDS} seeds × ${OPS} การกระทำ: DB เท่าเดิมเขียนเต็มทุกแถว (save สำเร็จ ${totalSaves}+ · ล้มที่ฉีด ${fails})`, firstBad);
  ok(totalDiff > SEEDS * 5, "การทดสอบเขียนจริง (batch สำเร็จ > 5 ต่อ seed)", totalDiff);
}

// ---------- 4) ผู้เล่นหลุดกลางทางต้องไม่เสียของ ----------
group("หลุดกลางทาง (drop) ไม่เสียของ: เก็บของแล้วหลุดทันที โหลดใหม่ครบ");
{
  const d = makeDb(); seedChar(d.db, "u4");
  const items: ItemInst[] = []; mint(items, "sickle", 1, genId); equipInst(items, "sickle");
  const r = makeRoom(d.d1, "u4", items, [["potion_red", 3]]);
  await r.save();                                              // รอบ 30 วินาทีรอบก่อน
  r.p.inv.set("potion_red", 7); r.p.inv.set("crab_claw", 4); r.p.money += 123; r.p.exp += 77;
  mint(r.p.items, "iron_helmet", 1, genId); equipInst(r.p.items, "iron_helmet"); r.p.quests.active.q103 = 5; r.p.x = 30;
  await r.room.drop(r.ws);                                       // หลุดก่อนรอบถัดไป
  ok(!r.room.players.has("p1") && lastBatch(d).statements >= 1, "drop เขียนเฉพาะส่วนที่เปลี่ยนจาก snapshot (ล้ม = เขียนเต็มซ้ำ) · ผลใน DB ต้องครบ (ข้อถัดไป)", lastBatch(d));
  ok(dump(d.q, "u4") === await referenceDump(r.p, "u4"), "ทุกอย่างที่เปลี่ยนหลังรอบล่าสุด อยู่ใน DB ครบ");
  const re = await loadPlayerGear(d.d1, "u4", [], {});
  ok(re.items.length === 2 && re.items.every((i) => i.slot) && q1(d, "u4", "potion_red") === 7 && q1(d, "u4", "crab_claw") === 4, "โหลดกลับ: ของ+อุปกรณ์ครบ");
}
group("วาป (warp) เขียนเต็ม และไม่เสียของ");
{
  const d = makeDb(); seedChar(d.db, "u4w");
  const r = makeRoom(d.d1, "u4w", [], [["potion_red", 1]]);
  await r.save(); r.p.inv.set("potion_red", 9); r.p.money = 55;
  await r.room.warp(r.p, "thung-na", null);
  ok(lastBatch(d).statements > 1 && q1(d, "u4w", "potion_red") === 9 && d.q<{ map: string; money: number }>("SELECT map, money FROM characters WHERE user_id = 'u4w'")[0].map === "thung-na", "warp: เขียนเต็ม + แมพใหม่ + ของครบ");
}

group("save ล้มกลางทางไม่สูญ: snapshot ถูกล้าง รอบถัดไปเขียนเต็ม");
{
  const d = makeDb(); seedChar(d.db, "u5");
  const items: ItemInst[] = []; mint(items, "sickle", 1, genId); equipInst(items, "sickle");
  const r = makeRoom(d.d1, "u5", items, [["potion_red", 2]]);
  await r.save();
  r.p.money = 10; r.p.inv.set("potion_red", 5); mint(r.p.items, "straw_hat", 1, genId);
  const f0 = saveFailed; d.st.failNext = true; await r.save();
  ok(saveFailed === f0 + 1 && r.p.saved === null, "ล้ม: บันทึกเตือน และ snapshot = null");
  ok(q1(d, "u5", "potion_red") === 2, "DB ยังเป็นค่าเดิม (ทั้ง batch ย้อนกลับ)");
  r.p.money = 11;                                              // เปลี่ยนเพิ่มระหว่างรอ
  await r.save();
  ok(lastBatch(d).statements >= 5 && dump(d.q, "u5") === await referenceDump(r.p, "u5"), "รอบถัดไป = เขียนเต็ม DB ครบทั้งที่เปลี่ยนก่อน/หลังล้ม");
}

group("save ซ้อนกัน เรียงคิว (ไม่ทับกัน)");
{
  const d = makeDb(); seedChar(d.db, "u6");
  const r = makeRoom(d.d1, "u6", [], [["potion_red", 1]]);
  await r.save(); d.st.events.length = 0; d.st.delay = true;
  r.p.money = 5; const a = r.save();
  r.p.money = 9; r.p.inv.set("potion_red", 4); const b = r.save({ full: true });
  r.p.money = 12; const c = r.save();
  await Promise.all([a, b, c]); d.st.delay = false;
  const ev = d.st.events.join(",");
  ok(/^start\d+,end\d+(,start\d+,end\d+)*$/.test(ev), "ทุก batch เริ่ม-จบทีละอัน ไม่ซ้อน", ev);
  ok(dump(d.q, "u6") === await referenceDump(r.p, "u6") && d.q<{ money: number }>("SELECT money FROM characters WHERE user_id = 'u6'")[0].money === 12, "ผลสุดท้าย = สถานะล่าสุด");
}

// ---------- 5) ตัวเก่าถูกเตะ-เข้าใหม่ (ผ่าน MapRoom.fetch จริง) ----------
group("ตัวเก่าถูกเตะ-เข้าใหม่: สิ่งที่เปลี่ยนหลังรอบบันทึกล่าสุดต้องไม่หาย");
{
  class FakeWs { sent: unknown[] = []; attach: unknown = null; closed = false; send(s: string) { this.sent.push(s); } serializeAttachment(a: unknown) { this.attach = a; } deserializeAttachment() { return this.attach; } close() { this.closed = true; } }
  (globalThis as Record<string, unknown>).WebSocketPair = class { 0 = new FakeWs(); 1 = new FakeWs(); };
  (globalThis as Record<string, unknown>).Response = class { constructor(public body: unknown, public init: unknown) {} };
  const d = makeDb(); seedChar(d.db, "uk");
  // ชื่อใน D1 ต้องตรงกับตัวที่เข้าเล่น (n-uk · ASCII เพราะ header ต้องเป็น ByteString): save-guard ใน MapRoom.save ข้ามบันทึกเมื่อชื่อใน D1 ≠ ตัวที่เล่นอยู่ (กันทับตัวละครอื่นของบัญชีเดียวกัน)
  d.db.prepare("UPDATE characters SET name = 'n-uk' WHERE user_id = 'uk'").run();
  const room = new MapRoom({ getWebSockets: () => [], acceptWebSocket() {} } as never, { DB: d.d1, CHAT_HUB: CHAT } as never) as unknown as Record<string, any>;
  room.ensureLoop = () => {};
  const map = getMap("ban-pak-ao");
  const join = async () => {
    const ch = { userId: "uk", name: "n-uk", level: 20, exp: 0, x: map.spawn.x, y: map.spawn.y, look: { gender: "male", hair: "black", eyes: "brown" }, inv: [], money: 0, stats: newStats(), points: 0, quests: { active: {}, done: [] }, equip: {}, map: "ban-pak-ao" };
    await room.fetch(new Request("http://x/ws", { headers: { "X-Character": J(ch) } }));
    return [...room.players.values()].find((x: Record<string, any>) => x.userId === "uk") as Record<string, any>;
  };
  const p1 = await join();
  ok(p1 && p1.saved === null && p1.nextHealAt === 0, "เข้าครั้งแรกจาก D1: ยังไม่มี snapshot (รอบแรกเขียนเต็ม)");
  await room.save([p1]);
  ok(p1.saved !== null, "หลัง save รอบแรก มี snapshot");
  p1.money += 50; p1.inv.set("potion_red", 3); mint(p1.items, "sickle", 1, genId); p1.quests.active.q103 = 2;   // เปลี่ยนหลังรอบล่าสุด (ยังไม่ save)
  const p2 = await join();                                     // เข้าซ้ำ → เตะตัวเก่า ยกสถานะสด
  ok(p2.id !== p1.id && room.players.size === 1 && p2.money === 50 && p2.inv.get("potion_red") === 3, "ตัวใหม่ได้สถานะสดของตัวเก่า");
  ok(p2.saved === null && p2.nextHealAt === 0, "ตัวใหม่: snapshot = null (ไม่ยก/ไม่สร้างจากสถานะสด) → รอบแรกเขียนเต็ม");
  await room.save([p2]);
  ok(d.q<{ money: number }>("SELECT money FROM characters WHERE user_id = 'uk'")[0].money === 50 && q1(d, "uk", "potion_red") === 3 && d.q("SELECT id FROM item_instances WHERE owner_id = 'uk'").length === 1, "ที่เปลี่ยนหลังรอบล่าสุด ถูกบันทึกโดยตัวใหม่ครบ (เงิน กอง อุปกรณ์)");
  // ตัวควบคุม (จำลองบั๊ก): ถ้า snapshot ของตัวใหม่ถูกสร้างจากสถานะสดที่ยกมา → ไม่เขียนอะไร → ของหาย — นี่คือเหตุที่ต้อง null
  const d2 = makeDb(); seedChar(d2.db, "uk");
  const rr = makeRoom(d2.d1, "uk", [], [["potion_red", 1]]); await rr.save(); rr.p.inv.set("potion_red", 9); rr.p.money = 99;
  rr.p.saved = snapshotOf(rr.p as never); await rr.save();
  ok(q1(d2, "uk", "potion_red") === 1, "ตัวควบคุม: snapshot จากสถานะสด = ข้อมูลหายจริง (พิสูจน์ว่าการตั้ง null จำเป็น)");
}

// ---------- 6) ซ่อมตัวเอง ทุก ~30 นาที ----------
group("ซ่อมตัวเอง: ถึงรอบ → เขียนเต็ม (ไม่ใช้ snapshot) ซ่อม DB ที่เพี้ยน · ยังไม่ถึงรอบ → ไม่ซ่อม");
{
  ok(HEAL_EVERY_MS === 21_600_000, "รอบซ่อม = 6 ชั่วโมง");
  const d = makeDb(); seedChar(d.db, "u7");
  const items: ItemInst[] = []; mint(items, "sickle", 1, genId); equipInst(items, "sickle");
  const r = makeRoom(d.d1, "u7", items, [["potion_red", 5], ["crab_claw", 2]]);
  await r.save();
  ok(r.p.nextHealAt > Date.now() + HEAL_EVERY_MS - 5000 && r.p.nextHealAt <= Date.now() + HEAL_EVERY_MS, "หลังเขียนเต็ม ตั้งเวลาซ่อมครั้งถัดไป +6 ชั่วโมง");
  d.db.exec("DELETE FROM inventory WHERE user_id = 'u7'; UPDATE item_instances SET slot = NULL;");   // จำลอง snapshot ผิดกับ DB (ความเสียหายที่เทสต์ไม่เจอ)
  r.p.money += 1; await r.save();
  ok(q1(d, "u7", "potion_red") === null, "ยังไม่ถึงรอบ: diff ไม่ซ่อมสิ่งที่ไม่ได้เปลี่ยน (พฤติกรรมที่ตั้งใจ)");
  r.p.nextHealAt = Date.now() - 1; await r.save();
  ok(lastBatch(d).statements >= 5 && dump(d.q, "u7") === await referenceDump(r.p, "u7"), "ถึงรอบ: เขียนเต็ม → DB กลับถูกต้องทั้งหมด", lastBatch(d));
  ok(r.p.nextHealAt > Date.now() + HEAL_EVERY_MS - 5000, "ตั้งรอบซ่อมถัดไป");
}

// ---------- 7) แผนล้วน ----------
group("planSave: สถานะเดิม = ไม่มีคำสั่ง · gear_v 0 / ไม่มี snapshot = เต็ม");
{
  const d = makeDb();
  const items: ItemInst[] = []; mint(items, "sickle", 2, genId); equipInst(items, "sickle");
  const p = makeRoom(d.d1, "u8", items, [["potion_red", 3]]).p as never;
  const full = planSave(d.d1, p, null, "full", 1);
  ok(full.mode === "full" && full.stmts.length >= 1 + 1 + 1 + 2, "ไม่มี snapshot → full", full.stmts.length);
  const same = planSave(d.d1, p, snapshotOf(p), "diff", 1);
  ok(same.mode === "diff" && same.stmts.length === 0, "snapshot ตรงกับสถานะ → 0 คำสั่ง");
  const legacy = planSave(d.d1, { ...(p as object), gearV: 0 } as never, snapshotOf(p), "diff", 1);
  ok(legacy.mode === "full", "gear_v = 0 → full เสมอ (ล้างอุปกรณ์เดิม)");
  ok(planSave(d.d1, p, snapshotOf(p), "full", 1).mode === "full", "ขอ full → full");
  ok(planSave(d.d1, p, snapshotOf(p), "diff", 1).stmts.every((s) => (s as unknown as { params: unknown[] }).params.length <= D1_MAX_VARS), "ทุกคำสั่งไม่เกิน 100 ตัวแปร");
}

// ---------- 8) log dev-only (rows_written) ----------
group("log dev-only: ปิดเป็นค่าเริ่มต้น · เปิดด้วย DEBUG_SAVE_STATS · DEBUG_SAVE_FULL = เขียนเต็มทุกรอบ");
{
  const lines: string[] = []; const origLog = console.log;
  console.log = (...a: unknown[]) => { if (String(a[0]).includes("[save-stats]")) lines.push(String(a[1])); else origLog(...a); };
  const d = makeDb(); seedChar(d.db, "u9");
  const r = makeRoom(d.d1, "u9", [], [["potion_red", 2], ["crab_claw", 1]]);
  await r.save(); r.p.money += 5; await r.save();
  ok(lines.length === 0, "ไม่ตั้ง DEBUG_SAVE_STATS: ไม่พิมพ์อะไร (production)");
  (r.room.env as Record<string, unknown>).DEBUG_SAVE_STATS = "1";
  r.p.money += 5; await r.save();
  const o = JSON.parse(lines[lines.length - 1] ?? "{}");
  ok(lines.length === 1 && o.players === 1 && o.diff === 1 && o.full === 0 && o.statements === 1 && o.rows_written === 1, "ตั้ง DEBUG_SAVE_STATS: พิมพ์ players/full/diff/statements/rows_written ต่อ batch", o);
  (r.room.env as Record<string, unknown>).DEBUG_SAVE_FULL = "1";
  r.p.money += 5; await r.save(); await r.save();
  const f = JSON.parse(lines[lines.length - 1]);
  ok(lines.length === 3 && f.full === 1 && f.statements >= 3 && f.rows_written >= 3 && f.rows_written <= f.statements, "DEBUG_SAVE_FULL: เขียนเต็มทุกรอบแม้ไม่เปลี่ยน", f);
  delete (r.room.env as Record<string, unknown>).DEBUG_SAVE_FULL;
  const real = d.d1.batch.bind(d.d1); (d.d1 as unknown as { batch: unknown }).batch = async (s: unknown[]) => { await real(s); return [{}]; };
  r.p.money += 1; await r.save();
  ok(JSON.parse(lines[lines.length - 1]).rows_written === "unavailable", "ไม่มี meta.rows_written → พิมพ์ unavailable (ไม่เดา)");
  console.log = origLog;
}

console.error = origErr;
console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
