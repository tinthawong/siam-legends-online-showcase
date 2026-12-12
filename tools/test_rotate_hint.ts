// ทดสอบตรรกะ popup หมุนจอ / ป้ายเต็มจอ (ไม่ใช้เบราว์เซอร์) — node tools/run_ts.mjs tools/test_rotate_hint.ts
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { hintView, showFullscreenButton, fullscreenSupported, fullscreenTip, TXT, type HintEnv } from "../client/src/ui/rotateHintModel";
import { rotateHintEnabled } from "../client/src/ui/rotateHintFlag";

let n = 0;
const pass = (s: string) => console.log(`PASS ${++n}. ${s}`);
const base: HintEnv = { mobile: true, portrait: true, standalone: false, fullscreen: false, portraitDismissed: false, landscapeDone: false };
const v = (o: Partial<HintEnv>) => hintView({ ...base, ...o });

// เงื่อนไขแสดง/ซ่อน
assert.equal(v({}), "portrait"); pass("มือถือ แนวตั้ง = popup");
assert.equal(v({ portrait: false }), "landscape"); pass("มือถือ แนวนอน ยังไม่เต็มจอ = ป้าย");
assert.equal(v({ mobile: false }), "none"); assert.equal(v({ mobile: false, portrait: false }), "none"); pass("PC = ไม่ขึ้นทั้งสองแบบ");
assert.equal(v({ portrait: false, standalone: true }), "none"); pass("ติดตั้งแล้ว (standalone) แนวนอน = ไม่ขึ้น");
assert.equal(v({ portrait: false, fullscreen: true }), "none"); pass("เต็มจอแล้ว แนวนอน = ไม่ขึ้น");
assert.equal(v({ portraitDismissed: true }), "none"); pass("กด 'เล่นแนวตั้งต่อ' แล้ว = popup ไม่ขึ้นซ้ำ");
assert.equal(v({ portraitDismissed: true, portrait: false }), "landscape"); pass("ปิด popup แนวตั้งแล้วหมุนเป็นแนวนอน = ป้ายยังขึ้นได้");
assert.equal(v({ portrait: false, landscapeDone: true }), "none"); pass("ปิดป้ายแล้ว/เข้าเต็มจอแล้ว = ป้ายไม่ขึ้นซ้ำ");
assert.equal(v({ standalone: true }), "portrait"); pass("ติดตั้งแล้วแต่ยังแนวตั้ง = popup ขึ้น (บอกให้หมุน)");
assert.equal(showFullscreenButton({ standalone: false, fullscreen: false }), true);
assert.equal(showFullscreenButton({ standalone: true, fullscreen: false }), false);
assert.equal(showFullscreenButton({ standalone: false, fullscreen: true }), false);
pass("ปุ่ม 'เข้าโหมดเต็มจอ' ซ่อนเมื่อเต็มจอ/ติดตั้งแล้ว");

// รองรับ Fullscreen API
assert.equal(fullscreenSupported({ fullscreenEnabled: true, documentElement: { requestFullscreen() {} } }), true);
assert.equal(fullscreenSupported({ webkitFullscreenEnabled: true, documentElement: { webkitRequestFullscreen() {} } }), true);
assert.equal(fullscreenSupported({ documentElement: {} }), false);   // iPhone Safari: ไม่มี API
assert.equal(fullscreenSupported({ fullscreenEnabled: false, documentElement: { requestFullscreen() {} } }), false);
pass("ตรวจรองรับ Fullscreen API (iPhone ไม่มี = ไม่รองรับ)");
assert.equal(fullscreenTip(true), "กดแชร์ แล้วเพิ่มที่หน้าจอโฮม เพื่อเล่นเต็มจอ");
assert.ok(fullscreenTip(false).length > 0 && fullscreenTip(false) !== fullscreenTip(true));
pass("iPhone ได้คำแนะนำ 'กดแชร์ แล้วเพิ่มที่หน้าจอโฮม เพื่อเล่นเต็มจอ' · อื่น ๆ มีคำแนะนำของตัวเอง");

// flag
assert.equal(rotateHintEnabled(""), true); assert.equal(rotateHintEnabled("?rotatehint=1"), true); assert.equal(rotateHintEnabled("?rotatehint=0"), false);
pass("flag ?rotatehint: เปิดเป็นค่าเริ่มต้น · =0 ปิด");

// โครงสร้าง: เรียก requestFullscreen จากการกด (handler) + lock แนวนอน + ไม่ตั้ง z-index เอง + เชื่อมกับ main ผ่าน dynamic import
const ui = readFileSync("client/src/ui/rotateHint.ts", "utf8"), css = readFileSync("client/src/ui/rotateHint.css", "utf8"), main = readFileSync("client/src/main.ts", "utf8");
assert.ok(/fsBtn\.addEventListener\("click", enterFullscreen\)/.test(ui) && /go\.addEventListener\("click"/.test(ui) && ui.includes("requestFullscreen"));
assert.ok(!ui.includes('lock?.("landscape")'));   // ไม่ล็อกจอแนวนอนแล้ว (ผู้ใช้แจ้ง 2026-10-22: หมุนกลับแนวตั้งไม่ได้)
assert.ok(!/z-index:\s*\d/.test(css) && (css.match(/z-index:\s*var\(--z-popup, 10\)/g) ?? []).length === 2);
assert.ok(/import\("\.\/ui\/rotateHint"\)/.test(main) && !/from "\.\/ui\/rotateHint"/.test(main) && !/from "\.\/ui\/rotateHintModel"/.test(main));
assert.ok(main.includes('detectDevice() === "mobile"'));
pass("ปุ่มเรียก requestFullscreen · lock('landscape') · z-index ใช้ --z-popup ของระบบ · main โหลดแบบ dynamic เฉพาะมือถือ");
assert.ok(TXT.stay === "เล่นแนวตั้งต่อ" && TXT.fsBtn === "เข้าโหมดเต็มจอ" && TXT.badge === "แตะเพื่อเต็มจอ");
pass("ข้อความตามสเปก");
console.log(`\nผ่านทั้งหมด ${n} กลุ่ม`);
