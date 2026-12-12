// สร้าง tools/golden/gear_baseline.json จากโค้ด "ก่อนงานอุปกรณ์เล่นได้จริง" (baseline = integration/all ปลาย 7cf8d34)
// ไฟล์ golden นี้สร้างครั้งเดียวจาก baseline แล้ว commit · เทสต์ test_equip_wearable.ts เทียบกับมัน (สวิตช์ปิด = ต้องเท่าเดิม)
// รัน (บน baseline เท่านั้น): node tools/run_ts.mjs tools/gen_gear_golden.ts
import { writeFileSync } from "node:fs";
import { EQUIP, SLOTS, gearOf, slotsFor } from "../shared/equipment";
import { derive, newStats } from "../shared/game";
import { ITEMS } from "../shared/items";
import { enhanceCost, tierMultOf, tierOf } from "../shared/enhanceConfig";

const OLD = ["straw_hat", "sickle", "iron_helmet", "sai_sin"];
const slotKeys = SLOTS.map((s) => s.key);
const statsA = newStats();
const statsB = { ...newStats(), str: 40, agi: 25, vit: 60, int: 30, dex: 35, luk: 20 };
const cases: Record<string, unknown>[] = [];
const sets: Record<string, string>[] = [{}];
for (const it of OLD) for (const s of slotKeys) if (slotsFor(it).includes(s)) sets.push({ [s]: it });
sets.push({ weapon: "sickle", head_top: "straw_hat", head_mid: "iron_helmet", acc1: "sai_sin" });
sets.push({ weapon: "sickle", head_top: "iron_helmet", acc1: "sai_sin", acc2: "sai_sin" });
for (const eq of sets) for (const enh of [0, 1, 5, 10]) for (const level of [1, 10, 50, 250]) for (const [sn, st] of [["A", statsA], ["B", statsB]] as const) {
  const lv: Record<string, number> = {}; for (const s of Object.keys(eq)) lv[s] = enh;
  const g = gearOf(eq as never, lv), d = derive(level, st, g);
  cases.push({ eq, enh, level, st: sn, gear: g, derived: d });
}
const items: Record<string, unknown> = {};
for (const [id, d] of Object.entries(ITEMS)) items[id] = { ...d, slots: slotsFor(id), tier: tierOf(id), tierMult: tierMultOf(id), cost0: enhanceCost(id, 0), cost9: enhanceCost(id, 9) };
writeFileSync("tools/golden/gear_baseline.json", JSON.stringify({ baseline: "7cf8d34", equip: EQUIP, items, cases }, null, 1), "utf8");
console.log(`golden: ${cases.length} cases, ${Object.keys(items).length} items, ${Object.keys(EQUIP).length} equip`);
