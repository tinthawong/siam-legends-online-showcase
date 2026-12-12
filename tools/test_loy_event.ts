// เทสต์กิจกรรมลอยกระทง (shared/loyEvent.ts + server/src/loyStore.ts กับ SQLite ในหน่วยความจำ)
// รัน: node tools/run_test_puroi.mjs tools/test_loy_event.ts
import { DatabaseSync } from "node:sqlite";
import { ITEMS } from "../shared/items";
import { NAMEPLATES, WINGS, MALL_PRODUCTS } from "../shared/mallConfig";
import { MOBS } from "../shared/game";
import { ACH_BY_ID, loyTitleId } from "../shared/achievements";
import { parseLog } from "../shared/quests";
import {
  LOY_ALL_ID, LOY_ALL_BONUS, LOY_DAILY_TOTAL, LOY_END, LOY_EX_DAILY, LOY_ITEM, LOY_MATS, LOY_MILES, LOY_MISSIONS, LOY_MOON_FROM, LOY_MOON_TO, LOY_POTION, LOY_PRIZES, LOY_RATES,
  LOY_SHOP, LOY_SHOP_END, LOY_START, LOY_TICKET, LOY_TOPUP, LOY_TOPUP_FROM, LOY_WINGS, loyActive, loyAddCount, loyClaimMission, loyDay, loyExLeft, loyFloatCost, loyFullMoon,
  loyMsToday, loyMult, loyPrizePct, loyShopOpen, loyWingPct, parseLoy, planLoyExchange, planLoyFloat, rollLoyMats, rollLoyPrize, type LoyState,
} from "../shared/loyEvent";
import { LOY_CARDS, loyCardItem } from "../shared/loyCards";
import { loyAcctCounts, loyShopRecord, loyTopClaim, loyTopupThb } from "../server/src/loyStore";

