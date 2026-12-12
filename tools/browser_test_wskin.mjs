// เทสต์เบราว์เซอร์ของสกินอาวุธ (ร้านทอง): GameScene จริง + Net ปลอม (client/class-sprite-preview.html?class=1&fx=1)
// ต้องเปิด vite ก่อน:  npx vite --config client/vite.config.ts --port 5233
// node tools/browser_test_wskin.mjs <พอร์ตvite> <โฟลเดอร์ภาพออก>  · exit 1 ถ้ามี FAIL
// ตรวจ: ใส่สกินจากข้อความ wskin/welcome → มีภาพเอฟเฟกต์ทับอาวุธ · ถอด = หาย · ใช้สกิล (body ซ่อน) เอฟเฟกต์ยังวาด · เลขดาเมจชุดสกินขึ้นเมื่อผู้ใส่ตี
import { openBrowser } from "./cdp.mjs";
import { join } from "node:path";

const [, , port = "5233", out = "."] = process.argv;
const b = await openBrowser(9393, 900, 600);
let fails = 0, passes = 0;
const ok = (c, m) => { if (c) passes++; else { fails++; console.log("  FAIL " + m); } };
const E = (x) => b.eval(x), sleep = b.sleep;
const ME = { x: 27, y: 22 };
const mob = (id, x, y) => `{id:"${id}",kind:"mob",name:"มอน",mobType:"mud_crab",x:${x},y:${y},hp:1000,maxHp:1000,moveMs:300,path:[]}`;

for (const [cls, gender, skin, skill] of [["gun", "male", "light", "gunner_v1_a1"], ["twinblade", "male", "dark", "dual_v1_a1"], ["mage", "male", "light", "hermit_v1_a2"], ["muay", "female", "dark", "muay_v1_a1"], ["gun", "female", "dark", "gunner_v1_a3"]]) {
  console.log(`== ${cls} ${gender} ${skin}`);
  await b.goto(`http://localhost:${port}/class-sprite-preview.html?class=1&fx=1`);
  ok(await b.waitFor("window.__t && window.__t.ready", 90000), "หน้า preview ไม่พร้อม");
  await E(`(()=>{const t=window.__t; const me={...t.player("me","เรา",${ME.x},${ME.y},"${cls}","${gender}"), wskin:"${skin}"};
    t.push({t:"welcome",map:"ban-pak-ao",you:"me",entities:[me, ${mob("m1", ME.x + 2, ME.y)}],self:t.stats("${cls}"),ground:[],inv:[],quests:{active:{},done:[]}}); return 1})()`);
  await b.waitFor(`window.__t.view("me")`, 8000);
  await sleep(2500);
  const st = await E(`(()=>{const v=window.__t.view("me"); const w=v.wsk; return {kind:v.wskinKind, has:!!w, img:!!(w&&w.img), vis:!!(w&&w.img&&w.img.visible), cls:!!v.cls}})()`);
  ok(st.kind === skin && st.has && st.cls, `welcome.wskin → มีชั้นสกิน ${JSON.stringify(st)}`);
  ok(st.vis, `ภาพเอฟเฟกต์ทับอาวุธแสดง ${JSON.stringify(st)}`);
  await E(`window.__t.push({t:"hit",src:"me",dst:"m1",dmg:1234,crit:false,hp:900,element:null}); setTimeout(()=>window.__t.push({t:"hit",src:"me",dst:"m1",dmg:5678,crit:true,hp:800,element:null}),500); 1`);
  await sleep(1000);
  const nums = await E(`window.__t.scene.children.list.filter(o=>o.type==="Container"&&o.depth===100000&&o.list.some(c=>c.texture&&String(c.texture.key).startsWith("wsk_dmg|"))).length`);
  ok(nums >= 1, `เลขดาเมจชุดสกินขึ้น (${nums})`);
  await b.shot(join(out, `${cls}_${gender}_idle.png`));
  // ท่าสกิลที่เอฟเฟกต์วาดตัวละครเอง (body ซ่อน): เอฟเฟกต์อาวุธต้องวาดผ่าน __wskinCharHook
  await E(`(()=>{window.__WS=0; const h=globalThis.__wskinCharHook; globalThis.__wskinCharHook=(...a)=>{window.__WS++; return h(...a)}; window.__t.push({t:"cast",src:"me",dst:"m1",skill:"${skill}",name:"สกิล"}); return 1})()`);
  await sleep(500);
  const sk = await E(`(()=>{const v=window.__t.view("me"); return {bodyVis:v.body.visible, hook:window.__WS}})()`);
  await b.shot(join(out, `${cls}_${gender}_skill.png`));
  ok(!sk.bodyVis && sk.hook > 3, `ใช้สกิล (body ซ่อน) → เอฟเฟกต์อาวุธยังวาด ${JSON.stringify(sk)}`);
  await sleep(2500);
  await E(`window.__t.push({t:"wskin",id:"me",on:false}); 1`);
  await sleep(200);
  const off = await E(`(()=>{const v=window.__t.view("me"); return {kind:v.wskinKind??null, has:!!v.wsk, imgs:window.__t.scene.children.list.length}})()`);
  ok(!off.kind && !off.has, `ถอด → ชั้นสกินหาย ${JSON.stringify(off)}`);
  const errs = (b.logs ?? []).filter((l) => /error|Error|wskin/.test(l) && !/Failed to process file|weapon_/.test(l));
  ok(errs.length === 0, `ไม่มี error ในคอนโซล: ${errs.slice(0, 5).join(" | ")}`);
}
console.log(`ผ่าน ${passes} · ไม่ผ่าน ${fails}`);
await b.close?.();
process.exit(fails ? 1 : 0);
