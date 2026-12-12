// เทสต์ชุดมือใหม่ T0 + NPC สนับสนุนมือใหม่ (shared/starterKit.ts) และเทียร์ใหม่ T1–T10 (shared/gearTiers.ts) — D1 จำลอง node:sqlite + migrations (ไม่แตะฐานข้อมูลของเกม)
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { derive, newStats } from "../shared/game";
import { EQUIP, gearOf, setsOf } from "../shared/equipment";
import { equipOf, type ItemInst } from "../server/src/gearStore";
import { ITEMS } from "../shared/items";
import { NPCS, QUESTS } from "../shared/quests";
import { offerable } from "../shared/questAuto";
import { STARTER_GEAR, STARTER_MONEY, STARTER_NEXT_QUEST, STARTER_NPC, STARTER_QUEST } from "../shared/starterKit";
import { forgeTier } from "../shared/forgeConfig";
import { sellable } from "../shared/marketConfig";
import { tierOf } from "../shared/enhanceConfig";
import { newTiersOfMap, tierShares } from "../shared/gearTiers";
import { dropLevelFloor, mapDropLevelCap, tierDropPlan } from "../shared/gearDrops";
import { STAT_ROWS } from "../shared/equipment";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
type S = { sql: string; params: unknown[]; bind: (...v: unknown[]) => S; all: <T>() => Promise<{ results: T[] }>; first: <T>() => Promise<T | null> };
function makeDb(withMall: boolean) {
  const db = new DatabaseSync(":memory:");
  for (const f of readdirSync("migrations").filter((x) => x.endsWith(".sql") && (withMall || !(x.startsWith("0024") || x.startsWith("0043")))).sort()) db.exec(readFileSync(`migrations/${f}`, "utf8"));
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
const seed = (db: DatabaseSync, uid: string, gold: number) => {
  db.prepare("INSERT INTO characters (user_id, name, level, exp, map, x, y, gender, hair, eyes, str, agi, vit, int, dex, luk, stat_points, created_at, updated_at, equip, money, \"class\") VALUES (?, ?, 10, 0, 'ban-pak-ao', 5, 5, 'male', 'black', 'brown', 5, 5, 5, 5, 5, 5, 0, 0, 0, '{}', 0, NULL)").run(uid, "ชื่อ" + uid);
  db.prepare("UPDATE characters SET gold = ? WHERE user_id = ?").run(gold, uid);
};
async function mkRoom(d1: unknown, uid: string) {
  const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: d1, CHAT_HUB: { idFromName: () => "w", get: () => new Proxy({}, { get: () => () => Promise.resolve() }) } } as never) as unknown as Record<string, any>;
  room.map = getMap("nakhon-suwan");   // NPC เมือง (ครู ช่าง แม่ค้ายา มือใหม่) ย้ายมานครสุวรรณ 2026-10-20
  const log: Record<string, any>[] = [];
  const id = "p1";
  const ws = { send: (s: string) => log.push(JSON.parse(s)), deserializeAttachment: () => ({ id }), close: () => {} };
  const items: ItemInst[] = [];
  const st = newStats(), gear = gearOf(equipOf(items), {}), der = derive(10, st, gear);
  const p: Record<string, any> = {
    id, kind: "player", name: "ชื่อ" + uid, userId: uid, x: 5, y: 5, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp, level: 10, dead: false,
    ws, der, st: { ...st }, points: 0, gear, money: 0, quests: { active: {}, done: [] }, inv: new Map(), equip: equipOf(items), items, gearV: 1, gearRemoved: new Set(),
    exp: 0, path: [], target: null, auto: false, skillReady: {}, skill: null, mapId: "nakhon-suwan", cls: null, party: null, dashEndAt: 0,
  };
  room.players.set(id, p);
  await room.mallWelcome(p);
  const send = async (m: unknown) => { log.length = 0; await room.webSocketMessage(ws, JSON.stringify(m)); await new Promise((r) => setTimeout(r, 5)); };
  return { room, p, log, send };
}

