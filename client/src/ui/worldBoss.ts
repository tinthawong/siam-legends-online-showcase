// บอสโลก (หน้าจอ · shared/worldBoss.ts · ผู้ใช้สั่ง 2026-10-23): ปุ่มเข้าลาน (ขึ้นเฉพาะช่วงเปิด) · แผงในลาน (เลือดบอส เวลา อันดับดาเมจ ดาเมจของเรา ปุ่มออก) · หน้าต่างผลอันดับ
// เวลาเปิด/เกิดคิดจากตารางเดียวกับ server (wbWindow) · server ตรวจเวลาจริงตอนกดเข้า
import type { ClientMsg, ServerMsg } from "../../../shared/protocol";
import { WB_ENABLED, WB_FIGHT_MS, WB_JOIN_MIN_DMG, WB_JOIN_REWARD, WB_LUCK_DRAW, WB_WING_DROP_BONUS, WB_WING_DROP_PCT, WB_WING_HP_PCT, wbWingOf, WB_OPEN_BEFORE_MS, isWbMap, WB_SLOTS, wbOpen, wbWindow, type WbSlot } from "../../../shared/worldBoss";
import { MOBS } from "../../../shared/game";
import { WBW_DEFS, WBW_DROP_PCT, WBW_LEVEL, WBW_SETS } from "../../../shared/worldBossWeapons";
import { ITEMS } from "../../../shared/items";
import { mountWbAnnounce } from "./worldBossAnnounce";
import { attachItemTooltip } from "./itemTooltipHook";
const bossName = (mob: string) => (MOBS[mob]?.name ?? "บอสโลก").replace(/\s*\(บอสโลก\)$/, "");

type WbState = Extract<ServerMsg, { t: "wb_state" }>;
type WbResult = Extract<ServerMsg, { t: "wb_result" }>;

const CSS = `
#wb-chip { position: fixed; top: 116px; left: 50%; transform: translateX(-50%); z-index: 6; display: flex; align-items: center; gap: 6px; padding: 5px 14px; border-radius: 999px; cursor: pointer;
  border: 2px solid #ffcf5a; background: linear-gradient(#8a1416, #4a0a0c); color: #fff3cf; font: 700 14px Sarabun, system-ui, sans-serif; box-shadow: 0 2px 10px rgba(0,0,0,.5); animation: wb-pulse 1.6s ease-in-out infinite; }
#wb-chip[hidden] { display: none; }
@keyframes wb-pulse { 50% { box-shadow: 0 0 16px rgba(255,190,60,.85); } }
#wb-hud { position: fixed; top: 248px; right: 12px; z-index: 6; width: min(270px, calc(100vw - 24px));   /* ชิดขวาใต้มินิแมพ (เดิมกลางจอใต้หลอดเลือดบอส บังตัวบอส · 2026-10-26) */ padding: 6px 10px; border-radius: 12px;
  background: rgba(28, 8, 10, .86); border: 2px solid #c9962e; color: #fff3cf; font: 600 12.5px Sarabun, system-ui, sans-serif; box-shadow: 0 3px 12px rgba(0,0,0,.55); }
#wb-hud[hidden] { display: none; }
@media (max-width: 900px) and (pointer: coarse), (max-width: 560px) { #wb-hud { top: 118px; left: 8px; right: auto; width: min(230px, calc(100vw - 16px)); font-size: 11.5px; } }   /* มือถือ: ซ้ายใต้กรอบสถานะ (ขวามีปุ่มช่อง/AUTO) */
#wb-hud .wb-h { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; font-weight: 700; }
#wb-hud .wb-h b { color: #ffd35a; font-size: 14px; }
#wb-hud .wb-bar { height: 10px; margin: 4px 0; border-radius: 6px; background: #3a1214; overflow: hidden; border: 1px solid #000; }
#wb-hud .wb-bar i { display: block; height: 100%; background: linear-gradient(#ff6a5a, #b3171c); transition: width .4s; }
#wb-hud ol, #wb-res ol { list-style: none; } #wb-hud ol { margin: 4px 0 0; padding: 0; } #wb-hud li, #wb-res li { display: flex; gap: 6px; } #wb-hud li span:nth-child(2), #wb-res li span:nth-child(2) { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } #wb-hud li em, #wb-res li em { font-style: normal; color: #ffd35a; min-width: 1.4em; }
#wb-hud .wb-me { display: flex; justify-content: space-between; align-items: center; gap: 6px; color: #9fe39a; } #wb-hud .wb-tg { padding: 1px 8px; border-radius: 8px; border: 1px solid #c9962e; background: #4a0a0c; color: #fff3cf; font: 700 11.5px Sarabun, sans-serif; cursor: pointer; }
#wb-hud .wb-x { margin-top: 6px; width: 100%; padding: 4px; border-radius: 8px; border: 1px solid #c9962e; background: #4a0a0c; color: #fff3cf; font: 700 12px Sarabun, sans-serif; cursor: pointer; }
#wb-res { position: fixed; inset: 0; z-index: 30; display: grid; place-items: center; background: rgba(0,0,0,.55); }
#wb-res .wb-card { width: min(380px, calc(100vw - 32px)); padding: 14px 16px; border-radius: 14px; background: #2a0c0e; border: 2px solid #ffcf5a; color: #fff3cf; font: 600 13px Sarabun, system-ui, sans-serif; }
#wb-res h3 { margin: 0 0 8px; text-align: center; color: #ffd35a; font-size: 18px; }
#wb-res ol { margin: 0; padding: 0; max-height: 50vh; overflow: auto; }
#wb-res .wb-me { margin-top: 8px; text-align: center; color: #9fe39a; } #wb-res button { margin-top: 10px; width: 100%; padding: 6px; border-radius: 9px; border: 1px solid #c9962e; background: #8a1416; color: #fff; font: 700 14px Sarabun, sans-serif; cursor: pointer; }
`;

