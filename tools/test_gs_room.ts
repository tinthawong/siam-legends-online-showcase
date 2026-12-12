// สนามศึกชิงเมือง (server/src/gsRoom.ts): เริ่ม/แพ้สละสิทธิ์ · ตัวสำรอง · ดาเมจสิ่งก่อสร้าง/เหตุการณ์ · เกิดใหม่ · ผล · ส่งกลับ
// รัน: node tools/run_ts.mjs tools/test_gs_room.ts
import { GS_NO_SLOT, GS_OVER, GS_REPLACED, GsRoom, type GsHost, type GsResultReq, type GsUnit, type GsSpawnAt } from "../server/src/gsRoom";
import { GS_END_BACK_MS, GS_MATCH_MS, GS_OBJ, GS_RESPAWN_MS, GS_SUB_AFTER_MS, GS_GATE, GS_STONE, GS_FORT, isGsMap, type GsPass, type GsSide } from "../shared/guildSiege";
import { isPkZone } from "../shared/arenaConfig";
import { parseLog } from "../shared/quests";
import { ACH_BY_ID, ACH_DEFS } from "../shared/achievements";
import type { ServerMsg } from "../shared/protocol";
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { derive, newStats } from "../shared/game";
import { gearOf } from "../shared/equipment";
import { equipOf, type ItemInst } from "../server/src/gearStore";
import { GS_SLOW_CELLS } from "../shared/guildSiege";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };

const T0 = 1_800_000_000_000;
const ids = (p: string, n: number) => Array.from({ length: n }, (_, i) => `${p}${i}`);
function mkPass(o: Partial<GsPass> = {}): GsPass {
  return { inst: "gw1", mode: "qual", matchId: "m1", startAt: T0 + 60_000, side: "red", gid: "gA",
    red: { gid: "gA", name: "แดง", main: ids("r", 10), subs: ["rs0", "rs1"] }, blue: { gid: "gB", name: "ฟ้า", main: ids("b", 10), subs: ["bs0"] }, guards: false, ...o };
}
interface Fake { h: GsHost; now: { t: number }; here: Map<string, GsUnit>; sent: { uid: string; m: ServerMsg }[]; bc: ServerMsg[]; results: GsResultReq[]; back: string[]; revived: [string, GsSpawnAt][]; cannons: string[]; events: string[]; guards: GsUnit[]; alives: Record<GsSide, number>[]; infos: { roomAt: number; phase: string }[]; fail: boolean; hub: { coins: Record<string, number>; mvp: string | null } | null }
function fake(): Fake {
  const f: Fake = { now: { t: T0 }, here: new Map(), sent: [], bc: [], results: [], back: [], revived: [], cannons: [], events: [], guards: [], alives: [], infos: [], fail: false, hub: { coins: {}, mvp: null }, h: null as unknown as GsHost };
  f.h = {
    now: () => f.now.t,
    here: (u) => f.here.has(u),
    units: () => [...f.here.values(), ...f.guards],
    send: (uid, m) => f.sent.push({ uid, m }),
    broadcast: (m) => f.bc.push(m),
    result: async (r) => { f.results.push(r); if (f.fail) throw new Error("ติดต่อไม่ได้"); return f.hub; },
    alive: (p, i) => { f.alives.push(p); f.infos.push(i); },
    sendBack: (u) => f.back.push(u),
    respawn: (u, at) => { f.revived.push([u, at]); const x = f.here.get(u); if (x) x.dead = false; },
    cannon: (id) => f.cannons.push(id),
    onEvent: (e) => f.events.push(e.k + ("g" in e ? ":" + e.g : "")),
  };
  return f;
}
/** เข้าห้อง: ปฏิเสธ (คนนอก) / ส่งกลับ (ตัวสำรองไม่มีช่อง ฯลฯ · ออกทันที) = คืนข้อความ */
const enter = (g: GsRoom, f: Fake, uid: string, side: GsSide, x = 5, y = 32) => {
  const why = g.admit(uid); if (why) return why;
  f.here.set(uid, { id: "p" + uid, uid, side, x, y, dead: false });
  const j = g.joined(uid, uid.toUpperCase());
  if (j.back) { f.here.delete(uid); g.left(uid); return j.back; }
  return null;
};
const leave = (g: GsRoom, f: Fake, uid: string) => { f.here.delete(uid); g.left(uid); };
const flush = () => new Promise((r) => setTimeout(r, 0));

