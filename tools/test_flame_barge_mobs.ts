// มอนลานเพลิงเรือทอง (heaven6_flame_barge_pack ผู้ใช้ส่ง 2026-11-25): mob103–108 Lv310–325 · ท่าตาม role · บอสทศกัณฐ์ 4 ท่า + เรียกพล + คลั่ง
// รัน: node tools/run_test_flame_barge_mobs.mjs
import { MapRoom } from "../server/src/MapRoom";
import { getMap, MAPS } from "../shared/map";
import { MOBS } from "../shared/game";
import { ITEMS } from "../shared/items";
import { sellPriceOf } from "../shared/lootSell";
import { MOB_RAGE, MOB_SKILLS, MOB_SKILL_LOOP, MOB_SUMMON } from "../shared/mobSkills";
import { duePoison } from "../shared/statusModel";

let pass = 0, fail = 0;
const ok = (c: boolean, m: string, ...x: unknown[]) => { if (c) pass++; else { fail++; console.log("  ✗", m, ...x); } };
const r = new MapRoom({ getWebSockets: () => [] } as never, {} as never) as unknown as Record<string, any>;
r.map = getMap("flame-barge"); r.broadcast = () => {}; r.send = () => {}; r.recalc = () => {}; r.stats = () => ({}); r.save = async () => {};

const WANT: [string, number, boolean][] = [["flame_soldier", 310, false], ["flame_oarsman", 312, false], ["flame_archer", 315, false], ["flame_sorceress", 318, false], ["flame_brute", 321, false], ["thotsakan_flame_king", 325, true]];
for (const [id, lv, boss] of WANT) {
  const d = MOBS[id];
  ok(!!d && d.level === lv && !!d.boss === boss && d.fierce === true, `${id} Lv${lv}${boss ? " บอส" : ""} มอนโหด`, d?.level);
  ok(!!d?.drop && !!ITEMS[d.drop.item]?.icon && (sellPriceOf(d.drop.item) ?? 0) > 0, `${id} มีวัตถุดิบดรอป ขายได้`, d?.drop);
  ok((d?.maxHp ?? 0) > 0 && (d?.atk ?? 0) > 0 && (d?.exp ?? 0) > 0, `${id} มีเลือด/ดาเมจ/EXP`, d?.maxHp, d?.atk, d?.exp);
}
ok(MOBS.thotsakan_flame_king.noShadow === true && MOBS.thotsakan_flame_king.respawnMs === 3_600_000, "บอสไม่มีเงา เกิดใหม่ 60 นาที");
ok(MAPS["golden-tree"].exits.some((e) => e.to === "flame-barge" && e.entry === "west") && MAPS["flame-barge"].exits.some((e) => e.to === "golden-tree" && e.entry === "east"), "ต้นไม้ทอง ↔ ลานเพลิง เชื่อมกัน");
ok(MAPS["flame-barge"].exits.some((e) => e.to === "asura-crystal" && e.entry === "west") && MAPS["asura-crystal"].exits.some((e) => e.to === "flame-barge" && e.entry === "east"), "ลานเพลิง ↔ ผลึกอสุรา เชื่อมกัน");
ok(MAPS["asura-crystal"].exits.some((e) => e.to === "violet-storm" && e.entry === "west") && MAPS["violet-storm"].exits.some((e) => e.to === "asura-crystal" && e.entry === "east") && Object.keys(MAPS["asura-crystal"].zones).length > 0, "ผลึกอสุรา ↔ พายุฟ้าม่วง เชื่อมกัน · ผลึกอสุรามีมอนแล้ว (heaven7 pack)");
const m0 = MOBS.flame_soldier_minion;
ok(!!m0 && m0.minion === true && m0.exp === 0 && !m0.drop && m0.money[1] === 0, "พลยักษ์ที่เรียก: ไม่ให้ EXP/ของ/เบี้ย");

