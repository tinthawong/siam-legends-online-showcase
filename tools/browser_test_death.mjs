// เทสต์หน้าต่างสลบ (เลือกกลับเมือง / คืนชีพ) บน index.html จริง + ภาพหน้าจอ 4 ขนาด (เก็บที่ shots/ ของ worktree — ห้าม git add)
// ต้องเปิด vite ก่อน: npx vite --config client/vite.config.ts --port 5311 · node tools/browser_test_death.mjs [พอร์ต]
import { mkdirSync, writeFileSync } from "node:fs";
import { launch, sleep, counter } from "./cdp_helper.mjs";
const port = process.argv[2] ?? "5311";
const b = await launch(9441), { ok, done } = counter();
mkdirSync("shots", { recursive: true });
const SIZES = [[1366, 768], [844, 390], [390, 844], [360, 640]];
const shot = async (name) => { const r = await b.call("Page.captureScreenshot", { format: "png" }); writeFileSync(`shots/death-${name}.png`, Buffer.from(r.data, "base64")); };
const setup = `(async()=>{
  const m = await import('/src/ui/deathUi.ts');
  window.__sent = []; window.__money = 0;
  window.__w = m.bindDeathWindow({ send: (x)=>window.__sent.push(x), money: ()=>window.__money, enabled: true });
  return true; })()`;
const probe = `(()=>{ const q=(id)=>document.getElementById(id), r=(id)=>{const e=q(id),x=e.getBoundingClientRect();return {hidden:e.hidden,h:Math.round(x.height),w:Math.round(x.width),top:Math.round(x.top),bottom:Math.round(x.bottom),disabled:e.disabled,text:e.textContent.trim()}};
  return { town:r('ko-town'), revive:r('ko-revive'), msg:r('ko-msg'), timer:r('ko-timer'), card:r(document.querySelector('.dk-modal')?'ko-title':'ko-title'), vh:innerHeight, vw:innerWidth, cardRect:(()=>{const x=document.querySelector('.dk-modal').getBoundingClientRect();return {top:Math.round(x.top),bottom:Math.round(x.bottom),left:Math.round(x.left),right:Math.round(x.right)}})(), sw: document.documentElement.scrollWidth } })()`;
