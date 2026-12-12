// ศึกชิงเมือง ฝั่ง ChatHub (GsHub + gsStore บน node:sqlite ในหน่วยความจำ): ลงชื่อ · สายแข่ง 3 รอบ · ศึกอาทิตย์ · ผล/เหรียญ · เจ้าเมือง · ร้าน · กล่อง · ภาษี
// รัน: node tools/run_ts.mjs tools/test_gs_hub.ts
import { DatabaseSync } from "node:sqlite";
import { GS_BLESS, GS_CHEST, GS_COIN, GS_MATCH_MS, GS_PULL_MS, gsSchedule, gsWeek, type GsPass, type GsPlayerStat, type GsSide } from "../shared/guildSiege";
import { GsHub, GS_GUARD_NAME, GS_QUAL_LATE_MS, GS_SIEGE_LATE_MS } from "../server/src/chat/gsHub";
import { createGsStore } from "../server/src/gsStore";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, i?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", n, i === undefined ? "" : JSON.stringify(i)); } };
const TH = 7 * 3_600_000, DAY = 86_400_000, MIN = 60_000;
const th = (y: number, mo: number, d: number, h = 0, mi = 0) => Date.UTC(y, mo - 1, d, h, mi) - TH;

// ---------- ฐานข้อมูลจำลอง (D1 บน node:sqlite) ----------
const raw = new DatabaseSync(":memory:");
type S = { sql: string; params: unknown[] };
const mk = (sql: string, params: unknown[] = []) => {
  const s = {
    sql, params,
    bind: (...v: unknown[]) => mk(sql, v),
    run: async () => { const r = raw.prepare(sql).run(...(params as never[])); return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }; },
    all: async <T,>() => ({ results: raw.prepare(sql).all(...(params as never[])) as T[] }),
    first: async <T,>() => ((raw.prepare(sql).get(...(params as never[])) as T | undefined) ?? null),
  };
  return s;
};
const db = {
  prepare: (sql: string) => mk(sql),
  batch: async (stmts: S[]) => {
    raw.exec("BEGIN");
    try { const out = []; for (const s of stmts) { const r = raw.prepare(s.sql).run(...(s.params as never[])); out.push({ meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } }); } raw.exec("COMMIT"); return out; }
    catch (e) { raw.exec("ROLLBACK"); throw e; }
  },
};
raw.exec(`
CREATE TABLE characters (user_id TEXT PRIMARY KEY, name TEXT NOT NULL, level INTEGER NOT NULL, class TEXT, created_at INTEGER NOT NULL);
CREATE TABLE guilds (id TEXT PRIMARY KEY, name TEXT NOT NULL, leader TEXT NOT NULL, created_at INTEGER NOT NULL DEFAULT 0, points INTEGER NOT NULL DEFAULT 0);
CREATE TABLE guild_members (user_id TEXT PRIMARY KEY, guild_id TEXT NOT NULL, role TEXT NOT NULL, joined_at INTEGER NOT NULL, elder INTEGER NOT NULL DEFAULT 0);
CREATE TABLE mail (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL, tab TEXT NOT NULL DEFAULT 'sys', title TEXT NOT NULL, body TEXT NOT NULL DEFAULT '', sender TEXT NOT NULL DEFAULT 'ระบบ', sign TEXT, money INTEGER NOT NULL DEFAULT 0, items TEXT, created_at INTEGER NOT NULL, expires_at INTEGER NOT NULL, read_at INTEGER, claimed_at INTEGER, deleted INTEGER NOT NULL DEFAULT 0);
`);
const q1 = <T,>(sql: string, ...p: unknown[]) => raw.prepare(sql).get(...(p as never[])) as T;
const exec = (sql: string, ...p: unknown[]) => raw.prepare(sql).run(...(p as never[]));

// กิลด์ g1..g6 (g1 เลเวลเฉลี่ยสูงสุด) · สมาชิก <g>_0 หัวกิลด์ <g>_1 รอง <g>_2.._7 สมาชิก · <g>_low เลเวล 50
const JOIN0 = th(2026, 12, 1);
const GUILDS = ["g1", "g2", "g3", "g4", "g5", "g6"];
for (const [gi, g] of GUILDS.entries()) {
  exec("INSERT INTO guilds (id, name, leader) VALUES (?, ?, ?)", g, `กิลด์${g}`, `${g}_0`);
  for (let i = 0; i < 8; i++) {
    const u = `${g}_${i}`;
    exec("INSERT INTO characters (user_id, name, level, class, created_at) VALUES (?, ?, ?, 'muay', 1)", u, `ชื่อ${u}`, 200 - gi * 10);
    exec("INSERT INTO guild_members (user_id, guild_id, role, joined_at) VALUES (?, ?, ?, ?)", u, g, i === 0 ? "leader" : i === 1 ? "officer" : "member", JOIN0);
  }
  exec("INSERT INTO characters (user_id, name, level, class, created_at) VALUES (?, ?, 50, 'muay', 1)", `${g}_low`, `ต่ำ${g}`);
  exec("INSERT INTO guild_members (user_id, guild_id, role, joined_at) VALUES (?, ?, 'member', ?)", `${g}_low`, g, JOIN0);
}
exec("INSERT INTO characters (user_id, name, level, class, created_at) VALUES ('lone', 'คนเดียว', 200, 'muay', 1)");
const main5 = (g: string) => [0, 1, 2, 3, 4].map((i) => `${g}_${i}`);
const roster = (g: string) => ({ main: main5(g), subs: [`${g}_5`] });

