// การ์ดลอยกระทง 20 ใบ: วาดชื่อ (ป้ายล่าง) + ดาว (ป้ายบน) ทับภาพเต็มจากแพ็ก ด้วย Edge headless (ตัดคำไทยถูก · ฟอนต์ Sarabun Bold)
//   node tools/render_loy_cards.mjs <โฟลเดอร์แพ็ก 05_loy_krathong_event> <โฟลเดอร์ PNG ออก>
//   แล้ว python tools/import_loy_cards.py <โฟลเดอร์ PNG ออก> <โฟลเดอร์แพ็ก> (ย่อเป็น webp + ไอคอนกระเป๋า)
// ป้าย top/bot = สัดส่วนของภาพ [x0,y0,x1,y1] จาก assets/cards/plates.json · ข้อมูลการ์ดจาก event_data.json
import { readFileSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { openBrowser } from "./cdp.mjs";

const [, , packDir, outDir] = process.argv;
if (!packDir || !outDir) { console.log("usage: node tools/render_loy_cards.mjs <pack 05_loy_krathong_event> <out dir>"); process.exit(1); }
const data = JSON.parse(readFileSync(join(packDir, "event_data.json"), "utf8"));
const plates = JSON.parse(readFileSync(join(packDir, "assets/cards/plates.json"), "utf8"));
const TIER_COLOR = ["", "#c9ccd6", "#5ab0ff", "#c58bff", "#ff9a3a", "#ff5a4a"];
const W = 720;   // ความกว้างที่วาด (ย่อทีหลัง)
const font = pathToFileURL(resolve("client/public/fonts/Sarabun-Bold.subset.woff2")).href;
mkdirSync(outDir, { recursive: true });

const star = (c) => `<svg viewBox="-12 -12 24 24"><polygon points="${Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 4.6 : 10.5; return `${(r * Math.cos(a)).toFixed(2)},${(r * Math.sin(a)).toFixed(2)}`; }).join(" ")}" fill="${c}" stroke="#2a1204" stroke-width="2.2" stroke-linejoin="round" paint-order="stroke"/><polygon points="0,-7 1.6,-2.2 -1.6,-2.2" fill="#fff" opacity=".55"/></svg>`;

const b = await openBrowser(9417, W, 1200);
await b.call("Emulation.setDefaultBackgroundColorOverride", { color: { r: 0, g: 0, b: 0, a: 0 } });
for (const c of data.cards.list) {
  const pl = plates[c.id] ?? c.pl;
  if (!pl) { console.log("no plate", c.id); continue; }
  const img = pathToFileURL(resolve(packDir, "assets/cards", `${c.id}.png`)).href;
  const H = Math.round(W / pl.ar);
  const box = ([x0, y0, x1, y1]) => `left:${x0 * W}px;top:${y0 * H}px;width:${(x1 - x0) * W}px;height:${(y1 - y0) * H}px`;
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:SB;src:url(${font}) format("woff2");font-weight:700}
html,body{margin:0;background:transparent}
#c{position:relative;width:${W}px;height:${H}px;overflow:hidden}
#c>img{position:absolute;inset:0;width:100%;height:100%}
.bx{position:absolute;display:flex;align-items:center;justify-content:center}
.st{gap:2%}.st svg{height:84%;aspect-ratio:1;filter:drop-shadow(0 1px 2px rgba(0,0,0,.6))}
.nm b{font:700 40px SB,sans-serif;white-space:nowrap;color:#fff7e2;line-height:1.5;padding-top:.06em;
  text-shadow:0 0 2px #2a0d02,0 0 2px #2a0d02,1.5px 1.5px 0 #2a0d02,-1.5px 1.5px 0 #2a0d02,1.5px -1.5px 0 #2a0d02,-1.5px -1.5px 0 #2a0d02,0 2px 0 #2a0d02,0 3px 5px rgba(0,0,0,.75)}
</style></head><body><div id="c"><img src="${img}">
<div class="bx st" style="${box(pl.top)}">${star(TIER_COLOR[c.t]).repeat(c.t)}</div>
<div class="bx nm" style="${box(pl.bot)}"><b>${c.n}</b></div></div>
<script>
(async()=>{await document.fonts.load('700 40px SB');await document.fonts.ready;await new Promise(r=>{const i=document.querySelector('#c>img');i.complete?r():i.onload=r});
const bx=document.querySelector('.nm'),t=bx.querySelector('b');let fs=bx.clientHeight*0.5;
t.style.fontSize=fs+'px';while(fs>8&&(t.scrollWidth>bx.clientWidth*0.86||t.offsetHeight>bx.clientHeight*1.15)){fs-=0.5;t.style.fontSize=fs+'px'}
const s=document.querySelector('.st'),sv=[...s.querySelectorAll('svg')];if(sv.length){const need=sv.length*s.clientHeight*0.84*1.08;if(need>s.clientWidth*0.9){const h=s.clientWidth*0.9/sv.length/1.08;sv.forEach(x=>x.style.height=h+'px')}}
window.__done=true})();
</script></body></html>`;
  const page = join(outDir, "_page.html");
  writeFileSync(page, html);
  await b.call("Page.navigate", { url: pathToFileURL(resolve(page)).href });
  if (!(await b.waitFor("window.__done === true", 15000))) { console.log("timeout", c.id, b.logs.join("\n")); continue; }
  await b.call("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  await b.sleep(80);
  await b.shot(join(outDir, `${c.id}.png`), { x: 0, y: 0, width: W, height: H });
  console.log("ok", c.id, W, H);
}
b.close();
rmSync(join(outDir, "_page.html"), { force: true });
process.exit(0);
