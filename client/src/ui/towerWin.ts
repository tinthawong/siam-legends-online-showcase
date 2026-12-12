// หอคอยร้อยชั้น (หน้าจอ) ตามดีไซน์ของผู้ใช้ art/ui/tower/*.dc.html (Main = ล็อบบี้ PC · Mobile = ล็อบบี้มือถือ · Hud = แถบในหอ 4 สถานะ · Result = สรุปจบรอบ)
// server ตัดสินทุกอย่าง (เลเวล/รอบ/ใครเข้าได้/รางวัล) — ที่นี่ส่ง tower_info / tower_enter / tower_leave แล้วแสดงผล · สเปกกติกา docs/tower.md + shared/tower.ts
import { CLASS_NAME } from "../../../shared/classNames";
import { WingPreview, type CharFrameFn } from "./wingPreview";
import type { ClassId } from "../../../shared/classConfig";
import { ITEMS } from "../../../shared/items";
import type { ClientMsg, ServerMsg, TowerDmgRow, TowerMember } from "../../../shared/protocol";
import { PARTY_MAX } from "../../../shared/chatConfig";
import { TOWER_BOX_MONEY, TOWER_BOX_POOL, TOWER_BOSS_EVERY, TOWER_CLEAR_REWARD, TOWER_DAILY_RUNS, TOWER_FLOOR_REWARD, TOWER_FLOORS, TOWER_MIN_LEVEL, TOWER_ZONES, bossNameOf, chestOf, unclearedRange, type Chest } from "../../../shared/tower";
import { RANK_REWARDS, rewardRangeText } from "../../../shared/rankConfig";

type Info = Extract<ServerMsg, { t: "tower_info" }>;
type State = Extract<ServerMsg, { t: "tower" }>;
type End = Extract<ServerMsg, { t: "tower_end" }>;
type Rank = Extract<ServerMsg, { t: "tower_rank" }>;

const IMG = "/ui/tower/";
/** ภาพการ์ดรางวัลอันดับ 1 (อัสนีบาต · tower_top1_thunder_skin_pack): ภาพเคลื่อนไหวบนพื้นแดงเดิม แบบ pixelated · โหลดภาพเคลื่อนไหวไม่ได้ = ภาพนิ่ง */
const SKIN_IMG = `<img src="${IMG}card_thunder_anim.webp" alt="สกินอัสนีบาตจ้าวหอคอย" style="object-fit:contain;image-rendering:pixelated" onerror="this.onerror=null;this.src='${IMG}card_thunder_crit.png'">`;
const COWRIE = `${IMG}cowrie.png`, GOLD = `${IMG}gold.png`, CLOSE = `${IMG}close.png`;
const TINTS = ["#a8201f", "#7d5aa8", "#c98a3e", "#2f7d6d", "#3b6ea5", "#b5527a"];

