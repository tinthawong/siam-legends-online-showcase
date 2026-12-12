// เทสต์เลือกช่องอัตโนมัติ (shared/channelConfig.ts leastChannel · ผู้ใช้สั่ง 2026-10-19): ช่องปาร์ตี้ก่อน · ไม่งั้นช่องคนน้อยสุด · เพดาน 100
// รัน: node tools/run_ts.mjs tools/test_channel_pick.ts
import { CHANNEL_COUNT, ROOM_CAP, leastChannel, pickChannel, roomCapOf, WB_ROOM_CAP } from "../shared/channelConfig";
let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const cnt = (o: Record<number, number>, fill = 0) => Array.from({ length: CHANNEL_COUNT }, (_v, i) => o[i + 1] ?? fill);
ok(ROOM_CAP === 100, "ช่องละไม่เกิน 100 คน");
ok(leastChannel(cnt({})) === 1, "ว่างทุกช่อง = ช่อง 1");
ok(leastChannel(cnt({ 1: 40, 2: 12, 3: 30 }, 50)) === 2, "ไปช่องที่คนน้อยสุด (ช่อง 2 = 12 คน)");
ok(leastChannel(cnt({ 1: 5 })) === 2, "ช่อง 1 มีคน ช่องอื่นว่าง = ไม่กองช่อง 1");
ok(leastChannel(cnt({ 1: 5 }), [], [3, 7]) === 3, "คนเท่ากัน: เลือกช่องที่ระบุก่อน (VPS ช่องของโปรเซสนี้)");
ok(leastChannel(cnt({ 1: 40, 6: 20 }), cnt({ 6: 2 })) === 6, "มีปาร์ตี้อยู่ช่อง 6 = ไปช่อง 6 แม้มีช่องว่างกว่า");
ok(leastChannel(cnt({ 4: 100 }), cnt({ 4: 3 })) !== 4, "ช่องปาร์ตี้เต็ม 100 = ไปช่องคนน้อยสุดแทน");
ok(leastChannel(cnt({ 2: 10, 5: 10 }), cnt({ 2: 1, 5: 3 })) === 5, "ปาร์ตี้อยู่หลายช่อง = ช่องที่มีสมาชิกมากสุด");
ok(pickChannel(9, cnt({ 9: 99 })) === 9 && pickChannel(9, cnt({ 9: 100 })) !== 9, "กดเลือกช่องเอง: อยู่ช่องนั้น (เต็ม 100 ถึงย้าย)");
// ลานบอสโลก 10 คนต่อช่อง (ผู้ใช้สั่ง 2026-10-30): ช่องเต็ม = พาไปช่องที่ว่างเอง (ไม่ไป CH10 ที่เป็นช่อง PK)
{
  const cap = roomCapOf("world-boss-nag"), c = Array.from({ length: CHANNEL_COUNT }, () => 0);
  c[0] = 10; c[1] = 9;
  ok(cap === 10 && WB_ROOM_CAP === 10 && roomCapOf("peat") === ROOM_CAP, "ลานบอสโลก 10 คนต่อช่อง · แมพอื่นเท่าเดิม");
  ok(pickChannel(1, c, cap) === 2 && pickChannel(2, c, cap) === 2, "ช่อง 1 เต็ม (10) → ช่อง 2 · ช่อง 2 ยังว่าง (9) → เข้าได้");
  const full = c.map((_, i) => (i === 9 ? 0 : 10));
  ok(pickChannel(1, full, cap) !== 10, "ช่องปกติเต็มหมด ไม่พาไป CH10 (ช่อง PK)");
}
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
