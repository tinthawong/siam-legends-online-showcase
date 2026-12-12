// จำลองการสู้บอสปู่ร้อยพระใน MapRoom จริง (server ตัดสิน) ทุกระดับ · รัน: node tools/run_test_world_boss.mjs ไม่ได้ (คนละไฟล์) → node tools/run_test_puroi.mjs
// เวลาเป็นนาฬิกาจำลอง (Date.now ถูกแทน) · ผู้เล่น 2 คนยืนในลาน ตีบอสตามจังหวะ · ตรวจกติกาตามสเปกแพ็ก dungeon_puroi
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { emptyLog } from "../shared/quests";
import { MOBS } from "../shared/game";
import { DUNGEON_DEFS, dungeonTier } from "../shared/dungeon";
import { BOSS_SKILL, PUROI_TIERS } from "../shared/bossSkills";
import { ITEMS } from "../shared/items";
import { emptyPuroiAbil } from "../shared/puroiAmulets";
import { equipInst } from "../server/src/gearStore";

let pass = 0, fail = 0;
const ok = (c: unknown, name: string, extra?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", name, extra === undefined ? "" : JSON.stringify(extra).slice(0, 400)); } };
const realNow = Date.now;
let NOW = 1_700_000_000_000;
Date.now = () => NOW;

const D = DUNGEON_DEFS.puroi;
const PH = (id: string) => Number((BOSS_SKILL[id].spec as Record<string, unknown>).phaseFrom ?? 1);

interface Sim { room: Record<string, any>; boss: any; a: any; b: any; msgs: any[]; given: string[]; won: number; died: boolean }
function mkSim(tierKey: string): Sim {
  const env = { DB: { prepare: () => ({ bind: () => ({ run: async () => ({ meta: { changes: 1 } }), first: async () => null, all: async () => ({ results: [] }) }) }) } };
  const room = new MapRoom({ getWebSockets: () => [] } as never, env as never) as unknown as Record<string, any>;
  room.map = getMap(D.mapId);
  const msgs: any[] = [], given: string[] = [];
  room.broadcast = (m: any) => msgs.push(m);
  room.send = (_p: any, m: any) => msgs.push(m);
  room.stats = () => ({}); room.recalc = () => {}; room.playerMoveMs = () => 150; room.view = (m: any) => ({ id: m.id, type: m.type });
  room.knockOut = (p: any) => { p.dead = true; p.hp = 0; };
  room.give = (q: any, item: string, _n: number, roll?: any) => given.push(`${q.userId}:${item}:${roll ? roll.q + "/" + roll.x.length : "-"}`);
  room.invOf = () => []; room.questInvChanged = () => {};
  const tier = dungeonTier(D, tierKey);
  room.dungeon = { inst: "t", done: false, endAt: 0, allDeadAt: 0, dmg: new Map(), prevHp: 0, leader: "u-a", members: ["u-a", "u-b"], ready: new Set(), goAt: NOW, started: true, readySig: "", def: D, tier };
  room.spawnMobs();
  const boss = [...room.mobs.values()].find((m: any) => MOBS[m.type]?.bossFight);
  boss.type = tier.mob; boss.hp = boss.maxHp = MOBS[tier.mob].maxHp;
  const mk = (id: string, x: number, y: number) => ({ id, kind: "player", userId: "u-" + id, name: id, level: 240, x, y, hp: 100_000, maxHp: 100_000, sp: 100, maxSp: 100, money: 0, dead: false, quests: emptyLog(), items: [], inv: new Map(), path: [], moveMs: 150, skillReady: {}, fx: [], cls: "muay", ws: { send: () => {} }, der: {}, st: {} });
  const a = mk("a", 24, 20), b = mk("b", 34, 22);   // a ใกล้บอส · b ไกล (ตะกรุด/กระโดดเล็ง b)
  room.players.set("a", a); room.players.set("b", b);
  const s: Sim = { room, boss, a, b, msgs, given, won: 0, died: false };
  const win0 = room.dungeonWin.bind(room);
  room.dungeonWin = (sh: string[], now: number) => { s.won++; win0(sh, now); };
  return s;
}
/** เดินเวลา ms ทีละ 100 · dmgPerTick = ดาเมจที่ผู้เล่นทำต่อ tick (ผ่าน killMob เมื่อถึง 0) · คืนท่าที่ร่ายตามลำดับ */
function run(s: Sim, ms: number, dmgPerTick: number, onTick?: (now: number) => void): string[] {
  const casts: string[] = [];
  const end = NOW + ms;
  while (NOW < end && !s.died) {
    NOW += 100;
    const before = s.msgs.length;
    if (s.boss.alive) {
      if (dmgPerTick > 0) {
        s.boss.hp = Math.max(0, s.boss.hp - dmgPerTick);
        if (s.boss.hp <= 0) { s.room.killMob(s.boss, s.a, NOW); if (!s.boss.alive) s.died = true; }
      }
      if (s.boss.alive) s.room.bossTick(s.boss, NOW);
    } else s.died = true;
    for (const m of [...s.room.mobs.values()]) if (MOBS[m.type]?.minion && NOW >= (s.room.minionUntil.get(m.id) ?? Infinity)) s.room.minionDie(m);
    s.room.tickStatuses(NOW);
    for (const p of [s.a, s.b]) if (p.dead) { p.dead = false; p.hp = p.maxHp; }   // ฟื้นทันที (ทดสอบบอสอย่างเดียว)
    for (const m of s.msgs.slice(before)) if (m.t === "boss_skill_start") casts.push(m.skill);
    onTick?.(NOW);
  }
  return casts;
}
const pctHp = (s: Sim) => (s.boss.hp / s.boss.maxHp) * 100;

// ---------- 1) ระดับปกติ: เฟส 1 → 2 → 3 ----------
{
  const s = mkSim("normal");
  ok(s.room.bossFightOf(s.boss).cfg?.key === "puroi_normal", "บอสในห้องใช้ชุด puroi_normal");
  const c1 = run(s, 60_000, 0);
  ok(c1.length >= 8, "เฟส 1 ร่ายท่าต่อเนื่อง", c1.length);
  ok(c1.every((id) => PH(id) === 1), "เฟส 1 (เลือดเต็ม) ใช้แต่ท่าเฟส 1", [...new Set(c1)]);
  let streak = 1, maxStreak = 1; for (let i = 1; i < c1.length; i++) { streak = c1[i] === c1[i - 1] ? streak + 1 : 1; maxStreak = Math.max(maxStreak, streak); }
  ok(maxStreak <= 2, "ท่าเดิมติดกันไม่เกิน 2 ครั้ง", maxStreak);
  ok(c1.filter((x) => x === "pr_strike").length >= c1.length * 0.25, "ฟาดไม้เท้าใช้บ่อยสุด (น้ำหนักมาก)", c1);
  const hitIds = new Set(s.msgs.filter((m) => m.t === "boss_skill_hit").map((m) => m.id));
  ok(hitIds.size >= 1, "ผู้เล่นโดนสกิล", [...hitIds]);
  const fxKinds = new Set([...(s.a.fx ?? []), ...(s.b.fx ?? [])].map((f: any) => f.kind));
  const everFx = new Set(s.msgs.filter((m) => m.t === "fx").flatMap((m) => m.list.map((x: any) => x.k)));
  ok(everFx.size >= 1, "มีสถานะผิดปกติจากสกิลบอส (เลือดไหล/ช้า/เงียบ/มึน/ลดฮีล)", [...everFx, ...fxKinds]);
  // เข้าเฟส 2
  s.boss.hp = Math.floor(s.boss.maxHp * 0.55);
  const c2 = run(s, 120_000, 0);
  ok(c2.some((id) => PH(id) === 2), "เฟส 2 (55%) ปลดท่าเฟส 2", [...new Set(c2)]);
  ok(!c2.includes("pr_rage") && !c2.includes("pr_laugh"), "เฟส 2 ยังไม่มีท่าเฟส 3");
  // พระคุ้มกาย: ถ้าเคยกาง ตรวจลดดาเมจ
  const amu = [...s.room.mobs.values()].filter((m: any) => m.type.startsWith("puroi_amulet_"));
  if (c2.includes("pr_shield") && amu.length) {
    ok(amu.length === 6, "พระคุ้มกาย 6 องค์", amu.length);
    ok(amu.every((m: any) => m.maxHp === Math.round(s.boss.maxHp * 0.03)), "พระองค์ละ 3% เลือดบอส", amu[0]?.maxHp);
    const h0 = s.boss.hp; s.boss.hp -= 100_000; s.room.bossTick(s.boss, NOW + 1);
    ok(Math.abs(h0 - s.boss.hp - 30_000) <= 1, "พระยังอยู่: บอสรับดาเมจ 30% (ลด 70%)", h0 - s.boss.hp);
    for (const m of amu) { m.hp = 0; s.room.killMob(m, s.a, NOW); }
    ok(![...s.room.mobs.values()].some((m: any) => m.type.startsWith("puroi_amulet_")), "ตีพระแตกหมด = หายจากห้อง (ไม่เกิดใหม่)");
    const h1 = s.boss.hp; s.boss.hp -= 100_000; s.room.bossTick(s.boss, NOW + 2);
    ok(h1 - s.boss.hp === 100_000, "พระแตกหมด: บอสรับดาเมจเต็ม", h1 - s.boss.hp);
    ok(s.room.ground.size === 0, "ตีพระแตก ไม่ดรอปของ", s.room.ground.size);
  } else ok(false, "เฟส 2 ใน 120 วิ ต้องมีพระคุ้มกาย", c2);
  if (c2.includes("pr_summon")) ok(true, "เรียกผีพราย"); else ok(false, "เฟส 2 ใน 120 วิ ต้องเรียกผีพราย", c2);
  ok(![...s.room.mobs.values()].some((m: any) => m.type.startsWith("puroi_ghost_") && NOW - 0 > (s.room.minionUntil.get(m.id) ?? 0)), "ผีพรายหมดเวลาแล้วหายไป");
  // ข้ามเฟส 3 ด้วยดาเมจก้อนเดียว → หยุดที่ 30% แล้วหัวเราะ
  s.boss.hp = Math.floor(s.boss.maxHp * 0.35);
  s.boss.hp = 0; s.room.killMob(s.boss, s.a, NOW);
  ok(s.boss.alive && Math.abs(pctHp(s) - 30) < 0.01, "ดาเมจก้อนเดียวข้ามเฟส 3 ไม่ได้: หยุดที่ 30%", pctHp(s));
  const c3a = run(s, 300, 0);
  ok(c3a[0] === "pr_laugh", "เข้าเฟส 3 = หัวเราะทันที", c3a);
  const h2 = s.boss.hp; s.boss.hp -= 500_000; s.room.bossTick(s.boss, NOW + 1);
  ok(s.boss.hp === h2, "หัวเราะ: อมตะ (ดาเมจถูกคืน)", h2 - s.boss.hp);
  s.boss.hp = 0; s.room.killMob(s.boss, s.a, NOW + 1);
  ok(s.boss.alive && s.boss.hp > 0, "อมตะ: ตีถึงตายก็ไม่ตาย", s.boss.hp);
  const c3 = run(s, 120_000, 0);
  ok(!c3.includes("pr_laugh"), "หัวเราะครั้งเดียว", c3.filter((x) => x === "pr_laugh").length);
  ok(c3.includes("pr_rage"), "เฟส 3 ใช้สร้อยพระคลั่ง", [...new Set(c3)]);
  ok(!c3.includes("pr_heal") && !c3.includes("pr_shield"), "เฟส 3 ตัดร่ายฮีล/พระคุ้มกาย", [...new Set(c3)]);
  ok(s.msgs.some((m) => m.t === "boss_form" && m.form === 1), "เฟสคลั่ง: ส่งสัญญาณออร่า");
  // ฆ่าจริง → ชนะ + ล้างลูกน้อง
  s.room.bossFightOf(s.boss);   // มีอยู่แล้ว
  const before = s.won;
  run(s, 60_000, Math.ceil(s.boss.maxHp / 50));
  ok(s.won === before + 1 && !s.boss.alive, "บอสตาย = เคลียร์ดัน 1 ครั้ง", { won: s.won, alive: s.boss.alive, hp: s.boss.hp });
  ok(![...s.room.mobs.values()].some((m: any) => MOBS[m.type]?.minion), "บอสตาย: ลูกน้องหายหมด");
  const g = s.given.filter((x) => x.includes("amulet_pr_"));
  ok(g.every((x) => x.endsWith(":1/2")), "ระดับปกติ: พระคุณภาพฟ้า (q1) ออปชั่นสุ่ม 2 แถว", g);
  ok(!s.given.some((x) => /card_dg|yan|money|mat_/.test(x)), "ไม่มีการ์ด/ผ้ายันต์/วัสดุ", s.given);
  ok(s.a.money === 0 && s.b.money === 0, "ไม่ได้เบี้ย", [s.a.money, s.b.money]);
  const pit = [s.a, s.b].map((p) => p.quests.prPity?.normal ?? 0);
  ok(pit.every((n, i) => (s.given.some((x) => x.startsWith(`u-${"ab"[i]}:amulet_pr_`)) ? n === 0 : n === 1)), "pity: ไม่ได้ = +1 · ได้ = รีเซ็ต", pit);
}

// ---------- 2) ระดับง่าย: ไม่มีเฟส 3 ตายที่ 30% ----------
{
  const s = mkSim("easy");
  const c = run(s, 200_000, Math.ceil(PUROI_TIERS.easy.hp / 900));
  ok(s.won === 1 && !s.boss.alive, "ง่าย: บอสตาย (เคลียร์)", { won: s.won, hp: pctHp(s) });
  ok(!c.includes("pr_laugh") && !c.includes("pr_rage"), "ง่าย: ไม่มีเฟส 3", [...new Set(c)]);
  ok(s.given.filter((x) => x.includes("amulet_pr_")).every((x) => x.endsWith(":4/1")), "ง่าย: พระคุณภาพเขียว ออปชั่นสุ่ม 1 แถว", s.given);
}

// ---------- 3) นรก: ปาพระ 2 รอบ · คุณภาพแดง + ออฟ 1 แถว · pity ----------
{
  const s = mkSim("hell");
  let throwN = 0;
  const c = run(s, 120_000, 0, () => {});
  for (const m of s.msgs) if (m.t === "boss_skill_start" && m.skill === "pr_throw") throwN = Math.max(throwN, m.plan.shapes.length);
  ok(c.includes("pr_throw") && throwN === 16, "นรก: ปาพระ 2 รอบ (16 แนว)", throwN);
  for (const p of [s.a, s.b]) p.quests.prPity = { hell: 40 };
  s.room.dungeonWin(["u-a", "u-b"], NOW);
  const g = s.given.filter((x) => x.includes("amulet_pr_") && x.includes("_hell"));
  ok(g.length === 2 && g.every((x) => x.endsWith(":5/4")), "นรก pity 40 = ได้แน่ทุกคน · คุณภาพแดง + ออปชั่นสุ่ม 4 แถว", g);
  ok(s.a.quests.prPity?.hell === undefined, "ได้แล้ว pity รีเซ็ต", s.a.quests.prPity);
  ok(g.every((x) => !!ITEMS[x.split(":")[1]]), "ไอเทมที่ได้มีในทะเบียน");
}

// ---------- 4) ขัดฮีล: สกิลมึน / ดาเมจ 5% ----------
for (const how of ["stun", "dmg"] as const) {
  const s = mkSim("normal");
  s.boss.hp = Math.floor(s.boss.maxHp * 0.5);
  const f = s.room.bossFightOf(s.boss);
  run(s, 3000, 0);   // เริ่มสู้
  // บังคับร่ายฮีล
  f.cast = null; f.nextCastAt = NOW; f.cds = {}; f.stunUntil = 0;
  f.castSkill(s.boss, "pr_heal", f.host.targets(), NOW);
  ok(f.cast?.skill === "pr_heal", `${how}: ร่ายฮีล`);
  const hp0 = s.boss.hp;
  if (how === "stun") { NOW += 500; s.room.applyFx(s.boss, { kind: "stun", src: "x", durationMs: 1000 }, NOW); }
  else run(s, 1500, Math.ceil((s.boss.maxHp * 0.06) / 10));
  ok(!f.cast || f.cast.skill !== "pr_heal", `${how}: ฮีลถูกขัด`, f.cast?.skill);
  ok(s.msgs.some((m) => m.t === "boss_skill_cancel" && m.skill === "pr_heal" && m.reason === "cut"), `${how}: ส่งข้อความขัดสำเร็จ`);
  run(s, 3500, 0);
  ok(s.boss.hp <= hp0, `${how}: ไม่ได้ฮีล`, { hp0, hp: s.boss.hp });
}
// ฮีลไม่โดนขัด = ฟื้น 8%
{
  const s = mkSim("normal");
  s.boss.hp = Math.floor(s.boss.maxHp * 0.5);
  const f = s.room.bossFightOf(s.boss);
  run(s, 3000, 0);
  f.cast = null; f.cds = {}; f.stunUntil = 0;
  f.castSkill(s.boss, "pr_heal", f.host.targets(), NOW);
  const hp0 = s.boss.hp;
  for (let i = 0; i < 32; i++) { NOW += 100; s.room.bossTick(s.boss, NOW); }
  ok(s.boss.hp - hp0 === Math.round(s.boss.maxHp * 0.08), "ร่ายฮีลครบ = ฟื้น 8%", s.boss.hp - hp0);
}

// ---------- 5) เป่ามนต์: ผลัก + ชนกำแพง ----------
{
  const s = mkSim("normal");
  const f = s.room.bossFightOf(s.boss);
  s.boss.hp = Math.floor(s.boss.maxHp * 0.5);
  run(s, 3000, 0);
  s.a.x = s.boss.x + 3; s.a.y = s.boss.y;   // ยืนตรงหน้าบอส (ทิศตะวันออก)
  f.host.aggro = () => "a";
  f.cast = null; f.cds = {}; f.stunUntil = 0;
  f.castSkill(s.boss, "pr_blow", f.host.targets(), NOW);
  const x0 = s.a.x;
  for (let i = 0; i < 14; i++) { NOW += 100; s.room.bossTick(s.boss, NOW); }
  ok(s.a.x === x0 + 3, "เป่ามนต์ผลัก 3 ช่อง", { from: x0, to: s.a.x });
  ok(s.msgs.some((m) => m.t === "move" && m.id === "a"), "ส่งการเคลื่อนที่ให้ client");
  // ชนกำแพง: บอส (10,10) ผู้เล่น (10,7) ผลักขึ้นเหนือ แถว 5 เป็นกำแพง (ผลักได้ 1 ช่อง)
  s.boss.x = 10; s.boss.y = 10; s.a.x = 10; s.a.y = 7; s.b.x = 30; s.b.y = 20; s.a.hp = s.a.maxHp;
  NOW += 20_000; f.cast = null; f.cds = {}; f.stunUntil = 0;
  f.castSkill(s.boss, "pr_blow", f.host.targets(), NOW);
  const nHit = s.msgs.length;
  for (let i = 0; i < 14; i++) { NOW += 100; s.room.bossTick(s.boss, NOW); }
  const hit = s.msgs.slice(nHit).find((m) => m.t === "boss_skill_hit" && m.id === "a");
  ok(hit && hit.dmg >= Math.round(100_000 * 0.10 * 0.75 * 0.9 * 1.5) - 1, "ชนกำแพง ดาเมจ ×1.5", hit?.dmg);
  ok(s.a.y === 6, "ชนกำแพง: หยุดที่ช่องก่อนกำแพง", s.a.y);
}

// ---------- 5b) เล็งคนทำดาเมจสูงสุด (ฟาดไม้เท้า/สาดน้ำมนต์/เป่ามนต์) ----------
{
  const s = mkSim("normal"), f = s.room.bossFightOf(s.boss);
  s.room.dungeon.dmg.set("u-a", { name: "a", cls: null, dmg: 10 }); s.room.dungeon.dmg.set("u-b", { name: "b", cls: null, dmg: 999 });
  ok(f.host.aggro() === "b", "ดันเจี้ยน: ความแค้นสูงสุด = คนทำดาเมจมากสุด", f.host.aggro());
}

// ---------- 5c) บอสตายกลางลูป (สะท้อนดาเมจฆ่าบอสตอนวงยันต์ทำดาเมจ) ----------
{
  const s = mkSim("normal"), f = s.room.bossFightOf(s.boss);
  run(s, 3000, 0);
  s.a.x = s.boss.x + 1; s.a.y = s.boss.y; s.b.x = s.boss.x - 1; s.b.y = s.boss.y;   // ทั้งคู่ยืนในวง
  f.cast = null; f.cds = {}; f.stunUntil = 0;
  f.castSkill(s.boss, "pr_plant", f.host.targets(), NOW);
  for (let i = 0; i < 12; i++) { NOW += 100; s.room.bossTick(s.boss, NOW); }   // วงยันต์ลงพื้นแล้ว
  f.pr.laughed = true; f.pr.phase = 3; s.boss.hp = Math.floor(s.boss.maxHp * 0.1); f.pr.lastHp = s.boss.hp;   // เฟส 3 แล้ว (ตายได้จริง)
  const hurt0 = f.host.hurt;
  let killed = false;
  f.host.hurt = (id: string, dmg: number, cause: string, now: number) => { const r = hurt0(id, dmg, cause, now); if (!killed) { killed = true; s.boss.hp = 0; s.room.killMob(s.boss, s.a, now); } return r; };
  const mark = s.msgs.length;
  for (let i = 0; i < 30; i++) { NOW += 100; if (s.boss.alive) s.room.bossTick(s.boss, NOW); }   // ห้องไม่ tick บอสที่ตายแล้ว
  const after = s.msgs.slice(mark), dieAt = after.findIndex((m) => m.t === "die" && m.id === s.boss.id);
  ok(killed && !s.boss.alive && s.won >= 1, "สะท้อนดาเมจฆ่าบอสกลางวงยันต์ = ชนะ", { killed, alive: s.boss.alive, won: s.won });
  ok(dieAt >= 0 && !after.slice(dieAt).some((m) => m.t === "boss_skill_start") && after.slice(dieAt).filter((m) => m.t === "boss_skill_hit").length <= 1, "หลังบอสตาย: ไม่ตีคนอื่นต่อ (เหลือแค่ฮิตที่ทำให้สะท้อน) ไม่ร่ายท่าใหม่", after.slice(dieAt).map((m) => m.t));
}
// ---------- 5d) ความสามารถพระเครื่อง (แพ็ก 3) ในห้องจริง ----------
{
  const s = mkSim("normal"), p = s.a;
  p.der = { crit: 10 }; p.cardMods = undefined;
  p.amu = { ...emptyPuroiAbil(), vsEl: { wind: 12 }, bossCrit: 12, bossReduce: 12 };
  ok(Math.abs(s.room.cardOut(p, { element: "wind" }, null, false) - 1.12) < 1e-9 && s.room.cardOut(p, { element: "fire" }, null, false) === 1, "ตีมอนธาตุลม +12% เฉพาะมอนธาตุลม");
  ok(s.room.critVs(p, { boss: true }) === 22 && s.room.critVs(p, { boss: false }) === 10, "คริติคอลใส่บอส +12 เฉพาะบอส");
  ok(Math.abs(s.room.bossInMul(p, { boss: true }) - 0.88) < 1e-9 && s.room.bossInMul(p, {}) === 1 && Math.abs(s.room.bossInMul(p, { bossFight: true }) - 0.88) < 1e-9, "ลดดาเมจจากบอส 12% (บอสแมพ/บอสดัน) ไม่ลดจากมอนธรรมดา");
  const items = [{ id: "i1", item: "amulet_pr_red_hell", slot: "acc1", enhance: 0 }, { id: "i2", item: "amulet_pr_red_easy", slot: null, enhance: 0 }, { id: "i3", item: "amulet_pr_blue_hell", slot: null, enhance: 0 }] as never[];
  ok(equipInst(items, "amulet_pr_red_easy", "i2", "acc2") === null, "ใส่พระชนิดเดียวกันลงอีกช่อง = ไม่ได้");
  ok(equipInst(items, "amulet_pr_red_easy", "i2") === "acc1" && (items as { id: string; slot: string | null }[]).find((i) => i.id === "i1")!.slot === null, "ไม่ระบุช่อง = สลับลงช่องที่มีชนิดเดียวกัน");
  ok(equipInst(items, "amulet_pr_blue_hell", "i3") === "acc2", "ต่างชนิด = ใส่อีกช่องได้");
}
// ---------- 5e) เลือกท่าตามระยะ (ผู้ใช้สั่ง 2026-11-14 ไม่ยืนฟาดลม · ไกล = กระโดดเข้าหาแล้วฟาด) ----------
{
  const s = mkSim("normal"), f = s.room.bossFightOf(s.boss);
  s.room.dungeon.dmg.set("u-a", { name: "a", cls: null, dmg: 999 });   // a = เป้าหลัก
  s.a.x = 38; s.a.y = 22; s.b.x = 36; s.b.y = 9;   // ทั้งคู่อยู่ไกลบอส (24,15)
  const air: string[] = [], seq: string[] = [];
  run(s, 90_000, 0, () => {
    for (const m of s.msgs.splice(0)) {
      if (m.t !== "boss_skill_start") continue;
      seq.push(m.skill);
      if (["pr_strike", "pr_water", "pr_blow"].includes(m.skill)) {
        const sh = m.plan.shapes[0].shape, d = Math.hypot(s.a.x * 32 + 16 - sh.x, (s.a.y * 32 + 16 - sh.y) / 0.62);
        if (d > sh.r) air.push(`${m.skill}@${Math.round(d)}>${sh.r}`);
      }
    }
  });
  ok(seq.length >= 6, "ร่ายท่าต่อเนื่อง", seq.length);
  ok(air.length === 0, "ท่ากรวยหน้าใช้เฉพาะตอนเป้าหลักอยู่ในระยะ (ไม่ฟาดลม)", air.slice(0, 5));
  ok(seq.includes("pr_jump"), "เป้าอยู่ไกล = กระโดดทุบเข้าหา", seq.slice(0, 12));
  const ji = seq.indexOf("pr_jump");
  ok(ji >= 0 && seq[ji + 1] === "pr_strike", "กระโดดลงแล้วฟาดไม้เท้าต่อทันที", seq.slice(ji, ji + 3));
}
{
  const s = mkSim("normal");
  s.room.dungeon.dmg.set("u-a", { name: "a", cls: null, dmg: 999 });
  s.a.x = 25; s.a.y = 16; s.b.x = 23; s.b.y = 16;   // ประชิดบอส
  const c = run(s, 40_000, 0);
  ok(c.filter((x) => x === "pr_strike").length >= 3 && !c.includes("pr_jump"), "เป้าประชิด = ฟาดไม้เท้าบ่อย ไม่กระโดด", c);
}
{
  const s = mkSim("normal"), f = s.room.bossFightOf(s.boss);
  run(s, 3000, 0);
  s.room.dungeon.dmg.set("u-a", { name: "a", cls: null, dmg: 999 });
  s.a.x = 40; s.a.y = 22; s.b.x = 40; s.b.y = 23;
  f.cast = null; f.stunUntil = 0; for (const id of Object.keys(f.cds)) f.cds[id] = NOW + 999_999; for (const id of ["pr_strike", "pr_takrut", "pr_throw", "pr_water", "pr_plant", "pr_jump"]) f.cds[id] = NOW + 999_999;   // ทุกท่าติดคูลดาวน์
  const x0 = s.boss.x;
  f.nextCastAt = NOW; f.startCast(s.boss, f.host.targets(), NOW);
  ok(s.boss.x > x0 && !f.cast, "ไม่มีท่าที่ใช้ได้ = เดินเข้าหาเป้า (ไม่ยืนนิ่ง)", { x0, x: s.boss.x });
}
// ---------- 6) เงียบ: ใช้สกิลไม่ได้ · ลดฮีล ----------
{
  const s = mkSim("normal");
  s.room.applyFx(s.a, { kind: "silence", src: "puroi:silence", durationMs: 1500 }, NOW);
  ok(s.room.silenced(s.a, NOW) === true && s.room.silenced(s.b, NOW) === false, "ติดเงียบ = ใช้สกิลไม่ได้ (เฉพาะคนที่โดน)");
  ok(s.room.silenced(s.a, NOW + 1600) === false, "เงียบหมดเวลา 1.5 วิ");
  s.room.yv = () => 0;
  s.room.applyFx(s.b, { kind: "heal_cut", src: "puroi:healcut", durationMs: 1200, power: 50 }, NOW);
  ok(Math.abs(s.room.healInMul(s.b) - 0.5) < 1e-9 && s.room.healInMul(s.a) === 1, "วงยันต์: ฮีลที่ได้รับ -50%", s.room.healInMul(s.b));
}

Date.now = realNow;
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