// หน้าต่างบอสโลก (ดีไซน์ world_boss_ui_pack · ผู้ใช้สั่ง "จัดเลย" 2026-10-23) · ภาพ ui/worldboss/pack/
const WIN_CSS = `
#wbwin{position:fixed;inset:0;z-index:30;background:rgba(0,0,0,.55);color:#fff;font-family:var(--ui);font-weight:700;font-size:14px;-webkit-font-smoothing:antialiased;
  --lac:#7a1420;--lac2:#4a0a12;--gold:#e0b050;--gold2:#ffe9a8;--gold3:#b5832a;--cream:#f8ecd0;--cream2:#efdcb0;--ink:#3a1d12;--ink2:#7a5238;
  --ui:"Sarabun","Noto Sans Thai",system-ui,sans-serif;--orn:"Pridi","Sarabun",serif;--bw:72px;
  --kr:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='56' height='56' viewBox='0 0 56 56'%3E%3Cg fill='none' stroke='%23b5832a' stroke-opacity='.16' stroke-width='1.2'%3E%3Cpath d='M28 6c4 8 4 14 0 22-4-8-4-14 0-22zM28 28c4 8 4 14 0 22-4-8-4-14 0-22zM6 28c8-4 14-4 22 0-8 4-14 4-22 0zM28 28c8-4 14-4 22 0-8 4-14 4-22 0z'/%3E%3C/g%3E%3C/svg%3E")}
#wbwin *{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
#wbwin button{font:inherit;cursor:pointer;color:inherit}
#wbwin .win{position:absolute;left:50%;top:50%;translate:-50% -48%;width:min(1000px,calc(100vw - 8px));height:min(680px,calc(100dvh - 8px));animation:wbw-in .45s cubic-bezier(.2,1.2,.4,1) both}
@keyframes wbw-in{from{opacity:0;scale:.94}}
#wbwin .modal{position:absolute;inset:0;border:var(--bw) solid transparent;filter:drop-shadow(0 10px 26px #000a);display:flex;flex-direction:column;min-height:0}
#wbwin .modal::after{content:"";position:absolute;inset:calc(-1*var(--bw));border:var(--bw) solid transparent;border-image:url(/ui/worldboss/pack/frame.png) 144 / var(--bw) round;pointer-events:none;z-index:5}
#wbwin .mi{position:relative;margin:calc(var(--bw)*-.5);border-radius:6px;background:#f9eed1;overflow:hidden;flex:1;min-height:0;display:flex;flex-direction:column}
#wbwin .hd2{position:relative;flex:none;display:flex;align-items:center;gap:10px;padding:8px calc(var(--bw)*.62);min-height:56px;background:linear-gradient(180deg,#9a1c15,#7a130e);border-bottom:2px solid #5a0c08;box-shadow:inset 0 -2px 0 #c0392b55}
#wbwin .ttl{font:700 26px/1 var(--orn);color:#fff3d0;text-shadow:0 2px 0 #4a0d09;white-space:nowrap;margin-right:auto}
#wbwin .ttl small{font:600 11px var(--ui);letter-spacing:.3em;color:#f0c080;margin-left:10px;text-transform:uppercase}
#wbwin .pill{display:inline-flex;align-items:center;gap:7px;padding:3px 16px 3px 10px;min-height:32px;border-radius:999px;background:#7a130e;border:2px solid #d8a14a;font:700 16px var(--ui);color:#fff3d0;box-shadow:inset 0 2px 4px #0006;white-space:nowrap}
#wbwin .pill b{font-variant-numeric:tabular-nums;color:#fff3d0;font-size:16px}
#wbwin .cur{margin-right:46px}
#wbwin .x2{z-index:6;position:absolute;right:calc(var(--bw)*.1);top:calc(var(--bw)*.08);width:40px;height:40px;border:0;padding:0;background:url(/ui/worldboss/pack/close.png) center/contain no-repeat;cursor:pointer;filter:drop-shadow(0 3px 4px #0009);transition:transform .15s,filter .15s}
#wbwin .x2:hover{transform:scale(1.08) rotate(6deg);filter:brightness(1.15) drop-shadow(0 3px 4px #0009)}
#wbwin .pg2{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,.9fr) minmax(0,1.1fr);gap:10px;padding:10px 12px;background:linear-gradient(#f9eed1d0,#f9eed1d0),#f9eed1 url(/ui/worldboss/pack/paper.jpg) 0 0/360px 360px;overflow:hidden}
#wbwin .left{position:relative;min-height:0;display:flex;flex-direction:column;gap:8px}
#wbwin .art{position:relative;flex:1;min-height:0;border-radius:12px;overflow:hidden;background:#12060a;border:2px solid #d8a14a;box-shadow:inset 0 0 0 2px #4a0a12,0 2px 0 #a67a2299}
#wbwin .art .img{position:absolute;inset:0;background-size:cover;background-position:50% 30%;animation:wbw-breathe 7s ease-in-out infinite}
@keyframes wbw-breathe{50%{scale:1.04}}
#wbwin .art::after{content:"";position:absolute;inset:0;background:linear-gradient(#0000 45%,#0a0408dd 85%),radial-gradient(ellipse at center,#0000 55%,#000a 100%);pointer-events:none}
#wbwin .embers{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1}
#wbwin .nameplate{position:absolute;left:0;right:0;bottom:0;z-index:2;padding:12px 14px;text-align:center}
#wbwin .nameplate .en{font-size:11px;letter-spacing:.3em;color:#f0c080;text-transform:uppercase}
#wbwin .nameplate h2{margin:0;font:700 clamp(24px,3.6vw,36px)/1.1 var(--ui);color:var(--gold2);text-shadow:0 3px 0 #2a0508,0 0 26px var(--bc)}
#wbwin .nameplate p{margin:2px 0 0;color:#f4dcc0;font-size:13px}
#wbwin .tags{position:absolute;left:10px;top:10px;z-index:2;display:flex;gap:6px;flex-wrap:wrap}
#wbwin .tag{padding:2px 10px;border-radius:99px;background:#000b;border:1.5px solid var(--bc);color:var(--gold2);font-weight:800;font-size:12.5px}
#wbwin .eli{width:18px;height:18px;vertical-align:-4px;margin-right:4px}
#wbwin .state{position:absolute;right:10px;top:10px;z-index:2;padding:3px 12px;border-radius:99px;font-weight:800;font-size:12.5px;border:1.5px solid #fff6;background:#000b}
#wbwin .state.live{background:#c42a1a;border-color:#ffb08a;animation:wbw-pulse 1.2s infinite}#wbwin .state.dead{background:#1c6a3a;border-color:#8affb0}#wbwin .state.wait{background:#3a2a6a;border-color:#b8a0ff}#wbwin .state.open{background:#8a5a0a;border-color:#ffd36a}#wbwin .state.fled{background:#4a4a52;border-color:#c8c8d0}
@keyframes wbw-pulse{50%{box-shadow:0 0 14px #ff5a3a}}
#wbwin .tabs{display:flex;gap:8px}
#wbwin .bt{flex:1;display:flex;align-items:center;gap:8px;padding:4px 8px 4px 4px;border-radius:10px;background:linear-gradient(#3a0a12,#25060b);border:1.5px solid #8a5a2a;text-align:left;min-width:0}
#wbwin .bt img{width:38px;height:38px;border-radius:7px;object-fit:cover;background:#10060a;border:1px solid #0008;flex:none}
#wbwin .bt span{min-width:0;font-weight:800;font-size:13px;color:#f6e7c8;line-height:1.2}
#wbwin .bt small{display:block;font-weight:600;font-size:11px;color:#d9b98a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#wbwin .bt.on{border-color:var(--gold2);background:linear-gradient(#a02030,#5a0e18);box-shadow:0 0 14px #e0b05066}
#wbwin .dot{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:4px;background:#8a8a9a}#wbwin .dot.live{background:#ff5a3a;box-shadow:0 0 8px #ff5a3a}#wbwin .dot.wait{background:#b8a0ff}#wbwin .dot.open{background:#ffd36a}#wbwin .dot.dead{background:#6adf8a}
#wbwin .right{min-height:0;overflow:auto;border-radius:9px;background:var(--kr),linear-gradient(var(--cream),var(--cream2));background-size:56px 56px,auto;color:var(--ink);padding:12px 14px 14px;display:flex;flex-direction:column;gap:12px;box-shadow:inset 0 0 0 2px #b5832a,inset 0 0 0 4px #f8ecd0}
#wbwin .right h3{margin:0 0 6px;font:700 14px var(--ui);letter-spacing:.06em;color:var(--lac)}
#wbwin .big{text-align:center}
#wbwin .cd{font:800 clamp(30px,5vw,48px)/1 var(--ui);color:var(--lac);letter-spacing:.04em;font-variant-numeric:tabular-nums}
#wbwin .big p{margin:4px 0 0;color:var(--ink2);font-size:13px}
#wbwin .hpt{display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin-bottom:4px}
#wbwin .hpt b{font:800 18px var(--ui);color:var(--lac)}#wbwin .hpt span{font-size:13px;color:var(--ink2)}
#wbwin .hp{position:relative;height:26px;border-radius:99px;background:#2a0a10;border:2px solid #5a2a1a;box-shadow:inset 0 3px 6px #000a;overflow:hidden}
#wbwin .hp i{position:absolute;left:0;top:0;bottom:0;width:100%;background:linear-gradient(#ff8a6a,var(--pc) 45%,color-mix(in srgb,var(--pc) 60%,#000));transition:width .8s,background .6s;box-shadow:0 0 16px var(--pc)}
#wbwin .hp i::after{content:"";position:absolute;inset:0;background:linear-gradient(110deg,transparent 35%,#fff5 50%,transparent 65%);translate:-120% 0;animation:wbw-shine 2.8s infinite}
@keyframes wbw-shine{60%,100%{translate:120% 0}}
#wbwin .hp s{position:absolute;top:0;bottom:0;width:2px;background:#ffe9a8aa}
#wbwin .phase{display:flex;justify-content:space-between;margin-top:3px;font-size:11.5px;color:var(--ink2)}
#wbwin .phase span.on{color:var(--lac);font-weight:800}
#wbwin .stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
#wbwin .st{border-radius:9px;padding:6px 8px;text-align:center;background:#ffffff88;border:1px solid #c9a86a}
#wbwin .st small{display:block;color:var(--ink2);font-size:11.5px}#wbwin .st b{font:800 17px var(--ui);color:var(--lac)}
#wbwin .me{border-radius:9px;padding:8px 10px;background:linear-gradient(#fff6d8,#f6e2a8);border:1.5px solid var(--gold3)}
#wbwin .me .r{display:flex;justify-content:space-between;gap:8px;font-size:13px}#wbwin .me .r b{color:var(--lac)}
#wbwin .thr{height:8px;border-radius:99px;background:#00000022;margin:6px 0 3px;overflow:hidden}#wbwin .thr i{display:block;height:100%;background:linear-gradient(90deg,#c8402b,#e8b94a);transition:width .6s}
#wbwin .me small{color:var(--ink2);font-size:12px}
#wbwin .rk{width:100%;border-collapse:collapse;font-size:13px}
#wbwin .rk td{padding:4px 6px;border-bottom:1px solid #c9a86a88}
#wbwin .rk td:first-child{width:30px;text-align:center;font:800 14px var(--ui);color:var(--lac)}
#wbwin .rk td:last-child{text-align:right;font-variant-numeric:tabular-nums}
#wbwin .rk tr.me2{background:#e8b94a44;font-weight:800}
#wbwin .rk .m1{color:#b5740a}#wbwin .rk .m2{color:#6a7a8a}#wbwin .rk .m3{color:#9a5a2a}
#wbwin .slots{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
#wbwin .sl{position:relative;aspect-ratio:1;border-radius:9px;display:grid;place-items:center;font-size:28px;background:radial-gradient(circle at 50% 55%,color-mix(in srgb,var(--rc) 28%,#2a1410),#14080a);border:2px solid var(--rc);box-shadow:0 0 10px color-mix(in srgb,var(--rc) 40%,transparent)}
#wbwin .sl.wp{padding:4px;font:inherit}#wbwin .sl.wp img{width:100%;height:100%;object-fit:contain;image-rendering:auto;filter:drop-shadow(0 2px 3px #000a)}#wbwin .sl.wp:hover{translate:0 -2px;box-shadow:0 0 16px var(--rc)}
#wbwin .sl em{position:absolute;right:3px;bottom:2px;font:800 10.5px var(--ui);font-style:normal;color:#fff;text-shadow:0 1px 2px #000}
#wbwin .sl span{position:absolute;left:3px;top:2px;font:800 9.5px var(--ui);color:var(--rc)}
#wbwin .sl.wp .pc{position:absolute;top:3px;right:4px;text-decoration:none;font:800 11px var(--ui);color:#ffe9a8;background:#000b;border-radius:99px;padding:0 5px}
#wbwin .slots.wr{grid-template-columns:repeat(2,minmax(0,1fr))}
#wbwin .sl.wing{aspect-ratio:auto;height:84px;display:flex;align-items:center;gap:8px;padding:6px 10px;background:linear-gradient(90deg,#3a2a0a,#12080a);box-shadow:0 0 16px #ffcf3a66}
#wbwin .sl.wing .wgi{height:64px;width:auto;max-width:80px;object-fit:contain;filter:drop-shadow(0 0 6px #ffcf3a88)}
#wbwin .sl.wing em{position:static;font-size:13px;color:#ffe9a8;flex:1;text-align:left;line-height:1.25}#wbwin .sl.wing u{text-decoration:none;font:800 14px var(--ui);color:#ffcf3a;background:#000a;border:1.5px solid #ffcf3a;border-radius:99px;padding:1px 8px}#wbwin .sl.wing span{left:8px;top:3px}
#wbwin .sl.try{aspect-ratio:auto;height:84px;padding:0;cursor:pointer;display:flex;align-items:center;justify-content:center;overflow:hidden;background:radial-gradient(ellipse at 50% 62%,color-mix(in srgb,var(--tc) 45%,#2a1410),#14080a 75%);border-color:var(--tc);font:inherit}
#wbwin .sl.try canvas{width:104px;height:80px;image-rendering:pixelated;filter:drop-shadow(0 0 6px var(--tc))}
#wbwin .sl.try span{color:#ffe9a8;background:#000a;border-radius:99px;padding:0 6px;z-index:2}#wbwin .sl.try em{z-index:2;font-size:10px;opacity:.85}
#wbwin .rits{display:flex;gap:14px;flex-wrap:wrap}#wbwin .rit{display:flex;flex-direction:column;align-items:center;gap:2px;min-width:72px;text-align:center}#wbwin .rit .sl{width:64px}#wbwin .rit .sl img{width:100%;height:100%;object-fit:contain;padding:5px}#wbwin .rit b{font-size:13px;color:var(--lac)}#wbwin .rit small{font-size:12px;color:var(--ink2);font-weight:700}
#wbwin .rwl{display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin:2px 0 6px;font-size:12.5px;color:var(--ink2)}
#wbwin .rwl b{font:700 13px var(--ui);color:var(--lac)}
#wbwin .acts{display:flex;gap:10px;flex-wrap:wrap;margin-top:auto;padding-top:4px}
#wbwin .btn{flex:1;min-width:120px;border-radius:12px;padding:9px 14px;font-weight:800;font-size:16px;border:2px solid var(--gold);color:#ffe9a8;text-shadow:0 1px 0 #2a0508;background:linear-gradient(#c42a3a,var(--lac) 55%,var(--lac2));box-shadow:0 0 0 1px #000,0 4px 0 #2a0508;position:relative;overflow:hidden}
#wbwin .btn::after{content:"";position:absolute;inset:0;background:linear-gradient(110deg,transparent 35%,#fff5 50%,transparent 65%);translate:-120% 0;animation:wbw-shine 3.2s infinite}
#wbwin .btn:active{translate:0 3px;box-shadow:0 0 0 1px #000,0 1px 0 #2a0508}
#wbwin .btn.alt{background:linear-gradient(#fff0b8,#f2c14e 55%,#b5832a);color:#4a0a12;text-shadow:0 1px 0 #fff8;border-color:#fff3c0}
#wbwin .btn.alt::after{display:none}
#wbwin .btn:disabled{filter:grayscale(.85) brightness(.7);cursor:not-allowed}#wbwin .btn:disabled::after{display:none}
#wbwin .sch{display:flex;flex-direction:column;gap:4px}
#wbwin .sch div{display:flex;align-items:center;gap:8px;font-size:13px;padding:3px 6px;border-radius:7px;background:#ffffff66}
#wbwin .sch div.cur{background:#e8b94a66;outline:1.5px solid var(--gold3)}
#wbwin .sch b{font:800 13px var(--ui);color:var(--lac);width:46px}
#wbwin .sch span:last-child{margin-left:auto;color:var(--ink2);font-size:12px}
#wbwin .note{margin:0;font-size:12px;color:var(--ink2);line-height:1.5}
#wbwin .toast{position:absolute;left:50%;bottom:18px;translate:-50% 12px;z-index:9;padding:8px 18px;border-radius:99px;background:linear-gradient(#7a1420,#4a0a12);border:1.5px solid var(--gold);color:var(--gold2);opacity:0;transition:.3s;pointer-events:none;white-space:nowrap;max-width:92%;overflow:hidden;text-overflow:ellipsis}
#wbwin .wbtip{position:fixed;z-index:20;max-width:280px;white-space:pre-line;padding:8px 12px;border-radius:10px;background:linear-gradient(#2a0c10,#14060a);border:1.5px solid #e0b050;color:#ffe9a8;font:600 13px/1.45 var(--ui);box-shadow:0 6px 18px #000a;pointer-events:none}
#wbwin .wbtip[hidden]{display:none}
#wbwin .toast.on{opacity:1;translate:-50% 0}
@media(max-width:780px){
 #wbwin .win{height:calc(100dvh - 8px);--bw:56px}#wbwin .pg2{display:flex;flex-direction:column;overflow:auto}#wbwin .hd2{padding:6px 40px;flex-wrap:wrap;gap:6px}#wbwin .pill{font-size:14px;min-height:28px;padding:2px 10px 2px 8px}#wbwin .x2{width:34px;height:34px;right:calc(var(--bw)*-.05);top:calc(var(--bw)*-.05)}
 #wbwin .left{flex:none}#wbwin .art{flex:none;height:min(52vw,250px)}
 #wbwin .right{flex:none;overflow:visible}
 #wbwin .ttl{font-size:20px}#wbwin .ttl small{display:none}#wbwin .cur{margin-right:34px}
 #wbwin .tabs .bt small{display:none}#wbwin .bt{padding:3px 5px 3px 3px;gap:5px;flex:1 1 0}#wbwin .bt img{width:30px;height:30px}#wbwin .bt span{font-size:12px}
 #wbwin .nameplate h2{font-size:24px}#wbwin .nameplate p{display:none}
}
@media(max-height:560px) and (min-width:781px){#wbwin .win{--bw:48px}#wbwin .hd2{min-height:44px;padding:4px 32px}#wbwin .ttl{font-size:20px}#wbwin .x2{width:32px;height:32px}}
@media(max-height:460px) and (min-width:781px){#wbwin .win{--bw:36px;height:calc(100dvh - 4px)}#wbwin .hd2{min-height:36px;padding:2px 26px}#wbwin .pill{min-height:26px;font-size:13px}#wbwin .pill b{font-size:13px}#wbwin .ttl{font-size:18px}#wbwin .x2{width:28px;height:28px}#wbwin .pg2{padding:6px 8px;gap:8px}#wbwin .nameplate{padding:6px 10px}#wbwin .nameplate h2{font-size:22px}#wbwin .nameplate p{display:none}#wbwin .bt img{width:30px;height:30px}#wbwin .bt small{display:none}#wbwin .right{padding:8px 10px;gap:8px}#wbwin .cd{font-size:30px}#wbwin .slots{grid-template-columns:repeat(8,minmax(0,1fr));gap:5px}#wbwin .sl.wp em{display:none}#wbwin .sl.wp .pc{font-size:9px;padding:0 3px;top:1px;right:2px}#wbwin .rit .sl{width:52px}#wbwin .sl.wing{height:72px;gap:6px;padding:4px 8px}#wbwin .sl.wing .wgi{height:50px}#wbwin .sl.wing em{font-size:11.5px}#wbwin .sl.wing u{font-size:11px;padding:0 5px}#wbwin .sl.try{height:72px}}
@media(prefers-reduced-motion:reduce){#wbwin .art .img,#wbwin .hp i::after,#wbwin .btn::after{animation:none}}
`;
const PACK = "/ui/worldboss/pack/";
/** ข้อมูลแสดงผลของบอสแต่ละตัว (ชื่ออังกฤษ คำบรรยาย ธาตุ สี ชื่อลาน · จากแพ็ก) */
const META: Record<string, { id: string; en: string; sub: string; el: string; ei: string; c: string; pc: string; arena: string }> = {
  wb_elephant: { id: "erw", en: "Thunder Gajasura", sub: "ช้างสามเศียรผู้ครองสายลมและสายฟ้า", el: "ลม", ei: "el_wind", c: "#9ad84a", pc: "#7fbf3a", arena: "ลานฟ้าเอราวัณ" },
  wb_naga: { id: "nag", en: "Seven-Headed Naga", sub: "ผู้พิทักษ์สายน้ำแห่งบึงบัวศักดิ์สิทธิ์", el: "น้ำ", ei: "el_water", c: "#2fe0c0", pc: "#2fbfa8", arena: "บึงบัวนาคา" },
  wb_demon: { id: "tsk", en: "Ten-Armed Asura King", sub: "ราชายักษ์ผู้ถือเพลิงแห่งกรุงลงกา", el: "ไฟ", ei: "el_fire", c: "#ff4a2a", pc: "#e8452a", arena: "ลานเพลิงลงกา" },
};
/** ร่างของบอสตามเลือดที่เหลือ (แสดงผลอย่างเดียว) */
const PH = [{ p: 1, c: "#e8452a", n: "ร่างที่ 1" }, { p: 0.7, c: "#e8892a", n: "ร่างที่ 2" }, { p: 0.4, c: "#e8c42a", n: "ร่างที่ 3" }, { p: 0.1, c: "#ff3a8a", n: "คลั่ง" }];
const phaseOf = (p: number) => (p > 0.7 ? 0 : p > 0.4 ? 1 : p > 0.1 ? 2 : 3);
const TH_OFFSET_MS = 7 * 3600_000, DAY_MS = 86_400_000;
const todayAt = (now: number, sl: WbSlot) => { const [h, m] = sl.time.split(":").map(Number); return Math.floor((now + TH_OFFSET_MS) / DAY_MS) * DAY_MS - TH_OFFSET_MS + ((h || 0) * 60 + (m || 0)) * 60_000; };
const clock = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return `${h ? `${String(h).padStart(2, "0")}:` : ""}${String(m).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; };

const fmt = (n: number) => Math.max(0, Math.round(n)).toLocaleString("th-TH");
const mmss = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export interface WorldBossUi { onMsg(m: ServerMsg): void; destroy(): void }

export function mountWorldBoss(d: { send(m: ClientMsg): void; mapId(): string; sys?(text: string): void }): WorldBossUi {
  if (!document.getElementById("wb-css")) { const st = document.createElement("style"); st.id = "wb-css"; st.textContent = CSS + WIN_CSS; document.head.appendChild(st); }
  const chip = document.createElement("button"); chip.id = "wb-chip"; chip.type = "button"; chip.hidden = true;
  const hud = document.createElement("div"); hud.id = "wb-hud"; hud.hidden = true;
  document.body.append(chip, hud);
  chip.addEventListener("click", () => d.send({ t: "wb_enter" }));
  let st: WbState | null = null, stAt = 0, announced = 0, expanded = false, annSpawn = 0;
  const ann = mountWbAnnounce({ enter: () => d.send({ t: "wb_enter" }), canEnter: () => WB_ENABLED && wbOpen(Date.now()) && !isWbMap(d.mapId()) });   // แผงในลาน: ค่าเริ่มต้นเป็นแถบบาง (ไม่บังบอส/เมนู) · แตะ "อันดับ" = กางรายชื่อ + ปุ่มออก
  hud.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    if (t.closest(".wb-x")) d.send({ t: "wb_leave" });
    else if (t.closest(".wb-tg")) { expanded = !expanded; if (st) paint(st, 0); }
  });

  let overAt = 0;   // รอบบอส (spawnAt) ที่ตัวกลางแจ้งว่าจบแล้ว (wb_over ผ่านแชท · ทุกช่อง)
  window.addEventListener("wb-over", (e) => { overAt = Number((e as CustomEvent).detail?.at) || 0; tick(); });
  const tick = () => {
    const now = Date.now(), inArena = isWbMap(d.mapId()), w = wbWindow(now);
    // ปุ่มเข้าลาน: ช่วงเปิด และยังไม่อยู่ในลาน · แจ้งในแชทครั้งเดียวต่อรอบ · บอสรอบนี้จบแล้ว (ตายก่อนหมดเวลา) = ปิดแถบนับเวลา/ปุ่มเข้าลาน
    const open = WB_ENABLED && wbOpen(now, w) && overAt !== w.spawnAt, fighting = open && now >= w.spawnAt;
    chip.hidden = !open || inArena || fighting;   // บอสเกิดแล้ว: ใช้ปุ่มนับถอยหลังของประกาศแทน
    // ประกาศบอสเกิด (world_boss_announce_pack): ครั้งเดียวต่อรอบ · อยู่ในลานแล้ว = ไม่ประกาศ
    if (fighting && !inArena && annSpawn !== w.spawnAt) {
      annSpawn = w.spawnAt;
      const M = META[w.slot.mob];
      if (M) ann.show({ id: M.id, name: bossName(w.slot.mob), sub: M.sub, lv: MOBS[w.slot.mob]?.level ?? 0, el: M.el, ei: M.ei, arena: M.arena, hp: w.slot.hp, color: M.c, wing: M.id }, w.endAt);
    }
    if (inArena || !fighting) ann.off();
    const nm = bossName(w.slot.mob);
    if (open && !inArena) chip.textContent = now < w.spawnAt ? `⚔ ${nm} เกิดใน ${mmss(w.spawnAt - now)} · แตะเพื่อเข้าลาน` : `⚔ ${nm} ปรากฏแล้ว! · แตะเพื่อเข้าลาน`;
    if (open && announced !== w.spawnAt) { announced = w.spawnAt; d.sys?.(`⚔ บอสโลก ${nm} เปิดลานแล้ว ${now < w.spawnAt ? `เกิดในอีก ${mmss(w.spawnAt - now)} นาที` : "กำลังต่อสู้อยู่"} · แตะปุ่มกลางจอบนเพื่อเข้าร่วม`); }
    // แผงในลาน
    hud.hidden = !inArena || !st;
    if (inArena && st) paint(st, now - stAt);
  };
  const paint = (s: WbState, age: number) => {
    const now = Date.now(), pct = s.maxHp > 0 ? (s.hp / s.maxHp) * 100 : 0;
    const head = s.phase === "wait" ? `บอสเกิดใน ${mmss(s.spawnAt - now)}` : s.phase === "fight" ? `เหลือเวลา ${mmss(s.endAt - now)}` : s.phase === "killed" ? "ปราบสำเร็จ!" : "บอสหนีไปแล้ว";
    hud.innerHTML = `<div class="wb-h"><b>⚔ ${esc(s.boss.replace(/\s*\(บอสโลก\)$/, ""))}</b><span>${head} · ${s.n} คน</span></div>
      <div class="wb-bar"><i style="width:${s.phase === "wait" ? 100 : pct.toFixed(2)}%"></i></div>
      <div class="wb-me"><span>${s.me && s.me.rank > 0 ? `อันดับ ${s.me.rank} · ` : ""}ดาเมจคุณ ${s.me ? fmt(s.me.dmg) : 0}${s.phase === "wait" ? "" : ` · บอส ${pct.toFixed(1)}%`}</span><button type="button" class="wb-tg">อันดับ ${expanded ? "▴" : "▾"}</button></div>
      ${expanded ? `${s.top.length ? `<ol>${s.top.map((r, i) => `<li><em>${i + 1}</em><span>${esc(r.name)}</span><span>${fmt(r.dmg)}</span></li>`).join("")}</ol>` : `<div style="opacity:.75;margin-top:4px">ยังไม่มีอันดับดาเมจ</div>`}
      ${s.me && s.me.rank === 0 ? `<div style="opacity:.75">ดาเมจยังไม่ถึงเกณฑ์ติดอันดับ</div>` : ""}<button type="button" class="wb-x">ออกจากลาน (กลับเมือง)</button>` : ""}`;
    void age;
  };
  const showResult = (r: WbResult) => {
    document.getElementById("wb-res")?.remove();
    const ov = document.createElement("div"); ov.id = "wb-res";
    ov.innerHTML = `<div class="wb-card"><h3>${r.outcome === "killed" ? "⚔ ปราบบอสโลกสำเร็จ!" : "บอสโลกหนีไปแล้ว"}</h3>
      ${r.top.length ? `<ol>${r.top.map((x) => `<li><em>${x.rank}</em><span>${esc(x.name)}</span><span>${fmt(x.dmg)}</span></li>`).join("")}</ol>` : `<div style="text-align:center;opacity:.8">ไม่มีผู้ติดอันดับ</div>`}
      <div class="wb-me">${r.me ? `คุณได้อันดับ ${r.me.rank} · ดาเมจ ${fmt(r.me.dmg)}${r.me.reward ? `<br>รางวัล: ${esc(r.me.reward)} (ทองเข้าบัญชีทันที · ของอื่นส่งเข้าจดหมาย)` : ""}` : "คุณไม่ติดอันดับรอบนี้"}</div>
      <div style="text-align:center;opacity:.75;margin-top:6px">กลับเมืองอัตโนมัติใน ${Math.round(r.leaveMs / 1000)} วินาที</div>
      <button type="button">ปิด</button></div>`;
    ov.addEventListener("click", (e) => { if (e.target === ov || (e.target as HTMLElement).tagName === "BUTTON") ov.remove(); });
    document.body.appendChild(ov);
  };
  // หน้าต่างบอสโลก (ปุ่ม "บอสโลก" ในเมนูเพิ่มเติม · ดีไซน์ตามแพ็ก world_boss_ui_pack): แท็บบอส 3 ตัว · นับถอยหลัง · เลือด/ร่าง/อันดับ/ดาเมจของเรา (ข้อมูลจริงจาก wb_state เฉพาะตอนอยู่ในลาน)
  // ของรางวัล = อาวุธบอสโลก (WBW_DEFS) + รางวัลร่วมรบ (WB_JOIN_REWARD) · สถานะ "ปราบแล้ว/หนีไป" รู้เฉพาะรอบที่เราอยู่ในลาน นอกนั้น = "จบรอบแล้ว"
  type Mode = "wait" | "open" | "live" | "dead" | "fled" | "over";
  const LABEL: Record<Mode, string> = { wait: "รอเกิด", open: "เปิดลานแล้ว", live: "กำลังต่อสู้", dead: "ปราบแล้ว", fled: "หนีไปแล้ว", over: "จบรอบแล้ว" };
  const DOT: Record<Mode, string> = { wait: "wait", open: "open", live: "live", dead: "dead", fled: "", over: "" };
  const CLS_TH: Record<string, string> = { muay: "นักมวย", gun: "มือปืน", twinblade: "ดาบคู่", mage: "ฤๅษี" };
  const ended = new Map<string, { at: number; outcome: "killed" | "fled" }>();   // mob → รอบที่จบล่าสุดที่เราเห็น (จาก wb_state ในลาน)
  const slotState = (now: number, sl: WbSlot): { mode: Mode; at: number; next: number } => {
    const at = todayAt(now, sl), k = ended.get(sl.mob), fin = k && k.at === at ? (k.outcome === "killed" ? "dead" : "fled") : null;
    if (now < at - WB_OPEN_BEFORE_MS) return { mode: "wait", at, next: at };
    if (now < at) return { mode: "open", at, next: at };
    if (now < at + WB_FIGHT_MS) return { mode: fin ?? "live", at, next: at + DAY_MS };
    return { mode: fin ?? "over", at, next: at + DAY_MS };
  };
  let info: HTMLElement | null = null, cur = WB_SLOTS[0], key = "", raf = 0, toastT = 0;
  const q = <T extends HTMLElement = HTMLElement>(sel: string) => info?.querySelector<T>(sel) ?? null;
  const toast = (t: string) => { const el = q(".toast"); if (!el) return; el.textContent = t; el.classList.add("on"); clearTimeout(toastT); toastT = window.setTimeout(() => el.classList.remove("on"), 2200); };
  const liveOf = (sl: WbSlot) => (isWbMap(d.mapId()) && sl.map === d.mapId() && st && Date.now() - stAt < 5000 ? st : null);   // เลือด/อันดับจริง: เฉพาะลานของบอสตัวนี้
  const rewardsHTML = (sl: WbSlot) => {
    const ws = WBW_DEFS.filter((w) => w.boss === sl.mob), set = WBW_SETS.find((x) => x.boss === sl.mob);
    const jr = WB_JOIN_REWARD, items = [...jr.items, WB_LUCK_DRAW].map((i) => ({ id: i.item, it: ITEMS[i.item], n: i.count })).filter((x) => x.it);
    return `<div class="rwl"><b>อาวุธบอสโลก${set ? ` ชุด${esc(set.name)}` : ""} · Lv${WBW_LEVEL} ออฟ 5 แถว</b><span>โอกาส ${WBW_DROP_PCT}% ต่อผู้ผ่านเกณฑ์</span></div>
      <div class="slots">${ws.map((w) => `<button type="button" class="sl wp" style="--rc:#e8453a" data-item="${w.item}" data-hint="ดรอป ${WBW_DROP_PCT}% จากบอสโลก · ออฟสุ่ม 5 แถวตอนรับ" data-w="${esc(w.name)} · สำหรับ${CLS_TH[w.cls] ?? w.cls} · Lv${WBW_LEVEL}" title="${esc(w.name)}"><img src="/sprites/items/eq/${w.icon}-144.png" alt="" draggable="false"><em>${CLS_TH[w.cls] ?? ""}</em><u class="pc">${WBW_DROP_PCT}%</u></button>`).join("")}</div>
      ${(() => { const wg = wbWingOf(sl.mob), M = META[sl.mob]; return wg && M ? `<div class="rwl" style="margin-top:6px"><b>ปีกประจำบอส</b><span>โอกาส ${WB_WING_DROP_PCT}% ต่อผู้ผ่านเกณฑ์</span></div>
      <div class="slots wr"><div class="sl wing" style="--rc:#ffcf3a" data-tip="${esc(wg.name)} (ตำนาน)
สวมแล้ว: HP สูงสุด +${WB_WING_HP_PCT}% · ดรอป +${WB_WING_DROP_BONUS}%
ปีกอยู่ช่องมอลในกระเป๋า กดใส่/ถอดได้ · ผูกตัวละคร
ดรอป ${WB_WING_DROP_PCT}% ต่อผู้ผ่านเกณฑ์ (ปราบสำเร็จ + ดาเมจ ${fmt(WB_JOIN_MIN_DMG)})"><span>ตำนาน</span><img class="wgi" src="${PACK}wg_${M.id}.png" alt=""><em>${esc(wg.name)}<br><small>HP +${WB_WING_HP_PCT}% · ดรอป +${WB_WING_DROP_BONUS}%</small></em><u>${WB_WING_DROP_PCT}%</u></div>
        <button type="button" class="sl try" data-try="${M.id}" style="--tc:${M.c}" title="แตะเพื่อหมุนมุม"><canvas width="104" height="80"></canvas><span>ลองสวม</span><em>แตะเพื่อหมุน</em></button></div>` : ""; })()}
      <div class="rwl" style="margin-top:6px"><b>รางวัลร่วมรบ</b><span>ปราบสำเร็จ + ดาเมจถึง ${fmt(WB_JOIN_MIN_DMG)}</span></div>
      <div class="rits"><div class="rit"><div class="sl" style="--rc:#ffcf3a" data-tip="ทอง ×${jr.gold}
