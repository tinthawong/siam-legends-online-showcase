// เทสต์หมอผี "ดาเมจตรงเฟรม" (ผู้ใช้สั่ง 2026-10-28): เวลาที่ server ลงดาเมจ/เรียกผี = เวลาที่โมดูลเอฟเฟกต์ฝั่ง client โดนเป้าจริง
// รัน: sed "s#tools/test_world_boss.ts#tools/test_shaman.ts#" tools/run_test_world_boss.mjs > _r.mjs; node _r.mjs
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { applyClassTraits, magicCritOf, classMoveMs, derive, newStats, MOBS } from "../shared/game";
import { PLAYER_MOVE_MS } from "../shared/constants";
import { TILE } from "../shared/constants";
import { gearOf } from "../shared/equipment";
import { equipOf, type ItemInst } from "../server/src/gearStore";
import { newElemState } from "../server/src/elementEngine";
import { LEARNABLE, type LearnableSkill } from "../shared/skillData";
import { SKILL_HIT_PLAN } from "../shared/effectConfig";
import { effectiveLoadout, loadKindOf } from "../shared/skillLoadout";
import { SUPPORTED_SKILLS, supportedSkill, passiveModsOf } from "../shared/skillEffects";
import { SHAMAN_CAST_MS } from "../shared/shamanCast";
import { ShamanVfx } from "../shared/shamanVfx.js";
import { SHAMAN_DARK_FX } from "../shared/pathFxConfig";
import { SHAMAN_FX_ASSET_KEYS, SHAMAN_FX_SEED, SHAMAN_FX_REACH, SHAMAN_FX_TARGET_Y, SHAMAN_SKILL_FX, shamanHits, shamanSummonMs } from "../shared/shamanFx";
import { HIDDEN_CLASS_IDS, PICKABLE_CLASS_IDS, isClassId, isPickableClass } from "../shared/classConfig";
import { equipDeniedFor } from "../shared/equipment";
import { planChoose } from "../shared/classRules";
import CLASS_DATA from "../shared/data/classes.json";
import { NPCS } from "../shared/quests";
import { SHAMAN_SKILL_SOUND } from "../client/src/audio/router";
let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) { pass++; console.log(`  ✓ ${n}`); } else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };

// ---------- 1) ข้อมูล: สกิลหมอผีครบ · สกิลโจมตีทุกตัวมีแผนดาเมจตามเฟรม ----------
const SHAMAN = LEARNABLE.filter((d) => d.class === "shaman");
ok(SHAMAN.length === 20 && SHAMAN.every((d) => d.implemented), "สกิลหมอผี 20 ตัว (ขั้น 1 · 2 · 3 + พาสซีฟขั้น 3) ใช้งานได้ทุกตัว", SHAMAN.length);
for (const d of SHAMAN.filter((x) => x.kind === "active" && !x.summon && !SHAMAN_DARK_FX[x.id])) {
  const plan = SKILL_HIT_PLAN[d.id];
  ok(plan?.mode === "shaman" && plan.fx === SHAMAN_SKILL_FX[d.id], `${d.id}: ดาเมจตามเฟรมโมดูล (fx ${SHAMAN_SKILL_FX[d.id]})`, plan);
}
for (const d of SHAMAN.filter((x) => x.summon && x.summon !== "yaksha")) ok(!!SHAMAN_SKILL_FX[d.id] && shamanSummonMs(SHAMAN_SKILL_FX[d.id]).length > 0, `${d.id}: มีเวลาผีเกิดจากโมดูล`);

