// เทสต์ "เลือดมอนฟื้น" (MONSTER_REGEN_ENABLED): กติกาล้วน (shared/monsterRegen.ts) + MapRoom จริง (tick / killMob / respawnMob) · ไม่ใช้ D1/wrangler
// รัน 2 รอบ: node tools/run_test_monster_regen.mjs  (เปิด = ค่าจริงในไฟล์ · ปิด = แพตช์เป็น false เฉพาะ bundle ทดสอบ)
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { MOBS } from "../shared/game";
import { MOB_RESPAWN_MS } from "../shared/constants";
import { MONSTER_REGEN_ENABLED, BOSS_REGEN_TIME_MULT, REGEN_BROADCAST_MS, REGEN_DELAY_MS, REGEN_FULL_MS } from "../shared/monsterRegenConfig";
import { newRegenState, regenDurationMs, regenHpAt, regenStep } from "../shared/monsterRegen";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
console.log(`เลือดมอนฟื้น: ${MONSTER_REGEN_ENABLED ? "เปิด" : "ปิด"}`);

const S = 1000;
// ---------- กติกาล้วน (ไม่ขึ้นกับสวิตช์) ----------
group("กติกาล้วน · ค่าที่ตั้ง");
ok(REGEN_DELAY_MS === 10 * S && REGEN_FULL_MS === 5 * S && BOSS_REGEN_TIME_MULT === 2, "ค่าเริ่มต้น: รอ 10 วิ · เต็มใน 5 วิ · บอส ×2", [REGEN_DELAY_MS, REGEN_FULL_MS, BOSS_REGEN_TIME_MULT]);
ok(regenDurationMs(false) === 5 * S && regenDurationMs(true) === 10 * S, "ระยะฟื้น: ปกติ 5 วิ · บอส 10 วิ");

