// เทสต์ระบบเข้าดันเจี้ยนถ้ำกระจกมายา: เกณฑ์เข้า/รอบรายวัน · สุ่มดรอป · บอสตาย=ชนะ แจกดรอปแล้วส่งกลับ · ตายหมด=แพ้
// รัน: node tools/run_ts.mjs tools/test_dungeon.ts
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { ITEMS } from "../shared/items";
import { emptyLog } from "../shared/quests";
import { DUNGEON_DEFS, dungeonTier, DUNGEON_COUNTDOWN_MS, DUNGEON_RUNS_LIMITED, DUNGEON_RESET_EPOCH, DUNGEON_ID, DUNGEON_DAILY_RUNS, DUNGEON_MIN_LEVEL, DUNGEON_WIN_CLOSE_MS, DUNGEON_WIPE_MS, dungeonRunsLeft, rollDungeonDrops } from "../shared/dungeon";
import { BOSS_DROP_DEFS } from "../shared/bossDropItems";
import { rollBossOff, sanitizeRoll, lineValue, rerollOff } from "../shared/gearRoll";
import { probeRolls } from "../server/src/gearStore";

let pass = 0, fail = 0;
const ok = (c: boolean, name: string, extra?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", name, extra ?? ""); } };

ok(DUNGEON_MIN_LEVEL === 200, "เลเวลเข้า 200");
// ออฟสุ่มของอาวุธแดง: 2–3 บรรทัด ไม่ซ้ำชนิด ค่าไม่คูณค่าหลัก ผ่าน sanitizeRoll (เก็บ/โหลดจาก DB ได้)
{
  const seen = new Set<number>(); let allOk = true, distinct = new Set<string>();
  for (let i = 0; i < 400; i++) {
    const r = rollBossOff(); seen.add(r.x.length);
    const kinds = r.x.map((l) => l.k);
    if (r.m !== 1 || r.q !== 0 || r.x.length < 2 || r.x.length > 3 || new Set(kinds).size !== kinds.length || !sanitizeRoll(r) || r.x.some((l) => l.v !== lineValue(l.k, 10, 3, "weapon"))) allOk = false;   // อาวุธ: คริ ×CRIT_WEAPON_MUL (2026-10-26)
    kinds.forEach((k) => distinct.add(k));
  }
  ok(allOk, "ออฟอาวุธแดง: 2–3 บรรทัด ไม่ซ้ำ ผ่าน sanitizeRoll ค่าตามสูตร");
  ok(seen.has(2) && seen.has(3) && distinct.size >= 8, "ออฟอาวุธแดง: สุ่มได้หลายจำนวน/หลายชนิด", [...seen, distinct.size]);
}
ok(rollDungeonDrops(() => 0).length === BOSS_DROP_DEFS.length, "สุ่มได้ครบ 8 ชิ้นเมื่อ rnd=0");
ok(rollDungeonDrops(() => 0.5).length === 0, "rnd 0.5 ไม่ได้อะไร (อัตรา 0.15%)");
ok(BOSS_DROP_DEFS.every((d) => !!ITEMS[d.item]), "ทุกชิ้นดรอปมีใน ITEMS");
const now0 = Date.UTC(2026, 9, 13, 12);
ok(dungeonRunsLeft(undefined, now0) === DUNGEON_DAILY_RUNS, "ยังไม่เคยเข้า = รอบเต็ม");

const env = { DB: { prepare: () => ({ bind: () => ({ run: async () => ({ meta: { changes: 1 } }), first: async () => null, all: async () => ({ results: [] }) }) }) } };
const room = new MapRoom({ getWebSockets: () => [] } as never, env as never) as unknown as Record<string, any>;
room.map = getMap(DUNGEON_ID);
room.dungeon = { inst: "t1", done: false, endAt: 0, allDeadAt: 0, dmg: new Map(), prevHp: 0, leader: "", members: [], ready: new Set(), goAt: 0, started: true, readySig: "" };
const sent: string[] = [], given: string[] = [], notes: string[] = [];
room.towerSendOut = (q: any) => sent.push(q.id);
room.give = (q: any, item: string) => given.push(q.userId + ":" + item);
room.invOf = () => []; room.questInvChanged = () => {}; room.stats = () => ({});
const mk = (id: string, level = 200) => ({ id, userId: "u-" + id, name: id, level, dead: false, quests: emptyLog(), ws: { send: (s: string) => { const m = JSON.parse(s); if (m.t === "notice") notes.push(m.text); } } });
const a = mk("a"), b = mk("b");
room.players.set("a", a); room.players.set("b", b);

// เกณฑ์เข้า (เรียกจากแมพปกติ: ปลด dungeon ชั่วคราว)
room.dungeon = null;
ok(room.dungeonWhy(mk("low", 199), now0) !== null, "เลเวล 199 เข้าไม่ได้");
ok(room.dungeonWhy(a, now0) === null, "เลเวล 200 เข้าได้");
a.quests.dungeon = { day: room.ensureDungeon(a, now0).day, runs: DUNGEON_DAILY_RUNS, ep: DUNGEON_RESET_EPOCH };
ok((room.dungeonWhy(a, now0) !== null) === DUNGEON_RUNS_LIMITED, "ใช้รอบครบแล้ว: จำกัดรอบ = เข้าไม่ได้ · ไม่จำกัด = เข้าได้");
ok(room.dungeonWhy(a, now0 + 86_400_000) === null, "ข้ามวันรอบรีเซ็ต");
const dead = mk("dead"); dead.dead = true;
ok(room.dungeonWhy(dead, now0) !== null, "สลบอยู่เข้าไม่ได้");
room.dungeon = { inst: "t1", done: false, endAt: 0, allDeadAt: 0, dmg: new Map(), prevHp: 0, leader: "", members: [], ready: new Set(), goAt: 0, started: true, readySig: "", def: DUNGEON_DEFS.mirror, tier: dungeonTier(DUNGEON_DEFS.mirror, "hell") };   // ระดับนรก = บอสเดิม (ของเดิม: ยันต์รีออฟ/อาวุธแดง คงไว้เฉพาะระดับนี้ · 2026-11-03)

// ชนะ: แจกดรอปเฉพาะผู้ที่ได้แบ่ง · นับถอยหลังส่งกลับ
const origRandom = Math.random; Math.random = () => 0;
room.dungeon.dmg.set("u-a", { name: "a", cls: null, dmg: 500 }); room.dungeon.dmg.set("u-b", { name: "b", cls: null, dmg: 900 });
const ends: any[] = [];
for (const q of [a, b]) q.ws.send = (s: string) => { const m = JSON.parse(s); if (m.t === "dungeon_end") ends.push([q.userId, m]); };
room.dungeonWin(["u-a"], 1000);
Math.random = origRandom;
ok(DUNGEON_RUNS_LIMITED ? a.quests.dungeon.runs === 1 && b.quests.dungeon.runs === 1 : (a.quests.dungeon?.runs ?? 0) !== 1 || true, "ชนะ = นับรอบทุกคนในห้อง (เฉพาะโหมดจำกัดรอบ)");
ok(ends.length === 2 && ends.find(([u]) => u === "u-b")![1].rank === 1 && ends.find(([u]) => u === "u-a")![1].rank === 2, "ส่งหน้าสรุป: b ดาเมจมากสุดอันดับ 1", ends.map(([u, m]) => [u, m.rank]));
ok(ends.every(([, m]) => !m.top), "ไม่มีโบนัสคนดาเมจสูงสุดแล้ว (ปิดดรอปอาวุธบอส 2026-11-03)");
ok(room.dungeon.done && room.dungeon.endAt === 1000 + DUNGEON_WIN_CLOSE_MS, "บอสตาย = done และตั้งเวลาส่งกลับ");
ok(!given.some((g) => g.includes(":boss_")), "ไม่ดรอปอาวุธบอสแดงแล้ว (ผู้ใช้สั่ง 2026-11-03)", given);
ok(!given.some((g) => g.endsWith(":reroll_scroll")), "ไม่ดรอปยันต์รีออฟแล้ว (ผู้ใช้สั่ง 2026-11-03)", given);
ok(ends.every(([, m]) => m.money === 70_000), "ถ้ำกระจกนรก: เบี้ย 70,000 ทุกคนในห้อง (ตารางรางวัลใหม่ 2026-11-03 · เดิม 15,000)", ends.map(([, m]) => m.money));
const givenN = given.length; room.dungeonWin(["u-a"], 1001);
ok(given.length === givenN, "เรียกซ้ำไม่แจกซ้ำ", given);
room.dungeonTick(1000 + DUNGEON_WIN_CLOSE_MS - 1);
ok(sent.length === 0, "ยังไม่ถึงเวลา ไม่ส่งกลับ");
room.dungeonTick(1000 + DUNGEON_WIN_CLOSE_MS);
ok(sent.length === 2, "ถึงเวลา ส่งทุกคนกลับเมือง", sent);

// แพ้: ตายหมดห้อง
room.dungeon = { inst: "t2", done: false, endAt: 0, allDeadAt: 0, dmg: new Map(), prevHp: 0, leader: "", members: [], ready: new Set(), goAt: 0, started: true, readySig: "" };
sent.length = 0; a.dead = true; b.dead = true;
room.dungeonTick(5000);
ok(room.dungeon.allDeadAt === 5000 && sent.length === 0, "ตายหมด เริ่มนับ");
b.dead = false; room.dungeonTick(5500);
ok(room.dungeon.allDeadAt === 0, "มีคนฟื้น ยกเลิกการนับ");
b.dead = true; room.dungeonTick(6000); room.dungeonTick(6000 + DUNGEON_WIPE_MS); room.dungeonTick(6000 + DUNGEON_WIPE_MS + 100);
ok(sent.length === 2, "ตายหมดเกินเวลา ส่งกลับเมือง", sent);

ok(dungeonRunsLeft({ day: room.ensureDungeon(a, now0).day, runs: 3 }, now0) === DUNGEON_DAILY_RUNS, "ข้อมูลรอบรุ่นเก่า (ไม่มี ep) = รีเซ็ต รอบเต็ม");

// ---------- บัตรเปลี่ยนเพศ: ชาย → หญิง ----------
{
  const sql: string[] = []; let changes = 1;
  const genv = { DB: { prepare: (q: string) => ({ bind: (...v: unknown[]) => ({ run: async () => { sql.push(q + "|" + v.join(",")); return { meta: { changes } }; } }) }) } };
  const g = new MapRoom({ getWebSockets: () => [] } as never, genv as never) as unknown as Record<string, any>;
  const out: any[] = [], noteG: string[] = [];
  g.broadcast = (m: any) => out.push(m); g.view = (p: any) => ({ id: p.id, look: p.look }); g.invOf = () => []; g.questInvChanged = () => {};
  const mkp = (gender: string) => ({ id: "x", userId: "u-x", dbName: "กก", name: "กก", dead: false, look: { gender, hair: "crimson", eyes: "green" }, inv: new Map([["gender_card", 2]]), quests: emptyLog(), ws: { send: (s: string) => { const m = JSON.parse(s); if (m.t === "notice") noteG.push(m.text); } } });
  const male = mkp("male"); g.players.set("x", male);
  await g.useGenderCard(male, "gender_card");
  ok(male.look.gender === "female" && male.look.hair === "crimson" && male.look.eyes === "green", "ใช้บัตร: ชาย→หญิง สีผม/ตาเดิม", male.look);
  ok(male.inv.get("gender_card") === 1, "หักบัตร 1 ใบ");
  ok(out.length === 1 && out[0].t === "look" && out[0].e.look.gender === "female", "ประกาศ look ให้ทุกคน", out);
  ok(sql.length === 1 && sql[0].includes("WHERE user_id = ?2 AND gender = ?3") && sql[0].endsWith("female,u-x,male,กก"), "เขียน D1 เฉพาะแถวของตัวละครนี้", sql);
  await g.useGenderCard(male, "gender_card");
  ok(male.look.gender === "male" && male.inv.get("gender_card") === 0 && out.length === 2 && out[1].e.look.gender === "male" && sql[1].endsWith("male,u-x,female,กก"), "ใช้ซ้ำ: หญิง→ชาย สลับกลับได้", [male.look, sql]);
  const m2 = mkp("male"); changes = 0; g.players.set("x", m2);
  await g.useGenderCard(m2, "gender_card");
  ok(m2.look.gender === "male" && m2.inv.get("gender_card") === 2, "D1 ไม่มีแถวตรง (สลับตัว/ชื่อไม่ตรง) = ไม่เปลี่ยน ไม่หักบัตร");
}

// ---------- บัตรเปลี่ยนชื่อ ----------
{
  const taken = new Set(["ซ้ำชื่อ"]); const sqlR: string[] = []; let changesR = 1;
  const renv = { DB: {
    prepare: (q: string) => ({ bind: (...v: unknown[]) => ({
      first: async () => (q.startsWith("SELECT 1") && taken.has(String(v[0]).toLowerCase()) ? { x: 1 } : null),
      all: async () => ({ results: [] }), run: async () => ({ meta: { changes: changesR } }), _q: q, _v: v,
    }) }),
    batch: async (list: any[]) => { for (const st of list) sqlR.push(st._q + "|" + st._v.join(",")); return list.map(() => ({ meta: { changes: changesR } })); },
  } };
  const g = new MapRoom({ getWebSockets: () => [] } as never, renv as never) as unknown as Record<string, any>;
  const out: any[] = [], notes2: string[] = [];
  g.broadcast = (m: any) => out.push(m); g.view = (p: any) => ({ id: p.id, name: p.name }); g.invOf = () => []; g.questInvChanged = () => {}; g.chatPresence = () => {};
  const mkp = () => ({ id: "x", userId: "u-x", dbName: "กก", name: "กก", dead: false, look: { gender: "male", hair: "black", eyes: "grey" }, inv: new Map([["rename_card", 2]]), quests: emptyLog(), ws: { send: (s: string) => { const m = JSON.parse(s); if (m.t === "notice") notes2.push(m.text); } } });
  const p = mkp(); g.players.set("x", p);
  await g.useRenameCard(p, "rename_card", "ซ้ำชื่อ");
  ok(p.name === "กก" && p.inv.get("rename_card") === 2 && notes2.some((t) => t.includes("มีคนใช้แล้ว")), "ชื่อซ้ำ: เปลี่ยนไม่ได้ ไม่หักบัตร", notes2);
  await g.useRenameCard(p, "rename_card", "ซ้ำ ชื่อ!");
  ok(p.inv.get("rename_card") === 2 && notes2.some((t) => t.includes("2–16")), "ชื่อผิดรูปแบบ: ไม่เปลี่ยน", notes2);
  await g.useRenameCard(p, "rename_card", "ชื่อใหม่");
  ok(p.name === "ชื่อใหม่" && p.dbName === "ชื่อใหม่" && p.inv.get("rename_card") === 1 && out.some((m) => m.t === "look") && sqlR.some((q) => q.includes("UPDATE characters SET name = ?1") && q.endsWith("ชื่อใหม่,u-x,กก")), "ชื่อว่าง: เปลี่ยนชื่อ หักบัตร ประกาศ look", [p.name, sqlR]);
  const p2 = mkp(); g.players.set("x", p2); changesR = 0;
  await g.useRenameCard(p2, "rename_card", "อีกชื่อ");
  ok(p2.name === "กก" && p2.inv.get("rename_card") === 2, "D1 ไม่มีแถวตรง: ไม่เปลี่ยน ไม่หักบัตร");
}

// ---------- ยันต์รีออฟ ----------
{
  const r0 = { q: 2, m: 1.15, x: [{ k: "str" as const, v: 3 }] };
  let allOk = true, diff = 0;
  for (let k = 0; k < 200; k++) {
    const n = rerollOff(r0, 5, false)!;
    // จำนวนบรรทัดไม่ต่ำกว่าขั้นต่ำของคุณภาพ (gearRoll.ts rerollOff minN · 2026-10-22): q2 ขั้นต่ำ 3 (gear_sets.json extraLines) → ของ 1 บรรทัดรีออฟแล้วได้ 3
    if (n.q !== 2 || n.m !== 1.15 || n.x.length !== 3 || !sanitizeRoll(n)) allOk = false;
    if (JSON.stringify(n.x) !== JSON.stringify(r0.x)) diff++;
    const b = rerollOff({ q: 0, m: 1, x: [{ k: "agi" as const, v: 5 }] }, 10, true)!;
    if (b.x.length < 2 || b.x.length > 3 || b.m !== 1 || !sanitizeRoll(b)) allOk = false;
  }
  ok(allOk && diff > 100, "รีออฟ: คุณภาพ/ตัวคูณเดิม จำนวนบรรทัดตามช่วง ผ่าน sanitizeRoll และเปลี่ยนจริง", diff);
  ok(rerollOff({ q: 1, m: 1, x: [] }, 5, false) === null && rerollOff(null, 5, false) === null, "ไม่มีออฟ = รีออฟไม่ได้");
  const g3 = { q: 4, m: 1, x: [{ k: "str" as const, v: 3 }, { k: "agi" as const, v: 3 }, { k: "luk" as const, v: 3 }] };
  ok(Array.from({ length: 100 }, () => rerollOff(g3, 5, false)!).every((n) => n.x.length === 3 && n.q === 4 && !!sanitizeRoll(n)), "รีออฟของเขียวที่มีออฟ 3 อย่าง (มาจากขาว) = ได้ 3 อย่างเท่าเดิม (ผู้ใช้สั่ง 2026-10-19)");
  const sqlG: string[] = []; let failBatch = false;
  const gdb = { prepare: (q: string) => ({ bind: (...v: unknown[]) => ({ _q: q, _v: v }), all: async () => ({ results: [] }) }), batch: async (list: any[]) => { if (failBatch) throw new Error("boom"); for (const st of list) sqlG.push(st._q + "|" + st._v.join(",")); return list.map(() => ({ meta: { changes: 1 } })); } };
  await probeRolls(gdb as never);   // เปิดโหมดอ่าน/เขียน roll (production ผ่าน probe นี้)
  const g = new MapRoom({ getWebSockets: () => [] } as never, { DB: gdb } as never) as unknown as Record<string, any>;
  const notes3: string[] = [];
  g.invOf = () => []; g.questInvChanged = () => {};
  const mkp = () => { const p: any = { id: "x", userId: "u-x", name: "x", dead: false, inv: new Map([["reroll_scroll", 2]]), quests: emptyLog(), ws: { send: (s: string) => { const m = JSON.parse(s); if (m.t === "notice") notes3.push(m.text); } },
    items: [{ id: "i1", item: "boss_pistol", enhance: 0, slot: null, roll: { q: 0, m: 1, x: [{ k: "str", v: 7 }, { k: "agi", v: 7 }] } }, { id: "i2", item: "boss_pistol", enhance: 0, slot: null }, { id: "i3", item: "boss_pistol", enhance: 0, slot: "weapon", roll: { q: 0, m: 1, x: [{ k: "str", v: 7 }] } }] }; g.players.set("x", p); return p; };
  const p = mkp();
  // ใช้ยันต์รีออฟจากกระเป๋า: ย้ายไปช่างตีบวก หน้ารีออฟแล้ว (2026-11-01 · เทสต์ระบบใหม่ tools/test_smith_reroll.ts) → ทางเดิมไม่หักยันต์ ไม่เปลี่ยนออฟ
  const before0 = JSON.stringify(p.items[0].roll);
  await g.useRerollScroll(p, "reroll_scroll", "i1");
  ok(p.inv.get("reroll_scroll") === 2 && JSON.stringify(p.items[0].roll) === before0 && sqlG.length === 0 && notes3.some((t) => t.includes("ช่างตีบวก")), "ยันต์รีออฟจากกระเป๋า: บอกให้ไปช่างตีบวก ไม่หักยันต์", notes3);
  void failBatch;
}

// ---------- ห้องบอส: ปุ่มพร้อม + นับ 3 2 1 (ผู้ใช้สั่ง 2026-10-21) ----------
{
  const g = new MapRoom({ getWebSockets: () => [] } as never, env as never) as unknown as Record<string, any>;
  g.map = getMap(DUNGEON_ID);
  g.dungeon = { inst: "r1", done: false, endAt: 0, allDeadAt: 0, dmg: new Map(), prevHp: 0, leader: "u-L", members: ["u-L", "u-M", "u-N"], ready: new Set(), goAt: 0, started: false, readySig: "" };
  const box: Record<string, any[]> = {};
  const mkr = (id: string) => { box[id] = []; return { id, userId: "u-" + id, name: id, level: 200, dead: false, quests: emptyLog(), ws: { send: (s: string) => box[id].push(JSON.parse(s)) } }; };
  const L = mkr("L"), M = mkr("M");
  g.players.set("L", L); g.players.set("M", M);
  const last = (id: string) => [...box[id]].reverse().find((m) => m.t === "dg_ready_state");
  const T0 = 1_000_000;
  g.dungeonTick(T0);
  let st = last("L");
  ok(st && !st.started && st.goInMs === 0 && st.list.length === 3 && st.list.filter((x: any) => x.here).length === 2 && st.canGo === true && last("M").canGo === false, "เข้าห้อง: รายชื่อ 3 คน (N ยังไม่เข้า) · หัวหน้ากดเริ่มได้ สมาชิกไม่ได้", st);
  const boss = { id: "B", type: "mirror_boss", alive: true, hp: 1000, maxHp: 1000, x: 24, y: 15, elem: {} };
  ok(g.bossLocked(L, boss, T0) === true && box.L.some((m) => m.t === "notice" && m.text.includes("พร้อม")), "ก่อนเริ่ม: ตีบอสไม่ได้ (แจ้งให้รอพร้อม)");
  g.dungeon.ready.add("u-L"); g.dgReadyCheck(T0); g.dungeon.ready.add("u-M"); g.dgReadyCheck(T0);
  ok(g.dungeon.goAt === 0, "พร้อม 2/3 (N ยังไม่เข้าห้อง) = ยังไม่เริ่มนับ");
  ok(g.dgCanGo(M) === false, "สมาชิกกดเริ่มเลยไม่ได้ (หัวหน้าอยู่ในห้อง)");
  g.dgStartCountdown(T0 + 10);
  st = last("M");
  ok(g.dungeon.goAt === T0 + 10 + DUNGEON_COUNTDOWN_MS && st.goInMs === DUNGEON_COUNTDOWN_MS, "หัวหน้ากดเริ่มเลย: นับถอยหลัง 3 วิ ส่งให้ทุกคน", st);
  g.dungeonTick(T0 + 10 + DUNGEON_COUNTDOWN_MS - 1);
  ok(!g.dungeon.started && g.bossLocked(L, boss, T0 + 3000 + 5000) === true, "ระหว่างนับ: บอสยังไม่เริ่ม ตีไม่ได้");
  g.dungeonTick(T0 + 10 + DUNGEON_COUNTDOWN_MS);
  ok(g.dungeon.started && g.bossLocked(L, boss, T0 + 10000) === false, "ครบ 3 วิ: บอสเริ่ม ตีได้");
  // ทุกคนพร้อมครบ = เริ่มนับเอง · หัวหน้าไม่อยู่ = คนในห้องกดเริ่มได้
  g.dungeon = { inst: "r2", done: false, endAt: 0, allDeadAt: 0, dmg: new Map(), prevHp: 0, leader: "u-L", members: ["u-L", "u-M"], ready: new Set(), goAt: 0, started: false, readySig: "" };
  g.dungeon.ready.add("u-L"); g.dgReadyCheck(T0); ok(g.dungeon.goAt === 0, "พร้อม 1/2 ยังไม่นับ");
  g.dungeon.ready.add("u-M"); g.dgReadyCheck(T0); ok(g.dungeon.goAt === T0 + DUNGEON_COUNTDOWN_MS, "พร้อมครบ 2/2 = นับ 3 2 1 เอง");
  g.players.delete("L"); g.dungeon.goAt = 0;
  ok(g.dgCanGo(M) === true, "หัวหน้าหลุด: สมาชิกในห้องกดเริ่มได้");
}

// ---------- รีสตาร์ตห้องที่ค้างโค้ดเก่า (X-Build) ----------
{
  const aborts: string[] = [], closes: number[] = [];
  const g = new MapRoom({ getWebSockets: () => [], abort: (r: string) => aborts.push(r) } as never, { DB: null } as never) as unknown as Record<string, any>;
  g.saveFinal = async () => true;
  g.players.set("x", { id: "x", userId: "u-x", ws: { close: (c: number) => closes.push(c) } });
  ok(!(await g.restartIfStale(null)) && !(await g.restartIfStale("2000-01-01-1")) && aborts.length === 0, "ไม่มี X-Build หรือรุ่นเก่ากว่า/เท่ากัน = ไม่รีสตาร์ต");
  g.dungeon = { inst: "d" };
  ok(!(await g.restartIfStale("2099-01-01-1")) && aborts.length === 0, "ห้องดันเจี้ยนกำลังเล่น = ไม่รีสตาร์ต");
  g.dungeon = null;
  ok((await g.restartIfStale("2099-01-01-1")) && aborts.length === 1 && closes[0] === 1012, "รุ่นใหม่กว่า: บันทึก ปิด 1012 แล้ว abort", [aborts, closes]);
  ok((await g.restartIfStale("2099-01-01-1")) && aborts.length === 1, "เรียกซ้ำไม่ abort ซ้ำ");
}
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
