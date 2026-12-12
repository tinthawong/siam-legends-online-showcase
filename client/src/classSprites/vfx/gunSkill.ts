// @ts-nocheck — ย้ายมาจากไฟล์เอฟเฟกต์ของผู้ใช้ v3 (gunSkillVfx.js · แก้ระยะจำกัด/กรอบสี่เหลี่ยม) แบบตรงตัว เปลี่ยนแค่รูปแบบโมดูล (IIFE → export) · ไม่ใช้ Phaser: วาดลง Canvas 2D
// GunSkillVfx "จัดเต็ม" — 3 สกิลของคลาสปืน (Canvas 2D พิกเซลอาร์ต 1 หน่วย = 1 พิกเซลเกม)
//   'rapid' ห่ากระสุน (ยิงรัว) · 'snipe' เจาะเกราะ (ชาร์จเล็ง→ลำแสงทะลุ) · 'barrage' กระสุนเพลิงถล่ม (ยิงขึ้นฟ้า ตกเป็นพื้นที่)
//   ออกแบบหันขวา (E) — ทิศซ้ายให้เกมกลับด้านทั้งฉาก
// ผืนผ้าใบ 192x112 · ตัวละคร (เซลล์ 68) วางที่ (CX-34+offset.x, SY+offset.y) · CX=72 เท้า y=88
// ใช้: fx.start(); ทุกเฟรม: fx.update(dt,sprite); ctx.translate(fx.shake.x,fx.shake.y); fx.drawBack(ctx,sprite); วาดตัวละคร; fx.draw(ctx,sprite)

const CX=72, SY=33, FY=88, DTX=CX+76, DTY=66, W=192, H=112;
const FIRE=[[255,255,240],[255,242,150],[255,200,60],[255,140,30],[235,70,22],[150,28,16]];
export const DUR={rapid:2.4,snipe:3.2,barrage:3.4};
export const NAME={rapid:'ห่ากระสุน',snipe:'เจาะเกราะ',barrage:'กระสุนเพลิงถล่ม'};
const MZP={G_A:[52,45],G_A2:[49,47],G_B:[53,45],G_C:[54,45],G_D:[57,40],SN_L:[57,39],SN_A:[57,35],SN_R:[56,43],SN_E:[57,41],BR_L:[24,12],BR_A:[11,12],BR_A2:[11,13],BR_E:[54,49]};
const MUZ={rapid:[CX+22,67],snipe:[CX+22,67],barrage:[CX+20,57]};
function rng(seed){ let a=seed>>>0; return ()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)), eo=q=>1-Math.pow(1-q,3), ei=q=>q*q*q;
const STY=FIRE.map(c=>Array.from({length:9},(_,k)=>`rgba(${c[0]},${c[1]},${c[2]},${k/8})`));
const fs=(i,a)=>STY[Math.max(0,Math.min(5,i))][Math.max(0,Math.min(8,Math.round(a*8)))];

