// ดูภาพเอฟเฟกต์สกิลบอสปู่ร้อยพระใน GameScene จริง (ลาน puroi-boss) · ต้องเปิด vite (npm run dev:client) ก่อน
// npx tsx tools/gen_puroi_plans.ts > plans.json แล้ว node tools/browser_test_puroi_fx.mjs <พอร์ต vite> <plans.json> <โฟลเดอร์ภาพ> [skill,...]
// ได้ <สกิล>_<n>.png ทีละช่วงเวลา · exit 1 ถ้าฉากไม่พร้อม/ภาพบอสหรือภาพเอฟเฟกต์ไม่โหลด/มี error ใน console
import { openBrowser } from "./cdp.mjs";
import { readFileSync } from "node:fs";
import { join } from "node:path";
const [, , port = "5173", plansPath = "plans.json", out = "scratch-puroi", only = ""] = process.argv;
const PLANS = JSON.parse(readFileSync(plansPath, "utf8").replace(/^﻿/, ""));
const SK = only ? only.split(",") : Object.keys(PLANS);
const b = await openBrowser(9393, 1100, 720);
const E = (x) => b.eval(x), sleep = b.sleep;
await b.goto(`http://localhost:${port}/class-sprite-preview.html`);
if (!(await b.waitFor("window.__t && window.__t.ready", 90000))) { console.log("FAIL preview ไม่พร้อม"); process.exit(1); }
const boss = `{id:"b1",kind:"mob",name:"ปู่ร้อยพระ",mobType:"puroi_boss_hell",x:24,y:15,hp:15500000,maxHp:15500000,moveMs:600,path:[]}`;
await E(`window.__t.push({t:"welcome",map:"puroi-boss",you:"me",entities:[window.__t.player("me","เรา",24,19,"muay"),window.__t.player("p2","เพื่อน",31,20,"gun"),${boss}],self:window.__t.stats("muay"),ground:[],inv:[],quests:{active:{},done:[]}})`);
if (!(await b.waitFor(`window.__t.view("b1") && window.__t.scene.textures.exists("puroi_boss_idle_0")`, 90000))) { console.log("FAIL บอสไม่ขึ้น/ภาพบอสไม่โหลด", b.logs.slice(-6)); process.exit(1); }
if (!(await b.waitFor(`window.__t.scene.textures.exists("prfx_yantra_circle") && window.__t.scene.textures.exists("prfx_amulet_red")`, 60000))) { console.log("FAIL ภาพเอฟเฟกต์ปู่ร้อยพระไม่โหลด"); process.exit(1); }
await sleep(800);
let fails = 0;
for (const id of SK) {
  const p = PLANS[id];
  await E(`(()=>{const n=Date.now();window.__t.push({t:"boss_skill_start",boss:"b1",skill:"${id}",name:${JSON.stringify(p.name)},startAt:n,srvNow:n,seed:11,plan:${JSON.stringify(p.plan)},element:"dark",form:0})})()`);
  const dur = p.plan.durMs, shots = (process.env.AT ? process.env.AT.split(",").map((x) => Number(x)) : [0.15, 0.45, 0.75, 0.95].map((f) => Math.round(dur * f)));   // AT=ms,ms… = ถ่ายตามเวลาที่ระบุ
  let last = 0;
  for (const [i, t] of shots.entries()) { await sleep(Math.max(0, t - last)); last = t; await b.shot(join(out, `${id}_${i}.png`)); }
  await sleep(Math.max(0, dur - last) + 600);
}
const errs = b.logs.filter((l) => /error|Error|TypeError/.test(l) && !/favicon|404/.test(l));
if (errs.length) { console.log("console error:", errs.slice(0, 6)); fails++; }
console.log(fails ? "FAIL" : `OK ${SK.length} ท่า`);
process.exit(fails ? 1 : 0);
