// เทสต์ระบบกิลด์ (server/src/chat/guild.ts + guildStore.ts + migrations/0030_guild.sql + shared/guildConfig.ts)
// รันด้วย: node tools/run_ts.mjs tools/test_guild.ts · ใช้ node:sqlite ในหน่วยความจำ ไม่ใช้ wrangler/D1 ของเกม
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
const MIG_GUILD = readFileSync("migrations/0030_guild.sql", "utf8");
import { GuildEngine, type GuildOut, type GuildResult } from "../server/src/chat/guild";
import { createGuildStore, type GuildDb } from "../server/src/chat/guildStore";
import type { PlayerInfo } from "../server/src/chat/engine";
import type { GuildView } from "../shared/protocol";
import { GUILD_ENABLED, GUILD_INVITE_RATE, GUILD_INVITE_TTL_MS, GUILD_MAX_MEMBERS, GUILD_MIN_LEVEL, GUILD_OFFICER_MAX } from "../shared/guildConfig";

let pass = 0, fail = 0;
const ok = (cond: boolean, name: string, info?: unknown) => { if (cond) pass++; else { fail++; console.log(`  ✗ ${name}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);

function makeDb() {
  const db = new DatabaseSync(":memory:");
  for (const f of readdirSync("migrations").filter((x) => x.endsWith(".sql")).sort()) db.exec(readFileSync(`migrations/${f}`, "utf8"));
  const mk = (sql: string, params: unknown[] = []): ReturnType<GuildDb["prepare"]> => ({
    bind: (...v: unknown[]) => mk(sql, v),
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...(params as never[])).changes) } }),
    all: async <T,>() => ({ results: db.prepare(sql).all(...(params as never[])) as T[] }),
    first: async <T,>() => ((db.prepare(sql).get(...(params as never[])) as T | undefined) ?? null),
  });
  const d1: GuildDb = { prepare: (sql) => mk(sql) };
  const q = <T,>(sql: string, ...p: unknown[]) => db.prepare(sql).all(...(p as never[])) as T[];
  return { db, d1, q };
}

const uid = (n: number) => `u${String(n).padStart(4, "0")}`;
const nm = (n: number) => `P${n}`;
let clock = 1_000_000_000_000;
const players = new Map<string, PlayerInfo>();

function world(o: { enabled?: boolean; characters?: number; lowLevel?: number[] } = {}) {
  const m = makeDb();
  players.clear(); clock += 1000 * 60 * 60;
  for (let i = 1; i <= (o.characters ?? 40); i++) m.db.prepare("INSERT INTO characters (user_id, name, level, map, x, y, created_at, updated_at) VALUES (?, ?, ?, 'ban-pak-ao', 1, 1, 0, 0)").run(uid(i), nm(i), o.lowLevel?.includes(i) ? 5 : 30);
  let seq = 0;
  const eng = new GuildEngine({ now: () => clock, store: createGuildStore(m.d1), player: (u) => players.get(u), newId: () => `g${++seq}` }, { enabled: o.enabled ?? true });
  const inbox = new Map<string, GuildOut["msg"][]>();
  const deliver = (outs: GuildOut[]) => { for (const x of outs) { const a = inbox.get(x.to) ?? []; a.push(x.msg); inbox.set(x.to, a); } };
  const connect = async (i: number, level = 30) => { players.set(uid(i), { userId: uid(i), name: nm(i), level, map: "ban-pak-ao" }); deliver(await eng.onConnect(uid(i))); };
  const run = async (i: number, msg: Record<string, unknown>): Promise<GuildResult> => { const r = await eng.handle(uid(i), msg); if (r.ok) deliver(r.out); return r; };
  const last = (i: number): { guild: GuildView | null; invites: { guildId: string }[] } | undefined => { const a = (inbox.get(uid(i)) ?? []).filter((x) => x.t === "guild_state"); return a[a.length - 1] as never; };
  const code = (r: GuildResult) => (r.ok ? "OK" : r.code);
  /** i สร้างกิลด์, ที่เหลือถูกเชิญและตอบรับ */
  const form = async (leader: number, name: string, joiners: number[]) => {
    await connect(leader);
    await run(leader, { t: "guild_create", name });
    const gid = m.q<{ id: string }>("SELECT id FROM guilds WHERE name = ?", name)[0].id;
    for (const j of joiners) { clock += 7000; await connect(j); await run(leader, { t: "guild_invite", name: nm(j) }); await run(j, { t: "guild_accept", id: gid }); }
    return gid;
  };
  return { ...m, eng, inbox, connect, run, last, code, form, deliver };
}

(async () => {
group("ค่าตั้ง + สวิตช์ปิด");
{
  ok(GUILD_ENABLED === true, "GUILD_ENABLED เปิดแล้ว");
  ok(GUILD_MAX_MEMBERS === 40 && GUILD_OFFICER_MAX === 3 && GUILD_MIN_LEVEL === 30, "กิลด์ 40 คน · รอง 3 · สร้างได้ Lv.30");
  const w = world({ enabled: false });
  await w.connect(1);
  const r = await w.run(1, { t: "guild_create", name: "ทดสอบ" });
  ok(w.code(r) === "DISABLED", "สวิตช์ปิด = DISABLED", r);
  ok(w.q("SELECT 1 FROM guilds").length === 0, "ไม่แตะ DB");
  ok(w.eng.membersOf(uid(1)) === null, "membersOf = null");
}

group("สร้างกิลด์");
{
  const w = world({ lowLevel: [9] });
  await w.connect(1);
  ok(w.code(await w.run(1, { t: "guild_create", name: "ก" })) === "BAD_REQUEST", "ชื่อสั้นไป");
  ok(w.code(await w.run(1, { t: "guild_create", name: "bad name!" })) === "BAD_REQUEST", "ชื่อมีอักขระต้องห้าม");
  await w.connect(9, 5);
  ok(w.code(await w.run(9, { t: "guild_create", name: "Newbie" })) === "LEVEL", "เลเวลไม่ถึง");
  ok(w.code(await w.run(1, { t: "guild_create", name: "Dragon" })) === "OK", "สร้างได้");
  ok(w.last(1)?.guild?.myRole === "leader" && w.last(1)?.guild?.members.length === 1, "ได้สถานะหัวหน้า");
  ok(w.code(await w.run(1, { t: "guild_create", name: "Other" })) === "ALREADY_IN_GUILD", "มีกิลด์แล้วสร้างซ้ำไม่ได้");
  await w.connect(2);
  ok(w.code(await w.run(2, { t: "guild_create", name: "dragon" })) === "NAME_TAKEN", "ชื่อซ้ำไม่สนตัวพิมพ์");
  ok(w.eng.membersOf(uid(1))?.join() === uid(1), "membersOf = [หัวหน้า]");
}

group("เชิญ / ตอบรับ / ปฏิเสธ");
{
  const w = world();
  await w.connect(1); await w.run(1, { t: "guild_create", name: "Alpha" });
  const gid = w.q<{ id: string }>("SELECT id FROM guilds")[0].id;
  await w.connect(2); await w.connect(3);
  ok(w.code(await w.run(2, { t: "guild_invite", name: nm(3) })) === "NOT_IN_GUILD", "คนนอกกิลด์เชิญไม่ได้");
  ok(w.code(await w.run(1, { t: "guild_invite", name: nm(1) })) === "SELF", "เชิญตัวเองไม่ได้");
  ok(w.code(await w.run(1, { t: "guild_invite", name: "ไม่มีคนนี้" })) === "NOT_FOUND", "ไม่พบผู้เล่น");
  ok(w.code(await w.run(1, { t: "guild_invite", name: nm(2) })) === "OK", "เชิญได้");
  ok(w.last(2)?.invites.length === 1, "ผู้ถูกเชิญเห็นคำเชิญ");
  ok(w.code(await w.run(1, { t: "guild_invite", name: nm(2) })) === "ALREADY_INVITED", "เชิญซ้ำไม่ได้");
  ok(w.code(await w.run(2, { t: "guild_accept", id: "nope" })) === "NO_INVITE", "ตอบรับไอดีที่ไม่มีคำเชิญ");
  ok(w.code(await w.run(2, { t: "guild_accept", id: gid })) === "OK", "ตอบรับ");
  ok(w.last(1)?.guild?.members.length === 2 && w.last(2)?.guild?.myRole === "member", "ทั้งสองฝั่งเห็นสมาชิกใหม่");
  ok(w.code(await w.run(1, { t: "guild_invite", name: nm(2) })) === "TARGET_IN_GUILD", "คนมีกิลด์แล้วเชิญไม่ได้");
  ok(w.code(await w.run(2, { t: "guild_invite", name: nm(3) })) === "NOT_ALLOWED", "สมาชิกธรรมดาเชิญไม่ได้");
  await w.run(1, { t: "guild_invite", name: nm(3) });
  ok(w.code(await w.run(3, { t: "guild_decline", id: gid })) === "OK" && w.last(3)?.invites.length === 0, "ปฏิเสธแล้วคำเชิญหาย");
  await w.run(1, { t: "guild_invite", name: nm(3) });
  clock += GUILD_INVITE_TTL_MS + 1000;
  ok(w.code(await w.run(3, { t: "guild_accept", id: gid })) === "NO_INVITE", "คำเชิญหมดอายุ");
}

group("เต็ม 30 คน + เพดานรอง");
{
  const w = world({ characters: 50 });
  const joiners = Array.from({ length: GUILD_MAX_MEMBERS - 1 }, (_, i) => i + 2);
  const gid = await w.form(1, "Full", joiners);
  ok(w.q<{ n: number }>("SELECT COUNT(*) AS n FROM guild_members")[0].n === GUILD_MAX_MEMBERS, "สมาชิกเต็ม 40");
  await w.connect(45);
  ok(w.code(await w.run(1, { t: "guild_invite", name: nm(45) })) === "GUILD_FULL", "เต็มแล้วเชิญไม่ได้");
  for (let i = 2; i <= 1 + GUILD_OFFICER_MAX; i++) ok(w.code(await w.run(1, { t: "guild_promote", id: uid(i) })) === "OK", `ตั้งรองคนที่ ${i - 1}`);
  ok(w.code(await w.run(1, { t: "guild_promote", id: uid(10) })) === "OFFICER_LIMIT", "รองเกิน 3");
  ok(gid.length > 0, "gid");
}

group("เตะ / ตำแหน่ง / โอนหัวหน้า / ออก / ยุบ");
{
  const w = world();
  const gid = await w.form(1, "Beta", [2, 3, 4]);
  ok(w.code(await w.run(2, { t: "guild_kick", id: uid(3) })) === "NOT_ALLOWED", "สมาชิกเตะไม่ได้");
  ok(w.code(await w.run(2, { t: "guild_promote", id: uid(3) })) === "NOT_ALLOWED", "สมาชิกตั้งรองไม่ได้");
  ok(w.code(await w.run(1, { t: "guild_promote", id: uid(2) })) === "OK", "หัวหน้าตั้งรอง");
  ok(w.code(await w.run(2, { t: "guild_kick", id: uid(1) })) === "NOT_ALLOWED", "รองเตะหัวหน้าไม่ได้");
  ok(w.code(await w.run(2, { t: "guild_notice", text: "ประกาศ\nบรรทัดสอง" })) === "OK" && w.last(3)?.guild?.notice === "ประกาศ บรรทัดสอง", "รองแก้ประกาศได้ (ล้างขึ้นบรรทัดใหม่)");
  ok(w.code(await w.run(3, { t: "guild_notice", text: "x" })) === "NOT_ALLOWED", "สมาชิกแก้ประกาศไม่ได้");
  ok(w.code(await w.run(2, { t: "guild_kick", id: uid(3) })) === "OK", "รองเตะสมาชิก");
  ok(w.last(3)?.guild === null, "ผู้ถูกเตะเห็นว่าไม่มีกิลด์");
  ok((w.inbox.get(uid(3)) ?? []).some((x) => x.t === "guild_ok" && x.what === "removed" && x.name === "Beta"), "ผู้ถูกเตะได้แจ้งเตือน removed + ชื่อกิลด์ (2026-11-04 เดิมเงียบ = เข้าใจว่าเด้งออกเอง)");
  ok(!(w.inbox.get(uid(2)) ?? []).some((x) => x.t === "guild_ok" && x.what === "removed"), "คนเตะไม่ได้ removed");
  ok(w.code(await w.run(1, { t: "guild_demote", id: uid(2) })) === "OK", "ลดตำแหน่ง");
  ok(w.code(await w.run(1, { t: "guild_leave" })) === "LEADER_MUST_TRANSFER", "หัวหน้าออกตรง ๆ ไม่ได้");
  ok(w.code(await w.run(4, { t: "guild_leader", id: uid(2) })) === "NOT_ALLOWED", "คนอื่นโอนหัวหน้าไม่ได้");
  ok(w.code(await w.run(1, { t: "guild_leader", id: uid(3) })) === "NOT_FOUND", "โอนให้คนนอกกิลด์ไม่ได้");
  ok(w.code(await w.run(1, { t: "guild_leader", id: uid(2) })) === "OK", "โอนหัวหน้า");
  ok(w.last(2)?.guild?.myRole === "leader" && w.last(1)?.guild?.myRole === "officer", "ตำแหน่งสลับ");
  ok(w.q<{ leader: string }>("SELECT leader FROM guilds")[0].leader === uid(2), "guilds.leader อัปเดต");
  ok(w.code(await w.run(1, { t: "guild_leave" })) === "OK" && w.last(1)?.guild === null, "อดีตหัวหน้าออกได้");
  ok(w.code(await w.run(4, { t: "guild_disband" })) === "NOT_ALLOWED", "สมาชิกยุบกิลด์ไม่ได้");
  ok(w.code(await w.run(2, { t: "guild_disband" })) === "OK", "หัวหน้ายุบกิลด์");
  ok(w.last(4)?.guild === null && w.q("SELECT 1 FROM guilds").length === 0 && w.q("SELECT 1 FROM guild_members").length === 0, "ยุบแล้วสมาชิกและแถวหายหมด");
  ok(gid.length > 0, "gid");
}

group("อัตราเชิญ + ออนไลน์/ออฟไลน์");
{
  const w = world();
  await w.form(1, "Gamma", [2]);
  let limited = false;
  for (let i = 0; i < GUILD_INVITE_RATE.max + 2; i++) if (w.code(await w.run(1, { t: "guild_invite", name: nm(20 + i) })) === "RATE_LIMITED") limited = true;
  ok(limited, "เชิญรัว ๆ ถูกจำกัดอัตรา");
  ok(w.last(1)?.guild?.members.find((m) => m.id === uid(2))?.online === true, "สมาชิกออนไลน์");
  players.delete(uid(2)); w.deliver(w.eng.onDisconnect(uid(2)));
  ok(w.last(1)?.guild?.members.find((m) => m.id === uid(2))?.online === false, "ออกแล้วเพื่อนร่วมกิลด์เห็นออฟไลน์");
  ok(w.eng.membersOf(uid(1))?.length === 2, "membersOf รวมสมาชิกออฟไลน์ด้วย (ช่องแชทกิลด์)");
}

group("migration: เพิ่มตารางล้วน + CASCADE");
{
  const w = world();
  await w.form(1, "Delta", [2]);
  w.db.prepare("DELETE FROM characters WHERE user_id = ?").run(uid(2));
  ok(w.q("SELECT 1 FROM guild_members WHERE user_id = ?", uid(2)).length === 0, "ลบตัวละคร → แถวสมาชิกหาย");
  ok(!/ALTER|DROP/i.test(MIG_GUILD), "migration ไม่แก้/ลบตารางเดิม");
}

group("ซ่อมหัวกิลด์หลุดกิลด์ (บั๊กลบตัวละครที่เล่นอยู่ 2026-11-05)");
{
  const off = (w: ReturnType<typeof world>, i: number) => { players.delete(uid(i)); w.deliver(w.eng.onDisconnect(uid(i))); };
  const role = (w: ReturnType<typeof world>, i: number) => w.q<{ role: string; guild_id: string; joined_at: number }>("SELECT role, guild_id, joined_at FROM guild_members WHERE user_id = ?", uid(i))[0];
  // 1) หัวกิลด์ไม่มีแถวสมาชิก → เข้าเกมแล้วได้คืน (วันเข้า = วันก่อตั้ง)
  {
    const w = world();
    const gid = await w.form(1, "GuildA", [2, 3]);
    off(w, 1);
    w.db.prepare("DELETE FROM guild_members WHERE user_id = ?").run(uid(1));
    await w.connect(1);
    const created = w.q<{ c: number }>("SELECT created_at AS c FROM guilds WHERE id = ?", gid)[0].c;
    ok(w.last(1)?.guild?.myRole === "leader" && role(w, 1)?.guild_id === gid && role(w, 1)?.joined_at === created, "หัวกิลด์ที่หลุด → ต่อแชทแล้วกลับเป็นหัวกิลด์", { v: w.last(1)?.guild?.myRole, r: role(w, 1) });
    ok(w.last(2)?.guild?.members.some((m) => m.id === uid(1) && m.role === "leader") === true, "สมาชิกคนอื่นเห็นหัวกิลด์กลับมา");
  }
  // 2) หัวกิลด์หลุดแล้วสมัครกลับเป็นสมาชิก (GuildB) → เลื่อนกลับเป็นหัวกิลด์
  {
    const w = world();
    const gid = await w.form(1, "GuildB", [2]);
    off(w, 1);
    w.db.prepare("UPDATE guild_members SET role = 'member' WHERE user_id = ?").run(uid(1));
    await w.connect(1);
    ok(w.last(1)?.guild?.myRole === "leader" && role(w, 1)?.role === "leader" && role(w, 1)?.guild_id === gid, "หัวกิลด์ที่กลับเข้ามาเป็นสมาชิก → เลื่อนกลับเป็นหัวกิลด์", role(w, 1));
  }
  // 3) ไม่ซ่อม: หัวกิลด์ตัวจริงอยู่ในตู้ (สลับตัวปกติ) · ตัวรองที่สร้างหลังตั้งกิลด์ · กิลด์มีหัวกิลด์อยู่แล้ว
  {
    const w = world();
    const gid = await w.form(1, "STAR", [2]);
    off(w, 1);
    w.db.prepare("DELETE FROM guild_members WHERE user_id = ?").run(uid(1));
    w.db.prepare("INSERT INTO char_vault (user_id, slot, name, level, gender, hair, eyes, map, data, created_at, updated_at) VALUES (?, 2, 'หัวจริง', 30, 'male', 'black', 'grey', 'ban-pak-ao', ?, 0, 0)")
      .run(uid(1), JSON.stringify({ v: 1, char: {}, inv: [], skills: [], insts: [], guild: { guild_id: gid, role: "leader", joined_at: 1 } }));
    await w.connect(1);
    ok(!role(w, 1) && w.last(1)?.guild === null, "หัวกิลด์อยู่ในตู้ = ตัวที่เล่นอยู่ไม่ได้กิลด์", role(w, 1));
    off(w, 1);
    w.db.prepare("DELETE FROM char_vault WHERE user_id = ?").run(uid(1));
    w.db.prepare("UPDATE characters SET created_at = ?, name = 'ตัวรองใหม่' WHERE user_id = ?").run(clock + 1, uid(1));
    players.set(uid(1), { userId: uid(1), name: "ตัวรองใหม่", level: 30, map: "ban-pak-ao" }); w.deliver(await w.eng.onConnect(uid(1)));
    ok(!role(w, 1), "ตัวรองที่สร้างหลังตั้งกิลด์และไม่เคยอยู่กิลด์ = ไม่ได้ตำแหน่ง", role(w, 1));
    off(w, 1);
    w.db.prepare("UPDATE characters SET created_at = 0 WHERE user_id = ?").run(uid(1));
    w.db.prepare("UPDATE guild_members SET role = 'leader' WHERE user_id = ?").run(uid(2));
    await w.connect(1);
    ok(!role(w, 1), "กิลด์มีหัวกิลด์อยู่แล้ว = ไม่ซ่อม", role(w, 1));
  }
}

console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
})();
