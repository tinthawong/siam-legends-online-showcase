// DualGarudaVfx "สายดาบครุฑ" — ดาบคู่ (7 สกิลแอคทีฟ/บัฟ · สไตล์ ครุฑ ฟ้าลม-ขาว พายุหมุน ปีก · Canvas 2D พิกเซลอาร์ต · ปล่อยทันที ไม่มีช่วงชาร์จ)
//   'spin'    a1 ฟันหมุนวาย (Lv.60)            : หมุนตัวฟันคู่ วงลมซ้อน 3 ชั้นกระจายรอบตัว ตีศัตรูรอบข้างคนละ 2 ที
//   'storm'   a2 พายุดาบสองสาย (Lv.80)         : ฟันคลื่นลมคู่พุ่งใส่เป้า แล้วพายุดาบ 2 สายหมุนวนรอบเป้า ตีศัตรูรอบเป้าหมายต่อเนื่อง 5 จังหวะ
//   'tornado' a3 ทอร์นาโดดาบคู่ (Lv.100)       : เสียบดาบลงพื้น เกลียวพายุทรงกรวยตั้งขึ้นที่เป้า มีดาบวนในพายุ ฟันต่อเนื่อง 5 ที แล้วสลายเป็นแรงระเบิด
//   'gale'    u1 วายุสังหารหมื่นดาบ (ไม้ตาย Lv.140): ฟ้ามืดเป็นสีพายุ ปีกครุฑกางหลังตัว ขนปีกกลายเป็นดาบนับหมื่นพุ่งใส่ทุกตัว ปิดด้วยลมกวาดและวงดาบกระจายรอบตัว
//   'cut'     t1 ฟันลมเฉียบ (Lv.70)            : พุ่งตัวฟันเดี่ยวไวมาก เส้นลมบางยาวผ่าเป้า
//   'gust'    t2 ลมกรรโชก (Lv.110)             : ลมระเบิดกระจายรอบตัว เส้นลมพุ่งซ้าย-ขวา ศัตรูในวงมึนชะงัก (status 'stun')
//   'spirit'  b1 จิตวายุพัด (บัฟ Lv.120)       : ลมวนเป็นเกลียวรอบตัว เงาตามหลังความเร็วสูง ปีกลมโปร่งแสงหลังตัว · opts.loop=true ค้างจนสั่ง fx.stop()
// ออกแบบหันขวา (E) — ทิศซ้ายให้เกมกลับด้านทั้งฉาก · เอฟเฟ็กต์เป็นโค้ดทั้งหมด
//   garudaImg: รูปเทพครุฑกางปีก (Image หรือ Canvas พื้นโปร่งใส สูง ~120px) ใช้กับ gale (u1) และ spirit (b1) · ไม่ใส่ = ใช้ปีกที่วาดด้วยโค้ด · fx.setGaruda(img) ใส่ทีหลังได้
// ผืนผ้าใบ w×h (ค่าเริ่ม 420x140; ควรกว้างอย่างน้อย CX+reach+48) · ตัวละคร (เซลล์ 64) วางที่ (CX-32+offset.x, SY+offset.y) · CX=112 SY=63 เท้า y=116
// opts: {targets:[{x,y}], tilePx(32), reach(6 ช่อง), hostScreenFx, w, h, loop, garudaImg, onHit:(e)=>{}}
//   targets = ศัตรูจริง x=พิกเซลข้างหน้า(+)/หลัง(−)ตัวละคร, y=ความสูงกลางตัวเหนือพื้น · เป้าหลัก = ตัวที่ใกล้สุดข้างหน้า
//   onHit({skill,index,x,y,power,status,t}) เรียกตรงจังหวะเอฟเฟกต์โดนเป้า (index 0 = เป้าหลัก) · status: 'stun' (gust)
//   ศัตรูที่โดนด้วย: spin/gust/gale = ทุกตัวในรัศมีรอบตัว · storm = ตัวที่อยู่ห่างเป้าหลัก ≤60px · tornado = ≤58px (ท้ายสุด ≤70px) · cut = เป้าหลักตัวเดียว
// ใช้: fx.start(); ทุกเฟรม: fx.update(dt,sprite); ctx.translate(fx.shake.x,fx.shake.y); fx.drawBack(ctx,sprite);
//   ctx.globalAlpha=fx.spriteAlpha; วาดตัวละคร (ตำแหน่ง + fx.offset, ท่า fx.poseKey()); ctx.globalAlpha=1; fx.draw(ctx,sprite) · hostScreenFx=true → อ่าน fx.screenFx {flash,tint,skyDim}
// ท่าที่ใช้ (แถบ 7 เฟรม 64px): DW_A(ย่อ) DW_B(กางแขน) DW_C(ไขว้) DW_D(ฟันลง) IDLE DW_BF DW_CF(กลับด้าน) · ปลายดาบอยู่ในตาราง TIPS
(function (root) {
  const CX=112, SY=63, FY=116, W0=420, H0=140, CELL=64;
  const TIPS={DW_A:[20,40],DW_B:[57,33],DW_C:[53,31],DW_D:[50,42],IDLE:[46,43],DW_BF:[57,33],DW_CF:[53,31]};
  const PAL=[
    [[240,254,255],[176,238,255],[96,206,250],[44,148,226],[24,88,176],[12,44,110]],     // 0 ฟ้าลม
    [[255,255,255],[244,251,255],[214,234,252],[170,206,240],[118,156,212],[66,96,156]], // 1 ขาว
    [[255,252,232],[255,238,168],[255,208,80],[242,164,34],[172,100,18],[92,50,12]],     // 2 ทองครุฑ (ประกาย/ดาวมึน)
    [[176,214,255],[96,150,226],[56,98,180],[34,60,128],[20,34,86],[10,16,48]] ];        // 3 พายุเข้ม
  const SKIP={spin:0,storm:0,tornado:0,gale:0,cut:0,gust:0,spirit:0};
  const DUR={spin:1.3,storm:1.7,tornado:2.6,gale:3.4,cut:1.0,gust:1.9,spirit:3.0};
  const NAME={spin:'ฟันหมุนวาย',storm:'พายุดาบสองสาย',tornado:'ทอร์นาโดดาบคู่',gale:'วายุสังหารหมื่นดาบ (ไม้ตาย)',cut:'ฟันลมเฉียบ',gust:'ลมกรรโชก',spirit:'จิตวายุพัด (บัฟ)'};
  const TINT={spin:'190,235,255',storm:'190,235,255',tornado:'180,225,255',gale:'170,215,255',cut:'210,240,255',gust:'200,240,255',spirit:'170,225,255'};
  const DCOL=['120,140,160','90,110,135','235,245,255','60,76,100'];
  const mx=(R,p)=>p===8?(R()<0.55?0:1):p===9?(R()<0.5?1:2):p;
  function rng(seed){ let a=seed>>>0; return ()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)), eo=q=>1-Math.pow(1-q,3), ei=q=>q*q*q, lerp=(a,b,q)=>a+(b-a)*q;
  const STY=PAL.map(P=>P.map(c=>Array.from({length:9},(_,k)=>`rgba(${c[0]},${c[1]},${c[2]},${k/8})`)));
  const fs=(pi,i,a)=>STY[pi][Math.max(0,Math.min(5,i))][Math.max(0,Math.min(8,Math.round(a*8)))];
  class DualGarudaVfx {
    constructor(skill='spin', seed=5, opts={}){ this.skill=skill; this.seed=seed; this.loop=!!opts.loop; this.running=false; this.shake={x:0,y:0}; this.offset={x:0,y:0}; this.spriteAlpha=1; this.onHit=opts.onHit||null; this.garudaImg=opts.garudaImg||null;
      this.W=opts.w||W0; this.H=opts.h||H0; this.tilePx=opts.tilePx||32; this.reach=opts.reach||6*this.tilePx; this.hostScreenFx=!!opts.hostScreenFx; this.primaryFirst=!!opts.primaryFirst;
      this.screenFx={flash:0,tint:'190,235,255',desat:0,dim:0,skyDim:0}; this.setTargets(opts.targets); this.reset(); }
    setGaruda(img){ this.garudaImg=img||null; }
    setTargets(list){ let L=(list&&list.length?list:[{x:96,y:24}]).filter(t=>t.x>-40&&t.x<=this.reach+8); if(!L.length) L=[{x:Math.min(96,this.reach),y:24}];
      const fwd=L.filter(t=>t.x>=0).sort((a,b)=>a.x-b.x), back=L.filter(t=>t.x<0); const prim=(this.primaryFirst?L[0]:(fwd[0]||back[0])); const rest=L.filter(t=>t!==prim);
      this.prim=prim; this.TX=CX+prim.x; this.TY=FY-prim.y; this.others=rest.map(t=>({x:CX+t.x,y:FY-t.y})); }
    static get DURATION(){ const o={}; for(const k in DUR) o[k]=DUR[k]-SKIP[k]; return o; } static get NAMES(){ return NAME; } static get SIZE(){ return {w:W0,h:H0,cx:CX,sy:SY,cell:CELL}; }
    reset(){ this.r=rng(this.seed); this.t=SKIP[this.skill]||0; this.T0=this.t; this.parts=[]; this.fired={}; this.acc={}; this.flash=0; this.shAmp=0; this.hs=0; this.rings=[]; this.flares=[]; this.cracks=[]; this.hits=[]; this.sl=[]; this._cut=null; this.sweep=null; this.stopAt=null; this._edge=null; }
    start(){ this.reset(); this.running=true; this._pose(); }
    stop(){ if(this.running&&this.stopAt===null) this.stopAt=this.t; }
    get active(){ return this.running; } get duration(){ return this.loop&&this.skill==='spirit'?Infinity:DUR[this.skill]-SKIP[this.skill]; }
    once(k,tt){ if(tt<this.T0&&tt>0){ this.fired[k]=1; return false; } if(this.t>=tt&&!this.fired[k]){ this.fired[k]=1; return true;} return false; }
    rate(k,hz,dt,fn){ this.acc[k]=(this.acc[k]||0)+hz*dt; while(this.acc[k]>=1){ this.acc[k]-=1; fn(); } }
    _T(){ return [{x:this.TX,y:this.TY}].concat(this.others); }
    _all(){ return this._T().map((o,k)=>({o,k})); }
    _near(R){ return this._all().filter(e=>Math.abs(e.o.x-this.TX)<=R); }
    poseKey(){ const t=this.t, s=this.skill;
      if(s==='spin'){ if(t<0.04) return 'DW_A'; if(t<0.75) return ['DW_B','DW_C','DW_BF','DW_CF'][Math.floor(t/0.055)%4]; if(t<0.95) return 'DW_D'; }
      else if(s==='storm'){ if(t<0.05) return 'DW_A'; if(t<0.3) return 'DW_D'; if(t<0.9) return 'DW_B'; }
      else if(s==='tornado'){ if(t<0.07) return 'DW_A'; if(t<0.35) return 'DW_D'; if(t<2.2) return 'DW_B'; }
      else if(s==='gale'){ if(t<0.12) return 'DW_A'; if(t<1.5) return 'DW_B'; if(t<2.0) return 'DW_D'; }
      else if(s==='cut'){ if(t<0.04) return 'DW_A'; if(t<0.4) return 'DW_D'; }
      else if(s==='gust'){ if(t<0.06) return 'DW_A'; if(t<0.9) return 'DW_B'; }
      else if(s==='spirit'){ if(t<0.2) return 'DW_B'; if(t<0.4) return 'DW_C'; }
      return 'IDLE'; }
    _pose(){ const t=this.t, o=this.offset, s=this.skill; o.x=0; o.y=0; this.spriteAlpha=1;
      if(s==='spin'){ if(t>0.04&&t<0.75) o.y=-Math.round(Math.abs(Math.sin(t*10))*2); }
      else if(s==='storm'){ if(t<0.4) o.x=Math.round(5*Math.sin(Math.PI*clamp(t/0.4))); }
      else if(s==='tornado'){ if(t<0.35) o.y=Math.round(2*Math.sin(Math.PI*clamp(t/0.35))); }
      else if(s==='gale'){ if(t<0.12) o.y=Math.round(2*t/0.12); else if(t>1.5&&t<1.75) o.x=Math.round(6*Math.sin(Math.PI*clamp((t-1.5)/0.25))); }
      else if(s==='cut'){ const lg=Math.min(12,Math.max(0,this.TX-CX-24)); if(t<0.08) o.x=Math.round(lg*eo(clamp(t/0.08))); else if(t<0.4) o.x=Math.round(lg); else if(t<0.55) o.x=Math.round(lg*(1-(t-0.4)/0.15)); }
      else if(s==='gust'){ if(t<0.5) o.y=-Math.round(Math.sin(Math.PI*clamp(t/0.3))*2); }
      else if(s==='spirit') o.y=Math.round(Math.sin(t*4)*0.8); }
    hand(){ const m=TIPS[this.poseKey()]||TIPS.IDLE; return [CX-CELL/2+m[0]+this.offset.x, SY+m[1]+this.offset.y]; }
    puff(x,y,vx,vy,r,life,g=-30,k='f',pal=0){ this.parts.push({x,y,vx,vy,r,life,age:0,g,k,pal:mx(this.r,pal)}); }
    burst(x,y,n,sp,r0=3,r1=6,up=0,life=0.6,pal=0){ const R=this.r; for(let i=0;i<n;i++){ const a=R()*6.2832, s=sp*(0.25+R()*0.85); this.puff(x+(R()-.5)*4,y+(R()-.5)*4,Math.cos(a)*s,Math.sin(a)*s*0.85-up,r0+R()*(r1-r0),life*(0.6+R()*0.8),-20,'f',pal); } }
    sparks(x,y,n,sp,up=20,pal=0){ const R=this.r; for(let i=0;i<n;i++){ const a=R()*6.2832, s=sp*(0.3+R()*0.9); this.parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-up,g:200,age:0,life:0.35+R()*0.5,k:'s',r:1,pal:mx(R,pal)}); } }
    debris(x,n=12,sp=130,h=1){ const R=this.r; for(let i=0;i<n;i++) this.parts.push({x:x+(R()-.5)*36,y:FY-2-R()*10,vx:(R()-.5)*sp,vy:-(60+R()*110)*h,g:260,age:0,life:1.0+R()*0.6,k:'d',r:R()<0.3?3:(R()<0.5?2:1),col:(R()*3)|0}); }
    shards(x,y,n,sp){ const R=this.r; for(let i=0;i<n;i++){ const a=R()*6.2832, s=sp*(0.4+R()*0.8); this.parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-30,g:220,age:0,life:0.8+R()*0.5,k:'a',r:R()<0.5?3:2,col:R()<0.5?3:0}); } }
    stars(x,y,n){ for(let i=0;i<n;i++) this.parts.push({x,y,vx:0,vy:0,g:0,age:0,life:1.1,k:'x',r:0,ph:i/n*6.2832}); }
    feathers(x,y,n,sp=60){ const R=this.r; for(let i=0;i<n;i++) this.parts.push({x:x+(R()-.5)*8,y:y+(R()-.5)*8,vx:0,vx0:(R()-.5)*2*sp,vy:-(10+R()*40),g:30,age:0,life:1.0+R()*0.6,k:'e',r:1,ph:R()*6.28,pal:R()<0.15?2:1}); }
    ring(x,y,rad,rad2,sq,life,th=2,pal=0){ this.rings.push({x,y,rad,rad2,sq,life,age:0,th,pal:mx(this.r,pal)}); }
    aura(dt,hz,ox,oy,spd=24,pal=0){ const E=this._edge; if(!E||!E.length) return; const R=this.r; this.rate('aura',hz,dt,()=>{ const e=E[(R()*E.length)|0]; this.puff(CX-CELL/2+ox+e[0]+(R()-.5),SY+oy+e[1],(R()-.5)*8,-(spd*0.5+R()*spd),1.2+R()*1.6,0.45+R()*0.45,-30,'f',pal); }); }
    _hit(i,x,y,power,status){ const e={skill:this.skill,index:i,x:x-CX,y:FY-y,power,status,t:this.t}; this.hits.push(e); if(this.onHit) this.onHit(e); }
    _hitFx(o,j,r=30){ this.sl.push({x:o.x,y:o.y,t0:this.t,ph:[-0.6,0.5,-0.2,0.8,0.1,-0.9][(j|0)%6],r}); }
    _nick(o,k,power){ this.sparks(o.x,o.y,8,120,20,8); this.burst(o.x,o.y,4,60,2,4,6,0.4,8); this.flares.push({x:o.x,y:o.y,life:0.16,age:0,L:14,pal:1,cross:false}); this._hitFx(o,k+this.hits.length); this._hit(k,o.x,o.y,power); }
    _flash(a,hs=0,sh=0){ this.flash=Math.max(this.flash,a); this.hs=Math.max(this.hs,hs); this.shAmp=Math.max(this.shAmp,sh); }
    _crack(x0,dir,len,pal,t0,seed){ const cr=rng(seed||11); const pts=[[x0,FY-1]]; let px=x0, py=FY-1; for(let i=0;i<len/4;i++){ px+=4*dir; py+=(cr()-.5)*1.8; py=Math.max(FY-3,Math.min(FY+3,py)); pts.push([px,py]); } this.cracks.push({pts,t0,pal}); }
    _impact(x,y,big){ this.burst(x,y,big?44:14,big?140:80,2.5,big?7:4.5,big?22:8,0.6,8); this.sparks(x,y,big?32:10,big?210:110,22,8); this.flares.push({x,y,life:big?0.32:0.18,age:0,L:big?40:16,pal:1,cross:!!big}); this.ring(x,y,3,big?52:28,1,0.45,2,1); this.ring(x,FY-2,3,big?80:40,0.3,0.55,3,0); this.debris(x,big?14:5,150); this.burst(x,FY-4,big?18:5,70,3,7,12,0.7,0); this.feathers(x,y,big?6:2); }
    update(dt,sprite){
      if(!this.running) return;
      if(sprite&&!this._edge){ const id=sprite.getContext('2d').getImageData(0,0,64,64).data, A=(x,y)=>(x<0||y<0||x>63||y>63)?0:id[(y*64+x)*4+3]; this._edge=[]; for(let y=0;y<64;y++)for(let x=0;x<64;x++) if(A(x,y)>10&&(A(x-1,y)<10||A(x+1,y)<10||A(x,y-1)<10)) this._edge.push([x,y]); }
      let d=dt; if(this.hs>0){ this.hs-=dt; d=dt*0.05; }
      this.t+=d; const t=this.t; this._pose();
      this.flash=Math.max(0,this.flash-dt/(this.skill==='gale'?0.32:0.22)); this.screenFx.flash=Math.min(1,this.flash); this.screenFx.tint=TINT[this.skill]; this.shAmp*=Math.pow(0.0008,dt); const sa=this.shAmp; this.shake.x=Math.round((this.r()-.5)*2*sa); this.shake.y=Math.round((this.r()-.5)*2*sa);
      for(const p of this.parts){ if(p.pal>=8) p.pal=mx(this.r,p.pal); if(p.k==='e') p.vx=(p.vx0||0)*Math.max(0,1-p.age*1.2)+Math.sin(p.age*7+p.ph)*22; p.age+=d; p.x+=p.vx*d; p.y+=p.vy*d; p.vy+=p.g*d; if((p.k==='d'||p.k==='a')&&p.y>FY-1&&p.vy>0){ p.y=FY-1; p.vy*=-0.38; p.vx*=0.6; } }
      for(const p of this.parts) if(p.k==='b'&&p.boom&&p.age>=p.life){ p.boom=0; this.burst(p.x,p.y,2,50,1.4,3,4,0.3,8); this.sparks(p.x,p.y,2,70,10,8); }
      this.parts=this.parts.filter(p=>p.age<p.life); for(const r of this.rings) r.age+=d; this.rings=this.rings.filter(r=>r.age<r.life); this.flares=this.flares.filter(f=>(f.age+=d)<f.life); this.sl=this.sl.filter(s=>t-s.t0<0.45);
      ({spin:this._uSpin,storm:this._uStorm,tornado:this._uTornado,gale:this._uGale,cut:this._uCut,gust:this._uGust,spirit:this._uSpirit})[this.skill].call(this,dt,d,t);
      for(const p of this.parts) if(p.pal>=8) p.pal=mx(this.r,p.pal);
      const end=this.skill==='spirit'?(this.loop?(this.stopAt!==null&&t>=this.stopAt+0.4):t>=DUR.spirit):t>=DUR[this.skill];
      if(end){ this.running=false; this.offset.x=this.offset.y=0; this.shake.x=this.shake.y=0; this.spriteAlpha=1; }
    }
    // ===== helper =====
    _bz(P0,P1,P2,q){ const u=1-q; return [u*u*P0[0]+2*u*q*P1[0]+q*q*P2[0], u*u*P0[1]+2*u*q*P1[1]+q*q*P2[1]]; }
    _stormPath(i){ const P0=[CX+20,FY-32], P2=[this.TX-6,this.TY+(i?8:-8)]; return [P0,[(P0[0]+P2[0])/2,(P0[1]+P2[1])/2+(i?26:-26)],P2]; }
    // ===== 1 ฟันหมุนวาย =====
    _uSpin(dt,d,t){ const R=this.r, rx=78;
      if(this.once('go',0.03)){ this._flash(0.4,0,5); this.ring(CX,FY-2,4,rx+16,0.3,0.55,3,1); this.ring(CX,FY-2,3,rx*0.6,0.3,0.5,2,0); this.burst(CX,FY-8,24,100,2,5,12,0.5,8); }
      if(t>0.03&&t<0.8){ this.shAmp=Math.max(this.shAmp,2.2); const rr=rx*eo(clamp((t-0.03)/0.18));
        this.rate('dust',110,d,()=>{ const an=R()*6.2832; this.puff(CX+Math.cos(an)*rr,FY-2+Math.sin(an)*8,Math.cos(an)*30,-(8+R()*20),2.2+R()*2.6,0.55,-6,'f',R()<0.5?8:0); });
        this.rate('fe',26,d,()=>{ const an=R()*6.2832; this.parts.push({x:CX+Math.cos(an)*rr*0.8,y:FY-20-R()*30,vx:0,vx0:0,vy:-(6+R()*14),g:0,age:0,life:0.9,k:'e',r:1,ph:R()*6.28,pal:1}); }); }
      this._all().forEach(({o,k})=>{ const dist=Math.abs(o.x-CX); if(dist>rx+14) return; const tt=0.05+0.18*(dist/rx);
        if(this.once('h1_'+k,tt)){ this._impact(o.x,o.y,false); this._flash(0.3,0.03,4); this._hit(k,o.x,o.y,0.5); this._hitFx(o,k); }
        if(this.once('h2_'+k,tt+0.2)){ this._impact(o.x,o.y,false); this._flash(0.3,0.03,4); this._hit(k,o.x,o.y,0.5); this._hitFx(o,k+3); } });
      if(this.once('pop',0.76)){ this.ring(CX,FY-2,4,rx+26,0.3,0.5,3,1); this.burst(CX,FY-30,22,110,2,5,10,0.5,8); this.feathers(CX,FY-30,6,90); } }
    // ===== 2 พายุดาบสองสาย =====
    _uStorm(dt,d,t){ const R=this.r, TX=this.TX, TY=this.TY;
      if(this.once('go',0.03)){ this._flash(0.35,0,4); this.burst(CX+20,FY-32,14,80,2,4,8,0.4,8); this.ring(CX+14,FY-30,2,24,1,0.25,2,1); }
      if(t>0.03&&t<0.22) this.rate('tr',150,d,()=>{ const q=clamp((t-0.03)/0.17), i=R()<0.5?0:1, P=this._stormPath(i), p=this._bz(P[0],P[1],P[2],q); this.puff(p[0]+(R()-.5)*5,p[1]+(R()-.5)*5,(R()-.5)*40,(R()-.5)*40,1.3+R()*1.5,0.3,0,'f',R()<0.5?8:1); });
      [[0.2,0.5],[0.42,0.3],[0.64,0.3],[0.86,0.3],[1.1,0.6]].forEach(([tt,pw],j)=>{ if(this.once('h'+j,tt)){ const big=(j===0||j===4); this._near(60).forEach(e=>{ if(big||e.k===0&&j===1) this._impact(e.o.x,e.o.y,big&&e.k===0); else { this.sparks(e.o.x,e.o.y,8,120,20,8); this.flares.push({x:e.o.x,y:e.o.y,life:0.16,age:0,L:14,pal:1,cross:false}); } this._hit(e.k,e.o.x,e.o.y,pw); this._hitFx(e.o,j+e.k,26); });
          this._flash(big?(j===0?1.0:1.3):0.35,big?0.1:0.03,big?(j===0?9:12):5); if(j===0){ this.ring(TX,FY-2,4,84,0.3,0.6,3,1); this.ring(TX,FY-2,4,56,0.3,0.7,2,0); this._crack(TX,1,50,0,t,41); this._crack(TX,-1,44,0,t,42); }
          if(j===4){ this.ring(TX,FY-2,4,100,0.3,0.7,3,1); this.ring(TX,TY,4,70,1,0.5,2,0); this.sparks(TX,TY,40,230,40,8); for(let i=0;i<18;i++){ const a=i/18*6.2832, sp=260+R()*80; this.parts.push({x:TX,y:TY,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp*0.5,g:0,age:0,life:0.28,k:'b',r:10+R()*6,pal:0,boom:1}); } this.feathers(TX,TY,10,110); } } });
      if(t>0.2&&t<1.15){ this.shAmp=Math.max(this.shAmp,2.4); const Rc=50;
        this.rate('cd',34,d,()=>{ const an=R()*6.2832, r=Rc*(0.4+R()*0.6); this.puff(TX+Math.cos(an)*r,TY+Math.sin(an)*r*0.3+(R()-.5)*8,-Math.sin(an)*50,-(20+R()*50),1.2+R()*1.6,0.5,-10,'f',R()<0.5?8:0); });
        this.rate('gd',14,d,()=>{ this.puff(TX+(R()-.5)*Rc*1.6,FY-3,(R()-.5)*30,-(8+R()*22),2.4+R()*3,0.6,-6,'f',R()<0.5?8:0); }); } }
    // ===== 3 ทอร์นาโดดาบคู่ =====
    _uTornado(dt,d,t){ const R=this.r, TX=this.TX, H=FY+6;
      if(this.once('go',0.05)){ this._flash(0.45,0.02,5); this.ring(TX,FY-2,3,60,0.3,0.5,2,1); this.ring(CX+16,FY-2,2,34,0.3,0.4,2,0); this.burst(CX+22,FY-6,14,80,2,4,8,0.4,8); }
      if(this.once('grow',0.1)){ this.ring(TX,FY-2,4,48,0.3,0.7,3,0); this._crack(TX,1,36,0,t,81); this._crack(TX,-1,32,0,t,82); }
      if(t>0.1&&t<2.3){ this.shAmp=Math.max(this.shAmp,1.6);
        const hg=H*eo(clamp((t-0.1)/0.4))*(t>2.05?1-ei(clamp((t-2.05)/0.3)):1), grow=t>2.05?1+0.3*clamp((t-2.05)/0.3):1;
        if(hg>6){ this.rate('db',80,d,()=>{ const u=R()*(hg/H), y=FY-u*H, r=(5+36*Math.pow(u,0.85))*grow, an=R()*6.2832; this.puff(TX+Math.cos(an)*r,y,-Math.sin(an)*36,-(20+R()*40),1.6+R()*2,0.5,-10,'f',R()<0.5?8:0); });
          this.rate('ch',16,d,()=>{ this.parts.push({x:TX+(R()-.5)*20,y:FY-4,vx:(R()-.5)*60,vy:-(90+R()*90),g:240,age:0,life:1.0,k:'d',r:R()<0.4?2:1,col:(R()*3)|0}); });
          this.rate('fe',18,d,()=>{ this.parts.push({x:TX+(R()-.5)*40,y:FY-10-R()*60,vx:0,vx0:(R()-.5)*60,vy:-(10+R()*40),g:0,age:0,life:0.9,k:'e',r:1,ph:R()*6.28,pal:R()<0.15?2:1}); }); } }
      [0.55,0.85,1.15,1.45,1.75].forEach((tt,j)=>{ if(this.once('h'+j,tt)){ this._near(58).forEach(e=>{ this._impact(e.o.x,e.o.y,false); this._hit(e.k,e.o.x,e.o.y,0.4); this._hitFx(e.o,j*2+e.k,34); }); this._flash(0.35,0.03,5); } });
      if(this.once('fin',2.05)){ const x=TX, y=this.TY; this._flash(1.4,0.1,12); this._impact(x,y,true); this.ring(x,FY-2,4,this.reach*0.7,0.3,0.8,3,1); this.ring(x,FY-2,4,100,0.3,0.7,3,0); this.ring(x,y,4,80,1,0.5,2,0); this.burst(x,y,60,200,3,8,30,0.9,8); this.sparks(x,y,44,240,50,8); this.debris(x,30,240,1.4);
        for(let i=0;i<22;i++){ const a=i/22*6.2832, sp=260+R()*100; this.parts.push({x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp*0.5-40,g:0,age:0,life:0.3,k:'b',r:10+R()*6,pal:R()<0.2?2:0,boom:1}); }
        for(const [dir,len,s] of [[1,this.reach*0.6,83],[-1,90,84],[1,60,85]]) this._crack(x,dir,len,0,t,s);
        this._near(70).forEach(e=>{ if(e.k!==0) this._impact(e.o.x,e.o.y,false); this._hit(e.k,e.o.x,e.o.y,e.k===0?0.8:0.6); this._hitFx(e.o,e.k+5,36); }); } }
    // ===== 4 วายุสังหารหมื่นดาบ =====
    _wingTips(sc,fl){ const out=[], bx=CX-6, by=FY-40, N=9;
      for(const side of [-1,1]){ for(let k=0;k<N;k++){ const f=k/(N-1), thL=lerp(-1.85,-3.0,f)+fl, an=side<0?thL:-Math.PI-thL, len=(32+24*f+3*Math.sin(f*9))*sc, rx=bx+side*(4+22*f)*sc, ry=by-30*f*sc;
          out.push({x0:rx,y0:ry,x1:rx+Math.cos(an)*len,y1:ry+Math.sin(an)*len,an,side,k,len}); } } return out; }
    _launchPt(){ const R=this.r; if(this.garudaImg) return [CX-8+(R()-.5)*140,FY-60-R()*50]; const T=this._wingTips(1,Math.sin(this.t*7)*0.12), e=T[(R()*T.length)|0]; return [e.x1,e.y1]; }
    _volley(n){ const R=this.r, T=this._T(); for(let i=0;i<n;i++){ const p=this._launchPt(), tg=R()<0.6?T[(R()*T.length)|0]:{x:CX+10+R()*this.reach,y:FY-4-R()*40}, dx=tg.x+(R()-.5)*14-p[0], dy=tg.y+(R()-.5)*14-p[1], L=Math.hypot(dx,dy)||1, sp=480+R()*160;
        this.parts.push({x:p[0],y:p[1],vx:dx/L*sp,vy:dy/L*sp,g:0,age:0,life:L/sp,k:'b',r:10+R()*8,pal:R()<0.25?2:0,boom:1}); } }
    _uGale(dt,d,t){ const R=this.r;
      if(this.once('go',0.02)){ this._flash(0.6,0,6); this.ring(CX,FY-2,4,50,0.3,0.6,3,1); this.ring(CX-6,FY-40,3,44,1,0.4,2,0); this.burst(CX-6,FY-40,26,110,2,5,10,0.5,8); }
      if(t<1.5) this.shAmp=Math.max(this.shAmp,clamp(t/0.5)*2);
      if(t>0.1&&t<1.7) this.rate('ft',50,d,()=>{ const p=this._launchPt(); this.parts.push({x:p[0],y:p[1],vx:0,vx0:(R()-.5)*30,vy:-(6+R()*16),g:0,age:0,life:1.0,k:'e',r:1,ph:R()*6.28,pal:R()<0.2?2:1}); });
      [0.5,0.7,0.9,1.1,1.3].forEach((tt,j)=>{ if(this.once('v'+j,tt)) this._volley(26); });
      if(t>0.55&&t<1.5) this.rate('rain',60,d,()=>{ const dx=CX+R()*(this.reach+30), dy=FY-6-R()*28, spd=420+R()*160, vx=spd*0.35, vy=spd*0.94, life=(dy+8)/vy; this.parts.push({x:dx-vx*life,y:-8,vx,vy,g:0,age:0,life,k:'b',r:9+R()*7,pal:R()<0.25?2:0,boom:1}); });
      [0.7,0.9,1.1,1.3].forEach((tt,j)=>{ if(this.once('w'+j,tt)){ this._all().forEach(e=>this._nick(e.o,e.k,0.25)); this._flash(0.25,0.02,4); } });
      if(this.once('fin',1.55)){ this.sweep={t0:t}; this._flash(1.5,0.16,18); this.ring(CX,FY-2,4,this.reach+40,0.3,0.9,3,1); this.ring(CX,FY-2,4,this.reach*0.7,0.3,0.8,3,0); this.ring(CX,FY-2,4,110,0.3,0.6,3,1);
        this.debris(CX+60,30,260,1.4); this.sparks(CX+30,FY-20,50,260,60,8); this.burst(CX+40,FY-30,60,220,3,8,20,0.9,8);
        for(const [dir,len,pal,s] of [[1,this.reach+20,0,91],[-1,100,0,92],[1,this.reach*0.6,1,93],[1,110,0,94]]) this._crack(CX,dir,len,pal,t,s); }
      if(this.once('finh',1.6)){ this._all().forEach(e=>{ this._impact(e.o.x,e.o.y,e.k===0); this._hit(e.k,e.o.x,e.o.y,e.k===0?1:0.8); this._hitFx(e.o,e.k+2,38); }); }
      if(t>1.65&&t<3.0) this.rate('fl',40,d,()=>{ this.parts.push({x:CX+(R()-.3)*(this.reach+50),y:-6,vx:0,vx0:(R()-.5)*30,vy:20+R()*30,g:0,age:0,life:2.0,k:'e',r:1,ph:R()*6.28,pal:R()<0.2?2:1}); });
      if(t>1.6&&t<2.6) this.rate('mist',36,d,()=>this.puff(CX+10+R()*(this.reach+20),FY-3-R()*8,(R()-.3)*30,-(8+R()*20),2.8+R()*3,0.8,-6,'f',R()<0.5?8:0)); }
    // ===== 5 ฟันลมเฉียบ =====
    _uCut(dt,d,t){ const R=this.r, TX=this.TX, TY=this.TY;
      if(this.once('go',0.02)){ this._flash(0.3,0,3); }
      if(t>0.03&&t<0.14) this.rate('wl',120,d,()=>{ const y=FY-34-(R()-.5)*30; this.parts.push({x:CX+14+R()*20,y,vx:560,vy:(TY-y)*0.5,g:0,age:0,life:0.25,k:'w',r:22+R()*24,pal:R()<0.5?0:1,s:1}); });
      if(this.once('hit',0.1)){ const x=TX,y=TY; this._impact(x,y,false); this._flash(0.9,0.06,6); this._hit(0,x,y,0.8); this._cut={t0:t}; this.flares.push({x,y,life:0.22,age:0,L:26,pal:1,cross:true}); this.sparks(x,y,26,200,30,8); this.feathers(x,y,6,90); this._crack(x,1,28,0,t,101); this._crack(x,-1,22,0,t,102); this.ring(x,y,3,40,1,0.3,2,1); }
      if(t>0.1&&t<0.5) this.rate('tl',60,d,()=>this.puff(TX+(R()-.5)*40,TY+(R()-.5)*28,(R()-.5)*30,-(10+R()*20),1.2+R()*1.4,0.4,-10,'f',8)); }
    // ===== 6 ลมกรรโชก =====
    _uGust(dt,d,t){ const R=this.r;
      if(this.once('go',0.02)){ this._flash(0.5,0,6); this.ring(CX,FY-2,4,this.reach+30,0.3,0.8,3,1); this.ring(CX,FY-2,4,this.reach*0.6,0.3,0.7,2,0); this.ring(CX,FY-32,4,60,1,0.4,2,1); this.feathers(CX,FY-34,14,200); this.burst(CX,FY-30,26,120,2,5,6,0.5,8); }
      if(this.once('r2',0.2)){ this.ring(CX,FY-2,4,this.reach+30,0.3,0.7,2,0); this.ring(CX,FY-34,4,80,1,0.5,2,0); }
      if(t>0.02&&t<0.9){ this.shAmp=Math.max(this.shAmp,2.5);
        this.rate('wl',80,d,()=>{ const s=R()<0.55?1:-1, y=FY-4-R()*74; this.parts.push({x:CX+s*(8+R()*20),y,vx:s*(260+R()*180),vy:(R()-.5)*8,g:0,age:0,life:0.55,k:'w',r:18+R()*34,pal:R()<0.5?0:1,s}); });
        this.rate('dust',70,d,()=>{ const s=R()<0.5?1:-1; this.puff(CX+s*(10+R()*30),FY-3-R()*6,s*(160+R()*140),-(4+R()*20),2.4+R()*3,0.6,-6,'f',R()<0.5?8:0); }); }
      if(this.once('hit',0.18)){ this._flash(0.5,0.04,6); this._all().forEach(e=>{ const o=e.o; this._impact(o.x,o.y,false); this._hit(e.k,o.x,o.y,0.4,'stun'); this.stars(o.x,o.y-30,4); this._hitFx(o,e.k,28); }); } }
    // ===== 7 จิตวายุพัด (บัฟ) =====
    _uSpirit(dt,d,t){ const R=this.r, q=clamp(t/0.4)*(this.stopAt!==null?clamp(1-(t-this.stopAt)/0.4):1);
      this.aura(d,120*q,this.offset.x,this.offset.y,46,8);
      this.rate('wl',16*q,d,()=>{ this.parts.push({x:CX-18-R()*14,y:FY-8-R()*66,vx:-(180+R()*120),vy:0,g:0,age:0,life:0.45,k:'w',r:16+R()*18,pal:R()<0.5?0:1,s:-1}); });
      this.rate('fe',12*q,d,()=>{ const a=R()*6.2832, rr=16+R()*14; this.parts.push({x:CX+Math.cos(a)*rr,y:FY-10-R()*50,vx:0,vx0:(R()-.5)*20,vy:-(10+R()*16),g:0,age:0,life:1.0,k:'e',r:1,ph:R()*6.28,pal:R()<0.15?2:1}); });
      const cyc=Math.floor(t/1.2); if(cyc>=0&&this.once('st'+cyc,cyc*1.2+0.01)&&q>0.4){ this.ring(CX,FY-2,4,60,0.3,0.7,3,1); this.ring(CX,FY-2,3,40,0.3,0.55,2,0); this.burst(CX,FY-4,16,70,2,5,14,0.6,8); this.feathers(CX,FY-30,6,70); this.shAmp=Math.max(this.shAmp,1.5); this._flash(0.15,0,0); } }
    // ===== วาด =====
    _px(ctx,x,y,pi,i,a){ ctx.fillStyle=fs(pi,i,a); ctx.fillRect(Math.round(x),Math.round(y),1,1); }
    _disc(ctx,x,y,r,q,a,pi){ x=Math.round(x); y=Math.round(y); const Rr=Math.ceil(r); for(let dy=-Rr;dy<=Rr;dy++)for(let dx=-Rr;dx<=Rr;dx++){ const dd=Math.sqrt(dx*dx+dy*dy); if(dd>r) continue; const tt=clamp(q*0.9+dd/r*0.5); ctx.fillStyle=fs(pi,1+((tt*4.4)|0),a); ctx.fillRect(x+dx,y+dy,1,1); } }
    _line(ctx,x0,y0,x1,y1,pi,i,a){ const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0))|0; for(let k=0;k<=n;k++){ const q=n?k/n:0; this._px(ctx,x0+(x1-x0)*q,y0+(y1-y0)*q,pi,i,a); } }
    _glow(ctx,x,y,r,a,pi){ const P=PAL[pi], g=ctx.createRadialGradient(x,y,0,x,y,r); g.addColorStop(0,`rgba(${P[1][0]},${P[1][1]},${P[1][2]},${a})`); g.addColorStop(0.5,`rgba(${P[3][0]},${P[3][1]},${P[3][2]},${a*0.45})`); g.addColorStop(1,`rgba(${P[4][0]},${P[4][1]},${P[4][2]},0)`); ctx.fillStyle=g; ctx.fillRect(x-r,y-r,r*2,r*2); }
    _ghost(ctx,sprite,dx,dy,al,col){ if(!sprite||al<=0.01) return; if(!this._tint){ this._tint=document.createElement('canvas'); this._tint.width=this._tint.height=64; } const tc=this._tint.getContext('2d'); tc.globalCompositeOperation='source-over'; tc.clearRect(0,0,64,64); tc.drawImage(sprite,0,0); tc.globalCompositeOperation='source-in'; tc.fillStyle=col; tc.fillRect(0,0,64,64);
      ctx.save(); ctx.globalAlpha=al; ctx.drawImage(this._tint,Math.round(CX-CELL/2+dx),Math.round(SY+dy)); ctx.restore(); }
    _dark(ctx,a,rgb='10,26,64'){ if(a<=0) return; if(this.hostScreenFx){ this.screenFx.skyDim=Math.max(this.screenFx.skyDim,a); } else { ctx.fillStyle=`rgba(${rgb},${a})`; ctx.fillRect(-8,-8,this.W+16,FY+8); } }
    // วงลม: ดาวหางโค้งวิ่งรอบวงรี · half −1 = ครึ่งหลัง(วาดหลังตัวละคร) · 1 = ครึ่งหน้า · 0 = ทั้งหมด
    _wring(ctx,cx,cy,rx,ry,spin,a,pi,comets=3,tail=0.5,half=0){ if(a<=0.01||rx<1) return; const N=Math.max(28,Math.round((rx+ry)*3));
      for(let i=0;i<N;i++){ const an=i/N*6.2832, s=Math.sin(an); if(half===-1&&s>=0) continue; if(half===1&&s<0) continue; let ph=((spin-an)/6.2832*comets)%1; if(ph<0) ph+=1; if(ph>tail) continue;
        const b=1-ph/tail, dep=s<0?0.55:1, idx=b>0.8?0:(b>0.55?1:(b>0.3?2:3)), hd=b>0.88, x=cx+Math.cos(an)*rx, y=cy+s*ry;
        this._px(ctx,x,y,hd?1:pi,hd?0:idx,a*dep*(0.35+0.65*b)); this._px(ctx,x,y+1,pi,Math.min(5,idx+1),a*dep*0.6*(0.35+0.65*b)); } }
    // ดาบ/ใบลม (ขาวกลาง-ฟ้า-น้ำเงินขอบ) ปลายแหลมที่ (x1,y1)
    _bl(ctx,x0,y0,x1,y1,w,a){ const dx=x1-x0, dy=y1-y0, L=Math.hypot(dx,dy)||1, nx=-dy/L, ny=dx/L, n=Math.max(3,L|0);
      for(let i=0;i<=n;i++){ const u=i/n, th=w*Math.pow(Math.sin(Math.PI*(0.1+0.9*u)),0.6)*(1-u*0.25); for(let k=-Math.ceil(th);k<=th;k++){ const kk=Math.abs(k)/(th+0.01), pal=kk<0.3?1:(kk<0.65?0:3), idx=kk<0.3?0:(kk<0.65?1:2); this._px(ctx,x0+dx*u+nx*k,y0+dy*u+ny*k,pal,idx,a*(kk>0.85?0.7:1)); } } }
    // รอยฟันลมโค้ง (เบซิเยร์) เรียวหัว-ท้าย ขาว → ฟ้า → น้ำเงิน
    _wslash(ctx,P0,P1,P2,head,tail,w,a){ if(head<=tail||a<=0.01) return; const len=Math.hypot(P2[0]-P0[0],P2[1]-P0[1])*1.15, n=Math.max(10,(len/1.1)|0), i0=Math.floor(tail*n), i1=Math.floor(head*n);
      for(let i=i0;i<=i1;i++){ const q=i/n, p=this._bz(P0,P1,P2,q), p2=this._bz(P0,P1,P2,Math.min(1,q+0.02)), tx=p2[0]-p[0], ty=p2[1]-p[1], tl=Math.hypot(tx,ty)||1, nx=-ty/tl, ny=tx/tl, age=clamp((q-tail)/Math.max(0.05,head-tail)), th=w*Math.pow(Math.sin(Math.PI*clamp(q)),0.7)*(0.3+0.7*age);
        for(let k=-Math.ceil(th);k<=th;k++){ const kk=Math.abs(k)/(th+0.01), pal=kk<0.28?1:(kk<0.55?0:(kk<0.85?0:3)), idx=kk<0.28?0:(kk<0.55?1:(kk<0.85?3:2)); this._px(ctx,p[0]+nx*k,p[1]+ny*k,pal,idx,a*(0.35+0.65*age)*(kk>0.85?0.7:1)); } } }
    _phImg(ctx,img,cx,bottom,a,sc=1,add=0.12){ if(!img||a<=0.01) return; const w=Math.round(img.width*sc), h=Math.round(img.height*sc), x=Math.round(cx-w/2), y=Math.round(bottom-h); ctx.save(); ctx.imageSmoothingEnabled=false; ctx.globalAlpha=a; ctx.drawImage(img,x,y,w,h); if(add>0){ ctx.globalCompositeOperation='lighter'; ctx.globalAlpha=add*a; ctx.drawImage(img,x,y,w,h); } ctx.restore(); }
    // ปีกครุฑจากขนดาบ 2 ชั้น (fallback เมื่อไม่มี garudaImg) · sc ขนาด · fl มุมกระพือ
    _wing(ctx,sc,a,fl){ if(a<=0.01||sc<=0.02) return; const bx=CX-6, by=FY-40, T=this._wingTips(sc,fl);
      ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,bx-34*sc,by-26*sc,40*sc,0.22*a,0); this._glow(ctx,bx+34*sc,by-26*sc,40*sc,0.22*a,0); ctx.restore();
      for(const e of T){ const dx=e.x1-e.x0, dy=e.y1-e.y0, P1=[e.x0+dx*0.5,e.y0+dy*0.5+0.14*e.len]; this._wslash(ctx,[e.x0,e.y0+4*sc],[P1[0],P1[1]+3*sc],[e.x1-dx*0.1,e.y1-dy*0.1+6*sc],1,0,3.4*sc,a*0.45); }
      for(const e of T){ const dx=e.x1-e.x0, dy=e.y1-e.y0, P1=[e.x0+dx*0.5,e.y0+dy*0.5+0.14*e.len]; this._wslash(ctx,[e.x0,e.y0],P1,[e.x1,e.y1],1,0,3.6*sc,a*0.92); }
      for(const side of [-1,1]){ const L=T.filter(e=>e.side===side); for(let k=0;k<L.length-1;k++) this._line(ctx,L[k].x0,L[k].y0,L[k+1].x0,L[k+1].y0,1,0,a*0.9); this._line(ctx,bx+side*4*sc,by,L[0].x0,L[0].y0,1,1,a*0.7); this._disc(ctx,L[L.length-1].x0,L[L.length-1].y0,2*sc,0.1,a,1); } }
    _wings(ctx,sc,a,fl){ if(this.garudaImg) this._phImg(ctx,this.garudaImg,CX-8,FY+8,a*0.92,sc>=1?1:sc,0.12); else this._wing(ctx,sc,a,fl); }
    // เสาพายุทอร์นาโด: ครึ่งหลัง/หน้า
    _funnel(ctx,half){ const t=this.t, x0=this.TX; if(t<0.1||t>2.4) return; const H=FY+6; let hg=H*eo(clamp((t-0.1)/0.4)), grow=1, a=1; if(t>2.05){ const q=clamp((t-2.05)/0.3); hg*=(1-ei(q)); grow=1+0.3*q; a=1-q; } if(hg<3) return;
      const sp=t*12, top=FY-hg, rr=u=>(5+36*Math.pow(u,0.85))*grow, wob=u=>Math.sin(t*5+u*3)*3*u;
      if(half===1){ for(let y=Math.round(top);y<FY;y++){ const u=(FY-y)/H, r=rr(u), cx=x0+wob(u); ctx.fillStyle=`rgba(60,110,200,${0.16*a})`; ctx.fillRect(Math.round(cx-r),y,Math.round(r*2),1); } }
      for(let s=0;s<4;s++){ let prev=null; for(let y=FY-1;y>=top;y--){ const u=(FY-y)/H, r=rr(u), th=sp+u*8+s*1.5708, c=Math.cos(th), z=Math.sin(th), px=x0+wob(u)+c*r, vis=(half===-1)?(z<0):(z>=0);
          if(vis&&prev){ const dash=((y+Math.floor(sp*9)+s*5)%16+16)%16<10; if(dash){ const pal=z>=0?(s%2?1:0):3, idx=z>=0?(Math.abs(c)>0.8?0:1):2; this._line(ctx,prev[0],prev[1],px,y,pal,idx,a*(z>=0?0.95:0.6)); } } prev=vis?[px,y]:null; } }
      for(let j=0;j<2;j++){ const u=0.32+0.3*j+0.04*Math.sin(t*4+j), r=rr(u), th=sp*1.35+j*Math.PI, z=Math.sin(th), vis=(half===-1)?(z<0):(z>=0); if(!vis||u*H>hg) continue; const y=FY-u*H, px=x0+wob(u)+Math.cos(th)*r, qx=x0+wob(u)+Math.cos(th-0.55)*r; this._bl(ctx,qx,y+2,px,y,3,a*(z<0?0.6:1)); if(half===1){ ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,px,y,14,0.5*a,1); ctx.restore(); } }
      const rt=rr(Math.min(1,hg/H)); this._wring(ctx,x0+wob(1),top+3,rt*1.05,rt*0.3,-sp*0.6,a*0.9,0,3,0.5,half); this._wring(ctx,x0,FY-3,22*grow,6,sp*0.9,a*0.9,1,3,0.55,half);
      if(half===1){ ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,x0,FY-30,46,0.18*a,0); ctx.restore(); } }
    // พายุดาบรอบเป้า (storm)
    _cyclone(ctx,half){ const t=this.t, e=t<1.1?1:clamp(1-(t-1.1)/0.25), Rc=54*eo(clamp((t-0.2)/0.2))*e; if(Rc<2) return; const x=this.TX, y=this.TY-4, sp=(t-0.2)*15, a=clamp((t-0.2)/0.08)*e;
      [[0.45,0],[0.72,1],[1,0]].forEach(([f,pal],i)=>{ this._wring(ctx,x,y+(i-1)*10,Rc*f,Rc*f*0.3,sp*(1+i*0.2),a*0.9,pal,3,0.55,half); });
      for(let st=0;st<2;st++) for(let j=0;j<7;j++){ const rj=Rc*(0.3+0.7*j/6), A=sp*(1.5-0.1*j)+j*0.9+st*Math.PI, s=Math.sin(A); if((half===-1&&s>=0)||(half===1&&s<0)) continue; const yy=y+Math.sin(sp*0.7+j+st)*6-(j-3)*4, px=x+Math.cos(A)*rj, py=yy+s*rj*0.3, qx=x+Math.cos(A-0.7)*rj, qy=yy+Math.sin(A-0.7)*rj*0.3; this._bl(ctx,qx,qy,px,py,2.8,a*(s<0?0.55:1)); }
      if(half===1){ ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,x,y,Rc*0.8,0.22*a,0); ctx.restore(); } }
    // วงลมหมุนรอบตัว (spin)
    _spinRings(ctx,half){ const t=this.t, rx=78, e=eo(clamp((t-0.03)/0.18)), fade=clamp((0.82-t)/0.15); if(e<=0||fade<=0) return; const sp=clamp((t-0.03)/0.7)*6.2832*3, cy=FY-34;
      [[-24,0.78,0],[0,1,1],[24,0.78,0]].forEach(([dy,sc,pal],i)=>{ this._wring(ctx,CX,cy+dy,rx*sc*e,rx*sc*e*0.3,sp*(1+i*0.15),fade*(i===1?1:0.75),pal,3,0.5,half); });
      for(let j=0;j<2;j++){ const A=sp+j*Math.PI, s=Math.sin(A); if((half===-1&&s>=0)||(half===1&&s<0)) continue; const r=rx*e, hx=CX+Math.cos(A)*r, hy=cy+s*r*0.3, tx=CX+Math.cos(A-0.32)*r, ty=cy+Math.sin(A-0.32)*r*0.3; this._bl(ctx,tx,ty,hx,hy,3,fade*(s<0?0.6:1)); if(half!==-1){ ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,hx,hy,16,0.5*fade,1); ctx.restore(); } } }
    // เกลียวลมรอบตัว (spirit)
    _helix(ctx,half,q){ const t=this.t, ox=CX+this.offset.x;
      for(let s=0;s<2;s++){ let prev=null; for(let y=FY-4;y>=FY-64;y--){ const u=(FY-4-y)/60, th=t*5-u*8+s*Math.PI, c=Math.cos(th), z=Math.sin(th), r=20+4*Math.sin(u*6+t*2), px=ox+c*r, vis=half===-1?z<0:z>=0;
          if(vis&&prev){ const dash=((y+(t*30|0)+s*7)%14+14)%14<9; if(dash) this._line(ctx,prev[0],prev[1],px,y,z>=0?1:0,z>=0?0:2,q*(z>=0?0.9:0.5)*(1-u*0.5)); } prev=vis?[px,y]:null; } } }
    drawBack(ctx,sprite){
      if(!this.running) return; const t=this.t, sk=this.skill; this.screenFx.desat=0; this.screenFx.dim=0; this.screenFx.skyDim=0;
      if(sk==='gale') this._dark(ctx,0.55*clamp(t/0.2)*clamp((3.1-t)/0.5),'8,20,58');
      else if(sk==='tornado') this._dark(ctx,0.18*clamp(t/0.2)*clamp((2.4-t)/0.4),'10,26,64');
      else if(sk==='spin'||sk==='storm'||sk==='gust'||sk==='cut') this._dark(ctx,0.12*clamp(t/0.08)*clamp((0.9-t)/0.3),'14,30,70');
      for(const c of this.cracks){ const age=t-c.t0; if(age<0) continue; const grow=clamp(age/0.3), cool=clamp(age/1.8), n=Math.max(1,(c.pts.length*grow)|0);
        for(let i=0;i<n-1;i++){ const a=c.pts[i],b=c.pts[i+1]; this._line(ctx,a[0],a[1]+1,b[0],b[1]+1,3,4,(1-cool*0.5)*0.9); this._line(ctx,a[0],a[1],b[0],b[1],c.pal,cool<0.25?0:(cool<0.6?1:3),1-cool*0.7); } }
      if(sk==='spin') this._spinRings(ctx,-1);
      if(sk==='storm') this._cyclone(ctx,-1);
      if(sk==='tornado') this._funnel(ctx,-1);
      if(sk==='gale'){ const sc=eo(clamp(t/0.35)), a=clamp(t/0.2)*(t<1.9?1:clamp(1-(t-1.9)/0.4)); this._wings(ctx,sc,a,Math.sin(t*7)*0.12*(t<1.9?1:0));
        const q=clamp(t/0.3)*clamp((1.8-t)/0.3); if(q>0){ this._wring(ctx,CX-6,FY-2,34*q+3,10,t*1.6,0.85*q,0,3,0.5,0); this._wring(ctx,CX-6,FY-2,20*q+2,6,-t*2.2,0.85*q,1,3,0.5,0); } }
      if(sk==='spirit'){ const q=clamp(t/0.4)*(this.stopAt!==null?clamp(1-(t-this.stopAt)/0.4):1), pu=0.5+0.5*Math.sin(t*4);
        if(q>0.01){ this._wings(ctx,this.garudaImg?0.8:0.55,q*(0.3+0.12*pu)*(this.garudaImg?1.35:1),Math.sin(t*3)*0.1);
          this._helix(ctx,-1,q); this._wring(ctx,CX,FY-2,28*q+3,9,t*1.5,0.9*q,0,3,0.5,-1); this._wring(ctx,CX,FY-2,17*q+2,5,t*2.3,0.9*q,1,3,0.5,-1);
          ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,CX,FY-26,36,0.28*q*(0.7+0.3*pu),0); ctx.restore();
          const ox=this.offset.x, oy=this.offset.y; for(let k=1;k<=3;k++) this._ghost(ctx,sprite,ox-k*5,oy,q*0.24*(1-k/4)*(0.7+0.3*pu),'rgb(150,225,255)');
          for(const [dx,dy] of [[-1,0],[1,0],[0,-1]]) this._ghost(ctx,sprite,ox+dx,oy+dy,q*(0.3+0.2*pu),'rgb(120,205,255)'); this._ghost(ctx,sprite,ox,oy-1,q*0.2*pu,'rgb(240,252,255)'); } } }
    draw(ctx,sprite){
      if(!this.running) return; const t=this.t, sk=this.skill;
      for(const rg of this.rings){ if(rg.age<0) continue; const q=rg.age/rg.life, rad=rg.rad+(rg.rad2-rg.rad)*eo(q), a=(1-q)*clamp(q*7); for(let th=0;th<rg.th;th++){ const rr=rad-th, n=Math.max(24,Math.round(rr*2.4)); for(let i=0;i<n;i++){ const an=i/n*6.2832; this._px(ctx,rg.x+Math.cos(an)*rr,rg.y+Math.sin(an)*rr*rg.sq,rg.pal,th===0?(q<0.4?0:1):(q<0.5?3:4),a*(th===0?1:0.8)); } } }
      if(sk==='storm'){
        for(let i=0;i<2;i++){ const P=this._stormPath(i), t0=0.03+i*0.02; if(t>t0&&t<t0+0.5){ const head=clamp((t-t0)/0.17), tail=clamp((t-t0-0.08)/0.25), a=clamp(1-(t-t0-0.2)/0.25); this._wslash(ctx,P[0],P[1],P[2],head,tail,5,a);
            if(head<1){ const p=this._bz(P[0],P[1],P[2],head); ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,p[0],p[1],13,0.6,1); ctx.restore(); } } }
      }
      if(sk==='tornado') this._funnel(ctx,1);
      if(sk==='cut'&&this._cut){ const age=t-this._cut.t0, x=this.TX, y=this.TY, a=clamp(1-(age-0.12)/0.3); if(a>0){ this._wslash(ctx,[x-40,y+22],[x+30,y-6],[x+104,y-38],clamp(age/0.06),clamp((age-0.05)/0.22),5,a);
          const q=eo(clamp(age/0.05)); for(let k=-1;k<=1;k++) this._line(ctx,x-44,y+24+k,x-44+152*q,y+24-64*q+k,k?0:1,k?2:0,a*(k?0.5:0.9)); ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,x,y,30*(1-age*0.8),0.55*a,1); ctx.restore(); } }
      if(sk==='gust'){ for(let j=0;j<5;j++){ const yj=FY-16-j*14, t0=0.04+j*0.03, head=clamp((t-t0)/0.3), tail=clamp((t-t0-0.1)/0.4), a=clamp(1-(t-0.4)/0.4); if(a<=0||head<=tail) continue;
          this._wslash(ctx,[CX+10,yj],[CX+this.reach*0.5,yj+(j%2?-14:12)],[CX+this.reach+36,yj+(j%2?-4:6)],head,tail,2.4,a); this._wslash(ctx,[CX-10,yj],[CX-30,yj+(j%2?6:-6)],[CX-62,yj],head,tail,1.8,a*0.8); }
        const rg=clamp(1-(t-0.8)/0.2); if(rg>0&&t>0.02){ this._wring(ctx,CX,FY-34,34,10,t*7,0.9*rg,1,3,0.5,0); this._wring(ctx,CX,FY-20,24,7,-t*5+1,0.8*rg,0,3,0.5,0); } }
      if(sk==='gale'){ const age=t-1.55;
        if(this.sweep&&age>0&&age<1.0){ const hd=clamp(age/0.12), tl=clamp((age-0.1)/0.35), a=clamp(1-(age-0.25)/0.45), x1=CX+this.reach+40;
          this._wslash(ctx,[CX-56,FY-26],[CX+this.reach*0.55,FY-86],[x1,FY-16],hd,tl,12,a); this._wslash(ctx,[CX-56,FY-10],[CX+this.reach*0.5,FY-30],[x1,FY-6],clamp(hd*1.05),clamp(tl*0.9),7,a*0.9);
          ctx.save(); ctx.globalCompositeOperation='lighter'; if(hd<1){ const hp=this._bz([CX-56,FY-26],[CX+this.reach*0.55,FY-86],[x1,FY-16],hd); this._glow(ctx,hp[0],hp[1],20,0.5*a,1); } ctx.restore();
          const q=clamp(age/0.35), rr=lerp(12,this.reach+34,eo(q)), ba=clamp(1-(age-0.25)/0.5); if(ba>0){ for(let k=0;k<24;k++){ const an=k/24*6.2832+age*2, c=Math.cos(an), s=Math.sin(an), r0=Math.max(2,rr-14); this._bl(ctx,CX+c*r0,FY-6+s*r0*0.28,CX+c*rr,FY-6+s*rr*0.28,1.6,ba*(s<0?0.6:1)); } } } }
      for(const s of this.sl){ const age=t-s.t0; if(age<0||age>0.4) continue; const c=Math.cos(s.ph), sn=Math.sin(s.ph), r=s.r||32; this._wslash(ctx,[s.x-c*r,s.y-sn*r],[s.x-sn*5,s.y+c*5],[s.x+c*r,s.y+sn*r],clamp(age/0.07),clamp((age-0.07)/0.25),4,clamp(1-(age-0.14)/0.26)); }
      if(sk==='spirit'){ const q=clamp(t/0.4)*(this.stopAt!==null?clamp(1-(t-this.stopAt)/0.4):1); if(q>0.01){ this._helix(ctx,1,q); this._wring(ctx,CX,FY-2,28*q+3,9,t*1.5,0.9*q,0,3,0.5,1); this._wring(ctx,CX,FY-2,17*q+2,5,t*2.3,0.9*q,1,3,0.5,1); } }
      for(const f of this.flares){ const q=f.age/f.life, L=f.L*(0.4+q*0.9), a=(1-q); for(let k=0;k<8;k++){ const an=k*0.7854, len=L*(k%2?0.5:1); for(let s=2;s<len;s++){ this._px(ctx,f.x+Math.cos(an)*s,f.y+Math.sin(an)*s*0.9,f.pal,s<len*0.5?0:1,a*(1-s/len)); } }
        if(f.cross){ this._line(ctx,f.x-L*1.7,f.y,f.x+L*1.7,f.y,f.pal,0,a); this._line(ctx,f.x,f.y-L*1.1,f.x,f.y+L*1.1,f.pal,0,a); } }
      ctx.save(); ctx.globalCompositeOperation='lighter';
      const nf=this.parts.reduce((n,p)=>n+(p.k==='f'),0), df=Math.min(1,150/Math.max(1,nf)); for(const p of this.parts){ if(p.k!=='f') continue; const q=p.age/p.life; this._disc(ctx,p.x,p.y,Math.max(0.6,p.r*Math.pow(1-q,0.6)),q,Math.min(1,(1-q)*1.5)*0.62*df,p.pal||0); }
      ctx.restore();
      for(const p of this.parts){ const q=p.age/p.life;
        if(p.k==='s'){ this._px(ctx,p.x,p.y,p.pal||0,q<0.4?0:(q<0.7?1:2),1-q); this._px(ctx,p.x-p.vx*0.02,p.y-p.vy*0.02,p.pal||0,2,0.7*(1-q)); }
        else if(p.k==='d'){ const cc=DCOL[p.col||0]; ctx.fillStyle=`rgba(${cc},${1-q*0.6})`; ctx.fillRect(Math.round(p.x),Math.round(p.y),p.r,p.r); }
        else if(p.k==='a'){ const cc=p.col===3?'255,255,255':'120,210,255'; ctx.fillStyle=`rgba(${cc},${1-q*0.7})`; ctx.fillRect(Math.round(p.x),Math.round(p.y),p.r,p.r); this._px(ctx,p.x+1,p.y-1,1,0,(1-q)*0.8); }
        else if(p.k==='x'){ const an=p.ph+p.age*8, x=p.x+Math.cos(an)*12, y=p.y+Math.sin(an)*3.5, z=Math.sin(an)>0?1:0.6, a=Math.min(1,(1-q)*3)*z; this._px(ctx,x,y,2,0,a); for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) this._px(ctx,x+dx,y+dy,2,2,a*0.8); this._px(ctx,x+2,y,2,3,a*0.5); this._px(ctx,x-2,y,2,3,a*0.5); }
        else if(p.k==='e'){ const a=Math.min(1,(1-q)*2)*(q<0.1?q*10:1), pp=p.pal||1; this._px(ctx,p.x,p.y,pp,0,a); this._px(ctx,p.x+1,p.y+1,pp,1,a*0.85); this._px(ctx,p.x-1,p.y-1,0,2,a*0.7); this._px(ctx,p.x+2,p.y+2,0,3,a*0.5); }
        else if(p.k==='b'){ const sp=Math.hypot(p.vx,p.vy)||1, ux=p.vx/sp, uy=p.vy/sp, L=p.r, a=Math.min(1,(1-q)*3+0.3); for(let i=0;i<=L;i++){ const f=i/L, x=p.x-ux*i, y=p.y-uy*i; this._px(ctx,x,y,f<0.25?1:(p.pal||0),f<0.25?0:(f<0.6?1:3),a*(1-f*0.6)); } this._px(ctx,p.x-ux*2+uy,p.y-uy*2-ux,0,2,a*0.6); this._px(ctx,p.x-ux*2-uy,p.y-uy*2+ux,0,2,a*0.6); }
        else if(p.k==='w'){ const L=p.r, s=p.s||1, a=Math.min(1,(1-q)*2.5)*Math.min(1,p.age*20); for(let i=0;i<L;i++){ const f=i/L; this._px(ctx,p.x-s*i,p.y,f<0.2?1:(p.pal||0),f<0.2?0:(f<0.6?1:3),a*(1-f)); } } }
      if(sk==='spin') this._spinRings(ctx,1);
      if(sk==='storm') this._cyclone(ctx,1);
      if(this.flash>0&&!this.hostScreenFx){ ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.fillStyle=`rgba(${TINT[sk]},${0.4*Math.min(1,this.flash)})`; ctx.fillRect(-8,-8,this.W+16,this.H+16); ctx.restore(); }
    }
  }
  root.DualGarudaVfx=DualGarudaVfx; if(typeof module!=='undefined') module.exports={DualGarudaVfx,TIPS};
})(typeof window!=='undefined'?window:globalThis);
