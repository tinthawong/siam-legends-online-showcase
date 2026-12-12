// ปุ่มช่องใต้มินิแมพ: วางใต้มินิแมพ · กดแล้วขึ้นรายการ · เลือกช่องอื่นเรียก switchTo · ช่องเดิมไม่เรียก · แตะนอกปิด
// ต้องเปิด vite ก่อน: npx vite --config client/vite.config.ts --port 5304 · node tools/browser_test_channel_chip.mjs [พอร์ต] [ภาพ.png]
import { writeFileSync, readFileSync } from "node:fs";
const CHANNEL_COUNT = Number(/export const CHANNEL_COUNT = (\d+)/.exec(readFileSync("shared/channelConfig.ts", "utf8"))[1]);
const PK_CHANNEL = CHANNEL_COUNT + 1;   // ช่อง PK ท้ายสุด (CH10 ก็เป็นช่อง PK · อยู่หมวด Channel PK)
import { launch, sleep, counter } from "./cdp_helper.mjs";
const port = process.argv[2] ?? "5304", out = process.argv[3];
const b = await launch(9448), { ok, done } = counter();
await b.call("Emulation.setDeviceMetricsOverride", { width: 1000, height: 700, deviceScaleFactor: 1, mobile: false });
await b.call("Page.navigate", { url: `http://localhost:${port}/fix-preview.html?map=ban-pak-ao&x=30&y=22` });
for (let i = 0; i < 80; i++) { await sleep(250); if (await b.ev("window.__joined===true").catch(() => false)) break; }
await sleep(1000);
// หน้านี้ไม่มี HUD จริง: ใส่มินิแมพจำลองตำแหน่งขวาบน แล้วเมานต์ปุ่ม
await b.ev(`(()=>{const m=document.createElement('button');m.id='minimap-wrap';m.style.cssText='position:fixed;right:12px;top:12px;width:120px;height:120px;z-index:3';document.body.appendChild(m);window.__sw=[];})()`);
await b.ev(`import('/src/ui/channelChip.ts').then(m=>{window.__chip=m.mountChannelChip({current:()=>window.__cur??1,switchTo:(c)=>{window.__sw.push(c);}});})`);
await sleep(600);
const pos = JSON.parse(await b.ev(`JSON.stringify((()=>{const c=document.getElementById('ch-chip').getBoundingClientRect(),m=document.getElementById('minimap-wrap').getBoundingClientRect();return{cTop:c.top,mBottom:m.bottom,cx:c.left+c.width/2,mx:m.left+m.width/2,txt:document.getElementById('ch-chip').textContent}})())`));
ok(pos.cTop >= pos.mBottom && Math.abs(pos.cx - pos.mx) < 3 && pos.txt.startsWith("CH1"), "ปุ่ม CH1 อยู่ใต้มินิแมพ กึ่งกลาง", pos);
// กดด้วยเมาส์จริง (ผ่าน CDP) ที่กลางปุ่ม
const click = async (x, y) => { for (const type of ["mousePressed", "mouseReleased"]) await b.call("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 }); await sleep(250); };
await click(pos.cx, pos.cTop + 10);
ok(await b.ev(`!document.getElementById('ch-pop').hidden`), "กดปุ่มแล้วขึ้นรายการช่อง");
const rows = JSON.parse(await b.ev(`JSON.stringify([...document.querySelectorAll('#ch-pop button')].map(x=>{const r=x.getBoundingClientRect();return{t:x.textContent,x:r.left+r.width/2,y:r.top+r.height/2,on:x.className}}))`));
ok(rows.length === CHANNEL_COUNT + 1 && rows[0].on === "on", `มี ${CHANNEL_COUNT + 1} ช่อง (ปกติ + PK) ช่อง 1 ไฮไลต์`, rows);
await click(rows[1].x, rows[1].y);
ok(JSON.stringify(await b.ev("window.__sw")) === "[2]", "กดช่อง 2 → สั่งย้ายช่อง 2", await b.ev("window.__sw"));
ok(await b.ev(`document.getElementById('ch-pop').hidden`), "เลือกแล้วรายการปิด");
await click(pos.cx, pos.cTop + 10);
const rows2 = JSON.parse(await b.ev(`JSON.stringify([...document.querySelectorAll('#ch-pop button')].map(x=>{const r=x.getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2}}))`));
await click(rows2[0].x, rows2[0].y);
ok(JSON.stringify(await b.ev("window.__sw")) === "[2]", "กดช่องที่อยู่แล้ว (ช่อง 1) = ไม่สั่งย้าย");
await click(pos.cx, pos.cTop + 10);
if (out) { const r = await b.call("Page.captureScreenshot", { format: "png", clip: { x: 700, y: 0, width: 300, height: 260, scale: 2 } }); writeFileSync(out, Buffer.from(r.data, "base64")); }
// รายการยาวกว่าจอ: เลื่อนลงสุด รอเกินรอบรีเฟรช 0.6 วิ ตำแหน่งต้องไม่เด้งกลับ แล้วกดช่อง 15 ได้
await b.ev(`(()=>{const p=document.getElementById('ch-pop');p.scrollTop=p.scrollHeight;})()`);
await sleep(1500);
ok(await b.ev(`document.getElementById('ch-pop').scrollTop > 0`), "เลื่อนรายการแล้วตำแหน่งไม่เด้งกลับ (รีเฟรชทุก 0.6 วิ)");
const last = JSON.parse(await b.ev(`JSON.stringify((()=>{const bs=document.querySelectorAll('#ch-pop button');const r=bs[bs.length-1].getBoundingClientRect();return{x:r.left+r.width/2,y:r.top+r.height/2}})())`));
await click(last.x, last.y);
ok(JSON.stringify(await b.ev("window.__sw")) === `[2,${PK_CHANNEL}]`, `เลื่อนแล้วกดช่องสุดท้าย (ช่อง PK) → สั่งย้ายช่องนั้น`, await b.ev("window.__sw"));
await click(pos.cx, pos.cTop + 10);
await click(300, 400);
ok(await b.ev(`document.getElementById('ch-pop').hidden`), "แตะนอกรายการ = ปิด");
done();
