// หน้าลงยันต์ที่ช่างตีบวก (แพ็ก blacksmith_pack 2 · design-reference.html yanPanel/yc3/yRollFx) · คลาสขึ้นต้น smith- ทั้งหมด
const S = "/ui/smith/", Y = "/ui/smith/yan/";
const T = ["n", "g", "r", "e", "l"];
export const YAN_CSS = `
.smith-yico{flex:none;width:36px;height:36px;display:grid;place-items:center;background:center/100% 100% no-repeat}
${T.map((t) => `.smith-yico[data-t=${t}]{background-image:url(${Y}slot_${t}.webp)}`).join("")}
.smith-yico img{width:70%;height:70%;margin-top:2%;object-fit:contain}
.smith-yico.big{width:68px;height:68px}
.smith-yico.ghost{font-weight:800;font-size:26px;color:#c9ad86}
.smith-ystamp{position:absolute;right:16%;top:10%;width:20%;z-index:2;filter:drop-shadow(0 0 10px #ffd76a);animation:smyhalo 2s ease-in-out infinite;pointer-events:none}
@keyframes smyhalo{50%{transform:translateY(-4px);filter:drop-shadow(0 0 16px #ffd76a)}}
.smith-ycards{display:flex;flex-direction:column;align-items:stretch;gap:0;margin-top:4px}
.smith-ycards>.smith-yc3:first-child{margin-top:12px}
.smith-yc3{position:relative;padding:3px;border-radius:6px;background:linear-gradient(160deg,#fff0b8,#c9902a 30%,#7a4a10 55%,#f0c75a 80%,#7a4a10);box-shadow:0 0 0 1.5px #3a1404,0 4px 10px rgba(60,20,10,.25)}
.smith-yc3.t-n{--tcol:#c8c2b8;background:linear-gradient(160deg,#fff,#b8b8bc 30%,#6a6a70 55%,#e0e0e4 80%,#6a6a70)}
.smith-yc3.t-g{--tcol:#4fbf6a}.smith-yc3.t-r{--tcol:#3a8aff}.smith-yc3.t-e{--tcol:#a85aff;box-shadow:0 0 0 1.5px #3a1404,0 0 14px rgba(168,90,255,.55)}
.smith-yc3.t-l{--tcol:#ff8a2a;box-shadow:0 0 0 1.5px #3a1404,0 0 18px rgba(255,150,40,.7);animation:smylgl 1.6s ease-in-out infinite}
@keyframes smylgl{50%{box-shadow:0 0 0 1.5px #3a1404,0 0 26px rgba(255,170,60,.95)}}
.smith-yc3.new{animation:smynew .5s cubic-bezier(.2,1.6,.4,1)}.smith-yc3.t-l.new{animation:smynew .5s cubic-bezier(.2,1.6,.4,1),smylgl 1.6s .5s ease-in-out infinite}
@keyframes smynew{from{transform:scale(.85);opacity:0}}
.smith-yhd{position:absolute;left:12px;top:-11px;z-index:2;padding:1px 14px 2px;font-size:12px;font-weight:800;color:#f3dcb0;background:linear-gradient(180deg,#7a2a14,#4a120a);box-shadow:inset 0 0 0 1.5px #c9902a;border-radius:3px;text-shadow:0 1px 0 #000}
.smith-yhd.new{color:#fff3c8;background:linear-gradient(180deg,#e0402a,#9a160e);box-shadow:inset 0 0 0 1.5px #ffe27a,0 0 8px rgba(255,200,80,.6)}
.smith-ybody{display:flex;align-items:center;gap:12px;padding:14px 12px 10px;border-radius:4px;background:linear-gradient(90deg,color-mix(in srgb,var(--tcol) 22%,#fff8e6),#fff8e6 45%,#f3e2bd);box-shadow:inset 0 0 0 1px rgba(122,74,16,.35)}
.smith-ytxt{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px}
.smith-ytxt>b{font-size:15px;color:#a8231a}.smith-ytxt p{margin:0;font-size:13px;font-weight:700;color:#4a2a10;line-height:1.4}
.smith-ynm{display:flex;align-items:center;gap:5px;flex-wrap:wrap}.smith-ynm b{font-size:15px;color:#a8231a;margin-right:2px}
.smith-tg{font-style:normal;font-size:11px;font-weight:800;min-width:62px;height:22px;padding:0 14px;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;line-height:1;background:center/100% 100% no-repeat;color:#fff;text-shadow:0 1px 0 rgba(0,0,0,.55)}
${T.map((t) => `.smith-tg.t-${t}{background-image:url(${Y}tag_${t}.webp)}`).join("")}
.smith-tg.t-n{color:#3a2a1a;text-shadow:0 1px 0 rgba(255,255,255,.6)}
.smith-tg.cat{background-image:url(${Y}tag_cat.webp)}
.smith-yvr{display:flex;align-items:center;gap:8px}
.smith-ygauge{position:relative;flex:1;min-width:60px;max-width:170px;height:26px;background:url(${Y}gauge_bg.webp) center/100% 100% no-repeat}
.smith-ygauge i{position:absolute;inset:0;background:url(${Y}gauge_fill.webp) center/100% 100% no-repeat;clip-path:inset(0 calc(100% - 13% - var(--w)*.74) 0 0)}
.smith-ygauge.max i{animation:smyglow 1.2s infinite;filter:drop-shadow(0 0 6px #ffd76a)}
@keyframes smyglow{50%{filter:drop-shadow(0 0 12px #ffd76a) brightness(1.25)}}
.smith-yvr span{font-size:12px;font-weight:700;color:#5a3a1a;white-space:nowrap}.smith-yvr small{color:#8a6a4a;font-weight:600}.smith-yvr b{color:#a8231a}.smith-ygauge.max+span b{color:#c06a00}
.smith-yarw{align-self:center;width:40px;margin:4px 0;transform:rotate(90deg);animation:smyarw 1.2s ease-in-out infinite}
@keyframes smyarw{50%{transform:rotate(90deg) translateX(4px)}}
.smith-ychoose{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}
.smith-ychoose .smith-big{width:100%}.smith-ychoose .smith-big.alt{filter:saturate(.2) brightness(1.05)}
.smith-ybuy{display:flex;align-items:center;gap:8px;margin-top:8px;padding:6px 10px;background:var(--paper,#fffaf0);box-shadow:inset 0 0 0 1.5px var(--rule,#d9bf8a);font-size:12.5px;font-weight:700}
.smith-ybuy img{width:26px;height:26px;object-fit:contain}.smith-ybuy>span{flex:1;min-width:0}.smith-ybuy b{color:#a8231a}.smith-ybuy small{color:#8a6a4a}
.smith-ybuy button{font:inherit;font-weight:800;padding:4px 12px;border:0;cursor:pointer;color:#fff3c8;background:linear-gradient(180deg,#c3332a,#7a120e);box-shadow:inset 0 0 0 1.5px #c9902a;white-space:nowrap}.smith-ybuy button:disabled{filter:grayscale(1);opacity:.55;cursor:default}
.smith-ypity{display:flex;align-items:center;gap:8px;margin-top:8px;padding:6px 10px;background:var(--paper,#fffaf0);box-shadow:inset 0 0 0 1.5px var(--rule,#d9bf8a);font-size:12.5px;font-weight:700}
.smith-ypity b{color:#a8231a;white-space:nowrap}.smith-ypity span{white-space:nowrap}
.smith-gauge2{flex:1;height:8px;border-radius:4px;background:#3a1208;box-shadow:inset 0 0 0 1px #c9902a;overflow:hidden}.smith-gauge2 i{display:block;height:100%;width:var(--w);background:linear-gradient(90deg,#c58cff,#ffad4a)}
.smith-ytw{display:flex;flex-direction:column;gap:6px;min-height:0;flex:1}
.smith-yfilter{display:flex;flex-direction:column;gap:6px}
.smith-yfilter input{font:inherit;font-size:13px;padding:6px 10px;border:0;background:var(--paper,#fffaf0);box-shadow:inset 0 0 0 1.5px var(--rule,#d9bf8a);color:#3a1a08;width:100%;box-sizing:border-box}
.smith-yfilter input:focus{outline:2px solid #c9902a}
.smith-ychips{display:flex;flex-wrap:wrap;gap:4px}
.smith-ychips button{font:inherit;font-size:12px;font-weight:800;padding:2px 9px;border:0;border-radius:999px;cursor:pointer;color:#6a3010;background:var(--paper,#fffaf0);box-shadow:inset 0 0 0 1.5px var(--rule,#d9bf8a)}
.smith-ychips button small{margin-left:4px;font-size:10.5px;opacity:.7}
.smith-ychips button.on{color:#fff3c8;background:linear-gradient(180deg,#c3332a,#7a120e);box-shadow:inset 0 0 0 1.5px #c9902a}
.smith-ytable{display:flex;flex-direction:column;gap:8px;max-height:470px;overflow:auto;padding-right:2px;overscroll-behavior:contain}
.smith-ytier{background:var(--paper,#fffaf0);box-shadow:inset 0 0 0 1.5px var(--rule,#d9bf8a);border-top:3px solid var(--tc)}
.smith-yth{display:flex;justify-content:space-between;align-items:center;gap:6px;padding:5px 10px;background:linear-gradient(90deg,color-mix(in srgb,var(--tc) 30%,#3a0a06),#3a0a06);color:#fff3c8;font-size:13px}
.smith-yth b{color:var(--tc);text-shadow:0 1px 0 #000}.smith-yth span{font-weight:700;font-size:12px;text-align:right}
.smith-yrow{display:flex;align-items:center;gap:8px;padding:6px 10px;border-top:1px solid rgba(120,80,40,.15)}
.smith-yrow.mine{background:#fff3c8;box-shadow:inset 3px 0 0 #a8231a}
.smith-ytx{flex:1;min-width:0;display:flex;flex-direction:column}.smith-ytx b{font-size:13.5px;color:#a8231a}.smith-ytx span{font-size:12px;color:#5a3a1a;line-height:1.4}
.smith-ytx b small{font-size:10.5px;font-weight:800;color:#8a5a2a;margin-left:4px;padding:0 6px;border-radius:999px;background:rgba(120,80,40,.12)}
.smith-yrow em{font-style:normal;font-weight:800;font-size:13px;color:#3a1a08;font-variant-numeric:tabular-nums}
.smith-ytabwrap{display:flex;flex-direction:column;min-height:0;flex:1}
.smith-it .smith-yandot{position:absolute;right:1px;bottom:1px;z-index:3;width:24px;height:24px;object-fit:contain;filter:drop-shadow(0 0 3px #ffd76a);pointer-events:none}
.smith-tile .ic img[src$="ico_yan.webp"]{filter:drop-shadow(0 0 6px #ffd76a)}
/* หน้าสุ่มยันต์ (yRollFx) · ใช้โครง smith-pkfx ของปลุกเสก */
.smith-yfx-shuf{position:absolute;left:50%;top:42%;width:34%;aspect-ratio:1;transform:translate(-50%,-50%);animation:smyshufout 1.9s forwards}
.smith-yfx-shuf img{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;opacity:0;animation:smyshuf .15s linear infinite}
${Array.from({ length: 13 }, (_, i) => `.smith-yfx-shuf img:nth-child(${i + 1}){animation-delay:${(i * 0.0115).toFixed(3)}s}`).join("")}
@keyframes smyshuf{0%,7%{opacity:1}8%,100%{opacity:0}}
@keyframes smyshufout{0%{transform:translate(-50%,-50%) scale(.7)}85%{transform:translate(-50%,-50%) scale(1.1);opacity:1}100%{transform:translate(-50%,-50%) scale(1.6);opacity:0}}
.smith-yfx-card{position:relative;width:62%;aspect-ratio:1;display:grid;place-items:center;border-radius:12px;background:radial-gradient(circle,#6a160e,#1e0504);box-shadow:inset 0 0 0 3px var(--tc),0 0 30px color-mix(in srgb,var(--tc) 70%,transparent);animation:smpkpop .7s 2s cubic-bezier(.2,1.6,.4,1) both}
.smith-yfx-card img{width:84%;height:84%;object-fit:contain;filter:drop-shadow(0 0 10px rgba(255,210,100,.6))}
.smith-yfx-tier{padding:1px 14px;border-radius:999px;font-weight:800;font-size:13px;color:#2a0a04;background:var(--tc);box-shadow:0 0 10px var(--tc)}
.smith-yfx-fx{max-width:320px;text-align:center;font-weight:700;font-size:14px;color:#fbe6a0;text-shadow:0 1px 0 #000}
.smith-yfx-fx small{display:block;font-size:12px;color:#c9ad86;margin-top:2px}
.smith-yfx.t-l .smith-pkfx-rays{filter:hue-rotate(-15deg) saturate(1.6) brightness(1.2)}.smith-yfx.t-e .smith-pkfx-rays{filter:hue-rotate(230deg) saturate(1.3)}.smith-yfx.t-r .smith-pkfx-rays{filter:hue-rotate(170deg) saturate(1.2)}.smith-yfx.t-n .smith-pkfx-rays{filter:grayscale(.7);opacity:.5}
.smith-yfx.done .smith-yfx-shuf{display:none}.smith-yfx.done .smith-yfx-card{animation:none}
.smith-auto .ato.yato{gap:6px;flex-wrap:wrap;padding:4px 0}
.smith-yat{min-width:0;min-height:36px;padding:2px 10px;border-radius:999px;border:2px solid var(--tc,#c8932f);background:#fff8e6;color:#4a2a10;font:inherit;font-size:13px;font-weight:800;cursor:pointer}
.smith-yat[aria-pressed="true"]{background:var(--tc,#c8932f);color:#fff;text-shadow:0 1px 0 rgba(0,0,0,.45)}
.smith-yat:disabled{opacity:.55;cursor:default}
@media (prefers-reduced-motion:reduce){.smith-ystamp,.smith-yarw,.smith-yc3.t-l,.smith-ygauge.max i{animation:none}}
`;
void S;
