// มอนภูผาน้ำตกทอง (heaven11_golden_falls_pack ผู้ใช้ส่ง 2026-11-26): mob133–138 Lv410–425 · ท่าตาม role · บอสพญานาคราช 4 ท่า + เรียกนาคบริวาร 50% + ทองหลอม 30% (น้ำพุทอง)
// รัน: node tools/run_test_golden_falls_mobs.mjs
import { MapRoom } from "../server/src/MapRoom";
import { getMap, MAPS } from "../shared/map";
import { MOBS } from "../shared/game";
import { ITEMS } from "../shared/items";
import { sellPriceOf } from "../shared/lootSell";
import { duePoison } from "../shared/statusModel";
import { MOB_RAGE, MOB_RAGE_STRIKE, MOB_SKILLS, MOB_SKILL_LOOP, MOB_SUMMON } from "../shared/mobSkills";

let pass = 0, fail = 0;
const ok = (c: boolean, m: string, ...x: unknown[]) => { if (c) pass++; else { fail++; console.log("  ✗", m, ...x); } };
const r = new MapRoom({ getWebSockets: () => [] } as never, {} as never) as unknown as Record<string, any>;
const sent: any[] = [];
r.map = getMap("golden-falls"); r.broadcast = (m: any) => { sent.push(m); }; r.send = () => {}; r.recalc = () => {}; r.stats = () => ({}); r.save = async () => {};
const cheb = (a: any, b: any) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

const WANT: [string, number, boolean][] = [["golden_makara", 410, false], ["gold_guardian_yaksha", 412, false], ["black_gold_naga", 415, false], ["golden_demon_lion", 418, false], ["amber_titan", 421, false], ["seven_head_naga_king", 425, true]];
for (const [id, lv, boss] of WANT) {
  const d = MOBS[id];
  ok(!!d && d.level === lv && !!d.boss === boss && d.fierce === true, `${id} Lv${lv}${boss ? " บอส" : ""} มอนโหด`, d?.level);
  ok(!!d?.drop && !!ITEMS[d.drop.item]?.icon && (sellPriceOf(d.drop.item) ?? 0) > 0, `${id} มีวัตถุดิบดรอป ขายได้`, d?.drop);
  ok((d?.maxHp ?? 0) > 0 && (d?.atk ?? 0) > 0 && (d?.exp ?? 0) > 0, `${id} มีเลือด/ดาเมจ/EXP`);
}
ok(MOBS.seven_head_naga_king.noShadow === true && MOBS.seven_head_naga_king.respawnMs === 3_600_000, "บอสไม่มีเงา เกิดใหม่ 60 นาที");
ok(MOBS.himmapan_ice_bear.exp < MOBS.golden_makara.exp && MOBS.himavanta_frost_queen.atk! < MOBS.seven_head_naga_king.atk!, "แรงกว่าเกาะน้ำแข็ง");
ok(MOBS.black_naga_minion.minion === true && MOBS.black_naga_minion.exp === 0 && !MOBS.black_naga_minion.drop, "นาคที่เรียก: ไม่ให้ EXP/ของ");
ok(MAPS["golden-falls"].exits.some((e) => e.to === "frost-isle" && e.entry === "east") && MAPS["golden-falls"].exits.some((e) => e.to === "heaven-12") && !MAPS["heaven-12"], "เกาะน้ำแข็ง ↔ ภูผาน้ำตกทอง · ทางขวายังไม่เปิด");

r.spawnMobs();
const mobs = [...(r.mobs as Map<string, any>).values()], per: Record<string, number> = {};
for (const m of mobs) per[m.type] = (per[m.type] ?? 0) + 1;
ok(per.seven_head_naga_king === 1 && WANT.every(([id]) => (per[id] ?? 0) > 0), "เกิดครบ 6 ชนิด บอส 1", per);
ok(mobs.every((m) => r.map.inZone(m.type, m.x, m.y) && r.map.isWalkable(m.x, m.y)), "ทุกตัวอยู่ในเขต เดินได้");

