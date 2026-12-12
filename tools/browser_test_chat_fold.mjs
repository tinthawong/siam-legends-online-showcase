// เทสต์เบราว์เซอร์ "แชทเริ่มพับบนมือถือ" บนหน้าพรีวิว HUD จริง (client/quest-tracker-hud-preview.html) ผ่าน Edge/CDP
// ต้องเปิด vite ก่อน (ไม่ใช้ wrangler):  npx vite --config client/vite.config.ts --port 5240
// node tools/browser_test_chat_fold.mjs <พอร์ต> [out.json]   · TABLE=1 พิมพ์ตารางเลย์เอาต์ (ใช้เทียบก่อน/หลัง) · exit 1 ถ้ามี FAIL
// ตรวจ: มือถือ (trackerMode ≠ pc: กว้าง ≤ 560 หรือสูง ≤ 450) เริ่มพับเหลือปุ่มแชท · PC เริ่มเปิดเหมือนเดิม · ปุ่มแชทไม่ทับแถวเมนู/แผงเควส/กรอบปาร์ตี้/จอยสติ๊ก/ปุ่มโจมตี
// ที่ 390×844 390×660 844×390 852×300 932×320 (+ PC 1366×768) ทั้ง ?hudbar=1 / ไม่ใส่ และ ?party=1 / ไม่ใส่ · ตัวบอกข้อความใหม่ตอนพับ (กระซิบ/ปาตี้/คำเชิญ) · ล้างเมื่อเปิด
import { writeFileSync } from "node:fs";
import { openBrowser } from "./cdp.mjs";

const [, , port = "5240", outJson] = process.argv;
const b = await openBrowser(9393, 1366, 768);
let passes = 0, fails = 0;
const ok = (c, m, info) => { if (c) passes++; else { fails++; console.log("  FAIL " + m + (info ? " " + JSON.stringify(info) : "")); } };
const E = (x) => b.eval(x);
const sleep = b.sleep;
// ซ็อกเก็ตแชทปลอม: ให้ทดสอบป้อนข้อความของ server เองได้
await b.call("Page.addScriptToEvaluateOnNewDocument", { source: `window.__socks=[]; class FS{constructor(u){this.url=u;this.readyState=1;window.__socks.push(this);setTimeout(()=>this.onopen&&this.onopen({}),0)} send(){} close(){this.readyState=3;this.onclose&&this.onclose({code:1000})}} FS.OPEN=1;FS.CONNECTING=0;FS.CLOSING=2;FS.CLOSED=3; window.WebSocket=FS;` });

const SIZES = [[390, 844], [390, 660], [844, 390], [852, 300], [932, 320]];
const OTHERS = ["#coin-menu", "#qa-track", "#party-ui", "#joystick", "#attack-btn", "#hud-card .hc", "#minimap-wrap", "#skill-bar", "#hud-exp", "#auto-btn", "#party-inv"];
const url = (hb, party, touch) => `http://localhost:${port}/quest-tracker-hud-preview.html?n=3&ready=1&offer=1&static=1&ctl=0&touch=${touch}${hb ? "&hudbar=1" : ""}${party ? "&party=1&partyn=3" : ""}&variant=chatfold`;
const MEASURE = `(()=>{
  const R=e=>{if(!e||!e.getClientRects().length||e.hidden)return null;const r=e.getBoundingClientRect();return r.width>0&&r.height>0?[r.left,r.top,r.right,r.bottom].map(Math.round):null};
  const chat=document.getElementById("chat"), coin=document.getElementById("chat-coin");
  const open=!!R(chat), mine=R(open?chat:coin);
  const hit=(a,b)=>!(a[2]<=b[0]||a[0]>=b[2]||a[3]<=b[1]||a[1]>=b[3]);
  const hits=[]; for(const s of ${JSON.stringify(OTHERS)}){const r=R(document.querySelector(s)); if(r&&mine&&hit(mine,r)) hits.push([s,r]);}
  return {open, cls:chat?chat.className:null, rect:mine, hits, badge:coin?coin.querySelector(".bd")?.textContent??"":null, vw:innerWidth, vh:innerHeight};
})()`;
const table = [];
async function load(vw, vh, hb, party) {
  const mob = vw < 1000 || vh < 600;
  await b.call("Emulation.setDeviceMetricsOverride", { width: vw, height: vh, deviceScaleFactor: 1, mobile: mob });
  await b.call("Emulation.setTouchEmulationEnabled", { enabled: mob, maxTouchPoints: 5 });
  await b.call("Emulation.setEmulatedMedia", { features: [{ name: "pointer", value: mob ? "coarse" : "fine" }, { name: "hover", value: mob ? "none" : "hover" }] });
  await b.goto(url(hb, party, mob ? 1 : 0));
  await b.waitFor(`!!document.getElementById("chat") || !!document.getElementById("chat-coin")`, 30000);
  await sleep(2200);
}

