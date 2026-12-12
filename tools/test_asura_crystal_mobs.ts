// มอนผลึกอสุรา (heaven7_asura_crystal_pack ผู้ใช้ส่ง 2026-11-25): mob109–114 Lv330–345 · ท่าตาม role · บอสพระราหู 4 ท่า + เรียกปีศาจคลาน 50% + จันทร์เลือด 30%
// รัน: node tools/run_test_asura_crystal_mobs.mjs
import { MapRoom } from "../server/src/MapRoom";
import { getMap, MAPS } from "../shared/map";
import { MOBS } from "../shared/game";
import { ITEMS } from "../shared/items";
import { sellPriceOf } from "../shared/lootSell";
import { MOB_RAGE, MOB_SKILLS, MOB_SKILL_LOOP, MOB_SUMMON } from "../shared/mobSkills";

let pass = 0, fail = 0;
const ok = (c: boolean, m: string, ...x: unknown[]) => { if (c) pass++; else { fail++; console.log("  ✗", m, ...x); } };
const r = new MapRoom({ getWebSockets: () => [] } as never, {} as never) as unknown as Record<string, any>;
const sent: any[] = [];
r.map = getMap("asura-crystal"); r.broadcast = (m: any) => { sent.push(m); }; r.send = () => {}; r.recalc = () => {}; r.stats = () => ({}); r.save = async () => {};
const cheb = (a: any, b: any) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

const WANT: [string, number, boolean][] = [["six_arm_crawler", 330, false], ["crystal_centipede", 332, false], ["crystal_wisp", 335, false], ["backbend_crawler", 338, false], ["crystal_golem", 341, false], ["rahu_eclipse_lord", 345, true]];
for (const [id, lv, boss] of WANT) {
  const d = MOBS[id];
  ok(!!d && d.level === lv && !!d.boss === boss && d.fierce === true, `${id} Lv${lv}${boss ? " บอส" : ""} มอนโหด`, d?.level);
  ok(!!d?.drop && !!ITEMS[d.drop.item]?.icon && (sellPriceOf(d.drop.item) ?? 0) > 0, `${id} มีวัตถุดิบดรอป ขายได้`, d?.drop);
  ok((d?.maxHp ?? 0) > 0 && (d?.atk ?? 0) > 0 && (d?.exp ?? 0) > 0, `${id} มีเลือด/ดาเมจ/EXP`);
}
ok(MOBS.rahu_eclipse_lord.noShadow === true && MOBS.rahu_eclipse_lord.respawnMs === 3_600_000, "บอสไม่มีเงา เกิดใหม่ 60 นาที");
ok(MAPS["asura-crystal"].exits.some((e) => e.to === "flame-barge") && MAPS["asura-crystal"].exits.some((e) => e.to === "violet-storm"), "ลานเพลิง ↔ ผลึกอสุรา ↔ พายุฟ้าม่วง");
const mi = MOBS.six_arm_minion;
ok(!!mi && mi.minion === true && mi.exp === 0 && !mi.drop && mi.name !== MOBS.six_arm_crawler.name, "ปีศาจคลานที่เรียก: minion ไม่ให้ EXP/ของ ชื่อไม่ซ้ำ");

r.spawnMobs();
const mobs = [...(r.mobs as Map<string, any>).values()], per: Record<string, number> = {};
for (const m of mobs) per[m.type] = (per[m.type] ?? 0) + 1;
ok(per.rahu_eclipse_lord === 1 && WANT.every(([id]) => (per[id] ?? 0) > 0), "เกิดครบ 6 ชนิด บอส 1", per);
ok(mobs.every((m) => r.map.inZone(m.type, m.x, m.y) && r.map.isWalkable(m.x, m.y)), "ทุกตัวอยู่ในเขต เดินได้");

