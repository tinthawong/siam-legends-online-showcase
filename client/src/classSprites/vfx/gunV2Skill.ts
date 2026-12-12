// @ts-nocheck — พอร์ตตรง ๆ จากไฟล์เอฟเฟกต์ที่ผู้ใช้ส่งมา (vfx.js ห้ามแก้ตรรกะภาพ) เพิ่มเฉพาะ opts.primaryFirst (ตัวแรกในลิสต์ = เป้าหลักที่ server เลือก)
// GunV2ThunderVfx "ห่ากระสุนพิโรธ" — ปืนเอก (นักปืน คลาส 2, Lv.60) ชุดเวอร์ (Canvas 2D พิกเซลอาร์ต · 1 หน่วย = 1 พิกเซลโลกเกม)
//   'rain'   ห่ากระสุนฟ้าถล่ม    : ยิงขึ้นฟ้า 5 นัดรัว แล้วกระสุนตกเป็นห่าฝนรอบศัตรูทุกตัว นัดสุดท้ายเป็นกระสุนยักษ์ถล่มปิด
//   'lance'  กระสุนทะลวงพสุธา    : กระสุนยักษ์เร็วจัดพุ่งทะลุทั้งแถว มีกรวยคลื่นเสียงตามหลัง ระเบิดใส่ศัตรูทุกตัวที่ผ่าน ตัวถอยหลัง
//   'lock'   ล็อกเป้าสังหาร (ปิดเกม) : เป้าล็อกแดงหุบเข้าหาศัตรูทุกตัว (สูงสุด 6) ลั่นไกครั้งเดียว แล้วลำแสงทองตกจากฟ้าใส่ทุกเป้า
//   'fury'   เพลิงพิโรธ (บัฟ)     : ปืนและตัวเรืองไฟ กระสุนทองลอยวนรอบตัว 8 นัด ยิงพุ่งไปข้างหน้าทุกวินาที · opts.loop=true ค้างจนสั่ง fx.stop()
// ออกแบบหันขวา (E) — ทิศซ้ายให้เกมกลับด้านทั้งฉาก · เอฟเฟ็กต์เป็นโค้ดทั้งหมด (ไม่ฝังลงสไปรต์)
// ผืนผ้าใบ w×h (ค่าเริ่ม 192x112; ควรกว้างอย่างน้อย CX+reach+16) · ตัวละคร (เซลล์ 68) วางที่ (CX-34+offset.x, SY+offset.y) · CX=72 SY=33 เท้า y=88
// opts: {targets:[{x,y}], tilePx(32), reach(7 ช่อง), hostScreenFx, w, h, loop}
//   targets = ศัตรูจริง x=พิกเซลข้างหน้า(+)/หลัง(−)ตัวละคร, y=ความสูงกลางตัวเหนือพื้น · เป้าหลัก = ตัวที่ใกล้สุดข้างหน้า · ที่เหลือโดนด้วย · ไม่ส่ง = เป้าจำลอง 1 ตัว (x=44)
// ใช้: fx.start(); ทุกเฟรม: fx.update(dt,sprite); ctx.translate(fx.shake.x,fx.shake.y); fx.drawBack(ctx,sprite);
//   วาดตัวละคร (ตำแหน่ง + fx.offset, ท่า fx.poseKey()) แล้ว fx.draw(ctx,sprite) · hostScreenFx=true → อ่าน fx.screenFx {flash,tint,desat,dim,skyDim} ไปวาดทั้งจอเอง
  const CX=72, SY=33, FY=88, TX=CX+44, TY=64, W=192, H=112;
  const PAL=[
    [[255,255,235],[255,240,160],[255,205,70],[238,150,30],[170,90,20],[100,52,14]],      // 0 ทองเหลือง
    [[255,250,230],[255,190,140],[255,100,50],[220,40,30],[140,22,20],[76,10,12]],        // 1 แดงเพลิง
    [[255,255,255],[220,244,255],[150,215,255],[90,160,255],[50,100,230],[26,50,140]],    // 2 ขาวฟ้า (ร่องรอยกระสุน)
    [[236,230,216],[200,192,176],[160,150,134],[120,110,96],[84,76,66],[50,44,38]] ];     // 3 ฝุ่น
