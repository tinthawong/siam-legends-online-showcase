// เทสต์ระดับ MapRoom (ช่วง S2): สร้างห้องจำลองในโหนด (ไม่มี wrangler/ฐานข้อมูล/WebSocket จริง) แล้วเรียกเมธอด private ตรง ๆ
// ตรวจ: ข้อความที่ส่งออก (hit/aura/combo/status), การรวมข้อความออร่าต่อ tick, แช่แข็งหยุดมอน, ไฟลาม/ไหม้, ลาวา, ข้อมูลมอนเข้าสายตา, มอนตายล้างสถานะ
// รัน: node tools/run_test_element3.mjs
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { derive, MOBS, STAT_START } from "../shared/game";
import { BURN_MS, FREEZE_MS, LAVA_ATK_DEBUFF } from "../shared/elementConfig";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
type Msg = Record<string, unknown> & { t: string };

// ห้องจำลอง: ผู้เล่น 1 คน (เก็บข้อความที่ broadcast ถึงเขา)
function makeRoom() {
  const room = new MapRoom({ getWebSockets: () => [] } as never, {} as never) as unknown as Record<string, any>;
  room.map = getMap("ban-pak-ao");
  room.spawnMobs();
  const log: Msg[] = [];
  const der = derive(20, { str: STAT_START, agi: STAT_START, vit: STAT_START, int: STAT_START, dex: STAT_START, luk: STAT_START });
  const p: Record<string, any> = {
    id: "p1", kind: "player", name: "เทสต์", userId: "u1", x: 5, y: 5, hp: 999, maxHp: 999, sp: 50, maxSp: 50, level: 20, dead: false,
    ws: { send: (s: string) => log.push(JSON.parse(s)) }, der: { ...der, crit: 0, atk: 100, hit: 999, aspdMs: 1000 }, coat: null,
    path: [], nextStepAt: 0, nextAttackAt: 0, target: null, auto: false, quests: { active: {}, done: [] }, inv: new Map(), items: [], gearV: 1, gearRemoved: new Set(), skillReady: {}, skill: null,
  };
  room.players.set(p.id, p);
  room.stats = () => ({});   // ไม่ทดสอบข้อความ stats ในเทสต์นี้
  const mobs = [...room.mobs.values()] as Record<string, any>[];
  return { room, p, log, mobs };
}
const pick = (log: Msg[], t: string) => log.filter((m) => m.t === t);
const T = Date.now();   // view()/snapshot ของ MapRoom ใช้นาฬิกาจริง จึงอิงเวลาปัจจุบัน

group("ผู้เล่นตี: ออร่าติด ข้อความ aura รวมต่อ tick");
{
  const { room, p, log, mobs } = makeRoom();
  const m = mobs.find((x) => x.type === "mud_crab")!;   // ปูนา = ดิน
  m.hp = m.maxHp = 100000; m.x = 10; m.y = 10;
  p.coat = { element: "fire", expiresAt: T + 1e9 };
  room.attack(p, m, T); room.attack(p, m, T + 10); room.attack(p, m, T + 20);   // ตี 3 ครั้งใน tick เดียว
  const hits = pick(log, "hit");
  ok(hits.length === 3 && hits.every((h) => h.element === "fire" && h.advantage === 1), "hit มี element:fire + advantage:1 (ไฟตีดิน 125%)", hits[0]);
  ok(pick(log, "aura").length === 0, "ยังไม่มีข้อความ aura ก่อนท้าย tick (รวมต่อ tick)");
  room.flushAuras(T + 30);
  const au = pick(log, "aura");
  ok(au.length === 1 && au[0].id === m.id && (au[0].auras as { element: string; remainMs: number; refreshed?: boolean }[]).length === 1, "flush แล้วส่ง aura 1 ข้อความต่อมอน (ไม่ใช่ 3)", au);
  const a0 = (au[0].auras as { element: string; remainMs: number; refreshed?: boolean }[])[0];
  ok(a0.element === "fire" && a0.remainMs <= 6000 && a0.remainMs > 5900 && a0.refreshed === true, "aura: ไฟ เหลือ ~6000ms และ refreshed (ตีซ้ำ)", a0);
  room.flushAuras(T + 60);
  ok(pick(log, "aura").length === 1, "ไม่เปลี่ยน = ไม่ส่งซ้ำ");
  // หมดอายุ
  room.tickElements(T + 6100); room.flushAuras(T + 6100);
  const last = pick(log, "aura").pop()!;
  ok((last.auras as unknown[]).length === 0 && m.elem.auras.length === 0 && !room.elemActive.has(m), "หมดอายุ: ส่งรายการว่างหนึ่งครั้ง และเลิกติดตามมอน", last);
  // ไร้ธาตุไม่ติด
  p.coat = null; log.length = 0;
  room.attack(p, m, T + 7000); room.flushAuras(T + 7000);
  ok(pick(log, "aura").length === 0 && !("element" in pick(log, "hit")[0]), "ตีไร้ธาตุ: ไม่ติดออร่า ไม่มี field ธาตุใน hit");
}

