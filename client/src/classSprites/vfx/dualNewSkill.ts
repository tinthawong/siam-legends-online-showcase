// @ts-nocheck — ย้ายมาจากไฟล์เอฟเฟกต์ของผู้ใช้ v6 (dualNewSkillVfx.js · ไขว้ฟ้า/ลมกรด/ผ่าฟ้า/ฟันรัวพันดาบ สีม่วง) แบบตรงตัว เปลี่ยนแค่รูปแบบโมดูล (IIFE → export) · ตอนนี้ใช้เฉพาะ flurry · ไม่ใช้ Phaser: วาดลง Canvas 2D
// DualNewSkillVfx v6 "ออกไว" — 3 สกิลดาบคู่ชุดใหม่ สำหรับ MMORPG: กดแล้วใช้ท่าทันที (ไม่ยืนชาร์จ, ท่าเริ่ม <0.1 วิ, โดนเป้าภายใน ~0.2 วิ)
//   'cross'   ไขว้ฟ้า      : พุ่งทะลวงเข้าเป้าในพริบตา ฟันไขว้ 3 ครั้งเป็นรูป X แล้วถอยกลับ        (~1.1 วิ)
//   'tornado' ลมกรดดาบคู่   : หมุนทันที ปล่อยพายุลมใบมีดวิ่งไปตามพื้น ค้างที่เป้า แล้วพัดต่อไปสุดระยะ (~1.7 วิ+)
//   'sky'     ผ่าฟ้าดาบคู่  : กระโดดพุ่งผ่าลงเป้า รอยแยกไฟวิ่งไปตามพื้นสุดระยะ                     (~1.5 วิ+)
// ออกแบบหันขวา (E) — ทิศซ้ายให้เกมกลับด้านทั้งฉาก · เอฟเฟ็กต์เป็นโค้ดทั้งหมด
// ผืนผ้าใบ 192x112 (หรือใหญ่กว่า) · ตัวละคร (เซลล์ 64) วางที่ (CX-32+offset.x, SY+offset.y) · CX=72 SY=35 เท้า y=88
// opts: {targetX, targetY, reach, hostScreenFx} · ใช้ fx.duration (instance) · ใช้ fx.spriteAlpha=1 ตลอด

const CX=72, SY=35, FY=88, W=192, H=112, CELL=64, DTY=FY-26, DTX=CX+52;
const FIRE=[[255,240,255],[255,190,242],[232,104,226],[172,52,204],[112,28,152],[56,14,86]];   // ม่วงชมพูอมแดง (ไฟเงา)
const STEEL=[[255,248,255],[226,196,255],[178,110,255],[128,60,225],[84,34,150],[44,18,84]];   // ม่วงเงา
const TEAL=[[255,246,255],[240,196,255],[208,120,255],[158,66,232],[98,34,164],[50,18,92]];   // ม่วงอเมทิสต์
const PAL=FIRE.concat(STEEL,TEAL), S=6, T=12;
export const DUR={cross:1.1,tornado:1.7,sky:1.5,flurry:1.5};
export const NAME={cross:'ดาบคู่ไขว้ฟ้า',tornado:'ลมกรดดาบคู่',sky:'ผ่าฟ้าดาบคู่',flurry:'ฟันรัวพันดาบ'};
function rng(seed){ let a=seed>>>0; return ()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)), eo=q=>1-Math.pow(1-q,3), ei=q=>q*q*q, lerp=(a,b,q)=>a+(b-a)*q;
const STY=PAL.map(c=>Array.from({length:9},(_,k)=>`rgba(${c[0]},${c[1]},${c[2]},${k/8})`));
const fs=(i,a)=>STY[Math.max(0,Math.min(17,i))][Math.max(0,Math.min(8,Math.round(a*8)))];
const GLOW={0:['240,130,235','140,40,190'],6:['200,160,255','90,40,200'],12:['220,150,255','110,40,190']};

