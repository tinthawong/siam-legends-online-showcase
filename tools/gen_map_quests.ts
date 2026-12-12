// สร้างเควสประจำแมพ Lv.12–100 (ผู้ใช้สั่ง 2026-10-30 "เพิ่มเควสแต่ละแมพจนถึงเวล 100")
// แบบสายมือใหม่ (ลุงทิศ q101–q120): มอนธรรมดาแต่ละตัว = ล่า + เก็บของดรอป · ปิดด้วยบอสแมพ · แล้วส่งต่อไปหา NPC แมพถัดไป
// รางวัล: ครึ่งเลเวลต่อเควส (level_frac 0.5) + เบี้ย + ยา · NPC ประจำแมพ (shared/data/npcs.json + npcs ใน layout)
// รัน: node tools/run_ts.mjs tools/gen_map_quests.ts → shared/data/quests_maps.json (ห้ามแก้ไฟล์นั้นด้วยมือ แก้ที่นี่แล้วรันใหม่)
import { writeFileSync } from "node:fs";
import MONSTERS from "../shared/data/monsters.json";
import { MOBS, expToNext } from "../shared/game";
import { DROP_OF_MOB, ITEMS } from "../shared/items";
import { mobMoneyRange } from "../shared/lootSellConfig";

interface MapQ { map: string; th: string; npc: string; npcName: string; key: string; potion: string; place: string }
const CHAIN: MapQ[] = [
  { map: "thung-na", th: "ทุ่งนาริมคลอง", npc: "npc_farmer", npcName: "ลุงบุญ", key: "tn", potion: "potion_red", place: "ทุ่งนา" },
  { map: "pa-chai-len", th: "ป่าชายเลน", npc: "npc_mangrove_fisher", npcName: "ป้าแจ่ม", key: "pcl", potion: "potion_red_mid", place: "ป่าโกงกาง" },
  { map: "peat", th: "ป่าพรุสวนยาง", npc: "npc_peat_hunter", npcName: "พรานเหิน", key: "peat", potion: "potion_red_mid", place: "ป่าพรุ" },
  { map: "emerald-cave", th: "เขาหินปูนถ้ำมรกต", npc: "npc_cave_explorer", npcName: "นายแก้ว", key: "cave", potion: "potion_red_big", place: "ถ้ำมรกต" },
  { map: "rainforest-waterfall", th: "ป่าดิบชื้นน้ำตก", npc: "npc_forest_keeper", npcName: "ตาเทพ", key: "fall", potion: "potion_red_big", place: "ป่าน้ำตก" },
  { map: "red-field", th: "ทุ่งดินแดง", npc: "npc_red_general", npcName: "ขุนศึกเฒ่า", key: "red", potion: "potion_red_xl", place: "ทุ่งดินแดง" },
];
const KILL_N = 10, COLLECT_N = 6, LEVEL_FRAC = 0.5;
const nameOf = (id: string) => ITEMS[id]?.name ?? id;
const mobIdOf = (name: string) => Object.entries(MOBS).find(([, d]) => (d.name === name || d.name.startsWith(`${name} (`)) && !d.towerOnly && !d.bossFight)?.[0];

const out: unknown[] = [];
const killText = (m: MapQ, mob: string, n: number, i: number) => [
  { offer: `${mob}ใน${m.place}ชุมขึ้นทุกวัน ช่วย${m.npcName}ล่าให้ ${n} ตัวได้ไหม`, progress: `${mob}ยังเหลืออีกเยอะ ค่อย ๆ ล่าไป อย่าลืมกินยา`, done: `ดีมาก! ${m.place}สงบลงเยอะเลย` },
  { offer: `ได้ยินว่า${mob}ทำร้ายคนผ่านทางบ่อย ไปจัดการมันสัก ${n} ตัว`, progress: `ยังไม่ครบนะ ${mob}มันตีกลับแรงกว่าที่คิด`, done: `ฝีมือไม่เลว ${m.npcName}ฝากงานต่อไปได้แล้ว` },
][i % 2];
const collectText = (m: MapQ, item: string, mob: string, n: number) => ({
  offer: `${item}จาก${mob}เอาไปใช้ทำของได้หลายอย่าง เก็บมาให้ ${n} ชิ้นนะ`,
  progress: `${mob}ไม่ได้ทิ้ง${item}ทุกตัว ล่าต่ออีกหน่อย`,
  done: `${item}ครบแล้ว ขอบใจมาก นี่ค่าแรงของเจ้า`,
});

