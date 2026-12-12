// ทูลทิปไอเทม (PC: ชี้ด้วยเมาส์ · มือถือ: แผ่นล่าง) แบบใหม่ตามแพ็ก blacksmith_pack (2) tooltip-reference.html (2026-11-09)
// กรอบแดงชาดขอบทอง frame_plain + ยอดบน/ล่าง · เพชรตีบวก 20 เม็ด · ป้าย T1–T10 · ดาวปลุกเสก (อาวุธ) · อัญมณีระดับออฟ · ช่องการ์ด · กล่องเทียบ cmp2
// หน้าจอล้วน: ข้อมูลทั้งหมดมาจาก buildTooltip (tooltipModel.ts) — ฟิลด์ null = ไม่วาดแถวนั้น
import { plukPct } from "../../../shared/plukConfig";
import { ITEMS, slotIcon } from "../../../shared/items";
import { buildTooltip, type QKey, type TipContext, type TooltipModel } from "./tooltipModel";
import type { SheetAction, TipRequest } from "./itemTooltipHook";
import { tplusTier } from "../../../shared/tplus";

const T = "/ui/smith/tt/", SM = "/ui/smith/";
const QCOL: Record<QKey, string> = { wht: "#f6efdc", grn: "#6fdc86", blu: "#6fb4ff", pur: "#c58cff", org: "#ffad4a", red: "#ff5a4a" };
const ELEM_COLOR: Record<string, string> = { fire: "#ff8a5a", water: "#7cc8ff", wind: "#9be3b0", earth: "#d9b27a", light: "#fff0a0", dark: "#c9a4ff" };
/** สัดส่วนภาพป้าย T1–T10 (กว้าง/สูง ของ t<N>c.png) */
const TR = ["401/161", "413/163", "413/163", "417/179", "421/231", "414/139", "426/179", "421/244", "423/199", "413/383"];
/** กลางช่องดาว 5 ช่องบนราง star_rail (% ของความกว้าง) */
const STAR_X = [22.79, 36.35, 49.92, 63.54, 77.05];
const GEM = ["gem_t1", "gem_t2", "gem_t3", "gem_t4"], OPT_CLS = ["t-low", "t-mid", "t-high", "t-max"];

