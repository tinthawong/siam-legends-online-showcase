// ทดสอบบอสโลก (shared/worldBoss.ts + MapRoom wb*) กับโค้ด MapRoom จริง
//   node tools/run_test_world_boss.mjs
import assert from "node:assert/strict";
import { ITEMS } from "../shared/items";
import { MapRoom } from "../server/src/MapRoom";
import { WbAgg } from "../server/src/wbShared";
import { WORLD_BOSS_MAPS } from "../shared/map";
import { emptyLog } from "../shared/quests";
import { derive, newStats, MOBS } from "../shared/game";
import { gearOf } from "../shared/equipment";
import { WB_CHANNEL, WB_ENABLED, WB_FIGHT_MS, WB_LEAVE_AFTER_MS, WB_OPEN_BEFORE_MS, WB_RETURN_MAP, WB_SLOTS, wbOpen, wbWindow } from "../shared/worldBoss";

let n = 0;
const pass = (s: string) => console.log(`PASS ${++n}. ${s}`);
type Msg = { t: string; [k: string]: any };

// ---- ตารางเวลา (เวลาไทย 12:00 / 20:00)
const th = (y: number, mo: number, d: number, h: number, mi: number) => Date.UTC(y, mo - 1, d, h - 7, mi);
{
  const w1 = wbWindow(th(2026, 10, 23, 11, 0));
  assert.equal(w1.spawnAt, th(2026, 10, 23, 12, 0)); assert.equal(w1.openAt, w1.spawnAt - WB_OPEN_BEFORE_MS); assert.equal(w1.endAt, w1.spawnAt + WB_FIGHT_MS);
  assert.ok(!wbOpen(th(2026, 10, 23, 11, 0)) && wbOpen(th(2026, 10, 23, 11, 55)) && wbOpen(th(2026, 10, 23, 12, 25)) && !wbOpen(th(2026, 10, 23, 12, 31)));
  pass("เวลาไทย 12:00: เปิด 11:50 · สู้ถึง 12:30 · 11:00/12:31 ปิด");
  assert.ok(w1.slot.mob === "wb_elephant" && wbWindow(th(2026, 10, 23, 12, 40)).spawnAt === th(2026, 10, 23, 18, 0) && wbWindow(th(2026, 10, 23, 12, 40)).slot.mob === "wb_naga"); pass("12:00 = ช้าง · หลังรอบเที่ยง = 18:00 นาค");
  assert.ok(wbWindow(th(2026, 10, 23, 18, 40)).spawnAt === th(2026, 10, 23, 21, 0) && wbWindow(th(2026, 10, 23, 18, 40)).slot.mob === "wb_demon"); pass("หลัง 18:30 = 21:00 ราชาอสูร");
  assert.ok(wbWindow(th(2026, 10, 23, 21, 40)).spawnAt === th(2026, 10, 24, 12, 0)); pass("หลัง 21:30 = เที่ยงวันถัดไป");
  assert.ok(WB_SLOTS.every((sl) => MOBS[sl.mob] && MOBS[sl.mob].maxHp === sl.hp && MOBS[sl.mob].exp === 0 && WORLD_BOSS_MAPS[sl.map]?.zones[sl.mob])); pass("บอสทั้ง 3 ตัวอยู่ใน MOBS (เลือดตามรอบ ไม่ให้ EXP) และในผังลาน (โหลดภาพ)");
}

