// เทสต์เบราว์เซอร์: ขนาดปุ่มเมนูขวาบนบน PC ต้องเท่าก่อน skill-menu (commit 3b88067) · ?pcbtn=0 = ขนาดปัจจุบัน(เล็กลง) · มือถือไม่เปลี่ยน
//   เปิด vite ก่อน: npx vite --config client/vite.config.ts --port 5199 · node tools/browser_test_pc_btn.mjs [พอร์ต=5199] [debug=9591] · SHOTS=0 ไม่ถ่ายภาพ (ลง shots/ ห้าม git add)
import { join } from "node:path";
import { openBrowser } from "./cdp.mjs";
const port = process.argv[2] ?? "5199", dbg = Number(process.argv[3] ?? 9591);
const b = await openBrowser(dbg, 1366, 768);
let pass = 0, fail = 0;
const ok = (c, m, i) => { if (c) pass++; else { fail++; console.log("  FAIL " + m, i === undefined ? "" : JSON.stringify(i)); } };
const near = (a, v, t = 0.6) => Math.abs(a - v) <= t;
const JS = `(() => { const vis = (e) => { if (!e || e.hidden) return null; const r = e.getBoundingClientRect(); return r.width > 0 ? { w: +r.width.toFixed(1), h: +r.height.toFixed(1) } : null; };
  const row = [...document.querySelectorAll('#coin-menu .cm-grid > .cm-btn')].filter((e) => !e.hidden);
  return { s: getComputedStyle(document.getElementById('coin-menu')).getPropertyValue('--cm-s').trim(), ids: row.map((e) => e.dataset.cm ?? 'more'), sizes: row.map(vis).filter(Boolean),
    panel: [...document.querySelectorAll('#coin-menu .cm-panel .cm-btn')].map((e) => e.dataset.cm),
    skills: [...document.querySelectorAll('#skill-bar .sb-slot')].map(vis), attack: vis(document.getElementById('attack-btn')) }; })()`;
async function load(vw, vh, touch, extra = "") {
  await b.call("Emulation.setDeviceMetricsOverride", { width: vw, height: vh, deviceScaleFactor: 1, mobile: !!touch });
  await b.goto(`http://localhost:${port}/quest-tracker-hud-preview.html?n=3&ready=1&offer=1&static=1&ctl=0&hudbar=1&touch=${touch}${extra}`);
  ok(await b.waitFor("window.__ready === true", 30000), `${vw}×${vh}: หน้าไม่พร้อม`);
  await b.sleep(900);
  return b.eval(JS);
}
// ตารางก่อน skill-menu (commit 3b88067 วัดจริง): [กว้าง, สูง, --cm-s]
const BEFORE = { "1366x768": [56.7, 66.4, "0.81"], "1600x900": [76.3, 89.4, "1.09"], "1920x1080": [87.5, 102.5, "1.25"] };
const NOW = { "1366x768": [48.3, 56.6, "0.69"], "1600x900": [65.1, 76.3, "0.93"], "1920x1080": [87.5, 102.5, "1.25"] };
const shot = process.env.SHOTS !== "0";
for (const [k, [w, h, s]] of Object.entries(BEFORE)) {
  const [vw, vh] = k.split("x").map(Number);
  const on = await load(vw, vh, 0);
  ok(on.s === s && on.sizes.every((z) => near(z.w, w) && near(z.h, h)), `${k} คอม: ปุ่มเมนู ${w}×${h} (--cm-s ${s})`, on);
  ok(on.ids[0] === "spellbook", `${k} คอม: ปุ่มสกิลซ้ายสุดของแถว`, on.ids);
  if (vw < 1900) ok(on.ids.includes("more") && on.panel.includes("notice") && on.ids.length === 6, `${k}: แถว 5 ปุ่ม + เพิ่มเติม (ที่เหลืออยู่ในแผง)`, on.ids);
  else ok(on.ids.length === 7 && on.ids.includes("notice") && on.ids.at(-1) === "more", `${k}: จอกว้างพอ 6 ปุ่ม + เพิ่มเติม ขนาดเดิม 1.25 (เท่าปัจจุบัน)`, on.ids);
  ok(on.skills.length === 8 && on.skills.every((z) => z.w === 56), `${k}: ปุ่มสกิลบนจอ 8 ช่อง 56 px ไม่เปลี่ยน`, on.skills);
  if (shot) await b.shot(join(process.cwd(), "shots", `pcbtn-after-${vw}x${vh}.png`));
  const off = await load(vw, vh, 0, "&pcbtn=0");
  const [nw, nh, ns] = NOW[k];
  ok(off.s === ns && off.sizes.every((z) => near(z.w, nw) && near(z.h, nh)), `${k} ?pcbtn=0: กลับพฤติกรรมปัจจุบัน ${nw}×${nh}`, off);
  if (shot) await b.shot(join(process.cwd(), "shots", `pcbtn-before-${vw}x${vh}.png`));
}
// มือถือ (pointer: coarse จำลอง): เปิด/ปิด pcbtn ต้องเหมือนกันทุกพิกเซล
for (const [vw, vh] of [[844, 390], [390, 844], [1024, 768]]) {
  const a = await load(vw, vh, 1), c = await load(vw, vh, 1, "&pcbtn=0");
  ok(JSON.stringify(a) === JSON.stringify(c), `${vw}×${vh} มือถือ: ?pcbtn=0 กับค่าเริ่มต้นเหมือนกัน`, [a, c]);
}
console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
b.close(); process.exit(fail ? 1 : 0);
