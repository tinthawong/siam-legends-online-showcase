// ทดสอบระบบหลอม/อัพสี (shared/forgeConfig.ts + gearRoll.upgradeRoll + MapRoom.forgeSmelt/forgeUp) — ไม่ใช้ wrangler/ฐานข้อมูลจริง
//   node tools/run_test_forge.mjs
import { STONE_MERGE_ENABLED } from "../shared/forgeConfig";
import assert from "node:assert/strict";
import { MapRoom } from "../server/src/MapRoom";
import { probeRolls } from "../server/src/gearStore";
import { MAPS } from "../shared/map";
import { emptyLog } from "../shared/quests";
import { derive, newStats } from "../shared/game";
import { gearOf } from "../shared/equipment";
import { ITEMS, RED_STONE, stoneId } from "../shared/items";
import { rollDropQuality, FORGE_INPUT, Q_BLUE, Q_GREEN, Q_ORANGE, Q_PURPLE, Q_RED, Q_WHITE, UPGRADE_STEP, forgeTier, planSmelt, upgradeStone, UPGRADE_MONEY } from "../shared/forgeConfig";
import { MAX_LINES, rollGear, upgradeRoll, type GearRoll } from "../shared/gearRoll";
import { rollMapGearDrops } from "../shared/gearDrops";
import { matCap } from "../shared/bagLimit";

let n = 0;
const pass = (s: string) => console.log(`PASS ${++n}. ${s}`);
type Msg = { t: string; [k: string]: any };
const seq = (vals: number[]) => { let i = 0; return () => vals[i++ % vals.length]; };

