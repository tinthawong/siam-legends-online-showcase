// เทสต์กระเป๋าแบบส่วนต่าง (inv_d · ผู้เล่นมือถือแจ้งแลค 2026-10-27): client ต่อด้วย iv=1 ได้เฉพาะรายการที่เปลี่ยน · client เก่าได้ inv ทั้งใบเหมือนเดิม
// รัน: sed "s#tools/test_world_boss.ts#tools/test_inv_diff.ts#" tools/run_test_world_boss.mjs > _r.mjs; node _r.mjs
import { MapRoom } from "../server/src/MapRoom";
import type { InvItem } from "../shared/protocol";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) { pass++; console.log(`PASS ${n}`); } else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: {} } as never) as unknown as Record<string, any>;
room.out = (ws: { log: unknown[] }, d: string) => ws.log.push(JSON.parse(d));
const mk = (diff: boolean) => { const ws = { log: [] as any[] }; if (diff) room.invDiffWs.add(ws); return { id: diff ? "p1" : "p2", ws } as any; };
const inv = (o: Record<string, number>): InvItem[] => Object.entries(o).map(([item, count]) => ({ item, count }));
// client ฝั่งเกม: ใส่ส่วนต่างแบบเดียวกับ GameScene.applyInvDiff
const apply = (cur: InvItem[], set: InvItem[], del: string[]) => { const gone = new Set(del), by = new Map(set.map((i) => [i.item, i])); const out = cur.filter((i) => !gone.has(i.item)).map((i) => { const n = by.get(i.item); if (n) by.delete(i.item); return n ?? i; }); return [...out, ...by.values()]; };

const a = mk(true), b = mk(false);
const w0 = inv({ potion_red: 5, mat_enh_a: 10 });
room.sendNow(a, { t: "welcome", inv: w0 }); room.sendNow(b, { t: "welcome", inv: w0 });
let client = w0;
const step = (items: InvItem[]) => {
  a.ws.log.length = 0; b.ws.log.length = 0;
  room.sendNow(a, { t: "inv", items }); room.sendNow(b, { t: "inv", items });
  const m = a.ws.log[0];
  if (m?.t === "inv_d") client = apply(client, m.set, m.del);
  return m;
};
let m = step(inv({ potion_red: 4, mat_enh_a: 10 }));
ok(m?.t === "inv_d" && m.set.length === 1 && m.set[0].item === "potion_red" && m.del.length === 0, "เปลี่ยนชิ้นเดียว = ส่งชิ้นเดียว", m);
ok(b.ws.log[0]?.t === "inv" && b.ws.log[0].items.length === 2, "client เก่า (ไม่มี iv=1) ได้ inv ทั้งใบเหมือนเดิม");
m = step(inv({ potion_red: 4, mat_enh_a: 10 }));
ok(a.ws.log.length === 0, "ไม่มีอะไรเปลี่ยน = ไม่ส่ง");
m = step(inv({ mat_enh_a: 10, crab_claw: 1 }));
ok(m?.t === "inv_d" && m.del.join() === "potion_red" && m.set.map((i: InvItem) => i.item).join() === "crab_claw", "หมด = del · ของใหม่ = set", m);
ok(JSON.stringify([...client].sort((x, y) => x.item.localeCompare(y.item))) === JSON.stringify(inv({ crab_claw: 1, mat_enh_a: 10 })), "client ประกอบแล้วตรงกับกระเป๋าจริง", client);
// อุปกรณ์รายชิ้น: ชิ้นเปลี่ยนในรายการเดียวกัน = ส่งรายการนั้นทั้งรายการ
const g1: InvItem = { item: "sickle", count: 1, inst: [{ id: "g1", enhance: 0 }] as never }, g2: InvItem = { item: "sickle", count: 2, inst: [{ id: "g1", enhance: 0 }, { id: "g2", enhance: 3 }] as never };
step([...inv({ mat_enh_a: 10, crab_claw: 1 }), g1]);
m = step([...inv({ mat_enh_a: 10, crab_claw: 1 }), g2]);
ok(m?.t === "inv_d" && m.set.length === 1 && m.set[0].count === 2 && m.set[0].inst.length === 2, "อุปกรณ์ได้ชิ้นใหม่ = ส่งเฉพาะรายการอุปกรณ์นั้น");
// welcome ใหม่ (ต่อใหม่/วาป) = ฐานใหม่
room.sendNow(a, { t: "welcome", inv: inv({ potion_red: 1 }) }); client = inv({ potion_red: 1 });
m = step(inv({ potion_red: 2 }));
ok(m?.t === "inv_d" && m.set[0].count === 2 && m.del.length === 0, "welcome ใหม่ = เทียบกับกระเป๋าใน welcome", m);
// ขนาด: กระเป๋าใหญ่ เปลี่ยน 1 ชิ้น
const big = Object.fromEntries(Array.from({ length: 120 }, (_, i) => [`item_${i}`, i + 1]));
room.sendNow(a, { t: "welcome", inv: inv(big) });
a.ws.log.length = 0; room.sendNow(a, { t: "inv", items: inv({ ...big, item_5: 99 }) });
const full = JSON.stringify({ t: "inv", items: inv({ ...big, item_5: 99 }) }).length, part = JSON.stringify(a.ws.log[0]).length;
ok(part * 20 < full, `กระเป๋า 120 รายการ เปลี่ยน 1: ${part} ไบต์ แทน ${full}`);
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
