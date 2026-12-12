// เทสต์: compact-hud ต้องตรงกับ detectDevice() ทุกสภาพอุปกรณ์ (ไม่มีเกณฑ์ของตัวเอง) · hudforce มีผลเฉพาะที่อยู่ใน URL
// รัน: node tools/run_ts.mjs tools/test_compact_hud_device.ts
let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };

interface Env { pointer: "fine" | "coarse"; anyCoarse: boolean; touchPoints: number; w: number; h: number }
let env: Env = { pointer: "fine", anyCoarse: false, touchPoints: 0, w: 1920, h: 1080 };
const g = globalThis as Record<string, unknown>;
g.matchMedia = (q: string) => ({
  matches: q.includes("any-pointer: coarse") ? env.anyCoarse
    : q.includes("pointer: coarse") ? env.pointer === "coarse"
    : q.includes("pointer: fine") ? env.pointer === "fine"
    : /max-width:\s*(\d+)px/.test(q) ? env.w <= +RegExp.$1 : false,
  addEventListener() {}, removeEventListener() {},
});
const setNav = (n: number) => Object.defineProperty(globalThis, "navigator", { value: { maxTouchPoints: n, userAgent: "x" }, configurable: true });
setNav(0);

const dp = await import("../client/src/ui/devicePrefs");
const f = await import("../client/src/ui/compactHudFlag");

const cases: Array<[string, Env, boolean]> = [
  ["(ก) PC ปกติ 1920×1080", { pointer: "fine", anyCoarse: false, touchPoints: 0, w: 1920, h: 1080 }, false],
  ["(ก) PC ปกติ 1366×768", { pointer: "fine", anyCoarse: false, touchPoints: 0, w: 1366, h: 768 }, false],
  ["(ก) PC 1917×906", { pointer: "fine", anyCoarse: false, touchPoints: 0, w: 1917, h: 906 }, false],
  ["(ข) PC + จอสัมผัส 1920×1080", { pointer: "fine", anyCoarse: true, touchPoints: 10, w: 1920, h: 1080 }, false],
  ["(ข) PC + จอสัมผัส 1366×768", { pointer: "fine", anyCoarse: true, touchPoints: 5, w: 1366, h: 768 }, false],
  ["(ข) PC + จอสัมผัส หน้าต่างแคบ 500px", { pointer: "fine", anyCoarse: true, touchPoints: 5, w: 500, h: 900 }, false],
  ["(ค) มือถือจริง 390×844", { pointer: "coarse", anyCoarse: true, touchPoints: 5, w: 390, h: 844 }, true],
  ["(ค) มือถือแนวนอน 932×430", { pointer: "coarse", anyCoarse: true, touchPoints: 5, w: 932, h: 430 }, true],
  ["(ง) iPad แนวนอน 1180×820", { pointer: "coarse", anyCoarse: true, touchPoints: 5, w: 1180, h: 820 }, true],
];
for (const [name, e, expectMobile] of cases) {
  env = e; setNav(e.touchPoints);
  const dev = dp.detectDevice();
  ok((dev === "mobile") === expectMobile, `${name}: detectDevice = ${expectMobile ? "mobile" : "desktop"}`, dev);
  ok(f.compactHudPhone() === (dev === "mobile"), `${name}: compactHudPhone ตรง detectDevice`);
  ok(f.compactHudActive("", f.compactHudPhone()) === (dev === "mobile"), `${name}: compact-hud ตรง detectDevice (ไม่มี hudforce)`);
  ok(f.compactHudActive("?compacthud=0", f.compactHudPhone()) === false, `${name}: ?compacthud=0 ปิด`);
}

// hudforce: ใช้เฉพาะตอนอยู่ใน URL
env = cases[0][1];
ok(f.compactHudActive("?hudforce=1", f.compactHudPhone()) === true, "PC + ?hudforce=1 = เปิด");
ok(f.compactHudActive("", f.compactHudPhone()) === false, "PC ไม่มี hudforce = ปิด (ไม่ค้างถาวร)");
env = cases[6][1];
ok(f.compactHudActive("?hudforce=0", f.compactHudPhone()) === false, "มือถือ + ?hudforce=0 = ปิด");
ok(f.compactHudActive("", f.compactHudPhone()) === true, "มือถือ ไม่มี hudforce = เปิด");
ok(f.compactHudActive("?hudforce=1&compacthud=0", true) === false, "compacthud=0 ชนะ hudforce=1");

// ไม่มีที่เก็บถาวรของ hudforce / ไม่มีเกณฑ์ขนาดจอ
import { readFileSync } from "node:fs";
const src = readFileSync("client/src/ui/compactHudFlag.ts", "utf8") + readFileSync("client/src/ui/compactHud.ts", "utf8");
ok(!/localStorage|sessionStorage/.test(src), "compact-hud ไม่เก็บ hudforce ลง storage");
const strip = (t: string) => t.replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, "");
ok(!/any-pointer|maxTouchPoints|userAgent|max-width:|max-height:|matchMedia\(`/.test(strip(src)), "ไม่มีเกณฑ์ตรวจอุปกรณ์ของตัวเอง (any-pointer/maxTouchPoints/UA/media ขนาดจอ)");
const mm = [...strip(src).matchAll(/matchMedia\(([^)]*)\)/g)].map((x) => x[1]);
ok(mm.every((x) => x.includes("pointer: coarse")), `matchMedia ที่ใช้มีแต่ (pointer: coarse): ${mm.join(" | ")}`);


// ข้อยกเว้นเฉพาะจุด: innerWidth/innerHeight ใน compactHud.ts อนุญาตเฉพาะในฟังก์ชัน placeChat (คำนวณตำแหน่งแชทภายในโหมด compact) เท่านั้น
// และ placeChat ต้องออกทันทีถ้า body ไม่มีคลาส compact-hud (คลาสนี้ตั้งจาก compactHudActive ← detectDevice) · compactHudFlag.ts ห้ามมีเลย
{
  const hud = strip(readFileSync("client/src/ui/compactHud.ts", "utf8"));
  const a = hud.indexOf("const placeChat = "), b = hud.indexOf("const onMsg = ");
  ok(a > 0 && b > a, "พบฟังก์ชัน placeChat");
  const body = hud.slice(a, b), outside = hud.slice(0, a) + hud.slice(b);
  ok(/innerWidth|innerHeight/.test(body), "placeChat ใช้ innerWidth/innerHeight (ข้อยกเว้นที่ระบุ)");
  ok(!/innerWidth|innerHeight/.test(outside), "innerWidth/innerHeight ไม่อยู่นอก placeChat ใน compactHud.ts");
  ok(!/innerWidth|innerHeight/.test(strip(readFileSync("client/src/ui/compactHudFlag.ts", "utf8"))), "compactHudFlag.ts ไม่ใช้ innerWidth/innerHeight");
  const g = body.indexOf('!body.classList.contains("compact-hud")'), w = body.search(/innerWidth|innerHeight/);
  ok(g > 0 && g < w && body.slice(g, w).includes("return;"), "placeChat ออกทันทีเมื่อไม่มีคลาส compact-hud ก่อนแตะ innerWidth");
  ok(/body\.classList\.toggle\("compact-hud", on\)/.test(hud) && /compactHudActive\(search, compactHudPhone\(\)\)/.test(hud), "คลาส compact-hud ตั้งจาก compactHudActive(search, compactHudPhone()) เท่านั้น");
}

console.log(`${pass} ผ่าน · ${fail} ไม่ผ่าน`);
process.exit(fail ? 1 : 0);