group("คอมโบผ่านการตีจริง: comboPoint, ข้อความ combo, ลำดับข้อความ");
{
  const { room, p, log, mobs } = makeRoom();
  const m = mobs.find((x) => x.type === "mud_crab")!; m.hp = m.maxHp = 100000;
  p.coat = { element: "fire", expiresAt: T + 1e9 }; room.attack(p, m, T);
  p.coat = { element: "water", expiresAt: T + 1e9 }; log.length = 0;
  room.attack(p, m, T + 1000);
  const types = log.map((x) => x.t).join();
  const h = pick(log, "hit")[0], c = pick(log, "combo")[0];
  ok(h.comboPoint === true && c.kind === "vaporize" && c.a === "water" && c.b === "fire" && c.mul === 1.5 && c.by === "p1" && c.id === m.id, "ไอระเหย: hit.comboPoint + combo {kind,a,b,mul,by}", { h, c });
  ok(types === "hit,combo", "ลำดับ: hit แล้ว combo", types);
  const sample = (() => { const t0 = log.length; return t0; })(); void sample;
  const ratio = (h.dmg as number);
  ok(ratio > 0, "ดาเมจ > 0");
  // เทียบดาเมจ: ไอระเหยต้องมากกว่าไม่คอมโบประมาณ 1.5 เท่า (ตี 200 ครั้ง เฉลี่ย)
  const avg = (coat: "water" | null, aura: boolean) => { let sum = 0, n = 0; for (let i = 0; i < 300; i++) { const r = makeRoom(); const mm = r.mobs.find((x) => x.type === "mud_crab")!; mm.hp = mm.maxHp = 1e7; if (aura) { r.p.coat = { element: "fire", expiresAt: T + 1e9 }; r.room.attack(r.p, mm, T); } r.p.coat = coat ? { element: coat, expiresAt: T + 1e9 } : null; r.log.length = 0; r.room.attack(r.p, mm, T + 100); sum += pick(r.log, "hit")[0].dmg as number; n++; } return sum / n; };
  const withCombo = avg("water", true), noCombo = avg("water", false);
  ok(Math.abs(withCombo / noCombo - 1.5) < 0.08, `ดาเมจเฉลี่ยลูกที่จุดไอระเหย ÷ ไม่จุด ≈ 1.5 (ได้ ${(withCombo / noCombo).toFixed(3)})`);
}

