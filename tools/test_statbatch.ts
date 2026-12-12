// เทสต์ stat_batch (แจกแต้มเป็นชุด): ตรรกะ planStatBatch + การทำงานจริงใน MapRoom (ห้องจำลองในโหนด ไม่มี wrangler/ฐานข้อมูล)
// รัน: node tools/run_test_statbatch.mjs
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { derive, newStats, statCostN, STAT_MAX, normalizeStatsForRule, statPointsTotal, statPointsForLevel, statCost } from "../shared/game";
import { NO_GEAR } from "../shared/equipment";
import { planStatBatch, STAT_BATCH_RATE } from "../shared/statBatch";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
type Msg = Record<string, unknown> & { t: string };
const errors: unknown[] = [];   // exception ที่หลุดจาก webSocketMessage (ต้องว่าง)

function makeRoom(points = 50, st = newStats()) {
  const room = new MapRoom({ getWebSockets: () => [] } as never, {} as never) as unknown as Record<string, any>;
  room.map = getMap("ban-pak-ao");
  const log: Msg[] = [];
  const ws = { send: (s: string) => log.push(JSON.parse(s)), deserializeAttachment: () => ({ id: "p1" }), close: () => {} };
  const der = derive(20, st, NO_GEAR);
  const p: Record<string, any> = {
    id: "p1", kind: "player", name: "เทสต์", userId: "u1", x: 5, y: 5, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp, level: 20, dead: false,
    ws, der, st: { ...st }, points, gear: NO_GEAR, money: 0, quests: { active: {}, done: [] }, inv: new Map(), items: [], gearV: 1, gearRemoved: new Set(), equip: {}, exp: 0,
    path: [], target: null, auto: false, skillReady: {}, skill: null,
  };
  room.players.set(p.id, p);
  const send = (m: unknown) => Promise.resolve(room.webSocketMessage(ws, typeof m === "string" ? m : JSON.stringify(m))).catch((e) => { errors.push(e); });   // คืน promise: ข้อความต่อ socket เข้าคิว (2026-11-01) ต้องรอให้ทำเสร็จก่อนตรวจ
  return { room, p, log, ws, send };
}
const last = (log: Msg[], t: string) => log.filter((m) => m.t === t).pop();

group("planStatBatch: ชุดปกติ + ราคา");
{
  const st = newStats();
  const r = planStatBatch(st, 50, { STR: 2, VIT: 1 });
  ok(r.ok && r.cost === statCostN(5, 2) + statCostN(5, 1) && r.next.str === 7 && r.next.vit === 6 && r.next.agi === 5, "STR+2 VIT+1 ราคาตาม statCostN", r);
  ok(st.str === 5, "ไม่แก้ค่าเดิมที่ส่งเข้ามา");
  ok(planStatBatch(st, statCostN(5, 3), { LUK: 3 }).ok, "ผลรวมพอดีกับแต้มที่มี (cost = points)");
  ok(!planStatBatch(st, statCostN(5, 3) - 1, { LUK: 3 }).ok, "ขาดไป 1 แต้ม → ไม่ผ่าน");
}
group("planStatBatch: ข้อผิดพลาด");
{
  const st = newStats();
  const code = (add: unknown, pts = 999) => { const r = planStatBatch(st, pts, add); return r.ok ? "OK" : r.code; };
  ok(code({ STR: 3 }, 2) === "NOT_ENOUGH_POINTS", "แต้มไม่พอ");
  ok(code({ STR: STAT_MAX }) === "STAT_CAP", "เกินเพดาน (5+STAT_MAX)");
  ok(code({ STR: STAT_MAX - 5 }, 99999) === "OK", "ถึงเพดานพอดี (STAT_MAX) ผ่าน");
  ok(code({ STR: 1e20 }) === "BAD_REQUEST", "ตัวเลขใหญ่เกินจำนวนเต็มปลอดภัย");
  ok(code({ STR: 145, AGI: 146 }) === "STAT_CAP", "ค่าใดค่าหนึ่งเกินเพดาน ทั้งชุดไม่ผ่าน");
  ok(code({ XXX: 1 }) === "BAD_REQUEST", "ชื่อค่าผิด");
  ok(code({ str: 1 }) === "BAD_REQUEST", "ชื่อตัวพิมพ์เล็กไม่รับ (ต้อง STR..)");
  ok(code({ STR: -1 }) === "BAD_REQUEST", "ติดลบ");
  ok(code({ STR: 0 }) === "BAD_REQUEST", "ศูนย์");
  ok(code({ STR: 1.5 }) === "BAD_REQUEST", "ทศนิยม");
  ok(code({ STR: "2" }) === "BAD_REQUEST", "สตริง");
  ok(code({ STR: NaN }) === "BAD_REQUEST" && code({ STR: Infinity }) === "BAD_REQUEST", "NaN/Infinity");
  ok(code({}) === "BAD_REQUEST" && code(null) === "BAD_REQUEST" && code([1]) === "BAD_REQUEST" && code("x") === "BAD_REQUEST" && code(undefined) === "BAD_REQUEST", "ว่าง/null/อาร์เรย์/สตริง/undefined");
}

