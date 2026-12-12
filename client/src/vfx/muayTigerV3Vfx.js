// มวยพยัคฆ์ V3 (ผู้ใช้ส่ง 2026-10-20 · Downloads/muay_tiger_demo (2).html) — ชื่อ global เปลี่ยนเป็น MuayTigerV3Vfx (ไม่ชนชุดเดิม muayTigerVfx.js) · แก้สำหรับเกม: opts.dashTo / opts.noTimeWarp / ท่ากระโดดใช้เฟรม 0–6 (แถว 16 มี 7 เฟรม) · ห่อที่ client/src/classSprites/vfx/muayV2C.ts
// MuayTigerVfx — นักมวยไทย สายพยัคฆ์ (Lv.250) · 6 ท่าต่อสู้ · Canvas 2D วาดด้วยโค้ด · กดแล้วใช้เลย ไม่ชาร์จ · ใช้กับแมพในเกมได้
//   'claw'     กรงเล็บพยัคฆ์ (t1)         : พุ่งเข้าฟัน 3 ครั้ง (350%) แล้วกรงเล็บกากบาทยักษ์ 1,150% · รวม 2,200%
//   'leap'     กระโจนข้ามฟ้า (t2)         : กระโดดโค้งข้ามเป้า เตะดิ่ง 700% แล้วตะปบกรงเล็บ 3 รอยทุบพื้น 1,700% (มึน 0.5 วิ) · รวม 2,400%
//   'knee'     พายุเข่าพยัคฆ์ (t3)        : พุ่งรัวเข่า 6 ครั้ง (260%) ในพายุกรงเล็บ จบด้วยเข่าบินยกลอย 1,400% (มึน 0.5 วิ) · รวม 2,960%
//   'pounce'   ตะปบฉีกเดี่ยว (t4)         : ย่อรวมพลัง แล้วตะปบฉีกครั้งเดียว 5 รอยกรงเล็บ 3,000% (มึน 0.6 วิ)
//   'swarm'    พยัคฆ์หมื่นกรงเล็บ (tu1)    : อยู่กับที่ ฟันสั้นรัวศัตรูรอบตัว 10 ฮิต (220%) จบด้วยวงกรงเล็บรอบตัว 1,300% (มึน 0.6 วิ) · รวม 3,500%
//   'aura'     คำรามพยัคฆ์ (tb1, บัฟ)      : คำรามคลื่นเสียงสองทิศ ออร่าเสือส้มแดง กรงเล็บโคจร ชีพจรคำรามทุก 1.2 วิ (opts.duration/loop)
//   alias: t1..t4=claw/leap/knee/pounce · t5=roar · tu1=swarm · tb1/buff=aura
// API เหมือน MuayV3KachaVfx ทุกอย่าง: new MuayTigerVfx(skill,seed,{targets:[{x}],onHit,ghost,atk,numbers,tilePx,loop,duration})
//   start(); update(dt); drawBack(ctx); วาดตัวละครจาก fx.pose/fx.offset; draw(ctx); fx.shake/screenFx/timeScale/hitStop/dashDistance/duration/stop()
//   onHit(i,{part,pct,mul,dmg,push,up,stun,pull,big,x,y}) · pct รวม 70% ของตัวรอบข้างแล้ว · swarm อยู่กับที่ (dashDistance=0) ใส่เป้าให้อยู่ใกล้ตัว (≤ 3 ช่อง)
// ท่าสไปรต์ใช้แถวเดิมของแผ่นมวย: พุ่ง 47 · หมัด 46/38/37/40/42 · เตะ 1/2/10 · เข่า 52/58 · กระโดด 16 · ย่อ 59 · บัฟ 13
(function (root) {
  const SHEET_ROW={idle:22,dash:47,coil:59,huge:42,crouch:14,leap:16,buff:13,jab:46,twin:38,straight:37,lunge:40,guard:44,round:1,kick2:2,flyk:10,knee:52,flyknee:58};
  const DUR={claw:1.5,leap:1.5,knee:1.8,pounce:1.7,swarm:2.4,roar:1.9,aura:3.2}, NAME={claw:'กรงเล็บพยัคฆ์',leap:'กระโจนข้ามฟ้า',knee:'พายุเข่าพยัคฆ์',pounce:'ตะปบฉีกเดี่ยว',swarm:'พยัคฆ์หมื่นกรงเล็บ',roar:'คำรามพยัคฆ์',aura:'ร่างพยัคฆ์คลั่ง'}, RANGE={claw:6,leap:7,knee:6,pounce:6,swarm:3,roar:3,aura:0};
  const ALIAS={t1:'claw',t2:'leap',t3:'knee',t4:'pounce',tu1:'swarm',t5:'roar',tb1:'aura',buff:'aura',a1:'claw',a2:'leap',a3:'knee',a4:'pounce',u1:'swarm',b1:'aura'};
  const EM=[[0, 0, 104, 78], [105, 0, 208, 155]]; // อะตลาสช้างวิญญาณ [x,y,w,h] 0 = เล็ก 104px · 1 = ใหญ่ 208px (หันขวา เท้าอยู่ล่าง)
  const KM=[[0, 0, 62, 55], [63, 0, 84, 88], [148, 0, 96, 108], [245, 0, 93, 106], [339, 0, 83, 80], [423, 0, 96, 99], [520, 0, 94, 97], [615, 0, 89, 82]]; // อะตลาสเสี้ยวเตะไฟ 0-3 = เสี้ยวโต · 4-7 = ระเบิด/ฝุ่น
  const KK={img:null,ok:false}; if(typeof Image!=='undefined'){KK.img=new Image();KK.img.onload=()=>{KK.ok=true};(globalThis.__lazyVfxImg??={q:[],go:false}).go?(KK.img.src='/vfx/muayTigerV3Vfx/0-7d7cd200.png'):globalThis.__lazyVfxImg.q.push([KK.img,'/vfx/muayTigerV3Vfx/0-7d7cd200.png'])}
  const NM=[[0, 0, 44, 44], [45, 0, 56, 77], [102, 0, 67, 100], [170, 0, 62, 95], [233, 0, 91, 66], [325, 0, 96, 94], [422, 0, 96, 107], [519, 0, 85, 93]]; // อะตลาสเสาเข่า 0-3 = เสาพุ่ง · 4-7 = คลื่นกระแทกพื้น (จุดยึดกลางล่าง)
  const KN={img:null,ok:false}; if(typeof Image!=='undefined'){KN.img=new Image();KN.img.onload=()=>{KN.ok=true};(globalThis.__lazyVfxImg??={q:[],go:false}).go?(KN.img.src='/vfx/muayTigerV3Vfx/1-738ca124.png'):globalThis.__lazyVfxImg.q.push([KN.img,'/vfx/muayTigerV3Vfx/1-738ca124.png'])}
  const AM=[[0, 0, 206, 224], [207, 0, 211, 170], [419, 0, 211, 170], [631, 0, 210, 173], [842, 0, 207, 217], [1050, 0, 210, 194], [1261, 0, 211, 183], [1473, 0, 206, 194]]; // อะตลาสช้างวิญญาณทอง-ฟ้า 0-3 = วิ่ง · 4 = ยืนสองขา · 5 = กระทืบ · 6 = พุ่งก้มงา · 7 = สลายเป็นแสง (จุดยึดกลางล่าง)
  const EA={img:null,ok:false}; if(typeof Image!=='undefined'){EA.img=new Image();EA.img.onload=()=>{EA.ok=true};void 0}
  const CM=[[0, 0, 74, 89], [75, 0, 82, 96], [158, 0, 84, 99], [243, 0, 78, 86], [322, 0, 80, 90], [403, 0, 81, 91], [485, 0, 81, 88], [567, 0, 69, 82]]; // อะตลาสรอยกรงเล็บ 0-3 = สามรอยโตขึ้น · 4 = กากบาท · 5 = ห้ารอยตั้งทุบพื้น · 6 = วงกรงเล็บ · 7 = จาง
  const CLA={img:null,ok:false}; if(typeof Image!=='undefined'){CLA.img=new Image();CLA.img.onload=()=>{CLA.ok=true};(globalThis.__lazyVfxImg??={q:[],go:false}).go?(CLA.img.src='/vfx/muayTigerV3Vfx/2-c9179242.png'):globalThis.__lazyVfxImg.q.push([CLA.img,'/vfx/muayTigerV3Vfx/2-c9179242.png'])}
  const TM=[[0, 0, 123, 86], [124, 0, 132, 85], [257, 0, 124, 111], [382, 0, 127, 100], [510, 0, 123, 114], [634, 0, 131, 99], [766, 0, 129, 83], [896, 0, 124, 96]]; // อะตลาสเสือวิญญาณ 0 ย่อ · 1 กระโจน · 2 ตะปบลง · 3 ลงพื้น · 4 ยืนคำราม · 5 ตะปบกวาด · 6 พุ่งต่ำ · 7 สลายเป็นไฟ (หันขวา จุดยึดกลางล่าง)
  const TGA={img:null,ok:false}; if(typeof Image!=='undefined'){TGA.img=new Image();TGA.img.onload=()=>{TGA.ok=true};(globalThis.__lazyVfxImg??={q:[],go:false}).go?(TGA.img.src='/vfx/muayTigerV3Vfx/3-26a83132.png'):globalThis.__lazyVfxImg.q.push([TGA.img,'/vfx/muayTigerV3Vfx/3-26a83132.png'])}
  const RM=[[0, 0, 58, 63], [59, 0, 95, 103], [155, 0, 117, 114], [273, 0, 87, 102], [361, 0, 113, 107], [475, 0, 132, 129], [608, 0, 133, 98], [742, 0, 125, 97]]; // อะตลาสคำราม 0-3 = คลื่นเสียงโค้ง · 4-5 = หัวเสือคำราม · 6 = วงไฟพื้น · 7 = วงไฟจาง
  const RSA={img:null,ok:false}; if(typeof Image!=='undefined'){RSA.img=new Image();RSA.img.onload=()=>{RSA.ok=true};(globalThis.__lazyVfxImg??={q:[],go:false}).go?(RSA.img.src='/vfx/muayTigerV3Vfx/4-a4779559.png'):globalThis.__lazyVfxImg.q.push([RSA.img,'/vfx/muayTigerV3Vfx/4-a4779559.png'])}
  const ELE={img:null,ok:false}; if(typeof Image!=='undefined'){ELE.img=new Image();ELE.img.onload=()=>{ELE.ok=true};void 0}
  const OX=2, OY=-30;
  class MuayTigerVfx {
    static get DURATION(){return DUR} static get NAMES(){return NAME} static get RANGE_TILES(){return RANGE} static get SIZE(){return {w:384,h:144,cx:72,sy:35,cell:64}}
    constructor(skill='claw', seed=5, opts){
      skill=ALIAS[skill]||skill; if(!DUR[skill])skill='claw';
      const o=opts||{}, self=this, CX=70, FY=118, T=o.tilePx||32, cur=skill;
      const T0={claw:0,leap:0,knee:0,pounce:0,swarm:0,roar:0,aura:0};
      const NF=function(){}, NG={addColorStop(){}}, NULLCTX=new Proxy(NF,{get:(_,k)=>(k==='createRadialGradient'||k==='createLinearGradient')?()=>NG:NF,set:()=>true}); let drawn=true,frames_=0,dashX=0;
      const SK={claw:{T:DUR.claw},leap:{T:DUR.leap},knee:{T:DUR.knee},pounce:{T:DUR.pounce},swarm:{T:DUR.swarm},roar:{T:DUR.roar},aura:{T:DUR.aura}}; if(cur==='aura')SK.aura.T=o.loop?1e9:Math.max(2,+o.duration||DUR.aura);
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
      const def={claw:[140,165,120,195],leap:[150,172,124,200],knee:[140,165,120,195],pounce:[145,170,125],swarm:[55,80,40,100,70],roar:[55,85,40,100,70],aura:[]}[cur];
      const mkD=()=>{D=(o.targets&&o.targets.length?o.targets.slice(0,8).map(p=>p.x):def).map(x=>({x:CX+x,x0:CX+x}))};
      // H: แจ้ง host ว่าศัตรูลำดับ i โดนจริง
      function H(i,info){const d=D[i];if(!d)return;const pct=info.pct||0;if(i===0||info.big)dmg(d.x+rnd(-14,14),FY-38+rnd(-10,4),val(pct),!!info.big);if(o.onHit)o.onHit(i,Object.assign({part:'main',pct,mul:1,dmg:val(pct),push:0,up:0,stun:0,big:false,x:d.x0-OX,y:20},info))}
      const order=()=>D.map((d,i)=>i).sort((a,b)=>Math.abs(D[a].x0-D[0].x0)-Math.abs(D[b].x0-D[0].x0));
      const sky=(x,life,w,h)=>TR.push({sky:1,x,l:life,m:life,w,h});
      

      // ช้างวิญญาณ: i=0 เล็ก 1 ใหญ่ · (x,y)=กึ่งกลางเท้า · sc=ขนาด · rot=เอียง (หมุนรอบเท้าหลัง) · gl=แสงทองเสริม
      function nspr(i,x,yb,sc,al,add){ if(!KN.ok)return false;const q=NM[i],w=q[2]*sc,h=q[3]*sc;X.save();X.globalAlpha=cl(al);if(add)X.globalCompositeOperation='lighter';X.drawImage(KN.img,q[0],q[1],q[2],q[3],Math.round(x-w/2),Math.round(yb-h),Math.round(w),Math.round(h));X.restore();return true}
      function cspr(i,x,y,sc,al,rot,flip,add){ if(!CLA.ok)return false;const q=CM[i],w=q[2]*sc,h=q[3]*sc;X.save();X.translate(Math.round(x),Math.round(y));if(rot)X.rotate(rot);if(flip)X.scale(-1,1);X.globalAlpha=cl(al);if(add)X.globalCompositeOperation='lighter';X.drawImage(CLA.img,q[0],q[1],q[2],q[3],Math.round(-w/2),Math.round(-h/2),Math.round(w),Math.round(h));X.restore();return true}
      function rspr(i,x,y,sc,al,flip,add){ if(!RSA.ok)return false;const q=RM[i],w=q[2]*sc,h=q[3]*sc;X.save();X.translate(Math.round(x),Math.round(y));if(flip)X.scale(-1,1);X.globalAlpha=cl(al);if(add)X.globalCompositeOperation='lighter';X.drawImage(RSA.img,q[0],q[1],q[2],q[3],Math.round(-w/2),Math.round(-h/2),Math.round(w),Math.round(h));X.restore();return true}
      function tspr(i,x,yb,sc,al){ if(!TGA.ok)return false;const q=TM[i],w=q[2]*sc,h=q[3]*sc;X.save();X.globalAlpha=cl(al);X.drawImage(TGA.img,q[0],q[1],q[2],q[3],Math.round(x-w/2),Math.round(yb-h),Math.round(w),Math.round(h));X.restore();return true}
      function aspr(i,x,yb,sc,al){ if(!EA.ok)return false;const q=AM[i],w=q[2]*sc,h=q[3]*sc;X.save();X.globalAlpha=cl(al);X.drawImage(EA.img,q[0],q[1],q[2],q[3],Math.round(x-w/2),Math.round(yb-h),Math.round(w),Math.round(h));X.restore();return true}
      function kspr(i,x,y,sc,al,rot,add,flip){ if(!KK.ok)return false;const q=KM[i],w=q[2]*sc,h=q[3]*sc;X.save();X.translate(Math.round(x),Math.round(y));if(rot)X.rotate(rot);if(flip)X.scale(-1,1);X.globalAlpha=cl(al);if(add)X.globalCompositeOperation='lighter';X.drawImage(KK.img,q[0],q[1],q[2],q[3],Math.round(-w/2),Math.round(-h/2),Math.round(w),Math.round(h));X.restore();return true}
      function ele(i,x,y,sc,al,rot,gl){ const m=EM[i],w=m[2]*sc,h=m[3]*sc; if(!ELE.ok){X.globalAlpha=cl(al);X.fillStyle='#6a9ad8';X.fillRect(x-w/2,y-h,w,h);X.globalAlpha=1;return false}
        X.save();X.translate(Math.round(x-w*.2),Math.round(y));if(rot)X.rotate(rot);X.globalAlpha=cl(al);X.drawImage(ELE.img,m[0],m[1],m[2],m[3],Math.round(-w*.3),Math.round(-h+3*sc),Math.round(w),Math.round(h));
        if(gl){X.globalCompositeOperation='lighter';X.globalAlpha=cl(al)*gl;X.drawImage(ELE.img,m[0],m[1],m[2],m[3],Math.round(-w*.3),Math.round(-h+3*sc),Math.round(w),Math.round(h))}
        X.restore();X.globalAlpha=1;X.globalCompositeOperation='source-over';return true}
      const crack=(x,l,n)=>TR.push({crack:1,x,l,m:l,ang:Array.from({length:n||9},(_,i)=>i/(n||9)*6.283+rnd(-.2,.2)),len:Array.from({length:n||9},()=>rnd(30,85))});
      function drawCrack(g,dt,i){g.l-=dt;if(g.l<=0){TR.splice(i,1);return}const q=g.l/g.m,gr=cl((1-q)*5);X.globalCompositeOperation='lighter';g.ang.forEach((a,j)=>{const L=g.len[j]*gr;X.strokeStyle=`rgba(255,${170+j*8},60,${q})`;X.lineWidth=2;X.beginPath();let x=g.x,y=FY+4;X.moveTo(x,y);for(let s2=1;s2<=5;s2++){x=g.x+Math.cos(a)*L*s2/5+rnd(-3,3);y=FY+4+Math.sin(a)*L*s2/5*.3;X.lineTo(x,y)}X.stroke()});X.globalCompositeOperation='source-over'}
      const BLUE=false,BC=c=>!BLUE?c:(c[0]==='#'?'#'+c.slice(5,7)+c.slice(3,5)+c.slice(1,3):c.split(',').reverse().join(',')),RGBA=(r,g,b,a)=>BLUE?`rgba(${b},${g},${r},${a})`:`rgba(${r},${g},${b},${a})`;
      const GOLD=['#fff2d0','#ffbe5a','#ff8a28','#e0480e','#8a1c06'];
      const S={};
      // ===== คอมโบหมัด: เครื่องยนต์กลาง =====
      const EXT={jab:['jab',6],twin:['twin',8],straight:['straight',6],lunge:['lunge',6],huge:['huge',8],roar:['buff',5],side:['kick2',7],round:['round',6],flyk:['flyk',5],knee:['knee',7],flyknee:['flyknee',4]};
      const KIND={jab:'p',twin:'p',straight:'p',lunge:'p',huge:'p',roar:'r',side:'k',round:'k',flyk:'k',knee:'n',flyknee:'n'};
      const CYC=['jab','twin','straight','twin','jab','lunge','twin','straight'];
      function star(x,y,sz,rot){TR.push({star:1,x,y,s:sz,l:.16,m:.16,rot:rot||0})}
      function streak(x1,y1,x2,y2,w){TR.push({streak:1,x1,y1,x2,y2,w,l:.1,m:.1})}
      function combo(cfg){const hits=cfg.hits,last=hits[hits.length-1];
       return {
        pose(){const tx=D[0]?D[0].x0:CX+150,dx=cfg.still?0:o.dashTo!=null?cl(+o.dashTo,0,8*T):cl(tx-46-CX,0,8*T);dashX=dx;const ox=dx*eo(t/cfg.dash);
          if(t<cfg.dash){if(cfg.leap){const q=cl(t/cfg.dash);return{row:'leap',f:Math.min(6,Math.floor(q*7)),ox,oy:-cfg.leap*Math.sin(Math.PI*q)}}return{row:'dash',f:4+Math.min(2,Math.floor(t/cfg.dash*3)),ox,oy:0}}
          if(cfg.wind&&t>=cfg.wind[0]&&t<last.at)return{row:'coil',f:t<cfg.wind[0]+.12?5:6,ox:dx,oy:0};
          let k=-1;for(let i=0;i<hits.length;i++)if(t>=hits[i].at)k=i;
          if(k>=0&&t-hits[k].at<(hits[k].fin?.28:(KIND[hits[k].pose]==='p'?.055:.075))){const e=EXT[hits[k].pose];return{row:e[0],f:e[1],ox:dx,oy:hits[k].oy||0}}
          if(t<last.at+.7)return{row:'guard',f:5,ox:dx,oy:0};return{row:'idle',f:0,ox:dx,oy:0}},
        back(dt){const tx=D[0].x0,dx=dashX,ox=dx*eo(t/cfg.dash),px=CX+ox,hy=FY-30,lo=(cfg.leap&&t<cfg.dash)?-cfg.leap*Math.sin(Math.PI*cl(t/cfg.dash)):0;
          once('go',0,()=>{if(BLUE){for(let k=0;k<4;k++)streak(CX-6,hy-14+k*9,tx-18,hy-14+k*9,9-k*1.5);TR.push({gh:1,x:CX+dx*.35,y:FY,f:4,row:'dash',l:.3,m:.3});TR.push({gh:1,x:CX+dx*.7,y:FY,f:5,row:'dash',l:.26,m:.26})}flash=.4;flashC=BC('255,235,170');ringFx(CX,FY-2,46,BC('#ffe27a'),.3,3);burst(CX,FY-6,16,110,[GOLD[0],GOLD[2],'#d8c8a0'],.45,120)});
          // ช่วงพุ่ง: เงา + เส้นสปีด
          if(t<cfg.dash+.02&&!cfg.still){TR.push({gh:1,x:px,y:FY+lo,f:cfg.leap?4:4,row:cfg.leap?'leap':'dash',l:.22,m:.22});for(let k=0;k<5;k++)rect(px-26-((k*41+t*1400)%70),FY-18-k*7,16+k%3*8,1,GOLD[0],.8,true);for(let i=0;i<4;i++)pt({x:px-rnd(4,14),y:FY-rnd(0,6),vx:-rnd(40,150),vy:-rnd(10,40),l:.4,c:['#b8a888','#d8c8a0','#8a7a60'][i%3],s:2+(i&1),add:false})}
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
            H(0,{part:h.part,pct:h.pct,mul:1,big:!!h.fin,push:h.push||30,up:h.up||0,stun:h.stun||0});
            D.forEach((d,i)=>{if(i){H(i,{part:h.part,pct:Math.round(h.pct*.7),mul:.7,push:(h.push||30)+(d.x0>tx?20:-20),up:h.fin?(h.up||0)*.6:0,stun:h.stun||0});if(h.fin||k%3===0){star(d.x0,FY-28,h.fin?24:12,rnd(1));burst(d.x0,FY-26,h.fin?14:5,90,[GOLD[0],GOLD[2]],.35)}}})}));
          cfg.after&&cfg.after(tx,px,dt);
          for(let i=TR.length-1;i>=0;i--){const g=TR[i];
            if(g.gh){g.l-=dt;if(g.l<=0){TR.splice(i,1);continue}const a=g.l/g.m;glow(g.x,g.y-24,22*a,BC('255,190,60'),.4*a);ghost(g.row,g.f,g.x,g.y,.5*a);continue}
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
      // ===== กรงเล็บพยัคฆ์ (t1) · พุ่งฟัน 3 + กากบาท =====
      S.claw=combo({dash:.1,dim:.3,hits:[
        {at:.14,pct:350,part:'slash1',lvl:0,pose:'straight',push:30},{at:.26,pct:350,part:'slash2',lvl:0,pose:'twin',push:30},{at:.38,pct:350,part:'slash3',lvl:0,pose:'lunge',push:40},
        {at:.62,pct:1150,part:'finisher',lvl:1,fin:1,pose:'huge',push:240,up:80}],
        hitfx:(h,k,ix,jy)=>{if(!h.fin)clawFx(ix,jy,k%2?-.8:.8,3,52,.3,6)},
        finisher:(h,tx,px,hy)=>{flash=.9;flashC='255,225,170';shk(15);hs=.12;slowT=.24;if(CLA.ok)clawFixed(tx,hy,[4],1.35,.45);else{clawFx(tx,hy,.85,3,104,.42,9);clawFx(tx,hy,-.85,3,104,.42,9)}tig([5],px-8,.9,.42,.8);star(tx,hy,60,.3);ringFx(tx,FY-2,120,GOLD[0],.55,6);ringFx(tx,FY-2,76,GOLD[3],.5,4);roarWave(tx,hy,110,.5);debris(tx,14);burst(tx,hy,44,210,[GOLD[0],GOLD[1],GOLD[2],GOLD[3]],.7,150,50)}});
      // ===== กระโจนข้ามฟ้า (t2) · กระโดดโค้ง เตะดิ่ง ตะปบทุบพื้น =====
      S.leap=combo({dash:.3,leap:42,dim:.35,hits:[{at:.34,pct:700,part:'dive',lvl:1,pose:'flyk',oy:-20,push:60},{at:.52,pct:1700,part:'finisher',lvl:1,fin:1,pose:'huge',push:200,up:110,stun:.5}],
        hitfx:(h,k,ix,jy,px)=>{if(!h.fin){clawFx(ix,jy-6,1.2,2,60,.3,6);tig([2],ix-34,.8,.3,.7)}},
        finisher:(h,tx,px,hy)=>{flash=1;flashC='255,225,170';shk(20);hs=.14;slowT=.28;if(CLA.ok)clawFixed(tx,FY-44,[5],1.5,.5);else{for(const dx2 of[-18,0,18])TR.push({spike:1,x:tx+dx2,y:hy,l:.28,m:.28,w:8,h:80});clawFx(tx,hy-10,1.35,3,112,.45,10,.05)}tig([3],tx-40,1.0,.5,.8);star(tx,hy,64,.2);ringFx(tx,FY-2,150,GOLD[0],.7,7);ringFx(tx,FY-2,100,GOLD[2],.6,5);ringFx(tx,FY-2,60,GOLD[3],.5,4);crack(tx,1.5,12);debris(tx,22);burst(tx,hy,50,230,[GOLD[0],GOLD[1],GOLD[2],GOLD[3]],.8,150,60)}});
      // ===== พายุเข่าพยัคฆ์ (t3) · รัวเข่า 6 ในพายุกรงเล็บ =====
      const kHits=[];for(let i=0;i<6;i++)kHits.push({at:.15+i*.075,pct:260,part:'knee'+(i+1),lvl:0,pose:'knee',push:12});
      kHits.push({at:.78,pct:1400,part:'finisher',lvl:1,fin:1,pose:'flyknee',oy:-12,push:140,up:230,stun:.5});
      S.knee=combo({dash:.1,dim:.4,hits:kHits,
        hitfx:(h,k,ix,jy)=>{if(!h.fin)clawFx(ix+rnd(-6,6),jy+rnd(-8,8),(k%2?1:-1)*rnd(.9,1.4),2,40,.26,5,.25)},
        after:(tx,px,dt)=>{if(t>.12&&t<.8){for(let i=0;i<3;i++){const a=t*14+i*2.1,rr=22+i*8;pt({x:tx-12+Math.cos(a)*rr,y:FY-26+Math.sin(a)*rr*.45+(i-1)*14,vx:-Math.sin(a)*70,vy:Math.cos(a)*30-8,l:.22,c:[GOLD[0],GOLD[2],GOLD[3]][i],s:i?1:2})}
            if(Math.random()<.35){const a=rnd(6.28);clawFx(tx-12+Math.cos(a)*26,FY-28+Math.sin(a)*12,a+1.57,2,30,.2,4,.3)}}},
        finisher:(h,tx,px,hy)=>{flash=.9;flashC='255,225,170';shk(16);hs=.12;slowT=.26;TR.push({spike:1,x:tx,y:hy,l:.34,m:.34,w:16,h:100});TR.push({kring:1,x:tx,sc:1.0,l:.45,m:.45});tig([6],px-20,.85,.45,.8,tx-6);for(let k=0;k<6;k++){const a=k*1.047;clawFx(tx+Math.cos(a)*30,hy+Math.sin(a)*14,a+1.57,2,44,.4,6,.3)}roarWave(tx,hy,100,.5);star(tx,hy,60,.2);ringFx(tx,FY-2,100,GOLD[0],.55,6);ringFx(tx,FY-2,64,GOLD[3],.5,4);debris(tx,12);burst(tx,hy,44,210,[GOLD[0],GOLD[1],GOLD[2],GOLD[3]],.8,150,60)}});
      // ===== ตะปบฉีกเดี่ยว (t4) · ย่อรวมพลัง ตะปบเดียวจบ =====
      S.pounce=combo({dash:.1,dim:.55,wind:[.14],hits:[{at:.64,pct:3000,part:'finisher',lvl:1,fin:1,pose:'lunge',push:300,up:70,stun:.6}],
        after:(tx,px,dt)=>{once('tcr',.14,()=>tig([0],px-26,.9,.5,.75))},
        finisher:(h,tx,px,hy)=>{flash=1;flashC='255,230,180';shk(24);hs=.18;slowT=.34;tig([1,2,3],px+4,1.25,.55,.9,tx-16);roarHead(tx+6,FY-78,.5,.5,.8);if(CLA.ok){clawFixed(tx,FY-44,[5],1.6,.55);clawFx(tx,hy,.95,3,150,.5)}else{for(let j=0;j<5;j++)clawFx(tx+(j-2)*4,hy-4+(j-2)*3,.95,1,130,.5,11,.1+j*.01);clawFx(tx,hy,.95,5,130,.5,12,.1)}TR.push({slash:1,x:tx-10,y:hy,R:70,tilt:.5,l:.3,m:.3});star(tx,hy,90,.1);ringFx(tx,FY-2,170,GOLD[0],.8,7);ringFx(tx,FY-2,112,GOLD[2],.7,5);ringFx(tx,hy,64,GOLD[0],.5,4,1.4);roarWave(tx,hy,130,.6);crack(tx,1.7,13);debris(tx,24);burst(tx,hy,64,250,[GOLD[0],GOLD[1],GOLD[2],GOLD[3]],1,170,60)}});
      // ===== พยัคฆ์หมื่นกรงเล็บ (tu1) · ฟันสั้นรัวศัตรูรอบตัว =====
      const swPose=['jab','twin','straight','lunge','twin'];
      const swHits=[];for(let i=0;i<10;i++)swHits.push({at:.14+i*.085,pct:220,part:'claw'+(i+1),lvl:0,pose:swPose[i%5],push:8});
      swHits.push({at:1.15,pct:1300,part:'finisher',lvl:1,fin:1,pose:'huge',push:220,up:60,stun:.6});
      S.swarm=combo({dash:.01,still:1,dim:.5,hits:swHits,
        hitfx:(h,k,ix,jy,px)=>{if(h.fin)return;D.forEach(d=>clawFx(d.x0-12+rnd(-8,8),FY-30+rnd(-14,10),rnd(-1.4,1.4)+(k%2?1.57:0),3,rnd(34,52),.26,5,.2))},
        after:(tx,px,dt)=>{if(t>.1&&t<1.1&&Math.random()<.7){const a=rnd(6.28),rr=rnd(26,70);clawFx(px+Math.cos(a)*rr+10,FY-30+Math.sin(a)*rr*.45,a+1.2,2,rnd(26,40),.2,4,.25)}
          if(t>.8&&t<1.15){const q=cl((t-.8)/.35);glow(px+6,FY-30,20+q*50,'255,150,50',.4+.4*q);arc(px+6,FY-6,26+q*34,9+q*11,GOLD[2],2,0,6.3,.4+.6*q)}},
        finisher:(h,tx,px,hy)=>{flash=1;flashC='255,225,170';shk(20);hs=.14;slowT=.3;tig([4],px-14,.95,.6,.8);fireRing(px+6,FY-10,1.1,.7);if(CLA.ok)clawFixed(px+6,FY-48,[6],1.75,.6);else for(let k=0;k<8;k++){const a=k*.785;clawFx(px+6+Math.cos(a)*34,FY-30+Math.sin(a)*16,a+1.2,3,70,.45,8,.2)}roarWave(px+6,FY-28,150,.6);ringFx(px+6,FY-2,130,GOLD[0],.7,6);ringFx(px+6,FY-2,84,GOLD[2],.6,5);star(tx,hy,70,.2);D.forEach(d=>{star(d.x0-10,FY-30,40,rnd(1))});debris(px+30,16);burst(px+6,FY-28,60,240,[GOLD[0],GOLD[1],GOLD[2],GOLD[3]],.8,160,50)}});
      // ===== คำรามพยัคฆ์ (t5) · ยืนคำรามเสียงสะเทือน ศัตรูรอบตัวกลัวมึน =====
      S.roar=combo({dash:.01,still:1,dim:.55,hits:[{at:.34,pct:600,part:'roar1',lvl:0,pose:'roar',push:60},{at:.56,pct:600,part:'roar2',lvl:0,pose:'roar',push:80},{at:.8,pct:1500,part:'finisher',lvl:1,fin:1,pose:'roar',push:320,up:50,stun:1}],
        hitfx:(h,k,ix,jy,px)=>{if(!h.fin){roarWave(px+14,FY-34,110+k*30,.5);ringFx(px+6,FY-2,70+k*20,GOLD[2],.4,4);shk(5);D.forEach(d=>star(d.x0-10,FY-30,16,rnd(1)))}},
        after:(tx,px,dt)=>{once('rg',.05,()=>{tig([4],px-16,1.0,1.0,.75);glow(px+6,FY-30,40,'255,120,40',.6)});once('rh',.3,()=>roarHead(px+36,FY-66,.62,.55));once('rh2',.52,()=>roarHead(px+40,FY-68,.72,.5));
          if(t>.1&&t<.85){const q=cl((t-.1)/.7);glow(px+8,FY-32,18+q*40,'255,150,50',.3+.4*q)}},
        finisher:(h,tx,px,hy)=>{flash=1;flashC='255,225,170';shk(22);hs=.14;slowT=.3;roarHead(px+44,FY-70,1.0,.7);roarWave(px+14,FY-34,190,.65);roarWave(px+14,FY-34,130,.55);fireRing(px+6,FY-10,1.35,.8);ringFx(px+6,FY-2,170,GOLD[0],.8,7);ringFx(px+6,FY-2,110,GOLD[2],.7,5);D.forEach(d=>{star(d.x0-10,FY-30,44,rnd(1));clawFx(d.x0-10,FY-36,.9,3,56,.35,6)});debris(px+36,16);burst(px+8,FY-30,60,240,[GOLD[0],GOLD[1],GOLD[2],GOLD[3]],.8,160,40)}});
      // ===== ร่างพยัคฆ์คลั่ง (tb1 · บัฟ) =====
      S.aura={pose(){return{row:'buff',f:Math.min(8,Math.floor(Math.min(1,t/.9)*9)),ox:0,oy:0}},
       back(dt){const TT=SK.aura.T,on=cl(t/.45)*(1-cl((t-TT+.7)/.7));
        once('go',0,()=>{tig([4],CX-12,1.1,.9,.9);roarHead(CX+30,FY-66,.7,.9);fireRing(CX,FY-8,1.15,.9);flash=.7;flashC='255,200,120';shk(8);hs=.05;roarWave(CX+8,FY-34,170,.8);ringFx(CX,FY-2,110,GOLD[2],.7,5);ringFx(CX,FY-2,66,GOLD[0],.6,3);burst(CX,FY-14,44,150,[GOLD[0],GOLD[1],GOLD[2],GOLD[3]],.8)});
        once('r2',.18,()=>roarWave(CX+8,FY-34,130,.7));once('r3',.36,()=>roarWave(CX+8,FY-34,90,.6));
        dim=.22*on;const kk=Math.floor(t/1.2);if(kk>0)once('hp'+kk,kk*1.2,()=>{roarHead(CX+30,FY-62,.42,.4,.6);roarWave(CX+8,FY-34,80,.45)});
        if(on>0){rspr(6,CX,FY-8,.95*(1+.02*Math.sin(t*3)),.5*on);
          glow(CX,FY-34,46,'255,110,30',(.3+.08*Math.sin(t*5))*on);tspr(4,CX-20,FY+3,.72*(1+.02*Math.sin(t*3)),.3*on);
          for(let k=0;k<3;k++){const rx=38-k*9;X.save();X.setLineDash(k==1?[3,3]:[8,4]);X.lineDashOffset=-t*(k%2?-30:30);arc(CX,FY-2,rx*on,rx*.3*on,[GOLD[2],GOLD[0],GOLD[3]][k],2,0,6.3,on);X.restore()}
          // ลายเสือ: เส้นเฉียงวิบบนพื้นวง
          for(let k=0;k<5;k++){const a=k*1.256+t*.5,fx=CX+Math.cos(a)*30*on,fy=FY-2+Math.sin(a)*9*on;rect(fx-1,fy-4,2,6,GOLD[4],.9*on,false);rect(fx-1,fy-5,1,3,GOLD[2],on,true)}
          // กรงเล็บโคจร 3 ชุด
          for(let k=0;k<3;k++){const a=t*2.2+k*2.094,x=CX+Math.cos(a)*28,y=FY-34+Math.sin(a)*9,vis=Math.sin(a)>0?1:.5;X.save();X.translate(Math.round(x),Math.round(y));X.rotate(a*.4+.6);X.globalAlpha=on*vis;[-3,0,3].forEach((o2,j)=>{X.fillStyle=GOLD[4];X.fillRect(o2-1,-6,3,12);X.fillStyle=GOLD[2];X.fillRect(o2,-5,1,10);X.fillStyle=GOLD[0];X.fillRect(o2,-5,1,3)});X.restore();X.globalAlpha=1;glow(x,y,9,'255,150,50',.35*on*vis)}
          // ชีพจรคำรามทุก 1.2 วิ
          const ph=(t%1.2);if(ph<.5){const q=ph/.5;X.save();X.globalCompositeOperation='lighter';X.strokeStyle=GOLD[1];X.lineWidth=2;X.globalAlpha=(1-q)*on*.8;[0,Math.PI].forEach(b0=>{X.beginPath();X.arc(CX+4,FY-32,10+q*40,b0-.7,b0+.7);X.stroke()});X.restore()}
          for(let i=0;i<2;i++)pt({x:CX+rnd(-22,22),y:FY-rnd(0,8),vx:rnd(-10,10),vy:-rnd(36,90),l:.8,c:[GOLD[1],GOLD[2],GOLD[3]][i],s:i?1:2});
        }},front(){}};

      function reset(){seedv=seed>>>0||1;t=T0[cur]||0;drawn=true;frames_=0;fired={};P=[];R=[];DN=[];TR=[];shake=0;flash=0;dim=0;slow=1;slowT=0;hs=0;stopping=false;mkD()}
      reset();
      this.shake={x:0,y:0}; this.offset={x:0,y:0}; this.pose={row:'idle',sheetRow:22,frame:0}; this.skill=skill; this.tile=T; this.running=false;
      this.start=()=>{reset();running=true;this.running=true;sync()};
      this.stop=()=>{if(cur==='aura'&&running&&!stopping){stopping=true;SK.aura.T=Math.min(SK.aura.T,t+.7)}};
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
      Object.defineProperty(this,'duration',{get:()=>(cur==='aura'&&o.loop&&!stopping)?1e9:SK[cur].T-(T0[cur]||0)});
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
  root.MuayTigerV3Vfx=MuayTigerVfx; if(typeof module!=="undefined") module.exports={MuayTigerV3Vfx:MuayTigerVfx,SHEET_ROW};
})(typeof window!=='undefined'?window:globalThis);