CHAIN.forEach((m, mi) => {
  const rows = (MONSTERS as { id: string; name: string; map: string; level: number; boss: boolean; moneyMin: number; moneyMax: number }[]).filter((x) => x.map === m.th);
  const normals = rows.filter((x) => !x.boss), boss = rows.find((x) => x.boss);
  if (normals.length !== 5 || !boss) throw new Error(`${m.map}: มอนธรรมดา ${normals.length} ตัว บอส ${boss ? 1 : 0}`);
  const lo = normals[0].level;
  let n = 0, prev: string | null = null;
  const push = (q: Record<string, unknown>) => { n++; const id = `mq_${m.key}_${String(n).padStart(2, "0")}`; out.push({ id, npc: m.npc, ...q, requires: prev ? [prev] : [], ...(prev ? { autoAccept: true } : {}), claim: "popup", level_frac: LEVEL_FRAC }); prev = id; };
  const money = (r: { moneyMin: number; moneyMax: number }, k: number) => { const [a, b] = mobMoneyRange(r.moneyMin, r.moneyMax); return Math.round(((a + b) / 2) * k); };
  const fallbackExp = (lv: number) => Math.round(expToNext(lv) * 0.1);   // เลเวลเกินเควสเกิน 2 = ได้ EXP ก้อนเล็กแทนครึ่งเลเวล
  normals.forEach((r, i) => {
    const id = mobIdOf(r.name); if (!id) throw new Error(`ไม่พบ MOBS ของ ${r.name}`);
    const minLevel = Math.max(lo - 2, r.level - 2), drop = DROP_OF_MOB[r.id];
    push({ name: `ล่า${r.name}`, minLevel, type: "kill", target: id, count: KILL_N, text: killText(m, r.name, KILL_N, i),
      reward: { exp: fallbackExp(minLevel), money: money(r, KILL_N * 2), items: [{ id: m.potion, count: 5 }] } });
    if (drop) push({ name: `${nameOf(drop)}ของ${r.name}`, minLevel, type: "collect", target: drop, count: COLLECT_N, text: collectText(m, nameOf(drop), r.name, COLLECT_N),
      reward: { exp: fallbackExp(minLevel), money: money(r, COLLECT_N * 3), items: [] } });
  });
  const bid = mobIdOf(boss.name); if (!bid) throw new Error(`ไม่พบ MOBS ของบอส ${boss.name}`);
  const bMin = Math.max(lo, boss.level - 4);
  push({ name: `ปราบ${boss.name}`, minLevel: bMin, type: "kill", target: bid, count: 1,
    text: { offer: `ตัวการใหญ่ของ${m.place}คือ${boss.name} ชวนเพื่อนไปด้วยจะดีกว่า เตรียมยาให้พร้อม`, progress: `${boss.name}ยังอยู่ ถ้าสู้ไม่ไหวถอยมาก่อน ไม่มีใครว่า`, done: `เจ้าปราบ${boss.name}ได้จริง ๆ! ทั้ง${m.place}ต้องขอบใจเจ้า` },
    reward: { exp: fallbackExp(bMin), money: money(boss, 3), items: [{ id: m.potion, count: 10 }] } });
  const next = CHAIN[mi + 1];
  if (next) push({ name: `เดินทางไป${next.th}`, minLevel: bMin, type: "talk", target: next.npc, count: 1,
    text: { offer: `${m.place}ไม่มีอะไรท้าทายเจ้าแล้ว เดินทางต่อไป${next.th} ไปหา${next.npcName} เขากำลังต้องการคนช่วย`, progress: `${next.npcName}รออยู่ที่${next.th}`, done: `${m.npcName}ส่งเจ้ามาสินะ ดีเลย ข้ามีงานให้ช่วยพอดี` },
    reward: { exp: fallbackExp(bMin), money: 0, items: [] } });
});
writeFileSync("shared/data/quests_maps.json", JSON.stringify(out, null, 1) + "\n", "utf8");
console.log(`เขียน shared/data/quests_maps.json ${out.length} เควส`);
