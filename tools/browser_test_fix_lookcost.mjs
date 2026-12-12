// อาการ 4 (ค้างเมื่อมีผู้เล่นอื่นเข้าจอ): สร้างตัวละครรูปลักษณ์ใหม่ (lookSprite) ทำให้เธรดหลักค้าง ~0.3–1.1 วินาทีต่อหน้าใหม่ (วัดแล้ว: walkShift 0.6 วินาที + อ่านพิกเซลกลับ canvas)
// เทสต์: ก) ผลสีผม/ตาหลังแคชมาสก์ ต้องตรงพิกเซลต่อพิกเซลกับอัลกอริทึมเดิม ข) ภาพผิว (skin) ตรงกติกาเดิม ค) งานต่อหน้าใหม่: จำนวน getImageData / การคำนวณ walkShift / การคิดมาสก์ ต้องไม่โตตามจำนวนหน้า ง) เวลาที่ค้างต่อหน้าใหม่
// ต้องเปิด vite ก่อน: npx vite --config client/vite.config.ts --port 5300 · node tools/browser_test_fix_lookcost.mjs [พอร์ต]
import { launch, sleep, counter } from "./cdp_helper.mjs";
const port = process.argv[2] ?? "5300";
const b = await launch(9420), { ok, done } = counter();
await b.call("Emulation.setDeviceMetricsOverride", { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
await b.call("Page.navigate", { url: `http://localhost:${port}/fix-preview.html?map=ban-pak-ao&x=30&y=22` });
for (let i = 0; i < 80; i++) { await sleep(250); if (await b.ev("window.__joined===true").catch(() => false)) break; }
await sleep(1200);
// ก) เทียบกับอัลกอริทึมเดิม (คัดลอกจาก recolor.ts ก่อนแก้): คิดมาสก์ใหม่ทุกครั้งจากภาพต้นฉบับ แล้วทาสีตามช่วงความสว่าง
const eq = await b.ev(`(()=>{
  const L = window.__look, s = window.__scene; const DIRS=['east','south-east','south','south-west','west','north-west','north','north-east'];
  const hsl=(r,g,b)=>{r/=255;g/=255;b/=255;const mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2; if(mx===mn) return [0,0,l]; const d=mx-mn, sa=l>0.5?d/(2-mx-mn):d/(mx+mn); const h=mx===r?(g-b)/d+(g<b?6:0):mx===g?(b-r)/d+2:(r-g)/d+4; return [h*60,sa,l]};
  const ref=(src,look)=>{ const cv=document.createElement('canvas'); cv.width=src.width; cv.height=src.height; const ctx=cv.getContext('2d',{willReadFrequently:true}); ctx.drawImage(src,0,0);
    const hr=L.HAIR_COLORS[look.hair]?.ramp, er=L.EYE_COLORS[look.eyes]?.ramp; if(!hr&&!er) return ctx.getImageData(0,0,cv.width,cv.height).data;
    const d=ctx.getImageData(0,0,cv.width,cv.height); const eyes=L.eyeMask(d), hair=L.hairMask(d,eyes);
    const ramp=(mask,[dk,lt])=>{ if(!mask.size) return; const ls=[...mask].map(i=>hsl(d.data[i*4],d.data[i*4+1],d.data[i*4+2])[2]); const lo=Math.min(...ls), hi=Math.max(...ls); let k=0; for(const i of mask){ const t=(ls[k++]-lo)/(hi-lo||1); for(let c=0;c<3;c++) d.data[i*4+c]=Math.round(dk[c]+(lt[c]-dk[c])*t);} };
    if(hr) ramp(hair,hr); if(er) ramp(eyes,er); return d.data; };
  let n=0, bad=0, first=null;
  for (const g of ['male','female']) for (const dir of DIRS) { const src=s.textures.get('base_'+g+'_'+dir).getSourceImage();
    for (const h of Object.keys(L.HAIR_COLORS)) for (const e of Object.keys(L.EYE_COLORS)) { const look={gender:g,hair:h,eyes:e}; const got=L.recolorSprite(src,look).getContext('2d').getImageData(0,0,src.width,src.height).data; const want=ref(src,look); n++;
      let same = got.length===want.length; for (let i=0; same && i<got.length; i++) if (got[i]!==want[i]) same=false; if(!same){bad++; first??={g,dir,h,e}} } }
  return {n,bad,first, masks: L.recolorStats().maskComputes};
})()`);
ok(eq.n === 576 && eq.bad === 0, `ก. สีผม/ตาหลังแคชมาสก์ ตรงอัลกอริทึมเดิมทุกพิกเซล (${eq.n} ภาพ = 2 เพศ × 8 ทิศ × 6 สีผม × 6 สีตา · ไม่ตรง ${eq.bad})`, eq);
ok(eq.masks <= 16, `ก. คิดมาสก์ตา/ผมแค่ครั้งเดียวต่อภาพต้นฉบับ (คิดจริง ${eq.masks} ครั้ง สำหรับ 16 ภาพต้นฉบับ)`, eq);
// ข–ง) สร้างตัวละครหน้าใหม่หลายหน้า วัดงานที่เกิดขึ้น
const looks = [["male", "crimson", "brown"], ["female", "blue", "grey"], ["male", "silver", "green"], ["female", "blonde", "violet"], ["male", "brown", "red"], ["female", "crimson", "gold"]];
const r = await b.ev(`(async()=>{
  const proto=CanvasRenderingContext2D.prototype, orig=proto.getImageData; let calls=0; proto.getImageData=function(...a){calls++; return orig.apply(this,a)};
  const out=[]; const L=window.__look;
  for (const [g,h,e] of ${JSON.stringify(looks)}) { const c0=calls, w0=L.walkShiftStats().computes, m0=L.recolorStats().maskComputes; const t0=performance.now();
    window.__nets.at(-1).emit({t:'spawn', e:{id:'nl'+out.length, kind:'player', name:'ใหม่', x:31+out.length, y:22, hp:100, maxHp:100, moveMs:150, path:[], look:{gender:g,hair:h,eyes:e}}});
    const ms=performance.now()-t0; out.push({g,h,e,ms:+ms.toFixed(0),getImageData:calls-c0,walkShift:L.walkShiftStats().computes-w0,masks:L.recolorStats().maskComputes-m0}); await new Promise(r=>setTimeout(r,250)); }
  proto.getImageData=orig; return out; })()`);
for (const x of r) console.log(`  ${x.g}/${x.h}/${x.e}: ค้าง ${x.ms} ms · getImageData ${x.getImageData} ครั้ง · walkShift ${x.walkShift} · คิดมาสก์ ${x.masks}`);
const later = r.slice(2);   // หน้าที่ 3 เป็นต้นไป: ทั้งสองเพศมีงานที่ใช้ร่วมกันคำนวณไว้แล้ว
ok(later.every((x) => x.walkShift === 0 && x.masks === 0), "ค. หน้าใหม่ที่ 3 เป็นต้นไป: ไม่คำนวณ walkShift/มาสก์ซ้ำเลย (งานที่ขึ้นกับภาพต้นฉบับถูกแชร์)", later);
ok(later.every((x) => x.getImageData <= 60), `ค. อ่านพิกเซลกลับ (getImageData) ≤ 60 ครั้งต่อหน้าใหม่ (จริง ${later.map((x) => x.getImageData).join(",")})`, later);
const med = [...later.map((x) => x.ms)].sort((a, c) => a - c)[Math.floor(later.length / 2)];
console.log(`  ง. เวลาค้างต่อหน้าใหม่ (มัธยฐาน ${med} ms) — แสดงอย่างเดียว ไม่ตัดสิน (เครื่องที่โหลดหนักแกว่งเป็น 2–3 เท่า · ก่อนแก้ ~900–1100 ms ที่หน้าแรกของเพศชาย) · ตัวตัดสินคือตัวนับงาน (ข้อ ค.) ซึ่งไม่ขึ้นกับความเร็วเครื่อง`);
// ข) ภาพผิวตรงกติกาเดิม: ทุกพิกเซลของ *_skin = พิกเซลของภาพตัวละครถ้าเข้าเงื่อนไขสีผิว ไม่งั้นโปร่งใส
const skin = await b.ev(`(()=>{ const s=window.__scene; let bad=0,n=0; for (const [g,h,e] of ${JSON.stringify(looks.slice(0, 3))}) { const prefix='p_'+g+'-'+h+'-'+e;
    for (const k of s.textures.getTextureKeys().filter(k=>k.startsWith('p_') && k.endsWith('_skin') && !k.includes('_in_'))) { const base=k.slice(0,-5); const img=s.textures.get(base)?.getSourceImage(); const sk=s.textures.get(k).getSourceImage(); if(!img||!sk) continue;
      const read=(im)=>{const c=document.createElement('canvas'); c.width=im.width; c.height=im.height; const x=c.getContext('2d',{willReadFrequently:true}); x.drawImage(im,0,0); return x.getImageData(0,0,im.width,im.height).data}; const a=read(img), b2=read(sk); n++;
      for (let i=0;i<a.length;i+=4){ const r=a[i],g2=a[i+1],bl=a[i+2]; const isSkin=r>180&&g2>100&&g2<190&&bl>70&&bl<170&&r-bl>40; const want=isSkin?a[i+3]:0; if (b2[i+3]!==want || (isSkin && (b2[i]!==r||b2[i+1]!==g2||b2[i+2]!==bl))) {bad++; break;} } } } return {n,bad}; })()`);
ok(skin.n > 20 && skin.bad === 0, `ข. ภาพผิว (skin) ตรงกติกาเดิมทุกภาพ (ตรวจ ${skin.n} ภาพ ไม่ตรง ${skin.bad})`, skin);
done();