// ---------- ฮับ ----------
let now = th(2026, 12, 6, 12);
const sent: { uid: string; m: { t: string; [k: string]: unknown } }[] = [];
const online = new Map<string, string | null>();   // uid → ห้อง
for (const g of GUILDS) for (let i = 0; i < 8; i++) online.set(`${g}_${i}`, "nakhon-suwan");
const pulls: string[] = [], refreshed: string[] = [];
let ko = "g1_4";
const store = createGsStore(db as never);
const realCommit = store.commit;
let failCommit = 0;   // > 0 = commit ครั้งที่ n นับจากนี้ล้ม
store.commit = async (ss) => { if (failCommit > 0 && --failCommit === 0) throw new Error("จำลองฐานล้ม"); return realCommit(ss); };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const mkHub = () => new GsHub({
  now: () => now, store,
  online: (u) => (online.has(u) ? { name: `ชื่อ${u}`, level: 200, cls: "muay", room: online.get(u) ?? null } : null),
  send: (uid, m) => sent.push({ uid, m: m as never }),
  check: async (u) => (u === ko ? "สลบอยู่" : null),
  pull: async (u, _room, p) => { pulls.push(`${u}:${p.side}:${p.inst}`); return true; },
  refresh: async (u) => { refreshed.push(u); },
  rng: () => 0.3,
});
let hub = mkHub();
const last = (uid: string, t: string) => [...sent].reverse().find((x) => x.uid === uid && x.m.t === t)?.m;
const coinsOf = (u: string) => q1<{ coins: number } | undefined>("SELECT coins FROM gs_player WHERE ck = ?", `${u}#1`)?.coins ?? 0;
const pdata = (u: string) => JSON.parse(q1<{ data: string } | undefined>("SELECT data FROM gs_player WHERE ck = ?", `${u}#1`)?.data ?? "{}") as Record<string, unknown>;
const stats = (p: GsPass, f: (u: string, side: GsSide) => Partial<GsPlayerStat> = () => ({})): GsPlayerStat[] =>
  (["red", "blue"] as const).flatMap((side) => [...p[side].main, ...p[side].subs].map((u) => ({ uid: u, name: u, side, kills: 1, deaths: 1, struct: 0, caps: 0, presentMs: 15 * MIN, idleMaxMs: 10_000, ...f(u, side) })));

