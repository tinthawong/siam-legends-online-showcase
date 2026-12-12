// @ts-nocheck — ย้ายมาจากไฟล์เอฟเฟกต์ของผู้ใช้ v3 (dualSkillVfx.js · แก้ระยะจำกัด/กรอบสี่เหลี่ยม) แบบตรงตัว เปลี่ยนแค่รูปแบบโมดูล (IIFE → export) · ไม่ใช้ Phaser: วาดลง Canvas 2D
// DualSkillVfx "จัดเต็ม" — 3 สกิลของคลาสดาบคู่ (Canvas 2D พิกเซลอาร์ต 1 หน่วย = 1 พิกเซลเกม)
//   'whirl' ดาบหมุนวน (พายุดาบรอบตัว) · 'shadow' เงาสลับฟัน (หายตัวพุ่งทะลุ ฟันซ้อนแล้วระเบิด) · 'wave' คลื่นดาบพิฆาต (ฟันกากบาท ปล่อยคลื่นดาบ พื้นแยก)
//   ออกแบบหันขวา (E) — ทิศซ้ายให้เกมกลับด้านทั้งฉาก · โทนสีม่วงเงา + แดงชาด (ตามผ้าคาดเอวและบัฟเงาพราง)
// ผืนผ้าใบ 192x112 · ตัวละคร (เซลล์ 64) วางที่ (CX-32+offset.x, SY+offset.y) · CX=72 เท้า y=88 · ใช้ fx.spriteAlpha กับสไปรต์ด้วย (หายตัว/ปรากฏ)
// ใช้: fx.start(); ทุกเฟรม: fx.update(dt,sprite); ctx.translate(fx.shake.x,fx.shake.y); fx.drawBack(ctx,sprite);
//   ctx.globalAlpha=fx.spriteAlpha; วาดตัวละคร; ctx.globalAlpha=1; fx.draw(ctx,sprite)

const CX=72, SY=35, FY=88, DTX=CX+44, DTY=64, HX=CX+3, HY=74, W=192, H=112;
const PAL=[
  [[255,248,255],[226,196,255],[178,110,255],[128,60,225],[84,34,150],[44,18,84]],     // ม่วงเงา
  [[255,250,250],[255,206,208],[255,110,125],[225,45,80],[148,24,56],[80,12,30]] ];    // แดงชาด
export const DUR={whirl:2.7,shadow:2.5,wave:3.2};
export const NAME={whirl:'ดาบหมุนวน',shadow:'เงาสลับฟัน',wave:'คลื่นดาบพิฆาต'};
function rng(seed){ let a=seed>>>0; return ()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)), eo=q=>1-Math.pow(1-q,3), ei=q=>q*q*q;
const STY=PAL.map(P=>P.map(c=>Array.from({length:9},(_,k)=>`rgba(${c[0]},${c[1]},${c[2]},${k/8})`)));
const fs=(pi,i,a)=>STY[pi][Math.max(0,Math.min(5,i))][Math.max(0,Math.min(8,Math.round(a*8)))];

