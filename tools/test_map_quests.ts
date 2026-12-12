// เควสประจำแมพ Lv.12–100 (tools/gen_map_quests.ts → shared/data/quests_maps.json · ผู้ใช้สั่ง 2026-10-30)
// ตรวจ: เป้าหมายมีจริง/เกิดในแมพของ NPC · ของที่ต้องเก็บดรอปจากมอนในแมพนั้น · NPC ยืนบนช่องเดินได้ · สายเควสต่อกัน · รางวัลครึ่งเลเวล
import RAW from "../shared/data/quests_maps.json";
import { NPCS, QUESTS, questExpReward } from "../shared/quests";
import { MAPS } from "../shared/map";
import { MOBS, expToNext } from "../shared/game";
import { DROP_OF_MOB, ITEMS } from "../shared/items";
import MONSTERS from "../shared/data/monsters.json";
import { offerable } from "../shared/questAuto";

let pass = 0, fail = 0;
const ok = (c: boolean, m: string, ...x: unknown[]) => { if (c) pass++; else { fail++; console.log("  ✗", m, ...x); } };
const raw = RAW as { id: string; npc: string; requires: string[]; type: string; target: string; minLevel: number }[];
ok(raw.length >= 66, "เควสแมพครบ (6 แมพ)", raw.length);
const mobOfDrop = new Map(Object.entries(DROP_OF_MOB).map(([mob, item]) => [item, mob]));
let bad: string[] = [];
for (const r of raw) {
  const q = QUESTS[r.id], npc = NPCS[r.npc];
  if (!q || !q.enabled || !npc) { bad.push(`${r.id}: ไม่มีในเกม/NPC`); continue; }
  const map = MAPS[npc.map];
  if (q.type === "kill" && (!MOBS[q.target] || !map.zones[q.target])) bad.push(`${r.id}: ${q.target} ไม่เกิดใน ${npc.map}`);
  if (q.type === "collect") {
    const mob = mobOfDrop.get(q.target), name = (MONSTERS as { id: string; name: string }[]).find((m) => m.id === mob)?.name;
    const id = Object.entries(MOBS).find(([, d]) => d.name === name)?.[0];
    if (!ITEMS[q.target] || !id || !map.zones[id]) bad.push(`${r.id}: ${q.target} ไม่ได้ดรอปจากมอนใน ${npc.map}`);
  }
  if (q.type === "talk" && !NPCS[q.target]) bad.push(`${r.id}: ไม่มี NPC ${q.target}`);
  if (q.levelFrac !== 0.5) bad.push(`${r.id}: levelFrac ${q.levelFrac}`);
  for (const p of q.requires) if (!QUESTS[p] || QUESTS[p].npc !== q.npc) bad.push(`${r.id}: requires ${p} ไม่ใช่สายเดียวกัน`);
}
ok(!bad.length, "ทุกเควส: เป้าหมายมีจริงในแมพของ NPC · ของเก็บดรอปจากมอนในแมพ · ครึ่งเลเวล · สายต่อกันใน NPC เดียว", bad.slice(0, 8));
bad = [];
for (const id of new Set(raw.map((r) => r.npc))) { const n = NPCS[id]; if (!n || !MAPS[n.map].isWalkable(n.x, n.y)) bad.push(id); }
ok(!bad.length, "NPC ประจำแมพทุกตัวยืนบนช่องเดินได้", bad);
const q1 = QUESTS["mq_tn_01"];
ok(questExpReward(q1, q1.minLevel) === Math.round(expToNext(q1.minLevel) / 2), "รางวัลครึ่งเลเวล (เลเวลไม่เกินเควส +2)", questExpReward(q1, q1.minLevel));
ok(questExpReward(q1, q1.minLevel + 10) === q1.reward.exp && q1.reward.exp > 0, "เลเวลเกินเควสมาก = EXP ก้อนเล็ก", questExpReward(q1, q1.minLevel + 10));
const log = { active: {}, done: [] as string[] };
ok(offerable(q1, 10, log as never, "thung-na") && !offerable(q1, 9, log as never, "thung-na") && !offerable(q1, 10, log as never, "ban-pak-ao"), "เควสแรกทุ่งนาเสนอเองเมื่อ Lv.10 อยู่ในทุ่งนา");
ok(!offerable(QUESTS["mq_tn_02"], 12, log as never, "thung-na"), "เควสถัดไปต้องทำเควสก่อนหน้าก่อน");
const firsts = raw.filter((r) => !r.requires.length);
ok(firsts.length === 6 && firsts.every((r) => r.id.endsWith("_01")), "เควสแรกของแต่ละแมพไม่ต้องทำแมพก่อนหน้า (ผู้เล่นเดิมเลเวลถึงก็รับได้)", firsts.map((r) => r.id));
ok(Math.max(...raw.map((r) => r.minLevel)) <= 100 && Math.min(...raw.map((r) => r.minLevel)) >= 10, "ช่วงเลเวล 10–100");
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