// ตัวกลางจำลอง (ChatHub.wbSync) ใช้ตัวรวมจริง (server/src/wbShared.ts) · hubNow = เวลาที่ตัวกลางใช้ตัดสิน "หนี" (0 = ยังไม่หมดเวลา)
let hubNow = 0;
const hubOf = (agg: WbAgg) => () => ({ wbSync: async (key: string, maxHp: number, endAt: number, rm: string, deltas: any[], ask: string[]) => agg.sync(key, maxHp, endAt, rm, deltas, ask, hubNow) });
/** ฆ่าบอสผ่านตัวกลาง: ตีจนเลือดรวมหมด แล้วซิงก์ */
const hubKill = async (room: any, p: any, t?: number) => { room.wbCountDamage({ t: "hit", src: p.id, dst: room.wb.bossId, hp: 0 }); await room.wbSyncHub(room.wb, t ?? room.wb.at + 5000); };
const hubFlee = async (room: any) => { hubNow = Infinity; await room.wbSyncHub(room.wb, room.wb.endAt); hubNow = 0; };
function mk(mapId = "world-boss-erw", agg = new WbAgg(), ch = 1) {
  const room: any = new (MapRoom as any)({ getWebSockets: () => [] }, {});
  room.map = WORLD_BOSS_MAPS[mapId]; room.channel = ch;
  room.chatHub = hubOf(agg);
  const warps: { id: string; to: string; ch?: number }[] = [];
  room.warp = async (p: any, to: string, _e: unknown, o: { ch?: number } = {}) => { warps.push({ id: p.id, to, ch: o.ch }); };
  const add = (id: string, name: string, mapRoom = room) => {
    const msgs: Msg[] = [];
    const ws: any = { send: (m: string) => { const x = JSON.parse(m); for (const y of Array.isArray(x) ? x : [x]) msgs.push(y); }, deserializeAttachment: () => ({ id }), close() {} };
    const st = newStats(), gear = gearOf({}), der = derive(100, st, gear);
    const p: any = { id, kind: "player", name, userId: "u_" + id, look: {}, x: 24, y: 23, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp, path: [], ws, level: 100, exp: 0, money: 0, st, points: 0, der, gear, equip: {}, inv: new Map(), items: [], gearV: 1, gearRemoved: new Set(), quests: emptyLog(), dead: false, target: null, auto: false, skill: null, skillReady: {}, mapId: mapRoom.map.id };
    mapRoom.players.set(id, p);
    return { p, msgs };
  };
  return { room, warps, add };
}
const last = (msgs: Msg[], t: string) => [...msgs].reverse().find((m) => m.t === t);

