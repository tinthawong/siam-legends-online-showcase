// @ts-nocheck — ย้ายมาจากไฟล์เอฟเฟกต์ของผู้ใช้ v3 (muaySkillVfx2.js · แก้ระยะจำกัด/กรอบสี่เหลี่ยม) แบบตรงตัว เปลี่ยนแค่รูปแบบโมดูล (IIFE → export) · ไม่ใช้ Phaser: วาดลง Canvas 2D
// MuaySkillVfx v2 "จัดเต็ม" — 3 สกิลนักมวย (Canvas 2D พิกเซลอาร์ต 1 หน่วย = 1 พิกเซลเกม)
//   'rapid' หมัดรัว · 'giant' หมัดยักษ์ · 'knee' เข่าทะยาน   ออกแบบหันขวา (E) — ทิศซ้ายให้เกมกลับด้านทั้งฉาก
// ผืนผ้าใบ 192x112 · ตัวละคร (เซลล์ 64) วางที่ (CX-32+offset.x, 30+offset.y) · CX=72 เท้า y=88
// ใช้: fx.start(); ทุกเฟรม: fx.update(dt,sprite); ctx.translate(fx.shake.x,fx.shake.y);
//   fx.drawBack(ctx,sprite); วาดตัวละคร; fx.draw(ctx,sprite)

const CX=72, SY=35, FY=88, HX=CX+14, HY=62, DTY=FY-26, DTX=CX+52, W=192, H=112;
// ท่าหมัดยักษ์: จุดมือตอนชาร์จ (GCH) และปลายแขนตอนต่อย (GFS) พิกเซลโลก
const GCH=[CX-32+38,SY+32], GFS=[CX-32+48,SY+36];
// ท่าเข่าทะยาน: จุดหัวเข่าหน้า (เซลล์ 64) ของท่าลอยตัว → พิกเซลโลก
const KW=[CX-32+41,SY+43];
const TIPS={A:[36,27],B:[50,33],C:[49,33],D:[41,36],E:[50,37],F:[40,36]};
const FIRE=[[255,255,240],[255,242,150],[255,200,60],[255,140,30],[235,70,22],[150,28,16]];
export const DUR={rapid:2.0,giant:2.9,knee:2.2};
export const NAME={rapid:'หมัดรัว',giant:'หมัดยักษ์',knee:'เข่าทะยาน'};
function rng(seed){ let a=seed>>>0; return ()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)), eo=q=>1-Math.pow(1-q,3), ei=q=>q*q*q;
const STY=FIRE.map(c=>Array.from({length:9},(_,k)=>`rgba(${c[0]},${c[1]},${c[2]},${k/8})`));
const fs=(i,a)=>STY[Math.max(0,Math.min(5,i))][Math.max(0,Math.min(8,Math.round(a*8)))];
// ---- กำปั้นยักษ์ (สร้างครั้งเดียว ไล่สีไฟ + ผ้าพันมือ) ----
const _fc={};
function genFist(w,h){ const key=w+'x'+h; if(_fc[key]) return _fc[key];
  const fh=(h-4)/4, pw=w-10;
  const inside=(x,y)=>{ if(x<0||y<0||x>=w||y>=h) return false;
    // ฝ่ามือ
    const r=6; let ok=false; if(x<=pw&&y>=3){ const cx=Math.min(Math.max(x,r),pw-r), cy=Math.min(Math.max(y,3+r),h-1-r); ok=((x-cx)**2+(y-cy)**2)<=r*r+3; }
    // นิ้ว 4 นิ้ว (ปลายมน)
    for(let k=0;k<4;k++){ const y0=3+k*fh, y1=3+(k+1)*fh-1; if(y>=y0&&y<=y1&&x>=pw-4){ const ext=w-1-(k===0||k===3?2:0); const ycen=(y0+y1)/2, rr=fh/2; const ex=ext-rr; if(x<=ex||((x-ex)**2+(y-ycen)**2)<=rr*rr+1) ok=true; } }
    // นิ้วโป้งพาดด้านบน
    if(((x-w*0.36)/9)**2+((y-3.5)/4)**2<=1) ok=true;
    return ok; };
  const cv=document.createElement('canvas'); cv.width=w; cv.height=h; const c=cv.getContext('2d');
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){ if(!inside(x,y)) continue;
    const edge=!(inside(x-1,y)&&inside(x+1,y)&&inside(x,y-1)&&inside(x,y+1)); let col;
    const sh=y/h;
    if(x<5) { col=(Math.floor(y/2)%2)?[245,225,190]:[205,170,130]; if(edge) col=[110,70,45]; }   // ผ้าพันมือ
    else { col=edge?[88,14,8]:(sh<0.22?FIRE[1]:(sh<0.5?FIRE[2]:(sh<0.78?FIRE[3]:FIRE[4])));
      if(!edge&&x>=pw-3&&(Math.floor(y-3)%Math.round(fh)===Math.round(fh)-1)) col=[130,26,12];            // ร่องนิ้ว
      if(!edge&&x>=pw-1&&x<=pw+1&&(Math.floor(y-3)%Math.round(fh)===1)) col=FIRE[0];                        // ประกายข้อนิ้ว
      if(!edge&&y<=5&&x>=6&&x<=pw-6) col=FIRE[1]; }
    c.fillStyle=`rgb(${col[0]},${col[1]},${col[2]})`; c.fillRect(x,y,1,1); }
  return _fc[key]=cv; }

