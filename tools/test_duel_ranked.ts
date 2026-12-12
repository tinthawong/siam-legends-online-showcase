// ดวล 1v1 จัดอันดับ (duel_1v1_pack 2026-12-03): กติกา duel_rules.json · คิว/คำท้า (RdHub) · ยก/เวลา/ยา/หลุด (RdRoom) · ต่อกับ MapRoom จริง
// รัน: node tools/run_test_puroi.mjs tools/test_duel_ranked.ts
import RULES from "../shared/data/duelRules.json";
import {
  RD_MAPS, RD_POTIONS, RD_COUNT_MS, RD_ROUND_MS, RD_DISCONNECT_MS, RD_JOIN_WAIT_MS, isDuelMap, rankOfPoints, rdApply, rdNewState, rdOpen, rdPair, rdRange, rdRoll, rdSeason,
  rdSeasonResetPoints, rdDay, RD_SEASON_START, RD_SEASON_MS, RD_VS_MS, type RdState,
} from "../shared/duelRanked";
import { isPkZone } from "../shared/arenaConfig";
import { parseLog } from "../shared/quests";
import { MAPS, getMap } from "../shared/map";
import { RdHub } from "../server/src/chat/rdHub";
import { RdRoom, type RdFighter } from "../server/src/rdRoom";
import { MapRoom } from "../server/src/MapRoom";
import { derive, newStats } from "../shared/game";
import { gearOf } from "../shared/equipment";
import { equipOf, type ItemInst } from "../server/src/gearStore";
import type { RdMatch, ServerMsg } from "../shared/protocol";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const th = (y: number, m: number, d: number, h: number, mi = 0) => Date.UTC(y, m - 1, d, h - 7, mi);

// ---------- กติกา ----------
ok(RD_MAPS.join() === "duel-1,duel-2,duel-3" && RD_MAPS.every((m) => !!MAPS[m] && MAPS[m].name === RULES.maps.find((x) => x.id === m)!.name), "แมพดวล 3 แมพ ชื่อตาม duel_rules.json");
for (const m of RD_MAPS) { const g = getMap(m), r = g.entryCell("red"), b = g.entryCell("blue"); ok(r.x < b.x && r.x !== g.spawn.x + 99999, `${m}: จุดเกิด red ซ้าย blue ขวา`, [r, b]); }
ok(isPkZone(1, "duel-2") && !isPkZone(1, "nakhon-suwan") && isDuelMap("duel-3") && !isDuelMap("pvp-arena"), "สนามดวลแตะคู่แล้วตีได้ (isPkZone)");
ok(!rdOpen(th(2026, 12, 5, 17, 59)) && rdOpen(th(2026, 12, 5, 18, 0)) && rdOpen(th(2026, 12, 5, 22, 59)) && !rdOpen(th(2026, 12, 5, 23, 0)), "เปิดจัดอันดับ 18:00 ถึง 23:00 เวลาไทย");
ok(rankOfPoints(0).name === "ทองแดง" && rankOfPoints(999).id === 1 && rankOfPoints(1000).name === "เงิน" && rankOfPoints(1600).name === "ทอง" && rankOfPoints(2400).name === "เพชร" && rankOfPoints(2800).name === "ราชันย์", "แรงก์ตามแต้ม 0/1000/1600/2400/2800");
// ---------- ตรวจรอบ 2 (2026-12-03) ----------
ok(!rdOpen(th(2026, 12, 3, 17, 59)) && rdOpen(th(2026, 12, 3, 18, 0)) && rdOpen(th(2026, 12, 4, 19)) && !rdOpen(th(2026, 12, 2, 19)), "ฤดูกาลแรกเริ่มคิดแต้ม 3 ธ.ค. 18:00");
{ const T0 = th(2026, 12, 6, 19); let q: RdState = { ...rdNewState(rdSeason(T0), rdDay(T0)), points: 1601, tier: 3 };
  for (const r of ["lose", "lose", "win", "lose"] as const) q = rdApply(q, r, true, "x" + Math.random(), T0).s;
  ok(q.points < 1600 && q.tier === 3, "ชนะคั่นแต่ยังต่ำกว่าเกณฑ์: แพ้ 1 ครั้งยังไม่ตก", q);
  q = rdApply(q, "lose", true, "y", T0).s;
  ok(q.tier === 2, "ชนะคั่นแต่ยังต่ำกว่าเกณฑ์: แพ้อีก 2 ครั้งติด = ตกแรงก์", q); }
{ const T0 = th(2026, 12, 6, 19), bad = { points: "1200", last: null, wins: NaN } as unknown as RdState;
  const q = rdRoll(bad, T0), r = rdApply(bad, "win", true, "z", T0).s;
  ok(q.points === 1000 && Array.isArray(q.last) && q.wins === 0 && r.points === 1025, "ข้อมูลเสียใน DB ไม่ทำให้ล้ม/แต้มเพี้ยน", [q, r]); }
{ const T1 = RD_SEASON_START + 1000, T4 = RD_SEASON_START + 3 * RD_SEASON_MS + 1000;
  const q = rdRoll({ ...rdNewState(1, rdDay(T1)), points: 2800, tier: 5, seasonBest: 5 }, T4);
  ok(q.season === 4 && q.points === rdSeasonResetPoints(rdSeasonResetPoints(rdSeasonResetPoints(2800))) && q.prevSeason === 1 && q.prevBest === 5, "ข้ามหลายฤดูกาล: ลดแต้มทุกฤดู + เก็บแรงก์สูงสุดฤดูเก่า", q); }