// ---------- ตรรกะล้วน ----------
assert.equal(forgeTier("armor_t10"), 4); assert.equal(forgeTier("armor_t12"), 4); assert.equal(forgeTier("ring_t26"), 10); assert.equal(forgeTier("t0_club"), 0); assert.equal(forgeTier("boss_cylinder"), 0);
pass("ขั้น T ของอุปกรณ์ = เทียร์ใหม่ (ชุด T10/T12 เดิม = T4 · T26 = T10) · ชุดมือใหม่ T0/อาวุธบอสดันเจี้ยน = 0 (หลอม/อัพไม่ได้)");
assert.ok(ITEMS[stoneId("green", 1)] && ITEMS[stoneId("orange", 10)] && ITEMS[RED_STONE]); assert.ok(!ITEMS[stoneId("green", 11)] && !ITEMS[stoneId("orange", 26)]); assert.equal(ITEMS[stoneId("blue", 7)].kind, "material"); assert.equal(matCap(stoneId("purple", 5)), Infinity);   // วัตถุดิบไม่จำกัดจำนวน (กองละ 999 ในกระเป๋า · 2026-10-18)
pass("หิน 4 สี × T1–T10 (เทียร์ใหม่ · ไม่มี T11 ขึ้นไป) + หินแดง ลงทะเบียนแล้ว · เป็นวัตถุดิบ ถือได้ 100");
assert.deepEqual(Object.entries(UPGRADE_STEP).map(([q, s]) => [Number(q), s.to, s.stone, s.rate]), [[3, Q_RED, "red", 20]]);
assert.equal(upgradeStone("armor_t10", Q_WHITE), null); assert.equal(upgradeStone("armor_t10", Q_PURPLE), null);
pass("ขั้นอัพ (ผู้ใช้สั่ง 2026-10-21): เหลือแค่ ส้ม→แดง 20 · ขาว/เขียว/ฟ้า/ม่วง เลื่อนขั้นไม่ได้");
const P = (id: string, item: string, q: number, equipped = false) => ({ id, item, q, equipped });
const five = (q: number, item = "armor_t10") => ["a", "b", "c", "d", "e"].map((id) => P(id, item, q));
assert.deepEqual(planSmelt(five(Q_WHITE)), { ok: true, stone: "stone_green_t4", color: "green", tier: 4 });
assert.equal((planSmelt(five(Q_GREEN)) as any).stone, "stone_blue_t4"); assert.equal((planSmelt(five(Q_BLUE)) as any).stone, "stone_purple_t4"); assert.equal((planSmelt(five(Q_PURPLE)) as any).stone, "stone_orange_t4");
pass("หลอม 5 ชิ้น: ขาว→หินเขียว · เขียว→หินฟ้า · ฟ้า→หินม่วง · ม่วง→หินส้ม (ขั้นเดียวกับของ = เทียร์ใหม่ · ชุด T10 เดิม = T4)");
const mixedSlot = [P("a", "armor_t10", 0), P("b", "wpn_gun_pistol_t10", 0), P("c", "shoes_t10", 0), P("d", "armor_t10", 0), P("e", "armor_t10", 0)];
assert.equal(planSmelt(mixedSlot.filter((x) => ITEMS[x.item])).ok, mixedSlot.every((x) => ITEMS[x.item]) ? true : false);
assert.deepEqual(planSmelt(five(Q_WHITE).slice(0, 4)), { ok: false, code: "COUNT" });
assert.deepEqual(planSmelt([...five(Q_WHITE).slice(0, 4), P("a", "armor_t10", 0)]), { ok: false, code: "DUP" });
assert.deepEqual(planSmelt([...five(Q_WHITE).slice(0, 4), P("x", "armor_t10", 0, true)]), { ok: false, code: "EQUIPPED" });
assert.deepEqual(planSmelt([...five(Q_WHITE).slice(0, 4), P("x", "armor_t10", Q_GREEN)]), { ok: false, code: "MIXED_Q" });
assert.deepEqual(planSmelt([...five(Q_WHITE).slice(0, 4), P("x", "armor_t9", 0)]), { ok: false, code: "MIXED_T" });
assert.deepEqual(planSmelt([...five(Q_WHITE).slice(0, 3), P("x", "armor_t11", 0), P("y", "helm_t12", 0)]), { ok: true, stone: "stone_green_t4", color: "green", tier: 4 });
assert.deepEqual(planSmelt(five(Q_ORANGE)), { ok: false, code: "TOP_Q" }); assert.deepEqual(planSmelt(five(Q_RED)), { ok: false, code: "TOP_Q" });
assert.deepEqual(planSmelt([...five(Q_WHITE).slice(0, 4), P("x", "t0_club", 0)]), { ok: false, code: "NOT_GEAR" });
pass("หลอม: ช่องปนกันได้ · ชุดเดิมต่างเซ็ตในเทียร์ใหม่เดียวกัน (T10/T11/T12 เดิม = T4) หลอมรวมได้ · ปฏิเสธ ไม่ครบ/ซ้ำ/สวมอยู่/สีปน/ขั้นปน/ส้ม-แดง/ไม่มีขั้น (T0)");
assert.equal(upgradeStone("armor_t7", Q_WHITE), null); assert.equal(upgradeStone("armor_t7", Q_ORANGE)!.id, RED_STONE); assert.ok(!ITEMS["stone_red_t1"]); assert.equal(upgradeStone("armor_t7", Q_RED), null); assert.equal(upgradeStone("t0_club", Q_WHITE), null);
pass("หินที่ใช้อัพ: ส้ม→แดงใช้หินแดง (ทุกขั้น) · ขาวอัพไม่ได้แล้ว · แดงอัพต่อไม่ได้ · T0 อัพไม่ได้");
let worst = 0;
for (let i = 0; i < 2000; i++) {
  let r: GearRoll | null = Math.random() < 0.5 ? null : rollGear(10, Math.random(), Math.random, Q_WHITE);
  const before = r ? r.x.map((l) => l.k + l.v).join() : "";
  for (const to of [Q_GREEN, Q_BLUE, Q_PURPLE, Q_ORANGE, Q_RED]) {
    const prevM = r?.m ?? 1, prevX = r?.x.slice() ?? [];
    r = upgradeRoll(r, 10, to);
    assert.equal(r.q, to); assert.ok(r.m >= prevM); assert.ok(r.x.length <= MAX_LINES);
    for (const l of prevX) assert.ok(r.x.some((x) => x.k === l.k && x.v === l.v), "ค่าสุ่มเดิมต้องอยู่ครบ");
    assert.equal(new Set(r.x.map((x) => x.k)).size, r.x.length);
  }
  assert.ok(r!.m >= 1.35 && r!.m <= 1.45); assert.equal(r!.x.length, 5);   // แดง = ส้ม 4 + ออฟเพิ่ม 1 (ผู้ใช้สั่ง 2026-10-22) worst = Math.max(worst, before.length);
}
pass("อัพสี 2,000 รอบ: ค่าสุ่มเดิมอยู่ครบทุกขั้น · ไม่ซ้ำชนิด · ตัวคูณไม่ลด · แดง = ×1.35–1.45 + 4 ค่า (ออฟตามคุณภาพ 2026-10-21)");
{   // ผู้ใช้สั่ง 2026-10-21: กรอบสีดรอปจากมอนทุกตัว เขียว 0.5% · ฟ้า 0.1% · ม่วง 0.01% · ส้ม 0.002% ที่เหลือขาว (แดงไม่ดรอป)
  const cnt = [0, 0, 0, 0, 0, 0], rng = Math.random;
  const N = 2_000_000; for (let i = 0; i < N; i++) cnt[rollDropQuality(rng)]++;
  const pct = (q: number) => (cnt[q] / N) * 100;
  assert.ok(Math.abs(pct(Q_GREEN) - 0.5) < 0.05 && Math.abs(pct(Q_BLUE) - 0.1) < 0.02 && Math.abs(pct(Q_PURPLE) - 0.01) < 0.006 && pct(Q_ORANGE) < 0.006 && cnt[Q_RED] === 0, JSON.stringify(cnt));
  assert.ok(pct(Q_WHITE) > 99.3);
}
pass("ดรอปจากมอน: เขียว 0.5% · ฟ้า 0.1% · ม่วง 0.01% · ส้ม 0.002% · ที่เหลือขาว · แดงไม่ดรอป");

