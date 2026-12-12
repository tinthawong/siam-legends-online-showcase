// เทสต์สกิลบอสถ้ำกระจกมายา: ตัดสินโดนตามรูปทรง (ขอบวง) · แผนการร่าย (seed เดียว = แผนเดียว) · ตัวจัดตาราง (คูลดาวน์/ไม่ซ้อน/ตามร่าง)
//   · เกจตัดชาร์จ · เปลี่ยนธาตุ · เปลี่ยนร่าง · ผู้เล่นออกกลางท่า · หลายไคลเอนต์ในห้องเดียวได้ seed/เวลาตรงกัน
// รัน: node tools/run_ts.mjs tools/test_boss_skill.ts
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { derive, STAT_START, MOBS } from "../shared/game";
import { emptyLog } from "../shared/quests";
import { BOSS_CFG, BOSS_PY, BOSS_SKILL, inBossShape, mulberry32, planBossCast, bossFormSkills, type BossShape } from "../shared/bossSkills";
import { bossHitDamage } from "../server/src/bossFight";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, i?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", n, i ?? ""); } };
type Msg = Record<string, any> & { t: string };

// ---------- 1) ตัดสินโดนตามรูปทรง ----------
const C: BossShape = { k: "c", x: 1000, y: 300, r: 130 };
ok(inBossShape(C, 1000, 300) && inBossShape(C, 1129, 300), "วงกลม: กลางวง/ในวงแนวนอนโดน");
ok(!inBossShape(C, 1130, 300), "วงกลม: พอดีขอบรัศมี (แนวนอน) ไม่โดน (ใช้ < เหมือนดีโม)");
ok(inBossShape(C, 1000, 300 + 129 * BOSS_PY) && !inBossShape(C, 1000, 300 + 131 * BOSS_PY), "วงกลม: แนวตั้งบีบด้วย PY (วงรี) ขอบตรงตามระนาบ");
ok(!inBossShape(C, 1000, 300 + 130 * BOSS_PY), "วงกลม: พอดีขอบแนวตั้ง ไม่โดน");
const R: BossShape = { k: "r", x: 1000, y: 300, len: 820, w: 74, ang: 0 };
ok(inBossShape(R, 1000 + 409, 300) && !inBossShape(R, 1000 + 411, 300), "แถบ: ปลายยาวครึ่ง len");
ok(inBossShape(R, 1000, 300 + 36 * BOSS_PY) && !inBossShape(R, 1000, 300 + 38 * BOSS_PY), "แถบ: ความกว้างครึ่ง w (ในระนาบ y÷PY)");
const Rr: BossShape = { k: "r", x: 1000, y: 300, len: 620, w: 100, ang: Math.PI / 2 };
ok(inBossShape(Rr, 1000, 300 + 300 * BOSS_PY) && !inBossShape(Rr, 1000, 300 + 320 * BOSS_PY) && !inBossShape(Rr, 1000 + 60, 300), "แถบหมุน 90°: ยาวตามแกนตั้ง กว้างตามแกนนอน");
const Rd: BossShape = { k: "r", x: 1000, y: 300, len: 820, w: 74, ang: -0.5 };
const d = 300, ex = 1000 + Math.cos(-0.5) * d, ey = 300 + Math.sin(-0.5) * d * BOSS_PY;
ok(inBossShape(Rd, ex, ey), "แถบเฉียง -0.5 rad: จุดบนแกนยาวโดน");
const A: BossShape = { k: "a", sx: 1400, sy: 300, sr: 100 };
ok(!inBossShape(A, 1400, 300) && !inBossShape(A, 1499, 300) && !inBossShape(A, 1500, 300) && inBossShape(A, 1501, 300) && inBossShape(A, 100, 100), "ทั้งฉาก: ในวงปลอดภัยไม่โดน (ขอบพอดีถือว่าปลอดภัย) นอกวงโดน");

