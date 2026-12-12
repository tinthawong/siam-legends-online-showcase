// ดูภาพเอฟเฟกต์นักมวยสายคชสาร (MuayKachaVfx) ใน GameScene จริง (สไปรต์อาชีพ ?class=1&fx=1): ท่าจากแผ่น kacha-poses.png + เอฟเฟกต์ · ต้องเปิด vite ก่อน: npx vite --config client/vite.config.ts --port 5232
// node tools/browser_test_kacha_skills.mjs <พอร์ต> <โฟลเดอร์ภาพ> [skill,...]  → <สกิล>_<ลำดับ>.png (ภาพย่อต่อเนื่อง ต่อกันเป็นแผงด้วย python ได้) · exit 1 ถ้าเอฟเฟกต์ไม่เล่น/มี error
import { openBrowser } from "./cdp.mjs";
import { join } from "node:path";
const [, , port = "5232", out = "scratch-arch", only = ""] = process.argv;
const SK = only ? only.split(",") : ["muay_kacha_a1","muay_kacha_a2","muay_kacha_a3","muay_kacha_u1","muay_kacha_t1","muay_kacha_t2","muay_kacha_b1"];
const b = await openBrowser(9392, 900, 600);
const E = (x) => b.eval(x), sleep = b.sleep;
await b.goto(`http://localhost:${port}/class-sprite-preview.html?class=1&fx=1`);
if (!(await b.waitFor("window.__t && window.__t.ready", 90000))) { console.log("FAIL preview ไม่พร้อม"); for (const l of b.logs.slice(-12)) console.log("  " + l.slice(0, 300)); process.exit(1); }
const mob = (id, x, y) => `{id:"${id}",kind:"mob",name:"มอน",mobType:"mud_crab",x:${x},y:${y},hp:100,maxHp:100,moveMs:300,path:[]}`;
await E(`(()=>{const t=window.__t; t.push({t:"welcome",map:"ban-pak-ao",you:"me",entities:[t.player("me","เรา",27,22,"muay","${process.env.GENDER ?? "male"}"),${mob("m1", 31, 22)},${mob("m2", 32, 21)},${mob("m3", 31, 24)},${mob("m4", 24, 22)}],self:t.stats("muay"),ground:[],inv:[],quests:{active:{},done:[]}}); return 1})()`);
await b.waitFor(`window.__t.view("me")`, 8000);
const FEM = process.env.GENDER === "female";   // GENDER=female: นักมวยหญิง (แผ่นท่า muay_f/<สาย>-poses.png โหลดเมื่อใช้สกิลครั้งแรก → ร่ายรอบอุ่นเครื่องก่อน)
if (!(await b.waitFor(`window.__t.info("me")?.cls==="${FEM ? "muay_f" : "muay"}" && (${FEM} || window.__t.scene.textures.exists("muayK_skill_poses"))`, 150000))) { console.log("FAIL สไปรต์อาชีพนักมวย/แผ่นท่าคชสารไม่โหลด"); process.exit(1); }
if (FEM) { await E(`window.__t.push({t:"cast",src:"me",skill:"${SK[0]}",name:"x",lv:5,dst:"m1",tg:["m1"]})`); if (!(await b.waitFor(`["muayTF","muayCF","muayKF"].every((k)=>window.__t.scene.textures.exists(k+"_skill_poses"))`, 60000))) { console.log("FAIL แผ่นท่าหญิงไม่โหลด"); process.exit(1); } await sleep(3500); }
await sleep(1500);
if (process.env.SLOW) await E(`(()=>{const k=${process.env.SLOW},o=window.requestAnimationFrame.bind(window),t0=performance.now();window.requestAnimationFrame=(cb)=>o((ts)=>cb(t0+(ts-t0)*k));})()`);   // ถ่วงเวลาเกม (ดูท่าทีละเฟรม)
let fails = 0;
for (const id of SK) {
  const buff = id.endsWith("_b1");
  if (buff) await E(`window.__t.push({t:"fx",id:"me",list:[{k:"${id}",ms:9000}]})`);
  await E(`window.__t.push({t:"cast",src:"me",skill:"${id}",name:"x",lv:5,dst:"${process.env.DST ?? "m1"}",tg:["${process.env.DST ?? "m1"}","m2","m3","m4"]})`);
  if (process.env.WALK) await E(`setTimeout(()=>window.__t.push({t:"move",id:"me",from:{x:27,y:22},path:[{x:26,y:23},{x:25,y:24},{x:24,y:25}],moveMs:300}),${process.env.WALK})`);   // WALK=ms: ผู้ร่ายเดินออกกลางท่า (นักปืน: เอฟเฟกต์ต้องค้างที่เดิม ตัวละครเดินปกติ)
  const n = process.env.SLOW ? 40 : 24;
  for (let i = 0; i < n; i++) { await b.shot(join(out, `${id}_${String(i).padStart(2, "0")}.png`), { x: 330, y: 110, width: 480, height: 300 }); await sleep(0); }
  await sleep(buff ? 500 : 1200);
  const vis = await E(`window.__t.view("me").body.visible`);
  if (!vis) { fails++; console.log(`FAIL ${id}: ตัวละครยังถูกซ่อนหลังจบท่า`); }
  if (buff) await E(`window.__t.push({t:"fx",id:"me",list:[]})`);
  await sleep(600);
}
const errs = b.logs.filter((l) => /^(EXC|ERROR)/.test(l));
for (const l of errs.slice(0, 8)) { fails++; console.log("  " + l.slice(0, 300)); }
console.log(fails ? `ไม่ผ่าน ${fails}` : "ผ่าน", "· ภาพที่", out);
b.close();
process.exit(fails ? 1 : 0);