export const TOOLTIP_CSS = `
.itp{--q:#f6efdc;position:fixed;z-index:var(--uw-z-tip,2100);left:0;top:0;width:min(330px,calc(100vw - 16px));box-sizing:border-box;color:#f6e7c4;
 font-family:var(--font-ui,"Sarabun",sans-serif);font-size:13px;pointer-events:none;visibility:hidden;
 border:solid transparent;border-width:50px 38px;border-image:url(${T}frame_plain.webp) 110 83 fill / 50px 38px;
 filter:drop-shadow(0 12px 20px rgba(0,0,0,.6)) drop-shadow(0 0 12px color-mix(in srgb,var(--q) 30%,transparent))}
.itp *{box-sizing:border-box}
.itp.on{visibility:visible}
.itp::before,.itp::after{content:"";position:absolute;left:50%;width:56px;transform:translateX(-50%);background:center/100% 100% no-repeat;z-index:3;pointer-events:none}
.itp::before{top:-46px;height:28px;background-image:url(${T}fin_top.webp)}
.itp::after{bottom:-46px;height:26px;background-image:url(${T}fin_bot.webp)}
.itp-in{position:relative;margin:-22px -13px -20px;border-radius:6px;background:linear-gradient(180deg,rgba(26,4,2,.55),rgba(26,4,2,.72));overflow:hidden}
.itp.itp-fit{transform-origin:0 0}
.itp-hd{padding:8px 10px 9px;text-align:center;border-radius:5px 5px 0 0;background:linear-gradient(180deg,#a8231a,#7a160f 55%,#4a0f0b);border-bottom:2px solid #c9902a;box-shadow:inset 0 -6px 10px rgba(0,0,0,.25),inset 0 0 0 1px rgba(255,214,120,.25)}
.itp-pips{position:relative;display:flex;align-items:center;justify-content:space-between;height:26px;margin:0 -2px 4px;padding:0 9.5%;background:url(${T}pip_rail.webp) center/100% 100% no-repeat}
.itp-pips i{position:relative;width:10px;height:10px;background:url(${T}pip_off.webp) center/100% 100% no-repeat}
.itp-pips i.g{background-image:url(${T}pip_gold.webp)}.itp-pips i.p{background-image:url(${T}pip_pink.webp)}.itp-pips i.r{background-image:url(${T}pip_red.webp);filter:drop-shadow(0 0 3px rgba(255,80,40,.9))}
.itp-pips i.last::after{content:"";position:absolute;left:50%;top:50%;width:22px;height:22px;transform:translate(-50%,-50%);background:url(${T}sparkle.webp) center/contain no-repeat;animation:itp-sp 1.6s ease-in-out infinite}
@keyframes itp-sp{0%,100%{opacity:.2;transform:translate(-50%,-50%) scale(.5) rotate(0)}50%{opacity:1;transform:translate(-50%,-50%) scale(1) rotate(45deg)}}
.itp-name{font-weight:800;font-size:19px;line-height:1.25;color:var(--q);overflow-wrap:anywhere;text-wrap:balance;
 text-shadow:-1px -1px 0 #1a0402,1px -1px 0 #1a0402,-1px 1px 0 #1a0402,1px 1px 0 #1a0402,0 2px 0 #1a0402,0 0 10px color-mix(in srgb,var(--q) 60%,transparent)}
.itp-name .pl{color:#fff3c8;text-shadow:0 0 8px rgba(255,210,90,.8),0 2px 0 #1a0402,-1px -1px 0 #1a0402,1px 1px 0 #1a0402}
.itp-tags{display:flex;justify-content:center;align-items:center;flex-wrap:wrap;gap:6px;margin-top:6px;font-size:12px;font-weight:700}
.itp-tag{padding:1px 8px;border-radius:3px;background:rgba(0,0,0,.35);box-shadow:inset 0 0 0 1px rgba(255,214,120,.45)}
.itp-tag.q{color:var(--q);box-shadow:inset 0 0 0 1px var(--q)}
.itp-tag.on{background:#1f5a2c;color:#d8ffe0;box-shadow:inset 0 0 0 1px #7fe39a}
.itp-tag.tier{position:relative;z-index:0;min-width:42px;height:22px;padding:0 8px;display:inline-flex;align-items:center;justify-content:center;line-height:1;font-size:11px;font-weight:800;color:#fff;background:none;box-shadow:none;
 text-shadow:-1px -1px 0 #1a0402,1px -1px 0 #1a0402,-1px 1px 0 #1a0402,1px 1px 0 #1a0402}
.itp-tag.tier::before{content:"";position:absolute;left:50%;top:50%;z-index:-1;width:calc(100% + 12px);aspect-ratio:var(--tr);transform:translate(-50%,-50%);background:var(--ti) center/100% 100% no-repeat}
.itp-tag.tier.txt{background:linear-gradient(180deg,#f0c75a,#c9902a);color:#3a1a02;text-shadow:none;border-radius:3px}
.itp-tag.tier.txt::before{display:none}
.itp-tag.excl{position:relative;height:30px;aspect-ratio:3.25;padding:0;display:inline-block;background:var(--xi) center/100% 100% no-repeat;box-shadow:none;border:0}
.itp-tag.excl>b{position:absolute;left:12%;right:12%;top:34%;bottom:9%;display:flex;align-items:center;justify-content:center;font-family:Sarabun,sans-serif;font-weight:800;font-size:10.5px;letter-spacing:.09em;color:#ffe9b8;text-shadow:0 1px 0 #2a0c02,0 0 3px #1a0602,-1px 0 #2a0c02,1px 0 #2a0c02;white-space:nowrap}
.itp-warn{padding:5px 10px;text-align:center;font-size:12px;font-weight:700;color:#ff9a8a;background:rgba(90,10,6,.55);border-bottom:1px solid rgba(255,120,100,.4)}
.itp-bd{padding:12px 10px 8px;display:flex;flex-direction:column;gap:9px}
.itp-top{display:flex;gap:10px;align-items:center}
.itp-ico{position:relative;flex:none;width:70px;height:70px;display:grid;place-items:center;border-radius:10px;border:3px solid #b8996a;background:#3a1a1a;box-shadow:inset 0 0 0 2px rgba(255,255,255,.18),0 2px 4px rgba(0,0,0,.45)}
.itp-ico.q-grn{background:#3e9a52;border-color:#2a6a38}.itp-ico.q-blu{background:#4a8ed6;border-color:#2c5f9a}.itp-ico.q-pur{background:#9a5ad0;border-color:#6a3a98}
.itp-ico.q-org{background:#e08a2a;border-color:#a85a12}.itp-ico.q-red{background:#d23a2a;border-color:#8a1a10}
.itp-ico img.it{width:80%;height:80%;object-fit:contain;filter:drop-shadow(0 2px 2px rgba(0,0,0,.5))}
.itp-ico .nm{font-size:11px;text-align:center;padding:2px;color:#fff3c8}
.itp-ico .plus{position:absolute;left:3px;top:2px;padding:0 4px;border-radius:4px;background:rgba(30,10,4,.8);font-size:11px;font-weight:800;color:#fff0b8;text-shadow:0 1px 0 #000}
.itp-ico .el{position:absolute;right:-8px;bottom:-8px;width:24px;height:24px;filter:drop-shadow(0 1px 1px #000)}
.itp-main{min-width:0;flex:1}
.itp-main small{display:block;font-size:11.5px;font-weight:700;color:#c9ad86;letter-spacing:.03em}
.itp-main .v{font-size:30px;font-weight:800;line-height:1;color:#fff0b8;text-shadow:0 2px 0 #3a0a04}
.itp-main .v em{font-style:normal;font-size:13px;color:#7fe39a;margin-left:4px;text-shadow:none}
.itp-rest{font-size:12px;font-weight:700;color:#e8d6ae;line-height:1.35}
.itp-pkl{display:flex;flex-direction:column;align-items:flex-start;gap:1px;margin-top:4px}
.itp-pkl span{padding-left:6px;font-size:11.5px;font-weight:700;white-space:nowrap;color:#f0c75a}
.itp-pkl.off span{color:#8f7458}
.itp-srail{position:relative;width:124px;aspect-ratio:1846/403;background:url(${T}star_rail.webp) center/100% 100% no-repeat}
.itp-srail i{position:absolute;top:50%;width:19%;aspect-ratio:1;transform:translate(-50%,-50%)}
.itp-srail i.on{background:url(${T}star_on.webp) center/contain no-repeat;filter:drop-shadow(0 0 2px rgba(255,200,80,.8))}
.itp-srail i.nx{background:url(${T}star_next.webp) center/contain no-repeat;animation:itp-nx 1.4s ease-in-out infinite}
.itp-srail.max i.on{background-image:url(${T}star_max.webp);width:21%}
@keyframes itp-nx{50%{opacity:.35}}
.itp-req{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;font-size:12.5px}
.itp-req .lv{font-weight:800;color:#f0c75a}.itp-req .lv.no{color:#ff7a6a}
.itp-cls{display:flex;flex-wrap:wrap;gap:3px}
.itp-cls span{padding:1px 7px;border-radius:999px;font-size:11px;font-weight:700;color:#c9ad86;box-shadow:inset 0 0 0 1px rgba(201,173,134,.3)}
.itp-cls span.me{color:#3a1a02;background:linear-gradient(180deg,#fff0b8,#c9902a);box-shadow:0 0 6px rgba(255,200,80,.45)}
.itp-cls span.no{opacity:.45;text-decoration:line-through}
.itp-div{height:18px;margin:-3px 0;background:url(${T}divider.webp) center/100% 100% no-repeat}
.itp-kv{display:grid;grid-template-columns:auto 1fr;gap:3px 10px;font-size:12.5px;margin:0}
.itp-kv dt{color:#c9ad86}.itp-kv dd{margin:0;text-align:right;font-weight:700;min-width:0;overflow-wrap:anywhere}
.itp-kv dd small{color:#8f7458;font-weight:600}
.itp-h{display:flex;align-items:center;height:22px;padding-left:28px;font-size:12.5px;font-weight:800;color:#f0c75a;background:url(${T}sechead.webp) left center/auto 100% no-repeat}
.itp-h small{color:#8f7458;font-weight:600;margin-left:4px}
.itp-opts{display:flex;flex-direction:column;gap:3px}
.itp-opt{display:flex;align-items:center;gap:6px;padding:2px 7px;font-size:12.5px;font-weight:700;border-radius:3px;background:linear-gradient(90deg,rgba(0,0,0,.3),transparent)}
.itp-opt img{width:15px;height:15px;flex:none}
.itp-opt .n{flex:1;min-width:0}
.itp-opt .m{font-size:10.5px;color:#8f7458;font-weight:600}
.itp-opt.t-low .val{color:#d9d2c4}.itp-opt.t-mid .val{color:#7fc6ff}.itp-opt.t-high .val{color:#f0c75a}.itp-opt.t-max .val{color:#ffb24a;text-shadow:0 0 6px rgba(255,150,40,.7)}
.itp-opt.plain i{width:8px;height:8px;transform:rotate(45deg);flex:none;background:#f0c75a}
.itp-set{padding:6px 8px;border-radius:5px;background:rgba(0,0,0,.3);box-shadow:inset 0 0 0 1px rgba(255,214,120,.35)}
.itp-set-h{font-weight:800;font-size:12.5px;color:#f0c75a;display:flex;justify-content:space-between;gap:8px;margin-bottom:2px}
.itp-set-l{font-size:12px;line-height:1.45;color:#8f7458}.itp-set-l.on{color:#7fe39a;font-weight:700}
.itp-ycard{display:flex;gap:9px;align-items:center;padding:7px 9px;border-radius:5px;background:linear-gradient(90deg,color-mix(in srgb,var(--tc) 18%,rgba(0,0,0,.4)),rgba(0,0,0,.25));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--tc) 70%,transparent),0 0 10px color-mix(in srgb,var(--tc) 25%,transparent)}
.itp-ysl{flex:none;display:grid;place-items:center;width:46px;height:46px;background:center/100% 100% no-repeat;filter:drop-shadow(0 0 5px var(--tc))}
.itp-ysl img{width:72%;height:72%;object-fit:contain}
.itp-yct{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
.itp-ynm{display:flex;align-items:center;gap:5px;flex-wrap:wrap}.itp-ynm b{font-size:13px;color:var(--tc)}
.itp-ynm i{font-style:normal;font-size:10.5px;font-weight:800;padding:0 7px;border-radius:999px;color:#1a0604;background:var(--tc)}.itp-ynm i.c{background:rgba(255,214,120,.18);color:#f0c75a}
.itp-yct p{margin:0;font-size:12px;line-height:1.4;color:#f6e7c4}.itp-yct p b{color:#fff0b8}
.itp-yv{display:flex;align-items:center;gap:6px;font-size:10.5px;color:#c9ad86}
.itp-ybar{flex:1;height:5px;border-radius:3px;background:rgba(0,0,0,.5);box-shadow:inset 0 0 0 1px rgba(255,214,120,.3);overflow:hidden}.itp-ybar i{display:block;height:100%;background:linear-gradient(90deg,#c8c8d0,#6fb4ff,#c58cff,#ffad4a)}
.itp-cslot{display:flex;align-items:center;gap:9px;padding:5px 7px;border-radius:5px;background:rgba(0,0,0,.3);box-shadow:inset 0 0 0 1px rgba(255,214,120,.35)}
.itp-cslot .cimg{width:36px;aspect-ratio:2/3;flex:none;object-fit:contain;filter:drop-shadow(0 0 6px rgba(255,150,40,.6))}
.itp-cslot div{display:flex;flex-direction:column;min-width:0}.itp-cslot b{font-size:12.5px;color:#f0c75a}.itp-cslot span{font-size:11.5px;color:#7fe39a;overflow-wrap:anywhere}
.itp-cslot.empty .cimg{display:block;border:2px dashed #8f7458;border-radius:4px;filter:none}.itp-cslot.empty b,.itp-cslot.empty span{color:#8f7458}
.itp-cmp{position:relative;margin:12px -4px 0;border:solid transparent;border-width:24px 22px 20px;border-image:url(${T}cmp_frame.webp) 50 fill / 24px 22px 20px}
.itp-cmp::after{content:"";position:absolute;left:50%;top:-34px;width:52px;height:18px;transform:translateX(-50%);background:url(${T}cmp_lotus.webp) center/100% 100% no-repeat;z-index:2}
.itp-chd{display:flex;align-items:center;gap:5px;flex-wrap:wrap;font-size:11.5px;color:#c9ad86;margin:-9px 0 5px}
.itp-chd b{color:#fff3c8;font-size:12px}.itp-chd b.me{color:var(--q)}.itp-chd img{height:14px;width:auto;filter:drop-shadow(0 0 3px rgba(255,200,80,.6))}
.itp-crows{display:flex;flex-direction:column;gap:3px}
.itp-crow{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(50px,auto);align-items:center;gap:5px;height:24px;padding:0 5px 0 20px;background:var(--rb) center/100% 100% no-repeat}
.itp-crow.up{--rb:url(${T}crow_up.webp)}.itp-crow.down{--rb:url(${T}crow_down.webp)}.itp-crow.same{--rb:url(${T}crow_same.webp)}
.itp-crow .cn{font-size:12px;font-weight:700;color:#f3e2bd;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.itp-crow .cv{display:flex;align-items:center;gap:3px;font-size:11.5px;font-variant-numeric:tabular-nums}.itp-crow .cv i{font-style:normal;color:#a89070}.itp-crow .cv em{font-style:normal;font-size:9px;color:#c9902a}.itp-crow .cv b{color:#fff3c8}
.itp-crow.same .cv b{color:#c9ad86}
.itp-crow .cd{justify-self:end;min-width:50px;height:18px;padding:0 3px 0 16px;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:800;color:#fff;text-shadow:0 1px 0 rgba(0,0,0,.6);background:var(--pb) center/100% 100% no-repeat;white-space:nowrap}
.itp-crow.up .cd{--pb:url(${T}cpill_up.webp)}.itp-crow.down .cd{--pb:url(${T}cpill_down.webp)}.itp-crow.same .cd{--pb:url(${T}cpill_same.webp)}
.itp-cvd{display:flex;align-items:center;justify-content:center;width:82%;margin:6px auto -4px;aspect-ratio:1037/328;padding:0 22%;font-size:12px;font-weight:800;color:#fff3c8;text-shadow:0 1px 0 rgba(0,0,0,.7);background:url(${T}cvd_up.webp) center/100% 100% no-repeat}
.itp-cvd.mix{aspect-ratio:1037/395;padding-top:7%;background-image:url(${T}cvd_mix.webp)}
.itp-cvd span{white-space:nowrap}.itp-cvd b.g{color:#a8ffbc}.itp-cvd b.r{color:#ffb0a4}
.itp-ft{display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 10px;font-size:11.5px;color:#8f7458;background:rgba(0,0,0,.3);border-top:1px solid rgba(255,214,120,.2)}
.itp-ft b{color:#f0c75a;white-space:nowrap}.itp-ft .bind{color:#ff7a6a;font-weight:700;white-space:nowrap}.itp-ft .trade{white-space:nowrap}
/* แผ่นล่างมือถือ: กรอบไม่เลื่อน เนื้อหาเลื่อนข้างใน (ยอดบน/ล่างไม่ถูกตัด) */
.itp-back{position:fixed;inset:0;z-index:var(--uw-z-tip,2100);background:rgba(0,0,0,.5);display:flex;align-items:flex-end;justify-content:center;padding-bottom:calc(10px + env(safe-area-inset-bottom,0px))}
.itp.itp-sheet{position:relative;visibility:visible;pointer-events:auto;width:min(400px,calc(100vw - 8px));display:flex;flex-direction:column}
.itp-sheet .itp-in{overflow-y:auto;overscroll-behavior:contain;max-height:calc(100dvh - 190px)}
.itp-acts{display:flex;gap:6px;margin:26px -13px -24px;position:relative;z-index:4}
.itp-btn{flex:1;min-height:44px;border-radius:8px;border:2px solid #8a5a20;background:linear-gradient(#4a0f0b,#2a0806);color:#f6e7c4;font:700 15px var(--font-ui,"Sarabun",sans-serif);cursor:pointer;touch-action:manipulation}
.itp-btn.main{background:linear-gradient(#fff0b8,#c9902a);border-color:#fff0b8;color:#3a1a02}
.itp-btn.enhance{background:linear-gradient(#ffb35a,#ff8a1e);border-color:#ffd9a6;color:#2a1206}
/* ของ T+ (ยักษ์ช่างทอง): ป้ายเทียร์ใหญ่ใต้ชื่อ (ข้อความในกล่อง plaqueTextBox) · บรรทัดโบนัสตีบวก + ค่าถัดไป */
.itp-tplq{position:relative;display:inline-block;width:112px;margin:-8px -2px -6px;container-type:inline-size}
.itp-tplq img{position:absolute;inset:0;width:100%;height:100%;filter:drop-shadow(0 1px 2px rgba(0,0,0,.6))}
.itp-tplq b{position:absolute;left:var(--l);right:var(--r);top:var(--t);height:var(--h);display:flex;align-items:center;justify-content:center;font-size:12cqi;line-height:1;font-weight:800;color:#fff;-webkit-text-stroke:.14em color-mix(in srgb,var(--tc) 30%,#000);paint-order:stroke;text-shadow:0 0 .4em var(--tc)}
.itp-tprt{display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-top:4px;font-size:12px;font-weight:700;color:#7fe39a}
.itp-tprt i{font-style:normal;color:#c9ad86;font-weight:600}
@media (max-height:520px){.itp:not(.itp-sheet){border-width:40px 30px;border-image-width:40px 30px}.itp:not(.itp-sheet)::before{top:-37px;height:22px;width:46px}.itp:not(.itp-sheet)::after{bottom:-37px;height:21px;width:46px}.itp:not(.itp-sheet) .itp-in{margin:-16px -8px -14px;max-height:calc(100dvh - 86px)}}
@media (prefers-reduced-motion:reduce){.itp-pips i.last::after,.itp-srail i.nx{animation:none}}
@media (prefers-reduced-motion:no-preference){.itp-sheet{animation:itp-up .16s ease-out}.itp.on{animation:itp-in .08s ease-out}}
@keyframes itp-up{from{transform:translateY(24px);opacity:.4}to{transform:none;opacity:1}}
@keyframes itp-in{from{opacity:0}to{opacity:1}}
`;

