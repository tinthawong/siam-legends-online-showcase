// ทดสอบหน้าเลือกเส้นทาง (ตรรกะล้วน + การต่อใน main.ts) — node tools/run_test_onboard_choice.mjs
// DOM/ขนาด/แป้นพิมพ์ ตรวจในเบราว์เซอร์จริงด้วย tools/browser_test_onboard_choice.mjs · ไม่โหลดชิ้นใหม่เมื่อปิด ตรวจที่ tools/run_test_onboard_bundle.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { onboardEligible, onboardEnabled } from "../client/src/ui/onboardFlag";
import * as M from "../client/src/ui/onboardChoiceModel";

let n = 0;
const pass = (s: string) => console.log(`PASS ${++n}. ${s}`);
const mem = (init: Record<string, string> = {}): M.StorageLike & { map: Map<string, string> } => { const map = new Map(Object.entries(init)); return { map, getItem: (k) => map.get(k) ?? null, setItem: (k, v) => { map.set(k, v); } }; };
const throwing: M.StorageLike = { getItem() { throw new Error("denied"); }, setItem() { throw new Error("denied"); } };

// ---- flag + เงื่อนไขถาม
assert.equal(onboardEnabled(""), false); assert.equal(onboardEnabled("?onboard=1"), true); assert.equal(onboardEnabled("?x=1&onboard=2"), false); assert.equal(onboardEnabled("?onboard="), false); assert.equal(onboardEnabled("?skillui=0"), false);
assert.equal(onboardEnabled("?onboard=0"), false); assert.equal(onboardEnabled("?a=1&onboard=1"), true);
pass("flag: เปิดเฉพาะ ?onboard=1 (ผู้ใช้สั่งเอาหน้าเลือกออก 2026-10-12) · ไม่ใส่/ค่าอื่น = ปิด");
const ask = (o: Partial<M.AskInput>) => M.shouldAsk({ level: 1, exp: 0, stored: null, search: "?onboard=1", ...o });
assert.equal(ask({}), true);
assert.equal(ask({ stored: "newbie" }), false); assert.equal(ask({ stored: "veteran" }), false);
assert.equal(ask({ level: 2 }), false); assert.equal(ask({ level: 50, exp: 12345 }), false); assert.equal(ask({ exp: 1 }), false); assert.equal(ask({ level: 2, exp: 5 }), false);
assert.equal(ask({ search: "?onboard=0" }), false); assert.equal(ask({ search: "" }), false);
assert.equal(onboardEligible({ level: 1, exp: 0 }), true); assert.equal(onboardEligible({ level: 1, exp: 3 }), false); assert.equal(onboardEligible({ level: 2, exp: 0 }), false);
pass("เงื่อนไขถาม: Lv.1 EXP 0 + ยังไม่เคยเลือก = ถาม · เคยเลือก / เลเวลสูงกว่า / มี EXP / ?onboard=0 = ไม่ถาม (ผู้เล่นเดิมที่เล่นไปแล้วไม่ถูกถาม)");

// ---- การอ่านค่าที่เก็บ
const U = "user-1";
assert.equal(M.readStoredPath(U, null, mem()), null);
assert.equal(M.readStoredPath(U, null, mem({ [M.pathKey(U)]: "veteran" })), "veteran");
assert.equal(M.readStoredPath(U, { [M.META_KEY]: "newbie" }, mem()), "newbie");
assert.equal(M.readStoredPath(U, { [M.META_KEY]: "veteran" }, mem({ [M.pathKey(U)]: "newbie" })), "newbie");   // localStorage มาก่อน
for (const junk of ["", "expert", "NEWBIE", "null", "{}"]) { assert.equal(M.readStoredPath(U, { [M.META_KEY]: junk }, mem({ [M.pathKey(U)]: junk })), null, junk); }
assert.equal(M.readStoredPath(U, { [M.META_KEY]: 1 as unknown as string }, mem()), null);
assert.equal(M.readStoredPath("user-2", null, mem({ [M.pathKey(U)]: "veteran" })), null);   // คนละบัญชีไม่ใช้ค่าร่วมกัน
assert.equal(M.readStoredPath(U, { [M.META_KEY]: "veteran" }, throwing), "veteran");          // localStorage ใช้ไม่ได้ → ตกไป user_metadata
assert.equal(M.readStoredPath(U, null, throwing), null); assert.equal(M.readStoredPath(U, undefined, null), null);
assert.equal(M.getOnboardPath(U, mem({ [M.pathKey(U)]: "veteran" })), "veteran"); assert.equal(M.getOnboardPath(U, mem()), null);
pass("อ่านค่า: localStorage ก่อน แล้ว user_metadata · ค่าแปลก = null · แยกตามบัญชี · storage พังไม่ throw · getter ขั้น B (getOnboardPath) อ่านซิงก์");

