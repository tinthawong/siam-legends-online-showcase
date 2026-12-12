// เทสต์ระบบอันดับ 5 แท็บ + หัวใจ + รางวัล (server/src/chat/rankBoards.ts + shared/rankConfig.ts) · node:sqlite ในหน่วยความจำ
// รันด้วย: node tools/run_ts.mjs tools/test_rank.ts
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { loadPower, loadPowers } from "../server/src/chat/profileDetail";
import { EQUIP } from "../shared/equipment";
import { RankEngine, HeartLedger, type RewardMail } from "../server/src/chat/rankBoards";
import { ProfileEngine, createProfileStore, type ProfileDb } from "../server/src/chat/profileRank";
import { RANKING_ENABLED, RANK_BOARDS, RANK_CACHE_MS, RANK_TOP_N, RANK_RATE } from "../shared/profileConfig";
import { HEART_MIN_LEVEL, HEART_PER_TARGET_WEEKLY, RANK_REWARDS, monthResetAt, rankDay, rankMonth, rankWeek, rewardOf, weekResetAt } from "../shared/rankConfig";
import type { RankGuildRow, RankRow, ChatServerMsg } from "../shared/protocol";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, i?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, i ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);

function makeDb() {
  const db = new DatabaseSync(":memory:");
  for (const f of readdirSync("migrations").filter((x) => x.endsWith(".sql")).sort()) db.exec(readFileSync(`migrations/${f}`, "utf8"));
  let queries = 0;
  const mk = (sql: string, params: unknown[] = []): ReturnType<ProfileDb["prepare"]> => ({
    bind: (...v: unknown[]) => mk(sql, v),
    all: async <T,>() => { queries++; return { results: db.prepare(sql).all(...(params as never[])) as T[] }; },
    first: async <T,>() => { queries++; return (db.prepare(sql).get(...(params as never[])) as T | undefined) ?? null; },
  });
  return { db, d1: { prepare: (s: string) => mk(s) } as ProfileDb, queries: () => queries };
}

// 1 สัปดาห์ = จันทร์ 05:00 ไทย → ใช้วันจันทร์ 12:00 ไทยเป็นจุดเริ่มเวลาเทสต์
let clock = Date.UTC(2026, 9, 12, 5, 0, 0);   // จันทร์ 12 ต.ค. 2026 12:00 ไทย
const friends = new Set<string>();
const mails: RewardMail[] = [];
let saved: Record<string, unknown> = {};
const CLS = ["muay", "twinblade", "gun", "mage"];

function world(n = 30) {
  const m = makeDb(); friends.clear(); mails.length = 0; saved = {};
  const ins = m.db.prepare("INSERT INTO characters (user_id, name, level, exp, map, x, y, created_at, updated_at, equip, \"class\", gender, hair, eyes) VALUES (?, ?, ?, ?, 'ban-pak-ao', 1, 1, 0, 0, '{}', ?, 'male', 'black', 'brown')");
  for (let i = 1; i <= n; i++) ins.run(`u${i}`, `P${i}`, 100 - i, i * 10, CLS[i % 4]);   // u1 เลเวลสูงสุด
  const tower: { userId: string; name: string; cls: string | null; level: number; best: number; ms: number; at: number }[] = [];
  const eng = new RankEngine({
    now: () => clock, db: m.d1, isFriend: (a, b) => friends.has(`${a}|${b}`), tower: () => tower,
    power: async (uid, level) => 1000 + level * 10 + (uid === "u5" ? 5000 : 0),
    save: (k, v) => { saved[k] = JSON.parse(JSON.stringify(v)); }, mail: async (rows) => { mails.push(...rows); },
  });
  return { ...m, eng, tower };
}
type RL = Extract<ChatServerMsg, { t: "rank_list" }>;
const list = async (w: ReturnType<typeof world>, uid: string, m: Record<string, unknown>): Promise<RL> => {
  const r = await w.eng.handle(uid, { t: "rank_get", ...m });
  if (!r.ok || r.msg.t !== "rank_list") throw new Error(`ไม่ได้ rank_list: ${JSON.stringify(r)}`);
  return r.msg;
};

