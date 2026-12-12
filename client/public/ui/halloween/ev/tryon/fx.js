/* โค้ดเอฟเฟกต์ลองใส่จากแพ็ก siam_halloween_pack_v3 (source/fx.js + dm.js) — สร้างโดย tools/import_hw_event_ui.py ห้ามแก้มือ */
/* WeaponCostumeFx v2 — เอฟเฟกต์คอสตูม/ธาตุ/ระดับตีบวก ที่อาวุธ (code-drawn pixel)
   ธีม: lacquer naga moon (คอสตูม) · fire water wind earth light dark (ธาตุ) · enh (ทอง-ขาว สำหรับระดับตีบวก)
   const fx=new WeaponCostumeFx('fire',{seed,intensity,level})   level = null (เต็ม) หรือ 0–15 (ระดับตีบวก)
   fx.setSprite(frameOrWeaponImg, maskOrNull); fx.setLevel(n); fx.update(dt); fx.draw(ctx,cx,cy,scale,flip) */
(function(root){
function mb(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const rgb=c=>'rgb('+c[0]+','+c[1]+','+c[2]+')';
const hsv=(h,sa,v)=>{h=((h%360)+360)%360/60;const i=Math.floor(h),f=h-i,p=v*(1-sa),q=v*(1-sa*f),t=v*(1-sa*(1-f));const m=[[v,t,p],[q,v,p],[p,v,t],[p,q,v],[t,p,v],[v,p,q]][i%6];return [Math.round(m[0]*255),Math.round(m[1]*255),Math.round(m[2]*255)]};
const RB7=[[255,70,70],[255,150,50],[255,225,70],[90,220,110],[70,170,255],[110,100,255],[200,100,240]];
const THEMES={
 lacquer:{name:'ลงรักปิดทอง',glow:[[255,196,64],[200,32,36]],sweep:[[255,236,160],[255,255,240]],spark:[255,226,120],ember:[[255,244,190],[255,196,64],[226,90,36],[150,24,28]],rate:26,kinds:[['ember',.7],['gold',.3]],tint:[255,200,80,.1],per:2.2},
 naga:{name:'นาคราชมรกต',glow:[[60,230,150],[18,110,86]],sweep:[[150,255,200],[235,255,240]],spark:[170,255,120],ember:[[220,255,200],[110,240,160],[30,170,110],[12,90,70]],rate:22,kinds:[['wisp',.75],['flake',.25]],pat:'scale',patc:[40,200,130],per:2.8},
 moon:{name:'จันทราเงิน',glow:[[190,214,255],[70,96,190]],sweep:[[225,236,255],[255,255,255]],spark:[235,244,255],ember:[[255,255,255],[200,222,255],[130,160,235],[70,90,180]],rate:18,kinds:[['star',.78],['cres',.22]],tint:[220,232,255,.14],per:2.2},
 fire:{name:'ธาตุไฟ',glow:[[255,150,40],[210,40,20]],sweep:[[255,210,120],[255,250,220]],spark:[255,210,90],ember:[[255,250,200],[255,190,50],[235,90,25],[120,20,15]],rate:34,kinds:[['ember',.85],['gold',.15]],tint:[255,120,30,.14],flick:1,per:1.8},
 water:{name:'ธาตุน้ำ',glow:[[90,200,255],[30,90,200]],sweep:[[190,240,255],[255,255,255]],spark:[200,245,255],ember:[[235,250,255],[140,220,255],[60,150,235],[25,70,170]],rate:24,kinds:[['drop',.55],['wisp',.45]],pat:'wave',patc:[110,210,255],per:2.4},
 wind:{name:'ธาตุลม',glow:[[170,255,220],[70,170,150]],sweep:[[225,255,240],[255,255,255]],spark:[230,255,245],ember:[[255,255,255],[205,250,235],[140,225,200],[80,170,150]],rate:30,kinds:[['streak',.8],['wisp',.2]],per:1.5},
 earth:{name:'ธาตุดิน',glow:[[230,170,70],[120,80,30]],sweep:[[250,215,140],[255,245,205]],spark:[255,205,100],ember:[[250,225,160],[210,150,70],[150,100,45],[80,52,28]],rate:20,kinds:[['rock',.8],['gold',.2]],pat:'stone',patc:[160,110,50],per:3},
 light:{name:'ธาตุแสง',glow:[[255,250,200],[255,210,90]],sweep:[[255,255,235],[255,255,255]],spark:[255,248,200],ember:[[255,255,245],[255,245,190],[255,215,110],[230,170,60]],rate:22,kinds:[['star',.55],['gold',.45]],tint:[255,245,190,.18],per:1.7},
 dark:{name:'ธาตุมืด',glow:[[170,90,230],[50,20,90]],sweep:[[200,140,255],[240,215,255]],spark:[200,130,255],ember:[[210,150,255],[140,70,200],[80,35,140],[35,15,70]],rate:22,kinds:[['smoke',.75],['wisp',.25]],tint:[90,30,140,.22],per:2.6},
 enh:{name:'ระดับตีบวก (ทอง-ขาว)',glow:[[255,232,140],[255,170,40]],sweep:[[255,245,190],[255,255,250]],spark:[255,235,130],ember:[[255,255,235],[255,230,120],[245,175,55],[165,105,30]],rate:26,kinds:[['gold',.6],['star',.4]],tint:[255,225,120,.12],per:2.2},
 blood:{name:'เลือดหยด',glow:[[236,40,52],[104,8,24]],sweep:[[255,120,112],[255,226,216]],spark:[255,96,88],ember:[[255,160,140],[222,34,46],[150,12,30],[72,6,18]],rate:30,kinds:[['drip',.62],['splat',.14],['smoke',.16],['ember',.12]],pat:'vein',patc:[210,22,42],tint:[150,8,22,.2],beat:1,per:3.2},
 blood_gold:{name:'ชาดโลหิตปิดทอง',glow:[[255,198,70],[172,16,30]],sweep:[[255,236,160],[255,255,240]],spark:[255,226,120],ember:[[255,236,170],[232,58,46],[160,14,30],[80,6,20]],rate:26,kinds:[['drip',.42],['gold',.34],['splat',.1],['ember',.14]],pat:'vein',patc:[255,204,80],tint:[200,30,30,.16],per:2.4},
 blood_petal:{name:'บัวโลหิต',glow:[[255,126,156],[150,12,52]],sweep:[[255,200,216],[255,246,248]],spark:[255,200,216],ember:[[255,236,242],[255,112,142],[200,30,82],[110,10,50]],rate:24,kinds:[['petal',.62],['drip',.18],['wisp',.2]],tint:[255,70,120,.12],per:2.8},
 blood_night:{name:'ราตรีโลหิต',glow:[[226,26,52],[36,0,20]],sweep:[[200,60,90],[255,190,200]],spark:[255,70,90],ember:[[232,124,144],[176,18,44],[84,4,26],[26,2,14]],rate:22,kinds:[['smoke',.44],['drip',.3],['bat',.07],['splat',.1],['ember',.09]],pat:'vein',patc:[232,32,62],tint:[24,0,16,.34],beat:1,per:3.6},
 blood_ruby:{name:'ทับทิมโลหิต',glow:[[255,96,116],[122,6,38]],sweep:[[255,196,206],[255,255,255]],spark:[255,204,214],ember:[[255,240,244],[255,92,112],[192,16,54],[100,6,34]],rate:22,kinds:[['shard',.42],['drip',.28],['star',.3]],pat:'wave',patc:[255,150,172],tint:[255,60,90,.14],per:2.0},
 blood_river:{name:'ธารโลหิต',glow:[[242,42,58],[98,6,22]],sweep:[[255,134,124],[255,232,226]],spark:[255,104,92],ember:[[255,172,152],[226,36,50],[150,12,30],[72,6,18]],rate:36,kinds:[['rill',.6],['drip',.3],['splat',.1]],pat:'flow',patc:[222,24,46],tint:[140,6,20,.18],per:3},
 blood_flame:{name:'โลหิตเพลิง',glow:[[255,100,44],[152,10,26]],sweep:[[255,172,112],[255,242,204]],spark:[255,172,92],ember:[[255,232,192],[255,112,52],[202,26,32],[72,6,16]],rate:38,kinds:[['ember',.5],['wisp',.28],['drip',.14],['smoke',.08]],tint:[220,40,24,.18],flick:1,per:2.0},
 rainbow:{name:'รุ้งพิกเซล',glow:[[255,150,210],[90,70,210]],rb:1,sweep:[[255,255,255],[255,255,255]],spark:[255,255,255],ember:[[255,255,255],[255,230,120],[120,230,255],[255,140,220]],rate:36,kinds:[['rbow',.58],['star',.32],['gold',.1]],pat:'rainbow',per:2.4},
 rainbow_drip:{name:'สายรุ้งหยด',glow:[[255,170,220],[80,110,230]],rb:1,sweep:[[255,255,255],[255,255,255]],spark:[255,255,255],ember:[[255,255,255],[255,230,120],[120,230,255],[255,140,220]],rate:30,kinds:[['drip',.6],['rbow',.25],['splat',.15]],pat:'rainbow',per:3.2},
 rainbow_holo:{name:'โฮโลแกรมรุ้ง',glow:[[200,240,255],[140,110,255]],rb:1,sweep:[[255,255,255],[255,255,255]],spark:[255,255,255],ember:[[255,255,255],[255,230,120],[120,230,255],[255,140,220]],rate:26,kinds:[['star',.5],['rbow',.35],['wisp',.15]],pat:'holo',per:3},
 rainbow_neon:{name:'รุ้งนีออน 8 บิต',glow:[[255,255,255],[60,60,255]],rb:2,sweep:[[255,255,255],[255,255,255]],spark:[255,255,255],ember:[[255,255,255],[255,230,120],[120,230,255],[255,140,220]],rate:38,kinds:[['streak',.55],['rbow',.3],['star',.15]],pat:'rainbow',per:1.8},
 hw_pumpkin:{name:'ฟักทองไฟผี',glow:[[255,150,30],[120,40,150]],sweep:[[255,222,130],[255,255,232]],spark:[255,200,80],ember:[[255,240,170],[255,160,40],[200,60,20],[90,20,60]],rate:30,kinds:[['ember',.42],['pump',.2],['wisp',.2],['bat',.18]],pat:'stripe',patc:[255,120,20],tint:[255,110,20,.14],flick:1,per:2.2},
 hw_wisp:{name:'ไฟกระสือ',glow:[[140,255,175],[40,120,100]],sweep:[[200,255,220],[245,255,250]],spark:[190,255,200],ember:[[235,255,240],[130,245,170],[50,170,130],[20,80,80]],rate:28,kinds:[['wisp',.45],['ghost',.2],['flake',.15],['star',.2]],pat:'wave',patc:[150,255,190],tint:[90,255,150,.16],per:2.6},
 hw_candy:{name:'ลูกอมสาปแช่ง',glow:[[255,170,60],[150,70,220]],sweep:[[255,255,255],[255,255,255]],spark:[255,230,150],ember:[[255,255,240],[255,170,60],[170,90,230],[90,40,130]],rate:34,kinds:[['candy',.55],['star',.3],['drop',.15]],pat:'stripe',patc:[255,250,235],per:2.0},
 hw_bone:{name:'จันทน์ผีหลอก',glow:[[205,150,255],[40,20,74]],sweep:[[232,212,255],[255,255,255]],spark:[225,200,255],ember:[[250,245,255],[205,170,250],[130,80,200],[52,26,92]],rate:26,kinds:[['skullp',.18],['smoke',.34],['bat',.2],['ghost',.18],['wisp',.1]],tint:[60,20,100,.24],beat:1,per:3.2}
};
// ระดับตีบวก 0–15 → ค่าความแรงของแต่ละชั้น
const LV=[[0,0,0,0,0],[.25,0,0,0,0],[.3,0,0,0,0],[.36,0,0,0,0],[.42,0,0,0,0],[.5,.4,.15,0,0],[.55,.5,.25,0,0],[.6,.6,.3,0,0],[.7,.7,.4,.35,0],[.75,.8,.45,.45,0],[.85,1,.7,.6,0],[.9,1,.75,.7,0],[.95,1,.8,.8,0],[1,1,.9,.9,.3],[1.1,1,1,1,.6],[1.2,1,1,1,1]];
// [aura, sweep, particles, twinkle, outerRing]
class WeaponCostumeFx{
 constructor(theme,o){ this.name=theme; this.th=THEMES[theme]; this.o=Object.assign({seed:1,intensity:1,pad:14,level:null},o||{});
  this.r=mb(this.o.seed); this.t=0; this.parts=[]; this.acc=0; this.tw=0; this.P=this.o.pad; this.w=0; this.h=0; this.setLevel(this.o.level); }
 static get THEMES(){ return THEMES; }
 setLevel(n){ this.o.level=(n==null?null:Math.max(0,Math.min(15,Math.round(n)))); this.lv=this.o.level==null?[1,1,1,1,0]:LV[this.o.level]; }
 setSprite(img,mask){
  const w=img.width,h=img.height,P=this.P, same=(this.w===w&&this.h===h&&this.L);
  this.w=w; this.h=h;
  const cp=(im)=>{ const c=document.createElement('canvas'); c.width=w; c.height=h; c.getContext('2d').drawImage(im,0,0); return c; };
  this.src=cp(img); this.sil=mask?cp(mask):this.src;
  const d=this.sil.getContext('2d').getImageData(0,0,w,h).data;
  const m=new Uint8Array(w*h); this.all=[]; this.edge=[];
  for(let i=0;i<w*h;i++) m[i]=d[i*4+3]>110?1:0;
  for(let y=0;y<h;y++)for(let xx=0;xx<w;xx++){ if(!m[y*w+xx]) continue; this.all.push([xx,y]);
    if(!xx||!y||xx==w-1||y==h-1||!m[y*w+xx-1]||!m[y*w+xx+1]||!m[(y-1)*w+xx]||!m[(y+1)*w+xx]) this.edge.push([xx,y]); }
  this.m=m; this.drips=this.edge.filter(([x,y])=>y+1<h&&!m[(y+1)*w+x]);
  const tint=col=>{ const t=document.createElement('canvas'); t.width=w; t.height=h; const q=t.getContext('2d'); q.drawImage(this.sil,0,0); q.globalCompositeOperation='source-in'; q.fillStyle=rgb(col); q.fillRect(0,0,w,h); return t; };
  this._tint=tint; this.g1=tint(this.th.glow[0]); this.g2=tint(this.th.glow[1]);
  if(!same){
   this.L=document.createElement('canvas'); this.L.width=w+2*P; this.L.height=h+2*P; this.Lx=this.L.getContext('2d');
   this.O=document.createElement('canvas'); this.O.width=w; this.O.height=h; this.Ox=this.O.getContext('2d');
   this.parts=[];
  }
 }
 _kind(){ let x=this.r(); for(const[k,p]of this.th.kinds){ if((x-=p)<=0) return k; } return this.th.kinds[0][0]; }
 _spawn(){
  if(!this.all||!this.all.length) return; const r=this.r, k=this._kind();
  const pick=a=>a[(r()*a.length)|0]; const e=pick(this.edge.length?this.edge:this.all), P=this.P;
  const p={k,x:e[0]+P,y:e[1]+P,vx:(r()-.5)*6,vy:-(8+r()*12),age:0,life:.8+r()*.8,ph:r()*6,h:[]};
  if(k==='star'||k==='cres'){ p.vy=-2-r()*5; p.vx=(r()-.5)*5; p.life=1.2+r()*1.2; }
  else if(k==='wisp'){ p.vy=-(7+r()*9); p.vx=(r()-.5)*4; p.life=.9+r()*.9; }
  else if(k==='flake'){ p.vy=5+r()*8; p.vx=(r()-.5)*4; }
  else if(k==='drop'){ p.vy=-(3+r()*6); p.vx=(r()-.5)*6; p.life=.9+r()*.7; }
  else if(k==='streak'){ p.vx=(this.flipDir||1)*(30+r()*30); p.vy=(r()-.5)*5; p.life=.35+r()*.3; }
  else if(k==='rock'){ p.vy=-(10+r()*16); p.vx=(r()-.5)*14; p.life=.8+r()*.5; }
  else if(k==='smoke'){ p.vy=-(3+r()*6); p.vx=(r()-.5)*4; p.life=1+r()*.9; }
  else if(k==='drip'){ const d=(this.drips&&this.drips.length)?pick(this.drips):e; p.x=d[0]+P; p.y=d[1]+P+1; p.vx=0; p.vy=0; p.hang=.5+r()*.9; p.life=p.hang+.95; }
  else if(k==='splat'){ p.vx=(r()<.5?-1:1)*(8+r()*18); p.vy=-(6+r()*12); p.life=.45+r()*.3; }
  else if(k==='petal'){ p.vx=(r()-.5)*5; p.vy=2+r()*5; p.life=1.4+r()*.9; }
  else if(k==='shard'){ p.vx=(r()-.5)*3; p.vy=-(1+r()*3); p.life=1.1+r()*.9; }
  else if(k==='bat'){ p.vx=(r()<.5?-1:1)*(6+r()*10); p.vy=-(6+r()*8); p.life=1.3+r()*.7; }
  else if(k==='ghost'){ p.vy=-(4+r()*6); p.vx=(r()-.5)*4; p.life=1.1+r()*.8; }
  else if(k==='pump'||k==='skullp'){ p.vy=-(6+r()*8); p.vx=(r()-.5)*7; p.life=.9+r()*.6; }
  else if(k==='candy'){ p.vy=-(8+r()*12); p.vx=(r()-.5)*9; p.life=.9+r()*.7; }
  else if(k==='rill'){ const d=pick(this.all); p.x=d[0]+P; p.y=d[1]+P; p.vx=0; p.vy=8+r()*10; p.life=.55+r()*.35; }
  this.parts.push(p);
 }
 update(dt){
  if(!this.all) return; dt=Math.min(dt,0.05); this.t+=dt; if(!this.all.length){ this.parts=[]; return; }
  const lv=this.lv, sz=Math.max(.6,Math.min(1.6,this.all.length/220));
  this.acc+=this.th.rate*this.o.intensity*lv[2]*dt*sz; while(this.acc>=1){this.acc-=1; this._spawn();}
  this.tw+=dt*3.2*this.o.intensity*lv[3]; while(this.tw>=1){this.tw-=1; const a=this.all[(this.r()*this.all.length)|0]; this.parts.push({k:'tw',x:a[0]+this.P,y:a[1]+this.P,vx:0,vy:0,age:0,life:.5+this.r()*.3,ph:0,h:[]});}
  for(const p of this.parts){ p.age+=dt;
    if(p.k==='wisp'){ p.h.push([p.x,p.y]); if(p.h.length>3) p.h.shift(); p.x+=Math.sin(p.age*6+p.ph)*10*dt+p.vx*dt; p.y+=p.vy*dt; }
    else if(p.k==='streak'){ p.h.push([p.x,p.y]); if(p.h.length>4) p.h.shift(); p.x+=p.vx*dt; p.y+=p.vy*dt+Math.sin(p.age*14+p.ph)*8*dt; }
    else if(p.k==='star'||p.k==='cres'){ p.x+=Math.sin(p.age*2+p.ph)*3*dt+p.vx*dt; p.y+=p.vy*dt; }
    else if(p.k==='drop'){ p.vy+=22*dt; p.x+=p.vx*dt; p.y+=p.vy*dt; }
    else if(p.k==='drip'){ if(p.age>p.hang){ p.vy+=95*dt; p.y+=p.vy*dt; } }
    else if(p.k==='splat'){ p.vy+=70*dt; p.x+=p.vx*dt; p.y+=p.vy*dt; }
    else if(p.k==='petal'){ p.x+=Math.sin(p.age*3+p.ph)*9*dt+p.vx*dt; p.y+=p.vy*dt; }
    else if(p.k==='bat'){ p.x+=p.vx*dt; p.y+=p.vy*dt+Math.sin(p.age*9+p.ph)*10*dt; }
    else if(p.k==='rill'){ p.vy+=150*dt; p.y+=p.vy*dt; }
    else if(p.k==='ghost'){ p.x+=Math.sin(p.age*4+p.ph)*7*dt+p.vx*dt; p.y+=p.vy*dt; }
    else if(p.k==='pump'||p.k==='skullp'||p.k==='candy'){ p.vy+=14*dt; p.x+=p.vx*dt; p.y+=p.vy*dt; }
    else if(p.k==='rock'){ p.vy+=46*dt; p.x+=p.vx*dt; p.y+=p.vy*dt; }
    else if(p.k==='smoke'){ p.x+=Math.sin(p.age*3+p.ph)*5*dt+p.vx*dt; p.y+=p.vy*dt; }
    else { p.x+=p.vx*dt; p.y+=p.vy*dt; if(p.k==='ember'||p.k==='gold'||p.k==='rbow') p.vx+=Math.sin(p.age*9+p.ph)*10*dt; }
  }
  this.parts=this.parts.filter(p=>p.age<p.life);
  if(this.parts.length>280) this.parts.splice(0,this.parts.length-280);
 }
 _px(x,y,c,a,w,h){ const q=this.Lx; q.globalAlpha=a==null?1:a; q.fillStyle=rgb(c); q.fillRect(Math.round(x),Math.round(y),w||1,h||1); q.globalAlpha=1; }
 _rbE(p){ const h=p.ph*57+this.t*90; return [hsv(h,.3,1),hsv(h,.85,1),hsv(h,1,.75),hsv(h,1,.45)]; }
 _band(q,s,bw,col,a){ q.globalAlpha=a; q.fillStyle=rgb(col); for(let y=0;y<this.h;y++){ const x0=Math.round(s-y*0.7-bw/2); q.fillRect(x0,y,bw,1); } q.globalAlpha=1; }
 draw(ctx,cx,cy,scale,flip){
  if(!this.src) return; scale=scale||4; this.flipDir=flip?-1:1; const th=this.th,P=this.P,w=this.w,h=this.h,t=this.t,q=this.Lx,lv=this.lv;
  q.clearRect(0,0,this.L.width,this.L.height);
  const fl=th.beat?(.74+.34*Math.pow(Math.max(0,Math.sin(t*4.2)),10)+.2*Math.pow(Math.max(0,Math.sin(t*4.2-.9)),10)):th.flick?(.8+.2*Math.sin(t*17)+.1*Math.sin(t*29)):1;
  const pul=Math.min(1,(.55+.25*Math.sin(t*3.2)*this.o.intensity)*fl)*lv[0];
  if(th.rb){ const hu=th.rb===2?Math.floor(t*2.4)%7*(360/7):(t*70)%360; this.g1=this._tint(hsv(hu,.45,1)); this.g2=this._tint(hsv(hu+50,.9,.85)); }
  if(pul>0){
   q.globalAlpha=Math.min(1,pul*.5); for(const[dx,dy]of[[-2,0],[2,0],[0,-2],[0,2],[-2,-2],[2,2],[-2,2],[2,-2]]) q.drawImage(this.g2,P+dx,P+dy);
   q.globalAlpha=Math.min(1,pul); for(const[dx,dy]of[[-1,0],[1,0],[0,-1],[0,1]]) q.drawImage(this.g1,P+dx,P+dy);
   if(lv[4]>0){ q.globalAlpha=lv[4]*.35*(.7+.3*Math.sin(t*4)); for(const[dx,dy]of[[-3,0],[3,0],[0,-3],[0,3],[-3,-1],[3,1]]) q.drawImage(this.g1,P+dx,P+dy); }
   q.globalAlpha=1;
  }
  q.drawImage(this.src,P,P);
  const o=this.Ox; o.clearRect(0,0,w,h);
  if(lv[1]>0){
   if(th.pat==='scale'){ const sc=Math.floor(t*3); o.fillStyle=rgb(th.patc); for(const[x,y]of this.all){ const xx=x+((y>>1)&1)*2+sc; if(y%2===0&&(xx%4+4)%4===0){ o.globalAlpha=.42*lv[1]; o.fillRect(x,y,1,1);} } o.globalAlpha=1; }
   else if(th.pat==='wave'){ o.fillStyle=rgb(th.patc); const sc=t*7; for(const[x,y]of this.all){ if(Math.sin((x+y*.6)*.9-sc)>.72){ o.globalAlpha=.45*lv[1]; o.fillRect(x,y,1,1);} } o.globalAlpha=1; }
   else if(th.pat==='stone'){ o.fillStyle=rgb(th.patc); for(const[x,y]of this.all){ if(((x*7+y*13)%11)===0){ o.globalAlpha=.4*lv[1]; o.fillRect(x,y,1,1);} } o.globalAlpha=1; }
   if(th.pat==='stripe'){ o.fillStyle=rgb(th.patc); const sc3=Math.floor(t*6); for(const[x,y]of this.all){ if((((x+y+sc3)%9)+9)%9<3){ o.globalAlpha=.5*lv[1]; o.fillRect(x,y,1,1);} } o.globalAlpha=1; }
   if(th.pat==='rainbow'){ const pp=th.per||2.6, L2=w+h*.7+14, s2=((t%pp)/pp)*L2-8; for(const[x,y]of this.all){ const d=(x+y*.7)-s2; if(Math.abs(d)<10){ const ci=Math.max(0,Math.min(6,Math.floor((d+10)/20*7))); o.globalAlpha=Math.min(1,(1-Math.abs(d)/13)*1.1)*.78*lv[1]; o.fillStyle=rgb(RB7[ci]); o.fillRect(x,y,1,1);} } o.globalAlpha=1; }
   if(th.pat==='holo'){ for(const[x,y]of this.all){ o.globalAlpha=.42*lv[1]; o.fillStyle=rgb(hsv(x*6+y*4+t*90,.7,1)); o.fillRect(x,y,1,1);} o.globalAlpha=1; }
   if(th.pat==='flow'){ o.fillStyle=rgb(th.patc); const sc2=t*16; for(const[x,y]of this.all){ const k=(x*7+3)%5, ph=((y-sc2*(.7+k*.12)+k*3.1)%11+11)%11; if((x%2===0||k===1)&&ph<2.6){ o.globalAlpha=.8*lv[1]*(1-ph/3.2); o.fillRect(x,y,1,1);} } o.globalAlpha=1; }
   if(th.pat==='vein'){ o.fillStyle=rgb(th.patc); const ph=t*2.6; for(const[x,y]of this.all){ const v=Math.sin(x*.55+y*.9+Math.sin(y*.45+x*.2)*2.2); if(v>.86){ o.globalAlpha=Math.min(1,.75*lv[1]*(.5+.5*Math.sin(ph-y*.28))); o.fillRect(x,y,1,1);} }
     o.fillStyle=rgb([84,6,16]); for(const[x,y]of this.all){ if(((x*17+y*29)%23)===0||((x*5+y*11)%31)===0){ o.globalAlpha=.6*lv[1]; o.fillRect(x,y,1,2+(x%3)); } } o.globalAlpha=1; }
   const per=th.per||2.2, L=w+h*0.7+14, s=((t%per)/per)*L-6;
   this._band(o,s,5,th.sweep[0],.55*lv[1]); this._band(o,s,2,th.sweep[1],.85*lv[1]);
   if(th.tint){ o.globalAlpha=(th.tint[3]+.08*Math.sin(t*2.3))*lv[1]*fl; o.fillStyle='rgb('+th.tint[0]+','+th.tint[1]+','+th.tint[2]+')'; o.fillRect(0,0,w,h); o.globalAlpha=1; }
  }
  o.globalCompositeOperation='destination-in'; o.drawImage(this.sil,0,0); o.globalCompositeOperation='source-over';
  q.drawImage(this.O,P,P);
  const E=th.ember;
  for(const p of this.parts){ const E=th.rb?this._rbE(p):th.ember; const f=p.age/p.life, fade=Math.min(1,(1-f)*2), ci=Math.min(3,Math.floor(f*4));
    if(p.k==='ember'||p.k==='gold'){ const c=p.k==='gold'?th.spark:E[ci]; this._px(p.x,p.y,c,fade); if(p.k==='gold'&&f<.6&&Math.sin(p.age*30)>0) this._px(p.x,p.y-1,[255,255,230],fade*.7); }
    else if(p.k==='wisp'){ p.h.forEach((hp,i)=>this._px(hp[0],hp[1],E[Math.min(3,ci+1)],fade*(.3+.2*i))); this._px(p.x,p.y,E[ci],fade); }
    else if(p.k==='flake'){ this._px(p.x,p.y,E[1],fade); this._px(p.x+1,p.y,E[2],fade*.7); }
    else if(p.k==='drop'){ this._px(p.x,p.y,E[1],fade); this._px(p.x,p.y+1,E[2],fade); this._px(p.x,p.y-1,E[0],fade*.7); }
    else if(p.k==='streak'){ const sg=p.vx>0?-1:1; p.h.forEach((hp,i)=>this._px(hp[0],hp[1],E[1],fade*(.25+.18*i))); this._px(p.x,p.y,E[0],fade); this._px(p.x+sg,p.y,E[1],fade*.8); }
    else if(p.k==='rock'){ const c=E[Math.min(3,1+Math.floor(f*3))]; this._px(p.x,p.y,c,fade,2,2); this._px(p.x,p.y,E[0],fade*.7); }
    else if(p.k==='smoke'){ const sz=f<.4?2:3; this._px(p.x,p.y,E[Math.min(3,1+Math.floor(f*3))],fade*.6,sz,sz); }
    else if(p.k==='star'||p.k==='cres'){ const tw=.6+.4*Math.sin(p.age*10+p.ph);
      if(p.k==='star'){ this._px(p.x,p.y,E[0],fade*tw); if(tw>.85){ for(const[dx,dy]of[[-1,0],[1,0],[0,-1],[0,1]]) this._px(p.x+dx,p.y+dy,E[1],fade*.7); } }
      else { for(const[dx,dy]of[[0,-1],[-1,0],[-1,1],[0,2]]) this._px(p.x+dx,p.y+dy,E[1],fade*.9); this._px(p.x,p.y+1,E[0],fade*.6); } }
    else if(p.k==='drip'){ const da=Math.min(1,(1-f)*3.2); if(p.age<=p.hang){ const g=Math.min(1,p.age/p.hang); this._px(p.x,p.y,E[1],da); if(g>.25) this._px(p.x,p.y+1,E[1],da); if(g>.6){ this._px(p.x,p.y+2,E[1],da); this._px(p.x-1,p.y+2,E[2],da*.8); this._px(p.x+1,p.y+2,E[2],da*.8);} if(g>.85){ this._px(p.x,p.y+3,E[2],da); this._px(p.x,p.y+2,E[0],da*.8);} }
      else { const L=Math.min(5,2+Math.floor(p.vy*.06)); for(let i=0;i<L;i++) this._px(p.x,p.y+i,i===L-1?E[1]:E[2],da*(i===L-1?1:.75)); this._px(p.x,p.y+L-1,E[1],da); this._px(p.x,p.y+L-2,E[0],da*.7); this._px(p.x-1,p.y+L-1,E[2],da*.6); this._px(p.x+1,p.y+L-1,E[2],da*.6); } }
    else if(p.k==='splat'){ this._px(p.x,p.y,E[1],fade,2,1); this._px(p.x-Math.sign(p.vx),p.y+1,E[2],fade*.7); }
    else if(p.k==='rbow'){ this._px(p.x,p.y,E[1],fade); if(p.ph>3) this._px(p.x+1,p.y,E[2],fade*.8); if(f<.55&&Math.sin(p.age*26+p.ph)>0) this._px(p.x,p.y-1,E[0],fade*.85); }
    else if(p.k==='petal'){ const h2=Math.sin(p.age*5+p.ph)>0; this._px(p.x,p.y,E[1],fade,h2?2:1,h2?1:2); this._px(p.x,p.y,E[0],fade*.85); this._px(p.x+(h2?1:0),p.y+(h2?0:1),E[2],fade*.8); }
    else if(p.k==='shard'){ const gl=Math.sin(p.age*12+p.ph)>.7; this._px(p.x,p.y-2,E[0],fade*.7); for(const[dx,dy]of[[0,-1],[-1,0],[1,0],[0,1]]) this._px(p.x+dx,p.y+dy,E[2],fade); this._px(p.x,p.y,E[1],fade); this._px(p.x,p.y+2,E[3],fade*.8); if(gl){ this._px(p.x,p.y-1,E[0],fade); this._px(p.x-1,p.y,E[0],fade*.8); this._px(p.x+1,p.y,E[0],fade*.8); } }
    else if(p.k==='bat'){ const fr=Math.floor(p.age*9)%2; const BT=fr?[[1,0],[2,0],[3,0],[0,1],[1,1],[3,1],[4,1],[0,2],[4,2]]:[[0,0],[4,0],[0,1],[1,1],[3,1],[4,1],[1,2],[2,2],[3,2]]; for(const[dx,dy]of BT) this._px(p.x+dx-2,p.y+dy-1,E[1],fade*.95); this._px(p.x,p.y,E[0],fade); }
    else if(p.k==='rill'){ const da=Math.min(1,(1-f)*3.2), L=Math.min(8,2+Math.floor(p.vy*.09)); for(let i=0;i<L;i++) this._px(p.x,p.y-i,i===0?E[0]:(i<3?E[1]:E[2]),da*(1-i/L*.5)); }
    else if(p.k==='ghost'){ const bob=Math.sin(p.age*6+p.ph)>0?0:1; for(const[dx,dy]of[[1,0],[2,0],[0,1],[1,1],[2,1],[3,1],[0,2],[1,2],[2,2],[3,2],[0,3],[2,3]]) this._px(p.x+dx-2,p.y+dy-2+bob,E[0],fade*.9); this._px(p.x-1,p.y-1+bob,E[3],fade); this._px(p.x,p.y-1+bob,E[3],fade); }
    else if(p.k==='pump'){ this._px(p.x,p.y-1,[90,200,80],fade); for(const[dx,dy,c]of[[-1,0,1],[0,0,0],[1,0,1],[-1,1,2],[0,1,2],[1,1,2]]) this._px(p.x+dx,p.y+dy,E[c==0?0:c],fade); if(Math.sin(p.age*20+p.ph)>0) this._px(p.x,p.y+1,[255,230,120],fade*.9); }
    else if(p.k==='skullp'){ for(const[dx,dy]of[[-1,-1],[0,-1],[1,-1],[-1,0],[0,0],[1,0],[0,1]]) this._px(p.x+dx,p.y+dy,E[0],fade); this._px(p.x-1,p.y,E[3],fade); this._px(p.x+1,p.y,E[3],fade); }
    else if(p.k==='candy'){ const C=[[255,150,40],[170,90,230],[120,225,80],[255,245,225]], c=C[Math.floor(p.ph)%4], c2=C[(Math.floor(p.ph)+1)%4], sp=Math.sin(p.age*18+p.ph)>0; this._px(p.x,p.y,c,fade,2,1); this._px(p.x-1,p.y-(sp?1:0),c2,fade); this._px(p.x+2,p.y-(sp?0:1),c2,fade); this._px(p.x,p.y+1,[255,255,255],fade*.45); }
    else if(p.k==='tw'){ const a=Math.sin(Math.PI*f), c=th.spark; this._px(p.x,p.y,[255,255,255],a); if(a>.35){ for(const[dx,dy]of[[-1,0],[1,0],[0,-1],[0,1]]) this._px(p.x+dx,p.y+dy,c,a); } if(a>.85){ for(const[dx,dy]of[[-2,0],[2,0],[0,-2],[0,2]]) this._px(p.x+dx,p.y+dy,c,.6); } }
  }
  ctx.save(); ctx.imageSmoothingEnabled=false; const dw=this.L.width*scale, dh=this.L.height*scale;
  if(flip){ ctx.translate(cx,0); ctx.scale(-1,1); ctx.drawImage(this.L,-dw/2,cy-dh/2,dw,dh); } else ctx.drawImage(this.L,cx-dw/2,cy-dh/2,dw,dh);
  ctx.restore();
 }
}
root.WeaponCostumeFx=WeaponCostumeFx;
})(typeof window!=='undefined'?window:globalThis);

/* DamageSkinFx — เลขดาเมจพิกเซลที่เปลี่ยนตามสกินอาวุธ (code-drawn)
   const dm=new DamageSkinFx('naga');  dm.setSkin('fire')
   dm.spawn(1234,{x,y,crit:false,heal:false,miss:false});  dm.update(dt);  dm.draw(ctx,scale)
   สกิน = คีย์เดียวกับ WeaponCostumeFx: lacquer naga moon fire water wind earth light dark enh | 'none' = เลขปกติ
   หลักการ: สกินเปลี่ยนสี/ขอบ/ประกาย ส่วน "ความหมาย" คงเดิม → คริ = ใหญ่+เด้ง, ฮีล = เขียวเสมอ, พลาด = เทา */
(function(root){
const F=(rows)=>rows.join('');
const G={'0':F(['01110','10001','10011','10101','11001','10001','01110']),'1':F(['00100','01100','00100','00100','00100','00100','01110']),'2':F(['01110','10001','00001','00010','00100','01000','11111']),'3':F(['11110','00001','00001','01110','00001','00001','11110']),'4':F(['00010','00110','01010','10010','11111','00010','00010']),'5':F(['11111','10000','11110','00001','00001','10001','01110']),'6':F(['00110','01000','10000','11110','10001','10001','01110']),'7':F(['11111','00001','00010','00100','01000','01000','01000']),'8':F(['01110','10001','10001','01110','10001','10001','01110']),'9':F(['01110','10001','10001','01111','00001','00010','01100']),',':F(['00000','00000','00000','00000','00100','00100','01000']),'+':F(['00000','00100','00100','11111','00100','00100','00000']),'M':F(['10001','11011','10101','10101','10001','10001','10001']),'I':F(['01110','00100','00100','00100','00100','00100','01110']),'S':F(['01111','10000','10000','01110','00001','00001','11110'])};
const SK={
 none:{top:[255,255,255],bot:[205,205,215],out:[40,34,44],ck:[255,236,150],cb:[255,170,50],co:[120,40,20],sp:null},
 lacquer:{top:[255,238,170],bot:[236,170,50],out:[120,24,28],ck:[255,250,210],cb:[255,200,60],co:[140,20,24],sp:'gold',pal:[[255,244,190],[255,196,64],[226,90,36],[150,24,28]]},
 naga:{top:[200,255,215],bot:[40,190,120],out:[10,70,60],ck:[235,255,200],cb:[90,230,140],co:[8,60,60],sp:'wisp',pal:[[220,255,200],[110,240,160],[30,170,110],[12,90,70]]},
 moon:{top:[255,255,255],bot:[170,195,245],out:[50,64,150],ck:[255,255,255],cb:[200,220,255],co:[40,50,130],sp:'star',pal:[[255,255,255],[200,222,255],[130,160,235],[70,90,180]]},
 fire:{top:[255,240,150],bot:[240,90,25],out:[110,20,12],ck:[255,255,200],cb:[255,150,40],co:[130,20,10],sp:'ember',pal:[[255,250,200],[255,190,50],[235,90,25],[120,20,15]]},
 water:{top:[225,248,255],bot:[60,150,235],out:[20,60,150],ck:[240,252,255],cb:[110,200,255],co:[15,50,140],sp:'drop',pal:[[235,250,255],[140,220,255],[60,150,235],[25,70,170]]},
 wind:{top:[240,255,248],bot:[110,215,185],out:[40,110,100],ck:[255,255,255],cb:[170,245,220],co:[30,95,90],sp:'streak',pal:[[255,255,255],[205,250,235],[140,225,200],[80,170,150]]},
 earth:{top:[250,225,160],bot:[170,115,50],out:[70,44,22],ck:[255,240,185],cb:[220,160,70],co:[80,48,20],sp:'rock',pal:[[250,225,160],[210,150,70],[150,100,45],[80,52,28]]},
 light:{top:[255,255,245],bot:[255,215,100],out:[150,100,30],ck:[255,255,255],cb:[255,235,140],co:[150,100,20],sp:'star',pal:[[255,255,245],[255,245,190],[255,215,110],[230,170,60]]},
 dark:{top:[225,180,255],bot:[120,55,190],out:[30,12,60],ck:[240,210,255],cb:[160,90,230],co:[28,10,55],sp:'smoke',pal:[[210,150,255],[140,70,200],[80,35,140],[35,15,70]]},
 enh:{top:[255,250,215],bot:[245,180,55],out:[130,80,20],ck:[255,255,235],cb:[255,225,110],co:[140,85,15],sp:'gold',pal:[[255,255,235],[255,230,120],[245,175,55],[165,105,30]]},
 blood:{top:[255,170,150],bot:[196,18,36],out:[58,4,14],ck:[255,228,218],cb:[240,48,52],co:[82,4,14],sp:'drip',pal:[[255,160,140],[222,34,46],[150,12,30],[72,6,18]]},
 blood_gold:{top:[255,238,170],bot:[214,34,40],out:[90,8,16],ck:[255,250,210],cb:[255,190,60],co:[120,10,20],sp:'gold',pal:[[255,236,170],[232,58,46],[160,14,30],[80,6,20]]},
 blood_petal:{top:[255,226,234],bot:[222,40,102],out:[100,10,52],ck:[255,246,248],cb:[255,112,150],co:[110,8,52],sp:'petal',pal:[[255,236,242],[255,112,142],[200,30,82],[110,10,50]]},
 blood_night:{top:[238,124,144],bot:[122,6,38],out:[22,0,12],ck:[255,200,212],cb:[222,32,62],co:[26,0,14],sp:'smoke',pal:[[232,124,144],[176,18,44],[84,4,26],[26,2,14]]},
 blood_ruby:{top:[255,236,242],bot:[212,24,68],out:[98,6,40],ck:[255,255,255],cb:[255,122,142],co:[100,6,40],sp:'star',pal:[[255,240,244],[255,92,112],[192,16,54],[100,6,34]]},
 blood_river:{top:[255,152,142],bot:[192,14,32],out:[60,4,14],ck:[255,232,226],cb:[246,52,52],co:[80,4,14],sp:'drip',pal:[[255,172,152],[226,36,50],[150,12,30],[72,6,18]]},
 blood_flame:{top:[255,236,172],bot:[228,42,32],out:[96,8,14],ck:[255,250,210],cb:[255,122,42],co:[110,10,10],sp:'ember',pal:[[255,232,192],[255,112,52],[202,26,32],[72,6,16]]},
 rainbow:{top:[255,255,255],bot:[255,255,255],out:[44,22,84],ck:[255,255,255],cb:[255,230,120],co:[70,24,100],rb:1,sp:'star',pal:[[255,255,255],[255,230,120],[120,230,255],[255,140,220]]},
 rainbow_drip:{top:[255,255,255],bot:[255,255,255],out:[44,22,84],ck:[255,255,255],cb:[255,230,120],co:[70,24,100],rb:1,sp:'drip',pal:[[255,255,255],[255,160,220],[120,200,255],[255,230,120]]},
 rainbow_holo:{top:[255,255,255],bot:[255,255,255],out:[30,40,100],ck:[255,255,255],cb:[200,240,255],co:[50,40,120],rb:1,sp:'star',pal:[[255,255,255],[200,240,255],[190,170,255],[255,200,240]]},
 rainbow_neon:{top:[255,255,255],bot:[255,255,255],out:[8,8,64],ck:[255,255,255],cb:[255,255,160],co:[10,10,90],rb:1,sp:'streak',pal:[[255,255,255],[120,230,255],[255,140,220],[255,230,120]]},
 hw_pumpkin:{top:[255,236,150],bot:[240,110,20],out:[78,24,70],ck:[255,255,205],cb:[255,160,40],co:[100,20,80],sp:'ember',pal:[[255,240,170],[255,160,40],[200,60,20],[90,20,60]]},
 hw_wisp:{top:[225,255,235],bot:[70,200,150],out:[14,70,80],ck:[245,255,250],cb:[130,245,170],co:[12,64,76],sp:'wisp',pal:[[235,255,240],[130,245,170],[50,170,130],[20,80,80]]},
 hw_candy:{top:[255,246,230],bot:[255,150,40],out:[92,36,130],ck:[255,255,255],cb:[200,110,255],co:[80,30,120],sp:'candy',pal:[[255,255,240],[255,170,60],[170,90,230],[90,40,130]]},
 hw_bone:{top:[250,245,255],bot:[150,95,215],out:[28,12,56],ck:[255,255,255],cb:[215,175,255],co:[34,14,66],sp:'smoke',pal:[[250,245,255],[205,170,250],[130,80,200],[52,26,92]]}
};
const RB7d=[[255,70,70],[255,150,50],[255,225,70],[90,220,110],[70,170,255],[110,100,255],[200,100,240]];
const HEAL={top:[220,255,200],bot:[70,200,90],out:[20,80,40]}, MISS={top:[225,225,230],bot:[150,150,160],out:[50,50,60]};
function mb(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
class DamageSkinFx{
 constructor(skin,o){ this.o=Object.assign({seed:3,maxParts:120},o||{}); this.r=mb(this.o.seed); this.items=[]; this.parts=[]; this.cache={}; this.setSkin(skin||'none'); }
 static get SKINS(){ return Object.keys(SK); }
 setSkin(k){ this.skin=SK[k]?k:'none'; this.s=SK[this.skin]; }
 _glyphs(text,pal,big){ // ฟอนต์ 5x7 ตัวหนา เฉียงเล็กน้อย ไล่เฉด 3 แถบ + ไฮไลต์/เงาขอบ + ขอบ + เงาตกพื้น
  const key=text+'|'+JSON.stringify(pal)+'|'+big; if(this.cache[key]) return this.cache[key];
  const sc=1, GW=6, GH=7, adv=GW+1, PAD=3;
  const w0=text.length*adv+PAD*2+3, h0=GH+PAD*2;                 // ระดับ "พิกเซลฟอนต์"
  const m=new Uint8Array(w0*h0); let x=PAD;
  for(const ch of text){ const g=G[ch]||G['0']; for(let r=0;r<7;r++){ const sh=0; for(let c=0;c<5;c++){ if(g[r*5+c]==='1'){ const X=x+c+sh,Y=PAD+r; m[Y*w0+X]=1; m[Y*w0+X+1]=1; } } } x+=(ch===','?4:adv); }
  const at=(X,Y)=>(X>=0&&Y>=0&&X<w0&&Y<h0)?m[Y*w0+X]:0;
  const lerp=(A,B,t)=>A.map((v,k)=>Math.round(v+(B[k]-v)*t)), shade=(c,f)=>c.map(v=>Math.max(0,Math.min(255,Math.round(v*f))));
  const W=w0*sc,H=h0*sc, cv=document.createElement('canvas'); cv.width=W; cv.height=H; const q=cv.getContext('2d');
  const px=(X,Y,c,a)=>{ q.globalAlpha=a==null?1:a; q.fillStyle='rgb('+c+')'; q.fillRect(X*sc,Y*sc,sc,sc); q.globalAlpha=1; };
  // เงาตกพื้น (ล่างขวา)
  for(let Y=0;Y<h0;Y++)for(let X=0;X<w0;X++){ if(at(X,Y)||at(X-1,Y)||at(X,Y-1)||at(X-1,Y-1)||at(X+1,Y)||at(X,Y+1)||at(X+1,Y+1)){} }
  const near=(X,Y,d)=>{ for(let dy=-d;dy<=d;dy++)for(let dx=-d;dx<=d;dx++) if(at(X+dx,Y+dy)) return true; return false; };
  for(let Y=0;Y<h0;Y++)for(let X=0;X<w0;X++){ if(!at(X,Y)&&near(X-1,Y-1,1)) px(X,Y,[0,0,0],.38); }   // เงา
  for(let Y=0;Y<h0;Y++)for(let X=0;X<w0;X++){ if(!at(X,Y)&&near(X,Y,1)) px(X,Y,pal.out); }               // ขอบ
  for(let Y=0;Y<h0;Y++)for(let X=0;X<w0;X++){ if(!at(X,Y)) continue; const t=(Y-PAD)/(GH-1);
    let c=pal.rb?RB7d[Math.max(0,Math.min(6,Y-PAD))]:lerp(pal.top,pal.bot,Math.min(1,t*1.15));                                          // 3 แถบสี
    if(!at(X,Y-1)) c=shade(c,1.22); else if(!at(X,Y+1)) c=shade(c,.72);                                 // ขอบบนสว่าง ขอบล่างเข้ม
    else if(!at(X-1,Y)) c=shade(c,1.1); else if(!at(X+1,Y)) c=shade(c,.86);
    px(X,Y,c); }
  return this.cache[key]=cv; }
 spawn(v,o){ o=o||{}; const fmt=n=>String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g,','); const text=o.miss?'MISS':(o.heal?'+'+fmt(v):fmt(v));
  const pal=o.miss?MISS:o.heal?HEAL:(o.crit?{top:this.s.ck,bot:this.s.cb,out:this.s.co,rb:this.s.rb}:this.s);
  const cv=this._glyphs(text,pal,false); const it={cv,x:o.x||0,y:o.y||0,age:0,life:o.crit?1.25:0.95,crit:!!o.crit,heal:!!o.heal,miss:!!o.miss,sx:(this.r()-.5)*10};
  this.items.push(it); if(this.s.sp&&!o.heal&&!o.miss){ const n=o.crit?14:6; for(let i=0;i<n;i++) this._part(it); } return it; }
 _part(it){ const r=this.r, k=this.s.sp, w=it.cv.width, h=it.cv.height; const p={k,ox:(r()-.5)*w*1.1,oy:(r()-.5)*h,x:0,y:0,vx:(r()-.5)*8,vy:-(6+r()*12),age:-r()*.25,life:.6+r()*.6,it,ph:r()*6};
  if(k==='drop'||k==='rock'){ p.vy=-(4+r()*8); } if(k==='streak'){ p.vx=(r()<.5?-1:1)*(25+r()*25); p.vy=(r()-.5)*4; } if(k==='smoke') p.vy=-(2+r()*5);
  if(k==='petal'){ p.oy=-h*.2; p.vy=2+r()*5; p.vx=(r()-.5)*5; p.life=.7+r()*.6; }
  if(k==='drip'){ p.oy=h*.3; p.ox=(r()-.5)*w*.9; p.vx=0; p.vy=.5+r()*3; p.life=.5+r()*.6; }
  this.parts.push(p); }
 update(dt){ dt=Math.min(dt,.05); for(const it of this.items){ it.age+=dt; }
  for(const p of this.parts){ p.age+=dt; if(p.age<0) continue; const g=(p.k==='drop')?22:(p.k==='rock')?46:(p.k==='drip')?70:0; p.vy+=g*dt; p.x+=p.vx*dt; p.y+=p.vy*dt; if(p.k==='wisp'||p.k==='ember'||p.k==='gold'||p.k==='petal') p.x+=Math.sin(p.age*8+p.ph)*8*dt; }
  this.items=this.items.filter(i=>i.age<i.life); this.parts=this.parts.filter(p=>p.it.age<p.it.life&&p.age<p.life); if(this.parts.length>this.o.maxParts) this.parts.splice(0,this.parts.length-this.o.maxParts); }
 _pose(it){ const t=it.age/it.life; const e=1-Math.pow(1-Math.min(1,t*1.6),3); let rise=(it.crit?14:12)*e; let sc=1; if(it.crit){ const p=Math.min(1,it.age/.18); sc=1.8-0.5*(1-Math.pow(1-p,3)); }
  const a=t<.7?1:1-(t-.7)/.3; return {x:it.x+it.sx*Math.min(1,t*2)*(it.crit?.5:1)+(it.crit&&it.age<.25?Math.sin(it.age*70)*1.2:0), y:it.y-rise, sc, a}; }
 draw(ctx,scale){ scale=scale||4; ctx.save(); ctx.imageSmoothingEnabled=false;
  for(const it of this.items){ const p=this._pose(it); ctx.globalAlpha=Math.max(0,p.a); const k=Math.max(1,Math.round(scale*p.sc)), w=it.cv.width*k, h=it.cv.height*k; ctx.drawImage(it.cv,Math.round(p.x*scale-w/2),Math.round(p.y*scale-h/2),w,h);
    if(it.crit&&it.age<.5){ const f=it.age/.5, R=(10+26*f)*scale; ctx.globalAlpha=(1-f)*.55; ctx.fillStyle='rgb('+this.s.ck+')'; for(let k=0;k<10;k++){ const an=k*Math.PI/5+it.sx*.1, L=R*(k%2?.55:1); for(let d=0;d<L;d+=scale){ const wd=Math.max(1,Math.round(scale*(1-d/L)*1.5)); ctx.fillRect(Math.round(p.x*scale+Math.cos(an)*d-wd/2),Math.round(p.y*scale+Math.sin(an)*d*.6-wd/2),wd,wd); } } }
    if(it.crit&&it.age<.22){ ctx.globalAlpha=(1-it.age/.22)*.6; ctx.fillStyle='rgb('+this.s.ck+')'; const rr=(it.age/.22)*14*scale; ctx.fillRect(Math.round(p.x*scale-rr),Math.round(p.y*scale),Math.round(rr*2),scale); } }
  const E=this.s.pal||[[255,255,255],[255,255,255],[200,200,200],[120,120,120]];
  for(const p of this.parts){ if(p.age<0) continue; const it=p.it, ps=this._pose(it), f=p.age/p.life, a=Math.min(1,(1-f)*2)*Math.max(0,ps.a), ci=Math.min(3,Math.floor(f*4)); const X=Math.round((ps.x+p.ox+p.x)*scale), Y=Math.round((ps.y+p.oy+p.y)*scale);
    ctx.globalAlpha=a; ctx.fillStyle='rgb('+E[ci]+')'; const s=scale;
    if(p.k==='star'){ ctx.fillRect(X,Y,s,s); if(Math.sin(p.age*14+p.ph)>.3){ ctx.fillRect(X-s,Y,s,s); ctx.fillRect(X+s,Y,s,s); ctx.fillRect(X,Y-s,s,s); ctx.fillRect(X,Y+s,s,s); } }
    else if(p.k==='drip'){ ctx.fillRect(X,Y,s,Math.round(s*(1+Math.min(3,p.vy*.05)))); }
    else if(p.k==='petal'){ ctx.fillRect(X,Y,s*2,s); }
    else if(p.k==='drop'){ ctx.fillRect(X,Y,s,s*2); }
    else if(p.k==='streak'){ ctx.fillRect(X,Y,s*3,s); }
    else if(p.k==='rock'){ ctx.fillRect(X,Y,s*2,s*2); }
    else if(p.k==='candy'){ const C=[[255,150,40],[170,90,230],[120,225,80],[255,245,225]]; ctx.fillStyle='rgb('+C[Math.floor(p.ph)%4]+')'; ctx.fillRect(X,Y,s*2,s); ctx.fillRect(X-s,Y-s,s,s); ctx.fillRect(X+s*2,Y+s,s,s); }
    else if(p.k==='smoke'){ ctx.globalAlpha=a*.6; ctx.fillRect(X,Y,s*2,s*2); }
    else ctx.fillRect(X,Y,s,s); }
  ctx.restore(); }
}
root.DamageSkinFx=DamageSkinFx;
})(typeof window!=='undefined'?window:globalThis);

window.HwTryFx={WeaponCostumeFx:window.WeaponCostumeFx,DamageSkinFx:window.DamageSkinFx};