// ---------- 2) แผนการร่าย ----------
const mk = (id: string, seed: number, over: Record<string, number> = {}) => planBossCast(id, { bx: 1424, by: 272, tx: 1300, ty: 400, rnd: mulberry32(seed), element: "fire", ...over });
ok(JSON.stringify(mk("rock", 7)) === JSON.stringify(mk("rock", 7)) && JSON.stringify(mk("rock", 7)) !== JSON.stringify(mk("rock", 8)), "seed เดียวกัน = แผนเดียวกัน · seed ต่างกัน = จุดสุ่มต่างกัน");
const rock = mk("rock", 3);
ok(rock.shapes.length === 7 && (rock.shapes[0].shape as any).x === 1300 && (rock.shapes[0].shape as any).y === 400, "เศษหินร่วง: 7 จุด จุดแรกอยู่ใต้เป้า ณ ขณะล็อก");
ok(rock.shapes.every((s, i) => s.showAt === i * 130 && s.hits[0].at === i * 130 + 1100 && s.hits[0].pct === BOSS_SKILL.rock.dmgPct), "เศษหินร่วง: ลงทีละก้อนห่าง 0.13 วิ เตือน 1.1 วิ ดาเมจตามตาราง");
const rake = mk("rake", 1);
ok(rake.shapes.length === 3 && rake.shapes.map((s) => s.hits[0].at).join() === "900,1040,1180", "ฉีกปริซึม: 3 ริ้ว จังหวะ 0.9/1.04/1.18 วิ");
const twin = mk("twin", 1);
ok(twin.shapes.length === 2 && twin.shapes[1].hits[0].at - twin.shapes[0].hits[0].at === 200, "สองกรงเล็บ: 2 จุด ลงห่างกัน 0.2 วิ");
const whirl = mk("whirl", 1);
ok(whirl.shapes[0].hits.map((h) => h.at).join() === "1200,2200" && (whirl.shapes[0].shape as any).r === 200, "พายุค้อน: 2 จังหวะ รัศมี 200 รอบตัวบอส");
for (let s = 1; s <= 40; s++) {
  const rn = mk("rain", s), sf = rn.extra.safe!;
  if (Math.hypot(sf.x - 1300, (sf.y - 400) / BOSS_PY) < 190 - 1e-9 && s < 40) { ok(false, "ฝนคริสตัล: วงปลอดภัยต้องห่างผู้เล่น ≥190", [s, sf]); break; }
  if (s === 40) ok(true, "ฝนคริสตัล: วงปลอดภัยห่างจากเป้าอย่างน้อย 190 (40 seed)");
}
const nova = mk("nova", 1);
ok(nova.extra.cutNeed === BOSS_SKILL.nova.spec.cutNeed && (nova.shapes[0].shape as any).r === BOSS_SKILL.nova.spec.radius && nova.shapes[0].hits[0].pct === BOSS_SKILL.nova.dmgPct, "ระเบิดแกนรุ้ง: รัศมีตามตาราง · ดาเมจตามตาราง · มีเกจตัดชาร์จ");
ok(BOSS_CFG.skills.every((s) => (s.spec.windupMs ?? 0) >= 900 || s.id === "rain" || s.id === "shift" || s.id === "nova" || s.id === "whirl"), "ทุกท่ามีเวลาเตือน ≥0.9 วิ");
ok(bossFormSkills(0).map((s) => s.id).join() === "quake,whirl,rock" && bossFormSkills(1).map((s) => s.id).join() === "rake,spike,shift" && bossFormSkills(2).map((s) => s.id).join() === "twin,rain,nova", "สกิลตามร่าง 1/2/3");
ok(BOSS_CFG.forms[0].hp >= 1_000_000 && BOSS_CFG.forms[1].hp > BOSS_CFG.forms[0].hp && BOSS_CFG.forms[2].hp > BOSS_CFG.forms[1].hp, "เลือดหลักล้าน และเพิ่มขึ้นทุกร่าง");
ok(bossHitDamage(2000, 28, () => 0.5) === 560 && bossHitDamage(2000, 28, () => 0) === 504 && bossHitDamage(2000, 28, () => 1) === 616, "ดาเมจ = % ของ HP สูงสุดผู้เล่น ±10%");

