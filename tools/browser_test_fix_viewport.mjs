// อาการมือถือจริง (Android แนวนอน ในแอป Messenger): แมพวาดแค่ครึ่งซ้าย แต่ HUD เต็มจอ = ขนาดแคนวาส/กล้องไม่ตรงขนาดจริง
// ทำให้เกิดซ้ำ: เปลี่ยนขนาด viewport กลางเกมโดย "ไม่มี event resize" (และไม่มี ResizeObserver) แล้วตรวจแคนวาส/กล้อง/ขอบเขต/ซูมให้ตรงขนาดจริงเสมอ
// ต้องเปิด vite ก่อน: npx vite --config client/vite.config.ts --port 5300 · node tools/browser_test_fix_viewport.mjs [พอร์ต] [sync=0|1]
import { launch, sleep, counter } from "./cdp_helper.mjs";
const port = process.argv[2] ?? "5300", SYNC = process.argv[3] !== "0";
const b = await launch(9412), { ok, done } = counter();
const info = () => b.ev(`(()=>{const s=window.__scene,g=window.__game,c=s.cameras.main,v=c.worldView,cv=g.canvas.getBoundingClientRect(),p=document.getElementById('game').getBoundingClientRect();
  return {win:[innerWidth,innerHeight],cont:[p.width,p.height],canvasCss:[cv.width,cv.height],game:[g.scale.width,g.scale.height],cam:[c.width,c.height],zoom:c.zoom,view:[v.width,v.height],bounds:[c.getBounds().width,c.getBounds().height],fixes:window.__vsync?.fixes??-1}})()`);
const eq = (a, b2, t = 1.5) => Math.abs(a - b2) <= t;
const good = (i) => eq(i.canvasCss[0], i.cont[0]) && eq(i.canvasCss[1], i.cont[1]) && eq(i.game[0], i.cont[0]) && eq(i.game[1], i.cont[1]) && eq(i.cam[0], i.cont[0]) && eq(i.cam[1], i.cont[1]) && i.view[0] <= i.bounds[0] + 0.5 && i.view[1] <= i.bounds[1] + 0.5;
async function open(w, h, extra = "", noResizeEvents = false) {
  await b.call("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: true });
  const src = noResizeEvents ? `(()=>{ const stop=e=>e.stopImmediatePropagation(); window.addEventListener('resize',stop,true); window.addEventListener('orientationchange',stop,true); delete window.ResizeObserver; if(window.visualViewport){ for (const n of ['resize','scroll']) window.visualViewport.addEventListener(n,stop,true);} })()` : "0";
  if (b.last) await b.call("Page.removeScriptToEvaluateOnNewDocument", { identifier: b.last });
  b.last = (await b.call("Page.addScriptToEvaluateOnNewDocument", { source: src })).identifier;
  await b.call("Page.navigate", { url: `http://localhost:${port}/fix-preview.html?map=thung-na&x=20&y=20${SYNC ? "" : "&vsync=0"}${extra}` });
  for (let i = 0; i < 80; i++) { await sleep(250); if (await b.ev("window.__joined===true").catch(() => false)) break; }
  await sleep(600);
}
const settle = async (ms = 2600) => { await sleep(ms); return info(); };
for (const noEv of [false, true]) {
  const mode = noEv ? "ไม่มี event resize/ResizeObserver" : "มี event ปกติ";
  console.log(`== ${mode} (sync=${SYNC})`);
  await open(844, 390, "", noEv);
  let i = await info(); ok(good(i), `[${mode}] เริ่มเกม 844×390 ตรงขนาดจริง`, i);
  await b.call("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  i = await settle(); ok(good(i), `[${mode}] หมุนจอ 844×390 → 390×844 แคนวาส/กล้อง/ขอบเขตตรงขนาดจริง`, i);
  await b.call("Emulation.setDeviceMetricsOverride", { width: 844, height: 390, deviceScaleFactor: 1, mobile: true });
  i = await settle(); ok(good(i), `[${mode}] หมุนกลับ 390×844 → 844×390`, i);
  await b.call("Emulation.setDeviceMetricsOverride", { width: 844, height: 340, deviceScaleFactor: 1, mobile: true });
  i = await settle(); ok(good(i), `[${mode}] แถบ URL ยุบ/โผล่ (ความสูง 390 → 340)`, i);
  await b.call("Emulation.setDeviceMetricsOverride", { width: 844, height: 390, deviceScaleFactor: 1, mobile: true });
  i = await settle(); ok(good(i), `[${mode}] ความสูงกลับ 390`, i);
  // ขนาดเกมถูกตั้งผิดตั้งแต่ต้น (เบราว์เซอร์ในแอปรายงาน innerWidth ผิดตอนสร้างเกม แล้วขนาดพาเรนต์ไม่เปลี่ยนอีก → Phaser ไม่วัดใหม่เอง)
  await b.ev("(window.__game.scale.resize(Math.round(innerWidth/2), innerHeight), 0)");
  i = await settle(3200); ok(good(i), `[${mode}] ขนาดเกมถูกตั้งผิดเป็นครึ่งจอ (แมพวาดครึ่งซ้าย) → ตรวจเจอและแก้เองภายใน 3 วินาที`, i);
  await b.ev("(window.__game.scale.resize(innerWidth, Math.round(innerHeight*0.6)), 0)");
  i = await settle(3200); ok(good(i), `[${mode}] ขนาดเกมเตี้ยกว่าจอ (60%) → แก้เอง`, i);
  // ครึ่งจอ: เลียนอาการ "แมพวาดครึ่งซ้าย" — พาเรนต์ถูกย่อแล้วขยายกลับโดยไม่มี event
  await b.ev("document.getElementById('game').style.right='50%'"); await sleep(300);
  await b.ev("document.getElementById('game').style.right='0'");
  i = await settle(); ok(good(i), `[${mode}] คอนเทนเนอร์ถูกย่อครึ่งจอแล้วคืน → แคนวาสกลับเต็มจอ`, i);
  if (SYNC) ok(i.fixes >= 0, `[${mode}] ตัวซิงก์ทำงาน (แก้ไป ${i.fixes} ครั้ง)`);
}
done();
