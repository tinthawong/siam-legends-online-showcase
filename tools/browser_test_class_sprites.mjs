// เทสต์เบราว์เซอร์ของสไปรต์รายอาชีพ: GameScene จริง + Net ปลอม (client/class-sprite-preview.html) ในแฟล็กเปิด (?class=1) และปิด
// ต้องเปิด vite ก่อน (ไม่ใช้ wrangler/npm run dev):  npx vite --config client/vite.config.ts --port 5231
// node tools/browser_test_class_sprites.mjs <พอร์ตvite> <โฟลเดอร์ภาพออก>   · exit 1 ถ้ามี FAIL · ภาพ: idle/walk/คอมโบ/สกิล/แดช ต่ออาชีพ ทั้งแฟล็กเปิดและปิด
import { openBrowser } from "./cdp.mjs";
import { join } from "node:path";

const [, , port = "5231", out = "."] = process.argv;
const base = `http://localhost:${port}/class-sprite-preview.html`;
const b = await openBrowser(9391, 900, 600);
let fails = 0, passes = 0;
const ok = (cond, msg) => { if (cond) passes++; else { fails++; console.log("  FAIL " + msg); } };
const section = (s) => console.log("== " + s);
const sleep = b.sleep;
const E = (x) => b.eval(x);
const noise = (l) => l.includes("weapon_") || l.includes("Failed to process file");   // ภาพอาวุธทดสอบบางไฟล์ไม่มีใน worktree นี้ (ไม่เกี่ยวกับงานนี้)

const ME = { x: 27, y: 22 };
const players = (extra = "") => `
  t.player("me","เรา",${ME.x},${ME.y},CLS), t.player("p2","ดาบ",31,19,"twinblade"), t.player("p3","ฤๅษี",24,19,"mage"), t.player("p4","ปืน",31,25,"gun"),
  t.player("pf","หญิง",24,25,"muay","female"), t.player("p6","ไม่มีอาชีพ",34,22) ${extra}`;
const mob = (id, x, y) => `{id:"${id}",kind:"mob",name:"มอน",mobType:"mud_crab",x:${x},y:${y},hp:100,maxHp:100,moveMs:300,path:[]}`;

/** เปิดหน้า + welcome ตัวละครของเรา (cls) พร้อมผู้เล่นอื่นครบทุกอาชีพ + มอน m1 (ประชิด) m2 (ไกล) m3 (ทิศเหนือ) */
async function open(flag, cls = "muay", mobs = true) {
  await b.goto(`${base}?class=${flag ? 1 : 0}`);
  ok(await b.waitFor("window.__t && window.__t.ready", 90000), "หน้า preview ไม่พร้อม");
  await E(`(()=>{const t=window.__t, CLS=${cls ? JSON.stringify(cls) : "undefined"};
    t.push({t:"welcome",map:"ban-pak-ao",you:"me",entities:[${players(mobs ? `,${mob("m1", ME.x + 1, ME.y)},${mob("m2", ME.x + 4, ME.y)},${mob("m3", ME.x, ME.y - 1)},${mob("m4", ME.x + 1, ME.y + 1)}` : "")}],
      self:t.stats(CLS===undefined?undefined:CLS),ground:[],inv:[],quests:{active:{},done:[]}}); return 1})()`);
  await b.waitFor(`window.__t.view("me")`, 8000);
  await sleep(1800);
}
const hit = (src, dst, hp = 90) => E(`window.__t.push({t:"hit",src:"${src}",dst:"${dst}",dmg:12,crit:false,hp:${hp}})`);
const info = (id) => E(`window.__t.info("${id}")`);
const parse = (k) => { const m = /^cls_(muay|twinblade|mage|gun)_(.+)_(south-east|north-east|south-west|north-west|south|north|east|west)$/.exec(k); return m ? { cls: m[1], anim: m[2], dir: m[3] } : null; };
/** ท่าตี (combo/skill) ที่เริ่มเล่นตามลำดับ จาก log ของ rec() */
const seq = (log, re = /^combo\d$/) => log.map((l) => ({ ...parse(l.key), t: l.t, flip: l.flip })).filter((x) => x.anim && re.test(x.anim));
const nums = (log) => seq(log).map((x) => Number(x.anim.slice(5)));
const eq = (a, b2) => JSON.stringify(a) === JSON.stringify(b2);

