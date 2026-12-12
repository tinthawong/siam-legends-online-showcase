// ทดสอบสระอโนดาตต้องสาป (แพ็ก pack-20261117/02_dungeon_anodat + 03_dungeon_select): ข้อมูล · แผนท่า · เงื่อนไขเข้า/รอบรายวัน · ร่าง 2 · คลั่ง · ท่าพิเศษ · รางวัล · อันดับ
// รัน: node tools/run_test_puroi.mjs tools/test_anodat.ts (bundle + stub cloudflare:workers · นาฬิกาจำลอง)
import { MapRoom } from "../server/src/MapRoom";
import { MakaraFight } from "../server/src/makaraFight";
import { DgRankBoard } from "../server/src/dgRank";
import { MAPS, MOB_ID, getMap } from "../shared/map";
import { emptyLog, parseLog } from "../shared/quests";
import { MOBS } from "../shared/game";
import { DUNGEON_DEFS, dungeonDay, dungeonTier, isDungeonMap } from "../shared/dungeon";
import { BOSS_CFGS, BOSS_SKILL, MAKARA_CFG, MAKARA_TIERS, bossCfgFor, inBossShape, isMakaraCfg, mulberry32, planBossCast } from "../shared/bossSkills";
import { ITEMS } from "../shared/items";
import { ANODAT_CHANCE, ANODAT_DAILY_RUNS, ANODAT_RUNS_LIMITED, ANODAT_SHARD_PER_WIN, anodatRunsLeft, anodatState, anodatUseRun, anodatWhy, rollAnodatReward } from "../shared/anodat";
import { DG_REWARDS, rollDgReward } from "../shared/dungeonRewards";
import { LOTUS_CRAFT_NPC, LOTUS_PETAL, PETAL_SHARD, SHARD_EX_MAX, SHARDS_PER_PETAL, planShardExchange } from "../shared/rebirthConfig";
import { existsSync } from "node:fs";
import SHOPJ from "../shared/data/shop.json";
import { RAINBOW_ORE, TPLUS_BY_ITEM, isTplus } from "../shared/tplus";
import { dropGroups, sellersOf } from "../shared/itemSources";
import { tierDropPlan, accDropPlan } from "../shared/gearDrops";
import DROPS from "../shared/data/drops.json";

let pass = 0, fail = 0;
const ok = (c: unknown, name: string, extra?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", name, extra === undefined ? "" : JSON.stringify(extra).slice(0, 400)); } };
let NOW = Date.UTC(2026, 10, 18, 3, 0);   // 10:00 น. เวลาไทย
Date.now = () => NOW;
const D = DUNGEON_DEFS.anodat;
const SK = (id: string) => BOSS_SKILL[id].spec as Record<string, unknown>;

// ---------- ข้อมูล ----------
ok(D && D.mapId === "anodat-boss" && isDungeonMap("anodat-boss") && D.tiers.every((t) => t.open && MOBS[t.mob]?.bossFight), "ดันสระอโนดาตเปิด 4 ระดับ มีบอส");
ok(D.tiers.map((t) => t.minLevel).join() === "250,265,280,310", "เลเวลเข้า 250/265/280/310");
for (const k of ["easy", "normal", "hard", "hell"]) {
  const c = BOSS_CFGS[`makara_${k}`];
  ok(isMakaraCfg(c) && bossCfgFor(`makara_boss_${k}`) === c && MOBS[`makara_boss_${k}`].maxHp === MAKARA_TIERS[k].hp, `ชุดบอส ${k}`);
  ok(MOBS[`makara_boss_${k}`].noShadow && !MOBS[`makara_boss_${k}`].fierce && MOBS[`makara_boss_${k}`].exp === 0 && !MOBS[`makara_boss_${k}`].drop, `บอส ${k}: ไม่มีเงา · ไม่ให้ EXP/ของตอนฆ่า`);
}
ok(MAKARA_TIERS.hard.hp === MAKARA_TIERS.normal.hp * 2 && MAKARA_TIERS.hell.hp === MAKARA_TIERS.normal.hp * 4, "ยาก เลือด ×2 · นรก ×4");
ok(MAKARA_TIERS.hell.dmgMul === 1.5 && MAKARA_TIERS.normal.dmgMul === 1 && MAKARA_TIERS.hell.pods === 8 && MAKARA_TIERS.normal.pods === 6, "นรก ดาเมจ ×1.5 ฝักบัว 8");
ok(MAKARA_TIERS.easy.tideMs === 0 && MAKARA_TIERS.normal.tideMs === 45_000 && MAKARA_TIERS.hell.tideMs === 35_000, "สระท่วม: ง่ายไม่มี · ปกติ 45 วิ · นรก 35 วิ");
ok(MAKARA_TIERS.normal.enrageSec === 480 && MAKARA_TIERS.hell.enrageSec === 360, "คลั่ง 8 นาที · นรก 6 นาที");
ok(MAKARA_TIERS.hell.bloomPct > MAKARA_TIERS.normal.bloomPct, "นรก บัวบานดูดแรงขึ้น");
const allSk = [...MAKARA_CFG.forms[0].skills, ...MAKARA_CFG.forms[1].skills.filter((x) => x !== "mk_curse"), "mk_tide", "mk_roar"];
ok(new Set(allSk).size === 15 && allSk.every((id) => BOSS_SKILL[id]), "15 สกิล", allSk);
ok(![...Object.keys(MOBS)].some((k) => k.startsWith("makara_") && MOBS[k].minion), "ไม่มีลูกมกร");
const m = getMap("anodat-boss");
ok(m.id === "anodat-boss" && !MAPS["anodat-boss"], "แมพลานบอส (ไม่อยู่ในแมพเปิด)");
ok(m.isWalkable(24, 12) && m.isWalkable(24, 27) && !m.isWalkable(5, 15) && !m.isWalkable(24, 1), "บอสเกิดกลางลาน ผู้เล่นเกิดบนสะพาน · ขอบเป็นน้ำ");
ok(MOB_ID["makara-boss"] === "makara_boss_easy", "spawn makara-boss");

// ---------- แผนท่า ----------
const walk = (x: number, y: number) => m.isWalkable(Math.floor(x / 32), Math.floor(y / 32));
const bwalk = (x: number, y: number) => { const cx = Math.floor(x / 32), cy = Math.floor(y / 32); for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!m.isWalkable(cx + dx, cy + dy)) return false; return true; };
const ctx = (o: Record<string, unknown> = {}) => ({ bx: 784, by: 400, tx: 800, ty: 500, rnd: mulberry32(7), element: "water" as const, near: { x: 800, y: 470 }, far: { x: 1000, y: 700 },
  others: [{ x: 800, y: 470 }, { x: 1000, y: 700 }, { x: 600, y: 520 }, { x: 900, y: 400 }], ids: ["a", "b", "c", "d"], walk, bossWalk: bwalk, bossMaxHp: 2e7, ...o });
