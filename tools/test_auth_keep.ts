// เทสต์ client/src/authKeep.ts (token ต่อใหม่/วาประหว่างแท็บซ่อน) ด้วย auth ปลอม — npx tsx tools/test_auth_keep.ts
import { createTokenSource, needsRefresh, REFRESH_AHEAD_MS, stillValid } from "../client/src/authKeep";
import { dropDelayMs, MAX_DROP_RETRIES } from "../client/src/warpFlow";
let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };

const NOW = 1_800_000_000_000;
type S = { access_token: string; expires_at: number; user: { id: string } };
const sess = (tok: string, uid: string, expInMs: number): S => ({ access_token: tok, expires_at: Math.floor((NOW + expInMs) / 1000), user: { id: uid } });
function fakeAuth(o: { get: () => Promise<S | null>; refresh: () => Promise<S | null> }) {
  const calls = { get: 0, refresh: 0 };
  let listener: ((e: string, s: S | null) => void) | null = null;
  const auth = {
    getSession: () => { calls.get++; return o.get().then((s) => ({ data: { session: s }, error: null })); },
    refreshSession: () => { calls.refresh++; return o.refresh().then((s) => ({ data: { session: s, user: s?.user ?? null }, error: null })); },
    onAuthStateChange: (cb: (e: string, s: S | null) => void) => { listener = cb; return { data: { subscription: { unsubscribe() {} } } }; },
  };
  return { auth: auth as never, calls, emit: (s: S) => listener?.("TOKEN_REFRESHED", s) };
}
const never = () => new Promise<S | null>(() => undefined);

console.log("• needsRefresh / stillValid");
ok(needsRefresh(Math.floor((NOW + REFRESH_AHEAD_MS - 1000) / 1000), NOW), "เหลือไม่ถึง 10 นาที = ต่ออายุ");
ok(!needsRefresh(Math.floor((NOW + 30 * 60_000) / 1000), NOW), "เหลือ 30 นาที = ยังไม่ต่อ");
ok(!stillValid(Math.floor((NOW - 1000) / 1000), NOW), "หมดอายุแล้ว = ใช้ไม่ได้");

console.log("• token()");
{
  const init = sess("T0", "me", -2 * 3600_000);   // token ตอนเริ่มเกม หมดไปนานแล้ว
  const f = fakeAuth({ get: async () => sess("T1", "me", 3000_000), refresh: async () => null });
  const src = createTokenSource(f.auth, init as never, 50, () => NOW);
  ok((await src.token()) === "T1" && f.calls.refresh === 0, "session ปัจจุบันใช้ได้ = ใช้เลย ไม่ต่ออายุซ้ำ");
}
{
  const f = fakeAuth({ get: async () => null, refresh: async () => sess("T2", "me", 3600_000) });
  const src = createTokenSource(f.auth, sess("T0", "me", -3600_000) as never, 50, () => NOW);
  ok((await src.token()) === "T2", "getSession ได้ null (ต่ออายุล้มชั่วคราว) = ลอง refreshSession อีกครั้ง");
}
{
  const f = fakeAuth({ get: never, refresh: never });
  const src = createTokenSource(f.auth, sess("T0", "me", -3600_000) as never, 30, () => NOW);
  f.emit(sess("T9", "me", 3600_000));
  ok((await src.token()) === "T9", "ค้างทั้งสองทาง = token ล่าสุดที่เคยเห็น (จาก TOKEN_REFRESHED) ไม่ใช่ token ตอนเริ่มเกม");
}
{
  const f = fakeAuth({ get: async () => sess("OTHER", "someone-else", 3600_000), refresh: async () => sess("OTHER2", "someone-else", 3600_000) });
  const src = createTokenSource(f.auth, sess("T0", "me", 600_000) as never, 50, () => NOW);
  const t = await src.token();
  ok(t === "T0" && f.calls.refresh === 0, "session ในเครื่องเป็นบัญชีอื่น = ไม่ใช้ ไม่ต่ออายุของเขา", { t, r: f.calls.refresh });
  f.emit(sess("X", "someone-else", 3600_000));
  ok(src.latest() === "T0", "TOKEN_REFRESHED ของบัญชีอื่นไม่ทับ token ของเรา");
}
console.log("• keepFresh()");
{
  const f = fakeAuth({ get: async () => sess("T1", "me", 5 * 60_000), refresh: async () => sess("T2", "me", 3600_000) });
  const src = createTokenSource(f.auth, sess("T0", "me", 0) as never, 50, () => NOW);
  await src.keepFresh();
  ok(f.calls.refresh === 1 && src.latest() === "T2", "เหลือ 5 นาที = ต่ออายุล่วงหน้า", f.calls);
}
{
  const f = fakeAuth({ get: async () => sess("T1", "me", 40 * 60_000), refresh: async () => sess("T2", "me", 3600_000) });
  const src = createTokenSource(f.auth, sess("T0", "me", 0) as never, 50, () => NOW);
  await Promise.all([src.keepFresh(), src.keepFresh()]);
  ok(f.calls.refresh === 0 && f.calls.get === 1, "เหลือ 40 นาที = ไม่ต่อ · เรียกซ้อนกัน = ทำครั้งเดียว", f.calls);
}
console.log("• warpFlow.dropDelayMs");
{
  let total = 0; for (let n = 1; n <= MAX_DROP_RETRIES; n++) total += dropDelayMs(n);
  ok(total > 60_000, "ต่อใหม่ครบทุกครั้งใช้เวลาเกินช่วงจำผลล้มของ supabase-js (60 วิ)", total);
  ok(dropDelayMs(1) === 800 && dropDelayMs(2) === 1600, "สองครั้งแรกเร็วเท่าเดิม");
}
console.log(`\nผ่าน ${pass} ข้อ ไม่ผ่าน ${fail} ข้อ`);
if (fail) process.exit(1);
