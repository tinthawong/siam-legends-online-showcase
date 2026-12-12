// GunCobraVfx "สายงู" — นักปืน (7 สกิลแอคทีฟ/บัฟ · สไตล์ กับดัก ระเบิดควัน พิษ เขียว-ม่วง งูเห่า · Canvas 2D พิกเซลอาร์ต · ปล่อยทันที ไม่มีช่วงชาร์จ)
//   'mine'   a1 กับดักระเบิดหน่วง (Lv.60)  : โยนกับดักลงวงรอบเป้า วางพื้นกะพริบไฟเขียว หน่วงเล็กน้อยแล้วระเบิดพิษ ศัตรูในวง ≤5 ตัวช้าลง (status 'slow')
//   'smoke'  a2 ลูกระเบิดควัน (Lv.80)      : โยนกระป๋องควัน ควันเขียวเทาปะทุคลุมวง ศัตรู ≤5 ตัวเกราะแตก (status 'defdown')
//   'snare'  a3 กับดักตรึงเท้า (Lv.100)    : วางกับดักอักขระ ฟันเหล็กงับที่เท้าศัตรู ≤5 ตัว ลวดโซ่ร้อยเป็นวง ตรึง/มึน 1 วิ (status 'stun')
//   'chain'  u1 ระเบิดลูกโซ่ (ไม้ตาย Lv.140): ฟ้ามืดเขียว งูเห่าพิษผุดกลางวง ทุ่นระเบิดทั่ววงระเบิดต่อกันเป็นลูกโซ่ งูพุ่งฟาด ระเบิดใหญ่ปิดท้าย รัศมี 5 ช่อง ≤8 ตัว มึน 1 วิ (status 'stun')
//   'venom'  t1 กระสุนพิษงู (Lv.70)         : กระสุนพิษเลื้อยคดเป็นงู กัดเป้าหมายเดียว รอยเขี้ยวคู่ หยดพิษ (status 'poison')
//   'fog'    t2 หมอกควันพิษ (Lv.110)       : โยนกระป๋อง หมอกพิษเขียวฟองคลุมวง ค้าง 6 ติ๊ก ศัตรู ≤5 ตัว (status 'poison')
//   'support' b1 หน่วยสนับสนุนดินปืน (บัฟปาร์ตี้ รัศมี 6 ช่อง): ลังกระสุนหล่นลงข้างตัว คลื่นวงกว้าง 6 ช่องแผ่เป็นจังหวะ ลูกศร ATK ขึ้น ประกายคริ · opts.loop=true ค้างจนสั่ง fx.stop()
// ออกแบบหันขวา (E) — ทิศซ้ายให้เกมกลับด้านทั้งฉาก · เอฟเฟ็กต์เป็นโค้ดทั้งหมด
//   cobraImg: รูปงูเห่าพิษ (Image หรือ Canvas พื้นโปร่งใส สูง ~120px) ใช้กับ chain (u1) · ไม่ใส่ = ใช้งูที่วาดด้วยโค้ด · fx.setCobra(img) ใส่ทีหลังได้
// ผืนผ้าใบ w×h (ค่าเริ่ม 420x140; ควรกว้างอย่างน้อย CX+reach+48) · ตัวละคร (เซลล์ 68) วางที่ (CX-34+offset.x, SY+offset.y) · CX=112 SY=61 เท้า y=116
// opts: {targets:[{x,y}], tilePx(32), reach(6 ช่อง), hostScreenFx, w, h, loop, cobraImg, onHit:(e)=>{}}
//   targets = ศัตรูจริง x=พิกเซลข้างหน้า(+)/หลัง(−)ตัวละคร, y=ความสูงกลางตัวเหนือพื้น · เป้าหลัก = ตัวที่ใกล้สุดข้างหน้า
//   onHit({skill,index,x,y,power,status,statuses,t}) · ใครโดน: mine/smoke/snare/fog/chain = ศัตรูในวงรอบเป้าหลัก (วัดระยะแนวนอน) ≤ตามตาราง · venom = เป้าหลักตัวเดียว · support ไม่มี hit
//   fog โดน 6 ติ๊ก (power 0.5) · chain โดน 2 รอบ (ลูกโซ่ power 1.2 / ระเบิดปิด power 2.6 + stun)
// ใช้: fx.start(); ทุกเฟรม: fx.update(dt,sprite); ctx.translate(fx.shake.x,fx.shake.y); fx.drawBack(ctx,sprite);
//   วาดตัวละคร (ตำแหน่ง + fx.offset, ท่า fx.poseKey()); fx.draw(ctx,sprite) · hostScreenFx=true → อ่าน fx.screenFx {flash,tint,skyDim}
// ท่าที่ใช้ (แถบ 14 เฟรม 68px): G_A G_A2 G_B G_C G_D IDLE SN_L SN_A SN_R SN_E BR_L BR_A BR_A2 BR_E · ท่าโยน = BR_A2 · จุดปากกระบอกอยู่ในตาราง MZP · จุดโยนอยู่ที่ fx.throwPt()
(function (root) {
  const CX=112, SY=61, FY=116, W0=420, H0=140, CELL=68;
  const MZP={G_A:[52,45],G_A2:[49,47],G_B:[53,45],G_C:[54,45],G_D:[57,40],SN_L:[57,39],SN_A:[57,35],SN_R:[56,43],SN_E:[57,41],BR_L:[24,12],BR_A:[11,12],BR_A2:[11,13],BR_E:[54,49],IDLE:[57,40]};
  const EYE=[CX-CELL/2+43, SY+24];
  const PAL=[
    [[236,255,200],[190,250,110],[110,210,60],[50,150,40],[24,90,36],[10,46,22]],        // 0 เขียวพิษ
    [[255,255,240],[236,255,214],[200,240,170],[150,210,130],[100,160,96],[60,100,64]],  // 1 ขาวเขียว
    [[255,252,220],[255,236,150],[255,204,70],[232,150,30],[170,96,20],[100,54,14]],     // 2 ทองเหลือง
    [[170,186,160],[124,142,116],[88,104,84],[56,70,56],[34,44,36],[16,22,18]],          // 3 ควัน/เหล็ก
    [[246,226,255],[214,160,250],[160,90,226],[110,50,170],[64,26,110],[32,12,64]] ];    // 4 ม่วงพิษ
  const DUR={mine:2.0,smoke:2.2,snare:2.0,chain:3.4,venom:1.3,fog:2.7,support:3.0};
  const NAME={mine:'กับดักระเบิดหน่วง',smoke:'ลูกระเบิดควัน',snare:'กับดักตรึงเท้า',chain:'ระเบิดลูกโซ่ (ไม้ตาย)',venom:'กระสุนพิษงู',fog:'หมอกควันพิษ',support:'หน่วยสนับสนุนดินปืน (บัฟปาร์ตี้)'};
  const TINT={mine:'170,240,120',smoke:'190,220,160',snare:'170,240,120',chain:'170,240,120',venom:'180,250,130',fog:'170,230,130',support:'200,240,150'};
  const DCOL=['110,90,60','70,60,44','210,176,90','50,56,44'];
  const RAD={mine:96,smoke:96,snare:96,fog:96,chain:160}, MAXT={mine:5,smoke:5,snare:5,fog:5,chain:8};
  const mx=(R,p)=>p===8?(R()<0.6?0:1):p===9?(R()<0.5?0:4):p;
  function rng(seed){ let a=seed>>>0; return ()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)), eo=q=>1-Math.pow(1-q,3), ei=q=>q*q*q, lerp=(a,b,q)=>a+(b-a)*q;
  const STY=PAL.map(P=>P.map(c=>Array.from({length:9},(_,k)=>`rgba(${c[0]},${c[1]},${c[2]},${k/8})`)));
  const fs=(pi,i,a)=>STY[pi][Math.max(0,Math.min(5,i))][Math.max(0,Math.min(8,Math.round(a*8)))];
  class GunCobraVfx {
    constructor(skill='barrage', seed=5, opts={}){ this.skill=skill; this.seed=seed; this.loop=!!opts.loop; this.running=false; this.shake={x:0,y:0}; this.offset={x:0,y:0}; this.spriteAlpha=1; this.onHit=opts.onHit||null; this.cobraImg=opts.cobraImg||null;
      this.W=opts.w||W0; this.H=opts.h||H0; this.tilePx=opts.tilePx||32; this.reach=opts.reach||6*this.tilePx; this.hostScreenFx=!!opts.hostScreenFx; this.primaryFirst=!!opts.primaryFirst; this.mzp=opts.mzp||null;
      this.screenFx={flash:0,tint:'170,240,120',desat:0,dim:0,skyDim:0}; this.setTargets(opts.targets); this.reset(); }
    setCobra(img){ this.cobraImg=img||null; }
    setTargets(list){ let L=(list&&list.length?list:[{x:96,y:24}]).filter(t=>t.x>-40&&t.x<=this.reach+8); if(!L.length) L=[{x:Math.min(96,this.reach),y:24}];
      const fwd=L.filter(t=>t.x>=0).sort((a,b)=>a.x-b.x), back=L.filter(t=>t.x<0); const prim=(this.primaryFirst?L[0]:(fwd[0]||back[0])); const rest=L.filter(t=>t!==prim);
      this.prim=prim; this.TX=CX+prim.x; this.TY=FY-prim.y; this.others=rest.map(t=>({x:CX+t.x,y:FY-t.y})); }
    static get DURATION(){ return DUR; } static get NAMES(){ return NAME; } static get SIZE(){ return {w:W0,h:H0,cx:CX,sy:SY,cell:CELL}; }
    reset(){ this.r=rng(this.seed); this.t=0; this.T0=0; this.parts=[]; this.fired={}; this.acc={}; this.flash=0; this.shAmp=0; this.hs=0; this.kick=0; this.rings=[]; this.flares=[]; this.cracks=[]; this.hits=[]; this.shots=[]; this.marks=[]; this.rets=[]; this.stopAt=null; this._edge=null; this._q=[]; this.shells=[]; this.zones=[]; this.mines=[]; this.jaws=[]; this.fangs=[]; this.pillars=[]; this.crate=null; this._cobra=null; this._E=null; }
    start(){ this.reset(); this.running=true; this._pose(); }
    stop(){ if(this.running&&this.stopAt===null) this.stopAt=this.t; }
    get active(){ return this.running; } get duration(){ return this.loop&&this.skill==='support'?Infinity:DUR[this.skill]; }
    once(k,tt){ if(this.t>=tt&&!this.fired[k]){ this.fired[k]=1; return true;} return false; }
    rate(k,hz,dt,fn){ this.acc[k]=(this.acc[k]||0)+hz*dt; while(this.acc[k]>=1){ this.acc[k]-=1; fn(); } }
    _T(){ return [{x:this.TX,y:this.TY}].concat(this.others); }
    hand(){ const Z=this.mzp||MZP, m=Z[this.poseKey()]||Z.SN_A; return [CX-CELL/2+m[0]+this.offset.x, SY+m[1]+this.offset.y]; }
    puff(x,y,vx,vy,r,life,g=-30,k='f',pal=0){ this.parts.push({x,y,vx,vy,r,life,age:0,g,k,pal:mx(this.r,pal)}); }
    burst(x,y,n,sp,r0=3,r1=6,up=0,life=0.6,pal=0){ const R=this.r; for(let i=0;i<n;i++){ const a=R()*6.2832, s=sp*(0.25+R()*0.85); this.puff(x+(R()-.5)*4,y+(R()-.5)*4,Math.cos(a)*s,Math.sin(a)*s*0.85-up,r0+R()*(r1-r0),life*(0.6+R()*0.8),-20,'f',pal); } }
    smoke(x,y,n,sp=30,r0=2,r1=4,up=8,life=0.8){ const R=this.r; for(let i=0;i<n;i++){ const a=R()*6.2832, s=sp*(0.2+R()*0.9); this.parts.push({x:x+(R()-.5)*4,y:y+(R()-.5)*4,vx:Math.cos(a)*s,vy:Math.sin(a)*s*0.6-up,g:-8,age:0,life:life*(0.6+R()*0.8),k:'m',r:r0+R()*(r1-r0),pal:3}); } }
    sparks(x,y,n,sp,up=20,pal=0){ const R=this.r; for(let i=0;i<n;i++){ const a=R()*6.2832, s=sp*(0.3+R()*0.9); this.parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-up,g:200,age:0,life:0.3+R()*0.45,k:'s',r:1,pal:mx(R,pal)}); } }
    debris(x,n=8,sp=110,h=1){ const R=this.r; for(let i=0;i<n;i++) this.parts.push({x:x+(R()-.5)*26,y:FY-2-R()*8,vx:(R()-.5)*sp,vy:-(50+R()*90)*h,g:260,age:0,life:0.9+R()*0.5,k:'d',r:R()<0.35?2:1,col:(R()*2)|0}); }
    casing(){ const R=this.r, M=this.hand(); this.parts.push({x:M[0]-16,y:M[1]+3,vx:-(10+R()*20),vy:-(60+R()*40),g:300,age:0,life:1.2,k:'d',r:2,col:2,bounce:1}); }
    feathers(x,y,n,sp=70,up=30,pal=1){ const R=this.r; for(let i=0;i<n;i++){ const a=R()*6.2832, s=sp*(0.3+R()*0.9); this.parts.push({x:x+(R()-.5)*8,y:y+(R()-.5)*8,vx:Math.cos(a)*s,vy:Math.sin(a)*s*0.7-up,g:34,age:0,life:0.9+R()*0.7,k:'e',r:1+(R()<0.3),pal:R()<0.55?1:0,ph:R()*6.28,fl:R()<0.5?1:-1}); } }
    shards(x,y,n,sp){ const R=this.r; for(let i=0;i<n;i++){ const a=R()*6.2832, s=sp*(0.4+R()*0.8); this.parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-30,g:230,age:0,life:0.7+R()*0.5,k:'a',r:R()<0.5?3:2,col:R()<0.45?2:0}); } }
    ring(x,y,rad,rad2,sq,life,th=2,pal=0){ this.rings.push({x,y,rad,rad2,sq,life,age:0,th,pal:mx(this.r,pal)}); }
    aura(dt,hz,ox,oy,spd=24,pal=0){ const E=this._edge; if(!E||!E.length) return; const R=this.r; this.rate('aura',hz,dt,()=>{ const e=E[(R()*E.length)|0]; this.puff(CX-CELL/2+ox+e[0]+(R()-.5),SY+oy+e[1],(R()-.5)*8,-(spd*0.5+R()*spd),1.2+R()*1.6,0.45+R()*0.45,-30,'f',pal); }); }
    _hit(i,x,y,power,st){ const sts=st==null?[]:(Array.isArray(st)?st:[st]); const e={skill:this.skill,index:i,x:x-CX,y:FY-y,power,status:sts[0],statuses:sts,t:this.t}; this.hits.push(e); if(this.onHit) this.onHit(e); }
    _flash(a,hs=0,sh=0){ this.flash=Math.max(this.flash,a); this.hs=Math.max(this.hs,hs); this.shAmp=Math.max(this.shAmp,sh); }
    muzzle(big){ const R=this.r, M=this.hand(), mx0=M[0], my=M[1];
      const n=big?26:7; for(let i=0;i<n;i++){ const sp=(big?80:55)+R()*(big?150:80), sp2=(R()-.5)*(big?0.55:0.4); this.puff(mx0+3,my,(1-0*sp2)*sp,sp2*sp,(big?3:1.6)+R()*(big?2.6:1.6),(big?0.28:0.15)+R()*0.1,-8,'f',R()<0.5?1:0); }
      for(let i=0;i<(big?7:3);i++) this.puff(mx0+4,my,(R()-.2)*16+8,-(6+R()*14),2+R()*(big?4:2.2),0.7+R()*0.7,-6,'m');
      this.flares.push({x:mx0+3,y:my,life:big?0.16:0.08,age:0,L:big?26:12,pal:big?1:0,cross:!!big}); this.casing(); this.kick=Math.max(this.kick,big?6:3); }
    // เส้นกระสุนจาก P ผ่าน Q ต่อไปถึงขอบจอ (ext) หรือสิ้นสุดที่ Q
    _ray(P,Q,ext){ const dx=Q[0]-P[0], dy=Q[1]-P[1]; if(!ext||Math.abs(dx)<1) return [Q[0],Q[1]]; const k=ext===true?(this.W+8-P[0])/dx:1+ext/Math.hypot(dx,dy); return [P[0]+dx*k,P[1]+dy*k]; }
    _shot(P,Q,o){ this.shots.push(Object.assign({x0:P[0],y0:P[1],x1:Q[0],y1:Q[1],t0:this.t,dur:0.06,hold:0.3,w:1.6,kind:'std',len:0.5},o||{})); }
    _impact(x,y,big,pal=1){ this.burst(x,y,big?40:12,big?140:80,2.4,big?6.5:4,big?20:8,0.55,pal===1?8:pal); this.sparks(x,y,big?30:9,big?200:110,22,8); this.flares.push({x,y,life:big?0.3:0.16,age:0,L:big?38:15,pal:(pal===8||pal===9||pal===1)?1:pal,cross:!!big}); this.ring(x,y,3,big?50:26,1,0.42,2,big?1:0); this.ring(x,FY-2,3,big?78:36,0.3,0.5,3,0); this.debris(x,big?12:4,big?150:100); this.smoke(x,FY-6,big?8:3,40,3,5,8,0.7); }
    update(dt,sprite){
      if(!this.running) return;
      if(sprite&&!this._edge){ const id=sprite.getContext('2d').getImageData(0,0,CELL,CELL).data, A=(x,y)=>(x<0||y<0||x>=CELL||y>=CELL)?0:id[(y*CELL+x)*4+3]; this._edge=[]; for(let y=0;y<CELL;y++)for(let x=0;x<CELL;x++) if(A(x,y)>10&&(A(x-1,y)<10||A(x+1,y)<10||A(x,y-1)<10)) this._edge.push([x,y]); }
      let d=dt; if(this.hs>0){ this.hs-=dt; d=dt*0.05; }
      this.t+=d; const t=this.t; this.kick=Math.max(0,this.kick-d*26); this._pose();
      this.flash=Math.max(0,this.flash-dt/(this.skill==='chain'?0.32:0.2)); this.screenFx.flash=Math.min(1,this.flash); this.screenFx.tint=TINT[this.skill]; this.shAmp*=Math.pow(0.0008,dt); const sa=this.shAmp; this.shake.x=Math.round((this.r()-.5)*2*sa); this.shake.y=Math.round((this.r()-.5)*2*sa);
      for(const p of this.parts){ if(p.pal>=8) p.pal=mx(this.r,p.pal); p.age+=d; p.x+=p.vx*d; p.y+=p.vy*d; p.vy+=p.g*d; if(p.k==='e') p.vx+=Math.sin(p.age*7+p.ph)*40*d; if((p.k==='d'||p.k==='a')&&p.y>FY-1&&p.vy>0){ p.y=FY-1; p.vy*=-0.36; p.vx*=0.6; } }
      this.parts=this.parts.filter(p=>p.age<p.life); for(const r of this.rings) r.age+=d; this.rings=this.rings.filter(r=>r.age<r.life); this.flares=this.flares.filter(f=>(f.age+=d)<f.life);
      this._shellTrail(d); ({mine:this._uMine,smoke:this._uSmoke,snare:this._uSnare,chain:this._uChain,venom:this._uVenom,fog:this._uFog,support:this._uSupport})[this.skill].call(this,dt,d,t);
      for(const p of this.parts) if(p.pal>=8) p.pal=mx(this.r,p.pal);
      const end=this.skill==='support'?(this.loop?(this.stopAt!==null&&t>=this.stopAt+0.4):t>=DUR.support):t>=DUR[this.skill];
      if(end){ this.running=false; this.offset.x=this.offset.y=0; this.shake.x=this.shake.y=0; this.spriteAlpha=1; }
    }
    poseKey(){ const t=this.t, s=this.skill;
      if(s==='mine'||s==='smoke'||s==='snare'||s==='fog'){ if(t<0.5) return 'BR_A2'; }
      else if(s==='chain'){ if(t<0.6) return 'BR_A2'; }
      else if(s==='venom'){ if(t<0.04) return 'SN_L'; if(t<0.6) return 'SN_A'; if(t<0.85) return 'SN_E'; }
      else if(s==='support'){ if(t<0.35) return 'BR_A2'; }
      return 'IDLE'; }
    _pose(){ const t=this.t, o=this.offset, s=this.skill; o.x=-Math.round(this.kick); o.y=0; this.spriteAlpha=1; if(s==='support') o.y=Math.round(Math.sin(t*3)*0.6); }
    throwPt(){ return [CX-CELL/2+46+this.offset.x, SY+40+this.offset.y]; }
    _at(tt,fn){ this._q.push({t:tt,fn}); }
    _runQ(){ const t=this.t; for(const e of this._q.slice()) if(t>=e.t){ this._q.splice(this._q.indexOf(e),1); e.fn(); } }
    _near(R,max){ const P=this.TX; return [{x:this.TX,y:this.TY}].concat(this.others).map((o,k)=>({o,k})).filter(e=>Math.abs(e.o.x-P)<=R).sort((a,b)=>Math.abs(a.o.x-P)-Math.abs(b.o.x-P)).slice(0,max); }
    _lob(P,Q,ap,dur,kind,big){ this.shells.push({P,Q,C:[(P[0]+Q[0])/2,Math.min(P[1],Q[1])-ap],t0:this.t,dur,kind,big}); }
    _spos(s,q){ return this._bz(s.P,s.C,s.Q,q); }
    _shellTrail(d){ const t=this.t, R=this.r; for(const s of this.shells){ const q=(t-s.t0)/s.dur; if(q<=0||q>=1) continue; const p=this._spos(s,q); this.rate('st'+(s.t0*1000|0),50,d,()=>{ this.puff(p[0]+(R()-.5)*2,p[1]+(R()-.5)*2,(R()-.5)*10,(R()-.5)*10-4,1.2+R()*1.4,0.3,-4,'f',R()<0.6?0:4); }); } }
    _toss(ap,dur,kind,big){ const P=this.throwPt(); this.puff(P[0],P[1],20,-10,3,0.15,0,'f',1); this._lob(P,[this.TX,FY-4],ap,dur,kind,big); this.kick=Math.max(this.kick,2); }
    // ระเบิดพิษบนพื้น: sz 0 เล็ก · 1 กลาง · 2 ใหญ่
    _gboom(x,sz){ const R=this.r; this._impact(x,FY-6,sz>=1,9); this.burst(x,FY-12,sz>=2?26:10,sz>=2?150:90,2.4,sz>=2?7:4.5,sz>=2?36:16,0.6,9); this.smoke(x,FY-10,sz>=2?8:3,40,3,sz>=2?8:5,12,1.0); if(sz>=2){ this.flares.push({x,y:FY-14,life:0.3,age:0,L:38,pal:1,cross:true}); this.ring(x,FY-2,4,72,0.28,0.55,3,9); this.shAmp=Math.max(this.shAmp,4); this.hs=Math.max(this.hs,0.04); } else if(sz===1) this.shAmp=Math.max(this.shAmp,1.3); }
    // ===== 1 กับดักระเบิดหน่วง =====
    _uMine(dt,d,t){ const R=this.r, T=[this.TX,FY-3], rad=RAD.mine; this._runQ();
      if(this.once('mk',0)) this.zones.push({x:T[0],r:rad,t0:0,dur:1.0,type:'mark'});
      if(this.once('toss',0.08)) this._toss(48,0.28,'mine',false);
      if(this.once('land',0.36)){ this.mines.push({x:T[0],t0:t,det:0.8}); this.ring(T[0],FY-2,2,18,0.28,0.3,2,0); this.debris(T[0],4,60,0.5); this.shAmp=Math.max(this.shAmp,1); }
      if(this.once('det',0.8)){ this._gboom(T[0],2); this._flash(0.3,0.05,4); const E=this._near(rad,MAXT.mine); E.forEach(e=>{ const dl=Math.abs(e.o.x-T[0])/rad*0.12; this._at(t+dl,()=>{ this._hit(e.k,e.o.x,e.o.y,1.0,'slow'); this.marks.push({t0:this.t,x:e.o.x,y:e.o.y,type:'slow'}); this.burst(e.o.x,e.o.y+4,8,80,1.8,3.6,20,0.4,9); }); }); }
      if(t>0.8&&t<1.6) this.rate('em',24,d,()=>{ const x=T[0]+(R()*2-1)*rad*0.9; this.puff(x,FY-4,(R()-.5)*10,-(24+R()*40),1.1+R()*1.3,0.7,-10,'f',9); });
    }
    // ===== 2 ลูกระเบิดควัน =====
    _uSmoke(dt,d,t){ const R=this.r, T=[this.TX,FY-3], rad=RAD.smoke; this._runQ();
      if(this.once('mk',0)) this.zones.push({x:T[0],r:rad,t0:0,dur:0.5,type:'mark'});
      if(this.once('toss',0.08)) this._toss(50,0.3,'can',false);
      if(this.once('pop',0.38)){ this._gboom(T[0],1); this._flash(0.2,0.03,2.5); this.zones.push({x:T[0],r:rad,t0:t,dur:1.7,type:'smoke'}); this.ring(T[0],FY-2,4,rad,0.28,0.5,3,3);
        for(let i=0;i<34;i++){ const x=T[0]+(R()*2-1)*rad*0.9; this.parts.push({x:T[0]+(R()-.5)*10,y:FY-8-R()*8,vx:(x-T[0])*1.6,vy:-(6+R()*26),g:-4,age:0,life:1.5+R()*0.5,k:'m',r:4+R()*5,pal:3}); }
        const E=this._near(rad,MAXT.smoke); E.forEach(e=>{ const dl=0.04+Math.abs(e.o.x-T[0])/rad*0.12; this._at(t+dl,()=>{ this._hit(e.k,e.o.x,e.o.y,1.0,'defdown'); this.marks.push({t0:this.t,x:e.o.x,y:e.o.y,type:'armor'}); this.shards(e.o.x,e.o.y-6,8,90); this.sparks(e.o.x,e.o.y,8,100,10,0); }); }); }
      if(t>0.4&&t<1.9) this.rate('sm',16*clamp((2.0-t)/0.4),d,()=>{ const x=T[0]+(R()*2-1)*rad*0.9; this.parts.push({x,y:FY-6-R()*24,vx:(R()-.5)*12,vy:-(4+R()*10),g:-2,age:0,life:1.1,k:'m',r:4+R()*4,pal:3}); });
    }
    shards(x,y,n,sp){ const R=this.r; for(let i=0;i<n;i++){ const a=R()*6.2832, s=sp*(0.4+R()*0.8); this.parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-30,g:230,age:0,life:0.7+R()*0.5,k:'a',r:R()<0.5?3:2,col:R()<0.5?2:0}); } }
    // ===== 3 กับดักตรึงเท้า =====
    _uSnare(dt,d,t){ const R=this.r, T=[this.TX,FY-3], rad=RAD.snare; this._runQ();
      if(this.once('mk',0)) this.zones.push({x:T[0],r:rad,t0:0,dur:0.4,type:'mark'});
      if(this.once('toss',0.08)) this._toss(40,0.24,'mine',false);
      if(this.once('land',0.32)){ this._gboom(T[0],1); this.zones.push({x:T[0],r:rad,t0:t,dur:1.4,type:'snare'}); const E=this._near(rad,MAXT.snare); this._E=E; this._flash(0.2,0.04,3);
        E.forEach((e,i)=>{ const dl=0.03+Math.abs(e.o.x-T[0])/rad*0.1; this._at(t+dl,()=>{ this.jaws.push({x:e.o.x,t0:this.t}); this._hit(e.k,e.o.x,e.o.y,1.2,'stun'); this.marks.push({t0:this.t,x:e.o.x,y:e.o.y,type:'stun'}); this.sparks(e.o.x,FY-4,12,120,30,2); this.ring(e.o.x,FY-2,2,24,0.28,0.3,2,2); this.shAmp=Math.max(this.shAmp,1.5); }); }); }
    }
    // ===== 4 ระเบิดลูกโซ่ =====
    _uChain(dt,d,t){ const R=this.r, T=[this.TX,FY-3], rad=RAD.chain; this._runQ();
      if(this.once('mk',0.1)) this.zones.push({x:T[0],r:rad,t0:t,dur:1.9,type:'mark'});
      if(this.once('toss',0.08)) this._toss(60,0.3,'mine',true);
      if(this.once('cobra',0.3)){ this._cobra={t0:t}; this.ring(T[0],FY-2,4,60,0.28,0.5,3,9); this.burst(T[0],FY-14,18,100,2,5,16,0.5,9); this.shAmp=Math.max(this.shAmp,2.5); }
      if(this.once('land',0.38)){ const E=this._near(rad,MAXT.chain); this._E=E; const pos=[]; E.forEach(e=>pos.push(e.o.x)); while(pos.length<10) pos.push(T[0]+(R()*2-1)*rad*0.95); pos.sort((a,b)=>Math.abs(a-T[0])-Math.abs(b-T[0]));
        pos.forEach((x,i)=>{ this.mines.push({x,t0:t+i*0.02,det:0.95+i*0.09-t,ch:1}); const ti=0.95+i*0.09; this._at(ti,()=>{ this._gboom(x,1); E.forEach(e=>{ if(!e.done&&Math.abs(e.o.x-x)<30){ e.done=1; this._hit(e.k,e.o.x,e.o.y,1.2,null); this.burst(e.o.x,e.o.y+4,8,90,1.8,3.6,20,0.4,9); } }); }); }); }
      if(this.once('fin',2.0)){ for(let i=0;i<3;i++) this._at(2.0+i*0.07,()=>this._gboom(T[0]+(i-1)*36,2)); this._flash(0.7,0.1,9); this.ring(T[0],FY-2,6,rad+20,0.28,0.7,4,1); this.ring(T[0],FY-30,4,rad*0.7,1,0.55,2,9); if(this._cobra) this._cobra.gone=t; this.shAmp=Math.max(this.shAmp,8);
        const E=this._E||this._near(rad,MAXT.chain); E.forEach((e,i)=>this._at(2.0+i*0.025,()=>{ this._hit(e.k,e.o.x,e.o.y,2.6,'stun'); this.marks.push({t0:this.t,x:e.o.x,y:e.o.y,type:'stun'}); this.burst(e.o.x,e.o.y,10,120,2,5,16,0.5,9); }));
        for(let i=0;i<7;i++){ const x=T[0]+(i-3)/3*rad*0.9; this.pillars.push({x,t0:2.0+i*0.04,h:52+R()*34,w:5+R()*2.4}); } this.debris(T[0],14,190,1.2); }
      if(t>2.0&&t<3.0) this.rate('sm',12,d,()=>{ const x=T[0]+(R()*2-1)*rad*0.85; this.parts.push({x,y:FY-10,vx:(R()-.5)*10,vy:-(12+R()*16),g:-6,age:0,life:1.3,k:'m',r:4+R()*4,pal:3}); });
      if(t>0.95&&t<2.0) this.rate('em',16,d,()=>{ const x=T[0]+(R()*2-1)*rad; this.puff(x,FY-4,(R()-.5)*12,-(20+R()*40),1.1+R()*1.3,0.7,-10,'f',9); });
    }
    // ===== 5 กระสุนพิษงู =====
    _uVenom(dt,d,t){ const T=[this.TX,this.TY]; this._runQ();
      if(this.once('fire',0.06)){ this.muzzle(true); const M=this.hand(); this._shot(M,this._ray(M,T,60),{dur:0.1,hold:0.35,w:2.4,kind:'snake'}); this.kick=Math.max(this.kick,6); }
      if(this.once('hit',0.16)){ this._impact(T[0],T[1],false,9); this._hit(0,T[0],T[1],1.0,'poison'); this._flash(0.2,0.04,3); this.fangs.push({x:T[0],y:T[1],t0:t}); this.marks.push({t0:t,x:T[0],y:T[1],type:'poison'}); this.burst(T[0]+8,T[1],14,110,1.8,4,6,0.5,9); this.sparks(T[0]+6,T[1],12,150,10,9); this.ring(T[0],T[1],2,32,1,0.4,2,0); }
    }
    // ===== 6 หมอกควันพิษ =====
    _uFog(dt,d,t){ const R=this.r, T=[this.TX,FY-3], rad=RAD.fog; this._runQ();
      if(this.once('mk',0)) this.zones.push({x:T[0],r:rad,t0:0,dur:0.5,type:'mark'});
      if(this.once('toss',0.08)) this._toss(44,0.3,'can',false);
      if(this.once('pop',0.38)){ this._gboom(T[0],1); this.zones.push({x:T[0],r:rad,t0:t,dur:2.0,type:'fog'}); const E=this._near(rad,MAXT.fog); this._flash(0.2,0.03,2.5); E.forEach(e=>this.marks.push({t0:t+0.04,x:e.o.x,y:e.o.y,type:'poison',dur:2.0}));
        for(let i=0;i<6;i++) this._at(0.48+i*0.3,()=>{ E.forEach(e=>{ this._hit(e.k,e.o.x,e.o.y,0.5,'poison'); this.burst(e.o.x,e.o.y+4,4,50,1.5,3,16,0.4,9); }); }); }
      if(t>0.4&&t<2.5){ const fa=clamp((2.4-t)/0.4); this.rate('fm',22*fa,d,()=>{ const x=T[0]+(R()*2-1)*rad*0.95; this.parts.push({x,y:FY-5-R()*16,vx:(R()-.5)*14,vy:-(2+R()*8),g:-1,age:0,life:1.3,k:'m',r:5+R()*5,pal:3,tone:1}); });
        this.rate('fb',14*fa,d,()=>{ const x=T[0]+(R()*2-1)*rad*0.9; this.parts.push({x,y:FY-3-R()*8,vx:0,vy:-(12+R()*22),g:-4,age:0,life:0.9+R()*0.7,k:'o',r:1.4+R()*1.8,ph:R()*6.28}); }); }
    }
    // ===== 7 หน่วยสนับสนุนดินปืน (บัฟปาร์ตี้) =====
    _uSupport(dt,d,t){ const R=this.r, q=clamp(t/0.4)*(this.stopAt!==null?clamp(1-(t-this.stopAt)/0.4):1);
      if(this.once('drop',0.05)){ this.crate={t0:t}; }
      if(this.crate&&this.once('thud',0.3)){ this.ring(CX+26,FY-2,3,38,0.28,0.4,2,2); this.debris(CX+26,8,90,0.7); this.shAmp=Math.max(this.shAmp,1.8); this.flares.push({x:CX+26,y:FY-6,life:0.22,age:0,L:16,pal:2,cross:true}); }
      this.aura(d,34*q,this.offset.x,this.offset.y,30,9);
      this.rate('em',16*q,d,()=>{ const x=CX-14+R()*80; this.puff(x,FY-3-R()*4,(R()-.5)*8,-(20+R()*36),1.1+R()*1.2,0.8,-10,'f',R()<0.5?0:2); });
      const cyc=Math.floor((t-0.3)/1.2); if(t>=0.3&&this.once('pl'+cyc,0.3+cyc*1.2)&&q>0.4){ this.ring(CX+10,FY-2,4,192,0.28,1.0,3,9); this.ring(CX+10,FY-2,3,150,0.28,0.9,2,2); this._flash(0.08,0,0); }
      this.rate('gl',3*q,d,()=>{ const x=CX-10+R()*50, y=SY+10+R()*40; this.flares.push({x,y,life:0.2,age:0,L:7,pal:1,cross:true}); });
    }

    // ===== วาด =====
    _px(ctx,x,y,pi,i,a){ ctx.fillStyle=fs(pi,i,a); ctx.fillRect(Math.round(x),Math.round(y),1,1); }
    _disc(ctx,x,y,r,q,a,pi){ x=Math.round(x); y=Math.round(y); const Rr=Math.ceil(r); for(let dy=-Rr;dy<=Rr;dy++)for(let dx=-Rr;dx<=Rr;dx++){ const dd=Math.sqrt(dx*dx+dy*dy); if(dd>r) continue; const tt=clamp(q*0.9+dd/r*0.5); ctx.fillStyle=fs(pi,1+((tt*4.4)|0),a); ctx.fillRect(x+dx,y+dy,1,1); } }
    _line(ctx,x0,y0,x1,y1,pi,i,a){ const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0))|0; for(let k=0;k<=n;k++){ const q=n?k/n:0; this._px(ctx,x0+(x1-x0)*q,y0+(y1-y0)*q,pi,i,a); } }
    _glow(ctx,x,y,r,a,pi){ const P=PAL[pi], g=ctx.createRadialGradient(x,y,0,x,y,r); g.addColorStop(0,`rgba(${P[1][0]},${P[1][1]},${P[1][2]},${a})`); g.addColorStop(0.5,`rgba(${P[3][0]},${P[3][1]},${P[3][2]},${a*0.45})`); g.addColorStop(1,`rgba(${P[4][0]},${P[4][1]},${P[4][2]},0)`); ctx.fillStyle=g; ctx.fillRect(x-r,y-r,r*2,r*2); }
    _ell(ctx,cx,cy,rx,ry,col){ ctx.fillStyle=col; for(let dy=-Math.round(ry);dy<=ry;dy++){ const w=Math.round(rx*Math.sqrt(Math.max(0,1-(dy*dy)/(ry*ry+0.01)))); ctx.fillRect(Math.round(cx-w),Math.round(cy+dy),w*2+1,1); } }
    _dark(ctx,a,rgb='10,22,52'){ if(a<=0) return; if(this.hostScreenFx){ this.screenFx.skyDim=Math.max(this.screenFx.skyDim,a); } else { ctx.fillStyle=`rgba(${rgb},${a})`; ctx.fillRect(-8,-8,this.W+16,FY+8); } }
    _bz(P0,P1,P2,q){ const u=1-q; return [u*u*P0[0]+2*u*q*P1[0]+q*q*P2[0],u*u*P0[1]+2*u*q*P1[1]+q*q*P2[1]]; }
    // ลำกระสุน: แกนขาว ขอบฟ้า ปลายคม
    _beam(ctx,x0,y0,x1,y1,w,a,pi=0,taper=0.4){ const dx=x1-x0, dy=y1-y0, L=Math.hypot(dx,dy)||1, nx=-dy/L, ny=dx/L, n=Math.max(2,L|0);
      for(let i=0;i<=n;i++){ const u=i/n, th=w*(taper+(1-taper)*Math.min(1,u*1.6+0.2)); for(let k=-Math.ceil(th);k<=th;k++){ const kk=Math.abs(k)/(th+0.01), pal=kk<0.34?1:pi, idx=kk<0.34?0:(kk<0.7?1:3); this._px(ctx,x0+dx*u+nx*k,y0+dy*u+ny*k,pal,idx,a*(kk>0.85?0.6:1)); } } }
    // วงเล็ง
    _ret(ctx,x,y,r,a,rot,gold,big,wing){ if(a<=0.01) return; const pi=gold?2:0, N=Math.max(24,Math.round(r*5)); for(let i=0;i<N;i++){ const an=i/N*6.2832; this._px(ctx,x+Math.cos(an)*r,y+Math.sin(an)*r,pi,1,a); if(big) this._px(ctx,x+Math.cos(an)*(r-1),y+Math.sin(an)*(r-1),pi,3,a*0.7); }
      for(let k=0;k<4;k++){ const an=rot+k*1.5708, c=Math.cos(an), s=Math.sin(an); this._line(ctx,x+c*(r-3),y+s*(r-3),x+c*(r+5),y+s*(r+5),1,0,a); this._line(ctx,x+c*(r*0.25),y+s*(r*0.25),x+c*(r*0.6),y+s*(r*0.6),pi,0,a*0.85); }
      this._px(ctx,x,y,1,0,a); this._px(ctx,x+1,y,pi,1,a*0.8); this._px(ctx,x-1,y,pi,1,a*0.8); this._px(ctx,x,y+1,pi,1,a*0.8); this._px(ctx,x,y-1,pi,1,a*0.8);
      if(wing){ for(const s of [-1,1]){ for(let j=0;j<4;j++){ const y0=y-6+j*4, len=14-j*2; this._line(ctx,x+s*(r+6),y0,x+s*(r+6+len),y0-3-j,j<2?1:0,j<2?0:1,a*0.9); } } } }
    _heart(ctx,x,y,a,sc=1){ const M=['0110110','1111111','1111111','0111110','0011100','0001000']; x=Math.round(x-3.5); y=Math.round(y-3); for(let r=0;r<6;r++)for(let c=0;c<7;c++) if(M[r][c]==='1'){ ctx.fillStyle=fs(4,(r<2&&c<3)?0:(r>3?3:2),a); ctx.fillRect(x+c,y+r,1,1); } ctx.fillStyle=fs(1,0,a*0.8); ctx.fillRect(x+1,y+1,1,1); }
    _shield(ctx,x,y,a,brk){ const M=['00111100','01111110','11111111','11111111','11111111','01111110','00111100','00011000']; x=Math.round(x-4); y=Math.round(y-4); for(let r=0;r<8;r++)for(let c=0;c<8;c++) if(M[r][c]==='1'){ const edge=(r===0||c===0||c===7||r===7||M[r-1]?.[c]==='0'||M[r+1]?.[c]==='0'); ctx.fillStyle=fs(edge?2:0,edge?1:2,a); ctx.fillRect(x+c,y+r,1,1); }
      if(brk){ for(const [dx,dy] of [[3,0],[4,1],[3,2],[4,3],[3,4],[4,5],[3,6]]){ ctx.fillStyle=fs(3,4,a); ctx.fillRect(x+dx,y+dy,1,1); } } }
    _chev(ctx,x,y,a,age){ for(let j=0;j<2;j++){ const y0=y+j*5+((age*10)%5)*0.6; this._line(ctx,x-4,y0,x,y0+3,4,j?2:1,a*(j?0.7:1)); this._line(ctx,x+4,y0,x,y0+3,4,j?2:1,a*(j?0.7:1)); } }
    _crit(ctx,x,y,a,age){ const L=14+age*20; for(let k=0;k<4;k++){ const an=0.7854+k*1.5708+age*2; this._line(ctx,x,y,x+Math.cos(an)*L,y+Math.sin(an)*L,2,1,a*0.8); } this._line(ctx,x-L*1.3,y,x+L*1.3,y,1,0,a); this._line(ctx,x,y-L*1.3,x,y+L*1.3,1,0,a); this._px(ctx,x,y,1,0,a); }
    // ใบขนเหยี่ยว
    _fb(ctx,P0,P1,cv,w,a,tip){ const nx=-(P1[1]-P0[1]), ny=(P1[0]-P0[0]), nl=Math.hypot(nx,ny)||1, C=[(P0[0]+P1[0])/2+nx/nl*cv,(P0[1]+P1[1])/2+ny/nl*cv], n=Math.max(8,Math.hypot(P1[0]-P0[0],P1[1]-P0[1])|0);
      for(let i=0;i<=n;i++){ const u=i/n, p=this._bz(P0,C,P1,u), p2=this._bz(P0,C,P1,Math.min(1,u+0.03)), tx=p2[0]-p[0], ty=p2[1]-p[1], tl=Math.hypot(tx,ty)||1, qx=-ty/tl, qy=tx/tl, th=w*Math.pow(Math.sin(Math.PI*(0.12+0.88*u)),0.6)*(1-u*0.2);
        for(let k=-Math.ceil(th);k<=th;k++){ const kk=Math.abs(k)/(th+0.01), tipc=tip&&u>0.78; const pal=tipc?2:(kk<0.4?1:0), idx=tipc?(kk<0.5?0:2):(kk<0.4?1:(kk<0.8?2:3)); this._px(ctx,p[0]+qx*k,p[1]+qy*k,pal,idx,a*(kk>0.85?0.65:1)); } } }
    _flame(ctx,x,base,h,w,a,seed){ for(let y=0;y<h;y++){ const k=y/h, ww=Math.max(0.5,w*Math.pow(1-k,0.8)*(0.85+0.15*Math.sin(this.t*22+seed+y*0.5))), sw=Math.sin(this.t*9+seed+y*0.35)*k*2.2; const pal=k<0.88?0:3, idx=k<0.15?1:(k<0.4?1:(k<0.62?2:(k<0.88?3:2))); ctx.fillStyle=fs(pal,idx,a*(k>0.9?0.5:1)); ctx.fillRect(Math.round(x+sw-ww),Math.round(base-y),Math.max(1,Math.round(ww*2)),1); } }
    _gcirc(ctx,x,r,a,t){ if(a<=0.01) return; const ry=r*0.26, N=Math.max(40,Math.round(r*1.4)); this._ell(ctx,x,FY-1,r,ry,`rgba(255,130,40,${0.07*a})`);
      for(let i=0;i<N;i++){ const an=i/N*6.2832; if(i%2) continue; this._px(ctx,x+Math.cos(an)*r,FY-1+Math.sin(an)*ry,0,(i%6===0)?0:2,a*(Math.sin(an)<0?0.6:1)); }
      for(let k=0;k<8;k++){ const an=t*0.8+k*0.7854, c=Math.cos(an), s=Math.sin(an); this._line(ctx,x+c*(r-4),FY-1+s*(ry-1.2),x+c*(r+4),FY-1+s*(ry+1.2),1,0,a*0.85); }
      this._line(ctx,x-5,FY-1,x+5,FY-1,1,0,a); this._line(ctx,x,FY-1-2,x,FY-1+2,1,0,a); }
    _star(ctx,x,y,a){ x=Math.round(x); y=Math.round(y); this._px(ctx,x,y,2,0,a); this._px(ctx,x-1,y,2,1,a*0.8); this._px(ctx,x+1,y,2,1,a*0.8); this._px(ctx,x,y-1,2,1,a*0.8); this._px(ctx,x,y+1,2,1,a*0.8); }
    _chevU(ctx,x,y,a){ this._line(ctx,x-4,y+3,x,y,0,1,a); this._line(ctx,x+4,y+3,x,y,0,1,a); this._line(ctx,x-4,y+6,x,y+3,0,2,a*0.8); this._line(ctx,x+4,y+6,x,y+3,0,2,a*0.8); }
    _wringG(ctx,cx,cy,rx,ry,spin,a,pi){ if(a<=0.01||rx<1) return; const N=Math.max(28,Math.round((rx+ry)*3)); for(let i=0;i<N;i++){ const an=i/N*6.2832, s=Math.sin(an); let ph=((spin-an)/6.2832*3)%1; if(ph<0) ph+=1; if(ph>0.5) continue; const b=1-ph/0.5, dep=s<0?0.55:1, idx=b>0.8?0:(b>0.55?1:(b>0.3?2:3)); const x=cx+Math.cos(an)*rx, y=cy+s*ry; this._px(ctx,x,y,b>0.88?1:pi,b>0.88?0:idx,a*dep*(0.35+0.65*b)); this._px(ctx,x,y+1,pi,Math.min(5,idx+1),a*dep*0.6*(0.35+0.65*b)); } }

    _dropIcon(ctx,x,y,a,pal){ x=Math.round(x); y=Math.round(y); const W=[0,0,1,1,2,2,2,1]; for(let r=0;r<8;r++){ for(let k=-W[r];k<=W[r];k++){ const edge=Math.abs(k)===W[r]; this._px(ctx,x+k,y+r-4,pal,edge?2:1,a); } } this._px(ctx,x-1,y,1,0,a*0.9); }
    _chevD(ctx,x,y,a,age,pal=4){ for(let j=0;j<2;j++){ const y0=y+j*5+((age*10)%5)*0.6; this._line(ctx,x-4,y0,x,y0+3,pal,j?2:1,a*(j?0.7:1)); this._line(ctx,x+4,y0,x,y0+3,pal,j?2:1,a*(j?0.7:1)); } }
    _shield(ctx,x,y,a){ const M=['00111100','01111110','11111111','11111111','11111111','01111110','00111100','00011000']; x=Math.round(x-4); y=Math.round(y-4); for(let r=0;r<8;r++)for(let c=0;c<8;c++) if(M[r][c]==='1'){ const edge=(r===0||c===0||c===7||r===7||M[r-1]?.[c]==='0'||M[r+1]?.[c]==='0'); ctx.fillStyle=fs(edge?2:3,edge?1:2,a); ctx.fillRect(x+c,y+r,1,1); } for(const [dx,dy] of [[3,0],[4,1],[3,2],[4,3],[3,4],[4,5],[3,6]]){ ctx.fillStyle=fs(4,4,a); ctx.fillRect(x+dx,y+dy,1,1); } }
    _mineDraw(ctx,x,a,age,det,ch){ const fr=4+(age/Math.max(0.2,det))*14, on=Math.sin(age*fr*6.28)>0; const w=ch?7:9; ctx.fillStyle=`rgba(40,44,38,${a})`; ctx.fillRect(Math.round(x-w/2),FY-6,w,5); ctx.fillStyle=`rgba(190,150,60,${a})`; ctx.fillRect(Math.round(x-w/2),FY-6,w,2); ctx.fillStyle=`rgba(120,86,30,${a})`; ctx.fillRect(Math.round(x-w/2),FY-3,w,1); this._px(ctx,x,FY-8,3,1,a); this._px(ctx,x,FY-7,3,2,a);
      if(on){ this._px(ctx,x,FY-9,0,0,a); this._px(ctx,x-1,FY-9,0,1,a*0.7); this._px(ctx,x+1,FY-9,0,1,a*0.7); ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,x,FY-9,9,0.4*a,0); ctx.restore(); } this._ell(ctx,x,FY-1,w*1.4,2,`rgba(60,200,80,${0.25*a})`); }
    _jawDraw(ctx,x,age){ const c=clamp(age/0.1), dur=1.35, a=clamp((dur-age)/0.3); if(a<=0) return; const op=1-c;
      for(const s of [-1,1]){ const P0=[x+s*14,FY-1], P1=[x+s*(11-8*c),FY-11-op*12], P2=[x+s*(2+4*op),FY-21-op*7];
        for(let o=0;o<2;o++){ this._line(ctx,P0[0],P0[1]-o,P1[0],P1[1]-o,2,o?1:2,a); this._line(ctx,P1[0],P1[1]-o,P2[0],P2[1]-o,2,o?1:2,a); } this._line(ctx,P0[0],P0[1]-2,P1[0],P1[1]-2,1,0,a*0.8);
        for(let k=0;k<5;k++){ const u=0.15+k*0.19, tx=lerp(P1[0],P2[0],u)-s*0.5, ty=lerp(P1[1],P2[1],u); this._px(ctx,tx,ty+1,1,0,a); this._px(ctx,tx-s,ty+2,1,0,a); this._px(ctx,tx-s*2,ty+3,1,1,a*0.8); } }
      if(c>=1){ this._line(ctx,x-14,FY-1,x+14,FY-1,2,1,a); ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,x,FY-8,16,0.3*a,0); ctx.restore(); } }
    _crate(ctx,t){ const c=this.crate; if(!c) return; const age=t-c.t0; if(age<0) return; const q=clamp(age/0.25), y=lerp(-18,FY-13,ei(q)), x=CX+26, a=this.stopAt!==null?clamp(1-(t-this.stopAt)/0.4):1; ctx.globalAlpha=a;
      ctx.fillStyle='rgb(96,66,36)'; ctx.fillRect(x-9,Math.round(y),18,13); ctx.fillStyle='rgb(150,106,60)'; ctx.fillRect(x-9,Math.round(y),18,2); ctx.fillStyle='rgb(60,40,22)'; ctx.fillRect(x-9,Math.round(y)+12,18,1); ctx.fillRect(x-9,Math.round(y),1,13); ctx.fillRect(x+8,Math.round(y),1,13); ctx.fillStyle='rgb(190,150,60)'; ctx.fillRect(x-1,Math.round(y),3,13); ctx.fillRect(x-9,Math.round(y)+5,18,1);
      for(let i=0;i<4;i++){ ctx.fillStyle='rgb(222,176,70)'; ctx.fillRect(x-7+i*4,Math.round(y)-3,2,3); ctx.fillStyle='rgb(150,110,40)'; ctx.fillRect(x-7+i*4,Math.round(y)-1,2,1); }
      if(q>=1){ ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,x,FY-9,26,0.2*a*(0.7+0.3*Math.sin(t*5)),0); ctx.restore(); } ctx.globalAlpha=1; }
    // งูเห่าพิษ (โค้ดแทนรูปจริง) หันขวา · cx ฐาน · by พื้น · rise 0..1 · a ความทึบ
    _cobraDraw(ctx,cx,by,sc,a,rise,t){ if(a<=0.01||rise<=0.02) return; const S=sc, H=84*S*rise, N=Math.max(6,Math.round(H/2.2)); const P=u=>[cx+Math.sin(u*5.2+t*2.2)*7*(0.4+0.6*u)*S+u*u*10*S, by-u*H];
      this._ell(ctx,cx,by-1,22*S,5*S,`rgba(20,60,26,${a})`); this._ell(ctx,cx,by-3*S,17*S,4*S,`rgba(40,120,44,${a})`); this._ell(ctx,cx,by-6*S,12*S,3.4*S,`rgba(70,170,60,${a})`);
      for(let i=0;i<=N;i++){ const u=i/N, p=P(u), w=(u>0.7?lerp(6.5,15,clamp((u-0.7)/0.22))*(u>0.92?lerp(1,0.4,(u-0.92)/0.08):1):lerp(8,6.2,u))*S; ctx.fillStyle=`rgba(${i%2?'28,100,38':'46,138,52'},${a})`; ctx.fillRect(Math.round(p[0]-w),Math.round(p[1]),Math.round(w*2),3); ctx.fillStyle=`rgba(${i%2?'150,200,100':'190,230,140'},${a*0.9})`; ctx.fillRect(Math.round(p[0]-w*0.35),Math.round(p[1]),Math.max(1,Math.round(w*0.7)),3);
        if(u>0.74&&u<0.94&&i%3===0){ ctx.fillStyle=`rgba(120,60,200,${a*0.8})`; ctx.fillRect(Math.round(p[0]-w*0.7),Math.round(p[1]),2,2); ctx.fillRect(Math.round(p[0]+w*0.7-2),Math.round(p[1]),2,2); } }
      const hp=P(1), hx=hp[0]+4*S, hy=hp[1]-4*S; this._ell(ctx,hx,hy,8*S,6*S,`rgba(30,110,40,${a})`); this._ell(ctx,hx+3*S,hy+1*S,6*S,4*S,`rgba(60,160,60,${a})`); ctx.fillStyle=fs(2,0,a); ctx.fillRect(Math.round(hx+2*S),Math.round(hy-3*S),3,2); ctx.fillStyle=fs(3,5,a); ctx.fillRect(Math.round(hx+3*S),Math.round(hy-2.5*S),1,1);
      ctx.fillStyle=fs(1,0,a); ctx.fillRect(Math.round(hx+8*S),Math.round(hy+2*S),1,3); ctx.fillRect(Math.round(hx+6*S),Math.round(hy+2*S),1,3); const tg=(Math.sin(t*20)>0)?5:2; ctx.fillStyle=fs(4,2,a); ctx.fillRect(Math.round(hx+9*S),Math.round(hy+1*S),tg,1);
      ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,cx+4*S,by-H*0.55,40*S,0.28*a,0); this._glow(ctx,hx,hy,14*S,0.35*a,4); ctx.restore(); }
    _cobraAny(ctx,cx,by,sc,a,rise,t){ if(this.cobraImg){ const img=this.cobraImg, k=sc*rise*0.8, w=Math.round(img.width*k), h=Math.round(img.height*k); if(h<2) return; ctx.save(); ctx.imageSmoothingEnabled=false; ctx.globalAlpha=a; ctx.drawImage(img,Math.round(cx-w/2),Math.round(by-h),w,h); ctx.globalCompositeOperation='lighter'; ctx.globalAlpha=0.16*a; ctx.drawImage(img,Math.round(cx-w/2),Math.round(by-h),w,h); ctx.restore(); } else this._cobraDraw(ctx,cx,by,sc,a,rise,t); }
    drawBack(ctx,sprite){
      if(!this.running) return; const t=this.t, sk=this.skill; this.screenFx.desat=0; this.screenFx.dim=0; this.screenFx.skyDim=0;
      if(sk==='chain') this._dark(ctx,0.5*clamp(t/0.12)*clamp((3.1-t)/0.4),'8,24,10');
      else if(sk==='fog') this._dark(ctx,0.16*clamp((t-0.38)/0.2)*clamp((2.6-t)/0.4),'10,26,10');
      else if(sk==='smoke') this._dark(ctx,0.12*clamp((t-0.38)/0.2)*clamp((2.0-t)/0.4),'20,28,18');
      for(const z of this.zones){ const age=t-z.t0; if(age<0) continue;
        if(z.type==='mark') this._gcirc(ctx,z.x,z.r,clamp(age/0.06)*clamp((z.dur-age)/0.25),t);
        else if(z.type==='fog'||z.type==='smoke'||z.type==='snare'){ const a=clamp(age/0.12)*clamp((z.dur-age)/0.4); if(a>0){ const g=0.8+0.2*Math.sin(t*5), col=z.type==='fog'?'80,200,70':(z.type==='smoke'?'120,140,110':'110,220,90'); this._ell(ctx,z.x,FY-1,z.r,z.r*0.26,`rgba(${col},${0.2*a*g})`); this._ell(ctx,z.x,FY-1,z.r*0.68,z.r*0.17,`rgba(${col},${0.18*a*g})`); if(z.type==='snare'){ this._gcirc(ctx,z.x,z.r,a*0.8,t); } } } }
      if(sk==='chain'&&this._cobra){ const c=this._cobra, rise=eo(clamp((t-c.t0)/0.4)), a=clamp((t-c.t0)/0.1)*(c.gone!=null?clamp(1-(t-c.gone)/0.3):1); this._cobraAny(ctx,this.TX,FY+2,1.15,a,rise,t); }
      if(sk==='support'){ const q=clamp(t/0.4)*(this.stopAt!==null?clamp(1-(t-this.stopAt)/0.4):1); if(q>0.01){ this._wringG(ctx,CX+10,FY-2,34*q+3,9,t*1.5,0.8*q,0); this._wringG(ctx,CX+10,FY-2,20*q+2,5,-t*2.1,0.8*q,2); } }
    }
    draw(ctx,sprite){
      if(!this.running) return; const t=this.t, sk=this.skill;
      for(const rg of this.rings){ if(rg.age<0) continue; const q=rg.age/rg.life, rad=rg.rad+(rg.rad2-rg.rad)*eo(q), a=(1-q)*clamp(q*7); for(let th=0;th<rg.th;th++){ const rr=rad-th, n=Math.max(24,Math.round(rr*2.4)); for(let i=0;i<n;i++){ const an=i/n*6.2832; this._px(ctx,rg.x+Math.cos(an)*rr,rg.y+Math.sin(an)*rr*rg.sq,rg.pal,th===0?(q<0.4?0:1):(q<0.5?3:4),a*(th===0?1:0.8)); } } }
      for(const m of this.mines){ const age=t-m.t0; if(age<0||age>m.det) continue; this._mineDraw(ctx,m.x,clamp(age/0.05),age,m.det,m.ch); }
      for(const z of this.zones){ if(z.type!=='snare') continue; const age=t-z.t0, a=clamp((z.dur-age)/0.3)*clamp(age/0.1); for(const j of this.jaws){ for(let x=Math.min(z.x,j.x);x<Math.max(z.x,j.x);x+=3) this._px(ctx,x,FY-2+((x|0)%2),(x%6<3)?3:1,1,0.8*a); } }
      for(const j of this.jaws){ const age=t-j.t0; if(age>=0&&age<1.35) this._jawDraw(ctx,j.x,age); }
      for(const p of this.pillars){ const age=t-p.t0; if(age<0||age>0.95) continue; const a=clamp(age/0.08)*clamp((0.95-age)/0.3), h=p.h*eo(clamp(age/0.18)); this._flame(ctx,p.x,FY-1,h,p.w,a,p.x); ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,p.x,FY-h*0.4,p.w*4+8,0.3*a,0); ctx.restore(); }
      for(const s of this.shells){ const age=t-s.t0, q=age/s.dur; if(q<0||q>1) continue; const p=this._spos(s,q), x=Math.round(p[0]), y=Math.round(p[1]); if(s.kind==='can'){ ctx.fillStyle='rgb(120,132,124)'; ctx.fillRect(x-2,y-3,5,6); ctx.fillStyle='rgb(190,200,190)'; ctx.fillRect(x-2,y-3,5,1); ctx.fillStyle='rgb(60,120,60)'; ctx.fillRect(x-2,y,5,1); } else { ctx.fillStyle='rgb(190,150,60)'; ctx.fillRect(x-3,y-2,7,5); ctx.fillStyle='rgb(244,208,110)'; ctx.fillRect(x-3,y-2,7,1); ctx.fillStyle='rgb(60,210,80)'; ctx.fillRect(x,y-3,1,2); }
        ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,p[0],p[1],s.big?13:9,0.45,0); ctx.restore(); }
      for(const f of this.fangs){ const age=t-f.t0; if(age<0||age>0.6) continue; const a=clamp(1-age/0.6); for(const s of [-1,1]){ this._px(ctx,f.x+s*3,f.y-2,1,0,a); this._px(ctx,f.x+s*3,f.y-1,0,1,a); this._px(ctx,f.x+s*3,f.y,0,2,a*0.8); this._dropIcon(ctx,f.x+s*3,f.y+4+age*10,a*0.8,0); } }
      this.shots=this.shots.filter(s=>t-s.t0<2); for(const s of this.shots){ const age=t-s.t0; if(age<0) continue; const q=age/s.dur, P=(u)=>[lerp(s.x0,s.x1,u),lerp(s.y0,s.y1,u)];
        if(s.kind==='snake'){ const dx=s.x1-s.x0, dy=s.y1-s.y0, L=Math.hypot(dx,dy)||1, nx=-dy/L, ny=dx/L, hd=q<1?q:1, tl=q<1?Math.max(0,hd-0.7):0, fa=q<1?1:clamp(1-(age-s.dur)/s.hold); if(fa>0){ const n=Math.max(8,((hd-tl)*L)|0);
            for(let i=0;i<=n;i++){ const u=tl+(hd-tl)*i/n, off=Math.sin(u*L*0.22-t*50)*3.2*Math.min(1,(u-tl)*5+0.3), x=s.x0+dx*u+nx*off, y=s.y0+dy*u+ny*off, th=s.w*(0.5+0.5*(i/n)); for(let k=-Math.ceil(th);k<=th;k++){ const kk=Math.abs(k)/(th+0.01); this._px(ctx,x+nx*k,y+ny*k,kk<0.4?1:0,kk<0.4?0:(kk<0.8?1:3),fa*(kk>0.85?0.6:1)); } }
            if(q<1){ const u=hd, off=Math.sin(u*L*0.22-t*50)*3.2, x=s.x0+dx*u+nx*off, y=s.y0+dy*u+ny*off; this._disc(ctx,x,y,2.6,0.2,1,0); this._px(ctx,x+2,y-1,2,0,1); this._px(ctx,x+3,y+1,1,0,1); this._px(ctx,x+3,y+2,1,0,1); ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,x,y,12,0.5,0); ctx.restore(); } } continue; }
        if(q<1){ const hd=clamp(q), tl=Math.max(0,hd-s.len*0.6), A=P(tl), B=P(hd); this._beam(ctx,A[0],A[1],B[0],B[1],s.w,1,0,0.3); }
        else { const fa=clamp(1-(age-s.dur)/s.hold); if(fa>0){ const A=P(0), B=P(1); this._beam(ctx,A[0],A[1],B[0],B[1],s.w*(0.35+0.65*fa),fa,0,0.5); } } }
      for(const m of this.marks){ const age=t-m.t0, dur=m.dur||(m.type==='stun'?1.0:(m.type==='poison'?1.4:(m.type==='slow'?1.5:1.3))); if(age<0.04||age>dur) continue; const a=clamp((age-0.04)/0.1)*clamp((dur-age)/0.25), x=m.x, y=m.y-30+Math.sin(age*6)*1.2;
        if(m.type==='stun'){ for(let k=0;k<3;k++){ const an=age*7+k*2.094; this._star(ctx,x+Math.cos(an)*9,y+Math.sin(an)*3.2,a); } }
        else if(m.type==='poison'){ for(let k=-1;k<=1;k+=2) this._dropIcon(ctx,x+k*5,y,a,0); }
        else if(m.type==='slow'){ this._chevD(ctx,x,y-4,a,age,4); this._wringG(ctx,x,FY-2,15,4.5,age*3,a*0.8,4); }
        else if(m.type==='armor'){ this._shield(ctx,x,y-6,a); this._chevD(ctx,x,y+4,a,age,0); } }
      for(const f of this.flares){ const q=f.age/f.life, L=f.L*(0.4+q*0.9), a=(1-q); for(let k=0;k<8;k++){ const an=k*0.7854, len=L*(k%2?0.5:1); for(let s=2;s<len;s++){ this._px(ctx,f.x+Math.cos(an)*s,f.y+Math.sin(an)*s*0.9,f.pal,s<len*0.5?0:1,a*(1-s/len)); } }
        if(f.cross){ this._line(ctx,f.x-L*1.7,f.y,f.x+L*1.7,f.y,f.pal,0,a); this._line(ctx,f.x,f.y-L*1.1,f.x,f.y+L*1.1,f.pal,0,a); } }
      for(const p of this.parts){ if(p.k!=='m') continue; const q=p.age/p.life, a=Math.min(1,(1-q)*1.6)*(p.tone?0.5:0.6), r=Math.max(1,p.r*(0.7+q*0.8)); const c1=p.tone?'72,150,62':'74,92,70', c2=p.tone?'150,226,110':'150,172,140'; this._ell(ctx,p.x,p.y,r,r*0.85,`rgba(${c1},${a})`); this._ell(ctx,p.x-r*0.25,p.y-r*0.25,r*0.55,r*0.45,`rgba(${c2},${a*0.5})`); }
      ctx.save(); ctx.globalCompositeOperation='lighter';
      const nf=this.parts.reduce((n,p)=>n+(p.k==='f'),0), df=Math.min(1,150/Math.max(1,nf)); for(const p of this.parts){ if(p.k!=='f') continue; const q=p.age/p.life; this._disc(ctx,p.x,p.y,Math.max(0.6,p.r*Math.pow(1-q,0.6)),q,Math.min(1,(1-q)*1.5)*0.6*df,p.pal||0); }
      ctx.restore();
      for(const p of this.parts){ const q=p.age/p.life;
        if(p.k==='s'){ this._px(ctx,p.x,p.y,p.pal||0,q<0.4?0:(q<0.7?1:2),1-q); this._px(ctx,p.x-p.vx*0.02,p.y-p.vy*0.02,p.pal||0,2,0.7*(1-q)); }
        else if(p.k==='d'){ const cc=DCOL[p.col||0]; ctx.fillStyle=`rgba(${cc},${1-q*0.6})`; ctx.fillRect(Math.round(p.x),Math.round(p.y),p.r,p.r); }
        else if(p.k==='a'){ const cc=p.col===2?'230,200,90':'170,240,130'; ctx.fillStyle=`rgba(${cc},${1-q*0.7})`; ctx.fillRect(Math.round(p.x),Math.round(p.y),p.r,p.r); this._px(ctx,p.x+1,p.y-1,1,0,(1-q)*0.8); }
        else if(p.k==='o'){ const a=Math.min(1,(1-q)*2)*Math.min(1,p.age*8), r=p.r*(q>0.88?1.5:1); for(let an=0;an<6.28;an+=0.785) this._px(ctx,p.x+Math.cos(an)*r+Math.sin(p.age*6+p.ph)*1.2,p.y+Math.sin(an)*r,0,q>0.88?0:1,a*(q>0.88?0.6:0.9)); this._px(ctx,p.x-r*0.4,p.y-r*0.4,1,0,a); } }
      if(sk==='support'){ this._crate(ctx,t); const q=clamp(t/0.4)*(this.stopAt!==null?clamp(1-(t-this.stopAt)/0.4):1); if(q>0.01){ for(let j=0;j<2;j++){ const ph=((t*0.7+j*0.5)%1), y=SY+16-ph*24; this._chevU(ctx,CX+8+this.offset.x+(j?6:-6),y,q*Math.sin(Math.PI*ph)*0.9); } } }
      if(this.flash>0&&!this.hostScreenFx){ ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.fillStyle=`rgba(${TINT[sk]},${0.22*Math.min(1,this.flash)})`; ctx.fillRect(-8,-8,this.W+16,this.H+16); ctx.restore(); }
    }
  }
  root.GunCobraVfx=GunCobraVfx; if(typeof module!=='undefined') module.exports={GunCobraVfx,MZP};
})(typeof window!=='undefined'?window:globalThis);