const LOADED: Record<string, unknown> = Object.fromEntries(SHAMAN_FX_ASSET_KEYS.map((k) => [k, {}]));   // client โหลดภาพประกอบเสร็จแล้ว (vfx/shamanSkill.ts โหลดพร้อมแผ่นท่า)
// ---------- 2) เทียบกับฝั่ง client: เล่นโมดูลแบบที่ skillVfx.ts เล่น (dt ตามเฟรมจริง · ตัด 0.05) ที่หลาย fps ----------
type Ev = { index: number; ms: number };
function client(fx: string, ahead: number[], fps: number, jitter = 0, assets: Record<string, unknown> = LOADED): { hits: Ev[]; summons: Ev[] } {
  const hits: Ev[] = [], summons: Ev[] = [];
  let clock = 0;   // เวลาจริงนับจากเริ่ม (ms) — client รู้ว่าโดนตอนเฟรมที่ update ข้ามเวลานั้น
  const v = new ShamanVfx(fx, SHAMAN_FX_SEED, {   // seed เดียวกับที่ client ใช้ (vfx/shamanSkill.ts)
    targets: ahead.map((x) => ({ x: Math.round(x), y: SHAMAN_FX_TARGET_Y })), primaryFirst: true, showSummon: false, loop: false, noHitStop: true, assets, reach: SHAMAN_FX_REACH, tilePx: 32,
    onHit: (e: { index: number }) => hits.push({ index: Math.max(0, e.index), ms: clock }),
    onSummon: (e: { index: number }) => summons.push({ index: e.index, ms: clock }),
  });
  v.start();
  for (let k = 0; v.running && k < 5000; k++) {
    const dtMs = 1000 / fps * (1 + (jitter ? Math.sin(k * 1.7) * jitter : 0));
    clock += dtMs; v.update(Math.min(0.05, dtMs / 1000));
  }
  return { hits, summons };
}
const CASES: [string, number[]][] = [["phong", [64]], ["phong", [160]], ["phrai", [64]], ["phrai", [64, 96, 32, 128, 0]], ["vengeful", [96, 64]], ["vengeful", [128, 32, 64, 160, 0, 96]], ["pop", [64]], ["pop", [96, 32, 160, 64, 0, 128]]];
for (const [fx, ahead] of CASES) {
  const srv = shamanHits(fx, ahead);
  ok(srv.length > 0 && srv.every((h) => h.index >= 0 && h.index < ahead.length && h.ms >= 0 && h.ms < (ShamanVfx.DURATION[fx] ?? 9) * 1000), `${fx} ${ahead.length} เป้า: server ได้ ${srv.length} จังหวะ (${srv.map((h) => h.ms).join("/")})`, srv);
  for (const fps of [30, 60, 144]) for (const jit of [0, 0.4]) {
    const c = client(fx, ahead, fps, jit).hits, frame = 1000 / fps * (1 + jit);
    const same = c.length === srv.length && c.every((h, i) => h.index === srv[i].index);
    const worst = same ? Math.max(...c.map((h, i) => Math.abs(h.ms - srv[i].ms))) : Infinity;
    ok(same && worst <= frame + 17, `${fx} ${ahead.length} เป้า @${fps}fps${jit ? " กระตุก" : ""}: เป้าเดียวกันทุกจังหวะ · ห่างกันไม่เกิน 1 เฟรม (${same ? Math.round(worst) : "-"} ms)`, { c, srv });
  }
}
for (const fx of ["kuman", "horde"]) {
  const srv = shamanSummonMs(fx);
  for (const fps of [30, 60, 144]) {
    const c = client(fx, [], fps).summons.sort((a, b) => a.index - b.index);
    const worst = c.length === srv.length ? Math.max(...c.map((h, i) => Math.abs(h.ms - srv[i]))) : Infinity;
    ok(worst <= 1000 / fps + 17, `${fx} @${fps}fps: ผีเกิดตรงเวลาเอฟเฟกต์ (${srv.join("/")} ms · ห่างสุด ${Math.round(worst)} ms)`, { c, srv });
  }
}
for (const [fx, ahead] of CASES) {   // ภาพยังโหลดไม่เสร็จ (ร่ายทันทีหลังเข้าเกม): รายงานความต่าง (ภาพเท่านั้น ดาเมจตาม server)
  const a = client(fx, ahead, 60, 0, {}).hits, b2 = shamanHits(fx, ahead);
  const worst = a.length === b2.length ? Math.max(...a.map((h, i) => Math.abs(h.ms - b2[i].ms))) : Infinity;
  ok(worst <= 34, `${fx} ${ahead.length} เป้า: ภาพยังไม่โหลดก็คลาดไม่เกิน 2 เฟรม (${worst === Infinity ? "จำนวนจังหวะต่าง" : Math.round(worst) + " ms"})`, { a, b2 });
}
ok(shamanSummonMs("kuman").length === 1 && shamanSummonMs("horde").length === 3, "กุมารทอง 1 ตน · ฝูงผีพราย 3 ตน");

