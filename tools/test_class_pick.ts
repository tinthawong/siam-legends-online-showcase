// เทสต์ตรรกะหน้าเลือกสายอาชีพ (flag / เงื่อนไขเด้ง / ข้อมูลการ์ด) · ไม่ใช้เบราว์เซอร์ — ส่วนภาพ/การกดดู tools/shot_class_pick.mjs
// รัน: node tools/run_test_class_pick.mjs
import { existsSync } from "node:fs";
import { PICKABLE_CLASS_IDS as CLASS_IDS, CLASS_MIN_LEVEL } from "../shared/classConfig";   // อาชีพที่เลือกได้ (หมอผีเปิดแล้ว 2026-10-29)
import { classPickEnabled, shouldOfferClassPick } from "../client/src/ui/classPickFlag";
import { PICKS, className, teacherId, teacherName, walkProgress, cheb } from "../client/src/ui/classPickModel";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
console.log("• flag ?classpick");
ok(classPickEnabled("") === true && classPickEnabled("?x=1") === true, "ไม่ใส่ = เปิด (ค่าเริ่มต้น)");
ok(classPickEnabled("?classpick=0") === false, "?classpick=0 = ปิด");
ok(classPickEnabled("?classpick=1") === true && classPickEnabled("?classpick=") === true, "ค่าอื่น = เปิด");

console.log("• เงื่อนไขเด้ง");
ok(CLASS_MIN_LEVEL === 10, "เลเวลที่เด้ง = 10 (CLASS_MIN_LEVEL)");
ok(!shouldOfferClassPick({ level: 1, cls: null }, 10, false) && !shouldOfferClassPick({ level: 9, cls: null }, 10, false), "ต่ำกว่าเลเวล 10 = ไม่เด้ง");
ok(shouldOfferClassPick({ level: 10, cls: null }, 10, false) && shouldOfferClassPick({ level: 87, cls: null }, 10, false), "เลเวล ≥ 10 ยังไม่มีอาชีพ = เด้ง");
ok(!shouldOfferClassPick({ level: 10, cls: "muay" }, 10, false), "มีอาชีพแล้ว = ไม่เด้ง");
ok(!shouldOfferClassPick({ level: 10 }, 10, false), "server ไม่ส่ง cls (ระบบอาชีพปิด) = ไม่เด้ง");
ok(!shouldOfferClassPick({ level: 10, cls: null }, 10, true), "เด้งไปแล้วในเซสชันนี้ = ไม่เด้งซ้ำ");

console.log("• ข้อมูลการ์ด");
ok(PICKS.length === 5 && [...PICKS.map((p) => p.cls)].sort().join() === [...CLASS_IDS].sort().join(), "การ์ดครบ 5 สาย ตรงกับ CLASS_IDS");
ok(PICKS.every((p) => existsSync(`client/public${p.img}`)), "ภาพประกอบทุกสายมีไฟล์ใน client/public");
for (const f of ["card-frame", "title-banner"]) ok(existsSync(`client/public/ui/classpick/${f}.webp`), `ไฟล์ ${f}.webp มี`);
ok(PICKS.every((p) => className(p.cls).length > 0 && teacherName(p.cls) !== "ครู"), "ชื่อสาย/ชื่อครูอ่านจากข้อมูลเกมได้ทุกสาย", PICKS.map((p) => [className(p.cls), teacherName(p.cls)]));
ok(teacherId("muay") === "npc_muay" && teacherId("gun") === "npc_gunner" && teacherId("mage") === "npc_hermit" && teacherId("twinblade") === "npc_dual_sword", "ครูประจำสาย 4 คน ตรงกับ classes.json");

console.log("• ความคืบหน้า");
ok(walkProgress(10, 10) === 0 && walkProgress(10, 5) === 0.5 && walkProgress(10, 0) === 1, "0 / ครึ่ง / ถึง");
ok(walkProgress(10, 30) === 0 && walkProgress(0, 3) === 1, "ไกลกว่าตอนเริ่ม = 0 · เริ่มที่ครูอยู่แล้ว = 1");
ok(cheb(1, 1, 4, 3) === 3, "ระยะ chebyshev");

console.log(`${fail ? "FAIL" : "PASS"} ${pass} ผ่าน / ${fail} ตก`);
process.exit(fail ? 1 : 0);