export class DualSkillVfx {
  constructor(skill='whirl', seed=5, opts){ const o=opts||{}; this.dashTo=o.dashTo!=null?o.dashTo:null; this.TX=o.targetX!=null?CX+o.targetX:DTX; this.TY=o.targetY!=null?FY-o.targetY:DTY; this.W=CX+(o.reach!=null?o.reach:W-CX); this.hostScreenFx=!!o.hostScreenFx; this.skill=skill; this.seed=seed; this.running=false; this.shake={x:0,y:0}; this.offset={x:0,y:0}; this.spriteAlpha=1; this.reset(); }
  // ฟลัช/มืดทั้งจอ: ค่าเริ่มต้นวาดเป็นวงกลมไล่เฉดที่จางสนิทก่อนขอบแคนวาส (ไม่เกิดกรอบสี่เหลี่ยม) · ถ้าส่ง opts.hostScreenFx=true โมดูลจะไม่วาด ให้โฮสต์วาดทับทั้งจอเองจาก fx.screenFx
  _veil(ctx,rgb,a){ if(this.hostScreenFx||a<=0.004) return; const cx=CX, cy=FY-34, R=54; const g=ctx.createRadialGradient(cx,cy,0,cx,cy,R); g.addColorStop(0,`rgba(${rgb},${a})`); g.addColorStop(0.6,`rgba(${rgb},${a*0.55})`); g.addColorStop(1,`rgba(${rgb},0)`); ctx.fillStyle=g; ctx.fillRect(cx-R,cy-R,2*R,2*R); }
  get screenFx(){ return {flash:Math.min(1,this.flash),flashRGB:'210,170,255',flashMax:0.34,dim:0,dimRGB:'8,10,28',dimMax:0.45}; }
  static get DURATION(){ return DUR; } static get NAMES(){ return NAME; } static get SIZE(){ return {w:W,h:H,cx:CX,sy:SY,cell:64}; }
  reset(){ this.r=rng(this.seed); this.t=0; this.parts=[]; this.fired={}; this.acc={}; this.flash=0; this.shAmp=0; this.hs=0; this.rings=[]; this.flares=[]; this.slashes=[]; this.cracks=[]; this.waves=[]; this.tend=[]; this._edge=null; }
  start(){ this.reset(); this.running=true; this._pose(); }
  get active(){ return this.running; } get duration(){ return DUR[this.skill]; }
  once(k,tt){ if(this.t>=tt&&!this.fired[k]){ this.fired[k]=1; return true;} return false; }
  rate(k,hz,dt,fn){ this.acc[k]=(this.acc[k]||0)+hz*dt; while(this.acc[k]>=1){ this.acc[k]-=1; fn(); } }
  // ท่าจริง: เฟรมในแถบ dual_poses_all.png (0 DW_A,1 DW_B,2 DW_C,3 DW_D,4 IDLE,5 DW_BF,6 DW_CF) — BF/CF = กลับด้าน (ลวงตาหมุนตัว)
  poseKey(){ const t=this.t; if(this.skill==='wave'){ if(t<0.9) return 'DV_A'; if(t<1.1) return 'DV_B'; if(t<1.9) return 'DV_C'; if(t<2.4) return 'DV_D'; return 'IDLE'; } if(this.skill==='shadow'){ if(t<0.5) return 'DS_A'; if(t<1.0) return (Math.floor(t/0.07)%2)?'DS_C':'DS_B'; if(t<2.2) return 'DS_D'; return 'IDLE'; } if(this.skill==='whirl'){ if(t<0.3) return 'DW_A'; if(t<1.6) return ['DW_B','DW_C','DW_BF','DW_CF'][Math.floor(t/0.07)%4]; if(t<2.25) return 'DW_D'; } return 'IDLE'; }
  _pose(){ const t=this.t, o=this.offset; o.x=0; o.y=0; this.spriteAlpha=1;
    if(this.skill==='whirl'){ if(t<0.3) o.y=Math.round(2*t/0.3); else if(t<1.6){ o.y=-1+Math.round(Math.sin(t*34)); o.x=Math.round(Math.sin(t*21)*1.2); } else if(t<1.9) o.x=-Math.round(3*Math.sin((t-1.6)/0.3*3.14)); }
    else if(this.skill==='shadow'){ if(t<0.28){ o.y=Math.round(2*t/0.28); } else if(t<0.5){ this.spriteAlpha=0; } else { o.x=this.dashTo!=null?this.dashTo:78; this.spriteAlpha=t<0.58?(t-0.5)/0.08:1; } }   // พุ่งแล้วอยู่ปลายทาง ไม่วาบกลับ (ผู้ใช้สั่ง 2026-10-19 · server ย้ายตัวจริง SKILL_BLINK)
    else { if(t<0.9){ o.y=Math.round(Math.min(2,t*3)); o.x=-Math.round(Math.min(3,t*4)); } else if(t<1.1) o.x=-3+11*eo((t-0.9)/0.2); else if(t<1.9) o.x=8; else o.x=8*(1-clamp((t-1.9)/0.4)); } }
  puff(x,y,vx,vy,r,life,g=-30,k='f',pal=0){ this.parts.push({x,y,vx,vy,r,life,age:0,g,k,pal}); }
  burst(x,y,n,sp,r0=3,r1=6,up=0,life=0.6,pal=0){ const R=this.r; for(let i=0;i<n;i++){ const a=R()*6.2832, s=sp*(0.25+R()*0.85); this.puff(x+(R()-.5)*4+Math.cos(a)*s*0.05,y+(R()-.5)*4+(Math.sin(a)*s*0.85-up)*0.05,Math.cos(a)*s,Math.sin(a)*s*0.85-up,r0+R()*(r1-r0),life*(0.6+R()*0.8),-20,'f',pal===2?(R()<0.35?1:0):pal); } }
  sparks(x,y,n,sp,up=20,pal=0){ const R=this.r; for(let i=0;i<n;i++){ const a=R()*6.2832, s=sp*(0.3+R()*0.9); this.parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-up,g:200,age:0,life:0.35+R()*0.5,k:'s',r:1,pal:pal===2?(R()<0.35?1:0):pal}); } }
  debris(x,n,sp,col){ const R=this.r; for(let i=0;i<n;i++) this.parts.push({x:x+(R()-.5)*26,y:FY-2-R()*30,vx:(R()-.5)*sp,vy:-(40+R()*80),g:260,age:0,life:0.9+R()*0.5,k:'d',col,r:R()<0.4?2:1}); }
  smoke(x,y,n,spread=14){ const R=this.r; for(let i=0;i<n;i++) this.puff(x+(R()-.5)*spread,y+(R()-.5)*spread*0.7,(R()-.5)*24,-(6+R()*18),3+R()*3,0.9+R()*0.7,-4,'m'); }
  ring(x,y,rad,rad2,sq,life,th=2,pal=0){ this.rings.push({x,y,rad,rad2,sq,life,age:0,th,pal}); }
  pillar(x,hz,dt,h=50,w=6,pal=0){ const R=this.r; this.rate('pl'+x,hz,dt,()=>{ this.puff(x+(R()-.5)*w*2,FY-2-R()*h*0.25,(R()-.5)*14,-(70+R()*70)*(h/50),w*0.55+R()*w*0.5,0.4+R()*0.35,-60,'f',pal===2?(R()<0.4?1:0):pal); }); }
  aura(dt,hz,ox,oy,spd=24,pal=0){ const E=this._edge; if(!E||!E.length) return; const R=this.r; this.rate('aura',hz,dt,()=>{ const e=E[(R()*E.length)|0]; this.puff(CX-32+ox+e[0]+(R()-.5),SY+oy+e[1],(R()-.5)*8,-(spd*0.5+R()*spd),1.2+R()*1.5,0.45+R()*0.4,-30,'f',pal===2?(R()<0.35?1:0):pal); }); }
  _hit(x,y,big,pal=0){ this.burst(x,y,big?18:7,big?70:50,2.2,big?5:3.4,10,0.4,pal); this.sparks(x,y,big?22:9,big?130:95,15,pal); this.flares.push({x,y,life:big?0.2:0.12,age:0,L:big?20:12,pal}); this.shAmp=Math.max(this.shAmp,big?2:0.9); this.hs=Math.max(this.hs,big?0.05:0.01); }
  update(dt,sprite){
    if(!this.running) return;
    if(sprite&&!this._edge){ const id=sprite.getContext('2d').getImageData(0,0,64,64).data, A=(x,y)=>(x<0||y<0||x>63||y>63)?0:id[(y*64+x)*4+3]; this._edge=[]; for(let y=0;y<64;y++)for(let x=0;x<64;x++) if(A(x,y)>10&&(A(x-1,y)<10||A(x+1,y)<10||A(x,y-1)<10)) this._edge.push([x,y]); }
    let d=dt; if(this.hs>0){ this.hs-=dt; d=dt*0.05; }
    this.t+=d; const t=this.t; this._pose();
    this.flash=Math.max(0,this.flash-dt/0.18); this.shAmp*=Math.pow(0.0008,dt); const sa=this.shAmp; this.shake.x=Math.round((this.r()-.5)*2*sa); this.shake.y=Math.round((this.r()-.5)*2*sa);
    for(const p of this.parts){ p.age+=d; p.x+=p.vx*d; p.y+=p.vy*d; p.vy+=p.g*d; if(p.k==='d'&&p.y>FY-1&&p.vy>0){ p.y=FY-1; p.vy*=-0.38; p.vx*=0.6; } }
    this.parts=this.parts.filter(p=>p.age<p.life); for(const r of this.rings) r.age+=d; this.rings=this.rings.filter(r=>r.age<r.life);
    this.flares=this.flares.filter(f=>(f.age+=d)<f.life); this.slashes=this.slashes.filter(s=>t-s.t0<s.life);
    ({whirl:this._uWhirl,shadow:this._uShadow,wave:this._uWave})[this.skill].call(this,dt,d,t);
    if(this.t>=DUR[this.skill]) { this.running=false; this.offset.x=this.offset.y=0; this.shake.x=this.shake.y=0; this.spriteAlpha=1; }
  }
  // ===== ดาบหมุนวน =====
  _spinAmt(t){ return clamp((t-0.3)/0.25)*(t>1.65?clamp(1-(t-1.65)/0.25):1); }
  _uWhirl(dt,d,t){ const R=this.r;
    if(t<2.2) this.aura(d,45,this.offset.x,this.offset.y,22,2);
    if(t>0.3&&t<1.65){ const sp=this._spinAmt(t);
      this.rate('wd',130*sp,d,()=>{ const an=R()*6.2832, rr=18+R()*10; this.puff(CX+Math.cos(an)*rr,FY-2+Math.sin(an)*rr*0.3,-Math.sin(an)*50,Math.cos(an)*14-26,1.4+R()*1.6,0.4+R()*0.3,-20,'f',R()<0.3?1:0); });
      this.rate('wp',170*sp,d,()=>{ const h=R()*54, rr=16+h*0.42, an=R()*6.2832; this.puff(CX+Math.cos(an)*rr,FY-h+Math.sin(an)*rr*0.3,-Math.sin(an)*70,Math.cos(an)*20-12,1.2+R()*1.5,0.3+R()*0.25,-10,'f',R()<0.35?1:0); });
      this.rate('ws',16,d,()=>{ const an=R()*6.2832, rr=28+R()*14; this._hit(CX+Math.cos(an)*rr*1.0,FY-14-R()*30+Math.sin(an)*4,false,R()<0.4?1:0); this.shAmp=Math.max(this.shAmp,1.1); }); }
    for(const [i,tt] of [[0,0.3],[1,0.62],[2,0.94],[3,1.26]]) if(this.once('gr'+i,tt)){ this.ring(CX,FY,4,54,0.3,0.5,2,i%2); }
    if(this.once('end',1.7)){ this.flash=1; this.hs=0.08; this.shAmp=5.5; this.ring(CX,FY,4,72,0.3,0.6,3,0); this.ring(CX,FY,2,50,0.3,0.5,2,1); this.ring(CX,FY-26,4,50,1.0,0.35,2,0);
      this.burst(CX,FY-26,80,125,3,6.5,10,0.8,2); this.sparks(CX,FY-26,60,200,30,2); this.debris(CX,12,150); this.flares.push({x:CX,y:FY-26,life:0.3,age:0,L:40,pal:0}); this.smoke(CX,FY-4,10,40);
      for(let k=0;k<4;k++) for(let s=0;s<2;s++){ const a=t*11*(1+k*0.1)+s*3.14, h=[6,22,38,52][k], rr=[22,28,34,40][k]; for(let i=0;i<8;i++){ const aa=a-i*0.2; this.parts.push({x:CX+Math.cos(aa)*rr,y:FY-h+Math.sin(aa)*rr*0.3,vx:Math.cos(aa)*(110+R()*40),vy:Math.sin(aa)*30-30,g:80,age:0,life:0.4,k:'s',r:1,pal:k%2}); } } }
    if(t>1.7&&t<2.2) this.rate('smk',60,d,()=>{ this.smoke(CX+(R()-.5)*60,FY-4,1,6); });
  }
  // ===== เงาสลับฟัน =====
  _uShadow(dt,d,t){ const R=this.r;
    if(t<0.28){ const q=t/0.28; this.aura(d,50+q*120,this.offset.x,this.offset.y,26,2); this.rate('gt',120*q,d,()=>{ const an=R()*6.2832, dd=22+R()*8; this.parts.push({x:CX+Math.cos(an)*dd,y:FY-4+Math.sin(an)*dd*0.3-R()*30,vx:-Math.cos(an)*dd*4,vy:-Math.sin(an)*dd*1.2,g:0,age:0,life:0.25,k:'f',r:1.5+R()*1.6,pal:R()<0.3?1:0}); }); }
    if(this.once('van',0.28)){ this.flash=0.5; this.burst(CX,FY-28,36,80,2.5,5.5,6,0.5,2); this.smoke(CX,FY-26,12,26); this.ring(CX,FY,3,30,0.3,0.35,2,0); this.sparks(CX,FY-26,24,110,20,2); this.shAmp=1.5; }
    if(t>0.28&&t<0.5){ const q=(t-0.28)/0.22, x=CX+78*eo(q); this.rate('pth',460,d,()=>{ this.puff(x-R()*30+ (R()-.5)*3,FY-14-R()*30,-(30+R()*50),(R()-.5)*20,1.6+R()*2.4,0.25+R()*0.2,-10,'f',R()<0.3?1:0); }); this.rate('gd',160,d,()=>{ this.puff(x-R()*34,FY-2,-(20+R()*40),-(R()*14),2+R()*2,0.5+R()*0.3,-6,'m'); }); }
    if(this.once('arr',0.5)){ this.flash=0.7; this.shAmp=2; const ax=CX+78; this.burst(ax,FY-28,40,90,2.5,5.5,6,0.5,2); this.smoke(ax,FY-26,12,26); this.ring(ax,FY,3,32,0.3,0.4,2,1); this.flares.push({x:ax-6,y:FY-22,life:0.2,age:0,L:20,pal:1}); }
    const ang=[-0.62,0.7,-0.2,1.22,-1.05], L=[44,42,52,38,40];
    for(let i=0;i<5;i++){ const ts=0.5+i*0.07; if(this.once('sl'+i,ts)){ const yy=this.TY+((i*5)%9-4); this.slashes.push({t0:ts,x:this.TX+((i*3)%7-3),y:yy,ang:ang[i],L:L[i],life:0.45,pal:i%2?1:0}); this._hit(this.TX,yy,false,i%2?1:0); } }
    if(this.once('det',1.0)){ this.flash=1.15; this.hs=0.1; this.shAmp=7; const x=this.TX,y=this.TY;
      this.burst(x,y,90,125,3,7,14,0.85,2); this.sparks(x,y,80,220,25,2); this.debris(x,12,140);
      this.ring(x,y,3,36,1.0,0.4,3,0); this.ring(x,y,2,24,1.0,0.3,2,1); this.ring(x,FY,4,62,0.3,0.55,3,0); this.ring(x,FY,2,42,0.3,0.45,2,1);
      this.flares.push({x,y,life:0.34,age:0,L:46,pal:0,cross:true}); for(let k=0;k<9;k++){ this.tend.push({t0:1.0,x,y,ang:k/9*6.2832+(R()-.5)*0.4,L:26+R()*30,pal:k%3===0?1:0}); } }
    if(t>1.0&&t<1.4) this.pillar(this.TX,300*clamp(1-(t-1.0)/0.4),d,52,7,2);
    if(t>1.1&&t<1.9) this.rate('smk',44,d,()=>{ this.smoke(this.TX+(R()-.5)*30,FY-6,1,6); });
    if(this.once('van2',1.55)){ const ax=CX+78; this.burst(ax,FY-28,36,80,2.5,5.5,6,0.5,2); this.smoke(ax,FY-26,12,26); this.sparks(ax,FY-26,20,100,20,2); this.ring(ax,FY,3,30,0.3,0.35,2,0); }
    if(this.once('ret',1.75)){ this.flash=0.45; this.burst(CX,FY-28,34,80,2.5,5.5,6,0.5,2); this.smoke(CX,FY-26,12,26); this.ring(CX,FY,3,28,0.3,0.35,2,1); }
  }
  // ===== คลื่นดาบพิฆาต =====
  _uWave(dt,d,t){ const R=this.r;
    if(t<0.9){ const q=t/0.9; this.shAmp=Math.max(this.shAmp,q*1.4); this.aura(d,50+q*130,this.offset.x,this.offset.y,30,2);
      this.rate('mt',70+q*240,d,()=>{ const an=R()*6.2832, dd=26+R()*12; this.parts.push({x:HX+this.offset.x+Math.cos(an)*dd,y:HY+Math.sin(an)*dd*0.8,vx:-Math.cos(an)*dd*3.4,vy:-Math.sin(an)*dd*2.8,g:0,age:0,life:0.3,k:'f',r:1+R()*1.6,pal:R()<0.4?1:0}); });
      this.rate('vx',120*q,d,()=>{ const an=R()*6.2832, rr=(1-q*0.5)*20+R()*4; this.puff(CX+Math.cos(an)*rr,FY-4-R()*40+Math.sin(an)*rr*0.3,-Math.sin(an)*16,-(24+R()*34),1.4+R()*1.8,0.4+R()*0.3,-24,'f',R()<0.4?1:0); }); }
    if(this.once('go',0.9)){ this.flash=0.6; this.hs=0.07; this.slashes.push({t0:0.9,big:true,cx:CX+14,cy:FY-30,rx:46,a0:-2.5,a1:0.55,dur:0.1,life:0.4,pal:0}); }
    if(this.once('go2',1.0)){ this.slashes.push({t0:1.0,big:true,cx:CX+14,cy:FY-30,rx:46,a0:2.5,a1:-0.55,dur:0.1,life:0.4,pal:1}); this.shAmp=4; }
    if(this.once('rel',1.12)){ this.waves.push({t0:1.12,y:this.TY-8,pal:0,dy:-6},{t0:1.12,y:this.TY+8,pal:1,dy:6}); this.flash=1.0; this.shAmp=6; this.hs=0.1; this.ring(CX+24,FY-30,2,22,1.0,0.3,2,0); }
    if(this.once('hit',1.2)){ const x=this.TX,y=this.TY; this.flash=1.2; this.hs=0.11; this.shAmp=8;
      this.burst(x,y,95,130,3,7.5,12,0.85,2); this.sparks(x,y,95,230,25,2); this.debris(x,16,170);
      this.ring(x,y,3,38,1.0,0.4,3,0); this.ring(x,y,2,26,1.0,0.3,2,1); this.ring(x,FY,4,68,0.3,0.55,3,1);
      this.flares.push({x,y,life:0.36,age:0,L:48,pal:0,cross:true});
      this.slashes.push({t0:1.2,x,y,ang:-0.65,L:74,life:0.5,pal:0},{t0:1.2,x,y,ang:0.65,L:74,life:0.5,pal:1});
      const cr=rng(9); const pts=[[CX+34,FY-1]]; let px=CX+34, py=FY-1; while(px<this.W+4){ px+=4; py+=(cr()-.5)*1.6; py=Math.max(FY-3,Math.min(FY+2,py)); pts.push([px,py]); } this.cracks.push({pts,t0:1.2,pal:0});
      for(let b=0;b<7;b++){ const k=4+((b*9+3)%(pts.length-8)); let bx=pts[k][0], by=pts[k][1]; const bp=[[bx,by]]; const sg=b%2?1:-1; for(let s=0;s<7;s++){ bx+=2+cr()*2; by+=sg*(1+cr()*1.4); bp.push([bx,by]); } this.cracks.push({pts:bp,t0:1.28,pal:b%2}); } }
    for(const [i,tx,tt] of [[0,this.TX-4,1.22],[1,this.TX+24,1.3],[2,this.TX+50,1.38],[3,this.TX+76,1.46]]){ if(this.once('er'+i,tt)){ this.ring(tx,FY,3,26,0.3,0.4,2,i%2); this.sparks(tx,FY-8,24,150,50,2); this.shAmp=Math.max(this.shAmp,2.5); this.flares.push({x:tx,y:FY-20,life:0.2,age:0,L:20,pal:i%2}); } if(t>tt&&t<tt+0.4) this.pillar(tx,260*clamp(1-(t-tt)/0.4),d,46+((i*7)%12),7,i%2?1:0); }
    for(const w of this.waves){ const x=CX+30+(t-w.t0)*560; if(x<this.W+30&&t>w.t0) this.rate('wv'+w.pal,300,d,()=>{ this.puff(x-8-R()*18,w.y+(R()-.5)*14,-(40+R()*80),(R()-.5)*20,2+R()*3,0.28+R()*0.2,-10,'f',w.pal); }); }
    if(t>1.3&&t<2.6) this.rate('smk',50,d,()=>{ this.smoke(this.TX-10+R()*90,FY-6,1,8); });
  }
  // ===== วาด =====
  _px(ctx,x,y,pi,i,a){ ctx.fillStyle=fs(pi,i,a); ctx.fillRect(Math.round(x),Math.round(y),1,1); }
  _disc(ctx,x,y,r,q,a,pi){ x=Math.round(x); y=Math.round(y); const Rr=Math.ceil(r); for(let dy=-Rr;dy<=Rr;dy++)for(let dx=-Rr;dx<=Rr;dx++){ const dd=Math.sqrt(dx*dx+dy*dy); if(dd>r) continue; const tt=clamp(q*0.9+dd/r*0.5); ctx.fillStyle=fs(pi,1+((tt*4.4)|0),a); ctx.fillRect(x+dx,y+dy,1,1); } }
  _line(ctx,x0,y0,x1,y1,pi,i,a){ const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0))|0; for(let k=0;k<=n;k++){ const q=n?k/n:0; this._px(ctx,x0+(x1-x0)*q,y0+(y1-y0)*q,pi,i,a); } }
  // เส้นโค้งดาบ: ครึ่งวงรีที่หัวคมหางจาง; half = 'back' | 'front' | 'all'
  _arc(ctx,o){ const {cx,cy,rx,ry,a0,a1,head,tail,th,pal,alpha,half}=o; const n=Math.max(12,Math.round(Math.abs(a1-a0)*Math.max(rx,ry)*1.4));
    for(let i=0;i<=n;i++){ const u=i/n; if(u>head||u<head-tail) continue; const pos=(u-(head-tail))/tail, an=a0+(a1-a0)*u, s=Math.sin(an); if(half==='back'&&s>=0) continue; if(half==='front'&&s<0) continue;
      const w=th*Math.pow(pos,0.6), bx=cx+Math.cos(an)*rx, by=cy+s*ry, nx=Math.cos(an), ny=s*(ry/rx);
      for(let k=-Math.ceil(w);k<=Math.ceil(w);k++){ const kk=Math.abs(k)/(w+0.01); if(kk>1.05) continue; const idx=kk<0.25?0:(kk<0.5?1:(kk<0.8?2:3)); this._px(ctx,bx+nx*k,by+ny*k,pal,idx,alpha*(0.25+0.75*pos)); } } }
  _ghost(ctx,sprite,dx,dy,al,col){ if(!this._tint){ this._tint=document.createElement('canvas'); this._tint.width=this._tint.height=64; }
    const tc=this._tint.getContext('2d'); tc.globalCompositeOperation='source-over'; tc.clearRect(0,0,64,64); tc.drawImage(sprite,0,0); tc.globalCompositeOperation='source-in'; tc.fillStyle=col; tc.fillRect(0,0,64,64);
    ctx.save(); ctx.globalAlpha=al; ctx.drawImage(this._tint,Math.round(CX-32+dx),Math.round(SY+dy)); ctx.restore(); }
  _layers(ctx,half){ const t=this.t, sp=this._spinAmt(t); if(sp<=0) return; const hs=[6,22,38,52], rs=[22,28,34,40];
    for(let k=0;k<4;k++){ const sq=0.3, rx=rs[k]*(0.5+0.5*sp), spin=t*(12+k*1.6);
      for(let s=0;s<2;s++){ const head=spin+s*3.14159; this._arc(ctx,{cx:CX,cy:FY-hs[k]*sp,rx,ry:rx*sq,a0:head-2.2,a1:head,head:1,tail:1,th:2.6-k*0.1,pal:k%2,alpha:sp,half}); } } }
  drawBack(ctx,sprite){
    if(!this.running) return; const t=this.t;
    for(const c of this.cracks){ const age=t-c.t0; if(age<0) continue; const grow=clamp(age/0.3), cool=clamp(age/1.6), n=Math.max(1,(c.pts.length*grow)|0);
      for(let i=0;i<n-1;i++){ const a=c.pts[i],b=c.pts[i+1]; this._line(ctx,a[0],a[1]+1,b[0],b[1]+1,c.pal,5,(1-cool*0.5)*0.9); this._line(ctx,a[0],a[1],b[0],b[1],c.pal,cool<0.25?1:(cool<0.6?2:3),1-cool*0.7); } }
    const circ=(cx,rad,a,spin,ticks,pal)=>{ for(let i=0;i<ticks*3;i++){ if(i%3===2) continue; const an=i/(ticks*3)*6.2832+spin; this._px(ctx,cx+Math.cos(an)*rad,FY+Math.sin(an)*rad*0.3,pal,i%6<3?1:2,a); } for(let i=0;i<ticks;i++){ const an=i/ticks*6.2832+spin, c=Math.cos(an), s=Math.sin(an)*0.3; this._line(ctx,cx+c*(rad-3),FY+s*(rad-3),cx+c*(rad+3),FY+s*(rad+3),pal,0,a*0.9); } };
    if(this.skill==='wave'&&t<1.15){ const q=clamp(t/0.8), a=q*(t>0.9?clamp(1-(t-0.9)/0.25):1); circ(CX,26*q+4,a,t*1.3,16,0); circ(CX,15*q+2,a*0.9,-t*2,10,1); }
    if(this.skill==='whirl'&&t<2.0){ const q=clamp(t/0.3), a=q*clamp((2.0-t)/0.3); circ(CX,24*q+2,0.7*a,t*3,14,0); circ(CX,13*q+1,0.7*a,-t*4,8,1); }
    if(this.skill==='shadow'&&t>0.5&&t<1.5){ const q=clamp((t-0.5)/0.2)*clamp((1.5-t)/0.2); circ(this.TX,18*q+3,0.8*q,t*2.4,12,1); circ(this.TX,10*q+2,0.7*q,-t*3,8,0); }
    if(this.skill==='whirl') this._layers(ctx,'back');
    if(this.skill==='whirl'&&t>0.3&&t<1.7){ const sp=this._spinAmt(t); for(let n=1;n<=3;n++) this._ghost(ctx,sprite,this.offset.x+Math.sin(t*14+n*2)*3*n,this.offset.y,0.26*sp*(1-n/4),n%2?'rgb(150,70,230)':'rgb(215,60,90)'); }
    if(this.skill==='shadow'&&t>0.28&&t<0.78){ for(let n=0;n<7;n++){ const q=clamp((t-0.28)/0.22-n*0.07); if(q<=0||q>=1.2) continue; this._ghost(ctx,sprite,78*eo(Math.min(1,q)),0,0.42*(1-n/8)*(t<0.5?1:clamp(1-(t-0.5)/0.28)),n%2?'rgb(160,80,240)':'rgb(90,40,180)'); } }
    if(this.skill==='shadow'&&t>0.95&&t<1.5){ const q=clamp((t-0.95)/0.15)*clamp((1.5-t)/0.3); this._ghost(ctx,sprite,this.TX-CX-30,0,0.25*q,'rgb(150,60,230)'); this._ghost(ctx,sprite,this.TX-CX+24,0,0.25*q,'rgb(215,60,90)'); }
    if(this.skill==='wave'&&t>0.4&&t<0.95){ const q=(t-0.4)/0.55; this._ghost(ctx,sprite,this.offset.x-2,this.offset.y,0.28*q*(0.7+0.3*Math.sin(t*70)),'rgb(190,60,170)'); }
  }
  draw(ctx,sprite){
    if(!this.running) return; const t=this.t;
    for(const p of this.parts){ if(p.k!=='m') continue; const q=p.age/p.life, rx=Math.max(1,Math.round(p.r*(1+q*0.9))), ry=Math.max(1,Math.round(rx*0.75)), px0=Math.round(p.x), py0=Math.round(p.y);
      for(let dy=-ry;dy<=ry;dy++)for(let dx=-rx;dx<=rx;dx++){ const e=(dx/rx)**2+(dy/ry)**2; if(e>1) continue; if(e>0.55&&((dx+dy)&1)) continue; ctx.fillStyle=e<0.45?`rgba(90,58,130,${0.34*(1-q)})`:`rgba(48,28,76,${0.3*(1-q)})`; ctx.fillRect(px0+dx,py0+dy,1,1); } }
    for(const rg of this.rings){ const q=rg.age/rg.life, rad=rg.rad+(rg.rad2-rg.rad)*eo(q), a=(1-q)*clamp(q*7); for(let th=0;th<rg.th;th++){ const rr=rad-th, n=Math.max(24,Math.round(rr*2.4)); for(let i=0;i<n;i++){ const an=i/n*6.2832; this._px(ctx,rg.x+Math.cos(an)*rr,rg.y+Math.sin(an)*rr*rg.sq,rg.pal,th===0?(q<0.4?0:2):(q<0.5?3:4),a*(th===0?1:0.8)); } } }
    if(this.skill==='whirl') this._layers(ctx,'front');
    ctx.save(); ctx.globalCompositeOperation='lighter';
    const nf=this.parts.reduce((n,p)=>n+(p.k==='f'),0), df=Math.min(1,130/Math.max(1,nf)); for(const p of this.parts){ if(p.k!=='f') continue; const q=p.age/p.life; this._disc(ctx,p.x,p.y,Math.max(0.6,p.r*Math.pow(1-q,0.6)),q,Math.min(1,(1-q)*1.5)*0.62*df,p.pal||0); }
    const glow=(x,y,r,a,pi)=>{ const g=ctx.createRadialGradient(x,y,0,x,y,r), c=PAL[pi||0][2]; g.addColorStop(0,`rgba(${c[0]},${c[1]},${c[2]},${a})`); g.addColorStop(1,`rgba(${c[0]>>1},${c[1]>>1},${c[2]},0)`); ctx.fillStyle=g; ctx.fillRect(x-r,y-r,r*2,r*2); };
    if(this.skill==='wave'&&t<1.0){ const q=clamp(t/0.9); glow(HX+this.offset.x,HY,6+q*14,0.3+0.5*q,0); glow(HX+this.offset.x+4,HY+2,5+q*10,0.2+0.4*q,1); }
    if(this.skill==='whirl'&&t>0.3&&t<1.7){ const sp=this._spinAmt(t); glow(CX,FY-28,30,0.2*sp,0); }
    for(const sl of this.slashes){ const age=t-sl.t0; if(age<0) continue; const q=age/sl.life, a=1-q;
      if(sl.big){ const head=clamp(age/sl.dur); this._arc(ctx,{cx:sl.cx,cy:sl.cy,rx:sl.rx,ry:sl.rx*0.95,a0:sl.a0,a1:sl.a1,head,tail:0.75,th:4.2,pal:sl.pal,alpha:a,half:'all'}); if(age<sl.dur) glow(sl.cx+Math.cos(sl.a0+(sl.a1-sl.a0)*head)*sl.rx,sl.cy+Math.sin(sl.a0+(sl.a1-sl.a0)*head)*sl.rx,12,0.55*a,sl.pal); }
      else { const c=Math.cos(sl.ang), s=Math.sin(sl.ang), g=clamp(age/0.04), L=sl.L*0.5*g; for(let k=-L;k<=L;k+=1){ const f=1-Math.abs(k)/(L+1), x=sl.x+c*k, y=sl.y+s*k; this._px(ctx,x,y,sl.pal,0,a*f); this._px(ctx,x,y-1,sl.pal,2,a*f*0.8); this._px(ctx,x,y+1,sl.pal,3,a*f*0.6); } glow(sl.x,sl.y,L*0.5,0.35*a,sl.pal); } }
    for(const w of this.waves){ const age=t-w.t0; if(age<0) continue; const x=CX+30+age*560; if(x>this.W+40) continue; const a=1;
      this._arc(ctx,{cx:x-24,cy:w.y,rx:24,ry:24,a0:-1.15,a1:1.15,head:1,tail:1,th:5.2,pal:w.pal,alpha:a,half:'all'}); this._arc(ctx,{cx:x-30,cy:w.y,rx:24,ry:24,a0:-1.0,a1:1.0,head:1,tail:1,th:2.6,pal:w.pal,alpha:0.55,half:'all'}); glow(x,w.y,22,0.5,w.pal); }
    for(const f of this.flares){ const q=f.age/f.life, L=f.L*(0.4+q*0.9), a=(1-q);
      for(let k=0;k<8;k++){ const an=k*0.7854, len=L*(k%2?0.5:1); for(let s=2;s<len;s++){ this._px(ctx,f.x+Math.cos(an)*s,f.y+Math.sin(an)*s*0.9,f.pal,s<len*0.5?0:1,a*(1-s/len)); } }
      if(f.cross){ this._line(ctx,f.x-L*1.7,f.y,f.x+L*1.7,f.y,f.pal,0,a); this._line(ctx,f.x,f.y-L*1.1,f.x,f.y+L*1.1,f.pal,0,a); }
      glow(f.x,f.y,L*0.7,0.8*a,f.pal); }
    for(const td of this.tend){ const age=t-td.t0; if(age<0||age>0.6) continue; const q=age/0.6, L=td.L*eo(Math.min(1,age/0.18)), c=Math.cos(td.ang), s=Math.sin(td.ang); for(let k=3;k<L;k++){ const w=Math.sin(k*0.45+age*20)*1.2; this._px(ctx,td.x+c*k-s*w,td.y+s*k*0.8+c*w,td.pal,k<L*0.45?1:2,(1-q)*(1-k/(L+1))); } }
    ctx.restore();
    for(const p of this.parts){ const q=p.age/p.life;
      if(p.k==='s'){ this._px(ctx,p.x,p.y,p.pal||0,q<0.4?0:(q<0.7?1:2),1-q); this._px(ctx,p.x-p.vx*0.02,p.y-p.vy*0.02,p.pal||0,2,0.7*(1-q)); }
      else if(p.k==='d'){ ctx.fillStyle=`rgba(${p.r>1?'92,66,118':'70,52,84'},${1-q*0.6})`; ctx.fillRect(Math.round(p.x),Math.round(p.y),p.r,p.r); } }
    if(this.flash>0){ ctx.save(); ctx.globalCompositeOperation='lighter'; this._veil(ctx,'210,170,255',0.34*Math.min(1,this.flash)); ctx.restore(); }
  }
}

export const DUAL_POSE_IDX = {DW_A:0,DW_B:1,DW_C:2,DW_D:3,IDLE:4,DW_BF:5,DW_CF:6,DS_A:7,DS_B:8,DS_C:9,DS_D:10,DV_A:11,DV_B:12,DV_C:13,DV_D:14,DR_A:15,DR_B:16,DR_C:17,DR_D:18};
