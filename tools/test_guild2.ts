// เทสต์กิลด์ส่วนขยาย (v2): server/src/chat/guild2.ts + shared/guild2.ts + migrations/0035_guild_v2.sql (ต่อจาก 0030)
// รันด้วย: node tools/run_ts.mjs tools/test_guild2.ts · node:sqlite ในหน่วยความจำ ไม่ใช้ wrangler/D1 ของเกม
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { GuildEngine, type GuildOut } from "../server/src/chat/guild";
import { Guild2Engine, type Out2 } from "../server/src/chat/guild2";
import { createGuildStore, type GuildDb } from "../server/src/chat/guildStore";
import type { PlayerInfo } from "../server/src/chat/engine";
import type { Guild2State, GuildFindRow } from "../shared/protocol";
import { GUILD_V2_ENABLED, GUILD_MAX_MEMBERS } from "../shared/guildConfig";
import {
  GUILD_APPLY_MAX, GUILD_CHECKIN_POINTS, GUILD_CREATE_COST, GUILD_DONATE_DAILY, GUILD_EMBLEMS, GUILD_LEAVE_COOLDOWN_MS, GUILD_LEVEL_MAX, GUILD_PROGRESS_FLUSH_MS, GUILD_QUESTS, GUILD_SKILLS, guildSkillCost,
  addGuildExp, buffsOfSkills, canManage, canReviewApps, donatePoints, guildDay, guildNeed, guildWeek, parseSkills, rankOf, serializeSkills,
} from "../shared/guild2";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);

const uid = (n: number) => `u${String(n).padStart(4, "0")}`;
const nm = (n: number) => `P${n}`;
let clock = Date.UTC(2026, 9, 15, 12, 0, 0);
const players = new Map<string, PlayerInfo>();

function world(withV2Tables = true, enabled = true) {
  const db = new DatabaseSync(":memory:");
  for (const f of readdirSync("migrations").filter((x) => x.endsWith(".sql") && (withV2Tables || !x.startsWith("0035")))) db.exec(readFileSync(`migrations/${f}`, "utf8"));
  if (withV2Tables) db.exec(readFileSync("migrations_pending/0036_guild_tag.sql", "utf8"));   // คำย่อกิลด์ (ยังไม่รันจริง)
  const mk = (sql: string, params: unknown[] = []): ReturnType<GuildDb["prepare"]> => ({
    bind: (...v: unknown[]) => mk(sql, v),
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...(params as never[])).changes) } }),
    all: async <T,>() => ({ results: db.prepare(sql).all(...(params as never[])) as T[] }),
    first: async <T,>() => ((db.prepare(sql).get(...(params as never[])) as T | undefined) ?? null),
  });
  const d1: GuildDb = { prepare: (sql) => mk(sql) };
  const q = <T,>(sql: string, ...p: unknown[]) => db.prepare(sql).all(...(p as never[])) as T[];
  players.clear(); clock += 3_600_000;
  for (let i = 1; i <= 60; i++) db.prepare("INSERT INTO characters (user_id, name, level, map, x, y, created_at, updated_at) VALUES (?, ?, 100, 'ban-pak-ao', 1, 1, 0, 0)").run(uid(i), nm(i));
  let seq = 0;
  const store = createGuildStore(d1);
  const v1: GuildEngine = new GuildEngine({ now: () => clock, store, player: (u) => players.get(u), newId: () => `g${++seq}`, onKicked: (g, t, by) => g2.logKick(g, t, by) }, { enabled });   // เหมือน ChatHub
  const g2 = new Guild2Engine({ now: () => clock, db: d1, v1: store, engine: v1, player: (u) => players.get(u) }, { enabled });
  const inbox = new Map<string, Out2["msg"][]>();
  const deliver = (outs: { to: string; msg: Out2["msg"] }[]) => { for (const x of outs) { const a = inbox.get(x.to) ?? []; a.push(x.msg); inbox.set(x.to, a); } };
  const connect = async (i: number, level = 100) => { players.set(uid(i), { userId: uid(i), name: nm(i), level, map: "ban-pak-ao" }); deliver(await v1.onConnect(uid(i))); };
  const run1 = async (i: number, msg: Record<string, unknown>) => { const r = await v1.handle(uid(i), msg); if (r.ok) deliver(r.out as GuildOut[]); return r; };
  const run = async (i: number, msg: Record<string, unknown>) => { const r = await g2.handle(uid(i), msg); if (r.ok) deliver(r.out); return r; };
  const code = (r: { ok: boolean; code?: string }) => (r.ok ? "OK" : r.code);
  const last2 = (i: number): Guild2State | null | undefined => { const a = (inbox.get(uid(i)) ?? []).filter((x) => x.t === "guild2_state") as { state: Guild2State | null }[]; return a.length ? a[a.length - 1].state : undefined; };
  const lastFind = (i: number): GuildFindRow[] => { const a = (inbox.get(uid(i)) ?? []).filter((x) => x.t === "guild2_find") as { list: GuildFindRow[] }[]; return a[a.length - 1]?.list ?? []; };
  /** i สร้างกิลด์ (จ่ายแล้ว) ที่เหลือเข้าร่วมแบบเปิดรับ */
  const form = async (leader: number, name: string, joiners: number[], approval = false) => {
    await connect(leader);
    const r = await g2.createPaid(uid(leader), name, 1, approval); if (r.ok) deliver(r.out);
    const gid = q<{ id: string }>("SELECT id FROM guilds WHERE name = ?", name)[0]?.id ?? "";
    for (const j of joiners) { await connect(j); if (approval) { await run(j, { t: "guild2_join", id: gid }); await run(leader, { t: "guild2_app", id: uid(j), accept: true }); } else await run(j, { t: "guild2_join", id: gid }); }
    return { gid, r };
  };
  return { db, q, v1, g2, inbox, connect, run, run1, code, last2, lastFind, form, deliver };
}

