// ทดสอบตรรกะเต็มจอ (Android/คอม): เข้าเองเมื่อไหร่ · แถวตั้งค่าแสดงเมื่อไหร่ · สวิตช์ปิดทั้งหมด
import { fullscreenModeEnabled, shouldAutoFullscreen, showFsRow, type FsEnv } from "../client/src/ui/fullscreenModel";
let fails = 0, passes = 0;
const ok = (c: boolean, m: string, x?: unknown) => { if (c) passes++; else { fails++; console.log("  ✗ " + m, x ?? ""); } };
const base: FsEnv = { supported: true, mobile: true, fullscreen: false, standalone: false, pref: null, triedAuto: false };

ok(shouldAutoFullscreen(base), "Android ปกติ ยังไม่เต็มจอ ไม่เคยตั้ง → เข้าเอง");
ok(shouldAutoFullscreen({ ...base, pref: true }), "ผู้ใช้เปิดไว้ → เข้าเอง");
ok(!shouldAutoFullscreen({ ...base, pref: false }), "ผู้ใช้ปิดไว้ในตั้งค่า → ไม่เข้าเอง");
ok(!shouldAutoFullscreen({ ...base, supported: false }), "ไม่รองรับ (เช่น iOS Safari) → ไม่เข้า");
ok(!shouldAutoFullscreen({ ...base, mobile: false }), "คอม → ไม่เข้าเอง (มีสวิตช์ให้เปิดเอง)");
ok(!shouldAutoFullscreen({ ...base, fullscreen: true }), "เต็มจออยู่แล้ว → ไม่เข้าซ้ำ");
ok(!shouldAutoFullscreen({ ...base, standalone: true }), "เปิดแบบแอปติดตั้ง (เต็มจออยู่แล้ว) → ไม่เข้า");
ok(!shouldAutoFullscreen({ ...base, triedAuto: true }), "ลองไปแล้วในรอบหน้านี้ → ไม่ลองซ้ำ (ผู้ใช้ปัดออกเองแล้วไม่โดนดึงกลับ)");
ok(showFsRow({ supported: true, standalone: false }) && !showFsRow({ supported: false, standalone: false }) && !showFsRow({ supported: true, standalone: true }), "แถวสวิตช์ในตั้งค่า: แสดงเฉพาะที่รองรับและไม่ใช่แอปติดตั้ง");
ok(fullscreenModeEnabled("") && fullscreenModeEnabled("?x=1") && !fullscreenModeEnabled("?fullscreen=0"), "?fullscreen=0 ปิดทั้งหมด ค่าเริ่มต้นเปิด");
console.log(`ผ่าน ${passes} · ไม่ผ่าน ${fails}`);
process.exit(fails ? 1 : 0);
