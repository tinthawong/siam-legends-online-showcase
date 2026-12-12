// มอนเกาะน้ำแข็งทิพย์ (heaven10_frost_pack ผู้ใช้ส่ง 2026-11-26): mob127–132 Lv390–405 · ท่าตาม role · บอสนางพญาหิมวันต์ 4 ท่า + เรียกภูตเทียน 50% + พายุหิมะ 30% (ลูกเห็บ)
// รัน: node tools/run_test_frost_isle_mobs.mjs
import { MapRoom } from "../server/src/MapRoom";
import { getMap, MAPS } from "../shared/map";
import { MOBS } from "../shared/game";
import { ITEMS } from "../shared/items";
import { sellPriceOf } from "../shared/lootSell";
import { MOB_RAGE, MOB_RAGE_STRIKE, MOB_SKILLS, MOB_SKILL_LOOP, MOB_SUMMON } from "../shared/mobSkills";

let pass = 0, fail = 0;
const ok = (c: boolean, m: string, ...x: unknown[]) => { if (c) pass++; else { fail++; console.log("  ✗", m, ...x); } };
const r = new MapRoom({ getWebSockets: () => [] } as never, {} as never) as unknown as Record<string, any>;
const sent: any[] = [];
r.map = getMap("frost-isle"); r.broadcast = (m: any) => { sent.push(m); }; r.send = () => {}; r.recalc = () => {}; r.stats = () => ({}); r.save = async () => {};

const WANT: [string, number, boolean][] = [["frost_kilen", 390, false], ["snow_swan", 392, false], ["snow_yaksha", 395, false], ["ice_candle_spirit", 398, false], ["himmapan_ice_bear", 401, false], ["himavanta_frost_queen", 405, true]];
for (const [id, lv, boss] of WANT) {
  const d = MOBS[id];
  ok(!!d && d.level === lv && !!d.boss === boss && d.fierce === true, `${id} Lv${lv}${boss ? " บอส" : ""} มอนโหด`, d?.level);
  ok(!!d?.drop && !!ITEMS[d.drop.item]?.icon && (sellPriceOf(d.drop.item) ?? 0) > 0, `${id} มีวัตถุดิบดรอป ขายได้`, d?.drop);
  ok((d?.maxHp ?? 0) > 0 && (d?.atk ?? 0) > 0 && (d?.exp ?? 0) > 0, `${id} มีเลือด/ดาเมจ/EXP`);
}
ok(MOBS.himavanta_frost_queen.noShadow === true && MOBS.himavanta_frost_queen.respawnMs === 3_600_000, "บอสไม่มีเงา เกิดใหม่ 60 นาที");
ok(MOBS.wind_gate_golem.exp < MOBS.frost_kilen.exp && MOBS.phraphai_wind_god.maxHp < MOBS.himavanta_frost_queen.maxHp, "แรงกว่าซากประตูลม");
ok(MOBS.ice_candle_minion.minion === true && MOBS.ice_candle_minion.exp === 0 && MOBS.ice_statue.minion === true && MOBS.ice_statue.still === true && MOBS.ice_statue.exp === 0, "ภูตเทียนที่เรียก/รูปปั้น: ไม่ให้ EXP/ของ");
ok(MAPS["frost-isle"].exits.some((e) => e.to === "wind-gate" && e.entry === "east") && MAPS["frost-isle"].exits.some((e) => e.to === "golden-falls" && e.entry === "west") && MAPS["golden-falls"].exits.some((e) => e.to === "frost-isle" && e.entry === "east") && MAPS["golden-falls"].exits.some((e) => e.to === "heaven-12") && !MAPS["heaven-12"], "ซากประตูลม ↔ เกาะน้ำแข็ง ↔ ภูผาน้ำตกทอง · ทางขวาสุดยังไม่เปิด");

r.spawnMobs();
const mobs = [...(r.mobs as Map<string, any>).values()], per: Record<string, number> = {};
for (const m of mobs) per[m.type] = (per[m.type] ?? 0) + 1;
ok(per.himavanta_frost_queen === 1 && WANT.every(([id]) => (per[id] ?? 0) > 0), "เกิดครบ 6 ชนิด บอส 1", per);
ok(mobs.every((m) => r.map.inZone(m.type, m.x, m.y) && r.map.isWalkable(m.x, m.y)), "ทุกตัวอยู่ในเขต เดินได้");