เข้าบัญชีทันทีเมื่อปราบสำเร็จ"><img src="${PACK}r_gold.png" alt=""></div><b>ทอง</b><small>×${jr.gold}</small></div>
        ${items.map((x) => `<div class="rit"><div class="sl" style="--rc:#5ab0ff" data-tip="${esc(x.it!.name)} ×${x.n}
อัตราสำเร็จตีบวก +10% (ใช้แล้วหมด)
${x.id === WB_LUCK_DRAW.item ? `จับฉลาก ${WB_LUCK_DRAW.winners} คนจากผู้ผ่านเกณฑ์ทุกคน (ไม่ดูอันดับ)
` : ""}ส่งทางจดหมาย"><img src="/sprites/items/eq/${x.it!.eqIcon}-144.png" alt=""></div><b>${esc(x.it!.name)}</b><small>${x.id === WB_LUCK_DRAW.item ? `สุ่ม ${WB_LUCK_DRAW.winners} คน` : `×${x.n}`}</small></div>`).join("")}
        <div class="rit"><div class="sl" style="--rc:#6adf8a" data-tip="เบี้ยสุ่ม ${fmt(jr.money[0])}–${fmt(jr.money[1])}
ส่งทางจดหมาย"><img src="${PACK}r_cowrie.png" alt=""></div><b>เบี้ย</b><small>${fmt(jr.money[0])}-${fmt(jr.money[1])}</small></div></div>`;
  };
  const schHTML = (now: number) => `<div><h3>ตารางบอสวันนี้</h3><div class="sch">${WB_SLOTS.map((sl) => { const m = slotState(now, sl).mode; return `<div class="${sl === cur ? "cur" : ""}"><b>${sl.time}</b><span>${esc(bossName(sl.mob))}</span><span data-k="sch-${sl.mob}">${m === "live" ? "🔥 " : m === "dead" ? "✓ " : ""}${LABEL[m]}</span></div>`; }).join("")}</div></div>`;
  const rankHTML = (s: WbState) => `<h3>อันดับความเสียหาย</h3><table class="rk">${s.top.slice(0, 5).map((r, i) => `<tr><td class="${i < 3 ? `m${i + 1}` : ""}">${i + 1}</td><td>${esc(r.name)}</td><td>${fmt(r.dmg)}</td></tr>`).join("") || `<tr><td></td><td>ยังไม่มีผู้ทำดาเมจ</td><td></td></tr>`}<tr class="me2"><td>${s.me && s.me.rank > 0 ? s.me.rank : "–"}</td><td>คุณ</td><td>${fmt(s.me?.dmg ?? 0)}</td></tr></table>`;
  const meNeed = (dmg: number) => (dmg >= WB_JOIN_MIN_DMG ? "ผ่านเกณฑ์รับรางวัลร่วมรบแล้ว (ต้องปราบสำเร็จ)" : `ต้องทำดาเมจอีก ${fmt(WB_JOIN_MIN_DMG - dmg)} เพื่อรับรางวัลร่วมรบ`);
  const canEnter = (now: number) => WB_ENABLED && wbOpen(now) && wbWindow(now).slot === cur && !isWbMap(d.mapId());
  const bodyHTML = (now: number, mode: Mode, live: WbState | null) => {
    const sl = cur, ss = slotState(now, sl), M = META[sl.mob];
    let h = "";
    if (live && live.phase !== "wait") {
      const p = live.maxHp > 0 ? live.hp / live.maxHp : 0, ph = phaseOf(p), my = live.me?.dmg ?? 0;
      if (live.phase === "fight") h += `<div><div class="hpt"><b data-k="phn">${PH[ph].n}</b><span data-k="hpn">${fmt(live.hp)} / ${fmt(live.maxHp)}</span></div><div class="hp" data-k="hpw" style="--pc:${PH[ph].c}"><i data-k="hpb" style="width:${(p * 100).toFixed(2)}%"></i><s style="left:70%"></s><s style="left:40%"></s><s style="left:10%"></s></div><div class="phase" data-k="phs">${PH.map((x, i) => `<span class="${i === ph ? "on" : ""}">${x.n}</span>`).join("")}</div></div>`;
      else h += `<div class="big"><h3>${live.phase === "killed" ? "ปราบสำเร็จ!" : "บอสหนีไปแล้ว"}</h3><div class="cd" style="font-size:28px">${esc(bossName(sl.mob))} ${live.phase === "killed" ? "พ่ายแพ้แล้ว" : "หนีไปแล้ว"}</div><p>ผู้ร่วมรบ ${fmt(live.n)} คน · กลับเมืองอัตโนมัติในอีกครู่</p></div>`;
      h += `<div class="stats"><div class="st"><small>ผู้ร่วมรบ</small><b data-k="part">${fmt(live.n)}</b></div><div class="st"><small>เหลือเวลา</small><b data-k="left">${clock(live.endAt - now)}</b></div><div class="st"><small>เลือดเหลือ</small><b data-k="pct">${(p * 100).toFixed(1)}%</b></div></div>`;
      h += `<div class="me"><div class="r"><span>ความเสียหายของคุณ</span><b data-k="mydm">${fmt(my)}</b></div><div class="thr"><i data-k="thr" style="width:${Math.min(100, (my / WB_JOIN_MIN_DMG) * 100)}%"></i></div><small data-k="thn">${meNeed(my)}</small></div>`;
      h += `<div data-k="rk">${rankHTML(live)}</div>`;
    } else if (mode === "live") {
      h += `<div class="big"><h3>บอสกำลังต่อสู้อยู่</h3><div class="cd" data-k="cd">${clock(ss.at + WB_FIGHT_MS - now)}</div><p>เหลือเวลา · แมพ ${M?.arena ?? ""} · เข้าลานเพื่อดูเลือดบอสและอันดับดาเมจ</p></div>`;
    } else if (mode === "wait" || mode === "open") {
      h += `<div class="big"><h3>บอสจะปรากฏใน</h3><div class="cd" data-k="cd">${clock(ss.next - now)}</div><p>${mode === "open" ? "เปิดลานแล้ว เข้าไปรอได้เลย" : `เปิดลานก่อนเกิด ${Math.round(WB_OPEN_BEFORE_MS / 60_000)} นาที`} · เกิด ${sl.time} น. · แมพ ${M?.arena ?? ""}</p></div>`;
    } else {
      h += `<div class="big"><h3>${mode === "dead" ? "ปราบสำเร็จแล้ววันนี้" : mode === "fled" ? "บอสหนีไปแล้ววันนี้" : "จบรอบวันนี้แล้ว"}</h3><div class="cd" data-k="cd">${clock(ss.next - now)}</div><p>รอบถัดไป พรุ่งนี้ ${sl.time} น. · แมพ ${M?.arena ?? ""}</p></div>`;
    }
    h += rewardsHTML(sl) + schHTML(now);
    const inHere = isWbMap(d.mapId()) && sl.map === d.mapId();
    h += `<div class="acts">${inHere ? `<button type="button" class="btn alt" data-a="leave">ออกจากลาน (กลับเมือง)</button>` : `<button type="button" class="btn" data-a="go" ${canEnter(now) ? "" : "disabled"}>${isWbMap(d.mapId()) ? "อยู่ในลานบอสโลก" : canEnter(now) ? "⚔ เข้าลานบอส" : "ยังไม่เปิดลาน"}</button>`}</div>`;
    h += `<p class="note">• ทุกช่องเข้าลานเดียวกัน ร่วมกันตีบอสตัวเดียว · บอสอยู่ ${Math.round(WB_FIGHT_MS / 60_000)} นาที ไม่ตาย = หนีไป<br>• ปราบสำเร็จและทำดาเมจถึง ${fmt(WB_JOIN_MIN_DMG)}: ทองเข้าบัญชีทันที · เบี้ยและยันต์ส่งทางจดหมาย · ลุ้นอาวุธบอสโลก ${WBW_DROP_PCT}%</p>`;
    return h;
  };
  const paintHead = (now: number) => {
    const sl = cur, M = META[sl.mob], mob = MOBS[sl.mob], mode = slotState(now, sl).mode;
    const art = q(".art")!; art.style.setProperty("--bc", M?.c ?? "#e0b050");
    q(".img")!.style.backgroundImage = `url(${PACK}art_${M?.id ?? "erw"}.jpg)`;
    q("[data-k=lv]")!.textContent = `Lv.${mob?.level ?? "?"}`;
    q("[data-k=el]")!.innerHTML = M ? `<img class="eli" src="${PACK}${M.ei}.png" alt="">ธาตุ${M.el}` : "";
    q("[data-k=en]")!.textContent = M?.en ?? ""; q("[data-k=nm]")!.textContent = bossName(sl.mob); q("[data-k=sub]")!.textContent = M?.sub ?? "";
    const stt = q("[data-k=stt]")!; stt.textContent = LABEL[mode]; stt.className = `state ${mode}`;
    q(".tabs")!.innerHTML = WB_SLOTS.map((x) => { const m = slotState(now, x).mode; return `<button type="button" class="bt ${x === cur ? "on" : ""}" data-t="${x.mob}"><img src="${PACK}${META[x.mob]?.id ?? "erw"}.png" alt=""><span>${esc(bossName(x.mob))}<small><i class="dot ${DOT[m]}"></i>${LABEL[m]} · ${x.time}</small></span></button>`; }).join("");
    q("[data-k=rnd]")!.textContent = `${WB_SLOTS.filter((x) => now >= todayAt(now, x)).length}/${WB_SLOTS.length}`;
  };
  const showTip = (el: HTMLElement) => {
    const tip = q(".wbtip"); if (!tip || !info) return;
    tip.textContent = el.dataset.tip ?? ""; tip.hidden = false;
    const r = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = `${Math.max(6, Math.min(innerWidth - w - 6, r.left + r.width / 2 - w / 2))}px`;
    tip.style.top = `${r.top - h - 8 >= 6 ? r.top - h - 8 : r.bottom + 8}px`;
  };
  const hideTip = () => { const tip = q(".wbtip"); if (tip) tip.hidden = true; };
  const paintInfo = () => {
    if (!info) return;
    const now = Date.now(), mode = slotState(now, cur).mode, live = liveOf(cur);
    const k = `${cur.mob}|${mode}|${live ? live.phase : "-"}|${canEnter(now)}|${d.mapId()}`;
    const R = q(".right")!;
    if (k !== key) {
      key = k; paintHead(now); R.innerHTML = bodyHTML(now, mode, live);
      for (const el of Array.from(R.querySelectorAll<HTMLElement>("[data-item]"))) attachItemTooltip(el, () => ({ item: el.dataset.item!, hint: el.dataset.hint }));   // ชี้เมาส์ = กล่องรายละเอียดไอเทมของเกม (อาวุธ)
      for (const el of Array.from(R.querySelectorAll<HTMLElement>("[data-tip]"))) {   // ปีก/ยันต์/ทอง/เบี้ย: กล่องข้อความเล็ก (ทูลทิปของเกมรองรับเฉพาะอุปกรณ์)
        el.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") showTip(el); });
        el.addEventListener("pointerleave", hideTip);
        el.addEventListener("click", () => { showTip(el); window.setTimeout(hideTip, 2500); });
      }
      return;
    }
    paintHead(now);
    const set = (n: string, v: string) => { const el = R.querySelector<HTMLElement>(`[data-k=${n}]`); if (el && el.innerHTML !== v) el.innerHTML = v; };
    const ss = slotState(now, cur);
    set("cd", clock(mode === "live" ? ss.at + WB_FIGHT_MS - now : ss.next - now));
    for (const sl of WB_SLOTS) { const m = slotState(now, sl).mode; set(`sch-${sl.mob}`, `${m === "live" ? "🔥 " : m === "dead" ? "✓ " : ""}${LABEL[m]}`); }
    if (live) {
      const p = live.maxHp > 0 ? live.hp / live.maxHp : 0, ph = phaseOf(p), my = live.me?.dmg ?? 0;
      set("phn", PH[ph].n); set("hpn", `${fmt(live.hp)} / ${fmt(live.maxHp)}`); set("pct", `${(p * 100).toFixed(1)}%`); set("part", fmt(live.n)); set("left", clock(live.endAt - now));
      set("phs", PH.map((x, i) => `<span class="${i === ph ? "on" : ""}">${x.n}</span>`).join("")); set("mydm", fmt(my)); set("thn", meNeed(my)); set("rk", rankHTML(live));
      const b = R.querySelector<HTMLElement>("[data-k=hpb]"); if (b) b.style.width = `${(p * 100).toFixed(2)}%`;
      R.querySelector<HTMLElement>("[data-k=hpw]")?.style.setProperty("--pc", PH[ph].c);
      const t = R.querySelector<HTMLElement>("[data-k=thr]"); if (t) t.style.width = `${Math.min(100, (my / WB_JOIN_MIN_DMG) * 100)}%`;
    }
  };
  const embers = (cv: HTMLCanvasElement) => {   // ประกายไฟลอยขึ้นในภาพบอส (สีตามธาตุ)
    const cx = cv.getContext("2d"); if (!cx) return;
    const ps: { x: number; y: number; v: number; s: number; ph: number }[] = [];
    const loop = () => {
      if (!info) return;
      const r = cv.getBoundingClientRect(); if (cv.width !== Math.round(r.width) || cv.height !== Math.round(r.height)) { cv.width = Math.round(r.width); cv.height = Math.round(r.height); }
      cx.clearRect(0, 0, cv.width, cv.height);
      if (ps.length < 40 && Math.random() < 0.5) ps.push({ x: Math.random() * cv.width, y: cv.height + 4, v: 20 + Math.random() * 50, s: 1 + Math.random() * 2.2, ph: Math.random() * 6 });
      cx.fillStyle = `${META[cur.mob]?.c ?? "#e0b050"}cc`;
      for (let i = ps.length - 1; i >= 0; i--) { const p = ps[i]; p.y -= p.v / 60; p.x += Math.sin(p.y / 30 + p.ph) * 0.4; if (p.y < -6) { ps.splice(i, 1); continue; } cx.globalAlpha = Math.min(1, ((cv.height - p.y) / cv.height) * 1.4); cx.fillRect(p.x, p.y, p.s, p.s); }
      cx.globalAlpha = 1; raf = requestAnimationFrame(loop);
    };
    loop();
  };
  // กล่องลองสวมปีก (แพ็ก v2 images/tryon): ตัวละครยืนหายใจสวมปีกของบอส 104×80 · 7 fps · แตะ = หมุนมุม หน้า/เฉียง/ข้าง/หลัง
  const TRY_VIEWS = ["south", "south-east", "east", "north"], TRY_N: Record<string, number> = { south: 9 };
  const tryImg = new Map<string, HTMLImageElement>();
  let tryView = 0, tryRaf = 0;
  const tryLoop = (t: number) => {
    tryRaf = requestAnimationFrame(tryLoop);
    const cv = info?.querySelector<HTMLCanvasElement>(".sl.try canvas"), id = cv?.parentElement?.dataset.try;
    if (!cv || !id) return;
    const v = TRY_VIEWS[tryView], key = `${id}_${v}`;
    let im = tryImg.get(key);
    if (!im) { im = new Image(); im.src = `${PACK}tryon/tryon_${id}_${v}_idle.png`; tryImg.set(key, im); }
    if (!im.complete || !im.naturalWidth) return;
    const n = TRY_N[v] ?? 11, f = Math.floor((t / 1000) * 7) % n, x = cv.getContext("2d");
    if (!x) return;
    x.imageSmoothingEnabled = false; x.clearRect(0, 0, 104, 80); x.drawImage(im, f * 104, 0, 104, 80, 0, 0, 104, 80);
  };
  const closeInfo = () => { cancelAnimationFrame(raf); cancelAnimationFrame(tryRaf); info?.remove(); info = null; };
  const openInfo = () => {
    closeInfo();
    const now = Date.now();
    cur = WB_SLOTS.find((x) => x.map === d.mapId()) ?? wbWindow(now).slot; key = "";
    info = document.createElement("div"); info.id = "wbwin";
    info.innerHTML = `<div class="win"><div class="modal"><div class="mi"><div class="hd2"><div class="ttl">บอสโลก<small>World Boss</small></div><div class="cur"><span class="pill">🎟 รอบวันนี้ <b data-k="rnd">0/3</b></span></div></div><div class="pg2">
      <div class="left"><div class="art"><div class="img"></div><canvas class="embers"></canvas><div class="tags"><span class="tag" data-k="lv"></span><span class="tag" data-k="el"></span></div><div class="state" data-k="stt"></div>
        <div class="nameplate"><div class="en" data-k="en"></div><h2 data-k="nm"></h2><p data-k="sub"></p></div></div><div class="tabs"></div></div>
      <div class="right"></div></div></div></div><button type="button" class="x2" aria-label="ปิด"></button><div class="toast"></div><div class="wbtip" hidden></div></div>`;
    info.addEventListener("click", (e) => {
      const t = e.target as HTMLElement;
      const tab = t.closest<HTMLElement>("[data-t]"), w = t.closest<HTMLElement>("[data-w]"), a = t.closest<HTMLElement>("[data-a]");
      if (tab) { cur = WB_SLOTS.find((x) => x.mob === tab.dataset.t) ?? cur; key = ""; paintInfo(); }
      else if (w) toast(w.dataset.w ?? "");
      else if (t.closest("[data-try]")) tryView = (tryView + 1) % TRY_VIEWS.length;
      else if (a?.dataset.a === "go") { d.send({ t: "wb_enter" }); closeInfo(); }
      else if (a?.dataset.a === "leave") { d.send({ t: "wb_leave" }); closeInfo(); }
      else if (t === info || t.closest(".x2")) closeInfo();
    });
    document.body.appendChild(info);
    paintInfo();
    embers(info.querySelector("canvas")!);
    tryRaf = requestAnimationFrame(tryLoop);
  };
  const onOpen = () => openInfo();
  document.addEventListener("open-worldboss", onOpen);
  const timer = window.setInterval(() => { tick(); paintInfo(); }, 1000);
  tick();
  return {
    onMsg(m) {
      if (m.t === "wb_state") { st = m; stAt = Date.now(); const sl = WB_SLOTS.find((x) => x.map === d.mapId()); if (sl && (m.phase === "killed" || m.phase === "fled")) ended.set(sl.mob, { at: m.spawnAt, outcome: m.phase }); tick(); }
      else if (m.t === "wb_result") showResult(m);
    },
    destroy() { ann.destroy(); clearInterval(timer); document.removeEventListener("open-worldboss", onOpen); closeInfo(); chip.remove(); hud.remove(); document.getElementById("wb-res")?.remove(); },
  };
}