(async () => {
group("ค่าตั้ง + เวลารีเซ็ต");
{
  ok(RANKING_ENABLED === true, "สวิตช์อันดับเปิด");
  ok(RANK_BOARDS.join() === "level,power,tower,heart,guild,rebirth", "5 แท็บตามดีไซน์ + จุติ (rebirth_ui v2)");
  ok(RANK_REWARDS.length === 5 && rewardOf(1)!.money === 5000 && rewardOf(3)!.money === 3000 && rewardOf(10)!.money === 1500 && rewardOf(50)!.money === 800 && rewardOf(100)!.money === 400 && rewardOf(101) === null, "ตารางรางวัลตามดีไซน์");
  // รอบเปลี่ยนวันจันทร์ 05:00 ไทย
  const mon5 = Date.UTC(2026, 9, 11, 22, 0, 0);   // จันทร์ 12 ต.ค. 05:00 ไทย
  ok(rankWeek(mon5) === rankWeek(mon5 + 6 * 86_400_000) && rankWeek(mon5 - 1) === rankWeek(mon5) - 1, "สัปดาห์เปลี่ยนจันทร์ 05:00");
  ok(weekResetAt(mon5 + 3600_000) === mon5 + 7 * 86_400_000, "เวลารีเซ็ตสัปดาห์ = จันทร์ถัดไป 05:00", weekResetAt(mon5 + 3600_000) - mon5);
  const nov = Date.UTC(2026, 9, 31, 22, 0, 0);   // 1 พ.ย. 05:00 ไทย
  ok(monthResetAt(Date.UTC(2026, 9, 20)) === nov && rankMonth(nov) === rankMonth(nov - 1) + 1, "เดือนเปลี่ยนวันที่ 1 เวลา 05:00");
  ok(rankDay(mon5) === rankDay(mon5 - 1) + 1, "วันเปลี่ยน 05:00");
}

group("แท็บเลเวล");
{
  const w = world(30);
  const r = await list(w, "u1", { board: "level" });
  ok(r.rows.length === 30 && r.rows.every((x, i) => x.rank === i + 1) && r.rows[0].name === "P1" && r.rows[0].value === 99, "เรียงเลเวลมาก→น้อย", r.rows.slice(0, 2));
  ok(r.me?.rank === 1 && r.me.next === null && r.me.pct === 100, "ผู้เล่นอันดับ 1: ไม่มีอันดับถัดไป", r.me);
  const r2 = await list(w, "u30", { board: "level" });
  ok(r2.me?.rank === 30 && r2.me.next?.rank === 29 && r2.me.next.diff >= 1 && r2.me.topPct === 100, "ผู้เล่นท้ายตาราง: อีกเท่าไรจะแซง", r2.me);
  ok(r.rows.every((x) => typeof x.g === "string" && !("id" in x) && !("userId" in x)), "ไม่ส่งรหัสบัญชี มีหน้าตา g/h/e");
  ok(r.rows[0].x !== undefined && r.rows[0].x >= 0 && r.rows[0].x < 100, "EXP% ในแท็บเลเวล");
  // ตัวเลือกไม่ถูกต้อง
  for (const bad of [{ board: "gold" }, { board: "level", cls: "ninja" }, { board: "level", cls: 5 }]) { const x = await w.eng.handle("u1", { t: "rank_get", ...bad } as never); ok(!x.ok && x.code === "BAD_REQUEST", `ปฏิเสธ ${JSON.stringify(bad)}`); }
}

group("ตัวกรอง อาชีพ / เพื่อน / กิลด์ / ค้นหา");
{
  const w = world(30);
  const c = await list(w, "u1", { board: "level", cls: "muay" });
  ok(c.rows.length > 0 && c.rows.every((x) => x.cls === "muay") && c.rows.every((x, i) => x.rank === i + 1), "กรองอาชีพ: อันดับนับใหม่ในอาชีพ");
  ok(c.me === null || c.rows.some((x) => x.mine), "ฉันไม่ใช่นักมวย → me ตามอาชีพ");
  const own = await list(w, "u4", { board: "level", cls: CLS[4 % 4] });
  ok(own.me !== null && own.rows.some((x) => x.mine && x.rank === own.me!.rank), "อาชีพตัวเอง: me ตรงกับแถวของฉัน", own.me);
  friends.add("u1|u3"); friends.add("u1|u7");
  const f = await list(w, "u1", { board: "level", fr: true });
  ok(f.rows.map((x) => x.name).sort().join() === "P1,P3,P7" && f.rows.find((x) => x.name === "P3")!.friend === true, "เฉพาะเพื่อน (+ตัวเอง)", f.rows.map((x) => x.name));
  ok(f.rows.find((x) => x.name === "P7")!.rank === 7, "อันดับไม่เปลี่ยนเมื่อกรองเพื่อน");
  w.db.exec("INSERT INTO guilds (id, name, leader, created_at) VALUES ('g1', 'กิลด์ทดสอบ', 'u1', 0)");
  for (const u of ["u1", "u2", "u9"]) w.db.exec(`INSERT INTO guild_members (user_id, guild_id, role, joined_at) VALUES ('${u}', 'g1', 'member', 0)`);
  w.eng.snapshot; await w.eng.snapshot(true);
  const g = await list(w, "u1", { board: "level", mg: true });
  ok(g.rows.map((x) => x.name).sort().join() === "P1,P2,P9" && g.rows[0].guild === "กิลด์ทดสอบ", "เฉพาะกิลด์ฉัน", g.rows.map((x) => x.name));
  const q = await list(w, "u1", { board: "level", q: "p2" });
  ok(q.rows.length > 0 && q.rows.every((x) => x.name.toLowerCase().includes("p2")), "ค้นหาชื่อ (ไม่สนตัวพิมพ์)");
  const nm = await list(w, "u1", { board: "level", q: "ไม่มีคนชื่อนี้" });
  ok(nm.rows.length === 0 && nm.me !== null, "ค้นไม่เจอ = ว่าง แต่ยังมีอันดับของฉัน");
  ok(!g.meRow || g.meRow.mine, "meRow = แถวของฉัน (ถ้ามี)");
}

group("แท็บพลังรบ / หอคอย");
{
  const w = world(20);
  const p = await list(w, "u1", { board: "power" });
  ok(p.rows[0].name === "P5" && p.rows[0].value === 1000 + 95 * 10 + 5000, "พลังรบ: P5 ได้โบนัส → อันดับ 1", p.rows[0]);
  ok(p.rows.every((x, i) => i === 0 || p.rows[i - 1].value >= x.value) && p.rows[0].pw === p.rows[0].value, "เรียงพลังรบ + แถวมี pw");
  const t0 = await list(w, "u1", { board: "tower" });
  ok(t0.rows.length === 0 && t0.me === null, "ยังไม่มีใครเคลียร์หอคอย: ว่าง ไม่มีอันดับของฉัน");
  w.tower.push({ userId: "u3", name: "P3", cls: "gun", level: 97, best: 40, ms: 900_000, at: 1000 }, { userId: "u8", name: "P8", cls: "muay", level: 92, best: 40, ms: 600_000, at: 2000 }, { userId: "u1", name: "P1", cls: "muay", level: 99, best: 12, ms: 100_000, at: 500 });
  await w.eng.snapshot(true);
  const t = await list(w, "u1", { board: "tower" });
  ok(t.rows.map((x) => x.name).join() === "P8,P3,P1", "หอคอยรายสัปดาห์: ชั้นเท่ากัน ใช้เวลาน้อยกว่าอยู่สูงกว่า", t.rows.map((x) => x.name));
  ok(t.me?.rank === 3 && t.me.value === 12 && t.me.next?.diff === 28, "อันดับหอคอยของฉัน", t.me);
  ok(t.rows[0].ms === 600_000 && t.rows[0].at === 2000, "แถวหอคอยมีเวลาที่ใช้ (ms)");
  ok(t.resetAt === weekResetAt(clock), "หอคอยบอกเวลารีเซ็ตรายสัปดาห์", t.resetAt);
}

group("หัวใจ: ส่ง / จำกัด / ช่วงเวลา");
{
  const w = world(10);
  const send = (uid: string, name: string) => w.eng.handle(uid, { t: "rank_heart", name });
  const a = await send("u1", "P2");
  ok(a.ok && a.msg.t === "rank_heart_ok" && a.msg.hearts === 1 && a.msg.name === "P2", "ส่งหัวใจสำเร็จ", a);
  const b = await send("u1", "p2");
  ok(!b.ok && b.code === "HEART_DONE" && HEART_PER_TARGET_WEEKLY === 1, "สัปดาห์เดียวกันส่งให้คนเดิมซ้ำไม่ได้ (ไม่สนตัวพิมพ์)");
  const c = await send("u3", "P2");
  ok(c.ok && c.msg.t === "rank_heart_ok" && c.msg.hearts === 2, "คนอื่นส่งให้คนเดิมได้");
  const s = await send("u2", "P2");
  ok(!s.ok && s.code === "HEART_SELF", "ส่งให้ตัวเองไม่ได้");
  const nf = await send("u1", "ไม่มีคนนี้");
  ok(!nf.ok && nf.code === "NOT_FOUND", "ไม่พบผู้เล่น");
  for (const bad of ["", "x".repeat(30), "a b!", 5]) { const x = await w.eng.handle("u1", { t: "rank_heart", name: bad } as never); ok(!x.ok && x.code === "BAD_REQUEST", `ชื่อไม่ถูกต้อง ${String(bad).slice(0, 6)}`); }
  const d1 = await send("u1", "P4");
  ok(d1.ok, "ส่งให้อีกคนในสัปดาห์เดียวกันได้ (จำกัดต่อคน)");
  ok("rankHearts" in saved, "บันทึกหัวใจลง storage");
  await w.eng.snapshot(true);
  const h = await list(w, "u1", { board: "heart", period: 0 });
  ok(h.rows[0].name === "P2" && h.rows[0].value === 2 && h.rows[1].value === 1 && h.rows.length === 2, "แท็บความนิยมสัปดาห์นี้", h.rows.map((x) => `${x.name}:${x.value}`));
  ok(h.resetAt === weekResetAt(clock) && (await list(w, "u1", { board: "heart", period: 1 })).resetAt === monthResetAt(clock) && (await list(w, "u1", { board: "heart", period: 2 })).resetAt === null, "เวลารีเซ็ต สัปดาห์/เดือน/ตลอดกาล");
  ok(h.rows[0].hr === 2, "แถวมียอดหัวใจรวม");
  // ข้ามวันในสัปดาห์เดียวกัน: ยังส่งคนเดิมไม่ได้ (เดิมวันละครั้ง = Guest หลายบัญชีปั๊มได้ทุกวัน)
  const wkEnd = weekResetAt(clock);
  if (clock + 86_400_000 < wkEnd) { clock += 86_400_000; const dd = await send("u1", "P2"); ok(!dd.ok && dd.code === "HEART_DONE", "ข้ามวันแต่สัปดาห์เดียวกัน = ส่งคนเดิมไม่ได้"); }
  // ข้ามสัปดาห์: ยอดสัปดาห์รีเซ็ต ยอดรวมอยู่ · ส่งคนเดิมได้ใหม่
  clock = wkEnd + 1000;
  const again = await send("u1", "P2");
  ok(again.ok && again.msg.t === "rank_heart_ok" && again.msg.hearts === 3, "สัปดาห์ใหม่ส่งให้คนเดิมได้ใหม่");
  await w.eng.snapshot(true);
  const wk0 = await list(w, "u1", { board: "heart", period: 0 });
  ok(wk0.rows.length === 1 && wk0.rows[0].value === 1, "สัปดาห์ใหม่: นับเฉพาะของสัปดาห์นี้", wk0.rows.map((x) => `${x.name}:${x.value}`));
  clock = weekResetAt(clock) + 1000;
  const wk = await list(w, "u1", { board: "heart", period: 0 });
  const mo = await list(w, "u1", { board: "heart", period: 2 });
  ok(wk.rows.length === 0 && mo.rows[0].value === 3, "ข้ามสัปดาห์: สัปดาห์นี้ว่าง ตลอดกาลยังอยู่", { wk: wk.rows.length, mo: mo.rows[0]?.value });
  // ผู้ส่งเลเวลต่ำ (เช่น Guest ตัวใหม่) ส่งไม่ได้ ไม่นับ
  w.db.exec(`INSERT INTO characters (user_id, name, level, exp, map, x, y, created_at, updated_at, equip, "class", gender, hair, eyes) VALUES ('guest1', 'GuestLow', ${HEART_MIN_LEVEL - 1}, 0, 'ban-pak-ao', 1, 1, 0, 0, '{}', 'muay', 'male', 'black', 'brown')`);
  const before = (await list(w, "u1", { board: "heart", period: 2 })).rows.find((x) => x.name === "P2")?.value;
  const low = await send("guest1", "P2");
  ok(!low.ok && low.code === "HEART_LOW_LEVEL", `ผู้ส่งเลเวลต่ำกว่า ${HEART_MIN_LEVEL} = ส่งไม่ได้`, low);
  const noChar = await send("ghost-no-char", "P2");
  ok(!noChar.ok && noChar.code === "HEART_LOW_LEVEL", "ไม่มีตัวละคร = ส่งไม่ได้");
  await w.eng.snapshot(true);
  ok((await list(w, "u1", { board: "heart", period: 2 })).rows.find((x) => x.name === "P2")?.value === before, "ยอดไม่เพิ่มจากผู้ส่งที่ไม่ผ่านเกณฑ์");
  w.db.exec(`UPDATE characters SET level = ${HEART_MIN_LEVEL} WHERE user_id = 'guest1'`);
  ok((await send("guest1", "P2")).ok, `เลเวล ${HEART_MIN_LEVEL} = ส่งได้`);
}

group("สมุดหัวใจ (HeartLedger) บันทึก/อ่านกลับ");
{
  const l = new HeartLedger(); const now = clock;
  l.send("a", "b", now); l.send("c", "b", now);
  const l2 = new HeartLedger(); l2.importState(JSON.parse(JSON.stringify(l.exportState(now))));
  ok(l2.count("b", 2, now) === 2 && l2.count("b", 0, now) === 2 && l2.send("a", "b", now) === "DONE", "นำเข้าสถานะแล้วยอด+ข้อจำกัดต่อสัปดาห์ยังอยู่");
  l2.importState({ recs: { x: "เสีย" }, sent: 5 }); l2.importState(null); l2.importState("เสีย");
  ok(l2.count("x", 2, now) === 0, "ข้อมูลเสีย = ข้าม ไม่พัง");
  const later = now + 8 * 86_400_000;
  l2.send("z", "b", later);
  ok(l2.weekOf("b", rankWeek(now)) === 2 && l2.count("b", 0, later) === 1, "ยอดสัปดาห์ที่จบยังอ่านได้หลังข้ามสัปดาห์ (ไว้คิดรางวัล)");
  const ex = l2.exportState(later);
  ok(!ex.sent["a"], "ล้างบันทึกการส่งของสัปดาห์เก่า");
  const l3 = new HeartLedger(); l3.importState({ recs: {}, sent: { a: { day: rankDay(now), to: ["b"] } } });
  ok(l3.send("a", "b", now) === "DONE", "ข้อมูลเดิมแบบรายวัน (day) แปลงเป็นสัปดาห์ของวันนั้น");
}

group("กิลด์");
{
  const w = world(5);
  w.db.exec("UPDATE characters SET level = 40 WHERE user_id IN ('u1','u2')");
  w.db.exec("INSERT INTO guilds (id, name, leader, created_at, emblem, level, exp) VALUES ('g1', 'กิลด์เล็ก', 'u1', 0, 2, 1, 500), ('g2', 'กิลด์ใหญ่', 'u2', 0, 7, 3, 100), ('g3', 'กิลด์กลาง', 'u3', 0, 0, 2, 900)");
  for (const [u, g] of [["u1", "g1"], ["u2", "g2"], ["u3", "g3"], ["u4", "g3"]]) w.db.exec(`INSERT INTO guild_members (user_id, guild_id, role, joined_at) VALUES ('${u}', '${g}', 'member', 0)`);
  const r = await list(w, "u3", { board: "guild" });
  const gl = r.guilds as RankGuildRow[];
  ok(gl.map((g) => g.name).join() === "กิลด์ใหญ่,กิลด์กลาง,กิลด์เล็ก" && gl[0].rank === 1, "เรียงตามแต้มสะสม (เลเวล+EXP)", gl.map((g) => `${g.name}:${g.points}`));
  ok(gl[0].leader === "P2" && gl[1].members === 2 && gl[0].emblem === 7, "หัวกิลด์ จำนวนสมาชิก ตรา");
  ok(r.rows.length === 0 && r.me?.rank === 2 && r.me.next?.rank === 1 && gl[1].mine === true, "กิลด์ของฉัน", r.me);
  const q = await list(w, "u3", { board: "guild", q: "เล็ก" });
  ok(q.guilds!.length === 1 && q.guilds![0].name === "กิลด์เล็ก", "ค้นชื่อกิลด์");
  const none = await list(w, "u5", { board: "guild" });
  ok(none.me === null && none.guilds!.length === 3, "ไม่มีกิลด์ = ไม่มีอันดับของฉัน");
}

group("ลูกศรขึ้น/ลง เทียบรอบก่อน");
{
  const w = world(6);
  await list(w, "u1", { board: "level" });   // เก็บภาพรอบแรก (ยังไม่มีรอบก่อน = ไม่มีลูกศร)
  const first = await list(w, "u1", { board: "level" });
  ok(first.rows.every((x) => x.delta === 0 && !x.isNew), "รอบแรก: ไม่มีลูกศร");
  clock += 25 * 3_600_000;
  w.db.exec("UPDATE characters SET level = 200 WHERE user_id = 'u6'");   // P6 พุ่งขึ้น (จัดภาพเป็นรอบใหม่)
  await w.eng.snapshot(true);
  const r = await list(w, "u1", { board: "level" });
  const p6 = r.rows.find((x) => x.name === "P6")!;
  ok(p6.rank === 1 && p6.delta === 5, "P6 ขึ้น 5 อันดับ (6→1)", { rank: p6.rank, delta: p6.delta });
  const p1 = r.rows.find((x) => x.name === "P1")!;
  ok(p1.delta === -1, "P1 ลง 1 อันดับ", p1.delta);
  ok("rankBase" in saved, "บันทึกภาพอันดับรอบก่อนลง storage");
  const eng2 = new RankEngine({ now: () => clock, db: w.d1, isFriend: () => false, tower: () => [], power: async () => 1, save: () => {}, mail: async () => {} });
  eng2.importBase(saved.rankBase);
  const r2 = await eng2.handle("u1", { t: "rank_get", board: "level" });
  ok(r2.ok && r2.msg.t === "rank_list" && r2.msg.rows.find((x) => x.name === "P1")!.delta === -1, "นำเข้าภาพรอบก่อน (หลังรีสตาร์ต) แล้วลูกศรยังอยู่");
}

group("ฉันนอกกลุ่มแรก (เลเวลต่ำกว่า 300 อันดับ)");
{
  const w = world(10);
  const ins = w.db.prepare("INSERT INTO characters (user_id, name, level, exp, map, x, y, created_at, updated_at, equip, \"class\", gender, hair, eyes) VALUES (?, ?, 1, 0, 'ban-pak-ao', 1, 1, 0, 0, '{}', 'muay', 'male', 'black', 'brown')");
  for (let i = 0; i < 305; i++) ins.run(`b${i}`, `Bot${i}`);
  ins.run("lowme", "คนท้ายตาราง");
  w.db.exec("UPDATE characters SET exp = 5 WHERE user_id LIKE 'b%'");
  const r = await list(w, "lowme", { board: "level" });
  ok(r.rows.length === RANK_TOP_N && r.me !== null && r.me.rank === 316 && r.meRow?.name === "คนท้ายตาราง" && r.meRow.mine === true, "แถวของฉัน (meRow) ปักท้ายตาราง", r.me);
}

group("ทางเข้า ProfileEngine + จำกัดอัตรา");
{
  const w = world(10);
  const prof = (rank: boolean, on = true) => new ProfileEngine({ now: () => clock, store: createProfileStore(w.d1), online: () => false, ...(rank ? { rank: w.eng } : {}) }, { profile: true, ranking: on });
  const off = await prof(true, false).handle("u1", { t: "rank_get", board: "level" });
  ok(!off.ok && off.code === "DISABLED", "ปิดสวิตช์ = DISABLED");
  const noEng = await prof(false).handle("u1", { t: "rank_get", board: "level" });
  ok(!noEng.ok && noEng.code === "DISABLED", "ไม่มีเอนจินอันดับ = DISABLED");
  const pe = prof(true);
  const g = await pe.handle("u1", { t: "rank_get", board: "level" });
  ok(g.ok && g.msg.t === "rank_list", "rank_get ผ่าน ProfileEngine");
  const hh = await pe.handle("u1", { t: "rank_heart", name: "P2" });
  ok(hh.ok && hh.msg.t === "rank_heart_ok", "rank_heart ผ่าน ProfileEngine");
  let limited = false;
  for (let i = 0; i < RANK_RATE.max + 3; i++) { const x = await pe.handle("u2", { t: "rank_get", board: "level" }); if (!x.ok && x.code === "RATE_LIMITED") limited = true; }
  ok(limited, "ขออันดับรัว ๆ ถูกจำกัดอัตรา");
  const prf = await pe.handle("u2", { t: "profile_get", name: "P1" });
  ok(prf.ok, "ที่นับแยกกัน: โดนจำกัดอันดับแล้วโปรไฟล์ยังขอได้");
}

group("แคชอันดับ");
{
  const w = world(6);
  await list(w, "u1", { board: "level" });
  const q1 = w.queries();
  await list(w, "u2", { board: "level" });
  ok(w.queries() - q1 <= 3, "ผู้ขอคนที่สองไม่สร้างภาพรวมซ้ำ", w.queries() - q1);
  w.db.exec("UPDATE characters SET level = 500 WHERE user_id = 'u6'");
  const c = await list(w, "u3", { board: "level" });
  ok(c.rows[0].name !== "P6", "ในแคช ยังไม่เห็นค่าใหม่");
  clock += RANK_CACHE_MS + 1;
  const d = await list(w, "u3", { board: "level" });
  ok(d.rows[0].name === "P6", "แคชหมดอายุ → ค่าใหม่");
}

group("รางวัลรายสัปดาห์ (จดหมาย)");
{
  const w = world(12);
  w.tower.push({ userId: "u2", name: "P2", cls: "muay", level: 98, best: 100, ms: 3_600_000, at: 1 }, { userId: "u5", name: "P5", cls: "gun", level: 95, best: 100, ms: 4_000_000, at: 2 }, { userId: "u6", name: "P6", cls: "gun", level: 94, best: 60, ms: 900_000, at: 3 });
  w.db.exec("INSERT INTO guilds (id, name, leader, created_at, emblem, level, exp) VALUES ('g1', 'กิลด์รางวัล', 'u4', 0, 1, 2, 0)");
  w.db.exec("INSERT INTO guild_members (user_id, guild_id, role, joined_at) VALUES ('u4', 'g1', 'leader', 0)");
  ok(w.eng.needsSettle(clock), "ยังไม่เคยจดสัปดาห์ = ต้องจัดการ");
  ok(await w.eng.settleIfDue() === 0 && mails.length === 0 && w.eng.ledger.state.settledWeek === rankWeek(clock), "ครั้งแรก: จดสัปดาห์ปัจจุบัน ไม่แจกย้อนหลัง");
  ok(!w.eng.needsSettle(clock) && await w.eng.settleIfDue() === 0, "สัปดาห์เดิม = ไม่ทำซ้ำ");
  await w.eng.handle("u3", { t: "rank_heart", name: "P7" });   // หัวใจสัปดาห์นี้ → รางวัลแท็บความนิยม
  await w.eng.handle("u4", { t: "rank_heart", name: "P7" });
  await w.eng.handle("u3", { t: "rank_heart", name: "P8" });
  clock = weekResetAt(clock) + 5000;   // ข้ามสัปดาห์
  ok(w.eng.needsSettle(clock), "ข้ามสัปดาห์ = ถึงเวลาแจก");
  const n = await w.eng.settleIfDue();
  ok(n === mails.length && n > 0, "แจกครั้งเดียว", n);
  const heart = mails.filter((m) => m.note.includes("ความนิยม"));
  ok(heart.length === 2 && heart[0].userId === "u7" && heart[0].money === 5000 && heart[0].item === "potion_red_big" && heart[0].qty === 10 && heart[1].userId === "u8" && heart[1].money === 3000, "ความนิยม: อันดับ 1 = 5,000 + ยา ×10 · อันดับ 2 = 3,000", heart);
  const lvl = mails.filter((m) => m.note.includes("เลเวล"));
  ok(lvl.length === 12 && lvl[0].userId === "u1" && lvl[0].money === 5000 && lvl[11].money === 800, "เลเวล: ทุกคนติดอันดับ รับตามขั้น", lvl.map((m) => m.money));
  const tw = mails.filter((m) => m.note.includes("หอคอย"));
  ok(tw.filter((m) => m.money > 0).map((m) => m.userId).join() === "u2,u5,u6", "หอคอย: รางวัลอันดับตามขั้น (ครบ 100 เร็วกว่าก่อน)", tw.map((m) => m.userId));
  const lion = tw.filter((m) => m.item === "wskin_tw_thunder_item");
  ok(lion.length === 1 && lion[0].userId === "u2" && lion[0].qty === 1 && lion[0].money === 0, "อันดับ 1 ที่ไต่ครบ 100 ชั้นเร็วสุด = สกินอัสนีบาตจ้าวหอคอย 1 ชิ้น (คนเดียว)", lion);
  const gm = mails.filter((m) => m.note.includes("กิลด์"));
  ok(gm.length === 1 && gm[0].userId === "u4" && gm[0].note.includes("หัวกิลด์"), "กิลด์: ส่งให้หัวกิลด์", gm);
  ok(mails.every((m) => (m.money > 0 || m.item === "wskin_tw_thunder_item") && m.note.startsWith("รางวัลอันดับ") && (m.item === null) === (m.qty === 0)), "ทุกจดหมายมีเงิน (ยกเว้นสกินสิงห์ทอง)+หมายเหตุ ของ/จำนวนสอดคล้อง");
  ok(await w.eng.settleIfDue() === 0 && mails.length === n, "เรียกซ้ำไม่แจกซ้ำ");
  ok(w.eng.ledger.state.settledWeek === rankWeek(clock) && (saved.rankHearts as { settledWeek?: number }).settledWeek === rankWeek(clock), "จดสัปดาห์ที่แจกแล้วลง storage");
  // ยอดหัวใจสัปดาห์ใหม่เริ่ม 0 แต่ยอดสัปดาห์ที่แล้วไม่ทำให้แจกซ้ำ
  const wk = await list(w, "u1", { board: "heart", period: 0 });
  ok(wk.rows.length === 0, "สัปดาห์ใหม่เริ่มว่าง");
  // แจกพัง = จดสัปดาห์ไว้แล้ว ไม่วนแจกซ้ำ
  const w2 = world(5); await w2.eng.settleIfDue();
  const bad = new RankEngine({ now: () => clock, db: w2.d1, isFriend: () => false, tower: () => [], power: async () => 1, save: () => {}, mail: async () => { throw new Error("D1 ล่ม"); } });
  bad.ledger.state.settledWeek = rankWeek(clock) - 1;
  let threw = false; try { await bad.settleIfDue(); } catch { threw = true; }
  ok(threw && !bad.needsSettle(clock), "จดสัปดาห์ก่อนแจก: ส่งจดหมายพัง = ไม่แจกซ้ำรอบหน้า (ดีกว่าแจกซ้ำ)");
}

group("พลังรบแบบก้อน (loadPowers) ตรงกับคำนวณทีละคน");
{
  const w = world(8);
  const weaponId = Object.keys(EQUIP).find((k) => EQUIP[k].slot === "weapon")!;
  w.db.exec(`UPDATE characters SET str = 40, dex = 30, gear_v = 1 WHERE user_id = 'u2'`);
  w.db.prepare("INSERT INTO item_instances (id, owner_id, item, enhance, slot, created_at) VALUES ('i1', 'u2', ?, 3, 'weapon', 0)").run(weaponId);
  w.db.prepare("INSERT INTO item_instances (id, owner_id, item, enhance, slot, created_at) VALUES ('i2', 'u2', ?, 0, NULL, 0)").run(weaponId);   // ของในกระเป๋า ไม่นับ
  const who = Array.from({ length: 8 }, (_, i) => ({ id: `u${i + 1}`, level: 100 - (i + 1) }));
  const q0 = w.queries();
  const batch = await loadPowers(w.d1 as never, who);
  const used = w.queries() - q0;
  let same = true;
  for (const x of who) { const one = await loadPower(w.d1 as never, x.id, x.level); if (one !== batch.get(x.id)) same = false; }
  ok(batch.size === 8 && same, "ค่าพลังรบเท่ากับคิดทีละคน", [...batch]);
  ok(used <= 4, "อ่านเป็นก้อน (≤ 4 คำสั่งสำหรับ 8 คน)", used);
}

console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
})();
