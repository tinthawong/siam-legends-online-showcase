// สไตล์ช่องไอเทม: ใช้ตัวแปร --slot-* จาก slotTheme.ts เท่านั้น
import { SLOT_THEME as T } from "./slotTheme";
export const SLOT_CSS = `
.islot { position: relative; display: block; width: var(--slot-size); aspect-ratio: 1; min-width: var(--slot-min); min-height: var(--slot-min); padding: 0; border: 0; border-radius: var(--slot-radius);
  background: linear-gradient(180deg, var(--slot-bg-top), var(--slot-bg-bot)); box-shadow: inset 0 0 0 1px var(--slot-line), 0 2px 0 var(--slot-shadow); color: #fff; font-family: var(--font, Kanit, sans-serif); cursor: pointer; -webkit-tap-highlight-color: transparent; text-align: center; }
.islot.fill { width: 100%; height: 100%; aspect-ratio: auto; min-width: 0; min-height: 0; }
.islot:focus-visible { outline: 3px solid #fff; outline-offset: 2px; }
.islot .ico { position: absolute; left: var(--slot-inset); top: var(--slot-inset); width: calc(100% - 2 * var(--slot-inset)); height: calc(100% - 2 * var(--slot-inset)); object-fit: contain; display: block; pointer-events: none; filter: drop-shadow(0 2px 1px rgba(0, 0, 0, .5)); }
.islot .ico.pixel { image-rendering: pixelated; }
.islot .nm { position: absolute; left: 6%; right: 6%; top: 50%; transform: translateY(-50%); font-size: 12px; line-height: 1.2; color: #ffe9a8; pointer-events: none; overflow: hidden; }
.islot.has-el { background: radial-gradient(ellipse at 50% 108%, color-mix(in srgb, var(--el) var(--slot-glow), transparent), transparent 72%), linear-gradient(180deg, var(--slot-bg-top), var(--slot-bg-bot));
  box-shadow: inset 0 0 0 var(--slot-el-border) var(--el), inset 0 0 0 calc(var(--slot-el-border) + 1px) rgba(0, 0, 0, .5), 0 2px 0 var(--slot-shadow); }
.islot .eb { position: absolute; left: calc(-1 * var(--slot-gem-out)); top: calc(-1 * var(--slot-gem-out)); width: var(--slot-gem); min-width: var(--slot-gem-min); aspect-ratio: 1; display: grid; place-items: center; color: var(--el); z-index: 2; pointer-events: none; filter: drop-shadow(0 2px 2px rgba(0, 0, 0, .55)); }
.islot .eb img { width: 100%; height: 100%; display: block; }
.islot .eb svg { width: 64%; height: 64%; display: block; }
.islot .qb { position: absolute; right: -3px; top: -3px; width: 13px; height: 13px; transform: rotate(45deg); border-radius: 2px; background: var(--q); border: 1.5px solid #fff; box-shadow: 0 0 0 1.5px var(--slot-ring-dark), 0 0 5px var(--q); z-index: 3; pointer-events: none; }
.islot .enh { position: absolute; left: 4px; bottom: 2px; z-index: 2; pointer-events: none; font-size: var(--slot-qty-font); font-weight: 700; color: #ff9a2e; text-shadow: -1px -1px 0 #12070a, 1px -1px 0 #12070a, -1px 1px 0 #12070a, 1px 1px 0 #12070a; }
.islot .qty { position: absolute; right: 5px; bottom: 2px; font-size: var(--slot-qty-font); font-weight: 600; color: var(--slot-qty-ink); z-index: 2; pointer-events: none;
  text-shadow: -1px -1px 0 var(--slot-qty-outline), 1px -1px 0 var(--slot-qty-outline), -1px 1px 0 var(--slot-qty-outline), 1px 1px 0 var(--slot-qty-outline); }
.islot.timed .qty { bottom: calc(var(--slot-time-h) + 5px); }
.islot .tm { position: absolute; left: 3px; right: 3px; bottom: 3px; height: var(--slot-time-h); border-radius: 5px; background: var(--slot-time-bg); overflow: hidden; font-size: 12px; line-height: var(--slot-time-h); text-align: center; color: var(--slot-time-ink); font-weight: 500; z-index: 2; pointer-events: none; }
.islot .tm i { position: absolute; left: 0; top: 0; bottom: 0; width: var(--p, 100%); background: var(--slot-time-fill); }
.islot .tm span { position: relative; }
.islot .on { position: absolute; right: -4px; top: -4px; width: 18px; height: 18px; border-radius: 50%; background: var(--slot-active-bg); box-shadow: inset 0 0 0 1.5px var(--slot-active-edge), 0 0 0 1.5px var(--slot-ring-dark); display: grid; place-items: center; z-index: 3; pointer-events: none; }
.islot .on svg { width: 10px; height: 10px; }
.islot .lk-badge { position: absolute; right: 2px; top: 2px; width: 16px; height: 16px; z-index: 3; pointer-events: none; filter: drop-shadow(0 0 2px rgba(0,0,0,.8)); } .islot .lk-badge svg { width: 100%; height: 100%; display: block; }
.islot.locked { background: linear-gradient(180deg, var(--slot-lk-top), var(--slot-lk-bot)); box-shadow: inset 0 0 0 1px var(--slot-lk-line), 0 2px 0 var(--slot-shadow); }
.islot.locked .ico { filter: grayscale(1) brightness(.6); }
.islot .lk { position: absolute; left: 3px; right: 3px; bottom: 3px; height: var(--slot-time-h); border-radius: 5px; background: var(--slot-lock-bg); font-size: 12px; line-height: var(--slot-time-h); text-align: center; color: var(--slot-lock-ink); z-index: 2; pointer-events: none; }
.islot.empty { background: var(--slot-empty-bg); box-shadow: inset 0 0 0 1.5px var(--slot-empty-line); cursor: default; }
.islot .lbl { position: absolute; left: 6px; right: 6px; top: 50%; transform: translateY(-50%); font-size: 12px; line-height: 1.2; color: var(--slot-empty-dash); text-align: center; z-index: 1; pointer-events: none; font-weight: 500; overflow: hidden; }
.islot.empty::after { content: ""; position: absolute; inset: 6px; border-radius: calc(var(--slot-radius) - 3px); border: 1.5px dashed var(--slot-empty-dash); }
.islot[aria-pressed="true"] { box-shadow: inset 0 0 0 2px var(--el, #ffe9a8), 0 0 0 var(--slot-ring-gap) var(--slot-ring-dark), 0 0 0 calc(var(--slot-ring-gap) + 2px) var(--slot-ring), 0 0 0 calc(var(--slot-ring-gap) + 3.5px) var(--slot-ring-dark); }
.islot.has-el[aria-pressed="true"] { box-shadow: inset 0 0 0 var(--slot-el-border) var(--el), inset 0 0 0 calc(var(--slot-el-border) + 1px) rgba(0, 0, 0, .5), 0 0 0 var(--slot-ring-gap) var(--slot-ring-dark), 0 0 0 calc(var(--slot-ring-gap) + 2px) var(--slot-ring), 0 0 0 calc(var(--slot-ring-gap) + 3.5px) var(--slot-ring-dark); }
.eq-icon-slot, .shop-item .islot { flex: none; display: block; }
.eq-icon-slot .islot { margin: 2px; }
.islot-grid { --cols: ${T.columns}; display: grid; grid-template-columns: repeat(var(--cols), 1fr); gap: 8px; }
@media (max-width: ${T.narrowBelowPx - 1}px) { .islot-grid { --cols: ${T.columnsNarrow}; gap: 6px; } }
@media (prefers-reduced-motion: reduce) { .islot, .islot * { transition: none !important; animation: none !important; } }
`;
