// เทสต์บอทต่อหลังหลุด/รีเฟรช (client/src/autoResume.ts): จำสถานะ · หน้าต่างเวลา 3 นาที · เคลียร์ตอนปิด/ออกจากระบบ
import assert from "node:assert/strict";
const store = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) } as unknown as Storage;
const { markAuto, clearAutoResume, shouldResumeAuto, RESUME_WINDOW_MS } = await import("../client/src/autoResume");
let n = 0; const pass = (s: string) => console.log(`PASS ${++n}. ${s}`);
assert.equal(shouldResumeAuto(1000), false); pass("ยังไม่เคยเปิดออโต้ = ไม่ต่อ");
markAuto(true, 1000);
assert.equal(shouldResumeAuto(1000 + 60_000), true); pass("เปิดอยู่ 1 นาทีก่อนหลุด = ต่อ");
assert.equal(shouldResumeAuto(1000 + RESUME_WINDOW_MS), true); assert.equal(shouldResumeAuto(1000 + RESUME_WINDOW_MS + 1), false); pass("เกิน 3 นาที = ไม่ต่อ");
assert.equal(shouldResumeAuto(500), false); pass("เวลาถอยหลัง (นาฬิกาเพี้ยน) = ไม่ต่อ");
markAuto(false); assert.equal(shouldResumeAuto(2000), false); pass("ปิดออโต้ = เคลียร์");
markAuto(true, 5000); clearAutoResume(); assert.equal(shouldResumeAuto(5001), false); pass("ออกจากระบบ/ถูกเตะ = เคลียร์");
store.set("slo.auto-resume", "{bad"); assert.equal(shouldResumeAuto(1), false); pass("ข้อมูลเสีย = ไม่ต่อ ไม่พัง");
console.log(`ผ่านทั้งหมด ${n} ข้อ`);
