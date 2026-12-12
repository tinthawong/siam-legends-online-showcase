// วัดเวลาที่เอฟเฟกต์หมอผีโดนเป้า/ผีเกิด (onHit/onSummon) จากโค้ดเอฟเฟกต์ใน pack โดยไม่วาดภาพ · ใช้: node tools/measure_shaman_vfx.cjs art/vfx/shaman/shaman_vfx.js
// เวลาที่พิมพ์ = ms นับจากกดใช้ (หักช่วงข้ามชาร์จ SKIP แล้ว) → ใช้ตั้งเวลาดาเมจฝั่ง server ให้ตรงเฟรม
const fs=require('fs'), vm=require('vm');
const src=fs.readFileSync(process.argv[2],'utf8');
const ctx={Math,Array,Object,JSON,console,document:{createElement:()=>({getContext:()=>null})}}; vm.createContext(ctx); vm.runInContext(src,ctx);
const V=ctx.ShamanVfx, SK=V.SKIP;
const scenarios={one:[{x:60,y:20}], three:[{x:50,y:20},{x:80,y:22},{x:110,y:18}], far:[{x:180,y:20}]};
for (const skill of ['kuman','phong','phrai','guard','horde','vengeful','pop','talisman']) for (const [nm,tg] of Object.entries(scenarios)) {
  const ev=[]; const fx=new V(skill,5,{targets:tg,onHit:e=>ev.push(['hit',e.index,e.t]),onSummon:e=>ev.push(['summon',e.index,e.t]),loop:false});
  fx.start(); const t0=fx.t; let n=0; while(fx.running&&n<2000){ fx.update(1/120); n++; }
  console.log(skill.padEnd(9), nm.padEnd(5), 'skip',SK[skill],'dur',V.DURATION[skill], ev.map(e=>`${e[0]}#${e[1]}@${Math.round((e[2]-t0)*1000)}ms`).join(' '));
}
