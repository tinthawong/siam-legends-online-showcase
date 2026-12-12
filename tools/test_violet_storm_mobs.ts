// มอนพายุฟ้าม่วง (heaven8_storm_pack ผู้ใช้ส่ง 2026-11-25): mob115–120 Lv350–365 · ท่าตาม role · บอสรามสูร 4 ท่า + เรียกภูตเมฆ 50% + คลั่ง 30% ฟ้าผ่าสุ่ม
// รัน: node tools/run_test_violet_storm_mobs.mjs
import { MapRoom } from "../server/src/MapRoom";
import { getMap, MAPS } from "../shared/map";
import { MOBS } from "../shared/game";
import { ITEMS } from "../shared/items";
import { sellPriceOf } from "../shared/lootSell";
import { MOB_RAGE, MOB_RAGE_STRIKE, MOB_SKILLS, MOB_SKILL_LOOP, MOB_SUMMON } from "../shared/mobSkills";

let pass = 0, fail = 0;
const ok = (c: boolean, m: string, ...x: unknown[]) => { if (c) pass++; else { fail++; console.log("  ✗", m, ...x); } };
const r = new MapRoom({ getWebSockets: () => [] } as never, {} as never) as unknown as Record<string, any>;
r.map = getMap("violet-storm"); r.broadcast = () => {}; r.send = () => {}; r.recalc = () => {}; r.stats = () => ({}); r.save = async () => {};

const WANT: [string, number, boolean][] = [["storm_kinnari", 350, false], ["thunder_elephant", 352, false], ["sky_drummer", 355, false], ["rain_cloud_spirit", 358, false], ["thunder_serpent", 361, false], ["ramasun_storm_lord", 365, true]];
for (const [id, lv, boss] of WANT) {
  const d = MOBS[id];
  ok(!!d && d.level === lv && !!d.boss === boss && d.fierce === true, `${id} Lv${lv}${boss ? " บอส" : ""} มอนโหด`, d?.level);
  ok(!!d?.drop && !!ITEMS[d.drop.item]?.icon && (sellPriceOf(d.drop.item) ?? 0) > 0, `${id} มีวัตถุดิบดรอป ขายได้`, d?.drop);
  ok((d?.maxHp ?? 0) > 0 && (d?.atk ?? 0) > 0 && (d?.exp ?? 0) > 0, `${id} มีเลือด/ดาเมจ/EXP`);
}
ok(MOBS.ramasun_storm_lord.noShadow === true && MOBS.ramasun_storm_lord.respawnMs === 3_600_000, "บอสไม่มีเงา เกิดใหม่ 60 นาที");
ok(MAPS["violet-storm"].exits.some((e) => e.to === "asura-crystal" && e.entry === "east") && MAPS["violet-storm"].exits.some((e) => e.to === "wind-gate" && e.entry === "west") && MAPS["wind-gate"].exits.some((e) => e.to === "violet-storm" && e.entry === "east"), "ผลึกอสุรา ↔ พายุฟ้าม่วง ↔ ซากประตูลม");
ok(MAPS["wind-gate"].exits.some((e) => e.to === "frost-isle") && Object.keys(MAPS["wind-gate"].zones).length > 0, "ซากประตูลม: ทางขวายังไม่เปิด · มีมอนแล้ว");
const mi = MOBS.rain_cloud_minion;
ok(!!mi && mi.minion === true && mi.exp === 0 && !mi.drop && mi.name !== MOBS.rain_cloud_spirit.name, "ภูตเมฆที่เรียก: minion ไม่ให้ EXP/ของ ชื่อไม่ซ้ำ");

r.spawnMobs();
const mobs = [...(r.mobs as Map<string, any>).values()], per: Record<string, number> = {};
for (const m of mobs) per[m.type] = (per[m.type] ?? 0) + 1;
ok(per.ramasun_storm_lord === 1 && WANT.every(([id]) => (per[id] ?? 0) > 0), "เกิดครบ 6 ชนิด บอส 1", per);
ok(mobs.every((m) => r.map.inZone(m.type, m.x, m.y) && r.map.isWalkable(m.x, m.y)), "ทุกตัวอยู่ในเขต เดินได้");