const player = (id: string, x: number, y: number) => {
  const p: Record<string, any> = { id, userId: id, kind: "player", name: id, x, y, hp: 1e9, maxHp: 1e9, dead: false, warping: false, path: [], fx: [], der: { flee: 0, defPct: 0, defBonus: 0, perfectDodge: 0, mdefPct: 0 }, items: [], quests: {}, money: 0 };
  r.players.set(id, p); return p;
};
const mob = (t: string) => mobs.find((m) => m.type === t)!;
const hit = (m: any, p: any, now: number) => { const real = Math.random; Math.random = () => 0.99; r.mobAttack(m, p, now); Math.random = real; };
{   // ปีศาจคลานหกแขน: แทงคู่ (ดาเมจรวม = ตีปกติ 1 ครั้ง)
  r.players.clear(); r.stabs = [];
  const m = mob("six_arm_crawler"), now = 1_000_000;
  const p = player("p", m.x + 1, m.y);
  m.aggro = p.id;
  hit(m, p, now);
  const first = 1e9 - p.hp;
  ok(first > 0 && r.stabs.length === 1 && r.stabs[0].at === now + 220, "หกแขน: แทงแรก + คิวแทงที่ 2 อีก 0.22 วิ", first);
  const real = Math.random; Math.random = () => 0.99;
  r.stabTick(now + 220); Math.random = real;
  const second = 1e9 - p.hp - first;
  ok(second > 0 && r.stabs.length === 0 && Math.abs(first - second) <= Math.max(2, first * 0.25), "หกแขน: แทงที่ 2 ดาเมจใกล้แทงแรก", first, second);
  const single = MOBS.six_arm_crawler.atk ?? 0;
  ok(first + second <= single * 1.2, "แทงคู่รวมไม่เกิน ATK ตีครั้งเดียว (แบ่งครึ่ง ไม่ใช่ตีสองเท่า)", first + second, single);
  r.stabs = [{ mob: m.id, pid: p.id, at: now + 5000, mult: 0.5 }]; p.x = m.x + 5; const hp0 = p.hp;
  r.stabTick(now + 5000);
  ok(p.hp === hp0 && r.stabs.length === 0, "เป้าเดินหนีพ้นระยะ: แทงที่ 2 ไม่โดน");
  r.stabs = []; p.x = m.x + 1; p.der.flee = 1e6; m.nextAttackAt = 0;
  { const real2 = Math.random; Math.random = () => 0; r.mobAttack(m, p, now + 9000); Math.random = real2; }
  ok(r.stabs.length === 1, "แทงแรกถูกหลบ: แทงที่ 2 ยังตามมา (หลบทีละแทง)");
  p.der.flee = 0; m.elem.frozenUntil = now + 99999; const hp1 = p.hp; r.stabTick(now + 9220);
  ok(p.hp === hp1 && r.stabs.length === 0, "มอนโดนแช่แข็งระหว่างแทง: แทงที่ 2 ไม่มา"); m.elem.frozenUntil = 0;
}
{   // ตะขาบ: ระยะ 2 จับรัด (ตรึง 1 วิ)
  r.players.clear();
  const m = mob("crystal_centipede"), now = 2_000_000;
  const p = player("p", m.x + 2, m.y);
  hit(m, p, now);
  ok(MOBS.crystal_centipede.range === 2 && p.fx.some((f: any) => f.kind === "root" && f.until === now + 1000), "ตะขาบ: ระยะ 2 ตรึงขา 1 วิ", p.fx);
}
ok(MOBS.crystal_wisp.range === 6 && MOBS.crystal_wisp.magic === true, "ภูตผลึก: เวท ยิงระยะ 6");
{   // ปีศาจหงายหลัง: หายตัวแล้วโผล่หลังเป้า
  r.players.clear(); sent.length = 0;
  const m = mobs.filter((x) => x.type === "backbend_crawler").find((x) => [1, 2, 3, 4].every((d) => r.map.isWalkable(x.x + d, x.y))) ?? mob("backbend_crawler"), now = 3_000_000;   // ต้องมีพื้นโล่งทางขวา 4 ช่อง (เกิดสุ่ม)
  const p = player("p", m.x + 3, m.y);
  m.aggro = p.id; m.aggroFrom = { x: m.x, y: m.y }; m.blinkCdAt = 0; m.path = [];
  const ox = m.x;
  r.updateAggro(m, now);
  ok(m.x > p.x && Math.abs(m.y - p.y) <= 1 && cheb(m, p) === 1 && r.map.isWalkable(m.x, m.y), "หงายหลัง: ไปโผล่ฝั่งตรงข้าม (หลังเป้า)", { ox, mx: m.x, my: m.y, px: p.x });
  ok(sent.some((x) => x.t === "mob_skill" && x.skill === "blink" && x.windupMs === 1000 && x.areas?.[0]?.x === m.x), "ส่งภาพหายตัว 1 วิ ไปที่ช่องใหม่");
  ok(m.blinkUntil === now + 1000 && m.blinkCdAt === now + 8000 && m.nextAttackAt >= now + 1000, "ระหว่างหายตัวไม่ตี · พัก 8 วิ");
  const hp0 = p.hp; r.updateAggro(m, now + 500);
  ok(p.hp === hp0, "ยังหายตัวอยู่: ไม่ตี");
  r.updateAggro(m, now + 1200);
  ok(p.hp < hp0, "โผล่แล้ว: ตีเป้า");
}
{   // ยักษ์หินผลึก: ทุบวง 2 มึน 1 วิ
  r.players.clear();
  const m = mob("crystal_golem"), now = 4_000_000;
  const p = player("p", m.x + 1, m.y), q = player("q", m.x + 2, m.y + 2), far = player("f", m.x + 3, m.y);
  m.chargeAt = 0; hit(m, p, now);
  ok(p.fx.some((f: any) => f.kind === "stun" && f.until === now + 1000) && q.fx.some((f: any) => f.kind === "stun") && far.hp === 1e9, "ยักษ์หิน: ทุบวง 2 ช่อง มึน 1 วิ");
  ok(MOBS.crystal_golem.moveMs > MOBS.six_arm_crawler.moveMs, "ยักษ์หินเดินช้า หกแขนเดินเร็ว");
}
{   // บอสพระราหู
  ok(MOB_SKILLS.rahu_eclipse_lord.map((s) => s.id).join() === "rahu_claw,crystal_rain,eclipse_vortex,devour" && MOB_SKILL_LOOP.rahu_eclipse_lord.join() === "rahu_claw,crystal_rain,eclipse_vortex,rahu_claw,devour,crystal_rain", "บอส 4 ท่า วนตามแพ็ก");
  ok(MOB_SUMMON.rahu_eclipse_lord.hpPct === 50 && MOB_SUMMON.rahu_eclipse_lord.type === "six_arm_minion" && MOB_SUMMON.rahu_eclipse_lord.count === 4 && MOB_RAGE.rahu_eclipse_lord.hpPct === 30 && MOB_RAGE.rahu_eclipse_lord.atkMul === 1.35 && MOB_RAGE.rahu_eclipse_lord.cdMul === 0.7, "เรียกปีศาจคลาน 4 ตัว 50% · จันทร์เลือด 30% ATK +35% คูลดาวน์ −30%");
  r.players.clear(); r.burnZones = []; sent.length = 0;
  const b = mob("rahu_eclipse_lord"), now = 5_000_000;
  const p = player("p", b.x + 2, b.y);
  b.skillFirstAt = 0;
  const seq: string[] = [];
  for (let i = 0; i < 6; i++) { b.cast = undefined; b.skillAt = {}; r.mobCastStart(b, p, now + i); seq.push(b.cast?.skill.id); }
  ok(seq.join() === "rahu_claw,crystal_rain,eclipse_vortex,rahu_claw,devour,crystal_rain", "วนท่าตามลำดับ", seq);
  // ฝนผลึก: 12 วง
  b.cast = undefined; b.skillAt = {}; b.loopIdx = 1; r.mobCastStart(b, p, now);
  ok(b.cast.skill.id === "crystal_rain" && b.cast.areas.length === 12 && b.cast.areas[0].x === p.x, "ฝนผลึก 12 วง (วงแรกที่เป้า)", b.cast.areas.length);
  // วังวนคราส: ดูดคนในระยะ 6 มาข้างบอส แล้วระเบิดวง 3
  p.x = b.x + 5; p.y = b.y; p.hp = 1e9;
  const out = player("o", b.x - 8, b.y);   // ไกลเกิน 6: ไม่ถูกดูด
  b.cast = undefined; b.skillAt = {}; b.loopIdx = 2; r.mobCastStart(b, p, now);
  ok(b.cast.skill.id === "eclipse_vortex" && cheb(p, b) <= 2 && out.x === b.x - 8, "วังวน: ดูดเป้าห่าง 5 เข้ามาข้างบอส (คนไกล 8 ไม่โดนดูด)", cheb(p, b));
  r.mobCastTick(b, b.cast.at);
  ok(p.hp < 1e9 && out.hp === 1e9, "วังวน: ระเบิดวง 3 โดนคนที่ถูกดูดมา");
  r.players.delete("o");
  // ราหูอมจันทร์: วงแสงจันทร์ 3 วง · ยืนในวง = รอด · นอกวง = โดน + ใบ้ 3 วิ
  p.x = b.x + 2; p.y = b.y; p.hp = 1e9; p.fx = [];
  b.cast = undefined; b.skillAt = {}; b.loopIdx = 4; r.mobCastStart(b, p, now);
  ok(b.cast.skill.id === "devour" && b.cast.areas.length === 3 && b.cast.areas.every((a: any) => r.map.isWalkable(a.x, a.y) && a.r === 1), "ราหูอมจันทร์: วงแสงจันทร์ 3 วง เดินถึงได้", b.cast.areas);
  const safe = player("s", b.cast.areas[0].x, b.cast.areas[0].y + 1);
  if (b.cast.areas.some((a: any) => cheb(a, p) <= a.r)) { p.x = b.x; p.y = b.y; }   // เป้าบังเอิญยืนในวง: ย้ายออก
  sent.length = 0;
  r.mobCastTick(b, b.cast.at);
  ok(p.hp < 1e9 && safe.hp === 1e9, "นอกวง = โดน · ในวง = รอด", p.hp, safe.hp);
  ok(p.fx.some((f: any) => f.kind === "silence" && f.until === now + 3000 + 3000) && !safe.fx.some((f: any) => f.kind === "silence"), "นอกวงติดใบ้ 3 วิ", p.fx);
  ok(sent.some((x) => x.skill === "eclipse_hit" && x.marks?.includes(p.id) && !x.marks.includes(safe.id)), "ส่งโซ่ใต้ตัวคนติดใบ้");
  r.players.delete("s");
  // เรียกปีศาจคลาน 50%
  b.cast = undefined; b.hp = Math.floor(b.maxHp * 0.49); b.summoned = undefined; b.aggro = p.id; b.aggroFrom = { x: b.x, y: b.y };
  ok(r.mobSummonTick(b, now) === true, "เลือด ≤50%: เตือนเรียกปีศาจคลาน");
  r.mobSummonTick(b, now + 2000);
  const mins = [...r.mobs.values()].filter((x: any) => x.type === "six_arm_minion");
  ok(mins.length === 4 && b.minionIds.length === 4, "เกิดปีศาจคลาน 4 ตัว");
  b.hp = Math.floor(b.maxHp * 0.29); b.rage = undefined; r.mobRageCheck(b, now);
  ok(b.rage === true, "เลือด ≤30% จันทร์เลือด");
  try { r.killMob(b, player("k", b.x, b.y + 1), now + 9000); } catch { /* ผู้เล่นจำลองไม่มีข้อมูลเควส */ }
  ok(mins.every((x: any) => !r.mobs.has(x.id)) && !b.rage, "บอสตาย: ปีศาจคลานหาย ล้างสถานะ");
}
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