// ---------- 3) MapRoom: ร่ายจริง → windups ตรงเวลาโมดูล · ดาเมจไม่ลงก่อนเวลา ----------
const map = getMap("ban-pak-ao");
let BX = 0, BY = 0;
outer: for (let y = 4; y < map.H - 4; y++) for (let x = 4; x < map.W - 8; x++) {
  let all = true;
  for (let dy = -2; dy <= 2 && all; dy++) for (let dx = -1; dx <= 5; dx++) if (!map.isWalkable(x + dx, y + dy)) { all = false; break; }
  if (all) { BX = x; BY = y; break outer; }
}
function mk() {
  const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: {}, CHAT_HUB: { idFromName: () => "w", get: () => new Proxy({}, { get: () => () => Promise.resolve() }) } } as never) as unknown as Record<string, any>;
  room.map = map; room.mobs.clear();
  const log: Record<string, any>[] = [];
  const ws = { send: (s: string) => log.push(JSON.parse(s)), deserializeAttachment: () => ({ id: "p1" }), close: () => {} };
  const items: ItemInst[] = [];
  const st = { ...newStats(), int: 80 }, gear = gearOf(equipOf(items), {}), der = derive(120, st, gear);
  const p: Record<string, any> = {
    id: "p1", kind: "player", name: "Tester", userId: "u1", x: BX, y: BY, hp: der.maxHp, maxHp: der.maxHp, sp: 99999, maxSp: 99999, level: 120, dead: false,
    ws, der, st, points: 0, gear, money: 0, quests: { active: {}, done: [] }, inv: new Map(), equip: equipOf(items), items, gearV: 1, gearRemoved: new Set(),
    exp: 0, path: [], target: null, auto: false, skillReady: {}, skill: null, mapId: "ban-pak-ao", cls: "shaman", party: null, dashEndAt: 0, moveMs: 300, nextStepAt: 0, nextAttackAt: 0, fx: [],
  };
  room.players.set("p1", p);
  room.learnedLevel = (_p: unknown, d: LearnableSkill) => (d.class === "shaman" ? 1 : 0);
  return { room, p, log };
}
function mob(room: Record<string, any>, id: string, x: number, y: number) {
  const def = MOBS.mud_crab;
  const m: Record<string, any> = { kind: "mob", id, type: "mud_crab", name: def.name, alive: true, x, y, hp: 9e8, maxHp: 9e8, moveMs: def.moveMs, path: [], nextStepAt: 0, respawnAt: 0, nextWanderAt: Infinity,
    aggro: null, aggroFrom: null, nextAttackAt: 0, chaseKey: null, elem: newElemState(), auraRefreshed: new Set() };
  room.mobs.set(id, m);
  return m;
}
const byId = (id: string) => LEARNABLE.find((d) => d.id === id)!;
// วิญญาณหิวกระหาย / คำสาปทุกข์ทรมาน (แทนฝูงผีพราย / พิธีเรียกปอบ · ผู้ใช้สั่ง 2026-10-29): เอฟเฟกต์+จังหวะแบบสายมนตร์ดำ · ดูดเลือด / พิษ
ok(byId("shaman_v2_a3").cooldownSec === 15 && byId("shaman_v2_a3").effects[0].values[0] === 1000, "คำสาปทุกข์ทรมาน: คูลดาวน์ 15 วิ ดาเมจ 1,000–1,450%");
ok(byId("shaman_v1_a3").name === "วิญญาณหิวกระหาย" && byId("shaman_v2_a3").name === "คำสาปทุกข์ทรมาน", "ชื่อใหม่: วิญญาณหิวกระหาย · คำสาปทุกข์ทรมาน");
ok(SKILL_HIT_PLAN.shaman_v1_a3.mode === "cycle" && SKILL_HIT_PLAN.shaman_v1_a3.at.length === 6 && SKILL_HIT_PLAN.shaman_v2_a3.mode === "all" && SKILL_HIT_PLAN.shaman_v2_a3.at.length === 11 && !SKILL_HIT_PLAN.shaman_v2_a3.w, "จังหวะดาเมจตามเอฟเฟกต์ชุดใหม่ (วิญญาณ 6 ตัว · ตาสาปค้าง 11 จังหวะ แบ่งเท่า = ดาเมจรวมตาราง)");
ok(!SHAMAN_SKILL_FX.shaman_v1_a3 && !SHAMAN_SKILL_FX.shaman_v2_a3 && SHAMAN_DARK_FX.shaman_v1_a3?.kind === "spirit2" && SHAMAN_DARK_FX.shaman_v2_a3?.kind === "curse2", "เอฟเฟกต์: มนตร์ดำชุดใหม่ spirit2 / curse2 (shaman_dark_v2_pack · ไม่ใช้โมดูลหมอผี)");
for (const [id, mobs] of [["shaman_v1_a3", [[2, 0], [1, 1], [3, -1]]], ["shaman_v2_a3", [[3, 0], [1, 0], [4, 2]]]] as [string, [number, number][]][]) {
  const r = mk(), now = 1_500_000;
  const ms = mobs.map(([dx, dy], i) => mob(r.room, `d${i}`, BX + dx, BY + dy));
  r.p.target = "d0"; r.p.hp = 10;
  const w0 = r.room.windups.length, plan = SKILL_HIT_PLAN[id];
  ok(r.room.castLearned(r.p, ms[0], byId(id), 1, now) === true, `${id}: ร่ายได้`);
  const at = (r.room.windups as { at: number }[]).slice(w0).map((w) => w.at - now);
  ok(at.length > 0 && at.every((x) => plan.at.includes(x)), `${id}: เวลาดาเมจตามแผนมนตร์ดำ`, at);
  r.room.tickWindups(now + Math.max(...plan.at) + 1);
  ok(ms.every((m) => m.hp < 9e8), `${id}: เป้าในวงเสียเลือดครบ`, ms.map((m) => m.hp));
  if (id === "shaman_v1_a3") ok(r.p.hp > 10, "วิญญาณหิวกระหาย: ดูดเลือดคืนผู้ร่าย", r.p.hp);
  else ok(ms.every((m) => (m.fx ?? []).some((f: { kind: string }) => f.kind === "poison")), "คำสาปทุกข์ทรมาน: ติดพิษทุกเป้า", ms.map((m) => m.fx));
  if (id === "shaman_v2_a3") ok(ms.every((m) => r.log.some((x) => x.t === "fx" && x.id === m.id && x.list.some((w: { k: string }) => w.k === "poison"))), "คำสาปทุกข์ทรมาน: ส่งสถานะพิษ (fx) ของมอนให้ผู้เล่น (ไอคอนดีบัฟ)", r.log.filter((x) => x.t === "fx").map((x) => [x.id, x.list]));
}
for (const [id, mobs] of [["shaman_v1_a2", [[3, 0]]], ["shaman_v2_a2", [[4, 0], [2, 1]]]] as [string, [number, number][]][]) {
  const r = mk(), now = 1_000_000;
  const ms = mobs.map(([dx, dy], i) => mob(r.room, `m${i}`, BX + dx, BY + dy));
  r.p.target = "m0";
  const w0 = r.room.windups.length;
  const cast = r.room.castLearned(r.p, ms[0], byId(id), 1, now);
  const msg = r.log.find((x) => x.t === "cast" && x.skill === id);
  const tg: string[] = msg?.tg ?? [msg?.dst ?? "m0"];
  const ahead = tg.map((t) => (r.room.mobs.get(t).x - BX) * TILE);
  const want = shamanHits(SHAMAN_SKILL_FX[id], ahead).map((h) => h.ms).sort((a, b) => a - b);
  const got = (r.room.windups as { at: number }[]).slice(w0).map((w) => w.at - now).sort((a, b) => a - b);
  ok(cast === true && JSON.stringify(got) === JSON.stringify(want), `${id}: ร่ายได้ · server ตั้งเวลาดาเมจ = เวลาโดนของโมดูล (${want.join("/")} ms)`, { cast, got, want, tg });
  const hp0 = ms.map((m) => m.hp);
  r.room.tickWindups(now + want[0] - 1);
  ok(ms.every((m, i) => m.hp === hp0[i]), `${id}: ก่อนเอฟเฟกต์โดน ดาเมจยังไม่ลง`);
  r.room.tickWindups(now + want[want.length - 1] + 1);
  for (let k = 0; k < 40; k++) r.room.tickHitSeries(now + want[want.length - 1] + 200 * k);
  const hitIds = new Set(shamanHits(SHAMAN_SKILL_FX[id], ahead).map((h) => tg[h.index]));
  ok([...hitIds].every((t) => r.room.mobs.get(t).hp < 9e8), `${id}: ถึงเวลาแล้ว เป้าที่เอฟเฟกต์โดนเสียเลือดครบ (${[...hitIds].join(",")})`, ms.map((m) => m.hp));
}
{ // เรียกผี: ผีเกิดตามเวลาในเอฟเฟกต์ ไม่ใช่ตอนกด
  const r = mk(), now = 2_000_000;
  for (const [id, n] of [["shaman_v1_a1", 1], ["shaman_v2_a1", 3]] as [string, number][]) {
    const before = r.room.summons.size, w0 = r.room.windups.length;
    ok(r.room.castLearned(r.p, null, byId(id), 1, now) === true && r.room.summons.size === before, `${id}: ร่ายได้ · ยังไม่มีผีตอนกด`);
    const want = shamanSummonMs(SHAMAN_SKILL_FX[id]);
    const got = (r.room.windups as { at: number }[]).slice(w0).map((w) => w.at - now).sort((a, b) => a - b);
    ok(JSON.stringify(got) === JSON.stringify([...want].sort((a, b) => a - b)), `${id}: เวลาผีเกิด = โมดูล (${want.join("/")} ms)`, { got, want });
    r.room.tickWindups(now + Math.max(...want) + 1);
    ok(r.room.summons.size === before + n, `${id}: ถึงเวลาแล้วผีเกิด ${n} ตน`, r.room.summons.size - before);
  }
}

