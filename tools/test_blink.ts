// เทสต์สกิลพุ่ง (SKILL_BLINK · ผู้ใช้สั่ง 2026-10-19): ร่ายแล้วตัวละครไปอยู่ที่จุดลงจริง ไม่กลับที่เดิม · ส่ง to ใน cast
// รัน: node tools/run_ts.mjs tools/test_blink.ts
import { addMob, addPlayer, fixed, makeRoom, openSpot, withRandom, type R } from "./status_harness";
import { LEARNABLE } from "../shared/skillData";
import { planBlink } from "../shared/skillEffects";
import { SKILL_BLINK } from "../shared/effectConfig";

let pass = 0, fail = 0;
const ok = (c: boolean, name: string, info?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", name, info ?? ""); } };
const D = (id: string) => LEARNABLE.find((d) => d.id === id)!;
const NOW = 1_000_000;

// ---------- planBlink (ฟังก์ชันล้วน) ----------
{
  const open = () => true, line = (fx: number, fy: number) => (tx: number, ty: number) => {
    const out: { x: number; y: number }[] = []; let x = fx, y = fy;
    const gx = tx < 0 ? 9 : tx, gy = ty < 0 ? 5 : ty;   // tx<0 = ช่องติดเป้า (เป้าที่ 10,5 → 9,5)
    while (x !== gx || y !== gy) { x += Math.sign(gx - x); y += Math.sign(gy - y); out.push({ x, y }); }
    return out;
  };
  const me = { x: 5, y: 5 }, tg = { x: 10, y: 5 };
  ok(JSON.stringify(planBlink(me, tg, "front", open, line(5, 5), 8)) === JSON.stringify({ x: 9, y: 5 }), "front: ช่องติดเป้าฝั่งผู้ร่าย");
  ok(JSON.stringify(planBlink(me, tg, "behind", open, line(5, 5), 8)) === JSON.stringify({ x: 11, y: 5 }), "behind: ช่องหลังเป้า");
  ok(JSON.stringify(planBlink(me, tg, "behind", (x) => x !== 11, line(5, 5), 8)) === JSON.stringify({ x: 9, y: 5 }), "behind เดินไม่ได้ → front");
  ok(planBlink({ x: 9, y: 5 }, tg, "front", open, line(9, 5), 8) === null, "ติดเป้าอยู่แล้ว = ไม่ย้าย");
  ok(planBlink(me, tg, "front", open, () => null, 8) === null, "ไม่มีทางเดิน (กำแพง/น้ำ) = ไม่ย้าย");
  ok(planBlink({ x: 0, y: 5 }, tg, "front", open, line(0, 5), 8) === null, "ไกลเกิน BLINK_MAX_STEPS = ไม่ย้าย");
  // เดิม 8 ท่า · เพิ่มสายคชสาร/เสือ/จี้ของนักมวย V3 อีก 10 ท่า (effectConfig.ts SKILL_BLINK: "คชสาร V3 พุ่งเข้าประชิดก่อนต่อย/เตะ") = 18
  ok(Object.keys(SKILL_BLINK).length === 18 && Object.keys(SKILL_BLINK).every((id) => LEARNABLE.some((d) => d.id === id)), "สกิลพุ่ง 18 ท่ามีอยู่จริงในเกม");
}

// ---------- MapRoom: ร่ายแล้วย้ายตัวจริง ----------
for (const [id, cls] of [["muay_v2_a1", "muay"], ["dual_v2_a2", "twinblade"]] as const) {
  const room = makeRoom(), O = openSpot(room);
  const me = addPlayer(room, "p1", { ...O, cls, level: 60, levels: { [id]: 1 } } as never); fixed(me.p); me.p.sp = me.p.maxSp = 999;
  const mob: R = addMob(room, O.x + 3, O.y, { hp: 9_999_999 });
  const before = { x: me.p.x, y: me.p.y };
  const used = await withRandom(() => room.castLearned(me.p, mob, D(id), 1, NOW));
  const cast = me.log.find((x: R) => x.t === "cast");
  ok(used === true, `${id}: ใช้สกิลได้`);
  ok(me.p.x === O.x + 2 && me.p.y === O.y, `${id}: ตัวจริงไปอยู่ช่องติดเป้า`, { before, now: { x: me.p.x, y: me.p.y } });
  ok(cast?.to?.x === me.p.x && cast?.to?.y === me.p.y, `${id}: cast ส่ง to = จุดลง`, cast?.to);
  ok(!me.log.some((x: R) => x.t === "move"), `${id}: ไม่ส่ง move (ภาพท่าไม่ถูกขัด)`);
}
{
  const room = makeRoom(), O = openSpot(room);
  const me = addPlayer(room, "p1", { ...O, cls: "muay", level: 60, levels: { muay_v1_a1: 1 } } as never); fixed(me.p); me.p.sp = me.p.maxSp = 999;
  const mob: R = addMob(room, O.x + 1, O.y, { hp: 9_999_999 });
  await withRandom(() => room.castLearned(me.p, mob, D("muay_v1_a1"), 1, NOW));
  ok(me.p.x === O.x && me.p.y === O.y && !me.log.find((x: R) => x.t === "cast")?.to, "สกิลที่ไม่ใช่ท่าพุ่ง: อยู่ที่เดิม ไม่มี to");
}
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
