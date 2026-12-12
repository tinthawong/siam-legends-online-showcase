// วิกิ: โอกาสดรอปอุปกรณ์ที่คำนวณ (tools/wiki_db.ts gearOdds) ต้องตรงกับการสุ่มจริงของ server (shared/gearDrops.ts rollMapGearDrops)
//   node tools/run_build_wiki.mjs ไม่รันไฟล์นี้ · รัน: sed "s#tools/build_wiki.ts#tools/test_wiki_drops.ts#" tools/run_build_wiki.mjs > _t.mjs && node _t.mjs
import { MOBS } from "../shared/game";
import { MAPS } from "../shared/map";
import { rollMapGearDrops } from "../shared/gearDrops";
import { gearOdds } from "./wiki_db";

let pass = 0, fail = 0;
const ok = (c: boolean, name: string, extra?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", name, extra ?? ""); } };
let seed = 12345;
const rnd = () => { seed = (seed + 0x6d2b79f5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const mapOf = new Map<string, string>();
for (const id of Object.keys(MAPS)) for (const k of Object.keys((MAPS as Record<string, { zones?: Record<string, unknown> }>)[id].zones ?? {})) if (MOBS[k] && !mapOf.has(k)) mapOf.set(k, id);
const picks = [...mapOf.keys()].filter((k) => !MOBS[k].dummy);
const sample = [picks[0], picks[Math.floor(picks.length / 3)], picks[Math.floor((2 * picks.length) / 3)], picks[picks.length - 1], ...picks.filter((k) => MOBS[k].boss).slice(0, 3)];
for (const k of sample) {
  const m = MOBS[k], map = mapOf.get(k)!, boss = m.boss === true, N = boss ? 40_000 : 400_000;
  const exact = gearOdds(map, m.level ?? 1, boss);
  const cnt = new Map<string, number>();
  for (let i = 0; i < N; i++) for (const g of rollMapGearDrops(map, m.level ?? 1, boss, rnd)) cnt.set(g.item, (cnt.get(g.item) ?? 0) + 1);
  const totE = [...exact.values()].reduce((a, b) => a + b, 0), totS = ([...cnt.values()].reduce((a, b) => a + b, 0) / N) * 100;
  ok(Math.abs(totE - totS) <= Math.max(0.15 * totS, 0.05), `${m.name} (${map}${boss ? " บอส" : ""}) โอกาสได้อุปกรณ์รวม ${totE.toFixed(3)}% ≈ สุ่มจริง ${totS.toFixed(3)}%`, { totE, totS });
  const missing = [...cnt.keys()].filter((id) => !exact.has(id));
  ok(missing.length === 0, `${m.name}: ทุกชิ้นที่สุ่มได้จริงอยู่ในตาราง`, missing.slice(0, 5));
  const extra = [...exact.keys()].filter((id) => !cnt.has(id) && exact.get(id)! * N / 100 > 8);
  ok(extra.length === 0, `${m.name}: ชิ้นในตารางที่โอกาสพอควรสุ่มได้จริง`, extra.slice(0, 5));
}
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
