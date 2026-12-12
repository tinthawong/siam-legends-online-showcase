// เทสต์สกิลบอสโลก (shared/data/bossSkills_wb.json · สเปก art/worldboss/skills_pack): รูปทรงใหม่ (พัด/วงแหวน/หลายวงปลอดภัย)
//   · แผนการร่ายทุกท่า · เฟสตามเลือด (ปลดท่า · ท่าไม้ตายทันทีที่เข้าเฟส 3 · บ้าคลั่งร่ายเร็ว ×0.72) · โดนครั้งเดียวต่อท่า · โล่ม่านน้ำ
// รัน: node tools/run_ts.mjs tools/test_wb_skills.ts
import { BOSS_SKILL, WB_BOSS_CFGS, inBossShape, mulberry32, planBossCast, wbBossCfg, type BossShape } from "../shared/bossSkills";
import { BossFight, type BossHost, type BossTarget } from "../server/src/bossFight";
import { MOBS } from "../shared/game";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, i?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", n, i ?? ""); } };
const PY = 0.82;

// ---------- 1) รูปทรง ----------
const S: BossShape = { k: "s", x: 500, y: 500, r: 400, a: 0, w: Math.PI / 2, py: PY };
ok(inBossShape(S, 800, 500) && inBossShape(S, 500 + 280, 500 + 270 * PY) && !inBossShape(S, 500 + 280, 500 + 300 * PY), "พัด 90°: ในพัด/ขอบมุม 45°");
ok(!inBossShape(S, 200, 500) && !inBossShape(S, 901, 500), "พัด: ด้านหลัง/เกินรัศมี ไม่โดน");
const D: BossShape = { k: "d", x: 500, y: 500, r0: 150, r1: 440, py: PY };
ok(!inBossShape(D, 600, 500) && inBossShape(D, 700, 500) && !inBossShape(D, 950, 500) && inBossShape(D, 500, 500 + 300 * PY), "วงแหวน: ชิดตัวปลอดภัย · กลางวงแหวนโดน · นอกขอบปลอดภัย");
const M: BossShape = { k: "m", safes: [{ x: 300, y: 300, r: 70 }, { x: 900, y: 600, r: 70 }], py: PY };
ok(!inBossShape(M, 300, 300) && !inBossShape(M, 960, 600) && inBossShape(M, 600, 450) && inBossShape(M, 300, 300 + 80 * PY), "หลายวงปลอดภัย: ในวงไหนก็ได้รอด · นอกวงโดน");

