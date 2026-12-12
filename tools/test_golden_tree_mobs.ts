// มอนต้นไม้ทองคำ (heaven5_golden_tree_pack ผู้ใช้ส่ง 2026-11-24): mob097–102 Lv290–305 · ท่าตาม role · บอสสกิล 6 ท่า
// รัน: node tools/run_test_golden_tree_mobs.mjs
import { MapRoom } from "../server/src/MapRoom";
import { getMap, MAPS } from "../shared/map";
import { MOBS } from "../shared/game";
import { ITEMS } from "../shared/items";
import { sellPriceOf } from "../shared/lootSell";
import { MOB_RAGE, MOB_SKILLS, MOB_SKILL_LOOP, inSkillCone } from "../shared/mobSkills";
import { modsOf } from "../shared/statusModel";

let pass = 0, fail = 0;
const ok = (c: boolean, m: string, ...x: unknown[]) => { if (c) pass++; else { fail++; console.log("  ✗", m, ...x); } };
const room = (id: string) => { const r = new MapRoom({ getWebSockets: () => [] } as never, {} as never) as unknown as Record<string, any>; r.map = getMap(id); r.broadcast = () => {}; r.send = () => {}; r.recalc = () => {}; r.stats = () => ({}); return r; };

const WANT: [string, number, boolean][] = [["golden_fruit_squirrel", 290, false], ["golden_honey_bee", 292, false], ["golden_peacock", 295, false], ["golden_root_golem", 298, false], ["golden_mushroom_spirit", 301, false], ["golden_giant_guardian", 305, true]];
for (const [id, lv, boss] of WANT) {
  const d = MOBS[id];
  ok(!!d && d.level === lv && !!d.boss === boss && d.fierce === true, `${id} Lv${lv}${boss ? " บอส" : ""} มอนโหด`, d?.level);
  ok(!!d?.drop && !!ITEMS[d.drop.item]?.icon && (sellPriceOf(d.drop.item) ?? 0) > 0, `${id} มีวัตถุดิบดรอป ขายได้`, d?.drop);
}
ok(MAPS["golden-lotus-marsh"].exits.some((e) => e.to === "golden-tree" && e.entry === "west") && MAPS["golden-tree"].exits.some((e) => e.to === "golden-lotus-marsh" && e.entry === "east"), "บึงบัว ↔ ต้นไม้ทอง เชื่อมกัน");
ok(MOBS.golden_giant_guardian.noShadow === true && MOBS.golden_giant_guardian.respawnMs === 3_600_000, "บอสไม่มีเงา เกิดใหม่ 60 นาที");

const r = room("golden-tree");
r.spawnMobs();
const mobs = [...(r.mobs as Map<string, any>).values()], per: Record<string, number> = {};
for (const m of mobs) per[m.type] = (per[m.type] ?? 0) + 1;
ok(per.golden_giant_guardian === 1 && WANT.every(([id]) => (per[id] ?? 0) > 0), "เกิดครบ 6 ชนิด บอส 1", per);
ok(mobs.every((m) => r.map.inZone(m.type, m.x, m.y) && r.map.isWalkable(m.x, m.y)), "ทุกตัวอยู่ในเขต เดินได้");