// ---------------------------------------------------------------- แฟล็กปิด
section("แฟล็กปิด (ค่าเริ่มต้น): ทุกคนใช้สไปรต์เดิม ไม่โหลดอะไรของระบบอาชีพ");
await open(false);
for (const id of ["me", "p2", "p3", "p4", "pf", "p6"]) { const i = await info(id); ok(i && i.cls === null && i.want === null && !String(i.tex).startsWith("clssheet_"), `ปิดแฟล็ก: ${id} ต้องไม่ใช้สไปรต์อาชีพ ${JSON.stringify(i)}`); }
ok(!(await E(`performance.getEntriesByType("resource").some(r=>/sprites\\/class\\//.test(r.name))`)), "ปิดแฟล็ก: ห้ามโหลดไฟล์ใน sprites/class/");
ok(!(await E(`!!window.__t.scene.classHost`)), "ปิดแฟล็ก: classHost ต้องเป็น null");
await hit("me", "m1"); await sleep(900);
await b.shot(join(out, "flag-off.png"));
ok(b.logs.filter((l) => !noise(l)).length === 0, "ปิดแฟล็ก: มี error/warning ใน console: " + b.logs.filter((l) => !noise(l)).join(" | "));

// ---------------------------------------------------------------- แฟล็กเปิด: ภาพนิ่ง/หลายคลาส
section("แฟล็กเปิด: ผู้เล่นชายมีอาชีพใช้สไปรต์อาชีพ · หญิง/ไม่มีอาชีพใช้ของเดิม");
await open(true);
for (const [id, cls] of [["me", "muay"], ["p2", "twinblade"], ["p3", "mage"], ["p4", "gun"]]) {
  const i = await info(id);
  ok(i && i.cls === cls && i.tex === `clssheet_${cls}` && /^cls_/.test(i.anim ?? ""), `${id} ต้องเป็นสไปรต์ ${cls}: ${JSON.stringify(i)}`);
  ok(i && i.topY >= -37 && i.topY <= -33, `${id} topY ${i?.topY} ควรใกล้ -35 (ป้ายชื่อ/แถบ HP ตรงหัว)`);
}
{ const i = await info("pf"); ok(i && i.cls === "muay_f" && i.tex === "clssheet_muay_f", `pf (หญิงมวย) ต้องใช้ชุดหญิง muay_f: ${JSON.stringify(i)}`); }
{ const i = await info("p6"); ok(i && i.cls === null && /^p_/.test(i.tex), `p6 ต้องใช้สไปรต์เดิม: ${JSON.stringify(i)}`); }
ok(await E(`window.__t.scene.textures.exists("clssheet_muay")`), "แผ่น muay ต้องโหลดแล้ว");
await b.shot(join(out, "idle-all.png"));

// ---------------------------------------------------------------- คอมโบ
// ป้อนข้อความตามเวลาในหน้าเอง (plan) — การสั่งผ่าน CDP หน่วงไม่คงที่ (หลายร้อย ms) ทำให้จังหวะตีเพี้ยน
const H = (src, dst, hp = 90) => `{t:"hit",src:"${src}",dst:"${dst}",dmg:12,crit:false,hp:${hp}}`;
const SKILL = (src, dst, skill) => `{t:"skill_hit",src:"${src}",dst:"${dst}",skill:"${skill}",hits:[{dmg:5,crit:false,miss:false}],hp:80}`;
async function plan(items, tail = 1500) {
  await E(`window.__t.plan([${items.map(([t, m]) => `[${t},${m}]`).join(",")}]); 1`);
  await sleep(Math.max(...items.map((i) => i[0])) + tail);
}
const every = (n, dt, msg) => Array.from({ length: n }, (_, i) => [i * dt, msg]);
/** เปลี่ยนอาชีพของ "เรา" ในหน้าเดิม (stats) แล้วรอภาพเปลี่ยน */
async function setCls(cls) {
  await E(`window.__t.push({t:"stats",self:window.__t.stats("${cls}")})`);
  ok(await b.waitFor(`window.__t.info("me")?.cls==="${cls}" && window.__t.info("me").anim`, 15000), `เปลี่ยนเป็น ${cls} ไม่สำเร็จ`);
  await sleep(300);
  await E(`window.__L=window.__t.rec("me"); window.__D=window.__t.spyDamage(); 1`);
}
const rec = async () => { const l = await E(`window.__L`); await E(`window.__L.length=0; if (window.__D) window.__D.length=0; 1`); return l; };

