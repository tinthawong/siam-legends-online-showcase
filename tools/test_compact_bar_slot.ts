// เทสต์ compactBarSlot: ไม่ทับกรอบใดเมื่อมีที่ว่าง · ไม่มีที่ว่าง = free:false · อยู่ในจอเสมอ
// รัน: node tools/run_ts.mjs tools/test_compact_bar_slot.ts
import { compactBarSlot, type Rect } from "../client/src/ui/compactBarSlot";
let pass = 0, fail = 0;
const ok = (c: boolean, n: string) => { if (c) pass++; else { fail++; console.log("  ✗", n); } };
const hit = (a: Rect, b: Rect) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const obs: Rect[] = [[6, 4, 170, 50], [6, 54, 170, 72], [180, 4, 384, 56], [6, 80, 200, 200], [330, 600, 384, 840]];
const s = compactBarSlot(obs, 390, 844, 320, 44);
const r: Rect = [s.left, s.top, s.left + 320, s.top + 44];
ok(s.free && obs.every((o) => !hit(r, o)), "390×844: ไม่ทับ");
ok(r[0] >= 0 && r[2] <= 390 && r[3] <= 844, "อยู่ในจอ");
const full: Rect[] = [[0, 0, 390, 844]];
ok(!compactBarSlot(full, 390, 844, 320, 44).free, "จอเต็มไปด้วยกรอบ = free:false");
console.log(`${pass} ผ่าน · ${fail} ไม่ผ่าน`); process.exit(fail ? 1 : 0);