function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
const img = (src: string, cls = "", alt = ""): HTMLImageElement => { const i = h("img", cls); i.src = src; i.alt = alt; i.draggable = false; return i; };
const num = (v: number) => String(Math.round(v * 100) / 100);

/** วาดโมเดลลงกล่อง (แยกจากการวางตำแหน่ง · ใช้ซ้ำในแผ่นล่างของมือถือได้) */
export function renderTooltip(root: HTMLElement, m: TooltipModel): void {
  const qk: QKey = m.qKey ?? "wht";
  root.style.setProperty("--q", QCOL[qk]);
  const inn = h("div", "itp-in");
  root.appendChild(inn);

  // ---------- หัว: เพชรตีบวก · +N ชื่อ · ป้าย ----------
  const hd = h("div", "itp-hd");
  const enh = m.enh ?? (m.pips ? { lv: m.pips.filter(Boolean).length, max: m.pips.length } : null);
  if (enh) {
    const p = h("div", "itp-pips"); p.title = `ตีบวก +${enh.lv} / +${enh.max}`;
    for (let i = 0; i < enh.max; i++) { const d = h("i", i < enh.lv ? (i >= 15 ? "r" : i >= 10 ? "p" : "g") : ""); if (i === enh.lv - 1) d.classList.add("last"); p.appendChild(d); }
    hd.appendChild(p);
  }
  const nm = h("div", "itp-name");
  const plusM = /^\+(\d+) (.*)$/.exec(m.name);
  if (plusM) { nm.append(h("span", "pl", `+${plusM[1]}`), document.createTextNode(` ${plusM[2]}`)); } else nm.textContent = m.name;
  hd.appendChild(nm);
  const tags = h("div", "itp-tags");
  if (m.excl) {   // ของดันเจี้ยน (พระเครื่อง/ชุดเกล็ดเพชร): ป้าย EXCLUSIVE สีตามคุณภาพแทนป้าย T (แพ็ก dungeon_ui_v3 (1))
    const t = h("span", "itp-tag excl"); t.title = m.tier ? `ของดันเจี้ยน (${m.tier})` : "ของดันเจี้ยน";
    t.style.setProperty("--xi", `url(/ui/dungeon2/ui/exclusive/exclusive_${m.excl}.webp)`); t.appendChild(h("b", "", "EXCLUSIVE"));
    tags.appendChild(t);
  } else if (m.tplus) {   // ของ T+: ป้ายเทียร์ใหญ่ (ภาพ tier_plaque_tN + ข้อความ "TN+" ในกล่องของภาพ)
    const tb = tplusTier(m.tplus.tier)?.plaqueTextBox, t = h("span", "itp-tplq");
    if (tb) { t.style.aspectRatio = String(tb.aspectRatio); t.style.setProperty("--l", `${tb["left%"]}%`); t.style.setProperty("--r", `${tb["right%"]}%`); t.style.setProperty("--t", `${tb["top%"]}%`); t.style.setProperty("--h", `${tb["height%"]}%`); }
    t.style.setProperty("--tc", m.tplus.color);
    t.append(img(`/ui/tplus/tier_plaque_t${m.tplus.tier}.webp`), h("b", "", `T${m.tplus.tier}+`));
    tags.appendChild(t);
  } else if (m.tier) {
    const t = h("span", m.tierNum ? "itp-tag tier" : "itp-tag tier txt", m.tier);
    if (m.tierNum) { t.style.setProperty("--ti", `url(${T}t${m.tierNum}c.webp)`); t.style.setProperty("--tr", TR[m.tierNum - 1]); }
    tags.appendChild(t);
  }
  if (m.kindText) tags.appendChild(h("span", "itp-tag", m.kindText));
  if (m.quality) tags.appendChild(h("span", "itp-tag q", `คุณภาพ${m.quality.name}`));
  if (m.equipped) tags.appendChild(h("span", "itp-tag on", "ใส่อยู่"));
  hd.appendChild(tags);
  inn.appendChild(hd);
  if (m.warn) inn.appendChild(h("div", "itp-warn", m.warn));

  const bd = h("div", "itp-bd");
  inn.appendChild(bd);
  // ---------- ไอคอน + ค่าหลัก + ดาวปลุกเสก ----------
  const top = h("div", "itp-top");
  const ico = h("div", `itp-ico q-${qk}`);
  const def = ITEMS[m.icon.item], si = slotIcon(def);
  if (si.iconUrl) {
    const im = img(si.iconUrl, "it"); if (si.iconSrcset) { im.srcset = si.iconSrcset; im.sizes = "56px"; }
    if (si.pixel) im.style.imageRendering = "pixelated";
    ico.appendChild(im);
  } else ico.appendChild(h("span", "nm", def?.name ?? ""));
  if (enh && enh.lv > 0) ico.appendChild(h("span", "plus", `+${enh.lv}`));
  if (m.element) ico.appendChild(img(`/ui/element/orb_${m.element.key}.webp`, "el", `ธาตุ${m.element.name}`));
  const main = h("div", "itp-main");
  if (m.main) {
    main.appendChild(h("small", "", m.main.label));
    const v = h("div", "v", m.main.value);
    if (m.main.hasBonus) v.appendChild(h("em", "", `(+${m.tplus ? Math.round(m.main.bonus).toLocaleString("en-US") : num(m.main.bonus)})`));
    main.appendChild(v);
    if (m.tplus) { const r = h("div", "itp-tprt", `ตีบวก +${m.tplus.bonusPct}%`); r.appendChild(h("i", "", `· ${m.tplus.next}`)); main.appendChild(r); }
  }
  if (m.pk !== undefined && m.pk !== null) {
    const pk = m.pk, row = h("div", pk ? "itp-pkl" : "itp-pkl off");
    const rail = h("div", pk >= 5 ? "itp-srail max" : "itp-srail");
    for (let i = 1; i <= 5; i++) { const s = h("i", i <= pk ? "on" : i === pk + 1 ? "nx" : ""); s.style.left = `${STAR_X[i - 1]}%`; rail.appendChild(s); }
    row.append(rail, h("span", "", pk ? `ปลุกเสก ${pk} (+${plukPct(pk)}%)` : "ยังไม่ปลุกเสก"));
    main.appendChild(row);
  }
  for (const r of m.rest) main.appendChild(h("div", "itp-rest", `${r.label} ${r.value}`));
  top.append(ico, main);
  bd.appendChild(top);

  // ---------- เลเวล + อาชีพ ----------
  const chips = m.clsRow ?? (m.classes ? m.classes.map((c) => ({ label: c.label, state: c.state === "ok" ? "ok" as const : "no" as const })) : null);
  if (m.reqLevel !== null || chips) {
    const req = h("div", "itp-req");
    if (m.reqLevel !== null) { const s = h("span", "", "เลเวลที่ใส่ได้ "); s.appendChild(h("span", m.reqOk ? "lv" : "lv no", String(m.reqLevel))); if (m.tplus) s.appendChild(document.createTextNode(` · จุติ ${m.tplus.rb}`)); req.appendChild(s); }
    if (chips) { const c = h("div", "itp-cls"); for (const k of chips) c.appendChild(h("span", k.state === "ok" ? "" : k.state, k.label)); req.appendChild(c); }
    bd.appendChild(req);
  }
  bd.appendChild(h("div", "itp-div"));

  // ---------- ข้อมูลชิ้น ----------
  const kv = h("dl", "itp-kv");
  const addKv = (k: string, v: string | Node, color?: string) => { const dd = h("dd"); if (typeof v === "string") dd.textContent = v; else dd.appendChild(v); if (color) dd.style.color = color; kv.append(h("dt", "", k), dd); };
  if (m.info) for (const [k, v] of m.info) addKv(k, v);
  else {
    addKv("ช่องสวม", m.slotText);
    if (!m.enh && m.enhText) addKv("ตีบวก", m.enhText);
  }
  if (m.quality) { const f = document.createDocumentFragment(); f.append(document.createTextNode(`${m.quality.name} `), h("small", "", `(ค่าหลัก ×${m.quality.mult})`)); addKv("คุณภาพ", f, m.quality.color ?? undefined); }
  if (m.element) addKv("ธาตุ", m.element.name, ELEM_COLOR[m.element.key]);
  if (m.origin) addKv("เจ้าของแรก", m.origin);
  bd.appendChild(kv);

  // ---------- ยันต์ (ไอคอน · ชื่อ · ป้ายระดับ+หมวด · ผล · หลอดค่าในช่วง a~b) ----------
  if (m.yan) {
    const y = m.yan;
    bd.appendChild(h("div", "itp-h", "ยันต์"));
    const c = h("div", "itp-ycard"); c.style.setProperty("--tc", y.color);
    const sl = h("span", "itp-ysl"); sl.style.backgroundImage = `url(/ui/smith/yan/slot_${y.t}.webp)`; sl.appendChild(img(`/ui/smith/yan/yan_${y.id}.webp`));
    const t = h("div", "itp-yct"), nm = h("div", "itp-ynm");
    nm.append(h("b", "", y.name), h("i", "", y.tierName), h("i", "c", y.cat));
    const p = h("p"), [pre, post] = y.tpl.split("{v}");
    if (post !== undefined) p.append(pre, h("b", "", String(y.v)), post); else p.textContent = y.text;
    const vv = h("div", "itp-yv"), bar = h("span", "itp-ybar"), fi = h("i"); fi.style.width = `${Math.max(6, y.f * 100)}%`; bar.appendChild(fi);
    vv.append(bar, h("span", "", `${y.a}~${y.b} · ค่า${y.qName}`));
    t.append(nm, p, vv); c.append(sl, t); bd.appendChild(c);
  }
  // ---------- ออฟชั่นพิเศษ ----------
  if (m.optRows?.length) {
    bd.appendChild(h("div", "itp-h", "ออปชั่นพิเศษ"));
    const o = h("div", "itp-opts");
    for (const r of m.optRows) {
      const t = Math.max(0, Math.min(3, r.tier)), d = h("div", `itp-opt ${OPT_CLS[t]}`);
      d.append(img(`${SM}${GEM[t]}.webp`), h("span", "n", r.name), h("span", "val", r.val), h("span", "m", `/ ${r.cap}`));
      o.appendChild(d);
    }
    bd.appendChild(o);
  } else if (m.options?.length) {
    bd.appendChild(h("div", "itp-h", "ออปชั่นพิเศษ"));
    const o = h("div", "itp-opts");
    for (const op of m.options) { const d = h("div", "itp-opt plain"); d.append(h("i"), h("span", "n", op.text)); o.appendChild(d); }
    bd.appendChild(o);
  }
  if (m.set) {
    const c = h("div", "itp-set"), sh = h("div", "itp-set-h");
    sh.append(h("span", "", m.set.name), h("span", "", `${m.set.count}/${m.set.total}`));
    c.appendChild(sh);
    for (const l of m.set.lines) c.appendChild(h("div", l.on ? "itp-set-l on" : "itp-set-l", `${l.on ? "✓" : "○"} ${l.need} ชิ้น: ${l.text}`));
    bd.appendChild(c);
  }
  // ---------- ช่องการ์ด (1 ช่อง) ----------
  if (m.cardSlot) {
    const hh = h("div", "itp-h", "ช่องการ์ด"); hh.appendChild(h("small", "", "(1 ช่อง)")); bd.appendChild(hh);
    const cs = m.cardSlot;
    if (cs.empty) {
      const c = h("div", "itp-cslot empty"), t = h("div");
      t.append(h("b", "", "ว่าง"), h("span", "", "ใส่การ์ดมอนได้ที่ช่างตีบวก"));
      c.append(h("span", "cimg"), t); bd.appendChild(c);
    } else {
      const c = h("div", "itp-cslot"), t = h("div"), ci = slotIcon(ITEMS[cs.item]);
      const pic = ci.iconUrl ? img(ci.iconUrl, "cimg") : h("span", "cimg");
      t.append(h("b", "", cs.name), h("span", "", cs.fx));
      c.append(pic, t); bd.appendChild(c);
    }
  }
  // ---------- เทียบกับชิ้นที่สวม ----------
  if (m.compareRows) {
    const box = h("div", "itp-cmp"), chd = h("div", "itp-chd");
    chd.append(h("span", "", "สวมอยู่"), h("b", "", m.compareRows.oldName ?? "ช่องว่าง"), img(`${T}cmp_arrow.webp`, "", "❯"), h("b", "me", "ชิ้นนี้"));
    const rows = h("div", "itp-crows");
    let up = 0, down = 0;
    for (const r of m.compareRows.rows) {
      const d = Math.round((r.now - r.old) * 100) / 100, c = d > 0 ? "up" : d < 0 ? "down" : "same";
      if (d > 0) up++; else if (d < 0) down++;
      const row = h("div", `itp-crow ${c}`), cv = h("span", "cv");
      cv.append(h("i", "", `${num(r.old)}${r.unit}`), h("em", "", "❯"), h("b", "", `${num(r.now)}${r.unit}`));
      row.append(h("span", "cn", r.label), cv, h("span", "cd", d ? `${num(Math.abs(d))}${r.unit}` : ""));
      rows.appendChild(row);
    }
    box.append(chd, rows);
    if (up || down) {
      const v = h("div", down ? "itp-cvd mix" : "itp-cvd"), s = h("span");
      if (down) s.append(document.createTextNode("ดีขึ้น "), h("b", "g", String(up)), document.createTextNode(" · ลดลง "), h("b", "r", String(down)));
      else s.textContent = up === m.compareRows.rows.length ? "ดีขึ้นทุกค่า" : `ดีขึ้น ${up} ค่า · ไม่มีค่าลดลง`;
      v.appendChild(s); box.appendChild(v);
    }
    bd.appendChild(box);
  } else if (m.compare) {
    const c = h("div", "itp-set"), v = h("b", "", m.compare.text);
    v.style.color = m.compare.up === null ? "#e8d6ae" : m.compare.up ? "#7fe39a" : "#ff7a6a";
    c.append(h("span", "", "เทียบกับที่สวมอยู่ "), v); bd.appendChild(c);
  }

  // ---------- ท้าย: วิธีใช้ · ผูกตัว/ซื้อขายได้ ----------
  const isGear = m.enh !== undefined || m.cardSlot !== undefined;
  if (m.hint || m.sellPrice !== null || isGear) {
    const f = h("div", "itp-ft");
    f.appendChild(h("span", "", m.hint));
    const right = h("span");
    if (m.sellPrice !== null) right.appendChild(h("b", "", `ขาย ${m.sellPrice.toLocaleString("en-US")} เบี้ย `));
    if (isGear) right.appendChild(m.bound ? h("span", "bind", "ผูกตัว") : h("span", "trade", "ซื้อขายได้"));
    if (right.childNodes.length) f.appendChild(right);
    inn.appendChild(f);
  }
}

