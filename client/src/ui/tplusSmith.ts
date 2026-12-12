// หน้าต่างยักษ์ช่างทอง (ลานบัวทิพย์ · แพ็ก 20261117/01_tplus_smith _preview/enhance_*, smelt_*, inherit_*, transfer_*, auto_running_pc)
// 4 แท็บ: ตีบวก T+ (+ตีออโต้) · หลอมบาร์รุ้ง · สืบทอดของเก่า · ย้ายตีบวก T+ · คลาสขึ้นต้น ts- ขอบเขตใน #ts-ov · กรอบ/ปุ่มใช้ชุดเดียวกับหน้าเลือกดันเจี้ยน (/ui/dungeon2/ui)
// ที่นี่แค่แสดงผลและส่งความตั้งใจ (tp_enh / tp_smelt / tp_inherit / tp_transfer) · server ตรวจระยะ/ของ/เบี้ย สุ่มและหักเองทุกครั้ง แล้วตอบ tp_res
// ตีออโต้: client ส่งคำขอทีละครั้งตามจังหวะ 700 ms (รอผลก่อนส่งครั้งถัดไป) · ล็อกการเลือกของ/แท็บระหว่างออโต้
import { ITEMS, slotIcon } from "../../../shared/items";
import { INHERIT_FEE, SMELT_BIA, SMELT_ORE, TPLUS_BY_ITEM, TPLUS_DATA, TPLUS_ENH_MAX, TPLUS_PACK_CLASS, TPLUS_POWER_BOOST, parseTplus, tplusBonusPct, tplusEnhRow, tplusMainStat, tplusTier } from "../../../shared/tplus";
import { TPLUS_AUTO_MS, TPLUS_GUARD_ITEM, TPLUS_LUCK_ITEM, tplusBound, tplusRate, tplusSlotKey, tplusSmeltMax, tplusTransferCost, tplusTransferLevel } from "../../../shared/tplusSmith";
import { EQUIP, SLOTS } from "../../../shared/equipment";
import type { ClientMsg, ServerMsg, TpUi, TpUiItem } from "../../../shared/protocol";
import { hideItemTip, openItemSheet, showItemTip } from "./itemTooltipHook";

type TpRes = Extract<ServerMsg, { t: "tp_res" }>;
type MallMsg = Extract<ServerMsg, { t: "mall_state" | "mall_ok" | "mall_error" }>;
const U = "/ui/dungeon2/ui", P = "/ui/tplus";
const num = (n: number) => Math.round(n).toLocaleString("en-US");
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const SUPREME_PRODUCT = "scroll_transfer_supreme", SUPREME_GOLD = TPLUS_DATA.items.scroll_transfer_supreme?.mallPriceGold ?? 100;
const IMG = { ore: `${P}/items/rainbow-ore.webp`, bar: `${P}/items/rainbow-bar.webp`, sc1: `${P}/items/scroll-transfer.webp`, sc2: `${P}/items/scroll-transfer-supreme.webp`, bia: "/ui/shop/cowrie.png", gold: "/ui/shop/gold.png", luck: slotIcon(ITEMS[TPLUS_LUCK_ITEM]).iconUrl ?? "", guard: slotIcon(ITEMS[TPLUS_GUARD_ITEM]).iconUrl ?? "" };
const SLOT_NAME = Object.fromEntries(SLOTS.map((s) => [s.key, s.name])) as Record<string, string>;
const gearImg = (item: string): string => { const t = parseTplus(item); return t ? `${P}/gear/${TPLUS_PACK_CLASS[t.cls]}_t${t.tier}_${t.slot}.webp` : slotIcon(ITEMS[item]).iconUrl ?? ""; };
const nameOf = (item: string) => ITEMS[item]?.name ?? item;
const tierOf = (item: string) => TPLUS_BY_ITEM.get(item)?.tier ?? 0;
const colorOf = (item: string) => TPLUS_BY_ITEM.get(item)?.color ?? "#c9a46a";
const mainOf = (item: string, lv: number) => tplusMainStat(item, lv);

