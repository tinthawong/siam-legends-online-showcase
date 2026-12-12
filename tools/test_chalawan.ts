// ทดสอบพญาชาละวัน (แพ็ก dungeon_chalawan): ข้อมูล · แผนท่า · เดินไล่แบบมอน · เฟส · ลูกจระเข้ · ของรางวัล · ชุดเกล็ดเพชร
// รัน: node tools/run_test_puroi.mjs tools/test_chalawan.ts (bundle + stub cloudflare:workers · นาฬิกาจำลอง)
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { emptyLog } from "../shared/quests";
import { MOBS, minionTypesOf } from "../shared/game";
import { DUNGEON_DEFS, dungeonTier, isDungeonMap } from "../shared/dungeon";
import { BOSS_CFGS, BOSS_SKILL, CHALAWAN_TIERS, bossCfgFor, inBossShape, isChalawanCfg, mulberry32, planBossCast } from "../shared/bossSkills";
import { ITEMS } from "../shared/items";
import { EQUIP, gearOf, setsOf } from "../shared/equipment";
import { CHALAWAN_GEAR, CHALAWAN_SCALE, chalawanAbilOf, chalawanItemId, chalawanRoll, chalawanSetCount, rollChalawanReward } from "../shared/chalawanGear";
import { DG_REWARDS } from "../shared/dungeonRewards";
import { NPCS } from "../shared/quests";
import { sellable } from "../shared/marketConfig";
import { CHALAWAN_EXCHANGE_NPC, chalawanRowCap } from "../shared/chalawanGear";
import { rerollAllLines, rerollOneLine, lineCap } from "../shared/rerollConfig";
import { PUROI_AMULET_BY_ITEM, PUROI_ROW_KINDS, puroiRoll, puroiRowCap } from "../shared/puroiAmulets";
import { CATALOG, dropGroups, sellersOf } from "../shared/itemSources";
import { planSmelt, upgradeStone } from "../shared/forgeConfig";
import { CARDS } from "../shared/cardConfig";
import { accDropPlan, tierDropPlan } from "../shared/gearDrops";
import { MAPS } from "../shared/map";