// ---------- เทียร์ใหม่ (ฟังก์ชันล้วน) ----------
const GEAR_LV = [10, 25, 45, 70, 100, 125, 150, 175, 200, 200], ACC_LV = [15, 30, 50, 75, 105, 130, 155, 180, 200, 200];
const OLD_TO_NEW = (o: number) => (o <= 24 ? Math.ceil(o / 3) : o === 25 ? 9 : 10);
{
  let bad: string[] = [];
  for (let o = 1; o <= 26; o++) for (const id of [`armor_t${o}`, `wpn_muay_knuckle_t${o}`, `cloak_t${o}`]) {
    const d = EQUIP[id], n = OLD_TO_NEW(o);
    if (!d || d.tier !== `T${n}` || d.level !== GEAR_LV[n - 1] || d.set !== o) bad.push(`${id}:${d?.tier}/${d?.level}/${d?.set}`);
  }
  ok(!bad.length, "อุปกรณ์เทียร์เดิม T1–T26 → เทียร์ใหม่ T1–T10 + เลเวลตามสเปก + เซ็ต = ชุดเดิม", bad.slice(0, 5));
  bad = [];
  for (let o = 12; o <= 26; o++) { const d = EQUIP[`amulet_t${o}`], n = OLD_TO_NEW(o); if (!d || d.tier !== `T${n}` || d.level !== ACC_LV[n - 1]) bad.push(`amulet_t${o}:${d?.tier}/${d?.level}`); }
  ok(!bad.length, "ประดับ → เทียร์ใหม่ + เลเวลประดับตามสเปก (T5 = 105)", bad);
  ok(EQUIP.amulet_hi?.tier === "T1" && EQUIP.amulet_hi.level === 15 && EQUIP.bracelet_hi?.tier === "T2" && EQUIP.bracelet_hi.level === 30, "ประดับเกรดสูงชุดแรก: T1 Lv15 / T2 Lv30", [EQUIP.amulet_hi, EQUIP.bracelet_hi]);
  ok(EQUIP.armor_t1.def === EQUIP.armor_t3.def && EQUIP.wpn_gun_rifle_t4.atk === EQUIP.wpn_gun_rifle_t6.atk && EQUIP.amulet_t13.maxHp === EQUIP.amulet_t15.maxHp, "ชุดในเทียร์ใหม่เดียวกันค่าพลังเท่ากัน");
  const tiers = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((t) => EQUIP[Object.keys(EQUIP).find((k) => EQUIP[k].slot === "armor" && EQUIP[k].tier === `T${t}`)!].def ?? 0);
  ok(tiers.every((v, i) => i === 0 || v > tiers[i - 1]), "DEF เกราะเพิ่มขึ้นทุกเทียร์ T1 < T2 < … < T10", tiers);
  const s = setsOf({ armor: "armor_t1", head_top: "iron_helmet", shoes: "shoes_t3" });   // ชุด 1 · ชุด 2 · ชุด 3 อย่างละชิ้น (เทียร์ใหม่ T1 ทั้งหมด)
  ok(s.length === 0, "ชุดคนละเซ็ตในเทียร์ใหม่เดียวกันไม่นับรวมกัน", s);
  ok(setsOf({ armor: "armor_t5", head_top: "helm_t5" })[0]?.tier === 5, "เซ็ตยังนับตามชุดเดิม (ชุด 5 · 2 ชิ้น)");
  ok(tierOf("armor_t26") === "T10" && tierOf("armor_t5") === "T2" && forgeTier("armor_t13") === 5, "ตีบวก/หลอมใช้เทียร์ใหม่");
  ok(JSON.stringify(newTiersOfMap("ban-pak-ao")) === "[1,2,3]" && JSON.stringify(newTiersOfMap("peat")) === "[1,2,3,4,5,6]" && JSON.stringify(newTiersOfMap("naga-river")) === "[7,8,9]", "ตารางแมพ → เทียร์ตามสเปก (2026-10-19: T1–3 แมพ 1–5 · T4–6 แมพ 4–8 · T7–9 แมพ 9–12)");
  const sh = tierShares([1, 2, 3, 4]);
  ok(sh.get(1)! > sh.get(2)! && sh.get(2)! > sh.get(3)! && sh.get(3)! > sh.get(4)! && Math.abs([...sh.values()].reduce((a, b) => a + b, 0) - 1) < 1e-9, "เทียร์สูงดรอปยากขึ้น (สัดส่วนรวม 1)", [...sh]);
  const plan = tierDropPlan("emerald-cave", 60, false);
  // ภายหลัง (ผู้ใช้สั่ง 2026-10-21 shared/gearDrops.ts): เพดานเลเวลของดรอป = เลเวลมอนสูงสุดในแมพ + 5 และพื้น = เลเวลมอน − 20
  // → ถ้ำมรกต (มอนสูงสุด Lv57 เพดาน 62) ที่มอน Lv60 ได้เฉพาะชิ้นในเทียร์ T1–T6 ที่ใส่ได้ Lv40–62 (ประดับ T6 Lv130 เกินเพดานจึงไม่ดรอปแล้ว) ยังมีกลุ่มประดับ
  //   ประดับไม่มีชิ้นในช่วง Lv40–62 → ใช้เทียร์สูงสุดที่เหลือ (ข้อยกเว้นของพื้นเลเวลใน gearDrops.ts "ไม่เหลือเลย = ใช้เทียร์สูงสุดที่มี") จึงตรวจพื้นเฉพาะเสื้อ/อาวุธ
  const capOk = plan.every((p) => p.items.every((id) => STAT_ROWS[id].level <= mapDropLevelCap("emerald-cave") && (p.group === "acc" || STAT_ROWS[id].level >= dropLevelFloor(60))));
  ok(plan.every((p) => p.tier >= 1 && p.tier <= 6) && capOk && plan.some((p) => p.group === "acc") && plan.some((p) => p.group === "armor") && plan.some((p) => p.group === "weapon"), "แมพ 5 ดรอปในเทียร์ T1–T6 (2026-10-19 รอบ 2) เฉพาะชิ้นในเพดาน/พื้นเลเวล (2026-10-21) ครบ เสื้อ/อาวุธ/ประดับ", plan.map((p) => `${p.tier}${p.group}`));
}

