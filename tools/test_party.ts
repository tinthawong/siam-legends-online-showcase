// เทสต์หน่วยของปาตี้ (server/src/chat/party.ts + shared/partyExp.ts) รันด้วย: node tools/run_test_party.mjs  (--mutations = พิสูจน์ว่าเทสต์จับโค้ดที่ถูกแก้ผิดได้)
// ไม่ใช้ wrangler/ฐานข้อมูล
import { PartyEngine, type PartyDeps, type PartyOut, type PartyResult } from "../server/src/chat/party";
import { ChatEngine, type ItemSnap, type PlayerInfo } from "../server/src/chat/engine";
import { expGainMsg, partyExpPlan, type PartyCand } from "../shared/partyExp";
import { PARTY_DISCONNECT_GRACE_MS, PARTY_EXP_RANGE, PARTY_INVITE_RATE, PARTY_INVITE_TTL_MS, PARTY_MAX, partyExpShare } from "../shared/chatConfig";
import BADWORDS from "../server/data/chat_badwords.th.json";

let pass = 0, fail = 0;
const ok = (cond: boolean, name: string, info?: unknown) => { if (cond) pass++; else { fail++; console.log(`  ✗ ${name}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);

// ---- โลกจำลอง ----
let clock = 5_000_000;
const players = new Map<string, PlayerInfo>();
const blocks = new Set<string>();   // `${recipient}>${sender}`
const add = (id: string, name: string, level = 10, map: string | null = "ban_pak_ao") => { players.set(id, { userId: id, name, level, map }); return id; };
const deps: PartyDeps = {
  now: () => clock,
  player: (u) => players.get(u),
  byName: (n) => [...players.values()].find((p) => p.name.toLowerCase() === n.toLowerCase()),
  isBlocked: (r, s) => blocks.has(`${r}>${s}`),
};
const fresh = (opts: { enabled?: boolean } = {}) => { clock += 10 * 60_000; players.clear(); blocks.clear(); return new PartyEngine(deps, opts); };
const code = (r: PartyResult) => (r.ok ? "OK" : r.code);
const msgs = (r: PartyResult, to: string, t: string) => (r.ok ? r.out.filter((o: PartyOut) => o.to === to && o.msg.t === t).map((o) => o.msg as any) : []);
/** เชิญแล้วรับ (ทางลัดสร้างปาตี้) */
const join = (e: PartyEngine, from: string, to: string) => { const i = e.invite(from, players.get(to)!.name); const a = e.accept(to, from); return { i, a }; };

(async () => {
  group("เชิญ → รับ → ตั้งปาตี้");
  { const e = fresh(); add("a", "Alice"); add("b", "Bob");
    const r = e.invite("a", "bob");
    const inv = msgs(r, "b", "party_invited");
    ok(r.ok && inv.length === 1 && inv[0].from.id === "a" && inv[0].from.name === "Alice" && inv[0].ttlMs === PARTY_INVITE_TTL_MS, "เชิญ (ชื่อไม่สนตัวพิมพ์) → ผู้ถูกเชิญได้ party_invited ที่ server ใส่ตัวตนผู้เชิญ", r);
    ok(r.ok && r.out.length === 1 && r.affected.length === 0, "คำเชิญยังไม่ทำให้สมาชิกภาพเปลี่ยน");
    ok(e.membersOf("a") === null && e.membersOf("b") === null, "ยังไม่มีปาตี้ก่อนรับ");
    const rev0 = e.rev;
    const a = e.accept("b", "a");
    ok(a.ok && [...a.affected].sort().join() === "a,b", "รับแล้วทั้งสองเปลี่ยนสมาชิกภาพ", a);
    const st = msgs(a, "a", "party_state")[0], st2 = msgs(a, "b", "party_state")[0];
    ok(st?.party.leader === "a" && st.party.members.map((m: any) => m.id).join() === "a,b" && st2?.party.id === st.party.id, "หัวหน้า = ผู้เชิญ, ลำดับสมาชิก = ลำดับเข้า, ทั้งสองได้สถานะเดียวกัน", st);
    ok(st.party.members[0].name === "Alice" && st.party.members[1].online === true && st.party.members[0].level === 10, "สถานะมีชื่อ/เลเวล/ออนไลน์");
    ok(e.rev > rev0, "rev เพิ่มเมื่อสมาชิกภาพเปลี่ยน");
    ok(e.membersOf("a")!.join() === "a,b" && e.membersOf("b")!.join() === "a,b", "membersOf ตอบสมาชิกทั้งคู่");
    ok(code(e.accept("b", "a")) === "INVITE_EXPIRED", "คำเชิญใช้ได้ครั้งเดียว");
  }

  group("ข้อผิดพลาดพื้นฐาน");
  { const e = fresh(); add("a", "Alice"); add("b", "Bob");
    ok(code(e.invite("a", "ไม่มีคนนี้")) === "NOT_FOUND", "ชื่อที่ไม่ออนไลน์");
    ok(code(e.invite("a", "alice")) === "SELF", "เชิญตัวเอง");
    ok(code(e.invite("a", "  ")) === "BAD_REQUEST" && code(e.invite("a", 123)) === "BAD_REQUEST" && code(e.invite("a", null)) === "BAD_REQUEST", "ชื่อว่าง/ไม่ใช่ข้อความ");
    ok(code(e.invite("ghost", "Bob")) === "BAD_REQUEST", "ผู้ส่งที่ไม่มี session (ไม่ออนไลน์) ถูกปฏิเสธ — ตัวตนต้องมาจาก socket");
    ok(code(e.accept("b", 5)) === "BAD_REQUEST" && code(e.accept("b", "a")) === "INVITE_EXPIRED", "รับคำเชิญที่ไม่มี");
    ok(code(e.leave("a")) === "NOT_IN_PARTY" && code(e.kick("a", "b")) === "NOT_IN_PARTY" && code(e.transfer("a", "b")) === "NOT_IN_PARTY", "ยังไม่มีปาตี้ → ออก/ไล่/โอนไม่ได้");
  }

  group("คำเชิญค้าง / หมดอายุ 30 วิ");
  { const e = fresh(); add("a", "Alice"); add("b", "Bob");
    ok(code(e.invite("a", "Bob")) === "OK", "เชิญครั้งแรก");
    ok(code(e.invite("a", "Bob")) === "INVITE_PENDING", "คู่เดียวกันค้างได้หนึ่งใบ");
    clock += PARTY_INVITE_TTL_MS - 1;
    ok(code(e.invite("a", "Bob")) === "INVITE_PENDING", "ก่อนครบ 30 วิยังค้าง");
    clock += 1;
    ok(code(e.accept("b", "a")) === "INVITE_EXPIRED", "ครบ 30 วิ รับไม่ได้");
    ok(code(e.invite("a", "Bob")) === "OK", "หลังหมดอายุเชิญใหม่ได้");
    clock += PARTY_INVITE_TTL_MS; e.sweep();
    ok(!e.hasWork(), "sweep ล้างคำเชิญหมดอายุ (ไม่ค้างหน่วยความจำ/ตัวจับเวลาหยุดได้)");
    ok(code(e.invite("b", "Alice")) === "OK" && code(e.invite("a", "Bob")) === "OK", "คนละทิศทางไม่นับว่าซ้ำคู่");
    ok(code(e.decline("b", "a")) === "OK" && code(e.accept("b", "a")) === "INVITE_EXPIRED", "ปฏิเสธแล้วรับไม่ได้");
    ok(e.decline("b", "a").ok === false, "ปฏิเสธซ้ำ → ไม่มีคำเชิญ");
  }

  group("กันสแปมคำเชิญ");
  { const e = fresh(); add("a", "Alice");
    for (let i = 0; i < 8; i++) add(`t${i}`, `Target${i}`);
    const res: string[] = [];
    for (let i = 0; i < 7; i++) res.push(code(e.invite("a", `Target${i}`)));
    ok(res.slice(0, PARTY_INVITE_RATE.max).every((c) => c === "OK") && res[PARTY_INVITE_RATE.max] === "RATE_LIMITED", `เชิญได้ ${PARTY_INVITE_RATE.max} ครั้งต่อ ${PARTY_INVITE_RATE.windowMs / 1000} วิ ครั้งถัดไป RATE_LIMITED`, res);
    const rl: any = e.invite("a", "Target7");
    ok(!rl.ok && rl.extra.retryAfter > 0 && rl.extra.retryAfter <= PARTY_INVITE_RATE.windowMs, "บอก retryAfter", rl);
    clock += PARTY_INVITE_RATE.windowMs;
    ok(code(e.invite("a", "Target7")) === "OK", "พ้นช่วงเวลาแล้วเชิญได้อีก");
    const e2 = fresh(); add("a", "Alice"); add("b", "Bob");
    for (let i = 0; i < PARTY_INVITE_RATE.max; i++) e2.invite("a", "ไม่มีคนนี้" + i);
    ok(code(e2.invite("a", "Bob")) === "RATE_LIMITED", "ความพยายามที่ล้มเหลว (เดาชื่อ) ก็นับในอัตรา");
  }

  group("บล็อก / ไม่รับคำเชิญ");
  { const e = fresh(); add("a", "Alice"); add("b", "Bob");
    blocks.add("b>a");
    ok(code(e.invite("a", "Bob")) === "INVITE_REFUSED", "ผู้ถูกบล็อกเชิญไม่ได้");
    blocks.delete("b>a");
    ok(code(e.invite("a", "Bob")) === "OK", "เลิกบล็อกแล้วเชิญได้");
    blocks.add("b>a");
    ok(code(e.accept("b", "a")) === "INVITE_REFUSED", "บล็อกหลังถูกเชิญ → รับไม่ได้");
    blocks.clear();
    ok(e.setAcceptInvites("b", false).ok && !e.acceptsInvites("b"), "ตั้งไม่รับคำเชิญ");
    ok(code(e.invite("a", "Bob")) === "INVITE_REFUSED", "ไม่รับคำเชิญ → รหัสเดียวกับถูกบล็อก (ไม่บอกเหตุ)");
    e.setAcceptInvites("b", true);
    ok(code(e.invite("a", "Bob")) === "OK", "เปิดรับแล้วเชิญได้");
    ok(code(e.setAcceptInvites("b", "yes" as any)) === "BAD_REQUEST", "ค่าที่ไม่ใช่ boolean ถูกปฏิเสธ");
    e.setAcceptInvites("b", false); e.onDisconnect("b");
    ok(e.acceptsInvites("b"), "ตัวเลือกอยู่แค่ตอนเชื่อมต่อ (ไม่บันทึก)");
  }

  group("ขนาดปาตี้ / สิทธิ์หัวหน้า");
  { const e = fresh(); add("a", "Alice"); add("b", "Bob"); add("c", "Cat"); add("d", "Dan"); add("e", "Eve"); add("f", "Fay");
    join(e, "a", "b"); join(e, "a", "c"); join(e, "a", "d");
    ok(e.membersOf("a")!.length === PARTY_MAX && PARTY_MAX === 4, "ปาตี้เต็ม 4 คน");
    ok(code(e.invite("a", "Eve")) === "PARTY_FULL", "เต็มแล้วเชิญไม่ได้");
    ok(code(e.invite("b", "Eve")) === "NOT_LEADER", "สมาชิกที่ไม่ใช่หัวหน้าเชิญไม่ได้");
    ok(code(e.invite("a", "Bob")) === "PARTY_FULL", "เต็มแล้ว เชิญแม้เป้าหมายอยู่ปาตี้เดียวกัน → PARTY_FULL");
    const t3 = fresh(); add("a", "Alice"); add("b", "Bob"); add("c", "Cat"); join(t3, "a", "b");
    ok(code(t3.invite("a", "Bob")) === "TARGET_IN_PARTY", "เชิญคนที่อยู่ปาตี้แล้ว");
    ok(code(e.accept("e", "a")) === "INVITE_EXPIRED", "ไม่มีคำเชิญ");
    const g = fresh(); add("a", "Alice"); add("b", "Bob"); add("c", "Cat"); add("d", "Dan"); add("e", "Eve");
    join(g, "a", "b");
    g.invite("a", "Cat"); g.invite("a", "Dan"); g.invite("a", "Eve");
    ok(code(g.accept("c", "a")) === "OK" && code(g.accept("d", "a")) === "OK", "ค้างหลายใบ รับได้จนเต็ม");
    ok(code(g.accept("e", "a")) === "PARTY_FULL", "คำเชิญที่ค้างอยู่ รับตอนเต็มแล้ว → PARTY_FULL");
    ok(g.membersOf("e") === null, "ผู้ที่รับไม่สำเร็จไม่ได้เข้าปาตี้");
    const h = fresh(); add("a", "Alice"); add("b", "Bob"); add("c", "Cat"); add("d", "Dan");
    h.invite("a", "Cat"); join(h, "b", "d"); h.invite("b", "Cat");
    ok(code(h.accept("c", "a")) === "OK", "เข้าปาตี้ A");
    ok(code(h.invite("b", "Cat")) === "TARGET_IN_PARTY", "เชิญคนที่อยู่ปาตี้อื่น");
    const j = fresh(); add("a", "Alice"); add("b", "Bob"); add("c", "Cat");
    j.invite("a", "Cat"); j.invite("b", "Cat"); j.accept("c", "a");
    ok(code(j.accept("c", "b")) === "INVITE_EXPIRED", "เข้าปาตี้แล้ว คำเชิญใบอื่นที่ค้างถูกยกเลิก");
    // (ALREADY_IN_PARTY: ไม่มีทางถึงผ่านคำสั่งปกติ เพราะคำเชิญที่ค้างถูกล้างตอนเข้าปาตี้ — ด่านนี้เป็นด่านสำรอง)
    const k = fresh(); add("a", "Alice"); add("b", "Bob"); add("c", "Cat");
    join(k, "a", "b"); k.invite("a", "Cat"); k.transfer("a", "b");
    ok(code(k.accept("c", "a")) === "INVITE_EXPIRED", "ผู้เชิญไม่ใช่หัวหน้าแล้ว คำเชิญใช้ไม่ได้");
  }

  group("คนใหม่เข้าปาตี้ที่มีอยู่แล้ว: สมาชิกเดิมทุกคนถูกแจ้ง (บั๊ก EXP ไม่ขึ้นหลังเปลี่ยนปาตี้)");
  { const e = fresh(); add("a", "Alice"); add("b", "Bob"); add("c", "Cat"); add("d", "Dan");
    join(e, "a", "b"); join(e, "a", "c");
    const { i: inv, a: acc } = join(e, "a", "d"); ok(inv.ok, "เชิญสำเร็จ");
    ok(acc.ok && [...acc.affected].sort().join() === "a,b,c,d", "d เข้าปาตี้ที่มี a,b,c → ทั้ง 4 คนถูกแจ้ง (เดิมแจ้งแค่ d กับ a → b,c ได้ cache เก่าไม่มี d)", acc); }
  group("ออก / ยุบ / หัวหน้าออก");
  { const e = fresh(); add("a", "Alice"); add("b", "Bob"); add("c", "Cat"); add("d", "Dan");
    join(e, "a", "b"); join(e, "a", "c"); join(e, "a", "d");
    const r = e.leave("c");
    ok(r.ok && [...r.affected].sort().join() === "a,b,c,d" && msgs(r, "c", "party_state")[0].party === null, "สมาชิกออก → เจ้าตัวได้ party null และสมาชิกที่เหลือทุกคนถูกแจ้งสมาชิกภาพเปลี่ยน (cache แบ่ง EXP ต้องอัปเดตทุกคน)", r);
    ok(msgs(r, "a", "party_state")[0].party.members.map((m: any) => m.id).join() === "a,b,d", "คนที่เหลือได้รายชื่อใหม่");
    const r2 = e.leave("a");
    ok(msgs(r2, "b", "party_state")[0].party.leader === "b", "หัวหน้าออก → ส่งต่อคนที่เข้าก่อน (b)", msgs(r2, "b", "party_state")[0]);
    ok(e.membersOf("a") === null && e.membersOf("b")!.join() === "b,d", "หัวหน้าเก่าไม่อยู่แล้ว");
    const r3 = e.leave("d");
    ok(r3.ok && [...r3.affected].sort().join() === "b,d" && msgs(r3, "b", "party_state")[0].party === null && msgs(r3, "d", "party_state")[0].party === null, "เหลือ 1 คน → ยุบ ทั้งสองได้ null และสมาชิกภาพเปลี่ยนทั้งคู่", r3);
    ok(e.membersOf("b") === null && !e.hasWork(), "ยุบแล้วไม่ค้างสถานะ");
    ok(code(e.invite("b", "Dan")) === "OK", "อดีตหัวหน้าตั้งปาตี้ใหม่ได้");
    const f = fresh(); add("a", "Alice"); add("b", "Bob"); join(f, "a", "b");
    const rf = f.leave("a");
    ok(rf.ok && f.membersOf("b") === null && msgs(rf, "b", "party_state")[0].party === null, "หัวหน้าออกจากปาตี้ 2 คน → ยุบ");
  }

  group("ไล่ / โอนหัวหน้า");
  { const e = fresh(); add("a", "Alice"); add("b", "Bob"); add("c", "Cat"); add("z", "Zed");
    join(e, "a", "b"); join(e, "a", "c");
    ok(code(e.kick("b", "c")) === "NOT_LEADER", "สมาชิกไล่ไม่ได้");
    ok(code(e.kick("a", "a")) === "SELF", "ไล่ตัวเองไม่ได้");
    ok(code(e.kick("a", "z")) === "NOT_FOUND" && code(e.kick("a", 7)) === "BAD_REQUEST", "ไล่คนนอกปาตี้ / ค่าผิดชนิด");
    const k = e.kick("a", "c");
    ok(k.ok && [...k.affected].sort().join() === "a,b,c" && msgs(k, "c", "party_state")[0].party === null && msgs(k, "a", "party_state")[0].party.members.length === 2, "ไล่สำเร็จ (คนที่เหลือถูกแจ้งสมาชิกภาพเปลี่ยนด้วย)", k);
    ok(code(e.transfer("b", "a")) === "NOT_LEADER" && code(e.transfer("a", "a")) === "SELF" && code(e.transfer("a", "z")) === "NOT_FOUND", "โอนหัวหน้า: สิทธิ์/ตัวเอง/คนนอก");
    const t = e.transfer("a", "b");
    ok(t.ok && t.affected.length === 0 && msgs(t, "a", "party_state")[0].party.leader === "b" && e.leaderOf("a") === "b", "โอนสำเร็จ", t);
    ok(code(e.invite("a", "Zed")) === "NOT_LEADER" && code(e.invite("b", "Zed")) === "OK", "สิทธิ์เชิญตามหัวหน้าใหม่");
    const kk = e.kick("b", "a");
    ok(kk.ok && e.membersOf("b") === null, "ไล่จนเหลือคนเดียว → ยุบ");
  }

  group("หลุดการเชื่อมต่อ /chat เกิน 60 วิ");
  { const e = fresh(); add("a", "Alice"); add("b", "Bob"); add("c", "Cat");
    join(e, "a", "b"); join(e, "a", "c");
    const d = e.onDisconnect("b");
    ok(msgs(d, "a", "party_state")[0].party.members.find((m: any) => m.id === "b").online === false && d.ok && d.affected.length === 0, "หลุด → สมาชิกเห็น online=false (ยังไม่ถูกเอาออก)");
    clock += PARTY_DISCONNECT_GRACE_MS - 1; ok(e.sweep().ok && e.membersOf("b") !== null, "ยังไม่ครบ 60 วิ ยังอยู่ปาตี้");
    clock += 1;
    const s = e.sweep();
    ok(s.ok && s.affected.includes("b") && e.membersOf("b") === null && e.membersOf("a")!.join() === "a,c", "ครบ 60 วิ → เอาออก", s);
    ok(s.ok && msgs(s, "a", "party_state")[0].party.members.length === 2, "คนที่เหลือได้รายชื่อใหม่");
    const f = fresh(); add("a", "Alice"); add("b", "Bob"); join(f, "a", "b");
    f.onDisconnect("b"); clock += 30_000; const c = f.onConnect("b");
    ok(msgs(c, "b", "party_state")[0].party.members.find((m: any) => m.id === "b").online === true, "กลับมาใน 60 วิ → ออนไลน์ + ได้สถานะปาตี้ล่าสุด");
    clock += 60_000; f.sweep(); ok(f.membersOf("b") !== null, "กลับมาแล้วเวลานับใหม่ ไม่ถูกเอาออก");
    const g = fresh(); add("a", "Alice"); add("b", "Bob"); add("c", "Cat"); join(g, "a", "b"); join(g, "a", "c");
    g.onDisconnect("a"); clock += PARTY_DISCONNECT_GRACE_MS; g.sweep();
    ok(g.leaderOf("b") === "b" && g.membersOf("b")!.join() === "b,c", "หัวหน้าหลุดเกิน 60 วิ → ส่งต่อคนที่เข้าก่อน");
    const h = fresh(); add("a", "Alice"); add("b", "Bob"); join(h, "a", "b");
    h.onDisconnect("b"); clock += PARTY_DISCONNECT_GRACE_MS; h.sweep();
    ok(h.membersOf("a") === null, "เหลือคนเดียวหลังเอาคนหลุดออก → ยุบ");
    const i = fresh(); add("a", "Alice"); add("b", "Bob"); add("c", "Cat"); join(i, "a", "b"); join(i, "a", "c");
    i.onDisconnect("b"); clock += 40_000; i.onDisconnect("b"); clock += PARTY_DISCONNECT_GRACE_MS - 40_000; i.sweep();
    ok(i.membersOf("b") === null, "หลุดซ้ำไม่รีเซ็ตเวลา (เอาเวลาแรก)");
    const j = fresh(); add("a", "Alice"); add("b", "Bob"); j.invite("a", "Bob"); j.onDisconnect("a");
    ok(code(j.accept("b", "a")) === "INVITE_EXPIRED", "ผู้เชิญหลุด → คำเชิญเป็นโมฆะ");
  }

  group("HP สมาชิก (party_vitals)");
  { const e = fresh(); add("a", "Alice"); add("b", "Bob"); add("x", "Xan"); join(e, "a", "b");
    const r = e.vitals("a", 50, 100);
    ok(r.members!.join() === "a,b" && r.out.length === 1 && r.out[0].to === "b" && (r.out[0].msg as any).hp === 50 && (r.out[0].msg as any).id === "a", "ส่งให้สมาชิกคนอื่น ไม่ส่งกลับเจ้าตัว", r);
    ok(e.vitals("a", 50, 100).out.length === 0, "ค่าเดิมไม่ส่งซ้ำ");
    ok(e.vitals("a", 60, 100).out.length === 1, "เปลี่ยนแล้วส่ง");
    const c = e.vitals("a", 999, 100); ok((c.out[0].msg as any).hp === 100, "hp เกิน maxHp ถูกบีบ");
    const n = e.vitals("a", -5, 100); ok((n.out[0].msg as any).hp === 0, "hp ติดลบ → 0");
    ok(e.vitals("a", NaN, 100).out.length === 0 && e.vitals("a", 1, Infinity).out.length === 0 && e.vitals("a", "1" as any, 100).out.length === 0, "ค่าที่ไม่ใช่ตัวเลขถูกทิ้ง");
    const o = e.vitals("x", 10, 10);
    ok(o.members === null && o.out.length === 0, "คนนอกปาตี้รายงาน → ไม่ส่งใครเลย + บอก MapRoom ว่าไม่มีปาตี้ (ซ่อม cache)");
    players.get("a")!.level = 11; ok(e.vitals("a", 100, 100).out.length === 1, "เลเวลเปลี่ยนก็ส่ง");
    const st = e.onConnect("b"); const mem = (msgs(st, "b", "party_state")[0].party.members as any[]).find((m) => m.id === "a");
    ok(mem.hp === 100 && mem.maxHp === 100 && mem.level === 11, "party_state รวม HP ล่าสุดของสมาชิก", mem);
  }

  group("ปิดสวิตช์ (enabled=false)");
  { const e = fresh({ enabled: false }); add("a", "Alice"); add("b", "Bob");
    ok(code(e.invite("a", "Bob")) === "DISABLED" && code(e.accept("b", "a")) === "DISABLED", "คำสั่งตอบ DISABLED");
  }

  group("แชทปาตี้ (ต่อกับ ChatEngine)");
  { const pe = fresh(); add("a", "Alice"); add("b", "Bob"); add("c", "Cat"); add("d", "Dan"); add("e", "Eve");
    join(pe, "a", "b"); join(pe, "c", "d");
    const ce = new ChatEngine({
      now: () => clock, player: (u) => players.get(u), byName: (n) => [...players.values()].find((p) => p.name.toLowerCase() === n.toLowerCase()),
      online: () => [...players.values()], isFriend: () => false, partyId: (u) => pe.partyIdOf(u), membersOf: (ch, u) => (ch === "party" ? pe.membersOf(u) : null),
      verifyItems: async (): Promise<ItemSnap[] | null> => null, onSanction: () => {},
    }, { badWords: BADWORDS.words });
    const r: any = await ce.submit({ sender: "a", ch: "party", text: "ไปกัน" });
    ok(r.ok && [...r.deliver].sort().join() === "a,b", "ข้อความปาตี้ถึงเฉพาะสมาชิก", r);
    ok(r.ok && !r.deliver.includes("c") && !r.deliver.includes("e"), "คนนอกปาตี้ไม่ได้รับ");
    const o: any = await ce.submit({ sender: "e", ch: "party", text: "ขอเข้า" });
    ok(!o.ok && o.code === "CHANNEL_DISABLED", "ไม่อยู่ปาตี้ส่งช่องปาตี้ไม่ได้");
    clock += 2000; await ce.submit({ sender: "c", ch: "party", text: "ปาตี้สอง" });
    clock += 2000; const b: any = await ce.submit({ sender: "b", ch: "party", text: "ตอบ" });
    ok(b.ok && [...b.deliver].sort().join() === "a,b", "สองปาตี้ไม่ปนกัน");
    ce.setBlocks("a", ["b"]);
    clock += 2000; const bb: any = await ce.submit({ sender: "b", ch: "party", text: "บล็อกอยู่" });
    ok(bb.ok && !bb.deliver.includes("a"), "ผู้บล็อกไม่ได้รับข้อความปาตี้ของคนที่บล็อก");
    const rep = ce.report("b", r.line.id, "spam") as any;
    ok(rep.ok && rep.record.context.every((c: any) => c.from === "a" || c.from === "b"), "บริบทรายงานไม่ปนข้อความของปาตี้อื่น", rep);
    const cross = ce.report("c", r.line.id, "spam") as any;
    ok(!cross.ok, "คนนอกปาตี้รายงานข้อความปาตี้ไม่ได้ (ไม่เห็นข้อความ)", cross);
  }

  // ===================== สูตร EXP =====================
  group("สูตร partyExpShare");
  { ok(partyExpShare(100, 1) === 100 && partyExpShare(100, 0) === 100, "คนเดียว = เต็ม");
    ok(partyExpShare(100, 2) === 55, "2 คน: 100×1.1÷2 = 55", partyExpShare(100, 2));
    ok(partyExpShare(100, 3) === 40, "3 คน: 100×1.2÷3 = 40 (ไม่ตกเป็น 39 เพราะเศษทศนิยม)", partyExpShare(100, 3));
    ok(partyExpShare(100, 4) === 32, "4 คน: 100×1.3÷4 = 32.5 → 32 (ปัดลง)", partyExpShare(100, 4));
    ok(partyExpShare(43, 2) === 23, "EXP 43 สองคน: 43×1.1÷2 = 23.65 → 23", partyExpShare(43, 2));
    ok(partyExpShare(0, 3) === 0, "EXP 0 = 0");
  }

  group("ใครเข้าเกณฑ์ (partyExpPlan)");
  { const mob = { x: 50, y: 50 };
    const P = (userId: string, x: number, y: number, party: string[] | null, dead = false): PartyCand => ({ userId, x, y, dead, party });
    const team = ["k", "m1", "m2", "m3"];
    { const L = (userId: string, level: number): PartyCand => ({ userId, x: 50, y: 50, dead: false, level, party: ["a", "b", "c"] });
      const k = L("a", 40), room = [k, L("b", 30), L("c", 1)];
      const p = partyExpPlan(100, k, room, mob);
      ok(p.sharers.join() === "a,b", "เลเวล 40 ตี: เลเวล 30 (ห่าง 10) ได้ · เลเวล 1 (ห่าง 39) ไม่ได้", p);
      const k2 = L("c", 1), p2 = partyExpPlan(100, k2, room, mob);
      ok(p2.sharers.join() === "c" && p2.each === 100, "เลเวล 1 ตี: คนเลเวลสูงไม่ได้ · ได้เต็มคนเดียว", p2);
      const k3 = L("a", 40), p3 = partyExpPlan(100, k3, [k3, L("b", 19)], mob);
      ok(p3.sharers.join() === "a", "ห่าง 21 เลเวล = ไม่ได้ (เพดาน 20 · 2026-10-31)", p3); }
    { const k = P("k", 50, 50, team), room = [k, P("m1", 55, 50, team), P("m2", 45, 45, team), P("m3", 60, 60, team)];
      const p = partyExpPlan(100, k, room, mob);
      ok(p.sharers.join() === "k,m1,m2,m3" && p.each === 32, "4 คนอยู่ในระยะ → หาร 4 (กองกลาง ×1.3)", p); }
    { const k = P("k", 50, 50, team), room = [k, P("m1", 70, 50, team), P("m2", 71, 50, team), P("m3", 50, 30, team)];
      const p = partyExpPlan(100, k, room, mob);
      ok(p.sharers.join() === "k,m1,m2,m3" && PARTY_EXP_RANGE === Infinity, "ทั้งแมพ: ไกลแค่ไหนก็ได้ (2026-10-26)", p);
      ok(p.each === partyExpShare(100, 4), "คนไกลนับในตัวหาร/โบนัสด้วย", p); }
    { const k = P("k", 50, 50, team), room = [k, P("m1", 70, 70, team)];
      ok(partyExpPlan(100, k, room, mob).sharers.length === 2, "ทแยง 20,20 = ห่าง 20 ช่อง (cheb) นับ"); }
    { const k = P("k", 50, 50, team), room = [k, P("m1", 51, 50, team, true), P("m2", 52, 50, team)];
      const p = partyExpPlan(100, k, room, mob);
      ok(!p.sharers.includes("m1") && p.sharers.includes("m2") && p.each === 55, "สมาชิกที่ตายแล้วไม่ได้และไม่ถูกนับ", p); }
    { const k = P("k", 50, 50, team), room = [k, P("m1", 51, 50, team)];   // m2,m3 อยู่แมพอื่น (ห้องนี้ไม่มี)
      const p = partyExpPlan(100, k, room, mob);
      ok(p.sharers.join() === "k,m1" && p.each === 55, "สมาชิกคนละแมพไม่ได้และไม่ถูกนับ", p); }
    { const k = P("k", 50, 50, team), room = [k, P("m1", 51, 50, null), P("m2", 51, 51, ["m2"])];
      const p = partyExpPlan(100, k, room, mob);
      ok(p.sharers.join() === "k" && p.each === 100, "ฝั่งเขาไม่เห็นว่าอยู่ปาตี้เดียวกัน → ไม่ได้", p); }
    { const k = P("k", 50, 50, ["k", "m1"]), room = [k, P("m1", 51, 50, ["k", "m1"]), P("stranger", 51, 51, null), P("other", 52, 52, ["other", "x"])];
      const p = partyExpPlan(100, k, room, mob);
      ok(p.sharers.join() === "k,m1", "คนแปลกหน้า/ปาตี้อื่นในแมพเดียวกันไม่ได้", p); }
    { const k = P("k", 50, 50, ["k", "m1"]), room = [k, P("m1", 51, 50, ["k", "m1"]), P("s", 52, 50, ["s", "k"])];   // s อ้างว่าอยู่กับ k แต่รายชื่อของผู้ฆ่า (ที่ hub ยืนยัน) ไม่มี s
      const p = partyExpPlan(100, k, room, mob);
      ok(p.sharers.join() === "k,m1", "รายชื่อสมาชิกของผู้ฆ่าเป็นตัวตัดสิน (cache ฝั่งอื่นอ้างเองไม่ได้)", p); }
    { const k = P("k", 10, 10, ["k", "m1"]), room = [k, P("m1", 80, 80, ["k", "m1"])];
      const p = partyExpPlan(100, k, room, mob);
      ok(p.sharers.join() === "k,m1" && p.each === 55, "สมาชิกอยู่อีกมุมแมพก็ได้ส่วนแบ่ง (ทั้งแมพ)", p); }
    { const k = P("k", 50, 50, ["k"]); ok(partyExpPlan(100, k, [k], mob).each === 100, "ปาตี้ที่มีสมาชิกคนเดียว = ได้เต็ม"); }
  }

  group("ผู้เล่นนอกปาตี้ได้ EXP เท่าเดิมทุกประการ");
  { const mob = { x: 50, y: 50 };
    const solo: PartyCand = { userId: "solo", x: 50, y: 50, dead: false, party: null };
    const bystander: PartyCand[] = [
      { userId: "p1", x: 50, y: 51, dead: false, party: ["p1", "p2"] }, { userId: "p2", x: 50, y: 52, dead: false, party: ["p1", "p2"] },
    ];
    let same = true, onlySelf = true;
    for (let exp = 0; exp <= 5000; exp++) {
      const a = partyExpPlan(exp, solo, [solo, ...bystander], mob), b = partyExpPlan(exp, solo, [solo], mob);
      if (a.each !== exp || b.each !== exp) same = false;
      if (a.sharers.join() !== "solo" || b.sharers.join() !== "solo") onlySelf = false;
    }
    ok(same, "killer ไม่มีปาตี้: each === EXP เดิม ทุกค่า 0..5000 (แม้มีปาตี้อื่นอยู่ข้าง ๆ)");
    ok(onlySelf, "killer ไม่มีปาตี้: ผู้ได้ส่วนแบ่งมีแต่ตัวเอง");
    const empty: PartyCand = { ...solo, party: [] };
    ok(partyExpPlan(77, empty, [empty], mob).each === 77, "party ว่าง = ไม่มีปาตี้");
  }

  group("exp_gain: ส่ง party เฉพาะตอนแบ่งจริง");
  { const mob = { x: 50, y: 50 };
    const P = (userId: string, x: number, party: string[] | null, dead = false): PartyCand => ({ userId, x, y: 50, dead, party });
    const team = ["k", "m1", "m2"];
    // เหมือน MapRoom.killMob: n = จำนวนผู้ได้ส่วนแบ่ง · ผู้ที่ไม่ได้ส่วนแบ่งไม่มีข้อความเลย
    const msgFor = (killer: PartyCand, room: PartyCand[], who: PartyCand) => { const pl = partyExpPlan(100, killer, room, mob); return pl.sharers.includes(who.userId) ? expGainMsg(pl.each, 10, 100, 3, pl.sharers.length) : null; };
    const k = P("k", 50, team), m1 = P("m1", 51, team), m2 = P("m2", 52, team);
    const a = msgFor(k, [k, m1, m2], m1) as any;
    ok(a && a.party?.n === 3 && a.amount === 40, "ปาตี้ 3 คนอยู่ในระยะ: ทุกคนได้ party.n = 3 (และ amount = ส่วนแบ่ง)", a);
    const far = P("m2", 99, team);
    const b = msgFor(k, [k, m1, far], k) as any;
    ok(b.party?.n === 3 && msgFor(k, [k, m1, far], far) !== null, "คนไกลในแมพเดียวกันได้ส่วนแบ่ง n = 3", b);
    const dead = P("m1", 51, team, true);
    ok((msgFor(k, [k, dead, m2], k) as any).party.n === 2, "คนตายไม่นับใน n");
    const solo = P("s", 50, null);
    const c = msgFor(solo, [solo, m1], solo) as any;
    ok(!("party" in c) && JSON.stringify(c) === JSON.stringify({ t: "exp_gain", amount: 100, exp: 10, expNext: 100, level: 3 }), "ไม่อยู่ปาตี้: ไม่มี key party และ JSON เหมือนเดิมทุกไบต์", JSON.stringify(c));
    const lone = P("k", 50, team), alone = msgFor(lone, [lone], lone) as any;
    ok(!("party" in alone), "อยู่ปาตี้แต่ไม่มีใครเข้าเกณฑ์ (n=1) → ไม่มี party");
    ok(JSON.stringify(expGainMsg(5, 1, 2, 3)) === '{"t":"exp_gain","amount":5,"exp":1,"expNext":2,"level":3}' && !("party" in expGainMsg(5, 1, 2, 3, 1)), "เควส/ที่มาอื่น (ไม่ส่ง n) ไม่มี party");
  }

  group("ปาร์ตี้ต้องขอเข้า (ไม่รับอัตโนมัติ): ขอ → หัวหน้ารับ/ปฏิเสธ · หมดอายุ");
  { const e = fresh(); add("a", "Alice", 50); add("b", "Bob", 52); add("c", "Cara", 51);
    const st = msgs(e.create("a", { approve: true, loot: "killer" }), "a", "party_state")[0].party;
    ok(st.settings.approve === true && st.settings.loot === "killer" && e.settingsOf("a")?.loot === "killer", "สร้างแบบต้องขอเข้า + ของเป็นของผู้ฆ่า");
    ok(msgs(e.list("b"), "b", "party_list")[0].parties[0].approve === true, "รายการบอกว่าต้องขอเข้า");
    const rq = e.join("b", st.id);
    ok(rq.ok && msgs(rq, "b", "party_requested").length === 1 && msgs(rq, "a", "party_request")[0]?.from.name === "Bob" && e.membersOf("b") === null, "กดขอเข้า: ผู้ขอได้ party_requested · หัวหน้าได้ party_request · ยังไม่เข้า", rq);
    ok(msgs(rq, "a", "party_state")[0].party.requests.length === 1, "หัวหน้าเห็นคำขอในสถานะปาร์ตี้");
    ok(code(e.join("b", st.id)) === "REQUEST_PENDING" && msgs(e.list("b"), "b", "party_list")[0].parties[0].requested === true, "ขอซ้ำไม่ได้ · รายการบอกว่าส่งคำขอแล้ว");
    ok(code(e.requestAnswer("b", "b", true)) === "NOT_IN_PARTY", "คนนอกปาร์ตี้รับคำขอไม่ได้");
    const acc = e.requestAnswer("a", "b", true);
    ok(acc.ok && e.membersOf("a")?.join() === "a,b" && [...acc.affected].sort().join() === "a,b", "หัวหน้ารับ = เข้าปาร์ตี้", acc);
    e.join("c", st.id);
    const dec = e.requestAnswer("a", "c", false);
    ok(dec.ok && e.membersOf("c") === null && msgs(dec, "a", "party_state")[0].party.requests.length === 0, "หัวหน้าปฏิเสธ = ไม่เข้า คำขอหายจากรายการ");
    ok(code(e.requestAnswer("a", "c", true)) === "REQUEST_EXPIRED", "คำขอที่ตอบแล้วรับซ้ำไม่ได้");
    e.join("c", st.id); clock += 61_000;
    ok(code(e.requestAnswer("a", "c", true)) === "REQUEST_EXPIRED", "คำขอเกิน 60 วิ หมดอายุ");
  }

  group("ปาตี้เปิดรับ: สร้าง · ช่วงเลเวล · ค้นหา · เข้าร่วม");
  { const e = fresh(); add("a", "Alice", 67); add("b", "Bob", 77); add("c", "Cara", 78); add("d", "Dan", 57); add("e", "Eve", 56); add("f", "Fay", 70);
    const c = e.create("a");
    const st = msgs(c, "a", "party_state")[0];
    ok(c.ok && st?.party.open === true && st.party.members.length === 1 && st.party.leader === "a", "สร้างปาตี้คนเดียวได้ (เปิดรับ)", c);
    ok(st.party.range.min === 1 && st.party.range.max === 9999 && st.party.settings?.approve === false && st.party.settings?.loot === "random", "ค่าเริ่มต้น: ทุกเลเวล · รับอัตโนมัติ · แบ่งของเท่ากัน (ต้นแบบ 2026-10-19)", st.party);
    ok(code(e.create("a")) === "ALREADY_IN_PARTY", "มีปาตี้แล้วสร้างซ้ำไม่ได้");
    const l = e.list("b");
    const items = msgs(l, "b", "party_list")[0]?.parties ?? [];
    ok(l.ok && items.length === 1 && items[0].leaderName === "Alice" && items[0].canJoin === true && items[0].size === 1 && items[0].approve === false && items[0].leaderId === "a", "ค้นหา: เห็นปาตี้เปิดรับ + เข้าได้", items);
    ok(msgs(e.list("c"), "c", "party_list")[0].parties[0].canJoin === true, "เลเวล 78 (ห่างหัวหน้า 11) เข้าได้ (แค่ไม่แชร์ EXP) — ไม่ล็อกช่วง ±10 แล้ว");
    const j = e.join("b", st.party.id);
    ok(j.ok && [...j.affected].sort().join() === "a,b" && msgs(j, "a", "party_state")[0].party.members.length === 2, "เลเวล 77 เข้าได้ ทั้งสองได้สถานะใหม่", j);
    ok(code(e.join("c", st.party.id)) === "OK", "เลเวล 78 เข้าได้");
    // หัวหน้าตั้งช่วงเลเวล 60–75
    ok(code(e.setSettings("b", { lvMin: 60 })) === "NOT_LEADER", "เฉพาะหัวหน้าแก้ค่าตั้ง");
    const ss = e.setSettings("a", { lvMin: 60, lvMax: 75 });
    ok(ss.ok && msgs(ss, "a", "party_state")[0].party.range.min === 60 && msgs(ss, "a", "party_state")[0].party.range.max === 75 && [...ss.affected].sort().join() === "a,b,c", "หัวหน้าตั้งช่วง 60–75 · MapRoom ของทุกคนได้รู้ (affected)", ss);
    ok(code(e.join("e", st.party.id)) === "LEVEL_RANGE" && msgs(e.list("e"), "e", "party_list")[0].parties[0].canJoin === false, "เลเวล 56 ต่ำกว่าที่หัวหน้าตั้ง = Lv ไม่ถึง");
    ok(code(e.join("f", st.party.id)) === "OK", "เลเวล 70 อยู่ในช่วง เข้าได้");
    ok(code(e.join("b", st.party.id)) === "ALREADY_IN_PARTY", "อยู่ปาตี้แล้วเข้าซ้ำไม่ได้");
    ok(code(e.setOpen("b", false)) === "NOT_LEADER" && code(e.setOpen("a", false)) === "OK", "เฉพาะหัวหน้าปิดรับได้");
    add("g", "Gus", 70);
    ok(code(e.join("g", st.party.id)) === "NOT_OPEN", "ปิดรับแล้วเข้าไม่ได้");
    ok((msgs(e.list("g"), "g", "party_list")[0]?.parties ?? []).length === 0, "ปิดรับแล้วไม่ขึ้นในรายการค้นหา");
  }
  { const e = fresh(); add("a", "Alice", 50); add("b", "Bob", 52); add("c", "Cara", 51); add("d", "Dan", 50); add("x", "Xan", 50);
    const st = msgs(e.create("a"), "a", "party_state")[0].party;
    e.join("b", st.id); e.join("c", st.id); e.join("d", st.id);
    ok(code(e.join("x", st.id)) === "PARTY_FULL", "ปาตี้เต็ม 4 คนเข้าไม่ได้");
    ok((msgs(e.list("x"), "x", "party_list")[0]?.parties ?? []).length === 0, "ปาตี้เต็มไม่ขึ้นในรายการ");
  }
  { const e = fresh(); add("a", "Alice", 50); add("b", "Bob", 50);
    e.create("a");
    const r = e.setOpen("a", false);
    ok(r.ok && msgs(r, "a", "party_state")[0].party?.open === false && e.membersOf("a")?.length === 1, "หัวหน้าคนเดียวเลิกลงประกาศ = ปาร์ตี้ยังอยู่ (ยุบด้วยปุ่มยุบปาร์ตี้)");
    ok(e.leave("a").ok && e.membersOf("a") === null, "ยุบปาร์ตี้ (ออกคนเดียว) ได้");
    const e2 = fresh(); add("a", "Alice", 50); add("b", "Bob", 50);
    const p2 = msgs(e2.create("a"), "a", "party_state")[0].party;
    e2.join("b", p2.id);
    const lv = e2.leave("b");
    ok(lv.ok && e2.membersOf("a")!.join() === "a", "ปาตี้เปิดรับ: สมาชิกออกจนเหลือหัวหน้าคนเดียว ปาตี้ยังอยู่ (ยังรับคนได้)");
    ok(msgs(e2.list("b"), "b", "party_list")[0].parties.length === 1, "ยังขึ้นในรายการค้นหา");
    const lv2 = e2.leave("a");
    ok(lv2.ok && e2.membersOf("a") === null && msgs(e2.list("b"), "b", "party_list")[0].parties.length === 0, "หัวหน้าออกคนสุดท้าย = ยุบ");
    const e3 = fresh(); add("a", "Alice", 50); add("b", "Bob", 50); join(e3, "a", "b");
    e3.leave("b");
    ok(e3.membersOf("a") === null, "ปาตี้จากคำเชิญ: เหลือคนเดียว = ยุบเหมือนเดิม");
    ok(code(e3.join("b", "P999")) === "NOT_FOUND", "id ปาตี้ไม่มี → NOT_FOUND");
    const e4 = fresh(); add("a", "Alice", 50); add("b", "Bob", 50);
    const p4 = msgs(e4.create("a"), "a", "party_state")[0].party;
    blocks.add("a>b");
    ok(code(e4.join("b", p4.id)) === "INVITE_REFUSED" && (msgs(e4.list("b"), "b", "party_list")[0]?.parties ?? []).length === 0, "หัวหน้าบล็อกคนนี้ไว้ = เข้า/เห็นปาตี้ไม่ได้");
  }

  group("เก็บ/คืนปาตี้ (รอด deploy · รีสตาร์ต ChatHub)");
{
  const e = fresh(); add("a", "Alice"); add("b", "Bob"); add("c", "Cat"); join(e, "a", "b"); join(e, "a", "c");
  const solo = fresh(); add("s", "Solo"); solo.create("s");
  const snap = JSON.parse(JSON.stringify(e.exportState()));
  const r = fresh(); r.importState(snap);
  ok(r.membersOf("a")!.join() === "a,b,c" && r.leaderOf("b") === "a" && r.partyIdOf("c") === e.partyIdOf("a"), "คืนปาตี้ครบ สมาชิกลำดับเดิม หัวหน้าเดิม");
  clock += PARTY_DISCONNECT_GRACE_MS - 1; r.sweep();
  ok(r.membersOf("a") !== null && r.membersOf("a")!.length === 3, "ยังอยู่ครบในช่วง grace หลังรีสตาร์ต");
  r.onConnect("a"); r.onConnect("b"); r.onConnect("c"); clock += PARTY_DISCONNECT_GRACE_MS * 3; r.sweep();
  ok(r.membersOf("a")!.length === 3, "ต่อ socket กลับมาทัน = ไม่หลุด");
  const r2 = fresh(); r2.importState(snap); r2.onConnect("a"); r2.onConnect("b"); clock += PARTY_DISCONNECT_GRACE_MS + 1; r2.sweep();
  ok(r2.membersOf("a")!.join() === "a,b", "คนที่ไม่กลับมาเกิน grace ถูกเอาออกตามปกติ");
  const r3 = fresh(); r3.importState(solo.exportState());
  ok(r3.membersOf("s")!.join() === "s" && r3.list("s").ok !== undefined, "ปาตี้เปิดรับคนเดียวก็คืนได้");
  const r4 = fresh(); r4.importState({ v: 1, seq: "x", parties: [{ id: "P1", leader: "z", members: ["a"] }, null, { id: 5 }] }); r4.importState(null); r4.importState("junk");
  ok(r4.membersOf("a") === null, "ข้อมูลเสีย/ผิดรูปแบบ = ทิ้ง ไม่ล้ม");
  const r5 = fresh(); r5.importState(snap); const nid = (() => { add("x", "X"); add("y", "Y"); join(r5, "x", "y"); return r5.partyIdOf("x"); })();
  ok(nid !== e.partyIdOf("a"), "เลขปาตี้ใหม่ไม่ชนกับที่คืนมา");
}
console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
  process.exit(fail ? 1 : 0);
})();