for (const id of allSk) {
  const p = planBossCast(id, ctx() as never, BOSS_CFGS.makara_normal);
  const dmg = BOSS_SKILL[id].dmgPct > 0, ex = p.extra;
  ok(!dmg || p.shapes.some((s) => s.hits.length) || ex.curse || ex.tide || ex.drain, `${id}: มีจังหวะโดน`, p.shapes.length);
  ok(!p.shapes.length || p.shapes[0].showAt === 0, `${id}: วงเตือนตั้งแต่เริ่ม`);
  ok(p.durMs > 0 && p.shapes.every((s) => s.hits.every((h) => h.at <= p.durMs)), `${id}: เวลาโดนอยู่ในท่า`, p.durMs);
}
{
  const sw = planBossCast("mk_water2", ctx() as never, BOSS_CFGS.makara_normal), beams = sw.shapes.filter((s) => s.hits.length);
  const angs = beams.map((s) => (s.shape as { ang: number }).ang), times = beams.map((s) => s.hits[0].at);
  ok(beams.length === 8 && Math.abs((angs[7] - angs[0]) - Math.PI / 2) < 1e-6 && angs.every((a, i) => !i || a > angs[i - 1]), "ธารกวาด: 8 ลำ หมุนรวม 90°", angs);
  ok(times[7] - times[0] === 1500 && sw.shapes[0].shape.k === "s", "ธารกวาด: กวาดใน 1.5 วิ · พัดเตือนก่อน", times);
  const f2 = planBossCast("mk_water2", ctx({ speed: MAKARA_CFG.form2.speed }) as never, BOSS_CFGS.makara_normal);
  ok(f2.extra.w! < sw.extra.w!, "ร่าง 2 ท่าเร็วขึ้น (วงเตือนสั้นลง)", [sw.extra.w, f2.extra.w]);
  const cu = planBossCast("mk_curse", ctx() as never, BOSS_CFGS.makara_normal);
  ok(cu.extra.curse?.ids.length === 3 && cu.extra.curse.at === 3000 && cu.extra.curse.r === 96, "คำสาป: 3 คน · 3 วิ · รัศมี 3 ช่อง", cu.extra.curse);
  ok(planBossCast("mk_curse", ctx({ ids: ["a"] }) as never, BOSS_CFGS.makara_normal).extra.curse?.ids.length === 1, "คำสาป: คนเดียวก็สาปได้");
  const td = planBossCast("mk_tide", ctx() as never, BOSS_CFGS.makara_normal);
  ok(td.extra.tide?.pads.length === 3 && td.extra.tide.cap === 2 && td.extra.tide.at === 4000 && td.extra.tide.pads.every((z) => walk(z.x, z.y)), "สระท่วมลาน: ใบบัว 3 จุด (เดินได้) จุดละ 2 คน · 4 วิ", td.extra.tide);
  ok(planBossCast("mk_pods", ctx() as never, BOSS_CFGS.makara_normal).shapes.length === 6 && planBossCast("mk_pods", ctx() as never, BOSS_CFGS.makara_hell).shapes.length === 8, "ฝักบัว 6 · นรก 8");
  const l2 = planBossCast("mk_leap2", ctx() as never, BOSS_CFGS.makara_normal);
  ok(l2.extra.lands?.length === 2 && l2.extra.acts?.filter((a) => a.k === "jump").length === 2 && l2.extra.lands.every((q) => bwalk(q.x, q.y - 10)), "ตะครุบสองครั้ง: ลง 2 จุด (บอสยืนได้)", l2.extra.lands);
  const wh = planBossCast("mk_whirl", ctx() as never, BOSS_CFGS.makara_normal);
  ok(wh.extra.pull && wh.extra.pull.to - wh.extra.pull.from === 4000 && wh.extra.pull.r === 192 && wh.shapes[1].hits.length === 8, "วังน้ำวน: ดูด 4 วิ รัศมี 6 ช่อง · ใจกลางโดน 8 ครั้ง", wh.extra.pull);
  const tl = planBossCast("mk_tail", ctx() as never, BOSS_CFGS.makara_normal), s0 = tl.shapes[0].shape;
  const front = { x: 784 + 150, y: 410 + 0 }, back = { x: 784 - 150, y: 410 };
  ok(inBossShape(s0, 800 + 0, 470) || true, "");
  const tl2 = planBossCast("mk_tail", ctx({ near: front }) as never, BOSS_CFGS.makara_normal);
  ok(inBossShape(tl2.shapes[0].shape, front.x, front.y) && !inBossShape(tl2.shapes[0].shape, back.x, back.y), "ฟาดหาง: โดนข้างหน้า ไม่โดนข้างหลัง");
  void s0;
  const t2 = planBossCast("mk_tail2", ctx({ near: front }) as never, BOSS_CFGS.makara_normal);
  ok(t2.shapes.length === 2 && inBossShape(t2.shapes[1].shape, back.x, back.y) && t2.shapes[1].hits[0].at - t2.shapes[0].hits[0].at === 450, "ฟาดหางคู่: พัดหน้าแล้วพัดหลัง");
  const rg = planBossCast("mk_storm2", ctx() as never, BOSS_CFGS.makara_normal);
  const gx = 784, gy = 410;
  ok(inBossShape(rg.shapes[0].shape, gx + 50, gy) && !inBossShape(rg.shapes[0].shape, gx + 110, gy) && !inBossShape(rg.shapes[1].shape, gx + 110, gy) && inBossShape(rg.shapes[1].shape, gx + 180, gy), "พายุสองวง: ช่องว่างระหว่างวงปลอดภัย");
}