group("แช่แข็ง: มอนหยุด ติดซ้ำไม่ได้ ข้อความ status");
{
  const { room, p, log, mobs } = makeRoom();
  const m = mobs.find((x) => x.type === "mud_crab")!; m.hp = m.maxHp = 100000;
  m.path = [{ x: m.x + 1, y: m.y }]; m.nextStepAt = T;
  p.coat = { element: "wind", expiresAt: T + 1e9 }; room.attack(p, m, T);
  p.coat = { element: "water", expiresAt: T + 1e9 }; log.length = 0;
  room.attack(p, m, T + 500);
  const st = pick(log, "status")[0];
  ok(pick(log, "combo")[0]?.kind === "freeze" && pick(log, "combo")[0]?.magicBonus === 0.55, "combo freeze + magicBonus 0.55");
  ok(st && st.kind === "frozen" && st.remainMs === FREEZE_MS && st.id === m.id, "status frozen remainMs 2000", st);
  ok(m.path.length === 0 && m.elem.frozenUntil === T + 500 + FREEZE_MS, "มอนถูกสั่งหยุดเดิน");
  log.length = 0;
  room.attack(p, m, T + 1500);   // ตีน้ำซ้ำใน 6 วินาที: คู่ลมยังอยู่ แต่แช่ซ้ำไม่ได้
  ok(pick(log, "status").length === 0 && pick(log, "combo").length === 0 && !("comboPoint" in pick(log, "hit")[0]), "ติดซ้ำภายใน 6 วินาทีไม่ได้: ไม่ส่ง status frozen ซ้ำ ไม่มี combo/comboPoint");
  log.length = 0; room.tickElements(T + 500 + FREEZE_MS + 5);
  const end = pick(log, "status")[0];
  ok(end && end.kind === "frozen" && end.remainMs === 0, "แช่แข็งหมด: ส่ง status remainMs 0", end);
  // บอสไม่โดนแช่
  const boss = mobs.find((x) => x.type === "monitor_lizard");
  if (boss) {
    boss.hp = boss.maxHp = 1e6; log.length = 0;
    p.coat = { element: "wind", expiresAt: T + 1e9 }; room.attack(p, boss, T + 10000);
    p.coat = { element: "water", expiresAt: T + 1e9 }; room.attack(p, boss, T + 10500);
    ok(pick(log, "status").length === 0 && boss.elem.frozenUntil === 0, "ตะกวดเฒ่า (บอส) ไม่โดนแช่แข็ง");
  } else ok(true, "(ไม่มีบอสในแมพนี้ ข้าม)");
}

