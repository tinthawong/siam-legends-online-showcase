// เทสต์จัดป้ายชื่อกันทับ (client/src/ui/labelLayout.ts)
// รัน: node tools/run_ts.mjs tools/test_label_layout.ts
import { layoutLabels, type LabelBox } from "../client/src/ui/labelLayout";

let fail = 0;
const ok = (c: boolean, msg: string, extra?: unknown) => { if (c) console.log(`  ok  ${msg}`); else { fail++; console.log(`  FAIL ${msg}`, extra ?? ""); } };
const box = (x: number, y: number, depth: number, o: Partial<LabelBox> = {}): LabelBox => ({ x, y, w: 100, h: 30, depth, pin: false, prev: 0, ...o });
const overlap = (bs: LabelBox[], dy: number[]) => {
  for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
    const a = bs[i], b = bs[j];
    if (Math.abs(a.x - b.x) < (a.w + b.w) / 2 && a.y + dy[i] < b.y + dy[j] + b.h && a.y + dy[i] + a.h > b.y + dy[j]) return [i, j];
  }
  return null;
};

{ // ห่างกัน: ไม่เลื่อน
  const bs = [box(0, 0, 10), box(300, 0, 10)];
  const d = layoutLabels(bs, []);
  ok(d[0] === 0 && d[1] === 0, "ป้ายห่างกันไม่เลื่อน", d);
}
{ // ยืนเรียงกัน (y เท่ากัน) ซ้อนแนวนอน: ตัวหน้า (ลำดับมาก่อนเมื่อ depth เท่ากัน) คงที่ ตัวหลังลงล่าง
  const bs = [box(0, 0, 10), box(40, 0, 10)];
  const d = layoutLabels(bs, []);
  ok(d[0] === 0 && d[1] > 0 && overlap(bs, d) === null, "y เท่ากัน: ตัวที่สองเลื่อนลง ไม่ทับ", d);
}
{ // ตัวหลัง (depth น้อย) ถูกเลื่อน ตัวหน้าไม่ขยับ
  const bs = [box(0, 10, 5), box(20, 20, 50)];
  const d = layoutLabels(bs, []);
  ok(d[1] === 0 && d[0] !== 0 && overlap(bs, d) === null, "ตัวหลังเลื่อน ตัวหน้าคงที่", d);
}
{ // ตรึง (ตัวเอง/เป้าหมาย) ไม่เลื่อนแม้อยู่หลัง
  const bs = [box(0, 0, 1, { pin: true }), box(10, 0, 99)];
  const d = layoutLabels(bs, []);
  ok(d[0] === 0 && d[1] !== 0 && overlap(bs, d) === null, "ป้ายตรึงไม่ขยับ อีกตัวหลบ", d);
}
{ // ฝูงชน 10 คนยืนจุดเดียว: ต้องไม่ทับ (ภายในระยะเลื่อนสูงสุดพอ)
  const bs = Array.from({ length: 6 }, (_, i) => box(i * 5, 0, i));
  const d = layoutLabels(bs, [], { gap: 1, maxDown: 10, maxUp: 2 });
  ok(overlap(bs, d) === null, "6 ป้ายจุดเดียว: เรียงเป็นแถวไม่ทับ", d);
}
{ // รอบก่อนเลื่อนลง: รอบนี้คงที่เดิม (ไม่สลับขึ้น/ลง)
  const a = [box(0, 0, 10), box(0, 0, 5, { prev: 31 })];
  const d = layoutLabels(a, []);
  ok(d[1] === 31, "คงตำแหน่งรอบก่อน (กันสั่น)", d);
}
{ // ไม่ทับแล้ว: offset กลับ 0
  const a = [box(0, 0, 10), box(500, 0, 5, { prev: 31 })];
  const d = layoutLabels(a, []);
  ok(d[1] === 0, "แยกกันแล้ว offset คืน 0", d);
}
{ // count: ใช้เฉพาะ n ตัวแรกของพูล
  const a = [box(0, 0, 10), box(0, 0, 5), box(0, 0, 1)];
  const d = layoutLabels(a, [], undefined, 1);
  ok(d.length === 1 && d[0] === 0, "count จำกัดจำนวน", d);
}
{ // ความเร็ว: 100 ป้ายสุ่มในจอ 1000 รอบ
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const bs = Array.from({ length: 100 }, (_, i) => box(rnd() * 900, rnd() * 600, rnd() * 600, { w: 60 + rnd() * 120, pin: i < 2 }));
  const out: number[] = [];
  const t0 = performance.now();
  for (let k = 0; k < 1000; k++) layoutLabels(bs, out);
  const ms = (performance.now() - t0) / 1000;
  console.log(`  ..  100 ป้าย: ${ms.toFixed(3)} ms/รอบ`);
  ok(ms < 2, "100 ป้าย < 2 ms ต่อรอบ", ms);
}
if (fail) { console.log(`\n${fail} FAIL`); process.exit(1); }
console.log("\nผ่านทั้งหมด");
