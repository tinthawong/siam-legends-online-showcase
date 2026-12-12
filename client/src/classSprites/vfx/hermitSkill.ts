// @ts-nocheck — ย้ายมาจากไฟล์เอฟเฟกต์ของผู้ใช้ v3 (hermitSkillVfx.js · แก้ระยะจำกัด/กรอบสี่เหลี่ยม) แบบตรงตัว เปลี่ยนแค่รูปแบบโมดูล (IIFE → export) · ไม่ใช้ Phaser: วาดลง Canvas 2D
// HermitSkillVfx "จัดเต็ม" — 3 สกิลของคลาสฤาษี (Canvas 2D พิกเซลอาร์ต 1 หน่วย = 1 พิกเซลเกม)
//   'heal' น้ำทิพย์ชโลม (ดอกบัวบาน ฝนแสงทอง ฟื้นฟูทั้งปาร์ตี้) · 'orb' ลูกแก้วสว่าง (ลูกแสงวนแล้วพุ่งใส่ ปิดท้ายลูกใหญ่ระเบิด) · 'smite' อสุนีแสงสวรรค์ (วงล้อแสงหลังตัว เรียกเสาแสงฟาดจากฟ้า)
//   โทนทองขาว + ชมพูดอกบัว + ฟ้าน้ำทิพย์ — ไม่มีรูปเคารพ ใช้แต่ยันต์ วงล้อแสง และดอกบัวลายเส้นนามธรรม
//   ออกแบบหันขวา (E) — ทิศซ้ายให้เกมกลับด้านทั้งฉาก
// ผืนผ้าใบ 192x112 · ตัวละคร (เซลล์ 68) วางที่ (CX-34+offset.x, SY+offset.y) · CX=72 เท้า y=88
// ใช้: fx.start(); ทุกเฟรม: fx.update(dt,sprite); ctx.translate(fx.shake.x,fx.shake.y); fx.drawBack(ctx,sprite); วาดตัวละคร; fx.draw(ctx,sprite)

const CX=72, SY=33, FY=88, DTX=CX+52, DTY=62, STAFF=[CX-34+49,SY+22], HM={HE_A:[47,20],HE_B:[52,23],HE_C:[48,21],HE_D:[49,21],IDLE:[49,22],OR_A:[55,44],OR_B:[46,11],OR_C:[56,38],OR_D:[48,18],SM_A:[45,14],SM_B:[57,45],SM_C:[48,22],SM_D:[53,42]}, HEAD=[CX+1,SY+7], W=192, H=112;
const PAL=[
  [[255,255,255],[255,251,222],[255,236,165],[250,212,115],[225,172,72],[170,118,42]],   // ทองขาว
  [[255,255,255],[255,238,245],[255,205,222],[246,152,184],[205,102,144],[124,58,94]],   // ชมพูบัว
  [[255,255,255],[225,255,250],[170,245,235],[100,215,205],[50,160,160],[25,96,104]] ];   // ฟ้าน้ำทิพย์
import { hermit1Key, F_HM, F_HEAD } from "./femaleSkill";
export const DUR={heal:3.5,orb:3.1,smite:3.5};
export const NAME={heal:'น้ำทิพย์ชโลม',orb:'ลูกแก้วสว่าง',smite:'อสุนีแสงสวรรค์'};
function rng(seed){ let a=seed>>>0; return ()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)), eo=q=>1-Math.pow(1-q,3), ei=q=>q*q*q;
const STY=PAL.map(P=>P.map(c=>Array.from({length:9},(_,k)=>`rgba(${c[0]},${c[1]},${c[2]},${k/8})`)));
const fs=(pi,i,a)=>STY[pi][Math.max(0,Math.min(5,i))][Math.max(0,Math.min(8,Math.round(a*8)))];

