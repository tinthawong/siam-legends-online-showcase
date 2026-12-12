// @ts-nocheck — ย้ายมาจากไฟล์เอฟเฟกต์ของผู้ใช้ v4 (muayNewSkillVfx.js · เสือโคร่งฉีกฟ้า/ช้างสารพิฆาต/จันทร์เสี้ยวเพลิง) แบบตรงตัว เปลี่ยนแค่รูปแบบโมดูล (IIFE → export) · ตอนนี้ใช้เฉพาะ moon · ไม่ใช้ Phaser: วาดลง Canvas 2D
// MuayNewSkillVfx v4 "จัดเต็ม" — 3 สกิลนักมวยชุดใหม่ (Canvas 2D พิกเซลอาร์ต 1 หน่วย = 1 พิกเซลเกม)
//   'tiger'    เสือโคร่งฉีกฟ้า  : พุ่งตะปบ 3 ครั้ง + เสือวิญญาณไฟคำรามเหนือเป้า
//   'elephant' ช้างสารพิฆาต    : กระทืบพื้นแตก → ช้างวิญญาณทองพุ่งตามรอยแยก → ไหล่กระแทก
//   'moon'     จันทร์เสี้ยวเพลิง : เตะหมุน 3 ครั้ง ปล่อยคลื่นจันทร์เสี้ยวไฟทะลุเป้าไปสุดระยะ
// ออกแบบหันขวา (E) — ทิศซ้ายให้เกมกลับด้านทั้งฉาก · เอฟเฟ็กต์ทั้งหมดเป็นโค้ด ไม่ฝังในสไปรต์
// ผืนผ้าใบ 192x112 (หรือใหญ่กว่า) · ตัวละคร (เซลล์ 64) วางที่ (CX-32+offset.x, SY+offset.y) · CX=72 เท้า y=88
// opts: {targetX(px หน้าตัวละคร), targetY(px เหนือพื้น), reach(px ขวาสุดที่คลื่น/รอยแยกไปถึง), hostScreenFx}
// ใช้: fx.start(); ทุกเฟรม: fx.update(dt,sprite); ctx.translate(fx.shake.x,fx.shake.y);
//   fx.drawBack(ctx,sprite); วาดตัวละครที่ (CX-32+fx.offset.x, SY+fx.offset.y) ด้วยท่า fx.poseKey(); fx.draw(ctx,sprite)

const CX=72, SY=35, FY=88, W=192, H=112, DTY=FY-26, DTX=CX+52;
const KT=[[43,37],[51,33],[47,32]];   // ปลายเท้าในเซลล์ 64 ของท่า CR_K1/K2/K3 (วัดจากท่าจริง)
const FIRE=[[255,255,240],[255,242,150],[255,200,60],[255,140,30],[235,70,22],[150,28,16]];
const GOLD=[[255,255,235],[255,246,170],[255,214,80],[238,164,36],[176,98,22],[104,54,16]];
const PAL=FIRE.concat(GOLD), G=6;
export const DUR={tiger:2.3,elephant:2.6,moon:2.7};
export const NAME={tiger:'เสือโคร่งฉีกฟ้า',elephant:'ช้างสารพิฆาต',moon:'จันทร์เสี้ยวเพลิง'};
function rng(seed){ let a=seed>>>0; return ()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)), eo=q=>1-Math.pow(1-q,3), ei=q=>q*q*q, lerp=(a,b,q)=>a+(b-a)*q;
const STY=PAL.map(c=>Array.from({length:9},(_,k)=>`rgba(${c[0]},${c[1]},${c[2]},${k/8})`));
const fs=(i,a)=>STY[Math.max(0,Math.min(11,i))][Math.max(0,Math.min(8,Math.round(a*8)))];
const mk=(w,h)=>{ const c=document.createElement('canvas'); c.width=w; c.height=h; return c; };
// ---------- หัวเสือวิญญาณ (สร้างครั้งเดียว) ----------
let _tg=null;
function genTiger(){ if(_tg) return _tg; const w=46,h=42, cv=mk(w,h), c=cv.getContext('2d');
  const el=(x,y,cx,cy,rx,ry)=>((x-cx)/rx)**2+((y-cy)/ry)**2<=1;
  const face=(x,y)=>el(x,y,23,24,19,15)||el(x,y,23,28,22,11)||el(x,y,8,9,6.5,6.5)||el(x,y,38,9,6.5,6.5);
  const mouth=(x,y)=>el(x,y,23,32,10,6.5);
  const inA=(x,y)=>x>=0&&y>=0&&x<w&&y<h&&face(x,y);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){ if(!inA(x,y)) continue;
    const edge=!(inA(x-1,y)&&inA(x+1,y)&&inA(x,y-1)&&inA(x,y+1)); let col; const sh=y/h;
    col=sh<0.35?FIRE[2]:(sh<0.65?FIRE[3]:FIRE[4]);
    if(el(x,y,23,27,13,9)&&!mouth(x,y)) col=sh<0.5?FIRE[1]:FIRE[2];                                   // หน้าสว่างตรงกลาง
    if(el(x,y,8,9,3.4,3.4)||el(x,y,38,9,3.4,3.4)) col=[120,30,20];                                      // ในหู
    // ลายพาดหน้าผาก/แก้ม
    if((x===23&&y>=7&&y<=15)||((x===19||x===27)&&y>=9&&y<=13)||((x===16||x===30)&&y>=11&&y<=13)) col=[96,16,10];
    if((y===22||y===26)&&((x>=2&&x<=10)||(x>=36&&x<=44))) col=[96,16,10];
    if((y===30)&&((x>=3&&x<=9)||(x>=37&&x<=43))) col=[96,16,10];
    if(mouth(x,y)) col=y>34?[170,30,20]:[60,6,8];                                                       // ปากอ้า
    if(el(x,y,23,22.5,2.6,1.7)) col=[255,120,110];                                                       // จมูก
    if(edge) col=[88,14,8];
    c.fillStyle=`rgb(${col[0]},${col[1]},${col[2]})`; c.fillRect(x,y,1,1); }
  // ตา (เหลืองเขม็ง) + คิ้วขมวด
  const eye=(cx)=>{ c.fillStyle='rgb(255,250,170)'; c.fillRect(cx-3,16,6,3); c.fillRect(cx-2,15,4,1); c.fillStyle='#240404'; c.fillRect(cx-0.5|0,15,1,4); };
  eye(15); eye(31); c.fillStyle='rgb(96,16,10)'; for(let k=0;k<8;k++){ c.fillRect(9+k,12+(k>>1),1,2); c.fillRect(36-k,12+(k>>1),1,2); }
  // เขี้ยว
  c.fillStyle='rgb(255,252,235)'; for(let k=0;k<6;k++){ c.fillRect(15+(k>>1),27+k,3-(k>>1),1); c.fillRect(28-(k>>1),27+k,3-(k>>1),1); }
  for(let k=0;k<4;k++){ c.fillRect(19+(k>>1),38-k,2-(k>>2),1); c.fillRect(25-(k>>1),38-k,2-(k>>2),1); }
  return _tg=cv; }