let pass = 0, fail = 0;
const ok = (c: boolean, name: string, extra?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", name, extra ?? ""); } };
const TH = (y: number, mo: number, d: number, h = 0, mi = 0) => Date.UTC(y, mo - 1, d, h - 7, mi);
const rnd = Math.random;

// ---------- วันเวลา ----------
ok(LOY_START === TH(2026, 11, 18) && LOY_END === Date.parse("2026-12-10T17:00:00Z"), "เริ่ม 18 พ.ย. 00:00 · จบสิ้นวันที่ 10 ธ.ค. (ต่อ 10 วัน 2026-11-24)");
ok(LOY_SHOP_END === TH(2026, 12, 14) && LOY_TOPUP_FROM === TH(2026, 11, 17), "ร้านแลกถึงสิ้นวัน 13 ธ.ค. · ยอดเติมนับจาก 17 พ.ย. 00:00");
ok(!loyActive(LOY_START - 1) && loyActive(LOY_START) && loyActive(LOY_END - 1) && !loyActive(LOY_END), "ช่วงกิจกรรม");
ok(loyShopOpen(LOY_END) && loyShopOpen(LOY_SHOP_END - 1) && !loyShopOpen(LOY_SHOP_END), "ร้านแลกต่อเวลาหลังจบ");
ok(!loyFullMoon(TH(2026, 11, 24, 18, 59)) && loyFullMoon(TH(2026, 11, 24, 19)) && loyFullMoon(TH(2026, 11, 24, 22, 59)) && !loyFullMoon(TH(2026, 11, 24, 23)), "คืนวันเพ็ญ 24 พ.ย. 19:00 ถึง 23:00");
ok(loyMult(LOY_MOON_FROM) === 2 && loyMult(LOY_MOON_TO) === 1, "คืนวันเพ็ญ ×2");
ok(loyDay(TH(2026, 11, 20, 4, 59)) === loyDay(TH(2026, 11, 19, 6)) && loyDay(TH(2026, 11, 20, 5)) === loyDay(TH(2026, 11, 19, 6)) + 1, "วันภารกิจรีเซ็ต 05:00");

// ---------- ไอเทม / ไม่หลุดไปทางอื่น ----------
ok(LOY_MATS.every((m) => ITEMS[m.item]?.kind === "material" && !ITEMS[m.item].price), "วัตถุดิบ 5 ชนิด เป็นวัตถุดิบ ไม่มีราคาขาย NPC");
ok(ITEMS[LOY_TICKET]?.charBound === true && ITEMS[LOY_POTION]?.charBound === true, "ตั๋ว/ยาลอยกระทง ผูกตัวละคร");
ok(ITEMS[LOY_POTION]?.heal === 500 && ITEMS[LOY_POTION]?.sp === 500 && ITEMS[LOY_POTION]?.kind === "use", "ยาลอยกระทง HP 500 SP 500 ทันที (แบบ hw_potion)", ITEMS[LOY_POTION]);
ok(ITEMS.hw_potion.heal === ITEMS[LOY_POTION].heal && ITEMS.hw_potion.sp === ITEMS[LOY_POTION].sp, "เท่ายาบัฟฮาโลวีน");
ok(Object.values(LOY_ITEM).every((i) => !!ITEMS[i]), "ของรางวัลทุกชิ้นมีไอเทมจริง", Object.values(LOY_ITEM).filter((i) => !ITEMS[i]));
ok(LOY_WINGS.every((w) => WINGS.some((x) => x.kind === w.kind && x.item === w.item) && ITEMS[w.item]?.wingToggle && ITEMS[w.item]?.charBound), "ปีก 4 แบบ ใส่/ถอดได้ ผูกตัวละคร");
ok(loyWingPct("v2_loyleaf")?.atk === 5 && loyWingPct("v2_loylantern")?.atk === 5 && loyWingPct("v2_loyriver")?.matk === 5 && loyWingPct("v2_loymoon")?.matk === 5 && loyWingPct("v2_leaf") === null, "ปีก: ใบตอง/โคม ATK +5% · สายน้ำ/จันทร์เพ็ญ MATK +5%");
ok(["np_loy_leaf_item", "np_loy_lantern_item", "np_loy_moon_item", "np_loy_lotus_item", "np_loy_gold_item", "np_loy_full_item"].every((i) => NAMEPLATES.some((n) => n.item === i) && ITEMS[i]?.npToggle), "กรอบชื่อ 6 แบบ ใส่/ถอดได้");
const LOY_IDS = new Set([...LOY_MATS.map((m) => m.item), LOY_TICKET, LOY_POTION, ...LOY_WINGS.map((w) => w.item), ...NAMEPLATES.filter((n) => n.kind.startsWith("loy_")).map((n) => n.item), "wskin_loy_leaf_item", "wskin_loy_river_item", "wskin_loy_candle_item", "wskin_loy_lantern_item", "wskin_loy_moon_item", ...LOY_CARDS.map((c) => loyCardItem(c.id))]);
ok(!MALL_PRODUCTS.some((p) => p.grant.some((g) => LOY_IDS.has(g.item)) || p.id.startsWith("np_loy_")), "ไม่มีขายในร้านทอง");
ok(!Object.values(MOBS).some((m) => m.drop && LOY_IDS.has(m.drop.item)), "ไม่อยู่ในตารางดรอปมอนปกติ");
ok([...LOY_IDS].every((i) => !ITEMS[i]?.price), "ไม่มีราคาขาย/ซื้อที่ NPC", [...LOY_IDS].filter((i) => ITEMS[i]?.price));

// ---------- ดรอปวัตถุดิบ ----------
for (const [lv, item, pct] of [[1, "loy_m1", 5], [30, "loy_m2", 1], [80, "loy_m3", 0.2]] as const) {
  const N = 400_000; let n = 0;
  for (let i = 0; i < N; i++) if (rollLoyMats(lv, false, 1, rnd).includes(item)) n++;
  ok(Math.abs((n / N) * 100 - pct) < pct * 0.1, `Lv.${lv}: ${item} ~${pct}%`, (n / N) * 100);
}
ok(!Array.from({ length: 50_000 }).some(() => rollLoyMats(29, false, 1, rnd).includes("loy_m2")), "มอน Lv.29 ไม่ดรอปดอกดาวเรือง");
{ const N = 100_000; let n = 0; for (let i = 0; i < N; i++) if (rollLoyMats(10, true, 1, rnd).includes("loy_m4")) n++; ok(Math.abs((n / N) * 100 - 10) < 0.6, "บอสสนาม: กระทงใบตอง 10%", (n / N) * 100); }
{ const N = 200_000; let n = 0; for (let i = 0; i < N; i++) if (rollLoyMats(1, false, 2, rnd).includes("loy_m1")) n++; ok(Math.abs((n / N) * 100 - 10) < 0.5, "คืนวันเพ็ญ: ใบตอง ×2 = 10%", (n / N) * 100); }

// ---------- ลอยกระทง ----------
ok(Math.abs(LOY_RATES.reduce((a, b) => a + b, 0) - 100) < 1e-9, "อัตรารวม 100%");
ok(Math.abs(LOY_PRIZES.reduce((a, p) => a + loyPrizePct(p), 0) - 100) < 1e-9, "% ต่อชิ้นรวม 100%");
ok(Math.abs(loyPrizePct(LOY_PRIZES.find((p) => p.id === "potLoy")!) - 47.0) < 0.05 && Math.abs(loyPrizePct(LOY_PRIZES.find((p) => p.id === "wLantern")!) - 0.175) < 1e-9, "ยาลอยกระทง 47.0% · ปีกโคมลอย 0.175%");
{
  const N = 1_000_000, cnt = [0, 0, 0, 0];
  for (let i = 0; i < N; i++) cnt[rollLoyPrize(rnd).r]++;
  LOY_RATES.forEach((r, k) => ok(Math.abs((cnt[k] / N) * 100 - r) < Math.max(0.02, r * 0.06), `ระดับ ${k}: ~${r}%`, (cnt[k] / N) * 100));
}
{
  const N = 200_000; let bonusN = 0, bonusSum = 0;
  const plan = planLoyFloat(N, new Set(), rnd);
  for (const r of plan.results) if (r.bonus) { bonusN++; bonusSum += r.bonus; }
  ok(plan.results.every((r) => r.bonus === 0 || r.bonus === 1 || r.bonus === 2 || r.bonus === 3), "เหรียญแถม 1 ถึง 3");
  ok(Math.abs(bonusN / N - 0.5) < 0.005, "50% ได้เหรียญแถม", bonusN / N);
  ok(Math.abs(bonusSum / bonusN - 2) < 0.02, "เหรียญแถมเฉลี่ย 2", bonusSum / bonusN);
  ok(plan.coins === plan.results.reduce((a, r) => a + r.coins, 0), "เหรียญรวมตรงกับผลทุกใบ");
  ok(plan.results.filter((r) => r.id === "wMoon" && !r.dup).length <= 1, "ปีกจันทร์เพ็ญได้ครั้งเดียว ที่เหลือเป็นของซ้ำ");
}
{
  const own = new Set([LOY_ITEM.wLeaf, LOY_ITEM.npLeaf]);
  const always = (id: string) => { let k = 0; const ids = LOY_PRIZES.map((p) => p.id); return () => { const v = [((LOY_RATES[0] + 0.1) / 100), (ids.slice(6, 12).indexOf(id) + 0.5) / 6, 0.9][k++ % 3]; return v; }; };
  const p1 = planLoyFloat(1, own, always("wLeaf"));
  ok(p1.results[0].id === "wLeaf" && p1.results[0].dup && p1.results[0].coins === 10 && !p1.grant.length, "ปีกใบตองซ้ำ = 10 เหรียญ ไม่ได้ปีก", p1);
  const p2 = planLoyFloat(1, own, always("npLeaf"));
  ok(p2.results[0].dup && p2.results[0].coins === 3, "กรอบชื่อซ้ำ = 3 เหรียญ", p2);
  const p3 = planLoyFloat(1, new Set(), always("npLantern"));
  ok(!p3.results[0].dup && p3.grant[0]?.[0] === LOY_ITEM.npLantern, "ของใหม่ = ได้ของ");
  const p4 = planLoyFloat(1, new Set(), always("card2"));
  ok(!!p4.grant[0] && LOY_CARDS.some((c) => c.t === 2 && loyCardItem(c.id) === p4.grant[0][0]), "การ์ด ★2 สุ่ม 1 ใน 5 (ไม่มีซ้ำ)", p4.grant);
}
ok(JSON.stringify(loyFloatCost(1, 2)) === '{"tickets":1,"merit":0}' && JSON.stringify(loyFloatCost(1, 0)) === '{"tickets":0,"merit":90}', "ลอย 1 ใบ: ตั๋วก่อน ไม่มีตั๋ว = 90 แต้มบุญ");
ok(JSON.stringify(loyFloatCost(10, 3)) === '{"tickets":3,"merit":630}' && JSON.stringify(loyFloatCost(10, 50)) === '{"tickets":10,"merit":0}' && loyFloatCost(10, 0).merit === 900, "ลอย 10 ใบ: ตั๋วก่อน ที่เหลือใบละ 90 (ไม่มีตั๋ว = 900)");

// ---------- แลกแต้มบุญ ----------
{
  const have = (m: Record<string, number>) => (i: string) => m[i] ?? 0;
  const p = planLoyExchange([10, 2, 1, 0, 0], have({ loy_m1: 10, loy_m2: 2, loy_m3: 1 }), LOY_EX_DAILY);
  ok(p.ok && p.pts === 10 + 10 + 25, "แต้ม 1/5/25/100/500", p);
  ok(!planLoyExchange([11, 0, 0, 0, 0], have({ loy_m1: 10 }), LOY_EX_DAILY).ok, "ของไม่พอ = ไม่ได้");
  const cap = planLoyExchange([0, 0, 0, 0, 11], have({ loy_m5: 11 }), LOY_EX_DAILY);
  ok(!cap.ok && cap.code === "DAILY_CAP", "เกินโควตาวันละ 5,000 = ไม่ได้");
  ok(!planLoyExchange([1.5, 0, 0, 0, 0], have({ loy_m1: 10 }), 1500).ok && !planLoyExchange([1, 0], have({}), 1500).ok && !planLoyExchange("x", have({}), 1500).ok, "คำขอผิดรูปแบบ = ไม่ได้");
  const now = TH(2026, 11, 20, 12), st: LoyState = { merit: 0, xd: loyDay(now), xt: LOY_EX_DAILY - 100 };
  ok(loyExLeft(st, now) === 100 && loyExLeft(st, TH(2026, 11, 21, 5)) === LOY_EX_DAILY, "โควตาเหลือ · วันใหม่ 05:00 เต็มใหม่");
}

// ---------- ภารกิจ ----------
ok(LOY_MISSIONS.length === 11 && LOY_DAILY_TOTAL === 500 && LOY_ALL_BONUS === 90, "11 ภารกิจ + โบนัส 90 = 500 ต่อวัน");
{
  const now = TH(2026, 11, 20, 12), st: LoyState = { merit: 0 };
  ok(loyClaimMission(st, "login", now) === "NOT_DONE", "ยังไม่ทำ = รับไม่ได้");
  loyAddCount(st, "login", 1, now); loyAddCount(st, "login", 1, now);
  ok(loyMsToday(st, now).c.login === 1, "ตัวนับไม่เกินเป้า");
  for (let i = 0; i < 1500; i++) loyAddCount(st, "kill", 1, now);
  ok(loyMsToday(st, now).c.kill === 1000, "ล่ามอนนับถึง 1,000 (เป้าสูงสุด)");
  const r = loyClaimMission(st, "login", now);
  ok(typeof r === "object" && r.merit === 30 && st.merit === 30, "รับเข้าเกมวันนี้ +30", r);
  ok(loyClaimMission(st, "login", now) === "DONE" && st.merit === 30, "รับซ้ำไม่ได้");
  ok(loyClaimMission(st, LOY_ALL_ID, now) === "NOT_DONE", "ยังไม่ครบทุกข้อ = รับโบนัสไม่ได้");
  ok(loyClaimMission(st, "nope", now) === "BAD_REQUEST", "รหัสผิด");
  const next = TH(2026, 11, 21, 5);
  ok(loyMsToday(st, next).c.kill === undefined && loyClaimMission(st, "login", next) === "NOT_DONE", "รีเซ็ต 05:00 วันถัดไป");
  const all: LoyState = { merit: 0 };
  for (const m of LOY_MISSIONS) loyAddCount(all, m.counter, m.target, now);
  let sum = 0;
  for (const m of LOY_MISSIONS) { const x = loyClaimMission(all, m.id, now); if (typeof x === "object") sum += x.merit; }
  const b = loyClaimMission(all, LOY_ALL_ID, now);
  ok(typeof b === "object" && sum + b.merit === 500 && all.merit === 500, "ทำครบรับรวม 500", { sum, b });
  const moon: LoyState = { merit: 0 };
  loyAddCount(moon, "login", 1, LOY_MOON_FROM);
  const mr = loyClaimMission(moon, "login", LOY_MOON_FROM);
  ok(typeof mr === "object" && mr.merit === 60, "คืนวันเพ็ญรับแต้มบุญภารกิจ ×2", mr);
}
{
  const raw = { loy: { merit: -50, coins: 7, fl: 120, ex: 3000, xd: 5, xt: 100, mile: [1000, 999], tt: ["t1", "zz"], ms: { d: 9, c: { kill: 99999, bad: 3 }, got: ["login", "evil"] } } };
  const q = parseLog(raw).loy;
  ok(!!q && q.merit === -50 && q.coins === 7 && q.fl === 120 && q.mile?.join() === "1000" && q.tt?.join() === "t1" && q.ms?.c.kill === 1000 && q.ms.got.join() === "login", "บันทึก/อ่านสถานะ (กรองค่าผิด)", q);
  ok(parseLoy(null) === undefined, "ไม่มีสถานะ");
}

// ---------- รางวัลสะสม / ฉายา ----------
ok(LOY_MILES.map((m) => m.at).join() === "1000,3000,6000,10000,20000,40000", "รางวัลสะสม 6 ขั้น");
ok([1, 2, 3].every((n) => ACH_BY_ID.get(loyTitleId(n))?.plate?.box), "ฉายา 3 ระดับ มีกล่องข้อความ");
ok(ACH_BY_ID.get(loyTitleId(1))?.title === "ศิษย์นางนพมาศ" && ACH_BY_ID.get(loyTitleId(3))?.title === "เจ้าแห่งคืนเพ็ญ", "ชื่อฉายา");

// ---------- ร้านแลก ----------
ok(LOY_SHOP.length === 31 && LOY_SHOP.every((s) => s.lim > 0 && s.price > 0 && !!ITEMS[s.item]), "ร้านแลก 31 รายการ (รวมบัตร x2 EXP/ดรอป) มีขีดจำกัด/ราคา/ไอเทมจริง");

// ---------- ฐานข้อมูล: ขีดจำกัดต่อบัญชี · โปรเติมครั้งเดียว · ช่วงวันที่ยอดเติม ----------
function mkDb() {
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE mall_log (req TEXT PRIMARY KEY, user_id TEXT NOT NULL, product TEXT NOT NULL, qty INTEGER NOT NULL, gold INTEGER NOT NULL, created_at INTEGER NOT NULL)");
  db.exec("CREATE TABLE payments (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, provider TEXT NOT NULL, thb INTEGER NOT NULL, gold INTEGER NOT NULL, created_at INTEGER NOT NULL)");
  const mk = (sql: string, params: unknown[] = []) => ({
    bind: (...v: unknown[]) => mk(sql, v.map((x) => (x === undefined ? null : x))),
    all: async <T,>() => ({ results: db.prepare(sql).all(...(params as never[])) as T[] }),
    first: async <T,>() => ((db.prepare(sql).get(...(params as never[])) as T | undefined) ?? null),
    sql, params,
  });
  return { raw: db, d1: { prepare: (sql: string) => mk(sql), batch: async (st: ReturnType<typeof mk>[]) => st.map((s) => ({ meta: { changes: Number(db.prepare(s.sql).run(...(s.params as never[])).changes) } })) } };
}
await (async () => {
  const { raw, d1 } = mkDb();
  const now = TH(2026, 11, 20, 12);
  const lim = LOY_SHOP.find((s) => s.id === "mvO")!;   // จำกัด 2
  const r1 = await loyShopRecord(d1, { userId: "u1", req: "a", id: lim.id, lim: lim.lim, now });
  const r1b = await loyShopRecord(d1, { userId: "u1", req: "a", id: lim.id, lim: lim.lim, now });
  const r2 = await loyShopRecord(d1, { userId: "u1", req: "b", id: lim.id, lim: lim.lim, now });
  const r3 = await loyShopRecord(d1, { userId: "u1", req: "c", id: lim.id, lim: lim.lim, now });
  ok(r1 && !r1b && r2 && !r3, "ร้านแลก: จำกัด 2 ครั้งต่อบัญชี · reqId ซ้ำไม่นับซ้ำ", [r1, r1b, r2, r3]);
  ok(await loyShopRecord(d1, { userId: "u2", req: "a", id: lim.id, lim: lim.lim, now }), "บัญชีอื่นนับแยก");
  const c = await loyAcctCounts(d1, "u1");
  ok(c.shop.mvO === 2, "อ่านจำนวนที่แลกของบัญชี", c);
  ok((raw.prepare("SELECT COUNT(*) AS n FROM mall_log WHERE user_id = 'u1'").get() as { n: number }).n === 0, "ไม่ปนกับประวัติร้านทองของตัวละคร");
  // โปรเติม
  const pay = (id: string, thb: number, at: number, uid = "u1") => raw.prepare("INSERT INTO payments VALUES (?, ?, 'slip2go', ?, 0, ?)").run(id, uid, thb, at);
  pay("p0", 5000, LOY_TOPUP_FROM - 1);   // ก่อน 17 พ.ย. ไม่นับ
  pay("p1", 300, LOY_TOPUP_FROM);
  pay("p2", 700, TH(2026, 11, 25));
  pay("p3", 9000, LOY_END);   // หลังจบไม่นับ
  pay("p4", 4000, TH(2026, 11, 22), "u2");
  ok(await loyTopupThb(d1, "u1") === 1000 && await loyTopupThb(d1, "u2") === 4000, "ยอดเติมนับเฉพาะ 17 ถึง 30 พ.ย. ของบัญชีนั้น");
  const t1 = await loyTopClaim(d1, "u1", 1000, now), t2 = await loyTopClaim(d1, "u1", 1000, now);
  ok(t1 && !t2, "รับโปรเติมขั้นเดียวกันได้ครั้งเดียวต่อบัญชี (ทุกตัวละคร)");
  ok((await loyAcctCounts(d1, "u1")).topGot.join() === "1000", "อ่านขั้นที่รับแล้ว");
  ok(LOY_TOPUP.map((t) => t.baht).join() === "100,300,500,1000,3000,5000,10000", "โปรเติม 7 ขั้น");
  ok(LOY_TOPUP.find((t) => t.baht === 5000)!.rewards.some((r) => r.tbox === 1) && LOY_TOPUP.find((t) => t.baht === 10000)!.rewards.some((r) => r.tbox === 2) && LOY_TOPUP.find((t) => t.baht === 10000)!.rewards.some((r) => r.monkey), "฿5,000 กล่อง T1+ · ฿10,000 กล่อง T2+ +5 และลิงศึก");
})();

console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