// ---- การบันทึก + fallback
{
  const st = mem(); let sent: unknown = null;
  const r = await M.savePath("veteran", { userId: U, storage: st, updateMetadata: async (d) => { sent = d; return { data: {}, error: null }; } });
  assert.deepEqual(r, { local: true, remote: true }); assert.equal(st.map.get(M.pathKey(U)), "veteran"); assert.deepEqual(sent, { onboard_path: "veteran" });
  const e1 = await M.savePath("newbie", { userId: U, storage: mem(), updateMetadata: async () => ({ data: null, error: { message: "Anonymous users cannot update" } }) });
  assert.deepEqual(e1, { local: true, remote: false });                                                       // Guest ใช้ user_metadata ไม่ได้ → ตกกลับ localStorage
  const e2 = await M.savePath("newbie", { userId: U, storage: mem(), updateMetadata: async () => { throw new Error("offline"); } });
  assert.deepEqual(e2, { local: true, remote: false });
  const e3 = await M.savePath("newbie", { userId: U, storage: mem(), updateMetadata: () => new Promise(() => {}), timeoutMs: 20 });
  assert.deepEqual(e3, { local: true, remote: false });                                                       // เน็ตช้า: ไม่ค้าง
  const e4 = await M.savePath("veteran", { userId: U, storage: throwing, updateMetadata: async () => ({ error: null }) });
  assert.deepEqual(e4, { local: false, remote: true });                                                       // localStorage พัง แต่ user_metadata ได้
  const e5 = await M.savePath("veteran", { userId: U, storage: null });
  assert.deepEqual(e5, { local: false, remote: false });
}
pass("บันทึก: localStorage ทันที + user_metadata สำรอง · error/reject/เน็ตช้า/Guest ใช้ไม่ได้ = ตกกลับ localStorage ไม่ throw ไม่ค้าง");

// ---- ข้อความตาม BOT_READY
assert.equal(M.BOT_READY, true);   // ขั้น B1: มีบอทฟาร์มจริงแล้ว (ข้อความ "ให้บอทฟาร์มแทนคุณ") · ค่า false ยังทดสอบผ่านพารามิเตอร์
const F = (p: M.Path) => M.choiceText(p, false), T = (p: M.Path) => M.choiceText(p, true);
assert.deepEqual(F("newbie"), { name: "ผู้เล่นใหม่", sub: "เริ่มต้นการผจญภัย", desc: ["มีคำแนะนำพาเล่นทีละขั้น", "เหมาะกับคนที่เพิ่งเริ่มเล่น"], pills: ["มีคำแนะนำ", "เริ่มที่เลเวล 1"], confirm: "เริ่มต้นการผจญภัย" });
assert.deepEqual(T("newbie"), F("newbie"));
assert.deepEqual(F("veteran"), { name: "ผู้ชำนาญ MMORPG", sub: "เล่นเองได้เลย", desc: ["ข้ามเควสสอนเล่น", "ลุยตามสไตล์คุณ"], pills: ["ข้ามเควสสอน", "เล่นเอง"], confirm: "เริ่มเล่นเลย" });
assert.deepEqual(T("veteran"), { name: "ผู้ชำนาญ MMORPG", sub: "ให้บอทฟาร์มแทนคุณ", desc: ["ข้ามเควสสอนเล่น", "ให้บอทฟาร์มถึงเลเวล 10"], pills: ["บอทฟาร์ม", "ถึง Lv.10"], confirm: "เปิดบอทฟาร์มเลย" });
assert.equal(F("veteran").name, T("veteran").name);
assert.ok(M.allTexts(false).every((t) => !t.includes("บอท")), 'BOT_READY=false: ห้ามมีคำว่า "บอท" บนหน้าเลย');
assert.ok(M.allTexts(true).some((t) => t.includes("บอท")));
assert.deepEqual(M.PAGE_TEXT, { brand: "SIAM LEGENDS", brandSub: "ONLINE", title: "เลือกเส้นทางของคุณ", question: "คุณเป็นผู้เล่นใหม่ หรือผู้ชำนาญ MMORPG อยู่แล้ว?" });
pass('ข้อความ BOT_READY ทั้งสองค่าตรงสเปก · false = ไม่มีคำว่า "บอท" · ชื่อผู้ชำนาญ "ผู้ชำนาญ MMORPG" เสมอ');
assert.equal(M.nextPath("newbie", 1), "veteran"); assert.equal(M.nextPath("veteran", 1), "newbie"); assert.equal(M.nextPath("newbie", -1), "veteran"); assert.equal(M.nextPath("veteran", -1), "newbie");
pass("ลูกศรซ้าย/ขวาสลับการ์ดวนรอบ");