r.spawnMobs();
const mobs = [...(r.mobs as Map<string, any>).values()], per: Record<string, number> = {};
for (const m of mobs) per[m.type] = (per[m.type] ?? 0) + 1;
ok(per.thotsakan_flame_king === 1 && WANT.every(([id]) => (per[id] ?? 0) > 0), "เกิดครบ 6 ชนิด บอส 1", per);
ok(mobs.every((m) => r.map.inZone(m.type, m.x, m.y) && r.map.isWalkable(m.x, m.y)), "ทุกตัวอยู่ในเขต เดินได้");

const player = (id: string, x: number, y: number) => {
  const p: Record<string, any> = { id, userId: id, kind: "player", name: id, x, y, hp: 1e9, maxHp: 1e9, dead: false, warping: false, path: [], fx: [], der: { flee: 0, defPct: 0, defBonus: 0, perfectDodge: 0, mdefPct: 0 }, items: [], quests: {}, money: 0 };
  r.players.set(id, p); return p;
};
const mob = (t: string) => mobs.find((m) => m.type === t)!;
const hit = (m: any, p: any, now: number) => { const real = Math.random; Math.random = () => 0.99; r.mobAttack(m, p, now); Math.random = real; };
{
  r.players.clear();
  const m = mob("flame_soldier"), p = player("p", m.x, m.y + 1), now = 1_000_000;
  hit(m, p, now);
  const b = p.fx.find((f: any) => f.kind === "burn");
  ok(!!b && b.power === 1e7 && b.until === now + 3000, "พลทหาร: ติดไฟ 1% HP ต่อวิ 3 วิ", p.fx);
  ok(duePoison(p.fx, now + 1000).length === 1, "ติดไฟเสียเลือดทุกวิ (แบบพิษ)");
}
{
  r.players.clear();
  const m = mob("flame_oarsman"), now = 2_000_000;
  const p = player("p", m.x + 2, m.y), q = player("q", m.x + 1, m.y + 1), back = player("b", m.x - 2, m.y);
  const px = p.x, qx = q.x;
  m.chargeAt = 0;
  hit(m, p, now);
  ok(q.hp < 1e9 && back.hp === 1e9, "ฝีพาย: กวาดพัดหน้าตัวโดนคนข้าง ๆ ไม่โดนคนข้างหลัง", q.hp, back.hp);
  ok(p.x !== px || q.x !== qx || p.path.length + q.path.length > 0 || m.chargeAt === now + 4000, "ฝีพาย: ผลักถอย (พักทุก 4 วิ)", m.chargeAt - now);
}
{
  r.players.clear();
  const m = mob("flame_archer"), now = 3_000_000;
  ok(MOBS.flame_archer.range === 7 && MOBS.flame_archer.kite === 2, "นักธนูยิง 7 ช่อง ถอยหนีเมื่อเข้าใกล้ 2 ช่อง");
  const p = player("p", m.x + 1, m.y);
  m.aggro = p.id; m.aggroFrom = { x: m.x, y: m.y }; m.fleeUntil = 0; m.path = [];
  r.updateAggro(m, now);
  ok(m.path.length > 0 && m.fleeUntil === now + 1200, "นักธนู: ผู้เล่นประชิด = ถอยหนี", m.path.length);
}
{
  r.players.clear();
  const m = mob("flame_sorceress"), now = 4_000_000;
  const p = player("p", m.x, m.y + 3), q = player("q", m.x + 1, m.y + 3), far = player("f", m.x + 5, m.y + 6);
  hit(m, p, now);
  ok(MOBS.flame_sorceress.magic === true && MOBS.flame_sorceress.range === 5 && p.hp < 1e9 && q.hp < 1e9 && far.hp === 1e9, "นางยักษ์: ลูกไฟเวท 5 ช่อง ระเบิดวง 1", q.hp, far.hp);
}
{
  r.players.clear();
  const m = mob("flame_brute"), now = 5_000_000;
  const p = player("p", m.x, m.y + 1), q = player("q", m.x + 2, m.y), far = player("f", m.x + 4, m.y);
  m.chargeAt = 0;
  hit(m, p, now);
  ok(p.fx.some((f: any) => f.kind === "stun" && f.until === now + 1000) && q.fx.some((f: any) => f.kind === "stun") && q.hp < 1e9 && far.hp === 1e9, "กุมภัณฑ์: ทุบพื้นวง 2 ช่อง มึน 1 วิ");
  const n0 = p.fx.length; p.fx = []; hit(m, p, now + 2000);
  ok(!p.fx.some((f: any) => f.kind === "stun"), "กุมภัณฑ์: ทุบพื้นพัก 6 วิ (ระหว่างนั้นตีปกติ)", n0);
}
{   // บอส
  const sk = MOB_SKILLS.thotsakan_flame_king;
  ok(sk.map((s) => s.id).join() === "slash,flurry,rain,disc" && MOB_SKILL_LOOP.thotsakan_flame_king.join() === "slash,flurry,disc,rain,slash,flurry", "บอส 4 ท่า วนตามแพ็ก");
  ok(MOB_RAGE.thotsakan_flame_king.hpPct === 30 && MOB_RAGE.thotsakan_flame_king.atkMul === 1.35 && MOB_SUMMON.thotsakan_flame_king.hpPct === 60 && MOB_SUMMON.thotsakan_flame_king.count === 4, "คลั่ง 30% ATK +35% · เรียกพล 60% 4 ตัว");
  r.players.clear();
  const b = mob("thotsakan_flame_king"), now = 6_000_000;
  const p = player("p", b.x + 2, b.y), q = player("q", b.x - 1, b.y + 7);
  b.skillFirstAt = 0;
  const seq: string[] = [];
  for (let i = 0; i < 6; i++) { b.cast = undefined; b.skillAt = {}; r.mobCastStart(b, p, now + i); seq.push(b.cast?.skill.id); }
  ok(seq.join() === "slash,flurry,disc,rain,slash,flurry", "วนท่าตามลำดับ", seq);
  // พายุศาสตรา: 5 ครั้ง
  b.cast = undefined; b.skillAt = {}; b.loopIdx = 1; r.mobCastStart(b, p, now);
  const c = b.cast, hp0 = p.hp;
  r.mobCastTick(b, c.at); const hp1 = p.hp;
  r.mobCastTick(b, c.at + 180 * 4 + 1);
  ok(c.skill.id === "flurry" && hp1 < hp0 && p.hp < hp1 && c.hitN === 5 && c.done, "พายุศาสตรา: โดน 5 ครั้ง", c.hitN);
  // จักรทอง: ไปทางคนไกลสุด โดน 2 ครั้ง
  p.hp = 1e9; q.hp = 1e9;
  b.cast = undefined; b.skillAt = {}; b.loopIdx = 2; r.mobCastStart(b, p, now);
  ok(b.cast.skill.id === "disc" && b.cast.dx === q.x - b.x && b.cast.dy === q.y - b.y, "จักรทอง: พุ่งไปทางคนไกลสุด");
  r.mobCastTick(b, b.cast.at); const qa = q.hp; r.mobCastTick(b, b.cast.at + 600);
  ok(qa < 1e9 && q.hp < qa, "จักรทอง: ไปแล้วกลับ โดน 2 ครั้ง", qa, q.hp);
  // ฝนเพลิง: วงไฟค้างพื้น 3 วิ เผาทุกวิ
  b.cast = undefined; b.skillAt = {}; b.loopIdx = 3; r.mobCastStart(b, p, now);
  ok(b.cast.skill.id === "rain" && b.cast.areas.length === 10 && b.cast.areas[0].x === p.x, "ฝนเพลิง: 10 วง วงแรกที่เป้า");
  r.mobCastTick(b, b.cast.at);
  ok(r.burnZones.length === 1 && r.burnZones[0].until === b.cast.at + 3001, "ฝนเพลิง: วงไฟค้างพื้น 3 วิ (เผาครบ 3 ครั้ง)");
  const hb = p.hp; r.burnZoneTick(b.cast.at + 1000);
  ok(p.hp < hb, "วงไฟเผาคนที่ยืนอยู่");
  const h3 = p.hp; r.burnZoneTick(b.cast.at + 2000); r.burnZoneTick(b.cast.at + 3000);
  ok(p.hp < h3, "วงไฟเผาครั้งที่ 2 และ 3");
  r.burnZoneTick(b.cast.at + 3002);
  ok(r.burnZones.length === 0, "วงไฟหมดเวลาแล้วหาย");
  // เรียกพลยักษ์ 60%
  b.cast = undefined; b.hp = Math.floor(MOBS.thotsakan_flame_king.maxHp * 0.59); b.summoned = undefined;
  ok(r.mobSummonTick(b, now) === true && b.summonAt === now + 2000 && b.summonPts.length === 4, "เลือด ≤60%: เตือนเรียกพล 2 วิ ยืนนิ่ง", b.summonPts);
  ok(r.mobSummonTick(b, now + 1000) === true, "ระหว่างเตือนยังไม่เกิด");
  r.mobSummonTick(b, now + 2000);
  const mins = [...r.mobs.values()].filter((x: any) => x.type === "flame_soldier_minion");
  ok(mins.length === 4 && b.minionIds.length === 4 && r.mobSummonTick(b, now + 3000) === false, "เกิดพลยักษ์ 4 ตัว ครั้งเดียว");
  // ร่างคลั่ง 30%
  b.hp = Math.floor(MOBS.thotsakan_flame_king.maxHp * 0.29); b.rage = undefined;
  r.mobRageCheck(b, now);
  ok(b.rage === true, "เลือด ≤30% เข้าร่างคลั่ง");
  b.cast = undefined; b.skillAt = {}; b.loopIdx = 0; r.mobCastStart(b, p, now);
  ok(b.skillAt.slash === now + Math.round(6000 * 0.7), "ร่างคลั่ง: คูลดาวน์ -30%");
  // บอสตาย: พลยักษ์หาย
  const killer = player("k", b.x, b.y + 1);
  try { r.killMob(b, killer, now + 5000); } catch { /* ผู้เล่นจำลองไม่มีข้อมูลเควส · ล้างลูกน้องทำก่อนแจก EXP */ }
  ok(mins.every((x: any) => !r.mobs.has(x.id)) && b.minionIds === undefined && b.summoned === undefined && b.rage === undefined, "บอสตาย: พลยักษ์หายไปด้วย · ล้างสถานะ");
  ok(b.respawnAt === now + 5000 + 3_600_000, "บอสเกิดใหม่ 60 นาที", b.respawnAt - now - 5000);
  // ตายเงียบ (พิษ/ไหม้หลังคนตีออกไป): ล้างสถานะ + ลูกน้องหาย + เวลาเกิดบอสถูก
  b.alive = true; b.hp = Math.floor(b.maxHp * 0.5); b.summoned = undefined; b.cast = undefined; b.aggro = p.id; b.aggroFrom = { x: b.x, y: b.y };
  r.mobSummonTick(b, now + 10_000); r.mobSummonTick(b, now + 12_000);
  const mins2 = [...r.mobs.values()].filter((x: any) => x.type === "flame_soldier_minion");
  b.rage = true;
  r.silentKill(b, now + 13_000);
  ok(mins2.length === 4 && mins2.every((x: any) => !r.mobs.has(x.id)) && !b.rage && !b.summoned && b.respawnAt === now + 13_000 + 3_600_000, "ตายเงียบ: พลยักษ์หาย ล้างสถานะ เกิดใหม่ 60 นาที");
  // เลิกสู้จนฟื้นเต็ม: เริ่มใหม่หมด
  b.alive = true; b.hp = b.maxHp; b.aggro = null; b.rage = true; b.summoned = true;
  r.regenMob(b, now + 20_000);
  ok(!b.rage && !b.summoned, "เลิกสู้แล้วฟื้นเต็ม: ไม่คลั่งค้าง เรียกพลได้อีกรอบ");
  // ระหว่างเตือนเรียกพลแล้วเป้าหาย: ยกเลิก
  b.hp = Math.floor(b.maxHp * 0.5); b.summoned = undefined; b.aggro = p.id; b.aggroFrom = { x: b.x, y: b.y };
  r.mobSummonTick(b, now + 30_000); r.dropAggro(b, now + 30_500);
  ok(b.summonAt === undefined && !b.summoned, "เป้าหายระหว่างเตือนเรียกพล: ยกเลิก รอเรียกใหม่");
}
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