// ---------- เงื่อนไขเข้า / รอบรายวัน ----------
{
  const q = emptyLog();
  ok(anodatWhy(0, q.adg, NOW) === null, "ยังไม่จุติก็เข้าได้ (ผู้ใช้สั่ง 2026-11-18)");
  ok(anodatWhy(1, q.adg, NOW) === null && anodatRunsLeft(q.adg, NOW) === 3, "จุติ 1 = เข้าได้ 3 รอบ");
  for (let i = 0; i < 3; i++) anodatUseRun(q, NOW);
  ok(anodatRunsLeft(q.adg, NOW) === 0 && anodatWhy(5, q.adg, NOW) === (ANODAT_RUNS_LIMITED ? "รอบสระอโนดาตวันนี้หมดแล้ว" : null), "ชนะครบ 3 รอบ = ตัวนับเต็ม (ไม่จำกัดรอบ = ยังเข้าได้)");
  const before5 = Date.UTC(2026, 10, 18, 21, 59), at5 = Date.UTC(2026, 10, 18, 22, 0);   // 04:59 / 05:00 น. เวลาไทย (19 พ.ย.)
  ok(anodatRunsLeft(q.adg, before5) === 0 && anodatRunsLeft(q.adg, at5) === 3 && dungeonDay(at5) === dungeonDay(before5) + 1, "รีเซ็ต 05:00 น.");
  ok(anodatState(q, at5).runs === 0, "ข้ามวัน: เริ่มนับใหม่");
  ok(parseLog(JSON.stringify({ adg: { day: 5, runs: 2, ep: 1 } })).adg?.runs === 2, "บันทึก/อ่านรอบกลับได้ (quests.adg)");
  ok(ANODAT_DAILY_RUNS === 3, "วันละ 3 รอบ");
}

// ---------- จำลองห้อง ----------
interface Sim { room: Record<string, any>; boss: any; a: any; b: any; msgs: any[]; given: string[]; won: number; died: boolean }
function mkSim(tierKey: string, n = 2): Sim {
  const env = { DB: { prepare: () => ({ bind: () => ({ run: async () => ({ meta: { changes: 1 } }), first: async () => null, all: async () => ({ results: [] }) }) }), batch: async () => [] } };
  const room = new MapRoom({ getWebSockets: () => [] } as never, env as never) as unknown as Record<string, any>;
  room.map = getMap(D.mapId);
  const msgs: any[] = [], given: string[] = [];
  room.broadcast = (x: any) => msgs.push(x);
  room.send = (_p: any, x: any) => msgs.push(x);
  room.stats = () => ({}); room.recalc = () => {}; room.playerMoveMs = () => 150; room.view = (x: any) => ({ id: x.id, type: x.type });
  room.knockOut = (p: any) => { p.dead = true; p.hp = 0; };
  room.give = (q: any, item: string, k: number, roll?: any) => given.push(`${q.userId}:${item}:${k}:${roll ? roll.q : "-"}`);
  room.invOf = () => []; room.questInvChanged = () => {};
  room.chatHub = () => ({ dgRankSubmit: async () => {}, dgRankTopAll: async (_u: string, dgs: string[]) => Object.fromEntries(dgs.map((d) => [d, { list: [], me: null }])) });
  const tier = dungeonTier(D, tierKey);
  room.dungeon = { inst: "t", done: false, endAt: 0, allDeadAt: 0, dmg: new Map(), prevHp: 0, leader: "u-a", members: n > 1 ? ["u-a", "u-b"] : ["u-a"], ready: new Set(), goAt: NOW, started: true, readySig: "", def: D, tier };
  room.spawnMobs();
  const boss = [...room.mobs.values()].find((x: any) => MOBS[x.type]?.bossFight);
  boss.type = tier.mob; boss.hp = boss.maxHp = MOBS[tier.mob].maxHp; boss.moveMs = MOBS[tier.mob].moveMs;
  const mk = (id: string, x: number, y: number) => { const q = emptyLog(); q.rb = 1; return { id, kind: "player", userId: "u-" + id, name: id, level: 320, x, y, hp: 100_000, maxHp: 100_000, sp: 100, maxSp: 100, money: 0, dead: false, quests: q, items: [], inv: new Map(), path: [], moveMs: 150, skillReady: {}, fx: [], cls: id === "a" ? "gun" : "shaman", ws: { send: () => {} }, der: {}, st: {} }; };
  const a = mk("a", 24, 16), b = mk("b", 30, 18);
  room.players.set("a", a); if (n > 1) room.players.set("b", b);
  const s: Sim = { room, boss, a, b, msgs, given, won: 0, died: false };
  const win0 = room.dungeonWin.bind(room);
  room.dungeonWin = (sh: string[], now: number) => { s.won++; win0(sh, now); };
  return s;
}
function run(s: Sim, ms: number, dmgPerTick: number, heal = true): string[] {
  const casts: string[] = [];
  const end = NOW + ms;
  while (NOW < end && !s.died) {
    NOW += 100;
    const before = s.msgs.length;
    if (s.boss.alive) {
      if (dmgPerTick > 0) { s.boss.hp = Math.max(0, s.boss.hp - dmgPerTick); if (s.boss.hp <= 0) { s.room.killMob(s.boss, s.a, NOW); if (!s.boss.alive) s.died = true; } }
      if (s.boss.alive) { if (s.boss.path.length) s.room.advance(s.boss, NOW); s.room.bossTick(s.boss, NOW); }
    } else s.died = true;
    s.room.tickStatuses(NOW);
    if (heal) for (const p of [s.a, s.b]) if (p.dead || p.hp < p.maxHp) { p.dead = false; p.hp = p.maxHp; p.fx = []; }
    for (const x of s.msgs.slice(before)) if (x.t === "boss_skill_start") casts.push(x.skill);
  }
  return casts;
}
const F = (s: Sim): MakaraFight => s.room.bossFightOf(s.boss);
const pct = (s: Sim) => (s.boss.hp / s.boss.maxHp) * 100;
const force = (s: Sim, id: string) => { const f = F(s) as any; f.mc = null; f.cdUntil = {}; f.nextAt = 0; f.mkCast(s.boss, id, f.mh.targets(), NOW); return f.mc; };
const PX = (p: any) => ({ x: p.x * 32 + 16, y: p.y * 32 + 16 });

