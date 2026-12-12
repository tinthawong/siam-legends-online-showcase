// @ts-nocheck — ไฟล์เอฟเฟกต์ของผู้ใช้ (gunV1SkillVfx.js) ย้ายมาเป็นโมดูล ES เนื้อหาตามต้นฉบับ
// GunV1SkillVfx "จัดเต็ม" — 4 สกิลนักปืนคลาส 1 (Lv.10) ชุดใหม่ (Canvas 2D พิกเซลอาร์ต 1 หน่วย = 1 พิกเซลเกม)
//   'rapid'   ยิงรัว          : ยิง 3 นัดติด นัดที่ 3 แรงสุด (เล็งแค่ 0.2 วิ ไม่มีชาร์จ)            → gunner_v1_a1 (g_rapid)
//   'pierce'  ยิงทะลวงเกราะ    : ล็อกเป้าเร็ว ยิงลำแสงทะลุตัวแรกไปตัวถัดๆ ไป เกราะแตก เสาแสงที่ทุกเป้า → gunner_v1_a2 (g_snipe)
//   'scatter' กระสุนแตกกระจาย  : ยิงสะโพก กรวยพัด 9 เม็ด ศัตรูถูกผลักถอย ตัวละครกระโดดถอย          → gunner_v1_a3 (g_barrage)
//   'hawk'    ตาเหยี่ยว (บัฟ)  : วงอักขระ เสาแสง วงเล็งที่ตา · opts.loop=true ค้างวงเล็งจนสั่ง fx.stop()  (ยังไม่ได้ต่อเข้าเกม)
// ออกแบบหันขวา (E) — ทิศซ้ายให้เกมกลับด้านทั้งฉาก · เอฟเฟ็กต์เป็นโค้ดทั้งหมด (ไม่ฝังลงสไปรต์)
// ผืนผ้าใบ 192x112 (หรือใหญ่กว่า) · ตัวละคร (เซลล์ 68) วางที่ (CX-34+offset.x, SY+offset.y) · CX=72 SY=33 เท้า y=88
// opts: {targetX, targetY, reach, hostScreenFx, palette:'fire'|'gold'|'blue', loop} · ใช้ fx.duration (instance)
// จังหวะที่ดาเมจลง (server ใช้ตัวเลขใน shared/effectConfig.ts ให้ตรงกับไฟล์นี้): rapid โดนที่ 0.24/0.38/0.52 วิ · pierce โดนที่ 0.33 วิ · scatter โดนที่ 0.2–0.25 วิ
const CX=72, SY=33, FY=88, W=192, H=112, CELL=68, DTX=CX+76, DTY=66;
const MZP={G_A:[52,45],G_A2:[49,47],G_B:[53,45],G_C:[54,45],G_D:[57,40],SN_L:[57,39],SN_A:[57,35],SN_R:[56,43],SN_E:[57,41],BR_L:[24,12],BR_A:[11,12],BR_A2:[11,13],BR_E:[54,49],IDLE:[57,40]};
const EYE=[CX-CELL/2+43, SY+24];   // ตำแหน่งตาในเซลล์ (ประมาณ) — จูนตามท่าใหม่
const FIRE=[[255,255,240],[255,242,150],[255,200,60],[255,140,30],[235,70,22],[150,28,16]];
const GOLD=[[255,255,235],[255,246,170],[255,214,80],[238,164,36],[176,98,22],[104,54,16]];
const BLUE=[[255,255,255],[214,242,255],[130,204,255],[70,146,255],[40,84,224],[20,34,128]];
const PAL=FIRE.concat(GOLD,BLUE), PC={fire:0,gold:6,blue:12};
import { F_GUN1, seqKey } from "./femaleSkill";
export const DUR={rapid:1.7,pierce:2.2,scatter:1.9,hawk:2.4};
export const NAME={rapid:'ยิงรัว',pierce:'ยิงทะลวงเกราะ',scatter:'กระสุนแตกกระจาย',hawk:'ตาเหยี่ยว'};
function rng(seed){ let a=seed>>>0; return ()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)), eo=q=>1-Math.pow(1-q,3), ei=q=>q*q*q;
const STY=PAL.map(c=>Array.from({length:9},(_,k)=>`rgba(${c[0]},${c[1]},${c[2]},${k/8})`));
const fs=(i,a)=>STY[Math.max(0,Math.min(17,i))][Math.max(0,Math.min(8,Math.round(a*8)))];
const GLOW={0:['255,170,60','255,70,10'],6:['255,226,120','230,140,20'],12:['170,220,255','50,100,255']};
const FLASH={0:'255,215,150',6:'255,236,180',12:'190,225,255'};

