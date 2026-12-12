// เทสต์หน้าต่างดันเจี้ยนแพ็กใหม่ (2026-11-03): ตารางรางวัลจริง · ล็อบบี้เท่านั้น · ออกจากล็อบบี้ = ยุบห้อง · ห้องได้ทีละ 1 · สถิติ/อันดับรายสัปดาห์
// รัน: node tools/run_ts.mjs tools/test_dungeon_ui2.ts
import { addPlayer, makeRoom, sleep, type R } from "./status_harness";
import { getMap } from "../shared/map";
import { ITEMS } from "../shared/items";
import { DG_REWARDS, DG_MONEY, rollDgReward } from "../shared/dungeonRewards";
import { DUNGEON_DEFS, dungeonTier, DUNGEON_RUNS_LIMITED, DUNGEON_DAILY_RUNS } from "../shared/dungeon";
import { MOBS } from "../shared/game";
import { BOSS_CFGS } from "../shared/bossSkills";
import { dgStatsSummary, fmtClear, parseDgStats, recordDgClear, type DgStats } from "../shared/dungeonStats";
import { parseLog } from "../shared/quests";
import { DgRankBoard } from "../server/src/dgRank";
import { DgRoomEngine, cleanRoomName, type DgRoomDeps } from "../server/src/dgRoomEngine";
import type { PartyResult } from "../server/src/chat/party";

