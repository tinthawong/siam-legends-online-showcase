// เทสต์ตัวจำลอง VPS (vps/shim): ห้องดันเจี้ยนไป hub · คืนหน่วยความจำห้องที่ว่าง (sweepIdle) · socket ที่ไม่เคยได้ ws จริงแจ้งหลุด (abandon) (ตรวจบั๊ก 2026-11-15)
// รัน: node tools/run_ts.mjs tools/test_vps_shim_sweep.ts
import { DatabaseSync } from "node:sqlite";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);

process.env.CLUSTER_WORKERS = "4";   // ต้องตั้งก่อนโหลด cluster.ts (อ่านตอนโหลด)
const { ownerOf } = await import("../vps/shim/cluster");
const { DONamespace, NodeSocket } = await import("../vps/shim/runtime");

group("ownerOf: หอคอยอยู่ hub · ห้องดันเจี้ยนคงอยู่ w0 ตามเดิม (ย้ายไป hub รอผู้ใช้ตัดสินใจ 2026-11-16)");
ok(ownerOf("MAP_ROOM", "tower^k") === "hub", "tower^k → hub", ownerOf("MAP_ROOM", "tower^k"));
for (const n of ["mirror-dungeon^abc", "tiger-dungeon^x1", "puroi-boss^q", "chalawan-boss^z"]) ok(ownerOf("MAP_ROOM", n) === "w0", `${n} → w0`, ownerOf("MAP_ROOM", n));
ok(ownerOf("MAP_ROOM", "ban-pak-ao") === "w0" && ownerOf("MAP_ROOM", "ban-pak-ao~2") === "w1" && ownerOf("MAP_ROOM", "ban-pak-ao~6") === "w1", "ห้องปกติแบ่งตามช่องเหมือนเดิม");
ok(ownerOf("CHAT_HUB", "world") === "hub", "ChatHub อยู่ hub");

// ออบเจกต์ปลอม: busy = ยังไม่ว่าง · ctx ไว้รับ socket
class Fake {
  static closes: string[] = [];
  busy = false;
  constructor(public ctx: { acceptWebSocket(ws: unknown): void; getWebSockets(): unknown[] }, _env: unknown) {}
  canFree() { return !this.busy; }
  take(ws: unknown) { this.ctx.acceptWebSocket(ws); }
  webSocketClose(_ws: unknown, code: number) { Fake.closes.push(String(code)); }
}
const db = { raw: new DatabaseSync(":memory:") };
const ns = new DONamespace("MAP_ROOM_T", Fake as never, {}, db as never);
// ใช้ instance ภายใน (เหมือนโปรเซสเจ้าของห้อง)
const inst = (n: string) => (ns as unknown as { instance(n: string): { obj: Fake; usedAt: number; sockets: Set<unknown> } }).instance(n);

group("sweepIdle: คืนเฉพาะห้องที่ชื่อตรง + ว่างนานพอ");
const IDLE = 1000, t0 = Date.now();
inst("mirror-dungeon^a"); const rb = inst("mirror-dungeon^b"); rb.obj.busy = true; inst("ban-pak-ao");
ok(ns.sweepIdle((x) => x.includes("^"), IDLE, t0 + 10) === 0, "ยังไม่ถึงเวลาว่าง = ไม่คืน");
ok(ns.sweepIdle((x) => x.includes("^"), IDLE, t0 + IDLE + 50) === 1 && ns.size === 2, "ว่างนานพอ = คืน 1 ห้อง (ห้องที่ไม่ว่างและห้องปกติยังอยู่)", ns.stats());
ok(!ns.stats().some((r) => r.room === "mirror-dungeon^a") && ns.stats().some((r) => r.room === "mirror-dungeon^b"), "คืนห้องที่ว่าง · ห้องที่ยังมีคนอยู่ไม่โดน");
rb.obj.busy = false;
ok(ns.sweepIdle((x) => x.includes("^"), IDLE, t0 + IDLE + 100) === 0, "เพิ่งว่าง (รอบก่อนยังไม่ว่าง) = ยังไม่คืน");
ok(ns.sweepIdle((x) => x.includes("^"), IDLE, t0 + 2 * IDLE + 100) === 1 && ns.size === 1, "ว่างครบเวลาแล้ว = คืน", ns.stats());
{
  const i = inst("tower^s"); const s = new NodeSocket(); i.obj.take(s);
  ok(ns.sweepIdle((x) => x.includes("^"), IDLE, Date.now() + IDLE * 10) === 0, "ยังมี socket = ไม่คืน");
  s.abandon();
  await new Promise((r) => setTimeout(r, 20));
  ok(Fake.closes.includes("1006") && i.sockets.size === 0, "abandon: ห้องได้ webSocketClose 1006 และ socket ออกจากห้อง", { closes: Fake.closes, n: i.sockets.size });
  ok(s.readyState === 3, "abandon แล้ว readyState = ปิด");
  let threw = false; try { s.send("x"); } catch { threw = true; }
  ok(threw, "abandon แล้วส่งข้อความ = throw เหมือน socket ที่ปิดแล้ว");
  const before = Fake.closes.length; s.abandon();
  await new Promise((r) => setTimeout(r, 20));
  ok(Fake.closes.length === before, "abandon ซ้ำ = ไม่แจ้งซ้ำ");
  let closedLate = false;
  s.bind({ close: () => { closedLate = true; }, on: () => {} } as never);
  ok(closedLate, "ws จริงมาช้าหลัง abandon = ปิดทิ้ง");
}
{
  // ChatHub ใช้ accept()/addEventListener
  const s = new NodeSocket(); let got = "";
  s.accept(); s.addEventListener("close", (ev: { code: number }) => { got = String(ev.code); });
  s.abandon();
  ok(got === "1006", "abandon แบบ addEventListener (ChatHub) = ได้ close 1006", got);
}

console.log(`\nvps shim: ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
process.exit(0);   // ตัวจับเวลา bind (unref) ไม่ค้าง แต่ปิดให้ชัด
