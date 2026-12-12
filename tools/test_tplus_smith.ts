// ยักษ์ช่างทอง (แพ็ก 20261117/01_tplus_smith): ตีบวก T+ · หลอมบาร์รุ้ง · สืบทอดของเก่า · ย้ายตีบวก T+ · ผูกตัวละครตอนสวม · ช่างตีบวกเดิมไม่รับ T+
// รัน: node tools/run_test_puroi.mjs tools/test_tplus_smith.ts
import { MapRoom } from "../server/src/MapRoom";
import { TradeEngine } from "../server/src/trade";
import { probeCards, probeRolls } from "../server/src/gearStore";
import { getMap } from "../shared/map";
import { emptyLog, NPCS } from "../shared/quests";
import { ITEMS } from "../shared/items";
import { MALL_PRODUCTS } from "../shared/mallConfig";
import { CARDS } from "../shared/cardConfig";
import { planEnhance } from "../shared/enhanceConfig";
import { planMove } from "../shared/enhanceMoveConfig";
import { RAINBOW_BAR, RAINBOW_ORE, SCROLL_TRANSFER, SCROLL_TRANSFER_SUPREME, tplusRoll } from "../shared/tplus";
import { TPLUS_GUARD_ITEM, TPLUS_LUCK_ITEM, TPLUS_SMITH_NPC, planTplusEnhance, planTplusInherit, planTplusSmelt, planTplusTransfer, tplusRate } from "../shared/tplusSmith";

