// มวย V2 ชุด C (ผู้ใช้ส่ง 2026-10-20 · Downloads/muayV2CSkillVfx.js) — แก้ 3 จุดสำหรับเกม: opts.dashTo / opts.noTimeWarp / opts.firstTick · ห่อที่ client/src/classSprites/vfx/muayV2C.ts
// MuayV2CSkillVfx — มวยเอก (นักมวย คลาส 2, Lv.60) ชุด C · เอฟเฟ็กต์ Canvas 2D พิกเซลอาร์ต ธีมไฟ วาดด้วยโค้ดทั้งหมด (ไม่ฝังลงสไปรต์) · กดแล้วออกสกิลทันที ไม่มีชาร์จ
//   'knee'  เข่าเหินทะลุฟ้า (a4)     : ย่อตัว กระโดดพุ่งเข่าใส่เป้า (ระยะ 5 ช่อง ไปยืนข้างเป้า) เสาไฟวงแหวนทะลุฟ้า สายฟ้าผ่าขึ้น คลื่นกระแทกรัศมี 3 ช่อง · ตีที่ 0.34 วิ (900%) · รอบข้าง 70% ห่างกัน 0.05 วิ
//   'elbow' ศอกคู่ผ่าภูผา (a5)       : ยกศอกคู่ฟาดพื้น รอยแยกวิ่งไปข้างหน้า เสาหินพุ่งไล่ใต้ศัตรูทุกตัว (ระยะ 7 ช่อง ยืนตีที่เดิม) · ตีที่ 0.38 วิ (1,380%) · รอบข้างรัศมี 5 ช่อง ตามความเร็วรอยแยก 420px/วิ
//   'sun'   หมัดสุริยันทลายโลก (a6)  : รวมแสงที่กำปั้น ดวงอาทิตย์ทองขึ้นกลางฟ้า หมัดทองยักษ์ทุบลงเป้า ระเบิด คลื่น 3 ชั้น (ระยะ 7 ช่อง) · หมัด 0.50 วิ (70%=2,268%) → คลื่น 0.58/0.66/0.74 วิ (ชั้นละ 324%)
//   'buff'  ร่างอสุราแดง (b2)        : กำปั้นวิญญาณ 6 ลูกโคจรรอบตัว ทุก 1 วิ พุ่งต่อยเป้าซ้ำ · opts.duration=วินาทีที่บัฟอยู่ (30–50) · opts.fistPct=% ATK ต่อหมัด (80–120) หรือ opts.loop=true ค้างจนสั่ง fx.stop() · ใช้สไปรต์กำปั้นจริงที่ฝังในไฟล์นี้
//   alias: a4/leap=knee · a5/back=elbow · a6/whirl=sun · b2/asura=buff
// ออกแบบหันขวา (E) — ทิศซ้ายให้เกมกลับด้านทั้งฉาก · 1 ช่อง = 32px · เซลล์สไปรต์ 64 · ตัวละครอยู่ที่ (CX-32+offset.x, SY+offset.y) CX=72 SY=35 เท้า y=88
// ใช้งาน (host):
//   const fx=new MuayV2CSkillVfx('knee',5,{targets:[{x:150},{x:180},...], onHit:(i,info)=>{...}, ghost:(ctx,sheetRow,frame,x,y,alpha)=>{...}, atk:150, numbers:false});
//   targets = ศัตรูจริง: ตัวแรก = เป้าที่กด (x = พิกเซลข้างหน้า(+)/หลัง(−)ตัวละคร) ที่เหลือ = ตัวรอบข้างที่โดน · ไม่ส่ง = ตำแหน่งตัวอย่าง
//   fx.start();  ทุกเฟรม: fx.update(dt); ctx.translate(fx.shake.x,fx.shake.y); fx.drawBack(ctx); → วาดตัวละคร: แถวสไปรต์ fx.pose.sheetRow เฟรม fx.pose.frame ที่ (72-32+fx.offset.x, 35+fx.offset.y) → fx.draw(ctx);
//   onHit(i,{part,pct,mul,dmg,push,up,stun,fist,x,y}) เรียกตอนศัตรูลำดับที่ i โดนจริง · pct=% ของ ATK ที่ควรคิด (รวม 70% ของตัวรอบข้างแล้ว) · part='main'|'splash'|'fist'|'wave1..3'|'tick' · push=ความเร็วผลัก px/s · up=ความเร็วลอย
//   fx.dashDistance = ระยะพุ่ง (px) ของ 'knee' ให้ host เลื่อนตัวละครจริงไปยืนข้างเป้า (ไม่กลับที่เดิม) · fx.screenFx={flash,flashRGB,dim,dimRGB} ให้ host วาดแฟลช/หน้าจอมืด · fx.timeScale/fx.hitStop หน่วงโลกเกม (ถ้าต้องการ)
// หมายเหตุ: ตรรกะเอฟเฟ็กต์/อีเวนต์อยู่ใน drawBack() แต่ถ้า host ข้ามการวาดเฟรมไหน update() จะรันอีเวนต์ให้เอง (onHit ไม่หาย) · เรียก update→drawBack→draw อย่างละครั้งต่อเฟรม
(function (root) {
  const SHEET_ROW={idle:22,crouch:14,leap:16,knee:52,guard:56,punch:42,coil:59,buff:13};
  const DUR={knee:1.5,elbow:1.7,sun:1.9,buff:3.6}, NAME={knee:'เข่าเหินทะลุฟ้า',elbow:'ศอกคู่ผ่าภูผา',sun:'หมัดสุริยันทลายโลก',buff:'ร่างอสุราแดง'}, RANGE={knee:5,elbow:7,sun:7,buff:0};
  const ALIAS={a4:'knee',leap:'knee',a5:'elbow',back:'elbow',a6:'sun',whirl:'sun',b2:'buff',asura:'buff'};
  const FR={buff:9};
  const FM=[[0, 0, 28, 21, 17, 10.5], [29, 0, 28, 18, 17, 9.0], [58, 0, 29, 17, 18, 8.5], [88, 0, 25, 20, 14, 10.0], [114, 0, 31, 17, 20, 8.5], [146, 0, 33, 31, 22, 15.5], [180, 0, 31, 31, 15.5, 15.5], [212, 0, 27, 15, 16, 7.5]]; // [x,y,w,h,anchorX,anchorY] ช่อง 0-2 ลอย · 3 เตรียมต่อย · 4 พุ่ง · 5 กระแทก · 6 ประกายโดน · 7 ถอยกลับ
  const FIST={img:null,ok:false}; if(typeof Image!=='undefined'){FIST.img=new Image();FIST.img.onload=()=>{FIST.ok=true};(globalThis.__lazyVfxImg??={q:[],go:false}).go?(FIST.img.src='/vfx/muayV2CVfx/0-c4d3ccd0.png'):globalThis.__lazyVfxImg.q.push([FIST.img,'/vfx/muayV2CVfx/0-c4d3ccd0.png'])}
  const SM=[[0, 0, 34, 34, 17.0, 17.0], [35, 0, 58, 58, 29.0, 29.0], [94, 0, 64, 72, 32.0, 36.0], [159, 0, 44, 54, 22.0, 53], [204, 0, 44, 66, 22.0, 65], [249, 0, 54, 63, 27.0, 62], [304, 0, 65, 81, 32.5, 80], [370, 0, 115, 73, 57.5, 36.5]]; // ชุดหมัดสุริยัน [x,y,w,h,ax,ay] 0 อาทิตย์ขึ้น · 1 อาทิตย์เต็ม · 2 อาทิตย์เจิดจ้า · 3 หมัดตก · 4 หมัดตกเร็ว · 5 กระแทก · 6 เสาระเบิด · 7 วงคลื่น
  const SUNI={img:null,ok:false}; if(typeof Image!=='undefined'){SUNI.img=new Image();SUNI.img.onload=()=>{SUNI.ok=true};(globalThis.__lazyVfxImg??={q:[],go:false}).go?(SUNI.img.src='/vfx/muayV2CVfx/1-5beeb109.png'):globalThis.__lazyVfxImg.q.push([SUNI.img,'/vfx/muayV2CVfx/1-5beeb109.png'])}
  const OX=2, OY=-30; // เลื่อนจากพิกัดออกแบบ (CX=70,FY=118) ไปพิกัดเกม (CX=72,FY=88)
  class MuayV2CSkillVfx {
    static get DURATION(){return DUR} static get NAMES(){return NAME} static get RANGE_TILES(){return RANGE} static get SIZE(){return {w:384,h:144,cx:72,sy:35,cell:64}}
    constructor(skill='knee', seed=5, opts){
      skill=ALIAS[skill]||skill; if(!DUR[skill])skill='knee';
      const o=opts||{}, self=this, CX=70, FY=118, T=o.tilePx||32, cur=skill, frames=FR;
      const T0={knee:0,elbow:0,sun:0,buff:0};
      const NF=function(){}, NG={addColorStop(){}}, NULLCTX=new Proxy(NF,{get:(_,k)=>(k==='createRadialGradient'||k==='createLinearGradient')?()=>NG:NF,set:()=>true}); let drawn=true,frames_=0,dashX=0;
      const SK={knee:{T:DUR.knee},elbow:{T:DUR.elbow},sun:{T:DUR.sun},buff:{T:DUR.buff}}; if(cur==='buff')SK.buff.T=o.loop?1e9:Math.max(2,+o.duration||DUR.buff);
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

      function sp2(i,x,y,sc,al,w,h){if(!SUNI.ok)return false;const m=SM[i],W_=(w||m[2]*sc),H_=(h||m[3]*sc);X.globalAlpha=cl(al);X.drawImage(SUNI.img,m[0],m[1],m[2],m[3],Math.round(x-m[4]*W_/m[2]),Math.round(y-m[5]*H_/m[3]),Math.round(W_),Math.round(H_));X.globalAlpha=1;return true}
      const ATK=o.atk||150, val=pct=>Math.round(ATK*pct/100);
      const def={knee:[150,180,205,128,172,215],elbow:[200,150,250,290,170,225],sun:[190,150,230,280,205,170],buff:[64,100,140]}[cur];
      const mkD=()=>{D=(o.targets&&o.targets.length?o.targets.slice(0,8).map(p=>p.x):def).map(x=>({x:CX+x,x0:CX+x}))};
      // เกม: บัฟติดตามมอนจริง (setTargets ทุกเฟรม · x = พิกเซลข้างหน้า, dy = ต่างแนวตั้ง) · o.liveTargets + ไม่มีเป้า = กำปั้นลอยวนไม่ต่อย
      this.setTargets=(list)=>{D=(list||[]).slice(0,8).map(p=>({x:CX+p.x,x0:CX+p.x,dy:p.dy||0}))};
      // H: แจ้ง host ว่าศัตรูลำดับ i โดนจริง
      function H(i,info){const d=D[i];if(!d)return;const pct=info.pct||0;dmg(d.x,FY-40,val(pct),!!info.big);if(o.onHit)o.onHit(i,Object.assign({part:'main',pct,mul:1,dmg:val(pct),push:0,up:0,stun:0,big:false,x:d.x0-OX,y:20},info))}
      const order=()=>D.map((d,i)=>i).sort((a,b)=>Math.abs(D[a].x0-D[0].x0)-Math.abs(D[b].x0-D[0].x0));
      const sky=(x,life,w,h)=>TR.push({sky:1,x,l:life,m:life,w,h});
      
      const S={};
      // ===== เข่าเหินทะลุฟ้า =====
      S.knee={pose(){const px=D[0]?D[0].x0:CX+150;const dx=o.dashTo!=null?cl(+o.dashTo,0,8*T):cl(px-26-CX,0,8*T);dashX=dx;
        if(t<.08)return{row:'crouch',f:3,ox:0,oy:0};
        if(t<.30){const q=(t-.08)/.22;return{row:'leap',f:q<.45?4:5,ox:dx*eo(q),oy:-Math.sin(q*Math.PI)*16}}
        const f=t<.34?6:t<.62?7:t<.75?8:t<.88?9:10;return{row:'knee',f,ox:dx,oy:0}},
       back(dt){const tg=D[0],tx=tg.x0,dx=dashX,p=this.pose();
        once('go',0,()=>{flash=.35;flashC='255,170,80';ringFx(CX,FY-2,40,'#ff8a22',.3,3);burst(CX,FY-3,14,90,['#d8c8a0','#ff8a22','#ffd24a'],.5,150);});
        if(t<.34)dim=Math.max(dim,.25*cl(t/.2));
        // ภาพตามหลัง + ทางไฟขณะพุ่ง
        if(t>=.08&&t<.34){const x=CX+p.ox,y=FY+p.oy-22;TR.push({gh:1,x,y:y+22,f:p.f,row:p.row,l:.28,m:.28});glow(x,y,30,'255,110,30',.55);
         for(let i=0;i<4;i++)pt({x:x-rnd(0,16),y:y+rnd(-10,10),vx:-rnd(40,140),vy:rnd(-30,10),l:.4,c:['#ff4a14','#ff8a22','#ffd24a','#fffbe0'][i],s:2});}
        for(let i=TR.length-1;i>=0;i--){const g=TR[i];if(!g.gh)continue;g.l-=dt;if(g.l<=0){TR.splice(i,1);continue}const a=g.l/g.m;glow(g.x,g.y-22,26*a,'255,100,30',.4*a);ghost(g.row,g.f,g.x,g.y,.5*a)}
        if(t>=.26&&t<.4){const kx=CX+dx+18,ky=FY-24;glow(kx,ky,18+Math.sin(t*90)*3,'255,150,50',.9);glow(kx,ky,8,'255,250,200',.9)}
        once('imp',.34,()=>{flash=.85;flashC='255,210,120';shk(12);hs=.07;
          ringFx(tx,FY-2,96,'#ffe27a',.6,5);ringFx(tx,FY-2,70,'#ff8a22',.5,4);ringFx(tx,FY-2,44,'#e0360f',.45,3);
          burst(tx,FY-20,46,170,['#fffbe0','#ffd24a','#ff8a22','#e0360f'],.8,140,40);
          for(let i=0;i<14;i++){const a=rnd(-2.9,-.25),sp=rnd(80,170);pt({x:tx+rnd(-12,12),y:FY-3,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,g:380,l:1,c:['#6a5a4a','#8a7a68','#4a3a30'][i%3],s:2+(i%2),add:false})}
          sky(tx,1.1,26,FY+10);
          TR.push({crack:1,x:tx,l:1.2,m:1.2,ang:Array.from({length:9},(_,i)=>i/9*6.283+rnd(-.2,.2)),len:Array.from({length:9},()=>rnd(30,80))});
          H(0,{part:'main',pct:900,mul:1,big:true,push:0,up:0});
          order().slice(1).forEach((i,rk)=>{const h=.34+.05*(rk+1);TR.push({ev:1,at:h,i,l:9,m:9})});
        });
        // ตัวรอบข้าง ห่างกันตัวละ 0.05 วิ
        TR.forEach(e=>{if(e.ev&&!e.done&&t>=e.at){e.done=1;const d=D[e.i];shk(4);ringFx(d.x0,FY-2,32,'#ff8a22',.35,3);burst(d.x0,FY-18,14,100,['#fffbe0','#ffb02a','#ff4a14'],.45,0,30);glow(d.x0,FY-18,26,'255,160,60',.8);H(e.i,{part:'splash',pct:630,mul:.7,push:(d.x0>tx?1:-1)*110,up:90})}});
        for(let i=TR.length-1;i>=0;i--){const g=TR[i];
         if(g.sky){g.l-=dt;if(g.l<=0){TR.splice(i,1);continue}const q=g.l/g.m,r=1-q,w=(g.w*(q<.8?q/.8:1)+4)*cl(r*8),h=g.h*cl(r*7);const gy=X.createLinearGradient(0,FY-h,0,FY);gy.addColorStop(0,'rgba(255,230,150,0)');gy.addColorStop(.35,`rgba(255,200,90,${.8*q})`);gy.addColorStop(1,`rgba(255,80,20,${q})`);
          X.globalCompositeOperation='lighter';X.fillStyle=gy;X.fillRect(g.x-w/2,FY-h,w,h);X.fillStyle=`rgba(255,255,230,${.85*q})`;X.fillRect(g.x-w/5,FY-h,w*.4,h);X.globalCompositeOperation='source-over';
          // วงแหวนหมุนไต่ขึ้นเสา
          for(let k=0;k<11;k++){const yy=FY-((k*11+r*120)%(h||1))-4;if(yy<FY-h)continue;const rr=(8+w*.45)*(1+.25*Math.sin(r*14+k));const a0=r*18+k*.9;arc(g.x,yy,rr,rr*.28,k%2?'#ffe27a':'#ff8a22',2,a0,a0+3.4,q)}
          glow(g.x,FY-4,40*q+10,'255,120,30',.55*q);glow(g.x,FY-h*.5,34,'255,180,70',.25*q);
          // สายฟ้าผ่าขึ้นฟ้า
          if(r<.6){for(let b=0;b<3;b++){X.globalCompositeOperation='lighter';X.strokeStyle=b?'#fffbe0':'#ffb02a';X.lineWidth=b?1:2;X.globalAlpha=q;X.beginPath();let x=g.x+(b-1)*3,y=FY-6;X.moveTo(x,y);while(y>FY-h){y-=rnd(8,16);x=g.x+rnd(-12,12)*(b?.6:1);X.lineTo(x,y)}X.stroke();X.globalAlpha=1;X.globalCompositeOperation='source-over'}}}
         if(g.crack){g.l-=dt;if(g.l<=0){TR.splice(i,1);continue}const q=g.l/g.m,gr=cl((1-q)*5);X.globalCompositeOperation='lighter';g.ang.forEach((a,j)=>{const L=g.len[j]*gr;X.strokeStyle=`rgba(255,${130+j*10},30,${q})`;X.lineWidth=2;X.beginPath();let x=g.x,y=FY+4;X.moveTo(x,y);for(let s2=1;s2<=5;s2++){x=g.x+Math.cos(a)*L*s2/5+rnd(-3,3);y=FY+4+Math.sin(a)*L*s2/5*.3;X.lineTo(x,y)}X.stroke()});X.globalCompositeOperation='source-over'}}
        if(t>.34&&t<1.1)glow(tx,FY-10,100*(1-cl((t-.34)/.76)*.5),'255,140,40',.22*(1-cl((t-.34)/.76)));
        dim=Math.max(dim,t>.34?Math.max(0,.4-(t-.34)*.5):0);
       },front(){}};
      // ===== ศอกคู่ผ่าภูผา =====
      S.elbow={pose(){if(t<.12)return{row:'guard',f:5,ox:0,oy:0};if(t<.2)return{row:'crouch',f:4,ox:0,oy:0};if(t<.7)return{row:'crouch',f:t<.3?5:6,ox:0,oy:0};if(t<.9)return{row:'guard',f:5,ox:0,oy:0};return{row:'idle',f:0,ox:0,oy:0}},
       back(dt){const tx=D[0].x0,sx=CX+20,V=420,SLAM=.12,HT=.38;
        const head=(tt)=>{if(tt<SLAM)return sx;if(tt<HT)return sx+(tx-sx)*eo((tt-SLAM)/(HT-SLAM)*.999+.0);return tx+V*(tt-HT)};
        const maxX=Math.max(...D.map(d=>d.x0))+30;
        if(t<SLAM){glow(CX+20,FY-30,12+t*80,'255,120,40',.5);dim=Math.max(dim,.2)}
        once('slam',SLAM,()=>{flash=.55;flashC='255,160,70';shk(10);hs=.05;ringFx(sx,FY-2,60,'#ffe27a',.4,4);ringFx(sx,FY-2,36,'#ff6a1a',.35,3);burst(sx,FY-4,30,130,['#fffbe0','#ffb02a','#ff4a14','#8a7a60'],.6,200,30);
          TR.push({fis:1,l:1.2,m:1.2,jag:Array.from({length:80},()=>rnd(-3,3))})});
        D.forEach((d,i)=>{const h=i===0?HT:HT+Math.abs(d.x0-tx)/V;once('sp'+i,h,()=>{TR.push({spike:1,x:d.x0,l:1.0,m:1.0,s:[[0,46,13],[-9,28,8],[9,32,9],[-17,16,6],[17,18,6]]});shk(i===0?8:3);burst(d.x0,FY-3,i===0?30:16,110,['#fffbe0','#ffb02a','#ff4a14','#6a5a4a'],.6,220,40);ringFx(d.x0,FY-2,i===0?44:30,'#ff8a22',.35,3);flash=Math.max(flash,i===0?.35:.12);
           H(i,i===0?{part:'main',pct:1380,mul:1,big:true,up:60}:{part:'splash',pct:966,mul:.7,push:(d.x0>tx?1:-1)*60,up:80})})});
        for(let i=TR.length-1;i>=0;i--){const g=TR[i];
         if(g.fis){g.l-=dt;if(g.l<=0){TR.splice(i,1);continue}const q=g.l/g.m,hx=Math.min(head(t),maxX),fade=cl(q*2.2);
          if(hx>sx){const n=Math.floor((hx-sx)/8);
           for(let L=0;L<4;L++){const col=['#e0360f','#ff6a1a','#ffd24a','#fffbe0'][L],w=[7,5,3,1][L];X.globalCompositeOperation='lighter';X.globalAlpha=(L<2?.5:.95)*fade;X.strokeStyle=col;X.lineWidth=w;X.beginPath();X.moveTo(sx,FY+3);for(let k=1;k<=n;k++){X.lineTo(sx+k*8,FY+3+g.jag[k%80]*(L<2?1.4:1)-(L==2?0:0))}X.lineTo(hx,FY+3);X.stroke();X.globalAlpha=1;X.globalCompositeOperation='source-over'}
           for(let k=0;k<3;k++)pt({x:sx+rnd(0,hx-sx),y:FY+2,vx:rnd(-15,15),vy:-rnd(30,90),l:.5,c:['#ff4a14','#ff8a22','#ffd24a'][k],s:2});
           glow(hx,FY+3,22,'255,140,40',.8*fade);glow(hx,FY+3,9,'255,250,210',.9*fade);
           if(t<.8){for(let k=0;k<2;k++)pt({x:hx+rnd(-4,4),y:FY+rnd(-2,2),vx:rnd(20,100),vy:-rnd(20,80),l:.35,c:'#fffbe0',s:1})}}}
         if(g.spike){g.l-=dt;if(g.l<=0){TR.splice(i,1);continue}const q=g.l/g.m,r=1-q,gr=cl(r*9)*(q<.3?q/.3:1);
          g.s.forEach(([dx,h,w])=>{const hh=h*gr,x=g.x+dx;X.fillStyle='#3a2a20';X.beginPath();X.moveTo(x-w/2-1,FY+2);X.lineTo(x,FY+2-hh);X.lineTo(x+w/2+1,FY+2);X.fill();X.fillStyle='#6a5444';X.beginPath();X.moveTo(x-w/2+1,FY+2);X.lineTo(x,FY+2-hh+2);X.lineTo(x+w/2-2,FY+2);X.fill();X.fillStyle='#8a7058';X.beginPath();X.moveTo(x-w/2+1,FY+2);X.lineTo(x,FY+2-hh+2);X.lineTo(x-1,FY+2);X.fill();X.globalCompositeOperation='lighter';X.strokeStyle=`rgba(255,140,40,${q})`;X.lineWidth=1;X.beginPath();X.moveTo(x-w/2,FY+2);X.lineTo(x,FY+2-hh);X.lineTo(x+w/2,FY+2);X.stroke();X.globalCompositeOperation='source-over'});
          glow(g.x,FY,26*q+8,'255,120,30',.6*q)}}
        // ตกแต่ง: หินเล็กโผล่ตามรอยแยกขณะหัววิ่งผ่าน
        const hx=Math.min(head(t),maxX);for(let k=0;k<(hx-sx)/36;k++){const px=sx+36*k+14;if(px>hx||fired['d'+k])continue;fired['d'+k]=1;if(Math.abs(px-tx)>10)TR.push({spike:1,x:px,l:.6,m:.6,s:[[0,16,6],[-5,10,5]]})}
        if(t>HT)dim=Math.max(dim,Math.max(0,.3-(t-HT)*.3));
       },front(){}};
      // ===== หมัดสุริยันทลายโลก =====
      S.sun={pose(){if(t<.4){return{row:'coil',f:3+Math.min(3,Math.floor(t/.4*4)),ox:0,oy:0}}if(t<.46)return{row:'punch',f:7,ox:0,oy:0};if(t<1.0)return{row:'punch',f:8,ox:0,oy:0};return{row:'idle',f:0,ox:0,oy:0}},
       back(dt){const tg=D[0],tx=tg.x0,sxp=tx,syp=FY-78,fx0=CX+24,fy0=FY-28;
        dim=Math.max(dim,.38*cl(t/.2)*(t>.7?cl(1-(t-.7)/.5):1));
        // รวมแสงที่กำปั้น
        if(t<.46){const q=cl(t/.4);glow(fx0,fy0,12+q*18,'255,160,40',.5+.5*q);glow(fx0,fy0,6+q*6,'255,250,210',.8*q);for(let i=0;i<3;i++){const a=rnd(6.283),r=54*(1-q*.3);pt({x:fx0+Math.cos(a)*r,y:fy0+Math.sin(a)*r*.7,vx:-Math.cos(a)*r*4.5,vy:-Math.sin(a)*r*3.2,l:.22,c:['#ffd24a','#fffbe0','#ff8a22'][i]})}
         arc(CX,FY-2,34*(1-q*.4),10*(1-q*.4),'#ffd24a',2,0,6.3,.6+.4*q)}
        once('go',0,()=>{flash=.35;flashC='255,200,90'});
        // ดวงอาทิตย์ทอง (สไปรต์จริง · ไม่มีรูปสำรอง → ใช้วงกลมพิกเซล)
        const sa=cl((t-.04)/.3),sf=t<.6?1:cl(1-(t-.6)/.25);
        if(sa>0&&sf>0){const rr=26*eo(sa),a=sf;glow(sxp,syp,rr*3.4,'255,150,30',.5*a);glow(sxp,syp,rr*2,'255,210,90',.6*a);
          if(SUNI.ok){const fi=sa<.35?0:sa<.75?1:(Math.floor(t*14)%2?1:2),sc=.55+.5*eo(sa);sp2(fi,sxp,syp,sc*(fi==2?.95:1),a)}
          else{X.fillStyle=`rgba(255,200,40,${a})`;X.beginPath();X.arc(sxp,syp,rr,0,7);X.fill();X.fillStyle=`rgba(255,250,200,${a})`;X.beginPath();X.arc(sxp,syp,rr*.5,0,7);X.fill()}}
        // หมัดทองยักษ์ทุบลง
        if(t>=.3&&t<.52){const q=t<.5?ei((t-.3)/.2):1,fx=sxp,fy=(syp+16)+(FY-3-(syp+16))*q;
          for(let k=1;k<7;k++){const qq=Math.max(0,q-k*.08),yy=(syp+16)+(FY-3-(syp+16))*qq;glow(fx,yy-24,22,'255,120,30',.35*(1-k/7))}
          if(!sp2(q<.55?3:4,fx,fy,1.0,1)){X.fillStyle='#e0360f';X.fillRect(fx-10,fy-30,20,30);X.fillStyle='#ffd24a';X.fillRect(fx-10,fy-6,20,3)}
          glow(fx,fy-26,36,'255,150,40',.7);
          if(t<.5)for(let k=0;k<4;k++)pt({x:fx+rnd(-10,10),y:fy-rnd(10,50),vx:rnd(-20,20),vy:-rnd(10,40),l:.3,c:['#ff4a14','#ffd24a','#fffbe0','#ff8a22'][k],s:2})}
        once('slam',.5,()=>{flash=1;flashC='255,230,150';shk(15);hs=.1;slowT=.3;
          ringFx(tx,FY-2,70,'#fffbe0',.5,6);burst(tx,FY-16,60,200,['#fffbe0','#ffd24a','#ff8a22','#e0360f'],.9,160,50);
          for(let i=0;i<16;i++){const a=rnd(-2.9,-.25),sp=rnd(90,190);pt({x:tx+rnd(-14,14),y:FY-3,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp,g:380,l:1.1,c:['#6a5a4a','#8a7a68','#4a3a30'][i%3],s:2+(i%2),add:false})}
          TR.push({boom:1,x:tx,l:.9,m:.9});TR.push({imp:1,x:tx,l:.5,m:.5});TR.push({crack:1,x:tx,l:1.6,m:1.6,ang:Array.from({length:11},(_,i)=>i/11*6.283+rnd(-.2,.2)),len:Array.from({length:11},()=>rnd(40,100))});
          H(0,{part:'fist',pct:2268,mul:1,big:true,up:70})});
        // คลื่น 3 ชั้น (ฮิตทุกตัว)
        [[.58,1,70,'#ffe27a',6],[.66,2,115,'#ff9a30',5],[.74,3,160,'#ff4a14',4]].forEach(([at,n,rm,col,th])=>once('w'+n,at,()=>{shk(6);hs=Math.max(hs,.03);flash=Math.max(flash,.3);flashC='255,190,90';if(SUNI.ok)TR.push({ring2:1,x:tx,rm,l:.55,m:.55});else{ringFx(tx,FY-2,rm,col,.5,th,.34);ringFx(tx,FY-2,rm*.82,'#fffbe0',.4,2,.34)}
          for(let k=0;k<18;k++){const a=k/18*6.283;pt({x:tx+Math.cos(a)*rm*.3,y:FY-2+Math.sin(a)*rm*.1,vx:Math.cos(a)*rm*1.6,vy:-rnd(10,40)+Math.sin(a)*rm*.4,l:.4,c:[col,'#fffbe0'][k%2],s:2})}
          D.forEach((d,i)=>H(i,{part:'wave'+n,pct:324,mul:i===0?1:.7,up:i?40:0,push:(d.x0>tx?1:-1)*40}))}));
        for(let i=TR.length-1;i>=0;i--){const g=TR[i];
         if(g.imp){g.l-=dt;if(g.l<=0){TR.splice(i,1);continue}if(SUNI.ok){const q=g.l/g.m;sp2(5,g.x,FY+1,1.0+(1-q)*.1,q>.6?1:q/.6);glow(g.x,FY-10,36,'255,200,90',.5*q)}continue}
         if(g.ring2){g.l-=dt;if(g.l<=0){TR.splice(i,1);continue}const q=g.l/g.m,r=1-q,w=2*g.rm*(.3+.7*eo(r*1.4)),h=w*.34;sp2(7,g.x,FY-2,1,(q>.5?1:q*2)*.85,w,h);continue}
         if(g.boom&&SUNI.ok){g.l-=dt;if(g.l<=0){TR.splice(i,1);continue}const q=g.l/g.m,r=1-q;sp2(6,g.x,FY+1,.7+.5*eo(r*3),q>.5?1:q*2);glow(g.x,FY-10,60*q+10,'255,150,40',.5*q);continue}
         if(g.boom){g.l-=dt;if(g.l<=0){TR.splice(i,1);continue}const q=g.l/g.m,r=1-q,w=(30*q+6)*cl(r*10),h=80*cl(r*6)*(.6+.4*q);const gr=X.createLinearGradient(0,FY-h,0,FY);gr.addColorStop(0,'rgba(255,230,140,0)');gr.addColorStop(.4,`rgba(255,200,80,${.9*q})`);gr.addColorStop(1,`rgba(255,80,20,${q})`);X.globalCompositeOperation='lighter';X.fillStyle=gr;X.fillRect(g.x-w/2,FY-h,w,h);X.fillStyle=`rgba(255,255,230,${.8*q})`;X.fillRect(g.x-w/5,FY-h*.8,w*.4,h*.8);X.globalCompositeOperation='source-over';glow(g.x,FY-6,70*q+12,'255,150,40',.6*q)}
         if(g.crack){g.l-=dt;if(g.l<=0){TR.splice(i,1);continue}const q=g.l/g.m,gr2=cl((1-q)*4);X.globalCompositeOperation='lighter';g.ang.forEach((a,j)=>{const L=g.len[j]*gr2;X.strokeStyle=`rgba(255,${130+j*8},40,${q})`;X.lineWidth=2;X.beginPath();let x=g.x,y=FY+4;X.moveTo(x,y);for(let s2=1;s2<=5;s2++){x=g.x+Math.cos(a)*L*s2/5+rnd(-3,3);y=FY+4+Math.sin(a)*L*s2/5*.3+rnd(-1,1);X.lineTo(x,y)}X.stroke()});X.globalCompositeOperation='source-over'}}
        if(t>.5&&t<1.3)glow(tx,FY-10,110*(1-cl((t-.5)/.8)*.4),'255,150,40',.28*(1-cl((t-.5)/.8)));
       },front(){}};
      S.buff={pose(){const n=frames.buff;return{row:'buff',f:Math.min(n-1,Math.floor(Math.min(1,t/1.0)*n)),ox:0,oy:0}},
 // ร่างอสุราแดง: กำปั้นวิญญาณ 6 ลูกโคจรรอบตัว ทุก 1 วิ พุ่งต่อยเป้าซ้ำ (ตามสกิลในเกม) — ค้างจนหมดเวลา opts.duration (30–50 วิ) หรือ loop+stop()
 back(dt){const TT=SK.buff.T,on=cl(t/.6)*(1-cl((t-TT+.7)/.7)),NF6=6,P0=o.firstTick!=null?+o.firstTick-.14:.6;
  once('go',0,()=>{flash=.6;flashC='255,150,60';shk(4);ringFx(CX,FY-2,90,'#ffe27a',.7,4);ringFx(CX,FY-2,60,'#ff6a1a',.6,3);burst(CX,FY-10,34,130,['#fffbe0','#ffb02a','#ff4a14','#e0360f'],.8)});
  dim=.22*on;
  if(on>0){
   // ออร่าแดง + ลำแสงไฟบาง ๆ
   const w=(16-3*Math.sin(t*5))*on,g=X.createLinearGradient(0,0,0,FY);g.addColorStop(0,'rgba(255,80,20,0)');g.addColorStop(.6,`rgba(255,90,30,${.25*on})`);g.addColorStop(1,`rgba(255,60,10,${.55*on})`);X.globalCompositeOperation='lighter';X.fillStyle=g;X.fillRect(CX-w/2,FY-96,w,96);X.globalCompositeOperation='source-over';
   glow(CX,FY-30,46,'255,70,20',(.38+.1*Math.sin(t*8))*on);glow(CX,FY-30,24,'255,160,60',.22*on);
   // วงอักขระใต้เท้า
   for(let k=0;k<3;k++){const rx=36-k*9,ry=rx*.3;X.save();X.setLineDash(k==1?[3,3]:[8,4]);X.lineDashOffset=-t*(k%2?-30:30);arc(CX,FY-2,rx*on,ry*on,['#ff6a1a','#ffe27a','#e0360f'][k],2,0,6.3,on);X.restore()}
   for(let i=0;i<8;i++){const a=t*1.6+i*.785;rect(CX+Math.cos(a)*36*on-1,FY-2+Math.sin(a)*10.8*on-1,3,3,'#ffd24a',on,true)}
   // เปลวไฟและประกาย
   for(let i=0;i<3;i++)pt({x:CX+rnd(-22,22),y:FY-rnd(0,50),vx:rnd(-10,10),vy:-rnd(40,100),l:.8,c:['#ff4a14','#ff8a22','#ffd24a'][i],s:i==0?3:2});
  }
  // กำปั้นวิญญาณ 6 ลูก
  const ph=t-P0;
  if(ph>=-.2&&on>0){
   const cur_n=Math.floor(Math.max(0,ph));
   for(let k=0;k<NF6;k++){
    const a=t*2.2+k*Math.PI/3,ox=CX+Math.cos(a)*30,oy=FY-30+Math.sin(a)*11+Math.sin(t*5+k)*2;
    let fx=ox,fy=oy,ang=Math.cos(a-1.57)>0?0:Math.PI,scl=.8,strike=false,fr=(Math.floor(t*9+k)%3),sparkQ=-1,sx_=0,sy_=0;
    const tg=D.length?D[k%D.length]:{x:CX+2*T};
    const tx=tg.x0!==undefined?tg.x0:tg.x,ty=FY-24-(k%3)*6+(tg.dy||0),noTg=o.liveTargets&&!D.length;
    for(let n=Math.max(0,cur_n-1);n<=cur_n;n++){
     const L=ph-n-k*.06; if(L<-.08||L>=.5||t>=TT-.7||noTg)continue;
     const key='f'+n+'_'+k;
     if(L<0){fr=3;scl=.8;continue}
     if(L>=.14&&!fired[key]){fired[key]=1;
      burst(tx,ty,10,90,['#fffbe0','#ffb02a','#ff4a14'],.4);ringFx(tx,ty,26,'#ff8a22',.35,3,1);ringFx(tx,FY-2,22,'#ff4a14',.3,2);shk(2);
      if(o.onHit){const i=D.length?k%D.length:0;o.onHit(i,{part:'tick',pct:o.fistPct||100,mul:1,dmg:val(o.fistPct||100),push:0,up:0,stun:0,big:false,x:tx-OX,y:20,fist:k})} dmg(tx,ty-14,val(o.fistPct||100),false);}
     let q;
     if(L<.14){q=1-Math.pow(1-L/.14,3);fx=ox+(tx-12-ox)*q;fy=oy+(ty-oy)*q;ang=Math.atan2(ty-oy,tx-ox);scl=.8+.25*q;strike=true;fr=4;
       for(let j=0;j<5;j++){const qq=q-j*.12;if(qq>0){X.globalAlpha=.4-j*.07;glow(ox+(tx-12-ox)*qq,oy+(ty-oy)*qq,8,'255,90,20',.5);X.globalAlpha=1}}}
     else if(L<.2){fx=tx-12;fy=ty;ang=Math.atan2(ty-oy,tx-ox);scl=1.05;strike=true;fr=5;glow(tx-6,ty,20,'255,230,150',.8)}
     else{q=(L-.2)/.3;q=q*q;fx=(tx-12)+(ox-(tx-12))*q;fy=ty+(oy-ty)*q;ang=Math.atan2(oy-ty,ox-(tx-12));scl=1-.2*q;fr=7}
     if(L>=.12&&L<.3){sparkQ=(L-.12)/.18;sx_=tx;sy_=ty}
    }
    // วาดกำปั้น (สไปรต์จริงจาก atlas · ถ้ายังโหลดไม่เสร็จใช้กำปั้นพิกเซลสำรอง)
    glow(fx,fy,12,'255,60,10',.5*on);
    if(sparkQ>=0&&FIST.ok){const m=FM[6],sc=1+sparkQ*.9;X.save();X.translate(Math.round(sx_),Math.round(sy_));X.scale(sc,sc);X.globalAlpha=cl(1-sparkQ)*on;X.drawImage(FIST.img,m[0],m[1],m[2],m[3],-m[4],-m[5],m[2],m[3]);X.restore();X.globalAlpha=1}
    if(FIST.ok){const m=FM[fr],fl=Math.cos(ang)<0;X.save();X.translate(Math.round(fx),Math.round(fy));X.rotate(fl?ang-Math.PI:ang);if(fl)X.scale(-1,1);X.scale(scl,scl);X.globalAlpha=Math.max(.2,on);X.drawImage(FIST.img,m[0],m[1],m[2],m[3],-m[4],-m[5],m[2],m[3]);X.restore();X.globalAlpha=1}
    else{X.save();X.translate(Math.round(fx),Math.round(fy));X.rotate(ang);X.scale(scl,scl);X.globalAlpha=.85*on+.15;X.fillStyle='#4a0a00';X.fillRect(-5,-5,11,10);X.fillStyle='#e0360f';X.fillRect(-4,-4,9,8);X.fillStyle='#ff6a1a';X.fillRect(-4,-4,9,3);X.fillStyle='#ffd24a';X.fillRect(2,-4,3,1);X.fillRect(2,-1,3,1);X.fillRect(2,2,3,1);X.restore();X.globalAlpha=1}
    // หางไฟตามกำปั้น
    if(strike)for(let i=0;i<3;i++)pt({x:fx-Math.cos(ang)*4+rnd(-2,2),y:fy-Math.sin(ang)*4+rnd(-2,2),vx:-Math.cos(ang)*40+rnd(-15,15),vy:rnd(-30,10),l:.3,c:['#ff4a14','#ff8a22','#ffd24a'][i],s:2});
    else if(Math.random()<.4)pt({x:fx,y:fy,vx:rnd(-10,10),vy:-rnd(10,30),l:.35,c:['#ff4a14','#ff8a22'][(rnd()*2)|0],s:1});
   }
  }},front(){}};
      function reset(){seedv=seed>>>0||1;t=T0[cur]||0;drawn=true;frames_=0;fired={};P=[];R=[];DN=[];TR=[];shake=0;flash=0;dim=0;slow=1;slowT=0;hs=0;stopping=false;mkD()}
      reset();
      this.shake={x:0,y:0}; this.offset={x:0,y:0}; this.pose={row:'idle',sheetRow:22,frame:0}; this.skill=skill; this.tile=T; this.running=false;
      this.start=()=>{reset();running=true;this.running=true;sync()};
      this.stop=()=>{if(cur==='buff'&&running&&!stopping){stopping=true;SK.buff.T=Math.min(SK.buff.T,t+.7)}};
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
      Object.defineProperty(this,'duration',{get:()=>(cur==='buff'&&o.loop&&!stopping)?1e9:SK[cur].T-(T0[cur]||0)});
      Object.defineProperty(this,'t',{get:()=>t});
      Object.defineProperty(this,'screenFx',{get:()=>({flash:Math.min(1,flash),flashRGB:flashC,flashMax:.9,dim:Math.min(.9,dim*.9),dimRGB:'4,4,18',dimMax:.9})});
      Object.defineProperty(this,'dashDistance',{get:()=>dashX});
      this.drawBack=(ctx)=>{ if(!running)return; drawn=true; X=ctx; ctx.save(); ctx.translate(OX,OY); dim=0; S[cur].back(dtU); X=ctx; ctx.restore(); };
      this.draw=(ctx)=>{ if(!running&&!P.length&&!R.length)return; X=ctx; ctx.save(); ctx.translate(OX,OY); S[cur].front&&S[cur].front();
        for(const q of P){const a=cl(q.l/q.m*1.6);if(q.d){const sz=q.s*(1+(1-q.l/q.m)*1.4);ctx.globalAlpha=a*.5;ctx.fillStyle=q.c;ctx.fillRect(q.x-sz/2,q.y-sz/2,sz,sz);ctx.globalAlpha=1}else rect(q.x,q.y,q.s,q.s,q.c,a,q.add)}
        for(const r of R){const q=r.age/r.l,e=1-Math.pow(1-q,3),rad=r.rmax*e;arc(r.x,r.y,rad,rad*r.ry,r.col,r.th*(1-q)+.5,0,6.3,1-q);arc(r.x,r.y,rad*.8,rad*.8*r.ry,'#fff',1,0,6.3,(1-q)*.6)}
        if(DN.length){ctx.textAlign='center';for(const n of DN){const q=1-n.l/n.m,y=n.y-q*22,s=n.big?(q<.1?1.8:1.4):(q<.1?1.4:1);ctx.save();ctx.translate(n.x,y);ctx.scale(s,s);ctx.globalAlpha=cl(n.l/n.m*2);ctx.font=`bold ${n.big?13:10}px Sarabun,sans-serif`;ctx.lineWidth=3;ctx.strokeStyle='#3a0a00';ctx.strokeText(n.v,0,0);ctx.fillStyle=n.big?'#ffe04a':'#fff6d8';ctx.fillText(n.v,0,0);ctx.restore()}}
        ctx.restore(); };
    }
  }
  root.MuayV2CSkillVfx=MuayV2CSkillVfx; if(typeof module!=='undefined') module.exports={MuayV2CSkillVfx,SHEET_ROW};
})(typeof window!=='undefined'?window:globalThis);
