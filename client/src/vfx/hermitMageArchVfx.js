// HermitMageArchVfx "จอมเวทบริสุทธิ์ ม่วงทอง" — ฤาษีจอมเวท (mage_arch · สาย 1 · ชั้น 3) ชุดเวอร์สุดอลังการ (Canvas 2D พิกเซลอาร์ต · 1 หน่วย = 1 พิกเซลโลกเกม)
//   'orb'     a1 ลูกแก้วสุริยันจันทรา (ท่าหลัก Lv.60)  : ชาร์จลูกแก้วครึ่งสุริยะครึ่งจันทร์ ปล่อยโค้งหนักพุ่งใส่เป้า ระเบิดคราสทอง-เงิน
//   'wrath'   a2 สายฟ้าพิโรธ (ท่าหลัก Lv.80)            : ฟ้ามืดเมฆม่วงรวมตัว ฟ้าผ่าแตกกิ่งลงเป้าหมายเดียว ติดมึน (ดาวหมุนเหนือหัว)
//   'blade'   a3 ดาบเวทแยกฟ้า (ท่าหลัก Lv.100)         : ชาร์จวงเวท ดาบแสงยักษ์ก่อตัวเหนือหัว ฟันเฉียงแล้วฟ้าแตกเป็นรอยร้าวเปล่งแสง
//   'thunder' u1 มหาอัสนีบาต (ไม้ตาย Lv.140)            : วงเวทยักษ์บนฟ้า เตือน 3 ครั้ง แล้วเสาอสนีบาตขนาดยักษ์ผ่าลงเป้า พื้นแตกร้าวทั่ว
//   'seal'    t1 เวทผนึกเป้า (ทางเลือก Lv.70)          : ตราผนึกกระแทกใต้เป้า โซ่แสงรัดตัว ชะลอการเคลื่อนไหว (ลูกตาเวลาอนุภาคลอยช้าๆ)
//   'circle'  t2 วงเวทกวาดฟ้า (ทางเลือก Lv.110)         : วงเวทใหญ่ใต้เป้า ลำแสงกวาดรอบวงฟาดศัตรูหลายตัวเบาๆ จบด้วยเสาแสงระเบิด
//   'focus'   b1 สมาธิเวทสูงสุด (บัฟ Lv.120)            : ออร่าม่วงทองลุกจากตัว ลูกแก้วความคิดโคจร วงรูนที่เท้า · opts.loop=true ค้างจนสั่ง fx.stop()
// ออกแบบหันขวา (E) — ทิศซ้ายให้เกมกลับด้านทั้งฉาก · เอฟเฟ็กต์เป็นโค้ดทั้งหมด (ไม่ฝังลงสไปรต์) · ไม่มีรูปบุคคลศักดิ์สิทธิ์/เทพ
// ผืนผ้าใบ w×h (ค่าเริ่ม 192x112; ควรกว้างอย่างน้อย CX+reach+16) · ตัวละคร (เซลล์ 68) วางที่ (CX-34+offset.x, SY+offset.y) · CX=72 SY=33 เท้า y=88 · ท้องฟ้าคือ y 0..88
// opts: {targets:[{x,y}], tilePx(32), reach(7 ช่อง), hostScreenFx, w, h, loop, onHit:(e)=>{}}
//   targets = ศัตรูจริง x=พิกเซลข้างหน้า(+)/หลัง(−)ตัวละคร, y=ความสูงกลางตัวเหนือพื้น · เป้าหลัก = ตัวที่ใกล้สุดข้างหน้า
//   onHit({skill,index,x,y,power,t}) เรียกตรงจังหวะที่เอฟเฟกต์โดนเป้า → ให้เกมหักเลือด/เลขดาเมจตรงนี้ (index 0 = เป้าหลัก)
// ใช้: fx.start(); ทุกเฟรม: fx.update(dt,sprite); ctx.translate(fx.shake.x,fx.shake.y); fx.drawBack(ctx,sprite);
//   วาดตัวละคร (ตำแหน่ง + fx.offset, ท่า fx.poseKey()) แล้ว fx.draw(ctx,sprite) · hostScreenFx=true → อ่าน fx.screenFx {flash,tint,desat,dim,skyDim} ไปวาดทั้งจอเอง
(function (root) {
  const CX=72, SY=33, FY=88, W0=192, H0=112;
  const PAL=[
    [[255,255,235],[255,246,170],[255,214,80],[238,164,36],[176,98,22],[104,54,16]],      // 0 ทอง
    [[250,240,255],[222,190,255],[176,124,255],[128,72,220],[80,36,150],[40,16,84]],      // 1 ม่วง
    [[255,255,255],[214,242,255],[130,204,255],[70,146,255],[40,84,224],[20,34,128]],     // 2 ฟ้าสายฟ้า
    [[255,250,225],[255,222,130],[255,170,60],[240,110,30],[180,60,20],[100,28,14]],      // 3 สุริยะ (ส้ม)
    [[255,255,255],[230,240,255],[190,210,245],[140,160,225],[90,100,180],[44,48,110]] ]; // 4 จันทรา (เงินฟ้า)
  const DUR={orb:2.4,wrath:2.4,blade:3.0,thunder:3.6,seal:2.0,circle:2.8,focus:3.0};
  const NAME={orb:'ลูกแก้วสุริยันจันทรา',wrath:'สายฟ้าพิโรธ',blade:'ดาบเวทแยกฟ้า',thunder:'มหาอัสนีบาต',seal:'เวทผนึกเป้า',circle:'วงเวทกวาดฟ้า',focus:'สมาธิเวทสูงสุด (บัฟ)'};
  const HP={IDLE:[46,38],PREP:[52,36],LOW:[48,40],LOW2:[50,40],CAST:[60,36],CAST2:[57,38],RAISE:[53,38],RAISE2:[53,38],POINT:[58,33],POINT2:[59,33],THRUST:[64,41],THRUST2:[66,40],SWING:[46,12],SWING2:[57,34],THROW:[57,34],THROW2:[57,34]};
  const TINT={orb:'255,220,150',wrath:'200,190,255',blade:'255,244,210',thunder:'235,225,255',seal:'230,200,255',circle:'255,236,190',focus:'255,230,170'};
  // pal 8 = สลับทอง/ม่วง · pal 9 = สลับฟ้า/ขาว
  const mx=(R,p)=>p===8?(R()<0.5?0:1):p===9?(R()<0.5?2:4):p;
  function rng(seed){ let a=seed>>>0; return ()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)), eo=q=>1-Math.pow(1-q,3), ei=q=>q*q*q, lerp=(a,b,q)=>a+(b-a)*q;
  const STY=PAL.map(P=>P.map(c=>Array.from({length:9},(_,k)=>`rgba(${c[0]},${c[1]},${c[2]},${k/8})`)));
  const fs=(pi,i,a)=>STY[pi][Math.max(0,Math.min(5,i))][Math.max(0,Math.min(8,Math.round(a*8)))];
  class HermitMageArchVfx {
    constructor(skill='orb', seed=5, opts={}){ this.skill=skill; this.seed=seed; this.loop=!!opts.loop; this.running=false; this.shake={x:0,y:0}; this.offset={x:0,y:0}; this.spriteAlpha=1; this.onHit=opts.onHit||null;
      this.W=opts.w||W0; this.H=opts.h||H0; this.tilePx=opts.tilePx||32; this.reach=opts.reach||7*this.tilePx; this.hostScreenFx=!!opts.hostScreenFx;
      this.screenFx={flash:0,tint:'255,236,190',desat:0,dim:0,skyDim:0}; this.primaryFirst=!!opts.primaryFirst; this.setTargets(opts.targets); this.reset(); }
    setTargets(list){ let L=(list&&list.length?list:[{x:44,y:24}]).filter(t=>t.x>-24&&t.x<=this.reach); if(!L.length) L=[{x:Math.min(44,this.reach),y:24}];
      const fwd=L.filter(t=>t.x>=0).sort((a,b)=>a.x-b.x), back=L.filter(t=>t.x<0); const prim=(this.primaryFirst?L[0]:(fwd[0]||back[0])); const rest=L.filter(t=>t!==prim);
      this.prim=prim; this.TX=CX+prim.x; this.TY=FY-prim.y; this.others=rest.map(t=>({x:CX+t.x,y:FY-t.y})); }
    static get DURATION(){ return DUR; } static get NAMES(){ return NAME; } static get SIZE(){ return {w:W0,h:H0,cx:CX,sy:SY,cell:68}; }
    reset(){ this.r=rng(this.seed); this.t=0; this.parts=[]; this.fired={}; this.acc={}; this.flash=0; this.shAmp=0; this.hs=0; this.rings=[]; this.flares=[]; this.cracks=[]; this.hits=[]; this._edge=null; this.stopAt=null; this.bolts=[]; this.sw=0; }
    start(){ this.reset(); this.running=true; this._pose(); }
    stop(){ if(this.running&&this.stopAt===null) this.stopAt=this.t; }
    get active(){ return this.running; } get duration(){ return this.loop&&this.skill==='focus'?Infinity:DUR[this.skill]; }
    once(k,tt){ if(this.t>=tt&&!this.fired[k]){ this.fired[k]=1; return true;} return false; }
    rate(k,hz,dt,fn){ this.acc[k]=(this.acc[k]||0)+hz*dt; while(this.acc[k]>=1){ this.acc[k]-=1; fn(); } }
    _T(){ return [{x:this.TX,y:this.TY}].concat(this.others); }
    poseKey(){ const t=this.t, s=this.skill;
      if(s==='orb'){ if(t<0.1) return 'PREP'; if(t<0.92) return 'RAISE'; if(t<1.12) return 'THROW'; if(t<1.5) return 'THROW2'; }
      else if(s==='wrath'){ if(t<0.1) return 'PREP'; if(t<0.78) return 'RAISE'; if(t<1.2) return 'POINT'; if(t<1.6) return 'POINT2'; }
      else if(s==='blade'){ if(t<0.12) return 'PREP'; if(t<1.0) return 'RAISE'; if(t<1.15) return 'RAISE2'; if(t<1.3) return 'SWING'; if(t<1.75) return 'SWING2'; }
      else if(s==='thunder'){ if(t<0.1) return 'PREP'; if(t<1.4) return 'RAISE'; if(t<1.72) return 'RAISE2'; if(t<2.0) return 'THRUST'; if(t<2.5) return 'THRUST2'; }
      else if(s==='seal'){ if(t<0.1) return 'PREP'; if(t<0.5) return 'POINT'; if(t<0.9) return 'POINT2'; }
      else if(s==='circle'){ if(t<0.12) return 'LOW'; if(t<0.55) return 'CAST'; if(t<1.5) return 'RAISE2'; if(t<1.75) return 'THROW'; }
      else if(s==='focus'){ if(t<0.35) return 'RAISE2'; }
      return 'IDLE'; }
    _pose(){ const t=this.t, o=this.offset, s=this.skill; o.x=0; o.y=0; this.spriteAlpha=1;
      if(s==='thunder'){ if(t<1.72) o.y=-Math.round(Math.abs(Math.sin(t*4))*1.4); else if(t<2.0) o.x=Math.round(2*Math.min(1,(t-1.72)/0.08)); }
      else if(s==='blade'){ if(t>1.15&&t<1.4) o.x=Math.round(3*Math.min(1,(t-1.15)/0.1)); else if(t<1.0) o.y=-Math.round(Math.abs(Math.sin(t*5))*1.2); }
      else if(s==='orb'){ if(t>0.92&&t<1.3) o.x=-Math.round(2*Math.sin(Math.PI*clamp((t-0.92)/0.38))); }
      else if(s==='focus'||s==='circle') o.y=Math.round(Math.sin(t*3)*0.8); }
    hand(){ const m=(this.handM&&this.handM())||HP[this.poseKey()]||HP.IDLE;   // handM: ชุดพระ (classSprites/vfx/monkPoses.ts) มือตามเฟรมท่าพระ
    return [CX-34+m[0]+this.offset.x, SY+m[1]+this.offset.y]; }
    puff(x,y,vx,vy,r,life,g=-30,k='f',pal=0){ this.parts.push({x,y,vx,vy,r,life,age:0,g,k,pal:mx(this.r,pal)}); }
    burst(x,y,n,sp,r0=3,r1=6,up=0,life=0.6,pal=0){ const R=this.r; for(let i=0;i<n;i++){ const a=R()*6.2832, s=sp*(0.25+R()*0.85); this.puff(x+(R()-.5)*4,y+(R()-.5)*4,Math.cos(a)*s,Math.sin(a)*s*0.85-up,r0+R()*(r1-r0),life*(0.6+R()*0.8),-20,'f',mx(R,pal)); } }
    sparks(x,y,n,sp,up=20,pal=0){ const R=this.r; for(let i=0;i<n;i++){ const a=R()*6.2832, s=sp*(0.3+R()*0.9); this.parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-up,g:200,age:0,life:0.35+R()*0.5,k:'s',r:1,pal:mx(R,pal)}); } }
    debris(x,n,sp){ const R=this.r; for(let i=0;i<n;i++) this.parts.push({x:x+(R()-.5)*34,y:FY-2-R()*10,vx:(R()-.5)*sp,vy:-(50+R()*100),g:260,age:0,life:0.9+R()*0.6,k:'d',r:R()<0.4?2:1}); }
    glyphs(x,y,n,sp,pal=8){ const R=this.r; for(let i=0;i<n;i++) this.parts.push({x:x+(R()-.5)*14,y:y+(R()-.5)*10,vx:(R()-.5)*sp,vy:-(14+R()*sp*0.6),g:-6,age:0,life:0.9+R()*0.6,k:'g',pal:mx(R,pal),ph:R()*6}); }
    ring(x,y,rad,rad2,sq,life,th=2,pal=0){ this.rings.push({x,y,rad,rad2,sq,life,age:0,th,pal}); }
    aura(dt,hz,ox,oy,spd=24,pal=0){ const E=this._edge; if(!E||!E.length) return; const R=this.r; this.rate('aura',hz,dt,()=>{ const e=E[(R()*E.length)|0]; this.puff(CX-34+ox+e[0]+(R()-.5),SY+oy+e[1],(R()-.5)*8,-(spd*0.5+R()*spd),1.2+R()*1.6,0.45+R()*0.45,-30,'f',mx(R,pal)); }); }
    _hit(i,x,y,power){ const e={skill:this.skill,index:i,x:x-CX,y:FY-y,power,t:this.t}; this.hits.push(e); if(this.onHit) this.onHit(e); }
    _flash(a,hs=0,sh=0){ this.flash=Math.max(this.flash,a); this.hs=Math.max(this.hs,hs); this.shAmp=Math.max(this.shAmp,sh); }
    _crack(x0,dir,len,pal,t0,seed){ const cr=rng(seed||11); const pts=[[x0,FY-1]]; let px=x0, py=FY-1; for(let i=0;i<len/4;i++){ px+=4*dir; py+=(cr()-.5)*1.8; py=Math.max(FY-3,Math.min(FY+3,py)); pts.push([px,py]); } this.cracks.push({pts,t0,pal});
      for(let b=0;b<4;b++){ const k=3+((b*5+2)%(Math.max(4,pts.length-5))); if(!pts[k]) continue; let bx=pts[k][0], by=pts[k][1]; const bp=[[bx,by]]; const sg=b%2?1:-1; for(let s=0;s<6;s++){ bx+=dir*(2+cr()*2); by+=sg*(1+cr()*1.4); bp.push([bx,by]); } this.cracks.push({pts:bp,t0:t0+0.07,pal:b%2?0:pal}); } }
    _bigImpact(x,y,pal=8){ this.burst(x,y,48,130,2.5,6,10,0.7,pal); this.sparks(x,y,40,210,24,pal); this.debris(x,10,120);
      this.ring(x,y,3,52,1,0.42,3,0); this.ring(x,y,3,38,1,0.5,2,4); this.ring(x,FY-1,3,78,0.3,0.5,2,3);
      this.flares.push({x,y,life:0.34,age:0,L:42,pal:0,cross:true},{x,y,life:0.24,age:0,L:24,pal:2}); this.glyphs(x,y,12,60,8); }
    _smallImpact(x,y,pal=2){ this.burst(x,y,10,70,1.8,3.6,8,0.35,pal); this.sparks(x,y,10,110,14,pal); this.flares.push({x,y,life:0.14,age:0,L:13,pal:pal>=8?0:pal}); }
    // เส้นฟ้าผ่าซิกแซก
    _bolt(x0,y0,x1,y1,rn,amp,seg){ const L=Math.hypot(x1-x0,y1-y0)||1, n=Math.max(4,Math.round(L/seg)), nx=-(y1-y0)/L, ny=(x1-x0)/L, pts=[[x0,y0]];
      for(let i=1;i<n;i++){ const u=i/n, j=(rn()-.5)*2*amp*Math.pow(Math.sin(u*Math.PI),0.5); pts.push([x0+(x1-x0)*u+nx*j,y0+(y1-y0)*u+ny*j]); } pts.push([x1,y1]); return pts; }
    update(dt,sprite){
      if(!this.running) return;
      if(sprite&&!this._edge){ const id=sprite.getContext('2d').getImageData(0,0,68,68).data, A=(x,y)=>(x<0||y<0||x>67||y>67)?0:id[(y*68+x)*4+3]; this._edge=[]; for(let y=0;y<68;y++)for(let x=0;x<68;x++) if(A(x,y)>10&&(A(x-1,y)<10||A(x+1,y)<10||A(x,y-1)<10)) this._edge.push([x,y]); }
      let d=dt; if(this.hs>0){ this.hs-=dt; d=dt*0.05; }
      this.t+=d; const t=this.t; this._pose();
      this.flash=Math.max(0,this.flash-dt/(this.skill==='thunder'?0.5:0.22)); this.screenFx.flash=Math.min(1,this.flash); this.screenFx.tint=TINT[this.skill]; this.shAmp*=Math.pow(0.0008,dt); const sa=this.shAmp; this.shake.x=Math.round((this.r()-.5)*2*sa); this.shake.y=Math.round((this.r()-.5)*2*sa);
      for(const p of this.parts){ p.age+=d; p.x+=p.vx*d; p.y+=p.vy*d; p.vy+=p.g*d; if(p.k==='d'&&p.y>FY-1&&p.vy>0){ p.y=FY-1; p.vy*=-0.38; p.vx*=0.6; } }
      this.parts=this.parts.filter(p=>p.age<p.life); for(const r of this.rings) r.age+=d; this.rings=this.rings.filter(r=>r.age<r.life); this.flares=this.flares.filter(f=>(f.age+=d)<f.life);
      ({orb:this._uOrb,wrath:this._uWrath,blade:this._uBlade,thunder:this._uThunder,seal:this._uSeal,circle:this._uCircle,focus:this._uFocus})[this.skill].call(this,dt,d,t);
      const end=this.skill==='focus'?(this.loop?(this.stopAt!==null&&t>=this.stopAt+0.4):t>=DUR.focus):t>=DUR[this.skill];
      if(end){ this.running=false; this.offset.x=this.offset.y=0; this.shake.x=this.shake.y=0; this.spriteAlpha=1; }
    }
    // ===== 1 ลูกแก้วสุริยันจันทรา =====
    _oc(){ const [x,y]=this.hand(); return [x+3,y-13]; }
    _orbPos(q){ const o=this._o0||[CX+10,SY+20]; return [lerp(o[0],this.TX,q), lerp(o[1],this.TY,q)-Math.sin(q*Math.PI)*26]; }
    _uOrb(dt,d,t){ const R=this.r, [ox,oy]=this._oc();
      if(t>0.08&&t<0.92){ const k=clamp((t-0.08)/0.8); this.rate('cg',40+130*k,d,()=>{ const a=R()*6.2832, rr=16+R()*14; this.parts.push({x:ox+Math.cos(a)*rr,y:oy+Math.sin(a)*rr*0.8,vx:-Math.cos(a)*rr*5.5,vy:-Math.sin(a)*rr*4.4,g:0,age:0,life:0.18,k:'f',r:1+R()*1.6,pal:R()<0.5?3:4}); }); }
      if(this.once('launch',0.92)){ this._o0=[ox,oy]; this._flash(0.55,0,3); this.ring(ox,oy,2,24,0.8,0.3,2,0); this.burst(ox,oy,24,100,2,4.5,6,0.5,8); this.flares.push({x:ox,y:oy,life:0.22,age:0,L:26,pal:0,cross:true}); }
      if(t>0.92&&t<1.4){ const q=(t-0.92)/0.48, [px,py]=this._orbPos(q); this.rate('tr',150,d,()=>{ const ph=q*38+R()*0.4; const o=Math.sin(ph)*6; this.puff(px+(R()-.5)*2,py+o,(R()-.5)*14,(R()-.5)*14,1.5+R()*1.6,0.4,0,'f',3); this.puff(px+(R()-.5)*2,py-o,(R()-.5)*14,(R()-.5)*14,1.5+R()*1.6,0.4,0,'f',4); });
        this.rate('trs',50,d,()=>this.parts.push({x:px,y:py,vx:(R()-.5)*50,vy:(R()-.5)*50,g:80,age:0,life:0.3+R()*0.3,k:'s',r:1,pal:R()<0.5?0:2})); }
      if(this.once('hit',1.4)){ this._bigImpact(this.TX,this.TY,8); this._flash(1,0.08,5); this._hit(0,this.TX,this.TY,1);
        this.ring(this.TX,this.TY,2,30,1,0.55,2,3); this.rings.push({x:this.TX,y:this.TY,rad:2,rad2:60,sq:1,life:0.7,age:-0.06,th:2,pal:4}); }
      if(t>1.4&&t<1.9) this.rate('af',40,d,()=>this.glyphs(this.TX+(R()-.5)*30,this.TY+(R()-.5)*20,1,30,8)); }
    // ===== 2 สายฟ้าพิโรธ =====
    _uWrath(dt,d,t){ const R=this.r; const [hx,hy]=this.hand();
      if(t>0.1&&t<0.78){ const k=clamp((t-0.1)/0.6); this.rate('cs',30+80*k,d,()=>{ const a=R()*6.2832, rr=8+R()*10; this.parts.push({x:hx+Math.cos(a)*rr,y:hy+Math.sin(a)*rr,vx:-Math.cos(a)*rr*5,vy:-Math.sin(a)*rr*5,g:0,age:0,life:0.16,k:'f',r:1+R()*1.4,pal:R()<0.5?1:2}); });
        if(R()<d*10) this.bolts.push({x0:hx+(R()-.5)*8,y0:hy-4,x1:hx+(R()-.5)*60,y1:2+R()*14,t0:t,life:0.08,pal:1,w:0,seed:(R()*1e6)|0}); }
      if(this.once('strike',0.78)){ this._flash(1,0.07,6); this.strike=true; this._bigImpact(this.TX,this.TY,9); this._hit(0,this.TX,this.TY,1); this._crack(this.TX,1,36,1,t,21); this._crack(this.TX,-1,30,2,t,22); }
      if(this.once('b2',0.96)){ const x=this.TX-28; this._smallImpact(x,FY-4,1); this.bolts.push({x0:x+6,y0:-4,x1:x,y1:FY-4,t0:t,life:0.16,pal:1,w:1,seed:7}); this._flash(0.35,0,2); }
      if(this.once('b3',1.1)){ const x=this.TX+30; this._smallImpact(x,FY-4,2); this.bolts.push({x0:x-6,y0:-4,x1:x,y1:FY-4,t0:t,life:0.16,pal:2,w:1,seed:9}); this._flash(0.35,0,2); }
      if(t>0.85&&t<1.9) this.rate('ar',26,d,()=>{ const a=R()*6.2832; this.parts.push({x:this.TX+Math.cos(a)*9,y:this.TY+Math.sin(a)*12,vx:Math.cos(a)*30,vy:Math.sin(a)*30,g:0,age:0,life:0.2,k:'s',r:1,pal:R()<0.5?0:2}); }); }
    // ===== 3 ดาบเวทแยกฟ้า =====
    _bladeAng(t){ if(t<1.15) return -1.5-0.1*Math.sin(t*3); const q=clamp((t-1.15)/0.17); return lerp(-1.4,0.72,ei(q)*0.85+q*0.15); }
    _bladeLen(t){ return t<0.12?0:(t<1.0?8+64*eo(clamp((t-0.12)/0.85)):72); }
    _uBlade(dt,d,t){ const R=this.r, [hx,hy]=this.hand();
      if(t>0.1&&t<1.1){ const k=clamp((t-0.1)/0.9), L=this._bladeLen(t); this.rate('cg',50+120*k,d,()=>{ const a=R()*6.2832, rr=24+R()*20; this.parts.push({x:hx+Math.cos(a)*rr,y:hy-L*0.4+Math.sin(a)*rr*0.8,vx:-Math.cos(a)*rr*5,vy:-Math.sin(a)*rr*4+(L*0.4)*0,g:0,age:0,life:0.2,k:'f',r:1+R()*1.6,pal:R()<0.5?0:1}); }); }
      if(this.once('wind',1.15)){ this._flash(0.35,0,2); }
      if(t>1.15&&t<1.4) this.rate('tr',160,d,()=>{ const a=this._bladeAng(t), L=this._bladeLen(t)*R(); this.parts.push({x:hx+Math.cos(a)*L,y:hy+Math.sin(a)*L,vx:(R()-.5)*30,vy:(R()-.5)*30,g:40,age:0,life:0.3,k:'s',r:1,pal:R()<0.5?0:2}); });
      if(this.once('hit',1.3)){ this._bigImpact(this.TX,this.TY,8); this._flash(1,0.1,7); this._hit(0,this.TX,this.TY,1); this._crack(this.TX,1,60,0,t,31); this._crack(this.TX,-1,54,1,t,32); this.ring(this.TX,this.TY,4,90,0.5,0.45,2,1); this.skyCr={x:this.TX+3,t0:t,seed:5}; }
      if(this.skyCr&&t>1.3&&t<2.4){ this.rate('rn',70,d,()=>{ const x=this.TX+(R()-.5)*14; this.puff(x,this.TY-12-R()*40,(R()-.5)*20,30+R()*50,1.5+R()*2.2,0.55,60,'f',R()<0.5?0:8); }); this.rate('sk',30,d,()=>this.sparks(this.TX+(R()-.5)*10,R()*this.TY*0.6,1,60,0,8)); } }
    // ===== 4 มหาอัสนีบาต =====
    _uThunder(dt,d,t){ const R=this.r;
      if(t>0.1&&t<1.7) this.rate('gl',40,d,()=>this.glyphs(this.TX+(R()-.5)*90,10+R()*14,1,20,8));
      for(const [k,tt,dx] of [['w1',1.0,-34],['w2',1.22,30],['w3',1.44,-8]]) if(this.once(k,tt)){ const x=this.TX+dx, y=FY-3; this.bolts.push({x0:x+(dx<0?-8:8),y0:14,x1:x,y1:y,t0:t,life:0.14,pal:2,w:1,seed:tt*100|0}); this._smallImpact(x,y,2); this._flash(0.4,0,3); this.sparks(x,y,12,120,20,9); }
      if(this.once('slam',1.72)){ this._flash(1.4,0.12,9); this.big=true; this._bigImpact(this.TX,this.TY,9); this._hit(0,this.TX,this.TY,1);
        this.ring(this.TX,FY-1,4,110,0.28,0.65,3,1); this.ring(this.TX,FY-1,4,80,0.28,0.55,2,0); this.ring(this.TX,this.TY,4,64,1,0.5,3,2);
        for(const [dir,len,pal,s] of [[1,70,1,41],[-1,64,2,42],[1,48,0,43],[-1,42,1,44]]) this._crack(this.TX,dir,len,pal,t,s); this.debris(this.TX,34,220); this.sparks(this.TX,this.TY,60,260,40,9); this.burst(this.TX,FY-4,40,150,3,7,40,0.9,8); }
      if(t>1.72&&t<2.35) this.rate('pg',90,d,()=>{ const x=this.TX+(R()-.5)*22; this.puff(x,FY-2-R()*30,(R()-.5)*30,-(80+R()*140),2+R()*3,0.4+R()*0.4,-40,'f',R()<0.5?2:8); });
      if(t>2.1&&t<3.2) this.rate('ar',16,d,()=>{ const x=this.TX+(R()-.5)*100; this._arcG=1; this.sparks(x,FY-2,2,70,24,R()<0.5?2:0); });
      if(t>2.1&&t<3.3) this.rate('rain',50,d,()=>this.parts.push({x:this.TX+(R()-.5)*110,y:-4,vx:0,vy:50+R()*50,g:30,age:0,life:1.2,k:'s',r:1,pal:R()<0.5?0:1})); }
    // ===== 5 เวทผนึกเป้า =====
    _uSeal(dt,d,t){ const R=this.r, [hx,hy]=this.hand();
      if(t<0.14) this.rate('cs',100,d,()=>{ const a=R()*6.2832, rr=6+R()*8; this.parts.push({x:hx+Math.cos(a)*rr,y:hy+Math.sin(a)*rr,vx:-Math.cos(a)*rr*6,vy:-Math.sin(a)*rr*6,g:0,age:0,life:0.14,k:'f',r:1+R()*1.2,pal:R()<0.5?0:1}); });
      if(this.once('go',0.14)){ this._g0=[hx,hy]; this._flash(0.25,0,1); this.flares.push({x:hx,y:hy,life:0.14,age:0,L:12,pal:0,cross:true}); }
      if(t>0.14&&t<0.36){ const q=(t-0.14)/0.22, x=lerp(this._g0[0],this.TX,q), y=lerp(this._g0[1],this.TY,q)-Math.sin(q*Math.PI)*8; this.rate('gt',140,d,()=>this.puff(x,y,(R()-.5)*18,(R()-.5)*18,1.4+R()*1.4,0.3,0,'f',R()<0.5?0:1)); }
      if(this.once('stamp',0.36)){ this._flash(0.6,0.05,3); this.ring(this.TX,FY-2,2,48,0.3,0.35,3,0); this.ring(this.TX,FY-2,2,34,0.3,0.45,2,1); this.burst(this.TX,FY-4,24,90,2,4.5,10,0.5,8); this.sparks(this.TX,FY-4,22,150,26,8); this.flares.push({x:this.TX,y:FY-4,life:0.22,age:0,L:20,pal:0,cross:true}); this._hit(0,this.TX,this.TY,0.6); }
      if(t>0.4&&t<1.8) this.rate('sl',28,d,()=>this.puff(this.TX+(R()-.5)*26,this.TY-18-R()*10,(R()-.5)*5,6+R()*7,1.4+R()*1.6,1.1,0,'f',R()<0.5?1:0));
      if(this.once('chain',0.55)){ this._flash(0.3,0,1); this.glyphs(this.TX,this.TY,14,40,8); } }
    // ===== 6 วงเวทกวาดฟ้า =====
    _uCircle(dt,d,t){ const R=this.r, T=this._T().slice(0,8);
      if(t>0.1&&t<0.65) this.rate('fm',90,d,()=>{ const a=R()*6.2832, rad=30*clamp((t-0.1)/0.5); this.puff(this.TX+Math.cos(a)*rad,FY-2+Math.sin(a)*rad*0.32,0,-(20+R()*30),1.2+R()*1.4,0.4,-20,'f',R()<0.5?0:1); });
      T.forEach((o,i)=>{ const tt=0.95+i*0.2; if(this.once('h'+i,tt)){ this._smallImpact(o.x,o.y,i%2?2:0); this.parts.push({x:o.x,y:o.y,vx:0,vy:0,g:0,age:0,life:0.3,k:'p',pal:i%2?2:0,r:7+(i%2)*2}); this._flash(0.2,0.015,1.2); this._hit(i,o.x,o.y,0.4); } });
      if(t>0.8&&t<2.0) this.rate('sw',60,d,()=>{ const a=this._swA(t), rr=8+R()*40; this.puff(this.TX+Math.cos(a)*rr,FY-2+Math.sin(a)*rr*0.32,0,-(10+R()*20),1.2+R()*1.4,0.4,-20,'f',R()<0.5?0:2); });
      if(this.once('fin',2.0)){ this._flash(0.9,0.08,5); this.ring(this.TX,FY-2,4,84,0.32,0.5,3,0); this.ring(this.TX,FY-2,4,60,0.32,0.4,2,1); this.burst(this.TX,FY-6,44,120,2.5,5.5,50,0.9,8); this.sparks(this.TX,FY-6,36,180,50,8); this.flares.push({x:this.TX,y:FY-6,life:0.3,age:0,L:34,pal:0,cross:true}); this.glyphs(this.TX,FY-10,18,70,8); }
      if(t>2.0&&t<2.5) this.rate('pc',90,d,()=>this.puff(this.TX+(R()-.5)*14,FY-2-R()*20,(R()-.5)*20,-(100+R()*90),2+R()*3,0.4+R()*0.3,-60,'f',R()<0.5?0:8)); }
    _swA(t){ return (t-0.7)*10.5; }
    // ===== 7 สมาธิเวทสูงสุด (บัฟ) =====
    _uFocus(dt,d,t){ const R=this.r, q=clamp(t/0.4)*(this.stopAt!==null?clamp(1-(t-this.stopAt)/0.4):1);
      this.aura(d,90*q,this.offset.x,this.offset.y,34,8);
      this.rate('rs',26*q,d,()=>{ const a=R()*6.2832, rr=14+R()*12; this.puff(CX+Math.cos(a)*rr,FY-2+Math.sin(a)*rr*0.3,0,-(30+R()*40),1.2+R()*1.4,0.8+R()*0.5,-6,'f',R()<0.5?0:1); });
      this.rate('gp',5*q,d,()=>this.glyphs(CX+(R()-.5)*28,FY-18+(R()-.5)*30,1,12,8));
      const cyc=Math.floor(t/1.0); if(cyc>=0&&this.once('pl'+cyc,cyc*1.0+0.01)&&q>0.4){ this.ring(CX,FY-2,4,36,0.3,0.7,2,0); this.ring(CX,FY-2,2,26,0.3,0.55,1,1); } }
    // ===== วาด =====
    _px(ctx,x,y,pi,i,a){ ctx.fillStyle=fs(pi,i,a); ctx.fillRect(Math.round(x),Math.round(y),1,1); }
    _disc(ctx,x,y,r,q,a,pi){ x=Math.round(x); y=Math.round(y); const Rr=Math.ceil(r); for(let dy=-Rr;dy<=Rr;dy++)for(let dx=-Rr;dx<=Rr;dx++){ const dd=Math.sqrt(dx*dx+dy*dy); if(dd>r) continue; const tt=clamp(q*0.9+dd/r*0.5); ctx.fillStyle=fs(pi,1+((tt*4.4)|0),a); ctx.fillRect(x+dx,y+dy,1,1); } }
    _line(ctx,x0,y0,x1,y1,pi,i,a){ const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0))|0; for(let k=0;k<=n;k++){ const q=n?k/n:0; this._px(ctx,x0+(x1-x0)*q,y0+(y1-y0)*q,pi,i,a); } }
    _glow(ctx,x,y,r,a,pi){ const P=PAL[pi], g=ctx.createRadialGradient(x,y,0,x,y,r); g.addColorStop(0,`rgba(${P[1][0]},${P[1][1]},${P[1][2]},${a})`); g.addColorStop(0.5,`rgba(${P[3][0]},${P[3][1]},${P[3][2]},${a*0.45})`); g.addColorStop(1,`rgba(${P[4][0]},${P[4][1]},${P[4][2]},0)`); ctx.fillStyle=g; ctx.fillRect(x-r,y-r,r*2,r*2); }
    _thick(ctx,pts,pi,w,a){ for(let i=0;i<pts.length-1;i++){ const a0=pts[i], b0=pts[i+1], vert=Math.abs(b0[1]-a0[1])>=Math.abs(b0[0]-a0[0]);
        for(let k=-w;k<=w;k++){ const kk=Math.abs(k)/(w+0.01), idx=kk<0.2?0:(kk<0.5?1:(kk<0.8?2:3)); this._line(ctx,a0[0]+(vert?k:0),a0[1]+(vert?0:k),b0[0]+(vert?k:0),b0[1]+(vert?0:k),pi,idx,a*(kk>0.8?0.55:1)); } } }
    _boltDraw(ctx,b,t,seedAdd){ const age=t-b.t0; if(age<0||age>b.life) return; const a=1-age/b.life, fr=Math.floor(age*40), rn=rng(b.seed+fr*17+(seedAdd||0)); const pts=this._bolt(b.x0,b.y0,b.x1,b.y1,rn,b.amp||9,b.seg||6);
      this._thick(ctx,pts,b.pal,b.w+2,a*0.55); this._thick(ctx,pts,b.pal===2?2:0,b.w,a);
      for(let i=2;i<pts.length-2;i+=3){ if(rn()<0.35) continue; const dir=rn()<0.5?-1:1, len=10+rn()*18; let px=pts[i][0], py=pts[i][1]; const fp=[[px,py]]; for(let s=0;s<3;s++){ px+=dir*(3+rn()*4); py+=3+rn()*5; fp.push([px,py]); } this._thick(ctx,fp,b.pal,Math.max(0,b.w-1),a*0.8); }
      ctx.save(); ctx.globalCompositeOperation='lighter'; for(let i=0;i<pts.length;i+=3) this._glow(ctx,pts[i][0],pts[i][1],10+b.w*3,0.35*a,b.pal); ctx.restore(); return pts; }
    _circ(ctx,cx,cy,rad,sq,a,spin,ticks,pi,pi2){ for(let i=0;i<ticks*3;i++){ if(i%3===2) continue; const an=i/(ticks*3)*6.2832+spin; this._px(ctx,cx+Math.cos(an)*rad,cy+Math.sin(an)*rad*sq,pi,i%6<3?1:2,a); }
      for(let i=0;i<ticks;i++){ const an=i/ticks*6.2832+spin, c=Math.cos(an), s=Math.sin(an)*sq; this._line(ctx,cx+c*(rad-3),cy+s*(rad-3),cx+c*(rad+3),cy+s*(rad+3),pi2==null?pi:pi2,0,a*0.9); } }
    _star(ctx,cx,cy,rad,sq,n,spin,pi,a){ for(let k=0;k<2;k++){ for(let i=0;i<3;i++){ const a0=spin+k*3.1416/3+i*2.0944, a1=a0+2.0944; this._line(ctx,cx+Math.cos(a0)*rad,cy+Math.sin(a0)*rad*sq,cx+Math.cos(a1)*rad,cy+Math.sin(a1)*rad*sq,pi,k?1:2,a); } } }
    _orbDraw(ctx,x,y,r,t,a){ const th=t*5, X=Math.round(x), Y=Math.round(y), Rr=Math.ceil(r);
      for(let dy=-Rr;dy<=Rr;dy++)for(let dx=-Rr;dx<=Rr;dx++){ const dd=Math.sqrt(dx*dx+dy*dy); if(dd>r) continue; const side=Math.cos(Math.atan2(dy,dx)-th)*dd/r+((dx*Math.cos(th)+dy*Math.sin(th))/r), sun=(dx*Math.cos(th)+dy*Math.sin(th))>0, e=dd/r; const idx=e>0.82?4:(e>0.55?3:(e>0.3?2:1)); ctx.fillStyle=fs(sun?3:4,idx-(e<0.5?1:0),a); ctx.fillRect(X+dx,Y+dy,1,1); }
      ctx.fillStyle=fs(0,0,a*0.9); ctx.fillRect(X-Math.round(r*0.35),Y-Math.round(r*0.4),2,2); }
    _ghost(ctx,sprite,dx,dy,al,col){ if(!sprite||al<=0.01) return; if(!this._tint){ this._tint=document.createElement('canvas'); this._tint.width=this._tint.height=68; } const tc=this._tint.getContext('2d'); tc.globalCompositeOperation='source-over'; tc.clearRect(0,0,68,68); tc.drawImage(sprite,0,0); tc.globalCompositeOperation='source-in'; tc.fillStyle=col; tc.fillRect(0,0,68,68);
      ctx.save(); ctx.globalAlpha=al; ctx.drawImage(this._tint,Math.round(CX-34+dx),Math.round(SY+dy)); ctx.restore(); }
    _dark(ctx,a,rgb='14,6,34'){ if(a<=0) return; if(this.hostScreenFx){ this.screenFx.skyDim=Math.max(this.screenFx.skyDim,a); } else { ctx.fillStyle=`rgba(${rgb},${a})`; ctx.fillRect(-8,-8,this.W+16,FY+8); } }
    _clouds(ctx,cx,y,rx,a,t){ const R=rng(77); for(let i=0;i<14;i++){ const x=cx+(R()-.5)*2*rx+Math.sin(t*0.8+i)*3, yy=y+(R()-.5)*14+Math.sin(t*1.1+i*2)*1.5, r=7+R()*9;
        for(let dy=-r;dy<=r;dy+=1)for(let dx=-r*1.5;dx<=r*1.5;dx+=1){ const e=(dx/(r*1.5))**2+(dy/r)**2; if(e>1||((Math.round(dx)+Math.round(dy))&1&&e>0.5)) continue; ctx.fillStyle=e<0.4?`rgba(86,62,150,${a*0.75})`:`rgba(38,22,84,${a*0.8})`; ctx.fillRect(Math.round(x+dx),Math.round(yy+dy),1,1); } } }
    drawBack(ctx,sprite){
      if(!this.running) return; const t=this.t, sk=this.skill; this.screenFx.desat=0; this.screenFx.dim=0; this.screenFx.skyDim=0;
      if(sk==='wrath') this._dark(ctx,0.55*clamp((t-0.1)/0.25)*clamp((2.0-t)/0.5));
      else if(sk==='blade') this._dark(ctx,0.3*clamp((t-0.1)/0.3)*clamp((2.5-t)/0.4)+(t>1.3&&t<2.4?0.3*clamp((t-1.3)/0.1)*clamp((2.4-t)/0.4):0));
      else if(sk==='thunder') this._dark(ctx,0.62*clamp((t-0.1)/0.3)*clamp((3.0-t)/0.5));
      else if(sk==='seal'||sk==='circle') this._dark(ctx,0.2*clamp(t/0.2)*clamp(((sk==='seal'?1.8:2.4)-t)/0.4));
      if(sk==='wrath'){ const q=clamp((t-0.1)/0.5)*clamp((2.0-t)/0.4); if(q>0) this._clouds(ctx,this.TX,10,60,q,t); }
      if(sk==='thunder'){ const q=clamp((t-0.15)/0.7)*clamp((3.1-t)/0.4); if(q>0){ this._clouds(ctx,this.TX,10,92,q,t);
        const cy=24, spin=t*1.4; this._circ(ctx,this.TX,cy,64*q,0.26,q,spin,22,1,0); this._circ(ctx,this.TX,cy,48*q,0.26,q,-spin*1.4,16,0,2); this._circ(ctx,this.TX,cy,30*q,0.26,q,spin*2,10,2,1); this._star(ctx,this.TX,cy,56*q,0.26,6,spin*0.7,0,q*0.9);
        ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,this.TX,cy,70*q,0.25*q,1); ctx.restore(); } }
      for(const c of this.cracks){ const age=t-c.t0; if(age<0) continue; const grow=clamp(age/0.3), cool=clamp(age/1.8), n=Math.max(1,(c.pts.length*grow)|0);
        for(let i=0;i<n-1;i++){ const a=c.pts[i],b=c.pts[i+1]; this._line(ctx,a[0],a[1]+1,b[0],b[1]+1,c.pal,5,(1-cool*0.5)*0.9); this._line(ctx,a[0],a[1],b[0],b[1],c.pal,cool<0.25?1:(cool<0.6?2:3),1-cool*0.7); } }
      if(sk==='blade'){ const q=clamp(t/0.2)*clamp((1.35-t)/0.3);
        if(q>0){ this._circ(ctx,CX,FY-2,26*q+3,0.3,0.9*q,t*3,14,0,1); this._circ(ctx,CX,FY-2,15*q+2,0.3,0.9*q,-t*4,8,1,0); this._star(ctx,CX,FY-2,20*q,0.3,6,t*2,0,0.7*q); } }
      if(sk==='seal'){ const q=clamp((t-0.36)/0.12)*clamp((1.95-t)/0.4); if(q>0){ const x=this.TX, y=FY-2, sc=1+0.5*(1-eo(clamp((t-0.36)/0.12))), spin=t*1.6;
          this._circ(ctx,x,y,32*sc,0.3,q,spin,20,0,1); this._circ(ctx,x,y,22*sc,0.3,q,-spin*1.5,14,1,0); this._circ(ctx,x,y,12*sc,0.3,q,spin*2,8,0,1); this._star(ctx,x,y,26*sc,0.3,6,spin*0.8,0,q); this._star(ctx,x,y,17*sc,0.3,6,-spin,1,q*0.8);
          ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,x,y,40,0.22*q,0); ctx.restore();
          const rt=clamp((t-0.55)/0.25); if(rt>0){ for(let k=0;k<6;k++){ const an=k/6*6.2832+spin*0.5; this._line(ctx,x+Math.cos(an)*28,y+Math.sin(an)*28*0.3,x+Math.cos(an)*28,y+Math.sin(an)*28*0.3-44*rt,k%2?1:0,k%2?2:0,0.6*q); } } } }
      if(sk==='circle'){ const q=clamp((t-0.1)/0.4)*clamp((2.6-t)/0.4), x=this.TX, y=FY-2; if(q>0){ const spin=t*1.2, R0=54*eo(q>0?clamp((t-0.1)/0.5):0);
          this._circ(ctx,x,y,R0,0.32,q,spin,28,0,1); this._circ(ctx,x,y,R0*0.78,0.32,q,-spin*1.3,20,1,0); this._circ(ctx,x,y,R0*0.52,0.32,q,spin*1.8,12,0,2); this._star(ctx,x,y,R0*0.9,0.32,6,spin*0.6,0,q*0.9); this._star(ctx,x,y,R0*0.62,0.32,6,-spin,1,q*0.8);
          ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,x,y,R0*1.1,0.25*q,1);
          if(t>0.7&&t<2.2){ const A=this._swA(t), sa=clamp((t-0.7)/0.15)*clamp((2.2-t)/0.2); for(let s=0;s<26;s++){ const an=A-s*0.045, fa=(1-s/26)*sa*0.5, rr=R0*0.95; this._line(ctx,x+Math.cos(an)*6,y+Math.sin(an)*6*0.32,x+Math.cos(an)*rr,y+Math.sin(an)*rr*0.32,s<2?0:(s<8?1:3),s<2?0:(s<8?1:2),Math.min(1,fa*2.6));
              if(s<10) this._line(ctx,x+Math.cos(an)*rr,y+Math.sin(an)*rr*0.32,x+Math.cos(an)*rr,y+Math.sin(an)*rr*0.32-30*(1-s/10),s<3?0:2,s<3?0:1,fa*1.4); }
            this._glow(ctx,x+Math.cos(A)*R0*0.9,y+Math.sin(A)*R0*0.9*0.32,16,0.6*sa,0); }
          ctx.restore(); } }
      if(sk==='focus'){ const q=clamp(t/0.4)*(this.stopAt!==null?clamp(1-(t-this.stopAt)/0.4):1); if(q>0){ this._circ(ctx,CX,FY-2,26*q+2,0.3,0.85*q,t*1.4,14,0,1); this._circ(ctx,CX,FY-2,15*q+1,0.3,0.85*q,-t*2,8,1,0); this._star(ctx,CX,FY-2,22*q,0.3,6,t*0.9,1,0.7*q);
          const pu=0.5+0.5*Math.sin(t*5), ox=this.offset.x, oy=this.offset.y; for(const [dx,dy] of [[-2,0],[2,0],[0,-2],[0,2]]) this._ghost(ctx,sprite,ox+dx,oy+dy,q*(0.3+0.2*pu),'rgb(176,124,255)'); this._ghost(ctx,sprite,ox,oy-1,q*0.22*pu,'rgb(255,222,120)'); } }
    }
    draw(ctx,sprite){
      if(!this.running) return; const t=this.t, sk=this.skill;
      for(const rg of this.rings){ if(rg.age<0) continue; const q=rg.age/rg.life, rad=rg.rad+(rg.rad2-rg.rad)*eo(q), a=(1-q)*clamp(q*7); for(let th=0;th<rg.th;th++){ const rr=rad-th, n=Math.max(24,Math.round(rr*2.4)); for(let i=0;i<n;i++){ const an=i/n*6.2832; this._px(ctx,rg.x+Math.cos(an)*rr,rg.y+Math.sin(an)*rr*rg.sq,rg.pal,th===0?(q<0.4?0:2):(q<0.5?3:4),a*(th===0?1:0.8)); } } }
      // ดาบแสง (a3)
      if(sk==='blade'){ const [hx,hy]=this.hand(), ang=this._bladeAng(t), L=this._bladeLen(t), fade=t>1.5?clamp(1-(t-1.5)/0.25):1;
        if(L>2&&fade>0){ const c=Math.cos(ang), s=Math.sin(ang), nx=-s, ny=c;
          for(let u=0;u<=L;u+=0.7){ const wmax=u<8?1.5:(2+4.5*Math.sin(Math.min(1,(u-6)/(L*0.7))*Math.PI*0.5))*(1-Math.pow(u/L,3)*0.9); for(let w=-Math.ceil(wmax);w<=wmax;w++){ const kk=Math.abs(w)/(wmax+0.01), idx=kk<0.25?0:(kk<0.55?1:(kk<0.85?2:3)); this._px(ctx,hx+c*u+nx*w,hy+s*u+ny*w,kk>0.85?1:0,idx,fade*(0.35+0.65*Math.min(1,u/8))); } }
          this._line(ctx,hx-nx*3,hy-ny*3,hx+nx*3,hy+ny*3,0,2,fade); ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,hx+c*L*0.5,hy+s*L*0.5,L*0.55,0.35*fade*clamp(t/0.5),0); this._glow(ctx,hx+c*L,hy+s*L,12,0.7*fade,2); ctx.restore(); }
        if(t>1.15&&t<1.7){ const q=clamp((t-1.15)/0.17), tail=clamp(1-(t-1.32)/0.3); for(let k=0;k<22;k++){ const aa=lerp(-1.4,0.72,Math.max(0,q-k*0.03)), fa=(1-k/22)*tail; if(fa<=0) continue; const r0=this._bladeLen(1.2); this._line(ctx,hx+Math.cos(aa)*(r0*0.5),hy+Math.sin(aa)*(r0*0.5),hx+Math.cos(aa)*r0,hy+Math.sin(aa)*r0,k<3?0:(k<10?1:3),k<3?0:(k<10?1:2),fa*0.8); } }
        if(t>1.3&&t<1.9){ const q=clamp((t-1.3)/0.08)*clamp(1-(t-1.4)/0.45); if(q>0){ const x0=this.TX-46*clamp((t-1.3)/0.08), y0=this.TY-44*clamp((t-1.3)/0.08), x1=this.TX+40, y1=this.TY+34; for(let k=-2;k<=2;k++){ const w=Math.abs(k); this._line(ctx,x0,y0+k,x0+(x1-x0)*clamp((t-1.3)/0.08)*1.0,y0+k+(y1-y0)*clamp((t-1.3)/0.08)*1.0,w?1:0,w?2:0,q*(w===2?0.5:1)); } ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,this.TX,this.TY,36,0.6*q,0); ctx.restore(); } }
        if(this.skyCr&&t>1.3&&t<2.5){ const age=t-1.3, grow=clamp(age/0.12), fade=clamp((2.5-t)/0.5), rn=rng(5), pts=this._bolt(this.skyCr.x,-6,this.TX,this.TY-12,rn,8,7), n=Math.max(2,(pts.length*grow)|0), cut=pts.slice(0,n);
          ctx.save(); ctx.globalCompositeOperation='lighter'; for(let i=0;i<cut.length;i+=2){ this._glow(ctx,cut[i][0],cut[i][1],22,0.28*fade,0); } ctx.restore(); this._thick(ctx,cut,0,3,fade); this._thick(ctx,cut,1,5,fade*0.35);
          for(let k=0;k<7;k++){ const x=this.TX+(k-3)*9, len=(30+((k*37)%25))*grow; for(let y=0;y<len;y++){ this._px(ctx,x+(k-3)*y*0.1,this.TY-12+y*0.9,0,y<len*0.5?1:3,fade*0.35*(1-y/len)); } } } }
      // เส้นฟ้า
      if(sk==='wrath'){ for(const b of this.bolts) this._boltDraw(ctx,b,t); if(this.strike){ const age=t-0.78; if(age>=0&&age<0.34){ const b={x0:this.TX+6,y0:-6,x1:this.TX,y1:this.TY,t0:0.78,life:0.34,pal:1,w:3,seed:3,amp:11,seg:6}; const pts=this._boltDraw(ctx,b,t); } }
        if(t>0.85&&t<1.95){ const a=clamp((1.95-t)/0.4), cx=this.TX, cy=this.TY-26; for(let i=0;i<5;i++){ const an=t*7+i*1.2566, x=cx+Math.cos(an)*13, y=cy+Math.sin(an)*4, z=Math.sin(an)>0?1:0.55; this._star4(ctx,x,y,2,a*z); } } }
      if(sk==='thunder'){ for(const b of this.bolts) this._boltDraw(ctx,b,t);
        for(const [tt] of [[1.0],[1.22],[1.44]]){ const age=t-tt; if(age>-0.2&&age<0){ const rn=rng((tt*100|0)+Math.floor(t*30)); const x=this.TX+(tt===1.0?-34:(tt===1.22?30:-8)); const a=0.5*(1+age/0.2); this._thick(ctx,this._bolt(x,14,x,FY-3,rn,5,8),2,0,a); } }
        if(t>1.52&&t<1.74){ const rn=rng(Math.floor(t*40)); this._thick(ctx,this._bolt(this.TX,22,this.TX,this.TY,rn,4,8),2,0,0.7*clamp((t-1.52)/0.2)); ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,this.TX,this.TY,22+28*clamp((t-1.52)/0.2),0.5*clamp((t-1.52)/0.2),2); ctx.restore(); }
        const age=t-1.72; if(age>=0&&age<0.7){ const grow=clamp(age/0.06), fade=clamp(1-(age-0.25)/0.45), rn=rng(9+Math.floor(age*30)), w=lerp(15,9,clamp(age/0.5))*(0.9+0.1*Math.sin(age*60));
          ctx.save(); ctx.globalCompositeOperation='lighter'; const x=this.TX, yb=this.TY, ytop=-6;
          for(let y=ytop;y<yb;y+=3){ const j=(rn()-.5)*3; this._glow(ctx,x+j,y,w*2.3,0.32*fade*grow,1); this._glow(ctx,x+j,y,w*1.3,0.4*fade*grow,2); } ctx.restore();
          for(let y=ytop;y<yb*grow+ytop*(1-grow);y++){ const j=Math.sin(y*0.5+age*50)*1.2+(rn()-.5)*1.6, hw=w*0.5*(0.8+0.2*Math.sin(y*0.3)); for(let k=-Math.ceil(hw);k<=hw;k++){ const kk=Math.abs(k)/(hw+0.01); this._px(ctx,x+j+k,y,kk<0.4?0:(kk<0.7?2:1),kk<0.4?0:(kk<0.7?1:3),fade*(kk>0.85?0.6:1)); } }
          for(let r=0;r<4;r++){ const yy=((age*180+r*30)%110)-10; if(yy<0||yy>yb) continue; for(let i=0;i<24;i++){ const an=i/24*6.2832; this._px(ctx,x+Math.cos(an)*(w*0.8+4),yy+Math.sin(an)*3,2,1,fade*0.8); } } } }
      if(sk==='orb'){ const [ox,oy]=this._oc(); if(t>0.08&&t<0.92){ const r=2+7*eo(clamp((t-0.08)/0.8)), a=clamp((t-0.08)/0.2); ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,ox,oy,r*2.6,0.4*a,0); ctx.restore(); this._orbDraw(ctx,ox,oy,r,t,a);
          for(let i=0;i<2;i++){ const an=t*9+i*3.1416, rr=r+5+Math.sin(t*4)*1.5; this._disc(ctx,ox+Math.cos(an)*rr,oy+Math.sin(an)*rr*0.5,1.4,0.2,a,i?4:3); } }
        else if(t>=0.92&&t<1.4){ const q=(t-0.92)/0.48, [px,py]=this._orbPos(q); ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,px,py,26,0.55,0); ctx.restore(); this._orbDraw(ctx,px,py,9,t,1); } }
      if(sk==='seal'){ if(t>0.14&&t<0.36){ const q=(t-0.14)/0.22, x=lerp(this._g0[0],this.TX,q), y=lerp(this._g0[1],this.TY,q)-Math.sin(q*Math.PI)*8; ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,x,y,12,0.7,0); ctx.restore(); this._disc(ctx,x,y,3,0.1,1,0); }
        const q=clamp((t-0.5)/0.3)*clamp((1.9-t)/0.35); if(q>0){ const x=this.TX, y=this.TY, ph=t*3;
          for(let k=0;k<4;k++){ const an=k/4*6.2832+0.8, sx=x+Math.cos(an)*30, sy=FY-2+Math.sin(an)*30*0.3; const ex=x+Math.cos(an+ph*0.3)*7*(1-0.3*clamp((t-0.5)/0.3)), ey=y+Math.sin(an*2+ph)*6; const n=Math.round(Math.hypot(ex-sx,ey-sy)/3)*clamp((t-0.5)/0.3);
            for(let i=0;i<=n;i++){ const u=i/Math.max(1,Math.hypot(ex-sx,ey-sy)/3), px=lerp(sx,ex,u)+Math.sin(u*9+ph)*2, py=lerp(sy,ey,u); this._px(ctx,px,py,i%2?0:1,i%2?0:2,q); this._px(ctx,px+1,py,i%2?1:0,3,q*0.8); this._px(ctx,px,py+1,0,4,q*0.6); } }
          ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,x,y,18,0.3*q*(0.7+0.3*Math.sin(t*8)),1); ctx.restore();
          for(let i=0;i<3;i++){ const rr=((t*14+i*7)%21), ra=1-rr/21; this._circ(ctx,x,y+4,rr*1.2+3,0.4,q*ra*0.8,0,18,i%2?1:0); } } }
      if(sk==='wrath'||sk==='orb'||sk==='thunder'||sk==='blade'||sk==='seal'||sk==='circle'||sk==='focus'){ /* particles below */ }
      for(const f of this.flares){ const q=f.age/f.life, L=f.L*(0.4+q*0.9), a=(1-q); for(let k=0;k<8;k++){ const an=k*0.7854, len=L*(k%2?0.5:1); for(let s=2;s<len;s++){ this._px(ctx,f.x+Math.cos(an)*s,f.y+Math.sin(an)*s*0.9,f.pal,s<len*0.5?0:1,a*(1-s/len)); } }
        if(f.cross){ this._line(ctx,f.x-L*1.7,f.y,f.x+L*1.7,f.y,f.pal,0,a); this._line(ctx,f.x,f.y-L*1.1,f.x,f.y+L*1.1,f.pal,0,a); } }
      ctx.save(); ctx.globalCompositeOperation='lighter';
      const nf=this.parts.reduce((n,p)=>n+(p.k==='f'),0), df=Math.min(1,150/Math.max(1,nf)); for(const p of this.parts){ if(p.k!=='f') continue; const q=p.age/p.life; this._disc(ctx,p.x,p.y,Math.max(0.6,p.r*Math.pow(1-q,0.6)),q,Math.min(1,(1-q)*1.5)*0.62*df,p.pal||0); }
      for(const p of this.parts){ if(p.k!=='p') continue; const q=p.age/p.life; this._glow(ctx,p.x,p.y,p.r*3*(0.5+q),0.7*(1-q),p.pal||0); }
      if(sk==='thunder'&&t>1.72&&t<2.2){ this._glow(ctx,this.TX,FY-4,60,0.55*clamp(1-(t-1.72)/0.5),2); this._glow(ctx,this.TX,this.TY,40,0.5*clamp(1-(t-1.72)/0.4),1); }
      if(sk==='circle'&&t>2.0&&t<2.7){ const a=clamp(1-(t-2.0)/0.7), q=clamp((t-2.0)/0.1); ctx.restore(); ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,this.TX,FY-30,44,0.5*a,0); const hh=74*q; for(let y=0;y<hh;y+=4){ const w=14*(1-y/hh*0.4); this._glow(ctx,this.TX,FY-2-y,w*1.6,0.55*a*(1-y/hh*0.5),y<hh*0.5?0:8===0?0:1); this._glow(ctx,this.TX,FY-2-y,w*0.8,0.5*a,0); } }
      ctx.restore();
      // ดาว/ผลึกเวท ลอย (focus orbs)
      if(sk==='focus'){ const q=clamp(t/0.4)*(this.stopAt!==null?clamp(1-(t-this.stopAt)/0.4):1); for(let i=0;i<6;i++){ const an=t*1.8+i*1.0472, x=CX+Math.cos(an)*26, y=FY-34+Math.sin(an)*8-Math.sin(t*2+i)*3, z=Math.sin(an)>0?1:0.6; ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,x,y,9,0.5*q*z,i%2?1:0); ctx.restore(); this._disc(ctx,x,y,2,0.15,q*z,i%2?1:0); } }
      for(const p of this.parts){ const q=p.age/p.life;
        if(p.k==='s'){ this._px(ctx,p.x,p.y,p.pal||0,q<0.4?0:(q<0.7?1:2),1-q); this._px(ctx,p.x-p.vx*0.02,p.y-p.vy*0.02,p.pal||0,2,0.7*(1-q)); }
        else if(p.k==='d'){ ctx.fillStyle=`rgba(${p.r>1?'130,104,90':'96,76,70'},${1-q*0.6})`; ctx.fillRect(Math.round(p.x),Math.round(p.y),p.r,p.r); }
        else if(p.k==='g'){ const a=Math.min(1,(1-q)*1.6)*(0.6+0.4*Math.sin(p.age*14+p.ph)); this._px(ctx,p.x,p.y,p.pal,0,a); this._px(ctx,p.x-1,p.y,p.pal,2,a*0.8); this._px(ctx,p.x+1,p.y,p.pal,2,a*0.8); this._px(ctx,p.x,p.y-1,p.pal,2,a*0.8); this._px(ctx,p.x,p.y+1,p.pal,2,a*0.8); } }
      if(this.flash>0&&!this.hostScreenFx){ ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.fillStyle=`rgba(${TINT[sk]},${(sk==='thunder'?0.55:0.4)*Math.min(1,this.flash)})`; ctx.fillRect(-8,-8,this.W+16,this.H+16); ctx.restore(); }
    }
    _star4(ctx,x,y,s,a){ this._px(ctx,x,y,0,0,a); for(let k=1;k<=s;k++){ const f=a*(1-k/(s+1)); this._px(ctx,x+k,y,0,1,f); this._px(ctx,x-k,y,0,1,f); this._px(ctx,x,y+k,0,1,f); this._px(ctx,x,y-k,0,1,f); } this._px(ctx,x+1,y+1,0,2,a*0.6); this._px(ctx,x-1,y-1,0,2,a*0.6); }
  }
  root.HermitMageArchVfx=HermitMageArchVfx; if(typeof module!=='undefined') module.exports={HermitMageArchVfx,HP};
})(typeof window!=='undefined'?window:globalThis);