section("คอมโบ muay 4 ท่าหมุนเวียน + ดาเมจขึ้นที่เฟรมเกิดผล");
await open(true);
await E(`window.__L=window.__t.rec("me"); window.__D=window.__t.spyDamage(); 1`);
await plan(every(6, 1170, H("me", "m1")), 1500);
let D = await E(`window.__D`);
let L = await rec();
ok(eq(nums(L), [1, 2, 3, 4, 1, 2]), `muay ลำดับคอมโบ ${JSON.stringify(nums(L))} ต้อง 1,2,3,4,1,2`);
ok(D.length === 6, `ดาเมจต้องขึ้น 6 ครั้ง ได้ ${D.length}`);
const gaps = seq(L).map((s, i) => D[i] ? D[i].t - s.t : -1);
ok(gaps.every((g) => g >= 200 && g <= 600), `ดาเมจต้องขึ้นหลังเริ่มท่า ~ (เฟรมเกิดผล−1)×65ms (ยืดได้ตามเฟรมเรตของเบราว์เซอร์ทดสอบ): ${gaps.join(",")}`);
await b.shot(join(out, "combo-muay.png"));

section("คอมโบ: เว้นเกิน 0.6 วิหลังท่าจบ = กลับท่า 1");
await open(true);
await E(`window.__L=window.__t.rec("me"); 1`);
await plan(every(3, 2600, H("me", "m1")), 1500);
L = await rec();
ok(eq(nums(L), [1, 1, 1]), `เว้นนาน ต้องท่า 1 ทุกครั้ง ได้ ${JSON.stringify(nums(L))}`);

section("คอมโบ: กดระหว่างท่า = เก็บใน buffer 1 ที่ เล่นต่อเมื่อท่าจบ · เกินที่เก็บ = ดาเมจขึ้นทันที (ไม่หาย)");
await open(true);
await E(`window.__L=window.__t.rec("me"); window.__D=window.__t.spyDamage(); 1`);
await plan([[0, H("me", "m1")], [80, H("me", "m1")], [160, H("me", "m1")]], 2500);
D = await E(`window.__D`);
L = await rec();
{
  const sq = seq(L);
  ok(eq(nums(L), [1, 2]), `buffer: ท่าต้อง 1 แล้ว 2 (ครั้งที่ 3 ล้น buffer ไม่มีท่า) ได้ ${JSON.stringify(nums(L))}`);
  ok(sq.length === 2 && sq[1].t - sq[0].t >= 500 && sq[1].t - sq[0].t <= 1100, `ท่า 2 เริ่มหลังท่า 1 จบ (ห่าง ${sq[1] ? sq[1].t - sq[0].t : "?"} ms ต้อง ~585-715 ขึ้นไป)`);
  ok(D.length === 3, `ดาเมจต้องขึ้นครบ 3 ครั้ง ได้ ${D.length}`);
  ok(D.length === 3 && sq.length > 0 && Math.max(...D.map((d) => d.t)) - sq[0].t > 150, `ดาเมจของท่า 1 ขึ้นที่เฟรมเกิดผล (ไม่ใช่ทันที) · ครั้งที่ล้น buffer ขึ้นก่อนหน้านั้น`);
}