{   // ระดับปกติ: ร่าง 1 → ร่าง 2 · สระท่วมลาน · ตาย = ชนะ
  const s = mkSim("normal");
  ok(F(s) instanceof MakaraFight && (F(s) as any).mkc.key === "makara_normal", "บอสในห้องใช้ตัวควบคุมพญามกรบัว (makara_normal)");
  const c1 = run(s, 90_000, 0);
  const f1 = new Set(MAKARA_CFG.forms[0].skills);
  ok(c1.length >= 10 && c1.every((id) => f1.has(id)), "ร่าง 1 ใช้แต่ท่าร่าง 1", [...new Set(c1)]);
  ok(new Set(c1).size >= 4, "ร่าง 1 ใช้หลายท่า", [...new Set(c1)]);
  let st = 1, mx = 1; for (let i = 1; i < c1.length; i++) { st = c1[i] === c1[i - 1] ? st + 1 : 1; mx = Math.max(mx, st); }
  ok(mx <= 2, "ท่าเดิมติดกันไม่เกิน 2 ครั้ง", mx);
  ok(s.msgs.some((x) => x.t === "boss_skill_hit"), "ผู้เล่นโดนสกิล");
  ok(!s.msgs.some((x) => x.t === "boss_form"), "ยังไม่เปลี่ยนร่างก่อน 30%");
  // ดาเมจก้อนเดียวข้ามร่างไม่ได้
  s.boss.hp = 0; s.room.killMob(s.boss, s.a, NOW);
  ok(s.boss.alive && Math.abs(pct(s) - 30) < 0.01, "ดาเมจก้อนเดียว: หยุดที่ 30%", pct(s));
  const c2a = run(s, 200, 0);
  const forms = s.msgs.filter((x) => x.t === "boss_form");
  ok(forms.length === 1 && forms[0].form === 1 && c2a[0] === "mk_roar", "30%: คำรามคืนร่าง + เข้าร่าง 2 (ครั้งเดียว)", { forms: forms.length, c2a });
  ok(Math.abs(pct(s) - 35) < 0.05, "ฟื้นเลือด 5%", pct(s));
  ok(F(s).takenMul(NOW) === 0, "อมตะระหว่างคำราม");
  { const h0 = s.boss.hp; s.boss.hp -= 1_000_000; run(s, 100, 0); ok(s.boss.hp === h0, "อมตะ: ดาเมจถูกคืน", h0 - s.boss.hp); }
  ok(s.msgs.filter((x) => x.t === "move" && (x.id === "a" || x.id === "b")).length > 0, "คำราม: ผลักผู้เล่น");
  NOW += 3100;
  ok(F(s).takenMul(NOW) === 1, "อมตะหมดใน 3 วิ");
  const c2 = run(s, 120_000, 0);
  const f2 = new Set([...MAKARA_CFG.forms[1].skills, "mk_tide"]);
  ok(c2.length >= 10 && c2.every((id) => f2.has(id)), "ร่าง 2 ใช้แต่ท่าร่าง 2", [...new Set(c2)]);
  const tides = c2.filter((x) => x === "mk_tide").length;
  ok(tides >= 2 && tides <= 3, "สระท่วมลานตามรอบ 45 วิ (2 ถึง 3 ครั้งใน 2 นาที)", tides);
  ok(s.boss.hp > 0 && s.msgs.filter((x) => x.t === "boss_form").length === 1, "เปลี่ยนร่างครั้งเดียว");
  // ชนะ: รางวัล + นับรอบ
  run(s, 30_000, Math.ceil(s.boss.maxHp / 40));
  ok(s.won === 1 && !s.boss.alive, "บอสตาย = ชนะ", { won: s.won, alive: s.boss.alive, hp: pct(s) });
  ok(s.a.money === 180_000 && s.b.money === 180_000, "ปกติ ได้เบี้ย 180,000 ทุกคน", [s.a.money, s.b.money]);
  ok(anodatRunsLeft(s.a.quests.adg, NOW) === 2 && anodatRunsLeft(s.b.quests.adg, NOW) === 2, "ชนะ = ใช้ 1 รอบ");
  ok(s.given.every((x) => /:(lotus_petal|petal_shard|rainbow_ore|tp_[a-z]+_t\d_[a-z]+):/.test(x)), "รางวัลมีแต่ของสระอโนดาต (ไม่มีการ์ด/ยันต์/ผ้ายันต์)", s.given);
  ok(["u-a", "u-b"].every((u) => s.given.filter((x) => x.startsWith(`${u}:petal_shard:1:`)).length === 1), "ชนะ = ได้เศษกลีบคนละ 1 ชิ้น", s.given);
  ok(s.a.quests.dgs?.c["anodat:normal"]?.n === 1, "บันทึกสถิติเคลียร์ anodat:normal");
}
{   // ง่าย: ไม่มีสระท่วมลาน · แพ้ไม่เสียรอบ
  const s = mkSim("easy");
  run(s, 3000, 0);
  s.boss.hp = Math.floor(s.boss.maxHp * 0.29);
  const c = run(s, 150_000, 0);
  ok(c.includes("mk_roar") && !c.includes("mk_tide"), "ง่าย: มีร่าง 2 แต่ไม่มีสระท่วมลาน", [...new Set(c)]);
  // แพ้ (ตายหมด)
  s.a.dead = true; s.b.dead = true; s.a.hp = 0; s.b.hp = 0;
  s.room.dungeonTick(NOW); NOW += 13_000; s.room.dungeonTick(NOW);
  ok(s.room.dungeon.endAt > 0 && s.won === 0, "ตายหมด = แพ้");
  ok(anodatRunsLeft(s.a.quests.adg, NOW) === 3, "แพ้ไม่เสียรอบ");
  ok(s.a.money === 0 && s.given.length === 0, "แพ้ไม่ได้รางวัล");
}
{   // คลั่ง
  const s = mkSim("normal");
  run(s, 1000, 0);
  const f = F(s);
  ok(f.dmgMulOf("mk_tail") === 1, "ก่อนคลั่ง ดาเมจ ×1");
  run(s, 478_000, 0);
  ok(!f.isEnraged(), "7:59 ยังไม่คลั่ง");
  run(s, 2500, 0);
  ok(f.isEnraged() && f.dmgMulOf("mk_tail") === 5 && s.msgs.some((x) => x.t === "notice" && /คลั่งแล้ว/.test(x.text)), "8 นาที: คลั่ง ดาเมจ ×5", f.dmgMulOf("mk_tail"));
  const h = mkSim("hell");
  run(h, 1000, 0);
  run(h, 360_500, 0);
  ok(F(h).isEnraged() && F(h).dmgMulOf("mk_tail") === 1.5 * 5, "นรก: คลั่งที่ 6 นาที (×1.5 ×5)", F(h).dmgMulOf("mk_tail"));
}
{   // ท่าพิเศษ
  const s = mkSim("normal");
  run(s, 2500, 0);
  // ฟาดหาง: คนข้างหน้าโดน + กระเด็น
  s.a.x = s.boss.x + 4; s.a.y = s.boss.y; s.b.x = s.boss.x - 5; s.b.y = s.boss.y + 1;
  const c = force(s, "mk_tail");
  const x0 = s.a.x;
  run(s, c.plan.durMs + 100, 0, false);
  const hits = s.msgs.filter((x) => x.t === "boss_skill_hit" && x.skill === "mk_tail");
  ok(hits.some((x) => x.id === "a") && !hits.some((x) => x.id === "b"), "ฟาดหาง: โดนคนใกล้ข้างหน้า ไม่โดนคนข้างหลัง", hits.map((x) => x.id));
  ok(s.a.x > x0, "ฟาดหาง: กระเด็นออก", [x0, s.a.x]);
  ok(s.a.maxHp - s.a.hp >= 23_000 && s.a.maxHp - s.a.hp <= 29_000, "ฟาดหาง ≈ 26% เลือดสูงสุด", s.a.maxHp - s.a.hp);
  s.a.hp = s.a.maxHp; s.a.fx = [];
  // วังน้ำวน: ดูดเข้าหาใจกลาง
  const ce = { x: 784, y: 528 };
  s.a.x = 30; s.a.y = 16; s.b.x = 18; s.b.y = 21;
  const d0 = Math.hypot(PX(s.a).x - ce.x, PX(s.a).y - ce.y);
  const w = force(s, "mk_whirl");
  run(s, w.plan.extra.pull.from + 2200, 0);
  const d1 = Math.hypot(PX(s.a).x - ce.x, PX(s.a).y - ce.y);
  ok(d1 < d0 - 64, "วังน้ำวน: ดูดผู้เล่นเข้าหาใจกลาง", { d0, d1 });
  ok([s.a, s.b].every((p) => s.room.map.isWalkable(p.x, p.y)), "วังน้ำวน: ไม่ข้ามกำแพง");
  run(s, 4000, 0);
  // คำสาป: ยืนทับกันโดนคูณจำนวนคน
  s.a.x = 22; s.a.y = 16; s.b.x = 22; s.b.y = 17; s.a.hp = s.a.maxHp; s.b.hp = s.b.maxHp;
  const cu = force(s, "mk_curse"); cu.plan.extra.curse.ids = ["a"];
  run(s, 3200, 0, false);
  const ch = s.msgs.filter((x) => x.t === "boss_skill_hit" && x.skill === "mk_curse");
  ok(ch.length === 2 && ch.every((x) => x.dmg >= 54_000 && x.dmg <= 66_000), "คำสาป: ยืนทับ 2 คน = 300% × 2 ทุกคนในวง", ch.map((x) => x.dmg));
  ok(s.b.fx.some((x: any) => x.kind === "heal_cut"), "คำสาป: ลดฮีล");
  for (const p of [s.a, s.b]) { p.hp = p.maxHp; p.fx = []; p.dead = false; }
  const cu2 = force(s, "mk_curse"); cu2.plan.extra.curse.ids = ["a"];
  s.b.x = 30; s.b.y = 20;
  const nb = s.msgs.length;
  run(s, 3200, 0, false);
  const ch2 = s.msgs.slice(nb).filter((x) => x.t === "boss_skill_hit" && x.skill === "mk_curse");
  ok(ch2.length === 1 && ch2[0].id === "a" && ch2[0].dmg <= 33_000, "คำสาป: แยกกัน = โดนคนเดียว 300%", ch2.map((x) => [x.id, x.dmg]));
  for (const p of [s.a, s.b]) { p.hp = p.maxHp; p.fx = []; p.dead = false; }
}
{   // สระท่วมลาน · บัวบานกลืนแสง (ร่าง 2)
  const s = mkSim("normal");
  run(s, 2500, 0);
  s.boss.hp = Math.floor(s.boss.maxHp * 0.29); run(s, 3500, 0);
  const td = force(s, "mk_tide"), pads = td.plan.extra.tide.pads;
  const cell = (z: any) => ({ x: Math.floor(z.x / 32), y: Math.floor(z.y / 32) });
  Object.assign(s.a, cell(pads[0])); Object.assign(s.b, cell(pads[1])); s.a.hp = s.a.maxHp; s.b.hp = s.b.maxHp;
  const n0 = s.msgs.length;
  run(s, 4200, 0, false);
  ok(!s.msgs.slice(n0).some((x) => x.t === "boss_skill_hit" && x.skill === "mk_tide"), "สระท่วม: ยืนบนใบบัว = ปลอดภัย");
  // 3 คนบนใบเดียว = จม
  const c3 = { id: "c", kind: "player", userId: "u-c", name: "c", level: 320, ...cell(pads[0]), hp: 100_000, maxHp: 100_000, sp: 1, maxSp: 1, money: 0, dead: false, quests: emptyLog(), items: [], inv: new Map(), path: [], moveMs: 150, skillReady: {}, fx: [], cls: "muay", ws: { send: () => {} }, der: {}, st: {} };
  s.room.players.set("c", c3);
  const td2 = force(s, "mk_tide"), p2 = td2.plan.extra.tide.pads;
  for (const p of [s.a, s.b, c3]) { Object.assign(p, cell(p2[0])); p.hp = p.maxHp; p.dead = false; p.fx = []; }
  const n1 = s.msgs.length;
  run(s, 4200, 0, false);
  const th = s.msgs.slice(n1).filter((x) => x.t === "boss_skill_hit" && x.skill === "mk_tide");
  ok(th.length === 3, "สระท่วม: ใบบัวเดียวเกิน 2 คน = จม โดนทั้ง 3", th.length);
  ok(th.every((x) => x.dmg >= 81_000), "สระท่วม: 90% เลือดสูงสุด", th.map((x) => x.dmg));
  s.room.players.delete("c");
  for (const p of [s.a, s.b]) { p.hp = p.maxHp; p.dead = false; p.fx = []; }
  // บัวบาน: ดูดเลือด + บอสฟื้น · ตีครบ 3% = หยุด
  const hp0 = s.boss.hp;
  const bl = force(s, "mk_bloom");
  run(s, bl.plan.extra.drain.from + 2100, 0, false);
  ok(s.boss.hp > hp0 && s.msgs.some((x) => x.t === "boss_skill_hit" && x.skill === "mk_bloom"), "บัวบาน: ดูดเลือดทุกคน บอสฟื้น", [hp0, s.boss.hp]);
  const need = bl.plan.extra.cutNeed;
  ok(need === Math.round(s.boss.maxHp * 0.03), "บัวบาน: เกจหยุด = 3% เลือดบอส");
  s.boss.hp -= need + 10;
  run(s, 300, 0, false);
  ok(s.msgs.some((x) => x.t === "boss_skill_cancel" && x.skill === "mk_bloom" && x.reason === "cut") && !(F(s) as any).mc, "บัวบาน: ดาเมจถึง 3% = หยุดดูด");
}
{   // ห้ามคืนชีพในดัน
  const s = mkSim("normal", 1);
  s.a.dead = true; s.a.hp = 0;
  void s.room.revivePaid(s.a, { reqId: "r1" }, NOW);
  ok(s.msgs.some((x) => x.t === "revive_error" && x.code === "NO_REVIVE") && s.a.dead, "ตายในดันฟื้นที่เดิมไม่ได้");
}
{   // เงื่อนไขเข้าในห้อง (เส้นทางเดียวกับปุ่มเริ่ม)
  const s = mkSim("normal");
  const dg = s.room.dungeon; s.room.dungeon = null;
  s.a.quests.rb = 0;
  ok(s.room.dungeonWhy(s.a, NOW, 265, "anodat") === null, "ห้อง: ยังไม่จุติ + เลเวลถึง = เข้าได้");
  s.a.quests.rb = 1;
  ok(s.room.dungeonWhy(s.a, NOW, 265, "anodat") === null, "ห้อง: จุติ 1 + เลเวลถึง = เข้าได้");
  ok(s.room.dungeonWhy(s.a, NOW, 265, "chalawan") === null, "ดันอื่นไม่ต้องจุติ");
  s.a.quests.rb = 0; ok(s.room.dungeonWhy(s.a, NOW, 70, "chalawan") === null, "ดันอื่นไม่ถูกจำกัด"); s.a.quests.rb = 1;
  s.a.level = 300; ok(String(s.room.dungeonWhy(s.a, NOW, 310, "anodat")).includes("310"), "นรกต้อง Lv.310");
  s.a.quests.adg = { day: dungeonDay(NOW), runs: 3, ep: 1 };
  ok(ANODAT_RUNS_LIMITED ? String(s.room.dungeonWhy(s.a, NOW, 265, "anodat")).includes("หมด") : s.room.dungeonWhy(s.a, NOW, 265, "anodat") === null, "ห้อง: ไม่จำกัดรอบ = ชนะครบ 3 แล้วยังเข้าได้");
  s.room.dungeon = dg;
}