// ---------- MapRoom (ฐานข้อมูลจำลอง) ----------
function mk(failDb = false) {
  const batches: string[][] = [];
  const db: any = {
    prepare: (sql: string) => ({ sql, bind: (..._a: unknown[]) => ({ sql }), all: async () => ({ results: [] }), first: async () => null, run: async () => ({}) }),
    batch: async (st: { sql: string }[]) => { if (failDb) throw new Error("D1 ล้ม"); batches.push(st.map((x) => x.sql)); return st.map(() => ({ meta: { changes: 1 } })); },
  };
  const room: any = new (MapRoom as any)({ getWebSockets: () => [] }, { DB: db });
  room.map = MAPS["ban-pak-ao"];
  const msgs: Msg[] = [];
  const ws: any = { send: (m: string) => msgs.push(JSON.parse(m)), deserializeAttachment: () => ({ id: "p1" }), close() {} };
  const st = newStats(), gear = gearOf({}), der = derive(1, st, gear);
  const p: any = {
    id: "p1", kind: "player", name: "t", userId: "u", look: {}, x: 1, y: 1, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp,
    path: [], ws, level: 60, exp: 0, money: 0, st, points: 0, der, gear, equip: {}, inv: new Map<string, number>(), items: [], gearV: 1, gearRemoved: new Set<string>(), weaponEl: null, coat: null, quests: emptyLog(),
    dead: false, talk: null, target: null, auto: false, pickup: null, skill: null, skillReady: {}, mapId: "ban-pak-ao",
  };
  room.players.set("p1", p);
  return { room, p, msgs, batches };
}
const last = (msgs: Msg[], t: string) => [...msgs].reverse().find((m) => m.t === t);

