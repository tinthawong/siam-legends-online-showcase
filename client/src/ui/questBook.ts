// สมุดเควสต์ (หน้าต่างเควสใหม่ ตามต้นแบบ siam_quest_book.html 2026-10-19: PC + มือถือแนวตั้ง/แนวนอน ด้วย media query ชุดเดียวกับต้นแบบ)
// แทนลิ้นชักเควสเดิมใน #quest-panel และตัวย่อ #quest-mini · ข้อมูล/คำสั่งเดิมทั้งหมดผ่าน QuestUiDeps (server ตัดสินทุกอย่าง)
// ตรรกะสถานะ/หมวด/ติดตามอยู่ questBookModel.ts · ตอนของเควสหลัก = shared/questChapters.ts · ชาเลนจ์รายวัน = shared/dailyQuest.ts
// CSS ยกจากต้นแบบ ขอบเขตใต้ #quest-panel.qk-ov และทุกคลาสขึ้นต้น qk- (กันชนคลาสกลางของ index.html เช่น .btn .row)
import { CBT_LEVEL_EVENT_ENABLED, CBT_LEVEL_REWARDS, cbtRewardOf, type CbtReward } from "../../../shared/cbtEvent";
import { NPCS, QUESTS, type QuestDef } from "../../../shared/quests";
import { ITEMS } from "../../../shared/items";
import { DAILY_CHESTS, DAILY_MIN_LEVEL, DAILY_POINTS_MAX, DAILY_POINTS_PER, chestsGot, dailyKey, dailyPoints, isDailyId, msToReset } from "../../../shared/dailyQuest";
import { QUEST_CHAPTERS, chapterOf, chapterUnlocked, type QuestChapter } from "../../../shared/questChapters";
import type { QuestUiDeps } from "./questUi";
import "./questTrackerPack.css";
import { QUEST_CATS, bookEntries, catName, catOf, descOf, inCat, isTracked, lockText, objectiveText, progOf, rewardsOf, setTracked, trackedEntries, type BookEntry, type QCat, type QState } from "./questBookModel";

export interface QuestBookDeps extends QuestUiDeps {
  level(): number;
  /** รับรางวัลเควสประจำวัน (ส่ง quest_claim id=daily_*) */
  claimDaily?(id: string): void;
  /** รับรางวัลเควสหลักระยะไกลทันที (claimQuest) — ใช้กับปุ่ม "รับทั้งหมด" */
  claimQuest?(id: string): void;
  /** ชาเลนจ์รายวัน: รับหีบขั้น p แต้ม (daily_chest) */
  dailyChest?(p: number): void;
  /** กิจกรรม CBT แจกของตามเลเวล: รับรางวัลขั้น lv (cbt_claim) */
  cbtClaim?(lv: number): void;
  /** ข้ามเควส (quest_skip · เฉพาะเควสที่ตั้ง skippable) */
  skip?(id: string): void;
  /** บอทนำทำเควส (ui/questBot.ts) */
  startBot?(id: string): void;
  stopBot?(): void;
  botActive?(): string | null;
  /** เบี้ย/ทอง ของผู้เล่น (แสดงที่หัวหน้าต่าง · ทอง = สกุลร้านทอง) */
  wallet(): { money: number; gold: number };
}

const IMG = "/ui/questbook2/";
const esc = (t: unknown): string => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const fmt = (n: number): string => n.toLocaleString("en-US");
const use = (id: string) => `<svg aria-hidden="true"><use href="#qk-i-${id}"/></svg>`;

const SPRITE = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<symbol id="qk-i-potion" viewBox="0 0 24 24"><path d="M9 2h6v3l-1 1v3l5 8c1.2 2-.2 4-2.2 4H7.2C5.2 21 3.8 19 5 17l5-8V6L9 5z" fill="#d94a3a" stroke="#5a1a10" stroke-width="1.3" stroke-linejoin="round"/><path d="M7.5 15.5h9" stroke="#fff" stroke-opacity=".5" stroke-width="1.4"/></symbol>
<symbol id="qk-i-ticket" viewBox="0 0 24 24"><path d="M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v3a2 2 0 0 0 0 4v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a2 2 0 0 0 0-4z" fill="#f0d48a" stroke="#7a4a12" stroke-width="1.4" stroke-linejoin="round"/><path d="M15.5 6v12" stroke="#a5271f" stroke-width="1.4" stroke-dasharray="2 2"/><path d="M8.5 9.5a3 3 0 1 1-.8 2.2M8 8v2.2h2.2" fill="none" stroke="#a5271f" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></symbol>
<symbol id="qk-i-lock" viewBox="0 0 24 24"><rect x="5" y="10" width="14" height="11" rx="2" fill="#b8935a" stroke="#5a3a1a" stroke-width="1.4"/><path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke="#5a3a1a" stroke-width="2"/><circle cx="12" cy="15.5" r="1.7" fill="#5a3a1a"/></symbol>
<symbol id="qk-i-bot" viewBox="0 0 24 24"><rect x="4" y="8" width="16" height="11" rx="3" fill="#e8b84a" stroke="#7a4a12" stroke-width="1.4"/><path d="M12 8V4M9 4h6" stroke="#7a4a12" stroke-width="1.6" stroke-linecap="round"/><circle cx="9" cy="13" r="1.8" fill="#7a130e"/><circle cx="15" cy="13" r="1.8" fill="#7a130e"/><path d="M9 17h6" stroke="#7a4a12" stroke-width="1.4"/></symbol>
<symbol id="qk-i-pin" viewBox="0 0 24 24"><path d="M12 2c4 0 7 3 7 7 0 5-7 13-7 13S5 14 5 9c0-4 3-7 7-7z" fill="currentColor"/><circle cx="12" cy="9" r="2.6" fill="#fff"/></symbol>
<symbol id="qk-i-go" viewBox="0 0 24 24"><path d="M4 12h14M12 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></symbol>
</defs></svg>`;

const R = "#quest-panel.qk-ov";
const CSS = `
${R}{--cream:#f9eed1;--cream2:#f6ead0;--card:#fff8e6;--ink:#3a1d12;--ink2:#7a5a40;--tan:#c9a96a;--tan2:#b8935a;--rd:#7d1812;--rd2:#a5271f;--gold:#e8b84a;--gold2:#ffd97a;--goldd:#a67a22;--jade:#2f9a52;--jade2:#46c06c;color-scheme:light;
 position:fixed;inset:0;z-index:var(--z-win,6);display:grid;place-items:center;padding:8px max(8px,env(safe-area-inset-left,0px));background:transparent;
 width:auto;height:auto;margin:0;border:0;box-shadow:none;scale:none;transform:none;color:var(--ink);font:15px/1.45 Sarabun,Tahoma,sans-serif;text-align:left;user-select:none;-webkit-user-select:none}
