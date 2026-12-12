// CSS หน้าจอดวล 1v1 (ui/rdUi.ts) · คลาส/ไอดีขึ้นต้น rdx- ทั้งหมด กันชน CSS ของเกม (client/index.html)
const U = "/ui/duel/";
const I = (n: string) => `url(${U}${n}.webp)`;

export const RDX_CSS = `
/* ---------- พื้นฐาน ---------- */
#rdx-win,#rdx-res{position:fixed;inset:0;z-index:72;display:none;align-items:center;justify-content:center;background:rgba(10,3,4,.62);font-family:'Sarabun',sans-serif}
#rdx-win.on,#rdx-res.on{display:flex}
#rdx-res{z-index:74}
.rdx-stage{position:relative;flex:none;transform-origin:center center}
.rdx-stage *,#rdx-inv *,#rdx-hud *,#rdx-vs *,#rdx-ban *,#rdx-mini *{box-sizing:border-box}
.rdx-stage button,#rdx-inv button,#rdx-mini{margin:0;min-width:0;font-family:'Sarabun',sans-serif;cursor:pointer;letter-spacing:normal;text-transform:none;box-shadow:none}
.rdx-t{font-family:'Pridi',serif;font-weight:600}
.rdx-root{position:absolute;inset:0;display:flex;flex-direction:column;overflow:hidden;border-radius:16px;border:3px solid #d4a24a;box-shadow:0 0 0 2px #4a0b0e,0 18px 50px rgba(0,0,0,.6);background:#3a0d0d ${I("bg_lobby")} center/cover no-repeat;color:#fff0c8}
.rdx-root::before{content:"";position:absolute;inset:0;background:linear-gradient(180deg,rgba(20,4,4,.35),rgba(20,4,4,.15) 40%,rgba(20,4,4,.55));pointer-events:none}
.rdx-top{position:relative;z-index:2;flex:none;display:flex;align-items:center;gap:10px;height:60px;padding:0 12px 0 16px;background:linear-gradient(180deg,rgba(150,26,26,.95),rgba(90,14,14,.95));border-bottom:3px solid #d4a24a}
.rdx-top img{height:44px;width:auto}
.rdx-top h2{margin:0;font:600 26px/1 'Pridi',serif;color:#ffe9a8;text-shadow:0 2px 0 #4a0b0e;white-space:nowrap}
.rdx-top .rdx-sp{flex:1}
.rdx-x{flex:none;width:44px;height:44px;padding:0;border:0;background:${I("btn_round")} center/contain no-repeat;color:#fff0c8;font:700 22px/1 'Sarabun',sans-serif;text-shadow:0 1px 2px #4a0b0e;display:flex;align-items:center;justify-content:center}
.rdx-x:active{transform:scale(.94)}
.rdx-back{flex:none;height:36px;padding:0 14px;border-radius:18px;border:2px solid #e8c36a;background:#4a0b0e;color:#ffe9a8;font-weight:700;font-size:14px;white-space:nowrap}
.rdx-body{position:relative;z-index:1;flex:1;min-height:0;display:flex;gap:16px;padding:16px}
.rdx-pn{position:relative;display:flex;flex-direction:column;min-width:0;border-radius:14px;border:2px solid #d4a24a;background:rgba(32,8,6,.8);box-shadow:inset 0 0 0 1px #6a1212,0 6px 18px rgba(0,0,0,.45);padding:14px}
.rdx-h{font:600 18px/1.2 'Pridi',serif;color:#ffe9a8;text-align:center}
.rdx-sub{font-size:13px;line-height:1.35;color:#e9d6a8;text-align:center}
.rdx-chip{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 12px;border-radius:14px;font-size:13px;font-weight:700;white-space:nowrap;border:1px solid #e8c36a;background:#4a0b0e;color:#ffe9a8}
.rdx-chip.ok{background:#1f5a2e;border-color:#8fd39c;color:#e6ffe9}
.rdx-chip.no{background:#5a1010;border-color:#e87a6a;color:#ffd9cf}

/* ---------- ปุ่ม (9-slice) ---------- */
.rdx-gold{position:relative;display:flex;align-items:center;justify-content:center;height:72px;padding:0;background:none;border-style:solid;border-color:transparent;border-width:20px 40px;border-image:${I("btn_gold_bar")} 50 100 fill / 20px 40px stretch;color:#5a0d0d;font:700 22px/1 'Pridi',serif;text-shadow:0 1px 0 #fff4c8;white-space:nowrap}
.rdx-gold::before{content:"";position:absolute;left:50%;top:-38px;width:62px;height:30px;transform:translateX(-50%);background:${I("btn_spire")} center/contain no-repeat;pointer-events:none}
.rdx-gold::after{content:"";position:absolute;left:50%;bottom:-27px;width:44px;height:13px;transform:translateX(-50%);background:${I("btn_lotus")} center/contain no-repeat;pointer-events:none}
.rdx-gold:active{border-image-source:${I("btn_gold_down_bar")}}
.rdx-gold:disabled,.rdx-red:disabled{border-image:${I("btn_off")} 24 53 fill / 14px 30px stretch;border-width:14px 30px;color:#e6e1d4;text-shadow:0 1px 1px #222;cursor:not-allowed}
.rdx-gold:disabled::before,.rdx-gold:disabled::after{display:none}
.rdx-red{display:flex;align-items:center;justify-content:center;gap:6px;height:46px;padding:0;background:none;border-style:solid;border-color:transparent;border-width:12px 26px;border-image:${I("btn_red")} 24 53 fill / 12px 26px stretch;color:#fff0c8;font-weight:700;font-size:16px;text-shadow:0 1px 1px #4a0b0e;white-space:nowrap}
.rdx-red:active{border-image-source:${I("btn_red_down")}}
.rdx-rbtn{width:46px;height:46px;padding:0;border:0;background:${I("btn_round")} center/contain no-repeat;color:#fff0c8;font:800 22px/1 'Sarabun',sans-serif;text-shadow:0 1px 2px #4a0b0e}

/* ---------- ล็อบบี้ ---------- */
.rdx-prof{width:300px;flex:none;align-items:center;gap:8px}
.rdx-fr{position:relative;flex:none;width:170px}
.rdx-fr>img.f{position:relative;display:block;width:100%;height:auto;z-index:1;pointer-events:none}
.rdx-por{position:absolute;border-radius:50%;overflow:hidden;background:radial-gradient(circle at 50% 40%,#9a2a1f,#3a0a08)}
.rdx-por img{width:100%;height:100%;object-fit:cover;object-position:50% 12%;image-rendering:pixelated}
.rdx-nm{font:600 24px/1.15 'Pridi',serif;color:#fff0c8;text-align:center;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rdx-rk{display:flex;align-items:center;justify-content:center;gap:8px}
.rdx-rk img{width:44px;height:44px;object-fit:contain}
.rdx-rk b{font:600 20px/1.1 'Pridi',serif;color:#ffe9a8}
.rdx-rk small{display:block;font-size:13px;color:#e9d6a8;font-weight:600}
.rdx-wl{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;width:100%}
.rdx-wl div{display:flex;flex-direction:column;align-items:center;padding:6px 2px;border-radius:9px;background:rgba(255,233,168,.1);border:1px solid rgba(232,195,106,.5)}
.rdx-wl b{font-size:20px;line-height:1.1}
.rdx-wl small{font-size:12px;color:#e9d6a8;font-weight:600}
.rdx-wl .w b{color:#9df0a8}.rdx-wl .l b{color:#ff9d8a}.rdx-wl .d b{color:#ffe9a8}
.rdx-stk{display:flex;align-items:center;gap:8px;width:100%;padding:6px 10px;border-radius:10px;background:rgba(255,233,168,.1);border:1px solid rgba(232,195,106,.5);font-size:14px;font-weight:700}
.rdx-stk img{width:30px;height:30px;object-fit:contain}
.rdx-stk span{margin-left:auto;font-size:12px;color:#e9d6a8;font-weight:600}
.rdx-mid{flex:1;align-items:center;justify-content:center;gap:10px;background:rgba(32,8,6,.55)}
.rdx-ico{width:170px;height:auto;filter:drop-shadow(0 6px 14px rgba(0,0,0,.6))}
.rdx-hours{display:flex;flex-direction:column;align-items:center;gap:6px}
.rdx-left{font-size:15px;font-weight:700;color:#fff0c8}
.rdx-left b{color:#ffe9a8;font-size:20px}
.rdx-go{width:340px;max-width:100%;margin-top:22px}
.rdx-why{min-height:18px;font-size:13px;font-weight:700;color:#ffc9b8;text-align:center;margin-top:12px}
.rdx-row3{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;width:100%;max-width:540px}
.rdx-row3 .rdx-red{font-size:15px}
.rdx-season{width:300px;flex:none;gap:10px}
.rdx-prog{display:flex;align-items:center;gap:6px}
.rdx-prog img{width:34px;height:34px;object-fit:contain;flex:none}
.rdx-bar{position:relative;flex:1;height:14px;border-radius:7px;background:#2a0606;border:1px solid #d4a24a;overflow:hidden}
.rdx-bar i{position:absolute;left:0;top:0;bottom:0;background:linear-gradient(90deg,#c98a2a,#ffe08a);border-radius:7px}
.rdx-chests{display:grid;grid-template-columns:repeat(5,1fr);gap:4px}
.rdx-ch{display:flex;flex-direction:column;align-items:center;gap:2px;padding:4px 0 3px;border-radius:9px;border:1px solid rgba(232,195,106,.35);background:rgba(255,233,168,.06);opacity:.62}
.rdx-ch img{width:100%;height:40px;object-fit:contain}
.rdx-ch small{font-size:11px;font-weight:700;color:#e9d6a8;white-space:nowrap}
.rdx-ch.on{opacity:1;border-color:#ffe08a;background:rgba(255,224,138,.22);box-shadow:0 0 12px rgba(255,214,110,.55)}
.rdx-tok{display:flex;align-items:center;gap:10px;padding:8px 10px;border-radius:10px;background:rgba(255,233,168,.1);border:1px solid rgba(232,195,106,.5)}
.rdx-tok img{width:40px;height:40px;object-fit:contain}
.rdx-tok b{font-size:22px;color:#ffe9a8}
.rdx-tok small{display:block;font-size:12px;color:#e9d6a8;font-weight:600}
.rdx-rules{font-size:12px;line-height:1.45;color:#e9d6a8;margin:0;padding-left:16px}

/* มือถือแนวตั้ง (390×844): เรียงบนลงล่าง */
.rdx-L-mob .rdx-top{height:54px}.rdx-L-mob .rdx-top h2{font-size:22px}.rdx-L-mob .rdx-top img{height:38px}
.rdx-L-mob .rdx-body{flex-direction:column;gap:10px;padding:10px;overflow-y:auto}
.rdx-L-mob .rdx-prof{width:auto;flex-direction:row;flex-wrap:wrap;align-items:center;justify-content:flex-start;gap:6px 10px;padding:10px}
.rdx-L-mob .rdx-fr{width:88px}
.rdx-L-mob .rdx-pinfo{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px;align-items:flex-start}
.rdx-L-mob .rdx-nm{font-size:20px;text-align:left}
.rdx-L-mob .rdx-rk{justify-content:flex-start}
.rdx-L-mob .rdx-rk img{width:36px;height:36px}.rdx-L-mob .rdx-rk b{font-size:17px}
.rdx-L-mob .rdx-wl b{font-size:17px}
.rdx-L-mob .rdx-mid{flex:none;padding:10px;gap:6px}
.rdx-L-mob .rdx-ico{width:74px}
.rdx-L-mob .rdx-go{width:300px;height:60px;font-size:20px;margin-top:16px}
.rdx-L-mob .rdx-row3 .rdx-red{font-size:13px;border-width:10px 16px;border-image-width:10px 16px;height:40px}
.rdx-L-mob .rdx-row3{gap:6px}
.rdx-L-mob .rdx-why{margin-top:10px;min-height:0}
.rdx-L-mob .rdx-wl b{font-size:16px}.rdx-L-mob .rdx-wl div{padding:3px 2px}
.rdx-L-mob .rdx-stk{padding:3px 10px}.rdx-L-mob .rdx-stk img{width:24px;height:24px}
.rdx-L-mob .rdx-ch img{height:32px}
.rdx-L-mob .rdx-tok{padding:4px 10px}.rdx-L-mob .rdx-tok img{width:32px;height:32px}
.rdx-L-mob .rdx-season .rdx-hint{display:none}
.rdx-L-mob .rdx-season{width:auto;flex:none;padding:10px;gap:8px}
.rdx-L-mob .rdx-rules{display:none}
/* มือถือแนวนอน (844×390): 3 คอลัมน์แบบย่อ */
.rdx-L-land .rdx-top{height:46px}.rdx-L-land .rdx-top h2{font-size:20px}.rdx-L-land .rdx-top img{height:34px}.rdx-L-land .rdx-x{width:38px;height:38px}
.rdx-L-land .rdx-body{gap:8px;padding:8px}
.rdx-L-land .rdx-pn{padding:8px}
.rdx-L-land .rdx-prof{width:230px;gap:4px}
.rdx-L-land .rdx-fr{width:84px}
.rdx-L-land .rdx-nm{font-size:18px}
.rdx-L-land .rdx-rk img{width:30px;height:30px}.rdx-L-land .rdx-rk b{font-size:16px}.rdx-L-land .rdx-rk small{font-size:11px}
.rdx-L-land .rdx-wl b{font-size:15px}.rdx-L-land .rdx-wl div{padding:2px}
.rdx-L-land .rdx-stk{padding:3px 8px;font-size:12px}.rdx-L-land .rdx-stk img{width:22px;height:22px}
.rdx-L-land .rdx-mid{gap:4px;padding-top:6px;padding-bottom:6px}
.rdx-L-land .rdx-left{font-size:13px}.rdx-L-land .rdx-left b{font-size:16px}
.rdx-L-land .rdx-chip{height:24px;font-size:12px}
.rdx-L-land .rdx-row3{gap:6px}
.rdx-L-land .rdx-season .rdx-hint{display:none}
.rdx-L-land .rdx-ico{width:58px}
.rdx-L-land .rdx-hours .rdx-sub{font-size:12px}
.rdx-L-land .rdx-go{width:270px;height:54px;font-size:18px;margin-top:14px;border-width:16px 34px;border-image-width:16px 34px}
.rdx-L-land .rdx-why{margin-top:6px;font-size:11.5px;min-height:0}
.rdx-L-land .rdx-row3 .rdx-red{font-size:12.5px;height:36px;border-width:9px 16px;border-image-width:9px 16px}
.rdx-L-land .rdx-season{width:250px;gap:6px}
.rdx-L-land .rdx-h{font-size:15px}
.rdx-L-land .rdx-ch img{height:28px}
.rdx-L-land .rdx-tok{padding:4px 8px}.rdx-L-land .rdx-tok img{width:30px;height:30px}.rdx-L-land .rdx-tok b{font-size:18px}
.rdx-L-land .rdx-rules{display:none}

/* ---------- หาคู่ (ซ้อนบนล็อบบี้) ---------- */
.rdx-mt{position:absolute;inset:0;z-index:5;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;background:rgba(14,3,3,.9)}
.rdx-spin{position:relative;width:260px;height:260px;flex:none}
.rdx-spin img{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%)}
.rdx-spin .r{width:100%;animation:rdx-rot 9s linear infinite}
.rdx-spin .d{width:66%;animation:rdx-rotr 2.2s linear infinite}
.rdx-spin .c{width:46%;animation:rdx-pulse 1.2s ease-in-out infinite}
@keyframes rdx-rot{to{transform:translate(-50%,-50%) rotate(360deg)}}
@keyframes rdx-rotr{to{transform:translate(-50%,-50%) rotate(-360deg)}}
@keyframes rdx-pulse{0%,100%{transform:translate(-50%,-50%) scale(.94)}50%{transform:translate(-50%,-50%) scale(1.06)}}
.rdx-mt .tm{display:flex;align-items:center;gap:8px;font:600 34px/1 'Pridi',serif;color:#ffe9a8;text-shadow:0 2px 0 #4a0b0e}
.rdx-mt .tm img{width:34px;height:34px;object-fit:contain}
.rdx-mt .rdx-red{width:220px}
.rdx-mt .rdx-min{position:absolute;right:14px;top:72px}
.rdx-L-land .rdx-mt .rdx-min{top:56px}
.rdx-L-land .rdx-mt{gap:6px}.rdx-L-land .rdx-spin{width:150px;height:150px}.rdx-L-land .rdx-mt .tm{font-size:26px}
#rdx-mini{position:fixed;right:calc(10px + env(safe-area-inset-right));top:42%;z-index:71;display:none;flex-direction:column;align-items:center;gap:2px;width:72px;padding:0;border:0;background:none;font-family:'Sarabun',sans-serif}
#rdx-mini.on{display:flex}
#rdx-mini .rdx-spin{width:64px;height:64px}
#rdx-mini b{font-size:13px;font-weight:800;color:#ffe9a8;padding:1px 8px;border-radius:9px;background:rgba(74,11,14,.9);border:1px solid #e8c36a;white-space:nowrap}

/* ---------- ท้าเพื่อน (กล่องกรอกชื่อ) ---------- */
.rdx-ask{position:absolute;inset:0;z-index:6;display:flex;align-items:center;justify-content:center;background:rgba(14,3,3,.7)}
.rdx-askb{width:360px;max-width:calc(100% - 24px);display:flex;flex-direction:column;gap:10px}
.rdx-askb input{height:44px;border-radius:10px;border:2px solid #d4a24a;background:#fff8e6;color:#3a1f14;font:700 17px 'Sarabun',sans-serif;padding:0 12px;outline:0;width:100%}
.rdx-askb .bt{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.rdx-fl{display:flex;flex-wrap:wrap;gap:6px;max-height:96px;overflow-y:auto}
.rdx-fl button{height:30px;padding:0 10px;border-radius:15px;border:1px solid #e8c36a;background:#4a0b0e;color:#ffe9a8;font-weight:700;font-size:13px}

/* ---------- อันดับ ---------- */
.rdx-bd{flex-direction:column;gap:8px;min-height:0}
.rdx-tabs{display:flex;gap:8px;justify-content:center;flex:none}
.rdx-tabs button{height:38px;padding:0 18px;border-radius:19px;border:2px solid #d4a24a;background:rgba(74,11,14,.9);color:#ffe9a8;font-weight:700;font-size:15px}
.rdx-tabs button.on{background:linear-gradient(#ffe9a8,#e2b34a);color:#5a0d0d}
.rdx-list{flex:1;min-height:0;overflow-y:auto;display:flex;flex-direction:column;align-items:center;gap:4px;padding:4px 6px}
.rdx-list::-webkit-scrollbar{width:8px}.rdx-list::-webkit-scrollbar-thumb{background:#d4a24a;border-radius:4px}
.rdx-br{position:relative;flex:none;width:100%;max-width:760px;background-size:100% 100%;background-repeat:no-repeat;container-type:inline-size}
.rdx-br .n{position:absolute;display:flex;align-items:center;justify-content:center;transform:translate(-50%,-50%);font:700 4.2cqw/1 'Pridi',serif;color:#ffe9a8}
.rdx-br .c{position:absolute;display:flex;align-items:center;gap:1.6cqw;font-size:2.6cqw;color:#fff0c8}
.rdx-br .c img{height:80%;width:auto;aspect-ratio:1/1;object-fit:contain;flex:none}
.rdx-br .nm{flex:1;min-width:0;font-weight:800;font-size:3cqw;line-height:1.1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rdx-br .nm small{display:block;font-size:2.2cqw;font-weight:600;opacity:.85}
.rdx-br .pt{flex:none;font:700 3.2cqw/1 'Pridi',serif;color:#ffe9a8;text-align:right;min-width:14cqw}
.rdx-br .pt small{display:block;font:600 1.9cqw/1.2 'Sarabun',sans-serif;opacity:.85}
.rdx-br .rdx-bwl{flex:none;font-size:2.4cqw;font-weight:700;line-height:1.15;min-width:13cqw;text-align:right;white-space:nowrap}.rdx-br .rdx-bwl small{font-size:1.9cqw;font-weight:600;opacity:.85}
.rdx-br.top .c{color:#4a1a0a}.rdx-br.top .pt{color:#7a1418}
.rdx-br.me{outline:3px solid #ffe08a;outline-offset:-2px;border-radius:12px}
.rdx-pin{flex:none;display:flex;justify-content:center;padding-top:6px;border-top:2px dashed rgba(232,195,106,.6)}
.rdx-empty{padding:30px 10px;text-align:center;color:#e9d6a8;font-weight:700}
.rdx-L-mob .rdx-br .c{font-size:3.4cqw}.rdx-L-mob .rdx-br .nm{font-size:3.8cqw}.rdx-L-mob .rdx-br .nm small{font-size:2.9cqw}.rdx-L-mob .rdx-br .pt{font-size:4cqw}.rdx-L-mob .rdx-br .pt small{font-size:2.6cqw}.rdx-L-mob .rdx-br .rdx-bwl{display:none}.rdx-L-mob .rdx-br .n{font-size:5cqw}
.rdx-L-mob .rdx-tabs button{padding:0 10px;font-size:13px;height:34px}
.rdx-L-land .rdx-tabs button{height:32px;font-size:13px}
.rdx-L-land .rdx-br{max-width:430px}
.rdx-L-land .rdx-bd{gap:4px}

/* ---------- รางวัลฤดูกาล ---------- */
.rdx-rws{flex:1;min-height:0;display:grid;grid-template-columns:repeat(5,1fr);gap:10px;overflow-y:auto;padding-top:12px}
.rdx-rw{position:relative;display:flex;flex-direction:column;align-items:center;gap:6px;padding:12px 8px;border-radius:14px;border:2px solid rgba(212,162,74,.7);background:rgba(32,8,6,.82)}
.rdx-rw.on{border-color:#ffe08a;background:rgba(110,30,14,.88);box-shadow:0 0 18px rgba(255,214,110,.6)}
.rdx-rw .hd{display:flex;flex-direction:column;align-items:center;gap:2px}
.rdx-rw .hd img{width:64px;height:64px;object-fit:contain}
.rdx-rw .hd b{font:600 20px/1.1 'Pridi',serif;color:#ffe9a8}
.rdx-rw .hd small{font-size:12px;font-weight:700;color:#e9d6a8}
.rdx-rw .pic{display:flex;align-items:flex-end;justify-content:center;gap:4px;height:84px}
.rdx-rw .pic img{height:100%;width:auto;max-width:50%;object-fit:contain}
.rdx-rw ul{margin:0;padding:0 0 0 16px;font-size:13px;line-height:1.45;font-weight:600;color:#fff0c8;align-self:stretch}
.rdx-rw .tag{position:absolute;top:-11px;left:50%;transform:translateX(-50%);height:22px;padding:0 10px;border-radius:11px;background:linear-gradient(#ffe9a8,#e2b34a);color:#5a0d0d;font-size:12px;font-weight:800;white-space:nowrap;display:flex;align-items:center}
.rdx-rwn{flex:none;font-size:12.5px;color:#e9d6a8;text-align:center;font-weight:600;line-height:1.4}
.rdx-L-mob .rdx-rws{grid-template-columns:1fr;gap:12px;padding-top:8px}
.rdx-L-mob .rdx-rw .hd small{font-size:11px;white-space:nowrap}
.rdx-L-mob .rdx-rw{display:grid;grid-template-columns:100px 1fr;grid-template-rows:auto auto;align-items:center;gap:4px 10px;padding:10px}
.rdx-L-mob .rdx-rw .hd{grid-row:1/3}
.rdx-L-mob .rdx-rw .pic{height:54px;justify-content:flex-start}
.rdx-L-land .rdx-rws{gap:6px}
.rdx-L-land .rdx-rw{padding:8px 4px;gap:3px}
.rdx-L-land .rdx-rw .hd img{width:40px;height:40px}.rdx-L-land .rdx-rw .hd b{font-size:16px}
.rdx-L-land .rdx-rw .pic{height:50px}
.rdx-L-land .rdx-rw ul{font-size:11.5px;line-height:1.3;padding-left:13px}

/* ---------- คำท้า (ป๊อปอัปแบบหน้าต่างเกม) ---------- */
#rdx-inv{position:fixed;left:50%;top:calc(14% + env(safe-area-inset-top));transform:translateX(-50%);z-index:76;width:min(360px,calc(100vw - 24px));display:none;flex-direction:column;border-radius:12px;border:3px solid #d4a24a;background:#f6ecd2;box-shadow:0 0 0 2px #5a0d0d,0 14px 40px rgba(0,0,0,.55);font-family:'Sarabun',sans-serif;color:#3a1f14;overflow:hidden;animation:rdx-drop .28s ease-out}
#rdx-inv.on{display:flex}
@keyframes rdx-drop{from{transform:translate(-50%,-30px);opacity:0}}
#rdx-inv .hd{display:flex;align-items:center;gap:8px;height:44px;padding:0 12px;background:linear-gradient(#a8201f,#7a1418);border-bottom:3px solid #e2b34a;color:#ffe9a8;font:600 19px 'Pridi',serif}
#rdx-inv .hd img{height:32px}
#rdx-inv .bd{display:flex;align-items:center;gap:12px;padding:12px}
#rdx-inv .bd>img{width:64px;height:64px;object-fit:contain;flex:none}
#rdx-inv .who{flex:1;min-width:0}
#rdx-inv .who b{display:block;font:600 20px/1.2 'Pridi',serif;color:#7a1418;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#rdx-inv .who small{display:block;font-size:13px;font-weight:600;color:#5a2a14}
#rdx-inv .nt{margin:0 12px;font-size:12.5px;font-weight:700;color:#7a1418;text-align:center}
#rdx-inv .cd{display:flex;align-items:center;gap:8px;margin:8px 12px 0}
#rdx-inv .cd .rdx-bar{height:12px;background:#e4d6b0;border-color:#c98a2a}
#rdx-inv .cd .rdx-bar i{background:linear-gradient(90deg,#b3201f,#e8553a)}
#rdx-inv .cd b{min-width:34px;text-align:right;font-weight:800;color:#7a1418}
#rdx-inv .bt{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:12px}
#rdx-inv .bt .rdx-gold{height:46px;font-size:17px;border-width:13px 26px;border-image-width:13px 26px}
#rdx-inv .bt .rdx-gold::before,#rdx-inv .bt .rdx-gold::after{display:none}

/* ---------- หน้า VS ---------- */
#rdx-vs{position:fixed;inset:0;z-index:78;display:none;overflow:hidden;background:#12040a ${I("bg_vs")} center/cover no-repeat;font-family:'Sarabun',sans-serif;color:#fff0c8}
#rdx-vs.on{display:block}
#rdx-vs.out{animation:rdx-fade .45s ease-in forwards}
@keyframes rdx-fade{to{opacity:0}}
.rdx-vside{position:absolute;top:0;bottom:0;width:50%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2vmin}
.rdx-vside.red{left:0;animation:rdx-inl .55s cubic-bezier(.2,1.4,.4,1) both}
.rdx-vside.blue{right:0;animation:rdx-inr .55s cubic-bezier(.2,1.4,.4,1) both}
@keyframes rdx-inl{from{transform:translateX(-70%);opacity:0}}
@keyframes rdx-inr{from{transform:translateX(70%);opacity:0}}
@keyframes rdx-int{from{transform:translateY(-70%);opacity:0}}
@keyframes rdx-inb{from{transform:translateY(70%);opacity:0}}
.rdx-vchar{height:38vmin;width:auto;max-width:90%;object-fit:contain;image-rendering:pixelated;filter:drop-shadow(0 1vmin 2vmin rgba(0,0,0,.7))}
.rdx-plate{position:relative;width:min(42vw,80vmin,480px);aspect-ratio:900/243;background-size:100% 100%;background-repeat:no-repeat;container-type:inline-size}
.rdx-plate.red{background-image:${I("plate_red")}}.rdx-plate.blue{background-image:${I("plate_blue")}}
.rdx-plate .ri{position:absolute;left:16%;top:50%;width:13%;height:auto;transform:translate(-50%,-50%);object-fit:contain}
.rdx-plate .tx{position:absolute;left:24%;right:12%;top:24%;bottom:26%;display:flex;flex-direction:column;justify-content:center;min-width:0}
.rdx-plate b{font:600 7cqw/1.1 'Pridi',serif;color:#fff6dc;text-shadow:0 .4cqw 0 rgba(0,0,0,.55);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rdx-plate small{font-size:4cqw;font-weight:700;color:#ffe9a8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rdx-me{display:inline-block;margin-left:1.5cqw;padding:0 2cqw;border-radius:3cqw;background:#ffe9a8;color:#7a1418;font:800 3.6cqw/1.5 'Sarabun',sans-serif;vertical-align:middle;text-shadow:none}
.rdx-vico{position:absolute;left:50%;top:46%;width:min(26vmin,220px);height:auto;transform:translate(-50%,-50%);animation:rdx-slam .5s .35s cubic-bezier(.3,1.6,.5,1) both;filter:drop-shadow(0 0 3vmin rgba(255,200,90,.7))}
@keyframes rdx-slam{from{transform:translate(-50%,-50%) scale(3.2);opacity:0}60%{opacity:1}}
.rdx-vmap{position:absolute;left:50%;bottom:9vh;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:.6vmin;white-space:nowrap}
.rdx-vmap b{font:600 min(4.2vmin,30px)/1.2 'Pridi',serif;color:#ffe9a8;text-shadow:0 2px 0 #4a0b0e,0 0 12px rgba(0,0,0,.6)}
.rdx-vmap small{font-size:min(2.8vmin,17px);font-weight:700;padding:.3vmin 2vmin;border-radius:2vmin;background:rgba(74,11,14,.85);border:1px solid #e8c36a}
.rdx-vcnt{position:absolute;left:50%;top:46%;transform:translate(-50%,-50%);font:600 min(20vmin,150px)/1 'Pridi',serif;color:#fff6dc;text-shadow:0 0 3vmin #ff9a3a,0 .6vmin 0 #4a0b0e;pointer-events:none}
.rdx-vcnt.pop{animation:rdx-cnt .9s ease-out}
@keyframes rdx-cnt{from{transform:translate(-50%,-50%) scale(1.8);opacity:0}25%{opacity:1;transform:translate(-50%,-50%) scale(1)}}
@media (orientation:portrait){
  .rdx-vside{left:0!important;right:0!important;width:auto;height:37vh;gap:1.2vh}
  .rdx-vside.red{top:14vh;height:32vh;bottom:auto;animation-name:rdx-int}
  .rdx-vside.blue{top:55vh;bottom:auto;flex-direction:column-reverse;animation-name:rdx-inb}
  .rdx-vchar{height:17vh}
  .rdx-plate{width:min(88vw,440px)}
  .rdx-vico{top:50%;width:min(24vw,150px)}
  .rdx-vcnt{top:50%}
  .rdx-vmap{bottom:auto;top:8.5vh}
}

/* ---------- ในสนาม: ซ่อน HUD ปกติ (วาป ร้าน ปาร์ตี้ แชทโลก) เหลือปุ่มสกิล/ยา/จอยสติ๊ก/ปุ่มโจมตี ---------- */
body.rdx-arena #coin-menu,body.rdx-arena #cm-panel,body.rdx-arena #chat,body.rdx-arena #chat-coin,body.rdx-arena #h2-chat,body.rdx-arena #ch-chat,body.rdx-arena #gm-ann-box,
body.rdx-arena #party-panel,body.rdx-arena #party-ui,body.rdx-arena #party-inv,body.rdx-arena #party-menu,body.rdx-arena #pf,
body.rdx-arena #h2-quest,body.rdx-arena #quest-guide,body.rdx-arena #lvup,body.rdx-arena #minimap-wrap,body.rdx-arena #menu,body.rdx-arena #shop,body.rdx-arena #gold-panel,
body.rdx-arena #map-panel,body.rdx-arena #h2-card,body.rdx-arena #hud-status,body.rdx-arena #h2-target,body.rdx-arena #status-bar,body.rdx-arena #h2-pet,body.rdx-arena #tower-hud{display:none!important}
body.rdx-shake #game{animation:rdx-shk .5s linear}
@keyframes rdx-shk{0%,100%{transform:translate(0,0)}10%{transform:translate(-9px,5px)}20%{transform:translate(8px,-6px)}30%{transform:translate(-7px,-4px)}40%{transform:translate(6px,6px)}55%{transform:translate(-4px,3px)}70%{transform:translate(3px,-3px)}85%{transform:translate(-2px,1px)}}

/* ---------- HUD ดวลบนสุด ---------- */
#rdx-hud{position:fixed;left:50%;top:calc(4px + env(safe-area-inset-top));transform:translateX(-50%);z-index:40;width:min(98vw,780px,150vh);display:none;flex-direction:column;align-items:center;pointer-events:none;font-family:'Sarabun',sans-serif}
#rdx-hud.on{display:flex}
.rdx-hb{display:flex;align-items:flex-start;width:100%}
.rdx-hp{position:relative;flex:1;min-width:0;aspect-ratio:700/241;container-type:inline-size}
.rdx-hp>img.bg{position:absolute;inset:0;width:100%;height:100%;z-index:2}
.rdx-hp .rail{position:absolute;top:60.5%;height:14.2%;width:60.2%;z-index:3;border-radius:2px;overflow:hidden;background:#1a0505}
.rdx-hp.red .rail{left:27.3%}.rdx-hp.blue .rail{left:12.5%}
.rdx-hp .rail i{position:absolute;top:0;bottom:0;transition:width .25s ease-out}
.rdx-hp .rail i.tr{background:#fff2c0;transition:width .5s ease-in .35s}
.rdx-hp.red .rail i{left:0}.rdx-hp.blue .rail i{right:0}
.rdx-hp.red .rail i.f{background:linear-gradient(180deg,#ff8a6a,#e0261b 55%,#9a0f0b)}
.rdx-hp.blue .rail i.f{background:linear-gradient(180deg,#8ad2ff,#2f7de0 55%,#123f9a)}
.rdx-hp .por{position:absolute;top:38.6%;width:15.7%;aspect-ratio:1/1;border-radius:50%;overflow:hidden;z-index:3;background:radial-gradient(circle at 50% 40%,#9a2a1f,#3a0a08)}
.rdx-hp.blue .por{background:radial-gradient(circle at 50% 40%,#2a4f9a,#0a1638)}
.rdx-hp.red .por{left:7.7%}.rdx-hp.blue .por{left:76.5%}
.rdx-hp .por img{width:100%;height:100%;object-fit:cover;object-position:50% 12%;image-rendering:pixelated}
.rdx-hp .nm{position:absolute;top:38%;height:21%;z-index:4;display:flex;align-items:center;gap:2cqw;font:700 6.2cqw/1 'Sarabun',sans-serif;color:#fff6dc;text-shadow:0 .4cqw 0 #2a0505,0 0 1cqw #2a0505;white-space:nowrap;min-width:0}
.rdx-hp.red .nm{left:28%;right:13%}.rdx-hp.blue .nm{left:14%;right:27%;justify-content:flex-end}
.rdx-hp .nm span{overflow:hidden;text-overflow:ellipsis}
.rdx-hp .nm em{font-style:normal;font-size:5cqw;color:#ffe9a8;flex:none}
.rdx-tm{position:relative;flex:none;width:15%;display:flex;flex-direction:column;align-items:center;margin-top:-1%;container-type:inline-size}
.rdx-tm .coin{position:relative;width:100%;aspect-ratio:1/1}
.rdx-tm .coin img{width:100%;height:100%}
.rdx-tm .coin b{position:absolute;left:50.8%;top:63%;transform:translate(-50%,-50%);font:600 30cqw/1 'Pridi',serif;color:#ffe9a8;text-shadow:0 1cqw 0 #2a0505}
.rdx-tm .coin b.low{color:#ff8a6a}
.rdx-pips{display:flex;gap:2cqw;margin-top:-4cqw}
.rdx-pips img{width:17cqw;height:auto}
.rdx-pips .gap{width:6cqw}
.rdx-pot{display:flex;align-items:center;gap:6px;margin-top:4px;height:30px;padding:0 12px 0 4px;border-radius:15px;background:rgba(30,8,6,.82);border:1px solid #e8c36a;color:#ffe9a8;font-size:13px;font-weight:700;white-space:nowrap}
.rdx-pot img{height:26px;width:auto}
.rdx-pot b{font-size:17px}
.rdx-pot.zero{border-color:#e87a6a;color:#ffb3a3}
.rdx-ph{margin-top:6px;padding:4px 14px;border-radius:14px;background:rgba(30,8,6,.82);border:1px solid #e8c36a;color:#fff0c8;font-size:14px;font-weight:700;white-space:nowrap}
.rdx-cnt{position:fixed;left:50%;top:60%;transform:translate(-50%,-50%);z-index:41;font:600 min(22vmin,150px)/1 'Pridi',serif;color:#fff6dc;text-shadow:0 0 3vmin #ff9a3a,0 .6vmin 0 #4a0b0e;pointer-events:none;display:none}
.rdx-cnt.on{display:block;animation:rdx-cnt .9s ease-out}
@media (max-width:520px){.rdx-pot{height:26px;font-size:12px}.rdx-pot img{height:22px}.rdx-ph{font-size:12.5px}}

/* ---------- ป้ายกลางจอ ---------- */
#rdx-ban{position:fixed;left:50%;top:30%;transform:translate(-50%,-50%);z-index:42;width:min(86vw,540px,110vh);aspect-ratio:760/183;pointer-events:none;display:none;container-type:inline-size}
#rdx-ban.on{display:block;animation:rdx-ban 1.7s ease-out forwards}
@keyframes rdx-ban{0%{transform:translate(-50%,-50%) scale(.3);opacity:0}12%{transform:translate(-50%,-50%) scale(1.08);opacity:1}20%{transform:translate(-50%,-50%) scale(1)}80%{opacity:1}100%{opacity:0;transform:translate(-50%,-50%) scale(1.04)}}
#rdx-ban .fx{position:absolute;left:50%;top:50%;width:140%;height:auto;transform:translate(-50%,-50%);animation:rdx-glow 1.7s ease-out}
@keyframes rdx-glow{from{transform:translate(-50%,-50%) scale(.6)}30%{transform:translate(-50%,-50%) scale(1.05)}}
#rdx-ban .rb{position:absolute;inset:0;width:100%;height:100%}
#rdx-ban b{position:absolute;left:18%;right:18%;top:20%;bottom:18%;display:flex;align-items:center;justify-content:center;font:600 10cqw/1 'Pridi',serif;color:#fff6dc;text-shadow:0 .6cqw 0 #4a0b0e,0 0 2cqw rgba(0,0,0,.5);white-space:nowrap}
#rdx-ban small{position:absolute;left:0;right:0;top:104%;text-align:center;font:700 4.4cqw/1.2 'Sarabun',sans-serif;color:#ffe9a8;text-shadow:0 2px 0 #2a0505,0 0 8px #000}
#rdx-ko{position:fixed;left:50%;top:44%;z-index:41;width:min(90vw,560px,120vh);height:auto;transform:translate(-50%,-50%);pointer-events:none;display:none}
#rdx-ko.on{display:block;animation:rdx-ko .9s ease-out forwards}
@keyframes rdx-ko{0%{transform:translate(-50%,-50%) scale(.2);opacity:1}60%{opacity:1}100%{transform:translate(-50%,-50%) scale(1.6);opacity:0}}

/* ---------- ผลดวล ---------- */
.rdx-rs{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;gap:8px;padding:14px 18px 16px;border-radius:16px;border:3px solid #d4a24a;box-shadow:0 0 0 2px #4a0b0e,0 18px 50px rgba(0,0,0,.6);background:radial-gradient(circle at 50% 22%,rgba(120,26,18,.95),rgba(36,8,6,.97) 70%);color:#fff0c8;overflow:hidden}
.rdx-rs .rdx-x{position:absolute;right:10px;top:10px;z-index:3}
.rdx-emb{position:relative;flex:none;width:300px;height:290px;display:flex;align-items:center;justify-content:center}
.rdx-emb .fl{position:absolute;left:50%;top:58%;width:150%;height:auto;transform:translate(-50%,-50%);opacity:.9;animation:rdx-pulse2 2.4s ease-in-out infinite}
@keyframes rdx-pulse2{0%,100%{opacity:.75}50%{opacity:1}}
.rdx-emb .em{position:relative;height:100%;width:auto;animation:rdx-slam2 .55s cubic-bezier(.3,1.5,.5,1) both}
@keyframes rdx-slam2{from{transform:scale(2.2);opacity:0}}
.rdx-emb .wd{position:absolute;left:22%;right:22%;top:63%;transform:translateY(-50%);text-align:center;font:600 40px/1 'Pridi',serif;color:#fff6dc;text-shadow:0 3px 0 #4a0b0e,0 0 10px rgba(0,0,0,.6);animation:rdx-slam2 .55s .15s cubic-bezier(.3,1.5,.5,1) both}
.rdx-emb.lose .wd{color:#e6e1d4;text-shadow:0 3px 0 #2a2620}
.rdx-rsn{font-size:13px;font-weight:700;color:#e9d6a8;text-align:center}
.rdx-score{display:flex;align-items:center;justify-content:center;gap:12px;width:100%}
.rdx-score .s{flex:1;min-width:0;display:flex;flex-direction:column;font-weight:800;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rdx-score .s.red{text-align:right;color:#ff9d8a}.rdx-score .s.blue{text-align:left;color:#9dc8ff}
.rdx-score .s small{font-size:11.5px;font-weight:700;color:#e9d6a8}
.rdx-score .v{flex:none;font:600 34px/1 'Pridi',serif;color:#ffe9a8}
.rdx-pts{display:flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:4px 14px;border-radius:12px;background:rgba(255,233,168,.1);border:1px solid rgba(232,195,106,.55);font-weight:800;font-size:18px}
.rdx-pts img{height:36px;width:auto}
.rdx-pts .up{color:#9df0a8}.rdx-pts .dn{color:#ff9d8a}
.rdx-pts small{font-size:12.5px;color:#e9d6a8;font-weight:700}
.rdx-tier{font:600 17px/1.2 'Pridi',serif;color:#ffe08a;text-align:center}
.rdx-sts{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;width:100%}
.rdx-sts div{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;min-height:54px;padding:4px;border-radius:10px;background:rgba(255,233,168,.08);border:1px solid rgba(232,195,106,.45);text-align:center}
.rdx-sts b{font-size:18px;color:#ffe9a8;line-height:1.1;display:flex;align-items:center;gap:4px}
.rdx-sts b img{height:22px;width:auto}
.rdx-sts small{font-size:11.5px;font-weight:700;color:#e9d6a8}
.rdx-rbt{display:grid;grid-template-columns:1fr 1fr;gap:8px 8px;width:100%;margin-top:auto}
.rdx-rbt .rdx-gold{grid-column:1/3;height:64px;font-size:21px;margin-top:20px}
.rdx-rbt .rdx-red{font-size:15px}
.rdx-bk{font-size:12px;font-weight:700;color:#e9d6a8;text-align:center;margin-top:12px}
.rdx-rs.land{display:grid;grid-template-columns:300px 1fr;grid-template-rows:auto;gap:6px 18px;padding:12px 16px;align-items:center}
.rdx-rs.land .rdx-emb{grid-row:1/8;width:290px;height:270px}
.rdx-rs.land .rdx-sts div{min-height:44px}
.rdx-rs.land .rdx-rbt{margin-top:0}
.rdx-rs.land .rdx-rbt .rdx-gold{height:54px;font-size:18px;margin-top:16px;border-width:16px 34px;border-image-width:16px 34px}
.rdx-rs.land .rdx-pts{min-height:36px;font-size:16px}.rdx-rs.land .rdx-pts img{height:28px}
.rdx-rs.land .rdx-score .v{font-size:28px}
`;
