// อาการ 4: เล่นไม่สมูท — วัดฝั่ง client ในเบราว์เซอร์จริง (GameScene จริง + ผู้เล่น/มอนจำลองป้อนข้อความแบบ server): เวลาเฟรม เฉลี่ย/p95/สูงสุด, สัดส่วนเฟรมช้า (>33 ms),
// จำนวนวัตถุในฉาก, โปรไฟล์ CPU (ฟังก์ชันที่กิน CPU ของเธรดหลักมากสุด), การสร้าง/ทำลาย DOM, ข้อความ/วินาที
// ต้องเปิด vite ก่อน: npx vite --config client/vite.config.ts --port 5300 · node tools/browser_test_fix_perf.mjs [พอร์ต] [mobs] [players] [วินาที]  · PROFILE=1 พิมพ์ฟังก์ชันที่แพงสุด
import { launch, sleep } from "./cdp_helper.mjs";
const [, , port = "5300", mobs = "130", players = "4", secs = "12"] = process.argv;
const b = await launch(9417);
await b.call("Emulation.setDeviceMetricsOverride", { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
await b.call("Page.navigate", { url: `http://localhost:${port}/fix-preview.html?map=ban-pak-ao&x=30&y=22${process.env.CLS ? "&cls=1" : ""}` });
for (let i = 0; i < 80; i++) { await sleep(250); if (await b.ev("window.__joined===true").catch(() => false)) break; }
await sleep(800);
await b.ev(`window.__perf.start({mobs:${mobs}, players:${players}, wing:${JSON.stringify(process.env.WING ?? "")}, cls:${!!process.env.CLS}})`);   // WING=wb_nag CLS=1 = ผู้เล่นจำลองใส่ปีก/มีอาชีพ
await sleep(3000);                                    // อุ่นเครื่อง: โหลดภาพ/สร้างตัวทั้งหมดก่อน
await b.ev("window.__perf.reset()");
const info0 = await b.ev("({objs: window.__scene.children.length, views: window.__scene.views.size, dom: document.getElementsByTagName('*').length, tweens: window.__scene.tweens.getTweens().length})");
await b.call("Profiler.enable"); await b.call("Profiler.setSamplingInterval", { interval: 500 }); await b.call("Profiler.start");
// นับการสร้าง DOM/วัตถุต่อวินาทีช่วงวัด
await b.ev("window.__m0 = {t: performance.now(), mut: 0}; window.__mo = new MutationObserver((l)=>{window.__m0.mut += l.length}); window.__mo.observe(document.body,{subtree:true,childList:true,attributes:true});");
await sleep(Number(secs) * 1000);
const prof = (await b.call("Profiler.stop")).profile;
const r = await b.ev(`(()=>{const f=window.__perf.frames.slice(); f.sort((a,b)=>a-b); const sum=f.reduce((a,c)=>a+c,0);
  return {n:f.length, avg:sum/f.length, p50:f[Math.floor(f.length*0.5)], p95:f[Math.floor(f.length*0.95)], p99:f[Math.floor(f.length*0.99)], max:f.at(-1), slow33:f.filter(x=>x>33.4).length/f.length, slow50:f.filter(x=>x>50).length/f.length,
    objs: window.__scene.children.length, views: window.__scene.views.size, dom: document.getElementsByTagName('*').length, tweens: window.__scene.tweens.getTweens().length, mutPerSec: window.__m0.mut/((performance.now()-window.__m0.t)/1000)}})()`);
const fps = 1000 / r.avg;
console.log(`โหลด: มอน ${mobs} · ผู้เล่นอื่น ${players} · วัด ${secs} วินาที (Edge headless ซอฟต์แวร์เรนเดอร์ — ใช้เทียบก่อน/หลัง ไม่ใช่ FPS บนเครื่องผู้เล่น)`);
console.log(`เฟรม: ${r.n} เฟรม · เฉลี่ย ${r.avg.toFixed(1)} ms (${fps.toFixed(0)} FPS) · p50 ${r.p50.toFixed(1)} · p95 ${r.p95.toFixed(1)} · p99 ${r.p99.toFixed(1)} · สูงสุด ${r.max.toFixed(0)} ms · เฟรม >33ms ${(r.slow33 * 100).toFixed(1)}% · >50ms ${(r.slow50 * 100).toFixed(1)}%`);
console.log(`วัตถุในฉาก ${info0.objs}→${r.objs} · views ${info0.views}→${r.views} · tween ${info0.tweens}→${r.tweens} · DOM ${info0.dom}→${r.dom} · DOM mutation ${r.mutPerSec.toFixed(0)}/วินาที`);
// โปรไฟล์: เวลา self ต่อฟังก์ชัน
const nodes = new Map(prof.nodes.map((n) => [n.id, n])); const self = new Map();
const dt = prof.timeDeltas; for (let i = 0; i < prof.samples.length; i++) { const n = nodes.get(prof.samples[i]); const k = `${n.callFrame.functionName || "(anonymous)"} ${n.callFrame.url.split("/").pop().split("?")[0]}:${n.callFrame.lineNumber + 1}`; self.set(k, (self.get(k) ?? 0) + (dt[i] ?? 0)); }
const total = [...self.values()].reduce((a, c) => a + c, 0);
const idle = [...self.entries()].filter(([k]) => /\(idle\)|\(program\)|\(garbage collector\)/.test(k));
const top = [...self.entries()].filter(([k]) => !/\(idle\)/.test(k)).sort((a, c) => c[1] - a[1]).slice(0, Number(process.env.TOP ?? 14));
console.log(`CPU เธรดหลัก (ไม่นับ idle) รวม ${(total / 1000 - (self.get("(idle)  :0") ?? 0) / 1000).toFixed(0)} ms ใน ${secs} วินาที · ฟังก์ชันที่ใช้ CPU เอง (self) มากสุด:`);
for (const [k, v] of top) console.log(`  ${(v / 1000).toFixed(0).padStart(6)} ms  ${k}`);
if (process.env.JSON) console.log("JSON " + JSON.stringify({ avg: r.avg, p95: r.p95, p99: r.p99, max: r.max, slow33: r.slow33, mut: r.mutPerSec }));
process.exit(0);
