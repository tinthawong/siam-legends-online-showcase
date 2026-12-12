// เอฟเฟกต์ตัวผู้เล่น (อมแดงตอนโดนตี / ออร่าทองตอนเลเวลอัป) ต้องไม่ใช้ preFX (ปกติ) และต้องคืนค่าครบทุกกรณีซ้อนเหตุการณ์
// ทุกกรณีต้องจบด้วย: ไม่มี preFX บนชั้นสไปรต์ใด ๆ ของตัวผู้เล่น · ไม่มี tint ค้าง · alpha = 1 · ตัวมองเห็น · สีพิกเซลเท่าก่อนเริ่ม (กรณีที่ตัวไม่ขยับ)
// ต้องเปิด vite ก่อน: npx vite --config client/vite.config.ts --port 5304 · node tools/browser_test_fix_player_fx.mjs [พอร์ต] [prefx]
// โหมด prefx = เปิด ?prefx=1 (ของเดิมแบบ preFX) ตรวจว่ายังใช้ preFX ระหว่างเล่นและยังคืนค่าครบ
import { launch, sleep, counter } from "./cdp_helper.mjs";
const port = process.argv[2] ?? "5304", legacy = process.argv[3] === "prefx";
const b = await launch(9443), { ok, done } = counter();
await b.call("Emulation.setDeviceMetricsOverride", { width: 800, height: 600, deviceScaleFactor: 1, mobile: false });
await b.call("Page.navigate", { url: `http://localhost:${port}/fix-preview.html?map=ban-pak-ao&x=30&y=22&mobs=mud_crab:32:22${legacy ? "&prefx=1" : ""}` });
for (let i = 0; i < 80; i++) { await sleep(250); if (await b.ev("window.__joined===true").catch(() => false)) break; }
await sleep(1500);
// มอนิเตอร์ในหน้า: เก็บค่า preFX สูงสุดและสีแดงสูงสุดระหว่างทดสอบ
await b.ev(`(()=>{ const s=window.__scene; window.__mon={maxFx:0,maxRed:0}; setInterval(()=>{ const v=s.views.get('me'); if(!v) return;
  const parts=[v.body,v.pants,v.outfit,v.skin,v.weapon,v.wover].filter(Boolean); const n=parts.reduce((a,p)=>a+(p.preFX&&p.preFX.list?p.preFX.list.length:0),0); window.__mon.maxFx=Math.max(window.__mon.maxFx,n);
  if (v.red) { const t=v.body.tintTopLeft; const r=(t>>16)&255,g=(t>>8)&255; window.__mon.maxRed=Math.max(window.__mon.maxRed,r-g); } },16); })()`);
const snap = () => b.ev(`(()=>{const s=window.__scene,v=s.views.get('me');const parts=[v.body,v.pants,v.outfit,v.skin,v.weapon,v.wover].filter(Boolean);
 const fx=parts.reduce((a,p)=>a+(p.preFX&&p.preFX.list?p.preFX.list.length:0),0), tinted=parts.filter(p=>p.isTinted).length, o=v.body;
 const cam=s.cameras.main,cv=window.__game.canvas,sx=(v.c.x-cam.worldView.x)*cam.zoom*(cv.width/cam.width),sy=(v.c.y-cam.worldView.y)*cam.zoom*(cv.height/cam.height);
 const c=document.createElement('canvas');c.width=24;c.height=40;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(cv,sx-12,sy-34,24,40,0,0,24,40);const d=x.getImageData(0,0,24,40).data;let r=0,g=0,bl=0,n=0;for(let i=0;i<d.length;i+=4){r+=d[i];g+=d[i+1];bl+=d[i+2];n++}
 return JSON.stringify({fx,tinted,a:o.alpha,vis:o.visible,dead:v.dead,red:!!v.red,dash:!!v.dash,avg:[r/n,g/n,bl/n]})})()`).then(JSON.parse);
const emit = (m) => b.ev(`window.__nets.at(-1).emit(${JSON.stringify(m)})`);
const lvl = () => emit({ t: "level_up", id: "me", level: 2 });
const hit = () => emit({ t: "hit", src: "m0", dst: "me", dmg: 5, crit: false, hp: 90 });
const dash = () => emit({ t: "dash", id: "me", from: { x: 30, y: 22 }, to: { x: 30, y: 22 } });
const dead = () => emit({ t: "dead", id: "me", cause: "x" });
const respawn = () => emit({ t: "respawn", id: "me", x: 30, y: 22 });
const hurtNow = () => b.ev(`(()=>{const s=window.__scene; s.hurtRed(s.views.get('me'))})()`);
const cases = [
  ["โดนตีเดี่ยว", [[0, hurtNow]]],
  ["เลเวลอัปเดี่ยว", [[0, lvl]]],
  ["เลเวลอัป 2 ครั้งติด", [[0, lvl], [300, lvl]]],
  ["เลเวลอัป+โดนตี", [[0, lvl], [300, hurtNow]]],
  ["โดนตี+เลเวลอัป", [[0, hurtNow], [100, lvl]]],
  ["แดช+เลเวลอัป", [[0, dash], [100, lvl]]],
  ["เลเวลอัป+แดช", [[0, lvl], [300, dash]]],
  ["แดช+โดนตี", [[0, dash], [80, hurtNow]]],
  ["โดนตีรัว 3 ครั้ง", [[0, hurtNow], [50, hurtNow], [50, hurtNow]]],
  ["โดนตี แล้วตายระหว่างอมแดง แล้วเกิดใหม่", [[0, hurtNow], [40, dead], [1200, respawn]]],
  ["เลเวลอัป ตาย เกิดใหม่", [[0, lvl], [300, dead], [400, respawn]]],
  ["เลเวลอัป+โดนตี+แดช+ตาย+เกิดใหม่", [[0, lvl], [100, hurtNow], [100, dash], [100, dead], [300, respawn]]],
];
for (const [name, steps] of cases) {
  const before = await snap();
  for (const [ms, fn] of steps) { await sleep(ms); await fn(); }
  await sleep(4200);
  const after = await snap();
  const dif = Math.max(...after.avg.map((v, i) => Math.abs(v - before.avg[i])));
  ok(after.fx === 0 && after.tinted === 0 && after.a === 1 && after.vis && !after.red && !after.dash && !after.dead, `${name}: จบแล้วไม่มี preFX/tint ค้าง alpha=1 มองเห็น`, after);
  ok(dif <= 14, `${name}: สีพิกเซลตัวหลังจบ ใกล้เคียงก่อนเริ่ม (ต่างสูงสุด ${dif.toFixed(1)})`, { before: before.avg, after: after.avg });
}
const mon = await b.ev("window.__mon");
if (legacy) ok(mon.maxFx > 0, "โหมด ?prefx=1: ระหว่างเล่นมี preFX จริง (ของเดิมยังทำงาน)", mon);
else ok(mon.maxFx === 0, "โหมดปกติ: ไม่เคยมี preFX บนตัวผู้เล่นเลยตลอดการทดสอบ", mon);
if (!legacy) ok(mon.maxRed > 20, "โหมดปกติ: อมแดงด้วย tint จริง (ช่อง R สูงกว่า G ระหว่างโดนตี)", mon);
done();