// ---------- ช้างวิญญาณ (หันขวา, 2 เฟสก้าวเดิน) ----------
const _el={};
function genEle(ph){ if(_el[ph]) return _el[ph]; const w=64,h=44, cv=mk(w,h), c=cv.getContext('2d');
  const el=(x,y,cx,cy,rx,ry)=>((x-cx)/rx)**2+((y-cy)/ry)**2<=1;
  const TR=[[53,21,3.6],[56,26,3.3],[58,31,3],[59,35,2.6],[60,38,2.3],[62,37,2.1]];
  const leg=(x,y)=>{ for(let i=0;i<4;i++){ const lx=[13,21,36,44][i], up=((i+ph)%2===0), bot=up?37:42, off=up?2:0; if(x>=lx+off&&x<lx+off+6&&y>=26&&y<=bot) return true; } return false; };
  const trunk=(x,y)=>TR.some(p=>(x-p[0])**2+(y-p[1])**2<=p[2]*p[2]);
  const body=(x,y)=>el(x,y,28,19,21,12.5)||el(x,y,48,18,9,9.5)||trunk(x,y)||leg(x,y)||(Math.abs(x-(8-(y-14)*0.35))<=0.9&&y>=14&&y<=26);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){ if(x<0||!body(x,y)) continue;
    const edge=!(body(x-1,y)&&body(x+1,y)&&body(x,y-1)&&body(x,y+1)); let col=y<16?GOLD[2]:(y<26?GOLD[3]:GOLD[4]);
    if(((x*7+y*13)%11)===0) col=GOLD[1];                                                                // ลายเปลวในลำตัว
    if(el(x,y,41,17,5.2,7.5)) col=GOLD[4];                                                              // หู
    if(leg(x,y)&&y>=26&&!el(x,y,28,19,21,12.5)) col=GOLD[4];
    if(edge) col=GOLD[5]; c.fillStyle=`rgb(${col[0]},${col[1]},${col[2]})`; c.fillRect(x,y,1,1); }
  c.fillStyle='rgb(255,250,225)'; [[54,22],[55,23],[57,24],[59,24],[60,23]].forEach(p=>c.fillRect(p[0],p[1],1,1));  // งา
  c.fillStyle='rgb(255,250,225)'; c.fillRect(50,24,1,1); c.fillRect(51,25,2,1); c.fillRect(53,26,2,1);
  c.fillStyle='#1c0c04'; c.fillRect(50,15,2,2);                                                          // ตา
  return _el[ph]=cv; }
// ---------- จันทร์เสี้ยว ----------
const _mn={};
function genMoon(R){ if(_mn[R]) return _mn[R]; const s=R*2+3, cv=mk(s,s), c=cv.getContext('2d'), o=R+1;
  for(let y=0;y<s;y++)for(let x=0;x<s;x++){ const px=x-o, py=y-o; const d=R-Math.hypot(px,py), e=Math.hypot(px+R*0.4,py)-R*0.93; if(d<0||e<0) continue;
    const dep=Math.min(d,e), k=dep<0.9?0:(dep<2.2?1:(dep<3.8?2:(dep<5.8?3:4)));
    const col=(k===0)?[255,255,245]:((k===1)?FIRE[1]:((k===2)?FIRE[2]:((k===3)?FIRE[3]:FIRE[4]))); c.fillStyle=`rgb(${col[0]},${col[1]},${col[2]})`; c.fillRect(x,y,1,1); }
  return _mn[R]=cv; }