const player = (id: string, x: number, y: number) => {
  const p: Record<string, any> = { id, userId: id, kind: "player", name: id, x, y, hp: 1e6, maxHp: 1e6, dead: false, warping: false, path: [], fx: [], der: { flee: 0, defPct: 0, defBonus: 0, perfectDodge: 0, mdefPct: 0 }, items: [], quests: {}, money: 0, moveMs: 200, nextStepAt: 0 };
  r.players.set(id, p); return p;
};
const mob = (t: string) => mobs.find((m) => m.type === t)!;
const sure = (fn: () => void) => { const real = Math.random; Math.random = () => 0.99; try { fn(); } finally { Math.random = real; } };
const clearAt = (t: string, need: number[][]) => mobs.filter((x) => x.type === t).find((x) => need.every(([dx, dy]) => r.map.isWalkable(x.x + dx, x.y + dy))) ?? mob(t);
{   // มกร: เลือดไหล 2%/วิ 4 วิ (ตัวเลขแดง)
  r.players.clear(); sent.length = 0;
  const m = mob("golden_makara"), now = 1_000_000, p = player("p", m.x + 1, m.y);
  sure(() => r.mobAttack(m, p, now));
  const b = p.fx.find((f: any) => f.kind === "bleed");
  ok(!!b && b.power === 20000 && b.until === now + 4000, "มกร: เลือดไหล 2% ของเลือดสูงสุด 4 วิ", b);
  const ticks = duePoison(p.fx, now + 1000);
  ok(ticks.length === 1 && ticks[0].kind === "bleed", "เลือดไหลทุก 1 วิ (บอกชนิดให้ client)", ticks);
  r.poisonHit(p, 100, m.id, now, "bleed");
  ok(sent.some((x) => x.t === "hit" && x.tick && x.tk === "bleed"), "ส่งชนิดดาเมจต่อวิ (สีแดง)");
}
{   // ยักษ์ทวารบาล: ฟันไขว้ 2 ครั้ง · เลือดต่ำคลั่งตีเร็ว 30%
  r.players.clear(); r.stabs = [];
  const m = mob("gold_guardian_yaksha"), p = player("p", m.x + 1, m.y), now = 2_000_000;
  m.aggro = p.id; sure(() => r.mobAttack(m, p, now));
  const gapFull = m.nextAttackAt - now;
  m.hp = Math.floor(m.maxHp * 0.25); sure(() => r.mobAttack(m, p, now + 5000));
  const gapLow = m.nextAttackAt - (now + 5000);
  ok(r.stabs.length >= 1 && gapLow < gapFull && Math.abs(gapLow - gapFull / 1.3) <= 2, "ยักษ์ทวารบาล: ฟันคู่ · เลือด ≤30% ตีเร็วขึ้น 30%", gapFull, gapLow);
}
{   // นาคบริวาร: ลูกพิษ 1.5%/วิ 5 วิ ระยะ 6
  r.players.clear();
  const m = mob("black_gold_naga"), p = player("p", m.x + 4, m.y);
  sure(() => r.mobAttack(m, p, 3_000_000));
  ok(MOBS.black_gold_naga.range === 6 && p.fx.some((f: any) => f.kind === "poison" && f.power === 15000), "นาคบริวาร: เวท 6 ช่อง พิษ 1.5%/วิ");
}
{   // สิงห์: กระโจนจากระยะ 3–4 · ตะปบตรึง 1 วิ
  r.players.clear(); r.burnZones = [];
  const m = clearAt("golden_demon_lion", [[1, 0], [2, 0], [3, 0], [4, 0]]), now = 4_000_000;
  const p = player("p", m.x + 4, m.y);
  m.aggro = p.id; m.aggroFrom = { x: m.x, y: m.y }; m.chargeAt = 0; m.path = []; m.rushing = false;
  r.updateAggro(m, now);
  ok(m.rushing === true, "สิงห์: ห่าง 4 ช่อง = กระโจน");
  sure(() => r.mobAttack(m, p, now + 300));
  ok(p.fx.some((f: any) => f.kind === "root" && f.until === now + 300 + 1000) && r.burnZones.length === 0, "สิงห์: ตะปบแล้วตรึง 1 วิ (ไม่ทิ้งพื้น)");
}
{   // อสูรหินอำพัน: ทุบวง 2 ผลักถอย 2 ไม่มึน
  r.players.clear();
  const m = clearAt("amber_titan", [[1, 0], [2, 0], [3, 0], [4, 0]]), now = 5_000_000;
  const p = player("p", m.x + 1, m.y), q = player("q", m.x + 2, m.y);
  m.chargeAt = 0; sure(() => r.mobAttack(m, p, now));
  ok(p.x > m.x + 1 && !p.fx.some((f: any) => f.kind === "stun") && q.hp < 1e6, "อสูรหิน: ทุบวง 2 ผลักถอย ไม่มึน", p.x - m.x);
}
{   // บอส
  ok(MOB_SKILLS.seven_head_naga_king.map((s) => s.id).join() === "naga_tail,naga_venom,naga_flood,naga_bind" && MOB_SKILL_LOOP.seven_head_naga_king.join() === "naga_tail,naga_venom,naga_flood,naga_tail,naga_bind,naga_venom", "บอส 4 ท่า วนตามแพ็ก");
  ok(MOB_SUMMON.seven_head_naga_king.type === "black_naga_minion" && MOB_RAGE.seven_head_naga_king.hpPct === 30 && MOB_RAGE_STRIKE.seven_head_naga_king.count === 4, "เรียกนาคบริวาร 50% · ทองหลอม 30% น้ำพุทอง 4 จุด");
  r.players.clear(); r.burnZones = []; r.strikes = []; sent.length = 0;
  const b = mob("seven_head_naga_king"), now = 6_000_000;
  const p = player("p", b.x + 2, b.y);
  b.skillFirstAt = 0;
  const seq: string[] = [];
  for (let i = 0; i < 6; i++) { b.cast = undefined; b.skillAt = {}; r.mobCastStart(b, p, now + i); seq.push(b.cast?.skill.id); }
  ok(seq.join() === "naga_tail,naga_venom,naga_flood,naga_tail,naga_bind,naga_venom", "วนท่าตามลำดับ", seq);
  // พิษเจ็ดเศียร: 7 ลูกเป็นพัดไปทางคนไกลสุด · แอ่งพิษค้าง 6 วิ
  const far = player("f", b.x + 6, b.y);
  b.cast = undefined; b.skillAt = {}; b.loopIdx = 1; r.mobCastStart(b, p, now);
  const areas = b.cast.areas;
  ok(areas.length >= 4 && areas.length <= 7 && areas.every((a: any) => a.x > b.x - 2 && cheb(a, b) >= 3 && cheb(a, b) <= 8), "พิษเจ็ดเศียร: ลูกพิษเป็นพัดไปทางคนไกลสุด ระยะ 4–7.5", areas);
  r.mobCastTick(b, b.cast.at);
  ok(r.burnZones.length === 1 && r.burnZones[0].mul === 0.3 && r.burnZones[0].until === now + 900 + 6001, "แอ่งพิษค้าง 6 วิ 30%/วิ");
  r.burnZones = []; r.players.delete("f");
  // ธารทองท่วมลาน: ระลอก 1 แถว y-6.4/-0.8/4.8 ไปขวา · ระลอก 2 สลับแถวไปซ้าย · โดนแล้วซัด 4 ช่อง
  const inA = player("a", b.x - 3, b.y - 1), gapP = player("g", b.x - 3, b.y + 2 - 0);   // a = แถว -0.8 (ระลอก 1) · g = แถว +2 (ระลอก 2)
  for (const x of [p, inA, gapP]) x.hp = 1e6;
  p.x = b.x - 3; p.y = b.y - 3;   // ระหว่างแถว (-3 ไม่อยู่ในแถว -0.8±1.15 / -3.6±1.15 ? -3 อยู่ใน -3.6 → ระลอก 2)
  b.cast = undefined; b.skillAt = {}; b.loopIdx = 2; r.mobCastStart(b, inA, now);
  ok(b.cast.skill.id === "naga_flood", "ธารทองท่วมลาน");
  const ax0 = inA.x, gx0 = gapP.x;
  r.mobCastTick(b, b.cast.at);
  ok(inA.hp < 1e6 && inA.x > ax0 && gapP.hp === 1e6, "ระลอก 1: แถวที่โดนถูกซัดไปทางขวา · แถวระลอก 2 ยังไม่โดน", inA.x - ax0);
  r.mobCastTick(b, b.cast.at + 1900);
  ok(gapP.hp < 1e6 && gapP.x < gx0, "ระลอก 2 (สลับแถว): ถูกซัดไปทางซ้าย", gapP.x - gx0);
  for (const id of ["a", "g"]) r.players.delete(id);
  // นาคพันธนาการ: ตรา 2 คน · ตรึง 2.5 วิ แล้วน้ำพุทอง 220%
  p.x = b.x + 2; p.y = b.y; p.hp = 1e6; p.fx = [];
  const q = player("q", b.x - 2, b.y);
  b.cast = undefined; b.skillAt = {}; b.loopIdx = 4; r.mobCastStart(b, p, now);
  ok(b.cast.skill.id === "naga_bind" && b.cast.marks.length === 2, "นาคพันธนาการ: ตรา 2 คน");
  r.strikes = [];
  r.mobCastTick(b, b.cast.at);
  ok([p, q].every((x) => x.fx.some((f: any) => f.kind === "root" && f.until === now + 2000 + 2500)) && p.hp === 1e6 && r.strikes.length === 1 && sent.some((x) => x.skill === "naga_geyser"), "ตรึง 2.5 วิ (ยังไม่มีดาเมจ) + คิวน้ำพุทอง");
  r.strikeTick(now + 2000 + 2500);
  ok(p.hp < 1e6 && q.hp < 1e6 && r.strikes.length === 0, "จบตรึง: น้ำพุทองใต้ตัวโดนทั้ง 2 คน");
  // เรียกนาคบริวาร 50% · ทองหลอม 30%
  b.cast = undefined; b.hp = Math.floor(b.maxHp * 0.49); b.summoned = undefined; b.aggro = p.id; b.aggroFrom = { x: b.x, y: b.y };
  ok(r.mobSummonTick(b, now) === true, "เลือด ≤50%: เตือนเรียกนาคบริวาร");
  r.mobSummonTick(b, now + 2000);
  ok([...r.mobs.values()].filter((x: any) => x.type === "black_naga_minion").length === 4, "เกิดนาคบริวาร 4 ตัว");
  b.hp = Math.floor(b.maxHp * 0.29); b.rage = undefined; r.mobRageCheck(b, now);
  r.strikes = []; r.mobRageStrike(b, now + 100);
  ok(b.rage === true && r.strikes[0]?.areas.length === 4, "ทองหลอม: น้ำพุทอง 4 จุด");
  try { r.killMob(b, player("k", b.x, b.y + 1), now + 60_000); } catch { /* ผู้เล่นจำลองไม่มีข้อมูลเควส */ }
  ok([...r.mobs.values()].every((x: any) => x.type !== "black_naga_minion") && !b.rage, "บอสตาย: นาคบริวารหาย");
}
{ // ลดค่าหลบ/พลังโจมตี h7–h11 (ผู้ใช้ยืนยัน 2026-12-03): มอนธรรมดาหลบไม่เกิน 530/540/550/560/570 · บอสไม่เพิ่ม · ATK เฉลี่ย ~10.5k–14.5k
  const MAPS5: [string, number, number][] = [["asura-crystal", 530, 10500], ["violet-storm", 540, 11500], ["wind-gate", 550, 12500], ["frost-isle", 560, 13500], ["golden-falls", 570, 14500]];
  for (const [id, cap, atk] of MAPS5) {
    const ms = Object.keys(getMap(id).zones).map((k) => MOBS[k]).filter((x) => x && x.maxHp > 1), ns = ms.filter((x) => !x.boss), bo = ms.find((x) => x.boss);
    const avg = ns.reduce((a, x) => a + x.atk!, 0) / ns.length;
    ok(ns.every((x) => x.flee! <= cap) && Math.abs(avg - atk) / atk < 0.03 && !!bo && bo.flee! <= 700 && bo.atk! < 24_000, `${id}: หลบ ≤ ${cap} · ATK เฉลี่ย ≈ ${atk}`, ns.map((x) => [x.atk, x.flee]), bo && [bo.atk, bo.flee]);
  }
}
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
