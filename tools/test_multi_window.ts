// เทสต์จัดวางหน้าต่างคู่ (placeTwo) — รัน: node tools/run_ts.mjs tools/test_multi_window.ts
import { placeTwo, MULTI_GAP } from "../client/src/ui/multiWindow";
let pass = 0, fail = 0;
const ok = (c: boolean, n: string, i?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", n, i ?? ""); } };
// จอ 1600: บาน 500 กับ 400 ตรงกลางจอทั้งคู่ (left = (1600−w)/2)
const [d1, d2] = placeTwo(1600, 550, 500, 600, 400);
const l1 = 550 + d1, l2 = 600 + d2;
ok(l1 >= 0 && l1 + 500 + MULTI_GAP === l2 && l2 + 400 <= 1600, "สองบานเรียงข้างกัน ไม่ทับ ไม่ล้นจอ", { l1, l2 });
ok(Math.abs(l1 - (1600 - (500 + 400 + MULTI_GAP)) / 2) <= 1, "ชุดสองบานอยู่กึ่งกลางจอ", l1);
const [e1, e2] = placeTwo(1000, 50, 900, 100, 800);   // กว้างรวมเกินจอ
ok(50 + e1 === 0 && 100 + e2 === 200, "ล้นจอ: บานซ้ายชิดซ้าย บานขวาชิดขอบขวา (เหลื่อมกันได้)", [50 + e1, 100 + e2]);
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
