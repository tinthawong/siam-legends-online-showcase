// CSS หน้าศึกชิงเมือง (ui/gsUi.ts) · คลาส/ไอดีขึ้นต้น gsx- ทั้งหมด กันชน CSS ของเกม (client/index.html)
// ภาพศึก /ui/siege/{hud,icons}/*.webp · ปุ่ม 9-slice ชุดเดียวกับดวล 1v1 (/ui/duel/*.webp)
const D = (n: string) => `url(/ui/duel/${n}.webp)`;
const H = (n: string) => `url(/ui/siege/hud/${n}.webp)`;

export const GSX_CSS = `
/* ---------- หน้าต่างล็อบบี้ / ผลศึก ---------- */
#gsx-win,#gsx-res{position:fixed;inset:0;z-index:72;display:none;align-items:center;justify-content:center;background:rgba(10,3,4,.62);font-family:'Sarabun',sans-serif}
#gsx-win.on,#gsx-res.on{display:flex}
#gsx-res{z-index:74}
.gsx-stage{position:relative;flex:none;transform-origin:center center}
.gsx-stage *,#gsx-hud *,#gsx-call *{box-sizing:border-box}
.gsx-stage button,#gsx-hud button,#gsx-call button{margin:0;min-width:0;font-family:'Sarabun',sans-serif;cursor:pointer;letter-spacing:normal;text-transform:none;box-shadow:none}
.gsx-root{position:absolute;inset:0;display:flex;flex-direction:column;overflow:hidden;border-radius:16px;border:3px solid #d4a24a;box-shadow:0 0 0 2px #4a0b0e,0 18px 50px rgba(0,0,0,.6);background:#3a0d0d ${D("bg_lobby")} center/cover no-repeat;color:#fff0c8}
.gsx-root::before{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(20,4,4,.55),rgba(20,4,4,.35) 40%,rgba(20,4,4,.7));pointer-events:none}
.gsx-top{position:relative;z-index:2;flex:none;display:flex;align-items:center;gap:10px;height:60px;padding:0 12px 0 14px;background:linear-gradient(180deg,rgba(150,26,26,.95),rgba(90,14,14,.95));border-bottom:3px solid #d4a24a}
.gsx-top>img{height:46px;width:auto}
.gsx-top h2{margin:0;flex:1;min-width:0;font:600 24px/1.1 'Pridi',serif;color:#ffe9a8;text-shadow:0 2px 0 #4a0b0e;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gsx-top h2 small{display:block;font:700 13px/1.2 'Sarabun',sans-serif;color:#e9d6a8;text-shadow:none}
.gsx-coin{flex:none;display:flex;align-items:center;gap:6px;height:42px;padding:0 12px 0 4px;border-radius:21px;background:rgba(30,8,6,.85);border:1px solid #e8c36a}
.gsx-coin img{width:34px;height:34px;object-fit:contain}
.gsx-coin b{font-size:19px;color:#ffe9a8;line-height:1}
.gsx-coin small{display:block;font-size:11px;font-weight:700;color:#e9d6a8;line-height:1.1}
.gsx-x{flex:none;width:44px;height:44px;padding:0;border:0;background:${D("btn_round")} center/contain no-repeat;color:#fff0c8;font:700 22px/1 'Sarabun',sans-serif;text-shadow:0 1px 2px #4a0b0e;display:flex;align-items:center;justify-content:center}
.gsx-x:active{transform:scale(.94)}
.gsx-tabs{position:relative;z-index:1;flex:none;display:flex;gap:8px;justify-content:center;padding:10px 12px 0}
.gsx-tabs button{height:38px;padding:0 16px;border-radius:19px;border:2px solid #d4a24a;background:rgba(74,11,14,.92);color:#ffe9a8;font-weight:700;font-size:15px;white-space:nowrap}
.gsx-tabs button.on{background:linear-gradient(#ffe9a8,#e2b34a);color:#5a0d0d}
.gsx-body{position:relative;z-index:1;flex:1;min-height:0;overflow-y:auto;padding:12px 14px 16px;display:flex;flex-direction:column;gap:12px}
.gsx-body::-webkit-scrollbar{width:8px}.gsx-body::-webkit-scrollbar-thumb{background:#d4a24a;border-radius:4px}
.gsx-cols{display:grid;grid-template-columns:1fr 1fr;gap:12px;align-items:start}
.gsx-pn{position:relative;display:flex;flex-direction:column;gap:8px;min-width:0;border-radius:14px;border:2px solid #d4a24a;background:rgba(32,8,6,.82);box-shadow:inset 0 0 0 1px #6a1212,0 6px 18px rgba(0,0,0,.4);padding:12px}
.gsx-h{display:flex;align-items:center;gap:8px;font:600 17px/1.2 'Pridi',serif;color:#ffe9a8}
.gsx-h img{width:28px;height:28px;object-fit:contain}
.gsx-sub{font-size:13px;line-height:1.4;color:#e9d6a8}
.gsx-note{font-size:12.5px;line-height:1.4;color:#e9d6a8;font-weight:600}
.gsx-warn{font-size:13px;font-weight:700;color:#ffc9b8}
.gsx-empty{padding:10px 4px;text-align:center;color:#e9d6a8;font-weight:700;font-size:13px}
.gsx-chip{display:inline-flex;align-items:center;gap:6px;height:26px;padding:0 10px;border-radius:13px;font-size:12.5px;font-weight:700;white-space:nowrap;border:1px solid #e8c36a;background:#4a0b0e;color:#ffe9a8}
.gsx-chip.ok{background:#1f5a2e;border-color:#8fd39c;color:#e6ffe9}
.gsx-chip.no{background:#5a1010;border-color:#e87a6a;color:#ffd9cf}
.gsx-red{display:inline-flex;align-items:center;justify-content:center;gap:6px;height:44px;padding:0;background:none;border-style:solid;border-color:transparent;border-width:12px 24px;border-image:${D("btn_red")} 24 53 fill / 12px 24px stretch;color:#fff0c8;font-weight:700;font-size:15px;text-shadow:0 1px 1px #4a0b0e;white-space:nowrap}
.gsx-red:active{border-image-source:${D("btn_red_down")}}
.gsx-gold{display:inline-flex;align-items:center;justify-content:center;height:50px;padding:0;background:none;border-style:solid;border-color:transparent;border-width:14px 30px;border-image:${D("btn_gold_bar")} 50 100 fill / 14px 30px stretch;color:#5a0d0d;font:700 17px/1 'Pridi',serif;text-shadow:0 1px 0 #fff4c8;white-space:nowrap}
.gsx-gold:active{border-image-source:${D("btn_gold_down_bar")}}
.gsx-gold:disabled,.gsx-red:disabled{border-image:${D("btn_off")} 24 53 fill / 12px 24px stretch;border-width:12px 24px;color:#e6e1d4;text-shadow:0 1px 1px #222;cursor:not-allowed}
.gsx-btns{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}
.gsx-btns>button{min-width:150px}

/* ตารางศึก */
.gsx-next{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:10px 12px;border-radius:12px;background:rgba(255,233,168,.1);border:1px solid rgba(232,195,106,.55)}
.gsx-next b{font:600 22px/1 'Pridi',serif;color:#ffe9a8}
.gsx-sched{display:flex;flex-direction:column;gap:4px;margin:0;padding:0;list-style:none}
.gsx-sched li{display:flex;align-items:center;gap:8px;padding:5px 8px;border-radius:8px;background:rgba(255,233,168,.06);font-size:13.5px;font-weight:600}
.gsx-sched li span{flex:1;min-width:0}
.gsx-sched li em{font-style:normal;color:#ffe9a8;font-weight:700;white-space:nowrap}
.gsx-sched li.now{background:rgba(255,224,138,.22);outline:1px solid #ffe08a}
.gsx-sched li.past{opacity:.55}
.gsx-own{display:flex;align-items:center;gap:10px}
.gsx-own img{width:52px;height:52px;object-fit:contain;flex:none}
.gsx-own b{display:block;font:600 19px/1.2 'Pridi',serif;color:#ffe9a8}
.gsx-own small{display:block;font-size:12.5px;color:#e9d6a8;font-weight:600}
.gsx-list{display:flex;flex-direction:column;gap:4px}
.gsx-li{display:flex;align-items:center;gap:8px;padding:5px 8px;border-radius:8px;background:rgba(255,233,168,.07);font-size:13.5px;font-weight:600}
.gsx-li .n{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gsx-li .v{flex:none;color:#ffe9a8;font-weight:700;font-size:12.5px}
.gsx-li.me{outline:2px solid #ffe08a}
.gsx-li.cut{opacity:.55}
.gsx-br{display:flex;gap:10px;overflow-x:auto;padding-bottom:4px}
.gsx-rd{flex:1 0 150px;display:flex;flex-direction:column;gap:6px;justify-content:space-around}
.gsx-rd>h4{margin:0;font-size:13px;font-weight:800;color:#ffe9a8;text-align:center}
.gsx-rd>h4 small{display:block;font-size:11.5px;font-weight:600;color:#e9d6a8}
.gsx-m{display:flex;flex-direction:column;border-radius:8px;border:1px solid rgba(232,195,106,.55);overflow:hidden;background:rgba(20,5,4,.75)}
.gsx-m div{padding:4px 8px;font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#e9d6a8}
.gsx-m div+div{border-top:1px solid rgba(232,195,106,.3)}
.gsx-m div.w{color:#fff6dc;font-weight:800;background:linear-gradient(90deg,rgba(226,179,74,.45),rgba(226,179,74,.08))}
.gsx-m div.l{opacity:.5;text-decoration:line-through}
.gsx-m div.e{opacity:.5;font-style:italic}
.gsx-m.me{border-color:#ffe08a;box-shadow:0 0 8px rgba(255,214,110,.5)}
.gsx-champ{text-align:center;font:600 15px/1.3 'Pridi',serif;color:#ffe08a}
.gsx-vs{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:8px}
.gsx-vs .s{padding:8px;border-radius:10px;text-align:center;font-weight:800;font-size:15px;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.gsx-vs .s small{display:block;font-size:11.5px;font-weight:700;opacity:.85}
.gsx-vs .s.red{background:linear-gradient(#a8201f,#6a0f10);border:1px solid #ff9d8a}
.gsx-vs .s.blue{background:linear-gradient(#2a5fb8,#122f6a);border:1px solid #9dc8ff}
.gsx-vs .s.win{box-shadow:0 0 0 2px #ffe08a,0 0 14px rgba(255,214,110,.7)}
.gsx-vs .v{font:600 22px/1 'Pridi',serif;color:#ffe9a8}
.gsx-my{border-color:#ffe08a;background:rgba(90,24,10,.88)}

/* ลงชื่อ */
.gsx-pick{display:flex;flex-direction:column;gap:4px;max-height:none}
.gsx-mem{display:flex;align-items:center;gap:8px;padding:5px 8px;border-radius:8px;background:rgba(255,233,168,.07);font-size:13.5px;font-weight:600}
.gsx-mem.dis{opacity:.45}
.gsx-mem .dot{flex:none;width:9px;height:9px;border-radius:50%;background:#7a6a5a}
.gsx-mem .dot.on{background:#5fe07a;box-shadow:0 0 6px #5fe07a}
.gsx-mem .n{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gsx-mem .n small{display:block;font-size:11.5px;color:#e9d6a8;font-weight:600}
.gsx-mem button{flex:none;height:30px;padding:0 10px;border-radius:15px;border:1px solid #d4a24a;background:rgba(74,11,14,.9);color:#ffe9a8;font-weight:700;font-size:12.5px}
.gsx-mem button.on{background:linear-gradient(#ffe9a8,#e2b34a);color:#5a0d0d}
.gsx-mem button.sub.on{background:linear-gradient(#bfe3ff,#5d9be0);color:#0d2a5a}
.gsx-mem button:disabled{opacity:.4;cursor:not-allowed}
.gsx-cnt{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.gsx-rules{margin:0;padding-left:18px;font-size:12.5px;line-height:1.5;color:#e9d6a8;font-weight:600}

/* ร้าน */
.gsx-shop{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.gsx-it{display:flex;align-items:center;gap:10px;padding:8px;border-radius:12px;border:1px solid rgba(232,195,106,.55);background:rgba(32,8,6,.82)}
.gsx-it.soon{opacity:.6}
.gsx-it>img{flex:none;width:52px;height:52px;object-fit:contain;border-radius:10px;background:rgba(255,233,168,.08)}
.gsx-it .t{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.gsx-it .t b{font-size:14px;line-height:1.25;color:#fff0c8}
.gsx-it .t small{font-size:12px;font-weight:700;color:#e9d6a8}
.gsx-it .t .p{display:flex;align-items:center;gap:4px;font-size:15px;font-weight:800;color:#ffe9a8}
.gsx-it .t .p img{width:20px;height:20px;object-fit:contain}
.gsx-it .gsx-red{flex:none;min-width:96px;height:40px;font-size:14px;border-width:10px 20px;border-image-width:10px 20px}

/* เจ้าเมือง */
.gsx-perks{margin:0;padding:0;list-style:none;display:flex;flex-direction:column;gap:6px}
.gsx-perks li{display:flex;align-items:center;gap:10px;padding:7px 10px;border-radius:10px;background:rgba(255,233,168,.08);border:1px solid rgba(232,195,106,.4);font-size:14px;font-weight:700}
.gsx-perks li img{width:30px;height:30px;object-fit:contain;flex:none}

/* มือถือแนวตั้ง / แนวนอน */
.gsx-L-mob .gsx-top{height:54px;gap:6px;padding:0 8px}.gsx-L-mob .gsx-top>img{height:38px}.gsx-L-mob .gsx-top h2{font-size:18px}.gsx-L-mob .gsx-top h2 small{font-size:11px}
.gsx-L-mob .gsx-coin{height:36px;padding-right:8px}.gsx-L-mob .gsx-coin img{width:26px;height:26px}.gsx-L-mob .gsx-coin b{font-size:15px}.gsx-L-mob .gsx-coin small{font-size:9.5px}
.gsx-L-mob .gsx-x{width:38px;height:38px}
.gsx-L-mob .gsx-tabs{gap:5px;padding:8px 6px 0;flex-wrap:wrap}
.gsx-L-mob .gsx-tabs button{height:34px;padding:0 10px;font-size:13px}
.gsx-L-mob .gsx-body{padding:10px}
.gsx-L-mob .gsx-cols,.gsx-L-mob .gsx-shop{grid-template-columns:1fr}
.gsx-L-mob .gsx-rd{flex-basis:120px}
.gsx-L-land .gsx-top{height:46px}.gsx-L-land .gsx-top>img{height:34px}.gsx-L-land .gsx-top h2{font-size:18px}.gsx-L-land .gsx-top h2 small{font-size:11px}
.gsx-L-land .gsx-coin{height:34px}.gsx-L-land .gsx-coin img{width:26px;height:26px}.gsx-L-land .gsx-x{width:36px;height:36px}
.gsx-L-land .gsx-tabs{padding-top:6px}.gsx-L-land .gsx-tabs button{height:30px;font-size:13px}
.gsx-L-land .gsx-body{padding:8px 10px}

/* ---------- เรียกเข้าสนาม ---------- */
#gsx-call{position:fixed;left:50%;top:calc(14% + env(safe-area-inset-top));transform:translateX(-50%);z-index:76;width:min(360px,calc(100vw - 24px));display:none;flex-direction:column;border-radius:12px;border:3px solid #d4a24a;background:#f6ecd2;box-shadow:0 0 0 2px #5a0d0d,0 14px 40px rgba(0,0,0,.55);font-family:'Sarabun',sans-serif;color:#3a1f14;overflow:hidden}
#gsx-call.on{display:flex;animation:gsx-drop .28s ease-out}
@keyframes gsx-drop{from{transform:translate(-50%,-30px);opacity:0}}
#gsx-call .hd{display:flex;align-items:center;gap:8px;height:44px;padding:0 6px 0 12px;background:linear-gradient(#a8201f,#7a1418);border-bottom:3px solid #e2b34a;color:#ffe9a8;font:600 18px 'Pridi',serif}
#gsx-call .hd img{height:32px}
#gsx-call .hd span{flex:1}
#gsx-call .hd button{width:32px;height:32px;padding:0;border:0;background:none;color:#ffe9a8;font-size:20px;font-weight:700}
#gsx-call .bd{padding:12px;text-align:center;font-weight:700;font-size:15px;line-height:1.4}
#gsx-call .bd b{color:#7a1418}
#gsx-call .bd small{display:block;font-size:13px;color:#5a2a14}
#gsx-call .bt{display:flex;justify-content:center;padding:0 12px 12px}
#gsx-call .bt .gsx-gold{min-width:200px}

/* ---------- ในสนาม: ซ่อน HUD ปกติที่ทับตำแหน่ง HUD ศึก (แผนที่ย่อปกติ เมนูเหรียญ แถบสถานะบน เควส) ---------- */
body.gsx-on #minimap-wrap,body.gsx-on #coin-menu,body.gsx-on #cm-panel,body.gsx-on #status-bar,body.gsx-on #h2-quest,body.gsx-on #quest-guide,body.gsx-on #gm-ann-box,body.gsx-on #tower-hud,body.gsx-on #lvup{display:none!important}

/* ---------- HUD ศึก ---------- */
#gsx-hud{position:fixed;inset:0;z-index:40;pointer-events:none;display:none;font-family:'Sarabun',sans-serif;--gsx-top:4px}
#gsx-hud.on{display:block}
#gsx-hud [hidden]{display:none!important}
.gsx-sb{position:absolute;left:50%;top:calc(var(--gsx-top) + env(safe-area-inset-top));transform:translateX(-50%);width:min(560px,44vw);aspect-ratio:1589/300;background:${H("hud_scoreboard")} center/100% 100% no-repeat;container-type:inline-size}
.gsx-sb .nm{position:absolute;top:56.7%;transform:translateY(-50%);display:flex;align-items:center;justify-content:center;height:22%;font:700 3.4cqw/1 'Sarabun',sans-serif;color:#fff6dc;text-shadow:0 .3cqw 0 #000,0 0 .8cqw #000;white-space:nowrap;overflow:hidden}
.gsx-sb .nm.red{left:12.5%;width:25.6%}
.gsx-sb .nm.blue{left:61.9%;width:25.5%}
.gsx-sb .nm.me{color:#ffe08a}
.gsx-sb .tm{position:absolute;left:50%;top:57%;transform:translate(-50%,-50%);font:600 3.6cqw/1 'Pridi',serif;color:#ffe9a8;text-shadow:0 .3cqw 0 #2a0505,0 0 1cqw #000;white-space:nowrap}
.gsx-sb .tm.low{color:#ff8a6a}
.gsx-sb .k{position:absolute;top:84%;transform:translateY(-50%);font:800 2.5cqw/1 'Sarabun',sans-serif;color:#ffe9a8;text-shadow:0 0 .6cqw #000,0 .2cqw 0 #000;white-space:nowrap}
.gsx-sb .k.red{left:25.3%;transform:translate(-50%,-50%)}.gsx-sb .k.blue{left:74.7%;transform:translate(-50%,-50%)}
.gsx-bars{position:absolute;left:50%;transform:translateX(-50%);top:calc(var(--gsx-top) + env(safe-area-inset-top) + min(560px,44vw) * 300 / 1589 + 2px);display:flex;gap:6px}
.gsx-bar{position:relative;width:min(240px,19vw);aspect-ratio:845/157;container-type:inline-size}
.gsx-bar>img.f{position:absolute;inset:0;width:100%;height:100%}
.gsx-bar .ic{position:absolute;left:8.4%;top:50%;width:11%;height:auto;transform:translate(-50%,-50%);object-fit:contain;z-index:2}
.gsx-bar .fl,.gsx-bar .sh{position:absolute;left:15.4%;top:22.9%;height:71.4%;background-repeat:no-repeat;background-position:left center;background-size:79cqw 100%;transition:width .25s ease-out;z-index:1}
.gsx-bar .fl.blue{background-image:${H("hud_fill_blue")}}.gsx-bar .fl.gold{background-image:${H("hud_fill_gold")}}
.gsx-bar .sh{background-image:${H("hud_fill_red")};opacity:.85;height:30%;top:22.9%;z-index:2}
.gsx-bar .tx{position:absolute;left:15.4%;width:79%;top:22.9%;height:71.4%;display:flex;align-items:center;justify-content:center;gap:2cqw;z-index:3;font:800 7.2cqw/1 'Sarabun',sans-serif;color:#fff6dc;text-shadow:0 .5cqw 0 #000,0 0 1.2cqw #000;white-space:nowrap}
.gsx-bar .tx small{font-size:6cqw;font-weight:700;color:#ffe9a8}
.gsx-forts{position:absolute;right:calc(8px + env(safe-area-inset-right));top:calc(var(--gsx-top) + env(safe-area-inset-top));display:flex;gap:6px}
.gsx-fort{position:relative;width:74px;display:flex;flex-direction:column;align-items:center}
.gsx-fort img{width:100%;aspect-ratio:269/289;height:auto}
.gsx-fort b{margin-top:-6px;padding:1px 8px;border-radius:9px;background:rgba(30,8,6,.85);border:1px solid #e8c36a;color:#ffe9a8;font-size:12px;font-weight:800;white-space:nowrap}
.gsx-fort .pg{position:absolute;left:10%;right:10%;top:62%;height:8px;border-radius:4px;background:rgba(0,0,0,.7);border:1px solid #fff;overflow:hidden;display:none}
.gsx-fort .pg i{position:absolute;left:0;top:0;bottom:0}
.gsx-fort .pg.red i{background:#ff5a4a}.gsx-fort .pg.blue i{background:#4aa0ff}
.gsx-fort.cap .pg{display:block}
.gsx-fort.cap img{animation:gsx-blink .8s ease-in-out infinite}
@keyframes gsx-blink{50%{filter:brightness(1.35)}}
.gsx-feed{position:absolute;right:calc(8px + env(safe-area-inset-right));top:calc(var(--gsx-top) + env(safe-area-inset-top) + 110px);width:min(320px,40vw);display:flex;flex-direction:column;align-items:flex-end;gap:3px}
.gsx-feed div{max-width:100%;padding:3px 10px;border-radius:8px;background:rgba(20,5,4,.72);border-right:3px solid #e8c36a;color:#fff0c8;font-size:13px;font-weight:700;line-height:1.3;text-shadow:0 1px 1px #000;animation:gsx-in .25s ease-out}
.gsx-feed div.red{border-color:#ff6a5a;color:#ffd0c8}.gsx-feed div.blue{border-color:#5aa8ff;color:#d0e6ff}
.gsx-feed div.out{transition:opacity .4s;opacity:0}
@keyframes gsx-in{from{transform:translateX(20px);opacity:0}}
.gsx-mm{position:absolute;left:calc(8px + env(safe-area-inset-left));top:calc(var(--gsx-mmt,var(--gsx-top)) + env(safe-area-inset-top));width:min(200px,17vw);aspect-ratio:410/388}
.gsx-mm>img{position:absolute;inset:0;width:100%;height:100%}
.gsx-mm canvas{position:absolute;left:13.4%;top:13.4%;width:72.9%;height:86.1%}
.gsx-wait{position:absolute;left:50%;top:34%;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;gap:4px;padding:10px 26px;border-radius:14px;background:rgba(30,8,6,.82);border:2px solid #e8c36a;white-space:nowrap}
.gsx-wait b{font:600 26px/1.2 'Pridi',serif;color:#ffe9a8;text-shadow:0 2px 0 #4a0b0e}
.gsx-wait span{font:600 34px/1 'Pridi',serif;color:#fff6dc}
.gsx-wait small{font-size:13px;font-weight:700;color:#e9d6a8}
.gsx-dead{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle,rgba(20,4,4,.35),rgba(10,2,2,.7));pointer-events:auto}
.gsx-dead .bx{display:flex;flex-direction:column;align-items:center;gap:10px;padding:16px 22px;border-radius:16px;border:3px solid #d4a24a;background:rgba(32,8,6,.9);box-shadow:0 0 0 2px #4a0b0e;max-width:calc(100vw - 24px)}
.gsx-dead .bx>img{width:64px;height:auto}
.gsx-dead .bx b{font:600 22px/1.2 'Pridi',serif;color:#ffe9a8}
.gsx-dead .bx .s{font:600 40px/1 'Pridi',serif;color:#fff6dc}
.gsx-dead .bx small{font-size:13px;font-weight:700;color:#e9d6a8;text-align:center}
.gsx-dead .bt{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}
.gsx-dead .bt button{min-width:112px}
.gsx-dead .bt button.on{filter:brightness(1.25);outline:2px solid #ffe08a;outline-offset:2px;border-radius:6px}

/* มือถือแนวตั้ง: สกอร์เต็มกว้าง แถบซ้ายเรียงลง ป้อมขวา แผนที่ย่อซ้ายล่างเหนือจอยสติก ฟีดใต้แถบ */
#gsx-hud.gsx-mob .gsx-sb{width:min(calc(100vw - 8px),520px)}
#gsx-hud.gsx-mob .gsx-bars{left:calc(6px + env(safe-area-inset-left));transform:none;top:calc(var(--gsx-top) + env(safe-area-inset-top) + min(calc(100vw - 8px),520px) * 300 / 1589 + 4px);flex-direction:column;gap:3px}
#gsx-hud.gsx-mob .gsx-bar{width:min(46vw,210px)}
#gsx-hud.gsx-mob .gsx-forts{top:calc(var(--gsx-top) + env(safe-area-inset-top) + min(calc(100vw - 8px),520px) * 300 / 1589 + 4px)}
#gsx-hud.gsx-mob .gsx-fort{width:58px}
#gsx-hud.gsx-mob .gsx-fort b{font-size:11px}
#gsx-hud.gsx-mob .gsx-feed{left:calc(6px + env(safe-area-inset-left));right:auto;align-items:flex-start;top:calc(var(--gsx-top) + env(safe-area-inset-top) + min(calc(100vw - 8px),520px) * 300 / 1589 + 3 * min(46vw,210px) * 157 / 845 + 14px);width:min(70vw,300px)}
#gsx-hud.gsx-mob .gsx-feed div{border-right:0;border-left:3px solid #e8c36a;font-size:12px}
#gsx-hud.gsx-mob .gsx-feed div.red{border-left-color:#ff6a5a}#gsx-hud.gsx-mob .gsx-feed div.blue{border-left-color:#5aa8ff}
#gsx-hud.gsx-mob .gsx-mm{top:auto;bottom:var(--gsx-mmb,170px);width:min(36vw,150px)}
/* มือถือแนวนอน: ย่อทุกอย่าง */
#gsx-hud.gsx-land .gsx-sb{width:min(400px,44vw)}
#gsx-hud.gsx-land .gsx-bars{top:calc(var(--gsx-top) + env(safe-area-inset-top) + min(400px,44vw) * 300 / 1589 + 2px);gap:4px}
#gsx-hud.gsx-land .gsx-bar{width:min(150px,16vw)}
#gsx-hud.gsx-land .gsx-mm{width:min(140px,17vw)}
#gsx-hud.gsx-land .gsx-fort{width:50px}
#gsx-hud.gsx-land .gsx-fort b{font-size:10.5px}
#gsx-hud.gsx-land .gsx-feed{top:calc(var(--gsx-top) + env(safe-area-inset-top) + 76px);width:min(260px,32vw)}
#gsx-hud.gsx-land .gsx-feed div{font-size:11.5px}
#gsx-hud.gsx-land .gsx-wait b{font-size:20px}#gsx-hud.gsx-land .gsx-wait span{font-size:26px}

/* ---------- ผลศึก ---------- */
.gsx-rs{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;gap:8px;padding:12px 14px 14px;border-radius:16px;border:3px solid #d4a24a;box-shadow:0 0 0 2px #4a0b0e,0 18px 50px rgba(0,0,0,.6);background:radial-gradient(circle at 50% 22%,rgba(120,26,18,.95),rgba(36,8,6,.97) 70%);color:#fff0c8;overflow:hidden}
.gsx-rs .gsx-x{position:absolute;right:10px;top:10px;z-index:3}
.gsx-emb{position:relative;flex:none;width:340px;aspect-ratio:847/796}
.gsx-emb>img{position:absolute;inset:0;width:100%;height:100%;animation:gsx-slam .55s cubic-bezier(.3,1.5,.5,1) both}
.gsx-emb.lose>img{filter:saturate(.75)}
@keyframes gsx-slam{from{transform:scale(2);opacity:0}}
.gsx-emb .wd{position:absolute;left:17%;right:17%;top:58%;transform:translateY(-50%);text-align:center;font:600 27px/1.1 'Pridi',serif;color:#fff6dc;text-shadow:0 3px 0 #4a0b0e,0 0 10px rgba(0,0,0,.6);white-space:nowrap;animation:gsx-slam .55s .15s cubic-bezier(.3,1.5,.5,1) both}
.gsx-rsn{font-size:13.5px;font-weight:700;color:#e9d6a8;text-align:center}
.gsx-rsn b{color:#ffe08a}
.gsx-tbl{flex:1;min-height:0;width:100%;overflow-y:auto;border-radius:10px;border:1px solid rgba(232,195,106,.55);background:rgba(20,5,4,.6)}
.gsx-tbl table{width:100%;border-collapse:collapse;font-size:13px}
.gsx-tbl th{position:sticky;top:0;background:#5a1010;color:#ffe9a8;font-weight:800;padding:5px 4px;font-size:12px;white-space:nowrap}
.gsx-tbl td{padding:4px;text-align:center;border-top:1px solid rgba(232,195,106,.2);font-weight:700;white-space:nowrap}
.gsx-tbl td.nm{text-align:left;max-width:140px;overflow:hidden;text-overflow:ellipsis}
.gsx-tbl tr.red td.nm{color:#ff9d8a}.gsx-tbl tr.blue td.nm{color:#9dc8ff}
.gsx-tbl tr.mvp{background:rgba(255,224,138,.16)}
.gsx-tbl .mv{display:inline-block;padding:0 5px;border-radius:6px;background:linear-gradient(#ffe9a8,#e2b34a);color:#5a0d0d;font-size:10.5px;font-weight:800;margin-right:4px}
.gsx-tbl td img{width:16px;height:16px;vertical-align:-3px;margin-right:2px}
.gsx-bk{font-size:12px;font-weight:700;color:#e9d6a8;text-align:center}
.gsx-rs.land{display:grid;grid-template-columns:300px minmax(0,1fr);grid-template-rows:auto auto minmax(0,1fr) auto;gap:4px 14px;align-items:stretch;padding-right:58px}
.gsx-rs.land .gsx-emb{grid-row:1/5;width:300px;align-self:center}
.gsx-rs.land .gsx-tbl{grid-column:2;height:100%}
`;