const player = (id: string, x: number, y: number) => {
  const p: Record<string, any> = { id, userId: id, kind: "player", name: id, x, y, hp: 1e9, maxHp: 1e9, dead: false, warping: false, path: [], fx: [], der: { flee: 0, defPct: 0, defBonus: 0, perfectDodge: 0, mdefPct: 0 }, items: [], quests: {}, money: 0 };
  r.players.set(id, p); return p;
};
const mob = (t: string) => mobs.find((m) => m.type === t)!;
const hit = (m: any, p: any, now: number) => { const real = Math.random; Math.random = () => 0.99; r.mobAttack(m, p, now); Math.random = real; };
{   // คชสาร: พุ่งชน
  r.players.clear(); r.burnZones = [];
  const m = mob("thunder_elephant"), now = 1_000_000;
  const spot = ([[3, 0], [-3, 0], [0, 3], [0, -3], [3, 3], [-3, -3], [3, -3], [-3, 3]] as const).map(([dx, dy]) => ({ x: m.x + dx, y: m.y + dy })).find((c) => r.map.isWalkable(c.x, c.y))!;   // จุดเกิดสุ่ม: หาช่องเดินได้ห่าง 3
  const p = player("p", spot.x, spot.y);
  m.aggro = p.id; m.aggroFrom = { x: m.x, y: m.y }; m.chargeAt = 0; m.path = []; m.rushing = false;
  r.updateAggro(m, now);
  ok(m.rushing === true && m.moveMs === 140 && m.path.length > 0, "คชสาร: เป้าห่าง 3 ช่อง = พุ่งชน (เร็ว)", m.moveMs);
  hit(m, p, now + 500);
  ok(!m.rushing && m.moveMs === MOBS.thunder_elephant.moveMs && r.burnZones.length === 1 && r.burnZones[0].areas[0].r === 1, "คชสาร: ชนแล้วคืนความเร็ว + พื้นไฟฟ้าวง 1", r.burnZones.length);
  ok(m.chargeAt === now + 500 + 6000, "คชสาร: ผลักถอย 2 ช่อง พัก 6 วิ");
}
{   // ยักษ์ตีกลอง: คลื่นวง 3 มึน 1 วิ
  r.players.clear();
  const m = mob("sky_drummer"), now = 2_000_000;
  const p = player("p", m.x, m.y + 2), q = player("q", m.x + 3, m.y), far = player("f", m.x + 5, m.y);
  m.chargeAt = 0; hit(m, p, now);
  ok(p.fx.some((f: any) => f.kind === "stun" && f.until === now + 1000) && q.fx.some((f: any) => f.kind === "stun") && far.hp === 1e9, "ยักษ์ตีกลอง: คลื่นวง 3 ช่อง มึน 1 วิ");
}
{   // อสรพิษ: พัด 3 ช่อง ไม่ผลัก
  r.players.clear();
  const m = mob("thunder_serpent"), now = 3_000_000;
  const p = player("p", m.x + 2, m.y), q = player("q", m.x + 3, m.y + 1), back = player("b", m.x - 2, m.y);
  const px = p.x;
  hit(m, p, now);
  ok(q.hp < 1e9 && back.hp === 1e9 && p.x === px && MOBS.thunder_serpent.magic === true, "อสรพิษ: พ่นพัด 3 ช่อง (เวท) ไม่ผลัก", q.hp, back.hp);
}
ok(MOBS.storm_kinnari.range === 7 && MOBS.storm_kinnari.kite === 2 && MOBS.rain_cloud_spirit.range === 6 && MOBS.rain_cloud_spirit.magic === true, "กินรียิง 7 ถอยหนี · ภูตเมฆเวท 6 ช่อง");
{   // บอส
  ok(MOB_SKILLS.ramasun_storm_lord.map((s) => s.id).join() === "cleave,throw,chain,prison" && MOB_SKILL_LOOP.ramasun_storm_lord.join() === "cleave,throw,chain,cleave,prison,throw", "บอส 4 ท่า วนตามแพ็ก");
  ok(MOB_SUMMON.ramasun_storm_lord.hpPct === 50 && MOB_SUMMON.ramasun_storm_lord.type === "rain_cloud_minion" && MOB_RAGE.ramasun_storm_lord.hpPct === 30 && MOB_RAGE_STRIKE.ramasun_storm_lord.everyMs === 3000, "เรียกภูตเมฆ 50% · คลั่ง 30% ฟ้าผ่าทุก 3 วิ");
  r.players.clear(); r.burnZones = []; r.strikes = [];
  const b = mob("ramasun_storm_lord"), now = 5_000_000;
  const p = player("p", b.x + 2, b.y), q = player("q", b.x + 4, b.y + 1), z = player("z", b.x + 6, b.y + 2), lone = player("l", b.x - 7, b.y + 3);
  b.skillFirstAt = 0;
  const seq: string[] = [];
  for (let i = 0; i < 6; i++) { b.cast = undefined; b.skillAt = {}; r.mobCastStart(b, p, now + i); seq.push(b.cast?.skill.id); }
  ok(seq.join() === "cleave,throw,chain,cleave,prison,throw", "วนท่าตามลำดับ", seq);
  // ขวานผ่าปฐพี: พื้นไฟฟ้าในกรวย 2 วิ
  b.cast = undefined; b.skillAt = {}; b.loopIdx = 0; r.mobCastStart(b, p, now);
  r.mobCastTick(b, b.cast.at);
  ok(r.burnZones.length === 1 && r.burnZones[0].areas.length > 10 && r.burnZones[0].until === now + 1000 + 2001, "ขวานผ่าปฐพี: พื้นไฟฟ้าทุกช่องในกรวย 2 วิ", r.burnZones[0]?.areas.length);
  // สายฟ้าโยงตัว: เริ่มที่คนไกลสุด (lone ห่าง 7) → โยงต่อไม่ได้ถ้าไม่มีใครใน 3 ช่อง
  for (const x of [p, q, z, lone]) x.hp = 1e9;
  b.cast = undefined; b.skillAt = {}; b.loopIdx = 2; r.mobCastStart(b, p, now);
  ok(b.cast.skill.id === "chain" && b.cast.areas[0].x === lone.x, "สายฟ้าโยงตัว: เตือนที่คนไกลสุด");
  r.mobCastTick(b, b.cast.at);
  ok(lone.hp < 1e9 && p.hp === 1e9 && q.hp === 1e9, "โยงตัว: คนไกลสุดยืนเดี่ยว = โดนคนเดียว");
  lone.dead = true; for (const x of [p, q, z]) x.hp = 1e9;
  b.cast = undefined; b.skillAt = {}; b.loopIdx = 2; r.mobCastStart(b, p, now);
  r.mobCastTick(b, b.cast.at);
  ok(z.hp < 1e9 && q.hp < 1e9 && p.hp < 1e9, "โยงตัว: z → q (ห่าง 2) → p (ห่าง 2) โดนต่อกันทั้ง 3", z.hp, q.hp, p.hp);
  lone.dead = false;
  // กรงอัสนี: ติด 2 คน · ระเบิดวง 2 รอบตำแหน่งตอนนั้น (ตามตัว)
  for (const x of [p, q, z, lone]) x.hp = 1e9;
  b.cast = undefined; b.skillAt = {}; b.loopIdx = 4; r.mobCastStart(b, p, now);
  ok(b.cast.skill.id === "prison" && b.cast.marks.length === 2 && b.cast.marks.includes(p.id), "กรงอัสนี: ติดตัว 2 คน (เป้าหลัก + 1)", b.cast.marks);
  const other = r.players.get(b.cast.marks.find((id: string) => id !== p.id));
  p.x += 1;   // เดินหนี: กรงตามตัว
  const bystander = player("by", p.x + 2, p.y);
  r.mobCastTick(b, b.cast.at);
  ok(b.cast.areas.length === 2 && b.cast.areas.some((a: any) => a.x === p.x && a.r === 2) && p.hp < 1e9 && other.hp < 1e9 && bystander.hp < 1e9, "กรงระเบิดรอบตัวคนที่ถูกติด (ตามตัว) โดนคนข้าง ๆ ด้วย");
  r.players.delete("by");
  // ขวานอัสนีบาต: ไปทางคนไกลสุด โดน 2 ครั้ง
  for (const x of [p, q, z, lone]) x.hp = 1e9;
  b.cast = undefined; b.skillAt = {}; b.loopIdx = 1; r.mobCastStart(b, p, now);
  ok(b.cast.skill.id === "throw" && b.cast.dx === lone.x - b.x && b.cast.dy === lone.y - b.y && b.cast.skill.hits === 2, "ขวานอัสนีบาต: พุ่งไปคนไกลสุด ไป-กลับ");
  // เรียกภูตเมฆ 50%
  b.cast = undefined; b.hp = Math.floor(b.maxHp * 0.49); b.summoned = undefined; b.aggro = p.id; b.aggroFrom = { x: b.x, y: b.y };
  ok(r.mobSummonTick(b, now) === true, "เลือด ≤50%: เตือนเรียกภูตเมฆ");
  r.mobSummonTick(b, now + 2000);
  const mins = [...r.mobs.values()].filter((x: any) => x.type === "rain_cloud_minion");
  ok(mins.length === 4 && b.minionIds.length === 4, "เกิดภูตเมฆ 4 ตัว");
  // ร่างคลั่ง + ฟ้าผ่าสุ่ม
  b.hp = Math.floor(b.maxHp * 0.29); b.rage = undefined; r.mobRageCheck(b, now);
  ok(b.rage === true, "เลือด ≤30% เข้าร่างคลั่ง");
  for (const x of [p, q, z, lone]) x.hp = 1e9;
  r.mobRageStrike(b, now + 3000);
  ok(r.strikes.length === 1 && r.strikes[0].areas.length === 3 && b.strikeAt === now + 6000, "ฟ้าผ่าสุ่ม 3 จุด ทุก 3 วิ", r.strikes[0]?.areas);
  const victims = [p, q, z, lone].filter((x) => r.strikes[0].areas.some((a: any) => Math.max(Math.abs(a.x - x.x), Math.abs(a.y - x.y)) <= a.r));
  r.strikeTick(now + 3500);
  ok(r.strikes.length === 1 && victims.every((x) => x.hp === 1e9), "ยังไม่ครบเวลาเตือน 1 วิ = ยังไม่ลง");
  r.strikeTick(now + 4000);
  ok(r.strikes.length === 0 && victims.length > 0 && victims.every((x) => x.hp < 1e9), "ครบ 1 วิ: ฟ้าผ่าลงคนในวง", victims.length);
  // ตาย: ภูตเมฆหาย ล้างฟ้าผ่า
  try { r.killMob(b, player("k", b.x, b.y + 1), now + 9000); } catch { /* ผู้เล่นจำลองไม่มีข้อมูลเควส */ }
  ok(mins.every((x: any) => !r.mobs.has(x.id)) && b.strikeAt === undefined && !b.rage, "บอสตาย: ภูตเมฆหาย ล้างสถานะ");
}
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