// ---------- 2) ตั้งค่า/แผนทุกท่า ----------
ok(Object.keys(WB_BOSS_CFGS).length === 3 && ["wb_elephant", "wb_naga", "wb_demon"].every((m) => wbBossCfg(m)?.mob === m && MOBS[m]?.bossFight), "บอสโลก 3 ตัว: ชุดสกิล + bossFight");
const ids = Object.values(WB_BOSS_CFGS).flatMap((c) => c.skills.map((s) => s.id));
ok(ids.length === 14 && ids.every((id) => BOSS_SKILL[id]), "สกิล 14 ท่า (4+5+5) ลงทะเบียนครบ", ids);
const ctx = (seed: number, speed = 1) => ({ bx: 784, by: 464, tx: 900, ty: 700, rnd: mulberry32(seed), element: "wind" as const, others: [{ x: 900, y: 700 }, { x: 600, y: 300 }, { x: 1100, y: 500 }], aggro: { x: 600, y: 300 }, speed });
for (const id of ids) {
  const p = planBossCast(id, ctx(5)), sk = BOSS_SKILL[id];
  ok(p.durMs === Math.round(sk.dur * 1000) && p.extra.w === sk.spec.windupMs, `${id}: เวลาร่าย ${sk.spec.windupMs} ms · จบท่า ${sk.dur} วิ`, p.extra);
  ok(p.shapes.every((s) => s.hits.every((h) => h.at <= p.durMs)), `${id}: จังหวะโดนอยู่ในเวลาท่า`);
  const fast = planBossCast(id, ctx(5, 0.72));
  ok(fast.extra.w === Math.round((sk.spec.windupMs as number) * 0.72) && fast.durMs === Math.round(sk.dur * 1000 * 0.72), `${id}: บ้าคลั่งร่ายเร็ว ×0.72`);
}
const sweep = planBossCast("erw1", ctx(1));
ok(sweep.shapes.length === 14 && sweep.extra.once && sweep.shapes.every((s) => s.hits[0].pct === 40) && sweep.shapes[13].hits[0].at === 1300 + Math.round(1400 * 13 / 14), "สามงวงฟาดพายุ: กวาด 14 จังหวะ 40% คนละครั้ง");
const stomp = planBossCast("erw2", ctx(1));
ok(stomp.shapes.length === 6 && (stomp.shapes[0].shape as any).r === 200 && stomp.shapes.slice(1).every((s) => s.hits[0].at === 2300 && s.hits[0].pct === 30), "ย่ำฟ้า: วงใหญ่ r200 + สายฟ้า 5 วง (0.8 วิหลังกระแทก)");
const charge = planBossCast("erw3", ctx(1)), cs = charge.shapes[0].shape as any;
ok(cs.k === "r" && cs.len === 620 && cs.w === 130 && charge.shapes[0].hits[0].at === 1900 && Math.abs(charge.extra.ang! - Math.atan2((300 - 474) / PY, 600 - 784)) < 1e-9, "พุ่งชน: เส้นกว้าง 130 ยาว 620 ไปหาคนที่บอสเล็ง (aggro)");
const ult = planBossCast("erw4", ctx(2)), us = ult.shapes[0].shape as any;
ok(us.k === "m" && us.safes.length === 3 && us.safes.every((z: any) => z.r === 75) && ult.shapes[0].hits[0].pct === 90, "คชสารก้องฟ้า: 3 วงปลอดภัย r75 ดาเมจ 90%");
ok(planBossCast("nag5", ctx(2)).extra.safes!.length === 4 && planBossCast("tsk5", ctx(2)).shapes[0].hits[0].pct === 95, "คลื่นนาคา 4 บัว · สิบหน้าคำราม 95%");
const jets = planBossCast("nag3", ctx(1));
ok(jets.shapes.length === 7 + 6 * 7 && jets.shapes.slice(0, 7).every((s) => s.hits.length === 0) && jets.extra.once, "น้ำพุ่งเจ็ดสาย: เส้นเตือน 7 + กวาด 6 จังหวะ");
ok(planBossCast("tsk4", ctx(1)).shapes.length === 12, "ศรสิบทิศ: 12 เส้น");
const slam = planBossCast("tsk3", ctx(1));
ok((slam.shapes[1].shape as any).k === "d" && slam.shapes[1].hits[0].at === 2150 && slam.shapes[1].hits[0].pct === 30, "คทาทลาย: วงแหวนลูกสอง 0.65 วิหลังกระแทก");
const rain = planBossCast("tsk2", ctx(3));
ok(rain.shapes.length === 10 && rain.shapes.every((s) => s.hits[0].at === 2050) && rain.shapes.slice(0, 3).every((s) => [{ x: 900, y: 700 }, { x: 600, y: 300 }, { x: 1100, y: 500 }].some((p) => Math.hypot((s.shape as any).x - p.x, (s.shape as any).y - p.y) < 30)), "ศาสตราลอยฟ้า: 10 วง · 3 วงแรกใต้ผู้เล่น");
ok(planBossCast("nag4", ctx(1)).extra.shield?.pct === 5, "ม่านน้ำ: โล่ 5%");