// ---------- 3.4) ขั้น 3 (shaman_v3_pack 2026-10-29): เวลาดาเมจตามโมดูล · ดาเมจรวมต่อเป้า = ตาราง · ดูดเลือด · ผียักษ์ · บัฟ ----------
{
  const T3 = SHAMAN.filter((d) => d.tier === 3);
  const T3A = T3.filter((d) => d.kind !== "passive"), T3P = T3.filter((d) => d.kind === "passive");
  ok(T3A.length === 5 && T3A.every((d) => d.reqLevel === 100 && d.iconId?.startsWith("icon_shaman_v3_")), "ขั้น 3: 5 สกิล Lv100 มีไอคอน", T3A.map((d) => d.id));
  ok(T3P.length === 3 && T3P.every((d) => d.reqLevel === 100 && d.costPerLevel === 2 && d.maxLevel === 5 && supportedSkill(d) && !!d.iconId), "ขั้น 3: พาสซีฟ 3 ท่า Lv100 แต้มละ 2 (เท่าพาสซีฟประจำสายอาชีพอื่น)", T3P.map((d) => d.id));
  { const pm = passiveModsOf({ shaman_v3_p1: 5, shaman_v3_p3: 5 }, "shaman"); ok(pm.matkPct === 10 && pm.critPct === 10, "พาสซีฟขั้น 3: MATK +10% · คริ +10% (ระดับ 5)", pm); }
  ok(T3.every((d) => SUPPORTED_SKILLS.includes(d.id)), "ขั้น 3: ทุกสกิลผ่านการตรวจว่าใช้ได้จริง (supportedSkill)", T3.filter((d) => !SUPPORTED_SKILLS.includes(d.id)).map((d) => d.id));
  ok(SHAMAN.filter((d) => d.kind !== "passive").every((d) => SUPPORTED_SKILLS.includes(d.id)), "หมอผี: สกิลกดทุกตัวใช้ได้จริง", SHAMAN.filter((d) => d.kind !== "passive" && !SUPPORTED_SKILLS.includes(d.id)).map((d) => d.id));
  for (const [id, mobs] of [["shaman_v3_a1", [[3, 0]]], ["shaman_v3_a2", [[3, 0], [2, 1], [4, -1]]], ["shaman_v3_a3", [[3, 0], [2, 1], [4, 1]]]] as [string, [number, number][]][]) {
    const r = mk(), now = 3_000_000;
    const ms = mobs.map(([dx, dy], i) => mob(r.room, `t${i}`, BX + dx, BY + dy));
    r.p.target = "t0"; r.p.hp = 10;
    const w0 = r.room.windups.length;
    ok(r.room.castLearned(r.p, ms[0], byId(id), 1, now) === true, `${id}: ร่ายได้`);
    const msg = r.log.find((x) => x.t === "cast" && x.skill === id), tg: string[] = msg?.tg ?? [msg?.dst ?? "t0"];
    const ahead = tg.map((t) => (r.room.mobs.get(t).x - BX) * TILE);
    const want = [...new Set(shamanHits(SHAMAN_SKILL_FX[id], ahead).map((h) => h.ms))].sort((a, b) => a - b);
    const got = [...new Set((r.room.windups as { at: number }[]).slice(w0).map((w) => w.at - now))].sort((a, b) => a - b);
    ok(want.length > 0 && JSON.stringify(got) === JSON.stringify(want), `${id}: เวลาดาเมจ = เวลาโดนของโมดูล (${want.length} จังหวะ)`, { got, want });
    r.room.tickWindups(now + Math.max(...want) + 1);
    ok(ms.every((m) => m.hp < 9e8), `${id}: ทุกเป้าในวงเสียเลือด`, ms.map((m) => m.hp));
    ok(r.p.hp > 10, `${id}: ดูดเลือดคืนผู้ร่าย`, r.p.hp);
  }
  { // ผียักษ์ดูดเลือด (ผู้ใช้สั่ง 2026-10-29 แบบหมัดวิญญาณมวย): บัฟลอยติดตัว กัดเป้าอัตโนมัติตาม SPIRIT_TIMING · เวท · ดูดเลือด 50% · ไม่มีผีเดินได้
    const r = mk(), now = 4_000_000, before = r.room.summons.size, d = byId("shaman_v3_s1");
    const m0 = mob(r.room, "y0", BX + 2, BY); r.p.target = "y0"; r.p.hp = 10;
    ok(d.kind === "buff" && !d.summon, "ผียักษ์: เป็นบัฟ (ไม่ใช่ผีที่เดินเอง)");
    const w0 = r.room.windups.length;
    ok(r.room.castLearned(r.p, null, d, 1, now) === true && r.room.summons.size === before, "ผียักษ์: ร่ายได้ · ไม่มีผีเกิดในโลก");
    const at = (r.room.windups as { at: number }[]).slice(w0).map((w) => w.at - now).sort((a, b) => a - b);
    ok(at[0] === 2720 && at[1] === 5320 && at.length === Math.ceil((30_000 - 2720) / 2600), "ผียักษ์: กัดที่ 2.72 วิ แล้วทุก 2.6 วิ ตลอด 30 วิ", at.slice(0, 3));
    ok((r.p.fx ?? []).some((f: { kind: string }) => f.kind === "shaman_v3_s1"), "ผียักษ์: ติดสถานะบัฟที่ตัว (client วาดผียักษ์ลอยติดตัว)");
    const l0 = r.log.length;
    r.room.tickWindups(now + 2721);
    ok(m0.hp < 9e8 && r.p.hp > 10, "ผียักษ์: กัดเป้าแล้วดูดเลือดคืน", { mob: m0.hp, hp: r.p.hp });
    const hs = r.log.slice(l0).filter((m: any) => m.t === "hit" && m.dst === "y0");
    ok(hs.length > 0 && hs.every((m: any) => m.skill === true && m.dmg > 0) && !r.room.planHitCtx, "ผียักษ์: ข้อความกัดติด skill (ตัวเลขดาเมจขึ้นตอนกัด ไม่เข้าคิวท่าตีปกติ)", hs);
  }
}

