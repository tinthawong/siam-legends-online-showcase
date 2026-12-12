// @ts-nocheck — ย้ายมาจากไฟล์เอฟเฟกต์ของผู้ใช้ (eyeFlameVfx.js) แบบตรงตัว เปลี่ยนแค่รูปแบบโมดูล (IIFE → export) · ไม่ใช้ Phaser: วาดลง Canvas 2D ความละเอียดเท่าเซลล์สไปรต์
// EyeFlameBuff — เอฟเฟกต์ "ตาลุกเป็นไฟ" ตอนใช้บัฟนักมวย (พิกเซลอาร์ต 1 พิกเซลเกม = 1 หน่วย)
// ใช้: const fx = new EyeFlameBuff(); fx.start(); ทุกเฟรม fx.update(dt); fx.draw(ctx, sprite64, dir)
// ctx = 2D context ความละเอียดเท่าเซลล์ (64x64) แล้วค่อยขยายด้วย imageSmoothingEnabled=false
export const ANCHORS = { // ตำแหน่งตาในเซลล์ 64x64 ต่อทิศ (x,y) หลายตา
  S:  [[28.5, 25.5], [35.5, 25.5]],
  SE: [[32.0, 25.5], [37.5, 26.0]],
  E:  [[36.0, 24.5]],
  W:  [[27.0, 24.5]],
  SW: [[25.5, 25.5], [32.5, 25.5]],
};
const FIRE = [[255,255,235],[255,240,140],[255,190,50],[255,130,25],[230,60,20],[150,25,15]];
function rng(seed){ let a=seed>>>0; return ()=>{ a|=0; a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
export class EyeFlameBuff {
  constructor(seed=7){ this.r=rng(seed); this.t=0; this.on=false; this.fade=0; this.parts=[]; this.embers=[]; this.acc=0; this.eacc=0; }
  start(){ this.on=true; this.t=0; this.fade=1; }
  stop(){ this.on=false; }           // ค่อย ๆ จางใน 0.5 วินาที
  get active(){ return this.on || this.fade>0.01; }
  update(dt){
    if(!this.active) return;
    this.t+=dt;
    if(!this.on) this.fade=Math.max(0,this.fade-dt/0.5);
    const k=this.fade, ign=Math.min(1,this.t/0.3);
    this.acc+=dt*(95*ign*k); this.eacc+=dt*(14*ign*k);
    this._emit=true;
    for(const p of this.parts){ p.age+=dt; p.x+=p.vx*dt+Math.sin(p.age*14+p.ph)*10*dt; p.y+=p.vy*dt; p.vy*=0.992; }
    this.parts=this.parts.filter(p=>p.age<p.life);
    for(const e of this.embers){ e.age+=dt; e.x+=Math.sin(e.age*5+e.ph)*6*dt; e.y+=e.vy*dt; }
    this.embers=this.embers.filter(e=>e.age<e.life);
  }
  _spawn(dir, sil){
    const eyes=this.eyeOverride||ANCHORS[dir]||[];
    while(this.acc>=1){ this.acc-=1;
      const e=eyes[(this.r()*eyes.length)|0]; if(!e) break;
      const side=(e[0]<32?-1:1)*(dir==='E'?-1:(dir==='W'?1:1)); this.parts.push({x:e[0]+(this.r()-.5)*1.4,y:e[1]-0.5,vx:(this.r()-.5)*4+side*3.5,vy:-(26+this.r()*26),age:0,life:0.5+this.r()*0.45,ph:this.r()*6.28,big:this.r()<0.4});
    }
    while(this.eacc>=1 && sil.length){ this.eacc-=1;
      const s=sil[(this.r()*sil.length)|0];
      this.embers.push({x:s[0]+(this.r()-.5),y:s[1],vy:-(5+this.r()*9),age:0,life:0.7+this.r()*0.8,ph:this.r()*6.28});
    }
  }
  // sprite = canvas/ImageBitmap 64x64 ของตัวละคร (วาดตัวละครแยกต่างหากโดยเกม ฟังก์ชันนี้วาดเฉพาะเอฟเฟกต์)
  draw(ctx, spriteCanvas, dir){
    if(!this.active) return;
    const W=64, k=this.fade, t=this.t, ign=Math.min(1,t/0.3);
    const sctx=spriteCanvas.getContext('2d'), id=sctx.getImageData(0,0,W,W).data;
    const A=(x,y)=>(x<0||y<0||x>=W||y>=W)?0:id[(y*W+x)*4+3];
    const edge=[], sil=[];
    for(let y=0;y<W;y++)for(let x=0;x<W;x++){
      if(A(x,y)>10){ if(this.r()<0.02) sil.push([x,y+4]);
        if(A(x-1,y)<10||A(x+1,y)<10||A(x,y-1)<10||A(x,y+1)<10) edge.push([x,y]); }
      else if(A(x-1,y)>10||A(x+1,y)>10||A(x,y-1)>10||A(x,y+1)>10) edge.push([x,y]);
    }
    this._spawn(dir, sil);
    const px=(x,y,c,a=1)=>{ ctx.fillStyle=`rgba(${c[0]},${c[1]},${c[2]},${a})`; ctx.fillRect(Math.round(x),Math.round(y),1,1); };
    const eyes=this.eyeOverride||ANCHORS[dir]||[];
    // 1) วงกระแทกตอนจุดติด (พื้น + หัว)
    if(t<0.55){
      const q=t/0.55, rad=4+q*26, a=(1-q)*0.9*k;
      for(let i=0;i<40;i++){ const ang=i/40*6.2832; const x=32+Math.cos(ang)*rad, y=50+Math.sin(ang)*rad*0.38;
        if(((i+Math.floor(t*30))%3)) px(x,y,FIRE[q<0.4?1:3],a); }
    }
    if(t<0.28){ const q=t/0.28; for(const e of eyes){ const r=1+q*11;
        for(let i=0;i<14;i++){ const ang=i/14*6.2832+q; px(e[0]+Math.cos(ang)*r,e[1]+Math.sin(ang)*r*0.8,FIRE[0],1-q); } } }
    // 2) ออร่าขอบตัว (กะพริบ)
    for(const [x,y] of edge){ if(A(x,y)>10) continue; const f=this.r(); const up=(A(x,y+1)>10)?1:0;
      if(f<0.22+0.4*up){ px(x,y,FIRE[f<0.1?1:(f<0.2?2:3)],(0.55+0.45*this.r())*k*ign); if(up&&f<0.12) px(x,y-1,FIRE[4],0.8*k*ign); } }
    // 3) ประกายลอยจากตัว
    for(const e of this.embers){ const q=e.age/e.life; px(e.x,e.y,FIRE[1+Math.min(4,(q*4)|0)],(1-q)*k); }
    // 4) เปลวจากตา (สีเปลี่ยนตามอายุ)
    for(const p of this.parts){ const q=p.age/p.life; const c=FIRE[Math.min(5,(q*5.2)|0)]; const a=(1-q*0.55)*k; px(p.x,p.y,c,a);
      if(q<0.7) px(p.x,p.y+1,FIRE[Math.min(5,((q*5.2)|0)+1)],a*0.9);
      if(p.big&&q<0.45){ px(p.x+1,p.y,c,a*0.8); px(p.x,p.y-1,FIRE[Math.min(5,((q*5.2)|0)+2)],a*0.7); } }
    // 5) ตา: แกนขาว-เหลือง + กรอบส้ม + แสงเรืองแบบบวกสี
    const pulse=0.75+0.25*Math.sin(t*22);
    ctx.save(); ctx.globalCompositeOperation='lighter';
    for(const e of eyes){ const g=ctx.createRadialGradient(e[0],e[1],0,e[0],e[1],5.5*ign);
      g.addColorStop(0,`rgba(255,150,30,${0.5*pulse*k})`); g.addColorStop(1,'rgba(255,80,10,0)'); ctx.fillStyle=g; ctx.fillRect(e[0]-7,e[1]-7,14,14); }
    ctx.restore();
    for(const e of eyes){ const x=Math.round(e[0]-0.5), y=Math.round(e[1]-0.5);
      px(x-1,y,FIRE[3],k*ign); px(x+2,y,FIRE[3],k*ign); px(x,y-1,FIRE[2],k*ign); px(x+1,y-1,FIRE[2],k*ign);
      px(x,y,FIRE[0],k*ign); px(x+1,y,FIRE[1],k*ign); px(x,y+1,FIRE[1],0.9*k*ign); px(x+1,y+1,FIRE[2],0.9*k*ign); }
  }
}
