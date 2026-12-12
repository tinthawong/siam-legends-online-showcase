// @ts-nocheck — ย้ายมาจากไฟล์เอฟเฟกต์ของผู้ใช้ (classBuffVfx.js) แบบตรงตัว เปลี่ยนแค่รูปแบบโมดูล (IIFE → export) · ไม่ใช้ Phaser: วาดลง Canvas 2D ความละเอียดเท่าเซลล์สไปรต์
// ClassBuffVfx — เอฟเฟกต์ "บัฟ" ของคลาส ปืน / ดาบคู่ / ฤาษี (พิกเซลอาร์ต 1 หน่วย = 1 พิกเซลเกม)
// นักมวย (ตาลุกเป็นไฟ) อยู่ที่ eyeFlame.ts — อินเทอร์เฟซเหมือนกัน
// ใช้: const fx = new ClassBuffVfx('gun'|'dual'|'hermit'); fx.start();
//   ทุกเฟรม: fx.update(dt); fx.drawBack(ctx,sprite,dir); (วาดตัวละคร); fx.draw(ctx,sprite,dir)
//   ctx/sprite = ความละเอียดเท่าเซลล์ (gun/hermit 68, dual 64) แล้วค่อยขยายด้วย imageSmoothingEnabled=false
export const CLASSES = {
  gun:    { cell:68, name:'ตาเหยี่ยว',
    anchors:{ S:[[30.5,27.8],[37.5,27.8]], SE:[[32.6,27.5],[38.8,27.5]], E:[[38.3,27.5]], W:[[28.7,27.5]], SW:[[29,27.5],[35,27.5]] } },
  dual:   { cell:64, name:'เงาพราง',
    anchors:{ S:[[29,26],[36,26]], SE:[[32,26],[37.5,26]], E:[[36,25.5]], W:[[27.5,25.5]], SW:[[27.5,26],[33,26]] } },
  hermit: { cell:68, name:'ให้พร',
    anchors:{ S:[[30.5,26.6],[37.5,26.6]], SE:[[34.4,27],[40,27]], E:[[38.2,27]], W:[[29.5,27]], SW:[[30,27],[35.7,27]] } },
};
const GOLD   = [[255,255,240],[255,244,170],[255,215,90],[240,170,40],[190,110,25],[110,60,15]];
const SHADOW = [[245,215,255],[205,130,255],[150,70,225],[100,40,170],[60,22,110],[30,12,60]];
const BLESS  = [[255,255,255],[255,251,222],[255,236,165],[250,212,115],[225,172,72],[170,118,42]];
const RAMP = { gun:GOLD, dual:SHADOW, hermit:BLESS };
function rng(seed){ let a=seed>>>0; return ()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
function r2(i){ const s=Math.sin(i*127.1)*43758.5453; return s-Math.floor(s); }

export class ClassBuffVfx {
  constructor(cls, seed=7){
    this.cls=cls; this.cfg=CLASSES[cls]; this.W=this.cfg.cell; this.C=RAMP[cls];
    this.r=rng(seed); this.t=0; this.on=false; this.fade=0; this.parts=[]; this.acc=0; this.eacc=0;
    this._tint=null;
  }
  start(){ this.on=true; this.t=0; this.fade=1; this.parts=[]; }
  stop(){ this.on=false; }                  // จางใน 0.5 วินาที
  get active(){ return this.on || this.fade>0.01; }
  update(dt){
    if(!this.active) return;
    this.t+=dt; if(!this.on) this.fade=Math.max(0,this.fade-dt/0.5);
    const ign=Math.min(1,this.t/0.3), k=this.fade;
    const rate={gun:9,dual:34,hermit:22}[this.cls];
    this.acc+=dt*rate*ign*k;
    for(const p of this.parts){ p.age+=dt; p.x+=p.vx*dt+Math.sin(p.age*p.fr+p.ph)*p.sw*dt; p.y+=p.vy*dt; if(p.drag) p.vy*=p.drag; }
    this.parts=this.parts.filter(p=>p.age<p.life);
  }
  _analyze(sprite){
    const W=this.W, id=sprite.getContext('2d').getImageData(0,0,W,W).data;
    const A=(x,y)=>(x<0||y<0||x>=W||y>=W)?0:id[(y*W+x)*4+3];
    let minY=W,maxY=0,sx=0,n=0; const edge=[],body=[];
    for(let y=0;y<W;y++)for(let x=0;x<W;x++){
      if(A(x,y)>10){ if(y<minY)minY=y; if(y>maxY)maxY=y; sx+=x; n++; body.push([x,y]);
        if(A(x-1,y)<10||A(x+1,y)<10||A(x,y-1)<10||A(x,y+1)<10) edge.push([x,y,1]); }
      else if(A(x-1,y)>10||A(x+1,y)>10||A(x,y-1)>10||A(x,y+1)>10) edge.push([x,y,0,A(x,y+1)>10?1:0]);
    }
    return {A,edge,body,minY,maxY,cx:n?sx/n:W/2};
  }
  _spawn(dir,S){
    const eyes=this.eyeOverride||this.cfg.anchors[dir]||[], r=this.r;
    while(this.acc>=1){ this.acc-=1;
      if(this.cls==='gun'){ // ประกายทองลอยช้า ๆ จากตัว
        const b=S.body[(r()*S.body.length)|0]; if(!b) break;
        this.parts.push({x:b[0],y:b[1],vx:0,vy:-(4+r()*7),age:0,life:0.9+r()*0.9,ph:r()*6.28,fr:5,sw:5,k:'mote'});
      } else if(this.cls==='dual'){ // ควันม่วงลอยขึ้นจากขอบตัว (ถี่ตรงครึ่งล่าง)
        const cand=S.edge.filter(e=>e[1]>S.minY+(S.maxY-S.minY)*0.35);
        const e=cand[(r()*cand.length)|0]; if(!e) break;
        this.parts.push({x:e[0]+(r()-.5),y:e[1],vx:(r()-.5)*5,vy:-(7+r()*11),age:0,life:0.7+r()*0.7,ph:r()*6.28,fr:4,sw:6,drag:0.994,k:'smoke',big:r()<0.45});
        if(eyes.length&&r()<0.35){ const a=eyes[(r()*eyes.length)|0]; // เปลวม่วงบาง ๆ จากตา
          this.parts.push({x:a[0]+(r()-.5),y:a[1]-0.5,vx:(r()-.5)*3,vy:-(14+r()*16),age:0,life:0.4+r()*0.4,ph:r()*6.28,fr:12,sw:6,k:'wisp'}); }
      } else { // ฤาษี: ละอองแสงลอยขึ้นรอบตัวจากพื้น
        const a=r()*6.28, rad=9+r()*8;
        this.parts.push({x:S.cx+Math.cos(a)*rad,y:S.maxY-1+Math.sin(a)*rad*0.3,vx:(r()-.5)*2,vy:-(10+r()*14),age:0,life:1.1+r()*0.9,ph:r()*6.28,fr:3,sw:3,k:'lite',tw:r()<0.3});
      }
    }
  }
  _px(ctx,x,y,c,a=1){ ctx.fillStyle=`rgba(${c[0]},${c[1]},${c[2]},${Math.max(0,Math.min(1,a))})`; ctx.fillRect(Math.round(x),Math.round(y),1,1); }
  // ชั้นหลังตัวละคร: เงาตามตัว (ดาบคู่) / เสาแสง (ฤาษี)
  drawBack(ctx,sprite,dir){
    if(!this.active) return; const k=this.fade, t=this.t, ign=Math.min(1,t/0.3), W=this.W;
    if(this.cls==='dual'){
      if(!this._tint){ this._tint=document.createElement('canvas'); this._tint.width=this._tint.height=W; }
      const tc=this._tint.getContext('2d'); tc.globalCompositeOperation='source-over'; tc.clearRect(0,0,W,W);
      tc.drawImage(sprite,0,0); tc.globalCompositeOperation='source-in'; tc.fillStyle='rgb(120,50,210)'; tc.fillRect(0,0,W,W);
      const sway=Math.sin(t*5)*1.5;
      ctx.save();
      for(const [dx,al] of [[-4+sway,0.30],[4-sway,0.30],[-7+sway*1.6,0.14],[7-sway*1.6,0.14]]){
        ctx.globalAlpha=al*k*ign*(0.8+0.2*Math.sin(t*17+dx)); ctx.drawImage(this._tint,Math.round(dx*ign),0); }
      ctx.restore();
    } else if(this.cls==='hermit'){
      const S=this._S||this._analyze(sprite); const cx=Math.round(S.cx), top=S.minY-12, bot=S.maxY;
      ctx.save(); ctx.globalCompositeOperation='lighter';
      const a=0.22*k*ign*(0.85+0.15*Math.sin(t*4)), hw=Math.round(12+(1-ign)*8);
      for(let dx=-hw;dx<=hw;dx++){ const f=Math.pow(1-Math.abs(dx)/(hw+1),1.6); // ขอบนุ่มทั้งสองข้าง
        const g=ctx.createLinearGradient(0,top,0,bot); g.addColorStop(0,'rgba(255,240,180,0)'); g.addColorStop(0.35,`rgba(255,236,170,${a*f})`); g.addColorStop(1,`rgba(255,220,140,${a*f*1.3})`);
        ctx.fillStyle=g; ctx.fillRect(cx+dx,top,1,bot-top); }
      ctx.restore();
    }
  }
  draw(ctx,sprite,dir){
    if(!this.active) return;
    const W=this.W, k=this.fade, t=this.t, ign=Math.min(1,t/0.3), C=this.C, px=(x,y,c,a)=>this._px(ctx,x,y,c,a);
    const S=this._S=this._analyze(sprite); this._spawn(dir,S);
    const eyes=this.eyeOverride||this.cfg.anchors[dir]||[], r=this.r, cx=S.cx, feet=S.maxY-2;
    // ---- ออร่าขอบตัว ----
    for(const [x,y,inside,up] of S.edge){ if(inside) continue; const f=r();
      const prob=this.cls==='dual'?0.25:0.2+0.35*(up||0); if(f<prob){
        const col=this.cls==='dual'?C[f<0.08?1:(f<0.16?2:3)]:C[f<0.1?1:(f<0.2?2:3)];
        px(x,y,col,(0.5+0.4*r())*k*ign*(this.cls==='hermit'?0.8:1)); } }
    if(this.cls==='gun')    this._gun(ctx,px,eyes,S,ign,k,t,dir,feet);
    if(this.cls==='dual')   this._dual(ctx,px,eyes,S,ign,k,t,dir,feet);
    if(this.cls==='hermit') this._herm(ctx,px,eyes,S,ign,k,t,dir,feet);
  }
  // -------- ปืน: ตาเหยี่ยว (โฟกัส + ประกายเล็ง) --------
  _gun(ctx,px,eyes,S,ign,k,t,dir,feet){
    const C=this.C;
    if(t<0.4){ const q=t/0.4;           // วงเล็งหดเข้าหาตา
      for(const e of eyes){ const rad=13*(1-q)+1.5;
        for(let i=0;i<4;i++){ const a=i*1.5708+0.785; px(e[0]+Math.cos(a)*rad,e[1]+Math.sin(a)*rad,C[1],(0.4+0.6*q)*(1-q*0.3));
          px(e[0]+Math.cos(a)*rad*1.0+Math.cos(a)*1,e[1]+Math.sin(a)*rad+Math.sin(a)*1,C[2],0.5*(1-q)); } } }
    // เป้าเล็งบนพื้น หมุนช้า ๆ
    const rx=15*ign, ry=5.5*ign, n=20; for(let i=0;i<n;i++){ if(i%2) continue; const a=i/n*6.2832+t*1.4;
      px(S.cx+Math.cos(a)*rx,feet+Math.sin(a)*ry,C[i%4?2:1],0.75*k); }
    for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]]) px(S.cx+dx*(rx+3),feet+dy*(ry+2),C[1],0.9*k*ign); // ขีดบอกทิศ 4 จุด
    // ประกายลอย
    for(const p of this.parts){ const q=p.age/p.life; px(p.x,p.y,C[1+Math.min(3,(q*4)|0)],(1-q)*k); if(q<0.5&&((p.age*10)|0)%2) px(p.x,p.y-1,C[2],0.5*(1-q)*k); }
    // ตา: แสงทองเรืองแบบบวกสี + แกนขาว + ประกายสี่แฉกกะพริบ
    const pulse=0.8+0.2*Math.sin(t*14);
    ctx.save(); ctx.globalCompositeOperation='lighter';
    for(const e of eyes){ const g=ctx.createRadialGradient(e[0],e[1],0,e[0],e[1],3.2*ign); g.addColorStop(0,`rgba(255,200,70,${0.3*pulse*k})`); g.addColorStop(1,'rgba(255,170,30,0)'); ctx.fillStyle=g; ctx.fillRect(e[0]-6,e[1]-6,12,12); }
    ctx.restore();
    const ph=(t%1.1)/1.1;  // รอบประกาย 1.1 วิ
    for(const e of eyes){ const x=Math.round(e[0]-0.5), y=Math.round(e[1]-0.5);
      px(x,y,C[0],k*ign); px(x+1,y,C[1],k*ign); px(x,y+1,C[1],0.9*k*ign); px(x+1,y+1,C[2],0.9*k*ign);
      px(x-1,y,C[3],0.8*k*ign); px(x+2,y,C[3],0.8*k*ign);
      if(ph<0.3){ const q=ph/0.3, len=1+Math.round(4*Math.sin(q*3.14)); const a=Math.sin(q*3.14)*k*ign;
        for(let i=2;i<=len+1;i++){ px(x+0.5-i+1,y+0.5,C[1],a/(i*0.7)); px(x+0.5+i,y+0.5,C[1],a/(i*0.7)); px(x+0.5,y-i+1,C[1],a/(i*0.7)); px(x+0.5,y+i,C[1],a/(i*0.7)); } }
      if(ph>0.3&&ph<0.55){ const q=(ph-0.3)/0.25, sgn=(dir==='W'||dir==='SW'||(dir==='S'&&e[0]<S.cx))?-1:1; // เส้นเล็งพุ่งไปข้างหน้า
        for(let i=0;i<10;i++){ const xx=x+0.5+sgn*(3+q*10+i); px(xx,y+0.5,C[i<3?1:3],(1-q)*(1-i/10)*0.9*k); } }
    }
  }
  // -------- ดาบคู่: เงาพราง (เงาตามตัว + ควันม่วง + ตาสีม่วง) --------
  _dual(ctx,px,eyes,S,ign,k,t,dir,feet){
    const C=this.C;
    if(t<0.55){ const q=t/0.55, rad=4+q*24;  // วงควันกระแทกบนพื้น
      for(let i=0;i<36;i++){ if((i+Math.floor(t*30))%3) continue; const a=i/36*6.2832; px(S.cx+Math.cos(a)*rad,feet+Math.sin(a)*rad*0.36,C[q<0.4?1:2],(1-q)*0.9*k); } }
    if(t<0.12){ for(let i=0;i<6;i++) px(S.cx+(r2(i)-.5)*22,feet-(r2(i+9))*30,C[1],0.7); }
    for(const p of this.parts){ const q=p.age/p.life, a=(1-q)*k;
      if(p.k==='smoke'){ const c=C[Math.min(5,2+((q*3.5)|0))]; px(p.x,p.y,c,a*0.85); px(p.x+1,p.y,c,a*0.55); if(p.big&&q<0.7){ px(p.x,p.y-1,c,a*0.6); px(p.x+1,p.y-1,C[Math.min(5,3+((q*3)|0))],a*0.5); } }
      else { px(p.x,p.y,C[Math.min(4,1+((q*4)|0))],a); px(p.x,p.y+1,C[Math.min(5,2+((q*4)|0))],a*0.8); } }
    const pulse=0.75+0.25*Math.sin(t*20);
    ctx.save(); ctx.globalCompositeOperation='lighter';
    for(const e of eyes){ const g=ctx.createRadialGradient(e[0],e[1],0,e[0],e[1],3.2*ign); g.addColorStop(0,`rgba(170,70,255,${0.35*pulse*k})`); g.addColorStop(1,'rgba(110,30,220,0)'); ctx.fillStyle=g; ctx.fillRect(e[0]-6,e[1]-6,12,12); }
    ctx.restore();
    for(const e of eyes){ const x=Math.round(e[0]-0.5), y=Math.round(e[1]-0.5); // ตาแนวเฉียบ: แกนขาวม่วง + ขอบม่วง + หางลากไปด้านหลัง
      const sgn=(dir==='W'||dir==='SW')?1:(dir==='S'?(e[0]<S.cx?1:-1):-1);
      px(x,y,C[0],k*ign); px(x+1,y,C[0],k*ign); px(x,y+1,C[1],0.85*k*ign); px(x+1,y+1,C[1],0.85*k*ign);
      px(x-1,y,C[2],0.9*k*ign); px(x+2,y,C[2],0.9*k*ign); px(x,y-1,C[2],0.8*k*ign); px(x+1,y-1,C[2],0.8*k*ign);
      for(let i=1;i<=4;i++) px(x+0.5+sgn*(i+1),y+0.5-(i>2?1:0),C[Math.min(4,1+i)],(1-i/5)*0.85*k*ign); }
  }
  // -------- ฤาษี: ให้พร (ฮาโล + เสาแสง + ละอองแสง) --------
  _herm(ctx,px,eyes,S,ign,k,t,dir,feet){
    const C=this.C, cx=S.cx, hy=S.minY-3;
    if(t<0.6){ const q=t/0.6, rad=4+q*24;  // วงแสงกระจายจากพื้น
      for(let i=0;i<40;i++){ if((i+Math.floor(t*30))%3) continue; const a=i/40*6.2832; px(cx+Math.cos(a)*rad,feet+Math.sin(a)*rad*0.36,C[q<0.4?0:2],(1-q)*0.95*k); } }
    // วงพื้นหมุนช้า (ดอกบัวย่อ ๆ 8 แฉก)
    for(let i=0;i<8;i++){ const a=i/8*6.2832+t*0.8; const x=cx+Math.cos(a)*12*ign, y=feet+Math.sin(a)*4.2*ign; px(x,y,C[1],0.85*k); px(x,y-1,C[2],0.55*k); }
    // ฮาโลลอยเหนือหัว (วงรีแบน, ประจุเต้นเบา ๆ)
    const hr=(7+(1-ign)*9), bob=Math.sin(t*3)*0.6; const n=28;
    for(let i=0;i<n;i++){ const a=i/n*6.2832; const x=cx+Math.cos(a)*hr, y=hy+bob+Math.sin(a)*hr*0.27; const back=Math.sin(a)<0;
      px(x,y,C[back?2:0],(back?0.55:0.95)*k*(0.75+0.25*Math.sin(t*6+i))); if(!back) px(x,y+1,C[3],0.35*k); }
    ctx.save(); ctx.globalCompositeOperation='lighter';
    const g=ctx.createRadialGradient(cx,hy,0,cx,hy,hr+3); g.addColorStop(0,`rgba(255,235,160,${0.18*k*ign})`); g.addColorStop(1,'rgba(255,220,120,0)'); ctx.fillStyle=g; ctx.fillRect(cx-hr-4,hy-hr,hr*2+8,hr*2);
    ctx.restore();
    for(const p of this.parts){ const q=p.age/p.life, a=Math.min(1,q*6)*(1-q)*k, tw=p.tw&&(((p.age*9)|0)%2);
      px(p.x,p.y,C[q<0.5?0:1],a);
      if(tw){ px(p.x-1,p.y,C[2],a*0.7); px(p.x+1,p.y,C[2],a*0.7); px(p.x,p.y-1,C[2],a*0.7); px(p.x,p.y+1,C[2],a*0.7); } }
    const pulse=0.8+0.2*Math.sin(t*6);
    ctx.save(); ctx.globalCompositeOperation='lighter';
    for(const e of eyes){ const g=ctx.createRadialGradient(e[0],e[1],0,e[0],e[1],3*ign); g.addColorStop(0,`rgba(255,235,170,${0.28*pulse*k})`); g.addColorStop(1,'rgba(255,220,120,0)'); ctx.fillStyle=g; ctx.fillRect(e[0]-5,e[1]-5,10,10); }
    ctx.restore();
    for(const e of eyes){ const x=Math.round(e[0]-0.5), y=Math.round(e[1]-0.5); px(x,y,C[0],0.95*k*ign); px(x+1,y,C[1],0.8*k*ign); px(x,y+1,C[1],0.5*k*ign); }
  }
}
