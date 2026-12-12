// CSS หน้าปลุกเสก + หน้าหลอมหิน/ปลุกเสกสำเร็จ (พอร์ตจาก design-reference.html ของแพ็ก blacksmith ชุดใหม่ 2026-11-09)
// คลาสขึ้นต้น smith-pk* · keyframes smpk* · รูปอยู่ /ui/smith/ (แปลงเป็น webp จาก assets/pk, assets/fx)
const S = "/ui/smith/";
export const PLUK_CSS = `
.smith-tile .ic.pk{position:relative}.smith-tile .ic.pk::before{content:"";position:absolute;inset:6px 4px 10px;border-radius:50%;background:radial-gradient(circle,rgba(255,226,120,.85),rgba(255,180,40,.35) 45%,transparent 70%);animation:smpkg 2.4s ease-in-out infinite}
.smith-tile .ic.pk img{position:relative;width:78%;margin:auto;filter:drop-shadow(0 0 6px #ffd76a) drop-shadow(0 3px 2px rgba(60,20,10,.35)) saturate(1.2)}
.smith-pkimg{filter:drop-shadow(0 0 3px #ffcf4a)}
@keyframes smpkg{50%{transform:scale(1.12);opacity:.7}}
.smith-pkstars{display:flex;justify-content:center;gap:6px;margin-top:10px}
.smith-pkstars i{width:30px;height:30px;display:grid;place-items:center;font-style:normal;font-size:22px;line-height:1;color:#c9b48a;background:var(--paper);box-shadow:inset 0 0 0 1.5px var(--rule)}
.smith-pkstars i.on{color:#fff3c8;background:radial-gradient(circle at 40% 35%,#e6463a,#7a0f0c);box-shadow:inset 0 0 0 2px #c8932f,0 0 8px rgba(255,200,80,.6)}
.smith-pkstars i.nx{box-shadow:inset 0 0 0 2px #c8932f;animation:smpkg 1.4s infinite}
.smith-pkbonus{margin-top:8px;padding:6px 10px;background:#fff6d8;box-shadow:inset 0 0 0 1.5px #c8932f;font-size:13px;font-weight:700;text-align:center}
.smith-pkbonus b{color:#a3231f}
.smith-pkcraft{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px;padding:6px 10px;background:var(--paper);box-shadow:inset 0 0 0 1.5px var(--rule);font-size:12.5px;font-weight:700;flex-wrap:wrap}
.smith-pkcraft img{width:22px;height:22px;object-fit:contain;vertical-align:-6px}
.smith-pkcraft button{font:inherit;font-weight:800;padding:5px 12px;border:0;color:#fff3c8;background:linear-gradient(180deg,#c3332a,#7a120e);box-shadow:inset 0 0 0 1.5px #c8932f;cursor:pointer}
.smith-pkcraft button:disabled{filter:grayscale(1);opacity:.55;cursor:default}
.smith-it .smith-pkd{position:absolute;right:3px;top:1px;font-size:10px;font-weight:800;color:#ffd76a;text-shadow:0 1px 0 #000}
.smith-stg.smith-pkx .piece{filter:drop-shadow(0 0 20px rgba(255,200,70,.95))}
.smith-pkcraft{justify-content:center;text-align:center;flex-direction:column}
.smith-pkcraft button.smith-pkbtn{position:relative;padding:0;background:none;box-shadow:none;width:min(300px,100%);transition:transform .15s}
.smith-pkcraft button.smith-pkbtn img{width:100%;height:auto;vertical-align:top;filter:drop-shadow(0 3px 3px rgba(60,20,10,.4))}
.smith-pkcraft button.smith-pkbtn b{position:absolute;left:50%;bottom:-2px;transform:translateX(-50%);padding:2px 12px;font-size:13px;color:#fff3c8;background:linear-gradient(180deg,#c3332a,#7a120e);box-shadow:inset 0 0 0 1.5px #c8932f;white-space:nowrap}
.smith-pkcraft button.smith-pkbtn:hover:not(:disabled){transform:scale(1.04)}

.smith-pkq{display:flex;gap:4px;justify-content:center}.smith-pkq button{font:inherit;font-size:12px;font-weight:800;padding:3px 10px;border:0;color:#a3231f;background:var(--paper);box-shadow:inset 0 0 0 1.5px var(--rule);cursor:pointer}.smith-pkq button.on{color:#fff3c8;background:linear-gradient(180deg,#c3332a,#7a120e);box-shadow:inset 0 0 0 1.5px #c8932f}
.smith-pkfx{position:absolute;inset:0;z-index:60;display:grid;place-items:center;cursor:pointer;overflow:hidden;font-family:inherit}
.smith-pkfx-bg{position:absolute;inset:0;background:radial-gradient(circle at 50% 45%,rgba(90,10,6,.94),rgba(10,2,1,.97) 70%);animation:smpkfade .3s}
.smith-pkfx-stage{position:relative;width:min(420px,92%);aspect-ratio:1/1.15}
.smith-pkfx-ring,.smith-pkfx-core,.smith-pkfx-flash,.smith-pkfx-out,.smith-pkfx-yan{position:absolute;left:50%;top:42%;transform:translate(-50%,-50%)}
.smith-pkfx-yan{width:92%;aspect-ratio:1;background:url(${S}fx_yantra.webp) center/contain no-repeat;mix-blend-mode:screen;animation:smpkyan 2.3s linear forwards}
.smith-pkfx-ring{width:0;height:0;animation:smpkspin 1.9s cubic-bezier(.5,0,.8,.6) forwards}
.smith-pkfx-st{position:absolute;left:-26px;top:-26px;width:52px;height:52px;object-fit:contain;opacity:0;filter:drop-shadow(0 0 8px rgba(255,80,40,.9));animation:smpkin 1.9s var(--d) ease-in forwards}
.smith-pkfx-core{width:110px;aspect-ratio:1;background:url(${S}fx_orb.webp) center/contain no-repeat;mix-blend-mode:screen;animation:smpkcore 2s ease-in forwards}
.smith-pkfx-flash{width:300%;aspect-ratio:1;border-radius:50%;background:radial-gradient(circle,#fff 0,rgba(255,236,170,.9) 20%,transparent 55%);opacity:0;animation:smpkflash .6s 1.85s forwards}
.smith-pkfx-out{width:62%;aspect-ratio:1;display:grid;place-items:center;opacity:0;animation:smpkfade .2s 2s forwards}
.smith-pkfx-rays{position:absolute;inset:-45%;background:url(${S}fx_rays.webp) center/contain no-repeat;mix-blend-mode:screen;opacity:.85;animation:smpkrot 14s linear infinite}
.smith-pkfx-gem{position:relative;width:78%;filter:drop-shadow(0 0 22px rgba(255,200,70,.95));animation:smpkpop .7s 2s cubic-bezier(.2,1.6,.4,1) both,smpkbob 2.4s 2.7s ease-in-out infinite}
.smith-pkfx-sp{position:absolute;left:50%;top:50%;width:30px;height:30px;margin:-15px;background:var(--img) center/contain no-repeat;opacity:0;animation:smpkspark 1.2s calc(2s + var(--d)) ease-out infinite}
.smith-pkfx-txt{position:absolute;left:0;right:0;bottom:0;display:flex;flex-direction:column;align-items:center;gap:6px;opacity:0;transform:translateY(12px);transition:.35s}
.smith-pkfx-cap{display:grid;place-items:center;width:300px;max-width:90%;aspect-ratio:2160/724;padding:0 0 6px;box-sizing:border-box;font-weight:800;font-size:20px;color:#fff3c8;background:url(${S}fx_ribbon.webp) center/100% 100% no-repeat;text-shadow:0 2px 0 #3a0604,0 0 6px rgba(0,0,0,.4)}
.smith-pkfx-got{font-weight:800;font-size:17px;color:#fbe6a0;text-shadow:0 2px 0 #000}.smith-pkfx-got b{color:#ffe27a;font-size:22px}
.smith-pkfx-luck{display:grid;place-items:center;width:270px;max-width:88%;aspect-ratio:2157/724;font-weight:800;font-size:16px;color:#7a1a08;background:url(${S}fx_lucky.webp) center/100% 100% no-repeat;text-shadow:0 1px 0 #fff3c8;animation:smpkluck 1s infinite}
.smith-pkfx-ok{font:inherit;font-weight:800;font-size:16px;width:180px;aspect-ratio:2140/606;border:0;padding:0 0 2px;color:#5a2a04;background:url(${S}fx_btn_ok.webp) center/100% 100% no-repeat;text-shadow:0 1px 0 #fff6c8;cursor:pointer;transition:transform .15s}
.smith-pkfx-skip{position:absolute;left:0;right:0;bottom:-26px;text-align:center;font-size:12px;color:rgba(251,230,160,.6)}
.smith-pkfx.done .smith-pkfx-txt{opacity:1;transform:none}.smith-pkfx.done .smith-pkfx-skip{display:none}
.smith-pkfx.done .smith-pkfx-ring,.smith-pkfx.done .smith-pkfx-core,.smith-pkfx.done .smith-pkfx-yan{display:none}
.smith-pkfx.done .smith-pkfx-out{animation:none;opacity:1}.smith-pkfx.done .smith-pkfx-gem{animation:smpkbob 2.4s ease-in-out infinite}
.smith-pkfx.lucky .smith-pkfx-rays{filter:brightness(1.3) saturate(1.3)}.smith-pkfx-ok:hover{transform:scale(1.05)}.smith-pkfx-txt{gap:2px}
@keyframes smpkin{0%{opacity:0;transform:rotate(var(--a)) translateY(-190px) scale(.3)}18%{opacity:1;transform:rotate(var(--a)) translateY(-130px) scale(1)}62%{opacity:1;transform:rotate(var(--a)) translateY(-130px) scale(1)}100%{opacity:0;transform:rotate(var(--a)) translateY(0) scale(.15)}}
@keyframes smpkspin{to{rotate:600deg}}
@keyframes smpkcore{0%{transform:translate(-50%,-50%) scale(.2) rotate(0);opacity:.3}70%{transform:translate(-50%,-50%) scale(1) rotate(-400deg);opacity:1}100%{transform:translate(-50%,-50%) scale(2) rotate(-640deg);opacity:1}}
@keyframes smpkflash{0%{opacity:0}25%{opacity:1}100%{opacity:0}}
@keyframes smpkyan{0%{opacity:0;transform:translate(-50%,-50%) rotate(0) scale(.7)}30%{opacity:1}85%{opacity:1}100%{opacity:0;transform:translate(-50%,-50%) rotate(-200deg) scale(1.15)}}
@keyframes smpkpop{0%{transform:scale(0)}100%{transform:scale(1)}}
@keyframes smpkbob{50%{transform:translateY(-8px)}}
@keyframes smpkrot{to{rotate:360deg}}
@keyframes smpkspark{0%{opacity:0;transform:rotate(var(--a)) translateY(0) scale(.4)}20%{opacity:1}100%{opacity:0;transform:rotate(var(--a)) translateY(-160px) scale(1.1)}}
@keyframes smpkfade{from{opacity:0}to{opacity:1}}
@keyframes smpkluck{50%{filter:brightness(1.4)}}
@media (prefers-reduced-motion:reduce){.smith-pkfx *{animation-duration:.01s!important;animation-delay:0s!important}}

.smith-pkstars{gap:4px;margin-top:10px}
.smith-pkstars i{width:44px;height:auto;aspect-ratio:596/655;background:url(${S}ui_pk_star_off.webp) center/contain no-repeat;box-shadow:none;font-size:0}
.smith-pkstars i.on{background:url(${S}ui_pk_star_on.webp) center/contain no-repeat;box-shadow:none;filter:drop-shadow(0 0 4px rgba(255,190,60,.55))}
.smith-pkstars i.nx{background:url(${S}ui_pk_star_next.webp) center/contain no-repeat;box-shadow:none;animation:smpkg 1.4s infinite}
.smith-pkbonus{display:grid;place-items:center;width:min(400px,100%);margin:6px auto 0;aspect-ratio:2128/436;padding:6px 14% 0;box-sizing:border-box;background:url(${S}ui_pk_bonus.webp) center/100% 100% no-repeat;box-shadow:none;font-size:14px;font-weight:800;color:#fbe6a0;text-shadow:0 1px 0 #3a0604}
.smith-pkbonus b{color:#9dffb8;text-shadow:0 1px 0 #0a3a14,0 0 6px rgba(80,255,140,.45)}
.smith-pkreq{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:10px}
.smith-pkm{position:relative;aspect-ratio:2124/617;background:url(${S}ui_pk_mat.webp) center/100% 100% no-repeat;display:flex;align-items:center;gap:6px;padding:0 12% 0 27%;box-sizing:border-box;font-size:13px;font-weight:700;container-type:inline-size}
.smith-pkm img{position:absolute;left:12.6%;top:50%;width:15%;aspect-ratio:1;object-fit:contain;transform:translate(-50%,-50%);filter:drop-shadow(0 1px 1px rgba(0,0,0,.5))}
.smith-pkm span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#5a2a10}
.smith-pkm b{font-variant-numeric:tabular-nums;color:#3a1a08}.smith-pkm b.no{color:#c9382c}
.smith-pkcraft{position:relative;aspect-ratio:1618/881;width:100%;margin-top:10px;padding:13.5% 8% 6%;box-sizing:border-box;background:url(${S}ui_pk_craft.webp) center/100% 100% no-repeat;box-shadow:none;gap:6px;justify-content:center}
.smith-pkct{position:absolute;left:50%;top:7.5%;transform:translateX(-50%);font-size:14px;font-weight:800;color:#fff3c8;text-shadow:0 1px 0 #3a0604;white-space:nowrap}
.smith-pkq{gap:6px}
.smith-pkq button{width:84px;aspect-ratio:1035/329;padding:0 0 1px;background:url(${S}ui_pk_qty_off.webp) center/100% 100% no-repeat;box-shadow:none;color:#6a3010;font-size:12.5px}
.smith-pkq button.on{background:url(${S}ui_pk_qty_on.webp) center/100% 100% no-repeat;box-shadow:none;color:#fff3c8;text-shadow:0 1px 0 #3a0604}
.smith-pkcraft button.smith-pkbtn{width:min(280px,78%)}.smith-pkcraft{flex-wrap:nowrap;aspect-ratio:auto;min-height:240px;padding:clamp(46px,13%,64px) 8% clamp(30px,7%,44px)}

.smith-pkstars i:not(.on):not(.nx){filter:brightness(.7) saturate(.6)}.smith-pkbonus{width:min(360px,100%);white-space:nowrap}
@media (max-width:760px){.smith-pkcraft{aspect-ratio:auto;padding:46px 18px 18px}.smith-pkct{top:12px}.smith-pkm{font-size:12px}}

.smith-pkct{top:12.5%;transform:translate(-50%,-50%)}
.smith-pkw{--rays:url(${S}fx_rays.webp);--s0:url(${S}ui_pk_star_off.webp);--s1:url(${S}ui_pk_star_on.webp);--sr:596/655}
.smith-smpkw .smith-pkfx-yan{top:40%;animation:smpkyan2 2.6s linear forwards}
.smith-pkw-item{position:absolute;left:50%;top:40%;width:30%;aspect-ratio:1;transform:translate(-50%,-50%);animation:smpkwitem 2.6s ease-in-out forwards}
.smith-pkw-item>.ism{position:relative;width:100%;height:100%;display:grid;place-items:center;border-radius:6px}

.smith-pkw-halo{position:absolute;inset:-40%;border-radius:50%;background:radial-gradient(circle,rgba(255,220,120,.55),rgba(255,160,40,.3) 40%,transparent 68%);opacity:0;animation:smpkfade .4s 1.7s forwards,smpkhalo 1.6s 2.1s ease-in-out infinite}
.smith-pkw-thread{position:absolute;left:50%;top:40%;width:56%;aspect-ratio:1;transform:translate(-50%,-50%)}
.smith-pkw-thread i{position:absolute;inset:0;border-radius:50%;border:3px solid rgba(255,250,235,.9);border-left-color:transparent;border-bottom-color:transparent;box-shadow:0 0 8px rgba(255,240,200,.7);opacity:0;animation:smpkthr 1.6s cubic-bezier(.4,0,.6,1) forwards}
.smith-pkw-thread i:nth-child(2){inset:9%;animation-delay:.12s;animation-direction:reverse}.smith-pkw-thread i:nth-child(3){inset:18%;animation-delay:.24s}
.smith-pkw-stone{position:absolute;left:50%;top:40%;width:20%;transform:translate(-50%,-50%);opacity:0;filter:drop-shadow(0 0 16px rgba(255,200,70,.95));animation:smpkwstone 1.75s .2s cubic-bezier(.5,0,.7,.4) forwards}
.smith-smpkw .smith-pkfx-flash{top:40%;animation:smpkflash .6s 1.8s forwards}
.smith-pkw-rays{position:absolute;left:50%;top:40%;width:115%;aspect-ratio:1;transform:translate(-50%,-50%);background:var(--rays) center/contain no-repeat;mix-blend-mode:screen;opacity:0;animation:smpkfade2 .3s 1.9s forwards,smpkrot2 16s 1.9s linear infinite}
.smith-pkw-sp{top:40%;animation-delay:calc(1.95s + var(--d))}
.smith-pkw-stars{position:absolute;left:50%;top:59%;z-index:2;transform:translateX(-50%);display:flex;gap:4px;opacity:0;animation:smpkfade .3s 2s forwards}
.smith-pkw-stars i{width:38px;aspect-ratio:var(--sr);background:var(--s0) center/contain no-repeat;filter:brightness(.7) saturate(.6)}
.smith-pkw-stars i.on{background-image:var(--s1);filter:none}
.smith-pkw-stars i.new{background-image:var(--s1);filter:none;animation:smpkslam .55s 2.15s cubic-bezier(.2,1.8,.4,1) both}
.smith-smpkw .smith-pkfx-txt{bottom:-12%}
.smith-pkw-bon{font-weight:800;font-size:14px;color:#fbe6a0;text-shadow:0 1px 0 #000}.smith-pkw-bon s{color:#c9ad86;text-decoration-thickness:2px}.smith-pkw-bon b{color:#9dffb8;font-size:17px}
.smith-pkw.done .smith-pkw-thread,.smith-pkw.done .smith-pkw-stone,.smith-pkw.done .smith-pkfx-yan,.smith-pkw.done .smith-pkfx-flash{display:none}
.smith-pkw.done .smith-pkw-item{animation:none;transform:translate(-50%,-50%) scale(1.08)}
.smith-pkw.done .smith-pkw-halo,.smith-pkw.done .smith-pkw-stars{opacity:1}.smith-pkw.done .smith-pkw-rays{opacity:.7}@keyframes smpkfade2{to{opacity:.7}}
.smith-pkw.done .smith-pkw-stars i.new{animation:none}
.smith-pkw.done .smith-pkw-halo{animation:smpkhalo 1.6s ease-in-out infinite}.smith-pkw.done .smith-pkw-rays{animation:smpkrot2 16s linear infinite}
@keyframes smpkyan2{0%{opacity:0;transform:translate(-50%,-50%) scale(.6) rotate(0)}25%{opacity:1}75%{opacity:1}100%{opacity:0;transform:translate(-50%,-50%) scale(1.2) rotate(160deg)}}
@keyframes smpkwitem{0%{transform:translate(-50%,-50%) scale(.9)}60%{transform:translate(-50%,-50%) scale(.95) rotate(0)}66%{transform:translate(-50%,-50%) scale(.9) rotate(-4deg)}70%{transform:translate(-50%,-50%) scale(1.25) rotate(3deg);filter:brightness(2.2)}82%{transform:translate(-50%,-50%) scale(1.04);filter:brightness(1.2)}100%{transform:translate(-50%,-50%) scale(1.08);filter:none}}
@keyframes smpkthr{0%{opacity:0;transform:rotate(0) scale(1.3)}20%{opacity:1}85%{opacity:1;transform:rotate(540deg) scale(.55)}100%{opacity:0;transform:rotate(620deg) scale(.3)}}
@keyframes smpkwstone{0%{opacity:0;transform:translate(-50%,-260%) scale(.6)}25%{opacity:1;transform:translate(-50%,-230%) scale(1)}70%{opacity:1;transform:translate(-50%,-190%) scale(1) rotate(10deg)}100%{opacity:0;transform:translate(-50%,-50%) scale(.2) rotate(30deg)}}
@keyframes smpkhalo{50%{transform:scale(1.12);opacity:.75}}
@keyframes smpkrot2{from{transform:translate(-50%,-50%) rotate(0)}to{transform:translate(-50%,-50%) rotate(360deg)}}
@keyframes smpkslam{0%{transform:scale(3);opacity:0;filter:brightness(3)}60%{opacity:1}100%{transform:scale(1);filter:none}}

.smith-pkw-thread img{position:absolute;inset:0;width:100%;height:100%;opacity:0;filter:drop-shadow(0 0 6px rgba(255,240,190,.7));animation:smpkthr 1.7s cubic-bezier(.4,0,.6,1) forwards}
.smith-pkw-thread{width:70%}
.smith-pkw-yr{position:absolute;left:50%;top:40%;width:0;height:0;animation:smpkyr 1.9s linear forwards}
.smith-pkw-yr img{position:absolute;left:-20px;top:-24px;width:40px;height:48px;object-fit:contain;mix-blend-mode:screen;opacity:0;transform:rotate(var(--a)) translateY(-150px) rotate(calc(-1*var(--a)));animation:smpkyri 1.9s forwards}
.smith-pkw-beam{position:absolute;left:50%;bottom:52%;width:48%;aspect-ratio:905/1536;transform:translateX(-50%);background:url(${S}fx_beam.webp) center bottom/100% 100% no-repeat;mix-blend-mode:screen;-webkit-mask:linear-gradient(to bottom,transparent,#000 35%);mask:linear-gradient(to bottom,transparent,#000 35%);opacity:0;transform-origin:50% 100%;animation:smpkbeam 1.1s 1.75s ease-out forwards}
.smith-pkw-leaf{position:absolute;left:var(--x);top:-12%;width:calc(28px*var(--s));opacity:0;filter:drop-shadow(0 0 4px rgba(255,210,90,.7));animation:smpkleaf 2.6s calc(2s + var(--d)) linear infinite}
.smith-smpkw .smith-pkfx-cap{width:340px;aspect-ratio:2150/691;padding:14px 0 0;font-size:21px;background-image:url(${S}fx_win_ribbon.webp)}
.smith-pkw.done .smith-pkw-yr,.smith-pkw.done .smith-pkw-thread{display:none}.smith-pkw.done .smith-pkw-beam{animation:none;opacity:.55}
.smith-pkfail{position:absolute;left:50%;top:44%;width:60%;transform:translate(-50%,-50%) scale(.4);opacity:0;pointer-events:none;animation:smpkfail 1.3s ease-out forwards;z-index:3}
@keyframes smpkyr{to{rotate:300deg}}
@keyframes smpkyri{0%{opacity:0;transform:rotate(var(--a)) translateY(-190px) rotate(calc(-1*var(--a))) scale(.4)}20%{opacity:1;transform:rotate(var(--a)) translateY(-150px) rotate(calc(-1*var(--a))) scale(1)}80%{opacity:1;transform:rotate(var(--a)) translateY(-110px) rotate(calc(-1*var(--a))) scale(.9)}100%{opacity:0;transform:rotate(var(--a)) translateY(0) rotate(calc(-1*var(--a))) scale(.2)}}
@keyframes smpkbeam{0%{opacity:0;transform:translateX(-50%) scaleX(.2)}30%{opacity:1;transform:translateX(-50%) scaleX(1.1)}100%{opacity:.55;transform:translateX(-50%) scaleX(1)}}
@keyframes smpkleaf{0%{opacity:0;transform:translateY(0) rotate(0)}10%{opacity:1}85%{opacity:1}100%{opacity:0;transform:translateY(560px) rotate(var(--r))}}
@keyframes smpkfail{0%{opacity:0;transform:translate(-50%,-50%) scale(.4) rotate(0)}25%{opacity:1}100%{opacity:0;transform:translate(-50%,-50%) scale(1.5) rotate(25deg)}}
.smith-pkw-item>.ism{position:relative;width:100%;height:100%}
.smith-pkfx{border-radius:inherit}
.smith-pkw .smith-pkw-stars{top:52%}.smith-pkw .smith-pkfx-txt{bottom:-18%}   /* ดาวไม่ทับป้าย "ปลุกเสกสำเร็จ" */
/* ดาวปลุกเสกแบบราง (แพ็ก blacksmith_pack 2): star_rail มีช่องว่าง 5 ช่องในตัว · on/nx/max วางทับ · ไม่ใช้ ui_pk_star_* แล้ว */
.smith-pkrail{position:relative;width:min(300px,90%);margin:10px auto 0;aspect-ratio:1846/403;background:url(${S}tt/star_rail.webp) center/100% 100% no-repeat}
.smith-pkrail i{position:absolute;top:50%;width:19%;aspect-ratio:1;transform:translate(-50%,-50%)}
.smith-pkrail i.on{background:url(${S}tt/star_on.webp) center/contain no-repeat;filter:drop-shadow(0 0 3px rgba(255,200,80,.8))}
.smith-pkrail i.nx{background:url(${S}tt/star_next.webp) center/contain no-repeat;animation:smpknx 1.4s ease-in-out infinite}
.smith-pkrail.max i.on{background-image:url(${S}tt/star_max.webp);width:21%}
@keyframes smpknx{50%{opacity:.35}}
.smith-pkw .smith-pkw-stars{display:block;gap:0;width:min(260px,64%);aspect-ratio:1846/403;background:url(${S}tt/star_rail.webp) center/100% 100% no-repeat}
.smith-pkw .smith-pkw-stars i{position:absolute;top:50%;width:19%;aspect-ratio:1;transform:translate(-50%,-50%);background:none;filter:none}
.smith-pkw .smith-pkw-stars i.on,.smith-pkw .smith-pkw-stars i.new{background:url(${S}tt/star_on.webp) center/contain no-repeat;filter:drop-shadow(0 0 3px rgba(255,200,80,.8))}
.smith-pkw .smith-pkw-stars.max i.on,.smith-pkw .smith-pkw-stars.max i.new{background-image:url(${S}tt/star_max.webp);width:21%}
@media (prefers-reduced-motion:reduce){.smith-pkrail i.nx{animation:none}}
.smith-pkw .smith-pkw-stars i.new{animation:smpkslam2 .55s 2.15s cubic-bezier(.2,1.8,.4,1) both}.smith-pkw.done .smith-pkw-stars i.new{animation:none}
@keyframes smpkslam2{0%{transform:translate(-50%,-50%) scale(3);opacity:0;filter:brightness(3)}60%{opacity:1}100%{transform:translate(-50%,-50%) scale(1)}}
`;