async function main() {
  ok(isGsMap("guildwar-1") && isPkZone(1, "guildwar-1") && !isPkZone(1, "nakhon-suwan"), "แมพศึกเป็นเขต PK (isPkZone)");
  { const l = parseLog({ active: {}, done: [], gsBack: { map: "nakhon-suwan", x: 3, y: 4, ch: 2 } }); ok(l.gsBack?.map === "nakhon-suwan" && l.gsBack.ch === 2, "quests.gsBack อ่านกลับได้", l.gsBack); }
  ok(ACH_BY_ID.get(1501)?.title === "ผู้พิชิตเมือง" && ACH_BY_ID.get(1502)?.title === "เจ้าเมือง" && ACH_BY_ID.get(1503)?.title === "ขุนศึก" && ACH_BY_ID.get(1402)?.title !== "เจ้าเมือง" && new Set(ACH_DEFS.map((a) => a.id)).size === ACH_DEFS.length, "ฉายาศึก 1501/1502/1503 · id ความสำเร็จไม่ซ้ำ (1402 = เจ้ามหานที)");

  // ---------- แพ้สละสิทธิ์ตอนเริ่ม ----------
  { const f = fake(), g = new GsRoom(mkPass(), f.h);
    for (const u of ids("r", 5)) enter(g, f, u, "red");
    for (const u of ids("b", 4)) enter(g, f, u, "blue", 90);
    ok(!g.canHit("r0", "b0"), "ช่วงรอ: ตีกันไม่ได้");
    f.now.t = T0 + 60_000; g.tick(); await flush();
    ok(g.ph === "done" && g.winner === "red" && g.reason === "forfeit", "น้ำเงินมีคนไม่ถึง 5 = แพ้ทันที", [g.winner, g.reason]);
    ok(f.results.length === 1 && f.results[0].reason === "forfeit", "ส่งผลให้ ChatHub ครั้งเดียว"); }
  { const f = fake(), g = new GsRoom(mkPass(), f.h);
    for (const u of ids("r", 3)) enter(g, f, u, "red");
    f.now.t = T0 + 60_000; g.tick(); await flush();
    ok(g.winner === "blue" && g.reason === "forfeit", "ไม่ถึงทั้งคู่ = ฝ่ายป้องกันชนะ"); }
  { const f = fake(), g = new GsRoom(mkPass({ guards: true, blue: { gid: null, name: "ทหารยาม", main: [], subs: [] } }), f.h);
    for (const u of ids("r", 5)) enter(g, f, u, "red");
    f.guards = ids("g", 10).map((id) => ({ id, side: "blue" as const, x: 85, y: 32, dead: false }));
    f.now.t = T0 + 60_000; g.tick(); await flush();
    ok(g.ph === "fight", "ทหารยามนับเป็นคนของฝ่ายป้องกัน", g.present()); }

  // ---------- แมตช์เต็ม ----------
  const f = fake(), g = new GsRoom(mkPass(), f.h);
  ok(enter(g, f, "x9", "red") !== null, "คนนอกรายชื่อเข้าไม่ได้");
  for (const u of ids("r", 9)) enter(g, f, u, "red");
  for (const u of ids("b", 6)) enter(g, f, u, "blue", 90);
  ok(g.admit("rs0") === null, "ตัวสำรองไม่ถูกปฏิเสธการเชื่อมต่อ (กัน client ต่อใหม่วน)");
  ok(enter(g, f, "rs0", "red") === null && g.present().red === 10, "ตัวจริง r9 ยังไม่เคยเข้า: ตัวสำรองแทนได้ทันที (ไม่ต้องรอ 60 วิ)", g.present());
  ok(enter(g, f, "r9", "red") === GS_REPLACED, "ตัวจริงที่ถูกแทนแล้วกลับเข้าไม่ได้ (ส่งกลับ)");
  { f.here.set("rs1", { id: "prs1", uid: "rs1", side: "red", x: 5, y: 32, dead: false });
    const j = g.joined("rs1", "RS1");
    ok(j.back === GS_NO_SLOT && g.sideOf("rs1") === null && g.present().red === 10, "ตัวสำรองไม่มีช่อง: สั่งส่งกลับ · ไม่นับเป็นคนในสนาม", [j, g.present()]);
    f.here.delete("rs1"); g.left("rs1");
    ok(g.sideOf("rs1") === "red" && !g.stats().some((s) => s.uid === "rs1"), "ส่งกลับแล้ว: ไม่มีสถิติ ไม่บันทึกการแทน"); }
  f.now.t = T0 + 60_000; g.tick();
  ok(g.ph === "fight" && g.canHit("r0", "b0") && !g.canHit("r0", "r1"), "เริ่มศึก: ตีได้เฉพาะคนละฝ่าย");
  ok(f.sent.some((s) => s.m.t === "gs_state" && s.m.s.phase === "fight"), "ส่ง gs_state ตอนเริ่ม");
  leave(g, f, "rs0"); ok(enter(g, f, "rs0", "red") === null, "ตัวสำรองที่แทนแล้วหลุดกลับเข้าได้");
  leave(g, f, "r1"); f.now.t += 30_000; g.tick();
  ok(enter(g, f, "rs1", "red") === GS_NO_SLOT, "ตัวจริงที่เข้าแล้วออก: ตัวสำรองต้องรอครบ 60 วิ");
  enter(g, f, "r1", "red");
  ok(f.here.has("r1"), "ตัวจริงหลุดแล้วกลับได้ถ้ายังไม่ถูกแทน");

  // สิ่งก่อสร้าง
  ok(!g.canHitStruct("b0", "outer") && g.hitStruct("b0", "outer", 1e6, true) === 0, "ฝ่ายป้องกันตีประตูไม่ได้");
  ok(g.hitStruct("r0", "inner", 1e6, false) === 0 && g.hitStruct("r0", "stone", 1e6, false) === 0, "ประตูใน/ศิลา ยังตีไม่ได้");
  const d1 = g.hitStruct("r0", "outer", 1e9, false), d2 = g.hitStruct("r0", "outer", 1e9, true);
  ok(d1 > 0 && d1 <= 300 && d2 > d1 && d2 <= 700, "ดาเมจบีบ: ตีธรรมดา ≤ 300 สกิล ≤ 700", [d1, d2]);
  ok(f.bc.filter((m) => m.t === "gs_fx" && m.k === "gate_hit").length === 1, "gate_hit ไม่เกิน 1 ครั้งต่อ 0.25 วิ");
  { const fx = f.bc.find((m) => m.t === "gs_fx" && m.k === "gate_hit"); ok(!!fx && fx.t === "gs_fx" && fx.x === GS_OBJ.gates.outer.x && fx.y === GS_OBJ.gates.outer.y - 60, "gate_hit ที่จุดยึดประตูยกขึ้น 60px", fx); }
  // ประตูซ่อมเองหลังไม่โดนตี 10 วิ
  { const hp0 = g.structHp("outer"); f.now.t += GS_GATE.outer.delayMs + 1000; g.tick(); g.tick(); ok(g.structHp("outer") > hp0 || g.structHp("outer") === GS_GATE.outer.hp, "ประตูซ่อมหลังไม่โดนตี 10 วิ", [hp0, g.structHp("outer")]); }
  let guard = 0;
  while (g.structHp("outer") > 0 && guard++ < 10_000) { f.now.t += 300; g.hitStruct("r" + (guard % 9), "outer", 1e9, true); }
  ok(g.structHp("outer") === 0 && f.events.includes("gate_down:outer"), "ประตูนอกพัง → เหตุการณ์ให้ห้อง", f.events);
  ok(f.bc.some((m) => m.t === "gs_feed" && m.text === "ประตูนอกพัง!"), "รายงาน: ประตูนอกพัง!");
  ok(f.bc.some((m) => m.t === "gs_fx" && m.k === "gate_collapse"), "fx gate_collapse");
  ok(g.canHitStruct("r0", "inner"), "ประตูนอกพังแล้ว ประตูในตีได้");
  // ฆ่า/ตาย/เกิดใหม่
  g.kill("r0", "red", "b0", "blue", "R0", "B0");
  ok(g.kills.red === 1 && f.bc.some((m) => m.t === "gs_feed" && m.text === "R0 ล้ม B0" && m.side === "red"), "รายงานฆ่า สีตามฝ่ายคนฆ่า");
  f.here.get("b0")!.dead = true;
  const dd = g.died("b0")!;
  ok(dd.at - f.now.t >= GS_RESPAWN_MS && dd.choices.join() === "camp,top,bottom", "ฝ่ายป้องกันมีป้อม 2: เลือกเกิดได้ ค่าย/ป้อมบน/ป้อมล่าง", dd);
  ok(f.sent.some((s) => s.uid === "b0" && s.m.t === "gs_dead"), "ส่ง gs_dead");
  g.spawnReq("b0", "top"); ok(f.revived.length === 0, "ยังไม่ครบเวลาเกิด = ยังไม่เกิด");
  f.now.t = dd.at; g.tick();
  ok(f.revived.some(([u, at]) => u === "b0" && at === "top"), "ครบเวลา: เกิดที่ป้อมที่เลือก", f.revived);
  f.here.get("b1")!.dead = true; const d3 = g.died("b1")!; f.now.t = d3.at + 1; g.tick();
  ok(f.revived.some(([u, at]) => u === "b1" && at === "camp"), "ไม่เลือก = เกิดที่ค่าย");
  { const red = g.died("r2")!; ok(red.choices.join() === "camp", "ฝ่ายบุกยังไม่มีป้อม: ค่ายอย่างเดียว"); }
  // ยึดป้อม: แดงยืนในวงป้อมบน 15 วิ ไม่มีน้ำเงิน
  { const c = GS_OBJ.forts.top.center, cx = Math.floor(c.x / 32), cy = Math.floor(c.y / 32);
    for (const u of ["r3", "r4"]) { const x = f.here.get(u)!; x.x = cx; x.y = cy; }
    for (const u of f.here.values()) if (u.side === "blue") { u.x = 90; u.y = 32; }
    for (let i = 0; i < 20; i++) { f.now.t += 1000; g.tick(); }
    ok(g.sim.forts.top.own === "red" && f.bc.some((m) => m.t === "gs_fx" && m.k === "capture_red"), "ยึดป้อมบนได้หลัง 15 วิ", g.sim.forts.top);
    ok(g.stats().find((s) => s.uid === "r3")!.caps === 1, "นับยึดป้อมให้คนในวง");
    // ปืนใหญ่ป้อมบน (แดง) ยิงน้ำเงินในระยะ 10 ช่อง
    const cn = GS_OBJ.forts.top.cannon, b2 = f.here.get("b2")!; b2.x = Math.floor(cn.x / 32) + 3; b2.y = Math.floor(cn.y / 32);
    f.cannons.length = 0; f.now.t += GS_FORT.cannonMs; g.tick();
    ok(f.cannons.includes("pb2") && f.bc.some((m) => m.t === "gs_fx" && m.k === "cannon_blast"), "ปืนใหญ่ยิงศัตรูในระยะ", f.cannons); }
  ok(g.takenMul("blue") === 1, "น้ำเงินยังมีป้อมล่าง: ไม่มีบัฟลดดาเมจ");
  g.sim.forts.bottom.own = "red";
  ok(g.takenMul("blue") === 0.9 && g.takenMul("red") === 1, "น้ำเงินเสียป้อมทั้ง 2: ลดดาเมจที่ได้รับ 10%");
  // ประตูใน + ศิลา + โล่
  guard = 0; while (g.structHp("inner") > 0 && guard++ < 10_000) { f.now.t += 300; g.hitStruct("r" + (guard % 9), "inner", 1e9, true); }
  ok(g.innerDownAt !== null && g.canHitStruct("r0", "stone"), "ประตูในพัง: ศิลาตีได้ + เวลาเกิดฝ่ายบุกหยุดเพิ่ม");
  { const a = g.sim.respawnMs("red", f.now.t, g.innerDownAt), b = g.sim.respawnMs("red", f.now.t + 10 * 60_000, g.innerDownAt); ok(a === b, "เวลาเกิดฝ่ายบุกไม่เพิ่มหลังประตูในพัง", [a, b]); }
  if (Number.isFinite(g.sim.stone.nextShieldAt)) f.now.t = Math.max(f.now.t, g.sim.stone.nextShieldAt); g.tick();
  ok(g.sim.stone.shield === GS_STONE.shieldAbsorb && f.bc.some((m) => m.t === "gs_fx" && m.k === "shield_up" && m.y === GS_OBJ.stone.y + 40), "โล่ศิลาขึ้น (fx ยกลง 40px)");
  guard = 0; while (g.ph === "fight" && guard++ < 50_000) { f.now.t += 50; g.hitStruct("r" + (guard % 9), "stone", 1e9, true); }
  ok(f.bc.some((m) => m.t === "gs_feed" && m.text === "โล่ศิลาเมืองแตก!") && f.bc.some((m) => m.t === "gs_feed" && m.text === "ศิลาเมืองเหลือ 10%"), "รายงาน โล่แตก / ศิลา 50 25 10%");
  await flush();
  ok(g.ph === "done" && g.winner === "red" && g.reason === "stone", "ศิลาแตก: ฝ่ายบุกชนะทันที");
  const req = f.results[0];
  ok(req.rebuilt === false && req.endAt === g.sim.endAt && req.endAt <= f.now.t, "ผลมี rebuilt/endAt (เวลาจบจริง)", [req.rebuilt, req.endAt]);
  ok(!!req && req.winner === "red" && req.stats.some((s) => s.uid === "rs0") && req.stats.find((s) => s.uid === "r0")!.struct > 0, "ผลส่ง ChatHub: สถิติรายคน", req?.stats.slice(0, 2));
  { const st = req.stats.find((s) => s.uid === "r0")!; ok(st.presentMs > 0 && st.presentMs <= f.now.t - (T0 + 60_000), "นับเวลาอยู่ในสนาม", st); }
  ok(f.sent.some((s) => s.uid === "r0" && s.m.t === "gs_result" && s.m.r.me === "red" && s.m.r.winner === "red"), "ส่ง gs_result ให้ทุกคน");
  ok(!g.canHit("r0", "b0"), "จบแล้วตีกันไม่ได้");
  g.tick(); ok(f.back.length === 0, "ยังไม่ครบเวลาแสดงผล = ยังไม่ส่งกลับ");
  f.now.t = g.backAt; g.tick();
  ok(f.back.length === f.here.size && f.back.includes("r0"), "ครบ 15 วิ: ส่งกลับทุกคน", f.back.length);
  g.tick(); ok(f.back.length === f.here.size, "ส่งกลับครั้งเดียวต่อคน");
  { f.here.set("b5", { id: "pb5", uid: "b5", side: "blue", x: 90, y: 32, dead: false }); const j = g.joined("b5", "B5");
    ok(j.back === GS_OVER && f.sent.some((s) => s.uid === "b5" && s.m.t === "gs_result") && g.sideOf("b5") === null, "เข้าห้องหลังจบ = ดูหน้าผลแล้วส่งกลับ (ศึกจบแล้ว)", j);
    f.here.delete("b5"); g.left("b5");
    leave(g, f, "r0"); f.here.set("r0", { id: "pr0", uid: "r0", side: "red", x: 5, y: 32, dead: false });
    ok(g.joined("r0", "R0").back === GS_OVER, "ส่งกลับแล้วเข้าใหม่: ส่งกลับอีกได้ (ไม่ค้างในห้อง)"); f.here.delete("r0"); g.left("r0"); }
  ok(!g.busy, "จบและส่งกลับแล้ว = ห้องว่างได้");

  // ---------- หมดเวลา ----------
  { const f2 = fake(), g2 = new GsRoom(mkPass({ mode: "siege" }), f2.h); f2.hub = { coins: { r0: 50 }, mvp: "r0" };
    for (const u of ids("r", 5)) enter(g2, f2, u, "red");
    for (const u of ids("b", 5)) enter(g2, f2, u, "blue", 90);
    f2.now.t = T0 + 60_000; g2.tick();
    g2.kill("r0", "red", "b0", "blue", "R0", "B0");
    f2.now.t = T0 + 60_000 + GS_MATCH_MS - 60_000 + 1; g2.tick();
    ok(f2.bc.some((m) => m.t === "gs_feed" && m.text === "เหลือเวลา 1 นาที") && f2.bc.some((m) => m.t === "gs_feed" && m.text === "เหลือเวลา 5 นาที"), "รายงานเหลือเวลา 5 / 1 นาที");
    f2.now.t = T0 + 60_000 + GS_MATCH_MS; g2.tick(); await flush();
    ok(g2.winner === "blue" && g2.reason === "time", "ศึกจริงหมดเวลา = ฝ่ายป้องกันชนะ");
    const r = f2.sent.find((s) => s.uid === "r0" && s.m.t === "gs_result");
    ok(!!r && r.m.t === "gs_result" && r.m.r.coins === 50 && r.m.r.rows.find((x) => x.name === "R0")!.mvp && r.m.r.city, "ผลมีเหรียญ/MVP จาก ChatHub", r?.m);
    ok(f2.results[0].stats.find((s) => s.uid === "r0")!.idleMaxMs >= GS_MATCH_MS - 1000, "ยืนนิ่งทั้งแมตช์ = idle ยาว (ไม่ได้เหรียญ)"); }
  { const f3 = fake(), g3 = new GsRoom(mkPass(), f3.h); f3.hub = null;
    for (const u of ids("r", 5)) enter(g3, f3, u, "red");
    for (const u of ids("b", 5)) enter(g3, f3, u, "blue", 90);
    f3.now.t = T0 + 60_000; g3.tick();
    g3.kill("r0", "red", "b0", "blue", "R0", "B0");
    f3.now.t = T0 + 60_000 + GS_MATCH_MS; g3.tick(); await flush();
    ok(g3.winner === "red" && g3.reason === "time", "รอบคัดเลือกหมดเวลา: แต้มฆ่ามากกว่าชนะ");
    ok(f3.sent.some((s) => s.m.t === "gs_result" && s.m.r.coins === 0), "ChatHub ตอบ null: ยังส่งผล (เหรียญ 0)");
    ok(g3.pending && f3.bc.some((m) => m.t === "gs_feed" && m.text === "กำลังบันทึกผล"), "บันทึกผลไม่ได้: ขึ้นหน้าผลก่อน + กำลังบันทึกผล");
    f3.now.t = g3.backAt + 1; g3.tick(); await flush(); ok(f3.back.length === 10, "ส่งกลับแม้บันทึกผลไม่ได้");
    ok(g3.busy, "ยังบันทึกผลไม่ได้ = ห้องยังทำงาน (ลองใหม่)");
    const n0 = f3.results.length; f3.now.t += 1000; g3.tick(); await flush();
    ok(f3.results.length === n0, "ลองใหม่ห่างขึ้น (ยังไม่ถึง)");
    f3.hub = { coins: { r0: 7 }, mvp: "r0" }; f3.now.t += 10_000; g3.tick(); await flush(); await flush();
    ok(f3.results.length === n0 + 1 && !g3.pending && !g3.busy, "ลองใหม่สำเร็จ: เลิกลอง ห้องว่างได้", [f3.results.length, g3.pending]);
    ok(f3.sent.some((s) => s.uid === "r0" && s.m.t === "gs_result" && s.m.r.coins === 7), "ได้ผลแล้ว: ส่งหน้าผลพร้อมเหรียญซ้ำ"); }
  { const f4 = fake(), g4 = new GsRoom(mkPass(), f4.h); f4.fail = true;
    for (const u of ids("r", 5)) enter(g4, f4, u, "red");
    f4.now.t = T0 + 60_000; g4.tick(); await flush();
    ok(g4.ph === "done" && g4.pending, "แพ้สละสิทธิ์ + บันทึกไม่ได้ = รอลองใหม่");
    const a0 = f4.alives.length;
    for (let i = 0; i < 130; i++) { f4.now.t += 5000; g4.tick(); await flush(); }
    ok(g4.pending && g4.busy && f4.results.length >= 10 && f4.results.length <= 20, "ไม่เลิกลอง: ห่างขึ้นสูงสุด 60 วิ", f4.results.length);
    ok(f4.alives.length - a0 >= 60, "ผลยังค้าง: แจ้ง gsAlive ต่อหลังจบ", f4.alives.length - a0);
    ok(f4.infos.at(-1)?.phase === "done" && f4.infos.at(-1)?.roomAt === T0, "gsAlive ส่ง roomAt + phase", f4.infos.at(-1));
    f4.fail = false; f4.hub = { coins: {}, mvp: null }; f4.now.t += 60_000; g4.tick(); await flush(); await flush();
    ok(!g4.pending && !g4.busy, "บันทึกได้ในที่สุด: ห้องว่างได้"); }
  { const f9 = fake(), g9 = new GsRoom(mkPass(), f9.h); f9.hub = null;   // ChatHub ตอบ null จริง (ไม่รู้จักแมตช์)
    for (const u of ids("r", 5)) enter(g9, f9, u, "red");
    f9.now.t = T0 + 60_000; g9.tick(); await flush();
    for (let i = 0; i < 40; i++) { f9.now.t += 5000; g9.tick(); await flush(); await flush(); }
    ok(!g9.pending && !g9.busy && f9.results.length === 5, "ChatHub ตอบ null ติดกัน 5 ครั้ง: เลิกส่ง ห้องหยุดได้", f9.results.length);
    ok(f9.results[0].roomAt === T0, "คำขอผลมี roomAt"); }
  { const fa = fake(), ga = new GsRoom(mkPass(), fa.h); fa.hub = { coins: { r0: 3 }, mvp: null, winner: "blue", reason: "rebuilt" };   // ChatHub ตัดสินทับ
    for (const u of ids("r", 5)) enter(ga, fa, u, "red");
    fa.now.t = T0 + 60_000; ga.tick(); await flush(); await flush();
    const m = fa.sent.find((x) => x.uid === "r0" && x.m.t === "gs_result");
    ok(!!m && m.m.t === "gs_result" && m.m.r.winner === "blue" && (m.m.r.reason as string) === "rebuilt" && m.m.r.coins === 3, "หน้าผลใช้ผู้ชนะ/เหตุผลที่ ChatHub บันทึก", m?.m); }
  // ตัวสำรองแทนตัวจริงที่กำลังโหลด: ตัวจริงมาถึง = ย้ายการแทนไปตัวจริงคนอื่นที่ยังไม่เคยเข้า
  { const fb = fake(), gb = new GsRoom(mkPass(), fb.h);
    for (const u of ids("r", 8)) enter(gb, fb, u, "red");
    ok(enter(gb, fb, "rs0", "red") === null, "ตัวสำรองแทน r8 (ยังไม่เข้า)");
    ok(enter(gb, fb, "r8", "red") === null, "r8 มาถึง: เข้าได้ (ย้ายการแทนไป r9)");
    ok(enter(gb, fb, "r9", "red") === GS_REPLACED && gb.present().red === 10, "r9 มาทีหลัง: ไม่มีช่องว่างแล้ว ส่งกลับ", gb.present()); }
  // ตัวจริง 4 + ตัวสำรอง 2 (ตัวจริงที่ยังไม่เคยเข้าแทนได้ทันที) = ครบ 5 ไม่แพ้สละสิทธิ์
  { const f8 = fake(), g8 = new GsRoom(mkPass(), f8.h);
    for (const u of ids("r", 4)) enter(g8, f8, u, "red");
    ok(enter(g8, f8, "rs0", "red") === null && enter(g8, f8, "rs1", "red") === null, "ตัวสำรอง 2 คนแทนตัวจริงที่ยังไม่มา");
    for (const u of ids("b", 5)) enter(g8, f8, u, "blue", 90);
    f8.now.t = T0 + 60_000; g8.tick(); await flush();
    ok(g8.ph === "fight" && g8.present().red === 6, "ตัวสำรองนับเข้าขั้นต่ำ 5 คน", [g8.ph, g8.present()]); }
  // ห้องสร้างใหม่หลังเวลาเริ่ม (เซิร์ฟรีสตาร์ต): ไม่ตัดสินแพ้สละสิทธิ์ทันที รอ 60 วิ
  { const f5 = fake(); f5.now.t = T0 + 120_000; const g5 = new GsRoom(mkPass(), f5.h);
    enter(g5, f5, "r0", "red"); g5.tick();
    ok(g5.ph === "fight", "ห้องสร้างหลังเวลาเริ่ม: เข้าต่อสู้ ยังไม่ตัดสินแพ้", g5.ph);
    for (const u of ids("r", 5)) enter(g5, f5, u, "red");
    for (const u of ids("b", 5)) enter(g5, f5, u, "blue", 90);
    f5.now.t += 60_000; g5.tick(); await flush();
    ok(g5.ph === "fight", "ครบ 60 วิ คนกลับมาครบ 5: สู้ต่อ");
    ok(f5.alives.length >= 1 && f5.alives.at(-1)!.red === 5, "แจ้ง ChatHub ว่าห้องยังทำงาน (gsAlive)", f5.alives);
    const n = f5.alives.length; f5.now.t += 3000; g5.tick(); ok(f5.alives.length === n, "gsAlive ไม่ถี่กว่า 10 วิ");
    f5.now.t += 8000; g5.tick(); ok(f5.alives.length === n + 1, "gsAlive ทุก 10 วิ"); }
  { const f6 = fake(); f6.now.t = T0 + 120_000; const g6 = new GsRoom(mkPass(), f6.h);
    for (const u of ids("r", 5)) enter(g6, f6, u, "red");
    f6.now.t += 59_000; g6.tick(); await flush(); ok(g6.ph === "fight", "ยังไม่ครบ 60 วิ: ยังไม่ตัดสิน");
    f6.now.t += 1000; g6.tick(); await flush();
    ok(g6.ph === "done" && g6.reason === "forfeit" && g6.winner === "red", "ครบ 60 วิ น้ำเงินไม่มา: แพ้สละสิทธิ์", [g6.ph, g6.winner]);
    ok(f6.results[0]?.rebuilt === true, "ห้องสร้างหลังเวลาเริ่ม: ผลบอก rebuilt"); }
  // ตายแล้วออก-เข้าใหม่ก่อนครบเวลาเกิด = ยังตาย
  { const f7 = fake(), g7 = new GsRoom(mkPass(), f7.h);
    ok(g7.died("r0") === null, "ยังไม่เริ่ม: died ไม่นับ");
    for (const u of ids("r", 5)) enter(g7, f7, u, "red");
    for (const u of ids("b", 5)) enter(g7, f7, u, "blue", 90);
    f7.now.t = T0 + 60_000; g7.tick();
    const d = g7.died("b0")!; leave(g7, f7, "b0"); f7.sent.length = 0;
    f7.now.t += 2000; f7.here.set("b0", { id: "pb0", uid: "b0", side: "blue", x: 90, y: 32, dead: false });
    const j = g7.joined("b0", "B0");
    ok(j.dead?.at === d.at && g7.isDead("b0") && f7.sent.some((s) => s.uid === "b0" && s.m.t === "gs_dead" && s.m.at === d.at), "กลับเข้าก่อนครบเวลา: ยังตาย ส่ง gs_dead ซ้ำ (เวลาเดิม)", j);
    leave(g7, f7, "b0"); f7.now.t = d.at + 1; g7.tick();
    f7.here.set("b0", { id: "pb0", uid: "b0", side: "blue", x: 90, y: 32, dead: false });
    ok(!g7.joined("b0", "B0").dead && !g7.isDead("b0"), "ครบเวลาแล้วค่อยกลับ: ไม่ตาย"); }
  // dots
  ok(f.bc.some((m) => m.t === "gs_dots"), "ส่ง gs_dots");

  await mapRoomPart();
  console.log(`\ntest_gs_room: ผ่าน ${pass} / ไม่ผ่าน ${fail}`);
  if (fail) process.exit(1);
}
// ---------- ต่อกับ MapRoom จริง ----------
async function mapRoomPart() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  type R = Record<string, any>;
  const hubCalls: string[] = [];
  const mk = (map: string): R => { const r = new MapRoom({ getWebSockets: () => [] } as never, { DB: {}, CHAT_HUB: { idFromName: () => "w", get: () => new Proxy({}, { get: (_t, k) => (...a: unknown[]) => { hubCalls.push(String(k) + ":" + JSON.stringify(a).slice(0, 80)); return Promise.resolve(String(k) === "gsPerks" ? { owner: true, lord: false, conqueror: true, kunsuek: false, blessUntil: Date.now() + 60_000 } : null); } }) } } as never) as unknown as R; r.map = getMap(map); return r; };
  const items: ItemInst[] = [], st = newStats();
  const mkP = (id: string, uid: string, r: R, lv = 250) => {
    const out: ServerMsg[] = [];
    const p: R = { id, kind: "player", name: id, userId: uid, x: 5, y: 32, hp: 5000, maxHp: 10_000, sp: 0, maxSp: 100, level: lv, dead: false, ws: { send: (x: string) => out.push(...[].concat(JSON.parse(x))), deserializeAttachment: () => ({ id }), close: () => {} }, der: derive(lv, st, gearOf(equipOf(items), {})), st: { ...st }, points: 0, gear: gearOf(equipOf(items), {}), money: 1000, quests: { active: {}, done: [] }, inv: new Map(), equip: equipOf(items), items, gearV: 1, gearRemoved: new Set(), exp: 0, path: [], target: null, auto: false, skillReady: {}, skill: null, mapId: r.map.id, cls: null, party: null, dashEndAt: 0, fx: [], potionCd: {}, nextPotionAt: 0, nextSpPotionAt: 0, nextAttackAt: 0, moveMs: 300, out };
    r.players.set(id, p); return p;
  };
  const base = getMap("guildwar-1"), oc = GS_OBJ.gates.outer.cells[0];
  ok(base.isWalkable(oc[0], oc[1]), "แมพ guildwar-1 เดิม: ช่องประตูเดินได้ (โค้ดห้องปิดเอง)");
  {   // ห้องปกติ: ดึงเข้าสนาม
    const r = mk("nakhon-suwan"); r.channel = 3; const p = mkP("pa", "ua", r); p.x = 50; p.y = 60;
    ok(await r.gsCheck("ua") === null && await r.gsCheck("x") !== null, "gsCheck: พร้อม / ไม่อยู่ในแมพ");
    let warped: unknown[] | null = null; r.warp = async (...a: unknown[]) => { warped = a; };
    ok(await r.gsPull("ua", mkPass({ side: "blue" })) === true && p.quests.gsBack?.map === "nakhon-suwan" && p.quests.gsBack.ch === 3 && warped![1] === "guildwar-1" && warped![2] === "blue", "gsPull: จำจุดเดิม + วาปเข้าค่ายฝ่ายตัวเอง", warped);
    p.pkAt = Date.now(); ok(await r.gsCheck("ua") === "กำลังต่อสู้กับผู้เล่น", "ติดต่อสู้ PK: ดึงเข้าศึกไม่ได้"); p.pkAt = undefined;
    r.gsTax(p, 1000); ok(hubCalls.some((c) => c.startsWith("gsTax:") && c.includes("1000")), "ซื้อร้าน NPC ในเมืองหลัก = แจ้งภาษี");
    await r.gsRefresh("ua");
    ok(r.gsPerkMods(p)?.atkPct === 3 && r.gsExpPct(p, Date.now()) === 30, "กิลด์เจ้าเมือง ATK/MATK +3% · EXP +10% + สาส์นอวยพร +20%", [r.gsPerkMods(p), r.gsExpPct(p, Date.now())]);
    ok(!!p.quests.ach?.u["1501"] && !p.quests.ach?.u["1502"], "ฉายาผู้พิชิตเมืองปลดตามสิทธิ์", p.quests.ach);
    r.achs.gsTitles(p, { conqueror: true, lord: true, kunsuek: false }); p.quests.ach.eq = 1502;
    r.achs.gsTitles(p, { conqueror: true, lord: false, kunsuek: false });
    ok(!p.quests.ach.u["1502"] && p.quests.ach.eq === undefined && !!p.quests.ach.u["1501"], "เสียเมือง: ถอดฉายาเจ้าเมือง (ปลด+เลิกใส่) ผู้พิชิตยังอยู่");
  }
  {   // ห้องศึก
    const r = mk("guildwar-1"), t0 = Date.now();
    r.map = r.gsMapOf(base);
    r.gs = new GsRoom(mkPass({ startAt: t0 + 60_000, guards: true }), r.gsHost());
    r.gsSetup(t0);
    ok(!r.map.isWalkable(oc[0], oc[1]) && base.isWalkable(oc[0], oc[1]), "ห้องศึก: ปิดช่องประตู (แมพเดิมของห้องอื่นไม่โดน)");
    ok(r.mobs.has("gs_outer") && r.mobs.has("gs_inner") && r.mobs.has("gs_stone") && [...r.mobs.values()].filter((m: R) => m.type === "gs_guard").length === 10, "สิ่งก่อสร้าง 3 + ทหารยาม 10");
    const go = r.mobs.get("gs_outer");
    ok(r.map.isWalkable(go.x, go.y) && go.x < Math.min(...GS_OBJ.gates.outer.cells.map((c) => c[0])), "ประตูนอกวางที่ช่องเดินได้ฝั่งฝ่ายบุก", [go.x, go.y]);
    const a = mkP("pr", "r0", r), b = mkP("pb", "b0", r);
    for (const u of ids("r", 5)) if (u !== "r0") mkP("p" + u, u, r);
    r.gs.joined("r0", "R0"); r.gs.joined("b0", "B0");
    ok(r.pkBlock(a, b) === "รอเริ่มศึก", "ก่อนเริ่ม: ตีกันไม่ได้");
    r.gs.pass.startAt = Date.now(); r.gs.sim.begin(Date.now()); r.gs.tick();
    ok(r.gs.ph === "fight", "เริ่มศึก (ทหารยามนับเป็นฝ่ายป้องกัน)", r.gs.ph);
    ok(r.pkBlock(a, b) === null && r.pkBlock(a, r.players.get("pr1")) !== null, "ตีได้เฉพาะฝ่ายตรงข้าม");
    ok(r.pkHealZone() && r.rebirthPkHalf(), "สนามศึกใช้กฎช่อง PK");
    a.x = go.x - 1; a.y = go.y; b.x = go.x - 1; b.y = go.y + 1;
    const hp0 = go.hp;
    try { r.attack(b, go, Date.now()); } catch (e) { ok(false, "attack blue", e); }
    ok(go.hp === hp0, "ฝ่ายป้องกันตีประตูไม่ได้");
    try { r.attack(a, go, Date.now()); } catch (e) { ok(false, "attack red", e); }
    ok(go.hp < hp0 && hp0 - go.hp <= 300 && go.hp === r.gs.structHp("outer"), "ฝ่ายบุกตีประตู: ดาเมจบีบ ≤ 300 · เลือดตาม GsSim", hp0 - go.hp);
    ok(a.out.some((m: ServerMsg) => m.t === "hit" && m.dst === "gs_outer"), "ส่ง hit ของสิ่งก่อสร้าง");
    r.gs.sim.gates.outer.hp = 1; a.nextAttackAt = 0; r.attack(a, go, Date.now()); r.gsTick(Date.now());
    ok(!r.mobs.has("gs_outer") && r.map.isWalkable(oc[0], oc[1]), "ประตูนอกพัง: เอาออก + เดินผ่านได้");
    // ล้มผู้เล่น
    const money = b.money; b.hp = 1;
    r.pkDamage(a, b, 999_999, false, false, Date.now());
    ok(b.dead && b.money === money && !b.out.some((m: ServerMsg) => m.t === "revive_offer") && b.out.some((m: ServerMsg) => m.t === "gs_dead") && r.gs.kills.red === 1, "ล้มในศึก: ไม่เสียเบี้ย ไม่มีคืนชีพ · gs_dead · นับฆ่า");
    r.handleMessage(b.ws, JSON.stringify({ t: "gs_spawn", at: "top" }));
    r.gs.dead.get("b0").at = 0; r.gs.tick();
    const top = r.map.entryCell("fort_top");
    ok(!b.dead && b.hp === b.maxHp && b.x === top.x && b.y === top.y && b.pkShieldUntil > Date.now(), "เกิดใหม่ที่ป้อมที่เลือก เลือดเต็ม มีเกราะ", [b.x, b.y, top]);
    // ทหารยามไล่เฉพาะฝ่ายบุก
    const g = [...r.mobs.values()].find((m: R) => m.type === "gs_guard");
    b.x = g.x + 1; b.y = g.y; b.graceUntil = 0; a.x = 2; a.y = 2; g.scanAt = 0;
    ok(!r.aggroScan(g, Date.now()), "ทหารยามไม่ไล่ฝ่ายป้องกัน");
    a.x = g.x + 1; a.y = g.y; a.graceUntil = 0; g.scanAt = 0;
    ok(r.aggroScan(g, Date.now()) && g.aggro === a.id, "ทหารยามไล่ฝ่ายบุก");
    ok(r.gsMobWhy(b, g) !== null && r.gsMobWhy(a, g) === null, "ฝ่ายป้องกันตีทหารยามไม่ได้");
    g.hp = 1; r.killMob(g, a, Date.now());
    ok(!r.mobs.has(g.id) && r.gs.kills.red === 2 && r.gsGuardQ.length === 1, "ทหารยามล้ม: นับฆ่าให้ฝ่ายบุก + รอเกิดใหม่");
    { const g2 = [...r.mobs.values()].find((m: R) => m.type === "gs_guard"); g2.hp = 0; r.silentKill(g2, Date.now());
      ok(!r.mobs.has(g2.id) && r.gs.kills.red === 3 && r.gsGuardQ.length === 2, "ทหารยามตายจากไหม้/พิษ: นับฆ่า + รอเกิดใหม่ (ไม่เกิดซ้ำแบบมอนปกติ)", [r.gs.kills.red, r.gsGuardQ.length]);
      const si = r.mobs.get("gs_inner"); si.hp = 0; r.silentKill(si, Date.now());
      ok(r.mobs.has("gs_inner") && si.hp === r.gs.structHp("inner"), "สิ่งก่อสร้างไม่ตายเงียบ"); }
    // ทางลับเดินช้า
    const slow = [...GS_SLOW_CELLS][0].split(",").map(Number);
    const e = { x: slow[0] - 1, y: slow[1], moveMs: 300 };
    ok(r.stepAt(e, { x: slow[0], y: slow[1] }) === Math.round(300 / 0.7) && r.stepAt(e, { x: 1, y: 1 }) !== Math.round(300 / 0.7), "ทางลับ: ก้าวช้าลง 30%");
    ok(String(await r.dungeonCheck("r0")).includes("ศึก") && await r.gsCheck("r0") !== null, "อยู่ในสนามศึก: ดึงเข้าดันเจี้ยน/ศึกซ้อนไม่ได้");
    // จบศึก: ทหารยามเลิกไล่ · ตายหลังจบไม่นับ (ฟื้นที่ค่าย)
    { const g3 = [...r.mobs.values()].find((m: R) => m.type === "gs_guard"); g3.aggro = a.id; g3.aggroFrom = { x: g3.x, y: g3.y };
      await r.gs.finish("red", "stone"); r.gsTick(Date.now());
      ok(r.gs.ph === "done" && !g3.aggro, "จบศึก: ทหารยามเลิกไล่", g3.aggro);
      g3.aggro = a.id; r.updateAggro(g3, Date.now()); ok(!g3.aggro, "จบศึก: ทหารยามไม่ไล่ต่อ");
      const k0 = r.gs.kills.blue; b.out.length = 0; b.hp = 1; b.dead = false; b.pkShieldUntil = 0;
      r.knockOut(b, "ทดสอบ", Date.now());
      ok(!b.dead && r.gs.kills.blue === k0 && !b.out.some((m: ServerMsg) => m.t === "gs_dead"), "ตายหลังจบ: ไม่นับ ไม่มี gs_dead ฟื้นที่ค่าย"); }
  }
}
void main();
