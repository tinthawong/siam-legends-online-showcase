// ฉีดเข้าหน้าตอนสร้างหน้าต่าง · คลาสขึ้นต้น smith- กันชน CSS ของเกม · ภาพ /ui/smith/ (แปลง webp จาก assets ของแพ็ก ขนาดเต็ม → ค่า slice ตามสเปก)
// กรอบ 9-slice / ป้ายหัว / ปุ่มปิด / ลายครีม ใช้ชุดเดียวกับหน้าต่างอื่น (/ui/fps-warning/assets/) · ฟอนต์ Sarabun (var(--font-ui))
// โครง: .smith-fr (กรอบ+ครีม) · .smith-in (หัว NPC + แถบของ · หน้าหลัก/หน้าย่อย) · .smith-dlgw (หน้ายืนยัน/ผล ในหน้าต่าง)
const S = "/ui/smith/", F = "/ui/fps-warning/assets/";
export const SMITH_CSS = `
#enhance-panel.smith { --s: .18; --ink: #3b1f14; --ink-2: #6a4630; --rule: #d9bf8a; --paper: #fffaf0; --gold-3: #fbe6a0;
  position: fixed; left: 50%; top: 50%; right: auto; bottom: auto; transform: translate(-50%, -50%);
  width: min(1060px, calc(100vw - 24px)); height: min(800px, calc(100vh - 36px)); height: min(800px, calc(100dvh - 36px)); max-height: none;
  padding: 0; margin: 0; background: none; border: 0; border-radius: 0; box-shadow: none; overflow: visible;
  font-family: var(--font-ui, Sarabun), Sarabun, sans-serif; font-size: 14px; line-height: 1.45; color: var(--ink); filter: drop-shadow(0 16px 26px rgba(0,0,0,.6)); }
#enhance-panel.smith[hidden] { display: none; }
#enhance-panel.smith *, #enhance-panel.smith *::before, #enhance-panel.smith *::after { box-sizing: border-box; }
#enhance-panel.smith button { font: inherit; }
#enhance-panel.smith button:focus-visible { outline: 2px solid #e9bd55; outline-offset: 2px; }
.smith-fr { position: absolute; inset: 0; z-index: 0; pointer-events: none; border: solid transparent; border-width: calc(300px * var(--s)); border-image: url(${F}frame_9slice.png) 150 round; }
.smith-cream { position: absolute; left: calc(-114px * var(--s)); right: calc(-114px * var(--s)); top: calc(-113px * var(--s)); bottom: calc(-99px * var(--s));
  background: linear-gradient(rgba(248,238,214,.55), rgba(248,238,214,.55)), #f8eed6 url(${F}kranok_cream_tile.jpg) 0 0 / 220px; box-shadow: inset 0 0 26px rgba(120,70,20,.25); }
.smith-plaque { position: absolute; left: 50%; top: -12px; transform: translateX(-50%); z-index: 5; width: 260px; aspect-ratio: 2094 / 443; background: url(${F}title_plaque.png) center / 100% 100% no-repeat;
  display: grid; place-items: center; color: var(--gold-3); font-weight: 800; font-size: 19px; text-shadow: 0 2px 0 #3a0a0c; pointer-events: none; }
#enhance-panel .smith-x { position: absolute; right: -8px; top: -10px; z-index: 6; width: 44px; height: 44px; min-width: 44px; padding: 0; border: 0; border-radius: 50%; background: url(${F}btn_close.png) center / 100% 100% no-repeat; cursor: pointer; font-size: 0; color: transparent; }
#enhance-panel .smith-x::after, #enhance-panel .smith-x .x-ic { display: none !important; }
#enhance-panel .smith-x:hover { filter: brightness(1.1); }
.smith-in { position: relative; z-index: 2; height: 100%; display: flex; flex-direction: column; gap: 12px; padding: 48px 34px 34px; min-height: 0; }

/* ---- หัว: NPC + ชื่อ บนภาพเตาหลอม + แถบของที่มี ---- */
.smith-head { flex: none; display: grid; grid-template-columns: 84px minmax(0, 1fr); gap: 4px 14px; align-items: center; padding: 8px 14px 10px; color: var(--gold-3);
  background: linear-gradient(90deg, rgba(20,10,20,.85), rgba(20,10,20,.35) 60%, rgba(20,10,20,.75)), #2a1417 url(${S}forge_bg.webp) center 55% / cover; box-shadow: inset 0 0 0 1.5px var(--rule); }
.smith-npc { width: 84px; height: 84px; grid-row: span 1; }
.smith-npc img { width: 100%; height: 100%; object-fit: contain; filter: drop-shadow(0 3px 4px rgba(0,0,0,.5)); }
.smith-head h2 { margin: 0; font-size: 22px; line-height: 1.2; color: var(--gold-3); text-shadow: 0 2px 0 #000; }
.smith-head p { margin: 2px 0 0; font-size: 13px; color: #f3e2bd; font-weight: 600; text-shadow: 0 1px 0 #000; }
.smith-wallet { grid-column: 1 / -1; display: flex; gap: 6px; flex-wrap: wrap; }
.smith-coin { display: inline-flex; align-items: center; gap: 5px; padding: 2px 10px 2px 4px; border-radius: 999px; background: var(--paper); box-shadow: inset 0 0 0 1.5px var(--rule);
  color: var(--ink); font-weight: 800; font-size: 13px; font-variant-numeric: tabular-nums; white-space: nowrap; flex: none; }
.smith-coin img { width: 24px; height: 22px; object-fit: contain; }
.smith-coin.zero { color: #9a8670; }

.smith-body { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; gap: 10px; }
.smith-scroll { overflow-y: auto; scrollbar-width: thin; scrollbar-color: #c9a25a transparent; }

/* ---- หน้าหลัก: การ์ดงาน 2 กลุ่ม ---- */
.smith-groups { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; gap: 12px; padding-right: 4px; }
.smith-grp { padding: 8px 12px 12px; background: rgba(255,250,236,.75); box-shadow: inset 0 0 0 1.5px var(--rule), inset 4px 0 0 var(--gc); }
.smith-grp h3 { margin: 0 0 8px; font-size: 16px; color: var(--ink); display: flex; gap: 8px; align-items: baseline; }
.smith-grp h3 small { font-size: 12px; color: var(--ink-2); font-weight: 600; }
.smith-tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; }
.smith-tile { position: relative; display: flex; flex-direction: column; align-items: center; text-align: center; gap: 3px; padding: 10px 8px 9px; cursor: pointer; border: 0; color: var(--ink);
  background: linear-gradient(180deg, #fffdf6, #f6e8c8); box-shadow: inset 0 0 0 1.5px var(--rule), 0 3px 0 #c9ab76; transition: transform .15s;
  clip-path: polygon(0 6px, 6px 0, calc(100% - 6px) 0, 100% 6px, 100% calc(100% - 6px), calc(100% - 6px) 100%, 6px 100%, 0 calc(100% - 6px)); }
.smith-tile:hover:not(:disabled) { transform: translateY(-3px); box-shadow: inset 0 0 0 2px var(--gc), 0 3px 0 #c9ab76; }
.smith-tile .ic { width: 64px; height: 72px; margin-bottom: 6px; flex: none; display: grid; place-items: center; }
.smith-tile .ic img { width: 100%; height: 100%; object-fit: contain; filter: drop-shadow(0 3px 2px rgba(60,20,10,.35)); transition: transform .2s; }
.smith-tile:hover:not(:disabled) .ic img { transform: scale(1.08) rotate(-3deg); }
.smith-tile .ic.lockic { width: 56px; height: 56px; margin: 8px 0; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #c9382c, #6e1417); box-shadow: 0 0 0 2px #e9bd55, 0 0 0 4px #3a0a0c; }
.smith-tile .ic.lockic svg { width: 30px; height: 30px; }
.smith-tile b { font-size: 15px; }
.smith-tile span.d { font-size: 12px; color: var(--ink-2); font-weight: 600; line-height: 1.35; min-height: 2.7em; }
.smith-tile em { white-space: nowrap; font-style: normal; font-size: 11px; font-weight: 800; padding: 1px 10px; border-radius: 999px; background: var(--paper); box-shadow: inset 0 0 0 1px var(--rule); color: var(--ink-2); display: inline-flex; align-items: center; gap: 3px; }
.smith-tile em img { width: 14px; height: 14px; object-fit: contain; }
.smith-tile.lock { filter: grayscale(.85); opacity: .6; cursor: default; }

/* ---- หน้าย่อย ---- */
.smith-sub { flex: 1 1 auto; min-height: 0; display: flex; flex-direction: column; gap: 10px; }
.smith-subhd { flex: none; display: flex; align-items: center; min-height: 46px; }
.smith-back { display: inline-flex; align-items: center; height: 46px; border-style: solid; border-width: 0 16px 0 37px; border-image: url(${S}ui_back.webp) 0 75 0 175 fill / 0 16px 0 37px;
  padding: 5px 12px 0 4px; background: none; color: #ffe9b0; font-size: 14px; font-weight: 800; text-shadow: 0 1px 0 #4a0a04; cursor: pointer; white-space: nowrap; }
.smith-back:hover { filter: brightness(1.12); } .smith-back:active { transform: translateY(1px); }
.smith-en { flex: 1 1 auto; min-height: 0; display: grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); gap: 14px; align-items: stretch; }
.smith-left { min-height: 0; display: flex; flex-direction: column; gap: 8px; overflow-y: auto; overflow-x: hidden; scrollbar-width: thin; scrollbar-color: #c9a25a transparent; }
.smith-stgc { flex: 1 1 260px; min-height: 130px; max-height: 300px; display: flex; flex-direction: column; gap: 8px; }
.smith-ctl { flex: none; display: flex; flex-direction: column; gap: 8px; }
.smith-stg { position: relative; flex: 1 1 auto; min-height: 120px; background: #160c10 url(${S}forge_bg.webp) center / cover; box-shadow: inset 0 0 0 2px #c8932f, 0 0 0 2px #6e1417; overflow: hidden; }
.smith-stgc.mv { flex-basis: 220px; max-height: 250px; }
.smith-piece { position: absolute; left: 50%; top: 44%; transform: translate(-50%, -50%); height: 46%; max-height: 120px; aspect-ratio: 1; filter: drop-shadow(0 0 14px rgba(120,190,255,.8)); }
.smith-piece .islot { width: 100% !important; height: 100% !important; }
.smith-stg .smith-empty { position: absolute; inset: 0; display: grid; place-items: center; padding: 10px; text-align: center; font-weight: 800; color: #f3e2bd; text-shadow: 0 2px 0 #000; background: rgba(0,0,0,.28); }
.smith-lv { position: absolute; left: 50%; bottom: 8px; transform: translateX(-50%); display: flex; align-items: center; gap: 8px; width: max-content; max-width: 94%; height: 44px;
  border-style: solid; border-width: 0 38px 0 40px; border-image: url(${S}ui_bar.webp) 0 135 0 140 fill / 0 38px 0 40px; padding: 3px 4px 0;
  font-weight: 800; font-size: 18px; color: #fff3c8; text-shadow: 0 1px 0 #2a0402, 0 0 6px rgba(0,0,0,.6); white-space: nowrap; filter: drop-shadow(0 4px 6px rgba(0,0,0,.6)); }
.smith-lv .nm { overflow: hidden; text-overflow: ellipsis; min-width: 0; }
.smith-lv b { color: #9dffb8; filter: brightness(1.35) saturate(1.15); text-shadow: -1px -1px 0 #2a0402, 1px -1px 0 #2a0402, -1px 1px 0 #2a0402, 1px 1px 0 #2a0402, 0 2px 0 #2a0402; }
.smith-lv .ar { color: #fbe6a0; }
.smith-stg .fx { position: absolute; inset: 0; pointer-events: none; opacity: 0; }
.smith-stg.ok .fx { animation: smith-fx 1.1s; background: radial-gradient(circle at 50% 44%, rgba(255,240,160,.95), transparent 46%); }
.smith-stg.bad .fx { animation: smith-fx 1.1s; background: radial-gradient(circle at 50% 44%, rgba(255,60,40,.75), transparent 46%); }
@keyframes smith-fx { 30% { opacity: 1; } }
.smith-stg.hit .smith-piece { animation: smith-hit .5s; }
@keyframes smith-hit { 20% { transform: translate(-50%, -50%) scale(1.15); filter: brightness(2); } }
.smith-stg.ok .smith-lv b { display: inline-block; animation: smith-pop .6s; }
@keyframes smith-pop { 30% { transform: scale(1.5); } }
.smith-stg.work .smith-piece { animation: smith-work .4s ease-in-out infinite; }
@keyframes smith-work { 50% { transform: translate(-50%, -50%) scale(1.06); filter: brightness(1.5) drop-shadow(0 0 16px #ffcf6a); } }
.smith-stg .badge { position: absolute; right: 8px; top: 8px; padding: 1px 10px; border-radius: 999px; background: rgba(20,10,20,.7); box-shadow: 0 0 0 1px rgba(233,189,85,.7); color: #fbe6a0; font-size: 12px; font-weight: 800; }

/* หลอดโอกาสสำเร็จ */
.smith-rate { display: flex; align-items: center; gap: 8px; font-weight: 800; }
.smith-rate .rl { font-size: 14px; white-space: nowrap; }
.smith-gauge { position: relative; flex: 1; min-width: 0; height: 40px; }
.smith-gauge::before { content: ""; position: absolute; inset: 0; border-style: solid; border-width: 0 37px 0 38px; border-image: url(${S}ui_gauge.webp) 0 225 0 230 fill / 0 37px 0 38px; }
.smith-gtr { position: absolute; left: 29px; right: 29px; top: 13px; height: 11px; z-index: 1; }
.smith-gf { position: absolute; inset: 0; background: url(${S}ui_gauge_fill.webp) 0 0 / 100% 100% no-repeat; clip-path: inset(0 calc(100% - var(--w)) 0 0); transition: clip-path .35s; }
.smith-gl { position: absolute; top: 0; bottom: 0; background: linear-gradient(180deg, #f4ffc8, #8fea5a 50%, #2f9a3a); box-shadow: 0 0 8px rgba(150,255,110,.9); animation: smith-lk 1s ease-in-out infinite alternate; }
@keyframes smith-lk { to { filter: brightness(1.35); } }
.smith-gb { flex: none; height: 34px; min-width: 72px; border-style: solid; border-width: 0 20px; border-image: url(${S}ui_gauge_badge.webp) 0 110 fill / 0 20px; display: grid; place-items: center; padding-top: 1px; font-size: 15px; font-weight: 800; color: #ffe9b0; text-shadow: 0 1px 0 #2a0402; }

/* วัตถุดิบ: ต้องใช้ / มี */
.smith-req { display: grid; grid-template-columns: repeat(var(--n, 3), minmax(0, 1fr)); gap: 8px; }
.smith-req > div { display: flex; align-items: center; justify-content: space-between; gap: 6px; min-height: 36px; padding: 4px 10px; background: var(--paper); box-shadow: inset 0 0 0 1.5px var(--rule); font-size: 13px; font-weight: 700; min-width: 0; }
.smith-req .k { display: flex; align-items: center; gap: 6px; min-width: 0; overflow: hidden; white-space: nowrap; }
.smith-req .k .t { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.smith-req .k img { width: 26px; height: 24px; object-fit: contain; flex: none; }
.smith-req b { font-variant-numeric: tabular-nums; white-space: nowrap; }
.smith-req b.no { color: #c9382c; }
.smith-req .tmp { font-size: 10.5px; font-weight: 800; color: #8a5a0a; }

/* ยันต์กันลดระดับ / เสริมโชค */
.smith-tal { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.smith-tal label { display: flex; align-items: center; gap: 8px; min-height: 46px; padding: 4px 8px; background: var(--paper); box-shadow: inset 0 0 0 1.5px var(--rule); font-size: 12.5px; font-weight: 700; cursor: pointer; line-height: 1.3; min-width: 0; }
.smith-tal label.on { box-shadow: inset 0 0 0 2px #c8932f; background: #fff6d8; }
.smith-tal label.dis { opacity: .55; cursor: default; }
.smith-tal input { width: 18px; height: 18px; flex: none; accent-color: #a3231f; margin: 0; }
.smith-tal img { width: 32px; height: 32px; object-fit: contain; flex: none; }
.smith-tal span { min-width: 0; } .smith-tal small { display: block; font-size: 11.5px; color: var(--ink-2); font-weight: 600; }
.smith-odds { margin: 0; font-size: 12px; color: var(--ink-2); font-weight: 600; line-height: 1.35; }
.smith-err { margin: 0; padding: 4px 10px; font-size: 13px; font-weight: 800; color: #fff3d6; background: #8a1a14; box-shadow: inset 0 0 0 1.5px #e9bd55; }
.smith-note { margin: 0; padding: 4px 10px; font-size: 13px; font-weight: 800; background: var(--paper); box-shadow: inset 0 0 0 1.5px var(--rule); }
.smith-note.ok { color: #1d6444; } .smith-note.bad { color: #a3303a; }

/* ปุ่มทองหลัก */
.smith-big { width: 100%; height: 60px; flex: none; border-style: solid; border-width: 0 38px 0 40px; border-image: url(${S}ui_btn.webp) 0 160 0 165 fill / 0 38px 0 40px; background: none; border-radius: 0;
  padding: 4px 4px 0; color: #5a1606; font-size: 16px; font-weight: 800; text-shadow: 0 1px 0 rgba(255,245,200,.6); cursor: pointer; display: flex; flex-direction: column; align-items: center; justify-content: center; line-height: 1.15; }
.smith-big small { font-size: 11.5px; font-weight: 700; color: #6a2a10; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
.smith-big:hover:not(:disabled) { filter: brightness(1.08); }
.smith-big:disabled { filter: grayscale(.75) brightness(.85); cursor: not-allowed; }

/* ตารางอุปกรณ์ (ขวา) */
.smith-pick { min-height: 0; display: flex; flex-direction: column; gap: 8px; }
.smith-ptabs { position: relative; flex: none; display: flex; align-items: center; gap: 2px; height: 44px; border-style: solid; border-width: 0 38px 0 40px; border-image: url(${S}ui_bar.webp) 0 135 0 140 fill / 0 38px 0 40px; padding-top: 2px; }
.smith-ptabs::after { content: ""; position: absolute; left: 50%; top: 0; width: 17px; height: 17px; transform: translateX(-50%); background: url(${S}ui_bar_gem.webp) center / contain no-repeat; pointer-events: none; }
.smith-ptabs button, .smith-ptabs span { flex: 1; height: 44px; border: 0; padding: 0 4px; background: none; cursor: pointer; font-weight: 800; font-size: 14px; color: rgba(255,226,160,.62); text-shadow: 0 1px 0 #3a0603; white-space: nowrap; }
.smith-ptabs button[aria-pressed="true"], .smith-ptabs span { color: #fff3c8; text-shadow: 0 0 8px rgba(255,200,90,.85), 0 1px 0 #3a0603; }
.smith-ptabs span { display: grid; place-items: center; cursor: default; font-size: 14.5px; overflow: hidden; text-overflow: ellipsis; }
.smith-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8px; align-content: start; overflow-y: auto; padding: 7px 6px 4px 3px; scrollbar-width: thin; scrollbar-color: #c9a25a transparent; }
.smith-grid.fill { flex: 1 1 0; min-height: 0; }
.smith-grid.two { flex: none; max-height: calc(2 * var(--cell, 76px) + 8px + 6px); }
.smith-it { position: relative; aspect-ratio: 1; min-width: 44px; min-height: 44px; border: 0; padding: 0; background: none; cursor: pointer; display: block; }
.smith-it .islot { width: 100% !important; height: 100% !important; }
.smith-grid { grid-auto-rows: var(--cell, auto); scrollbar-gutter: stable; }   /* กันที่แถบเลื่อนไว้เสมอ: แถบโผล่/หายแล้วช่องกว้างเปลี่ยน วนคำนวณ = ช่องซูมเข้าออกรัว (ผู้ใช้แจ้ง 2026-11-01) */   /* --cell = ความกว้างช่องจริง (enhanceWindow fitRows) · แถวไม่หดจนช่องทับกัน */
.smith-it[aria-pressed="true"] { outline: 3px solid #fbe6a0; outline-offset: 1px; box-shadow: 0 0 12px #ffd86a; }
.smith-it.off { opacity: .5; }
.smith-it .w { position: absolute; left: 2px; top: 2px; z-index: 3; padding: 0 4px; font-size: 10px; font-weight: 800; line-height: 1.5; color: #fff; background: #2f8f5b; pointer-events: none; }
.smith-it .eldot { position: absolute; right: 1px; top: 1px; z-index: 3; width: 22px; height: 22px; object-fit: contain; pointer-events: none; filter: drop-shadow(0 1px 1px #000); }
.smith-hint { margin: 0; padding: 8px; font-size: 13px; font-weight: 700; color: var(--ink-2); grid-column: 1 / -1; }

/* เคลือบธาตุ: เลือกม้วนคาถา 6 ธาตุ */
.smith-sec { margin: 0; font-size: 13px; font-weight: 800; color: var(--ink-2); }
.smith-els { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 6px; }
.smith-elb { display: flex; flex-direction: column; align-items: center; gap: 0; padding: 4px 2px; min-height: 44px; border: 0; cursor: pointer; background: var(--paper); box-shadow: inset 0 0 0 1.5px var(--rule); color: var(--ink); }
.smith-elb img { width: 40px; height: 40px; object-fit: contain; transition: transform .2s; }
.smith-elb b { font-size: 12px; } .smith-elb small { font-size: 11px; color: var(--ink-2); font-weight: 700; }
.smith-elb[aria-pressed="true"] { box-shadow: inset 0 0 0 2px var(--c), 0 0 10px var(--c); background: #fff6e0; }
.smith-elb[aria-pressed="true"] img { transform: scale(1.12) rotate(-6deg); }
.smith-elb:disabled { opacity: .42; cursor: default; }

/* ย้ายตีบวก */
.smith-mvrow { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; gap: 18px; padding: 8px; }
.smith-mvc { display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 8px 10px; background: rgba(20,10,20,.58); box-shadow: 0 0 0 1px rgba(233,189,85,.6); color: #fbe6a0; width: 140px; max-height: 100%; }
.smith-mvc small { font-size: 11px; font-weight: 800; color: #e9d3a0; }
.smith-mvc b { font-size: 12px; text-align: center; line-height: 1.25; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.smith-mvc .sl { width: 60px; height: 60px; flex: none; } .smith-mvc .sl .islot { width: 100% !important; height: 100% !important; }
.smith-mvc .ghost { width: 60px; height: 60px; display: grid; place-items: center; font-size: 26px; font-weight: 800; background: rgba(255,255,255,.1); box-shadow: inset 0 0 0 2px rgba(255,255,255,.3); }
.smith-mvc .smith-pp { font-size: 18px; font-weight: 800; color: #fbe6a0; text-shadow: 0 2px 0 #000; } .smith-mvc .smith-pp b { font-size: 18px; color: #7fe0a0; display: inline; }
.smith-arw { font-size: 28px; font-weight: 800; color: #fbe6a0; text-shadow: 0 0 10px #ffb84a; animation: smith-arw 1.2s ease-in-out infinite; letter-spacing: -6px; }
@keyframes smith-arw { 50% { transform: translateX(6px); } }
.smith-res { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.smith-res > div { padding: 4px 10px; background: var(--paper); box-shadow: inset 0 0 0 1.5px var(--rule); font-size: 12.5px; font-weight: 700; min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.smith-res b { color: #8a1408; } .smith-res b .up { color: #1d8a4a; }
.smith-ygrid { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 5px; flex: none; }
.smith-yc { display: flex; align-items: center; justify-content: center; gap: 4px; height: 44px; padding: 3px 4px 4px; background: var(--paper); box-shadow: inset 0 0 0 1px var(--rule), inset 0 -3px 0 var(--yc); font-weight: 800; color: var(--ink); min-width: 0; }
.smith-yc img { width: 24px; height: 30px; object-fit: contain; flex: none; }
.smith-yc span { display: flex; flex-direction: column; align-items: flex-start; line-height: 1.15; font-size: 11.5px; min-width: 0; }
.smith-yc b { font-size: 13px; color: #8a1408; }
.smith-yc.zero { opacity: .45; filter: grayscale(.6); }
.smith-yc.need { box-shadow: inset 0 0 0 2px #e0a020, inset 0 -3px 0 var(--yc), 0 0 10px rgba(255,200,80,.7); opacity: 1; filter: none; }

/* หน้ายืนยัน / ผล ในหน้าต่าง (ภาพ ui_dlg) */
.smith-dlgw { position: absolute; inset: 0; z-index: 30; display: grid; place-items: center; background: rgba(30,8,8,.55); padding: 8px; }
.smith-dlgw[hidden] { display: none; }
.smith-dlg { position: relative; width: min(480px, 94%); max-height: 100%; display: flex; flex-direction: column; gap: 10px; text-align: center; color: var(--ink);
  border-style: solid; border-width: 66px 52px 58px; border-image: url(${S}ui_dlg.webp) 265 205 230 205 fill / 66px 52px 58px; padding: 0 4px; filter: drop-shadow(0 14px 22px rgba(0,0,0,.55)); }
.smith-dlg::before { content: ""; position: absolute; left: 50%; top: -66px; width: 97px; height: 45px; transform: translateX(-50%); background: url(${S}ui_dlg_crest.webp) center / contain no-repeat; pointer-events: none; }
.smith-crib { align-self: center; margin: -22px 0 0; height: 54px; min-width: 200px; max-width: 100%; border-style: solid; border-width: 0 50px 0 51px; border-image: url(${S}ui_ribbon.webp) 0 305 0 310 fill / 0 50px 0 51px;
  display: flex; align-items: center; justify-content: center; padding: 0 6px; font-size: 18px; font-weight: 800; color: #ffe9b0; text-shadow: 0 1px 0 #3a0603, 0 0 8px rgba(255,190,80,.45); white-space: nowrap; }
.smith-cdiv { height: 22px; width: 82%; align-self: center; background: url(${S}ui_divider.webp) center / contain no-repeat; margin: -4px 0 -2px; flex: none; }
.smith-citems { display: flex; align-items: flex-start; justify-content: center; gap: 10px; }
.smith-cslot { display: flex; flex-direction: column; align-items: center; gap: 4px; width: 110px; }
.smith-cslot .sf { position: relative; width: 76px; height: 73px; background: url(${S}ui_slot.webp) center / 100% 100% no-repeat; display: grid; place-items: center; }
.smith-cslot .sf > div { width: 50px; height: 50px; } .smith-cslot .sf .islot { width: 100% !important; height: 100% !important; }
.smith-cslot .sf > img { width: 50px; height: 50px; object-fit: contain; }
.smith-cslot .cp { position: absolute; right: 5px; bottom: 3px; z-index: 4; font-size: 13px; font-weight: 800; color: #fff; text-shadow: 0 1px 0 #000, 0 0 3px #000; }
.smith-cslot .cp.up { color: #7fe0a0; }
.smith-cslot small { font-size: 12px; font-weight: 700; line-height: 1.3; color: var(--ink); }
.smith-carr { align-self: center; margin-top: -18px; font-size: 22px; font-weight: 900; color: #c8860a; text-shadow: 0 1px 0 #fff3c8; letter-spacing: -6px; padding-right: 6px; }
.smith-ccost { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px 8px; }
.smith-cchip { height: 34px; border-style: solid; border-width: 0 20px; border-image: url(${S}ui_chip.webp) 0 100 fill / 0 20px; display: inline-flex; align-items: center; gap: 5px; padding: 0 2px; font-size: 13px; font-weight: 800; color: var(--ink); white-space: nowrap; }
.smith-cchip img { width: 24px; height: 24px; object-fit: contain; }
.smith-cchip.no { color: #b3261e; }
.smith-dlg p { margin: 0; font-size: 13px; color: var(--ink-2); font-weight: 600; }
.smith-dlg .cline { font-weight: 800; color: #8a1408; font-size: 16px; }
.smith-dlg .cline .mk { margin-right: 6px; }
.smith-dlg.ok .cline { color: #1d6444; } .smith-dlg.shield .cline { color: #2a62b8; }
.smith-crow { display: flex; justify-content: center; gap: 14px; margin-top: 2px; flex-wrap: wrap; }
.smith-crow button { height: 44px; min-width: 128px; border-radius: 0; border-style: solid; border-width: 0 30px; padding: 2px 4px 0; background: none; font-size: 15px; font-weight: 800; cursor: pointer; }
.smith-crow .y { border-image: url(${S}ui_btn_ok.webp) 0 95 fill / 0 30px; color: #5a1606; text-shadow: 0 1px 0 rgba(255,245,200,.6); }
.smith-crow .n { border-image: url(${S}ui_btn_no.webp) 0 95 fill / 0 30px; color: #f3dcc0; text-shadow: 0 1px 0 #2a0604; }
.smith-crow button:hover { filter: brightness(1.1); } .smith-crow button:active { transform: translateY(1px); }
.smith-work { font-weight: 800; color: #8a1408; }

/* ลดการเคลื่อนไหว */
#enhance-panel.smith.smith-rm *, #enhance-panel.smith.smith-rm *::before, #enhance-panel.smith.smith-rm *::after { animation: none !important; transition: none !important; }
@media (prefers-reduced-motion: reduce) { #enhance-panel.smith *, #enhance-panel.smith *::before { animation: none !important; transition: none !important; } }

/* ---- จอเล็ก/มือถือแนวตั้ง: เวทีบน ตารางล่าง · ทั้งหน้าเลื่อนในกรอบ ---- */
@media (max-width: 760px) {
  #enhance-panel.smith { --s: .12; width: calc(100vw - 16px); height: calc(100vh - 64px); height: calc(100dvh - 64px); }
  .smith-plaque { width: 190px; top: -8px; font-size: 16px; }
  #enhance-panel .smith-x { right: -4px; top: -6px; }
  .smith-in { padding: 40px 24px 26px; gap: 8px; }
  .smith-head { grid-template-columns: 52px minmax(0, 1fr); padding: 6px 8px; gap: 4px 10px; }
  .smith-npc { width: 52px; height: 52px; }
  .smith-head h2 { font-size: 18px; } .smith-head p { font-size: 12px; }
  .smith-wallet { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; padding-bottom: 2px; }
  .smith-wallet::-webkit-scrollbar { display: none; }
  .smith-coin { font-size: 12px; } .smith-coin img { width: 20px; height: 18px; }
  .smith-body { overflow-y: auto; overflow-x: hidden; scrollbar-width: thin; }
  .smith-sub { flex: none; min-height: auto; }
  .smith-en { grid-template-columns: minmax(0, 1fr); flex: none; }
  .smith-left { overflow: visible; }
  .smith-stgc, .smith-stgc.mv { flex: none; max-height: none; }
  .smith-stg { flex: none; height: 170px; } .smith-stg.mv { height: 150px; }
  .smith-grid.fill { flex: none; max-height: 320px; }
  .smith-grid { grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px; }
  .smith-req { --n: 2 !important; } .smith-req.n3 > div:first-child { grid-column: 1 / -1; }
  .smith-lv { font-size: 14px; height: 38px; border-width: 0 30px 0 31px; gap: 5px; }
  .smith-els { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .smith-tiles { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  .smith-tile span.d { min-height: 0; }
  .smith-groups { flex: none; padding-right: 0; }
  .smith-mvc { width: 118px; padding: 6px; } .smith-mvrow { gap: 8px; }
  .smith-ygrid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .smith-dlg { border-width: 52px 40px 46px; border-image-width: 52px 40px 46px; }
  .smith-dlg::before { top: -52px; width: 80px; height: 37px; }
  .smith-crib { height: 46px; border-width: 0 42px 0 43px; font-size: 16px; min-width: 170px; }
  .smith-cslot { width: 92px; }
  .smith-crow { gap: 8px; } .smith-crow button { min-width: 108px; }
}
@media (max-width: 440px) { .smith-tal small { display: none; } }
@media (max-width: 380px) { .smith-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); } .smith-tal { grid-template-columns: 1fr; } }

/* ---- คอมจอเตี้ย: หัวเล็กลง ให้เวทีมีที่ ---- */
@media (max-height: 860px) and (min-height: 501px) and (min-width: 761px) {
  .smith-head { grid-template-columns: 56px minmax(0, 1fr); padding: 6px 12px; } .smith-npc { width: 56px; height: 56px; } .smith-head p { display: none; } .smith-head h2 { font-size: 19px; }
  .smith-in { gap: 8px; } .smith-sub { gap: 8px; }
}

/* ---- มือถือแนวนอน (จอเตี้ย): ไม่เต็มจอ · หัวแถวเดียว · เวที | ปุ่ม | ตาราง ---- */
@media (max-height: 500px) and (orientation: landscape) {
  #enhance-panel.smith { --s: .12; width: min(860px, calc(100vw - 96px)); height: calc(100vh - 20px); height: calc(100dvh - 20px); }
  .smith-plaque { width: 170px; top: -8px; font-size: 15px; }
  #enhance-panel .smith-x { right: -4px; top: -6px; }
  .smith-in { padding: 30px 24px 26px; gap: 6px; }
  .smith-head { grid-template-columns: 40px auto minmax(0, 1fr); padding: 3px 8px; gap: 8px; }
  .smith-npc { width: 40px; height: 40px; }
  .smith-head h2 { font-size: 16px; white-space: nowrap; } .smith-head p { display: none; }
  .smith-wallet { grid-column: auto; flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; }
  .smith-wallet::-webkit-scrollbar { display: none; }
  .smith-coin { font-size: 11.5px; padding: 1px 8px 1px 3px; } .smith-coin img { width: 18px; height: 16px; }
  .smith-body { gap: 6px; overflow: hidden; }
  .smith-groups { gap: 6px; }
  .smith-grp { padding: 4px 8px 8px; } .smith-grp h3 { margin: 0 0 4px; font-size: 14px; }
  .smith-tiles { grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px; }
  .smith-tile { flex-direction: row; text-align: left; padding: 4px 6px; gap: 6px; min-height: 52px; }
  .smith-tile .ic { width: 36px; height: 42px; } .smith-tile .ic.lockic { width: 32px; height: 32px; margin: 0; } .smith-tile .ic.lockic svg { width: 18px; height: 18px; }
  .smith-tile span.d, .smith-tile em { display: none; }
  .smith-tile b { font-size: 13px; line-height: 1.2; }
  .smith-sub { gap: 6px; }
  .smith-subhd { min-height: 44px; } .smith-back { height: 44px; }
  .smith-en { grid-template-columns: minmax(0, 1.25fr) minmax(0, .95fr); gap: 8px; }
  .smith-left { display: grid; grid-template-columns: minmax(0, .9fr) minmax(0, 1fr); gap: 8px; overflow: hidden; }
  .smith-stgc { max-height: none; min-height: 0; gap: 6px; }
  .smith-stg { min-height: 0; } .smith-stg.mv { max-height: none; }
  .smith-piece { height: 40%; top: 40%; }
  .smith-ctl { min-height: 0; overflow-y: auto; gap: 6px; scrollbar-width: thin; }
  .smith-lv { font-size: 13px; height: 34px; border-width: 0 26px 0 28px; gap: 4px; bottom: 4px; padding-top: 2px; }
  .smith-rate .rl { display: none; } .smith-gauge { height: 34px; } .smith-gauge::before { border-width: 0 31px 0 32px; } .smith-gtr { left: 24px; right: 24px; top: 11px; height: 9px; }
  .smith-gb { height: 30px; min-width: 58px; font-size: 13px; }
  .smith-req { gap: 5px; } .smith-req .k .t { display: none; }
  .smith-req > div { min-height: 30px; padding: 2px 6px; font-size: 12px; } .smith-req .k img { width: 20px; height: 18px; }
  .smith-tal { gap: 5px; } .smith-tal label { min-height: 44px; padding: 2px 5px; gap: 5px; font-size: 11.5px; } .smith-tal small, .smith-tal .t1 { display: none; } .smith-tal img { width: 26px; height: 26px; }
  .smith-odds { display: none; }
  .smith-big { height: 46px; border-width: 0 29px 0 31px; font-size: 14px; } .smith-big small { font-size: 10.5px; }
  .smith-ptabs { height: 44px; border-width: 0 30px 0 32px; } .smith-ptabs button, .smith-ptabs span { font-size: 13px; }
  .smith-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 5px; }
  .smith-pick.mv .smith-grid { grid-template-columns: repeat(5, minmax(0, 1fr)); }
  .smith-pick.mv .smith-ptabs { height: 32px; } .smith-pick.mv .smith-ptabs span { height: 32px; font-size: 12.5px; }
  .smith-els { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 4px; } .smith-elb img { width: 26px; height: 26px; } .smith-elb { flex-direction: row; gap: 4px; justify-content: center; } .smith-elb b { font-size: 11px; } .smith-elb small { font-size: 10.5px; }
  .smith-sec { display: none; }
  .smith-mvrow { gap: 6px; padding: 4px; } .smith-mvc { width: 92px; padding: 4px; gap: 1px; } .smith-mvc .sl, .smith-mvc .ghost { width: 40px; height: 40px; } .smith-mvc small { font-size: 10px; } .smith-mvc b { font-size: 11px; } .smith-mvc .smith-pp, .smith-mvc .smith-pp b { font-size: 14px; } .smith-arw { font-size: 20px; }
  .smith-res { display: none; }
  .smith-ygrid { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 4px; } .smith-yc { height: 44px; } .smith-yc img { width: 18px; height: 24px; }
  .smith-dlg { width: min(420px, 94%); gap: 6px; border-width: 44px 35px 39px; border-image-width: 44px 35px 39px; }
  .smith-dlg::before { top: -44px; width: 66px; height: 30px; }
  .smith-crib { height: 40px; margin-top: -16px; border-width: 0 37px 0 38px; font-size: 15px; min-width: 150px; }
  .smith-cdiv { height: 14px; }
  .smith-cslot .sf { width: 56px; height: 54px; } .smith-cslot .sf > div, .smith-cslot .sf > img { width: 36px; height: 36px; } .smith-cslot small { font-size: 11px; }
  .smith-cchip { height: 30px; font-size: 12px; } .smith-cchip img { width: 20px; height: 20px; }
  .smith-dlg .cline { font-size: 14px; }
}

/* ==== หน้ารีออฟ (แพ็ก "หน้ารีออฟ": ui_showcase / ui_optrow / ui_vgauge / ui_lockslot / ui_btn_red / ui_infostrip / gem_t1..4 · slice ตามสเปก = พิกเซลไฟล์เต็ม) ==== */
.smith-en.rr { grid-template-columns: minmax(0, 2.2fr) minmax(0, 1fr); }
.smith-en.rr .smith-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.smith-rr { display: grid; grid-template-columns: 168px minmax(0, 1fr); gap: 12px; align-items: start; }
.smith-show { position: relative; width: 100%; aspect-ratio: 577 / 843; background: url(${S}ui_showcase.webp) 0 0 / 100% 100% no-repeat; }
.smith-show .eq { position: absolute; left: 50%; top: 17%; transform: translateX(-50%); width: 60px; height: 60px; filter: drop-shadow(0 6px 6px rgba(80,30,0,.45)); }
.smith-show .eq .islot { width: 100% !important; height: 100% !important; }
.smith-show .nm { position: absolute; left: 12%; right: 12%; top: 58%; text-align: center; font-weight: 800; font-size: 14px; line-height: 1.25; color: #b4520c; overflow-wrap: anywhere; }
.smith-show .nm small { display: block; margin-top: 2px; font-size: 11.5px; color: var(--ink-2); font-weight: 700; }
.smith-show .sodds { position: absolute; left: 12%; right: 12%; top: 79%; margin: 0; text-align: center; font-size: 11.5px; line-height: 1.3; font-weight: 700; color: var(--ink-2); }
.smith-opts { display: flex; flex-direction: column; gap: 6px; min-width: 0; }
.smith-opt { display: grid; grid-template-columns: minmax(64px, .7fr) minmax(170px, 2fr) auto auto; gap: 6px; align-items: center; height: 56px;
  border-style: solid; border-width: 0 19px 0 28px; border-image: url(${S}ui_optrow.webp) 0 75 0 110 fill / 0 19px 0 28px; padding: 0 0 0 8px; }
.smith-opt .nm { font-size: 14.5px; font-weight: 800; color: var(--ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
.smith-opt .vl { display: flex; align-items: center; gap: 6px; min-width: 0; }
.smith-opt .val { flex: none; display: inline-flex; align-items: center; gap: 3px; min-width: 84px; font-weight: 800; font-size: 14px; font-variant-numeric: tabular-nums; white-space: nowrap; }
.smith-opt .val small { font-size: 12px; color: var(--ink-2); font-weight: 700; }
.smith-opt .gem { width: 24px; height: 24px; flex: none; }
.smith-vg { position: relative; flex: 1; min-width: 40px; height: 20px; }
.smith-vg::before { content: ""; position: absolute; inset: 0; border-style: solid; border-width: 0 21px; border-image: url(${S}ui_vgauge.webp) 0 95 fill / 0 21px; pointer-events: none; }
.smith-vgf { position: absolute; left: 18px; right: 18px; top: 6px; height: 8px; z-index: 1; background: url(${S}ui_vgauge_fill.webp) 0 0 / 100% 100% no-repeat; clip-path: inset(0 calc(100% - var(--w)) 0 0); }
.t-low .smith-vgf { filter: grayscale(1) brightness(.85); }
.t-mid .smith-vgf { filter: hue-rotate(185deg) saturate(1.6) brightness(1.05); }
.t-max .smith-vgf { animation: smith-vgm 1s ease-in-out infinite alternate; }
@keyframes smith-vgm { to { filter: brightness(1.5) saturate(1.3); } }
.smith-opt.t-low .val { color: #6a5d52; } .smith-opt.t-mid .val { color: #2a62b8; } .smith-opt.t-high .val { color: #b07a10; }
.smith-opt.t-max .val { color: #d25a0a; text-shadow: 0 0 6px rgba(255,200,80,.8); }
.smith-opt.t-max .gem, .smith-tiers .tc.t-max img { animation: smith-gp 1s ease-in-out infinite alternate; }
@keyframes smith-gp { to { filter: drop-shadow(0 0 6px #ffcc44) brightness(1.2); } }
.smith-opt.locked { filter: drop-shadow(0 0 6px rgba(255,190,60,.85)); }
.smith-opt.flash { animation: smith-fl .8s; }
@keyframes smith-fl { 0% { filter: brightness(1.5) drop-shadow(0 0 10px #ffd86a); } }
.smith-lk { width: 44px; height: 44px; flex: none; padding: 7px; border: 0; border-radius: 0; cursor: pointer; background: url(${S}ui_lockslot.webp) center / 100% 100% no-repeat; filter: grayscale(.85) opacity(.7); transition: filter .2s, transform .15s; }
.smith-lk img { width: 100%; height: 100%; object-fit: contain; display: block; }
.smith-lk:hover:not(:disabled) { filter: grayscale(.3); }
.smith-lk.on { filter: drop-shadow(0 0 6px #ffcc55); transform: scale(1.06); }
.smith-lk:disabled { cursor: default; }
.smith-rbtn { height: 44px; flex: none; border: 0; padding: 0; background: none; cursor: pointer; display: grid; align-items: center; }
.smith-rbtn .f { height: 36px; display: inline-flex; align-items: center; gap: 4px; border-style: solid; border-width: 0 22px; border-image: url(${S}ui_btn_red.webp) 0 90 fill / 0 22px; padding: 2px 2px 0;
  color: #ffe9b0; font-size: 13px; font-weight: 800; text-shadow: 0 1px 0 #2a0402; white-space: nowrap; }
.smith-rbtn .f img { width: 18px; height: 18px; object-fit: contain; }
.smith-rbtn:hover:not(:disabled) .f { filter: brightness(1.1); } .smith-rbtn:active:not(:disabled) .f { transform: translateY(1px); }
.smith-rbtn:disabled { cursor: not-allowed; } .smith-rbtn:disabled .f { filter: grayscale(.8) brightness(.85); }
.smith-rfoot { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 10px; margin-top: 2px; }
.smith-tiers { flex: 1 1 auto; display: grid; grid-template-columns: repeat(4, auto); column-gap: 12px; row-gap: 1px; justify-content: start; }
.smith-tiers .tl { grid-column: 1 / -1; font-size: 13px; font-weight: 800; color: var(--ink-2); }
.smith-tiers .tc { display: inline-flex; align-items: center; gap: 4px; }
.smith-tiers .tc img { width: 30px; height: 30px; flex: none; }
.smith-tiers .tc > span { display: flex; flex-direction: column; line-height: 1.1; font-size: 12px; font-weight: 800; color: var(--ink-2); }
.smith-tiers .tc b { font-size: 14px; }
.smith-tiers .tc.t-low b { color: #6a5d52; } .smith-tiers .tc.t-mid b { color: #2a62b8; } .smith-tiers .tc.t-high b { color: #b07a10; } .smith-tiers .tc.t-max b { color: #d25a0a; }
.smith-rfoot .smith-big { flex: 1 1 240px; width: auto; }
.smith-info { position: relative; display: flex; align-items: center; min-height: 56px; border-style: solid; border-width: 0 25px 0 43px; border-image: url(${S}ui_infostrip.webp) 0 105 0 175 fill / 0 25px 0 43px;
  padding: 2px 6px 0 10px; font-size: 12.5px; font-weight: 700; color: var(--ink); line-height: 1.25; }   /* ข้อความยาว 2 บรรทัด: สูง 56 ให้พื้นกระดาษพอ (ภาพยืดแนวตั้งเล็กน้อย) */
.smith-info .im { position: absolute; left: -33px; top: 50%; width: 26px; height: 26px; transform: translateY(-50%); display: grid; place-items: center; }
.smith-info .im img { width: 26px; height: 26px; object-fit: contain; filter: drop-shadow(0 1px 1px rgba(0,0,0,.5)); }
.smith-dlg .cline .gem { width: 24px; height: 24px; vertical-align: -6px; margin-right: 4px; }
.smith-toast { position: absolute; left: 50%; bottom: 22px; z-index: 40; transform: translate(-50%, 20px); opacity: 0; max-width: calc(100% - 40px); padding: 8px 16px; background: #6e1417; color: #fbe6a0;
  font-weight: 800; font-size: 14px; text-align: center; box-shadow: 0 0 0 2px #c8932f, 0 6px 14px rgba(0,0,0,.45); transition: opacity .3s, transform .3s; pointer-events: none; }
.smith-toast.on { opacity: 1; transform: translate(-50%, 0); }

/* หน้ารีออฟ จอแคบ/มือถือ: แถวออฟ 2 บรรทัด (ชื่อ · ล็อค · รีแถวนี้ / ค่า + หลอด) ใช้ ui_optrow แบบ 9-slice */
@media (max-width: 760px), (max-height: 500px) and (orientation: landscape) {
  .smith-opt { height: auto; grid-template-columns: minmax(0, 1fr) auto auto; grid-template-areas: "nm lk rb" "vl vl vl"; row-gap: 0; column-gap: 4px;
    border-width: 14px 19px 14px 28px; border-image: url(${S}ui_optrow.webp) 70 75 70 110 fill / 14px 19px 14px 28px; padding: 0 0 0 6px; }
  .smith-opt .nm { grid-area: nm; } .smith-opt .vl { grid-area: vl; padding-right: 4px; } .smith-opt .smith-lk { grid-area: lk; } .smith-opt .smith-rbtn { grid-area: rb; }
  .smith-info { border-width: 8px 25px 8px 43px; border-image: url(${S}ui_infostrip.webp) 40 105 40 175 fill / 8px 25px 8px 43px; padding: 0 4px 0 8px; font-size: 12px; }
}
@media (max-width: 760px) {
  .smith-en.rr { grid-template-columns: minmax(0, 1fr); }
  .smith-rr { grid-template-columns: minmax(0, 1fr); }
  .smith-show { width: 180px; justify-self: center; }
  .smith-tiers { grid-template-columns: repeat(4, minmax(0, 1fr)); width: 100%; column-gap: 6px; }
  .smith-tiers .tc img { width: 26px; height: 26px; }
  .smith-rfoot .smith-big { flex: 1 1 100%; }
  .smith-en.rr .smith-grid { grid-template-columns: repeat(5, minmax(0, 1fr)); }
}
@media (max-height: 500px) and (orientation: landscape) {
  .smith-en.rr { grid-template-columns: minmax(0, 1.4fr) minmax(0, .8fr); }
  .smith-en.rr .smith-left { display: block; overflow-y: auto; }
  .smith-rr { grid-template-columns: 100px minmax(0, 1fr); gap: 8px; }
  .smith-show .eq { width: 38px; height: 38px; }
  .smith-show .nm { font-size: 11px; top: 56%; } .smith-show .nm small { font-size: 9.5px; }
  .smith-show .sodds { display: none; }   /* เบี้ยต่อครั้งอยู่ในปุ่มรีทั้งหมดแล้ว */
  .smith-opt .nm { font-size: 13px; } .smith-opt .val { font-size: 13px; min-width: 70px; } .smith-opt .gem { width: 20px; height: 20px; }
  .smith-tiers .tl { display: none; } .smith-tiers { column-gap: 8px; } .smith-tiers .tc img { width: 22px; height: 22px; } .smith-tiers .tc > span { font-size: 11px; } .smith-tiers .tc b { font-size: 12px; }
  .smith-rfoot .smith-big { flex: 1 1 100%; }
  .smith-info { font-size: 11.5px; }
  .smith-en.rr .smith-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}

/* ==== แพ็ก blacksmith v2 (รอบ 2): แถบโอกาส ui_chance_frame · ป้ายค่าใช้จ่าย ui_cost_plate · ตีออโต้ · เลื่อนคุณภาพ · ใส่/ถอดการ์ด · ถอดธาตุ ==== */
/* การ์ดงานถอดธาตุ: ไอคอนเคลือบธาตุจาง + ป้ายลบแดง */
.smith-tile .ic.unel { position: relative; } .smith-tile .ic.unel img { filter: saturate(.35) brightness(.95) drop-shadow(0 3px 2px rgba(60,20,10,.35)); }
.smith-tile .ic.unel::after { content: ""; position: absolute; right: -2px; bottom: 2px; width: 22px; height: 22px; border-radius: 50%; background: radial-gradient(circle at 40% 35%, #ff7a5a, #a3231f 70%); box-shadow: 0 0 0 2px #fbe6a0, 0 2px 4px rgba(0,0,0,.4); }
.smith-tile .ic.unel::before { content: ""; position: absolute; right: 3px; bottom: 11.5px; width: 12px; height: 3px; border-radius: 2px; background: #fff; z-index: 1; }

/* แถบโอกาสสำเร็จ: ui_chance_frame 0 190 0 480 / 0 23px 0 59px round · สูง 64 · ไส้ลาวาในร่อง (บน 24px สูง 18px) · ตัวเลข % กลางวงกลมซ้าย */
.smith-ch { position: relative; flex: none; height: 64px; border-style: solid; border-width: 0 23px 0 59px; border-image: url(${S}ui_chance_frame.webp) 0 190 0 480 fill / 0 23px 0 59px round; }
.smith-ch .tr { position: absolute; left: -1px; right: -1px; top: 24px; height: 18px; overflow: hidden; border-radius: 9px; }
.smith-ch .tr .f { position: absolute; left: 0; top: 0; bottom: 0; background: url(${S}ui_chance_fill.webp) left center / 100% 100% no-repeat; filter: drop-shadow(0 0 4px rgba(255,140,40,.8)); transition: width .4s; }
.smith-ch .tr .smith-gl { position: absolute; top: 0; bottom: 0; background: linear-gradient(180deg, #f4ffc8, #8fea5a 50%, #2f9a3a); box-shadow: 0 0 8px rgba(150,255,110,.9); animation: smith-lk 1s ease-in-out infinite alternate; }
.smith-ch .pct { position: absolute; left: -43px; top: 34px; width: 36px; transform: translateY(-50%); text-align: center; line-height: 1; font-size: 13px; letter-spacing: -.3px; font-weight: 800; color: #fff3c8; text-shadow: 0 0 6px rgba(255,120,60,.9), 0 1px 0 #3a0603; white-space: nowrap; }
.smith-ch .lab { position: absolute; right: 8px; top: 24px; height: 18px; display: flex; align-items: center; font-size: 12px; font-weight: 800; color: #fff3c8; text-shadow: 0 1px 2px #000, 0 0 4px #000; white-space: nowrap; }
.smith-stg.gr.go ~ .smith-ch .tr .f, .smith-ctl .smith-ch.go .tr .f { animation: smith-gg .35s ease-in-out infinite alternate; }
@keyframes smith-gg { to { filter: drop-shadow(0 0 10px #ffd24a) brightness(1.3); } }

/* ป้ายวัตถุดิบ/ค่าใช้จ่าย: ui_cost_plate 0 195 0 600 / 0 18px 0 55px · สูง 56 · ไอคอนกลางช่องกลมซ้าย (ศูนย์กลางห่างขอบซ้าย 33px) */
.smith-req { display: grid; grid-template-columns: repeat(var(--n, 3), minmax(0, 1fr)); gap: 6px 8px; }
.smith-req > .smith-cost { position: relative; display: flex; align-items: center; justify-content: space-between; gap: 4px; min-width: 0; height: 56px; min-height: 56px; padding: 0 10px 0 2px; background: none; box-shadow: none;
  border-style: solid; border-width: 0 18px 0 55px; border-image: url(${S}ui_cost_plate.webp) 0 195 0 600 fill / 0 18px 0 55px; color: var(--ink); font-size: 13px; font-weight: 700; }
.smith-cost .ic { position: absolute; left: -35px; top: 50%; width: 26px; height: 26px; transform: translateY(-50%); object-fit: contain; filter: drop-shadow(0 1px 1px rgba(0,0,0,.55)); }
.smith-cost .k { display: flex; flex-direction: column; min-width: 0; overflow: hidden; line-height: 1.15; }
.smith-cost .k .t { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; color: var(--ink-2); }
.smith-cost b { flex: none; font-size: 15px; font-variant-numeric: tabular-nums; white-space: nowrap; }
.smith-cost b.no { color: #c9382c; }
.smith-cost .tmp { font-size: 10.5px; font-weight: 800; color: #8a5a0a; }
/* 3 ป้าย (ตีบวก): ชื่อบรรทัดบน ค่าบรรทัดล่าง ให้พอในช่องแคบ */
.smith-req.n3 > .smith-cost { flex-direction: column; align-items: flex-start; justify-content: center; gap: 0; }
.smith-req.n3 .smith-cost b { font-size: 14px; }

/* ปุ่มทอง: ข้อความยาวขึ้นบรรทัดใหม่ได้ · ปุ่มแดง "หยุดตีออโต้" (ui_btn_red 0 90 fill / 0 39px) */
.smith-big.wrap { white-space: normal; text-align: center; line-height: 1.15; }
.smith-big.stop { border-width: 0 39px; border-image: url(${S}ui_btn_red.webp) 0 90 fill / 0 39px; color: #fff3c8; text-shadow: 0 1px 0 #3a0603; }
.smith-big.stop small { color: #f3dcc0; }

/* ตีออโต้ (กล่องเหนือปุ่มตีบวก) */
.smith-auto { flex: none; display: flex; flex-wrap: wrap; align-items: center; gap: 0 12px; padding: 0 10px; background: var(--paper); box-shadow: inset 0 0 0 1.5px var(--rule); }
.smith-auto.on { background: #fff6d8; box-shadow: inset 0 0 0 2px #c8932f; }
.smith-auto label { display: flex; align-items: center; gap: 6px; min-height: 44px; cursor: pointer; }
.smith-auto .ac { font-size: 14px; color: #8a1408; }
.smith-auto input { width: 18px; height: 18px; flex: none; margin: 0; accent-color: #a3231f; }
.smith-auto .ato { display: flex; align-items: center; gap: 2px; font-size: 13px; font-weight: 700; color: var(--ink-2); }
.smith-auto .ato > span { margin-right: 4px; white-space: nowrap; }
.smith-auto .ab { position: relative; width: 44px; height: 44px; flex: none; border: 0; padding: 0; background: none; cursor: pointer; color: #fff3c8; font-size: 18px; font-weight: 800; line-height: 1; }
.smith-auto .ab::before { content: ""; position: absolute; left: 8px; top: 8px; width: 28px; height: 28px; border-radius: 6px; background: linear-gradient(180deg, #c9382c, #6e1417); box-shadow: 0 2px 0 #3a0a0c; z-index: -1; }
.smith-auto .ab { z-index: 0; }
.smith-auto .ab:disabled { opacity: .45; filter: grayscale(.8); cursor: not-allowed; }
.smith-auto .tv { min-width: 46px; text-align: center; font-size: 17px; color: #8a1408; padding: 1px 6px; border-radius: 6px; background: #fffaf0; box-shadow: inset 0 0 0 1.5px #c9ab76; font-variant-numeric: tabular-nums; }
.smith-auto .as { font-size: 12.5px; font-weight: 700; color: var(--ink-2); }
.smith-auto .as input { width: 16px; height: 16px; }
.smith-auto .alog { flex-basis: 100%; display: flex; flex-wrap: wrap; align-items: center; gap: 2px 4px; padding-bottom: 4px; font-size: 12.5px; font-weight: 700; color: var(--ink-2); }
.smith-auto .alog b { color: var(--ink); } .smith-auto .alog .g { color: #2f7a3e; } .smith-auto .alog .r { color: #b3261e; }
.smith-auto .alog em { font-style: normal; color: #8a1408; margin-left: 4px; }
.smith-auto .spin { width: 12px; height: 12px; border-radius: 50%; border: 2px solid #e0b860; border-top-color: #8a1408; animation: smith-spin .7s linear infinite; margin-right: 2px; }
@keyframes smith-spin { to { transform: rotate(360deg); } }

/* ขีดการ์ดที่มุมช่องอุปกรณ์ (หน้าใส่/ถอดการ์ด): ว่าง = ขีดโปร่ง · ใส่แล้ว = ขีดทอง */
.smith-it .sk { position: absolute; right: 4px; bottom: 4px; z-index: 3; width: 7px; height: 11px; background: rgba(0,0,0,.4); box-shadow: 0 0 0 1px #fbe6a0; pointer-events: none; }
.smith-it .sk.f { background: #fbe6a0; box-shadow: 0 0 0 1px #6e3a0a, 0 0 6px #ffd86a; }

/* เลื่อนคุณภาพ: ตอนนี้ ❯❯ ถ้าสำเร็จ · รอผล = แสงแดงเต้น + หินแดงบินเข้า */
.smith-stg.gr .smith-mvc .sl { width: 64px; height: 64px; }
.smith-stg.gr.go .smith-mvc:first-child .sl { animation: smith-grsh .12s linear infinite; }
@keyframes smith-grsh { 25% { transform: translate(-2px, 1px); } 75% { transform: translate(2px, -1px); } }
.smith-stg.gr.go .fx { opacity: 1; background: radial-gradient(circle at 50% 50%, rgba(255,60,40,.55), transparent 55%); animation: smith-grp .5s ease-in-out infinite alternate; }
@keyframes smith-grp { to { opacity: .35; } }
.smith-stg.gr.ok .fx { background: radial-gradient(circle at 50% 50%, rgba(255,80,60,.95), rgba(255,210,120,.5) 30%, transparent 60%); }
.smith-stg .rsfly { position: absolute; left: 50%; top: 50%; width: 46px; height: 46px; margin: -23px; opacity: 0; pointer-events: none; }
.smith-stg.gr.go .rsfly { animation: smith-rsin 1.2s ease-in forwards; }
@keyframes smith-rsin { 0% { opacity: 0; transform: translate(0, 70px) scale(.6); } 30% { opacity: 1; } 100% { opacity: 0; transform: translate(-95px, 0) scale(.3); } }
.smith-glog { margin: 0; font-size: 12px; font-weight: 700; color: var(--ink-2); text-align: center; }
.smith-glog .ok { color: #2f7a3e; } .smith-glog .no { color: #b3261e; }

/* ใส่/ถอดการ์ด: เวทีแท่น ui_card_altar (1688:837 ไม่ยืด) · ป้ายการ์ด ui_card_info (2138:654 ไม่ยืด) */
.smith-stgc.cdc { flex-basis: 230px; max-height: 280px; }
.smith-stg.cd { container-type: size; }
.smith-ename { position: absolute; left: 0; right: 0; top: 6px; z-index: 2; text-align: center; font-size: 13.5px; font-weight: 800; color: #fff3c8; text-shadow: 0 1px 2px #000, 0 0 6px #000; line-height: 1.2; padding: 0 8px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.smith-ename small { display: block; font-size: 11px; color: #e9d3a0; }
.smith-altar { position: absolute; left: 50%; bottom: 3%; transform: translateX(-50%); width: min(96cqw, calc(80cqh * 1688 / 837)); aspect-ratio: 1688 / 837; background: url(${S}ui_card_altar.webp) center / 100% 100% no-repeat; }
.smith-altar .ped { position: absolute; left: 16.1%; width: 17.8%; bottom: 56%; display: flex; justify-content: center; animation: smith-pfl 2.4s ease-in-out infinite; }
@keyframes smith-pfl { 50% { transform: translateY(-4px); } }
.smith-altar .ped .eq { width: min(62px, 72%); aspect-ratio: 1; filter: drop-shadow(0 6px 6px rgba(80,30,0,.5)); }
.smith-altar .ped .eq .islot { width: 100% !important; height: 100% !important; }
.smith-altar .cw { position: absolute; left: 68.1%; top: 17.9%; width: 17.2%; height: 46%; display: grid; place-items: center; }
.smith-altar .cw img { width: 100%; height: 100%; object-fit: contain; display: block; }
.smith-altar .cw.empty img { animation: smith-ce 1.6s ease-in-out infinite alternate; }
@keyframes smith-ce { to { filter: brightness(1.18) drop-shadow(0 0 6px #ffd86a); } }
.smith-stg.cd.ok .cw { animation: smith-cin .7s; } @keyframes smith-cin { 0% { transform: translateY(-60px) scale(1.3); filter: brightness(2); } 100% { transform: none; } }
.smith-stg.cd.out .cw { animation: smith-cout .7s; } @keyframes smith-cout { 50% { transform: translateY(-30px) rotate(-8deg); filter: brightness(1.8); } 100% { transform: none; } }
.smith-cinfo { position: relative; flex: none; width: 100%; max-width: 440px; align-self: center; aspect-ratio: 2138 / 654; background: url(${S}ui_card_info.webp) center / 100% 100% no-repeat; color: var(--ink); container-type: inline-size; }
.smith-cinfo .pic { position: absolute; left: 10%; top: 30%; width: 13%; height: 51%; display: grid; place-items: center; }
.smith-cinfo .pic img { height: 100%; max-width: 100%; object-fit: contain; }
.smith-cinfo .rib { position: absolute; left: 34.6%; width: 35.1%; top: 16.5%; height: 14.5%; display: flex; align-items: center; justify-content: center; gap: 4px; font-size: clamp(10px, 3.1cqw, 13px); font-weight: 800; color: #fff3c8; text-shadow: 0 1px 0 #3a0603; white-space: nowrap; overflow: hidden; }
.smith-cinfo .rib .cn { overflow: hidden; text-overflow: ellipsis; min-width: 0; }
.smith-cinfo .rib .st { flex: none; font-size: .85em; color: #ffd24a; letter-spacing: -1px; } .smith-cinfo .rib .st.s6 { color: #ff7a5a; }
.smith-cinfo .tx { position: absolute; left: 26%; right: 12%; top: 37%; bottom: 17%; display: flex; flex-wrap: wrap; align-content: center; gap: 1px 12px; font-size: clamp(10.5px, 3cqw, 12.5px); font-weight: 800; color: #1d6444; line-height: 1.25; overflow: hidden; }
.smith-cinfo .tx span::before { content: "✦ "; color: #c8932f; }
.smith-cinfo .tx.msg { color: var(--ink-2); } .smith-cinfo .tx.msg span::before { content: none; }
.smith-cinfo .tx .bad { color: #b3261e; }
/* ตารางการ์ดในกระเป๋า (สัดส่วนการ์ด 200:294) */
.smith-cgrid { grid-template-columns: repeat(5, minmax(0, 1fr)); }
.smith-cc { position: relative; border: 0; padding: 0; cursor: pointer; min-width: 44px; min-height: 44px; background: #2a1010; box-shadow: 0 0 0 1.5px var(--rule); }
.smith-cc img { width: 100%; height: 100%; object-fit: cover; display: block; }
.smith-cc .n { position: absolute; right: 2px; top: 2px; min-width: 18px; padding: 0 4px; font-size: 11px; font-weight: 800; color: #fff; background: #a3231f; border-radius: 9px; text-align: center; }
.smith-cc[aria-pressed="true"] { box-shadow: 0 0 0 3px #fbe6a0, 0 0 12px #ffd86a; }
.smith-cc.no { opacity: .35; }
.smith-cslot.card .sf > img { width: 40px; height: 58px; object-fit: contain; }

/* ถอดธาตุ: 2 แบบ · ม้วนคาถาลอยออกตอนเก็บคืน */
.smith-umode { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; flex: none; }
.smith-um { position: relative; display: flex; flex-direction: column; gap: 1px; text-align: left; padding: 6px 10px; min-height: 44px; border: 0; cursor: pointer; background: var(--paper); color: var(--ink); box-shadow: inset 0 0 0 1.5px var(--rule); }
.smith-um b { font-size: 13.5px; } .smith-um .d { font-size: 12px; color: var(--ink-2); font-weight: 600; line-height: 1.3; padding-right: 30px; }
.smith-um.on { background: #fff6e0; box-shadow: inset 0 0 0 2px #c8932f, 0 0 0 2px #a3231f; }
.smith-um .tg { align-self: flex-start; font-size: 10.5px; font-weight: 800; padding: 0 6px; border-radius: 3px; background: #a3231f; color: #fff6e0; }
.smith-um .tg.g { background: #2f7a3e; }
.smith-um .ym { position: absolute; right: 6px; top: 6px; width: 30px; height: 30px; object-fit: contain; }
.smith-um:disabled { opacity: .6; cursor: default; }
.smith-stg.un.ok .smith-piece { animation: smith-unel 1s; }
@keyframes smith-unel { 0% { filter: drop-shadow(0 0 22px var(--elc, #fff)) brightness(1.6); } 60% { filter: drop-shadow(0 0 30px #fff) brightness(2); } 100% { filter: none; } }
.smith-stg .orb { position: absolute; left: 50%; top: 44%; width: 44px; height: 44px; margin: -22px; opacity: 0; pointer-events: none; animation: smith-orb 1s ease-out; }
@keyframes smith-orb { 0% { opacity: 1; transform: translate(0, 0) scale(.6); } 100% { opacity: 0; transform: translate(110px, -60px) scale(1.2); } }
.smith-lv s { opacity: .7; }

@media (max-width: 760px) {
  .smith-req.n3 { --n: 3 !important; }
  .smith-req.n3 > div:first-child { grid-column: auto; }
  .smith-req > .smith-cost { border-width: 0 14px 0 48px; border-image-width: 0 14px 0 48px; height: 49px; min-height: 49px; }
  .smith-cost .ic { left: -31px; width: 22px; height: 22px; }
  .smith-ch .lab { font-size: 11px; }
  .smith-stgc.cdc { flex: none; } .smith-stg.cd { height: 200px; } .smith-stg.mv.gr { height: 186px; }
  .smith-cgrid { grid-template-columns: repeat(5, minmax(0, 1fr)); }
  .smith-grid.smith-cgrid.fill { max-height: 300px; }
}
@media (max-width: 520px) { .smith-umode { grid-template-columns: 1fr; } .smith-req.n3 { --n: 1 !important; } .smith-req.n3 > .smith-cost { flex-direction: row; align-items: center; justify-content: space-between; } }
@media (max-height: 500px) and (orientation: landscape) {
  .smith-ch { height: 48px; border-width: 0 17px 0 44px; border-image-width: 0 17px 0 44px; }
  .smith-ch .tr { top: 18px; height: 13px; } .smith-ch .pct { left: -33px; top: 25px; width: 28px; font-size: 11px; } .smith-ch .lab { top: 18px; height: 13px; font-size: 10.5px; }
  .smith-req { --n: 1 !important; gap: 4px; }   /* ช่องควบคุมแคบ: ป้ายเรียงแถวละใบ */
  .smith-req.n3 > .smith-cost { flex-direction: row; align-items: center; justify-content: space-between; }
  .smith-req > .smith-cost { height: 44px; min-height: 44px; border-width: 0 14px 0 43px; border-image-width: 0 14px 0 43px; font-size: 12px; }
  .smith-cost .ic { left: -28px; width: 20px; height: 20px; } .smith-cost b { font-size: 13px; } .smith-req .smith-cost .k .t { display: block; font-size: 10.5px; }
  .smith-req.n3 > .smith-cost .k .t { display: block; }
  /* ป้ายการ์ดในช่องแคบ: กล่องกระดาษธรรมดา (ภาพป้ายเล็กจนอ่านไม่ออก) */
  .smith-cinfo { aspect-ratio: auto; background: var(--paper); box-shadow: inset 0 0 0 1.5px #c8932f; display: grid; grid-template-columns: 34px minmax(0, 1fr); grid-template-rows: auto auto; gap: 0 6px; padding: 4px 6px; container-type: normal; }
  .smith-cinfo .pic, .smith-cinfo .rib, .smith-cinfo .tx { position: static; width: auto; height: auto; }
  .smith-cinfo .pic { grid-row: 1 / 3; width: 34px; height: 50px; } .smith-cinfo .pic img { width: 100%; height: 100%; }
  .smith-cinfo .rib { justify-content: flex-start; color: #8a1408; text-shadow: none; font-size: 12px; }
  .smith-cinfo .tx { font-size: 11px; gap: 0 8px; overflow: visible; }
  .smith-cinfo:not(:has(.pic)) { grid-template-columns: minmax(0, 1fr); }
  .smith-auto { padding: 0 6px; gap: 0 8px; } .smith-auto .ato > span { display: none; } .smith-auto .as { font-size: 11px; } .smith-auto .alog { font-size: 11px; }
  .smith-cinfo { max-width: 100%; }
  .smith-stgc.cdc { max-height: none; }
  .smith-umode { grid-template-columns: 1fr 1fr; gap: 4px; } .smith-um .d { display: none; } .smith-um { padding: 4px 6px; } .smith-um .ym { display: none; } .smith-big.wrap { font-size: 13px; }
  .smith-cgrid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .smith-stg.gr .smith-mvc .sl { width: 40px; height: 40px; }
}
`;