{
  const { room, warps, add } = mk();
  const a = add("p1", "AAA"), b = add("p2", "BBB");
  const w = wbWindow(th(2026, 10, 23, 11, 55));
  room.wbTick(w.openAt + 1000);
  assert.ok(!room.wb.bossId && last(a.msgs, "wb_state")?.phase === "wait"); pass("ก่อนเวลาเกิด: ยังไม่มีบอส · สถานะ wait");
  room.wbTick(w.spawnAt + 10);
  const id = room.wb.bossId, boss = room.mobs.get(id);
  const WB_HP = w.slot.hp;
  assert.ok(boss && boss.type === "wb_elephant" && boss.hp === WB_HP); pass(`ถึงเวลาเที่ยง: ช้างเกิด เลือด ${WB_HP.toLocaleString()}`);
  // ดาเมจ (ดักจากข้อความ hit/skill_hit แบบเดียวกับ broadcast)
  room.wbCountDamage({ t: "hit", src: "p1", dst: id, hp: WB_HP - 100_000 });
  room.wbCountDamage({ t: "skill_hit", src: "p2", dst: id, hp: WB_HP - 400_000 });
  room.wbCountDamage({ t: "hit", src: "p1", dst: id, hp: WB_HP - 450_000 });
  room.wbCountDamage({ t: "hit", src: "p1", dst: "other", hp: 1 });
  room.summons.set("sm_t", { id: "sm_t", owner: "p1" });   // ผีที่เรียก (กุมาร) ตีบอส: src = id ผี → นับให้เจ้าของ
  room.wbCountDamage({ t: "hit", src: "sm_t", dst: id, hp: WB_HP - 470_000 });
  room.summons.delete("sm_t");
  assert.equal(room.wb.dmg.get("u_p1").dmg, 170_000); assert.equal(room.wb.dmg.get("u_p2").dmg, 300_000); pass("นับดาเมจรายคนจากหลอดเลือดบอส · มอนตัวอื่นไม่นับ");
  room.wb.sendAt = 0; room.wbTick(w.spawnAt + 2000);
  const s = last(b.msgs, "wb_state");
  assert.ok(s.phase === "fight" && /คชา/.test(s.boss) && s.top[0].name === "BBB" && s.me.rank === 1 && s.me.dmg === 300_000); pass("สถานะ: อันดับ 1 = BBB (300,000) · ส่งดาเมจของตัวเอง");
  {   // ไหม้ (ไฟลามทุ่ง/ลาวา) ไม่ติดบอสโลก (ผู้ใช้สั่ง 2026-10-23: ไหม้ 0.3%/วิ ของเลือด 1,500 ล้าน = คนเลเวลต่ำได้ดาเมจหลายสิบล้าน)
    const t0 = w.spawnAt + 3000, hp1 = boss.hp;
    const done = room.elemCommit(a.p, boss, { combo: { kind: "wildfire", a: "fire", b: "wind", mul: 1 }, comboMul: 1 }, { element: "fire", now: t0, pvp: false, dot: false }, 100, t0);
    done?.();
    assert.ok(boss.elem.burnUntil === 0 && !b.msgs.some((m) => m.t === "status" && m.kind === "burn")); 
    boss.elem.burnUntil = t0 + 5000; boss.elem.burnTickAt = t0 + 1000; boss.elem.burnBy = "p1"; room.elemActive.add(boss);   // หลุดเข้ามาเองก็ไม่ลดเลือด
    room.tickElements(t0 + 5000);
    assert.equal(boss.hp, hp1); pass("บอสโลกไม่โดนไหม้: จุดไฟลามทุ่งแล้วไม่ติด · ติดค้างก็ไม่ลดเลือด");
  }
  await hubKill(room, b.p);   // BBB ปิดท้าย (คงอันดับ BBB, AAA)
  const r = last(a.msgs, "wb_result");
  assert.ok(room.wb.done === "killed" && r.outcome === "killed" && r.top.map((x: any) => x.name).join() === "BBB,AAA" && r.me.rank === 2); pass("ฆ่าบอส: จบรอบ · ส่งผลอันดับ BBB, AAA");
  assert.equal(boss.respawnAt, Infinity); pass("บอสโลกไม่เกิดใหม่เอง");
  room.wbTick(w.spawnAt + 5000 + WB_LEAVE_AFTER_MS - 1); assert.equal(warps.length, 0);
  room.wbTick(w.spawnAt + 5000 + WB_LEAVE_AFTER_MS); assert.ok(warps.length === 2 && warps.every((x) => x.to === WB_RETURN_MAP)); pass("จบแล้วครบเวลา: ส่งทุกคนกลับเมือง");
}
{
  const { room, add } = mk("world-boss-tsk");
  const a = add("p1", "AAA");
  const w = wbWindow(th(2026, 10, 23, 20, 55));
  room.wbTick(w.spawnAt + 10);
  assert.equal(room.mobs.get(room.wb.bossId).type, "wb_demon"); pass("21:00: ราชาอสูรเกิด");
  room.wbCountDamage({ t: "hit", src: "p1", dst: room.wb.bossId, hp: w.slot.hp - 1000 });
  await hubFlee(room);
  assert.ok(room.wb.done === "fled" && !room.mobs.has(`wb${w.spawnAt}`) && last(a.msgs, "wb_result")?.outcome === "fled"); pass("หมดเวลา: บอสหนี ลบออกจากลาน");
  const me = last(a.msgs, "wb_result").me; assert.ok(me && me.rank === 1 && !me.reward); pass("บอสหนี: ยังจัดอันดับ แต่ไม่มีรางวัล");
}
{
  // เข้าลานจากแมพอื่น
  const room: any = new (MapRoom as any)({ getWebSockets: () => [] }, {});
  room.map = { ...WORLD_BOSS_MAPS["world-boss-erw"], id: "nakhon-suwan" };
  const warps: any[] = []; room.warp = async (p: any, to: string, _e: unknown, o: any = {}) => { warps.push({ to, ch: o.ch }); };
  const msgs: Msg[] = [];
  const p: any = { id: "x", userId: "ux", name: "X", ws: { send: (m: string) => { const v = JSON.parse(m); for (const y of Array.isArray(v) ? v : [v]) msgs.push(y); } }, dead: false, quests: emptyLog() };
  const realNow = Date.now;
  Date.now = () => th(2026, 10, 23, 10, 0);
  room.wbEnter(p, Date.now()); assert.ok(warps.length === 0 && /ยังไม่เปิด/.test(last(msgs, "notice")?.text ?? "")); pass("นอกเวลา: เข้าไม่ได้ บอกเวลาเกิด");
  room.wbEnter(p, th(2026, 10, 23, 11, 52));
  if (WB_ENABLED) { assert.ok(warps.length === 1 && warps[0].to === "world-boss-erw" && warps[0].ch === WB_CHANNEL); pass(`ช่วงเปิด: วาปเข้าลาน บังคับช่อง ${WB_CHANNEL}`); }
  else { assert.ok(warps.length === 0 && /ยังไม่เปิด/.test(last(msgs, "notice")?.text ?? "")); pass("สวิตช์ปิด (WB_ENABLED false): ช่วงเวลาเปิดก็เข้าไม่ได้"); }
  Date.now = realNow;
}
{
  // อาวุธบอสโลก: ได้ของแล้วมีออฟสุ่ม 5 แถว (แดง · ค่าหลักไม่คูณ) แยกชุดต่อชิ้น · พลัง T8 × 1.3 · ใส่ได้ Lv180
  const { room, add } = mk();
  const a = add("p1", "AAA");
  a.p.items = [];
  room.give(a.p, "wbw_tsk_saber", 2);
  const got = a.p.items.filter((i: any) => i.item === "wbw_tsk_saber");
  assert.equal(got.length, 2);
  for (const g of got) { assert.equal(g.roll.x.length, 5); assert.equal(g.roll.q, 5); assert.equal(g.roll.m, 1); assert.equal(new Set(g.roll.x.map((l: any) => l.k)).size, 5); }
  pass("ได้อาวุธบอสโลก 2 ชิ้น: ออฟสุ่ม 5 แถวทุกชิ้น ชนิดไม่ซ้ำ (แดง · m 1)");
  const { EQUIP } = await import("../shared/equipment");
  assert.ok(EQUIP.wbw_tsk_saber.level === 180 && EQUIP.wbw_tsk_saber.atk === Math.round(EQUIP.wpn_twinblade_twinsword_t24.atk * 1.3) && EQUIP.wbw_nag_scroll.matk === Math.round((EQUIP.wpn_mage_scripture_t24.matk ?? 0) * 1.3));
  pass(`พลัง = T8 × 1.3 (ดาบ ${EQUIP.wbw_tsk_saber.atk} · ใบลาน MATK ${EQUIP.wbw_nag_scroll.matk}) · ใส่ได้ Lv180`);
}
{
  // ดรอปอาวุธ 1%: ฆ่าสำเร็จ ผู้ติดอันดับสุ่มได้อาวุธชุดของบอสตัวนั้น ส่งจดหมาย · หนี = ไม่ดรอป
  const mails: any[] = [];
  const db: any = { prepare: (sql: string) => ({ bind: (...a: any[]) => ({ sql, a, first: async () => ({ n: 0 }), run: async () => ({}), all: async () => ({ results: [] }) }) }), batch: async (l: any[]) => { for (const x of l) if (/INSERT INTO mail/.test(x.sql)) mails.push(x.a); return []; } };
  const run = async (rnd: number, out: "kill" | "flee") => {
    const { room, add } = mk("world-boss-nag"); room.env = { DB: db }; room.mailUnread = async () => {};
    const a = add("p1", "AAA");
    const w = wbWindow(th(2026, 10, 23, 17, 55));   // 18:00 = พญานาค
    room.wbTick(w.spawnAt + 10);
    room.wbCountDamage({ t: "hit", src: "p1", dst: room.wb.bossId, hp: w.slot.hp - 500_000 });
    const real = Math.random; Math.random = () => rnd;
    if (out === "kill") await hubKill(room, a.p); else await hubFlee(room);
    Math.random = real;
    await new Promise((r) => setTimeout(r, 10));
    return a;
  };
  mails.length = 0; let a = await run(0.005, "kill");
  const items = mails.map((m) => JSON.parse(m[7] ?? "[]")).flat().filter((i: any) => /^wbw_/.test(i.item));
  const join = mails.find((m) => /รางวัลร่วมรบ/.test(m[2]));
  assert.ok(join && join[6] >= 10_000 && join[6] <= 100_000 && !/charm_luck/.test(join[7] ?? "")); pass(`รางวัลร่วมรบ (ดาเมจ ≥ 75,000): เบี้ย ${join[6].toLocaleString()} ส่งจดหมาย (ยันต์ย้ายไปจับฉลาก)`);
  assert.ok(mails.some((m) => /จับฉลากบอสโลก/.test(m[2]) && /charm_luck/.test(m[7] ?? ""))); pass("ผู้ผ่านเกณฑ์น้อยกว่า 10 คน = ได้ยันต์เสริมโชคทุกคน (จับฉลาก)");
  assert.ok(items.length === 1 && /^wbw_nag_/.test(items[0].item), JSON.stringify(mails)); assert.ok(/พญานาค/.test(last(a.msgs, "wb_result").me.reward ?? "")); pass(`สุ่มติด (<1%): ได้ ${items[0].item} ชุดพญานาค ส่งจดหมาย · หน้าผลบอกรางวัล`);
  mails.length = 0; await run(0.5, "kill"); assert.ok(!mails.some((m) => /อาวุธบอสโลก/.test(m[2])) && mails.some((m) => /รางวัลร่วมรบ/.test(m[2]))); pass("สุ่มไม่ติด: ไม่ได้อาวุธ (ยังได้รางวัลร่วมรบ)");
  mails.length = 0; await run(0.0, "flee"); assert.equal(mails.length, 0); pass("บอสหนี: ไม่ดรอป");
  {   // จับฉลากยันต์เสริมโชค 10 ใบ จากผู้ผ่านเกณฑ์ 15 คน + ไม่ผ่าน 3 คน (ไม่ดูอันดับ)
    mails.length = 0;
    const { room, add } = mk("world-boss-nag"); room.env = { DB: db }; room.mailUnread = async () => {};
    const ps = Array.from({ length: 18 }, (_v, i) => add(`q${i}`, `Q${i}`));
    const w = wbWindow(th(2026, 10, 23, 17, 55));
    room.wbTick(w.spawnAt + 10);
    let hp = w.slot.hp;
    ps.forEach((x, i) => { hp -= i < 15 ? 80_000 + i : 10; room.wbCountDamage({ t: "hit", src: x.p.id, dst: room.wb.bossId, hp }); });   // เลือดลดสะสม (นับดาเมจจากผลต่าง)
    await room.wbSyncHub(room.wb); await hubKill(room, ps[0].p);
    await new Promise((r) => setTimeout(r, 300));   // จดหมาย ~60 ฉบับ ส่งแบบ async
    const luck = mails.filter((m) => /จับฉลากบอสโลก/.test(m[2]));
    const who = new Set(luck.map((m) => m[0]));   // m[0] = user_id
    assert.equal(luck.length, 10); assert.equal(who.size, 10);
    assert.ok([...who].every((u) => !/^u_q1[5-7]$/.test(String(u))), JSON.stringify([...who]));
    pass("จับฉลาก: ผู้ผ่านเกณฑ์ 15 คน ได้ยันต์ 10 คน คนละใบ · ไม่ผ่านเกณฑ์ไม่ได้");
  }
  {   // หลายช่อง (2026-10-26): ช่อง 1 กับช่อง 2 ตีบอสตัวเดียวกัน เลือดก้อนเดียว · อันดับรวม · แจกรางวัลครั้งเดียว
    mails.length = 0;
    const agg = new WbAgg();
    const A = mk("world-boss-nag", agg, 1), B = mk("world-boss-nag", agg, 2);
    A.room.env = { DB: db }; B.room.env = { DB: db }; A.room.mailUnread = async () => {}; B.room.mailUnread = async () => {};
    const a = A.add("x1", "XA"), b = B.add("x2", "XB");
    const w = wbWindow(th(2026, 10, 23, 17, 55));
    A.room.wbTick(w.spawnAt + 10); B.room.wbTick(w.spawnAt + 10);
    A.room.wbCountDamage({ t: "hit", src: "x1", dst: A.room.wb.bossId, hp: w.slot.hp - 600_000 });
    B.room.wbCountDamage({ t: "hit", src: "x2", dst: B.room.wb.bossId, hp: w.slot.hp - 400_000 });
    await A.room.wbSyncHub(A.room.wb); await B.room.wbSyncHub(B.room.wb); await A.room.wbSyncHub(A.room.wb);
    const ha = A.room.mobs.get(A.room.wb.bossId).hp, hb = B.room.mobs.get(B.room.wb.bossId).hp;
    assert.ok(ha === w.slot.hp - 1_000_000 && hb === w.slot.hp - 1_000_000, JSON.stringify([ha, hb])); pass("2 ช่อง: เลือดบอสรวมกัน (ลด 600k + 400k ทั้งสองห้อง)");
    await hubKill(B.room, b.p); await A.room.wbSyncHub(A.room.wb);
    const ra = last(a.msgs, "wb_result"), rb = last(b.msgs, "wb_result");
    assert.ok(A.room.wb.done === "killed" && B.room.wb.done === "killed" && ra?.outcome === "killed" && rb?.outcome === "killed"); pass("ตัวกลางบอกตาย: จบพร้อมกันทุกช่อง");
    assert.ok(ra.top.map((x: any) => x.name).join() === rb.top.map((x: any) => x.name).join() && ra.top.length === 2, JSON.stringify(ra.top)); pass("อันดับรวมทุกช่อง (เห็นตรงกันทั้งสองห้อง)");
    await new Promise((r) => setTimeout(r, 300));
    const joins = mails.filter((m) => /รางวัลร่วมรบ/.test(m[2]));
    assert.equal(joins.length, 2); pass("แจกรางวัลครั้งเดียว (2 คน 2 ฉบับ ไม่ซ้ำจากสองห้อง)");
  }
  // ปีกประจำบอส 0.01%
  mails.length = 0; a = await run(0.00005, "kill");
  const wing = mails.find((m) => /ปีกบอสโลก/.test(m[2]));
  assert.ok(wing && JSON.parse(wing[7])[0].item === "wing_wb_nag_item" && /ปีกนาคาสายน้ำ/.test(last(a.msgs, "wb_result").me.reward ?? ""), JSON.stringify(mails)); pass("ปีกสุ่มติด (<0.01%): ได้ปีกนาคาสายน้ำ ส่งจดหมาย · หน้าผลบอก");
  mails.length = 0; await run(0.005, "kill"); assert.ok(!mails.some((m) => /ปีกบอสโลก/.test(m[2]))); pass("ปีกสุ่ม 0.5% ไม่ติด (เกณฑ์ 0.01%)");
}
{
  // ปีกบอสโลกที่สวม: HP สูงสุด +3% · ดรอป +5% · ถอด = กลับเดิม · ใส่/ถอดจากไอเทมช่องมอล
  const { room, add } = mk("world-boss-erw");
  const a = add("p1", "AAA");
  room.recalc(a.p); const hp0 = a.p.maxHp, d0 = room.dropMult(a.p, Date.now());
  a.p.inv = new Map([["wing_wb_erw_item", 1]]); a.p.quests = a.p.quests ?? {};
  room.toggleWing(a.p, "wing_wb_erw_item");
  assert.ok(a.p.wingKind === "wb_erw" && a.p.maxHp === Math.round(hp0 * 1.03) && Math.abs(room.dropMult(a.p, Date.now()) / d0 - 1.05) < 1e-9, JSON.stringify({ hp0, hp: a.p.maxHp, k: a.p.wingKind }));
  room.toggleWing(a.p, "wing_wb_erw_item");
  assert.ok(!a.p.wingKind && a.p.maxHp === hp0 && room.dropMult(a.p, Date.now()) === d0);
  assert.ok(ITEMS.wing_wb_erw_item?.mall && ITEMS.wing_wb_erw_item.wingToggle && ITEMS.wing_wb_tsk_item && ITEMS.wing_wb_nag_item);
  pass(`ปีกบอสโลก: สวม HP ${hp0}→${Math.round(hp0 * 1.03)} (+3%) ดรอป ×1.05 · ถอดกลับเดิม · อยู่ช่องมอล กดใส่/ถอด`);
}
{
  // แยก 3 ลาน: ลานที่ไม่ใช่รอบของตัวเองไม่เกิดบอส มีคนค้าง = ส่งกลับเมือง
  const { room, warps, add } = mk("world-boss-nag");
  add("p1", "AAA");
  const w = wbWindow(th(2026, 10, 23, 11, 55));   // รอบเที่ยง = ลานเอราวัณ
  room.wbTick(w.spawnAt + 10);
  assert.ok(!room.wb && warps.length === 1 && warps[0].to === WB_RETURN_MAP); pass("ลานบึงบัวนาคาช่วงรอบเที่ยง (ลานเอราวัณ): ไม่เกิดบอส ส่งคนค้างกลับเมือง");
  assert.ok(WB_SLOTS.map((sl) => sl.map).join() === "world-boss-erw,world-boss-nag,world-boss-tsk" && WB_SLOTS.every((sl) => WORLD_BOSS_MAPS[sl.map])); pass("บอส 3 ตัว 3 ลาน ลงทะเบียนครบ");
}
console.log(`ผ่านทั้งหมด ${n} ข้อ`);
