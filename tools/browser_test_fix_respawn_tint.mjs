// บั๊ก: ตายแล้วเกิดใหม่ ตัวละครเป็นสีเขียวเข้ม/ไม่คืนสีปกติ
// เทสต์: จำลองโดนตี (อมแดง) → ตาย → เกิดใหม่ แล้วเทียบสถานะสี (tint/alpha/preFX) และสีพิกเซลของตัวบนจอ ก่อนตาย vs หลังเกิดใหม่ ต้องตรงกัน
// ต้องเปิด vite ก่อน: npx vite --config client/vite.config.ts --port 5301 · node tools/browser_test_fix_respawn_tint.mjs [พอร์ต]
import { launch, sleep, counter } from "./cdp_helper.mjs";
const port = process.argv[2] ?? "5301";
const b = await launch(9431), { ok, done } = counter();
await b.call("Emulation.setDeviceMetricsOverride", { width: 800, height: 600, deviceScaleFactor: 1, mobile: false });
await b.call("Page.navigate", { url: `http://localhost:${port}/fix-preview.html?map=ban-pak-ao&x=30&y=22&mobs=mud_crab:32:22` });
for (let i = 0; i < 80; i++) { await sleep(250); if (await b.ev("window.__joined===true").catch(() => false)) break; }
await sleep(1500);
const snap = (tag) => b.ev(`(()=>{
  const s=window.__scene, v=s.views.get('me'), o=v.body;
  const parts=[v.body,v.pants,v.outfit,v.skin,v.weapon,v.wover].filter(Boolean);
  const fxCount=parts.reduce((n,p)=>n+((p.preFX&&p.preFX.list)?p.preFX.list.length:0),0);
  // สีพิกเซลเฉลี่ยของตัว (ตัดพื้นหลังด้วยการดูเฉพาะกรอบรอบตัว)
  const cam=s.cameras.main, cv=window.__game.canvas, sx=(v.c.x-cam.worldView.x)*cam.zoom*(cv.width/cam.width), sy=(v.c.y-cam.worldView.y)*cam.zoom*(cv.height/cam.height);
  const c=document.createElement('canvas'); c.width=24; c.height=40; const x=c.getContext('2d',{willReadFrequently:true});
  x.drawImage(cv, sx-12, sy-34, 24, 40, 0,0,24,40); const d=x.getImageData(0,0,24,40).data; let r=0,g=0,bl=0,n=0; for(let i=0;i<d.length;i+=4){r+=d[i];g+=d[i+1];bl+=d[i+2];n++}
  return {tag:'${tag}', tint:o.tintTopLeft, isTinted:o.isTinted, tintFill:o.tintFill, alpha:o.alpha, fxCount, dead:v.dead, red:!!v.red, pose:v.pose, avg:[Math.round(r/n),Math.round(g/n),Math.round(bl/n)]};
})()`);
const emit = (m) => b.ev(`window.__nets.at(-1).emit(${JSON.stringify(m)})`);
const before = await snap("ก่อนตาย"); console.log(before);
await emit({ t: "hit", src: "m0", dst: "me", dmg: 5, crit: false, hp: 90 });
await sleep(900);
const hurt = await snap("หลังโดนตี"); console.log(hurt);
await emit({ t: "hit", src: "m0", dst: "me", dmg: 5, crit: false, hp: 0 });
await emit({ t: "dead", id: "me", cause: "ปูนา Lv.1 โจมตี" });
await sleep(300);
const dead = await snap("ตาย"); console.log(dead);
await sleep(1500);
await emit({ t: "respawn", id: "me", x: 30, y: 22 });
await sleep(1200);
const after = await snap("เกิดใหม่"); console.log(after);
ok(!after.isTinted && after.tint === before.tint, "tint หลังเกิดใหม่ = ก่อนตาย", { before, after });
ok(after.alpha === 1 && after.fxCount === before.fxCount, "alpha=1 และไม่มี preFX ค้าง", { before, after });
const dif = Math.max(...after.avg.map((v, i) => Math.abs(v - hurt.avg[i])));
ok(dif <= 12, `สีพิกเซลหลังเกิดใหม่ ใกล้เคียงสีปกติ (ต่างสูงสุด ${dif})`, { hurt, after });
done();
