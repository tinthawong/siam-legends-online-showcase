// สไตล์ชิ้นส่วน UI Kit (คลาส .uw-*) · ใช้เฉพาะตัวแปร var(--uw-*) จาก uiTheme.ts (ห้ามใส่สี/พาธ/ขนาดกรอบเอง)
export const UI_KIT_CSS = `
.uw-win, .uw-win *, .uw-dialog, .uw-dialog *, .uw-tip { box-sizing: border-box; }
.uw-win { position: relative; display: block; color: var(--uw-ink2); font-family: var(--uw-font); font-size: var(--uw-fs-body);
  border-style: solid; border-width: var(--uw-frame-t) var(--uw-frame-r) var(--uw-frame-b) var(--uw-frame-l); border-color: transparent;
  border-image-source: var(--uw-frame-url); border-image-slice: var(--uw-frame-s); border-image-width: var(--uw-frame-c); border-image-repeat: round; image-rendering: pixelated;
  background: linear-gradient(180deg, var(--uw-paper0), var(--uw-paper1) 55%, var(--uw-paper2)) padding-box; }
.uw-win > * { image-rendering: auto; }
.uw-win.fixed { position: fixed; left: 50%; top: 50%; transform: translate(-50%, -50%); z-index: var(--uw-z-win); max-width: calc(100vw - 8px); max-height: calc(100vh - 8px); }
.uw-win[hidden] { display: none; }
.uw-win:focus { outline: none; } .uw-win:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
.uw-body { padding: var(--uw-pad); padding-top: calc(var(--uw-pad) + 6px); overflow: auto; max-height: calc(100vh - 8px - var(--uw-frame-t) - var(--uw-frame-b)); }
.uw-win.has-plaque .uw-body { padding-top: calc(var(--uw-pad) + 22px); }   /* เว้นให้ป้ายชื่อ (ยื่นลงมาในหน้าต่าง) ไม่ทับเนื้อหา */
.uw-plaque { position: absolute; left: 50%; top: var(--uw-plaque-top); width: var(--uw-plaque-w); transform: translateX(-50%); z-index: 4; pointer-events: none; aspect-ratio: 261 / 55; background: var(--uw-plaque-url) center / 100% 100% no-repeat; image-rendering: pixelated; filter: drop-shadow(0 3px 2px rgba(0, 0, 0, .5)); }
.uw-plaque h1 { position: absolute; left: 0; right: 0; top: 50%; transform: translateY(-52%); margin: 0; text-align: center; font-family: var(--uw-display); font-weight: 400; font-size: var(--uw-fs-title); line-height: 1; color: var(--uw-gold-p); text-shadow: 0 2px 0 #2a0a0a, -1px 0 0 #2a0a0a, 1px 0 0 #2a0a0a; }
.uw-badge-ico { position: absolute; left: var(--uw-badge-left); top: var(--uw-badge-top); width: var(--uw-badge-ico); height: var(--uw-badge-ico); z-index: 4; pointer-events: none; object-fit: contain; filter: drop-shadow(0 3px 2px rgba(0, 0, 0, .6)); }
.uw-close { position: absolute; right: 2px; top: -6px; z-index: 5; width: var(--uw-close); height: var(--uw-close); min-width: var(--uw-close); border-radius: 50%; border: 0; padding: 0; display: grid; place-items: center; cursor: pointer;
  background: radial-gradient(circle at 50% 35%, var(--uw-red), var(--uw-red-d) 75%); box-shadow: inset 0 0 0 2px var(--uw-gold), 0 3px 0 var(--uw-ink); }
.uw-close::before { content: ""; position: absolute; inset: calc((var(--uw-touch) - var(--uw-close)) / -2); }   /* พื้นที่กดไม่ต่ำกว่า 44px */
.uw-close:active { transform: scale(.92); } .uw-close svg { width: 14px; height: 14px; }

.uw-panel { padding: 3px 5px 5px; border-radius: 10px; background: rgba(160, 110, 50, .13); box-shadow: inset 0 0 0 1px rgba(168, 107, 18, .5); }
.uw-sec { position: relative; height: var(--uw-sec-h); margin: 0 0 4px; display: grid; place-items: center; font-size: var(--uw-fs-sec); font-weight: 500; color: var(--uw-gold-p); text-shadow: 0 1px 0 #2a0a0a; isolation: isolate; }
.uw-sec span { position: relative; z-index: 1; }
.uw-sec::before, .uw-sec::after { content: ""; position: absolute; z-index: 0; clip-path: polygon(9px 0, calc(100% - 9px) 0, 100% 50%, calc(100% - 9px) 100%, 9px 100%, 0 50%); }
.uw-sec::before { inset: 0; background: linear-gradient(180deg, var(--uw-gold-hi), var(--uw-gold-d)); }
.uw-sec::after { inset: 2px; background: linear-gradient(180deg, var(--uw-sec-a), var(--uw-sec-b)); }
.uw-row { display: flex; align-items: center; gap: var(--uw-gap); min-height: var(--uw-row-h); padding: 0 8px; border-radius: var(--uw-radius); background: linear-gradient(180deg, var(--uw-row-a), var(--uw-row-b)); box-shadow: inset 0 0 0 1px rgba(168, 107, 18, .45), 0 1px 0 rgba(255, 255, 255, .6); }
.uw-row b { font-weight: 600; } .uw-row small { font-size: var(--uw-fs-min); color: var(--uw-mute); } .uw-row .grow { flex: 1; min-width: 0; }
.uw-box { display: grid; place-items: center; min-width: var(--uw-box-w); height: var(--uw-box-h); padding: 0 8px; border-radius: 6px; background: var(--uw-field); box-shadow: inset 0 0 0 1.5px var(--uw-gold-d); font-size: 16px; font-weight: 600; color: var(--uw-ink2); font-variant-numeric: tabular-nums; }
.uw-box.bonus { background: rgba(168, 107, 18, .16); box-shadow: inset 0 0 0 1px rgba(168, 107, 18, .35); font-size: 13px; color: var(--uw-grn); }
.uw-btn { height: var(--uw-touch); min-width: var(--uw-touch); padding: 0 18px; border: 0; border-radius: 999px; font: inherit; font-size: var(--uw-fs-btn); font-weight: 600; cursor: pointer; background: transparent; box-shadow: inset 0 0 0 2px var(--uw-gold-d); color: var(--uw-red-d); }
.uw-btn.main { background: linear-gradient(180deg, var(--uw-gold-hi), var(--uw-gold)); color: var(--uw-ink); box-shadow: inset 0 -3px 0 var(--uw-gold-d), 0 2px 0 var(--uw-ink); }
.uw-btn.enhance { background: linear-gradient(180deg, #ffb35a, #ff8a1e); color: #2a1206; box-shadow: inset 0 -3px 0 #c25f0a, 0 2px 0 var(--uw-ink); }   /* ปุ่มตีบวก = สีส้ม (ผู้ใช้สั่งเปลี่ยนสี) */
.uw-btn.sm { height: var(--uw-touch-sm); min-height: var(--uw-touch-sm); padding: 0 14px; font-size: var(--uw-fs-body); }
.uw-btn:disabled { opacity: .4; cursor: not-allowed; } .uw-btn:not(:disabled):active { transform: translateY(2px); }
.uw-coin { position: relative; width: var(--uw-coin); height: var(--uw-coin); min-width: var(--uw-coin); border: 0; border-radius: 50%; display: grid; place-items: center; font-size: 22px; line-height: 1; color: var(--uw-gold-p); cursor: pointer; padding: 0;
  background: radial-gradient(circle at 50% 30%, var(--uw-red), var(--uw-red-d) 78%); box-shadow: inset 0 0 0 2px var(--uw-gold), 0 2px 0 var(--uw-ink); }
.uw-coin::before { content: ""; position: absolute; inset: calc((var(--uw-touch) - var(--uw-coin)) / -2); }
.uw-coin:disabled { opacity: .4; cursor: not-allowed; }
.uw-tabs { display: flex; gap: 4px; overflow-x: auto; scrollbar-width: none; } .uw-tabs::-webkit-scrollbar { display: none; }
.uw-tab { flex: none; position: relative; height: var(--uw-touch-sm); min-height: var(--uw-touch-sm); padding: 0 13px; border: 0; border-radius: var(--uw-radius); font: inherit; font-size: var(--uw-fs-tab); font-weight: 500; cursor: pointer; background: rgba(160, 110, 50, .15); color: var(--uw-ink2); box-shadow: inset 0 0 0 1px rgba(168, 107, 18, .45); }
.uw-tab::before, .uw-btn.sm::before { content: ""; position: absolute; left: 0; right: 0; top: -5px; bottom: -5px; }   /* พื้นที่กดสูง 44px แม้ตัวปุ่ม 34px */
.uw-btn.sm { position: relative; }
.uw-tab[aria-selected="true"] { background: linear-gradient(180deg, #9a2a33, var(--uw-red-d)); color: var(--uw-gold-p); box-shadow: inset 0 0 0 1.5px var(--uw-gold); }
.uw-pill { display: inline-block; padding: 0 8px; height: 20px; border-radius: 10px; font-size: var(--uw-fs-min); font-weight: 600; line-height: 20px; color: #fff; background: var(--c, var(--uw-red)); box-shadow: 0 0 0 1.5px #12070a; }
.uw-bar { height: var(--uw-bar-h); border-radius: 6px; background: #2a0d10; box-shadow: 0 0 0 2px #12070a, inset 0 0 0 1.5px rgba(242, 193, 78, .6); overflow: hidden; }
.uw-bar i { display: block; height: 100%; width: var(--p, 0%); background: var(--bar, var(--uw-red)); }
.uw-bar.hp { --bar: linear-gradient(180deg, #ff8a8a, #e0384a 55%, #9e1c2c); } .uw-bar.sp { --bar: linear-gradient(180deg, #8fd0ff, #2f8ee8 55%, #1a5aa8); } .uw-bar.exp { --bar: linear-gradient(180deg, #ffe9a8, var(--uw-gold) 60%, var(--uw-gold-d)); }
.uw-back { position: fixed; inset: 0; z-index: var(--uw-z-dialog); display: grid; place-items: center; padding: 10px; background: rgba(0, 0, 0, .55); }
.uw-back[hidden] { display: none; }
.uw-dialog { width: min(360px, 100%); padding: 16px 18px 14px; border-radius: 14px; font-family: var(--uw-font); color: var(--uw-ink2); background: linear-gradient(180deg, var(--uw-paper0), var(--uw-paper1) 55%, var(--uw-paper2)); box-shadow: inset 0 0 0 3px var(--uw-gold-d), 0 14px 34px rgba(0, 0, 0, .55); }
.uw-dialog h3 { margin: 0 0 6px; font-size: var(--uw-fs-tip); font-weight: 600; } .uw-dialog p { margin: 0 0 12px; font-size: var(--uw-fs-body); line-height: 1.5; }
.uw-dialog .acts { display: flex; gap: 10px; justify-content: flex-end; flex-wrap: wrap; }
.uw-tip { padding: 10px 12px; border-radius: var(--uw-radius-lg); background: linear-gradient(180deg, var(--uw-lac2), var(--uw-lac0)); color: var(--uw-cream); box-shadow: inset 0 0 0 1.5px var(--uw-gold-d), 0 8px 20px rgba(0, 0, 0, .45); font-family: var(--uw-font); font-size: var(--uw-fs-body); }
.uw-tip h3 { margin: 0; font-size: var(--uw-fs-tip); font-weight: 600; } .uw-tip .sub { font-size: var(--uw-fs-min); color: #cdb68c; margin-bottom: 4px; } .uw-tip p { margin: 4px 0 0; font-size: var(--uw-fs-body); line-height: 1.45; }
.uw-tip .cond { color: var(--uw-warn); }
.uw-tip.float { position: fixed; z-index: var(--uw-z-tip); max-width: min(280px, calc(100vw - 12px)); pointer-events: none; }
.uw-win .islot-grid { grid-template-columns: repeat(auto-fill, minmax(var(--slot-size, 60px), 1fr)); justify-items: center; gap: var(--uw-gap); }   /* ช่องไอเทมในหน้าต่าง: จำนวนคอลัมน์ตามความกว้างจริง ไม่ล้นหน้าต่างแคบ */
.uw-win button:focus-visible, .uw-dialog button:focus-visible, .uw-tabs button:focus-visible { outline: 3px solid #fff; outline-offset: 2px; box-shadow: 0 0 0 5px var(--uw-ink); }
@media (prefers-reduced-motion: reduce) { .uw-win *, .uw-dialog *, .uw-btn, .uw-coin, .uw-close { transition: none !important; animation: none !important; } }
`;
