// เทสต์โปรไฟล์ + อันดับ (server/src/chat/profileRank.ts + shared/profileConfig.ts) · node:sqlite ในหน่วยความจำ
// รันด้วย: node tools/run_ts.mjs tools/test_profile.ts
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { ProfileEngine, createProfileStore, parseEquip, type ProfileDb } from "../server/src/chat/profileRank";
import { loadProfile2 } from "../server/src/chat/profileDetail";
import { EQUIP } from "../shared/equipment";
import { LEARNABLE } from "../shared/skillData";
import { PROFILE_ENABLED, PROFILE_RATE, RANKING_ENABLED } from "../shared/profileConfig";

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
    run: async () => { queries++; return db.prepare(sql).run(...(params as never[])); },
  });
  return { db, d1: { prepare: (s: string) => mk(s) } as ProfileDb, queries: () => queries };
}
let clock = 1_000_000_000_000;
const online = new Set<string>();
function world(o: { profile?: boolean; ranking?: boolean; guilds?: boolean; n?: number } = {}) {
  const m = makeDb(); online.clear(); clock += 3_600_000;
  const ins = m.db.prepare("INSERT INTO characters (user_id, name, level, exp, map, x, y, created_at, updated_at, equip, \"class\") VALUES (?, ?, ?, ?, 'ban-pak-ao', 1, 1, 0, 0, ?, ?)");
  for (let i = 1; i <= (o.n ?? 60); i++) ins.run(`u${i}`, `P${i}`, 100 - Math.floor(i / 2), i % 2 ? 10 : 500, i === 1 ? JSON.stringify({ weapon: "bronze_sword", head: { item: "straw_hat" } }) : "{}", i === 1 ? "muay" : null);
  const eng = new ProfileEngine({ now: () => clock, store: createProfileStore(m.d1), online: (u) => online.has(u), guildsOn: o.guilds ?? false }, { profile: o.profile ?? true, ranking: o.ranking ?? true });
  return { ...m, eng };
}