// ---------- 3) ตัวจัดตาราง (BossFight) ----------
function rig(mob: string) {
  const sent: any[] = [], hurt: { id: string; dmg: number }[] = [];
  const boss = { id: "B", x: 24, y: 14, hp: 1_000_000, maxHp: 1_000_000 };
  let players: BossTarget[] = [{ id: "p1", px: 784, py: 464 + 100, hp: 1000, maxHp: 1000 }];
  const host: BossHost = { broadcast: (m) => sent.push(m), targets: () => players, hurt: (id, dmg) => { hurt.push({ id, dmg }); return 1; }, setBossHp: (hp, maxHp) => { boss.hp = hp; boss.maxHp = maxHp; }, aggro: () => "p1" };
  const f = new BossFight(host, "บอส", wbBossCfg(mob)!);
  return { f, boss, sent, hurt, setPlayers: (p: BossTarget[]) => { players = p; } };
}
const casts = (sent: any[]) => sent.filter((m) => m.t === "boss_skill_start").map((m) => m.skill);
{
  const r = rig("wb_naga");
  let t = 1000;
  for (let i = 0; i < 600; i++) { r.f.tick(r.boss, t); t += 100; }
  const used = new Set(casts(r.sent));
  ok(used.size > 0 && [...used].every((s) => ["nag1", "nag2"].includes(s)), "เฟส 1 (เลือดเต็ม): ใช้แค่ท่าเฟส 1", [...used]);
  r.boss.hp = 650_000;   // เฟส 2
  for (let i = 0; i < 900; i++) { r.f.tick(r.boss, t); t += 100; }
  const used2 = new Set(casts(r.sent).slice(used.size ? 0 : 0));
  ok(["nag3", "nag4"].some((s) => used2.has(s)) && !used2.has("nag5"), "เฟส 2: ปลดท่าเสริม · ยังไม่มีท่าไม้ตาย", [...used2]);
  r.sent.length = 0;
  r.boss.hp = 350_000;   // เฟส 3: ท่าไม้ตายทันทีหลังท่าที่ค้าง
  for (let i = 0; i < 60; i++) { r.f.tick(r.boss, t); t += 100; }
  ok(casts(r.sent)[0] === "nag5" || casts(r.sent)[1] === "nag5", "เข้าเฟส 3: ร่ายท่าไม้ตายทันที", casts(r.sent));
  r.sent.length = 0;
  r.boss.hp = 50_000;   // เฟส 4 บ้าคลั่ง
  for (let i = 0; i < 200; i++) { r.f.tick(r.boss, t); t += 100; }
  const st = r.sent.filter((m) => m.t === "boss_skill_start");
  ok(st.length > 0 && st.every((m) => m.plan.extra.speed === 0.72), "เฟส 4: ร่ายเร็ว ×0.72");
}
{   // โดนครั้งเดียวต่อท่า (กวาด 14 จังหวะ)
  const r = rig("wb_elephant");
  const p = planBossCast("erw1", ctx(1));
  const s0 = p.shapes[7].shape as any, px = s0.x + Math.cos(s0.a) * 200, py = s0.y + Math.sin(s0.a) * 200 * PY;
  r.setPlayers([{ id: "p1", px, py, hp: 1000, maxHp: 1000 }]);
  let t = 1000, hits = 0;
  for (let i = 0; i < 1500 && hits === 0; i++) {
    r.f.tick(r.boss, t); t += 100;
    const n = r.sent.filter((m) => m.t === "boss_skill_hit" && m.skill === "erw1").length;
    if (n) { for (let j = 0; j < 40; j++) { r.f.tick(r.boss, t); t += 100; } hits = r.sent.filter((m) => m.t === "boss_skill_hit" && m.skill === "erw1").length; }
  }
  ok(hits <= 1, "ท่ากวาด: ผู้เล่นคนเดียวโดนไม่เกิน 1 ครั้งต่อท่า", hits);
}
{   // โล่ม่านน้ำ: ดูดดาเมจ · แตก · ครบเวลาฟื้น 3%
  const r = rig("wb_naga");
  r.boss.hp = 600_000;   // เฟส 2
  let t = 1000;
  for (let i = 0; i < 3000 && !r.sent.some((m) => m.t === "boss_shield" && m.state === "up"); i++) { r.f.tick(r.boss, t); t += 100; }
  const up = r.sent.find((m) => m.t === "boss_shield" && m.state === "up");
  ok(up && up.max === 50_000, "กางโล่ 5% ของเลือดสูงสุด", up);
  r.boss.hp -= 20_000; r.f.tick(r.boss, t); t += 100;
  ok(r.boss.hp === 600_000, "โล่ดูดดาเมจ: เลือดบอสไม่ลด", r.boss.hp);
  r.boss.hp -= 40_000; r.f.tick(r.boss, t); t += 100;
  ok(r.boss.hp === 590_000 && r.sent.some((m) => m.t === "boss_shield" && m.state === "broken"), "โล่แตก: ดาเมจส่วนเกินเข้าเลือด", r.boss.hp);
  const r2 = rig("wb_naga");
  r2.boss.hp = 600_000; t = 1000;
  for (let i = 0; i < 3000 && !r2.sent.some((m) => m.t === "boss_shield" && m.state === "healed"); i++) { r2.f.tick(r2.boss, t); t += 100; }
  const healed = r2.sent.find((m) => m.t === "boss_shield" && m.state === "healed");
  ok(healed && healed.heal === 30_000 && r2.boss.hp >= 630_000 - 1, "ไม่ทำลายโล่ใน 8 วิ: บอสฟื้น 3%", { healed, hp: r2.boss.hp });
}

{   // ดาเมจเบาลง (dmgMul 0.25): ท่าไม้ตาย 90% → ไม่เกิน ~25% ของเลือดสูงสุด
  ok(Object.values(WB_BOSS_CFGS).every((c) => c.dmgMul === 0.25), "บอสโลกทุกตัว dmgMul 0.25");
  const r = rig("wb_elephant");
  r.boss.hp = 300_000;   // เฟส 3 → ท่าไม้ตาย
  let t = 1000;
  for (let i = 0; i < 200 && !r.hurt.length; i++) { r.f.tick(r.boss, t); t += 100; }
  ok(r.hurt.length > 0 && r.hurt.every((h) => h.dmg <= 1000 * 0.95 * 0.25 * 1.1 + 1), "ทุกท่าที่โดน ≤ ~26% ของเลือดสูงสุด", r.hurt);
}
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