group("ไฟลามทุ่ง / ไหม้ / ลาวา");
{
  const { room, p, log, mobs } = makeRoom();
  const crabs = mobs.filter((x) => x.type === "mud_crab").slice(0, 3);
  const [m, near, far] = crabs;
  for (const c of crabs) c.hp = c.maxHp = 1000;
  m.x = 20; m.y = 20; near.x = 22; near.y = 21; far.x = 26; far.y = 20;     // near ห่าง 2 ช่อง, far ห่าง 6 ช่อง
  p.coat = { element: "wind", expiresAt: T + 1e9 }; room.attack(p, m, T);
  p.coat = { element: "fire", expiresAt: T + 1e9 }; log.length = 0;
  room.attack(p, m, T + 500);
  const burns = pick(log, "status").filter((s) => s.kind === "burn");
  ok(pick(log, "combo")[0]?.kind === "wildfire" && burns.some((b) => b.id === m.id) && burns.some((b) => b.id === near.id) && !burns.some((b) => b.id === far.id), "ไฟลามทุ่ง: เป้าหมาย+มอนในรัศมี 2 ช่องไหม้ ตัวไกลไม่ไหม้", burns.map((b) => b.id));
  ok(burns.every((b) => b.remainMs === BURN_MS), "status burn remainMs 5000");
  log.length = 0;
  for (let t = T + 500; t <= T + 500 + BURN_MS + 200; t += 100) room.tickElements(t);
  const ticks = pick(log, "hit").filter((h) => h.tick === true && h.dst === m.id);
  ok(ticks.length === 5 && ticks.every((h) => h.element === "fire" && h.dmg === 30 && h.src === "p1"), "ดาเมจไหม้ 5 ครั้ง ๆ ละ 30 (3% ของ 1000) เป็น hit element:fire tick:true", ticks.map((h) => h.dmg));
  ok(m.hp === 1000 - 150 - 0 || m.hp < 1000, "เลือดลดตามไหม้");
  const ends = pick(log, "status").filter((s) => s.kind === "burn" && s.remainMs === 0);
  ok(ends.length >= 2, "ไหม้จบ: ส่ง status burn remainMs 0 ต่อมอน", ends.length);
  ok(m.elem.burnUntil === 0 && near.elem.burnUntil === 0, "ไหม้จบแล้วสถานะไหม้ถูกล้าง (ออร่าที่ยังเหลือคงไว้จนหมดอายุ)");
  // ดาเมจไหม้ไม่ทิ้งออร่า/ไม่จุดคอมโบ: ออร่าก่อนหน้ามีแค่ ลม+ไฟ ที่ตีมา
  ok(m.elem.auras.every((a: { element: string }) => a.element === "wind" || a.element === "fire"), "ดาเมจไหม้ไม่ทิ้งออร่าใหม่");
  // ลาวา
  const { room: r2, p: p2, log: l2, mobs: mb2 } = makeRoom();
  const lm = mb2.find((x) => x.type === "mud_crab")!; lm.hp = lm.maxHp = 5000;
  p2.coat = { element: "fire", expiresAt: T + 1e9 }; r2.attack(p2, lm, T);
  p2.coat = { element: "earth", expiresAt: T + 1e9 }; l2.length = 0; r2.attack(p2, lm, T + 200);
  const kinds = pick(l2, "status").map((s) => s.kind).sort().join();
  ok(pick(l2, "combo")[0]?.kind === "lava" && kinds === "burn,lava", "ศิลาหลอมเหลว: status burn + lava", kinds);
  ok(lm.elem.lavaUntil === T + 200 + BURN_MS, "ลาวา 5 วินาที");
  // ATK มอน −25%: ตรวจสูตรที่ใช้ใน mobAttack ผ่านการทอย (ค่าเฉลี่ย)
  p2.hp = p2.maxHp = 1e9; p2.der = { ...p2.der, defPct: 0, defBonus: 0, flee: 0, perfectDodge: 0 };
  const def = MOBS[lm.type];
  const sum = (lava: boolean) => { let s = 0; for (let i = 0; i < 400; i++) { lm.elem.lavaUntil = lava ? T + 1e9 : 0; const before = p2.hp; r2.mobAttack(lm, p2, T + 300); s += before - p2.hp; } return s / 400; };
  const withLava = sum(true), without = sum(false);
  ok(Math.abs(withLava / without - (1 - LAVA_ATK_DEBUFF)) < 0.05, `ลาวา: ATK มอน ×0.75 (ได้ ${(withLava / without).toFixed(3)}, ATK ฐาน ${def.atk})`);
}

group("สุริยุปราคา: ระเบิดรอบข้าง");
{
  const { room, p, log, mobs } = makeRoom();
  const [m, near, far] = mobs.filter((x) => x.type === "mud_crab").slice(0, 3);
  for (const c of [m, near, far]) c.hp = c.maxHp = 100000;
  m.x = 30; m.y = 30; near.x = 31; near.y = 32; far.x = 36; far.y = 30;
  p.coat = { element: "dark", expiresAt: T + 1e9 }; room.attack(p, m, T);
  p.coat = { element: "light", expiresAt: T + 1e9 }; log.length = 0;
  room.attack(p, m, T + 300);
  const main = pick(log, "hit").find((h) => h.dst === m.id)!, blast = pick(log, "hit").find((h) => h.dst === near.id);
  ok(pick(log, "combo")[0]?.kind === "eclipse" && pick(log, "combo")[0]?.mul === 2 && main.comboPoint === true, "combo eclipse mul 2 + comboPoint");
  ok(!!blast && Math.abs((blast.dmg as number) - (main.dmg as number) / 2) <= 1, "แรงระเบิดเท่าดาเมจก่อนคูณ ×2 (±1 จากการปัด)", { main: main.dmg, blast: blast?.dmg });
  ok(!pick(log, "hit").some((h) => h.dst === far.id), "มอนนอกรัศมี 2 ช่องไม่โดน");
  ok(near.elem.auras.length === 0 && !("comboPoint" in (blast ?? {})), "แรงระเบิดไม่ทิ้งออร่า ไม่จุดคอมโบ");
}