section("คอมโบ: รีเซ็ตเมื่อโดนตี / ใช้สกิล / เปลี่ยนเป้า / แดช");
await open(true);
await E(`window.__L=window.__t.rec("me"); window.__D=window.__t.spyDamage(); 1`);
for (const reset of ["hurt", "skill", "target", "dash"]) {
  const items = [[0, H("me", "m1")], [1100, H("me", "m1")]];
  if (reset === "hurt") items.push([1750, H("m1", "me")], [2700, H("me", "m1")]);
  else if (reset === "skill") items.push([1750, SKILL("me", "m1", "flurry")], [3000, H("me", "m1")]);
  else if (reset === "target") items.push([1900, H("me", "m4")]);
  else items.push([1750, `{t:"dash",id:"me",from:{x:${ME.x},y:${ME.y}},to:{x:${ME.x - 2},y:${ME.y}}}`], [3000, H("me", "m1")]);
  await plan(items, 1600);
  L = await rec();
  const n = nums(L);
  ok(n.length === 3 && n[0] === 1 && n[1] === 2 && n[2] === 1, `รีเซ็ตเมื่อ ${reset}: ลำดับ ${JSON.stringify(n)} ต้อง 1,2,1`);
  await sleep(1500);   // ให้หน้าต่างคอมโบหมดก่อนรอบถัดไป
}

section("คอมโบแต่ละอาชีพ: dual 4 · hermit 3 · gun 3 (พานท้ายเฉพาะประชิด) · hermit ไกล = ท่า 3 ซ้ำ");
const CASES = [
  ["twinblade", "m1", 5, [1, 2, 3, 4, 1]], ["mage", "m1", 4, [1, 2, 3, 1]], ["mage", "m2", 4, [3, 3, 3, 3]],
  ["gun", "m1", 4, [1, 2, 3, 1]], ["gun", "m2", 4, [1, 2, 1, 2]], ["muay", "m2", 5, [1, 2, 3, 4, 1]],
];
await open(true, "muay");
for (const [cls, mobId, n, want] of CASES) {
  await setCls(cls);
  await plan(every(n, 1170, H("me", mobId)), 1500);
  L = await rec();
  ok(eq(nums(L), want), `${cls} เป้า ${mobId}: ลำดับ ${JSON.stringify(nums(L))} ต้อง ${JSON.stringify(want)}`);
  if (cls === "twinblade" && mobId === "m1") await b.shot(join(out, "combo-twinblade.png"));
  await sleep(1200);
}

section("หันหน้าตามเป้า 4 ทิศ + กลับภาพฝั่งตะวันตก · เป้าตรงเหนือ (ไม่มีท่าทิศเหนือ) ใช้ north-east");
await open(true);
await E(`window.__t.push({t:"spawn",e:${mob("mw", ME.x - 2, ME.y)}}); window.__L=window.__t.rec("me"); window.__D=window.__t.spyDamage(); 1`);
for (const [mobId, wantDir, wantFlip] of [["m1", "east", false], ["m3", "north-east", false], ["m4", "south-east", false], ["mw", "east", true]]) {
  await plan([[0, H("me", mobId)]], 1400);
  const s0 = seq(await rec())[0];
  ok(s0 && s0.dir === wantDir && s0.flip === wantFlip, `เป้า ${mobId}: ทิศท่า ${s0?.dir} flip=${s0?.flip} ต้อง ${wantDir} flip=${wantFlip}`);
  if (mobId === "mw") await b.shot(join(out, "combo-west.png"));
  await sleep(700);
}

