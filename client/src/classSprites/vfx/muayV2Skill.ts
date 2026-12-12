// @ts-nocheck — พอร์ตตรง ๆ จากไฟล์เอฟเฟกต์ที่ผู้ใช้ส่งมา (vfx.js ห้ามแก้ตรรกะภาพ) เพิ่มเฉพาะ opts.primaryFirst
// MuayV2ThunderVfx "ฟ้าผ่าพสุธา" — มวยเอก (นักมวย คลาส 2, Lv.60) ชุดเวอร์ (Canvas 2D พิกเซลอาร์ต · 1 หน่วย = 1 พิกเซลโลกเกม)
//   'knee' เข่าเหินทะลุฟ้า        : ย่อตัว กระโดดพุ่งเข่าใส่เป้า เกิดเสาลมวงแหวนซ้อนสูงทะลุจอ สายฟ้าผ่าขึ้นฟ้า เศษดินลอย
//   'elbow' ศอกคู่ผ่าภูผา         : ยกศอกคู่ ฟาดลงพื้นหน้าตัว รอยแยกวิ่งไปข้างหน้า เสาหินพุ่งไล่ตามรอยแยก ใต้ศัตรูทุกตัวพุ่งสูงกว่า
//   'sun'  หมัดสุริยันทลายโลก (ปิดเกม) : รวมแสงที่กำปั้น 0.25 วิ ดวงอาทิตย์ทองขึ้นกลางฟ้า (ฟ้ามืด) หมัดทองยักษ์ทุบลงเป้า หลุมระเบิด คลื่น 3 ชั้น
//   'rage' ร่างอสุราแดง (บัฟ)       : ตัวเรืองขอบแดงทอง กำปั้นวิญญาณ 6 ลูกลอยวนด้านหลัง ต่อยตามทุกวินาที · opts.loop=true ค้างจนสั่ง fx.stop()
// ออกแบบหันขวา (E) — ทิศซ้ายให้เกมกลับด้านทั้งฉาก · เอฟเฟ็กต์เป็นโค้ดทั้งหมด (ไม่ฝังในสไปรต์) · ไม่มีรูปบุคคล/เทพ (กำปั้นลอยเท่านั้น)
// ผืนผ้าใบ w×h (ค่าเริ่ม 192x112; ควรกว้างอย่างน้อย CX+reach+16) · ตัวละคร (เซลล์ 64) วางที่ (CX-32+offset.x, SY+offset.y) · CX=72 SY=35 เท้า y=88
// opts: {targets:[{x,y}], tilePx(32), reach(7 ช่อง), hostScreenFx, w, h, loop}
//   targets = ศัตรูจริง x=พิกเซลข้างหน้า(+)/หลัง(−)ตัวละคร, y=ความสูงกลางตัวเหนือพื้น · เป้าหลัก = ตัวที่ใกล้สุดข้างหน้า · ที่เหลือโดนด้วย · ไม่ส่ง = เป้าจำลอง 1 ตัว (x=44)
// ใช้: fx.start(); ทุกเฟรม: fx.update(dt,sprite); ctx.translate(fx.shake.x,fx.shake.y); fx.drawBack(ctx,sprite);
//   วาดตัวละคร (ตำแหน่ง + fx.offset, ท่า fx.poseKey()) แล้ว fx.draw(ctx,sprite) · hostScreenFx=true → อ่าน fx.screenFx {flash,tint,desat,dim,skyDim} ไปวาดทั้งจอเอง
  const CX=72, SY=35, FY=88, TX=CX+44, TY=64, W=192, H=112;
  const PAL=[
    [[255,255,235],[255,246,170],[255,214,80],[238,164,36],[176,98,22],[104,54,16]],      // 0 ทอง
    [[255,250,230],[255,200,150],[255,120,60],[230,50,30],[150,24,18],[80,10,12]],        // 1 แดงเพลิง
    [[255,255,255],[214,242,255],[140,210,255],[80,150,255],[44,90,220],[24,40,130]],     // 2 สายฟ้า
    [[255,236,200],[226,190,130],[186,140,84],[140,96,56],[96,62,38],[56,34,24]] ];       // 3 หินดิน
  export const DUR={knee:2.2,elbow:2.3,sun:2.7,rage:3.0};
  export const NAME={knee:'เข่าเหินทะลุฟ้า',elbow:'ศอกคู่ผ่าภูผา',sun:'หมัดสุริยันทลายโลก (ปิดเกม)',rage:'ร่างอสุราแดง (บัฟ)'};
  // pal 8 = สลับทอง/แดง · pal 9 = สลับทอง/สายฟ้า
  const mx=(R,p)=>p===8?(R()<0.35?1:0):p===9?(R()<0.4?2:0):p;
  function rng(seed){ let a=seed>>>0; return ()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)), eo=q=>1-Math.pow(1-q,3), ei=q=>q*q*q;
  const STY=PAL.map(P=>P.map(c=>Array.from({length:9},(_,k)=>`rgba(${c[0]},${c[1]},${c[2]},${k/8})`)));
  const fs=(pi,i,a)=>STY[pi][Math.max(0,Math.min(5,i))][Math.max(0,Math.min(8,Math.round(a*8)))];
  export class MuayV2ThunderVfx {
    constructor(skill='knee', seed=5, opts={}){ this.dashTo=opts.dashTo!=null?opts.dashTo:null; this.F=!!opts.female; this.skill=skill; this.seed=seed; this.loop=!!opts.loop; this.running=false; this.shake={x:0,y:0}; this.offset={x:0,y:0}; this.spriteAlpha=1;
      this.W=opts.w||192; this.H=opts.h||112; this.tilePx=opts.tilePx||32; this.reach=opts.reach||7*this.tilePx; this.hostScreenFx=!!opts.hostScreenFx; this.primaryFirst=!!opts.primaryFirst;
      this.screenFx={flash:0,tint:'210,170,255',desat:0,dim:0,skyDim:0};
      this.setTargets(opts.targets); this.reset(); }
    // targets = ศัตรูจริง [{x: พิกเซลข้างหน้า(+)/หลัง(−)ตัวละคร, y: ความสูงกึ่งกลางตัวเหนือพื้น}] · เป้าหลัก = ตัวที่ใกล้สุดข้างหน้า · ที่เหลือโดนด้วย · ไม่ส่ง = เป้าจำลอง 1 ตัวหน้า 44px
    setTargets(list){ let L=(list&&list.length?list:[{x:44,y:24}]).filter(t=>t.x>-24&&t.x<=this.reach); if(!L.length) L=[{x:Math.min(44,this.reach),y:24}];
      const fwd=L.filter(t=>t.x>=0).sort((a,b)=>a.x-b.x), back=L.filter(t=>t.x<0); const prim=(this.primaryFirst?L[0]:(fwd[0]||back[0])); const rest=L.filter(t=>t!==prim);
      this.prim=prim; this.TX=CX+prim.x; this.TY=FY-prim.y; this.others=rest.map(t=>({x:CX+t.x,y:FY-t.y})); this.dashX=Math.max(0,Math.min(90,Math.round(prim.x-10))); this.kx=this.dashTo!=null?this.dashTo:Math.max(0,Math.min(100,Math.round(prim.x-22))); }
    static get DURATION(){ return DUR; } static get NAMES(){ return NAME; } static get SIZE(){ return {w:W,h:H,cx:CX,sy:SY,cell:64}; }
    reset(){ this.r=rng(this.seed); this.t=0; this.parts=[]; this.fired={}; this.acc={}; this.flash=0; this.shAmp=0; this.hs=0; this.fz=0; this.rings=[]; this.flares=[]; this.slashes=[]; this.cracks=[]; this.tend=[]; this.lines=[]; this.beams=[]; this.skyCr=[]; this.spires=[]; this.bolts=[]; this.fist=null; this.sunR=0; this._edge=null; this.swn=-1; this.swingT=-9; this.stopAt=null; }
    start(){ this.reset(); this.running=true; this._pose(); }
    stop(){ if(this.running&&this.stopAt===null) this.stopAt=this.t; }
    get active(){ return this.running; } get duration(){ return this.loop&&this.skill==='rage'?Infinity:DUR[this.skill]; }
    once(k,tt){ if(this.t>=tt&&!this.fired[k]){ this.fired[k]=1; return true;} return false; }
    rate(k,hz,dt,fn){ this.acc[k]=(this.acc[k]||0)+hz*dt; while(this.acc[k]>=1){ this.acc[k]-=1; fn(); } }
    poseKey(){ const t=this.t, s=this.skill;
      if(s==='knee'){ if(t<0.14) return 'K_A'; if(t<0.34) return 'K_AIR'; if(t<0.95) return 'K_AIR2'; if(t<1.3) return 'K_LAND'; }
      else if(s==='elbow'){ if(t<0.12) return this.F?'EL0':'CH2'; if(t<0.3) return 'E2'; if(t<1.05) return 'D2'; }
      else if(s==='sun'){ if(t<0.08) return 'CH0'; if(t<0.16) return 'CH1'; if(t<0.25) return 'CH2'; if(t<0.95) return 'E'; if(t<1.2) return 'L3'; }
      else if(s==='rage'){ if(t<0.3) return 'K_G'; }
      return 'A'; }
    _pose(){ const t=this.t, o=this.offset, s=this.skill; o.x=0; o.y=0; this.spriteAlpha=1;
      if(s==='knee'){ const kx=this.kx; if(t<0.14) o.y=Math.round(2*t/0.14); else if(t<0.34){ const q=eo((t-0.14)/0.2); o.x=Math.round(kx*q); o.y=-Math.round(22*q); } else if(t<0.72){ o.x=kx; o.y=-22; } else if(t<0.95){ o.x=kx; o.y=-Math.round(22*(1-ei((t-0.72)/0.23))); } else o.x=kx; }   // ไม่ถอยกลับ (SKILL_BLINK)
      else if(s==='elbow'){ if(t<0.12) o.y=Math.round(2*t/0.12); else if(t<0.3) o.y=-Math.round(3*(t-0.12)/0.18); else if(t<0.42){ o.y=-3+Math.round(5*(t-0.3)/0.12); o.x=Math.round(8*(t-0.3)/0.12); } else if(t<1.1) o.x=8; else if(t<1.5) o.x=Math.round(8*(1-eo((t-1.1)/0.4))); }
      else if(s==='sun'){ if(t<0.25) o.y=Math.round(Math.sin(t*60)*0.8)+1; else if(t<0.4) o.x=Math.round(6*eo((t-0.25)/0.15)); else if(t<1.2) o.x=6; else if(t<1.6) o.x=Math.round(6*(1-eo((t-1.2)/0.4))); }
      else { o.y=Math.round(Math.sin(this.t*3)*0.8); } }
    // ตำแหน่งพุ่ง/ระยะ
    _calc(){ this.kx=this.dashTo!=null?this.dashTo:Math.max(0,Math.min(100,Math.round(this.prim.x-22))); }
    puff(x,y,vx,vy,r,life,g=-30,k='f',pal=0){ this.parts.push({x,y,vx,vy,r,life,age:0,g,k,pal}); }
    burst(x,y,n,sp,r0=3,r1=6,up=0,life=0.6,pal=0){ const R=this.r; for(let i=0;i<n;i++){ const a=R()*6.2832, s=sp*(0.25+R()*0.85); this.puff(x+(R()-.5)*4+Math.cos(a)*s*0.05,y+(R()-.5)*4+(Math.sin(a)*s*0.85-up)*0.05,Math.cos(a)*s,Math.sin(a)*s*0.85-up,r0+R()*(r1-r0),life*(0.6+R()*0.8),-20,'f',mx(R,pal)); } }
    sparks(x,y,n,sp,up=20,pal=0){ const R=this.r; for(let i=0;i<n;i++){ const a=R()*6.2832, s=sp*(0.3+R()*0.9); this.parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-up,g:200,age:0,life:0.35+R()*0.5,k:'s',r:1,pal:mx(R,pal)}); } }
    debris(x,n,sp,col){ const R=this.r; for(let i=0;i<n;i++) this.parts.push({x:x+(R()-.5)*26,y:FY-2-R()*30,vx:(R()-.5)*sp,vy:-(40+R()*80),g:260,age:0,life:0.9+R()*0.5,k:'d',col,r:R()<0.4?2:1}); }
    smoke(x,y,n,spread=14){ const R=this.r; for(let i=0;i<n;i++) this.puff(x+(R()-.5)*spread,y+(R()-.5)*spread*0.7,(R()-.5)*24,-(6+R()*18),3+R()*3,0.9+R()*0.7,-4,'m'); }
    ring(x,y,rad,rad2,sq,life,th=2,pal=0){ this.rings.push({x,y,rad,rad2,sq,life,age:0,th,pal}); }
    pillar(x,hz,dt,h=50,w=6,pal=0){ const R=this.r; this.rate('pl'+x,hz,dt,()=>{ this.puff(x+(R()-.5)*w*2,FY-2-R()*h*0.25,(R()-.5)*14,-(70+R()*70)*(h/50),w*0.55+R()*w*0.5,0.4+R()*0.35,-60,'f',mx(R,pal)); }); }
    aura(dt,hz,ox,oy,spd=24,pal=0){ const E=this._edge; if(!E||!E.length) return; const R=this.r; this.rate('aura',hz,dt,()=>{ const e=E[(R()*E.length)|0]; this.puff(CX-32+ox+e[0]+(R()-.5),SY+oy+e[1],(R()-.5)*8,-(spd*0.5+R()*spd),1.2+R()*1.5,0.45+R()*0.4,-30,'f',mx(R,pal)); }); }
    _hit(x,y,big,pal=0){ this.burst(x,y,big?18:7,big?70:50,2.2,big?5:3.4,10,0.4,pal); this.sparks(x,y,big?22:9,big?130:95,15,pal); this.flares.push({x,y,life:big?0.2:0.12,age:0,L:big?20:12,pal:pal>=8?(pal===9?3:0):pal}); this.shAmp=Math.max(this.shAmp,big?2:0.9); this.hs=Math.max(this.hs,big?0.05:0.01); }
    _groundCrack(x0,dir,len,pal,t0){ const cr=rng(11+(dir>0?0:5)); const pts=[[x0,FY-1]]; let px=x0, py=FY-1; for(let i=0;i<len/4;i++){ px+=4*dir; py+=(cr()-.5)*1.6; py=Math.max(FY-3,Math.min(FY+2,py)); pts.push([px,py]); } this.cracks.push({pts,t0,pal});
      for(let b=0;b<5;b++){ const k=3+((b*7+2)%(Math.max(4,pts.length-6))); if(!pts[k]) continue; let bx=pts[k][0], by=pts[k][1]; const bp=[[bx,by]]; const sg=b%2?1:-1; for(let s=0;s<6;s++){ bx+=dir*(2+cr()*2); by+=sg*(1+cr()*1.4); bp.push([bx,by]); } this.cracks.push({pts:bp,t0:t0+0.08,pal:b%2?1:pal}); } }
    update(dt,sprite){
      if(!this.running) return;
      if(sprite&&!this._edge){ const id=sprite.getContext('2d').getImageData(0,0,64,64).data, A=(x,y)=>(x<0||y<0||x>63||y>63)?0:id[(y*64+x)*4+3]; this._edge=[]; for(let y=0;y<64;y++)for(let x=0;x<64;x++) if(A(x,y)>10&&(A(x-1,y)<10||A(x+1,y)<10||A(x,y-1)<10)) this._edge.push([x,y]); }
      let d=dt; if(this.hs>0){ this.hs-=dt; d=dt*0.05; }
      this.t+=d; const t=this.t; this._pose();
      const pd=this.fz?d*0.12:d;
      this.flash=Math.max(0,this.flash-dt/0.18); this.screenFx.flash=Math.min(1,this.flash); this.screenFx.tint=this.skill==='rage'?'255,120,90':'255,236,190'; this.shAmp*=Math.pow(0.0008,dt); const sa=this.shAmp; this.shake.x=Math.round((this.r()-.5)*2*sa); this.shake.y=Math.round((this.r()-.5)*2*sa);
      for(const p of this.parts){ p.age+=pd; p.x+=p.vx*pd; p.y+=p.vy*pd; p.vy+=p.g*pd; if(p.k==='d'&&p.y>FY-1&&p.vy>0){ p.y=FY-1; p.vy*=-0.38; p.vx*=0.6; } }
      this.parts=this.parts.filter(p=>p.age<p.life); for(const r of this.rings) r.age+=pd; this.rings=this.rings.filter(r=>r.age<r.life);
      this.flares=this.flares.filter(f=>(f.age+=pd)<f.life); this.slashes=this.slashes.filter(s=>t-s.t0<s.life);
      ({knee:this._uKnee,elbow:this._uElbow,sun:this._uSun,rage:this._uRage})[this.skill].call(this,dt,d,t);
      const end=this.skill==='rage'?(this.loop?(this.stopAt!==null&&t>=this.stopAt+0.4):t>=DUR.rage):t>=DUR[this.skill];
      if(end){ this.running=false; this.offset.x=this.offset.y=0; this.shake.x=this.shake.y=0; this.spriteAlpha=1; }
    }
    _bolt(x0,y0,x1,y1,pal,t0,life,seg=9){ const R=this.r, pts=[[x0,y0]]; for(let i=1;i<seg;i++){ const q=i/seg; pts.push([x0+(x1-x0)*q+(R()-.5)*14*(1-Math.abs(q-0.5)*0.6),y0+(y1-y0)*q+(R()-.5)*6]); } pts.push([x1,y1]); this.bolts.push({pts,pal,t0,life}); }
    _spire(x,h,w,t0,hold=0.5,pal=3){ this.spires.push({x,h,w,t0,hold,pal}); }
    // ===== เข่าเหินทะลุฟ้า =====
    _uKnee(dt,d,t){ const R=this.r, TXc=this.TX, TYc=this.TY, cx=TXc-6, cy=TYc-4;
      if(t<0.14){ const q=t/0.14; this.aura(d,70+q*150,this.offset.x,this.offset.y,28,9); this.rate('gt',140*q,d,()=>{ const an=R()*6.2832, dd=22+R()*8; this.parts.push({x:CX+Math.cos(an)*dd,y:FY-4+Math.sin(an)*dd*0.3-R()*28,vx:-Math.cos(an)*dd*4,vy:-Math.sin(an)*dd*1.2,g:0,age:0,life:0.25,k:'f',r:1.5+R()*1.4,pal:R()<0.4?2:0}); }); }
      if(this.once('jump',0.14)){ this.flash=0.4; this.shAmp=2; this.ring(CX,FY,3,36,0.3,0.4,2,0); this.ring(CX,FY,2,22,0.3,0.3,2,2); this.burst(CX,FY-2,24,80,2,4.5,3,0.45,9); this.debris(CX,6,100); this.smoke(CX,FY-4,6,24); }
      if(t>0.14&&t<0.36){ this.rate('tr',260,d,()=>{ this.puff(CX+this.offset.x-6+(R()-.5)*10,FY-22+this.offset.y+(R()-.5)*30,-(20+R()*40),30+R()*40,1.6+R()*2.2,0.3,0,'f',mx(R,9)); }); }
      if(this.once('hit',0.34)){ this.flash=1.3; this.hs=0.1; this.shAmp=9;
        this.burst(cx,cy,100,140,3,7,12,0.85,9); this.sparks(cx,cy,90,240,25,9); this.debris(TXc,16,170);
        this.ring(cx,cy,3,40,1.0,0.4,3,0); this.ring(cx,cy,2,26,1.0,0.3,2,2); this.ring(TXc,FY,4,70,0.3,0.55,3,0); this.ring(TXc,FY,2,46,0.3,0.45,2,2);
        this.flares.push({x:cx,y:cy,life:0.36,age:0,L:50,pal:0,cross:true},{x:cx,y:cy,life:0.3,age:0,L:30,pal:2});
        for(let k=0;k<3;k++) this._bolt(cx+(R()-.5)*10,cy,cx+(R()-.5)*50,-4,2,0.34+k*0.03,0.28,10);
        for(let k=0;k<7;k++) this.tend.push({t0:0.34,x:cx,y:cy,ang:k/7*6.2832,L:26+R()*26,pal:k%2?2:0}); }
      for(let k=0;k<9;k++) if(this.once('pr'+k,0.34+k*0.03)){ this.ring(TXc,FY-k*10,5,26-k*1.2,0.28,0.38,2,k%2?2:0); }
      for(let k=0;k<1;k++){} 
      this.others.forEach((o,i)=>{ if(this.once('o'+i,0.42+i*0.05)){ this.burst(o.x,o.y,40,105,2.5,5.5,10,0.65,9); this.sparks(o.x,o.y,36,200,20,9); this.ring(o.x,FY,3,40,0.3,0.45,2,i%2?2:0); this.flares.push({x:o.x,y:o.y,life:0.28,age:0,L:28,pal:0,cross:true}); this._bolt(o.x,o.y,o.x+(R()-.5)*30,-4,2,0.42+i*0.05,0.25,9); for(let k=0;k<6;k++) this.ring(o.x,FY-k*10,4,20-k,0.28,0.32,2,k%2?2:0); this.shAmp=Math.max(this.shAmp,4); } if(this.t>0.42+i*0.05&&this.t<0.8+i*0.05) this.pillar(o.x,200*clamp(1-(this.t-0.42-i*0.05)/0.38),d,40,5,9); });
      if(t>0.34&&t<0.8) this.pillar(TXc,380*clamp(1-(t-0.34)/0.46),d,70,8,9);
      if(t>0.34&&t<0.9) this.rate('up',90,d,()=>{ this.parts.push({x:TXc+(R()-.5)*34,y:FY-2,vx:(R()-.5)*40,vy:-(120+R()*140),g:260,age:0,life:0.9+R()*0.5,k:'d',col:0,r:R()<0.4?2:1}); });
      if(this.once('land',0.95)){ this.ring(CX+this.kx,FY,3,34,0.3,0.4,2,0); this.burst(CX+this.kx,FY-2,22,70,2,4,2,0.4,9); this.smoke(CX+this.kx,FY-4,8,24); this.shAmp=Math.max(this.shAmp,2.5); }
      if(t>1.0&&t<2.0) this.rate('smk',40,d,()=>{ this.smoke(TXc-20+R()*60,FY-6,1,8); });
    }
    // ===== ศอกคู่ผ่าภูผา =====
    _uElbow(dt,d,t){ const R=this.r, x0=CX+34;
      if(t<0.3){ const q=t/0.3; this.aura(d,50+q*150,this.offset.x,this.offset.y,26,8); this.rate('gt',120*q,d,()=>{ const an=R()*6.2832, dd=20+R()*8; this.parts.push({x:CX+Math.cos(an)*dd,y:FY-26+Math.sin(an)*dd*0.7,vx:-Math.cos(an)*dd*4,vy:-Math.sin(an)*dd*3,g:0,age:0,life:0.22,k:'f',r:1.4+R()*1.4,pal:R()<0.4?3:0}); }); }
      if(this.once('slam',0.34)){ this.flash=1.0; this.hs=0.08; this.shAmp=8; this.ring(x0,FY,3,48,0.3,0.45,3,0); this.ring(x0,FY,2,30,0.3,0.35,2,3); this.burst(x0,FY-4,60,120,2.5,5.5,10,0.7,8); this.sparks(x0,FY-4,50,200,30,8); this.debris(x0,14,150,0); this.flares.push({x:x0,y:FY-6,life:0.3,age:0,L:36,pal:0,cross:true}); this.smoke(x0,FY-4,8,28);
        this._groundCrack(x0,1,this.W-x0+6,0,0.34); this._groundCrack(x0,-1,26,3,0.34);
        const reach=this.W-12; let k=0; for(let x=x0+14;x<reach;x+=17){ const dist=x-x0, ts=0.36+dist/420; this._spire(x,16+((k*7)%9)+Math.min(14,dist*0.08),5+((k*3)%3),ts,0.55,3); k++; } }
      for(let i=0;i<this.spires.length;i++){ const sp=this.spires[i]; if(sp&&this.once('sp'+i,sp.t0)){ this.sparks(sp.x,FY-8,6,110,40,8); this.shAmp=Math.max(this.shAmp,1.4); this.burst(sp.x,FY-4,4,40,1.5,3,6,0.35,8); } }
      this.others.concat([{x:this.TX,y:this.TY}]).forEach((o,i)=>{ const ts=0.36+(o.x-x0)/420+0.02; if(o.x>x0&&this.once('big'+i,ts)){ this._spire(o.x,46,9,ts,0.6,3); this._hit(o.x,o.y,true,8); this.ring(o.x,FY,3,36,0.3,0.4,2,0); this.debris(o.x,8,120,0); this.hs=Math.max(this.hs,0.03); this.shAmp=Math.max(this.shAmp,4); this.flares.push({x:o.x,y:o.y,life:0.22,age:0,L:24,pal:0,cross:true}); } });
      if(t>0.5&&t<1.6) this.rate('smk',44,d,()=>{ this.smoke(x0+R()*(this.W-x0-10),FY-6,1,8); });
    }
    // ===== หมัดสุริยันทลายโลก =====
    _uSun(dt,d,t){ const R=this.r, TXc=this.TX, TYc=this.TY, fx0=CX+14, fy0=FY-30;
      if(t<0.25){ const q=t/0.25; this.sunR=3+q*9; this.aura(d,60+q*160,this.offset.x,this.offset.y,26,0); this.rate('gt',180*q,d,()=>{ const an=R()*6.2832, dd=30+R()*14; this.parts.push({x:fx0+Math.cos(an)*dd,y:fy0+Math.sin(an)*dd*0.8,vx:-Math.cos(an)*dd*4.2,vy:-Math.sin(an)*dd*3.4,g:0,age:0,life:0.24,k:'f',r:1.4+R()*1.6,pal:R()<0.4?1:0}); }); }
      if(this.once('rel',0.25)){ this.flash=0.7; this.shAmp=3; this.ring(fx0,fy0,3,34,0.8,0.3,2,0); this.burst(fx0,fy0,40,100,2.5,5,6,0.5,8); this.sparks(fx0,fy0,40,160,20,8); this.sunR=14; }
      if(this.once('fist',0.32)){ this.fist={t0:0.32,x:TXc-18,tx:TXc-18,ty:TYc-8}; }
      if(t>0.25&&t<0.5){ this.sunR=14+Math.min(20,(t-0.25)*100); }
      if(this.once('imp',0.5)){ const x=TXc, y=TYc; this.flash=1.6; this.hs=0.15; this.shAmp=13; this.sunR=34;
        this.burst(x,y,130,150,3,8,14,0.95,8); this.sparks(x,y,120,260,25,8); this.debris(x,22,190,0);
        this.ring(x,y,3,44,1.0,0.42,3,0); this.ring(x,y,2,30,1.0,0.32,2,1); this.ring(x,FY,4,84,0.3,0.6,3,0); this.ring(x,FY,2,56,0.3,0.5,2,1);
        this.flares.push({x,y,life:0.4,age:0,L:60,pal:0,cross:true},{x,y,life:0.3,age:0,L:36,pal:1});
        this._groundCrack(x,1,this.W-x+6,0,0.5); this._groundCrack(x,-1,x+6,1,0.5);
        for(let k=0;k<12;k++) this.tend.push({t0:0.5,x,y,ang:k/12*6.2832+(R()-.5)*0.4,L:30+R()*36,pal:k%3===0?1:0}); this.smoke(x,FY-4,14,44);
        this.others.forEach((o,i)=>{ this.burst(o.x,o.y,44,110,2.5,6,10,0.7,8); this.sparks(o.x,o.y,40,210,20,8); this.ring(o.x,FY,3,44,0.3,0.45,2,i%2?1:0); this.flares.push({x:o.x,y:o.y,life:0.3,age:0,L:30,pal:0,cross:true}); }); }
      for(const [k,tt,rad] of [[0,0.58,60],[1,0.66,88],[2,0.74,120]]) if(this.once('sw'+k,tt)){ this.ring(this.TX,FY,3,rad,0.3,0.5,3,k%2?1:0); this.shAmp=Math.max(this.shAmp,4); this.debris(this.TX,6,120,0); }
      if(t>0.5&&t<1.0) this.pillar(TXc,420*clamp(1-(t-0.5)/0.5),d,80,10,8);
      if(t>0.75&&t<1.0) this.rate('fd',80,d,()=>{ if(this.fist) this.parts.push({x:this.fist.tx+(R()-.2)*80,y:this.fist.ty+(R()-.5)*44,vx:(R()-.3)*50,vy:-(R()*60),g:80,age:0,life:0.5,k:'s',r:1,pal:R()<0.4?1:0}); });
      if(t>1.0) this.sunR=Math.max(0,this.sunR-d*70);
      if(t>0.6&&t<1.9) this.rate('smk',46,d,()=>{ this.smoke(TXc-24+R()*80,FY-6,1,8); });
    }
    // ===== ร่างอสุราแดง (บัฟ) =====
    _fistPos(i,t){ const age=t-this.swingT, base=Math.sin(t*1.4)*0.25, a=i/6*6.2832+base+t*0.6; let x=CX-6+Math.cos(a)*38, y=FY-34+Math.sin(a)*24; let p=0;
      if(age>=0&&age<0.22){ p=age<0.1?eo(age/0.1):1-(age-0.1)/0.12; x+=p*12*(Math.cos(a)>-0.3?1:0.4); y+=0; } else p=0; return {x,y,p,a}; }
    _uRage(dt,d,t){ const R=this.r;
      if(this.once('cast',0)){ this.flash=0.6; this.shAmp=2.5; this.ring(CX,FY,3,46,0.3,0.5,3,1); this.ring(CX,FY,2,30,0.3,0.4,2,0); this.burst(CX,FY-28,36,90,2.5,5.5,6,0.5,8); this.sparks(CX,FY-26,36,140,22,8); }
      if(this.stopAt===null) this.aura(d,46,this.offset.x,this.offset.y,26,8);
      const sw=t>=0.8?Math.floor((t-0.8)/1.0):-1; if(sw>this.swn){ this.swn=sw; this.swingT=t; this.flares.push({x:CX+28,y:FY-30,life:0.2,age:0,L:20,pal:0}); this.sparks(CX+28,FY-30,12,110,10,8); this.ring(CX+20,FY-2,3,24,0.3,0.3,2,1); this.shAmp=Math.max(this.shAmp,1); }
      this.rate('fl',34,d,()=>{ const E=this._edge; if(!E||!E.length) return; const e=E[(R()*E.length)|0]; this.puff(CX-32+this.offset.x+e[0],SY+this.offset.y+e[1],(R()-.5)*8,-(14+R()*26),1.4+R()*1.6,0.5+R()*0.4,-26,'f',R()<0.5?1:3); });
      this.rate('gr',20,d,()=>{ const an=R()*6.2832; this.puff(CX+Math.cos(an)*24,FY-1+Math.sin(an)*7,0,-(10+R()*24),1.2+R()*1.2,0.5+R()*0.4,-20,'f',R()<0.5?1:0); });
    }

    // ===== วาด =====
    _px(ctx,x,y,pi,i,a){ ctx.fillStyle=fs(pi,i,a); ctx.fillRect(Math.round(x),Math.round(y),1,1); }
    _disc(ctx,x,y,r,q,a,pi){ x=Math.round(x); y=Math.round(y); const Rr=Math.ceil(r); for(let dy=-Rr;dy<=Rr;dy++)for(let dx=-Rr;dx<=Rr;dx++){ const dd=Math.sqrt(dx*dx+dy*dy); if(dd>r) continue; const tt=clamp(q*0.9+dd/r*0.5); ctx.fillStyle=fs(pi,1+((tt*4.4)|0),a); ctx.fillRect(x+dx,y+dy,1,1); } }
    _line(ctx,x0,y0,x1,y1,pi,i,a){ const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0))|0; for(let k=0;k<=n;k++){ const q=n?k/n:0; this._px(ctx,x0+(x1-x0)*q,y0+(y1-y0)*q,pi,i,a); } }
    _arc(ctx,o){ const {cx,cy,rx,ry,a0,a1,head,tail,th,pal,alpha,half}=o; const n=Math.max(12,Math.round(Math.abs(a1-a0)*Math.max(rx,ry)*1.4));
      for(let i=0;i<=n;i++){ const u=i/n; if(u>head||u<head-tail) continue; const pos=(u-(head-tail))/tail, an=a0+(a1-a0)*u, s=Math.sin(an); if(half==='back'&&s>=0) continue; if(half==='front'&&s<0) continue;
        const w=th*Math.pow(pos,0.6), bx=cx+Math.cos(an)*rx, by=cy+s*ry, nx=Math.cos(an), ny=s*(ry/rx);
        for(let k=-Math.ceil(w);k<=Math.ceil(w);k++){ const kk=Math.abs(k)/(w+0.01); if(kk>1.05) continue; const idx=kk<0.25?0:(kk<0.5?1:(kk<0.8?2:3)); this._px(ctx,bx+nx*k,by+ny*k,pal,idx,alpha*(0.25+0.75*pos)); } } }
    _ghost(ctx,sprite,dx,dy,al,col){ if(!this._tint){ this._tint=document.createElement('canvas'); this._tint.width=this._tint.height=64; }
      const tc=this._tint.getContext('2d'); tc.globalCompositeOperation='source-over'; tc.clearRect(0,0,64,64); tc.drawImage(sprite,0,0); tc.globalCompositeOperation='source-in'; tc.fillStyle=col; tc.fillRect(0,0,64,64);
      ctx.save(); ctx.globalAlpha=al; ctx.drawImage(this._tint,Math.round(CX-32+dx),Math.round(SY+dy)); ctx.restore(); }
    // กำปั้นพิกเซล 16x10 หันขวา · s = ขนาดต่อช่อง · pal/a
    _fistCells(){ if(this._fc) return this._fc; const S=new Set(), k=(x,y)=>x+','+y; for(let gy=0;gy<10;gy++)for(let gx=0;gx<11;gx++){ const u=(gx-5)/6.3, v=(gy-4.5)/5.2; if(u*u+v*v<=1) S.add(k(gx,gy)); }
      for(let f=0;f<4;f++)for(let r=0;r<2;r++)for(let gx=9;gx<=14;gx++){ const gy=1+f*2+r; if(gx===14&&r===0&&f===0) continue; if(gx===14&&r===1&&f===3) continue; if(gx===14&&(r===0&&f>0)&&false) continue; S.add(k(gx,gy)); }
      const out=[]; for(const s of S){ const [gx,gy]=s.split(',').map(Number); const edge=!S.has(k(gx-1,gy))||!S.has(k(gx+1,gy))||!S.has(k(gx,gy-1))||!S.has(k(gx,gy+1)); let i;
        if(edge) i=(gy>=6||gx<=1)?5:4; else if(gx>=9&&gy%2===1&&gy>1) i=4; else if(gx>=9){ i=gy%2===1?0:1; if(gx>=13) i=2; } else { const sh=gy/9*0.6+(1-gx/10)*0.4; i=1+Math.min(2,(sh*3.4)|0); }
        out.push([gx,gy,i]); } return this._fc=out; }
    _fist(ctx,x,y,s,pal,a,mode){ const cw=Math.ceil(s); for(const [gx,gy,i] of this._fistCells()){ ctx.fillStyle=fs(pal,mode==='ghost'?Math.min(4,i):i,a); ctx.fillRect(Math.round(x+(gx-7)*s),Math.round(y+(gy-5)*s),cw,cw); } }
    _spireDraw(ctx,sp){ const t=this.t, age=t-sp.t0; if(age<0) return; const g=eo(clamp(age/0.12)), sink=age>sp.hold?clamp((age-sp.hold)/0.45):0, h=Math.round(sp.h*g*(1-sink)); if(h<1) return; const fade=1-sink*0.5;
      for(let k=0;k<h;k++){ const w=Math.max(0.5,sp.w*0.5*(1-Math.pow(k/(h+1),1.3))); const y=FY-k; for(let dx=-Math.ceil(w);dx<=w;dx++){ const edge=Math.abs(dx)>=w-0.7; const j=((k*5+sp.x)%7)<2?1:0; this._px(ctx,sp.x+dx+(k>h*0.6?((sp.x%3)-1)*(k>h*0.8?1:0):0),y,sp.pal,edge?4:(dx<0?(j?3:2):3),fade); } }
      this._px(ctx,sp.x,FY-h,sp.pal,1,fade); for(let dx=-1;dx<=1;dx++) this._px(ctx,sp.x+dx,FY-h+1,sp.pal,2,fade); }
    drawBack(ctx,sprite){
      if(!this.running) return; const t=this.t, sk=this.skill; this.screenFx.desat=0; this.screenFx.dim=0; this.screenFx.skyDim=0; const HF=this.hostScreenFx;
      if(sk==='sun'){ const dk=clamp((t-0.25)/0.1)*clamp((1.35-t)/0.45); if(HF) this.screenFx.skyDim=0.5*dk; else if(dk>0){ ctx.fillStyle=`rgba(24,10,4,${0.5*dk})`; ctx.fillRect(-8,-8,this.W+16,FY+8); } }
      if(sk==='knee'&&t>0.3){ const dk=clamp((t-0.34)/0.08)*clamp((1.2-t)/0.5); if(HF) this.screenFx.skyDim=0.3*dk; else if(dk>0){ ctx.fillStyle=`rgba(8,16,40,${0.3*dk})`; ctx.fillRect(-8,-8,this.W+16,FY+8); } }
      for(const c of this.cracks){ const age=t-c.t0; if(age<0) continue; const grow=clamp(age/0.3), cool=clamp(age/1.6), n=Math.max(1,(c.pts.length*grow)|0);
        for(let i=0;i<n-1;i++){ const a=c.pts[i],b=c.pts[i+1]; this._line(ctx,a[0],a[1]+1,b[0],b[1]+1,c.pal,5,(1-cool*0.5)*0.9); this._line(ctx,a[0],a[1],b[0],b[1],c.pal,cool<0.25?1:(cool<0.6?2:3),1-cool*0.7); } }
      const circ=(cx,rad,a,spin,ticks,pal)=>{ for(let i=0;i<ticks*3;i++){ if(i%3===2) continue; const an=i/(ticks*3)*6.2832+spin; this._px(ctx,cx+Math.cos(an)*rad,FY+Math.sin(an)*rad*0.3,pal,i%6<3?1:2,a); } for(let i=0;i<ticks;i++){ const an=i/ticks*6.2832+spin, c=Math.cos(an), s=Math.sin(an)*0.3; this._line(ctx,cx+c*(rad-3),FY+s*(rad-3),cx+c*(rad+3),FY+s*(rad+3),pal,0,a*0.9); } };
      if(sk==='knee'&&t<0.9){ const q=clamp(t/0.14)*(t>0.3?clamp(1-(t-0.3)/0.5):1); circ(CX,22*q+3,0.8*q,t*3,14,2); circ(CX,12*q+2,0.8*q,-t*4,8,0); }
      if(sk==='elbow'&&t<0.9){ const q=clamp(t/0.2)*(t>0.34?clamp(1-(t-0.34)/0.5):1); circ(CX,22*q+3,0.8*q,t*2,14,3); circ(CX,12*q+2,0.8*q,-t*3,8,0); circ(CX+34,22*clamp((t-0.34)/0.2)*(t<1.2?1:0)+1,0.6*clamp((t-0.34)/0.2)*clamp((1.2-t)/0.4),t*2,14,3); }
      if(sk==='sun'&&t<1.1){ const q=clamp(t/0.2)*(t>0.5?clamp(1-(t-0.5)/0.6):1); circ(CX,24*q+3,0.8*q,t*2,14,0); circ(CX,13*q+2,0.8*q,-t*3,8,1); circ(this.TX,40*clamp((t-0.45)/0.25)*(t<1.1?1:0)+1,0.65*clamp((t-0.45)/0.25)*clamp((1.1-t)/0.3),-t*2,18,0); }
      if(sk==='rage'){ const q=clamp(t/0.4)*(this.stopAt!==null?clamp(1-(t-this.stopAt)/0.4):1); circ(CX,26*q+2,0.75*q,t*1.6,14,1); circ(CX,14*q+1,0.75*q,-t*2.2,8,0);
        const pu=0.5+0.5*Math.sin(t*6); const ox=this.offset.x, oy=this.offset.y; for(const [dx,dy] of [[-2,0],[2,0],[0,-2],[0,2]]) this._ghost(ctx,sprite,ox+dx,oy+dy,q*(0.35+0.25*pu),'rgb(255,50,30)'); this._ghost(ctx,sprite,ox,oy-1,q*0.22*pu,'rgb(255,200,80)'); }
      if(sk==='knee'&&t>0.14&&t<0.36){ for(let n=1;n<=5;n++) this._ghost(ctx,sprite,this.offset.x-n*3,this.offset.y+n*3,0.3*(1-n/6),n%2?'rgb(255,214,80)':'rgb(140,210,255)'); }
      if(sk==='elbow'&&t>0.3&&t<0.5){ for(let n=1;n<=3;n++) this._ghost(ctx,sprite,this.offset.x-n*3,this.offset.y,0.26*(1-n/4),'rgb(255,190,90)'); }
      for(const sp of this.spires) this._spireDraw(ctx,sp);
    }
    draw(ctx,sprite){
      if(!this.running) return; const t=this.t, sk=this.skill;
      for(const p of this.parts){ if(p.k!=='m') continue; const q=p.age/p.life, rx=Math.max(1,Math.round(p.r*(1+q*0.9))), ry=Math.max(1,Math.round(rx*0.75)), px0=Math.round(p.x), py0=Math.round(p.y);
        for(let dy=-ry;dy<=ry;dy++)for(let dx=-rx;dx<=rx;dx++){ const e=(dx/rx)**2+(dy/ry)**2; if(e>1) continue; if(e>0.55&&((dx+dy)&1)) continue; ctx.fillStyle=e<0.45?`rgba(120,92,66,${0.34*(1-q)})`:`rgba(70,50,36,${0.3*(1-q)})`; ctx.fillRect(px0+dx,py0+dy,1,1); } }
      for(const rg of this.rings){ const q=rg.age/rg.life, rad=rg.rad+(rg.rad2-rg.rad)*eo(q), a=(1-q)*clamp(q*7); for(let th=0;th<rg.th;th++){ const rr=rad-th, n=Math.max(24,Math.round(rr*2.4)); for(let i=0;i<n;i++){ const an=i/n*6.2832; this._px(ctx,rg.x+Math.cos(an)*rr,rg.y+Math.sin(an)*rr*rg.sq,rg.pal,th===0?(q<0.4?0:2):(q<0.5?3:4),a*(th===0?1:0.8)); } } }
      // กำปั้นทองยักษ์ (sun)
      if(sk==='sun'&&this.fist){ const f=this.fist, age=t-f.t0, drop=clamp(age/0.18), y=-70+(f.ty+70)*ei(drop), fade=age>0.55?clamp(1-(age-0.55)/0.35):1, big=5; if(fade>0){ ctx.save(); ctx.globalCompositeOperation='lighter'; const g=ctx.createRadialGradient(f.tx,y,0,f.tx,y,60); g.addColorStop(0,`rgba(255,220,100,${0.22*fade})`); g.addColorStop(1,'rgba(255,160,40,0)'); ctx.fillStyle=g; ctx.fillRect(f.tx-60,y-60,120,120); ctx.restore();
        if(drop<1){ for(let n=1;n<=6;n++) this._fist(ctx,f.tx,y-n*9,big,0,0.22*(1-n/7),'ghost'); }
        this._fist(ctx,f.tx,y,big,0,fade); } }
      ctx.save(); ctx.globalCompositeOperation='lighter';
      const nf=this.parts.reduce((n,p)=>n+(p.k==='f'),0), df=Math.min(1,130/Math.max(1,nf)); for(const p of this.parts){ if(p.k!=='f') continue; const q=p.age/p.life; this._disc(ctx,p.x,p.y,Math.max(0.6,p.r*Math.pow(1-q,0.6)),q,Math.min(1,(1-q)*1.5)*0.62*df,p.pal||0); }
      const glow=(x,y,r,a,pi)=>{ const g=ctx.createRadialGradient(x,y,0,x,y,r), c=PAL[pi||0][2]; g.addColorStop(0,`rgba(${c[0]},${c[1]},${c[2]},${a})`); g.addColorStop(1,`rgba(${c[0]>>1},${c[1]>>1},${c[2]},0)`); ctx.fillStyle=g; ctx.fillRect(x-r,y-r,r*2,r*2); };
      // สุริยัน
      if(sk==='sun'&&this.sunR>0){ const q=clamp((t-0.25)/0.25), sx=t<0.25?CX+14:CX+14+(this.TX-CX-14)*eo(q), sy=t<0.25?FY-30:(FY-30)+(16-(FY-30))*eo(q), R0=this.sunR, a=t<1.0?1:clamp(1-(t-1.0)/0.5);
        glow(sx,sy,R0*2.4,0.55*a,0); for(let k=0;k<24;k++){ const an=k/24*6.2832+t*0.8, L=R0*(1.5+0.6*Math.sin(k*2.1+t*8)), c=Math.cos(an), s=Math.sin(an); for(let r=R0*0.9;r<L;r+=1) this._px(ctx,sx+c*r,sy+s*r,0,r<R0*1.2?1:2,a*(1-(r-R0*0.9)/(L-R0*0.9+1))); }
        this._disc(ctx,sx,sy,R0*0.8,0.25,a,0); glow(sx,sy,R0,0.7*a,0); }
      // สายฟ้า
      for(const b of this.bolts){ const age=t-b.t0; if(age<0||age>b.life) continue; const q=age/b.life, a=1-q, g=clamp(age/0.05), n=Math.max(1,(b.pts.length*g)|0); for(let i=0;i<n-1;i++){ const A=b.pts[i],B=b.pts[i+1]; this._line(ctx,A[0],A[1],B[0],B[1],b.pal,0,a); this._line(ctx,A[0]-1,A[1],B[0]-1,B[1],b.pal,2,a*0.7); this._line(ctx,A[0]+1,A[1],B[0]+1,B[1],b.pal,3,a*0.55); } const m=b.pts[Math.min(n-1,b.pts.length-1)]; glow(m[0],m[1],14,0.35*a,b.pal); }
      for(const f of this.flares){ const q=f.age/f.life, L=f.L*(0.4+q*0.9), a=(1-q);
        for(let k=0;k<8;k++){ const an=k*0.7854, len=L*(k%2?0.5:1); for(let s=2;s<len;s++){ this._px(ctx,f.x+Math.cos(an)*s,f.y+Math.sin(an)*s*0.9,f.pal,s<len*0.5?0:1,a*(1-s/len)); } }
        if(f.cross){ this._line(ctx,f.x-L*1.7,f.y,f.x+L*1.7,f.y,f.pal,0,a); this._line(ctx,f.x,f.y-L*1.1,f.x,f.y+L*1.1,f.pal,0,a); }
        glow(f.x,f.y,L*0.7,0.8*a,f.pal); }
      for(const td of this.tend){ const age=t-td.t0; if(age<0||age>0.6) continue; const q=age/0.6, L=td.L*eo(Math.min(1,age/0.18)), c=Math.cos(td.ang), s=Math.sin(td.ang); for(let k=3;k<L;k++){ const w=Math.sin(k*0.45+age*20)*1.2; this._px(ctx,td.x+c*k-s*w,td.y+s*k*0.8+c*w,td.pal,k<L*0.45?1:2,(1-q)*(1-k/(L+1))); } }
      // กำปั้นวิญญาณ (rage)
      if(sk==='rage'){ const q=clamp(t/0.4)*(this.stopAt!==null?clamp(1-(t-this.stopAt)/0.4):1);
        for(let i=0;i<6;i++){ const p=this._fistPos(i,t); glow(p.x,p.y,16,0.3*q,i%2?1:0); } }
      ctx.restore();
      if(sk==='rage'){ const q=clamp(t/0.4)*(this.stopAt!==null?clamp(1-(t-this.stopAt)/0.4):1);
        const arr=[0,1,2,3,4,5].map(i=>({i,p:this._fistPos(i,t)})).sort((a,b)=>Math.sin(a.p.a)-Math.sin(b.p.a));
        for(const {i,p} of arr){ const pal=i%2?1:0; if(p.p>0) for(let n=1;n<=3;n++) this._fist(ctx,p.x-n*4,p.y,1,pal,0.25*q*(1-n/4),'ghost'); this._fist(ctx,p.x,p.y,1.2,pal,0.9*q,'norm'); } }
      for(const p of this.parts){ const q=p.age/p.life;
        if(p.k==='s'){ this._px(ctx,p.x,p.y,p.pal||0,q<0.4?0:(q<0.7?1:2),1-q); this._px(ctx,p.x-p.vx*0.02,p.y-p.vy*0.02,p.pal||0,2,0.7*(1-q)); }
        else if(p.k==='d'){ ctx.fillStyle=`rgba(${p.col===0&&p.r>1?'150,112,70':'110,80,52'},${1-q*0.6})`; ctx.fillRect(Math.round(p.x),Math.round(p.y),p.r,p.r); } }
      if(this.flash>0&&!this.hostScreenFx){ ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.fillStyle=`rgba(${sk==='rage'?'255,120,90':'255,236,190'},${0.34*Math.min(1,this.flash)})`; ctx.fillRect(-8,-8,this.W+16,this.H+16); ctx.restore(); }
    }
  }
