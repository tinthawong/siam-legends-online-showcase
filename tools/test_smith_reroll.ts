// เทสต์รีออฟที่ช่างตีบวก (ผู้ใช้สั่ง 2026-11-01 · แพ็ก blacksmith_pack หน้ารีออฟ · shared/rerollConfig.ts)
// รัน: node tools/run_ts.mjs tools/test_smith_reroll.ts
import { MapRoom } from "../server/src/MapRoom";
import { probeRolls } from "../server/src/gearStore";
import { lineValue, sanitizeRoll, type GearRoll } from "../shared/gearRoll";
import { offKindOf, rollTierOf } from "../shared/equipment";
import { lineCap, lineTier, planReroll, rerollAllLines, rerollCost, rerollOneLine, rollValue, tierRanges, REROLL_LINE_ITEM, REROLL_LOCK_ITEM, REROLL_ALL_ITEM } from "../shared/rerollConfig";
import { ITEMS } from "../shared/items";
import { MALL_PRODUCTS } from "../shared/mallConfig";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, i?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", n, i ?? ""); } };
const group = (n: string) => console.log("•", n);
let seed = 12345;
const rng = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x80000000);

group("ช่วงค่า 4 ระดับ");
ok(JSON.stringify(tierRanges(15)) === JSON.stringify([[8, 10], [11, 12], [13, 14], [15, 15]]) && JSON.stringify(tierRanges(64)) === JSON.stringify([[32, 42], [43, 53], [54, 63], [64, 64]]), "ค่าตัน 15: พื้นครึ่งตัน 8-10 ธรรมดา · 11-12 ดี · 13-14 ดีมาก · 15 สูงสุด (2026-11-03 แบบ ค)");
ok(lineTier(5, 15) === 0 && lineTier(10, 15) === 0 && lineTier(11, 15) === 1 && lineTier(14, 15) === 2 && lineTier(15, 15) === 3, "ระดับของค่า (ค่าเก่าต่ำกว่าพื้น = ธรรมดา)");
{
  const N = 200000, cnt = [0, 0, 0, 0];
  for (let i = 0; i < N; i++) cnt[lineTier(rollValue(15), 15)]++;   // Math.random (LCG ของเทสต์สองค่าติดกันสัมพันธ์กัน)
  const pct = cnt.map((c) => (c / N) * 100);
  ok(Math.abs(pct[0] - 30) < 1 && Math.abs(pct[1] - 40) < 1 && Math.abs(pct[2] - 25) < 1 && Math.abs(pct[3] - 5) < 0.5, "สุ่ม 30 / 40 / 25 / 5 % (2026-11-03)", pct.map((x) => x.toFixed(2)));
}
ok(Array.from({ length: 2000 }, () => rollValue(2, rng)).every((v) => v >= 1 && v <= 2) && Array.from({ length: 2000 }, () => rollValue(3, rng)).every((v) => v >= 1 && v <= 3), "ค่าตันน้อย (บางระดับว่าง) ยังสุ่มได้ในช่วง");
const W = "wpn_muay_wrap_t1";
{
  const base = lineValue("str", rollTierOf(W), 3, offKindOf(W)), cap = lineCap(W, 3, "str");
  ok(cap >= base + 1 && cap === Math.max(base + 1, Math.round(base * 1.3)), "ค่าตัน = ค่าเดิม × 1.3 (เกินค่าเดิม)", [base, cap]);
}

