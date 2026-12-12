// @ts-nocheck — พอร์ตตรง ๆ จากไฟล์เอฟเฟกต์ที่ผู้ใช้ส่งมา (purple_aura_vfx.js ห้ามแก้ตรรกะภาพ) · ใช้กับ costumeAura.ts
const __root: any = {};
// PurpleAuraVfx — ออร่าม่วง สไตล์บัฟ 'ลมปราณพงไพร' ของฤาษี V2 (ใช้สกิล 'aura' ด้วย {loop:true} = ออร่าคอสตูมค้างตัว; fx.stop() เพื่อปิด)
// ใช้: fx=new PurpleAuraVfx('aura',seed,{w:144,loop:true}); fx.start(); ทุกเฟรม: fx.update(dt,spriteCanvas68); fx.drawBack(ctx,sprite); วาดตัวละครที่ (38+fx.offset.x,33+fx.offset.y); fx.draw(ctx,sprite)
// สร้าง instance แยกต่อทิศ/สไปรต์ (ขอบสไปรต์ถูกแคชตอน update ครั้งแรก) · ส่วนที่เหลือของคำอธิบายด้านล่างเป็นของต้นฉบับ
// HermitV2ThunderVfx "พงไพรพิโรธ" — ฤาษีเอก (นักเวท/ซัพพอร์ต คลาส 2, Lv.60) ชุดเวอร์ (Canvas 2D พิกเซลอาร์ต · 1 หน่วย = 1 พิกเซลโลกเกม)
//   'orb'   วิญญาณพงไพรพุ่งล่า     : ปล่อยดวงวิญญาณเรืองแสงโค้งไล่ล่าศัตรูทุกตัว แล้วดวงใหญ่ซัดปิดท้าย ระเบิดเป็นใบไม้และแสง
//   'bloom' ฝนทิพย์ชโลมพงไพร (ฮีลหมู่) : วงรูนมรกตแผ่จากตัว ฝนแสงตกทั่วพื้นที่ ใต้เท้าตัวเองและเพื่อนร่วมปาร์ตี้ทุกคนมีดอกไม้บานพร้อมแสงฮีลและเครื่องหมาย + ลอยขึ้น · opts.allies=[{x,y}] (ไม่ส่ง=เพื่อน 2 คน, []=ฮีลตัวเองคนเดียว)
//   'storm' พายุป่าหมื่นใบ (ปิดเกม)  : ฟ้าเขียวมืด พายุใบไม้ยักษ์เกลียวหมุนที่ศัตรูทุกตัว ตัดซ้ำรัวๆ แล้วระเบิดปิด ฝนแสงทองโปรยลงฝั่งเรา
//   'aura'  ลมปราณพงไพร (บัฟ)      : ตัวเรืองเขียวทอง ดวงวิญญาณ 6 ดวงลอยวน ใบไม้ปลิว ทุกวินาทีมีคลื่นฮีลแผ่ที่พื้น · opts.loop=true ค้างจนสั่ง fx.stop()
// ออกแบบหันขวา (E) — ทิศซ้ายให้เกมกลับด้านทั้งฉาก · เอฟเฟ็กต์เป็นโค้ดทั้งหมด (ไม่ฝังลงสไปรต์) · ไม่มีรูปบุคคลศักดิ์สิทธิ์/เทพ
// ผืนผ้าใบ w×h (ค่าเริ่ม 192x112; ควรกว้างอย่างน้อย CX+reach+16) · ตัวละคร (เซลล์ 68) วางที่ (CX-34+offset.x, SY+offset.y) · CX=72 SY=33 เท้า y=88
// opts: {targets:[{x,y}], tilePx(32), reach(7 ช่อง), hostScreenFx, w, h, loop}
//   targets = ศัตรูจริง x=พิกเซลข้างหน้า(+)/หลัง(−)ตัวละคร, y=ความสูงกลางตัวเหนือพื้น · เป้าหลัก = ตัวที่ใกล้สุดข้างหน้า · ที่เหลือโดนด้วย · ไม่ส่ง = เป้าจำลอง 1 ตัว (x=44)
// ใช้: fx.start(); ทุกเฟรม: fx.update(dt,sprite); ctx.translate(fx.shake.x,fx.shake.y); fx.drawBack(ctx,sprite);
//   วาดตัวละคร (ตำแหน่ง + fx.offset, ท่า fx.poseKey()) แล้ว fx.draw(ctx,sprite) · hostScreenFx=true → อ่าน fx.screenFx {flash,tint,desat,dim,skyDim} ไปวาดทั้งจอเอง
(function (root) {
  const CX=72, SY=33, FY=88, TX=CX+44, TY=64, W=192, H=112;
  const PAL=[
[[245,235,255],[210,175,255],[165,110,245],[120,65,215],[78,36,150],[40,18,86]],
[[255,240,255],[250,190,250],[235,130,235],[200,80,195],[140,44,135],[76,22,76]],
[[245,235,255],[210,175,255],[165,110,245],[120,65,215],[78,36,150],[40,18,86]],
[[215,200,250],[170,150,235],[130,110,210],[96,76,175],[66,50,128],[38,30,78]]];       // 3 เถาวัลย์/เปลือกไม้
  const DUR={orb:2.2,bloom:2.4,storm:2.8,aura:3.0};
  const NAME={orb:'วิญญาณพงไพรพุ่งล่า',bloom:'ฝนทิพย์ชโลมพงไพร (ฮีลหมู่)',storm:'พายุป่าหมื่นใบ (ปิดเกม)',aura:'ลมปราณพงไพร (บัฟ)'};
  const HP={IDLE:[46,38],PREP:[52,36],LOW:[48,40],LOW2:[50,40],CAST:[60,36],CAST2:[57,38],RAISE:[53,38],RAISE2:[53,38],POINT:[58,33],POINT2:[59,33],THRUST:[64,41],THRUST2:[66,40],SWING:[46,12],SWING2:[57,34],THROW:[57,34],THROW2:[57,34]};
  // pal 8 = สลับมรกต/ทอง · pal 9 = สลับทอง/กลีบดอก
  const mx=(R,p)=>p===8?(R()<0.35?1:0):p===9?(R()<0.4?1:2):p;
  function rng(seed){ let a=seed>>>0; return ()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)), eo=q=>1-Math.pow(1-q,3), ei=q=>q*q*q;
  const STY=PAL.map(P=>P.map(c=>Array.from({length:9},(_,k)=>`rgba(${c[0]},${c[1]},${c[2]},${k/8})`)));
  const fs=(pi,i,a)=>STY[pi][Math.max(0,Math.min(5,i))][Math.max(0,Math.min(8,Math.round(a*8)))];
  class HermitV2ThunderVfx {
    constructor(skill='orb', seed=5, opts={}){ this.skill=skill; this.seed=seed; this.loop=!!opts.loop; this.running=false; this.shake={x:0,y:0}; this.offset={x:0,y:0}; this.spriteAlpha=1;
      this.W=opts.w||192; this.H=opts.h||112; this.tilePx=opts.tilePx||32; this.reach=opts.reach||7*this.tilePx; this.hostScreenFx=!!opts.hostScreenFx;
      this.screenFx={flash:0,tint:'210,170,255',desat:0,dim:0,skyDim:0};
      this.setTargets(opts.targets); this.setAllies(opts.allies); this.reset(); }
    // targets = ศัตรูจริง [{x: พิกเซลข้างหน้า(+)/หลัง(−)ตัวละคร, y: ความสูงกึ่งกลางตัวเหนือพื้น}] · เป้าหลัก = ตัวที่ใกล้สุดข้างหน้า · ที่เหลือโดนด้วย · ไม่ส่ง = เป้าจำลอง 1 ตัวหน้า 44px
    setTargets(list){ let L=(list&&list.length?list:[{x:44,y:24}]).filter(t=>t.x>-24&&t.x<=this.reach); if(!L.length) L=[{x:Math.min(44,this.reach),y:24}];
      const fwd=L.filter(t=>t.x>=0).sort((a,b)=>a.x-b.x), back=L.filter(t=>t.x<0); const prim=(fwd[0]||back[0]); const rest=L.filter(t=>t!==prim);
      this.prim=prim; this.TX=CX+prim.x; this.TY=FY-prim.y; this.others=rest.map(t=>({x:CX+t.x,y:FY-t.y})); this.dashX=0; }
    static get DURATION(){ return DUR; } static get NAMES(){ return NAME; } static get SIZE(){ return {w:W,h:H,cx:CX,sy:SY,cell:68}; }
    reset(){ this.r=rng(this.seed); this.t=0; this.parts=[]; this.fired={}; this.acc={}; this.flash=0; this.shAmp=0; this.hs=0; this.fz=0; this.rings=[]; this.flares=[]; this.slashes=[]; this.cracks=[]; this.tend=[]; this.lines=[]; this.beams=[]; this.skyCr=[]; this.wisps=[]; this.imp=[]; this.pil=[]; this.vines=[]; this.torn=[]; this.blooms=[]; this._edge=null; this.swn=-1; this.swingT=-9; this.stopAt=null; }
    start(){ this.reset(); this.running=true; this._pose(); }
    stop(){ if(this.running&&this.stopAt===null) this.stopAt=this.t; }
    get active(){ return this.running; } get duration(){ return this.loop&&this.skill==='aura'?Infinity:DUR[this.skill]; }
    once(k,tt){ if(this.t>=tt&&!this.fired[k]){ this.fired[k]=1; return true;} return false; }
    rate(k,hz,dt,fn){ this.acc[k]=(this.acc[k]||0)+hz*dt; while(this.acc[k]>=1){ this.acc[k]-=1; fn(); } }
    poseKey(){ const t=this.t, s=this.skill;
      if(s==='orb'){ if(t<0.08) return 'PREP'; if(t<0.2) return 'CAST2'; if(t<0.9) return 'CAST'; }
      else if(s==='bloom'){ if(t<0.08) return 'PREP'; if(t<0.9) return 'RAISE'; if(t<1.4) return 'RAISE2'; }
      else if(s==='storm'){ if(t<0.1) return 'CAST2'; if(t<1.25) return 'RAISE'; if(t<1.6) return 'RAISE2'; }
      else if(s==='aura'){ if(t<0.3) return 'RAISE2'; }
      return 'IDLE'; }
    _pose(){ const t=this.t, o=this.offset, s=this.skill; o.x=0; o.y=0; this.spriteAlpha=1;
      if(s==='orb'){ if(t<0.08) o.y=1; else if(t<0.9) o.x=Math.round(2*Math.min(1,(t-0.08)/0.1)); }
      else if(s==='bloom'){ if(t<0.08) o.y=1; else if(t<1.0) o.y=-Math.round(Math.abs(Math.sin(t*4))*1.2); }
      else if(s==='storm'){ if(t<0.1) o.y=1; else if(t<1.25) o.y=-Math.round(Math.abs(Math.sin(t*5))*1.5); }
      else { o.y=Math.round(Math.sin(this.t*3)*0.8); } }
    puff(x,y,vx,vy,r,life,g=-30,k='f',pal=0){ this.parts.push({x,y,vx,vy,r,life,age:0,g,k,pal}); }
    burst(x,y,n,sp,r0=3,r1=6,up=0,life=0.6,pal=0){ const R=this.r; for(let i=0;i<n;i++){ const a=R()*6.2832, s=sp*(0.25+R()*0.85); this.puff(x+(R()-.5)*4+Math.cos(a)*s*0.05,y+(R()-.5)*4+(Math.sin(a)*s*0.85-up)*0.05,Math.cos(a)*s,Math.sin(a)*s*0.85-up,r0+R()*(r1-r0),life*(0.6+R()*0.8),-20,'f',mx(R,pal)); } }
    sparks(x,y,n,sp,up=20,pal=0){ const R=this.r; for(let i=0;i<n;i++){ const a=R()*6.2832, s=sp*(0.3+R()*0.9); this.parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-up,g:200,age:0,life:0.35+R()*0.5,k:'s',r:1,pal:mx(R,pal)}); } }
    debris(x,n,sp,col){ const R=this.r; for(let i=0;i<n;i++) this.parts.push({x:x+(R()-.5)*26,y:FY-2-R()*30,vx:(R()-.5)*sp,vy:-(40+R()*80),g:260,age:0,life:0.9+R()*0.5,k:'d',col,r:R()<0.4?2:1}); }
    smoke(x,y,n,spread=14){ const R=this.r; for(let i=0;i<n;i++) this.puff(x+(R()-.5)*spread,y+(R()-.5)*spread*0.7,(R()-.5)*24,-(6+R()*18),3+R()*3,0.9+R()*0.7,-4,'m'); }
    ring(x,y,rad,rad2,sq,life,th=2,pal=0){ this.rings.push({x,y,rad,rad2,sq,life,age:0,th,pal}); }
    pillar(x,hz,dt,h=50,w=6,pal=0){ const R=this.r; this.rate('pl'+x,hz,dt,()=>{ this.puff(x+(R()-.5)*w*2,FY-2-R()*h*0.25,(R()-.5)*14,-(70+R()*70)*(h/50),w*0.55+R()*w*0.5,0.4+R()*0.35,-60,'f',mx(R,pal)); }); }
    aura(dt,hz,ox,oy,spd=24,pal=0){ const E=this._edge; if(!E||!E.length) return; const R=this.r; this.rate('aura',hz,dt,()=>{ const e=E[(R()*E.length)|0]; this.puff(CX-34+ox+e[0]+(R()-.5),SY+oy+e[1],(R()-.5)*8,-(spd*0.5+R()*spd),1.2+R()*1.5,0.45+R()*0.4,-30,'f',mx(R,pal)); }); }
    _hit(x,y,big,pal=0){ this.burst(x,y,big?18:7,big?70:50,2.2,big?5:3.4,10,0.4,pal); this.sparks(x,y,big?22:9,big?130:95,15,pal); this.flares.push({x,y,life:big?0.2:0.12,age:0,L:big?20:12,pal:pal>=8?(pal===9?3:0):pal}); this.shAmp=Math.max(this.shAmp,big?2:0.9); this.hs=Math.max(this.hs,big?0.05:0.01); }
    _groundCrack(x0,dir,len,pal,t0){ const cr=rng(11+(dir>0?0:5)); const pts=[[x0,FY-1]]; let px=x0, py=FY-1; for(let i=0;i<len/4;i++){ px+=4*dir; py+=(cr()-.5)*1.6; py=Math.max(FY-3,Math.min(FY+2,py)); pts.push([px,py]); } this.cracks.push({pts,t0,pal});
      for(let b=0;b<5;b++){ const k=3+((b*7+2)%(Math.max(4,pts.length-6))); if(!pts[k]) continue; let bx=pts[k][0], by=pts[k][1]; const bp=[[bx,by]]; const sg=b%2?1:-1; for(let s=0;s<6;s++){ bx+=dir*(2+cr()*2); by+=sg*(1+cr()*1.4); bp.push([bx,by]); } this.cracks.push({pts:bp,t0:t0+0.08,pal:b%2?1:pal}); } }
    update(dt,sprite){
      if(!this.running) return;
      if(sprite&&!this._edge){ const id=sprite.getContext('2d').getImageData(0,0,68,68).data, A=(x,y)=>(x<0||y<0||x>67||y>67)?0:id[(y*68+x)*4+3]; this._edge=[]; for(let y=0;y<68;y++)for(let x=0;x<68;x++) if(A(x,y)>10&&(A(x-1,y)<10||A(x+1,y)<10||A(x,y-1)<10)) this._edge.push([x,y]); }
      let d=dt; if(this.hs>0){ this.hs-=dt; d=dt*0.05; }
      this.t+=d; const t=this.t; this._pose();
      const pd=this.fz?d*0.12:d;
      this.flash=Math.max(0,this.flash-dt/0.18); this.screenFx.flash=Math.min(1,this.flash); this.screenFx.tint=this.skill==='aura'?'200,140,255':'255,236,190'; this.shAmp*=Math.pow(0.0008,dt); const sa=this.shAmp; this.shake.x=Math.round((this.r()-.5)*2*sa); this.shake.y=Math.round((this.r()-.5)*2*sa);
      for(const p of this.parts){ p.age+=pd; p.x+=p.vx*pd; p.y+=p.vy*pd; p.vy+=p.g*pd; if(p.k==='d'&&p.y>FY-1&&p.vy>0){ p.y=FY-1; p.vy*=-0.38; p.vx*=0.6; } }
      this.parts=this.parts.filter(p=>p.age<p.life); for(const r of this.rings) r.age+=pd; this.rings=this.rings.filter(r=>r.age<r.life);
      this.flares=this.flares.filter(f=>(f.age+=pd)<f.life); this.slashes=this.slashes.filter(s=>t-s.t0<s.life);
      ({orb:this._uOrb,bloom:this._uBloom,storm:this._uStorm,aura:this._uAura})[this.skill].call(this,dt,d,t);
      const end=this.skill==='aura'?(this.loop?(this.stopAt!==null&&t>=this.stopAt+0.4):t>=DUR.aura):t>=DUR[this.skill];
      if(end){ this.running=false; this.offset.x=this.offset.y=0; this.shake.x=this.shake.y=0; this.spriteAlpha=1; }
    }
    hand(){ const m=HP[this.poseKey()]||HP.IDLE; return [CX-34+m[0]+this.offset.x, SY+m[1]+this.offset.y]; }
    _T(){ return [{x:this.TX,y:this.TY}].concat(this.others); }
    leaves(x,y,n,sp,pal=0){ const R=this.r; for(let i=0;i<n;i++){ const a=R()*6.2832, s=sp*(0.3+R()*0.8); this.parts.push({x:x+(R()-.5)*8,y:y+(R()-.5)*8,vx:Math.cos(a)*s,vy:Math.sin(a)*s*0.8-30,g:40,age:0,life:0.8+R()*0.6,k:'l',pal:pal>=8?(R()<0.5?0:3):pal,ph:R()*6}); } }
    _impact(im){ const R=this.r, P=im.prim;
      if(im.kind==='s'){ this.burst(im.x,im.y,5,50,1.5,3,6,0.3,8); this.sparks(im.x,im.y,5,100,10,8); this.leaves(im.x,im.y,2,60,8); this.flares.push({x:im.x,y:im.y,life:0.12,age:0,L:10,pal:0}); this.shAmp=Math.max(this.shAmp,0.8); }
      else { this.burst(im.x,im.y,P?60:36,110,2.5,P?6:5,10,0.7,8); this.sparks(im.x,im.y,P?50:30,200,22,8); this.ring(im.x,im.y,3,P?44:32,1,0.4,3,0); this.ring(im.x,FY,3,P?60:42,0.3,0.45,2,1); this.flares.push({x:im.x,y:im.y,life:0.3,age:0,L:P?40:28,pal:0,cross:true},{x:im.x,y:im.y,life:0.22,age:0,L:P?24:16,pal:1}); this.leaves(im.x,im.y,P?18:10,130,8); this.hs=Math.max(this.hs,P?0.06:0.03); this.shAmp=Math.max(this.shAmp,P?6:3); this.flash=Math.max(this.flash,P?1:0.5); this.pil.push({x:im.x,t0:this.t,dur:0.4,h:P?70:46,w:P?9:6}); } }
    // ===== วิญญาณพงไพรพุ่งล่า =====
    _uOrb(dt,d,t){ const R=this.r, T=this._T();
      if(t<0.12){ this.aura(d,60,this.offset.x,this.offset.y,22,0); const [x,y]=this.hand(); this.rate('g',150*t/0.12,d,()=>{ const a=R()*6.2832, r=10+R()*8; this.parts.push({x:x+Math.cos(a)*r,y:y+Math.sin(a)*r,vx:-Math.cos(a)*r*5.5,vy:-Math.sin(a)*r*5.5,g:0,age:0,life:0.15,k:'f',r:1.2+R()*1.2,pal:R()<0.4?1:0}); }); }
      if(this.once('fire',0.12)){ const [x,y]=this.hand(); this.flash=0.7; this.shAmp=3; this.flares.push({x,y,life:0.22,age:0,L:26,pal:0,cross:true},{x,y,life:0.16,age:0,L:14,pal:1}); this.ring(x,y,2,22,0.7,0.3,2,0); this.burst(x,y,22,90,2,4.5,6,0.5,8); this.leaves(x,y,8,80,8);
        T.forEach((o,i)=>{ const c=i===0?10:Math.max(5,8-i); for(let j=0;j<c;j++){ const t0=0.12+j*0.035+i*0.02, life=0.3+R()*0.1; this.wisps.push({x0:x+R()*4,y0:y+(R()-.5)*4,x1:o.x+(R()-.5)*12,y1:o.y+(R()-.5)*14,t0,life,arc:(R()-.5)*60,pal:j%3===0?1:0,r:1.6}); this.imp.push({t:t0+life,x:o.x,y:o.y,kind:'s'}); } });
        T.forEach((o,i)=>{ const t0=0.7+i*0.05, life=0.4; this.wisps.push({x0:x,y0:y,x1:o.x,y1:o.y,t0,life,arc:-30+(i%2)*60,pal:1,r:4.5}); this.imp.push({t:t0+life,x:o.x,y:o.y,kind:'big',prim:i===0}); }); }
      for(const im of this.imp){ if(!im.done&&this.t>=im.t){ im.done=1; this._impact(im); } }
      for(const p of this.pil) if(t>p.t0&&t<p.t0+p.dur) this.pillar(p.x,260*clamp(1-(t-p.t0)/p.dur),d,p.h,p.w,8);
      if(t>1.0&&t<1.8) this.rate('lf',30,d,()=>{ const o=T[(R()*T.length)|0]; this.leaves(o.x+(R()-.5)*30,FY-30-R()*30,1,20,8); });
    }
    // ===== ฝนทิพย์ชโลมพงไพร (ฮีลหมู่) =====
    // allies = เพื่อนร่วมปาร์ตี้ [{x,y}] เหมือน targets (x สัมพัทธ์กับตัวละคร) · ตัวเองถูกนับเสมอ · ไม่ส่ง = เพื่อน 2 คน (-34, +38) · ส่ง [] = ฮีลตัวเองคนเดียว
    setAllies(list){ const L=(list===undefined?[{x:-34,y:24},{x:38,y:24}]:(list||[])).filter(a=>a.x>-CX+8&&a.x<this.W-CX-8); this.allies=[{x:CX,y:FY-26,self:true}].concat(L.map(a=>({x:CX+a.x,y:FY-a.y}))); this.healR=Math.max(64,Math.min(this.tilePx*4.5,Math.max(...this.allies.map(a=>Math.abs(a.x-CX)))+24)); }
    _plus(x,y,n,pal,big){ const R=this.r; for(let i=0;i<n;i++) this.parts.push({x:x+(R()-.5)*16,y:y+(R()-.5)*20,vx:0,vy:-(18+R()*22),g:0,age:0,life:0.9+R()*0.5,k:'p',r:big&&R()<0.4?2:1,pal:pal>=8?(R()<0.5?0:1):pal,ph:R()*6}); }
    _uBloom(dt,d,t){ const R=this.r, A=this.allies, RAD=this.healR;
      if(t<0.1){ this.aura(d,56,this.offset.x,this.offset.y,22,0); const [x,y]=this.hand(); this.rate('g',130*t/0.1,d,()=>{ const a=R()*6.2832, r=10+R()*8; this.parts.push({x:x+Math.cos(a)*r,y:y+Math.sin(a)*r,vx:-Math.cos(a)*r*6,vy:-Math.sin(a)*r*6,g:0,age:0,life:0.15,k:'f',r:1.2+R()*1.2,pal:R()<0.4?1:0}); }); }
      if(this.once('fire',0.1)){ const [hx,hy]=this.hand(); this.flash=0.5; this.shAmp=1.5; this.ring(CX,FY,6,RAD,0.3,0.55,3,0); this.ring(CX,FY,3,RAD*0.65,0.3,0.45,2,1); this.ring(CX,FY,2,RAD*0.35,0.3,0.35,2,0); this.flares.push({x:hx,y:hy,life:0.22,age:0,L:24,pal:0,cross:true},{x:hx,y:hy,life:0.16,age:0,L:14,pal:1}); this.burst(hx,hy,18,80,2,4,6,0.5,8); this.leaves(hx,hy,8,80,8);
        A.forEach(a=>{ const ts=0.12+Math.abs(a.x-CX)/RAD*0.35; this.blooms.push({x:a.x,t0:ts}); this.imp.push({t:ts,x:a.x,y:a.y,kind:'heal'}); }); }
      for(const im of this.imp){ if(im.done||this.t<im.t) continue; im.done=1;
        if(im.kind==='heal'){ this.burst(im.x,im.y,26,70,2,4.5,8,0.6,8); this.sparks(im.x,im.y,16,120,22,9); this.ring(im.x,FY,3,30,0.3,0.4,2,0); this.ring(im.x,FY,2,18,0.3,0.3,2,1); this.flares.push({x:im.x,y:im.y,life:0.22,age:0,L:20,pal:1,cross:true}); this.leaves(im.x,im.y,6,90,8); this.leaves(im.x,im.y,5,70,2); this._plus(im.x,im.y,8,8,true); this.pil.push({x:im.x,t0:this.t,dur:0.5,h:52,w:6}); this.shAmp=Math.max(this.shAmp,0.8); }
        else if(im.kind==='rip'){ this.ring(im.x,FY,1,9,0.3,0.2,1,R()<0.5?0:1); } }
      for(const p of this.pil) if(t>p.t0&&t<p.t0+p.dur) this.pillar(p.x,180*clamp(1-(t-p.t0)/p.dur),d,p.h,p.w,8);
      if(t>0.1&&t<1.5) this.rate('rain',80,d,()=>{ const x=CX-RAD+R()*RAD*2, life=(FY-6)/230; this.parts.push({x,y:-4,vx:0,vy:230,g:0,age:0,life,k:'r',pal:R()<0.5?0:1}); this.imp.push({t:this.t+life,x,y:FY,kind:'rip'}); });
      if(this.once('w2',0.85)){ this.ring(CX,FY,6,RAD*0.9,0.3,0.5,3,1); this.ring(CX,FY,3,RAD*0.55,0.3,0.4,2,0); this.flash=Math.max(this.flash,0.4); A.forEach(a=>{ this._plus(a.x,a.y,5,8,false); this.leaves(a.x,a.y-20,5,60,2); }); }
      if(t>0.9&&t<1.7) this.rate('pt',40,d,()=>{ const x=CX-RAD+R()*RAD*2; this.leaves(x,-2,1,10,2); const p=this.parts[this.parts.length-1]; p.vy=18+R()*18; p.g=8; p.life=1.6; });
    }
    // ===== พายุป่าหมื่นใบ =====
    _uStorm(dt,d,t){ const R=this.r, T=this._T().slice(0,6);
      if(t<0.1) this.aura(d,60,this.offset.x,this.offset.y,22,0);
      if(this.once('rise',0.1)){ const [x,y]=this.hand(); this.flash=1; this.shAmp=4; this.flares.push({x,y,life:0.24,age:0,L:28,pal:0,cross:true}); this.ring(x,y,2,26,0.7,0.3,3,0); this.ring(CX,FY,3,40,0.3,0.5,3,1); this.burst(x,y,26,90,2,4.5,6,0.5,8); this.leaves(x,y,10,90,8);
        T.forEach((o,i)=>{ this.torn.push({x:o.x,y:o.y,t0:0.14+i*0.04,te:1.2+i*0.03,prim:i===0}); }); }
      this.torn.forEach((tn,i)=>{ if(this.t>tn.t0&&this.t<tn.te){ this.rate('dust'+i,tn.prim?40:24,d,()=>{ this.puff(tn.x+(R()-.5)*30,FY-3,(R()-.5)*60,-(10+R()*20),2+R()*2,0.5,0,'f',R()<0.5?0:1); }); this.rate('lv'+i,10,d,()=>{ this.leaves(tn.x+(R()-.5)*30,FY-10-R()*50,1,70,8); }); } if(this.once('tb'+i,tn.te)){ const P=tn.prim; this.burst(tn.x,tn.y,P?110:60,P?150:110,3,P?8:6,12,0.9,8); this.sparks(tn.x,tn.y,P?90:50,240,25,8); this.ring(tn.x,tn.y,3,P?46:34,1,0.4,3,0); this.ring(tn.x,FY,4,P?84:56,0.3,0.55,3,0); this.ring(tn.x,FY,2,P?54:36,0.3,0.45,2,1); this.flares.push({x:tn.x,y:tn.y,life:0.38,age:0,L:P?60:38,pal:0,cross:true},{x:tn.x,y:tn.y,life:0.28,age:0,L:P?34:22,pal:1}); this.leaves(tn.x,tn.y,P?36:20,200,8); this.flash=Math.max(this.flash,P?1.5:0.9); this.hs=Math.max(this.hs,P?0.1:0.04); this.shAmp=Math.max(this.shAmp,P?11:6); this._groundCrack(tn.x,1,P?44:24,0,this.t); } });
      if(t>0.3&&t<1.2) this.rate('tick',9,d,()=>{ for(const o of T){ this.sparks(o.x,o.y,5,100,10,8); this.flares.push({x:o.x+(R()-.5)*14,y:o.y+(R()-.5)*20,life:0.1,age:0,L:9,pal:0}); } this.shAmp=Math.max(this.shAmp,1.4); });
      if(t>1.25&&t<2.3) this.rate('hl',46,d,()=>{ this.puff(CX+(R()-.5)*54,SY+6+R()*30,(R()-.5)*8,14+R()*16,1.2+R()*1.2,0.7+R()*0.4,0,'f',R()<0.6?1:0); });
    }
    // ===== ลมปราณพงไพร (บัฟ) =====
    _orbPos(i,t){ const a=i/6*6.2832+t*1.3; return {x:CX-2+Math.cos(a)*30,y:FY-34+Math.sin(a)*16+Math.sin(t*3+i)*2,a,z:Math.sin(a)}; }
    _uAura(dt,d,t){ const R=this.r;
      if(this.once('cast',0)){ this.flash=0.5; this.shAmp=2; this.ring(CX,FY,3,46,0.3,0.5,3,0); this.ring(CX,FY,2,30,0.3,0.4,2,1); this.burst(CX,FY-28,30,90,2,4.5,6,0.5,8); this.leaves(CX,FY-30,14,100,8); }
      if(this.stopAt===null) this.aura(d,44,this.offset.x,this.offset.y,26,8);
      const sw=t>=0.8?Math.floor((t-0.8)/1.0):-1; if(sw>this.swn){ this.swn=sw; this.ring(CX,FY,22,48,0.3,0.55,2,0); this.ring(CX,FY,14,36,0.3,0.45,2,1); for(let i=0;i<18;i++) this.puff(CX+(R()-.5)*50,FY-2-R()*6,(R()-.5)*8,-(24+R()*40),1.2+R()*1.2,0.8+R()*0.5,-10,'f',R()<0.5?1:0); this.leaves(CX,FY-10,6,60,8); }
      this.rate('al',7,d,()=>{ this.leaves(CX+(R()-.5)*60,SY+4+R()*10,1,12,8); const p=this.parts[this.parts.length-1]; p.vy=14+R()*12; p.g=4; p.life=1.8; });
    }

    // ===== วาด =====
    _px(ctx,x,y,pi,i,a){ ctx.fillStyle=fs(pi,i,a); ctx.fillRect(Math.round(x),Math.round(y),1,1); }
    _disc(ctx,x,y,r,q,a,pi){ x=Math.round(x); y=Math.round(y); const Rr=Math.ceil(r); for(let dy=-Rr;dy<=Rr;dy++)for(let dx=-Rr;dx<=Rr;dx++){ const dd=Math.sqrt(dx*dx+dy*dy); if(dd>r) continue; const tt=clamp(q*0.9+dd/r*0.5); ctx.fillStyle=fs(pi,1+((tt*4.4)|0),a); ctx.fillRect(x+dx,y+dy,1,1); } }
    _line(ctx,x0,y0,x1,y1,pi,i,a){ const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0))|0; for(let k=0;k<=n;k++){ const q=n?k/n:0; this._px(ctx,x0+(x1-x0)*q,y0+(y1-y0)*q,pi,i,a); } }
    _arc(ctx,o){ const {cx,cy,rx,ry,a0,a1,head,tail,th,pal,alpha,half}=o; const n=Math.max(12,Math.round(Math.abs(a1-a0)*Math.max(rx,ry)*1.4));
      for(let i=0;i<=n;i++){ const u=i/n; if(u>head||u<head-tail) continue; const pos=(u-(head-tail))/tail, an=a0+(a1-a0)*u, s=Math.sin(an); if(half==='back'&&s>=0) continue; if(half==='front'&&s<0) continue;
        const w=th*Math.pow(pos,0.6), bx=cx+Math.cos(an)*rx, by=cy+s*ry, nx=Math.cos(an), ny=s*(ry/rx);
        for(let k=-Math.ceil(w);k<=Math.ceil(w);k++){ const kk=Math.abs(k)/(w+0.01); if(kk>1.05) continue; const idx=kk<0.25?0:(kk<0.5?1:(kk<0.8?2:3)); this._px(ctx,bx+nx*k,by+ny*k,pal,idx,alpha*(0.25+0.75*pos)); } } }
    _ghost(ctx,sprite,dx,dy,al,col){ if(!this._tint){ this._tint=document.createElement('canvas'); this._tint.width=this._tint.height=68; }
      const tc=this._tint.getContext('2d'); tc.globalCompositeOperation='source-over'; tc.clearRect(0,0,68,68); tc.drawImage(sprite,0,0); tc.globalCompositeOperation='source-in'; tc.fillStyle=col; tc.fillRect(0,0,68,68);
      ctx.save(); ctx.globalAlpha=al; ctx.drawImage(this._tint,Math.round(CX-34+dx),Math.round(SY+dy)); ctx.restore(); }
    _vineDraw(ctx,v){ const t=this.t, age=t-v.t0; if(age<0) return; const wither=v.deco?clamp((t-1.74)/0.5):clamp((t-v.tb)/0.3), a=1-wither; if(a<=0) return;
      const len=Math.abs(v.tx-v.sx), g=Math.min(len,age*480), dir=v.tx>=v.sx?1:-1;
      for(let k=0;k<=g;k++){ const x=v.sx+dir*k, y=FY-1-Math.abs(Math.sin(k*0.11+1))*2.5; this._px(ctx,x,y+1,3,5,a); this._px(ctx,x,y,3,k%7<3?4:3,a); this._px(ctx,x,y-1,3,k%5<2?2:3,a); if(k<len*0.05) this._px(ctx,x,y-2,3,3,a); if(k%11===5){ this._px(ctx,x,y-2,3,0,a); this._px(ctx,x+dir,y-3,3,0,a); } }
      if(!v.deco&&t>v.ta){ const up=clamp((t-v.ta)/0.16), H=v.H*eo(up); for(let hh=0;hh<=H;hh++) for(let s=0;s<2;s++){ const ph=s*3.1416+0.5, rr=7*(1-0.35*hh/v.H)+2, x=v.tx+Math.sin(hh*0.3+ph)*rr, dz=Math.cos(hh*0.3+ph); this._px(ctx,x,FY-hh,3,dz>0?1:3,a); this._px(ctx,x+1,FY-hh,3,dz>0?2:4,a); this._px(ctx,x+2,FY-hh,3,5,a*0.8); this._px(ctx,x,FY-hh-1,3,dz>0?2:4,a*0.8); if(hh%13===6){ this._px(ctx,x+dz*2,FY-hh-1,3,0,a); this._px(ctx,x+dz*3,FY-hh-2,3,1,a); } } } }
    _tornDraw(ctx,tn,glow){ const t=this.t, age=t-tn.t0; if(age<0||t>tn.te+0.25) return; const grow=eo(clamp(age/0.25)), fade=t>tn.te?clamp(1-(t-tn.te)/0.25):1, Hh=(tn.prim?FY-6:78)*grow, RM=tn.prim?30:20, N=tn.prim?240:110;
      if(glow){ glow(tn.x,FY-Hh*0.5,RM*1.6,0.32*fade,0); return; }
      for(let k=0;k<N;k++){ const f=((k/N)+t*0.9*(1+(k%3)*0.15))%1, h=f*Hh, rr=4+f*RM, a=k*2.39+t*(7-f*3)+(k%2?3.14:0), dz=Math.cos(a), x=tn.x+Math.sin(a)*rr, y=FY-h+dz*rr*0.12, al=fade*(dz>0?1:0.55);
        const pal=k%4===0?3:0, idx=k%4===0?0:(dz>0?1:3); this._px(ctx,x,y,pal,idx,al); this._px(ctx,x+1,y,pal,idx,al); this._px(ctx,x,y+1,pal,idx+1,al*0.9); this._px(ctx,x+(Math.sin(a)>0?2:-1),y+(k%2?1:-1),pal,idx+2,al*0.7); } }
    _flowerDraw(ctx,b){ const t=this.t, age=t-b.t0; if(age<0) return; const g=eo(clamp(age/0.28)), a=age>1.1?clamp(1-(age-1.1)/0.5):1; if(a<=0) return; const sw=Math.round(Math.sin(t*3+b.x)*0.8), sh=Math.round(7*g), x=Math.round(b.x), top=FY-1-sh;
      for(let k=0;k<sh;k++){ this._px(ctx,x+(k>sh*0.6?sw:0),FY-1-k,3,k%3?3:4,a); if(k===2&&g>0.5) this._px(ctx,x-1,FY-3,3,2,a); if(k===4&&g>0.7) this._px(ctx,x+1,FY-5,3,2,a); }
      if(g>0.3){ const r=Math.round(3*g)+0, cx=x+sw; for(let i=0;i<5;i++){ const an=i/5*6.2832-1.57, px=cx+Math.round(Math.cos(an)*r), py=top+Math.round(Math.sin(an)*r*0.8); this._px(ctx,px,py,2,1,a); this._px(ctx,px+1,py,2,2,a); this._px(ctx,px,py+1,2,3,a*0.9); } this._px(ctx,cx,top,1,0,a); this._px(ctx,cx+1,top,1,1,a); } }
    drawBack(ctx,sprite){
      if(!this.running) return; const t=this.t, sk=this.skill; this.screenFx.desat=0; this.screenFx.dim=0; this.screenFx.skyDim=0; const HF=this.hostScreenFx;
      let dk=0; if(sk==='storm') dk=0.38*clamp((t-0.1)/0.1)*clamp((1.6-t)/0.4); else if(sk==='root') dk=0.2*clamp((t-0.1)/0.1)*clamp((1.4-t)/0.4);
      if(dk>0){ if(HF) this.screenFx.skyDim=dk; else { ctx.fillStyle=`rgba(6,22,14,${dk})`; ctx.fillRect(-8,-8,this.W+16,FY+8); } }
      for(const c of this.cracks){ const age=t-c.t0; if(age<0) continue; const grow=clamp(age/0.3), cool=clamp(age/1.6), n=Math.max(1,(c.pts.length*grow)|0);
        for(let i=0;i<n-1;i++){ const a=c.pts[i],b=c.pts[i+1]; this._line(ctx,a[0],a[1]+1,b[0],b[1]+1,c.pal,5,(1-cool*0.5)*0.9); this._line(ctx,a[0],a[1],b[0],b[1],c.pal,cool<0.25?1:(cool<0.6?2:3),1-cool*0.7); } }
      const circ=(cx,rad,a,spin,ticks,pal)=>{ for(let i=0;i<ticks*3;i++){ if(i%3===2) continue; const an=i/(ticks*3)*6.2832+spin; this._px(ctx,cx+Math.cos(an)*rad,FY+Math.sin(an)*rad*0.3,pal,i%6<3?1:2,a); } for(let i=0;i<ticks;i++){ const an=i/ticks*6.2832+spin, c=Math.cos(an), s=Math.sin(an)*0.3; this._line(ctx,cx+c*(rad-3),FY+s*(rad-3),cx+c*(rad+3),FY+s*(rad+3),pal,0,a*0.9); } };
      if(t<0.9&&sk!=='aura'){ const q=clamp(t/0.15)*(t>0.3?clamp(1-(t-0.3)/0.5):1); circ(CX,22*q+3,0.8*q,t*3,14,0); circ(CX,12*q+2,0.8*q,-t*4,8,1); }
      if(sk==='storm'&&t<1.5){ const q=clamp((t-0.1)/0.2)*clamp((1.5-t)/0.3); circ(this.TX,46*q+1,0.7*q,t*2,18,0); circ(this.TX,28*q+1,0.7*q,-t*3,12,1); }
      if(sk==='aura'){ const q=clamp(t/0.4)*(this.stopAt!==null?clamp(1-(t-this.stopAt)/0.4):1); circ(CX,26*q+2,0.75*q,t*1.4,14,0); circ(CX,14*q+1,0.75*q,-t*2,8,1);
        const pu=0.5+0.5*Math.sin(t*5), ox=this.offset.x, oy=this.offset.y; for(const [dx,dy] of [[-2,0],[2,0],[0,-2],[0,2]]) this._ghost(ctx,sprite,ox+dx,oy+dy,q*(0.3+0.2*pu),'rgb(160,100,245)'); this._ghost(ctx,sprite,ox,oy-1,q*0.2*pu,'rgb(250,190,250)'); }
      for(const b of this.blooms) this._flowerDraw(ctx,b);
    }
    draw(ctx,sprite){
      if(!this.running) return; const t=this.t, sk=this.skill;
      for(const p of this.parts){ if(p.k!=='m') continue; const q=p.age/p.life, rx=Math.max(1,Math.round(p.r*(1+q*0.9))), ry=Math.max(1,Math.round(rx*0.75)), px0=Math.round(p.x), py0=Math.round(p.y);
        for(let dy=-ry;dy<=ry;dy++)for(let dx=-rx;dx<=rx;dx++){ const e=(dx/rx)**2+(dy/ry)**2; if(e>1) continue; if(e>0.55&&((dx+dy)&1)) continue; ctx.fillStyle=e<0.45?`rgba(110,130,100,${0.34*(1-q)})`:`rgba(54,70,52,${0.3*(1-q)})`; ctx.fillRect(px0+dx,py0+dy,1,1); } }
      for(const rg of this.rings){ const q=rg.age/rg.life, rad=rg.rad+(rg.rad2-rg.rad)*eo(q), a=(1-q)*clamp(q*7); for(let th=0;th<rg.th;th++){ const rr=rad-th, n=Math.max(24,Math.round(rr*2.4)); for(let i=0;i<n;i++){ const an=i/n*6.2832; this._px(ctx,rg.x+Math.cos(an)*rr,rg.y+Math.sin(an)*rr*rg.sq,rg.pal,th===0?(q<0.4?0:2):(q<0.5?3:4),a*(th===0?1:0.8)); } } }
      if(sk==='storm') for(const tn of this.torn) this._tornDraw(ctx,tn,null);
      ctx.save(); ctx.globalCompositeOperation='lighter';
      const nf=this.parts.reduce((n,p)=>n+(p.k==='f'),0), df=Math.min(1,130/Math.max(1,nf)); for(const p of this.parts){ if(p.k!=='f') continue; const q=p.age/p.life; this._disc(ctx,p.x,p.y,Math.max(0.6,p.r*Math.pow(1-q,0.6)),q,Math.min(1,(1-q)*1.5)*0.62*df,p.pal||0); }
      const glow=(x,y,r,a,pi)=>{ const g=ctx.createRadialGradient(x,y,0,x,y,r), c=PAL[pi||0][2]; g.addColorStop(0,`rgba(${c[0]},${c[1]},${c[2]},${a})`); g.addColorStop(1,`rgba(${c[0]>>1},${c[1]>>1},${c[2]},0)`); ctx.fillStyle=g; ctx.fillRect(x-r,y-r,r*2,r*2); };
      if(sk==='storm') for(const tn of this.torn) this._tornDraw(ctx,tn,glow);
      for(const w of this.wisps){ const age=t-w.t0; if(age<0||age>w.life+0.04) continue; const dx=w.x1-w.x0, dy=w.y1-w.y0, len=Math.hypot(dx,dy)||1, nx=-dy/len, ny=dx/len;
        const pos=q=>{ const e=q*q*(3-2*q), s=Math.sin(Math.PI*q)*w.arc; return [w.x0+dx*e+nx*s, w.y0+dy*e+ny*s]; }; const q=clamp(age/w.life);
        for(let k=6;k>=1;k--){ const qq=q-k*0.035; if(qq<0) continue; const [px,py]=pos(qq); this._disc(ctx,px,py,Math.max(0.6,w.r*(1-k/8)),0.6,(1-k/7)*0.7,w.pal); }
        const [hx,hy]=pos(q); this._disc(ctx,hx,hy,w.r,0.1,1,w.pal); glow(hx,hy,w.r*4,0.6,w.pal); }
      for(const f of this.flares){ const q=f.age/f.life, L=f.L*(0.4+q*0.9), a=(1-q);
        for(let k=0;k<8;k++){ const an=k*0.7854, len=L*(k%2?0.5:1); for(let s=2;s<len;s++){ this._px(ctx,f.x+Math.cos(an)*s,f.y+Math.sin(an)*s*0.9,f.pal,s<len*0.5?0:1,a*(1-s/len)); } }
        if(f.cross){ this._line(ctx,f.x-L*1.7,f.y,f.x+L*1.7,f.y,f.pal,0,a); this._line(ctx,f.x,f.y-L*1.1,f.x,f.y+L*1.1,f.pal,0,a); }
        glow(f.x,f.y,L*0.7,0.8*a,f.pal); }
      if(sk==='aura'){ const q=clamp(t/0.4)*(this.stopAt!==null?clamp(1-(t-this.stopAt)/0.4):1); for(let i=0;i<6;i++){ const p=this._orbPos(i,t); glow(p.x,p.y,11,0.34*q*(p.z<0?0.55:1),i%2?1:0); } }
      ctx.restore();
      if(sk==='aura'){ const q=clamp(t/0.4)*(this.stopAt!==null?clamp(1-(t-this.stopAt)/0.4):1); for(let i=0;i<6;i++){ const p=this._orbPos(i,t), a=q*(p.z<0?0.6:1); this._disc(ctx,p.x,p.y,2,0.2,a,i%2?1:0); } }
      for(const p of this.parts){ const q=p.age/p.life;
        if(p.k==='s'){ this._px(ctx,p.x,p.y,p.pal||0,q<0.4?0:(q<0.7?1:2),1-q); this._px(ctx,p.x-p.vx*0.02,p.y-p.vy*0.02,p.pal||0,2,0.7*(1-q)); }
        else if(p.k==='l'){ const x=p.x+Math.sin(p.age*6+p.ph)*2, f=(Math.floor(p.age*8+p.ph)%2), a=Math.min(1,(1-q)*2); const pl=p.pal; this._px(ctx,x,p.y,pl,1,a); this._px(ctx,x+1,p.y+(f?1:-1),pl,pl===2?2:3,a); this._px(ctx,x-1,p.y+(f?-1:1),pl,pl===2?3:4,a*0.7); }
        else if(p.k==='p'){ const x=Math.round(p.x+Math.sin(p.age*5+p.ph)*2), y=Math.round(p.y), al=Math.min(1,(1-q)*2.2), pl=p.pal, n=p.r; this._px(ctx,x,y,pl,0,al); for(let m=1;m<=n+1;m++){ this._px(ctx,x-m,y,pl,m>n?2:1,al); this._px(ctx,x+m,y,pl,m>n?2:1,al); this._px(ctx,x,y-m,pl,m>n?2:1,al); this._px(ctx,x,y+m,pl,m>n?2:1,al); } }
        else if(p.k==='r'){ this._px(ctx,p.x,p.y,p.pal,0,0.95); this._px(ctx,p.x,p.y-1,p.pal,1,0.8); this._px(ctx,p.x,p.y-2,p.pal,2,0.6); this._px(ctx,p.x,p.y-4,p.pal,3,0.35); }
        else if(p.k==='d'){ ctx.fillStyle=`rgba(${p.r>1?'130,104,70':'96,76,52'},${1-q*0.6})`; ctx.fillRect(Math.round(p.x),Math.round(p.y),p.r,p.r); } }
      if(this.flash>0&&!this.hostScreenFx){ ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.fillStyle=`rgba(${sk==='root'?'255,214,236':'225,200,255'},${0.34*Math.min(1,this.flash)})`; ctx.fillRect(-8,-8,this.W+16,this.H+16); ctx.restore(); }
    }
  }
  root.PurpleAuraVfx=HermitV2ThunderVfx; if(typeof module!=='undefined') module.exports={PurpleAuraVfx:HermitV2ThunderVfx};
})(__root);

export const PurpleAuraVfx = __root.PurpleAuraVfx;
