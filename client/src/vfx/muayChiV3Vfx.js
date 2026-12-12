// มวยลมปราณ V3 (ผู้ใช้ส่ง 2026-10-20 · Downloads/muay_chi_demo (1).html) — ชื่อ global เปลี่ยนเป็น MuayChiV3Vfx (ไม่ชนชุดเดิม muayChiVfx.js) · แก้สำหรับเกม: opts.dashTo / opts.noTimeWarp / ท่ากระโดดใช้เฟรม 0–6 · ห่อที่ client/src/classSprites/vfx/muayV2C.ts
// MuayChiVfx — นักมวยไทย สายปราณ (Lv.250) · 6 ท่าต่อสู้ + บัฟ 1 · Canvas 2D วาดด้วยโค้ด · ธีมหยกเขียวมรกต · กดแล้วใช้เลย ไม่ชาร์จ · ใช้กับแมพในเกมได้
//   'palm'  ฝ่ามือสะท้านปราณ (c1)      : พุ่งฟาดฝ่ามือ 2 ครั้ง (500%) แล้วฝ่ามือสะท้านปราณ 1,300% · รวม 2,300%
//   'wave'  คลื่นปราณกระแทกกลับ (c2)    : ยืนอยู่กับที่ ปล่อยคลื่นปราณวิ่งไปหาเป้า 600% แล้วคลื่นใหญ่ 1,400% ผลักศัตรูถอยไกล · รวม 2,000%
//   'bind'  ตรึงปราณชีพจร (c3)          : จิ้มจุดชีพจร 5 ครั้ง (200%) แล้วโซ่ปราณตรึงทุกตัว 1,000% มึน/ตรึง 1.5 วิ · รวม 2,000%
//   'great' ฝ่ามือมหาปราณ (c4, ท่าใหญ่) : ฝ่ามือยักษ์จากฟ้ากดลงทั้งแผ่นดิน 800% + 3,700% (มึน 1 วิ) · รวม 4,500%
//   'heal'  ปราณฟื้นกาย (c5)            : ฟื้นกาย ปราณเขียวไหลขึ้น 3 จังหวะ → opts.onHeal({tick,hp,part}) hp = % เลือดสูงสุดที่ควรฟื้น (ค่าตั้งเอง 4/4/6)
//   'seal'  สะกดปราณศัตรู (c6)          : ปล่อยหมัดปราณพุ่งใส่ 2 ครั้ง (350%) แล้วหมัดปราณใหญ่ทุกตัวพร้อมตราสะกดปราณลงบนศัตรูทุกตัว 900% + info.seal=4 (ห้ามใช้สกิล 4 วิ) ปราณไหลเข้าตัวเรา · รวม 1,600%
//   'focus' สมาธิปราณสมบูรณ์ (cb1, บัฟ)  : ดอกบัวปราณเรืองรอบตัว ลูกปราณโคจร ชีพจรสงบทุก 1.4 วิ (opts.duration/loop)
//   alias: c1..c6 = palm/wave/bind/great/heal/seal · cb1/buff = focus
// API เหมือน MuayV3KachaVfx/MuayTigerVfx: new MuayChiVfx(skill,seed,{targets:[{x}],onHit,onHeal,ghost,atk,numbers,tilePx,loop,duration})
//   onHit(i,{part,pct,mul,dmg,push,up,stun,seal,big,x,y}) · seal = วินาทีที่ห้ามใช้สกิล (0 = ไม่มี) · heal/focus ไม่มีเป้า
// ท่าสไปรต์ใช้แถวเดิมของแผ่นมวย: พุ่ง 47 · หมัด/ฝ่ามือ 46/38/37/40/42 · บัฟ 13 · เสี้ยวคลื่น/ระเบิด/วงพื้นใช้ชีตไฟที่เจนไว้ สลับสีเป็นเขียวหยกตอนฝัง
(function (root) {
  const SHEET_ROW={idle:22,dash:47,coil:59,huge:42,crouch:14,leap:16,buff:13,jab:46,twin:38,straight:37,lunge:40,guard:44,round:1,kick2:2,flyk:10,knee:52,flyknee:58};
  const DUR={palm:1.5,wave:1.4,bind:1.5,great:1.7,heal:2.3,seal:1.5,focus:3.4}, NAME={palm:'ฝ่ามือสะท้านปราณ',wave:'คลื่นปราณกระแทกกลับ',bind:'ตรึงปราณชีพจร',great:'ฝ่ามือมหาปราณ',heal:'ปราณฟื้นกาย',seal:'สะกดปราณศัตรู',focus:'สมาธิปราณสมบูรณ์'}, RANGE={palm:6,wave:7,bind:5,great:7,heal:0,seal:6,focus:0};
  const ALIAS={c1:'palm',c2:'wave',c3:'bind',c4:'great',c5:'heal',c6:'seal',cb1:'focus',buff:'focus'};
  const EM=[[0, 0, 104, 78], [105, 0, 208, 155]]; // อะตลาสช้างวิญญาณ [x,y,w,h] 0 = เล็ก 104px · 1 = ใหญ่ 208px (หันขวา เท้าอยู่ล่าง)
  const KM=[[0, 0, 62, 55], [63, 0, 84, 88], [148, 0, 96, 108], [245, 0, 93, 106], [339, 0, 83, 80], [423, 0, 96, 99], [520, 0, 94, 97], [615, 0, 89, 82]]; // อะตลาสเสี้ยวเตะไฟ 0-3 = เสี้ยวโต · 4-7 = ระเบิด/ฝุ่น
  const KK={img:null,ok:false}; if(typeof Image!=='undefined'){KK.img=new Image();KK.img.onload=()=>{KK.ok=true};(globalThis.__lazyVfxImg??={q:[],go:false}).go?(KK.img.src='/vfx/muayChiV3Vfx/0-061b1b3d.png'):globalThis.__lazyVfxImg.q.push([KK.img,'/vfx/muayChiV3Vfx/0-061b1b3d.png'])}
  const NM=[[0, 0, 44, 44], [45, 0, 56, 77], [102, 0, 67, 100], [170, 0, 62, 95], [233, 0, 91, 66], [325, 0, 96, 94], [422, 0, 96, 107], [519, 0, 85, 93]]; // อะตลาสเสาเข่า 0-3 = เสาพุ่ง · 4-7 = คลื่นกระแทกพื้น (จุดยึดกลางล่าง)
  const KN={img:null,ok:false}; if(typeof Image!=='undefined'){KN.img=new Image();KN.img.onload=()=>{KN.ok=true};(globalThis.__lazyVfxImg??={q:[],go:false}).go?(KN.img.src='/vfx/muayChiV3Vfx/1-a8c22915.png'):globalThis.__lazyVfxImg.q.push([KN.img,'/vfx/muayChiV3Vfx/1-a8c22915.png'])}
  const AM=[[0, 0, 206, 224], [207, 0, 211, 170], [419, 0, 211, 170], [631, 0, 210, 173], [842, 0, 207, 217], [1050, 0, 210, 194], [1261, 0, 211, 183], [1473, 0, 206, 194]]; // อะตลาสช้างวิญญาณทอง-ฟ้า 0-3 = วิ่ง · 4 = ยืนสองขา · 5 = กระทืบ · 6 = พุ่งก้มงา · 7 = สลายเป็นแสง (จุดยึดกลางล่าง)
  const EA={img:null,ok:false}; if(typeof Image!=='undefined'){EA.img=new Image();EA.img.onload=()=>{EA.ok=true};void 0}
  const CM=[[0, 0, 74, 89], [75, 0, 82, 96], [158, 0, 84, 99], [243, 0, 78, 86], [322, 0, 80, 90], [403, 0, 81, 91], [485, 0, 81, 88], [567, 0, 69, 82]]; // อะตลาสรอยกรงเล็บ 0-3 = สามรอยโตขึ้น · 4 = กากบาท · 5 = ห้ารอยตั้งทุบพื้น · 6 = วงกรงเล็บ · 7 = จาง
  const CLA={img:null,ok:false}; if(typeof Image!=='undefined'){CLA.img=new Image();}
  const TM=[[0, 0, 123, 86], [124, 0, 132, 85], [257, 0, 124, 111], [382, 0, 127, 100], [510, 0, 123, 114], [634, 0, 131, 99], [766, 0, 129, 83], [896, 0, 124, 96]]; // อะตลาสเสือวิญญาณ 0 ย่อ · 1 กระโจน · 2 ตะปบลง · 3 ลงพื้น · 4 ยืนคำราม · 5 ตะปบกวาด · 6 พุ่งต่ำ · 7 สลายเป็นไฟ (หันขวา จุดยึดกลางล่าง)
  const TGA={img:null,ok:false}; if(typeof Image!=='undefined'){TGA.img=new Image();}
  const RM=[[0, 0, 58, 63], [59, 0, 95, 103], [155, 0, 117, 114], [273, 0, 87, 102], [361, 0, 113, 107], [475, 0, 132, 129], [608, 0, 133, 98], [742, 0, 125, 97]]; // อะตลาสคำราม 0-3 = คลื่นเสียงโค้ง · 4-5 = หัวเสือคำราม · 6 = วงไฟพื้น · 7 = วงไฟจาง
  const RSA={img:null,ok:false}; if(typeof Image!=='undefined'){RSA.img=new Image();RSA.img.onload=()=>{RSA.ok=true};(globalThis.__lazyVfxImg??={q:[],go:false}).go?(RSA.img.src='/vfx/muayChiV3Vfx/2-46baba85.png'):globalThis.__lazyVfxImg.q.push([RSA.img,'/vfx/muayChiV3Vfx/2-46baba85.png'])}
  const FM=[[0, 0, 47, 40], [48, 0, 97, 73], [146, 0, 89, 58], [236, 0, 90, 46], [327, 0, 88, 75], [416, 0, 97, 87], [514, 0, 97, 88], [612, 0, 94, 82]]; // อะตลาสหมัดปราณ 0-3 = หมัดบิน (หมัดอยู่ขวา) · 4-5 = ระเบิดกระทบ · 6-7 = ตราสะกดบนพื้น
  const CF={img:null,ok:false}; if(typeof Image!=='undefined'){CF.img=new Image();CF.img.onload=()=>{CF.ok=true};(globalThis.__lazyVfxImg??={q:[],go:false}).go?(CF.img.src='/vfx/muayChiV3Vfx/3-dd4c7a1c.png'):globalThis.__lazyVfxImg.q.push([CF.img,'/vfx/muayChiV3Vfx/3-dd4c7a1c.png'])}
  const PM=[[0, 0, 60, 76], [61, 0, 77, 94], [139, 0, 75, 102], [215, 0, 63, 94], [279, 0, 56, 88], [336, 0, 72, 88], [409, 0, 75, 88], [485, 0, 62, 88]]; // อะตลาสฝ่ามือ/โซ่ 0-1 = ฝ่ามือเล็ก/ใหญ่ · 2 = ฝ่ามือยักษ์กดลง · 3 = สลาย · 4-7 = โซ่ ตรึง เสาตรึง โซ่แตก
  const CP={img:null,ok:false}; if(typeof Image!=='undefined'){CP.img=new Image();CP.img.onload=()=>{CP.ok=true};(globalThis.__lazyVfxImg??={q:[],go:false}).go?(CP.img.src='/vfx/muayChiV3Vfx/4-41d0485d.png'):globalThis.__lazyVfxImg.q.push([CP.img,'/vfx/muayChiV3Vfx/4-41d0485d.png'])}
  const WA={img:null,ok:false}; if(typeof Image!=='undefined'){WA.img=new Image();WA.img.onload=()=>{WA.ok=true};(globalThis.__lazyVfxImg??={q:[],go:false}).go?(WA.img.src='/vfx/muayChiV3Vfx/5-39830a40.png'):globalThis.__lazyVfxImg.q.push([WA.img,'/vfx/muayChiV3Vfx/5-39830a40.png'])}
  const WM=[[0, 0, 107, 87], [107, 0, 194, 126], [301, 0, 192, 176], [493, 0, 168, 140], [661, 0, 184, 174], [845, 0, 182, 158], [1027, 0, 200, 135], [1227, 0, 199, 122]];
  const LA={img:null,ok:false}; if(typeof Image!=='undefined'){LA.img=new Image();LA.img.onload=()=>{LA.ok=true};(globalThis.__lazyVfxImg??={q:[],go:false}).go?(LA.img.src='/vfx/muayChiV3Vfx/6-49d76886.png'):globalThis.__lazyVfxImg.q.push([LA.img,'/vfx/muayChiV3Vfx/6-49d76886.png'])}
  const LM=[[0, 0, 136, 130], [136, 0, 156, 189], [292, 0, 163, 214], [455, 0, 133, 191], [588, 0, 131, 123], [719, 0, 165, 141], [884, 0, 165, 186], [1049, 0, 151, 181]];
  const MA={img:null,ok:false}; if(typeof Image!=='undefined'){MA.img=new Image();MA.img.onload=()=>{MA.ok=true};(globalThis.__lazyVfxImg??={q:[],go:false}).go?(MA.img.src='/vfx/muayChiV3Vfx/7-ecce9b5d.png'):globalThis.__lazyVfxImg.q.push([MA.img,'/vfx/muayChiV3Vfx/7-ecce9b5d.png'])}
  const MM=[[0, 0, 177, 109], [177, 0, 191, 180], [368, 0, 195, 194], [563, 0, 174, 135], [737, 0, 194, 163], [931, 0, 198, 178], [1129, 0, 197, 180], [1326, 0, 189, 144]];
  const ELE={img:null,ok:false}; if(typeof Image!=='undefined'){ELE.img=new Image();ELE.img.onload=()=>{ELE.ok=true};void 0}
  const OX=2, OY=-30;
  class MuayChiVfx {
    static get DURATION(){return DUR} static get NAMES(){return NAME} static get RANGE_TILES(){return RANGE} static get SIZE(){return {w:384,h:144,cx:72,sy:35,cell:64}}
    constructor(skill='palm', seed=5, opts){
      skill=ALIAS[skill]||skill; if(!DUR[skill])skill='palm';
      const o=opts||{}, self=this, CX=70, FY=118, T=o.tilePx||32, cur=skill;
      const T0={palm:0,wave:0,bind:0,great:0,heal:0,seal:0,focus:0};
      const NF=function(){}, NG={addColorStop(){}}, NULLCTX=new Proxy(NF,{get:(_,k)=>(k==='createRadialGradient'||k==='createLinearGradient')?()=>NG:NF,set:()=>true}); let drawn=true,frames_=0,dashX=0;
      const SK={palm:{T:DUR.palm},wave:{T:DUR.wave},bind:{T:DUR.bind},great:{T:DUR.great},heal:{T:DUR.heal},seal:{T:DUR.seal},focus:{T:DUR.focus}}; if(cur==='focus')SK.focus.T=o.loop?1e9:Math.max(2,+o.duration||DUR.focus);
      let t=0,fired={},P=[],R=[],DN=[],TR=[],D=[],shake=0,flash=0,flashC='255,240,200',dim=0,slow=1,slowT=0,hs=0,dtU=0,X=null,running=false,stopping=false,seedv=seed>>>0||1;
      const rnd=(a=1,b)=>{seedv=(seedv*1664525+1013904223)>>>0;const r=seedv/4294967296;return b===undefined?r*a:a+r*(b-a)}, cl=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)), eo=q=>1-Math.pow(1-cl(q),3), ei=q=>Math.pow(cl(q),3);
      const ghost=(row,f,x,y,al)=>{ if(o.ghost) o.ghost(X,SHEET_ROW[row],f,x,y,al); };
      function glow(x,y,r,rgb,a){X.globalCompositeOperation='lighter';const g=X.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,`rgba(${rgb},${a})`);g.addColorStop(1,`rgba(${rgb},0)`);X.fillStyle=g;X.fillRect(x-r,y-r,r*2,r*2);X.globalCompositeOperation='source-over'}
      function arc(cx,cy,rx,ry,c,th,a0,a1,al=1,add=true){if(rx<=0||ry<=0)return;X.globalAlpha=cl(al);if(add)X.globalCompositeOperation='lighter';X.strokeStyle=c;X.lineWidth=th;X.beginPath();X.ellipse(Math.round(cx),Math.round(cy),rx,ry,0,a0,a1);X.stroke();X.globalCompositeOperation='source-over';X.globalAlpha=1}
      function rect(x,y,w,h,c,al=1,add=false){X.globalAlpha=cl(al);if(add)X.globalCompositeOperation='lighter';X.fillStyle=c;X.fillRect(Math.round(x),Math.round(y),w,h);X.globalCompositeOperation='source-over';X.globalAlpha=1}
      function pt(p){const q=Object.assign({x:0,y:0,vx:0,vy:0,g:0,l:.6,s:1,c:'#fff',add:true,d:0},p);q.m=q.l;P.push(q)}
      function burst(x,y,n,sp,cols,l,g=0,up=0){for(let i=0;i<n;i++){const a=rnd(6.283),s=sp*rnd(.3,1);pt({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s*.7-up,g,l:l*rnd(.6,1.3),s:rnd()<.3?2:1,c:cols[(rnd()*cols.length)|0]})}}
      function ringFx(x,y,rmax,col,l,th=3,ry=.32){R.push({x,y,rmax,col,l,m:l,th,ry,age:0})}
      function dmg(x,y,v,big){if(o.numbers)DN.push({x,y,v,l:1.1,m:1.1,big})}
      function once(k,at,fn){if(!fired[k]&&t>=at){fired[k]=1;fn()}}
      function shk(v){shake=Math.max(shake,v)}


      const ATK=o.atk||150, val=pct=>Math.round(ATK*pct/100);
      const def={palm:[140,165,120,195],wave:[190,215,165,240],bind:[130,155,110,180],great:[160,185,135,215],heal:[],seal:[150,175,128,205],focus:[]}[cur];
      const mkD=()=>{D=(o.targets&&o.targets.length?o.targets.slice(0,8).map(p=>p.x):def).map(x=>({x:CX+x,x0:CX+x}))};
      // H: แจ้ง host ว่าศัตรูลำดับ i โดนจริง
      function H(i,info){const d=D[i];if(!d)return;const pct=info.pct||0;if(i===0||info.big)dmg(d.x+rnd(-14,14),FY-38+rnd(-10,4),val(pct),!!info.big);if(o.onHit)o.onHit(i,Object.assign({part:'main',pct,mul:1,dmg:val(pct),push:0,up:0,stun:0,big:false,x:d.x0-OX,y:20},info))}
      const order=()=>D.map((d,i)=>i).sort((a,b)=>Math.abs(D[a].x0-D[0].x0)-Math.abs(D[b].x0-D[0].x0));
      const sky=(x,life,w,h)=>TR.push({sky:1,x,l:life,m:life,w,h});
      

      // ช้างวิญญาณ: i=0 เล็ก 1 ใหญ่ · (x,y)=กึ่งกลางเท้า · sc=ขนาด · rot=เอียง (หมุนรอบเท้าหลัง) · gl=แสงทองเสริม
      function nspr(i,x,yb,sc,al,add){ if(!KN.ok)return false;const q=NM[i],w=q[2]*sc,h=q[3]*sc;X.save();X.globalAlpha=cl(al);if(add)X.globalCompositeOperation='lighter';X.drawImage(KN.img,q[0],q[1],q[2],q[3],Math.round(x-w/2),Math.round(yb-h),Math.round(w),Math.round(h));X.restore();return true}
      function cspr(i,x,y,sc,al,rot,flip,add){ if(!CLA.ok)return false;const q=CM[i],w=q[2]*sc,h=q[3]*sc;X.save();X.translate(Math.round(x),Math.round(y));if(rot)X.rotate(rot);if(flip)X.scale(-1,1);X.globalAlpha=cl(al);if(add)X.globalCompositeOperation='lighter';X.drawImage(CLA.img,q[0],q[1],q[2],q[3],Math.round(-w/2),Math.round(-h/2),Math.round(w),Math.round(h));X.restore();return true}
      function rspr(i,x,y,sc,al,flip,add){ if(!RSA.ok)return false;const q=RM[i],w=q[2]*sc,h=q[3]*sc;X.save();X.translate(Math.round(x),Math.round(y));if(flip)X.scale(-1,1);X.globalAlpha=cl(al);if(add)X.globalCompositeOperation='lighter';X.drawImage(RSA.img,q[0],q[1],q[2],q[3],Math.round(-w/2),Math.round(-h/2),Math.round(w),Math.round(h));X.restore();return true}
      function sp2(A,M,i,x,y,sc,al,mode,add){ if(!A.ok)return false;const q=M[i],w=q[2]*sc,h=q[3]*sc,ox=mode==='r'?-w*.85:-w/2,oy=mode==='b'?-h:-h/2;X.save();X.globalAlpha=cl(al);if(add)X.globalCompositeOperation='lighter';X.drawImage(A.img,q[0],q[1],q[2],q[3],Math.round(x+ox),Math.round(y+oy),Math.round(w),Math.round(h));X.restore();return true}
      function tspr(i,x,yb,sc,al){ if(!TGA.ok)return false;const q=TM[i],w=q[2]*sc,h=q[3]*sc;X.save();X.globalAlpha=cl(al);X.drawImage(TGA.img,q[0],q[1],q[2],q[3],Math.round(x-w/2),Math.round(yb-h),Math.round(w),Math.round(h));X.restore();return true}
      function aspr(i,x,yb,sc,al){ if(!EA.ok)return false;const q=AM[i],w=q[2]*sc,h=q[3]*sc;X.save();X.globalAlpha=cl(al);X.drawImage(EA.img,q[0],q[1],q[2],q[3],Math.round(x-w/2),Math.round(yb-h),Math.round(w),Math.round(h));X.restore();return true}
      function kspr(i,x,y,sc,al,rot,add,flip){ if(!KK.ok)return false;const q=KM[i],w=q[2]*sc,h=q[3]*sc;X.save();X.translate(Math.round(x),Math.round(y));if(rot)X.rotate(rot);if(flip)X.scale(-1,1);X.globalAlpha=cl(al);if(add)X.globalCompositeOperation='lighter';X.drawImage(KK.img,q[0],q[1],q[2],q[3],Math.round(-w/2),Math.round(-h/2),Math.round(w),Math.round(h));X.restore();return true}
      function ele(i,x,y,sc,al,rot,gl){ const m=EM[i],w=m[2]*sc,h=m[3]*sc; if(!ELE.ok){X.globalAlpha=cl(al);X.fillStyle='#6a9ad8';X.fillRect(x-w/2,y-h,w,h);X.globalAlpha=1;return false}
        X.save();X.translate(Math.round(x-w*.2),Math.round(y));if(rot)X.rotate(rot);X.globalAlpha=cl(al);X.drawImage(ELE.img,m[0],m[1],m[2],m[3],Math.round(-w*.3),Math.round(-h+3*sc),Math.round(w),Math.round(h));
        if(gl){X.globalCompositeOperation='lighter';X.globalAlpha=cl(al)*gl;X.drawImage(ELE.img,m[0],m[1],m[2],m[3],Math.round(-w*.3),Math.round(-h+3*sc),Math.round(w),Math.round(h))}
        X.restore();X.globalAlpha=1;X.globalCompositeOperation='source-over';return true}
      const crack=(x,l,n)=>TR.push({crack:1,x,l,m:l,ang:Array.from({length:n||9},(_,i)=>i/(n||9)*6.283+rnd(-.2,.2)),len:Array.from({length:n||9},()=>rnd(30,85))});
      function drawCrack(g,dt,i){g.l-=dt;if(g.l<=0){TR.splice(i,1);return}const q=g.l/g.m,gr=cl((1-q)*5);X.globalCompositeOperation='lighter';g.ang.forEach((a,j)=>{const L=g.len[j]*gr;X.strokeStyle=`rgba(255,${170+j*8},60,${q})`;X.lineWidth=2;X.beginPath();let x=g.x,y=FY+4;X.moveTo(x,y);for(let s2=1;s2<=5;s2++){x=g.x+Math.cos(a)*L*s2/5+rnd(-3,3);y=FY+4+Math.sin(a)*L*s2/5*.3;X.lineTo(x,y)}X.stroke()});X.globalCompositeOperation='source-over'}
      const BC=c=>c[0]==='#'?'#'+c.slice(5,7)+c.slice(1,3)+c.slice(3,5):(a=>a[2]+','+a[0]+','+a[1])(c.split(',')),RGBA=(r,g,b,a)=>`rgba(${b},${r},${g},${a})`;
      const GOLD=['#eafff6','#9ff7d2','#3fe6a8','#12b884','#08634c'];
      const S={};
      // ===== คอมโบหมัด: เครื่องยนต์กลาง =====
      const EXT={jab:['jab',6],twin:['twin',8],straight:['straight',6],lunge:['lunge',6],huge:['huge',8],roar:['buff',5],side:['kick2',7],round:['round',6],flyk:['flyk',5],knee:['knee',7],flyknee:['flyknee',4]};
      const KIND={jab:'p',twin:'p',straight:'p',lunge:'p',huge:'p',roar:'r',side:'k',round:'k',flyk:'k',knee:'n',flyknee:'n'};
      const CYC=['jab','twin','straight','twin','jab','lunge','twin','straight'];
      function star(x,y,sz,rot){TR.push({star:1,x,y,s:sz,l:.16,m:.16,rot:rot||0})}
      function streak(x1,y1,x2,y2,w){TR.push({streak:1,x1,y1,x2,y2,w,l:.1,m:.1})}
      function combo(cfg){const hits=cfg.hits,last=hits[hits.length-1];
       return {
        pose(){const tx=D[0]?D[0].x0:CX+150,dx=cfg.hop?cfg.hop.dx:(cfg.still?0:o.dashTo!=null?cl(+o.dashTo,0,8*T):cl(tx-46-CX,0,8*T));dashX=dx;const ox=dx*eo(t/cfg.dash);
          if(t<cfg.dash){if(cfg.hop){const q=cl(t/cfg.dash);return{row:'leap',f:Math.min(6,Math.floor(q*7)),ox,oy:-cfg.hop.h*Math.sin(Math.PI*q)}}if(cfg.leap){const q=cl(t/cfg.dash);return{row:'leap',f:Math.min(6,Math.floor(q*7)),ox,oy:-cfg.leap*Math.sin(Math.PI*q)}}return{row:'dash',f:4+Math.min(2,Math.floor(t/cfg.dash*3)),ox,oy:0}}
          if(cfg.wind&&t>=cfg.wind[0]&&t<last.at)return{row:'coil',f:t<cfg.wind[0]+.12?5:6,ox:dx,oy:0};
          let k=-1;for(let i=0;i<hits.length;i++)if(t>=hits[i].at)k=i;
          if(k>=0&&t-hits[k].at<(hits[k].fin?.28:(KIND[hits[k].pose]==='p'?.055:.075))){const e=EXT[hits[k].pose];return{row:e[0],f:e[1],ox:dx,oy:hits[k].oy||0}}
          if(t<last.at+.7)return{row:'guard',f:5,ox:dx,oy:0};return{row:'idle',f:0,ox:dx,oy:0}},
        back(dt){const tx=D[0].x0,dx=dashX,ox=dx*eo(t/cfg.dash),px=CX+ox,hy=FY-30,lo=(cfg.leap&&t<cfg.dash)?-cfg.leap*Math.sin(Math.PI*cl(t/cfg.dash)):0;
          once('go',0,()=>{if(false){for(let k=0;k<4;k++)streak(CX-6,hy-14+k*9,tx-18,hy-14+k*9,9-k*1.5);TR.push({gh:1,x:CX+dx*.35,y:FY,f:4,row:'dash',l:.3,m:.3});TR.push({gh:1,x:CX+dx*.7,y:FY,f:5,row:'dash',l:.26,m:.26})}flash=.4;flashC=BC('255,235,170');ringFx(CX,FY-2,46,BC('#ffe27a'),.3,3);burst(CX,FY-6,16,110,[GOLD[0],GOLD[2],'#d8c8a0'],.45,120)});
          // ช่วงพุ่ง: เงา + เส้นสปีด
          if(t<cfg.dash+.02&&!cfg.still&&!cfg.hop){TR.push({gh:1,x:px,y:FY+lo,f:cfg.leap?4:4,row:cfg.leap?'leap':'dash',l:.22,m:.22});for(let k=0;k<5;k++)rect(px-26-((k*41+t*1400)%70),FY-18-k*7,16+k%3*8,1,GOLD[0],.8,true);for(let i=0;i<4;i++)pt({x:px-rnd(4,14),y:FY-rnd(0,6),vx:-rnd(40,150),vy:-rnd(10,40),l:.4,c:['#b8a888','#d8c8a0','#8a7a60'][i%3],s:2+(i&1),add:false})}
          dim=Math.max(dim,(cfg.dim||.3)*cl(t/.15)*(t>last.at+.4?cl(1-(t-last.at-.4)/.5):1));
          if(cfg.wind&&t>=cfg.wind[0]&&t<last.at){const q=cl((t-cfg.wind[0])/(last.at-cfg.wind[0])),fx=px+22,fy=FY-28;dim=Math.max(dim,.78*cl((t-cfg.wind[0])/.12));glow(fx,fy,14+q*46,BC('255,170,50'),.5+.5*q);glow(fx,fy,6+q*16,BC('255,250,210'),.9*q);
            for(let i=0;i<4;i++){const a=rnd(6.283),r=60+rnd(30);pt({x:fx+Math.cos(a)*r,y:fy+Math.sin(a)*r*.7,vx:-Math.cos(a)*r*5,vy:-Math.sin(a)*r*3.5,l:.2,c:[GOLD[0],GOLD[2],GOLD[3]][i%3]})}
            arc(px,FY-2,30+q*30,10+q*10,GOLD[1],2,0,6.3,.5+q*.5);if(Math.random()<.5)rect(rnd(380),FY-rnd(110),1+rnd(2),50+rnd(60),BC('#fffbe0'),.55,true)}
          hits.forEach((h,k)=>once('h'+k,h.at,()=>{const lv=h.lvl,jy=hy+rnd(-8,8),ix=tx-12+rnd(-3,3),sd=k%2?-1:1;
            if(!h.fin){shk([2.5,4][lv]);hs=Math.max(hs,[.022,.04][lv]);}
            const kd=KIND[h.pose]||'p';
            if(kd==='r'){}else if(kd==='p'){streak(px+10,hy+(k%2?5:-5),ix,jy,[5,8][lv]);star(ix,jy,[16,26][lv]||16,rnd(1));ringFx(ix,jy,[20,30][lv]||20,k%2?GOLD[1]:BC('#fffbe0'),.2,2,1.1)}
            else if(kd==='k'){streak(px+8,FY-16+(h.oy||0),ix,jy,[7,10][lv]);TR.push({slash:1,x:ix-4,y:jy,R:[28,40][lv],tilt:rnd(-.5,.5)+(k%2?.35:-.35),l:.18,m:.18});TR.push({kimp:1,x:ix,y:FY-30,sc:[.55,.9][lv],l:.36,m:.36});for(let i=0;i<4;i++)pt({x:ix,y:FY-3,vx:rnd(40,160),vy:-rnd(10,60),l:.4,c:'#d8c8a0',s:2,add:false})}
            else{streak(px+6,FY-12+(h.oy||0),ix,jy+4,[6,9][lv]);TR.push({spike:1,x:ix,y:jy,l:.2,m:.2,w:[9,14][lv],h:[56,84][lv]});TR.push({kring:1,x:ix,sc:[.6,.95][lv],l:.4,m:.4});star(ix,jy,[12,20][lv]||12,rnd(1))}
            for(let i=0;i<5;i++){const a=rnd(-1.2,1.2);pt({x:ix,y:jy,vx:Math.cos(a)*rnd(80,220),vy:Math.sin(a)*rnd(80,200)-20,l:.3,c:[GOLD[0],GOLD[1],GOLD[2]][i%3],s:i&1?2:1})}
            if(k%2===0)pt({x:ix+rnd(-8,8),y:FY-3,vx:rnd(-20,40),vy:-rnd(10,40),l:.5,c:'#b8a888',s:3,add:false,d:1});
            if(cfg.hitfx)cfg.hitfx(h,k,ix,jy,px,tx);
            if(h.fin){cfg.finisher(h,tx,px,hy)}
            H(0,{part:h.part,pct:h.pct,mul:1,big:!!h.fin,push:h.push||30,up:h.up||0,stun:h.stun||0,seal:h.seal||0});
            D.forEach((d,i)=>{if(i){H(i,{part:h.part,pct:Math.round(h.pct*.7),mul:.7,push:(h.push||30)+(d.x0>tx?20:-20),up:h.fin?(h.up||0)*.6:0,stun:h.stun||0,seal:h.seal||0});if(h.fin||k%3===0){star(d.x0,FY-28,h.fin?24:12,rnd(1));burst(d.x0,FY-26,h.fin?14:5,90,[GOLD[0],GOLD[2]],.35)}}})}));
          cfg.after&&cfg.after(tx,px,dt);
          for(let i=TR.length-1;i>=0;i--){const g=TR[i];
            if(g.gh){g.l-=dt;if(g.l<=0){TR.splice(i,1);continue}const a=g.l/g.m;glow(g.x,g.y-24,22*a,BC('255,190,60'),.4*a);ghost(g.row,g.f,g.x,g.y,.5*a);continue}
            if(g.fist){g.l-=dt;if(g.l<=0){TR.splice(i,1);continue}const q=g.l/g.m,r=1-q,x=g.x0+(g.x1-g.x0)*eo(Math.min(1,r*1.25));if(CF.ok){const fi=Math.min(3,(r*5.2)|0);sp2(CF,FM,fi,x+10,g.y,g.sc*.62,Math.min(1,q*4));glow(x,g.y,g.sc*14,'60,230,170',.4);continue}for(let k2=1;k2<=5;k2++){const xx=x-k2*7*g.sc,aa=(1-k2/6)*.5;fistShape(xx,g.y,g.sc*(1-k2*.07),aa)}fistShape(x,g.y,g.sc,Math.min(1,q*3));glow(x,g.y,g.sc*16,'60,230,170',.5);continue}
            if(g.xsp){g.l-=dt;if(g.l<=0){TR.splice(i,1);continue}const q=g.l/g.m,r=1-q,ix2=g.seq[Math.min(g.seq.length-1,(r*g.seq.length)|0)],al=(g.al||1)*Math.min(1,r*8)*(q<.35?q/.35:1),x=g.x+(g.mv?g.mv*eo(r):0);if(g.Md)sp2(MA,MM,ix2,x,g.y,g.sc*(1+(g.grow||0)*r),al,g.mode||'c',g.add);else if(g.L)sp2(LA,LM,ix2,x,g.y,g.sc*(1+(g.grow||0)*r),al,g.mode||'c',g.add);else sp2(WA,WM,ix2,x,g.y,g.sc*(1+(g.grow||0)*r),al,g.mode||'c',g.add);continue}
            if(g.jsp){g.l-=dt;if(g.l<=0){TR.splice(i,1);continue}const q=g.l/g.m,r=1-q,ix2=g.seq[Math.min(g.seq.length-1,(r*g.seq.length)|0)];sp2(CF,FM,ix2,g.x,g.y,g.sc*(.9+.15*r),(q<.35?q/.35:1)*(g.al||1),g.mode||'c');continue}
            if(g.psp){g.l-=dt;if(g.l<=0){TR.splice(i,1);continue}const q=g.l/g.m,r=1-q,ix2=g.seq[Math.min(g.seq.length-1,(r*g.seq.length)|0)];sp2(CP,PM,ix2,g.x,g.y,g.sc*(.92+.12*r),Math.min(1,r*9)*(q<.3?q/.3:1)*(g.al||1),g.mode||'c');continue}
            if(g.palm){g.l-=dt;if(g.l<=0){TR.splice(i,1);continue}const q=g.l/g.m,r=1-q;if(CP.ok){const sq=g.rot>3?[3]:[0,1,1,3];const ix2=sq[Math.min(sq.length-1,(r*sq.length)|0)];sp2(CP,PM,ix2,g.x,g.y,Math.min(1.25,g.sc*.5)*(.85+.2*r),Math.min(1,r*9)*(q<.4?q/.4:1));glow(g.x,g.y,g.sc*16,'60,230,170',.3*q);continue}palmShape(g.x,g.y,g.sc*(.6+eo(r*3)*.5),g.rot||0,q<.5?q*2:1);continue}
            if(g.gpalm){g.l-=dt;if(g.l<=0){TR.splice(i,1);continue}const q=g.l/g.m,r=1-q,y=-70+(g.y1+70)*ei(Math.min(1,r*1.15)),al=r>.8?(q/.2):1;if(CP.ok){sp2(CP,PM,2,g.x,y+34,1.2,cl(al),'b');glow(g.x,y+10,40,'60,230,170',.4*al);X.globalCompositeOperation='lighter';X.fillStyle=GOLD[2];X.globalAlpha=.22*al;X.fillRect(Math.round(g.x-16),0,32,Math.max(0,Math.round(y-30)));X.globalAlpha=1;X.globalCompositeOperation='source-over';continue}palmShape(g.x,y,g.sc,3.1416,cl(al)*.9);glow(g.x,y+20,g.sc*22,'60,230,170',.45*al);X.globalCompositeOperation='lighter';X.fillStyle=GOLD[2];X.globalAlpha=.25*al;X.fillRect(Math.round(g.x-g.sc*14),0,Math.round(g.sc*28),Math.max(0,Math.round(y-10)));X.globalAlpha=1;X.globalCompositeOperation='source-over';continue}
            if(g.glyph){g.l-=dt;if(g.l<=0){TR.splice(i,1);continue}const q=g.l/g.m,r=1-q,al=Math.min(1,r*6)*(q<.25?q*4:1),rot=r*3,R2=g.R*(1.4-.4*Math.min(1,r*5));X.globalCompositeOperation='lighter';X.lineWidth=1.5;X.globalAlpha=al;X.strokeStyle=GOLD[2];X.beginPath();X.ellipse(g.x,g.y,R2,R2*.38,0,0,6.3);X.stroke();X.strokeStyle=GOLD[0];X.beginPath();X.ellipse(g.x,g.y,R2*.7,R2*.27,0,0,6.3);X.stroke();for(let k2=0;k2<6;k2++){const a2=rot+k2*1.047;X.beginPath();X.moveTo(g.x+Math.cos(a2)*R2*.7,g.y+Math.sin(a2)*R2*.27);X.lineTo(g.x+Math.cos(a2+2.094)*R2*.7,g.y+Math.sin(a2+2.094)*R2*.27);X.stroke()}X.globalAlpha=1;X.globalCompositeOperation='source-over';glow(g.x,g.y,R2*.9,'60,230,170',.25*al);continue}
            if(g.chain){g.l-=dt;if(g.l<=0){TR.splice(i,1);continue}const q=g.l/g.m,r=1-q;if(CP.ok){const sq=[4,5,6,6,6,7],ix2=sq[Math.min(5,(r*6)|0)];sp2(CP,PM,ix2,g.x,g.y+4,.82,(q<.25?q/.25:1),'b');continue}const al=Math.min(1,r*8)*(q<.3?q/.3:1),hh=g.h*cl(r*6);X.globalCompositeOperation='lighter';[[5,GOLD[3],.35],[2.4,GOLD[2],.85],[1,GOLD[0],1]].forEach(([wd,col,a2])=>{X.strokeStyle=col;X.lineWidth=wd;X.globalAlpha=a2*al;X.setLineDash([5,3]);X.lineDashOffset=-r*40;[-1,1].forEach(sg=>{X.beginPath();X.moveTo(g.x+sg*5,g.y);X.lineTo(g.x+sg*5,g.y-hh);X.stroke()})});X.setLineDash([]);X.globalAlpha=1;X.globalCompositeOperation='source-over';continue}
            if(g.rsp){g.l-=dt;if(g.l<=0){TR.splice(i,1);continue}const q=g.l/g.m,r=1-q,ix2=g.seq[Math.min(g.seq.length-1,(r*g.seq.length)|0)],al=(g.al||1)*Math.min(1,r*8)*(q<.35?q/.35:1),x=g.x+(g.mv?g.mv*eo(r)*(g.flip?-1:1):0),sc=g.sc*(1+(g.grow||0)*r);rspr(ix2,x,g.y,sc,al,g.flip);if(g.add)rspr(ix2,x,g.y,sc,al*.4,g.flip,1);continue}
            if(g.csp){g.l-=dt;if(g.l<=0){TR.splice(i,1);continue}const q=g.l/g.m,r=1-q,ix2=g.seq[Math.min(g.seq.length-1,(r*g.seq.length)|0)],al=Math.min(1,r*10)*(q<.4?q/.4:1),fl=Math.sin(g.ang)*Math.cos(g.ang)<0,rot=fl?g.ang+.85:g.ang-.85,sc=g.sc*(.92+.12*r);if(!g.rotOff)cspr(ix2,g.x,g.y,sc,al,g.fixed?0:rot,g.fixed?0:fl);else cspr(ix2,g.x,g.y,sc,al,0,0);cspr(ix2,g.x,g.y,sc,al*.35,g.fixed?0:rot,g.fixed?0:fl,1);glow(g.x,g.y,g.sc*44,'255,120,40',.3*q);continue}
            if(g.tgr){g.l-=dt;if(g.l<=0){TR.splice(i,1);continue}const q=g.l/g.m,r=1-q,ix2=g.seq[Math.min(g.seq.length-1,(r*g.seq.length)|0)],al=(g.al||.9)*Math.min(1,r*9)*(q<.3?q/.3:1),x=g.xTo!=null?g.x+(g.xTo-g.x)*eo(r*1.3):g.x;glow(x,FY-34,g.sc*54,'255,110,30',.28*al);tspr(ix2,x,FY+3,g.sc,al);continue}
            if(g.claw){g.l-=dt;if(g.l<=0){TR.splice(i,1);continue}const q=g.l/g.m,r=1-q,p=cl(r*5),fa=q<.45?q/.45:1,ca=Math.cos(g.ang),sa=Math.sin(g.ang),nx=-sa,ny=ca;X.globalCompositeOperation='lighter';
              for(let j=0;j<g.n;j++){const o2=(j-(g.n-1)/2)*g.gap,sx=g.x-ca*g.len/2+nx*o2,sy=g.y-sa*g.len/2+ny*o2;
                [[1.5,'#a01808',.5],[.95,GOLD[2],.9],[.4,GOLD[0],1]].forEach(([wm,col,al])=>{X.fillStyle=col;X.globalAlpha=al*fa;X.beginPath();const N=10,pts=[];for(let u=0;u<=N;u++){const uu=u/N*p,bx=sx+ca*g.len*uu+nx*Math.sin(Math.PI*uu)*g.len*g.bend,by=sy+sa*g.len*uu+ny*Math.sin(Math.PI*uu)*g.len*g.bend,hw=g.w*wm*Math.pow(Math.sin(Math.PI*uu),.6)*(.45+.55*q)/2;pts.push([bx,by,hw])}
                  pts.forEach(([bx,by,hw],u)=>{u?X.lineTo(bx+nx*hw,by+ny*hw):X.moveTo(bx+nx*hw,by+ny*hw)});for(let u=pts.length-1;u>=0;u--)X.lineTo(pts[u][0]-nx*pts[u][2],pts[u][1]-ny*pts[u][2]);X.closePath();X.fill()})}
              X.globalAlpha=1;X.globalCompositeOperation='source-over';glow(g.x,g.y,g.len*.55,'255,120,40',.32*q);continue}
            if(g.wave){g.l-=dt;if(g.l<=0){TR.splice(i,1);continue}const q=g.l/g.m,r=1-q;X.globalCompositeOperation='lighter';X.lineCap='round';for(let k2=0;k2<4;k2++){const rr=(eo(r)*1.15-k2*.1)*g.R;if(rr<=2)continue;X.strokeStyle=k2%2?GOLD[2]:GOLD[0];X.lineWidth=(3.2-k2*.5)*(.5+q);X.globalAlpha=q*(1-k2*.18);[0,Math.PI].forEach(b=>{X.beginPath();X.arc(g.x,g.y,rr,b-.75,b+.75);X.stroke()})}X.globalAlpha=1;X.lineCap='butt';X.globalCompositeOperation='source-over';continue}
            if(g.star){g.l-=dt;if(g.l<=0){TR.splice(i,1);continue}const q=g.l/g.m,r=1-q,S2=g.s*(.5+r*.9);X.globalCompositeOperation='lighter';for(let k2=0;k2<8;k2++){const an=g.rot+k2*.785,L=S2*(k2%2?.55:1);X.strokeStyle=k2%2?GOLD[2]:BC('#fffbe0');X.lineWidth=k2%2?2:3;X.globalAlpha=q;X.beginPath();X.moveTo(g.x+Math.cos(an)*S2*.18,g.y+Math.sin(an)*S2*.18);X.lineTo(g.x+Math.cos(an)*L,g.y+Math.sin(an)*L);X.stroke()}X.globalAlpha=1;X.globalCompositeOperation='source-over';glow(g.x,g.y,S2*.8,BC('255,230,150'),.8*q);continue}
            if(g.streak){g.l-=dt;if(g.l<=0){TR.splice(i,1);continue}const q=g.l/g.m;const dx2=g.x2-g.x1,dy2=g.y2-g.y1,L=Math.hypot(dx2,dy2)||1,nx=-dy2/L,ny=dx2/L;X.globalCompositeOperation='lighter';[[1.6,GOLD[3],.5],[1,GOLD[1],.8],[.45,BC('#fffbe0'),1]].forEach(([k2,c,a])=>{X.fillStyle=c;X.globalAlpha=a*q;X.beginPath();X.moveTo(g.x1,g.y1);X.lineTo(g.x2+nx*g.w*k2/2,g.y2+ny*g.w*k2/2);X.lineTo(g.x2-nx*g.w*k2/2,g.y2-ny*g.w*k2/2);X.closePath();X.fill()});X.globalAlpha=1;X.globalCompositeOperation='source-over';continue}
            if(g.beam){g.l-=dt;if(g.l<=0){TR.splice(i,1);continue}const q=g.l/g.m,r=1-q,hh=(26*q+4)*cl(r*10),x0=g.x0,x1=x0+(400-x0)*cl(r*6);X.globalCompositeOperation='lighter';[[1,BC('#e0360f'),.35],[.6,GOLD[3],.6],[.32,GOLD[1],.9],[.14,BC('#fffbe0'),1]].forEach(([k2,c,a])=>{X.fillStyle=c;X.globalAlpha=a*q;X.fillRect(x0,g.y-hh*k2/2,x1-x0,hh*k2)});X.globalAlpha=1;for(let k2=0;k2<6;k2++){const xx=x0+((k2*60+r*900)%(x1-x0+1));arc(xx,g.y,4+k2,14*q+4,GOLD[1],2,0,6.3,q*.8)}X.globalCompositeOperation='source-over';continue}
            if(g.ea){g.l-=dt;if(g.l<=0){TR.splice(i,1);continue}const r=1-g.l/g.m;aspr(g.idx,g.x,FY+3,g.sc,Math.min(1,r*10)*Math.min(1,g.l/g.m*4)*.95);glow(g.x,FY-40,g.sc*60,'255,190,60',.3);continue}
            if(g.gele){g.l-=dt;if(g.l<=0){TR.splice(i,1);continue}const q=g.l/g.m,r=1-q,x=g.from+(g.to-g.from)*eo(r*1.6);glow(x,FY-40,70,BC('255,190,60'),.4*q);if(EA.ok){const sc=(g.sc||.7)*.6,fi=r<.55?((r*18)|0)%4:r<.85?6:7,al=Math.min(1,r*8)*(r>.85?(1-r)/.15:1);for(let k=2;k>=1;k--)aspr(r<.55?((((r*18)|0)+k)%4):fi,x-k*16*sc,FY+3,sc,.18*al/k);aspr(fi,x,FY+3,sc,.95*al);continue}ele(1,x,FY+2,g.sc||.7,.7*q,0,.5);continue}
            if(g.tusk){g.l-=dt;if(g.l<=0){TR.splice(i,1);continue}const q=g.l/g.m,r=1-q,gr=eo(r*4),a=q>.5?1:q*2;X.globalCompositeOperation='lighter';
              [1,-1].forEach(sg=>{const p0=[g.x-46*sg,g.y+44],p2=[g.x+46*sg,g.y-44],vx=p2[0]-p0[0],vy=p2[1]-p0[1],ln=Math.hypot(vx,vy),nx=-vy/ln*sg,ny=vx/ln*sg,c=[g.x+nx*34,g.y+ny*34];
                [[12,BC('#e0360f'),.45],[7,GOLD[2],.85],[3,BC('#fffbe0'),1]].forEach(([wd,col,al])=>{X.strokeStyle=col;X.lineWidth=wd;X.globalAlpha=a*al;X.lineCap='round';X.beginPath();for(let u=0;u<=14;u++){const uu=u/14*gr,x=(1-uu)*(1-uu)*p0[0]+2*uu*(1-uu)*c[0]+uu*uu*p2[0],y=(1-uu)*(1-uu)*p0[1]+2*uu*(1-uu)*c[1]+uu*uu*p2[1];u?X.lineTo(x,y):X.moveTo(x,y)}X.stroke()})});
              X.globalAlpha=1;X.lineCap='butt';X.globalCompositeOperation='source-over';glow(g.x,g.y,50*q+10,BC('255,230,150'),.7*q);continue}
            if(g.kring){g.l-=dt;if(g.l<=0){TR.splice(i,1);continue}const r=1-g.l/g.m;nspr(4+Math.min(3,(r*4)|0),g.x,FY+4,g.sc,1-r*.2);continue}
            if(g.kimp){g.l-=dt;if(g.l<=0){TR.splice(i,1);continue}const r=1-g.l/g.m;if(kspr(4+Math.min(3,(r*4)|0),g.x,g.y,g.sc,1-r*.25)){glow(g.x,g.y,g.sc*34,BC('255,170,70'),.4*(1-r))}continue}
            if(g.slash){g.l-=dt;if(g.l<=0){TR.splice(i,1);continue}const q=g.l/g.m,r=1-q;if(kspr(Math.min(3,(r*4)|0),g.x-g.R*.1,g.y,g.R/40,.4+q*.6+.2,-g.tilt*.6,0,1)){kspr(Math.min(3,(r*4)|0),g.x-g.R*.1,g.y,g.R/40,.35*q,-g.tilt*.6,1,1);glow(g.x,g.y,g.R*.9,BC('255,190,90'),.35*q);continue}const sw=.55+eo(r*3)*.75;X.save();X.translate(Math.round(g.x),Math.round(g.y));X.rotate(g.tilt);X.globalCompositeOperation='lighter';
              [[9,BC('#e0360f'),.45],[5,GOLD[2],.85],[2,BC('#fffbe0'),1]].forEach(([wd,col,al])=>{X.strokeStyle=col;X.lineWidth=wd*(.4+q*.6);X.globalAlpha=al*q;X.lineCap='round';X.beginPath();X.arc(-g.R*.5,0,g.R*(.8+r*.5),-sw,sw);X.stroke()});X.restore();X.globalAlpha=1;X.lineCap='butt';X.globalCompositeOperation='source-over';glow(g.x,g.y,g.R*.9,BC('255,210,110'),.45*q);continue}
            if(g.spike){g.l-=dt;if(g.l<=0){TR.splice(i,1);continue}const q=g.l/g.m,r=1-q;if(nspr(Math.min(3,(r*4)|0),g.x,FY+2,g.h/84,.5+q*.5)){glow(g.x,FY-10,g.h*.3,BC('255,190,70'),.4*q);continue}const 
hh=g.h*cl(r*8)*(.5+.5*q),wv=g.w*q+2,gy=g.y+14;const gr=X.createLinearGradient(0,gy-hh,0,gy+4);gr.addColorStop(0,'rgba(255,240,170,0)');gr.addColorStop(.6,RGBA(255,215,100,.9*q));gr.addColorStop(1,RGBA(255,120,30,q));X.globalCompositeOperation='lighter';X.fillStyle=gr;X.fillRect(g.x-wv/2,gy-hh,wv,hh+4);X.fillStyle=RGBA(255,255,235,.9*q);X.fillRect(g.x-wv/6,gy-hh*.9,wv/3,hh*.9);X.globalCompositeOperation='source-over';glow(g.x,gy,22*q+6,BC('255,190,70'),.6*q);continue}
            if(g.crack){drawCrack(g,dt,i);continue}
            if(g.pil){g.l-=dt;if(g.l<=0){TR.splice(i,1);continue}const q=g.l/g.m,r=1-q,wv=(g.w*q+6)*cl(r*9),hh=g.h*cl(r*6);const gr=X.createLinearGradient(0,FY-hh,0,FY);gr.addColorStop(0,'rgba(255,230,140,0)');gr.addColorStop(.4,RGBA(255,215,100,.9*q));gr.addColorStop(1,RGBA(255,120,30,q));X.globalCompositeOperation='lighter';X.fillStyle=gr;X.fillRect(g.x-wv/2,FY-hh,wv,hh);X.fillStyle=RGBA(255,255,235,.8*q);X.fillRect(g.x-wv/5,FY-hh*.8,wv*.4,hh*.8);X.globalCompositeOperation='source-over';glow(g.x,FY-6,70*q+12,BC('255,190,70'),.55*q)}}
          cfg.glowAfter&&cfg.glowAfter(tx);
        },front(){}}}
      const debris=(tx,n)=>{for(let k=0;k<n;k++){const a=rnd(-2.9,-.25),sp=rnd(90,220);pt({x:tx+rnd(-20,20),y:FY-3,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,g:380,l:1.1,c:['#6a5a4a','#8a7a68','#4a3a30'][k%3],s:2+(k&1),add:false})}};
      const clawFx=(x,y,ang,n,len,l,w,bend)=>{if(CLA.ok)TR.push({csp:1,x,y,ang,sc:len/105,seq:[0,1,2,3],l:l||.3,m:l||.3});else TR.push({claw:1,x,y,ang,n,len,gap:Math.max(5,len/8),w:w||6,bend:bend==null?.16:bend,l:l||.3,m:l||.3})};
      const clawFixed=(x,y,seq,sc,l)=>TR.push({csp:1,x,y,ang:0,sc,seq,fixed:1,rotOff:1,l,m:l}), tig=(seq,x,sc,l,al,xTo)=>TR.push({tgr:1,seq,x,xTo,sc,l,m:l,al});
      const roarWave=(x,y,R,l)=>{if(RSA.ok){for(const f of[0,1])TR.push({rsp:1,seq:[0,1,2,3],x:x+(f?-8:8),y,sc:R/120,mv:R*.35,flip:f,l:l||.5,m:l||.5,add:1})}else TR.push({wave:1,x,y,R,l:l||.5,m:l||.5})};
      const roarHead=(x,y,sc,l,al)=>TR.push({rsp:1,seq:[4,5],x,y,sc,grow:.12,l,m:l,al:al||.9});
      const fireRing=(x,y,sc,l,al)=>TR.push({rsp:1,seq:[6,6,7],x,y,sc,grow:.2,l,m:l,al:al||.9});
      // ---------- ตัวช่วยของสายปราณ ----------
      function rr(x,y,w,h,r2){X.moveTo(x+r2,y);X.arcTo(x+w,y,x+w,y+h,r2);X.arcTo(x+w,y+h,x,y+h,r2);X.arcTo(x,y+h,x,y,r2);X.arcTo(x,y,x+w,y,r2);X.closePath()}
      function palmShape(x,y,sc,rot,al){X.save();X.translate(Math.round(x),Math.round(y));X.rotate(rot);X.scale(sc,sc);X.globalCompositeOperation='lighter';
        [[1.28,GOLD[3],.45],[1,GOLD[2],.85],[.58,GOLD[0],1]].forEach(([w,c,a2])=>{X.fillStyle=c;X.globalAlpha=a2*al;X.beginPath();rr(-10*w,-6*w,20*w,18*w,5*w);X.fill();
          [-7.5,-2.5,2.5,7.5].forEach((fx,k)=>{const fh=[13,16,15,11][k]*w;X.beginPath();rr(fx*w-2.1*w,-6*w-fh,4.2*w,fh+3,2*w);X.fill()});
          X.save();X.rotate(-.95);X.beginPath();rr(-15*w,-2*w,13*w,5*w,2.4*w);X.fill();X.restore()});
        X.restore();X.globalAlpha=1;X.globalCompositeOperation='source-over'}
      function fistShape(x,y,sc,al){X.save();X.translate(Math.round(x),Math.round(y));X.scale(sc,sc);X.globalCompositeOperation='lighter';[[1.3,GOLD[3],.45],[1,GOLD[2],.85],[.6,GOLD[0],1]].forEach(([w,c,a2])=>{X.fillStyle=c;X.globalAlpha=a2*al;X.beginPath();rr(-10*w,-7*w,17*w,14*w,4*w);X.fill();[-5.2,-1.7,1.7,5.2].forEach(ky=>{X.beginPath();X.arc(7*w,ky*w,2.4*w,0,6.3);X.fill()});X.beginPath();rr(-4*w,5*w,9*w,4*w,2*w);X.fill()});X.restore();X.globalAlpha=1;X.globalCompositeOperation='source-over'}
      const fistFly=(x0,x1,y,sc,l)=>TR.push({fist:1,x0,x1,y,sc,l,m:l});
      const palmFx=(x,y,sc,rot,l)=>TR.push({palm:1,x,y,sc,rot:rot||0,l:l||.3,m:l||.3});
      const chiRing=(x,y,R,l)=>{ringFx(x,y,R,GOLD[2],l||.4,3,.34)};
      // ===== ฝ่ามือสะท้านปราณ (c1) =====
      S.palm=combo({dash:.1,dim:.3,hits:[{at:.14,pct:500,part:'palm1',lvl:1,pose:'straight',push:50},{at:.3,pct:500,part:'palm2',lvl:1,pose:'lunge',push:70},{at:.52,pct:1300,part:'finisher',lvl:1,fin:1,pose:'huge',push:260,up:60}],
        hitfx:(h,k,ix,jy)=>{if(!h.fin){palmFx(ix,jy,1.15,k?.2:-.2,.28);roarWave(ix-6,jy,70,.35)}},
        finisher:(h,tx,px,hy)=>{flash=.9;flashC=BC('255,235,190');shk(16);hs=.12;slowT=.24;palmFx(tx,hy,3.1,0,.45);roarWave(tx-8,hy,150,.55);fireRing(tx,FY-10,1.0,.6);ringFx(tx,FY-2,120,GOLD[0],.55,6);ringFx(tx,FY-2,76,GOLD[3],.5,4);crack(tx,1.2,10);debris(tx,12);burst(tx,hy,46,210,[GOLD[0],GOLD[1],GOLD[2],GOLD[3]],.8,150,50)}});
      // ===== คลื่นปราณกระแทกกลับ (c2) · ยืนปล่อยคลื่น ผลักถอย =====
      S.wave=combo({dash:.01,still:1,dim:.4,hits:[{at:.34,pct:600,part:'wave1',lvl:0,pose:'lunge',push:200},{at:.62,pct:1400,part:'finisher',lvl:1,fin:1,pose:'huge',push:520,up:30}],
        hitfx:(h,k,ix,jy,px)=>{if(!h.fin){if(WA.ok){TR.push({xsp:1,seq:[0,1,2,3],x:px+16,y:FY-34,sc:.42,mv:Math.max(40,ix-px-30),l:.32,m:.32,add:1});TR.push({xsp:1,seq:[4,4,5],x:ix,y:jy,sc:.4,grow:.3,l:.34,m:.34,add:1})}else{TR.push({rsp:1,seq:[0,1,2,3],x:px+16,y:FY-34,sc:1.15,mv:Math.max(40,ix-px-30),flip:0,l:.32,m:.32,add:1});roarWave(ix,jy,80,.4)};ringFx(ix,jy,40,GOLD[1],.25,3,.5)}},
        after:(tx,px,dt)=>{once('wch',.12,()=>{glow(px+14,FY-32,30,'60,230,170',.7);burst(px+14,FY-32,20,90,[GOLD[0],GOLD[2]],.4)});if(t>.1&&t<.62){const q=cl((t-.1)/.5);glow(px+14,FY-32,14+q*34,'60,230,170',.35+.4*q);if(Math.random()<.6)pt({x:px+14+rnd(-30,30),y:FY-32+rnd(-24,24),vx:-rnd(20,70),vy:rnd(-20,20),l:.25,c:[GOLD[0],GOLD[2]][(Math.random()*2)|0]})}},
        finisher:(h,tx,px,hy)=>{flash=.9;flashC=BC('255,235,190');shk(18);hs=.12;slowT=.26;if(WA.ok){for(const sc2 of[.75,.5])TR.push({xsp:1,seq:[0,1,2,3],x:px+18,y:FY-34,sc:sc2,mv:Math.max(60,tx-px-30),l:.4,m:.4,add:1});TR.push({xsp:1,seq:[0],x:px+14,y:FY-34,sc:.55,l:.14,m:.14,add:1});D.forEach(d=>{TR.push({xsp:1,seq:[4,4,5,5],x:d.x0-8,y:FY-34,sc:.8,grow:.25,l:.5,m:.5,add:1});TR.push({xsp:1,seq:[6,6,7],x:d.x0-8,y:FY-2,sc:.7,mode:'b',grow:.15,l:.9,m:.9})})}else{for(const sc2 of[1.7,1.2])TR.push({rsp:1,seq:[0,1,2,3],x:px+18,y:FY-34,sc:sc2,mv:Math.max(60,tx-px-30),flip:0,l:.4,m:.4,add:1});roarWave(tx,hy,170,.55);fireRing(tx,FY-10,1.2,.7)};ringFx(tx,FY-2,150,GOLD[0],.7,6);ringFx(tx,FY-2,100,GOLD[2],.6,4);D.forEach(d=>{star(d.x0-10,FY-30,36,rnd(1))});burst(tx,hy,50,230,[GOLD[0],GOLD[1],GOLD[2],GOLD[3]],.8,150,50)}});
      // ===== ตรึงปราณชีพจร (c3) · จิ้มจุด 5 ครั้ง แล้วโซ่ปราณตรึง =====
      const bHits=[];const bPose=['jab','knee','jab','side','twin'];for(let i=0;i<5;i++)bHits.push({at:.14+i*.075,pct:200,part:'point'+(i+1),lvl:0,pose:bPose[i],push:6});
      bHits.push({at:.62,pct:1000,part:'finisher',lvl:1,fin:1,pose:'twin',push:20,stun:1.5});
      S.bind=combo({dash:.1,dim:.4,hits:bHits,
        hitfx:(h,k,ix,jy)=>{if(!h.fin){const py=jy+rnd(-14,12),pxx=ix+rnd(-6,6);ringFx(pxx,py,16,GOLD[1],.22,2,1);glow(pxx,py,10,'90,255,200',.9);for(let u=0;u<3;u++)pt({x:pxx,y:py,vx:rnd(-60,60),vy:rnd(-60,20),l:.3,c:GOLD[0],s:2})}},
        finisher:(h,tx,px,hy)=>{flash=.8;flashC=BC('255,235,190');shk(12);hs=.1;slowT=.22;D.forEach((d,i)=>{const x=d.x0-12;TR.push({glyph:1,x,y:FY-2,R:34,l:1.2,m:1.2});TR.push({chain:1,x,y:FY-2,h:64,l:1.1,m:1.1});star(x,FY-34,i?24:40,rnd(1));burst(x,FY-30,16,110,[GOLD[0],GOLD[2],GOLD[3]],.5)});ringFx(tx,FY-2,100,GOLD[0],.6,5);ringFx(tx,FY-2,60,GOLD[3],.5,4)}});
      // ===== ฝ่ามือมหาปราณ (c4 · ท่าใหญ่) =====
      S.great=combo({dash:.32,leap:42,dim:.5,hits:[{at:.36,pct:800,part:'knee',lvl:1,pose:'knee',oy:-16,push:40,up:60},{at:.6,pct:3700,part:'finisher',lvl:1,fin:1,pose:'huge',push:300,up:90,stun:1}],
        hitfx:(h,k,ix,jy)=>{if(!h.fin){roarWave(ix-6,jy,100,.4)}},
        after:(tx,px,dt)=>{once('gp',.14,()=>TR.push({gpalm:1,x:tx-12,y1:FY-52,sc:3.4,l:.46,m:.46}))},
        finisher:(h,tx,px,hy)=>{flash=1;flashC=BC('255,240,200');shk(28);hs=.16;slowT=.34;TR.push({pil:1,x:tx,w:60,h:120,l:1.1,m:1.1});palmFx(tx-12,FY-8,3.6,3.1416,.6);roarWave(tx,hy,190,.7);roarWave(tx,hy,130,.6);fireRing(tx,FY-10,1.7,.9);ringFx(tx,FY-2,190,GOLD[0],.85,7);ringFx(tx,FY-2,140,GOLD[2],.75,6);ringFx(tx,FY-2,90,GOLD[3],.65,5);crack(tx,1.8,14);debris(tx,28);star(tx,hy,90,.1);burst(tx,hy,64,250,[GOLD[0],GOLD[1],GOLD[2],GOLD[3]],1,170,60)}});
      // ===== ปราณฟื้นกาย (c5) · ฟื้นกายตัวเอง 3 จังหวะ =====
      S.heal={pose(){return{row:'buff',f:Math.min(8,Math.floor(Math.min(1,t/.8)*9)),ox:0,oy:0}},
       back(dt){const TT=SK.heal.T,on=cl(t/.3)*(1-cl((t-TT+.5)/.5));
        once('go',0,()=>{flash=.35;flashC=BC('255,235,190');if(LA.ok)TR.push({xsp:1,L:1,seq:[0,0,1,2,3],x:CX,y:FY-1,sc:.42,mode:'b',l:1.6,m:1.6});else fireRing(CX,FY-8,1.0,.9,.8);ringFx(CX,FY-2,70,GOLD[2],.6,4);burst(CX,FY-14,24,90,[GOLD[0],GOLD[1],GOLD[2]],.7,-40,70)});
        [[.5,0,4],[1.0,1,4],[1.5,2,6]].forEach(([at,n,hp])=>once('hl'+n,at,()=>{if(LA.ok)TR.push({xsp:1,L:1,seq:[1,2,3],x:CX,y:FY-1,sc:.34+n*.05,mode:'b',l:.7,m:.7,add:1});ringFx(CX,FY-2,50+n*10,GOLD[1],.45,3,.34);ringFx(CX,FY-34,22+n*8,GOLD[0],.4,2,1.3);glow(CX,FY-34,40,'90,255,200',.55);for(let u=0;u<10;u++)pt({x:CX+rnd(-24,24),y:FY-rnd(0,14),vx:rnd(-12,12),vy:-rnd(50,130),l:.9,c:[GOLD[0],GOLD[1],GOLD[2]][u%3],s:u&1?2:1});if(o.onHeal)o.onHeal({tick:n+1,part:'heal'+(n+1),hp,x:0,y:20})}));
        dim=.15*on;
        if(on>0){glow(CX,FY-34,44,'60,230,170',(.3+.1*Math.sin(t*6))*on);
          // เสาแสงอ่อน + ไอปราณลอยขึ้น
          const gr=X.createLinearGradient(0,FY,0,FY-90);gr.addColorStop(0,'rgba(90,255,200,'+(.28*on)+')');gr.addColorStop(1,'rgba(90,255,200,0)');X.globalCompositeOperation='lighter';X.fillStyle=gr;X.fillRect(CX-22,FY-90,44,90);X.globalCompositeOperation='source-over';
          for(let k=0;k<2;k++){const ph=(t*.9+k*.5)%1;const x=CX+Math.sin(t*3+k*3)*18,y=FY-6-ph*70;rect(x-3,y-1,6,2,GOLD[0],(1-ph)*on,true);rect(x-1,y-3,2,6,GOLD[0],(1-ph)*on,true)}
          for(let i=0;i<2;i++)pt({x:CX+rnd(-22,22),y:FY-rnd(0,8),vx:rnd(-8,8),vy:-rnd(36,90),l:.9,c:[GOLD[1],GOLD[2],GOLD[0]][i],s:i?1:2})}},front(){}};
      // ===== สะกดปราณศัตรู (c6) · ฟาด 2 แล้วตราสะกดปราณ ดูดปราณเข้าตัว =====
      S.seal=combo({dash:.01,still:1,dim:.4,hits:[{at:.2,pct:350,part:'seal1',lvl:0,pose:'straight',push:20},{at:.34,pct:350,part:'seal2',lvl:0,pose:'twin',push:20},{at:.58,pct:900,part:'finisher',lvl:1,fin:1,pose:'lunge',push:40,seal:4}],
        hitfx:(h,k,ix,jy,px)=>{if(!h.fin){TR.push({jsp:1,seq:[4,5],x:ix,y:jy,sc:.75,l:.3,m:.3});ringFx(ix,jy,34,GOLD[1],.25,3,.6)}},
        after:(tx,px,dt)=>{
          once('f1',.06,()=>fistFly(px+22,tx-12,FY-32,1.0,.14));once('f2',.2,()=>fistFly(px+22,tx-12,FY-36,1.1,.14));
          once('f3',.44,()=>{D.forEach((d,i)=>fistFly(px+24,d.x0-12,FY-34,i?1.5:2.0,.14+.02*i))});
          if(t>.58&&t<1.2&&Math.random()<.9)D.forEach(d=>{const sx=d.x0-12,sy=FY-30+rnd(-14,10);pt({x:sx,y:sy,vx:(px+10-sx)*3.2,vy:(FY-34-sy)*3.2,l:.32,c:[GOLD[0],GOLD[1],GOLD[2]][(Math.random()*3)|0],s:Math.random()<.4?2:1})});
          if(t>.7&&t<1.2){const q=cl((t-.7)/.5);glow(px+8,FY-32,12+q*30,'60,230,170',.3+.4*(1-q))}},
        finisher:(h,tx,px,hy)=>{flash=.8;flashC=BC('255,235,190');shk(14);hs=.1;slowT=.24;D.forEach((d,i)=>{const x=d.x0-12;TR.push({glyph:1,x,y:FY-62,R:i?20:28,l:1.3,m:1.3});if(CF.ok){TR.push({jsp:1,seq:[6,6,6,7],x,y:FY-2,sc:i?.85:1.05,mode:'b',l:1.3,m:1.3});TR.push({jsp:1,seq:[4,5],x,y:FY-34,sc:i?.9:1.3,l:.34,m:.34})}else TR.push({glyph:1,x,y:FY-2,R:i?26:34,l:1.3,m:1.3});star(x,FY-34,i?24:44,rnd(1));burst(x,FY-30,14,100,[GOLD[0],GOLD[2],GOLD[3]],.45)});roarWave(tx,hy,110,.5);ringFx(tx,FY-2,100,GOLD[0],.6,5);ringFx(tx,FY-2,60,GOLD[3],.5,4)}});
      // ===== สมาธิปราณสมบูรณ์ (cb1 · บัฟ) =====
      S.focus={pose(){return{row:'buff',f:Math.min(8,Math.floor(Math.min(1,t/.9)*9)),ox:0,oy:0}},
       back(dt){const TT=SK.focus.T,on=cl(t/.5)*(1-cl((t-TT+.7)/.7));
        once('go',0,()=>{flash=.5;flashC=BC('255,235,190');shk(4);if(LA.ok)TR.push({xsp:1,L:1,seq:[0,1,2,2,3],x:CX,y:FY-1,sc:.5,mode:'b',l:1.4,m:1.4});else fireRing(CX,FY-8,1.2,1.0,.9);if(MA.ok)TR.push({xsp:1,Md:1,seq:[6,6,7],x:CX,y:FY-3,sc:.34,grow:.5,l:.9,m:.9,add:1});ringFx(CX,FY-2,100,GOLD[2],.7,4);ringFx(CX,FY-2,60,GOLD[0],.6,3);burst(CX,FY-14,36,130,[GOLD[0],GOLD[1],GOLD[2],GOLD[3]],.8,-30,60)});
        const kk=Math.floor(t/1.4);if(kk>0)once('fp'+kk,kk*1.4,()=>{ringFx(CX,FY-34,30,GOLD[1],.5,2,1.3);if(LA.ok)TR.push({xsp:1,L:1,seq:[1,2,3],x:CX,y:FY-1,sc:.3,mode:'b',l:.7,m:.7,add:1});else roarWave(CX+8,FY-34,60,.45)});
        dim=.2*on;
        if(on>0){glow(CX,FY-34,48,'60,230,170',(.28+.07*Math.sin(t*3))*on);if(MA.ok){sp2(MA,MM,[4,5,5,4][Math.floor(t*2.4)%4],CX,FY-3,.3,.85*on,'c');sp2(MA,MM,[0,1,2,1][Math.floor(t*1.6)%4],CX,FY-36+Math.sin(t*2)*1.5,.24,.9*on,'c')}else if(LA.ok&&t>.5){const lf=[4,5,6,5][Math.floor(t*2.2)%4];sp2(LA,LM,lf,CX,FY-1,.3*(1+.03*Math.sin(t*2)),.85*on,'b')}else rspr(6,CX,FY-8,.95*(1+.02*Math.sin(t*2)),.5*on);
          // กลีบบัวปราณบนพื้น
          for(let k=0;k<8;k++){const a=k*.785+t*.25,px2=CX+Math.cos(a)*30*on,py2=FY-2+Math.sin(a)*9*on;X.save();X.translate(Math.round(px2),Math.round(py2));X.rotate(a);X.globalCompositeOperation='lighter';X.globalAlpha=on*.8;X.fillStyle=GOLD[2];X.beginPath();X.ellipse(0,0,6,2.4,0,0,6.3);X.fill();X.fillStyle=GOLD[0];X.beginPath();X.ellipse(-1,0,3,1,0,0,6.3);X.fill();X.restore()}
          // ลูกปราณโคจร 5 ลูก
          if(!MA.ok)for(let k=0;k<5;k++){const a=t*1.9+k*1.2566,x=CX+Math.cos(a)*27,y=FY-36+Math.sin(a)*9+Math.sin(t*3+k)*2,vis=Math.sin(a)>0?1:.55;glow(x,y,9,'90,255,200',.5*on*vis);rect(x-2,y-2,4,4,GOLD[0],on*vis,true);rect(x-1,y-1,2,2,'#ffffff',on*vis,true)}
          for(let i=0;i<2;i++)pt({x:CX+rnd(-22,22),y:FY-rnd(0,8),vx:rnd(-8,8),vy:-rnd(36,90),l:.8,c:[GOLD[1],GOLD[2],GOLD[3]][i],s:i?1:2});
        }},front(){}};

      function reset(){seedv=seed>>>0||1;t=T0[cur]||0;drawn=true;frames_=0;fired={};P=[];R=[];DN=[];TR=[];shake=0;flash=0;dim=0;slow=1;slowT=0;hs=0;stopping=false;mkD()}
      reset();
      this.shake={x:0,y:0}; this.offset={x:0,y:0}; this.pose={row:'idle',sheetRow:22,frame:0}; this.skill=skill; this.tile=T; this.running=false;
      this.start=()=>{reset();running=true;this.running=true;sync()};
      this.stop=()=>{if(cur==='focus'&&running&&!stopping){stopping=true;SK.focus.T=Math.min(SK.focus.T,t+.7)}};
      function sync(){const p=S[cur].pose();self.pose={row:p.row,sheetRow:SHEET_ROW[p.row],frame:p.f};self.offset={x:p.ox,y:p.oy};self.shake={x:(rnd()-.5)*shake*2,y:(rnd()-.5)*shake*2}}
      this.update=(dt)=>{ dt=Math.min(.05,Math.max(0,+dt||0)); if(o.noTimeWarp){hs=0;slowT=0;}
        if(!running){ for(let i=P.length-1;i>=0;i--){const q=P[i];q.l-=dt;if(q.l<=0){P.splice(i,1);continue}q.vy+=q.g*dt;q.x+=q.vx*dt;q.y+=q.vy*dt}
          for(let i=R.length-1;i>=0;i--){R[i].age+=dt;if(R[i].age>=R[i].l)R.splice(i,1)} for(let i=DN.length-1;i>=0;i--){DN[i].l-=dt;if(DN[i].l<=0)DN.splice(i,1)} flash=Math.max(0,flash-dt*2.2);shake*=Math.pow(.003,dt);dim=0;this.shake={x:0,y:0};return; }
        // ถ้า host ข้าม drawBack เฟรมก่อน (เช่นนอกจอ) ให้รันตรรกะ/อีเวนต์ด้วย ctx เปล่า เพื่อไม่ให้ onHit หาย
        if(frames_>0&&!drawn){ const prev=X; X=NULLCTX; dim=0; S[cur].back(dtU); X=prev; }
        drawn=false; frames_++;
        let d=dt; if(hs>0){hs-=dt;d=0;this.hitStop=true}else{this.hitStop=false;if(slowT>0){slowT-=dt;slow=.3}else slow=1;d*=slow}
        this.timeScale=slow; dtU=d; t+=d;
        
        shake*=Math.pow(.003,dt);flash=Math.max(0,flash-dt*2.2);
        for(let i=P.length-1;i>=0;i--){const q=P[i];q.l-=d;if(q.l<=0){P.splice(i,1);continue}q.vy+=q.g*d;q.x+=q.vx*d;q.y+=q.vy*d;if(q.y>FY+6){q.y=FY+6;q.vy*=-.25;q.vx*=.6}}
        for(let i=R.length-1;i>=0;i--){R[i].age+=d;if(R[i].age>=R[i].l)R.splice(i,1)}
        for(let i=DN.length-1;i>=0;i--){DN[i].l-=d;if(DN[i].l<=0)DN.splice(i,1)}
        if(t>SK[cur].T+.2){running=false;this.running=false;this.offset={x:0,y:0};this.pose={row:'idle',sheetRow:22,frame:0}}else sync();
      };
      Object.defineProperty(this,'duration',{get:()=>(cur==='focus'&&o.loop&&!stopping)?1e9:SK[cur].T-(T0[cur]||0)});
      Object.defineProperty(this,'t',{get:()=>t});
      Object.defineProperty(this,'screenFx',{get:()=>({flash:Math.min(1,flash),flashRGB:flashC,flashMax:.9,dim:Math.min(.9,dim*.9),dimRGB:'4,4,18',dimMax:.9})});
      Object.defineProperty(this,'dashDistance',{get:()=>dashX});
      this.drawBack=(ctx)=>{ if(!running)return; drawn=true; X=ctx; ctx.save(); ctx.translate(OX,OY); dim=0; S[cur].back(dtU); X=ctx; ctx.restore(); };
      this.draw=(ctx)=>{ if(!running&&!P.length&&!R.length)return; X=ctx; ctx.save(); ctx.translate(OX,OY); S[cur].front&&S[cur].front();
        for(const q of P){const a=cl(q.l/q.m*1.6);if(q.d){const sz=q.s*(1+(1-q.l/q.m)*1.4);ctx.globalAlpha=a*.5;ctx.fillStyle=q.c;ctx.fillRect(q.x-sz/2,q.y-sz/2,sz,sz);ctx.globalAlpha=1}else rect(q.x,q.y,q.s,q.s,q.c,a,q.add)}
        for(const r of R){const q=r.age/r.l,e=1-Math.pow(1-q,3),rad=r.rmax*e;arc(r.x,r.y,rad,rad*r.ry,r.col,r.th*(1-q)+.5,0,6.3,1-q);arc(r.x,r.y,rad*.8,rad*.8*r.ry,'#fff',1,0,6.3,(1-q)*.6)}
        if(DN.length){ctx.textAlign='center';for(const n of DN){const q=1-n.l/n.m,y=n.y-q*22,s=n.big?(q<.1?1.8:1.4):(q<.1?1.4:1);ctx.save();ctx.translate(n.x,y);ctx.scale(s,s);ctx.globalAlpha=cl(n.l/n.m*2);ctx.font=`bold ${n.big?13:10}px Sarabun,sans-serif`;ctx.lineWidth=3;ctx.strokeStyle='#3a0a00';ctx.strokeText(n.v,0,0);ctx.fillStyle=n.big?BC('#ffe04a'):BC('#fff6d8');ctx.fillText(n.v,0,0);ctx.restore()}}
        ctx.restore(); };
    }
  }
  root.MuayChiV3Vfx=MuayChiVfx; if(typeof module!=="undefined") module.exports={MuayChiV3Vfx:MuayChiVfx,SHEET_ROW};
})(typeof window!=='undefined'?window:globalThis);