group("กติกาล้วน · โดนตี 1 ที → รอ 10 วิ → ฟื้นเต็ม");
{
  const max = 100; const s = newRegenState(max, 0);
  let hp = max;
  hp = 40; hp = regenStep(s, hp, max, 1000, false, false);   // โดนที่ t=1s เหลือ 40
  for (const [dt, want] of [[0, 40], [5 * S, 40], [9.9 * S, 40], [10 * S, 40]] as const) ok(regenStep(s, hp, max, 1000 + dt, false, false) === want, `+${dt / S}s ยังไม่ฟื้น`, want);
  const mid = regenStep(s, 40, max, 1000 + 12.5 * S, false, false);
  ok(mid > 40 && mid < max && Math.abs(mid - 90) <= 1, "+12.5s (ฟื้นมา 2.5 วิ) = 40 + 50% ของเลือดสูงสุด ≈ 90", mid);
  ok(regenStep(s, mid, max, 1000 + 15 * S, false, false) === max, "+15s เต็ม (รอ 10 + ฟื้น 5)");
  ok(regenStep(s, max, max, 1000 + 30 * S, false, false) === max, "เต็มแล้วไม่เกิน maxHp");
}
group("กติกาล้วน · เลือดน้อยมาก (29 HP โดนเหลือ 1) ก็ต้องเต็มใน 5 วิ ไม่ค้างเพราะปัดเศษ");
{
  const max = 29; const s = newRegenState(max, 0); let hp = 1; hp = regenStep(s, hp, max, 0, false, false);
  let prev = hp, mono = true;
  for (let t = 100; t <= 15 * S; t += 100) { const n = regenStep(s, hp, max, t, false, false); if (n < prev) mono = false; prev = hp = n; }
  ok(hp === max && mono, "เต็มและไม่ถอยหลัง", hp);
}
group("กติกาล้วน · ตีต่อเนื่อง ไม่ฟื้น");
{
  const max = 1000; const s = newRegenState(max, 0); let hp = max;
  let rose = false;
  for (let t = 0; t <= 120 * S; t += 100) {
    if (t % (3 * S) === 0) hp = Math.max(1, hp - 5);   // ตีทุก 3 วิ
    const n = regenStep(s, hp, max, t, false, false);
    if (n > hp) rose = true;
    hp = n;
  }
  ok(!rose && hp < max - 100, "ตีทุก 3 วิ นาน 2 นาที = เลือดไม่เคยเพิ่ม", hp);
  // ตีแล้วหยุดที่ t=120s: ต้องรอ 10 วิจากการตีครั้งล่าสุดเต็ม ๆ
  const last = 120 * S; const base = hp;
  ok(regenStep(s, hp, max, last + 9 * S, false, false) === base, "หยุดตีแล้ว 9 วิ ยังไม่ฟื้น");
  ok(regenStep(s, hp, max, last + 20 * S, false, false) === max, "หยุดตีแล้ว 20 วิ เต็ม");
}
group("กติกาล้วน · ตีทีเดียวระหว่างฟื้น → จับเวลาใหม่ จากเลือดตอนนั้น");
{
  const max = 100; const s = newRegenState(max, 0); let hp = 30; hp = regenStep(s, hp, max, 0, false, false);
  hp = regenStep(s, hp, max, 12.5 * S, false, false);   // ฟื้นไปครึ่งทาง
  ok(hp > 30 && hp < max, "กำลังฟื้น", hp);
  const hit = hp - 5; hp = regenStep(s, hit, max, 12.6 * S, false, false);
  ok(hp === hit, "โดนตีอีก = เลือดตามที่โดน ไม่ได้ฟื้นทับ", [hp, hit]);
  ok(regenStep(s, hp, max, 12.6 * S + 9.9 * S, false, false) === hit, "หลังโดนอีก 9.9 วิ ยังไม่ฟื้น (ตัวจับเวลารีเซ็ต)");
  ok(regenStep(s, hp, max, 12.6 * S + 15 * S, false, false) === max, "ครบ 15 วิ เต็ม");
}
group("กติกาล้วน · บอสฟื้นช้ากว่า 2 เท่า");
{
  const max = 1000; const n = newRegenState(max, 0), b = newRegenState(max, 0);
  regenStep(n, 100, max, 0, false, false); regenStep(b, 100, max, 0, true, false);
  const tn = regenStep(n, 100, max, 15 * S, false, false), tb = regenStep(b, 100, max, 15 * S, true, false);
  ok(tn === max, "มอนปกติเต็มที่ 15 วิ");
  ok(tb < max && Math.abs(tb - (100 + 1000 * 0.5)) <= 1, "บอสที่ 15 วิ (ฟื้นมา 5 วิ จาก 10) = 100 + 50% ของเลือดสูงสุด ≈ 600", tb);
  ok(regenStep(b, tb, max, 20 * S, true, false) === max, "บอสเต็มที่ 20 วิ");
  ok(regenHpAt({ hurtAt: 0, hpBase: 0, hpSeen: 0 }, 100, 10 * S + 2.5 * S, false) === 50 && regenHpAt({ hurtAt: 0, hpBase: 0, hpSeen: 0 }, 100, 10 * S + 2.5 * S, true) === 25, "ที่ 2.5 วิหลังเริ่ม: ปกติ 50% · บอส 25%");
}
group("กติกาล้วน · กำลังไล่/ตีผู้เล่น (fighting) = ไม่ฟื้น และเริ่มนับ 10 วิหลังเลิกสู้");
{
  const max = 100; const s = newRegenState(max, 0); let hp = 20; hp = regenStep(s, hp, max, 0, false, false);
  for (let t = 100; t <= 60 * S; t += 100) hp = regenStep(s, hp, max, t, false, true);
  ok(hp === 20, "สู้อยู่ 60 วิ ไม่ฟื้นเลย", hp);
  ok(regenStep(s, hp, max, 60 * S + 9 * S, false, false) === 20, "เลิกสู้แล้ว 9 วิ ยังไม่ฟื้น");
  ok(regenStep(s, hp, max, 60 * S + 16 * S, false, false) === max, "เลิกสู้แล้ว 16 วิ เต็ม");
}

// ---------- MapRoom จริง ----------
function makeRoom() {
  const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: {}, CHAT_HUB: { idFromName: () => "w", get: () => new Proxy({}, { get: () => () => Promise.resolve() }) } } as never) as unknown as Record<string, any>;
  room.map = getMap("ban-pak-ao");
  room.spawnMobs();
  const log: Record<string, any>[] = [];
  room.broadcast = (m: Record<string, any>) => log.push(m);
  room.send = () => {};
  const mobs = [...room.mobs.values()] as Record<string, any>[];
  return { room, log, normal: mobs.find((m) => !MOBS[m.type].boss)!, boss: mobs.find((m) => MOBS[m.type].boss)! };
}
const realNow = Date.now;
const withClock = async (t0: number, fn: (set: (t: number) => void) => void | Promise<void>) => {
  let t = t0; Date.now = () => t;
  try { await fn((x) => { t = x; }); } finally { Date.now = realNow; }
};

