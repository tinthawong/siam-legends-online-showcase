// สไตล์แชท: ใช้ตัวแปร --chat-* ที่ chatTheme.ts ตั้งไว้เท่านั้น (ห้ามใส่พาธภาพ/สี/ขนาดกรอบตรงนี้)
export const CHAT_CSS = `
#chat, #chat-coin, #chat-feed, #chat-bubs, .chat-pop, .chat-modal, .chat-toast { font-family: var(--font, Kanit, sans-serif); color: var(--chat-ink); }
:where(#chat button, #chat-coin, .chat-pop button, .chat-modal button) { font: inherit; color: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; }
#chat button:focus-visible, #chat input:focus-visible, #chat-coin:focus-visible, .chat-pop button:focus-visible, .chat-modal button:focus-visible, .chat-modal input:focus-visible, .chat-pop input:focus-visible { outline: 3px solid var(--chat-accent-lite); outline-offset: 2px; }
#chat [hidden], #chat-coin[hidden], .chat-pop[hidden], .chat-modal[hidden] { display: none !important; }
:root { --chat-above-joy: calc(var(--xh, 18px) + var(--hs-w, 260px) * 187 / 653 + 20px + min(28vmin, 220px) * 529 / 512 + 8px); --chat-left: calc(12px + min(28vmin, 220px) + 10px); --chat-kb: 0px; --chat-vvh: 100vh; }
body.menu-bottom { --chat-left: calc(12px + var(--cm-bottom-w, 0px) + 10px); }

/* ---- ตัวหน้าต่าง: ย่อ (.mc) / เต็ม (.mf) ---- */
#chat { position: fixed; z-index: var(--z-chat, 5); left: var(--chat-left); bottom: calc(var(--xh, 22px) + 8px + env(safe-area-inset-bottom)); display: flex; flex-direction: column; user-select: text; -webkit-user-select: text; touch-action: pan-y; }
#chat.mc { width: min(var(--chat-mini-w), calc(100vw - var(--chat-left) - 210px)); height: var(--chat-mini-h); border-radius: 10px; background: var(--chat-mini-bg); box-shadow: inset 0 0 0 1px var(--chat-line); transition: background .5s; }
#chat.mc.idle { background: var(--chat-mini-bg-idle); }
#chat.mc.idle .ctabs { opacity: .4; }
#chat.mf { left: calc(12px + env(safe-area-inset-left)); width: min(var(--chat-full-w), calc(100vw - 24px)); height: min(var(--chat-full-h), calc(100vh - 24px - var(--xh, 22px))); z-index: var(--z-wm, 7);
  border: var(--chat-frame-border) solid transparent; border-image: var(--chat-frame-url) var(--chat-frame-slice) / var(--chat-frame-draw) stretch; image-rendering: var(--chat-frame-render);
  background: linear-gradient(180deg, var(--chat-panel-top), var(--chat-panel-bot)) padding-box; padding: var(--chat-frame-pad); box-shadow: 0 12px 30px rgba(0, 0, 0, .55); animation: chat-open .18s ease-out; }
@keyframes chat-open { from { opacity: 0; transform: translateX(-10px); } to { opacity: 1; transform: none; } }
#chat > * { image-rendering: auto; }
#chat .chead { display: none; align-items: center; gap: 4px; padding: 5px 5px 2px 6px; flex: none; }
#chat.mc .chead { display: flex; }
#chat .top { display: none; align-items: center; gap: 6px; padding: 2px 4px 4px 10px; flex: none; }
#chat.mf .top { display: flex; }
#chat .mid { display: flex; flex: 1; min-height: 0; }
#chat .rail { display: none; flex: none; width: var(--chat-rail-w); overflow-y: auto; overflow-x: hidden; scrollbar-width: thin; scrollbar-color: var(--chat-accent) transparent; border-right: 1px solid var(--chat-line); }
#chat.mf .rail { display: block; }
#chat .main { flex: 1; min-width: 0; display: flex; flex-direction: column; }

/* แท็บแนวนอน (ย่อ) */
.ctabs { display: flex; gap: 4px; flex: 1; min-width: 0; overflow-x: auto; scrollbar-width: none; transition: opacity .5s; padding-top: 5px; }
.ctabs::-webkit-scrollbar { display: none; }
.ct { position: relative; flex: none; height: var(--chat-touch); min-width: 40px; padding: 0 11px; border: 0; border-radius: 8px; background: rgba(255, 255, 255, .08); color: var(--chat-ink-dim); font-size: 13px; font-weight: 500; }
.ct[aria-selected="true"] { background: linear-gradient(180deg, #9a2a33, var(--chat-red-b)); color: var(--chat-accent-lite); box-shadow: inset 0 0 0 1.5px var(--chat-accent); }
.ct i, .ri i { position: absolute; min-width: 17px; height: 17px; padding: 0 4px; border-radius: 9px; background: var(--chat-danger); color: #fff; font-style: normal; font-size: 12px; line-height: 15px; border: 1.5px solid var(--chat-edge); }
.ct i { top: -4px; right: -3px; } .ri i { top: 3px; right: 6px; }
.ct i:empty, .ri i:empty { display: none; }
.cbtn { flex: none; width: var(--chat-touch); height: var(--chat-touch); border: 0; border-radius: 8px; background: rgba(255, 255, 255, .1); display: grid; place-items: center; margin-top: 5px; }
.cbtn svg { width: 16px; height: 16px; }

/* หัว + ปุ่มกลม (เต็ม) */
.crumb { flex: 1; min-width: 0; font-size: 15px; font-weight: 500; color: var(--chat-ink-dim); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.crumb i { font-style: normal; margin: 0 6px; opacity: .7; } .crumb b { color: var(--chat-accent-lite); font-weight: 600; }
.ib { flex: none; width: var(--chat-touch); height: var(--chat-touch); border-radius: 50%; border: 0; display: grid; place-items: center; background: radial-gradient(circle at 50% 35%, var(--chat-red-a), var(--chat-red-b) 75%); box-shadow: inset 0 0 0 2px var(--chat-accent), 0 2px 0 var(--chat-dark); }
.ib svg { width: 16px; height: 16px; }
.ib.dk { background: radial-gradient(circle at 50% 35%, #4a2630, #1d0b12 75%); font-size: 14px; font-weight: 600; color: var(--chat-accent-lite); }
.ib:disabled { opacity: .4; cursor: not-allowed; }

/* แถบช่องแนวตั้ง (เต็ม) */
.ri { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; width: 100%; height: 54px; border: 0; background: none; color: var(--chat-ink-dim); font-size: 12px; font-weight: 500; }
.ri > span:nth-child(2) { white-space: nowrap; }
.ri .ic { width: 28px; height: 28px; display: block; } .ri .ic img, .ri .ic svg { display: block; width: 28px; height: 28px; filter: drop-shadow(0 0 .7px #000); }
.ri[aria-selected="true"] { color: var(--chat-accent-lite); background: linear-gradient(90deg, rgba(242, 193, 78, .26), rgba(242, 193, 78, 0)); }
.ri[aria-selected="true"]::before { content: ""; position: absolute; left: 0; top: 6px; bottom: 6px; width: 3px; border-radius: 0 3px 3px 0; background: var(--chat-accent); }

/* รายการข้อความ */
.list { position: relative; flex: 1; min-height: 0; overflow-y: auto; margin: 0 4px; padding: 4px 6px; border-radius: 8px; scrollbar-width: thin; scrollbar-color: var(--chat-accent) transparent; overscroll-behavior: contain; }
#chat.mf .list { background: var(--chat-list-bg); box-shadow: inset 0 0 0 1px var(--chat-line); }
.m { font-size: var(--chat-fs); line-height: 1.5; padding: 1px 4px; border-radius: 5px; word-break: break-word; text-shadow: 0 0 2px #000, 0 1px 1px #000; }
.m.me { background: rgba(242, 193, 78, .1); }
.m.sys { font-style: italic; color: var(--chat-sys-ink); } .m.sys.ann { font-style: normal; font-weight: 700; color: #ffd35a; }   /* ประกาศลงขาย/ตีบวก (มีลิงก์ไอเทม): อักษรสีเหลือง (ผู้ใช้สั่ง 2026-10-30) */ .m.sys.gold { font-style: normal; font-weight: 700; color: #ffd35a; text-shadow: 0 0 6px rgba(255,190,40,.55); }
.m.sys.rainbow { font-style: normal; font-weight: 800; color: #ffb23d; -webkit-text-fill-color: currentColor; background: none; text-shadow: 0 0 6px rgba(138,109,255,.75), 0 1px 2px rgba(0,0,0,.85); animation: chat-rainbow-c 3s linear infinite; }   /* รุ้งในแชท: สลับสีตัวอักษรตรง ๆ (เดิมใช้ background-clip:text บนแถว flex แล้วขึ้นเป็นสีดำ) */
@keyframes chat-rainbow { to { background-position: 200% 0; } }
@keyframes chat-rainbow-c { 0% { color: #ff4d4d; } 16% { color: #ffb23d; } 33% { color: #fff04d; } 50% { color: #4dff7a; } 66% { color: #4dc8ff; } 83% { color: #b58cff; } 100% { color: #ff4d4d; } }
.chat-ann { position: fixed; z-index: 2500; left: 50%; top: calc(env(safe-area-inset-top, 0px) + 44px); transform: translateX(-50%); display: flex; align-items: center; gap: 8px; max-width: min(520px, calc(100vw - 24px)); padding: 4px 4px 4px 12px; border-radius: 16px; background: rgba(18,7,9,.92); border: 1.5px solid #ffd35a; box-shadow: 0 0 10px rgba(255,190,40,.5); color: #ffd35a; font-weight: 700; font-size: 12.5px; line-height: 1.3; }
.chat-ann[hidden] { display: none; }
.chat-ann.rainbow { border-color: #ff6de0; box-shadow: 0 0 12px rgba(138,109,255,.65); }
.chat-ann.rainbow .chat-ann-tx { background: linear-gradient(90deg,#ff4d4d,#ffb23d,#fff04d,#4dff7a,#4dc8ff,#8a6dff,#ff6de0,#ff4d4d); background-size: 200% 100%; -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; animation: chat-rainbow 3s linear infinite; }
.chat-ann-off { flex: none; height: 26px; padding: 0 8px; border-radius: 13px; border: 1px solid rgba(255,211,90,.55); background: transparent; color: #f0d9b0; font-size: 11px; cursor: pointer; white-space: nowrap; }
.chat-ann-x { flex: none; width: 28px; height: 28px; border-radius: 50%; border: 1px solid #ffd35a; background: rgba(255,211,90,.12); color: #ffd35a; font-size: 13px; line-height: 1; cursor: pointer; padding: 0; }
.m.mention { background: var(--chat-mention); box-shadow: inset 3px 0 0 var(--chat-accent); }
.tg { display: inline-block; margin-right: 5px; padding: 0 6px; border-radius: 5px; font-size: 12px; font-weight: 600; line-height: 1.35; color: var(--chat-dark); background: var(--c, #ccc); text-shadow: none; }
.m .nm { position: relative; border: 0; background: none; padding: 5px 3px; margin: -5px 0; font: inherit; font-weight: 600; color: var(--c); }
.m .nm::after, .ilk::after { content: ""; position: absolute; inset: -9px -5px; }
.m .nm:hover { text-decoration: underline; }
.m .vip-tag { position: relative; box-sizing: border-box; min-width: 3.3em; text-align: center; overflow: hidden; display: inline-block; margin-right: 3px; padding: 0 5px; font-size: 0.78em; font-weight: 900; letter-spacing: 0.08em; line-height: 1.35; color: #5a2a00; background: linear-gradient(180deg, #fff1b0, #f2c24a 55%, #d99a1e); border: 1px solid #fff3c4; border-radius: 3px; box-shadow: 0 0 5px rgba(255,205,80,.85); vertical-align: 1px; animation: vip-glow 1.4s ease-in-out infinite; }
.m .vip-tag::before { content: "✦"; position: absolute; right: -1px; top: -3px; z-index: 1; font-size: 8px; line-height: 1; color: #fff; text-shadow: 0 0 4px #ffd35a; animation: vip-twinkle 1.2s ease-in-out infinite; }
.m .vip-tag::after { content: ""; position: absolute; top: -20%; bottom: -20%; width: 40%; left: -60%; background: linear-gradient(100deg, transparent, rgba(255,255,255,.95), transparent); transform: skewX(-20deg); animation: vip-shine 1.8s ease-in-out infinite; }
@keyframes vip-shine { 0% { left: -60%; } 55%, 100% { left: 130%; } }
@keyframes vip-glow { 0%, 100% { box-shadow: 0 0 4px rgba(255,205,80,.7); } 50% { box-shadow: 0 0 11px 2px rgba(255,230,140,1); } }
@keyframes vip-twinkle { 0%, 100% { opacity: 0; transform: scale(.4); } 50% { opacity: 1; transform: scale(1.2) rotate(30deg); } }
/* VIP วิบวับเสมอ ไม่ขึ้นกับลดการเคลื่อนไหว (ผู้ใช้สั่ง) */
.m .gm-tag { display: inline-block; box-sizing: border-box; min-width: 3.3em; text-align: center; margin-right: 3px; padding: 0 5px; font-size: 0.78em; font-weight: 800; letter-spacing: 0.06em; line-height: 1.35; color: #fff; background: rgba(150, 12, 18, 0.9); border: 1.5px solid #ff4545; border-radius: 4px; vertical-align: 1px; }
.m .sep { margin-right: 4px; opacity: .7; }
.m time { margin-left: 6px; font-size: 12px; color: var(--chat-time); white-space: nowrap; }
.ilk { --q: #f0d58a; position: relative; display: inline-flex; align-items: center; gap: 4px; vertical-align: middle; margin: 1px 2px; padding: 1px 8px 1px 4px; border: 1.5px solid var(--q); border-radius: 6px; background: rgba(0, 0, 0, 0.45); font: inherit; font-weight: 700; color: var(--q); line-height: 1.35; cursor: pointer; }   /* ลิงก์ไอเทม: กรอบ+ไอคอน สีตามคุณภาพ (ผู้ใช้สั่ง 2026-10-30) */
.ilk:hover { background: rgba(255, 255, 255, 0.08); }
.ilk .ilk-ic { width: 18px; height: 18px; object-fit: contain; flex: none; }
.newchip { position: sticky; display: block; left: 50%; bottom: 4px; transform: translateX(-50%); height: 30px; margin-top: -30px; padding: 0 14px; border: 0; border-radius: 999px; background: linear-gradient(180deg, var(--chat-gold-grad-a), var(--chat-accent)); color: var(--chat-dark); font-size: 13px; font-weight: 600; box-shadow: 0 2px 0 var(--chat-dark); }

/* แถบพิมพ์ */
.hint { flex: none; margin: 2px 10px 0; font-size: 12px; color: var(--chat-hint); min-height: 16px; } .hint:empty { display: none; }
.ban { flex: none; margin: 4px 6px 0; padding: 6px 10px; border-radius: 8px; background: var(--chat-warn-bg); box-shadow: inset 0 0 0 1px rgba(226, 38, 47, .65); font-size: 13px; line-height: 1.35; color: var(--chat-warn); }
.cbar { display: flex; align-items: center; gap: 6px; flex: none; padding: 4px 6px; }
.chip { flex: none; height: var(--chat-touch); padding: 0 8px; border: 0; border-radius: 10px; font-size: 13px; font-weight: 600; color: var(--chat-dark); background: var(--c); display: flex; align-items: center; gap: 4px; box-shadow: 0 2px 0 var(--chat-dark); }
.chip::after { content: ""; border: 5px solid transparent; border-top-color: var(--chat-dark); margin-top: 5px; }
.inw { position: relative; flex: 1; min-width: 0; }
.inp { width: 100%; height: var(--chat-touch); padding: 0 10px 0 12px; border-radius: 10px; border: 0; background: var(--chat-field); color: var(--chat-ink); font: inherit; font-size: 16px; box-shadow: inset 0 0 0 1.5px var(--chat-line); }
.inp::placeholder { color: var(--chat-time); font-size: 12px; } .inp:disabled { opacity: .6; }
.inw:has(.cnt:not(:empty)) .inp { padding-right: 52px; }
.cnt { position: absolute; right: 10px; top: 50%; transform: translateY(-50%); font-size: 12px; color: var(--chat-ink-dim); pointer-events: none; } .cnt.max { color: #ff8a7a; }
.tb { flex: none; width: var(--chat-touch); height: var(--chat-touch); border: 0; border-radius: 10px; display: grid; place-items: center; background: rgba(255, 255, 255, .07); box-shadow: inset 0 0 0 1px var(--chat-line); }
.tb[aria-pressed="true"] { background: rgba(242, 193, 78, .25); box-shadow: inset 0 0 0 1.5px var(--chat-accent); }
.tb img { width: 24px; height: 24px; display: block; } .tb svg { width: 20px; height: 20px; }
.send { position: relative; flex: none; width: 44px; height: 44px; border: 0; border-radius: 50%; display: grid; place-items: center; background: conic-gradient(var(--chat-accent) var(--p, 100%), rgba(255, 255, 255, .14) 0); padding: 0; }
.send span { width: 36px; height: 36px; border-radius: 50%; display: grid; place-items: center; background: radial-gradient(circle at 50% 30%, var(--chat-red-a), var(--chat-red-b) 78%); box-shadow: inset 0 0 0 2px var(--chat-dark); font-size: 14px; font-weight: 600; color: var(--chat-accent-lite); }
.send:disabled { cursor: not-allowed; } .send:disabled span { filter: grayscale(.6) brightness(.7); }
.qp { display: flex; gap: 6px; overflow-x: auto; padding: 5px 6px 0; scrollbar-width: none; flex: none; } .qp::-webkit-scrollbar { display: none; }
.qp button { flex: none; height: 36px; padding: 0 12px; border: 0; border-radius: 999px; background: rgba(255, 255, 255, .08); font-size: 13px; box-shadow: inset 0 0 0 1px var(--chat-line); }
.qp button:active { background: rgba(242, 193, 78, .3); }
body.chat-kb .qp { display: none; }

/* โหมดพับ */
#chat-coin { position: fixed; z-index: var(--z-chat, 5); left: var(--chat-left); bottom: calc(var(--xh, 22px) + 8px + env(safe-area-inset-bottom)); width: var(--chat-coin); height: var(--chat-coin); min-width: var(--chat-touch); min-height: var(--chat-touch); border-radius: 50%; border: 0; display: grid; place-items: center; padding: 0;
  background: radial-gradient(circle at 50% 35%, var(--chat-red-a), var(--chat-red-b) 72%); box-shadow: inset 0 0 0 2px var(--chat-accent), inset 0 0 0 4px #a86b12, 0 3px 0 var(--chat-dark), 0 6px 8px rgba(0, 0, 0, .45); }
#chat-coin svg { width: 26px; height: 26px; } #chat-coin:active { transform: scale(.92); }
#chat-coin .bd { position: absolute; top: -5px; right: -5px; min-width: 20px; height: 20px; padding: 0 5px; border-radius: 10px; background: var(--chat-danger); color: #fff; font-size: 12px; font-weight: 600; line-height: 17px; text-align: center; border: 2px solid var(--chat-edge); box-shadow: 0 2px 0 var(--chat-dark); }
#chat-coin .bd:empty { display: none; }
.chat-flash { animation: chat-flash .9s ease-out 1; }
@keyframes chat-flash { 0% { box-shadow: inset 0 0 0 1px var(--chat-line), 0 0 0 0 rgba(242, 193, 78, .95); } 100% { box-shadow: inset 0 0 0 1px var(--chat-line), 0 0 0 16px rgba(242, 193, 78, 0); } }

/* เมนู / ป๊อปอัพ / กล่องรายงาน */
.chat-pop { position: fixed; z-index: 30; min-width: 150px; padding: 4px; border-radius: 12px; background: linear-gradient(180deg, var(--chat-menu-top), var(--chat-menu-bot)); border: 2px solid var(--chat-accent); box-shadow: 0 10px 24px rgba(0, 0, 0, .6); max-height: calc(100vh - 12px); overflow-y: auto; }
.chat-pop h3 { margin: 2px 8px 4px; font-size: 13px; font-weight: 600; color: var(--chat-accent-lite); }
.chat-pop h4 { margin: 8px 8px 2px; font-size: 13px; font-weight: 600; color: var(--chat-accent-lite); }
.chat-pop .mi { display: flex; width: 100%; min-height: var(--chat-touch); align-items: center; gap: 8px; padding: 0 12px; border: 0; border-radius: 8px; background: none; font-size: 14px; text-align: left; }
.chat-pop .mi:hover, .chat-pop .mi:active { background: rgba(242, 193, 78, .16); } .chat-pop .mi.warn { color: #ff9a8a; } .chat-pop .mi:disabled { opacity: .45; cursor: not-allowed; }
.chat-pop.wide { width: min(300px, calc(100vw - 24px)); padding: 10px 12px; }
.chat-pop label { display: flex; align-items: center; gap: 10px; min-height: 44px; font-size: 14px; cursor: pointer; }
.chat-pop input[type=checkbox] { flex: none; width: 22px; height: 22px; accent-color: #e2b43e; }
.chat-pop .mutes { margin-top: 6px; padding-top: 6px; border-top: 1px dotted var(--chat-line); font-size: 13px; color: var(--chat-ink-dim); }
.chat-pop .mutes button { margin: 4px 6px 0 0; min-height: 36px; padding: 0 12px; border: 0; border-radius: 999px; background: rgba(242, 193, 78, .2); color: var(--chat-accent-lite); font-size: 12px; }
.chat-pop .seg { display: flex; gap: 4px; margin: 4px 0 6px; }
.chat-pop .seg button { flex: 1; min-height: max(var(--chat-touch), 44px); border: 0; border-radius: 8px; background: rgba(255, 255, 255, .07); color: var(--chat-ink-dim); font-size: 13px; box-shadow: inset 0 0 0 1px var(--chat-line); }
.chat-pop .seg button[aria-pressed="true"] { background: linear-gradient(180deg, #9a2a33, var(--chat-red-b)); color: var(--chat-accent-lite); box-shadow: inset 0 0 0 1.5px var(--chat-accent); }
.chat-pop.icard h3 { margin: 0 0 2px; } .chat-pop.icard .rr { font-size: 12px; margin-bottom: 4px; } .chat-pop.icard p { margin: 0; font-size: 13px; }
.chat-modal { position: fixed; inset: 0; z-index: 40; background: rgba(0, 0, 0, .6); display: grid; place-items: center; padding: 10px; }
.chat-modal .dlg { width: min(400px, 100%); max-height: 100%; overflow: auto; padding: 12px 14px; border-radius: 14px; background: linear-gradient(180deg, var(--chat-menu-top), var(--chat-menu-bot)); border: 2px solid var(--chat-accent); box-shadow: 0 14px 34px rgba(0, 0, 0, .6); }
.chat-modal h3 { margin: 0 0 6px; font-size: 16px; font-weight: 600; color: var(--chat-accent-lite); }
.chat-modal label { display: flex; align-items: center; gap: 10px; min-height: 40px; font-size: 14px; }
.chat-modal input[type=radio] { width: 20px; height: 20px; accent-color: #e2b43e; }
.chat-modal .ctx { margin: 6px 0; max-height: 110px; overflow: auto; padding: 6px 8px; border-radius: 8px; background: rgba(0, 0, 0, .35); box-shadow: inset 0 0 0 1px var(--chat-line); font-size: 12px; line-height: 1.45; color: var(--chat-ink-dim); }
.chat-modal .ctx b { color: var(--chat-ink); font-weight: 500; }
.chat-modal .row2 { display: flex; gap: 8px; margin-top: 8px; }
.chat-modal .row2 button { flex: 1; min-height: 44px; border: 0; border-radius: 999px; font-size: 15px; font-weight: 600; }
.chat-modal .gh { background: transparent; box-shadow: inset 0 0 0 2px #a86b12; color: var(--chat-accent-lite); }
.chat-modal .go { background: linear-gradient(180deg, var(--chat-gold-grad-a), var(--chat-accent)); color: var(--chat-dark); box-shadow: inset 0 -3px 0 #a86b12; } .chat-modal .go:disabled { opacity: .4; }
.chat-toast { position: fixed; left: 50%; bottom: calc(env(safe-area-inset-bottom, 0px) + 70px); transform: translate(-50%, 12px); opacity: 0; max-width: calc(100vw - 24px); background: rgba(18, 7, 9, .95); border: 2px solid var(--chat-accent); border-radius: 12px; padding: 6px 16px; font-size: 14px; color: var(--chat-accent-lite); transition: .2s; pointer-events: none; z-index: 50; text-align: center; }
.chat-toast.show { opacity: 1; transform: translate(-50%, 0); }
.chat-toast.gold { color: #ffd35a; border-color: #ffd35a; font-weight: 700; box-shadow: 0 0 14px rgba(255,190,40,.6); }

/* รายการได้รับ (มุมซ้ายบน ข้างกรอบสถานะ) */
#chat-feed { position: fixed; z-index: 3; left: calc(12px + env(safe-area-inset-left)); bottom: calc(var(--chat-above-joy) + 4px); display: flex; flex-direction: column; justify-content: flex-end; gap: 3px; width: min(var(--chat-feed-w), 40vw); max-height: max(56px, calc(100vh - var(--chat-above-joy) - 420px)); overflow: hidden; pointer-events: none; }
.fi { display: flex; align-items: center; gap: 6px; padding: 3px 36px 3px 8px; font-size: 13px; font-weight: 500; color: #fff; text-shadow: 0 0 2px #000, 0 1px 1px #000; background: linear-gradient(90deg, rgba(18, 7, 9, .8), rgba(18, 7, 9, .5) 70%, rgba(18, 7, 9, 0)); animation: chat-fin .2s ease-out; transition: opacity .5s; }
.fi.out { opacity: 0; } .fi.warn { color: var(--chat-warn); }
.fi svg, .fi img { width: 18px; height: 18px; flex: none; }
@keyframes chat-fin { from { opacity: 0; transform: translateX(-10px); } }

/* ฟองคำพูดเหนือหัว (ช่องแมพ) */
.chat-bub { position: fixed; z-index: 4; max-width: 190px; padding: 5px 10px; border-radius: 12px; background: var(--chat-bubble); color: var(--chat-dark); font-size: 13px; line-height: 1.3; font-weight: 500; box-shadow: 0 0 0 2px var(--chat-dark), 0 3px 0 var(--chat-dark); transform: translate(-50%, calc(-100% - 10px)); pointer-events: none; animation: chat-bubin .18s ease-out; transition: opacity .4s; }
.chat-bub::after { content: ""; position: absolute; left: 50%; bottom: -8px; margin-left: -6px; border: 6px solid transparent; border-top-color: var(--chat-dark); }
.chat-bub.out { opacity: 0; }
.chat-bub .bub-x { position: absolute; right: -9px; top: -9px; width: 20px; height: 20px; padding: 0; border-radius: 50%; border: 2px solid var(--chat-dark); background: #fff; color: var(--chat-dark); font: 800 14px/14px sans-serif; text-align: center; cursor: pointer; pointer-events: auto; touch-action: manipulation; }
.chat-bub .bub-x::before { content: ""; position: absolute; inset: -8px; }   /* พื้นที่แตะใหญ่ขึ้น (ปุ่มเล็กบนมือถือ) */
@keyframes chat-bubin { from { opacity: 0; transform: translate(-50%, calc(-100% - 2px)); } }

/* ---- จอเล็ก ---- */
@media (max-height: 450px) { #chat.mc { height: min(var(--chat-mini-h), 150px); } #chat.mf { height: max(150px, min(calc(100vh - 12px), 74vh)); bottom: 6px; } #chat-feed { top: calc(8px + env(safe-area-inset-top)); bottom: auto; justify-content: flex-start; max-height: none; } }
@media (max-width: 760px) and (min-height: 451px) {
  #chat.mc { left: 8px; right: 8px; width: auto; bottom: var(--chat-above-joy); height: 190px; } #chat-coin { left: 8px; bottom: var(--chat-above-joy); }
  #chat.mf { left: 6px; right: 6px; width: auto; bottom: 6px; height: max(240px, min(58%, 560px)); }
}
@media (max-width: 560px) {
  /* หน้าต่างเต็มบนจอแคบ: ช่องพิมพ์ขึ้นแถวบนเต็มความกว้าง ปุ่มช่อง/ไอเทม/ด่วน/ส่งอยู่แถวล่าง (ข้อความช่องพิมพ์ไม่ถูกตัด) */
  #chat.mf .cbar { flex-wrap: wrap; } #chat.mf .cbar .inw { flex: 1 1 100%; order: -1; } #chat.mf .cbar .send { margin-left: auto; }
}
@media (max-width: 560px) { #chat-feed { bottom: auto; justify-content: flex-start; max-height: none; left: 10px; top: calc(var(--top-pad, 10px) + var(--hs-w, 260px) * 187 / 653 + 140px + env(safe-area-inset-top)); width: 62vw; } }
@media (max-width: 900px) and (max-height: 450px) { #chat-feed { bottom: auto; justify-content: flex-start; max-height: none; left: calc(var(--top-pad, 10px) + var(--hs-w, 260px) + 10px + env(safe-area-inset-left)); } }
/* แป้นพิมพ์ขึ้น: อยู่เหนือแป้นพิมพ์ (visualViewport) เห็นช่องพิมพ์ + 3–4 ข้อความล่าสุด */
body.chat-kb #chat { left: 6px; right: 6px; width: auto; bottom: calc(var(--chat-kb) + 6px); height: clamp(120px, calc(var(--chat-vvh) - 12px), 260px); }
body.chat-kb #chat.mf { height: clamp(150px, calc(var(--chat-vvh) - 12px), 340px); }
body.chat-kb #chat .rail { width: 52px; }
/* วิวพอร์ตเตี้ย (แนวนอนมีแป้นพิมพ์): ซ่อนแถบแท็บ/หัว ให้เห็นข้อความ 3–4 บรรทัด + ช่องพิมพ์ */
body.chat-kb-tight #chat .chead, body.chat-kb-tight #chat.mf .top { display: none !important; }
/* จอเตี้ย (มือถือแนวนอน): ปุ่มแชทตอนพับชิดล่างขึ้น 4px ไม่ให้ชนแถวเมนูเหรียญเดิมที่ยื่นลงมาใกล้ (เหนือแถบ EXP ที่ xh ยังเหลือ 4px) */
@media (max-height: 450px) { #chat-coin { bottom: calc(var(--xh, 18px) + 4px + env(safe-area-inset-bottom)); } }
@media (prefers-reduced-motion: reduce) { #chat, #chat * , #chat-coin, .fi, .chat-bub, .chat-toast { animation: none !important; transition: none !important; } }
@media (pointer: coarse) { #chat-feed { display: none !important; } }
`;
