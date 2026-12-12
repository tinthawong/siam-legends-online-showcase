// เทสต์อีเวนต์ฮาโลวีน (shared/halloween.ts): ระดับแคนดี้ตามเลเวล · โอกาสดรอป · แผนแลกแต้ม
// รัน: sed tools/run_test_world_boss.mjs (เปลี่ยนชื่อไฟล์) หรือ node <runner> tools/test_halloween.ts
import { CANDIES, HW_DAILY_EXCHANGE_PTS, candyTierFor, hwAddExchanged, hwExchangeLeft, planExchange, rollCandy, parseHw, thaiDay } from "../shared/halloween";
import { ITEMS } from "../shared/items";
import { HW_BUY_GOLD, HW_BUY_PTS, HW_MILES, HW_MISSIONS, HW_PRIZES, hwMsProgress, hwMsToday, hwPullCost, planPull, rollMileNameplate, rollPrize } from "../shared/halloweenGacha";

let pass = 0, fail = 0;
const ok = (c: boolean, name: string, extra?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", name, extra ?? ""); } };

ok(CANDIES.every((c) => ITEMS[c.item]?.kind === "material" && ITEMS[c.item].icon === c.icon), "แคนดี้ 5 ระดับเป็นไอเทมวัตถุดิบ มีไอคอน");
ok(CANDIES.map((c) => c.pts).join() === "1,5,25,100,500", "แต้ม 1/5/25/100/500");
const tiers: [number, string][] = [[1, "candy_t1"], [29, "candy_t1"], [30, "candy_t2"], [79, "candy_t2"], [80, "candy_t3"], [139, "candy_t3"], [140, "candy_t4"], [199, "candy_t4"], [200, "candy_t5"], [250, "candy_t5"]];
ok(tiers.every(([lv, it]) => candyTierFor(lv).item === it), "ระดับตามเลเวลมอน (ปูนา Lv.1 = ลูกอมเดี่ยว)", tiers.map(([lv]) => candyTierFor(lv).item));
for (const [lv, pct] of [[1, 40], [50, 8], [100, 1.6], [150, 0.4], [210, 0.08]] as const) {
  const N = 200_000; let n = 0;
  for (let i = 0; i < N; i++) if (rollCandy(lv, false)) n++;
  ok(Math.abs((n / N) * 100 - pct) < Math.max(0.05, pct * 0.1), `Lv.${lv}: ดรอป ~${pct}%`, (n / N) * 100);
}
ok(rollCandy(10, true, () => 0.1) === "candy_t4" && rollCandy(10, true, () => 0.5) === "candy_t3", "บอสสนาม: t3 แน่นอน · 20% เป็น t4");
const have = (m: Record<string, number>) => (i: string) => m[i] ?? 0;
const p = planExchange([3, 2, 1, 0, 0], have({ candy_t1: 3, candy_t2: 2, candy_t3: 1 }), true);
ok(p.ok && p.pts === 3 + 10 + 25, "แลก 3+2+1 ชิ้น = 38 แต้ม", p);
ok((planExchange([4, 0, 0, 0, 0], have({ candy_t1: 3 }), true) as { code: string }).code === "NOT_ENOUGH", "เกินที่มี = NOT_ENOUGH");
ok((planExchange([0, 0, 0, 0, 0], have({}), true) as { code: string }).code === "NOTHING", "ไม่ได้เลือก = NOTHING");
ok((planExchange([1, 0, 0, 0, 0], have({ candy_t1: 1 }), false) as { code: string }).code === "CLOSED", "หมดเวลา = CLOSED");
ok((planExchange([1.5, 0, 0, 0, 0], have({ candy_t1: 3 }), true) as { code: string }).code === "BAD_REQUEST" && (planExchange([-1, 0, 0, 0, 0], have({}), true) as { code: string }).code === "BAD_REQUEST" && (planExchange([1], have({}), true) as { code: string }).code === "BAD_REQUEST", "จำนวนแปลก/ติดลบ/ความยาวผิด = BAD_REQUEST");
ok(parseHw({ pts: 922 })?.pts === 922 && parseHw({ pts: "x" })?.pts === 0 && parseHw(null) === undefined, "อ่านแต้มจาก quests.hw");

// โควตาแลกวันละ 6,000 แต้ม (เวลาไทย)
const T = Date.UTC(2026, 9, 25, 5);   // 12:00 เวลาไทย
ok(HW_DAILY_EXCHANGE_PTS === 6000 && hwExchangeLeft(undefined, T) === 6000, "ยังไม่เคยแลก = แลกได้ 6,000");
let st = hwAddExchanged({ pts: 100 }, 5500, T);
ok(st.pts === 5600 && hwExchangeLeft(st, T) === 500, "แลก 5,500 แล้วเหลือ 500 แต้ม", st);
ok((planExchange([0, 0, 0, 0, 2], have({ candy_t5: 2 }), true, hwExchangeLeft(st, T)) as { code: string }).code === "DAILY_CAP", "เกินโควตา = DAILY_CAP");
ok(planExchange([0, 0, 0, 0, 1], have({ candy_t5: 1 }), true, hwExchangeLeft(st, T)).ok, "พอดีโควตา 500 = แลกได้");
st = hwAddExchanged(st, 500, T);
ok(hwExchangeLeft(st, T) === 0 && hwExchangeLeft(st, T + 12 * 3_600_000) === 6000, "ครบแล้ว = 0 · เลยเที่ยงคืนไทย = ได้ใหม่ 6,000");
ok(hwExchangeLeft(st, Date.UTC(2026, 9, 25, 16, 59)) === 0 && hwExchangeLeft(st, Date.UTC(2026, 9, 25, 17, 0)) === 6000, "ตัดวันที่ 00:00 เวลาไทย (17:00 UTC)");
ok(hwAddExchanged(st, 10, T + 86_400_000).today === 10, "วันใหม่เริ่มนับ 0");
const rt = parseHw(JSON.parse(JSON.stringify(st)));
ok(rt?.day === st.day && rt?.today === 6000 && rt?.pts === st.pts, "บันทึก/อ่านโควตาจาก quests.hw", rt);

// กาชาหน้ากิจกรรม (shared/halloweenGacha.ts · แพ็ก v2)
{
  const N = 400_000, cnt = [0, 0, 0, 0];
  for (let i = 0; i < N; i++) cnt[rollPrize().r]++;
  const pct = cnt.map((c) => (c / N) * 100);
  ok(Math.abs(pct[0] - 94.5) < 0.3 && Math.abs(pct[1] - 4) < 0.15 && Math.abs(pct[2] - 1) < 0.08 && Math.abs(pct[3] - 0.5) < 0.06, "อัตรา 94.5 / 4 / 1 / 0.5", pct);
}
ok(hwPullCost(1) === 100 && hwPullCost(10) === 900 && HW_BUY_PTS === 500 && HW_BUY_GOLD === 500, "สุ่ม 100 / 10 ครั้ง 900 · ซื้อ 500 แต้ม 500 ทอง");
ok(HW_PRIZES.every((p) => !p.item || ITEMS[p.item]), "ของรางวัลทุกชิ้นมีไอเทมจริง", HW_PRIZES.filter((p) => p.item && !ITEMS[p.item]).map((p) => p.item));
ok(HW_PRIZES.filter((p) => p.r > 0).every((p) => ITEMS[p.item]?.charBound), "ปีก/สกิน/กรอบชื่อฮาโลวีนผูกตัวละคร");
ok(HW_PRIZES.filter((p) => p.r === 0).map((p) => p.item).join() === "potion_red_big,potion_sky_big,hw_potion,,exp_ticket_1h,drop_ticket_1h", "ช่องธรรมดา = ยาเน้น (ไม่มีทอง)");
{
  const seq = (xs: number[]) => { let i = 0; return () => xs[i++ % xs.length]; };
  // r: 99.9 → ปีก (ช่วงสุดท้าย) · เลือกแบบแรก 0 · เหรียญแถม 0.9 ≥ 0.7 = ไม่ได้
  const wing0 = HW_PRIZES.find((p) => p.cat === "wing")!;
  const a1 = planPull(1, new Set(), seq([99.9 / 100, 0, 0.9]));
  ok(a1.results[0].id === wing0.id && !a1.results[0].dup && a1.grant[0][0] === wing0.item && a1.coins === 0, "ได้ปีกใหม่ = ไอเทมเข้ากระเป๋า", a1);
  const a2 = planPull(1, new Set([wing0.item]), seq([99.9 / 100, 0, 0.1, 0.99]));
  ok(a2.results[0].dup && a2.grant.length === 0 && a2.coins === (wing0.coins ?? 0) + 4 && a2.bonus === 4, "ปีกซ้ำ = เหรียญแทน + เหรียญแถม 1–4", a2);
  const a3 = planPull(10, new Set(), seq([99.9 / 100, 0, 0.9]));
  ok(a3.results.filter((r) => r.dup).length === 9 && a3.grant.length === 1, "ปีกเดียวกันในรอบเดียว: ครั้งหลังเป็นของซ้ำ", a3.results.map((r) => r.dup));
}
{
  const N = 100_000; let coin = 0;
  for (let i = 0; i < N / 10; i++) coin += planPull(10, new Set()).bonus;
  ok(Math.abs(coin / N - 1.75) < 0.05, "เหรียญแถมเฉลี่ย ~1.75/ครั้ง (70% × 1–4)", coin / N);
}
ok(HW_MILES.map((m) => m.at).join() === "500,1500,3000" && !HW_MILES.some((m) => /ปีก|สกิน/.test(m.label)), "รางวัลสะสมไม่มีปีก/สกิน");
{
  const nps = HW_PRIZES.filter((p) => p.cat === "np").map((p) => p.item);
  const r = rollMileNameplate(new Set(nps.slice(0, 3)));
  ok("item" in r && r.item === nps[3], "กรอบชื่อสุ่มจากแบบที่ยังไม่มี", r);
  ok("coins" in rollMileNameplate(new Set(nps)), "มีครบ = เหรียญแทน");
}
{
  const T2 = Date.UTC(2026, 9, 26, 5), ms = hwMsToday({ pts: 0, ms: { day: thaiDay(T2), kills: 40, got: ["login"] } }, T2);
  ok(ms.kills === 40 && hwMsProgress(HW_MISSIONS[0], ms) === 40 && hwMsProgress(HW_MISSIONS[1], ms) === 1, "ภารกิจวันนี้: นับฆ่ามอน · เข้าเกม = ครบ");
  ok(hwMsToday({ pts: 0, ms: { day: thaiDay(T2) - 1, kills: 99, got: ["kill"] } }, T2).kills === 0, "วันใหม่ภารกิจเริ่มนับใหม่");
  const enhM = HW_MISSIONS.find((m) => m.id === "enh")!;
  ok(enhM.need === 50 && enhM.pts === 100 && hwMsProgress(enhM, { kills: 0, enh: 12 }) === 12 && hwMsProgress(enhM, { kills: 0 }) === 0, "ภารกิจตีบวก 50 ครั้ง +100");
  ok(parseHw({ pts: 0, ms: { day: 3, kills: 1, enh: 7, got: [] } })?.ms?.enh === 7, "บันทึก/อ่านจำนวนตีบวกวันนี้");
  ok(parseHw({ pts: -300, coins: 12, total: 900, mile: [500], ms: { day: 5, kills: 3, got: ["login"] } })?.pts === -300, "แต้มติดลบได้ (ใช้แต้มที่ซื้อด้วยทอง)");
}

console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