const CSS = `
#ts-ov{position:fixed;inset:0;z-index:62;display:flex;align-items:center;justify-content:center;background:rgba(12,5,6,.62);font-family:Sarabun,"Noto Sans Thai",sans-serif;color:#4a2410;-webkit-tap-highlight-color:transparent}
#ts-ov[hidden]{display:none}
#ts-ov *,#ts-ov *::before,#ts-ov *::after{box-sizing:border-box}
#ts-ov button{font-family:inherit;cursor:pointer;margin:0;width:auto;box-shadow:none}
#ts-ov button:disabled{cursor:not-allowed}
#ts-ov .ts-ago{width:calc(100% - 8px)}
#ts-ov .a-go .ts-go{width:100%}
#ts-ov img{-webkit-user-drag:none;user-select:none}
.ts-box{position:relative;width:min(1000px,calc(100% - 80px));max-height:calc(var(--game-vh,100vh) - 70px);display:flex}
.ts-win{position:relative;isolation:isolate;flex:1;min-width:0;min-height:0;border:30px solid transparent;padding:10px 8px 6px;display:flex;flex-direction:column}
.ts-win::before{content:"";position:absolute;inset:-14px;z-index:-1;background:url(${U}/kranok_cream_tile.jpg) 0 0/256px repeat}
.ts-win::after{content:"";position:absolute;inset:-30px;z-index:1;pointer-events:none;border:30px solid transparent;border-image:url(${U}/frame_9slice.png) 150 stretch}
.ts-plq{position:absolute;z-index:2;top:-46px;left:50%;width:270px;height:56px;transform:translateX(-50%);background:url(${U}/title_plaque.png) center/100% 100% no-repeat;display:flex;align-items:center;justify-content:center;color:#fff1c9;font-weight:700;font-size:19px;text-shadow:0 2px 2px #4b0b04;pointer-events:none}
.ts-x{position:absolute;z-index:3;top:-46px;right:-50px;width:46px;height:46px;border:0;padding:0;background:url(${U}/btn_close.png) center/contain no-repeat}
.ts-x:hover{filter:brightness(1.12)}
.ts-scroll{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;display:flex;flex-direction:column;gap:12px;padding:2px 2px 4px}
.ts-npc{display:flex;align-items:center;gap:12px;padding:8px 12px;border-radius:8px;background:linear-gradient(180deg,#5a1210,#3a0a08);border:2px solid #c8963c;color:#fbe9c6;font-size:14px;line-height:1.45}
.ts-npc .av{flex:none;width:52px;height:52px;border-radius:50%;background:radial-gradient(circle,#4a6a6a,#1a2a2a);border:2px solid #d8b060;box-shadow:0 0 0 2px #3a0a08;overflow:hidden;display:flex;align-items:flex-end;justify-content:center}
.ts-npc .av img{width:150%;height:auto;margin-bottom:-18%;image-rendering:auto}
.ts-npc b{color:#ffd88a}
.ts-npc .say{flex:1;min-width:0}
.ts-chips{flex:none;display:flex;gap:6px;flex-wrap:wrap}
.ts-chip{display:flex;align-items:center;gap:6px;padding:3px 12px 3px 6px;border-radius:999px;border:1.5px solid #d8b060;background:rgba(0,0,0,.25);font-weight:800;font-size:15px;color:#fff3d6;white-space:nowrap}
.ts-chip img{width:26px;height:26px;object-fit:contain}
.ts-tabs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
.ts-tab{height:48px;min-width:0;border-style:solid;border-width:0 30px;border-image:url(${U}/ui_btn_red.png) 0 90 fill stretch;background:none;color:#fff2d3;font-weight:700;font-size:15px;text-shadow:0 1px 2px #3a0703;padding:0;white-space:nowrap}
.ts-tab.on{border-image-source:url(${U}/ui_btn.png);border-image-slice:0 165 0 160 fill;color:#5a1a04;text-shadow:0 1px 0 #ffe9a0}
.ts-tab:disabled{filter:grayscale(.5) brightness(.85)}
.ts-pn{position:relative;border-style:solid;border-width:40px 26px 20px;border-image:url(${U}/panel.webp) 185 175 110 fill stretch;padding:4px 2px 2px;min-width:0}
.ts-pn>.hd{position:absolute;top:-35px;left:-6px;right:-6px;height:29px;display:flex;align-items:center;justify-content:space-between;gap:6px;color:#fff1c9;font-weight:700;font-size:15px;text-shadow:0 1px 2px #4b0b04;padding:0 20px;white-space:nowrap}
.ts-pn>.hd small{font-size:12px;font-weight:600;overflow:hidden;text-overflow:ellipsis}
/* รายการของ */
.ts-list{display:flex;flex-direction:column;gap:7px;max-height:440px;overflow:auto;padding:2px 4px 4px;overscroll-behavior:contain}
.ts-gi{position:relative;display:flex;align-items:center;gap:8px;width:100%;padding:5px 7px;border-radius:9px;border:2px solid #ecd6a8;background:#fffaf0;text-align:left;color:#4a2410}
.ts-gi.on{border-color:#c0301a;background:linear-gradient(180deg,#fff2cc,#ffe2a0);box-shadow:0 0 0 2px rgba(192,48,26,.25)}
.ts-gi.dim{opacity:.5}
.ts-gi .ic{position:relative;flex:none;width:46px;height:46px;border-radius:8px;border:2px solid var(--tc,#c9a46a);background:radial-gradient(circle at 50% 40%,color-mix(in srgb,var(--tc,#c9a46a) 40%,#2a1010),#1a0808);display:flex;align-items:center;justify-content:center}
.ts-gi .ic img{width:88%;height:88%;object-fit:contain}
.ts-gi .ic .pl{position:absolute;right:-5px;bottom:-6px;font-size:12px;font-weight:800;color:#fff;text-shadow:0 0 2px #000,0 1px 2px #000,0 0 3px #000}
.ts-gi .nm{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.ts-gi .nm b{font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ts-gi .nm small{display:flex;align-items:center;gap:2px 6px;flex-wrap:wrap;font-size:11.5px;font-weight:700;color:#6a4a2a}
.ts-gi .nm small .tg{display:inline-flex;gap:4px;flex:none}
.ts-gi .nm small .st{white-space:nowrap}
.ts-tag{display:inline-block;padding:0 6px;border-radius:4px;background:var(--tc,#888);color:#fff;font-size:11px;font-weight:800;line-height:16px;text-shadow:0 1px 0 rgba(0,0,0,.35)}
.ts-eqt{display:inline-block;padding:0 6px;border-radius:4px;background:#2f7a3f;color:#eaffe8;font-size:11px;font-weight:800;line-height:16px}
.ts-lk{display:inline-block;padding:0 6px;border-radius:4px;background:#7a2a1a;color:#ffe;font-size:11px;font-weight:800;line-height:16px}
.ts-empty{padding:16px 8px;text-align:center;color:#8a6a4a;font-size:13.5px;font-weight:700}
/* ตีบวก */
.ts-eg{display:grid;grid-template-columns:210px minmax(0,1fr) 262px;grid-template-areas:"list stage side" "list auto side" "note note go";gap:14px;align-items:start}
.ts-eg>.a-list{grid-area:list}.ts-eg>.a-stage{grid-area:stage}.ts-eg>.a-auto{grid-area:auto}.ts-eg>.a-side{grid-area:side}.ts-eg>.a-note{grid-area:note}.ts-eg>.a-go{grid-area:go;align-self:end}
.ts-stage{position:relative;border-radius:12px;border:2.5px solid #c8963c;background:radial-gradient(ellipse at 50% 55%,#4a1208 0%,#200606 55%,#120303 100%);padding:10px 10px 12px;color:#fbe9c6;overflow:hidden;box-shadow:inset 0 0 30px rgba(0,0,0,.6)}
.ts-sh{display:flex;align-items:center;justify-content:center;gap:8px;min-height:44px}
.ts-sh b{font-size:18px;font-weight:800;color:#fff3d6;text-shadow:0 2px 2px #000;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ts-ss{text-align:center;font-size:12.5px;color:#e8cfa8;margin-top:-2px}
.ts-tplq{position:relative;flex:none;display:inline-block;width:96px;container-type:inline-size}
.ts-tplq img{position:absolute;inset:0;width:100%;height:100%;filter:drop-shadow(0 1px 2px rgba(0,0,0,.6))}
.ts-tplq b{position:absolute;left:var(--l);right:var(--r);top:var(--t);height:var(--h);display:flex;align-items:center;justify-content:center;font-size:13cqi;line-height:1;font-weight:800;color:#fff;-webkit-text-stroke:.14em color-mix(in srgb,var(--tc) 30%,#000);paint-order:stroke;text-shadow:0 0 .4em var(--tc)}
.ts-tplq.sm{width:64px}
.ts-alt{position:relative;width:min(290px,78%);aspect-ratio:900/963;margin:2px auto 0}
.ts-alt>img.ring{position:absolute;inset:0;width:100%;height:100%;z-index:2;pointer-events:none}
.ts-halo{position:absolute;z-index:1;left:53.4%;top:40%;width:62%;aspect-ratio:1;transform:translate(-50%,-50%);border-radius:50%;background:conic-gradient(#ff4a4a,#ffb02a,#fff34a,#4aff7a,#4ad8ff,#6a6aff,#d04aff,#ff4a4a);filter:blur(12px);opacity:calc(.16 + var(--lv,0) * .028);animation:ts-spin 9s linear infinite;pointer-events:none}
.ts-orb{position:absolute;z-index:3;left:53.4%;top:40%;width:44%;aspect-ratio:1;transform:translate(-50%,-50%);border-radius:50%;display:flex;align-items:center;justify-content:center}
.ts-orb img{width:74%;height:74%;object-fit:contain;filter:drop-shadow(0 3px 4px rgba(0,0,0,.6))}
.ts-orb .lvb{position:absolute;left:50%;bottom:-14%;transform:translateX(-50%);font-size:20px;font-weight:900;color:#fff;text-shadow:0 0 3px #000,0 2px 2px #000,0 0 8px rgba(255,210,90,.8)}
.ts-orb.hit{animation:ts-hit .3s ease-out}
.ts-orb.ok img{animation:ts-ok .8s ease-out}
.ts-orb.bad img{animation:ts-bad .5s ease-out}
@keyframes ts-spin{to{transform:translate(-50%,-50%) rotate(360deg)}}
@keyframes ts-hit{40%{transform:translate(-50%,-50%) scale(.92)}}
@keyframes ts-ok{0%{filter:brightness(1)}30%{filter:brightness(2.2) drop-shadow(0 0 16px #fff6b0);transform:scale(1.15)}100%{filter:brightness(1)}}
@keyframes ts-bad{20%,60%{transform:translateX(-6px)}40%,80%{transform:translateX(6px)}}
.ts-res{position:absolute;z-index:6;left:50%;top:44%;transform:translate(-50%,-50%);font-size:40px;font-weight:900;white-space:nowrap;pointer-events:none;opacity:0;text-shadow:0 0 4px #000,0 3px 3px #000}
.ts-res.go{animation:ts-res 1.6s ease-out}
@keyframes ts-res{0%{opacity:0;transform:translate(-50%,-30%) scale(.7)}15%{opacity:1;transform:translate(-50%,-50%) scale(1.08)}70%{opacity:1}100%{opacity:0;transform:translate(-50%,-70%)}}
.ts-sp{position:absolute;z-index:5;left:53%;top:42%;width:7px;height:7px;border-radius:50%;background:var(--c);box-shadow:0 0 8px var(--c);pointer-events:none;animation:ts-sp .9s ease-out forwards}
@keyframes ts-sp{to{transform:translate(var(--dx),var(--dy)) scale(.3);opacity:0}}
.ts-pb{position:relative;width:min(330px,94%);aspect-ratio:720/188;margin:4px auto 0}
.ts-pb img{position:absolute;inset:0;width:100%;height:100%}
.ts-pb img.fill{clip-path:inset(0 calc(100% - var(--x)) 0 0);transition:clip-path .5s}
.ts-pb .cells{position:absolute;left:9.5%;width:81.4%;top:37%;height:30%;display:flex}
.ts-pb .cells i{flex:1;border-right:1px solid rgba(0,0,0,.18)}
.ts-pb .cells i:last-child{border-right:0}
.ts-pb .cells i.nx{background:rgba(255,214,90,.55);box-shadow:0 0 8px #ffd85a;animation:ts-blink 1s ease-in-out infinite}
@keyframes ts-blink{50%{opacity:.15}}
.ts-rate{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 14px;border-radius:9px;background:linear-gradient(180deg,#4a0e0c,#2e0806);border:2px solid #c8963c;color:#fbe9c6}
.ts-rate small{display:block;font-size:12.5px;line-height:1.35}
.ts-rate b{font-size:30px;font-weight:900;color:#ffe08a;text-shadow:0 2px 0 #3a0a04}
.ts-rate b.mid{color:#ffc06a}.ts-rate b.lo{color:#ff8a7a}
.ts-side{display:flex;flex-direction:column;gap:12px;min-width:0}
.ts-rows{display:flex;flex-direction:column;gap:6px;padding:0 4px 4px}
.ts-row{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:5px 9px;border-radius:7px;border:1.5px solid #ecd6a8;background:#fffaf0;font-size:13.5px;font-weight:700}
.ts-row img{width:28px;height:28px;object-fit:contain;flex:none}
.ts-row .l{display:flex;align-items:center;gap:8px;min-width:0}
.ts-row em{font-style:normal;font-weight:800;color:#5a1a08;text-align:right}
.ts-row em .up{color:#2f8a3f}
.ts-row em.no,.ts-row em .no{color:#c0201a}
.ts-ck{display:flex;align-items:center;gap:9px;width:100%;padding:6px 10px;border-radius:8px;border:1.5px solid #ecd6a8;background:#fffaf0;text-align:left;color:#4a2410}
.ts-ck i{flex:none;width:24px;height:24px;background:url(${U}/cb0.png) center/100% 100% no-repeat}
.ts-ck[aria-checked="true"] i{background-image:url(${U}/cb1.png)}
.ts-ck img{width:30px;height:30px;object-fit:contain;flex:none}
.ts-ck span{display:flex;flex-direction:column;min-width:0;font-size:13.5px;font-weight:800}
.ts-ck small{font-size:11.5px;font-weight:600;color:#6a4a2a}
.ts-ck:disabled{opacity:.55}
.ts-fail{padding:7px 10px;border-radius:8px;background:#fff0e0;border:1.5px solid #f0c8a0;font-size:12.5px;line-height:1.45;color:#6a3a1a}
.ts-fail b{color:#c0201a}
.ts-note{font-size:12.5px;color:#6a4a2a;line-height:1.5}
.ts-note b{color:#8a1a0a}
.ts-go{flex:none;height:64px;width:100%;min-width:220px;border-style:solid;border-width:0 42px;border-image:url(${U}/ui_btn.png) 0 165 0 160 fill stretch;background:none;color:#5a1a04;font-weight:800;font-size:20px;text-shadow:0 1px 0 #ffe9a0;padding:0}
.ts-go:disabled{border-image-source:url(${U}/ui_btn_off.png);color:#303030;text-shadow:0 1px 0 #ddd}
.ts-dev{display:none}
/* ตีออโต้ */
.ts-auto{transition:box-shadow .3s}
.ts-auto.run{box-shadow:0 0 0 3px #ff9a2a,0 0 16px rgba(255,140,40,.6);border-radius:6px}
.ts-ag{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:0 4px}
.ts-stp{display:flex;align-items:center;justify-content:space-between;gap:4px;padding:4px 6px;border-radius:8px;border:1.5px solid #ecd6a8;background:#fffaf0;font-size:13.5px;font-weight:800}
.ts-stp>span:first-child{white-space:nowrap;flex:1;min-width:0}
.ts-stp .v{min-width:32px;text-align:center;color:#c0301a;font-size:16px}
#ts-ov .ts-stp button{width:28px;height:28px;flex:none;border-radius:50%;border:2px solid #8a1a10;background:radial-gradient(circle at 50% 35%,#e0402a,#a01a10);color:#fff;font-size:17px;font-weight:900;line-height:1;padding:0}
#ts-ov .ts-stp button:disabled{background:#c8c0b4;border-color:#a8a098;color:#f0f0f0}
.ts-opts{display:flex;flex-wrap:wrap;gap:4px 14px;padding:8px 6px 6px}
.ts-opt{display:flex;align-items:center;gap:7px;border:0;background:none;padding:2px 0;font-size:13px;font-weight:700;color:#4a2410;text-align:left}
.ts-opt i{flex:none;width:22px;height:22px;background:url(${U}/cb0.png) center/100% 100% no-repeat}
.ts-opt[aria-checked="true"] i{background-image:url(${U}/cb1.png)}
.ts-opt:disabled{opacity:.6}
.ts-ago{display:block;width:calc(100% - 8px);height:44px;margin:2px 4px 4px;border-radius:999px;border:2px solid #a87a20;background:linear-gradient(180deg,#fff0a8,#d8a830);color:#4a1a04;font-size:16px;font-weight:800}
.ts-ago.on{border-color:#6a0a04;background:linear-gradient(180deg,#e0402a,#9a1408);color:#fff3d6}
.ts-ago:disabled{background:#d8d0c4;border-color:#a8a098;color:#777}
.ts-alog{margin:2px 4px 4px;padding:6px 8px;border-radius:8px;border:1.5px solid #ecd6a8;background:#fffaf0;font-size:12.5px;color:#4a2410}
.ts-alog .g4{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;margin-bottom:4px}
.ts-alog .g4 div{display:flex;flex-direction:column;align-items:center;padding:3px 0;border-radius:6px;background:#f6ead0}
.ts-alog .g4 b{font-size:16px;color:#a8301a}.ts-alog .g4 small{font-size:11px;color:#6a4a2a}
.ts-alog .why{color:#c0301a;font-weight:800}
/* หลอม */
.ts-sg{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px;align-items:start}
.ts-scene{position:relative;width:100%;aspect-ratio:1100/733;border-radius:12px;border:2.5px solid #7a3a1a;overflow:hidden;background:url(${P}/smelt_forge_bg.webp) center/cover no-repeat}
.ts-scene .ts-sore,.ts-scene .ts-sbar{position:absolute;width:22%;transform:translate(-50%,-88%);pointer-events:auto}
.ts-scene .ts-sore{left:17%;top:76%}.ts-scene .ts-sbar{left:83.5%;top:75%}
.ts-scene .ts-sore img,.ts-scene .ts-sbar img{width:100%;height:auto;display:block;filter:drop-shadow(0 4px 6px rgba(0,0,0,.6))}
.ts-scene .ts-sore b,.ts-scene .ts-sbar b{position:absolute;right:-6%;bottom:2%;font-size:16px;font-weight:900;color:#fff;text-shadow:0 0 3px #000,0 2px 2px #000}
.ts-scene .ts-sore.melt img{animation:ts-melt .8s ease-in forwards}
.ts-scene .ts-sbar.pop img{animation:ts-pop .6s ease-out}
@keyframes ts-melt{to{transform:scale(.4) translateY(30%);opacity:.2;filter:brightness(2.5)}}
@keyframes ts-pop{0%{transform:scale(.4);opacity:0}60%{transform:scale(1.18);opacity:1}100%{transform:scale(1)}}
.ts-scene .ts-srun{position:absolute;left:28%;top:72%;width:9%;aspect-ratio:1;border-radius:50%;transform:translate(-50%,-50%);background:radial-gradient(circle,#fff 0%,rgba(255,255,255,.85) 25%,rgba(255,255,255,0) 70%);opacity:0;pointer-events:none;mix-blend-mode:screen}
.ts-scene.go .ts-srun{animation:ts-run .8s ease-in-out}
.ts-scene .ts-sflash{position:absolute;inset:0;background:radial-gradient(circle at 50% 60%,rgba(255,255,255,.95),rgba(255,230,180,.5) 40%,rgba(255,200,120,0) 75%);opacity:0;pointer-events:none}
.ts-scene.go .ts-sflash{animation:ts-flash .5s ease-out .65s}
@keyframes ts-run{0%{left:28%;top:72%;opacity:0}10%{opacity:1}25%{left:34%;top:80%}75%{left:66%;top:80%}90%{opacity:1}100%{left:72%;top:72%;opacity:0}}
@keyframes ts-flash{0%{opacity:0}30%{opacity:1}100%{opacity:0}}
.ts-rec{text-align:center;font-weight:800;font-size:15px;color:#5a1a08;padding:2px 0 4px}
.ts-rec em{font-style:normal;color:#c0301a}
.ts-qty{display:flex;align-items:center;justify-content:center;gap:8px;padding:4px 0 8px}
#ts-ov .ts-qty .rb{width:38px;flex:none;height:38px;border-radius:50%;border:2px solid #c09050;background:linear-gradient(180deg,#fff2c6,#e8c070);color:#6a3a10;font-size:20px;font-weight:800;padding:0;line-height:1}
.ts-qty .rb:disabled,.ts-qty .mx:disabled{background:linear-gradient(180deg,#e8e4dc,#c8c0b4)!important;border-color:#a8a098!important;color:#8a8478!important}
.ts-qty .n{width:70px;height:34px;border-radius:7px;border:2px solid #d9b98a;background:#fffaf0;font-size:20px;font-weight:800;color:#5a1a08;display:flex;align-items:center;justify-content:center}
.ts-qty .mx{height:38px;padding:0 12px;border-radius:999px;border:2px solid #c09050;background:linear-gradient(180deg,#fff2c6,#e8c070);color:#6a3a10;font-size:14px;font-weight:800}
.ts-foot{display:flex;align-items:flex-end;gap:12px}
.ts-foot .ts-note{flex:1;min-width:0}
.ts-foot .ts-go{width:auto;min-width:250px}
/* สืบทอด / ย้าย */
.ts-ig{display:grid;grid-template-columns:220px minmax(0,1fr) 220px;gap:14px;align-items:start}
.ts-mid{display:flex;flex-direction:column;gap:12px;min-width:0}
.ts-vis{position:relative;display:flex;align-items:center;justify-content:space-around;gap:6px;padding:12px 8px 10px;border-radius:12px;border:2.5px solid #7a3a1a;background:linear-gradient(rgba(30,6,4,.25),rgba(30,6,4,.55)),url(${P}/smelt_forge_bg.webp) center/cover;min-height:200px;color:#fff3d6}
.ts-vis.go{animation:ts-vflash .8s ease-out}
@keyframes ts-vflash{30%{filter:brightness(1.8)}}
.ts-sd{display:flex;flex-direction:column;align-items:center;gap:3px;width:42%;min-width:0;text-align:center}
.ts-sd .bi{position:relative;width:min(110px,100%);aspect-ratio:1;border-radius:12px;border:3px solid var(--q,#c9a46a);background:radial-gradient(circle at 50% 40%,color-mix(in srgb,var(--q,#c9a46a) 35%,#2a1010),#140606);display:flex;align-items:center;justify-content:center;box-shadow:0 0 14px color-mix(in srgb,var(--q,#c9a46a) 50%,transparent)}
.ts-sd .bi img{width:84%;height:84%;object-fit:contain}
.ts-sd .bi .lv{position:absolute;right:-4px;bottom:-8px;font-size:22px;font-weight:900;color:#fff;text-shadow:0 0 3px #000,0 2px 2px #000}
.ts-sd .bi.gone{filter:saturate(.7)}
.ts-sd .bi.empty{border-style:dashed;background:rgba(0,0,0,.35);box-shadow:none}
.ts-sd b{font-size:13.5px;text-shadow:0 1px 2px #000;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ts-sd small{font-size:12px;color:#ffe2b0;text-shadow:0 1px 2px #000}
.ts-ar{font-size:28px;font-weight:900;color:#ffd86a;text-shadow:0 2px 3px #000}
.ts-warn{padding:2px 6px 4px;font-size:12.5px;color:#a8301a;font-weight:700}
.ts-scs{display:grid;grid-template-columns:1fr 1fr;gap:10px;padding:0 4px}
.ts-scw{display:flex;flex-direction:column;gap:6px;align-items:stretch;min-width:0}
.ts-sc{display:flex;flex-direction:column;align-items:center;gap:1px;padding:6px 4px;border-radius:10px;border:2px solid #ecd6a8;background:#fffaf0;color:#4a2410}
.ts-sc.on{border-color:#c0301a;background:linear-gradient(180deg,#fff2cc,#ffe2a0)}
.ts-sc:disabled{opacity:.55}
.ts-sc img{width:60px;height:60px;object-fit:contain}
.ts-sc b{font-size:13.5px}.ts-sc small{font-size:12px;color:#6a4a2a}.ts-sc em{font-style:normal;font-size:12px;font-weight:800;color:#a8301a}
.ts-buy{height:38px;border-radius:999px;border:2px solid #a87a20;background:linear-gradient(180deg,#fff0a8,#d8a830);color:#4a1a04;font-size:12.5px;font-weight:800;padding:0 4px;white-space:nowrap;display:flex;align-items:center;justify-content:center;gap:4px}
.ts-buy img{width:18px;height:18px}
.ts-src{font-size:12px;color:#6a4a2a;text-align:center;line-height:1.3;padding-top:4px}
.ts-gold{display:flex;justify-content:flex-end;align-items:center;gap:4px;padding:6px 6px 2px;font-size:13px;font-weight:700;color:#6a4a2a}
.ts-gold img{width:18px;height:18px}.ts-gold b{color:#a8701a}
/* หน้าต่างยืนยัน */
.ts-mod{position:absolute;inset:0;z-index:8;display:flex;align-items:center;justify-content:center;background:rgba(10,3,3,.6)}
.ts-mod[hidden]{display:none}
.ts-card{width:min(420px,calc(100% - 24px));padding:18px;border-radius:14px;border:2px solid #f0b060;background:radial-gradient(circle at 50% 0,#6a1410,#3a0806);color:#fbe9c6;text-align:center;box-shadow:0 10px 30px rgba(0,0,0,.6)}
.ts-card h4{margin:0 0 10px;font-size:20px;color:#ffe0a0}
.ts-card p{margin:0 0 14px;font-size:14px;line-height:1.6}
.ts-card p b{color:#fff}
.ts-card .bt{display:flex;gap:10px;justify-content:center}
#ts-ov .ts-card button{min-width:120px;height:40px;border-radius:999px;border:2px solid #b07a20;background:linear-gradient(180deg,#ffe6a0,#e0a840);color:#4a1a04;font-weight:800;font-size:15px;padding:0 14px}
#ts-ov .ts-card button.no{background:linear-gradient(180deg,#e8dcc8,#b8a888);border-color:#8a7a5a}
/* ทูลทิปวัสดุ */
.ts-mtip{position:fixed;z-index:2100;left:0;top:0;width:280px;max-width:calc(100vw - 12px);padding:10px 12px;border-radius:10px;border:2px solid #c9902a;background:linear-gradient(180deg,#5a120c,#2a0604);color:#f6e7c4;font-family:Sarabun,"Noto Sans Thai",sans-serif;font-size:13px;pointer-events:none;box-shadow:0 10px 20px rgba(0,0,0,.6),0 0 12px color-mix(in srgb,var(--q) 35%,transparent);transform-origin:0 0}
.ts-mtip[hidden]{display:none}
.ts-mtip .h{display:flex;align-items:center;gap:10px}
.ts-mtip .h img{width:48px;height:48px;object-fit:contain;flex:none;border-radius:8px;border:2px solid #c9a46a;background:radial-gradient(circle at 50% 40%,color-mix(in srgb,var(--q) 45%,#2a0806),#14040a);padding:3px}
.ts-mtip .h b{display:block;font-size:17px;color:var(--q);text-shadow:0 1px 0 #000}
.ts-mtip .h i{font-style:normal;display:inline-block;margin-top:2px;padding:0 7px;border-radius:3px;font-size:11px;font-weight:700;box-shadow:inset 0 0 0 1px var(--q);color:var(--q)}
.ts-mtip p{margin:8px 0 0;line-height:1.5}.ts-mtip p b{color:#fff0b8}
/* มือถือแนวตั้ง */
@media (max-width:699px) and (orientation:portrait),(max-width:699px) and (min-height:521px){
  .ts-box{width:calc(100% - 20px);max-height:calc(var(--game-vh,100vh) - 64px)}
  .ts-win{border-width:22px;padding:14px 0 4px}
  .ts-win::after{inset:-22px;border-width:22px}
  .ts-plq{top:-40px;width:200px;height:44px;font-size:16px}
  .ts-x{top:-38px;right:-14px;width:38px;height:38px}
  .ts-npc{flex-wrap:wrap;padding:8px}
  .ts-chips{width:100%}
  .ts-chip{font-size:14px;padding:2px 10px 2px 5px}
  .ts-tabs{grid-template-columns:1fr 1fr;gap:8px}
  .ts-tab{height:46px;font-size:14.5px}
  .ts-eg{grid-template-columns:minmax(0,1fr);grid-template-areas:"list" "stage" "side" "auto" "note" "go"}
  .ts-ig,.ts-sg{grid-template-columns:minmax(0,1fr)}
  .ts-pn{border-width:36px 20px 18px}
  .ts-pn>.hd{top:-32px;height:27px;padding:0 16px;font-size:14px}
  .ts-list{flex-direction:row;overflow-x:auto;overflow-y:hidden;max-height:none;padding-bottom:6px}
  .ts-list .ts-gi{flex:none;width:200px}
  .ts-ag{grid-template-columns:1fr}
  .ts-foot{flex-direction:column;align-items:stretch}
  .ts-foot .ts-go{min-width:0}
  .ts-go{height:56px;font-size:18px}
  .ts-res{font-size:32px}
}
/* มือถือแนวนอน */
@media (max-height:520px){
  .ts-box{width:calc(100% - 70px);max-height:calc(var(--game-vh,100vh) - 50px)}
  .ts-win{border-width:22px;padding:8px 4px 4px}
  .ts-win::after{inset:-22px;border-width:22px}
  .ts-plq{top:-36px;height:42px;width:220px;font-size:16px}
  .ts-x{top:-34px;right:-44px;width:38px;height:38px}
  .ts-eg{grid-template-columns:minmax(0,1fr) 250px;grid-template-areas:"list list" "stage side" "auto side" "note go";gap:10px}
  .ts-ig{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px}
  .ts-ig>.ts-mid{grid-column:1/-1;order:3}
  .ts-list{flex-direction:row;overflow-x:auto;overflow-y:hidden;max-height:none;padding-bottom:6px}
  .ts-list .ts-gi{flex:none;width:200px}
  .ts-tab{height:42px;font-size:14px}
  .ts-npc{padding:6px 10px;font-size:13px}
  .ts-npc .av{width:42px;height:42px}
  .ts-go{height:54px;font-size:18px;min-width:0}
}
@media (prefers-reduced-motion:reduce){.ts-halo,.ts-pb .cells i.nx{animation:none}}
`;

