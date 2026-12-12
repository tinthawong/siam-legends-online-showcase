// มอนบึงบัวมังกรทอง (heaven4_lotus_marsh_pack ผู้ใช้ส่ง 2026-11-23): mob091–096 Lv270–285 ตามผัง · AI ตาม role ในแพ็ก
// รัน: node tools/run_test_lotus_marsh_mobs.mjs
import { MapRoom } from "../server/src/MapRoom";
import { getMap, MAPS } from "../shared/map";
import { MOBS } from "../shared/game";
import { ITEMS } from "../shared/items";
import { sellPriceOf } from "../shared/lootSell";
import { MOB_SKILLS, mobSkillLine } from "../shared/mobSkills";
import { FIERCE_MAPS } from "../shared/monsterTuningConfig";
import { aggroRangeOf } from "../shared/aggroConfig";
import { MOB_ASPD_MS } from "../shared/constants";

let pass = 0, fail = 0;
const ok = (c: boolean, m: string, ...x: unknown[]) => { if (c) pass++; else { fail++; console.log("  ✗", m, ...x); } };
const room = (id: string) => { const r = new MapRoom({ getWebSockets: () => [] } as never, {} as never) as unknown as Record<string, any>; r.map = getMap(id); r.broadcast = () => {}; r.send = () => {}; return r; };

const WANT: [string, number, boolean][] = [["golden_lotus_crab", 270, false], ["jade_egret", 272, false], ["glasswing_dragonfly", 275, false], ["lotus_water_buffalo", 278, false], ["jade_dragon_water_spirit", 281, false], ["dragon_scale_guard", 285, true]];
for (const [id, lv, boss] of WANT) {
  const d = MOBS[id];
  ok(!!d && d.level === lv && !!d.boss === boss, `${id} Lv${lv}${boss ? " บอส" : ""}`, d?.level);
  ok(!!d?.drop && !!ITEMS[d.drop.item]?.icon && ITEMS[d.drop.item].kind === "material" && (sellPriceOf(d.drop.item) ?? 0) > 0, `${id} มีวัตถุดิบดรอปพร้อมไอคอน ขายได้`, d?.drop, d && sellPriceOf(d.drop!.item));
  ok(d?.fierce === true && aggroRangeOf("golden-lotus-marsh", d) > 0, `${id} มอนโหด (ตีก่อน) แบบแมพสวรรค์ตั้งแต่ป่าไผ่`);
}
ok(FIERCE_MAPS.has("บึงบัวมังกรทอง"), "บึงบัวอยู่ในรายชื่อแมพโหด");
ok(MOBS.jade_egret.range === 6 && MOBS.jade_dragon_water_spirit.range === 5 && MOBS.glasswing_dragonfly.range === 2 && !MOBS.golden_lotus_crab.range, "ระยะตี: นกกระยาง 6 · ภูตน้ำ 5 · แมงปอ 2 · ปูประชิด");
ok(MOBS.golden_lotus_crab.aspdMs === 1200 && MOBS.jade_dragon_water_spirit.aspdMs === 2000 && !MOBS.bamboo_leopard.aspdMs, "ความเร็วตีรายตัว (มอนเดิมใช้ค่ากลาง)");
ok(MOBS.dragon_scale_guard.noShadow === true && MOBS.dragon_scale_guard.respawnMs === 3_600_000, "บอสไม่มีเงา เกิดใหม่ 60 นาที");
ok(MAPS["bamboo-lion"].exits.some((e) => e.to === "golden-lotus-marsh" && e.entry === "west") && MAPS["golden-lotus-marsh"].exits.some((e) => e.to === "bamboo-lion" && e.entry === "east"), "ป่าไผ่ ↔ บึงบัว เชื่อมกัน");

const r = room("golden-lotus-marsh");
r.spawnMobs();
const mobs = [...(r.mobs as Map<string, any>).values()], per: Record<string, number> = {};
for (const m of mobs) per[m.type] = (per[m.type] ?? 0) + 1;
ok(per.dragon_scale_guard === 1 && per.golden_lotus_crab === per.jade_egret && per.golden_lotus_crab > 0 && per.glasswing_dragonfly > 0 && per.lotus_water_buffalo > 0 && per.jade_dragon_water_spirit > 0, "เกิดครบ 6 ชนิด บอส 1", per);
ok(mobs.every((m) => r.map.inZone(m.type, m.x, m.y) && r.map.isWalkable(m.x, m.y)), "ทุกตัวอยู่ในเขต เดินได้");