// QUICK=1: ข้ามตารางเลย์เอาต์ ตรวจแค่เริ่มพับ(390×844)/PC เปิด/ตัวบอก (ใช้กับ tools/mutation_chat_fold.mjs)
for (const [vw, vh] of process.env.QUICK ? [] : SIZES) for (const hb of [0, 1]) for (const party of [0, 1]) {
  await load(vw, vh, hb, party);
  const m = await E(MEASURE), tag = `${vw}×${vh} hudbar=${hb} party=${party}`;
  table.push({ tag, mode: m.open ? `เปิด(${m.cls})` : "พับ", rect: m.rect, hits: m.hits.map((h) => h[0]) });
  ok(!m.open, `${tag}: มือถือต้องเริ่มพับ (เหลือปุ่มแชท)`, { cls: m.cls });
  ok(!!m.rect && m.rect[0] >= 0 && m.rect[1] >= 0 && m.rect[2] <= vw && m.rect[3] <= vh, `${tag}: ปุ่มแชทอยู่ในจอ`, m.rect);
  // ข้อยกเว้นเดียวที่ทราบ: 852×300 + เมนูเดิม (hudbar=0) + กรอบปาร์ตี้ 3 คน → คอลัมน์ซ้ายไม่เหลือที่ให้ปุ่มเควส (ระหว่างกรอบปาร์ตี้ล่าง 238 กับแถบ EXP บน 282 เหลือ 44px < 46+ช่องไฟ) ปุ่มเควสทับปุ่มแชทได้ — รายงานเป็น INFO ไม่ซ่อน
  const tight = tag === "852×300 hudbar=0 party=1" && m.hits.length === 1 && m.hits[0][0] === "#qa-track";
  if (tight) console.log(`  INFO ${tag}: ปุ่มเควสทับปุ่มแชท (ไม่มีที่ว่างพอทั้งจอ)`, J(m.hits));
  else ok(m.hits.length === 0, `${tag}: ปุ่มแชทต้องไม่ทับสิ่งอื่น`, m.hits);
  if (process.env.SHOTS) await b.shot(`${process.env.SHOTS}/${vw}x${vh}_hb${hb}_p${party}.png`);
}

// PC: เริ่มแบบเดิมทุกประการ (เปิดแบบย่อ mc)
for (const [vw, vh] of process.env.QUICK ? [[1366, 768]] : [[1366, 768], [1917, 910]]) {
  await load(vw, vh, 1, 1);
  const m = await E(MEASURE), tag = `${vw}×${vh} (PC)`;
  table.push({ tag, mode: m.open ? `เปิด(${m.cls})` : "พับ", rect: m.rect, hits: m.hits.map((h) => h[0]) });
  ok(m.open && m.cls === "mc", `${tag}: PC ต้องเริ่มเปิดแบบย่อ (mc) เหมือนเดิม`, { open: m.open, cls: m.cls });
}

if (process.env.TABLE) for (const r of table) console.log(r.tag.padEnd(34), r.mode.padEnd(14), J(r.rect), r.hits.length ? "ทับ: " + r.hits.join(",") : "");
if (outJson) writeFileSync(outJson, JSON.stringify(table, null, 1));
// ตัวบอกข้อความใหม่ + ล้างเมื่อเปิด + พับกลับ (มือถือแนวตั้ง มีปาร์ตี้)
await load(390, 844, 0, 1);
const line = (ch, id, name, text, extra = {}) => `{t:"chat",line:{id:"l${Math.random()}",ch:"${ch}",from:{id:"${id}",name:"${name}"},text:"${text}",items:[],mentions:[],at:Date.now()${extra.to ? `,to:{id:"me",name:"ผู้ทดสอบ"}` : ""}}}`;
const send = (m) => E(`(()=>{const s=window.__socks.filter(x=>String(x.url).includes("/chat?")).at(-1); s.onmessage({data:JSON.stringify(${m})}); return window.__socks.length})()`);
const badge = async () => (await E(MEASURE)).badge;
ok((await E(MEASURE)).open === false && (await badge()) === "", "เริ่มพับ ไม่มีตัวเลข");
await send(line("whisper", "u2", "เพื่อน", "สวัสดี", { to: 1 }));
ok((await badge()) === "1", `กระซิบตอนพับ → ปุ่มแชทขึ้น 1 (ได้ "${await badge()}")`);
await send(line("party", "u3", "หัวหน้า", "ไปกัน"));
ok((await badge()) === "2", `ข้อความปาตี้ตอนพับ → 2 (ได้ "${await badge()}")`);
await send(`{t:"party_invited",from:{id:"u4",name:"ผู้ชวน"},ttlMs:30000}`);
ok((await badge()) === "3", `คำเชิญปาตี้ตอนพับ → 3 (ได้ "${await badge()}")`);
await E(`document.getElementById("chat-coin").click()`); await sleep(500);
{ const m = await E(MEASURE); ok(m.open && m.cls === "mc", "กดปุ่มแชท → เปิดแชท (mc)", m.cls); ok(m.badge === "", `เปิดแชท → ตัวเลขถูกล้าง (ได้ "${m.badge}")`); }
await E(`[...document.querySelectorAll("#chat .cbtn")].find(x=>x.getAttribute("aria-label")==="พับแชท").click()`); await sleep(400);
{ const m = await E(MEASURE); ok(!m.open && m.badge === "", "พับกลับด้วยปุ่มพับ → เหลือปุ่มแชท ไม่มีตัวเลขค้าง", m); }
await send(line("world", "u5", "คนอื่น", "ข้อความโลก"));
ok((await badge()) !== "", "ข้อความโลกตอนพับ → นับด้วย (ค่าตั้งต้น mini รวมทุกช่อง)");

const errs = b.logs.filter((l) => !/Failed to load resource|favicon|\/chat\?|WebSocket/.test(l));
ok(errs.length === 0, "console มี error: " + errs.slice(0, 4).join(" | "));
function J(x) { return JSON.stringify(x); }
b.close();
console.log(`\nผ่าน ${passes} · ไม่ผ่าน ${fails}`);
process.exit(fails ? 1 : 0);