for (const [w, h] of SIZES) {
  await b.call("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: w < 700 });
  await b.call("Page.navigate", { url: `http://localhost:${port}/index.html` });
  await sleep(2500);
  await b.ev(setup);
  const tag = `${w}x${h}`;
  // 1) เบี้ยพอ
  await b.ev(`window.__money=5000; window.__w.knockedOut('ปูแดง Lv.3 โจมตี'); window.__w.onMsg({t:'revive_offer',cost:1000,autoMs:60000}); true`);
  await sleep(700);
  let p = await b.ev(probe); await shot(`${tag}-enough`);
  ok(!document_hidden(p) , `${tag}: หน้าต่างแสดง`, p);
  ok(p.town.h >= 44 && p.revive.h >= 44, `${tag}: ปุ่มสูง ≥ 44px (กลับเมือง ${p.town.h} · คืนชีพ ${p.revive.h})`, p);
  ok(!p.revive.hidden && !p.revive.disabled && p.revive.text.includes("1,000"), `${tag}: คืนชีพ Lv.5 = 5²×40 = 1000 เบี้ย กดได้`, p.revive);
  ok(p.cardRect.top >= 0 && p.cardRect.bottom <= p.vh && p.cardRect.left >= 0 && p.cardRect.right <= p.vw, `${tag}: การ์ดอยู่ในจอทั้งใบ`, p.cardRect);
  ok(p.sw <= p.vw, `${tag}: ไม่มีสกรอลล์แนวนอน`, [p.sw, p.vw]);
  // กดซ้ำ ๆ ส่งครั้งเดียว
  await b.ev(`document.getElementById('ko-revive').click(); document.getElementById('ko-revive').click(); document.getElementById('ko-revive').click(); true`);
  const sent = await b.ev(`window.__sent`);
  ok(sent.filter((m) => m.t === "revive_paid").length === 1 && typeof sent[0].reqId === "string", `${tag}: กดรัว 3 ครั้ง ส่ง revive_paid ครั้งเดียว`, sent);
  // 2) เบี้ยไม่พอ
  await b.ev(`window.__sent.length=0; window.__money=150; window.__w.knockedOut('ปูแดง Lv.3 โจมตี'); window.__w.onMsg({t:'revive_offer',cost:1000,autoMs:60000}); true`);
  await sleep(700);
  p = await b.ev(probe); await shot(`${tag}-poor`);
  ok(p.revive.disabled && p.revive.text.includes("1,000") && p.revive.text.includes("150") && p.revive.text.includes("ไม่พอ"), `${tag}: เบี้ยไม่พอ ปุ่มกดไม่ได้ บอกต้องใช้ 1,000 (มี 150)`, p.revive);
  await b.ev(`document.getElementById('ko-revive').click(); true`);
  ok((await b.ev(`window.__sent.length`)) === 0, `${tag}: ปุ่มกดไม่ได้ = ไม่ส่งอะไร`);
  // 3) ฟรี (เลเวล 1–4 · Lv.5 ขึ้นไปเสียเบี้ย — ตัวเลขตรวจที่ test_death.ts) + error จาก server
  await b.ev(`window.__money=0; window.__w.knockedOut('ปูนา Lv.1 โจมตี'); window.__w.onMsg({t:'revive_offer',cost:0,autoMs:60000}); true`);
  await sleep(600);
  p = await b.ev(probe); await shot(`${tag}-free`);
  ok(!p.revive.disabled && p.revive.text.includes("ฟรี"), `${tag}: Lv.1–4 คืนชีพฟรี กดได้`, p.revive);
  await b.ev(`window.__w.onMsg({t:'revive_error',reqId:'x',code:'SAVE_FAILED'}); true`);
  p = await b.ev(probe);
  ok(!p.msg.hidden && p.msg.text.includes("ไม่เสียเบี้ย"), `${tag}: แสดงข้อความผิดพลาดภาษาไทย`, p.msg);
  // 4) ปิดเองไม่ได้ (Escape / คลิกนอกการ์ด) · ปิดเมื่อ respawn
  await b.call("Input.dispatchKeyEvent", { type: "keyDown", key: "Escape", code: "Escape", windowsVirtualKeyCode: 27 });
  await b.call("Input.dispatchMouseEvent", { type: "mousePressed", x: 3, y: 3, button: "left", clickCount: 1 });
  await b.call("Input.dispatchMouseEvent", { type: "mouseReleased", x: 3, y: 3, button: "left", clickCount: 1 });
  ok(!(await b.ev(`document.getElementById('ko').hidden`)), `${tag}: Esc / คลิกนอกการ์ด ปิดหน้าต่างไม่ได้`);
  await b.ev(`window.__w.hide(); true`);
  ok(await b.ev(`document.getElementById('ko').hidden && document.getElementById('ko-revive').hidden`), `${tag}: respawn แล้วหน้าต่างปิด ปุ่มคืนชีพซ่อน`);
  // 5) ไม่ได้รับ revive_offer (server ปิด) = ปุ่มเดียวแบบเดิม
  await b.ev(`window.__w.knockedOut('ปูนา Lv.1 โจมตี'); true`);
  await sleep(700);
  p = await b.ev(probe); await shot(`${tag}-legacy`);
  ok(p.revive.hidden && !p.town.disabled && p.town.h >= 44 && (await b.ev(`!document.getElementById('ko-town-sub').offsetParent`)) === true, `${tag}: ไม่มี revive_offer = เหลือปุ่มกลับเมืองปุ่มเดียว สูง ≥ 44px`, p);
}
function document_hidden(p) { return p.cardRect.bottom - p.cardRect.top <= 0; }
done();