export class DualNewSkillVfx {
  constructor(skill='cross', seed=5, opts){ const o=opts||{}; this.TX=o.targetX!=null?CX+o.targetX:DTX; this.TY=o.targetY!=null?FY-o.targetY:DTY; this.W=CX+(o.reach!=null?o.reach:W-CX); if(this.W<this.TX+40) this.W=this.TX+40;
    this.hostScreenFx=!!o.hostScreenFx; this.dashTo=o.dashTo!=null?o.dashTo:null; this.skill=skill; this.seed=seed; this.running=false; this.shake={x:0,y:0}; this.offset={x:0,y:0}; this.spriteAlpha=1; this.reset(); }
  _veil(ctx,rgb,a){ if(this.hostScreenFx||a<=0.004) return; const cx=CX, cy=FY-34, R=54; const g=ctx.createRadialGradient(cx,cy,0,cx,cy,R); g.addColorStop(0,`rgba(${rgb},${a})`); g.addColorStop(0.6,`rgba(${rgb},${a*0.55})`); g.addColorStop(1,`rgba(${rgb},0)`); ctx.fillStyle=g; ctx.fillRect(cx-R,cy-R,2*R,2*R); }
  get screenFx(){ return {flash:Math.min(1,this.flash),flashRGB:({cross:'226,200,255',tornado:'236,206,255',sky:'250,190,240',flurry:'226,200,255'})[this.skill],flashMax:0.4,dim:0,dimRGB:'8,10,28',dimMax:0.4}; }
  static get DURATION(){ return DUR; } static get NAMES(){ return NAME; } static get SIZE(){ return {w:W,h:H,cx:CX,sy:SY,cell:CELL}; }
  reset(){ this.r=rng(this.seed); this.t=0; this.parts=[]; this.fired={}; this.acc={}; this.flash=0; this.shAmp=0; this.hs=0; this.rings=[]; this.flares=[]; this._edge=null; this.slashes=[]; this.cracks=[]; this.scars=[]; this.spouts=[]; this.tor=null;
    this.LDc=clamp(this.TX-CX-30,12,180); this.LDs=clamp(this.TX-CX-26,12,180);
    this.tA=Math.max(0.3,0.1+(this.TX-CX-14)/300); this.tL=this.tA+0.45; this.tEnd=this.tL+(this.W-this.TX)/300; this.sx=CX+this.LDs; this.LDf=clamp(this.TX-CX-30,12,180); if(this.dashTo!=null) this.LDf=this.dashTo; this.NH=14; this.hitI=0; }
  get duration(){ if(this.skill==='cross') return DUR.cross; if(this.skill==='flurry') return 1.5; if(this.skill==='tornado') return this.tEnd+0.7; return 0.3+(this.W-this.sx)/520+0.95; }
  start(){ this.reset(); this.running=true; this._pose(); }
  get active(){ return this.running; }
  // ชื่อท่า → ให้เกมจับคู่เฟรมสไปรต์ท่าใหม่ · DT_BF/DT_CF = กลับด้านแนวนอนของ DT_B/DT_C (ลวงตาหมุนตัว) · 'IDLE' = ท่ายืนปกติ
  poseKey(){ const t=this.t;
    if(this.skill==='cross'){ if(t<0.07) return 'DX_A'; if(t<0.28) return 'DX_B'; if(t<0.6) return 'DX_C'; return 'IDLE'; }
    if(this.skill==='flurry'){ if(t<0.06) return 'DR_A'; if(t<0.98) return (Math.floor((t-0.06)/0.06)%2)?'DR_C':'DR_B'; if(t<1.3) return 'DR_D'; return 'IDLE'; }
    if(this.skill==='tornado'){ if(t<0.08) return 'DT_A'; if(t<this.tL+0.1) return ['DT_B','DT_C','DT_BF','DT_CF'][Math.floor(t/0.07)%4]; if(t<this.tL+0.7) return 'DT_D'; return 'IDLE'; }
    if(t<0.08) return 'DJ_A'; if(t<0.3) return 'DJ_B'; if(t<0.78) return 'DJ_C'; return 'IDLE'; }
  once(k,tt){ if(this.t>=tt&&!this.fired[k]){ this.fired[k]=1; return true;} return false; }
  rate(k,hz,dt,fn){ this.acc[k]=(this.acc[k]||0)+hz*dt; while(this.acc[k]>=1){ this.acc[k]-=1; fn(); } }
  _pose(){ const t=this.t, o=this.offset; o.x=0; o.y=0;
    if(this.skill==='cross'){ const L=this.LDc; if(t<0.07) o.x=-2*eo(t/0.07); else if(t<0.17) o.x=lerp(-2,L,eo((t-0.07)/0.1)); else if(t<0.62) o.x=L; else if(t<0.95) o.x=L*(1-eo((t-0.62)/0.33)); }
    else if(this.skill==='flurry'){ const L=this.LDf; if(t<0.05) o.x=-2*eo(t/0.05); else if(t<0.13) o.x=lerp(-2,L,eo((t-0.05)/0.08)); else o.x=L+(t<0.98?(Math.floor(t/0.06)%2?2:-1):0); }   // ไม่ถอยกลับ (SKILL_BLINK)
    else if(this.skill==='tornado'){ if(t<0.3) o.x=14*eo(t/0.3); else if(t<this.tL+0.7) o.x=14; }
    else { const L=this.LDs; if(t<0.08){ o.x=-2*(t/0.08); o.y=2; } else if(t<0.3){ const q=(t-0.08)/0.22; o.x=lerp(-2,L,eo(q)); o.y=-40*Math.sin(Math.PI*Math.min(1,q*0.92)); } else if(t<0.85) o.x=L; else if(t<1.1){ const q=(t-0.85)/0.25; o.x=L*(1-eo(q)); o.y=-10*Math.sin(Math.PI*q); } } }
  puff(x,y,vx,vy,r,life,g=-30,k='f',c=0){ this.parts.push({x,y,vx,vy,r,life,age:0,g,k,c}); }
  burst(x,y,n,sp,r0=3,r1=6,up=0,life=0.6,c=0){ const R=this.r; for(let i=0;i<n;i++){ const a=R()*6.2832, s=sp*(0.25+R()*0.85); this.puff(x+(R()-.5)*4+Math.cos(a)*s*0.05,y+(R()-.5)*4+(Math.sin(a)*s*0.85-up)*0.05,Math.cos(a)*s,Math.sin(a)*s*0.85-up,r0+R()*(r1-r0),life*(0.6+R()*0.8),-20,'f',c); } }
  sparks(x,y,n,sp,up=20,c=0){ const R=this.r; for(let i=0;i<n;i++){ const a=R()*6.2832, s=sp*(0.3+R()*0.9); this.parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-up,g:200,age:0,life:0.35+R()*0.5,k:'s',r:1,c}); } }
  debris(x,n,sp){ const R=this.r; for(let i=0;i<n;i++) this.parts.push({x:x+(R()-.5)*26,y:FY-2-R()*14,vx:(R()-.5)*sp,vy:-(40+R()*80),g:260,age:0,life:0.9+R()*0.5,k:'d',r:R()<0.4?2:1}); }
  ring(x,y,rad,rad2,sq,life,th=2,a=1,c=0){ this.rings.push({x,y,rad,rad2,sq,life,age:0,th,a,c}); }
  pillar(x,hz,dt,h=50,w=6,c=0){ const R=this.r; this.rate('pl'+Math.round(x),hz,dt,()=>{ this.puff(x+(R()-.5)*w*2,FY-2-R()*h*0.25,(R()-.5)*14,-(70+R()*70)*(h/50),w*0.55+R()*w*0.5,0.4+R()*0.35,-60,'f',c); }); }
  aura(dt,hz,ox,oy,spd=26,c=0){ const E=this._edge; if(!E||!E.length) return; const R=this.r; this.rate('aura',hz,dt,()=>{ const e=E[(R()*E.length)|0]; this.puff(CX-CELL/2+ox+e[0]+(R()-.5),SY+oy+e[1],(R()-.5)*8,-(spd*0.5+R()*spd),1.3+R()*1.6,0.45+R()*0.4,-30,'f',c); }); }
  _hit(x,y,big,c=0){ this.burst(x,y,big?18:10,big?75:55,2.5,big?5:4,10,0.4,c); this.sparks(x,y,big?20:10,big?125:90,20,c); this.flares.push({x,y,life:big?0.22:0.14,age:0,L:big?24:15,c}); this.shAmp=Math.max(this.shAmp,big?2.4:1.1); this.hs=Math.max(this.hs,big?0.05:0.014); }
  slash(x,y,len,ang,bend,w,c,dur=0.34){ this.slashes.push({x,y,len,ang,bend,w,c,t0:this.t,dur}); }
  update(dt,sprite){
    if(!this.running) return;
    if(sprite&&!this._edge){ const id=sprite.getContext('2d').getImageData(0,0,CELL,CELL).data, A=(x,y)=>(x<0||y<0||x>=CELL||y>=CELL)?0:id[(y*CELL+x)*4+3]; this._edge=[]; for(let y=0;y<CELL;y++)for(let x=0;x<CELL;x++) if(A(x,y)>10&&(A(x-1,y)<10||A(x+1,y)<10||A(x,y-1)<10)) this._edge.push([x,y]); }
    let d=dt; if(this.hs>0){ this.hs-=dt; d=dt*0.05; }
    this.t+=d; const t=this.t; this._pose();
    this.flash=Math.max(0,this.flash-dt/0.18); this.shAmp*=Math.pow(0.0008,dt); const sa=this.shAmp; this.shake.x=Math.round((this.r()-.5)*2*sa); this.shake.y=Math.round((this.r()-.5)*2*sa);
    for(const p of this.parts){ p.age+=d; p.x+=p.vx*d; p.y+=p.vy*d; p.vy+=p.g*d; if(p.k==='d'&&p.y>FY-1&&p.vy>0){ p.y=FY-1; p.vy*=-0.35; p.vx*=0.6; } }
    this.parts=this.parts.filter(p=>p.age<p.life); for(const r of this.rings) r.age+=d; this.rings=this.rings.filter(r=>r.age<r.life); this.flares=this.flares.filter(f=>(f.age+=d)<f.life);
    for(const s of this.scars) s.age+=d;
    ({cross:this._uCross,tornado:this._uTornado,sky:this._uSky,flurry:this._uFlurry})[this.skill].call(this,dt,d,t);
    if(this.t>=this.duration) { this.running=false; this.offset.x=this.offset.y=0; this.shake.x=this.shake.y=0; }
  }
  // ===== ดาบคู่ไขว้ฟ้า (พุ่ง+ฟันไขว้ X) =====
  _uCross(dt,d,t){ const R=this.r, ox=this.offset.x, x=this.TX, y=this.TY, L=this.LDc;
    if(this.once('go',0.07)){ this.ring(CX,FY,3,34,0.3,0.3,2,1,S); this.burst(CX-2,FY-3,22,80,2,4,6,0.4,S); this.sparks(CX,FY-4,14,100,10,S); this.debris(CX,5,80); }
    if(t>0.07&&t<0.2){ this.rate('dt',420,d,()=>{ this.puff(CX-4+ox-R()*10,SY+12+R()*40,-(40+R()*80),(R()-.5)*20,2+R()*2.5,0.22+R()*0.18,-10,'f',S); }); this.rate('dg',240,d,()=>{ this.puff(CX-8+ox-R()*24,FY-2,(R()-.5)*10,-(8+R()*26),2+R()*2.4,0.5+R()*0.4,-12,'f',S); }); }
    if(this.once('h1',0.17)){ this.slash(x,y,52,0.72,0.35,2.6,S); this._hit(x,y,false,S); this.sparks(x+4,y,16,130,20,0); }
    if(this.once('h2',0.25)){ this.slash(x,y,52,-0.72,-0.35,2.6,S); this._hit(x,y,false,S); this.sparks(x,y,16,130,20,0); this.shAmp=Math.max(this.shAmp,2); }
    if(this.once('h3',0.34)){ this.slash(x,y-2,72,0.0,0.18,3.4,S,0.4); this.flash=1.0; this.hs=0.1; this.shAmp=7; this._hit(x,y,true,S); this.burst(x,y,60,120,2.5,6,12,0.6,S); this.sparks(x,y,50,200,30,0); this.ring(x,y,3,40,1,0.35,2,1,S); this.ring(x,FY,3,60,0.28,0.45,3,1,S); this.ring(x,FY,2,36,0.28,0.35,2); this.debris(x,12,140); this.flares.push({x,y,life:0.34,age:0,L:44,c:S,x2:true}); this.scars.push({x,age:0,big:true}); this.xT=0.34; }
    if(this.xT!==undefined&&t>this.xT&&t<this.xT+0.4) this.rate('xs',140*clamp(1-(t-this.xT)/0.4),d,()=>{ const a=R()*6.2832, rr=R()*30; this.puff(x+Math.cos(a)*rr,y+Math.sin(a)*rr*0.7,(R()-.5)*30,-(10+R()*40),1.6+R()*2,0.35+R()*0.25,-20,'f',R()<0.5?S:0); });
    if(t>0.4&&t<0.62) this.aura(d,50,ox,this.offset.y,28,S);
    if(t>0.62&&t<0.95) this.rate('rt',260,d,()=>{ this.puff(CX+ox+(R()-.5)*8,SY+12+R()*40,-(20+R()*40),(R()-.5)*20,1.8+R()*2.2,0.25+R()*0.2,-10,'f',S); });
  }
  // ===== ฟันรัวพันดาบ (พุ่งเข้าแล้วฟันรัว 14 ฮิตติด ๆ + ฟินิชเชอร์ X) =====
  _uFlurry(dt,d,t){ const R=this.r, ox=this.offset.x, x0=this.TX, y0=this.TY, N=this.NH;
    if(this.once('go',0.05)){ this.ring(CX,FY,3,34,0.3,0.3,2); this.burst(CX-2,FY-3,22,80,2,4,6,0.4); this.debris(CX,5,80); }
    if(t>0.05&&t<0.16) this.rate('dt',420,d,()=>{ this.puff(CX-4+ox-R()*10,SY+12+R()*40,-(40+R()*80),(R()-.5)*20,2+R()*2.5,0.22+R()*0.18,-10); });
    // ฮิตรัว
    while(this.hitI<N&&t>=0.14+this.hitI*0.06){ const i=this.hitI++, dir=i%2?-1:1, x=x0+(R()-.5)*8, y=y0-dir*9+(R()-.5)*4, ang=dir*0.8+(R()-.5)*0.2;
      // ฟันไปข้างหน้าสลับซ้าย-ขวา: รอยโค้งที่หน้าตัวละคร (ฟันลงเฉียง/ฟันขึ้นเฉียงสลับกัน) แล้วต่อเนื่องไปโดนเป้า
      const hx=CX+ox+20, hy=SY+30; this.slash(hx,hy,36,dir*0.95,dir*0.45,3,0,0.17); this.slash(hx+10,hy,22,-dir*0.2,dir*0.3,1.8,0,0.12);
      this.slash(x,y,58,ang,dir*0.3,3.2,0,0.26);
      this.slash((hx+x)/2,(hy+y)/2,Math.hypot(x-hx,y-hy),Math.atan2(y-hy,x-hx),0,1,0,0.12);
      this.burst(x,y,4,70,1.5,3,6,0.25); this.sparks(x,y,7,150,20); this.shAmp=Math.max(this.shAmp,1.4); this.hs=Math.max(this.hs,0.01);
      if(i%4===3) this.ring(x,y,2,20,1,0.2,1);
      this.hitFlash=t; }
    if(t>0.14&&t<1.0) this.rate('fl',45,d,()=>{ this.puff(x0+(R()-.5)*34,y0+(R()-.5)*34,(R()-.5)*60,-(10+R()*40),1.6+R()*2,0.3+R()*0.25,-20); });
    if(t>0.1&&t<1.1) this.aura(d,50,ox,0,26);
    // ฟินิชเชอร์
    if(this.once('fin',1.0)){ this.slash(x0,y0,86,0.85,0.25,4,0,0.5); this.slash(x0,y0,86,-0.85,-0.25,4,0,0.5); this.slash(x0,y0,70,0,0.12,3.4,0,0.44);
      this.flash=1.2; this.hs=0.12; this.shAmp=8; this._hit(x0,y0,true); this.burst(x0,y0,90,135,2.5,6,14,0.7); this.sparks(x0,y0,70,220,35); this.ring(x0,y0,3,46,1,0.38,2); this.ring(x0,FY,4,80,0.28,0.6,3); this.ring(x0,FY,2,46,0.28,0.4,2); this.debris(x0,18,160); this.flares.push({x:x0,y:y0,life:0.4,age:0,L:48,c:0,x2:true}); this.scars.push({x:x0,age:0,big:true}); this.finT=1.0; }
    if(this.finT!==undefined&&t>this.finT&&t<this.finT+0.5) this.pillar(x0,200*clamp(1-(t-this.finT)/0.5),d,46,7);
    if(t>1.2&&t<1.45) this.rate('rt',240,d,()=>{ this.puff(CX+ox+(R()-.5)*8,SY+12+R()*40,-(20+R()*40),(R()-.5)*20,1.8+R()*2.2,0.25+R()*0.2,-10); });
  }
  // ===== ลมกรดดาบคู่ (หมุนทันที + พายุวิ่งไปตามพื้น) =====
  _uTornado(dt,d,t){ const R=this.r, ox=this.offset.x, tA=this.tA, tL=this.tL, tE=this.tEnd;
    if(this.once('go',0.0)){ this.ring(CX,FY,3,40,0.3,0.35,2,1,T); this.burst(CX,FY-3,26,90,2,4,6,0.45,T); this.sparks(CX,FY-4,18,110,10,T); this.flash=0.4; this.shAmp=2; }
    if(t<tL+0.1) this.aura(d,80,ox,0,34,T);
    if(this.once('spawn',0.1)){ this.tor={x:CX+14,age:0}; this.ring(CX+14,FY,2,30,0.28,0.3,2,1,T); this.shAmp=Math.max(this.shAmp,3); }
    if(this.tor){ const P=this.tor;
      const prog=t<tA?clamp((t-0.1)/(tA-0.1)):1; P.x = t<tA ? lerp(CX+14,this.TX,eo(prog)*0.4+prog*0.6) : (t<tL ? this.TX+Math.sin((t-tA)*9)*3 : lerp(this.TX,this.W-8,clamp((t-tL)/(tE-tL))));
      P.on=t<tE; this.rate('tw',90,d,()=>{ if(!P.on) return; const h=R()*46, a=R()*6.2832, rr=5+h*0.32; this.puff(P.x+Math.cos(a)*rr,FY-2-h,Math.cos(a+1.57)*40,-(10+R()*30),1.4+R()*2,0.35+R()*0.3,-6,'f',R()<0.6?T:0); });
      this.rate('tg',90,d,()=>{ if(!P.on) return; this.puff(P.x+(R()-.5)*30,FY-1,(R()-.5)*30,-(6+R()*20),2+R()*2.5,0.5+R()*0.4,-14,'f',T); });
      this.rate('tl',50,d,()=>{ if(!P.on) return; this.parts.push({x:P.x+(R()-.5)*10,y:FY-4,vx:(R()-.5)*60,vy:-(60+R()*80),g:140,age:0,life:0.6+R()*0.4,k:'d',r:1}); });
      // ฟันโดนเป้าซ้ำ ๆ ตอนพายุค้างที่เป้า
      if(t>=tA&&t<tL){ this.rate('th',8,d,()=>{ const x=this.TX+(R()-.5)*8, y=this.TY+(R()-.5)*20; this._hit(x,y,false,T); this.slash(x,y,34+R()*16,(R()-.5)*2.4,(R()-.5)*0.5,2,T,0.22); this.shAmp=Math.max(this.shAmp,1.6); }); }
      if(this.once('arrive',tA)){ this.flash=0.7; this.ring(this.TX,FY,3,56,0.28,0.45,3,1,T); this.hs=0.05; this.shAmp=Math.max(this.shAmp,4); this.burst(this.TX,this.TY,40,110,3,6,14,0.6,T); this.flares.push({x:this.TX,y:this.TY,life:0.3,age:0,L:36,c:T,x2:true}); }
      if(this.once('away',tE)){ P.on=false; const x=this.W-8; this.flash=1.0; this.hs=0.08; this.shAmp=Math.max(this.shAmp,6); this.ring(x,FY,3,70,0.28,0.55,3,1,T); this.ring(x,FY-24,3,46,1,0.4,2,1,T); this.burst(x,FY-24,80,140,3,7,18,0.8,T); this.sparks(x,FY-20,60,200,30,T); this.flares.push({x,y:FY-24,life:0.4,age:0,L:46,c:T,x2:true}); this.debris(x,16,160); this.endX=x; }
      if(this.endX!==undefined&&t>tE&&t<tE+0.5) this.pillar(this.endX,260*clamp(1-(t-tE)/0.5),d,48,7,T); }
    if(this.once('fin',tL+0.1)){ this.ring(CX+14,FY,3,46,0.3,0.4,2,1,T); this.burst(CX+14,FY-3,24,80,2,4,6,0.4,T); }
  }
  // ===== ผ่าฟ้าดาบคู่ (กระโดดทุ่ม + รอยแยกไฟสุดระยะ) =====
  _uSky(dt,d,t){ const R=this.r, ox=this.offset.x, oy=this.offset.y, SX=this.sx;
    if(this.once('go',0.08)){ this.ring(CX,FY,3,34,0.3,0.3,2); this.burst(CX-2,FY-3,22,80,2,4,6,0.4); this.debris(CX,6,90); this.shAmp=2; }
    if(t>0.08&&t<0.3) this.rate('jt',360,d,()=>{ this.puff(CX+ox-R()*12,SY+oy+10+R()*44,-(20+R()*50),(R()-.5)*30,2+R()*2.4,0.25+R()*0.2,-10); });
    if(this.once('slam',0.3)){ const x=SX+14, y=FY-4; this.flash=1.35; this.hs=0.13; this.shAmp=9.5; this.slamT=0.3;
      this.ring(x,FY,4,100,0.28,0.75,3); this.ring(x,FY,2,64,0.28,0.55,3); this.ring(x,y-8,3,52,1,0.4,2); this.ring(x,FY,3,36,0.28,0.3,2,1,S);
      this.burst(x,y,100,145,3,7,22,1.0); this.sparks(x,y,80,240,45); this.debris(x,26,190); this.flares.push({x,y,life:0.4,age:0,L:50,c:0,x2:true}); this.flares.push({x:x+4,y:y-4,life:0.3,age:0,L:34,c:S});
      const tx=this.TX, ty=this.TY; this.slash(tx,ty,78,0.9,0.3,3.6,0,0.45); this.slash(tx,ty,78,-0.9,-0.3,3.6,0,0.45); this.slash(tx,ty,60,0,0.15,3,S,0.4);
      this._hit(tx,ty,true,0); this.burst(tx,ty,40,110,3,6,12,0.6,0);
      const cr=rng(31); for(let k=0;k<10;k++){ let a=-0.5+k*0.24+(cr()-.5)*0.1, px=x,py=FY-2; const pts=[[px,py]]; const L=14+cr()*30; for(let s=0;s<L;s+=3){ px+=Math.cos(a)*3*(k<5?-1:1)*(k===5?0.2:1); a+=(cr()-.5)*0.5; py+=Math.sin(a*0.5)*1+(cr()-.5)*1.2; pts.push([px,py]); } this.cracks.push({pts,t0:0.3}); }
      const lp=[]; let yy=0; const rr=rng(88); for(let xx=x;xx<=this.W+4;xx+=3){ yy+=(rr()-.5)*1.8; yy=clamp(yy,-1,4); lp.push([xx,FY+2+yy]); } this.crackLine=lp; this.scars.push({x,age:0,big:true}); }
    if(t>0.3&&t<0.3+(this.W-SX)/520+0.2){ const front=SX+14+(t-0.3)*520; // หัวรอยแยกวิ่งไป + พ่นเสาไฟเป็นช่วง ๆ
      if(front<this.W+8) this.rate('fr',220,d,()=>{ this.puff(front-R()*8,FY-1,(R()-.5)*14,-(25+R()*55),2+R()*2.5,0.4+R()*0.3,-60,'f',0); });
      const step=Math.floor((front-SX-14)/14); while((this._sp||0)<=step&&(this._sp||0)*14+SX+14<=this.W){ const sxp=SX+14+(this._sp||0)*14; this.spouts.push({x:sxp,t0:t,h:30+R()*22}); this._sp=(this._sp||0)+1; if((this._sp%3)===0){ this.ring(sxp,FY,2,16,0.28,0.25,1,0.9,0); this.shAmp=Math.max(this.shAmp,1.2);} } }
    for(const sp of this.spouts){ const a=t-sp.t0; if(a>0&&a<0.42) this.rate('sp'+Math.round(sp.x),220*clamp(1-a/0.42),d,()=>{ this.puff(sp.x+(R()-.5)*5,FY-2-R()*sp.h*0.4,(R()-.5)*12,-(80+R()*70)*(sp.h/40),2+R()*2.4,0.3+R()*0.3,-50,'f',R()<0.3?S:0); }); }
    if(t>0.3&&t<1.0){ const k=clamp(1-(t-0.3)/0.7); this.pillar(SX+6,360*k,d,58,8); this.pillar(SX+22,300*k,d,44,7); }
    if(t>0.35&&t<1.2) this.rate('smk',40,d,()=>{ this.puff(SX+14+(R()-.5)*34,FY-4,(R()-.5)*14,-(10+R()*20),3+R()*4,0.9+R()*0.5,-4,'m'); });
    if(t>0.8&&t<1.1) this.rate('rt',200,d,()=>{ this.puff(CX+ox+(R()-.5)*8,SY+oy+12+R()*40,-(20+R()*30),(R()-.5)*20,1.8+R()*2.2,0.25+R()*0.2,-10,'f',S); });
  }
  // ===== วาด =====
  _px(ctx,x,y,i,a){ ctx.fillStyle=fs(i,a); ctx.fillRect(Math.round(x),Math.round(y),1,1); }
  _disc(ctx,x,y,r,q,a,c=0){ x=Math.round(x); y=Math.round(y); const Rr=Math.ceil(r); for(let dy=-Rr;dy<=Rr;dy++)for(let dx=-Rr;dx<=Rr;dx++){ const dd=Math.sqrt(dx*dx+dy*dy); if(dd>r) continue; const tt=clamp(q*0.9+dd/r*0.5); ctx.fillStyle=fs(c+1+((tt*4.4)|0),a); ctx.fillRect(x+dx,y+dy,1,1); } }
  _line(ctx,x0,y0,x1,y1,i,a){ const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0))|0; for(let k=0;k<=n;k++){ const q=n?k/n:0; this._px(ctx,x0+(x1-x0)*q,y0+(y1-y0)*q,i,a); } }
  _ghost(ctx,sprite,dx,dy,al,col){ if(!this._tint){ const c=document.createElement('canvas'); c.width=c.height=CELL; this._tint=c; }
    const tc=this._tint.getContext('2d'); tc.globalCompositeOperation='source-over'; tc.clearRect(0,0,CELL,CELL); tc.drawImage(sprite,0,0); tc.globalCompositeOperation='source-in'; tc.fillStyle=col; tc.fillRect(0,0,CELL,CELL);
    ctx.save(); ctx.globalAlpha=al; ctx.drawImage(this._tint,Math.round(CX-CELL/2+dx),Math.round(SY+dy)); ctx.restore(); }
  drawBack(ctx,sprite){
    if(!this.running) return; const t=this.t;
    if(this.skill==='cross'&&t>0.07&&t<0.5) for(let n=1;n<=7;n++){ const tt=t-n*0.025; if(tt<0.07) continue; const ox=tt<0.17?lerp(-2,this.LDc,eo((tt-0.07)/0.1)):this.LDc; this._ghost(ctx,sprite,ox,0,0.55*(1-n/8),n%2?'rgb(214,170,255)':'rgb(150,90,235)'); }
    if(this.skill==='cross'&&t>0.62&&t<0.95) for(let n=1;n<=4;n++){ const tt=t-n*0.03; if(tt<0.62) continue; this._ghost(ctx,sprite,this.LDc*(1-eo((tt-0.62)/0.33)),0,0.4*(1-n/5),'rgb(176,120,245)'); }
    if(this.skill==='sky'&&t>0.08&&t<0.4) for(let n=1;n<=6;n++){ const tt=t-n*0.03; if(tt<0.08) continue; const q=clamp((tt-0.08)/0.22); this._ghost(ctx,sprite,lerp(-2,this.LDs,eo(q)),-40*Math.sin(Math.PI*Math.min(1,q*0.92)),0.5*(1-n/7),n%2?'rgb(240,150,250)':'rgb(170,70,225)'); }
    if(this.skill==='flurry'&&t>0.05&&t<1.45){ const L=this.LDf; for(let n=1;n<=5;n++){ const tt=t-n*0.02; if(tt<0.05) continue; const bx=tt<0.13?lerp(-2,L,eo((tt-0.05)/0.08)):(tt<1.2?L:L*(1-eo((tt-1.2)/0.25))); this._ghost(ctx,sprite,bx+(n%2?-5:5)*Math.min(1,(tt-0.05)*8),0,0.4*(1-n/6),n%2?'rgb(214,170,255)':'rgb(150,90,235)'); } }
    if(this.skill==='tornado'&&t<0.9){ const ox=this.offset.x; for(let n=1;n<=3;n++) this._ghost(ctx,sprite,ox-n*3,0,0.3*(1-n/4),n%2?'rgb(226,170,255)':'rgb(160,80,230)'); }
    if(this.skill==='tornado'&&this.tor&&this.tor.on){ const P=this.tor; ctx.fillStyle='rgba(0,0,0,0.25)'; ctx.fillRect(Math.round(P.x-14),FY,28,2); }
    for(const c of this.cracks){ const age=t-c.t0, grow=clamp(age/0.2), cool=clamp(age/1.2), n=Math.max(1,(c.pts.length*grow)|0); for(let i=0;i<n-1;i++){ const a=c.pts[i],b=c.pts[i+1]; this._line(ctx,a[0],a[1]+1,b[0],b[1]+1,5,clamp(1-cool*0.4)*0.9); this._line(ctx,a[0],a[1],b[0],b[1],cool<0.25?1:(cool<0.5?2:3),1-cool*0.7); } }
    if(this.crackLine){ const age=t-0.3, n=Math.min(this.crackLine.length-1,Math.floor(age*520/3)), cool=clamp((age-0.4)/1.4); for(let i=0;i<n;i++){ const a=this.crackLine[i], b=this.crackLine[i+1]; this._line(ctx,a[0],a[1]+1,b[0],b[1]+1,5,0.9*(1-cool*0.4)); this._line(ctx,a[0],a[1],b[0],b[1],cool<0.3?1:(cool<0.6?2:3),1-cool*0.6); if(i%9===4){ const L=4+((i*5)%6); this._line(ctx,a[0],a[1],a[0]+((i%2)?L:-L)*0.6,a[1]+L*0.5,cool<0.5?2:3,0.8*(1-cool*0.6)); } } }
    for(const s of this.scars){ const k=clamp(s.age/1.4), a=(1-k*0.8), rx=s.big?14:7, ry=s.big?3.5:2; for(let u=0;u<6.2832;u+=0.15) this._px(ctx,s.x+Math.cos(u)*rx,FY+3+Math.sin(u)*ry,5,a*0.55); }
  }
  draw(ctx,sprite){
    if(!this.running) return; const t=this.t, R0=rng(Math.floor(t*30)+7);
    for(const p of this.parts){ if(p.k!=='m') continue; const q=p.age/p.life, r=p.r*(1+q*0.8); ctx.fillStyle=`rgba(34,22,52,${0.5*(1-q)})`; ctx.fillRect(Math.round(p.x-r),Math.round(p.y-r*0.7),Math.round(r*2),Math.round(r*1.4)); }
    for(const rg of this.rings){ const q=rg.age/rg.life, rad=rg.rad+(rg.rad2-rg.rad)*eo(q), a=(1-q)*rg.a*clamp(q*7), c=rg.c||0; for(let th=0;th<rg.th;th++){ const rr=rad-th, n=Math.max(24,Math.round(rr*2.4)); for(let i=0;i<n;i++){ const an=i/n*6.2832; this._px(ctx,rg.x+Math.cos(an)*rr,rg.y+Math.sin(an)*rr*rg.sq,c+(th===0?(q<0.4?0:2):(q<0.5?3:4)),a*(th===0?1:0.8)); } } }
    ctx.save(); ctx.globalCompositeOperation='lighter';
    const nf=this.parts.reduce((n,p)=>n+(p.k==='f'),0), df=Math.min(1,150/Math.max(1,nf)); for(const p of this.parts){ if(p.k!=='f') continue; const q=p.age/p.life; this._disc(ctx,p.x,p.y,Math.max(0.6,p.r*Math.pow(1-q,0.6)),q,Math.min(1,(1-q)*1.5)*0.6*df,p.c||0); }
    const glow=(x,y,r,a,c)=>{ const gg=GLOW[c||0]; const g=ctx.createRadialGradient(x,y,0,x,y,r); g.addColorStop(0,`rgba(${gg[0]},${a})`); g.addColorStop(1,`rgba(${gg[1]},0)`); ctx.fillStyle=g; ctx.fillRect(x-r,y-r,r*2,r*2); };
    if(this.skill==='tornado'&&this.tor&&this.tor.on) glow(this.tor.x,FY-18,34,0.4,T);
    // รอยฟันโค้ง
    this.slashes=this.slashes.filter(s=>t-s.t0<s.dur+0.05);
    for(const s of this.slashes){ const age=t-s.t0, p=clamp(age/0.06), fade=clamp(1-(age-0.06)/(s.dur-0.06)); if(fade<=0) continue; const dx=Math.cos(s.ang), dy=Math.sin(s.ang), nx=-dy, ny=dx; const u0=-1, u1=-1+2*p, steps=Math.max(16,Math.round(s.len*1.2));
      for(let i=0;i<=steps;i++){ const u=u0+(u1-u0)*i/steps, bu=s.bend*(1-u*u)*s.len*0.18, px=s.x+dx*u*s.len/2+nx*bu, py=s.y+dy*u*s.len/2+ny*bu; const wd=s.w*(1-Math.pow(Math.abs(u),1.7))*(0.55+0.45*(u*0.5+0.5)*(p<1?1:1))+0.4;
        for(let k=-Math.ceil(wd);k<=Math.ceil(wd);k++){ const rr=Math.abs(k)/Math.max(wd,0.5); const idx=rr<0.3?s.c+0:(rr<0.65?s.c+1:s.c+2); this._px(ctx,px+nx*k,py+ny*k,idx,(rr<0.65?1:0.7)*fade); } }
      if(p<1) glow(s.x+dx*(-1+2*p)*s.len/2,s.y+dy*(-1+2*p)*s.len/2,14,0.7,s.c); }
    for(const f of this.flares){ const q=f.age/f.life, L=f.L*(0.4+q*0.9), a=(1-q), cc=f.c||0;
      for(let k=0;k<8;k++){ const an=k*0.7854+(f.x2?0.39:0), len=L*(k%2?0.55:1); for(let s=2;s<len;s++){ this._px(ctx,f.x+Math.cos(an)*s,f.y+Math.sin(an)*s*0.9,cc+(s<len*0.5?0:1),a*(1-s/len)); } }
      glow(f.x,f.y,L*0.7,0.8*a,cc); if(f.x2){ this._line(ctx,f.x-L,f.y+L*0.7,f.x+L,f.y-L*0.7,cc,a); this._line(ctx,f.x-L,f.y-L*0.7,f.x+L,f.y+L*0.7,cc,a); } }
    ctx.restore();
    // พายุลมใบมีด
    if(this.skill==='tornado'&&this.tor&&this.tor.on){ const P=this.tor; for(let k=0;k<18;k++){ const h=k*3.6, rr=6+h*0.46, cy0=FY-2-h, sw=Math.sin(t*5+k*0.5)*2; ctx.fillStyle=fs(T+4,0.34); ctx.fillRect(Math.round(P.x+sw-rr),Math.round(cy0-1),Math.round(rr*2),4); ctx.fillStyle=fs(T+3,0.3); ctx.fillRect(Math.round(P.x+sw-rr*0.62),Math.round(cy0-1),Math.round(rr*1.24),4); }
      for(let k=0;k<18;k++){ const h=k*3.6, rr=6+h*0.46, cy=FY-2-h, sway=Math.sin(t*5+k*0.5)*2; for(let j=0;j<5;j++){ const ph=t*15+k*0.85+j*1.2566, c=Math.cos(ph), s=Math.sin(ph); const x=P.x+sway+c*rr, y=cy+s*rr*0.28; const a=s<0?0.35:(0.6+0.4*s), len=4+(h>20?3:0); this._line(ctx,x-len*Math.sin(ph)*0.5,y,x+len*Math.sin(ph)*0.5,y,T+(k%3===0?0:(k%3)),a); this._line(ctx,x-len*Math.sin(ph)*0.5,y+1,x+len*Math.sin(ph)*0.5,y+1,T+3,a*0.8); this._px(ctx,x,y,T,1); } }
      // ใบมีดโค้งโคจรรอบพายุ
      for(let j=0;j<3;j++){ const ph=t*11+j*2.0944, c=Math.cos(ph), s=Math.sin(ph), x=P.x+c*18, y=FY-22+s*5-j*6; if(s>-0.3){ this._line(ctx,x-5,y+1,x+5,y-1,T,0.9); this._line(ctx,x-4,y+2,x+4,y,T+2,0.6); } } }
    for(const p of this.parts){ const q=p.age/p.life;
      if(p.k==='s'){ const c=p.c||0; this._px(ctx,p.x,p.y,c+(q<0.4?0:(q<0.7?1:2)),1-q); this._px(ctx,p.x-p.vx*0.02,p.y-p.vy*0.02,c+2,0.7*(1-q)); }
      else if(p.k==='d'){ ctx.fillStyle=`rgba(${q<0.12?'215,160,255':'72,44,104'},${1-q*0.6})`; ctx.fillRect(Math.round(p.x),Math.round(p.y),p.r,p.r); } }
    if(this.skill==='cross'&&t>0.07&&t<0.2) for(let k=0;k<12;k++){ const y=SY+8+((k*13+t*80)%46), xs=CX-34+this.offset.x-((t*320+k*21)%28); this._line(ctx,xs,y,xs+18+(k%3)*4,y,k%2?S+2:S+1,0.65); }
    if(this.flash>0){ ctx.save(); ctx.globalCompositeOperation='lighter'; this._veil(ctx,this.screenFx.flashRGB,0.4*Math.min(1,this.flash)); ctx.restore(); }
  }
}