import { gun2Key, F_MZP2 } from "./femaleSkill";
  export const DUR={rain:2.2,lance:2.2,lock:2.6,fury:3.0};
  export const NAME={rain:'ห่ากระสุนฟ้าถล่ม',lance:'กระสุนทะลวงพสุธา',lock:'ล็อกเป้าสังหาร (ปิดเกม)',fury:'เพลิงพิโรธ (บัฟ)'};
  const MZP={G_A:[52,45],G_A2:[49,47],G_B:[53,45],G_C:[54,45],G_D:[57,40],SN_L:[57,39],SN_A:[57,35],SN_R:[56,43],SN_E:[57,41],BR_L:[24,12],BR_A:[11,12],BR_A2:[11,13],BR_E:[54,49],IDLE:[57,40]};
  // pal 8 = สลับทอง/ขาวฟ้า · pal 9 = สลับทอง/แดง
  const mx=(R,p)=>p===8?(R()<0.35?2:0):p===9?(R()<0.4?1:0):p;
  function rng(seed){ let a=seed>>>0; return ()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)), eo=q=>1-Math.pow(1-q,3), ei=q=>q*q*q;
  const STY=PAL.map(P=>P.map(c=>Array.from({length:9},(_,k)=>`rgba(${c[0]},${c[1]},${c[2]},${k/8})`)));
  const fs=(pi,i,a)=>STY[pi][Math.max(0,Math.min(5,i))][Math.max(0,Math.min(8,Math.round(a*8)))];
  export class GunV2ThunderVfx {
    constructor(skill='rain', seed=5, opts={}){ this.F=!!opts.female; this.skill=skill; this.seed=seed; this.loop=!!opts.loop; this.running=false; this.shake={x:0,y:0}; this.offset={x:0,y:0}; this.spriteAlpha=1;
      this.W=opts.w||192; this.H=opts.h||112; this.tilePx=opts.tilePx||32; this.reach=opts.reach||7*this.tilePx; this.hostScreenFx=!!opts.hostScreenFx; this.primaryFirst=!!opts.primaryFirst;
      this.screenFx={flash:0,tint:'210,170,255',desat:0,dim:0,skyDim:0};
      this.setTargets(opts.targets); this.reset(); }
    // targets = ศัตรูจริง [{x: พิกเซลข้างหน้า(+)/หลัง(−)ตัวละคร, y: ความสูงกึ่งกลางตัวเหนือพื้น}] · เป้าหลัก = ตัวที่ใกล้สุดข้างหน้า · ที่เหลือโดนด้วย · ไม่ส่ง = เป้าจำลอง 1 ตัวหน้า 44px
    setTargets(list){ let L=(list&&list.length?list:[{x:44,y:24}]).filter(t=>t.x>-24&&t.x<=this.reach); if(!L.length) L=[{x:Math.min(44,this.reach),y:24}];
      const fwd=L.filter(t=>t.x>=0).sort((a,b)=>a.x-b.x), back=L.filter(t=>t.x<0); const prim=(this.primaryFirst?L[0]:(fwd[0]||back[0])); const rest=L.filter(t=>t!==prim);
      this.prim=prim; this.TX=CX+prim.x; this.TY=FY-prim.y; this.others=rest.map(t=>({x:CX+t.x,y:FY-t.y})); this.dashX=0; this.TF=0.14+Math.min(6,1+rest.length)*0.07+0.18; }
    static get DURATION(){ return DUR; } static get NAMES(){ return NAME; } static get SIZE(){ return {w:W,h:H,cx:CX,sy:SY,cell:68}; }
    reset(){ this.r=rng(this.seed); this.t=0; this.parts=[]; this.fired={}; this.acc={}; this.flash=0; this.shAmp=0; this.hs=0; this.fz=0; this.rings=[]; this.flares=[]; this.slashes=[]; this.cracks=[]; this.tend=[]; this.lines=[]; this.beams=[]; this.skyCr=[]; this.str=[]; this.imp=[]; this.lance=null; this.lk=null; this.fi=-1; this.fiT=-9; this._edge=null; this.swn=-1; this.swingT=-9; this.stopAt=null; }
    start(){ this.reset(); this.running=true; this._pose(); }
    stop(){ if(this.running&&this.stopAt===null) this.stopAt=this.t; }
    get active(){ return this.running; } get duration(){ return this.loop&&this.skill==='fury'?Infinity:DUR[this.skill]; }
    once(k,tt){ if(this.t>=tt&&!this.fired[k]){ this.fired[k]=1; return true;} return false; }
    rate(k,hz,dt,fn){ this.acc[k]=(this.acc[k]||0)+hz*dt; while(this.acc[k]>=1){ this.acc[k]-=1; fn(); } }
    poseKey(){ const t=this.t, s=this.skill;
      if(this.F) return gun2Key(s,t,this.TF);   // ตัวหญิง: ท่าจากชีตหญิง
      if(s==='rain'){ if(t<0.08) return 'BR_L'; if(t<0.9) return (Math.floor(t/0.07)%2)?'BR_A':'BR_A2'; }
      else if(s==='lance'){ if(t<0.12) return 'SN_L'; if(t<0.45) return 'SN_A'; if(t<1.0) return 'SN_E'; }
      else if(s==='lock'){ const F=this.TF; if(t<0.1) return 'SN_L'; if(t<F+0.1) return 'SN_A'; if(t<F+0.6) return 'SN_E'; }
      else if(s==='fury'){ if(t<0.3) return 'G_B'; }
      return 'IDLE'; }
    _pose(){ const t=this.t, o=this.offset, s=this.skill; o.x=0; o.y=0; this.spriteAlpha=1;
      if(s==='rain'){ if(t<0.08) o.y=1; else if(t<0.9) o.y=Math.round(Math.sin(t*70)*0.8); }
      else if(s==='lance'){ if(t<0.14) o.y=Math.round(t/0.14); else if(t<0.3) o.x=-Math.round(7*eo((t-0.14)/0.16)); else if(t<1.0) o.x=-7; else if(t<1.4) o.x=-Math.round(7*(1-eo((t-1.0)/0.4))); }
      else if(s==='lock'){ const F=this.TF; if(t>=F&&t<F+0.15) o.x=-Math.round(5*eo((t-F)/0.15)); else if(t>=F+0.15&&t<F+0.9) o.x=-5; else if(t>=F+0.9&&t<F+1.3) o.x=-Math.round(5*(1-eo((t-F-0.9)/0.4))); }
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
      this.flash=Math.max(0,this.flash-dt/0.18); this.screenFx.flash=Math.min(1,this.flash); this.screenFx.tint=this.skill==='fury'?'255,140,70':'255,236,190'; this.shAmp*=Math.pow(0.0008,dt); const sa=this.shAmp; this.shake.x=Math.round((this.r()-.5)*2*sa); this.shake.y=Math.round((this.r()-.5)*2*sa);
      for(const p of this.parts){ p.age+=pd; p.x+=p.vx*pd; p.y+=p.vy*pd; p.vy+=p.g*pd; if(p.k==='d'&&p.y>FY-1&&p.vy>0){ p.y=FY-1; p.vy*=-0.38; p.vx*=0.6; } }
      this.parts=this.parts.filter(p=>p.age<p.life); for(const r of this.rings) r.age+=pd; this.rings=this.rings.filter(r=>r.age<r.life);
      this.flares=this.flares.filter(f=>(f.age+=pd)<f.life); this.slashes=this.slashes.filter(s=>t-s.t0<s.life);
      ({rain:this._uRain,lance:this._uLance,lock:this._uLock,fury:this._uFury})[this.skill].call(this,dt,d,t);
      const end=this.skill==='fury'?(this.loop?(this.stopAt!==null&&t>=this.stopAt+0.4):t>=DUR.fury):t>=DUR[this.skill];
      if(end){ this.running=false; this.offset.x=this.offset.y=0; this.shake.x=this.shake.y=0; this.spriteAlpha=1; }
    }
    muz(){ const T=this.F?F_MZP2:MZP, m=T[this.poseKey()]||T.IDLE; return [CX-34+m[0]+this.offset.x, SY+m[1]+this.offset.y]; }
    _tr(x0,y0,x1,y1,t0,life,pal,w,tail=26){ this.str.push({x0,y0,x1,y1,t0,life,pal,w,tail}); }
    _mf(big){ const [x,y]=this.muz(), R=this.r; this.flares.push({x,y,life:big?0.16:0.1,age:0,L:big?22:12,pal:2,cross:!!big},{x,y,life:0.12,age:0,L:big?14:8,pal:0}); this.sparks(x,y,big?14:5,big?150:90,12,0); this.parts.push({x,y:y-2,vx:-(20+R()*30),vy:-(60+R()*50),g:300,age:0,life:0.9,k:'d',col:7,r:1}); this.smoke(x+4,y,big?3:1,6); }
    _T(){ return [{x:this.TX,y:this.TY}].concat(this.others); }
    // ===== ห่ากระสุนฟ้าถล่ม =====
    _uRain(dt,d,t){ const R=this.r, T=this._T();
      if(t<0.1) this.aura(d,50,this.offset.x,this.offset.y,22,0);
      [0.1,0.17,0.24,0.31,0.38].forEach((u,i)=>{ if(this.once('u'+i,u)){ const [x,y]=this.muz(); this._mf(i===0); this._tr(x,y,x-4+R()*8,-12,u,0.1,i%2?0:2,1.2,30); this.shAmp=Math.max(this.shAmp,1.6); if(i===0){ this.flash=0.5; this.ring(x,y,2,16,0.6,0.25,2,0); } } });
      if(this.once('sched',0.3)){ T.forEach((o,ti)=>{ const cnt=ti===0?30:Math.max(10,22-ti*2); for(let k=0;k<cnt;k++){ const x=o.x+(R()-.5)*(ti===0?44:36), t0=0.3+k*(0.9/cnt)+R()*0.03, body=k%5===0, ey=body?o.y:FY-1; this._tr(x-6-R()*4,-14,x,ey,t0,0.13,k%3?0:2,1.1,24); this.imp.push({t:t0+0.13,x,y:ey,body}); } });
        T.forEach((o,ti)=>{ const t0=1.1+ti*0.05; this._tr(o.x-14,-30,o.x,FY-1,t0,0.16,0,3,40); this.imp.push({t:t0+0.16,x:o.x,y:FY-1,giant:true,prim:ti===0}); }); }
      for(const im of this.imp){ if(im.done||this.t<im.t) continue; im.done=1;
        if(im.giant){ const P=im.prim; this.burst(im.x,im.y-4,P?60:34,P?120:90,2.5,P?6:5,10,0.7,9); this.sparks(im.x,im.y-4,P?50:28,200,25,9); this.ring(im.x,FY,3,P?70:48,0.3,0.5,3,0); this.ring(im.x,FY,2,P?44:30,0.3,0.4,2,1); this.debris(im.x,P?14:8,150,0); this.flares.push({x:im.x,y:im.y-6,life:0.3,age:0,L:P?44:28,pal:0,cross:true}); this.shAmp=Math.max(this.shAmp,P?8:4); if(P){ this.flash=1.2; this.hs=0.08; this._groundCrack(im.x,1,40,1,this.t); this._groundCrack(im.x,-1,40,1,this.t); } this.smoke(im.x,FY-4,P?8:4,22); }
        else { const b=im.body; this.burst(im.x,im.y,b?7:4,b?60:40,1.5,b?3.4:2.4,6,0.3,b?9:0); this.sparks(im.x,im.y,b?7:3,100,12,b?9:0); this.shAmp=Math.max(this.shAmp,b?1.1:0.5); if(b) this.flares.push({x:im.x,y:im.y,life:0.12,age:0,L:11,pal:0}); else if(R()<0.5) this.ring(im.x,FY,1,10,0.3,0.2,1,3); } }
      if(t>1.3&&t<2.0) this.rate('smk',40,d,()=>{ const o=T[(R()*T.length)|0]; this.smoke(o.x-12+R()*24,FY-6,1,8); });
    }
    // ===== กระสุนทะลวงพสุธา =====
    _uLance(dt,d,t){ const R=this.r, spd=900;
      if(t<0.14){ this.aura(d,70,this.offset.x,this.offset.y,22,0); const [x,y]=this.muz(); this.rate('g',160*t/0.14,d,()=>{ const a=R()*6.2832, r=10+R()*8; this.parts.push({x:x+Math.cos(a)*r,y:y+Math.sin(a)*r,vx:-Math.cos(a)*r*5,vy:-Math.sin(a)*r*5,g:0,age:0,life:0.15,k:'f',r:1.2+R()*1.2,pal:R()<0.5?2:0}); }); }
      if(this.once('fire',0.14)){ const [x,y]=this.muz(); this.flash=1.3; this.hs=0.07; this.shAmp=9; this._mf(true); this.flares.push({x,y,life:0.26,age:0,L:36,pal:2,cross:true}); this.ring(x,y,3,34,0.8,0.3,3,2); this.burst(x,y,26,110,2,4.5,4,0.4,8); this.sparks(x,y,24,220,15,8); this.smoke(x-6,y+2,6,14); this.lance={t0:0.14,x0:x+4,y,spd}; }
      const L=this.lance; if(L){ const hx=L.x0+L.spd*(t-L.t0); if(t>L.t0&&hx<this.W+30){ this.rate('trail',150,d,()=>{ this.puff(hx-6,L.y+(R()-.5)*6,-30-R()*40,(R()-.5)*30,1.2+R()*1.5,0.3+R()*0.2,0,'f',R()<0.5?2:0); }); this.rate('sw',20,d,()=>{ this.ring(hx,L.y,2,15,1,0.22,2,R()<0.5?2:0); }); this.shAmp=Math.max(this.shAmp,2.2); } }
      this._T().forEach((o,i)=>{ const th=0.14+(o.x-(L?L.x0:CX+30))/spd; if(L&&this.once('lh'+i,th)){ const big=i===0; this.burst(o.x,o.y,big?48:30,110,2.5,5.5,8,0.6,8); this.sparks(o.x,o.y,big?44:26,240,20,8); this.ring(o.x,o.y,3,big?44:32,1,0.4,3,0); this.ring(o.x,FY,3,big?50:34,0.3,0.45,2,1); this.flares.push({x:o.x,y:o.y,life:0.3,age:0,L:big?40:28,pal:2,cross:true}); this.debris(o.x,big?12:7,140,0); this.hs=Math.max(this.hs,big?0.07:0.04); this.shAmp=Math.max(this.shAmp,big?8:5); this.beams.push({x:o.x,t0:this.t,life:0.22,w:big?5:3,pal:2}); this._groundCrack(o.x,1,22,1,this.t); this.smoke(o.x,FY-4,5,18); } });
      if(t>0.3&&t<1.5) this.rate('smk',36,d,()=>{ this.smoke(CX+30+R()*(this.W-CX-40),FY-6,1,8); });
    }
    // ===== ล็อกเป้าสังหาร =====
    _uLock(dt,d,t){ const R=this.r, TF=this.TF, T=this._T().slice(0,6);
      if(!this.lk) this.lk=T.map((o,i)=>({x:o.x,y:o.y,t0:0.14+i*0.07}));
      this.lk.forEach((k,i)=>{ if(this.once('lk'+i,k.t0)){ this.sparks(k.x,k.y,8,90,8,1); this.flares.push({x:k.x,y:k.y,life:0.12,age:0,L:12,pal:1}); this.shAmp=Math.max(this.shAmp,0.8); } });
      if(t<0.14) this.aura(d,60,this.offset.x,this.offset.y,22,0);
      if(this.once('fire',TF)){ const [x,y]=this.muz(); this.flash=1.2; this.shAmp=7; this.hs=0.06; this._mf(true); this.ring(x,y,3,32,0.8,0.3,3,2); this._tr(x,y,x+8,-14,TF,0.1,2,2.4,40); }
      this.lk.forEach((k,i)=>{ const tb=TF+0.12+i*0.05; if(this.once('b'+i,tb)){ const big=i===0, n=big?10:6; this.beams.push({x:k.x,t0:tb,life:big?0.7:0.55,w:big?12:8,pal:0}); this.flash=Math.max(this.flash,big?1.8:1); this.hs=Math.max(this.hs,big?0.14:0.05); this.shAmp=Math.max(this.shAmp,big?13:7);
          this.burst(k.x,k.y,big?110:60,big?150:110,3,big?8:6,12,0.9,9); this.sparks(k.x,k.y,big?100:50,250,25,9); this.debris(k.x,big?20:10,180,0);
          this.ring(k.x,k.y,3,big?46:34,1,0.4,3,0); this.ring(k.x,FY,4,big?84:56,0.3,0.55,3,0); this.ring(k.x,FY,2,big?54:36,0.3,0.45,2,1);
          this.flares.push({x:k.x,y:k.y,life:0.38,age:0,L:big?60:38,pal:0,cross:true},{x:k.x,y:k.y,life:0.28,age:0,L:big?34:22,pal:2});
          this._groundCrack(k.x,1,big?50:28,1,tb); this._groundCrack(k.x,-1,big?40:22,1,tb);
          for(let q=0;q<n;q++) this.tend.push({t0:tb,x:k.x,y:k.y,ang:q/n*6.2832+R()*0.4,L:26+R()*30,pal:q%3===0?1:0}); this.smoke(k.x,FY-4,big?10:5,30); } });
      this.lk.forEach((k,i)=>{ const tb=TF+0.12+i*0.05; if(t>tb&&t<tb+0.5) this.pillar(k.x,i===0?300:200,d,i===0?70:46,i===0?9:6,9); });
      if(t>TF+0.3&&t<TF+1.5) this.rate('smk',44,d,()=>{ const k=this.lk[(R()*this.lk.length)|0]; this.smoke(k.x-12+R()*24,FY-6,1,8); });
    }
    // ===== เพลิงพิโรธ (บัฟ) =====
    _orbPos(i,t){ const a=i/8*6.2832+t*1.9; return {x:CX-4+Math.cos(a)*34,y:FY-34+Math.sin(a)*13,a,z:Math.sin(a)}; }
    _uFury(dt,d,t){ const R=this.r;
      if(this.once('cast',0)){ this.flash=0.6; this.shAmp=2.5; this.ring(CX,FY,3,46,0.3,0.5,3,1); this.ring(CX,FY,2,30,0.3,0.4,2,0); const [x,y]=this.muz(); this.burst(x,y,26,90,2,4.5,6,0.5,9); this.sparks(CX,FY-28,36,140,22,9); }
      if(this.stopAt===null) this.aura(d,46,this.offset.x,this.offset.y,26,9);
      const sw=t>=0.8?Math.floor((t-0.8)/1.0):-1; if(sw>this.swn){ this.swn=sw; this.swingT=t; const i=sw%8, p=this._orbPos(i,t); this._tr(p.x,p.y,this.W+10,p.y,t,0.28,i%2?1:2,1.6,34); this.flares.push({x:p.x,y:p.y,life:0.14,age:0,L:14,pal:1}); this.sparks(p.x,p.y,10,110,10,9); this.ring(p.x,p.y,2,16,0.8,0.22,2,1); this.shAmp=Math.max(this.shAmp,1.2); this.fi=i; this.fiT=t; }
      this.rate('em',30,d,()=>{ const [x,y]=this.muz(); this.puff(x+(R()-.5)*3,y+(R()-.5)*3,(R()-.5)*10,-(10+R()*18),1+R()*1.2,0.4+R()*0.3,-24,'f',R()<0.5?1:0); });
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
    _ghost(ctx,sprite,dx,dy,al,col){ if(!this._tint){ this._tint=document.createElement('canvas'); this._tint.width=this._tint.height=68; }
      const tc=this._tint.getContext('2d'); tc.globalCompositeOperation='source-over'; tc.clearRect(0,0,68,68); tc.drawImage(sprite,0,0); tc.globalCompositeOperation='source-in'; tc.fillStyle=col; tc.fillRect(0,0,68,68);
      ctx.save(); ctx.globalAlpha=al; ctx.drawImage(this._tint,Math.round(CX-34+dx),Math.round(SY+dy)); ctx.restore(); }
    _bullet(ctx,x,y,a){ x=Math.round(x); y=Math.round(y); for(let k=0;k<8;k++){ const w=k<2?0:1; for(let dx=-w;dx<=w;dx++){ ctx.fillStyle=k<2?fs(1,dx?1:0,a):fs(0,k===7?4:(dx<0?1:(dx>0?4:2)),a); ctx.fillRect(x+dx,y-4+k,1,1); } } }
    drawBack(ctx,sprite){
      if(!this.running) return; const t=this.t, sk=this.skill; this.screenFx.desat=0; this.screenFx.dim=0; this.screenFx.skyDim=0; const HF=this.hostScreenFx;
      let dk=0; if(sk==='lock') dk=0.5*clamp((t-0.08)/0.1)*clamp((this.TF+0.9-t)/0.4); else if(sk==='rain') dk=0.26*clamp((t-0.3)/0.1)*clamp((1.5-t)/0.4);
      if(dk>0){ if(HF) this.screenFx.skyDim=dk; else { ctx.fillStyle=`rgba(14,10,6,${dk})`; ctx.fillRect(-8,-8,this.W+16,FY+8); } }
      for(const c of this.cracks){ const age=t-c.t0; if(age<0) continue; const grow=clamp(age/0.3), cool=clamp(age/1.6), n=Math.max(1,(c.pts.length*grow)|0);
        for(let i=0;i<n-1;i++){ const a=c.pts[i],b=c.pts[i+1]; this._line(ctx,a[0],a[1]+1,b[0],b[1]+1,c.pal,5,(1-cool*0.5)*0.9); this._line(ctx,a[0],a[1],b[0],b[1],c.pal,cool<0.25?1:(cool<0.6?2:3),1-cool*0.7); } }
      const circ=(cx,rad,a,spin,ticks,pal)=>{ for(let i=0;i<ticks*3;i++){ if(i%3===2) continue; const an=i/(ticks*3)*6.2832+spin; this._px(ctx,cx+Math.cos(an)*rad,FY+Math.sin(an)*rad*0.3,pal,i%6<3?1:2,a); } for(let i=0;i<ticks;i++){ const an=i/ticks*6.2832+spin, c=Math.cos(an), s=Math.sin(an)*0.3; this._line(ctx,cx+c*(rad-3),FY+s*(rad-3),cx+c*(rad+3),FY+s*(rad+3),pal,0,a*0.9); } };
      if(t<0.9&&sk!=='fury'){ const q=clamp(t/0.15)*(t>0.3?clamp(1-(t-0.3)/0.5):1); circ(CX,22*q+3,0.8*q,t*3,14,sk==='lock'?1:0); circ(CX,12*q+2,0.8*q,-t*4,8,2); }
      if(sk==='fury'){ const q=clamp(t/0.4)*(this.stopAt!==null?clamp(1-(t-this.stopAt)/0.4):1); circ(CX,26*q+2,0.75*q,t*1.6,14,1); circ(CX,14*q+1,0.75*q,-t*2.2,8,0);
        const pu=0.5+0.5*Math.sin(t*6), ox=this.offset.x, oy=this.offset.y; for(const [dx,dy] of [[-2,0],[2,0],[0,-2],[0,2]]) this._ghost(ctx,sprite,ox+dx,oy+dy,q*(0.32+0.22*pu),'rgb(255,110,30)'); this._ghost(ctx,sprite,ox,oy-1,q*0.2*pu,'rgb(255,220,110)'); }
      if(sk==='lance'&&t>0.14&&t<0.4){ for(let n=1;n<=4;n++) this._ghost(ctx,sprite,this.offset.x+n*3,this.offset.y,0.26*(1-n/5),'rgb(150,215,255)'); }
    }
    draw(ctx,sprite){
      if(!this.running) return; const t=this.t, sk=this.skill;
      for(const p of this.parts){ if(p.k!=='m') continue; const q=p.age/p.life, rx=Math.max(1,Math.round(p.r*(1+q*0.9))), ry=Math.max(1,Math.round(rx*0.75)), px0=Math.round(p.x), py0=Math.round(p.y);
        for(let dy=-ry;dy<=ry;dy++)for(let dx=-rx;dx<=rx;dx++){ const e=(dx/rx)**2+(dy/ry)**2; if(e>1) continue; if(e>0.55&&((dx+dy)&1)) continue; ctx.fillStyle=e<0.45?`rgba(120,116,126,${0.34*(1-q)})`:`rgba(62,58,70,${0.3*(1-q)})`; ctx.fillRect(px0+dx,py0+dy,1,1); } }
      for(const rg of this.rings){ const q=rg.age/rg.life, rad=rg.rad+(rg.rad2-rg.rad)*eo(q), a=(1-q)*clamp(q*7); for(let th=0;th<rg.th;th++){ const rr=rad-th, n=Math.max(24,Math.round(rr*2.4)); for(let i=0;i<n;i++){ const an=i/n*6.2832; this._px(ctx,rg.x+Math.cos(an)*rr,rg.y+Math.sin(an)*rr*rg.sq,rg.pal,th===0?(q<0.4?0:2):(q<0.5?3:4),a*(th===0?1:0.8)); } } }
      // เป้าล็อก (lock)
      if(sk==='lock'&&this.lk){ this.lk.forEach((k,i)=>{ const age=t-k.t0, tb=this.TF+0.12+i*0.05; if(age<0||t>tb) return; const q=clamp(age/0.1), R0=26-17*eo(q), spin=age*6, fl=(Math.floor(age*18)%2)?1:0.8; const n=Math.max(24,Math.round(R0*3));
          for(let a=0;a<n;a++){ const an=a/n*6.2832; this._px(ctx,k.x+Math.cos(an)*R0,k.y+Math.sin(an)*R0,1,a%6<4?0:2,fl); }
          for(let a=0;a<4;a++){ const an=a*1.5708+spin, c=Math.cos(an), s=Math.sin(an); this._line(ctx,k.x+c*(R0-4),k.y+s*(R0-4),k.x+c*(R0+5),k.y+s*(R0+5),1,0,fl); }
          this._line(ctx,k.x-4,k.y,k.x+4,k.y,1,0,fl); this._line(ctx,k.x,k.y-4,k.x,k.y+4,1,0,fl); }); }
      ctx.save(); ctx.globalCompositeOperation='lighter';
      const nf=this.parts.reduce((n,p)=>n+(p.k==='f'),0), df=Math.min(1,130/Math.max(1,nf)); for(const p of this.parts){ if(p.k!=='f') continue; const q=p.age/p.life; this._disc(ctx,p.x,p.y,Math.max(0.6,p.r*Math.pow(1-q,0.6)),q,Math.min(1,(1-q)*1.5)*0.62*df,p.pal||0); }
      const glow=(x,y,r,a,pi)=>{ const g=ctx.createRadialGradient(x,y,0,x,y,r), c=PAL[pi||0][2]; g.addColorStop(0,`rgba(${c[0]},${c[1]},${c[2]},${a})`); g.addColorStop(1,`rgba(${c[0]>>1},${c[1]>>1},${c[2]},0)`); ctx.fillStyle=g; ctx.fillRect(x-r,y-r,r*2,r*2); };
      // เส้นกระสุน
      for(const s of this.str){ const age=t-s.t0; if(age<0||age>s.life+0.12) continue; const q=clamp(age/s.life), dx=s.x1-s.x0, dy=s.y1-s.y0, len=Math.hypot(dx,dy)||1, ux=dx/len, uy=dy/len, hd=len*q, fd=age>s.life?clamp(1-(age-s.life)/0.12):1, tl=Math.min(hd,s.tail);
        for(let k=0;k<tl;k++){ const px=s.x0+ux*(hd-k), py=s.y0+uy*(hd-k), i=k<2?0:(k<tl*0.4?1:(k<tl*0.75?2:3)), al=fd*(1-k/(tl+1)*0.7); this._px(ctx,px,py,s.pal,i,al); const w=Math.round(s.w*(1-k/(tl+1))); for(let m=1;m<=w;m++){ this._px(ctx,px-uy*m,py+ux*m,s.pal,i+1,al*0.8); this._px(ctx,px+uy*m,py-ux*m,s.pal,i+1,al*0.8); } }
        if(age<=s.life) glow(s.x0+ux*hd,s.y0+uy*hd,6+s.w*3,0.5,s.pal); }
      // กระสุนทะลวง (lance)
      const Lc=this.lance; if(sk==='lance'&&Lc&&t>Lc.t0){ const hx=Lc.x0+Lc.spd*(t-Lc.t0), fd=hx>this.W+10?clamp(1-(hx-this.W-10)/50):1; if(fd>0){
          for(let k=0;k<70;k++){ const i=k<3?0:(k<20?1:(k<45?2:3)); for(let m=-2;m<=2;m++){ const w=Math.abs(m); if(w>2-Math.floor(k/30)) continue; this._px(ctx,hx-k,Lc.y+m,w===0?2:2,w===0?Math.min(i,2):Math.min(i+1,4),fd*(1-k/75)); } }
          for(let k=1;k<=7;k++){ const x=hx-13*k, hh=3+k*2.2, a=fd*(1-k/8); this._line(ctx,x,Lc.y,x-hh*1.1,Lc.y-hh,2,k<3?0:1,a); this._line(ctx,x,Lc.y,x-hh*1.1,Lc.y+hh,2,k<3?0:1,a); }
          glow(hx,Lc.y,22,0.8*fd,2); glow(hx,Lc.y,11,0.9*fd,0); for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++) this._px(ctx,hx+a,Lc.y+b,2,0,fd); } }
      // ลำแสงตกฟ้า
      for(const b of this.beams){ const age=t-b.t0; if(age<0) continue; const q=age/b.life; if(q>1) continue; const g=clamp(age/0.06), w=b.w*(1-q*q), a=1-q*0.6, ye=sk==='lance'?FY:FY*g, y0=sk==='lance'?Math.max(0,FY-FY*g):0;
        for(let y=y0;y<ye;y++){ for(let dx=-Math.ceil(w);dx<=w;dx++){ const k=Math.abs(dx)/(w+0.01); this._px(ctx,b.x+dx+Math.round(Math.sin(y*0.4+age*30)*1),y,b.pal,k<0.35?0:(k<0.7?1:2),a*(0.5+0.5*(y/FY))); } } glow(b.x,FY*0.5,28,0.25*a,b.pal); glow(b.x,FY-4,26,0.5*a,b.pal); }
      for(const f of this.flares){ const q=f.age/f.life, L=f.L*(0.4+q*0.9), a=(1-q);
        for(let k=0;k<8;k++){ const an=k*0.7854, len=L*(k%2?0.5:1); for(let s=2;s<len;s++){ this._px(ctx,f.x+Math.cos(an)*s,f.y+Math.sin(an)*s*0.9,f.pal,s<len*0.5?0:1,a*(1-s/len)); } }
        if(f.cross){ this._line(ctx,f.x-L*1.7,f.y,f.x+L*1.7,f.y,f.pal,0,a); this._line(ctx,f.x,f.y-L*1.1,f.x,f.y+L*1.1,f.pal,0,a); }
        glow(f.x,f.y,L*0.7,0.8*a,f.pal); }
      for(const td of this.tend){ const age=t-td.t0; if(age<0||age>0.6) continue; const q=age/0.6, L=td.L*eo(Math.min(1,age/0.18)), c=Math.cos(td.ang), s=Math.sin(td.ang); for(let k=3;k<L;k++){ const w=Math.sin(k*0.45+age*20)*1.2; this._px(ctx,td.x+c*k-s*w,td.y+s*k*0.8+c*w,td.pal,k<L*0.45?1:2,(1-q)*(1-k/(L+1))); } }
      if(sk==='fury'){ const q=clamp(t/0.4)*(this.stopAt!==null?clamp(1-(t-this.stopAt)/0.4):1); for(let i=0;i<8;i++){ const p=this._orbPos(i,t); glow(p.x,p.y,10,0.25*q*(p.z<0?0.5:1),i%2?1:0); } const [mx2,my2]=this.muz(); glow(mx2,my2,12,0.4*q,1); }
      ctx.restore();
      if(sk==='fury'){ const q=clamp(t/0.4)*(this.stopAt!==null?clamp(1-(t-this.stopAt)/0.4):1);
        for(let i=0;i<8;i++){ const p=this._orbPos(i,t), hide=(i===this.fi&&t-this.fiT<0.3)?clamp((t-this.fiT)/0.3):1; this._bullet(ctx,p.x,p.y,0.95*q*hide*(p.z<0?0.55:1)); } }
      for(const p of this.parts){ const q=p.age/p.life;
        if(p.k==='s'){ this._px(ctx,p.x,p.y,p.pal||0,q<0.4?0:(q<0.7?1:2),1-q); this._px(ctx,p.x-p.vx*0.02,p.y-p.vy*0.02,p.pal||0,2,0.7*(1-q)); }
        else if(p.k==='d'){ if(p.col===7){ ctx.fillStyle=`rgba(240,190,70,${1-q*0.6})`; ctx.fillRect(Math.round(p.x),Math.round(p.y),2,1); } else { ctx.fillStyle=`rgba(${p.r>1?'140,112,80':'104,82,58'},${1-q*0.6})`; ctx.fillRect(Math.round(p.x),Math.round(p.y),p.r,p.r); } } }
      if(this.flash>0&&!this.hostScreenFx){ ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.fillStyle=`rgba(${sk==='fury'?'255,140,70':'255,236,190'},${0.34*Math.min(1,this.flash)})`; ctx.fillRect(-8,-8,this.W+16,this.H+16); ctx.restore(); }
    }
  }
