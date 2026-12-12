// ShamanVfx "หมอผี" — เอฟเฟกต์สกิลหมอผี (Canvas 2D พิกเซลอาร์ต · 1 หน่วย = 1 พิกเซลโลกเกม)
//   'kuman'    s1  เรียกกุมารทอง          : ย่อทุบคฑาลงพื้น วงอาคมทองเปิด กุมารทองผุดขึ้นมา เดินไปฟันเป้า แล้วหายไป
//   'phong'    s2  ลูกไฟผีโพง             : ชาร์จไฟผีที่ปลายคฑา ปล่อยลูกไฟโค้งใส่เป้าเดี่ยว ระเบิดไฟส้ม+วิญญาณฟ้า
//   'phrai'    s3  ฝูงผีพราย              : ผีพราย 5 ตนพุ่งจากปลายคฑา วนรอบเป้า แล้วโฉบกัดทีละตน ปิดท้ายระเบิดรวม
//   'guard'    s7  ผีเฝ้ากาย (บัฟ)         : ผีเฝ้ากายโคจรรอบตัว โดมวิญญาณฟ้าบาง ๆ · opts.loop=true ค้างจนสั่ง fx.stop()
//   'horde'    s8  ปลุกผีพรายฝูง          : ทุบพื้น วงอาคมฟ้า ผีพราย 3 ตนผุดขึ้นมาลอยเฝ้า แล้วพุ่งใส่เป้า
//   'vengeful' s9  วิญญาณอาฆาต            : หัวผี 6 ตนพุ่งเป็นพัดไล่เป้าทั่วแนว (ตามเป้า) ทิ้งหางวิญญาณ
//   'pop'      s10 พิธีเรียกปอบ (ไม้ตาย)   : ฟ้ามืด วงพิธีแดง ปอบยักษ์ผุดขึ้นหลังเป้า ตะปบกวาดทุกตัว แล้วสลาย
//   'talisman' s11 ยันต์สะกดผี (บัฟผี)     : ขว้างยันต์ แตกเป็น 4 โคจรรอบผี แล้วประทับเป็นออร่าแดงทอง · opts.loop=true
// ผืนผ้าใบ w×h (ค่าเริ่ม 192x112; ควรกว้างอย่างน้อย CX+reach+16) · ตัวละคร (เซลล์ 64) วางที่ (CX-32+offset.x, SY+offset.y) · CX=72 SY=35 เท้า y=88 · ท้องฟ้าคือ y 0..88
// opts: {targets:[{x,y}], tilePx(32), reach(7 ช่อง), hostScreenFx, w, h, loop, showSummon, assets:{kuman:Image,kumanMeta}, onHit:(e)=>{}}
//   targets = ศัตรูจริง x=พิกเซลข้างหน้า(+)/หลัง(−)ตัวละคร, y=ความสูงกลางตัวเหนือพื้น · เป้าหลัก = ตัวที่ใกล้สุดข้างหน้า
//   onHit({skill,index,x,y,power,t}) เรียกตรงจังหวะที่เอฟเฟกต์โดนเป้า → ให้เกมหักเลือด/เลขดาเมจตรงนี้ (index 0 = เป้าหลัก)
// ใช้: fx.start(); ทุกเฟรม: fx.update(dt); ctx.translate(fx.shake.x,fx.shake.y); fx.drawBack(ctx);
//   วาดตัวละคร (ตำแหน่ง + fx.offset, เฟรมท่า IDX[fx.poseKey()] จากแถบ 16 เฟรม) แล้ว fx.draw(ctx) · hostScreenFx=true → อ่าน fx.screenFx {flash,tint,desat,dim,skyDim} ไปวาดทั้งจอเอง
// ท่าที่ใช้ (แถบ 16 เฟรม ทุกท่าหันขวา): IDLE PREP LOW LOW2 CAST CAST2 RAISE RAISE2 POINT POINT2 THRUST THRUST2 SWING SWING2 THROW THROW2 · ตำแหน่งมือ/ปลายคฑาอยู่ในตาราง HP
// @ts-nocheck — พอร์ตจาก art/vfx/shaman/shaman_vfx.js (shaman_skills_pack ผู้ใช้ส่ง 2026-10-28) · ใช้ร่วม client (วาด) และ server (จำลองหาเวลาโดนเป้า ไม่วาด)
// แก้จากต้นฉบับ: primaryFirst (ลำดับเป้าตาม server) · เลขเป้าตอนโดน (ต้นฉบับได้ -1) · onSummon มีเวลา t · showSummon:false = ไม่มีกุมารในเอฟเฟกต์ (ใช้กุมารจริงจาก server)
const __root = {};
(function (root) {
  const CX=72, FY=88, CELL=64, FEET=53, SY=FY-FEET, W0=192, H0=112;
  const IDX={IDLE:0,PREP:1,LOW:2,LOW2:3,CAST:4,CAST2:5,RAISE:6,RAISE2:7,POINT:8,POINT2:9,THRUST:10,THRUST2:11,SWING:12,SWING2:13,THROW:14,THROW2:15};
  // จุดมือ/ปลายคฑา (x,y ในเซลล์ 64×64)
  const HP={IDLE:[47,13],PREP:[43,13],LOW:[42,12],LOW2:[53,46],CAST:[18,33],CAST2:[13,33],RAISE:[48,12],RAISE2:[50,11],POINT:[52,33],POINT2:[51,33],THRUST:[54,38],THRUST2:[57,36],SWING:[11,18],SWING2:[52,43],THROW:[20,40],THROW2:[59,33]};
  const PAL=[
    [[255,255,235],[255,246,170],[255,214,80],[238,164,36],[176,98,22],[104,54,16]],      // 0 ทอง
    [[240,255,245],[190,255,225],[100,235,185],[44,176,150],[20,98,104],[10,48,62]],      // 1 ไฟพราย เขียวอมฟ้าซีด
    [[255,255,235],[255,236,150],[255,170,60],[240,100,30],[170,50,20],[90,24,14]],       // 2 ไฟผีโพง
    [[255,232,222],[255,160,140],[232,64,64],[170,30,42],[100,16,32],[50,8,20]],          // 3 แดงยันต์/เลือด
    [[214,196,240],[150,112,204],[104,62,154],[62,32,104],[38,18,66],[18,8,36]],
    [[236,230,220],[176,168,158],[124,116,110],[78,72,70],[44,40,42],[22,20,22]] ];        // 5 เถ้าถ่าน        // 4 ม่วงหมอก
  const DUR={kuman:3.6,phong:2.2,phrai:3.3,guard:3.4,horde:2.7,vengeful:3.4,pop:4.7,talisman:3.4};
  const NAME={kuman:'เรียกกุมารทอง',phong:'ลูกไฟผีโพง',phrai:'ฝูงผีพราย',guard:'ผีเฝ้ากาย (บัฟ)',horde:'ปลุกผีพรายฝูง',vengeful:'วิญญาณอาฆาต',pop:'พิธีเรียกปอบ',talisman:'ยันต์สะกดผี (บัฟผี)'};
  const TINT={kuman:'255,226,150',phong:'255,190,120',phrai:'190,230,255',guard:'190,230,255',horde:'170,215,255',vengeful:'255,170,170',pop:'200,150,230',talisman:'255,200,170'};
  const LOOPS={guard:1,talisman:1}; const EXT={};   // EXT = สกิลที่ลงทะเบียนเพิ่ม (ShamanVfx.register · shaman_v3_pack)
  // ข้ามช่วงชาร์จ: เริ่มไทม์ไลน์ที่จังหวะก่อนปล่อยสกิลเล็กน้อย → ใช้สกิลปุ๊บออกปั๊บ (ท่ามือยังเป็นท่ายื่น/ทุบ/โยนของสกิลนั้น)
  const SKIP={kuman:0.44,phong:0.5,phrai:0.48,guard:0.3,horde:0.44,vengeful:0.54,pop:1.1,talisman:0.4};
  const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)), lerp=(a,b,q)=>a+(b-a)*q, eo=q=>1-Math.pow(1-q,3), ei=q=>q*q*q, eio=q=>q<.5?4*q*q*q:1-Math.pow(-2*q+2,3)/2;
  const eob=q=>{const c1=1.70158,c3=c1+1;return 1+c3*Math.pow(q-1,3)+c1*Math.pow(q-1,2);};
  function rng(seed){ let a=seed>>>0; return ()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
  const STY=PAL.map(P=>P.map(c=>Array.from({length:9},(_,k)=>`rgba(${c[0]},${c[1]},${c[2]},${k/8})`)));
  const fs=(pi,i,a)=>STY[pi][Math.max(0,Math.min(5,i))][Math.max(0,Math.min(8,Math.round(a*8)))];
  const GP={h:'#0e2a2a',H:'#1f5a54',w:'#e6fff0',W:'#9af0c8',B:'#3cb89a',b:'#1f7a78',K:'#0c1830',g:'#e2b34a',r:'#ff4a4a',y:'#fff0a0',o:'#ff9a3a'};
  const PHRAI=["....hhhhh....","...hhHHHhh...","..hHwwwwwHh..","..hwwwwwwwh..","..hwKwwwKwh..","..hwwwmwwwh..","..hHwwwwwHh..","..hH.wWw.Hh..","...H.wWw.H...","...H.WWW.H...","....wWWWw....",".....WBW.....",".....BBB.....","......B......","......b......"];
  const GPS={w:'#efe6cc',B:'#c9b98e',b:'#8a7a5a',K:'#160a14',r:'#ff4a4a',c:'#3a2c22',g:'#e8b84a',G:'#a8741c',o:'#ff9a3a'};
  const SKULLS=[
    ["..wwwww..",".wwwwwww.","wwwwwwwww","wKKwwwKKw","wKKwwwKKw",".wwwKwww.","..wwwww..","..wKwKw..","..bwbwb.."],
    ["B...........B","Bb.........bB",".Bb.wwwww.bB.","..bwwwwwwwb..","..wwwwwwwww..","..wKKwwwKKw..","..wKrwwwrKw..","...wwwKwww...","....wwwww....","....wKwKw....","....bwbwb...."],
    ["..wwcww..",".wwwcwww.","wwwwcwwww","wKKwcwwww","wKKwwwKrw",".wwwKwww.","..wwcww..","..wKwKw..","..bwbwb.."],
    ["g.g.g.g.g.g","ggggggggggg","GGGGGGGGGGG",".wwwwwwwww.",".wKKwwwKKw.",".wKKwwwKKw.","..wwwKwww..","...wwwww...","...wgwgw...","...bwgwb..."],
    ["....g....","...ggg...","..wwwww..",".wwwwwww.","wwwwwwwww","wKKwwwKKw","wKrwwwrKw",".wwwwwww.","..wKwKw..","...bbb..."] ];
  const WISP=["..wwwww..",".wWWWWWw.","wWWWWWWWw","wWrWWWrWw","wWWWWWWWw","wWWKKKWWw",".wWWWWWw.","..wwWWw.."];
  const GUARD=["...gggg...","..gwwwwg..",".gwwwwwwg.",".gwKwwKwg.",".gwwwwwwg.","..wwwwww..","..wWwwWw..","..WWwwWW..","...WWWW...","....WW...."];
  const GLY=[["01110","10001","00100","10101","01110"],["11110","00001","01110","10000","01111"],["00100","11111","00100","01110","10101"],["10001","11111","00100","11111","10001"],["01110","10101","11111","00100","01010"],["11011","00100","11111","10101","01110"],["10101","01110","11111","01110","10101"]];
  const SKULL=["..bbbbb..",".bbbbbbb.","bbKbbbKbb","bbKbbbKbb",".bbbKbbb.","..bbbbb..","..bKbKb.."];
  class ShamanVfx {
    constructor(skill='kuman', seed=5, opts={}){ this.skill=skill; this.seed=seed; this.loop=opts.loop!==undefined?!!opts.loop:!!LOOPS[skill]; this.running=false; this.shake={x:0,y:0}; this.offset={x:0,y:0}; this.spriteAlpha=1; this.onHit=opts.onHit||null; this.onSummon=opts.onSummon||null; this.opts_noskip=!!opts.charge;
      this.W=opts.w||W0; this.H=opts.h||H0; this.tilePx=opts.tilePx||32; this.reach=opts.reach||7*this.tilePx; this.hostScreenFx=!!opts.hostScreenFx; this.showSummon=opts.showSummon!==false; this.primaryFirst=!!opts.primaryFirst; this.noHitStop=!!opts.noHitStop;   /* เกม: ไม่หน่วงเวลาตอนโดน → เวลาโมดูล = เวลาจริง (server คิดดาเมจจากเวลานี้) */
      this.assets=opts.assets||ShamanVfx.assets||{}; this.screenFx={flash:0,tint:'255,236,190',desat:0,dim:0,skyDim:0}; this.setTargets(opts.targets); this.reset(); }
    static get DURATION(){ return DUR; } static get NAMES(){ return NAME; } static get SIZE(){ return {w:W0,h:H0,cx:CX,sy:SY,cell:CELL,fy:FY}; } static get SKIP(){ return SKIP; } static get IDX(){ return IDX; } static get HP(){ return HP; }
    setTargets(list){ if(this.primaryFirst&&list&&list.length){ const L=list.map(t=>({x:clamp(t.x,-24,this.reach),y:t.y})); this.prim=L[0]; this.TX=CX+L[0].x; this.TY=FY-L[0].y; this.others=L.slice(1).map(t=>({x:CX+t.x,y:FY-t.y})); return; }
      let L=(list&&list.length?list:[{x:44,y:24}]).filter(t=>t.x>-24&&t.x<=this.reach); if(!L.length) L=[{x:Math.min(44,this.reach),y:24}];
      const fwd=L.filter(t=>t.x>=0).sort((a,b)=>a.x-b.x), back=L.filter(t=>t.x<0); const prim=(fwd[0]||back[0]); const rest=L.filter(t=>t!==prim);
      this.prim=prim; this.TX=CX+prim.x; this.TY=FY-prim.y; this.others=rest.map(t=>({x:CX+t.x,y:FY-t.y})); }
    _T(){ return [{x:this.TX,y:this.TY}].concat(this.others); }
    reset(){ this._pk='IDLE'; this._pkPrev='IDLE'; this._pkT=0; this._sx=0; this._sy=0; this.r=rng(this.seed); this.t=0; this.parts=[]; this.rings=[]; this.flares=[]; this.lines=[]; this.fired={}; this.acc={}; this.flash=0; this.shAmp=0; this.hs=0; this.stopAt=null; this.hits=[]; this.s={}; this.running=false;
      this.screenFx.flash=0; this.screenFx.dim=0; this.screenFx.skyDim=0; this.screenFx.desat=0; this.shake.x=this.shake.y=0; this.offset.x=this.offset.y=0; this.spriteAlpha=1; this._init(); }
    start(){ this.reset(); this.t=(this.opts_noskip?0:SKIP[this.skill]||0); this.running=true; }
    stop(){ if(this.running&&this.stopAt===null) this.stopAt=this.t; }
    get active(){ return this.running; } get duration(){ return this.loop?Infinity:DUR[this.skill]; }
    once(k,tt){ if(this.t>=tt&&!this.fired[k]){ this.fired[k]=1; return true;} return false; }
    rate(k,hz,dt,fn){ this.acc[k]=(this.acc[k]||0)+hz*dt; while(this.acc[k]>=1){ this.acc[k]-=1; fn(); } }
    // ---------- ท่า ----------
    poseKey(){ const t=this.t, s=this.skill; { const E=EXT[s]; if(E&&E.pose) return E.pose.call(this,t); }
      if(s==='kuman'||s==='horde'){ if(t<0.1) return 'PREP'; if(t<0.48) return 'LOW'; if(t<1.1) return 'LOW2'; }
      else if(s==='phong'){ if(t<0.1) return 'PREP'; if(t<0.72) return 'POINT'; if(t<1.1) return 'POINT2'; }
      else if(s==='phrai'){ if(t<0.1) return 'PREP'; if(t<0.5) return 'THRUST'; if(t<0.95) return 'THRUST2'; }
      else if(s==='guard'){ if(t<0.1) return 'PREP'; if(t<0.5) return 'CAST'; if(t<0.95) return 'CAST2'; }
      else if(s==='vengeful'){ if(t<0.1) return 'PREP'; if(t<0.6) return 'POINT'; if(t<1.05) return 'POINT2'; }
      else if(s==='pop'){ if(t<0.1) return 'PREP'; if(t<1.3) return 'RAISE'; if(t<1.95) return 'RAISE2'; if(t<2.4) return 'THRUST'; if(t<3.2) return 'THRUST2'; }
      else if(s==='talisman'){ if(t<0.1) return 'PREP'; if(t<0.45) return 'THROW'; if(t<0.95) return 'THROW2'; }
      return 'IDLE'; }
    _pose(){ const t=this.t, o=this.offset, s=this.skill; o.x=0; o.y=0; this.spriteAlpha=1; { const E=EXT[s]; if(E){ if(E.offset) E.offset.call(this,t,o); return; } }
      if(s==='kuman'||s==='horde'){ if(t>0.48&&t<0.8) o.y=Math.round(1.4*Math.sin(Math.PI*clamp((t-0.48)/0.32))); }
      else if(s==='phong'){ if(t>0.72&&t<1.0) o.x=-Math.round(2*Math.sin(Math.PI*clamp((t-0.72)/0.28))); }
      else if(s==='pop'){ if(t<1.3) o.y=-Math.round(Math.abs(Math.sin(t*3.2))*1.2); else if(t>1.95&&t<2.4) o.x=Math.round(2*Math.min(1,(t-1.95)/0.12)); }
      else if(s==='guard'||s==='talisman'){ o.y=Math.round(Math.sin(t*3)*0.5); } }
    // ผสมท่า: คืน {from,to,mix} — วาดเฟรม from ก่อน แล้ววาดเฟรม to ทับด้วย alpha=mix (มี mix<1 เฉพาะ ~80ms แรกหลังเปลี่ยนท่า) ทำให้ท่าไม่กระตุก
    poseBlend(){ const to=this.poseKey(), from=this._pkPrev||'IDLE'; const m=this._pk===to?clamp((this._pkT||0)/0.08):1; return {from,to,mix:m<1?(m*m*(3-2*m)):1}; }
    hand(){ const m=HP[this.poseKey()]||HP.IDLE; return [CX-32+m[0]+this.offset.x, SY+m[1]+this.offset.y]; }
    // ---------- ระบบอนุภาค ----------
    puff(x,y,vx,vy,r,life,g=-30,k='f',pal=0){ this.parts.push({x,y,vx,vy,r,life,age:0,g,k,pal}); }
    burst(x,y,n,sp,r0=3,r1=6,up=0,life=0.6,pal=0){ const R=this.r; for(let i=0;i<n;i++){ const a=R()*6.2832, s=sp*(0.25+R()*0.85); this.puff(x+(R()-.5)*4,y+(R()-.5)*4,Math.cos(a)*s,Math.sin(a)*s*0.85-up,r0+R()*(r1-r0),life*(0.6+R()*0.6),-10,'f',pal); } }
    sparks(x,y,n,sp,up=20,pal=0){ const R=this.r; for(let i=0;i<n;i++){ const a=R()*6.2832, s=sp*(0.3+R()*0.9); this.parts.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-up,g:200,age:0,life:0.35+R()*0.5,k:'s',r:1,pal}); } }
    glyphs(x,y,n,sp,pal=1){ const R=this.r; for(let i=0;i<n;i++) this.parts.push({x:x+(R()-.5)*14,y:y+(R()-.5)*10,vx:(R()-.5)*sp,vy:-(14+R()*sp*0.6),g:-6,age:0,life:0.9+R()*0.6,k:'g',pal,ph:R()*6}); }
    skulls(x,y,n,pal=1,sp=30){ const R=this.r; for(let i=0;i<n;i++) this.parts.push({x:x+(R()-.5)*sp,y:y+(R()-.5)*8,vx:(R()-.5)*14,vy:-(14+R()*22),g:-3,age:0,life:1.0+R()*0.7,k:'k',pal}); }
    smoke(x,y,n,pal=4,spread=10,up=18,life=1.1){ const R=this.r; for(let i=0;i<n;i++) this.parts.push({x:x+(R()-.5)*spread,y:y+(R()-.5)*3,vx:(R()-.5)*8,vy:-(up*0.4+R()*up),g:-4,age:0,life:life*(0.6+R()*0.6),k:'m',r:3+R()*4,pal}); }
    ring(x,y,rad,rad2,sq,life,th=2,pal=0,delay=0){ this.rings.push({x,y,rad,rad2,sq,life,age:-delay,th,pal}); }
    flare(x,y,L,life,pal=0,cross=true){ this.flares.push({x,y,L,life,age:0,pal,cross}); }
    trail(x0,y0,x1,y1,fn){ const n=Math.max(1,Math.ceil(Math.hypot(x1-x0,y1-y0)/1.6)); for(let i=1;i<=n;i++) fn(lerp(x0,x1,i/n),lerp(y0,y1,i/n),i/n); }
    _hit(i,x,y,power){ const e={skill:this.skill,index:i,x:x-CX,y:FY-y,power,t:this.t}; this.hits.push(e); if(this.onHit) this.onHit(e); }
    _flash(a,hs=0,sh=0){ this.flash=Math.max(this.flash,a); if(!this.noHitStop) this.hs=Math.max(this.hs,hs); this.shAmp=Math.max(this.shAmp,sh); }
    _smallImpact(x,y,pal=1){ this.burst(x,y,10,70,1.8,3.6,8,0.35,pal); this.sparks(x,y,10,110,14,pal); this.flare(x,y,13,0.14,pal); }
    _bigImpact(x,y,pal=2){ this.burst(x,y,40,130,2.5,6,10,0.7,pal); this.sparks(x,y,34,200,24,pal); this.ring(x,y,3,46,1,0.42,3,0); this.ring(x,y,3,34,1,0.5,2,pal); this.ring(x,FY-1,3,70,0.3,0.5,2,pal); this.flare(x,y,40,0.34,0); this.flare(x,y,22,0.24,pal,false); }
    // ---------- init ต่อสกิล ----------
    _init(){ const s=this.s, R=this.r; s.S=[CX+30,FY-1]; s.gh=[]; s.kum={st:'none',t0:0,x:CX+30,row:'idle',f:0}; if(EXT[this.skill]){ if(EXT[this.skill].init) EXT[this.skill].init.call(this); return; }
      if(this.skill==='phrai'){ const T=this._T(); for(let i=0;i<5;i++) s.gh.push({i,ti:i%T.length,tgt:T[i%T.length],t0:0.53+i*0.07,x:0,y:0,vx:0,vy:0,ph:R()*6.28,hist:[],state:0,bite:1.55+i*0.15,dir:1}); }
      if(this.skill==='horde'){ const base=[[CX+22,FY+6],[CX+60,FY+2],[CX+41,FY-9]]; const T=this._T(); for(let i=0;i<3;i++) s.gh.push({i,tgt:T[i%T.length],bx:base[i][0],by:base[i][1],t0:0.78+i*0.14,x:base[i][0],y:base[i][1],ph:R()*6.28,hist:[],state:0,go:2.0+i*0.2,dir:1}); }
      if(this.skill==='vengeful'){ const T=this._T(); for(let i=0;i<6;i++) s.gh.push({i,ti:i%T.length,tgt:T[i%T.length],t0:0.62+i*0.06,x:0,y:0,vx:0,vy:0,hist:[],state:0,hitT:null,ang:lerp(-1.35,0.05,i/5)}); }
      if(this.skill==='pop'){ s.pop={x:(this.assets&&this.assets.popAnim)?Math.max(CX+26,this.TX-34):this.TX+12,s:0,sw:0}; s.mist=0; }
      if(this.skill==='guard'){ s.q=0; }
      if(this.skill==='talisman'){ s.tal=[]; s.stamp=0; s.aura=0; s.S=[CX+34,FY]; s.kum.x=CX+34; s.kum.st='stand'; s.kum.t0=-9; } }
    // ---------- update ----------
    update(dt){
      if(!this.running) return;
      let n=Math.max(1,Math.ceil(dt/0.0167)); for(let k=0;k<n;k++) this._step(dt/n);
    }
    _step(dt){
      if(!this.running) return;
      let d=dt; if(this.hs>0){ const f=0.08+0.92*(1-clamp(this.hs/0.07)); this.hs-=dt; d=dt*f; }
      this.t+=d; const t=this.t; this._pose(); { const pk=this.poseKey(); if(pk!==this._pk){ this._pkPrev=this._pk||'IDLE'; this._pk=pk; this._pkT=0; } else this._pkT=(this._pkT||0)+dt; }
      this.flash=Math.max(0,this.flash-dt/0.22); this.screenFx.flash=Math.min(1,this.flash); this.screenFx.tint=TINT[this.skill]; this.shAmp*=Math.pow(0.0008,dt); const sa=this.shAmp; this._sx=(this._sx||0)+((this.r()-.5)*2*sa-(this._sx||0))*0.45; this._sy=(this._sy||0)+((this.r()-.5)*2*sa*0.7-(this._sy||0))*0.45; this.shake.x=Math.round(this._sx); this.shake.y=Math.round(this._sy);
      for(const p of this.parts){ p.age+=d; p.x+=p.vx*d; p.y+=p.vy*d; p.vy+=p.g*d; if(p.k==='s'&&p.y>FY-1&&p.vy>0){ p.y=FY-1; p.vy*=-0.3; p.vx*=0.6; } }
      this.parts=this.parts.filter(p=>p.age<p.life); for(const r of this.rings) r.age+=d; this.rings=this.rings.filter(r=>r.age<r.life); this.flares=this.flares.filter(f=>(f.age+=d)<f.life);
      if(this.skill!=='pop'&&!(EXT[this.skill]&&EXT[this.skill].ownDim)){ const e=clamp(t/0.4)*(this.loop?(this.stopAt!==null?clamp(1-(t-this.stopAt)/0.4):1):clamp((DUR[this.skill]-t)/0.5)); this.screenFx.dim=0.34*e; this.screenFx.skyDim=0.3*e; }
      this.rate('fog',26,d,()=>{ const R=this.r; this.parts.push({x:CX+(R()-.5)*70,y:FY-1-R()*3,vx:(R()-.5)*10,vy:-(3+R()*8),g:-1,age:0,life:1.2+R()*0.8,k:'m',r:3+R()*3,pal:4}); });
      if(EXT[this.skill]) EXT[this.skill].update.call(this,dt,d,t); else ({kuman:this._uKuman,phong:this._uPhong,phrai:this._uPhrai,guard:this._uGuard,horde:this._uHorde,vengeful:this._uVengeful,pop:this._uPop,talisman:this._uTalisman})[this.skill].call(this,dt,d,t);
      const end=this.loop?(this.stopAt!==null&&t>=this.stopAt+0.45):t>=DUR[this.skill];
      if(end){ this.running=false; this.offset.x=this.offset.y=0; this.shake.x=this.shake.y=0; this.spriteAlpha=1; this.screenFx.dim=0; this.screenFx.skyDim=0; }
    }
    // ===== 1 เรียกกุมารทอง =====
    _uKuman(dt,d,t){ const R=this.r, s=this.s, K=s.kum; const [hx,hy]=this.hand();
      if(t>0.1&&t<0.5){ const k=clamp((t-0.1)/0.4); this.rate('cg',40+110*k,d,()=>{ const a=R()*6.2832, rr=10+R()*12; this.parts.push({x:hx+Math.cos(a)*rr,y:hy+Math.sin(a)*rr*0.8,vx:-Math.cos(a)*rr*4,vy:-Math.sin(a)*rr*3.2,g:0,age:0,life:0.25,k:'f',r:1+R()*1.4,pal:R()<0.5?0:2}); }); }
      if(this.once('slam',0.5)){ this._flash(0.3,0.04,3); this.sparks(hx,FY-3,22,130,30,0); this.ring(hx,FY-1,2,30,0.3,0.4,2,0); this.glyphs(s.S[0],FY-6,14,40,3); this.skulls(s.S[0],FY-8,3,0,26); }
      if(t>0.5&&t<1.1) this.rate('gr',60,d,()=>{ const a=R()*6.2832, rr=18*eo(clamp((t-0.5)/0.4)); this.puff(s.S[0]+Math.cos(a)*rr,FY-2+Math.sin(a)*rr*0.3,0,-(30+R()*40),1.2+R()*1.4,0.5,-20,'f',R()<0.6?0:2); });
      if(this.once('spawn',0.78)){ { const e={skill:'kuman',index:0,x:s.S[0]-CX,y:0,t:this.t}; (this.summons=this.summons||[]).push(e); if(this.onSummon) this.onSummon(e); } if(this.showSummon){ K.st='rise'; K.t0=t; } this._flash(0.4,0,2); this.burst(s.S[0],FY-8,26,90,2,4.5,24,0.6,0); this.ring(s.S[0],FY-1,3,26,0.3,0.45,2,2); this.flare(s.S[0],FY-14,28,0.26,0); }
      if(K.st==='rise'&&t>K.t0+0.38){ K.st='idle'; }
      if(this.showSummon&&this.once('go',1.85)){ K.st='walk'; K.t0=t; K.x0=K.x; }
      if(K.st==='walk'){ const q=clamp((t-K.t0)/0.55); K.x=lerp(K.x0,this.TX-16,eio(q)); if(q>=1){ K.st='atk'; K.t0=t; } this.rate('dust',14,d,()=>this.puff(K.x-6,FY-1,-14,-6,1.2,0.3,0,'m',0)); }
      if(K.st==='atk'&&this.once('hit',K.t0+0.43)){ this._smallImpact(this.TX-4,this.TY,0); this._hit(0,this.TX,this.TY,1); this._flash(0.45,0.04,3); this.flare(this.TX-4,this.TY,26,0.2,0); this.burst(this.TX,this.TY,12,80,1.5,3.2,10,0.4,2); }
      if(K.st==='atk'&&t>K.t0+0.8){ K.st='idle2'; K.t0=t; }
      if(this.showSummon&&this.once('van',3.0)){ K.st='vanish'; K.t0=t; this.burst(K.x,FY-14,28,70,1.6,3.6,30,0.8,0); this.sparks(K.x,FY-14,14,90,36,0); this.ring(K.x,FY-1,2,22,0.3,0.4,2,0); }
    }
    // ===== 2 ลูกไฟผีโพง =====
    _fpos(q){ const o=this.s.o0||[CX+20,SY+20], tx=this.TX, ty=this.TY; const mx=(o[0]+tx)/2, my=Math.min(o[1],ty)-26; const u=1-q; return [u*u*o[0]+2*u*q*mx+q*q*tx, u*u*o[1]+2*u*q*my+q*q*ty]; }
    _uPhong(dt,d,t){ const R=this.r, s=this.s; const [hx,hy]=this.hand();
      if(t>0.08&&t<0.5){ const k=clamp((t-0.08)/0.42); this.rate('cg',40+130*k,d,()=>{ const a=R()*6.2832, rr=12+R()*12; this.parts.push({x:hx+Math.cos(a)*rr,y:hy+Math.sin(a)*rr*0.8,vx:-Math.cos(a)*rr*4.4,vy:-Math.sin(a)*rr*3.5,g:-10,age:0,life:0.25,k:'f',r:1+R()*1.5,pal:R()<0.7?2:1}); });
        this.rate('ci',24*k,d,()=>this.puff(hx+(R()-.5)*3,hy-1,(R()-.5)*8,-(18+R()*20),1.2+R()*1.2,0.4,-30,'f',R()<0.5?2:1)); s.cr=1+3.5*eo(k); }
      if(this.once('ghs',0.5)){ this.burst(CX+30,FY-6,16,70,1.6,3.4,24,0.5,2); this.ring(CX+30,FY-1,2,18,0.3,0.4,2,2); this.skulls(CX+30,FY-12,1,2,10); }
      if(t>0.5&&t<0.72) this.rate('gf',26,d,()=>this.puff(CX+31+(R()-.5)*5,FY-37,(R()-.5)*8,-(16+R()*18),1.2+R()*1.4,0.5,-18,'f',R()<0.6?2:0));
      if(this.once('launch',0.72)){ const ox=CX+30, oy=FY-22; s.o0=[ox,oy]; s.fire=true; s.fp=[ox,oy]; s.fh=[]; s.fv=[1,0]; this._flash(0.4,0.02,2); this.ring(ox,oy,2,22,0.8,0.28,2,2); this.burst(ox,oy,18,110,1.8,3.8,6,0.4,2); this.flare(ox,oy,24,0.2,2); }
      if(s.fire&&t>0.72&&t<1.12){ const q=clamp((t-0.72)/0.4), qq=Math.pow(q,1.25), [px,py]=this._fpos(qq); const [lx,ly]=s.fp; this.trail(lx,ly,px,py,(x,y)=>{ if(R()<0.8) this.puff(x+(R()-.5)*2,y+(R()-.5)*2,(R()-.5)*14,(R()-.5)*14+4,1.4+R()*2,0.38,-12,'f',R()<0.7?2:1); if(R()<0.25) this.parts.push({x,y,vx:(R()-.5)*40,vy:(R()-.5)*40,g:90,age:0,life:0.3+R()*0.3,k:'s',r:1,pal:R()<0.5?2:1}); }); if(!s.fh) s.fh=[]; s.fh.push([px,py]); if(s.fh.length>16) s.fh.shift(); s.fv=[px-lx,py-ly]; s.fp=[px,py]; this.rate('ash',90,d,()=>this.parts.push({x:px+(R()-.5)*10,y:py+(R()-.5)*16,vx:-(14+R()*30)+(R()-.5)*8,vy:(R()-.35)*14,g:14,age:0,life:0.7+R()*0.9,k:'a',r:R()<0.35?2:1,sh:2+((R()*3)|0),ph:R()*6,em:R()<0.35})); this.rate('emb',45,d,()=>this.puff(px+(R()-.5)*8,py+(R()-.5)*14,-(10+R()*22),-(4+R()*14),0.9,0.5,-24,'f',2)); this.rate('sm',24,d,()=>this.parts.push({x:px-(px-lx)*0.5,y:py,vx:(R()-.5)*8,vy:-(6+R()*14),g:-6,age:0,life:0.7,k:'m',r:2+R()*2,pal:5})); }
      if(this.once('hit',1.12)){ const v=s.fv||[1,0]; s.ash={x:s.fp[0],y:s.fp[1],t0:t,ang:Math.atan2(v[1],Math.max(0.2,v[0]))*0.8,f:4+Math.floor(t*18)%4}; s.fire=false; s.fh=[]; this.ring(this.TX,FY-1,3,44,0.3,0.55,3,2); this.ring(this.TX,FY-1,2,28,0.3,0.7,2,1); this.sparks(this.TX,this.TY,24,170,40,2); for(let i=0;i<6;i++) this.parts.push({x:this.TX+(R()-.5)*10,y:this.TY+(R()-.5)*8,vx:(R()-.5)*30,vy:-(30+R()*40),g:-20,age:0,life:1.1+R()*0.5,k:'f',r:1.8,pal:1});  const x=this.TX, y=this.TY; this._bigImpact(x,y,2); this._flash(0.9,0.06,5); this._hit(0,x,y,1); this.burst(x,y,26,80,2,4.5,40,0.9,1); this.ring(x,y,2,40,1,0.5,2,1); this.s.after=t;
        // ระเบิดเป็นไฟรอบตัวเป้า: วงไฟแผ่ออก + ลิ้นไฟพุ่งรอบทิศ + เปลวลอยขึ้น
        s.expl={x,y,t0:t}; this.flare(x,y,70,0.4,2); this.flare(x,y,40,0.5,2); this.flare(x,y-4,30,0.2,2); this.ring(x,y+2,2,84,0.9,0.6,3,2); this.ring(x,y+2,2,60,0.9,0.5,3,2); this._flash(1,0.05,6); this.ring(x,y+2,2,34,0.9,0.4,2,2);
        for(let i=0;i<90;i++){ const an=i/90*6.2832+R()*0.2, sp=90+R()*110; this.puff(x+Math.cos(an)*4,y+Math.sin(an)*3,Math.cos(an)*sp,Math.sin(an)*sp*0.7-10,2.6+R()*3.4,0.45+R()*0.35,-30,'f',2); }
        for(let i=0;i<40;i++) this.parts.push({x:x+(R()-.5)*56,y:y+(R()-.2)*18,vx:(R()-.5)*20,vy:-(50+R()*90),g:-30,age:0,life:0.9+R()*0.6,k:'f',r:3+R()*2,pal:2}); }
      if(s.expl&&t<s.expl.t0+0.7){ const E=s.expl, q=(t-E.t0)/0.7, rr=8+q*56; this.rate('exp',320,d,()=>{ const an=R()*6.2832; this.puff(E.x+Math.cos(an)*rr,E.y+2+Math.sin(an)*rr*0.45,Math.cos(an)*14,-(10+R()*30),1.8+R()*1.8,0.4+R()*0.3,-28,'f',2); }); }
      if(s.ash&&t<s.ash.t0+0.7){ this.rate('ash2',170,d,()=>this.parts.push({x:s.ash.x+(R()-.4)*30,y:s.ash.y+(R()-.5)*34,vx:(R()-.2)*36,vy:-(4+R()*30),g:20,age:0,life:0.9+R()*1.0,k:'a',r:R()<0.4?2:1,sh:2+((R()*3)|0),ph:R()*6,em:R()<0.4})); }
      if(t>1.12&&t<1.92){ const k=1-(t-1.12)/0.8; this.rate('af',70*k,d,()=>{ const x=this.TX+(R()-.5)*14*k; this.puff(x,FY-2-R()*10,(R()-.5)*10,-(50+R()*70),2+R()*2.4,0.6+R()*0.3,-30,'f',R()<0.55?2:(R()<0.5?0:3)); }); this.rate('af2',14*k,d,()=>this.puff(this.TX+(R()-.5)*20,FY-8,(R()-.5)*14,-(24+R()*30),1.4,1.0,-10,'f',1)); }
    }
    // ===== 3 ฝูงผีพราย =====
    _uPhrai(dt,d,t){ const R=this.r, s=this.s; const [hx,hy]=this.hand();
      if(t>0.1&&t<0.55){ const k=clamp((t-0.1)/0.45); this.rate('cg',30+110*k,d,()=>{ const a=R()*6.2832, rr=12+R()*14; this.parts.push({x:hx+Math.cos(a)*rr,y:hy+Math.sin(a)*rr*0.8,vx:-Math.cos(a)*rr*4.2,vy:-Math.sin(a)*rr*3.4,g:-8,age:0,life:0.26,k:'f',r:1+R()*1.5,pal:R()<0.5?1:0}); }); }
      if(this.once('rel',0.52)){ s.o0=[hx,hy]; this._flash(0.4,0.02,2); this.ring(hx,hy,2,22,0.8,0.3,2,1); this.burst(hx,hy,18,100,1.8,4,6,0.45,1); this.flare(hx,hy,24,0.22,1); this.glyphs(hx,hy,5,36,1); }
      for(const g of s.gh){ const age=t-g.t0; if(age<0||!s.o0){ g.x=hx; g.y=hy; continue; } const T=g.tgt;
        const ox=Math.cos(g.ph+g.i*1.25+t*3.4)*21, oy=Math.sin(g.ph+g.i*1.25+t*3.4)*10-8;   // โคจรรอบเป้า
        let tx=T.x+ox, ty=T.y+oy, sp=1;
        if(t>=g.bite-0.2&&t<g.bite+0.1){ const q=clamp((t-(g.bite-0.2))/0.2); tx=lerp(T.x+ox,T.x,eo(q)); ty=lerp(T.y+oy,T.y,eo(q)); }
        else if(t>=g.bite+0.1&&t<g.bite+0.4){ const q=clamp((t-(g.bite+0.1))/0.3); tx=lerp(T.x,T.x+ox*1.1,eo(q)); ty=lerp(T.y,T.y+oy*1.1,eo(q)); }
        if(t>=2.45){ const q=clamp((t-2.45)/0.4); tx=lerp(tx,this.TX,eio(q)); ty=lerp(ty,this.TY,eio(q)); }
        if(g.state===0){ g.x=g.x||s.o0[0]; g.y=g.y||s.o0[1]; g.state=1; g.px=s.o0[0]; g.py=s.o0[1]; }
        const fq=clamp(age/0.5); // บินออกจากปลายคฑา
        let X,Y; if(fq<1){ const e=eo(fq); X=lerp(s.o0[0],tx,e)+Math.sin(fq*9+g.ph)*(1-fq)*10; Y=lerp(s.o0[1],ty,e)-Math.sin(fq*Math.PI)*16; } else { X=tx; Y=ty; }
        const lx=g.x, ly=g.y; g.dir=X>=lx?1:-1; g.x=X; g.y=Y; g.hist.push([X,Y]); if(g.hist.length>10) g.hist.shift();
        this.trail(lx,ly,X,Y,(x,y)=>{ if(R()<0.55) this.puff(x,y+3,(R()-.5)*8,(R()-.5)*8+6,1.2+R()*1.6,0.4,-6,'f',R()<0.6?1:0); });
        if(this.once('bite'+g.i,g.bite)){ this._smallImpact(T.x,T.y,1); this._hit(g.ti,T.x,T.y,1); this._flash(0.25,0.025,1.6); this.flare(T.x,T.y,18,0.16,1); this.burst(T.x,T.y,8,50,1.2,2.6,12,0.35,0); } }
      if(this.once('fin',2.78)){ const x=this.TX, y=this.TY; this._bigImpact(x,y,1); this._flash(0.9,0.07,5); this._hit(0,x,y,1); this.burst(x,y,30,100,2,5,30,0.9,1); this.ring(x,y,2,48,1,0.55,2,1); this.ring(x,FY-1,3,60,0.3,0.5,2,1); }
    }
    // ===== 4 ผีเฝ้ากาย =====
    _uGuard(dt,d,t){ const R=this.r, s=this.s; s.q=clamp((t-0.35)/0.45)*(this.stopAt!==null?clamp(1-(t-this.stopAt)/0.4):1);
      if(this.once('sum',0.35)){ this._flash(0.25,0,1); this.ring(CX,FY-1,3,36,0.3,0.6,2,1); this.burst(CX+4,FY-34,18,60,1.6,3.4,14,0.6,1); this.flare(CX+4,FY-34,22,0.22,1); }
      // มนต์ดำที่ตัว: ควันดำม่วงลอยจากตัว + เปลวม่วงดำ + ประกายแดงเลือด
      this.rate('bsm',34*s.q,d,()=>{ const x=CX+(R()-.5)*18, y=FY-6-R()*34; this.parts.push({x,y,vx:(R()-.5)*10,vy:-(8+R()*22),g:-5,age:0,life:0.9+R()*0.8,k:'m',r:2+R()*3.2,pal:R()<0.55?4:5}); });
      this.rate('bfl',26*s.q,d,()=>{ const x=CX+(R()-.5)*16, y=FY-4-R()*30; this.puff(x,y,(R()-.5)*8,-(10+R()*26),1.3+R()*1.6,0.55+R()*0.3,-10,'f',4); });
      this.rate('bsp',10*s.q,d,()=>{ const a=R()*6.2832; this.parts.push({x:CX+Math.cos(a)*10,y:FY-22+Math.sin(a)*14,vx:Math.cos(a)*14,vy:-(6+R()*14),g:6,age:0,life:0.5+R()*0.4,k:'s',r:1,pal:3}); });
      this.rate('mt',26*s.q,d,()=>{ const a=R()*6.2832, rr=10+R()*14; this.puff(CX+Math.cos(a)*rr,FY-4+Math.sin(a)*rr*0.25,0,-(18+R()*34),1.2+R()*1.4,0.9+R()*0.5,-4,'f',R()<0.6?1:0); });
      if(false) this.rate('gfi',22*s.q,d,()=>this.puff(CX-38+(R()-.5)*20,FY-52+(R()-.5)*10,(R()-.5)*8,-(14+R()*20),1.1+R()*1.3,0.55,-16,'f',1));
      this.rate('gl',5*s.q,d,()=>this.glyphs(CX+(R()-.5)*34,FY-16+(R()-.5)*30,1,12,1));
      const cyc=Math.floor(t/1.2); if(cyc>=0&&this.once('pl'+cyc,cyc*1.2+0.01)&&s.q>0.3){ this.ring(CX,FY-1,4,34,0.3,0.8,2,1); this.ring(CX,FY-1,2,24,0.3,0.6,1,0); } }
    // ===== 5 ปลุกผีพรายฝูง =====
    _uHorde(dt,d,t){ const R=this.r, s=this.s; const [hx,hy]=this.hand();
      if(t>0.1&&t<0.5){ const k=clamp((t-0.1)/0.4); this.rate('cg',40+100*k,d,()=>{ const a=R()*6.2832, rr=10+R()*12; this.parts.push({x:hx+Math.cos(a)*rr,y:hy+Math.sin(a)*rr*0.8,vx:-Math.cos(a)*rr*4,vy:-Math.sin(a)*rr*3.2,g:0,age:0,life:0.25,k:'f',r:1+R()*1.4,pal:R()<0.6?1:0}); }); }
      if(this.once('slam',0.5)){ this._flash(0.35,0.04,3.5); this.sparks(hx,FY-3,20,120,30,1); this.ring(hx,FY-1,2,30,0.3,0.4,2,1); this.ring(s.S[0],FY-1,3,46,0.3,0.7,2,1); this.glyphs(s.S[0],FY-6,14,44,1); this.skulls(s.S[0],FY-8,3,1,30); }
      for(const g of s.gh){ const age=t-g.t0; if(age<0) continue;
        if(this.once('up'+g.i,g.t0)){ this.burst(g.bx,FY-4,20,70,1.6,3.6,40,0.6,1); this.ring(g.bx,FY-1,2,20,0.3,0.4,2,1); this.flare(g.bx,FY-8,22,0.22,1); }
        const rise=eo(clamp(age/0.5)), bob=Math.sin(t*3.4+g.ph)*2;
        let X=g.bx+Math.sin(t*1.6+g.ph)*3, Y=lerp(g.by,FY-22-(g.i%2)*8,rise)+bob;
        if(this.once('sum'+g.i,g.t0+0.45)){ const e={skill:'horde',index:g.i,x:g.bx-CX,y:g.by-FY,t:this.t}; (this.summons=this.summons||[]).push(e); if(this.onSummon) this.onSummon(e); }
        const lx=g.x, ly=g.y; g.dir=X>=lx?1:-1; g.x=X; g.y=Y; g.hist.push([X,Y]); if(g.hist.length>9) g.hist.shift();
        if(t>0.8&&R()<d*30) this.puff(X+(R()-.5)*4,Y+3,(R()-.5)*6,6+R()*8,1.2+R()*1.4,0.5,-4,'f',R()<0.6?1:0); }
      if(t>0.6&&t<1.9) this.rate('crk',20,d,()=>this.puff(s.S[0]+(R()-.5)*40,FY-1,(R()-.5)*4,-(10+R()*16),1.1+R()*1.2,0.6,-10,'f',1));
    }
    // ===== 6 วิญญาณอาฆาต =====
    _uVengeful(dt,d,t){ const R=this.r, s=this.s; const [hx,hy]=this.hand();
      if(t>0.1&&t<0.62){ const k=clamp((t-0.1)/0.52); this.rate('cg',30+110*k,d,()=>{ const a=R()*6.2832, rr=12+R()*14; this.parts.push({x:hx+Math.cos(a)*rr,y:hy+Math.sin(a)*rr*0.8,vx:-Math.cos(a)*rr*4.2,vy:-Math.sin(a)*rr*3.4,g:-8,age:0,life:0.26,k:'f',r:1+R()*1.5,pal:R()<0.5?1:3}); }); }
      if(this.once('rel',0.6)){ s.o0=[hx,hy]; this._flash(0.4,0.02,2.5); this.ring(hx,hy,2,24,0.8,0.3,2,3); this.burst(hx,hy,18,110,1.8,4,6,0.45,1); this.flare(hx,hy,24,0.22,3); }
      for(const g of s.gh){ const age=t-g.t0; if(age<0) continue;
        if(g.state===0){ g.state=1; g.x=s.o0[0]; g.y=s.o0[1]; const sp=95; g.vx=Math.cos(g.ang)*sp; g.vy=Math.sin(g.ang)*sp; }
        if(g.state===1){ const T=g.tgt, dx=T.x-g.x, dy=T.y-g.y; const want=Math.atan2(dy,dx); let cur=Math.atan2(g.vy,g.vx); let df=want-cur; while(df>Math.PI) df-=6.2832; while(df<-Math.PI) df+=6.2832; const rate=age<0.22?1.2:9+age*6; cur+=clamp(df,-rate*d,rate*d); const spd=lerp(110,230,clamp(age/0.7)); g.vx=Math.cos(cur)*spd; g.vy=Math.sin(cur)*spd;
          const lx=g.x, ly=g.y; g.x+=g.vx*d; g.y+=g.vy*d; g.dir=g.vx>=0?1:-1; g.hd=Math.atan2(g.vy,g.vx); g.hist.push([g.x,g.y]); if(g.hist.length>18) g.hist.shift();
          this.trail(lx,ly,g.x,g.y,(x,y)=>{ if(R()<(this.assets&&this.assets.vhead?0.22:0.7)) this.puff(x,y,(R()-.5)*10,(R()-.5)*10,(this.assets&&this.assets.vhead?0.9:1.4)+R()*1.2,0.4,-4,'f',R()<0.5?1:3); if(R()<0.15) this.parts.push({x,y,vx:(R()-.5)*30,vy:(R()-.5)*30,g:60,age:0,life:0.4,k:'s',r:1,pal:3}); });
          if(Math.hypot(T.x-g.x,T.y-g.y)<7){ g.state=2; g.hitT=t; const ix=g.ti; this._smallImpact(T.x,T.y,3); this._hit(ix,T.x,T.y,1/this._T().length); this._flash(0.3,0.03,2); this.burst(T.x,T.y,16,90,1.4,3.2,14,0.5,1); this.flare(T.x,T.y,22,0.2,3); this.ring(T.x,T.y,2,24,1,0.32,1,3); this.ring(T.x,T.y,2,16,1,0.4,1,1); } }
        else if(g.state===2){ const q=clamp((t-g.hitT)/0.7), T=g.tgt; const a=g.ang*2+q*9; g.x=T.x+Math.cos(a)*(8+q*6); g.y=T.y-6+Math.sin(a)*5-q*14; g.dir=Math.cos(a)>=0?-1:1; g.hd=a+1.5708; g.fade=q; g.hist.push([g.x,g.y]); if(g.hist.length>10) g.hist.shift(); if(R()<d*(this.assets&&this.assets.vhead?10:28)) this.puff(g.x,g.y,(R()-.5)*8,-6,1+R()*1.2,0.5,-6,'f',R()<0.5?1:3); } }
    }
    // ===== 7 พิธีเรียกปอบ =====
    _uPop(dt,d,t){ const R=this.r, s=this.s, P=s.pop; const [hx,hy]=this.hand(); const T=this._T();
      const dimIn=clamp(t/0.9), dimOut=t>3.3?clamp((t-3.3)/1.0):0; this.screenFx.dim=0.42*dimIn*(1-dimOut); this.screenFx.skyDim=0.55*dimIn*(1-dimOut);
      if(t>0.1&&t<1.3){ const k=clamp((t-0.1)/1.2);
        this.rate('cg',30+110*k,d,()=>{ const a=R()*6.2832, rr=12+R()*16; this.parts.push({x:hx+Math.cos(a)*rr,y:hy+Math.sin(a)*rr*0.8,vx:-Math.cos(a)*rr*3.6,vy:-Math.sin(a)*rr*3,g:-8,age:0,life:0.28,k:'f',r:1+R()*1.5,pal:R()<0.5?3:4}); });
        this.rate('ms',36*k,d,()=>this.smoke(this.TX+(R()-.5)*60,FY-1,1,4,6,14+R()*10,1.2));
        this.rate('gl',8*k,d,()=>this.glyphs(this.TX+(R()-.5)*50,FY-8,1,22,3)); }
      if(this.once('circ',0.2)){ this.ring(this.TX,FY-1,3,42,0.28,0.6,2,3); this.ring(this.TX,FY-1,3,30,0.28,0.8,2,4); }
      if(this.once('rise',1.3)){ P.on=true; P.t0=t; this._flash(0.55,0.05,4); this.ring(P.x,FY-1,3,60,0.28,0.7,3,3); this.burst(P.x,FY-8,34,110,2,5,30,0.8,4); this.skulls(P.x,FY-10,6,3,60); this.smoke(P.x,FY-2,18,4,40,30,1.4); }
      if(P.on){ const q=clamp((t-P.t0)/0.6); P.s=eob(q)*0.98+0.02; this.rate('rm',50,d,()=>this.smoke(P.x+(R()-.5)*34,FY-2-R()*8,1,4,4,16+R()*16,1.0));
        if(t<P.t0+0.7) this.shAmp=Math.max(this.shAmp,1.2); }
      if(this.once('swipe',2.0)){ P.sw=1; P.swT=t; this._flash(1,0.08,8); this.smoke(P.x,FY-24,10,3,30,30,0.8);
        T.forEach((o,i)=>{ const tt=2.0+i*0.06; this.fired['h'+i]=0; P['h'+i]=tt; }); }
      T.forEach((o,i)=>{ const tt=2.0+0.1+i*0.06; if(this.once('hh'+i,tt)){ this._bigImpact(o.x,o.y,3); this.burst(o.x,o.y,26,100,2,4.5,30,0.8,4); this._hit(i,o.x,o.y,1); this.flare(o.x,o.y,36,0.3,3); this._flash(0.8,i===0?0.08:0.02,i===0?8:3); this.ring(o.x,o.y,2,40,1,0.45,2,3); } });
      if(t>2.0&&t<2.55) this.rate('sw',80,d,()=>{ const q=clamp((t-2.0)/0.5), x=lerp(P.x-6,this.TX-50,eo(q)); this.puff(x+(R()-.5)*4,lerp(FY-46,FY-10,q)+(R()-.5)*4,(R()-.5)*20,(R()-.5)*20,1.6+R()*2,0.4,0,'f',R()<0.5?3:4); });
      if(t>2.6&&t<3.4){ const q=clamp((t-2.6)/0.8); P.al=1-q; this.rate('dis',60,d,()=>this.smoke(P.x+(R()-.5)*30,FY-8-R()*26,1,4,4,20+R()*20,0.9)); this.rate('dws',20,d,()=>this.puff(P.x+(R()-.5)*26,FY-6-R()*28,(R()-.5)*10,-(18+R()*30),1.4+R()*1.8,0.8,-6,'f',R()<0.4?1:3)); }
      if(t>=3.4) P.al=0; }
    // ===== 8 ยันต์สะกดผี =====
    _uTalisman(dt,d,t){ const R=this.r, s=this.s; const [hx,hy]=this.hand(); const [sx]=s.S; const K=s.kum;
      if(t>0.1&&t<0.46){ this.rate('cg',60,d,()=>{ const a=R()*6.2832, rr=6+R()*8; this.parts.push({x:hx+Math.cos(a)*rr,y:hy+Math.sin(a)*rr,vx:-Math.cos(a)*rr*5,vy:-Math.sin(a)*rr*5,g:0,age:0,life:0.18,k:'f',r:1+R()*1.2,pal:R()<0.5?3:0}); }); }
      if(this.once('throw',0.46)){ s.t0p=[hx,hy]; s.thr=true; this._flash(0.25,0,1); this.flare(hx,hy,14,0.15,3); }
      if(s.thr&&t>0.46&&t<0.82){ const q=clamp((t-0.46)/0.36), tx=sx, ty=FY-38; const x=lerp(s.t0p[0],tx,eo(q)), y=lerp(s.t0p[1],ty,eo(q))-Math.sin(q*Math.PI)*14; s.tp=[x,y,q]; this.rate('tt',120,d,()=>this.puff(x+(R()-.5)*2,y+(R()-.5)*2,(R()-.5)*10,(R()-.5)*10,1.2+R()*1.4,0.3,0,'f',R()<0.6?3:0)); }
      if(this.once('split',0.82)){ s.thr=false; s.tp=null; const tx=sx, ty=FY-38; this._flash(0.35,0.02,1.5); this.ring(tx,ty,2,22,0.8,0.3,2,3); this.burst(tx,ty,18,80,1.6,3.4,6,0.45,3); this.flare(tx,ty,24,0.2,3);
        for(let i=0;i<4;i++) s.tal.push({i,a0:i*1.5708,t0:0.82}); }
      const stampT=[1.5,1.62,1.74,1.86];
      stampT.forEach((tt,i)=>{ if(this.once('st'+i,tt)){ s.stamp=t; const a=(t-0.82)*4.2+i*1.5708; const x=sx+Math.cos(a)*13, y=FY-30+Math.sin(a)*5; this.burst(x,y,10,60,1.2,2.8,10,0.4,3); this.flare(x,y,16,0.16,3); this.ring(sx,FY-1,3,14+i*4,0.3,0.5,2,3); this._flash(0.2,0.02,1); s.tal[i].stamped=t; } });
      if(t>1.9){ s.aura=clamp((t-1.9)/0.4)*(this.stopAt!==null?clamp(1-(t-this.stopAt)/0.4):1);
        this.rate('ar',30*s.aura,d,()=>{ const a=R()*6.2832, rr=7+R()*7; this.puff(sx+Math.cos(a)*rr,FY-4+Math.sin(a)*rr*0.3,0,-(22+R()*30),1.2+R()*1.4,0.7+R()*0.4,-4,'f',R()<0.5?3:0); });
        const cyc=Math.floor((t-1.9)/1.1); if(this.once('ap'+cyc,1.9+cyc*1.1+0.01)&&s.aura>0.4){ this.ring(sx,FY-1,3,26,0.3,0.7,2,3); } }
      // กุมารทองเป็นเป้าบัฟ
      if(this.showSummon){ K.row='idle'; }
    }
    // ---------- วาด ----------
    _px(ctx,x,y,pi,i,a){ ctx.fillStyle=fs(pi,i,a); ctx.fillRect(Math.round(x),Math.round(y),1,1); }
    _disc(ctx,x,y,r,q,a,pi){ x=Math.round(x); y=Math.round(y); const Rr=Math.ceil(r); for(let dy=-Rr;dy<=Rr;dy++)for(let dx=-Rr;dx<=Rr;dx++){ const dd=Math.sqrt(dx*dx+dy*dy); if(dd>r) continue; const tt=clamp(q*0.9+dd/r*0.5); ctx.fillStyle=fs(pi,Math.min(5,Math.floor(tt*5.4)),a*(dd/r>0.8?0.7:1)); ctx.fillRect(x+dx,y+dy,1,1); } }
    _line(ctx,x0,y0,x1,y1,pi,i,a){ const n=Math.max(Math.abs(x1-x0),Math.abs(y1-y0))|0; for(let k=0;k<=n;k++){ const q=n?k/n:0; this._px(ctx,x0+(x1-x0)*q,y0+(y1-y0)*q,pi,i,a); } }
    _glow(ctx,x,y,r,a,pi){ const P=PAL[pi], g=ctx.createRadialGradient(x,y,0,x,y,r); g.addColorStop(0,`rgba(${P[1][0]},${P[1][1]},${P[1][2]},${a})`); g.addColorStop(0.5,`rgba(${P[3][0]},${P[3][1]},${P[3][2]},${a*0.45})`); g.addColorStop(1,`rgba(${P[3][0]},${P[3][1]},${P[3][2]},0)`); ctx.fillStyle=g; ctx.fillRect(x-r,y-r,r*2,r*2); }
    // กะโหลก 5 หัววนรอบตัว: front=true วาดหน้าตัวละคร (draw) · false วาดหลังตัวละคร (drawBack) → วนล้อมจริง
    _guardSkulls(ctx,t,s,front){ const q=s.q, R=this.r;
      for(let k=0;k<5;k++){ const a=t*1.7+k*1.2566, c=Math.cos(a), n=Math.sin(a); if((n>=0)!==front) continue;
        const hv=Math.sin(t*0.9+k*1.9)*7, sc=front?1:0.8, al=q*(front?1:0.65), x=CX+c*27, y=FY-30+n*8+hv+Math.sin(t*2.6+k*1.7)*2, fl=Math.sin(t*17+k*2.3);
        for(let h=1;h<10;h++){ const a2=a-h*0.11, hv2=Math.sin((t-h*0.065)*0.9+k*1.9)*7; this._px(ctx,CX+Math.cos(a2)*27,FY-30+Math.sin(a2)*8+hv2+h*0.3,k%2?1:4,h<4?1:3,al*(1-h/10)*0.6); }
        ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,x,y,11*sc,0.32*al,k===3?0:1); if(k===2||k===1||k===4) this._glow(ctx,x+(k===2?2:0),y-1,4,0.45*al*(0.6+0.4*fl),3); ctx.restore();
        this._skull(ctx,SKULLS[k],x,y,al,sc,fl);
        if(((t*30+k*7)|0)%3===0) this._px(ctx,x+(fl>0?1:-1),y-SKULLS[k].length*sc*0.5-2,1,1,al*0.8); } }
    _skull(ctx,bmp,x,y,al,sc,flick){ const w=bmp[0].length,h=bmp.length; ctx.save(); ctx.globalAlpha=al; for(let j=0;j<h;j++)for(let i=0;i<w;i++){ const ch=bmp[j][i]; if(ch==='.')continue; ctx.fillStyle=(ch==='r'&&flick>0.5)?'#ffd0a0':GPS[ch]; ctx.fillRect(Math.round(x-w*sc/2+i*sc),Math.round(y-h*sc/2+j*sc),Math.ceil(sc),Math.ceil(sc)); } ctx.restore(); }
    _bmp(ctx,bmp,x,y,al,flip,wave,t,ph,sc=1){ const w=bmp[0].length, h=bmp.length, z=Math.ceil(sc); ctx.save(); ctx.globalAlpha=al; for(let j=0;j<h;j++){ const sh=Math.round(Math.sin(t*7+j*0.55+(ph||0))*wave*(j/h)); for(let i=0;i<w;i++){ const ch=bmp[j][i]; if(ch==='.') continue; const px=flip?(w-1-i):i; ctx.fillStyle=GP[ch]; ctx.fillRect(Math.round(x-w*sc/2+px*sc+sh),Math.round(y-h*sc/2+j*sc),z,z); } } ctx.restore(); }
    _ghost(ctx,g,bmp,al,t,wave=1.2,sc=1.4){ const a=Math.max(0,al*(1-(g.fade||0)*1.0)); if(a<=0.02) return;
      ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,g.x,g.y,18*sc/1.4,0.28*a,1); this._glow(ctx,g.x,g.y,9,0.2*a,0); ctx.restore(); if(bmp===PHRAI&&this.assets&&this.assets.phrai){ const I=this.assets.phrai, z=0.56, w=48*z, bob=Math.sin(t*5+(g.ph||0))*1.5; ctx.save(); ctx.globalAlpha=a; ctx.imageSmoothingEnabled=false; ctx.translate(Math.round(g.x),Math.round(g.y+bob)); if(g.dir<0) ctx.scale(-1,1); ctx.drawImage(I,-w/2,-w/2,w,w); ctx.restore(); } else this._bmp(ctx,bmp,g.x,g.y,a,g.dir<0,wave,t,g.ph,sc); }
    _wispTail(ctx,g,al){ const H=g.hist; for(let i=0;i<H.length-1;i++){ const q=i/H.length; const x0=H[i][0],y0=H[i][1],x1=H[i+1][0],y1=H[i+1][1]; ctx.globalAlpha=al*q*0.9; this._line(ctx,x0,y0+1,x1,y1+1,1,q>0.6?1:3,1); if(q>0.4) this._line(ctx,x0,y0,x1,y1,1,0,0.9); } ctx.globalAlpha=1; }
    _kumDraw(ctx,K,t){ const A=this.assets; if(!A.kuman||!A.kumanMeta) return; const M=A.kumanMeta; let row=K.row, f=0, al=1, clipH=null;
      if(K.st==='none') return;
      if(K.st==='rise'){ row='idle'; f=0; const q=clamp((t-K.t0)/0.38); al=Math.min(1,q*2.2); clipH=Math.round(64*eo(q)); }
      else if(K.st==='idle'||K.st==='idle2'||K.st==='stand'){ row='idle'; f=Math.floor(t*7)%M.info.idle.n; }
      else if(K.st==='walk'){ row='walk'; f=Math.floor((t-K.t0)*14)%M.info.walk.n; }
      else if(K.st==='atk'){ row='attack'; f=Math.min(M.info.attack.n-1,Math.floor((t-K.t0)*14)); }
      else if(K.st==='vanish'){ row='idle'; f=0; const q=clamp((t-K.t0)/0.4); al=1-q; if(al<=0) return; }
      const ri=M.rows.indexOf(row), I=M.info[row]; const sx=f*76, sy=ri*76, dx=Math.round(K.x-I.cx), dy=FY-I.feet;
      ctx.save(); ctx.globalAlpha=al; const bh=clipH===null?76:Math.min(76,clipH+(76-I.feet)); const srcY=sy+(76-bh), dstY=dy+(76-bh);
      if(clipH!==null){ ctx.drawImage(A.kuman,sx,srcY,76,bh,dx,dstY,76,bh); } else ctx.drawImage(A.kuman,sx,sy,76,76,dx,dy,76,76); ctx.restore(); }
    // พื้นหลัง/ใต้ตัวละคร
    drawBack(ctx){ if(!this.running&&this.t===0) return; const t=this.t, s=this.s, sk=this.skill; ctx.save();
      const gl=(x,y,G,pi,a)=>{ for(let j=0;j<5;j++)for(let i=0;i<5;i++) if(G[j][i]==='1') this._px(ctx,x+i-2,y+j-2,pi,1,a); };
      const circle=(cx,cy,rx,ry,a,spin,pi,pi2,ticks=12)=>{ const sq=ry/rx;
        for(let i=0;i<ticks*5;i++){ if(i%5===4) continue; const an=i/(ticks*5)*6.2832+spin; this._px(ctx,cx+Math.cos(an)*rx,cy+Math.sin(an)*ry,pi,i%10<5?1:2,a); }
        for(let i=0;i<ticks*3;i++){ const an=i/(ticks*3)*6.2832-spin*0.6; this._px(ctx,cx+Math.cos(an)*(rx-4),cy+Math.sin(an)*(rx-4)*sq,pi,3,a*0.7); }
        for(let k=0;k<2;k++){ const off=k*1.0472; for(let i=0;i<3;i++){ const a0=-spin*1.3+off+i*2.0944, a1=a0+2.0944, rr=rx*0.78; this._line(ctx,cx+Math.cos(a0)*rr,cy+Math.sin(a0)*rr*sq,cx+Math.cos(a1)*rr,cy+Math.sin(a1)*rr*sq,pi,k?3:2,a*0.85); } }
        if(rx>14){ const n=Math.max(6,Math.round(ticks*0.8)); for(let i=0;i<n;i++){ const an=i/n*6.2832+spin*0.5; gl(Math.round(cx+Math.cos(an)*(rx-7)),Math.round(cy+Math.sin(an)*(rx-7)*sq),GLY[i%GLY.length],pi2==null?pi:pi2,a*0.9); } }
        for(let i=0;i<ticks;i++){ const an=i/ticks*6.2832+spin, c=Math.cos(an), sn=Math.sin(an)*sq; this._line(ctx,cx+c*(rx-2),cy+sn*(rx-2),cx+c*(rx+3),cy+sn*(rx+3),pi2==null?pi:pi2,0,a*0.9); } };
      if(sk==='kuman'&&t>0.5&&t<3.2){ const q=eo(clamp((t-0.5)/0.4)), a=(t>2.8?clamp((3.2-t)/0.4):1)*q; circle(s.S[0],FY-2,18*q,5.4*q,a,t*1.2,0,2,10);
        if(t>0.62&&t<1.5){ const hq=eo(clamp((t-0.62)/0.3)), fa=clamp((1.5-t)/0.5); const h=Math.round(46*hq); for(let y=0;y<h;y++){ const w=Math.round(5*(1-y/46*0.6)); ctx.fillStyle=fs(0,Math.min(5,2+(y/h)*3|0),0.5*fa*(1-y/h*0.7)); ctx.fillRect(Math.round(s.S[0]-w),FY-2-y,w*2,1); } } }
      if(sk==='horde'&&t>0.5&&t<2.7){ const q=eo(clamp((t-0.5)/0.5)), a=(t>2.3?clamp((2.7-t)/0.4):1)*q; circle(s.S[0],FY-2,26*q,7.5*q,a,-t*1.0,1,2,12);
        for(let i=0;i<4;i++){ const dir=i<2?-1:1, L=Math.round((12+i*6)*q); let px=s.S[0], py=FY-2; for(let k=0;k<L;k+=2){ px+=dir*2; py+=Math.sin(k*0.9+i)*0.8; this._px(ctx,px,py,1,k%6<3?1:2,a*0.9); } } }
      if(sk==='pop'&&t>0.2&&t<3.9){ const q=eo(clamp((t-0.2)/0.8)), a=(t>3.3?clamp((3.9-t)/0.6):1)*q; circle(this.TX,FY-2,34*q,9.6*q,a,t*0.9,3,0,14); circle(this.TX,FY-2,22*q,6.2*q,a*0.8,-t*1.4,3,4,8); }
      if(sk==='guard'&&s.q>0){ const q=s.q, rot=t*0.7;   // ลายอาคมบนพื้น: วงแดงเข้ม + วงทองหมุนสวน + เส้นรัศมี + อักขระ
        ctx.save(); ctx.globalCompositeOperation='lighter';
        for(let i=0;i<48;i++){ const an=i/48*6.2832+rot, fl=0.55+0.45*Math.sin(t*4+i*0.9); this._px(ctx,CX+Math.cos(an)*27,FY+1+Math.sin(an)*8,3,2,0.7*q*fl); }
        for(let i=0;i<30;i++){ const an=-i/30*6.2832-rot*1.4, fl=0.5+0.5*Math.sin(t*5+i); this._px(ctx,CX+Math.cos(an)*17,FY+1+Math.sin(an)*5,0,2,0.75*q*fl); }
        for(let k=0;k<8;k++){ const an=k/8*6.2832+rot, c=Math.cos(an), n=Math.sin(an); for(let r=18;r<=26;r+=2) this._px(ctx,CX+c*r,FY+1+n*r*0.3,k%2?3:0,2,0.5*q); const gx=CX+c*22, gy=FY+1+n*6.6, ga=0.7*q*(0.6+0.4*Math.sin(t*6+k)); this._px(ctx,gx,gy,0,1,ga); this._px(ctx,gx,gy-1,0,1,ga); this._px(ctx,gx-1,gy,3,1,ga*0.8); this._px(ctx,gx+1,gy,3,1,ga*0.8); }
        this._glow(ctx,CX,FY+1,28,0.16*q,3); ctx.restore();
        { const pu=0.75+0.25*Math.sin(t*3.2), g=ctx.createRadialGradient(CX,FY-24,3,CX,FY-24,34); g.addColorStop(0,'rgba(24,6,40,'+(0.62*q)+')'); g.addColorStop(0.65,'rgba(48,10,70,'+(0.34*q*pu)+')'); g.addColorStop(1,'rgba(60,10,70,0)'); ctx.save(); ctx.fillStyle=g; ctx.fillRect(CX-36,FY-62,72,70); ctx.globalCompositeOperation='lighter'; const r=ctx.createRadialGradient(CX,FY-24,16,CX,FY-24,30); r.addColorStop(0,'rgba(0,0,0,0)'); r.addColorStop(0.55,'rgba(170,30,50,'+(0.16*q*pu)+')'); r.addColorStop(1,'rgba(170,30,50,0)'); ctx.fillStyle=r; ctx.fillRect(CX-36,FY-62,72,70); ctx.restore(); }
        this._guardSkulls(ctx,t,s,false); }
      if(sk==='pop'&&s.pop.on&&s.pop.s>0){ this._drawPop(ctx,s.pop,t); }
      if(false&&sk==='guard'&&s.q>0&&this.assets&&this.assets.guard){ const G=this.assets.guard, z=0.9, gx=CX-34, bob=Math.round(Math.sin(t*1.8)*0.6), a=s.q, I2=Math.sin(t*5);
        ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,gx+2,FY-34,34,0.28*a,1); ctx.restore();
        ctx.save(); ctx.globalAlpha=a; ctx.imageSmoothingEnabled=false; ctx.fillStyle='rgba(10,20,16,0.5)'; ctx.fillRect(gx-12,FY-1,24,3);
        const rise=eo(clamp((t-0.3)/0.5)); ctx.beginPath(); ctx.rect(0,0,this.W,FY+3); ctx.clip();
        ctx.drawImage(G,Math.round(gx-30*z),Math.round(FY+3-62*z+bob+(1-rise)*34),Math.round(64*z),Math.round(64*z)); ctx.restore();
        ctx.save(); ctx.globalCompositeOperation='lighter'; for(let k=0;k<2;k++){ const ex=gx+(k?1:-1)*5, ey=FY-62*z+bob+12+(1-rise)*34; this._glow(ctx,ex,ey,5,(0.5+0.2*I2)*a,3); } ctx.restore(); }
      if(sk==='talisman'){ const a=clamp((t-1.4)/0.5)*(this.stopAt!==null?clamp(1-(t-this.stopAt)/0.4):1); if(a>0){ circle(s.S[0],FY-2,20,5.8,a*0.9,t*0.9,3,0,12); circle(s.S[0],FY-2,12,3.5,a*0.7,-t*1.5,3,0,8); } if(this.showSummon&&t>-1) this._kumDraw(ctx,s.kum,t); }
      if(EXT[sk]&&EXT[sk].drawBack) EXT[sk].drawBack.call(this,ctx);
      ctx.restore(); }
    // ด้านหน้า
    draw(ctx){ if(!this.running&&this.t===0) return; const t=this.t, s=this.s, sk=this.skill; ctx.save(); ctx.imageSmoothingEnabled=false;
      // วงรี/วงแหวน
      for(const r of this.rings){ if(r.age<0) continue; const q=r.age/r.life, rad=lerp(r.rad,r.rad2,eo(q)), a=(1-q)*(1-q); const n=Math.max(24,Math.round(rad*3.2)); for(let i=0;i<n;i++){ const an=i/n*6.2832; for(let k=0;k<r.th;k++){ const rr=rad-k*0.9; this._px(ctx,r.x+Math.cos(an)*rr,r.y+Math.sin(an)*rr*r.sq,r.pal,k===0?0:Math.min(3,1+k),a*(k===0?1:0.6)); } } }
      // กุมารทอง (สกิล 1)
      if(sk==='kuman'){ this._kumDraw(ctx,s.kum,t);
        if(s.kum.st==='atk'&&t>s.kum.t0+0.3&&t<s.kum.t0+0.55){ /* รอยฟันทอง */ const q=clamp((t-s.kum.t0-0.3)/0.25); ctx.globalAlpha=1-q; for(let k=0;k<14;k++){ const a=-0.9+k/14*1.8, x=this.TX-4+Math.cos(a)*10*(0.6+q*0.5), y=this.TY+Math.sin(a)*10*(0.6+q*0.5); this._px(ctx,x,y,0,k%4<2?0:1,1); } ctx.globalAlpha=1; } }
      // ลูกไฟผีโพง
      if(sk==='phong'){ const [hx,hy]=this.hand(); if(this.assets&&this.assets.phongAnim){ const A=this.assets.phongAnim; ctx.save(); ctx.imageSmoothingEnabled=false; if(t<0.72){ const al=clamp((t-0.46)/0.06), f=Math.min(8,Math.floor(Math.max(0,t-0.5)/0.025)); ctx.globalAlpha=al; ctx.fillStyle='rgba(20,8,36,0.5)'; ctx.fillRect(CX+22,FY-1,16,2); ctx.drawImage(A,f*64,0,64,64,CX+30-32,FY+2-53,64,64); ctx.globalCompositeOperation='lighter'; this._glow(ctx,CX+30,FY-30,14,0.35*al,2); } else if(s.fire&&s.fp){ const [x,y]=s.fp, v=s.fv||[1,0], f=4+Math.floor(t*18)%4; ctx.globalCompositeOperation='lighter'; this._glow(ctx,x,y,30,0.5,2); ctx.globalCompositeOperation='source-over'; ctx.translate(Math.round(x),Math.round(y)); ctx.rotate(Math.atan2(v[1],Math.max(0.2,v[0]))*0.8); const burn=clamp((t-0.72)/0.4)*0.8; const T=this._tmp||(this._tmp=document.createElement('canvas')); T.width=T.height=64; const tc=T.getContext('2d'); tc.imageSmoothingEnabled=false; tc.drawImage(A,f*64,64,64,64,0,0,64,64); tc.globalCompositeOperation='source-atop'; tc.fillStyle='rgba(34,28,30,'+burn*0.85+')'; tc.fillRect(0,0,64,64); ctx.drawImage(T,-32,-35); } else if(s.ash&&t<s.ash.t0+0.5){ const A2=s.ash, p=clamp((t-A2.t0)/0.5), T=this._tmp||(this._tmp=document.createElement('canvas')); T.width=T.height=64; const tc=T.getContext('2d'); tc.imageSmoothingEnabled=false; tc.drawImage(A,A2.f*64,64,64,64,0,0,64,64); const id=tc.getImageData(0,0,64,64), D=id.data; for(let yy=0;yy<64;yy++)for(let xx=0;xx<64;xx++){ const k=(yy*64+xx)*4; if(D[k+3]===0) continue; const nz=(Math.sin(xx*12.9898+yy*78.233)*43758.5453)%1, n=nz<0?nz+1:nz, thr=p*1.25-(63-yy)/64*0.25; if(n<thr){ D[k+3]=0; continue; } const m=Math.min(1,p*1.3); D[k]=D[k]*(1-m)+52*m; D[k+1]=D[k+1]*(1-m)+46*m; D[k+2]=D[k+2]*(1-m)+48*m; } tc.putImageData(id,0,0); ctx.translate(Math.round(A2.x),Math.round(A2.y)); ctx.rotate(A2.ang); ctx.globalAlpha=1-p*p*0.6; ctx.drawImage(T,-32,-35); } ctx.restore(); } else if(this.assets&&this.assets.phong){ const I=this.assets.phong, al=clamp((t-0.46)/0.14)*clamp((1.4-t)/0.3), z=1.0, W=48*z; if(al>0){ ctx.save(); ctx.globalAlpha=al; ctx.imageSmoothingEnabled=false; ctx.fillStyle='rgba(20,8,36,0.5)'; ctx.fillRect(CX+22,FY-1,16,2); ctx.translate(CX+30,FY+2+(1-eo(clamp((t-0.46)/0.2)))*10+Math.sin(t*6)*0.6); ctx.drawImage(I,-W/2,-W+3,W,W); ctx.restore(); ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,CX+31,FY-34,12,0.45*al,2); ctx.restore(); } } if(t>0.08&&t<0.54&&!s.fire){ const k=clamp((t-0.08)/0.46), r=s.cr||1; ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,hx,hy,8+r*3,0.45*k,2); ctx.restore(); this._disc(ctx,hx,hy,r,0.35+0.1*Math.sin(t*40),1,2); }
        if(s.fire&&s.fp&&!(this.assets&&this.assets.phongAnim)){ const [x,y]=s.fp, H=s.fh||[]; const fl=Math.sin(t*55);
          // เปลวหางดาวหาง: ก้อนไฟเรียงตามเส้นทาง ใหญ่→เล็ก ส้ม→แดง
          for(let i=0;i<H.length;i++){ const q=i/H.length, r=1.2+q*4.4+Math.sin(t*40+i*1.7)*0.5; ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,H[i][0],H[i][1],r*2.6,0.22*q,2); ctx.restore(); this._disc(ctx,H[i][0],H[i][1]+Math.sin(t*30+i)*0.8,r,0.95-q*0.55,0.35+q*0.65,2); }
          // ลิ้นไฟที่พุ่งย้อนทิศ
          const dx=s.fv?s.fv[0]:1, dy=s.fv?s.fv[1]:0; for(let k=0;k<5;k++){ const ang=Math.atan2(-dy,-dx)+(k-2)*0.34+Math.sin(t*38+k*2)*0.18, L=9+((k*5)%4)*3+Math.sin(t*45+k)*2; for(let u=0;u<L;u+=1){ const w=1-u/L; this._px(ctx,x+Math.cos(ang)*(5+u),y+Math.sin(ang)*(5+u)+Math.sin(u*0.7+t*30+k)*0.8,2,Math.min(5,(u/L*5)|0),w); } }
          ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,x,y,26,0.5,2); this._glow(ctx,x,y,13,0.65,2); ctx.restore();
          // หัวลูกไฟ: วงนอกส้มแดง ในเหลือง แกนขาว
          this._disc(ctx,x,y,7+fl*0.4,0.85,1,2); this._disc(ctx,x,y,5.5,0.5,1,2); this._disc(ctx,x,y,3.6,0.15,1,0);
          // หัวกะโหลกในไฟ (ผีโพง)
          ctx.fillStyle='#3a0e08'; ctx.fillRect(Math.round(x)-3,Math.round(y)-2,2,2); ctx.fillRect(Math.round(x)+1,Math.round(y)-2,2,2); ctx.fillRect(Math.round(x)-1,Math.round(y),2,1); ctx.fillRect(Math.round(x)-2,Math.round(y)+2,5,1);
          ctx.fillStyle='#fff4c8'; ctx.fillRect(Math.round(x)-3,Math.round(y)-3,6,1);
          // วิญญาณฟ้า 3 ดวงโคจรรอบหัว
          for(let k=0;k<3;k++){ const a=t*11+k*2.094, wx=x+Math.cos(a)*10, wy=y+Math.sin(a)*5; ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,wx,wy,6,0.55,1); ctx.restore(); this._disc(ctx,wx,wy,1.8,0.2,1,1); } } }
      // ผีพราย / วิญญาณอาฆาต / ผีพรายฝูง
      if(sk==='phrai'){ const [hx,hy]=this.hand(); if(t>0.1&&t<0.55){ const k=clamp((t-0.1)/0.45); ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,hx,hy,10+k*6,0.4*k,1); ctx.restore(); }
        for(const g of s.gh){ if(t<g.t0) continue; const age=t-g.t0, al=clamp(age/0.15)*(t>3.0?clamp((3.3-t)/0.3):1); ctx.globalAlpha=1; this._wispTail(ctx,g,al*0.8); this._ghost(ctx,g,PHRAI,al,t,1.6,1.5); } }
      if(sk==='horde'){ const A8=this.assets&&this.assets.phrai8, M8=this.assets&&this.assets.phrai8Meta; for(const g of s.gh){ if(t<g.t0) continue; const age=t-g.t0, al=clamp(age/0.2)*(t>2.3?clamp((2.7-t)/0.4):1);
          if(A8&&M8){ const r=M8.rows.find(m=>m.anim==='idle'&&m.dir==='E'), f=Math.floor(t*8)%r.n, rise=eo(clamp(age/0.5)), bx=g.bx+Math.sin(t*1.6+g.ph)*2, by=g.by, bob=Math.round(Math.sin(t*3+g.ph)*1.5)-6; ctx.save(); ctx.imageSmoothingEnabled=false; ctx.globalAlpha=0.35*al; ctx.fillStyle='#0a1418'; ctx.fillRect(Math.round(bx)-7,Math.round(by)-1,14,3); ctx.beginPath(); ctx.rect(0,0,this.W,by+3); ctx.clip(); ctx.globalAlpha=al; ctx.drawImage(A8,f*M8.cell,r.row*M8.cell,M8.cell,M8.cell,Math.round(bx-r.cx),Math.round(by-r.feet+bob+(1-rise)*40),M8.cell,M8.cell); ctx.restore(); ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,bx,by-18+bob,16,0.22*al,1); ctx.restore(); }
          else { this._wispTail(ctx,g,al*0.6); this._ghost(ctx,g,PHRAI,al,t,1.4); } } }
      if(sk==='vengeful'){ for(const g of s.gh){ if(t<g.t0||g.state===0) continue; const al=clamp((t-g.t0)/0.12)*(t>3.0?clamp((3.4-t)/0.4):1); if(this.assets&&this.assets.vhead){ const V=this.assets.vhead, aa=al*(1-(g.fade||0)); if(aa>0.02){ let h=g.hd||0; if(h<0)h+=6.28318; const di=Math.round(h/(Math.PI/4))%8, bob=Math.sin(t*14+g.ang*3)*0.8; ctx.save(); ctx.globalAlpha=aa; ctx.imageSmoothingEnabled=false; ctx.drawImage(V,di*48,0,48,48,Math.round(g.x-24),Math.round(g.y-27+bob),48,48); ctx.globalCompositeOperation='lighter'; this._glow(ctx,g.x,g.y-3,12,0.3*aa,3); ctx.restore(); } } else { this._wispTail(ctx,g,al); this._ghost(ctx,g,WISP,al,t,0,1.6); } } }
      // ผีเฝ้ากาย
      if(sk==='guard'&&s.q>0){ const an=t*2.0, rx=26, ry=8, gx=CX+Math.cos(an)*rx, gy=FY-28+Math.sin(an)*ry-Math.sin(t*3)*2, front=Math.sin(an)>=0;
        // ไฟผี 5 ดวง โคจรรอบเอว (เปลวฟ้าซีด ตาแดง หางควัน) — ใช้แทนโดม
        const GA=true;   // ไม่วาดผีเฝ้ากายตัวใหญ่แล้ว (เหลือแต่กะโหลกลอย + ลายพื้น)
        if(!GA){
        // ผีเฝ้ากาย (ใหญ่ขึ้น) + หางแสง
        for(let i=1;i<12;i++){ const a2=an-i*0.14, x=CX+Math.cos(a2)*rx, y=FY-28+Math.sin(a2)*ry; ctx.globalAlpha=s.q*(1-i/12)*0.8; this._disc(ctx,x,y+3,2.2*(1-i/14),0.3+i/14,1,1); } ctx.globalAlpha=1;
        const g={x:gx,y:gy,dir:Math.cos(an)>=0?1:-1,ph:0}; ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,gx,gy,20,0.5*s.q,1); this._glow(ctx,gx,gy,9,0.4*s.q,0); ctx.restore(); this._bmp(ctx,GUARD,gx,gy,s.q*(front?1:0.7),g.dir<0,1,t,0,1.5);
        }
        this._guardSkulls(ctx,t,s,true); }
      // ปอบยักษ์
      // ยันต์
      if(sk==='talisman'){ const [sx]=s.S;
        if(s.tp){ this._tal(ctx,s.tp[0],s.tp[1],t*8,1); }
        for(const L of s.tal){ const a=(t-0.82)*4.2+L.a0, x=sx+Math.cos(a)*13, y=FY-30+Math.sin(a)*5; const ap=(this.stopAt!==null?clamp(1-(t-this.stopAt)/0.4):1); if(L.stamped&&t>L.stamped+0.1){ const aa=(t-0.82)*0.9+L.a0; const px=sx+Math.cos(aa)*12, py=FY-26+Math.sin(aa)*4; ctx.globalAlpha=0.7*s.aura*ap; this._tal(ctx,px,py,t*3+L.i,0.9); ctx.globalAlpha=1; } else if(!L.stamped||t<L.stamped+0.1){ this._tal(ctx,x,y,t*6+L.i,1); } }
        for(const L of s.tal){ const a=(t-0.82)*(L.stamped?0.9:4.2)+L.a0, r=L.stamped?12:13, x=sx+Math.cos(a)*r, y=(L.stamped?FY-26:FY-30)+Math.sin(a)*(L.stamped?4:5); ctx.globalAlpha=0.55; this._line(ctx,x,y,sx,FY-22,3,2,1); ctx.globalAlpha=1; }
        if(s.aura>0){ ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,sx,FY-18,22,0.32*s.aura*(0.8+0.2*Math.sin(t*5)),3); ctx.restore(); } }
      if(EXT[sk]&&EXT[sk].draw) EXT[sk].draw.call(this,ctx);
      // อนุภาค
      ctx.globalCompositeOperation='source-over';
      for(const p of this.parts){ const q=p.age/p.life, a=1-q*q;
        if(p.k==='s'){ ctx.fillStyle=fs(p.pal,Math.min(5,(q*4)|0),a); ctx.fillRect(Math.round(p.x),Math.round(p.y),1,1); if(q<0.6){ ctx.fillStyle=fs(p.pal,2,a*0.5); ctx.fillRect(Math.round(p.x-p.vx*0.02),Math.round(p.y-p.vy*0.02),1,1); } }
        else if(p.k==='g'){ const on=Math.sin(p.age*9+p.ph)>-0.3, ga=a*(on?1:0.4), x=Math.round(p.x), y=Math.round(p.y), G=GLY[((p.ph*7)|0)%GLY.length]; for(let j=0;j<5;j++)for(let i=0;i<5;i++){ if(G[j][i]==='1'){ ctx.fillStyle=fs(p.pal,j<2?0:1,ga); ctx.fillRect(x+i,y+j,1,1); } } }
        else if(p.k==='a'){ const x=Math.round(p.x+Math.sin(p.age*7+p.ph)*1.2), y=Math.round(p.y), c=fs(5,p.sh||3,Math.min(1,a*1.3)); ctx.fillStyle=c; ctx.fillRect(x,y,p.r>1.5?2:1,1); if(p.r>1.5) ctx.fillRect(x,y+1,1,1); if(p.em&&q<0.7){ ctx.fillStyle=fs(2,1,(1-q)*0.9); ctx.fillRect(x,y,1,1); } }
        else if(p.k==='k'){ const x=Math.round(p.x), y=Math.round(p.y), ka=Math.min(1,a*1.4); for(let j=0;j<7;j++)for(let i=0;i<9;i++){ const c=SKULL[j][i]; if(c==='.') continue; ctx.fillStyle=c==='K'?`rgba(20,4,20,${ka})`:`rgba(${230-j*8},${222-j*8},${196-j*8},${ka})`; ctx.fillRect(x-4+i,y-3+j,1,1); } ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,x,y,7,0.18*ka,p.pal); ctx.restore(); }
        else if(p.k==='m'){ const r=p.r*(0.6+q*0.9); this._disc(ctx,p.x,p.y,r,0.55+q*0.25,0.4*(1-q),p.pal); }
        else { this._disc(ctx,p.x,p.y,Math.max(0.6,p.r*(1-q*0.6)),q,Math.max(0,a),p.pal); } }
      if(EXT[sk]&&EXT[sk].drawTop) EXT[sk].drawTop.call(this,ctx);
      // แฟลร์
      for(const f of this.flares){ const q=f.age/f.life, a=1-q, L=f.L*(0.4+0.6*eo(q)); ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,f.x,f.y,L*0.6,0.7*a,f.pal); ctx.restore(); if(f.cross){ this._line(ctx,f.x-L,f.y,f.x+L,f.y,f.pal,0,a); this._line(ctx,f.x,f.y-L*0.7,f.x,f.y+L*0.7,f.pal,0,a); } }
      ctx.restore(); }
    // ยันต์กระดาษ (หมุนด้วยความกว้าง)
    _tal(ctx,x,y,ph,sc){ sc*=1.4; ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,x,y,9*sc,0.4,3); ctx.restore(); if(this.assets&&this.assets.talis){ const fi=Math.floor(((ph/6.28318)%1+1)%1*8)%8, z=0.58*sc/1.4, W=Math.round(32*z); ctx.save(); ctx.imageSmoothingEnabled=false; ctx.drawImage(this.assets.talis,fi*32,0,32,32,Math.round(x-W/2),Math.round(y-W/2),W,W); ctx.restore(); return; } const w=Math.max(1,Math.round(5*Math.abs(Math.cos(ph))*sc)), h=Math.round(9*sc); const X=Math.round(x-w/2), Y=Math.round(y-h/2); ctx.fillStyle='#f5ecd2'; ctx.fillRect(X,Y,w,h); ctx.fillStyle='#d8c690'; ctx.fillRect(X,Y+h-1,w,1); ctx.fillStyle='#d83a3a'; if(w>=3){ ctx.fillRect(X+Math.floor(w/2),Y+1,1,h-3); ctx.fillRect(X+1,Y+3,w-2,1); } else ctx.fillRect(X,Y+1,w,h-3); ctx.fillStyle='#9a2020'; ctx.fillRect(X,Y+h,1,2); }
    // ปอบยักษ์ (วาดด้วยโค้ด · placeholder)
    _drawPop(ctx,P,t){ const sc=P.s, al=P.al===undefined?1:P.al; if(al<=0.02) return;
      if(this.assets&&this.assets.pop){ const I=this.assets.pop, z=1.9*(0.9+0.1*sc), q=clamp((t-P.t0)/0.6), rise=eob(q), sw=P.sw?clamp((t-P.swT)/0.4):0, swe=sw<1?eo(sw):1, ret=P.sw?clamp((t-P.swT-0.5)/0.45):0, lunge=(this.assets.popAnim?-6:-16)*swe*(1-ret), W=48*z, bob=Math.sin(t*3)*1.2*(1-swe), lean=(this.assets.popAnim?0:-0.1*swe*(1-ret));
        ctx.save(); ctx.globalAlpha=al; ctx.beginPath(); ctx.rect(0,0,this.W,FY+3); ctx.clip(); ctx.imageSmoothingEnabled=false;
        ctx.fillStyle='rgba(20,8,36,0.55)'; for(let x=-20;x<=20;x++){ const w=Math.sqrt(Math.max(0,1-(x/20)*(x/20)))*3; ctx.fillRect(Math.round(P.x+lunge+x),FY-Math.round(w/2),1,Math.max(1,Math.round(w))); }
        ctx.translate(Math.round(P.x+lunge),FY+3+(1-rise)*70+bob); ctx.rotate(lean); const PA=this.assets.popAnim; if(PA){ let r=0,f=Math.floor(t*9)%9; if(t>=1.6&&t<2.0){ r=1; f=Math.min(3,Math.floor((t-1.6)/0.1)); } else if(t>=2.0&&t<2.2){ r=1; f=4+Math.min(2,Math.floor((t-2.0)/0.07)); } else if(t>=2.2&&t<2.6){ r=1; f=t>2.4?8:7; } ctx.drawImage(PA,f*64,r*64,64,64,Math.round(-30*z),Math.round(-53*z),Math.round(64*z),Math.round(64*z)); } else ctx.drawImage(I,-W/2,-W+3*z,W,W);
        ctx.restore();
        ctx.save(); ctx.globalCompositeOperation='lighter'; ctx.globalAlpha=al; this._glow(ctx,P.x+lunge+4*z*0.4,FY-W*0.62,10,0.5,3); ctx.restore();
        if(P.sw&&t>P.swT&&t<P.swT+0.45){ const q2=clamp((t-P.swT)/0.2), fa=1-clamp((t-P.swT-0.12)/0.33); ctx.save(); for(let c=0;c<3;c++){ const off=(c-1)*6; for(let k=0;k<Math.round(70*eo(q2));k++){ const u=k/70, x=lerp(P.x+10,this.TX+6,u)+off*0.2, y=lerp(FY-48,FY-8,u)+off*(1-u)*0.8+Math.sin(u*3.14)*(-6); const th=c===1?2:1; for(let w=0;w<th;w++){ ctx.fillStyle=fs(3,u>0.85?2:(c===1?0:1),fa*(1-u*0.3)); ctx.fillRect(Math.round(x),Math.round(y+w),1,1); } } } ctx.restore(); }
        return; } const fx=Math.round(P.x), fy=FY+2; const S=(v)=>v*sc; const rise=clamp((t-P.t0)/0.6);
      ctx.save(); ctx.globalAlpha=al; ctx.beginPath(); ctx.rect(0,0,this.W,FY+1); ctx.clip();
      const sw=P.sw?clamp((t-P.swT)/0.4):0, swe=sw<1?eo(sw):1;
      const by=fy-S(16), bob=Math.round(Math.sin(t*3)*1.2*sc);
      const col=(base,sh)=>`rgb(${Math.max(0,base[0]-sh)},${Math.max(0,base[1]-sh)},${Math.max(0,base[2]-sh)})`;
      // เงาใต้
      ctx.fillStyle='rgba(20,8,36,0.55)'; for(let x=-18;x<=18;x++){ const w=Math.sqrt(Math.max(0,1-(x/18)*(x/18)))*3; ctx.fillRect(fx+x,fy-1-Math.round(w/2),1,Math.max(1,Math.round(w))); }
      // ลำตัว
      for(let y=-18;y<=17;y++) for(let x=-17;x<=17;x++){ const e=(x/(S(15)))*(x/(S(15)))+((y+0)/(S(16)))*((y+0)/(S(16))); if(e>1) continue; const sh=Math.round(e*38)+((x+y)%3===0?6:0)+(x>6?-6:0); ctx.fillStyle=col([76,60,112],sh); ctx.fillRect(fx+x-Math.round(S(2)),by+y+bob,1,1); }
      // ผ้านุ่ง/เชือก
      ctx.fillStyle='#2a1a3a'; ctx.fillRect(fx-S(12),by+S(10)+bob,S(24),Math.max(2,Math.round(S(5)))); ctx.fillStyle='#c83a3a'; for(let i=-6;i<=6;i++) ctx.fillRect(fx+i*Math.round(S(2)),by+S(9)+bob,1,1);
      // หัว
      const hx=fx+Math.round(S(3)), hy=by-Math.round(S(19))+bob; for(let y=-10;y<=10;y++) for(let x=-10;x<=10;x++){ const e=(x/S(9))*(x/S(9))+(y/S(9))*(y/S(9)); if(e>1) continue; ctx.fillStyle=col([150,158,196],Math.round(e*60)+(y>4?10:0)); ctx.fillRect(hx+x,hy+y,1,1); }
      // ผมชี้ฟู
      for(let i=0;i<14;i++){ const a=-3.05+i*(2.96/13), L=S(11+((i*7)%5)*2+Math.sin(t*5+i)*1.4); for(let k=S(8);k<L;k++){ const x=hx+Math.cos(a)*k, y=hy+Math.sin(a)*k*0.95+((k-S(8))*0.1); ctx.fillStyle=k>L-3?'#1b1430':(k>S(9)?'#0f0a20':'#241838'); ctx.fillRect(Math.round(x),Math.round(y),1,1); } }
      for(let i=0;i<8;i++){ const a=-0.2+i*0.45, L=S(7+((i*5)%4)*2+Math.sin(t*4+i)*1.2); for(let k=S(8);k<L+S(6);k++){ const x=hx+Math.cos(a)*k+ (k-8)*0.1, y=hy+S(2)+Math.sin(a)*k*0.8; ctx.fillStyle='#120c24'; ctx.fillRect(Math.round(x),Math.round(y),1,1); } }
      // ตาแดงเรืองแสง
      ctx.save(); ctx.globalCompositeOperation='lighter'; this._glow(ctx,hx-S(3),hy-S(1),9*sc,0.55*al,3); this._glow(ctx,hx+S(4),hy-S(1),9*sc,0.55*al,3); ctx.restore();
      ctx.fillStyle='#ff4040'; for(const ex of [-S(4),S(3)]) { ctx.fillRect(hx+Math.round(ex),hy-Math.round(S(2)),3,2); } ctx.fillStyle='#fff0e0'; ctx.fillRect(hx-Math.round(S(4))+1,hy-Math.round(S(2)),1,1); ctx.fillRect(hx+Math.round(S(3))+1,hy-Math.round(S(2)),1,1);
      ctx.fillStyle='#1a0820'; ctx.fillRect(hx-Math.round(S(5)),hy-Math.round(S(4)),4,1); ctx.fillRect(hx+Math.round(S(2)),hy-Math.round(S(4)),4,1);
      // ปากกว้าง ฟันขาว
      const my=hy+Math.round(S(4)); ctx.fillStyle='#1a0510'; ctx.fillRect(hx-Math.round(S(6)),my,Math.round(S(13)),Math.max(2,Math.round(S(4)))); ctx.fillStyle='#f4ecdc'; for(let i=0;i<Math.round(S(13));i+=2){ ctx.fillRect(hx-Math.round(S(6))+i,my,1,1); ctx.fillRect(hx-Math.round(S(6))+i+1,my+Math.max(1,Math.round(S(3))),1,1); }
      // แขน: ขวา(ตะปบ) / ซ้าย
      const arm=(sx,sy,ex,ey,w)=>{ const n=Math.max(Math.abs(ex-sx),Math.abs(ey-sy))|0; for(let k=0;k<=n;k++){ const q=n?k/n:0, x=lerp(sx,ex,q), y=lerp(sy,ey,q); for(let ww=-w;ww<=w;ww++){ ctx.fillStyle=col([100,106,150],Math.round((1-q)*30+Math.abs(ww)*14)); ctx.fillRect(Math.round(x),Math.round(y+ww),1,1); } } };
      const sx0=fx+S(12), sy0=by-S(8)+bob; const rx=lerp(fx+S(24),this.TX-48,swe), ry=lerp(by-S(26),fy-S(6),swe)+bob; arm(sx0,sy0,rx,ry,Math.max(1,Math.round(S(2.5)))); const wob=Math.sin(t*4)*1.5; arm(fx-S(12),by-S(6)+bob,fx-S(20),by+S(10)+bob+wob,Math.max(1,Math.round(S(2.2))));
      // เล็บ
      ctx.fillStyle='#f0e8d4'; for(let c=-1;c<=1;c++){ const ex=rx+7*c*0+ (c===0?5:3), ey=ry+c*3; for(let k=0;k<5;k++){ ctx.fillRect(Math.round(rx+2+k*(1+(1-Math.abs(c))*0.6)),Math.round(ry+c*3+k*0.8*(swe>0.1?1:0.3)),1,1); } }
      ctx.restore();
      // รอยเล็บฟาด
      if(P.sw&&t>P.swT&&t<P.swT+0.45){ const q=clamp((t-P.swT)/0.2), fa=1-clamp((t-P.swT-0.12)/0.33); ctx.save(); for(let c=0;c<3;c++){ const off=(c-1)*6; for(let k=0;k<Math.round(70*eo(q));k++){ const u=k/70, x=lerp(P.x-4,this.TX-52,u)+off*0.2, y=lerp(FY-48,FY-8,u)+off*(1-u)*0.8+Math.sin(u*3.14)*(-6); const th=c===1?2:1; for(let w=0;w<th;w++){ ctx.fillStyle=fs(3,u>0.85?2:(c===1?0:1),fa*(1-u*0.3)); ctx.fillRect(Math.round(x),Math.round(y+w),1,1); } } } ctx.restore(); } }
  }
  ShamanVfx.assets=null; ShamanVfx.LOOPS=LOOPS;
  // ลงทะเบียนสกิลเพิ่ม (shaman_v3_pack · shared/shamanV3.js): ShamanVfx.register(key,{name,dur,tint,skip,loop,pose,offset,init,update,drawBack,draw,drawTop,ownDim})
  ShamanVfx.EXT=EXT; ShamanVfx.register=function(k,d){ EXT[k]=d; DUR[k]=d.dur; NAME[k]=d.name; TINT[k]=d.tint||'255,226,150'; SKIP[k]=d.skip||0; if(d.loop) LOOPS[k]=1; };
  ShamanVfx.PAL=PAL; ShamanVfx.H={clamp,lerp,eo,ei,eio,eob,fs,rng,CX,FY,SY,GPS,SKULL,GLY};
  root.ShamanVfx=ShamanVfx;
})(__root);
export const ShamanVfx = __root.ShamanVfx;