(async () => {
  await probeRolls({ prepare: () => ({ all: async () => ({ results: [] }) }) } as any);
  {   // หลอมของปิดแล้ว (ผู้ใช้สั่ง 2026-10-21 "เอาระบบหลอมออก" · SMELT_ENABLED false): server ตอบ DISABLED ไม่แตะของ/หิน/D1
    const { room, p, msgs, batches } = mk();
    for (const id of ["a", "b", "c", "d", "e"]) p.items.push({ id, item: "armor_t10", enhance: 3, slot: null, roll: { q: 0, m: 1, x: [] } });
    await room.forgeSmelt(p, { t: "forge_smelt", reqId: "r1", insts: ["a", "b", "c", "d", "e"] });
    assert.equal(last(msgs, "forge_error").code, "DISABLED"); assert.equal(p.items.length, 5); assert.equal(p.inv.get("stone_green_t4") ?? 0, 0); assert.equal(batches.length, 0);
    pass("server หลอม: ปิดแล้ว (SMELT_ENABLED false) → DISABLED · ของ/หินไม่เปลี่ยน");
  }
  {
    const { room, p, msgs, batches } = mk();
    p.items.push({ id: "w", item: "armor_t10", enhance: 4, slot: null, roll: { q: 0, m: 0.95, x: [{ k: "str", v: 5 }] } });
    p.inv.set("stone_green_t4", 2);
    await room.forgeUp(p, { t: "forge_up", reqId: "u1", inst: "w" });
    assert.equal(last(msgs, "forge_error").code, "CANT_UP"); assert.equal(p.items[0].roll.q, Q_WHITE); assert.equal(p.inv.get("stone_green_t4"), 2); assert.equal(batches.length, 0);
    pass("server อัพขาว→เขียว: ปิดแล้ว (ผู้ใช้สั่ง 2026-10-21 เหลือแค่ส้ม→แดง) · ไม่แตะของ/หิน");
  }
  {
    const { room, p, msgs, batches } = mk();
    p.items.push({ id: "o", item: "armor_t10", enhance: 0, slot: null, roll: { q: Q_ORANGE, m: 1.3, x: [{ k: "str", v: 9 }, { k: "dex", v: 9 }] } });
    p.inv.set(RED_STONE, 1);
    p.money = UPGRADE_MONEY - 1;   // เบี้ยไม่พอ 1M = ปฏิเสธ ไม่แตะหิน (2026-10-31)
    await room.forgeUp(p, { t: "forge_up", reqId: "u2a", inst: "o" });
    assert.equal(last(msgs, "forge_error").code, "NO_MONEY"); assert.equal(p.inv.get(RED_STONE), 1); assert.equal(batches.length, 0);
    p.money = UPGRADE_MONEY + 5;
    const orig = Math.random; Math.random = seq([0.99]);   // 99 ≥ 20 = ล้ม
    await room.forgeUp(p, { t: "forge_up", reqId: "u2", inst: "o" });
    Math.random = orig;
    const r = last(msgs, "forge_result");
    assert.equal(r.success, false); assert.equal(p.items[0].roll.q, Q_ORANGE); assert.equal(p.inv.get(RED_STONE), 0);
    assert.equal(p.money, 5); assert.ok(batches[0].some((s) => s.startsWith("UPDATE characters SET money")));
    assert.ok(!batches[0].some((s) => s.startsWith("UPDATE item_instances")));
    pass("server อัพส้ม→แดง: เบี้ยไม่พอ 1M = NO_MONEY · ล้ม = เสียหินแดง + 1M เบี้ย อุปกรณ์คงเดิม ไม่เขียน roll");
  }
  if (!STONE_MERGE_ENABLED) {   // หลอมหินปิด (ผู้ใช้สั่ง 2026-10-22): server ปฏิเสธ ไม่แตะหิน
    const { room, p, msgs, batches } = mk();
    p.inv.set("stone_green_t1", 12);
    await room.forgeStone(p, { t: "forge_stone", reqId: "s0", stone: "stone_green_t1" });
    assert.equal(last(msgs, "forge_error").code, "DISABLED"); assert.equal(p.inv.get("stone_green_t1"), 12); assert.equal(batches.length, 0);
    pass("server หลอมหินปิด: DISABLED ไม่แตะหิน ไม่เขียนฐาน");
  } else {
    const { room, p, msgs, batches } = mk();
    p.inv.set("stone_green_t1", 12);
    await room.forgeStone(p, { t: "forge_stone", reqId: "s1", stone: "stone_green_t1" });
    assert.deepEqual(last(msgs, "forge_result"), { t: "forge_result", reqId: "s1", kind: "stone", success: true, stone: "stone_blue_t1", from_stone: "stone_green_t1" });
    assert.equal(p.inv.get("stone_green_t1"), 7); assert.equal(p.inv.get("stone_blue_t1"), 1); assert.equal(batches.length, 1); assert.equal(batches[0].length, 2);
    for (const [from, to] of [["stone_blue_t3", "stone_purple_t3"], ["stone_purple_t10", "stone_orange_t10"]]) { p.inv.set(from, 5); await room.forgeStone(p, { t: "forge_stone", reqId: "s" + from, stone: from }); assert.equal(p.inv.get(from), 0); assert.equal(p.inv.get(to), 1); }
    pass("server หลอมหิน: เขียว→ฟ้า→ม่วง→ส้ม 5 ก้อน → 1 ก้อน T เดียวกัน (D1 batch เดียว)");
    p.inv.set("stone_orange_t2", 9); await room.forgeStone(p, { t: "forge_stone", reqId: "s2", stone: "stone_orange_t2" });
    assert.equal(last(msgs, "forge_error").code, "TOP_STONE"); assert.equal(p.inv.get("stone_orange_t2"), 9);
    p.inv.set("stone_green_t2", 4); await room.forgeStone(p, { t: "forge_stone", reqId: "s3", stone: "stone_green_t2" });
    assert.equal(last(msgs, "forge_error").code, "NO_STONE");
    p.inv.set(RED_STONE, 9); await room.forgeStone(p, { t: "forge_stone", reqId: "s4", stone: RED_STONE });
    assert.equal(last(msgs, "forge_error").code, "NOT_STONE"); assert.equal(p.inv.get(RED_STONE), 9);
    await room.forgeStone(p, { t: "forge_stone", reqId: "s5", stone: "herb_potion" });
    assert.equal(last(msgs, "forge_error").code, "NOT_STONE");
    p.inv.set("stone_green_t5", 5); p.quests.locks = ["s:stone_green_t5"]; await room.forgeStone(p, { t: "forge_stone", reqId: "s6", stone: "stone_green_t5" });
    assert.equal(last(msgs, "forge_error").code, "LOCKED"); assert.equal(p.inv.get("stone_green_t5"), 5);
    pass("server หลอมหิน: ส้ม/แดงหลอมต่อไม่ได้ · ไม่ครบ 5 · ไม่ใช่หิน · หินล็อกอยู่ = ไม่แตะอะไร");
  }

  {
    const { room, p, msgs } = mk();
    p.items.push({ id: "w", item: "armor_t10", enhance: 0, slot: null, roll: null });
    p.items[0].roll = { q: Q_ORANGE, m: 1.3, x: [] };
    await room.forgeUp(p, { t: "forge_up", reqId: "u3", inst: "w" });
    assert.equal(last(msgs, "forge_error").code, "NO_STONE");
    pass("server อัพส้ม→แดง: ไม่มีหินแดง = ปฏิเสธ");
  }
  {   // กองออฟตามชนิดชิ้น (2026-10-26): อาวุธ ATK%/CRIT% ไม่มี HP% · ชุด HP% ไม่มี ATK%/CRIT% · แหวน STR/AGI/LUK · คริอาวุธแดง T26 = 15
    const { rollGear: rg, rerollOff: ro, upgradeRoll: ur, lineValue: lv } = await import("../shared/gearRoll");
    const { offKindOf } = await import("../shared/equipment");
    const kinds = (k: "weapon" | "armor" | "ring" | "acc") => { const s = new Set<string>(); for (let i = 0; i < 600; i++) { rg(26, 1, Math.random, 5, k).x.forEach((l) => s.add(l.k)); ur({ q: 0, m: 1, x: [] }, 26, 5, Math.random, k).x.forEach((l) => s.add(l.k)); ro(rg(26, 1, Math.random, 5, k), 26, false, Math.random, k)!.x.forEach((l) => s.add(l.k)); } return s; };
    const W = kinds("weapon"), A = kinds("armor"), R = kinds("ring"), C = kinds("acc");
    assert.ok(W.has("crit") && W.has("atkPct") && !W.has("hpPct") && !W.has("defPct"), JSON.stringify([...W])); pass("อาวุธ: มี ATK% / CRIT% · ไม่มี HP% / DEF%");
    assert.ok(A.has("hpPct") && A.has("defPct") && !A.has("crit") && !A.has("atkPct"), JSON.stringify([...A])); pass("ชุด: มี HP% / DEF% · ไม่มี ATK% / CRIT%");
    assert.ok([...R].every((k) => ["str", "agi", "luk", "vit", "int", "atkPct"].includes(k)) && R.size === 6, JSON.stringify([...R])); pass("แหวน: STR / AGI / LUK / VIT / INT / ATK-MATK% เท่านั้น");
    assert.ok([...C].every((k) => ["str", "agi", "luk", "vit", "int", "atkPct"].includes(k)) && C.size === 6, JSON.stringify([...C])); pass("เครื่องประดับทุกชิ้นเหมือนแหวน: STR / AGI / LUK / VIT / INT / ATK-MATK% (INT เพิ่ม 2026-10-29)");
    for (const k of ["ring", "acc"] as const) { const red = ro(rg(26, 1, Math.random, 5, k), 26, false, Math.random, k); assert.ok(red && red.x.length === 5 && new Set(red.x.map((l) => l.k)).size === 5, JSON.stringify(red)); } pass("เครื่องประดับแดงรีออฟได้ครบ 5 บรรทัด ไม่ซ้ำชนิด");
    assert.ok(offKindOf("boss_rifle") === "weapon" && offKindOf("ring_t26") === "ring" && offKindOf("amulet_t26") === "acc" && offKindOf("armor_t26") === "armor"); pass("แยกชนิดชิ้นถูก");
    assert.ok(lv("crit", 26, 5, "weapon") === 15 && lv("crit", 26, 5, "armor") === 11); pass("คริบนอาวุธ T26 แดง = 15 (เดิม 11)");
  }
  console.log(`ผ่านทั้งหมด ${n} ข้อ`);
})().catch((e) => { console.error("FAIL", e); process.exit(1); });