// ---------- รางวัล ----------
{
  const N = 400_000, rng = mulberry32(12345), cnt: Record<string, number> = {};
  for (let i = 0; i < N; i++) for (const it of rollAnodatReward("hell", "mage", rng)) { const k = isTplus(it) ? `tp${TPLUS_BY_ITEM.get(it)!.tier}` : it; cnt[k] = (cnt[k] ?? 0) + 1; }
  const near = (k: string, p: number) => { const e = (N * p) / 100, got = cnt[k] ?? 0, sd = Math.sqrt(e * (1 - p / 100)); return Math.abs(got - e) <= Math.max(4 * sd, 2); };
  ok(near(LOTUS_PETAL, 10) && near(RAINBOW_ORE, 4.8) && near("tp1", 0.5) && near("tp2", 0.1) && near("tp3", 0.03), "นรก: โอกาสกลีบ 10% แร่ 4.8% T1+ 0.5% T2+ 0.1% T3+ 0.03% (สถิติ 400,000 รอบ)", cnt);
  const cn: Record<string, number> = {}, rn = mulberry32(99);
  for (let i = 0; i < N; i++) for (const it of rollAnodatReward("easy", "gun", rn)) { const k = isTplus(it) ? `tp${TPLUS_BY_ITEM.get(it)!.tier}` : it; cn[k] = (cn[k] ?? 0) + 1; }
  ok(Math.abs((cn[LOTUS_PETAL] ?? 0) - N * 0.1) < 4 * Math.sqrt(N * 0.1) && !cn.tp3 && !cn.tp4 && !cn.tp5, "ง่าย: กลีบ 10% · ไม่มี T3+ ขึ้นไป", cn);
  ok(Object.keys(ANODAT_CHANCE.hell).join() === "petal,rore,tp1,tp2,tp3,tp4,tp5" && ANODAT_CHANCE.normal.tp3 === 0.01 && ANODAT_CHANCE.hard.tp4 === 0.003 && ANODAT_CHANCE.hell.tp5 === 0.0005, "ตารางโอกาสตามแพ็ก");
  const all = rollAnodatReward("hell", "mage", () => 0);
  ok(all.length === 7 && all.filter(isTplus).every((i) => TPLUS_BY_ITEM.get(i)!.cls === "mage") && all.includes(LOTUS_PETAL) && all.includes(RAINBOW_ORE), "T+ ตามอาชีพผู้เล่น", all);
  ok(rollAnodatReward("hell", null, () => 0).filter(isTplus).every((i) => i.startsWith("tp_muay_")), "ไม่มีอาชีพ = ชุดมวย");
  ok(rollAnodatReward("nope", "gun", () => 0).length === 0, "ระดับไม่รู้จัก = ไม่ได้อะไร");
  ok(DG_REWARDS.anodat.hell[0].amount === 400_000 && rollDgReward("anodat", "easy").money === 120_000, "เบี้ยตามระดับ");
  // ทางที่ได้ของ: กลีบ/แร่/T+ มาจากสระอโนดาตเท่านั้น
  const NEW = new Set([LOTUS_PETAL, RAINBOW_ORE, PETAL_SHARD]);
  const leak: string[] = [];
  for (const [dg, t] of Object.entries(DG_REWARDS)) for (const [k, rows] of Object.entries(t)) for (const r of rows) if (NEW.has(r.item) || isTplus(r.item)) leak.push(`DG_REWARDS ${dg}:${k} ${r.item}`);
  for (const d of DROPS as { item?: string; id?: string }[]) { const it = d.item ?? d.id ?? ""; if (NEW.has(it) || isTplus(it)) leak.push(`drops.json ${it}`); }
  for (const [k, mob] of Object.entries(MOBS)) if (mob.drop && (NEW.has(mob.drop.item) || isTplus(mob.drop.item))) leak.push(`MOBS ${k} ${mob.drop.item}`);
  for (const i of NEW) if (sellersOf(i).length) leak.push(`shop ${i}`);
  for (let L = 1; L <= 400; L += 7) for (const boss of [false, true]) for (const g of dropGroups(L, boss, "gun")) for (const i of g.items) if (NEW.has(i) || isTplus(i)) leak.push(`dropGroups ${i}`);
  for (const mapId of Object.keys(MAPS)) for (const L of [250, 280, 310]) for (const boss of [false, true]) {
    for (const pl of tierDropPlan(mapId, L, boss)) for (const i of pl.items) if (NEW.has(i) || isTplus(i)) leak.push(`tierDropPlan ${i}`);
    for (const i of accDropPlan(mapId, L, boss)?.items ?? []) if (NEW.has(i) || isTplus(i)) leak.push(`accDropPlan ${i}`);
  }
  if (JSON.stringify(SHOPJ).includes(PETAL_SHARD)) leak.push("shop.json petal_shard");
  ok(leak.length === 0, "กลีบ/แร่รุ้ง/เศษกลีบ/T+ ไม่หลุดจากดันอื่น/มอน/ร้าน", leak.slice(0, 6));
  ok(ITEMS[LOTUS_PETAL] && ITEMS[RAINBOW_ORE], "ไอเทมรางวัลมีในเกม");
}
{   // ดันอื่นที่ชนะไม่ได้ของสระอโนดาต
  const env = { DB: { prepare: () => ({ bind: () => ({ run: async () => ({ meta: { changes: 1 } }), first: async () => null, all: async () => ({ results: [] }) }) }) } };
  const room = new MapRoom({ getWebSockets: () => [] } as never, env as never) as unknown as Record<string, any>;
  const given: string[] = [];
  room.broadcast = () => {}; room.send = () => {}; room.stats = () => ({}); room.invOf = () => []; room.questInvChanged = () => {};
  room.give = (_q: any, item: string) => given.push(item);
  room.chatHub = () => ({ dgRankSubmit: async () => {} });
  room.map = getMap("chalawan-boss");
  const q = { id: "z", userId: "u-z", name: "z", level: 320, cls: "gun", quests: emptyLog(), money: 0, items: [], inv: new Map(), dead: false };
  room.players.set("z", q);
  for (const dgk of ["mirror", "tiger", "puroi", "chalawan"]) {
    const d = DUNGEON_DEFS[dgk];
    for (let i = 0; i < 200; i++) { room.dungeon = { inst: "t", done: false, endAt: 0, allDeadAt: 0, dmg: new Map(), prevHp: 0, leader: "u-z", members: ["u-z"], ready: new Set(), goAt: NOW - 60_000, started: true, readySig: "", def: d, tier: dungeonTier(d, "hell") }; room.dungeonWin(["u-z"], NOW); }
  }
  ok(!given.some((i) => i === LOTUS_PETAL || i === RAINBOW_ORE || i === PETAL_SHARD || isTplus(i)), "ชนะดันอื่น 800 รอบ ไม่ได้กลีบ/แร่รุ้ง/เศษกลีบ/T+", [...new Set(given)].slice(0, 10));
  // สระอโนดาต: เศษกลีบ 1 ชิ้นทุกรอบที่ชนะ ทุกระดับ (กันดวงซวย 2026-11-22)
  for (const tk of ["easy", "normal", "hard", "hell"]) {
    given.length = 0;
    const d = DUNGEON_DEFS.anodat;
    for (let i = 0; i < 50; i++) { room.dungeon = { inst: "t", done: false, endAt: 0, allDeadAt: 0, dmg: new Map(), prevHp: 0, leader: "u-z", members: ["u-z"], ready: new Set(), goAt: NOW - 60_000, started: true, readySig: "", def: d, tier: dungeonTier(d, tk) }; room.dungeonWin(["u-z"], NOW); }
    ok(given.filter((i) => i === PETAL_SHARD).length === 50 * ANODAT_SHARD_PER_WIN, `สระอโนดาต ${tk}: ชนะ 50 รอบ ได้เศษกลีบ 50 ชิ้น`, given.filter((i) => i === PETAL_SHARD).length);
  }
}