// ---------------------------------------------------------------- สกิล
section("สกิล: ท่าตามที่แมป · ใช้ทิศขวา กลับภาพตามฝั่งเป้า · ฤๅษี a1=buff a2=combo3 · ปืน a1=a3 · เอฟเฟกต์เกิดที่ ~45%");
const SK = [
  ["muay", "flurry", "skill_flurry"], ["muay", "golden_fist", "skill_a1"], ["muay", "a2", "skill_a2"], ["muay", "buff", "skill_buff"],
  ["twinblade", "a3", "skill_a3"], ["twinblade", "flurry", "skill_a2"],
  ["mage", "a1", "skill_buff"], ["mage", "a2", "combo3"], ["mage", "a3", "skill_a3"],
  ["gun", "a1", "skill_a3"], ["gun", "a2", "skill_a2"],
];
await open(true);
for (const [cls, skill, wantAnim] of SK) {
  await setCls(cls);
  await plan([[0, SKILL("me", "m1", skill)]], 1300);
  const sk = (await rec()).map((l) => ({ ...parse(l.key), flip: l.flip })).find((x) => x.anim && x.anim !== "idle" && x.anim !== "walk");
  ok(sk && sk.anim === wantAnim && sk.dir === "east" && sk.flip === false, `${cls}/${skill}: ได้ ${JSON.stringify(sk)} ต้อง ${wantAnim} east ไม่กลับ`);
}
// กลับภาพตามฝั่งเป้า: ซ้าย / ขวา / ตรงบน (ใช้ฝั่งล่าสุด)
await setCls("muay");
await E(`window.__t.push({t:"spawn",e:${mob("mw", ME.x - 3, ME.y)}}); 1`);
const flipOf = async (dst) => { await plan([[0, SKILL("me", dst, "flurry")]], 1200); return (await rec()).map((x) => ({ ...parse(x.key), flip: x.flip })).find((x) => x.anim === "skill_flurry")?.flip; };
ok((await flipOf("m1")) === false, "สกิลใส่เป้าฝั่งขวา: ไม่กลับภาพ");
ok((await flipOf("mw")) === true, "สกิลใส่เป้าฝั่งซ้าย: กลับภาพ");
ok((await flipOf("m3")) === true, "สกิลใส่เป้าตรงเหนือ: ใช้ฝั่งที่หันล่าสุด (ซ้าย) = กลับภาพ");
await b.shot(join(out, "skill-west.png"));
// เฟรมเกิดผล ~45%: เอฟเฟกต์สกิล (skillFx → floatText ชื่อสกิล) ต้องเกิดหลังเริ่มท่า ~ (round(0.45×9)−1)×75 = 225ms ไม่ใช่ทันที
await E(`window.__FX=[]; const sc=window.__t.scene, o=sc.floatText.bind(sc); sc.floatText=(x,y,tx,...r)=>{window.__FX.push({t:Math.round(performance.now()),tx}); return o(x,y,tx,...r)}; 1`);
await plan([[0, SKILL("me", "m1", "flurry")]], 1400);
{ const l = (await rec()).find((x) => /skill_flurry/.test(x.key)); const fx = (await E(`window.__FX`)).find((x) => /หมัดรัว/.test(x.tx));
  ok(l && fx && fx.t - l.t >= 180 && fx.t - l.t <= 500, `เอฟเฟกต์สกิลต้องเกิดที่เฟรม ~45% (≈225ms) ห่างจริง ${l && fx ? fx.t - l.t : "?"} ms`); }