${R}[hidden]{display:none}
${R} *{box-sizing:border-box}
${R} button{margin:0;width:auto;min-width:0;max-width:none;height:auto;text-shadow:none;letter-spacing:normal;text-transform:none;-webkit-text-stroke:0;outline-offset:2px;-webkit-tap-highlight-color:transparent}
${R} button{font:inherit;color:inherit}
${R} small,${R} b,${R} em{font-family:inherit}
${R} .qk-stage{max-width:900px;margin:0 auto;position:relative}
${R} .qk-modal{--bw:72px;position:relative;border:var(--bw) solid transparent;filter:drop-shadow(0 10px 22px #0005);display:flex;flex-direction:column;height:min(640px,calc(100dvh - 84px));min-height:0}
${R} .qk-modal::after{content:"";position:absolute;inset:calc(-1*var(--bw));border:var(--bw) solid transparent;border-image:url(${IMG}frame.webp) 144 / var(--bw) round;pointer-events:none;z-index:5}
${R} .qk-in{position:relative;margin:calc(var(--bw)*-.5);border-radius:6px;background:var(--cream);overflow:hidden;flex:1;min-height:0;display:flex;flex-direction:column}
${R} .qk-hd{position:relative;flex:none;display:flex;align-items:center;gap:10px;padding:8px calc(var(--bw)*.62) 8px calc(var(--bw)*.62);min-height:56px;background:linear-gradient(180deg,#9a1c15,#7a130e);border-bottom:2px solid #5a0c08;box-shadow:inset 0 -2px 0 #c0392b55}
${R} .qk-ttl{font:700 26px/1 Pridi,serif;color:#fff3d0;text-shadow:0 2px 0 #4a0d09;white-space:nowrap}
${R} .qk-cur{margin-left:auto;display:flex;gap:8px;margin-right:46px}
${R} .qk-pill{display:inline-flex;align-items:center;gap:7px;padding:3px 16px 3px 10px;min-height:32px;border-radius:999px;background:#7a130e;border:2px solid #d8a14a;font:700 16px Pridi,serif;color:#fff3d0;font-variant-numeric:tabular-nums;box-shadow:inset 0 2px 4px #0006}
${R} .qk-pill svg,${R} .qk-pill .qk-ic{width:24px;height:24px;object-fit:contain;flex:none}
${R} .qk-x{z-index:6;position:absolute;right:calc(var(--bw)*.1);top:calc(var(--bw)*.08);width:40px;height:40px;border:0;padding:0;background:url(${IMG}close.webp) center/contain no-repeat;cursor:pointer;image-rendering:pixelated;filter:drop-shadow(0 3px 4px #0009);transition:transform .15s,filter .15s}
${R} .qk-x:hover{transform:scale(1.08) rotate(6deg);filter:brightness(1.15) drop-shadow(0 3px 4px #0009)}
${R} .qk-main{flex:1;min-height:0;display:grid;grid-template-columns:minmax(210px,290px) minmax(0,1fr)}
${R} .qk-side{min-width:0;display:flex;flex-direction:column;min-height:0;background:#efe0b8;border-right:2px solid var(--tan2)}
${R} .qk-tabs{flex:none;display:flex;gap:6px;padding:10px 10px 8px;flex-wrap:wrap}
${R} .qk-tab{position:relative;cursor:pointer;border:1.5px solid var(--goldd);background:linear-gradient(#fff6dc,#f0d995);color:#6b2a14;border-radius:999px;padding:3px 14px;min-height:32px;font:700 14px Pridi,serif;box-shadow:0 2px 0 #a67a2299;white-space:nowrap}
${R} .qk-tab.qk-on{background:linear-gradient(#c0332a,#8a1912);border-color:#ffd97a;color:#fff;box-shadow:0 2px 0 #3a0d09}
${R} .qk-tab i{position:absolute;right:-3px;top:-3px;width:11px;height:11px;border-radius:50%;background:#ff4a3a;border:2px solid #fff3d0;animation:qkPulse 1.4s infinite}
@keyframes qkPulse{50%{transform:scale(1.25)}}
${R} .qk-list{flex:1;min-height:0;overflow-y:auto;padding:2px 10px 10px;display:flex;flex-direction:column;gap:7px;scrollbar-width:thin;scrollbar-color:#b08a55 #e6d2a2}
${R} .qk-q{flex:none;text-align:left;cursor:pointer;border:2px solid #d3b97f;border-radius:10px;background:var(--card);padding:7px 10px 8px;display:block;width:100%;transition:.15s;position:relative}
${R} .qk-q:hover{border-color:var(--gold);transform:translateY(-1px)}
${R} .qk-q.qk-on{border-color:var(--rd2);box-shadow:0 0 0 2px #a5271f33}
${R} .qk-q.qk-done{opacity:.62;background:#f1e5c4}
${R} .qk-qt{display:flex;align-items:center;gap:8px}
${R} .qk-qt b{flex:1;min-width:0;font:600 15.5px Pridi,serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
${R} .qk-st{flex:none;font-size:11.5px;padding:0 9px;border-radius:999px;border:1px solid var(--tan2);background:#f6ead0;color:var(--ink2);line-height:20px}
${R} .qk-q.qk-ready .qk-st{background:linear-gradient(#ffe08a,#e8b84a);border-color:#a67a22;color:#5a2a08;font-weight:700;animation:qkGlow 1.6s infinite}
@keyframes qkGlow{50%{box-shadow:0 0 10px #ffd97a}}
${R} .qk-qm{display:flex;align-items:center;gap:8px;margin-top:5px;font-size:12px;color:var(--ink2)}
${R} .qk-bar{flex:1;height:9px;border-radius:99px;background:#e4d3a4;border:1px solid #c9b07a;overflow:hidden}
${R} .qk-bar i{display:block;height:100%;background:linear-gradient(90deg,#d94a3a,#a5271f);border-radius:99px;transition:width .5s}
${R} .qk-q.qk-ready .qk-bar i,${R} .qk-q.qk-done .qk-bar i{background:linear-gradient(90deg,#f0b84a,#d98a1c)}
${R} .qk-qm .qk-n{min-width:30px;text-align:right;font-weight:600;color:var(--ink)}
${R} .qk-empty{padding:20px 10px;text-align:center;color:var(--ink2);font-size:13.5px}
${R} .qk-detail{min-width:0;display:flex;flex-direction:column;min-height:0;background:linear-gradient(#f9eed1d0,#f9eed1d0),var(--cream) url(${IMG}paper.webp) 0 0/360px 360px}
${R} .qk-dbody{flex:1;min-height:0;overflow-y:auto;padding:12px 18px 8px;scrollbar-width:thin;scrollbar-color:#b08a55 #e6d2a2}
${R} .qk-tags{display:flex;gap:6px;flex-wrap:wrap}
${R} .qk-tag{font-size:12px;line-height:22px;padding:0 11px;border-radius:999px;border:1px solid var(--tan2);background:#fff8e6;color:var(--ink2)}
${R} .qk-tag.qk-mn{background:linear-gradient(#c0332a,#8a1912);border-color:#ffd97a;color:#fff;font-weight:700}
${R} .qk-h2{margin:8px 0 4px;font:700 32px/1.2 Pridi,serif;color:var(--rd);text-wrap:balance}
${R} .qk-desc{margin:0 0 14px;color:#5a3a28;font-size:15.5px}
${R} .qk-sec{margin:12px 0 6px;font:600 13px Sarabun,sans-serif;color:var(--ink2);letter-spacing:.3px}
${R} .qk-goal{display:flex;align-items:center;gap:10px;padding:8px 12px;border:1.5px solid #d3b97f;border-radius:10px;background:var(--card);margin-bottom:6px}
${R} .qk-ck{flex:none;width:22px;height:22px;border-radius:50%;border:2px solid var(--goldd);background:#fff;display:grid;place-items:center}
${R} .qk-goal.qk-ok .qk-ck{background:linear-gradient(#46c06c,#2f9a52);border-color:#1d6a38}
${R} .qk-goal.qk-ok .qk-ck::after{content:"";width:5px;height:10px;border:solid #fff;border-width:0 2.5px 2.5px 0;transform:rotate(45deg) translate(-1px,-1px)}
${R} .qk-goal .qk-t{flex:1;min-width:0;font-weight:600}
${R} .qk-goal .qk-bar{flex:0 1 150px}
${R} .qk-goal .qk-n{min-width:34px;text-align:right;font:700 14px Pridi,serif}
${R} .qk-rw{display:flex;gap:8px;flex-wrap:wrap}
${R} .qk-r{display:flex;align-items:center;gap:8px;min-height:50px;padding:6px 12px 6px 8px;border:1.5px solid #d3b97f;border-radius:10px;background:var(--card)}
${R} .qk-r small{display:block;font-size:11.5px;color:var(--ink2);line-height:1.1}
${R} .qk-r b{font:700 16px Pridi,serif;line-height:1.15}
${R} .qk-r svg,${R} .qk-r img{width:34px;height:34px;object-fit:contain;flex:none}
${R} .qk-r img.qk-px{image-rendering:pixelated}
${R} .qk-mk{flex:none;width:18px;height:22px;object-fit:contain}
${R} .qk-dfoot{flex:none;display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:0 18px;padding:12px 0 12px;border-top:2px solid #cdb27a}
${R} .qk-btn{cursor:pointer;white-space:nowrap;border-radius:9px;padding:0 18px;min-height:36px;font:700 14.5px Pridi,serif;border:2px solid var(--goldd);display:inline-flex;align-items:center;justify-content:center;gap:6px;transition:.15s;background:linear-gradient(#fff6dc,#f0d48a);color:#6b2a14;box-shadow:0 2px 0 #a67a22aa}
${R} .qk-btn:hover{filter:brightness(1.06)}
${R} .qk-btn:active{transform:translateY(2px);box-shadow:none}
${R} .qk-btn.qk-pri{margin-left:auto;min-width:170px;min-height:40px;font-size:16px;border-color:var(--gold2);background:linear-gradient(#d23a2f,#8a1912);color:#fff3d0;box-shadow:0 3px 0 #3a0d09,0 0 14px #e8b84a55}
${R} .qk-btn[disabled]{cursor:not-allowed;filter:none;background:#e4d7b8;border-color:#cbb98c;color:#9a8a6a;box-shadow:none;transform:none}
${R} .qk-btn svg{width:16px;height:16px}
${R} .qk-claimed{margin-left:auto;font:700 16px Pridi,serif;color:#2f7a45;border:2px solid #2f7a45;border-radius:8px;padding:4px 16px;transform:rotate(-3deg);background:#f2fbe9}
${R} .qk-toast{position:fixed;left:50%;bottom:22px;transform:translate(-50%,30px);background:#2a100d;border:2px solid var(--gold);color:var(--gold2);padding:10px 20px;border-radius:12px;font:600 15px Pridi,serif;opacity:0;transition:.35s;pointer-events:none;z-index:30;max-width:90vw;text-align:center}
${R} .qk-toast.qk-show{opacity:1;transform:translate(-50%,0)}
${R} :focus-visible{outline:2px solid var(--rd2);outline-offset:2px}
@media(prefers-reduced-motion:reduce){${R} *{animation-duration:.01s!important;transition-duration:.01s!important}}
${R} .qk-dc{margin:0 0 14px;padding:10px 14px 8px;border:2px solid #d3b97f;border-radius:12px;background:linear-gradient(#fff8e6,#f6ead0)}
${R} .qk-dch{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}
${R} .qk-dch b{font:700 17px Pridi,serif;color:var(--rd)}
${R} .qk-rs{font-size:12.5px;color:var(--ink2)}
${R} .qk-rs span{font-weight:700;color:var(--rd2);font-variant-numeric:tabular-nums}
${R} .qk-pts{margin-left:auto;font:700 22px Pridi,serif;color:var(--rd)}
${R} .qk-pts small{font:500 12px Sarabun,sans-serif;color:var(--ink2);margin-left:3px}
${R} .qk-track{position:relative;margin:34px 24px 26px 18px}
${R} .qk-track .qk-bar{height:12px}
${R} .qk-nd{position:absolute;top:-24px;transform:translateX(-50%);width:42px;height:42px;border-radius:50%;border:2px solid #b8935a;background:#efe0b8;display:grid;place-items:center;cursor:pointer;padding:0;transition:transform .15s}
${R} .qk-nd img,${R} .qk-nd svg{width:28px;height:28px;object-fit:contain}
${R} .qk-nd.qk-lck img,${R} .qk-nd.qk-lck svg{filter:grayscale(.85) opacity(.6)}
${R} .qk-nd em{position:absolute;bottom:-20px;left:50%;transform:translateX(-50%);font:600 12px Sarabun,sans-serif;font-style:normal;color:var(--ink2)}
${R} .qk-nd.qk-rdy{border-color:#ffd97a;background:linear-gradient(#ffe9a0,#f0b840);box-shadow:0 0 0 2px #a5271f,0 0 12px #ffd97a;animation:qkGlow 1.4s infinite}
${R} .qk-nd.qk-rdy:hover{transform:translateX(-50%) scale(1.1)}
${R} .qk-nd.qk-rdy::after{content:"!";position:absolute;right:-6px;top:-8px;width:16px;height:16px;border-radius:50%;background:#d23a2f;color:#fff;font:700 11px/16px Pridi,serif;text-align:center;border:1.5px solid #fff3d0}
${R} .qk-nd.qk-got{background:#d8e8c4;border-color:#6aa04a}
${R} .qk-nd.qk-got img,${R} .qk-nd.qk-got svg{opacity:.45}
${R} .qk-nd.qk-got::after{content:"";position:absolute;width:9px;height:17px;border:solid #2f7a45;border-width:0 4px 4px 0;transform:rotate(45deg) translate(-2px,-2px)}
${R} .qk-dcn{font-size:12px;color:var(--ink2)}
${R} .qk-stage{width:min(900px,100%);margin:0}
${R} .qk-modal{height:min(640px,calc(100dvh - 40px))}
${R} .qk-chh{flex:none;display:flex;align-items:baseline;gap:8px;margin:4px 2px 0;font:700 13px Pridi,serif;color:var(--rd)}
${R} .qk-chh span{margin-left:auto;font:500 11.5px Sarabun,sans-serif;color:var(--ink2)}
${R} .qk-q.qk-lockc{background:#e9dcb8;border-style:dashed;opacity:.85}
${R} .qk-q.qk-lockc .qk-qt b{color:#7a5a40}
${R} .qk-q.qk-lockc svg{width:16px;height:18px;flex:none}
${R} .qk-q.qk-lockc small{display:block;margin-top:3px;font-size:12px;color:var(--ink2)}
${R} .qk-sidef{flex:none;padding:8px 10px 10px;border-top:2px solid var(--tan2);background:linear-gradient(180deg,#ecd9a8,#e3cd9a)}
${R} .qk-sidef .qk-btn{width:100%;margin:0;min-width:0}
${R} .qk-btn.qk-bot{border-color:#2f7a45;background:linear-gradient(#e4f6d4,#b6e096);color:#1d5a2a;box-shadow:0 2px 0 #4c8a3a}
${R} .qk-btn.qk-bot svg{width:18px;height:18px}
${R} .qk-dfoot .qk-btn{padding:0 12px;font-size:14px}
${R} .qk-dfoot .qk-btn.qk-pri{margin-left:auto}
${R} .qk-hdr{display:flex;align-items:flex-start;gap:8px}
${R} .qk-hdr .qk-tags{flex:1}
${R} .qk-skip{flex:none;border:0;background:none;color:var(--ink2);text-decoration:underline;font-size:12.5px;cursor:pointer;padding:2px 4px}
${R} .qk-skask{display:flex;align-items:center;gap:6px;flex:none;font-size:12.5px;color:var(--rd);background:#fff3d0;border:1px solid var(--tan2);border-radius:8px;padding:2px 8px}
${R} .qk-skask button{border:1px solid var(--goldd);border-radius:6px;background:#fff8e6;cursor:pointer;padding:0 8px;font-weight:700;min-height:24px}
${R} .qk-skhint{margin:-4px 0 8px;font-size:12px;color:var(--ink2)}
/* ---- มือถือแนวตั้ง / จอแคบ: ซ้อนบนล่าง ---- */
@media(max-width:700px) and (min-height:521px){
${R} .qk-modal{--bw:48px;height:calc(100dvh - 24px)}
${R} .qk-hd{padding:8px calc(var(--bw)*.5);min-height:48px}
${R} .qk-ttl{font-size:20px}
${R} .qk-cur{margin-right:38px;gap:5px}
${R} .qk-pill{min-height:26px;font-size:13px;padding:1px 10px 1px 6px;gap:5px}
${R} .qk-pill svg,${R} .qk-pill .qk-ic{width:18px;height:18px}
${R} .qk-main{grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr)}
${R} .qk-side{border-right:0;border-bottom:2px solid var(--tan2)}
${R} .qk-tabs{padding:8px 10px 6px;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}
${R} .qk-list{flex-direction:row;overflow-x:auto;overflow-y:hidden;padding:2px 10px 10px;scrollbar-width:thin}
${R} .qk-q{flex:0 0 205px;width:205px}
${R} .qk-dbody{padding:10px 14px 6px}
${R} .qk-h2{font-size:22px}
${R} .qk-dfoot{flex-wrap:wrap;margin:0 12px;padding:8px 0 10px}
${R} .qk-btn.qk-pri,${R} .qk-dfoot .qk-btn.qk-pri{order:-1;width:100%;margin:0}
${R} .qk-dfoot .qk-btn:not(.qk-pri){flex:1 1 40%;padding:0 8px}
${R} .qk-claimed{width:100%;text-align:center;margin:0;transform:none}
${R} .qk-goal .qk-bar{display:none}
${R} .qk-dc{padding:8px 10px 6px}
${R} .qk-nd{width:36px;height:36px;top:-21px}
${R} .qk-nd img,${R} .qk-nd svg{width:23px;height:23px}
${R} .qk-track{margin:30px 22px 24px 14px}
${R} .qk-dch b{font-size:15px}
${R} .qk-pts{font-size:19px}
${R} .qk-chh{flex:0 0 auto;flex-direction:column;justify-content:center;gap:0;margin:0 2px;max-width:120px}
${R} .qk-chh span{margin-left:0}
${R} .qk-sidef{padding:6px 10px 8px}
}
/* ---- มือถือแนวนอน: สองฝั่ง กะทัดรัด ---- */
@media(max-height:520px){
${R}{padding:4px}
${R} .qk-modal{--bw:36px;height:calc(100dvh - 14px)}
${R} .qk-hd{padding:3px calc(var(--bw)*.7);min-height:34px}
${R} .qk-ttl{font-size:16px}
${R} .qk-cur{margin-right:30px}
${R} .qk-pill{min-height:22px;font-size:12px;padding:0 8px 0 5px}
${R} .qk-pill svg,${R} .qk-pill .qk-ic{width:16px;height:16px}
${R} .qk-x{width:26px;height:26px}
${R} .qk-main{grid-template-columns:minmax(180px,34%) minmax(0,1fr)}
${R} .qk-tabs{padding:6px 8px 4px;gap:4px;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}
${R} .qk-tab{min-height:26px;padding:1px 10px;font-size:12.5px}
${R} .qk-list{padding:2px 8px 8px;gap:5px}
${R} .qk-q{padding:5px 8px 6px}
${R} .qk-qt b{font-size:14px}
${R} .qk-st{font-size:10.5px;line-height:18px}
${R} .qk-dbody{padding:8px 12px 4px}
${R} .qk-h2{font-size:19px;margin:4px 0 0}
${R} .qk-desc{font-size:13px;margin-bottom:6px}
${R} .qk-sec{margin:6px 0 3px}
${R} .qk-goal{padding:5px 10px;margin-bottom:4px}
${R} .qk-r{min-height:40px;padding:4px 10px 4px 6px}
${R} .qk-r svg,${R} .qk-r img{width:26px;height:26px}
${R} .qk-dfoot{margin:0 12px;padding:6px 0 6px}
${R} .qk-btn{min-height:30px;font-size:13px;padding:0 12px}
${R} .qk-btn.qk-pri{min-height:32px;min-width:120px;font-size:14px}
${R} .qk-tag{line-height:20px;font-size:11.5px}
${R} .qk-dc{margin-bottom:8px;padding:5px 10px 4px}
${R} .qk-dcn{display:none}
${R} .qk-track{margin:28px 22px 20px 14px}
${R} .qk-nd{width:34px;height:34px;top:-20px}
${R} .qk-nd img,${R} .qk-nd svg{width:22px;height:22px}
${R} .qk-dch b{font-size:14px}
${R} .qk-pts{font-size:17px}
${R} .qk-sidef{padding:5px 8px 6px}
${R} .qk-chh{font-size:12px}
${R} .qk-skip{font-size:11.5px}
}
/* ป้าย "บอททำงาน" บนจอเกม (ต้นแบบ .botp) */
#qk-botp{position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 8px);transform:translateX(-50%);z-index:5;display:none;align-items:center;gap:6px;padding:3px 6px 3px 10px;border-radius:999px;background:#2a100dd9;border:2px solid #46c06c;color:#c9f5d4;font:12px/1.4 Sarabun,Tahoma,sans-serif;max-width:calc(100vw - 24px)}
#qk-botp.qk-on{display:inline-flex}
#qk-botp i{flex:none;width:9px;height:9px;border-radius:50%;background:#46c06c;box-shadow:0 0 8px #46c06c;animation:qkPulse 1.4s infinite}
#qk-botp span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#qk-botp button{flex:none;margin:0;min-width:0;border:0;background:#46c06c33;color:#fff;border-radius:99px;width:20px;height:20px;padding:0;cursor:pointer;line-height:1;font:700 14px/20px Sarabun,sans-serif;box-shadow:none}
body.qdrawer-open #qk-botp{display:none}
/* ตัวติดตามในจอเกม */
#qb-track { position: fixed; z-index: 4; width: 300px; max-width: calc(100vw - 16px); display: flex; flex-direction: column; gap: 8px; font-family: 'Sarabun', sans-serif; color: #fff0c8; -webkit-tap-highlight-color: transparent; }
#qb-track[hidden] { display: none; }
#qb-track .qbt { box-sizing: border-box; padding: 10px 14px; background: rgba(30, 10, 5, .78); border: 1px solid #e8c36a; border-radius: 8px; text-align: left; width: 100%; font-family: 'Sarabun', sans-serif; color: inherit; cursor: pointer; }
#qb-track .qbt.ready { background: rgba(122, 21, 21, .9); }
#qb-track .qbt .h { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
#qb-track .qbt .h b { font-weight: 700; font-size: 15px; line-height: 20px; } #qb-track .qbt .h span { flex: none; font-size: 12.5px; font-weight: 600; color: #e8c36a; }
#qb-track .qbt .h em { flex: none; height: 22px; padding: 0 10px; box-sizing: border-box; border-radius: 11px; background: #f7e3a8; color: #7a1515; font-size: 12.5px; font-weight: 700; line-height: 20px; font-style: normal; }
#qb-track .qbt .l { margin-top: 6px; display: flex; justify-content: space-between; gap: 8px; font-size: 13.5px; line-height: 18px; font-weight: 600; } #qb-track .qbt .l b { color: #f7e3a8; font-weight: 600; }
#qb-track .qbt.ready .l { margin-top: 4px; color: #f7e3a8; }
#qb-track .qbt .p { margin-top: 6px; display: flex; align-items: center; gap: 10px; } #qb-track .qbt .p .b { flex: 1; height: 10px; box-sizing: border-box; background: #4d0c0c; border: 1px solid #e8c36a; border-radius: 5px; overflow: hidden; } #qb-track .qbt .p .b i { display: block; height: 100%; background: linear-gradient(180deg, #e8c36a, #c9893a); } #qb-track .qbt .p span { flex: none; font-size: 13.5px; font-weight: 700; color: #f7e3a8; }
#qb-track .qbf { display: flex; align-items: center; gap: 8px; width: 100%; height: 36px; box-sizing: border-box; padding: 0 12px; background: rgba(30, 10, 5, .86); border: 1px solid #e8c36a; border-radius: 18px; color: #f7e3a8; font: 700 14px 'Sarabun', sans-serif; cursor: pointer; text-align: left; }
#qb-track .qbf .n { flex: none; min-width: 20px; height: 20px; padding: 0 6px; box-sizing: border-box; border-radius: 10px; background: #a8201f; border: 1px solid #e8c36a; color: #fff0c8; font-size: 12px; line-height: 18px; text-align: center; }
#qb-track .qbf .c { margin-left: auto; width: 9px; height: 9px; border-right: 3px solid #e8c36a; border-bottom: 3px solid #e8c36a; transform: rotate(-135deg) translate(-1px, -1px); transition: transform .15s; }
#qb-track.fold .qbf .c { transform: rotate(45deg) translate(-2px, -2px); }
#qb-track .qbb { display: flex; flex-direction: column; gap: 8px; max-height: var(--qb-room, none); overflow-y: auto; }
#qb-track.fold .qbb { display: none; }
#qb-track.fold { width: auto; min-width: 112px; max-width: 228px; }   /* พับแล้วเหลือแค่ป้ายเล็ก (วางหลบ HUD อื่นง่ายขึ้น) */
@media (max-width: 700px), (pointer: coarse) and (max-height: 520px) {
  #qb-track { width: 228px; gap: 5px; }
  #qb-track .qbf { height: 32px; font-size: 13px; }
  #qb-track .qbb { gap: 5px; max-height: min(38vh, var(--qb-room, 38vh)); overflow-y: auto; }
  #qb-track .qbt { padding: 6px 10px; border-radius: 6px; }
  #qb-track .qbt .h b { font-size: 13px; line-height: 17px; } #qb-track .qbt .h span { font-size: 11px; } #qb-track .qbt .h em { height: 19px; padding: 0 8px; font-size: 11px; line-height: 17px; }
  #qb-track .qbt .l { margin-top: 3px; font-size: 12px; line-height: 15px; }
  #qb-track .qbt .p { margin-top: 3px; } #qb-track .qbt .p .b { height: 7px; }
}
body.qdrawer-open #qb-track { display: none; }
/* มือถือ: แสดงแถบติดตามเควสต์แบบใหม่ด้วย (ผู้ใช้สั่ง 2026-10-30 แทนกฎ 2026-10-19 ที่เอาออก) · เริ่มแบบพับไว้ (folded) กดหัว "เควสต์" เพื่อกาง */
body.no-quest #qb-track { display: none !important; }
body.qb-on #quest-mini, body.qb-on #qa-track { display: none !important; }
`;

let cssIn = false;
const ensureCss = () => {
  if (cssIn) return; cssIn = true;
  const s = document.createElement("style"); s.id = "qbook-css"; s.textContent = CSS; document.head.appendChild(s);
  const d = document.createElement("div"); d.innerHTML = SPRITE; document.body.appendChild(d.firstElementChild!);
};

/** สถานะ → คลาส/ข้อความชิปตามต้นแบบ (ยังไม่รับ/กำลังทำ/รับรางวัลได้/สำเร็จแล้ว) */
const ST: Record<QState, [string, string]> = { new: ["qk-new", "ยังไม่รับ"], active: ["qk-doing", "กำลังทำ"], ready: ["qk-ready", "รับรางวัลได้"], done: ["qk-done", "สำเร็จแล้ว"], locked: ["qk-doing", "ยังไม่เปิด"] };
const MK: Partial<Record<QState, string>> = { new: "mk-new", ready: "mk-ready", active: "mk-doing" };
/** ตอนที่ล็อกที่แสดงล่วงหน้า (ไม่เปิดเผยทั้ง 13 ตอนให้รายการยาว) */
const LOCKED_AHEAD = 2;
const ADV_DONE_GOING = new Set(["daily_enh", "daily_forge"]);   // ไปยังเป้าหมาย = เปิดหน้าตีบวก/หลอม (ทำได้ทุกที่)

/** root = <section id="quest-panel"> · คืน { render, select, tracker } เหมือนลิ้นชักเดิม */
export function createQuestBook(root: HTMLElement, deps: QuestBookDeps) {
  ensureCss();
  document.body.classList.add("qb-on");
  let tab: QCat = "main", sel: string | null = null, skAsk: string | null = null;
  root.className = "qk-ov"; root.setAttribute("role", "dialog"); root.setAttribute("aria-label", "สมุดเควสต์");
  const hudBtn = () => document.querySelector<HTMLButtonElement>('#menu button[data-panel="quest-panel"]');
  const close = () => { if (!root.hidden) hudBtn()?.click(); };   // ผ่านระบบเมนูเดิม (aria-expanded ต้องตรงกัน)
  const entries = (): BookEntry[] => bookEntries(deps.log(), deps.level(), deps.inv);
  const chOf = (q: QuestDef): QuestChapter => chapterOf(NPCS[q.npc]?.map, q.minLevel);
  const remote = (q: QuestDef) => isDailyId(q.id) || (q.claim === "popup" && q.type !== "talk");
  /** เควสที่กด "รับทั้งหมด" ได้ (พร้อมรับ + รับระยะไกลได้) */
  const claimables = (all: BookEntry[]) => all.filter((e) => e.st === "ready" && remote(e.q) && (isDailyId(e.q.id) ? !!deps.claimDaily : !!deps.claimQuest));

  // ---------- แจ้งเตือนเล็ก (ต้นแบบ .toast) ----------
  let toastT = 0;
  const toast = (t: string) => {
    const e = root.querySelector<HTMLElement>(".qk-toast"); if (!e) return;
    e.textContent = t; e.classList.add("qk-show"); clearTimeout(toastT); toastT = window.setTimeout(() => e.classList.remove("qk-show"), 2400);
  };

  const today = () => dailyKey(Date.now());
  const points = () => dailyPoints(deps.log(), today());
  const clock = (ms: number): string => { const t = Math.max(0, Math.floor(ms / 1000)), z = (n: number) => String(n).padStart(2, "0"); return `${z(Math.floor(t / 3600))}:${z(Math.floor(t / 60) % 60)}:${z(t % 60)}`; };

  const rwHtml = (r: ReturnType<typeof rewardsOf>[number]): string => {
    if (r.kind === "exp") return `<div class="qk-r"><img src="${IMG}exp.webp" alt=""><div><small>EXP</small><b>${esc(r.amount)}</b></div></div>`;
    if (r.kind === "money") return `<div class="qk-r"><img src="${IMG}bee.webp" alt=""><div><small>เบี้ย</small><b>${esc(r.amount)}</b></div></div>`;
    if (r.kind === "gold") return `<div class="qk-r"><img src="${IMG}gold.webp" alt=""><div><small>ทอง</small><b>${esc(r.amount)}</b></div></div>`;
    return `<div class="qk-r">${r.icon ? `<img class="qk-px" src="${esc(r.icon)}" alt="">` : use("potion")}<div><small>ไอเทม</small><b>${esc(r.amount)}</b></div></div>`;
  };

  const dcHtml = (): string => {
    const P = points(), got = chestsGot(deps.log().dchest, today());
    const nodes = DAILY_CHESTS.map((c) => {
      const st = got.includes(c.p) ? "qk-got" : P >= c.p ? "qk-rdy" : "qk-lck";
      const ic = c.money ? `<img src="${IMG}bee.webp" alt="">` : c.exp ? `<img src="${IMG}exp.webp" alt="">` : c.gold ? `<img src="${IMG}gold.webp" alt="">` : c.item && ITEMS[c.item]?.icon ? `<img class="qk-px" src="/sprites/items/${ITEMS[c.item]!.icon}-64.png" alt="">` : use(c.item === "reroll_scroll" ? "ticket" : "potion");   // ไอเทม: รูปไอเทมจริง (บัตร x2 EXP/ดรอป)
      const tip = c.item ? `${ITEMS[c.item]?.name ?? c.item}${(c.count ?? 1) > 1 ? ` ×${c.count}` : ""}` : c.money ? `${c.money} เบี้ย` : c.exp ? `${c.exp} EXP` : c.gold ? `${c.gold} ทอง` : "";
      return `<button type="button" class="qk-nd ${st}" style="left:${c.p}%" data-m="${c.p}" title="${esc(tip)}" aria-label="รางวัล ${c.p} แต้ม: ${esc(tip)}">${ic}<em>${c.p}</em></button>`;
    }).join("");
    return `<div class="qk-dc"><div class="qk-dch"><b>ชาเลนจ์รายวัน</b><span class="qk-rs">รีเซ็ตใน <span class="qk-cd">${clock(msToReset(Date.now()))}</span></span><span class="qk-pts">${P}<small>/${DAILY_POINTS_MAX} แต้ม</small></span></div>
      <div class="qk-track"><div class="qk-bar"><i style="width:${Math.round((P / DAILY_POINTS_MAX) * 100)}%"></i></div>${nodes}</div>
      <div class="qk-dcn">ทำชาเลนจ์ให้ครบเพื่อสะสมแต้ม (เควสละ ${DAILY_POINTS_PER} แต้ม) แล้วกดรับหีบรางวัลตามขั้น</div></div>`;
  };

  const card = (e: BookEntry): string => {
    const q = e.q, p = progOf(q, e.st, deps.log(), deps.inv), [cls, label] = ST[e.st], mk = MK[e.st];
    const meta = catOf(q) === "daily" ? `+${DAILY_POINTS_PER} แต้ม` : `Lv.${q.minLevel}`;
    const pct = e.st === "done" ? 100 : e.st === "new" || e.st === "locked" ? 0 : p.pct;
    const n = e.st === "done" ? "ครบ" : e.st === "new" || e.st === "locked" ? `0/${p.max}` : `${p.cur}/${p.max}`;
    return `<button type="button" class="qk-q ${cls}${q.id === sel ? " qk-on" : ""}" data-sel="${esc(q.id)}"><div class="qk-qt">${mk ? `<img class="qk-mk" src="${IMG}${mk}.webp" alt="">` : ""}<b>${esc(q.name)}</b><span class="qk-st">${label}</span></div><div class="qk-qm"><span>${meta}</span><div class="qk-bar"><i style="width:${pct}%"></i></div><span class="qk-n">${n}</span></div></button>`;
  };

  /** แท็บเควสหลัก: จัดเป็นตอนตามแมพ · ตอนที่ปลดล็อกแล้วแสดงเฉพาะที่มีเควส · ตอนที่ล็อกแสดงล่วงหน้า LOCKED_AHEAD ตอน */
  const mainList = (list: BookEntry[]): string => {
    const lv = deps.level(), log = deps.log();
    const allMain = Object.values(QUESTS).filter((q) => q.enabled && catOf(q) !== "daily" && catOf(q) !== "event");
    let h = "", ahead = 0;
    for (const c of QUEST_CHAPTERS) {
      if (chapterUnlocked(c, lv)) {
        const L = list.filter((e) => chOf(e.q).n === c.n);
        if (!L.length) continue;
        const total = allMain.filter((q) => chOf(q).n === c.n), d = total.filter((q) => log.done.includes(q.id)).length;
        h += `<div class="qk-chh">ตอนที่ ${c.n} · ${esc(c.name)}<span>Lv.${c.lo}–${c.hi} · ${d}/${total.length}</span></div>` + L.map(card).join("");
      } else if (ahead++ < LOCKED_AHEAD) {
        h += `<button type="button" class="qk-q qk-lockc${sel === `ch:${c.n}` ? " qk-on" : ""}" data-sel="ch:${c.n}"><div class="qk-qt">${use("lock")}<b>ตอนที่ ${c.n} · ${esc(c.name)}</b></div><small>ปลดล็อกที่ Lv.${c.lo} (คุณ Lv.${lv})</small></button>`;
      }
    }
    return h || `<div class="qk-empty">ไม่มีเควสในหมวดนี้</div>`;
  };

  const emptyText = (): string => tab === "daily" && deps.level() < DAILY_MIN_LEVEL ? `เควสประจำวันเปิดที่ Lv.${DAILY_MIN_LEVEL}` : tab === "event" ? "ยังไม่มีกิจกรรมในตอนนี้" : "ไม่มีเควสในหมวดนี้";

  const chapterDetail = (c: QuestChapter): { db: string; df: string } => {
    const lv = deps.level();
    return {
      db: `<div class="qk-tags"><span class="qk-tag qk-mn">ตอนที่ ${c.n}</span><span class="qk-tag">แนะนำ Lv.${c.lo}–${c.hi}</span></div><div class="qk-h2">${esc(c.name)}</div><p class="qk-desc">${esc(c.desc)}</p>
        <div class="qk-sec">เงื่อนไขปลดล็อก</div><div class="qk-goal"><span class="qk-ck"></span><span class="qk-t">เลเวลถึง ${c.lo}</span><div class="qk-bar"><i style="width:${Math.min(100, (lv / c.lo) * 100)}%"></i></div><span class="qk-n">${lv}/${c.lo}</span></div>
        <div class="qk-sec">เมื่อปลดล็อก</div><div class="qk-rw"><div class="qk-r">${use("pin")}<div><small>แมพใหม่</small><b>${esc(c.name)}</b></div></div><div class="qk-r">${use("lock")}<div><small>เควสเนื้อเรื่อง</small><b>ตอนที่ ${c.n}</b></div></div></div>`,
      df: `<button type="button" class="qk-btn qk-pri" disabled>ปลดล็อกที่ Lv.${c.lo}</button>`,
    };
  };

  const questDetail = (e: BookEntry): { db: string; df: string } => {
    const q = e.q, st = e.st, log = deps.log(), p = progOf(q, st, log, deps.inv), cat = catOf(q);
    const ch = cat === "main" || cat === "side" ? chOf(q) : null;
    const npc = NPCS[q.npc]?.name ?? "";
    const canSkip = q.skippable && !!deps.skip && st !== "done";
    const sk = canSkip ? (skAsk === q.id ? `<span class="qk-skask">ข้ามเควสนี้? ไม่ได้รางวัล <button type="button" data-act="sky">ยืนยัน</button><button type="button" data-act="skn">ยกเลิก</button></span>` : `<button type="button" class="qk-skip" data-act="sk">ข้ามเควส</button>`) : "";
    const objDone = st === "done" || p.done;
    const n = q.type === "talk" ? (objDone ? "1/1" : "0/1") : `${st === "new" || st === "locked" ? 0 : p.cur}/${p.max}`;
    const pct = st === "done" ? 100 : st === "new" || st === "locked" ? 0 : p.pct;
    const db = `${cat === "daily" ? dcHtml() : ""}<div class="qk-hdr"><div class="qk-tags"><span class="qk-tag qk-mn">${esc(catName(cat))}</span>${ch ? `<span class="qk-tag">ตอนที่ ${ch.n} · ${esc(ch.name)}</span>` : ""}<span class="qk-tag">แนะนำ Lv.${q.minLevel}</span>${npc ? `<span class="qk-tag">${esc(npc)}</span>` : ""}</div>${sk}</div>
      <div class="qk-h2">${esc(q.name)}</div><p class="qk-desc">${esc(descOf(q, st))}</p>${canSkip ? `<p class="qk-skhint">สายเก๋า: ข้ามเควสช่วงเริ่มต้นแล้วไปฟาร์มเลเวลเองได้ (ไม่ได้รางวัลเควส)</p>` : ""}
      <div class="qk-sec">เป้าหมาย</div><div class="qk-goal${objDone ? " qk-ok" : ""}"><span class="qk-ck"></span><span class="qk-t">${esc(objectiveText(q))}</span><div class="qk-bar"><i style="width:${pct}%"></i></div><span class="qk-n">${n}</span></div>
      ${st === "locked" ? `<p class="qk-skhint" style="margin:4px 0 0;color:var(--rd2);font-weight:700">${esc(lockText(q, deps.level()))}</p>` : ""}
      <div class="qk-sec">รางวัล</div><div class="qk-rw">${rewardsOf(q, deps.level()).map(rwHtml).join("")}</div>`;
    let df: string;
    if (st === "done") df = `<span class="qk-claimed">รับรางวัลแล้ว ✓</span>`;
    else if (st === "locked") df = `<button type="button" class="qk-btn qk-pri" disabled>${esc(lockText(q, deps.level()))}</button>`;
    else if (st === "new") df = `<button type="button" class="qk-btn" data-act="go">ไปหา NPC ${use("go")}</button><button type="button" class="qk-btn qk-pri" data-act="accept">รับเควส</button>`;
    else {
      const bot = !!deps.startBot && !!QUESTS[q.id] && (q.type === "kill" || q.type === "collect") && st === "active";
      const pri = st === "ready"
        ? `<button type="button" class="qk-btn qk-pri" data-act="claim">${remote(q) ? "รับรางวัล" : "ไปส่งเควส"}</button>`
        : `<button type="button" class="qk-btn qk-pri" disabled>ยังไม่ครบ ${p.cur}/${p.max}</button>`;
      df = `<button type="button" class="qk-btn" data-act="track">${isTracked(q.id) ? "เลิกติดตาม" : "ติดตาม"}</button><button type="button" class="qk-btn" data-act="go">ไปยังเป้าหมาย ${use("go")}</button>${bot ? `<button type="button" class="qk-btn qk-bot" data-act="bot">${use("bot")}ไป + เริ่มบอท</button>` : ""}${pri}`;
    }
    return { db, df };
  };

  // ---------- กิจกรรม CBT แจกของตามเลเวล (shared/cbtEvent.ts · ผู้ใช้สั่ง 2026-10-21) ----------
  const cbtGot = (): number[] => deps.log().cbt ?? [];
  const cbtSt = (lv: number): "done" | "ready" | "locked" => (cbtGot().includes(lv) ? "done" : deps.level() >= lv ? "ready" : "locked");
  const cbtReady = (): number => (CBT_LEVEL_EVENT_ENABLED ? CBT_LEVEL_REWARDS.filter((r) => cbtSt(r.lv) === "ready").length : 0);
  const cbtRw = (r: CbtReward) => [{ kind: "money" as const, name: "เบี้ย", amount: r.money.toLocaleString("en-US") }, ...r.items.map((i) => ({ kind: "item" as const, name: "ไอเทม", amount: `${ITEMS[i.item]?.name ?? i.item} ×${i.count}`, icon: ITEMS[i.item]?.icon ? `/sprites/items/${ITEMS[i.item].icon}-64.png` : undefined }))];
  const cbtCard = (r: CbtReward): string => {
    const st = cbtSt(r.lv), [cls, label] = st === "done" ? ST.done : st === "ready" ? ST.ready : ["qk-doing", `ถึง Lv.${r.lv}`], mk = st === "ready" ? MK.ready : undefined;
    const pct = st === "locked" ? Math.min(100, Math.round((deps.level() / r.lv) * 100)) : 100;
    return `<button type="button" class="qk-q ${cls}${sel === `cbt:${r.lv}` ? " qk-on" : ""}" data-sel="cbt:${r.lv}"><div class="qk-qt">${mk ? `<img class="qk-mk" src="${IMG}${mk}.webp" alt="">` : ""}<b>CBT ถึงเลเวล ${r.lv}</b><span class="qk-st">${label}</span></div><div class="qk-qm"><span>Lv.${r.lv}</span><div class="qk-bar"><i style="width:${pct}%"></i></div><span class="qk-n">${Math.min(deps.level(), r.lv)}/${r.lv}</span></div></button>`;
  };
  const cbtDetail = (r: CbtReward): { db: string; df: string } => {
    const st = cbtSt(r.lv);
    const db = `<h2 class="qk-h2">กิจกรรม CBT · ถึงเลเวล ${r.lv}</h2><p class="qk-desc">ขอบคุณที่มาร่วมทดสอบ CBT! เลเวลถึง ${r.lv} รับเบี้ยและแพ็กยาได้ 1 ครั้งต่อตัวละคร</p><div class="qk-sec">รางวัล</div><div class="qk-rw">${cbtRw(r).map(rwHtml).join("")}</div>`;
    const df = st === "done" ? `<button type="button" class="qk-btn qk-pri" disabled>รับแล้ว</button>` : st === "ready" ? `<button type="button" class="qk-btn qk-pri" data-act="cbt" data-lv="${r.lv}">รับรางวัล</button>` : `<button type="button" class="qk-btn qk-pri" disabled>ต้องถึง Lv.${r.lv}</button>`;
    return { db, df };
  };

  function render() {
    const all = entries(), list = inCat(all, tab), w = deps.wallet();
    const listSorted = tab === "main" ? list : [...list].sort((a, b) => Number(a.st === "done") - Number(b.st === "done"));
    if (tab === "main") {
      const visible = new Set(list.map((e) => e.q.id));
      const okSel = sel && (visible.has(sel) || (sel.startsWith("ch:") && QUEST_CHAPTERS.some((c) => `ch:${c.n}` === sel && !chapterUnlocked(c, deps.level()))));
      if (!okSel) sel = list[0]?.q.id ?? null;
    } else if (tab === "event" && CBT_LEVEL_EVENT_ENABLED && !(sel && (sel.startsWith("cbt:") || list.some((e) => e.q.id === sel)))) sel = `cbt:${(CBT_LEVEL_REWARDS.find((r) => cbtSt(r.lv) === "ready") ?? CBT_LEVEL_REWARDS.find((r) => cbtSt(r.lv) === "locked") ?? CBT_LEVEL_REWARDS[0]).lv}`;
    else if (!(tab === "event" && sel?.startsWith("cbt:")) && (!sel || !list.some((e) => e.q.id === sel))) sel = listSorted[0]?.q.id ?? null;
    const tabs = QUEST_CATS.map((c) => `<button type="button" class="qk-tab${c.k === tab ? " qk-on" : ""}" data-tab="${c.k}">${c.n}${inCat(all, c.k).some((e) => e.st === "ready") || (c.k === "event" && cbtReady() > 0) ? "<i></i>" : ""}</button>`).join("");
    const cbtList = tab === "event" && CBT_LEVEL_EVENT_ENABLED ? CBT_LEVEL_REWARDS.map(cbtCard).join("") : "";
    const listHtml = tab === "main" ? mainList(list) : listSorted.length || cbtList ? cbtList + listSorted.map(card).join("") : `<div class="qk-empty">${esc(emptyText())}</div>`;
    const nr = claimables(all).length + cbtReady();
    let db: string, df: string;
    const chSel = sel?.startsWith("ch:") ? QUEST_CHAPTERS.find((c) => `ch:${c.n}` === sel) : undefined;
    const cur = list.find((e) => e.q.id === sel);
    const cbtSel = tab === "event" && sel?.startsWith("cbt:") ? cbtRewardOf(Number(sel.slice(4))) : undefined;
    if (cbtSel) ({ db, df } = cbtDetail(cbtSel));
    else if (chSel) ({ db, df } = chapterDetail(chSel));
    else if (cur) ({ db, df } = questDetail(cur));
    else { db = (tab === "daily" && deps.level() >= DAILY_MIN_LEVEL ? dcHtml() : "") + `<div class="qk-empty">${list.length ? "เลือกเควสทางซ้าย" : esc(emptyText())}</div>`; df = ""; }
    const keep = { l: root.querySelector<HTMLElement>(".qk-list")?.scrollTop ?? 0, ll: root.querySelector<HTMLElement>(".qk-list")?.scrollLeft ?? 0 };
    root.innerHTML = `<div class="qk-stage"><div class="qk-modal"><div class="qk-in">
      <header class="qk-hd"><div class="qk-ttl">สมุดเควสต์</div><div class="qk-cur"><span class="qk-pill"><img class="qk-ic" src="${IMG}cowrie.webp" alt="เบี้ย"><span>${fmt(w.money)}</span></span><span class="qk-pill"><img class="qk-ic" src="${IMG}gold.webp" alt="ทอง"><span>${fmt(w.gold)}</span></span></div><button type="button" class="qk-x" data-act="close" aria-label="ปิด"></button></header>
      <div class="qk-main"><aside class="qk-side"><div class="qk-tabs">${tabs}</div><div class="qk-list">${listHtml}</div><div class="qk-sidef"><button type="button" class="qk-btn qk-pri" data-act="all"${nr ? "" : " disabled"}>${nr ? `รับทั้งหมด (${nr})` : "รับทั้งหมด"}</button></div></aside>
      <section class="qk-detail"><div class="qk-dbody">${db}</div>${df ? `<div class="qk-dfoot">${df}</div>` : ""}</section></div>
    </div></div></div><div class="qk-toast" role="status"></div>`;
    const l = root.querySelector<HTMLElement>(".qk-list"); if (l) { l.scrollTop = keep.l; l.scrollLeft = keep.ll; }
    tracker.update();
  }

  root.addEventListener("click", (ev) => {
    const t = ev.target as HTMLElement;
    if (t === root) { close(); return; }
    const tb = t.closest<HTMLElement>("[data-tab]");
    if (tb) { tab = tb.dataset.tab as QCat; sel = null; skAsk = null; render(); return; }
    const row = t.closest<HTMLElement>("[data-sel]");
    if (row) { sel = row.dataset.sel!; skAsk = null; render(); const b = root.querySelector<HTMLElement>(".qk-dbody"); if (b) b.scrollTop = 0; return; }
    const nd = t.closest<HTMLElement>("[data-m]");
    if (nd) {
      const pts = Number(nd.dataset.m), got = chestsGot(deps.log().dchest, today());
      if (got.includes(pts)) { toast("รับรางวัลขั้นนี้แล้ว"); return; }
      if (points() < pts) { toast(`ต้องมี ${pts} แต้มก่อน (ตอนนี้ ${points()})`); return; }
      deps.dailyChest?.(pts); return;
    }
    const act = t.closest<HTMLElement>("[data-act]")?.dataset.act;
    if (!act) return;
    if (act === "close") { close(); return; }
    if (act === "cbt") { const lv = Number(t.closest<HTMLElement>("[data-lv]")?.dataset.lv); if (lv) deps.cbtClaim?.(lv); return; }
    if (act === "all") {
      const L = claimables(entries()), C = CBT_LEVEL_EVENT_ENABLED ? CBT_LEVEL_REWARDS.filter((r) => cbtSt(r.lv) === "ready") : [];
      if (!L.length && !C.length) return;
      for (const e of L) { if (isDailyId(e.q.id)) deps.claimDaily?.(e.q.id); else deps.claimQuest?.(e.q.id); }
      for (const r of C) deps.cbtClaim?.(r.lv);   // รางวัลกิจกรรม CBT ที่ถึงเลเวลแล้ว
      toast(`รับรางวัลทั้งหมด ${L.length + C.length} รายการ`); return;
    }
    const e = entries().find((x) => x.q.id === sel); if (!e) return;
    const q: QuestDef = e.q;
    if (act === "sk") { skAsk = q.id; render(); return; }
    if (act === "skn") { skAsk = null; render(); return; }
    if (act === "sky") { skAsk = null; deps.skip?.(q.id); return; }
    if (act === "track") { const on = !isTracked(q.id); setTracked(q.id, on); const first = trackedEntries(entries())[0]; deps.focus(first?.q.id ?? null); render(); toast(on ? "ติดตามเควสแล้ว · ดูได้ที่หน้าจอเกม" : "เลิกติดตามแล้ว"); return; }
    if (act === "go") {
      if (ADV_DONE_GOING.has(q.id)) { close(); document.dispatchEvent(new CustomEvent("open-enhance")); return; }   // ตีบวก/หลอมได้ทุกที่: เปิดหน้าตีบวกให้เลย
      deps.focus(q.id); deps.navigate(q); close(); return;
    }
    if (act === "bot") { setTracked(q.id, true); deps.focus(q.id); deps.startBot?.(q.id); close(); return; }
    if (act === "accept") { deps.accept(q); return; }
    if (act === "claim") {
      if (isDailyId(q.id)) { deps.claimDaily?.(q.id); return; }
      if (remote(q)) { deps.detail(q); close(); } else { deps.focus(q.id); deps.navigate(q); close(); }
    }
  });
  window.addEventListener("keydown", (e) => { if (e.key === "Escape" && !root.hidden) { e.stopImmediatePropagation(); e.preventDefault(); close(); } }, true);
  setInterval(() => { if (root.hidden) return; const r = root.querySelector<HTMLElement>(".qk-cd"); if (r) r.textContent = clock(msToReset(Date.now())); }, 1000);
  // เปิด/ปิดตามแอตทริบิวต์ hidden (main.ts สลับ) · ขณะเปิดซ่อนจอยสติ๊กบนจอสัมผัส (body.qdrawer-open เหมือนลิ้นชักเดิม)
  new MutationObserver(() => {
    const open = !root.hidden; document.body.classList.toggle("qdrawer-open", open);
    if (open) { const all = entries(); const first = QUEST_CATS.find((c) => inCat(all, c.k).some((e) => e.st === "ready" || e.st === "active")); if (first && !inCat(all, tab).length) tab = first.k; render(); }
    tracker.update();
  }).observe(root, { attributes: true, attributeFilter: ["hidden"] });

  // ป้าย "บอททำงาน" (ต้นแบบ .botp): แสดงเมื่อบอทนำทำเควสกำลังทำงาน · × = หยุดบอท
  const botp = document.createElement("div"); botp.id = "qk-botp"; botp.setAttribute("role", "status");
  botp.innerHTML = `<i></i><span>บอททำงาน</span><button type="button" aria-label="หยุดบอท">×</button>`;
  document.body.appendChild(botp);
  botp.querySelector("button")!.addEventListener("click", () => { deps.stopBot?.(); syncBot(); });
  let botSig = "";
  const syncBot = () => {
    const id = deps.botActive?.() ?? null, sig = id ?? "";
    if (sig === botSig) return; botSig = sig;
    botp.classList.toggle("qk-on", !!id);
    if (id) botp.querySelector("span")!.textContent = `บอท: ${QUESTS[id]?.name ?? "ทำเควส"}`;
  };
  setInterval(syncBot, 700);

  const tracker = createBookTracker(deps, () => { if (root.hidden) hudBtn()?.click(); });
  if (!root.hidden) render();
  return {
    render: () => { if (!root.hidden) render(); tracker.update(); syncBot(); },
    select(id: string | null) { sel = id; skAsk = null; if (id) { const q = entries().find((e) => e.q.id === id); if (q) tab = catOf(q.q) === "side" ? "main" : catOf(q.q); } if (!root.hidden) render(); },
    tracker,
  };
}

/** ตัวติดตามในจอเกม: เควสที่กำลังทำ/พร้อมรับ (ไม่เกิน 3) · แตะ = เปิดสมุดเควสต์ · ซ่อนตอนสมุดเปิด */
function createBookTracker(deps: QuestBookDeps, open: () => void) {
  const box = document.createElement("div"); box.id = "qb-track"; box.hidden = true; box.setAttribute("aria-label", "เควสที่กำลังติดตาม");
  document.body.appendChild(box);
  const rect = (sel: string) => { const e = document.querySelector<HTMLElement>(sel); if (!e || e.hidden) return null; const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 ? r : null; };
  let sig = "";
  // พับเก็บ (จำค่าไว้ในเครื่อง): มือถือเริ่มพับไว้ครั้งแรก (กล่องใหญ่บังจอ) · คอมเริ่มกางไว้
  const FOLD_KEY = "qb.trackFold";
  const folded = (): boolean => { try { const v = localStorage.getItem(FOLD_KEY); return v === null ? matchMedia("(max-width: 700px), (pointer: coarse) and (max-height: 520px)").matches : v === "1"; } catch { return false; } };
  const setFolded = (on: boolean) => { try { localStorage.setItem(FOLD_KEY, on ? "1" : "0"); } catch { /* ไม่มี localStorage = จำไม่ได้ ใช้ได้ปกติ */ } };
  // วางไม่ทับ HUD อื่น (การ์ดตัวละคร/สถานะ/เมนู/กรอบปาร์ตี้/มินิแมพ/จอยและปุ่มล่าง): ลองใต้กองซ้ายก่อน → ไม่พอ/ทับ = ลองข้างกองซ้าย (แนวนอนจอเตี้ย) → ไม่ได้เลย = ใต้กองซ้ายแล้วจำกัดความสูงให้ไม่ล้นจอ
  const place = () => {
    const H = innerHeight, W = innerWidth, GUARD = 8;
    const STACK = ["#hud-card .hc", "#vipBadge", "#exp-event", "#hud-status", "#coin-menu", "#chat-coin", "#minimap-wrap", "#party-ui"];
    const OTHER = ["#joystick", "#attack-btn", "#skill-bar", "#chat", "#hud-exp"];
    let top = 8, leftEdge = 8;
    for (const s of STACK) { const r = rect(s); if (r && r.top < H / 2 && r.left < 330) { top = Math.max(top, r.bottom + 8); } }
    for (const s of ["#hud-card .hc", "#hud-status", "#party-ui"]) { const r = rect(s); if (r && r.left < 330) leftEdge = Math.max(leftEdge, r.right + 8); }
    const all = [...STACK, ...OTHER].map(rect).filter((r): r is DOMRect => !!r);
    const bw = box.offsetWidth, bh = box.offsetHeight;
    const hit = (l: number, t: number) => all.some((o) => !(l + bw <= o.left || l >= o.right || t + bh <= o.top || t >= o.bottom));
    const fits = (l: number, t: number) => l >= 0 && t >= 0 && l + bw <= W && t + bh <= H - GUARD && !hit(l, t);
    let l = 8, t = top;
    if (!fits(l, t)) {
      const mm = rect("#minimap-wrap"), rx = W - bw - 8;
      const alt: [number, number][] = [[leftEdge, 8], [leftEdge, top], [rx, mm ? mm.bottom + 8 : 8], [rx, 8], [8, 8]];   // ข้างกองซ้าย · ใต้มินิแมพชิดขวา (พับแล้วกล่องเล็ก) · มุมขวาบน
      const ok = alt.find(([x, y]) => fits(x, y));
      if (ok) [l, t] = ok;
    }
    box.style.left = `${Math.round(l)}px`; box.style.top = `${Math.round(t)}px`;
    const list = box.querySelector<HTMLElement>(".qtk-list"), chrome = list && list.getClientRects().length ? box.offsetHeight - list.offsetHeight : 40;   // หัว+กรอบ (แถบแบบใหม่)
    box.style.setProperty("--qb-room", `${Math.max(48, Math.floor(H - GUARD - t - chrome))}px`);   // ที่ว่างให้รายการ (ล้นแล้วเลื่อนในกล่อง · ไม่ล้นจอ)
  };
  // แถบติดตามเควสต์แบบใหม่ (แพ็ก quest_tracker 2026-10-30 · questTrackerPack.css · คลาส qtk-): ข้อความ/ภาพตามแพ็ก · ข้อมูลจากระบบเควสต์เดิม
  box.classList.add("qtk-qt");
  const KIND: Record<string, string> = { main: "เควสหลัก", daily: "ประจำวัน", train: "ฝึกฝน" };
  const IMGQ = "/ui/quest-tracker/";
  const kindOf = (q: QuestDef): "main" | "daily" => (isDailyId(q.id) || catOf(q) === "daily" ? "daily" : "main");   // กิจกรรม/อื่น ๆ = เพชร/สีเควสหลักไปก่อน (ตามแพ็ก)
  const kindLabel = (q: QuestDef): string => (catOf(q) === "event" ? catName("event") : KIND[kindOf(q)]);
  const remoteQ = (q: QuestDef) => isDailyId(q.id) || (q.claim === "popup" && q.type !== "talk");
  const hasDest = (q: QuestDef) => !isDailyId(q.id) || ADV_DONE_GOING.has(q.id);   // ประจำวัน (ล่าอะไรก็ได้/ใช้สกิล) ไม่มีจุดหมาย = ไม่มีปุ่มนำทาง
  const pending = new Map<string, number>();   // กดรับแล้ว รอ server (แถวเลื่อนออก) · เกิน 3.5 วิ ยังรับไม่ได้ = คืนแถว
  const lastCur = new Map<string, number>();
  const pips = (cur: number, max: number, just: boolean) => max > 10
    ? `<div class="qtk-pips"><span class="qtk-pip on" style="flex:${cur}"></span><span class="qtk-pip" style="flex:${Math.max(0, max - cur)}"></span></div>`
    : `<div class="qtk-pips">${Array.from({ length: max }, (_, i) => `<span class="qtk-pip${i < cur ? " on" : ""}${just && i === cur - 1 ? " just" : ""}"></span>`).join("")}</div>`;
  const isMain = (q: QuestDef) => kindOf(q) === "main" && catOf(q) === "main";
  const listOf = (): BookEntry[] => {
    const es = bookEntries(deps.log(), deps.level(), deps.inv).filter((e) => (e.st === "active" || e.st === "ready") && isTracked(e.q.id));
    return es.map((e, i) => ({ e, i })).sort((x, y) => Number(y.e.st === "ready") - Number(x.e.st === "ready") || Number(isMain(y.e.q)) - Number(isMain(x.e.q)) || x.i - y.i).map((x) => x.e);   // รับได้ → เควสหลัก → อื่น
  };
  const toast = (t: string) => { const n = document.createElement("div"); n.className = "qtk-toast"; n.textContent = t; n.style.cssText = "position:fixed;left:50%;top:18%;transform:translateX(-50%);z-index:9999;background:rgba(42,7,9,.94);color:#fbe6a0;font:800 13px Sarabun,sans-serif;padding:7px 14px;border:1.5px solid #c8932f;pointer-events:none"; document.body.appendChild(n); setTimeout(() => n.remove(), 1800); };
  const update = () => {
    const now = Date.now();
    for (const [id, at] of pending) if (now - at > 3500) { pending.delete(id); if (listOf().some((x) => x.q.id === id && x.st === "ready")) toast("รับรางวัลไม่สำเร็จ ลองอีกครั้ง"); }
    const es = listOf(), log = deps.log();
    box.hidden = es.length === 0;
    box.classList.toggle("closed", folded());
    const next = es.map((e) => `${e.q.id}:${e.st}:${progOf(e.q, e.st, log, deps.inv).cur}:${pending.has(e.q.id) ? 1 : 0}`).join("|") + `|${folded()}`;
    if (next !== sig) {
      sig = next;
      const ready = es.filter((e) => e.st === "ready").length;
      const rows = es.map((e) => {
        const q = e.q, r = e.st === "ready", p = progOf(q, e.st, log, deps.inv), k = kindOf(q), prev = lastCur.get(q.id), just = prev !== undefined && p.cur > prev;
        lastCur.set(q.id, p.cur);
        const npc = NPCS[q.npc]?.name ?? "";
        const objTxt = r ? (remoteQ(q) ? "ครบแล้ว กดรับรางวัล" : `กลับไปหา ${npc}`) : objectiveText(q);
        const talk = q.type === "talk", cur = talk ? 0 : p.cur, max = talk ? 1 : p.max;
        const act = r && remoteQ(q) ? `<button type="button" class="qtk-claim" data-claim="${esc(q.id)}">รับ</button>` : (r || hasDest(q)) ? `<img class="qtk-go" src="${IMGQ}qtk_btn_nav.png" alt="นำทาง">` : "";
        return `<div class="qtk-row ${k}${r ? " is-ready" : ""}${pending.has(q.id) ? " leaving" : ""}" data-id="${esc(q.id)}" role="button" tabindex="0" aria-label="${esc(q.name)} ${r ? "รับรางวัลได้" : `ทำแล้ว ${cur} จาก ${max}`}"><span class="qtk-cn tl"></span><span class="qtk-cn br"></span>`
          + `<img class="qtk-seal" src="${IMGQ}qtk_seal_${k}.png" alt=""><span class="qtk-txt"><span class="qtk-kind">${esc(kindLabel(q))}</span><span class="qtk-tt">${esc(q.name)}</span>`
          + `<span class="qtk-obj"><span>${esc(objTxt)}</span>${r ? "" : `<span class="qtk-cnt">${cur}/${max}</span>`}</span>${r ? "" : pips(cur, max, just)}</span>${act}</div>`;
      }).join("");
      box.innerHTML = `<button type="button" class="qtk-qhead" data-fold="1" aria-expanded="${!folded()}" aria-label="พับ/ขยายรายการเควสต์"><img class="qtk-chev" src="${IMGQ}qtk_chevron.png" alt="">เควสต์<span class="qtk-badge"${ready ? "" : " hidden"}>${ready}</span></button><div class="qtk-qframe"><div class="qtk-qbg"></div><div class="qtk-list">${rows}</div></div>`;
      const list = box.querySelector<HTMLElement>(".qtk-list"), rs = list ? Array.from(list.querySelectorAll<HTMLElement>(".qtk-row")) : [];
      if (list && rs.length > 4) list.style.setProperty("--qtk-max", `${Math.ceil(rs[3].offsetTop + rs[3].offsetHeight + 4)}px`);   // เห็นไม่เกิน 4 แถว เกินเลื่อนดูในกรอบ
    }
    if (!box.hidden) place();
  };
  const coins = (btn: HTMLElement) => {
    const b = btn.getBoundingClientRect();
    for (let i = 0; i < 12; i++) {
      const c = document.createElement("span"); c.className = "qtk-coin"; c.style.left = `${b.left + b.width / 2}px`; c.style.top = `${b.top + b.height / 2}px`;
      const a = Math.random() * 6.28, r = 40 + Math.random() * 50; c.style.setProperty("--dx", `${Math.cos(a) * r}px`); c.style.setProperty("--dy", `${Math.sin(a) * r - 30}px`);
      document.body.appendChild(c); setTimeout(() => c.remove(), 750);
    }
  };
  const goTo = (q: QuestDef) => {
    if (ADV_DONE_GOING.has(q.id)) { document.dispatchEvent(new CustomEvent("open-enhance")); return; }   // ตีบวก/หลอม: เปิดหน้าตีบวก
    deps.focus(q.id); deps.navigate(q);
  };
  box.addEventListener("click", (ev) => {
    const t = ev.target as HTMLElement;
    if (t.closest("[data-fold]")) { setFolded(!folded()); sig = ""; update(); return; }
    const cl = t.closest<HTMLElement>("[data-claim]");
    if (cl) {   // รับรางวัล: ฟังก์ชันเดิมของเกม · เหรียญกระจาย · แถวเลื่อนออก · server ยืนยัน = เควสหายจากรายการ · ไม่ยืนยันใน 3.5 วิ = คืนแถว + แจ้ง
      const q = listOf().find((x) => x.q.id === cl.dataset.claim)?.q; if (!q || pending.has(q.id)) return;   // เควสประจำวันไม่อยู่ใน QUESTS: หาจากรายการที่แสดง
      coins(cl); pending.set(q.id, Date.now()); sig = ""; update();
      if (isDailyId(q.id)) deps.claimDaily?.(q.id); else if (deps.claimQuest) deps.claimQuest(q.id); else deps.detail(q);
      setTimeout(() => { sig = ""; update(); }, 3600);
      return;
    }
    const id = t.closest<HTMLElement>("[data-id]")?.dataset.id, e = id ? listOf().find((x) => x.q.id === id) : undefined;
    if (!e || !id) return;
    const q = e.q;
    if (e.st === "ready" || hasDest(q)) goTo(q);   // แถวที่ยังไม่เสร็จ/ปุ่มนำทาง = เดินอัตโนมัติไปหาเป้าหมาย
    else { deps.focus(id); open(); }   // ไม่มีจุดหมาย (ประจำวัน): เปิดสมุดเควสต์ที่เควสนั้น
  });
  box.addEventListener("keydown", (ev) => { if (ev.key === "Enter" && (ev.target as HTMLElement).matches(".qtk-row")) (ev.target as HTMLElement).click(); });
  window.addEventListener("hud-badges-change", () => { if (!box.hidden) place(); });   // ป้าย VIP/กิจกรรมใต้การ์ดโผล่/ย้าย
  window.addEventListener("resize", update);
  setInterval(() => { if (!box.hidden) place(); }, 1500);   // HUD อื่นย้าย/โผล่ (การ์ดตัวละคร ปุ่มแชท) → จัดตำแหน่งใหม่ ไม่ทับ
  return { update };
}
