// เทสต์ล็อกของ (client/src/itemLock.ts): อุปกรณ์ล็อกรายชิ้น · ของกองล็อกทั้งชนิด · ค่ามาจาก server ต่อตัวละคร
import assert from "node:assert/strict";
const store = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage; document: unknown }).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) } as unknown as Storage;
(globalThis as unknown as { document: unknown }).document = { dispatchEvent: () => true };
(globalThis as unknown as { CustomEvent: unknown }).CustomEvent = class { constructor(public type: string) {} };
const L = await import("../client/src/itemLock");
let n = 0; const pass = (s: string) => console.log(`PASS ${++n}. ${s}`);
assert.equal(L.isLocked("armor_t1", "x1"), false); pass("เริ่มต้นไม่ล็อก");
assert.equal(L.toggleLocked("armor_t1", "x1"), true); assert.equal(L.isLocked("armor_t1", "x1"), true); assert.equal(L.isLocked("armor_t1", "x2"), false); pass("ล็อกอุปกรณ์รายชิ้น (ชิ้นอื่นชนิดเดียวกันไม่ถูกล็อก)");
L.setLocked("crab_claw", null, true); assert.equal(L.isLocked("crab_claw"), true); pass("ของกองซ้อนล็อกทั้งชนิด");
assert.equal(L.toggleLocked("armor_t1", "x1"), false); assert.equal(L.isLocked("armor_t1", "x1"), false); pass("ปลดล็อก");
const sent: unknown[] = []; L.bindLockSender((m) => void sent.push(m));
L.applyServerLocks(["s:herb", "g:x9"]); assert.equal(L.isLocked("herb"), true); assert.equal(L.isLocked("crab_claw"), false); pass("ค่าล็อกจาก server แทนค่าในเครื่อง");
store.set("itemLocks", JSON.stringify(["s:potion_red"]));   // ค่าเก่าค้างในเครื่องจากตัวละครอื่น
L.applyServerLocks(undefined); assert.equal(L.isLocked("potion_red"), false); assert.equal(L.isLocked("herb"), false); assert.equal(sent.length, 0); assert.equal(store.has("itemLocks"), false);
pass("ตัวละครใหม่ (server ยังไม่มีค่า) ไม่ได้ล็อกของตัวอื่นในเครื่องเดียวกัน · ไม่ส่ง item_lock_sync · ลบคีย์เก่าในเครื่อง (ตรวจบั๊ก 2026-11-15)");
console.log(`ผ่านทั้งหมด ${n} ข้อ`);
