// สาเหตุที่น่าจะเป็นของ "แมพวาดครึ่งซ้ายของจอ" บนมือถือเก่า/เบราว์เซอร์ในแอป: CSS ย่อ `inset: 0` ไม่รองรับ (Chrome/WebView < 87) → #game (position:fixed) ไม่มีขอบทั้งสี่ → ยุบเป็นขนาดตามเนื้อหา
// ทำให้เกิดซ้ำโดยตัดคำสั่ง `inset: 0;` ออกจาก <style> ทุกก้อน (เลียนเบราว์เซอร์ที่ไม่รู้จัก) แล้ววัดว่า #game/#vignette/#warp/.screen ยังเต็ม viewport หรือไม่
// ต้องเปิด vite ก่อน · node tools/browser_test_fix_inset.mjs [พอร์ต]
import { launch, sleep, counter } from "./cdp_helper.mjs";
const port = process.argv[2] ?? "5300";
const b = await launch(9414), { ok, done } = counter();
await b.call("Emulation.setDeviceMetricsOverride", { width: 844, height: 390, deviceScaleFactor: 1, mobile: true });
await b.call("Page.navigate", { url: `http://localhost:${port}/index.html` });
await sleep(2500);
const r = await b.ev(`(()=>{
  for (const st of document.querySelectorAll('style')) st.textContent = st.textContent.replace(/inset: *0;/g, '');   // เลียนเบราว์เซอร์ที่ไม่รู้จัก inset: ตัดคำสั่งทิ้งทั้งก้อน (ที่เหลือคือ left/top/right/bottom ถ้ามี)
  const out = {}; const vp = [innerWidth, innerHeight];
  for (const sel of ['#game', '#vignette', '#warp', '#dc', '#ko', '.screen']) { const e = document.querySelector(sel); if (!e) continue; const cs = getComputedStyle(e);
    const wasHidden = e.hidden; e.hidden = false; const prev = e.style.display; if (cs.display === 'none') e.style.display = 'block';
    const b = e.getBoundingClientRect(); out[sel] = { w: Math.round(b.width), h: Math.round(b.height), pos: getComputedStyle(e).position }; e.hidden = wasHidden; e.style.display = prev; }
  return { vp, out };
})()`);
for (const [sel, v] of Object.entries(r.out)) if (v.pos === "fixed") ok(Math.abs(v.w - r.vp[0]) <= 1 && Math.abs(v.h - r.vp[1]) <= 1, `${sel}: ไม่มี inset ก็ยังเต็มจอ ${r.vp.join("×")} (วัดได้ ${v.w}×${v.h})`, v);
ok(Object.keys(r.out).includes("#game"), "พบ #game");
done();