group(`MapRoom · tick จริง (${MONSTER_REGEN_ENABLED ? "เปิด" : "ปิด"})`);
await withClock(1_000_000, async (set) => {
  const { room, log, normal } = makeRoom();
  const t0 = 1_000_000;
  room.tick();   // รอบแรก: เห็นเลือดเต็ม
  normal.hp = Math.max(1, Math.floor(normal.maxHp / 10));   // ถูกตี 1 ที (เลือดลดเหลือ ~10%)
  const hurt = normal.hp;
  set(t0 + 100); room.tick();
  const hurtAt = t0 + 100;
  const at = (dt: number) => { set(hurtAt + dt); room.tick(); return normal.hp; };
  let h = at(9 * S);
  ok(h === hurt, "ตีทีเดียวแล้ว 9 วิ ยังไม่ฟื้น", [h, hurt]);
  for (let dt = 9 * S; dt <= 16 * S; dt += 100) at(dt);
  h = normal.hp;
  if (MONSTER_REGEN_ENABLED) {
    ok(h === normal.maxHp, "รอ 10 วิ + ฟื้น 5 วิ → เลือดเต็ม", [h, normal.maxHp]);
    const msgs = log.filter((m) => m.t === "mob_hp" && m.id === normal.id);
    ok(msgs.length >= 2 && msgs[msgs.length - 1].hp === normal.maxHp, "ส่ง mob_hp ให้ทุกคน และข้อความสุดท้ายคือเลือดเต็ม", msgs.length);
    ok(msgs.length <= Math.ceil(REGEN_FULL_MS / REGEN_BROADCAST_MS) + 2, "ส่งไม่ถี่เกิน (จำกัดตาม REGEN_BROADCAST_MS)", msgs.length);
    ok(msgs.every((m, i) => i === 0 || m.hp >= msgs[i - 1].hp), "ค่าที่ส่งเพิ่มขึ้นเรื่อย ๆ");
  } else {
    ok(h === hurt, "ปิดสวิตช์: เลือดมอนไม่ฟื้นเองเลย (เท่าเดิม)", [h, hurt]);
    ok(!log.some((m) => m.t === "mob_hp"), "ปิดสวิตช์: ไม่ส่ง mob_hp");
  }
});