let pass = 0, fail = 0;
const ok = (c: boolean, name: string, info?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", name, info ?? ""); } };

// ---------- 1) ตารางรางวัล ----------
{
  const all = Object.values(DG_REWARDS).flatMap((t) => Object.values(t).flat());
  ok(all.every((r) => r.item === DG_MONEY || !!ITEMS[r.item]), "ทุกรายการในตารางรางวัลเป็นไอเทมที่มีจริง", all.filter((r) => r.item !== DG_MONEY && !ITEMS[r.item]));
  ok(["mirror", "tiger"].every((d) => ["easy", "normal", "hard", "hell"].every((k) => (DG_REWARDS[d][k]?.length ?? 0) <= 8)), "ทุกระดับไม่เกิน 8 ช่อง (grid 4×2)");
  const hi = rollDgReward("mirror", "hell", () => 0.999);   // สุ่มไม่ติดเลย = ได้เฉพาะของแน่นอน
  ok(hi.money === 70_000 && hi.items.length === 1 && hi.items[0].item === "mat_enh_b" && hi.items[0].count === 15, "มายานรก: แน่นอน 70,000 เบี้ย + แก่นเสริมแกร่ง 15", hi);
  const lo = rollDgReward("mirror", "hell", () => 0);   // ติดทุกอย่าง
  ok(lo.items.map((x) => x.item).sort().join() === ["mat_enh_b", "stone_red", "charm_protect_cb", "reroll_lock_cb", "charm_luck_cb", "reroll_line_cb"].sort().join(), "rng=0 ได้ของโอกาสครบทุกชิ้น (การ์ดบอสยังไม่มีในเกม ไม่แจก)", lo);
  const tn = rollDgReward("tiger", "normal", () => 0.999);
  ok(tn.money === 12_000 && tn.items.some((x) => x.item === "mat_enh_a" && x.count === 5), "เสือปกติ: 12,000 เบี้ย + เหล็กกล้า 5", tn);
  ok(rollDgReward("tiger", "easy", () => 0.999).money === 5_000 && rollDgReward("tiger", "hell", () => 0.999).money === 50_000, "เสือง่าย 5,000 / นรก 50,000");
  // ค่าที่ขอบ: rng*100 < pct → 2.99% ติดหินแดงเสือง่าย (3%) · 3.0% ไม่ติด
  const seq = (v: number[]) => { let i = 0; return () => v[i++] ?? 0.999; };
  ok(rollDgReward("tiger", "easy", seq([0.0299])).items.some((x) => x.item === "stone_red"), "หินแดงเสือง่าย: 2.99 < 3 ติด");
  ok(!rollDgReward("tiger", "easy", seq([0.03])).items.some((x) => x.item === "stone_red"), "หินแดงเสือง่าย: 3.00 ไม่ติด");
  let s = 12345; const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
  let red = 0, rerow = 0; const N = 20000;
  for (let i = 0; i < N; i++) { const r = rollDgReward("mirror", "easy", rnd); if (r.items.some((x) => x.item === "stone_red")) red++; if (r.items.some((x) => x.item === "reroll_line_cb")) rerow++; }
  ok(Math.abs(red / N - 0.05) < 0.008 && Math.abs(rerow / N - 0.25) < 0.015, "สุ่มแยกต่อรายการ: มายาง่าย หินแดง ~5% รีแถว ~25%", { red: red / N, rerow: rerow / N });
}

// ---------- 2) ระดับ/เลเวลเข้า ----------
{
  ok(DUNGEON_DEFS.mirror.tiers.map((t) => `${t.key}:${t.minLevel}`).join() === "easy:30,normal:80,hard:130,hell:180", "ถ้ำกระจกมายา 4 ระดับ Lv.30/80/130/180");
  ok(DUNGEON_DEFS.tiger.tiers.map((t) => t.minLevel).join() === "50,100,150,200", "เสือ 4 ระดับ Lv.50/100/150/200");
  ok(DUNGEON_DEFS.mirror.tiers.every((t) => !!MOBS[t.mob]?.bossFight), "บอสถ้ำกระจกทุกระดับมีใน MOBS");
  ok(dungeonTier(DUNGEON_DEFS.mirror, "hell").mob === "mirror_boss", "มายานรก = บอสเดิม (mirror_boss)");
  const hp = (k: string) => BOSS_CFGS[k].forms.reduce((a, f) => a + f.hp, 0);
  ok(hp("mirror_easy") < hp("mirror_normal") && hp("mirror_normal") < hp("mirror_hard") && hp("mirror_hard") < hp("mirror"), "เลือดบอสมายาเพิ่มตามระดับ", [hp("mirror_easy"), hp("mirror_normal"), hp("mirror_hard"), hp("mirror")]);
  ok(MOBS.mirror_boss_easy.maxHp === BOSS_CFGS.mirror_easy.forms[0].hp && MOBS.mirror_boss_easy.level === 30, "มายาง่าย: เลือดร่างแรกตรงชุดบอส · Lv.30");
  ok(DUNGEON_DAILY_RUNS === 3, "สิทธิ์วันละ 3 ครั้ง (เปิดจำกัด)");
}

// ---------- 3) ห้อง: ห้องได้ทีละ 1 · คำขอ · ออกจากล็อบบี้ = ยุบห้อง ----------
function fakeParty() {
  const parties = new Map<string, { leader: string; members: string[] }>(), of = new Map<string, string>();
  let seq = 0;
  const okR = (u: string): PartyResult => ({ ok: true, out: [], affected: [u] });
  return {
    partyIdOf: (u: string) => of.get(u) ?? null,
    leaderOf: (u: string) => { const p = parties.get(of.get(u) ?? ""); return p ? p.leader : null; },
    membersOf: (u: string) => { const p = parties.get(of.get(u) ?? ""); return p ? [...p.members] : null; },
    sizeOf: (pid: string) => parties.get(pid)?.members.length ?? 0,
    exists: (pid: string) => parties.has(pid),
    create: (u: string): PartyResult => { if (of.has(u)) return { ok: false, code: "ALREADY_IN_PARTY" }; const id = `p${++seq}`; parties.set(id, { leader: u, members: [u] }); of.set(u, id); return okR(u); },
    forceJoin: (u: string, pid: string): PartyResult => { const p = parties.get(pid); if (!p) return { ok: false, code: "NOT_FOUND" }; if (of.has(u)) return { ok: false, code: "ALREADY_IN_PARTY" }; p.members.push(u); of.set(u, pid); return okR(u); },
    leave: (u: string): PartyResult => { const pid = of.get(u); const p = parties.get(pid ?? ""); if (!p || !pid) return { ok: false, code: "NOT_IN_PARTY" }; p.members = p.members.filter((x) => x !== u); of.delete(u); if (!p.members.length) parties.delete(pid); else if (p.leader === u) p.leader = p.members[0]; return okR(u); },
    setRestricted: () => {},
  };
}
{
  const party = fakeParty();
  const info: Record<string, { name: string; level: number; cls: string }> = { a: { name: "เอ", level: 120, cls: "muay" }, b: { name: "บี", level: 120, cls: "gun" }, c: { name: "ซี", level: 60, cls: "mage" }, d: { name: "ดี", level: 150, cls: "shaman" } };
  const deps: DgRoomDeps = { party, apply: () => {}, info: (u) => info[u], online: () => true, isFriend: () => false, sameGuild: (x, y) => (x === "a" && y === "d") || (x === "d" && y === "a"), isBad: (t) => t.includes("คำหยาบ"), now: () => Date.now(), rnd: () => 0.5 };   // สุ่มรหัสซ้ำตลอด = ทดสอบว่าไม่วนไม่จบ
  const E = new DgRoomEngine(deps);
  ok(cleanRoomName("  ห้อง\u0000ทดสอบ‮   ยาว  ") === "ห้องทดสอบ ยาว" && [...cleanRoomName("ก".repeat(50))].length === 30, "ชื่อห้อง: ตัดอักขระควบคุม/ช่องว่าง ไม่เกิน 30 ตัว");
  ok(!E.create("a", { name: "มีคำหยาบ", dg: "tiger", tier: "easy" }).ok, "ชื่อห้องคำหยาบ = สร้างไม่ได้ (กรองที่ server)");
  ok(!E.create("c", { dg: "tiger", tier: "normal" }).ok, "เลเวลไม่ถึงระดับ (60 < 100) = สร้างห้องไม่ได้");
  const r1 = E.create("a", { name: "", dg: "tiger", tier: "easy", min: 999, want: ["mage", "bogus"], priv: "ทุกคน", auto: false });
  ok(r1.ok, "สร้างห้องได้", r1);
  const meta = E.info("a").room;
  ok(meta?.name === "เจ้าพยัคฆ์ยันต์ทอง ง่าย" && meta.min === 120 && meta.want?.join() === "mage" && meta.auto === false, "ชื่อว่าง = ชื่อดัน+ระดับ · เลเวลขั้นต่ำไม่เกินเลเวลตัวเอง · อาชีพกรองเฉพาะที่มีจริง", meta);
  const r2 = E.create("a", { dg: "mirror", tier: "easy" });
  ok(!r2.ok && /มีห้องแล้ว/.test(r2.text ?? ""), "มีห้องได้ทีละ 1 ห้อง", r2);
  ok(E.create("b", { dg: "mirror", tier: "easy", auto: true }).ok, "อีกคนสร้างห้องได้");
  const codeA = E.info("a").room!.code, codeB = E.info("b").room!.code;
  const j = E.join("a", codeB);
  ok(!j.ok && /มีห้องแล้ว/.test(j.text), "ระหว่างมีห้อง ขอเข้าห้องอื่นไม่ได้", j);
  ok(!E.join("c", codeA).ok, "เลเวลไม่ถึงเลเวลขั้นต่ำห้อง = ขอเข้าไม่ได้");
  const rq = E.join("d", codeA);
  ok(rq.ok && E.info("a").reqs.some((x) => x.id === "d") && E.list("d").find((x) => x.id === codeA)?.req === true, "ห้องรอยืนยัน: ส่งคำขอ (หัวหน้าเห็นคำขอ · ผู้ขอเห็นปุ่มยกเลิก)", rq);
  ok(E.list("a").find((x) => x.id === codeA)?.mine === true, "ห้องตัวเองอยู่ในรายการ (ปุ่มยุบห้อง)");
  E.join("d", codeB);   // ห้อง B รับทันที → เข้าเลย · คำขอเดิมหาย
  ok(party.partyIdOf("d") === party.partyIdOf("b") && !E.info("a").reqs.length, "ห้องรับทันที = เข้าเลย · คำขอห้องเดิมถูกยกเลิก (ทีละห้อง)");
  // ออกจากล็อบบี้: หัวหน้า B ยุบห้อง (ปาร์ตี้ยังอยู่) · คำขอที่ค้างถึงห้องนั้นหาย
  info.e = { name: "อี", level: 130, cls: "twinblade" };
  const fx = E.create("e", { dg: "mirror", tier: "hard", auto: false });
  ok(fx.ok, "ห้อง e สร้างได้", fx);
  const codeE = E.info("e").room!.code;
  info.f = { name: "เอฟ", level: 140, cls: "muay" };
  E.join("f", codeE);
  ok(E.info("e").reqs.length === 1, "f ส่งคำขอเข้าห้อง e");
  E.lobbyLeft("e");
  ok(!E.info("e").room && !E.list("f").some((x) => x.id === codeE) && E.info("f").myReq === null, "หัวหน้าออกจากล็อบบี้ = ห้องยุบ + คำขอถึงห้องนั้นหาย");
  E.join("f", codeA); E.lobbyLeft("f");
  ok(!E.info("a").reqs.some((x) => x.id === "f"), "ผู้ขอออกจากล็อบบี้ = คำขอของตัวเองถูกยกเลิก");
  ok(party.partyIdOf("e") !== null, "ยุบห้อง ≠ ยุบปาร์ตี้");
  // ห้องเต็ม = หายจากรายการ · เฉพาะกิลด์
  E.answer("a", "zz", true);
  const g = E.create("d", { dg: "tiger", tier: "easy" });
  ok(!g.ok, "สมาชิกปาร์ตี้ (ไม่ใช่หัวหน้า) สร้างห้องไม่ได้", g);
  info.g = { name: "จี", level: 160, cls: "gun" };
  ok(E.create("g", { dg: "tiger", tier: "hard", priv: "กิลด์" }).ok, "ห้องเฉพาะกิลด์");
  const codeG = E.info("g").room!.code;
  ok(!E.list("f").some((x) => x.id === codeG) && !E.join("f", codeG).ok, "ห้องเฉพาะกิลด์: คนนอกกิลด์ไม่เห็น/เข้าไม่ได้");
  E.disband("g");
  ok(!E.info("g").room, "ยุบห้องเอง (ปุ่มยุบห้อง)");
  E.opened(party.partyIdOf("a"));
  ok(!E.info("a").room, "เริ่มดันแล้ว = ห้องหายจากรายการ");
}

// ---------- 4) MapRoom: ล็อบบี้เท่านั้น (ตรวจที่ server) + ออกจากล็อบบี้แจ้ง ChatHub ----------
{
  const calls: [string, unknown[]][] = [];
  const spy = new Proxy({}, { get: (_t, k) => async (...a: unknown[]) => { calls.push([String(k), a]); return k === "dgRankTop" ? { list: [], me: null } : { ok: true }; } });
  const outside = makeRoom(); outside.env.CHAT_HUB = { idFromName: () => "w", get: () => spy };
  const me = addPlayer(outside, "p1", { x: outside.map.spawn.x, y: outside.map.spawn.y, level: 150 });
  for (const msg of [{ t: "dg_room_create", form: { name: "x", dg: "tiger", tier: "easy", min: 50, priv: "ทุกคน" } }, { t: "dg_room_join", code: "1234" }, { t: "dungeon_enter", dg: "tiger", tier: "easy", solo: true }]) {
    me.log.length = 0; me.p.dgOpAt = 0;
    await me.send(msg);
    ok(me.log.some((x: R) => x.t === "notice" && /เฉพาะในล็อบบี้ดันเจี้ยน/.test(x.text)), `นอกล็อบบี้: ${msg.t} ถูกปฏิเสธที่ server`, me.log);
  }
  ok(!calls.some(([k]) => k === "dgRoomCreate" || k === "dgRoomJoin" || k === "dungeonOpen" || k === "towerLobby"), "นอกล็อบบี้: ไม่ส่งต่อ ChatHub เลย", calls.map((c) => c[0]));
  const lobby = makeRoom(); lobby.map = getMap("dungeon-lobby"); lobby.env.CHAT_HUB = { idFromName: () => "w", get: () => spy };
  const sp = lobby.map.spawn, q = addPlayer(lobby, "p2", { x: sp.x, y: sp.y, level: 150 });
  calls.length = 0;
  await q.send({ t: "dg_room_create", form: { name: "ห้อง", dg: "tiger", tier: "easy", min: 50, priv: "ทุกคน" } });
  await sleep(20);
  ok(calls.some(([k]) => k === "dgRoomCreate") && !q.log.some((x: R) => /เฉพาะในล็อบบี้/.test(x.text ?? "")), "ในล็อบบี้: สร้างห้องส่งต่อ ChatHub", calls.map((c) => c[0]));
  q.p.dgOpAt = 0; await q.send({ t: "dg_room_join", code: "1234" }); await sleep(20);
  ok(calls.some(([k]) => k === "dgRoomJoin"), "ในล็อบบี้: ขอเข้าห้องส่งต่อ ChatHub");
  calls.length = 0;
  lobby.chatLeft(q.p);
  ok(calls.some(([k, a]) => k === "dgLobbyLeft" && a[0] === q.p.userId), "ออกจากแมพล็อบบี้ (วาป/หลุด) → แจ้ง ChatHub ยุบห้อง/ยกเลิกคำขอ", calls.map((c) => c[0]));
  calls.length = 0;
  outside.chatLeft(me.p);
  ok(!calls.some(([k]) => k === "dgLobbyLeft"), "ออกจากแมพอื่น ไม่แตะห้องดันเจี้ยน");
  q.log.length = 0; q.p.dgStatAt = 0;
  await q.send({ t: "dg_stats", dg: "tiger" }); await sleep(20);
  const st = q.log.find((x: R) => x.t === "dg_stats");
  ok(st && st.left === DUNGEON_DAILY_RUNS && st.max === DUNGEON_DAILY_RUNS && Array.isArray(st.rows), "dg_stats: สิทธิ์วันนี้ + สถิติ", st);
}

// ---------- 5) สถิติ: บันทึกตอนเคลียร์ (เวลาวัดที่ server) + อันดับรายสัปดาห์ ----------
{
  const s: DgStats = { c: {} };
  ok(recordDgClear(s, "mirror", "easy", 170_000) && !recordDgClear(s, "mirror", "easy", 180_000) && recordDgClear(s, "mirror", "easy", 161_000), "เวลาดีที่สุดใหม่ = true เฉพาะเมื่อเร็วกว่า");
  recordDgClear(s, "tiger", "normal", 250_000);
  const sum = dgStatsSummary(s);
  ok(sum.total === 4 && sum.topTier === "normal" && sum.bestMs === 161_000 && s.c["mirror:easy"].n === 3, "สรุป: ครั้งรวม/ระดับสูงสุด/เวลาเร็วสุด", sum);
  ok(fmtClear(161_000) === "02:41" && fmtClear(3_725_000) === "1:02:05", "รูปแบบเวลา 02:41");
  const back = parseLog(JSON.parse(JSON.stringify({ active: {}, done: [], dgs: s }))).dgs;
  ok(back?.c["mirror:easy"]?.b === 161_000 && back.c["tiger:normal"].n === 1, "เก็บใน quests JSON แล้วอ่านกลับได้", back);
  ok(parseDgStats({ c: { "bad key!": { n: 5, b: 1 }, "mirror:easy": { n: -1, b: 3 } } })?.c && Object.keys(parseDgStats({ c: { "bad key!": { n: 5, b: 1 } } })!.c).length === 0, "ข้อมูลเสีย/คีย์แปลก ถูกทิ้ง");
  const B = new DgRankBoard(), now = Date.UTC(2026, 10, 3, 5);
  for (let i = 0; i < 8; i++) B.submit(`u${i}`, `ผู้เล่น${i}`, "mirror", "easy", 120_000 + i * 10_000, ["muay"], now);
  B.submit("u7", "ผู้เล่น7", "mirror", "hard", 300_000, ["muay"], now);   // ช้ากว่าเดิม = ไม่แทน
  B.submit("u0", "ผู้เล่น0", "tiger", "easy", 90_000, ["gun"], now);
  const t = B.top("mirror", "u7", now);
  ok(t.list.length === 5 && t.list[0].name === "ผู้เล่น0" && t.list[4].ms === 160_000 && t.me?.rank === 8 && t.me.ms === 190_000, "อันดับ: 5 อันดับแรก + อันดับตัวเอง (เก็บเวลาดีที่สุด)", t);
  ok(B.top("tiger", "u0", now).list.length === 1, "อันดับแยกต่อดัน");
  ok(B.top("mirror", "u0", now + 8 * 86_400_000).list.length === 0, "สัปดาห์ใหม่ = อันดับเริ่มใหม่");
  const B2 = new DgRankBoard(); B2.importState(JSON.parse(JSON.stringify(B.exportState())));
  ok(B2.top("mirror", "u7", now).me?.rank === 8, "บันทึก/โหลดอันดับ (storage)");

  // MapRoom: บอสตาย → นับสถิติ + ส่งอันดับ + รางวัลตามตาราง
  const calls: [string, unknown[]][] = [];
  const spy = new Proxy({}, { get: (_t, k) => async (...a: unknown[]) => { calls.push([String(k), a]); return undefined; } });
  const room = makeRoom(); room.env.CHAT_HUB = { idFromName: () => "w", get: () => spy };
  const p = addPlayer(room, "w1", { x: 5, y: 5, level: 120, cls: "muay" });
  const t0 = Date.now();
  room.dungeon = { inst: "t", done: false, endAt: 0, allDeadAt: 0, dmg: new Map(), prevHp: 0, leader: p.p.userId, members: [p.p.userId], ready: new Set(), goAt: t0 - 161_000, started: true, readySig: "", def: DUNGEON_DEFS.tiger, tier: dungeonTier(DUNGEON_DEFS.tiger, "easy") };
  const r = Math.random; Math.random = () => 0.999;   // ไม่ติดของโอกาส
  try { room.dungeonWin([p.p.userId], t0); } finally { Math.random = r; }
  const c = p.p.quests.dgs?.c?.["tiger:easy"];
  ok(c?.n === 1 && Math.abs(c.b - 161_000) < 50, "เคลียร์แล้วบันทึกครั้ง+เวลา (บอสเริ่ม → บอสตาย)", c);
  ok(p.p.money === 5_000, "เสือง่าย: ได้ 5,000 เบี้ยตามตาราง", p.p.money);
  ok(calls.some(([k, a]) => k === "dgRankSubmit" && a[2] === "tiger" && a[3] === "easy"), "ส่งเวลาเข้าอันดับรายสัปดาห์ (ChatHub)", calls.map((x) => x[0]));
  const end = p.log.find((x: R) => x.t === "dungeon_end");
  ok(end?.money === 5_000, "dungeon_end บอกเบี้ยตามตาราง", end);
  ok(DUNGEON_RUNS_LIMITED ? p.p.quests.dungeon?.runs === 1 : (p.p.quests.dungeon?.runs ?? 0) === 0, DUNGEON_RUNS_LIMITED ? "หักสิทธิ์วันนี้ 1 ครั้งเมื่อเคลียร์" : "ไม่จำกัดครั้ง: เคลียร์แล้วไม่หักสิทธิ์", p.p.quests.dungeon);
}

console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