const T = th(2026, 12, 5, 19);
let s: RdState = rdNewState(rdSeason(T), rdDay(T));
ok(s.points === 1000 && s.tier === 2, "เริ่ม 1000 แต้ม (เงิน)");
const seq: number[] = [];
for (let i = 0; i < 5; i++) { const r = rdApply(s, "win", true, `o${i}`, T); seq.push(r.d.points); s = r.s; }
ok(seq.join() === "25,25,30,35,40", "ชนะติดกัน: ครั้งที่ 3 +5 สะสมสูงสุด +15", seq);
for (let i = 0; i < 3; i++) s = rdApply(s, "win", true, `p${i}`, T).s;
ok(rdApply(s, "win", true, "x", T).d.points === 40, "โบนัสชนะติดกันไม่เกิน +15");
{ const r = rdApply(s, "lose", true, "x", T); ok(r.d.points === -15 && r.s.streak === 0, "แพ้ −15 และรีเซ็ตชนะติดกัน"); }
{ const r = rdApply(rdNewState(1, rdDay(T)), "draw", true, "x", T); ok(r.d.points === 0 && r.s.draws === 1, "เสมอ 0 แต้ม"); }
{ let z: RdState = { ...rdNewState(1, rdDay(T)), points: 5, tier: 1 }; z = rdApply(z, "lose", true, "x", T).s; ok(z.points === 0, "แต้มไม่ต่ำกว่า 0"); }
{   // ป้องกันตกแรงก์: ต่ำกว่าเกณฑ์แล้วต้องแพ้อีก 2 ครั้งติดถึงตก
  let z: RdState = { ...rdNewState(rdSeason(T), rdDay(T)), points: 1605, tier: 3 };
  z = rdApply(z, "lose", true, "a", T).s; ok(z.points === 1590 && z.tier === 3 && z.prot === 1, "ต่ำกว่าเกณฑ์ทอง: ยังเป็นทอง");
  z = rdApply(z, "lose", true, "b", T).s; ok(z.tier === 3, "แพ้อีก 1 ครั้ง: ยังเป็นทอง");
  z = rdApply(z, "lose", true, "c", T).s; ok(z.tier === 2 && z.prot === 0, "แพ้ครบอีก 2 ครั้งติด: ตกเป็นเงิน", z);
  let y: RdState = { ...rdNewState(rdSeason(T), rdDay(T)), points: 1605, tier: 3 };
  y = rdApply(y, "lose", true, "a", T).s; y = rdApply(y, "win", true, "b", T).s; y = rdApply(y, "lose", true, "c", T).s; y = rdApply(y, "lose", true, "d", T).s;
  ok(y.tier === 3, "ชนะคั่น = นับแพ้ติดกันใหม่", y);
  let u: RdState = { ...rdNewState(rdSeason(T), rdDay(T)), points: 1590, tier: 2 };
  u = rdApply(u, "win", true, "a", T).s; ok(u.tier === 3 && u.seasonBest === 3, "แต้มถึงเกณฑ์ = ขึ้นแรงก์ทันที + แรงก์สูงสุดฤดูกาล");
}
{   // เหรียญดวล: ชนะ 30 แพ้ 10 ไม่เกิน 300/วัน · ไม่จัดอันดับ = ไม่ได้เหรียญ/แต้ม
  let z = rdNewState(rdSeason(T), rdDay(T)); let got = 0;
  for (let i = 0; i < 12; i++) { const r = rdApply(z, "win", true, `q${i}`, T); got += r.d.tokens; z = r.s; }
  ok(got === 300 && z.dayTokens === 300, "เหรียญดวลไม่เกิน 300 ต่อวัน", got);
  ok(rdApply(rdNewState(1, rdDay(T)), "lose", true, "x", T).d.tokens === 10, "แพ้ได้ 10 เหรียญ");
  const f = rdApply(rdNewState(rdSeason(T), rdDay(T)), "win", false, "x", T);
  ok(f.d.points === 0 && f.d.tokens === 0 && f.s.wins === 0 && f.s.streak === 0 && f.s.dayRanked === 0, "ดวลกระชับมิตร: ไม่แตะแต้ม/เหรียญ/โควตา/สถิติ/ชนะติดกัน");
  { let g = rdNewState(rdSeason(T), rdDay(T)); for (let i = 0; i < 5; i++) g = rdApply(g, "win", false, `f${i}`, T).s; ok(rdApply(g, "win", true, "z", T).d.points === 25, "ชนะกระชับมิตรสะสม ไม่เพิ่มโบนัสชนะติดกันจัดอันดับ"); }
  const n = rdRoll({ ...z, day: z.day }, T + 86_400_000);
  ok(n.dayTokens === 0 && n.dayRanked === 0, "ขึ้นวันใหม่ = รีเซ็ตโควตา/เหรียญรายวัน");
}
ok(rdSeason(RD_SEASON_START) === 1 && rdSeason(RD_SEASON_START + RD_SEASON_MS) === 2 && rdSeasonResetPoints(2000) === 1500 && rdSeasonResetPoints(800) === 1000, "ฤดูกาล 30 วัน · แต้มใหม่ 1000 + (เดิม − 1000)/2 ไม่ต่ำกว่า 1000");
{ const z = rdRoll({ ...rdNewState(1, 0), points: 2900, tier: 5, seasonBest: 5 }, RD_SEASON_START + RD_SEASON_MS + 5); ok(z.season === 2 && z.points === 1950 && z.tier === 3 && z.seasonBest === 3, "เข้าฤดูกาลใหม่: ลดแต้ม/แรงก์ตามสูตร", z); }
ok(rdRange(0) === 100 && rdRange(15_000) === 200 && rdRange(30_000) === 400 && rdRange(99_000) === 400, "ช่วงแต้มจับคู่ 100 → 200 → 400 ทุก 15 วิ");
{
  const q = [{ uid: "a", points: 1000, since: T, last: [] }, { uid: "b", points: 1150, since: T, last: [] }];
  ok(rdPair(q, T + 1000).length === 0 && rdPair(q, T + 16_000).length === 1, "ห่าง 150 แต้ม: รอ 15 วิแล้วจับคู่ได้");
  ok(rdPair([{ uid: "a", points: 1000, since: T, last: ["b"] }, { uid: "b", points: 1000, since: T, last: [] }], T + 60_000).length === 0, "ไม่จับคู่ซ้ำคนล่าสุด 3 คน");
}