/** วางกล่องข้างช่อง (ขวาก่อน ไม่พอใช้ซ้าย) และบีบให้อยู่ในจอ */
export function placeBeside(box: HTMLElement, a: DOMRect, vw: number, vh: number, gap = 8): void {
  const w = box.offsetWidth, hh = box.offsetHeight;
  let x = a.right + gap;
  if (x + w > vw - 4) x = a.left - gap - w;
  x = Math.max(4, Math.min(x, vw - w - 4));
  const y = Math.max(4, Math.min(a.top + a.height / 2 - hh / 2, vh - hh - 4));
  box.style.left = `${Math.round(x)}px`; box.style.top = `${Math.round(y)}px`;
}

/** วางข้างช่องและย่อทั้งใบเมื่อสูงเกินจอ (ทูลทิปชี้เมาส์เลื่อนไม่ได้ · ไม่ตัดเนื้อหาท้ายใบ) */
export function fitPlace(box: HTMLElement, a: DOMRect, vw: number, vh: number): void {
  box.classList.remove("itp-fit"); box.style.transform = "";   // ล้างการย่อของใบก่อน (เดิมค้าง: ชี้ของยาวเกินจอครั้งเดียว ใบถัดไปทุกใบเล็กตาม · ผู้ใช้แจ้ง 2026-11-14)
  const w = box.offsetWidth, hh = box.offsetHeight, k = Math.min(1, (vh - 8) / Math.max(1, hh), (vw - 8) / Math.max(1, w));
  if (k >= 0.999) { placeBeside(box, a, vw, vh); return; }
  box.classList.add("itp-fit"); box.style.transform = `scale(${k.toFixed(4)})`;
  const sw = w * k, sh = hh * k;
  let x = a.right + 8; if (x + sw > vw - 4) x = a.left - 8 - sw;
  x = Math.max(4, Math.min(x, vw - sw - 4));
  const y = Math.max(4, Math.min(a.top + a.height / 2 - sh / 2, vh - sh - 4));
  box.style.left = `${Math.round(x)}px`; box.style.top = `${Math.round(y)}px`;
}

