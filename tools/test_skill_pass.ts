// เทสต์สกิลผ่านตัวมอน (ผู้ใช้สั่ง 2026-10-19): คลื่นเตะ (หมัดยักษ์ muay_v1_a2) โดนตัวที่อยู่ระหว่างผู้เตะกับเป้า · เป้าตาย → ลูกถัดไปไปหาตัวอื่นในระยะ
// สกิลพุ่งเป้าเดียว (อสุราสวมร่าง twin_raja_a3) ตัวข้างทางพุ่งโดนด้วย · รัน: node tools/run_ts.mjs tools/test_skill_pass.ts
import { addMob, addPlayer, fixed, makeRoom, openSpot, type R } from "./status_harness";
import { LEARNABLE, PATH_SKILLS } from "../shared/skillData";
import { MOBS } from "../shared/game";

let pass = 0, fail = 0;
const ok = (c: boolean, name: string, info?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", name, info ?? ""); } };
const sk = (id: string) => [...LEARNABLE, ...PATH_SKILLS].find((d) => d.id === id)!;
const normal = Object.keys(MOBS).find((k) => !MOBS[k].boss && !MOBS[k].dummy && !MOBS[k].bossFight)!;
const T0 = 1_000_000;
const run = (room: R, ms: number) => room.tickWindups(T0 + ms);
{   // คลื่นเตะผ่านตัวกลาง
  const room = makeRoom(), O = openSpot(room), me = addPlayer(room, "p1", { ...O, cls: "muay" }); fixed(me.p);
  // หมัดยักษ์ระยะ 1 (ติดตัว): เป้าติดตัว คลื่นวิ่งต่อไปโดนตัวที่อยู่ข้างหลังเป้าบนเส้นเดียวกัน
  const tgt: R = addMob(room, O.x + 1, O.y, { type: normal, hp: 1e9 }), mid: R = addMob(room, O.x + 3, O.y, { type: normal, hp: 1e9 }), side: R = addMob(room, O.x + 1, O.y + 2, { type: normal, hp: 1e9 });
  const hp0 = [tgt.hp, mid.hp, side.hp];
  ok(room.castLearned(me.p, tgt, sk("muay_v1_a2"), 1, T0), "ร่ายหมัดยักษ์ได้");
  run(room, 5000);
  ok(tgt.hp < hp0[0] && mid.hp < hp0[1], "คลื่นโดนเป้าและตัวที่คลื่นวิ่งผ่าน (หลังเป้า)", [hp0, tgt.hp, mid.hp]);
  ok(side.hp === hp0[2], "ตัวที่ไม่อยู่บนเส้นคลื่นไม่โดน");
}
{   // เป้าตายลูกแรก → ลูกสองไปตัวอื่น
  const room = makeRoom(), O = openSpot(room), me = addPlayer(room, "p1", { ...O, cls: "muay" }); fixed(me.p);
  const tgt: R = addMob(room, O.x + 1, O.y, { type: normal, hp: 1 }), other: R = addMob(room, O.x, O.y + 2, { type: normal, hp: 1e9 });
  const h = other.hp;
  room.castLearned(me.p, tgt, sk("muay_v1_a2"), 1, T0);
  run(room, 5000);
  ok(!tgt.alive || tgt.hp === 0, "เป้าตายจากลูกแรก");
  ok(other.hp < h, "ลูกที่เหลือไปหามอนตัวอื่นในระยะ", [h, other.hp]);
}
{   // พุ่งผ่าน (twin_raja_a3 behind)
  const room = makeRoom(), O = openSpot(room), me = addPlayer(room, "p1", { ...O, cls: "twinblade", level: 120 }); fixed(me.p); me.p.sp = me.p.maxSp = 9999;
  const mid: R = addMob(room, O.x + 1, O.y, { type: normal, hp: 1e9 }), tgt: R = addMob(room, O.x + 2, O.y, { type: normal, hp: 1e9 }), far: R = addMob(room, O.x - 3, O.y, { type: normal, hp: 1e9 });
  const h = [mid.hp, far.hp];
  ok(room.castLearned(me.p, tgt, sk("twin_raja_a3"), 1, T0), "ร่ายอสุราสวมร่างได้");
  run(room, 5000);
  ok(mid.hp < h[0], "ตัวข้างทางพุ่งโดนด้วย", [h[0], mid.hp]);
  ok(far.hp === h[1], "ตัวที่อยู่ไกลทางพุ่งไม่โดน");
}
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
