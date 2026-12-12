// เทสต์กันต่อ /chat ถี่ต่อบัญชี (429 ก่อนทำงาน) + ส่งจำนวนออนไลน์ไม่ถี่กว่า 1 ครั้ง/วิ (2026-11-05)
// รัน: node tools/run_ts.mjs tools/test_chat_connect_limit.ts
import { ChatHub, CHAT_CONNECT_MIN_MS, ONLINE_PUSH_MS } from "../server/src/ChatHub";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, i?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", n, i ?? ""); } };
const group = (n: string) => console.log("•", n);

// สภาพแวดล้อม Workers แบบย่อ: WebSocketPair + Response 101 (Node ไม่รับสถานะ 101)
class FakeWs { sent: string[] = []; on: Record<string, () => void> = {}; accept() {} send(d: string) { this.sent.push(d); } close() { this.on.close?.(); } addEventListener(k: string, f: () => void) { this.on[k] = f; } }
(globalThis as Record<string, unknown>).WebSocketPair = function () { return { 0: new FakeWs(), 1: new FakeWs() }; };
const RealResponse = Response;
(globalThis as Record<string, unknown>).Response = class extends RealResponse { constructor(b?: BodyInit | null, init?: ResponseInit & { webSocket?: unknown }) { const s = init?.status === 101 ? 200 : init?.status; super(b, { ...init, status: s }); if (init?.status === 101) Object.defineProperty(this, "status", { value: 101 }); } };

let loads = 0;
const stmt = (): any => ({ bind: () => stmt(), first: async () => { loads++; return null; }, all: async () => { loads++; return { results: [] }; }, run: async () => ({}) });
const ctx = { storage: { get: async () => undefined, put: async () => {}, getAlarm: async () => null, setAlarm: async () => {} }, blockConcurrencyWhile: (fn: () => Promise<void>) => fn(), getWebSockets: () => [], waitUntil: () => {} };
const hub = new ChatHub(ctx as never, { DB: { prepare: () => stmt(), batch: async () => [] } } as never) as unknown as Record<string, any>;
const req = (uid: string) => new Request("http://x/chat", { headers: { "X-Chat-User": JSON.stringify({ userId: uid, name: uid, level: 1 }) } });

group("ต่อ /chat ถี่");
let now = 5_000_000;
const realNow = Date.now;
Date.now = () => now;
const st = async (uid: string) => { try { return (await hub.fetch(req(uid))).status; } catch (e) { return `err:${String(e).slice(0, 60)}`; } };
const s1 = await st("A");
ok(s1 === 101, "ครั้งแรก = ต่อได้", s1);
await new Promise((r) => setTimeout(r, 30));   // งานเบื้องหลังของการต่อครั้งแรกเสร็จก่อน
const before = loads;
const s2 = await st("A");
ok(s2 === 429 && loads === before, "ต่อซ้ำภายใน 2 วิ = 429 ไม่โหลดอะไร", { s2, loads: loads - before });
ok(await st("B") === 101, "บัญชีอื่นไม่โดน");
now += CHAT_CONNECT_MIN_MS;
ok(await st("A") === 101, "ครบ 2 วิ = ต่อได้");

group("ส่งจำนวนออนไลน์ไม่ถี่");
const a = hub.socks.get("A") as FakeWs, b = hub.socks.get("B") as FakeWs;
now += 10_000;
const cnt = (w: FakeWs) => w.sent.filter((d) => d.includes('"chat_online"')).length;
const a0 = cnt(a), b0 = cnt(b);
for (let i = 0; i < 50; i++) hub.pushOnline();
ok(cnt(a) - a0 === 1 && cnt(b) - b0 === 1, "50 ครั้งติดกัน = ส่งทันที 1 ครั้ง", [cnt(a) - a0, cnt(b) - b0]);
ok(!!hub.onlineTimer, "ที่เหลือรวมเป็น 1 ครั้งตอนครบเวลา");
Date.now = realNow;
hub.onlineAt = Date.now();
clearTimeout(hub.onlineTimer); hub.onlineTimer = null;
hub.pushOnline(); hub.pushOnline();
await new Promise((r) => setTimeout(r, ONLINE_PUSH_MS + 100));
ok(cnt(a) - a0 === 2, "ครบเวลาแล้วส่งรอบรวม 1 ครั้ง", cnt(a) - a0);

console.log(`\nผล: ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