{ // กุมารร่างล่ำ (บัฟพลังกุมารทอง): หมัดที่ 3 ปล่อยคลื่นพลัง มอนในแนวโดนดาเมจ · ไม่มีบัฟ = ไม่ปล่อย
  for (const buffed of [true, false]) {
    const r = mk(), now = 6_000_000;
    if (buffed) r.room.applyFx(r.p, { kind: "shaman_v3_b1", src: r.p.id, durationMs: 20_000, mods: { summonDmgPct: 20 } }, now);
    const sm = r.room.summon(r.p, "kumarn", now);
    sm.x = BX; sm.y = BY;
    const a = mob(r.room, "w0", BX + 1, BY), b = mob(r.room, "w1", BX + 4, BY), c = mob(r.room, "w2", BX + 3, BY + 3);
    for (let i = 0; i < 3; i++) r.room.summonAttack(sm, r.p, a, now + i * 2000);
    r.room.tickWindups(now + 4000 + 1000);   // คลื่นลงหลังเบ่งพลัง (KUMAN_WAVE.chargeMs)
    const wave = r.log.filter((x) => x.t === "kwave" && x.id === sm.id);
    if (buffed) ok(wave.length === 1 && b.hp < 9e8 && c.hp === 9e8, "กุมารร่างล่ำ: หมัดที่ 3 ปล่อยคลื่น โดนมอนในแนว (ไม่โดนตัวนอกแนว)", { wave: wave.length, b: b.hp, c: c.hp });
    else ok(wave.length === 0 && b.hp === 9e8, "ไม่มีบัฟพลังกุมารทอง = ไม่มีคลื่น", wave.length);
    if (buffed) {   // เบ่ง/ปล่อยคลื่น: กุมารยืนนิ่ง (ท่าชาร์จไม่ถูกท่าเดินขัด) · จบแล้วกลับมาเดิน/ตีตามปกติ
      const w = r.log.find((x) => x.t === "kwave" && x.id === sm.id)!, t0 = now + 4000;
      a.hp = 0; a.alive = false;   // เป้าเดิมตาย มอนตัวอื่นอยู่ห่าง → ปกติจะเดินไปหา
      const x0 = sm.x, y0 = sm.y; r.room.summonTick(t0 + 100);
      ok(!!w && sm.holdUntil === t0 + 900 + 800 && sm.x === x0 && sm.y === y0 && sm.path.length === 0, "กุมารร่างล่ำ: ระหว่างเบ่งพลังยืนนิ่ง ไม่เดินไล่เป้าใหม่", { hold: sm.holdUntil, path: sm.path });
      r.room.summonTick(t0 + 1800);
      ok(sm.path.length > 0, "กุมารร่างล่ำ: ปล่อยคลื่นจบแล้วเดินไปหาเป้าต่อ", sm.path);
    }
  }
}