// ---------- ชุดมือใหม่ T0 ----------
ok(STARTER_GEAR.length === 5 && STARTER_GEAR.some((g) => g.id === "t0_scarf" && g.slot === "garment") && STARTER_GEAR.every((g) => ITEMS[g.id]?.bound && EQUIP[g.id]?.tier === "T0" && EQUIP[g.id].level === 1 && EQUIP[g.id].cls === "all"), "T0 ทุกชิ้น: ผูกไอดี · Lv1 · ทุกอาชีพ");
ok(STARTER_GEAR.every((g) => forgeTier(g.id) === 0 && !sellable(g.id)) && setsOf({ armor: "t0_shirt", head_top: "t0_hat", shoes: "t0_shoes" }).length === 0, "T0 หลอม/อัพสี/ลงตลาดไม่ได้ · ไม่มีเซ็ต");
ok(!!NPCS[STARTER_NPC] && NPCS[STARTER_NPC].map === "nakhon-suwan", "NPC ชาวบ้าน (มือใหม่) อยู่นครสุวรรณ (ย้าย 2026-10-20)", NPCS[STARTER_NPC]);
{
  const { db, d1, q } = makeDb(true); seed(db, "u1", 0);
  const r = await mkRoom(d1, "u1");
  const n = NPCS[STARTER_NPC];
  r.p.x = n.x + 8; r.p.y = n.y;
  await r.send({ t: "starter_claim" });
  ok(!r.p.items.length && r.log.some((m) => m.t === "notice"), "ไกล NPC = รับไม่ได้");
  r.p.x = n.x; r.p.y = n.y + 1;
  r.room.openDialog(r.p, STARTER_NPC); await new Promise((res) => setTimeout(res, 5));
  ok(r.log.some((m) => m.t === "starter_ui" && m.claimed === false), "คุย NPC → หน้ารับของ (ยังไม่รับ)", r.log);
  await r.send({ t: "starter_claim" });
  const got = r.p.items.filter((i: ItemInst) => STARTER_GEAR.some((g) => g.id === i.item));
  ok(got.length === STARTER_GEAR.length && got.every((i: ItemInst) => i.enhance === 5 && !i.roll), "ได้ T0 ครบชุด (5 ชิ้นรวมผ้าคลุม) +5 ไม่มีออฟ", got);
  await new Promise((res) => setTimeout(res, 20));
  const sm = db.prepare("SELECT items FROM mail WHERE user_id = ? AND title LIKE 'ยาเริ่มต้น%'").get(r.p.userId) as { items: string } | undefined;
  ok(!r.p.inv.get("potion_red") && r.p.money === STARTER_MONEY && !!sm && JSON.stringify(JSON.parse(sm.items)) === JSON.stringify([{ item: "potion_red", qty: 500 }, { item: "potion_sky", qty: 500 }]), "ยาแดง/ยาฟ้าอย่างละ 500 ส่งทางจดหมาย (ไม่เข้ากระเป๋าตรง) · เบี้ย 1,000", [r.p.money, [...r.p.inv], sm]);
  ok(q<{ n: number }>("SELECT COUNT(*) AS n FROM mall_log WHERE user_id = 'u1' AND product = 'starter_kit'")[0].n === 1, "บันทึกสิทธิ์ใน mall_log");
  await r.send({ t: "starter_claim" });
  ok(r.p.items.length === STARTER_GEAR.length && r.p.money === STARTER_MONEY && r.log.some((m) => m.t === "starter_ui" && m.claimed === true), "กดซ้ำ = ไม่ได้ซ้ำ (ไอดีละครั้ง)");
  const r2 = await mkRoom(d1, "u1"); r2.p.x = n.x; r2.p.y = n.y + 1;
  await r2.send({ t: "starter_claim" });
  ok(!r2.p.items.length && r2.p.money === 0, "ตัวละครเดิม (created_at เดิม) ห้องใหม่ = รับซ้ำไม่ได้");
  // สร้างช่องใหม่ = ตัวละครใหม่ (created_at ใหม่) ในไอดีเดียวกัน → รับได้อีก 1 ครั้ง (ผู้ใช้สั่ง 2026-10-19 ตัวละครละครั้ง)
  db.prepare("UPDATE characters SET created_at = ? WHERE user_id = 'u1'").run(Date.now() + 60_000);
  const r3 = await mkRoom(d1, "u1"); r3.p.x = n.x; r3.p.y = n.y + 1;
  await r3.send({ t: "starter_claim" });
  ok(r3.p.items.length === STARTER_GEAR.length && r3.p.money === STARTER_MONEY, "ตัวละครใหม่ (ช่องใหม่) ในไอดีเดียวกัน = รับได้", [r3.p.items.length, r3.p.money]);
  await r3.send({ t: "starter_claim" });
  ok(r3.p.items.length === STARTER_GEAR.length && r3.p.money === STARTER_MONEY, "ตัวละครใหม่กดซ้ำ = ไม่ได้ซ้ำ");
{   // แถวแบบเดิม (ไอดีละครั้ง req = starter:<uid>): ตัวที่มีอยู่ก่อนรับ = รับแล้ว · ตัวที่สร้างหลังรับ = รับได้
  const { db, d1 } = makeDb(true); seed(db, "u9", 0);
  const n = NPCS[STARTER_NPC], T = 1_700_000_000_000;
  db.prepare("INSERT INTO mall_log (req, user_id, product, qty, gold, created_at) VALUES ('starter:u9', 'u9', 'starter_kit', 1, 0, ?)").run(T);
  db.prepare("UPDATE characters SET created_at = ? WHERE user_id = 'u9'").run(T - 1000);
  const a = await mkRoom(d1, "u9"); a.p.x = n.x; a.p.y = n.y + 1;
  a.room.openDialog(a.p, STARTER_NPC); await new Promise((res) => setTimeout(res, 5));
  ok(a.log.some((m) => m.t === "starter_ui" && m.claimed === true), "แถวเดิม: ตัวที่สร้างก่อนรับ = หน้า NPC บอกรับแล้ว", a.log);
  await a.send({ t: "starter_claim" });
  ok(!a.p.items.length, "แถวเดิม: ตัวที่สร้างก่อนรับ = รับซ้ำไม่ได้");
  db.prepare("UPDATE characters SET created_at = ? WHERE user_id = 'u9'").run(T + 1000);
  const b = await mkRoom(d1, "u9"); b.p.x = n.x; b.p.y = n.y + 1;
  await b.send({ t: "starter_claim" });
  ok(b.p.items.length === STARTER_GEAR.length, "แถวเดิม: ตัวที่สร้างหลังรับ = รับได้");
}
  const inst = got[0] as ItemInst;
  await r.send({ t: "discard", item: inst.item, inst: inst.id });
  ok(!r.p.items.includes(inst), "ทิ้ง T0 ได้ (ผู้ใช้สั่ง 2026-10-20)");
  await r.send({ t: "enhance", reqId: "e1", inst: inst.id });
  ok(inst.enhance === 5 && r.log.some((m) => m.t === "enhance_error"), "ตีบวก T0 ไม่ได้ (คง +5)");
}
// ---------- เควสมือใหม่ "ของฝากจากชาวบ้าน" (q100) → เควสปูนา (q101) · ผู้ใช้สั่ง 2026-10-20 ----------
{
  const { db, d1 } = makeDb(true); seed(db, "u7", 0);
  const n = NPCS[STARTER_NPC];
  ok(n.name === "ชาวบ้าน", "NPC มือใหม่ชื่อ ชาวบ้าน", n.name);
  ok(QUESTS[STARTER_QUEST]?.type === "talk" && QUESTS[STARTER_QUEST].target === STARTER_NPC && QUESTS[STARTER_QUEST].autoOffer && QUESTS[STARTER_QUEST].offerWhen?.map === "nakhon-suwan", "q100: เควสคุยกับชาวบ้าน เด้งเองที่นครสุวรรณ");
  ok(QUESTS[STARTER_NEXT_QUEST]?.requires.includes(STARTER_QUEST) && QUESTS[STARTER_NEXT_QUEST].autoAccept === true, "q101 (ปูนา) ต่อจาก q100 รับให้ทันที");
  const r = await mkRoom(d1, "u7"); r.p.level = 1; r.p.x = n.x; r.p.y = n.y + 1;
  r.log.length = 0; r.room.questOffers(r.p);
  ok(r.log.some((m) => m.t === "quest_offer" && m.id === STARTER_QUEST), "ตัวใหม่: ได้เควสไปหาชาวบ้าน", r.log);
  r.p.quests.active[STARTER_QUEST] = 0;
  r.log.length = 0; r.room.openDialog(r.p, STARTER_NPC); await new Promise((res) => setTimeout(res, 5));
  ok(r.log.some((m) => m.t === "starter_ui" && m.claimed === false) && STARTER_QUEST in r.p.quests.active, "คุยกับชาวบ้าน (ยังไม่รับของ) → การ์ดรับของ · เควสยังไม่ส่งจนกดรับ", r.log);
  await r.send({ t: "starter_claim" });
  const rw = r.log.find((m) => m.t === "quest_reward" && m.id === STARTER_QUEST);
  ok(r.p.quests.done.includes(STARTER_QUEST) && !!rw && JSON.stringify(rw.next) === JSON.stringify([STARTER_NEXT_QUEST]) && STARTER_NEXT_QUEST in r.p.quests.active, "กดรับของ = ส่งเควส + รับเควสปูนาต่อทันที", rw);
  ok(r.p.items.length === STARTER_GEAR.length && r.log.some((m) => m.t === "starter_ui" && m.got === true), "ได้ชุดมือใหม่ครบ + starter_ui got (การ์ดเล่นแอนิเมชันรับ)");
  // ตัวที่รับของไปแล้วแต่ยังมีเควสค้าง: คุยกับชาวบ้าน = ส่งเควสเลย
  db.prepare("UPDATE characters SET created_at = created_at WHERE user_id = 'u7'").run();
  const r2 = await mkRoom(d1, "u7"); r2.p.x = n.x; r2.p.y = n.y + 1; r2.p.quests.active[STARTER_QUEST] = 0;
  r2.room.openDialog(r2.p, STARTER_NPC); await new Promise((res) => setTimeout(res, 5));
  ok(r2.p.quests.done.includes(STARTER_QUEST) && STARTER_NEXT_QUEST in r2.p.quests.active && r2.p.items.length === 0, "รับของไปแล้ว + มีเควสค้าง → คุยแล้วส่งเควส ไปเควสปูนา (ไม่ได้ของซ้ำ)");
  // ยังไม่ได้กดรับเควส q100 (ปิดหน้าเสนอ/ไปหา NPC ก่อน) แล้วกดรับชุด: ส่งเควสให้ + เควสปูนาขึ้นต่อ (ผู้ใช้แจ้ง 2026-11-01)
  const r3 = await mkRoom(d1, "u8"); r3.p.level = 1; r3.p.x = n.x; r3.p.y = n.y + 1;
  ok(!(STARTER_QUEST in r3.p.quests.active), "ตัวใหม่ยังไม่ได้รับเควส q100");
  await r3.send({ t: "starter_claim" });
  ok(r3.p.items.length === STARTER_GEAR.length && r3.p.quests.done.includes(STARTER_QUEST) && STARTER_NEXT_QUEST in r3.p.quests.active, "รับชุดโดยไม่ได้รับเควส → ส่งเควส q100 + ได้เควสปูนาต่อ", r3.p.quests);
  // ตัวเก่าที่ทำเควสปูนาแล้ว: เข้าเกมแล้วไม่เห็นเควสไปหาชาวบ้าน
  const lg = { active: {}, done: [STARTER_NEXT_QUEST] as string[] };
  ok(!offerable(QUESTS[STARTER_QUEST], 1, { active: {}, done: [STARTER_QUEST] }, "nakhon-suwan") && offerable(QUESTS[STARTER_QUEST], 1, { active: {}, done: [] }, "nakhon-suwan"), "offerable: ทำแล้ว = ไม่เสนอ · ยังไม่ทำ = เสนอ", lg);
}
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