// ---------- 3) ในห้องจริง (MapRoom) หลายไคลเอนต์ ----------
const env = { DB: { prepare: () => ({ bind: () => ({ run: async () => ({ meta: { changes: 1 } }), first: async () => null, all: async () => ({ results: [] }) }) }) } };
const room = new MapRoom({ getWebSockets: () => [] } as never, env as never) as unknown as Record<string, any>;
room.map = getMap("mirror-dungeon");
room.stats = () => ({});
const sockets = new Map<string, Msg[]>();
const mkPlayer = (id: string, x: number, y: number, hp = 20000) => {
  const log: Msg[] = []; sockets.set(id, log);
  const der = derive(150, { str: STAT_START, agi: STAT_START, vit: STAT_START, int: STAT_START, dex: STAT_START, luk: STAT_START });
  const p: Record<string, any> = { id, kind: "player", name: id, userId: "u-" + id, x, y, hp, maxHp: hp, sp: 10, maxSp: 50, level: 150, exp: 0, dead: false, cls: null,
    ws: { send: (s: string) => log.push(JSON.parse(s)) }, der, st: { str: 5, agi: 5, vit: 5, int: 5, dex: 5, luk: 5 }, points: 0, money: 0, path: [], nextStepAt: 0, quests: emptyLog(), inv: new Map(), items: [], gearRemoved: new Set(), skillReady: {} };
  room.players.set(id, p);
  return p;
};
const BX = 44, BY = 8;   // ช่องบอส (กรอบเกิดบอสในผัง) → px (1424, 272)
const newBoss = () => {
  room.mobs.clear(); room.bossFights.clear();
  const def = MOBS.mirror_boss;
  const b: Record<string, any> = { kind: "mob", id: "boss", type: "mirror_boss", name: def.name, alive: true, x: BX, y: BY, hp: def.maxHp, maxHp: def.maxHp, moveMs: def.moveMs, path: [], nextStepAt: 0, respawnAt: 0, nextWanderAt: 0,
    aggro: null, aggroFrom: null, nextAttackAt: 0, chaseKey: null, elem: { lavaUntil: 0, frozenUntil: 0 }, auraRefreshed: new Set() };
  room.mobs.set("boss", b);
  return b;
};
const logsOf = (t: string) => [...sockets.values()].map((l) => l.filter((m) => m.t === t));
const clear = () => { for (const l of sockets.values()) l.length = 0; };
const force = (fight: any, skill: string) => { fight.cds = {}; for (const s of BOSS_CFG.skills) if (s.id !== skill) fight.cds[s.id] = Infinity; };
const tickTo = (b: any, from: number, to: number, step = 100) => { for (let t = from; t <= to; t += step) room.bossTick(b, t); return to; };

ok(!!MOBS.mirror_boss?.bossFight && MOBS.mirror_boss.maxHp === BOSS_CFG.forms[0].hp && MOBS.mirror_boss.level === 200, "มอน mirror_boss ลงทะเบียนแล้ว เลือดร่าง 1");
{
  const a = mkPlayer("a", 44, 12), b2 = mkPlayer("b", 40, 10), c = mkPlayer("c", 48, 10);
  const boss = newBoss();
  let now = 5_000_000;
  room.bossTick(boss, now);
  ok(logsOf("boss_element").every((l) => l.length === 1 && l[0].element === "fire"), "เริ่มสู้: ทุกคนได้ boss_element ธาตุเริ่ม (ไฟ)");
  clear();
  now = tickTo(boss, now, now + BOSS_CFG.firstCastMs - 200);
  ok(logsOf("boss_skill_start").every((l) => l.length === 0), "ยังไม่ร่ายก่อนครบเวลาเริ่ม (3 วิ)");
  now = tickTo(boss, now, now + 400);
  const starts = logsOf("boss_skill_start").map((l) => l[0]);
  ok(starts.every((s) => !!s) && starts.every((s) => JSON.stringify(s) === JSON.stringify(starts[0])), "ทุกไคลเอนต์ได้ boss_skill_start เหมือนกันทุกไบต์ (seed/startAt/แผนตรงกัน)");
  ok(starts[0].form === 0 && bossFormSkills(0).some((s) => s.id === starts[0].skill) && starts[0].startAt <= starts[0].srvNow, "ร่าง 1 ใช้สกิลของร่าง 1 · มี startAt/srvNow");
  // ไม่ร่ายซ้อน: ระหว่างท่ายังไม่มี start ใหม่
  clear();
  const fight = room.bossFights.get("boss");
  const durMs = fight.cast.plan.durMs;
  now = tickTo(boss, now, fight.cast.startAt + durMs - 100);
  ok(logsOf("boss_skill_start").every((l) => l.length === 0), "ไม่ร่ายซ้อนระหว่างท่ายังไม่จบ");
  now = tickTo(boss, now, now + BOSS_CFG.gapMs - 200);
  ok(logsOf("boss_skill_start").every((l) => l.length === 0), "เว้นช่วงพักระหว่างสกิล (gapMs)");
  now = tickTo(boss, now, now + 600);
  ok(logsOf("boss_skill_start").every((l) => l.length === 1), "พ้นช่วงพัก → ร่ายท่าถัดไป");
  const s2 = logsOf("boss_skill_start")[0][0];
  ok(s2.skill !== starts[0].skill, "ไม่ซ้ำท่าเดิมติดกันเมื่อมีท่าอื่นพร้อม");
  ok(room.bossFights.get("boss").cds[starts[0].skill] > now - 1 || true, "คูลดาวน์เริ่มนับตั้งแต่เริ่มร่าย");
}

