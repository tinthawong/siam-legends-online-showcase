// GunBullVfx "สายกระทิง" — นักปืน (7 สกิลแอคทีฟ/บัฟ · สไตล์ ปืนใหญ่หนัก ระเบิดวง ส้ม-เพลิง เหล็ก ควัน กระทิง · Canvas 2D พิกเซลอาร์ต · ปล่อยทันที ไม่มีช่วงชาร์จ)
//   'barrage' a1 ระเบิดห่ากระสุน (Lv.60)   : กระสุนปืนใหญ่ยิงโค้งลงเป้าหลัก วงระเบิดรัศมี 3 ช่อง แล้วลูกระเบิดย่อยร่วงห่าเป็นวง (โดน ≤6 ตัวในวง)
//   'gatling' a2 ปืนกลสาดหนัก (Lv.80)      : กระหน่ำกระสุนรัวเป็นเส้นตรง ปลอกกระสุนกระจาย โดนศัตรูตามเส้น ≤6 ตัว
//   'napalm'  a3 กระสุนเพลิงลูกใหญ่ (Lv.100): ลูกไฟยิงโค้งลงพื้น วงเพลิงรัศมี 3 ช่องค้าง 6 ติ๊ก (status 'burn') ≤6 ตัว
//   'quake'   u1 ถล่มฟ้าดินแตก (ไม้ตาย Lv.140): ฟ้ามืด ยิงสัญญาณขึ้นฟ้า กระทิงไฟพุ่งชนเป้า ห่ากระสุนใหญ่ร่วงจากฟ้า พื้นแตก เสาไฟระเบิดขึ้นรอบวง (รัศมี 5 ช่อง ≤8 ตัว)
//   'bullshot' t1 ยิงกระทิง (Lv.70)         : กระสุนหัวนักเหล็กนัดเดียวใส่เป้าหมายเดียว แรงถีบหนัก รอยเขากระทิงวาบ
//   'shock'   t2 แรงระเบิดสะเทือน (Lv.110)   : ยิงกระแทกพื้น คลื่นสะเทือนวงรัศมี 3 ช่อง ดินกระเด็น ศัตรูมึน 1 วิ (status 'stun') ≤5 ตัว
//   'turret'  b1 ตั้งแท่นปืนใหญ่ (บัฟ Lv.120): ตั้งขาแท่นเหล็กยึดปืนกับพื้น ถุงทราย วงไอร้อนส้ม ลูกศร ATK ขึ้น · opts.loop=true ค้างจนสั่ง fx.stop()
// ออกแบบหันขวา (E) — ทิศซ้ายให้เกมกลับด้านทั้งฉาก · เอฟเฟ็กต์เป็นโค้ดทั้งหมด
//   bullImg: รูปกระทิงไฟ (Image หรือ Canvas พื้นโปร่งใส สูง ~120px หันขวา) ใช้กับ quake (u1) · ไม่ใส่ = ใช้กระทิงที่วาดด้วยโค้ด · fx.setBull(img) ใส่ทีหลังได้
// ผืนผ้าใบ w×h (ค่าเริ่ม 420x140; ควรกว้างอย่างน้อย CX+reach+48) · ตัวละคร (เซลล์ 68) วางที่ (CX-34+offset.x, SY+offset.y) · CX=112 SY=61 เท้า y=116
// opts: {targets:[{x,y}], tilePx(32), reach(6 ช่อง), hostScreenFx, w, h, loop, bullImg, onHit:(e)=>{}}
//   targets = ศัตรูจริง x=พิกเซลข้างหน้า(+)/หลัง(−)ตัวละคร, y=ความสูงกลางตัวเหนือพื้น · เป้าหลัก = ตัวที่ใกล้สุดข้างหน้า
//   onHit({skill,index,x,y,power,status,statuses,t}) เรียกตรงจังหวะระเบิดโดน (index 0 = เป้าหลัก)
//   ใครโดน: barrage/napalm/shock/quake = ศัตรูในวงรอบเป้าหลัก (วัดระยะแนวนอน) ตามรัศมี/จำนวนสูงสุดในตาราง · gatling = ศัตรูข้างหน้าตามเส้น ≤6 · bullshot = เป้าหลักตัวเดียว
//   สถานะ: napalm 'burn' (ทุกติ๊ก) · shock 'stun' · อื่นๆ ไม่มี · napalm โดน 6 ติ๊ก (power 0.5 ต่อติ๊ก) · quake โดน 2 รอบ (0.5s power 1.5 / 1.7s power 2.8)
// ใช้: fx.start(); ทุกเฟรม: fx.update(dt,sprite); ctx.translate(fx.shake.x,fx.shake.y); fx.drawBack(ctx,sprite);
//   วาดตัวละคร (ตำแหน่ง + fx.offset, ท่า fx.poseKey()); fx.draw(ctx,sprite) · hostScreenFx=true → อ่าน fx.screenFx {flash,tint,skyDim}
// ท่าที่ใช้ (แถบ 14 เฟรม 68px): G_A G_A2 G_B G_C G_D IDLE SN_L SN_A SN_R SN_E BR_L BR_A BR_A2 BR_E · จุดปากกระบอกอยู่ในตาราง MZP
(function (root) {
  const CX=112, SY=61, FY=116, W0=420, H0=140, CELL=68;
  const MZP={G_A:[52,45],G_A2:[49,47],G_B:[53,45],G_C:[54,45],G_D:[57,40],SN_L:[57,39],SN_A:[57,35],SN_R:[56,43],SN_E:[57,41],BR_L:[24,12],BR_A:[11,12],BR_A2:[11,13],BR_E:[54,49],IDLE:[57,40]};
  const EYE=[CX-CELL/2+43, SY+24];
  const PAL=[
    [[255,250,220],[255,224,130],[255,160,50],[230,90,20],[150,40,14],[70,18,10]],        // 0 ไฟส้ม
    [[255,255,255],[255,250,225],[255,236,180],[240,210,140],[200,160,100],[140,100,60]], // 1 ขาวร้อน
    [[255,252,220],[255,236,150],[255,204,70],[232,150,30],[170,96,20],[100,54,14]],      // 2 ทอง
    [[170,170,182],[120,120,134],[82,82,96],[52,52,64],[30,30,40],[14,14,20]],            // 3 เหล็ก/ควัน
    [[255,220,210],[255,130,110],[230,50,50],[170,26,40],[100,14,30],[50,8,16]] ];        // 4 แดง
  const DUR={barrage:1.8,gatling:1.9,napalm:2.7,quake:3.4,bullshot:1.1,shock:1.8,turret:3.0};
  const NAME={barrage:'ระเบิดห่ากระสุน',gatling:'ปืนกลสาดหนัก',napalm:'กระสุนเพลิงลูกใหญ่',quake:'ถล่มฟ้าดินแตก (ไม้ตาย)',bullshot:'ยิงกระทิง',shock:'แรงระเบิดสะเทือน',turret:'ตั้งแท่นปืนใหญ่ (บัฟ)'};
  const TINT={barrage:'255,190,110',gatling:'255,210,140',napalm:'255,170,80',quake:'255,180,100',bullshot:'255,200,130',shock:'255,210,150',turret:'255,190,110'};
  const DCOL=['110,80,56','70,50,36','210,176,90','50,44,40'];
  const RAD={barrage:96,napalm:96,shock:96,quake:160}, MAXT={barrage:6,gatling:6,napalm:6,quake:8,shock:5};
  const mx=(R,p)=>p===8?(R()<0.6?0:1):p===9?(R()<0.5?0:2):p;
  function rng(seed){ let a=seed>>>0; return ()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)), eo=q=>1-Math.pow(1-q,3), ei=q=>q*q*q, lerp=(a,b,q)=>a+(b-a)*q;
  const STY=PAL.map(P=>P.map(c=>Array.from({length:9},(_,k)=>`rgba(${c[0]},${c[1]},${c[2]},${k/8})`)));
  const fs=(pi,i,a)=>STY[pi][Math.max(0,Math.min(5,i))][Math.max(0,Math.min(8,Math.round(a*8)))];
  class GunBullVfx {
    constructor(skill='barrage', seed=5, opts={}){ this.skill=skill; this.seed=seed; this.loop=!!opts.loop; this.running=false; this.shake={x:0,y:0}; this.offset={x:0,y:0}; this.spriteAlpha=1; this.onHit=opts.onHit||null; this.bullImg=opts.bullImg||null;
      this.W=opts.w||W0; this.H=opts.h||H0; this.tilePx=opts.tilePx||32; this.reach=opts.reach||6*this.tilePx; this.hostScreenFx=!!opts.hostScreenFx; this.primaryFirst=!!opts.primaryFirst; this.mzp=opts.mzp||null;
      this.screenFx={flash:0,tint:'255,190,110',desat:0,dim:0,skyDim:0}; this.setTargets(opts.targets); this.reset(); }
    setBull(img){ this.bullImg=img||null; }
    setTargets(list){ let L=(list&&list.length?list:[{x:96,y:24}]).filter(t=>t.x>-40&&t.x<=this.reach+8); if(!L.length) L=[{x:Math.min(96,this.reach),y:24}];
      const fwd=L.filter(t=>t.x>=0).sort((a,b)=>a.x-b.x), back=L.filter(t=>t.x<0); const prim=(this.primaryFirst?L[0]:(fwd[0]||back[0])); const rest=L.filter(t=>t!==prim);
      this.prim=prim; this.TX=CX+prim.x; this.TY=FY-prim.y; this.others=rest.map(t=>({x:CX+t.x,y:FY-t.y})); }
    static get DURATION(){ return DUR; } static get NAMES(){ return NAME; } static get SIZE(){ return {w:W0,h:H0,cx:CX,sy:SY,cell:CELL}; }
    reset(){ this.r=rng(this.seed); this.t=0; this.T0=0; this.parts=[]; this.fired={}; this.acc={}; this.flash=0; this.shAmp=0; this.hs=0; this.kick=0; this.rings=[]; this.flares=[]; this.cracks=[]; this.hits=[]; this.shots=[]; this.marks=[]; this.rets=[]; this.stopAt=null; this._edge=null; this._q=[]; this.shells=[]; this.zones=[]; this.horns=[]; this.pillars=[]; this._bull=null; this._lt=null; this._E=null; }
    start(){ this.reset(); this.running=true; this._pose(); }
    stop(){ if(this.running&&this.stopAt===null) this.stopAt=this.t; }
    get active(){ return this.running; } get duration(){ return this.loop&&this.skill==='turret'?Infinity:DUR[this.skill]; }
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
    _impact(x,y,big,pal=1){ this.burst(x,y,big?40:12,big?140:80,2.4,big?6.5:4,big?20:8,0.55,pal===1?8:pal); this.sparks(x,y,big?30:9,big?200:110,22,8); this.flares.push({x,y,life:big?0.3:0.16,age:0,L:big?38:15,pal:(pal===8||pal===1)?1:pal,cross:!!big}); this.ring(x,y,3,big?50:26,1,0.42,2,big?1:0); this.ring(x,FY-2,3,big?78:36,0.3,0.5,3,0); this.debris(x,big?12:4,big?150:100); this.smoke(x,FY-6,big?8:3,40,3,5,8,0.7); }
    update(dt,sprite){
      if(!this.running) return;
      if(sprite&&!this._edge){ const id=sprite.getContext('2d').getImageData(0,0,CELL,CELL).data, A=(x,y)=>(x<0||y<0||x>=CELL||y>=CELL)?0:id[(y*CELL+x)*4+3]; this._edge=[]; for(let y=0;y<CELL;y++)for(let x=0;x<CELL;x++) if(A(x,y)>10&&(A(x-1,y)<10||A(x+1,y)<10||A(x,y-1)<10)) this._edge.push([x,y]); }
      let d=dt; if(this.hs>0){ this.hs-=dt; d=dt*0.05; }
      this.t+=d; const t=this.t; this.kick=Math.max(0,this.kick-d*26); this._pose();
      this.flash=Math.max(0,this.flash-dt/(this.skill==='quake'?0.32:0.2)); this.screenFx.flash=Math.min(1,this.flash); this.screenFx.tint=TINT[this.skill]; this.shAmp*=Math.pow(0.0008,dt); const sa=this.shAmp; this.shake.x=Math.round((this.r()-.5)*2*sa); this.shake.y=Math.round((this.r()-.5)*2*sa);
      for(const p of this.parts){ if(p.pal>=8) p.pal=mx(this.r,p.pal); p.age+=d; p.x+=p.vx*d; p.y+=p.vy*d; p.vy+=p.g*d; if(p.k==='e') p.vx+=Math.sin(p.age*7+p.ph)*40*d; if((p.k==='d'||p.k==='a')&&p.y>FY-1&&p.vy>0){ p.y=FY-1; p.vy*=-0.36; p.vx*=0.6; } }
      this.parts=this.parts.filter(p=>p.age<p.life); for(const r of this.rings) r.age+=d; this.rings=this.rings.filter(r=>r.age<r.life); this.flares=this.flares.filter(f=>(f.age+=d)<f.life);
      this._shellTrail(d); ({barrage:this._uBarrage,gatling:this._uGatling,napalm:this._uNapalm,quake:this._uQuake,bullshot:this._uBullshot,shock:this._uShock,turret:this._uTurret})[this.skill].call(this,dt,d,t);
      for(const p of this.parts) if(p.pal>=8) p.pal=mx(this.r,p.pal);
      const end=this.skill==='turret'?(this.loop?(this.stopAt!==null&&t>=this.stopAt+0.4):t>=DUR.turret):t>=DUR[this.skill];
      if(end){ this.running=false; this.offset.x=this.offset.y=0; this.shake.x=this.shake.y=0; this.spriteAlpha=1; }
    }
    poseKey(){ const t=this.t, s=this.skill;
      if(s==='barrage'){ if(t<0.6) return 'G_A2'; if(t<0.95) return 'G_D'; }
      else if(s==='gatling'){ if(t<0.8) return ['G_A2','G_B','G_C'][Math.floor(t/0.04)%3]; if(t<1.05) return 'G_D'; }
      else if(s==='napalm'){ if(t<0.6) return 'G_A2'; if(t<0.95) return 'G_D'; }
      else if(s==='quake'){ if(t<1.5) return 'BR_A'; if(t<2.0) return 'BR_A2'; }
      else if(s==='bullshot'){ if(t<0.4) return 'G_A2'; if(t<0.7) return 'G_D'; }
      else if(s==='shock'){ if(t<0.5) return 'G_A2'; if(t<0.8) return 'G_D'; }
      else if(s==='turret'){ if(t<0.35) return 'G_A'; }
      return 'IDLE'; }
    _pose(){ const t=this.t, o=this.offset, s=this.skill; o.x=-Math.round(this.kick); o.y=0; this.spriteAlpha=1; if(s==='turret') o.y=Math.round(Math.sin(t*3)*0.6); }
    _at(tt,fn){ this._q.push({t:tt,fn}); }
    _runQ(){ const t=this.t; for(const e of this._q.slice()) if(t>=e.t){ this._q.splice(this._q.indexOf(e),1); e.fn(); } }
    _near(R,max){ const P=this.TX; return [{x:this.TX,y:this.TY}].concat(this.others).map((o,k)=>({o,k})).filter(e=>Math.abs(e.o.x-P)<=R).sort((a,b)=>Math.abs(a.o.x-P)-Math.abs(b.o.x-P)).slice(0,max); }
    _lob(P,Q,ap,dur,kind,big){ this.shells.push({P,Q,C:[(P[0]+Q[0])/2,Math.min(P[1],Q[1])-ap],t0:this.t,dur,kind,big}); }
    _fall(x,dur,big){ this.shells.push({P:[x,-14],Q:[x,FY-4],C:[x,(FY-18)/2],t0:this.t,dur,kind:'fall',big}); }
    _spos(s,q){ if(s.kind==='fall'){ const u=Math.pow(q,1.7); return [s.Q[0],lerp(s.P[1],s.Q[1],u)]; } return this._bz(s.P,s.C,s.Q,q); }
    _shellTrail(d){ const t=this.t, R=this.r; for(const s of this.shells){ const q=(t-s.t0)/s.dur; if(q<=0||q>=1||s.kind==='fall') continue; const p=this._spos(s,q); this.rate('st'+(s.t0*1000|0),60,d,()=>{ this.puff(p[0]+(R()-.5)*2,p[1]+(R()-.5)*2,(R()-.5)*12,(R()-.5)*12-6,1.4+R()*1.6,0.28,-4,'f',s.kind==='fire'?8:9); if(R()<0.4) this.parts.push({x:p[0],y:p[1],vx:(R()-.5)*8,vy:-(4+R()*10),g:-6,age:0,life:0.45,k:'m',r:1.5+R()*1.6,pal:3}); }); } }
    // ระเบิดบนพื้น: sz 0 เล็ก · 1 กลาง · 2 ใหญ่
    _gboom(x,sz){ const R=this.r; this._impact(x,FY-6,sz>=1,8); if(sz>=2){ this.burst(x,FY-14,26,150,3,7,36,0.7,8); this.burst(x,FY-22,12,70,4,8,50,0.8,9); this.smoke(x,FY-10,8,46,4,8,16,1.0); this.flares.push({x,y:FY-14,life:0.3,age:0,L:40,pal:1,cross:true}); this.ring(x,FY-2,4,72,0.28,0.55,3,9); this.shAmp=Math.max(this.shAmp,4); this.hs=Math.max(this.hs,0.04); } else if(sz===1){ this.shAmp=Math.max(this.shAmp,1.4); } }
    _hitEach(E,power,st,dly=0,sc=1){ E.forEach((e,i)=>{ const f=()=>{ this._hit(e.k,e.o.x,e.o.y,power,st); }; if(dly>0) this._at(this.t+i*dly,f); else f(); }); }
    // ===== 1 ระเบิดห่ากระสุน =====
    _uBarrage(dt,d,t){ const R=this.r, T=[this.TX,FY-3], rad=RAD.barrage; this._runQ();
      if(this.once('mk',0)) this.zones.push({x:T[0],r:rad,t0:0,dur:1.2,type:'mark'});
      if(this.once('fire',0.08)){ this.muzzle(true); const M=this.hand(); this._lob(M,T,52,0.3,'shell',true); this.kick=Math.max(this.kick,6); }
      if(this.once('land',0.38)){ this._gboom(T[0],2); const E=this._near(rad,MAXT.barrage), pr=E.find(e=>e.k===0), oth=E.filter(e=>e.k!==0); if(pr) this._hit(0,pr.o.x,pr.o.y,1.0,null); this._flash(0.35,0.05,4);
        for(let i=0;i<10;i++){ const tg=oth[i], bx=tg?tg.o.x+(R()-.5)*8:T[0]+(R()-.5)*rad*1.8, tt=0.46+i*0.055; this._at(tt-0.14,()=>this._fall(bx,0.14,false)); this._at(tt,()=>{ this._gboom(bx,1); if(tg) this._hit(tg.k,tg.o.x,tg.o.y,1.0,null); }); } }
    }
    // ===== 2 ปืนกลสาดหนัก =====
    _uGatling(dt,d,t){ const R=this.r; this._runQ();
      if(this.once('go',0.03)){ const L=[{x:this.TX,y:this.TY,k:0}].concat(this.others.map((o,i)=>({x:o.x,y:o.y,k:i+1}))).filter(o=>o.x>=CX-8).sort((a,b)=>a.x-b.x).slice(0,MAXT.gatling); this._lt=L;
        for(let i=0;i<22;i++) this._at(0.05+i*0.033,()=>{ const M=this.hand(), Q=[this.TX,M[1]+(this.TY-M[1])*0.3+(R()-.5)*6]; this._shot(M,this._ray(M,Q,true),{dur:0.05,hold:0.1,w:1.2}); this.muzzle(false); this.shAmp=Math.max(this.shAmp,1.2); this.kick=Math.max(this.kick,2.5); });
        L.forEach((o,i)=>{ this._at(0.12+(o.x-CX)/700+i*0.045,()=>{ this._hit(o.k,o.x,o.y,1.0,null); this._impact(o.x,o.y,false,8); this._flash(0.1,0.02,2); }); }); }
      if(this._lt&&t>0.14&&t<0.8) this.rate('gi',22,d,()=>{ const o=this._lt[(R()*this._lt.length)|0]; this.sparks(o.x+(R()-.5)*6,o.y+(R()-.5)*14,5,110,10,8); this.puff(o.x+(R()-.5)*8,o.y+(R()-.5)*14,(R()-.5)*30,-(R()*20),1.4+R()*1.6,0.2,0,'f',8); if(R()<0.3) this.debris(o.x,2,90,0.8); });
      if(t>0.85&&this.once('sm',0.85)){ const M=this.hand(); this.smoke(M[0]+4,M[1],8,30,3,6,10,1.0); }
    }
    // ===== 3 กระสุนเพลิงลูกใหญ่ =====
    _uNapalm(dt,d,t){ const R=this.r, T=[this.TX,FY-3], rad=RAD.napalm; this._runQ();
      if(this.once('mk',0)) this.zones.push({x:T[0],r:rad,t0:0,dur:0.5,type:'mark'});
      if(this.once('fire',0.08)){ this.muzzle(true); const M=this.hand(); this._lob(M,T,60,0.34,'fire',true); this.kick=Math.max(this.kick,6); }
      if(this.once('land',0.42)){ this._gboom(T[0],2); this.zones.push({x:T[0],r:rad,t0:t,dur:1.85,type:'fire'}); const E=this._near(rad,MAXT.napalm); this._E=E; this._flash(0.4,0.05,4);
        E.forEach(e=>this.marks.push({t0:t+0.03,x:e.o.x,y:e.o.y,type:'burn'}));
        for(let i=0;i<6;i++) this._at(0.45+i*0.3,()=>{ E.forEach(e=>{ this._hit(e.k,e.o.x,e.o.y,i===0?0.6:0.5,'burn'); this.burst(e.o.x,e.o.y+4,5,60,1.6,3.4,20,0.4,8); this.sparks(e.o.x,e.o.y+6,4,70,24,8); }); this.shAmp=Math.max(this.shAmp,1); }); }
      if(t>0.44&&t<2.3){ const fa=clamp((2.27-t)/0.4); this.rate('em',26*fa,d,()=>{ const x=this.TX+(R()*2-1)*RAD.napalm*0.95; this.puff(x,FY-4-R()*6,(R()-.5)*10,-(26+R()*50),1.1+R()*1.3,0.7+R()*0.5,-14,'f',R()<0.5?0:2); });
        this.rate('sm',9*fa,d,()=>{ const x=this.TX+(R()*2-1)*RAD.napalm*0.8; this.parts.push({x,y:FY-14,vx:(R()-.5)*8,vy:-(14+R()*16),g:-8,age:0,life:1.2,k:'m',r:3+R()*3,pal:3}); }); }
    }
    // ===== 4 ถล่มฟ้าดินแตก =====
    _uQuake(dt,d,t){ const R=this.r, T=[this.TX,FY-3], rad=RAD.quake; this._runQ();
      if(this.once('sig',0.06)){ this.muzzle(true); const M=this.hand(); this.shells.push({P:M,Q:[M[0]+8,-30],C:[M[0]+2,(M[1]-30)/2],t0:t,dur:0.2,kind:'fire',big:true}); this.kick=Math.max(this.kick,6); this._flash(0.2,0,2); }
      if(this.once('mk',0.1)) this.zones.push({x:T[0],r:rad,t0:t,dur:1.6,type:'mark'});
      if(this.once('bull',0.12)){ this._bull={t0:t}; this.feathers&&0; this.ring(CX-24,FY-2,3,50,0.28,0.45,3,9); this.burst(CX-24,FY-20,16,90,2,5,10,0.5,8); }
      if(this._bull&&!this._bull.gone&&t<0.62){ if(t>0.14) this.rate('bt',50,d,()=>{ const bx=this._bullX(t); this.puff(bx-26+(R()-.5)*6,FY-10-R()*30,-20-R()*40,(R()-.5)*20,2+R()*2.4,0.35,-6,'f',R()<0.6?8:9); this.parts.push({x:bx-20,y:FY-3,vx:-(R()*30),vy:-(R()*14),g:-6,age:0,life:0.5,k:'m',r:2+R()*2.4,pal:3}); }); }
      if(this.once('slam',0.55)){ this._gboom(T[0],2); this._flash(0.55,0.09,7); this._crackG(T[0],1,110); this._crackG(T[0],-1,70); this.ring(T[0],FY-2,4,rad,0.28,0.6,3,9); const E=this._near(rad,MAXT.quake); E.forEach((e,i)=>this._at(0.55+i*0.02,()=>this._hit(e.k,e.o.x,e.o.y,1.5,null))); this._E=E; this.burst(T[0],FY-30,26,170,2,5,10,0.6,8); this._bull.gone=t; }
      if(this.once('rain',0.7)){ for(let i=0;i<14;i++){ const bx=T[0]+(R()*2-1)*rad*0.95, tt=0.72+i*0.07; this._at(tt-0.16,()=>this._fall(bx,0.16,true)); this._at(tt,()=>this._gboom(bx,1)); } }
      if(this.once('pil',1.15)){ for(let i=0;i<7;i++){ const x=T[0]+(i-3)/3*rad*0.9; this.pillars.push({x,t0:t+i*0.045,h:56+R()*34,w:5+R()*2.4}); this._at(t+i*0.045,()=>{ this.ring(x,FY-2,2,24,0.28,0.4,2,8); this.smoke(x,FY-8,3,30,3,5,14,0.8); }); } }
      if(this.once('fin',1.7)){ for(let i=0;i<3;i++) this._at(1.7+i*0.07,()=>this._gboom(T[0]+(i-1)*34,2)); this._flash(0.75,0.11,9); this.ring(T[0],FY-2,6,rad+20,0.28,0.7,4,1); this.ring(T[0],FY-30,4,rad*0.7,1,0.55,2,8); const E=this._E||this._near(rad,MAXT.quake); E.forEach((e,i)=>this._at(1.7+i*0.025,()=>{ this._hit(e.k,e.o.x,e.o.y,2.8,null); this.burst(e.o.x,e.o.y,10,120,2,5,16,0.5,8); })); this.debris(T[0],18,200,1.3); }
      if(t>1.15&&t<2.6) this.rate('em',18,d,()=>{ const x=T[0]+(R()*2-1)*rad; this.puff(x,FY-4,(R()-.5)*14,-(30+R()*60),1.2+R()*1.4,0.8,-12,'f',R()<0.5?0:2); });
      if(t>1.75&&t<3.0) this.rate('sm',10,d,()=>{ const x=T[0]+(R()*2-1)*rad*0.85; this.parts.push({x,y:FY-10,vx:(R()-.5)*10,vy:-(12+R()*16),g:-6,age:0,life:1.4,k:'m',r:4+R()*4,pal:3}); });
    }
    _bullX(t){ const q=eo(clamp((t-0.12)/0.43)); return lerp(CX-30,this.TX-8,q); }
    _crackG(x0,dir,len){ const cr=rng(11+((x0|0)%7)+(dir>0?0:5)); const pts=[[x0,FY-1]]; let px=x0, py=FY-1; for(let i=0;i<len/4;i++){ px+=4*dir; py+=(cr()-.5)*1.8; py=Math.max(FY-3,Math.min(FY+3,py)); pts.push([px,py]); } this.cracks.push({pts,t0:this.t,ground:1}); }
    // ===== 5 ยิงกระทิง =====
    _uBullshot(dt,d,t){ const T=[this.TX,this.TY]; this._runQ();
      if(this.once('fire',0.06)){ this.muzzle(true); const M=this.hand(); this._shot(M,this._ray(M,T,70),{dur:0.05,hold:0.25,w:3,kind:'slug'}); this.kick=Math.max(this.kick,8); this.flares.push({x:M[0]+4,y:M[1],life:0.18,age:0,L:30,pal:1,cross:true}); }
      if(this.once('hit',0.11)){ this._impact(T[0],T[1],true,8); this._hit(0,T[0],T[1],1.0,null); this._flash(0.32,0.06,4.5); this.horns.push({x:T[0],y:T[1],t0:t}); this.sparks(T[0]+8,T[1],20,200,10,8); this.debris(T[0],10,160); this.ring(T[0],T[1],2,44,1,0.4,2,1); }
    }
    // ===== 6 แรงระเบิดสะเทือน =====
    _uShock(dt,d,t){ const R=this.r, T=[this.TX,FY-3], rad=RAD.shock; this._runQ();
      if(this.once('mk',0)) this.zones.push({x:T[0],r:rad,t0:0,dur:0.5,type:'mark'});
      if(this.once('fire',0.06)){ this.muzzle(true); const M=this.hand(); this._lob(M,T,26,0.2,'shell',true); this.kick=Math.max(this.kick,6); }
      if(this.once('land',0.26)){ this._gboom(T[0],2); this._flash(0.3,0.07,7); this.ring(T[0],FY-2,6,rad,0.28,0.5,3,0); this._at(t+0.09,()=>this.ring(T[0],FY-2,4,rad*0.8,0.28,0.45,3,9)); this._at(t+0.18,()=>this.ring(T[0],FY-2,3,rad*0.55,0.28,0.4,2,1));
        const E=this._near(rad,MAXT.shock); E.forEach(e=>{ const dl=Math.abs(e.o.x-T[0])/rad*0.2; this._at(t+dl,()=>{ this._hit(e.k,e.o.x,e.o.y,1.0,'stun'); this.marks.push({t0:this.t,x:e.o.x,y:e.o.y,type:'stun'}); this.burst(e.o.x,e.o.y+6,8,100,1.8,3.6,30,0.4,8); this.debris(e.o.x,6,140,1.2); }); });
        for(let i=0;i<18;i++){ const x=T[0]+(R()*2-1)*rad; this.parts.push({x,y:FY-3,vx:(R()-.5)*50,vy:-(70+R()*120),g:300,age:0,life:0.9+R()*0.4,k:'d',r:R()<0.4?3:2,col:(R()*2)|0}); } }
      if(t>0.26&&t<0.8) this.rate('du',30,d,()=>{ const x=T[0]+(R()*2-1)*rad; this.parts.push({x,y:FY-4,vx:(R()-.5)*20,vy:-(8+R()*20),g:-4,age:0,life:0.9,k:'m',r:3+R()*3,pal:3}); });
    }
    // ===== 7 ตั้งแท่นปืนใหญ่ (บัฟ) =====
    _uTurret(dt,d,t){ const R=this.r, q=clamp(t/0.4)*(this.stopAt!==null?clamp(1-(t-this.stopAt)/0.4):1);
      if(this.once('plant',0)){ this.ring(135,FY-2,4,46,0.28,0.5,3,9); this.burst(135,FY-4,14,80,2,4,14,0.5,8); this.debris(135,10,100,0.8); this.shAmp=Math.max(this.shAmp,2.4); this.flares.push({x:135,y:FY-4,life:0.25,age:0,L:20,pal:1,cross:true}); }
      this.aura(d,38*q,this.offset.x,this.offset.y,30,9);
      this.rate('em',22*q,d,()=>{ const x=CX-10+R()*70; this.puff(x,FY-3-R()*4,(R()-.5)*8,-(20+R()*40),1.2+R()*1.3,0.8+R()*0.4,-10,'f',R()<0.5?0:2); });
      const cyc=Math.floor(t/1.1); if(cyc>=0&&this.once('st'+cyc,cyc*1.1+0.01)&&q>0.4){ this.ring(CX+14,FY-2,4,60,0.28,0.7,3,9); this.ring(CX+14,FY-2,3,38,0.28,0.55,2,1); this._flash(0.08,0,0); this.sparks(135,FY-6,8,70,26,8); }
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
    _arc(ctx,x,y,r,a0,a1,a,w){ const n=Math.max(10,Math.round(r*Math.abs(a1-a0))); for(let i=0;i<=n;i++){ const u=i/n, an=lerp(a0,a1,u), th=w*Math.sin(Math.PI*clamp(u*0.9+0.05)); for(let k=-Math.ceil(th);k<=th;k++){ const rr=r+k; this._px(ctx,x+Math.cos(an)*rr,y+Math.sin(an)*rr*0.9,Math.abs(k)<=th*0.4?1:0,Math.abs(k)<=th*0.4?0:2,a); } } }
    _star(ctx,x,y,a){ x=Math.round(x); y=Math.round(y); this._px(ctx,x,y,2,0,a); this._px(ctx,x-1,y,2,1,a*0.8); this._px(ctx,x+1,y,2,1,a*0.8); this._px(ctx,x,y-1,2,1,a*0.8); this._px(ctx,x,y+1,2,1,a*0.8); }
    _chevU(ctx,x,y,a){ this._line(ctx,x-4,y+3,x,y,0,1,a); this._line(ctx,x+4,y+3,x,y,0,1,a); this._line(ctx,x-4,y+6,x,y+3,0,2,a*0.8); this._line(ctx,x+4,y+6,x,y+3,0,2,a*0.8); }
    _burnIcon(ctx,x,y,a){ this._flame(ctx,x,y+4,8,2.4,a,x); }
    // กระทิงไฟ (โค้ดแทนรูปจริง) หันขวา · cx กึ่งกลางลำตัว · by ปลายเท้า · run เฟสวิ่ง
    _bullDraw(ctx,cx,by,sc,a,run){ if(a<=0.01) return; const S=sc, e=(x,y,rx,ry,c)=>this._ell(ctx,cx+x*S,by+y*S,rx*S,ry*S,c);
      for(const [lx,ph] of [[15,0],[9,1.7],[-12,0.9],[-18,2.6]]){ const sw=Math.sin(run*1+ph)*10, hx=cx+lx*S, hy=by-20*S, fx=hx+sw*S, fy=by-(2+Math.max(0,Math.cos(run+ph))*5)*S; for(let o=-2;o<=2;o++){ this._line(ctx,hx+o,hy,fx+o,fy,0,Math.abs(o)<2?4:5,a); } ctx.fillStyle=`rgba(30,12,8,${a})`; ctx.fillRect(Math.round(fx-2),Math.round(fy-1),5,3); }
      e(-2,-28,27,15,`rgba(46,16,8,${a})`); e(-2,-28,25,13,`rgba(124,44,16,${a})`); e(-4,-33,20,7,`rgba(214,88,26,${a*0.9})`); e(-10,-41,12,9,`rgba(140,50,18,${a})`); e(-11,-44,9,4,`rgba(240,112,32,${a*0.85})`);
      const poly=(pts,col)=>{ ctx.fillStyle=col; ctx.beginPath(); pts.forEach((p,i)=>{ const X=Math.round(cx+p[0]*S), Y=Math.round(by+p[1]*S); i?ctx.lineTo(X,Y):ctx.moveTo(X,Y); }); ctx.closePath(); ctx.fill(); };
      poly([[18,-36],[32,-34],[44,-24],[46,-16],[38,-12],[26,-14],[18,-22]],`rgba(46,16,8,${a})`); poly([[19,-35],[31,-33],[42,-24],[44,-17],[37,-13],[27,-15],[19,-23]],`rgba(128,46,16,${a})`); poly([[21,-34],[31,-32],[38,-26],[30,-28],[22,-28]],`rgba(220,92,26,${a*0.85})`); poly([[40,-18],[46,-17],[45,-13],[39,-13]],`rgba(70,24,10,${a})`);
      ctx.fillStyle=fs(2,0,a); ctx.fillRect(Math.round(cx+28*S),Math.round(by-26*S),3,2); ctx.fillStyle=fs(1,0,a); ctx.fillRect(Math.round(cx+40*S),Math.round(by-22*S),2,1);
      poly([[23,-32],[27,-42],[36,-49],[49,-48],[53,-42],[42,-44],[33,-39],[30,-31]],`rgba(255,244,214,${a})`); poly([[26,-33],[29,-41],[37,-46],[47,-46],[38,-42],[32,-37]],`rgba(255,255,255,${a*0.8})`); poly([[16,-34],[19,-42],[14,-46],[12,-38]],`rgba(200,170,120,${a*0.8})`);
      this._line(ctx,cx-26*S,by-32*S,cx-35*S,by-25*S+Math.sin(run*2)*3,0,2,a); this._line(ctx,cx-35*S,by-25*S+Math.sin(run*2)*3,cx-38*S,by-16*S,0,3,a*0.8);
      for(let i=0;i<7;i++) this._flame(ctx,cx+(-22+i*5.5)*S,by-(38+(i===2||i===3?5:0))*S,(12+4*Math.sin(i*2+run))*S,2.6*S,a*0.9,i*3.1);
      ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,cx,by-30*S,48*S,0.35*a,0); this._glow(ctx,cx+26*S,by-28*S,14*S,0.4*a,2); ctx.restore(); }
    _bullAny(ctx,cx,by,sc,a,run){ if(this.bullImg){ const img=this.bullImg, k=sc*0.72, w=Math.round(img.width*k), h=Math.round(img.height*k), x=Math.round(cx-w/2), y=Math.round(by-h); ctx.save(); ctx.imageSmoothingEnabled=false; ctx.globalAlpha=a; ctx.drawImage(img,x,y,w,h); ctx.globalCompositeOperation='lighter'; ctx.globalAlpha=0.16*a; ctx.drawImage(img,x,y,w,h); ctx.restore(); } else this._bullDraw(ctx,cx,by,sc,a,run); }
    // แท่นปืนใหญ่
    _mount(ctx,q){ if(q<=0.01) return; const x0=135, a=q, st=(c)=>{ ctx.fillStyle=c; };
      st(`rgba(30,32,42,${a})`); ctx.fillRect(x0-16,FY-3,34,3); st(`rgba(96,100,118,${a})`); ctx.fillRect(x0-16,FY-3,34,1); st(`rgba(255,150,50,${a*0.8})`); ctx.fillRect(x0-16,FY-1,34,1);
      this._line(ctx,x0-9,FY-3,x0-1,101,3,1,a); this._line(ctx,x0+9,FY-3,x0+1,101,3,1,a); this._line(ctx,x0-8,FY-3,x0,102,0,2,a*0.7); this._line(ctx,x0+8,FY-3,x0,102,0,2,a*0.7);
      st(`rgba(52,54,68,${a})`); ctx.fillRect(x0-4,99,9,5); st(`rgba(150,154,172,${a})`); ctx.fillRect(x0-4,99,9,1); st(`rgba(255,170,60,${a*(0.6+0.4*Math.sin(this.t*6))})`); ctx.fillRect(x0-1,101,3,1);
      for(let i=0;i<3;i++){ st(`rgba(150,116,70,${a})`); ctx.fillRect(x0+20+i*9,FY-5,9,5); st(`rgba(190,150,96,${a})`); ctx.fillRect(x0+20+i*9,FY-5,9,1); st(`rgba(96,70,40,${a})`); ctx.fillRect(x0+20+i*9,FY-1,9,1); }
      ctx.fillStyle=`rgba(150,116,70,${a})`; ctx.fillRect(x0+25,FY-10,9,5); ctx.fillStyle=`rgba(190,150,96,${a})`; ctx.fillRect(x0+25,FY-10,9,1);
      ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,x0,FY-8,26,0.22*a,0); ctx.restore(); }
    drawBack(ctx,sprite){
      if(!this.running) return; const t=this.t, sk=this.skill; this.screenFx.desat=0; this.screenFx.dim=0; this.screenFx.skyDim=0;
      if(sk==='quake') this._dark(ctx,0.55*clamp(t/0.12)*clamp((3.0-t)/0.4),'28,10,6');
      else if(sk==='napalm') this._dark(ctx,0.2*clamp((t-0.05)/0.2)*clamp((2.3-t)/0.4),'28,10,6');
      else if(sk==='shock') this._dark(ctx,0.16*clamp((t-0.15)/0.1)*clamp((0.8-t)/0.3),'28,10,6');
      for(const z of this.zones){ const age=t-z.t0; if(age<0) continue; if(z.type==='mark'){ const a=clamp(age/0.06)*clamp((z.dur-age)/0.25); this._gcirc(ctx,z.x,z.r,a,t); }
        else if(z.type==='fire'){ const a=clamp(age/0.1)*clamp((z.dur-age)/0.4); if(a>0){ const g=0.75+0.25*Math.sin(t*14); this._ell(ctx,z.x,FY-1,z.r,z.r*0.26,`rgba(255,96,20,${0.2*a*g})`); this._ell(ctx,z.x,FY-1,z.r*0.7,z.r*0.18,`rgba(255,170,60,${0.2*a*g})`); } } }
      if(sk==='turret'){ const q=clamp(t/0.4)*(this.stopAt!==null?clamp(1-(t-this.stopAt)/0.4):1); if(q>0.01){ this._wringG(ctx,CX+14,FY-2,34*q+3,9,t*1.5,0.8*q,0); this._wringG(ctx,CX+14,FY-2,20*q+2,5,-t*2.1,0.8*q,2); } }
    }
    _wringG(ctx,cx,cy,rx,ry,spin,a,pi){ if(a<=0.01||rx<1) return; const N=Math.max(28,Math.round((rx+ry)*3)); for(let i=0;i<N;i++){ const an=i/N*6.2832, s=Math.sin(an); let ph=((spin-an)/6.2832*3)%1; if(ph<0) ph+=1; if(ph>0.5) continue; const b=1-ph/0.5, dep=s<0?0.55:1, idx=b>0.8?0:(b>0.55?1:(b>0.3?2:3)); const x=cx+Math.cos(an)*rx, y=cy+s*ry; this._px(ctx,x,y,b>0.88?1:pi,b>0.88?0:idx,a*dep*(0.35+0.65*b)); this._px(ctx,x,y+1,pi,Math.min(5,idx+1),a*dep*0.6*(0.35+0.65*b)); } }
    draw(ctx,sprite){
      if(!this.running) return; const t=this.t, sk=this.skill;
      for(const rg of this.rings){ if(rg.age<0) continue; const q=rg.age/rg.life, rad=rg.rad+(rg.rad2-rg.rad)*eo(q), a=(1-q)*clamp(q*7); for(let th=0;th<rg.th;th++){ const rr=rad-th, n=Math.max(24,Math.round(rr*2.4)); for(let i=0;i<n;i++){ const an=i/n*6.2832; this._px(ctx,rg.x+Math.cos(an)*rr,rg.y+Math.sin(an)*rr*rg.sq,rg.pal,th===0?(q<0.4?0:1):(q<0.5?3:4),a*(th===0?1:0.8)); } } }
      for(const c of this.cracks){ if(!c.ground) continue; const age=t-c.t0, a=clamp(1-(age-0.9)/0.9); if(a<=0) continue; const n=Math.min(c.pts.length,Math.ceil(age/0.02)); for(let i=1;i<n;i++){ this._line(ctx,c.pts[i-1][0],c.pts[i-1][1],c.pts[i][0],c.pts[i][1],i<4?1:0,i<4?0:3,a); const gl=this._px; this._px(ctx,c.pts[i][0],c.pts[i][1]+1,0,2,a*0.7); } }
      // วงเพลิง
      for(const z of this.zones){ if(z.type!=='fire') continue; const age=t-z.t0, a=clamp(age/0.1)*clamp((z.dur-age)/0.4); if(a<=0.02) continue; const n=Math.floor(z.r*2/8);
        for(let i=0;i<=n;i++){ const x=z.x-z.r+i*8, u=(x-z.x)/z.r, env=Math.sqrt(Math.max(0,1-u*u)); const h=(8+11*Math.abs(Math.sin(i*2.3+t*3.1)))*env*a*clamp(age/0.25+0.25); if(h>2) this._flame(ctx,x+((i*7)%5)-2,FY-1+((i%3)-1),h,3.1,a,i*1.9); } }
      for(const p of this.pillars){ const age=t-p.t0; if(age<0||age>0.95) continue; const a=clamp(age/0.08)*clamp((0.95-age)/0.3), h=p.h*eo(clamp(age/0.18)); this._flame(ctx,p.x,FY-1,h,p.w,a,p.x); ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,p.x,FY-h*0.4,p.w*4+8,0.3*a,0); ctx.restore(); }
      // กระสุนปืนใหญ่
      for(const s of this.shells){ const age=t-s.t0, q=age/s.dur; if(q<0||q>1) continue; const p=this._spos(s,q);
        if(s.kind==='fall'){ const p0=this._spos(s,Math.max(0,q-0.25)); this._line(ctx,p0[0],p0[1],p[0],p[1],0,2,0.8); this._line(ctx,p0[0],p0[1]-6,p[0],p[1],1,1,0.4); }
        ctx.fillStyle=`rgba(40,40,52,1)`; const r=s.big?3:2; ctx.fillRect(Math.round(p[0]-r),Math.round(p[1]-r),r*2,r*2); this._px(ctx,p[0]-r+1,p[1]-r+1,3,0,0.8); this._px(ctx,p[0]+r-1,p[1]+r-1,0,2,1);
        ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,p[0],p[1],s.big?14:9,0.55,s.kind==='fire'?0:2); ctx.restore(); }
      // กระทิง
      if(sk==='quake'&&this._bull){ const b=this._bull, age=t-b.t0, run=t*30, a=clamp(age/0.06)*(b.gone!=null?clamp(1-(t-b.gone)/0.25):1);
        if(a>0.01){ const x=this._bullX(t), q=clamp((t-0.12)/0.43); for(let g=3;g>=1;g--){ const xg=this._bullX(Math.max(0.12,t-g*0.035)); this._bullAny(ctx,xg,FY+1,1.25,a*0.14,run-g); } this._bullAny(ctx,x,FY+1,1.25,a,run); } }
      // รอยเขากระทิง
      for(const h of this.horns){ const age=t-h.t0; if(age<0||age>0.45) continue; const a=1-age/0.45, r=8+age*46; this._arc(ctx,h.x-4,h.y,r,2.2,4.1,a,2.2); this._arc(ctx,h.x+4,h.y,r,-1.0,0.9,a,2.2); }
      // กระสุนเส้น
      this.shots=this.shots.filter(s=>t-s.t0<2); for(const s of this.shots){ const age=t-s.t0; if(age<0) continue; const q=age/s.dur, P=(u)=>[lerp(s.x0,s.x1,u),lerp(s.y0,s.y1,u)];
        if(q<1){ const hd=clamp(q), tl=Math.max(0,hd-s.len*0.6), A=P(tl), B=P(hd); this._beam(ctx,A[0],A[1],B[0],B[1],s.w,1,s.kind==='slug'?0:0,0.3); ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,B[0],B[1],s.kind==='slug'?14:8,0.55,0); ctx.restore(); }
        else { const fa=clamp(1-(age-s.dur)/s.hold); if(fa>0){ const A=P(0), B=P(1); this._beam(ctx,A[0],A[1],B[0],B[1],s.w*(0.35+0.65*fa),fa,0,0.5); } } }
      // ไอคอนสถานะ
      for(const m of this.marks){ const age=t-m.t0; const dur=m.type==='stun'?1.0:(m.type==='burn'?1.85:0.6); if(age<0.04||age>dur) continue; const a=clamp((age-0.04)/0.1)*clamp((dur-age)/0.25), x=m.x, y=m.y-30+Math.sin(age*6)*1.2;
        if(m.type==='stun'){ for(let k=0;k<3;k++){ const an=age*7+k*2.094; this._star(ctx,x+Math.cos(an)*9,y+Math.sin(an)*3.2,a); } }
        else if(m.type==='burn'){ this._burnIcon(ctx,x,y-2,a*0.9); } }
      for(const f of this.flares){ const q=f.age/f.life, L=f.L*(0.4+q*0.9), a=(1-q); for(let k=0;k<8;k++){ const an=k*0.7854, len=L*(k%2?0.5:1); for(let s=2;s<len;s++){ this._px(ctx,f.x+Math.cos(an)*s,f.y+Math.sin(an)*s*0.9,f.pal,s<len*0.5?0:1,a*(1-s/len)); } }
        if(f.cross){ this._line(ctx,f.x-L*1.7,f.y,f.x+L*1.7,f.y,f.pal,0,a); this._line(ctx,f.x,f.y-L*1.1,f.x,f.y+L*1.1,f.pal,0,a); } }
      for(const p of this.parts){ if(p.k!=='m') continue; const q=p.age/p.life, a=Math.min(1,(1-q)*1.6)*0.6, r=Math.max(1,p.r*(0.7+q*0.8)); this._ell(ctx,p.x,p.y,r,r*0.85,`rgba(56,50,50,${a})`); this._ell(ctx,p.x-r*0.25,p.y-r*0.25,r*0.55,r*0.45,`rgba(120,108,102,${a*0.5})`); }
      ctx.save(); ctx.globalCompositeOperation='lighter';
      const nf=this.parts.reduce((n,p)=>n+(p.k==='f'),0), df=Math.min(1,150/Math.max(1,nf)); for(const p of this.parts){ if(p.k!=='f') continue; const q=p.age/p.life; this._disc(ctx,p.x,p.y,Math.max(0.6,p.r*Math.pow(1-q,0.6)),q,Math.min(1,(1-q)*1.5)*0.6*df,p.pal||0); }
      ctx.restore();
      for(const p of this.parts){ const q=p.age/p.life;
        if(p.k==='s'){ this._px(ctx,p.x,p.y,p.pal||0,q<0.4?0:(q<0.7?1:2),1-q); this._px(ctx,p.x-p.vx*0.02,p.y-p.vy*0.02,p.pal||0,2,0.7*(1-q)); }
        else if(p.k==='d'){ const cc=DCOL[p.col||0]; ctx.fillStyle=`rgba(${cc},${1-q*0.6})`; ctx.fillRect(Math.round(p.x),Math.round(p.y),p.r,p.r); } }
      if(sk==='turret'){ const q=clamp(t/0.4)*(this.stopAt!==null?clamp(1-(t-this.stopAt)/0.4):1); this._mount(ctx,q);
        if(q>0.01){ for(let j=0;j<2;j++){ const ph=((t*0.7+j*0.5)%1), y=SY+16-ph*24; this._chevU(ctx,CX+8+this.offset.x+(j?6:-6),y,q*Math.sin(Math.PI*ph)*0.9); } } }
      if(this.flash>0&&!this.hostScreenFx){ ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.fillStyle=`rgba(${TINT[sk]},${0.24*Math.min(1,this.flash)})`; ctx.fillRect(-8,-8,this.W+16,this.H+16); ctx.restore(); }
    }
  }
  root.GunBullVfx=GunBullVfx; if(typeof module!=='undefined') module.exports={GunBullVfx,MZP};
})(typeof window!=='undefined'?window:globalThis);
