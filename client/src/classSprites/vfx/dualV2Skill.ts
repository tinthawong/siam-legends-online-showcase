// @ts-nocheck — ไฟล์เอฟเฟกต์จากผู้ใช้ (vfx.js) แปลงเป็นโมดูลโดยไม่แก้โค้ด (Canvas 2D พิกเซลอาร์ต)
// DualV2SkillVfx "เวอร์สุด" — ดาบคู่ V2 (Lv.60) 4 สกิล (Canvas 2D พิกเซลอาร์ต 1 หน่วย = 1 พิกเซลเกม)
//   'sky'    ฟันฟ้าแยกเมฆ   : ย่อตัว กระโดดสูง ฟันไขว้กลางอากาศเป็นรอย X ยักษ์ ท้องฟ้าแตกร้าว ลำแสง X ตกใส่พื้น หลุมระเบิด+พื้นแยก
//   'rush'   ดาบเส้นใหญ่รัว    : พุ่งประชิด ฟันเส้นดาบยักษ์ 8 ครั้งรัวสลับไฟ/น้ำแข็ง แล้วฟันกากบาทเต็มจอปิดท้าย พื้นแยก
//   'nova'   อสุรานฤมิต (ปิดเกม) : เวลาหยุด จอเป็นขาวดำ เงาโคลน 8 ตัวล้อมเป้า ฟันพร้อมกัน ตัวจริงโผล่ฟันไขว้ปิดท้าย
//   'spirit' ดาบวิญญาณคู่ (บัฟ)  : ดาบโปร่งใส 2 เล่มลอยข้างตัว ฟันตามทุกวินาที · opts.loop=true ค้างจนสั่ง fx.stop()
// ออกแบบหันขวา (E) — ทิศซ้ายให้เกมกลับด้านทั้งฉาก · เอฟเฟ็กต์เป็นโค้ดทั้งหมด (ไม่ฝังในสไปรต์)
// ผืนผ้าใบ 192x112 · ตัวละคร (เซลล์ 64) วางที่ (CX-32+offset.x, SY+offset.y) · CX=72 เท้า y=88 · ใช้ fx.spriteAlpha กับสไปรต์ (หายตัว/ปรากฏ)
// ใช้: fx.start(); ทุกเฟรม: fx.update(dt,sprite); ctx.translate(fx.shake.x,fx.shake.y); fx.drawBack(ctx,sprite);
//   ctx.globalAlpha=fx.spriteAlpha; วาดตัวละคร; ctx.globalAlpha=1; fx.draw(ctx,sprite)
// ท่าตัวละคร: fx.poseKey() = DW_A(ย่อ) DW_B(กางแขน) DW_C(ไขว้) DW_D(ฟันลง) IDLE · BF/CF = กลับด้าน (ลวงตาหมุนตัว)
const CX=72, SY=35, FY=88, TX=CX+44, TY=64, W=192, H=112;
  const PAL=[
    [[255,248,255],[226,196,255],[178,110,255],[128,60,225],[84,34,150],[44,18,84]],     // 0 ม่วงเงา
    [[255,250,250],[255,206,208],[255,110,125],[225,45,80],[148,24,56],[80,12,30]],       // 1 แดงชาด
    [[255,252,230],[255,236,160],[255,205,70],[240,160,30],[170,98,16],[90,48,10]],       // 2 ทอง
    [[255,250,225],[255,226,150],[255,172,60],[240,100,30],[170,50,20],[90,24,14]],       // 3 ไฟ
    [[250,255,255],[200,246,255],[120,214,250],[60,150,232],[36,86,172],[18,40,102]] ];   // 4 น้ำแข็ง
  export const DUR={sky:2.4,rush:2.4,nova:3.4,spirit:3.2};
  export const NAME={sky:'ฟันฟ้าแยกเมฆ',rush:'ดาบเส้นใหญ่รัว',nova:'อสุรานฤมิต',spirit:'ดาบวิญญาณคู่ (บัฟ)'};
  // pal 8 = สลับม่วง/แดง · pal 9 = สลับไฟ/น้ำแข็ง
  const mx=(R,p)=>p===8?(R()<0.35?1:0):p===9?(R()<0.5?3:4):p;
  function rng(seed){ let a=seed>>>0; return ()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)), eo=q=>1-Math.pow(1-q,3), ei=q=>q*q*q;
  const STY=PAL.map(P=>P.map(c=>Array.from({length:9},(_,k)=>`rgba(${c[0]},${c[1]},${c[2]},${k/8})`)));
  const fs=(pi,i,a)=>STY[pi][Math.max(0,Math.min(5,i))][Math.max(0,Math.min(8,Math.round(a*8)))];

  export class DualV2SkillVfx {
    constructor(skill='sky', seed=5, opts={}){ this.dashTo=opts.dashTo!=null?opts.dashTo:null; this.skill=skill; this.seed=seed; this.loop=!!opts.loop; this.running=false; this.shake={x:0,y:0}; this.offset={x:0,y:0}; this.spriteAlpha=1;
      this.W=opts.w||192; this.H=opts.h||112; this.tilePx=opts.tilePx||32; this.reach=opts.reach||7*this.tilePx; this.hostScreenFx=!!opts.hostScreenFx; this.primaryFirst=!!opts.primaryFirst;
      this.screenFx={flash:0,tint:'210,170,255',desat:0,dim:0,skyDim:0};
      this.setTargets(opts.targets); this.reset(); }
    // targets = ศัตรูจริง [{x: พิกเซลข้างหน้า(+)/หลัง(−)ตัวละคร, y: ความสูงกึ่งกลางตัวเหนือพื้น}] · เป้าหลัก = ตัวที่ใกล้สุดข้างหน้า · ที่เหลือโดนด้วย · ไม่ส่ง = เป้าจำลอง 1 ตัวหน้า 44px
    setTargets(list){ let L=(list&&list.length?list:[{x:44,y:24}]).filter(t=>t.x>-24&&t.x<=this.reach); if(!L.length) L=[{x:Math.min(44,this.reach),y:24}];
      const fwd=L.filter(t=>t.x>=0).sort((a,b)=>a.x-b.x), back=L.filter(t=>t.x<0); const prim=(this.primaryFirst?L[0]:(fwd[0]||back[0])); const rest=L.filter(t=>t!==prim);
      this.prim=prim; this.TX=CX+prim.x; this.TY=FY-prim.y; this.others=rest.map(t=>({x:CX+t.x,y:FY-t.y})); this.dashX=this.dashTo!=null?this.dashTo:Math.max(0,Math.min(90,Math.round(prim.x-10))); }
    static get DURATION(){ return DUR; } static get NAMES(){ return NAME; } static get SIZE(){ return {w:W,h:H,cx:CX,sy:SY,cell:64}; }
    reset(){ this.r=rng(this.seed); this.t=0; this.parts=[]; this.fired={}; this.acc={}; this.flash=0; this.shAmp=0; this.hs=0; this.fz=0; this.rings=[]; this.flares=[]; this.slashes=[]; this.cracks=[]; this.tend=[]; this.lines=[]; this.beams=[]; this.skyCr=[]; this.crys=[]; this.clones=[]; this._edge=null; this.swn=-1; this.swingT=-9; this.stopAt=null; }
    start(){ this.reset(); this.running=true; this._pose(); }
    stop(){ if(this.running&&this.stopAt===null) this.stopAt=this.t; }
    get active(){ return this.running; } get duration(){ return this.loop&&this.skill==='spirit'?Infinity:DUR[this.skill]; }
    once(k,tt){ if(this.t>=tt&&!this.fired[k]){ this.fired[k]=1; return true;} return false; }
    rate(k,hz,dt,fn){ this.acc[k]=(this.acc[k]||0)+hz*dt; while(this.acc[k]>=1){ this.acc[k]-=1; fn(); } }
    poseKey(){ const t=this.t, s=this.skill;
      if(s==='sky'){ if(t<0.22) return 'DW_A'; if(t<0.62) return 'DW_B'; if(t<0.82) return 'DW_C'; if(t<1.25) return 'DW_D'; }
      else if(s==='rush'){ if(t<0.2) return 'DW_A'; if(t<0.34) return 'DW_D'; if(t<1.3) return ['DW_B','DW_C','DW_BF','DW_CF'][Math.floor((t-0.34)/0.05)%4]; if(t<1.55) return 'DW_D'; }
      else if(s==='nova'){ if(t<0.28) return 'DW_A'; if(t>=0.88&&t<1.08) return 'DW_C'; if(t>=1.08&&t<1.6) return 'DW_D'; }
      return 'IDLE'; }
    _pose(){ const t=this.t, o=this.offset, s=this.skill; o.x=0; o.y=0; this.spriteAlpha=1;
      if(s==='sky'){ if(t<0.22) o.y=Math.round(2*t/0.22); else if(t<0.5) o.y=-Math.round(34*eo((t-0.22)/0.28)); else if(t<0.64) o.y=-34; else if(t<0.84) o.y=-Math.round(34*(1-ei((t-0.64)/0.2))); else if(t<1.2) o.x=Math.round(Math.min(5,(t-0.84)*30)); else o.x=Math.round(5*(1-clamp((t-1.2)/0.5))); }
      else if(s==='rush'){ if(t<0.2) o.y=Math.round(2*t/0.2); else if(t<0.3) o.x=Math.round(this.dashX*eo((t-0.2)/0.1)); else if(t<1.7){ o.x=this.dashX+Math.round(Math.sin(t*37)*1.5); o.y=-Math.round(Math.abs(Math.sin(t*26))*2); } else o.x=this.dashX; }   // ไม่ถอยกลับ (SKILL_BLINK)
      else if(s==='nova'){ if(t<0.28) o.y=Math.round(2*t/0.28); else if(t<0.88){ this.spriteAlpha=0; } else { o.x=this.dashTo!=null?this.dashTo:this.TX-CX; this.spriteAlpha=clamp((t-0.88)/0.06); } }   // อยู่ที่เป้า ไม่วาบกลับ (SKILL_BLINK)
      else { o.y=Math.round(Math.sin(this.t*2.4)*1.2); } }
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
      this.flash=Math.max(0,this.flash-dt/0.18); this.screenFx.flash=Math.min(1,this.flash); this.screenFx.tint=this.skill==='rush'?'255,220,190':'210,170,255'; this.shAmp*=Math.pow(0.0008,dt); const sa=this.shAmp; this.shake.x=Math.round((this.r()-.5)*2*sa); this.shake.y=Math.round((this.r()-.5)*2*sa);
      for(const p of this.parts){ p.age+=pd; p.x+=p.vx*pd; p.y+=p.vy*pd; p.vy+=p.g*pd; if(p.k==='d'&&p.y>FY-1&&p.vy>0){ p.y=FY-1; p.vy*=-0.38; p.vx*=0.6; } }
      this.parts=this.parts.filter(p=>p.age<p.life); for(const r of this.rings) r.age+=pd; this.rings=this.rings.filter(r=>r.age<r.life);
      this.flares=this.flares.filter(f=>(f.age+=pd)<f.life); this.slashes=this.slashes.filter(s=>t-s.t0<s.life);
      ({sky:this._uSky,rush:this._uRush,nova:this._uNova,spirit:this._uSpirit})[this.skill].call(this,dt,d,t);
      const end=this.skill==='spirit'?(this.loop?(this.stopAt!==null&&t>=this.stopAt+0.4):t>=DUR.spirit):t>=DUR[this.skill];
      if(end){ this.running=false; this.offset.x=this.offset.y=0; this.shake.x=this.shake.y=0; this.spriteAlpha=1; }
    }
    // ===== ฟันฟ้าแยกเมฆ =====
    _uSky(dt,d,t){ const R=this.r, SX=this.TX+4, SC=34;
      if(t<0.22){ const q=t/0.22; this.aura(d,60+q*140,this.offset.x,this.offset.y,28,8); this.rate('gt',140*q,d,()=>{ const an=R()*6.2832, dd=22+R()*8; this.parts.push({x:CX+Math.cos(an)*dd,y:FY-4+Math.sin(an)*dd*0.3-R()*30,vx:-Math.cos(an)*dd*4,vy:-Math.sin(an)*dd*1.2,g:0,age:0,life:0.25,k:'f',r:1.5+R()*1.5,pal:R()<0.3?1:0}); }); }
      if(this.once('jump',0.22)){ this.flash=0.35; this.shAmp=2; this.ring(CX,FY,3,36,0.3,0.4,2,1); this.ring(CX,FY,2,22,0.3,0.3,2,0); this.burst(CX,FY-2,24,80,2,4.5,3,0.45,8); this.debris(CX,6,90); this.smoke(CX,FY-4,6,24); }
      if(t>0.22&&t<0.6){ this.rate('tr',220,d,()=>{ this.puff(CX-4+(R()-.5)*10,FY-26+this.offset.y+(R()-.5)*34,(R()-.5)*10,30+R()*30,1.6+R()*2.2,0.3,0,'f',mx(R,8)); }); this.rate('wd',110,d,()=>{ this.puff(CX+(R()-.5)*30,FY-2,(R()-.5)*60,-(R()*14),2+R()*2,0.4,-6,'m'); }); }
      if(this.once('s1',0.5)){ this.slashes.push({t0:0.5,x:SX,y:SC,ang:0.62,L:150,life:0.55,pal:0}); this.flares.push({x:SX,y:SC,life:0.25,age:0,L:30,pal:0}); this.flash=0.7; this.shAmp=3; this.hs=0.05; this.sparks(SX,SC,26,150,10,8); }
      if(this.once('s2',0.57)){ this.slashes.push({t0:0.57,x:SX,y:SC,ang:-0.62,L:150,life:0.55,pal:1}); this.flares.push({x:SX,y:SC,life:0.32,age:0,L:46,pal:1,cross:true}); this.flash=1.0; this.shAmp=5; this.hs=0.07; this.burst(SX,SC,60,110,2.5,5.5,4,0.6,8); this.sparks(SX,SC,40,200,10,8); this.ring(SX,SC,3,44,1.0,0.4,3,0); }
      if(this.once('crk',0.64)){ const cr=rng(23); for(let k=0;k<9;k++){ const an=k/9*6.2832+(cr()-.5)*0.35, pts=[[SX,SC]]; let x=SX,y=SC; for(let s=0;s<22;s++){ const st=7+cr()*5; x+=Math.cos(an)*st+(cr()-.5)*5; y+=Math.sin(an)*st+(cr()-.5)*5; pts.push([x,y]); if(x<-10||x>this.W+10||y<-10||y>FY-8) break; } this.skyCr.push({pts,t0:0.64+k*0.01,pal:k%3===0?1:0}); } }
      if(t>0.64&&t<1.0) this.rate('skp',90,d,()=>{ this.puff(R()*this.W,R()*60,(R()-.5)*20,30+R()*40,1.2+R()*1.6,0.45,20,'f',mx(R,8)); });
      if(this.once('drop',0.78)){ this.others.forEach(o=>this.beams.push({t0:0.8,x:o.x,life:0.3,pal:0})); this.beams.push({t0:0.78,x:this.TX,life:0.34,pal:0}); this.beams.push({t0:0.8,x:this.TX-14,life:0.3,pal:1}); this.beams.push({t0:0.8,x:this.TX+14,life:0.3,pal:1}); this.flash=0.6; }
      if(this.once('land',0.84)){ this.ring(CX+4,FY,3,30,0.3,0.35,2,1); this.burst(CX+4,FY-2,20,70,2,4,2,0.4,8); this.smoke(CX+4,FY-4,6,20); this.shAmp=Math.max(this.shAmp,2); }
      if(this.once('imp',0.86)){ const x=this.TX,y=this.TY; this.flash=1.3; this.hs=0.12; this.shAmp=10;
        this.burst(x,y,110,135,3,7.5,14,0.9,8); this.sparks(x,y,100,240,25,8); this.debris(x,16,170); this.burst(x,y,40,90,2.5,5,10,0.7,2);
        this.ring(x,y,3,42,1.0,0.42,3,0); this.ring(x,y,2,28,1.0,0.32,2,1); this.ring(x,y,2,18,1.0,0.25,2,2); this.ring(x,FY,4,74,0.3,0.6,3,0); this.ring(x,FY,2,50,0.3,0.5,2,1);
        this.flares.push({x,y,life:0.36,age:0,L:52,pal:0,cross:true}); this.flares.push({x,y,life:0.28,age:0,L:30,pal:2});
        this._groundCrack(x,1,this.W-x+6,0,0.86); this._groundCrack(x,-1,x+6,1,0.86);
        for(let k=0;k<10;k++) this.tend.push({t0:0.86,x,y,ang:k/10*6.2832+(R()-.5)*0.4,L:28+R()*32,pal:k%3===0?1:0}); }
      this.others.forEach((o,i)=>{ if(this.once('o'+i,0.9+i*0.05)){ this.burst(o.x,o.y,40,105,2.5,5.5,10,0.65,8); this.sparks(o.x,o.y,40,200,20,8); this.ring(o.x,o.y,2,28,1.0,0.32,2,0); this.ring(o.x,FY,3,40,0.3,0.45,2,1); this.flares.push({x:o.x,y:o.y,life:0.28,age:0,L:28,pal:0,cross:true}); this.shAmp=Math.max(this.shAmp,4); } if(this.t>0.9+i*0.05&&this.t<1.2+i*0.05) this.pillar(o.x,200*clamp(1-(this.t-0.9-i*0.05)/0.3),d,36,5,8); });
      for(const [i,tx,tt] of [[0,this.TX-26,0.9],[1,this.TX+26,0.95],[2,this.TX-52,1.0],[3,this.TX+54,1.05]]){ if(this.once('er'+i,tt)){ this.ring(tx,FY,3,26,0.3,0.4,2,i%2); this.sparks(tx,FY-8,24,150,50,8); this.shAmp=Math.max(this.shAmp,2.5); this.flares.push({x:tx,y:FY-20,life:0.2,age:0,L:20,pal:i%2}); } if(t>tt&&t<tt+0.4) this.pillar(tx,240*clamp(1-(t-tt)/0.4),d,40+((i*7)%12),6,8); }
      if(t>0.86&&t<1.3) this.pillar(this.TX,320*clamp(1-(t-0.86)/0.44),d,58,8,8);
      if(t>1.0&&t<2.0) this.rate('smk',46,d,()=>{ this.smoke(this.TX-20+R()*80,FY-6,1,8); });
    }
    // ===== พายุเพลิงน้ำแข็ง =====
    _spinAmt(t){ return clamp((t-0.25)/0.25)*(t>1.55?clamp(1-(t-1.55)/0.25):1); }
    _uRush(dt,d,t){ const R=this.r;
      if(t<0.2){ const q=t/0.2; this.aura(d,60+q*150,this.offset.x,this.offset.y,26,9); this.rate('gt',150*q,d,()=>{ const an=R()*6.2832, dd=22+R()*8; this.parts.push({x:CX+Math.cos(an)*dd,y:FY-4+Math.sin(an)*dd*0.3-R()*30,vx:-Math.cos(an)*dd*4,vy:-Math.sin(an)*dd*1.2,g:0,age:0,life:0.25,k:'f',r:1.5+R()*1.5,pal:R()<0.5?3:4}); }); }
      if(this.once('dash',0.2)){ this.flash=0.4; this.ring(CX,FY,3,34,0.3,0.4,2,3); this.ring(CX,FY,2,22,0.3,0.3,2,4); this.burst(CX,FY-2,22,80,2,4,2,0.4,9); this.smoke(CX,FY-4,8,26); }
      if(t>0.2&&t<0.34){ this.rate('dt',320,d,()=>{ this.puff(CX+R()*30,FY-12-R()*30,-(30+R()*40),(R()-.5)*16,1.8+R()*2.2,0.28,0,'f',mx(R,9)); }); this.rate('dg',150,d,()=>{ this.puff(CX+R()*30,FY-2,-(20+R()*40),-(R()*14),2+R()*2,0.5,-6,'m'); }); }
      const AN=[-0.95,0.55,-0.3,0.98,-0.7,0.2,-1.12,0.74], JX=[-6,8,-10,4,10,-4,6,-8], JY=[-8,6,-2,-10,8,2,-6,10];
      for(let i=0;i<8;i++){ const ts=0.34+i*0.12; if(this.once('sl'+i,ts)){ const pal=i%2?4:3, x=this.TX-2+JX[i], y=this.TY-8+JY[i];
          this.slashes.push({t0:ts,x,y,ang:AN[i],L:150+(i%3)*10,life:0.5,pal,th:3},{t0:ts+0.02,x,y,ang:AN[i]+0.08,L:110,life:0.4,pal:2,th:1});
          this._hit(x,y,true,pal); this.others.forEach(o=>this._hit(o.x+(R()-.5)*6,o.y+(R()-.5)*8,false,pal)); this.flares.push({x,y,life:0.2,age:0,L:26,pal}); this.shAmp=Math.max(this.shAmp,3); this.hs=Math.max(this.hs,0.025);
          this.sparks(x,y,14,170,20,pal); this.debris(this.TX,2,120); } }
      if(this.once('fin',1.32)){ const x=this.TX,y=this.TY; this.flash=1.4; this.hs=0.12; this.shAmp=11;
        this.slashes.push({t0:1.32,x,y,ang:-0.72,L:230,life:0.6,pal:3,th:4},{t0:1.32,x,y,ang:0.72,L:230,life:0.6,pal:4,th:4},{t0:1.34,x,y,ang:0,L:190,life:0.4,pal:2,th:2});
        this.burst(x,y,120,140,3,8,14,0.95,9); this.sparks(x,y,110,250,25,9); this.debris(x,18,180);
        this.ring(x,y,3,54,1.0,0.45,3,3); this.ring(x,y,2,36,1.0,0.35,2,4); this.ring(x,FY,4,88,0.3,0.65,3,3); this.ring(x,FY,2,62,0.3,0.55,2,4);
        this.others.forEach((o,i)=>{ this.burst(o.x,o.y,44,105,2.5,5.5,10,0.7,9); this.sparks(o.x,o.y,40,210,20,9); this.ring(o.x,FY,3,42,0.3,0.45,2,i%2?4:3); this.flares.push({x:o.x,y:o.y,life:0.3,age:0,L:30,pal:2,cross:true}); }); this.flares.push({x,y,life:0.4,age:0,L:60,pal:2,cross:true}); this._groundCrack(x,1,this.W-x+6,3,1.32); this._groundCrack(x,-1,x+6,4,1.32);
        for(let k=0;k<12;k++) this.tend.push({t0:1.32,x,y,ang:k/12*6.2832+(R()-.5)*0.4,L:30+R()*36,pal:k%2?4:3}); }
      if(t>1.32&&t<1.8) this.pillar(this.TX,330*clamp(1-(t-1.32)/0.48),d,60,9,9);
      if(t>1.4&&t<2.2) this.rate('smk',44,d,()=>{ this.smoke(this.TX-24+R()*80,FY-6,1,8); });
      if(this.once('ret',1.7)){ this.flash=0.3; this.ring(CX+34,FY,3,26,0.3,0.35,2,4); this.burst(CX+34,FY-20,16,60,2,4,4,0.4,9); }
    }
    // ===== อสุรานฤมิต =====
    _uNova(dt,d,t){ const R=this.r;
      if(t<0.28){ const q=t/0.28; this.aura(d,60+q*160,this.offset.x,this.offset.y,26,8); this.rate('gt',160*q,d,()=>{ const an=R()*6.2832, dd=22+R()*8; this.parts.push({x:CX+Math.cos(an)*dd,y:FY-4+Math.sin(an)*dd*0.3-R()*30,vx:-Math.cos(an)*dd*4,vy:-Math.sin(an)*dd*1.2,g:0,age:0,life:0.25,k:'f',r:1.5+R()*1.5,pal:R()<0.4?2:0}); }); }
      if(this.once('frz',0.28)){ this.fz=1; this.flash=0.7; this.shAmp=1.5; this.ring(CX,FY,3,46,0.3,0.45,3,2); this.ring(CX,FY,2,30,0.3,0.4,2,0); this.sparks(CX,FY-26,30,120,20,2); this.burst(CX,FY-28,30,80,2.5,5,6,0.5,8);
        for(let i=0;i<8;i++){ const a=i*0.7854+0.3; this.clones.push({x:this.TX+Math.cos(a)*38,y:Math.sin(a)*7,on:0.34+i*0.045,pal:i%2?1:0}); } }
      for(let i=0;i<8;i++){ const c=this.clones[i]; if(c&&this.once('c'+i,c.on)){ this.lines.push({t0:c.on,x0:c.x,y0:FY-26+c.y,x1:this.TX,y1:this.TY,pal:c.pal,life:0.5}); this.flares.push({x:c.x,y:FY-26+c.y,life:0.16,age:0,L:14,pal:c.pal}); this.sparks(c.x,FY-26+c.y,8,70,10,8); } }
      if(this.once('unf',0.76)){ this.fz=0; this.flash=1.5; this.hs=0.13; this.shAmp=10; const x=this.TX,y=this.TY;
        this.burst(x,y,110,135,3,7.5,14,0.9,8); this.burst(x,y,50,100,2.5,5.5,12,0.7,2); this.sparks(x,y,110,240,25,8); this.sparks(x,y,50,200,25,2); this.debris(x,16,170);
        this.ring(x,y,3,44,1.0,0.42,3,0); this.ring(x,y,2,30,1.0,0.32,2,1); this.ring(x,y,2,20,1.0,0.26,2,2); this.ring(x,FY,4,78,0.3,0.6,3,2);
        this.flares.push({x,y,life:0.38,age:0,L:54,pal:0,cross:true}); this.flares.push({x,y,life:0.3,age:0,L:34,pal:2});
        this.others.forEach((o,i)=>{ this.burst(o.x,o.y,40,105,2.5,5.5,10,0.65,8); this.sparks(o.x,o.y,36,200,20,8); this.ring(o.x,o.y,2,28,1.0,0.32,2,i%2?1:2); this.flares.push({x:o.x,y:o.y,life:0.3,age:0,L:30,pal:0,cross:true}); });
        for(let i=0;i<8;i++){ const c=this.clones[i]; this.tend.push({t0:0.76,x,y,ang:Math.atan2(FY-26+c.y-y,c.x-x),L:34+R()*22,pal:i%2?1:2}); } }
      if(this.once('fin',1.1)){ this.flash=1.4; this.hs=0.12; this.shAmp=11; const x=this.TX,y=this.TY;
        this.slashes.push({t0:1.1,x,y,ang:-0.62,L:104,life:0.5,pal:2},{t0:1.1,x,y,ang:0.62,L:104,life:0.5,pal:1},{t0:1.1,x,y,ang:0,L:120,life:0.4,pal:0});
        this.burst(x,y,120,140,3,8,14,0.95,2); this.sparks(x,y,120,250,25,2); this.debris(x,18,180);
        this.ring(x,y,3,52,1.0,0.45,3,2); this.ring(x,y,2,34,1.0,0.35,2,1); this.ring(x,FY,4,86,0.3,0.65,3,1); this.ring(x,FY,2,60,0.3,0.55,2,0);
        this.others.forEach((o,i)=>{ this.burst(o.x,o.y,44,110,2.5,6,10,0.7,2); this.sparks(o.x,o.y,40,210,20,2); this.ring(o.x,FY,3,42,0.3,0.45,2,i%2?1:2); this.flares.push({x:o.x,y:o.y,life:0.3,age:0,L:30,pal:2,cross:true}); this.slashes.push({t0:1.1,x:o.x,y:o.y,ang:i%2?-0.7:0.7,L:70,life:0.4,pal:i%2?1:2}); }); this.flares.push({x,y,life:0.4,age:0,L:60,pal:2,cross:true}); this._groundCrack(x,1,this.W-x+6,2,1.1); this._groundCrack(x,-1,x+6,1,1.1);
        for(let k=0;k<12;k++) this.tend.push({t0:1.1,x,y,ang:k/12*6.2832+(R()-.5)*0.4,L:30+R()*36,pal:k%3===0?1:2}); }
      if(t>1.1&&t<1.6) this.pillar(this.TX,330*clamp(1-(t-1.1)/0.5),d,60,9,2);
      if(t>1.2&&t<2.3) this.rate('smk',44,d,()=>{ this.smoke(this.TX-24+R()*80,FY-6,1,8); });
      if(this.once('van',2.3)){ this.burst(this.TX,FY-28,34,80,2.5,5.5,6,0.5,8); this.smoke(this.TX,FY-26,12,26); this.ring(this.TX,FY,3,28,0.3,0.35,2,1); this.flash=0.4; }
      if(this.once('ret',2.5)){ this.flash=0.45; this.burst(CX,FY-28,34,80,2.5,5.5,6,0.5,8); this.smoke(CX,FY-26,12,26); this.ring(CX,FY,3,28,0.3,0.35,2,0); }
    }
    // ===== ดาบวิญญาณคู่ (บัฟ) =====
    _swordPose(i,t){ const age=t-this.swingT, sw=age>=0&&age<0.14?age/0.14:-1, bob=Math.sin(t*2.2+i*1.6)*2.5, ox=i?26:-26;
      let x=CX+ox+Math.sin(t*1.3+i)*2, y=FY-36+bob, ang=i?-1.1:-2.05;
      if(sw>=0){ const q=eo(sw); x+=(i?1:0.4)*q*18; ang=(i?-2.3:-2.3)+q*(i?2.9:2.7); y+=q*6; }
      else if(age>=0.14&&age<0.3){ const q=(age-0.14)/0.16; x+=(1-q)*(i?18:7); ang+=(1-q)*(i?1.8:0.6); y+=(1-q)*6; }
      return {x,y,ang,sw}; }
    _uSpirit(dt,d,t){ const R=this.r, q=clamp(t/0.4);
      if(this.once('cast',0.0)){ this.flash=0.5; this.ring(CX,FY,3,40,0.3,0.5,3,0); this.ring(CX,FY,2,26,0.3,0.4,2,1); this.burst(CX,FY-28,30,80,2.5,5,6,0.5,8); this.sparks(CX,FY-26,30,120,20,8); this.shAmp=2; }
      if(this.stopAt===null) this.aura(d,36,this.offset.x,this.offset.y,22,8);
      const sw=t>=0.8?Math.floor((t-0.8)/1.1):-1; if(sw>this.swn){ this.swn=sw; this.swingT=t; this.flares.push({x:CX+36,y:FY-28,life:0.2,age:0,L:20,pal:0}); this.sparks(CX+36,FY-28,12,110,10,8); this.ring(CX+30,FY-2,3,22,0.3,0.3,2,sw%2); this.shAmp=Math.max(this.shAmp,0.8); }
      for(let i=0;i<2;i++){ const p=this._swordPose(i,t); this.rate('sw'+i,60*q,d,()=>{ this.puff(p.x+Math.cos(p.ang)*10+(R()-.5)*3,p.y+Math.sin(p.ang)*10+(R()-.5)*3,(R()-.5)*10,-(6+R()*12),1+R()*1.2,0.4+R()*0.3,-10,'f',i?1:0); }); }
      this.rate('gr',20,d,()=>{ const an=R()*6.2832; this.puff(CX+Math.cos(an)*24,FY-1+Math.sin(an)*7,0,-(10+R()*22),1.2+R()*1.2,0.5+R()*0.4,-20,'f',mx(R,8)); });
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
    _sword(ctx,x,y,ang,len,pal,a){ const c=Math.cos(ang), s=Math.sin(ang), nx=-s, ny=c;
      for(let k=0;k<len;k++){ const w=k<len-4?1:0; const px=x+c*k, py=y+s*k; this._px(ctx,px,py,pal,0,a); if(w){ this._px(ctx,px+nx,py+ny,pal,2,a*0.8); this._px(ctx,px-nx,py-ny,pal,3,a*0.6); } else this._px(ctx,px+c,py+s,pal,1,a); }
      for(let k=-3;k<=3;k++) this._px(ctx,x+nx*k,y+ny*k,2,k===0?0:1,a); for(let k=1;k<=3;k++) this._px(ctx,x-c*k,y-s*k,2,2,a); }
    _layers(ctx,half){ const t=this.t, sp=this._spinAmt(t); if(sp<=0) return; const hs=[6,22,38,52], rs=[22,28,34,40];
      for(let k=0;k<4;k++){ const sq=0.3, rx=rs[k]*(0.5+0.5*sp), spin=t*(12+k*1.6);
        for(let s=0;s<2;s++){ const head=spin+s*3.14159; this._arc(ctx,{cx:CX,cy:FY-hs[k]*sp,rx,ry:rx*sq,a0:head-2.2,a1:head,head:1,tail:1,th:2.8-k*0.1,pal:s?4:3,alpha:sp,half}); } } }
    drawBack(ctx,sprite){
      if(!this.running) return; const t=this.t, sk=this.skill;
      this.screenFx.desat=0; this.screenFx.dim=0; this.screenFx.skyDim=0; const HF=this.hostScreenFx;
      if(sk==='nova'){ const z=clamp((t-0.28)/0.05)*(t<0.76?1:clamp(1-(t-0.76)/0.12)); if(HF){ this.screenFx.desat=z; this.screenFx.dim=0.34*z; } else if(z>0){ ctx.save(); ctx.globalCompositeOperation='saturation'; ctx.globalAlpha=z; ctx.fillStyle='#808080'; ctx.fillRect(-8,-8,this.W+16,this.H+16); ctx.restore(); ctx.save(); ctx.globalAlpha=0.34*z; ctx.fillStyle='#0a0618'; ctx.fillRect(-8,-8,this.W+16,this.H+16); ctx.restore(); } }
      if(sk==='sky'){ const dk=clamp((t-0.62)/0.08)*clamp((1.9-t)/0.5); if(HF) this.screenFx.skyDim=0.46*dk; else if(dk>0){ ctx.fillStyle=`rgba(10,6,30,${0.46*dk})`; ctx.fillRect(-8,-8,this.W+16,FY+8); }
        for(const c of this.skyCr){ const age=t-c.t0; if(age<0) continue; const grow=clamp(age/0.18), fade=clamp((1.9-t)/0.6), n=Math.max(1,(c.pts.length*grow)|0); for(let i=0;i<n-1;i++){ const a=c.pts[i], b=c.pts[i+1]; this._line(ctx,a[0],a[1]+1,b[0],b[1]+1,c.pal,4,0.7*fade); this._line(ctx,a[0]+1,a[1],b[0]+1,b[1],c.pal,3,0.6*fade); this._line(ctx,a[0],a[1],b[0],b[1],c.pal,age<0.4?0:1,fade); } } }
      for(const c of this.cracks){ const age=t-c.t0; if(age<0) continue; const grow=clamp(age/0.3), cool=clamp(age/1.6), n=Math.max(1,(c.pts.length*grow)|0);
        for(let i=0;i<n-1;i++){ const a=c.pts[i],b=c.pts[i+1]; this._line(ctx,a[0],a[1]+1,b[0],b[1]+1,c.pal,5,(1-cool*0.5)*0.9); this._line(ctx,a[0],a[1],b[0],b[1],c.pal,cool<0.25?1:(cool<0.6?2:3),1-cool*0.7); } }
      const circ=(cx,rad,a,spin,ticks,pal)=>{ for(let i=0;i<ticks*3;i++){ if(i%3===2) continue; const an=i/(ticks*3)*6.2832+spin; this._px(ctx,cx+Math.cos(an)*rad,FY+Math.sin(an)*rad*0.3,pal,i%6<3?1:2,a); } for(let i=0;i<ticks;i++){ const an=i/ticks*6.2832+spin, c=Math.cos(an), s=Math.sin(an)*0.3; this._line(ctx,cx+c*(rad-3),FY+s*(rad-3),cx+c*(rad+3),FY+s*(rad+3),pal,0,a*0.9); } };
      if(sk==='sky'&&t<0.9){ const q=clamp(t/0.2)*(t>0.55?clamp(1-(t-0.55)/0.3):1); circ(CX,22*q+3,0.8*q,t*2,14,0); circ(CX,12*q+2,0.8*q,-t*3,8,1); }
      if(sk==='rush'&&t<0.9){ const q=clamp(t/0.2)*(t>0.3?clamp(1-(t-0.3)/0.5):1); circ(CX,26*q+2,0.75*q,t*3,14,3); circ(CX,14*q+1,0.75*q,-t*4,8,4); circ(this.TX,30*clamp((t-0.34)/0.15)*(t<0.9?1:0)+1,0.6*clamp((t-0.34)/0.15)*clamp((0.9-t)/0.3),t*2,14,4); }
      if(sk==='nova'&&t<0.8){ const q=clamp(t/0.2)*(t>0.5?clamp(1-(t-0.5)/0.3):1); circ(CX,24*q+3,0.8*q,t*2,14,2); circ(CX,13*q+2,0.8*q,-t*3,8,0); circ(this.TX,34*clamp((t-0.3)/0.2)*(t<0.76?1:0)+1,0.6*clamp((t-0.3)/0.2)*(t<0.76?1:0),-t*2,16,1); }
      if(sk==='spirit'){ const q=clamp(t/0.4)*(this.stopAt!==null?clamp(1-(t-this.stopAt)/0.4):1); circ(CX,24*q+2,0.75*q,t*1.6,14,0); circ(CX,13*q+1,0.75*q,-t*2.2,8,1); }
      if(sk==='rush'&&t>0.2&&t<1.7){ const f=t<0.34?1:clamp(1-(t-0.34)/0.2)*0.6+(t>1.3?0:0); for(let n=1;n<=4;n++) this._ghost(ctx,sprite,this.offset.x-n*(t<0.34?7:3)+Math.sin(t*40+n)*2,this.offset.y,0.3*f*(1-n/5),n%2?'rgb(255,130,50)':'rgb(110,200,250)'); }
      if(sk==='sky'&&t>0.22&&t<0.62){ for(let n=1;n<=5;n++) this._ghost(ctx,sprite,this.offset.x-n*1.4,this.offset.y+Math.min(34,n*6),0.34*(1-n/6),n%2?'rgb(160,80,240)':'rgb(90,40,180)'); }
      if(sk==='nova'){ for(let i=0;i<this.clones.length;i++){ const c=this.clones[i]; if(t<c.on) continue; const merge=t>0.76?clamp((t-0.76)/0.12):0; if(merge>=1) continue; const x=c.x+(this.TX-c.x)*eo(merge)-CX, y=c.y*(1-merge), q=clamp((t-c.on)/0.06); this._ghost(ctx,sprite,x,y,0.62*q*(1-merge),c.pal?'rgb(235,70,100)':'rgb(150,90,240)'); } }
      if(sk==='nova'&&t>0.88&&t<1.5){ const q=clamp((t-0.88)/0.08)*clamp((1.5-t)/0.3); this._ghost(ctx,sprite,this.TX-CX-5,0,0.3*q,'rgb(255,200,80)'); }
    }
    draw(ctx,sprite){
      if(!this.running) return; const t=this.t, sk=this.skill;
      for(const p of this.parts){ if(p.k!=='m') continue; const q=p.age/p.life, rx=Math.max(1,Math.round(p.r*(1+q*0.9))), ry=Math.max(1,Math.round(rx*0.75)), px0=Math.round(p.x), py0=Math.round(p.y);
        for(let dy=-ry;dy<=ry;dy++)for(let dx=-rx;dx<=rx;dx++){ const e=(dx/rx)**2+(dy/ry)**2; if(e>1) continue; if(e>0.55&&((dx+dy)&1)) continue; ctx.fillStyle=e<0.45?`rgba(90,58,130,${0.34*(1-q)})`:`rgba(48,28,76,${0.3*(1-q)})`; ctx.fillRect(px0+dx,py0+dy,1,1); } }
      for(const rg of this.rings){ const q=rg.age/rg.life, rad=rg.rad+(rg.rad2-rg.rad)*eo(q), a=(1-q)*clamp(q*7); for(let th=0;th<rg.th;th++){ const rr=rad-th, n=Math.max(24,Math.round(rr*2.4)); for(let i=0;i<n;i++){ const an=i/n*6.2832; this._px(ctx,rg.x+Math.cos(an)*rr,rg.y+Math.sin(an)*rr*rg.sq,rg.pal,th===0?(q<0.4?0:2):(q<0.5?3:4),a*(th===0?1:0.8)); } } }
      for(const cy of this.crys){ const age=t-cy.t0; if(age<0) continue; const g=eo(clamp(age/0.25)), h=cy.h*g, fade=clamp((2.7-t)/0.5); for(let k=0;k<h;k++){ const w=Math.max(0,cy.w*0.5*(1-k/(h+1))), y=FY-k; for(let dx=-Math.ceil(w);dx<=w;dx++){ const edge=Math.abs(dx)>=w-0.6; this._px(ctx,cy.x+dx,y,4,edge?3:(dx<0?1:2),fade); } } this._px(ctx,cy.x,FY-h,4,0,fade); }
      ctx.save(); ctx.globalCompositeOperation='lighter';
      const nf=this.parts.reduce((n,p)=>n+(p.k==='f'),0), df=Math.min(1,130/Math.max(1,nf)); for(const p of this.parts){ if(p.k!=='f') continue; const q=p.age/p.life; this._disc(ctx,p.x,p.y,Math.max(0.6,p.r*Math.pow(1-q,0.6)),q,Math.min(1,(1-q)*1.5)*0.62*df,p.pal||0); }
      const glow=(x,y,r,a,pi)=>{ const g=ctx.createRadialGradient(x,y,0,x,y,r), c=PAL[pi||0][2]; g.addColorStop(0,`rgba(${c[0]},${c[1]},${c[2]},${a})`); g.addColorStop(1,`rgba(${c[0]>>1},${c[1]>>1},${c[2]},0)`); ctx.fillStyle=g; ctx.fillRect(x-r,y-r,r*2,r*2); };
      for(const b of this.beams){ const age=t-b.t0; if(age<0) continue; const q=age/b.life, g=clamp(age/0.06), w=(b.pal?4:8)*(1-q*0.8), a=(1-q); for(let y=0;y<FY*g;y+=1){ for(let dx=-Math.ceil(w);dx<=w;dx++){ const k=Math.abs(dx)/(w+0.01); this._px(ctx,b.x+dx+Math.round(Math.sin(y*0.4+age*30)*1),y,b.pal,k<0.3?0:(k<0.65?1:3),a*(0.5+0.5*(y/FY))); } } glow(b.x,FY*g*0.5,26,0.3*a,b.pal); }
      for(const sl of this.slashes){ const age=t-sl.t0; if(age<0) continue; const q=age/sl.life, a=1-q; const c=Math.cos(sl.ang), s=Math.sin(sl.ang), g=clamp(age/0.05), L=sl.L*0.5*g; for(let k=-L;k<=L;k+=1){ const f=1-Math.abs(k)/(L+1), x=sl.x+c*k, y=sl.y+s*k, th=sl.th||(sl.L>110?2:1); this._px(ctx,x,y,sl.pal,0,a*f); for(let m=1;m<=th+1;m++){ this._px(ctx,x,y-m,sl.pal,m<=th?1:2,a*f*(1-m*0.2)); this._px(ctx,x,y+m,sl.pal,m<=th?2:3,a*f*(1-m*0.25)); } } glow(sl.x,sl.y,L*0.5,0.3*a,sl.pal); }
      for(const ln of this.lines){ const age=t-ln.t0; if(age<0||age>ln.life) continue; const q=age/ln.life, a=1-q, g=clamp(age/0.05); const x1=ln.x0+(ln.x1-ln.x0)*g, y1=ln.y0+(ln.y1-ln.y0)*g; this._line(ctx,ln.x0,ln.y0,x1,y1,ln.pal,0,a); this._line(ctx,ln.x0,ln.y0-1,x1,y1-1,ln.pal,2,a*0.7); this._line(ctx,ln.x0,ln.y0+1,x1,y1+1,ln.pal,3,a*0.6); }
      for(const f of this.flares){ const q=f.age/f.life, L=f.L*(0.4+q*0.9), a=(1-q);
        for(let k=0;k<8;k++){ const an=k*0.7854, len=L*(k%2?0.5:1); for(let s=2;s<len;s++){ this._px(ctx,f.x+Math.cos(an)*s,f.y+Math.sin(an)*s*0.9,f.pal,s<len*0.5?0:1,a*(1-s/len)); } }
        if(f.cross){ this._line(ctx,f.x-L*1.7,f.y,f.x+L*1.7,f.y,f.pal,0,a); this._line(ctx,f.x,f.y-L*1.1,f.x,f.y+L*1.1,f.pal,0,a); }
        glow(f.x,f.y,L*0.7,0.8*a,f.pal); }
      for(const td of this.tend){ const age=t-td.t0; if(age<0||age>0.6) continue; const q=age/0.6, L=td.L*eo(Math.min(1,age/0.18)), c=Math.cos(td.ang), s=Math.sin(td.ang); for(let k=3;k<L;k++){ const w=Math.sin(k*0.45+age*20)*1.2; this._px(ctx,td.x+c*k-s*w,td.y+s*k*0.8+c*w,td.pal,k<L*0.45?1:2,(1-q)*(1-k/(L+1))); } }
      if(sk==='spirit'){ const q=clamp(t/0.4)*(this.stopAt!==null?clamp(1-(t-this.stopAt)/0.4):1);
        for(let i=0;i<2;i++){ const p=this._swordPose(i,t); const pal=i?1:0; glow(p.x+Math.cos(p.ang)*9,p.y+Math.sin(p.ang)*9,16,0.28*q,pal);
          if(p.sw>=0){ const u=eo(p.sw), a0=i?-2.3:-2.3, a1=a0+(i?2.9:2.7); this._arc(ctx,{cx:p.x-Math.cos(p.ang)*0,cy:p.y,rx:22,ry:22,a0,a1,head:Math.max(0.05,u),tail:0.8,th:3.4,pal,alpha:0.9*q,half:'all'}); } } }
      ctx.restore();
      if(sk==='spirit'){ const q=clamp(t/0.4)*(this.stopAt!==null?clamp(1-(t-this.stopAt)/0.4):1); for(let i=0;i<2;i++){ const p=this._swordPose(i,t); this._sword(ctx,p.x,p.y,p.ang,20,i?1:0,0.85*q); } }
      for(const p of this.parts){ const q=p.age/p.life;
        if(p.k==='s'){ this._px(ctx,p.x,p.y,p.pal||0,q<0.4?0:(q<0.7?1:2),1-q); this._px(ctx,p.x-p.vx*0.02,p.y-p.vy*0.02,p.pal||0,2,0.7*(1-q)); }
        else if(p.k==='d'){ ctx.fillStyle=`rgba(${p.r>1?'92,66,118':'70,52,84'},${1-q*0.6})`; ctx.fillRect(Math.round(p.x),Math.round(p.y),p.r,p.r); } }
      if(this.flash>0&&!this.hostScreenFx){ ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.fillStyle=`rgba(${sk==='rush'?'255,220,190':'210,170,255'},${0.34*Math.min(1,this.flash)})`; ctx.fillRect(-8,-8,this.W+16,this.H+16); ctx.restore(); }
    }
  }