{ // ผียักษ์ใส่ช่องสกิลโจมตี (ปุ่มกดแยก ไม่กินช่องบัฟ · ผู้ใช้สั่ง 2026-10-29)
  ok(loadKindOf("buff", "shaman_v3_s1") === "attack" && loadKindOf("buff", "shaman_v1_b1") === "buff", "ผียักษ์ = ช่องสกิลโจมตี · บัฟอื่นยังเป็นช่องบัฟ");
  const lo = effectiveLoadout(undefined, ["shaman_v1_b1", "shaman_v2_b1", "shaman_v3_b1", "shaman_v3_s1"].map((id) => ({ id, kind: "buff" })), [], "shaman");
  ok(lo.includes("shaman_v3_s1") && lo.filter((id) => id !== "shaman_v3_s1").length === 2, "ชุดสกิล: บัฟ 2 ช่อง + ผียักษ์ในช่องโจมตี", lo);
}

{ // ตั้งชุดสกิลผ่าน server: โจมตีเต็ม 6 ช่องแล้วเอาผียักษ์แทนช่องหนึ่ง → ใช้ผียักษ์ได้จริง
  const r = mk();
  delete r.room.learnedLevel;   // ใช้ของจริง (ตรวจชุดสกิล)
  r.p.skl = { levels: Object.fromEntries(SHAMAN.map((d) => [d.id, 1])), spent: 0 };
  const atk = SHAMAN.filter((d) => d.kind === "active" && !d.summon).map((d) => d.id).slice(0, 5);
  const ids = [...atk, "shaman_v3_s1", "shaman_v1_b1", "shaman_v2_b1"];
  await r.room.webSocketMessage(r.p.ws, JSON.stringify({ t: "skill_loadout", ids }));
  ok((r.p.quests.skillLoadout ?? []).includes("shaman_v3_s1"), "ตั้งชุดสกิล: server รับผียักษ์ในช่องโจมตี", r.p.quests.skillLoadout);
  ok(r.room.learnedLevel(r.p, byId("shaman_v3_s1")) > 0, "ผียักษ์ที่ใส่ช่องแล้วใช้ได้ (ระดับ > 0)");
}

