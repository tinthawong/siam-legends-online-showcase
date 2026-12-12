// สัตว์เลี้ยง (เบราว์เซอร์): ปล่อยข้อความ pet → ภาพช้างโผล่ตามเจ้าของ · เดินแล้วตาม · ซ่อนของคนอื่นได้ · บันทึกภาพ
// ต้องเปิด vite ก่อน: npx vite --config client/vite.config.ts --port 5304 · node tools/browser_test_pet.mjs [พอร์ต] [ไฟล์ภาพ.png]
import { writeFileSync } from "node:fs";
import { launch, sleep, counter } from "./cdp_helper.mjs";
const port = process.argv[2] ?? "5304", out = process.argv[3];
const b = await launch(9444), { ok, done } = counter();
await b.call("Emulation.setDeviceMetricsOverride", { width: 800, height: 600, deviceScaleFactor: 2, mobile: false });
await b.call("Page.navigate", { url: `http://localhost:${port}/fix-preview.html?map=ban-pak-ao&x=30&y=22` });
for (let i = 0; i < 80; i++) { await sleep(250); if (await b.ev("window.__joined===true").catch(() => false)) break; }
await sleep(1500);
const emit = (m) => b.ev(`window.__nets.at(-1).emit(${JSON.stringify(m)})`);
await emit({ t: "pet", id: "me", pet: "pet_01", name: "โบโบ้" });
await sleep(800);
const info = () => b.ev(`(()=>{const s=window.__scene,p=s.pets&&[...s.pets.pets.values()][0],v=s.views.get('me');return JSON.stringify(p?{x:p.sprite.x,y:p.sprite.y,vis:p.sprite.visible,anim:p.sprite.anims.currentAnim&&p.sprite.anims.currentAnim.key,lbl:!!p.lbl,me:[v.c.x,v.c.y]}:null)})()`).then(JSON.parse);
const i0 = await info();
ok(!!i0 && i0.vis && i0.lbl, "สัตว์เลี้ยงโผล่ + มีป้ายชื่อ", i0);
ok(i0 && /idle/.test(i0.anim ?? ""), "ยืนอยู่ = ท่ายืนหายใจ", i0);
// เจ้าของเดิน: ส่ง path ไปทางขวา
await emit({ t: "move", id: "me", from: { x: 30, y: 22 }, path: [{ x: 31, y: 22 }, { x: 32, y: 22 }, { x: 33, y: 22 }, { x: 34, y: 22 }, { x: 35, y: 22 }, { x: 36, y: 22 }], moveMs: 220 });
await sleep(900);
const i1 = await info();
ok(i1 && i1.me[0] > i0.me[0] + 10, "เจ้าของเดินไปขวา", { i0, i1 });
ok(i1 && /walk/.test(i1.anim ?? "") && i1.x > i0.x, "สัตว์เดินตาม (ท่าเดิน)", i1);
await sleep(2500);
const i2 = await info();
ok(i2 && Math.hypot(i2.x - i2.me[0], i2.y - i2.me[1]) < 60, "หยุดแล้วสัตว์อยู่ใกล้เจ้าของ", i2);
if (out) { const r = await b.call("Page.captureScreenshot", { format: "png" }); writeFileSync(out, Buffer.from(r.data, "base64")); }
// ซ่อนสัตว์ผู้เล่นอื่น: ของเราต้องยังเห็น
await b.ev("window.__scene.setShowOtherPets(false)"); await sleep(200);
ok((await info()).vis === true, "ปิดแสดงสัตว์คนอื่น: ของตัวเองยังเห็น");
await emit({ t: "pet", id: "me", pet: null }); await sleep(300);
ok((await info()) === null, "pet=null → สัตว์หายไป");
done();
