// ทดสอบ PWA: ตรรกะแบนเนอร์ติดตั้ง + manifest + ไอคอน — node tools/run_test_pwa.mjs
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { installView, pwaEnabled, isInAppBrowser } from "../client/src/ui/pwaFlag";

let n = 0;
const pass = (s: string) => console.log(`PASS ${++n}. ${s}`);
const AND = "Mozilla/5.0 (Linux; Android 14) Chrome/130 Mobile Safari/537.36";
const IOS = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari/604.1";
const FB = "Mozilla/5.0 (Linux; Android 14) Chrome/130 Mobile [FB_IAB/FB4A;FBAV/450.0]";
const LINE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Line/14.0.0";

assert.equal(pwaEnabled("?pwa=1"), true);
assert.equal(pwaEnabled(""), true);
assert.equal(pwaEnabled("?pwa=0"), false);
pass("เปิดเป็นค่าเริ่มต้น · ?pwa=0 ปิด");
assert.equal(installView({ installed: true, ua: AND, hasPrompt: true }), "hidden");
assert.equal(installView({ installed: true, ua: IOS, hasPrompt: false }), "hidden");
pass("เปิดแบบติดตั้งแล้ว = ซ่อน");
assert.equal(installView({ installed: false, ua: FB, hasPrompt: true }), "inapp");
assert.equal(installView({ installed: false, ua: LINE, hasPrompt: false }), "inapp");
assert.ok(isInAppBrowser("Instagram 300") && !isInAppBrowser(AND));
pass("เบราว์เซอร์ในแอป = บอกให้เปิดใน Chrome/Safari (แม้มี prompt)");
assert.equal(installView({ installed: false, ua: AND, hasPrompt: true }), "prompt");
assert.equal(installView({ installed: false, ua: AND, hasPrompt: false }), "android");
assert.equal(installView({ installed: false, ua: "Mozilla/5.0 (Windows NT 10.0) Chrome/130", hasPrompt: false }), "hidden");
pass("Android: มี beforeinstallprompt = ปุ่มติดตั้ง · ไม่มี = บอกวิธีจากเมนู ⋮ · คอมไม่มี prompt = ซ่อน");
assert.equal(installView({ installed: false, ua: IOS, hasPrompt: false }), "ios");
assert.equal(installView({ installed: false, ua: "Macintosh", maxTouchPoints: 5, hasPrompt: false }), "ios");
pass("iOS (รวม iPadOS) = คำแนะนำ แชร์ > เพิ่มลงหน้าจอโฮม");

const m = JSON.parse(readFileSync("client/public/manifest.webmanifest", "utf8"));
for (const k of ["name", "short_name", "start_url", "scope", "display", "orientation", "theme_color", "background_color"]) assert.ok(m[k], k);
assert.equal(m.name, "Siam Legends Online");
assert.equal(m.display, "fullscreen");
assert.ok(m.display_override.includes("standalone"));
assert.equal(m.theme_color, "#1a0d0a");
assert.equal(m.background_color, "#1a0d0a");
pass("manifest เป็น JSON ถูกต้อง ครบฟิลด์ สี #1a0d0a");
const html = readFileSync("client/index.html", "utf8");
assert.ok(html.includes('content="#1a0d0a"') && html.includes('rel="manifest"') && html.includes("apple-touch-icon"));
pass("index.html ลิงก์ manifest + meta + theme-color เดิม");
const png = (p: string) => { const b = readFileSync(p); assert.equal(b.subarray(1, 4).toString(), "PNG"); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
const sizes = new Set<string>(); const purposes = new Set<string>();
for (const i of m.icons) {
  const p = "client/public" + i.src; assert.ok(existsSync(p), p);
  const [w, h] = png(p); assert.equal(`${w}x${h}`, i.sizes); sizes.add(i.sizes); purposes.add(i.purpose);
}
assert.ok(sizes.has("192x192") && sizes.has("512x512") && purposes.has("maskable") && purposes.has("any"));
assert.deepEqual(png("client/public/icons/v2/apple-touch-icon.png"), [180, 180]);
pass("ไอคอน 192/512 any+maskable + apple-touch 180 มีจริง ขนาดตรง");
{ const sw = readFileSync("client/public/sw.js", "utf8");   // มี service worker ขั้นต่ำ (ผู้ใช้สั่ง 2026-10-21: Android ติดตั้งได้) แต่ห้ามแคชไฟล์เกม (กันไฟล์เก่าค้างหลัง deploy)
  assert.ok(!/caches\./.test(sw) && /mode !== "navigate"/.test(sw) && /serviceWorker\.register\("\/sw\.js"\)/.test(readFileSync("client/src/ui/pwaInstall.ts", "utf8"))); }
pass("service worker ขั้นต่ำ: ดักเฉพาะการเปิดหน้า ไม่แคชไฟล์เกม");
