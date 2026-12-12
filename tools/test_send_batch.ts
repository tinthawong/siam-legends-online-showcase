// เทสต์ส่งเป็นรอบ (ผู้ใช้สั่ง 2026-10-19): รวมข้อความเป็นก้อนเดียวต่อรอบ · 15 รอบ/วิ ปกติ · ผู้เล่นรวมเกิน 30 = 10 รอบ/วิ · ปิด socket ส่งที่ค้างก่อน · client เก่าไม่รวม
// รัน: node tools/run_ts.mjs tools/test_send_batch.ts
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { SEND_HZ, SEND_HZ_BUSY } from "../shared/constants";
let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: { prepare: () => ({}) } } as never) as unknown as Record<string, any>;
room.map = getMap("ban-pak-ao");
const frames: string[] = [], closed: number[] = [];
const ws = { send: (s: string) => frames.push(s), close: (c: number) => { closed.push(c); }, deserializeAttachment: () => ({ id: "p1" }) };
const old: string[] = []; const wsOld = { send: (s: string) => old.push(s), close: () => {}, deserializeAttachment: () => ({ id: "p2" }) };
room.batchWs.add(ws);
const p1 = { id: "p1", ws }, p2 = { id: "p2", ws: wsOld };
room.players.set("p1", p1); room.players.set("p2", p2);
for (let i = 0; i < 5; i++) room.broadcast({ t: "expire", id: "g" + i });
ok(frames.length === 0 && old.length === 5, "client ใหม่รอรอบ · client เก่าได้ทันทีทีละข้อความ");
await new Promise((r) => setTimeout(r, 1000 / SEND_HZ + 30));
ok(frames.length === 1 && JSON.parse(frames[0]).length === 5 && JSON.parse(frames[0])[4].id === "g4", "ครบรอบ = ก้อนเดียว 5 ข้อความ เรียงตามลำดับ", frames);
room.send(p1, { t: "notice", text: "a" }); room.closeWs(ws, 4002, "warp");
ok(frames.length === 2 && JSON.parse(frames[1]).t === "notice" && closed[0] === 4002, "ปิด socket: ส่งที่ค้างก่อนแล้วค่อยปิด");
ok(room.sendHz() === SEND_HZ, `ผู้เล่นน้อย = ${SEND_HZ} รอบ/วิ`);
(MapRoom as any).live.add(room);
for (let i = 0; i < 30; i++) room.players.set("x" + i, { id: "x" + i, ws: wsOld });
ok(room.sendHz() === SEND_HZ_BUSY, `ผู้เล่นรวมเกิน 30 = ${SEND_HZ_BUSY} รอบ/วิ`);
(MapRoom as any).live.delete(room);
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
