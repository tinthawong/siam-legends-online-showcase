// หน้าต่างบอท (เบราว์เซอร์): ใช้หน้า index จริง ซ่อนหน้าจอล็อกอิน แล้วยิงเหตุการณ์ open-bot-settings · ไม่ต่อ server (net.send ถูกดัก)
// ต้องเปิด vite ก่อน: npx vite --config client/vite.config.ts --port 5304 · node tools/browser_test_bot_window.mjs [พอร์ต] [ภาพ.png]
import { writeFileSync } from "node:fs";
import { launch, sleep, counter } from "./cdp_helper.mjs";
const port = process.argv[2] ?? "5304", out = process.argv[3];
const b = await launch(9459), { ok, done } = counter();
await b.call("Emulation.setDeviceMetricsOverride", { width: 900, height: 900, deviceScaleFactor: 1, mobile: false });
await b.call("Page.navigate", { url: `http://localhost:${port}/fix-preview.html?map=ban-pak-ao&x=30&y=22&mobs=mud_crab:34:22` });
for (let i = 0; i < 80; i++) { await sleep(250); if (await b.ev("window.__joined===true").catch(() => false)) break; }
await sleep(800);
// หน้าพรีวิวไม่มีช่องตั้งค่าบอท: สร้างช่องเดิมจำลองให้หน้าต่างอ่าน/เขียน
await b.ev(`(()=>{const h=document.createElement('div');h.id='fake';h.innerHTML='<input type=checkbox id=bot-potion><input id=bot-pct value=40><input type=checkbox id=bot-sp><input id=bot-sp-pct value=30><input type=checkbox id=bot-skill checked><input id=bot-radius value=12><input type=checkbox id=bot-ring checked><button id=auto-btn aria-pressed=false>AUTO</button>';document.body.appendChild(h);
 window.__changed=0;window.__mobs=[{type:'mud_crab',name:'ปูนา',level:1,on:false},{type:'lotus_frog',name:'กบบัว',level:2,boss:false,on:false}];
 document.getElementById('auto-btn').onclick=function(){this.setAttribute('aria-pressed',this.getAttribute('aria-pressed')==='true'?'false':'true')};
 for(const id of ['bot-potion','bot-pct','bot-radius','bot-skill','bot-sp','bot-sp-pct','bot-ring'])document.getElementById(id).addEventListener('change',()=>window.__changed++);})()`);
await b.ev(`import('/src/bot/botWindow.ts').then(m=>{window.__w=m.mountBotWindow({mobs:()=>window.__mobs,setMob:(t,on)=>{window.__mobs.find(x=>x.type===t).on=on;window.__w.refresh();},changed:()=>{window.__changed++;}});window.__w.open();})`);
await sleep(800);
const txt = () => b.ev("document.getElementById('botw-ov').innerText");
let t = await txt();
ok(["เริ่มบอท", "ไอเทมที่จะเก็บ", "มอนสเตอร์ที่จะโจมตี", "สกิลอัตโนมัติ", "ยาอัตโนมัติ", "ขอบเขตการล่า", "ปูนา"].every((x) => t.includes(x)), "แสดงทุกหมวดและมอนของแมพ", t.slice(0, 120));
const q = (sel) => b.ev(`document.querySelector(${JSON.stringify(sel)})?.click()`);
await q("#botw-ov [data-go]"); await sleep(500);
ok((await b.ev("document.getElementById('auto-btn').getAttribute('aria-pressed')")) === "true" && (await txt()).includes("หยุดบอท"), "ปุ่มเริ่มบอท = กด AUTO จริง แล้วเปลี่ยนเป็นหยุด");
await sleep(1200);
ok(await b.ev("!document.getElementById('bot-cap').hidden && document.getElementById('bot-cap').innerText.includes('บอทกำลังล่า')"), "ป้ายสถานะลอยขึ้นตอนบอททำงาน");
await b.ev("window.__w.onKill();window.__w.onKill();"); await sleep(1100);
ok(await b.ev("document.getElementById('bot-cap').innerText.includes('2 ตัว')"), "นับตัวที่ล้ม");
await q("#bot-cap button"); await sleep(300);
ok((await b.ev("document.getElementById('auto-btn').getAttribute('aria-pressed')")) === "false" && await b.ev("document.getElementById('bot-cap').hidden"), "ปุ่มหยุดบนป้าย = หยุดบอท ป้ายหาย");
// หมวดของ: ปิดวัตถุดิบ แล้วดูค่าที่บันทึก
const kindBtn = `document.querySelector('#botw-ov [data-k="c:mat"]')`;
await b.ev(`${kindBtn}.click()`); await sleep(300);
let ext = JSON.parse(await b.ev("localStorage.getItem('bot.x')"));
ok(ext.kinds.mat === false && ext.kinds.use === true, "ปิดหมวดวัตถุดิบ → บันทึก kinds.mat=false", ext);
await b.ev(`document.querySelector('#botw-ov [data-a="use"]').click()`); await sleep(300);
ok(await b.ev(`document.querySelectorAll('#botw-ov .bt-acc .bt-chip[data-i]').length>0 && [...document.querySelectorAll('#botw-ov .bt-acc .bt-chip[data-i]')].some(x=>x.innerText.includes('ยา'))`), "กางรายการไอเทมของใช้ แสดงยา");
await b.ev(`document.querySelector('#botw-ov [data-nonek="use"]').click()`); await sleep(300);
ext = JSON.parse(await b.ev("localStorage.getItem('bot.x')"));
ok(ext.off.includes("potion_red"), "ไม่เก็บเลย (ของใช้) → ยาแดงอยู่ในรายการไม่เก็บ", ext.off);
await b.ev(`document.querySelector('#botw-ov [data-k="m:exp"]').click()`); await sleep(300);
ok(JSON.parse(await b.ev("localStorage.getItem('bot.x')")).mode === "exp", "เลือกโหมดเอา EXP ก่อน");
// มอน
await b.ev(`[...document.querySelectorAll('#botw-ov .bt-mon .bt-ck')].find(r=>r.innerText.includes('ปูนา')).click()`); await sleep(300);
ok(await b.ev("window.__mobs[0].on === true"), "ติ๊กมอน → เรียก setMob");
// ยา: ขับช่องเดิม
await b.ev(`document.querySelector('#botw-ov [data-k="hp"]').click()`); await sleep(300);
ok(await b.ev("document.getElementById('bot-potion').checked === true"), "ติ๊กยาแดง → ช่องเดิม bot-potion ถูกเปิด (main ส่ง server เหมือนเดิม)");
// จำกัดพื้นที่
await b.ev(`document.querySelector('#botw-ov [data-k="lim"]').click()`); await sleep(300);
ok(JSON.parse(await b.ev("localStorage.getItem('bot.x')")).limitOn === false, "ปิดจำกัดพื้นที่ → limitOn=false");
if (out) { await b.ev("document.querySelector('#botw-ov .bt-bd').scrollTop=0"); const r = await b.call("Page.captureScreenshot", { format: "png" }); writeFileSync(out, Buffer.from(r.data, "base64")); }
await b.ev(`document.querySelector('#botw-ov [data-close]').click()`);
ok(await b.ev("document.getElementById('botw-ov').hidden"), "ปิดหน้าต่าง");
done();