export class GunV1SkillVfx {
    constructor(skill='rapid', seed=5, opts){ const o=opts||{}; this.F=!!o.female; this.TX=o.targetX!=null?CX+o.targetX:DTX; this.TY=o.targetY!=null?FY-o.targetY:DTY; this.W=CX+(o.reach!=null?o.reach:W-CX); if(this.W<this.TX+40) this.W=this.TX+40;
      this.hostScreenFx=!!o.hostScreenFx; this.c=PC[o.palette]||0; this.loop=!!o.loop; this.skill=skill; this.seed=seed; this.running=false; this.shake={x:0,y:0}; this.offset={x:0,y:0}; this.reset(); }
    _veil(ctx,rgb,a){ if(this.hostScreenFx||a<=0.004) return; const cx=CX, cy=FY-34, R=54; const g=ctx.createRadialGradient(cx,cy,0,cx,cy,R); g.addColorStop(0,`rgba(${rgb},${a})`); g.addColorStop(0.6,`rgba(${rgb},${a*0.55})`); g.addColorStop(1,`rgba(${rgb},0)`); ctx.fillStyle=g; ctx.fillRect(cx-R,cy-R,2*R,2*R); }
    get screenFx(){ return {flash:Math.min(1,this.flash),flashRGB:FLASH[this.c],flashMax:0.42,dim:0,dimRGB:'8,10,28',dimMax:0.4}; }
    static get DURATION(){ return DUR; } static get NAMES(){ return NAME; } static get SIZE(){ return {w:W,h:H,cx:CX,sy:SY,cell:CELL}; }
    reset(){ this.r=rng(this.seed); this.t=0; this.parts=[]; this.fired={}; this.acc={}; this.flash=0; this.shAmp=0; this.hs=0; this.rings=[]; this.flares=[]; this._edge=null; this.kick=0; this._endAt=0;
      this.shots=[]; this.beam=null; this.scars=[]; this.pel=[]; this.pillars=[];
      const span=this.W-this.TX; this.px=[0,1,2,3].map(i=>this.TX+i*26).filter((x,i)=>i<3&&x<this.W-6); if(!this.px.length) this.px=[this.TX]; }
    get duration(){ if(this.skill==='hawk'){ if(this._endAt) return this._endAt; return this.loop?1e9:DUR.hawk; } return DUR[this.skill]; }
    start(){ this.reset(); this.running=true; this._pose(); }
    stop(){ if(this.skill==='hawk'&&this.running){ this.loop=false; this._endAt=this.t+0.4; } }
    get active(){ return this.running; }
    poseKey(){ const t=this.t;
      if(this.F) return seqKey(F_GUN1.SEQ[this.skill],t);   // ตัวหญิง: ท่าจากชีตหญิง (แพ็กสกิลหญิง)
      if(this.skill==='rapid'){ if(t<0.18) return 'SN_L'; if(t<0.75) return 'SN_A'; if(t<1.0) return 'SN_R'; if(t<1.3) return 'SN_E'; return 'IDLE'; }
      if(this.skill==='pierce'){ if(t<0.28) return 'SN_L'; if(t<0.6) return 'SN_E'; if(t<1.5) return 'SN_R'; return 'IDLE'; }
      if(this.skill==='scatter'){ if(t<0.15) return 'G_B'; if(t<0.55) return 'G_A'; if(t<0.85) return 'G_C'; if(t<1.25) return 'G_D'; return 'IDLE'; }
      if(t<0.4) return 'BR_L'; if(t<0.9) return 'BR_A'; if(t<1.4) return 'BR_A2'; return 'IDLE'; }
    eye(){ return this.F?[CX-CELL/2+F_GUN1.this.eye()[0],SY+F_GUN1.this.eye()[1]]:EYE; }
    muz(){ const T=this.F?F_GUN1.MZP:MZP, m=T[this.poseKey()]||T.IDLE||MZP.SN_A; return [CX-CELL/2+m[0]+this.offset.x, SY+m[1]+this.offset.y]; }
    once(k,tt){ if(this.t>=tt&&!this.fired[k]){ this.fired[k]=1; return true;} return false; }
    rate(k,hz,dt,fn){ this.acc[k]=(this.acc[k]||0)+hz*dt; while(this.acc[k]>=1){ this.acc[k]-=1; fn(); } }
    _pose(){ const t=this.t, o=this.offset; o.x=0; o.y=0; o.x=-Math.round(this.kick);
      if(this.skill==='pierce'){ const a=t-0.28; if(a>0&&a<0.5) o.x=-Math.round(7*(1-a/0.5)); }
      if(this.skill==='scatter'){ const a=t-0.15; if(a>0&&a<0.6){ o.x=-Math.round(15*Math.sin(Math.PI*Math.min(1,a/0.6))); if(a<0.4) o.y=-Math.round(6*Math.sin(Math.PI*a/0.4)); } } }
    puff(x,y,vx,vy,r,life,g=-30,k='f',c){ this.parts.push({x,y,vx,vy,r,life,age:0,g,k,c:c==null?this.c:c}); }
    burst(x,y,n,sp,r0=3,r1=6,up=0,life=0.6){ const R=this.r; for(let i=0;i<n;i++){ const a=R()*6.2832, s=sp*(0.25+R()*0.85); this.puff(x+(R()-.5)*4+Math.cos(a)*s*0.05,y+(R()-.5)*4+(Math.sin(a)*s*0.85-up)*0.05,Math.cos(a)*s,Math.sin(a)*s*0.85-up,r0+R()*(r1-r0),life*(0.6+R()*0.8),-20); } }
    sparks(x,y,n,sp,up=20,fwd=0){ const R=this.r; for(let i=0;i<n;i++){ const a=R()*6.2832, s=sp*(0.3+R()*0.9); this.parts.push({x,y,vx:Math.cos(a)*s+fwd,vy:Math.sin(a)*s-up,g:200,age:0,life:0.35+R()*0.5,k:'s',r:1,c:this.c}); } }
    debris(x,n,sp,col){ const R=this.r; for(let i=0;i<n;i++) this.parts.push({x:x+(R()-.5)*26,y:FY-2-R()*14,vx:(R()-.5)*sp,vy:-(40+R()*80),g:260,age:0,life:0.9+R()*0.5,k:'d',col,r:R()<0.4?2:1}); }
    casing(){ const R=this.r, M=this.muz(); this.parts.push({x:M[0]-14,y:M[1]+3,vx:-(14+R()*22),vy:-(60+R()*40),g:300,age:0,life:1.4,k:'c',r:2}); }
    ring(x,y,rad,rad2,sq,life,th=2,a=1){ this.rings.push({x,y,rad,rad2,sq,life,age:0,th,a,c:this.c}); }
    pillar(x,hz,dt,h=50,w=6){ const R=this.r; this.rate('pl'+Math.round(x),hz,dt,()=>{ this.puff(x+(R()-.5)*w*2,FY-2-R()*h*0.25,(R()-.5)*14,-(70+R()*70)*(h/50),w*0.55+R()*w*0.5,0.4+R()*0.35,-60); }); }
    aura(dt,hz,ox,oy,spd=26){ const E=this._edge; if(!E||!E.length) return; const R=this.r; this.rate('aura',hz,dt,()=>{ const e=E[(R()*E.length)|0]; this.puff(CX-CELL/2+ox+e[0]+(R()-.5),SY+oy+e[1],(R()-.5)*8,-(spd*0.5+R()*spd),1.3+R()*1.6,0.45+R()*0.4,-30); }); }
    muzzle(big,ang=0){ const R=this.r, M=this.muz(), mx=M[0], my=M[1], c=Math.cos(ang), s=Math.sin(ang);
      const n=big?34:8; for(let i=0;i<n;i++){ const sp=(big?90:60)+R()*(big?170:90), sp2=(R()-.5)*(big?0.5:0.35); this.puff(mx+c*3,my+s*3,(c-s*sp2)*sp,(s+c*sp2)*sp,(big?3:1.6)+R()*(big?3:1.8),(big?0.3:0.16)+R()*0.12,-8); }
      for(let i=0;i<(big?8:3);i++) this.puff(mx+c*4,my+s*4,(R()-.2)*14+c*10,-(8+R()*18),2+R()*(big?4:2.4),0.8+R()*0.8,-6,'m');
      this.flares.push({x:mx+c*3,y:my+s*3,life:big?0.16:0.07,age:0,L:big?26:11,ang,c:this.c}); this.casing(); }
    _hit(x,y,big){ this.burst(x,y,big?18:8,big?75:55,2.4,big?5:3.6,10,0.4); this.sparks(x,y,big?22:9,big?130:90); this.flares.push({x,y,life:big?0.22:0.12,age:0,L:big?24:13,c:this.c}); this.shAmp=Math.max(this.shAmp,big?2.4:1); this.hs=Math.max(this.hs,big?0.05:0.012); }
    update(dt,sprite){
      if(!this.running) return;
      if(sprite&&!this._edge){ const id=sprite.getContext('2d').getImageData(0,0,CELL,CELL).data, A=(x,y)=>(x<0||y<0||x>=CELL||y>=CELL)?0:id[(y*CELL+x)*4+3]; this._edge=[]; for(let y=0;y<CELL;y++)for(let x=0;x<CELL;x++) if(A(x,y)>10&&(A(x-1,y)<10||A(x+1,y)<10||A(x,y-1)<10)) this._edge.push([x,y]); }
      let d=dt; if(this.hs>0){ this.hs-=dt; d=dt*0.05; }
      this.t+=d; const t=this.t; this.kick=Math.max(0,this.kick-d*26); this._pose();
      this.flash=Math.max(0,this.flash-dt/0.18); this.shAmp*=Math.pow(0.0008,dt); const sa=this.shAmp; this.shake.x=Math.round((this.r()-.5)*2*sa); this.shake.y=Math.round((this.r()-.5)*2*sa);
      for(const p of this.parts){ p.age+=d; p.x+=p.vx*d; p.y+=p.vy*d; p.vy+=p.g*d; if((p.k==='d'||p.k==='c')&&p.y>FY-1&&p.vy>0){ p.y=FY-1; p.vy*=-0.36; p.vx*=0.6; } }
      this.parts=this.parts.filter(p=>p.age<p.life); for(const r of this.rings) r.age+=d; this.rings=this.rings.filter(r=>r.age<r.life); this.flares=this.flares.filter(f=>(f.age+=d)<f.life);
      for(const s of this.scars) s.age+=d;
      ({rapid:this._uRapid,pierce:this._uPierce,scatter:this._uScatter,hawk:this._uHawk})[this.skill].call(this,dt,d,t);
      if(this.t>=this.duration){ this.running=false; this.offset.x=this.offset.y=0; this.shake.x=this.shake.y=0; }
    }
    _converge(d,hz,R2,spread){ const R=this.r, M=this.muz(); this.rate('cv',hz,d,()=>{ const an=R()*6.2832, dd=R2+R()*spread; this.parts.push({x:M[0]+Math.cos(an)*dd,y:M[1]+Math.sin(an)*dd*0.8,vx:-Math.cos(an)*dd*5,vy:-Math.sin(an)*dd*4,g:0,age:0,life:0.2,k:'f',r:1+R()*1.6,c:this.c}); }); }
    // ===== ยิงรัว =====
    _uRapid(dt,d,t){ const R=this.r, c=this.c, M=this.muz(), TS=[0.2,0.34,0.48];
      if(t>0.02&&t<1.2) this.aura(d,36,this.offset.x,this.offset.y,26);
      if(t<0.2) this._converge(d,160,16,10);
      for(let i=0;i<3;i++){ const ts=TS[i], y=this.TY+(i-1)*7, big=i===2;
        if(this.once('s'+i,ts)){ this.shots.push({t0:ts,y,big,mx:M[0],my:M[1]}); this.muzzle(big); this.kick=2+i*1.5; this.shAmp=Math.max(this.shAmp,0.9+i*1.6); }
        if(this.once('h'+i,ts+0.04)) this._hit(this.TX,y,big); }
      if(this.once('bighit',TS[2]+0.05)){ const x=this.TX,y=this.TY; this.flash=1.1; this.hs=0.09; this.shAmp=6;
        this.burst(x,y,64,115,3,7,12,0.8); this.sparks(x,y,56,200,30); this.debris(x,12,120); this.ring(x,y,3,34,1,0.35,2); this.ring(x,FY,4,60,0.3,0.55,2); this.ring(x,FY,2,40,0.3,0.45,2); this.flares.push({x,y,life:0.3,age:0,L:36,c}); }
      if(t>0.53&&t<0.93) this.pillar(this.TX,260*clamp(1-(t-0.53)/0.4),d,46,7);
      if(t>0.2&&t<1.3) this.rate('smk',26,d,()=>{ this.puff(M[0]-4+R()*18,M[1]-2,6+R()*14,-(6+R()*14),2+R()*2.5,0.9+R()*0.6,-6,'m'); });
    }
    // ===== ยิงทะลวงเกราะ =====
    _uPierce(dt,d,t){ const R=this.r, c=this.c, M=this.muz(), TF=0.28;
      if(t<TF){ const q=t/TF; this.aura(d,30+q*110,this.offset.x,this.offset.y,30); this._converge(d,60+q*260,20,12); this.shAmp=Math.max(this.shAmp,q*0.9); }
      if(this.once('fire',TF)){ this.hs=0.1; this.flash=0.95; this.shAmp=7; this.muzzle(true); this.muzzle(true); this.ring(M[0]+8,M[1],2,20,1,0.35,2); this.beam={t0:TF,x:M[0],y:M[1]};
        for(let i=0;i<24;i++) this.puff(CX-8+(R()-.5)*10,FY-2,-(30+R()*90),-(R()*22),2+R()*3,0.6+R()*0.5,-6,'m'); }
      this.px.forEach((x,i)=>{ if(this.once('ph'+i,TF+0.05+i*0.05)){ const y=this.TY, big=i===0;
        this._hit(x,y,big); this.burst(x,y,big?46:28,big?120:95,2.4,5.6,8,0.6); this.sparks(x,y,big?70:44,big?220:170,20); this.debris(x,big?14:9,150,[160,168,182]);
        for(let k=0;k<22;k++){ const an=k/22*6.2832; this.parts.push({x:x+Math.cos(an)*8,y:y+Math.sin(an)*8,vx:Math.cos(an)*100,vy:Math.sin(an)*100,g:0,age:0,life:0.38,k:'s',r:1,c}); }   // กรอบล็อกแตก
        this.ring(x,y,3,big?34:24,1,0.4,big?3:2); this.ring(x,FY,4,big?56:40,0.3,0.5,2); this.flares.push({x,y,life:big?0.34:0.22,age:0,L:big?44:28,c,x2:big}); this.scars.push({x,age:0,big});
        this.pillars.push({x,t0:t}); this.flash=Math.max(this.flash,big?1.1:0.6); this.hs=Math.max(this.hs,big?0.11:0.05); this.shAmp=Math.max(this.shAmp,big?7:4); } });
      for(const p of this.pillars){ const a=t-p.t0; if(a<0.4) this.pillar(p.x,260*clamp(1-a/0.4),d,50,6); }
      if(this.beam&&t>TF&&t<TF+0.3) this.rate('bm',200,d,()=>{ const x=this.beam.x+10+R()*(this.W-this.beam.x-10); this.puff(x,this.beam.y+(R()-.5)*6,(R()-.5)*20,(R()-.5)*30,1.2+R()*1.6,0.25,0); });
      if(t>TF+0.1&&t<1.9) this.rate('bs',34,d,()=>{ this.puff(M[0]+(R()-.5)*3,M[1]-1,4+R()*8,-(8+R()*16),1.6+R()*1.8,0.9+R()*0.7,-6,'m'); });
    }
    // ===== กระสุนแตกกระจาย =====
    _uScatter(dt,d,t){ const R=this.r, c=this.c, M=this.muz(), TS=0.15, N=9;
      if(t<TS) this._converge(d,150,14,10);
      if(t>0.02&&t<1.1) this.aura(d,30,this.offset.x,this.offset.y,26);
      if(this.once('fire',TS)){ this.flash=1; this.hs=0.09; this.shAmp=8; this.muzzle(true,-0.28); this.muzzle(true,0.28); this.ring(M[0]+8,M[1],2,22,1,0.32,2); this.ring(CX,FY,3,40,0.3,0.45,2);
        for(let i=0;i<N;i++){ const a=(i-(N-1)/2)/((N-1)/2); this.pel.push({t0:TS+i*0.006,mx:M[0],my:M[1],x1:this.TX+(i%3-1)*9+a*3,y1:this.TY+a*17+(R()-.5)*3,i}); }
        for(let i=0;i<20;i++) this.puff(CX-8+(R()-.5)*10,FY-2,-(30+R()*100),-(R()*24),2+R()*3,0.6+R()*0.5,-6,'m'); }
      if(t>TS&&t<TS+0.14) this.rate('fan',420,d,()=>{ const an=(R()-.5)*0.9, sp=150+R()*140; this.puff(M[0]+4,M[1],Math.cos(an)*sp,Math.sin(an)*sp*0.7,2+R()*3,0.2+R()*0.1,0); });
      this.pel.forEach(P=>{ if(this.once('p'+P.i,P.t0+0.05)){ const mid=P.i===4; this._hit(P.x1,P.y1,mid); this.burst(P.x1,P.y1,mid?40:12,mid?100:70,2.2,mid?5.4:3.4,8,0.5); this.scars.push({x:P.x1,age:0,big:false});
          for(let k=0;k<4;k++) this.puff(P.x1,FY-2-R()*6,70+R()*110,-(R()*10),1.6+R()*2,0.35,0,'m'); } });
      if(this.once('big',TS+0.1)){ const x=this.TX,y=this.TY; this.ring(x,y,3,40,1,0.35,2); this.ring(x,FY,4,66,0.3,0.55,2); this.ring(x,FY,2,46,0.3,0.45,2); this.sparks(x,y,60,200,30); this.debris(x,16,160); this.flares.push({x,y,life:0.3,age:0,L:36,c,x2:true}); this.shAmp=7; this.hs=Math.max(this.hs,0.1); this.flash=1.1; }
      if(t>TS+0.1&&t<TS+0.5) this.rate('kb',120,d,()=>{ this.puff(this.TX-14+R()*40,FY-3-R()*10,90+R()*110,-(R()*8),1.8+R()*2.2,0.3,0,'m'); });
      if(t>TS+0.2&&t<1.5) this.rate('smk',30,d,()=>{ this.puff(M[0]+R()*16,M[1]-2,6+R()*14,-(6+R()*14),2+R()*2.5,0.9+R()*0.6,-6,'m'); });
      if(t>0.55&&t<0.75) this.rate('land',90,d,()=>{ this.puff(CX-14+R()*18,FY-2,-(20+R()*50),-(R()*10),2+R()*2,0.4,0,'m'); });
    }
    // ===== ตาเหยี่ยว (บัฟ) =====
    _uHawk(dt,d,t){ const R=this.r, c=this.c;
      if(t>0.05&&(t<2.2||this.loop)) this.aura(d,(t<2.2?44:12),this.offset.x,this.offset.y,28);
      if(t<0.4) this._converge(d,120,18,8);
      if(this.once('go',0.4)){ this.flash=0.8; this.hs=0.05; this.shAmp=2; this.ring(CX,FY,4,60,0.3,0.55,2); this.ring(CX,FY,2,38,0.3,0.45,2); this.ring(this.eye()[0],this.eye()[1],3,30,1,0.35,2); this.flares.push({x:this.eye()[0],y:this.eye()[1],life:0.3,age:0,L:26,c,x2:true}); this.burst(this.eye()[0],this.eye()[1],26,80,2,4.4,6,0.5); this.sparks(this.eye()[0],this.eye()[1],26,110,20); }
      if(t>0.4&&t<1.0) this.pillar(CX,200*clamp(1-(t-0.4)/0.6),d,64,8);
      if(t>1.6&&this.loop) this.rate('tw',0.7,d,()=>{ this.flares.push({x:this.eye()[0]+this.offset.x,y:this.eye()[1],life:0.2,age:0,L:13,c,x2:true}); });
    }
    // ===== วาด =====
    _px(ctx,x,y,i,a){ ctx.fillStyle=fs(i,a); ctx.fillRect(Math.round(x),Math.round(y),1,1); }
    _disc(ctx,x,y,r,q,a,c=0){ x=Math.round(x); y=Math.round(y); const Rr=Math.ceil(r); for(let dy=-Rr;dy<=Rr;dy++)for(let dx=-Rr;dx<=Rr;dx++){ const dd=Math.sqrt(dx*dx+dy*dy); if(dd>r) continue; const tt=clamp(q*0.9+dd/r*0.5); ctx.fillStyle=fs(c+1+((tt*4.4)|0),a); ctx.fillRect(x+dx,y+dy,1,1); } }
    _line(ctx,x0,y0,x1,y1,i,a){ const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0))|0; for(let k=0;k<=n;k++){ const q=n?k/n:0; this._px(ctx,x0+(x1-x0)*q,y0+(y1-y0)*q,i,a); } }
    _reticle(ctx,x,y,rad,a,spin,lock){ const c=this.c, n=Math.max(20,Math.round(rad*3)); for(let i=0;i<n;i++){ if(i%3===2) continue; const an=i/n*6.2832+spin; this._px(ctx,x+Math.cos(an)*rad,y+Math.sin(an)*rad,c+(lock?0:2),a); }
      for(let k=0;k<4;k++){ const an=k*1.5708, cc=Math.cos(an), s=Math.sin(an); this._line(ctx,x+cc*(rad+5),y+s*(rad+5),x+cc*(rad*0.38),y+s*(rad*0.38),c+(lock?0:1),a); }
      for(let k=0;k<4;k++){ const an=k*1.5708+0.785, cc=Math.cos(an), s=Math.sin(an); this._line(ctx,x+cc*(rad+1),y+s*(rad+1),x+cc*(rad+4),y+s*(rad+4),c+3,a*0.8); }
      this._px(ctx,x,y,c,a); this._px(ctx,x-1,y,c+1,a*0.8); this._px(ctx,x+1,y,c+1,a*0.8); this._px(ctx,x,y-1,c+1,a*0.8); this._px(ctx,x,y+1,c+1,a*0.8); }
    drawBack(ctx,sprite){
      if(!this.running) return; const t=this.t, c=this.c, sk=this.skill;
      const circle=(cx,rad,a,spin,ticks)=>{ for(let i=0;i<ticks*3;i++){ if(i%3===2) continue; const an=i/(ticks*3)*6.2832+spin; this._px(ctx,cx+Math.cos(an)*rad,FY+Math.sin(an)*rad*0.3,c+(i%6<3?1:2),a); } for(let i=0;i<ticks;i++){ const an=i/ticks*6.2832+spin, cc=Math.cos(an), s=Math.sin(an)*0.3; this._line(ctx,cx+cc*(rad-3),FY+s*(rad-3),cx+cc*(rad+3),FY+s*(rad+3),c+1,a*0.9); } };
      if(sk==='rapid'&&t<1.3){ const q=clamp(t/0.25), a=q*clamp((1.3-t)/0.3); circle(this.TX,22*q+2,0.8*a,t*2.5,12); circle(this.TX,12*q+1,0.7*a,-t*3,8); }
      if(sk==='pierce'&&t<1.4){ const q=clamp(t/0.25), a=q*clamp((1.4-t)/0.3); for(const x of this.px) circle(x,18*q+2,0.75*a,t*2,12); circle(CX,20*q+3,0.8*a,-t*2,12); }
      if(sk==='scatter'&&t<1.3){ const q=clamp(t/0.2), a=q*clamp((1.3-t)/0.3); circle(this.TX,30*q+2,0.7*a,t*1.6,16); circle(this.TX,17*q+1,0.7*a,-t*2.2,10); }
      if(sk==='hawk'){ const q=clamp(t/0.5), a=q*(this.loop||t<2.0?1:clamp((2.4-t)/0.4))*(this.loop&&t>2.0?0.55:1), pulse=0.7+0.3*Math.sin(t*8);
        circle(CX,26*q+4,a*pulse,t*1.2,16); circle(CX,16*q+2,a*0.9,-t*1.9,10); circle(CX,7*q,a*0.8,t*3,6);
        ctx.save(); ctx.globalCompositeOperation='lighter'; for(let dy=-6;dy<=6;dy++){ const w=Math.round(26*Math.sqrt(Math.max(0,1-(dy/6.5)**2))*q); if(w<1) continue; ctx.fillStyle=`rgba(${GLOW[c][0]},${0.07*a*pulse})`; ctx.fillRect(CX-w,FY+dy,w*2,1); } ctx.restore(); }
      for(const s of this.scars){ const k=clamp(s.age/1.4), a=(1-k*0.8), rx=s.big?14:7, ry=s.big?3.5:2; for(let u=0;u<6.2832;u+=0.15){ this._px(ctx,s.x+Math.cos(u)*rx,FY+2+Math.sin(u)*ry+1,5,a*0.55); } for(let u=0;u<6.2832;u+=0.3){ this._px(ctx,s.x+Math.cos(u)*rx*0.6,FY+2+Math.sin(u)*ry*0.6,c+(k<0.4?2:4),a*0.6); } }
    }
    draw(ctx,sprite){
      if(!this.running) return; const t=this.t, c=this.c, M=this.muz(), mx=M[0], my=M[1];
      for(const p of this.parts){ if(p.k!=='m') continue; const q=p.age/p.life, rx=Math.max(1,Math.round(p.r*(1+q*0.9))), ry=Math.max(1,Math.round(rx*0.75)), px0=Math.round(p.x), py0=Math.round(p.y);
        for(let dy=-ry;dy<=ry;dy++)for(let dx=-rx;dx<=rx;dx++){ const e=(dx/rx)**2+(dy/ry)**2; if(e>1) continue; if(e>0.55&&((dx+dy)&1)) continue; ctx.fillStyle=e<0.45?`rgba(170,165,160,${0.3*(1-q)})`:`rgba(110,106,106,${0.26*(1-q)})`; ctx.fillRect(px0+dx,py0+dy,1,1); } }
      for(const rg of this.rings){ const q=rg.age/rg.life, rad=rg.rad+(rg.rad2-rg.rad)*eo(q), a=(1-q)*rg.a*clamp(q*7), cc=rg.c||0; for(let th=0;th<rg.th;th++){ const rr=rad-th, n=Math.max(24,Math.round(rr*2.4)); for(let i=0;i<n;i++){ const an=i/n*6.2832; this._px(ctx,rg.x+Math.cos(an)*rr,rg.y+Math.sin(an)*rr*rg.sq,cc+(th===0?(q<0.4?0:2):(q<0.5?3:4)),a*(th===0?1:0.8)); } } }
      // กรอบล็อกเป้า
      const sk=this.skill;
      if(sk==='rapid'&&t>0.02&&t<1.2){ this._reticle(ctx,this.TX,this.TY,14+Math.sin(t*12)*0.8,clamp(t/0.15)*0.85*clamp((1.2-t)/0.2),t*1.5,t>0.2); }
      if(sk==='pierce'&&t<0.32){ const q=clamp(t/0.26), rad=26-16*eo(q), lock=t>0.2; this.px.forEach((x,i)=>this._reticle(ctx,x,this.TY,rad*(i?0.7:1),clamp(t/0.08)*(lock&&Math.floor(t*40)%2?0.5:1),t*0.8*(1-q),lock));
        for(let x=mx+6;x<this.W-2;x+=3){ if(lock||((x+Math.floor(t*50))%6<3)) this._px(ctx,x,my,lock?c+1:c+3,lock?0.8:0.5*clamp(t/0.1)); } }
      if(sk==='hawk'&&t>0.3){ const q=clamp((t-0.4)/0.4), rad=8+18*(1-eo(q)), end=this.loop||t<2.0?1:clamp((2.4-t)/0.4), a=clamp((t-0.3)/0.1)*end*(this.loop&&t>2.0?(0.5+0.4*Math.sin(t*4)):1); this._reticle(ctx,this.eye()[0]+this.offset.x,this.eye()[1]+this.offset.y,rad,a,t*1.6,t>0.8); }
      ctx.save(); ctx.globalCompositeOperation='lighter';
      const nf=this.parts.reduce((n,p)=>n+(p.k==='f'),0), df=Math.min(1,150/Math.max(1,nf)); for(const p of this.parts){ if(p.k!=='f') continue; const q=p.age/p.life; this._disc(ctx,p.x,p.y,Math.max(0.6,p.r*Math.pow(1-q,0.6)),q,Math.min(1,(1-q)*1.5)*0.6*df,p.c||0); }
      const glow=(x,y,r,a)=>{ const gg=GLOW[c]; const g=ctx.createRadialGradient(x,y,0,x,y,r); g.addColorStop(0,`rgba(${gg[0]},${a})`); g.addColorStop(1,`rgba(${gg[1]},0)`); ctx.fillStyle=g; ctx.fillRect(x-r,y-r,r*2,r*2); };
      if((sk==='rapid'&&t<0.2)||(sk==='scatter'&&t<0.15)||(sk==='pierce'&&t<0.28)){ const tt=sk==='pierce'?0.28:(sk==='rapid'?0.2:0.15), q=t/tt; glow(mx,my,5+q*13,0.25+0.55*q); }
      // ทางกระสุนยิงรัว
      for(const sh of this.shots){ const age=t-sh.t0; if(age<0||age>0.16) continue; const big=sh.big, spd=big?1800:1500, x0=sh.mx, head=Math.min(this.TX+(big?40:0),x0+age*spd), tail=Math.max(x0,head-(big?60:34)), a=age<0.07?1:Math.max(0,1-(age-0.07)/0.09);
        const yAt=x=>sh.my+(sh.y-sh.my)*clamp((x-x0)/(this.TX-x0)); const th=big?3:1; for(let dy=-th;dy<=th;dy++){ this._line(ctx,tail,yAt(tail)+dy,head,yAt(head)+dy,c+(Math.abs(dy)===th&&th>0?3:(Math.abs(dy)>0?2:0)),a*(Math.abs(dy)>0?0.7:1)); }
        glow(head,yAt(head),big?12:6,0.6*a); }
      // เม็ดกระสุนพัด
      for(const P of this.pel){ const age=t-P.t0; if(age<0||age>0.16) continue; const L=Math.hypot(P.x1-P.mx,P.y1-P.my), spd=1400, hd=Math.min(L,age*spd), tl=Math.max(0,hd-26), a=age<0.08?1:Math.max(0,1-(age-0.08)/0.08), ux=(P.x1-P.mx)/L, uy=(P.y1-P.my)/L;
        this._line(ctx,P.mx+ux*tl,P.my+uy*tl,P.mx+ux*hd,P.my+uy*hd,c+(P.i%2?1:0),a); this._line(ctx,P.mx+ux*tl,P.my+uy*tl+1,P.mx+ux*hd,P.my+uy*hd+1,c+3,a*0.55); }
      // ลำแสงทะลวง
      if(this.beam){ const age=t-this.beam.t0, life=0.34; if(age>=0&&age<life){ const q=age/life, a=1-q, th=Math.max(0,Math.round(5*(1-q*0.7))), bx=this.beam.x, by=this.beam.y;
          for(let dy=-th-1;dy<=th+1;dy++){ const dd=Math.abs(dy), col=dd===0?0:(dd<=1?1:(dd<=th?2:3)); this._line(ctx,bx+3,by+dy,this.W+4,by+dy,c+col,a*(dd>th?0.45:(dd>1?0.7:1))); }
          for(let k=0;k<14;k++){ const x=bx+10+((k*17+age*1100)%(this.W-bx)), rr=3+q*5+(k%3); for(let s=-rr;s<=rr;s++){ const yy=by+s, xx=x+Math.round(Math.abs(s)*0.25); this._px(ctx,xx,yy,c+(k%2?1:2),a*0.8*(1-Math.abs(s)/(rr+1))); } }
          glow(bx+40,by,40,0.4*a); } }
      for(const f of this.flares){ const q=f.age/f.life, L=f.L*(0.4+q*0.9), a=(1-q), cc=f.c||0, ang=f.ang||0;
        for(let k=0;k<8;k++){ const an=k*0.7854+ang, len=L*(k%2?0.5:1); for(let s=2;s<len;s++){ this._px(ctx,f.x+Math.cos(an)*s,f.y+Math.sin(an)*s*0.9,cc+(s<len*0.5?0:1),a*(1-s/len)); } }
        if(f.x2){ this._line(ctx,f.x-L,f.y+L*0.7,f.x+L,f.y-L*0.7,cc,a); this._line(ctx,f.x-L,f.y-L*0.7,f.x+L,f.y+L*0.7,cc,a); }
        glow(f.x,f.y,L*0.7,0.8*a); }
      ctx.restore();
      for(const p of this.parts){ const q=p.age/p.life;
        if(p.k==='s'){ const cc=p.c||0; this._px(ctx,p.x,p.y,cc+(q<0.4?0:(q<0.7?1:2)),1-q); this._px(ctx,p.x-p.vx*0.02,p.y-p.vy*0.02,cc+2,0.7*(1-q)); }
        else if(p.k==='d'){ const col=p.col, hot=q<0.12; ctx.fillStyle=col?`rgba(${col[0]},${col[1]},${col[2]},${1-q*0.6})`:`rgba(${hot?'255,170,70':'100,66,44'},${1-q*0.6})`; ctx.fillRect(Math.round(p.x),Math.round(p.y),p.r,p.r); }
        else if(p.k==='c'){ ctx.fillStyle=`rgba(232,184,70,${Math.min(1,(1-q)*2)})`; ctx.fillRect(Math.round(p.x),Math.round(p.y),2,1); ctx.fillStyle=`rgba(255,235,150,${Math.min(1,(1-q)*2)})`; ctx.fillRect(Math.round(p.x),Math.round(p.y),1,1); } }
      if(this.flash>0){ ctx.save(); ctx.globalCompositeOperation='lighter'; this._veil(ctx,FLASH[c],0.42*Math.min(1,this.flash)); ctx.restore(); }
    }
}