(async () => {
group("ค่าตั้ง + สวิตช์ปิด");
{
  ok(PROFILE_ENABLED === true && RANKING_ENABLED === true, "สวิตช์โปรไฟล์เปิด · อันดับเปิด");
  const w = world({ profile: false, ranking: false });
  const before = w.queries();
  const a = await w.eng.handle("u1", { t: "profile_get", name: "P2" }), b = await w.eng.handle("u1", { t: "rank_get", board: "level" });
  ok(!a.ok && a.code === "DISABLED" && !b.ok && b.code === "DISABLED", "ปิด = DISABLED");
  ok(w.queries() === before, "ไม่แตะ DB");
}

group("โปรไฟล์");
{
  const w = world({ guilds: true });
  online.add("u2");
  const r = await w.eng.handle("u1", { t: "profile_get", name: "p2" });   // ไม่สนตัวพิมพ์
  ok(r.ok && r.msg.t === "profile_view" && r.msg.profile.name === "P2" && r.msg.profile.online === true, "ดูโปรไฟล์ได้ + ออนไลน์", r);
  const o = await w.eng.handle("u1", { t: "profile_get", name: "P1" });
  ok(o.ok && o.msg.t === "profile_view" && o.msg.profile.cls === "muay" && o.msg.profile.equip.join() === "bronze_sword,straw_hat" && o.msg.profile.online === false, "อาชีพ + อุปกรณ์ + ออฟไลน์", o);
  ok(o.ok && o.msg.t === "profile_view" && !("money" in o.msg.profile) && !("stats" in o.msg.profile), "ไม่เปิดเผยเงิน/ค่าพลัง");
  w.db.prepare("INSERT INTO guilds (id, name, leader, notice, created_at) VALUES ('g1', 'Dragon', 'u1', '', 0)").run();
  w.db.prepare("INSERT INTO guild_members (user_id, guild_id, role, joined_at) VALUES ('u1', 'g1', 'leader', 0)").run();
  const g = await w.eng.handle("u2", { t: "profile_get", name: "P1" });
  ok(g.ok && g.msg.t === "profile_view" && g.msg.profile.guild === "Dragon", "แสดงชื่อกิลด์");
  const nf = await w.eng.handle("u1", { t: "profile_get", name: "ไม่มีคนนี้" });
  ok(!nf.ok && nf.code === "NOT_FOUND", "ไม่พบ");
  for (const bad of ["", "x".repeat(40), "a b!", 5 as never]) { const x = await w.eng.handle("u1", { t: "profile_get", name: bad }); ok(!x.ok && x.code === "BAD_REQUEST", `ชื่อไม่ถูกต้อง: ${String(bad).slice(0, 8)}`); }
  ok(parseEquip("เสีย{") .length === 0 && parseEquip("[]").length === 0 && parseEquip('{"a":1}').length === 0, "equip เสีย = ว่าง");
}

group("จำกัดอัตรา");
{
  const w = world();
  let limited = false;
  for (let i = 0; i < PROFILE_RATE.max + 3; i++) { const x = await w.eng.handle("u9", { t: "profile_get", name: "P2" }); if (!x.ok && x.code === "RATE_LIMITED") limited = true; }
  ok(limited, "ขอรัว ๆ ถูกจำกัดอัตรา");
  clock += PROFILE_RATE.windowMs + 1;
  const e = await w.eng.handle("u9", { t: "profile_get", name: "P2" });
  ok(e.ok, "พ้นช่วงแล้วขอได้อีก");
}

group("ซ่อนอุปกรณ์ (profile_hide)");
{
  const w = world({ ranking: false });
  const e2 = new ProfileEngine({ now: () => clock, store: createProfileStore(w.d1), online: () => false, detail: (uid, lv, c) => loadProfile2(w.d1 as never, uid, lv, c, null) }, { profile: true, ranking: false });
  const get = async (who: string) => { clock += 60_000; const r = await e2.handle(who, { t: "profile_get", name: "P1" }); return r.ok && r.msg.t === "profile_view" ? r.msg.profile : null; };
  let p = await get("u2");
  ok(!!p && !p.gearHidden && p.equip.length > 0 && !!p.v2?.equip.some((e) => e.item), "เริ่มต้น: คนอื่นเห็นอุปกรณ์", p?.equip);
  clock += 60_000;
  ok((await e2.handle("u2", { t: "profile_hide", on: "x" })).ok === false, "on ไม่ใช่ boolean = ปฏิเสธ");
  clock += 60_000;
  const r = await e2.handle("u1", { t: "profile_hide", on: true });
  ok(r.ok && r.msg.t === "profile_hide_ok" && r.msg.on === true, "เจ้าของกดซ่อน = profile_hide_ok", r);
  p = await get("u2");
  ok(!!p && p.gearHidden === true && p.equip.length === 0 && !!p.v2 && p.v2.equip.every((e) => e.item === null) && p.v2.stats.bonus.every((x) => x === 0), "ซ่อนแล้ว: คนอื่นได้ช่องว่าง ไม่มีโบนัสอุปกรณ์", p?.v2?.equip);
  ok(!!p?.v2 && p.v2.equip.length > 0 && p.v2.equip.every((e) => typeof e.slotName === "string"), "ซ่อนแล้วยังมีชื่อช่อง");
  p = await get("u1");
  ok(!!p && p.me === true && p.gearHidden === true && p.equip.length > 0 && !!p.v2?.equip.some((e) => e.item), "ซ่อนแล้ว: ตัวเองยังเห็นอุปกรณ์", p?.equip);
  clock += 60_000;
  await e2.handle("u1", { t: "profile_hide", on: false });
  p = await get("u2");
  ok(!!p && !p.gearHidden && p.equip.length > 0, "เลิกซ่อน: คนอื่นเห็นอีกครั้ง");
  // ต่อตัวละคร: ตัวใหม่ในบัญชีเดียวกัน (created_at ต่าง) ไม่ติดค่าซ่อนของตัวเดิม
  clock += 60_000; await e2.handle("u1", { t: "profile_hide", on: true });
  w.db.prepare("UPDATE characters SET created_at = 999 WHERE user_id = 'u1'").run();
  p = await get("u2");
  ok(!!p && !p.gearHidden, "ค่าซ่อนผูกตัวละคร (บัญชี#เวลาสร้างตัว)");
}
console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
})();
