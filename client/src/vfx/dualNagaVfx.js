// DualNagaVfx "สายดาบนาคา" — ดาบคู่ (7 สกิลแอคทีฟ/บัฟ · สไตล์ นาคา ม่วงพิษ-เขียว เงา เกล็ด ใบมีดบาง · Canvas 2D พิกเซลอาร์ต · ปล่อยทันที ไม่มีช่วงชาร์จ)
//   'venom'  a1 แทงเงาพิษ (Lv.60)        : แทงใบมีดเงาบาง นาคาเงาพุ่งงับเป้าหมายเดียว พิษกระเซ็นเขียว-ม่วง ติดพิษ (status 'poison')
//   'bleed'  a2 ฟันเลือดไหลไม่หยุด (Lv.80) : ฟันไขว้ทิ้งรอยแผลเปิดบนเป้า เลือดไหลหยดต่อเนื่อง บาดแผลเต้นแดง มี DoT 4 ติ๊ก (status 'bleed')
//   'shadow' a3 ลอบสังหารหลังเงา (Lv.100) : ตัวละครจมเงาหายไป เงาแล่นตามพื้นไปโผล่หลังเป้า ฟันหนักผ่ากลับ แล้วเงาสลายกลับมาที่เดิม
//   'octa'   u1 เงาพิษแปดทิศ (ไม้ตาย Lv.140): ฟ้ามืดม่วง นาคาเงาผุดหลังตัว งูเงา 8 ตัวเลื้อยออกแปดทิศบนพื้น ชูหัวงับทุกตัว ระเบิดพิษแล้วหมอกพิษลอยคลุม (status 'poison_heavy')
//   'slow'   t1 ปาดเงาชะลอ (Lv.70)        : ใบมีดเงาปาดรอบตัวหนึ่งรอบ ศัตรูรอบข้างโดน ลูกศรชะลอลงเหนือหัว (status 'slow')
//   'pin'    t2 ตรึงเงาศัตรู (Lv.110)      : เข็มดาบเงาร่วงลงปักวงรอบเป้าและปักตรึงเงาใต้เท้าศัตรูทุกตัว โซ่ม่วงร้อยเป็นวง เกราะแตก (status ['defdown','slow'])
//   'veil'   b1 เงากลืนกาย (บัฟ Lv.120)    : ควันเงาคลุมตัว งูเงาตัวเรียวขดรอบตัว เงาหลบวาบเป็นระยะ ประกายคริ · opts.loop=true ค้างจนสั่ง fx.stop()
// ออกแบบหันขวา (E) — ทิศซ้ายให้เกมกลับด้านทั้งฉาก · เอฟเฟ็กต์เป็นโค้ดทั้งหมด
//   nagaImg: รูปเทพนาคา (Image หรือ Canvas พื้นโปร่งใส สูง ~120px) ใช้กับ octa (u1) และ veil (b1) · ไม่ใส่ = ใช้นาคาที่วาดด้วยโค้ด · fx.setNaga(img) ใส่ทีหลังได้
// ผืนผ้าใบ w×h (ค่าเริ่ม 420x140; ควรกว้างอย่างน้อย CX+reach+48) · ตัวละคร (เซลล์ 64) วางที่ (CX-32+offset.x, SY+offset.y) · CX=112 SY=63 เท้า y=116
// opts: {targets:[{x,y}], tilePx(32), reach(6 ช่อง), hostScreenFx, w, h, loop, nagaImg, onHit:(e)=>{}}
//   targets = ศัตรูจริง x=พิกเซลข้างหน้า(+)/หลัง(−)ตัวละคร, y=ความสูงกลางตัวเหนือพื้น · เป้าหลัก = ตัวที่ใกล้สุดข้างหน้า
//   onHit({skill,index,x,y,power,status,statuses,t}) เรียกตรงจังหวะเอฟเฟกต์โดนเป้า (index 0 = เป้าหลัก) · status = สถานะแรก · statuses = ทั้งหมด (array)
//   สถานะ: 'poison' (a1) · 'bleed' (a2 · ติ๊กต่อมาก็ยิง status 'bleed' power เล็ก) · 'poison_heavy' (u1) · 'slow' (t1) · ['defdown','slow'] (t2) · a3 ไม่มีสถานะ
//   ใครโดน: venom/bleed/shadow = เป้าหลักตัวเดียว · octa = ทุกตัวใน reach · slow = ทุกตัวในรัศมี ~74px รอบตัว · pin = ตัวห่างเป้าหลัก ≤82px
// ใช้: fx.start(); ทุกเฟรม: fx.update(dt,sprite); ctx.translate(fx.shake.x,fx.shake.y); fx.drawBack(ctx,sprite);
//   ctx.globalAlpha=fx.spriteAlpha; วาดตัวละคร (ตำแหน่ง + fx.offset, ท่า fx.poseKey()); ctx.globalAlpha=1; fx.draw(ctx,sprite) · hostScreenFx=true → อ่าน fx.screenFx {flash,tint,skyDim}
//   (shadow: ตัวละครหายไปชั่วคราว ใช้ fx.spriteAlpha · เงาโคลนที่โผล่หลังเป้า effect วาดเองจากสไปรต์ที่ส่งเข้า update/draw)
// ท่าที่ใช้ (แถบ 7 เฟรม 64px): DW_A(ย่อ) DW_B(กางแขน) DW_C(ไขว้) DW_D(ฟันลง) IDLE DW_BF DW_CF(กลับด้าน) · ปลายดาบอยู่ในตาราง TIPS
(function (root) {
  const CX=112, SY=63, FY=116, W0=420, H0=140, CELL=64;
  const TIPS={DW_A:[20,40],DW_B:[57,33],DW_C:[53,31],DW_D:[50,42],IDLE:[46,43],DW_BF:[57,33],DW_CF:[53,31]};
  const PAL=[
    [[246,226,255],[214,160,250],[160,90,226],[110,50,170],[64,26,110],[32,12,64]],     // 0 ม่วงพิษ
    [[236,255,226],[170,250,120],[90,214,70],[44,150,50],[20,90,40],[10,50,26]],        // 1 เขียวพิษ
    [[255,252,255],[240,230,255],[210,190,245],[170,150,225],[120,100,185],[70,60,130]],// 2 ขาวม่วง (ประกายคม)
    [[150,110,190],[100,60,150],[64,34,110],[40,18,76],[24,10,48],[10,4,24]],           // 3 เงามืด
    [[255,210,200],[255,120,110],[220,40,50],[160,20,36],[100,10,26],[50,6,16]] ];      // 4 เลือด
  const SKIP={venom:0,bleed:0,shadow:0,octa:0,slow:0,pin:0,veil:0};
  const DUR={venom:1.3,bleed:2.0,shadow:1.5,octa:3.3,slow:1.4,pin:2.1,veil:3.0};
  const NAME={venom:'แทงเงาพิษ',bleed:'ฟันเลือดไหลไม่หยุด',shadow:'ลอบสังหารหลังเงา',octa:'เงาพิษแปดทิศ (ไม้ตาย)',slow:'ปาดเงาชะลอ',pin:'ตรึงเงาศัตรู',veil:'เงากลืนกาย (บัฟ)'};
  const TINT={venom:'190,150,255',bleed:'255,150,170',shadow:'170,120,240',octa:'170,150,255',slow:'190,150,255',pin:'180,150,255',veil:'180,150,255'};
  const DCOL=['70,40,110','50,24,84','200,170,255','30,14,56','210,34,52','90,200,70'];
  const mx=(R,p)=>p===8?(R()<0.6?0:1):p===9?(R()<0.5?0:3):p;
  function rng(seed){ let a=seed>>>0; return ()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)), eo=q=>1-Math.pow(1-q,3), ei=q=>q*q*q, lerp=(a,b,q)=>a+(b-a)*q;
  const STY=PAL.map(P=>P.map(c=>Array.from({length:9},(_,k)=>`rgba(${c[0]},${c[1]},${c[2]},${k/8})`)));
  const fs=(pi,i,a)=>STY[pi][Math.max(0,Math.min(5,i))][Math.max(0,Math.min(8,Math.round(a*8)))];
  class DualNagaVfx {
    constructor(skill='venom', seed=5, opts={}){ this.dashTo=opts.dashTo!=null?opts.dashTo:null; this.skill=skill; this.seed=seed; this.loop=!!opts.loop; this.running=false; this.shake={x:0,y:0}; this.offset={x:0,y:0}; this.spriteAlpha=1; this.onHit=opts.onHit||null; this.nagaImg=opts.nagaImg||null;
      this.W=opts.w||W0; this.H=opts.h||H0; this.tilePx=opts.tilePx||32; this.reach=opts.reach||6*this.tilePx; this.hostScreenFx=!!opts.hostScreenFx; this.primaryFirst=!!opts.primaryFirst;
      this.screenFx={flash:0,tint:'180,150,255',desat:0,dim:0,skyDim:0}; this.setTargets(opts.targets); this.reset(); }
    setNaga(img){ this.nagaImg=img||null; }
    setTargets(list){ let L=(list&&list.length?list:[{x:96,y:24}]).filter(t=>t.x>-40&&t.x<=this.reach+8); if(!L.length) L=[{x:Math.min(96,this.reach),y:24}];
      const fwd=L.filter(t=>t.x>=0).sort((a,b)=>a.x-b.x), back=L.filter(t=>t.x<0); const prim=(this.primaryFirst?L[0]:(fwd[0]||back[0])); const rest=L.filter(t=>t!==prim);
      this.prim=prim; this.TX=CX+prim.x; this.TY=FY-prim.y; this.others=rest.map(t=>({x:CX+t.x,y:FY-t.y})); }
    static get DURATION(){ const o={}; for(const k in DUR) o[k]=DUR[k]-SKIP[k]; return o; } static get NAMES(){ return NAME; } static get SIZE(){ return {w:W0,h:H0,cx:CX,sy:SY,cell:CELL}; }
    reset(){ this.r=rng(this.seed); this.t=SKIP[this.skill]||0; this.T0=this.t; this.parts=[]; this.fired={}; this.acc={}; this.flash=0; this.shAmp=0; this.hs=0; this.rings=[]; this.flares=[]; this.cracks=[]; this.hits=[]; this.sl=[]; this.marks=[]; this.nd=[]; this._cut=null; this._wound=null; this.stopAt=null; this._edge=null; this._blink=null; }
    start(){ this.reset(); this.running=true; this._pose(); }
    stop(){ if(this.running&&this.stopAt===null) this.stopAt=this.t; }
    get active(){ return this.running; } get duration(){ return this.loop&&this.skill==='veil'?Infinity:DUR[this.skill]-SKIP[this.skill]; }
    once(k,tt){ if(tt<this.T0&&tt>0){ this.fired[k]=1; return false; } if(this.t>=tt&&!this.fired[k]){ this.fired[k]=1; return true;} return false; }
    rate(k,hz,dt,fn){ this.acc[k]=(this.acc[k]||0)+hz*dt; while(this.acc[k]>=1){ this.acc[k]-=1; fn(); } }
    _T(){ return [{x:this.TX,y:this.TY}].concat(this.others); }
    _all(){ return this._T().map((o,k)=>({o,k})); }
    _near(R){ return this._all().filter(e=>Math.abs(e.o.x-this.TX)<=R); }
    poseKey(){ const t=this.t, s=this.skill;
      if(s==='venom'){ if(t<0.05) return 'DW_A'; if(t<0.55) return 'DW_D'; }
      else if(s==='bleed'){ if(t<0.05) return 'DW_A'; if(t<0.12) return 'DW_B'; if(t<0.3) return 'DW_C'; if(t<0.7) return 'DW_D'; }
      else if(s==='shadow'){ if(t<0.1) return 'DW_A'; if(t<1.05) return 'DW_D'; }
      else if(s==='octa'){ if(t<0.12) return 'DW_A'; if(t<1.6) return 'DW_B'; if(t<2.0) return 'DW_D'; }
      else if(s==='slow'){ if(t<0.04) return 'DW_A'; if(t<0.4) return ['DW_B','DW_C','DW_BF','DW_CF'][Math.floor(t/0.05)%4]; if(t<0.6) return 'DW_D'; }
      else if(s==='pin'){ if(t<0.06) return 'DW_A'; if(t<0.25) return 'DW_C'; if(t<0.6) return 'DW_D'; }
      else if(s==='veil'){ if(t<0.2) return 'DW_B'; if(t<0.4) return 'DW_C'; }
      return 'IDLE'; }
    _pose(){ const t=this.t, o=this.offset, s=this.skill; o.x=0; o.y=0; this.spriteAlpha=1;
      if(s==='venom'){ const lg=Math.min(10,Math.max(0,this.TX-CX-26)); if(t<0.08) o.x=Math.round(lg*eo(clamp((t-0.03)/0.05))); else if(t<0.45) o.x=Math.round(lg); else if(t<0.6) o.x=Math.round(lg*(1-(t-0.45)/0.15)); }
      else if(s==='bleed'){ if(t<0.5) o.x=Math.round(5*Math.sin(Math.PI*clamp(t/0.5))); }
      else if(s==='shadow'){ if(t<0.1) o.y=Math.round(3*t/0.1); else if(t<0.18) this.spriteAlpha=clamp(1-(t-0.1)/0.08); else if(t<0.95) this.spriteAlpha=0; else { o.x=this.dashTo!=null?this.dashTo:this.TX+30-CX; this.spriteAlpha=clamp((t-0.95)/0.1); } }   // โผล่หลังเป้า ไม่กลับที่เดิม (SKILL_BLINK)
      else if(s==='octa'){ if(t<0.12) o.y=Math.round(2*t/0.12); else if(t>1.6&&t<1.85) o.x=Math.round(5*Math.sin(Math.PI*clamp((t-1.6)/0.25))); }
      else if(s==='slow'){ if(t>0.04&&t<0.4) o.y=-Math.round(Math.abs(Math.sin(t*12))*2); }
      else if(s==='pin'){ if(t<0.3) o.x=Math.round(3*Math.sin(Math.PI*clamp(t/0.3))); }
      else if(s==='veil'){ o.y=Math.round(Math.sin(t*4)*0.8); this.spriteAlpha=0.88+0.1*Math.sin(t*5); } }
    hand(){ const m=TIPS[this.poseKey()]||TIPS.IDLE; return [CX-CELL/2+m[0]+this.offset.x, SY+m[1]+this.offset.y]; }
    puff(x,y,vx,vy,r,life,g=-30,k='f',pal=0){ this.parts.push({x,y,vx,vy,r,life,age:0,g,k,pal:mx(this.r,pal)}); }
    burst(x,y,n,sp,r0=3,r1=6,up=0,life=0.6,pal=0){ const R=this.r; for(let i=0;i<n;i++){ const a=R()*6.2832, s=sp*(0.25+R()*0.85); this.puff(x+(R()-.5)*4,y+(R()-.5)*4,Math.cos(a)*s,Math.sin(a)*s*0.85-up,r0+R()*(r1-r0),life*(0.6+R()*0.8),-20,'f',pal); } }
    smoke(x,y,n,sp=40,r0=3,r1=6,up=14,life=0.8){ const R=this.r; for(let i=0;i<n;i++){ const a=R()*6.2832, s=sp*(0.2+R()*0.9); this.parts.push({x:x+(R()-.5)*6,y:y+(R()-.5)*6,vx:Math.cos(a)*s,vy:Math.sin(a)*s*0.7-up,g:-14,age:0,life:life*(0.6+R()*0.8),k:'m',r:r0+R()*(r1-r0),pal:3}); } }
    sparks(x,y,n,sp,up=20,pal=0){ const R=this.r; for(let i=0;i<n;i++){ const a=R()*6.2832, s=sp*(0.3+R()*0.9); this.parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-up,g:200,age:0,life:0.35+R()*0.5,k:'s',r:1,pal:mx(R,pal)}); } }
    debris(x,n=12,sp=130,h=1,col=-1){ const R=this.r; for(let i=0;i<n;i++) this.parts.push({x:x+(R()-.5)*36,y:FY-2-R()*10,vx:(R()-.5)*sp,vy:-(60+R()*110)*h,g:260,age:0,life:1.0+R()*0.6,k:'d',r:R()<0.3?3:(R()<0.5?2:1),col:col>=0?col:(R()*3)|0}); }
    drops(x,y,n,col=4,sp=60,up=60){ const R=this.r; for(let i=0;i<n;i++) this.parts.push({x:x+(R()-.5)*6,y:y+(R()-.5)*6,vx:(R()-.5)*sp,vy:-(R()*up),g:280,age:0,life:0.7+R()*0.5,k:'d',r:1,drip:1,col}); }
    bubbles(x,y,n,spread=14){ const R=this.r; for(let i=0;i<n;i++) this.parts.push({x:x+(R()-.5)*spread,y:y+(R()-.5)*8,vx:(R()-.5)*10,vy:-(14+R()*24),g:-6,age:0,life:0.8+R()*0.7,k:'o',r:1.5+R()*1.8,ph:R()*6.28}); }
    shards(x,y,n,sp){ const R=this.r; for(let i=0;i<n;i++){ const a=R()*6.2832, s=sp*(0.4+R()*0.8); this.parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-30,g:220,age:0,life:0.8+R()*0.5,k:'a',r:R()<0.5?3:2,col:R()<0.5?3:0}); } }
    ring(x,y,rad,rad2,sq,life,th=2,pal=0){ this.rings.push({x,y,rad,rad2,sq,life,age:0,th,pal:mx(this.r,pal)}); }
    aura(dt,hz,ox,oy,spd=24,pal=0,k='f'){ const E=this._edge; if(!E||!E.length) return; const R=this.r; this.rate('aura'+k,hz,dt,()=>{ const e=E[(R()*E.length)|0]; if(k==='m') this.parts.push({x:CX-CELL/2+ox+e[0]+(R()-.5),y:SY+oy+e[1],vx:(R()-.5)*8,vy:-(spd*0.5+R()*spd),g:-10,age:0,life:0.6+R()*0.5,k:'m',r:1.5+R()*2,pal:3}); else this.puff(CX-CELL/2+ox+e[0]+(R()-.5),SY+oy+e[1],(R()-.5)*8,-(spd*0.5+R()*spd),1.2+R()*1.6,0.45+R()*0.45,-30,'f',pal); }); }
    _hit(i,x,y,power,st){ const sts=st==null?[]:(Array.isArray(st)?st:[st]); const e={skill:this.skill,index:i,x:x-CX,y:FY-y,power,status:sts[0],statuses:sts,t:this.t}; this.hits.push(e); if(this.onHit) this.onHit(e); }
    _hitFx(o,j,r=30,cp=0){ this.sl.push({x:o.x,y:o.y,t0:this.t,ph:[-0.6,0.5,-0.2,0.8,0.1,-0.9][(j|0)%6],r,cp}); }
    _flash(a,hs=0,sh=0){ this.flash=Math.max(this.flash,a); this.hs=Math.max(this.hs,hs); this.shAmp=Math.max(this.shAmp,sh); }
    _crack(x0,dir,len,pal,t0,seed){ const cr=rng(seed||11); const pts=[[x0,FY-1]]; let px=x0, py=FY-1; for(let i=0;i<len/4;i++){ px+=4*dir; py+=(cr()-.5)*1.8; py=Math.max(FY-3,Math.min(FY+3,py)); pts.push([px,py]); } this.cracks.push({pts,t0,pal}); }
    _impact(x,y,big,blood){ this.burst(x,y,big?44:14,big?140:80,2.5,big?7:4.5,big?22:8,0.6,blood?4:8); this.sparks(x,y,big?32:10,big?210:110,22,blood?4:8); this.flares.push({x,y,life:big?0.32:0.18,age:0,L:big?40:16,pal:blood?4:2,cross:!!big}); this.ring(x,y,3,big?52:28,1,0.45,2,blood?4:2); this.ring(x,FY-2,3,big?80:40,0.3,0.55,3,0); this.debris(x,big?14:5,150); this.smoke(x,FY-6,big?10:4,50,3,6,10,0.7); }
    update(dt,sprite){
      if(!this.running) return;
      if(sprite&&!this._edge){ const id=sprite.getContext('2d').getImageData(0,0,64,64).data, A=(x,y)=>(x<0||y<0||x>63||y>63)?0:id[(y*64+x)*4+3]; this._edge=[]; for(let y=0;y<64;y++)for(let x=0;x<64;x++) if(A(x,y)>10&&(A(x-1,y)<10||A(x+1,y)<10||A(x,y-1)<10)) this._edge.push([x,y]); }
      let d=dt; if(this.hs>0){ this.hs-=dt; d=dt*0.05; }
      this.t+=d; const t=this.t; this._pose();
      this.flash=Math.max(0,this.flash-dt/(this.skill==='octa'?0.34:0.22)); this.screenFx.flash=Math.min(1,this.flash); this.screenFx.tint=TINT[this.skill]; this.shAmp*=Math.pow(0.0008,dt); const sa=this.shAmp; this.shake.x=Math.round((this.r()-.5)*2*sa); this.shake.y=Math.round((this.r()-.5)*2*sa);
      for(const p of this.parts){ if(p.pal>=8) p.pal=mx(this.r,p.pal); p.age+=d; p.x+=p.vx*d; p.y+=p.vy*d; p.vy+=p.g*d; if(p.k==='o') p.vx=Math.sin(p.age*6+p.ph)*8; if((p.k==='d'||p.k==='a')&&p.y>FY-1&&p.vy>0){ p.y=FY-1; p.vy*=p.drip?0:-0.38; p.vx*=0.6; if(p.drip) p.life=Math.min(p.life,p.age+0.1); } }
      this.parts=this.parts.filter(p=>p.age<p.life); for(const r of this.rings) r.age+=d; this.rings=this.rings.filter(r=>r.age<r.life); this.flares=this.flares.filter(f=>(f.age+=d)<f.life); this.sl=this.sl.filter(s=>t-s.t0<0.45);
      ({venom:this._uVenom,bleed:this._uBleed,shadow:this._uShadow,octa:this._uOcta,slow:this._uSlow,pin:this._uPin,veil:this._uVeil})[this.skill].call(this,dt,d,t);
      for(const p of this.parts) if(p.pal>=8) p.pal=mx(this.r,p.pal);
      const end=this.skill==='veil'?(this.loop?(this.stopAt!==null&&t>=this.stopAt+0.4):t>=DUR.veil):t>=DUR[this.skill];
      if(end){ this.running=false; this.offset.x=this.offset.y=0; this.shake.x=this.shake.y=0; this.spriteAlpha=1; }
    }
    // ===== helper =====
    _bz(P0,P1,P2,q){ const u=1-q; return [u*u*P0[0]+2*u*q*P1[0]+q*q*P2[0], u*u*P0[1]+2*u*q*P1[1]+q*q*P2[1]]; }
    _vpath(){ const P0=[CX-16,FY-46], P2=[this.TX-2,this.TY]; return [P0,[(P0[0]+P2[0])/2+10,Math.min(P0[1],P2[1])-44],P2]; }
    _octaR(k){ const c=Math.cos(k*Math.PI/4); return k===0?clamp(this.TX-CX+14,70,176):lerp(78,168,(c+1)/2)*(k===1||k===7?Math.min(1,(this.TX-CX+14)/150+0.4):1); }
    _octaF(k,t){ const th=k*Math.PI/4, c=Math.cos(th), s=Math.sin(th), Rr=this._octaR(k), L=t>0.85?(10+8*Math.sin(t*9+k)):0;
      return q=>{ const d=Rr*q; return [CX+c*d,FY-6+s*d*0.3-L*Math.pow(q,2.5)+Math.sin(q*14+k+t*3)*(2.5*q)]; }; }
    // ===== 1 แทงเงาพิษ =====
    _uVenom(dt,d,t){ const R=this.r, TX=this.TX, TY=this.TY;
      if(this.once('go',0.05)){ this._flash(0.25,0,3); const h=this._vpath()[0]; this.smoke(h[0],h[1],14,60,2,5,6,0.6); this.sparks(h[0],h[1],8,100,10,0); this.ring(h[0],FY-2,2,26,0.3,0.4,2,0); }
      if(t>0.05&&t<0.2) this.rate('tr',150,d,()=>{ const q=clamp((t-0.05)/0.14), P=this._vpath(), p=this._bz(P[0],P[1],P[2],q); this.puff(p[0]+(R()-.5)*5,p[1]+(R()-.5)*5,(R()-.5)*30,(R()-.5)*30,1.2+R()*1.4,0.3,0,'f',R()<0.5?9:1); });
      if(this.once('hit',0.19)){ const x=TX,y=TY; this._impact(x,y,true); this._flash(0.7,0.07,8); this._hit(0,x,y,0.9,'poison'); this._cut={t0:t}; this._hitFx({x,y},0,34);
        this.burst(x,y,36,150,2.5,6,16,0.7,1); this.bubbles(x,y,10,18); this.drops(x,y,14,5,90,90); this.ring(x,FY-2,4,70,0.3,0.6,3,1); this.marks.push({t0:t,x,y,type:'poison',n:1}); this._crack(x,1,36,1,t,111); this._crack(x,-1,30,1,t,112); }
      if(t>0.25&&t<1.2){ this.rate('pb',26,d,()=>{ this.bubbles(TX,TY+(R()-.3)*20,1,16); }); this.rate('pd',12,d,()=>{ this.drops(TX+(R()-.5)*10,TY-6+R()*14,1,5,16,0); }); } }
    // ===== 2 ฟันเลือดไหลไม่หยุด =====
    _uBleed(dt,d,t){ const R=this.r, TX=this.TX, TY=this.TY;
      if(this.once('go',0.04)){ this._flash(0.3,0,3); this.ring(CX+12,FY-30,2,20,1,0.25,2,0); }
      if(this.once('hit',0.18)){ const x=TX,y=TY; this._impact(x,y,true,true); this._flash(1.0,0.09,10); this._hit(0,x,y,0.7,'bleed'); this._wound={t0:t}; this._cut={t0:t}; this._hitFx({x,y},1,34,4); this.shards(x,y,24,220);
        this.drops(x,y,30,4,160,130); this.sparks(x,y,26,200,40,4); this.ring(x,FY-2,4,60,0.3,0.6,3,4); this._crack(x,1,36,4,t,121); this._crack(x,-1,30,4,t,122); this.marks.push({t0:t,x,y,type:'blood',n:1}); }
      if(t>0.2&&t<1.75){ this.rate('bd',34,d,()=>{ this.drops(TX+(R()-.5)*22,TY-8+R()*16,1,4,16,10); }); this.rate('bs',3.2,d,()=>{ const s=R()<0.5?-1:1; this.parts.push({x:TX+(R()-.5)*14,y:TY+(R()-.5)*16,vx:s*(30+R()*50),vy:-(60+R()*60),g:300,age:0,life:0.6,k:'d',r:1,drip:1,col:4}); }); }
      [0.55,0.9,1.25,1.6].forEach((tt,j)=>{ if(this.once('dot'+j,tt)){ this._hit(0,TX,TY,0.15,'bleed'); this.drops(TX,TY,8,4,90,100); this.flares.push({x:TX,y:TY,life:0.14,age:0,L:10,pal:4,cross:false}); this._flash(0.12,0,1); } }); }
    // ===== 3 ลอบสังหารหลังเงา =====
    _uShadow(dt,d,t){ const R=this.r, TX=this.TX, TY=this.TY, bx=TX+30;
      if(this.once('sink',0.1)){ this._flash(0.4,0,4); this.ring(CX,FY-2,3,40,0.3,0.5,3,0); this.smoke(CX,FY-30,22,80,3,6,16,0.7); this.burst(CX,FY-8,14,70,2,5,10,0.5,9); }
      if(t>0.12&&t<0.4){ const q=eo(clamp((t-0.12)/0.24)), x=CX+(bx-CX)*q; this.rate('trl',140,d,()=>{ this.parts.push({x:CX+(x-CX)*R(),y:FY-3-R()*8,vx:(R()-.5)*20,vy:-(6+R()*20),g:-10,age:0,life:0.5,k:'m',r:2+R()*3,pal:3}); }); this.rate('tre',80,d,()=>this.puff(x,FY-6-R()*10,(R()-.5)*20,-(10+R()*20),1.2+R()*1.4,0.3,0,'f',1)); }
      if(this.once('app',0.38)){ this.smoke(bx,FY-30,24,90,3,6,18,0.7); this.ring(bx,FY-2,3,44,0.3,0.5,3,1); this._flash(0.3,0,3); }
      if(this.once('hit',0.5)){ const x=TX,y=TY; this._impact(x,y,true); this._flash(1.3,0.12,12); this._hit(0,x,y,1.0); this._cut={t0:t}; this._hitFx({x,y},2,44,1); this.shards(x,y,30,240); this.sparks(x,y,34,230,50,8); this.burst(x,y,30,140,2.5,6,12,0.7,1);
        this.ring(x,FY-2,4,100,0.3,0.7,3,0); this.ring(x,FY-2,4,70,0.3,0.8,2,1); this._crack(x,1,70,0,t,131); this._crack(x,-1,60,0,t,132); this._crack(x,1,40,1,t,133); }
      if(this.once('dis',0.85)){ this.smoke(bx,FY-30,26,100,3,7,18,0.8); this.burst(bx,FY-30,14,80,2,5,10,0.5,9); }
      if(this.once('ret',0.95)){ this.smoke(CX,FY-30,26,100,3,7,18,0.8); this.ring(CX,FY-2,3,44,0.3,0.5,3,1); this.burst(CX,FY-30,16,80,2,5,10,0.5,9); this._flash(0.25,0,0); }
      if(t>0.5&&t<1.1) this.rate('em',40,d,()=>this.puff(TX+(R()-.5)*30,FY-4-R()*50,(R()-.5)*20,-(30+R()*50),1.4+R()*1.6,0.7,-10,'f',8)); }
    // ===== 4 เงาพิษแปดทิศ =====
    _uOcta(dt,d,t){ const R=this.r, TX=this.TX;
      if(this.once('go',0.02)){ this._flash(0.6,0,6); this.ring(CX,FY-2,4,60,0.3,0.7,3,0); this.ring(CX,FY-2,4,38,0.3,0.6,2,1); this.smoke(CX,FY-10,30,100,3,7,14,0.8); this.burst(CX,FY-8,24,100,2,5,12,0.5,9); }
      if(t<1.7) this.shAmp=Math.max(this.shAmp,clamp(t/0.5)*2);
      if(t>0.05&&t<2.0) this.rate('sm',44,d,()=>{ const a=R()*6.2832, rr=R()*30; this.parts.push({x:CX+Math.cos(a)*rr,y:FY-3+Math.sin(a)*rr*0.3,vx:Math.cos(a)*14,vy:-(12+R()*20),g:-8,age:0,life:0.9,k:'m',r:2+R()*3,pal:3}); });
      if(t>0.3&&t<1.0) for(let k=0;k<8;k++){ this.rate('sg'+k,34,d,()=>{ const F=this._octaF(k,t), q=eo(clamp((t-0.3)/0.5)), p=F(Math.max(0,q-R()*0.3)); this.puff(p[0],p[1]+(R()-.5)*3,(R()-.5)*14,-(4+R()*12),1.2+R()*1.4,0.4,-6,'f',R()<0.5?9:1); }); }
      [[1.0,0.6,0],[1.35,0.4,1]].forEach(([tt,pw,j])=>{ if(this.once('b'+j,tt)){ for(let k=0;k<8;k++){ const F=this._octaF(k,t), p=F(1); this.burst(p[0],p[1],4,60,1.5,3,6,0.4,1); this.sparks(p[0],p[1],6,100,20,1); this.rings&&this.ring(p[0],p[1],2,16,0.4,0.3,2,k%2?1:0); }
          this._flash(0.3,0.04,6); this._all().forEach(e=>{ this._impact(e.o.x,e.o.y,false); this._hit(e.k,e.o.x,e.o.y,pw,'poison_heavy'); this._hitFx(e.o,e.k+j*3,30,1); this.drops(e.o.x,e.o.y,10,5,80,90); this.bubbles(e.o.x,e.o.y,6,16); if(j===0) this.marks.push({t0:t,x:e.o.x,y:e.o.y,type:'poison',n:3}); }); } });
      if(this.once('fin',1.7)){ const x=TX, y=this.TY; this._flash(0.9,0.1,14); this._impact(x,y,true); this.ring(x,FY-2,4,this.reach+40,0.3,0.9,3,0); this.ring(CX,FY-2,4,this.reach*0.7,0.3,0.8,3,1); this.ring(CX,FY-2,4,100,0.3,0.6,3,0);
        for(let k=0;k<8;k++){ const p=this._octaF(k,t)(1); this.burst(p[0],p[1],9,100,2.5,5,20,0.9,8); this.smoke(p[0],p[1],8,60,3,7,16,1.0); }
        this.sparks(x,y,40,240,50,8); this.debris(x,26,240,1.3,1); for(const [dir,len,pal,s] of [[1,this.reach,0,141],[-1,90,0,142],[1,this.reach*0.6,1,143]]) this._crack(CX,dir,len,pal,t,s);
        this._all().forEach(e=>{ if(e.k!==0) this._impact(e.o.x,e.o.y,false); this._hit(e.k,e.o.x,e.o.y,e.k===0?0.8:0.6,'poison_heavy'); this._hitFx(e.o,e.k+5,36,1); }); }
      if(t>1.75&&t<3.0){ this.rate('fog',48,d,()=>{ const x=CX-50+R()*(this.reach+90); this.puff(x,FY-4-R()*16,(R()-.5)*14,-(4+R()*12),4+R()*5,1.0,-4,'f',R()<0.6?1:9); }); this.rate('bub',20,d,()=>{ this.bubbles(CX-40+R()*(this.reach+60),FY-8,1,10); }); this.rate('dr',12,d,()=>{ const o=this._T()[(R()*this._T().length)|0]; this.drops(o.x,o.y-4,1,5,16,0); }); } }
    // ===== 5 ปาดเงาชะลอ =====
    _uSlow(dt,d,t){ const R=this.r, rx=74;
      if(this.once('go',0.03)){ this._flash(0.4,0,4); this.ring(CX,FY-2,4,rx+14,0.3,0.55,3,3); this.ring(CX,FY-2,3,rx*0.6,0.3,0.5,2,0); this.smoke(CX,FY-8,16,80,2,5,10,0.6); }
      if(t>0.03&&t<0.4){ this.shAmp=Math.max(this.shAmp,2); const q=clamp((t-0.03)/0.32), ph=Math.PI+q*6.2832; this.rate('dust',120,d,()=>this.puff(CX+Math.cos(ph)*rx,FY-2+Math.sin(ph)*8,(R()-.5)*30,-(10+R()*24),2+R()*2.6,0.55,-6,'f',R()<0.5?9:1)); this.rate('sm',50,d,()=>this.parts.push({x:CX+Math.cos(ph)*rx,y:FY-34+Math.sin(ph)*rx*0.3,vx:0,vy:-(6+R()*14),g:-8,age:0,life:0.6,k:'m',r:2+R()*2.4,pal:3})); }
      this._all().forEach(({o,k})=>{ const u=clamp((o.x-CX)/rx,-1,1); if(Math.abs(o.x-CX)>rx+12) return; const tt=0.03+0.32*(Math.acos(-u)/6.2832); if(this.once('h'+k,tt)){ this._impact(o.x,o.y,false); this._flash(0.3,0.03,4); this._hit(k,o.x,o.y,0.4,'slow'); this._hitFx(o,k,28,0); this.marks.push({t0:t,x:o.x,y:o.y,type:'slow'}); this.smoke(o.x,o.y,6,40,2,5,-10,0.6); } });
      if(this.once('end',0.42)){ this.ring(CX,FY-2,4,rx+30,0.3,0.6,3,3); this.ring(CX,FY-2,4,rx*0.7,0.3,0.7,2,0); } }
    // ===== 6 ตรึงเงาศัตรู =====
    _uPin(dt,d,t){ const R=this.r, TX=this.TX;
      if(!this.nd.length){ for(let k=0;k<8;k++){ const an=k/8*6.2832+0.2, c=Math.cos(an); this.nd.push({x:TX+c*(50+(k%2)*6),gy:FY-3+Math.sin(an)*7,land:0.14+k*0.05,seed:k*17+3,ring:1}); }
        this._near(82).forEach(e=>this.nd.push({x:e.o.x,gy:FY-3,land:0.3+e.k*0.06,seed:e.k*11+5,ring:0,enemy:e.k})); }
      if(this.once('toss',0.06)){ this._flash(0.35,0,3); this.burst(CX+20,FY-30,12,80,2,4,8,0.4,9); }
      this.nd.forEach((n,i)=>{ if(this.once('ln'+i,n.land)){ this.burst(n.x,n.gy-2,10,60,2,4,14,0.5,9); this.ring(n.x,n.gy,2,22,0.3,0.4,2,i%2?1:0); this.shAmp=Math.max(this.shAmp,3); this.smoke(n.x,n.gy-4,4,30,2,4,10,0.5); } });
      if(this.once('rune',0.55)){ this._flash(0.5,0.02,5); this.ring(TX,FY-2,4,74,0.3,0.7,3,0); this.ring(TX,FY-2,4,50,0.3,0.8,2,1); }
      if(this.once('hit',0.7)){ this._flash(0.9,0.08,8); this._near(82).forEach(e=>{ this._impact(e.o.x,e.o.y,e.k===0); this._hit(e.k,e.o.x,e.o.y,e.k===0?0.6:0.5,['defdown','slow']); this._hitFx(e.o,e.k,30,1); this.shards(e.o.x,e.o.y-20,10,120); this.marks.push({t0:t,x:e.o.x,y:e.o.y,type:'pin'}); }); this.ring(TX,FY-2,4,100,0.3,0.7,3,0); }
      if(this.once('end',1.75)){ this.nd.forEach(n=>{ this.smoke(n.x,n.gy-14,6,40,2,5,16,0.7); this.burst(n.x,n.gy-14,4,50,2,4,10,0.5,9); }); }
      if(t>0.7&&t<1.7) this.rate('em',30,d,()=>this._near(82).forEach(e=>{ if(R()<0.4) this.puff(e.o.x+(R()-.5)*14,FY-4-R()*12,(R()-.5)*10,-(10+R()*22),1.2+R()*1.4,0.6,-8,'f',9); })); }
    // ===== 7 เงากลืนกาย (บัฟ) =====
    _uVeil(dt,d,t){ const R=this.r, q=clamp(t/0.4)*(this.stopAt!==null?clamp(1-(t-this.stopAt)/0.4):1);
      this.aura(d,70*q,this.offset.x,this.offset.y,34,3,'m'); this.aura(d,50*q,this.offset.x,this.offset.y,40,9,'f');
      this.rate('rs',30*q,d,()=>{ const a=R()*6.2832, rr=12+R()*22; this.puff(CX+Math.cos(a)*rr,FY-2+Math.sin(a)*rr*0.3,0,-(24+R()*40),1.2+R()*1.4,0.8+R()*0.5,-6,'f',R()<0.6?9:1); });
      this.rate('gl',3*q,d,()=>{ const h=this.hand(); this.sparks(h[0],h[1],3,50,10,0); this.flares.push({x:h[0],y:h[1],life:0.18,age:0,L:9,pal:2,cross:true}); });
      const cyc=Math.floor(t/1.1); if(cyc>=0&&this.once('st'+cyc,cyc*1.1+0.01)&&q>0.4){ this._blink={t0:t}; this.ring(CX,FY-2,4,56,0.3,0.7,3,3); this.ring(CX,FY-2,3,38,0.3,0.55,2,1); this.smoke(CX,FY-30,12,60,3,6,14,0.7); this.shAmp=Math.max(this.shAmp,1.2); this._flash(0.12,0,0); } }
    // ===== วาด =====
    _px(ctx,x,y,pi,i,a){ ctx.fillStyle=fs(pi,i,a); ctx.fillRect(Math.round(x),Math.round(y),1,1); }
    _disc(ctx,x,y,r,q,a,pi){ x=Math.round(x); y=Math.round(y); const Rr=Math.ceil(r); for(let dy=-Rr;dy<=Rr;dy++)for(let dx=-Rr;dx<=Rr;dx++){ const dd=Math.sqrt(dx*dx+dy*dy); if(dd>r) continue; const tt=clamp(q*0.9+dd/r*0.5); ctx.fillStyle=fs(pi,1+((tt*4.4)|0),a); ctx.fillRect(x+dx,y+dy,1,1); } }
    _line(ctx,x0,y0,x1,y1,pi,i,a){ const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0))|0; for(let k=0;k<=n;k++){ const q=n?k/n:0; this._px(ctx,x0+(x1-x0)*q,y0+(y1-y0)*q,pi,i,a); } }
    _glow(ctx,x,y,r,a,pi){ const P=PAL[pi], g=ctx.createRadialGradient(x,y,0,x,y,r); g.addColorStop(0,`rgba(${P[1][0]},${P[1][1]},${P[1][2]},${a})`); g.addColorStop(0.5,`rgba(${P[3][0]},${P[3][1]},${P[3][2]},${a*0.45})`); g.addColorStop(1,`rgba(${P[4][0]},${P[4][1]},${P[4][2]},0)`); ctx.fillStyle=g; ctx.fillRect(x-r,y-r,r*2,r*2); }
    _tinted(sprite,col){ if(!this._tint){ this._tint=document.createElement('canvas'); this._tint.width=this._tint.height=64; } const tc=this._tint.getContext('2d'); tc.globalCompositeOperation='source-over'; tc.clearRect(0,0,64,64); tc.drawImage(sprite,0,0); tc.globalCompositeOperation='source-in'; tc.fillStyle=col; tc.fillRect(0,0,64,64); return this._tint; }
    _ghost(ctx,sprite,dx,dy,al,col){ if(!sprite||al<=0.01) return; const tc=this._tinted(sprite,col); ctx.save(); ctx.globalAlpha=al; ctx.drawImage(tc,Math.round(CX-CELL/2+dx),Math.round(SY+dy)); ctx.restore(); }
    _clone(ctx,sprite,cx,dy,flip,al,col){ if(!sprite||al<=0.01) return; const tc=this._tinted(sprite,col); ctx.save(); ctx.globalAlpha=al; if(flip){ ctx.translate(Math.round(cx),0); ctx.scale(-1,1); ctx.drawImage(tc,-32,Math.round(SY+dy)); } else ctx.drawImage(tc,Math.round(cx-32),Math.round(SY+dy)); ctx.restore(); }
    _dark(ctx,a,rgb='18,6,40'){ if(a<=0) return; if(this.hostScreenFx){ this.screenFx.skyDim=Math.max(this.screenFx.skyDim,a); } else { ctx.fillStyle=`rgba(${rgb},${a})`; ctx.fillRect(-8,-8,this.W+16,FY+8); } }
    _ell(ctx,cx,cy,rx,ry,col){ ctx.fillStyle=col; for(let dy=-Math.round(ry);dy<=ry;dy++){ const w=Math.round(rx*Math.sqrt(Math.max(0,1-(dy*dy)/(ry*ry+0.01)))); ctx.fillRect(Math.round(cx-w),Math.round(cy+dy),w*2+1,1); } }
    _pool(ctx,x,rx,a){ if(a<=0.01||rx<1) return; this._ell(ctx,x,FY-1,rx,rx*0.28,`rgba(16,5,36,${0.85*a})`); this._ell(ctx,x,FY-1,rx*0.62,rx*0.17,`rgba(50,18,96,${0.7*a})`); this._wring(ctx,x,FY-1,rx,rx*0.28,this.t*2.4,a*0.9,0,3,0.5,0); }
    // วงเงา/ลม: ดาวหางโค้งวิ่งรอบวงรี · half −1 = ครึ่งหลัง · 1 = ครึ่งหน้า · 0 = ทั้งหมด
    _wring(ctx,cx,cy,rx,ry,spin,a,pi,comets=3,tail=0.5,half=0){ if(a<=0.01||rx<1) return; const N=Math.max(28,Math.round((rx+ry)*3));
      for(let i=0;i<N;i++){ const an=i/N*6.2832, s=Math.sin(an); if(half===-1&&s>=0) continue; if(half===1&&s<0) continue; let ph=((spin-an)/6.2832*comets)%1; if(ph<0) ph+=1; if(ph>tail) continue;
        const b=1-ph/tail, dep=s<0?0.55:1, idx=b>0.8?0:(b>0.55?1:(b>0.3?2:3)), hd=b>0.88, x=cx+Math.cos(an)*rx, y=cy+s*ry;
        this._px(ctx,x,y,hd?2:pi,hd?0:idx,a*dep*(0.35+0.65*b)); this._px(ctx,x,y+1,pi,Math.min(5,idx+1),a*dep*0.6*(0.35+0.65*b)); } }
    // ใบมีดบาง (ขาวม่วงกลาง-ม่วง-ขอบเขียว) ปลายแหลมที่ (x1,y1)
    _bl(ctx,x0,y0,x1,y1,w,a){ const dx=x1-x0, dy=y1-y0, L=Math.hypot(dx,dy)||1, nx=-dy/L, ny=dx/L, n=Math.max(3,L|0);
      for(let i=0;i<=n;i++){ const u=i/n, th=w*Math.pow(Math.sin(Math.PI*(0.1+0.9*u)),0.6)*(1-u*0.25); for(let k=-Math.ceil(th);k<=th;k++){ const kk=Math.abs(k)/(th+0.01), pal=kk<0.3?2:(kk<0.65?0:1), idx=kk<0.3?0:(kk<0.65?2:2); this._px(ctx,x0+dx*u+nx*k,y0+dy*u+ny*k,pal,idx,a*(kk>0.85?0.7:1)); } } }
    // รอยฟันโค้งเรียว: ขาวม่วง → ม่วง/แดง(cp) → เงา
    _wslash(ctx,P0,P1,P2,head,tail,w,a,cp=0){ if(head<=tail||a<=0.01) return; const len=Math.hypot(P2[0]-P0[0],P2[1]-P0[1])*1.15, n=Math.max(10,(len/1.1)|0), i0=Math.floor(tail*n), i1=Math.floor(head*n);
      for(let i=i0;i<=i1;i++){ const q=i/n, p=this._bz(P0,P1,P2,q), p2=this._bz(P0,P1,P2,Math.min(1,q+0.02)), tx=p2[0]-p[0], ty=p2[1]-p[1], tl=Math.hypot(tx,ty)||1, nx=-ty/tl, ny=tx/tl, age=clamp((q-tail)/Math.max(0.05,head-tail)), th=w*Math.pow(Math.sin(Math.PI*clamp(q)),0.7)*(0.3+0.7*age);
        for(let k=-Math.ceil(th);k<=th;k++){ const kk=Math.abs(k)/(th+0.01), pal=kk<0.28?2:(kk<0.6?cp:(kk<0.88?cp:3)), idx=kk<0.28?0:(kk<0.6?(cp===4?1:2):(kk<0.88?3:2)); this._px(ctx,p[0]+nx*k,p[1]+ny*k,pal,idx,a*(0.35+0.65*age)*(kk>0.85?0.7:1)); } } }
    _phImg(ctx,img,cx,bottom,a,sc=1,add=0.12){ if(!img||a<=0.01) return; const w=Math.round(img.width*sc), h=Math.round(img.height*sc), x=Math.round(cx-w/2), y=Math.round(bottom-h); ctx.save(); ctx.imageSmoothingEnabled=false; ctx.globalAlpha=a; ctx.drawImage(img,x,y,w,h); if(add>0){ ctx.globalCompositeOperation='lighter'; ctx.globalAlpha=add*a; ctx.drawImage(img,x,y,w,h); } ctx.restore(); }
    // หัวนาคา: งูเรียว มีเขา/ยอดหัวสองข้าง ตาเขียวเรืองแสง · open = อ้าปาก (0..1)
    _nagaHead(ctx,x,y,tx,ty,sc,a,open,pal=0){ const nx=-ty, ny=tx, L=(p,q)=>[x+(tx*p+nx*q)*sc, y+(ty*p+ny*q)*sc];
      for(let p=-3;p<=8.01;p+=0.6){ const wd=p<0?2.2+p*0.25:(p<5?2.4-(p/5)*0.9:1.5*(1-(p-5)/3.2)); if(wd<=0) continue; for(let q=-wd;q<=wd+0.01;q+=0.6){ let qq=q; if(open>0&&q>0.3&&p>1) qq=q+open*(p/8)*3.2; const P=L(p,qq), dd=q<-wd*0.3?1:(q<wd*0.4?2:3), edge=Math.abs(q)>wd*0.85; this._px(ctx,P[0],P[1],edge?3:pal,edge?2:dd,a); } }
      const e=L(2.4,-1.0); this._px(ctx,e[0],e[1],1,0,a); this._px(ctx,e[0]+tx*0.8,e[1]+ty*0.8,1,1,a*0.8);
      for(const sg of [-1,1]){ const h0=L(-1,sg*2.0), h1=L(-5,sg*4.2); this._line(ctx,h0[0],h0[1],h1[0],h1[1],2,1,a*0.9); }
      if(open>0.3){ for(const f of [4.2,5.6]){ const fp=L(f,0.8+open*1.6); this._px(ctx,fp[0],fp[1],2,0,a); } }
      if(open>0.15){ const t0=L(8,0.4+open*1.2), t1=L(11,0.4+open*1.6); this._line(ctx,t0[0],t0[1],t1[0],t1[1],4,1,a*0.8); } }
    // งูเงา: F(q)→[x,y,z?] · เกล็ดเหลี่ยม แถบเขียวเรืองบนหลัง ท้องขาวม่วง ขอบเข้ม
    _snake(ctx,F,head,tail,w,a,o={}){ if(head<=tail||a<=0.01) return; const pal=o.pal||0, wv=o.wv||0, ph=o.ph||0, half=o.half||0;
      let le=0, pp=F(tail); for(let j=1;j<=12;j++){ const pn=F(lerp(tail,head,j/12)); le+=Math.hypot(pn[0]-pp[0],pn[1]-pp[1]); pp=pn; } const n=Math.max(8,Math.ceil(le*1.1)), P=[];
      for(let i=0;i<=n;i++){ const u=i/n, q=lerp(tail,head,u), p=F(q), pa=F(Math.min(1,q+0.012)), pb=F(Math.max(0,q-0.012)); let tx=pa[0]-pb[0], ty=pa[1]-pb[1]; const tl=Math.hypot(tx,ty)||1; tx/=tl; ty/=tl; const off=wv*Math.sin(q*20+ph)*Math.min(1,u*4);
        P.push({x:p[0]-ty*off,y:p[1]+tx*off,tx,ty,th:w*(0.16+0.84*Math.pow(Math.sin(Math.PI*0.5*Math.min(1,u*1.2)),0.8)),z:p[2]===undefined?1:p[2]}); }
      for(let i=0;i<=n;i++){ const s0=P[i]; if(half===-1&&s0.z>=0) continue; if(half===1&&s0.z<0) continue; const th=s0.th, nx=-s0.ty, ny=s0.tx, dim=s0.z<0?0.6:1;
        for(let k=-Math.ceil(th);k<=Math.ceil(th);k++){ const s=k/(th+0.01); if(Math.abs(s)>1.02) continue; let pq=pal, idx=s<-0.55?1:(s<-0.1?2:(s<0.4?3:4)); if(((i>>1)+(k&1))%3===0) idx=Math.min(5,idx+1);
          if(Math.abs(s+0.4)<0.2&&th>1.5&&(i%3!==2)){ pq=1; idx=1+((i>>2)&1); } else if(s>0.7&&th>2){ pq=2; idx=3; } if(Math.abs(s)>0.86){ pq=3; idx=2; }
          this._px(ctx,s0.x+nx*k,s0.y+ny*k,pq,idx,a*dim); } }
      if(o.hd){ const e=P[n]; let tx=e.tx, ty=e.ty; if(o.hdir){ const hl=Math.hypot(o.hdir[0],o.hdir[1])||1; tx=o.hdir[0]/hl; ty=o.hdir[1]/hl; } if(!(half===-1&&e.z>=0)&&!(half===1&&e.z<0)) this._nagaHead(ctx,e.x,e.y,tx,ty,o.hd,a*(e.z<0?0.6:1),o.open||0,pal); } }
    // นาคาเงาตัวใหญ่ (fallback เมื่อไม่มี nagaImg): ลำตัวโค้งตั้งขึ้น ใบพังพานแผ่ หัวหันขวา
    _naga(ctx,x0,sc,a,t){ if(a<=0.01) return; const top=FY-104*sc, base=FY+4, cr=24*sc, thE=Math.PI*3.2+0.5, xE=Math.cos(thE)*cr*0.75, yE=base-18*sc+Math.sin(thE)*5*sc;
      const F=q=>{ if(q<0.42){ const u=q/0.42, th=u*Math.PI*3.2+0.5, r=cr*(1-0.25*u); return [x0+Math.cos(th)*r,base-u*18*sc+Math.sin(th)*5*sc,Math.sin(th)]; } const u=(q-0.42)/0.58; return [x0+xE*(1-Math.min(1,u*3))+Math.sin(u*Math.PI*1.7+t*1.2)*13*sc*Math.min(1,u*2.2),yE-u*(yE-top),1]; }, H=F(1);
      ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,H[0]-6,H[1]+12,40*sc,0.22*a,0); this._glow(ctx,x0,FY-30*sc,34*sc,0.16*a,0); ctx.restore();
      this._ell(ctx,H[0]-6,H[1]+9*sc,21*sc,17*sc,`rgba(40,16,84,${0.92*a})`); this._ell(ctx,H[0]-6,H[1]+9*sc,17*sc,13.5*sc,`rgba(104,52,176,${0.88*a})`); this._ell(ctx,H[0]-7,H[1]+10*sc,10*sc,8.5*sc,`rgba(166,100,236,${0.85*a})`);
      for(const sg of [-1,1]){ this._line(ctx,H[0]-6,H[1]+3,H[0]-6+sg*12*sc,H[1]+20*sc,1,1,a*0.9); this._line(ctx,H[0]-6,H[1]+3,H[0]-6+sg*6*sc,H[1]+20*sc,1,2,a*0.7); this._line(ctx,H[0]-6+sg*3*sc,H[1]+8*sc,H[0]-6+sg*13*sc,H[1]+10*sc,2,1,a*0.6); }
      this._snake(ctx,F,1,0,9.5*sc,a,{hd:3.0*sc,hdir:[1,0.15],open:0.35}); ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,H[0]+6*sc,H[1]-1.5*sc,7*sc,0.7*a,1); ctx.restore(); }
    _dropIcon(ctx,x,y,a,pal){ x=Math.round(x); y=Math.round(y); const W=[0,0,1,1,2,2,2,1]; for(let r=0;r<8;r++){ for(let k=-W[r];k<=W[r];k++){ const edge=Math.abs(k)===W[r]||r===7||r===0; this._px(ctx,x+k,y+r,pal,edge?2:1,a); } } this._px(ctx,x-1,y+5,pal===4?2:2,0,a); }
    _chev(ctx,x,y,a,age){ for(let j=0;j<2;j++){ const y0=y+j*5+((age*10)%5)*0.6; this._line(ctx,x-4,y0,x,y0+3,0,j?2:1,a*(j?0.7:1)); this._line(ctx,x,y0+3,x+4,y0,0,j?2:1,a*(j?0.7:1)); } }
    _shield2(ctx,x,y,a,age){ x=Math.round(x); y=Math.round(y); const sh=Math.sin(age*20)>0.8?1:0; for(let r=0;r<15;r++){ const w=r<9?7:Math.max(1,7-(r-8)); for(let k=-w;k<=w;k++){ const e=Math.abs(k)===w||r===0||r===14; this._px(ctx,x+k,y+r,e?0:3,e?1:(k<0?2:3),a); } }
      this._line(ctx,x-2,y+1,x+1,y+6,1,0,a); this._line(ctx,x+1,y+6,x-1,y+9,1,0,a); this._line(ctx,x+1,y+6,x+4,y+8,1,0,a); this._line(ctx,x,y-7+sh,x,y-1+sh,0,1,a); this._line(ctx,x-3,y-4+sh,x,y-1+sh,0,1,a); this._line(ctx,x+3,y-4+sh,x,y-1+sh,0,1,a); }
    _needle(ctx,x,tipY,len,a,glow){ this._bl(ctx,x,tipY-len,x,tipY,1.9,a); this._line(ctx,x-4,tipY-len,x+4,tipY-len,0,1,a); this._line(ctx,x-4,tipY-len-1,x+4,tipY-len-1,2,1,a*0.8); this._line(ctx,x,tipY-len-2,x,tipY-len-6,3,1,a*0.9); this._px(ctx,x,tipY-len-7,1,0,a);
      if(glow){ ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,x,tipY-len*0.5,12,0.3*a,0); ctx.restore(); } }
    _serpents(ctx,half){ const t=this.t; if(t<0.3||t>2.0) return; const hd=eo(clamp((t-0.3)/0.5)), tl=clamp((t-0.38)/0.5)*0.55, a=clamp(1-(t-1.7)/0.25); if(a<=0) return;
      for(let k=0;k<8;k++){ const s=Math.sin(k*Math.PI/4); if(half===-1?(s>=-0.01):(s<-0.01)) continue; const open=(t>0.9&&t<1.55)?0.5+0.5*Math.sin(t*12+k):0.2;
        this._snake(ctx,this._octaF(k,t),Math.max(0.02,hd),Math.max(0,Math.min(tl,hd-0.05)),3.8,a,{wv:1.7,ph:t*14+k,hd:0.95,open,pal:k%2?0:0}); } }
    drawBack(ctx,sprite){
      if(!this.running) return; const t=this.t, sk=this.skill; this.screenFx.desat=0; this.screenFx.dim=0; this.screenFx.skyDim=0;
      if(sk==='octa') this._dark(ctx,0.58*clamp(t/0.15)*clamp((3.0-t)/0.35),'18,6,40');
      else if(sk==='shadow') this._dark(ctx,0.34*clamp((t-0.06)/0.1)*clamp((1.0-t)/0.2),'20,8,44');
      else if(sk==='pin') this._dark(ctx,0.22*clamp(t/0.15)*clamp((1.9-t)/0.3),'22,10,48');
      else this._dark(ctx,0.13*clamp(t/0.08)*clamp((0.9-t)/0.3)*(sk==='veil'?0:1),'22,10,48');
      for(const c of this.cracks){ const age=t-c.t0; if(age<0) continue; const grow=clamp(age/0.3), cool=clamp(age/1.8), n=Math.max(1,(c.pts.length*grow)|0);
        for(let i=0;i<n-1;i++){ const a=c.pts[i],b=c.pts[i+1]; this._line(ctx,a[0],a[1]+1,b[0],b[1]+1,3,4,(1-cool*0.5)*0.9); this._line(ctx,a[0],a[1],b[0],b[1],c.pal,cool<0.25?1:(cool<0.6?2:3),1-cool*0.7); } }
      if(sk==='bleed'&&this._wound){ const age=t-this._wound.t0, rx=Math.min(1,age/0.9)*20, a=clamp(1-(age-1.3)/0.5); if(a>0) this._ell(ctx,this.TX,FY-1,rx,rx*0.28,`rgba(100,8,24,${0.6*a})`); }
      if(sk==='shadow'){ const pa=clamp(1-Math.abs(t-0.14)/0.1); this._pool(ctx,CX,34*pa,pa); const ca=clamp((t-0.38)/0.06)*(t<0.85?1:clamp(1-(t-0.85)/0.1)), bx=this.TX+30;
        this._pool(ctx,bx,38*clamp(1-Math.abs(t-0.4)/0.12),clamp(1-Math.abs(t-0.4)/0.12)); this._pool(ctx,bx,38*clamp(1-Math.abs(t-0.88)/0.1),clamp(1-Math.abs(t-0.88)/0.1)); 
        if(ca>0){ for(const [dx,dy] of [[-1,0],[1,0],[0,-1]]) this._clone(ctx,sprite,bx+dx,dy,true,0.45*ca,'rgb(120,230,110)'); this._clone(ctx,sprite,bx,0,true,0.95*ca,'rgb(30,12,58)'); } }
      if(sk==='octa'){ const pa=clamp(t/0.3)*(t<2.3?1:clamp(1-(t-2.3)/0.4));
        if(this.nagaImg) this._phImg(ctx,this.nagaImg,CX-32,FY+8+(1-clamp(t/0.4))*30,pa*0.9,1,0.12); else this._naga(ctx,CX-34,0.95,pa*0.88,t);
        const q=clamp(t/0.3)*(t<2.0?1:clamp(1-(t-2.0)/0.4)); this._pool(ctx,CX,44*q,q); this._serpents(ctx,-1); }
      if(sk==='slow'){ const e=clamp((t-0.03)/0.32), fade=clamp((0.5-t)/0.15); if(t>0.03&&fade>0){ const sp=Math.PI+e*6.2832; this._wring(ctx,CX,FY-34,74,22,sp,fade,3,1,0.62,-1); this._wring(ctx,CX,FY-34,74,22,sp,fade,0,1,0.3,-1); } }
      if(sk==='pin'){ const q=clamp((t-0.5)/0.3)*clamp((1.6-t)/0.35); if(q>0){ this._wring(ctx,this.TX,FY-2,54*q+2,15*q,t*0.8,0.9*q,0,5,0.5,0); this._wring(ctx,this.TX,FY-2,36*q+2,10*q,-t*1.2,0.9*q,1,3,0.5,0); ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,this.TX,FY-4,60*q,0.2*q,0); ctx.restore(); }
        for(const n of this.nd) if(n.enemy!==undefined&&t>n.land-0.3){ const fa=clamp(1-(t-1.8)/0.2); this._ell(ctx,n.x,FY-1,13,3.5,`rgba(10,3,24,${0.75*fa*clamp((t-n.land+0.3)/0.2)})`); } }
      if(sk==='veil'){ const q=clamp(t/0.4)*(this.stopAt!==null?clamp(1-(t-this.stopAt)/0.4):1), pu=0.5+0.5*Math.sin(t*4), ox=this.offset.x, oy=this.offset.y;
        if(q>0.01){ if(this.nagaImg) this._phImg(ctx,this.nagaImg,CX-30,FY+6,q*0.3,0.8,0.2); else this._naga(ctx,CX-30,0.62,q*(0.26+0.1*pu),t);
          this._pool(ctx,CX,30*q,q*0.9); this._coil(ctx,-1,q);
          for(let k=1;k<=3;k++) this._ghost(ctx,sprite,ox-k*4,oy,q*0.2*(1-k/4)*(0.7+0.3*pu),'rgb(120,60,190)');
          if(this._blink){ const age=t-this._blink.t0; if(age<0.32){ const bq=age/0.32; this._clone(ctx,sprite,CX+ox-4-14*eo(bq),oy,false,0.55*(1-bq),'rgb(24,10,50)'); this._clone(ctx,sprite,CX+ox-4-14*eo(bq),oy-1,false,0.3*(1-bq),'rgb(140,240,120)'); } }
          for(const [dx,dy] of [[-1,0],[1,0],[0,-1]]) this._ghost(ctx,sprite,ox+dx,oy+dy,q*(0.3+0.2*pu),'rgb(150,80,230)'); this._ghost(ctx,sprite,ox,oy-1,q*0.14*pu,'rgb(150,255,130)');
          ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,CX,FY-26,36,0.22*q*(0.7+0.3*pu),0); ctx.restore(); } } }
    _coil(ctx,half,q){ const t=this.t, ox=CX+this.offset.x, F=u=>{ const th=t*2.4+u*7.5; return [ox+Math.cos(th)*(20+3*Math.sin(u*5+t)),FY-6-u*60,Math.sin(th)]; }, hp=0.8+0.16*Math.sin(t*1.3); this._snake(ctx,F,hp,hp-0.7,3.6,q*1.0,{half,hd:1.1,wv:0.6,ph:t*6}); }
    draw(ctx,sprite){
      if(!this.running) return; const t=this.t, sk=this.skill;
      for(const rg of this.rings){ if(rg.age<0) continue; const q=rg.age/rg.life, rad=rg.rad+(rg.rad2-rg.rad)*eo(q), a=(1-q)*clamp(q*7); for(let th=0;th<rg.th;th++){ const rr=rad-th, n=Math.max(24,Math.round(rr*2.4)); for(let i=0;i<n;i++){ const an=i/n*6.2832; this._px(ctx,rg.x+Math.cos(an)*rr,rg.y+Math.sin(an)*rr*rg.sq,rg.pal,th===0?(q<0.4?0:1):(q<0.5?3:4),a*(th===0?1:0.8)); } } }
      if(sk==='venom'){ const P=this._vpath(), F=q=>this._bz(P[0],P[1],P[2],q), hd=eo(clamp((t-0.05)/0.14)), tl=clamp((t-0.12)/0.2), fa=clamp(1-(t-0.36)/0.2);
        if(hd>0.02&&fa>0&&hd>tl){ this._snake(ctx,F,hd,Math.min(tl,hd-0.04),5.4,fa,{wv:2.8,ph:t*20,hd:1.6,open:hd>=0.98?1:0.25}); if(hd<1){ const p=F(hd); ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,p[0],p[1],13,0.5,1); ctx.restore(); } }
        if(t>0.05&&t<0.3) this._wslash(ctx,P[0],P[1],P[2],clamp((t-0.05)/0.12),clamp((t-0.1)/0.15),2.4,clamp(1-(t-0.2)/0.1),0);
        if(this._cut){ const age=t-this._cut.t0, a=clamp(1-(age-0.1)/0.3); if(a>0){ ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,this.TX,this.TY,32*(1-age*0.8),0.5*a,1); ctx.restore(); } } }
      if(sk==='bleed'){ for(let i=0;i<2;i++){ const t0=0.04+i*0.07, s=i?-1:1, r=34, x=this.TX, y=this.TY, P=[[x-s*r,y-r*0.95],[x+s*2,y-r*0.2],[x+s*r,y+r*0.9]]; if(t>t0&&t<t0+0.5){ const head=clamp((t-t0)/0.12), tail=clamp((t-t0-0.08)/0.3), a=clamp(1-(t-t0-0.2)/0.3); this._wslash(ctx,P[0],P[1],P[2],head,tail,3.6,a,4);
            if(head<1){ const p=this._bz(P[0],P[1],P[2],head); ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,p[0],p[1],12,0.5,0); ctx.restore(); } } }
        if(this._wound){ const age=t-this._wound.t0, a=clamp(age/0.08)*clamp((1.75-t)/0.35)*(0.65+0.35*Math.sin(t*9)); if(a>0){ for(let j=-1;j<=1;j++){ const xa=this.TX-16+j*10, ya=this.TY-18, xb=this.TX+8+j*10, yb=this.TY+16; this._line(ctx,xa,ya,xb,yb,4,2,a); this._line(ctx,xa+1,ya,xb+1,yb,4,1,a*0.7); this._line(ctx,xa-1,ya,xb-1,yb,3,2,a*0.7); } ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,this.TX,this.TY,26,0.22*a,4); ctx.restore(); } } }
      if(sk==='shadow'&&this._cut){ const age=t-this._cut.t0, x=this.TX, y=this.TY, a=clamp(1-(age-0.14)/0.3); if(a>0){ this._wslash(ctx,[x+56,y-36],[x+6,y+6],[x-56,y+38],clamp(age/0.07),clamp((age-0.06)/0.28),9,a,0); this._wslash(ctx,[x+44,y-44],[x+8,y-6],[x-40,y+22],clamp(age/0.07),clamp((age-0.07)/0.25),4.5,a*0.9,1);
          ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,x,y,38*(1-age*0.6),0.6*a,2); ctx.restore(); } }
      if(sk==='octa'){ this._serpents(ctx,1); const q=clamp(t/0.3)*(t<2.0?1:clamp(1-(t-2.0)/0.4)); if(q>0){ this._wring(ctx,CX,FY-2,44*q+3,12*q,t*1.6,0.8*q,0,3,0.5,1); this._wring(ctx,CX,FY-2,26*q+2,7*q,-t*2.2,0.8*q,1,3,0.5,1); } }
      if(sk==='slow'){ const e=clamp((t-0.03)/0.32), fade=clamp((0.5-t)/0.15); if(t>0.03&&fade>0){ const sp=Math.PI+e*6.2832, cy=FY-34;
          this._wring(ctx,CX,cy,74,22,sp,fade,3,1,0.62,1); this._wring(ctx,CX,cy,74,22,sp,fade,0,1,0.3,1);
          const hx=CX+Math.cos(sp)*74, hy=cy+Math.sin(sp)*22, tx=CX+Math.cos(sp-0.3)*74, ty=cy+Math.sin(sp-0.3)*22; if(Math.sin(sp)>=0){ this._bl(ctx,tx,ty,hx,hy,2.6,fade); ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,hx,hy,15,0.5*fade,1); ctx.restore(); } } }
      if(sk==='pin'){ for(const n of this.nd){ const pre=n.land-t, fade=clamp(1-(t-1.75)/0.3); if(fade<=0) continue; if(pre>0&&pre<0.35){ const qq=1-pre/0.35, ty=lerp(-34,n.gy,ei(clamp(qq))); this._line(ctx,n.x,ty-28,n.x,ty-58,3,3,0.4); this._needle(ctx,n.x,ty,26,1,true); } else if(pre<=0){ const pu=0.6+0.4*Math.sin(t*14+n.seed); this._needle(ctx,n.x,n.gy+2,24,fade,false); ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,n.x,n.gy-12,13,0.28*pu*fade,0); ctx.restore(); } }
        const lq=clamp((t-0.5)/0.2)*clamp((1.65-t)/0.3); if(lq>0){ const ring=this.nd.filter(n=>n.ring); for(let k=0;k<ring.length;k++){ const a=ring[k], b=ring[(k+1)%ring.length], c2=ring[(k+3)%ring.length]; this._line(ctx,a.x,a.gy-3,b.x,b.gy-3,k%2?1:0,k%2?1:2,0.7*lq); this._line(ctx,a.x,a.gy-3,c2.x,c2.gy-3,0,3,0.35*lq); }
          for(const e of this.nd.filter(n=>n.enemy!==undefined)){ ring.forEach((r,k)=>{ if(k%2===0) this._line(ctx,r.x,r.gy-3,e.x,e.gy-3,1,2,0.45*lq); }); } } }
      if(sk==='veil'){ const q=clamp(t/0.4)*(this.stopAt!==null?clamp(1-(t-this.stopAt)/0.4):1); if(q>0.01){ this._coil(ctx,1,q); this._wring(ctx,CX,FY-2,28*q+3,9,t*1.5,0.9*q,0,3,0.5,1); this._wring(ctx,CX,FY-2,17*q+2,5,t*2.3,0.9*q,1,3,0.5,1); } }
      for(const m of this.marks){ const age=t-m.t0; if(age<0.08) continue; const dur=m.type==='poison'?(m.n===3?2.4:1.4):(m.type==='blood'?1.7:(m.type==='pin'?1.1:1.2)); if(age>dur) continue; const a=clamp((age-0.08)/0.15)*clamp((dur-age)/0.3), x=m.x, y=m.y-34+Math.sin(age*6)*1.5;
        if(m.type==='poison'){ for(let k=0;k<m.n;k++) this._dropIcon(ctx,x+(k-(m.n-1)/2)*9,y,a,1); }
        else if(m.type==='blood') this._dropIcon(ctx,x,y,a,4);
        else if(m.type==='slow'){ this._chev(ctx,x,y-4,a,age); this._wring(ctx,x,FY-2,16,5,age*3,a*0.8,0,2,0.55,0); }
        else if(m.type==='pin'){ this._shield2(ctx,x,y-8,a,age); this._chev(ctx,x,y+12,a*0.9,age); this._wring(ctx,x,FY-2,16,5,age*3,a*0.8,0,2,0.55,0); } }
      for(const s of this.sl){ const age=t-s.t0; if(age<0||age>0.4) continue; const c=Math.cos(s.ph), sn=Math.sin(s.ph), r=s.r||32; this._wslash(ctx,[s.x-c*r,s.y-sn*r],[s.x-sn*5,s.y+c*5],[s.x+c*r,s.y+sn*r],clamp(age/0.07),clamp((age-0.07)/0.25),3.6,clamp(1-(age-0.14)/0.26),s.cp||0); }
      for(const f of this.flares){ const q=f.age/f.life, L=f.L*(0.4+q*0.9), a=(1-q); for(let k=0;k<8;k++){ const an=k*0.7854, len=L*(k%2?0.5:1); for(let s=2;s<len;s++){ this._px(ctx,f.x+Math.cos(an)*s,f.y+Math.sin(an)*s*0.9,f.pal,s<len*0.5?0:1,a*(1-s/len)); } }
        if(f.cross){ this._line(ctx,f.x-L*1.7,f.y,f.x+L*1.7,f.y,f.pal,0,a); this._line(ctx,f.x,f.y-L*1.1,f.x,f.y+L*1.1,f.pal,0,a); } }
      for(const p of this.parts){ if(p.k!=='m') continue; const q=p.age/p.life, a=Math.min(1,(1-q)*1.6)*0.6, r=Math.max(1,p.r*(0.7+q*0.7)); this._ell(ctx,p.x,p.y,r,r,`rgba(34,14,68,${a})`); this._ell(ctx,p.x-r*0.25,p.y-r*0.25,r*0.55,r*0.55,`rgba(76,36,128,${a*0.55})`); }
      ctx.save(); ctx.globalCompositeOperation='lighter';
      const nf=this.parts.reduce((n,p)=>n+(p.k==='f'),0), df=Math.min(1,150/Math.max(1,nf)); for(const p of this.parts){ if(p.k!=='f') continue; const q=p.age/p.life; this._disc(ctx,p.x,p.y,Math.max(0.6,p.r*Math.pow(1-q,0.6)),q,Math.min(1,(1-q)*1.5)*0.6*df,p.pal||0); }
      ctx.restore();
      for(const p of this.parts){ const q=p.age/p.life;
        if(p.k==='s'){ this._px(ctx,p.x,p.y,p.pal||0,q<0.4?0:(q<0.7?1:2),1-q); this._px(ctx,p.x-p.vx*0.02,p.y-p.vy*0.02,p.pal||0,2,0.7*(1-q)); }
        else if(p.k==='d'){ const cc=DCOL[p.col||0]; ctx.fillStyle=`rgba(${cc},${1-q*0.6})`; ctx.fillRect(Math.round(p.x),Math.round(p.y),p.r,p.r*(p.drip?2:1)); }
        else if(p.k==='a'){ const cc=p.col===3?'230,210,255':'160,90,226'; ctx.fillStyle=`rgba(${cc},${1-q*0.7})`; ctx.fillRect(Math.round(p.x),Math.round(p.y),p.r,p.r); this._px(ctx,p.x+1,p.y-1,2,0,(1-q)*0.8); }
        else if(p.k==='o'){ const a=Math.min(1,(1-q)*2)*Math.min(1,p.age*8), r=p.r*(q>0.88?1.5:1); for(let an=0;an<6.28;an+=0.785) this._px(ctx,p.x+Math.cos(an)*r,p.y+Math.sin(an)*r,1,q>0.88?0:1,a*(q>0.88?0.6:0.9)); this._px(ctx,p.x-r*0.4,p.y-r*0.4,1,0,a); this._px(ctx,p.x,p.y,1,3,a*0.3); } }
      if(this.flash>0&&!this.hostScreenFx){ ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.fillStyle=`rgba(${TINT[sk]},${0.24*Math.min(1,this.flash)})`; ctx.fillRect(-8,-8,this.W+16,this.H+16); ctx.restore(); }
    }
  }
  root.DualNagaVfx=DualNagaVfx; if(typeof module!=='undefined') module.exports={DualNagaVfx,TIPS};
})(typeof window!=='undefined'?window:globalThis);