const player = (id: string, x: number, y: number) => {
  const p: Record<string, any> = { id, kind: "player", name: id, x, y, hp: 1e9, maxHp: 1e9, dead: false, warping: false, path: [], fx: [], der: { flee: 0, defPct: 0, defBonus: 0, perfectDodge: 0, mdefPct: 0 }, items: [], quests: {} };
  r.players.set(id, p); return p;
};
const mob = (t: string) => mobs.find((m) => m.type === t)!;
const hit = (m: any, p: any, now: number) => { const real = Math.random; Math.random = () => 0.99; r.mobAttack(m, p, now); Math.random = real; };
{
  const m = mob("golden_honey_bee"), p = player("p", m.x, m.y + 1), now = 1_000_000;
  hit(m, p, now);
  ok(p.fx.some((f: any) => f.kind === "poison" && f.power === 1e7 && f.until === now + 5000), "ภมร: พิษ 1% HP ต่อวิ 5 วิ", p.fx);
  ok(m.nextAttackAt === now + 1000, "ภมรตีทุก 1 วิ");
}
{
  r.players.clear();
  const m = mob("golden_peacock"), p = player("p", m.x, m.y + 1), now = 2_000_000;
  hit(m, p, now);
  ok(p.fx.some((f: any) => f.kind === "hit_down" && f.power === 15 && f.until === now + 4000) && modsOf(p.fx, now).hitDownPct === 15, "นกยูง: ความแม่นลด 15% 4 วิ", p.fx);
  ok(MOBS.golden_peacock.range === 6 && MOBS.golden_peacock.magic === true, "นกยูงยิงเวท 6 ช่อง");
}
{
  r.players.clear();
  const m = mob("golden_root_golem"), p = player("p", m.x, m.y + 1), now = 3_000_000;
  p.path = [{ x: p.x, y: p.y + 1 }];
  hit(m, p, now);
  ok(p.fx.some((f: any) => f.kind === "root" && f.until === now + 1500) && p.path.length === 0, "พฤกษ์ราก: ตรึงขา 1.5 วิ หยุดเดินทันที", p.fx);
  r.repath(p, [{ x: p.x + 1, y: p.y }], now + 500);
  ok(p.path.length === 0, "ระหว่างตรึง สั่งเดินไม่ได้");
  r.setPath(p, [{ x: p.x + 1, y: p.y }], now + 500);
  ok(p.path.length === 0, "ระหว่างตรึง เดินไปเก็บของ/คุย NPC ไม่ได้ (setPath)");
  ok(r.rooted(p, now + 500) === true && r.rooted(p, now + 1600) === false, "ตรึงขา = แดชไม่ได้ (rooted) จนหมดเวลา");
  r.repath(p, [{ x: p.x + 1, y: p.y }], now + 1600);
  ok(p.path.length > 0, "พ้นตรึงแล้วเดินได้");
}
{
  r.players.clear();
  const m = mob("golden_mushroom_spirit"), p = player("p", m.x, m.y + 1), q = player("q", m.x + 1, m.y + 2), far = player("f", m.x + 6, m.y + 6), now = 4_000_000;
  hit(m, p, now);
  ok(p.hp < 1e9 && q.hp < 1e9 && far.hp === 1e9, "ภูตเห็ด: สปอร์กระจายโดนคนรอบเป้า 2 ช่อง", p.hp, q.hp, far.hp);
  const before = q.hp; r.mobAoeHit(m, q, 0.5, now);
  ok(q.hp < before, "ระเบิดตอนตาย: ดาเมจ 50%");
}
{
  const m = mob("golden_fruit_squirrel");
  ok(MOBS.golden_fruit_squirrel.lowHpRange?.pct === 30 && MOBS.golden_fruit_squirrel.lowHpRange?.range === 3, "กระรอก: เลือดต่ำกว่า 30% ปาผลทองระยะ 3");
  void m;
}
{   // บอส
  const sk = MOB_SKILLS.golden_giant_guardian, ids = sk.map((s) => s.id).join();
  ok(ids === "smash,spin,roots,rain,leap" && MOB_SKILL_LOOP.golden_giant_guardian.join() === "smash,spin,rain,roots,smash,leap" && MOB_RAGE.golden_giant_guardian.hpPct === 30, "บอส 5 ท่า + ร่างคลั่ง · วนท่าตามแพ็ก");
  ok(inSkillCone(0, 0, 1, 0, 5, 90, 3, 1) && inSkillCone(0, 0, 1, 0, 5, 90, 3, 3) && !inSkillCone(0, 0, 1, 0, 5, 90, 1, 3) && !inSkillCone(0, 0, 1, 0, 5, 90, -2, 0) && !inSkillCone(0, 0, 1, 0, 5, 90, 6, 0), "กรวย 90 องศา ระยะ 5");
  r.players.clear();
  const b = mob("golden_giant_guardian"), now = 5_000_000;
  const p = player("p", b.x + 2, b.y), q = player("q", b.x - 3, b.y + 4);
  b.skillFirstAt = 0;
  const seq: string[] = [];
  for (let i = 0; i < 6; i++) { b.cast = undefined; b.skillAt = {}; r.mobCastStart(b, p, now + i); seq.push(b.cast?.skill.id); }
  ok(seq.join() === "smash,spin,rain,roots,smash,leap", "วนท่าตามลำดับ", seq);
  b.cast = undefined; b.skillAt = {}; b.loopIdx = 3; r.mobCastStart(b, p, now);   // roots
  ok(b.cast.skill.id === "roots" && b.cast.areas.length === 2, "คำรามเรียกราก: วงใต้ผู้เล่นทุกคนในระยะ", b.cast.areas);
  r.mobCastTick(b, now + 1500);
  ok(p.fx.some((f: any) => f.kind === "root") && q.fx.some((f: any) => f.kind === "root") && p.hp < 1e9, "รากตรึงทุกคน 2 วิ + ดาเมจ");
  b.cast = undefined; b.skillAt = {}; b.loopIdx = 5; r.mobCastStart(b, p, now);   // leap
  ok(b.cast.skill.id === "leap" && b.cast.areas[0].x === q.x && b.cast.areas[0].y === q.y, "กระโดดทุบ: ลงที่ผู้เล่นไกลสุด");
  b.cast = undefined; b.skillAt = {}; b.loopIdx = 2; r.mobCastStart(b, p, now);   // rain
  ok(b.cast.skill.id === "rain" && b.cast.areas.length === 8 && b.cast.areas[0].x === p.x, "ฝนใบทอง: 8 วง วงแรกที่เป้า");
  // ร่างคลั่ง
  b.hp = Math.floor(MOBS.golden_giant_guardian.maxHp * 0.29); b.rage = undefined;
  r.mobRageCheck(b, now);
  ok(b.rage === true, "เลือด ≤30% เข้าร่างคลั่ง");
  b.cast = undefined; b.skillAt = {}; b.loopIdx = 0; r.mobCastStart(b, p, now);
  ok(b.skillAt.smash === now + Math.round(6000 * 0.7), "ร่างคลั่ง: คูลดาวน์ -30%", b.skillAt.smash - now);
  const real = Math.random; Math.random = () => 0.99; b.nextAttackAt = 0; r.mobAttack(b, p, now); Math.random = real;
  ok(b.nextAttackAt === now + Math.round(1500 / 1.2), "ร่างคลั่ง: ตีเร็วขึ้น 20%", b.nextAttackAt - now);
}
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