export class GunSkillVfx {
  constructor(skill='rapid', seed=5, opts){ const o=opts||{}; this.TX=o.targetX!=null?CX+o.targetX:DTX; this.TY=o.targetY!=null?FY-o.targetY:DTY; this.W=CX+(o.reach!=null?o.reach:W-CX); this.hostScreenFx=!!o.hostScreenFx; this.skill=skill; this.seed=seed; this.running=false; this.shake={x:0,y:0}; this.offset={x:0,y:0}; this.mx=MUZ[skill][0]; this.my=MUZ[skill][1]; this.reset(); }
  // ฟลัช/มืดทั้งจอ: ค่าเริ่มต้นวาดเป็นวงกลมไล่เฉดที่จางสนิทก่อนขอบแคนวาส (ไม่เกิดกรอบสี่เหลี่ยม) · ถ้าส่ง opts.hostScreenFx=true โมดูลจะไม่วาด ให้โฮสต์วาดทับทั้งจอเองจาก fx.screenFx
  _veil(ctx,rgb,a){ if(this.hostScreenFx||a<=0.004) return; const cx=CX, cy=FY-34, R=54; const g=ctx.createRadialGradient(cx,cy,0,cx,cy,R); g.addColorStop(0,`rgba(${rgb},${a})`); g.addColorStop(0.6,`rgba(${rgb},${a*0.55})`); g.addColorStop(1,`rgba(${rgb},0)`); ctx.fillStyle=g; ctx.fillRect(cx-R,cy-R,2*R,2*R); }
  get screenFx(){ return {flash:Math.min(1,this.flash),flashRGB:'255,215,150',flashMax:0.36,dim:0,dimRGB:'8,10,28',dimMax:0.45}; }
  static get DURATION(){ return DUR; } static get NAMES(){ return NAME; } static get SIZE(){ return {w:W,h:H,cx:CX,sy:SY,cell:68}; }
  reset(){ this.r=rng(this.seed); this.t=0; this.parts=[]; this.fired={}; this.acc={}; this.flash=0; this.shAmp=0; this.hs=0; this.rings=[]; this.flares=[]; this.shots=[]; this.shells=[]; this.scorch=[]; this.patches=[]; this.beam=null; this._edge=null; this.kick=0; }
  start(){ this.reset(); this.running=true; this._pose(); }
  get active(){ return this.running; } get duration(){ return DUR[this.skill]; }
  once(k,tt){ if(this.t>=tt&&!this.fired[k]){ this.fired[k]=1; return true;} return false; }
  rate(k,hz,dt,fn){ this.acc[k]=(this.acc[k]||0)+hz*dt; while(this.acc[k]>=1){ this.acc[k]-=1; fn(); } }
  // ----- ท่าทางตัวละคร (แรงถีบ) -----
  // ท่าจริงของ ห่ากระสุน: เฟรมในแถบ gun_poses_all.png (0 G_A,1 G_A2,2 G_B,3 G_C,4 G_D,5 IDLE) / MZP = ปลายกระบอกในเซลล์ 68
  poseKey(){ const t=this.t; if(this.skill==='snipe'){ if(t<0.3) return 'SN_L'; if(t<1.5) return 'SN_A'; if(t<2.2) return 'SN_R'; return 'SN_E'; } if(this.skill==='barrage'){ if(t<0.3) return 'BR_L'; if(t<2.4) return (Math.floor(t/0.2)%2)?'BR_A2':'BR_A'; return 'BR_E'; } if(this.skill!=='rapid') return 'IDLE'; if(t<0.3) return 'G_B'; if(t<2.0) return (Math.floor(t/0.075)%2)?'G_A2':'G_A'; if(t<2.15) return 'G_C'; return 'G_D'; }
  _pose(){ const t=this.t, o=this.offset; o.x=0; o.y=0; const k=this.kick; o.x=-Math.round(k);
    if(this.skill==='rapid'||this.skill==='snipe'||this.skill==='barrage'){ const m=MZP[this.poseKey()]; this.mx=CX-34+m[0]+1; this.my=SY+m[1]; }
    if(this.skill==='snipe'&&t<1.1){ o.x=-Math.min(2,t*3); o.y=Math.sin(t*50)*0.4*clamp(t/0.6); } }
  puff(x,y,vx,vy,r,life,g=-30,k='f'){ this.parts.push({x,y,vx,vy,r,life,age:0,g,k}); }
  burst(x,y,n,sp,r0=3,r1=6,up=0,life=0.6){ const R=this.r; for(let i=0;i<n;i++){ const a=R()*6.2832, s=sp*(0.25+R()*0.85); this.puff(x+(R()-.5)*4+Math.cos(a)*s*0.05,y+(R()-.5)*4+(Math.sin(a)*s*0.85-up)*0.05,Math.cos(a)*s,Math.sin(a)*s*0.85-up,r0+R()*(r1-r0),life*(0.6+R()*0.8),-20); } }
  sparks(x,y,n,sp,up=20,fwd=0){ const R=this.r; for(let i=0;i<n;i++){ const a=R()*6.2832, s=sp*(0.3+R()*0.9); this.parts.push({x,y,vx:Math.cos(a)*s+fwd,vy:Math.sin(a)*s-up,g:200,age:0,life:0.35+R()*0.5,k:'s',r:1}); } }
  debris(x,n,sp,col){ const R=this.r; for(let i=0;i<n;i++) this.parts.push({x:x+(R()-.5)*26,y:FY-2-R()*14,vx:(R()-.5)*sp,vy:-(40+R()*80),g:260,age:0,life:0.9+R()*0.5,k:'d',col,r:R()<0.4?2:1}); }
  casing(){ const R=this.r; this.parts.push({x:this.mx-14+this.offset.x,y:this.my+3,vx:-(14+R()*22),vy:-(60+R()*40),g:300,age:0,life:1.4,k:'c',r:2}); }
  ring(x,y,rad,rad2,sq,life,th=2,a=1){ this.rings.push({x,y,rad,rad2,sq,life,age:0,th,a}); }
  pillar(x,hz,dt,h=50,w=6){ const R=this.r; this.rate('pl'+x,hz,dt,()=>{ this.puff(x+(R()-.5)*w*2,FY-2-R()*h*0.25,(R()-.5)*14,-(70+R()*70)*(h/50),w*0.55+R()*w*0.5,0.4+R()*0.35,-60); }); }
  aura(dt,hz,ox,oy,spd=24){ const E=this._edge; if(!E||!E.length) return; const R=this.r; this.rate('aura',hz,dt,()=>{ const e=E[(R()*E.length)|0]; this.puff(CX-34+ox+e[0]+(R()-.5),SY+oy+e[1],(R()-.5)*8,-(spd*0.5+R()*spd),1.2+R()*1.4,0.45+R()*0.4,-30); }); }
  muzzle(big,ang=0){ const R=this.r, mx=this.mx+this.offset.x, my=this.my, c=Math.cos(ang), s=Math.sin(ang);
    const n=big?34:8; for(let i=0;i<n;i++){ const sp=(big?90:60)+R()*(big?170:90), sp2=(R()-.5)*(big?0.5:0.35); this.puff(mx+c*3,my+s*3,(c-s*sp2)*sp,(s+c*sp2)*sp,(big?3:1.6)+R()*(big?3:1.8),(big?0.3:0.16)+R()*0.12,-8); }
    for(let i=0;i<(big?8:3);i++) this.puff(mx+c*4,my+s*4,(R()-.2)*14+c*10,-(8+R()*18),2+R()*(big?4:2.4),0.8+R()*0.8,-6,'m');
    this.flares.push({x:mx+c*3,y:my+s*3,life:big?0.16:0.07,age:0,L:big?26:11,ang}); this.casing(); }
  _hit(x,y,big){ this.burst(x,y,big?18:7,big?70:50,2.2,big?5:3.4,10,0.4); this.sparks(x,y,big?22:8,big?130:90); this.flares.push({x,y,life:big?0.2:0.12,age:0,L:big?20:12}); this.shAmp=Math.max(this.shAmp,big?2:0.8); this.hs=Math.max(this.hs,big?0.05:0.01); }
  update(dt,sprite){
    if(!this.running) return;
    if(sprite&&!this._edge){ const id=sprite.getContext('2d').getImageData(0,0,68,68).data, A=(x,y)=>(x<0||y<0||x>67||y>67)?0:id[(y*68+x)*4+3]; this._edge=[]; for(let y=0;y<68;y++)for(let x=0;x<68;x++) if(A(x,y)>10&&(A(x-1,y)<10||A(x+1,y)<10||A(x,y-1)<10)) this._edge.push([x,y]); }
    let d=dt; if(this.hs>0){ this.hs-=dt; d=dt*0.05; }
    this.t+=d; const t=this.t; this.kick=Math.max(0,this.kick-d*26); this._pose();
    this.flash=Math.max(0,this.flash-dt/0.18); this.shAmp*=Math.pow(0.0008,dt); const sa=this.shAmp; this.shake.x=Math.round((this.r()-.5)*2*sa); this.shake.y=Math.round((this.r()-.5)*2*sa);
    for(const p of this.parts){ p.age+=d; p.x+=p.vx*d; p.y+=p.vy*d; p.vy+=p.g*d; if((p.k==='d'||p.k==='c')&&p.y>FY-1&&p.vy>0){ p.y=FY-1; p.vy*=-0.38; p.vx*=0.6; } }
    this.parts=this.parts.filter(p=>p.age<p.life); for(const r of this.rings) r.age+=d; this.rings=this.rings.filter(r=>r.age<r.life);
    this.flares=this.flares.filter(f=>(f.age+=d)<f.life);
    ({rapid:this._uRapid,snipe:this._uSnipe,barrage:this._uBarrage})[this.skill].call(this,dt,d,t);
    if(this.t>=DUR[this.skill]) { this.running=false; this.offset.x=this.offset.y=0; this.shake.x=this.shake.y=0; }
  }
  // ===== ห่ากระสุน =====
  _uRapid(dt,d,t){ const R=this.r;
    if(t>0.1&&t<2.2) this.aura(d,50,this.offset.x,this.offset.y,26);
    const N=14,T0=0.3,GAP=0.09;
    for(let i=0;i<N;i++){ const ts=T0+i*GAP, y=this.TY+(((i*7)%5)-2)*4;
      if(this.once('s'+i,ts)){ this.shots.push({t0:ts,y,big:false}); this.muzzle(false); this.kick=2; this.shAmp=Math.max(this.shAmp,0.8); }
      if(this.once('h'+i,ts+0.04)) this._hit(this.TX,y,false); }
    if(t>1.55&&t<1.85){ const q=(t-1.55)/0.3; this.rate('ch',220*q,d,()=>{ const an=R()*6.2832, dd=22+R()*12; this.parts.push({x:this.mx+Math.cos(an)*dd,y:this.my+Math.sin(an)*dd*0.8,vx:-Math.cos(an)*dd*4,vy:-Math.sin(an)*dd*3.2,g:0,age:0,life:0.22,k:'f',r:1.3+R()*1.5}); }); }
    if(this.once('bigshot',1.9)){ this.shots.push({t0:1.9,y:this.TY,big:true}); this.muzzle(true); this.kick=5; this.shAmp=Math.max(this.shAmp,4); this.hs=0.04; this.flash=0.7; this.ring(this.mx+8,this.my,2,18,1.0,0.3,2); }
    if(this.once('bighit',1.95)){ const x=this.TX,y=this.TY; this.flash=1.1; this.hs=0.09; this.shAmp=6;
      this.burst(x,y,70,115,3,7,12,0.8); this.sparks(x,y,60,200,30); this.debris(x,12,120); this.ring(x,y,3,34,1.0,0.35,2); this.ring(x,FY,4,60,0.3,0.55,2); this.ring(x,FY,2,40,0.3,0.45,2); this.flares.push({x,y,life:0.3,age:0,L:36}); }
    if(t>1.95&&t<2.35) this.pillar(this.TX,260*clamp(1-(t-1.95)/0.4),d,46,7);
    if(t>0.3&&t<2.3) this.rate('smk',26,d,()=>{ this.puff(this.mx-4+this.offset.x+R()*18,this.my-2,6+R()*14,-(6+R()*14),2+R()*2.5,0.9+R()*0.6,-5,'m'); });
  }
  // ===== เจาะเกราะ =====
  _uSnipe(dt,d,t){ const R=this.r, mx=this.mx+this.offset.x;
    if(t<1.15){ const q=clamp(t/1.1);
      this.aura(d,30+q*110,this.offset.x,this.offset.y,30);
      this.rate('mt',60+q*260,d,()=>{ const an=R()*6.2832, dd=26+R()*14; this.parts.push({x:mx+Math.cos(an)*dd,y:this.my+Math.sin(an)*dd*0.8,vx:-Math.cos(an)*dd*3.4,vy:-Math.sin(an)*dd*2.8,g:0,age:0,life:0.3,k:'f',r:1+R()*1.6}); });
      this.rate('mg',90*q,d,()=>{ const an=R()*6.2832, rad=2+q*5; this.puff(mx+Math.cos(an)*rad,this.my+Math.sin(an)*rad,Math.cos(an)*8,Math.sin(an)*8,1.2+q*2.2,0.2+R()*0.15,-10); });
      this.shAmp=Math.max(this.shAmp,q*1.1); }
    if(this.once('fire',1.15)){ this.hs=0.1; this.flash=0.9; this.shAmp=7; this.kick=7; this.muzzle(true); this.muzzle(true);
      this.ring(mx+8,this.my,2,20,1.0,0.35,2); this.beam={t0:1.15};
      const R2=this.r; for(let i=0;i<24;i++) this.puff(CX-8+(R2()-.5)*10,FY-2,-(30+R2()*90),-(R2()*22),2+R2()*3,0.6+R2()*0.5,-6,'m'); }  // ฝุ่นพื้นด้านหลัง
    if(this.once('hit',1.22)){ const x=this.TX,y=this.TY; this.flash=1.15; this.hs=0.11; this.shAmp=7;
      this.burst(x,y,60,120,2.5,6,8,0.7); this.sparks(x,y,90,230,20); this.debris(x,16,170,[160,165,175]);
      this.ring(x,y,3,34,1.0,0.4,3); this.ring(x,y,2,22,1.0,0.3,2); this.ring(x,FY,4,56,0.3,0.5,2);
      this.flares.push({x,y,life:0.34,age:0,L:46,cross:true});
      for(let i=0;i<34;i++){ const an=i/34*6.2832; this.parts.push({x:x+Math.cos(an)*9,y:y+Math.sin(an)*9,vx:Math.cos(an)*110,vy:Math.sin(an)*110,g:0,age:0,life:0.4,k:'s',r:1}); }  // กรอบเล็งแตก
      const xe=this.TX+34; for(let i=0;i<38;i++) this.puff(xe,y+(R()-.5)*8,90+R()*190,(R()-.5)*60,1.6+R()*2.6,0.25+R()*0.25,-10);   // ทะลุออกด้านหลัง
      this.flares.push({x:xe,y,life:0.25,age:0,L:22}); }
    if(t>1.3&&t<2.9) this.rate('bs',34,d,()=>{ this.puff(mx+(R()-.5)*3,this.my-1,4+R()*8,-(8+R()*16),1.6+R()*1.8,0.9+R()*0.7,-6,'m'); });
    if(t>1.22&&t<1.6) this.rate('hb',160,d,()=>{ this.puff(this.TX+(R()-.5)*14,this.TY+(R()-.5)*18,(R()-.5)*50,-(10+R()*40),2+R()*3,0.35+R()*0.3,-30); });
  }
  _shellPos(s,t){ const ta=t-s.ts, asc=0.5; if(ta>=0&&ta<asc){ const q=ta/asc; return {x:this.mx+q*34,y:this.my-eo(q)*(this.my+16),desc:false}; }
    const td=t-(s.land-0.34); if(td>=0&&td<0.34){ const q=td/0.34; return {x:s.tx,y:-14+(s.ty-2+14)*ei(q),desc:true}; } return null; }
  // ===== กระสุนเพลิงถล่ม =====
  _uBarrage(dt,d,t){ const R=this.r, N=6; if(!this.plan){ const rr=rng(77); this.plan=[]; for(let i=0;i<N;i++) this.plan.push({tx:this.TX-30+((i*21)%60)+(rr()-.5)*8,ty:FY-1+((i*3)%5)-2}); }
    if(t>0.05&&t<3.2) this.aura(d,40,this.offset.x,this.offset.y,26);
    for(let i=0;i<N;i++){ const ts=0.3+i*0.2, land=1.45+i*0.2, P=this.plan[i];
      if(this.once('L'+i,ts)){ this.muzzle(i===N-1,-1.05); this.kick=3; this.shAmp=Math.max(this.shAmp,1.4); this.shells.push({i,ts,land,tx:P.tx,ty:P.ty}); }
      if(this.once('X'+i,land)){ const big=i===N-1, x=P.tx, y=P.ty-2;
        this.burst(x,y-4,big?95:40,big?125:80,3,big?7:5,big?20:10,big?0.8:0.55); this.sparks(x,y-4,big?60:24,big?190:130,30); this.debris(x,big?14:5,big?130:80);
        this.ring(x,y,4,big?66:36,0.3,big?0.6:0.4,big?3:2); this.flares.push({x,y:y-6,life:big?0.3:0.18,age:0,L:big?40:18});
        this.shAmp=Math.max(this.shAmp,big?6:3); this.hs=Math.max(this.hs,big?0.09:0.025); this.flash=Math.max(this.flash,big?1.1:0.55);
        this.scorch.push({x,y,t0:land,rx:big?20:12}); this.patches.push({x,y,t0:land,w:big?18:9,k:i}); if(big){ this.ring(x,y-5,3,34,1.0,0.35,2); } } }
    for(const s of this.shells){ const P=this._shellPos(s,t); if(P) this.rate('tr'+s.i,200,d,()=>{ this.puff(P.x+(R()-.5)*2,P.y+(P.desc?-4:3),(R()-.5)*8,P.desc?-26:12,1.4+R()*1.6,0.3,-20); if(R()<0.35) this.puff(P.x,P.y,(R()-.5)*8,-6,1.8+R()*1.6,0.7,-4,'m'); }); }
    if(t>1.7&&t<2.15) this.pillar(this.plan[N-1].tx,300*clamp(1-(t-1.7)/0.45),d,56,8);
    for(const p of this.patches){ const age=t-p.t0; if(age<1.7){ const f=1-age/1.7; this.rate('pt'+p.k,70*f,d,()=>{ this.puff(p.x+(R()-.5)*p.w*2,p.y,(R()-.5)*8,-(10+R()*26),1.6+R()*2.2,0.4+R()*0.4,-14); }); } }
    if(t>1.45&&t<3.2) this.rate('smk',30,d,()=>{ const P=this.plan[(R()*N)|0]; this.puff(P.tx+(R()-.5)*14,FY-4,(R()-.5)*10,-(10+R()*20),3+R()*3,0.9+R()*0.6,-4,'m'); });
  }
  // ===== วาด =====
  _px(ctx,x,y,i,a){ ctx.fillStyle=fs(i,a); ctx.fillRect(Math.round(x),Math.round(y),1,1); }
  _disc(ctx,x,y,r,q,a){ x=Math.round(x); y=Math.round(y); const Rr=Math.ceil(r); for(let dy=-Rr;dy<=Rr;dy++)for(let dx=-Rr;dx<=Rr;dx++){ const dd=Math.sqrt(dx*dx+dy*dy); if(dd>r) continue; const tt=clamp(q*0.9+dd/r*0.5); ctx.fillStyle=fs(1+((tt*4.4)|0),a); ctx.fillRect(x+dx,y+dy,1,1); } }
  _line(ctx,x0,y0,x1,y1,i,a){ const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0))|0; for(let k=0;k<=n;k++){ const q=n?k/n:0; this._px(ctx,x0+(x1-x0)*q,y0+(y1-y0)*q,i,a); } }
  _reticle(ctx,x,y,rad,a,spin,lock){ const n=Math.max(20,Math.round(rad*3)); for(let i=0;i<n;i++){ if(i%3===2) continue; const an=i/n*6.2832+spin; this._px(ctx,x+Math.cos(an)*rad,y+Math.sin(an)*rad,lock?0:2,a); }
    for(let k=0;k<4;k++){ const an=k*1.5708, c=Math.cos(an), s=Math.sin(an); this._line(ctx,x+c*(rad+5),y+s*(rad+5),x+c*(rad*0.38),y+s*(rad*0.38),lock?0:1,a); }
    for(let k=0;k<4;k++){ const an=k*1.5708+0.785, c=Math.cos(an), s=Math.sin(an); this._line(ctx,x+c*(rad+1),y+s*(rad+1),x+c*(rad+4),y+s*(rad+4),3,a*0.8); }
    this._px(ctx,x,y,0,a); this._px(ctx,x-1,y,1,a*0.8); this._px(ctx,x+1,y,1,a*0.8); this._px(ctx,x,y-1,1,a*0.8); this._px(ctx,x,y+1,1,a*0.8); }
  _ghost(ctx,sprite,dx,dy,al,col){ if(!this._tint){ this._tint=document.createElement('canvas'); this._tint.width=this._tint.height=68; }
    const tc=this._tint.getContext('2d'); tc.globalCompositeOperation='source-over'; tc.clearRect(0,0,68,68); tc.drawImage(sprite,0,0); tc.globalCompositeOperation='source-in'; tc.fillStyle=col; tc.fillRect(0,0,68,68);
    ctx.save(); ctx.globalAlpha=al; ctx.drawImage(this._tint,Math.round(CX-34+dx),Math.round(SY+dy)); ctx.restore(); }
  drawBack(ctx,sprite){
    if(!this.running) return; const t=this.t;
    // รอยไหม้บนพื้น
    for(const s of this.scorch){ const age=t-s.t0, a=Math.min(0.75,age*4)*0.8, hot=clamp(1-age/0.9);
      for(let dy=-3;dy<=3;dy++)for(let dx=-s.rx;dx<=s.rx;dx++){ if((dx/s.rx)**2+(dy/3.2)**2>1) continue; ctx.fillStyle=`rgba(32,22,18,${a})`; ctx.fillRect(Math.round(s.x+dx),Math.round(s.y+dy),1,1); }
      if(hot>0) for(let dx=-s.rx;dx<=s.rx;dx+=2){ const dy=Math.round(Math.sqrt(Math.max(0,1-(dx/s.rx)**2))*3.2); this._px(ctx,s.x+dx,s.y+dy,2+(dx%4?0:1),hot*0.9); } }
    // วงเป้าหมายบนพื้น
    const ring3=(rad,a,spin,ticks)=>{ for(let i=0;i<ticks*3;i++){ if(i%3===2) continue; const an=i/(ticks*3)*6.2832+spin; this._px(ctx,this.TX+Math.cos(an)*rad,FY+Math.sin(an)*rad*0.3,i%6<3?2:1,a); } for(let i=0;i<ticks;i++){ const an=i/ticks*6.2832+spin, c=Math.cos(an), s=Math.sin(an)*0.3; this._line(ctx,this.TX+c*(rad-3),FY+s*(rad-3),this.TX+c*(rad+3),FY+s*(rad+3),1,a*0.9); } };
    if(this.skill==='rapid'&&t>0.05&&t<2.25){ const q=clamp(t/0.3), a=q*clamp((2.3-t)/0.25); ring3(24*q+2,0.8*a,t*2.5,12); ring3(13*q+1,0.7*a,-t*3,8); }
    if(this.skill==='barrage'&&t>0.1&&t<3.2){ const q=clamp((t-0.1)/0.3), a=q*clamp((3.3-t)/0.25), pulse=0.65+0.35*Math.sin(t*9); ring3(38*q+2,a*pulse,t*1.2,18); ring3(26*q+1,a*0.8,-t*1.8,12); ring3(12*q,a*0.7,t*2.4,8);
      ctx.save(); ctx.globalCompositeOperation='lighter'; for(let dy=-8;dy<=8;dy++){ const w=Math.round(38*Math.sqrt(Math.max(0,1-(dy/9)**2))*q); if(w<1) continue; ctx.fillStyle=`rgba(255,80,20,${0.08*a*pulse})`; ctx.fillRect(this.TX-w,FY+dy,w*2,1); } ctx.restore(); }
    if(this.skill==='snipe'&&t<1.35){ const q=clamp(t/0.9), a=Math.min(1,q*1.3)*(t>1.15?clamp(1-(t-1.15)/0.2):1); const cx=CX; const cir=(rad,al,spin,ticks)=>{ for(let i=0;i<ticks*3;i++){ if(i%3===2) continue; const an=i/(ticks*3)*6.2832+spin; this._px(ctx,cx+Math.cos(an)*rad,FY+Math.sin(an)*rad*0.3,i%6<3?1:2,al); } };
      cir(22*q+4,a,t*1.4,16); cir(13*q+2,a*0.9,-t*2,10); }
    if(this.skill==='barrage'&&t<0.5){ }
  }
  draw(ctx,sprite){
    if(!this.running) return; const t=this.t, mx=this.mx+this.offset.x, my=this.my;
    // ควัน
    for(const p of this.parts){ if(p.k!=='m') continue; const q=p.age/p.life, rx=Math.max(1,Math.round(p.r*(1+q*0.9))), ry=Math.max(1,Math.round(rx*0.75)), px0=Math.round(p.x), py0=Math.round(p.y);
      for(let dy=-ry;dy<=ry;dy++)for(let dx=-rx;dx<=rx;dx++){ const e=(dx/rx)**2+(dy/ry)**2; if(e>1) continue; if(e>0.55&&((dx+dy)&1)) continue; ctx.fillStyle=e<0.45?`rgba(170,165,160,${0.3*(1-q)})`:`rgba(110,106,106,${0.26*(1-q)})`; ctx.fillRect(px0+dx,py0+dy,1,1); } }
    // วงคลื่น
    for(const rg of this.rings){ const q=rg.age/rg.life, rad=rg.rad+(rg.rad2-rg.rad)*eo(q), a=(1-q)*rg.a*clamp(q*7); for(let th=0;th<rg.th;th++){ const rr=rad-th, n=Math.max(24,Math.round(rr*2.4)); for(let i=0;i<n;i++){ const an=i/n*6.2832; this._px(ctx,rg.x+Math.cos(an)*rr,rg.y+Math.sin(an)*rr*rg.sq,th===0?(q<0.4?0:2):(q<0.5?3:4),a*(th===0?1:0.8)); } } }
    // เป้าล็อก/เลเซอร์ (เจาะเกราะ)
    if(this.skill==='snipe'&&t<1.22){ const q=clamp(t/1.0), rad=24-15*eo(q), lock=t>0.95, a=clamp(t/0.15)*(lock&&Math.floor(t*30)%2?0.5:1);
      this._reticle(ctx,this.TX,this.TY,rad,a,t*0.8*(1-q),lock);
      for(let x=mx+6;x<this.TX-rad;x+=3){ if(lock||((x+Math.floor(t*40))%6<3)) this._px(ctx,x,my+((x*7)%3===0?0:0),lock?1:3,lock?0.9:0.55*clamp(t/0.3)); } }
    if(this.skill==='rapid'&&t>0.12&&t<2.0){ const lock=t>0.3; this._reticle(ctx,this.TX,this.TY,14+Math.sin(t*12)*0.8,clamp(t/0.2)*0.8*clamp((2.0-t)/0.2),t*1.5,false); }
    // ไฟ (บวกสี)
    ctx.save(); ctx.globalCompositeOperation='lighter';
    const nf=this.parts.reduce((n,p)=>n+(p.k==='f'),0), df=Math.min(1,130/Math.max(1,nf)); for(const p of this.parts){ if(p.k!=='f') continue; const q=p.age/p.life; this._disc(ctx,p.x,p.y,Math.max(0.6,p.r*Math.pow(1-q,0.6)),q,Math.min(1,(1-q)*1.5)*0.6*df); }
    const glow=(x,y,r,a)=>{ const g=ctx.createRadialGradient(x,y,0,x,y,r); g.addColorStop(0,`rgba(255,185,70,${a})`); g.addColorStop(1,'rgba(255,80,10,0)'); ctx.fillStyle=g; ctx.fillRect(x-r,y-r,r*2,r*2); };
    if(this.skill==='snipe'&&t<1.15){ const q=clamp(t/1.1); glow(mx,my,5+q*13,0.25+0.55*q); }
    for(const sh of this.shots){ const age=t-sh.t0; if(age<0||age>0.16) continue; const big=sh.big, spd=big?1800:1500, head=Math.min(this.TX+(big?40:0),mx+age*spd), tail=Math.max(mx,head-(big?60:34)), a=age<0.07?1:Math.max(0,1-(age-0.07)/0.09);
      const yAt=x=>my+(sh.y-my)*clamp((x-mx)/(this.TX-mx)); const th=big?3:1; for(let dy=-th;dy<=th;dy++){ this._line(ctx,tail,yAt(tail)+dy,head,yAt(head)+dy,Math.abs(dy)===th&&th>0?3:(Math.abs(dy)>0?2:0),a*(Math.abs(dy)>0?0.7:1)); }
      glow(head,my+(sh.y-my)*clamp((head-mx)/(this.TX-mx)),big?12:6,0.6*a); }
    if(this.beam){ const age=t-this.beam.t0, life=0.34; if(age>=0&&age<life){ const q=age/life, a=1-q, th=Math.max(0,Math.round(5*(1-q*0.7)));
        for(let dy=-th-1;dy<=th+1;dy++){ const dd=Math.abs(dy), col=dd===0?0:(dd<=1?1:(dd<=th?2:3)); this._line(ctx,mx+3,my+dy,this.W+4,my+dy,col,a*(dd>th?0.45:(dd>1?0.7:1))); }
        for(let k=0;k<14;k++){ const x=mx+10+((k*17+age*1100)%(this.W-mx)), rr=3+q*5+(k%3); for(let s=-rr;s<=rr;s+=1){ const yy=my+s, xx=x+Math.round(Math.abs(s)*0.25); this._px(ctx,xx,yy,k%2?1:2,a*0.8*(1-Math.abs(s)/(rr+1))); } }
        glow(mx+40,my,40,0.4*a); } }
    for(const f of this.flares){ const q=f.age/f.life, L=f.L*(0.4+q*0.9), a=(1-q), ang=f.ang||0;
      for(let k=0;k<8;k++){ const an=k*0.7854+ang, len=L*(k%2?0.5:1); for(let s=2;s<len;s++){ this._px(ctx,f.x+Math.cos(an)*s,f.y+Math.sin(an)*s*0.9,s<len*0.5?0:1,a*(1-s/len)); } }
      if(f.cross){ this._line(ctx,f.x-L*1.7,f.y,f.x+L*1.7,f.y,0,a); this._line(ctx,f.x,f.y-L*1.1,f.x,f.y+L*1.1,0,a); }
      glow(f.x,f.y,L*0.7,0.8*a); }
    // ลูกกระสุนเพลิง (barrage)
    for(const s of this.shells){ const P=this._shellPos(s,t); if(!P) continue; const {x,y,desc}=P; glow(x,y,10,0.7); this._disc(ctx,x,y,2.4,0.1,1);
      for(let k=1;k<=7;k++){ const yy=desc?y-k*3:y+k*3, xx=desc?x:x-k*2.6; this._px(ctx,xx,yy,Math.min(4,1+(k>>1)),(1-k/8)*0.9); this._px(ctx,xx+1,yy,Math.min(5,2+(k>>1)),(1-k/8)*0.6); } }
    ctx.restore();
    // ประกาย/เศษ/ปลอกกระสุน
    for(const p of this.parts){ const q=p.age/p.life;
      if(p.k==='s'){ this._px(ctx,p.x,p.y,q<0.4?0:(q<0.7?1:2),1-q); this._px(ctx,p.x-p.vx*0.02,p.y-p.vy*0.02,2,0.7*(1-q)); }
      else if(p.k==='d'){ const c=p.col, hot=q<0.12; ctx.fillStyle=c?`rgba(${c[0]},${c[1]},${c[2]},${1-q*0.6})`:`rgba(${hot?'255,170,70':'100,66,44'},${1-q*0.6})`; ctx.fillRect(Math.round(p.x),Math.round(p.y),p.r,p.r); }
      else if(p.k==='c'){ ctx.fillStyle=`rgba(232,184,70,${Math.min(1,(1-q)*2)})`; ctx.fillRect(Math.round(p.x),Math.round(p.y),2,1); ctx.fillStyle=`rgba(255,235,150,${Math.min(1,(1-q)*2)})`; ctx.fillRect(Math.round(p.x),Math.round(p.y),1,1); } }
    if(this.flash>0){ ctx.save(); ctx.globalCompositeOperation='lighter'; this._veil(ctx,'255,215,150',0.36*Math.min(1,this.flash)); ctx.restore(); }
  }
}

export const GUN_POSE_IDX = {G_A:0,G_A2:1,G_B:2,G_C:3,G_D:4,IDLE:5,SN_L:6,SN_A:7,SN_R:8,SN_E:9,BR_L:10,BR_A:11,BR_A2:12,BR_E:13};