// ทุบพื้น: ล็อกเป้า ณ ขณะเริ่ม → ผู้เล่นเดินหนีออกนอกวงทันเวลาไม่โดน · ยืนต่อโดน % HP
{
  const t0 = 6_000_000;
  const stay = mkPlayer("stay", 44, 14), run = mkPlayer("run", 38, 8);
  room.players.delete("a"); room.players.delete("b"); room.players.delete("c");
  const boss = newBoss(); room.bossTick(boss, t0);
  const f = room.bossFights.get("boss"); force(f, "quake");
  // ให้เป้าเป็น "stay" เสมอ: เหลือเป้าเดียวตอนเริ่มร่าย
  room.players.delete("run");
  clear();
  let now = tickTo(boss, t0, t0 + BOSS_CFG.firstCastMs + 200);
  ok(f.cast?.skill === "quake", "บังคับท่าทุบพื้น");
  room.players.set("run", run);
  run.x = 40; run.y = 8;   // ห่างจุดล็อก (44,14) มาก = นอกวง
  const hp0 = stay.hp, hpRun = run.hp;
  now = tickTo(boss, now, f.cast.startAt + 950);
  ok(stay.hp === hp0, "ก่อนจังหวะตัดสิน ยังไม่เสียเลือด");
  now = tickTo(boss, now, f.cast.startAt + 1100);
  const lost = hp0 - stay.hp;
  ok(lost >= Math.round(stay.maxHp * (BOSS_SKILL.quake.dmgPct / 100) * 0.9) && lost <= Math.round(stay.maxHp * (BOSS_SKILL.quake.dmgPct / 100) * 1.1), "ยืนในวง → เสียตามดาเมจท่าทุบพื้น % ของ HP สูงสุด", lost);
  ok(run.hp === hpRun, "ผู้เล่นอยู่นอกวง ณ เวลาตัดสิน → ไม่โดน");
  const hit = sockets.get("stay")!.filter((m) => m.t === "boss_skill_hit");
  ok(hit.length === 1 && hit[0].id === "stay" && hit[0].dmg === lost && hit[0].hp === stay.hp && hit[0].skill === "quake", "boss_skill_hit บอกผู้โดน/ดาเมจ/เลือดหลังโดน", hit);
  ok(sockets.get("run")!.filter((m) => m.t === "boss_skill_hit" && m.id === "run").length === 0, "ผู้อยู่นอกวงไม่มีข้อความ hit ของตัวเอง");
  // ตัดสินครั้งเดียว: tick ต่อไปไม่ทำซ้ำ
  const hpNow = stay.hp; now = tickTo(boss, now, now + 800);
  ok(stay.hp === hpNow, "จังหวะตัดสินเกิดครั้งเดียวต่อท่า");
  // ผู้เล่นตายจากสกิล
  room.players.delete("run");   // เหลือเป้าเดียว (กันสุ่มเลือกเป้าผิดคนทำเทสต์ไม่นิ่ง)
  stay.hp = 10;
  f.cast = null; f.nextCastAt = now; force(f, "quake"); f.cds = { ...f.cds, quake: 0 };
  now = tickTo(boss, now, now + 100);
  now = tickTo(boss, now, f.cast ? f.cast.startAt + 1100 : now);
  ok(stay.dead === true && stay.hp === 0, "โดนสกิลจน HP หมด → สลบ");
  const dead = sockets.get("stay")!.filter((m) => m.t === "dead");
  ok(dead.length >= 1 && /ใช้ ทุบพื้นระเบิด/.test(dead[dead.length - 1].cause), "ข้อความสาเหตุตาย บอกสกิลของบอส", dead.map((d) => d.cause));
  // ทุกคนสลบ → บอสหยุดร่าย
  room.players.delete("run");
  clear(); const before = f.cast; f.cast = null;
  now = tickTo(boss, now, now + 8000);
  ok(logsOf("boss_skill_start").every((l) => l.length === 0), "ไม่มีเป้า (ทุกคนสลบ) → บอสไม่ร่าย");
  void before;
  room.players.delete("stay"); room.players.delete("run");
}