export interface TplusSmithApi { open(ui: TpUi): void; result(m: TpRes): void; mall(m: MallMsg): void; close(): void; isOpen(): boolean }
interface Deps { send(m: ClientMsg): void; toast(text: string): void; gold(): number }

type Tab = "e" | "s" | "i" | "m";
interface AutoStat { n: number; w: number; l: number; b: number; c: number; y: number; from: number }

export function mountTplusSmith(deps: Deps): TplusSmithApi {
  if (!document.getElementById("ts-css")) { const st = document.createElement("style"); st.id = "ts-css"; st.textContent = CSS; document.head.appendChild(st); }
  document.getElementById("ts-ov")?.remove();
  const ov = document.createElement("div");
  ov.id = "ts-ov"; ov.hidden = true; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "ยักษ์ช่างทอง");
  document.body.appendChild(ov);
  const tip = document.createElement("div"); tip.className = "ts-mtip"; tip.hidden = true; document.body.appendChild(tip);

  let ui: TpUi = { money: 0, ore: 0, bar: 0, luck: 0, guard: 0, sc1: 0, sc2: 0, rb: 0, items: [], old: [] };
  let tab: Tab = "e", sel: string | null = null, useL = false, useG = false, busy = false, gold = 0;
  let qty = 1;
  const IS = { o: "" as string, n: "" as string }, MS = { s: "" as string, d: "" as string, sc: 1 as 1 | 2 };
  const A = { on: false, to: 10, lim: 30, l: false, g: true, stop: false, st: null as AutoStat | null, why: "" };
  let waiter: ((m: TpRes | null) => void) | null = null, buyReq = "";

  const byId = (id: string | null): TpUiItem | undefined => (id ? ui.items.find((x) => x.ref.id === id) ?? ui.old.find((x) => x.ref.id === id) : undefined);
  const selItem = (): TpUiItem | undefined => byId(sel);

  // ---------- ชิ้นส่วน HTML ----------
  const plaque = (tier: number, cls = "") => {
    const t = tplusTier(tier); if (!t) return "";
    const b = t.plaqueTextBox as Record<string, number | string>;
    return `<span class="ts-tplq ${cls}" style="aspect-ratio:${b.aspectRatio};--l:${b["left%"]}%;--r:${b["right%"]}%;--t:${b["top%"]}%;--h:${b["height%"]}%;--tc:${t.color}"><img src="${P}/tier_plaque_t${tier}.webp" alt=""><b>T${tier}+</b></span>`;
  };
  const tag = (item: string) => { const t = tierOf(item); return t ? `<span class="ts-tag" style="--tc:${colorOf(item)}">T${t}+</span>` : ""; };
  const gi = (x: TpUiItem, cls = "", note?: string) => {
    const tp = TPLUS_BY_ITEM.get(x.item), m = tp ? mainOf(x.item, x.ref.enhance) : null;
    const old = !tp, sl = EQUIP[x.item]?.slot ?? "";
    const qc = old ? (["#c9a46a", "#4a8ed6", "#9a5ad0", "#e08a2a", "#3e9a52", "#d23a2a"][x.ref.roll?.q ?? 0] ?? "#c9a46a") : colorOf(x.item);
    return `<button class="ts-gi ${cls}" data-pick="${x.ref.id}" style="--tc:${qc}"><span class="ic" data-ti="${x.ref.id}"><img src="${gearImg(x.item)}" alt=""><span class="pl">+${x.ref.enhance}</span></span><span class="nm"><b>${esc(nameOf(x.item))}</b><small><span class="tg">${tag(x.item)}${x.eq ? `<span class="ts-eqt">สวมอยู่</span>` : ""}${x.lock ? `<span class="ts-lk">ล็อก</span>` : ""}</span><span class="st">${note ?? (m ? `${m.label} ${num(m.value)}` : esc(SLOT_NAME[sl] ?? ""))}</span></small></span></button>`;
  };
  const chip = (k: "ore" | "bar" | "bia", v: number, title: string) => `<span class="ts-chip" title="${title}" data-tip="${k}"><img src="${IMG[k]}" alt="">${num(v)}</span>`;
  const sd = (x: TpUiItem | undefined, lv: number, note: string, gone = false) => x
    ? `<div class="ts-sd"><span class="bi${gone ? " gone" : ""}" data-ti="${x.ref.id}" style="--q:${tierOf(x.item) ? colorOf(x.item) : "#d0802a"}"><img src="${gearImg(x.item)}" alt=""><span class="lv">+${lv}</span></span>${tierOf(x.item) ? plaque(tierOf(x.item), "sm") : ""}<b>${esc(nameOf(x.item))}</b><small>${note}</small></div>`
    : `<div class="ts-sd"><span class="bi empty"></span><b>${note}</b><small>&nbsp;</small></div>`;
  const row = (l: string, v: string, img?: string, tipK?: string) => `<div class="ts-row"><span class="l">${img ? `<img src="${img}" alt=""${tipK ? ` data-tip="${tipK}"` : ""}>` : ""}<span>${l}</span></span><em>${v}</em></div>`;

  // ---------- แท็บตีบวก ----------
  function enhHtml(): string {
    const list = ui.items.length ? ui.items.map((x) => gi(x, x.ref.id === sel ? "on" : "")).join("") : `<div class="ts-empty">ยังไม่มีของ T+ ในตัว</div>`;
    const it = selItem();
    const stageInner = it ? (() => {
      const lv = it.ref.enhance, x = (100 + 856 * lv / 20) / 10.52, bound = tplusBound(it.ref.roll);
      return `<div class="ts-sh">${plaque(tierOf(it.item))}<b>${esc(nameOf(it.item))}</b></div><div class="ts-ss">${it.eq ? "กำลังสวมใส่" : "ในกระเป๋า"} · ${bound ? "ผูกตัวละครแล้ว" : "สวมครั้งแรกจะผูกตัวละคร"}</div>
        <div class="ts-alt" style="--lv:${lv}"><div class="ts-halo"></div><img class="ring" src="${P}/enhance_altar_ring.webp" alt=""><div class="ts-orb" data-ti="${it.ref.id}"><img src="${gearImg(it.item)}" alt=""><span class="lvb">+${lv}</span></div><div class="ts-res"></div></div>
        <div class="ts-pb" style="--x:${x}%" title="ระดับตีบวก +${lv} / +${TPLUS_ENH_MAX}"><img src="${P}/progress_bar_empty.webp" alt=""><img class="fill" src="${P}/progress_bar_fill.webp" alt=""><div class="cells">${Array.from({ length: 20 }, (_, i) => `<i class="${i === lv ? "nx" : ""}"></i>`).join("")}</div><img src="${P}/progress_bar_ornament.webp" alt=""></div>`;
    })() : `<div class="ts-empty" style="color:#e8cfa8;padding:90px 8px">เลือกของ T+ ทางซ้ายเพื่อตีบวก</div>`;
    let side = "", goTxt = "ตีบวก", goOk = false, fail = "";
    if (it) {
      const lv = it.ref.enhance, mx = lv >= TPLUS_ENH_MAX, n = lv + 1, rowE = tplusEnhRow(Math.min(TPLUS_ENH_MAX, n));
      const luckOn = useL && ui.luck > 0 && !mx, rate = mx ? 0 : tplusRate(lv, luckOn && (rowE?.ratePct ?? 100) < 100);
      const m0 = mainOf(it.item, lv), m1 = mx ? null : mainOf(it.item, n), base = mainOf(it.item, 0);
      const drop = !!rowE?.dropOnFail, gOn = useG && drop && ui.guard > 0;
      side = `<div class="ts-rate"><span><small>โอกาสสำเร็จ</small><small>${mx ? `ตีครบ +${TPLUS_ENH_MAX} แล้ว` : `+${lv} ➜ +${n}`}</small></span><b class="${mx ? "" : rate >= 70 ? "" : rate >= 30 ? "mid" : "lo"}">${mx ? "สูงสุด" : `${rate}%`}</b></div>
        <div class="ts-pn"><div class="hd"><span>ค่าพลัง</span><small>${mx ? `+${lv}` : `+${lv} ➜ +${n}`}</small></div><div class="ts-rows">
          ${m0 ? row(m0.label, `${num(m0.value)}${m1 ? ` ➜ <span class="up">${num(m1.value)}</span>` : ""}`) : ""}
          ${row("โบนัสตีบวก", `+${tplusBonusPct(lv)}%${mx ? "" : ` ➜ <span class="up">+${tplusBonusPct(n)}%</span>`}`)}
          ${base ? row(`ค่าฐาน T${tierOf(it.item)}+`, num(base.value)) : ""}</div></div>
        ${mx ? "" : `<div class="ts-pn"><div class="hd"><span>ใช้ตีครั้งนี้</span></div><div class="ts-rows">
          ${row("บาร์รุ้ง", `<span class="${ui.bar < (rowE?.bars ?? 1) ? "no" : ""}">${rowE?.bars ?? 1} / มี ${num(ui.bar)}</span>`, IMG.bar, "bar")}
          ${row("เบี้ย", `<span class="${ui.money < (rowE?.bia ?? 0) ? "no" : ""}">${num(rowE?.bia ?? 0)}</span>`, IMG.bia, "bia")}</div></div>
        <button class="ts-ck" data-a="luck" role="checkbox" aria-checked="${luckOn}" ${ui.luck <= 0 || A.on ? "disabled" : ""}><i></i><img src="${IMG.luck}" alt="" data-tip="luck"><span>ยันต์เสริมโชค<small>โอกาสสำเร็จ +10% · มี ${ui.luck}</small></span></button>
        <button class="ts-ck" data-a="guard" role="checkbox" aria-checked="${gOn}" ${ui.guard <= 0 || !drop || A.on ? "disabled" : ""}><i></i><img src="${IMG.guard}" alt="" data-tip="guard"><span>ยันต์กันลดระดับ<small>ล้มแล้วไม่ลดระดับ · มี ${ui.guard}</small></span></button>`}`;
      fail = mx ? "ของชิ้นนี้ตีครบ +20 แล้ว" : !drop ? `ตีไป +1 ถึง +5 ล้มแล้ว<b> ไม่ลดระดับ</b> เสียแค่บาร์กับเบี้ย` : gOn ? `ใช้ยันต์กันลดระดับ: ล้มแล้ว<b> คงที่ +${lv}</b> (ยันต์หายเฉพาะตอนล้ม)` : `ล้มแล้ว<b> ลดเหลือ +${lv - 1}</b> · ใช้ยันต์กันลดระดับเพื่อกัน`;
      side += `<div class="ts-fail">${fail}</div>`;
      goOk = !mx && !busy && !A.on && ui.bar >= (rowE?.bars ?? 1) && ui.money >= (rowE?.bia ?? 0);
      goTxt = A.on || busy ? "กำลังตี..." : mx ? "ตีครบแล้ว" : ui.bar < (rowE?.bars ?? 1) ? "บาร์รุ้งไม่พอ" : ui.money < (rowE?.bia ?? 0) ? "เบี้ยไม่พอ" : `ตีบวก +${n}`;
    }
    const lv = it?.ref.enhance ?? 0, maxed = lv >= TPLUS_ENH_MAX;
    A.to = Math.max(Math.min(TPLUS_ENH_MAX, lv + 1), Math.min(TPLUS_ENH_MAX, A.to));
    const st = A.st;
    const auto = `<div class="ts-pn ts-auto${A.on ? " run" : ""}"><div class="hd"><span>ตีออโต้</span><small>${A.on ? "กำลังตี..." : "ปิดอยู่"}</small></div>
      <div class="ts-ag"><div class="ts-stp"><span>ตีจนถึง</span><button data-a="toM" ${A.on || A.to <= lv + 1 ? "disabled" : ""}>−</button><span class="v">+${A.to}</span><button data-a="toP" ${A.on || A.to >= TPLUS_ENH_MAX ? "disabled" : ""}>+</button></div>
        <div class="ts-stp"><span>งบบาร์</span><button data-a="limM" ${A.on || A.lim <= 5 ? "disabled" : ""}>−</button><span class="v">${A.lim}</span><button data-a="limP" ${A.on ? "disabled" : ""}>+</button></div></div>
      <div class="ts-opts"><button class="ts-opt" data-a="aL" role="checkbox" aria-checked="${A.l}" ${A.on ? "disabled" : ""}><i></i>ใช้ยันต์เสริมโชค (ถ้ามี)</button><button class="ts-opt" data-a="aG" role="checkbox" aria-checked="${A.g}" ${A.on ? "disabled" : ""}><i></i>ใช้ยันต์กันลดระดับ ตีไป +6 ขึ้นไป (ถ้ามี)</button><button class="ts-opt" data-a="aS" role="checkbox" aria-checked="${A.stop}" ${A.on ? "disabled" : ""}><i></i>หยุดเมื่อระดับลดลง</button></div>
      <button class="ts-ago${A.on ? " on" : ""}" data-a="auto" ${!A.on && (!it || maxed || busy) ? "disabled" : ""}>${A.on ? "หยุดตีออโต้" : "เริ่มตีออโต้"}</button>
      ${st ? `<div class="ts-alog"><div class="g4"><div><b>${st.n}</b><small>ครั้ง</small></div><div><b style="color:#2f8a3f">${st.w}</b><small>สำเร็จ</small></div><div><b>${st.l}</b><small>ล้ม</small></div><div><b>${st.b}</b><small>บาร์ใช้</small></div></div>เบี้ยใช้ ${num(st.c)}${st.y ? ` · ยันต์ใช้ ${st.y}` : ""} · ระดับ +${st.from} ➜ <b>+${lv}</b>${A.why ? `<br><span class="why">${A.why}</span>` : ""}</div>` : ""}</div>`;
    return `<div class="ts-eg"><div class="ts-pn a-list"><div class="hd"><span>ของ T+ ในตัว</span><small>${ui.items.length} ชิ้น</small></div><div class="ts-list">${list}</div></div>
      <div class="ts-stage a-stage">${stageInner}</div>${auto.replace('class="ts-pn ts-auto', 'class="a-auto ts-pn ts-auto')}
      <div class="ts-side a-side">${side}</div>
      <div class="ts-note a-note">ชี้ (หรือกดค้างบนมือถือ) ที่ไอคอนเพื่อดูรายละเอียด · ตีได้เฉพาะของระดับ T1+ ถึง T5+ (ของธรรมดาไปตีที่ช่างตีบวกเดิม) · ตีได้ถึง <b>+20</b> · ย้ายค่าบวกได้เฉพาะด้วย<b>ใบย้ายทิพย์</b> (แท็บย้ายตีบวก T+) · ใช้ยันต์ย้ายตีบวกหรือหินตีบวกธรรมดาไม่ได้ · ของแตกไม่มี ล้มแล้วอย่างมากลด 1 ระดับ</div>
      <div class="a-go"><button class="ts-go" data-a="go" ${goOk ? "" : "disabled"}>${goTxt}</button></div></div>`;
  }

  // ---------- แท็บหลอม ----------
  function smeltHtml(): string {
    const mx = tplusSmeltMax(ui.ore, ui.money);
    qty = Math.max(1, Math.min(qty, Math.max(1, mx)));
    const okQ = ui.ore >= qty * SMELT_ORE && ui.money >= qty * SMELT_BIA;
    const go = ui.ore < SMELT_ORE ? `แร่ไม่พอ (ขาด ${SMELT_ORE - ui.ore})` : ui.money < SMELT_BIA ? "เบี้ยไม่พอ" : qty > 1 ? `หลอม ×${qty}` : "หลอมบาร์รุ้ง";
    return `<div class="ts-sg"><div class="ts-scene"><div class="ts-sore" data-tip="ore"><img src="${IMG.ore}" alt=""><b>×${qty * SMELT_ORE}</b></div><div class="ts-sbar" data-tip="bar"><img src="${IMG.bar}" alt=""><b>×${qty}</b></div><div class="ts-srun"></div><div class="ts-sflash"></div></div>
      <div class="ts-mid"><div class="ts-pn"><div class="hd"><span>สูตรหลอม</span><small>ไม่มีล้มเหลว</small></div>
        <div class="ts-rec">แร่รุ้ง ${SMELT_ORE} ก้อน + ${num(SMELT_BIA)} เบี้ย <em>➜</em> บาร์รุ้ง 1 แท่ง</div>
        <div class="ts-qty"><button class="rb" data-a="qM" ${qty <= 1 ? "disabled" : ""} aria-label="ลด">−</button><span class="n">${qty}</span><button class="rb" data-a="qP" ${qty >= mx ? "disabled" : ""} aria-label="เพิ่ม">+</button><button class="mx" data-a="qX" ${qty >= mx ? "disabled" : ""}>สูงสุด</button></div>
        <div class="ts-rows">${row("แร่รุ้ง", `<span class="${ui.ore < qty * SMELT_ORE ? "no" : ""}">${num(qty * SMELT_ORE)} / มี ${num(ui.ore)}</span>`, IMG.ore, "ore")}${row("เบี้ย", `<span class="${ui.money < qty * SMELT_BIA ? "no" : ""}">${num(qty * SMELT_BIA)}</span>`, IMG.bia, "bia")}</div></div>
        <div class="ts-note">แร่รุ้งดรอปเฉพาะมอนและดันเจี้ยนบนแดนสวรรค์ · <b>แร่รุ้งลงตลาดได้</b> · <b>บาร์รุ้งผูกตัวละคร</b> · หลอมแล้วแยกกลับเป็นแร่ไม่ได้</div></div></div>
      <div class="ts-foot"><span class="ts-note"></span><button class="ts-go" data-a="smelt" ${okQ && !busy ? "" : "disabled"}>${busy ? "กำลังหลอม..." : go}</button></div>`;
  }

  // ---------- แท็บสืบทอด ----------
  function inheritHtml(): string {
    if (!byId(IS.o) || !ui.old.some((x) => x.ref.id === IS.o)) IS.o = ui.old[0]?.ref.id ?? "";
    const o = ui.old.find((x) => x.ref.id === IS.o), oSlot = o ? EQUIP[o.item]?.slot : undefined;
    const ok = (x: TpUiItem) => !!o && tplusSlotKey(x.item) === oSlot && x.ref.enhance === 0;
    const cand = o ? ui.items.filter((x) => tplusSlotKey(x.item) === oSlot) : [];
    if (!cand.some((x) => x.ref.id === IS.n && ok(x))) IS.n = cand.find(ok)?.ref.id ?? "";
    const n = cand.find((x) => x.ref.id === IS.n);
    const oldList = ui.old.length ? ui.old.map((x) => gi(x, x.ref.id === IS.o ? "on" : "", esc(SLOT_NAME[EQUIP[x.item]?.slot ?? ""] ?? ""))).join("") : `<div class="ts-empty">ไม่มีของเก่าที่ตีบวกแล้ว</div>`;
    const newList = cand.length ? cand.map((x) => gi(x, `${x.ref.id === IS.n ? "on " : ""}${ok(x) ? "" : "dim"}`)).join("") : `<div class="ts-empty">${o ? `ไม่มีของ T+ ช่อง${esc(SLOT_NAME[oSlot ?? ""] ?? "")}` : "เลือกของเก่าก่อน"}</div>`;
    const lvTo = o ? Math.min(TPLUS_ENH_MAX, o.ref.enhance) : 0;
    const vis = o ? `${sd(o, o.ref.enhance, "ของเก่า · จะหายถาวร", true)}<span class="ts-ar">➜</span>${n ? sd(n, lvTo, `+0 ➜ +${lvTo}`) : sd(undefined, 0, "เลือกของ T+")}` : sd(undefined, 0, "ไม่มีของเก่า");
    let sum: string, can = false;
    if (!o || !n) sum = `<div class="ts-empty">${!o ? "ไม่มีของเก่าให้สืบทอด" : `ต้องมีของ T+ ช่อง${esc(SLOT_NAME[oSlot ?? ""] ?? "")} ที่ยัง +0`}</div>`;
    else {
      const yMove = !!o.ref.roll?.y && !n.ref.roll?.y, cMove = !!o.ref.cards?.some(Boolean) && !n.ref.cards?.some(Boolean);
      const m0 = mainOf(n.item, 0), m1 = mainOf(n.item, lvTo);
      sum = `<div class="ts-rows">${row("ระดับตีบวก", `<span class="up">+0 ➜ +${lvTo}</span>`)}${m0 && m1 ? row(m0.label, `<span class="up">${num(m0.value)} ➜ ${num(m1.value)}</span>`) : ""}
        ${row("ยันต์", o.ref.roll?.y ? (yMove ? "ย้ายตามมา" : "ช่องใหม่มีแล้ว ไม่ย้าย") : "ไม่มี")}${row("การ์ด", o.ref.cards?.some(Boolean) ? (cMove ? "ย้ายตามมา" : "ช่องใหม่มีแล้ว คืนเข้ากระเป๋า") : "ไม่มี")}
        ${row("ค่าสืบทอด", `<span class="${ui.money < INHERIT_FEE ? "no" : ""}">${num(INHERIT_FEE)} เบี้ย</span>`, IMG.bia, "bia")}</div>
        <div class="ts-warn">ของเก่า "${esc(nameOf(o.item))} +${o.ref.enhance}" จะหายถาวร${o.lock ? " · ของชิ้นนี้ล็อกไว้ ปลดล็อกก่อน" : ""}${o.eq ? " · กำลังสวมอยู่ จะถูกถอดออก" : ""}</div>`;
      can = ui.money >= INHERIT_FEE && !o.lock && !busy;
    }
    const goTxt = busy ? "กำลังสืบทอด..." : o && n && ui.money < INHERIT_FEE ? "เบี้ยไม่พอ" : o && n ? `สืบทอด +${lvTo}` : "สืบทอด";
    return `<div class="ts-ig"><div class="ts-pn"><div class="hd"><span>ของเก่าในตัว</span></div><div class="ts-list" data-l="o">${oldList}</div></div>
      <div class="ts-mid"><div class="ts-vis">${vis}</div><div class="ts-pn"><div class="hd"><span>สรุปการสืบทอด</span></div>${sum}</div></div>
      <div class="ts-pn"><div class="hd"><span>ของ T+ ที่รับ</span></div><div class="ts-list" data-l="n">${newList}</div></div></div>
      <div class="ts-foot"><div class="ts-note">ระดับตีบวกของเก่าย้ายมา<b>เต็มทุกขั้น</b> (+20 ได้ +20) · ของเก่าจะ<b>หายถาวร</b> · ของ T+ ปลายทางต้องเป็น +0 และช่องเดียวกัน · ยันต์และการ์ดย้ายตามมาถ้าช่องของใหม่ว่าง · ของ T+ ที่รับจะผูกตัวละคร</div><button class="ts-go" data-a="inherit" ${can ? "" : "disabled"}>${goTxt}</button></div>`;
  }

  // ---------- แท็บย้าย ----------
  function transferHtml(): string {
    const srcs = ui.items.filter((x) => x.ref.enhance > 0);
    if (!srcs.some((x) => x.ref.id === MS.s)) MS.s = srcs[0]?.ref.id ?? "";
    const a = srcs.find((x) => x.ref.id === MS.s), at = a ? parseTplus(a.item) : null;
    const dOk = (x: TpUiItem) => !!a && !!at && x.ref.id !== a.ref.id && parseTplus(x.item)?.slot === at.slot && (parseTplus(x.item)?.tier ?? 0) >= at.tier && x.ref.enhance === 0;
    const cand = a && at ? ui.items.filter((x) => x.ref.id !== a.ref.id && parseTplus(x.item)?.slot === at.slot) : [];
    if (!cand.some((x) => x.ref.id === MS.d && dOk(x))) MS.d = cand.find(dOk)?.ref.id ?? "";
    const d = cand.find((x) => x.ref.id === MS.d);
    if (!(MS.sc === 1 ? ui.sc1 : ui.sc2) && (MS.sc === 1 ? ui.sc2 : ui.sc1)) MS.sc = MS.sc === 1 ? 2 : 1;   // ไม่มีใบที่เลือก แต่มีอีกแบบ = สลับให้
    const sup = MS.sc === 2, c = tplusTransferCost(sup), to = a ? tplusTransferLevel(a.ref.enhance, sup) : 0, hasSc = (sup ? ui.sc2 : ui.sc1) > 0;
    const srcList = srcs.length ? srcs.map((x) => gi(x, x.ref.id === MS.s ? "on" : "")).join("") : `<div class="ts-empty">ไม่มีของ T+ ที่ตีแล้ว</div>`;
    const dstList = cand.length ? cand.map((x) => gi(x, `${x.ref.id === MS.d ? "on " : ""}${dOk(x) ? "" : "dim"}`)).join("") : `<div class="ts-empty">${a ? "ไม่มีของ T+ ช่องเดียวกันอีกชิ้น" : "เลือกของต้นทางก่อน"}</div>`;
    const vis = a ? `${sd(a, a.ref.enhance, `+${a.ref.enhance} ➜ +0`)}<span class="ts-ar">➜</span>${d ? sd(d, to, `+0 ➜ +${to}`) : sd(undefined, 0, "เลือกของปลายทาง")}` : sd(undefined, 0, "ไม่มีของต้นทาง");
    const scs = ([1, 2] as const).map((k) => {
      const n = k === 1 ? ui.sc1 : ui.sc2, nm = k === 1 ? "ใบย้ายทิพย์" : "ใบย้ายทิพย์ชั้นเอก";
      return `<div class="ts-scw"><button class="ts-sc${MS.sc === k ? " on" : ""}" data-sc="${k}" ${n ? "" : "disabled"}><img src="${k === 1 ? IMG.sc1 : IMG.sc2}" alt="" data-tip="sc${k}"><b>${nm}</b><small>${k === 1 ? "ลดลง 2 ขั้น" : "ได้ครบทุกขั้น"}</small><em>มี ${n} ใบ</em></button>${k === 2 ? `<button class="ts-buy" data-a="buy" ${busy ? "disabled" : ""}>ซื้อในมอลล์ <img src="${IMG.gold}" alt="">${SUPREME_GOLD} ทอง</button>` : `<span class="ts-src">ร้านกิจกรรม · ดรอปแดนสวรรค์</span>`}</div>`;
    }).join("");
    let sum: string, can = false;
    if (!a || !d) sum = `<div class="ts-empty">${!a ? "ต้องมีของ T+ ที่ตีแล้ว" : `ต้องมีของ T+ ช่องเดียวกัน เทียร์ T${at?.tier}+ ขึ้นไป ที่ยัง +0`}</div>`;
    else {
      const m0 = mainOf(d.item, 0), m1 = mainOf(d.item, to);
      sum = `<div class="ts-rows">${row(esc(nameOf(a.item)), `+${a.ref.enhance} ➜ +0`)}${row(esc(nameOf(d.item)), `<span class="up">+0 ➜ +${to}</span>`)}${m0 && m1 ? row(`${m0.label} ของใหม่`, `<span class="up">${num(m0.value)} ➜ ${num(m1.value)}</span>`) : ""}
        ${row("ใช้", `<span class="${hasSc ? "" : "no"}">${sup ? "ใบย้ายทิพย์ชั้นเอก" : "ใบย้ายทิพย์"} 1 ใบ</span>`)}${row("บาร์รุ้ง", `<span class="${ui.bar < c.bars ? "no" : ""}">${c.bars} / มี ${num(ui.bar)}</span>`, IMG.bar, "bar")}${row("เบี้ย", `<span class="${ui.money < c.bia ? "no" : ""}">${num(c.bia)}</span>`, IMG.bia, "bia")}</div>
        ${!sup && a.ref.enhance > to ? `<div class="ts-warn">ใบย้ายทิพย์ลด 2 ขั้น ใช้ชั้นเอกจะได้ +${a.ref.enhance} เต็ม</div>` : ""}`;
      can = hasSc && ui.bar >= c.bars && ui.money >= c.bia && !busy;
    }
    const goTxt = busy ? "กำลังย้าย..." : !a || !d ? "ย้ายตีบวก" : !hasSc ? "ไม่มีใบย้าย" : ui.bar < c.bars ? "บาร์รุ้งไม่พอ" : ui.money < c.bia ? "เบี้ยไม่พอ" : `ย้ายเป็น +${to}`;
    return `<div class="ts-ig"><div class="ts-pn"><div class="hd"><span>ย้ายจาก</span></div><div class="ts-list" data-l="s">${srcList}</div></div>
      <div class="ts-mid"><div class="ts-vis">${vis}</div><div class="ts-pn"><div class="hd"><span>เลือกใบย้าย</span></div><div class="ts-scs">${scs}</div><div class="ts-gold">ทองในตัว <img src="${IMG.gold}" alt=""><b>${num(gold)}</b></div></div>
        <div class="ts-pn"><div class="hd"><span>สรุปการย้าย</span></div>${sum}</div></div>
      <div class="ts-pn"><div class="hd"><span>ย้ายไป</span></div><div class="ts-list" data-l="d">${dstList}</div></div></div>
      <div class="ts-foot"><div class="ts-note">ใช้ได้เฉพาะของ T+ ไปของ T+ ช่องเดียวกัน เทียร์เท่าหรือสูงกว่า และปลายทางต้องเป็น +0 · ย้ายแล้วสำเร็จแน่นอน · ของต้นทางกลับเป็น +0 (ไม่หาย) · ใบย้ายของธรรมดาใช้กับ T+ ไม่ได้ · ยันต์ การ์ด ปลุกเสก ย้ายแยกที่ช่างตีบวก</div><button class="ts-go" data-a="transfer" ${can ? "" : "disabled"}>${goTxt}</button></div>`;
  }

  function render() {
    const sc = ov.querySelector<HTMLElement>(".ts-scroll")?.scrollTop ?? 0;
    const lists = Array.from(ov.querySelectorAll<HTMLElement>(".ts-list")).map((l) => [l.scrollTop, l.scrollLeft]);
    const T: [Tab, string][] = [["e", "ตีบวก T+"], ["s", "หลอมบาร์รุ้ง"], ["i", "สืบทอดของเก่า"], ["m", "ย้ายตีบวก T+"]];
    const body = tab === "e" ? enhHtml() : tab === "s" ? smeltHtml() : tab === "i" ? inheritHtml() : transferHtml();
    const mod = ov.querySelector<HTMLElement>(".ts-mod");
    const modHtml = mod && !mod.hidden ? mod.innerHTML : "";
    ov.innerHTML = `<div class="ts-box"><div class="ts-win"><div class="ts-plq">ยักษ์ช่างทอง</div><button class="ts-x" data-a="x" aria-label="ปิด"></button>
      <div class="ts-scroll">
        <div class="ts-npc"><span class="av"><img src="/sprites/npcs/demon-smith/idle_0.png" alt=""></span><div class="say"><b>ยักษ์ช่างทอง:</b> ของจุติแข็งเกินกว่าเหล็กเมืองมนุษย์ ต้องตีด้วยบาร์รุ้งเท่านั้น เอาแร่รุ้งมาให้ข้าหลอมก่อน แล้วค่อยมาตี</div>
          <div class="ts-chips">${chip("ore", ui.ore, "แร่รุ้ง")}${chip("bar", ui.bar, "บาร์รุ้ง")}${chip("bia", ui.money, "เบี้ย")}</div></div>
        <div class="ts-tabs">${T.map(([k, t]) => `<button class="ts-tab${tab === k ? " on" : ""}" data-tab="${k}" ${A.on && tab !== k ? "disabled" : ""}>${t}</button>`).join("")}</div>
        ${body}
      </div><div class="ts-mod"${modHtml ? "" : " hidden"}>${modHtml}</div></div></div>`;
    const s2 = ov.querySelector<HTMLElement>(".ts-scroll"); if (s2) s2.scrollTop = sc;
    ov.querySelectorAll<HTMLElement>(".ts-list").forEach((l, i) => { const v = lists[i]; if (v) { l.scrollTop = v[0]; l.scrollLeft = v[1]; } });
  }

  const modal = (html: string) => { const m = ov.querySelector<HTMLElement>(".ts-mod"); if (!m) return; m.innerHTML = html; m.hidden = !html; };
  let onYes: (() => void) | null = null;
  const ask = (title: string, body: string, yes: string, fn: () => void) => { onYes = fn; modal(`<div class="ts-card"><h4>${title}</h4><p>${body}</p><div class="bt"><button class="no" data-a="no">ยกเลิก</button><button data-a="yes">${yes}</button></div></div>`); };

  // ---------- เอฟเฟกต์ ----------
  function sparks(n: number, rainbow: boolean, bad: boolean) {
    const alt = ov.querySelector<HTMLElement>(".ts-alt"); if (!alt || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (let i = 0; i < n; i++) {
      const s = document.createElement("i"), a = Math.random() * Math.PI * 2, r = 40 + Math.random() * 90;
      s.className = "ts-sp";
      s.style.setProperty("--c", rainbow ? `hsl(${Math.floor(Math.random() * 360)},95%,65%)` : bad ? "#ff8a4a" : "#ffe9a0");
      s.style.setProperty("--dx", `${Math.cos(a) * r}px`); s.style.setProperty("--dy", `${Math.sin(a) * r - 20}px`);
      alt.appendChild(s); setTimeout(() => s.remove(), 950);
    }
  }
  function showRes(text: string, color: string, cls: "ok" | "bad") {
    const r = ov.querySelector<HTMLElement>(".ts-res"), o = ov.querySelector<HTMLElement>(".ts-orb");
    if (r) { r.textContent = text; r.style.color = color; r.classList.remove("go"); void r.offsetWidth; r.classList.add("go"); }
    if (o) { o.classList.remove("ok", "bad"); void o.offsetWidth; o.classList.add(cls); }
    sparks(cls === "ok" ? 40 : 14, cls === "ok", cls === "bad");
  }
  function hitAnim() { const o = ov.querySelector<HTMLElement>(".ts-orb"); if (o) { o.classList.remove("hit"); void o.offsetWidth; o.classList.add("hit"); } sparks(10, false, false); }

  // ---------- ตีบวก ----------
  function sendEnh(): Promise<TpRes | null> {
    const it = selItem(); if (!it) return Promise.resolve(null);
    const rowE = tplusEnhRow(it.ref.enhance + 1);
    const luck = A.on ? A.l && ui.luck > 0 : useL && ui.luck > 0, guard = (A.on ? A.g : useG) && !!rowE?.dropOnFail && ui.guard > 0;
    busy = true;
    return new Promise((res) => {
      const t = setTimeout(() => { if (waiter) { waiter = null; busy = false; res(null); } }, 6000);
      waiter = (m) => { clearTimeout(t); res(m); };
      deps.send({ t: "tp_enh", reqId: `tp${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, inst: it.ref.id, ...(luck ? { luck: true } : {}), ...(guard ? { guard: true } : {}) });
      hitAnim();
    });
  }
  function showEnhResult(m: TpRes) {
    if (!m.ok) return;
    const nm = byId(m.inst ?? "") ? nameOf(byId(m.inst ?? "")!.item) : "";
    if (m.outcome === "success") { showRes(`สำเร็จ! +${m.to}`, "#8aff9a", "ok"); if (!A.on) deps.toast(`${nm} ตีบวกสำเร็จ +${m.to}`); }
    else if (m.outcome === "fail_drop") showRes(`ล้ม! ลดเหลือ +${m.to}`, "#ff8a7a", "bad");
    else if (m.outcome === "fail_protected") showRes("ล้ม · ยันต์กันไว้", "#ffe08a", "bad");
    else showRes("ล้ม · ไม่ลดระดับ", "#ffe08a", "bad");
  }
  async function enhOnce() {
    if (busy || A.on) return;
    render();
    const m = await sendEnh();
    busy = false;
    if (!m) { deps.toast("ไม่มีการตอบกลับ ลองใหม่อีกครั้ง"); render(); return; }
    if (!m.ok) { deps.toast(m.err ?? "ตีบวกไม่สำเร็จ"); render(); return; }
    useL = useL && ui.luck > 0; useG = useG && ui.guard > 0;   // ยันต์หมด = เลิกติ๊ก
    render(); showEnhResult(m);
  }
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  async function runAuto() {
    const it0 = selItem(); if (!it0) return;
    A.on = true; A.why = ""; A.st = { n: 0, w: 0, l: 0, b: 0, c: 0, y: 0, from: it0.ref.enhance };
    render();
    let why = "";
    while (A.on && !ov.hidden) {
      const it = selItem(); if (!it) { why = "ไม่พบของชิ้นนี้"; break; }
      const lv = it.ref.enhance, rowE = tplusEnhRow(lv + 1);
      if (lv >= A.to) { why = `ถึงเป้าหมาย +${A.to} แล้ว`; break; }
      if (!rowE) { why = "ตีครบแล้ว"; break; }
      if (ui.bar < rowE.bars) { why = "บาร์รุ้งไม่พอ"; break; }
      if (ui.money < rowE.bia) { why = "เบี้ยไม่พอ"; break; }
      if (A.st.b + rowE.bars > A.lim) { why = `ครบงบ ${A.lim} บาร์แล้ว`; break; }
      const t0 = Date.now();
      const m = await sendEnh();
      busy = false;
      if (!m) { why = "ไม่มีการตอบกลับจากเซิร์ฟเวอร์"; break; }
      if (!m.ok) { why = m.err ?? "ตีไม่สำเร็จ"; break; }
      A.st.n++; A.st.b += m.bars ?? 0; A.st.c += m.bia ?? 0; A.st.y += (m.luck ?? 0) + (m.guard ?? 0);
      if (m.outcome === "success") A.st.w++; else A.st.l++;
      render(); showEnhResult(m);
      if (m.outcome === "fail_drop" && A.stop) { why = `หยุดเพราะระดับลดลงเหลือ +${m.to}`; break; }
      await sleep(Math.max(0, TPLUS_AUTO_MS - (Date.now() - t0)));
    }
    if (!why) why = "หยุดเอง";
    A.on = false; A.why = why;
    if (!ov.hidden) { render(); deps.toast(`ตีออโต้: ${why}`); }
  }

  // ---------- ทูลทิป ----------
  const MAT: Record<string, { name: string; color: string; line1: string; line2: string; tag: string; img: string }> = {
    ...Object.fromEntries(Object.entries(TPLUS_DATA.materialTooltips).map(([k, v]) => [k, { ...v, img: (IMG as Record<string, string>)[k] ?? "" }])),
    sc1: { name: "ใบย้ายทิพย์", color: "#7ac8ff", line1: TPLUS_DATA.items.scroll_transfer?.nameTh ? "ย้ายค่าบวก T+ ไป T+ ลดลง 2 ขั้น" : "", line2: `ใช้บาร์รุ้ง ${tplusTransferCost(false).bars} + ${num(tplusTransferCost(false).bia)} เบี้ย · ร้านกิจกรรม ดรอปแดนสวรรค์`, tag: "ใช้กับของ T+ เท่านั้น", img: IMG.sc1 },
    sc2: { name: "ใบย้ายทิพย์ชั้นเอก", color: "#ffb84a", line1: "ย้ายค่าบวก T+ ไป T+ ได้ครบทุกขั้น", line2: `ใช้บาร์รุ้ง ${tplusTransferCost(true).bars} + ${num(tplusTransferCost(true).bia)} เบี้ย · มอลล์ ${SUPREME_GOLD} ทอง`, tag: "ผูกตัวละคร", img: IMG.sc2 },
  };
  function matTip(k: string, anchor: HTMLElement) {
    const d = MAT[k]; if (!d) return;
    tip.style.setProperty("--q", d.color);
    tip.innerHTML = `<div class="h"><img src="${d.img}" alt=""><div><b>${d.name}</b>${d.tag ? `<i>${d.tag}</i>` : ""}</div></div><p><b>${d.line1}</b><br>${d.line2}</p>`;
    tip.hidden = false; tip.style.transform = "";
    const a = anchor.getBoundingClientRect(), vw = innerWidth, vh = innerHeight, w = tip.offsetWidth, h = tip.offsetHeight, k2 = Math.min(1, (vw - 12) / w, (vh - 12) / h);
    if (k2 < 1) tip.style.transform = `scale(${k2})`;
    const W = w * k2, H = h * k2;
    let x = a.right + 8; if (x + W > vw - 6) x = a.left - 8 - W; x = Math.max(6, Math.min(x, vw - W - 6));
    const y = Math.max(6, Math.min(a.top + a.height / 2 - H / 2, vh - H - 6));
    tip.style.left = `${Math.round(x)}px`; tip.style.top = `${Math.round(y)}px`;
  }
  const hideTips = () => { tip.hidden = true; hideItemTip(); };
  const reqOf = (id: string) => { const x = byId(id); return x ? { item: x.item, ref: x.ref, hint: tierOf(x.item) ? "ยักษ์ช่างทอง" : "ของเก่า (ใช้สืบทอดได้)" } : null; };
  let tipEl: HTMLElement | null = null;
  ov.addEventListener("pointerover", (e) => {
    if (e.pointerType !== "mouse") return;
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-ti],[data-tip]");
    if (el === tipEl) return;
    tipEl = el; hideTips();
    if (!el) return;
    if (el.dataset.ti) { const r = reqOf(el.dataset.ti); if (r) showItemTip(el, r); }
    else if (el.dataset.tip) matTip(el.dataset.tip, el);
  });
  ov.addEventListener("pointerleave", () => { tipEl = null; hideTips(); });
  let lpT: ReturnType<typeof setTimeout> | null = null, lpFired = false;
  ov.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse") return;
    if (lpT) clearTimeout(lpT);
    lpFired = false; tip.hidden = true;
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-ti],[data-tip]");
    if (!el) return;
    lpT = setTimeout(() => {
      lpFired = true;
      if (el.dataset.ti) { const r = reqOf(el.dataset.ti); if (r && !openItemSheet(r, [])) showItemTip(el, r); }
      else if (el.dataset.tip) matTip(el.dataset.tip, el);
    }, 350);
  });
  const cancelLp = () => { if (lpT) { clearTimeout(lpT); lpT = null; } };
  ov.addEventListener("pointerup", cancelLp); ov.addEventListener("pointercancel", cancelLp);
  ov.addEventListener("scroll", () => { cancelLp(); hideTips(); }, true);
  ov.addEventListener("contextmenu", (e) => { if ((e.target as HTMLElement).closest("[data-ti],[data-tip]")) e.preventDefault(); });

  // ---------- คลิก ----------
  ov.addEventListener("click", (e) => {
    if (lpFired) { lpFired = false; e.preventDefault(); return; }   // กดค้างดูทูลทิป ไม่นับเป็นคลิกเลือก
    const t = e.target as HTMLElement;
    if (t === ov) { if (!A.on && !busy) close(); return; }
    const tb = t.closest<HTMLElement>("[data-tab]");
    if (tb) { if (A.on) return; tab = tb.dataset.tab as Tab; hideTips(); render(); if (tab === "m" || tab === "s" || tab === "i") deps.send({ t: "tp_open" }); return; }
    const pk = t.closest<HTMLElement>("[data-pick]");
    if (pk) {
      if (A.on || pk.classList.contains("dim")) return;
      const id = pk.dataset.pick!, l = pk.closest<HTMLElement>(".ts-list")?.dataset.l;
      if (tab === "e") { if (sel !== id) { sel = id; useL = false; useG = false; A.st = null; A.why = ""; } }
      else if (tab === "i") { if (l === "o") { IS.o = id; IS.n = ""; } else IS.n = id; }
      else if (tab === "m") { if (l === "s") { MS.s = id; MS.d = ""; } else MS.d = id; }
      render(); return;
    }
    const sc = t.closest<HTMLElement>("[data-sc]");
    if (sc && !(sc as HTMLButtonElement).disabled) { MS.sc = sc.dataset.sc === "2" ? 2 : 1; render(); return; }
    const a = t.closest<HTMLElement>("[data-a]")?.dataset.a;
    if (!a) return;
    if ((t.closest("button") as HTMLButtonElement | null)?.disabled) return;
    switch (a) {
      case "x": if (A.on) A.on = false; close(); return;
      case "no": onYes = null; modal(""); return;
      case "yes": { const f = onYes; onYes = null; modal(""); f?.(); return; }
      case "luck": useL = !useL; render(); return;
      case "guard": useG = !useG; render(); return;
      case "go": void enhOnce(); return;
      case "toM": A.to--; render(); return;
      case "toP": A.to++; render(); return;
      case "limM": A.lim = Math.max(5, A.lim - 5); render(); return;
      case "limP": A.lim += 5; render(); return;
      case "aL": A.l = !A.l; render(); return;
      case "aG": A.g = !A.g; render(); return;
      case "aS": A.stop = !A.stop; render(); return;
      case "auto": if (A.on) { A.on = false; render(); } else if (!busy) void runAuto(); return;
      case "qM": qty = Math.max(1, qty - 1); render(); return;
      case "qP": qty = Math.min(tplusSmeltMax(ui.ore, ui.money), qty + 1); render(); return;
      case "qX": qty = Math.max(1, tplusSmeltMax(ui.ore, ui.money)); render(); return;
      case "smelt": {
        if (busy) return;
        busy = true; render();
        const sc2 = ov.querySelector<HTMLElement>(".ts-scene"), ore = sc2?.querySelector<HTMLElement>(".ts-sore");
        if (sc2) { sc2.classList.remove("go"); void sc2.offsetWidth; sc2.classList.add("go"); }
        ore?.classList.add("melt");
        deps.send({ t: "tp_smelt", n: qty }); return;
      }
      case "inherit": {
        const o = byId(IS.o), n = byId(IS.n); if (!o || !n) return;
        const lvTo = Math.min(TPLUS_ENH_MAX, o.ref.enhance);
        ask("ยืนยันการสืบทอด", `สละ <b>${esc(nameOf(o.item))} +${o.ref.enhance}</b> (หายถาวร)<br>ให้ <b>${esc(nameOf(n.item))}</b> เป็น <b>+${lvTo}</b><br>ค่าสืบทอด ${num(INHERIT_FEE)} เบี้ย · ของใหม่จะผูกตัวละคร`, "สืบทอดเลย", () => { busy = true; render(); deps.send({ t: "tp_inherit", old: o.ref.id, inst: n.ref.id }); });
        return;
      }
      case "transfer": {
        const s = byId(MS.s), d = byId(MS.d); if (!s || !d) return;
        const sup = MS.sc === 2, c = tplusTransferCost(sup), to = tplusTransferLevel(s.ref.enhance, sup);
        ask("ยืนยันการย้ายตีบวก", `<b>${esc(nameOf(s.item))} +${s.ref.enhance}</b> ➜ +0<br><b>${esc(nameOf(d.item))}</b> +0 ➜ <b>+${to}</b><br>ใช้${sup ? "ใบย้ายทิพย์ชั้นเอก" : "ใบย้ายทิพย์"} 1 ใบ · บาร์รุ้ง ${c.bars} แท่ง · ${num(c.bia)} เบี้ย`, "ย้ายเลย", () => { busy = true; render(); deps.send({ t: "tp_transfer", from: s.ref.id, to: d.ref.id, supreme: sup }); });
        return;
      }
      case "buy": {
        gold = deps.gold() || gold;
        if (gold < SUPREME_GOLD) { deps.toast("ทองไม่พอ"); return; }
        ask("ซื้อในมอลล์", `<b>ใบย้ายทิพย์ชั้นเอก</b> 1 ใบ<br>ราคา <b>${SUPREME_GOLD} ทอง</b> (มีอยู่ ${num(gold)} ทอง)<br>ผูกตัวละคร`, "ซื้อเลย", () => { buyReq = `tps${Date.now().toString(36)}`; deps.send({ t: "mall_buy", product: SUPREME_PRODUCT, qty: 1, reqId: buyReq }); });
        return;
      }
    }
  });

  function open(u: TpUi) {
    ui = u; gold = deps.gold();
    if (!ui.items.some((x) => x.ref.id === sel)) sel = ui.items.find((x) => x.eq)?.ref.id ?? ui.items[0]?.ref.id ?? null;
    if (ov.hidden) { tab = "e"; busy = false; A.st = null; A.why = ""; useL = false; useG = false; qty = 1; }
    render(); ov.hidden = false;
  }
  function close() { A.on = false; ov.hidden = true; modal(""); busy = false; hideTips(); if (waiter) { const w = waiter; waiter = null; w(null); } }
  return {
    open,
    result(m) {
      ui = m.ui;
      if (m.kind === "enh") { const w = waiter; waiter = null; if (w) { w(m); return; } busy = false; if (!ov.hidden) render(); return; }
      busy = false;
      if (ov.hidden) return;
      if (!m.ok) { deps.toast(m.err ?? "ทำรายการไม่สำเร็จ"); render(); return; }
      if (m.kind === "smelt") {
        setTimeout(() => { render(); const b = ov.querySelector<HTMLElement>(".ts-scene .ts-sbar"); if (b) { b.classList.remove("pop"); void b.offsetWidth; b.classList.add("pop"); } }, 820);
        deps.toast(`ได้บาร์รุ้ง ${m.n ?? 1} แท่ง`); qty = 1; return;
      }
      if (m.kind === "inherit") { const n = byId(m.inst ?? ""); deps.toast(`สืบทอดสำเร็จ ${n ? nameOf(n.item) : ""} +${m.to}`); IS.o = ""; IS.n = ""; }
      if (m.kind === "transfer") { const n = byId(m.inst ?? ""); deps.toast(`ย้ายสำเร็จ ${n ? nameOf(n.item) : ""} +${m.to}`); MS.s = ""; MS.d = ""; }
      render();
      const v = ov.querySelector<HTMLElement>(".ts-vis"); if (v) { v.classList.remove("go"); void v.offsetWidth; v.classList.add("go"); }
    },
    mall(m) {
      if (m.t === "mall_state") { gold = m.gold; if (!ov.hidden && tab === "m") render(); return; }
      if (!buyReq || m.reqId !== buyReq) return;
      buyReq = "";
      if (m.t === "mall_ok") { gold = m.gold; MS.sc = 2; deps.toast("ได้ใบย้ายทิพย์ชั้นเอก 1 ใบ"); deps.send({ t: "tp_open" }); }
      else deps.toast(m.code === "NOT_ENOUGH_GOLD" || m.code === "NO_GOLD" ? "ทองไม่พอ" : "ซื้อไม่สำเร็จ ลองใหม่อีกครั้ง");
      if (!ov.hidden) render();
    },
    close,
    isOpen: () => !ov.hidden,
  };
}

/** ค่าหลัก T+ แบบแสดงผล (ใช้ในเทสต์/พรีวิว) */
export const tplusDisplayMul = (tier: number): number => Math.round((tplusTier(tier)?.mainStatMul ?? 1) * TPLUS_POWER_BOOST * 100) / 100;