group("รีแถว / รีทั้งหมด");
const r0: GearRoll = { q: 3, m: 1.2, x: [{ k: "str", v: 5 }, { k: "agi", v: 5 }, { k: "luk", v: 5 }, { k: "dex", v: 5 }] };
for (let t = 0; t < 300; t++) {
  const n = rerollOneLine(W, r0, 1, rng)!;
  if (!(n.x[0] === r0.x[0] && n.x[2] === r0.x[2] && n.x[3] === r0.x[3] && !["str", "luk", "dex"].includes(n.x[1].k) && sanitizeRoll(n) && n.q === 3 && n.m === 1.2)) { ok(false, "รีแถว: แถวอื่นไม่เปลี่ยน · ชนิดใหม่ไม่ซ้ำ", n); break; }
  if (t === 299) ok(true, "");
}
for (let t = 0; t < 300; t++) {
  const n = rerollAllLines(W, r0, [0, 2], rng)!;
  const ks = n.x.map((l) => l.k);
  if (!(n.x.length === 4 && n.x[0] === r0.x[0] && n.x[2] === r0.x[2] && new Set(ks).size === 4 && sanitizeRoll(n))) { ok(false, "รีทั้งหมด+ล็อค: แถวที่ล็อคไม่เปลี่ยน · ไม่ซ้ำชนิด", n); break; }
  if (t === 299) ok(true, "");
}
ok(rerollAllLines(W, { q: 1, m: 1, x: [] }, []) === null, "ไม่มีออฟ = รีไม่ได้");
ok(rerollAllLines(W, r0, [], rng)!.x.every((l) => l.v >= 1 && l.v <= lineCap(W, 3, l.k)), "ค่าใหม่อยู่ในช่วง 1..ค่าตัน");

group("ตรวจก่อนรี");
const have = (inv: Record<string, number>, money = 1e9) => ({ money, count: (i: string) => inv[i] ?? 0 });
ok(planReroll(W, r0, { mode: "line", idx: 0 }, have({ [REROLL_LINE_ITEM]: 1 })).ok, "รีแถว: ยันต์รีแถว 1 + เบี้ย");
ok((planReroll(W, r0, { mode: "line", idx: 0 }, have({})) as { code: string }).code === "NO_LINE_SCROLL", "ไม่มียันต์รีแถว");
ok((planReroll(W, r0, { mode: "line", idx: 9 }, have({ [REROLL_LINE_ITEM]: 1 })) as { code: string }).code === "BAD_LINE", "แถวไม่มีจริง");
ok((planReroll(W, r0, { mode: "line", idx: 0 }, have({ [REROLL_LINE_ITEM]: 1 }, rerollCost(W) - 1)) as { code: string }).code === "NO_MONEY", "เบี้ยไม่พอ");
ok(rerollCost(W) === rollTierOf(W) * 5000, "เบี้ย = เทียร์ × 5,000", rerollCost(W));
{ const pl = planReroll(W, r0, { mode: "all", locks: [0, 1, 2] }, have({ [REROLL_ALL_ITEM]: 1, [REROLL_LOCK_ITEM]: 3 })); ok(pl.ok && JSON.stringify(pl.use) === JSON.stringify([{ item: REROLL_ALL_ITEM, n: 1 }, { item: REROLL_LOCK_ITEM, n: 3 }]), "รีทั้งหมด ล็อค 3 จาก 4 แถว: ยันต์รีออฟ 1 + ล็อค 3", pl); }
ok((planReroll(W, r0, { mode: "all", locks: [0, 1, 2, 3] }, have({ [REROLL_ALL_ITEM]: 1, [REROLL_LOCK_ITEM]: 9 })) as { code: string }).code === "BAD_LOCK", "ล็อคครบทุกแถวไม่ได้ (สูงสุด จำนวนแถว - 1)");
ok((planReroll(W, r0, { mode: "all", locks: [0, 1] }, have({ [REROLL_ALL_ITEM]: 1, [REROLL_LOCK_ITEM]: 1 })) as { code: string }).code === "NO_LOCK", "ยันต์ล็อคไม่พอ");
ok((planReroll(W, r0, { mode: "all", locks: [0, 0] }, have({ [REROLL_ALL_ITEM]: 1, [REROLL_LOCK_ITEM]: 9 })) as { code: string }).code === "BAD_REQUEST", "ล็อคแถวซ้ำ = คำขอผิด");
ok((planReroll(W, r0, { mode: "all", locks: [] }, have({})) as { code: string }).code === "NO_SCROLL", "ไม่มียันต์รีออฟ");

group("ไอเทม + ร้านทอง");
ok(ITEMS[REROLL_LINE_ITEM]?.name === "ยันต์รีแถว" && ITEMS[REROLL_LOCK_ITEM]?.name === "ยันต์ล็อครีออฟ", "ไอเทมใหม่ 2 ชิ้น");
ok(MALL_PRODUCTS.find((p) => p.id === "reroll_line")?.price === 30 && MALL_PRODUCTS.find((p) => p.id === "reroll_lock")?.price === 150, "ร้านทอง: ยันต์รีแถว 30 · ยันต์ล็อครีออฟ 150 (ผู้ใช้ปรับ 2026-11-01)");
ok(MALL_PRODUCTS.some((p) => p.id === "yan_move_wht"), "ยันต์ย้ายตีบวกขายในร้านทองแล้ว");