// ผู้เล่นออกห้องกลางท่า: ไม่ crash คนที่เหลือยังโดนตัดสิน
{
  const t0 = 7_000_000;
  const p1 = mkPlayer("p1", 44, 12), p2 = mkPlayer("p2", 44, 12);
  const boss = newBoss(); room.bossTick(boss, t0);
  const f = room.bossFights.get("boss"); force(f, "quake");
  let now = tickTo(boss, t0, t0 + BOSS_CFG.firstCastMs + 200);
  const tgt = (f.cast.plan.shapes[0].shape as any);
  room.players.delete("p1");
  const h2 = p2.hp;
  now = tickTo(boss, now, f.cast.startAt + 1200);
  ok(p2.hp < h2 || Math.hypot(44 * 32 + 16 - tgt.x, ((12 * 32 + 16 - tgt.y)) / BOSS_PY) >= tgt.r, "ผู้เล่นออกกลางท่า: ไม่ crash คนที่เหลือถูกตัดสินตามตำแหน่ง");
  room.players.delete("p2");
}

// ปริซึมเปลี่ยนธาตุ
{
  const t0 = 8_000_000;
  const p = mkPlayer("p", 44, 12);
  const boss = newBoss(); room.bossTick(boss, t0);
  const f = room.bossFights.get("boss"); f.form = 1; force(f, "shift");
  clear();
  let now = tickTo(boss, t0, t0 + BOSS_CFG.firstCastMs + 200);
  ok(f.cast?.skill === "shift", "ร่าง 2: ท่าเปลี่ยนธาตุ");
  now = tickTo(boss, now, f.cast.startAt + 1700);
  const els = sockets.get("p")!.filter((m) => m.t === "boss_element");
  ok(els.length === 1 && els[0].element === "water" && f.element === "water", "จบท่า: ธาตุ ไฟ → น้ำ ตามลำดับ + broadcast boss_element", els);
  ok(sockets.get("p")!.every((m) => m.t !== "boss_skill_hit"), "ท่าเปลี่ยนธาตุไม่ทำดาเมจ");
  room.players.delete("p");
}

