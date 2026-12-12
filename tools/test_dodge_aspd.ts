// เทสต์สูตรความเร็วตี (ASPD) + โอกาสหลบมอน (mobDodgePct) — รัน: node tools/run_ts.mjs tools/test_dodge_aspd.ts
import { aspdMsOf, mobDodgePct, MOB_DODGE_MAX, derive, newStats } from "../shared/game";
import { NO_GEAR } from "../shared/equipment";
let pass = 0, fail = 0;
const ok = (c: boolean, n: string, i?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", n, i ?? ""); } };
ok(aspdMsOf(5, 5) < 1200 && aspdMsOf(5, 5) > 1100, "ค่าเริ่มต้นเร็วขึ้นเล็กน้อย", aspdMsOf(5, 5));
const a = [20, 50, 100, 150].map((v) => aspdMsOf(v, 5));
ok(a.every((v, i) => i === 0 || v < a[i - 1]) && a[0] < 1100 && a[2] < 700 && a[3] > 300, "AGI มากขึ้น = ตีเร็วขึ้นต่อเนื่อง และเห็นผลชัด (AGI 20 ต่ำกว่า 1100 ms · AGI 100 ต่ำกว่า 700 ms)", a);
ok(aspdMsOf(150, 150) >= 300, "ไม่เร็วเกินพื้น 300 ms");
const st = newStats(); st.agi = 100;
ok(derive(87, st, NO_GEAR).aspdMs === aspdMsOf(100, st.dex), "derive ใช้สูตรเดียวกัน");
const hit = 156;   // มอน Lv.87 ≈ HIT 1.8 × เลเวล
const d = [5, 30, 100, 150].map((agi) => mobDodgePct(87 + agi, hit));
ok(d[0] < 6 && d[1] > 10 && d[2] > 40 && d[3] === MOB_DODGE_MAX, "หลบ: AGI ต่ำเกือบไม่หลบ · AGI สูงหลบเยอะ · ไม่เกินเพดาน 60%", d);
ok(mobDodgePct(120, 80) > mobDodgePct(120, 156), "มอนเลเวลต่ำกว่า (HIT น้อย) หลบง่ายกว่ามอนเลเวลสูง");
ok(mobDodgePct(0, 500) === 0, "FLEE ต่ำมาก = 0 ไม่ติดลบ");
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
