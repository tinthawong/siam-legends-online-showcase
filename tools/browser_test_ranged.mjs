// เทสต์เบราว์เซอร์ของกระสุนสายปืน/ฤๅษี: GameScene จริง + Net ปลอม (client/class-sprite-preview.html) ใน ?class=1&ranged=1 และแฟล็กปิด · จอ 1366×768 และ 390×844
// ต้องเปิด vite ก่อน (ไม่ใช้ wrangler/npm run dev/พอร์ต 8787):  npx vite --config client/vite.config.ts --port 5231
// node tools/browser_test_ranged.mjs <พอร์ตvite> <โฟลเดอร์ภาพออก>   · exit 1 ถ้ามี FAIL
import { openBrowser } from "./cdp.mjs";
import { join } from "node:path";

const [, , port = "5231", out = "."] = process.argv;
const base = `http://localhost:${port}/class-sprite-preview.html`;
const SIZES = [[1366, 768], [390, 844]];
let fails = 0, passes = 0;
const ok = (cond, msg) => { if (cond) passes++; else { fails++; console.log("  FAIL " + msg); } };
const section = (s) => console.log("== " + s);
const noise = (l) => l.includes("weapon_") || l.includes("Failed to process file");   // ภาพอาวุธทดสอบบางไฟล์ไม่มีใน worktree (ไม่เกี่ยวกับงานนี้)

const ME = { x: 27, y: 22 };
const MG = { x: 24, y: 26 }, MU = { x: 36, y: 26 };
const mob = (id, x, y) => `{id:"${id}",kind:"mob",name:"มอน",mobType:"mud_crab",x:${x},y:${y},hp:100,maxHp:100,moveMs:300,path:[]}`;
const ents = [
  `t.player("me","ปืน",${ME.x},${ME.y},"gun")`, `t.player("mg","ฤๅษี",${MG.x},${MG.y},"mage")`, `t.player("mu","มวย",${MU.x},${MU.y},"muay")`,
  mob("mA", ME.x + 5, ME.y), mob("mD", ME.x + 1, ME.y + 1), mob("mB", MG.x + 5, MG.y), mob("mC", MU.x + 1, MU.y),
].join(",");

