// HermitDarkArchVfx "มนตร์ดำ ม่วงเข้ม-เขียวพิษ" — ฤาษีมนตร์ดำ (mage_dark · สาย 2 · ชั้น 3) ชุดเวอร์สุดอลังการ (Canvas 2D พิกเซลอาร์ต · 1 หน่วย = 1 พิกเซลโลกเกม)
//   'fog'     a1 หมอกพิษมรณะ (ท่าหลัก Lv.60)     : เป่าหมอกพิษม้วนตัวคลุมพื้นกว้างรอบเป้า มีฟองพิษ/วิญญาณกะโหลกลอย ดาเมจต่อเนื่องติดกลุ่ม (tick 4 ครั้ง)
//   'curse'   a2 คำสาปทุกข์ทรมาน (ท่าหลัก Lv.80)   : ปล่อยตราคำสาปพุ่งใส่เป้าเดียว ตราประทับหมุนรอบตัว หนวดเงามืดรัดขึ้น ดาเมจ+พิษต่อเนื่อง (tick 3 ครั้ง)
//   'spirit'  a3 วิญญาณหิวกระหาย (ท่าหลัก Lv.100)  : เรียกวิญญาณ 5 ดวงพุ่งไล่กัดศัตรู แล้วลูกเลือดบินกลับดูดคืนผู้ร่าย
//   'ritual'  u1 พิธีสังเวยวิญญาณ (ไม้ตาย Lv.140)   : วงพิธีกรรมยักษ์รอบตัว เปลวเขียวจุด วิญญาณกะโหลกวนขึ้นฟ้า แล้วคลื่นพิธีกวาดศัตรูทุกตัวรอบตัว (ตามระยะ reach)
//   'devour'  t1 เวทกลืนกิน (ทางเลือก Lv.70)       : หลุมวังวนกลืนเป้าหมาย ริบบิ้นพิษม่วง-เขียวดูดเลือดไหลมาเข้าตัวผู้ร่าย ฟื้นเลือด (tick 4 ครั้ง)
//   'bind'    t2 ตรึงวิญญาณ (ทางเลือก Lv.110)     : วงเวทใต้เป้า กรงเสาวิญญาณผุดขึ้นรอบวง ค่อยๆ ปิดรวบตรึงศัตรูในวง ลดเกราะและชะลอ
//   'forbid'  b1 พิธีกรรมต้องห้าม (บัฟ Lv.120)     : ออร่าม่วง-เขียวพิษ วงรูนมีเส้นเลือดแดงที่เท้า วิญญาณโคจร ทุกวินาทีมีหยดเลือดร่วง (แลก HP กับ MATK) · opts.loop=true ค้างจนสั่ง fx.stop()
// ออกแบบหันขวา (E) — ทิศซ้ายให้เกมกลับด้านทั้งฉาก · เอฟเฟ็กต์เป็นโค้ดทั้งหมด (ไม่ฝังลงสไปรต์) · ไม่มีเทพ/ปีศาจ/ใบหน้า (มีกะโหลกพิกเซลเล็กๆ ตามสไตล์ที่ขอ)
// ผืนผ้าใบ w×h (ค่าเริ่ม 192x112; ควรกว้างอย่างน้อย CX+reach+16) · ตัวละคร (เซลล์ 68) วางที่ (CX-34+offset.x, SY+offset.y) · CX=72 SY=33 เท้า y=88
// opts: {targets:[{x,y}], tilePx(32), reach(7 ช่อง), hostScreenFx, w, h, loop, onHit:(e)=>{}, onHeal:(e)=>{}}
//   targets = ศัตรูจริง x=พิกเซลข้างหน้า(+)/หลัง(−)ตัวละคร, y=ความสูงกลางตัวเหนือพื้น · เป้าหลัก = ตัวที่ใกล้สุดข้างหน้า
//   onHit({skill,index,x,y,power,t}) เรียกตรงจังหวะที่เอฟเฟกต์โดนเป้า (index 0 = เป้าหลัก) · power คือสัดส่วนของดาเมจ (tick ต่อเนื่อง ~0.25-0.35)
//   onHeal({skill,power,t}) เรียกตอนเลือดไหลเข้าตัวผู้ร่าย (spirit, devour) ให้เกมฟื้นเลือด/ขึ้นเลขเขียว
// ใช้: fx.start(); ทุกเฟรม: fx.update(dt,sprite); ctx.translate(fx.shake.x,fx.shake.y); fx.drawBack(ctx,sprite);
//   วาดตัวละคร (ตำแหน่ง + fx.offset, ท่า fx.poseKey()) แล้ว fx.draw(ctx,sprite) · hostScreenFx=true → อ่าน fx.screenFx {flash,tint,desat,dim,skyDim} ไปวาดทั้งจอเอง
(function (root) {
  const CX=72, SY=33, FY=88, W0=192, H0=112;
  const PAL=[
    [[240,255,225],[190,255,120],[110,230,60],[60,170,40],[30,100,34],[14,50,22]],        // 0 เขียวพิษ
    [[245,228,255],[210,160,250],[150,90,210],[100,50,160],[60,24,104],[28,10,56]],       // 1 ม่วงเข้ม
    [[255,255,255],[214,255,244],[150,240,220],[90,200,200],[50,140,160],[24,70,100]],    // 2 วิญญาณ ฟ้าขาวเขียว
    [[200,214,190],[150,170,140],[104,124,104],[70,84,80],[44,52,60],[24,28,40]],         // 3 หมอกเทาเขียว
    [[255,220,210],[255,130,110],[220,50,60],[160,24,52],[100,12,44],[54,6,30]] ];        // 4 เลือด
  const EXT={};
  const DUR={fog:3.2,curse:2.8,spirit:3.7,ritual:4.2,devour:2.8,bind:3.1,forbid:3.0};
  const NAME={fog:'หมอกพิษมรณะ',curse:'คำสาปทุกข์ทรมาน',spirit:'วิญญาณหิวกระหาย',ritual:'พิธีสังเวยวิญญาณ',devour:'เวทกลืนกิน',bind:'ตรึงวิญญาณ',forbid:'พิธีกรรมต้องห้าม (บัฟ)'};
  const HP={IDLE:[46,38],PREP:[52,36],LOW:[48,40],LOW2:[50,40],CAST:[60,36],CAST2:[57,38],RAISE:[53,38],RAISE2:[53,38],POINT:[58,33],POINT2:[59,33],THRUST:[64,41],THRUST2:[66,40],SWING:[46,12],SWING2:[57,34],THROW:[57,34],THROW2:[57,34]};
  const TINT={fog:'120,220,110',curse:'170,120,230',spirit:'160,255,230',ritual:'150,255,140',devour:'170,255,150',bind:'180,240,235',forbid:'190,130,240'};
  const mx=(R,p)=>p===8?(R()<0.5?0:1):p===9?(R()<0.5?2:0):p;
  function rng(seed){ let a=seed>>>0; return ()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)), eo=q=>1-Math.pow(1-q,3), ei=q=>q*q*q, lerp=(a,b,q)=>a+(b-a)*q;
  const STY=PAL.map(P=>P.map(c=>Array.from({length:9},(_,k)=>`rgba(${c[0]},${c[1]},${c[2]},${k/8})`)));
  const fs=(pi,i,a)=>STY[pi][Math.max(0,Math.min(5,i))][Math.max(0,Math.min(8,Math.round(a*8)))];
  const SKULL=['.XXX.','XXXXX','X.X.X','.XXX.','.X.X.'];
  class HermitDarkArchVfx {
    constructor(skill='fog', seed=5, opts={}){ this.skill=skill; this.seed=seed; this.loop=!!opts.loop; this.running=false; this.shake={x:0,y:0}; this.offset={x:0,y:0}; this.spriteAlpha=1; this.onHit=opts.onHit||null; this.onHeal=opts.onHeal||null;
      this.W=opts.w||W0; this.H=opts.h||H0; this.tilePx=opts.tilePx||32; this.reach=opts.reach||7*this.tilePx; this.hostScreenFx=!!opts.hostScreenFx;
      this.screenFx={flash:0,tint:'150,255,140',desat:0,dim:0,skyDim:0}; this.primaryFirst=!!opts.primaryFirst; this.setTargets(opts.targets); this.reset(); }
    setTargets(list){ let L=(list&&list.length?list:[{x:44,y:24}]).filter(t=>t.x>-24&&t.x<=this.reach); if(!L.length) L=[{x:Math.min(44,this.reach),y:24}];
      const fwd=L.filter(t=>t.x>=0).sort((a,b)=>a.x-b.x), back=L.filter(t=>t.x<0); const prim=(this.primaryFirst?L[0]:(fwd[0]||back[0])); const rest=L.filter(t=>t!==prim);
      this.prim=prim; this.TX=CX+prim.x; this.TY=FY-prim.y; this.others=rest.map(t=>({x:CX+t.x,y:FY-t.y})); }
    static get DURATION(){ return DUR; } static get NAMES(){ return NAME; } static get SIZE(){ return {w:W0,h:H0,cx:CX,sy:SY,cell:68}; }
    reset(){ this.r=rng(this.seed); this.t=0; this.parts=[]; this.fired={}; this.acc={}; this.flash=0; this.shAmp=0; this.hs=0; this.rings=[]; this.flares=[]; this.cracks=[]; this.hits=[]; this.fogs=[]; this._edge=null; this.stopAt=null; this.s={}; if(EXT[this.skill]&&EXT[this.skill].init) EXT[this.skill].init.call(this); }
    start(){ this.reset(); this.running=true; this._pose(); }
    stop(){ if(this.running&&this.stopAt===null) this.stopAt=this.t; }
    get active(){ return this.running; } get duration(){ return this.loop&&this.skill==='forbid'?Infinity:DUR[this.skill]; }
    once(k,tt){ if(this.t>=tt&&!this.fired[k]){ this.fired[k]=1; return true;} return false; }
    rate(k,hz,dt,fn){ this.acc[k]=(this.acc[k]||0)+hz*dt; while(this.acc[k]>=1){ this.acc[k]-=1; fn(); } }
    _T(){ return [{x:this.TX,y:this.TY}].concat(this.others); }
    poseKey(){ const t=this.t, s=this.skill; if(EXT[s]&&EXT[s].pose) return EXT[s].pose.call(this,t)||'IDLE';
      if(s==='fog'){ if(t<0.1) return 'PREP'; if(t<0.5) return 'LOW'; if(t<0.9) return 'CAST'; if(t<1.3) return 'CAST2'; }
      else if(s==='curse'){ if(t<0.1) return 'PREP'; if(t<0.7) return 'POINT'; if(t<1.1) return 'POINT2'; }
      else if(s==='spirit'){ if(t<0.1) return 'PREP'; if(t<0.95) return 'RAISE'; if(t<1.15) return 'THROW'; if(t<1.6) return 'THROW2'; if(t<3.0) return 'RAISE2'; }
      else if(s==='ritual'){ if(t<0.1) return 'PREP'; if(t<1.6) return 'RAISE'; if(t<2.0) return 'RAISE2'; if(t<2.3) return 'THRUST'; if(t<2.8) return 'THRUST2'; }
      else if(s==='devour'){ if(t<0.1) return 'PREP'; if(t<2.0) return (Math.floor(t*5)%2?'POINT2':'POINT'); }
      else if(s==='bind'){ if(t<0.12) return 'LOW'; if(t<0.6) return 'CAST'; if(t<1.6) return 'RAISE2'; if(t<1.9) return 'THROW'; }
      else if(s==='forbid'){ if(t<0.35) return 'RAISE2'; }
      return 'IDLE'; }
    _pose(){ const t=this.t, o=this.offset, s=this.skill; o.x=0; o.y=0; this.spriteAlpha=1; if(EXT[s]){ if(EXT[s].offset) EXT[s].offset.call(this,t,o); return; }
      if(s==='ritual'){ if(t<2.0) o.y=-Math.round(Math.abs(Math.sin(t*3))*1.3); else if(t<2.4) o.x=Math.round(2*Math.min(1,(t-2.0)/0.08)); }
      else if(s==='spirit'){ if(t>0.95&&t<1.3) o.x=-Math.round(2*Math.sin(Math.PI*clamp((t-0.95)/0.35))); }
      else if(s==='forbid'||s==='bind') o.y=Math.round(Math.sin(t*3)*0.8); }
    hand(){ const m=(this.handM&&this.handM())||HP[this.poseKey()]||HP.IDLE;   // handM: ชุดพระ (classSprites/vfx/monkPoses.ts) / หมอผี (skillVfx s3_*) มือตามท่าของตัวที่วาดจริง
    return [CX-34+m[0]+this.offset.x, SY+m[1]+this.offset.y]; }
    puff(x,y,vx,vy,r,life,g=-30,k='f',pal=0){ this.parts.push({x,y,vx,vy,r,life,age:0,g,k,pal:mx(this.r,pal)}); }
    burst(x,y,n,sp,r0=3,r1=6,up=0,life=0.6,pal=0){ const R=this.r; for(let i=0;i<n;i++){ const a=R()*6.2832, s=sp*(0.25+R()*0.85); this.puff(x+(R()-.5)*4,y+(R()-.5)*4,Math.cos(a)*s,Math.sin(a)*s*0.85-up,r0+R()*(r1-r0),life*(0.6+R()*0.8),-20,'f',pal); } }
    sparks(x,y,n,sp,up=20,pal=0){ const R=this.r; for(let i=0;i<n;i++){ const a=R()*6.2832, s=sp*(0.3+R()*0.9); this.parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-up,g:200,age:0,life:0.35+R()*0.5,k:'s',r:1,pal:mx(R,pal)}); } }
    glyphs(x,y,n,sp,pal=8){ const R=this.r; for(let i=0;i<n;i++) this.parts.push({x:x+(R()-.5)*14,y:y+(R()-.5)*10,vx:(R()-.5)*sp,vy:-(14+R()*sp*0.6),g:-6,age:0,life:0.9+R()*0.6,k:'g',pal:mx(R,pal),ph:R()*6}); }
    skulls(x,y,n,sp,pal=2){ const R=this.r; for(let i=0;i<n;i++) this.parts.push({x:x+(R()-.5)*16,y:y+(R()-.5)*8,vx:(R()-.5)*sp,vy:-(18+R()*sp),g:-4,age:0,life:0.9+R()*0.6,k:'k',pal,ph:R()*6}); }
    pluses(x,y,n){ const R=this.r; for(let i=0;i<n;i++) this.parts.push({x:x+(R()-.5)*22,y:y+R()*14,vx:(R()-.5)*6,vy:-(16+R()*18),g:0,age:0,life:0.8+R()*0.4,k:'h',pal:0}); }
    drops(x,y,n,pal=4){ const R=this.r; for(let i=0;i<n;i++) this.parts.push({x:x+(R()-.5)*18,y:y+(R()-.5)*20,vx:(R()-.5)*8,vy:R()*10,g:150,age:0,life:0.6,k:'b',pal}); }
    fog(x,y,rx,ry,life,pal=3,vx=0){ if(this.fogs.length<95) this.fogs.push({x,y,rx,ry,age:0,life,pal,vx,seed:(this.r()*1e6)|0}); }
    ring(x,y,rad,rad2,sq,life,th=2,pal=0){ this.rings.push({x,y,rad,rad2,sq,life,age:0,th,pal}); }
    aura(dt,hz,ox,oy,spd=24,pal=0){ const E=this._edge; if(!E||!E.length) return; const R=this.r; this.rate('aura',hz,dt,()=>{ const e=E[(R()*E.length)|0]; this.puff(CX-34+ox+e[0]+(R()-.5),SY+oy+e[1],(R()-.5)*8,-(spd*0.5+R()*spd),1.2+R()*1.6,0.45+R()*0.45,-30,'f',pal); }); }
    _hit(i,x,y,power){ const e={skill:this.skill,index:i,x:x-CX,y:FY-y,power,t:this.t}; this.hits.push(e); if(this.onHit) this.onHit(e); }
    _heal(power){ const e={skill:this.skill,power,t:this.t}; if(this.onHeal) this.onHeal(e); }
    _flash(a,hs=0,sh=0){ this.flash=Math.max(this.flash,a); this.hs=Math.max(this.hs,hs); this.shAmp=Math.max(this.shAmp,sh); }
    _crack(x0,dir,len,pal,t0,seed){ const cr=rng(seed||11); const pts=[[x0,FY-1]]; let px=x0, py=FY-1; for(let i=0;i<len/4;i++){ px+=4*dir; py+=(cr()-.5)*1.8; py=Math.max(FY-3,Math.min(FY+3,py)); pts.push([px,py]); } this.cracks.push({pts,t0,pal}); }
    _poison(x,y,big){ this.burst(x,y,big?36:12,big?110:70,2,big?6:4,big?14:8,0.6,9); this.sparks(x,y,big?24:8,big?150:90,20,9); this.flares.push({x,y,life:big?0.3:0.16,age:0,L:big?32:14,pal:0,cross:!!big}); if(big){ this.ring(x,y,3,40,1,0.45,2,0); this.ring(x,y,3,28,1,0.55,2,1); this.skulls(x,y,3,20,2); } }
    update(dt,sprite){
      if(!this.running) return;
      if(sprite&&!this._edge){ const id=sprite.getContext('2d').getImageData(0,0,68,68).data, A=(x,y)=>(x<0||y<0||x>67||y>67)?0:id[(y*68+x)*4+3]; this._edge=[]; for(let y=0;y<68;y++)for(let x=0;x<68;x++) if(A(x,y)>10&&(A(x-1,y)<10||A(x+1,y)<10||A(x,y-1)<10)) this._edge.push([x,y]); }
      let d=dt; if(this.hs>0){ this.hs-=dt; d=dt*0.05; }
      this.t+=d; const t=this.t; this._pose();
      this.flash=Math.max(0,this.flash-dt/(this.skill==='ritual'?0.5:0.22)); this.screenFx.flash=Math.min(1,this.flash); this.screenFx.tint=TINT[this.skill]; this.shAmp*=Math.pow(0.0008,dt); const sa=this.shAmp; this.shake.x=Math.round((this.r()-.5)*2*sa); this.shake.y=Math.round((this.r()-.5)*2*sa);
      for(const p of this.parts){ p.age+=d; p.x+=p.vx*d; p.y+=p.vy*d; p.vy+=p.g*d; if(p.k==='d'&&p.y>FY-1&&p.vy>0){ p.y=FY-1; p.vy*=-0.38; p.vx*=0.6; } }
      this.parts=this.parts.filter(p=>p.age<p.life); for(const r of this.rings) r.age+=d; this.rings=this.rings.filter(r=>r.age<r.life); this.flares=this.flares.filter(f=>(f.age+=d)<f.life);
      for(const f of this.fogs){ f.age+=d; f.x+=f.vx*d; } this.fogs=this.fogs.filter(f=>f.age<f.life);
      (EXT[this.skill]?EXT[this.skill].update:({fog:this._uFog,curse:this._uCurse,spirit:this._uSpirit,ritual:this._uRitual,devour:this._uDevour,bind:this._uBind,forbid:this._uForbid})[this.skill]).call(this,dt,d,t);
      const Lp=this.skill==='forbid'||(EXT[this.skill]&&EXT[this.skill].loop); const end=Lp?(this.loop?(this.stopAt!==null&&t>=this.stopAt+0.4):t>=DUR[this.skill]):t>=DUR[this.skill];
      if(end){ this.running=false; this.offset.x=this.offset.y=0; this.shake.x=this.shake.y=0; this.spriteAlpha=1; }
    }
    // ===== 1 หมอกพิษมรณะ =====
    _uFog(dt,d,t){ const R=this.r, [hx,hy]=this.hand();
      if(t>0.1&&t<0.5) this.rate('cg',60,d,()=>{ const a=R()*6.2832, rr=10+R()*8; this.parts.push({x:hx+Math.cos(a)*rr,y:hy+Math.sin(a)*rr,vx:-Math.cos(a)*rr*6,vy:-Math.sin(a)*rr*6,g:0,age:0,life:0.16,k:'f',r:1+R()*1.4,pal:R()<0.5?0:1}); });
      if(t>0.5&&t<1.0){ const q=(t-0.5)/0.5; this.rate('fx',80,d,()=>{ const x=lerp(hx,this.TX-20,q); this.fog(x+(R()-.5)*12,lerp(hy,FY-6,q)+(R()-.5)*8,10+R()*10,5+R()*5,1.0,R()<0.35?0:3,26); }); }
      if(t>0.8&&t<2.5) this.rate('fa',55,d,()=>this.fog(this.TX+(R()-.5)*150,FY-3-R()*14,14+R()*17,5+R()*8,1.2+R()*0.7,R()<0.22?1:(R()<0.3?0:3),(R()-.5)*12));
      if(t>0.9&&t<2.9){ this.rate('bb',34,d,()=>this.puff(this.TX+(R()-.5)*140,FY-3-R()*8,(R()-.5)*8,-(12+R()*22),1+R()*1.6,0.9,-4,'f',R()<0.5?0:1)); this.rate('sk',8,d,()=>this.skulls(this.TX+(R()-.5)*120,FY-8,1,12,R()<0.5?2:0)); this.rate('pf',9,d,()=>this.puff(this.TX+(R()-.5)*130,FY-4,(R()-.5)*10,-(60+R()*60),3+R()*3,0.8,-30,'f',R()<0.6?0:9)); }
      if(this.once('open',0.9)){ this._flash(0.8,0.05,6); this.ring(this.TX,FY-2,3,84,0.3,0.55,3,0); this.ring(this.TX,FY-2,3,60,0.3,0.65,2,1); this.ring(this.TX,FY-2,3,40,0.3,0.75,2,2); this.burst(this.TX,FY-8,40,90,2,6,16,0.8,9); this.skulls(this.TX,FY-10,8,40,2); this.debris(this.TX,10,100); }
      this._T().forEach((o,i)=>{ if(Math.abs(o.x-this.TX)>82) return; [1.0,1.4,1.8,2.2].forEach((tt,k)=>{ if(this.once('tk'+i+'_'+k,tt+i*0.03)){ this._poison(o.x,o.y,false); this.parts.push({x:o.x,y:o.y,vx:0,vy:0,g:0,age:0,life:0.3,k:'p',pal:0,r:7}); this._hit(i,o.x,o.y,k===0?0.3:0.25); if(i===0){ this.ring(this.TX,FY-2,3,76,0.3,0.5,3,0); this.ring(this.TX,FY-2,3,56,0.3,0.6,2,1); this._flash(0.28,0.03,3.5); this.burst(this.TX,FY-6,16,60,2,5,20,0.6,9); this.skulls(this.TX+(this.r()-.5)*60,FY-8,3,24,2); } } }); }); }
    // ===== 2 คำสาปทุกข์ทรมาน =====
    _cPos(q){ const o=this._c0||[CX+10,SY+30]; return [lerp(o[0],this.TX,q), lerp(o[1],this.TY,q)-Math.sin(q*Math.PI)*10]; }
    _uCurse(dt,d,t){ const R=this.r, [hx,hy]=this.hand();
      if(t>0.1&&t<0.6) this.rate('cg',60+80*clamp((t-0.1)/0.5),d,()=>{ const a=R()*6.2832, rr=8+R()*12; this.parts.push({x:hx+Math.cos(a)*rr,y:hy+Math.sin(a)*rr,vx:-Math.cos(a)*rr*5.5,vy:-Math.sin(a)*rr*5.5,g:0,age:0,life:0.16,k:'f',r:1+R()*1.4,pal:R()<0.5?1:0}); });
      if(this.once('go',0.6)){ this._c0=[hx,hy]; this._flash(0.3,0,1); this.flares.push({x:hx,y:hy,life:0.2,age:0,L:14,pal:1,cross:true}); }
      if(t>0.6&&t<0.95){ const q=(t-0.6)/0.35, [x,y]=this._cPos(q); this.rate('tr',150,d,()=>this.puff(x+(R()-.5)*3,y+(R()-.5)*3,(R()-.5)*16,(R()-.5)*16,1.4+R()*1.6,0.35,0,'f',R()<0.5?1:0)); }
      if(this.once('hit',0.95)){ this._poison(this.TX,this.TY,true); this._flash(1.0,0.1,8); this._hit(0,this.TX,this.TY,1); this._crack(this.TX,1,50,1,t,5); this._crack(this.TX,-1,44,0,t,6); this.ring(this.TX,FY-2,3,80,0.3,0.6,3,1); this.ring(this.TX,this.TY,3,60,1,0.5,2,0); this.burst(this.TX,this.TY,40,120,2,6,20,0.8,9); this.sparks(this.TX,this.TY,36,200,30,9); this.parts.push({x:this.TX,y:this.TY-22,vx:0,vy:-12,g:0,age:0,life:1.6,k:'K',pal:2,ph:1}); }
      if(t>1.0&&t<2.2) this.rate('dr',20,d,()=>this.puff(this.TX+(R()-.5)*16,this.TY-14+R()*10,(R()-.5)*4,16+R()*18,1+R()*1.2,0.5,50,'f',0));
      [1.35,1.75,2.15].forEach((tt,k)=>{ if(this.once('tk'+k,tt)){ this._poison(this.TX,this.TY,false); this._flash(0.35,0.03,3); this._hit(0,this.TX,this.TY,0.3); this.ring(this.TX,FY-2,2,46,0.3,0.45,2,0); this.ring(this.TX,this.TY,2,30,1,0.4,2,1); this.burst(this.TX,this.TY,14,70,2,4,16,0.5,9); } }); }
    // ===== 3 วิญญาณหิวกระหาย =====
    _sp(i){ const T=this._T(); return {sx:CX+6+((i*13)%36), sy:FY-16-((i*7)%3)*9, t0:0.4+i*0.06, L:1.0+i*0.085, tg:T[i%T.length], ti:i%T.length}; }
    _spPos(i,q){ const s=this._sp(i), e=eo(q); return [lerp(s.sx,s.tg.x,e)+Math.sin(q*12+i)*1.5, lerp(s.sy,s.tg.y,e)-Math.sin(q*Math.PI)*(14+i*3)+Math.sin(q*14+i)*2]; }
    _blPos(i,q){ const s=this._sp(i), e=q*q*(3-2*q), cx=CX+4, cy=SY+36; return [lerp(s.tg.x,cx,e)+Math.sin(q*9+i)*2, lerp(s.tg.y,cy,e)-Math.sin(q*Math.PI)*18]; }
    _uSpirit(dt,d,t){ const R=this.r, [hx,hy]=this.hand();
      if(t>0.1&&t<0.95) this.rate('cg',40+80*clamp((t-0.1)/0.8),d,()=>{ const a=R()*6.2832, rr=18+R()*14; this.parts.push({x:CX+14+Math.cos(a)*rr*1.3,y:FY-18+Math.sin(a)*rr*0.6,vx:-Math.cos(a)*rr*5,vy:-Math.sin(a)*rr*2.4,g:0,age:0,life:0.2,k:'f',r:1+R()*1.4,pal:R()<0.5?2:1}); });
      if(this.once('circ',0.35)){ this._flash(0.5,0,3); this.ring(CX+16,FY-2,3,60,0.3,0.55,3,1); this.ring(CX+16,FY-2,3,42,0.3,0.65,2,2); this.burst(CX+16,FY-6,24,60,2,4,20,0.6,9); }
      if(this.once('fin',3.2)){ this._flash(0.8,0.05,4); this._heal(0.6); this.ring(CX,FY-2,3,60,0.3,0.5,3,0); this.burst(CX,SY+30,30,100,2,5,50,0.8,9); this.pluses(CX,SY+30,10); this.glyphs(CX,SY+30,10,60,0); }
      for(let i=0;i<9;i++){ const s=this._sp(i);
        if(this.once('rs'+i,s.t0)){ this.burst(s.sx,FY-3,6,30,1.5,3,20,0.4,2); this.skulls(s.sx,FY-6,1,10,2); }
        if(this.once('lc'+i,s.L)){ this.flares.push({x:s.sx,y:s.sy,life:0.15,age:0,L:10,pal:2}); }
        if(t>s.L&&t<s.L+0.45){ const q=(t-s.L)/0.45, [x,y]=this._spPos(i,q); this.rate('st'+i,70,d,()=>this.puff(x+(R()-.5)*2,y+(R()-.5)*2,(R()-.5)*8,(R()-.5)*8,1.3+R()*1.4,0.35,0,'f',R()<0.7?2:0)); }
        if(this.once('bt'+i,s.L+0.45)){ const o=s.tg; this._poison(o.x,o.y,false); this.sparks(o.x,o.y,10,110,14,4); this.parts.push({x:o.x,y:o.y,vx:0,vy:0,g:0,age:0,life:0.25,k:'p',pal:4,r:6}); this._flash(0.28,0.03,3); this._hit(s.ti,o.x,o.y,0.2); this.ring(o.x,o.y,2,26,1,0.3,2,2); this.burst(o.x,o.y,12,80,1.5,3.5,6,0.45,9); this.fang={t0:t,o}; this.fangs=(this.fangs||[]).concat([{t0:t,x:o.x,y:o.y}]); }
        if(t>s.L+0.5&&t<s.L+1.05){ const q=(t-s.L-0.5)/0.55, [x,y]=this._blPos(i,q); this.rate('bl'+i,70,d,()=>this.puff(x,y,(R()-.5)*6,(R()-.5)*6,1.2+R()*1.2,0.3,0,'f',4)); }
        if(this.once('ar'+i,s.L+1.05)){ this._heal(0.2); this.glyphs(CX+2,SY+34,2,24,0); this.pluses(CX+2,SY+30,3); this.ring(CX,FY-2,3,20,0.3,0.35,1,0); this._flash(0.15,0,0); } } }
    // ===== 4 พิธีสังเวยวิญญาณ =====
    _uRitual(dt,d,t){ const R=this.r, RR=70, T=this._T().slice(0,10), reach=this.reach+10;
      if(t>0.7&&t<2.0) this.rate('sk',46,d,()=>{ const a=R()*6.2832; this.skulls(CX+Math.cos(a)*RR*0.9,FY-4+Math.sin(a)*RR*0.3,1,18,R()<0.5?2:0); });
      if(t>0.2&&t<2.0) this.rate('sw',50,d,()=>{ const a=R()*6.2832, rr=RR*(0.5+R()*0.5); this.puff(CX+Math.cos(a)*rr,FY-3+Math.sin(a)*rr*0.3,Math.sin(a)*14,-(20+R()*34),1.2+R()*1.6,0.7,-8,'f',R()<0.5?0:1); });
      for(let k=0;k<12;k++){ const a=k/12*6.2832, x=CX+Math.cos(a)*RR*0.98, y=FY-2+Math.sin(a)*RR*0.98*0.3; if(this.once('fl'+k,0.6+k*0.06)){ this.burst(x,y,8,40,1.5,3,20,0.4,0); this.flares.push({x,y,life:0.2,age:0,L:10,pal:0}); } if(t>0.7+k*0.06&&t<3.3) this.rate('fp'+k,22,d,()=>this.puff(x+(R()-.5)*2,y-3-R()*6,(R()-.5)*5,-(18+R()*20),1.2+R()*1.2,0.5,-16,'f',R()<0.7?0:1)); }
      if(t>1.5&&t<2.0){ const k=clamp((t-1.5)/0.5); this.rate('cv',60+120*k,d,()=>{ const a=R()*6.2832, rr=26+R()*18; this.parts.push({x:CX+Math.cos(a)*rr,y:FY-26+Math.sin(a)*rr*0.7,vx:-Math.cos(a)*rr*5.5,vy:-Math.sin(a)*rr*3.8,g:0,age:0,life:0.2,k:'f',r:1+R()*1.6,pal:R()<0.5?0:1}); }); }
      if(this.once('rel',2.0)){ this._flash(1.6,0.14,13); this.rings.push({x:CX,y:FY-2,rad:4,rad2:reach,sq:0.3,life:0.7,age:-0.18,th:3,pal:1}); this.rings.push({x:CX,y:FY-2,rad:4,rad2:reach*0.9,sq:0.3,life:0.7,age:-0.36,th:2,pal:2}); this.skulls(CX,FY-20,24,160,2); this.ring(CX,FY-2,4,reach,0.3,0.6,3,0); this.ring(CX,FY-2,4,reach*0.8,0.3,0.7,2,1); this.ring(CX,FY-2,4,RR+14,0.3,0.5,3,2); this.ring(CX,SY+28,4,60,1,0.5,3,0); this.burst(CX,FY-6,44,140,2.5,6,30,0.8,9); this.sparks(CX,FY-6,40,200,30,9); this.debris(CX); this._crack(CX,1,120,0,t,41); this._crack(CX,-1,70,1,t,42); this._crack(CX,1,90,1,t,43); this._crack(CX,1,50,0,t,44); this._crack(CX,-1,40,0,t,45); }
      T.forEach((o,i)=>{ const q=1-Math.pow(1-clamp(Math.abs(o.x-CX)/reach),1/3), tt=2.0+0.6*q+0.02; if(this.once('h'+i,tt)){ this._poison(o.x,o.y,true); this._hit(i,o.x,o.y,i===0?1:0.8); this._flash(0.25,0.03,2);
          for(let s=0;s<6;s++){ const a=(this.r()-.5)*1.2; this.parts.push({x:o.x,y:o.y,vx:(CX-o.x)/0.9+(this.r()-.5)*20,vy:(SY+32-o.y)/0.9+(this.r()-.5)*40-30,g:60,age:0,life:0.9,k:'k',pal:s%2?0:2,ph:s}); } } });
      if(this.once('fin',3.0)){ this._flash(1.2,0.09,8); this._heal(1); this.ring(CX,FY-2,3,70,0.3,0.5,3,0); this.burst(CX,SY+30,36,110,2,5,60,0.8,9); this.pluses(CX,SY+30,8); this.glyphs(CX,SY+30,10,60,0); }
      if(t>3.0&&t<3.7) this.rate('pl',130,d,()=>this.puff(CX+(R()-.5)*16,FY-2-R()*10,(R()-.5)*16,-(90+R()*100),2+R()*3,0.5,-40,'f',R()<0.5?0:8)); }
    // ===== 5 เวทกลืนกิน =====
    _uDevour(dt,d,t){ const R=this.r, [hx,hy]=this.hand();
      if(t<0.5) this.rate('cg',70,d,()=>{ const a=R()*6.2832, rr=6+R()*8; this.parts.push({x:hx+Math.cos(a)*rr,y:hy+Math.sin(a)*rr,vx:-Math.cos(a)*rr*6,vy:-Math.sin(a)*rr*6,g:0,age:0,life:0.14,k:'f',r:1+R()*1.2,pal:R()<0.5?0:1}); });
      if(this.once('open',0.15)){ this._flash(0.7,0.06,5); this.ring(this.TX,this.TY,2,50,1,0.5,3,1); this.ring(this.TX,FY-2,2,70,0.3,0.55,3,0); this.burst(this.TX,this.TY,36,90,1.5,5,0,0.7,9); this.skulls(this.TX,this.TY,4,26,2); }
      if(t>0.15&&t<2.0) this.rate('vp',90,d,()=>{ const a=R()*6.2832, rr=30+R()*16; this.parts.push({x:this.TX+Math.cos(a)*rr,y:this.TY+Math.sin(a)*rr,vx:-Math.cos(a)*rr*3.6+Math.sin(a)*24,vy:-Math.sin(a)*rr*3.6-Math.cos(a)*24,g:0,age:0,life:0.28,k:'f',r:1+R()*1.2,pal:R()<0.5?1:0}); });
      [0.7,1.1,1.5,1.9].forEach((tt,k)=>{ if(this.once('tk'+k,tt)){ this._poison(this.TX,this.TY,false); this._hit(0,this.TX,this.TY,0.3); this._flash(0.35,0.03,4); this.ring(this.TX,this.TY,2,50,1,0.4,2,4); this.ring(this.TX,FY-2,2,60,0.3,0.45,2,1); this.burst(this.TX,this.TY,20,90,2,4.5,10,0.6,9); this._heal(0.25); this.pluses(CX,SY+30,3); this.glyphs(CX,SY+34,2,20,0); this.ring(CX,FY-2,3,20,0.3,0.35,1,0); } });
      if(this.once('end',2.0)){ this.burst(this.TX,this.TY,50,150,2,6,0,0.8,9); this.sparks(this.TX,this.TY,30,180,10,9); this.ring(this.TX,this.TY,2,60,1,0.5,3,1); this.ring(this.TX,FY-2,2,80,0.3,0.55,2,0); this._flash(0.8,0.06,6); } }
    // ===== 6 ตรึงวิญญาณ =====
    _inBind(){ return this._T().map((o,i)=>({o,i})).filter(a=>Math.abs(a.o.x-this.TX)<62); }
    _uBind(dt,d,t){ const R=this.r, x=this.TX, y=FY-2;
      if(t>0.15&&t<1.0) this.rate('sp',110,d,()=>{ const a=R()*6.2832, rad=60; this.puff(x+Math.cos(a)*rad,y+Math.sin(a)*rad*0.32,-Math.cos(a)*30,-(10+R()*20),1.3+R()*1.5,0.5,-10,'f',R()<0.5?2:1); });
      if(this.once('open',0.15)){ this.ring(x,y,3,56,0.32,0.4,3,1); this.ring(x,y,3,40,0.32,0.5,2,2); this._flash(0.2,0,1); }
      for(let k=0;k<16;k++){ if(this.once('pr'+k,0.7+k*0.025)){ const a=k/16*6.2832; this.burst(x+Math.cos(a)*56,y+Math.sin(a)*56*0.32,8,40,1.2,3,40,0.5,2); this.flares.push({x:x+Math.cos(a)*56,y:y+Math.sin(a)*56*0.32,life:0.2,age:0,L:9,pal:2}); } }
      if(this.once('t1',1.1)) this._inBind().forEach(a=>{ this._hit(a.i,a.o.x,a.o.y,0.2); this._poison(a.o.x,a.o.y,false); });
      if(this.once('close',1.75)){ this._flash(1.1,0.1,8); this.ring(x,y,4,90,0.32,0.5,3,2); this.ring(x,y,4,60,0.32,0.6,2,0); this.ring(x,FY-50,3,30,1,0.5,2,2); this.burst(x,FY-30,60,110,2,5,50,0.9,9); this.sparks(x,FY-30,30,160,30,2); this.skulls(x,FY-24,10,50,2); this._crack(x,1,50,2,t,51); this._crack(x,-1,50,1,t,52); this._inBind().forEach(a=>{ this._hit(a.i,a.o.x,a.o.y,0.3); this._poison(a.o.x,a.o.y,true); }); }
      if(t>1.0&&t<2.6) this.rate('sh',50,d,()=>{ const a=R()*6.2832; this.puff(x+Math.cos(a)*56,y+Math.sin(a)*56*0.32-R()*40,0,-(10+R()*14),1+R()*1.4,0.6,0,'f',R()<0.7?2:9); }); }
    // ===== 7 พิธีกรรมต้องห้าม (บัฟ) =====
    _uForbid(dt,d,t){ const R=this.r, q=clamp(t/0.4)*(this.stopAt!==null?clamp(1-(t-this.stopAt)/0.4):1);
      this.aura(d,170*q,this.offset.x,this.offset.y,48,8);
      this.rate('rs',46*q,d,()=>{ const a=R()*6.2832, rr=14+R()*12; this.puff(CX+Math.cos(a)*rr,FY-2+Math.sin(a)*rr*0.3,0,-(30+R()*40),1.2+R()*1.4,0.8+R()*0.5,-6,'f',R()<0.6?0:1); });
      this.rate('sk',5*q,d,()=>this.skulls(CX+(R()-.5)*34,FY-14,1,10,R()<0.5?2:0)); this.rate('cl',14*q,d,()=>this.puff(CX+(R()-.5)*14,FY-2,(R()-.5)*8,-(60+R()*70),2.4+R()*2.2,0.8,-20,'f',R()<0.6?0:1));
      const cyc=Math.floor(t/1.0); if(cyc>=0&&this.once('pl'+cyc,cyc*1.0+0.01)&&q>0.4){ this.ring(CX,FY-2,4,54,0.3,0.75,3,4); this.ring(CX,FY-2,2,38,0.3,0.6,2,0); this.ring(CX,SY+30,3,30,1,0.5,2,4); this._flash(0.25,0,2); this.drops(CX,SY+36,12,4); this.burst(CX,SY+30,10,50,1.5,3.5,20,0.6,4); } }
    debris(x,n=10,sp=120){ const R=this.r; for(let i=0;i<n;i++) this.parts.push({x:x+(R()-.5)*34,y:FY-2-R()*10,vx:(R()-.5)*sp,vy:-(50+R()*100),g:260,age:0,life:0.9+R()*0.6,k:'d',r:R()<0.4?2:1}); }
    // ===== วาด =====
    _px(ctx,x,y,pi,i,a){ ctx.fillStyle=fs(pi,i,a); ctx.fillRect(Math.round(x),Math.round(y),1,1); }
    _disc(ctx,x,y,r,q,a,pi){ x=Math.round(x); y=Math.round(y); const Rr=Math.ceil(r); for(let dy=-Rr;dy<=Rr;dy++)for(let dx=-Rr;dx<=Rr;dx++){ const dd=Math.sqrt(dx*dx+dy*dy); if(dd>r) continue; const tt=clamp(q*0.9+dd/r*0.5); ctx.fillStyle=fs(pi,1+((tt*4.4)|0),a); ctx.fillRect(x+dx,y+dy,1,1); } }
    _line(ctx,x0,y0,x1,y1,pi,i,a){ const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0))|0; for(let k=0;k<=n;k++){ const q=n?k/n:0; this._px(ctx,x0+(x1-x0)*q,y0+(y1-y0)*q,pi,i,a); } }
    _glow(ctx,x,y,r,a,pi){ const P=PAL[pi], g=ctx.createRadialGradient(x,y,0,x,y,r); g.addColorStop(0,`rgba(${P[1][0]},${P[1][1]},${P[1][2]},${a})`); g.addColorStop(0.5,`rgba(${P[3][0]},${P[3][1]},${P[3][2]},${a*0.45})`); g.addColorStop(1,`rgba(${P[4][0]},${P[4][1]},${P[4][2]},0)`); ctx.fillStyle=g; ctx.fillRect(x-r,y-r,r*2,r*2); }
    _circ(ctx,cx,cy,rad,sq,a,spin,ticks,pi,pi2){ for(let i=0;i<ticks*3;i++){ if(i%3===2) continue; const an=i/(ticks*3)*6.2832+spin; this._px(ctx,cx+Math.cos(an)*rad,cy+Math.sin(an)*rad*sq,pi,i%6<3?1:2,a); }
      for(let i=0;i<ticks;i++){ const an=i/ticks*6.2832+spin, c=Math.cos(an), s=Math.sin(an)*sq; this._line(ctx,cx+c*(rad-3),cy+s*(rad-3),cx+c*(rad+3),cy+s*(rad+3),pi2==null?pi:pi2,0,a*0.9); } }
    _star(ctx,cx,cy,rad,sq,spin,pi,a){ for(let k=0;k<2;k++){ for(let i=0;i<3;i++){ const a0=spin+k*3.1416/3+i*2.0944, a1=a0+2.0944; this._line(ctx,cx+Math.cos(a0)*rad,cy+Math.sin(a0)*rad*sq,cx+Math.cos(a1)*rad,cy+Math.sin(a1)*rad*sq,pi,k?1:2,a); } } }
    _skull(ctx,x,y,pi,a){ x=Math.round(x)-2; y=Math.round(y)-2; for(let j=0;j<5;j++)for(let i=0;i<5;i++) if(SKULL[j][i]==='X') this._px(ctx,x+i,y+j,pi,j<3?0:1,a); }
    _ghost(ctx,sprite,dx,dy,al,col){ if(!sprite||al<=0.01) return; if(!this._tint){ this._tint=document.createElement('canvas'); this._tint.width=this._tint.height=68; } const tc=this._tint.getContext('2d'); tc.globalCompositeOperation='source-over'; tc.clearRect(0,0,68,68); tc.drawImage(sprite,0,0); tc.globalCompositeOperation='source-in'; tc.fillStyle=col; tc.fillRect(0,0,68,68);
      ctx.save(); ctx.globalAlpha=al; ctx.drawImage(this._tint,Math.round(CX-34+dx),Math.round(SY+dy)); ctx.restore(); }
    _dark(ctx,a,rgb='10,6,26'){ if(a<=0) return; if(this.hostScreenFx){ this.screenFx.skyDim=Math.max(this.screenFx.skyDim,a); } else { ctx.fillStyle=`rgba(${rgb},${a})`; ctx.fillRect(-8,-8,this.W+16,FY+8); } }
    _fogDraw(ctx,f){ const q=f.age/f.life, a=Math.min(1,Math.sin(q*Math.PI)*1.15), x0=Math.round(f.x), y0=Math.round(f.y), rx=f.rx*(0.8+0.4*q), ry=f.ry*(0.8+0.4*q);
      for(let dy=-Math.ceil(ry);dy<=ry;dy++)for(let dx=-Math.ceil(rx);dx<=rx;dx++){ const e=(dx/rx)**2+(dy/ry)**2; if(e>1) continue; if(e>0.45&&((dx+dy+f.seed)&1)) continue; ctx.fillStyle=fs(f.pal,e<0.35?2:(e<0.7?3:4),a*(e<0.35?0.85:0.7)); ctx.fillRect(x0+dx,y0+dy,1,1); } }
    _wisp(ctx,x,y,tx,ty,s,a,pi){ // วิญญาณไม่มีหน้า: หัวกลม + หางโบกพลิ้ว
      ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,x,y,9*s,0.45*a,pi); ctx.restore(); this._disc(ctx,x,y,2.6*s,0.1,a,pi);
      for(let k=1;k<=11;k++){ const f=k/11; this._disc(ctx,x+(tx-x)*f*0.3-Math.sin(this.t*10+k)*1.2*f*s,y+(ty-y)*f*0.3+k*1.0*s,Math.max(0.7,(2.6-k*0.18)*s),0.4+f*0.5,a*(1-f)*0.85,pi); } }
    _flame(ctx,x,y,t,a){ for(let k=0;k<5;k++){ const hh=3+k*2, w=Math.max(0,2-k*0.4), j=Math.sin(t*14+k*1.3+x)*0.8; for(let yy=0;yy<hh;yy++){ const f=yy/hh; this._px(ctx,x+j*f,y-yy-k,k>2?1:0,Math.min(5,Math.round(f*4)),a*(1-f*0.4)); } } }
    drawBack(ctx,sprite){
      if(!this.running) return; const t=this.t, sk=this.skill; this.screenFx.desat=0; this.screenFx.dim=0; this.screenFx.skyDim=0;
      if(EXT[sk]){ if(EXT[sk].drawBack) EXT[sk].drawBack.call(this,ctx,sprite,t); return; }
      if(sk==='fog') this._dark(ctx,0.32*clamp((t-0.1)/0.4)*clamp((2.7-t)/0.5),'8,18,10');
      else if(sk==='curse') this._dark(ctx,0.38*clamp((t-0.1)/0.4)*clamp((2.3-t)/0.4),'18,6,34');
      else if(sk==='spirit') this._dark(ctx,0.34*clamp((t-0.1)/0.4)*clamp((3.0-t)/0.4),'6,16,22');
      else if(sk==='ritual') this._dark(ctx,0.72*clamp((t-0.1)/0.5)*clamp((3.9-t)/0.5),'8,4,20');
      else if(sk==='devour') this._dark(ctx,0.34*clamp((t-0.1)/0.4)*clamp((2.3-t)/0.4),'12,10,24');
      else if(sk==='bind') this._dark(ctx,0.3*clamp((t-0.1)/0.4)*clamp((2.7-t)/0.4),'8,10,24');
      for(const c of this.cracks){ const age=t-c.t0; if(age<0) continue; const grow=clamp(age/0.3), cool=clamp(age/1.8), n=Math.max(1,(c.pts.length*grow)|0);
        for(let i=0;i<n-1;i++){ const a=c.pts[i],b=c.pts[i+1]; this._line(ctx,a[0],a[1]+1,b[0],b[1]+1,c.pal,5,(1-cool*0.5)*0.9); this._line(ctx,a[0],a[1],b[0],b[1],c.pal,cool<0.25?1:(cool<0.6?2:3),1-cool*0.7); } }
      if(sk==='fog'){ const q=clamp((t-0.7)/0.3)*clamp((2.7-t)/0.4); if(q>0){ this._circ(ctx,this.TX,FY-2,54,0.3,0.5*q,t*0.6,26,0,1); this._circ(ctx,this.TX,FY-2,36,0.3,0.5*q,-t*0.9,16,1,0); } }
      if(sk==='spirit'){ const q=clamp((t-0.35)/0.2)*clamp((2.4-t)/0.5); if(q>0){ const x=CX+16; this._circ(ctx,x,FY-2,54,0.3,0.9*q,t*2,26,2,1); this._circ(ctx,x,FY-2,36,0.3,0.9*q,-t*3,18,1,2); this._circ(ctx,x,FY-2,20,0.3,0.9*q,t*3.5,10,0,2); this._star(ctx,x,FY-2,46,0.3,t*1.3,2,0.7*q); } }
      if(sk==='ritual'){ const g=clamp((t-0.1)/0.6)*clamp((3.9-t)/0.5), RR=70*eo(clamp((t-0.1)/0.6)); if(g>0){ const sp=t*0.9;
          this._circ(ctx,CX,FY-2,RR,0.3,g,sp,32,0,1); this._circ(ctx,CX,FY-2,RR*0.82,0.3,g,-sp*1.3,24,1,0); this._circ(ctx,CX,FY-2,RR*0.56,0.3,g,sp*1.8,14,0,1); this._star(ctx,CX,FY-2,RR*0.94,0.3,sp*0.5,0,g*0.9); this._star(ctx,CX,FY-2,RR*0.66,0.3,-sp*0.8,1,g*0.8);
          ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,CX,FY-4,RR*1.1,0.22*g,1); ctx.restore();
          const vq=clamp((t-0.8)/1.0)*clamp((2.2-t)/0.3); if(vq>0){ for(let y=0;y<FY-6;y+=2){ const w=(5+y*0.12)*vq*(0.7+0.3*Math.sin(y*0.3+t*9)); ctx.fillStyle=`rgba(18,6,40,${0.5*vq})`; ctx.fillRect(Math.round(CX-w+Math.sin(y*0.2+t*6)*2),FY-6-y,Math.round(w*2),2); } } } }
      if(sk==='bind'){ const q=clamp((t-0.1)/0.4)*clamp((3.0-t)/0.4), x=this.TX, y=FY-2; if(q>0){ const spin=t*1.0, R0=60*eo(clamp((t-0.1)/0.5));
          this._circ(ctx,x,y,R0,0.32,q,spin,28,1,0); this._circ(ctx,x,y,R0*0.74,0.32,q,-spin*1.4,20,2,1); this._circ(ctx,x,y,R0*0.46,0.32,q,spin*2,12,0,1); this._star(ctx,x,y,R0*0.9,0.32,spin*0.6,1,q*0.9); this._star(ctx,x,y,R0*0.6,0.32,-spin,2,q*0.8);
          ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,x,y,R0*1.1,0.22*q,1); ctx.restore(); this._cage(ctx,false); } }
      if(sk==='forbid'){ const q=clamp(t/0.4)*(this.stopAt!==null?clamp(1-(t-this.stopAt)/0.4):1); if(q>0){ this._circ(ctx,CX,FY-2,40*q+2,0.3,0.9*q,t*1.2,22,1,4); this._circ(ctx,CX,FY-2,26*q+1,0.3,0.9*q,-t*1.8,14,4,0); this._circ(ctx,CX,FY-2,14*q+1,0.3,0.9*q,t*2.4,8,0,1); this._star(ctx,CX,FY-2,34*q,0.3,t*0.9,4,0.7*q); this._star(ctx,CX,FY-2,22*q,0.3,-t*1.3,1,0.7*q); ctx.save(); ctx.globalCompositeOperation='lighter'; for(let y=0;y<70;y+=5) this._glow(ctx,CX,FY-4-y,14*(1-y/150),0.18*q*(0.7+0.3*Math.sin(t*6+y*0.1)),y%10?1:0); ctx.restore();
          const pu=0.5+0.5*Math.sin(t*5), ox=this.offset.x, oy=this.offset.y; for(const [dx,dy] of [[-2,0],[2,0],[0,-2],[0,2]]) this._ghost(ctx,sprite,ox+dx,oy+dy,q*(0.28+0.2*pu),'rgb(120,200,70)'); this._ghost(ctx,sprite,ox,oy-1,q*0.2*pu,'rgb(190,110,240)'); } }
    }
    _cage(ctx,front){ const x=this.TX, y=FY-2, t=this.t, R0=56, fade=clamp((3.0-t)/0.5); if(fade<=0) return; const spin=0.4+t*0.3, H=54;
      for(let k=0;k<16;k++){ const a=k/16*6.2832+spin, px=x+Math.cos(a)*R0, py=y+Math.sin(a)*R0*0.32, isF=Math.sin(a)>0; if(isF!==front) continue; const g=eo(clamp((t-0.7-k*0.025)/0.25)); if(g<=0) continue; const lean=clamp((t-1.1)/0.65), top=[lerp(px,x,lean*0.92),py-H*g-lean*6*g], al=fade*(front?0.95:0.6);
        this._line(ctx,px,py,top[0],top[1],2,1,al*0.8); this._line(ctx,px+1,py,top[0]+1,top[1],2,3,al*0.5); this._line(ctx,px-1,py,top[0]-1,top[1],0,2,al*0.35);
        ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,top[0],top[1],11,0.65*al*g,2); ctx.restore(); this._disc(ctx,top[0],top[1],1.5,0.1,al*g,2); }
      if(t>1.75&&t<2.9&&!front){ const fa=clamp(1-(t-1.75)/1.1)*0.7*fade; for(let k=0;k<16;k++){ const a=k/16*6.2832+spin, px=x+Math.cos(a)*R0*0.08, ty=y-H-6; this._line(ctx,x+Math.cos(a)*R0*0.08,ty,x+Math.cos(a+0.6)*R0*0.08,ty,2,0,fa); } } }
    draw(ctx,sprite){
      if(!this.running) return; const t=this.t, sk=this.skill;
      if(EXT[sk]&&EXT[sk].draw) EXT[sk].draw.call(this,ctx,sprite,t);
      for(const rg of this.rings){ if(rg.age<0) continue; const q=rg.age/rg.life, rad=rg.rad+(rg.rad2-rg.rad)*eo(q), a=(1-q)*clamp(q*7); for(let th=0;th<rg.th;th++){ const rr=rad-th, n=Math.max(24,Math.round(rr*2.4)); for(let i=0;i<n;i++){ const an=i/n*6.2832; this._px(ctx,rg.x+Math.cos(an)*rr,rg.y+Math.sin(an)*rr*rg.sq,rg.pal,th===0?(q<0.4?0:2):(q<0.5?3:4),a*(th===0?1:0.8)); } } }
      for(const f of this.fogs) this._fogDraw(ctx,f);
      if(sk==='curse'){ const [hx,hy]=this.hand();
        if(t>0.1&&t<0.6){ const r=2+4*eo(clamp((t-0.1)/0.5)); this._orbK(ctx,hx,hy,r,t); }
        else if(t>=0.6&&t<0.95){ const [x,y]=this._cPos((t-0.6)/0.35); this._orbK(ctx,x,y,6,t); }
        const age=t-0.95; if(age>0&&t<2.6){ const gr=eo(clamp(age/0.4)), fade=clamp((2.6-t)/0.4), x=this.TX, ph=t*3;
          for(let k=0;k<13;k++){ const bx=x+(k-6)*4.2, h=(FY-2-(this.TY-24))*gr*(0.7+0.3*((k*37)%10)/10); for(let u=0;u<h;u++){ const wx=bx+Math.sin(u*0.35+ph+k)*3.2*(u/h+0.2), wy=FY-2-u; this._px(ctx,wx,wy,1,u<h*0.5?4:3,fade*0.95); this._px(ctx,wx+1,wy,0,u%5===0?1:3,fade*0.7); } }
          const sg=clamp(age/0.25)*fade, sx=x, sy=this.TY; this._circ(ctx,sx,sy,26,0.55,sg,t*2.2,26,0,1); this._circ(ctx,sx,sy,18,0.55,sg,-t*3,18,1,0); this._circ(ctx,sx,sy,10,0.55,sg,t*4,10,0,1); this._star(ctx,sx,sy,22,0.55,t*1.6,1,sg*0.8); this._circ(ctx,x,FY-2,44,0.3,sg*0.9,-t*1.2,28,1,0); this._star(ctx,x,FY-2,40,0.3,t*0.8,0,sg*0.7);
          if(age<0.55){ const ba=clamp(1-age/0.55); ctx.save(); ctx.globalCompositeOperation='lighter'; for(let yy=0;yy<this.TY;yy+=3){ this._glow(ctx,x,yy,15,0.5*ba,1); this._glow(ctx,x,yy,7,0.55*ba,0); } ctx.restore(); }
          ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,sx,sy,22,0.3*sg,1); ctx.restore(); } }
      if(sk==='spirit'){ for(let i=0;i<9;i++){ const s=this._sp(i), end=s.L+0.45; let pos=null, nx, ny, sc=1, a=1;
          if(t>=s.t0&&t<s.L){ const rq=eo(clamp((t-s.t0)/0.3)); pos=[s.sx+Math.sin(t*5+i)*1.5,lerp(FY-3,s.sy,rq)+Math.sin(t*6+i*2)*1.5]; a=rq; nx=pos[0]; ny=pos[1]; }
          else if(t>=s.L&&t<end){ const q=(t-s.L)/0.45; pos=this._spPos(i,q); const pp=this._spPos(i,Math.max(0,q-0.08)); nx=pp[0]; ny=pp[1]; }
          if(pos) this._wisp(ctx,pos[0],pos[1],nx,ny,1.35,a,i%2?2:0);
          if(t>=s.L+0.5&&t<s.L+1.05){ const q=(t-s.L-0.5)/0.55, [x,y]=this._blPos(i,q); ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,x,y,8,0.6,4); ctx.restore(); this._disc(ctx,x,y,2,0.1,1,4); } }
        for(const f of this.fangs||[]){ const age=t-f.t0; if(age>0&&age<0.2){ const q=age/0.2, a=1-q; for(const sg of [-1,1]){ const x0=f.x+sg*5-2, y0=f.y-8; this._line(ctx,x0,y0,x0+sg*-2,y0+14*Math.min(1,q*3),2,0,a); this._line(ctx,x0+1,y0,x0+1+sg*-2,y0+14*Math.min(1,q*3),0,1,a*0.7); } } } }
      if(sk==='ritual'){ for(let k=0;k<12;k++){ const a=k/12*6.2832, x=CX+Math.cos(a)*69, y=FY-2+Math.sin(a)*69*0.3, g=clamp((t-0.6-k*0.06)/0.3)*clamp((3.4-t)/0.4); if(g>0){ this._flame(ctx,Math.round(x),Math.round(y),t,g); ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,x,y-5,10,0.35*g,0); ctx.restore(); } }
        if(t>3.0&&t<3.8){ const a=clamp(1-(t-3.0)/0.8); ctx.save(); ctx.globalCompositeOperation='lighter'; for(let y=0;y<110;y+=3){ this._glow(ctx,CX,FY-4-y,26*(1-y/260),0.55*a,0); this._glow(ctx,CX,FY-4-y,14,0.45*a,2); this._glow(ctx,CX,FY-4-y,7,0.5*a,1); } ctx.restore(); } }
      if(sk==='devour'){ const x=this.TX, y=this.TY, [hx,hy]=this.hand(), g=clamp((t-0.15)/0.25)*clamp((2.4-t)/0.4);
        if(g>0){ const r=3+15*g, ph=t*8; for(let dy=-18;dy<=18;dy++)for(let dx=-18;dx<=18;dx++){ const dd=Math.hypot(dx,dy); if(dd>r) continue; ctx.fillStyle=`rgba(${dd<r*0.55?'8,2,18':'38,14,64'},${(dd<r*0.55?0.95:0.8)*g})`; ctx.fillRect(Math.round(x+dx),Math.round(y+dy),1,1); }
          for(let a=0;a<5;a++) for(let k=0;k<22;k++){ const an=ph*0.4+a*1.2566+k*0.14, rr=r+1+k*0.8; this._px(ctx,x+Math.cos(an)*rr,y+Math.sin(an)*rr,a%2?1:0,Math.min(4,1+(k>>2)),g*(1-k/24)); }
          ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,x,y,r*2.4,0.35*g,1); ctx.restore(); }
        const bq=clamp((t-0.5)/0.2)*clamp((2.0-t)/0.3); if(bq>0){ const L=Math.hypot(hx-x,hy-y), n=Math.max(10,(L/2)|0);
          for(let s=0;s<3;s++) for(let i=0;i<=n;i++){ const u=i/n, off=Math.sin(u*14-t*14+s*2.09)*(5+3*Math.sin(u*3.14)), nx=-(hy-y)/L, ny=(hx-x)/L, px=lerp(x,hx,u)+nx*off*(1-0.4*u), py=lerp(y,hy,u)+ny*off*(1-0.4*u); this._px(ctx,px,py,s%2?1:0,u<0.5?1:2,bq); this._px(ctx,px,py+1,s%2?1:0,3,bq*0.8); this._px(ctx,px+1,py,s%2?0:1,2,bq*0.6); }
          for(let i=0;i<13;i++){ const u=1-(((t*1.3+i/13)%1)), off=Math.sin(u*14-t*14)*5*Math.sin(u*3.14), nx=-(hy-y)/L, ny=(hx-x)/L, px=lerp(x,hx,u)+nx*off*(1-0.4*u), py=lerp(y,hy,u)+ny*off*(1-0.4*u); ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,px,py,10,0.7*bq,4); ctx.restore(); this._disc(ctx,px,py,2.4,0.1,bq,4); } } }
      if(sk==='bind'){ this._cage(ctx,true); }
      if(sk==='forbid'){ const q=clamp(t/0.4)*(this.stopAt!==null?clamp(1-(t-this.stopAt)/0.4):1); for(let i=0;i<6;i++){ const an=t*1.6+i*1.0472, x=CX+Math.cos(an)*30, y=FY-30+Math.sin(an)*8-Math.sin(t*2+i)*3, z=Math.sin(an)>0?1:0.6; this._wisp(ctx,x,y,x-Math.sin(an)*8,y+2,0.9,q*z,i%2?2:0); } for(let i=0;i<4;i++){ const an=-t*1.2+i*1.5708, x=CX+Math.cos(an)*20, y=FY-12+Math.sin(an)*5; this._skull(ctx,x,y,i%2?2:0,q*(Math.sin(an)>0?1:0.55)); } }
      for(const f of this.flares){ const q=f.age/f.life, L=f.L*(0.4+q*0.9), a=(1-q); for(let k=0;k<8;k++){ const an=k*0.7854, len=L*(k%2?0.5:1); for(let s=2;s<len;s++){ this._px(ctx,f.x+Math.cos(an)*s,f.y+Math.sin(an)*s*0.9,f.pal,s<len*0.5?0:1,a*(1-s/len)); } }
        if(f.cross){ this._line(ctx,f.x-L*1.7,f.y,f.x+L*1.7,f.y,f.pal,0,a); this._line(ctx,f.x,f.y-L*1.1,f.x,f.y+L*1.1,f.pal,0,a); } }
      ctx.save(); ctx.globalCompositeOperation='lighter';
      const nf=this.parts.reduce((n,p)=>n+(p.k==='f'),0), df=Math.min(1,150/Math.max(1,nf)); for(const p of this.parts){ if(p.k!=='f') continue; const q=p.age/p.life; this._disc(ctx,p.x,p.y,Math.max(0.6,p.r*Math.pow(1-q,0.6)),q,Math.min(1,(1-q)*1.5)*0.62*df,p.pal||0); }
      for(const p of this.parts){ if(p.k!=='p') continue; const q=p.age/p.life; this._glow(ctx,p.x,p.y,p.r*3*(0.5+q),0.7*(1-q),p.pal||0); }
      if(sk==='ritual'&&t>2.0&&t<2.6){ this._glow(ctx,CX,FY-4,110,0.5*clamp(1-(t-2.0)/0.6),0); this._glow(ctx,CX,FY-30,70,0.4*clamp(1-(t-2.0)/0.5),1); }
      ctx.restore();
      for(const p of this.parts){ const q=p.age/p.life;
        if(p.k==='s'){ this._px(ctx,p.x,p.y,p.pal||0,q<0.4?0:(q<0.7?1:2),1-q); this._px(ctx,p.x-p.vx*0.02,p.y-p.vy*0.02,p.pal||0,2,0.7*(1-q)); }
        else if(p.k==='d'){ ctx.fillStyle=`rgba(${p.r>1?'104,96,110':'70,64,80'},${1-q*0.6})`; ctx.fillRect(Math.round(p.x),Math.round(p.y),p.r,p.r); }
        else if(p.k==='g'){ const a=Math.min(1,(1-q)*1.6)*(0.6+0.4*Math.sin(p.age*14+p.ph)); this._px(ctx,p.x,p.y,p.pal,0,a); this._px(ctx,p.x-1,p.y,p.pal,2,a*0.8); this._px(ctx,p.x+1,p.y,p.pal,2,a*0.8); this._px(ctx,p.x,p.y-1,p.pal,2,a*0.8); this._px(ctx,p.x,p.y+1,p.pal,2,a*0.8); }
        else if(p.k==='k'){ this._skull(ctx,p.x+Math.sin(p.age*5+p.ph)*1.5,p.y,p.pal,Math.min(1,(1-q)*1.8)*0.9); }
        else if(p.k==='K'){ const a=Math.min(1,(1-q)*2)*Math.min(1,q*6); const x0=Math.round(p.x)-5, y0=Math.round(p.y)-5; for(let j=0;j<5;j++)for(let i=0;i<5;i++) if(SKULL[j][i]==='X'){ for(let dy=0;dy<2;dy++)for(let dx=0;dx<2;dx++) this._px(ctx,x0+i*2+dx,y0+j*2+dy,p.pal,j<3?0:1,a); } ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,p.x,p.y,14,0.35*a,0); ctx.restore(); }
        else if(p.k==='h'){ const a=Math.min(1,(1-q)*1.6); for(let k=-2;k<=2;k++){ this._px(ctx,p.x+k,p.y,0,k?1:0,a); this._px(ctx,p.x,p.y+k,0,k?1:0,a); } }
        else if(p.k==='b'){ this._px(ctx,p.x,p.y,p.pal,1,1-q); this._px(ctx,p.x,p.y-1,p.pal,2,0.7*(1-q)); } }
      if(EXT[sk]&&EXT[sk].drawTop) EXT[sk].drawTop.call(this,ctx,sprite,t);
      if(this.flash>0&&!this.hostScreenFx){ ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.fillStyle=`rgba(${TINT[sk]},${(sk==='ritual'?0.26:0.3)*Math.min(1,this.flash)})`; ctx.fillRect(-8,-8,this.W+16,this.H+16); ctx.restore(); }
    }
    _orbK(ctx,x,y,r,t){ ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,x,y,r*3,0.45,0); ctx.restore(); const X=Math.round(x),Y=Math.round(y),Rr=Math.ceil(r); for(let dy=-Rr;dy<=Rr;dy++)for(let dx=-Rr;dx<=Rr;dx++){ const dd=Math.hypot(dx,dy); if(dd>r) continue; const e=dd/r; ctx.fillStyle=e<0.6?fs(1,5,1):fs(e>0.85?0:1,e>0.85?2:4,0.95); ctx.fillRect(X+dx,Y+dy,1,1); }
      for(let k=0;k<3;k++){ const an=t*9+k*2.094; this._px(ctx,x+Math.cos(an)*(r+1.5),y+Math.sin(an)*(r+1.5),0,1,0.9); } }
  }
  HermitDarkArchVfx.register=function(k,d){ EXT[k]=d; DUR[k]=d.dur; NAME[k]=d.name; TINT[k]=d.tint||'150,255,140'; };
  HermitDarkArchVfx.H={clamp,lerp,eo,ei,rng,CX,SY,FY,PAL,SKULL,fs};
  root.HermitDarkArchVfx=HermitDarkArchVfx; if(typeof module!=='undefined') module.exports={HermitDarkArchVfx,HP};
})(typeof window!=='undefined'?window:globalThis);
