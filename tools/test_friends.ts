// เทสต์ระบบเพื่อน (server/src/chat/friends.ts + friendsStore.ts + migrations/0019_friends.sql + shared/friendsConfig.ts)
// รันด้วย: node tools/run_test_friends.mjs  (--mutations = พิสูจน์ว่าเทสต์จับโค้ดที่ถูกแก้ผิดได้) · ใช้ node:sqlite ในหน่วยความจำ ไม่ใช้ wrangler/D1 ของเกม
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import MIG_FRIENDS from "../migrations/0019_friends.sql";
import { FriendsEngine, type FriendOut, type FriendResult, type FriendStore } from "../server/src/chat/friends";
import { createFriendStore, type FriendsDb } from "../server/src/chat/friendsStore";
import type { PlayerInfo } from "../server/src/chat/engine";
import type { FriendState } from "../shared/protocol";
import { FRIENDS_ENABLED, FRIEND_ERRORS, FRIEND_MAX, FRIEND_OUTGOING_MAX, FRIEND_REQUEST_RATE, FRIEND_REQUEST_TTL_MS } from "../shared/friendsConfig";

let pass = 0, fail = 0;
const ok = (cond: boolean, name: string, info?: unknown) => { if (cond) pass++; else { fail++; console.log(`  ✗ ${name}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
const J = (x: unknown) => JSON.stringify(x);

// ---- ฐานข้อมูลจำลอง: migration จริงทุกไฟล์ (0019 มาจาก import เพื่อให้ mutation แก้ได้) ----
function makeDb(fk = true) {
  const db = new DatabaseSync(":memory:");
  if (!fk) db.exec("PRAGMA foreign_keys = OFF");
  for (const f of readdirSync("migrations").filter((x) => x.endsWith(".sql") && !x.startsWith("0019")).sort()) db.exec(readFileSync(`migrations/${f}`, "utf8"));
  const before = (db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as { name: string }[]).map((r) => r.name).sort();
  db.exec(MIG_FRIENDS);
  const mk = (sql: string, params: unknown[] = []): ReturnType<FriendsDb["prepare"]> => ({
    bind: (...v: unknown[]) => mk(sql, v),
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...(params as never[])).changes) } }),
    all: async <T,>() => ({ results: db.prepare(sql).all(...(params as never[])) as T[] }),
    first: async <T,>() => ((db.prepare(sql).get(...(params as never[])) as T | undefined) ?? null),
  });
  const d1: FriendsDb = { prepare: (sql) => mk(sql) };
  const q = <T,>(sql: string, ...p: unknown[]) => db.prepare(sql).all(...(p as never[])) as T[];
  return { db, d1, q, before };
}

const uid = (n: number) => `u${String(n).padStart(4, "0")}`;
const nm = (n: number) => `P${n}`;
let clock = 1_000_000_000_000;
const players = new Map<string, PlayerInfo>();
const classes = new Map<string, string>();

function world(o: { enabled?: boolean; characters?: number; fk?: boolean; store?: (d1: FriendsDb) => FriendStore; useDefaultEnabled?: boolean } = {}) {
  const m = makeDb(o.fk ?? true);
  players.clear(); classes.clear(); clock += 1000 * 60 * 60;
  for (let i = 1; i <= (o.characters ?? 12); i++) m.db.prepare("INSERT INTO characters (user_id, name, level, map, x, y, created_at, updated_at) VALUES (?, ?, ?, 'ban-pak-ao', 1, 1, 0, 0)").run(uid(i), nm(i), 5 + i);
  const store = o.store ? o.store(m.d1) : createFriendStore(m.d1);
  const eng = new FriendsEngine({ now: () => clock, store, player: (u) => players.get(u), classOf: (u) => classes.get(u) }, o.useDefaultEnabled ? {} : { enabled: o.enabled ?? true });
  const inbox = new Map<string, FriendOut["msg"][]>();
  const deliver = (outs: FriendOut[]) => { for (const x of outs) { const a = inbox.get(x.to) ?? []; a.push(x.msg); inbox.set(x.to, a); } return outs; };
  const online = (i: number, map: string | null = "ban-pak-ao", level = 5 + i) => { players.set(uid(i), { userId: uid(i), name: nm(i), level, map }); };
  const connect = async (i: number, map: string | null = "ban-pak-ao") => { online(i, map); return deliver(await eng.onConnect(uid(i))); };
  const leave = (i: number) => { players.delete(uid(i)); return deliver(eng.onDisconnect(uid(i))); };
  const run = async (i: number, msg: Record<string, unknown>): Promise<FriendResult> => { const r = await eng.handle(uid(i), msg); if (r.ok) deliver(r.out); return r; };
  const req = (i: number, name: string) => run(i, { t: "friend_request", name });
  const last = (i: number): FriendState | undefined => { const a = (inbox.get(uid(i)) ?? []).filter((x) => x.t === "friend_state"); return (a[a.length - 1] as { state: FriendState } | undefined)?.state; };
  const rows = () => m.q<{ a_id: string; b_id: string; requester: string; status: string }>("SELECT a_id, b_id, requester, status FROM friendships ORDER BY a_id, b_id");
  /** ทำเป็นเพื่อนกันตรง ๆ ใน DB (ไว้เตรียมข้อมูล) */
  const befriend = (a: number, b: number, status = "accepted", requester = a, createdAt = clock) => { const [x, y] = uid(a) < uid(b) ? [uid(a), uid(b)] : [uid(b), uid(a)]; m.db.prepare("INSERT INTO friendships (a_id, b_id, requester, status, created_at) VALUES (?, ?, ?, ?, ?)").run(x, y, uid(requester), status, createdAt); };
  return { ...m, eng, inbox, online, connect, leave, run, req, last, rows, befriend, deliver };
}
const code = (r: FriendResult) => (r.ok ? "OK" : r.code);

(async () => {
group("ค่าตั้ง: สวิตช์ปิดเป็นค่าเริ่มต้น + กติกาตามสเปก");
{
  ok(FRIENDS_ENABLED === false, "FRIENDS_ENABLED = false ในบันเดิลนี้ (--all-off · ค่าจริงของ release/round2 = true ล็อกใน test_round2_switches.ts)");
  ok(FRIEND_MAX === 50 && FRIEND_OUTGOING_MAX === 20 && FRIEND_REQUEST_RATE.max === 10 && FRIEND_REQUEST_RATE.windowMs === 60_000 && FRIEND_REQUEST_TTL_MS === 14 * 86_400_000, "เพื่อน 50 · ส่งออก 20 · 10 ครั้ง/นาที · หมดอายุ 14 วัน");
  ok(["DISABLED", "BAD_REQUEST", "NOT_FOUND", "SELF", "ALREADY_FRIENDS", "ALREADY_SENT", "FRIEND_LIMIT", "TARGET_FRIEND_LIMIT", "OUTGOING_LIMIT", "RATE_LIMITED", "NO_REQUEST", "NOT_FRIENDS", "BUSY"].every((c) => (FRIEND_ERRORS as readonly string[]).includes(c)), "รหัสผิดพลาดครบ");
}

group("สวิตช์ปิด: ปฏิเสธสุภาพ + ไม่แตะ DB เลย");
{
  let calls = 0;
  const spy = (d1: FriendsDb): FriendStore => new Proxy(createFriendStore(d1), { get: (t, p) => (typeof (t as never)[p] === "function" ? (...a: unknown[]) => { calls++; return ((t as never)[p] as (...x: unknown[]) => unknown)(...a); } : (t as never)[p]) });
  const w = world({ enabled: false, store: spy });
  w.online(1); w.online(2);
  for (const msg of [{ t: "friend_list" }, { t: "friend_request", name: nm(2) }, { t: "friend_accept", id: uid(2) }, { t: "friend_decline", id: uid(2) }, { t: "friend_remove", id: uid(2) }, { t: "x" }]) {
    const r = await w.eng.handle(uid(1), msg);
    ok(!r.ok && r.code === "DISABLED", `ปิดอยู่: ${String(msg.t)} → DISABLED`, r);
  }
  ok((await w.eng.onConnect(uid(1))).length === 0 && w.eng.onDisconnect(uid(1)).length === 0 && w.eng.onPresence(uid(1)).length === 0, "ปิดอยู่: เหตุการณ์เชื่อมต่อ/presence ไม่ทำอะไร");
  ok(calls === 0 && w.rows().length === 0, "ปิดอยู่: ไม่เรียก store แม้แต่ครั้งเดียว ตารางว่าง", calls);
  const d = world({ useDefaultEnabled: true }); d.online(1);
  const r = await d.eng.handle(uid(1), { t: "friend_list" });
  ok(!r.ok && r.code === "DISABLED" && d.eng.isEnabled() === false, "ไม่ระบุ enabled = ใช้ค่าคงที่ FRIENDS_ENABLED (ปิด)");
}

group("ส่งคำขอ: ปกติ · normalize คู่ · แสดงฝั่งผู้ส่ง/ผู้รับ");
{
  const w = world(); await w.connect(1); await w.connect(5);
  const r = await w.req(5, nm(1).toLowerCase());   // ชื่อไม่สนตัวพิมพ์: p1
  ok(r.ok, "ส่งคำขอด้วยชื่อ (ไม่สนตัวพิมพ์ใหญ่/เล็ก)", r);
  const rows = w.rows();
  ok(rows.length === 1 && rows[0].a_id === uid(1) && rows[0].b_id === uid(5) && rows[0].requester === uid(5) && rows[0].status === "pending", "แถวเดียว/คู่ เรียง a<b ผู้ส่ง = คนส่ง สถานะ pending", rows);
  ok(r.ok && r.out.some((o) => o.to === uid(5) && o.msg.t === "friend_ok" && (o.msg as { what: string }).what === "sent"), "ผู้ส่งได้ friend_ok sent");
  ok(w.last(5)?.outgoing.length === 1 && w.last(5)?.outgoing[0].id === uid(1) && w.last(5)?.incoming.length === 0, "ฝั่งผู้ส่ง: เห็นเป็น outgoing");
  ok(w.last(1)?.incoming.length === 1 && w.last(1)?.incoming[0].id === uid(5) && w.last(1)?.incoming[0].name === nm(5) && w.last(1)?.outgoing.length === 0, "ฝั่งผู้รับ: เห็นเป็น incoming พร้อมชื่อ/เลเวล");
  const trimmed = await w.req(5, `  ${nm(2)}  `);
  ok(trimmed.ok, "ชื่อที่มีช่องว่างหน้าหลังถูกตัด", trimmed);
  ok(J(w.last(5)?.outgoing.map((x) => x.id).sort()) === J([uid(1), uid(2)]), "outgoing มี 2 คน");
}

group("ตรวจชื่อ/ตัวเอง/ไม่พบ: ไม่เสียแถว");
{
  const w = world(); await w.connect(1);
  for (const bad of [undefined, 5, null, "", " ", "a", "x".repeat(17), "ชื่อ มีเว้นวรรค", "a;b", "'; DROP TABLE friendships;--", { x: 1 }]) {
    const r = await w.req(1, bad as never);
    ok(code(r) === "BAD_REQUEST", `ชื่อไม่ผ่านกติกา ${J(bad)} → BAD_REQUEST`, r);
  }
  ok(code(await w.req(1, nm(1))) === "SELF" && code(await w.req(1, nm(1).toLowerCase())) === "SELF", "ส่งหาตัวเอง (รวมตัวพิมพ์เล็ก) → SELF");
  ok(code(await w.req(1, "ไม่มีคนนี้")) === "NOT_FOUND", "ชื่อที่ไม่มีตัวละคร → NOT_FOUND");
  ok(w.rows().length === 0, "ไม่มีแถวเกิดขึ้น");
  ok((await w.eng.handle("ghost", { t: "friend_request", name: nm(2) })).ok === false, "ผู้ส่งที่ไม่ได้ต่อ /chat ถูกปฏิเสธ");
}

group("ซ้ำ / เป็นเพื่อนแล้ว / อีกฝั่งส่งมาก่อน = ตอบรับอัตโนมัติ");
{
  const w = world(); await w.connect(1); await w.connect(2);
  ok((await w.req(1, nm(2))).ok, "1 → 2 ส่งได้");
  ok(code(await w.req(1, nm(2))) === "ALREADY_SENT" && w.rows().length === 1, "ส่งซ้ำ → ALREADY_SENT ไม่เกิดแถวที่สอง");
  const r = await w.req(2, nm(1));
  ok(r.ok && r.out.some((o) => o.msg.t === "friend_ok" && (o.msg as { what: string }).what === "auto_accepted"), "2 ส่งหา 1 ที่ส่งมาก่อน → ตอบรับอัตโนมัติ", r);
  const rows = w.rows();
  ok(rows.length === 1 && rows[0].status === "accepted", "ยังเป็นแถวเดียว สถานะ accepted", rows);
  ok(w.last(1)?.friends.length === 1 && w.last(2)?.friends.length === 1 && w.last(1)?.incoming.length === 0 && w.last(2)?.outgoing.length === 0, "ทั้งสองฝั่งเห็นเป็นเพื่อน คำขอค้างหาย");
  ok(code(await w.req(1, nm(2))) === "ALREADY_FRIENDS" && code(await w.req(2, nm(1))) === "ALREADY_FRIENDS" && w.rows().length === 1, "เป็นเพื่อนแล้วส่งอีก → ALREADY_FRIENDS");
}

group("ตอบรับ / ปฏิเสธ: เฉพาะผู้รับ");
{
  const w = world(); await w.connect(1); await w.connect(2); await w.connect(3);
  await w.req(1, nm(2));
  ok(code(await w.run(1, { t: "friend_accept", id: uid(2) })) === "NO_REQUEST", "ผู้ส่งรับคำขอของตัวเองไม่ได้");
  ok(code(await w.run(3, { t: "friend_accept", id: uid(1) })) === "NO_REQUEST", "คนที่ไม่เกี่ยวรับไม่ได้");
  ok(code(await w.run(2, { t: "friend_accept", id: uid(3) })) === "NO_REQUEST", "รับคำขอของคนที่ไม่ได้ส่งมา → NO_REQUEST");
  ok(code(await w.run(1, { t: "friend_decline", id: uid(2) })) === "NO_REQUEST" && code(await w.run(3, { t: "friend_decline", id: uid(1) })) === "NO_REQUEST", "ผู้ส่ง/คนนอกปฏิเสธไม่ได้");
  ok(w.rows().length === 1 && w.rows()[0].status === "pending", "ยังเป็น pending เหมือนเดิม");
  ok(code(await w.run(2, { t: "friend_accept", id: uid(1) })) === "OK" && w.rows()[0].status === "accepted", "ผู้รับตอบรับได้ → accepted");
  ok(code(await w.run(2, { t: "friend_accept", id: uid(1) })) === "NO_REQUEST", "รับซ้ำ → NO_REQUEST");
  ok(code(await w.run(1, { t: "friend_decline", id: uid(2) })) === "NO_REQUEST" && w.rows().length === 1, "ปฏิเสธเพื่อนที่เป็นเพื่อนแล้ว → NO_REQUEST แถวไม่หาย");
  await w.req(3, nm(2));
  const d = await w.run(2, { t: "friend_decline", id: uid(3) });
  ok(d.ok && w.rows().length === 1 && w.last(2)?.incoming.length === 0 && w.last(3)?.outgoing.length === 0, "ผู้รับปฏิเสธ → แถวหาย ทั้งสองฝั่งเคลียร์", w.rows());
  ok(code(await w.req(3, nm(2))) === "OK", "ถูกปฏิเสธแล้วส่งใหม่ได้");
}

group("ลบเพื่อน: เฉพาะสมาชิกของคู่");
{
  const w = world(); await w.connect(1); await w.connect(2); await w.connect(3);
  await w.req(1, nm(2)); await w.run(2, { t: "friend_accept", id: uid(1) });
  w.befriend(2, 3);   // คู่ของคนอื่น (2,3) ที่ P1 ไม่เกี่ยว
  ok(code(await w.run(1, { t: "friend_remove", id: uid(3) })) === "NOT_FRIENDS" && w.rows().length === 2, "P1 ลบ P3 ที่ไม่ใช่เพื่อนกัน → NOT_FRIENDS และคู่ (2,3) ของคนอื่นไม่หาย", w.rows());
  ok(code(await w.run(3, { t: "friend_remove", id: uid(1) })) === "NOT_FRIENDS" && w.rows().length === 2, "คนนอก (P3 ลบ P1) ลบคู่ของคนอื่นไม่ได้ (ลบได้แค่คู่ที่ตัวเองเป็นสมาชิก)");
  const r = await w.run(1, { t: "friend_remove", id: uid(2) });
  ok(r.ok && w.rows().length === 1 && w.last(1)?.friends.length === 0 && w.last(2)?.friends.length === 1, "สมาชิกลบได้ ทั้งสองฝั่งหายจากรายชื่อ");
  ok(code(await w.run(1, { t: "friend_remove", id: uid(2) })) === "NOT_FRIENDS", "ลบซ้ำ → NOT_FRIENDS");
  ok(code(await w.run(1, { t: "friend_remove", id: uid(1) })) === "SELF", "ลบตัวเอง → SELF");
  await w.req(1, nm(3));
  ok((await w.run(1, { t: "friend_remove", id: uid(3) })).ok && w.rows().length === 1, "ผู้ส่งยกเลิกคำขอที่ส่งไปได้ (remove)");
}

group("เพดาน: เพื่อน 50 · คำขอส่งออก 20");
{
  const w = world({ characters: 130 }); await w.connect(1); await w.connect(2); await w.connect(3);
  for (let i = 10; i < 10 + 49; i++) w.befriend(1, i);   // 1 มีเพื่อน 49
  ok(w.rows().length === 49, "เตรียมเพื่อน 49");
  await w.req(2, nm(1));   // 2 ส่งหา 1 ค้างไว้
  ok((await w.run(1, { t: "friend_accept", id: uid(2) })).ok, "คนที่ 50 รับได้พอดีเพดาน");
  w.befriend(3, 1, "pending", 3);   // (ส่งผ่านเมธอดไม่ได้ เพราะ 1 เต็มแล้ว = TARGET_FRIEND_LIMIT) ใส่ตรง ๆ
  ok(code(await w.run(1, { t: "friend_accept", id: uid(3) })) === "FRIEND_LIMIT" && w.rows().filter((r) => r.status === "pending").length === 1, "คนที่ 51 รับไม่ได้ → FRIEND_LIMIT (คำขอยังค้าง ไม่หาย)");
  ok(code(await w.req(1, nm(60))) === "FRIEND_LIMIT", "เต็มแล้วส่งคำขอใหม่ → FRIEND_LIMIT");
  w.befriend(4, 70);   // ลองฝั่งผู้รับเต็ม
  for (let i = 71; i < 71 + 49; i++) w.befriend(70, i);
  ok(code(await w.req(2, nm(70))) === "TARGET_FRIEND_LIMIT", "ผู้รับมีเพื่อนเต็ม 50 → TARGET_FRIEND_LIMIT");
  const w2 = world({ characters: 40 }); await w2.connect(1);
  for (let i = 2; i < 2 + FRIEND_OUTGOING_MAX; i++) w2.befriend(1, i, "pending", 1);
  ok(code(await w2.req(1, nm(30))) === "OUTGOING_LIMIT", "คำขอค้างส่งออกครบ 20 → OUTGOING_LIMIT");
  w2.db.prepare("DELETE FROM friendships WHERE b_id = ?").run(uid(2));
  ok((await w2.req(1, nm(30))).ok, "เหลือ 19 ส่งได้อีก (ขอบเขต 20 พอดี)");
  const w3 = world({ characters: 40 }); await w3.connect(1);
  for (let i = 2; i < 2 + 25; i++) w3.befriend(i, 1, "pending", i);   // คำขอที่ "เข้ามา" ไม่นับเป็นส่งออก
  ok((await w3.req(1, nm(30))).ok, "คำขอที่ได้รับ (incoming) ไม่นับเป็นคำขอส่งออก");
}

group("rate limit: 10 ครั้ง/นาที ต่อผู้เล่น (ต่อใหม่ไม่รีเซ็ต)");
{
  const w = world(); await w.connect(1);
  const codes: string[] = [];
  for (let i = 0; i < 10; i++) codes.push(code(await w.req(1, `NoSuch${i}`)));
  ok(codes.every((c) => c === "NOT_FOUND"), "10 ครั้งแรกผ่านด่านอัตรา (นับทุกความพยายามรวมที่ผิด)", codes);
  const r = await w.req(1, nm(2));
  ok(!r.ok && r.code === "RATE_LIMITED" && typeof r.extra?.retryAfter === "number" && w.rows().length === 0, "ครั้งที่ 11 → RATE_LIMITED + retryAfter ไม่เกิดแถว", r);
  w.leave(1); await w.connect(1);
  ok(code(await w.req(1, nm(2))) === "RATE_LIMITED", "ออก-เข้าใหม่ก็ยังโดนจำกัด");
  clock += FRIEND_REQUEST_RATE.windowMs + 1;
  ok((await w.req(1, nm(2))).ok, "พ้นหนึ่งนาทีแล้วส่งได้อีก");
  const o = world(); await o.connect(1); await o.connect(2);
  for (let i = 0; i < 10; i++) await o.req(1, `NoSuch${i}`);
  ok((await o.req(2, nm(3))).ok, "จำกัดต่อผู้เล่น: คนอื่นไม่โดนผลกระทบ");
}

group("คำขอหมดอายุ 14 วัน: ล้างตอนอ่าน");
{
  const w = world(); await w.connect(1); await w.connect(2);
  w.befriend(2, 1, "pending", 2, clock - FRIEND_REQUEST_TTL_MS + 5000);
  const r1 = await w.run(1, { t: "friend_list" });
  ok(r1.ok && w.last(1)?.incoming.length === 1, "ยังไม่ครบ 14 วัน (เหลือ 5 วิ): เห็นคำขอ");
  clock += 6000;
  await w.run(1, { t: "friend_list" });
  ok(w.last(1)?.incoming.length === 0 && w.rows().length === 0, "ครบ 14 วัน: ตอนอ่านรายชื่อ แถวถูกลบจาก DB และไม่แสดง", w.rows());
  // ตอบรับคำขอที่หมดอายุ
  const x = world(); await x.connect(1); await x.connect(2);
  x.befriend(2, 1, "pending", 2, clock - FRIEND_REQUEST_TTL_MS - 1);
  ok(code(await x.run(1, { t: "friend_accept", id: uid(2) })) === "NO_REQUEST" && x.rows().length === 0, "ตอบรับคำขอที่หมดอายุไม่ได้ (และแถวถูกล้าง)");
  // ส่งใหม่ทับคำขอเก่าที่หมดอายุ
  const y = world(); await y.connect(1); await y.connect(2);
  y.befriend(1, 2, "pending", 1, clock - FRIEND_REQUEST_TTL_MS - 1);
  const rr = await y.req(1, nm(2));
  ok(rr.ok && y.rows().length === 1 && y.rows()[0].requester === uid(1), "คำขอเก่าที่หมดอายุไม่ขวางการส่งใหม่ (ไม่ใช่ ALREADY_SENT)", rr);
  const z = world(); await z.connect(1); await z.connect(2);
  z.befriend(2, 1, "pending", 2, clock - FRIEND_REQUEST_TTL_MS - 1);
  const zr = await z.req(1, nm(2));
  ok(zr.ok && z.rows()[0].requester === uid(1) && z.rows()[0].status === "pending", "คำขอหมดอายุจากอีกฝั่งไม่ถูกนับเป็น 'ส่งมาก่อน' (ไม่ auto-accept)", z.rows());
  const a = world(); await a.connect(1); a.befriend(1, 2, "accepted", 1, clock - FRIEND_REQUEST_TTL_MS * 3);
  await a.run(1, { t: "friend_list" });
  ok(a.rows().length === 1, "เพื่อนที่ accepted ไม่หมดอายุ");
}

group("พร้อมกัน: ล็อก + unique ของ DB ไม่ให้เกิดแถวซ้ำ/เกินเพดาน");
{
  const w = world(); await w.connect(1); await w.connect(2);
  const rs = await Promise.all([w.req(1, nm(2)), w.req(1, nm(2))]);
  ok(J(rs.map(code).sort()) === J(["ALREADY_SENT", "OK"]) && w.rows().length === 1, "สองคำขอเดียวกันพร้อมกัน → สำเร็จ 1 อีกอัน ALREADY_SENT แถวเดียว", rs.map(code));
  const x = world(); await x.connect(1); await x.connect(2);
  const rx = await Promise.all([x.req(1, nm(2)), x.req(2, nm(1))]);
  ok(x.rows().length === 1 && x.rows()[0].status === "accepted" && rx.every((r) => r.ok), "ส่งหากันพร้อมกัน → แถวเดียว accepted ทั้งคู่ OK", [x.rows(), rx.map(code)]);
  const y = world({ characters: 80 }); await y.connect(1); await y.connect(2); await y.connect(3);
  for (let i = 10; i < 10 + 49; i++) y.befriend(1, i);
  y.befriend(2, 1, "pending", 2); y.befriend(3, 1, "pending", 3);
  const ry = await Promise.all([y.run(1, { t: "friend_accept", id: uid(2) }), y.run(1, { t: "friend_accept", id: uid(3) })]);
  ok(J(ry.map(code).sort()) === J(["FRIEND_LIMIT", "OK"]) && y.rows().filter((r) => r.status === "accepted").length === 50, "รับพร้อมกันตอนมี 49 → ได้แค่คนเดียว ไม่เกิน 50", [ry.map(code), y.rows().length]);
  const z = world(); await z.connect(1); await z.connect(2);
  await z.req(1, nm(2));
  const rz = await Promise.all([z.run(2, { t: "friend_accept", id: uid(1) }), z.run(2, { t: "friend_decline", id: uid(1) }), z.run(1, { t: "friend_remove", id: uid(2) })]);
  ok(z.rows().length <= 1 && rz.filter((r) => r.ok).length >= 1, "accept/decline/remove ชนกัน: สถานะสุดท้ายสอดคล้อง ไม่ล้ม", [rz.map(code), z.rows()]);
}

group("สถานะ: เรียงออนไลน์ก่อน · แมพเห็นเฉพาะเพื่อน · ไม่เปิดเผยคนนอก");
{
  const w = world(); await w.connect(1);
  w.befriend(1, 2); w.befriend(1, 3); w.befriend(1, 4); w.befriend(1, 12); w.befriend(7, 1, "pending", 7);   // P12 ออฟไลน์ แต่ชื่อเรียงก่อน P2 (ไว้จับการเรียงที่ไม่ดูสถานะออนไลน์)
  w.online(3, "thung-na", 40); w.online(2, "ban-pak-ao", 9); w.online(9, "ban-pak-ao");   // 9 เป็นคนแปลกหน้าที่ออนไลน์
  classes.set(uid(3), "muay");
  await w.run(1, { t: "friend_list" });
  const s = w.last(1)!;
  ok(J(s.friends.map((f) => f.name)) === J([nm(2), nm(3), nm(12), nm(4)]) && J(s.friends.map((f) => f.online)) === J([true, true, false, false]), "ออนไลน์ก่อน (P2,P3) แล้วออฟไลน์ (P12,P4) เรียงชื่อในแต่ละกลุ่ม", s.friends);
  const f3 = s.friends.find((f) => f.id === uid(3))!, f4 = s.friends.find((f) => f.id === uid(4))!;
  ok(f3.map === "thung-na" && f3.level === 40 && f3.cls === "muay", "เพื่อนออนไลน์: แมพ/เลเวลสด/อาชีพ");
  ok(f4.map === null && f4.level === 5 + 4 && !("cls" in f4), "เพื่อนออฟไลน์: ไม่มีแมพ · เลเวลจาก DB · ไม่มีอาชีพ (ไม่มีข้อมูล)");
  ok(!J(s).includes(uid(9)) && !J(s).includes(nm(9)), "คนแปลกหน้าที่ออนไลน์อยู่ ไม่โผล่ในสถานะ");
  ok(s.incoming.length === 1 && J(Object.keys(s.incoming[0]).sort()) === J(["at", "id", "level", "name"]), "คำขอที่เข้ามาเห็นแค่ id/ชื่อ/เลเวล/เวลา (ไม่มีแมพ/ออนไลน์)", s.incoming[0]);
  ok(s.max === 50 && s.outgoingMax === 20, "ส่งเพดานให้ client แสดงผล");
  w.befriend(1, 5, "pending", 1); w.online(5, "ban-pak-ao");
  await w.run(1, { t: "friend_list" });
  ok(J(Object.keys(w.last(1)!.outgoing[0]).sort()) === J(["at", "id", "level", "name"]), "คำขอที่ส่งออก (ยังไม่ accepted) ไม่เปิดเผยแมพ/ออนไลน์ของอีกฝั่ง");
}

group("presence: เพื่อนเข้า/ออก/ย้ายแมพ → เพื่อนที่ออนไลน์เห็นทันที ไม่ส่งซ้ำ ไม่ส่งถึงคนนอก");
{
  const w = world(); await w.connect(1);
  w.befriend(1, 2); w.befriend(3, 4); await w.run(1, { t: "friend_list" });
  w.inbox.clear();
  const c = await w.connect(2, "ban-pak-ao");
  ok(c.some((o) => o.to === uid(1) && o.msg.t === "friend_state" && (o.msg as { state: FriendState }).state.friends[0].online === true), "เพื่อนเข้าเกม → 1 ได้ friend_state ว่าออนไลน์");
  ok(c.every((o) => o.to === uid(1) || o.to === uid(2)), "ข้อความไปแค่เจ้าตัวกับเพื่อน (ไม่ถึง P3/P4 ที่ไม่เกี่ยว)", c.map((o) => o.to));
  ok(w.eng.onPresence(uid(2)).length === 0, "presence ที่ไม่มีอะไรเปลี่ยน → ไม่ส่งซ้ำ");
  players.set(uid(2), { userId: uid(2), name: nm(2), level: 6, map: "thung-na" });
  const mv = w.deliver(w.eng.onPresence(uid(2)));
  ok(mv.length === 1 && mv[0].to === uid(1) && (mv[0].msg as { state: FriendState }).state.friends[0].map === "thung-na", "ย้ายแมพ → เพื่อนเห็นแมพใหม่ (เฉพาะที่เปลี่ยน)");
  players.set(uid(2), { userId: uid(2), name: nm(2), level: 6, map: null });
  ok((w.eng.onPresence(uid(2))[0].msg as { state: FriendState }).state.friends[0].map === null, "ระหว่างวาป (map null) → แมพว่าง");
  const off = w.leave(2);
  ok(off.length === 1 && off[0].to === uid(1) && (off[0].msg as { state: FriendState }).state.friends[0].online === false && (off[0].msg as { state: FriendState }).state.friends[0].map === null, "เพื่อนออก → 1 เห็นออฟไลน์ ไม่มีแมพ");
  ok(w.eng.onDisconnect(uid(2)).length === 0, "ออกซ้ำไม่ส่งซ้ำ");
}

group("ลบตัวละคร/บัญชี: แถวไม่ค้าง");
{
  const w = world(); await w.connect(1);
  w.befriend(1, 2); w.befriend(3, 1, "pending", 3); w.befriend(2, 3);
  ok(w.rows().length === 3, "เตรียม 3 แถว");
  w.db.prepare("DELETE FROM characters WHERE user_id = ?").run(uid(2));
  ok(w.rows().length === 1 && w.rows()[0].a_id === uid(1) && w.rows()[0].b_id === uid(3), "ลบตัวละคร P2 → ทุกแถวที่มี P2 หายอัตโนมัติ (ON DELETE CASCADE)", w.rows());
  w.db.prepare("DELETE FROM characters WHERE user_id = ?").run(uid(1));
  ok(w.rows().length === 0, "ลบ P1 → แถวหายหมด");
  const o = world({ fk: false }); await o.connect(1);   // กรณี foreign key ปิด (เช่น เครื่องมือแก้ฐานข้อมูลตรง ๆ) → ล้างตอนอ่าน
  o.befriend(1, 2); o.befriend(3, 1, "pending", 3);
  o.db.prepare("DELETE FROM characters WHERE user_id = ?").run(uid(2));
  ok(o.rows().length === 2, "(fk ปิด) แถวกำพร้าค้างอยู่ก่อนอ่าน");
  await o.run(1, { t: "friend_list" });
  ok(o.rows().length === 1 && o.last(1)?.friends.length === 0 && o.last(1)?.incoming.length === 1, "(fk ปิด) ตอนอ่านรายชื่อ แถวกำพร้าถูกล้าง เหลือแต่ของจริง", o.rows());
}

group("migration 0019: additive + ข้อบังคับของตาราง");
{
  const w = world();
  const after = (w.q<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table'")).map((r) => r.name).sort();
  ok(J(after.filter((n) => !w.before.includes(n))) === J(["friendships"]) && w.before.every((n) => after.includes(n)), "เพิ่มตารางใหม่ตารางเดียว (friendships) ไม่ลบตารางเดิม", after);
  ok(!/^\s*(ALTER|DROP|UPDATE|DELETE|INSERT|PRAGMA|REPLACE)\b/im.test(MIG_FRIENDS.replace(/--[^\n]*/g, "")), "ไฟล์ migration มีแต่ CREATE (ไม่แก้/ลบข้อมูลเดิม)");
  const ins = (a: string, b: string, r: string, s = "pending") => { try { w.db.prepare("INSERT INTO friendships (a_id, b_id, requester, status, created_at) VALUES (?, ?, ?, ?, 0)").run(a, b, r, s); return true; } catch { return false; } };
  ok(ins(uid(1), uid(2), uid(1)), "แถวถูกต้องเข้าได้");
  ok(!ins(uid(1), uid(2), uid(2)), "คู่เดียวกันซ้ำไม่ได้ (PRIMARY KEY)");
  ok(!ins(uid(4), uid(3), uid(3)), "ไม่ normalize (a > b) ไม่ได้ (CHECK a_id < b_id)");
  ok(!ins(uid(3), uid(4), uid(9)), "ผู้ส่งไม่ใช่สมาชิกของคู่ไม่ได้ (CHECK requester)");
  ok(!ins(uid(3), uid(4), uid(3), "weird"), "สถานะนอก pending/accepted ไม่ได้");
  ok(!ins(uid(3), "u9999", uid(3)), "อ้างตัวละครที่ไม่มีไม่ได้ (FOREIGN KEY)");
  const idx = w.q<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = 'friendships'").map((r) => r.name);
  ok(["idx_friendships_b", "idx_friendships_requester", "idx_friendships_created"].every((n) => idx.includes(n)), "มี index ครบ", idx);
}

group("ข้อความจาก client: ขนาด/ชนิดจำกัด ไม่เชื่อ id");
{
  let calls = 0;
  const spy = (d1: FriendsDb): FriendStore => new Proxy(createFriendStore(d1), { get: (t, p) => (typeof (t as never)[p] === "function" ? (...a: unknown[]) => { calls++; return ((t as never)[p] as (...x: unknown[]) => unknown)(...a); } : (t as never)[p]) });
  const w = world({ store: spy }); await w.connect(1); calls = 0;
  for (const m of [{ t: "friend_accept" }, { t: "friend_accept", id: 5 }, { t: "friend_accept", id: "" }, { t: "friend_accept", id: "x".repeat(65) }, { t: "friend_decline", id: null }, { t: "friend_remove", id: ["a"] }, { t: "friend_remove", id: { a: 1 } }, { t: "friend_unknown" }, { t: undefined }]) {
    const r = await w.eng.handle(uid(1), m as never);
    ok(!r.ok && r.code === "BAD_REQUEST", `ข้อความผิดรูป ${J(m)} → BAD_REQUEST`, r);
  }
  ok(calls === 0, "ข้อความผิดรูปไม่แตะ DB", calls);
  ok(code(await w.run(1, { t: "friend_accept", id: uid(1) })) === "SELF" && code(await w.run(1, { t: "friend_decline", id: uid(1) })) === "SELF", "id ตัวเอง → SELF");
  ok(code(await w.run(1, { t: "friend_accept", id: "ไม่มีรหัสนี้" })) === "NO_REQUEST", "id ที่ไม่มีจริง → NO_REQUEST (ไม่ล้ม)");
  ok(code(await w.run(1, { t: "friend_request", name: nm(2), id: uid(7), from: uid(7) })) === "OK" && w.rows()[0].requester === uid(1), "field แปลก ๆ ถูกเมิน: ผู้ส่งเป็น socket เสมอ");
}

group("D1 ล้มกลางทาง: ตอบ BUSY ไม่ทำให้ระบบล้ม");
{
  const boom = (d1: FriendsDb): FriendStore => { const s = createFriendStore(d1); return { ...s, insertPending: async () => { throw new Error("D1 down"); } }; };
  const w = world({ store: boom }); await w.connect(1);
  const r = await w.req(1, nm(2));
  ok(code(r) === "BUSY" && w.rows().length === 0, "เขียนไม่สำเร็จ → BUSY ไม่มีแถว", r);
  ok(code(await w.run(1, { t: "friend_list" })) === "OK", "ล้มครั้งเดียว ครั้งถัดไปใช้ได้ (ล็อกถูกปล่อย)");
}

group("isFriend (กระซิบโหมด \"เฉพาะเพื่อน\" ใช้ตารางจริง)");
{
  const w = world({ enabled: true });
  w.befriend(1, 2); w.befriend(1, 3, "pending", 1);
  await w.connect(1); await w.connect(2);
  ok(w.eng.isFriend(uid(1), uid(2)) && w.eng.isFriend(uid(2), uid(1)), "เพื่อนที่ยอมรับแล้ว (ต่ออยู่ทั้งสองฝั่ง) → true ทั้งสองทิศ");
  ok(!w.eng.isFriend(uid(1), uid(3)), "คำขอที่ยังรอ ไม่นับเป็นเพื่อน");
  ok(!w.eng.isFriend(uid(1), uid(5)) && !w.eng.isFriend(uid(7), uid(1)), "คนแปลกหน้า / ผู้ตรวจที่ยังไม่ได้ต่อ → false");
  await w.run(1, { t: "friend_remove", id: uid(2) });
  ok(!w.eng.isFriend(uid(1), uid(2)) && !w.eng.isFriend(uid(2), uid(1)), "ลบเพื่อนแล้ว → false ทันที");
  const off = world({ enabled: false });
  off.befriend(1, 2);
  ok(!off.eng.isFriend(uid(1), uid(2)), "สวิตช์ปิด → false เสมอ (เหมือนก่อนมีระบบเพื่อน)");
}

group("การต่อสาย ChatHub (ตรวจจากซอร์ส)");
{
  const hub = readFileSync(process.env.FRIENDS_HUB_SRC ?? "server/src/ChatHub.ts", "utf8");   // mutation runner ชี้ไปสำเนาที่แก้แล้วได้
  ok(/case "friend_list": case "friend_request": case "friend_accept": case "friend_decline": case "friend_remove": return this\.applyFriends\(uid, m\);/.test(hub), "ข้อความเพื่อนทั้ง 5 ชนิดเข้าทางเดียว applyFriends");
  ok(/applyFriends[\s\S]{0,200}this\.friends\.handle\(uid, m/.test(hub) && /code: r\.code/.test(hub), "applyFriends ส่งผ่าน engine (ที่ตรวจสวิตช์) และตอบ friend_error");
  ok(/if \(this\.friends\.isEnabled\(\)\) this\.ctx\.waitUntil\(this\.friends\.onConnect/.test(hub), "โหลดรายชื่อตอนต่อ เฉพาะเมื่อสวิตช์เปิด");
  ok(!/case "friend_[a-z]+":[\s\S]{0,40}this\.env\.DB/.test(hub), "ChatHub ไม่แตะ DB ตรงในเส้นทางข้อความเพื่อน");
  ok(/case "party_invite": return this\.applyParty/.test(hub) && /case "chat_block":/.test(hub) && /case "chat_whisper_set":/.test(hub), "ข้อความเดิม (ปาตี้/บล็อก/กระซิบ) ยังอยู่ครบ");
  ok(/isFriend: \(a, b\) => this\.friends\.isFriend\(a, b\)/.test(hub) && !/isFriend: \(\) => false/.test(hub), "isFriend ของกระซิบต่อกับตารางเพื่อนจริง (FriendsEngine.isFriend · สวิตช์เพื่อนปิด = false เหมือนเดิม)");
}

console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
})();