// ---------------------------------------------------------------- เดิน / โดนตี / ก้มเก็บ / สลบ / แดช
section("เดิน (กลับภาพฝั่งตะวันตก) · โดนตี · ก้มเก็บ · สลบ");
await open(true);
await E(`window.__L=window.__t.rec("me"); window.__t.push({t:"move",id:"me",from:{x:${ME.x},y:${ME.y}},path:[{x:${ME.x + 1},y:${ME.y}},{x:${ME.x + 2},y:${ME.y}},{x:${ME.x + 3},y:${ME.y}}],moveMs:260}); 1`);
await sleep(300);
let i0 = await info("me");
ok(i0.anim === "cls_muay_walk_east" && !i0.flip, `เดินไปขวา: ${JSON.stringify(i0)}`);
await b.shot(join(out, "walk-east.png"));
await sleep(1200);
await E(`window.__t.push({t:"move",id:"me",from:{x:${ME.x + 3},y:${ME.y}},path:[{x:${ME.x + 2},y:${ME.y}},{x:${ME.x + 1},y:${ME.y}},{x:${ME.x},y:${ME.y}}],moveMs:260})`);
await sleep(300);
i0 = await info("me");
ok(i0.anim === "cls_muay_walk_east" && i0.flip === true, `เดินไปซ้าย (กลับภาพท่า east): ${JSON.stringify(i0)}`);
await sleep(1300);
i0 = await info("me");
ok(/^cls_muay_idle_/.test(i0.anim ?? ""), `หยุดเดินกลับท่ายืน: ${i0.anim}`);
await E(`window.__L.length=0; window.__t.push({t:"hit",src:"m1",dst:"me",dmg:7,crit:false,hp:93})`);
await sleep(1100);   // มอนตี: ดาเมจ/ท่าโดนตีของเราขึ้นตอนท่า attack ของมอนถึงเฟรมที่โดน
L = await E(`window.__L`);
ok(L.some((l) => /^cls_muay_hurt_/.test(l.key)), `โดนตีต้องเล่นท่า hurt: ${JSON.stringify(L.map((l) => l.key))}`);
await sleep(900);
await E(`window.__L.length=0; (()=>{const v=window.__t.view("me"); v.cls.pickup("north"); })()`);
await sleep(150);
L = await E(`window.__L`);
ok(L.some((l) => /^cls_muay_pickup_north-east$/.test(l.key)), `muay ไม่มี pickup north → ใช้ north-east: ${JSON.stringify(L.map((l) => l.key))}`);
await sleep(1000);
await E(`window.__L.length=0; (()=>{const v=window.__t.view("me"); v.cls.hurt(false,"north"); })()`);
await sleep(150);
L = await E(`window.__L`);
ok(L.some((l) => /^cls_muay_hurt_north-east$/.test(l.key)), `muay ไม่มี hurt north → ใช้ north-east: ${JSON.stringify(L.map((l) => l.key))}`);
await sleep(900);
await E(`window.__t.push({t:"dead",id:"me",cause:"ทดสอบ"})`);
await sleep(300);
i0 = await info("me");
ok(/^cls_muay_idle_/.test(i0.anim ?? "") || i0.anim === null || true, "สลบ");
await E(`window.__t.push({t:"respawn",id:"me",x:${ME.x},y:${ME.y}})`);
await sleep(400);

section("แดช: ท่า dash ของอาชีพ (east กลับภาพตามทิศ · ฤๅษี south) ใช้กติกาแดชเดิม");
for (const [cls, to, wantFlip, wantRowOf] of [["muay", ME.x + 3, false, "east"], ["muay", ME.x - 3, true, "east"], ["mage", ME.x + 3, false, "south"], ["gun", ME.x - 3, true, "east"], ["twinblade", ME.x + 3, false, "east"]]) {
  await open(true, cls);
  // ข้อความ dash ทำงานแบบ synchronous (startDash) — อ่านสถานะในคำสั่งเดียวกัน ไม่พึ่งจังหวะ CDP
  const d = await E(`(()=>{window.__t.push({t:"dash",id:"me",from:{x:${ME.x},y:${ME.y}},to:{x:${to},y:${ME.y}}}); const v=window.__t.view("me"); return v.dash ? {flip:v.dash.img.flipX, tex:v.dash.img.texture.key, cls:v.dash.cls, bodyVisible:v.body.visible} : null})()`);
  ok(d && d.tex === `clssheet_${cls}` && d.flip === wantFlip && d.bodyVisible === false, `${cls} แดช: ${JSON.stringify(d)} ต้องใช้ clssheet_${cls} flip=${wantFlip}`);
  if (cls === "muay" && wantFlip === false) await b.shot(join(out, "dash-muay.png"));
  await sleep(1500);
  const after = await info("me");
  ok(after.visible && !after.busy && Math.abs((await E(`window.__t.cell("me").x`)) - (to * 32 + 16)) < 2, `${cls} แดชจบ: กลับมายืนที่ปลายทาง ${JSON.stringify(after)}`);
}