export class HermitSkillVfx {
  constructor(skill='heal', seed=5, opts){ const o=opts||{}; this.F=!!o.female; this.TX=o.targetX!=null?CX+o.targetX:DTX; this.TY=o.targetY!=null?FY-o.targetY:DTY; this.W=CX+(o.reach!=null?o.reach:W-CX); this.hostScreenFx=!!o.hostScreenFx; this.skill=skill; this.seed=seed; this.running=false; this.shake={x:0,y:0}; this.offset={x:0,y:0}; this.reset(); }
  // ฟลัช/มืดทั้งจอ: ค่าเริ่มต้นวาดเป็นวงกลมไล่เฉดที่จางสนิทก่อนขอบแคนวาส (ไม่เกิดกรอบสี่เหลี่ยม) · ถ้าส่ง opts.hostScreenFx=true โมดูลจะไม่วาด ให้โฮสต์วาดทับทั้งจอเองจาก fx.screenFx
  _veil(ctx,rgb,a){ if(this.hostScreenFx||a<=0.004) return; const cx=CX, cy=FY-34, R=54; const g=ctx.createRadialGradient(cx,cy,0,cx,cy,R); g.addColorStop(0,`rgba(${rgb},${a})`); g.addColorStop(0.6,`rgba(${rgb},${a*0.55})`); g.addColorStop(1,`rgba(${rgb},0)`); ctx.fillStyle=g; ctx.fillRect(cx-R,cy-R,2*R,2*R); }
  get screenFx(){ return {flash:Math.min(1,this.flash),flashRGB:'255,240,190',flashMax:0.34,dim:Math.min(1,this.dim||0),dimRGB:'8,10,28',dimMax:0.45}; }
  static get DURATION(){ return DUR; } static get NAMES(){ return NAME; } static get SIZE(){ return {w:W,h:H,cx:CX,sy:SY,cell:68}; }
  reset(){ this.r=rng(this.seed); this.t=0; this.parts=[]; this.fired={}; this.acc={}; this.flash=0; this.shAmp=0; this.hs=0; this.dim=0; this.rings=[]; this.flares=[]; this._edge=null; this.orbs=[]; this.bigOrb=null; this.beam=null; }
  // ท่าจริง: เฟรมในแถบ hermit_poses_all.png (0 HE_A,1 HE_B,2 HE_C,3 HE_D,4 IDLE) · HM = ปลายไม้เท้าในเซลล์ 68
  poseKey(){ const t=this.t; if(this.F) return hermit1Key(this.skill,t); if(this.skill==='smite'){ if(t<1.3) return 'SM_A'; if(t<1.55) return 'SM_B'; if(t<2.6) return 'SM_C'; if(t<3.1) return 'SM_D'; return 'IDLE'; } if(this.skill==='orb'){ if(t<0.5) return 'OR_A'; if(t<1.95) return 'OR_B'; if(t<2.3) return 'OR_C'; if(t<2.8) return 'OR_D'; return 'IDLE'; } if(this.skill==='heal'){ if(t<0.9) return 'HE_A'; if(t<1.3) return 'HE_B'; if(t<2.5) return 'HE_C'; if(t<3.0) return 'HE_D'; } return 'IDLE'; }
  start(){ this.reset(); this.running=true; if(this.skill==='orb'){ for(let i=0;i<5;i++) this.orbs.push({i,ts:0.35+i*0.1,tl:1.0+i*0.14,dur:0.28,done:false}); } }
  get active(){ return this.running; } get duration(){ return DUR[this.skill]; }
  once(k,tt){ if(this.t>=tt&&!this.fired[k]){ this.fired[k]=1; return true;} return false; }
  rate(k,hz,dt,fn){ this.acc[k]=(this.acc[k]||0)+hz*dt; while(this.acc[k]>=1){ this.acc[k]-=1; fn(); } }
  puff(x,y,vx,vy,r,life,g=-30,k='f',pal=0){ this.parts.push({x,y,vx,vy,r,life,age:0,g,k,pal,ph:this.r()*6.28}); }
  burst(x,y,n,sp,r0=3,r1=6,up=0,life=0.6,pal=0){ const R=this.r; for(let i=0;i<n;i++){ const a=R()*6.2832, s=sp*(0.25+R()*0.85); this.puff(x+(R()-.5)*4+Math.cos(a)*s*0.05,y+(R()-.5)*4+(Math.sin(a)*s*0.85-up)*0.05,Math.cos(a)*s,Math.sin(a)*s*0.85-up,r0+R()*(r1-r0),life*(0.6+R()*0.8),-20,'f',pal===3?(R()<0.3?1:0):pal); } }
  sparks(x,y,n,sp,up=20,pal=0){ const R=this.r; for(let i=0;i<n;i++){ const a=R()*6.2832, s=sp*(0.3+R()*0.9); this.parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-up,g:120,age:0,life:0.4+R()*0.6,k:'s',r:1,pal:pal===3?(R()<0.3?1:0):pal}); } }
  ring(x,y,rad,rad2,sq,life,th=2,pal=0){ this.rings.push({x,y,rad,rad2,sq,life,age:0,th,pal}); }
  aura(dt,hz,ox,oy,spd=24,pal=0){ const E=this._edge; if(!E||!E.length) return; const R=this.r; this.rate('aura',hz,dt,()=>{ const e=E[(R()*E.length)|0]; this.puff(CX-34+ox+e[0]+(R()-.5),SY+oy+e[1],(R()-.5)*8,-(spd*0.5+R()*spd),1.1+R()*1.3,0.45+R()*0.4,-28,'f',pal===3?(R()<0.3?1:0):pal); }); }
  update(dt,sprite){
    if(!this.running) return;
    { const pk=this.poseKey(); if(pk!==this._pk||this.handM){ this._pk=pk; this._edge=null; const m=(this.handM&&this.handM())||(this.F?F_HM:HM)[pk]||(this.F?F_HM:HM).IDLE;   // handM: ชุดพระ (monkPoses.ts) มือตามเฟรมท่าพระทุกเฟรม
    STAFF[0]=CX-34+m[0]; STAFF[1]=SY+m[1]; } }
    if(sprite&&!this._edge){ const id=sprite.getContext('2d').getImageData(0,0,68,68).data, A=(x,y)=>(x<0||y<0||x>67||y>67)?0:id[(y*68+x)*4+3]; this._edge=[]; for(let y=0;y<68;y++)for(let x=0;x<68;x++) if(A(x,y)>10&&(A(x-1,y)<10||A(x+1,y)<10||A(x,y-1)<10)) this._edge.push([x,y]); }
    let d=dt; if(this.hs>0){ this.hs-=dt; d=dt*0.05; }
    this.t+=d; const t=this.t;
    this.flash=Math.max(0,this.flash-dt/0.22); this.dim=Math.max(0,this.dim-dt/0.5); this.shAmp*=Math.pow(0.0008,dt); const sa=this.shAmp; this.shake.x=Math.round((this.r()-.5)*2*sa); this.shake.y=Math.round((this.r()-.5)*2*sa);
    const dying=[]; for(const p of this.parts){ p.age+=d; p.x+=p.vx*d+(p.k==='q'?Math.sin(p.age*3+p.ph)*10*d:0); p.y+=p.vy*d; p.vy+=p.g*d; if(p.k==='r'&&p.age>=p.life) dying.push(p); }
    for(const p of dying){ const R=this.r; this.parts.push({x:p.x,y:FY-1+(R()-.5)*3,vx:-12-R()*8,vy:-(14+R()*16),g:90,age:0,life:0.3,k:'s',r:1,pal:p.pal},{x:p.x,y:FY-1+(R()-.5)*3,vx:12+R()*8,vy:-(14+R()*16),g:90,age:0,life:0.3,k:'s',r:1,pal:p.pal}); }
    this.parts=this.parts.filter(p=>p.age<p.life); for(const r of this.rings) r.age+=d; this.rings=this.rings.filter(r=>r.age<r.life);
    this.flares=this.flares.filter(f=>(f.age+=d)<f.life);
    ({heal:this._uHeal,orb:this._uOrb,smite:this._uSmite})[this.skill].call(this,dt,d,t);
    if(this.t>=DUR[this.skill]) { this.running=false; this.shake.x=this.shake.y=0; }
  }
  // ===== น้ำทิพย์ชโลม =====
  _lot(t){ return clamp((t-0.9)/0.55)*(t>2.9?clamp(1-(t-2.9)/0.6):1); }
  _uHeal(dt,d,t){ const R=this.r;
    if(t<3.0) this.aura(d,36,0,0,22,3);
    if(t<0.9){ const q=t/0.9; this.rate('cv',60+q*140,d,()=>{ const an=R()*6.2832, dd=30+R()*14; this.parts.push({x:STAFF[0]+Math.cos(an)*dd,y:STAFF[1]+Math.sin(an)*dd*0.8,vx:-Math.cos(an)*dd*3.2,vy:-Math.sin(an)*dd*2.6,g:0,age:0,life:0.3,k:'f',r:1+R()*1.4,pal:R()<0.5?0:2}); }); }
    if(this.once('bloom',0.9)){ this.flash=0.55; this.ring(CX,FY,3,76,0.3,0.75,3,0); this.ring(CX,FY,2,48,0.3,0.55,2,1); this.ring(CX,FY,2,30,0.3,0.4,2,2); this.burst(CX,FY-8,44,80,2,4.5,24,0.8,3); this.sparks(CX,FY-10,36,120,30,3); }
    if(t>0.9&&t<2.8) this.rate('lt',50,d,()=>{ const an=R()*6.2832, rr=R()*28; this.puff(CX+Math.cos(an)*rr,FY-4+Math.sin(an)*rr*0.3,(R()-.5)*6,-(28+R()*50),1.2+R()*1.6,0.7+R()*0.6,-6,'f',R()<0.5?0:1); });
    if(t>1.0&&t<2.7){ this.rate('rain',190,d,()=>{ const x=CX-36+R()*150, vy=140+R()*60; this.parts.push({x,y:-6,vx:-5,vy,g:0,age:0,life:(FY-2+6)/vy,k:'r',r:1,pal:R()<0.6?2:0}); });
      this.rate('pet',18,d,()=>{ this.parts.push({x:CX-30+R()*140,y:-6,vx:-4,vy:22+R()*16,g:0,age:0,life:4,k:'q',r:1,pal:1,ph:R()*6.28}); });
      this.rate('pls',34,d,()=>{ const px=R()<0.5?CX+(R()-.5)*40:this.TX+(R()-.5)*36; this.parts.push({x:px,y:FY-4-R()*10,vx:(R()-.5)*4,vy:-(14+R()*22),g:0,age:0,life:1.0+R()*0.6,k:'p',r:1,pal:R()<0.65?2:0}); }); }
    if(this.once('wave',1.05)){ this.ring(CX+4,FY-14,2,60,0.9,0.5,2,2); }
    if(this.once('ally',1.3)){ this.flash=Math.max(this.flash,0.4); this.ring(this.TX,FY,3,36,0.3,0.55,2,2); this.ring(this.TX,FY,2,24,0.3,0.4,2,0); this.burst(this.TX,FY-28,26,60,2,4,10,0.6,3); this.sparks(this.TX,FY-26,22,90,20,3); this.flares.push({x:this.TX,y:FY-28,life:0.3,age:0,L:22,pal:0}); this.parts.push({x:this.TX,y:FY-36,vx:0,vy:-14,g:0,age:0,life:1.3,k:'P',r:2,pal:2}); }
    if(this.once('self',1.15)){ this.parts.push({x:CX+2,y:FY-52,vx:0,vy:-14,g:0,age:0,life:1.3,k:'P',r:2,pal:2}); }
  }
  // ===== ลูกแก้วสว่าง =====
  _orbBase(o,t){ const a=-2.55+o.i*0.52, wob=0.18*Math.sin(t*3+o.i*1.3); return [CX+10+Math.cos(a+wob)*27, SY+2+Math.sin(a+wob)*17+Math.sin(t*4+o.i)*1.2]; }
  _orbPos(o,t){ const P0=this._orbBase(o,o.tl), T=[this.TX+(o.i-2)*3,this.TY+((o.i%3)-1)*6]; if(t<o.tl) return this._orbBase(o,t); const q=clamp((t-o.tl)/o.dur), e=q*q*(3-2*q), C=[(P0[0]+T[0])/2-10,Math.min(P0[1],T[1])-34]; return [(1-e)*(1-e)*P0[0]+2*(1-e)*e*C[0]+e*e*T[0],(1-e)*(1-e)*P0[1]+2*(1-e)*e*C[1]+e*e*T[1]]; }
  _uOrb(dt,d,t){ const R=this.r;
    if(t<2.2) this.aura(d,30,0,0,22,0);
    if(t<0.5){ this.rate('gs',120*t,d,()=>{ const an=R()*6.2832, dd=16+R()*10; this.parts.push({x:STAFF[0]+Math.cos(an)*dd,y:STAFF[1]+Math.sin(an)*dd,vx:-Math.cos(an)*dd*4,vy:-Math.sin(an)*dd*4,g:0,age:0,life:0.25,k:'f',r:1+R()*1.2,pal:0}); }); }
    for(const o of this.orbs){ if(this.once('sp'+o.i,o.ts)){ const P=this._orbBase(o,t); this.burst(P[0],P[1],8,40,1.2,2.4,6,0.4,3); this.flares.push({x:P[0],y:P[1],life:0.14,age:0,L:9,pal:0}); }
      if(t>o.tl&&t<o.tl+o.dur){ const P=this._orbPos(o,t); this.rate('tr'+o.i,260,d,()=>{ this.puff(P[0]+(R()-.5)*2,P[1]+(R()-.5)*2,(R()-.5)*14,(R()-.5)*14,1.2+R()*1.6,0.28+R()*0.2,-10,'f',R()<0.3?1:0); }); }
      if(this.once('hit'+o.i,o.tl+o.dur)){ const x=this.TX+(o.i-2)*3,y=this.TY+((o.i%3)-1)*6; this.burst(x,y,16,60,2,4,8,0.45,3); this.sparks(x,y,14,100,10,3); this.flares.push({x,y,life:0.2,age:0,L:20,pal:0}); this.ring(x,y,2,22,1.0,0.3,2,o.i%2?1:0); this.shAmp=Math.max(this.shAmp,1.1); this.hs=Math.max(this.hs,0.015); } }
    if(t>1.45&&t<1.95){ const q=(t-1.45)/0.5; this.rate('bc',120+q*280,d,()=>{ const an=R()*6.2832, dd=26+R()*14; this.parts.push({x:STAFF[0]+Math.cos(an)*dd,y:STAFF[1]-4+Math.sin(an)*dd*0.8,vx:-Math.cos(an)*dd*3.6,vy:-Math.sin(an)*dd*3,g:0,age:0,life:0.3,k:'f',r:1.2+R()*1.5,pal:R()<0.3?1:0}); }); this.bigOrb={q,state:'charge'}; }
    if(t>=1.95&&t<2.13){ const q=(t-1.95)/0.18, x=STAFF[0]+(this.TX-STAFF[0])*q, y=STAFF[1]-4+(this.TY-STAFF[1]+4)*q; this.bigOrb={q:1,state:'fly',x,y}; this.rate('bf',480,d,()=>{ this.puff(x-R()*20,y+(R()-.5)*6,-(40+R()*80),(R()-.5)*20,2.2+R()*2.8,0.3+R()*0.2,-10,'f',R()<0.35?1:0); }); } else if(t>=2.13) this.bigOrb=null;
    if(this.once('boom',2.13)){ const x=this.TX,y=this.TY; this.flash=1.15; this.hs=0.11; this.shAmp=7; this.burst(x,y,75,125,3,7,14,0.85,3); this.sparks(x,y,80,210,20,3);
      this.ring(x,y,3,40,1.0,0.4,3,0); this.ring(x,y,2,26,1.0,0.3,2,1); this.ring(x,FY,4,70,0.3,0.6,3,0); this.ring(x,FY,2,46,0.3,0.45,2,2); this.flares.push({x,y,life:0.36,age:0,L:46,pal:0,cross:true});
      for(let k=0;k<12;k++) this.blades=(this.blades||[]).concat({t0:2.13,x,y,ang:k/12*6.2832+0.13,L:34+R()*26,pal:k%3===0?1:0}); }
    if(t>2.13&&t<2.9) this.rate('lt',70,d,()=>{ this.puff(this.TX+(R()-.5)*36,this.TY+10+(R()-.5)*20,(R()-.5)*8,-(16+R()*30),1.1+R()*1.5,0.8+R()*0.6,-6,'f',R()<0.4?1:0); });
  }
  // ===== อสุนีแสงสวรรค์ =====
  _wheel(t){ return clamp(t/0.9)*(t>1.5?clamp(1-(t-1.5)/0.25):1); }
  _uSmite(dt,d,t){ const R=this.r;
    if(t<1.5){ const q=clamp(t/1.3); this.shAmp=Math.max(this.shAmp,q*1.1); this.aura(d,30+q*130,0,0,30,3);
      this.rate('mt',60+q*180,d,()=>{ const an=R()*6.2832, dd=24+R()*12; this.parts.push({x:CX+Math.cos(an)*dd,y:SY+20+Math.sin(an)*dd*0.8,vx:-Math.cos(an)*dd*3,vy:-Math.sin(an)*dd*2.4-10,g:0,age:0,life:0.3,k:'f',r:1+R()*1.4,pal:R()<0.3?1:0}); });
      this.rate('up',50*q,d,()=>{ this.puff(this.TX+(R()-.5)*50,FY-2,(R()-.5)*4,-(20+R()*40),1.2+R()*1.4,0.8+R()*0.6,-4,'f',R()<0.4?1:0); }); }
    if(this.once('call',1.3)){ this.dim=1; this.flash=0.3; this.ring(CX,FY,3,40,0.3,0.4,2,0); }
    if(this.once('beam',1.55)){ this.beam={t0:1.55}; this.flash=1.3; this.hs=0.12; this.shAmp=8; this.dim=0.2; const x=this.TX,y=FY-6;
      this.ring(x,FY,4,86,0.3,0.7,3,0); this.ring(x,FY,3,60,0.3,0.6,3,1); this.ring(x,FY,2,38,0.3,0.45,2,2); this.ring(x,y-10,3,36,1.0,0.35,2,0);
      this.burst(x,y,70,120,3,6.5,18,0.85,3); this.sparks(x,y,90,230,40,3); this.flares.push({x,y:y-8,life:0.4,age:0,L:48,pal:0,cross:true});
      this.blades=[]; for(let k=0;k<14;k++) this.blades.push({t0:1.55,x,y:FY-1,ang:(k<7?0:3.14159)+((k%7)-3)*0.07,L:50+R()*40,pal:k%3===0?1:0,flat:true}); }
    if(t>1.55&&t<2.05){ const q=clamp(1-(t-1.55)/0.5); this.rate('dbs',320*q,d,()=>{ const dx=(R()-.5)*34; this.parts.push({x:this.TX+dx,y:FY-2-R()*8,vx:dx*0.8,vy:-(60+R()*100),g:-30,age:0,life:0.6+R()*0.5,k:'s',r:1,pal:R()<0.3?1:0}); });
      this.rate('wsp',200*q,d,()=>{ const dx=(R()-.5)*20; this.puff(this.TX+dx,FY-2-R()*40,dx*0.6,-(40+R()*70),1.6+R()*2,0.4+R()*0.3,-10,'f',R()<0.3?1:0); }); }
    if(t>1.9&&t<3.1){ this.rate('fth',44,d,()=>{ this.parts.push({x:this.TX-30+R()*60,y:-6,vx:-3,vy:20+R()*20,g:0,age:0,life:4,k:'q',r:1,pal:R()<0.5?0:1,ph:R()*6.28}); }); this.rate('mot',34,d,()=>{ this.parts.push({x:this.TX-30+R()*60,y:FY-4-R()*8,vx:(R()-.5)*4,vy:-(14+R()*22),g:0,age:0,life:1+R()*0.6,k:'p',r:1,pal:R()<0.6?0:2}); }); }
  }
  // ===== วาด =====
  _px(ctx,x,y,pi,i,a){ ctx.fillStyle=fs(pi,i,a); ctx.fillRect(Math.round(x),Math.round(y),1,1); }
  _disc(ctx,x,y,r,q,a,pi){ x=Math.round(x); y=Math.round(y); const Rr=Math.ceil(r); for(let dy=-Rr;dy<=Rr;dy++)for(let dx=-Rr;dx<=Rr;dx++){ const dd=Math.sqrt(dx*dx+dy*dy); if(dd>r) continue; const tt=clamp(q*0.9+dd/r*0.5); ctx.fillStyle=fs(pi,(tt*4.4)|0,a); ctx.fillRect(x+dx,y+dy,1,1); } }
  _line(ctx,x0,y0,x1,y1,pi,i,a){ const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0))|0; for(let k=0;k<=n;k++){ const q=n?k/n:0; this._px(ctx,x0+(x1-x0)*q,y0+(y1-y0)*q,pi,i,a); } }
  _glow(ctx,x,y,r,a,pi){ const c=PAL[pi||0][2], g=ctx.createRadialGradient(x,y,0,x,y,r); g.addColorStop(0,`rgba(${c[0]},${c[1]},${c[2]},${a})`); g.addColorStop(1,`rgba(${c[0]},${c[1]>>1},${c[2]>>1},0)`); ctx.fillStyle=g; ctx.fillRect(x-r,y-r,r*2,r*2); }
  _hex(ctx,cx,cy,rad,sq,spin,a,pi){ const pts=[]; for(let i=0;i<6;i++){ const an=spin+i*1.0472; pts.push([cx+Math.cos(an)*rad,cy+Math.sin(an)*rad*sq]); } for(let i=0;i<6;i++){ const p=pts[i], q=pts[(i+2)%6]; this._line(ctx,p[0],p[1],q[0],q[1],pi,i%2?1:2,a); } }
  _rune(ctx,cx,cy,rad,sq,spin,a,pi,ticks){ const n=Math.max(30,Math.round(rad*3)); for(let i=0;i<n;i++){ if(i%3===2) continue; const an=i/n*6.2832+spin; this._px(ctx,cx+Math.cos(an)*rad,cy+Math.sin(an)*rad*sq,pi,i%6<3?1:2,a); }
    for(let i=0;i<ticks;i++){ const an=i/ticks*6.2832-spin*0.6, c=Math.cos(an), s=Math.sin(an)*sq; this._line(ctx,cx+c*(rad-3),cy+s*(rad-3),cx+c*(rad+3),cy+s*(rad+3),pi,0,a*0.9); } }
  // ดอกบัวมุมมองเฉียง: กลีบ 3 ชั้น ปลายกลีบยกขึ้น
  _lotus(ctx,cx,cy,rx,bloom,a){ if(bloom<=0) return; const ry=rx*0.34;
    for(let L=0;L<3;L++){ const n=8+L*2, len=rx*(1-L*0.25)*bloom, wid=(5.2-L*0.9)*bloom, lift=(7+L*5)*bloom, off=L*0.39;
      for(let k=0;k<n;k++){ const an=off+k/n*6.2832, c=Math.cos(an), s=Math.sin(an); const back=s<0; if((L===0)!==back&&false) continue;
        for(let u=0;u<=1.001;u+=0.035){ const px=cx+c*u*len, py=cy+s*u*len*0.34-Math.sin(u*3.14*0.85)*lift*(0.4+0.6*u), hw=wid*Math.pow(Math.sin(u*3.14),0.7)+0.4;
          const idx=u<0.25?0:(u<0.55?1:(u<0.85?2:3));
          for(let w=-hw;w<=hw;w+=1){ const ex=-s*w, ey=c*w*0.34; const edge=Math.abs(w)>hw-1; this._px(ctx,px+ex,py+ey,1,edge?Math.min(5,idx+2):idx,a*(back?0.7:1)); } } } }
    for(let i=0;i<10;i++){ const an=i/10*6.2832, rr=3*bloom; this._px(ctx,cx+Math.cos(an)*rr,cy-4*bloom+Math.sin(an)*rr*0.4,0,i%2?2:3,a); } }
  drawBack(ctx,sprite){
    if(!this.running) return; const t=this.t;
    if(this.dim>0){ this._veil(ctx,'8,10,28',0.45*Math.min(1,this.dim)); }
    if(this.skill==='heal'){
      const q=clamp(t/0.9), a=Math.min(1,q*1.3)*(t>2.9?clamp(1-(t-2.9)/0.6):1);
      if(t<3.5){ this._rune(ctx,CX,FY,28*q+4,0.3,t*1.4,a,0,16); this._rune(ctx,CX,FY,18*q+2,0.3,-t*2,a*0.9,2,10); if(q>0.4) this._hex(ctx,CX,FY,24*q,0.3,t*0.9,a*0.9*clamp((q-0.4)/0.4),0); }
      const lb=this._lot(t); if(lb>0){ ctx.save(); ctx.globalCompositeOperation='lighter'; const hw=Math.round(8+8*lb); for(let dx=-hw;dx<=hw;dx++){ const f=Math.pow(1-Math.abs(dx)/(hw+1),1.7), g=ctx.createLinearGradient(0,0,0,FY); g.addColorStop(0,'rgba(255,240,180,0)'); g.addColorStop(0.5,`rgba(255,236,170,${0.14*lb*f})`); g.addColorStop(1,`rgba(255,226,150,${0.3*lb*f})`); ctx.fillStyle=g; ctx.fillRect(CX+dx,0,1,FY); } ctx.restore(); this._lotus(ctx,CX,FY-2,30,eo(lb),lb); } }
    if(this.skill==='smite'){
      const w=this._wheel(t); if(w>0){ const cx=CX-4, cy=SY+24, R0=26*(0.4+0.6*w), sp=t*(1.2+w);
        ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,cx,cy,R0+10,0.3*w,0); ctx.restore();
        this._rune(ctx,cx,cy,R0,1,sp,w,0,24); this._rune(ctx,cx,cy,R0*0.55,1,-sp*1.5,w*0.9,1,12);
        for(let k=0;k<8;k++){ const an=k/8*6.2832+sp*0.5, c=Math.cos(an), s=Math.sin(an); this._line(ctx,cx+c*R0*0.2,cy+s*R0*0.2,cx+c*R0*0.9,cy+s*R0*0.9,0,k%2?1:2,w*0.8); } this._hex(ctx,cx,cy,R0*0.8,1,-sp*0.4,w*0.9,0); }
      if(t<2.2){ const q=clamp(t/1.0), a=q*clamp((2.2-t)/0.4); this._rune(ctx,this.TX,FY,30*q+3,0.3,t*1.4,a,0,18); this._hex(ctx,this.TX,FY,26*q,0.3,-t*1.1,a*0.9,0); this._rune(ctx,this.TX,FY,16*q+1,0.3,t*2.2,a*0.9,1,10); } }
    if(this.skill==='orb'&&t>0.2&&t<2.3){ const a=clamp((t-0.2)/0.3)*clamp((2.3-t)/0.3); this._rune(ctx,CX,FY,22,0.3,t*1.6,0.7*a,0,12); }
  }
  draw(ctx,sprite){
    if(!this.running) return; const t=this.t;
    for(const rg of this.rings){ const q=rg.age/rg.life, rad=rg.rad+(rg.rad2-rg.rad)*eo(q), a=(1-q)*clamp(q*7); for(let th=0;th<rg.th;th++){ const rr=rad-th, n=Math.max(24,Math.round(rr*2.4)); for(let i=0;i<n;i++){ const an=i/n*6.2832; this._px(ctx,rg.x+Math.cos(an)*rr,rg.y+Math.sin(an)*rr*rg.sq,rg.pal,th===0?(q<0.4?0:2):(q<0.5?3:4),a*(th===0?1:0.8)); } } }
    ctx.save(); ctx.globalCompositeOperation='lighter';
    const nf=this.parts.reduce((n,p)=>n+(p.k==='f'),0), df=Math.min(1,130/Math.max(1,nf));
    for(const p of this.parts){ if(p.k!=='f') continue; const q=p.age/p.life; this._disc(ctx,p.x,p.y,Math.max(0.6,p.r*Math.pow(1-q,0.6)),q,Math.min(1,(1-q)*1.5)*0.62*df,p.pal||0); }
    // ลูกแก้ว
    if(this.skill==='orb'){ for(const o of this.orbs){ if(t<o.ts||t>o.tl+o.dur) continue; const P=this._orbPos(o,t), g=clamp((t-o.ts)/0.12), fly=t>o.tl; const r=3.1*g; this._glow(ctx,P[0],P[1],r*3.2,0.55*g,o.i%2?1:0); this._disc(ctx,P[0],P[1],r,0.1,g,0);
        const tw=(Math.floor(t*14+o.i*3)%4); for(let k=0;k<4;k++){ const an=k*1.5708+t*3+o.i, rr=r+2.5+(tw===k?1.5:0); this._px(ctx,P[0]+Math.cos(an)*rr,P[1]+Math.sin(an)*rr,0,tw===k?0:2,0.9*g); } }
      const b=this.bigOrb; if(b){ if(b.state==='charge'){ const r=2+b.q*7; this._glow(ctx,STAFF[0],STAFF[1]-4,r*3.4,0.3+0.5*b.q,0); this._disc(ctx,STAFF[0],STAFF[1]-4,r,0.1,1,0); for(let k=0;k<8;k++){ const an=k*0.785+t*5, rr=r+3; this._px(ctx,STAFF[0]+Math.cos(an)*rr,STAFF[1]-4+Math.sin(an)*rr,0,k%2?1:2,0.9); } }
        else { this._glow(ctx,b.x,b.y,30,0.7,0); this._disc(ctx,b.x,b.y,8,0.1,1,0); } } }
    if(this.skill==='heal'&&t<0.95){ const q=clamp(t/0.9); this._glow(ctx,STAFF[0],STAFF[1],5+q*14,0.25+0.55*q,0); }
    if(this.skill==='smite'&&t<1.6){ const q=clamp(t/1.3); this._glow(ctx,(this.F?[CX+F_HEAD[0],SY+F_HEAD[1]]:HEAD)[0],(this.F?[CX+F_HEAD[0],SY+F_HEAD[1]]:HEAD)[1]-3,10+q*10,0.2+0.4*q,0); }
    for(const f of this.flares){ const q=f.age/f.life, L=f.L*(0.4+q*0.9), a=(1-q);
      for(let k=0;k<8;k++){ const an=k*0.7854, len=L*(k%2?0.5:1); for(let s=2;s<len;s++){ this._px(ctx,f.x+Math.cos(an)*s,f.y+Math.sin(an)*s*0.9,f.pal,s<len*0.5?0:1,a*(1-s/len)); } }
      if(f.cross){ this._line(ctx,f.x-L*1.7,f.y,f.x+L*1.7,f.y,f.pal,0,a); this._line(ctx,f.x,f.y-L*1.1,f.x,f.y+L*1.1,f.pal,0,a); }
      this._glow(ctx,f.x,f.y,L*0.7,0.8*a,f.pal); }
    for(const bl of (this.blades||[])){ const age=t-bl.t0; if(age<0||age>0.7) continue; const q=age/0.7, L=bl.L*eo(Math.min(1,age/0.2)), c=Math.cos(bl.ang), s=Math.sin(bl.ang)*(bl.flat?0.06:0.9);
      for(let k=3;k<L;k++){ const f=1-k/L, w=(bl.flat?1.4:2.2)*Math.sin(Math.min(1,k/10)*1.57)*f; for(let u=-w;u<=w;u+=1){ this._px(ctx,bl.x+c*k,bl.y+s*k+u,bl.pal,Math.abs(u)<0.8?0:2,(1-q)*f); } } }
    if(this.beam){ const age=t-this.beam.t0; if(age>=0&&age<1.0){ const life=1.0, q=age/life, wc=Math.max(0.8,5*(age<0.12?1:1-q*0.7)), wo=Math.max(3,17*(age<0.12?1:1-q*0.6)), a=age<0.7?1:1-(age-0.7)/0.3;
        this._glow(ctx,this.TX,FY-30,70,0.35*a,0);
        for(let dx=-Math.ceil(wo);dx<=Math.ceil(wo);dx++){ const f=Math.abs(dx)/wo; if(f>1) continue; const col=f<wc/wo*0.55?0:(f<0.45?1:(f<0.75?2:3)); ctx.fillStyle=fs(0,col,a*(f<0.45?1:(1-f)*1.4)); ctx.fillRect(this.TX+dx,0,1,FY); }
        for(let k=0;k<2;k++){ for(let y=0;y<FY;y+=1){ const x=this.TX+Math.sin(y*0.11-t*16+k*3.14)*(wo*0.8); this._px(ctx,x,y,k?1:0,k?1:2,a*0.8); } }
        const rr=rng(Math.floor(t*28)+7); for(let b=0;b<5;b++){ let x=this.TX+(rr()-.5)*70, y=0; const ex=this.TX+(rr()-.5)*50; const n=9; for(let s=0;s<n;s++){ const nx=x+(ex-x)/(n-s)+(rr()-.5)*10, ny=y+FY/n; this._line(ctx,x,y,nx,ny,0,rr()<0.5?0:1,a*(0.6+0.4*rr())); x=nx; y=ny; } } } }
    ctx.restore();
    for(const p of this.parts){ const q=p.age/p.life, pal=p.pal||0;
      if(p.k==='s'){ this._px(ctx,p.x,p.y,pal,q<0.4?0:(q<0.7?1:2),1-q); this._px(ctx,p.x-p.vx*0.02,p.y-p.vy*0.02,pal,2,0.7*(1-q)); }
      else if(p.k==='r'){ this._px(ctx,p.x,p.y,pal,0,0.95); this._px(ctx,p.x,p.y-1,pal,2,0.7); this._px(ctx,p.x,p.y-2,pal,3,0.4); }
      else if(p.k==='q'){ const a=Math.min(1,q*8)*(1-q*0.3); this._px(ctx,p.x,p.y,1,1,a); this._px(ctx,p.x+(Math.sin(p.age*5+p.ph)>0?1:-1),p.y+1,1,3,a*0.8); }
      else if(p.k==='p'){ const a=Math.min(1,q*6)*(1-q); this._px(ctx,p.x,p.y,pal,0,a); this._px(ctx,p.x-1,p.y,pal,2,a*0.9); this._px(ctx,p.x+1,p.y,pal,2,a*0.9); this._px(ctx,p.x,p.y-1,pal,2,a*0.9); this._px(ctx,p.x,p.y+1,pal,2,a*0.9); }
      else if(p.k==='P'){ const a=Math.min(1,q*8)*(1-q*q); for(let k=-3;k<=3;k++){ this._px(ctx,p.x+k,p.y,pal,Math.abs(k)>1?2:0,a); this._px(ctx,p.x,p.y+k,pal,Math.abs(k)>1?2:0,a); this._px(ctx,p.x+k,p.y+1,pal,3,a*0.6); this._px(ctx,p.x+1,p.y+k,pal,3,a*0.6); } } }
    if(this.flash>0){ ctx.save(); ctx.globalCompositeOperation='lighter'; this._veil(ctx,'255,240,190',0.34*Math.min(1,this.flash)); ctx.restore(); }
  }
}

export const HERMIT_POSE_IDX = {HE_A:0,HE_B:1,HE_C:2,HE_D:3,IDLE:4,OR_A:5,OR_B:6,OR_C:7,OR_D:8,SM_A:9,SM_B:10,SM_C:11,SM_D:12};