group("MapRoom: สำเร็จ ทำทั้งชุด และตอบ stat_ok + stats");
{
  const { p, log, send } = makeRoom(50);
  const before = p.points, cost = statCostN(5, 2) + statCostN(5, 1);
  await send({ t: "stat_batch", id: "a1", add: { STR: 2, VIT: 1 } });
  ok(p.st.str === 7 && p.st.vit === 6 && p.points === before - cost, "ค่าและแต้มเปลี่ยนตามราคา", { st: p.st, pts: p.points });
  ok(last(log, "stat_ok")?.id === "a1" && last(log, "stats") !== undefined, "ส่ง stat_ok(id) และ stats", log.map((m) => m.t));
  ok(p.der.maxHp === derive(20, p.st, NO_GEAR).maxHp, "คิดค่ารองใหม่ (recalc)");
}
group("MapRoom: ไม่ผ่าน = ไม่เปลี่ยนอะไรเลย (all-or-nothing)");
{
  const { p, log, send } = makeRoom(2);
  const snap = JSON.stringify([p.st, p.points]);
  await send({ t: "stat_batch", id: "b1", add: { STR: 1, AGI: 1, VIT: 1 } });   // ต้อง 3 แต้ม (ราคาคงที่ขั้นละ 1) มี 2
  ok(last(log, "stat_error")?.code === "NOT_ENOUGH_POINTS" && JSON.stringify([p.st, p.points]) === snap, "แต้มไม่พอ → ไม่แตะอะไร", log);
  await send({ t: "stat_batch", id: "b2", add: { STR: 1, LUK: 999 } });
  ok(last(log, "stat_error")?.code === "STAT_CAP" && JSON.stringify([p.st, p.points]) === snap, "ชนเพดานหนึ่งค่า → ทั้งชุดไม่ทำ (STR ก็ไม่ขึ้น)");
  await send({ t: "stat_batch", id: "b3", add: { STR: -2 } });
  ok(last(log, "stat_error")?.code === "BAD_REQUEST" && JSON.stringify([p.st, p.points]) === snap, "ติดลบ → BAD_REQUEST");
  ok(log.filter((m) => m.t === "stats").length === 0, "ข้อผิดพลาดไม่ส่ง stats");
}
group("MapRoom: id ซ้ำ = ผลเดิม ไม่หักซ้ำ");
{
  const { p, log, send } = makeRoom(50);
  await send({ t: "stat_batch", id: "c1", add: { DEX: 3 } });
  const pts = p.points, dex = p.st.dex;
  await send({ t: "stat_batch", id: "c1", add: { DEX: 3 } }); await send({ t: "stat_batch", id: "c1", add: { DEX: 3 } });
  ok(p.points === pts && p.st.dex === dex, "ส่งซ้ำ 2 ครั้ง ไม่หักแต้ม/ไม่เพิ่มค่า");
  ok(log.filter((m) => m.t === "stat_ok" && m.id === "c1").length === 3, "ตอบ stat_ok เดิมทุกครั้ง");
  await send({ t: "stat_batch", id: "c2", add: { DEX: 9999 } });
  await send({ t: "stat_batch", id: "c2", add: { DEX: 1 } });
  ok(log.filter((m) => m.t === "stat_error" && m.id === "c2").length === 2 && p.st.dex === dex, "id ที่เคยผิด ตอบผิดเดิม (ต้องใช้ id ใหม่เมื่อส่งใหม่)");
}
group("MapRoom: จำกัดอัตรา 5 ครั้ง / 10 วินาที");
{
  const { room, p, log, send } = makeRoom(500);
  for (let i = 0; i < STAT_BATCH_RATE.max; i++) await send({ t: "stat_batch", id: `r${i}`, add: { LUK: 1 } });
  ok(p.st.luk === 5 + STAT_BATCH_RATE.max, "5 ครั้งแรกผ่าน");
  await send({ t: "stat_batch", id: "r-over", add: { LUK: 1 } });
  ok(last(log, "stat_error")?.code === "RATE_LIMITED" && p.st.luk === 5 + STAT_BATCH_RATE.max, "ครั้งที่ 6 → RATE_LIMITED ไม่เปลี่ยนค่า");
  for (let i = 0; i < 200; i++) await send({ t: "stat_batch", id: `spam${i}`, add: { LUK: 1 } });
  ok(p.st.luk === 5 + STAT_BATCH_RATE.max, "ส่งรัว 200 ครั้ง ไม่ผ่านเพิ่ม");
  ok(p.sbDone.size <= 20, "ความจำรหัสคำขอไม่โตเกินกำหนด", p.sbDone.size);
  p.sbTimes = p.sbTimes.map((t: number) => t - STAT_BATCH_RATE.ms - 1);
  (room as unknown as { flood: WeakMap<object, unknown> }).flood = new WeakMap();   // ส่งรัว 200 ครั้งข้างบนเกินเพดานข้อความต่อวินาที (ชุด B) · ล้างตัวนับเหมือนผ่านไปแล้ว 1 วิ
  await send({ t: "stat_batch", id: "r-later", add: { LUK: 1 } });
  ok(last(log, "stat_ok")?.id === "r-later", "พ้นหน้าต่างเวลาแล้วส่งได้อีก");
  const g = makeRoom(500);
  for (let i = 0; i < 5; i++) await g.send({ t: "stat_batch", id: `x${i}`, add: { LUK: 1 } });
  await g.send({ t: "stat_batch", id: "retry", add: { LUK: 1 } });
  g.p.sbTimes = g.p.sbTimes.map((t: number) => t - STAT_BATCH_RATE.ms - 1);
  await g.send({ t: "stat_batch", id: "retry", add: { LUK: 1 } });
  ok(last(g.log, "stat_ok")?.id === "retry" && g.p.st.luk === 5 + 6, "id ที่โดน RATE_LIMITED ส่งซ้ำภายหลังได้ (ไม่จำผลติดอัตรา)");
}
group("MapRoom: ข้อความรูปแบบผิดไม่ทำให้ล้ม");
{
  const { p, log, send } = makeRoom(50);
  const snap = JSON.stringify([p.st, p.points]);
  const bad: unknown[] = ["null", "123", "[]", '"x"', "{", "", { t: "stat_batch" }, { t: "stat_batch", id: 5, add: { STR: 1 } }, { t: "stat_batch", id: "", add: { STR: 1 } },
    { t: "stat_batch", id: "y".repeat(65), add: { STR: 1 } }, { t: "stat_batch", id: "z1" }, { t: "stat_batch", id: "z2", add: null }, { t: "stat_batch", id: "z3", add: [] },
    { t: "stat_batch", id: "z4", add: "STR" }, { t: "stat_batch", id: "z5", add: { STR: {} } }, { t: "stat_batch", id: "z6", add: { STR: [1] } }, { t: "stat_batch", id: null, add: {} }];
  let threw = 0;
  for (const m of bad) { try { await send(m as never); } catch { threw++; } }
  ok(threw === 0, "ไม่มี exception หลุดออกมา", threw);
  ok(JSON.stringify([p.st, p.points]) === snap, "ค่า/แต้มไม่เปลี่ยน");
  ok(log.every((m) => m.t === "stat_error"), "ตอบได้แค่ stat_error", log.map((m) => m.t));
  p.dead = true; await send({ t: "stat_batch", id: "dead1", add: { STR: 1 } });
  ok(p.st.str === 5, "ผู้เล่นสลบ: ไม่ทำ (ตามกติกาเดิม)");
}
group("ของเดิมยังทำงาน: stat_add ทีละค่า");
{
  const { p, send } = makeRoom(50);
  await send({ t: "stat_add", stat: "str", amount: 2 });
  ok(p.st.str === 7 && p.points === 50 - statCostN(5, 2), "stat_add เดิมไม่เปลี่ยนความหมาย");
}
await new Promise((r) => setTimeout(r, 20));
ok(errors.length === 0, "ไม่มี exception หลุดจาก webSocketMessage ตลอดการทดสอบ", String(errors[0]));
group("สูตรใหม่ 1 แต้มต่อเลเวล ราคาขั้นละ 1 + รีเซ็ตฟรีตอนเข้าเกม (normalizeStatsForRule)");
{
  ok(statPointsForLevel(2) === 1 && statPointsForLevel(16) === 1 && statPointsForLevel(250) === 1 && statPointsTotal(1) === 0 && statPointsTotal(2) === 1 && statPointsTotal(15) === 14 && statPointsTotal(250) === 249, "แต้มเริ่มเลเวล 2 · 1 แต้มต่อเลเวล (เลเวล 250 = 249 แต้ม · ผู้ใช้สั่ง 2026-10-30)");
  ok(statCost(5) === 1 && statCost(99) === 1 && statCostN(5, 95) === 95, "ราคาขั้นละ 1 (5→100 = 95 แต้ม)");
  const legacy = { ...newStats(), str: 100, agi: 67, vit: 50 };
  const r = normalizeStatsForRule(100, legacy, 3);
  ok(r.reset && Object.values(r.st).every((v) => v === 5) && r.points === 99, "ข้อมูลสูตรเก่ามาก → ทุกค่า 5 + แต้มรวมตามสูตรใหม่ (เลเวล 100 = 99)", r);
  ok(!normalizeStatsForRule(100, { ...newStats(), str: 50 }, 54).reset && normalizeStatsForRule(100, { ...newStats(), str: 50 }, 54).points === 54, "ตามสูตรใหม่อยู่แล้ว (ใช้ 45 เหลือ 54 = 99) → ไม่แตะ");
  const prev = normalizeStatsForRule(100, { ...newStats(), str: 50 }, 40);
  ok(!prev.reset && prev.st.str === 50 && prev.points === 54, "ข้อมูลกติกาเริ่ม Lv.16 (45+40 = 85) → ไม่รีเซ็ต เติมแต้มว่าง +14", prev);
  ok(!normalizeStatsForRule(1, newStats(), 0).reset && normalizeStatsForRule(15, newStats(), 0).points === 14 && normalizeStatsForRule(15, newStats(), 3).reset, "เลเวล 15 ไม่มีแต้ม (กติกาเดิม) → ได้ 14 แต้ม · แต้มค้างไม่ตรงสูตรไหน → รีเซ็ต");
  const again = normalizeStatsForRule(100, r.st, r.points);
  ok(!again.reset && again.points === 99, "ทำซ้ำ (รอบที่สอง) ไม่เปลี่ยนอีก");
  ok(normalizeStatsForRule(40, newStats(), 500).reset && normalizeStatsForRule(40, newStats(), 500).points === 39, "แต้มว่างเกินจากสูตร → รีเซ็ต (เลเวล 40 = 39)");
  ok(normalizeStatsForRule(250, { ...newStats(), str: 100, agi: 100, vit: 100, int: 100, dex: 100, luk: 100 }, 0).reset, "ค่าเต็มทั้ง 6 (สูตรเก่า) ที่เลเวล 250 → รีเซ็ต");
}

console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