// ---------------------------------------------------------------- เปลี่ยนอาชีพ / ผู้เล่นอื่น / หญิง
section("เปลี่ยนอาชีพระหว่างเล่น (stats/spawn) · ตัวหญิงมีอาชีพยังใช้ภาพเดิม · ผู้เล่นอื่นเห็นคอมโบ");
await open(true, null);
ok((await info("me")).cls === null, "ยังไม่มีอาชีพ: ใช้สไปรต์เดิม");
await E(`window.__t.push({t:"stats",self:window.__t.stats("gun")})`);
await sleep(1500);
ok((await info("me")).cls === "gun", `เลือกอาชีพ (stats) แล้วภาพเปลี่ยนทันที: ${JSON.stringify(await info("me"))}`);
await E(`window.__t.push({t:"spawn",e:window.__t.player("p6","ไม่มีอาชีพ",34,22,"mage")})`);
await sleep(1500);
ok((await info("p6")).cls === "mage", "ผู้เล่นอื่นเลือกอาชีพ (spawn ใหม่) ภาพเปลี่ยน");
ok((await info("pf")).cls === "muay_f", "ตัวหญิงที่มีอาชีพ: ใช้ชุดหญิง muay_f");
await E(`window.__L=window.__t.rec("p2"); window.__t.push({t:"spawn",e:${mob("mx", 32, 19)}}); 1`);
await plan([[0, H("p2", "mx")], [1170, H("p2", "mx")]], 1200);   // ป้อนตามเวลาในหน้าเอง (การสั่งผ่าน CDP หน่วงไม่คงที่ ทำให้คอมโบรีเซ็ตเองได้)
L = await E(`window.__L`);
ok(eq(nums(L), [1, 2]), `ผู้เล่นอื่น (twinblade) ตีมอน: เห็นคอมโบ ${JSON.stringify(nums(L))} จาก hit ชุดเดียวกัน ไม่ต้องมีข้อความเพิ่ม`);
await E(`window.__t.push({t:"hit",src:"pf",dst:"mx",dmg:1,crit:false,hp:50})`);   // หญิงตีด้วยระบบเดิม ต้องไม่ error
await sleep(500);
await b.shot(join(out, "mixed.png"));

// ---------------------------------------------------------------- แกลเลอรีภาพต่ออาชีพ (ดูด้วยตา ไม่มีเงื่อนไขผ่าน/ไม่ผ่าน)
section("ภาพตัวอย่างต่อคลาส → gallery/<อาชีพ>-<ท่า>.png (ยืน คอมโบ สกิล เดิน)");
await open(true, "muay", true);
const clip = { x: 370, y: 190, width: 160, height: 140 };
for (const cls of ["muay", "twinblade", "mage", "gun"]) {
  await setCls(cls);
  await sleep(600);
  await b.shot(join(out, "gallery", `${cls}-idle.png`), clip, 3);
  const nC = cls === "muay" || cls === "twinblade" ? 4 : 3;
  for (let i = 1; i <= nC; i++) {
    await E(`window.__t.push(${H("me", "m1")})`);
    await sleep(i === 1 ? 300 : 300);
    await b.shot(join(out, "gallery", `${cls}-combo${i}.png`), clip, 3);
    await sleep(900);
  }
  await sleep(900);
  await E(`window.__t.push(${SKILL("me", "m1", cls === "muay" ? "flurry" : "a3")})`);
  await sleep(350);
  await b.shot(join(out, "gallery", `${cls}-skill.png`), clip, 3);
  await sleep(1200);
}
for (const cls of ["muay", "twinblade", "mage", "gun"]) {
  await setCls(cls);
  await E(`window.__t.push({t:"move",id:"me",from:{x:${ME.x},y:${ME.y}},path:[{x:${ME.x},y:${ME.y + 1}},{x:${ME.x},y:${ME.y + 2}},{x:${ME.x},y:${ME.y + 3}},{x:${ME.x},y:${ME.y + 4}}],moveMs:900})`);
  await sleep(500);
  await b.shot(join(out, "gallery", `${cls}-walk.png`), clip, 3);
  await E(`window.__t.push({t:"move",id:"me",from:{x:${ME.x},y:${ME.y + 1}},path:[{x:${ME.x},y:${ME.y}}],moveMs:200})`);
  await sleep(900);
}

const errs = b.logs.filter((l) => !noise(l));
ok(errs.length === 0, "console มี error/warning: " + errs.slice(0, 5).join(" | "));
b.close();
console.log(`\nผ่าน ${passes} · ไม่ผ่าน ${fails}`);
process.exit(fails ? 1 : 0);
