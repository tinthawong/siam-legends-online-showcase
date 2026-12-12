// เทสต์ดวล PVP (server/src/duel.ts + pvpStore.ts + shared/pvpConfig.ts + migrations/0032_pvp_stats.sql)
// รันด้วย: node tools/run_ts.mjs tools/test_duel.ts · ผู้เล่นจำลอง + node:sqlite ในหน่วยความจำ ไม่ใช้ DB/wrangler จริง
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { DuelEngine, type DuelActor, type DuelCombat } from "../server/src/duel";
import { createPvpStore, type PvpDb } from "../server/src/pvpStore";
import type { ServerMsg } from "../shared/protocol";
import { DUEL_CHALLENGE_RANGE, DUEL_COUNTDOWN_MS, DUEL_INVITE_TTL_MS, DUEL_LEAVE_RANGE, DUEL_MAX_MS, DUEL_MELEE_RANGE, DUEL_RATE, ELO_START, PVP_ENABLED, eloUpdate } from "../shared/pvpConfig";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, i?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, i ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
const sleep = () => new Promise((r) => setTimeout(r, 5));

const mk = (id: string, o: Partial<DuelActor> = {}): DuelActor => ({ id, userId: `user-${id}`, name: id.toUpperCase(), level: 30, x: 10, y: 10, dead: false, ...o });
const base: DuelCombat = { maxHp: 100, atk: 30, hit: 200, crit: 0, flee: 0, defPct: 0, defBonus: 0, aspdMs: 500, ranged: false };
let clock = 5_000_000;

function db() {
  const d = new DatabaseSync(":memory:");
  for (const f of readdirSync("migrations").filter((x) => x.endsWith(".sql")).sort()) d.exec(readFileSync(`migrations/${f}`, "utf8"));
  const mkS = (sql: string, params: unknown[] = []): ReturnType<PvpDb["prepare"]> => ({
    bind: (...v: unknown[]) => mkS(sql, v),
    run: async () => d.prepare(sql).run(...(params as never[])),
    all: async <T,>() => ({ results: d.prepare(sql).all(...(params as never[])) as T[] }),
    first: async <T,>() => (d.prepare(sql).get(...(params as never[])) as T | undefined) ?? null,
    __s: { sql, params },
  } as never);
  const pdb: PvpDb = { prepare: (s) => mkS(s), batch: async (list) => { d.exec("BEGIN"); try { for (const s of list as never as { __s: { sql: string; params: unknown[] } }[]) d.prepare(s.__s.sql).run(...(s.__s.params as never[])); d.exec("COMMIT"); } catch (e) { d.exec("ROLLBACK"); throw e; } } };
  return { d, pdb };
}
/** PRNG มี seed (mulberry32) ให้ผลซ้ำได้ทุกครั้ง */
function seeded(seed: number): () => number { let t = seed >>> 0; return () => { t = (t + 0x6d2b79f5) >>> 0; let r = Math.imul(t ^ (t >>> 15), 1 | t); r ^= r + Math.imul(r ^ (r >>> 7), 61 | r); return ((r ^ (r >>> 14)) >>> 0) / 4294967296; }; }
function world(o: { enabled?: boolean; seqRng?: number[]; withStore?: boolean } = {}) {
  const actors = new Map<string, DuelActor>(); const combats = new Map<string, DuelCombat>(); const inbox = new Map<string, ServerMsg[]>();
  const D = db();
  for (const n of ["a", "b", "c"]) D.d.prepare("INSERT INTO characters (user_id, name, level, map, x, y, created_at, updated_at) VALUES (?, ?, 30, 'ban-pak-ao', 1, 1, 0, 0)").run(`user-${n}`, n.toUpperCase());
  const rngs = o.seqRng; let ri = 0;
  const eng = new DuelEngine({
    now: () => clock, byId: (id) => actors.get(id), byName: (n) => [...actors.values()].find((a) => a.name.toLowerCase() === n.toLowerCase()),
    combat: (a) => combats.get(a.id) ?? base, send: (id, m) => { const x = inbox.get(id) ?? []; x.push(m); inbox.set(id, x); },
    store: o.withStore === false ? undefined : createPvpStore(D.pdb), rng: rngs ? () => rngs[ri++ % rngs.length] : seeded(1234),   // ไม่ระบุ = สุ่มแบบมี seed (เดิม Math.random → พลาด 5% ทำให้เทสต์สุ่มล้ม)
  }, { enabled: o.enabled ?? true });
  const add = (a: DuelActor) => { actors.set(a.id, a); return a; };
  const A = add(mk("a")), B = add(mk("b")); add(mk("c"));
  const last = (id: string, t: string) => [...(inbox.get(id) ?? [])].reverse().find((m) => m.t === t) as never as Record<string, unknown> | undefined;
  const errs = (id: string) => (inbox.get(id) ?? []).filter((m) => m.t === "duel_error").map((m) => (m as { code: string }).code);
  const start = () => { eng.request("a", "B"); eng.respond("b", true); clock += DUEL_COUNTDOWN_MS + 1; };
  return { eng, A, B, actors, combats, last, errs, start, D };
}
const ratingOf = (w: ReturnType<typeof world>, u: string) => (w.D.d.prepare("SELECT rating FROM pvp_stats WHERE user_id = ?").get(u) as { rating: number } | undefined)?.rating;

