// DualAsuraVfx "สายดาบราชสีห์" — ดาบคู่ (7 สกิลแอคทีฟ/บัฟ · สไตล์ สิงห์คลั่ง แดงเลือด-ทอง รอยฟันคู่ ออร่าอสุรา · Canvas 2D พิกเซลอาร์ต · ปล่อยทันที ไม่มีช่วงชาร์จ)
//   'split'   a1 ฟันอสุราผ่าครึ่ง (Lv.60)     : ฟันคู่ไขว้เป็น X แล้วแสงแนวตั้งผ่ากลางเป้า หินแตก เลือด-ทองกระจาย
//   'rake'    a2 ดาบคู่ปีศาจกรีดเลือด (Lv.80)  : กรีดคู่ 3 รอยขวาง/สวน ทะลวงเกราะ เลือดสาด เกราะแตก DEF↓ (status 'defdown')
//   'possess' a3 อสุราสวมร่าง (Lv.100)         : พุ่งทะลุเป้าด้วยเงาแดง ฟันเดี่ยวหนัก ติดมึน (status 'stun') แล้วเงาวาบกลับที่เดิม
//   'wash'    u1 เทพอสุราล้างเลือด (ไม้ตาย Lv.140) : เงาเทพอสุราหลายกรผุดหลังตัว 6 ดาบฟันลงเป้าทีละเล่ม ปิดด้วยฟันรวม คลื่นแดงล้างพื้น ฝนเลือด
//   'whirl'   t1 ฟันกวาดสองสาย (Lv.70)         : หมุนตัวเหวี่ยงดาบคู่ (ทอง/แดง) รอบตัว 2 รอบ ตีศัตรูรอบข้างเบาๆ
//   'ground'  t2 อสุราถล่มพื้น (Lv.110)         : ดาบ 8 เล่มพุ่งปักวงกลมรอบเป้า วงรูนสว่าง เสาแสงระเบิดขึ้น แล้วถล่มกลางวง
//   'fury'    b1 บ๊าคลั่งอสุรา (บัฟ Lv.120)     : ออร่าไฟแดง-ทอง เงาอสุราหกกรหลังตัว วงรูนที่เท้า · opts.loop=true ค้างจนสั่ง fx.stop()
// ออกแบบหันขวา (E) — ทิศซ้ายให้เกมกลับด้านทั้งฉาก · เอฟเฟ็กต์เป็นโค้ดทั้งหมด
//   phantomImg / phantomSlash: รูปเทพอสุรา 2 ท่า (ยกดาบ / ฟันลง · Image หรือ Canvas พื้นโปร่งใส ความสูง ~120px) ใช้กับ wash (u1) และ fury (b1) · ไม่ใส่ = ใช้เงาที่วาดด้วยโค้ด · fx.setPhantom(a,b) ใส่ทีหลังได้
// ผืนผ้าใบ w×h (ค่าเริ่ม 420x140; ควรกว้างอย่างน้อย CX+reach+16) · ตัวละคร (เซลล์ 64) วางที่ (CX-32+offset.x, SY+offset.y) · CX=112 SY=63 เท้า y=116
// opts: {targets:[{x,y}], tilePx(32), reach(6 ช่อง), hostScreenFx, w, h, loop, onHit:(e)=>{}}
//   targets = ศัตรูจริง x=พิกเซลข้างหน้า(+)/หลัง(−)ตัวละคร, y=ความสูงกลางตัวเหนือพื้น · เป้าหลัก = ตัวที่ใกล้สุดข้างหน้า
//   onHit({skill,index,x,y,power,status,t}) เรียกตรงจังหวะเอฟเฟกต์โดนเป้า (index 0 = เป้าหลัก) · status: 'stun' (possess) | 'defdown' (rake)
// ใช้: fx.start(); ทุกเฟรม: fx.update(dt,sprite); ctx.translate(fx.shake.x,fx.shake.y); fx.drawBack(ctx,sprite);
//   ctx.globalAlpha=fx.spriteAlpha; วาดตัวละคร (ตำแหน่ง + fx.offset, ท่า fx.poseKey()); ctx.globalAlpha=1; fx.draw(ctx,sprite) · hostScreenFx=true → อ่าน fx.screenFx {flash,tint,skyDim}
// ท่าที่ใช้ (แถบ 7 เฟรม 64px): DW_A(ย่อ) DW_B(กางแขน) DW_C(ไขว้) DW_D(ฟันลง) IDLE DW_BF DW_CF(กลับด้าน) · ปลายดาบอยู่ในตาราง TIPS
(function (root) {
  const CX=112, SY=63, FY=116, W0=420, H0=140, CELL=64;
  const TIPS={DW_A:[20,40],DW_B:[57,33],DW_C:[53,31],DW_D:[50,42],IDLE:[46,43],DW_BF:[57,33],DW_CF:[53,31]};
  const PAL=[
    [[255,226,214],[255,140,120],[226,52,52],[170,24,36],[100,12,28],[52,6,18]],        // 0 แดงเลือด
    [[255,252,230],[255,236,160],[255,205,70],[240,160,30],[170,98,16],[90,48,10]],     // 1 ทอง
    [[255,255,244],[255,246,200],[255,226,130],[255,196,70],[226,150,40],[150,90,20]],  // 2 ขาว-ทอง (แรงกระแทก)
    [[255,190,180],[200,60,70],[130,24,40],[84,12,28],[48,6,18],[24,2,10]] ];           // 3 แดงดำ
  const SKIP={split:0,rake:0,possess:0,wash:0,whirl:0,ground:0,fury:0};
  const DUR={split:1.4,rake:1.8,possess:1.5,wash:3.0,whirl:1.6,ground:2.0,fury:3.0};
  const NAME={split:'ฟันอสุราผ่าครึ่ง',rake:'ดาบคู่ปีศาจกรีดเลือด',possess:'อสุราสวมร่าง',wash:'เทพอสุราล้างเลือด (ไม้ตาย)',whirl:'ฟันกวาดสองสาย',ground:'อสุราถล่มพื้น',fury:'บ๊าคลั่งอสุรา (บัฟ)'};
  const TINT={split:'255,200,150',rake:'255,196,150',possess:'255,190,150',wash:'255,150,130',whirl:'255,200,160',ground:'255,190,150',fury:'255,140,120'};
  const DCOL=['150,30,36','110,22,30','230,170,70','70,16,22'];
  const mx=(R,p)=>p===8?(R()<0.6?0:1):p===9?(R()<0.5?1:2):p;
  function rng(seed){ let a=seed>>>0; return ()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)), eo=q=>1-Math.pow(1-q,3), ei=q=>q*q*q, lerp=(a,b,q)=>a+(b-a)*q;
  const STY=PAL.map(P=>P.map(c=>Array.from({length:9},(_,k)=>`rgba(${c[0]},${c[1]},${c[2]},${k/8})`)));
  const fs=(pi,i,a)=>STY[pi][Math.max(0,Math.min(5,i))][Math.max(0,Math.min(8,Math.round(a*8)))];
  class DualAsuraVfx {
    constructor(skill='split', seed=5, opts={}){ this.dashTo=opts.dashTo!=null?opts.dashTo:null; this.skill=skill; this.seed=seed; this.loop=!!opts.loop; this.running=false; this.shake={x:0,y:0}; this.offset={x:0,y:0}; this.spriteAlpha=1; this.onHit=opts.onHit||null; this.phantomImg=opts.phantomImg||null; this.phantomSlash=opts.phantomSlash||null;
      this.W=opts.w||W0; this.H=opts.h||H0; this.tilePx=opts.tilePx||32; this.reach=opts.reach||6*this.tilePx; this.hostScreenFx=!!opts.hostScreenFx; this.primaryFirst=!!opts.primaryFirst;
      this.screenFx={flash:0,tint:'255,220,150',desat:0,dim:0,skyDim:0}; this.setTargets(opts.targets); this.reset(); }
    setPhantom(raise,slash){ this.phantomImg=raise||null; this.phantomSlash=slash||null; }
    setTargets(list){ let L=(list&&list.length?list:[{x:96,y:24}]).filter(t=>t.x>-40&&t.x<=this.reach+8); if(!L.length) L=[{x:Math.min(96,this.reach),y:24}];
      const fwd=L.filter(t=>t.x>=0).sort((a,b)=>a.x-b.x), back=L.filter(t=>t.x<0); const prim=(this.primaryFirst?L[0]:(fwd[0]||back[0])); const rest=L.filter(t=>t!==prim);
      this.prim=prim; this.TX=CX+prim.x; this.TY=FY-prim.y; this.dashX=this.dashTo!=null?this.dashTo:Math.max(26,Math.min(this.TX-CX+22,(this.W||W0)-CX-30)); this.others=rest.map(t=>({x:CX+t.x,y:FY-t.y})); }
    static get DURATION(){ const o={}; for(const k in DUR) o[k]=DUR[k]-SKIP[k]; return o; } static get NAMES(){ return NAME; } static get SIZE(){ return {w:W0,h:H0,cx:CX,sy:SY,cell:CELL}; }
    reset(){ this.r=rng(this.seed); this.t=SKIP[this.skill]||0; this.T0=this.t; this.parts=[]; this.fired={}; this.acc={}; this.flash=0; this.shAmp=0; this.hs=0; this.rings=[]; this.flares=[]; this.cracks=[]; this.hits=[]; this.spires=[]; this.rocks=[]; this._edge=null; this._def=null; this._cut=null; this._split=null; this.stopAt=null; this._g=0; }
    start(){ this.reset(); this.running=true; this._pose(); }
    stop(){ if(this.running&&this.stopAt===null) this.stopAt=this.t; }
    get active(){ return this.running; } get duration(){ return this.loop&&this.skill==='fury'?Infinity:DUR[this.skill]-SKIP[this.skill]; }
    once(k,tt){ if(tt<this.T0&&tt>0){ this.fired[k]=1; return false; } if(this.t>=tt&&!this.fired[k]){ this.fired[k]=1; return true;} return false; }
    rate(k,hz,dt,fn){ this.acc[k]=(this.acc[k]||0)+hz*dt; while(this.acc[k]>=1){ this.acc[k]-=1; fn(); } }
    _T(){ return [{x:this.TX,y:this.TY}].concat(this.others); }
    poseKey(){ const t=this.t, s=this.skill;
      if(s==='split'){ if(t<0.08) return 'DW_A'; if(t<0.3) return 'DW_D'; if(t<0.7) return 'DW_B'; }
      else if(s==='rake'){ if(t<0.06) return 'DW_A'; if(t<0.14) return 'DW_B'; if(t<0.3) return 'DW_C'; if(t<0.7) return 'DW_D'; }
      else if(s==='possess'){ if(t<0.1) return 'DW_A'; if(t<0.72) return 'DW_D'; }
      else if(s==='wash'){ if(t<0.15) return 'DW_A'; if(t<0.6) return 'DW_B'; if(t<1.2) return 'DW_C'; if(t<1.7) return 'DW_D'; }
      else if(s==='whirl'){ if(t<0.05) return 'DW_A'; if(t<1.15) return ['DW_B','DW_C','DW_BF','DW_CF'][Math.floor(t/0.06)%4]; if(t<1.35) return 'DW_D'; }
      else if(s==='ground'){ if(t<0.08) return 'DW_A'; if(t<0.9) return 'DW_B'; if(t<1.4) return 'DW_D'; }
      else if(s==='fury'){ if(t<0.2) return 'DW_B'; if(t<0.4) return 'DW_C'; }
      return 'IDLE'; }
    _pose(){ const t=this.t, o=this.offset, s=this.skill; o.x=0; o.y=0; this.spriteAlpha=1;
      if(s==='split'){ if(t<0.4) o.x=Math.round(7*Math.sin(Math.PI*clamp(t/0.4))); }
      else if(s==='rake'){ if(t<0.5) o.x=Math.round(6*Math.sin(Math.PI*clamp(t/0.5))); }
      else if(s==='possess'){ const dx=this.dashX; if(t<0.1) o.y=Math.round(2*t/0.1); else if(t<0.22) o.x=Math.round(dx*eo((t-0.1)/0.12)); else o.x=dx; }   // ทะลุแล้วอยู่ปลายทาง ไม่วาบกลับ (SKILL_BLINK)
      else if(s==='wash'){ if(t<0.15) o.y=Math.round(2*t/0.15); else if(t>1.2&&t<1.45) o.x=Math.round(6*Math.sin(Math.PI*clamp((t-1.2)/0.25))); }
      else if(s==='whirl'){ if(t>0.05&&t<1.15) o.y=-Math.round(Math.abs(Math.sin(t*9))*3); }
      else if(s==='ground'){ if(t>0.85&&t<1.2) o.y=Math.round(Math.sin(Math.PI*clamp((t-0.85)/0.35))*2); }
      else if(s==='fury') o.y=Math.round(Math.sin(t*4)*0.8); }
    hand(){ const m=TIPS[this.poseKey()]||TIPS.IDLE; return [CX-CELL/2+m[0]+this.offset.x, SY+m[1]+this.offset.y]; }
    puff(x,y,vx,vy,r,life,g=-30,k='f',pal=0){ this.parts.push({x,y,vx,vy,r,life,age:0,g,k,pal:mx(this.r,pal)}); }
    burst(x,y,n,sp,r0=3,r1=6,up=0,life=0.6,pal=0){ const R=this.r; for(let i=0;i<n;i++){ const a=R()*6.2832, s=sp*(0.25+R()*0.85); this.puff(x+(R()-.5)*4,y+(R()-.5)*4,Math.cos(a)*s,Math.sin(a)*s*0.85-up,r0+R()*(r1-r0),life*(0.6+R()*0.8),-20,'f',pal); } }
    sparks(x,y,n,sp,up=20,pal=0){ const R=this.r; for(let i=0;i<n;i++){ const a=R()*6.2832, s=sp*(0.3+R()*0.9); this.parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-up,g:200,age:0,life:0.35+R()*0.5,k:'s',r:1,pal:mx(R,pal)}); } }
    debris(x,n=12,sp=130,h=1){ const R=this.r; for(let i=0;i<n;i++) this.parts.push({x:x+(R()-.5)*36,y:FY-2-R()*10,vx:(R()-.5)*sp,vy:-(60+R()*110)*h,g:260,age:0,life:1.0+R()*0.6,k:'d',r:R()<0.3?3:(R()<0.5?2:1),col:(R()*3)|0}); }
    shards(x,y,n,sp){ const R=this.r; for(let i=0;i<n;i++){ const a=R()*6.2832, s=sp*(0.4+R()*0.8); this.parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-30,g:220,age:0,life:0.8+R()*0.5,k:'a',r:R()<0.5?3:2,col:R()<0.5?3:0}); } }
    stars(x,y,n){ for(let i=0;i<n;i++) this.parts.push({x,y,vx:0,vy:0,g:0,age:0,life:1.1,k:'x',r:0,ph:i/n*6.2832}); }
    ring(x,y,rad,rad2,sq,life,th=2,pal=0){ this.rings.push({x,y,rad,rad2,sq,life,age:0,th,pal:mx(this.r,pal)}); }
    aura(dt,hz,ox,oy,spd=24,pal=0){ const E=this._edge; if(!E||!E.length) return; const R=this.r; this.rate('aura',hz,dt,()=>{ const e=E[(R()*E.length)|0]; this.puff(CX-CELL/2+ox+e[0]+(R()-.5),SY+oy+e[1],(R()-.5)*8,-(spd*0.5+R()*spd),1.2+R()*1.6,0.45+R()*0.45,-30,'f',pal); }); }
    _hit(i,x,y,power,status){ const e={skill:this.skill,index:i,x:x-CX,y:FY-y,power,status,t:this.t}; this.hits.push(e); if(this.onHit) this.onHit(e); }
    _flash(a,hs=0,sh=0){ this.flash=Math.max(this.flash,a); this.hs=Math.max(this.hs,hs); this.shAmp=Math.max(this.shAmp,sh); }
    _crack(x0,dir,len,pal,t0,seed){ const cr=rng(seed||11); const pts=[[x0,FY-1]]; let px=x0, py=FY-1; for(let i=0;i<len/4;i++){ px+=4*dir; py+=(cr()-.5)*1.8; py=Math.max(FY-3,Math.min(FY+3,py)); pts.push([px,py]); } this.cracks.push({pts,t0,pal}); }
    _impact(x,y,big){ this.burst(x,y,big?48:16,big?140:80,2.5,big?7:4.5,big?22:8,0.6,8); this.sparks(x,y,big?34:12,big?210:110,22,8); this.flares.push({x,y,life:big?0.32:0.18,age:0,L:big?40:16,pal:2,cross:!!big}); this.ring(x,y,3,big?52:28,1,0.45,2,2); this.ring(x,FY-2,3,big?80:40,0.3,0.55,3,1); this.debris(x,big?18:6,160); this.burst(x,FY-4,big?20:6,70,3,7,12,0.7,1); }
    update(dt,sprite){
      if(!this.running) return;
      if(sprite&&!this._edge){ const id=sprite.getContext('2d').getImageData(0,0,64,64).data, A=(x,y)=>(x<0||y<0||x>63||y>63)?0:id[(y*64+x)*4+3]; this._edge=[]; for(let y=0;y<64;y++)for(let x=0;x<64;x++) if(A(x,y)>10&&(A(x-1,y)<10||A(x+1,y)<10||A(x,y-1)<10)) this._edge.push([x,y]); }
      let d=dt; if(this.hs>0){ this.hs-=dt; d=dt*0.05; }
      this.t+=d; const t=this.t; this._pose();
      this.flash=Math.max(0,this.flash-dt/(this.skill==='wash'?0.5:0.22)); this.screenFx.flash=Math.min(1,this.flash); this.screenFx.tint=TINT[this.skill]; this.shAmp*=Math.pow(0.0008,dt); const sa=this.shAmp; this.shake.x=Math.round((this.r()-.5)*2*sa); this.shake.y=Math.round((this.r()-.5)*2*sa);
      for(const p of this.parts){ if(p.pal>=8) p.pal=mx(this.r,p.pal); p.age+=d; p.x+=p.vx*d; p.y+=p.vy*d; p.vy+=p.g*d; if((p.k==='d'||p.k==='a')&&p.y>FY-1&&p.vy>0){ p.y=FY-1; p.vy*=-0.38; p.vx*=0.6; } }
      this.parts=this.parts.filter(p=>p.age<p.life); for(const r of this.rings) r.age+=d; this.rings=this.rings.filter(r=>r.age<r.life); this.flares=this.flares.filter(f=>(f.age+=d)<f.life);
      ({split:this._uSplit,rake:this._uRake,possess:this._uPossess,wash:this._uWash,whirl:this._uWhirl,ground:this._uGround,fury:this._uFury})[this.skill].call(this,dt,d,t);
      for(const p of this.parts) if(p.pal>=8) p.pal=mx(this.r,p.pal);
      const end=this.skill==='fury'?(this.loop?(this.stopAt!==null&&t>=this.stopAt+0.4):t>=DUR.fury):t>=DUR[this.skill];
      if(end){ this.running=false; this.offset.x=this.offset.y=0; this.shake.x=this.shake.y=0; this.spriteAlpha=1; }
    }
    // ===== helper: เส้นโค้งรอยฟัน =====
    _bz(P0,P1,P2,q){ const u=1-q; return [u*u*P0[0]+2*u*q*P1[0]+q*q*P2[0], u*u*P0[1]+2*u*q*P1[1]+q*q*P2[1]]; }
    _xs(i,r=36){ const x=this.TX,y=this.TY, s=i?-1:1; return [[x-s*r,y-r*0.95],[x+s*2,y-r*0.2],[x+s*r,y+r*0.9]]; }
    // ===== 1 ฟันอสุราผ่าครึ่ง =====
    _uSplit(dt,d,t){ const R=this.r;
      if(this.once('sA',0.04)){ this._flash(0.35,0,3); this.ring(CX+12,FY-30,2,22,1,0.25,2,1); }
      for(let i=0;i<2;i++){ const t0=0.04+i*0.07; if(t>t0&&t<t0+0.2){ const P=this._xs(i), q=clamp((t-t0)/0.14), p=this._bz(P[0],P[1],P[2],q); this.rate('sp'+i,150,d,()=>this.puff(p[0]+(R()-.5)*6,p[1]+(R()-.5)*6,(R()-.5)*50,(R()-.5)*50,1.4+R()*1.8,0.35,0,'f',R()<0.5?0:2)); } }
      if(this.once('hit',0.3)){ const x=this.TX,y=this.TY; this._impact(x,y,true); this._flash(1.4,0.12,13); this._hit(0,x,y,1); this._split={t0:t};
        this._crack(x,1,84,0,t,31); this._crack(x,-1,74,0,t,32); this._crack(x,1,44,1,t,33); this._crack(x,-1,40,1,t,34); this.ring(x,FY-2,4,110,0.3,0.7,3,0); this.ring(x,FY-2,4,76,0.3,0.8,2,1); this.sparks(x,y,44,240,50,8);
        for(let i=0;i<26;i++) this.parts.push({x:x+(R()-.5)*8,y:y+(R()-.5)*40,vx:(i%2?1:-1)*(30+R()*130),vy:-(20+R()*110),g:240,age:0,life:0.9+R()*0.5,k:'d',r:R()<0.4?3:2,col:R()<0.5?0:2}); }
      if(t>0.3&&t<1.1) this.rate('em',60,d,()=>this.puff(this.TX+(R()-.5)*10,FY-4-R()*(FY-this.TY+30),(R()<0.5?-1:1)*(10+R()*30),-(30+R()*60),1.4+R()*1.6,0.7,-10,'f',8)); }
    // ===== 2 ดาบคู่ปีศาจกรีดเลือด =====
    _uRake(dt,d,t){ const R=this.r;
      for(let i=0;i<2;i++){ const t0=0.04+i*0.07; if(t>t0&&t<t0+0.16) this.rate('rk'+i,120,d,()=>{ const P=this._xs(i,32), q=clamp((t-t0)/0.14), p=this._bz(P[0],P[1],P[2],q); this.puff(p[0]+(R()-.5)*18,p[1]+(R()-.5)*18,(R()-.5)*40,(R()-.5)*40,1.4+R()*1.6,0.3,0,'f',R()<0.6?0:1); }); }
      if(this.once('hit',0.28)){ const x=this.TX,y=this.TY; this._impact(x,y,true); this.shards(x,y,40,260); this._flash(1.2,0.1,10); this._hit(0,x,y,1,'defdown'); this._def={t0:t}; this._cut={t0:t};
        this.ring(x,y,3,60,1,0.5,3,1); this.ring(x,FY-2,4,84,0.3,0.6,2,0); this._crack(x,1,64,0,t,41); this._crack(x,-1,44,0,t,42); this.sparks(x,y,40,220,40,8);
        for(let i=0;i<26;i++) this.parts.push({x:x+(R()-.5)*10,y:y+(R()-.5)*30,vx:(R()-.3)*150,vy:-(30+R()*130),g:260,age:0,life:0.8+R()*0.6,k:'d',r:R()<0.5?2:3,col:R()<0.7?0:1}); }
      if(t>0.35&&t<1.0) this.rate('dst',44,d,()=>this.puff(this.TX+(R()-.5)*50,FY-3,(R()-.5)*20,-(14+R()*30),2.4+R()*3,0.7,-6,'f',R()<0.5?0:3));
      if(t>0.6&&t<1.6) this.rate('fl',20,d,()=>this.parts.push({x:this.TX+(R()-.5)*18,y:this.TY-28,vx:(R()-.5)*20,vy:10+R()*20,g:100,age:0,life:0.8,k:'a',r:2,col:R()<0.5?3:0})); }
    // ===== 3 อสุราสวมร่าง =====
    _uPossess(dt,d,t){ const R=this.r, dx=this.dashX;
      if(this.once('go',0.1)){ this._flash(0.5,0,4); this.ring(CX,FY-2,3,40,0.3,0.5,2,0); this.burst(CX,FY-30,22,100,2,5,10,0.5,8); }
      if(t>0.1&&t<0.4) this.rate('tr',160,d,()=>{ const q=clamp((t-0.1)/0.12), x=CX+dx*Math.min(1,q)-R()*dx*Math.min(1,q)*0.9; this.puff(x,FY-10-R()*40,-(10+R()*30),(R()-.5)*20,2+R()*3,0.4,0,'f',R()<0.5?0:1); });
      if(this.once('hit',0.24)){ const x=this.TX,y=this.TY; this._impact(x,y,true); this._flash(1.3,0.1,12); this._hit(0,x,y,1,'stun'); this.stars(x,y-30,5); this._cut={t0:t};
        this.ring(x,y,3,64,1,0.5,3,1); this.ring(x,FY-2,4,100,0.3,0.7,3,0); this._crack(x,1,76,0,t,51); this._crack(x,-1,66,0,t,52); this.sparks(x,y,44,240,50,8); this.debris(x,16,200,1.2); }
      if(this.once('back',0.72)){ this.burst(CX+dx,FY-30,26,110,2,5,10,0.5,8); this.ring(CX+dx,FY-2,3,40,0.3,0.5,2,0); }
      if(this.once('arr',0.8)){ this.burst(CX,FY-30,22,100,2,5,10,0.5,8); this.ring(CX,FY-2,3,40,0.3,0.5,2,1); this._flash(0.3,0,0); }
      if(t>0.24&&t<1.0) this.rate('em',40,d,()=>this.puff(this.TX+(R()-.5)*30,FY-4-R()*50,(R()-.5)*20,-(30+R()*50),1.4+R()*1.6,0.7,-10,'f',8)); }
    // ===== 4 เทพอสุราล้างเลือด =====
    _armT(){ return [0.5,0.62,0.74,0.86,0.98,1.1]; }
    _uWash(dt,d,t){ const R=this.r, AT=this._armT(), TX=this.TX, TY=this.TY;
      if(t>0.05&&t<1.3) this.rate('rs',70,d,()=>{ const a=R()*6.2832; this.puff(CX-34+Math.cos(a)*34,FY-8,0,-(40+R()*70),1.4+R()*2,0.7,-10,'f',8); });
      if(t<1.3) this.shAmp=Math.max(this.shAmp,clamp((t-0.1)/1)*2.4);
      AT.forEach((tt,k)=>{ if(this.once('a'+k,tt)){ this._impact(TX+(R()-.5)*16,TY+(R()-.5)*16,false); this._flash(0.35,0.03,5); this._cut=this._cut||{t0:t}; this.ring(TX,FY-2,3,50,0.3,0.4,2,k%2?1:0); this._crack(TX,k%2?1:-1,28+k*8,0,t,60+k); } });
      if(this.once('fin',1.35)){ const x=TX,y=TY; this._flash(2.0,0.16,18); this._impact(x,y,true); this._hit(0,x,y,1); this.burst(x,y,90,200,3,9,40,1.0,8); this.sparks(x,y,60,260,60,8); this.debris(x,40,260,1.5);
        this.ring(x,FY-2,4,this.reach+30,0.3,0.9,3,0); this.ring(x,FY-2,4,this.reach*0.7,0.3,0.9,3,1); this.ring(x,FY-2,4,110,0.3,0.6,3,2); this.ring(x,y,4,90,1,0.6,3,0);
        for(const [dir,len,pal,s] of [[1,this.reach,0,61],[-1,100,0,62],[1,this.reach*0.6,1,63],[-1,70,1,64],[1,120,2,65],[1,70,0,66]]) this._crack(x,dir,len,pal,t,s); }
      if(t>1.4&&t<2.6) this.rate('rain',90,d,()=>this.parts.push({x:TX+(R()-.5)*220,y:-6,vx:(R()-.5)*10,vy:60+R()*80,g:200,age:0,life:1.5,k:'d',r:R()<0.4?2:1,col:R()<0.8?0:2}));
      if(t>1.4&&t<2.4) this.rate('dc',80,d,()=>this.puff(TX+(R()-.5)*Math.min(this.reach,(t-1.35)*300),FY-2-R()*10,(R()-.5)*30,-(10+R()*34),3+R()*5,0.9,-6,'f',R()<0.5?0:3));
      if(t>1.5&&t<2.7) this.rate('md',30,d,()=>this.puff(TX+(R()-.5)*140,FY-4-R()*20,(R()-.5)*6,-(20+R()*40),1.4+R()*1.8,0.9,-8,'f',8)); }
    // ===== 5 ฟันกวาดสองสาย =====
    _sw(t){ for(const [s0,du] of [[0.05,0.5],[0.6,0.5]]) if(t>=s0&&t<=s0+du+0.2) return {on:t<=s0+du,q:clamp((t-s0)/du),s0,du}; return null; }
    _uWhirl(dt,d,t){ const R=this.r, rx=64;
      for(const [i,s0] of [[0,0.05],[1,0.6]]){ if(this.once('sw'+i,s0)){ this._flash(0.4,0,4); this.ring(CX,FY-2,4,rx+14,0.3,0.6,3,i?1:0); this.burst(CX,FY-6,20,80,2,5,10,0.5,8); }
        if(t>s0&&t<s0+0.55){ const q=clamp((t-s0)/0.5), ph=Math.PI+q*6.2832; this.rate('dust'+i,120,d,()=>this.puff(CX+Math.cos(ph)*rx,FY-2+Math.sin(ph)*8,(R()-.5)*30,-(10+R()*24),2.4+R()*3,0.6,-6,'f',R()<0.5?0:1)); this.shAmp=Math.max(this.shAmp,2.5); }
        this._T().forEach((o,k)=>{ const u=clamp((o.x-CX)/rx,-1,1); if(Math.abs(o.x-CX)>rx+14) return; const qq=(Math.acos(-u))/6.2832, tt=s0+0.5*qq; if(this.once('h'+i+'_'+k,tt)){ this._impact(o.x,o.y,false); this._flash(0.3,0.03,4); this._hit(k,o.x,o.y,0.5); } }); } }
    // ===== 6 อสุราถล่มพื้น =====
    _uGround(dt,d,t){ const R=this.r, TX=this.TX;
      if(!this.rocks.length){ for(let k=0;k<8;k++){ const an=k/8*6.2832+0.2, c=Math.cos(an); this.rocks.push({x:TX+c*(50+(k%2)*8),gy:FY-3+Math.sin(an)*7,land:0.1+k*0.07,lean:c>=0?-0.12:0.12,seed:k*17+3}); } }
      this.rocks.forEach((rk,i)=>{ if(this.once('ln'+i,rk.land)){ this.burst(rk.x,rk.gy-2,12,70,2,5,18,0.5,8); this.ring(rk.x,rk.gy,2,24,0.3,0.4,2,i%2?1:0); this.shAmp=Math.max(this.shAmp,3.5); this._crack(rk.x,1,16,0,t,i*5+3); this._crack(rk.x,-1,16,0,t,i*5+4); } });
      if(this.once('rune',0.7)){ this._flash(0.5,0.02,5); this.ring(TX,FY-2,4,74,0.3,0.7,3,0); this.ring(TX,FY-2,4,50,0.3,0.8,2,1); }
      if(this.once('erupt',0.95)){ this._flash(0.6,0.03,6); for(const rk of this.rocks) this.burst(rk.x,rk.gy-4,22,90,2,5,70,0.7,8); }
      if(t>0.95&&t<1.4) this.rate('pl',160,d,()=>this.rocks.forEach(rk=>{ if(R()<0.4) this.puff(rk.x+(R()-.5)*8,FY-4-R()*20,(R()-.5)*10,-(90+R()*80),1.6+R()*2,0.5,-60,'f',R()<0.5?0:2); }));
      if(this.once('slam',1.05)){ const x=TX,y=this.TY; this._impact(x,FY-8,true); this._flash(1.4,0.12,14); this.ring(x,FY-2,4,this.reach*0.55,0.3,0.7,3,0); this.ring(x,FY-2,4,100,0.3,0.8,2,1); this.debris(x,36,240,1.3); this.sparks(x,FY-8,40,220,50,8);
        for(const [dir,len,s] of [[1,84,71],[-1,80,72],[1,46,73],[-1,42,74]]) this._crack(x,dir,len,0,t,s);
        this._T().forEach((o,k)=>{ if(Math.abs(o.x-x)<82) this._hit(k,o.x,o.y,k===0?0.6:0.5); }); }
      if(this.once('shat',1.5)){ for(const rk of this.rocks) this.burst(rk.x,rk.gy-14,10,70,2,4,30,0.6,8); }
      if(t>1.05&&t<1.9) this.rate('ds',36,d,()=>this.puff(TX+(R()-.5)*110,FY-3,(R()-.5)*20,-(10+R()*26),2.6+R()*3,0.8,-6,'f',R()<0.5?0:3)); }
    // ===== 7 บ๊าคลั่งอสุรา (บัฟ) =====
    _uFury(dt,d,t){ const R=this.r, q=clamp(t/0.4)*(this.stopAt!==null?clamp(1-(t-this.stopAt)/0.4):1);
      this.aura(d,150*q,this.offset.x,this.offset.y,46,8);
      this.rate('rs',44*q,d,()=>{ const a=R()*6.2832, rr=14+R()*22; this.puff(CX+Math.cos(a)*rr,FY-2+Math.sin(a)*rr*0.3,0,-(30+R()*50),1.3+R()*1.6,0.8+R()*0.5,-6,'f',R()<0.6?0:1); });
      const cyc=Math.floor(t/1.2); if(cyc>=0&&this.once('st'+cyc,cyc*1.2+0.01)&&q>0.4){ this.ring(CX,FY-2,4,60,0.3,0.7,3,0); this.ring(CX,FY-2,3,40,0.3,0.55,2,1); this.burst(CX,FY-4,18,70,2,5,14,0.6,8); this.shAmp=Math.max(this.shAmp,2); this._flash(0.2,0,0); } }
    // ===== วาด =====
    _px(ctx,x,y,pi,i,a){ ctx.fillStyle=fs(pi,i,a); ctx.fillRect(Math.round(x),Math.round(y),1,1); }
    _disc(ctx,x,y,r,q,a,pi){ x=Math.round(x); y=Math.round(y); const Rr=Math.ceil(r); for(let dy=-Rr;dy<=Rr;dy++)for(let dx=-Rr;dx<=Rr;dx++){ const dd=Math.sqrt(dx*dx+dy*dy); if(dd>r) continue; const tt=clamp(q*0.9+dd/r*0.5); ctx.fillStyle=fs(pi,1+((tt*4.4)|0),a); ctx.fillRect(x+dx,y+dy,1,1); } }
    _line(ctx,x0,y0,x1,y1,pi,i,a){ const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0))|0; for(let k=0;k<=n;k++){ const q=n?k/n:0; this._px(ctx,x0+(x1-x0)*q,y0+(y1-y0)*q,pi,i,a); } }
    _glow(ctx,x,y,r,a,pi){ const P=PAL[pi], g=ctx.createRadialGradient(x,y,0,x,y,r); g.addColorStop(0,`rgba(${P[1][0]},${P[1][1]},${P[1][2]},${a})`); g.addColorStop(0.5,`rgba(${P[3][0]},${P[3][1]},${P[3][2]},${a*0.45})`); g.addColorStop(1,`rgba(${P[4][0]},${P[4][1]},${P[4][2]},0)`); ctx.fillStyle=g; ctx.fillRect(x-r,y-r,r*2,r*2); }
    _circ(ctx,cx,cy,rad,sq,a,spin,ticks,pi,pi2){ for(let i=0;i<ticks*3;i++){ if(i%3===2) continue; const an=i/(ticks*3)*6.2832+spin; this._px(ctx,cx+Math.cos(an)*rad,cy+Math.sin(an)*rad*sq,pi,i%6<3?1:2,a); }
      for(let i=0;i<ticks;i++){ const an=i/ticks*6.2832+spin, c=Math.cos(an), s=Math.sin(an)*sq; this._line(ctx,cx+c*(rad-3),cy+s*(rad-3),cx+c*(rad+3),cy+s*(rad+3),pi2==null?pi:pi2,0,a*0.9); } }
    _ghost(ctx,sprite,dx,dy,al,col){ if(!sprite||al<=0.01) return; if(!this._tint){ this._tint=document.createElement('canvas'); this._tint.width=this._tint.height=64; } const tc=this._tint.getContext('2d'); tc.globalCompositeOperation='source-over'; tc.clearRect(0,0,64,64); tc.drawImage(sprite,0,0); tc.globalCompositeOperation='source-in'; tc.fillStyle=col; tc.fillRect(0,0,64,64);
      ctx.save(); ctx.globalAlpha=al; ctx.drawImage(this._tint,Math.round(CX-CELL/2+dx),Math.round(SY+dy)); ctx.restore(); }
    _dark(ctx,a,rgb='46,6,12'){ if(a<=0) return; if(this.hostScreenFx){ this.screenFx.skyDim=Math.max(this.screenFx.skyDim,a); } else { ctx.fillStyle=`rgba(${rgb},${a})`; ctx.fillRect(-8,-8,this.W+16,FY+8); } }
    _ell(ctx,cx,cy,rx,ry,col){ ctx.fillStyle=col; for(let dy=-Math.round(ry);dy<=ry;dy++){ const w=Math.round(rx*Math.sqrt(Math.max(0,1-(dy*dy)/(ry*ry+0.01)))); ctx.fillRect(Math.round(cx-w),Math.round(cy+dy),w*2+1,1); } }
    // รอยฟันโค้ง (เบซิเยร์) เรียวหัว-ท้าย ขาว-ทอง → แดง
    _slash(ctx,P0,P1,P2,head,tail,w,a){ if(head<=tail||a<=0.01) return; const len=Math.hypot(P2[0]-P0[0],P2[1]-P0[1])*1.15, n=Math.max(10,(len/1.1)|0), i0=Math.floor(tail*n), i1=Math.floor(head*n);
      for(let i=i0;i<=i1;i++){ const q=i/n, p=this._bz(P0,P1,P2,q), p2=this._bz(P0,P1,P2,Math.min(1,q+0.02)), tx=p2[0]-p[0], ty=p2[1]-p[1], tl=Math.hypot(tx,ty)||1, nx=-ty/tl, ny=tx/tl, age=clamp((q-tail)/Math.max(0.05,head-tail)), th=w*Math.pow(Math.sin(Math.PI*clamp(q)),0.7)*(0.3+0.7*age);
        for(let k=-Math.ceil(th);k<=th;k++){ const kk=Math.abs(k)/(th+0.01), pal=kk<0.28?2:(kk<0.55?1:0), idx=kk<0.28?0:(kk<0.55?1:(kk<0.85?2:4)); this._px(ctx,p[0]+nx*k,p[1]+ny*k,pal,idx,a*(0.35+0.65*age)*(kk>0.85?0.7:1)); } } }
    _blade(ctx,x0,y0,x1,y1,w,a){ const dx=x1-x0, dy=y1-y0, L=Math.hypot(dx,dy)||1, nx=-dy/L, ny=dx/L, n=Math.max(4,L|0);
      for(let i=0;i<=n;i++){ const u=i/n, th=w*Math.pow(Math.sin(Math.PI*(0.08+0.92*u)),0.6)*(1-u*0.2); for(let k=-Math.ceil(th);k<=th;k++){ const kk=Math.abs(k)/(th+0.01), pal=kk<0.3?2:(kk<0.65?1:0), idx=kk<0.3?0:(kk<0.65?1:3); this._px(ctx,x0+dx*u+nx*k,y0+dy*u+ny*k,pal,idx,a*(kk>0.85?0.7:1)); } } }
    // เงาอสุราหกกร (ไร้หน้า) · ang/bl = มุม/ความยาวดาบของแต่ละกร
    _phantom(ctx,cx,cy,sc,a,ang,bl){ if(a<=0.01) return; ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,cx,cy,36*sc,0.32*a,0); this._glow(ctx,cx,cy-24*sc,18*sc,0.28*a,1); ctx.restore();
      this._ell(ctx,cx,cy+6*sc,17*sc,26*sc,`rgba(96,10,26,${0.55*a})`); this._ell(ctx,cx,cy-8*sc,23*sc,9*sc,`rgba(128,16,34,${0.5*a})`); this._ell(ctx,cx,cy-31*sc,9*sc,10*sc,`rgba(150,22,40,${0.8*a})`);
      for(let i=-2;i<=2;i++) this._line(ctx,cx+i*5*sc,cy-40*sc,cx+i*8*sc,cy-(50+(2-Math.abs(i))*4)*sc,1,i?2:0,a*0.9);
      for(let k=0;k<6;k++){ const side=k<3?-1:1, sx=cx+side*17*sc, sy=cy-10*sc+(k%3)*9*sc, an=ang[k], hx=sx+Math.cos(an)*28*sc, hy=sy+Math.sin(an)*28*sc;
        this._line(ctx,sx,sy,hx,hy,0,2,a*0.75); this._line(ctx,sx,sy+1,hx,hy+1,0,3,a*0.75); this._blade(ctx,hx,hy,hx+Math.cos(an)*bl[k],hy+Math.sin(an)*bl[k],3.2*sc,a*0.9); } }
    _phImg(ctx,img,cx,bottom,a,sc=1,add=0.12){ if(!img||a<=0.01) return; const w=Math.round(img.width*sc), h=Math.round(img.height*sc), x=Math.round(cx-w/2), y=Math.round(bottom-h); ctx.save(); ctx.imageSmoothingEnabled=false; ctx.globalAlpha=a; ctx.drawImage(img,x,y,w,h); if(add>0){ ctx.globalCompositeOperation='lighter'; ctx.globalAlpha=add*a; ctx.drawImage(img,x,y,w,h); } ctx.restore(); }
    _washArms(t){ const AT=this._armT(), UP=[-2.75,-2.35,-1.95,-0.95,-0.6,-0.25], cx=CX-34, cy=FY-50, sc=1.1, ang=[], bl=[];
      for(let k=0;k<6;k++){ const side=k<3?-1:1, sx=cx+side*17*sc, sy=cy-10*sc+(k%3)*9*sc, hx=sx+Math.cos(UP[k])*28*sc, hy=sy+Math.sin(UP[k])*28*sc, thit=Math.atan2(this.TY-hy,this.TX-hx), L=Math.max(34,Math.hypot(this.TX-hx,this.TY-hy)-4), q=clamp((t-(AT[k]-0.12))/0.12);
        ang.push(lerp(UP[k]+Math.sin(t*6+k)*0.05,thit,ei(q))); bl.push(lerp(34,L,ei(q))); } return {cx,cy,sc,ang,bl}; }
    _shield(ctx,x,y,a,t){ const sh=Math.sin(t*20)>0.8?1:0; for(let r=0;r<15;r++){ const w=r<9?7:Math.max(1,7-(r-8)); for(let k=-w;k<=w;k++){ const e=Math.abs(k)===w||r===0||r===14; this._px(ctx,x+k,y+r,1,e?1:(k<0?3:4),a); } }
      this._line(ctx,x-2,y+1,x+1,y+6,0,0,a); this._line(ctx,x+1,y+6,x-1,y+9,0,0,a); this._line(ctx,x+1,y+6,x+4,y+8,0,0,a);
      this._line(ctx,x,y-7+sh,x,y-1+sh,0,1,a); this._line(ctx,x-3,y-4+sh,x,y-1+sh,0,1,a); this._line(ctx,x+3,y-4+sh,x,y-1+sh,0,1,a); }
    drawBack(ctx,sprite){
      if(!this.running) return; const t=this.t, sk=this.skill; this.screenFx.desat=0; this.screenFx.dim=0; this.screenFx.skyDim=0;
      if(sk==='wash') this._dark(ctx,0.5*clamp(t/0.15)*clamp((2.7-t)/0.6));
      else if(sk==='ground') this._dark(ctx,0.2*clamp(t/0.15)*clamp((1.9-t)/0.3));
      else if(sk==='split'||sk==='rake'||sk==='possess') this._dark(ctx,0.14*clamp(t/0.08)*clamp((0.9-t)/0.3));
      for(const c of this.cracks){ const age=t-c.t0; if(age<0) continue; const grow=clamp(age/0.3), cool=clamp(age/1.8), n=Math.max(1,(c.pts.length*grow)|0);
        for(let i=0;i<n-1;i++){ const a=c.pts[i],b=c.pts[i+1]; this._line(ctx,a[0],a[1]+1,b[0],b[1]+1,c.pal,5,(1-cool*0.5)*0.9); this._line(ctx,a[0],a[1],b[0],b[1],c.pal,cool<0.25?1:(cool<0.6?2:3),1-cool*0.7); } }
      if(sk==='wash'){ const a=clamp((t-0.02)/0.3)*(t<1.45?1:clamp(1-(t-1.45)/0.45));
        if(this.phantomImg){ const AT=this._armT(); let pop=0; for(const tt of AT) if(t>tt) pop=Math.max(pop,Math.exp(-(t-tt)*14)); const img=(t>=0.45&&this.phantomSlash)?this.phantomSlash:this.phantomImg; this._phImg(ctx,img,CX-26+(img===this.phantomSlash?8:0),FY+6+(1-clamp(t/0.3))*30,a*0.92,1+0.05*pop,0.1+0.25*pop); }
        else if(a>0.01){ const W=this._washArms(t), pc=W.cy+(1-clamp(t/0.3))*26; this._phantom(ctx,W.cx,pc,W.sc,a*0.75,W.ang,W.bl); }
        const q=clamp(t/0.3)*clamp((1.4-t)/0.3); if(q>0){ this._circ(ctx,CX-34,FY-2,34*q+3,0.28,0.85*q,t*1.6,16,0,1); this._circ(ctx,CX-34,FY-2,20*q+2,0.28,0.85*q,-t*2.2,9,1,0); } }
      if(sk==='fury'){ const q=clamp(t/0.4)*(this.stopAt!==null?clamp(1-(t-this.stopAt)/0.4):1), pu=0.5+0.5*Math.sin(t*4);
        if(q>0.01){ const ang=[],bl=[]; for(let k=0;k<6;k++){ ang.push([-2.6,-2.2,-1.8,-1.0,-0.6,-0.2][k]+Math.sin(t*1.6+k)*0.14); bl.push(30+Math.sin(t*2+k)*3); }
          if(this.phantomImg) this._phImg(ctx,this.phantomImg,CX-22,FY+4,q*(0.3+0.12*pu),0.85,0.2); else this._phantom(ctx,CX-26,FY-46,0.95,q*(0.28+0.12*pu),ang,bl);
          this._circ(ctx,CX,FY-2,28*q+3,0.3,0.9*q,t*1.2,14,0,1); this._circ(ctx,CX,FY-2,17*q+2,0.3,0.9*q,-t*1.8,8,1,0);
          ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,CX,FY-26,36,0.3*q*(0.7+0.3*pu),0); ctx.restore();
          const ox=this.offset.x, oy=this.offset.y; for(const [dx,dy] of [[-1,0],[1,0],[0,-1]]) this._ghost(ctx,sprite,ox+dx,oy+dy,q*(0.35+0.25*pu),'rgb(226,52,52)'); this._ghost(ctx,sprite,ox,oy-1,q*0.2*pu,'rgb(255,214,100)'); } }
      if(sk==='ground'){ const q=clamp((t-0.5)/0.3)*clamp((1.5-t)/0.35); if(q>0){ this._circ(ctx,this.TX,FY-2,54*q+2,0.28,0.9*q,t*0.8,24,0,1); this._circ(ctx,this.TX,FY-2,36*q+2,0.28,0.9*q,-t*1.2,14,1,0); ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,this.TX,FY-4,60*q,0.25*q,0); ctx.restore(); } }
      if(sk==='possess'){ const o=this.offset; if(t>0.1&&t<0.72){ const dashq=clamp((t-0.1)/0.12); const al=clamp(1-(t-0.22)/0.5)*0.6+(t<0.22?0.3:0);
          for(let k=1;k<=6;k++){ const gx=o.x-k*Math.min(12,o.x/6+2); if(gx<-2&&o.x<8) continue; this._ghost(ctx,sprite,Math.max(0,gx),o.y,al*(1-k/7)*0.9,k%2?'rgb(226,52,52)':'rgb(255,214,100)'); }
          if(t>0.1) for(const [dx,dy] of [[-1,0],[1,0],[0,-1]]) this._ghost(ctx,sprite,o.x+dx,o.y+dy,0.4*clamp(1-(t-0.22)/0.5),'rgb(226,52,52)'); } } }
    draw(ctx,sprite){
      if(!this.running) return; const t=this.t, sk=this.skill;
      for(const rg of this.rings){ if(rg.age<0) continue; const q=rg.age/rg.life, rad=rg.rad+(rg.rad2-rg.rad)*eo(q), a=(1-q)*clamp(q*7); for(let th=0;th<rg.th;th++){ const rr=rad-th, n=Math.max(24,Math.round(rr*2.4)); for(let i=0;i<n;i++){ const an=i/n*6.2832; this._px(ctx,rg.x+Math.cos(an)*rr,rg.y+Math.sin(an)*rr*rg.sq,rg.pal,th===0?(q<0.4?0:2):(q<0.5?3:4),a*(th===0?1:0.8)); } } }
      if(sk==='split'){ for(let i=0;i<2;i++){ const t0=0.04+i*0.07, P=this._xs(i); if(t>t0&&t<t0+0.5){ const head=clamp((t-t0)/0.14), tail=clamp((t-t0-0.1)/0.3), a=clamp(1-(t-t0-0.22)/0.28); this._slash(ctx,P[0],P[1],P[2],head,tail,7,a);
              if(head<1){ const p=this._bz(P[0],P[1],P[2],head); ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,p[0],p[1],14,0.6,2); ctx.restore(); } } }
        if(this._split){ const age=t-this._split.t0, x=this.TX, yt=-6, a=clamp(1-(age-0.5)/0.5), gap=lerp(0,7,eo(clamp(age/0.12)))*(1-clamp((age-0.35)/0.45)); if(a>0){
            ctx.save(); ctx.globalCompositeOperation='lighter'; for(let y=yt;y<FY;y+=6){ this._glow(ctx,x,y,12+gap,0.3*a,1); } ctx.restore();
            ctx.fillStyle=`rgba(26,2,8,${0.85*a})`; ctx.fillRect(Math.round(x-gap/2),yt,Math.max(1,Math.round(gap)),FY-yt); this._line(ctx,x-gap/2-1,yt,x-gap/2-1,FY-1,2,0,a); this._line(ctx,x+gap/2+1,yt,x+gap/2+1,FY-1,2,0,a); this._line(ctx,x-gap/2-2,yt,x-gap/2-2,FY-1,0,1,a*0.7); this._line(ctx,x+gap/2+2,yt,x+gap/2+2,FY-1,0,1,a*0.7); } } }
      if(sk==='rake'){ for(let i=0;i<2;i++){ const t0=0.04+i*0.07; if(t>t0&&t<t0+0.5){ const base=this._xs(i,32), head=clamp((t-t0)/0.12), tail=clamp((t-t0-0.08)/0.3), a=clamp(1-(t-t0-0.2)/0.3);
            for(let j=-1;j<=1;j++){ const off=j*11, P=base.map(p=>[p[0]+(i?off:-off)*0.7,p[1]+off*0.7]); this._slash(ctx,P[0],P[1],P[2],head,tail,3.4,a); } } }
        if(this._cut){ const age=t-this._cut.t0, q=eo(clamp(age/0.12)), a=clamp(1-(age-0.1)/0.3); if(a>0){ for(let k=-1;k<=1;k++) this._line(ctx,this.TX-30,this.TY+k*2,this.TX-30+130*q,this.TY+k*2,k?0:2,k?2:0,a*(k?0.6:1)); ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,this.TX,this.TY,32*(1-age*0.8),0.55*a,0); ctx.restore(); } }
        if(this._def){ const age=t-this._def.t0, a=clamp(age/0.1)*clamp((1.7-t)/0.4); if(a>0) this._shield(ctx,Math.round(this.TX),Math.round(this.TY-44-Math.min(6,age*18)),a,t); } }
      if(sk==='possess'){ if(this._cut){ const age=t-this._cut.t0, q=eo(clamp(age/0.1)), a=clamp(1-(age-0.12)/0.4); if(a>0){ const x=this.TX, y=this.TY; this._slash(ctx,[x-56,y+4],[x,y-6],[x+56,y+4],q,clamp((age-0.06)/0.3),8,a); this._slash(ctx,[x-34,y-30],[x+2,y-6],[x+34,y+30],clamp(q*1.1),clamp((age-0.08)/0.3),5,a*0.9);
            ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,x,y,36*(1-age*0.6),0.6*a,2); ctx.restore(); } } }
      if(sk==='wash'){ const AT=this._armT(), PH=[-0.9,0.9,-0.45,0.45,-1.3,0.0]; AT.forEach((tt,k)=>{ const age=t-tt; if(age<0||age>0.5) return; const x=this.TX,y=this.TY, c=Math.cos(PH[k]), s=Math.sin(PH[k]), r=44, P0=[x-c*r,y-s*r],P2=[x+c*r,y+s*r],P1=[x-s*6,y+c*6];
          this._slash(ctx,P0,P1,P2,clamp(age/0.08),clamp((age-0.08)/0.3),6,clamp(1-(age-0.2)/0.3)); });
        const age=t-1.35; if(age>0&&age<1.0){ const q=clamp(age/0.1), a=clamp(1-(age-0.2)/0.8), x=this.TX; ctx.save(); ctx.globalCompositeOperation='lighter'; for(let y=-6;y<FY;y+=5){ this._glow(ctx,x,y,22*q,0.3*a,0); this._glow(ctx,x,y,12*q,0.35*a,1); } ctx.restore();
          for(const s of [1,-1]) this._slash(ctx,[x-s*60,-6],[x,this.TY-6],[x+s*60,FY-2],clamp(q*1.1),clamp((age-0.1)/0.3),9,a); } }
      if(sk==='whirl'){ const sw=this._sw(t); if(sw){ const cy=SY+36, rx=64, ry=24, q=sw.on?sw.q:1, fade=sw.on?1:clamp(1-(t-sw.s0-sw.du)/0.2);
          for(let j=0;j<2;j++){ const A=Math.PI+q*6.2832+j*Math.PI, pal=j?0:1;
            for(let s=0;s<30;s++){ const an=A-s*0.085, fa=(1-s/30)*fade; if(fa<=0||q*6.2832-s*0.085<0) continue; const x0=CX+Math.cos(an)*rx*0.3, y0=cy+Math.sin(an)*ry*0.3, x1=CX+Math.cos(an)*rx, y1=cy+Math.sin(an)*ry; this._line(ctx,x0,y0,x1,y1,s<2?2:pal,s<2?0:(s<8?1:3),Math.min(1,fa*1.8)); }
            const hx=CX+Math.cos(A)*rx, hy=cy+Math.sin(A)*ry; ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,hx,hy,18,0.6*fade,pal?0:1); ctx.restore(); this._disc(ctx,hx,hy,3,0.1,fade,2); } } }
      if(sk==='ground'){ const q=clamp((t-0.5)/0.3)*clamp((1.5-t)/0.35);
        if(q>0&&this.rocks.length){ for(let k=0;k<8;k++){ const a=this.rocks[k], b=this.rocks[(k+3)%8]; this._line(ctx,a.x,a.gy-2,b.x,b.gy-2,k%2?1:0,k%2?1:2,0.55*q); } }
        for(const rk of this.rocks){ const pre=rk.land-t, fade=clamp(1-(t-1.5)/0.3); if(fade<=0) continue;
          if(pre>0&&pre<0.4){ const qq=1-pre/0.4, ty=lerp(-34,rk.gy,ei(clamp(qq))); this._line(ctx,rk.x,ty-30,rk.x,ty-60,0,3,0.4); this._blade(ctx,rk.x,ty-30,rk.x,ty,3.4,1); this._line(ctx,rk.x-4,ty-30,rk.x+4,ty-30,1,0,1); ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,rk.x,ty-12,12,0.35,0); ctx.restore(); }
          else if(pre<=0){ const pu=0.6+0.4*Math.sin(t*14+rk.seed), gy=rk.gy; this._blade(ctx,rk.x,gy-22,rk.x,gy+2,3.4,fade); this._line(ctx,rk.x-5,gy-22,rk.x+5,gy-22,1,0,fade); this._line(ctx,rk.x-5,gy-23,rk.x+5,gy-23,1,2,fade); this._line(ctx,rk.x,gy-24,rk.x,gy-30,0,3,fade); this._disc(ctx,rk.x,gy-31,1.6,0.2,fade,1);
            ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,rk.x,gy-12,14,0.3*pu*fade,0); ctx.restore(); } }
        if(t>0.95&&t<1.5){ const a=clamp(1-(t-0.95)/0.55), q=clamp((t-0.95)/0.08); ctx.save(); ctx.globalCompositeOperation='lighter'; for(const rk of this.rocks){ for(let y=FY-4;y>FY-4-86*q;y-=7){ this._glow(ctx,rk.x,y,9,0.3*a,0); this._glow(ctx,rk.x,y,5,0.3*a,1); } } ctx.restore(); }
        if(t>1.05&&t<1.6){ const a=clamp(1-(t-1.05)/0.5); ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,this.TX,FY-14,70,0.5*a,0); this._glow(ctx,this.TX,FY-14,38,0.5*a,2); ctx.restore(); } }
      for(const f of this.flares){ const q=f.age/f.life, L=f.L*(0.4+q*0.9), a=(1-q); for(let k=0;k<8;k++){ const an=k*0.7854, len=L*(k%2?0.5:1); for(let s=2;s<len;s++){ this._px(ctx,f.x+Math.cos(an)*s,f.y+Math.sin(an)*s*0.9,f.pal,s<len*0.5?0:1,a*(1-s/len)); } }
        if(f.cross){ this._line(ctx,f.x-L*1.7,f.y,f.x+L*1.7,f.y,f.pal,0,a); this._line(ctx,f.x,f.y-L*1.1,f.x,f.y+L*1.1,f.pal,0,a); } }
      ctx.save(); ctx.globalCompositeOperation='lighter';
      const nf=this.parts.reduce((n,p)=>n+(p.k==='f'),0), df=Math.min(1,150/Math.max(1,nf)); for(const p of this.parts){ if(p.k!=='f') continue; const q=p.age/p.life; this._disc(ctx,p.x,p.y,Math.max(0.6,p.r*Math.pow(1-q,0.6)),q,Math.min(1,(1-q)*1.5)*0.62*df,p.pal||0); }
      ctx.restore();
      for(const p of this.parts){ const q=p.age/p.life;
        if(p.k==='s'){ this._px(ctx,p.x,p.y,p.pal||0,q<0.4?0:(q<0.7?1:2),1-q); this._px(ctx,p.x-p.vx*0.02,p.y-p.vy*0.02,p.pal||0,2,0.7*(1-q)); }
        else if(p.k==='d'){ const cc=DCOL[p.col||0]; ctx.fillStyle=`rgba(${cc},${1-q*0.6})`; ctx.fillRect(Math.round(p.x),Math.round(p.y),p.r,p.r); }
        else if(p.k==='a'){ const cc=p.col===3?'255,220,120':'226,52,52'; ctx.fillStyle=`rgba(${cc},${1-q*0.7})`; ctx.fillRect(Math.round(p.x),Math.round(p.y),p.r,p.r); this._px(ctx,p.x+1,p.y-1,2,0,(1-q)*0.8); }
        else if(p.k==='x'){ const an=p.ph+p.age*8, x=p.x+Math.cos(an)*12, y=p.y+Math.sin(an)*3.5, z=Math.sin(an)>0?1:0.6, a=Math.min(1,(1-q)*3)*z; this._px(ctx,x,y,2,0,a); for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]) this._px(ctx,x+dx,y+dy,2,2,a*0.8); this._px(ctx,x+2,y,2,3,a*0.5); this._px(ctx,x-2,y,2,3,a*0.5); } }
      if(this.flash>0&&!this.hostScreenFx){ ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.fillStyle=`rgba(${TINT[sk]},${0.4*Math.min(1,this.flash)})`; ctx.fillRect(-8,-8,this.W+16,this.H+16); ctx.restore(); }
    }
  }
  root.DualAsuraVfx=DualAsuraVfx; if(typeof module!=='undefined') module.exports={DualAsuraVfx,TIPS};
})(typeof window!=='undefined'?window:globalThis);
