// e2e จำลองอาการ: กด "นำไป" จากแผนที่โลกแล้วเด้งกลับหน้าเลือกตัวละคร · ต้องรัน wrangler dev (--local พอร์ต 8799) ก่อน · ใช้ผู้เยี่ยมชม (Supabase anonymous) + D1 ในเครื่อง
import { launch, sleep } from "./cdp_helper.mjs";
const base = process.argv[2] ?? "http://localhost:8799/";
const b = await launch(9431);
await b.call("Emulation.setDeviceMetricsOverride", { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
await b.call("Page.enable");
const nav = [];
b.on((m) => { if (m.method === "Page.frameNavigated" && !m.params.frame.parentId) nav.push(m.params.frame.url); });
await b.call("Page.navigate", { url: base });
await sleep(4000);
const vis = (id) => b.ev(`(()=>{const e=document.getElementById(${JSON.stringify(id)});return !!e && !e.hidden})()`);
const screen = () => b.ev(`["loading","login","charselect","create","hud"].filter((s)=>!document.getElementById(s).hidden).join(",")`);
console.log("เริ่ม:", await screen());
await b.ev(`document.getElementById("btn-guest").click()`);
await sleep(2500);
console.log("หลังกด guest:", await screen());
await b.ev(`(()=>{const i=document.getElementById("char-name"); i.value="E2E"+Math.floor(Math.random()*9000+1000); i.dispatchEvent(new Event("input",{bubbles:true}));})()`);
await b.ev(`document.getElementById("btn-create").click()`);
for (let i = 0; i < 60; i++) { await sleep(1000); if (await vis("hud")) break; }
console.log("หลังสร้าง:", await screen());
await sleep(5000);
console.log("เข้าเกม:", await screen());
const wantCh = process.argv[4];
if (wantCh) {
  await b.ev(`document.getElementById("ch-chip")?.click()`); await sleep(600);
  console.log("เลือกช่อง", wantCh, await b.ev(`(()=>{const x=[...document.querySelectorAll("#ch-pop button")].find(e=>new RegExp("(^|\D)${wantCh}(\D|$)").test(e.textContent)); if(!x) return "ไม่พบปุ่ม"; x.click(); return x.textContent})()`));
  await sleep(7000);
  console.log("ช่องตอนนี้:", await b.ev(`document.getElementById("ch-chip")?.textContent`), await screen());
}
// เปิดแผนที่โลก (คีย์ M) แล้วเลือกทุ่งนา กด นำไป
await b.ev(`document.dispatchEvent(new KeyboardEvent("keydown",{key:"m",bubbles:true}))`);
await sleep(1200);
const info = await b.ev(`(()=>{const p=document.getElementById("map-panel");return {hidden:p.hidden, nodes:p.querySelectorAll(".wm-node").length}})()`);
console.log("แผนที่โลก:", JSON.stringify(info));
const clicked = await b.ev(`(()=>{const hit=[...document.querySelectorAll("#map-panel .wm-node")].find(n=>n.querySelector(".wm-lab b")?.textContent.includes(${JSON.stringify(process.argv[3] ?? "ทุ่งนา")}))?.querySelector(".wm-hit"); if(!hit) return false; hit.click(); return true;})()`);
await sleep(500);
const go = await b.ev(`(()=>{const btn=[...document.querySelectorAll("#map-panel .wm-card .wm-btn")].find(x=>x.textContent.includes("นำไป")); if(!btn) return "no-btn"; if(btn.disabled) return "disabled"; btn.click(); return "clicked"})()`);
console.log("เลือกทุ่งนา:", clicked, "· กดนำไป:", go);
for (let i = 0; i < 90; i++) {
  await sleep(1000);
  const s = await screen(), map = await b.ev(`document.getElementById("minimap-name")?.textContent||""`).catch(() => "?");
  if (i % 3 === 0 || !s.includes("hud")) console.log(`t=${i}s หน้าจอ=${s} แมพ=${map} ช่อง=${await b.ev(`document.getElementById("ch-chip")?.textContent`).catch(()=>"?")} nav=${nav.length}`);
  if (s.includes("charselect") || nav.length > 1) { console.log("*** เด้งกลับหน้าเลือกตัวละคร/โหลดหน้าใหม่", nav); break; }
}
const log = await b.ev(`JSON.stringify(window.__diagDump?window.__diagDump():null)`).catch(() => null);
console.log("นำทาง:", nav);
b.close();
process.exit(0);