// ---- การต่อใน main.ts: สองจุด · dynamic import · กันซ้ำ · ไม่แตะที่อื่น
const main = readFileSync("client/src/main.ts", "utf8");
assert.doesNotMatch(main, /from "\.\/ui\/onboardChoice"/); assert.doesNotMatch(main, /from "\.\/ui\/onboardChoiceModel"/); assert.doesNotMatch(main, /onboardChoice\.css/);
assert.equal((main.match(/import\("\.\/ui\/onboardChoice"\)/g) ?? []).length, 1, "โหลดหน้าเลือกด้วย dynamic import ที่เดียว");
assert.match(main, /from "\.\/ui\/onboardFlag"/);
assert.match(main, /if \(!onboardEnabled\(location\.search\) \|\| !onboardEligible\(ch\)\) return;\s*\n\s*choosing = true;/, "เช็ก flag + Lv.1 EXP 0 ก่อน import (ปิด = ข้ามไม่โหลดอะไร)");
assert.equal((main.match(/await choosePath\(/g) ?? []).length, 4, "เรียก choosePath ทุกจุดก่อน startGame (หลังสร้างตัวละคร · ตัวละครเดิม · หน้าเลือกตัวละคร) — ปิดเป็นค่าเริ่มต้นแล้ว (onboardEnabled)");
assert.match(main, /await choosePath\(r\.body\.character, session\);\s*\/\/ \(ก\)[^\n]*\n\s*startGame\(r\.body\.character, session\);/);
assert.match(main, /\{ await choosePath\(r\.body\.character, session\); startGame\(r\.body\.character, session\); \}/);
assert.match(main, /if \(started \|\| guestFlow \|\| choosing\) return;/, "ระหว่างเลือกไม่เริ่มเกมซ้ำ");
// finally อาจมีคำสั่งอื่นต่อท้ายการปลด choosing (เช่น diagPush("choosePath done") บันทึกวินิจฉัยที่เพิ่มทีหลัง)
assert.match(main, /catch \(e\) \{ console\.warn\([^\n]*\} finally \{ choosing = false;[^\n}]*\}/, "หน้าเลือกพัง = เข้าเกมต่อตามปกติ ปลด choosing เสมอ");
assert.match(main, /updateMetadata: \(data\) => sb\.auth\.updateUser\(\{ data \}\)/);
assert.doesNotMatch(readFileSync("client/index.html", "utf8"), /onboard/i, "index.html ต้องไม่เปลี่ยน");
assert.doesNotMatch(readFileSync("client/src/ui/onboardFlag.ts", "utf8"), /import .*(\.css|\.webp|onboardChoice)/, "ไฟล์ flag ต้องเล็ก ไม่ import CSS/ภาพ/หน้าเลือก");
pass("main.ts: choosePath สองจุด (สร้างตัวละครเสร็จ / ตัวละครเดิม) ก่อน startGame · dynamic import เดียว · เช็ก flag+Lv.1 EXP 0 ก่อน import · กันเริ่มซ้ำ · พังแล้วเข้าเกมต่อ");
// ---- UI: ไม่มี Esc ปิด/ปุ่มปิด · ไม่ตั้งค่าอื่นรั่วเข้าเกม
const ui = readFileSync("client/src/ui/onboardChoice.ts", "utf8");
assert.match(ui, /e\.key === "Escape"\) e\.preventDefault\(\)/); assert.doesNotMatch(ui, /panel-close|aria-label", "ปิด"/);
assert.doesNotMatch(readFileSync("client/src/ui/onboardChoiceModel.ts", "utf8") + ui, /fetch\(|WebSocket|\/api\//, "ขั้น A ไม่ส่งอะไรไป server");
pass("หน้าเลือก: Esc ไม่ปิด · ไม่มีปุ่มปิด · ไม่ยิง fetch/WebSocket/api (ขั้น A ไม่แตะ server)");
console.log(`ผ่านทั้งหมด ${n} กลุ่ม`);
