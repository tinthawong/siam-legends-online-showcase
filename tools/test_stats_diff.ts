// เทสต์ค่าสถานะแบบส่วนต่าง (stats_d · ผู้เล่นแจ้งแลค 2026-11-02): client ต่อด้วย sd=1 ได้เฉพาะช่องที่เปลี่ยน · client เก่าได้ stats เต็มเหมือนเดิม
// รัน: node tools/run_ts.mjs tools/test_stats_diff.ts
import { MapRoom } from "../server/src/MapRoom";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: {} } as never) as unknown as Record<string, any>;
room.out = (ws: { log: unknown[] }, d: string) => ws.log.push(JSON.parse(d));
const mk = (diff: boolean, id: string) => { const ws = { log: [] as any[] }; if (diff) room.statsDiffWs.add(ws); return { id, ws } as any; };
const a = mk(true, "p1"), b = mk(false, "p2");
const s0: any = { level: 10, hp: 100, maxHp: 200, sp: 30, maxSp: 50, money: 1000, buffs: [{ id: "x", ms: 5 }], cls: null };
room.sendNow(a, { t: "welcome", inv: [], self: s0 }); room.sendNow(b, { t: "welcome", inv: [], self: s0 });
// client: รวมส่วนต่างแบบเดียวกับ GameScene (stats_d)
let client: any = { ...s0 };
const step = (self: any) => {
  a.ws.log.length = 0; b.ws.log.length = 0;
  room.sendNow(a, { t: "stats", self }); room.sendNow(b, { t: "stats", self });
  const m = a.ws.log[0];
  if (m?.t === "stats_d") { client = { ...client, ...m.set }; for (const k of m.del) delete client[k]; }
  else if (m?.t === "stats") client = m.self;
  return m;
};
let m = step({ ...s0, hp: 120 });
ok(m?.t === "stats_d" && JSON.stringify(m.set) === JSON.stringify({ hp: 120 }) && m.del.length === 0, "เลือดเปลี่ยน = ส่งช่องเดียว", m);
ok(b.ws.log[0]?.t === "stats" && b.ws.log[0].self.maxHp === 200, "client เก่า (ไม่มี sd=1) ได้ stats เต็มเหมือนเดิม");
m = step({ ...s0, hp: 120 });
ok(a.ws.log.length === 0, "ไม่มีอะไรเปลี่ยน = ไม่ส่ง");
m = step({ ...s0, hp: 120, buffs: [{ id: "x", ms: 4 }], cls: "muay" });
ok(m?.t === "stats_d" && Object.keys(m.set).sort().join() === "buffs,cls" && m.set.cls === "muay", "ช่องที่เป็น object/array เปลี่ยน = ส่งทั้งช่อง", m);
const last: any = { ...s0, hp: 120, buffs: [{ id: "x", ms: 4 }], cls: "muay" }; delete last.money;
m = step(last);
ok(m?.t === "stats_d" && m.del.join() === "money", "ช่องหายไป = del", m);
ok(JSON.stringify(client) === JSON.stringify(last), "client ประกอบแล้วตรงกับค่าจริง", [client, last]);
room.sendNow(a, { t: "welcome", inv: [], self: { ...s0, hp: 1 } }); client = { ...s0, hp: 1 };
m = step({ ...s0, hp: 2 });
ok(m?.t === "stats_d" && JSON.stringify(m.set) === JSON.stringify({ hp: 2 }), "welcome ใหม่ = ฐานใหม่", m);
const full = JSON.stringify({ t: "stats", self: { ...s0, hp: 3 } }).length, diff = JSON.stringify((step({ ...s0, hp: 3 }))).length;
ok(diff < full / 3, `ขนาดลดลง (${diff} จาก ${full} ไบต์)`);
console.log(`\nstats_diff: ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