(async () => {
  const W = gsWeek(th(2026, 12, 7)), S = gsSchedule(W);
  // ---------- ลงชื่อ ----------
  ok((await hub.register("g1_0", main5("g1"), [])) !== null, "ก่อนวันเปิดระบบลงชื่อไม่ได้");
  now = th(2026, 12, 7, 12);
  ok((await hub.register("g1_2", main5("g1"), []))?.includes("หัวกิลด์") === true, "สมาชิกธรรมดาลงชื่อไม่ได้");
  ok((await hub.register("lone", ["lone"], []))?.includes("กิลด์") === true, "ไม่มีกิลด์ลงชื่อไม่ได้");
  ok((await hub.register("g1_0", [...main5("g1"), "g1_low"], []))?.includes("เลเวล") === true, "ตัวแทนต้อง Lv100+");
  ok((await hub.register("g1_0", [...main5("g1"), "g2_5"], []))?.includes("ไม่ได้อยู่ในกิลด์") === true, "ตัวแทนต้องเป็นสมาชิกกิลด์");
  ok((await hub.register("g1_0", [], []))?.includes("ตัวจริง") === true, "ตัวจริงอย่างน้อย 1 คน");
  ok((await hub.register("g1_0", main5("g1"), ["g1_5", "g1_6", "g1_7"]))?.includes("สำรอง") === true, "สำรองไม่เกิน 2");
  ok((await hub.register("g1_1", roster("g1").main, roster("g1").subs)) === null && String(last("g1_1", "gs_note")?.text).includes("ลงชื่อ"), "รองหัวกิลด์ลงชื่อได้");
  for (const g of ["g2", "g3", "g4", "g5"]) ok((await hub.register(`${g}_0`, roster(g).main, roster(g).subs)) === null, `${g} ลงชื่อ`);
  // ย้ายกิลด์แล้วลงซ้ำในสัปดาห์เดียวกันไม่ได้
  exec("UPDATE guild_members SET guild_id = 'g6' WHERE user_id = 'g5_5'");
  ok((await hub.register("g6_0", ["g6_0", "g5_5"], []))?.includes("กิลด์อื่น") === true, "ย้ายกิลด์แล้วลงศึกซ้ำในสัปดาห์ไม่ได้");
  exec("UPDATE guild_members SET guild_id = 'g5' WHERE user_id = 'g5_5'");
  // สลับตัวละคร (บัญชีเดียวกัน ตัวละครอื่น) ลงไม่ได้
  exec("UPDATE characters SET created_at = 99 WHERE user_id = 'g3_4'");
  ok((await hub.register("g3_0", roster("g3").main, roster("g3").subs))?.includes("ตัวละครอื่น") === true, "บัญชีเดียวลงได้ตัวละครเดียวต่อสัปดาห์");
  exec("UPDATE characters SET created_at = 1 WHERE user_id = 'g3_4'");
  { const l = await hub.lobby("g1_0");
    ok(l.regOpen && l.my?.manage === true && l.reg?.main.length === 5 && l.members.length === 9 && l.entries.length === 5 && l.owner === null, "ล็อบบี้: ลงชื่อแล้ว 5 กิลด์ หัวกิลด์เห็นสมาชิก", { e: l.entries.length, m: l.members.length });
    const l2 = await hub.lobby("g1_3"); ok(l2.members.length === 0 && l2.my?.manage === false, "สมาชิกธรรมดาไม่เห็นรายชื่อจัดทีม"); }
  // g4 ถอนชื่อแล้วลงใหม่ได้ · คนที่ออกจากกิลด์ก่อนแข่งถูกตัด
  ok((await hub.unregister("g4_0")) === null && (await hub.lobby("g4_0")).reg === null, "ถอนชื่อได้");
  ok((await hub.register("g4_0", roster("g4").main, roster("g4").subs)) === null, "ลงใหม่ได้");
  exec("DELETE FROM guild_members WHERE user_id = 'g4_4'");
  now = th(2026, 12, 12, 0, 1);
  ok((await hub.register("g6_0", ["g6_0"], []))?.includes("นอกเวลา") === true, "เสาร์ลงชื่อไม่ได้");

  // ---------- รอบคัดเลือก 1 (20:00) ----------
  now = S.qual[0] - GS_PULL_MS - 1000; await hub.tick();
  ok((await hub.lobby("g1_0")).bracket === null, "ยังไม่ถึงเวลา = ยังไม่สร้างสายแข่ง");
  now = S.qual[0] - GS_PULL_MS + 1000; failCommit = 2; await hub.tick();   // commit ที่ 2 (สร้างคู่ของรอบ) ล้ม
  ok(await hub.passFor("g4_0") === null && (await hub.lobby("g1_0")).bracket?.matches.every((m) => !m.inst) === true && pulls.length === 0, "สร้างคู่ของรอบล้ม = คืนสถานะ ไม่มีสิทธิ์ค้าง ไม่ดึงใคร");
  now += 5000; await hub.tick();
  let L = await hub.lobby("g1_0"), b = L.bracket!;
  ok(b.size === 8 && b.seeds.map((x) => x.gid).join() === "g1,g2,g3,g4,g5" && b.matches.length === 7, "สายแข่ง 5 กิลด์ (เรียงเลเวลเฉลี่ย) ในสาย 8", b.seeds);
  const r1 = b.matches.filter((m) => m.round === 1 && m.inst);
  ok(r1.length === 1 && r1[0].a === "g4" && r1[0].b === "g5" && b.matches.filter((m) => m.reason === "bye").length === 3, "รอบแรก: เล่นคู่เดียว g4 v g5 · 3 บาย", b.matches);
  const p45 = (await hub.passFor("g4_0"))!;
  ok(!!p45 && p45.inst === r1[0].inst && p45.side === "red" && p45.red.gid === "g4" && p45.blue.gid === "g5" && p45.startAt === S.qual[0] && p45.mode === "qual", "สิทธิ์เข้าห้อง: ฝั่ง/ห้อง/เวลาเริ่ม", p45);
  ok(!p45.red.main.includes("g4_4") && p45.red.main.length === 4 && p45.red.subs.join() === "g4_5", "คนที่ออกจากกิลด์แล้วถูกตัดจากรายชื่อตอนสร้างแมตช์", p45.red);
  ok(await hub.passFor("g1_0") === null && await hub.passFor("g6_0") === null, "กิลด์บาย/ไม่ลงชื่อ = ไม่มีสิทธิ์ห้อง");
  ok(pulls.filter((x) => x.includes(p45.inst)).length === 9 && last("g5_0", "gs_call") !== undefined, "tick ถัดไปสร้างคู่ได้ · ดึงเฉพาะตัวจริงที่ออนไลน์ทั้งสองฝั่ง + แจ้ง gs_call", pulls.length);
  ok(!pulls.some((x) => x.startsWith("g5_5:") || x.startsWith("g4_5:")) && last("g5_5", "gs_call") !== undefined && String(last("g5_5", "gs_note")?.text).includes("ตัวสำรอง"), "ตัวสำรองไม่ถูกดึง: แจ้งให้กดเข้าสนามเองเมื่อตัวจริงขาด");
  ok(await hub.enter("g5_5") === null && pulls.at(-1)!.startsWith("g5_5:"), "ตัวสำรองกดเข้าสนามเองได้");
  ok((await hub.lobby("g4_0")).my_match?.role === "main" && (await hub.lobby("g4_5")).my_match?.role === "sub", "ล็อบบี้บอกแมตช์ของเรา ตัวจริง/สำรอง");
  // ผล: g4 (แดง) ชนะ · g4_1 ยืนนิ่ง · g4_2 อยู่ไม่ถึง 10 นาที · g4_3 MVP
  now = S.qual[0] + 15 * MIN;
  for (const u of [...p45.red.main, ...p45.blue.main]) online.set(u, `guildwar-1^${p45.inst}`);
  const st1 = stats(p45, (u) => (u === "g4_1" ? { idleMaxMs: 100_000 } : u === "g4_2" ? { presentMs: 2 * MIN } : u === "g4_3" ? { kills: 9 } : {}));
  const res1 = await hub.result({ inst: p45.inst, matchId: p45.matchId, mode: "qual", winner: "red", reason: "time", stats: st1 });
  ok(!!res1 && res1.mvp === "g4_3" && res1.coins.g4_3 === GS_COIN.qualWin + GS_COIN.mvp && res1.coins.g4_0 === GS_COIN.qualWin && res1.coins.g5_0 === GS_COIN.qualLose, "เหรียญ: ชนะ 20 แพ้ 10 MVP +10", res1);
  ok(res1!.coins.g4_1 === undefined && res1!.coins.g4_2 === undefined && coinsOf("g4_1") === 0, "ยืนนิ่งเกิน 90 วิ / อยู่ไม่ถึง 10 นาที = ไม่ได้เหรียญ");
  const res1b = await hub.result({ inst: p45.inst, matchId: p45.matchId, mode: "qual", winner: "blue", reason: "stone", stats: st1 });
  ok(JSON.stringify(res1b) === JSON.stringify(res1) && coinsOf("g4_3") === 30, "เรียกผลซ้ำ = ผลเดิม ไม่คิดซ้ำ", res1b);
  ok(await hub.result({ inst: "w1xnope", matchId: "x", mode: "qual", winner: "red", reason: "time", stats: [] }) === null, "แมตช์ที่ไม่รู้จัก = null");
  ok(await hub.passFor("g4_0") === null, "จบแมตช์ = ปลดสิทธิ์ห้อง");
  for (const u of online.keys()) online.set(u, "nakhon-suwan");
  b = (await hub.lobby("g1_0")).bracket!;
  ok(b.matches.find((m) => m.round === 2 && m.slot === 0)?.b === "g4", "ผู้ชนะขึ้นรอบ 2");

  // ---------- รอบ 2 (20:25): restart ChatHub กลางแมตช์ ----------
  now = S.qual[1] - GS_PULL_MS + 2000; await hub.tick();
  b = (await hub.lobby("g1_0")).bracket!;
  const r2 = b.matches.filter((m) => m.round === 2);
  ok(r2.every((m) => !!m.inst) && r2[0].a === "g1" && r2[0].b === "g4" && r2[1].a === "g2" && r2[1].b === "g3", "รอบ 2: g1 v g4 · g2 v g3", r2);
  ok(String(last("g1_4", "gs_note")?.text).includes("สลบ"), "ดึงไม่ได้ (สลบ) = แจ้งเหตุผล กดเข้าเองทีหลังได้");
  hub.dispose(); hub = mkHub();   // ChatHub รีสตาร์ต
  const pA = (await hub.passFor("g1_0"))!, pB = (await hub.passFor("g2_0"))!;
  ok(!!pA && !!pB && pA.inst === r2[0].inst && pB.inst === r2[1].inst, "รีสตาร์ตแล้วสิทธิ์ห้องยังอยู่ (เก็บใน gs_week)");
  now = S.qual[1] + 1000; ko = "";
  ok(await hub.enter("g1_4") === null && pulls.at(-1)!.startsWith("g1_4:"), "gs_enter: ดึงเข้าสนามเอง");
  now = S.qual[1] + 2 * MIN; await hub.tick();
  ok(!!(await hub.passFor("g1_0")), "รีสตาร์ต: แมตช์ที่เริ่มก่อนบูต +60 วิ ไม่ถูกตัดสินไม่มีคนมา (รอสัญญาณชีพ 3 นาที)");
  for (const t of [2.5, 5, 10, 15, 19]) { now = S.qual[1] + t * MIN; hub.aliveBeat(pA.inst, { red: 5, blue: 5 }); hub.aliveBeat(pB.inst, { red: 5, blue: 5 }); await hub.tick(); }
  ok(!!(await hub.passFor("g1_0")) && !!(await hub.passFor("g2_0")), "มีสัญญาณชีพจากห้อง = ฮับไม่ตัดสินแทน");
  now = S.qual[1] + 20 * MIN;
  ok(!!(await hub.result({ inst: pA.inst, matchId: pA.matchId, mode: "qual", winner: pA.side, reason: "stone", stats: stats(pA, (u) => (u === "g1_0" ? { kills: 20 } : {})) })), "ผลรอบ 2 คู่แรก (หลังรีสตาร์ต)");
  await hub.aliveBeat(pB.inst, { red: 5, blue: 5 }, { roomAt: S.qual[1] + 4 * MIN, phase: "fight" });   // ห้องสร้างครั้งแรกหลังเวลาเริ่ม (ทุกคนเข้าช้า)
  const rB = await hub.result({ inst: pB.inst, matchId: pB.matchId, mode: "qual", winner: pB.side === "red" ? "blue" : "red", reason: "time", stats: stats(pB), rebuilt: true, roomAt: S.qual[1] + 4 * MIN });
  ok(rB?.winner === (pB.side === "red" ? "blue" : "red") && rB.reason === "time", "ห้องแรกสร้างหลังเวลาเริ่มไม่ใช่สนามสร้างใหม่ · ไม่สนธง rebuilt ของห้อง · คืนผู้ชนะที่บันทึก", rB);
  b = (await hub.lobby("g1_0")).bracket!;
  ok(b.matches.find((m) => m.round === 3)?.a === "g1" && b.matches.find((m) => m.round === 3)?.b === "g3", "ชิง: g1 v g3", b.matches.find((m) => m.round === 3));
  // ---------- รอบ 3 (20:50) ----------
  now = S.qual[2] - GS_PULL_MS + 2000; await hub.tick();
  const pF = (await hub.passFor("g1_0"))!;
  now = S.qual[2] + 20 * MIN;
  now = S.qual[2] + 40 * MIN;   // ผลมาช้า (ห้องส่งซ้ำ) แต่สนามจบจริงที่ +12 นาที
  const resF = await hub.result({ inst: pF.inst, matchId: pF.matchId, mode: "qual", winner: pF.side, reason: "stone", stats: stats(pF, (u) => (u === "g1_0" ? { kills: 20 } : u === "g3_1" ? { presentMs: 7 * MIN } : {})), endAt: S.qual[2] + 12 * MIN });
  ok(resF?.coins.g3_1 === GS_COIN.qualLose, "เวลาแมตช์คิดจาก endAt ของห้อง (จบ 12 นาที อยู่ 7 นาที = ได้เหรียญ) ไม่ใช่เวลาที่ผลมาถึง", resF?.coins);
  L = await hub.lobby("g1_0");
  ok(L.bracket?.champion === "g1" && L.siege?.red === "g1" && L.siege.guards === true, "แชมป์ g1 · ศึกอาทิตย์ยังไม่มีเจ้าเมือง = ทหารยาม", L.siege);
  ok(coinsOf("g1_0") === 2 * (GS_COIN.qualWin + GS_COIN.mvp), "g1_0: รอบ 2/3 ชนะ+MVP (รอบ 1 บาย)", coinsOf("g1_0"));

  // ---------- ศึกอาทิตย์: ไม่มีเจ้าเมือง = ทหารยาม ----------
  now = S.siege - GS_PULL_MS + 1000; refreshed.length = 0; await hub.tick();
  const pS = (await hub.passFor("g1_0"))!;
  ok(!!pS && pS.mode === "siege" && pS.side === "red" && pS.guards && pS.blue.gid === null && pS.blue.name === GS_GUARD_NAME && pS.blue.main.length === 0, "ศึก: g1 แดง บุกทหารยาม NPC", pS);
  ok(L.coins.cap === 100, "เพดานสัปดาห์ 100");
  now = S.siege + 12 * MIN;
  const resS = await hub.result({ inst: pS.inst, matchId: pS.matchId, mode: "siege", winner: "red", reason: "stone", stats: stats(pS, (u) => (u === "g1_0" ? { kills: 30 } : {})) });
  ok(resS!.coins.g1_0 === 100 - 60 && coinsOf("g1_0") === 100 && pdata("g1_0").earned === 100, "เหรียญเต็มเพดาน 100 ต่อสัปดาห์ (ได้แค่ส่วนที่เหลือ)", resS);
  ok(resS!.coins.g1_2 === GS_COIN.win && pdata("g1_2").conqueror === true, "ชนะศึกครั้งแรก = ฉายาผู้พิชิตเมือง", pdata("g1_2"));
  L = await hub.lobby("g2_0");
  ok(L.owner?.gid === "g1" && L.owner.leader === "ชื่อg1_0" && L.siege?.winner === "red", "g1 เป็นเจ้าเมือง", L.owner);
  ok(refreshed.includes("g1_7") && refreshed.includes("g1_2"), "แจ้งห้องของสมาชิกกิลด์เจ้าเมืองใหม่ให้โหลดสิทธิ์ใหม่", refreshed);
  { const pk = await hub.perks("g1_0"), pm = await hub.perks("g1_7"), po = await hub.perks("g2_0");
    ok(pk.owner && pk.lord && pk.conqueror && pm.owner && !pm.lord && !po.owner && !po.lord, "สิทธิ์: สมาชิกเจ้าเมือง/ฉายาเจ้าเมืองเฉพาะหัวกิลด์", [pk, pm, po]); }
  ok(q1<{ guild_id: string }>("SELECT guild_id FROM gs_city WHERE k = 'main'").guild_id === "g1" && q1<{ n: number }>("SELECT COUNT(*) AS n FROM gs_matches").n === 5, "บันทึกเจ้าเมือง + ประวัติ 5 แมตช์");

  ok(await hub.ownerName() === "กิลด์g1", "ป้ายเมือง: ชื่อเจ้าเมืองจากแคช");
  // ---------- แคชสิทธิ์ ----------
  ok((await hub.perks("g1_7")).owner, "สมาชิกเจ้าเมืองได้บัฟ");
  exec("UPDATE guild_members SET guild_id = 'g6' WHERE user_id = 'g1_7'");
  ok((await hub.perks("g1_7")).owner, "แคชสิทธิ์ (ยังไม่แจ้ง)");
  refreshed.length = 0; hub.refresh(["g1_7"]);
  ok(!(await hub.perks("g1_7")).owner && refreshed.includes("g1_7"), "ออกจากกิลด์แล้วแจ้ง = ล้างแคช + ห้องโหลดใหม่ทันที");
  exec("UPDATE guild_members SET guild_id = 'g1' WHERE user_id = 'g1_7'"); hub.forget("g1_7");
  ok((await hub.perks("g1_7")).owner, "forget (สลับตัวละคร) = อ่านใหม่");
  // ---------- ล็อบบี้อัตโนมัติ ----------
  { const n0 = sent.filter((x) => x.uid === "g6_0" && x.m.t === "gs_lobby").length;
    await hub.lobby("g6_1"); await hub.lobby("g6_0", true);
    await hub.tax("g6_0", 1); (hub as unknown as { pushLobbies(): void }).pushLobbies(); (hub as unknown as { pushLobbies(): void }).pushLobbies();
    await sleep(1200);
    const n1 = sent.filter((x) => x.uid === "g6_0" && x.m.t === "gs_lobby").length;
    ok(n1 === n0 + 1 && !sent.some((x) => x.uid === "g6_1" && x.m.t === "gs_lobby"), "ล็อบบี้ส่งใหม่เฉพาะคนที่กดเปิด (รวมหลายครั้งเป็นครั้งเดียว)", [n0, n1]);
    now += 16 * MIN; (hub as unknown as { pushLobbies(): void }).pushLobbies(); await sleep(1200);
    ok(sent.filter((x) => x.uid === "g6_0" && x.m.t === "gs_lobby").length === n1, "การส่งซ้ำไม่ต่ออายุ: 15 นาทีแล้วหยุดส่ง");
    now -= 16 * MIN; }
  // ---------- ภาษี ----------
  await hub.tax("g5_0", 10_000);
  await hub.tax("g5_0", 30); await hub.tax("g5_0", 30); await hub.tax("g5_0", 30); await hub.tax("g5_0", 30);
  ok(q1<{ points: number }>("SELECT points FROM guilds WHERE id = 'g1'").points === 2, "ภาษี 2% → แต้มกิลด์เจ้าเมือง (เศษสะสมไว้)");
  await hub.tax("g5_0", 5_000);
  ok(q1<{ points: number }>("SELECT points FROM guilds WHERE id = 'g1'").points === 3, "เศษสะสมครบแล้วได้แต้ม");

  // ---------- กล่องคลังเมือง ----------
  ok((await hub.chest("g2_0"))?.includes("เจ้าเมือง") === true, "กิลด์อื่นรับกล่องไม่ได้");
  exec("UPDATE guild_members SET joined_at = ? WHERE user_id = 'g1_7'", now - 2 * DAY);
  ok((await hub.chest("g1_7"))?.includes("3 วัน") === true, "อยู่กิลด์ไม่ถึง 3 วัน รับไม่ได้");
  const c0 = coinsOf("g1_3"), e0 = pdata("g1_3").earned;
  ok((await hub.chest("g1_3")) === null && coinsOf("g1_3") === c0 + GS_CHEST.coins && pdata("g1_3").earned === e0, "รับกล่อง: +5 เหรียญ (ไม่นับเพดาน)");
  { const m = q1<{ money: number; items: string; tab: string }>("SELECT money, items, tab FROM mail WHERE user_id = 'g1_3' ORDER BY id DESC");
    ok(m.money === GS_CHEST.money && m.items.includes("mat_enh_a") && m.items.includes("potion_red_big"), "ของในกล่องส่งทางจดหมาย", m); }
  ok((await hub.chest("g1_3"))?.includes("รับแล้ว") === true, "วันละ 1 กล่อง");
  ok(coinsOf("g1_0") === 100 && (await hub.chest("g1_0")) === null && coinsOf("g1_0") === 105, "เหรียญจากกล่องเกินเพดานสัปดาห์ได้");

  exec("UPDATE characters SET created_at = 77 WHERE user_id = 'g1_3'");   // สลับเป็นตัวละครอื่นของบัญชีเดียวกัน (อยู่กิลด์เจ้าเมืองเหมือนกัน)
  ok((await hub.chest("g1_3"))?.includes("รับแล้ว") === true, "กล่องวันละ 1 ต่อบัญชี (สลับตัวละครไม่ได้เพิ่ม)");
  exec("UPDATE characters SET created_at = 1 WHERE user_id = 'g1_3'");
  // ---------- ร้านเหรียญศึก ----------
  ok((await hub.buy("g1_0", "ws_gems"))?.includes("ยังไม่เปิด") === true, "ของเร็ว ๆ นี้ซื้อไม่ได้");
  ok((await hub.buy("g1_0", "nope")) !== null, "สินค้าไม่มี");
  ok((await hub.buy("g5_1", "ws_title"))?.includes("ไม่พอ") === true, "เหรียญไม่พอ");
  for (let i = 0; i < 5; i++) await hub.buy("g1_0", "ws_potion");
  ok(coinsOf("g1_0") === 55 && (await hub.buy("g1_0", "ws_potion"))?.includes("ครบ") === true, "ยาซื้อได้ 5 ครั้งต่อสัปดาห์", coinsOf("g1_0"));
  ok(q1<{ n: number }>("SELECT COUNT(*) AS n FROM mail WHERE user_id = 'g1_0' AND items LIKE '%potion_red_big%' AND title LIKE 'ร้าน%'").n === 5, "ของจากร้านส่งทางจดหมาย");
  exec("UPDATE characters SET created_at = 77 WHERE user_id = 'g1_0'");
  exec("INSERT INTO gs_player (ck, user_id, coins, data, updated_at) VALUES ('g1_0#77', 'g1_0', 500, '{\"coins\":500}', 0)");
  ok((await hub.buy("g1_0", "ws_potion"))?.includes("ครบ") === true, "โควตาร้านต่อบัญชี (สลับตัวละครไม่ได้เพิ่ม)");
  exec("UPDATE characters SET created_at = 1 WHERE user_id = 'g1_0'");
  { exec("UPDATE gs_player SET data = json_set(data, '$.coins', 1000) WHERE ck = 'g1_2#1'");
    raw.exec("ALTER TABLE mail RENAME TO mail_x");
    const r = await hub.buy("g1_2", "ws_stone");
    raw.exec("ALTER TABLE mail_x RENAME TO mail");
    ok(r?.includes("ขัดข้อง") === true && pdata("g1_2").coins === 1000 && !(await hub.lobby("g1_2")).shop.find((x) => x.id === "ws_stone")!.bought, "ส่งจดหมายล้ม = ไม่หักเหรียญ ไม่นับโควตา (batch เดียว)", r);
    ok((await hub.buy("g1_2", "ws_stone")) === null && coinsOf("g1_2") === 970 && q1<{ n: number }>("SELECT COUNT(*) AS n FROM mail WHERE user_id = 'g1_2' AND title LIKE 'ร้าน%'").n === 1, "ลองใหม่ได้ ส่งครั้งเดียว"); }
  const bl0 = now;
  exec("UPDATE gs_player SET data = json_set(data, '$.coins', 1000) WHERE ck = 'g1_0#1'");
  ok((await hub.buy("g1_0", "ws_bless")) === null && (await hub.perks("g1_5")).blessUntil === bl0 + GS_BLESS.ms, "สาส์นอวยพร: ทั้งกิลด์ EXP +20% 1 ชม.");
  ok((await hub.buy("g1_0", "ws_bless"))?.includes("ครบ") === true, "สาส์นอวยพร 1 ครั้งต่อสัปดาห์");
  // สัปดาห์ใหม่: โควตารีเซ็ต · สาส์นต่อเวลา
  now = th(2026, 12, 14, 0, 10);
  exec("UPDATE gs_player SET data = json_set(data, '$.coins', 1000) WHERE ck = 'g1_1#1'");
  exec("UPDATE gs_bless SET until = ? WHERE guild_id = 'g1'", now + 30 * MIN);
  ok((await hub.buy("g1_1", "ws_bless")) === null && (await hub.perks("g1_0")).blessUntil === now + 30 * MIN + GS_BLESS.ms, "ซื้อตอนสาส์นยังมีผล = ต่อเวลาจากเดิม");
  ok((await hub.buy("g1_0", "ws_potion")) === null, "จันทร์ใหม่ โควตาซื้อรีเซ็ต");
  ok((await hub.buy("g1_1", "ws_title")) === null && (await hub.perks("g1_1")).kunsuek && (await hub.buy("g1_1", "ws_title"))?.includes("มีแล้ว") === true, "ฉายาขุนศึก ซื้อได้ครั้งเดียว", pdata("g1_1"));
  ok(refreshed.includes("g1_1"), "ซื้อฉายา = แจ้งห้องโหลดสิทธิ์ใหม่");

  // ---------- สัปดาห์ 2: แชมป์คนเดียว (บาย) · เจ้าเมืองไม่ลงชื่อ = เสียเมือง ----------
  const W2 = gsWeek(now), S2 = gsSchedule(W2);
  ok(W2 === W + 1 && (await hub.register("g2_0", roster("g2").main, roster("g2").subs)) === null, "สัปดาห์ 2 g2 ลงชื่อ (ล็อกสัปดาห์ก่อนไม่ติด)");
  now = S2.qual[0] - GS_PULL_MS + 1000; await hub.tick();
  ok((await hub.lobby("g2_0")).bracket?.champion === "g2" && await hub.passFor("g2_0") === null, "ลงกิลด์เดียว = แชมป์เลย ไม่มีแมตช์");
  now = S2.siege - GS_PULL_MS + 1000; refreshed.length = 0; await hub.tick();
  L = await hub.lobby("g3_0");
  ok(L.owner?.gid === "g2" && L.siege?.winner === "red" && L.siege.reason === "forfeit" && !(await hub.perks("g1_0")).owner && (await hub.perks("g2_0")).lord, "เจ้าเมืองไม่ลงชื่อป้องกัน = แพ้ฟาวล์ เสียเมือง", L.siege);
  ok(refreshed.includes("g1_3") && refreshed.includes("g2_3"), "แจ้งทั้งกิลด์ที่เสียเมืองและกิลด์ใหม่");
  ok(pdata("g2_0").conqueror !== true, "ชนะฟาวล์ไม่ได้เหรียญ/ฉายา");

  // ---------- สัปดาห์ 3: ไม่มีใครลง = ไม่มีศึก เจ้าเมืองครองต่อ ----------
  now = th(2026, 12, 21, 10); const S3 = gsSchedule(gsWeek(now));
  now = S3.siege - GS_PULL_MS + 1000; await hub.tick();
  L = await hub.lobby("g3_0");
  ok(L.owner?.gid === "g2" && L.siege !== null && L.siege.red === null && !L.siege.inst, "ไม่มีแชมป์ = ไม่มีศึก เจ้าเมืองเดิมครองต่อ", L.siege);

  // ---------- สัปดาห์ 4: เจ้าเมืองลงชื่อป้องกัน · คนไม่เข้าห้อง ----------
  now = th(2026, 12, 28, 10); const S4 = gsSchedule(gsWeek(now));
  ok((await hub.register("g2_0", roster("g2").main, [])) === null && String(last("g2_0", "gs_note")?.text).includes("ป้องกัน"), "เจ้าเมืองลงชื่อฝ่ายป้องกันด้วยฟอร์มเดียวกัน");
  ok((await hub.register("g3_0", roster("g3").main, [])) === null, "g3 ลงชื่อ");
  ok((await hub.lobby("g3_0")).entries.map((e) => e.gid).join() === "g3", "รายชื่อรอบคัดเลือกไม่รวมเจ้าเมือง");
  now = S4.qual[0] - GS_PULL_MS + 1000; await hub.tick();
  ok((await hub.lobby("g3_0")).bracket?.champion === "g3", "g3 แชมป์ (เจ้าเมืองไม่ถูกใส่ในสาย)");
  now = S4.siege - GS_PULL_MS + 1000; await hub.tick();
  const p4 = (await hub.passFor("g2_0"))!;
  ok(!!p4 && p4.side === "blue" && !p4.guards && p4.red.gid === "g3" && p4.blue.gid === "g2", "ศึก: g3 (แดง) บุก g2 เจ้าเมือง (น้ำเงิน)", p4);
  now = S4.siege + MIN; hub.aliveBeat(p4.inst, { red: 5, blue: 5 });
  now = S4.siege + 3 * MIN; await hub.tick();
  ok(!!(await hub.passFor("g2_0")), "ห้องเคยส่งสัญญาณ = ไม่ใช่ไม่มีคนมา");
  now = S4.siege + 25 * MIN; hub.aliveBeat(p4.inst, { red: 5, blue: 5 });
  now = S4.siege + 27 * MIN; await hub.tick();
  ok(!!(await hub.passFor("g2_0")), "เลยเวลาแมตช์ + 5 นาที แต่ห้องยังส่งสัญญาณ (ยังส่งผลไม่สำเร็จ) = รอ");
  const W4 = gsWeek(now); now = gsSchedule(W4 + 1).regFrom + 10 * MIN; await hub.tick();   // จันทร์ใหม่: เก็บแมตช์ค้างของสัปดาห์ก่อน
  ok(await hub.passFor("g2_0") === null && q1<{ winner: string; reason: string }>("SELECT winner, reason FROM gs_matches WHERE inst = ?", p4.inst)?.reason === "forfeit", "ห้องเงียบ ≥ 3 นาทีหลังเลยเวลา (ข้ามสัปดาห์) = ตัดสินฝ่ายป้องกันชนะ ไม่มีเหรียญ");
  ok(JSON.stringify(await hub.result({ inst: p4.inst, matchId: p4.matchId, mode: "siege", winner: "red", reason: "stone", stats: stats(p4) })) === JSON.stringify({ coins: {}, mvp: null, winner: "blue", reason: "forfeit" }) && (await hub.lobby("g3_0")).owner?.gid === "g2", "ผลจริงมาช้า = คืนผลที่ตัดสินไว้ (ไม่เปลี่ยนเจ้าเมือง)");
  // ---------- สัปดาห์ 5: ฮับรีสตาร์ตหลังเริ่มศึก ไม่มีสัญญาณ ----------
  const S5 = gsSchedule(W4 + 1);
  ok((await hub.register("g2_0", roster("g2").main, [])) === null && (await hub.register("g3_0", roster("g3").main, [])) === null, "สัปดาห์ 5 ลงชื่อ");
  now = S5.qual[0] - GS_PULL_MS + 1000; await hub.tick();
  now = S5.siege - GS_PULL_MS + 1000; await hub.tick();
  const p5 = (await hub.passFor("g3_0"))!;
  ok(!!p5 && p5.mode === "siege", "ศึกสัปดาห์ 5 สร้างแล้ว");
  now = S5.siege + 30_000; hub.dispose(); hub = mkHub();
  now = S5.siege + 2 * MIN; await hub.tick();
  ok(!!(await hub.passFor("g3_0")), "รีสตาร์ตหลังเริ่ม: ยังไม่ตัดสิน (รอสัญญาณชีพ 3 นาทีหลังบูต)");
  now = S5.siege + 30_000 + 3 * MIN + 1000; await hub.tick();
  ok(await hub.passFor("g3_0") === null && (await hub.lobby("g3_0")).siege?.winner === "blue", "ไม่มีสัญญาณเลย 3 นาทีหลังบูต = ไม่มีใครมา ฝ่ายป้องกันชนะ");
  // ---------- สัปดาห์ 6: เริ่มช้าเกินกำหนด ----------
  const S6 = gsSchedule(W4 + 2);
  now = S6.regFrom + 10 * MIN;
  for (const g of ["g1", "g3", "g5"]) ok((await hub.register(`${g}_0`, roster(g).main, [])) === null, `สัปดาห์ 6 ${g} ลงชื่อ`);
  now = S6.qual[0] + GS_QUAL_LATE_MS + MIN; await hub.tick();
  let b6 = (await hub.lobby("g1_0")).bracket!;
  ok(b6.matches.find((m) => m.round === 1 && m.a === "g3")?.winner === "g3" && b6.matches.find((m) => m.round === 1 && m.a === "g3")?.reason === "late" && await hub.passFor("g3_0") === null, "รอบคัดเลือกเลย 15 นาที = เลเวลเฉลี่ยสูงกว่าผ่าน ไม่เล่น", b6.matches);
  ok(String(last("g5_0", "gs_note")?.text).includes("ไม่ทันเวลา"), "แจ้งกิลด์ที่เกี่ยวข้อง");
  now = S6.qual[1] + GS_QUAL_LATE_MS + MIN; await hub.tick();
  b6 = (await hub.lobby("g1_0")).bracket!;
  ok(b6.champion === "g1", "รอบชิงเลยเวลา = g1 แชมป์ (เลเวลเฉลี่ยสูงกว่า)", b6.champion);
  now = S6.siege + GS_SIEGE_LATE_MS + MIN; await hub.tick();
  L = await hub.lobby("g1_0");
  ok(L.siege?.reason === "late" && !L.siege.inst && L.owner?.gid === "g2" && await hub.passFor("g1_0") === null, "ศึกเลย 30 นาที = งดศึก เจ้าเมืองเดิมครองต่อ", L.siege);
  ok(GS_MATCH_MS === 20 * MIN, "ตรวจค่าคงที่เวลาแมตช์");
  // ---------- สัปดาห์ 7: ดึงสำรองแทนตัวจริงที่ขาด · สนามสร้างใหม่ (rebuilt) · ฮับรีสตาร์ตก่อนดึง ----------
  const S7 = gsSchedule(W4 + 3);
  now = S7.regFrom + 10 * MIN;
  ok((await hub.register("g3_0", main5("g3"), ["g3_5"])) === null && (await hub.register("g5_0", main5("g5"), ["g5_5", "g5_6"])) === null && (await hub.register("g2_0", main5("g2"), [])) === null, "สัปดาห์ 7 ลงชื่อ");
  online.delete("g5_1"); online.delete("g5_2"); ko = "g5_3"; pulls.length = 0;
  now = S7.qual[0] - GS_PULL_MS + 1000; await hub.tick();
  const p7 = (await hub.passFor("g3_0"))!;
  ok(pulls.some((x) => x.startsWith("g5_5:")) && pulls.some((x) => x.startsWith("g5_6:")) && !pulls.some((x) => x.startsWith("g3_5:")) && String(last("g3_5", "gs_note")?.text).includes("ตัวสำรอง"), "ตัวจริงขาด 3 = ดึงสำรองที่ออนไลน์แทน (2) · ฝั่งที่ตัวจริงครบ สำรองได้แค่แจ้ง", pulls);
  online.set("g5_1", "nakhon-suwan"); online.set("g5_2", "nakhon-suwan"); ko = "";
  now = S7.qual[0] + 15 * MIN;
  await hub.aliveBeat(p7.inst, { red: 5, blue: 5 }, { roomAt: S7.qual[0] - 30_000, phase: "fight" });   // ห้องแรก
  await hub.aliveBeat(p7.inst, { red: 5, blue: 5 }, { roomAt: S7.qual[0] + 5 * MIN, phase: "fight" });   // ห้องใหม่: ไม่ทับค่าเดิม
  const r7 = await hub.result({ inst: p7.inst, matchId: p7.matchId, mode: "qual", winner: p7.side === "red" ? "blue" : "red", reason: "time", stats: stats(p7), roomAt: S7.qual[0] + 5 * MIN });
  b = (await hub.lobby("g3_0")).bracket!;
  ok(JSON.stringify(r7) === JSON.stringify({ coins: {}, mvp: null, winner: p7.side, reason: "rebuilt" }) && b.champion === "g3" && b.matches[0].reason === "rebuilt" && String(last("g5_0", "gs_note")?.text).includes("ขัดข้อง"), "สนามสร้างใหม่ (ไม่ใช่ศิลาแตก) = ไม่เชื่อผู้ชนะจากห้อง: เลเวลเฉลี่ยสูงกว่าผ่าน ไม่มีเหรียญ", [r7, b.matches[0]]);
  now = S7.siege - GS_PULL_MS + 1000; pulls.length = 0; await hub.tick();
  const p7s = (await hub.passFor("g3_0"))!;
  online.set("g3_0", `guildwar-1^${p7s.inst}`);
  hub.dispose(); hub = mkHub(); pulls.length = 0; const calls0 = sent.filter((x) => x.uid === "g3_0" && x.m.t === "gs_call").length;
  now += 5000; await hub.tick();
  ok(pulls.length === 9 && !pulls.some((x) => x.startsWith("g3_0:")) && sent.filter((x) => x.uid === "g3_0" && x.m.t === "gs_call").length === calls0, "ฮับรีสตาร์ต: ดึงตัวจริงที่ยังไม่อยู่ในสนามซ้ำ (คนที่อยู่ในสนามแล้วไม่ถูกแจ้ง)", pulls);
  now += 5000; pulls.length = 0; await hub.tick();
  ok(pulls.length === 0, "ดึงครั้งเดียวต่อโปรเซส");
  online.set("g3_0", "nakhon-suwan");
  await hub.aliveBeat(p7s.inst, { red: 5, blue: 5 }, { roomAt: S7.siege - 50_000, phase: "wait" });
  hub.dispose(); hub = mkHub(); pulls.length = 0; await hub.tick();
  ok(pulls.length === 0, "รีสตาร์ต: ห้องเคยมีแล้ว ยังไม่มีสัญญาณชีพ = รอก่อนดึงซ้ำ");
  await hub.aliveBeat(p7s.inst, { red: 5, blue: 5 }, { phase: "done" }); now += 20_000; await hub.tick();
  ok(pulls.length === 0, "สนามอยู่ช่วงจบ (รอส่งผล) = ไม่ดึงใครเข้า");
  now = S7.siege + 15 * MIN;
  const r7s = await hub.result({ inst: p7s.inst, matchId: p7s.matchId, mode: "siege", winner: "red", reason: "time", stats: stats(p7s), roomAt: S7.siege + 3 * MIN });
  ok(r7s?.winner === "blue" && r7s.reason === "rebuilt" && q1<{ reason: string }>("SELECT reason FROM gs_owner_log WHERE week = ?", W4 + 3).reason === "rebuilt", "ห้องที่ส่งผลสร้างหลังห้องแรก > 5 วิ = สนามสร้างใหม่ (ฮับตัดสิน) · บันทึกเจ้าเมืองเหตุ rebuilt", r7s);
  L = await hub.lobby("g3_0");
  ok(L.owner?.gid === "g2" && L.siege?.reason === "rebuilt" && pdata("g3_2").conqueror !== true, "ศึก: สนามสร้างใหม่ = เจ้าเมืองไม่เปลี่ยน ไม่มีเหรียญ/ฉายา", L.siege);

  hub.dispose();
  console.log(`\ntest_gs_hub: ผ่าน ${pass} ไม่ผ่าน ${fail}`);
  if (fail) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });

