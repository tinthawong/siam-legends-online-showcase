// มวยคชสาร V3 (ผู้ใช้ส่ง 2026-10-20 · Downloads/muay_v3_kacha_demo (1).html รุ่นที่มีศิลาถล่ม + ธีมฟ้า) — แก้สำหรับเกม: opts.dashTo / opts.noTimeWarp / เรียก cfg.hitfx (ศิลาตกถึงพื้น · เดิมประกาศไว้แต่ไม่ถูกเรียก) · ห่อที่ client/src/classSprites/vfx/muayV2C.ts
// MuayV3KachaVfx — นักมวยคชสาร V3 "พญาคชสาร" (Lv.100) · คอมโบหมัดโหด · Canvas 2D พิกเซลอาร์ต วาดด้วยโค้ดทั้งหมด · กดแล้วออกสกิลทันที ไม่มีชาร์จ
//   'rush'  คชสารรัวหมัด (v3a1)   : หมัดล้วน พุ่งเข้าประชิด รัวหมัด 8 ฮิต (ชั้นละ 150%) แล้วหมัดปิดท้ายช้างวิญญาณพุ่งทะลวงเป็นลำแสง 1,800% · รวม 3,000%
//   'tusk'  เตะงาคู่ผ่าฟ้า (v3a2) : เตะล้วน เตะข้าง 500% → เตะหวด 600% → เตะบินหมุนปิดท้ายผ่ากากบาท (เสี้ยวงาคู่) ยกศัตรูลอยสูง 2,000% (มึน 0.5 วิ) · รวม 3,100%
//   'sweep' เหวี่ยงงวงกวาด (v3a3) : เตะหวดกวาดกว้าง 400% → 500% → เตะกวาดช้างวิญญาณผลักทั้งแผ่น 1,600% (มึน 0.4 วิ) · รวม 2,500%
//   'stomp' ช้างเหยียบพื้นสะเทือน (v3a4) : เข่า 500% → เข่าบินกระโดด ช้างวิญญาณกระทืบพื้นสะเทือน 2,100% (มึน 1 วิ) · รวม 2,600%
//   'quake' ศิลาถล่มคชสาร (v3a5) : เข่ายกลอย 400% → ก้อนศิลาถล่มลงทับเป้าทุกตัว 500% + 500% → ช้างวิญญาณทุบศิลายักษ์ 1,600% (มึน 0.8 วิ) · รวม 3,000%
//   'crush' พญาคชสารบดขยี้ (v3u1) : รัว 16 ฮิตผสม หมัด/เตะ/เข่า สลับกัน (ชั้นละ 120%) → หยุดรวมพลัง → เข่าบินช้างศึกยักษ์ระเบิดทั้งแผ่นดิน 4,000% (มึน 1 วิ) · รวม 5,920%
//   'armor' เกราะคชาธาร (v3b1)    : บัฟ ช้างวิญญาณทองห่อหุ้มร่างเป็นเกราะ แผ่นเกราะโคจร ชีพจรทองทุก 1 วิ · opts.duration=วินาทีที่บัฟอยู่ (30–50) หรือ opts.loop=true ค้างจนสั่ง fx.stop()
//   opts.blue=true/false : สลับธีมไฟสีฟ้า/ทอง ทั้งสี เสี้ยวเตะ เสาแรง (ค่าเริ่มต้น: ฟ้าทั้งชุด · ส่ง blue:false ถ้าอยากได้ทอง)
//   alias: v3a1/charge=rush · v3a2/grab=tusk · v3u1/army=crush · v3b1/buff=armor
// ออกแบบหันขวา (E) — ทิศซ้ายให้เกมกลับด้านทั้งฉาก · 1 ช่อง = 32px · เซลล์สไปรต์ 64 · ตัวละครอยู่ที่ (CX-32+offset.x, SY+offset.y) CX=72 SY=35 เท้า y=88
// ใช้งาน (host) เหมือน MuayV2CSkillVfx:
//   const fx=new MuayV3KachaVfx('charge',5,{targets:[{x:150},{x:180},...], onHit:(i,info)=>{...}, ghost:(ctx,sheetRow,frame,x,y,alpha)=>{...}, atk:150, numbers:false});
//   fx.start();  ทุกเฟรม: fx.update(dt); ctx.translate(fx.shake.x,fx.shake.y); fx.drawBack(ctx); → วาดตัวละคร: แถวสไปรต์ fx.pose.sheetRow เฟรม fx.pose.frame ที่ (72-32+fx.offset.x, 35+fx.offset.y) → fx.draw(ctx);
//   targets = ศัตรูจริง: ตัวแรก = เป้าที่กด (x = พิกเซลข้างหน้า(+)/หลัง(−)ตัวละคร) ที่เหลือ = ตัวรอบข้างที่โดน · ไม่ส่ง = ตำแหน่งตัวอย่าง
//   onHit(i,{part,pct,mul,dmg,push,up,stun,pull,big,x,y}) · pct=% ATK ที่ควรคิด (รวม 70% ของตัวรอบข้างแล้ว) · part='jab1..8'|'sidekick'|'roundhouse'|'barrage1..16'|'finisher' · push=ความเร็วผลัก px/s (+หน้า/−หลัง) · up=ความเร็วลอย · pull=true ให้ host ดึงศัตรูเข้าหาเป้าหลัก
//   fx.dashDistance = ระยะพุ่งตัวละคร (px) ของ 'charge' ให้ host เลื่อนตัวละครจริงไปยืนหลังช้าง (ไม่กลับที่เดิม) · fx.screenFx={flash,flashRGB,dim,dimRGB} · fx.timeScale/fx.hitStop หน่วงโลกเกม
// หมายเหตุ: ถ้า host ข้าม drawBack เฟรมไหน update() จะรันอีเวนต์ให้เอง (onHit ไม่หาย) · เรียก update→drawBack→draw อย่างละครั้งต่อเฟรม
(function (root) {
  const SHEET_ROW={idle:22,dash:47,coil:59,huge:42,crouch:14,leap:16,buff:13,jab:46,twin:38,straight:37,lunge:40,guard:44,round:1,kick2:2,flyk:10,knee:52,flyknee:58};
  const DUR={rush:1.45,tusk:1.25,sweep:1.35,stomp:1.5,quake:1.9,crush:2.2,armor:3.6}, NAME={rush:'คชสารรัวหมัด',tusk:'เตะงาคู่ผ่าฟ้า',sweep:'เหวี่ยงงวงกวาด',stomp:'ช้างเหยียบพื้นสะเทือน',quake:'ศิลาถล่มคชสาร',crush:'พญาคชสารบดขยี้',armor:'เกราะคชาธาร'}, RANGE={rush:6,tusk:6,sweep:6,stomp:6,quake:6,crush:7,armor:0};
  const ALIAS={v3a1:'rush',v3a2:'tusk',v3a3:'sweep',v3a4:'stomp',v3a5:'quake',v3u1:'crush',v3b1:'armor',buff:'armor',charge:'rush',grab:'tusk',army:'crush'};
  const EM=[[0, 0, 104, 78], [105, 0, 208, 155]]; // อะตลาสช้างวิญญาณ [x,y,w,h] 0 = เล็ก 104px · 1 = ใหญ่ 208px (หันขวา เท้าอยู่ล่าง)
  const KM=[[0, 0, 62, 55], [63, 0, 84, 88], [148, 0, 96, 108], [245, 0, 93, 106], [339, 0, 83, 80], [423, 0, 96, 99], [520, 0, 94, 97], [615, 0, 89, 82]]; // อะตลาสเสี้ยวเตะไฟ 0-3 = เสี้ยวโต · 4-7 = ระเบิด/ฝุ่น
  const KK={img:null,ok:false}; if(typeof Image!=='undefined'){KK.img=new Image();KK.img.onload=()=>{KK.ok=true};(globalThis.__lazyVfxImg??={q:[],go:false}).go?(KK.img.src='/vfx/muayV3KachaVfx/0-7d7cd200.png'):globalThis.__lazyVfxImg.q.push([KK.img,'/vfx/muayV3KachaVfx/0-7d7cd200.png'])}
  const NM=[[0, 0, 44, 44], [45, 0, 56, 77], [102, 0, 67, 100], [170, 0, 62, 95], [233, 0, 91, 66], [325, 0, 96, 94], [422, 0, 96, 107], [519, 0, 85, 93]]; // อะตลาสเสาเข่า 0-3 = เสาพุ่ง · 4-7 = คลื่นกระแทกพื้น (จุดยึดกลางล่าง)
  const KN={img:null,ok:false}; if(typeof Image!=='undefined'){KN.img=new Image();KN.img.onload=()=>{KN.ok=true};(globalThis.__lazyVfxImg??={q:[],go:false}).go?(KN.img.src='/vfx/muayV3KachaVfx/1-738ca124.png'):globalThis.__lazyVfxImg.q.push([KN.img,'/vfx/muayV3KachaVfx/1-738ca124.png'])}
  const AM=[[0, 0, 206, 224], [207, 0, 211, 170], [419, 0, 211, 170], [631, 0, 210, 173], [842, 0, 207, 217], [1050, 0, 210, 194], [1261, 0, 211, 183], [1473, 0, 206, 194]]; // อะตลาสช้างวิญญาณทอง-ฟ้า 0-3 = วิ่ง · 4 = ยืนสองขา · 5 = กระทืบ · 6 = พุ่งก้มงา · 7 = สลายเป็นแสง (จุดยึดกลางล่าง)
  const EA={img:null,ok:false}; if(typeof Image!=='undefined'){EA.img=new Image();EA.img.onload=()=>{EA.ok=true};(globalThis.__lazyVfxImg??={q:[],go:false}).go?(EA.img.src='/vfx/muayV3KachaVfx/2-3ffc3c84.png'):globalThis.__lazyVfxImg.q.push([EA.img,'/vfx/muayV3KachaVfx/2-3ffc3c84.png'])}
  const KMB=[[0, 0, 75, 59], [76, 0, 87, 68], [164, 0, 94, 82], [259, 0, 89, 81], [349, 0, 89, 83], [439, 0, 91, 83], [531, 0, 87, 84], [619, 0, 83, 82]]; const KKB={img:null,ok:false}; if(typeof Image!=='undefined'){KKB.img=new Image();KKB.img.onload=()=>{KKB.ok=true};(globalThis.__lazyVfxImg??={q:[],go:false}).go?(KKB.img.src='/vfx/muayV3KachaVfx/3-9e9e1370.png'):globalThis.__lazyVfxImg.q.push([KKB.img,'/vfx/muayV3KachaVfx/3-9e9e1370.png'])} // ชุดสีฟ้า: เสี้ยวเตะ/ระเบิด
  const NMB=[[0, 0, 48, 44], [49, 0, 56, 78], [106, 0, 73, 99], [180, 0, 60, 92], [241, 0, 92, 72], [334, 0, 96, 95], [431, 0, 94, 104], [526, 0, 84, 106]]; const KNB={img:null,ok:false}; if(typeof Image!=='undefined'){KNB.img=new Image();KNB.img.onload=()=>{KNB.ok=true};(globalThis.__lazyVfxImg??={q:[],go:false}).go?(KNB.img.src='/vfx/muayV3KachaVfx/4-7aa53d93.png'):globalThis.__lazyVfxImg.q.push([KNB.img,'/vfx/muayV3KachaVfx/4-7aa53d93.png'])} // ชุดสีฟ้า: เสาแรง/คลื่นพื้น
  const ELE={img:null,ok:false}; if(typeof Image!=='undefined'){ELE.img=new Image();ELE.img.onload=()=>{ELE.ok=true};(globalThis.__lazyVfxImg??={q:[],go:false}).go?(ELE.img.src='/vfx/muayV3KachaVfx/5-24e08648.png'):globalThis.__lazyVfxImg.q.push([ELE.img,'/vfx/muayV3KachaVfx/5-24e08648.png'])}
  const OX=2, OY=-30;
  class MuayV3KachaVfx {
    static get DURATION(){return DUR} static get NAMES(){return NAME} static get RANGE_TILES(){return RANGE} static get SIZE(){return {w:384,h:144,cx:72,sy:35,cell:64}}
    constructor(skill='rush', seed=5, opts){
      skill=ALIAS[skill]||skill; if(!DUR[skill])skill='rush';
      const o=opts||{}, self=this, CX=70, FY=118, T=o.tilePx||32, cur=skill;
      const T0={rush:0,tusk:0,sweep:0,stomp:0,quake:0,crush:0,armor:0};
      const NF=function(){}, NG={addColorStop(){}}, NULLCTX=new Proxy(NF,{get:(_,k)=>(k==='createRadialGradient'||k==='createLinearGradient')?()=>NG:NF,set:()=>true}); let drawn=true,frames_=0,dashX=0;
      const SK={rush:{T:DUR.rush},tusk:{T:DUR.tusk},sweep:{T:DUR.sweep},stomp:{T:DUR.stomp},quake:{T:DUR.quake},crush:{T:DUR.crush},armor:{T:DUR.armor}}; if(cur==='armor')SK.armor.T=o.loop?1e9:Math.max(2,+o.duration||DUR.armor);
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
      const def={rush:[150,175,128,205],tusk:[150,175,128,205],sweep:[150,175,128,205],stomp:[150,175,128,205],quake:[150,175,128,205],crush:[170,150,205,190,235,130],armor:[]}[cur];
      const mkD=()=>{D=(o.targets&&o.targets.length?o.targets.slice(0,8).map(p=>p.x):def).map(x=>({x:CX+x,x0:CX+x}))};
      // H: แจ้ง host ว่าศัตรูลำดับ i โดนจริง
      function H(i,info){const d=D[i];if(!d)return;const pct=info.pct||0;if(i===0||info.big)dmg(d.x+rnd(-14,14),FY-38+rnd(-10,4),val(pct),!!info.big);if(o.onHit)o.onHit(i,Object.assign({part:'main',pct,mul:1,dmg:val(pct),push:0,up:0,stun:0,big:false,x:d.x0-OX,y:20},info))}
      const order=()=>D.map((d,i)=>i).sort((a,b)=>Math.abs(D[a].x0-D[0].x0)-Math.abs(D[b].x0-D[0].x0));
      const sky=(x,life,w,h)=>TR.push({sky:1,x,l:life,m:life,w,h});
      

      // ช้างวิญญาณ: i=0 เล็ก 1 ใหญ่ · (x,y)=กึ่งกลางเท้า · sc=ขนาด · rot=เอียง (หมุนรอบเท้าหลัง) · gl=แสงทองเสริม
      function nspr(i,x,yb,sc,al,add){ const BA=BLUE&&KNB.ok;if(!(BA||KN.ok))return false;const q=(BA?NMB:NM)[i],w=q[2]*sc,h=q[3]*sc;X.save();X.globalAlpha=cl(al);if(add)X.globalCompositeOperation='lighter';X.drawImage((BA?KNB:KN).img,q[0],q[1],q[2],q[3],Math.round(x-w/2),Math.round(yb-h),Math.round(w),Math.round(h));X.restore();return true}
      function aspr(i,x,yb,sc,al){ if(!EA.ok)return false;const q=AM[i],w=q[2]*sc,h=q[3]*sc;X.save();X.globalAlpha=cl(al);X.drawImage(EA.img,q[0],q[1],q[2],q[3],Math.round(x-w/2),Math.round(yb-h),Math.round(w),Math.round(h));X.restore();return true}
      function kspr(i,x,y,sc,al,rot,add,flip){ const BA=BLUE&&KKB.ok;if(!(BA||KK.ok))return false;const q=(BA?KMB:KM)[i],w=q[2]*sc,h=q[3]*sc;X.save();X.translate(Math.round(x),Math.round(y));if(rot)X.rotate(rot);if(flip)X.scale(-1,1);X.globalAlpha=cl(al);if(add)X.globalCompositeOperation='lighter';X.drawImage((BA?KKB:KK).img,q[0],q[1],q[2],q[3],Math.round(-w/2),Math.round(-h/2),Math.round(w),Math.round(h));X.restore();return true}
      function ele(i,x,y,sc,al,rot,gl){ const m=EM[i],w=m[2]*sc,h=m[3]*sc; if(!ELE.ok){X.globalAlpha=cl(al);X.fillStyle='#6a9ad8';X.fillRect(x-w/2,y-h,w,h);X.globalAlpha=1;return false}
        X.save();X.translate(Math.round(x-w*.2),Math.round(y));if(rot)X.rotate(rot);X.globalAlpha=cl(al);X.drawImage(ELE.img,m[0],m[1],m[2],m[3],Math.round(-w*.3),Math.round(-h+3*sc),Math.round(w),Math.round(h));
        if(gl){X.globalCompositeOperation='lighter';X.globalAlpha=cl(al)*gl;X.drawImage(ELE.img,m[0],m[1],m[2],m[3],Math.round(-w*.3),Math.round(-h+3*sc),Math.round(w),Math.round(h))}
        X.restore();X.globalAlpha=1;X.globalCompositeOperation='source-over';return true}
      const crack=(x,l,n)=>TR.push({crack:1,x,l,m:l,ang:Array.from({length:n||9},(_,i)=>i/(n||9)*6.283+rnd(-.2,.2)),len:Array.from({length:n||9},()=>rnd(30,85))});
      function drawCrack(g,dt,i){g.l-=dt;if(g.l<=0){TR.splice(i,1);return}const q=g.l/g.m,gr=cl((1-q)*5);X.globalCompositeOperation='lighter';g.ang.forEach((a,j)=>{const L=g.len[j]*gr;X.strokeStyle=`rgba(255,${170+j*8},60,${q})`;X.lineWidth=2;X.beginPath();let x=g.x,y=FY+4;X.moveTo(x,y);for(let s2=1;s2<=5;s2++){x=g.x+Math.cos(a)*L*s2/5+rnd(-3,3);y=FY+4+Math.sin(a)*L*s2/5*.3;X.lineTo(x,y)}X.stroke()});X.globalCompositeOperation='source-over'}
      const BLUE=(o.blue!==undefined&&o.blue!==null)?!!o.blue:true,BC=c=>!BLUE?c:(c[0]==='#'?'#'+c.slice(5,7)+c.slice(3,5)+c.slice(1,3):c.split(',').reverse().join(',')),RGBA=(r,g,b,a)=>BLUE?`rgba(${b},${g},${r},${a})`:`rgba(${r},${g},${b},${a})`;
      const GOLD=['#fffbe0','#ffe27a','#ffd24a','#ffb02a','#e08a1a'].map(BC);
      const S={};
      // ===== คอมโบหมัด: เครื่องยนต์กลาง =====
      const EXT={jab:['jab',6],twin:['twin',8],straight:['straight',6],lunge:['lunge',6],huge:['huge',8],side:['kick2',7],round:['round',6],flyk:['flyk',5],knee:['knee',7],flyknee:['flyknee',4]};
      const KIND={jab:'p',twin:'p',straight:'p',lunge:'p',huge:'p',side:'k',round:'k',flyk:'k',knee:'n',flyknee:'n'};
      const CYC=['jab','twin','straight','twin','jab','lunge','twin','straight'];
      function star(x,y,sz,rot){TR.push({star:1,x,y,s:sz,l:.16,m:.16,rot:rot||0})}
      function streak(x1,y1,x2,y2,w){TR.push({streak:1,x1,y1,x2,y2,w,l:.1,m:.1})}
      function combo(cfg){const hits=cfg.hits,last=hits[hits.length-1];
       return {
        pose(){const tx=D[0]?D[0].x0:CX+150,dx=o.dashTo!=null?cl(+o.dashTo,0,8*T):cl(tx-46-CX,0,8*T);dashX=dx;const ox=dx*eo(t/cfg.dash);
          if(t<cfg.dash)return{row:'dash',f:4+Math.min(2,Math.floor(t/cfg.dash*3)),ox,oy:0};
          if(cfg.wind&&t>=cfg.wind[0]&&t<last.at)return{row:'coil',f:t<cfg.wind[0]+.12?5:6,ox:dx,oy:0};
          let k=-1;for(let i=0;i<hits.length;i++)if(t>=hits[i].at)k=i;
          if(k>=0&&t-hits[k].at<(hits[k].fin?.28:(KIND[hits[k].pose]==='p'?.055:.075))){const e=EXT[hits[k].pose];return{row:e[0],f:e[1],ox:dx,oy:hits[k].oy||0}}
          if(t<last.at+.7)return{row:'guard',f:5,ox:dx,oy:0};return{row:'idle',f:0,ox:dx,oy:0}},
        back(dt){const tx=D[0].x0,dx=dashX,ox=dx*eo(t/cfg.dash),px=CX+ox,hy=FY-30;
          once('go',0,()=>{if(BLUE){for(let k=0;k<4;k++)streak(CX-6,hy-14+k*9,tx-18,hy-14+k*9,9-k*1.5);TR.push({gh:1,x:CX+dx*.35,y:FY,f:4,row:'dash',l:.3,m:.3});TR.push({gh:1,x:CX+dx*.7,y:FY,f:5,row:'dash',l:.26,m:.26})}flash=.4;flashC=BC('255,235,170');ringFx(CX,FY-2,46,BC('#ffe27a'),.3,3);burst(CX,FY-6,16,110,[GOLD[0],GOLD[2],'#d8c8a0'],.45,120)});
          // ช่วงพุ่ง: เงา + เส้นสปีด
          if(t<cfg.dash+.02){TR.push({gh:1,x:px,y:FY,f:4,row:'dash',l:.22,m:.22});for(let k=0;k<5;k++)rect(px-26-((k*41+t*1400)%70),FY-18-k*7,16+k%3*8,1,GOLD[0],.8,true);for(let i=0;i<4;i++)pt({x:px-rnd(4,14),y:FY-rnd(0,6),vx:-rnd(40,150),vy:-rnd(10,40),l:.4,c:['#b8a888','#d8c8a0','#8a7a60'][i%3],s:2+(i&1),add:false})}
          dim=Math.max(dim,(cfg.dim||.3)*cl(t/.15)*(t>last.at+.4?cl(1-(t-last.at-.4)/.5):1));
          if(cfg.wind&&t>=cfg.wind[0]&&t<last.at){const q=cl((t-cfg.wind[0])/(last.at-cfg.wind[0])),fx=px+22,fy=FY-28;dim=Math.max(dim,.78*cl((t-cfg.wind[0])/.12));glow(fx,fy,14+q*46,BC('255,170,50'),.5+.5*q);glow(fx,fy,6+q*16,BC('255,250,210'),.9*q);
            for(let i=0;i<4;i++){const a=rnd(6.283),r=60+rnd(30);pt({x:fx+Math.cos(a)*r,y:fy+Math.sin(a)*r*.7,vx:-Math.cos(a)*r*5,vy:-Math.sin(a)*r*3.5,l:.2,c:[GOLD[0],GOLD[2],GOLD[3]][i%3]})}
            arc(px,FY-2,30+q*30,10+q*10,GOLD[1],2,0,6.3,.5+q*.5);if(Math.random()<.5)rect(rnd(380),FY-rnd(110),1+rnd(2),50+rnd(60),BC('#fffbe0'),.55,true)}
          hits.forEach((h,k)=>once('h'+k,h.at,()=>{const lv=h.lvl,jy=hy+rnd(-8,8),ix=tx-12+rnd(-3,3),sd=k%2?-1:1;
            if(!h.fin){shk([2.5,4][lv]);hs=Math.max(hs,[.022,.04][lv]);}
            const kd=KIND[h.pose]||'p';
            if(kd==='p'){streak(px+10,hy+(k%2?5:-5),ix,jy,[5,8][lv]);star(ix,jy,[16,26][lv]||16,rnd(1));ringFx(ix,jy,[20,30][lv]||20,k%2?GOLD[1]:BC('#fffbe0'),.2,2,1.1)}
            else if(kd==='k'){streak(px+8,FY-16+(h.oy||0),ix,jy,[7,10][lv]);TR.push({slash:1,x:ix-4,y:jy,R:[28,40][lv],tilt:rnd(-.5,.5)+(k%2?.35:-.35),l:.18,m:.18});TR.push({kimp:1,x:ix,y:FY-30,sc:[.55,.9][lv],l:.36,m:.36});for(let i=0;i<4;i++)pt({x:ix,y:FY-3,vx:rnd(40,160),vy:-rnd(10,60),l:.4,c:'#d8c8a0',s:2,add:false})}
            else{streak(px+6,FY-12+(h.oy||0),ix,jy+4,[6,9][lv]);TR.push({spike:1,x:ix,y:jy,l:.2,m:.2,w:[9,14][lv],h:[56,84][lv]});TR.push({kring:1,x:ix,sc:[.6,.95][lv],l:.4,m:.4});star(ix,jy,[12,20][lv]||12,rnd(1))}
            for(let i=0;i<5;i++){const a=rnd(-1.2,1.2);pt({x:ix,y:jy,vx:Math.cos(a)*rnd(80,220),vy:Math.sin(a)*rnd(80,200)-20,l:.3,c:[GOLD[0],GOLD[1],GOLD[2]][i%3],s:i&1?2:1})}
            if(k%2===0)pt({x:ix+rnd(-8,8),y:FY-3,vx:rnd(-20,40),vy:-rnd(10,40),l:.5,c:'#b8a888',s:3,add:false,d:1});
            if(h.fin){cfg.finisher(h,tx,px,hy)}if(cfg.hitfx)cfg.hitfx(h,k,ix,jy);
            H(0,{part:h.part,pct:h.pct,mul:1,big:!!h.fin,push:h.push||30,up:h.up||0,stun:h.stun||0});
            D.forEach((d,i)=>{if(i){H(i,{part:h.part,pct:Math.round(h.pct*.7),mul:.7,push:(h.push||30)+(d.x0>tx?20:-20),up:h.fin?(h.up||0)*.6:0,stun:h.stun||0});if(h.fin||k%3===0){star(d.x0,FY-28,h.fin?24:12,rnd(1));burst(d.x0,FY-26,h.fin?14:5,90,[GOLD[0],GOLD[2]],.35)}}})}));
          cfg.after&&cfg.after(tx,px,dt);
          for(let i=TR.length-1;i>=0;i--){const g=TR[i];
            if(g.gh){g.l-=dt;if(g.l<=0){TR.splice(i,1);continue}const a=g.l/g.m;glow(g.x,g.y-24,22*a,BC('255,190,60'),.4*a);ghost(g.row,g.f,g.x,g.y,.5*a);continue}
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
            if(g.rock){g.l-=dt;if(g.l<=0){TR.splice(i,1);continue}const r=1-g.l/g.m,y=-30+(g.y1+30)*ei(r),a2=r*2.4;X.globalCompositeOperation='lighter';const tg=X.createLinearGradient(0,y-60,0,y);tg.addColorStop(0,'rgba(255,200,80,0)');tg.addColorStop(1,'rgba(255,190,70,.55)');X.fillStyle=tg;X.fillRect(Math.round(g.x-g.sz*.5),Math.round(y-60),Math.round(g.sz),60);X.globalCompositeOperation='source-over';X.save();X.translate(Math.round(g.x),Math.round(y));X.rotate(a2);X.fillStyle='#7a6a58';X.strokeStyle='#2e211a';X.lineWidth=2;X.beginPath();[[-1,-.2],[-.5,-.95],[.45,-.85],[1,-.1],[.7,.85],[-.6,.9]].forEach(([px2,py2],u)=>u?X.lineTo(px2*g.sz*.5,py2*g.sz*.5):X.moveTo(px2*g.sz*.5,py2*g.sz*.5));X.closePath();X.fill();X.stroke();X.fillStyle='#a8967c';X.fillRect(Math.round(-g.sz*.3),Math.round(-g.sz*.3),Math.round(g.sz*.35),Math.round(g.sz*.12));X.strokeStyle=GOLD[2];X.lineWidth=1;X.beginPath();X.moveTo(-g.sz*.1,-g.sz*.1);X.lineTo(g.sz*.15,g.sz*.2);X.stroke();X.restore();continue}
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
      // ===== คชสารรัวหมัด (a1) =====
      const rushHits=[];for(let i=0;i<8;i++)rushHits.push({at:.13+i*.065,pct:150,part:'jab'+(i+1),lvl:0,pose:CYC[i%CYC.length],push:25});
      rushHits.push({at:.76,pct:1800,part:'finisher',lvl:1,fin:1,pose:'lunge',push:260,up:90});
      S.rush=combo({dash:.1,hits:rushHits,dim:.35,finisher:(h,tx,px,hy)=>{flash=1;flashC=BC('255,240,190');shk(16);hs=.12;slowT=.3;
        TR.push({beam:1,x0:px+14,y:hy,l:.5,m:.5});TR.push({gele:1,from:px-50,to:tx+40,l:.45,m:.45,sc:.7});
        star(tx-8,hy,70,.2);ringFx(tx,FY-2,100,GOLD[0],.6,6);ringFx(tx,hy,50,GOLD[2],.45,4,1.3);crack(tx,1.2,11);debris(tx,16);burst(tx,hy,50,220,[GOLD[0],GOLD[1],GOLD[2],GOLD[3]],.8,160,40)}});
      // ===== เตะงาคู่ผ่าฟ้า (a2) · เตะล้วน =====
      S.tusk=combo({dash:.08,dim:.3,hits:[{at:.14,pct:500,part:'sidekick',lvl:1,pose:'side',push:70},{at:.3,pct:600,part:'roundhouse',lvl:1,pose:'round',push:90},{at:.52,pct:2000,part:'finisher',lvl:1,fin:1,pose:'flyk',oy:-12,push:90,up:460,stun:.5}],
        finisher:(h,tx,px,hy)=>{flash=1;flashC=BC('255,240,190');shk(15);hs=.12;slowT=.28;TR.push({tusk:1,x:tx,y:hy,l:.5,m:.5});TR.push({pil:1,x:tx,w:34,h:118,l:.9,m:.9});TR.push({slash:1,x:tx-6,y:hy,R:58,tilt:-.3,l:.3,m:.3});TR.push({slash:1,x:tx-6,y:hy,R:58,tilt:.3,l:.3,m:.3});star(tx,hy,64,.4);ringFx(tx,FY-2,92,GOLD[0],.55,6);ringFx(tx,FY-2,60,GOLD[3],.5,4);crack(tx,1.1,9);debris(tx,14);burst(tx,hy,46,200,[GOLD[0],GOLD[1],GOLD[2],GOLD[3]],.8,160,70);TR.push({gele:1,from:px-30,to:tx+10,l:.4,m:.4,sc:.62})}});
      // ===== เหวี่ยงงวงกวาด (v3a3) · เตะกวาดกว้าง ผลักทั้งแผ่น =====
      S.sweep=combo({dash:.08,dim:.3,hits:[{at:.14,pct:400,part:'sweep1',lvl:0,pose:'round',push:70},{at:.3,pct:500,part:'sweep2',lvl:1,pose:'round',push:110},{at:.5,pct:1600,part:'finisher',lvl:1,fin:1,pose:'round',push:420,stun:.4}],
        finisher:(h,tx,px,hy)=>{flash=.9;flashC=BC('255,240,190');shk(14);hs=.1;slowT=.22;TR.push({gele:1,from:px-60,to:tx+110,l:.5,m:.5,sc:.9});for(const tl of[-.45,0,.45])TR.push({slash:1,x:tx+10,y:hy+tl*30,R:86,tilt:tl,l:.34,m:.34});star(tx,hy,56,.3);ringFx(tx,FY-2,150,GOLD[0],.6,6);ringFx(tx,FY-2,100,GOLD[3],.5,4);debris(tx,16);for(let i=0;i<30;i++)pt({x:tx-30+i*7,y:FY-rnd(2,10),vx:rnd(120,360),vy:-rnd(0,30),l:.45,c:'#d8c8a0',s:2+(i&1),add:false});burst(tx,hy,40,220,[GOLD[0],GOLD[1],GOLD[2],GOLD[3]],.7,140,50)}});
      // ===== ช้างเหยียบพื้นสะเทือน (v3a4) · เข่ากระโดดตามด้วยช้างกระทืบพื้นมึน =====
      S.stomp=combo({dash:.1,dim:.4,hits:[{at:.2,pct:500,part:'knee',lvl:1,pose:'knee',push:20},{at:.5,pct:2100,part:'finisher',lvl:1,fin:1,pose:'flyknee',oy:-14,push:60,up:120,stun:1}],
        finisher:(h,tx,px,hy)=>{flash=1;flashC=BC('255,240,190');shk(22);hs=.14;slowT=.3;TR.push({ea:1,idx:5,x:tx-6,sc:.6,l:.55,m:.55});TR.push({kring:1,x:tx,sc:1.5,l:.5,m:.5});TR.push({pil:1,x:tx,w:44,h:110,l:.9,m:.9});ringFx(tx,FY-2,170,GOLD[0],.8,7);ringFx(tx,FY-2,120,GOLD[2],.7,6);ringFx(tx,FY-2,70,GOLD[3],.6,4);crack(tx,1.9,14);debris(tx,28);star(tx,hy,70,.2);burst(tx,hy,50,230,[GOLD[0],GOLD[1],GOLD[2],GOLD[3]],.8,150,60)}});
      // ===== ศิลาถล่มคชสาร (v3a5) · เข่ายกลอย ศิลาถล่มทับทุกตัว ช้างทุบปิดท้าย =====
      const rockAt=(x,sz,l)=>TR.push({rock:1,x,sz,y1:FY-6,l,m:l});
      const rockLand=(x,big)=>{TR.push({kring:1,x,sc:big?1.2:.7,l:.4,m:.4});ringFx(x,FY-2,big?110:56,GOLD[2],.35,big?5:3);debris(x,big?20:9);pt({x,y:FY-8,vx:rnd(-30,30),vy:-rnd(60,140),g:300,l:.5,c:'#d8c8a0',s:3,add:false});shk(big?20:8)};
      S.quake=combo({dash:.1,dim:.4,hits:[{at:.2,pct:400,part:'knee',lvl:1,pose:'knee',push:10,up:150},{at:.62,pct:500,part:'rock1',lvl:1,pose:'huge',push:30,up:60},{at:.8,pct:500,part:'rock2',lvl:1,pose:'huge',push:30,up:60},{at:1.08,pct:1600,part:'finisher',lvl:1,fin:1,pose:'huge',push:140,up:40,stun:.8}],
        hitfx:(h,k,ix,jy)=>{if(k===1||k===2){D.forEach(d=>rockLand(d.x0-12,0))}},
        after:(tx,px,dt)=>{[[.34,0],[.52,1]].forEach(([at,n])=>once('rk'+n,at,()=>D.forEach((d,i)=>rockAt(d.x0-12+rnd(-6,6),26+rnd(0,8),.28+i*.02))));once('rkf',.8,()=>{rockAt(tx-12,54,.3);TR.push({gele:1,from:tx-150,to:tx-40,l:.5,m:.5,sc:.8})})},
        finisher:(h,tx,px,hy)=>{flash=1;flashC=BC('255,240,190');shk(24);hs=.14;slowT=.3;rockLand(tx-12,1);TR.push({ea:1,idx:5,x:tx-30,sc:.6,l:.5,m:.5});TR.push({pil:1,x:tx,w:40,h:110,l:.9,m:.9});ringFx(tx,FY-2,160,GOLD[0],.8,7);ringFx(tx,FY-2,110,GOLD[2],.7,5);ringFx(tx,FY-2,66,GOLD[3],.6,4);crack(tx,1.7,13);star(tx,hy,70,.2);burst(tx,hy,50,230,[GOLD[0],GOLD[1],GOLD[2],GOLD[3]],.8,150,60)}});
      // ===== พญาคชสารบดขยี้ (ไม้ตาย) =====
      const CRM=['jab','side','twin','knee','round','straight','knee','side','jab','round','twin','knee','straight','round','knee','side'];
      const crHits=[];for(let i=0;i<12;i++)crHits.push({at:.14+i*.05,pct:120,part:'barrage'+(i+1),lvl:0,pose:CRM[i],push:15});
      for(let i=0;i<4;i++)crHits.push({at:.74+i*.035,pct:120,part:'barrage'+(13+i),lvl:0,pose:CRM[12+i],push:15});
      crHits.push({at:1.1,pct:4000,part:'finisher',lvl:1,fin:1,pose:'flyknee',oy:-10,push:300,up:200,stun:1});
      S.crush=combo({dash:.1,dim:.55,wind:[.84],hits:crHits,
        after:(tx,px,dt)=>{ // ยิงรัว: หมัดเงาเรืองทองรอบเป้า
          once('rear',.84,()=>TR.push({ea:1,idx:4,x:px-62,sc:.5,l:.3,m:.3}));
          if(t>.14&&t<.84&&Math.random()<.9){const a=rnd(6.283),r=rnd(34,58);const x1=tx-12+Math.cos(a)*r,y1=FY-30+Math.sin(a)*r*.6;streak(x1,y1,tx-12,FY-30+rnd(-6,6),6)}
          },
        finisher:(h,tx,px,hy)=>{flash=1;flashC=BC('255,245,200');shk(24);hs=.16;slowT=.45;
          TR.push({beam:1,x0:px+14,y:hy,l:.6,m:.6});TR.push({gele:1,from:px-70,to:tx+50,l:.55,m:.55,sc:1.0});TR.push({ea:1,idx:5,x:tx-6,sc:.58,l:.5,m:.5});TR.push({pil:1,x:tx,w:50,h:120,l:1.1,m:1.1});
          star(tx,hy,90,.1);ringFx(tx,FY-2,192,GOLD[0],.85,7);ringFx(tx,FY-2,140,GOLD[2],.75,6);ringFx(tx,FY-2,90,GOLD[3],.65,5);ringFx(tx,hy,70,BC('#fffbe0'),.5,4,1.4);crack(tx,1.8,13);debris(tx,26);burst(tx,hy,70,250,[GOLD[0],GOLD[1],GOLD[2],GOLD[3]],1,170,60)}});
      // ===== เกราะคชาธาร (บัฟ) =====
      S.armor={pose(){return{row:'buff',f:Math.min(8,Math.floor(Math.min(1,t/1.0)*9)),ox:0,oy:0}},
       back(dt){const TT=SK.armor.T,on=cl(t/.5)*(1-cl((t-TT+.7)/.7));
        once('go',0,()=>{flash=.6;flashC=BC('255,215,120');shk(5);hs=.04;ringFx(CX,FY-2,100,GOLD[1],.7,4);ringFx(CX,FY-2,64,GOLD[3],.6,3);for(let k=0;k<3;k++)ringFx(CX-26,FY-34,30+k*14,GOLD[2],.4+k*.1,2,2.2);burst(CX,FY-14,36,130,[GOLD[0],GOLD[1],GOLD[2],GOLD[3]],.8)});
        dim=.2*on;
        if(on>0){
          // ช้างวิญญาณซ้อนหลังตัวละคร หายใจ
          const br=1+.025*Math.sin(t*3);glow(CX-8,FY-36,50,BC('255,200,80'),(.28+.06*Math.sin(t*4))*on);ele(1,CX-14,FY+2,.55*br,.34*on,0,.25);
          // พื้นวงทอง + รอยเท้าช้าง
          for(let k=0;k<3;k++){const rx=38-k*9;X.save();X.setLineDash(k==1?[3,3]:[8,4]);X.lineDashOffset=-t*(k%2?-30:30);arc(CX,FY-2,rx*on,rx*.3*on,[GOLD[2],GOLD[0],GOLD[3]][k],2,0,6.3,on);X.restore()}
          for(let k=0;k<4;k++){const a=k*1.57+t*.4,fx=CX+Math.cos(a)*30*on,fy=FY-2+Math.sin(a)*9*on;rect(fx-2,fy-2,5,4,GOLD[3],.8*on,true);rect(fx-3,fy-4,1,1,GOLD[1],on,true);rect(fx,fy-5,1,1,GOLD[1],on,true);rect(fx+3,fy-4,1,1,GOLD[1],on,true)}
          // แผ่นเกราะทองโคจร 6 แผ่น
          for(let k=0;k<6;k++){const a=t*1.8+k*1.047,x=CX+Math.cos(a)*27,y=FY-34+Math.sin(a)*9+Math.sin(t*3+k)*2,z=Math.sin(a)>0?1:.6;X.save();X.translate(Math.round(x),Math.round(y));X.rotate(a*.5);X.globalAlpha=on*(Math.sin(a)>0?1:.55);X.fillStyle='#8a4a10';X.fillRect(-4,-5,8,10);X.fillStyle=GOLD[2];X.fillRect(-3,-4,6,8);X.fillStyle=GOLD[0];X.fillRect(-3,-4,6,2);X.fillStyle=GOLD[4];X.fillRect(-1,-1,2,4);X.restore();X.globalAlpha=1;glow(x,y,8,BC('255,200,70'),.35*on)}
          // ชีพจรทองทุก 1 วิ
          const ph=(t%1);if(ph<.45){const q=ph/.45;arc(CX,FY-30,10+q*34,(10+q*34)*.9,GOLD[1],2,0,6.3,(1-q)*on*.8)}
          for(let i=0;i<2;i++)pt({x:CX+rnd(-24,24),y:FY-rnd(0,8),vx:rnd(-8,8),vy:-rnd(30,80),l:.9,c:[GOLD[1],GOLD[2],GOLD[0]][i],s:i?1:2});
        }},front(){}};

      function reset(){seedv=seed>>>0||1;t=T0[cur]||0;drawn=true;frames_=0;fired={};P=[];R=[];DN=[];TR=[];shake=0;flash=0;dim=0;slow=1;slowT=0;hs=0;stopping=false;mkD()}
      reset();
      this.shake={x:0,y:0}; this.offset={x:0,y:0}; this.pose={row:'idle',sheetRow:22,frame:0}; this.skill=skill; this.tile=T; this.running=false;
      this.start=()=>{reset();running=true;this.running=true;sync()};
      this.stop=()=>{if(cur==='armor'&&running&&!stopping){stopping=true;SK.armor.T=Math.min(SK.armor.T,t+.7)}};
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
      Object.defineProperty(this,'duration',{get:()=>(cur==='armor'&&o.loop&&!stopping)?1e9:SK[cur].T-(T0[cur]||0)});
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
  root.MuayV3KachaVfx=MuayV3KachaVfx; if(typeof module!=="undefined") module.exports={MuayV3KachaVfx,SHEET_ROW};
})(typeof window!=='undefined'?window:globalThis);
