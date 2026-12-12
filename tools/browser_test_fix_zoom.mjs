// อาการ 1: ซูมออกแล้วเห็นสีเขียวนอกขอบแมพ · วัดจริงในเบราว์เซอร์ด้วย GameScene จริง (หน้า /fix-preview.html)
// ตรวจ: มุมมองกล้อง (worldView) ต้องไม่ใหญ่กว่าขอบแมพเสมอ ทุกแมพ × ทุกขนาดจอ × ซูมสุดด้วยล้อเมาส์/ปุ่มซูม/เปลี่ยนขนาดจอ/เปลี่ยนแมพ
// ต้องเปิด vite ก่อน: npx vite --config client/vite.config.ts --port 5300 · node tools/browser_test_fix_zoom.mjs [พอร์ต]
import { launch, sleep, counter } from "./cdp_helper.mjs";
const port = process.argv[2] ?? "5300";
const b = await launch(9411), { ok, done } = counter();
const SIZES = [[1366, 768], [1920, 1080], [390, 844], [844, 390], [2560, 1440], [3440, 1440]];
const MAPS = [["ban-pak-ao", 60, 40], ["thung-na", 64, 43], ["pa-chai-len", 80, 56]];
const info = () => b.ev(`(()=>{const s=window.__scene, c=s.cameras.main, v=c.worldView; return {zoom:c.zoom, vw:v.width, vh:v.height, bw:c.getBounds().width, bh:c.getBounds().height, gw:s.scale.width, gh:s.scale.height, mapW:s.gm.W*32, mapH:s.gm.H*32}})()`);
const wheel = async (dy, n = 1) => { for (let i = 0; i < n; i++) { await b.ev(`window.__scene.onWheel(${dy})`); } await sleep(1500); };
for (const [w, h] of SIZES) {
  await b.call("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: w < 600 || h < 450 });
  for (const [map, mw, mh] of MAPS) {
    await b.call("Page.navigate", { url: `http://localhost:${port}/fix-preview.html?map=${map}&x=${Math.floor(mw / 2)}&y=${Math.floor(mh / 2)}` });
    for (let i = 0; i < 80; i++) { await sleep(250); if (await b.ev("window.__joined===true").catch(() => false)) break; }
    await sleep(500);
    await b.ev("window.__scene.resetZoom()"); await sleep(300);
    const tag = `${map} ${w}x${h}`;
    let i = await info();
    const fits = (x) => x.vw <= x.bw + 0.5 && x.vh <= x.bh + 0.5;
    ok(fits(i), `[${tag}] ตอนเข้าแมพ มุมมอง ${i.vw.toFixed(0)}×${i.vh.toFixed(0)} ไม่เกินแมพ ${i.bw}×${i.bh} (zoom ${i.zoom.toFixed(2)})`, i);
    await wheel(300, 12);   // ซูมออกสุดด้วยล้อ
    i = await info();
    ok(fits(i), `[${tag}] ซูมออกสุดด้วยล้อ: ไม่เห็นนอกแมพ (zoom ${i.zoom.toFixed(2)})`, i);
    await b.ev("for(let k=0;k<12;k++) window.__scene.zoomBy(-1)"); await sleep(1500);
    i = await info(); ok(fits(i), `[${tag}] ซูมออกสุดด้วยปุ่มตั้งค่า`, i);
    await b.ev("localStorage.setItem('zoomLevel','1')"); await b.ev("window.__scene.userZoom = 1; window.__scene.fitZoom()"); await sleep(300);
    i = await info(); ok(fits(i), `[${tag}] ค่าซูมที่บันทึกไว้ (1.0) ถูกบีบให้พอดีแมพ`, i);
    // เปลี่ยนขนาดจอ: เล็กลง → ใหญ่ขึ้น
    await b.call("Emulation.setDeviceMetricsOverride", { width: Math.round(w * 1.4), height: Math.round(h * 1.4), deviceScaleFactor: 1, mobile: false });
    await sleep(800); i = await info(); ok(fits(i), `[${tag}] ขยายจอ ×1.4 แล้วยังไม่เห็นนอกแมพ`, i);
    await b.call("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: w < 600 || h < 450 });
    // เปลี่ยนแมพ (restart ฉากไปแมพอื่น) แล้วตรวจอีกรอบ
    const other = MAPS.find((m) => m[0] !== map)[0];
    await b.ev(`window.__scene.warpTo(${JSON.stringify(other)}, window.__scene.net)`); for (let k = 0; k < 40; k++) { await sleep(250); if ((await info()).bw > 0) break; }
    await sleep(500);
    i = await info(); ok(fits(i) && i.bw === i.mapW && i.mapW === MAPS.find((m) => m[0] === other)[1] * 32, `[${tag}] หลังวาปไป ${other} ขอบเขตกล้องตรงแมพใหม่และไม่เห็นนอกแมพ`, i);
  }
}
done();