if (MONSTER_REGEN_ENABLED) {
  group("MapRoom · ตีต่อเนื่องไม่ฟื้น / กำลังสู้ไม่ฟื้น / บอสช้ากว่า");
  await withClock(5_000_000, async (set) => {
    const { room, normal, boss } = makeRoom();
    const t0 = 5_000_000; room.tick();
    normal.maxHp = Math.max(normal.maxHp, 200);   // มอนต้นเกมหลังชดเชยสูตรแต้มมี HP น้อย (ลดทีละ 1 ครบ 60 วิแล้วหมดเลือดก่อนจบเทสต์) → ใช้ HP พอสำหรับวัดพฤติกรรมฟื้น
    let rose = false, last = normal.hp = normal.maxHp;
    for (let dt = 100; dt <= 60 * S; dt += 100) {
      set(t0 + dt);
      if (dt % (4 * S) === 0 && normal.hp > 2) normal.hp -= 1;   // ตีทุก 4 วิ (ทุกทางที่ทำให้เลือดลด)
      room.tick();
      if (normal.hp > last) rose = true;
      last = normal.hp;
    }
    ok(!rose, "ตีทุก 4 วิ นาน 60 วิ → เลือดไม่เคยเพิ่ม", normal.hp);

    // กำลังไล่ผู้เล่น (aggro) ไม่ฟื้น
    const fresh = makeRoom(); const m = fresh.normal;
    set(t0 + 70 * S); fresh.room.tick(); m.hp = 1; m.aggro = "p-x"; m.aggroFrom = { x: m.x, y: m.y };
    for (let dt = 100; dt <= 40 * S; dt += 100) { set(t0 + 70 * S + dt); fresh.room.tick(); m.aggro = "p-x"; }
    ok(m.hp === 1, "ไล่/ตีผู้เล่นอยู่ 40 วิ ไม่ฟื้น", m.hp);
    m.aggro = null;
    const tEnd = t0 + 70 * S + 40 * S;
    for (let dt = 100; dt <= 9 * S; dt += 100) { set(tEnd + dt); fresh.room.tick(); }
    ok(m.hp === 1, "เลิกสู้แล้ว 9 วิ ยังไม่ฟื้น", m.hp);
    for (let dt = 9 * S; dt <= 16 * S; dt += 100) { set(tEnd + dt); fresh.room.tick(); }
    ok(m.hp === m.maxHp, "เลิกสู้แล้ว 16 วิ เต็ม", [m.hp, m.maxHp]);

    // บอส
    const b = makeRoom(); const bs = b.boss;
    ok(!!bs, "แมพทดสอบมีบอส");
    set(t0 + 200 * S); b.room.tick(); bs.hp = 1; set(t0 + 200 * S + 100); b.room.tick();
    const hb = t0 + 200 * S + 100;
    for (let dt = 100; dt <= 15 * S; dt += 100) { set(hb + dt); b.room.tick(); }
    ok(bs.hp > 1 && bs.hp < bs.maxHp, "บอสที่ 15 วิ ยังฟื้นไม่เต็ม", [bs.hp, bs.maxHp]);
    for (let dt = 15 * S; dt <= 21 * S; dt += 100) { set(hb + dt); b.room.tick(); }
    ok(bs.hp === bs.maxHp, "บอสเต็มที่ ~20 วิ (ช้ากว่ามอนปกติ 2 เท่า)", [bs.hp, bs.maxHp]);
  });

  group("MapRoom · ตายแล้วเกิดใหม่ปกติ + เครดิต/EXP ไม่ผิด");
  await withClock(9_000_000, async (set) => {
    const { room, normal, log } = makeRoom();
    const def = MOBS[normal.type];
    const killer = { id: "pk", kind: "player", userId: "uk", x: normal.x, y: normal.y, dead: false, party: null, money: 0, level: 5, exp: 0, points: 0, inv: new Map(), items: [], st: { str: 5, agi: 5, vit: 5, int: 5, dex: 5, luk: 5 }, quests: { active: {}, done: [] }, cls: null } as Record<string, any>;
    room.countKill = () => {}; room.gainExp = (p: Record<string, any>, exp: number) => { p.gained = (p.gained ?? 0) + exp; }; room.gearDrops = () => {};
    room.send = (p: any, m: Record<string, any>) => { if (m.t === "exp") killer.expMsg = m; };
    room.stats = () => ({});
    const t0 = 9_000_000; room.tick();
    normal.hp = 1; set(t0 + 100); room.tick();
    for (let dt = 100; dt <= 17 * S; dt += 100) { set(t0 + 100 + dt); room.tick(); }
    ok(normal.hp === normal.maxHp, "ฟื้นเต็มก่อนตาย");
    set(t0 + 20 * S);
    room.players.set("pk", killer);   // ใส่ผู้ฆ่าเฉพาะตอนตี (ตัว tick ของผู้เล่นต้องใช้ฟิลด์เต็ม ไม่เกี่ยวกับมอน)
    room.killMob(normal, killer, t0 + 20 * S);
    room.players.delete("pk");
    normal.hp = 0;   // ตายจริง = เลือด 0 (ทดสอบเรียก killMob ตรง ๆ จึงตั้งเอง)
    ok(killer.gained === def.exp, "ฆ่าตอนฟื้นเต็มแล้ว: ผู้ฆ่าได้ EXP เต็ม = def.exp (เครดิตไม่ผิด)", [killer.gained, def.exp]);
    ok(normal.alive === false && log.some((m) => m.t === "die" && m.id === normal.id), "ตายตามปกติ ส่ง die");
    // ตาย: ไม่ฟื้นระหว่างรอเกิดใหม่
    for (let dt = 100; dt <= MOB_RESPAWN_MS - 300; dt += 100) { set(t0 + 20 * S + dt); room.tick(); }
    ok(normal.alive === false && normal.hp === 0, "ตายแล้วไม่ฟื้นเอง (ยังรอเกิดใหม่ เลือด 0)", [normal.alive, normal.hp]);
    const sendAt = t0 + 20 * S + MOB_RESPAWN_MS + 100;
    set(sendAt); room.tick();
    ok(normal.alive === true && normal.hp === normal.maxHp, "ถึงเวลา: เกิดใหม่เลือดเต็ม", [normal.alive, normal.hp]);
    // เกิดใหม่แล้วโดนตี ก็ฟื้นตามกติกาปกติ
    normal.hp = 1; set(sendAt + 100); room.tick();
    for (let dt = 100; dt <= 16 * S; dt += 100) { set(sendAt + 100 + dt); room.tick(); }
    ok(normal.hp === normal.maxHp, "เกิดใหม่แล้วโดนตี → ฟื้นตามกติกาเดิม");
  });
}

console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