const player = (id: string, x: number, y: number) => {
  const p: Record<string, any> = { id, userId: id, kind: "player", name: id, x, y, hp: 1e9, maxHp: 1e9, dead: false, warping: false, path: [], fx: [], der: { flee: 0, defPct: 0, defBonus: 0, perfectDodge: 0, mdefPct: 0 }, items: [], quests: {}, money: 0, moveMs: 200, nextStepAt: 0 };
  r.players.set(id, p); return p;
};
const mob = (t: string) => mobs.find((m) => m.type === t)!;
const sure = (fn: () => void) => { const real = Math.random; Math.random = () => 0.99; try { fn(); } finally { Math.random = real; } };
{   // กิเลน: พุ่งชน (ไม่ทิ้งพื้นไฟฟ้า) ช้าลง 30% 2 วิ
  r.players.clear(); r.burnZones = []; sent.length = 0;
  const m = mobs.filter((x) => x.type === "frost_kilen").find((x) => [1, 2, 3].every((d) => r.map.isWalkable(x.x + d, x.y))) ?? mob("frost_kilen"), now = 1_000_000;
  const p = player("p", m.x + 3, m.y);
  m.aggro = p.id; m.aggroFrom = { x: m.x, y: m.y }; m.chargeAt = 0; m.path = []; m.rushing = false;
  r.updateAggro(m, now);
  ok(m.rushing === true, "กิเลน: ห่าง 3 ช่อง = พุ่งชน");
  sure(() => r.mobAttack(m, p, now + 300));
  ok(!m.rushing && r.burnZones.length === 0 && !sent.some((x) => x.skill === "elec_ground") && p.fx.some((f: any) => f.kind === "slow"), "กิเลน: ชนแล้วไม่มีพื้นไฟฟ้า · ช้าลง");
}
{   // ภูตเทียน: หอกน้ำแข็ง 3 ลูก
  r.players.clear(); r.stabs = [];
  const m = mob("ice_candle_spirit"), p = player("p", m.x + 3, m.y);
  m.aggro = p.id; sure(() => r.mobAttack(m, p, 2_000_000));
  ok(r.stabs.length === 2 && MOBS.ice_candle_spirit.magic === true && MOBS.ice_candle_spirit.range === 6, "ภูตเทียน: เวท 6 ช่อง ยิง 3 ลูก (คิวอีก 2)");
}
{   // ยักษ์หิมะ: ทุบวง 2 แช่ 1 วิ · หมี: ตะปบคู่ ช้าลง 40% 3 วิ
  r.players.clear();
  const m = mob("snow_yaksha"), now = 3_000_000, p = player("p", m.x + 1, m.y), q = player("q", m.x + 2, m.y + 1);
  m.chargeAt = 0; sure(() => r.mobAttack(m, p, now));
  ok(p.fx.some((f: any) => f.kind === "stun" && f.until === now + 1000) && q.fx.some((f: any) => f.kind === "stun"), "ยักษ์หิมะ: ทุบวง 2 แช่แข็ง 1 วิ");
  ok(MOBS.himmapan_ice_bear.twin === 2 && MOBS.himmapan_ice_bear.hitSlow?.pct === 40 && MOBS.himmapan_ice_bear.hitSlow?.ms === 3000 && MOBS.snow_swan.hitSlow?.pct === 30, "หมี: ตะปบคู่ ช้า 40% 3 วิ · หงส์ยิงช้า 30%");
}
{   // บอส
  ok(MOB_SKILLS.himavanta_frost_queen.map((s) => s.id).join() === "frost_slash,frost_wave,frost_floor,frost_statue" && MOB_SKILL_LOOP.himavanta_frost_queen.join() === "frost_slash,frost_wave,frost_floor,frost_slash,frost_statue,frost_wave", "บอส 4 ท่า วนตามแพ็ก");
  ok(MOB_SUMMON.himavanta_frost_queen.type === "ice_candle_minion" && MOB_SUMMON.himavanta_frost_queen.hpPct === 50 && MOB_RAGE.himavanta_frost_queen.hpPct === 30 && MOB_RAGE_STRIKE.himavanta_frost_queen.count === 4 && MOB_RAGE_STRIKE.himavanta_frost_queen.everyMs === 4000, "เรียกภูตเทียน 50% · พายุหิมะ 30% ลูกเห็บ 4 จุด ทุก 4 วิ");
  r.players.clear(); r.burnZones = []; sent.length = 0;
  const b = mob("himavanta_frost_queen"), now = 5_000_000;
  const p = player("p", b.x + 2, b.y);
  b.skillFirstAt = 0;
  const seq: string[] = [];
  for (let i = 0; i < 6; i++) { b.cast = undefined; b.skillAt = {}; r.mobCastStart(b, p, now + i); seq.push(b.cast?.skill.id); }
  ok(seq.join() === "frost_slash,frost_wave,frost_floor,frost_slash,frost_statue,frost_wave", "วนท่าตามลำดับ", seq);
  // คลื่นหนาม: เส้นไปคนไกลสุด ช้าลง 40% 3 วิ
  p.hp = 1e9; p.fx = [];
  b.cast = undefined; b.skillAt = {}; b.loopIdx = 1; r.mobCastStart(b, p, now);
  const line = { dx: b.cast.dx, dy: b.cast.dy };
  r.mobCastTick(b, b.cast.at);
  ok(line.dx === p.x - b.x && p.hp < 1e9 && p.fx.some((f: any) => f.kind === "slow" && f.until === now + 1000 + 3000), "คลื่นหนาม: โดน + ช้าลง 3 วิ");
  // ปฐพีเยือกแข็ง: วงน้ำแข็ง 4 วง 8 วิ ไม่มีดาเมจตอนลง · เดินเข้าไปแล้วไถล
  p.hp = 1e9; p.fx = [];
  b.cast = undefined; b.skillAt = {}; b.loopIdx = 2; r.mobCastStart(b, p, now);
  r.mobCastTick(b, b.cast.at);
  const z = r.burnZones[0];
  ok(r.burnZones.length === 1 && z.ice === true && z.areas.length === 4 && z.until === now + 1200 + 8001 && p.hp === 1e9, "ปฐพีเยือกแข็ง: น้ำแข็ง 4 วง 8 วิ ลงแล้วไม่มีดาเมจทันที");
  // ไถล: วางวงน้ำแข็งเองในแนวยาว แล้วให้ผู้เล่นก้าวเข้ามา
  r.burnZones = [{ mob: b.id, areas: [{ x: 50, y: 28, r: 3 }], until: now + 99999, next: now + 99999, mul: 0.4, ice: true }];
  const s = player("s", 46, 28); s.path = [{ x: 47, y: 28 }]; s.nextStepAt = now;
  r.advance(s, now);
  ok(s.sliding === true && s.path.length >= 6 && s.path.every((c: any) => c.y === 28) && s.path[s.path.length - 1].x === 54, "ก้าวเข้าน้ำแข็ง: ไถลตรงไปจนพ้นวง (x 54)", s.path);
  r.moveCmd(s, 47, 20, now + 10);
  ok(s.path.every((c: any) => c.y === 28), "ระหว่างไถล: สั่งเลี้ยวไม่ได้");
  for (let k = 0; k < 20 && s.path.length; k++) r.advance(s, now + 1000 * (k + 1));
  ok(s.x === 54 && !s.sliding, "พ้นวงแล้วหยุดไถล", s.x);
  // หยุดกลางวง (ถึงเป้า/มึน) แล้วต้องสั่งเดินได้ ไม่ค้าง
  s.x = 48; s.y = 28; s.path = [{ x: 49, y: 28 }]; s.nextStepAt = now + 30_000; s.sliding = false;
  r.advance(s, now + 30_000);
  ok(s.sliding === true, "เข้าวงอีกครั้ง: ไถล");
  r.setPath(s, [], now + 30_001);
  r.setPath(s, [{ x: s.x, y: 27 }], now + 30_002);
  ok(!s.sliding && s.path.length === 1 && s.path[0].y === 27, "หยุดกลางวงแล้วสั่งเดินได้ (ไม่ค้างล็อก)", s.path);
  r.burnZones = []; r.players.delete("s");
  // สาปรูปปั้น: 2 คน · เพื่อนตี 5 ครั้งแตกก่อน (100%) · ไม่งั้นแตกเอง (200%)
  const q = player("q", b.x - 2, b.y), hel = player("h", b.x, b.y + 2);
  for (const x of [p, q, hel]) { x.hp = 1e9; x.fx = []; }
  b.cast = undefined; b.skillAt = {}; b.loopIdx = 4; r.mobCastStart(b, p, now);
  ok(b.cast.skill.id === "frost_statue" && b.cast.marks.length === 2 && b.cast.marks.includes(p.id), "สาปรูปปั้น: 2 คน (เป้าหลัก + 1)");
  const marked = b.cast.marks.map((id: string) => r.players.get(id));
  r.mobCastTick(b, b.cast.at);
  const st = [...r.mobs.values()].filter((x: any) => x.type === "ice_statue");
  ok(st.length === 2 && r.statues.length === 2 && marked.every((x: any) => x.fx.some((f: any) => f.kind === "stun" && f.src === "mob:statue")) && marked.every((x: any) => x.hp === 1e9), "แช่เป็นรูปปั้น 2 ตัว (มึน · ยังไม่โดนดาเมจ)");
  const s1 = r.statues[0], v1 = r.players.get(s1.pid), sm1 = r.mobs.get(s1.sid), t0 = b.cast.at;
  sm1.hp -= 1000; r.statueTick(t0 + 50);
  ok(r.statues[0].hits === 0 || r.statues[0].sid !== s1.sid, "เลือดลดเอง (พิษ/ธาตุ) ไม่นับเป็นครั้งตี");
  for (let k = 0; k < 5; k++) (MapRoom.prototype as any).broadcast.call(r, { t: "hit", src: hel.id, dst: s1.sid, dmg: 100, crit: false, hp: 1, miss: false });   // broadcast จริง (นับครั้งตีที่นี่)
  r.statueTick(t0 + 100);
  const dmgEarly = 1e9 - v1.hp;
  ok(!r.mobs.has(s1.sid) && r.statues.length === 1 && dmgEarly > 0 && !v1.fx.some((f: any) => f.kind === "stun" && f.until > t0 + 500), "เพื่อนตีครบ 5 = แตกก่อน ปล่อยตัว โดน 100%", dmgEarly);
  ok(sent.some((x) => x.skill === "statue_hits" && x.hits === 5) && sent.some((x) => x.skill === "statue_break"), "ส่งตัวนับตีแตก + ภาพแตก");
  const s2 = r.statues[0], v2 = r.players.get(s2.pid);
  r.statueTick(t0 + 3000);
  const dmgLate = 1e9 - v2.hp;
  ok(r.statues.length === 0 && dmgLate > dmgEarly * 1.5, "ไม่มีใครช่วย = แตกเองโดน 200%", dmgEarly, dmgLate);
  // เรียกภูตเทียน 50% · พายุหิมะ 30% ลูกเห็บ
  b.cast = undefined; b.hp = Math.floor(b.maxHp * 0.49); b.summoned = undefined; b.aggro = p.id; b.aggroFrom = { x: b.x, y: b.y };
  ok(r.mobSummonTick(b, now) === true, "เลือด ≤50%: เตือนเรียกภูตเทียน");
  r.mobSummonTick(b, now + 2000);
  const mins = [...r.mobs.values()].filter((x: any) => x.type === "ice_candle_minion");
  ok(mins.length === 4, "เกิดภูตเทียน 4 ตัว");
  b.hp = Math.floor(b.maxHp * 0.29); b.rage = undefined; r.mobRageCheck(b, now);
  r.strikes = []; r.mobRageStrike(b, now + 100);
  ok(b.rage === true && r.strikes.length === 1 && r.strikes[0].areas.length === 4 && r.strikes[0].mult === 1.2, "พายุหิมะ: ลูกเห็บ 4 จุด 120%");
  // รูปปั้นค้างตอนบอสตาย = ปล่อยตัว ไม่มีดาเมจ
  for (const x of [p, q, hel]) { x.hp = 1e9; x.fx = []; }
  b.cast = undefined; b.skillAt = {}; b.loopIdx = 4; b.rage = undefined; r.mobCastStart(b, p, now + 50_000); r.mobCastTick(b, b.cast.at);
  const frozen = r.statues.map((s: any) => r.players.get(s.pid));
  try { r.killMob(b, player("k", b.x, b.y + 1), now + 60_000); } catch { /* ผู้เล่นจำลองไม่มีข้อมูลเควส */ }
  ok(r.statues.length === 0 && [...r.mobs.values()].every((x: any) => x.type !== "ice_statue" && x.type !== "ice_candle_minion") && frozen.every((x: any) => x.hp === 1e9 && !x.fx.some((f: any) => f.kind === "stun" && f.until > now + 60_000)), "บอสตาย: รูปปั้น/ภูตเทียนหาย ปล่อยตัว ไม่มีดาเมจ");
}
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