const CSS = `
#tower-win{position:fixed;inset:0;z-index:60;display:none;align-items:center;justify-content:center;background:rgba(10,3,4,.6);font-family:'Sarabun',sans-serif}
#tower-win.on{display:flex}
#tower-win .tw-stage{position:relative;transform-origin:center center;flex:none}
#tower-win button{font:700 16px/1.2 'Sarabun',sans-serif;cursor:pointer}
#tower-win .sl::-webkit-scrollbar{width:12px}
#tower-win .sl::-webkit-scrollbar-track{background:#e6d3a6}
#tower-win .sl::-webkit-scrollbar-thumb{min-height:40px;border-style:solid;border-width:6px 0;border-image:url(${IMG}scroll-thumb.png) 12 0 fill / 6px 0 stretch;background:transparent}
#tower-win .hs{scrollbar-width:none}#tower-win .hs::-webkit-scrollbar{display:none}
#tower-win .pill{display:inline-flex;align-items:center;justify-content:center;gap:8px;box-sizing:border-box;height:40px;padding:0 20px;border-radius:20px;background:#a8201f;color:#fff0c8;border:2px solid #e8c36a;box-shadow:0 0 0 1px #5a0d0d, inset 0 0 0 1px #7a1515;text-shadow:0 1px 0 #5a0d0d;white-space:nowrap}
#tower-win .pill.gold{background:#f7e3a8;color:#7a1515;border-color:#d4a24a;text-shadow:none;box-shadow:0 0 0 1px #7a1515, inset 0 0 0 1px #fff4d6}
#tower-win .pill:disabled{background:#d9cba5;color:#8a7a56;border-color:#b9a679;box-shadow:none;text-shadow:none;cursor:not-allowed}
#tower-win .pat{background-color:#f7ecd2;background-image:linear-gradient(45deg,rgba(176,138,74,.11) 25%,transparent 25%,transparent 75%,rgba(176,138,74,.11) 75%),linear-gradient(45deg,rgba(176,138,74,.11) 25%,transparent 25%,transparent 75%,rgba(176,138,74,.11) 75%);background-size:30px 30px;background-position:0 0,15px 15px}
#tower-win .rays{background:repeating-conic-gradient(from 0deg at 12% 50%,rgba(255,248,222,.55) 0 9deg,rgba(255,248,222,0) 9deg 18deg),radial-gradient(circle at 12% 50%,#fff6d8 0%,#f3dca0 45%,#dfbb72 100%)}
#tower-win .rays.c{background:repeating-conic-gradient(from 0deg at 50% 50%,rgba(255,248,222,.7) 0 9deg,rgba(255,248,222,0) 9deg 18deg),radial-gradient(circle at 50% 50%,#fff6d8 0%,#f3dca0 50%,#dfbb72 100%)}
#tower-win .px{image-rendering:pixelated}
#tower-win .tile{display:block;text-align:left;font-family:'Sarabun',sans-serif;padding:0}
#tower-win .frame{position:relative;box-sizing:border-box;background:#6e1111;color:#3b2314;border:4px solid #d4a24a;box-shadow:inset 0 0 0 4px #8f1d1d, inset 0 0 0 5px #e8c36a}
#tower-win .inner{position:absolute;left:14px;top:14px;right:14px;bottom:14px;display:flex;flex-direction:column;border:2px solid #b08a4a}
#tower-win .bar{position:relative;flex:none;display:flex;align-items:center;background:linear-gradient(180deg,#9a1c1c 0%,#7a1515 55%,#5e0f0f 100%);border-bottom:3px solid #d4a24a;box-shadow:inset 0 2px 0 rgba(240,205,120,.55)}
#tower-win .xbtn{position:absolute;padding:0;background:transparent;border:0}
#tower-win .card{display:flex;align-items:center;gap:10px;height:56px;box-sizing:border-box;padding:0 14px 0 10px;background:#fffaf0;border:2px solid #d4a24a;border-radius:6px}
#tower-win .lab{font-size:12.5px;line-height:15px;color:#7a5c3e;font-weight:600}
#tower-win .val{font-size:18px;line-height:22px;font-weight:700;color:#7a1515}
#tower-hud{position:fixed;left:50%;top:calc(48px + env(safe-area-inset-top));transform:translateX(-50%);z-index:30;display:none;flex-direction:column;align-items:center;pointer-events:none;font-family:'Sarabun',sans-serif}
#tower-hud.on{display:flex}
#tower-hud .top{display:flex;align-items:center;gap:12px;height:44px;box-sizing:border-box;padding:0 18px;background:rgba(30,10,5,.82);border:2px solid #e8c36a;border-radius:22px;color:#fff0c8;white-space:nowrap}
#tower-hud .top.boss{background:rgba(122,21,21,.9)}
#tower-hud .fl{font-family:'Pridi',serif;font-weight:600;font-size:20px;color:#f7e3a8}
#tower-hud .fl small{font-size:13px;color:#e8c36a}
#tower-hud .sep{width:1px;height:22px;background:#e8c36a}
#tower-hud .circle{width:76px;height:76px;margin-top:4px;border-radius:50%;box-sizing:border-box;background:#a8201f;border:3px solid #e8c36a;box-shadow:0 0 0 2px #5a0d0d;display:flex;align-items:center;justify-content:center;font-family:'Pridi',serif;font-weight:600;font-size:40px;color:#fff0c8}
#tower-hud .circle.dark{background:#4d0c0c;border-color:#a8201f;box-shadow:0 0 0 2px #1e0a05}
#tower-hud .msg{margin-top:8px;font-size:16px;font-weight:700;color:#fff0c8;text-shadow:0 2px 0 #1e0a05}
@media (max-width:700px){#tower-hud{top:8px}#tower-hud .top{height:38px;padding:0 12px;gap:8px}#tower-hud .fl{font-size:17px}}
/* หน้าตาใหม่ตามแพ็กผู้ใช้ art/tower_siam_pack (boards Main/Mobile/Land/Rank/RankM) · คลาสขึ้นต้น tz- กันชน CSS ของเกม */
#tower-win .tz-root{position:relative;box-sizing:border-box;display:flex;flex-direction:column;background:#7a1418;overflow:hidden;font-family:'Sarabun',sans-serif;color:#3a1f14}
#tower-win .tz-root *{box-sizing:border-box}
#tower-win .tz-root button{margin:0;min-width:0;font-family:'Sarabun',sans-serif;cursor:pointer;box-shadow:none;letter-spacing:normal;text-transform:none}
#tower-win .tz-fr{position:absolute;inset:0;z-index:20;pointer-events:none;border:56px solid transparent;border-image:url(${IMG}tz-frame.png) 72 round;image-rendering:pixelated}
#tower-win .tz-top{flex:none;display:flex;align-items:center;position:relative;gap:12px;padding:0 14px 0 20px;background:linear-gradient(#a8201f,#7a1418);border-bottom:3px solid #e2b34a}
#tower-win .tz-rib{position:absolute;left:50%;transform:translateX(-50%);display:flex;align-items:center;justify-content:center;background:url(${IMG}tz-ribbon.png) center/100% 100% no-repeat;font-weight:800;color:#ffe9a8;text-shadow:0 1px 2px #4a0b0e;white-space:nowrap}
#tower-win .tz-x{flex:none;width:40px;height:40px;padding:0;border:0;background:url(${IMG}tz-x.png) center/contain no-repeat;position:relative;z-index:21}
#tower-win .tz-chip{display:flex;align-items:center;gap:5px;height:30px;padding:0 12px;border-radius:15px;background:#4a0b0e;border:1px solid #e2b34a;color:#ffe9a8;font-weight:700;font-size:14px;white-space:nowrap}
#tower-win .tz-pn{min-width:0;display:flex;flex-direction:column;gap:8px;border-radius:8px;background-color:#f6ecd2;border:2px solid #e2b34a;padding:10px}
#tower-win .tz-kr{background-image:linear-gradient(45deg,rgba(176,138,74,.09) 25%,transparent 25%,transparent 75%,rgba(176,138,74,.09) 75%),linear-gradient(45deg,rgba(176,138,74,.09) 25%,transparent 25%,transparent 75%,rgba(176,138,74,.09) 75%);background-size:30px 30px;background-position:0 0,15px 15px}
#tower-win .tz-h{font-size:15px;font-weight:800;color:#7a1418}
#tower-win .tz-sub{font-size:12px;font-weight:600;color:#5a2a14}
#tower-win .tz-fl{position:relative;display:flex;align-items:center;gap:8px;height:40px;flex:none;padding:0 8px;border-radius:9px;border:2px solid #c9b27a;background:#fffaf0;color:#3a1f14;width:100%}
#tower-win .tz-fl img{flex:none;width:24px;height:24px;image-rendering:pixelated}
#tower-win .tz-fl .nm{flex:1;min-width:0;font-size:13px;font-weight:800;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#tower-win .tz-fl .nm small{display:block;font-size:11px;font-weight:600;color:#5a2a14;overflow:hidden;text-overflow:ellipsis}
#tower-win .tz-fl.done{background:#f3e3b0;border-color:#c98a2a}
#tower-win .tz-fl.sel{background:#b3201f;border-color:#e2b34a;color:#ffe9a8}
#tower-win .tz-fl.sel .nm small{color:#ffe9a8}
#tower-win .tz-fl.lock{background:#e4d6b0;border-color:#cdb98a;color:#6b5a3a}
#tower-win .tz-fl.lock .nm small{color:#6b5a3a}
#tower-win .tz-tag{font-size:11px;font-weight:800;padding:2px 8px;border-radius:8px;background:#ffe9a8;color:#7a1418;white-space:nowrap}
#tower-win .tz-pill{font-size:12px;font-weight:700;padding:2px 8px;border-radius:7px;background:#fff3c8;border:1px solid #c98a2a;color:#7a1418;white-space:nowrap}
#tower-win .tz-fc{flex:none;width:62px;height:56px;border-radius:9px;border:2px solid #c9b27a;background:#fffaf0;color:#3a1f14;font-size:18px;font-weight:800;line-height:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px}
#tower-win .tz-fc small{font-size:10px;font-weight:700;color:#5a2a14}
#tower-win .tz-fc.done{background:#f3e3b0;border-color:#c98a2a}
#tower-win .tz-fc.sel{background:#b3201f;border-color:#e2b34a;color:#ffe9a8;outline:3px solid #b3201f;outline-offset:1px}
#tower-win .tz-fc.sel small{color:#ffe9a8}
#tower-win .tz-fc.lock{background:#e4d6b0;border-color:#cdb98a;color:#6b5a3a}
#tower-win .tz-fc.lock small{color:#6b5a3a}
#tower-win .tz-hero{position:relative;border-radius:9px;border:2px solid #c98a2a;overflow:hidden;display:flex;align-items:center;justify-content:center;background:repeating-conic-gradient(from 0deg at 50% 60%,rgba(255,240,190,.35) 0 8deg,rgba(255,240,190,0) 8deg 16deg),radial-gradient(circle at 50% 60%,#ffe9a8 0%,#e2b34a 35%,#a8201f 75%,#4a0b0e 100%)}
#tower-win .tz-hero img{height:86%;width:auto;image-rendering:pixelated;filter:drop-shadow(0 3px 0 #4a0b0e)}
#tower-win .tz-runs{display:flex;align-items:center;gap:10px;padding:5px 10px;border-radius:9px;background:#fff3c8;border:2px solid #c98a2a}
#tower-win .tz-runs b.n{font-size:26px;font-weight:800;color:#7a1418;white-space:nowrap}
#tower-win .tz-runs b.n span{font-size:15px}
#tower-win .tz-rq{display:flex;align-items:center;gap:8px;min-height:28px;font-size:13px;font-weight:600;color:#3a1f14;padding:4px 8px;border-radius:7px;background:#fffaf0;border:1px solid #e0cf9f}
#tower-win .tz-rq b{margin-left:auto;font-weight:800;white-space:nowrap}
#tower-win .tz-rq.ok b{color:#1f6b3a}
#tower-win .tz-rq.no b{color:#b3201f}
#tower-win .tz-box{display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:9px;border:2px solid #c9b27a;background:#fffaf0}
#tower-win .tz-box>img{width:34px;height:34px;flex:none}
#tower-win .tz-pool{display:flex;flex-wrap:wrap;gap:2px 8px;margin-top:2px}
#tower-win .tz-pool span{display:inline-flex;align-items:center;gap:2px;white-space:nowrap;font-size:12px;font-weight:700;color:#5a2a14}
#tower-win .tz-pool img{width:20px;height:20px}
#tower-win .tz-rw{flex:1;min-width:0;height:48px;border:2px solid #c9b27a;border-radius:9px;background:#fffaf0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;font-size:11px;font-weight:700;color:#5a2a14;text-align:center;line-height:1.15;padding:2px}
#tower-win .tz-rw img{width:26px;height:26px}
#tower-win .tz-rw.red{flex-direction:row;gap:8px;height:40px;border-color:#e0821a;background:#fff3c8;font-size:12px}
#tower-win .tz-rw.red img{width:auto;height:32px}
#tower-win .tz-warn{font-size:12px;font-weight:700;color:#7a1418;padding:6px 8px;border-radius:7px;background:#fde0dc;border:1px solid #b3201f}
#tower-win .tz-note{font-size:12px;font-weight:600;color:#5a2a14;padding:6px 8px;border-radius:7px;background:#fff3c8}
#tower-win .tz-seg{flex:1;height:38px;padding:0;white-space:nowrap;background:none;border-style:solid;border-width:0 18px;border-color:transparent;border-image:url(${IMG}tz-u-tab-off.png) 0 46 0 46 fill / 0 18px stretch;image-rendering:pixelated;color:#5a2a14;font-size:13px;font-weight:800}
#tower-win .tz-seg.on{border-image-source:url(${IMG}tz-u-tab-on.png);color:#ffe9a8}
#tower-win .tz-try{position:fixed;inset:0;z-index:5;display:flex;align-items:center;justify-content:center;background:rgba(20,6,6,.62)}
#tower-win .tz-try-box{width:min(340px,calc(100vw - 32px));display:flex;flex-direction:column;gap:8px;padding:14px;border-radius:12px;border:3px solid #c98a2a;background:#f6ead0;box-shadow:0 10px 30px rgba(0,0,0,.5)}
#tower-win .tz-try-wp{height:200px;border-radius:9px;border:2px solid #c98a2a;background:radial-gradient(circle at 50% 60%,#7a1a1c,#2a0608)}
#tower-win .tz-try-wp .ml-wp{display:flex;align-items:center;justify-content:center;gap:6px;width:100%;height:100%}
#tower-win .tz-try-wp .ml-wp canvas{height:180px;width:auto;image-rendering:pixelated;touch-action:pan-y;cursor:grab}
#tower-win .tz-try-wp .ml-wp .pill.round{flex:none;width:30px;height:30px;padding:0;border-radius:50%;border:2px solid #c98a2a;background:linear-gradient(#fff6dc,#f0d48a);color:#6b2a14;font-weight:800;font-size:18px;line-height:1;cursor:pointer}
#tower-win .tz-sc{height:40px;padding:0;white-space:nowrap;background:none;border-style:solid;border-width:0 22px;border-color:transparent;border-image:url(${IMG}tz-u-sec.png) 0 46 0 46 fill / 0 22px stretch;image-rendering:pixelated;color:#7a1418;font-size:13px;font-weight:800}
#tower-win .tz-pm{display:flex;align-items:center;gap:10px;height:54px;flex:none;padding:0 10px 0 6px;border-radius:9px;border:2px solid #c9b27a;background:#fffaf0}
#tower-win .tz-pm.bad{border-color:#b3201f}
#tower-win .tz-av{flex:none;width:42px;height:42px;border-radius:8px;border:2px solid #c9b27a;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:18px;color:#ffe9a8;text-shadow:0 1px 0 #4a0b0e}
#tower-win .tz-av.me{border-color:#b3201f}
#tower-win .tz-pm .nm{flex:1;min-width:0;font-size:14px;font-weight:800;color:#3a1f14;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#tower-win .tz-pm .nm small{display:block;font-size:11px;font-weight:600;color:#5a2a14}
#tower-win .tz-em{display:flex;align-items:center;justify-content:center;height:46px;flex:none;border:2px dashed #cdb98a;border-radius:9px;background:#efe3c3;color:#8a7440;font-size:13px;font-weight:800;text-align:center;padding:0 8px}
#tower-win .tz-st{flex:none;height:24px;padding:0 14px;display:inline-flex;align-items:center;justify-content:center;font-size:11px;font-weight:800;line-height:1;white-space:nowrap;background:url(${IMG}tz-u-b-ok.png) center/100% 100% no-repeat;image-rendering:pixelated;color:#1f6b3a}
#tower-win .tz-st.wt{background-image:url(${IMG}tz-u-b-wait.png);color:#7a1418}
#tower-win .tz-st.em{background-image:url(${IMG}tz-u-b-em.png);color:#6b5a3a}
#tower-win .tz-st.ld{height:30px;padding:8px 14px 2px;background-image:url(${IMG}tz-u-b-lead.png);color:#ffe9a8}
#tower-win .tz-sl{display:flex;flex-direction:column;align-items:center;gap:3px;min-width:0}
#tower-win .tz-sl .tz-av{width:100%;height:auto;aspect-ratio:1/1;font-size:22px}
#tower-win .tz-sl .n{font-size:11px;font-weight:800;color:#3a1f14;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#tower-win .tz-go{height:46px;width:100%;padding:0;white-space:nowrap;background:none;border-style:solid;border-width:0 44px;border-color:transparent;border-image:url(${IMG}tz-btn-gold.png) 0 88 0 88 fill / 0 44px stretch;image-rendering:pixelated;color:#4a0b0e;text-shadow:0 1px 0 #ffe9a8;font-size:17px;font-weight:800}
#tower-win .tz-go:active{border-image-source:url(${IMG}tz-btn-press.png)}
#tower-win .tz-go:disabled{border-image-source:url(${IMG}tz-btn-off.png);color:#4a4636;text-shadow:none;cursor:not-allowed}
#tower-win .tz-msg{min-height:18px;text-align:center;font-size:12.5px;line-height:17px;font-weight:700;color:#7a1418}
#tower-win .tz-tp{display:flex;gap:6px;flex:none;margin-top:14px}
#tower-win .tz-pod{flex:1;min-width:0;position:relative;display:flex;flex-direction:column;align-items:center;gap:3px;border-radius:10px;border:2px solid #c9b27a;background:#fffaf0;padding:24px 4px 8px;text-align:center}
#tower-win .tz-pod .bd{position:absolute;top:-16px;left:50%;transform:translateX(-50%);width:34px;height:34px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:17px;font-weight:800;color:#4a0b0e;border:3px solid #fff3c8;box-shadow:0 2px 0 #4a0b0e}
#tower-win .tz-pod img.bd.md{width:42px;height:44px;top:-22px;border:0;border-radius:0;background:none;box-shadow:none;outline:0;object-fit:contain}
#tower-win .tz-rk img.no.md{flex:none;width:30px;height:30px;min-width:0;padding:0;border:0;border-radius:0;background:none;object-fit:contain}
#tower-win .tz-pod .tz-av{width:52px;height:52px;font-size:22px}
#tower-win .tz-pod .n{font-size:15px;font-weight:800;color:#3a1f14;line-height:1.15;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#tower-win .tz-pod .g{font-size:11px;font-weight:600;color:#5a2a14}
#tower-win .tz-pod .t{font-size:22px;font-weight:800;color:#7a1418;line-height:1.1;font-variant-numeric:tabular-nums}
#tower-win .tz-pod.p1{background:linear-gradient(#fff3c8,#f3e3b0);border-color:#c98a2a;padding-top:28px}
#tower-win .tz-pod.p1 .tz-av{width:62px;height:62px;border-color:#c98a2a}
#tower-win .tz-pod.p1 .t{font-size:26px}
#tower-win .tz-pod:not(.p1){margin-top:22px}
#tower-win .tz-b1{background:linear-gradient(#ffe9a8,#e2b34a)}#tower-win .tz-b2{background:linear-gradient(#f4f4f4,#aeb4bd)}#tower-win .tz-b3{background:linear-gradient(#f0c9a0,#b9783f)}
#tower-win .tz-pt{flex:none;display:inline-flex;align-items:center;font-size:11px;font-weight:800;padding:1px 8px;border-radius:8px;background:#efe3c3;border:1px solid #c9b27a;color:#5a2a14;white-space:nowrap}
#tower-win .tz-rk{display:flex;align-items:center;gap:8px;height:34px;flex:none;padding:0 10px 0 6px;border-radius:8px;border:2px solid #c9b27a;background:#fffaf0;color:#3a1f14}
#tower-win .tz-rk .no{flex:none;min-width:26px;height:26px;padding:0 4px;border-radius:13px;display:flex;align-items:center;justify-content:center;background:#efe3c3;border:2px solid #c9b27a;font-size:13px;font-weight:800;color:#5a2a14}
#tower-win .tz-rk .tz-av{width:26px;height:26px;border-radius:6px;border-width:1px;font-size:12px}
#tower-win .tz-rk .nm{flex:1;min-width:0;font-size:14px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#tower-win .tz-rk .nm small{font-size:11px;font-weight:600;color:#5a2a14;margin-left:6px}
#tower-win .tz-rk .tm{flex:none;font-size:15px;font-weight:800;color:#7a1418;font-variant-numeric:tabular-nums;min-width:64px;text-align:right}
#tower-win .tz-rk.me{background:#b3201f;border-color:#e2b34a;color:#ffe9a8}
#tower-win .tz-rk.me .no{background:#ffe9a8;border-color:#e2b34a;color:#7a1418}
#tower-win .tz-rk.me .nm small,#tower-win .tz-rk.me .tm{color:#ffe9a8}
#tower-win .tz-stat{display:flex;justify-content:space-between;align-items:baseline;font-size:13px;font-weight:600;color:#5a2a14}
#tower-win .tz-stat b{font-size:16px;font-weight:800;color:#7a1418;font-variant-numeric:tabular-nums}
#tower-win .tz-rw2{display:flex;align-items:center;gap:8px;min-height:32px;flex:none;padding:3px 10px;border-radius:8px;border:1px solid #e0cf9f;background:#fffaf0;font-size:13px;font-weight:700;color:#3a1f14}
#tower-win .tz-rw2 b{margin-left:auto;font-weight:800;color:#7a1418;font-size:12px;text-align:right}
#tower-win .tz-rw2 .bd2{flex:none;width:22px;height:22px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:800;color:#4a0b0e;background:#efe3c3}
#tower-win .tz-skin{position:relative;border-radius:9px;border:2px solid #c98a2a;overflow:hidden;background:#4a0b0e}
#tower-win .tz-skin img{width:100%;height:100%;object-fit:cover;display:block}
#tower-win .tz-skin span{position:absolute;left:6px;top:6px;font-size:11px;font-weight:800;padding:2px 8px;border-radius:7px;background:#b3201f;color:#ffe9a8;border:1px solid #e2b34a}
#tower-win .tz-scr{overflow-y:auto;scrollbar-width:thin}
#tower-win .tz-hs{overflow-x:auto;scrollbar-width:none}#tower-win .tz-hs::-webkit-scrollbar{display:none}
`;