(async () => {
group("ค่าตั้ง + กติกาล้วน");
{
  ok(GUILD_V2_ENABLED === true, "GUILD_V2_ENABLED เปิดแล้ว");
  ok(GUILD_CREATE_COST === 100_000 && GUILD_EMBLEMS.length === 16 && GUILD_QUESTS.length === 4 && GUILD_SKILLS.length === 4, "ค่าสร้าง 1 แสน · ตรา 16 (เดิม 8 + ภาพวาด 8) · ภารกิจ 4 · สกิล 4");
  ok(guildNeed(5) === 5000, "EXP กิลด์ = เลเวล × 1000");
  const a = addGuildExp(1, 900, 1200);
  ok(a.level === 2 && a.exp === 1100 && a.ups === 1, "เลเวลอัปจาก EXP ล้น (900+1200 = 2100 → Lv.2 เหลือ 1100)", a);
  const b = addGuildExp(GUILD_LEVEL_MAX, 0, 999_999);
  ok(b.level === GUILD_LEVEL_MAX && b.exp === guildNeed(GUILD_LEVEL_MAX) - 1, "เลเวลสูงสุดไม่ล้น");
  ok(donatePoints(5000) === 50 && donatePoints(20000) === 200 && donatePoints(99) === 0, "1 แต้มต่อ 100 เบี้ย");
  ok(JSON.stringify(parseSkills("1,2,12,-3")) === "[1,2,10,0]" && serializeSkills([1, 2, 12, -3]) === "1,2,10,0" && JSON.stringify(parseSkills("x"))  === "[0,0,0,0]", "สกิลอ่าน/เขียนปลอดภัย");
  ok(JSON.stringify(buffsOfSkills([3, 2, 4, 1])) === '{"exp":4,"drop":3,"atk":4,"hp":2}', "ค่าบัฟตามระดับ", buffsOfSkills([3, 2, 4, 1]));
  ok(rankOf("member", true) === "elder" && rankOf("officer", true) === "officer" && canManage("officer") && !canManage("elder") && canReviewApps("elder") && !canReviewApps("member"), "ตำแหน่ง/สิทธิ์");
  const d = Date.UTC(2026, 9, 15, 22, 0, 0);   // 05:00 ไทยของ 16 ต.ค. → วันใหม่
  ok(guildDay(d) === guildDay(Date.UTC(2026, 9, 16, 21, 59, 59)) && guildDay(d - 1) < guildDay(d), "วันกิลด์เปลี่ยน 05:00 เวลาไทย");
  ok(guildWeek(Date.UTC(2026, 9, 12, 0, 0, 0)) === guildWeek(Date.UTC(2026, 9, 18, 0, 0, 0)) && guildWeek(Date.UTC(2026, 9, 18, 0, 0, 0)) < guildWeek(Date.UTC(2026, 9, 19, 0, 0, 0)), "สัปดาห์เริ่มวันจันทร์");
}

group("สวิตช์ปิด / ยังไม่รัน migration");
{
  const w = world(true, false);
  await w.connect(1);
  ok(w.code(await w.run(1, { t: "guild2_get" })) === "DISABLED", "สวิตช์ปิด = DISABLED");
  ok((await w.g2.donate(uid(1), 1000)).ok === false && (await w.g2.canCreate(uid(1), "Test")) === "DISABLED", "บริจาค/สร้างตอนปิด = ปฏิเสธ");
  const w2 = world(false, true);
  await w2.connect(1);
  ok(w2.code(await w2.run(1, { t: "guild2_get" })) === "NOT_READY", "ยังไม่รัน 0035 = NOT_READY (ไม่พัง)");
}

group("สร้างกิลด์ (จ่ายแล้ว) + ค้นหา");
{
  const w = world();
  await w.connect(1);
  ok((await w.g2.canCreate(uid(1), "ก")) === "BAD_REQUEST" && (await w.g2.canCreate(uid(1), "ชื่อยาวเกินสิบสองตัวอักษร")) === "BAD_REQUEST", "ชื่อสั้น/ยาวเกิน 12");
  ok((await w.g2.canCreate(uid(1), "Siam")) === null, "สร้างได้");
  const bad = await w.g2.createPaid(uid(1), "Siam", 99, false);
  ok(!bad.ok && bad.code === "BAD_REQUEST" && w.q("SELECT 1 FROM guilds").length === 0, "ตราผิด → ไม่สร้าง");
  const r = await w.g2.createPaid(uid(1), "Siam", 3, true);
  ok(r.ok, "สร้างสำเร็จ", r);
  if (r.ok) w.deliver(r.out);
  const row = w.q<{ emblem: number; approval: number; level: number }>("SELECT emblem, approval, level FROM guilds")[0];
  ok(row.emblem === 3 && row.approval === 1 && row.level === 1, "บันทึกตรา/ต้องอนุมัติ", row);
  const st = w.last2(1)!;
  ok(st.level === 1 && st.need === 1000 && st.me.rank === "leader" && st.log[0]?.text === "ก่อตั้งกิลด์" && st.rank === 1, "สถานะกิลด์ส่งให้หัวกิลด์", st);
  ok((await w.g2.canCreate(uid(1), "Other")) === "ALREADY_IN_GUILD", "มีกิลด์แล้วสร้างซ้ำไม่ได้");
  await w.connect(2);
  ok((await w.g2.canCreate(uid(2), "siam")) === "NAME_TAKEN", "ชื่อซ้ำไม่สนตัวพิมพ์");
  await w.form(3, "Naga", []); await w.form(4, "Chill", []);
  w.db.prepare("UPDATE guilds SET level = 5 WHERE name = 'Naga'").run();
  await w.run(2, { t: "guild2_search" });
  const all = w.lastFind(2);
  ok(all.length === 3 && all[0].name === "Naga" && all[0].level === 5 && all[0].members === 1 && all[0].max === GUILD_MAX_MEMBERS, "ค้นหา: เรียงเลเวลสูงก่อน", all.map((x) => x.name));
  await w.run(2, { t: "guild2_search", open: true });
  ok(w.lastFind(2).every((x) => !x.approval) && w.lastFind(2).length === 2, "กรองเฉพาะเปิดรับ");
  await w.run(2, { t: "guild2_search", q: "ag" });
  ok(w.lastFind(2).length === 1 && w.lastFind(2)[0].name === "Naga", "ค้นหาชื่อ");
  await w.run(2, { t: "guild2_search", q: "%" });
  ok(w.lastFind(2).length === 0, "อักขระพิเศษ LIKE ไม่หลุดเป็น wildcard");
}

group("เข้าร่วม (เปิดรับ) / ใบสมัคร (ต้องอนุมัติ) / คูลดาวน์");
{
  const w = world();
  const { gid } = await w.form(1, "Open", [2, 3]);
  ok(w.q("SELECT 1 FROM guild_members WHERE guild_id = ?", gid).length === 3 && w.last2(2)?.me.rank === "member", "เปิดรับ: เข้าได้เลย + ได้สถานะ");
  ok(w.q<{ text: string }>("SELECT text FROM guild_log").some((l) => l.text === "เข้าร่วมกิลด์"), "บันทึกความเคลื่อนไหว");
  await w.connect(4);
  ok(w.code(await w.run(2, { t: "guild2_join", id: gid })) === "ALREADY_IN_GUILD", "มีกิลด์แล้วเข้าซ้ำไม่ได้");
  ok(w.code(await w.run(4, { t: "guild2_join", id: "nope" })) === "NOT_FOUND", "ไม่พบกิลด์");
  // ต้องอนุมัติ
  const ap = await w.form(10, "Strict", [], true);
  await w.connect(11); await w.connect(12); await w.connect(13);
  ok(w.code(await w.run(11, { t: "guild2_join", id: ap.gid })) === "OK" && w.q("SELECT 1 FROM guild_members WHERE user_id = ?", uid(11)).length === 0, "ต้องอนุมัติ: ส่งใบสมัคร ยังไม่เข้า");
  ok(w.code(await w.run(11, { t: "guild2_join", id: ap.gid })) === "APPLIED", "สมัครซ้ำไม่ได้");
  ok(w.last2(10)?.apps.length === 1 && w.last2(10)?.apps[0].name === "P11", "หัวกิลด์เห็นใบสมัคร");
  ok(w.code(await w.run(12, { t: "guild2_app", id: uid(11), accept: true })) === "NOT_IN_GUILD", "คนนอกกิลด์อนุมัติไม่ได้");
  ok(w.code(await w.run(10, { t: "guild2_app", id: uid(11), accept: true })) === "OK" && w.q("SELECT 1 FROM guild_members WHERE user_id = ?", uid(11)).length === 1, "อนุมัติ → เข้ากิลด์");
  ok(w.q("SELECT 1 FROM guild_apps").length === 0, "ใบสมัครหายหลังอนุมัติ");
  ok(w.code(await w.run(10, { t: "guild2_app", id: uid(11), accept: true })) === "NOT_FOUND", "อนุมัติซ้ำ = ไม่พบใบสมัคร");
  await w.run(12, { t: "guild2_join", id: ap.gid });
  await w.run(10, { t: "guild2_app", id: uid(12), accept: false });
  ok(w.q("SELECT 1 FROM guild_members WHERE user_id = ?", uid(12)).length === 0 && w.q("SELECT 1 FROM guild_apps").length === 0, "ปฏิเสธ: ไม่เข้า ใบสมัครหาย");
  // ผู้อาวุโสอนุมัติได้ สมาชิกธรรมดาอนุมัติไม่ได้
  await w.run(12, { t: "guild2_join", id: ap.gid });
  ok(w.code(await w.run(11, { t: "guild2_app", id: uid(12), accept: true })) === "NOT_ALLOWED", "สมาชิกธรรมดาอนุมัติไม่ได้");
  ok(w.code(await w.run(10, { t: "guild2_elder", id: uid(11), on: true })) === "OK" && w.last2(11)?.me.rank === "elder", "ตั้งผู้อาวุโส");
  ok(w.code(await w.run(11, { t: "guild2_app", id: uid(12), accept: true })) === "OK", "ผู้อาวุโสอนุมัติได้");
  ok(w.code(await w.run(11, { t: "guild2_elder", id: uid(12), on: true })) === "NOT_ALLOWED", "ผู้อาวุโสตั้งผู้อาวุโสไม่ได้");
  ok(w.code(await w.run(10, { t: "guild2_elder", id: uid(10), on: true })) === "SELF", "ตั้งตัวเองไม่ได้");
  // ใบสมัครค้างเกินเพดาน
  const many: string[] = [];
  for (let i = 0; i < GUILD_APPLY_MAX + 1; i++) many.push((await w.form(20 + i, `G${i}`, [], true)).gid);
  await w.connect(40);
  const res: string[] = []; for (const g of many) res.push(w.code(await w.run(40, { t: "guild2_join", id: g })) ?? "");
  ok(res.slice(0, GUILD_APPLY_MAX).every((x) => x === "OK") && res[GUILD_APPLY_MAX] === "RATE_LIMITED", "ใบสมัครค้างได้ไม่เกิน 5", res);
  // ออกเอง → คูลดาวน์
  ok(w.code(await w.run(2, { t: "guild_leave" })) === "OK", "ออกจากกิลด์ (ผ่าน v2)");
  ok(w.last2(2) === null, "ออกแล้ว guild2_state = null");
  ok(w.code(await w.run(2, { t: "guild2_join", id: gid })) === "COOLDOWN", "ออกเอง → เข้าใหม่ไม่ได้ภายใน 24 ชม.");
  {   // 2026-10-27 "ตัวใหม่ไม่เคยออกก็เข้าไม่ได้": สลับเป็นอีกตัวในบัญชีเดียวกัน (created_at ต่างกัน) = ไม่ติดเวลารอของตัวหลัก
    w.db.prepare("UPDATE characters SET created_at = 999 WHERE user_id = ?").run(uid(2));
    ok(w.code(await w.run(2, { t: "guild2_join", id: gid })) === "OK", "ตัวใหม่ในบัญชีเดียวกัน: เข้ากิลด์ได้ทันที");
    ok(w.code(await w.run(2, { t: "guild_leave" })) === "OK", "ตัวใหม่ออก");
    w.db.prepare("UPDATE characters SET created_at = 0 WHERE user_id = ?").run(uid(2));
    ok(w.code(await w.run(2, { t: "guild2_join", id: gid })) === "COOLDOWN", "สลับกลับตัวหลัก: ยังติดเวลารอของตัวเอง");
  }
  clock += GUILD_LEAVE_COOLDOWN_MS + 1000;
  ok(w.code(await w.run(2, { t: "guild2_join", id: gid })) === "OK", "ครบ 24 ชม. เข้าได้");
  // หัวกิลด์ออก: โอนหัวกิลด์ให้คนอาวุโสสุด (รอง › ผู้อาวุโส › เข้าก่อน) แล้วออก
  ok(w.code(await w.run(1, { t: "guild_leave" })) === "OK", "หัวกิลด์ออกได้ (โอนหัวกิลด์ให้อัตโนมัติ)");
ok(w.last2(1) === null && w.q<{ n: number }>(`SELECT COUNT(*) AS n FROM guild_members WHERE role = 'leader' AND guild_id = '${gid}'`)[0].n === 1 && w.q<{ n: number }>(`SELECT COUNT(*) AS n FROM guild_members WHERE user_id = '${uid(1)}'`)[0].n === 0, "ออกแล้วกิลด์ยังมีหัวกิลด์ 1 คน และคนเดิมไม่อยู่");
}

group("หัวกิลด์ออกตอนอยู่คนเดียว = ยุบกิลด์");
{
  const w = world();
  await w.form(1, "Solo", []);
  ok(w.code(await w.run(1, { t: "guild_leave" })) === "OK" && w.q<{ n: number }>("SELECT COUNT(*) AS n FROM guilds")[0].n === 0, "ยุบกิลด์");
}

group("คำย่อกิลด์");
{
  const w = world();
  await w.form(1, "สยามมังกร", [2, 3]);
  ok(w.last2(1)?.tag === "สยา", "ค่าเริ่มต้น = 3 ตัวแรกของชื่อ");
  ok(w.code(await w.run(1, { t: "guild2_tag", tag: "SIAM5" })) === "OK" && w.last2(2)?.tag === "SIAM5", "หัวกิลด์ตั้งคำย่อ 5 ตัว สมาชิกเห็น");
  ok(w.code(await w.run(1, { t: "guild2_tag", tag: "ยาวเกินไปแล้ว" })) === "BAD_TAG", "เกิน 5 ตัว = BAD_TAG");
  ok(w.code(await w.run(1, { t: "guild2_tag", tag: "a b" })) === "BAD_TAG" && w.code(await w.run(1, { t: "guild2_tag", tag: "" })) === "BAD_TAG" && w.code(await w.run(1, { t: "guild2_tag", tag: "<b>" })) === "BAD_TAG", "ช่องว่าง/ว่าง/สัญลักษณ์ = BAD_TAG");
  ok(w.code(await w.run(2, { t: "guild2_tag", tag: "XX" })) === "NOT_ALLOWED", "สมาชิกธรรมดาตั้งไม่ได้");
  ok(w.code(await w.run(1, { t: "guild2_tag", tag: "สยาม๑" })) === "OK", "ภาษาไทยมีสระ/วรรณยุกต์นับเป็นตัวเดียว");
}

group("เช็กชื่อ + บริจาค + เลเวลกิลด์");
{
  const w = world();
  const { gid } = await w.form(1, "Daily", [2]);
  ok(w.code(await w.run(2, { t: "guild2_checkin" })) === "OK" && w.q<{ points: number }>("SELECT points FROM guilds")[0].points === GUILD_CHECKIN_POINTS, "เช็กชื่อ +10 แต้มกิลด์");
  ok(w.code(await w.run(2, { t: "guild2_checkin" })) === "ALREADY_CHECKED" && w.q<{ points: number }>("SELECT points FROM guilds")[0].points === 10, "วันเดียวเช็กซ้ำไม่ได้");
  ok(w.last2(2)?.me.checked === true && w.last2(1)?.checkedCount === 1, "เห็นสถานะเช็กแล้ว/จำนวนคนเช็ก");
  clock += 24 * 3_600_000;
  ok(w.code(await w.run(2, { t: "guild2_checkin" })) === "OK", "วันใหม่ (05:00) เช็กได้อีก");
  // บริจาค
  const bad = await w.g2.donate(uid(2), 777);
  ok(!bad.ok && bad.code === "BAD_REQUEST", "ยอดนอกรายการถูกปฏิเสธ");
  const before = w.q<{ points: number; exp: number; beads: number }>("SELECT points, exp, beads FROM guilds")[0];
  const d1 = await w.g2.donate(uid(2), 5000);
  ok(d1.ok && d1.points === 50, "บริจาค 5,000 = 50 แต้ม", d1);
  if (d1.ok) w.deliver(d1.out);
  const after = w.q<{ points: number; exp: number; beads: number }>("SELECT points, exp, beads FROM guilds")[0];
  ok(after.points === before.points + 50 && after.exp === before.exp + 50 && after.beads === before.beads + 5000, "แต้ม/EXP/เบี้ยสะสมเพิ่ม", after);
  ok(w.last2(2)?.me.donationsLeft === GUILD_DONATE_DAILY - 1, "เหลือสิทธิ์บริจาควันนี้ 4");
  for (let i = 0; i < GUILD_DONATE_DAILY - 1; i++) await w.g2.donate(uid(2), 1000);
  const lim = await w.g2.donate(uid(2), 1000);
  ok(!lim.ok && lim.code === "DONATE_LIMIT", "วันละ 5 ครั้ง (ครั้งที่ 6 ถูกปฏิเสธ → ผู้เรียกคืนเบี้ย)");
  ok(w.q<{ n: number }>("SELECT COUNT(*) AS n FROM guild_log WHERE text LIKE 'บริจาค%'")[0].n === GUILD_DONATE_DAILY, "บันทึกความเคลื่อนไหวการบริจาค");
  clock += 24 * 3_600_000;
  ok((await w.g2.donate(uid(2), 1000)).ok, "วันใหม่บริจาคได้อีก");
  // เลเวลอัป: EXP ถึง 1000
  w.db.prepare("UPDATE guilds SET exp = 990 WHERE id = ?").run(gid);
  const up = await w.g2.donate(uid(2), 5000);
  ok(up.ok && w.q<{ level: number; exp: number }>("SELECT level, exp FROM guilds")[0].level === 2, "EXP ถึงเกณฑ์ → กิลด์ Lv.2", w.q("SELECT level, exp FROM guilds"));
  ok(w.q<{ text: string }>("SELECT text FROM guild_log").some((l) => l.text === "เลื่อนเป็น Lv.2"), "บันทึกเลื่อนเลเวล");
  const out = await w.g2.donate(uid(40), 1000);
  ok(!out.ok && out.code === "NOT_IN_GUILD", "คนนอกกิลด์บริจาคไม่ได้");
  ok(w.q<{ w: number }>("SELECT week_pts AS w FROM guild_members WHERE user_id = ?", uid(2))[0].w > 0, "แต้มสัปดาห์ของสมาชิกเพิ่ม");
}

group("สกิลกิลด์ + บัฟ");
{
  const w = world();
  const { gid } = await w.form(1, "Skill", [2]);
  w.db.prepare("UPDATE guilds SET points = 45000 WHERE id = ?").run(gid);   // 10,000 + 20,000 แล้วเหลือ 15,000 < 30,000
  ok(w.code(await w.run(2, { t: "guild2_upgrade", skill: 0 })) === "NOT_ALLOWED", "สมาชิกธรรมดาอัปเกรดไม่ได้");
  ok(w.code(await w.run(1, { t: "guild2_upgrade", skill: 9 })) === "BAD_REQUEST" && w.code(await w.run(1, { t: "guild2_upgrade", skill: 1.5 })) === "BAD_REQUEST", "ดัชนีสกิลผิด");
  ok(w.code(await w.run(1, { t: "guild2_upgrade", skill: 0 })) === "OK" && w.code(await w.run(1, { t: "guild2_upgrade", skill: 0 })) === "OK", "อัปเกรดได้ 2 ครั้ง (10,000 + 20,000 แต้ม)");
  ok(w.code(await w.run(1, { t: "guild2_upgrade", skill: 0 })) === "NO_POINTS" && w.q<{ points: number }>("SELECT points FROM guilds")[0].points === 45000 - guildSkillCost(0) - guildSkillCost(1) && guildSkillCost(4) === 50_000 && guildSkillCost(9) === 100_000, "แต้มไม่พอ ไม่หัก (ระดับ 3 ใช้ 30,000) · ระดับ 5 ใช้ 50,000 · ระดับ 10 ใช้ 100,000", w.q("SELECT points FROM guilds"));
  ok(w.q<{ skills: string }>("SELECT skills FROM guilds")[0].skills === "2,0,0,0", "บันทึกระดับสกิล");
  ok((await w.g2.buffsOf(uid(2))).exp === 3 && (await w.g2.buffsOf(uid(2))).drop === 0, "สมาชิกได้บัฟ EXP +3% (Lv.2)");
  w.db.prepare("UPDATE guilds SET points = 60000, skills = '5,0,0,0' WHERE id = ?").run(gid);
  ok(w.code(await w.run(1, { t: "guild2_upgrade", skill: 0 })) === "OK", "Lv.5 อัปต่อเป็น Lv.6 ได้ (ขยายถึง Lv.10 · 2026-11-24)");
  w.db.prepare("UPDATE guilds SET points = 500000, skills = '10,0,0,0' WHERE id = ?").run(gid);
  ok(w.code(await w.run(1, { t: "guild2_upgrade", skill: 0 })) === "MAX_LEVEL", "สูงสุด Lv.10 แล้ว");
  ok((await w.g2.buffsOf(uid(40))).exp === 0, "คนนอกกิลด์ไม่มีบัฟ");
  await w.run(1, { t: "guild2_upgrade", skill: 3 });
  clock += 61_000;
  ok((await w.g2.buffsOf(uid(1))).exp === 11 && (await w.g2.buffsOf(uid(1))).hp === 2, "แคชบัฟหมดอายุ 60 วิ แล้วอ่านใหม่");
}

group("ภารกิจกิลด์");
{
  const w = world();
  const { gid } = await w.form(1, "Quest", [2, 3, 4]);
  ok(w.code(await w.run(2, { t: "guild2_claim", q: "kill" })) === "NOT_DONE", "ยังไม่ครบ รับไม่ได้");
  ok(w.code(await w.run(2, { t: "guild2_claim", q: "xxx" })) === "BAD_REQUEST", "ภารกิจไม่มี");
  // ฆ่ามอน: รวมในหน่วยความจำ แล้วเขียน D1 ตอนอ่าน
  w.g2.addProgress(uid(2), { kills: 3000 }); w.g2.addProgress(uid(3), { kills: 2000 });
  await w.run(2, { t: "guild2_get" });
  const k = w.last2(2)!.quests.find((x) => x.id === "kill")!;
  ok(k.cur === 5000 && k.cur >= k.max, "ฆ่ามอนรวมสมาชิก 5,000 ตัว", k);
  ok(w.code(await w.run(2, { t: "guild2_claim", q: "kill" })) === "OK" && w.q<{ points: number }>("SELECT points FROM guilds")[0].points === 30, "รับรางวัล +30 แต้ม");
  ok(w.code(await w.run(3, { t: "guild2_claim", q: "kill" })) === "ALREADY_CLAIMED" && w.q<{ points: number }>("SELECT points FROM guilds")[0].points === 30, "รับซ้ำไม่ได้ (ทั้งกิลด์ครั้งเดียวต่อวัน)");
  w.g2.addProgress(uid(40), { kills: 99999 });
  w.g2.addProgress(uid(2), { dungeons: 4 }); w.g2.addProgress(uid(2), { dungeons: 6 });
  await w.run(2, { t: "guild2_get" });
  ok(w.last2(2)!.quests.find((x) => x.id === "dungeon")!.cur === 10, "ดันเจี้ยน 10 ครั้ง");
  ok(w.q<{ cur: number }>("SELECT cur FROM guild_quest WHERE q = 'kill'")[0].cur === 5000, "คนนอกกิลด์รายงานความคืบหน้าไม่มีผล");
  // เช็กชื่อ 20 คน (ใช้ 4 คน → ไม่ครบ)
  for (const i of [1, 2, 3, 4]) await w.run(i, { t: "guild2_checkin" });
  ok(w.last2(1)!.quests.find((x) => x.id === "checkin")!.cur === 4 && w.code(await w.run(1, { t: "guild2_claim", q: "checkin" })) === "NOT_DONE", "เช็กชื่อนับเป็นจำนวนคน (4/20)");
  // วันใหม่: รีเซ็ต
  clock += 24 * 3_600_000;
  await w.run(2, { t: "guild2_get" });
  ok(w.last2(2)!.quests.every((x) => x.cur === 0 && !x.claimed), "ภารกิจรีเซ็ตทุกวัน 05:00");
  // บริจาคนับเข้าภารกิจ donate
  for (let i = 0; i < 5; i++) await w.g2.donate(uid(2), 20000);
  await w.run(2, { t: "guild2_get" });
  ok(w.last2(2)!.quests.find((x) => x.id === "donate")!.cur === 100_000, "บริจาครวม 100,000 นับเข้าภารกิจ");
  ok(w.code(await w.run(2, { t: "guild2_claim", q: "donate" })) === "OK", "รับรางวัลบริจาค");
  // แข่งกันรับ: สองคนพร้อมกัน ได้ครั้งเดียว
  w.g2.addProgress(uid(1), { dungeons: 10 }); await w.g2.flushProgress(true);
  const rs = await Promise.all([w.run(1, { t: "guild2_claim", q: "dungeon" }), w.run(2, { t: "guild2_claim", q: "dungeon" })]);
  ok(rs.filter((r) => r.ok).length === 1, "รับพร้อมกัน 2 คน สำเร็จเพียง 1", rs.map((r) => w.code(r)));
  // ไม่เกินเวลา flush
  const t0 = clock; w.g2.addProgress(uid(1), { kills: 1 }); clock = t0 + GUILD_PROGRESS_FLUSH_MS + 1; w.g2.addProgress(uid(1), { kills: 1 }); await new Promise((r) => setTimeout(r, 20));
  ok(w.q<{ cur: number }>("SELECT cur FROM guild_quest WHERE q = 'kill' AND day = ?", guildDay(clock))[0]?.cur === 2, "ครบ 5 นาที → เขียน D1 อัตโนมัติ");
  void gid;
}

group("ประกาศ/ตั้งค่า/ผู้อาวุโส/ความเคลื่อนไหว");
{
  const w = world();
  const { gid } = await w.form(1, "Rules", [2, 3]);
  ok(w.code(await w.run(2, { t: "guild2_set", approval: true })) === "NOT_ALLOWED", "สมาชิกธรรมดาตั้งค่าไม่ได้");
  ok(w.code(await w.run(1, { t: "guild2_set", approval: true })) === "OK" && w.q<{ approval: number }>("SELECT approval FROM guilds")[0].approval === 1, "หัวกิลด์ตั้งต้องอนุมัติ");
  ok(w.last2(2)!.approval === true, "สมาชิกเห็นโหมดรับสมัครใหม่");
  await w.run1(1, { t: "guild_promote", id: uid(2) });
  ok(w.code(await w.run(1, { t: "guild2_elder", id: uid(2), on: true })) === "NOT_ALLOWED", "ตั้งผู้อาวุโสได้เฉพาะสมาชิกธรรมดา (รองหัวกิลด์ไม่ได้)");
  ok(w.code(await w.run(2, { t: "guild2_elder", id: uid(3), on: true })) === "OK" && w.last2(3)!.me.rank === "elder", "รองหัวกิลด์ตั้งผู้อาวุโสได้");
  ok(w.last2(1)!.members.find((m) => m.id === uid(3))!.elder === true, "ผู้อาวุโสแสดงในรายชื่อ");
  ok(w.code(await w.run(1, { t: "guild2_elder", id: uid(3), on: false })) === "OK" && w.last2(3)!.me.rank === "member", "ถอดผู้อาวุโส");
  // log จำกัด 50 แถว
  for (let i = 0; i < 70; i++) await w.g2.donate(uid(1), 1000).catch(() => undefined);
  w.db.prepare("UPDATE guild_members SET donations = 0").run();
  for (let i = 0; i < 70; i++) { w.db.prepare("INSERT INTO guild_log (guild_id, at, who, text) VALUES (?, 1, 'x', 'y')").run(gid); }
  await w.g2.donate(uid(1), 1000);
  ok(w.q<{ n: number }>("SELECT COUNT(*) AS n FROM guild_log WHERE guild_id = ?", gid)[0].n <= 52, "ความเคลื่อนไหวเก็บไม่เกิน ~50 แถว", w.q("SELECT COUNT(*) AS n FROM guild_log")[0]);
  // เตะ: เป็นหน้าที่ v1 · สถานะ v2 ของคนที่ถูกเตะเป็น null
  await w.run1(1, { t: "guild_kick", id: uid(3) });
  await w.run(3, { t: "guild2_get" });
  ok(w.last2(3) === null, "ถูกเตะแล้ว guild2_state = null");
  ok(w.q<{ who: string; text: string }>("SELECT who, text FROM guild_log WHERE guild_id = ?", gid).some((l) => l.who === nm(3) && l.text === `ถูกเชิญออกโดย ${nm(1)}`), "เตะ = ลงความเคลื่อนไหว (2026-11-04)");
  // อันดับกิลด์
  await w.form(10, "Higher", []);
  w.db.prepare("UPDATE guilds SET level = 4 WHERE name = 'Higher'").run();
  await w.run(1, { t: "guild2_get" });
  ok(w.last2(1)!.rank === 2, "อันดับกิลด์ตามเลเวล/EXP");
}

group("migration 0035");
{
  const mig = readFileSync("migrations/0035_guild_v2.sql", "utf8");
  ok(/ALTER TABLE guilds ADD COLUMN/.test(mig) && !/DROP /i.test(mig), "เพิ่มคอลัมน์ ไม่ลบอะไร");
  const w = world();
  await w.form(1, "Cascade", [2]);
  w.db.prepare("DELETE FROM guilds WHERE name = 'Cascade'").run();
  ok(w.q("SELECT 1 FROM guild_log").length === 0 && w.q("SELECT 1 FROM guild_members").length === 0, "ยุบกิลด์ → ตารางลูกหายตาม CASCADE");
}

console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
})();
