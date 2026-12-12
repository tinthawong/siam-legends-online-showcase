// HermitElemArchVfx "ธาตุทั้งห้า ไฟ-น้ำ-ลม-ดิน-แสง" — ฤาษีผู้ควบคุมธาตุ (mage_elem · สาย 3 · ชั้น 3) ชุดเวอร์สุดอลังการ (Canvas 2D พิกเซลอาร์ต · 1 หน่วย = 1 พิกเซลโลกเกม)
//   'flame'   a1 เปลวผนึกธาตุ (ไฟ · ท่าหลัก Lv.60)      : ชาร์จลูกไฟ ปล่อยพุ่งโค้งใส่เป้า ระเบิดเป็นเสาเพลิง รอยแตกลาวา แล้วตราไฟหมุนรอบเป้า (ติดผลธาตุ)
//   'tide'    a2 คลื่นธาตุประสาน (น้ำ · ท่าหลัก Lv.80)  : คลื่นยักษ์ม้วนตัวซัดทับเป้า สาดฟองเป็นเสาน้ำ วังวนน้ำและวงน้ำหมุนรอบเป้า
//   'gale'    a3 เกลียวลมธาตุ (ลม · ท่าหลัก Lv.100)     : สว่านลมเกลียวยักษ์พุ่งทะลุเป็นเส้นตรง ฟาดศัตรูทุกตัวที่อยู่ในแนว (ตามลำดับที่หัวสว่านผ่าน)
//   'primal'  u1 มหาปฐมธาตุ (ดิน · ไม้ตาย Lv.140)       : ลูกธาตุทั้ง 5 วนเหนือหัวหลอมรวมแล้วทุ่มลงพื้น แผ่นดินถล่มกว้าง หินแหลมไล่เป็นระลอก เป้าแต่ละตัวโดนธาตุที่แพ้ (ไฟ/น้ำ/ลม/ดิน/แสง)
//   'chill'   t1 วงเวทหน่วงธาตุ (น้ำ · ทางเลือก Lv.70)   : วงรูนน้ำใต้เป้า โดมน้ำปิดครอบ ฟองและหยดน้ำลอยช้าๆ ชะลอศัตรูในวง
//   'lumin'   t2 ผนึกธาตุแสง (แสง · ทางเลือก Lv.110)    : ท้องฟ้าเปิด เสาแสงทอง-ขาวผ่าลงเป้าเดียว วงแหวนแสงไหลลง รัศมีกระจาย ผลึกแสงแตก
//   'attune'  b1 จิตผู้ควบคุมธาตุ (บัฟปาร์ตี้ Lv.120)   : ลูกธาตุ 5 สีโคจร วงรูน 5 สีที่เท้า คลื่นบัฟแผ่กว้างทุกวินาที · opts.loop=true ค้างจนสั่ง fx.stop()
// ออกแบบหันขวา (E) — ทิศซ้ายให้เกมกลับด้านทั้งฉาก · เอฟเฟ็กต์เป็นโค้ดทั้งหมด (ไม่ฝังลงสไปรต์) · ไม่มีเทพ/ปีศาจ/ใบหน้า/ศาสนสถาน
// ผืนผ้าใบ w×h (ค่าเริ่ม 192x112; ควรกว้างอย่างน้อย CX+reach+16) · ตัวละคร (เซลล์ 68) วางที่ (CX-34+offset.x, SY+offset.y) · CX=72 SY=33 เท้า y=88
// opts: {targets:[{x,y}], elems:['fire'|'water'|'wind'|'earth'|'light' ต่อเป้า], tilePx(32), reach(7 ช่อง), hostScreenFx, w, h, loop, onHit:(e)=>{}}
//   targets = ศัตรูจริง x=พิกเซลข้างหน้า(+)/หลัง(−)ตัวละคร, y=ความสูงกลางตัวเหนือพื้น · เป้าหลัก = ตัวที่ใกล้สุดข้างหน้า
//   elems = ธาตุจริงของศัตรูแต่ละตัว (ลำดับเดียวกับ targets) ใช้กับ 'primal' เพื่อเลือกสีเอฟเฟกต์ธาตุที่เป้าแพ้ · ไม่ส่ง = เป้าหลักเป็นดิน ที่เหลือสลับ ไฟ/น้ำ/ลม/แสง
//   onHit({skill,index,x,y,power,elem,t}) เรียกตรงจังหวะเอฟเฟกต์โดนเป้า (index 0 = เป้าหลัก) · elem = ธาตุที่แสดงผลที่เป้านั้น
// ใช้: fx.start(); ทุกเฟรม: fx.update(dt,sprite); ctx.translate(fx.shake.x,fx.shake.y); fx.drawBack(ctx,sprite);
//   วาดตัวละคร (ตำแหน่ง + fx.offset, ท่า fx.poseKey()) แล้ว fx.draw(ctx,sprite) · hostScreenFx=true → อ่าน fx.screenFx {flash,tint,desat,dim,skyDim} ไปวาดทั้งจอเอง
(function (root) {
  const CX=72, SY=33, FY=88, W0=192, H0=112;
  const PAL=[
    [[255,250,220],[255,226,120],[255,160,40],[240,90,20],[170,36,16],[90,16,12]],        // 0 ไฟ
    [[235,252,255],[170,236,255],[90,196,250],[40,136,236],[24,76,176],[12,34,104]],      // 1 น้ำ
    [[250,255,250],[210,255,230],[150,240,190],[100,205,160],[60,150,130],[30,80,84]],    // 2 ลม
    [[255,240,200],[232,196,120],[190,140,70],[140,94,48],[92,60,34],[50,32,22]],         // 3 ดิน
    [[255,255,245],[255,250,200],[255,236,140],[250,208,80],[220,160,40],[150,100,24]] ]; // 4 แสง
  const ELN=['fire','water','wind','earth','light'];
  const DUR={flame:2.7,tide:2.9,gale:2.6,primal:4.7,chill:2.8,lumin:2.7,attune:3.0};
  const NAME={flame:'เปลวผนึกธาตุ (ไฟ)',tide:'คลื่นธาตุประสาน (น้ำ)',gale:'เกลียวลมธาตุ (ลม)',primal:'มหาปฐมธาตุ (ดิน · ไม้ตาย)',chill:'วงเวทหน่วงธาตุ (น้ำ)',lumin:'ผนึกธาตุแสง (แสง)',attune:'จิตผู้ควบคุมธาตุ (บัฟ)'};
  const HP={IDLE:[46,38],PREP:[52,36],LOW:[48,40],LOW2:[50,40],CAST:[60,36],CAST2:[57,38],RAISE:[53,38],RAISE2:[53,38],POINT:[58,33],POINT2:[59,33],THRUST:[64,41],THRUST2:[66,40],SWING:[46,12],SWING2:[57,34],THROW:[57,34],THROW2:[57,34]};
  const TINT={flame:'255,170,80',tide:'130,210,255',gale:'200,255,225',primal:'255,220,150',chill:'150,215,255',lumin:'255,246,200',attune:'255,240,200'};
  const ELRGB=['255,140,40','70,170,255','150,240,190','200,150,80','255,230,120'];
  // pal 8 = สุ่มทั้ง 5 ธาตุ · pal 9 = ไฟ/แสง (อุ่น)
  const mx=(R,p)=>p===8?((R()*5)|0):p===9?(R()<0.5?0:4):p;
  function rng(seed){ let a=seed>>>0; return ()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)), eo=q=>1-Math.pow(1-q,3), ei=q=>q*q*q, lerp=(a,b,q)=>a+(b-a)*q;
  const STY=PAL.map(P=>P.map(c=>Array.from({length:9},(_,k)=>`rgba(${c[0]},${c[1]},${c[2]},${k/8})`)));
  const fs=(pi,i,a)=>STY[pi][Math.max(0,Math.min(5,i))][Math.max(0,Math.min(8,Math.round(a*8)))];
  class HermitElemArchVfx {
    constructor(skill='flame', seed=5, opts={}){ this.skill=skill; this.seed=seed; this.loop=!!opts.loop; this.running=false; this.shake={x:0,y:0}; this.offset={x:0,y:0}; this.spriteAlpha=1; this.onHit=opts.onHit||null;
      this.W=opts.w||W0; this.H=opts.h||H0; this.tilePx=opts.tilePx||32; this.reach=opts.reach||7*this.tilePx; this.hostScreenFx=!!opts.hostScreenFx; this.elemNames=opts.elems||null;
      this.screenFx={flash:0,tint:'255,220,150',desat:0,dim:0,skyDim:0}; this.primaryFirst=!!opts.primaryFirst; this.setTargets(opts.targets,opts.elems); this.reset(); }
    setTargets(list,elems){ const src=(list&&list.length?list:[{x:44,y:24}]); const idxs=src.map((t,i)=>i).filter(i=>src[i].x>-24&&src[i].x<=this.reach); let L=idxs.map(i=>({t:src[i],e:elems&&elems[i]})); if(!L.length) L=[{t:{x:Math.min(44,this.reach),y:24},e:elems&&elems[0]}];
      const fwd=L.filter(a=>a.t.x>=0).sort((a,b)=>a.t.x-b.t.x), back=L.filter(a=>a.t.x<0); const prim=(this.primaryFirst?L[0]:(fwd[0]||back[0])); const rest=L.filter(a=>a!==prim);
      this.prim=prim.t; this.TX=CX+prim.t.x; this.TY=FY-prim.t.y; this.others=rest.map(a=>({x:CX+a.t.x,y:FY-a.t.y})); this.elOf=[prim].concat(rest).map((a,i)=>{ const k=a.e?ELN.indexOf(a.e):-1; return k>=0?k:(i===0?3:[0,1,2,4][(i-1)%4]); }); }
    static get DURATION(){ return DUR; } static get NAMES(){ return NAME; } static get SIZE(){ return {w:W0,h:H0,cx:CX,sy:SY,cell:68}; }
    reset(){ this.r=rng(this.seed); this.t=0; this.parts=[]; this.fired={}; this.acc={}; this.flash=0; this.shAmp=0; this.hs=0; this.rings=[]; this.flares=[]; this.cracks=[]; this.hits=[]; this.pil=[]; this.spikes=[]; this._edge=null; this.stopAt=null; }
    start(){ this.reset(); this.running=true; this._pose(); }
    stop(){ if(this.running&&this.stopAt===null) this.stopAt=this.t; }
    get active(){ return this.running; } get duration(){ return this.loop&&this.skill==='attune'?Infinity:DUR[this.skill]; }
    once(k,tt){ if(this.t>=tt&&!this.fired[k]){ this.fired[k]=1; return true;} return false; }
    rate(k,hz,dt,fn){ this.acc[k]=(this.acc[k]||0)+hz*dt; while(this.acc[k]>=1){ this.acc[k]-=1; fn(); } }
    _T(){ return [{x:this.TX,y:this.TY}].concat(this.others); }
    poseKey(){ const t=this.t, s=this.skill;
      if(s==='flame'){ if(t<0.1) return 'PREP'; if(t<0.8) return 'RAISE'; if(t<1.0) return 'THROW'; if(t<1.4) return 'THROW2'; }
      else if(s==='tide'){ if(t<0.1) return 'PREP'; if(t<0.6) return 'CAST'; if(t<1.3) return 'RAISE'; if(t<1.6) return 'THROW'; if(t<1.9) return 'THROW2'; }
      else if(s==='gale'){ if(t<0.1) return 'PREP'; if(t<0.7) return 'POINT'; if(t<1.0) return 'THRUST'; if(t<1.5) return 'THRUST2'; }
      else if(s==='primal'){ if(t<0.1) return 'PREP'; if(t<1.9) return 'RAISE'; if(t<2.3) return 'RAISE2'; if(t<2.6) return 'THRUST'; if(t<3.2) return 'THRUST2'; }
      else if(s==='chill'){ if(t<0.12) return 'LOW'; if(t<0.6) return 'CAST'; if(t<1.5) return 'RAISE2'; if(t<1.8) return 'THROW'; }
      else if(s==='lumin'){ if(t<0.1) return 'PREP'; if(t<0.7) return 'RAISE'; if(t<1.0) return 'POINT'; if(t<1.4) return 'POINT2'; }
      else if(s==='attune'){ if(t<0.35) return 'RAISE2'; }
      return 'IDLE'; }
    _pose(){ const t=this.t, o=this.offset, s=this.skill; o.x=0; o.y=0; this.spriteAlpha=1;
      if(s==='primal'){ if(t<2.3) o.y=-Math.round(Math.abs(Math.sin(t*3))*1.3); else if(t<2.8) o.x=Math.round(2*Math.min(1,(t-2.3)/0.1)); }
      else if(s==='flame'){ if(t>0.8&&t<1.2) o.x=-Math.round(2*Math.sin(Math.PI*clamp((t-0.8)/0.4))); }
      else if(s==='gale'){ if(t>0.7&&t<1.1) o.x=-Math.round(3*Math.sin(Math.PI*clamp((t-0.7)/0.4))); }
      else if(s==='attune'||s==='chill'||s==='tide'||s==='lumin') o.y=Math.round(Math.sin(t*3)*0.8); }
    hand(){ const m=(this.handM&&this.handM())||HP[this.poseKey()]||HP.IDLE;   // handM: ชุดพระ (classSprites/vfx/monkPoses.ts) มือตามเฟรมท่าพระ
    return [CX-34+m[0]+this.offset.x, SY+m[1]+this.offset.y]; }
    puff(x,y,vx,vy,r,life,g=-30,k='f',pal=0){ this.parts.push({x,y,vx,vy,r,life,age:0,g,k,pal:mx(this.r,pal)}); }
    burst(x,y,n,sp,r0=3,r1=6,up=0,life=0.6,pal=0){ const R=this.r; for(let i=0;i<n;i++){ const a=R()*6.2832, s=sp*(0.25+R()*0.85); this.puff(x+(R()-.5)*4,y+(R()-.5)*4,Math.cos(a)*s,Math.sin(a)*s*0.85-up,r0+R()*(r1-r0),life*(0.6+R()*0.8),-20,'f',pal); } }
    sparks(x,y,n,sp,up=20,pal=0){ const R=this.r; for(let i=0;i<n;i++){ const a=R()*6.2832, s=sp*(0.3+R()*0.9); this.parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-up,g:200,age:0,life:0.35+R()*0.5,k:'s',r:1,pal:mx(R,pal)}); } }
    glyphs(x,y,n,sp,pal=8){ const R=this.r; for(let i=0;i<n;i++) this.parts.push({x:x+(R()-.5)*14,y:y+(R()-.5)*10,vx:(R()-.5)*sp,vy:-(14+R()*sp*0.6),g:-6,age:0,life:0.9+R()*0.6,k:'g',pal:mx(R,pal),ph:R()*6}); }
    leaves(x,y,n,sp,pal=2){ const R=this.r; for(let i=0;i<n;i++){ const a=R()*6.2832, s=sp*(0.4+R()*0.8); this.parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s*0.6-14,g:-4,age:0,life:0.6+R()*0.6,k:'l',pal:mx(R,pal),ph:R()*6}); } }
    pebbles(x,n,sp,up){ const R=this.r; for(let i=0;i<n;i++) this.parts.push({x:x+(R()-.5)*40,y:FY-2-R()*8,vx:(R()-.5)*sp,vy:-up*(0.5+R()),g:up>0?-6:240,age:0,life:1.2+R()*1.2,k:'q',pal:3,r:R()<0.35?2:1}); }
    ring(x,y,rad,rad2,sq,life,th=2,pal=0){ this.rings.push({x,y,rad,rad2,sq,life,age:0,th,pal:mx(this.r,pal)}); }
    aura(dt,hz,ox,oy,spd=24,pal=0){ const E=this._edge; if(!E||!E.length) return; const R=this.r; this.rate('aura',hz,dt,()=>{ const e=E[(R()*E.length)|0]; this.puff(CX-34+ox+e[0]+(R()-.5),SY+oy+e[1],(R()-.5)*8,-(spd*0.5+R()*spd),1.2+R()*1.6,0.45+R()*0.45,-30,'f',pal); }); }
    _hit(i,x,y,power,el){ const e={skill:this.skill,index:i,x:x-CX,y:FY-y,power,elem:ELN[el==null?this._skEl():el],t:this.t}; this.hits.push(e); if(this.onHit) this.onHit(e); }
    _skEl(){ return {flame:0,tide:1,gale:2,primal:3,chill:1,lumin:4,attune:4}[this.skill]; }
    _flash(a,hs=0,sh=0){ this.flash=Math.max(this.flash,a); this.hs=Math.max(this.hs,hs); this.shAmp=Math.max(this.shAmp,sh); }
    _crack(x0,dir,len,pal,t0,seed){ const cr=rng(seed||11); const pts=[[x0,FY-1]]; let px=x0, py=FY-1; for(let i=0;i<len/4;i++){ px+=4*dir; py+=(cr()-.5)*1.8; py=Math.max(FY-3,Math.min(FY+3,py)); pts.push([px,py]); } this.cracks.push({pts,t0,pal}); }
    debris(x,n=10,sp=120){ const R=this.r; for(let i=0;i<n;i++) this.parts.push({x:x+(R()-.5)*34,y:FY-2-R()*10,vx:(R()-.5)*sp,vy:-(50+R()*100),g:260,age:0,life:0.9+R()*0.6,k:'d',r:R()<0.4?2:1}); }
    // ผลธาตุที่เป้า: el 0 ไฟ 1 น้ำ 2 ลม 3 ดิน 4 แสง
    _ehit(x,y,el,big){ const R=this.r; this.burst(x,y,big?44:14,big?130:70,2,big?6.5:4,big?22:8,0.6,el); this.sparks(x,y,big?32:10,big?200:100,22,el); this.flares.push({x,y,life:big?0.32:0.18,age:0,L:big?38:16,pal:el,cross:!!big}); this.ring(x,y,3,big?48:26,1,0.45,2,el); if(big) this.ring(x,FY-2,3,big?60:30,0.3,0.5,2,el);
      if(el===0){ this.burst(x,y,big?14:5,60,3,6,50,0.8,0); this.sparks(x,y,big?20:6,120,60,0); }
      else if(el===1){ this.sparks(x,y,big?30:10,150,70,1); this.burst(x,y,big?18:6,90,2,4,40,0.6,1); }
      else if(el===2){ this.leaves(x,y,big?18:6,120,2); this.ring(x,y,2,big?58:30,1,0.4,1,2); }
      else if(el===3){ this.debris(x,big?14:5,130); this.burst(x,FY-6,big?16:6,70,3,6,10,0.6,3); }
      else { this.glyphs(x,y,big?14:5,60,4); this.sparks(x,y,big?30:10,160,30,4); }
      if(big) this.pil.push({x,t0:this.t,el}); }
    update(dt,sprite){
      if(!this.running) return;
      if(sprite&&!this._edge){ const id=sprite.getContext('2d').getImageData(0,0,68,68).data, A=(x,y)=>(x<0||y<0||x>67||y>67)?0:id[(y*68+x)*4+3]; this._edge=[]; for(let y=0;y<68;y++)for(let x=0;x<68;x++) if(A(x,y)>10&&(A(x-1,y)<10||A(x+1,y)<10||A(x,y-1)<10)) this._edge.push([x,y]); }
      let d=dt; if(this.hs>0){ this.hs-=dt; d=dt*0.05; }
      this.t+=d; const t=this.t; this._pose();
      this.flash=Math.max(0,this.flash-dt/(this.skill==='primal'?0.5:0.22)); this.screenFx.flash=Math.min(1,this.flash); this.screenFx.tint=TINT[this.skill]; this.shAmp*=Math.pow(0.0008,dt); const sa=this.shAmp; this.shake.x=Math.round((this.r()-.5)*2*sa); this.shake.y=Math.round((this.r()-.5)*2*sa);
      for(const p of this.parts){ if(p.pal>=8) p.pal=mx(this.r,p.pal); p.age+=d; p.x+=p.vx*d; p.y+=p.vy*d; p.vy+=p.g*d; if(p.k==='d'&&p.y>FY-1&&p.vy>0){ p.y=FY-1; p.vy*=-0.38; p.vx*=0.6; } }
      this.parts=this.parts.filter(p=>p.age<p.life); for(const r of this.rings) r.age+=d; this.rings=this.rings.filter(r=>r.age<r.life); this.flares=this.flares.filter(f=>(f.age+=d)<f.life);
      ({flame:this._uFlame,tide:this._uTide,gale:this._uGale,primal:this._uPrimal,chill:this._uChill,lumin:this._uLumin,attune:this._uAttune})[this.skill].call(this,dt,d,t);
      for(const p of this.parts) if(p.pal>=8) p.pal=mx(this.r,p.pal);
      const end=this.skill==='attune'?(this.loop?(this.stopAt!==null&&t>=this.stopAt+0.4):t>=DUR.attune):t>=DUR[this.skill];
      if(end){ this.running=false; this.offset.x=this.offset.y=0; this.shake.x=this.shake.y=0; this.spriteAlpha=1; }
    }
    // ===== 1 เปลวผนึกธาตุ (ไฟ) =====
    _oc(){ const [x,y]=this.hand(); return [x+3,y-13]; }
    _fPos(q){ const o=this._o0||[CX+10,SY+20]; return [lerp(o[0],this.TX,q), lerp(o[1],this.TY,q)-Math.sin(q*Math.PI)*22]; }
    _uFlame(dt,d,t){ const R=this.r, [ox,oy]=this._oc();
      if(t>0.1&&t<0.8){ const k=clamp((t-0.1)/0.7); this.rate('cg',50+150*k,d,()=>{ const a=R()*6.2832, rr=16+R()*16; this.parts.push({x:ox+Math.cos(a)*rr,y:oy+Math.sin(a)*rr*0.8,vx:-Math.cos(a)*rr*5.5,vy:-Math.sin(a)*rr*4.4,g:0,age:0,life:0.18,k:'f',r:1+R()*1.8,pal:R()<0.7?0:9}); });
        this.rate('gr',34,d,()=>this.puff(CX+(R()-.5)*34,FY-3,(R()-.5)*8,-(30+R()*50),1.6+R()*2,0.6,-20,'f',0)); }
      if(this.once('launch',0.8)){ this._o0=[ox,oy]; this._flash(0.6,0,3); this.ring(ox,oy,2,30,0.8,0.3,2,0); this.burst(ox,oy,30,110,2,5,8,0.5,9); this.flares.push({x:ox,y:oy,life:0.24,age:0,L:28,pal:0,cross:true}); }
      if(t>0.8&&t<1.2){ const q=(t-0.8)/0.4, [px,py]=this._fPos(q); this.rate('tr',220,d,()=>{ this.puff(px+(R()-.5)*3,py+(R()-.5)*3,-30-R()*40,(R()-.5)*30,2+R()*2.8,0.45,-20,'f',R()<0.6?0:3); this.parts.push({x:px,y:py,vx:(R()-.5)*70,vy:(R()-.5)*70,g:120,age:0,life:0.4,k:'s',r:1,pal:R()<0.5?0:1}); }); }
      if(this.once('hit',1.2)){ this._ehit(this.TX,this.TY,0,true); this._flash(1.2,0.1,10); this._hit(0,this.TX,this.TY,1,0); this._crack(this.TX,1,70,0,t,31); this._crack(this.TX,-1,60,0,t,32); this.ring(this.TX,FY-2,4,100,0.3,0.6,3,0); this.ring(this.TX,this.TY,3,66,1,0.55,2,1-1); this.burst(this.TX,FY-6,40,150,3,7,60,0.9,0); this.sparks(this.TX,this.TY,40,220,50,0); }
      if(t>1.2&&t<2.5){ this.rate('fl',40,d,()=>this.puff(this.TX+(R()-.5)*44,FY-3,(R()-.5)*10,-(40+R()*60),2+R()*3,0.6,-20,'f',R()<0.7?0:3)); this.rate('em',30,d,()=>this.parts.push({x:this.TX+(R()-.5)*60,y:this.TY-40-R()*20,vx:(R()-.5)*14,vy:10+R()*30,g:20,age:0,life:0.9,k:'s',r:1,pal:R()<0.6?0:1})); }
      if(this.once('br',1.35)){ this.ring(this.TX,FY-2,3,44,0.3,0.5,2,0); this._flash(0.3,0,0); } }
    // ===== 2 คลื่นธาตุประสาน (น้ำ) =====
    _wv(t){ const H=t<0.6?0:(t<1.3?48*eo(clamp((t-0.6)/0.65)):48*(1-clamp((t-1.3)/0.4))); const lean=clamp((t-0.95)/0.4); const cx=t<1.3?lerp(this.TX+34,this.TX+4,ei(clamp((t-0.9)/0.4))):this.TX; return {H,lean,cx}; }
    _uTide(dt,d,t){ const R=this.r, [hx,hy]=this.hand();
      if(t>0.1&&t<0.65) this.rate('cg',90,d,()=>{ const a=R()*6.2832, rr=8+R()*12; this.parts.push({x:hx+Math.cos(a)*rr,y:hy+Math.sin(a)*rr,vx:-Math.cos(a)*rr*5.5,vy:-Math.sin(a)*rr*5.5,g:0,age:0,life:0.16,k:'f',r:1+R()*1.5,pal:R()<0.6?1:2}); });
      if(this.once('rise',0.6)){ this._flash(0.35,0,3); this.ring(this.TX+34,FY-2,3,40,0.3,0.4,2,1); this.burst(this.TX+30,FY-6,24,60,2,5,30,0.6,1); }
      if(t>0.6&&t<1.3){ const w=this._wv(t); this.rate('sp',90,d,()=>this.puff(w.cx-w.lean*w.H*0.5+(R()-.5)*36,FY-1-w.H*(0.8+R()*0.3),(R()-.5)*20,-(10+R()*30),1.4+R()*1.8,0.5,40,'f',R()<0.5?1:0)); this.rate('bs',30,d,()=>this.puff(w.cx+(R()-.5)*50,FY-3,(R()-.5)*20,-(20+R()*20),2+R()*2,0.5,-10,'f',1)); this.shAmp=Math.max(this.shAmp,clamp((t-0.6)/0.7)*2.2); }
      if(this.once('crash',1.3)){ this._ehit(this.TX,this.TY,1,true); this._flash(1.1,0.1,9); this._hit(0,this.TX,this.TY,1,1); this.ring(this.TX,FY-2,4,100,0.3,0.6,3,1); this.ring(this.TX,FY-2,4,70,0.3,0.7,2,0); this.ring(this.TX,this.TY,3,70,1,0.55,2,1); this.burst(this.TX,FY-4,60,170,3,7,40,0.9,1); this.sparks(this.TX,FY-6,36,200,70,1); this.pil.push({x:this.TX,t0:t,el:1}); }
      if(t>1.35&&t<2.7){ this.rate('rn',46,d,()=>this.parts.push({x:this.TX+(R()-.5)*70,y:this.TY-48-R()*10,vx:(R()-.5)*8,vy:40+R()*50,g:120,age:0,life:0.7,k:'b',pal:1})); this.rate('wp',26,d,()=>{ const a=R()*6.2832; this.puff(this.TX+Math.cos(a)*30,FY-2+Math.sin(a)*9,-Math.sin(a)*34,Math.cos(a)*10,1.4+R()*1.5,0.5,0,'f',R()<0.7?1:0); }); } }
    // ===== 3 เกลียวลมธาตุ (ลม) =====
    _yl(x){ const g=this._g0||[CX+20,SY+30]; if(x<=this.TX) return lerp(g[1],this.TY,clamp((x-g[0])/Math.max(1,this.TX-g[0]))); return this.TY; }
    _uGale(dt,d,t){ const R=this.r, [hx,hy]=this.hand();
      if(t>0.1&&t<0.7){ const k=clamp((t-0.1)/0.6); this.rate('cg',60+150*k,d,()=>{ const a=R()*6.2832, rr=10+R()*20; this.parts.push({x:hx+Math.cos(a)*rr*1.4,y:hy+Math.sin(a)*rr,vx:-Math.cos(a)*rr*5+Math.sin(a)*24,vy:-Math.sin(a)*rr*3.6-Math.cos(a)*14,g:0,age:0,life:0.22,k:'f',r:1+R()*1.4,pal:R()<0.8?2:1}); }); this.rate('lf',24,d,()=>this.leaves(hx+(R()-.5)*30,hy+(R()-.5)*20,1,20,2)); this.shAmp=Math.max(this.shAmp,k*1.6); }
      if(this.once('rel',0.7)){ this._g0=[hx,hy]; this._gL=Math.min(this.W-hx-6,Math.max(this.TX-hx+40,this.reach)); this._flash(0.45,0,4); this.ring(hx,hy,2,26,0.5,0.35,2,2); this.leaves(hx,hy,22,130,2); this.flares.push({x:hx,y:hy,life:0.2,age:0,L:20,pal:2,cross:true}); }
      if(this._g0&&t>0.7&&t<1.3){ const q=clamp((t-0.7)/0.5), hxp=this._g0[0]+q*this._gL;
        this.rate('tr',240,d,()=>{ const x=hxp-R()*80, y=this._yl(x)+(R()-.5)*20; this.puff(x,y,-20-R()*30,(R()-.5)*14,1.4+R()*2,0.4,0,'f',R()<0.75?2:1); });
        this.rate('lf',60,d,()=>this.leaves(hxp-R()*70,this._yl(hxp-R()*70),1,40,2));
        this.rate('du',70,d,()=>{ const x=hxp-R()*70; this.puff(x,FY-2,(R()-.5)*20,-(8+R()*20),2+R()*2.5,0.55,-10,'f',3); });
        this._T().forEach((o,i)=>{ const tt=0.7+clamp((o.x-this._g0[0])/this._gL)*0.5; if(this.once('h'+i,tt)){ this._ehit(o.x,o.y,2,i===0); this._hit(i,o.x,o.y,i===0?1:0.85,2); this._flash(0.3,0.03,5); this.ring(o.x,o.y,2,38,1,0.4,2,2); this.leaves(o.x,o.y,10,120,2); } }); }
      if(this.once('end',1.2)){ const x=this._g0[0]+this._gL, y=this._yl(x); this.burst(x,y,24,100,2,5,0,0.6,2); this.ring(x,y,2,34,1,0.4,2,2); this.leaves(x,y,20,140,2); } }
    // ===== 4 มหาปฐมธาตุ (ดิน · ไม้ตาย) =====
    _X0(){ return Math.min(CX+40,CX+this.reach); }
    _orbAng(k,t){ return t*2.2+k*1.2566; }
    _uPrimal(dt,d,t){ const R=this.r, X0=this._X0(), S=(this.reach+70)/0.75;
      if(t>0.15&&t<1.9){ const k=clamp((t-0.15)/1.7); this.rate('up',40+110*k,d,()=>{ const a=R()*6.2832, rr=30+R()*20, el=(R()*5)|0; this.parts.push({x:CX+6+Math.cos(a)*rr*1.3,y:FY-3,vx:-Math.cos(a)*rr*1.2,vy:-(40+R()*80)*(0.6+k*0.6),g:-20,age:0,life:0.8,k:'f',r:1.2+R()*1.8,pal:el}); }); this.shAmp=Math.max(this.shAmp,clamp((t-0.5)/1.4)*3.2);
        this.rate('cr',2.5,d,()=>this._crack(CX+(R()<0.5?1:-1)*(10+R()*20),R()<0.5?1:-1,20+R()*24,3,t,(R()*1e6)|0)); }
      if(this.once('fuse',1.9)){ this._flash(0.7,0,5); this.ring(CX+6,SY-4,2,36,0.6,0.35,2,4); this.burst(CX+6,SY-4,36,100,2,5,0,0.6,8); }
      if(t>1.9&&t<2.5){ this.rate('fz',80,d,()=>{ const p=this._bigPos(t); this.puff(p[0]+(R()-.5)*8,p[1]+(R()-.5)*8,(R()-.5)*40,(R()-.5)*40,2+R()*3,0.4,0,'f',8); }); }
      if(this.once('slam',2.5)){ this._flash(1.7,0.15,15); this.ring(X0,FY-2,4,this.reach+40,0.3,0.75,3,3); this.ring(X0,FY-2,4,this.reach*0.8,0.3,0.85,2,4); this.ring(X0,FY-2,4,100,0.3,0.55,3,0); this.ring(X0,SY+20,4,80,1,0.5,3,8); this.burst(X0,FY-8,80,180,3,8,40,1.0,8); this.sparks(X0,FY-8,50,240,60,8); this.debris(X0,30,200); this.pebbles(X0,30,100,70);
        for(const [dir,len,pal,s] of [[1,this.reach,3,41],[-1,this.reach*0.5,3,42],[1,this.reach*0.7,4,43],[-1,60,4,44],[1,90,0,45]]) this._crack(X0,dir,len,pal,t,s);
        for(let k=-6;k<=Math.ceil((this.reach+40)/8);k++){ const x=X0+k*8; if(x<CX-40||x>this.W-4) continue; this.spikes.push({x,t0:t+Math.abs(k*8)/S,h:12+R()*20+(Math.abs(k)%4===0?8:0),w:3+R()*3,d:0}); } }
      for(const sp of this.spikes){ if(!sp.d&&t>=sp.t0){ sp.d=1; this.puff(sp.x,FY-4,(R()-.5)*30,-(20+R()*30),3+R()*4,0.6,-10,'f',3); if(R()<0.4) this.debris(sp.x,1,90); } }
      this._T().slice(0,10).forEach((o,i)=>{ const tt=2.5+Math.abs(o.x-X0)/S+0.04; if(this.once('h'+i,tt)){ const el=this.elOf[i]==null?3:this.elOf[i]; this._ehit(o.x,o.y,el,true); this._hit(i,o.x,o.y,i===0?1:0.85,el); this._flash(0.4,0.04,6); } });
      if(t>2.5&&t<3.4) this.rate('dst',70,d,()=>{ const x=X0+(R()*2-0.5)*Math.min(this.reach,(t-2.5)*S); this.puff(x,FY-2-R()*8,(R()-.5)*30,-(10+R()*30),3+R()*4,0.7,-10,'f',3); });
      if(t>3.0&&t<4.4){ this.rate('md',34,d,()=>this.glyphs(X0+(R()-.5)*160,FY-4-R()*20,1,22,8)); this.rate('pb',16,d,()=>this.pebbles(X0+(R()-.5)*120,1,30,50)); }
      if(this.once('rp1',3.3)){ this.ring(CX,FY-2,4,this.reach*0.5,0.3,0.8,2,8); } if(this.once('rp2',3.7)){ this.ring(CX,FY-2,4,this.reach*0.4,0.3,0.8,2,4); } }
    _bigPos(t){ if(t<2.3) return [CX+6,SY-8]; const q=clamp((t-2.3)/0.2); return [lerp(CX+6,this._X0(),ei(q)),lerp(SY-8,FY-8,ei(q))]; }
    // ===== 5 วงเวทหน่วงธาตุ (น้ำ) =====
    _inC(){ return this._T().map((o,i)=>({o,i})).filter(a=>Math.abs(a.o.x-this.TX)<62); }
    _uChill(dt,d,t){ const R=this.r, x=this.TX, y=FY-2;
      if(t>0.15&&t<0.9) this.rate('sp',90,d,()=>{ const a=R()*6.2832, rad=58; this.puff(x+Math.cos(a)*rad,y+Math.sin(a)*rad*0.32,-Math.cos(a)*24,-(14+R()*26),1.3+R()*1.6,0.7,-10,'f',R()<0.7?1:0); });
      if(this.once('open',0.15)){ this.ring(x,y,3,62,0.32,0.45,3,1); this.ring(x,y,3,44,0.32,0.55,2,0); this._flash(0.25,0,2); }
      for(let k=0;k<4;k++) if(this.once('rp'+k,0.6+k*0.45)) this.ring(x,y,3,60,0.32,0.95,2,k%2?0:1);
      if(t>0.5&&t<2.5) this.rate('bb',36,d,()=>{ const a=R()*6.2832, rr=R()*52; this.puff(x+Math.cos(a)*rr,y+Math.sin(a)*rr*0.32-R()*4,(R()-.5)*3,-(5+R()*9),1.3+R()*1.7,1.5,0,'f',R()<0.7?1:0); });
      if(this.once('gy',1.0)){ this._flash(0.5,0.03,4); for(let k=0;k<12;k++){ const a=k/12*6.2832, gx=x+Math.cos(a)*56, gy=y+Math.sin(a)*56*0.32; this.burst(gx,gy,6,40,1.5,3,70,0.6,1); this.sparks(gx,gy,5,60,80,1); } }
      if(this.once('t1',1.1)) this._inC().forEach(a=>{ this._hit(a.i,a.o.x,a.o.y,0.25,1); this._ehit(a.o.x,a.o.y,1,false); });
      if(this.once('close',1.75)){ this._flash(0.9,0.07,6); this.ring(x,y,4,92,0.32,0.55,3,1); this.ring(x,y,4,64,0.32,0.65,2,0); this.ring(x,FY-24,3,40,1,0.5,2,1); this.burst(x,FY-26,50,100,2,5,40,0.9,1); this.sparks(x,FY-26,30,160,50,1); this._inC().forEach(a=>{ this._hit(a.i,a.o.x,a.o.y,0.3,1); this._ehit(a.o.x,a.o.y,1,true); }); } }
    // ===== 6 ผนึกธาตุแสง (แสง) =====
    _uLumin(dt,d,t){ const R=this.r, [hx,hy]=this.hand();
      if(t>0.1&&t<0.8){ const k=clamp((t-0.1)/0.65); this.rate('cg',50+130*k,d,()=>{ const a=R()*6.2832, rr=10+R()*16; this.parts.push({x:hx+Math.cos(a)*rr,y:hy-6+Math.sin(a)*rr,vx:-Math.cos(a)*rr*5,vy:-Math.sin(a)*rr*5,g:0,age:0,life:0.2,k:'f',r:1+R()*1.4,pal:R()<0.7?4:0}); }); }
      if(this.once('sky',0.55)){ this._flash(0.4,0,3); this.ring(this.TX,12,2,40,1,0.5,2,4); this.glyphs(this.TX,14,10,40,4); }
      if(t>0.55&&t<1.05) this.rate('sk',70,d,()=>{ const a=R()*6.2832, rr=20+R()*14; this.parts.push({x:this.TX+Math.cos(a)*rr,y:12+Math.sin(a)*rr*0.7,vx:-Math.cos(a)*rr*4,vy:-Math.sin(a)*rr*2.8,g:0,age:0,life:0.25,k:'f',r:1+R()*1.4,pal:4}); });
      if(this.once('hit',1.05)){ this._ehit(this.TX,this.TY,4,true); this._flash(1.5,0.1,9); this._hit(0,this.TX,this.TY,1,4); this.ring(this.TX,FY-2,4,100,0.3,0.6,3,4); this.ring(this.TX,this.TY,3,70,1,0.55,3,0); this.burst(this.TX,this.TY,50,160,3,7,40,0.9,4); this.sparks(this.TX,this.TY,60,260,40,4); this.glyphs(this.TX,this.TY,16,70,4); this._crack(this.TX,1,60,4,t,61); this._crack(this.TX,-1,60,4,t,62); }
      if(t>1.05&&t<1.55) this.rate('bm',160,d,()=>this.puff(this.TX+(R()-.5)*18,R()*this.TY,(R()-.5)*20,(R()-.5)*20,2+R()*3,0.4,0,'f',R()<0.6?4:0));
      if(t>1.1&&t<2.5) this.rate('mt',46,d,()=>{ this.puff(this.TX+(R()-.5)*60,FY-3-R()*30,(R()-.5)*6,-(20+R()*50),1.4+R()*1.8,0.8,-10,'f',4); if(R()<0.3) this.glyphs(this.TX+(R()-.5)*50,this.TY+(R()-.5)*30,1,20,4); }); }
    // ===== 7 จิตผู้ควบคุมธาตุ (บัฟ) =====
    _uAttune(dt,d,t){ const R=this.r, q=clamp(t/0.4)*(this.stopAt!==null?clamp(1-(t-this.stopAt)/0.4):1);
      this.aura(d,150*q,this.offset.x,this.offset.y,44,8);
      this.rate('rs',44*q,d,()=>{ const a=R()*6.2832, rr=14+R()*22; this.puff(CX+Math.cos(a)*rr,FY-2+Math.sin(a)*rr*0.3,0,-(30+R()*50),1.3+R()*1.6,0.8+R()*0.5,-6,'f',8); });
      this.rate('gp',8*q,d,()=>this.glyphs(CX+(R()-.5)*34,FY-18+(R()-.5)*30,1,14,8));
      const cyc=Math.floor(t/1.0); if(cyc>=0&&this.once('pl'+cyc,cyc*1.0+0.01)&&q>0.4){ for(let k=0;k<5;k++) this.rings.push({x:CX,y:FY-2,rad:4,rad2:90,sq:0.3,life:0.9,age:-k*0.07,th:2,pal:k}); this._flash(0.2,0,1.5); this.burst(CX,SY+30,16,70,2,4,30,0.6,8); } }
    _px(ctx,x,y,pi,i,a){ ctx.fillStyle=fs(pi,i,a); ctx.fillRect(Math.round(x),Math.round(y),1,1); }
    _disc(ctx,x,y,r,q,a,pi){ x=Math.round(x); y=Math.round(y); const Rr=Math.ceil(r); for(let dy=-Rr;dy<=Rr;dy++)for(let dx=-Rr;dx<=Rr;dx++){ const dd=Math.sqrt(dx*dx+dy*dy); if(dd>r) continue; const tt=clamp(q*0.9+dd/r*0.5); ctx.fillStyle=fs(pi,1+((tt*4.4)|0),a); ctx.fillRect(x+dx,y+dy,1,1); } }
    _line(ctx,x0,y0,x1,y1,pi,i,a){ const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0))|0; for(let k=0;k<=n;k++){ const q=n?k/n:0; this._px(ctx,x0+(x1-x0)*q,y0+(y1-y0)*q,pi,i,a); } }
    _glow(ctx,x,y,r,a,pi){ const P=PAL[pi], g=ctx.createRadialGradient(x,y,0,x,y,r); g.addColorStop(0,`rgba(${P[1][0]},${P[1][1]},${P[1][2]},${a})`); g.addColorStop(0.5,`rgba(${P[3][0]},${P[3][1]},${P[3][2]},${a*0.45})`); g.addColorStop(1,`rgba(${P[4][0]},${P[4][1]},${P[4][2]},0)`); ctx.fillStyle=g; ctx.fillRect(x-r,y-r,r*2,r*2); }
    _circ(ctx,cx,cy,rad,sq,a,spin,ticks,pi,pi2){ for(let i=0;i<ticks*3;i++){ if(i%3===2) continue; const an=i/(ticks*3)*6.2832+spin; this._px(ctx,cx+Math.cos(an)*rad,cy+Math.sin(an)*rad*sq,pi,i%6<3?1:2,a); }
      for(let i=0;i<ticks;i++){ const an=i/ticks*6.2832+spin, c=Math.cos(an), s=Math.sin(an)*sq; this._line(ctx,cx+c*(rad-3),cy+s*(rad-3),cx+c*(rad+3),cy+s*(rad+3),pi2==null?pi:pi2,0,a*0.9); } }
    _star(ctx,cx,cy,rad,sq,spin,pi,a){ for(let k=0;k<2;k++){ for(let i=0;i<3;i++){ const a0=spin+k*3.1416/3+i*2.0944, a1=a0+2.0944; this._line(ctx,cx+Math.cos(a0)*rad,cy+Math.sin(a0)*rad*sq,cx+Math.cos(a1)*rad,cy+Math.sin(a1)*rad*sq,pi,k?1:2,a); } } }
    _ghost(ctx,sprite,dx,dy,al,col){ if(!sprite||al<=0.01) return; if(!this._tint){ this._tint=document.createElement('canvas'); this._tint.width=this._tint.height=68; } const tc=this._tint.getContext('2d'); tc.globalCompositeOperation='source-over'; tc.clearRect(0,0,68,68); tc.drawImage(sprite,0,0); tc.globalCompositeOperation='source-in'; tc.fillStyle=col; tc.fillRect(0,0,68,68);
      ctx.save(); ctx.globalAlpha=al; ctx.drawImage(this._tint,Math.round(CX-34+dx),Math.round(SY+dy)); ctx.restore(); }
    _dark(ctx,a,rgb='10,6,26'){ if(a<=0) return; if(this.hostScreenFx){ this.screenFx.skyDim=Math.max(this.screenFx.skyDim,a); } else { ctx.fillStyle=`rgba(${rgb},${a})`; ctx.fillRect(-8,-8,this.W+16,FY+8); } }
    _orbEl(ctx,x,y,r,el,t,a){ ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,x,y,r*2.8,0.5*a,el); ctx.restore();
      const X=Math.round(x), Y=Math.round(y), Rr=Math.ceil(r);
      for(let dy=-Rr;dy<=Rr;dy++)for(let dx=-Rr;dx<=Rr;dx++){ const dd=Math.hypot(dx,dy); if(dd>r) continue; const e=dd/r; let idx=e>0.8?3:(e>0.5?2:(e>0.25?1:0)); if(el===3&&e>0.3&&((dx*5+dy*3)&3)===0) idx=Math.min(5,idx+1); ctx.fillStyle=fs(el,idx,a); ctx.fillRect(X+dx,Y+dy,1,1); }
      if(el===0){ for(let k=0;k<5;k++){ const tx=X+(k-2)*r*0.45, h=r*(0.9+0.5*Math.sin(t*12+k*1.7)); for(let u=0;u<h;u++) this._px(ctx,tx+Math.sin(u*0.6+t*10)*0.8,Y-r*0.6-u,0,u<h*0.4?1:(u<h*0.8?2:3),a*(1-u/h)); } }
      else if(el===2){ for(let i=0;i<14;i++){ const an=t*9+i*0.45, rr=r*(0.35+i/20); this._px(ctx,X+Math.cos(an)*rr,Y+Math.sin(an)*rr*0.8,2,0,a); } }
      else if(el===4){ this._line(ctx,X-r*1.9,Y,X+r*1.9,Y,4,0,a*0.9); this._line(ctx,X,Y-r*1.9,X,Y+r*1.9,4,0,a*0.9); }
      else if(el===1){ this._px(ctx,X-r*0.4,Y-r*0.4,1,0,a); this._px(ctx,X-r*0.4+1,Y-r*0.4,1,0,a*0.8); } }
    _circ5(ctx,cx,cy,rad,sq,a,spin,n){ for(let i=0;i<n*3;i++){ if(i%3===2) continue; const an=i/(n*3)*6.2832+spin, el=Math.floor(i/(n*3)*5)%5; this._px(ctx,cx+Math.cos(an)*rad,cy+Math.sin(an)*rad*sq,el,i%6<3?1:2,a); }
      for(let i=0;i<n;i++){ const an=i/n*6.2832+spin, c=Math.cos(an), s=Math.sin(an)*sq, el=Math.floor(i/n*5)%5; this._line(ctx,cx+c*(rad-3),cy+s*(rad-3),cx+c*(rad+3),cy+s*(rad+3),el,0,a*0.9); } }
    _spike(ctx,x,h,w,a){ x=Math.round(x); for(let u=0;u<h;u++){ const wd=w*(1-u/h); for(let dx=-Math.ceil(wd);dx<=wd;dx++){ const edge=Math.abs(dx)>=wd-0.6; const idx=edge?4:(dx<0?(u>h*0.7?0:1):(u>h*0.7?2:3)); this._px(ctx,x+dx,FY-1-u,3,u<2?5:idx,a); } } this._px(ctx,x,FY-h,4,0,a); this._px(ctx,x,FY-h+1,4,1,a*0.8); }
    _pillar(ctx,p,t){ const age=t-p.t0; if(age<0||age>0.8) return; const g=eo(clamp(age/0.1)), f=clamp(1-(age-0.3)/0.5), x=p.x, el=p.el, H=72*g; if(f<=0) return;
      if(el===3){ this._spike(ctx,x,50*g*(1-clamp((age-0.5)/0.28)),9,0.95); this._spike(ctx,x-9,28*g*(1-clamp((age-0.5)/0.28)),5,0.9); this._spike(ctx,x+10,34*g*(1-clamp((age-0.5)/0.28)),6,0.9); return; }
      ctx.save(); ctx.globalCompositeOperation='lighter'; for(let y=0;y<H;y+=4){ const w=(el===1?8:el===2?9+y*0.08:12)*(1-y/H*0.4); this._glow(ctx,x,FY-2-y,w*1.6,0.4*f,el); this._glow(ctx,x,FY-2-y,w*0.7,0.5*f,el===1?1:(el===0?0:(el===2?2:4))); } ctx.restore();
      if(el===2){ for(let y=0;y<H;y++){ const r=3+y*0.1, an=y*0.3-age*34; for(let s=0;s<2;s++){ const ph=an+s*3.14; this._px(ctx,x+Math.sin(ph)*r,FY-2-y,2,Math.cos(ph)>0?0:2,f*(0.5+0.5*Math.cos(ph))); } } }
      else { const pal=el===1?1:(el===0?0:4); for(let y=0;y<H;y++){ const hw=(el===1?4.5:(el===4?5:6.5))*(1-y/H*0.45)*(0.85+0.15*Math.sin(y*0.4+age*40)); const j=el===0?Math.sin(y*0.5+age*40)*1.4:0; for(let k=-Math.ceil(hw);k<=hw;k++){ const kk=Math.abs(k)/(hw+0.01); this._px(ctx,x+j+k,FY-2-y,pal,kk<0.4?0:(kk<0.75?1:2),f*(kk>0.85?0.55:0.95)*(1-y/H*0.25)); } } } }
    _waveDraw(ctx,cx,H,lean,a){ const Wd=40; for(let dx=-Wd;dx<=Wd;dx++){ const u=dx/Wd, base=Math.pow(Math.max(0,1-u*u),0.55), hc=H*base*(0.8+0.2*(u<0?1:0.7)+0.05*Math.sin(dx*0.5+this.t*8)); if(hc<1) continue; const sh=-lean*hc*0.8*(0.4+0.6*(u>0?1:0.5));
        for(let y=0;y<hc;y++){ const f=y/hc, idx=f>0.93?0:(f>0.82?1:(f>0.5?2:(f>0.25?3:4))); const wob=Math.sin(y*0.4+this.t*8+dx*0.2)*0.8; this._px(ctx,cx+dx+sh*f*f+wob*f,FY-1-y,1,idx,a*(f>0.9?1:0.9)); }
        this._px(ctx,cx+dx+sh,FY-2-hc,1,0,a); if(((dx+Math.floor(this.t*10))&3)===0) this._px(ctx,cx+dx+sh,FY-4-hc,1,0,a*0.8); } }
    _yline(x){ return this._yl(x); }
    _helix(ctx,x0,x1,t,a){ if(x1-x0<2) return; const body=90, tail=Math.max(0,x1-x0);
      ctx.save(); ctx.globalCompositeOperation='lighter'; for(let x=x0;x<=x1;x+=5){ const u=x1-x, k=clamp(1-u/body); this._glow(ctx,x,this._yl(x),6+10*k,0.2*a*(0.4+k),2); } this._glow(ctx,x1,this._yl(x1),24,0.6*a,2); ctx.restore();
      for(let x=x0;x<=x1;x++){ const u=x1-x, k=clamp(1-u/body), rad=2+11*Math.pow(k,0.8), yc=this._yl(x); this._px(ctx,x,yc,2,0,a*0.5*k);
        for(let s=0;s<3;s++){ const ph=u*0.35-t*34+s*2.094, yy=yc+Math.sin(ph)*rad, z=Math.cos(ph); this._px(ctx,x,yy,2,z>0.3?0:(z>-0.3?1:3),a*(0.35+0.65*k)*(z>0?1:0.6)); if(z>0) this._px(ctx,x,yy+1,2,2,a*0.5*k); } }
      for(let k=0;k<6;k++){ const cx=x1-((k*17+t*70)%body), kk=clamp(1-(x1-cx)/body); if(cx<x0) continue; const cy=this._yl(cx), ry=3+12*kk; for(let i=0;i<24;i++){ const an=i/24*6.2832; this._px(ctx,cx+Math.cos(an)*2.5,cy+Math.sin(an)*ry,2,1,a*0.7*kk); } }
      for(let k=0;k<12;k++) this._px(ctx,x1+k,this._yl(x1),2,k<4?0:1,a*(1-k/12)); }
    _dome(ctx,front){ const t=this.t, x=this.TX, fade=clamp((2.7-t)/0.4); if(fade<=0||t<0.7) return; const H=50*eo(clamp((t-0.7)/0.8))*(t>1.75&&t<1.95?1+0.12*Math.sin((t-1.75)/0.2*Math.PI):1), RR=56;
      for(let m=0;m<10;m++){ const am=m/10*6.2832+t*0.25, isF=Math.sin(am)>0; if(isF!==front) continue; for(let s=0;s<=22;s++){ const ph=s/22*1.5708, px=x+Math.cos(am)*RR*Math.cos(ph), py=FY-2+Math.sin(am)*RR*0.32*Math.cos(ph)-H*Math.sin(ph); this._px(ctx,px,py,1,s>19?0:(s%4===0?1:2),fade*(front?0.85:0.5)); this._px(ctx,px+1,py,1,3,fade*(front?0.5:0.3)); } }
      for(let lv=1;lv<=3;lv++){ const ph=lv/4*1.5708, rr=RR*Math.cos(ph), hy=-H*Math.sin(ph); for(let i=0;i<48;i++){ const an=i/48*6.2832, isF=Math.sin(an)>0; if(isF!==front) continue; this._px(ctx,x+Math.cos(an)*rr,FY-2+Math.sin(an)*rr*0.32+hy,1,i%2?1:2,fade*(front?0.7:0.4)); } } }
    _bigOrb(ctx,x,y,r,t,a){ ctx.save(); ctx.globalCompositeOperation='lighter'; for(let k=0;k<5;k++){ const an=t*6+k*1.2566; this._glow(ctx,x+Math.cos(an)*r*0.6,y+Math.sin(an)*r*0.6,r*2.2,0.4*a,k); } ctx.restore();
      const X=Math.round(x),Y=Math.round(y),Rr=Math.ceil(r); for(let dy=-Rr;dy<=Rr;dy++)for(let dx=-Rr;dx<=Rr;dx++){ const dd=Math.hypot(dx,dy); if(dd>r) continue; const e=dd/r, sec=((Math.atan2(dy,dx)+t*4)/6.2832*5+10)%5|0; ctx.fillStyle=e<0.4?fs(4,0,a):fs(sec,e>0.8?3:(e>0.6?2:1),a); ctx.fillRect(X+dx,Y+dy,1,1); } }
    drawBack(ctx,sprite){
      if(!this.running) return; const t=this.t, sk=this.skill; this.screenFx.desat=0; this.screenFx.dim=0; this.screenFx.skyDim=0;
      if(sk==='flame') this._dark(ctx,0.28*clamp((t-0.1)/0.4)*clamp((2.4-t)/0.5),'30,10,6');
      else if(sk==='tide') this._dark(ctx,0.3*clamp((t-0.1)/0.4)*clamp((2.6-t)/0.5),'6,14,34');
      else if(sk==='gale') this._dark(ctx,0.24*clamp((t-0.1)/0.4)*clamp((2.2-t)/0.5),'8,22,18');
      else if(sk==='primal') this._dark(ctx,0.5*clamp((t-0.1)/0.6)*clamp((4.2-t)/0.6),'26,14,8');
      else if(sk==='chill') this._dark(ctx,0.3*clamp((t-0.1)/0.4)*clamp((2.5-t)/0.5),'6,12,30');
      else if(sk==='lumin') this._dark(ctx,0.42*clamp((t-0.1)/0.4)*clamp((1.9-t)/0.5),'10,10,26');
      for(const c of this.cracks){ const age=t-c.t0; if(age<0) continue; const grow=clamp(age/0.3), cool=clamp(age/2.2), n=Math.max(1,(c.pts.length*grow)|0);
        for(let i=0;i<n-1;i++){ const a=c.pts[i],b=c.pts[i+1]; this._line(ctx,a[0],a[1]+1,b[0],b[1]+1,c.pal,5,(1-cool*0.5)*0.9); this._line(ctx,a[0],a[1],b[0],b[1],c.pal,cool<0.25?1:(cool<0.6?2:3),1-cool*0.7); } }
      if(sk==='flame'){ const q=clamp((t-0.1)/0.3)*clamp((1.0-t)/0.2); if(q>0){ this._circ(ctx,CX,FY-2,26*q+3,0.3,0.9*q,t*3,16,0,2); this._circ(ctx,CX,FY-2,15*q+2,0.3,0.9*q,-t*4,9,2,0); this._star(ctx,CX,FY-2,20*q,0.3,t*2,0,0.7*q); } }
      if(sk==='gale'){ const q=clamp((t-0.1)/0.3)*clamp((1.1-t)/0.3); if(q>0){ this._circ(ctx,CX,FY-2,28*q+3,0.3,0.9*q,t*4,18,2,1); this._circ(ctx,CX,FY-2,16*q+2,0.3,0.9*q,-t*5,10,1,2); } }
      if(sk==='primal'){ const g=clamp((t-0.15)/0.5)*clamp((4.0-t)/0.5), RR=48*eo(clamp((t-0.15)/0.6)); if(g>0){ const sp=t*0.9; this._circ5(ctx,CX+6,FY-2,RR,0.3,g,sp,30); this._circ5(ctx,CX+6,FY-2,RR*0.74,0.3,g,-sp*1.3,20); this._star(ctx,CX+6,FY-2,RR*0.9,0.3,sp*0.5,4,g*0.8); this._star(ctx,CX+6,FY-2,RR*0.6,0.3,-sp*0.8,3,g*0.8);
          ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,CX+6,FY-4,RR*1.1,0.2*g,3); ctx.restore(); } }
      if(sk==='chill'){ const q=clamp((t-0.1)/0.4)*clamp((2.6-t)/0.4), x=this.TX, y=FY-2; if(q>0){ const R0=58*eo(clamp((t-0.1)/0.5)), sp=t*0.8;
          this._circ(ctx,x,y,R0,0.32,q,sp,28,1,0); this._circ(ctx,x,y,R0*0.74,0.32,q,-sp*1.4,20,0,1); this._circ(ctx,x,y,R0*0.46,0.32,q,sp*2,12,1,2); this._star(ctx,x,y,R0*0.9,0.32,sp*0.6,1,q*0.9); this._star(ctx,x,y,R0*0.6,0.32,-sp*0.3,2,q*0.8);
          ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,x,y,R0*1.1,0.22*q,1); ctx.restore(); this._dome(ctx,false); } }
      if(sk==='lumin'){ const q=clamp((t-1.05)/0.2)*clamp((2.5-t)/0.5), x=this.TX, y=FY-2; if(q>0){ const sp=t*1.2; this._circ(ctx,x,y,46,0.32,q,sp,28,4,0); this._circ(ctx,x,y,32,0.32,q,-sp*1.4,20,0,4); this._star(ctx,x,y,42,0.32,sp*0.6,4,q*0.9); this._star(ctx,x,y,28,0.32,-sp,0,q*0.8); ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,x,y,52,0.3*q,4); ctx.restore(); } }
      if(sk==='attune'){ const q=clamp(t/0.4)*(this.stopAt!==null?clamp(1-(t-this.stopAt)/0.4):1); if(q>0){ this._circ5(ctx,CX,FY-2,40*q+2,0.3,0.9*q,t*1.2,24); this._circ5(ctx,CX,FY-2,26*q+1,0.3,0.9*q,-t*1.8,16); this._star(ctx,CX,FY-2,34*q,0.3,t*0.9,4,0.7*q);
          const pu=0.5+0.5*Math.sin(t*5), ox=this.offset.x, oy=this.offset.y, ci=Math.floor(t*1.5)%5; for(const [dx,dy] of [[-2,0],[2,0],[0,-2],[0,2]]) this._ghost(ctx,sprite,ox+dx,oy+dy,q*(0.28+0.2*pu),`rgb(${ELRGB[ci]})`); } }
    }
    draw(ctx,sprite){
      if(!this.running) return; const t=this.t, sk=this.skill;
      for(const rg of this.rings){ if(rg.age<0) continue; const q=rg.age/rg.life, rad=rg.rad+(rg.rad2-rg.rad)*eo(q), a=(1-q)*clamp(q*7); for(let th=0;th<rg.th;th++){ const rr=rad-th, n=Math.max(24,Math.round(rr*2.4)); for(let i=0;i<n;i++){ const an=i/n*6.2832; this._px(ctx,rg.x+Math.cos(an)*rr,rg.y+Math.sin(an)*rr*rg.sq,rg.pal,th===0?(q<0.4?0:2):(q<0.5?3:4),a*(th===0?1:0.8)); } } }
      for(const p of this.pil) this._pillar(ctx,p,t);
      if(sk==='primal'){ for(const sp of this.spikes){ const age=t-sp.t0; if(age<0) continue; const rise=clamp(age/0.1), fall=clamp((age-1.0)/0.5); const h=sp.h*rise*(1-fall); if(h>1) this._spike(ctx,sp.x,h,sp.w,1-fall*0.5); } }
      if(sk==='flame'){ const [ox,oy]=this._oc();
        if(t>0.1&&t<0.8){ const r=2+8*eo(clamp((t-0.1)/0.7)), a=clamp((t-0.1)/0.15); this._orbEl(ctx,ox,oy,r,0,t,a); for(let i=0;i<3;i++){ const an=t*10+i*2.094, rr=r+5; this._disc(ctx,ox+Math.cos(an)*rr,oy+Math.sin(an)*rr*0.6,1.3,0.1,a,i%2?1:0); } }
        else if(t>=0.8&&t<1.2){ const [px,py]=this._fPos((t-0.8)/0.4); this._orbEl(ctx,px,py,9,0,t,1); }
        const age=t-1.35; if(age>0&&t<2.55){ const sg=clamp(age/0.25)*clamp((2.55-t)/0.4), x=this.TX, y=this.TY; this._circ(ctx,x,y,24,0.55,sg,t*2.2,20,0,3); this._circ(ctx,x,y,15,0.55,sg,-t*3,12,2,0); this._star(ctx,x,y,19,0.55,t*1.6,0,sg*0.9); this._circ(ctx,x,FY-2,40,0.3,sg*0.9,-t*1.4,26,0,2); this._star(ctx,x,FY-2,34,0.3,t*0.9,2,sg*0.7);
          for(let i=0;i<4;i++){ const an=t*3+i*1.5708; this._orbEl(ctx,x+Math.cos(an)*26,y+Math.sin(an)*13,2.6,0,t,sg*(Math.sin(an)>0?1:0.6)); }
          ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,x,y,30,0.3*sg,0); ctx.restore(); } }
      if(sk==='tide'){ const w=this._wv(t); if(w.H>1&&t<1.75){ const a=clamp((1.75-t)/0.3); this._waveDraw(ctx,w.cx,w.H,w.lean,a); ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,w.cx,FY-w.H*0.6,w.H*0.9,0.18*a,1); ctx.restore(); }
        const age=t-1.35; if(age>0&&t<2.8){ const sg=clamp(age/0.25)*clamp((2.8-t)/0.5), x=this.TX; for(let k=0;k<3;k++) this._circ(ctx,x,FY-2,34-k*9,0.3,sg*0.9,t*(3+k)*(k%2?-1:1),22-k*4,k%2?0:1,2);
          this._circ(ctx,x,this.TY,22,0.5,sg,t*3,18,1,0); this._circ(ctx,x,this.TY,15,0.5,sg,-t*4,12,0,1); ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,x,this.TY,28,0.25*sg,1); ctx.restore(); } }
      if(sk==='gale'){ const [hx,hy]=this.hand();
        if(t>0.1&&t<0.7){ const k=clamp((t-0.1)/0.6); for(let n=0;n<24;n++){ const an=t*14+n*0.5, r=3+n*0.55*k; this._px(ctx,hx+Math.cos(an)*r*1.4,hy+Math.sin(an)*r,2,n<6?0:(n<14?1:2),(0.9-n/30)*k); } ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,hx,hy,10+16*k,0.35*k,2); ctx.restore(); }
        const g=this._g0; if(g&&t>0.7&&t<1.75){ const q=clamp((t-0.7)/0.5), L=this._gL, head=g[0]+q*L; let tail=Math.max(g[0],head-90), fa=1; if(t>1.2){ const k=clamp((t-1.2)/0.5); tail=Math.max(g[0],g[0]+L-90)+k*90; fa=1-k*0.7; if(tail>=head-1) tail=head-2; } this._helix(ctx,tail,head,t,fa); } }
      if(sk==='primal'){
        if(t>0.15&&t<2.5){ const ob=[]; for(let k=0;k<5;k++){ const ang=this._orbAng(k,t), co=t>1.9?1-eo(clamp((t-1.9)/0.4)):1, rr=26*co, cx=CX+6+Math.cos(ang)*rr, cy=SY-6+Math.sin(ang)*rr*0.45, fr=Math.sin(ang)>0, r=(2+5*eo(clamp((t-0.15-k*0.1)/0.5)))*(t>1.9?1+0.3*clamp((t-1.9)/0.4):1); ob.push([fr?1:0,cx,cy,r,k]); } ob.sort((a,b)=>a[0]-b[0]); const a0=clamp((t-0.15)/0.2)*clamp((2.5-t)/0.15); for(const o of ob) this._orbEl(ctx,o[1],o[2],o[3],o[4],t,a0*(o[0]?1:0.65)); }
        if(t>=1.9&&t<2.5){ const [px,py]=this._bigPos(t), r=4+10*eo(clamp((t-1.9)/0.4)); this._bigOrb(ctx,px,py,r,t,1); } }
      if(sk==='chill'){ this._dome(ctx,true); const q=clamp((t-0.6)/0.4)*clamp((2.5-t)/0.4); if(q>0){ for(let i=0;i<12;i++){ const ph=((t*0.35+i/12)%1), an=i*2.4, rr=48*ph, bx=this.TX+Math.cos(an)*rr, by=FY-2+Math.sin(an)*rr*0.32-ph*34; this._disc(ctx,bx,by,1.4+(i%3)*0.4,0.15,q*(1-ph)*0.9,1); } } }
      if(sk==='lumin'){ const x=this.TX, sa=clamp((t-0.5)/0.2)*clamp((1.65-t)/0.3);
        if(sa>0){ ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,x,10,34*sa,0.7*sa,4); this._glow(ctx,x,10,14,0.9*sa,0); ctx.restore(); const L=26+22*sa; this._line(ctx,x-L*1.6,10,x+L*1.6,10,4,0,sa); this._line(ctx,x,10-L*0.7,x,10+L*0.7,4,0,sa); for(let k=0;k<8;k++){ const an=k*0.7854+t*1.5, len=L*(k%2?0.55:0.9); this._line(ctx,x,10,x+Math.cos(an)*len,10+Math.sin(an)*len,4,k%2?1:0,sa*0.8); }
          if(t>0.9&&t<1.5){ const ra=clamp(1-(t-1.05)/0.4); for(let k=0;k<9;k++){ const an=0.35+k*0.3, len=70*clamp((t-0.9)/0.15); this._line(ctx,x,10,x+Math.cos(an)*len*0.9,10+Math.sin(an)*len,k%2?4:0,k%2?2:1,0.5*ra); } } }
        const age=t-1.05; if(age>-0.05&&age<0.7){ const f=clamp(1-(age-0.25)/0.45), gw=clamp((age+0.05)/0.08), w=lerp(18,8,clamp(age/0.5)); if(f>0){ ctx.save(); ctx.globalCompositeOperation='lighter'; for(let y=8;y<this.TY*gw;y+=3){ this._glow(ctx,x,y,w*1.9,0.4*f,4); this._glow(ctx,x,y,w*1.0,0.5*f,0); } ctx.restore();
            for(let y=8;y<this.TY*gw;y++){ const hw=w*0.45*(0.85+0.15*Math.sin(y*0.4+age*40)); for(let k=-Math.ceil(hw);k<=hw;k++){ const kk=Math.abs(k)/(hw+0.01); this._px(ctx,x+k,y,kk<0.5?0:(kk<0.8?1:2),kk<0.5?0:(kk<0.8?1:3),f*(kk>0.85?0.6:1)); } }
            for(let r=0;r<4;r++){ const yy=8+((age*220+r*34)%Math.max(20,this.TY-8)); for(let i=0;i<26;i++){ const an=i/26*6.2832; this._px(ctx,x+Math.cos(an)*(w*0.6+5),yy+Math.sin(an)*2.5,4,1,f*0.9); } } } } }
      if(sk==='attune'){ const q=clamp(t/0.4)*(this.stopAt!==null?clamp(1-(t-this.stopAt)/0.4):1); const ob=[]; for(let k=0;k<5;k++){ const an=t*1.6+k*1.2566, cx=CX+Math.cos(an)*30, cy=FY-34+Math.sin(an)*8-Math.sin(t*2+k)*3; ob.push([Math.sin(an)>0?1:0,cx,cy,k]); } ob.sort((a,b)=>a[0]-b[0]); for(const o of ob) this._orbEl(ctx,o[1],o[2],3.4,o[3],t,q*(o[0]?1:0.6)); }
      for(const f of this.flares){ const q=f.age/f.life, L=f.L*(0.4+q*0.9), a=(1-q); for(let k=0;k<8;k++){ const an=k*0.7854, len=L*(k%2?0.5:1); for(let s=2;s<len;s++){ this._px(ctx,f.x+Math.cos(an)*s,f.y+Math.sin(an)*s*0.9,f.pal,s<len*0.5?0:1,a*(1-s/len)); } }
        if(f.cross){ this._line(ctx,f.x-L*1.7,f.y,f.x+L*1.7,f.y,f.pal,0,a); this._line(ctx,f.x,f.y-L*1.1,f.x,f.y+L*1.1,f.pal,0,a); } }
      ctx.save(); ctx.globalCompositeOperation='lighter';
      const nf=this.parts.reduce((n,p)=>n+(p.k==='f'),0), df=Math.min(1,160/Math.max(1,nf)); for(const p of this.parts){ if(p.k!=='f') continue; const q=p.age/p.life; this._disc(ctx,p.x,p.y,Math.max(0.6,p.r*Math.pow(1-q,0.6)),q,Math.min(1,(1-q)*1.5)*0.62*df,p.pal||0); }
      for(const p of this.parts){ if(p.k!=='p') continue; const q=p.age/p.life; this._glow(ctx,p.x,p.y,p.r*3*(0.5+q),0.7*(1-q),p.pal||0); }
      if(sk==='primal'&&t>2.5&&t<3.1) this._glow(ctx,this._X0(),FY-4,120,0.5*clamp(1-(t-2.5)/0.6),3);
      if(sk==='flame'&&t>1.2&&t<1.7) this._glow(ctx,this.TX,this.TY,60,0.55*clamp(1-(t-1.2)/0.5),0);
      if(sk==='lumin'&&t>1.05&&t<1.6) this._glow(ctx,this.TX,this.TY,70,0.6*clamp(1-(t-1.05)/0.55),4);
      ctx.restore();
      for(const p of this.parts){ const q=p.age/p.life;
        if(p.k==='s'){ this._px(ctx,p.x,p.y,p.pal||0,q<0.4?0:(q<0.7?1:2),1-q); this._px(ctx,p.x-p.vx*0.02,p.y-p.vy*0.02,p.pal||0,2,0.7*(1-q)); }
        else if(p.k==='d'){ ctx.fillStyle=`rgba(${p.r>1?'150,106,64':'104,72,46'},${1-q*0.6})`; ctx.fillRect(Math.round(p.x),Math.round(p.y),p.r,p.r); }
        else if(p.k==='q'){ ctx.fillStyle=`rgba(${p.r>1?'190,140,70':'140,94,48'},${Math.min(1,(1-q)*2)})`; ctx.fillRect(Math.round(p.x),Math.round(p.y),p.r,p.r); }
        else if(p.k==='g'){ const a=Math.min(1,(1-q)*1.6)*(0.6+0.4*Math.sin(p.age*14+p.ph)); this._px(ctx,p.x,p.y,p.pal,0,a); this._px(ctx,p.x-1,p.y,p.pal,2,a*0.8); this._px(ctx,p.x+1,p.y,p.pal,2,a*0.8); this._px(ctx,p.x,p.y-1,p.pal,2,a*0.8); this._px(ctx,p.x,p.y+1,p.pal,2,a*0.8); }
        else if(p.k==='l'){ const a=Math.min(1,(1-q)*1.8); const s=p.vx>=0?1:-1; this._px(ctx,p.x,p.y,p.pal,0,a); this._px(ctx,p.x+s,p.y+1,p.pal,2,a*0.9); this._px(ctx,p.x+2*s,p.y+1,p.pal,3,a*0.6); }
        else if(p.k==='b'){ this._px(ctx,p.x,p.y,p.pal,1,1-q); this._px(ctx,p.x,p.y-1,p.pal,0,0.8*(1-q)); } }
      if(this.flash>0&&!this.hostScreenFx){ ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.fillStyle=`rgba(${TINT[sk]},${(sk==='primal'||sk==='lumin'?0.34:0.3)*Math.min(1,this.flash)})`; ctx.fillRect(-8,-8,this.W+16,this.H+16); ctx.restore(); }
    }
  }
  root.HermitElemArchVfx=HermitElemArchVfx; if(typeof module!=='undefined') module.exports={HermitElemArchVfx,HP};
})(typeof window!=='undefined'?window:globalThis);