const esc = (s: unknown) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
const fmt = (n: number) => n.toLocaleString("en-US");
const BOX = (fill: string, stroke = "#5a0d0d", size = 32) => `<svg width="${size}" height="${size}" viewBox="0 0 48 48" aria-hidden="true" style="flex:none"><rect x="6" y="20" width="36" height="22" rx="3" fill="${fill}" stroke="${stroke}" stroke-width="2.6"/><path d="M6 20c0-8 8-14 18-14s18 6 18 14z" fill="#e8b53a" stroke="${stroke}" stroke-width="2.6" stroke-linejoin="round"/><rect x="20" y="22" width="8" height="9" rx="1.5" fill="#fff0c8" stroke="${stroke}" stroke-width="2"/></svg>`;
const itemImg = (id: string): string => {
  const d = ITEMS[id];
  if (d?.icon) return `<img class="px" src="/sprites/items/${d.icon}-64.png" alt="" style="width:26px;height:auto">`;
  if (d?.eqIcon) return `<img class="px" src="/sprites/items/eq/${d.eqIcon}-48.png" alt="" style="width:26px;height:auto">`;
  return `<div style="width:26px;height:26px;border-radius:50%;background:#a8201f;border:2px solid #e8c36a;box-sizing:border-box"></div>`;
};
/** ของในกล่องบอส เรียงตามดีไซน์: เบี้ย → ของ → ทอง */
const chestRows = (c: Chest): { img: string; name: string; amount: string }[] => [
  ...(c.money ? [{ img: `<img class="px" src="${COWRIE}" alt="" style="width:26px;height:auto">`, name: "เบี้ย", amount: fmt(c.money) }] : []),   // ไม่มีเบี้ย = ไม่แสดงแถว
  ...c.items.filter((it) => ITEMS[it.item]).map((it) => ({ img: itemImg(it.item), name: ITEMS[it.item].name, amount: `×${it.count}` })),
  ...TOWER_BOX_POOL.filter((e) => ITEMS[e.item] || e.item === TOWER_BOX_MONEY).map((e) => e.item === TOWER_BOX_MONEY ? { img: `<img class="px" src="${COWRIE}" alt="" style="width:26px;height:auto">`, name: `เบี้ย ${e.w}%`, amount: `${fmt(e.min)}–${fmt(e.max)}` } : ({ img: itemImg(e.item), name: `${ITEMS[e.item].name.replace(/ \(ผูกตัวละคร\)$/, "")} ${e.w}%`, amount: e.min === e.max ? `×${e.min}` : `${e.min}–${e.max}` })),   // ของในกล่องสุ่ม (เปิดได้ 1 อย่าง)
  ...(c.gold ? [{ img: `<img class="px" src="${GOLD}" alt="" style="width:26px;height:auto">`, name: "ทอง", amount: String(c.gold) }] : []),
];

const WHY_TEXT: Record<NonNullable<TowerMember["why"]>, string> = {
  level: `เลเวลไม่ถึง ${TOWER_MIN_LEVEL}`, runs: "รอบหมด", away: "ไม่อยู่แมพเดียวกัน", dead: "สลบอยู่/กำลังย้าย", in: "อยู่ในหอคอยแล้ว",
};