group("server");
await (async () => {
  const sql: string[] = []; let failBatch = false;
  const mkSt = (q: string): any => { const st: any = { q, args: [] as unknown[], bind: (...a: unknown[]) => { st.args = a; return st; }, first: async () => null, all: async () => ({ results: [] }), run: async () => ({}) }; return st; };
  const db = { prepare: (q: string) => mkSt(q), batch: async (sts: any[]) => { if (failBatch) throw new Error("x"); for (const s of sts) sql.push(s.q.split(" ")[0] + " " + s.args.join(",")); return []; } };
  await probeRolls(db as never);
  const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: db } as never) as unknown as Record<string, any>;
  const log: any[] = [];
  room.invOf = () => []; room.questInvChanged = () => {}; room.gearChanged = () => {};
  const p: any = { id: "p", userId: "u", name: "t", dead: false, money: 1_000_000, inv: new Map([[REROLL_LINE_ITEM, 1], [REROLL_ALL_ITEM, 1], [REROLL_LOCK_ITEM, 1]]), ws: { send: (s: string) => log.push(JSON.parse(s)) },
    items: [{ id: "w", item: W, enhance: 0, slot: "weapon", roll: JSON.parse(JSON.stringify(r0)) }] };
  room.players.set("p", p);
  const last = (t: string) => [...log].reverse().find((m) => m.t === t);
  const cost = rerollCost(W);
  await room.smithReroll(p, "r1", "w", { mode: "line", idx: 2 });
  ok(last("reroll_result")?.reqId === "r1" && p.inv.get(REROLL_LINE_ITEM) === 0 && p.money === 1_000_000 - cost && p.items[0].roll.x[0].k === "str" && JSON.stringify(last("reroll_result").changed) === "[2]", "รีแถว (ชิ้นที่สวมอยู่): หักยันต์รีแถว + เบี้ย", last("reroll_result"));
  ok(sql.some((s) => s.startsWith("UPDATE ") && s.includes(",w,u")) && sql.some((s) => s.includes("u,reroll_line,0")) && sql.some((s) => s.includes(`${1_000_000 - cost},u`)), "เขียนออฟ ยันต์ เบี้ย ลง D1 batch เดียว", sql);
  await room.smithReroll(p, "r2", "w", { mode: "line", idx: 0 });
  ok(last("reroll_error")?.code === "NO_LINE_SCROLL", "ยันต์รีแถวหมด");
  const keep = p.items[0].roll.x[1];
  await room.smithReroll(p, "r3", "w", { mode: "all", locks: [1] });
  ok(last("reroll_result")?.reqId === "r3" && p.items[0].roll.x[1] === keep && p.inv.get(REROLL_ALL_ITEM) === 0 && p.inv.get(REROLL_LOCK_ITEM) === 0, "รีทั้งหมด ล็อค 1 แถว: แถวนั้นไม่เปลี่ยน หักยันต์รีออฟ + ล็อค");
  p.inv.set(REROLL_ALL_ITEM, 1); p.inv.set(REROLL_LOCK_ITEM, 1);
  const before = JSON.stringify(p.items[0].roll), m0 = p.money; failBatch = true;
  await room.smithReroll(p, "r4", "w", { mode: "all", locks: [0] });
  ok(last("reroll_error")?.code === "SAVE_FAILED" && JSON.stringify(p.items[0].roll) === before && p.money === m0 && p.inv.get(REROLL_ALL_ITEM) === 1 && p.inv.get(REROLL_LOCK_ITEM) === 1, "บันทึกล้ม: ไม่เปลี่ยนอะไร ยันต์ไม่หาย");
  failBatch = false;
  await room.smithReroll(p, "r5", "nope", { mode: "all", locks: [] });
  ok(last("reroll_error")?.code === "NOT_FOUND", "ไม่พบชิ้น (เช่นลงขายในตลาด)");
})();

console.log(`\nsmith_reroll: ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