// AI ตาม role (ตีผู้เล่นจำลอง)
const player = (x: number, y: number) => {
  const p: Record<string, any> = { id: "p", kind: "player", name: "ทดสอบ", x, y, hp: 1e9, maxHp: 1e9, dead: false, warping: false, path: [], fx: [], der: { flee: 0, defPct: 0, defBonus: 0, perfectDodge: 0, mdefPct: 50 }, items: [], quests: {} };
  r.players.set("p", p); return p;
};
r.recalc = () => {}; r.stats = () => ({});
const mob = (t: string) => mobs.find((m) => m.type === t)!;
{
  const m = mob("jade_dragon_water_spirit"), p = player(m.x, m.y + 1), now = 2_000_000;
  const real = Math.random; Math.random = () => 0.99;   // ไม่หลบ
  r.mobAttack(m, p, now);
  Math.random = real;
  ok(p.hp < 1e9 && p.fx.some((f: any) => f.kind === "slow" && f.power === 30 && f.until === now + 3000), "ภูตน้ำ: ตีโดนแล้วช้า 30% 3 วิ", p.fx);
  ok(m.nextAttackAt === now + 2000, "ภูตน้ำตีทุก 2 วิ", m.nextAttackAt - now);
  const lost = 1e9 - p.hp, atk = MOBS.jade_dragon_water_spirit.atk!;
  ok(lost >= Math.floor(atk * 0.9 * 0.5) - 1 && lost <= Math.ceil(atk * 1.1 * 0.5) + 1, "ภูตน้ำ: ดาเมจเวท หัก MDEF 50%", lost, atk);
}
{
  const m = mob("lotus_water_buffalo"), now = 3_000_000;
  let px = m.x + 1, py = m.y;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (r.map.isWalkable(m.x + dx * 3, m.y + dy * 3) && r.map.isWalkable(m.x + dx * 2, m.y + dy * 2) && r.map.isWalkable(m.x + dx, m.y + dy)) { px = m.x + dx; py = m.y + dy; break; }
  const p = player(px, py), d0 = Math.max(Math.abs(p.x - m.x), Math.abs(p.y - m.y));
  const real = Math.random; Math.random = () => 0.99;
  r.mobAttack(m, p, now);
  const d1 = Math.max(Math.abs(p.x - m.x), Math.abs(p.y - m.y));
  r.mobAttack(m, p, now + 1700);
  const d2 = Math.max(Math.abs(p.x - m.x), Math.abs(p.y - m.y));
  Math.random = real;
  ok(d1 === d0 + 2, "ควายน้ำ: ชนแล้วผลักถอย 2 ช่อง", d0, d1);
  ok(d2 === d1, "ควายน้ำ: ผลักได้อีกหลังพัก 6 วิ (ตีถัดไปไม่ผลัก)", d1, d2);
  ok(m.nextAttackAt === now + 1700 + 1700, "ควายตีทุก 1.7 วิ");
}
{
  const m = mob("golden_lotus_crab"), p = player(m.x + 1, m.y), now = 4_000_000;
  r.mobAttack(m, p, now);
  ok(m.nextAttackAt === now + 1200 && !p.fx.some((f: any) => f.kind === "slow" && f.until > now + 3500), "ปู: ตีทุก 1.2 วิ ไม่มีผลพิเศษ");
  const L = mob("golden_lotus_crab"); void L; void MOB_ASPD_MS;
}
{   // บอส: สกิลแทงเส้น 4 ช่อง + กวาดรอบตัว 3 ช่อง
  const sk = MOB_SKILLS.dragon_scale_guard;
  ok(sk?.length === 2 && sk[0].len === 4 && sk[0].cooldownMs === 8000 && sk[1].radius === 3 && !sk[1].len && sk[1].cooldownMs === 15000, "บอส: แทงเส้น 4 ช่อง ทุก 8 วิ · กวาด 3 ช่อง ทุก 15 วิ");
  ok(JSON.stringify(mobSkillLine(10, 10, 1, 0, 4)) === JSON.stringify([{ x: 11, y: 10 }, { x: 12, y: 10 }, { x: 13, y: 10 }, { x: 14, y: 10 }]), "ช่องสกิลเส้น");
  { let all = true; for (let dx = -4; dx <= 4; dx++) for (let dy = -4; dy <= 4; dy++) { if (!dx && !dy) continue; if (!mobSkillLine(0, 0, dx, dy, 4).some((c) => c.x === dx && c.y === dy)) all = false; } ok(all, "เส้นแทงผ่านเป้าทุกตำแหน่งในระยะ 4 (รวมยืนเฉียง)"); }
  const b = mob("dragon_scale_guard"), now = 5_000_000;
  const p = player(b.x + 2, b.y);
  b.skillFirstAt = 0; b.skillAt = { sweep: now + 99_999 };   // บังคับแทงเส้น
  ok(r.mobCastStart(b, p, now) === true && b.cast?.skill.id === "trident" && b.cast.dx === 2 && b.cast.dy === 0, "บอสร่ายแทงไปทางเป้า (ขวา)", b.cast);
  const q: Record<string, any> = { ...player(b.x, b.y + 2), id: "q" }; r.players.set("q", q);   // ยืนนอกเส้น
  r.players.set("p", p);
  r.mobCastTick(b, now + 1100);
  ok(p.hp < 1e9 && q.hp === 1e9, "แทงโดนคนในเส้น ไม่โดนคนนอกเส้น", p.hp, q.hp);
  r.players.delete("q");
}
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