{ // ใช้สกิลแล้วไม่ตีปกติแทรกระหว่างท่า (ผู้ใช้แจ้ง 2026-10-29): nextAttackAt เลยเวลาท่า SHAMAN_CAST_MS
  for (const id of ["shaman_v1_a2", "shaman_v3_a3"]) {
    const r = mk(), now = 7_000_000, m = mob(r.room, "c0", BX + 3, BY); r.p.target = "c0"; r.p.nextAttackAt = 0;
    r.room.castLearned(r.p, m, byId(id), 1, now);
    ok(r.p.nextAttackAt >= now + SHAMAN_CAST_MS[id], `${id}: ไม่ตีปกติจนจบท่า (${SHAMAN_CAST_MS[id]} ms)`, r.p.nextAttackAt - now);
  }
}

{ // บัฟไม่พักการตี (ออโต้เริ่มตีช้า · ผู้เล่นแจ้ง 2026-10-29) · กุมาร + พาสซีฟเรียกเพิ่ม 1 = ออกมา 2 ตนพร้อมกัน
  const r = mk(), now = 8_000_000; r.p.nextAttackAt = 0;
  r.room.castLearned(r.p, null, byId("shaman_v1_b1"), 1, now);
  ok(r.p.nextAttackAt <= now + r.p.der.aspdMs, "ร่ายบัฟ: ไม่พักการตีปกติเกินจังหวะตีปกติ", r.p.nextAttackAt - now);
  const r2 = mk(), orig = r2.room.summonBonusOf.bind(r2.room);
  r2.room.summonBonusOf = (pp: unknown, t: number) => ({ ...orig(pp, t), summonMaxAdd: 1 });
  r2.room.castLearned(r2.p, null, byId("shaman_v1_a1"), 1, now);
  r2.room.tickWindups(now + 5000);
  ok([...r2.room.summons.values()].filter((x: { key: string }) => x.key === "kumarn").length === 2, "พาสซีฟเรียกกุมารเพิ่ม 1: ร่ายครั้งเดียวได้กุมาร 2 ตน");
}

{ // หุ่นซ้อม: คำสาปติดพิษ + ส่งสถานะให้ client (ผู้ใช้ทดสอบดีบัฟกับหุ่นซ้อม)
  const r = mk(), now = 5_000_000, m = mob(r.room, "dm", BX + 3, BY);
  m.type = "training_dummy"; m.maxHp = MOBS.training_dummy.maxHp; m.hp = m.maxHp; r.p.target = "dm";
  r.room.castLearned(r.p, m, byId("shaman_v2_a3"), 1, now);
  r.room.tickWindups(now + 6000);
  const fx = r.log.filter((x) => x.t === "fx" && x.id === "dm");
  ok(fx.some((x) => x.list.some((w: { k: string }) => w.k === "poison")), "หุ่นซ้อม: คำสาปติดพิษ และส่งสถานะ (fx) ให้ client", { fx: fx.map((x) => x.list), mfx: m.fx, hits: r.log.filter((x) => x.dst === "dm").length });
}