export class MuaySkillVfx {
  constructor(skill='rapid', seed=5, opts){ const o=opts||{}; this.dashTo=o.dashTo!=null?o.dashTo:null; this.TX=o.targetX!=null?CX+o.targetX:DTX; this.TY=o.targetY!=null?FY-o.targetY:DTY; this.W=CX+(o.reach!=null?o.reach:W-CX); this.hostScreenFx=!!o.hostScreenFx; this.skill=skill; this.seed=seed; this.running=false; this.shake={x:0,y:0}; this.offset={x:0,y:0}; this.reset(); }
  // ฟลัช/มืดทั้งจอ: ค่าเริ่มต้นวาดเป็นวงกลมไล่เฉดที่จางสนิทก่อนขอบแคนวาส (ไม่เกิดกรอบสี่เหลี่ยม) · ถ้าส่ง opts.hostScreenFx=true โมดูลจะไม่วาด ให้โฮสต์วาดทับทั้งจอเองจาก fx.screenFx
  _veil(ctx,rgb,a){ if(this.hostScreenFx||a<=0.004) return; const cx=CX, cy=FY-34, R=54; const g=ctx.createRadialGradient(cx,cy,0,cx,cy,R); g.addColorStop(0,`rgba(${rgb},${a})`); g.addColorStop(0.6,`rgba(${rgb},${a*0.55})`); g.addColorStop(1,`rgba(${rgb},0)`); ctx.fillStyle=g; ctx.fillRect(cx-R,cy-R,2*R,2*R); }
  get screenFx(){ return {flash:Math.min(1,this.flash),flashRGB:'255,210,140',flashMax:0.38,dim:0,dimRGB:'8,10,28',dimMax:0.45}; }
  static get DURATION(){ return DUR; } static get NAMES(){ return NAME; } static get SIZE(){ return {w:W,h:H,cx:CX,sy:SY}; }
  reset(){ this.r=rng(this.seed); this.t=0; this.parts=[]; this.fired={}; this.acc={}; this.flash=0; this.shAmp=0; this.hs=0; this.rings=[]; this.cracks=null; this.crackT=0; this.flares=[]; this.fist=null; this._edge=null; this.hitCount=0; }
  start(){ this.reset(); this.running=true; this._pose(); }
  get active(){ return this.running; } get duration(){ return DUR[this.skill]; }
  _pk(i){ const tp=TIPS[i%2?'C':'B'], x0=CX-32+tp[0], y0=SY+tp[1]; return {x0,y0,yt:y0+((i%3)-1)*3}; }
  // ชื่อท่า (A–F) ตามไทม์ไลน์ ให้เกมเลือกเฟรมสไปรต์ — ใช้กับสกิลหมัดรัว
  poseKey(){ const t=this.t; if(this.skill==='knee'){ if(t<0.25) return 'K_A'; if(t<0.45) return 'K_L'; if(t<1.25) return (Math.floor(t*10)%2)?'K_AIR2':'K_AIR'; if(t<1.65) return 'K_LAND'; return 'K_G'; } if(this.skill==='giant'){ if(t<0.9) return 'CH'+(Math.floor(t*12)%3); if(t<1.0) return 'L1'; if(t<1.07) return 'L2'; if(t<1.14) return 'L3'; if(t<2.0) return 'L4'; if(t<2.25) return 'D1'; if(t<2.4) return 'D2'; return 'E2'; } if(this.skill!=='rapid') return null; if(t<0.15) return 'A'; if(t<0.99){ return (Math.floor((t-0.15)/0.07)%2)?'C':'B'; } if(t<1.1) return 'A'; if(t<1.35) return 'D'; if(t<1.8) return 'E'; return 'F'; }
  once(k,tt){ if(this.t>=tt&&!this.fired[k]){ this.fired[k]=1; return true;} return false; }
  rate(k,hz,dt,fn){ this.acc[k]=(this.acc[k]||0)+hz*dt; while(this.acc[k]>=1){ this.acc[k]-=1; fn(); } }
  // ----- ท่าทางตัวละครตามเวลา (offset ให้เกมเอาไปขยับสไปรต์) -----
  _kneeX(t){ const K=this.dashTo!=null?this.dashTo:48; if(t<0.25) return -4*eo(t/0.25); if(t<0.55) return -4+(K+4)*eo((t-0.25)/0.3); return K; }   // ไม่ถอยกลับ (SKILL_BLINK)
  _pose(){ const t=this.t, o=this.offset; o.x=0; o.y=0;
    if(this.skill==='rapid'){ o.x=0; o.y=0; }
    else if(this.skill==='giant'){ o.x=0; o.y=0; }
    else { o.x=this._kneeX(t); o.y=0; } }
  // ----- สร้างอนุภาค -----
  puff(x,y,vx,vy,r,life,g=-30,k='f'){ this.parts.push({x,y,vx,vy,r,life,age:0,g,k}); }
  burst(x,y,n,sp,r0=3,r1=6,up=0,life=0.6){ const R=this.r; for(let i=0;i<n;i++){ const a=R()*6.2832, s=sp*(0.25+R()*0.85); this.puff(x+(R()-.5)*4+Math.cos(a)*s*0.05,y+(R()-.5)*4+(Math.sin(a)*s*0.85-up)*0.05,Math.cos(a)*s,Math.sin(a)*s*0.85-up,r0+R()*(r1-r0),life*(0.6+R()*0.8),-20); } }
  sparks(x,y,n,sp,up=20){ const R=this.r; for(let i=0;i<n;i++){ const a=R()*6.2832, s=sp*(0.3+R()*0.9); this.parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-up,g:200,age:0,life:0.35+R()*0.5,k:'s',r:1}); } }
  debris(x,n,sp){ const R=this.r; for(let i=0;i<n;i++) this.parts.push({x:x+(R()-.5)*26,y:FY-2-R()*14,vx:(R()-.5)*sp,vy:-(40+R()*80),g:260,age:0,life:0.9+R()*0.5,k:'d',r:R()<0.4?2:1}); }
  ring(x,y,rad,rad2,sq,life,th=2,a=1){ this.rings.push({x,y,rad,rad2,sq,life,age:0,th,a}); }
  pillar(x,hz,dt,h=50,w=6){ const R=this.r; this.rate('pl'+x,hz,dt,()=>{ this.puff(x+(R()-.5)*w*2,FY-2-R()*h*0.25,(R()-.5)*14,-(70+R()*70)*(h/50),w*0.55+R()*w*0.5,0.4+R()*0.35,-60); }); }
  aura(dt,hz,ox,oy,spd=26){ const E=this._edge; if(!E||!E.length) return; const R=this.r; this.rate('aura',hz,dt,()=>{ const e=E[(R()*E.length)|0]; this.puff(CX-32+ox+e[0]+(R()-.5),SY+oy+e[1],(R()-.5)*8,-(spd*0.5+R()*spd),1.3+R()*1.6,0.45+R()*0.4,-30); }); }
  update(dt,sprite){
    if(!this.running) return;
    if(sprite&&!this._edge){ const id=sprite.getContext('2d').getImageData(0,0,64,64).data, A=(x,y)=>(x<0||y<0||x>63||y>63)?0:id[(y*64+x)*4+3]; this._edge=[]; for(let y=0;y<64;y++)for(let x=0;x<64;x++) if(A(x,y)>10&&(A(x-1,y)<10||A(x+1,y)<10||A(x,y-1)<10)) this._edge.push([x,y]); }
    let d=dt; if(this.hs>0){ this.hs-=dt; d=dt*0.05; }
    this.t+=d; const t=this.t; this._pose();
    this.flash=Math.max(0,this.flash-dt/0.18); this.shAmp*=Math.pow(0.0008,dt); const sa=this.shAmp; this.shake.x=Math.round((this.r()-.5)*2*sa); this.shake.y=Math.round((this.r()-.5)*2*sa);
    for(const p of this.parts){ p.age+=d; p.x+=p.vx*d; p.y+=p.vy*d; p.vy+=p.g*d; if(p.k==='d'&&p.y>FY-1&&p.vy>0){ p.y=FY-1; p.vy*=-0.35; p.vx*=0.6; } }
    this.parts=this.parts.filter(p=>p.age<p.life); for(const r of this.rings) r.age+=d; this.rings=this.rings.filter(r=>r.age<r.life);
    this.flares=this.flares.filter(f=>(f.age+=d)<f.life);
    ({rapid:this._uRapid,giant:this._uGiant,knee:this._uKnee})[this.skill].call(this,dt,d,t);
    if(this.t>=DUR[this.skill]) { this.running=false; this.offset.x=this.offset.y=0; this.shake.x=this.shake.y=0; }
  }
  _hit(x,y,big){ const R=this.r; this.burst(x,y,big?16:9,big?70:55,2.5,big?5:4,10,0.4); this.sparks(x,y,big?18:9,big?120:90); this.flares.push({x,y,life:big?0.22:0.14,age:0,L:big?22:14}); this.shAmp=Math.max(this.shAmp,big?2.2:1); this.hs=Math.max(this.hs,big?0.05:0.012); }
  // ===== หมัดรัว =====
  _uRapid(dt,d,t){ const R=this.r;
    if(t>0.1&&t<1.95) this.aura(d,70,this.offset.x,this.offset.y);
    if(t>0.1&&t<1.9) this.rate('gr',70,d,()=>{ const a=R()*6.2832; this.puff(CX+Math.cos(a)*22,FY-1+Math.sin(a)*6,(R()-.5)*6,-(20+R()*28),1.5+R()*1.5,0.4+R()*0.3,-20); });
    for(let i=0;i<12;i++){ const ti=0.15+i*0.07, age=t-ti; const P=this._pk(i), y=P.y0; const arr=(this.TX-P.x0)/560;
      if(age>0&&age<arr+0.02){ const x=P.x0+age*560; this.rate('fs'+i,260,d,()=>{ this.puff(x-R()*10,y+(R()-.5)*3,-(40+R()*60),(R()-.5)*14,1.8+R()*2.2,0.2+R()*0.15,-10); }); }
      if(this.once('h'+i,ti+arr)) this._hit(this.TX,P.yt,false); }
    // ฟินาเล่: หมัดไฟลูกใหญ่
    if(t>1.1&&t<1.45) this.rate('ch',200,d,()=>{ const a=R()*6.2832, dd=22+R()*10; this.parts.push({x:CX-32+TIPS.D[0]+Math.cos(a)*dd,y:SY+TIPS.D[1]+Math.sin(a)*dd*0.8,vx:-Math.cos(a)*dd*5,vy:-Math.sin(a)*dd*4,g:0,age:0,life:0.2,k:'f',r:1.5+R()*1.5}); });
    if(t>1.35&&t<1.5){ const EX=CX-32+TIPS.E[0], q=(t-1.35)/0.15, x=EX+q*(this.TX-EX); this.rate('ff',260,d,()=>{ this.puff(x-R()*14,SY+TIPS.E[1]+(R()-.5)*8,-(60+R()*90),(R()-.5)*20,2.5+R()*2.5,0.3+R()*0.2,-10); }); }
    if(this.once('fin',1.5)){ this.flash=1; this.hs=0.09; this.shAmp=5; const EY=SY+TIPS.E[1]; this.ring(this.TX,EY,3,34,1.0,0.35,2); this.ring(this.TX,FY,4,60,0.3,0.55,2); this.ring(this.TX,FY,2,40,0.3,0.45,2);
      this.burst(this.TX,EY,60,110,3,7,10,0.75); this.sparks(this.TX,EY,50,170,30); this.debris(this.TX,12,110); this.flares.push({x:this.TX,y:EY,life:0.3,age:0,L:34}); }
    if(t>1.5&&t<2.0) this.pillar(this.TX+2,260*clamp(1-(t-1.5)/0.5),d,48,7);
  }
  // ===== หมัดยักษ์ =====
  _uGiant(dt,d,t){ const R=this.r;
    if(t<1.0){ const q=t/1.0;
      this.shAmp=Math.max(this.shAmp,q*1.4);
      this.rate('vx',60*q+15,d,()=>{ const an=R()*6.2832+t*7, rad=(1-q*0.6)*22+R()*5; this.puff(CX+Math.cos(an)*rad,FY-6-R()*34,-Math.sin(an)*18,-(25+R()*40),1.6+R()*2,0.45+R()*0.3,-25); });
      this.aura(d,30+q*60,this.offset.x,this.offset.y,34);
      this.rate('orb',90*q+25,d,()=>{ const an=R()*6.2832, rad=4+q*7; this.puff(GCH[0]+Math.cos(an)*rad,GCH[1]+Math.sin(an)*rad,Math.cos(an)*14,-10+Math.sin(an)*14,1+q*2,0.25+R()*0.2,-30); });
      this.rate('conv',120,d,()=>{ const an=R()*6.2832, dd=30+R()*14; this.parts.push({x:GCH[0]+Math.cos(an)*dd,y:GCH[1]+Math.sin(an)*dd*0.8,vx:-Math.cos(an)*dd*3.2,vy:-Math.sin(an)*dd*2.6,g:0,age:0,life:0.3,k:'f',r:1+R()*1.5}); }); }
    if(this.once('go',1.0)){ this.fist={x:HX,t0:1.0}; this.flash=0.6; }
    if(this.fist){ const q=clamp((t-1.0)/0.14), x=GFS[0]-6+(this.TX-GFS[0]+8)*eo(q); this.fist.cx=x;
      if(q<1) this.rate('ft',300,d,()=>{ this.puff(x-R()*22,GFS[1]+(R()-.5)*14,-(50+R()*110),(R()-.5)*30,2.5+R()*3,0.28+R()*0.2,-10); });
      else if(t<1.6) this.rate('fb',160,d,()=>{ this.puff(x+R()*30,GFS[1]-8+R()*16,(R()-.5)*30,-(20+R()*40),2+R()*3,0.4+R()*0.3,-30); }); }
    if(this.once('imp',1.14)){ this.flash=1.25; this.hs=0.11; this.shAmp=7; const x=this.TX+6;
      this.ring(x,FY,4,70,0.3,0.7,3); this.ring(x,FY,2,48,0.3,0.55,2); this.ring(x,HY,4,40,1.0,0.4,2);
      this.burst(x,HY,85,125,3,7,18,0.9); this.sparks(x,HY,70,200,40); this.debris(x,22,160); this.flares.push({x,y:HY,life:0.35,age:0,L:44});
      const cr=rng(31); this.cracks=[]; for(let k=0;k<11;k++){ let a=-0.5+k*0.24+(cr()-.5)*0.1, px=x,py=FY-2; const pts=[[px,py]]; const L=14+cr()*30; for(let s=0;s<L;s+=3){ px+=Math.cos(a)*3*(k<5?-1:1)*(k===5?0.2:1); a+=(cr()-.5)*0.5; py+=Math.sin(a*0.5)*1+ (cr()-.5)*1.2; pts.push([px,py]); } this.cracks.push(pts); } this.crackT=t; }
    if(t>1.14&&t<1.7) this.pillar(this.TX+6,380*clamp(1-(t-1.14)/0.56),d,56,8);
    if(t>1.3&&t<2.2) this.rate('smk',50,d,()=>{ this.puff(this.TX+6+(R()-.5)*30,FY-4,(R()-.5)*14,-(10+R()*20),3+R()*4,0.9+R()*0.5,-4,'m'); });
    if(t>1.7&&t<2.1) this.rate('fd',200,d,()=>{ this.puff(this.TX+R()*28,HY-4+R()*18,(R()-.5)*40,-(20+R()*50),2+R()*3,0.4,-30); });
  }
  // ===== เข่าทะยาน =====
  _uKnee(dt,d,t){ const R=this.r, ox=this.offset.x;
    if(t<0.25){ const q=t/0.25; this.rate('gk',160*q,d,()=>{ const an=R()*6.2832, dd=16+R()*8; this.parts.push({x:KW[0]+Math.cos(an)*dd,y:KW[1]+Math.sin(an)*dd*0.8,vx:-Math.cos(an)*dd*4,vy:-Math.sin(an)*dd*3,g:0,age:0,life:0.25,k:'f',r:1.5+R()*2}); }); this.aura(d,50*q,ox,this.offset.y,22); }
    if(this.once('go',0.25)){ this.ring(CX,FY,3,34,0.3,0.4,2); this.burst(CX-4,FY-3,26,70,2,4,6,0.5); this.debris(CX-4,6,70); this.sparks(CX,FY-4,16,90,10); }
    if(t>0.25&&t<0.56){ const kx=KW[0]+ox, ky=KW[1];
      this.rate('kt',300,d,()=>{ this.puff(kx-R()*8,ky+(R()-.5)*6,-(30+R()*50),(R()-.5)*20,2.5+R()*2.5,0.22+R()*0.18,-10); });
      this.rate('bt',200,d,()=>{ this.puff(CX-12+ox+R()*10,SY+16+R()*40,-(10+R()*40),-(R()*30),2+R()*2.5,0.3+R()*0.3,-20); });
      this.rate('fl',180,d,()=>{ this.puff(CX+ox-6+(R()-.5)*14,FY-2,(R()-.5)*8,-(10+R()*30),2+R()*2.5,0.9+R()*0.6,-14); }); } // พรมไฟบนพื้นตามทางพุ่ง
    if(this.once('hit',0.55)){ const x=KW[0]+48+10, y=KW[1]-8; this.flash=1.2; this.hs=0.09; this.shAmp=6;
      this.burst(x,y,75,120,3,7,15,0.8); this.sparks(x,y,60,190,30); this.debris(x,14,130);
      this.ring(x,y,3,38,1.0,0.35,2); this.ring(x-4,FY,4,64,0.3,0.55,3); this.ring(x-4,FY,2,44,0.3,0.45,2);
      this.flares.push({x,y,life:0.35,age:0,L:40,x2:true}); this.hitX=x; }
    if(t>0.55&&t<1.15) this.pillar(this.hitX||140,330*clamp(1-(t-0.55)/0.6),d,50,8);
    if(t>0.6&&t<1.5) this.rate('smk',40,d,()=>{ this.puff((this.hitX||140)+(R()-.5)*24,FY-4,(R()-.5)*12,-(10+R()*18),3+R()*3,0.9+R()*0.5,-4,'m'); });
    if(t>0.55&&t<1.3) this.rate('gf',160,d,()=>{ this.puff(KW[0]+R()*(this.hitX-KW[0]),FY-2,(R()-.5)*6,-(8+R()*22),2+R()*2,0.7+R()*0.5,-12); });
    if(t>1.25&&t<1.65) this.aura(d,50,ox,this.offset.y,20);
  }
  // ===== วาด =====
  _px(ctx,x,y,i,a){ ctx.fillStyle=fs(i,a); ctx.fillRect(Math.round(x),Math.round(y),1,1); }
  _disc(ctx,x,y,r,q,a){ x=Math.round(x); y=Math.round(y); const Rr=Math.ceil(r); for(let dy=-Rr;dy<=Rr;dy++)for(let dx=-Rr;dx<=Rr;dx++){ const dd=Math.sqrt(dx*dx+dy*dy); if(dd>r) continue; const tt=clamp(q*0.9+dd/r*0.5); ctx.fillStyle=fs(1+((tt*4.4)|0),a); ctx.fillRect(x+dx,y+dy,1,1); } }
  _ghost(ctx,sprite,dx,dy,al,col){ if(!this._tint){ this._tint=document.createElement('canvas'); this._tint.width=this._tint.height=64; }
    const tc=this._tint.getContext('2d'); tc.globalCompositeOperation='source-over'; tc.clearRect(0,0,64,64); tc.drawImage(sprite,0,0); tc.globalCompositeOperation='source-in'; tc.fillStyle=col; tc.fillRect(0,0,64,64);
    ctx.save(); ctx.globalAlpha=al; ctx.drawImage(this._tint,Math.round(CX-32+dx),Math.round(SY+dy)); ctx.restore(); }
  drawBack(ctx,sprite){
    if(!this.running) return; const t=this.t;
    // วงเวท/วงไฟบนพื้น
    const circle=(rad,a,spin,ticks)=>{ for(let i=0;i<ticks*3;i++){ if(i%3===2) continue; const an=i/(ticks*3)*6.2832+spin; this._px(ctx,CX+Math.cos(an)*rad,FY+Math.sin(an)*rad*0.3,i%6<3?1:2,a); } for(let i=0;i<ticks;i++){ const an=i/ticks*6.2832+spin, c=Math.cos(an), s=Math.sin(an)*0.3; this._line(ctx,CX+c*(rad-3),FY+s*(rad-3),CX+c*(rad+3),FY+s*(rad+3),1,a*0.9); } };
    if(this.skill==='giant'&&t<1.35){ const q=clamp(t/0.9), a=Math.min(1,q*1.2)*(t>1.14?clamp(1-(t-1.14)/0.2):1); circle(24*q+4,a,t*1.2,16); circle(14*q+2,a*0.9,-t*1.8,10); ctx.save(); ctx.globalCompositeOperation='lighter'; const hw=Math.round(6+10*q); for(let dx=-hw;dx<=hw;dx++){ const f=Math.pow(1-Math.abs(dx)/(hw+1),1.8), g=ctx.createLinearGradient(0,10,0,FY); g.addColorStop(0,'rgba(255,170,60,0)'); g.addColorStop(1,`rgba(255,150,40,${0.3*q*a*f})`); ctx.fillStyle=g; ctx.fillRect(CX+dx,10,1,FY-10); } ctx.restore(); }
    if(this.skill==='rapid'&&t>0.1&&t<1.9){ circle(22,0.6*clamp(t/0.2)*clamp((1.9-t)/0.3),t*3,12); }
    if(this.skill==='knee'&&t>0.1&&t<0.3){ circle(14*(t/0.3)+4,0.9,t*5,8); }
    if(this.skill==='knee'&&t>0.2&&t<1.1) for(let n=1;n<=8;n++){ const tt=t-n*0.03; if(tt<0.22) continue; this._ghost(ctx,sprite,this._kneeX(tt),0,0.5*(1-n/9),n%2?'rgb(255,150,40)':'rgb(255,90,20)'); }
    if(this.skill==='giant'&&t>0.45&&t<1.0){ const q=(t-0.45)/0.55; this._ghost(ctx,sprite,this.offset.x,this.offset.y,0.3*q*(0.7+0.3*Math.sin(t*70)),'rgb(255,130,30)'); }
    // รอยลาวา
    if(this.cracks){ const age=t-this.crackT, grow=clamp(age/0.22); const cool=clamp(age/1.4);
      for(const pts of this.cracks){ const n=Math.max(1,(pts.length*grow)|0); for(let i=0;i<n-1;i++){ const a=pts[i],b=pts[i+1]; this._line(ctx,a[0],a[1]+1,b[0],b[1]+1,5,clamp(1-cool*0.4)*0.9); this._line(ctx,a[0],a[1],b[0],b[1],cool<0.5?(cool<0.25?1:2):3,1-cool*0.7); } } }
  }
  _line(ctx,x0,y0,x1,y1,i,a){ const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0))|0; for(let k=0;k<=n;k++){ const q=n?k/n:0; this._px(ctx,x0+(x1-x0)*q,y0+(y1-y0)*q,i,a); } }
  draw(ctx,sprite){
    if(!this.running) return; const t=this.t;
    // ควันก่อน
    for(const p of this.parts){ if(p.k!=='m') continue; const q=p.age/p.life, r=p.r*(1+q*0.8); ctx.fillStyle=`rgba(45,28,30,${0.5*(1-q)})`; ctx.beginPath(); ctx.fillRect(Math.round(p.x-r),Math.round(p.y-r*0.7),Math.round(r*2),Math.round(r*1.4)); }
    // วงคลื่น
    for(const rg of this.rings){ const q=rg.age/rg.life, rad=rg.rad+(rg.rad2-rg.rad)*eo(q), a=(1-q)*rg.a*clamp(q*7); for(let th=0;th<rg.th;th++){ const rr=rad-th, n=Math.max(24,Math.round(rr*2.4)); for(let i=0;i<n;i++){ const an=i/n*6.2832; this._px(ctx,rg.x+Math.cos(an)*rr,rg.y+Math.sin(an)*rr*rg.sq,th===0?(q<0.4?0:2):(q<0.5?3:4),a*(th===0?1:0.8)); } } }
    // ไฟ (บวกสี)
    ctx.save(); ctx.globalCompositeOperation='lighter';
    const nf=this.parts.reduce((n,p)=>n+(p.k==='f'),0), df=Math.min(1,130/Math.max(1,nf)); for(const p of this.parts){ if(p.k!=='f') continue; const q=p.age/p.life; this._disc(ctx,p.x,p.y,Math.max(0.6,p.r*Math.pow(1-q,0.6)),q,Math.min(1,(1-q)*1.5)*0.6*df); }
    // แสงเรืองใหญ่ที่หัวหมัด/เข่า/จุดกระแทก
    const glow=(x,y,r,a)=>{ const g=ctx.createRadialGradient(x,y,0,x,y,r); g.addColorStop(0,`rgba(255,170,60,${a})`); g.addColorStop(1,'rgba(255,70,10,0)'); ctx.fillStyle=g; ctx.fillRect(x-r,y-r,r*2,r*2); };
    if(this.skill==='giant'&&t<1.0){ const q=t; glow(GCH[0],GCH[1],6+q*8,0.2+0.35*q); }
    if(this.skill==='giant'&&this.fist&&t<1.7) glow((this.fist.cx||GFS[0])+16,GFS[1],26,0.55*(t<1.55?1:0.4));
    if(this.skill==='knee'&&t>0.2&&t<0.58) glow(KW[0]+this.offset.x+2,KW[1],16,0.7);
    if(this.skill==='rapid'&&t>0.15&&t<1.05){ const k=Math.min(11,Math.floor((t-0.15)/0.07)), P=this._pk(k), age=(t-0.15)-k*0.07; glow(P.x0+Math.min(this.TX-P.x0,age*560),P.y0,10,0.6); }
    for(const f of this.flares){ const q=f.age/f.life, L=f.L*(0.4+q*0.9), a=(1-q);
      for(let k=0;k<8;k++){ const an=k*0.7854+(f.x2?0.39:0), len=L*(k%2?0.55:1); for(let s=2;s<len;s++){ this._px(ctx,f.x+Math.cos(an)*s,f.y+Math.sin(an)*s*0.9,s<len*0.5?0:1,a*(1-s/len)); } }
      glow(f.x,f.y,L*0.7,0.8*a); if(f.x2){ this._line(ctx,f.x-L,f.y+L*0.7,f.x+L,f.y-L*0.7,0,a); this._line(ctx,f.x-L,f.y-L*0.7,f.x+L,f.y+L*0.7,0,a); } }
    ctx.restore();
    // กำปั้นยักษ์
    if(this.fist){ const fc=genFist(30,22), q=clamp((t-1.0)/0.14), x=this.fist.cx!==undefined?this.fist.cx:GFS[0], y=GFS[1]-11; const fade=t<1.55?1:Math.max(0,1-(t-1.55)/0.3);
      if(q<1&&q>0) for(let k=4;k>=1;k--){ ctx.save(); ctx.globalAlpha=0.28*(1-k/5)*fade; ctx.drawImage(fc,Math.round(x-k*9),y); ctx.restore(); }
      if(fade>0){ ctx.save(); ctx.globalAlpha=fade; ctx.drawImage(fc,Math.round(x),y); ctx.restore(); } }
    // ประกายและเศษ
    for(const p of this.parts){ const q=p.age/p.life;
      if(p.k==='s'){ this._px(ctx,p.x,p.y,q<0.4?0:(q<0.7?1:2),1-q); this._px(ctx,p.x-p.vx*0.02,p.y-p.vy*0.02,2,0.7*(1-q)); }
      else if(p.k==='d'){ ctx.fillStyle=`rgba(${q<0.12?'255,170,70':'100,66,44'},${1-q*0.6})`; ctx.fillRect(Math.round(p.x),Math.round(p.y),p.r,p.r); } }
    // เส้นความเร็ว/ขีดหมัด
    if(this.skill==='knee'&&t>0.25&&t<0.58) for(let k=0;k<12;k++){ const y=SY+10+((k*13+t*80)%46), xs=CX-34+this.offset.x-((t*260+k*21)%24); this._line(ctx,xs,y,xs+14+(k%3)*4,y,k%2?2:1,0.6); }
    if(this.skill==='rapid') for(let i=0;i<12;i++){ const ti=0.15+i*0.07, age=t-ti, P=this._pk(i), arr=(this.TX-P.x0)/560; if(age<0||age>arr+0.1) continue; const y=P.y0, head=P.x0+Math.min(this.TX-P.x0,age*560), a=age<arr?1:Math.max(0,1-(age-arr)/0.1);
      for(let d=-2;d<=2;d++){ this._line(ctx,head-30,y+d,head,y+d,Math.abs(d)===2?4:(Math.abs(d)===1?3:2),a*(Math.abs(d)===2?0.5:0.8)); } this._line(ctx,head-18,y,head,y,0,a); }
    if(this.flash>0){ ctx.save(); ctx.globalCompositeOperation='lighter'; this._veil(ctx,'255,210,140',0.38*Math.min(1,this.flash)); ctx.restore(); }
  }
}

export const MUAY_POSE_IDX = {A:0,B:1,C:2,D:3,E:4,F:5,CH0:6,CH1:7,CH2:8,L1:9,L2:10,L3:11,L4:12,D1:13,D2:14,E2:15,K_A:16,K_L:17,K_AIR:18,K_AIR2:19,K_LAND:20,K_G:21,CR_K1:22,CR_K2:23,CR_K3:24};