async function run(w, h, dbgPort) {
  console.log(`\n######## จอ ${w}×${h} ########`);
  const b = await openBrowser(dbgPort, w, h);
  const E = (x) => b.eval(x), sleep = b.sleep;
  const tag = `${w}x${h}`;
  const open = async (flags) => {
    await b.goto(`${base}${flags}`);
    ok(await b.waitFor("window.__t && window.__t.ready", 90000), `${tag} หน้า preview ไม่พร้อม`);
    await E(`(()=>{const t=window.__t; t.push({t:"welcome",map:"ban-pak-ao",you:"me",entities:[${ents}],
      self:t.stats("gun"),ground:[],inv:[],quests:{active:{},done:[]}}); return 1})()`);
    await b.waitFor(`window.__t.view("me") && window.__t.view("mA")`, 8000);
    await sleep(1800);
    await E(`window.__D=window.__t.spyDamage(); 1`);
  };
  const hit = (src, dst, hp = 90) => `{t:"hit",src:"${src}",dst:"${dst}",dmg:12,crit:false,hp:${hp}}`;
  const send = (m) => E(`window.__t.push(${m}); 1`);
  const shots = () => E(`(window.__t.scene.ranged ? window.__t.scene.ranged.log.slice() : null)`);
  const dmg = () => E(`window.__D.slice()`);
  const flying = () => E(`window.__t.scene.children.list.filter(o=>o.name==="rng_projectile_fx").length`);

  // ---------------------------------------------------------------- เปิดแฟล็ก
  section(`${tag} ?class=1&ranged=1: ปืนยิง mA ห่าง 5 ช่อง`);
  await open("?class=1&ranged=1");
  ok(await E(`!!window.__t.scene.ranged`), "scene.ranged ต้องโหลดแล้ว");
  const t0 = await E(`Math.round(performance.now())`);
  await send(hit("me", "mA"));
  await sleep(1500);
  let S = await shots(), D = await dmg();
  ok(S.length === 1 && S[0].cls === "gun", `ต้องมีกระสุนปืน 1 นัด ได้ ${JSON.stringify(S)}`);
  ok(S[0] && S[0].ms >= 200 && S[0].ms <= 300, `เวลาบิน ~ (160px−จุดปล่อย)/600 ≈ 250ms ได้ ${S[0]?.ms}`);
  ok(D.length === 1, `ดาเมจต้องขึ้น 1 ครั้ง ได้ ${D.length}`);
  const gap = D[0] && S[0] ? D[0].t - S[0].t : -1;
  ok(gap >= S[0].ms - 40 && gap <= S[0].ms + 160, `ดาเมจขึ้นเมื่อกระสุนถึงเป้า (หลังปล่อย ${gap}ms ควร ≈ ${S[0]?.ms}ms)`);
  ok(S[0] && S[0].t > t0 + 100, "กระสุนปล่อยที่เฟรมเกิดผลของท่าตี (หลังได้ข้อความ > 100ms) ไม่ใช่ทันที");
  ok((await flying()) === 0, "กระสุนถูกทำลายหลังถึงเป้า");

  section(`${tag} ฤๅษี (ผู้เล่นอื่น) ยิง mB ห่าง 5 ช่อง — เห็นกระสุนด้วย`);
  await E(`window.__t.scene.ranged.log.length=0; window.__D.length=0; 1`);
  await send(hit("mg", "mB"));
  await sleep(1500);
  S = await shots(); D = await dmg();
  ok(S.length === 1 && S[0].cls === "mage", `ต้องมีกระสุนฤๅษี 1 นัด ได้ ${JSON.stringify(S)}`);
  ok(D.length === 1 && D[0].t - S[0].t >= S[0].ms - 40, "ดาเมจของฤๅษีขึ้นหลังกระสุนถึง");

  section(`${tag} ไม่มีกระสุน: นักมวยตีประชิด / ปืนตีประชิด (พานท้าย)`);
  await E(`window.__t.scene.ranged.log.length=0; window.__D.length=0; 1`);
  await send(hit("mu", "mC"));
  await send(hit("me", "mD"));
  await sleep(1500);
  S = await shots(); D = await dmg();
  ok(S.length === 0, `ประชิดห้ามมีกระสุน ได้ ${JSON.stringify(S)}`);
  ok(D.length === 2, `ดาเมจประชิดขึ้นตามเดิม 2 ครั้ง ได้ ${D.length}`);

  section(`${tag} สกิลหมัดรัว 4 ครั้งจากระยะ 5: กระสุน 4 นัด ดาเมจแต่ละนัดขึ้นเมื่อถึง`);
  await E(`window.__t.scene.ranged.log.length=0; window.__D.length=0; 1`);
  await send(`{t:"skill_hit",src:"me",dst:"mA",skill:"flurry",hits:[1,2,3,4].map(i=>({dmg:i,crit:false,miss:false})),hp:70}`);
  await sleep(2200);
  S = await shots(); D = await dmg();
  ok(S.length === 4, `ต้องมีกระสุน 4 นัด ได้ ${S.length}`);
  ok(D.length === 4, `ดาเมจ 4 ครั้ง ได้ ${D.length}`);
  ok(S.length === 4 && D.length === 4 && S.every((s, i) => D[i].t - s.t >= s.ms - 40), "ดาเมจแต่ละนัดขึ้นหลังกระสุนของนัดนั้นถึง");
  ok(S.length === 4 && S.every((s) => Math.abs(s.ms - S[0].ms) <= 8), "ทุกนัดความเร็วคงที่ (เวลาบินเท่ากันเมื่อระยะเท่ากัน)");

  section(`${tag} ภาพกลางทาง (ชะลอเวลา) + กระสุนอยู่ในจอ`);
  await E(`window.__t.scene.ranged.log.length=0; window.__D.length=0; const s=window.__t.scene; s.time.timeScale=0.04; s.tweens.timeScale=0.04; s.anims.globalTimeScale=0.04; 1`);
  await send(hit("me", "mA"));
  ok(await b.waitFor(`window.__t.scene.children.list.filter(o=>o.name==="rng_projectile_fx").length>0`, 20000), "ต้องเห็นกระสุนในฉาก");
  await sleep(300);
  const pos = await E(`(()=>{const s=window.__t.scene, o=s.children.list.find(o=>o.name==="rng_projectile_fx"); if(!o) return null; const cam=s.cameras.main, v=cam.worldView;
    const sx=(o.x-v.x)*cam.zoom, sy=(o.y-v.y)*cam.zoom; return {x:o.x,y:o.y,sx,sy,w:innerWidth,h:innerHeight,kids:o.list.length}})()`);
  ok(pos && pos.sx >= 0 && pos.sx <= pos.w && pos.sy >= 0 && pos.sy <= pos.h, `กระสุนอยู่ในกรอบจอ ${JSON.stringify(pos)}`);
  ok(pos && pos.kids === 3, "กระสุนประกอบจาก หาง+รัศมี+หัว 3 ชิ้น");
  await b.shot(join(out, `ranged-mid-${tag}.png`));
  await E(`const s2=window.__t.scene; s2.time.timeScale=1; s2.tweens.timeScale=1; s2.anims.globalTimeScale=1; 1`);
  await sleep(1500);
  ok((await flying()) === 0, "คืนเวลาปกติแล้วกระสุนถึงเป้าและหายไป");
  ok((await dmg()).length === 1, "ดาเมจขึ้นหลังกระสุนถึง");
  ok(b.logs.filter((l) => !noise(l)).length === 0, `${tag} แฟล็กเปิด: มี error/warning ใน console: ` + b.logs.filter((l) => !noise(l)).join(" | "));

  // ---------------------------------------------------------------- ปิดแฟล็ก
  section(`${tag} แฟล็กปิด (ไม่มี ?ranged=1): ไม่โหลดโค้ดกระสุน ดาเมจขึ้นตามเดิม`);
  await open("?class=1");
  ok(await E(`window.__t.scene.ranged === null`), "ปิดแฟล็ก: scene.ranged ต้องเป็น null");
  ok(!(await E(`performance.getEntriesByType("resource").some(r=>/rangedFx|rangedModel/.test(r.name))`)), "ปิดแฟล็ก: ห้ามโหลดไฟล์กระสุน");
  await send(hit("me", "mA"));
  await sleep(1500);
  D = await dmg();
  ok(D.length === 1, `ปิดแฟล็ก: ดาเมจขึ้น 1 ครั้งตามเดิม ได้ ${D.length}`);
  ok((await flying()) === 0, "ปิดแฟล็ก: ไม่มีกระสุนในฉาก");
  await b.shot(join(out, `ranged-off-${tag}.png`));
  ok(b.logs.filter((l) => !noise(l)).length === 0, `${tag} แฟล็กปิด: มี error/warning ใน console: ` + b.logs.filter((l) => !noise(l)).join(" | "));
  b.close();
}

for (const [i, [w, h]] of SIZES.entries()) await run(w, h, 9400 + i);
console.log(`\n${fails ? "FAIL" : "PASS"} · ผ่าน ${passes} · ไม่ผ่าน ${fails}`);
process.exit(fails ? 1 : 0);