export function createItemTooltip(getCtx: () => TipContext) {
  if (!document.getElementById("itp-css")) { const st = h("style"); st.id = "itp-css"; st.textContent = TOOLTIP_CSS; document.head.appendChild(st); }
  const box = h("div", "itp"); box.setAttribute("role", "tooltip"); box.setAttribute("aria-hidden", "true");
  document.body.appendChild(box);
  let anchor: HTMLElement | null = null;
  const hide = () => { anchor = null; box.classList.remove("on"); box.replaceChildren(); document.removeEventListener("pointermove", watch, true); };
  // ช่องถูกวาดใหม่ (กระเป๋า render ซ้ำ) หรือเมาส์ออกนอกช่อง โดยไม่มี pointerleave → ปิดเอง
  function watch(e: PointerEvent) { if (!anchor || !anchor.isConnected || !(e.target instanceof Node && anchor.contains(e.target))) hide(); }
  let sheetEl: HTMLElement | null = null;
  const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopImmediatePropagation(); e.preventDefault(); closeSheet(); } };
  function closeSheet() { sheetEl?.remove(); sheetEl = null; document.removeEventListener("keydown", onKey, true); }
  return {
    /** bottom sheet (มือถือ): แตะนอกกล่อง / ปุ่มปิด / Esc = ปิด · ปุ่มเรียก handler เดิมแล้วปิด · false = ไม่ใช่อุปกรณ์ (ไม่เปิด) */
    sheet(req: TipRequest, actions: SheetAction[]): boolean {
      const m = buildTooltip({ item: req.item, ref: req.ref, ctx: getCtx(), hint: req.hint ?? "" });
      if (!m) return false;
      if (req.tierLabel) m.tier = req.tierLabel;
      hide(); closeSheet();
      const back = h("div", "itp-back"), card = h("div", "itp itp-sheet");
      card.setAttribute("role", "dialog"); card.setAttribute("aria-modal", "true"); card.setAttribute("aria-label", m.name);
      renderTooltip(card, m);
      const acts = h("div", "itp-acts");
      for (const a of actions) { const b = h("button", a.main ? "itp-btn main" : a.tone === "enhance" ? "itp-btn enhance" : "itp-btn", a.label); b.type = "button"; b.addEventListener("click", () => { closeSheet(); a.run(); }); acts.appendChild(b); }
      const x = h("button", "itp-btn", "ปิด"); x.type = "button"; x.addEventListener("click", closeSheet); acts.appendChild(x);
      card.appendChild(acts);
      back.addEventListener("pointerdown", (e) => { if (e.target === back) { e.preventDefault(); closeSheet(); } });
      back.appendChild(card); document.body.appendChild(back); sheetEl = back;
      document.addEventListener("keydown", onKey, true);
      return true;
    },
    show(a: HTMLElement, req: TipRequest) {
      const m = buildTooltip({ item: req.item, ref: req.ref, ctx: getCtx(), hint: req.hint ?? "คลิกเพื่อดูรายละเอียด / สวมใส่" });
      if (!m) { hide(); return; }
      if (req.tierLabel) m.tier = req.tierLabel;
      box.replaceChildren(); box.style.transform = ""; box.classList.remove("itp-fit"); renderTooltip(box, m);
      anchor = a; box.classList.add("on");
      fitPlace(box, a.getBoundingClientRect(), window.innerWidth, window.innerHeight);   // ยาวเกินจอ = ย่อทั้งใบให้พอดี (ไม่ตัดกล่องเทียบ/ท้าย)
      document.addEventListener("pointermove", watch, true);
    },
    hide,
    /** สำหรับเทสต์ */
    sheetOpen: () => !!sheetEl,
  };
}