// ---------- 3.5) เสียงตรงเฟรม (client/src/audio/router.ts): จุดดังสุดของคลิป (วัดแล้ว) = จังหวะในโมดูล ----------
{
  const PEAK: Record<string, number> = { shaman_kuman_call: 470, shaman_phong: 300, shaman_horde: 480, shaman_phrai: 2300, shaman_pop: 2340 };
  const at = (sk: string, n: string) => { const c = SHAMAN_SKILL_SOUND[sk].find((x) => x.play === n)!; return (c.at ?? 0) + PEAK[n] - (c.off ?? 0); };   // เวลาที่จุดดังสุดเล่น (ms จากกด)
  const near = (a: number, b: number) => Math.abs(a - b) <= 20;
  ok(near(at("shaman_v1_a1", "shaman_kuman_call"), shamanSummonMs("kuman")[0]), `เรียกกุมาร: เสียงดังสุดตอนกุมารผุด (${at("shaman_v1_a1", "shaman_kuman_call")} / ${shamanSummonMs("kuman")[0]} ms)`);
  ok(SHAMAN_SKILL_SOUND.shaman_v1_a2.find((x) => x.play === "shaman_phong_boom")!.at === shamanHits("phong", [64])[0].ms, "ลูกไฟผีโพง: เสียงระเบิดเริ่มเฟรมเดียวกับดาเมจ");
  ok(near(at("shaman_v2_a1", "shaman_horde"), shamanSummonMs("horde")[0]), `ปลุกผีพราย: เสียงดังสุดตอนผีพรายตนแรกผุด (${at("shaman_v2_a1", "shaman_horde")} / ${shamanSummonMs("horde")[0]} ms)`);
  ok(SHAMAN_SKILL_SOUND.shaman_v1_a3[0]?.play === "hermit_v2_a" && SHAMAN_SKILL_SOUND.shaman_v2_a3[0]?.play === "hermit_v2_b", "วิญญาณหิวกระหาย / คำสาปทุกข์ทรมาน: เสียงแบบสายมนตร์ดำ (แทนเสียงผีพราย/ปอบ 2026-10-29)");
}

// ---------- 3.6) ค่าเฉพาะอาชีพ (ผู้ใช้สั่ง 2026-10-29) ----------
{
  const st = { ...newStats(), luk: 90, agi: 60, dex: 60 }, d0 = derive(150, st, gearOf(equipOf([]), {})), d = applyClassTraits({ ...d0, mdefPct: 40 }, "shaman", 150);
  ok(d.maxHp === Math.round(d0.maxHp * 1.0), "เลือด ×1.0 (เท่าปืน 2026-10-31)", [d.maxHp, d0.maxHp]);
  ok(d.crit === d0.crit && d.crit > 0 && magicCritOf("shaman") && magicCritOf("mage"), "ติดคริได้ (2026-10-30) · เวทหมอผีติดคริ · ฤๅษีติดด้วย (เวททุกอาชีพ 2026-10-31)", d.crit);
  ok(d.atk === Math.round(d0.atk * 1.15) || Math.abs(d.atk - d0.atk * 1.15) <= 1, "พลังโจมตี ×1.15 (เนิฟ 2026-11-09 · เดิม ×1.5)", [d.atk, d0.atk]);
  ok(d.flee === 0 && d.hit === Math.round(d0.hit * 2), "หลบ −100% · HIT +100%", [d.flee, d.hit, d0.hit]);
  ok(d.mdefPct === 28, "MDEF −30% (40 → 28)", d.mdefPct);
  ok(classMoveMs(PLAYER_MOVE_MS, "shaman") === 135 && classMoveMs(PLAYER_MOVE_MS, "mage") === PLAYER_MOVE_MS, "เดิน 135 ms/ช่อง (อาชีพอื่น 150)");
  ok(byId("shaman_v1_a2").cooldownSec === 4, "ลูกไฟผีโพงคูลดาวน์ 4 วิ (2026-10-30)");
}

// ---------- 4) เปิดให้ผู้เล่นแล้ว (2026-10-29): เลือกที่ครูหมอผีได้ · อยู่ในบัตรเปลี่ยนอาชีพ · ใช้อาวุธฤๅษี ----------
ok(isPickableClass("shaman") && !HIDDEN_CLASS_IDS.includes("shaman") && PICKABLE_CLASS_IDS.includes("shaman"), "หมอผีเลือกได้ (อยู่ในบัตรเปลี่ยนอาชีพ)");
ok(planChoose({ cls: "shaman", have: null, level: 50, nearNpc: () => true, invLimit: null, haveKinds: [] }).ok === true, "เลือกหมอผีที่ครูได้");
ok(CLASS_DATA.classes.shaman.teacher === "npc_shaman" && NPCS.npc_shaman?.map === "nakhon-suwan", "ครูหมอผี npc_shaman อยู่นครสุวรรณ หน้าอาศรม (ผู้ใช้สั่ง 2026-11-02 · เดิมป่าชายเลน)");
ok(equipDeniedFor("wpn_mage_staff_t1", 50, "shaman") === null && equipDeniedFor("wpn_mage_staff_t1", 50, "gun") === "CLASS", "หมอผีสวมไม้เท้าฤๅษีได้ (อาชีพอื่นยังไม่ได้)");

console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