export class MuayNewSkillVfx {
  constructor(skill='tiger', seed=5, opts){ const o=opts||{}; this.TX=o.targetX!=null?CX+o.targetX:DTX; this.TY=o.targetY!=null?FY-o.targetY:DTY; this.W=CX+(o.reach!=null?o.reach:W-CX); if(this.W<this.TX+30) this.W=this.TX+30;
    this.hostScreenFx=!!o.hostScreenFx; this.skill=skill; this.seed=seed; this.running=false; this.shake={x:0,y:0}; this.offset={x:0,y:0}; this.reset(); }
  _veil(ctx,rgb,a){ if(this.hostScreenFx||a<=0.004) return; const cx=CX, cy=FY-34, R=54; const g=ctx.createRadialGradient(cx,cy,0,cx,cy,R); g.addColorStop(0,`rgba(${rgb},${a})`); g.addColorStop(0.6,`rgba(${rgb},${a*0.55})`); g.addColorStop(1,`rgba(${rgb},0)`); ctx.fillStyle=g; ctx.fillRect(cx-R,cy-R,2*R,2*R); }
  get screenFx(){ return {flash:Math.min(1,this.flash),flashRGB:({tiger:'255,190,100',elephant:'255,226,150',moon:'255,236,190'})[this.skill],flashMax:0.4,dim:0,dimRGB:'8,10,28',dimMax:0.4}; }
  static get DURATION(){ return DUR; } static get NAMES(){ return NAME; } static get SIZE(){ return {w:W,h:H,cx:CX,sy:SY}; }
  reset(){ this.r=rng(this.seed); this.t=0; this.parts=[]; this.fired={}; this.acc={}; this.flash=0; this.shAmp=0; this.hs=0; this.rings=[]; this.flares=[]; this._edge=null;
    this.claws=[]; this.cracks=null; this.crackT=0; this.cres=[]; this.scars=[]; this.swoosh=[]; this.headT=null; this.ele=null; this.tick=0;
    const dist=Math.max(0,this.TX-(CX-6)-30); this.tA=0.7+clamp(dist/200,0.7,1.2); this.tS=this.tA+0.1;       // ช้าง: เวลาชนเป้า / ไหล่กระแทก
    this.LDt=clamp(this.TX-CX-34,14,150); this.LDe=clamp(this.TX-CX-36,12,170);
    // รอยแยกพื้น (ช้าง)
    const cr=rng(77); this.crackPts=[]; let y=0; for(let x=CX+22;x<=this.W+4;x+=3){ y+=(cr()-.5)*1.8; y=clamp(y,-1,4); this.crackPts.push([x,FY+2+y]); } }
  get duration(){ if(this.skill==='elephant') return this.tS+1.15; if(this.skill==='moon') return Math.max(DUR.moon,1.22+(this.W-(CX-32+KT[2][0]))/320+0.9); if(this.skill==='tiger') return DUR.tiger; return DUR[this.skill]; }
  start(){ this.reset(); this.running=true; this._pose(); }
  get active(){ return this.running; }
  // ชื่อท่า → ให้เกมจับคู่กับเฟรมสไปรต์ท่าใหม่ (TG_A–D, EL_A–D, CR_A–D) · 'A' = ท่ายืนปกติ
  poseKey(){ const t=this.t;
    if(this.skill==='tiger'){ if(t<0.3) return 'TG_A'; if(t<0.62) return 'TG_A'; if(t<0.74) return 'TG_B'; if(t<0.86) return 'TG_A'; if(t<0.98) return 'TG_C'; if(t<1.1) return 'TG_A'; if(t<1.22) return 'TG_B'; if(t<1.32) return 'TG_A'; if(t<1.9) return 'TG_D'; return 'A'; }
    if(this.skill==='elephant'){ if(t<0.5) return 'EL_A'; if(t<0.8) return 'EL_B'; if(t<this.tS) return 'EL_C'; if(t<this.tS+0.5) return 'EL_D'; return 'A'; }
    if(t<0.3) return 'A'; if(t<0.72) return 'CR_K1'; if(t<1.12) return 'CR_K2'; if(t<1.9) return 'CR_K3'; return 'A'; }
  once(k,tt){ if(this.t>=tt&&!this.fired[k]){ this.fired[k]=1; return true;} return false; }
  rate(k,hz,dt,fn){ this.acc[k]=(this.acc[k]||0)+hz*dt; while(this.acc[k]>=1){ this.acc[k]-=1; fn(); } }
  // ----- ท่าทางตัวละครตามเวลา -----
  _pose(){ const t=this.t, o=this.offset; o.x=0; o.y=0;
    if(this.skill==='tiger'){ const LD=this.LDt;
      if(t<0.3) o.x=-3*eo(t/0.3); else if(t<0.55) o.x=lerp(-3,LD,eo((t-0.3)/0.25)); else if(t<1.5) o.x=LD; else if(t<1.95) o.x=LD*(1-eo((t-1.5)/0.45));
      for(const ts of [0.62,0.86,1.1]){ const a=t-ts; if(a>0&&a<0.1) o.x+=3*(1-a/0.1); } }
    else if(this.skill==='elephant'){ const LD=this.LDe;
      if(t<0.5) o.x=-2*eo(t/0.5); else if(t<0.8) o.x=lerp(-2,0,(t-0.5)/0.3); else if(t<this.tS) o.x=LD*(((t-0.8)/(this.tS-0.8))<0.5?2*((t-0.8)/(this.tS-0.8))**2:1-2*(1-(t-0.8)/(this.tS-0.8))**2); else if(t<this.tS+0.5) o.x=LD; else if(t<this.tS+0.95) o.x=LD*(1-eo((t-this.tS-0.5)/0.45)); }
    else { if(t<0.3) o.x=-3*eo(t/0.3); else if(t<0.72) o.x=2; else if(t<1.12) o.x=2; else if(t<1.9) o.x=3; } }
  // ----- อนุภาค -----
  puff(x,y,vx,vy,r,life,g=-30,k='f',c=0){ this.parts.push({x,y,vx,vy,r,life,age:0,g,k,c}); }
  burst(x,y,n,sp,r0=3,r1=6,up=0,life=0.6,c=0){ const R=this.r; for(let i=0;i<n;i++){ const a=R()*6.2832, s=sp*(0.25+R()*0.85); this.puff(x+(R()-.5)*4+Math.cos(a)*s*0.05,y+(R()-.5)*4+(Math.sin(a)*s*0.85-up)*0.05,Math.cos(a)*s,Math.sin(a)*s*0.85-up,r0+R()*(r1-r0),life*(0.6+R()*0.8),-20,'f',c); } }
  sparks(x,y,n,sp,up=20,c=0){ const R=this.r; for(let i=0;i<n;i++){ const a=R()*6.2832, s=sp*(0.3+R()*0.9); this.parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-up,g:200,age:0,life:0.35+R()*0.5,k:'s',r:1,c}); } }
  debris(x,n,sp){ const R=this.r; for(let i=0;i<n;i++) this.parts.push({x:x+(R()-.5)*26,y:FY-2-R()*14,vx:(R()-.5)*sp,vy:-(40+R()*80),g:260,age:0,life:0.9+R()*0.5,k:'d',r:R()<0.4?2:1}); }
  ring(x,y,rad,rad2,sq,life,th=2,a=1,c=0){ this.rings.push({x,y,rad,rad2,sq,life,age:0,th,a,c}); }
  pillar(x,hz,dt,h=50,w=6,c=0){ const R=this.r; this.rate('pl'+x,hz,dt,()=>{ this.puff(x+(R()-.5)*w*2,FY-2-R()*h*0.25,(R()-.5)*14,-(70+R()*70)*(h/50),w*0.55+R()*w*0.5,0.4+R()*0.35,-60,'f',c); }); }
  aura(dt,hz,ox,oy,spd=26,c=0){ const E=this._edge; if(!E||!E.length) return; const R=this.r; this.rate('aura',hz,dt,()=>{ const e=E[(R()*E.length)|0]; this.puff(CX-32+ox+e[0]+(R()-.5),SY+oy+e[1],(R()-.5)*8,-(spd*0.5+R()*spd),1.3+R()*1.6,0.45+R()*0.4,-30,'f',c); }); }
  _hit(x,y,big,c=0){ this.burst(x,y,big?18:10,big?75:55,2.5,big?5:4,10,0.4,c); this.sparks(x,y,big?20:10,big?125:90,20,c); this.flares.push({x,y,life:big?0.22:0.14,age:0,L:big?24:15,c}); this.shAmp=Math.max(this.shAmp,big?2.4:1.1); this.hs=Math.max(this.hs,big?0.05:0.014); }
  update(dt,sprite){
    if(!this.running) return;
    if(sprite&&!this._edge){ const id=sprite.getContext('2d').getImageData(0,0,64,64).data, A=(x,y)=>(x<0||y<0||x>63||y>63)?0:id[(y*64+x)*4+3]; this._edge=[]; for(let y=0;y<64;y++)for(let x=0;x<64;x++) if(A(x,y)>10&&(A(x-1,y)<10||A(x+1,y)<10||A(x,y-1)<10)) this._edge.push([x,y]); }
    let d=dt; if(this.hs>0){ this.hs-=dt; d=dt*0.05; }
    this.t+=d; const t=this.t; this._pose();
    this.flash=Math.max(0,this.flash-dt/0.18); this.shAmp*=Math.pow(0.0008,dt); const sa=this.shAmp; this.shake.x=Math.round((this.r()-.5)*2*sa); this.shake.y=Math.round((this.r()-.5)*2*sa);
    for(const p of this.parts){ p.age+=d; p.x+=p.vx*d; p.y+=p.vy*d; p.vy+=p.g*d; if(p.k==='d'&&p.y>FY-1&&p.vy>0){ p.y=FY-1; p.vy*=-0.35; p.vx*=0.6; } }
    this.parts=this.parts.filter(p=>p.age<p.life); for(const r of this.rings) r.age+=d; this.rings=this.rings.filter(r=>r.age<r.life);
    this.flares=this.flares.filter(f=>(f.age+=d)<f.life); this.swoosh=this.swoosh.filter(s=>(s.age+=d)<s.life);
    ({tiger:this._uTiger,elephant:this._uEle,moon:this._uMoon})[this.skill].call(this,dt,d,t);
    if(this.t>=this.duration) { this.running=false; this.offset.x=this.offset.y=0; this.shake.x=this.shake.y=0; }
  }
  // ===== เสือโคร่งฉีกฟ้า =====
  _uTiger(dt,d,t){ const R=this.r, ox=this.offset.x, HEADY=Math.max(34,this.TY-30), SW=[0.62,0.86,1.1];
    if(t<0.3){ const q=t/0.3; this.rate('br',50*q+10,d,()=>{ this.puff(CX+10+ox,SY+20,8+R()*16,-(4+R()*10),1.5+R()*2,0.5+R()*0.3,-6,'m'); });
      this.rate('gt',140*q,d,()=>{ const an=R()*6.2832, dd=14+R()*10; this.parts.push({x:CX+8+ox+Math.cos(an)*dd,y:SY+33+Math.sin(an)*dd*0.8,vx:-Math.cos(an)*dd*4,vy:-Math.sin(an)*dd*3,g:0,age:0,life:0.25,k:'f',r:1.3+R()*1.7,c:0}); });
      this.aura(d,40*q,ox,0,22); }
    if(this.once('go',0.3)){ this.ring(CX,FY,3,38,0.3,0.4,2); this.burst(CX-2,FY-3,28,80,2,4,6,0.5); this.debris(CX,6,80); }
    if(t>0.3&&t<0.58){ this.rate('dt',320,d,()=>{ this.puff(CX-4+ox-R()*10,SY+14+R()*40,-(40+R()*70),(R()-.5)*20,2.5+R()*2.5,0.25+R()*0.2,-10); }); this.rate('dg',220,d,()=>{ this.puff(CX-8+ox-R()*20,FY-2,(R()-.5)*10,-(8+R()*26),2+R()*2.4,0.7+R()*0.5,-12); }); }
    if(t>0.5&&t<1.45) this.aura(d,70,ox,0,30);
    for(let i=0;i<3;i++){ if(this.once('sw'+i,SW[i])){ const dir=i===1?-1:1, x=this.TX, y=this.TY; this.claws.push({x,y,dir,t0:SW[i],big:i===2});
        this.swoosh.push({x:CX+ox+16,y:SY+30,rad:22,a0:dir>0?-1.3:1.3,a1:dir>0?1.0:-1.0,age:0,life:0.16,th:3,c:0});
        this._hit(x,y,i===2); this.shAmp=Math.max(this.shAmp,i===2?4:2); this.hs=Math.max(this.hs,i===2?0.07:0.03);
        this.burst(x,y,i===2?36:20,i===2?110:80,2,i===2?5:4,10,0.5); this.sparks(x+dir*6,y,i===2?44:24,i===2?170:130,25); this.flash=Math.max(this.flash,i===2?0.8:0.4); if(i===2) this.ring(x,y,3,30,1.0,0.3,2);
        if(i===2){ this.ring(x,FY,3,70,0.28,0.5,3); this.debris(x,10,120); } } }
    if(t>0.6&&t<1.38) for(const c of this.claws){ const age=t-c.t0; if(age<0.12) this.rate('cl'+c.t0,260,d,()=>{ const q=R(); this.puff(c.x+c.dir*(-14+q*30)+(R()-.5)*8,c.y+(-18+q*36)+(R()-.5)*6,(R()-.5)*40,-(R()*30),2+R()*2.5,0.3+R()*0.25,-14); }); }
    if(this.once('roar',1.36)){ this.headT=1.36; this.flash=1.15; this.hs=0.09; this.shAmp=6.5; const hx=this.TX, hy=HEADY;
      this.ring(hx,hy,4,70,0.85,0.45,3); this.ring(hx,hy,2,110,0.85,0.7,2); this.ring(hx,FY,4,Math.min(170,this.W-this.TX+40),0.28,0.7,3); this.ring(hx,FY,2,60,0.28,0.55,2);
      this.burst(hx,hy,70,120,3,6,10,0.8); this.sparks(hx,hy+8,60,190,30); this.debris(hx,16,150); this.flares.push({x:hx,y:hy+6,life:0.4,age:0,L:52,c:0,x2:true});
      // คลื่นคำรามวิ่งไปตามพื้นสุดระยะ
      this.roarWave=1.36; }
    if(this.headT!==null){ const age=t-this.headT; if(age<0.6){ this.rate('hf',160*(1-age/0.6)+20,d,()=>{ const an=R()*6.2832; this.puff(this.TX+Math.cos(an)*22,HEADY+Math.sin(an)*18,(R()-.5)*20,-(25+R()*45),2+R()*3,0.4+R()*0.3,-30); });
        this.rate('mf',90,d,()=>{ this.puff(this.TX+6+R()*8,HEADY+9+R()*4,20+R()*70,(R()-.5)*30,2+R()*2.5,0.35+R()*0.2,-12); }); } }
    if(this.roarWave!==undefined){ const age=t-this.roarWave; if(age<0.5){ const x=this.TX+age*420; if(x<this.W) this.rate('rw',300,d,()=>{ this.puff(x+R()*6,FY-2-R()*10,(R()-.5)*10,-(14+R()*30),2+R()*2.5,0.4+R()*0.3,-18); }); } }
    if(t>1.4&&t<1.9) this.pillar(this.TX+4,200*clamp(1-(t-1.4)/0.5),d,44,7);
    if(t>1.5&&t<1.95) this.aura(d,40,ox,0,22);
  }
  // ===== ช้างสารพิฆาต =====
  _eleX(t){ const X0=CX-6, XH=Math.max(X0+10,this.TX-34), tA=this.tA; if(t<0.7) return X0;
    if(t<=tA){ const q=(t-0.7)/(tA-0.7); return lerp(X0,XH,Math.pow(q,1.55)); }
    const vel=(XH-X0)*1.55/(tA-0.7); return XH+vel*(t-tA)*0.55; }
  _uEle(dt,d,t){ const R=this.r, ox=this.offset.x, SX=CX+22, tA=this.tA, tS=this.tS;
    if(t<0.5){ const q=t/0.5; this.shAmp=Math.max(this.shAmp,q*1.8);
      this.rate('dv',70*q+10,d,()=>{ const an=R()*6.2832, rad=lerp(26,6,q)+R()*5; this.puff(CX+Math.cos(an)*rad,FY-1+Math.sin(an)*5,-Math.sin(an)*16,-(22+R()*34),1.6+R()*2,0.45+R()*0.3,-22,'f',G); });
      this.rate('kn',130*q,d,()=>{ const an=R()*6.2832, dd=18+R()*10; this.parts.push({x:SX+Math.cos(an)*dd,y:FY-6+Math.sin(an)*dd*0.5,vx:-Math.cos(an)*dd*3.8,vy:-Math.sin(an)*dd*2.2,g:0,age:0,life:0.26,k:'f',r:1.4+R()*1.8,c:G}); });
      this.aura(d,30+q*50,ox,0,26,G); }
    if(this.once('stomp',0.5)){ this.flash=0.9; this.hs=0.07; this.shAmp=6; this.crackT=0.5; this.ring(SX,FY,3,56,0.3,0.5,3,1,G); this.ring(SX,FY,2,36,0.3,0.4,2,1,G); this.ring(SX,FY-6,3,34,0.7,0.3,2,1,G);
      this.burst(SX,FY-4,56,100,3,6,12,0.8,G); this.sparks(SX,FY-2,50,170,40,G); this.debris(SX,18,150); this.flares.push({x:SX,y:FY-3,life:0.3,age:0,L:34,c:G}); }
    // ปลายรอยแยกวิ่งออกไป
    if(t>0.5){ const front=(t-0.5)*(t<this.tA+0.3?470:470); const fx=SX+front; if(fx<this.W+10) this.rate('cf',200,d,()=>{ this.puff(fx-R()*8,FY-1,(R()-.5)*14,-(25+R()*55),2+R()*2.5,0.4+R()*0.3,-60,'f',R()<0.4?G:0); if(R()<0.5) this.parts.push({x:fx,y:FY,vx:(R()-.5)*60,vy:-(50+R()*80),g:260,age:0,life:0.7+R()*0.4,k:'d',r:R()<0.4?2:1}); }); }
    // ช้างวิญญาณวิ่ง
    if(t>=0.7&&t<=tA+0.36){ const ex=this._eleX(t), ph=Math.floor((t-0.7)/0.1)%2, fade=t>tA?clamp(1-(t-tA)/0.36):1, vis=clamp((t-0.7)/0.12);
      this.ele={x:ex,ph,a:fade*vis};
      if(this.tick!==ph+10){ this.tick=ph+10; if(t<=tA){ this.ring(ex+4,FY,2,16,0.3,0.25,1,0.9,G); this.shAmp=Math.max(this.shAmp,1.3); this.burst(ex-10,FY-3,5,35,2,4,6,0.35,G); } }
      if(t<=tA){ this.rate('et',260,d,()=>{ this.puff(ex-22-R()*14,FY-8-R()*26,-(40+R()*60),(R()-.5)*20,2+R()*3,0.3+R()*0.25,-10,'f',R()<0.5?G:0); });
        this.rate('ef',140,d,()=>{ this.puff(ex+22+R()*20,FY-6-R()*10,-(10+R()*30),-(10+R()*30),1.5+R()*2,0.3+R()*0.2,-20,'f',G); });
        this.rate('eg',180,d,()=>{ this.puff(ex-18+R()*40,FY-1,(R()-.5)*8,-(6+R()*18),2+R()*2.5,0.7+R()*0.5,-14,'f',G); }); }
      else this.rate('ed',240,d,()=>{ this.puff(ex+(R()-.5)*50,FY-8-R()*34,(R()-.5)*50,-(20+R()*70),2+R()*3.5,0.4+R()*0.35,-30,'f',G); }); } else this.ele=null;
    if(this.once('eh',tA)){ const x=this.TX, y=this.TY; this._hit(x,y,true,G); this.flash=Math.max(this.flash,0.6); this.hs=Math.max(this.hs,0.05); this.shAmp=Math.max(this.shAmp,4); this.ring(x,FY,3,46,0.3,0.45,2,1,G); this.burst(x,y,36,100,3,6,12,0.6,G); this.sparks(x,y,36,150,30,G); }
    if(this.once('fin',tS)){ const x=this.TX+6, y=this.TY+2; this.flash=1.3; this.hs=0.12; this.shAmp=8.5; this.finT=tS;
      this.ring(x,FY,4,92,0.28,0.75,3,1,G); this.ring(x,FY,2,60,0.28,0.55,3,1,G); this.ring(x,y,3,50,1,0.4,2,1,G); this.ring(x,FY,3,48,0.28,0.4,2);
      this.burst(x,y,95,140,3,7,20,1.0,G); this.burst(x,y,40,90,3,6,14,0.7,0); this.sparks(x,y,80,230,45,G); this.debris(x,28,190);
      this.flares.push({x,y,life:0.4,age:0,L:48,c:G,x2:true}); this.flares.push({x:x-6,y:y+6,life:0.3,age:0,L:30,c:0});
      const cr=rng(31); this.cracks=[]; for(let k=0;k<10;k++){ let a=-0.5+k*0.24+(cr()-.5)*0.1, px=x,py=FY-2; const pts=[[px,py]]; const L=14+cr()*34; for(let s=0;s<L;s+=3){ px+=Math.cos(a)*3*(k<5?-1:1)*(k===5?0.2:1); a+=(cr()-.5)*0.5; py+=Math.sin(a*0.5)*1+(cr()-.5)*1.2; pts.push([px,py]); } this.cracks.push(pts); } }
    if(t>tS&&t<tS+0.65){ const k=clamp(1-(t-tS)/0.65); this.pillar(this.TX-12,330*k,d,54,8,G); this.pillar(this.TX+6,380*k,d,66,9,G); this.pillar(this.TX+24,300*k,d,48,7,G); }
    if(t>tS+0.1&&t<tS+1.0) this.rate('smk',50,d,()=>{ this.puff(this.TX+6+(R()-.5)*40,FY-4,(R()-.5)*14,-(10+R()*20),3+R()*4,0.9+R()*0.5,-4,'m'); });
    if(t>tS+0.4&&t<tS+0.85) this.aura(d,40,ox,0,20,G);
  }
  // ===== จันทร์เสี้ยวเพลิง =====
  _uMoon(dt,d,t){ const R=this.r, ox=this.offset.x, oy=this.offset.y;
    if(t<0.3){ const q=t/0.3; this.rate('mg',140*q,d,()=>{ const an=R()*6.2832, dd=16+R()*10; this.parts.push({x:CX+Math.cos(an)*dd,y:FY-6+Math.sin(an)*dd*0.4,vx:-Math.cos(an)*dd*3.4,vy:-Math.sin(an)*dd*1.6,g:0,age:0,life:0.26,k:'f',r:1.4+R()*1.8,c:G}); }); this.aura(d,30+q*40,ox,oy,22); }
    const KS=[[0.38,0,0],[0.78,1,0],[1.2,2,1]];   // [เวลาปล่อย, ลำดับ, สูง?]
    for(const [tk,i,hi] of KS){ if(this.once('k'+i,tk)){ const sx=CX-32+KT[i][0]+ox, sy=SY+KT[i][1]+oy, R0=[11,13,20][i], sp=[270,290,320][i];
        const tt=(this.TX-sx)/sp, vy=hi?(this.TY-sy)/Math.max(0.08,tt):((i===1?-8:6));
        this.cres.push({x:sx,y:sy,vx:sp,vy:hi?vy:0,R:R0,i,hit:false,born:tk});
        this.swoosh.push({x:CX+ox+4,y:(hi?SY+34:SY+32)+oy,rad:hi?28:24,a0:hi?-1.55:-1.1,a1:hi?0.7:1.1,age:0,life:0.2,th:hi?4:3,c:0});
        this.ring(sx,sy,2,hi?30:20,0.9,0.25,2); this.burst(sx,sy,hi?34:18,hi?100:70,2,hi?5:4,6,0.4); this.sparks(sx,sy,hi?30:14,hi?130:100,20); this.flares.push({x:sx,y:sy,life:0.18,age:0,L:hi?26:16,c:0});
        this.shAmp=Math.max(this.shAmp,hi?3.5:1.8); this.hs=Math.max(this.hs,hi?0.05:0.02); this.flash=Math.max(this.flash,hi?0.55:0.25); } }
    if(this.once('land',1.5)){ this.ring(CX+ox,FY,3,40,0.3,0.45,2,1,G); this.burst(CX+ox,FY-3,24,70,2,4,6,0.5); this.debris(CX+ox,8,90); this.shAmp=Math.max(this.shAmp,2); }
    if(t>0.3&&t<1.5) this.aura(d,50,ox,oy,28);
    if(t>0.3&&t<1.5) this.rate('mdt',100,d,()=>{ this.puff(CX-10+ox+R()*20,FY-2,(R()-.5)*10,-(6+R()*16),2+R()*2,0.6+R()*0.4,-12); });
    for(const c of this.cres){ c.x+=c.vx*d; c.y+=c.vy*d;
      this.rate('cr'+c.i,260,d,()=>{ this.puff(c.x-c.R*0.4-R()*6,c.y+(R()-.5)*c.R*1.7,-(30+R()*50),(R()-.5)*18,1.8+R()*2.4,0.25+R()*0.2,-10,'f',R()<0.3?G:0); });
      if(!c.hit&&c.x>=this.TX){ c.hit=true; const big=c.i===2, y=this.TY, x=this.TX; this._hit(x,y,big); this.burst(x,y,big?60:24,big?110:70,2,big?6:4,12,0.5); this.sparks(x,y,big?60:22,big?190:120,30);
        this.scars.push({x,age:0,R:big?16:9,big}); this.ring(x,FY,2,big?60:34,0.28,0.45,big?3:2);
        if(big){ this.flash=1.1; this.hs=0.1; this.shAmp=7; this.ring(x,y,3,44,1,0.38,2); this.ring(x,FY,4,86,0.28,0.65,3); this.ring(x,FY,2,52,0.28,0.5,2,1,G); this.debris(x,20,160); this.flares.push({x,y,life:0.34,age:0,L:44,c:0,x2:true}); this.bigHit=t; } } }
    this.cres=this.cres.filter(c=>c.x<this.W+c.R*2); for(const s of this.scars) s.age+=d;
    if(this.bigHit!==undefined&&t>this.bigHit&&t<this.bigHit+0.6) this.pillar(this.TX+4,320*clamp(1-(t-this.bigHit)/0.6),d,56,8);
    if(this.bigHit!==undefined&&t>this.bigHit+0.1&&t<this.bigHit+1.0) this.rate('smk',44,d,()=>{ this.puff(this.TX+(R()-.5)*30,FY-4,(R()-.5)*14,-(10+R()*20),3+R()*4,0.9+R()*0.5,-4,'m'); });
    if(t>1.5&&t<2.1) this.aura(d,36,ox,oy,18);
  }
  // ===== วาด =====
  _px(ctx,x,y,i,a){ ctx.fillStyle=fs(i,a); ctx.fillRect(Math.round(x),Math.round(y),1,1); }
  _disc(ctx,x,y,r,q,a,c=0){ x=Math.round(x); y=Math.round(y); const Rr=Math.ceil(r); for(let dy=-Rr;dy<=Rr;dy++)for(let dx=-Rr;dx<=Rr;dx++){ const dd=Math.sqrt(dx*dx+dy*dy); if(dd>r) continue; const tt=clamp(q*0.9+dd/r*0.5); ctx.fillStyle=fs(c+1+((tt*4.4)|0),a); ctx.fillRect(x+dx,y+dy,1,1); } }
  _line(ctx,x0,y0,x1,y1,i,a){ const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0))|0; for(let k=0;k<=n;k++){ const q=n?k/n:0; this._px(ctx,x0+(x1-x0)*q,y0+(y1-y0)*q,i,a); } }
  _ghost(ctx,sprite,dx,dy,al,col,flip,stripe){ if(!this._tint){ this._tint=mk(64,64); }
    const tc=this._tint.getContext('2d'); tc.globalCompositeOperation='source-over'; tc.clearRect(0,0,64,64); tc.drawImage(sprite,0,0); tc.globalCompositeOperation='source-in'; tc.fillStyle=col; tc.fillRect(0,0,64,64);
    if(stripe){ tc.globalCompositeOperation='source-atop'; tc.fillStyle='rgba(60,10,4,0.75)'; for(let k=-64;k<64;k+=7) { tc.beginPath(); tc.moveTo(k,0); tc.lineTo(k+3,0); tc.lineTo(k+3+22,64); tc.lineTo(k+22,64); tc.fill(); } }
    ctx.save(); ctx.globalAlpha=al; if(flip){ ctx.translate(Math.round(CX+dx),0); ctx.scale(-1,1); ctx.drawImage(this._tint,-32,Math.round(SY+dy)); } else ctx.drawImage(this._tint,Math.round(CX-32+dx),Math.round(SY+dy)); ctx.restore(); }
  drawBack(ctx,sprite){
    if(!this.running) return; const t=this.t;
    const circle=(rad,a,spin,ticks,c)=>{ for(let i=0;i<ticks*3;i++){ if(i%3===2) continue; const an=i/(ticks*3)*6.2832+spin; this._px(ctx,CX+Math.cos(an)*rad,FY+Math.sin(an)*rad*0.3,c+(i%6<3?1:2),a); } for(let i=0;i<ticks;i++){ const an=i/ticks*6.2832+spin, cc=Math.cos(an), s=Math.sin(an)*0.3; this._line(ctx,CX+cc*(rad-3),FY+s*(rad-3),CX+cc*(rad+3),FY+s*(rad+3),c+1,a*0.9); } };
    if(this.skill==='tiger'){
      if(t<0.62){ const a=clamp(t/0.15)*(t>0.5?clamp(1-(t-0.5)/0.12):1); for(let k=0;k<9;k++){ const x=CX-22+k*5.5, h=5+((k*7)%4); this._line(ctx,x,FY+5,x+h,FY-3,k%2?3:2,a*0.9); this._line(ctx,x+1,FY+5,x+h+1,FY-3,k%2?4:3,a*0.6); } circle(22,a*0.5,t*2,12,0); }
      if(t>0.3&&t<0.8) for(let n=1;n<=7;n++){ const tt=t-n*0.03; if(tt<0.3) continue; const ox=tt<0.55?lerp(-3,this.LDt,eo((tt-0.3)/0.25)):this.LDt; this._ghost(ctx,sprite,ox,0,0.5*(1-n/8),n%2?'rgb(255,150,40)':'rgb(255,100,24)',false,true); }
      if(t>1.5&&t<2.0) this._ghost(ctx,sprite,this.offset.x,0,0.25*(1-(t-1.5)/0.5),'rgb(255,140,30)',false,true); }
    if(this.skill==='elephant'){
      if(t<0.9){ const q=clamp(t/0.5), a=Math.min(1,q*1.2)*(t>0.5?clamp(1-(t-0.5)/0.4):1); circle(26*q+4,a,t*1.4,16,G); circle(15*q+2,a*0.9,-t*2.0,10,G); circle(34*q,a*0.5,t,20,0); }
      if(t>0.8&&t<this.tS+0.1){ const L=this.LDe; for(let n=1;n<=6;n++){ const tt=t-n*0.035; if(tt<0.8) continue; const f=clamp((tt-0.8)/(this.tS-0.8)), ox=L*(f<0.5?2*f*f:1-2*(1-f)**2); this._ghost(ctx,sprite,ox,0,0.45*(1-n/7),n%2?'rgb(255,214,90)':'rgb(238,164,36)'); } }
      // รอยแยกบนพื้น
      if(this.crackT){ const age=t-this.crackT, n=Math.min(this.crackPts.length-1,Math.floor(age*470/3)), cool=clamp((age-0.4)/1.6);
        for(let i=0;i<n;i++){ const a=this.crackPts[i], b=this.crackPts[i+1]; this._line(ctx,a[0],a[1]+1,b[0],b[1]+1,5,0.9*(1-cool*0.4)); this._line(ctx,a[0],a[1],b[0],b[1],cool<0.3?1:(cool<0.6?2:3),1-cool*0.6);
          if(i%11===3){ const L=4+((i*5)%6); this._line(ctx,a[0],a[1],a[0]+((i%2)?L:-L)*0.6,a[1]+L*0.5,cool<0.5?2:3,0.8*(1-cool*0.6)); } } }
      if(this.cracks){ const age=t-this.finT, grow=clamp(age/0.22), cool=clamp(age/1.2);
        for(const pts of this.cracks){ const n=Math.max(1,(pts.length*grow)|0); for(let i=0;i<n-1;i++){ const a=pts[i],b=pts[i+1]; this._line(ctx,a[0],a[1]+1,b[0],b[1]+1,5,clamp(1-cool*0.4)*0.9); this._line(ctx,a[0],a[1],b[0],b[1],cool<0.5?(cool<0.25?1:2):3,1-cool*0.7); } } } }
    if(this.skill==='moon'){
      // พระจันทร์เรืองบนฟ้า (ไล่เฉดเป็นวงกลม จางสนิทก่อนขอบ — ไม่เกิดกรอบ)
      const a=clamp(t/0.4)*clamp((2.4-t)/0.6)*0.5; if(a>0.01){ ctx.save(); ctx.globalCompositeOperation='lighter'; const mx=CX+34, my=22, g=ctx.createRadialGradient(mx,my,0,mx,my,30); g.addColorStop(0,`rgba(255,248,215,${a*1.4})`); g.addColorStop(0.3,`rgba(255,200,90,${a*0.7})`); g.addColorStop(1,'rgba(255,170,60,0)'); ctx.fillStyle=g; ctx.fillRect(mx-30,my-30,60,60); ctx.restore(); }
      if(t<0.7){ const q=clamp(t/0.3), aa=Math.min(1,q*1.3)*(t>0.38?clamp(1-(t-0.38)/0.3):1); circle(24*(1-q*0.4)+4,aa,t*3,12,G); circle(14,aa*0.8,-t*3,8,0); }
      for(const [tk,flip] of [[0.3,false],[0.7,true],[1.1,false]]){ if(t>tk&&t<tk+0.42) for(let n=1;n<=3;n++){ const tt=t-n*0.035; if(tt<tk) continue; this._ghost(ctx,sprite,this.offset.x-n*3,this.offset.y,0.4*(1-n/4),n%2?'rgb(255,226,150)':'rgb(255,170,60)',(n+Math.floor(t*14))%2===0); } }
      // รอยไหม้โค้งบนพื้น
      for(const s of this.scars){ const k=clamp(s.age/1.4), a=(1-k*0.85); for(let j=0;j<(s.big?3:1);j++){ const rx=s.R+j*6, ry=3+j; for(let u=-1.15;u<=1.15;u+=0.07){ const x=s.x-4+Math.cos(u)*rx*0.7-j*3, y=FY+1+Math.sin(u)*ry; this._px(ctx,x,y+1,5,a*0.8); this._px(ctx,x,y,k<0.3?1:(k<0.6?2:3),a); } } } }
  }
  draw(ctx,sprite){
    if(!this.running) return; const t=this.t;
    for(const p of this.parts){ if(p.k!=='m') continue; const q=p.age/p.life, r=p.r*(1+q*0.8); ctx.fillStyle=`rgba(45,28,30,${0.5*(1-q)})`; ctx.fillRect(Math.round(p.x-r),Math.round(p.y-r*0.7),Math.round(r*2),Math.round(r*1.4)); }
    for(const rg of this.rings){ const q=rg.age/rg.life, rad=rg.rad+(rg.rad2-rg.rad)*eo(q), a=(1-q)*rg.a*clamp(q*7), c=rg.c||0; for(let th=0;th<rg.th;th++){ const rr=rad-th, n=Math.max(24,Math.round(rr*2.4)); for(let i=0;i<n;i++){ const an=i/n*6.2832; this._px(ctx,rg.x+Math.cos(an)*rr,rg.y+Math.sin(an)*rr*rg.sq,c+(th===0?(q<0.4?0:2):(q<0.5?3:4)),a*(th===0?1:0.8)); } } }
    // ช้างวิญญาณ (ตัวทึบ + เรืองบวกสี)
    if(this.ele&&this.ele.a>0.01){ const E=this.ele, im=genEle(E.ph), x=Math.round(E.x-30), y=FY+2-43;
      for(let k=3;k>=1;k--){ ctx.save(); ctx.globalAlpha=0.22*(1-k/4)*E.a; ctx.globalCompositeOperation='lighter'; ctx.drawImage(im,x-k*9,y); ctx.restore(); }
      ctx.save(); ctx.globalAlpha=0.93*E.a; ctx.drawImage(im,x,y); ctx.globalCompositeOperation='lighter'; ctx.globalAlpha=0.38*E.a; ctx.drawImage(im,x,y-1); ctx.restore(); }
    // หัวเสือวิญญาณ
    if(this.headT!==null&&this.skill==='tiger'){ const age=t-this.headT, im=genTiger(), a=clamp(age/0.08)*clamp((0.62-age)/0.22); if(a>0.01){ const jx=Math.round((this.r()-.5)*2*(age<0.3?1.4:0.4)), s=1+0.28*Math.max(0,1-age/0.14), w=Math.round(46*s), h=Math.round(42*s), hy=Math.max(34,this.TY-30);
        ctx.save(); ctx.globalAlpha=0.94*a; ctx.drawImage(im,Math.round(this.TX-w/2)+jx,Math.round(hy-h/2),w,h); ctx.globalCompositeOperation='lighter'; ctx.globalAlpha=0.35*a; ctx.drawImage(im,Math.round(this.TX-w/2)+jx,Math.round(hy-h/2)-1,w,h); ctx.restore(); } }
    ctx.save(); ctx.globalCompositeOperation='lighter';
    const nf=this.parts.reduce((n,p)=>n+(p.k==='f'),0), df=Math.min(1,150/Math.max(1,nf)); for(const p of this.parts){ if(p.k!=='f') continue; const q=p.age/p.life; this._disc(ctx,p.x,p.y,Math.max(0.6,p.r*Math.pow(1-q,0.6)),q,Math.min(1,(1-q)*1.5)*0.6*df,p.c||0); }
    const glow=(x,y,r,a,c1,c2)=>{ const g=ctx.createRadialGradient(x,y,0,x,y,r); g.addColorStop(0,`rgba(${c1||'255,170,60'},${a})`); g.addColorStop(1,`rgba(${c2||'255,70,10'},0)`); ctx.fillStyle=g; ctx.fillRect(x-r,y-r,r*2,r*2); };
    const GL=['255,226,120','230,140,20'];
    // รัศมีที่หัวสกิล
    if(this.skill==='tiger'&&t<0.3) glow(CX+8+this.offset.x,SY+33,10+t*20,0.25+t);
    if(this.skill==='tiger'&&t>0.3&&t<1.45) glow(CX+14+this.offset.x,SY+30,22,0.45);
    if(this.skill==='tiger'&&this.headT!==null&&t-this.headT<0.6){ glow(this.TX,Math.max(34,this.TY-30),46,0.5*clamp(1-(t-this.headT)/0.6)); }
    if(this.skill==='elephant'&&this.ele) glow(this.ele.x,FY-8,40,0.5*this.ele.a,GL[0],GL[1]);
    if(this.skill==='elephant'&&t<0.55) glow(CX+22,FY-4,8+t*30,0.3+t*0.6,GL[0],GL[1]);
    if(this.skill==='moon') for(const c of this.cres){ glow(c.x,c.y,c.R*2.1,0.5); }
    for(const f of this.flares){ const q=f.age/f.life, L=f.L*(0.4+q*0.9), a=(1-q), cc=f.c||0;
      for(let k=0;k<8;k++){ const an=k*0.7854+(f.x2?0.39:0), len=L*(k%2?0.55:1); for(let s=2;s<len;s++){ this._px(ctx,f.x+Math.cos(an)*s,f.y+Math.sin(an)*s*0.9,cc+(s<len*0.5?0:1),a*(1-s/len)); } }
      glow(f.x,f.y,L*0.7,0.8*a,cc?GL[0]:null,cc?GL[1]:null); if(f.x2){ this._line(ctx,f.x-L,f.y+L*0.7,f.x+L,f.y-L*0.7,cc,a); this._line(ctx,f.x-L,f.y-L*0.7,f.x+L,f.y+L*0.7,cc,a); } }
    // จันทร์เสี้ยวไฟ
    for(const c of this.cres){ const im=genMoon(c.R), wob=Math.sin((t-c.born)*40)*0.6;
      for(let k=3;k>=1;k--){ ctx.globalAlpha=0.3*(1-k/4); ctx.drawImage(im,Math.round(c.x-c.R-1-k*(c.R*0.55)),Math.round(c.y-c.R-1-k*c.vy/c.vx*(c.R*0.55))); }
      ctx.globalAlpha=1; ctx.drawImage(im,Math.round(c.x-c.R-1),Math.round(c.y-c.R-1+wob)); ctx.globalAlpha=0.55; ctx.drawImage(im,Math.round(c.x-c.R),Math.round(c.y-c.R-1+wob)); ctx.globalAlpha=1; }
    // รอยตะปบเสือ — เส้นเพลิง 3 เส้นกรีดเฉียง
    for(const c of this.claws){ const age=t-c.t0, grow=clamp(age/0.09), fade=clamp(1-(age-0.14)/0.55); if(fade<=0) continue;
      for(let k=-1;k<=1;k++){ const ox=k*9*c.dir*-1, sx=c.x-c.dir*16+ox*0.6, sy=c.y-20+k*0 , ex=c.x+c.dir*17+ox*0.6, ey=c.y+19+(k*0);
        const hx=lerp(sx,ex,grow), hy=lerp(sy,ey,grow), len=Math.max(Math.abs(hx-sx),Math.abs(hy-sy))|0;
        for(let u=0;u<=len;u++){ const q=len?u/len:0, px=lerp(sx,hx,q)+k*9, py=lerp(sy,hy,q), taper=Math.sin(Math.PI*clamp(q*0.9+0.05)), wd=(c.big?2.4:1.8)*taper+0.6;
          for(let w=-Math.ceil(wd);w<=Math.ceil(wd);w++){ const edge=Math.abs(w)>=wd-0.6; this._px(ctx,px+w*0.8,py+w*0.5,edge?(age<0.1?2:4):(age<0.12?0:(age<0.3?1:2)),(edge?0.7:1)*fade*(0.55+0.45*taper)); } } }
      if(grow<1) glow(lerp(c.x-c.dir*16,c.x+c.dir*17,grow),lerp(c.y-20,c.y+19,grow),12,0.7); }
    // ส่ายประกายคำรามเป็นแฉกยาว
    for(const s of this.swoosh){ const q=s.age/s.life, a=(1-q)*0.95; for(let th=0;th<s.th;th++){ const n=26; for(let i=0;i<=n;i++){ const u=i/n, an=lerp(s.a0,s.a1,u), rr=s.rad-th*1.1+q*5, lead=clamp(1-Math.abs(u-clamp(q*1.4))*3.2); if(lead<=0.05) continue; this._px(ctx,s.x+Math.cos(an)*rr,s.y+Math.sin(an)*rr*0.95,th===0?0:(th===1?2:3),a*lead); } } }
    ctx.restore();
    for(const p of this.parts){ const q=p.age/p.life;
      if(p.k==='s'){ const c=p.c||0; this._px(ctx,p.x,p.y,c+(q<0.4?0:(q<0.7?1:2)),1-q); this._px(ctx,p.x-p.vx*0.02,p.y-p.vy*0.02,c+2,0.7*(1-q)); }
      else if(p.k==='d'){ ctx.fillStyle=`rgba(${q<0.12?'255,170,70':'100,66,44'},${1-q*0.6})`; ctx.fillRect(Math.round(p.x),Math.round(p.y),p.r,p.r); } }
    if(this.skill==='tiger'&&t>0.3&&t<0.58) for(let k=0;k<12;k++){ const y=SY+8+((k*13+t*80)%46), xs=CX-34+this.offset.x-((t*280+k*21)%26); this._line(ctx,xs,y,xs+16+(k%3)*4,y,k%2?2:1,0.6); }
    if(this.skill==='elephant'&&this.ele&&t<this.tA) for(let k=0;k<8;k++){ const y=FY-36+((k*11+t*60)%38), xs=this.ele.x-40-((t*320+k*17)%30); this._line(ctx,xs,y,xs+18+(k%3)*4,y,G+(k%2?2:1),0.55); }
    if(this.flash>0){ ctx.save(); ctx.globalCompositeOperation='lighter'; this._veil(ctx,this.screenFx.flashRGB,0.4*Math.min(1,this.flash)); ctx.restore(); }
  }
}