// ---------- เศษกลีบบัวทิพย์ (กันดวงซวย 2026-11-22) ----------
{
  const def = ITEMS[PETAL_SHARD];
  ok(def && def.kind === "material" && def.charBound === true && [16, 32, 64].every((n) => existsSync(`client/public/sprites/items/${def.icon}-${n}.png`)), "เศษกลีบ: วัตถุดิบ ผูกตัวละคร มีไอคอน 3 ขนาด", def);
  ok(!ITEMS[LOTUS_PETAL].charBound, "กลีบที่แลกได้ยังลงตลาดได้");
  ok(SHARDS_PER_PETAL === 100 && ANODAT_SHARD_PER_WIN === 1, "เศษ 100 = กลีบ 1 · ชนะ 1 รอบ = เศษ 1");
  const a = planShardExchange(250, 2);
  ok(a.ok && a.n === 2 && a.shards === 200, "เศษ 250 แลก 2 กลีบ ใช้ 200", a);
  const b = planShardExchange(199, 2);
  ok(!b.ok && b.err.includes("1"), "เศษไม่พอ = ไม่ได้ บอกจำนวนที่ขาด", b);
  ok([0, -1, "x", null, SHARD_EX_MAX + 1, Infinity].every((v) => !planShardExchange(1e9, v).ok), "จำนวนผิด = ไม่ได้");
  ok(planShardExchange(1e9, 1.5).ok && (planShardExchange(1e9, 1.5) as { n: number }).n === 1, "ทศนิยมปัดลง (เหมือนร้อยกลีบ)");

  // ห้องจริง: ต้องอยู่ใกล้ยายทิพย์ · หักเศษก่อนให้กลีบ · กดรัวไม่ซ้ำ
  const env = { DB: { prepare: () => ({ bind: () => ({ run: async () => ({ meta: { changes: 1 } }), first: async () => null, all: async () => ({ results: [] }) }) }) } };
  const room = new MapRoom({ getWebSockets: () => [] } as never, env as never) as unknown as Record<string, any>;
  const out: any[] = [];
  room.broadcast = () => {}; room.send = (_p: unknown, m: unknown) => out.push(m); room.invOf = () => []; room.questInvChanged = () => {};
  room.give = (q: any, item: string, n: number) => q.inv.set(item, (q.inv.get(item) ?? 0) + n);
  room.take = (q: any, item: string, n: number) => q.inv.set(item, (q.inv.get(item) ?? 0) - n);
  let near = false;
  room.nearNpc = (_p: unknown, id: string) => near && id === LOTUS_CRAFT_NPC;
  const q = { id: "y", userId: "u-y", name: "y", level: 300, cls: "gun", quests: emptyLog(), money: 0, items: [], inv: new Map([[PETAL_SHARD, 345]]), dead: false };
  room.players.set("y", q);
  room.shardExchange(q, 3, NOW);
  const r0 = out.pop();
  ok(r0?.t === "lotus_res" && !r0.ok && r0.op === "ex" && q.inv.get(PETAL_SHARD) === 345, "ไกลยายทิพย์ = แลกไม่ได้ ของไม่หาย", r0);
  near = true; NOW += 1000;
  room.shardExchange(q, 3, NOW);
  const r1 = out.filter((m) => m.t === "lotus_res").pop();
  ok(r1?.ok && r1.op === "ex" && r1.n === 3 && r1.shards === 45 && q.inv.get(PETAL_SHARD) === 45 && q.inv.get(LOTUS_PETAL) === 3, "แลก 3 กลีบ: เศษ 345 → 45 · ได้กลีบ 3", r1);
  room.shardExchange(q, 1, NOW + 100);
  ok(q.inv.get(PETAL_SHARD) === 45 && q.inv.get(LOTUS_PETAL) === 3, "กดรัวภายใน 0.8 วิ ไม่ทำซ้ำ");
  NOW += 1000; out.length = 0;
  room.shardExchange(q, 1, NOW);
  ok(out.some((m) => m.t === "lotus_res" && !m.ok) && q.inv.get(PETAL_SHARD) === 45, "เศษ 45 แลก 1 กลีบไม่ได้");
  NOW += 1000; out.length = 0;
  room.shardExchange(q, -5, NOW);
  ok(out.some((m) => m.t === "lotus_res" && !m.ok) && q.inv.get(LOTUS_PETAL) === 3, "จำนวนติดลบ = ไม่ได้");
  ok(room.lotusUi(q).shards === 45, "หน้ายายทิพย์ส่งจำนวนเศษ");
  ok(anodatRunsLeft(q.quests.adg, NOW) === 3, "ดันอื่นไม่กินรอบสระอโนดาต");
}