(async () => {
group("ค่าตั้ง + Elo");
{
  ok(PVP_ENABLED === false, "PVP_ENABLED = false");
  const e = eloUpdate(1000, 1000, 1); ok(e.a === 1012 && e.b === 988, "ชนะคู่เท่ากัน +12/−12", e);
  const d = eloUpdate(1000, 1000, 0.5); ok(d.a === 1000 && d.b === 1000, "เสมอคู่เท่ากัน ไม่เปลี่ยน");
  const up = eloUpdate(800, 1200, 1); ok(up.a - 800 > 12 && up.a + up.b === 2000, "ชนะคนแรงกว่าได้มากกว่า · คะแนนรวมคงเดิม", up);
}

group("สวิตช์ปิด + ท้า");
{
  const off = world({ enabled: false });
  ok(off.eng.request("a", "B") === "DISABLED" && off.eng.activeCount() === 0 && off.eng.attack("a") === "DISABLED", "ปิด = DISABLED");
  const w = world();
  ok(w.eng.request("a", "A") === "SELF" && w.eng.request("a", "ไม่มี") === "NOT_FOUND" && w.eng.request("a", 9) === "BAD_REQUEST", "ตัวเอง/ไม่พบ/ชื่อผิด");
  w.B.level = 3; ok(w.eng.request("a", "B") === "LEVEL", "เลเวลไม่ถึง"); w.B.level = 30;
  w.B.x = 10 + DUEL_CHALLENGE_RANGE + 1; ok(w.eng.request("a", "B") === "TOO_FAR", "ไกลเกินไป"); w.B.x = 10;
  ok(w.eng.request("a", "B") === null && w.last("b", "duel_invite") !== undefined, "ท้าสำเร็จ");
  ok(w.eng.request("a", "B") === "BUSY_ME" && w.eng.request("c", "B") === "BUSY_THEM", "ติดดวลอยู่");
  ok(w.eng.respond("a", true) === "NO_DUEL", "ผู้ท้าตอบรับเองไม่ได้");
  w.eng.respond("b", false); ok(w.last("a", "duel_end")?.reason === "declined" && !w.eng.inDuel("a"), "ปฏิเสธ");
  w.eng.request("a", "B"); clock += DUEL_INVITE_TTL_MS + 1; w.eng.sweep(); ok(w.last("b", "duel_end")?.reason === "expired", "คำเชิญหมดอายุ");
  let limited = false; for (let i = 0; i < DUEL_RATE.max + 3; i++) { w.eng.request("a", "A"); if (w.errs("a").includes("RATE_LIMITED")) limited = true; }
  ok(limited, "ท้ารัว ๆ ถูกจำกัดอัตรา");
}

group("ต่อสู้");
{
  const w = world({ seqRng: [0.99, 0.5, 0.5, 0.5, 0.5, 0.5] });   // rng 0.99 → ไม่คริ · 0.5 → โดน ไม่หลบ
  w.eng.request("a", "B"); w.eng.respond("b", true);
  ok(w.eng.attack("a") === "NOT_STARTED", "ตียังไม่ได้ช่วงนับถอยหลัง");
  const st = w.last("a", "duel_state") as { myHp: number; oppMax: number; phase: string };
  ok(st.phase === "countdown" && st.myHp === 100 && st.oppMax === 100, "เลือดดวลเริ่มเท่า MAX HP");
  clock += DUEL_COUNTDOWN_MS + 1;
  w.B.x = 10 + DUEL_MELEE_RANGE + 3; ok(w.eng.attack("a") === "OUT_OF_RANGE", "ไกลเกินระยะตี (ประชิด)"); w.B.x = 10.5;
  w.combats.set("a", { ...base, ranged: true }); w.B.x = 14; ok(w.eng.attack("a") === null, "อาชีพยิงไกลตีได้ไกลกว่า"); w.combats.set("a", base); w.B.x = 10.5;
  w.eng.attack("a"); ok(w.eng.attack("a") === "COOLDOWN", "ตีรัว = คูลดาวน์ตาม ASPD");
  clock += 600; w.eng.attack("a");
  const h = w.last("b", "duel_hit") as { dmg: number; myHp: number; oppHp: number; byMe: boolean };
  const h2 = w.last("a", "duel_hit") as { byMe: boolean; oppHp: number };
  ok(h.dmg > 0 && h.myHp < 100 && h.byMe === false && h2.byMe === true && h2.oppHp === h.myHp, "ดาเมจลดเลือดดวลของเป้า (มุมมองรายผู้รับ)", h);
  ok(w.A.dead === false && true, "เลือดจริงไม่ถูกแตะ (เอนจินไม่ถือเลือดจริง)");
  w.eng.forfeit("b"); ok(w.last("a", "duel_end")?.result === "win" && w.last("b", "duel_end")?.result === "lose", "ยอมแพ้ = อีกฝ่ายชนะ");
  ok(!w.eng.inDuel("a") && w.eng.attack("a") === "NO_DUEL", "จบแล้วตีไม่ได้");
}

group("จบแบบ KO + บันทึกคะแนน");
{
  const w = world({ seqRng: [0.5] });   // rng คงที่ 0.5: ไม่คริ โดนแน่ (HIT สูง)
  w.combats.set("a", { ...base, atk: 1000, aspdMs: 100 });
  w.start();
  w.eng.attack("a"); await sleep();
  ok(w.last("a", "duel_end")?.result === "win" && w.last("a", "duel_end")?.reason === "ko" && w.last("b", "duel_end")?.result === "lose", "KO: ชนะ/แพ้");
  ok(ratingOf(w, "user-a") === ELO_START + 12 && ratingOf(w, "user-b") === ELO_START - 12, "คะแนน Elo ถูกบันทึก", [ratingOf(w, "user-a"), ratingOf(w, "user-b")]);
  const s = w.D.d.prepare("SELECT wins, losses FROM pvp_stats WHERE user_id = 'user-a'").get() as { wins: number; losses: number };
  ok(s.wins === 1 && s.losses === 0, "สถิติชนะ/แพ้");
  // ดวลซ้ำ: คะแนนสะสม
  clock += 2000; w.start(); w.eng.attack("a"); await sleep();
  ok((ratingOf(w, "user-a") ?? 0) > ELO_START + 12, "ชนะซ้ำ คะแนนสะสมต่อ");
  const top = await createPvpStore(w.D.pdb).top(5);
  ok(top[0].name === "A" && top[0].rank === 1 && top[1].name === "B", "อันดับ: คะแนนสูงอยู่บน");
  // ไม่มีตาราง/ไม่มี store = ดวลได้ ไม่พัง · seqRng 0.5 = โดนแน่ (เดิมสุ่ม: พลาด 5% แล้วเทสต์ล้มเป็นบางครั้ง)
  const w2 = world({ withStore: false, seqRng: [0.5] }); w2.combats.set("a", { ...base, atk: 1000, aspdMs: 100, crit: 0 }); w2.start(); w2.eng.attack("a"); await sleep();
  ok(w2.last("a", "duel_end")?.result === "win", "ไม่มีที่เก็บคะแนนก็ดวลได้");
}

group("หมดเวลา / ออก / ห่าง / สลบ");
{
  let w = world({ seqRng: [0.5] }); w.start();   // 0.5 = ตีโดนแน่ (เดิมสุ่ม: พลาด 5% → เลือดเท่ากัน = ไม่ชนะ)
  w.combats.set("a", { ...base, atk: 10, aspdMs: 100 }); w.eng.attack("a");   // A เลือดเหลือมากกว่า
  clock += DUEL_MAX_MS + 1; w.eng.sweep(); await sleep();
  ok(w.last("a", "duel_end")?.reason === "timeout" && w.last("a", "duel_end")?.result === "win", "หมดเวลา: เลือดเหลือ % มากกว่าชนะ");
  w = world(); w.start(); clock += DUEL_MAX_MS + 1; w.eng.sweep();
  ok(w.last("a", "duel_end")?.result === "draw", "หมดเวลาเลือดเท่ากัน = เสมอ");
  w = world(); w.start(); w.eng.leave("b"); await sleep();
  ok(w.last("a", "duel_end")?.result === "win" && w.last("a", "duel_end")?.reason === "left", "ผู้ออกแพ้");
  ok(ratingOf(w, "user-a") === ELO_START + 12 && ratingOf(w, "user-b") === ELO_START - 12, "ออกกลางดวลก็บันทึกคะแนน (จำรหัสบัญชีไว้ตอนท้า)");
  w = world(); w.start(); w.B.x = 10 + DUEL_LEAVE_RANGE + 1; w.eng.sweep();
  ok(w.last("a", "duel_end")?.result === "draw" && w.last("a", "duel_end")?.reason === "far", "ห่างเกินระยะ = เสมอ");
  w = world(); w.start(); w.B.dead = true; w.eng.sweep(); await sleep();
  ok(w.last("a", "duel_end")?.result === "win" && w.last("a", "duel_end")?.reason === "dead", "อีกฝ่ายสลบ = ชนะ");
  w = world(); w.eng.request("a", "B"); w.eng.leave("a");
  ok(w.last("b", "duel_end")?.reason === "left" && w.eng.activeCount() === 0 && w.D.d.prepare("SELECT 1 FROM pvp_stats").all().length === 0, "ยกเลิกคำเชิญตอนออก ไม่มีคะแนน");
  const dr = world(); dr.start(); dr.B.dead = true; dr.A.dead = true; dr.eng.sweep(); await sleep();
  ok(dr.last("a", "duel_end")?.result === "draw", "สลบทั้งคู่ = เสมอ");
}

console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
})();
