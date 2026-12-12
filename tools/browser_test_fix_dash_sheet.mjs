// บั๊กชีตแดช: dashSheetFor ใช้ canvas เฟรมใบเดียวส่ง recolorSprite ซ้ำ → แคชพิกเซล/มาสก์ (คีย์ = ตัว canvas) ให้พิกเซลของเฟรมแรกกับทุกเฟรม
// เทสต์: ก) รูปลักษณ์ที่ย้อมสีผม/ตา ชีตแดชมีเฟรมต่างกันเท่ากับชีตต้นฉบับ (ไม่ใช่ทุกเฟรมเหมือนกัน) ข) ผมดำตาเทา = ทุกเฟรมตรงกับชีตต้นฉบับทุกไบต์ (ไม่เปลี่ยน)
// ต้องเปิด vite ก่อน: npx vite --config client/vite.config.ts --port 5304 · node tools/browser_test_fix_dash_sheet.mjs [พอร์ต]
import { launch, sleep, counter } from "./cdp_helper.mjs";
const port = process.argv[2] ?? "5304";
const b = await launch(9441), { ok, done } = counter();
await b.call("Page.navigate", { url: `http://localhost:${port}/fix-preview.html?map=ban-pak-ao&x=30&y=22` });
for (let i = 0; i < 80; i++) { await sleep(250); if (await b.ev("window.__joined===true").catch(() => false)) break; }
await sleep(800);
const r = JSON.parse(await b.ev(`(()=>{
  const s=window.__scene, out={};
  const cells=(im)=>{ const c=document.createElement('canvas'); c.width=im.width; c.height=im.height; const x=c.getContext('2d',{willReadFrequently:true}); x.drawImage(im,0,0); const rows=im.height/64, a=[];
    for(let r=0;r<rows;r++) for(let k=0;k<9;k++) a.push(Array.from(x.getImageData(k*64,r*64,64,64).data).join()); return a; };
  const base=cells(s.textures.get('dash_sheet').getSourceImage()); out.baseDistinct=new Set(base).size; out.n=base.length;
  for (const [h,e] of [['black','grey'],['crimson','green'],['blue','grey'],['black','red'],['silver','violet'],['blonde','brown']]) {
    const a=cells(s.textures.get(s.dashSheetFor({gender:'male',hair:h,eyes:e})).getSourceImage());
    out[h+'/'+e]={distinct:new Set(a).size, sameAsBase:a.filter((v,i)=>v===base[i]).length};
  }
  return JSON.stringify(out); })()`));
console.log(JSON.stringify(r));
ok(r.n === 36 && r.baseDistinct > 20, "ชีตต้นฉบับ 36 เฟรม มีเฟรมต่างกันหลายเฟรม", { n: r.n, baseDistinct: r.baseDistinct });
const plain = r["black/grey"];
ok(plain.sameAsBase === 36, "ผมดำตาเทา: ทุกเฟรมตรงกับชีตต้นฉบับ (ไม่เปลี่ยน)", plain);
for (const k of ["crimson/green", "blue/grey", "black/red", "silver/violet", "blonde/brown"]) ok(r[k].distinct === r.baseDistinct, `${k}: จำนวนเฟรมที่ต่างกัน = ชีตต้นฉบับ (${r.baseDistinct}) ไม่ใช่เหมือนกันหมด`, r[k]);
done();