group("ข้อมูลมอนที่เข้าสายตา + มอนตายล้างสถานะ");
{
  const { room, p, mobs } = makeRoom();
  const m = mobs.find((x) => x.type === "mud_crab")!; m.hp = m.maxHp = 100000;
  p.coat = { element: "wind", expiresAt: T + 1e9 }; room.attack(p, m, T);
  p.coat = { element: "water", expiresAt: T + 1e9 }; room.attack(p, m, T + 100);
  const v = room.view(m);
  ok(Array.isArray(v.auras) && v.auras.length === 2 && v.status?.[0]?.kind === "frozen" && v.status[0].remainMs > 0 && v.auras[0].element === "wind", "view(มอน) มี auras + status ปัจจุบัน (ใช้ตอน welcome/spawn)", v);
  const snap = room.snapshot().find((e: { id: string }) => e.id === m.id);
  ok(snap.auras?.length === 2, "snapshot ตอนผู้เล่นเข้าแมพรวมออร่า/สถานะ");
  const clean = room.view(mobs.find((x) => x !== m && x.type === "mud_crab")!);
  ok(!("auras" in clean) || clean.auras === undefined, "มอนปกติไม่มี auras/status (ไม่เปลืองข้อความ)");
  room.silentKill(m, T + 200);
  ok(m.elem.auras.length === 0 && m.elem.frozenUntil === 0 && !room.elemActive.has(m) && room.view(m).auras === undefined, "มอนตาย: ล้างออร่า/สถานะ/เลิกติดตาม");
  room.respawnMob(m, T + 5000);
  ok(room.view(m).auras === undefined && m.elem.nextFreezeAt === 0, "เกิดใหม่: สะอาด");
}

group("ประสิทธิภาพระดับ MapRoom: มอน 50 ตัวโดนตีรัว (ตีทุกตัวทุก tick 60 วินาทีจำลอง)");
{
  const { room, p, log, mobs } = makeRoom();
  const crowd = mobs.slice(0, 50);
  for (const c of crowd) { c.hp = c.maxHp = 1e9; }
  const els = ["fire", "water", "wind", "earth", "light", "dark"];
  const t0 = performance.now();
  let hits = 0, msgs = 0, auraMsgs = 0;
  for (let step = 0; step < 600; step++) {
    const now = T + step * 100;
    for (let i = 0; i < crowd.length; i++) { p.coat = { element: els[(step + i) % 6], expiresAt: now + 1e6 }; room.attack(p, crowd[i], now); hits++; }
    room.tickElements(now); room.flushAuras(now);
    msgs += log.length; auraMsgs += log.filter((m) => m.t === "aura").length;
    log.length = 0;   // เหมือน socket ส่งออกแล้ว (ไม่สะสมหน่วยความจำ)
  }
  const ms = performance.now() - t0;
  ok(ms < 3000 && crowd.every((c) => c.elem.auras.length <= 6), `มอน 50 ตัว ${hits} ครั้งตี (60 วินาทีจำลอง) ใช้ ${ms.toFixed(0)} ms (<3000) · ไม่มี timer ต่อมอน`, ms);
  ok(auraMsgs <= hits, `ข้อความ aura ไม่เกินจำนวนครั้งตี (${auraMsgs} ข้อความ ต่อ ${hits} ครั้งตี) และรวมต่อมอนต่อ tick`);
  console.log(`  ℹ ${(ms / hits).toFixed(3)} ms ต่อครั้งตี (รวม broadcast จำลอง + คอมโบ) · ข้อความทั้งหมด ${msgs} (aura ${auraMsgs}) ใน 60 วินาที · มอนที่ติดตามพร้อมกัน ${room.elemActive.size} ตัว`);
}

console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
