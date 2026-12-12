// CSS ของหน้าตั้งค่ามือถือแนวนอน (ดู settingsMobile.ts) · หน่วยเป็น px ของแบบ 1540×692
export const SETTINGS_M_CSS = `
#settings-panel.st-m { position: fixed !important; left: 50% !important; top: 50% !important; right: auto !important; bottom: auto !important; width: 1540px !important; height: 692px !important; max-width: none !important; max-height: none !important; transform: translate(-50%, -50%) scale(var(--st-s, .5)) !important; transform-origin: center center; animation: none !important; box-sizing: border-box; padding: 0 !important; border-radius: 18px !important; background: linear-gradient(#8c2a22, #561210) !important; border: 3px solid #e8c872 !important; box-shadow: 0 0 0 3px #3a0c08, 0 14px 40px #000a !important; font-family: Sarabun, var(--font-ui), sans-serif; overflow: visible; z-index: 80 !important; }
#settings-panel.st-m::before, #settings-panel.st-m::after, #settings-panel.st-m .fl-orn { display: none !important; }
#settings-panel.st-m .fl-head { position: absolute; left: 0; right: 0; top: 0; height: 0; min-height: 0; padding: 0; margin: 0; background: none; border: 0; box-shadow: none; }
#settings-panel.st-m .fl-title { position: absolute; left: 50%; top: -4px; transform: translateX(-50%); margin: 0; padding: 6px 38px 8px; border-radius: 0 0 16px 16px; background: linear-gradient(#e0453a, #a82020); border: 3px solid #e8c872; border-top: 0; font: 700 26px Pridi, var(--font-ui), serif; color: #fff6dc; text-shadow: 0 2px 0 #4a0c08; white-space: nowrap; line-height: 1.3; }
#settings-panel.st-m .fl-title span { font: inherit; color: inherit; }
#settings-panel.st-m .fl-x { position: absolute; right: 10px; top: 8px; width: 34px; height: 34px; min-width: 34px; min-height: 34px; padding: 0; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #ff7a6a, #b82a20); border: 2.5px solid #e8c872; color: #fff; display: grid; place-items: center; box-shadow: none; }
#settings-panel.st-m .fl-x .x-ic { display: block !important; width: 14px; height: 14px; stroke: #fff; }
#settings-panel.st-m .fl-x::before, #settings-panel.st-m .fl-x::after { display: none !important; }
#settings-panel.st-m .fl-body { position: absolute; left: 12px; right: 12px; top: 48px; bottom: 12px; margin: 0; padding: 0; border-radius: 12px; background: #fffaf0; border: 2px solid #b8893a; box-sizing: border-box; display: grid; grid-template-columns: 262px minmax(0, 1fr); grid-template-rows: 64px auto auto 1fr; overflow: hidden; color: #4a2f1a; }
#settings-panel.st-m .fl-foot { position: absolute; left: 26px; bottom: 28px; width: 238px; height: 62px; margin: 0; padding: 0; background: none; border: 0; z-index: 3; display: block; }
#settings-panel.st-m .fl-foot .st-reset { width: 100%; height: 62px; min-height: 62px; margin: 0; padding: 0; border-radius: 12px; background: linear-gradient(#ffd96e, #e39a26); border: 3px solid #8a5a16; box-shadow: 0 3px 0 #6a420c; font: 700 19px Sarabun, var(--font-ui), sans-serif; color: #4a2f1a; text-align: center; justify-content: center; }
.st-m .sm-nav { grid-column: 1; grid-row: 1 / -1; background: linear-gradient(#5a0d12, #3a070b); padding: 14px 12px; box-sizing: border-box; display: flex; flex-direction: column; }
.st-m .sm-tab { box-sizing: border-box; height: 59px; display: flex; align-items: center; gap: 12px; padding: 8px 12px; border-radius: 14px; margin-bottom: 8px; background: linear-gradient(#6a1118, #4a0a10); border: 2.5px solid #8c2a22; box-shadow: none; cursor: pointer; width: 100%; text-align: left; min-height: 0; }
.st-m .sm-tab span { font: 700 21px Sarabun, var(--font-ui), sans-serif; color: #ffe9b8; }
.st-m .sm-tab.on { background: linear-gradient(#fff3d0, #f2d28a); border-color: #e8c872; box-shadow: 0 0 14px #ffd96e88; }
.st-m .sm-tab.on span { color: #4a2f1a; }
.st-m .sm-ic { width: 38px; height: 38px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #a8262c, #5a0d12); border: 2.5px solid #e8c872; display: flex; align-items: center; justify-content: center; flex: none; box-sizing: border-box; }
.st-m .sm-ic.big { width: 40px; height: 40px; } .st-m .sm-ic.big svg { width: 26px; height: 26px; }
.st-m .sm-head { grid-column: 2; grid-row: 1; height: 64px; background: linear-gradient(#7a1118, #4a0a10); border-bottom: 3px solid #d9b45a; display: flex; align-items: center; gap: 14px; padding: 0 20px; box-sizing: border-box; }
.st-m .sm-head span { font: 700 26px Sarabun, var(--font-ui), sans-serif; color: #ffe9b8; }
.st-m .st-sec { display: none; }
.st-m .st-sec.sm-on { display: block; grid-column: 2; background: none; border: 0; border-radius: 0; margin: 0; padding: 12px 26px 0; overflow: visible; }
.st-m .st-sec.sm-r2 { grid-row: 2; } .st-m .st-sec.sm-r3 { grid-row: 3; padding-top: 0; }
.st-m .st-sec > summary { display: none; }
.st-m .st-sec .st-b { display: grid; grid-template-columns: 1fr 1fr; column-gap: 44px; align-content: start; padding: 0; }
.st-m .sm-sub { display: flex; align-items: center; gap: 12px; margin: 6px 0 0; }
.st-m .sm-sub .sm-ic { width: 36px; height: 36px; } .st-m .sm-sub .sm-ic svg { width: 22px; height: 22px; }
.st-m .sm-sub span { font: 700 21px Pridi, var(--font-ui), serif; color: #7a1118; }
.st-m .sm-sub i { flex: 1; height: 2px; background: #d9b45a; display: block; }
.st-m .st-b .st-row, .st-m .st-b label.st-row { display: flex; align-items: center; justify-content: space-between; gap: 14px; min-height: 76px; padding: 10px 4px; margin: 0; border: 0; border-top: 0 !important; border-bottom: 1.5px dashed #dccb9c; border-radius: 0; background: none; box-sizing: border-box; font: 700 19px/1.3 Sarabun, var(--font-ui), sans-serif; color: #4a2f1a; width: auto; }
.st-m .st-b .st-row small { font: 500 14px Sarabun, var(--font-ui), sans-serif; color: #7a5a3a; }
.st-m .st-b .st-row:has(#qa-pref-bot) small, .st-m #set-lite-note { display: block; margin-top: 2px; }
.st-m .st-b .s2 { grid-column: span 2; }
.st-m .st-b .panel-hint { grid-column: span 2; margin: 0; padding: 6px 4px 2px; font: 600 15px Sarabun, var(--font-ui), sans-serif; color: #7a5a3a; }
.st-m .st-b .panel-hint b { font: inherit; color: inherit; }
.st-m .sm-cell { padding: 0; border-bottom: 1.5px dashed #dccb9c; box-sizing: border-box; }
.st-m .sm-cell.s2 { grid-column: span 2; }
.st-m .sm-cell.btn { padding: 6px 4px; }
.st-m .sm-cell.rng { padding: 10px 4px 6px; }
.st-m .sm-cell.rng .st-row { min-height: 0; padding: 0; border: 0; align-items: baseline; }
.st-m .sm-cell.rng .st-row b { font: 700 19px Sarabun, var(--font-ui), sans-serif; color: #4a2f1a; }
.st-m .st-b .sm-cell.btn .st-btn { display: flex; align-items: center; justify-content: space-between; width: 100%; min-height: 0; padding: 12px 18px; margin: 0; border-radius: 12px; border: 2px solid #8c2a22; background: #fff6e4; font: 700 19px Sarabun, var(--font-ui), sans-serif; color: #4a2f1a; }
.st-m .sm-cell.btn .st-btn b { font: 700 19px Sarabun, var(--font-ui), sans-serif; color: #8c2a22; }
.st-m #tone-open b::after { content: " \\25B8"; }
.st-m .st-b > #logout { grid-column: span 2; display: block; width: auto; min-height: 0; padding: 10px 4px; border: 0; background: none; text-align: left; font: 700 19px Sarabun, var(--font-ui), sans-serif; color: #c0302c; text-decoration: underline; justify-content: flex-start; }
.st-m .st-b > #acc-info { padding: 12px 4px; border-top: 1.5px dashed #dccb9c; border-bottom: 0; min-height: 0; }
.st-m .st-b > #acc-info span { font: 500 18px/1.5 Sarabun, var(--font-ui), sans-serif !important; opacity: 1 !important; }
.st-m .st-sw { appearance: none; -webkit-appearance: none; width: 68px; height: 36px; flex: none; position: relative; border-radius: 99px; background: #c9b98f; border: 3px solid #7a6240; box-sizing: border-box; margin: 0; }
.st-m .st-sw::after { content: ""; position: absolute; top: 2px; left: 2px; width: 26px; height: 26px; border-radius: 50%; background: #fff; box-shadow: 0 1px 3px #0006; transition: transform .12s; }
.st-m .st-sw:checked { background: linear-gradient(#2f7a5a, #1f5a40); border-color: #e0b040; }
.st-m .st-sw:checked::after { transform: translateX(32px); }
.st-m .st-range { appearance: none; -webkit-appearance: none; display: block; width: 100%; height: 30px; margin: 6px 0 0; background: none; padding: 0; --p: 50%; }
.st-m .st-range::-webkit-slider-runnable-track { height: 8px; border-radius: 5px; background: linear-gradient(to right, #a8323c var(--p), #e8e2d6 var(--p)); }
.st-m .st-range::-moz-range-track { height: 8px; border-radius: 5px; background: #e8e2d6; }
.st-m .st-range::-moz-range-progress { height: 8px; border-radius: 5px; background: #a8323c; }
.st-m .st-range::-webkit-slider-thumb { -webkit-appearance: none; appearance: none; width: 26px; height: 26px; margin-top: -9px; border-radius: 50%; background: #a8323c; border: 3px solid #fff3d0; box-sizing: border-box; box-shadow: 0 1px 3px #0006; }
.st-m .st-range::-moz-range-thumb { width: 26px; height: 26px; border-radius: 50%; background: #a8323c; border: 3px solid #fff3d0; box-sizing: border-box; box-shadow: 0 1px 3px #0006; }
.st-m .st-step { display: flex; align-items: center; gap: 10px; flex-wrap: nowrap; }
.st-m .st-step button { min-width: 50px; height: 44px; min-height: 44px; padding: 0 16px; border-radius: 10px; border: 2px solid #7a1118; background: #fff; color: #7a1118; font: 700 18px Sarabun, var(--font-ui), sans-serif; white-space: nowrap; }
.st-m .st-step b { font: 700 19px Sarabun, var(--font-ui), sans-serif; min-width: 56px; text-align: center; color: #4a2f1a; }
.st-m #set-layout, .st-m #set-layout-slot, .st-m #set-mapfx-slot { display: contents; }
.st-m #set-layout > .st-row, .st-m #set-layout > div { grid-column: auto; }
.st-m #set-layout [role=radiogroup], .st-m #set-mapfx [role=radiogroup] { display: flex; gap: 8px; }
.st-m #set-layout [role=radio], .st-m #set-mapfx [role=radio] { min-width: 78px; height: 46px; min-height: 46px; border-radius: 12px; font: 700 19px/42px Sarabun, var(--font-ui), sans-serif; border: 3px solid #5a2a12; background: linear-gradient(#b86a2a, #8a4a18); color: #fff3d0; box-shadow: 0 3px 0 #3a180a; padding: 0 14px; box-sizing: border-box; }
.st-m #set-layout [role=radio].on, .st-m #set-layout [role=radio][aria-checked=true], .st-m #set-mapfx [role=radio].on, .st-m #set-mapfx [role=radio][aria-checked=true] { background: linear-gradient(#ffd96e, #ff9a1e); color: #4a2f1a; }
.st-m #set-hud-edit { grid-column: span 2; display: flex; flex-wrap: wrap; align-items: center; gap: 10px; padding: 8px 4px 10px; border-bottom: 1.5px dashed #dccb9c; }
.st-m #set-hud-edit b { flex: 0 0 100%; font: 500 15px Sarabun, var(--font-ui), sans-serif; color: #7a5a3a; }
.st-m #set-hud-edit button { padding: 9px 24px; border-radius: 99px; background: #ececec; border: 2px solid #9a9a9a; font: 700 18px Sarabun, var(--font-ui), sans-serif; color: #3a3a3a; min-height: 0; box-shadow: none; }
.st-m .snd-ctl { display: contents; }
.st-m .snd-ctl > label.snd-row { grid-column: span 2; }
.st-m .snd-ctl > div { padding: 10px 4px 6px; border-bottom: 1.5px dashed #dccb9c; box-sizing: border-box; }
.st-m .snd-ctl > div .st-row { min-height: 0; padding: 0; border: 0; align-items: baseline; }
.st-m .snd-ctl > div .st-row b { font: 700 19px Sarabun, var(--font-ui), sans-serif; color: #4a2f1a; }

.st-m .st-sec.sm-on, .st-m .st-sec.sm-on .st-b { border: 0 !important; box-shadow: none !important; }
.st-m #set-layout .st-row > span:first-child, .st-m #set-layout .st-row > label, .st-m #set-layout .st-row { font: 700 19px/1.3 Sarabun, var(--font-ui), sans-serif; color: #4a2f1a; }
.st-m #set-hud-edit { order: 1; }
.st-m .st-b > label.st-row:has(#set-card), .st-m .st-b > label.st-row:has(#set-reduce) { order: 2; }
.st-m .st-b > label.st-row:has(#set-lite) { order: 3; }
.st-m .st-b > label.st-row:has(#set-hide-others) { order: 3; }
.st-m .st-b > label.st-row:has(#set-hide-mobnames) { order: 4; }
.st-m .st-b > label.st-row:has(#set-bossfx-low) { order: 4; }
.st-m .set-seg { display: flex; align-items: center; justify-content: space-between; gap: 14px; min-height: 76px; padding: 10px 4px; border-bottom: 1.5px dashed #dccb9c; box-sizing: border-box; font: 700 19px/1.3 Sarabun, var(--font-ui), sans-serif; color: #4a2f1a; }
.st-m .set-seg > span { font: inherit; color: inherit; }
.st-m #set-layout[hidden] { display: none; }
`;
