// GunHawkVfx "สายพรานเหยี่ยวฟ้า" — นักปืน (7 สกิลแอคทีฟ/บัฟ · สไตล์ เหยี่ยว ฟ้า-ขาว เล็งแม่น กระสุนเดี่ยว · Canvas 2D พิกเซลอาร์ต · ปล่อยทันที ไม่มีช่วงชาร์จ)
//   'pierce' a1 นัดเดียวทะลุหัวใจ (Lv.60)     : เล็งแวบเดียว ลั่นนัดเดียว กระสุนฟ้า-ขาวเจาะทะลุเป้าหมายเดียว ทะลุออกหลังเป้า หัวใจแดงวาบ
//   'armor'  a2 กระสุนเจาะเกราะ (Lv.80)        : กระสุนเกลียวสว่าน ปลายทอง เจาะเกราะแตกกระจาย โล่ร้าว ลูกศรลงเหนือหัว (status 'defdown')
//   'head'   a3 ล่าหัวเป้านิ่ง (Lv.100)        : เป้าล็อกที่หัว หุบเข้าเร็ว ลั่นทันที ดาเมจเดี่ยวสูง ดาวคริวาบ ฟ้าหรี่ลงนิดเดียว
//   'last'   u1 นัดสุดท้ายของพราน (ไม้ตาย Lv.140): ฟ้าหรี่ เหยี่ยวฟ้าผุดเหนือตัว เป้าใหญ่ล็อก ลั่นลำแสงนัดเดียว เหยี่ยวโฉบตามลำแสงทะลวงเป้าหมายเดียว
//   'rapid'  t1 ยิงเร็วเหยี่ยว (Lv.70)         : ยิงรัว 6 นัดใส่เป้าหมายเดียวไวมาก ปลอกกระสุนกระเด็น ขนเหยี่ยวพริ้ว
//   'fork'   t2 กระสุนแฉกทะลวง (Lv.110)        : กระสุนหัวแฉกสามง่าม พุ่งเป็นเส้นทะลุศัตรูทั้งแถว (ทุกตัวที่อยู่ข้างหน้าในระยะ)
//   'focus'  b1 สมาธินักล่า (บัฟ Lv.120)        : ตาเหยี่ยวส่องวงเล็ง เหยี่ยวฟ้าจางๆ ลอยเหนือไหล่ ขนปลิวขึ้น ประกายเล็ง · opts.loop=true ค้างจนสั่ง fx.stop()
// ออกแบบหันขวา (E) — ทิศซ้ายให้เกมกลับด้านทั้งฉาก · เอฟเฟ็กต์เป็นโค้ดทั้งหมด
//   hawkImg: รูปเหยี่ยวฟ้า (Image หรือ Canvas พื้นโปร่งใส สูง ~120px) ใช้กับ last (u1) และ focus (b1) · ไม่ใส่ = ใช้เหยี่ยวที่วาดด้วยโค้ด · fx.setHawk(img) ใส่ทีหลังได้
// ผืนผ้าใบ w×h (ค่าเริ่ม 420x140; ควรกว้างอย่างน้อย CX+reach+48) · ตัวละคร (เซลล์ 68) วางที่ (CX-34+offset.x, SY+offset.y) · CX=112 SY=61 เท้า y=116
// opts: {targets:[{x,y}], tilePx(32), reach(6 ช่อง), hostScreenFx, w, h, loop, hawkImg, onHit:(e)=>{}}
//   targets = ศัตรูจริง x=พิกเซลข้างหน้า(+)/หลัง(−)ตัวละคร, y=ความสูงกลางตัวเหนือพื้น · เป้าหลัก = ตัวที่ใกล้สุดข้างหน้า
//   onHit({skill,index,x,y,power,status,statuses,t}) เรียกตรงจังหวะกระสุนโดน (index 0 = เป้าหลัก)
//   สถานะ: a2 'defdown' · ที่เหลือไม่มีสถานะ (a3/u1 มี power สูงสำหรับดาเมจเดี่ยว)
//   ใครโดน: pierce/armor/head/last/rapid = เป้าหลักตัวเดียว (rapid โดน 6 ครั้ง) · fork = ทุกตัวข้างหน้าใน reach เรียงตามระยะ
// ใช้: fx.start(); ทุกเฟรม: fx.update(dt,sprite); ctx.translate(fx.shake.x,fx.shake.y); fx.drawBack(ctx,sprite);
//   วาดตัวละคร (ตำแหน่ง + fx.offset, ท่า fx.poseKey()); fx.draw(ctx,sprite) · hostScreenFx=true → อ่าน fx.screenFx {flash,tint,skyDim}
// ท่าที่ใช้ (แถบ 14 เฟรม 68px): G_A G_A2 G_B G_C G_D IDLE SN_L SN_A SN_R SN_E BR_L BR_A BR_A2 BR_E · จุดปากกระบอกอยู่ในตาราง MZP (ถ้าเปลี่ยนสไปรต์ปืน ให้แก้ตารางนี้)
(function (root) {
  const CX=112, SY=61, FY=116, W0=420, H0=140, CELL=68;
  const MZP={G_A:[52,45],G_A2:[49,47],G_B:[53,45],G_C:[54,45],G_D:[57,40],SN_L:[57,39],SN_A:[57,35],SN_R:[56,43],SN_E:[57,41],BR_L:[24,12],BR_A:[11,12],BR_A2:[11,13],BR_E:[54,49],IDLE:[57,40]};
  const EYE=[CX-CELL/2+43, SY+24];
  const PAL=[
    [[236,250,255],[170,222,255],[100,180,250],[52,120,220],[30,70,160],[14,34,90]],       // 0 ฟ้า
    [[255,255,255],[245,250,255],[225,238,252],[190,214,240],[150,176,214],[100,124,170]], // 1 ขาว
    [[255,252,220],[255,236,150],[255,204,70],[232,150,30],[170,96,20],[100,54,14]],       // 2 ทอง
    [[120,150,200],[70,100,160],[40,64,120],[24,40,84],[12,22,52],[6,10,28]],              // 3 กรมท่ามืด
    [[255,220,210],[255,130,110],[230,50,50],[170,26,40],[100,14,30],[50,8,16]] ];         // 4 แดง
  const DUR={pierce:1.3,armor:1.5,head:1.8,last:2.8,rapid:1.1,fork:1.9,focus:3.0};
  const NAME={pierce:'นัดเดียวทะลุหัวใจ',armor:'กระสุนเจาะเกราะ',head:'ล่าหัวเป้านิ่ง',last:'นัดสุดท้ายของพราน (ไม้ตาย)',rapid:'ยิงเร็วเหยี่ยว',fork:'กระสุนแฉกทะลวง',focus:'สมาธินักล่า (บัฟ)'};
  const TINT={pierce:'190,225,255',armor:'255,236,170',head:'200,230,255',last:'190,225,255',rapid:'200,230,255',fork:'190,225,255',focus:'190,225,255'};
  const DCOL=['120,130,150','80,90,110','210,176,90','60,66,86'];
  const mx=(R,p)=>p===8?(R()<0.6?0:1):p===9?(R()<0.5?0:2):p;
  function rng(seed){ let a=seed>>>0; return ()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)), eo=q=>1-Math.pow(1-q,3), ei=q=>q*q*q, lerp=(a,b,q)=>a+(b-a)*q;
  const STY=PAL.map(P=>P.map(c=>Array.from({length:9},(_,k)=>`rgba(${c[0]},${c[1]},${c[2]},${k/8})`)));
  const fs=(pi,i,a)=>STY[pi][Math.max(0,Math.min(5,i))][Math.max(0,Math.min(8,Math.round(a*8)))];
  class GunHawkVfx {
    constructor(skill='pierce', seed=5, opts={}){ this.skill=skill; this.seed=seed; this.loop=!!opts.loop; this.running=false; this.shake={x:0,y:0}; this.offset={x:0,y:0}; this.spriteAlpha=1; this.onHit=opts.onHit||null; this.hawkImg=opts.hawkImg||null;
      this.W=opts.w||W0; this.H=opts.h||H0; this.tilePx=opts.tilePx||32; this.reach=opts.reach||6*this.tilePx; this.hostScreenFx=!!opts.hostScreenFx; this.primaryFirst=!!opts.primaryFirst; this.mzp=opts.mzp||null;
      this.screenFx={flash:0,tint:'190,225,255',desat:0,dim:0,skyDim:0}; this.setTargets(opts.targets); this.reset(); }
    setHawk(img){ this.hawkImg=img||null; }
    setTargets(list){ let L=(list&&list.length?list:[{x:96,y:24}]).filter(t=>t.x>-40&&t.x<=this.reach+8); if(!L.length) L=[{x:Math.min(96,this.reach),y:24}];
      const fwd=L.filter(t=>t.x>=0).sort((a,b)=>a.x-b.x), back=L.filter(t=>t.x<0); const prim=(this.primaryFirst?L[0]:(fwd[0]||back[0])); const rest=L.filter(t=>t!==prim);
      this.prim=prim; this.TX=CX+prim.x; this.TY=FY-prim.y; this.others=rest.map(t=>({x:CX+t.x,y:FY-t.y})); }
    static get DURATION(){ return DUR; } static get NAMES(){ return NAME; } static get SIZE(){ return {w:W0,h:H0,cx:CX,sy:SY,cell:CELL}; }
    reset(){ this.r=rng(this.seed); this.t=0; this.T0=0; this.parts=[]; this.fired={}; this.acc={}; this.flash=0; this.shAmp=0; this.hs=0; this.kick=0; this.rings=[]; this.flares=[]; this.cracks=[]; this.hits=[]; this.shots=[]; this.marks=[]; this.rets=[]; this.stopAt=null; this._edge=null; this._hawk=null; }
    start(){ this.reset(); this.running=true; this._pose(); }
    stop(){ if(this.running&&this.stopAt===null) this.stopAt=this.t; }
    get active(){ return this.running; } get duration(){ return this.loop&&this.skill==='focus'?Infinity:DUR[this.skill]; }
    once(k,tt){ if(this.t>=tt&&!this.fired[k]){ this.fired[k]=1; return true;} return false; }
    rate(k,hz,dt,fn){ this.acc[k]=(this.acc[k]||0)+hz*dt; while(this.acc[k]>=1){ this.acc[k]-=1; fn(); } }
    _T(){ return [{x:this.TX,y:this.TY}].concat(this.others); }
    poseKey(){ const t=this.t, s=this.skill;
      if(s==='pierce'){ if(t<0.04) return 'SN_L'; if(t<0.6) return 'SN_A'; if(t<0.85) return 'SN_E'; }
      else if(s==='armor'){ if(t<0.04) return 'SN_L'; if(t<0.7) return 'SN_A'; if(t<0.95) return 'SN_E'; }
      else if(s==='head'){ if(t<0.04) return 'SN_L'; if(t<0.95) return 'SN_A'; if(t<1.25) return 'SN_E'; }
      else if(s==='last'){ if(t<0.08) return 'SN_L'; if(t<1.7) return 'SN_A'; if(t<2.1) return 'SN_E'; }
      else if(s==='rapid'){ if(t<0.55) return ['G_A2','G_B','G_C','G_A2','G_B','G_C'][Math.min(5,Math.floor(Math.max(0,t-0.02)/0.075))]; if(t<0.75) return 'G_D'; }
      else if(s==='fork'){ if(t<0.04) return 'SN_L'; if(t<0.8) return 'SN_A'; if(t<1.1) return 'SN_E'; }
      else if(s==='focus'){ if(t<0.25) return 'G_B'; }
      return 'IDLE'; }
    _pose(){ const t=this.t, o=this.offset, s=this.skill; o.x=-Math.round(this.kick); o.y=0; this.spriteAlpha=1;
      if(s==='focus') o.y=Math.round(Math.sin(t*3.2)*0.8); }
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
      this.flash=Math.max(0,this.flash-dt/(this.skill==='last'?0.32:0.2)); this.screenFx.flash=Math.min(1,this.flash); this.screenFx.tint=TINT[this.skill]; this.shAmp*=Math.pow(0.0008,dt); const sa=this.shAmp; this.shake.x=Math.round((this.r()-.5)*2*sa); this.shake.y=Math.round((this.r()-.5)*2*sa);
      for(const p of this.parts){ if(p.pal>=8) p.pal=mx(this.r,p.pal); p.age+=d; p.x+=p.vx*d; p.y+=p.vy*d; p.vy+=p.g*d; if(p.k==='e') p.vx+=Math.sin(p.age*7+p.ph)*40*d; if((p.k==='d'||p.k==='a')&&p.y>FY-1&&p.vy>0){ p.y=FY-1; p.vy*=-0.36; p.vx*=0.6; } }
      this.parts=this.parts.filter(p=>p.age<p.life); for(const r of this.rings) r.age+=d; this.rings=this.rings.filter(r=>r.age<r.life); this.flares=this.flares.filter(f=>(f.age+=d)<f.life);
      ({pierce:this._uPierce,armor:this._uArmor,head:this._uHead,last:this._uLast,rapid:this._uRapid,fork:this._uFork,focus:this._uFocus})[this.skill].call(this,dt,d,t);
      for(const p of this.parts) if(p.pal>=8) p.pal=mx(this.r,p.pal);
      const end=this.skill==='focus'?(this.loop?(this.stopAt!==null&&t>=this.stopAt+0.4):t>=DUR.focus):t>=DUR[this.skill];
      if(end){ this.running=false; this.offset.x=this.offset.y=0; this.shake.x=this.shake.y=0; this.spriteAlpha=1; }
    }
    // ===== 1 นัดเดียวทะลุหัวใจ =====
    _uPierce(dt,d,t){ const R=this.r, T=[this.TX,this.TY];
      if(this.once('ret',0.0)) this.rets.push({x:T[0],y:T[1],t0:0,r0:26,r1:6,dur:0.09,hold:0.22,lock:0.09});
      if(this.once('fire',0.09)){ this.muzzle(false); const M=this.hand(); this._shot(M,this._ray(M,T,120),{dur:0.06,hold:0.38,w:1.7,hit:T}); this.flares.push({x:M[0]+3,y:M[1],life:0.1,age:0,L:16,pal:1,cross:false}); }
      if(this.once('hit',0.15)){ this._impact(T[0],T[1],false,8); this._hit(0,T[0],T[1],1.0,null); this._flash(0.14,0.035,2.2); this.burst(T[0]+16,T[1],14,130,1.6,3.4,0,0.4,8); this.sparks(T[0]+10,T[1],14,170,10,1); this.feathers(T[0]+8,T[1],6,90,20); this.ring(T[0],T[1],2,34,1,0.4,2,1); this.marks.push({t0:t,x:T[0],y:T[1],type:'heart'}); this.rets.forEach(r=>r.fade=t); }
      if(t>0.15&&t<0.9) this.rate('ex',26,d,()=>{ this.puff(T[0]+10+R()*10,T[1]+(R()-.5)*8,60+R()*60,(R()-.5)*20,1.3+R()*1.2,0.3,0,'f',8); });
    }
    // ===== 2 กระสุนเจาะเกราะ =====
    _uArmor(dt,d,t){ const R=this.r, T=[this.TX,this.TY];
      if(this.once('ret',0.0)) this.rets.push({x:T[0],y:T[1],t0:0,r0:22,r1:8,dur:0.08,hold:0.25,lock:0.08,gold:1});
      if(this.once('fire',0.08)){ this.muzzle(false); const M=this.hand(); this._shot(M,T,{dur:0.1,hold:0.35,w:1.9,kind:'drill',hit:T}); }
      if(this.once('hit',0.18)){ this._impact(T[0],T[1],false,2); this._hit(0,T[0],T[1],1.1,'defdown'); this._flash(0.16,0.04,2.4); this.shards(T[0],T[1]-6,16,140); this.sparks(T[0],T[1],16,170,12,2); this.ring(T[0],T[1],2,32,1,0.4,2,2); this.cracks.push({x:T[0],y:T[1],t0:t}); this.marks.push({t0:t,x:T[0],y:T[1],type:'armor'}); this.rets.forEach(r=>r.fade=t); }
      if(t>0.2&&t<1.0) this.rate('em',20,d,()=>{ this.puff(T[0]+(R()-.5)*14,T[1]+(R()-.5)*18,(R()-.5)*20,-(10+R()*20),1.2+R()*1.2,0.5,-6,'f',9); });
    }
    // ===== 3 ล่าหัวเป้านิ่ง =====
    _uHead(dt,d,t){ const R=this.r, H=[this.TX,this.TY-12];
      if(this.once('ret',0.0)) this.rets.push({x:H[0],y:H[1],t0:0,r0:32,r1:5,dur:0.13,hold:0.4,lock:0.13,gold:1,big:1});
      if(this.once('fire',0.14)){ this.muzzle(true); const M=this.hand(); this._shot(M,this._ray(M,H,90),{dur:0.05,hold:0.5,w:2.4,hit:H,kind:'heavy'}); }
      if(this.once('hit',0.19)){ this._impact(H[0],H[1],true,1); this._hit(0,this.TX,this.TY,1.8,null); this._flash(0.3,0.08,4); this.feathers(H[0],H[1],14,120,30); this.ring(H[0],H[1],2,56,1,0.5,2,2); this.marks.push({t0:t,x:this.TX,y:this.TY,type:'crit'}); this.rets.forEach(r=>r.fade=t); this.burst(H[0]+20,H[1],22,170,1.8,4,0,0.45,8); }
    }
    // ===== 4 นัดสุดท้ายของพราน (ไม้ตาย) =====
    _uLast(dt,d,t){ const R=this.r, T=[this.TX,this.TY];
      if(this.once('hawk',0.0)){ this._hawk={t0:t}; this.flares.push({x:CX,y:FY-70,life:0.3,age:0,L:30,pal:1,cross:true}); this.feathers(CX,FY-56,16,100,20); this.ring(CX,FY-2,4,70,0.3,0.6,3,0); }
      if(t<0.9) this.rate('fa',34,d,()=>{ const a=R()*6.2832; this.puff(CX+Math.cos(a)*(30+R()*20),FY-56+Math.sin(a)*(14+R()*10),0,-(14+R()*20),1.2+R()*1.4,0.55,-10,'f',8); });
      if(this.once('ret',0.04)) this.rets.push({x:T[0],y:T[1],t0:0.04,r0:44,r1:10,dur:0.12,hold:0.4,lock:0.12,gold:1,big:1,wing:1});
      if(this.once('fire',0.16)){ this.muzzle(true); const M=this.hand(); this._shot(M,this._ray(M,T,true),{dur:0.07,hold:0.95,w:5,hit:T,kind:'beam'}); this._flash(0.28,0.04,3); this.flares.push({x:M[0]+4,y:M[1],life:0.22,age:0,L:36,pal:1,cross:true}); this._hawk.dive=t; }
      if(this.once('hit',0.26)){ this._impact(T[0],T[1],true,1); this._hit(0,T[0],T[1],3.5,null); this._flash(0.6,0.1,5.5); this.feathers(T[0],T[1],34,170,50); this.burst(T[0]+30,T[1],30,220,2,5,0,0.55,8); this.ring(T[0],T[1],3,70,1,0.6,3,1); this.ring(T[0],T[1],2,40,1,0.45,2,2); this._crackG(T[0],1,64); this._crackG(T[0],-1,36); this.rets.forEach(r=>r.fade=t); this.marks.push({t0:t,x:T[0],y:T[1],type:'crit'}); }
      if(this.once('after',0.5)){ this.ring(T[0],FY-2,3,100,0.3,0.7,3,0); this.feathers(T[0],T[1],14,110,26); this.shAmp=Math.max(this.shAmp,2); }
      if(this.once('end',1.25)&&this._hawk){ const hx=CX+this.W*0+(this._hx||CX); this.feathers(CX+10,FY-60,22,110,40); this._hawk.gone=t; }
    }
    _crackG(x0,dir,len){ const cr=rng(11+((x0|0)%7)); const pts=[[x0,FY-1]]; let px=x0, py=FY-1; for(let i=0;i<len/4;i++){ px+=4*dir; py+=(cr()-.5)*1.8; py=Math.max(FY-3,Math.min(FY+3,py)); pts.push([px,py]); } this.cracks.push({pts,t0:this.t,ground:1}); }
    // ===== 5 ยิงเร็วเหยี่ยว =====
    _uRapid(dt,d,t){ const R=this.r, T=[this.TX,this.TY];
      for(let i=0;i<6;i++){ const ti=0.06+i*0.075; if(this.once('s'+i,ti)){ const M=this.hand(), j=(R()-.5)*12, Q=[T[0],T[1]+j]; this.muzzle(i===5&&false); this._shot(M,this._ray(M,Q,28),{dur:0.045,hold:0.2,w:1.3,hit:Q}); this.parts.push({x:M[0]+2,y:M[1],vx:30,vy:(R()-.5)*20,g:0,age:0,life:0.16,k:'f',r:2,pal:1}); this.feathers(M[0]-4,M[1]+2,1,40,10); this._pend=this._pend||[]; this._pend.push({t:ti+0.05,i,Q}); } }
      if(this._pend){ for(const p of this._pend.slice()) if(t>=p.t){ this._pend.splice(this._pend.indexOf(p),1); const last=p.i===5; this._impact(p.Q[0],p.Q[1],false,8); this._hit(0,T[0],T[1],last?0.35:0.22,null); this.sparks(p.Q[0]+6,p.Q[1],5,100,8,0); this.hs=Math.max(this.hs,0.006); this.shAmp=Math.max(this.shAmp,last?1.6:0.8); if(last){ this._flash(0.12,0.02,0); this.ring(p.Q[0],p.Q[1],2,28,1,0.35,2,2); this.feathers(p.Q[0],p.Q[1],5,80,16); } } }
    }
    // ===== 6 กระสุนแฉกทะลวง =====
    _uFork(dt,d,t){ const R=this.r, T=[this.TX,this.TY];
      if(this.once('fire',0.1)){ this.muzzle(true); const M=this.hand(), E=this._ray(M,T,true); this._shot(M,E,{dur:0.5,hold:0.4,w:2,kind:'fork'}); this._fk={M,E,t0:t}; this.flares.push({x:M[0]+3,y:M[1],life:0.14,age:0,L:20,pal:1,cross:true});
        const L=this._T().filter(o=>o.x>=CX-8).sort((a,b)=>a.x-b.x); this._order=L; }
      if(this._fk&&this._order){ const M=this._fk.M, E=this._fk.E, tot=Math.hypot(E[0]-M[0],E[1]-M[1]); this._order.forEach((o,k)=>{ const q=clamp((o.x-M[0])/(E[0]-M[0])), tt=this._fk.t0+0.5*q; if(this.once('h'+k,tt)){ const isP=Math.abs(o.x-this.TX)<0.5&&Math.abs(o.y-this.TY)<0.5; this._impact(o.x,o.y,false,8); this._hit(isP?0:k+1,o.x,o.y,isP?0.9:0.75,null); this._flash(0.1,0.025,1.6); this.sparks(o.x+8,o.y,10,150,8,1); this.burst(o.x+14,o.y,8,120,1.4,3,0,0.35,8); this.feathers(o.x,o.y,4,80,20); this.ring(o.x,o.y,2,26,1,0.35,2,1); const lp=this._ptAt(o.x); this.marks.push({t0:t,x:o.x,y:o.y,type:'pierce'}); } }); }
      if(this.once('endring',0.6)&&this._fk){ const E=this._fk.E; this.ring(Math.min(this.W-6,E[0]),E[1],2,28,1,0.4,2,0); }
    }
    _ptAt(x){ return x; }
    // ===== 7 สมาธินักล่า (บัฟ) =====
    _uFocus(dt,d,t){ const R=this.r, q=clamp(t/0.4)*(this.stopAt!==null?clamp(1-(t-this.stopAt)/0.4):1);
      this.aura(d,46*q,this.offset.x,this.offset.y,34,8);
      this.rate('ft',9*q,d,()=>{ const a=R()*6.2832, rr=10+R()*22; this.parts.push({x:CX+Math.cos(a)*rr,y:FY-8-R()*54,vx:(R()-.5)*8,vy:-(14+R()*22),g:30,age:0,life:1.0+R()*0.7,k:'e',r:1,pal:R()<0.5?1:0,ph:R()*6.28,fl:1}); });
      const cyc=Math.floor(t/1.1); if(cyc>=0&&this.once('st'+cyc,cyc*1.1+0.01)&&q>0.4){ this.ring(CX,FY-2,4,52,0.3,0.7,3,0); this.ring(CX,FY-2,3,34,0.3,0.55,2,1); this.flares.push({x:EYE[0]+this.offset.x,y:EYE[1],life:0.28,age:0,L:14,pal:2,cross:true}); this._flash(0.08,0,0); }
      this.rate('gl',2.5*q,d,()=>{ const h=this.hand(); this.sparks(h[0],h[1],3,50,10,1); this.flares.push({x:h[0],y:h[1],life:0.16,age:0,L:8,pal:1,cross:true}); });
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
    // เหยี่ยวฟ้ากางปีก (โค้ดแทนรูปจริง) · cx กึ่งกลาง · by ปลายล่าง · sc สเกล · flap เฟสกระพือ
    _hawkDraw(ctx,cx,by,sc,a,flap,dirR=1){ if(a<=0.01) return; const S=sc, bx=cx, byc=by-44*S, f=Math.sin(flap), lift=f*0.55+0.1;
      const P=(x,y)=>[bx+x*S,byc+y*S];
      for(const s of [-1,1]){ const Sh=P(s*7,-9), Wr=P(s*30,-17-15*lift), Tp=P(s*54,-5-27*lift);
        const feats=[]; for(let k=0;k<7;k++){ const u=k/6, root=[Wr[0]+(Tp[0]-Wr[0])*u,Wr[1]+(Tp[1]-Wr[1])*u]; feats.push({root,tip:[root[0]+s*(6+k*1.6)*S,root[1]+(27-k*2.6)*S-lift*4*S],cv:s*3*S,w:3.6*S,gold:k>=3}); }
        for(let k=0;k<7;k++){ const u=k/6, root=[Sh[0]+(Wr[0]-Sh[0])*u,Sh[1]+(Wr[1]-Sh[1])*u]; feats.push({root,tip:[root[0]+s*(2+u*5)*S,root[1]+(22-u*2)*S],cv:s*2*S,w:3.6*S,gold:false}); }
        feats.sort((p,q)=>Math.abs(q.root[0]-bx)-Math.abs(p.root[0]-bx));
        for(const F of feats) this._fb(ctx,F.root,F.tip,F.cv,F.w,a,F.gold);
        this._fb(ctx,Sh,Wr,s*-1.5*S,2.4*S,a,false); this._fb(ctx,Wr,Tp,s*-1.5*S,2.2*S,a,false); }
      for(let k=-2;k<=2;k++){ const r0=P(k*1.8,10), tip=P(k*6.5,34-Math.abs(k)*2); this._fb(ctx,r0,tip,k*1.2*S,3.2*S,a,Math.abs(k)>=1); }
      this._ell(ctx,bx,byc,8.5*S,15*S,`rgba(236,246,255,${a})`); this._ell(ctx,bx+2*S,byc-3*S,5*S,10*S,`rgba(255,255,255,${a*0.9})`); this._ell(ctx,bx-1*S,byc+7*S,6*S,7*S,`rgba(140,184,232,${a*0.8})`);
      for(let r=0;r<4;r++) for(let c=-1;c<=1;c++) this._px(ctx,bx+c*3*S+(r%2)*1.5,byc+(4+r*3)*S,0,3,a*0.7);
      const hx=bx+dirR*2.5*S, hy=byc-17*S; this._ell(ctx,hx,hy,6*S,6*S,`rgba(240,248,255,${a})`); this._ell(ctx,hx-1,hy+2*S,5*S,3.2*S,`rgba(160,204,248,${a*0.8})`);
      for(let i=0;i<5;i++){ ctx.fillStyle=fs(2,i<2?1:(i<4?3:4),a); ctx.fillRect(Math.round(hx+dirR*(5.5*S+i*0.8)),Math.round(hy-0.5*S+i*(i>2?1.4:0.6)),Math.max(1,Math.round(2.6*S-i*0.5)),Math.max(1,Math.round(S)));} 
      ctx.fillStyle=fs(3,3,a); ctx.fillRect(Math.round(hx+dirR*0.5*S),Math.round(hy-3.2*S),Math.round(6*S),Math.max(1,Math.round(S))); ctx.fillStyle=fs(2,0,a); ctx.fillRect(Math.round(hx+dirR*2.5*S),Math.round(hy-1.8*S),Math.max(2,Math.round(2*S)),Math.max(2,Math.round(2*S))); ctx.fillStyle=fs(3,5,a); ctx.fillRect(Math.round(hx+dirR*3.2*S),Math.round(hy-1.4*S),1,1);
      ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,bx,byc,30*S,0.2*a,0); this._glow(ctx,hx+dirR*3*S,hy-1.5*S,5*S,0.5*a,2); ctx.restore(); }
    _hawkAny(ctx,cx,by,sc,a,flap){ if(this.hawkImg){ const img=this.hawkImg, w=Math.round(img.width*sc), h=Math.round(img.height*sc), x=Math.round(cx-w/2), y=Math.round(by-h); ctx.save(); ctx.imageSmoothingEnabled=false; ctx.globalAlpha=a; ctx.drawImage(img,x,y,w,h); ctx.globalCompositeOperation='lighter'; ctx.globalAlpha=0.14*a; ctx.drawImage(img,x,y,w,h); ctx.restore(); } else this._hawkDraw(ctx,cx,by,sc,a,flap,1); }
    drawBack(ctx,sprite){
      if(!this.running) return; const t=this.t, sk=this.skill; this.screenFx.desat=0; this.screenFx.dim=0; this.screenFx.skyDim=0;
      if(sk==='last') this._dark(ctx,0.5*clamp(t/0.12)*clamp((2.5-t)/0.4),'8,18,48');
      else if(sk==='head') this._dark(ctx,0.26*clamp((t-0.02)/0.08)*clamp((0.7-t)/0.3),'10,22,52');
      if(sk==='last'&&this._hawk&&!this._hawk.gone){ const h=this._hawk, q=clamp((t-h.t0)/0.16), pos=h.dive!=null?clamp((t-h.dive)/0.12):0, a=clamp(q*1.4)*(h.dive!=null?clamp(1-(t-h.dive-0.1)/0.15):1);
        if(pos<=0){ this._hawkAny(ctx,CX+4,FY+2-(1-eo(q))*-14+ -8,0.95+0.1*q,a,t*11); } }
      if(sk==='focus'){ const q=clamp(t/0.4)*(this.stopAt!==null?clamp(1-(t-this.stopAt)/0.4):1); if(q>0.01){ this._hawkAny(ctx,CX-26,FY-6+Math.sin(t*2.4)*2,0.5,0.6*q,t*4.5); } }
    }
    draw(ctx,sprite){
      if(!this.running) return; const t=this.t, sk=this.skill;
      for(const rg of this.rings){ if(rg.age<0) continue; const q=rg.age/rg.life, rad=rg.rad+(rg.rad2-rg.rad)*eo(q), a=(1-q)*clamp(q*7); for(let th=0;th<rg.th;th++){ const rr=rad-th, n=Math.max(24,Math.round(rr*2.4)); for(let i=0;i<n;i++){ const an=i/n*6.2832; this._px(ctx,rg.x+Math.cos(an)*rr,rg.y+Math.sin(an)*rr*rg.sq,rg.pal,th===0?(q<0.4?0:1):(q<0.5?3:4),a*(th===0?1:0.8)); } } }
      // ร่องแตกพื้น
      for(const c of this.cracks){ if(!c.ground) continue; const age=t-c.t0, a=clamp(1-(age-0.5)/0.6); if(a<=0) continue; const n=Math.min(c.pts.length,Math.ceil(age/0.03)); for(let i=1;i<n;i++){ this._line(ctx,c.pts[i-1][0],c.pts[i-1][1],c.pts[i][0],c.pts[i][1],0,i<3?0:2,a); } }
      // วงเล็ง
      for(const r of this.rets){ const age=t-r.t0; if(age<0) continue; const q=clamp(age/r.dur), rad=lerp(r.r0,r.r1,eo(q)), locked=age>=r.lock, ft=r.fade!=null?clamp(1-(t-r.fade)/0.2):clamp(1-(age-r.hold)/0.15); if(ft<=0) continue; const a=clamp(age/0.03)*ft;
        const rot=(1-q)*1.6; this._ret(ctx,r.x,r.y,rad,a,rot,locked||r.gold,r.big,r.wing);
        if(locked){ const pa=clamp(1-(age-r.lock)/0.16); if(pa>0){ this._ret(ctx,r.x,r.y,rad+(age-r.lock)*80,pa*0.7,0.8,true,false); } ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,r.x,r.y,rad+6,0.28*a,2); ctx.restore(); }
        else { for(let k=0;k<2;k++){ const l=(1-q)*(this.W); } } }
      // กระสุน/ลำแสง
      for(const s of this.shots){ const age=t-s.t0; if(age<0) continue; const q=age/s.dur, P=(u)=>[lerp(s.x0,s.x1,u),lerp(s.y0,s.y1,u)];
        const total=Math.hypot(s.x1-s.x0,s.y1-s.y0);
        if(q<1){ const hd=clamp(q), tl=Math.max(0,hd-s.len*(s.kind==='beam'?1:0.6)), A=P(tl), B=P(hd); this._beam(ctx,A[0],A[1],B[0],B[1],s.w,1,0,0.3);
          if(s.kind==='drill'){ this._drill(ctx,s,tl,hd,t); }
          if(s.kind==='fork'||s.kind==='std'||s.kind==='heavy'){ }
          if(s.kind==='fork') this._forkHead(ctx,s,B,hd);
          ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,B[0],B[1],s.kind==='beam'?16:9,0.5,0); ctx.restore(); }
        else { const fa=clamp(1-(age-s.dur)/s.hold); if(fa>0){ const w=s.w*(0.35+0.65*fa), B=P(1), A=P(0); this._beam(ctx,A[0],A[1],B[0],B[1],w,fa,0,0.5); if(s.kind==='drill') this._drill(ctx,s,0,1,t,fa); if(s.kind==='fork'){ this._forkTrail(ctx,s,fa); } if(s.kind==='beam'){ ctx.save(); ctx.globalCompositeOperation='lighter'; const lg=ctx.createLinearGradient(A[0],A[1],B[0],B[1]); lg.addColorStop(0,`rgba(170,222,255,${0.28*fa})`); lg.addColorStop(1,`rgba(170,222,255,${0.05*fa})`); ctx.strokeStyle=lg; ctx.lineWidth=w*2.6; ctx.beginPath(); ctx.moveTo(A[0],A[1]); ctx.lineTo(B[0],B[1]); ctx.stroke(); ctx.restore(); } } }
        if(s.kind==='fork'&&q<1){ this._forkTrail(ctx,s,1,clamp(q)); } }
      // เหยี่ยวโฉบ (u1)
      if(sk==='last'&&this._hawk&&this._hawk.dive!=null&&!this._hawk.gone){ const h=this._hawk, pos=clamp((t-h.dive)/0.1), x=lerp(CX+4,this.TX+8,eo(pos)), a=clamp(1-(t-h.dive-0.08)/0.22);
        if(a>0){ for(let g=3;g>=1;g--){ const xp=lerp(CX+4,this.TX+8,eo(Math.max(0,pos-g*0.18))); this._hawkAny(ctx,xp,FY-14+g*2,1.05,a*0.18,t*16); } this._hawkAny(ctx,x,FY-14,1.1+0.2*pos,a,t*16); ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,x,FY-56,40,0.35*a,0); ctx.restore(); } }
      // ไอคอนสถานะ
      for(const m of this.marks){ const age=t-m.t0; const dur=m.type==='heart'?0.9:(m.type==='armor'?1.3:(m.type==='crit'?0.7:0.6)); if(age<0.06||age>dur) continue; const a=clamp((age-0.06)/0.1)*clamp((dur-age)/0.25), x=m.x, y=m.y-34+Math.sin(age*6)*1.2;
        if(m.type==='heart'){ this._heart(ctx,x,m.y-2-age*10,a); }
        else if(m.type==='armor'){ this._shield(ctx,x,y-6,a,true); this._chev(ctx,x,y+4,a,age); }
        else if(m.type==='crit'){ this._crit(ctx,x,m.y-14,a,age); } }
      for(const f of this.flares){ const q=f.age/f.life, L=f.L*(0.4+q*0.9), a=(1-q); for(let k=0;k<8;k++){ const an=k*0.7854, len=L*(k%2?0.5:1); for(let s=2;s<len;s++){ this._px(ctx,f.x+Math.cos(an)*s,f.y+Math.sin(an)*s*0.9,f.pal,s<len*0.5?0:1,a*(1-s/len)); } }
        if(f.cross){ this._line(ctx,f.x-L*1.7,f.y,f.x+L*1.7,f.y,f.pal,0,a); this._line(ctx,f.x,f.y-L*1.1,f.x,f.y+L*1.1,f.pal,0,a); } }
      for(const p of this.parts){ if(p.k!=='m') continue; const q=p.age/p.life, a=Math.min(1,(1-q)*1.6)*0.5, r=Math.max(1,p.r*(0.7+q*0.7)); this._ell(ctx,p.x,p.y,r,r*0.8,`rgba(110,130,168,${a})`); this._ell(ctx,p.x-r*0.25,p.y-r*0.25,r*0.55,r*0.45,`rgba(190,210,238,${a*0.55})`); }
      ctx.save(); ctx.globalCompositeOperation='lighter';
      const nf=this.parts.reduce((n,p)=>n+(p.k==='f'),0), df=Math.min(1,150/Math.max(1,nf)); for(const p of this.parts){ if(p.k!=='f') continue; const q=p.age/p.life; this._disc(ctx,p.x,p.y,Math.max(0.6,p.r*Math.pow(1-q,0.6)),q,Math.min(1,(1-q)*1.5)*0.6*df,p.pal||0); }
      ctx.restore();
      for(const p of this.parts){ const q=p.age/p.life;
        if(p.k==='s'){ this._px(ctx,p.x,p.y,p.pal||0,q<0.4?0:(q<0.7?1:2),1-q); this._px(ctx,p.x-p.vx*0.02,p.y-p.vy*0.02,p.pal||0,2,0.7*(1-q)); }
        else if(p.k==='d'){ const cc=DCOL[p.col||0]; ctx.fillStyle=`rgba(${cc},${1-q*0.6})`; ctx.fillRect(Math.round(p.x),Math.round(p.y),p.r,p.r); }
        else if(p.k==='a'){ const cc=p.col===2?'255,214,100':'190,226,255'; ctx.fillStyle=`rgba(${cc},${1-q*0.7})`; ctx.fillRect(Math.round(p.x),Math.round(p.y),p.r,p.r); this._px(ctx,p.x+1,p.y-1,1,0,(1-q)*0.8); }
        else if(p.k==='e'){ const a=Math.min(1,(1-q)*1.8), fl=Math.sin(p.age*9+p.ph)>0?1:-1; this._px(ctx,p.x,p.y,p.pal,0,a); this._px(ctx,p.x+fl,p.y+1,p.pal,1,a*0.9); this._px(ctx,p.x+fl*2,p.y+2,p.pal===1?0:1,2,a*0.7); if(p.r>1) this._px(ctx,p.x-fl,p.y-1,1,0,a*0.7); } }
      // ประกายตาเหยี่ยว (b1)
      if(sk==='focus'){ const q=clamp(t/0.4)*(this.stopAt!==null?clamp(1-(t-this.stopAt)/0.4):1); if(q>0.01){ const ex=EYE[0]+this.offset.x, ey=EYE[1]+this.offset.y; const ph=(t*0.9)%1; this._ret(ctx,ex,ey,9+1.5*Math.sin(t*3),0.55*q,t*1.2,true,false); const gl=Math.max(0,Math.sin(t*3.2)); ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,ex,ey,7,0.35*q*(0.5+0.5*gl),2); ctx.restore(); this._wringG(ctx,CX,FY-2,26*q+3,8,t*1.5,0.8*q,0); this._wringG(ctx,CX,FY-2,16*q+2,5,-t*2.1,0.8*q,1); } }
      if(this.flash>0&&!this.hostScreenFx){ ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.fillStyle=`rgba(${TINT[sk]},${0.24*Math.min(1,this.flash)})`; ctx.fillRect(-8,-8,this.W+16,this.H+16); ctx.restore(); }
    }
    _wringG(ctx,cx,cy,rx,ry,spin,a,pi){ if(a<=0.01||rx<1) return; const N=Math.max(28,Math.round((rx+ry)*3)); for(let i=0;i<N;i++){ const an=i/N*6.2832, s=Math.sin(an); let ph=((spin-an)/6.2832*3)%1; if(ph<0) ph+=1; if(ph>0.5) continue; const b=1-ph/0.5, dep=s<0?0.55:1, idx=b>0.8?0:(b>0.55?1:(b>0.3?2:3)); const x=cx+Math.cos(an)*rx, y=cy+s*ry; this._px(ctx,x,y,b>0.88?1:pi,b>0.88?0:idx,a*dep*(0.35+0.65*b)); this._px(ctx,x,y+1,pi,Math.min(5,idx+1),a*dep*0.6*(0.35+0.65*b)); } }
    _drill(ctx,s,tl,hd,t,fa=1){ const dx=s.x1-s.x0, dy=s.y1-s.y0, L=Math.hypot(dx,dy)||1, nx=-dy/L, ny=dx/L, n=Math.max(4,((hd-tl)*L)|0);
      for(let i=0;i<=n;i++){ const u=tl+(hd-tl)*(i/n), off=Math.sin(u*L*0.55-t*46)*3.2, off2=-off; const x=s.x0+dx*u, y=s.y0+dy*u; this._px(ctx,x+nx*off,y+ny*off,2,1,fa); this._px(ctx,x+nx*off2,y+ny*off2,1,0,fa*0.85); }
      if(hd<1){ const x=s.x0+dx*hd, y=s.y0+dy*hd, ux=dx/L, uy=dy/L; this._line(ctx,x,y,x+ux*7,y+uy*7,2,0,1); this._line(ctx,x+nx*2,y+ny*2,x+ux*4,y+uy*4,2,1,1); this._line(ctx,x-nx*2,y-ny*2,x+ux*4,y+uy*4,2,1,1); } }
    _forkHead(ctx,s,B,hd){ const dx=s.x1-s.x0, dy=s.y1-s.y0, L=Math.hypot(dx,dy)||1, ux=dx/L, uy=dy/L, nx=-uy, ny=ux; const x=B[0], y=B[1];
      this._line(ctx,x,y,x+ux*10,y+uy*10,1,0,1); this._line(ctx,x-ux*2,y-uy*2,x+ux*10,y+uy*10,0,1,1);
      for(const sd of [-1,1]){ this._line(ctx,x-ux*5+nx*sd*1,y-uy*5+ny*sd*1,x+ux*8+nx*sd*10,y+uy*8+ny*sd*10,0,0,1); this._line(ctx,x-ux*5+nx*sd*3,y-uy*5+ny*sd*3,x+ux*8+nx*sd*10,y+uy*8+ny*sd*10,0,2,0.8); this._px(ctx,x+ux*8+nx*sd*10,y+uy*8+ny*sd*10,1,0,1); } }
    _forkTrail(ctx,s,fa,head){ const dx=s.x1-s.x0, dy=s.y1-s.y0, L=Math.hypot(dx,dy)||1, nx=-dy/L, ny=dx/L, hd=head==null?1:head; for(const sd of [-1,1]){ const n=Math.max(4,(L*hd)|0); for(let i=0;i<=n;i+=1){ const u=hd*i/n, sp=Math.min(6,(hd-u)*L*0.1+0.6)*sd*(1-Math.abs(0.5-u)*0.0); const wob=sp; this._px(ctx,s.x0+dx*u+nx*wob,s.y0+dy*u+ny*wob,0,2+(i%3===0?0:1),0.55*fa*(0.3+0.7*u)); } } }
  }
  root.GunHawkVfx=GunHawkVfx; if(typeof module!=='undefined') module.exports={GunHawkVfx,MZP};
})(typeof window!=='undefined'?window:globalThis);