export function mountTower(deps: { send: (m: ClientMsg) => void; toast: (t: string) => void; myName: () => string; charFrame?: CharFrameFn }) {
  if (!document.getElementById("tower-css")) {
    const s = document.createElement("style"); s.id = "tower-css"; s.textContent = CSS; document.head.appendChild(s);
    const f = document.createElement("link"); f.rel = "stylesheet"; f.href = "https://fonts.googleapis.com/css2?family=Pridi:wght@500;600&family=Sarabun:wght@400;600;700&display=swap"; document.head.appendChild(f);
  }
  const win = document.createElement("div"); win.id = "tower-win"; win.setAttribute("role", "dialog"); win.setAttribute("aria-modal", "true");
  win.innerHTML = '<div class="tw-stage"></div>';
  document.body.appendChild(win);
  const stage = win.querySelector<HTMLElement>(".tw-stage")!;
  const hud = document.createElement("div"); hud.id = "tower-hud"; document.body.appendChild(hud);

  let view: "lobby" | "result" | "rank" | null = null;
  let info: Info | null = null, end: End | null = null, rank: Rank | null = null;
  let dmg: TowerDmgRow[] = [];
  let solo = false, zone: number | null = null, enterMsg = "", sentAt = 0;
  let poll = 0;

  // ---------- ปรับขนาดให้พอดีจอ (ดีไซน์วาดขนาดตายตัว) ----------
  const isMobile = () => window.innerWidth <= 700;
  const fit = (w: number, h: number) => {
    const k = Math.min(1, (window.innerWidth - 16) / w, (window.innerHeight - 16) / h);
    stage.style.width = `${w}px`; stage.style.height = `${h}px`; stage.style.transform = `scale(${k})`;
  };

  // ---------- ข้อมูลล็อบบี้ ----------
  const myName = () => deps.myName();
  const members = (): TowerMember[] => {
    const all = info?.party ?? [];
    const me = all.find((m) => m.name === myName());
    return solo ? (me ? [me] : all.slice(0, 1)) : all;
  };
  const startFloor = (): number => {
    const known = members().map((m) => m.start).filter((x): x is number => typeof x === "number");
    return known.length ? Math.min(...known) : info?.start ?? 1;
  };
  const blocked = () => members().filter((m) => m.why !== null);
  const iAmLeader = () => solo || (info?.leader ?? true);

  const chip = (m: TowerMember): { text: string; style: string } => {
    const good = m.why === null;
    return { text: good ? "พร้อม" : WHY_TEXT[m.why!], style: `flex:none;height:22px;padding:0 9px;border-radius:11px;box-sizing:border-box;font-size:12px;line-height:20px;${good ? "background:#f7e3a8;color:#7a1515;border:1px solid #d4a24a" : "background:#a8201f;color:#fff0c8;border:1px solid #e8c36a"}` };
  };
  const clsName = (c: string | null) => (c && (CLASS_NAME as Record<string, string>)[c]) || "ยังไม่มีอาชีพ";

  const enterState = (): { text: string; msg: string; disabled: boolean } => {
    const sf = startFloor();
    if (!info) return { text: "กำลังโหลด…", msg: "", disabled: true };
    if (!iAmLeader()) return { text: "รอหัวหน้าปาร์ตี้กดเข้า", msg: "เฉพาะหัวหน้าปาร์ตี้ที่กดเข้าหอคอยได้", disabled: true };
    const b = blocked();
    if (b.length) return { text: `เข้าหอคอย เริ่มชั้น ${sf}`, msg: `เข้าไม่ได้: ${b.map((m) => `${m.name} (${WHY_TEXT[m.why!]})`).join(", ")}`, disabled: true };
    return { text: `เข้าหอคอย เริ่มชั้น ${sf}`, msg: enterMsg, disabled: Date.now() - sentAt < 2500 };
  };

  // ---------- ล็อบบี้ (แพ็ก art/tower_siam_pack: Main = PC 1100×720 · Mobile = มือถือแนวตั้ง 390×844 · Land = มือถือแนวนอน 844×390) ----------
  type Lay = "pc" | "mob" | "land";
  const layout = (): Lay => (window.innerWidth > window.innerHeight && window.innerHeight <= 500 ? "land" : isMobile() ? "mob" : "pc");
  const tick = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#1f6b3a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:none"><path d="M5 12l5 5 9-10"/></svg>`;
  const cross = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#b3201f" stroke-width="3.4" stroke-linecap="round" aria-hidden="true" style="flex:none"><path d="M6 6l12 12M18 6L6 18"/></svg>`;
  const ico = (f: string, s: number, extra = "") => `<img src="${IMG}${f}" alt="" style="width:${s}px;height:${s}px;image-rendering:pixelated;${extra}">`;
  /** เวลารีเซ็ตสิทธิ์รายวัน 05:00 เวลาไทย (เหมือน towerDay) */
  const dayResetIn = () => { const SH = 2 * 3_600_000, D = 86_400_000, now = Date.now(); return (Math.floor((now + SH) / D) + 1) * D - SH - now; };
  const hms = (ms: number) => { const t = Math.max(0, Math.floor(ms / 1000)); return [Math.floor(t / 3600), Math.floor((t % 3600) / 60), t % 60].map((n) => String(n).padStart(2, "0")).join(":"); };
  const runsMax = () => info?.runsMax ?? TOWER_DAILY_RUNS;
  const cd = () => `<span data-cd="day">${hms(dayResetIn())}</span>`;
  const bossName = (f: number) => { try { return bossNameOf(f); } catch { return ""; } };
  /** สถานะช่วงชั้นเทียบสถิติสูงสุด: ผ่านบอสแล้ว / ช่วงที่สถิติอยู่ / ยังไม่ถึง */
  const zoneState = (hi: number): "done" | "sel" | "lock" => { const best = info?.best ?? 0; return hi <= best ? "done" : hi - 10 < best + 1 && best + 1 <= hi && best > 0 ? "sel" : "lock"; };
  const POOL_ICON: Record<string, string> = { [TOWER_BOX_MONEY]: "tz-r-beeya.png", mat_enh_a: "tz-r-ing-steel.png", mat_enh_b: "tz-r-ing-bronze.png", charm_luck_cb: "tz-r-luck.png", charm_protect_cb: "tz-r-talisman.png" };
  const POOL_NAME: Record<string, string> = { [TOWER_BOX_MONEY]: "เบี้ย", mat_enh_a: "เหล็กกล้า", mat_enh_b: "เสริมแกร่ง", charm_luck_cb: "ยันต์เพิ่มโชค", charm_protect_cb: "ยันต์กันแตก" };
  const poolName = (it: string) => POOL_NAME[it] ?? ITEMS[it]?.name.replace(/ \(ผูกตัวละคร\)$/, "") ?? it;
  const poolAmt = (e: (typeof TOWER_BOX_POOL)[number]) => (e.item === TOWER_BOX_MONEY ? ` ${fmt(e.min)}–${fmt(e.max)}` : e.min === e.max ? "" : ` x${e.min}–${e.max}`);
  const clearName = ITEMS[TOWER_CLEAR_REWARD.item]?.name.replace(/ \(ผูกตัวละคร\)$/, "") ?? "หินแดง";

  const floorList = (lay: Lay): string => TOWER_ZONES.map((_, i) => {
    const lo = i * 10 + 1, hi = i * 10 + 10, st = zoneState(hi), icon = ico(hi >= TOWER_FLOORS ? "tz-i-boss100.png" : "tz-i-boss.png", lay === "land" ? 20 : 24);
    const end = st === "done" ? tick : st === "sel" ? `<span class="tz-tag">สถิติ ${info?.best ?? 0}</span>` : "";
    if (lay === "land") return `<div class="tz-fl ${st}" style="height:34px;gap:6px;padding:0 6px"><img src="${IMG}${hi >= TOWER_FLOORS ? "tz-i-boss100.png" : "tz-i-boss.png"}" alt="" style="width:20px;height:20px"><span class="nm" style="font-size:12px">${lo}–${hi}</span>${st === "done" ? tick : ""}</div>`;
    const nm = bossName(hi);
    return `<div class="tz-fl ${st}">${icon}<span class="nm">ชั้น ${lo}–${hi}<small>${hi >= TOWER_FLOORS ? "บอสสุดท้าย " : "บอส"}ชั้น ${hi}${nm ? ` ${esc(nm)}` : ""}</small></span>${end}</div>`;
  }).reverse().join("");
  const floorChips = (): string => TOWER_ZONES.map((_, i) => {
    const hi = i * 10 + 10, st = zoneState(hi);
    return `<div class="tz-fc ${st}">${hi}<small>${st === "done" ? "เคลียร์" : st === "sel" ? `สถิติ ${info?.best ?? 0}` : "ยังไม่ถึง"}</small></div>`;
  }).join("");

  const runsBox = (fs: number): string => {
    const runs = info?.runsLeft ?? 0;
    return `<div class="tz-runs"><div style="flex:1;min-width:0"><div class="tz-h" style="display:flex;align-items:center;gap:6px;font-size:${fs}px">${ico("tz-i-ticket.png", 26)}สิทธิ์เข้าวันนี้</div><div class="tz-sub">เข้าได้วันละ ${runsMax()} ครั้ง · ${ico("tz-i-timer.png", 14, "vertical-align:-2px")} รีเซ็ตใน ${cd()}</div></div><b class="n">${runs}<span> / ${runsMax()}</span></b></div>`;
  };
  const reqs = (lay: Lay): string => {
    const me = members().find((m) => m.name === myName()), lv = me?.level ?? 0, runs = info?.runsLeft ?? 0;
    const all = members(), ready = all.filter((m) => m.why === null).length;
    const r = (ok: boolean, t: string, v: string, span = false) => `<div class="tz-rq ${ok ? "ok" : "no"}"${span ? ' style="grid-column:span 2"' : ""}>${ok ? tick : cross}${t}<b>${v}</b></div>`;
    if (lay === "pc") return `<div style="display:flex;flex-direction:column;gap:5px"><div class="tz-h">เงื่อนไขเข้า</div><div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px">${r(lv >= TOWER_MIN_LEVEL, "เลเวล", `${lv}/${TOWER_MIN_LEVEL}+`)}${r(runs > 0, "สิทธิ์", `${runs} / ${runsMax()}`)}${r(ready === all.length, "พร้อม", `${ready} / ${all.length}`)}</div></div>`;
    return `<div style="display:grid;grid-template-columns:1fr 1fr;gap:5px">${r(lv >= TOWER_MIN_LEVEL, "เลเวล", String(lv))}${r(runs > 0, "สิทธิ์วันนี้", `${runs} / ${runsMax()}`)}${r(ready === all.length, "พร้อมครบ", `${ready} / ${all.length}`, true)}</div>`;
  };
  const rewards = (lay: Lay): string => {
    const s = lay === "pc" ? 20 : 18;
    const pool = TOWER_BOX_POOL.filter((e) => ITEMS[e.item] || e.item === TOWER_BOX_MONEY).map((e) => `<span>${ico(POOL_ICON[e.item] ?? "tz-r-chest.png", e.item === TOWER_BOX_MONEY ? s + 4 : s)}${esc(poolName(e.item))}${poolAmt(e)} <small style="opacity:.75">${e.w}%</small></span>`).join("");
    const red = () => `<div class="tz-rw red"${lay === "pc" ? ' style="flex:2.9;height:48px;gap:6px"' : ""}>${ico("tz-r-redstone.png", 30, "width:auto")}<span style="text-align:left">ครบ ${TOWER_FLOORS} ชั้น<br><b style="color:#7a1418;font-size:13px;white-space:nowrap">${esc(clearName)} x${TOWER_CLEAR_REWARD.count} · การันตี</b></span></div>`;
    const marks = Array.from({ length: Math.floor(TOWER_FLOORS / TOWER_FLOOR_REWARD.every) }, (_, i) => (i + 1) * TOWER_FLOOR_REWARD.every);
    return `<div style="display:flex;flex-direction:column;gap:5px"><div class="tz-h" style="display:flex;align-items:center;gap:6px">${ico("tz-r-chest.png", 24)}รางวัลหอคอย</div>
      <div class="tz-box">${ico("tz-r-chest.png", 34)}<div style="min-width:0;font-size:12px;font-weight:700;color:#5a2a14;line-height:1.3"><b style="color:#7a1418;font-size:13px">กล่องสุ่ม · ทุก ${TOWER_BOSS_EVERY} ชั้น (ทุกบอส) · เปิดได้ 1 อย่าง</b><div class="tz-pool">${pool}</div></div></div>
      <div style="font-size:11px;font-weight:700;color:#5a2a14">ทุก ${TOWER_FLOOR_REWARD.every} ชั้น · ยันต์กันแตก${lay === "pc" ? ` · เคลียร์ครบ ${TOWER_FLOORS} ชั้น` : ""}</div>
      <div style="display:flex;gap:5px">${marks.map((f) => `<div class="tz-rw"${lay === "pc" ? "" : ' style="height:38px"'}>${ico("tz-r-talisman.png", 26)}ชั้น ${f} · x${TOWER_FLOOR_REWARD.count}</div>`).join("")}${lay === "pc" ? red() : ""}</div>
      ${lay === "pc" ? "" : `<div style="display:flex">${red()}</div>`}</div>`;
  };
  const tint = (m: { name: string }, idx: number) => TINTS[(m.name.charCodeAt(0) + idx) % TINTS.length];
  const status = (m: TowerMember): string => (m.leader && m.why === null ? `<span class="tz-st ld">หัวหน้า</span>` : m.why === null ? `<span class="tz-st">พร้อม</span>` : `<span class="tz-st wt">${esc(WHY_TEXT[m.why])}</span>`);
  const partyRows = (): string => members().map((m, i) => `<div class="tz-pm${m.why === null ? "" : " bad"}"><div class="tz-av${m.name === myName() ? " me" : ""}" style="background:${tint(m, i)}">${esc(m.name.charAt(0))}</div><div class="nm">${esc(m.name)}<small>${esc(clsName(m.cls))} · Lv.${m.level}</small></div>${status(m)}</div>`).join("")
    + (!solo && members().length < PARTY_MAX ? `<div class="tz-em">+ ชวนเพื่อนเข้าปาร์ตี้ได้จากเมนูปาร์ตี้ (สูงสุด ${PARTY_MAX} คน)</div>` : "");
  const partySlots = (): string => {
    const ms = members(), cells = ms.map((m, i) => `<div class="tz-sl"><div class="tz-av${m.name === myName() ? " me" : ""}" style="background:${tint(m, i)}">${esc(m.name.charAt(0))}</div><div class="n">${esc(m.name)}</div>${status(m)}</div>`);
    if (!solo) for (let i = ms.length; i < PARTY_MAX; i++) cells.push(`<div class="tz-sl"><div class="tz-av" style="border:2px dashed #cdb98a;background:#efe3c3;color:#8a7440;text-shadow:none">+</div><div class="n">ว่าง</div><span class="tz-st em">เชิญ</span></div>`);
    return `<div style="display:grid;grid-template-columns:repeat(${PARTY_MAX},minmax(0,1fr));gap:6px">${cells.join("")}</div>`;
  };
  const soloSeg = (h: number, short = false) => `<div style="display:flex;gap:5px"><button class="tz-seg${solo ? "" : " on"}" data-act="${solo ? "solo" : ""}" style="height:${h}px">${short ? "ปาร์ตี้" : "เล่นเป็นปาร์ตี้"}</button><button class="tz-seg${solo ? " on" : ""}" data-act="${solo ? "" : "solo"}" style="height:${h}px">${short ? "คนเดียว" : "เล่นคนเดียว"}</button></div>`;
  const goBtn = (h: number, fs: number, short = false) => { const es = enterState(); return `<div class="tz-msg">${esc(es.msg)}</div><button class="tz-go" data-act="enter" ${es.disabled ? "disabled" : ""} style="height:${h}px;font-size:${fs}px">${esc(short ? (es.text.startsWith("เข้าหอคอย") ? "เริ่มลงหอคอย" : es.text) : es.text.replace(/^เข้าหอคอย เริ่มชั้น (\d+)$/, "เริ่มลงหอคอย (ชั้น $1)"))}</button>`; };
  const shell = (w: number, h: number, pad: number, bw: number, topH: number, title: string, ribStyle: string, chips: string, act: string, body: string) =>
    `<div class="tz-root" style="width:${w}px;height:${h}px;padding:${pad}px"><div class="tz-fr" aria-hidden="true" style="border-width:${bw}px"></div>
  <div class="tz-top" style="height:${topH}px"><div class="tz-rib" style="${ribStyle}">${title}</div><div style="flex:1"></div>${chips}<button class="tz-x" data-act="${act}" aria-label="ปิด"></button></div>${body}</div>`;

  const lobbyPC = (): string => shell(1100, 720, 46, 50, 58, `หอคอย ${TOWER_FLOORS} ชั้น`, "width:230px;height:44px;font-size:22px",
    `<div class="tz-chip">สิทธิ์วันนี้ ${info?.runsLeft ?? 0}/${runsMax()}</div>`, "close",
    `<div style="flex:1;min-height:0;display:grid;grid-template-columns:232px minmax(0,1fr) 280px;grid-template-rows:minmax(0,1fr);gap:12px;padding:12px 14px 14px">
  <div class="tz-pn tz-kr"><div style="display:flex;align-items:baseline;justify-content:space-between"><div class="tz-h">หอคอย ${TOWER_FLOORS} ชั้น</div><div class="tz-sub">สถิติสูงสุด ชั้น ${info?.best ?? 0}</div></div>
    <div style="flex:1;min-height:0;display:flex;flex-direction:column;gap:4px">${floorList("pc")}</div><div class="tz-note">มีบอสทุกๆ ${TOWER_BOSS_EVERY} ชั้น</div></div>
  <div class="tz-pn tz-kr tz-scr" style="gap:10px">
    <div class="tz-hero" style="flex:none;height:110px">${ico("tz-i-tower.png", 120, "height:86%;width:auto")}<span class="tz-pill" style="position:absolute;left:8px;top:8px">เริ่มที่ชั้น ${startFloor()}</span><span style="position:absolute;right:8px;bottom:8px;font-size:12px;font-weight:800;padding:3px 9px;border-radius:8px;background:#4a0b0e;color:#ffe9a8;border:1px solid #e2b34a">บอสแรก ชั้น ${TOWER_BOSS_EVERY}</span></div>
    <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap"><div style="font-size:19px;font-weight:800;color:#3a1f14">ไต่ตั้งแต่ชั้น ${startFloor()} ต่อเนื่อง</div><span class="tz-pill">บอสทุก ${TOWER_BOSS_EVERY} ชั้น</span><span class="tz-pill">ไม่มีหยุดเลือกชั้น</span></div>
    ${runsBox(15)}
    ${reqs("pc")}${rewards("pc")}
    <div class="tz-warn">เมื่อกดเริ่มแล้ว สิทธิ์วันนี้จะถูกใช้ทันที ออกกลางทางไม่คืนสิทธิ์</div></div>
  <div class="tz-pn tz-kr"><div style="display:flex;align-items:baseline;justify-content:space-between"><div class="tz-h">ปาร์ตี้ ${members().length} / ${PARTY_MAX}</div><div class="tz-sub">ไต่คนเดียวได้</div></div>
    ${soloSeg(38)}
    <div class="tz-scr" style="flex:1;min-height:0;display:flex;flex-direction:column;gap:5px">${partyRows()}</div>
    <button class="tz-sc" data-act="rank" style="width:100%">อันดับเคลียร์เร็วสุด (รายสัปดาห์)</button>
    <div class="tz-note">หัวหน้าปาร์ตี้เป็นคนกดเริ่ม · ทุกคนต้องพร้อมและอยู่แมพเดียวกัน</div>
    ${goBtn(46, 17)}</div></div>`);

  const lobbyMobile = (): string => shell(390, 844, 26, 30, 54, `หอคอย ${TOWER_FLOORS} ชั้น`, "position:static;transform:none;flex:1;min-width:0;max-width:150px;height:34px;font-size:14px",
    `<div class="tz-chip">สิทธิ์ ${info?.runsLeft ?? 0}/${runsMax()}</div>`, "close",
    `<div style="flex:none;padding:6px 12px 0;display:flex;flex-direction:column;gap:2px"><div style="text-align:right;font-size:12px;font-weight:700;color:#ffe9a8">สถิติสูงสุด ชั้น ${info?.best ?? 0}</div><div class="tz-hs" style="display:flex;gap:6px;padding:3px 2px 6px">${floorChips()}</div></div>
  <div class="tz-pn tz-kr tz-scr" style="margin:0 12px;flex:1 1 auto;min-height:0;gap:6px;padding:8px">
    <div style="display:flex;align-items:center;gap:10px"><div class="tz-hero" style="flex:none;width:80px;height:50px">${ico("tz-i-tower.png", 46, "height:90%;width:auto")}</div><div style="min-width:0"><div style="font-size:17px;font-weight:800;color:#3a1f14">ไต่ตั้งแต่ชั้น ${startFloor()} ต่อเนื่อง</div><div style="display:flex;gap:5px;flex-wrap:wrap;margin-top:3px"><span class="tz-pill" style="font-size:11px">บอสทุก ${TOWER_BOSS_EVERY} ชั้น</span><span class="tz-pill" style="font-size:11px">วันละ ${runsMax()} ครั้ง</span></div></div></div>
    ${runsBox(14)}${reqs("mob")}${rewards("mob")}</div>
  <div class="tz-pn tz-kr" style="margin:8px 12px 0;flex:none;gap:7px;padding:10px">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:6px"><div class="tz-h">ปาร์ตี้ ${members().length} / ${PARTY_MAX}</div><div style="width:180px">${soloSeg(32, true)}</div></div>
    ${partySlots()}
    <div class="tz-note" style="font-size:11px">กดเริ่มแล้วสิทธิ์วันนี้ถูกใช้ทันที ออกกลางทางไม่คืนสิทธิ์</div></div>
  <div style="flex:none;margin:4px 12px 12px"><div style="display:grid;grid-template-columns:104px 1fr;gap:8px;align-items:end"><button class="tz-sc" data-act="rank" style="height:46px;font-size:14px">อันดับ</button><div>${goBtn(46, 17, true)}</div></div></div>`);

  const lobbyLand = (): string => shell(844, 390, 20, 24, 44, `หอคอย ${TOWER_FLOORS} ชั้น`, "width:170px;height:36px;font-size:14px",
    `<div class="tz-chip">สิทธิ์ ${info?.runsLeft ?? 0}/${runsMax()}</div>`, "close",
    `<div style="flex:1;min-height:0;display:grid;grid-template-columns:150px minmax(0,1fr) 230px;grid-template-rows:minmax(0,1fr);gap:8px;padding:8px 10px 10px">
  <div class="tz-pn tz-kr" style="min-height:0;padding:8px"><div class="tz-h" style="font-size:13px">หอคอย <span style="font-weight:600;color:#5a2a14;font-size:11px">สถิติ ${info?.best ?? 0}</span></div><div class="tz-scr" style="flex:1;min-height:0;display:flex;flex-direction:column;gap:4px">${floorList("land")}</div></div>
  <div class="tz-pn tz-kr tz-scr" style="gap:5px;min-height:0;padding:8px">
    <div style="display:flex;align-items:center;gap:10px"><div class="tz-hero" style="flex:none;width:64px;height:40px">${ico("tz-i-tower.png", 36, "height:90%;width:auto")}</div><div style="min-width:0"><div style="font-size:16px;font-weight:800;color:#3a1f14">ไต่ตั้งแต่ชั้น ${startFloor()} ต่อเนื่อง</div><div style="display:flex;gap:5px;margin-top:2px"><span class="tz-pill" style="font-size:11px">บอสทุก ${TOWER_BOSS_EVERY} ชั้น</span><span class="tz-pill" style="font-size:11px">วันละ ${runsMax()} ครั้ง</span></div></div></div>
    ${runsBox(13)}${reqs("land")}${rewards("land")}</div>
  <div class="tz-pn tz-kr" style="min-height:0;padding:8px;gap:6px"><div style="display:flex;align-items:center;justify-content:space-between"><div class="tz-h" style="font-size:13px">ปาร์ตี้ ${members().length} / ${PARTY_MAX}</div></div>
    ${soloSeg(30)}${partySlots()}<div style="flex:1"></div>
    <button class="tz-sc" data-act="rank" style="height:34px;font-size:12px;border-width:0 18px;border-image-width:0 18px;width:100%">อันดับเคลียร์เร็วสุด</button>
    ${goBtn(42, 15, true)}</div></div>`);

  // ---------- ตารางดาเมจในปาร์ตี้ (ใครทำดาเมจมากสุด) ----------
  const dmgRows = (list: TowerDmgRow[], compact = false): string => {
    const top = list[0]?.dmg || 1;
    return list.map((r, i) => `<div style="display:flex;align-items:center;gap:8px;${compact ? "height:22px" : "height:34px"}"><span style="flex:none;width:22px;text-align:center;font-weight:700;color:${i === 0 ? "#e8c36a" : "#c9b78a"}">${i + 1}</span><span style="flex:none;width:${compact ? 96 : 120}px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:700;font-size:${compact ? 12.5 : 14.5}px">${esc(r.name)}${i === 0 && list.length > 1 ? `<span style="margin-left:6px;padding:0 6px;border-radius:8px;background:#f7e3a8;color:#7a1515;font-size:${compact ? 10.5 : 11.5}px">สูงสุด</span>` : ""}</span><span style="flex:1;height:${compact ? 6 : 10}px;border-radius:5px;background:rgba(0,0,0,.18);overflow:hidden"><span style="display:block;height:100%;width:${Math.max(3, Math.round((r.dmg / top) * 100))}%;background:${i === 0 ? "linear-gradient(180deg,#e8c36a,#c9893a)" : "linear-gradient(180deg,#d9564a,#a8201f)"}"></span></span><span style="flex:none;min-width:${compact ? 52 : 70}px;text-align:right;font-weight:700;font-size:${compact ? 12 : 14}px">${fmt(r.dmg)}</span></div>`).join("");
  };

  // ---------- อันดับเคลียร์เร็วสุด (แพ็ก: Rank = PC 1100×720 · RankM = มือถือ 390×844 · แนวนอนใช้ 844×390 ไม่มีแท่นอันดับ) ----------
  // ข้อมูลจริง: อันดับรายสัปดาห์ เรียงชั้นมากสุดก่อน ชั้นเท่ากันใครเร็วกว่าชนะ (ไม่มีแท็บกิลด์/เพื่อน และจำนวนคนในทีม — server ไม่มีข้อมูลนี้)
  const tm = (ms?: number) => { if (ms === undefined) return "–"; const t = Math.floor(ms / 1000), h = Math.floor(t / 3600), mm = String(Math.floor((t % 3600) / 60)).padStart(2, "0"), ss = String(t % 60).padStart(2, "0"); return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`; };   // เวลาตั้งแต่เข้าชั้น 1
  const weekLeft = () => { const left = rank?.resetAt ? Math.max(0, rank.resetAt - Date.now()) : 0; return left ? `รีเซ็ตในอีก ${Math.floor(left / 86_400_000)} วัน ${Math.floor((left % 86_400_000) / 3_600_000)} ชม.` : "รีเซ็ตทุกวันจันทร์ 05:00"; };
  type RRow = Rank["list"][number];
  const rav = (r: RRow) => `<span class="tz-av" style="background:${tint(r, r.rank)}">${esc(r.name.charAt(0))}</span>`;
  const pod = (r: RRow | undefined, n: 1 | 2 | 3) => (r ? `<div class="tz-pod${n === 1 ? " p1" : ""}"><img class="bd md" src="/ui/rank/medal-${n}.png" alt="${n}">${rav(r)}<div class="n">${esc(r.name)}</div><div class="g">${esc(clsName(r.cls))} · Lv.${r.level}</div><div class="t">${tm(r.ms)}</div><span class="tz-pt">ชั้น ${r.best}</span></div>` : `<div class="tz-pod${n === 1 ? " p1" : ""}" style="opacity:.55"><img class="bd md" src="/ui/rank/medal-${n}.png" alt="${n}"><span class="tz-av" style="background:#c9b27a">?</span><div class="n">ว่าง</div></div>`);
  const medalNo = (n: number) => (n <= 10 ? `<img class="no md" src="/ui/rank/medal-${n}.png" alt="${n}">` : `<span class="no">${n}</span>`);   // เหรียญอันดับ 1–10
  const rkRow = (r: RRow) => `<div class="tz-rk${r.name === myName() ? " me" : ""}">${medalNo(r.rank)}${rav(r)}<span class="nm">${esc(r.name)}<small>${esc(clsName(r.cls))} · Lv.${r.level}</small></span><span class="tz-pt">ชั้น ${r.best}</span><span class="tm">${tm(r.ms)}</span></div>`;
  const meRow = (): string => {
    const me = rank?.me;
    if (!me) return `<div class="tz-rk me"><span class="no">–</span><span class="nm">${esc(myName())}<small>ยังไม่ติดอันดับสัปดาห์นี้</small></span></div>`;
    const inList = rank?.list.some((r) => r.name === myName()), mine = rank?.list.find((r) => r.name === myName());
    return inList && mine ? rkRow(mine) : `<div class="tz-rk me">${medalNo(me.rank)}<span class="nm">${esc(myName())}</span><span class="tz-pt">ชั้น ${me.best}</span><span class="tm">${tm(me.ms)}</span></div>`;
  };
  const gapToTop = (): string => {
    const me = rank?.me, top = rank?.list[0];
    if (!me || !top) return "–";
    if (me.rank === 1) return "อันดับ 1";
    if (me.best < top.best) return `−${top.best - me.best} ชั้น`;
    return me.ms !== undefined && top.ms !== undefined ? `+${tm(Math.max(0, me.ms - top.ms))}` : "–";
  };
  const myStats = (): string => {
    const me = rank?.me, top = rank?.list[0];
    const pct = me && top ? Math.max(4, Math.min(100, Math.round((me.best / Math.max(1, top.best)) * 100))) : 0;
    return `<div class="tz-pn tz-kr" style="gap:5px;flex:none"><div class="tz-h">สถิติของฉัน (สัปดาห์นี้)</div>
      <div class="tz-stat">อันดับตอนนี้<b>${me ? me.rank : "–"}</b></div><div class="tz-stat">ชั้นที่ไปถึง<b>${me ? me.best : "–"}</b></div><div class="tz-stat">เวลา<b>${me ? tm(me.ms) : "–"}</b></div><div class="tz-stat">ห่างจากอันดับ 1<b style="color:#b3201f">${gapToTop()}</b></div>
      <div style="height:8px;border-radius:4px;background:#e4d6b0;border:1px solid #c9b27a;overflow:hidden"><div style="width:${pct}%;height:100%;background:linear-gradient(90deg,#e2b34a,#b3201f)"></div></div></div>`;
  };
  const skinPanel = (compact: boolean): string => compact
    ? `<div class="tz-pn tz-kr" style="flex:none;border-color:#c98a2a;gap:6px"><div style="display:flex;justify-content:space-between;align-items:baseline"><div class="tz-h" style="font-size:13px">รางวัลอันดับ 1 ประจำสัปดาห์</div><div class="tz-sub" style="font-size:11px">${weekLeft()}</div></div>
      <div style="display:flex;gap:10px;align-items:center"><div class="tz-skin" style="flex:none;width:112px;height:66px">${SKIN_IMG}</div><div style="min-width:0;flex:1"><div style="font-size:15px;font-weight:800;color:#3a1f14;line-height:1.15">สกินอัสนีบาตจ้าวหอคอย</div><div class="tz-sub" style="font-size:11px;margin-top:2px">สายฟ้าไต่อาวุธ + คริฟ้าผ่า 3 สาย + เลขดาเมจชุดอัสนี · อันดับ 1 ที่ไต่ครบ ${TOWER_FLOORS} ชั้น ได้รับตอนจบสัปดาห์</div><button class="tz-sc" data-act="tryskin" style="height:30px;font-size:13px;margin-top:4px;width:110px;border-width:0 14px;border-image-width:0 14px">ลองใส่</button></div></div></div>`
    : `<div class="tz-pn tz-kr" style="gap:6px;border-color:#c98a2a;flex:none"><div class="tz-h">รางวัลอันดับ 1 ประจำสัปดาห์</div>
      <div class="tz-skin" style="height:92px">${SKIN_IMG}<span>สกินคอสตูม</span></div>
      <div style="font-size:16px;font-weight:800;color:#3a1f14;line-height:1.15">สกินอัสนีบาตจ้าวหอคอย<small style="display:block;font-size:11px;font-weight:600;color:#5a2a14;margin-top:2px">สายฟ้าไต่อาวุธ + คริฟ้าผ่า 3 สาย + เลขดาเมจชุดอัสนี</small></div>
      <button class="tz-sc" data-act="tryskin" style="height:38px;font-size:15px;width:100%">ลองใส่</button>
      <div class="tz-sub" style="font-size:11px;text-align:center">ลองดูก่อนได้ · ได้รับทางจดหมายตอนจบสัปดาห์ ถ้าอยู่อันดับ 1 และไต่ครบ ${TOWER_FLOORS} ชั้น</div></div>`;
  const otherRewards = (): string => `<div class="tz-pn tz-kr tz-scr" style="flex:1;min-height:0;gap:5px"><div style="display:flex;justify-content:space-between;align-items:baseline"><div class="tz-h">รางวัลอันดับ (ทุกคน)</div><div class="tz-sub">${weekLeft()}</div></div>
    ${RANK_REWARDS.map((t, i) => `<div class="tz-rw2"><span class="bd2${i < 3 ? ` tz-b${i + 1}` : ""}">${t.from}</span>${esc(rewardRangeText(t))}<b>${fmt(t.money)} เบี้ย${t.item && ITEMS[t.item] ? `<br>${esc(ITEMS[t.item].name)} x${t.qty}` : ""}</b></div>`).join("")}</div>`;
  const rankBody = (lay: Lay): string => {
    const list = rank?.list ?? [], empty = !rank ? "กำลังโหลด…" : list.length ? "" : "ยังไม่มีใครติดอันดับสัปดาห์นี้";
    const head = lay === "mob" ? `<div class="tz-h" style="font-size:14px;flex:none">อันดับสัปดาห์นี้ <span class="tz-sub" style="font-size:11px">· ชั้นมากสุด เท่ากันใครเร็วกว่าชนะ</span></div>`
      : `<div style="display:flex;justify-content:space-between;align-items:baseline;flex:none"><div class="tz-h">ชั้นมากสุด · เท่ากันใครเร็วกว่าชนะ</div><div class="tz-sub">สัปดาห์นี้ · ${weekLeft()}</div></div>`;
    const msg = empty ? `<div style="padding:30px 0;text-align:center;font-weight:700;color:#7a5c3e">${empty}</div>` : "";
    if (lay === "land") return `${head}${msg}<div class="tz-scr" style="flex:1;min-height:0;display:flex;flex-direction:column;gap:3px">${list.map(rkRow).join("")}</div>${meRow()}`;
    const podium = list.length ? `<div class="tz-tp">${pod(list[1], 2)}${pod(list[0], 1)}${pod(list[2], 3)}</div>` : "";
    return `${head}${msg}${podium}<div class="tz-scr" style="flex:1;min-height:0;display:flex;flex-direction:column;gap:3px">${list.slice(3).map(rkRow).join("")}</div>${meRow()}`;
  };
  const rankView = (lay: Lay): string => {
    if (lay === "mob") return shell(390, 844, 26, 30, 58, "อันดับเคลียร์เร็วสุด", "width:210px;height:44px;font-size:18px", "", "back",
      `<div style="flex:1;min-height:0;display:flex;flex-direction:column;gap:10px;padding:10px 8px 10px"><div class="tz-pn tz-kr" style="gap:8px;flex:1;min-height:0">${rankBody(lay)}</div>${skinPanel(true)}</div>`);
    if (lay === "land") return shell(844, 390, 20, 24, 44, "อันดับเคลียร์เร็วสุด", "width:200px;height:36px;font-size:15px", "", "back",
      `<div style="flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) 300px;grid-template-rows:minmax(0,1fr);gap:8px;padding:8px 10px 10px"><div class="tz-pn tz-kr" style="gap:6px;min-height:0;padding:8px">${rankBody(lay)}</div><div class="tz-scr" style="min-height:0;display:flex;flex-direction:column;gap:8px">${skinPanel(true)}${myStats()}</div></div>`);
    return shell(1100, 720, 46, 50, 58, "อันดับเคลียร์เร็วสุด", "width:260px;height:44px;font-size:22px", "", "back",
      `<div style="flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1fr) 300px;grid-template-rows:minmax(0,1fr);gap:12px;padding:12px 14px 14px"><div class="tz-pn tz-kr" style="gap:8px;min-height:0">${rankBody(lay)}</div><div style="min-width:0;min-height:0;display:flex;flex-direction:column;gap:10px">${myStats()}${skinPanel(false)}${otherRewards()}</div></div>`);
  };

  // ---------- สรุปจบรอบ (Result.dc.html) ----------
  const boxCard = (f: number) => `<div class="card">${BOX(f >= 100 ? "#a8201f" : "#c98a3e")}<div><div class="lab">ชั้น ${f}</div><div class="val" style="font-size:16px;white-space:nowrap">${chestOf(f).name}</div></div></div>`;
  const resultView = (): string => {
    const e = end!, win = e.result === "win";
    const title = win ? "พิชิตหอคอยร้อยชั้น" : "จบรอบ · ทั้งปาร์ตี้ล้ม";
    const sub = win ? "ปราบเจ้าหอคอยร้อยชั้นได้แล้ว" : "ไปได้ไกลที่สุดถึง";
    let body = "";
    if (win) {
      const top = chestOf(TOWER_FLOORS);
      body = `<div style="font-size:14px;font-weight:700;color:#7a5c3e">กล่องรอบนี้ (ชั้น ${TOWER_FLOORS - 9}–${TOWER_FLOORS})</div>
        <div style="margin-top:8px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px">${e.boxes.slice(-2).map(boxCard).join("")}</div>
        <div style="margin-top:12px;font-size:14px;font-weight:700;color:#7a5c3e">ของในกล่องยอดหอคอย</div>
        <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap">${chestRows(top).map((w) => `<div class="card" style="height:52px">${w.img}<div><div class="lab">${esc(w.name)}</div><div class="val" style="font-size:16px">${w.amount}</div></div></div>`).join("")}</div>
        <div style="margin-top:14px;text-align:center;font-size:14.5px;font-weight:700;color:#7a1515">ผู้เล่นทุกคนในปาร์ตี้จะถูกส่งกลับเมือง</div>`;
    } else {
      const [lo, hi] = unclearedRange(e.floor);
      const note = e.boxes.includes(e.floor) ? "" : ` (ชั้น ${lo}–${hi} ยังไม่ผ่านบอส)`;
      const shown = e.boxes.slice(-3);
      body = `<div style="font-size:14px;font-weight:700;color:#7a5c3e">กล่องบอสที่ได้รับ${note}</div>
        <div style="margin-top:8px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px">${shown.map(boxCard).join("")}<div style="display:flex;align-items:center;justify-content:center;height:56px;box-sizing:border-box;border:2px dashed #c9a96a;border-radius:6px;background:#f7ecd2;font-size:13.5px;font-weight:700;color:#7a5c3e">${e.boxes.length ? `รวม ${e.boxes.length} กล่อง` : "ยังไม่ได้กล่องบอส"}</div></div>
        <div style="margin-top:14px;padding:12px 16px;background:#efe0bd;border:1px solid #d6bd85;border-radius:6px;display:flex;align-items:center;justify-content:space-between;gap:10px"><div style="font-size:15px;font-weight:600;color:#4a2f1c">รอบหน้า</div><div style="font-size:16px;font-weight:700;color:#7a1515">รอบหน้าเริ่มชั้น ${e.start}</div></div>
        <div style="margin-top:8px;text-align:center;font-size:14px;font-weight:600;color:#7a5c3e">รอบของคุณวันนี้เหลือ ${e.runsLeft}/${e.runsMax}</div>`;
    }
    return `<div class="frame" style="width:500px;height:680px">
  <div class="pat inner">
    <div class="bar" style="height:60px;justify-content:center"><div style="font-family:'Pridi',serif;font-weight:600;font-size:24px;color:#f7e3a8">${title}</div></div>
    <div class="rays c" style="flex:none;height:120px;display:flex;flex-direction:column;align-items:center;justify-content:center;border-bottom:3px solid #d4a24a"><div style="font-size:14px;font-weight:700;color:#7a5c3e;margin-bottom:8px">${sub}</div><div style="font-family:'Pridi',serif;font-weight:600;font-size:54px;line-height:62px;color:#7a1515">ชั้น ${win ? TOWER_FLOORS : e.floor}</div></div>
    <div class="sl" style="flex:1;min-height:0;overflow-y:auto;padding:14px 22px 0">${body}${e.dmg.length ? `<div style="margin-top:14px;padding:10px 14px;background:#efe0bd;border:1px solid #d6bd85;border-radius:6px;color:#4a2f1c"><div style="font-size:14px;font-weight:700;color:#7a5c3e;margin-bottom:6px">ดาเมจในปาร์ตี้ ${e.dmg.length > 1 ? "(ใครทำมากสุด)" : ""}</div>${dmgRows(e.dmg)}</div>` : ""}<div style="height:12px"></div></div>
    <div style="flex:none;padding:12px 20px 16px;background:#efe0bd;border-top:3px solid #d4a24a"><button class="pill" data-act="leave" style="width:100%;height:52px;border-radius:26px">กลับเมือง</button></div>
  </div>
</div>`;
  };

  // ---------- ลองใส่สกินรางวัล (ตัวอย่างเดียวกับร้านทอง ui/wingPreview.ts · ดีไซน์ Rank.dc.html ปุ่ม "ลองใส่") ----------
  let wp: WingPreview | null = null, tryEl: HTMLElement | null = null;
  const trySkin = () => {
    // ลองใส่ไม่ได้: แจ้งในหน้าต่างนี้เลย (toast อยู่ใต้หน้าต่างหอคอย ผู้เล่นไม่เห็น = "กดลองใส่ไม่ได้" · ผู้ใช้แจ้ง 2026-11-02)
    const say = (t: string) => {
      tryEl?.remove();
      tryEl = document.createElement("div"); tryEl.className = "tz-try"; tryEl.dataset.act = "tryclose";
      tryEl.innerHTML = `<div class="tz-try-box"><div class="tz-h" style="text-align:center">ลองใส่ · สกินอัสนีบาตจ้าวหอคอย</div><div class="tz-sub" style="text-align:center;padding:14px 6px">${t}</div><button class="tz-sc" data-act="tryclose" style="height:38px;width:100%">ปิด</button></div>`;
      win.appendChild(tryEl);
    };
    if (!deps.charFrame) { say("ลองใส่ได้เมื่ออยู่ในเกม"); return; }
    wp ??= new WingPreview(deps.charFrame);
    const c = { type: "wskin", kind: "tw_thunder" } as const;
    if (!wp.ready(c)) { say("ต้องเลือกอาชีพและถืออาวุธอยู่ก่อน ถึงจะลองใส่สกินอาวุธได้"); return; }
    wp.setCostume(c);
    tryEl?.remove();
    tryEl = document.createElement("div"); tryEl.className = "tz-try"; tryEl.dataset.act = "tryclose";
    tryEl.innerHTML = `<div class="tz-try-box" data-stop="1"><div class="tz-h" style="text-align:center">ลองใส่ · สกินอัสนีบาตจ้าวหอคอย</div><div class="tz-try-wp"></div><div class="tz-sub" style="text-align:center;font-size:12px">ลากซ้าย-ขวาเพื่อหมุน · ตัวอย่างบนตัวละครของคุณ</div><button class="tz-sc" data-act="tryclose" style="height:40px;width:100%">ปิด</button></div>`;
    tryEl.querySelector(".tz-try-box")!.addEventListener("click", (e) => { if (!(e.target as HTMLElement).closest('[data-act="tryclose"]')) e.stopPropagation(); });
    win.appendChild(tryEl);
    wp.mount(tryEl.querySelector<HTMLElement>(".tz-try-wp")!);
  };
  // ---------- วาด/ปิด ----------
  const paint = () => {
    if (!win.classList.contains("on")) return;
    if (view === "result" && end) { stage.innerHTML = resultView(); fit(500, 680); return; }
    const lay = layout(), [w, h] = lay === "mob" ? [390, 844] : lay === "land" ? [844, 390] : [1100, 720];
    stage.innerHTML = view === "rank" ? rankView(lay) : lay === "mob" ? lobbyMobile() : lay === "land" ? lobbyLand() : lobbyPC();
    fit(w, h);
  };
  let cdTimer = 0;   // นับถอยหลังรีเซ็ตสิทธิ์รายวัน (data-cd) เดินทุกวินาทีโดยไม่วาดใหม่ทั้งหน้า
  const close = () => { tryEl?.remove(); win.classList.remove("on"); view = null; clearInterval(poll); poll = 0; clearInterval(cdTimer); cdTimer = 0; };
  win.addEventListener("pointerdown", (e) => { if (e.target === win && (view === "lobby" || view === "rank")) close(); });
  addEventListener("keydown", (e) => {   // Esc: ปิดหน้าลองสกินก่อน แล้วค่อยปิดหน้าต่าง (เหมือนแตะนอกกรอบ · เดิมไม่มี · ตรวจบั๊ก 2026-11-15)
    if (e.key !== "Escape" || !win.classList.contains("on")) return;
    if (tryEl?.isConnected) tryEl.remove(); else if (view === "lobby" || view === "rank") close();
  });
  win.addEventListener("click", (e) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-act]");
    if (!el) return;
    const act = el.dataset.act;
    if (act === "close") close();
    else if (act === "rank") { view = "rank"; deps.send({ t: "tower_rank" }); paint(); }
    else if (act === "tryskin") trySkin();
    else if (act === "tryclose") tryEl?.remove();
    else if (act === "back") { view = "lobby"; paint(); }
    else if (act === "solo") { solo = !solo; enterMsg = ""; paint(); }
    else if (act === "zone") { zone = Number(el.dataset.i); paint(); }
    else if (act === "enter") {
      if (enterState().disabled) return;
      sentAt = Date.now(); enterMsg = "กำลังเข้าหอคอย…"; paint();
      deps.send({ t: "tower_enter", ...(solo ? { solo: true } : {}) });
      setTimeout(() => { enterMsg = ""; if (view === "lobby") { paint(); deps.send({ t: "tower_info" }); } }, 2600);   // ไม่ได้วาป = server แจ้ง notice เหตุผลแล้ว · ปลดปุ่มกลับ
    } else if (act === "leave") { deps.send({ t: "tower_leave" }); close(); end = null; }
  });
  window.addEventListener("resize", () => paint());

  // ---------- แถบในหอ (Hud.dc.html) ----------
  let hudState: State | null = null, hudUntil = 0, hudTimer = 0;
  const paintHud = () => {
    const s = hudState;
    if (!s) { hud.classList.remove("on"); return; }
    hud.classList.add("on");
    const left = Math.max(0, Math.ceil((hudUntil - Date.now()) / 1000));
    const fl = `<span class="fl">ชั้น ${s.floor}<small> / ${TOWER_FLOORS}</small></span><span class="sep"></span>`;
    const killed = s.total ? Math.round(((s.total - s.left) / s.total) * 100) : 0;
    const count = `<span style="font-size:15px;font-weight:600">มอนสเตอร์เหลือ <b style="font-size:18px">${s.left}</b>/${s.total}</span>`;
    if (s.phase === "done") hud.innerHTML = `<div class="top">${fl}<span style="font-size:15px;font-weight:700;color:#f7e3a8">เคลียร์ครบ ${TOWER_FLOORS} ชั้นแล้ว</span></div>`;
    else if (s.phase === "clear") hud.innerHTML = `<div class="top">${fl}<span style="font-size:15px;font-weight:600;color:#f7e3a8">เคลียร์ชั้นแล้ว</span></div><div class="msg">ขึ้นชั้นถัดไปใน</div><div class="circle" style="margin-top:4px">${left}</div>`;
    else if (s.phase === "wipe") hud.innerHTML = `<div class="top">${fl}${count}</div><div class="msg">ทั้งปาร์ตี้ล้มแล้ว รอบจะจบใน</div><div class="circle dark" style="margin-top:4px">${left}</div>`;
    else if (s.boss) {
      const hp = s.bossHp ?? 100;
      hud.innerHTML = `<div class="top boss">${fl}<span style="font-size:15px;font-weight:700">บอสประจำชั้น</span></div>
        <div style="margin-top:8px;width:300px"><div style="display:flex;justify-content:space-between;font-size:14px;font-weight:700;color:#fff0c8;text-shadow:0 1px 0 #1e0a05"><span>${esc(s.bossName ?? "")}</span><span>${hp}%</span></div>
        <div style="margin-top:4px;height:16px;box-sizing:border-box;background:rgba(30,10,5,.82);border:2px solid #e8c36a;border-radius:8px;overflow:hidden"><div style="width:${hp}%;height:100%;background:linear-gradient(180deg,#d9564a,#a8201f)"></div></div>
        <div style="margin-top:8px;display:flex;align-items:center;justify-content:center;gap:6px;font-size:13px;font-weight:600;color:#f7e3a8;text-shadow:0 1px 0 #1e0a05">${BOX("#c98a3e", "#1e0a05", 20)}ชนะแล้วได้กล่องบอส</div></div>`;
    } else hud.innerHTML = `<div class="top">${fl}${count}</div><div style="margin-top:8px;width:200px;height:8px;box-sizing:border-box;background:rgba(30,10,5,.82);border:1px solid #e8c36a;border-radius:4px;overflow:hidden"><div style="width:${killed}%;height:100%;background:linear-gradient(180deg,#e8c36a,#c9893a)"></div></div>`;
    // ตารางดาเมจปาร์ตี้ (เฉพาะเล่นหลายคน): 4 อันดับแรก
    if (dmg.length > 1 && s.phase !== "done") hud.insertAdjacentHTML("beforeend", `<div style="margin-top:8px;width:260px;box-sizing:border-box;padding:6px 10px;border-radius:10px;background:rgba(30,10,5,.78);border:1px solid #e8c36a;color:#fff0c8"><div style="font-size:11.5px;font-weight:700;color:#e8c36a;margin-bottom:2px">ดาเมจปาร์ตี้</div>${dmgRows(dmg.slice(0, 4), true)}</div>`);
  };

  return {
    open() {
      if (!win.classList.contains("on")) { end = null; view = "lobby"; win.classList.add("on"); zone = null; enterMsg = ""; }
      deps.send({ t: "tower_info" });
      clearInterval(poll); poll = window.setInterval(() => { if (view === "lobby") deps.send({ t: "tower_info" }); }, 3000);
      clearInterval(cdTimer); cdTimer = window.setInterval(() => { for (const el of Array.from(stage.querySelectorAll<HTMLElement>("[data-cd]"))) el.textContent = hms(dayResetIn()); }, 1000);   // ปาร์ตี้เปลี่ยน/เลเวลอัป ระหว่างเปิดหน้าต่างอยู่
      paint();
    },
    /** ข่าวสกินอัสนีบาต (announce_1127 ปุ่ม "ไปหอคอย"): เปิดหน้าหอคอยที่หน้าอันดับ (มีการ์ดรางวัลอันดับ 1 + ปุ่มลองใส่) */
    showRewards() { view = "rank"; deps.send({ t: "tower_rank" }); paint(); },
    handleInfo(m: Info) { info = m; if (view === "lobby") paint(); },
    /** อยู่ในหอคอย: ข้อความ tower มาทุกครั้งที่ชั้น/มอน/ช่วงเปลี่ยน (ออกจากหอ = ไม่ได้รับ → hideHud) */
    handleState(m: State) {
      if (view === "lobby" && win.classList.contains("on")) { win.classList.remove("on"); clearInterval(poll); poll = 0; }   // เข้าหอคอยแล้ว (มีสถานะชั้นมา): ปิดหน้าต่างล็อบบี้ให้เห็นห้องสู้ (เดิมค้างบังจอ)
      hudState = m; hudUntil = Date.now() + (m.secs ?? 0) * 1000;
      paintHud();
      clearInterval(hudTimer);
      if (m.phase === "clear" || m.phase === "wipe") hudTimer = window.setInterval(paintHud, 250);
    },
    handleRank(m: Rank) { rank = m; if (view === "rank") paint(); },
    handleDmg(list: TowerDmgRow[]) { dmg = list; paintHud(); },
    handleEnd(m: End) { end = m; view = "result"; win.classList.add("on"); clearInterval(poll); poll = 0; paint(); },
    hideHud() { hudState = null; dmg = []; clearInterval(hudTimer); paintHud(); },
    close,
  };
}
