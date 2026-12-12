// กระเป๋า: เลือกหลายชิ้นเพื่อทิ้ง (คอม = ?mbag=0 · มือถือ = ?mbag=1) ต้องเปิด vite ก่อน: npx vite --config client/vite.config.ts --port 5304
import { launch, sleep, counter } from "./cdp_helper.mjs";
const port = process.argv[2] ?? "5304";
const b = await launch(9445), { ok, done } = counter();
for (const mode of ["0", "1"]) {
  await b.call("Emulation.setDeviceMetricsOverride", { width: mode === "1" ? 900 : 1000, height: 800, deviceScaleFactor: 1, mobile: false });
  await b.call("Page.navigate", { url: `http://localhost:${port}/bag-preview.html?mbag=${mode}` });
  await sleep(2500);
  const tag = mode === "1" ? "มือถือ" : "คอม";
  await b.ev(`[...document.querySelectorAll('#tb button')].find(x=>x.textContent.includes('x999'))?.click()`);
  await sleep(400);
  const q = (sel) => b.ev(`(()=>{const e=[...document.querySelectorAll('#bag button')].find(x=>${sel});return !!e})()`);
  ok(await q(`x.textContent.includes('เลือกหลายชิ้น')`), `${tag}: มีปุ่มเลือกหลายชิ้น`);
  await b.ev(`[...document.querySelectorAll('#bag button')].find(x=>x.textContent.includes('เลือกหลายชิ้น')).click()`);
  await sleep(200);
  ok(await q(`x.textContent.includes('ยกเลิกเลือก')`), `${tag}: เข้าโหมดเลือก`);
  const cells = await b.ev(`document.querySelectorAll('#bag .uw-slot, #bag [class*=slot]').length`);
  // แตะ 2 ช่องแรกที่เป็นปุ่ม (ไอเทมจริง)
  for (const i of [0, 1]) {   // แตะทีละช่อง (กริดวาดใหม่ทุกครั้งที่แตะ จึงค้นหาใหม่ก่อนแตะช่องถัดไป)
    await b.ev(`(()=>{const bs=[...document.querySelectorAll('#bag button')].filter(x=>x.className.includes('slot')||x.closest('[class*=cell]')); bs[${i}]?.click();})()`);
    await sleep(250);
  }
  await sleep(100);
  const label = await b.ev(`(()=>{const e=[...document.querySelectorAll('#bag button')].find(x=>x.textContent.startsWith('ทิ้ง ('));return e&&!e.hidden?e.textContent:null})()`);
  console.log(tag, 'label=', label); ok(!!label && /ทิ้ง [(]2[)]/.test(label), `${tag}: เลือก 2 ชิ้น ขึ้นปุ่ม ทิ้ง (2)`, label);
  await b.ev(`[...document.querySelectorAll('#bag button')].find(x=>x.textContent.startsWith('ทิ้ง (')).click()`);
  await sleep(400);
  ok(await b.ev(`!!document.querySelector('.uw-dialog, [role=alertdialog]')`), `${tag}: ขึ้นกล่องยืนยันครั้งเดียว`);
  await b.ev(`[...document.querySelectorAll('.uw-dialog button, [role=alertdialog] button')].find(x=>x.textContent.includes('ทิ้งทั้งหมด'))?.click()`);
  await sleep(300);
  const logTxt = await b.ev(`document.getElementById('log').textContent`);
  ok((logTxt.match(/discard /g) ?? []).length >= 2, `${tag}: ส่งทิ้งทีละรายการครบ`, logTxt);
}
done();