{ const q = parseLog(JSON.stringify({ active: {}, done: [], rdBack: { map: "nakhon-suwan", x: 320, y: 480, ch: 4 } })); ok(q.rdBack?.map === "nakhon-suwan" && q.rdBack.x === 320 && q.rdBack.ch === 4, "จุดเดิมก่อนดวลอ่านกลับจากฐานข้อมูลได้", q.rdBack); }
// ---------- RdHub (คิว/คำท้า/ผล) ----------
const mem = new Map<string, RdState>();
const store = {
  async load(uid: string, now: number) { return rdRoll(mem.get(uid) ?? rdNewState(rdSeason(now), rdDay(now)), now); },
  async loadMany(uids: string[], now: number) { const m = new Map<string, RdState>(); for (const u of uids) m.set(u, await store.load(u, now)); return m; },
  save(uid: string, st: RdState) { return { run: async () => { mem.set(uid, st); } } as never; },
  match() { return { run: async () => {} } as never; },
  async commit(ss: { run(): Promise<void> }[]) { for (const x of ss) await x.run(); },
  async top() { return []; }, async rankOf() { return 1; },
};
let now = th(2026, 12, 5, 19);
const sent: { uid: string; m: { t: string; [k: string]: unknown } }[] = [];
const online: Record<string, { name: string; level: number; cls: string | null; room: string | null }> = {
  u1: { name: "แดง", level: 300, cls: "muay", room: "nakhon-suwan" }, u2: { name: "ฟ้า", level: 310, cls: "gun", room: "lotus-landing~3" },
  u3: { name: "ถ้ำ", level: 300, cls: "mage", room: "mirror-dungeon^abc" },
  u4: { name: "ม่วง", level: 300, cls: "mage", room: "nakhon-suwan" }, u5: { name: "เขียว", level: 300, cls: "gun", room: "nakhon-suwan" },
};
const pulls: string[] = []; let checkFail: string | null = null;
const hub = new RdHub({
  now: () => now, store: store as never, online: (u) => online[u] ?? null, byName: (n) => Object.entries(online).find(([, o]) => o.name === n)?.[0] ?? null,
  send: (uid, m) => sent.push({ uid, m: m as never }), check: async (u) => (u === checkFail ? "สลบอยู่" : null),
  pull: async (u, _r, m, side) => { pulls.push(`${u}:${side}:${m.map}`); return true; }, abort: async () => {}, friends: async () => [], rng: () => 0.3,
});
const last = (uid: string, t: string) => [...sent].reverse().find((x) => x.uid === uid && x.m.t === t)?.m;
(async () => {
  now = th(2026, 12, 5, 12);
  ok((await hub.queueJoin("u1"))?.includes("นอกเวลา") === true, "นอกเวลาเข้าคิวจัดอันดับไม่ได้");
  now = th(2026, 12, 5, 19);
  ok((await hub.queueJoin("u3"))?.includes("ดันเจี้ยน") === true, "อยู่ดันเจี้ยน/หอคอย = เข้าคิวไม่ได้");
  ok(await hub.queueJoin("u1") === null && last("u1", "rd_q")?.st === "wait", "เข้าคิวได้ · แจ้งสถานะรอ");
  ok(await hub.queueJoin("u2") === null, "คนที่ 2 เข้าคิว");
  hub.tick(); await new Promise((r) => setTimeout(r, 0)); await new Promise((r) => setTimeout(r, 0));
  ok(pulls.length === 2 && pulls.some((x) => x.startsWith("u1")) && pulls.some((x) => x.startsWith("u2")) && !hub.inQueue("u1"), "จับคู่แล้วดึงทั้งคู่เข้าสนาม", pulls);
  const ma = hub.matchOf("u1"), mb = hub.matchOf("u2");
  ok(!!ma && !!mb && ma.m.inst === mb.m.inst && ma.side !== mb.side && ma.m.ranked && RD_MAPS.includes(ma.m.map) && ma.m.vsAt === ma.m.created + RD_VS_MS, "แมตช์: ห้องเดียวกัน คนละฝั่ง จัดอันดับ แมพสุ่ม", ma);
  ok((await hub.queueJoin("u1"))?.includes("แมตช์") === true, "อยู่ในแมตช์ = เข้าคิวซ้อนไม่ได้");
  const winner = ma!.m.red.uid;
  const r1 = await hub.result(ma!.m.inst, winner, "2-0", "จบการแข่งขัน", {});
  const r2 = await hub.result(ma!.m.inst, winner, "2-0", "จบการแข่งขัน", {});
  ok(!!r1 && r1[winner].d.points === 25 && r1[ma!.m.blue.uid].d.points === -15 && r2 === r1 && mem.get(winner)!.points === 1025, "บันทึกผลครั้งเดียว (เรียกซ้ำได้ผลเดิม)", r1);
  ok(!hub.matchOf("u1") && !hub.matchOf("u2"), "จบแมตช์ = ปลดสิทธิ์ห้อง");
  ok(await hub.result("nope", null, "0-0", "x", {}) === null, "ไม่มีสิทธิ์ (ChatHub รีสตาร์ต) = ไม่คิดผล");
  // คำท้า
  ok((await hub.challenge("u1", "ไม่มีใคร"))?.includes("ไม่พบ") === true && (await hub.challenge("u1", "แดง"))?.includes("ตัวเอง") === true, "ท้าคนไม่ออนไลน์/ตัวเองไม่ได้");
  ok(await hub.challenge("u1", "ฟ้า") === null && last("u2", "rd_invite")?.from && (last("u2", "rd_invite") as { until: number }).until === now + 15_000, "ส่งคำท้า นับถอยหลัง 15 วิ");
  const inv = last("u2", "rd_invite") as { id: string };
  ok((await hub.answer("u1", inv.id, true))?.includes("หมดอายุ") === true, "คนอื่นตอบแทนไม่ได้");
  ok(await hub.answer("u2", inv.id, false) === null && String(last("u1", "rd_note")?.text).includes("ปฏิเสธ"), "ปฏิเสธ = แจ้งผู้ท้า");
  await hub.challenge("u1", "ฟ้า"); now += 16_000; hub.tick();
  ok(String(last("u1", "rd_note")?.text).includes("หมดเวลา") && last("u2", "rd_invite_end"), "ครบ 15 วิไม่ตอบ = คำท้าหมดเวลา");
  now = th(2026, 12, 5, 12);   // นอกเวลา: ท้าได้ แต่ไม่คิดแต้ม
  await hub.challenge("u1", "ฟ้า"); const inv2 = last("u2", "rd_invite") as { id: string };
  pulls.length = 0; ok(await hub.answer("u2", inv2.id, true) === null, "ตอบรับคำท้า");
  await new Promise((r) => setTimeout(r, 0)); await new Promise((r) => setTimeout(r, 0));
  const mf = hub.matchOf("u1");
  ok(!!mf && mf.m.ranked === false && pulls.length === 2, "นอกเวลา: ดวลกระชับมิตร (ไม่คิดแต้ม)", mf?.m.ranked);
  const before = mem.get("u2")!.points;
  await hub.result(mf!.m.inst, "u2", "2-1", "x", {});
  ok(mem.get("u2")!.points === before && mem.get("u2")!.wins >= 1, "กระชับมิตร: แต้มไม่เปลี่ยน");
  // ไม่พร้อม = ไม่เริ่ม + คนพร้อมกลับเข้าคิว
  now = th(2026, 12, 5, 20); checkFail = "u5";
  await hub.queueJoin("u4"); await hub.queueJoin("u5"); pulls.length = 0; hub.tick();
  await new Promise((r) => setTimeout(r, 0)); await new Promise((r) => setTimeout(r, 0));
  ok(pulls.length === 0 && hub.inQueue("u4") && !hub.inQueue("u5") && String(last("u5", "rd_note")?.text).includes("สลบ"), "อีกฝ่ายไม่พร้อม: ไม่เริ่ม คนที่พร้อมกลับเข้าคิว");
  checkFail = null; hub.queueLeave("u4"); hub.dispose();
  {   // จับคู่ซ้อน: งานหลังไม่ลบสิทธิ์ของแมตช์ที่สำเร็จ
    now = th(2026, 12, 5, 21); pulls.length = 0;
    online.u6 = { name: "ส้ม", level: 300, cls: "gun", room: "nakhon-suwan" }; online.u7 = { name: "ชมพู", level: 300, cls: "gun", room: "nakhon-suwan" };
    const p1 = hub.start("u6", "u7", true, null), p2 = hub.start("u6", "u4", true, null);
    const [m1, m2] = await Promise.all([p1, p2]);
    ok(!!m1 && m2 === null && hub.matchOf("u6")?.m.inst === m1!.inst && !hub.matchOf("u4"), "เริ่มแมตช์ซ้อนกันได้แค่แมตช์เดียว", [m1?.inst, m2]);
    await hub.result(m1!.inst, null, "0-0", "x", {});
  }
  // โควตา 10 แมตช์/วัน
  mem.set("u1", { ...(await store.load("u1", now)), dayRanked: 10 });
  ok((await hub.queueJoin("u1"))?.includes("ครบ 10") === true, "จัดอันดับครบ 10 ครั้ง/วัน = เข้าคิวไม่ได้");
  hub.dispose();

  // ---------- RdRoom (ยก/เวลา/ยา/หลุด) ----------
  const M: RdMatch = { inst: "i1", map: "duel-1", mapName: "x", ranked: true, red: { uid: "r", name: "R", cls: null, level: 1, tier: 2, points: 1000 }, blue: { uid: "b", name: "B", cls: null, level: 1, tier: 2, points: 1000 }, created: 0, vsAt: 0 };
  let t = 1_000_000;
  const F: Record<string, RdFighter | undefined> = { r: { id: "pr", userId: "r", name: "R", hp: 100, maxHp: 100, dead: false }, b: undefined };
  const box: { uid: string; m: ServerMsg }[] = []; let resets = 0, res: unknown = null, backs: string[] = [], cancelled = false;
  const room = new RdRoom(M, {
    now: () => t, fighter: (u) => F[u], send: (f, m) => box.push({ uid: f.userId, m }),
    roundReset: (f) => { resets++; f.hp = f.maxHp; f.dead = false; },
    result: async (w, sc, reason) => { res = { w, sc, reason }; return { r: { d: { points: 25, tokens: 30, tierBefore: 2, tierAfter: 2, streak: 1 }, s: { points: 1025, tokens: 30 } } }; },
    cancel: () => { cancelled = true; }, sendBack: (f) => backs.push(f.userId),
  });
  room.joined("r"); room.tick();
  ok(room.ph === "wait", "รอคู่ดวลเข้าสนาม");
  F.b = { id: "pb", userId: "b", name: "B", hp: 40, maxHp: 100, dead: false }; room.joined("b"); room.tick();
  ok(room.ph === "count" && room.round === 1 && resets === 2 && F.b!.hp === 100, "มาครบ: ยก 1 นับถอยหลัง + เลือดเต็มทั้งคู่");
  ok(!room.canHit("r", "b"), "ช่วงนับถอยหลังตีกันไม่ได้");
  ok(room.potionOk("r"), "ช่วงนับถอยหลังใช้ยาได้");
  t += RD_COUNT_MS; room.tick();
  ok(room.ph === "fight" && room.canHit("r", "b") && !room.canHit("r", "r"), "เริ่ม! ตีกันได้เฉพาะคู่ดวล");
  for (let i = 0; i < RD_POTIONS; i++) room.potionUsed("r");
  ok(!room.potionOk("r") && room.potionOk("b") && room.stats.r.pots === RD_POTIONS, "ยายกละ 5 ขวด");
  F.b!.hp = 0; F.b!.dead = true; room.tick();
  ok(room.ph === "gap" && room.wins.red === 1 && box.some((x) => x.m.t === "rd_banner" && x.m.kind === "ko" && x.m.winner === "red"), "เลือดหมด = K.O. แดงชนะยก");
  t = room.endsAt; room.tick();
  ok(room.round === 2 && room.ph === "count" && room.potionOk("r") && !F.b!.dead, "ยก 2: ฟื้น + ยาครบ 5 ใหม่");
  t += RD_COUNT_MS; room.tick(); F.r!.hp = 50; F.b!.hp = 50; t += RD_ROUND_MS; room.tick();
  ok(room.ph === "gap" && room.wins.red === 1 && room.wins.blue === 0 && box.some((x) => x.m.t === "rd_banner" && x.m.kind === "draw"), "หมดเวลาเลือด % เท่ากัน = ยกเสมอ ไม่นับ");
  t = room.endsAt; room.tick(); t += RD_COUNT_MS; room.tick();
  F.r!.hp = 30; F.b!.hp = 60; t += RD_ROUND_MS; room.tick();
  ok(room.wins.blue === 1, "หมดเวลา: เลือด % มากกว่าชนะยก");
  t = room.endsAt; room.tick(); t += RD_COUNT_MS; room.tick();
  room.left("b"); F.b = undefined; t += RD_DISCONNECT_MS - 1000; room.tick();
  ok(room.ph === "fight", "หลุดยังไม่ถึง 30 วิ = ยังสู้ต่อ");
  t += 2000; room.tick(); await new Promise((r) => setTimeout(r, 0));
  ok(room.ph === "done" && room.winner === "red" && (res as { reason: string }).reason.includes("หลุด") && box.some((x) => x.uid === "r" && x.m.t === "rd_result"), "หลุดเกิน 30 วิ = แพ้แมตช์ · ส่งผลดวล");
  t += 5000; room.tick();
  ok(backs.join() === "r", "จบแล้วส่งกลับจุดเดิม");
  // ไม่มีใครมา
  const room2 = new RdRoom({ ...M, inst: "i2" }, { now: () => t, fighter: () => undefined, send: () => {}, roundReset: () => {}, result: async () => null, cancel: () => { cancelled = true; }, sendBack: () => {} });
  t += RD_JOIN_WAIT_MS; room2.tick();
  ok(room2.ph === "done" && cancelled, "ไม่มีใครเข้าสนาม = ยกเลิกแมตช์");
  // ชนะ 2 ยก
  const F3: Record<string, RdFighter> = { r: { id: "a", userId: "r", name: "R", hp: 100, maxHp: 100, dead: false }, b: { id: "c", userId: "b", name: "B", hp: 100, maxHp: 100, dead: false } };
  let res3: { w: string | null; sc: string } | null = null;
  const room3 = new RdRoom({ ...M, inst: "i3" }, { now: () => t, fighter: (u) => F3[u], send: () => {}, roundReset: (f) => { f.hp = f.maxHp; f.dead = false; }, result: async (w, sc) => { res3 = { w, sc }; return null; }, cancel: () => {}, sendBack: () => {} });
  room3.tick();
  for (let i = 0; i < 2; i++) { t += RD_COUNT_MS; room3.tick(); F3.b.hp = 0; F3.b.dead = true; room3.tick(); t = room3.endsAt; room3.tick(); }
  await new Promise((r) => setTimeout(r, 0));
  ok(room3.ph === "done" && res3!.w === "r" && res3!.sc === "2-0", "ชนะ 2 ยกก่อน = ชนะแมตช์ 2-0", res3);

  // ---------- MapRoom จริง ----------
  const mk = (map: string) => { const R = new MapRoom({ getWebSockets: () => [] } as never, { DB: {}, CHAT_HUB: { idFromName: () => "w", get: () => new Proxy({}, { get: () => () => Promise.resolve(null) }) } } as never) as unknown as Record<string, any>; R.map = getMap(map); return R; };
  const items: ItemInst[] = [], st = newStats();
  const mkP = (id: string, uid: string, R: Record<string, any>) => {
    const out: ServerMsg[] = [];
    const p: Record<string, any> = { id, kind: "player", name: id, userId: uid, x: 100, y: 100, hp: 5000, maxHp: 10_000, sp: 0, maxSp: 100, level: 300, dead: false, ws: { send: (x: string) => out.push(JSON.parse(x)), deserializeAttachment: () => ({ id }), close: () => {} }, der: derive(300, st, gearOf(equipOf(items), {})), st: { ...st }, points: 0, gear: gearOf(equipOf(items), {}), money: 1000, quests: { active: {}, done: [] }, inv: new Map([["potion_hp2000", 20]]), equip: equipOf(items), items, gearV: 1, gearRemoved: new Set(), exp: 0, path: [], target: null, auto: false, skillReady: {}, skill: null, mapId: R.map.id, cls: null, party: null, dashEndAt: 0, fx: [], potionCd: {}, nextPotionAt: 0, nextSpPotionAt: 0, out };
    R.players.set(id, p); return p;
  };
  {   // ห้องปกติ: rdPull จำจุดเดิม + หน้า VS · rdAbort ล้าง
    const R = mk("nakhon-suwan"); R.channel = 4; const p = mkP("pa", "ua", R); p.x = 777; p.y = 888;
    const m: RdMatch = { ...M, red: { ...M.red, uid: "ua" }, vsAt: Date.now() + 60_000 };
    ok(await R.rdCheck("ua") === null && await R.rdCheck("nobody") !== null, "ห้องปกติ: ตรวจความพร้อม");
    ok(await R.rdPull("ua", m, "red") === true && p.quests.rdBack.map === "nakhon-suwan" && p.quests.rdBack.x === 777 && p.quests.rdBack.ch === 4 && p.out.some((x: ServerMsg) => x.t === "rd_vs"), "จับคู่แล้ว: จำจุดเดิม (แมพ/ตำแหน่ง/ช่อง) + หน้า VS", p.quests.rdBack);
    ok(await R.rdCheck("ua") !== null, "รอวาปอยู่ = จับคู่ซ้อนไม่ได้");
    await R.rdAbort("ua");
    ok(!p.quests.rdBack && p.out.some((x: ServerMsg) => x.t === "rd_abort") && await R.rdCheck("ua") === null, "อีกฝ่ายไม่พร้อม: ยกเลิกการวาป");
    p.dead = true; ok(await R.rdCheck("ua") !== null, "สลบอยู่ = ดวลไม่ได้");
    p.dead = false; p.pkAt = Date.now(); ok(String(await R.rdCheck("ua")).includes("ต่อสู้"), "เพิ่งตี/โดนตีผู้เล่น = หนีไปดวลไม่ได้"); p.pkAt = 0;
    await R.rdPull("ua", m, "red"); ok(String(await R.dungeonCheck("ua")).includes("ดวล"), "รอวาปเข้าดวล = ดึงเข้าดันเจี้ยนไม่ได้"); await R.rdAbort("ua");
  }
  {   // ห้องดวล: ตีได้เฉพาะช่วงต่อสู้ · ยา 5 ขวด · ต้นยกฟื้นเต็ม · ไม่เสียเบี้ย
    const R = mk("duel-2");
    const m: RdMatch = { ...M, map: "duel-2", red: { ...M.red, uid: "ur" }, blue: { ...M.blue, uid: "ub" } };
    R.rk = new RdRoom(m, R.rdHost());
    const a = mkP("pr", "ur", R), b = mkP("pb", "ub", R);
    R.rk.joined("ur"); R.rk.joined("ub"); R.rk.tick();
    ok(R.rk.ph === "count" && a.hp === a.maxHp && b.hp === b.maxHp && a.x === getMap("duel-2").entryCell("red").x && b.x === getMap("duel-2").entryCell("blue").x, "ต้นยก: เลือดเต็ม + ยืนจุดเกิดฝั่งตัวเอง");
    ok(R.pkBlock(a, b) === "รอเริ่มยก", "นับถอยหลัง: ตีไม่ได้");
    R.rk.endsAt = 0; R.rk.tick();
    ok(R.pkBlock(a, b) === null, "เริ่มแล้ว: ตีคู่ดวลได้ (ไม่สนเลเวล/กิลด์)");
    ok(R.rebirthPkHalf() === true && R.pkHealZone() === true, "สนามดวลใช้กฎช่อง PK (จุติครึ่ง/ฮีล PK)");
    ok(String(await R.dungeonCheck("ur")).includes("ดวล"), "อยู่สนามดวล = หัวหน้าปาร์ตี้ดึงเข้าดันเจี้ยนไม่ได้");
    a.hp = 100; let n = 0;
    for (let i = 0; i < 8; i++) { a.nextPotionAt = 0; a.potionCd = {}; a.hp = 100; if (R.usePotion(a, "potion_hp2000", Date.now())) n++; }
    ok(n === RD_POTIONS && a.inv.get("potion_hp2000") === 20 - RD_POTIONS, "ยาในสนามดวลใช้ได้ยกละ 5 ขวด", n);
    b.hp = 1; const money = b.money;
    R.pkDamage(a, b, 999_999, true, false, Date.now());
    ok(b.dead && b.money === money && !b.out.some((x: ServerMsg) => x.t === "revive_offer") && R.rk.stats.ur.dmg > 0 && R.rk.stats.ur.crits === 1, "ล้มในสนามดวล: ไม่เสียเบี้ย ไม่มีหน้าต่างคืนชีพ · นับดาเมจ/คริ");
    R.rk.tick();
    ok(R.rk.wins.red === 1 && R.rk.ph === "gap", "ล้มคู่ดวล = ชนะยก");
    R.rk.endsAt = 0; R.rk.tick();
    ok(!b.dead && b.hp === b.maxHp && R.rk.round === 2, "ยกถัดไป: ฟื้นเต็มให้เอง");
    R.rk.ph = "fight"; R.recalc(a); const mx0 = a.maxHp; a.hp = 100; a.maxHp = mx0 - 50; R.recalc(a);
    ok(a.hp === 100, "ระหว่างยก: ค่าเลือดสูงสุดเพิ่ม (สลับปีก/การ์ด) ไม่เติมเลือด", a.hp);
    R.rk.ko(b.userId); b.dead = false; R.rk.tick();
    ok(R.rk.wins.red === 2, "K.O. นับทันทีแม้ตัวถูกฟื้นก่อน tick (หลุดตอนล้ม)", R.rk.wins);
    { // AUTO ในสนามดวล (ผู้เล่นแจ้ง 2026-12-03 ยืนมองหน้ากัน): ไล่ตีคู่ดวลทั่วแมพ แม้ตั้ง "ยิงมอนอย่างเดียว" และวงบอทเล็ก
      R.rk.ph = "fight"; b.dead = false; b.hp = b.maxHp; a.dead = false; a.target = null; a.pkScanAt = 0; a.talk = null; a.pickup = null;
      a.x = 9; a.y = 32; b.x = 87; b.y = 32; a.auto = true; a.autoPk = false; a.autoPkRevenge = true; a.autoCenter = { x: 9, y: 32 };
      try { R.updatePlayer(a, Date.now()); } catch { /* ผู้เล่นจำลองไม่ครบทุกช่อง */ }
      ok(a.target === `pk:${b.id}`, "AUTO ในสนามดวล: ตั้งเป้าคู่ดวลแม้อยู่ไกล 78 ช่อง/ตั้งยิงมอนอย่างเดียว", a.target);
    }
  }
  console.log(`ดวล 1v1: ผ่าน ${pass} ไม่ผ่าน ${fail}`);
  if (fail) process.exit(1);
  process.exit(0);
})();