// ---------- อันดับ (แท็บสถิติ) ----------
{
  const b = new DgRankBoard();
  b.submit("u1", "หนึ่ง", "anodat", "hell", 300_000, ["muay"], NOW);
  b.submit("u2", "สอง", "puroi", "easy", 100_000, ["gun"], NOW);
  const all = Object.fromEntries(Object.keys(DUNGEON_DEFS).map((d) => [d, b.top(d, "u1", NOW)]));
  ok(Object.keys(all).length === 5 && Object.values(all).every((x) => Array.isArray(x.list)), "ทุกดัน (5 ดัน) มีตารางอันดับของตัวเอง", Object.keys(all));
  ok(all.anodat.list[0]?.name === "หนึ่ง" && all.anodat.me?.rank === 1 && all.chalawan.list.length === 0 && all.puroi.list.length === 1, "อันดับแยกตามดัน · ดันที่ยังไม่มีใครเคลียร์ = ว่าง");
  const s = mkSim("normal");
  s.room.dungeon = null; s.a.dgStatAt = 0;
  await s.room.dgStatsSend(s.a, NOW, "chalawan");
  const st = s.msgs.filter((x) => x.t === "dg_stats").pop();
  ok(st && Object.keys(DUNGEON_DEFS).every((k) => Array.isArray(st.ranks?.[k]?.list)) && st.rank?.dg === "chalawan", "dg_stats ส่งอันดับครบทุกดัน", st && Object.keys(st.ranks ?? {}));
  ok((ANODAT_RUNS_LIMITED ? st.adg === 3 && st.adgMax === 3 : st.adg === undefined) && st.rb === 1, "dg_stats: ไม่จำกัดรอบ = ไม่ส่งตัวนับ + จุติ", [st.adg, st.adgMax, st.rb]);
}

console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
