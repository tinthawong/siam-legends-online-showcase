// ภาพหน้ายักษ์ช่างทอง (client/tplus-smith-preview.html) 3 ขนาดจอ × 4 แท็บ + ทูลทิป · ต้องเปิด vite dev ก่อน (เช่น --port 5193)
// รัน: node tools/shot_tplus_smith.mjs [port] [outDir]
import { openBrowser } from "./cdp.mjs";
const port = process.argv[2] ?? "5193", out = process.argv[3] ?? "shots/tplus";
const sizes = [["pc", 1000, 760], ["m", 400, 840], ["l", 840, 400]];
const b = await openBrowser(9397, 1000, 760);
for (const [k, w, h] of sizes) {
  await b.call("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: k !== "pc" });
  for (const tab of ["e", "s", "i", "m"]) {
    await b.goto(`http://localhost:${port}/tplus-smith-preview.html?tab=${tab}`);
    await b.waitFor("window.__ready === true && !!document.querySelector('.ts-win')");
    await b.sleep(1200);
    await b.shot(`${out}/${tab}_${k}.png`);
    for (const [suf, f] of [["mid", 0.45], ["end", 1]]) {   // หน้าต่างเลื่อนในตัว: ภาพช่วงกลาง/ท้าย
      const more = await b.eval(`(() => { const s = document.querySelector('.ts-scroll'); if (s.scrollHeight <= s.clientHeight + 4) return false; s.scrollTop = (s.scrollHeight - s.clientHeight) * ${f}; return true; })()`);
      if (more) { await b.sleep(300); await b.shot(`${out}/${tab}_${k}_${suf}.png`); }
    }
    if (b.logs.length) console.log(k, tab, b.logs.join("\n"));
  }
}
// ทูลทิป (PC): ชี้ไอคอนอาวุธในรายการ
await b.call("Emulation.setDeviceMetricsOverride", { width: 1000, height: 760, deviceScaleFactor: 1, mobile: false });
await b.goto(`http://localhost:${port}/tplus-smith-preview.html?tab=e`);
await b.waitFor("window.__ready === true && !!document.querySelector('.ts-win')");
await b.sleep(1500);
const r = await b.eval(`(() => { const el = document.querySelector('.ts-gi .ic'); const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
await b.call("Input.dispatchMouseEvent", { type: "mouseMoved", x: r.x, y: r.y, pointerType: "mouse" });
await b.sleep(800);
await b.shot(`${out}/tooltip_pc.png`);
// ทูลทิปวัสดุ
const r2 = await b.eval(`(() => { const el = document.querySelector('.ts-chip[data-tip="bar"]'); const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; })()`);
await b.call("Input.dispatchMouseEvent", { type: "mouseMoved", x: r2.x, y: r2.y, pointerType: "mouse" });
await b.sleep(500);
await b.shot(`${out}/mattip_pc.png`);
// ตีออโต้กำลังทำงาน
await b.eval(`document.querySelector('[data-a="auto"]').click()`);
await b.sleep(2600);
await b.shot(`${out}/auto_pc.png`);
console.log(b.logs.join("\n"));
b.close();
