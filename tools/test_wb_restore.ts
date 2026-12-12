// บอสโลก: เลือดที่บอสได้คืน (โล่ม่านน้ำดูด/ฮีลตอนโล่ครบเวลา) ต้องไปถึงตัวรวมเลือดกลาง · ไม่นับเป็นอันดับดาเมจ (ตรวจโค้ด 2026-10-30: เดิมโล่/ฮีลไม่มีผลกับเลือดรวม)
import { WbAgg, WB_HEAL_GAP_MS } from "../server/src/wbShared";
let pass = 0, fail = 0;
const ok = (c: boolean, m: string, ...x: unknown[]) => { if (c) pass++; else { fail++; console.log("  ✗", m, ...x); } };
const a = new WbAgg(), K = "wb:1", end = 10_000_000;
let r = a.sync(K, 1000, end, "r1", [{ u: "u1", n: "A", d: 300 }], ["u1"], 1);
ok(r.hp === 700, "ตี 300 → 700", r.hp);
r = a.sync(K, 1000, end, "r1", [{ u: "u1", n: "A", d: 100 }, { u: "", n: "", d: 0, h: 100 }], ["u1"], 2);
ok(r.hp === 700 && r.mine.u1.dmg === 400 && r.total === 1, "โล่ดูด 100: เลือดคืน · อันดับยังนับดาเมจเต็ม · ไม่มีแถวว่างในอันดับ", r);
r = a.sync(K, 1000, end, "r2", [{ u: "", n: "", d: 0, h: 5000 }], [], 3);
ok(r.hp === 1000, "ฮีลไม่เกินเลือดสูงสุด", r.hp);
// ผู้เล่นแจ้ง 2026-10-30: 20 ช่องร่ายโล่เองแล้วฮีลคนละ 3% → บอสค้าง 70–72% จนหนี · ฮีลตอนโล่ครบเวลารับครั้งเดียวต่อ WB_HEAL_GAP_MS
const b = new WbAgg(), K2 = "wb:2";
b.sync(K2, 10000, end, "r1", [{ u: "u1", n: "A", d: 4000 }], [], 1);
let hp = 6000;
for (let ch = 1; ch <= 20; ch++) hp = b.sync(K2, 10000, end, `r${ch}`, [{ u: "", n: "", d: 0, h: 300, e: 1 }], [], 100 + ch).hp;
ok(hp === 6300, "20 ช่องฮีลตอนโล่ครบเวลาพร้อมกัน → นับครั้งเดียว", hp);
hp = b.sync(K2, 10000, end, "r3", [{ u: "", n: "", d: 0, h: 300, e: 1 }], [], 100 + WB_HEAL_GAP_MS + 50).hp;
ok(hp === 6600, "ครบรอบคูลดาวน์ฮีลได้อีกครั้ง", hp);
hp = b.sync(K2, 10000, end, "r4", [{ u: "", n: "", d: 0, h: 200 }], [], 100 + WB_HEAL_GAP_MS + 60).hp;
ok(hp === 6800, "โล่ดูดดาเมจ (ไม่ใช่ฮีลครบเวลา) คืนเลือดตามจริงทุกช่อง", hp);
const st = new WbAgg(); st.importState(JSON.parse(JSON.stringify(b.exportState())));
ok(st.sync(K2, 10000, end, "r5", [{ u: "", n: "", d: 0, h: 300, e: 1 }], [], 100 + WB_HEAL_GAP_MS + 70).hp === 6800, "โหลดสถานะหลังรีสตาร์ต ยังจำเวลาฮีลล่าสุด");
// หลัง ChatHub รีสตาร์ต: กู้ "บอสรอบนี้จบแล้ว" จากสถานะที่บันทึก (เดิมหาย → หน้าต่างบอสเกิดเด้งซ้ำหลัง deploy · 2026-10-30)
{
  const c = new WbAgg();
  c.sync("wb_demon:1000", 100, 10_000_000, "r1", [{ u: "u1", n: "A", d: 100 }], [], 5);
  c.sync("wb_naga:500", 100, 10_000_000, "r1", [], [], 6);
  const back = new WbAgg(); back.importState(JSON.parse(JSON.stringify(c.exportState())));
  const o = back.lastOver();
  ok(!!o && o.at === 1000 && o.outcome === "killed", "lastOver = รอบที่จบล่าสุด (ไม่นับรอบที่ยังสู้อยู่)", o);
  ok(new WbAgg().lastOver() === null, "ไม่มีรอบที่จบ = null");
}
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