let pass = 0, fail = 0;
const ok = (c: unknown, name: string, extra?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", name, extra === undefined ? "" : JSON.stringify(extra).slice(0, 400)); } };
let NOW = 1_700_000_000_000;
Date.now = () => NOW;
const D = DUNGEON_DEFS.chalawan;
const SK = (id: string) => BOSS_SKILL[id].spec as Record<string, unknown>;
const PH = (id: string) => Number(SK(id).phaseFrom ?? 1);

// ---------- ข้อมูล ----------
ok(D && D.mapId === "chalawan-boss" && isDungeonMap("chalawan-boss") && D.tiers.every((t) => t.open && MOBS[t.mob]?.bossFight), "ดันชาละวันเปิด 4 ระดับ มีบอส");
ok(D.tiers.map((t) => t.minLevel).join() === "70,120,170,220", "เลเวลเข้า 70/120/170/220");
for (const k of ["easy", "normal", "hard", "hell"]) {
  const c = BOSS_CFGS[`chalawan_${k}`];
  ok(isChalawanCfg(c) && bossCfgFor(`chalawan_boss_${k}`) === c && MOBS[`chalawan_boss_${k}`].maxHp === CHALAWAN_TIERS[k].hp, `ชุดบอส ${k}`);
  ok(MOBS[`chalawan_boss_${k}`].noShadow && MOBS[`chalawan_croc_${k}`]?.minion && MOBS[`chalawan_croc_${k}`].noShadow && MOBS[`chalawan_croc_${k}`].flipWalk, `บอส/ลูกจระเข้ ${k} ไม่มีเงา · ลูกกลับภาพตามทิศ`);
}
ok(minionTypesOf("chalawan_boss_hell").length === 4, "client โหลดภาพลูกจระเข้ล่วงหน้า");
const m = getMap("chalawan-boss");
ok(!m.isWalkable(24, 1) && !m.isWalkable(1, 15) && !m.isWalkable(46, 15) && !m.isWalkable(24, 30), "ประตู 4 ทิศเดินไม่ได้ (ห้ามออกลานระหว่างสู้)");
ok(m.isWalkable(24, 13) && m.isWalkable(24, 23) && m.isWalkable(5, 15), "ลานเดินได้");
const ids = BOSS_CFGS.chalawan_normal.forms[0].skills;
ok(ids.length === 12 && ids.every((id) => BOSS_SKILL[id]), "pool 12 ท่า (+คำรามเข้าเฟส 3)", ids);

// ---------- แผนท่า ----------
const ctx = (o: Record<string, unknown> = {}) => ({ bx: 784, by: 432, tx: 900, ty: 600, rnd: mulberry32(7), element: "water" as const, aggro: { x: 860, y: 480 }, far: { x: 1200, y: 700 }, walk: (x: number, y: number) => m.isWalkable(Math.floor(x / 32), Math.floor(y / 32)), tier: CHALAWAN_TIERS.normal, bossMaxHp: 5e6, ...o });
for (const id of [...ids, "ch_roar"]) {
  const p = planBossCast(id, ctx() as never);
  const dmg = BOSS_SKILL[id].dmgPct > 0;
  ok(!dmg || (p.shapes.length > 0 && (p.shapes[0].showAt === 0 || id === "ch_dive") && p.shapes.some((s) => s.hits.length)), `${id}: มีวงเตือนตั้งแต่เริ่ม + จังหวะโดน`, p.shapes.length);
  ok(p.durMs > 0 && p.shapes.every((s) => s.hits.every((h) => h.at <= p.durMs + 2000)), `${id}: เวลาโดนอยู่ในท่า`);
}
{
  const p = planBossCast("ch_charge", ctx({ bossWalk: (x: number) => x < 900 }) as never);
  ok(p.extra.wall === true && (p.extra.ex ?? 0) < 900 && p.extra.acts?.some((a) => a.k === "stunSelf" && a.ms === 1500), "พุ่งชาร์จชนขอบ: หยุดที่ช่องสุดท้าย + บอสมึน 1.5 วิ", p.extra);
  const q = planBossCast("ch_charge", ctx({ bossWalk: () => true }) as never);
  ok(q.extra.wall === false && !q.extra.acts?.some((a) => a.k === "stunSelf"), "พุ่งชาร์จไม่ชนขอบ = ไม่มึน", q.extra);
  const d = planBossCast("ch_dive", ctx({ pick: { x: 1000, y: 650 }, bossWalk: (x: number) => x < 950 }) as never);
  ok((d.extra.ex ?? 9999) < 950 && d.extra.hideAt! < d.extra.showAt! && d.extra.showAt! - d.shapes[0].showAt <= 1200, "ดำโคลน: จุดโผล่ snap ช่องที่บอสยืนได้ · วงฟอง ≤ 1.2 วิ", d.extra);
  const b3 = planBossCast("ch_burst", ctx() as never), b4 = planBossCast("ch_burst", ctx({ tier: CHALAWAN_TIERS.hell }) as never);
  ok(b3.shapes.length === 3 && b4.shapes.length === 4, "เกล็ดเพชรระเบิด 3 วง · นรก 4 วง", [b3.shapes.length, b4.shapes.length]);
  const g = b3.shapes[0].shape as Extract<typeof b3.shapes[0]["shape"], { k: "g" }>;
  ok(g.gs?.length === 3, "วงมีช่องหลบ 3 ช่อง");
  const at = (a: number, r: number) => [g.x + Math.cos(a) * r, g.y + Math.sin(a) * r * 0.62] as const;
  ok(!inBossShape(g, ...at(g.gs![1], 80)) && inBossShape(g, ...at(g.gs![1] + 1, 80)), "ยืนในช่องหลบ = ไม่โดน · นอกช่อง = โดน");
  const h0 = planBossCast("ch_bite", ctx({ tier: CHALAWAN_TIERS.normal }) as never), h1 = planBossCast("ch_bite", ctx({ tier: CHALAWAN_TIERS.hell }) as never);
  ok(h0.shapes[0].hits[0].at - h1.shapes[0].hits[0].at === 200, "นรก วงเตือนสั้นลง 0.2 วิ");
  const db = planBossCast("ch_dbite", ctx() as never);
  ok(db.shapes.length === 3 && db.shapes[2].fx === "bleed3" && !db.shapes[0].fx, "งับคู่ 3 ครั้ง ครั้งสุดท้ายเลือดไหล");
}

// ---------- จำลองการสู้ ----------
interface Sim { room: Record<string, any>; boss: any; a: any; b: any; msgs: any[]; given: string[]; won: number; died: boolean }
function mkSim(tierKey: string): Sim {
  const env = { DB: { prepare: () => ({ bind: () => ({ run: async () => ({ meta: { changes: 1 } }), first: async () => null, all: async () => ({ results: [] }) }) }) } };
  const room = new MapRoom({ getWebSockets: () => [] } as never, env as never) as unknown as Record<string, any>;
  room.map = getMap(D.mapId);
  const msgs: any[] = [], given: string[] = [];
  room.broadcast = (x: any) => msgs.push(x);
  room.send = (_p: any, x: any) => msgs.push(x);
  room.stats = () => ({}); room.recalc = () => {}; room.playerMoveMs = () => 150; room.view = (x: any) => ({ id: x.id, type: x.type });
  room.knockOut = (p: any) => { p.dead = true; p.hp = 0; };
  room.give = (q: any, item: string, n: number, roll?: any) => given.push(`${q.userId}:${item}:${n}:${roll ? roll.q + "/" + roll.x.length : "-"}`);
  room.invOf = () => []; room.questInvChanged = () => {};
  const tier = dungeonTier(D, tierKey);
  room.dungeon = { inst: "t", done: false, endAt: 0, allDeadAt: 0, dmg: new Map(), prevHp: 0, leader: "u-a", members: ["u-a", "u-b"], ready: new Set(), goAt: NOW, started: true, readySig: "", def: D, tier };
  room.spawnMobs();
  const boss = [...room.mobs.values()].find((x: any) => MOBS[x.type]?.bossFight);
  boss.type = tier.mob; boss.hp = boss.maxHp = MOBS[tier.mob].maxHp; boss.moveMs = MOBS[tier.mob].moveMs;
  const mk = (id: string, x: number, y: number) => ({ id, kind: "player", userId: "u-" + id, name: id, level: 240, x, y, hp: 100_000, maxHp: 100_000, sp: 100, maxSp: 100, money: 0, dead: false, quests: emptyLog(), items: [], inv: new Map(), path: [], moveMs: 150, skillReady: {}, fx: [], cls: "muay", ws: { send: () => {} }, der: {}, st: {} });
  const a = mk("a", 24, 18), b = mk("b", 38, 22);
  room.players.set("a", a); room.players.set("b", b);
  const s: Sim = { room, boss, a, b, msgs, given, won: 0, died: false };
  const win0 = room.dungeonWin.bind(room);
  room.dungeonWin = (sh: string[], now: number) => { s.won++; win0(sh, now); };
  return s;
}
function run(s: Sim, ms: number, dmgPerTick: number, onTick?: (now: number) => void): string[] {
  const casts: string[] = [];
  const end = NOW + ms;
  while (NOW < end && !s.died) {
    NOW += 100;
    const before = s.msgs.length;
    if (s.boss.alive) {
      if (dmgPerTick > 0) { s.boss.hp = Math.max(0, s.boss.hp - dmgPerTick); if (s.boss.hp <= 0) { s.room.killMob(s.boss, s.a, NOW); if (!s.boss.alive) s.died = true; } }
      if (s.boss.alive) { if (s.boss.path.length) s.room.advance(s.boss, NOW); s.room.bossTick(s.boss, NOW); }
    } else s.died = true;
    for (const x of [...s.room.mobs.values()]) if (MOBS[x.type]?.minion && NOW >= (s.room.minionUntil.get(x.id) ?? Infinity)) s.room.minionDie(x);
    s.room.tickStatuses(NOW);
    for (const p of [s.a, s.b]) if (p.dead) { p.dead = false; p.hp = p.maxHp; }
    for (const x of s.msgs.slice(before)) if (x.t === "boss_skill_start") casts.push(x.skill);
    onTick?.(NOW);
  }
  return casts;
}
const pctHp = (s: Sim) => (s.boss.hp / s.boss.maxHp) * 100;

{   // ระดับปกติ: เดินไล่ · เฟส 1 → 2 → 3
  const s = mkSim("normal");
  ok(s.room.bossFightOf(s.boss).cfg?.key === "chalawan_normal", "บอสในห้องใช้ชุด chalawan_normal");
  const start = { x: s.boss.x, y: s.boss.y };
  let moved = 0, wallBad = 0;
  const c1 = run(s, 60_000, 0, () => { if (s.boss.x !== start.x || s.boss.y !== start.y) moved++; if (!s.room.bossCellOk(s.boss.x, s.boss.y)) wallBad++; });
  ok(c1.length >= 10, "เฟส 1 ใช้ท่าต่อเนื่อง", c1.length);
  ok(c1.every((id) => PH(id) === 1), "เฟส 1 ใช้แต่ท่าเฟส 1", [...new Set(c1)]);
  ok(moved > 0 && s.msgs.some((x) => x.t === "move" && x.id === s.boss.id && x.path.length > 0), "บอสเดินไล่ (มีเส้นทาง)", moved);
  ok(wallBad === 0, "บอสไม่ทะลุกำแพง/ขอบลาน (ยืนบนกริดหดขอบตลอด)", wallBad);
  let streak = 1, maxStreak = 1; for (let i = 1; i < c1.length; i++) { streak = c1[i] === c1[i - 1] ? streak + 1 : 1; maxStreak = Math.max(maxStreak, streak); }
  ok(maxStreak <= 2, "ท่าเดิมติดกันไม่เกิน 2 ครั้ง", maxStreak);
  ok(new Set(c1).size >= 4, "ใช้หลายท่า", [...new Set(c1)]);
  ok(s.msgs.filter((x) => x.t === "boss_skill_hit").length > 0, "ผู้เล่นโดนสกิล");
  // ท่าไกลใช้โดยไม่ต้องเดินเข้าไป (พ่นน้ำ/พุ่งชาร์จ range ไกล)
  ok(c1.includes("ch_spit") || c1.includes("ch_charge"), "มีท่าระยะไกล", [...new Set(c1)]);
  // เฟส 2
  s.boss.hp = Math.floor(s.boss.maxHp * 0.55);
  const c2 = run(s, 120_000, 0);
  ok(c2.some((id) => PH(id) === 2), "เฟส 2 (55%) ปลดท่าเฟส 2", [...new Set(c2)]);
  ok(!c2.includes("ch_burst") && !c2.includes("ch_roar") && !c2.includes("ch_curse"), "เฟส 2 ยังไม่มีท่าเฟส 3");
  if (!c2.includes("ch_summon")) { const f0 = s.room.bossFightOf(s.boss); f0.cast = null; f0.cds = {}; f0.stunUntil = 0; f0.castSkill(s.boss, "ch_summon", f0.host.targets(), NOW); run(s, 1500, 0); }   // สุ่มไม่ถึง (น้ำหนัก 1) = สั่งร่ายเอง
  ok(s.msgs.some((x) => x.t === "boss_skill_start" && x.skill === "ch_summon"), "เฟส 2 เรียกลูกจระเข้ได้", [...new Set(c2)]);
  const crocN = Math.max(0, ...s.msgs.filter((x) => x.t === "boss_skill_start" && x.skill === "ch_summon").map((x) => x.plan.extra.acts.find((a: any) => a.k === "summon").pts.length));
  ok(crocN === 4, "ปกติ ลูกจระเข้ 4 ตัว", crocN);
  // เกราะเกล็ดเพชร
  const f = s.room.bossFightOf(s.boss);
  f.cast = null; f.cds = {}; f.stunUntil = 0;
  f.castSkill(s.boss, "ch_armor", f.host.targets(), NOW);
  run(s, 700, 0);
  ok(f.reflectPct(NOW) === 20, "เกราะเกล็ดเพชร: สะท้อน 20%", f.reflectPct(NOW));
  { const h0 = s.boss.hp; s.boss.hp -= 100_000; s.room.bossTick(s.boss, NOW + 1); ok(Math.abs(h0 - s.boss.hp - 40_000) <= 1, "เกราะ: รับดาเมจ 40% (ลด 60%)", h0 - s.boss.hp); }
  s.a.x = s.boss.x + 1; s.a.y = s.boss.y; s.a.hp = s.a.maxHp;
  s.room.bossReflect(s.a, s.boss, 1_000_000, NOW + 2);
  ok(s.a.maxHp - s.a.hp === 10_000, "สะท้อนระยะประชิด เพดาน 10% เลือดผู้เล่นต่อครั้ง", s.a.maxHp - s.a.hp);
  NOW += 7000;
  ok(f.reflectPct(NOW) === 0, "เกราะหมดใน 6 วิ");
  // ดำโคลน: ซ่อนตัว = ตีไม่ได้
  f.cast = null; f.cds = {}; f.stunUntil = 0;
  f.castSkill(s.boss, "ch_dive", f.host.targets(), NOW, s.b);
  run(s, 600, 0);
  ok(f.hiddenNow(NOW) && s.room.bossLocked(s.a, s.boss, NOW), "ดำโคลน: บอสซ่อน ตีไม่ได้");
  { const h0 = s.boss.hp; s.boss.hp -= 50_000; s.room.bossTick(s.boss, NOW + 1); ok(s.boss.hp === h0, "ดำโคลน: ดาเมจที่หลุดมาถูกคืน", h0 - s.boss.hp); }
  run(s, 1800, 0);
  ok(!f.hiddenNow(NOW), "ดำโคลน: โผล่แล้วตีได้");
  // เฟส 3: คำรามครั้งเดียว + คลั่ง
  s.boss.hp = 0; s.room.killMob(s.boss, s.a, NOW);
  ok(s.boss.alive && Math.abs(pctHp(s) - 30) < 0.01, "ดาเมจก้อนเดียวข้ามเฟส 3 ไม่ได้: หยุดที่ 30%", pctHp(s));
  const c3a = run(s, 300, 0);
  ok(c3a[0] === "ch_roar", "เข้าเฟส 3 = คำรามทันที", c3a);
  const c3 = run(s, 120_000, 0);
  ok(!c3.includes("ch_roar"), "คำรามครั้งเดียว");
  ok(c3.includes("ch_burst") || c3.includes("ch_curse"), "เฟส 3 ใช้ท่าเฟส 3", [...new Set(c3)]);
  ok(!c3.includes("ch_armor"), "เฟส 3 ไม่มีเกราะเกล็ดเพชร");
  ok(s.msgs.some((x) => x.t === "boss_form" && x.form === 1), "คลั่งเลือด: ส่งสัญญาณออร่า");
  ok(s.room.bossFightOf(s.boss).chWalkMs() === 100, "คลั่งเลือด: เดินเร็วขึ้น ×1.4 (140 → 100 ms ต่อช่อง)", s.room.bossFightOf(s.boss).chWalkMs());
  const before = s.won;
  run(s, 60_000, Math.ceil(s.boss.maxHp / 50));
  ok(s.won === before + 1 && !s.boss.alive, "บอสตาย = เคลียร์ดัน", { won: s.won, alive: s.boss.alive });
  ok(![...s.room.mobs.values()].some((x: any) => MOBS[x.type]?.minion), "บอสตาย: ลูกจระเข้หายหมด");
  ok(s.given.every((x) => /chalawan_/.test(x)), "รางวัลมีแต่ของชาละวัน (ไม่มีการ์ด/ยันต์/หินแดง)", s.given);
  ok(s.given.filter((x) => x.includes(CHALAWAN_SCALE)).length === 2, "ทุกคนได้เกล็ดเพชร", s.given);
  ok(s.a.money === 16_000 && s.b.money === 16_000, "ปกติ ได้เบี้ย 16,000", [s.a.money, s.b.money]);
}
{   // ระดับง่าย: ไม่มีเฟส 3
  const s = mkSim("easy");
  const c = run(s, 240_000, Math.ceil(CHALAWAN_TIERS.easy.hp / 1200));
  ok(s.won === 1 && !s.boss.alive, "ง่าย: บอสตายที่ 30% (เคลียร์)", { won: s.won, hp: pctHp(s) });
  ok(!c.includes("ch_roar") && !c.includes("ch_burst"), "ง่าย: ไม่มีเฟส 3", [...new Set(c)]);
}
{   // ยาก: ลูกจระเข้ 6 ตัว ไล่คนเลือดต่ำสุด
  const s = mkSim("hard");
  s.b.hp = 20_000;
  const f = s.room.bossFightOf(s.boss);
  run(s, 2500, 0);
  s.boss.hp = Math.floor(s.boss.maxHp * 0.5);
  f.cast = null; f.cds = {}; f.stunUntil = 0;
  f.castSkill(s.boss, "ch_summon", f.host.targets(), NOW);
  run(s, 1200, 0);
  const crocs = [...s.room.mobs.values()].filter((x: any) => x.type === "chalawan_croc_hard");
  ok(crocs.length === 6, "ยาก ลูกจระเข้ 6 ตัว", crocs.length);
  ok(crocs.every((x: any) => x.aggro === "b"), "ลูกจระเข้ไล่คนเลือด % ต่ำสุด", crocs.map((x: any) => x.aggro));
  ok(crocs.every((x: any) => s.room.map.isWalkable(x.x, x.y)), "จุดเกิดลูกจระเข้อยู่ในลาน");
  run(s, 9500, 0);
  ok(![...s.room.mobs.values()].some((x: any) => x.type === "chalawan_croc_hard"), "ลูกจระเข้อยู่ 9 วิ แล้วหาย");
}
{   // ม้วนมรณะดึงผู้เล่นเข้าหา
  const s = mkSim("normal");
  const f = s.room.bossFightOf(s.boss);
  run(s, 2500, 0);
  s.boss.hp = Math.floor(s.boss.maxHp * 0.5);
  s.a.x = s.boss.x + 5; s.a.y = s.boss.y;
  const d0 = Math.abs(s.a.x - s.boss.x);
  f.cast = null; f.cds = {}; f.stunUntil = 0;
  f.castSkill(s.boss, "ch_roll", f.host.targets(), NOW);
  run(s, 900, 0);
  ok(Math.abs(s.a.x - s.boss.x) < d0, "ม้วนมรณะ: ดึงผู้เล่นเข้าหาบอส", { d0, d1: Math.abs(s.a.x - s.boss.x) });
}

// ---------- ชุดเกล็ดเพชร ----------
ok(CHALAWAN_GEAR.length === 15 && CHALAWAN_GEAR.every((d) => ITEMS[d.item] && EQUIP[d.item]?.slot === d.slot), "15 ชิ้น ลงทะเบียนไอเทม/อุปกรณ์");
ok(ITEMS[CHALAWAN_SCALE]?.kind === "material", "เกล็ดเพชรเป็นวัสดุ");
ok(EQUIP.chalawan_helm_red.level === 220 && EQUIP.chalawan_helm_green.level === 70, "เลเวลใส่ได้ตามแพ็ก");
{
  const r = chalawanRoll("chalawan_helm_red", mulberry32(3));
  ok(r.q === 5 && r.x.length === 4 && r.pa!.mv >= 300 && r.pa!.mv <= 330, "หมวกแดง: คุณภาพแดง ออป 4 แถว DEF 300–330", r);
  ok(r.x.every((l) => l.v >= 1 && l.v <= (l.k === "hit" || l.k === "flee" ? 64 : l.k === "crit" ? 8 : 18)), "ออปไม่เกินเพดาน", r.x);
  ok(chalawanRoll("chalawan_boots_purple", mulberry32(1)).q === 2 && chalawanRoll("chalawan_armor_green", mulberry32(1)).x.length === 1, "ม่วง q2 · เขียว 1 แถว");
  const eq = { head_top: "chalawan_helm_red", armor: "chalawan_armor_orange", shoes: "chalawan_boots_red" };
  const rolls = { head_top: { q: 5, m: 1, x: [], pa: { mv: 310, b: 0, s: 0 } }, armor: { q: 3, m: 1, x: [], pa: { mv: 500, b: 0, s: 0 } }, shoes: { q: 5, m: 1, x: [], pa: { mv: 200, b: 0, s: 0 } } };
  const g3 = gearOf(eq as never, {}, EQUIP, false, rolls as never), g2 = gearOf({ head_top: eq.head_top, armor: eq.armor } as never, {}, EQUIP, false, rolls as never);
  ok(g3.rawDef === 1010, "DEF ของชิ้นจาก roll (310+500+200)", g3.rawDef);
  ok((g3.atkPct ?? 0) === 15 && (g2.atkPct ?? 0) === 0, "เซ็ต 3 ชิ้น ATK +15%", [g3.atkPct, g2.atkPct]);
  ok((g3.hpPct ?? 0) === 3 + 2.2 + 3 + 8, "MAX HP %: ชิ้น + เซ็ต 2 ชิ้น 8%", g3.hpPct);
  ok(chalawanSetCount([chalawanItemId("helm", "green"), chalawanItemId("helm", "red")]) === 1, "หมวก 2 ใบนับเป็นช่องเดียว");
  const ab = chalawanAbilOf(Object.values(eq));
  ok(ab.n === 3 && ab.lowHp === 10 && ab.fx.bossReduce === 12 + 5 && ab.fx.res.water === 18 + 13 + 10 && ab.fx.vsEl.water === 12 + 12 + 8, "ความสามารถ + โบนัสเซ็ต", ab);
  const r0 = rollChalawanReward("normal", () => 0), r1 = rollChalawanReward("normal", () => 0.99);
  ok(r0.items.length === 3 && r0.items.every((i) => i.endsWith("_purple")) && r0.scales === 2 && r0.money === 16_000, "ปกติ: ดวงดีได้ม่วง · เกล็ด 2–3", r0);
  ok(r1.items.length === 0 && r1.scales === 3, "สุ่มไม่ติด = ไม่ได้ชุด แต่ได้เกล็ด", r1);
  ok(rollChalawanReward("hell", () => 0).items.every((i) => i.endsWith("_red")) && rollChalawanReward("easy", () => 0).items.every((i) => i.endsWith("_green")), "สีตามระดับ");
  let n = 0; for (let i = 0; i < 20000; i++) n += rollChalawanReward("hell").items.length;
  ok(Math.abs(n / 20000 / 3 - 0.0075) < 0.003, "นรก ~0.75% ต่อชิ้น", n / 60000);
  ok(DG_REWARDS.chalawan.hell.length === 1 && DG_REWARDS.chalawan.hell[0].amount === 65_000, "ตารางเดิมมีแต่เบี้ย");
}

// ---------- แลกเกล็ดเพชร (พรานเฒ่าเกล็ดเพชร · แพ็ก dungeon_chalawan (1)) ----------
{
  const n = NPCS[CHALAWAN_EXCHANGE_NPC];
  ok(n && n.map === "dungeon-lobby" && getMap("dungeon-lobby").isWalkable(n.x - 1, n.y) && getMap("dungeon-lobby").isWalkable(n.x, n.y + 1), "NPC พรานเฒ่าอยู่ล็อบบี้ดันเจี้ยน เดินเข้าไปคุยได้", n);
  ok(CHALAWAN_GEAR.every((d) => !sellable(d.item) && ITEMS[d.item].noTrade), "ชุดเกล็ดเพชร (EXCLUSIVE) ลงตลาด/เทรดไม่ได้");
  const env = { DB: { prepare: () => ({ bind: () => ({ run: async () => ({ meta: { changes: 1 } }), first: async () => null, all: async () => ({ results: [] }) }) }) } };
  const room = new MapRoom({ getWebSockets: () => [] } as never, env as never) as unknown as Record<string, any>;
  room.map = getMap("dungeon-lobby");
  const msgs: any[] = [];
  room.send = (_p: any, x: any) => msgs.push(x); room.broadcast = () => {}; room.invOf = () => []; room.questInvChanged = () => {}; room.setOrigin = () => {};
  const p: any = { id: "x", kind: "player", userId: "u-x", name: "x", level: 250, x: n.x + 8, y: n.y, hp: 1, maxHp: 1, dead: false, quests: emptyLog(), items: [], inv: new Map([[CHALAWAN_SCALE, 1499]]), path: [], gearRemoved: new Set(), mall: null };
  room.players.set("x", p);
  const last = () => msgs.filter((m) => m.t === "scale_ex_res").pop();
  room.openDialog(p, CHALAWAN_EXCHANGE_NPC);
  ok(msgs.some((m) => m.t === "scale_ui" && m.have === 1499), "คุยกับ NPC = เปิดหน้าต่างแลก (บอกเกล็ดที่มี)");
  NOW += 1000; room.scaleExchange(p, "helm", NOW);
  ok(last()?.ok === false && p.inv.get(CHALAWAN_SCALE) === 1499, "อยู่ไกล NPC = แลกไม่ได้", last());
  p.x = n.x + 1;
  NOW += 1000; room.scaleExchange(p, "helm", NOW);
  ok(last()?.ok === false && /ขาดอีก 1/.test(last()?.err ?? ""), "เกล็ดไม่พอ = แลกไม่ได้ ขาดอีก 1", last());
  p.inv.set(CHALAWAN_SCALE, 3100);
  NOW += 1000; room.scaleExchange(p, "crown", NOW);
  ok(last()?.ok === false && p.inv.get(CHALAWAN_SCALE) === 3100, "ชิ้นที่ไม่มี = ไม่หักเกล็ด");
  NOW += 1000; room.scaleExchange(p, "armor", NOW);
  const r = last();
  ok(r?.ok && r.item === "chalawan_armor_red" && r.have === 1600 && p.inv.get(CHALAWAN_SCALE) === 1600, "แลกสำเร็จ: หัก 1,500 ได้เสื้อแดง", r);
  ok(p.items.length === 1 && p.items[0].item === "chalawan_armor_red" && p.items[0].roll?.q === 5 && p.items[0].roll?.x.length === 4, "ชิ้นเข้ากระเป๋า คุณภาพแดง ออป 4 แถว", p.items[0]);
  room.scaleExchange(p, "boots", NOW + 100);
  ok(p.inv.get(CHALAWAN_SCALE) === 1600, "กดรัวภายใน 0.8 วิ ไม่แลกซ้ำ");
  p.shopBusy = "mkt:x";   // ฝากคลัง/ลงตลาดกำลังรอฐาน
  NOW += 1000; room.scaleExchange(p, "boots", NOW);
  ok(last()?.ok === false && p.inv.get(CHALAWAN_SCALE) === 1600 && p.items.length === 1, "ทำรายการอื่นค้างอยู่ (shopBusy) = แลกไม่ได้ กันเกล็ดซ้ำ", last());
  p.shopBusy = null;
  // สุ่มแบบ 60/30/10
  let lo = 0, mid = 0, hi = 0, tot = 0;
  for (let i = 0; i < 6000; i++) for (const l of chalawanRoll("chalawan_helm_red", Math.random, true).x) {
    const cap = chalawanRowCap("red", l.k); tot++;
    if (l.v <= Math.floor(cap / 3)) lo++; else if (l.v <= Math.floor((cap * 2) / 3)) mid++; else hi++;
  }
  ok(Math.abs(lo / tot - 0.6) < 0.03 && Math.abs(mid / tot - 0.3) < 0.03 && Math.abs(hi / tot - 0.1) < 0.02, "ออปที่แลก: ช่วงล่าง 60% กลาง 30% บน 10%", [lo / tot, mid / tot, hi / tot]);
}

// ---------- แก้จากผลตรวจ 2026-11-14 ----------
{   // รีออฟชุดเกล็ดเพชรที่ช่าง: จำนวนแถวคงตามสี · เพดานตามชุด
  for (let i = 0; i < 300; i++) {
    const r = rerollAllLines("chalawan_helm_red", chalawanRoll("chalawan_helm_red"), [])!, g = rerollAllLines("chalawan_boots_green", chalawanRoll("chalawan_boots_green"), [])!;
    if (r.x.length !== 4 || g.x.length !== 1 || r.x.some((l) => l.v > chalawanRowCap("red", l.k)) || g.x.some((l) => l.v > chalawanRowCap("green", l.k))) { ok(false, "รีออฟเกล็ดเพชรผิดกติกา", { r, g }); break; }
  }
  ok(lineCap("chalawan_helm_red", 5, "crit") === 8 && lineCap("chalawan_helm_red", 5, "hit") === 64, "รีออฟใช้เพดานของชุด (คริ 8 · HIT 64)");
  ok(rerollOneLine("chalawan_armor_red", chalawanRoll("chalawan_armor_red"), 0)!.x.length === 4, "รีแถวเดียวไม่เพิ่มแถว");
}
{   // ต้านธาตุน้ำลดดาเมจสกิลบอส · ช้าค้างบนบอส · สะท้อนจากสกิล · ดูดเลือดคิดจากเลือดที่เสียจริง
  const s = mkSim("normal");
  const f = s.room.bossFightOf(s.boss);
  run(s, 2500, 0);
  s.a.hp = s.a.maxHp; s.a.cardMods = undefined;
  const h1 = s.room.bossHurt("a", 10_000, "x", NOW, s.boss);
  s.a.hp = s.a.maxHp; s.a.cardMods = { physReducePct: 0, elemRes: { water: 30 } };
  const h2 = s.room.bossHurt("a", 10_000, "x", NOW, s.boss);
  ok(s.a.maxHp - h1 === 10_000 && s.a.maxHp - h2 === 7_000, "ต้านธาตุน้ำ 30% ลดดาเมจสกิลชาละวัน", [s.a.maxHp - h1, s.a.maxHp - h2]);
  s.a.cardMods = undefined;
  s.room.applyFx(s.boss, { kind: "slow", src: "a", durationMs: 5000, power: 50 }, NOW);
  s.room.bossWalkTo(s.boss, s.b.x, s.b.y, 140, NOW);
  ok(s.boss.moveMs === 280, "ติดช้า 50% = บอสเดิน 280 ms/ช่อง (ไม่ถูกทับ)", s.boss.moveMs);
  f.cast = null; f.cds = {}; f.stunUntil = 0;
  f.castSkill(s.boss, "ch_armor", f.host.targets(), NOW);
  run(s, 700, 0);
  s.a.x = s.boss.x + 1; s.a.y = s.boss.y; s.a.hp = s.a.maxHp;
  s.a.der = { matkMin: 1, matkMax: 1, hit: 999, crit: 0 }; s.room.atkOf = () => 5000;
  s.room.strike(s.a, s.boss, 100, false, 1, NOW);
  ok(s.a.hp < s.a.maxHp, "เกราะเกล็ดเพชร: สกิลที่เรียนระยะประชิดโดนสะท้อน", s.a.maxHp - s.a.hp);
  ok(s.room.realDmg(s.boss, 1000, NOW) === 400, "ดูดเลือดตามจริง: เกราะ -60% = นับ 400 จาก 1,000", s.room.realDmg(s.boss, 1000, NOW));
  NOW += 7000;
  ok(s.room.realDmg(s.boss, 1000, NOW) === 1000, "เกราะหมด: นับเต็ม");
  ok(s.room.realDmg(s.a, 1000, NOW) === 1000, "เป้าไม่ใช่บอส: นับเต็ม");
}

{   // ของดันเจี้ยนเท่านั้น: ไม่ดรอปจากมอน ไม่ขายร้าน ไม่เลื่อนขั้นสี (พบ 2026-11-15: ชุดฟ้า/ม่วงและพระระดับปกติดรอปจากมอนในแมพ · พระระดับยากอัพแดงได้)
  const ex = /^(amulet_pr_|chalawan_)/;
  ok(CATALOG.filter((e) => ex.test(e.id)).every((e) => e.excl), "พระ/ชุดเกล็ดเพชรติดธงของดันเจี้ยน");
  let leak = 0;
  for (let lv = 1; lv <= 250; lv += 3) for (const cls of [null, "muay", "gun", "mage", "twinblade", "shaman"]) for (const g of dropGroups(lv, lv % 2 === 0, cls)) leak += g.items.filter((i) => ex.test(i)).length;
  ok(leak === 0, "กองดรอปมอนทุกเลเวลไม่มีพระ/ชุดเกล็ดเพชร", leak);
  let mapLeak = 0;
  for (const id of Object.keys(MAPS)) for (let lv = 1; lv <= 250; lv += 7) for (const boss of [false, true]) {
    for (const t of tierDropPlan(id, lv, boss)) mapLeak += t.items.filter((x) => ex.test(x)).length;
    mapLeak += (accDropPlan(id, lv, boss)?.items ?? []).filter((x) => ex.test(x)).length;
  }
  ok(mapLeak === 0, "สุ่มดรอปตามแมพ (ขั้น T) ไม่ได้พระ/ชุดเกล็ดเพชร", mapLeak);
  ok(CATALOG.filter((e) => ex.test(e.id)).every((e) => sellersOf(e.id).length === 0), "ร้าน NPC ไม่ขายพระ/ชุดเกล็ดเพชร");
  ok(["amulet_pr_red_hard", "amulet_pr_red_normal", "chalawan_helm_orange", "chalawan_armor_blue"].every((i) => upgradeStone(i, i.includes("hard") || i.includes("orange") ? 3 : 1) === null), "เลื่อนขั้นสีของดันเจี้ยนไม่ได้");
}

{   // ชุดเกล็ดเพชรไม่นับเข้าเซ็ต T ปกติ (เดิม แดง 3 ชิ้น + ผ้าคลุม T25 = เซ็ต T25 4 ชิ้นซ้อนเซ็ตเกล็ดเพชร)
  const eq = { head_top: "chalawan_helm_red", armor: "chalawan_armor_red", shoes: "chalawan_boots_red", garment: "cloak_t25" } as never;
  ok(setsOf(eq).length === 0, "ชุดเกล็ดเพชร + ผ้าคลุม T25 ไม่เปิดเซ็ต T25", setsOf(eq));
  ok((gearOf(eq, {}, EQUIP, true).atkPct ?? 0) === 15, "ATK% = โบนัสเซ็ตเกล็ดเพชรอย่างเดียว (15)", gearOf(eq, {}, EQUIP, true).atkPct);
}

{   // หลอมเป็นหิน: ของดันเจี้ยนหลอมไม่ได้
  const five = (item: string, q: number) => Array.from({ length: 5 }, (_, i) => ({ id: `x${i}`, item, q, equipped: false }));
  const amu = Object.keys(ITEMS).find((id) => id.startsWith("amulet_pr_"))!;
  ok(!planSmelt(five(amu, 2)).ok, "พระเครื่อง 5 องค์หลอมเป็นหินไม่ได้", planSmelt(five(amu, 2)));
  ok(!planSmelt(five("chalawan_helm_blue", 2)).ok, "ชุดเกล็ดเพชร 5 ชิ้นหลอมไม่ได้");
}
{   // สมุดการ์ดหน้าดันเจี้ยน: มีเฉพาะการ์ดที่ได้จริง (หน้าเดิมไม่หลุดครบ)
  const dg = CARDS.filter((c) => c.tier === "d" && !c.passOnly).map((c) => c.id).sort();
  ok(JSON.stringify(dg) === JSON.stringify(["card_dg_anodat", "card_dg_chalawan", "card_dg_mirror", "card_dg_puroi", "card_dg_tiger"]) && dg.every((id) => ITEMS[id]), "การ์ดดันเจี้ยน 5 ใบ (แพ็ก card_book_1203 เพิ่มชาละวัน/ปู่ร้อยพระ/อโนดาต · ทุกใบได้จริงจากรางวัลเคลียร์)", dg);
}

{   // รีออฟพระที่ช่าง: ใช้กติกาพระ (จำนวนแถวตามระดับ · ชนิด str..luk + ATK% มี DEX · เพดาน rowMax) · เดิมใช้กติกาเครื่องประดับทั่วไป
  const rng = mulberry32(1115);
  for (const tier of ["easy", "normal", "hard", "hell"] as const) {
    const item = `amulet_pr_red_${tier}`, d = PUROI_AMULET_BY_ITEM.get(item)!;
    let bad = 0, rowsBad = 0, dex = 0;
    for (let i = 0; i < 2000; i++) {
      const base = puroiRoll(item, rng);
      const all = rerollAllLines(item, base, [], rng)!, one = rerollOneLine(item, base, 0, rng)!;
      for (const r of [all, one]) {
        if (r.x.length !== d.rows) rowsBad++;
        for (const l of r.x) { if (!PUROI_ROW_KINDS.includes(l.k) || l.v < 1 || l.v > puroiRowCap(d, l.k)) bad++; if (l.k === "dex") dex++; }
      }
    }
    ok(rowsBad === 0 && bad === 0 && dex > 0, `รีออฟพระระดับ ${tier}: ${d.rows} แถวเสมอ ชนิด/ค่าในกติกาพระ มี DEX`, { rowsBad, bad, dex });
  }
  // พระที่แถวเกินสเปกจากรีออฟแบบเดิม: รีทั้งหมดแล้วกลับเป็นจำนวนแถวตามกติกา
  const over = { ...puroiRoll("amulet_pr_red_hell", rng), x: [{ k: "str", v: 20 }, { k: "agi", v: 20 }, { k: "luk", v: 20 }, { k: "vit", v: 20 }, { k: "int", v: 20 }] } as never;
  ok(rerollAllLines("amulet_pr_red_hell", over, [], rng)!.x.length === PUROI_AMULET_BY_ITEM.get("amulet_pr_red_hell")!.rows, "พระแถวเกิน รีทั้งหมดแล้วเหลือจำนวนแถวตามกติกา");
}

console.log(`ชาละวัน: ผ่าน ${pass} ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