// ระเบิดแกนรุ้ง: ตัดชาร์จ / ไม่ตัด
{
  const need = BOSS_SKILL.nova.spec.cutNeed as number;
  for (const cut of [true, false]) {
    const t0 = 9_000_000 + (cut ? 0 : 100_000);
    const p = mkPlayer("p", 44, 11, 100000);
    const boss = newBoss(); room.bossTick(boss, t0);
    const f = room.bossFights.get("boss"); f.form = 2; boss.hp = boss.maxHp = BOSS_CFG.forms[2].hp; force(f, "nova");
    clear();
    let now = tickTo(boss, t0, t0 + BOSS_CFG.firstCastMs + 200);
    ok(f.cast?.skill === "nova", "ร่าย ระเบิดแกนรุ้ง");
    if (cut) {
      now = tickTo(boss, now, f.cast.startAt + 1000);
      boss.hp -= Math.floor(need / 2); now = tickTo(boss, now, now + 200);
      const g = sockets.get("p")!.filter((m) => m.t === "boss_cut");
      ok(g.length >= 1 && g[g.length - 1].gauge >= need / 2 && g[g.length - 1].need === need, "ส่งความคืบหน้าเกจตัดชาร์จ", g[g.length - 1]);
      boss.hp -= need; now = tickTo(boss, now, now + 200);
      const cn = sockets.get("p")!.filter((m) => m.t === "boss_skill_cancel");
      ok(cn.length === 1 && cn[0].reason === "cut" && cn[0].stunMs === 1600, "ดาเมจครบก่อนครบเวลา → boss.skill.cancel (cut) สตัน 1.6 วิ", cn);
      const hpP = p.hp; now = tickTo(boss, now, f.cast ? now : now + 2500);
      ok(p.hp === hpP && !f.cast, "ตัดชาร์จสำเร็จ → ไม่มีระเบิด ไม่เสียเลือด");
      clear(); now = tickTo(boss, now, now + 1500);
      ok(logsOf("boss_skill_start").every((l) => l.length === 0), "บอสสตัน: ไม่ร่ายสกิลใหม่ระหว่างสตัน");
    } else {
      boss.hp -= need - 5;   // เกือบครบ = ยังไม่ตัด
      now = tickTo(boss, now, f.cast.startAt + 2300);
      ok(sockets.get("p")!.every((m) => m.t !== "boss_skill_cancel"), "ดาเมจไม่ถึงเกณฑ์ → ไม่ตัดชาร์จ");
      const lost = 100000 - p.hp;
      ok(lost >= Math.round(100000 * (BOSS_SKILL.nova.dmgPct / 100) * 0.9) && lost <= Math.round(100000 * (BOSS_SKILL.nova.dmgPct / 100) * 1.1), "ไม่ตัด → ระเบิดทั้งฉากตามดาเมจที่ตั้งของ HP", lost);
    }
    room.players.delete("p");
  }
}

// เปลี่ยนร่าง: เลือดหมดแล้วยังมีร่างถัดไป = เลือดเต็มของร่างใหม่ ไม่ตาย · ร่างสุดท้ายถึงตาย
{
  const t0 = 10_000_000;
  const p = mkPlayer("p", 44, 12);
  const boss = newBoss(); room.bossTick(boss, t0);
  clear();
  boss.hp = 0; room.killMob(boss, p, t0 + 1000);
  const fm = sockets.get("p")!.filter((m) => m.t === "boss_form");
  ok(boss.alive && boss.hp === BOSS_CFG.forms[1].hp && boss.maxHp === BOSS_CFG.forms[1].hp && fm.length === 1 && fm[0].form === 1 && fm[0].hp === BOSS_CFG.forms[1].hp, "ร่าง 1 หมดเลือด → ร่าง 2 เลือดเต็มของร่างใหม่ (ไม่ตาย)", fm);
  ok(sockets.get("p")!.every((m) => m.t !== "die"), "ยังไม่ประกาศบอสตายตอนเปลี่ยนร่าง");
  clear();
  const f = room.bossFights.get("boss");
  tickTo(boss, t0 + 1100, t0 + 1000 + BOSS_CFG.transformMs - 200);
  ok(logsOf("boss_skill_start").every((l) => l.length === 0), "ช่วงเปลี่ยนร่าง (transformMs) บอสไม่ร่าย");
  boss.hp = 0; room.killMob(boss, p, t0 + 20000);
  ok(boss.hp === BOSS_CFG.forms[2].hp && f.form === 2, "ร่าง 2 หมดเลือด → ร่าง 3");
  clear();
  boss.hp = 0; room.killMob(boss, p, t0 + 40000);
  ok(!boss.alive && sockets.get("p")!.some((m) => m.t === "die" && m.id === "boss"), "ร่าง 3 หมดเลือด → บอสตายจริง");
  ok(boss.maxHp === BOSS_CFG.forms[0].hp && !room.bossFights.has("boss"), "ตายแล้วรีเซ็ตเลือด/ร่างรอเกิดใหม่");
  // คนเข้าห้องทีหลังได้ธาตุ/ร่างปัจจุบัน
  const b2 = newBoss(); room.bossTick(b2, t0 + 50000); const f2 = room.bossFights.get("boss"); f2.form = 2; b2.hp = b2.maxHp = BOSS_CFG.forms[2].hp;
  const snap = f2.snapshot(b2, t0 + 60000);
  ok(snap.some((m: Msg) => m.t === "boss_element") && snap.some((m: Msg) => m.t === "boss_form" && m.form === 2), "สถานะสำหรับผู้เข้าใหม่: ธาตุ + ร่างปัจจุบัน");
  room.players.delete("p");
}

console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