let pass = 0, fail = 0;
const ok = (c: unknown, name: string, extra?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", name, extra === undefined ? "" : JSON.stringify(extra).slice(0, 400)); } };
let NOW = 1_700_000_000_000;
Date.now = () => NOW;

// ---------- ฟังก์ชันล้วน ----------
{
  const base = { item: "tp_muay_t1_weapon", level: 0, money: 10_000_000, bars: 100, luckHave: 5, guardHave: 5, luck: false, guard: false };
  const p0 = planTplusEnhance(base, 99.9);
  ok(p0.ok && p0.outcome === "success" && p0.to === 1 && p0.bars === 1 && p0.bia === 50_000, "+0 → +1 สำเร็จ 100% (บาร์ 1 · 50,000)", p0);
  const p4 = planTplusEnhance({ ...base, level: 4 }, 80);
  ok(p4.ok && p4.outcome === "fail_keep" && p4.to === 4, "ตีไป +5 ล้มไม่ลด", p4);
  const p5 = planTplusEnhance({ ...base, level: 5 }, 99);
  ok(p5.ok && p5.outcome === "fail_drop" && p5.to === 4 && p5.bia === 150_000, "ตีไป +6 ล้มลด 1", p5);
  const p5g = planTplusEnhance({ ...base, level: 5, guard: true }, 99);
  ok(p5g.ok && p5g.outcome === "fail_protected" && p5g.to === 5 && p5g.guard === 1, "ยันต์กันลดระดับ: ล้ม +6 คงระดับ หักยันต์", p5g);
  const p5gw = planTplusEnhance({ ...base, level: 5, guard: true }, 1);
  ok(p5gw.ok && p5gw.outcome === "success" && p5gw.guard === 0, "ยันต์กันลดระดับไม่หักตอนสำเร็จ", p5gw);
  const p3g = planTplusEnhance({ ...base, level: 3, guard: true }, 99);
  ok(p3g.ok && p3g.outcome === "fail_keep" && p3g.guard === 0, "ยันต์กันลดระดับไม่หักในขั้นที่ล้มไม่ลด", p3g);
  const pl = planTplusEnhance({ ...base, level: 9, luck: true }, 34);
  ok(pl.ok && pl.rate === 35 && pl.outcome === "success" && pl.luck === 1, "ยันต์เสริมโชค +10% (25 → 35)", pl);
  const pl2 = planTplusEnhance({ ...base, level: 9, luck: true }, 36);
  ok(pl2.ok && pl2.outcome === "fail_drop" && pl2.luck === 1, "ยันต์เสริมโชคหักทั้งตอนล้ม", pl2);
  ok(planTplusEnhance({ ...base, level: 0, luck: true }, 50).ok && (planTplusEnhance({ ...base, level: 0, luck: true }, 50) as { luck: number }).luck === 0, "อัตรา 100% อยู่แล้ว = ไม่หักยันต์เสริมโชค");
  ok((planTplusEnhance({ ...base, level: 20 }, 0) as { code: string }).code === "MAX", "+20 ตีต่อไม่ได้");
  ok((planTplusEnhance({ ...base, level: 10, bars: 1 }, 0) as { code: string }).code === "NO_BAR", "+10 → +11 ใช้บาร์ 2");
  ok((planTplusEnhance({ ...base, money: 49_999 }, 0) as { code: string }).code === "NO_MONEY", "เบี้ยไม่พอ");
  ok((planTplusEnhance({ ...base, item: "helm_t10" }, 0) as { code: string }).code === "NOT_TPLUS", "ของธรรมดาตีที่ยักษ์ช่างทองไม่ได้");
  ok((planTplusEnhance({ ...base, level: 9, luck: true, luckHave: 0 }, 0) as { code: string }).code === "NO_CHARM", "ติ๊กยันต์แต่ไม่มี = ไม่ตี");
  ok(tplusRate(19) === 1 && tplusRate(19, true) === 11, "+20 อัตรา 1%");
  const s = planTplusSmelt(12, 10_000_000, 999);
  ok(s.ok && s.n === 3 && s.ore === 12 && s.bia === 600_000, "หลอม: ขอเกิน = หลอมเท่าที่แร่พอ (แร่ 4 ก้อน/บาร์ · 2026-11-22)", s);
  ok(!planTplusSmelt(3, 10_000_000, 1).ok && !planTplusSmelt(4, 199_999, 1).ok && !planTplusSmelt(50, 1e9, 0).ok, "แร่/เบี้ยไม่พอ หรือจำนวนผิด = ไม่หลอม");
  const ih = planTplusInherit({ item: "wpn_muay_knuckle_t10", enhance: 20, slot: "weapon" }, { item: "tp_muay_t1_weapon", enhance: 0 }, 500_000);
  ok(ih.ok && ih.level === 20 && ih.fee === 500_000, "สืบทอด +20 → T1+ +20 ค่า 500,000", ih);
  ok(!planTplusInherit({ item: "wpn_muay_knuckle_t10", enhance: 20, slot: "armor" }, { item: "tp_muay_t1_weapon", enhance: 0 }, 1e9).ok, "ช่องต่างกันสืบทอดไม่ได้");
  ok(!planTplusInherit({ item: "wpn_muay_knuckle_t10", enhance: 20, slot: "weapon" }, { item: "tp_muay_t1_weapon", enhance: 1 }, 1e9).ok, "ปลายทางต้อง +0");
  ok(!planTplusInherit({ item: "tp_muay_t2_weapon", enhance: 5, slot: "weapon" }, { item: "tp_muay_t1_weapon", enhance: 0 }, 1e9).ok, "ของ T+ เป็นของเก่าไม่ได้");
  ok(planTplusInherit({ item: "wpn_muay_knuckle_t10", enhance: 25, slot: "weapon" }, { item: "tp_muay_t1_weapon", enhance: 0 }, 1e9).ok && (planTplusInherit({ item: "wpn_muay_knuckle_t10", enhance: 25, slot: "weapon" }, { item: "tp_muay_t1_weapon", enhance: 0 }, 1e9) as { level: number }).level === 20, "ของเดิม +25 ได้ +20 (ตัน)");
  const have = { money: 5_000_000, bars: 20, scrolls: 1 };
  const t1 = planTplusTransfer({ item: "tp_muay_t1_helm", enhance: 7 }, { item: "tp_muay_t2_helm", enhance: 0 }, false, have);
  ok(t1.ok && t1.level === 5 && t1.bars === 5 && t1.bia === 1_000_000, "ใบย้ายทิพย์: +7 → +5 (บาร์ 5 · 1,000,000)", t1);
  const t2 = planTplusTransfer({ item: "tp_muay_t1_helm", enhance: 7 }, { item: "tp_muay_t1_helm", enhance: 0 }, true, have);
  ok(t2.ok && t2.level === 7 && t2.bars === 10 && t2.bia === 2_000_000, "ชั้นเอก: ได้ครบ (บาร์ 10 · 2,000,000)", t2);
  ok((planTplusTransfer({ item: "tp_muay_t2_helm", enhance: 7 }, { item: "tp_muay_t1_helm", enhance: 0 }, true, have) as { code: string }).code === "TIER_LOW", "ปลายทางเทียร์ต่ำกว่าไม่ได้");
  ok((planTplusTransfer({ item: "tp_muay_t1_helm", enhance: 7 }, { item: "tp_muay_t1_armor", enhance: 0 }, true, have) as { code: string }).code === "SLOT_MISMATCH", "ต่างช่องไม่ได้");
  ok((planTplusTransfer({ item: "tp_muay_t1_helm", enhance: 7 }, { item: "helm_t10", enhance: 0 }, true, have) as { code: string }).code === "NOT_TPLUS", "ย้ายไปของธรรมดาไม่ได้");
  ok((planTplusTransfer({ item: "tp_muay_t1_helm", enhance: 7 }, { item: "tp_muay_t1_helm", enhance: 0 }, true, { ...have, scrolls: 0 }) as { code: string }).code === "NO_SCROLL", "ไม่มีใบย้าย");
  // ช่างตีบวกเดิมไม่รับ T+
  ok(!planEnhance({ item: "tp_muay_t1_weapon", slot: "weapon", level: 0, money: 1e9, matHave: { mat_enh_a: 99, mat_enh_b: 99 }, luckHave: 0, protectHave: 0, q: 4, luck: false, protect: false }, 0).ok, "ช่างตีบวกเดิมตี T+ ไม่ได้ (planEnhance)");
  ok(!planMove({ item: "tp_muay_t1_weapon", enhance: 5, q: 4, slot: "weapon" }, { item: "wpn_muay_knuckle_t10", enhance: 0, q: 4, slot: "weapon" }, { money: 1e9, count: () => 99 }).ok, "ย้ายตีบวกเดิมใช้กับ T+ ไม่ได้");
  ok(MALL_PRODUCTS.some((m) => m.id === "scroll_transfer_supreme" && m.price === 100 && m.grant?.some((g) => g.item === SCROLL_TRANSFER_SUPREME)), "มอลล์ขายใบย้ายทิพย์ชั้นเอก 100 ทอง");
  ok(NPCS[TPLUS_SMITH_NPC]?.name === "ยักษ์ช่างทอง" && NPCS[TPLUS_SMITH_NPC].map === "lotus-landing", "NPC ยักษ์ช่างทอง ลานบัวทิพย์");
}

// ---------- server ----------
const batches: { sql: string; args: unknown[] }[][] = [];
let dbFail = false;
const stmt = (sql: string, args: unknown[] = []) => ({ sql, args, bind: (...a: unknown[]) => stmt(sql, a), run: async () => ({ meta: { changes: 1 } }), first: async () => null, all: async () => ({ results: [] }) });
const env = { DB: { prepare: (sql: string) => stmt(sql), batch: async (l: { sql: string; args: unknown[] }[]) => { if (dbFail) throw new Error("db down"); batches.push(l.map((x) => ({ sql: x.sql, args: x.args }))); return []; } } };
await probeRolls(env.DB as never); await probeCards(env.DB as never);   // เปิดเขียนคอลัมน์ roll/cards
const room = new MapRoom({ getWebSockets: () => [] } as never, env as never) as unknown as Record<string, any>;
const npc = NPCS[TPLUS_SMITH_NPC];
room.map = getMap(npc.map);
const msgs: any[] = [];
let gearChanged = 0;
room.send = (_p: any, x: any) => msgs.push(x); room.broadcast = () => {}; room.invOf = () => []; room.questInvChanged = () => {}; room.setOrigin = () => {};
room.stats = () => ({}); room.gearChanged = () => { gearChanged++; }; room.chatPresence = () => {};
let ROLL = 0;
room.rollPct = () => ROLL;
const mk = (id: string, item: string, enhance = 0, slot: string | null = null, extra: Record<string, unknown> = {}) => ({ id, item, enhance, slot, roll: tplusRoll(item), ...extra });
const p: any = {
  id: "s", kind: "player", userId: "u-s", name: "smith", level: 260, x: npc.x + 1, y: npc.y, hp: 1, maxHp: 1, sp: 1, maxSp: 1, dead: false, money: 10_000_000,
  quests: { ...emptyLog(), rb: 1 }, inv: new Map<string, number>([[RAINBOW_BAR, 30], [RAINBOW_ORE, 12], [TPLUS_LUCK_ITEM, 2], [TPLUS_GUARD_ITEM, 1], [SCROLL_TRANSFER, 1], [SCROLL_TRANSFER_SUPREME, 1]]),
  items: [mk("w1", "tp_muay_t1_weapon", 5), mk("h1", "tp_muay_t1_helm", 7), mk("h2", "tp_muay_t2_helm", 0), mk("h3", "tp_muay_t1_helm", 0), mk("w2", "tp_muay_t1_weapon", 0),
    { id: "old1", item: "wpn_muay_knuckle_t10", enhance: 18, slot: null, roll: { q: 3, m: 1, x: [], y: { i: "krut", v: 12 } }, cards: [CARDS[0].id] }, mk("a1", "tp_muay_t1_armor", 0)],
  path: [], gearRemoved: new Set<string>(), mall: null, st: { str: 5, agi: 5, vit: 5, int: 5, dex: 5, luk: 5 }, gear: { atk: 0, matk: 0, maxHp: 0, bonus: {} }, cls: "muay", fx: [], cardMods: null,
  activeAt: 0, dashEndAt: 0, dashReadyAt: 0, equip: {},
};
room.players.set(p.id, p);
const res = () => msgs.filter((m) => m.t === "tp_res").pop();
const step = () => { NOW += 1000; };
const it = (id: string) => p.items.find((i: any) => i.id === id);
const send = async (m: any) => { step(); await room.tplusSmith(p, m, NOW); return res(); };
ok(ITEMS.wpn_muay_knuckle_t10?.kind === "equip", "มีของธรรมดา wpn_muay_knuckle_t10 ไว้ทดสอบ");

// เปิดหน้าต่าง
room.openDialog(p, TPLUS_SMITH_NPC);
{ const u = msgs.filter((m) => m.t === "tp_ui").pop()?.ui; ok(u && u.bar === 30 && u.ore === 12 && u.luck === 2 && u.guard === 1 && u.sc1 === 1 && u.sc2 === 1 && u.items.length === 6 && u.old.length === 1 && u.old[0].ref.id === "old1", "คุยกับยักษ์ช่างทอง = เปิดหน้าต่าง (ของ T+ 6 · ของเก่า 1 · วัสดุ)", u); }

// ระยะ NPC
p.x = npc.x + 9;
{ const r = await send({ t: "tp_enh", reqId: "a", inst: "w1" }); ok(r?.ok === false && /ใกล้/.test(r.err) && it("w1").enhance === 5 && p.inv.get(RAINBOW_BAR) === 30, "อยู่ไกล = ตีไม่ได้", r); }
p.x = npc.x + 1;
// สลบ
p.dead = true;
{ const r = await send({ t: "tp_enh", reqId: "a", inst: "w1" }); ok(r?.ok === false && it("w1").enhance === 5, "สลบ = ตีไม่ได้", r); }
p.dead = false;
// กดรัว
{ const n0 = msgs.length; await room.tplusSmith(p, { t: "tp_enh", reqId: "z", inst: "w1" }, NOW + 100); ok(res()?.ok === false && /เร็ว/.test(res().err) && msgs.length === n0 + 1 && it("w1").enhance === 5, "กดรัวภายใน 0.4 วิ = ไม่ทำ"); }

// ตีบวกสำเร็จ (+5 → +6)
ROLL = 0;
{
  const b0 = batches.length;
  const r = await send({ t: "tp_enh", reqId: "e1", inst: "w1" });
  ok(r?.ok && r.outcome === "success" && r.from === 5 && r.to === 6 && it("w1").enhance === 6 && p.inv.get(RAINBOW_BAR) === 29 && p.money === 10_000_000 - 150_000 && r.reqId === "e1", "ตีบวกสำเร็จ +5 → +6 หักบาร์ 1 เบี้ย 150,000", r);
  const b = batches[b0];
  ok(batches.length === b0 + 1 && b.some((s) => /SET enhance/.test(s.sql) && s.args[0] === 6 && s.args[1] === "w1") && b.some((s) => /money/.test(s.sql) && s.args[0] === p.money) && b.some((s) => /inventory/.test(s.sql) && s.args[1] === RAINBOW_BAR && s.args[2] === 29), "บันทึก D1 batch เดียว (ระดับ + เบี้ย + บาร์)", b);
  ok(r.ui?.bar === 29 && r.ui.items.find((x: any) => x.ref.id === "w1")?.ref.enhance === 6, "ตอบสถานะล่าสุดกลับ");
}
// ล้มลดระดับ (+6 → +7 ล้ม = +5)
ROLL = 99.9;
{ const r = await send({ t: "tp_enh", reqId: "e2", inst: "w1" }); ok(r?.ok && r.outcome === "fail_drop" && it("w1").enhance === 5, "ตีไป +7 ล้ม = ลดเหลือ +5 · ของไม่แตก", r); }
// ยันต์กันลดระดับ: ล้มจริง = หัก
{ const r = await send({ t: "tp_enh", reqId: "e3", inst: "w1", guard: true }); ok(r?.ok && r.outcome === "fail_protected" && it("w1").enhance === 5 && p.inv.get(TPLUS_GUARD_ITEM) === 0 && r.guard === 1, "ยันต์กันลดระดับ: ล้มแล้วคง +5 หักยันต์ 1", r); }
// ไม่มียันต์กันลดระดับแล้ว
{ const r = await send({ t: "tp_enh", reqId: "e4", inst: "w1", guard: true }); ok(r?.ok === false && /ยันต์/.test(r.err) && it("w1").enhance === 5, "ไม่มียันต์กันลดระดับ = ไม่ตี", r); }
// ยันต์เสริมโชค: หักแม้ล้ม · ขั้นล้มไม่ลด
it("h3").enhance = 3;
{ const bar0 = p.inv.get(RAINBOW_BAR); const r = await send({ t: "tp_enh", reqId: "e5", inst: "h3", luck: true }); ok(r?.ok && r.outcome === "fail_keep" && r.rate === 95 && it("h3").enhance === 3 && p.inv.get(TPLUS_LUCK_ITEM) === 1 && p.inv.get(RAINBOW_BAR) === bar0 - 1, "ยันต์เสริมโชค +10% หักทุกครั้ง · ตีไป +4 ล้มไม่ลด", r); }
it("h3").enhance = 0;
// ของธรรมดา
{ const r = await send({ t: "tp_enh", reqId: "e6", inst: "old1" }); ok(r?.ok === false && it("old1").enhance === 18, "ยักษ์ช่างทองไม่รับของธรรมดา", r); }
// บันทึกล้ม = ไม่มีอะไรเปลี่ยน
dbFail = true; ROLL = 0;
{ const m0 = p.money, b0 = p.inv.get(RAINBOW_BAR); const r = await send({ t: "tp_enh", reqId: "e7", inst: "w1" }); ok(r?.ok === false && it("w1").enhance === 5 && p.money === m0 && p.inv.get(RAINBOW_BAR) === b0 && !room.forgeBusy.has(p.userId) && !p.shopBusy, "บันทึก D1 ล้ม = ระดับ/ของ/เบี้ยไม่เปลี่ยน", r); }
dbFail = false;
// เบี้ยไม่พอ
{ const m0 = p.money; p.money = 10; const r = await send({ t: "tp_enh", reqId: "e8", inst: "w1" }); ok(r?.ok === false && /เบี้ย/.test(r.err) && it("w1").enhance === 5, "เบี้ยไม่พอ = ไม่ตี", r); p.money = m0; }

// ---------- หลอม ----------
{
  const m0 = p.money, bar0 = p.inv.get(RAINBOW_BAR);
  const r = await send({ t: "tp_smelt", n: 99 });
  ok(r?.ok && r.n === 3 && p.inv.get(RAINBOW_ORE) === 0 && p.inv.get(RAINBOW_BAR) === bar0 + 3 && p.money === m0 - 600_000, "หลอม: แร่ 12 = บาร์ 3 (หลอมเท่าที่พอ) หักแร่ 12 เบี้ย 600,000", r);
  const r2 = await send({ t: "tp_smelt", n: 1 });
  ok(r2?.ok === false && /แร่/.test(r2.err) && p.inv.get(RAINBOW_ORE) === 0, "แร่ไม่พอ = ไม่หลอม", r2);
}

// ---------- สืบทอด ----------
{
  const m0 = p.money;
  const bad = await send({ t: "tp_inherit", old: "old1", inst: "h2" });
  ok(bad?.ok === false && it("old1"), "ช่องต่างกัน = สืบทอดไม่ได้", bad);
  p.quests.locks = ["i:old1"];
  const lk = await send({ t: "tp_inherit", old: "old1", inst: "w2" });
  ok(lk?.ok === false && /ล็อก/.test(lk.err) && it("old1"), "ของเก่าล็อกไว้ = สืบทอดไม่ได้", lk);
  p.quests.locks = [];
  const b0 = batches.length;
  const r = await send({ t: "tp_inherit", old: "old1", inst: "w2" });
  ok(r?.ok && r.to === 18 && it("w2").enhance === 18 && !it("old1") && p.gearRemoved.has("old1") && p.money === m0 - 500_000, "สืบทอด +18 → T1+ +18 ของเก่าหาย ค่า 500,000", r);
  ok(it("w2").roll.y?.i === "krut" && it("w2").roll.b === 1, "ยันต์ย้ายตาม (ช่องว่าง) · ของใหม่ผูกตัวละคร", it("w2").roll);
  ok(it("w2").cards?.[0] === CARDS[0].id, "การ์ดย้ายตาม (ช่องว่าง)", it("w2").cards);
  const b = batches[b0] ?? [];
  ok(b.some((s) => /DELETE FROM item_instances/.test(s.sql) && s.args[0] === "old1") && b.some((s) => /SET enhance/.test(s.sql) && s.args[0] === 18) && b.some((s) => /SET roll/.test(s.sql)) && b.some((s) => /SET cards/.test(s.sql)), "บันทึก: ลบของเก่า + ระดับ + roll + การ์ด ใน batch เดียว", b.map((s) => s.sql));
  const again = await send({ t: "tp_inherit", old: "old1", inst: "a1" });
  ok(again?.ok === false, "ของเก่าใช้สืบทอดได้ครั้งเดียว (หายแล้ว)");
}

// ---------- ย้ายตีบวก ----------
{
  const m0 = p.money, bar0 = p.inv.get(RAINBOW_BAR);
  const r = await send({ t: "tp_transfer", from: "h1", to: "h2", supreme: false });
  ok(r?.ok && it("h2").enhance === 5 && it("h1").enhance === 0 && p.inv.get(SCROLL_TRANSFER) === 0 && p.inv.get(RAINBOW_BAR) === bar0 - 5 && p.money === m0 - 1_000_000, "ใบย้ายทิพย์: +7 → +5 ต้นทางกลับ +0 หักใบ/บาร์ 5/1,000,000", r);
  it("h3").enhance = 4;
  const r1 = await send({ t: "tp_transfer", from: "h3", to: "h1", supreme: false });
  ok(r1?.ok === false && /ใบย้าย/.test(r1.err) && it("h3").enhance === 4 && it("h1").enhance === 0, "ใบหมด = ย้ายไม่ได้", r1);
  it("h3").enhance = 0;
  const r2 = await send({ t: "tp_transfer", from: "h2", to: "h1", supreme: true });
  ok(r2?.ok === false && /เทียร์/.test(r2.err), "ย้ายจาก T2+ ไป T1+ ไม่ได้", r2);
  const bar1 = p.inv.get(RAINBOW_BAR), m1 = p.money;
  const r3 = await send({ t: "tp_transfer", from: "w2", to: "w1", supreme: true });
  ok(r3?.ok === false && /\+0/.test(r3.err), "ปลายทางต้อง +0", r3);
  it("w1").enhance = 0;
  const r4 = await send({ t: "tp_transfer", from: "w2", to: "w1", supreme: true });
  ok(r4?.ok && it("w1").enhance === 18 && it("w2").enhance === 0 && p.inv.get(SCROLL_TRANSFER_SUPREME) === 0 && p.inv.get(RAINBOW_BAR) === bar1 - 10 && p.money === m1 - 2_000_000, "ชั้นเอก: ได้ครบ +18 หักบาร์ 10 / 2,000,000", r4);
  const r5 = await send({ t: "tp_transfer", from: "w1", to: "old1", supreme: true });
  ok(r5?.ok === false, "ย้ายไปของที่ไม่มี/ของธรรมดาไม่ได้");
}

// ---------- ผูกตัวละครตอนสวม ----------
{
  const ws = { deserializeAttachment: () => ({ id: p.id }), send: () => {}, close: () => {} };
  const a1 = it("a1");
  ok(!a1.roll.b, "ของ T+ ใหม่ยังไม่ผูก");
  // เทรดได้ก่อนสวม (ชิ้นที่ยังไม่ผูก)
  const eng = new TradeEngine({ now: () => NOW, byId: () => undefined, byName: () => undefined, send: () => {}, persist: async () => true, afterApply: () => {}, newInstId: () => "n" }, { enabled: true });
  const before = (eng as any).parseOffer(p, { stacks: [], gear: ["a1"], money: 0 });
  ok(typeof before === "object", "ยังไม่สวม = เทรดได้", before);
  await room.handleMessage(ws, "", { t: "equip", item: "tp_muay_t1_armor", inst: "a1" });
  ok(a1.slot === "armor" && a1.roll.b === 1, "สวมครั้งแรก = roll.b ผูกตัวละคร", a1);
  await room.handleMessage(ws, "", { t: "unequip", slot: "armor" });
  ok(a1.slot === null && a1.roll.b === 1, "ถอดแล้วยังผูกอยู่");
  ok((eng as any).parseOffer(p, { stacks: [], gear: ["a1"], money: 0 }) === "NOT_ALLOWED", "ผูกแล้ว = เทรดไม่ได้");
  msgs.length = 0;
  await room.marketSell(p, { t: "market_sell", item: "tp_muay_t1_armor", inst: "a1", qty: 1, price: 100 }, "m1", NOW, {});
  ok(msgs.some((m) => m.t === "market_error" && m.code === "NOT_SELLABLE"), "ผูกแล้ว = ลงตลาดไม่ได้", msgs);
  msgs.length = 0;
  await room.storagePut(p, { t: "storage_put", item: "tp_muay_t1_armor", inst: "a1" }, "s1", NOW, {}, "acc", "shared", { extra: 0, v2: false });
  ok(msgs.some((m) => m.t === "storage_error" && m.code === "NOT_ALLOWED"), "ผูกแล้ว = ฝากคลังรวมไม่ได้", msgs);
  await room.handleMessage(ws, "", { t: "discard", item: "tp_muay_t1_armor", inst: "a1" });
  ok(it("a1"), "ผูกแล้ว = ทิ้งไม่ได้");
}

// ---------- ช่างตีบวกเดิม ----------
{
  msgs.length = 0;
  await room.enhance(p, { reqId: "n1", inst: "h2" }, NOW + 5000);
  ok(msgs.some((m) => m.t === "enhance_error") && it("h2").enhance === 5, "ช่างตีบวกเดิมไม่รับของ T+", msgs);
}

console.log(`ยักษ์ช่างทอง: ผ่าน ${pass} ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
