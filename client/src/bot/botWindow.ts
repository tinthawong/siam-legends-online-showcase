// หน้าต่างบอท (ดีไซน์จากผู้ใช้): สถานะ+เริ่ม/หยุด · ไอเทมที่จะเก็บ · มอนสเตอร์ที่จะโจมตี · สกิลอัตโนมัติ · ยาอัตโนมัติ · ขอบเขตการล่า + ป้ายสถานะลอยบนจอ
// ใช้ช่องตั้งค่าเดิมในหน้าตั้งค่า (bot-potion/bot-pct/bot-sp/bot-sp-pct/bot-skill/bot-radius/bot-ring) เป็นตัวเก็บค่า + ส่ง server เหมือนเดิม — หน้าต่างนี้แค่เป็นหน้าตาใหม่ของค่าเดียวกัน
// ค่าส่วนขยาย (หมวดของ/โหมด/ตีทุกตัว/บัฟอย่างเดียว/เก็บ SP/ไม่จำกัดพื้นที่) อยู่ใน botSettings.ts · ปุ่มเริ่ม/หยุด = กดปุ่ม AUTO จริง (server เป็นผู้ตัดสินเหมือนเดิม)
import { ITEMS } from "../../../shared/items";
import { MOBS } from "../../../shared/game";
import { LOOT_KINDS, kindOf, load, save, type BotExt, type LootKind } from "./botSettings";
import { GEAR_SELL_TYPES } from "../../../shared/vipAutoSell";

export interface BotMobRow { type: string; name: string; level?: number; boss?: boolean; on: boolean }
export interface BotWindowDeps {
  mobs(): BotMobRow[];
  setMob(type: string, on: boolean): void;
  /** ส่งค่าบอทให้ server (main.sendBot) หลังเปลี่ยนค่าส่วนขยาย */
  changed(): void;
  /** บัตร VIP ยังไม่หมดอายุ (ช่องขายของอัตโนมัติใช้ได้เฉพาะ VIP) · ไม่ส่ง = ถือว่าไม่ใช่ VIP */
  vip?(): boolean;
  /** สกิลที่เรียนแล้ว: ใส่ช่อง (บอทใช้ได้) / ไม่ได้ใส่ช่อง (บอทใช้ไม่ได้ · server บังคับ) · ไม่ส่ง/null = ไม่แสดง */
  skills?(): { on: string[]; off: string[] } | null;
}

/** สีอุปกรณ์ที่บอทเลือกเก็บได้: [คุณภาพ, ชื่อ, สีจุด] (ดัชนีคุณภาพ gearRoll · แดงไม่ดรอปจากมอน) */
const QCOL: readonly [number, string, string][] = [[0, "ขาว", "#b9b2a4"], [4, "เขียว", "#3fae4f"], [1, "ฟ้า", "#3f8de0"], [2, "ม่วง", "#9b4fd6"], [3, "ส้ม", "#e8892a"]];
const KIND_LABEL: Record<LootKind, { t: string; d: string }> = {
  use: { t: "ของใช้", d: "ยาและไอเทมใช้งาน" },
  mat: { t: "วัตถุดิบ", d: "ของดรอปจากมอน" },
  tal: { t: "ม้วนคาถาธาตุ", d: "ใส่ธาตุให้อาวุธ" },
  eq: { t: "อุปกรณ์", d: "อาวุธ เกราะ เครื่องประดับ" },
};

const CSS = `
#botw-ov { position: fixed; inset: 0; z-index: 61; display: grid; place-items: center; background: rgba(0,0,0,.6); padding: 8px; }
#botw-ov[hidden] { display: none; }
#botw { --gold:#e8bb5c; --gold2:#a8782a; --gold3:#fbe3a0; --ink:#2a0d10; --paper:#f3e3bd; --red1:#8e2327; --red2:#5e1519; width: min(640px, 100%); height: min(860px, calc(100dvh - 16px)); display: flex; flex-direction: column; overflow: hidden; border-radius: 16px; background: var(--paper); border: 3px solid var(--gold2); box-shadow: 0 0 0 2px var(--red2), 0 18px 50px rgba(0,0,0,.55); color: var(--ink); font-family: var(--font, Sarabun, sans-serif); }
#botw * { box-sizing: border-box; }
#botw button { font-family: inherit; cursor: pointer; touch-action: manipulation; }
#botw .hd { flex: none; height: 60px; background: linear-gradient(180deg,#a82b30,#6e1a1e); border-bottom: 3px solid var(--gold2); display: flex; align-items: center; justify-content: space-between; padding: 0 12px; }
#botw .hd h1 { margin: 0; font-family: Pridi, var(--font-title, serif); font-weight: 600; font-size: 28px; letter-spacing: .04em; line-height: 1.2; background: linear-gradient(#fff6cf,#f3d27c 55%,#c99a3c); -webkit-background-clip: text; background-clip: text; color: transparent; filter: drop-shadow(0 1px 0 #4a0f12); }
#botw .x { flex: none; width: 44px; height: 44px; border-radius: 50%; border: 2px solid var(--gold3); background: radial-gradient(circle at 35% 30%, #d9444a, #8e2327); color: #fff; font-size: 22px; font-weight: 700; line-height: 1; }
#botw .body { flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: 12px; padding: 14px; }
#botw .panel { width: auto; outline: none; position: static; flex: none; border-radius: 12px; background: linear-gradient(#fbf1d6,#f0dfb4); border: 2px solid #c9a55a; box-shadow: inset 0 0 0 2px rgba(255,255,255,.35); padding: 12px 14px; display: flex; flex-direction: column; gap: 10px; }
#botw .sec { flex: none; display: flex; align-items: center; height: 44px; padding: 0 14px; border-radius: 12px; background: linear-gradient(180deg,#a82b30,#6e1a1e); border: 2px solid var(--gold2); box-shadow: inset 0 0 0 2px rgba(251,227,160,.25), 0 3px 0 rgba(0,0,0,.25); }
#botw .sec h2 { margin: 0; font-family: Pridi, var(--font-title, serif); font-weight: 600; font-size: 19px; letter-spacing: .03em; color: var(--gold3); text-shadow: 0 2px 0 #3b0d10; }
#botw .st { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
#botw .pill { display: flex; align-items: center; gap: 8px; height: 42px; padding: 0 16px; border-radius: 10px; background: #3b0d10; border: 2px solid var(--gold2); color: var(--gold3); font-size: 17px; font-weight: 700; }
#botw .dot { position: static; animation: none; box-shadow: none; width: 14px; height: 14px; border-radius: 7px; background: #8a7a58; border: 2px solid #2a0d10; flex: none; }   /* กัน .dot ส่วนกลาง (จุดแจ้งเตือนบนปุ่มเมนู · index.html) ดึงไปมุมกรอบ */
#botw .dot.live { background: #4fd36a; box-shadow: 0 0 8px #4fd36a; }
#botw .big { flex: 1; min-width: 170px; height: 56px; border-radius: 10px; font-size: 20px; font-weight: 700; display: flex; align-items: center; justify-content: center; gap: 8px; }
#botw .gold { background: linear-gradient(#e8bb5c,#b98a30); border: 2px solid #f8dc92; color: var(--ink); }
#botw .stopb { background: linear-gradient(#c4343a,#7a1a1e); border: 2px solid #fbe3a0; color: #fff3c9; }
#botw .stam { display: flex; flex-direction: column; gap: 6px; }
#botw .stam-t { display: flex; justify-content: space-between; gap: 8px; font-size: 15px; color: var(--ink); }
#botw .stam-bar { height: 12px; border-radius: 6px; background: #3b0d10; border: 1px solid var(--gold2); overflow: hidden; }
#botw .stam-bar i { display: block; height: 100%; background: linear-gradient(90deg,#4fd36a,#c8e86a); }
#botw .hn { font-size: 13px; font-weight: 500; color: #6b4a2e; line-height: 1.4; }
#botw .tt { font-size: 16px; font-weight: 700; line-height: 1.3; }
#botw .lb { display: flex; flex-direction: column; min-width: 0; gap: 1px; }
#botw .opt { display: flex; align-items: flex-start; gap: 12px; }
#botw .cb { flex: none; width: 34px; height: 34px; padding: 0; border-radius: 8px; background: #fff8e6; border: 2px solid #7a5a3c; display: flex; align-items: center; justify-content: center; color: transparent; font-size: 20px; font-weight: 700; }
#botw .cb.on { background: linear-gradient(#c4343a,#8e2327); border-color: #fbe3a0; color: #fff; }
#botw .cb:disabled { opacity: .45; }
#botw .hr { flex: none; height: 2px; background: repeating-linear-gradient(90deg,#c9a55a 0 6px,transparent 6px 10px); }
#botw .cg { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 10px; }
#botw .cat { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-radius: 10px; background: #fbf1d6; border: 2px solid #d9bd80; }
#botw .sub { font-family: Pridi, var(--font-title, serif); font-weight: 600; font-size: 17px; color: var(--red2); }
#botw .acc { display: flex; align-items: center; gap: 8px; min-height: 44px; padding: 0 12px; border-radius: 10px; background: #f7e6b4; border: 2px solid #c9a55a; font-size: 15px; color: var(--ink); width: 100%; text-align: left; }
#botw .acc.open { background: #fff8e0; }
#botw .row2 { display: flex; gap: 8px; }
#botw .mini { height: 40px; padding: 0 14px; border-radius: 10px; font-size: 14px; font-weight: 700; background: #f7e6b4; border: 2px solid #c9a55a; color: var(--red2); }
#botw .mini.dng { background: #fbe0d2; border-color: var(--red1); }
#botw .pg { display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 8px; max-height: 360px; overflow-y: auto; }
#botw .pi { display: flex; align-items: center; gap: 8px; min-height: 48px; padding: 6px 8px; border-radius: 10px; background: #e9edf8; border: 2px solid #9aa9d6; }
#botw .pi .cb { width: 28px; height: 28px; font-size: 16px; }
#botw .pn { flex: 1; min-width: 0; font-size: 15px; font-weight: 600; }
#botw .lv { font-size: 13px; color: #6b4a2e; }
#botw .slr { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
#botw .slr.dis { opacity: .5; }
#botw .sl-l { font-size: 15px; font-weight: 600; min-width: 110px; }
#botw .rg { flex: 1; min-width: 120px; height: 44px; accent-color: #a82b30; width: auto; margin: 0; padding: 0; border: 0; background: none; box-shadow: none; }   /* กัน .panel input ส่วนกลาง (ช่องกรอกหน้าเข้าสู่ระบบ) */
#botw .nb { flex: none; min-width: 64px; height: 40px; padding: 0 8px; border-radius: 10px; background: #fffdf5; border: 2px solid var(--gold2); display: flex; align-items: center; justify-content: center; font-size: 16px; font-weight: 700; }
#botw .un { font-size: 14px; font-weight: 600; color: #6b4a2e; }
#botw .two { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; }
#botw .mode { display: flex; align-items: flex-start; gap: 10px; padding: 10px 12px; text-align: left; color: var(--ink); border-radius: 10px; background: #fbf1d6; border: 2px solid #d9bd80; }
#botw .mode.on { background: #fff8e0; border-color: var(--red1); box-shadow: 0 0 0 2px rgba(142,35,39,.3); }
#botw .rd { flex: none; width: 24px; height: 24px; margin-top: 2px; border-radius: 12px; background: #fff8e6; border: 2px solid #7a5a3c; }
#botw .mode.on .rd { border: 7px solid #8e2327; }
#botw .note { display: flex; gap: 10px; align-items: flex-start; padding: 10px 12px; border-radius: 10px; background: #fbe0d2; border: 2px solid var(--red1); color: var(--red2); font-size: 14px; font-weight: 600; line-height: 1.5; }
#botw .foot { flex: none; text-align: center; font-size: 14px; color: #6b4a2e; padding: 2px 0 4px; }
#botw button:focus-visible { outline: 3px solid var(--red1); outline-offset: 2px; }
#bot-cap { position: fixed; z-index: 4; left: 50%; transform: translateX(-50%); top: calc(48px + env(safe-area-inset-top)); display: flex; align-items: center; gap: 10px; height: 44px; padding: 0 4px 0 14px; border-radius: 22px; background: #3b0d10; border: 2px solid #e8bb5c; color: #fbe3a0; font: 700 14px var(--font, sans-serif); box-shadow: 0 6px 16px rgba(0,0,0,.5); white-space: nowrap; }
#bot-cap[hidden] { display: none; }
#bot-cap .dot { width: 12px; height: 12px; border-radius: 6px; background: #4fd36a; box-shadow: 0 0 8px #4fd36a; }
#bot-cap .sep { width: 2px; height: 20px; background: #a8782a; }
#bot-cap .mn { position: relative; flex: none; width: 26px; height: 26px; margin: 0 2px 0 -4px; padding: 0; border-radius: 13px; border: 1px solid #a8782a; background: rgba(255,255,255,.06); color: #fbe3a0; font: 700 13px/1 var(--font, sans-serif); cursor: pointer; touch-action: manipulation; }
#bot-cap .mn::before { content: ""; position: absolute; inset: -10px -6px; }
#bot-cap.min { padding: 0; gap: 0; width: 34px; height: 34px; justify-content: center; border-radius: 17px; cursor: pointer; }
#bot-cap.min > :not(.dot) { display: none; }
#bot-cap.min .dot { margin: 0; animation: botcap-pulse 1.6s ease-in-out infinite; }
@keyframes botcap-pulse { 50% { opacity: .45; } }   /* ย่อแล้วยังเห็นว่าบอททำงานอยู่ (จุดเขียวกะพริบ) · แตะเพื่อขยาย */
#bot-cap button { height: 36px; padding: 0 16px; border-radius: 18px; border: 2px solid #fbe3a0; background: linear-gradient(#c4343a,#7a1a1e); color: #fff3c9; font: 700 14px var(--font, sans-serif); cursor: pointer; touch-action: manipulation; }
/* ป้ายบอทกำลังล่าบนมือถือ: เล็กลงไม่ให้รก (แนวนอนจอเตี้ยเล็กสุด · แนวตั้งเล็กลงเล็กน้อย) */
@media (pointer: coarse) and (max-height: 520px) { #bot-cap { top: calc(30px + env(safe-area-inset-top)); gap: 6px; height: 26px; padding: 0 3px 0 10px; border-width: 1px; border-radius: 13px; font-size: 11px; box-shadow: 0 3px 8px rgba(0,0,0,.45); } #bot-cap .dot { width: 8px; height: 8px; border-radius: 4px; box-shadow: 0 0 5px #4fd36a; } #bot-cap .sep { width: 1px; height: 12px; } #bot-cap button { position: relative; height: 20px; padding: 0 10px; border-width: 1px; border-radius: 10px; font-size: 11px; } #bot-cap button::before { content: ""; position: absolute; inset: -10px -6px; } }   /* พื้นที่กดยังกว้างพอ (≥ 40px) แม้ปุ่มเล็ก */
@media (max-width: 560px) and (min-height: 521px) { #bot-cap { height: 34px; gap: 8px; padding: 0 3px 0 11px; font-size: 12px; } #bot-cap button { height: 26px; padding: 0 12px; font-size: 12px; } }
@media (max-width: 560px) { #botw .hd h1 { font-size: 24px; } #botw .big { min-width: 100%; } #botw .sl-l { min-width: 0; width: 100%; } }

#botw-ov.bt-ov{--cream:#f9eed1;--card:#fff8e6;--ink:#3a1d12;--ink2:#7a5a40;--tan2:#b8935a;--rd:#7d1812;--rd2:#a5271f;--gold:#e8b84a;--gold2:#ffd97a;--goldd:#a67a22;color-scheme:light;
 --fh:Sarabun,"Noto Sans Thai",Tahoma,sans-serif;--fb:Sarabun,"Noto Sans Thai",Tahoma,sans-serif;
 position:fixed;inset:0;z-index:61;display:grid;place-items:center;padding:8px max(8px,env(safe-area-inset-left,0px));background:transparent;color:var(--ink);font:15px/1.45 var(--fb);-webkit-font-smoothing:antialiased;text-align:left}
#botw-ov.bt-ov[hidden]{display:none}
#botw-ov.bt-ov *{box-sizing:border-box}
#botw-ov.bt-ov button{margin:0;width:auto;max-width:none;height:auto;text-shadow:none;letter-spacing:normal;text-transform:none;-webkit-text-stroke:0;-webkit-tap-highlight-color:transparent;font-family:var(--fb)}
#botw-ov.bt-ov input,#botw-ov.bt-ov select{margin:0;box-shadow:none}
#botw-ov.bt-ov button{font:inherit;color:inherit}
#botw-ov.bt-ov .bt-stage{max-width:900px;margin:0 auto;position:relative}
#botw-ov.bt-ov .bt-modal{--bw:72px;position:relative;border:var(--bw) solid transparent;filter:drop-shadow(0 10px 22px #0005);display:flex;flex-direction:column;height:min(640px,calc(100dvh - 84px));min-height:0}
#botw-ov.bt-ov .bt-modal::after{content:"";position:absolute;inset:calc(-1*var(--bw));border:var(--bw) solid transparent;border-image:url(/ui/questbook2/frame.webp) 144 / var(--bw) round;pointer-events:none;z-index:5}
#botw-ov.bt-ov .bt-in{position:relative;margin:calc(var(--bw)*-.5);border-radius:6px;background:var(--cream);overflow:hidden;flex:1;min-height:0;display:flex;flex-direction:column}
#botw-ov.bt-ov .bt-hd{position:relative;flex:none;display:flex;align-items:center;gap:10px;padding:8px calc(var(--bw)*.62) 8px calc(var(--bw)*.62);min-height:56px;background:linear-gradient(180deg,#9a1c15,#7a130e);border-bottom:2px solid #5a0c08;box-shadow:inset 0 -2px 0 #c0392b55}
#botw-ov.bt-ov .bt-ttl{font:700 26px/1 Pridi,serif;color:#fff3d0;text-shadow:0 2px 0 #4a0d09;white-space:nowrap}
#botw-ov.bt-ov .bt-cur{margin-left:auto;display:flex;gap:8px;margin-right:46px}
#botw-ov.bt-ov .bt-pill{display:inline-flex;align-items:center;gap:7px;padding:3px 16px 3px 10px;min-height:32px;border-radius:999px;background:#7a130e;border:2px solid #d8a14a;font:700 16px Pridi,serif;color:#fff3d0;font-variant-numeric:tabular-nums;box-shadow:inset 0 2px 4px #0006}
#botw-ov.bt-ov .bt-pill svg,#botw-ov.bt-ov .bt-pill .bt-ic{width:24px;height:24px;object-fit:contain;flex:none}
#botw-ov.bt-ov .bt-x{z-index:6;position:absolute;right:calc(var(--bw)*.1);top:calc(var(--bw)*.08);width:40px;height:40px;border:0;padding:0;background:url(/ui/questbook2/close.webp) center/contain no-repeat;cursor:pointer;image-rendering:pixelated;filter:drop-shadow(0 3px 4px #0009);transition:transform .15s,filter .15s}
#botw-ov.bt-ov .bt-x:hover{transform:scale(1.08) rotate(6deg);filter:brightness(1.15) drop-shadow(0 3px 4px #0009)}
@keyframes btPulse{50%{transform:scale(1.25)}}
@keyframes btGlow{50%{box-shadow:0 0 10px #ffd97a}}
#botw-ov.bt-ov .bt-btn{cursor:pointer;white-space:nowrap;border-radius:9px;padding:0 18px;min-height:36px;font:700 14.5px Pridi,serif;border:2px solid var(--goldd);display:inline-flex;align-items:center;justify-content:center;gap:6px;transition:.15s;background:linear-gradient(#fff6dc,#f0d48a);color:#6b2a14;box-shadow:0 2px 0 #a67a22aa}
#botw-ov.bt-ov .bt-btn:hover{filter:brightness(1.06)}
#botw-ov.bt-ov .bt-btn:active{transform:translateY(2px);box-shadow:none}
#botw-ov.bt-ov .bt-btn.bt-pri{margin-left:auto;min-width:170px;min-height:40px;font-size:16px;border-color:var(--gold2);background:linear-gradient(#d23a2f,#8a1912);color:#fff3d0;box-shadow:0 3px 0 #3a0d09,0 0 14px #e8b84a55}
#botw-ov.bt-ov .bt-btn[disabled]{cursor:not-allowed;filter:none;background:#e4d7b8;border-color:#cbb98c;color:#9a8a6a;box-shadow:none;transform:none}
#botw-ov.bt-ov .bt-btn svg{width:16px;height:16px}
#botw-ov.bt-ov button,#botw-ov.bt-ov input,#botw-ov.bt-ov select{font-family:var(--fb)}
#botw-ov.bt-ov .bt-stage{max-width:780px}
#botw-ov.bt-ov .bt-modal{height:min(720px,calc(100dvh - 84px))}
#botw-ov.bt-ov .bt-hd{justify-content:center;padding:10px 60px}
#botw-ov.bt-ov .bt-ttl{font:800 26px/1.2 var(--fh);color:#ffe9a8;text-shadow:0 2px 0 #3a0d09;text-align:center}
#botw-ov.bt-ov .bt-bd{flex:1;min-height:0;overflow-y:auto;padding:14px 16px 18px;background:linear-gradient(#f9eed1d4,#f9eed1d4),var(--cream) url(/ui/questbook2/paper.webp) 0 0/360px 360px;display:flex;flex-direction:column;gap:14px;scrollbar-width:thin;scrollbar-color:#b08a55 #e6d2a2}
#botw-ov.bt-ov .bt-sc{display:flex;flex-direction:column;gap:10px;min-width:0}
#botw-ov.bt-ov .bt-card{border:2px solid #d3b97f;border-radius:14px;background:linear-gradient(#fbf1d6,#f4e4b8);padding:12px 14px;display:flex;flex-direction:column;gap:10px;box-shadow:0 2px 0 #c9a45a55}
#botw-ov.bt-ov .bt-sh{font:800 18px/1.3 var(--fh);color:#ffe9a8;padding:7px 18px;border:2px solid #d8a14a;border-radius:12px;background:linear-gradient(#a5271f,#7a130e);box-shadow:inset 0 0 0 2px #5a0f0a,0 2px 0 #3a0d09;text-shadow:0 1px 0 #3a0d09}
#botw-ov.bt-ov .bt-st{display:grid;grid-template-columns:1fr 1fr;gap:12px;align-items:end}
#botw-ov.bt-ov .bt-st small{display:block;font:600 14px var(--fb);color:var(--ink2);margin-bottom:3px}
#botw-ov.bt-ov .bt-pill{display:flex;align-items:center;gap:8px;min-height:50px;border-radius:12px;border:2px solid #a5271f;background:#3a0d09;color:#ffe9a8;padding:0 14px;font:800 19px var(--fh)}
#botw-ov.bt-ov .bt-pill i{width:12px;height:12px;border-radius:50%;background:#9a8a70}
#botw-ov.bt-ov .bt-pill.bt-on i{background:#4be07a;box-shadow:0 0 8px #4be07a}
#botw-ov.bt-ov .bt-btn.bt-pri{margin:0;min-height:50px;font-size:20px;width:100%}
#botw-ov.bt-ov .bt-sb{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:14px}
#botw-ov.bt-ov .bt-sb b{font:800 16px var(--fh);color:var(--rd)}
#botw-ov.bt-ov .bt-bar{height:14px;border-radius:99px;background:#3a0d09;border:2px solid #7a130e;overflow:hidden}
#botw-ov.bt-ov .bt-bar i{display:block;height:100%;background:linear-gradient(90deg,#3fcf6a,#c4e65a);border-radius:99px;transition:width .4s}
#botw-ov.bt-ov .bt-hint{font-size:13px;color:var(--ink2);line-height:1.6}
#botw-ov.bt-ov .bt-ck{display:flex;align-items:flex-start;gap:12px;cursor:pointer;padding:10px 12px;border:2px solid #d3b97f;border-radius:12px;background:#fff6dc;min-width:0;text-align:left;width:100%}
#botw-ov.bt-ov .bt-ck:hover{border-color:#a5271f}
#botw-ov.bt-ov .bt-ck b{display:block;font:800 17px/1.3 var(--fh);color:#3a1a0c}
#botw-ov.bt-ov .bt-ck span.bt-d{display:block;font-size:13px;color:var(--ink2);line-height:1.5}
#botw-ov.bt-ov .bt-bx{flex:none;width:30px;height:30px;border-radius:7px;border:2.5px solid #7a5a35;background:#fffaf0;display:grid;place-items:center;margin-top:1px}
#botw-ov.bt-ov .bt-ck[aria-checked=true] .bt-bx{background:linear-gradient(#c0332a,#8a1912);border-color:#ffd97a;box-shadow:0 0 0 2px #7a130e}
#botw-ov.bt-ov .bt-ck[aria-checked=true] .bt-bx::after{content:"✓";color:#fff;font:800 19px/1 var(--fb)}
#botw-ov.bt-ov .bt-ck.bt-rd .bt-bx{border-radius:50%}
#botw-ov.bt-ov .bt-ck.bt-rd[aria-checked=true]{border-color:#a5271f;background:#fffaea;box-shadow:0 0 0 2px #a5271f33}
#botw-ov.bt-ov .bt-ck.bt-rd[aria-checked=true] .bt-bx{background:#fffaf0;border-color:#a5271f;box-shadow:none}
#botw-ov.bt-ov .bt-ck.bt-rd[aria-checked=true] .bt-bx::after{content:"";width:14px;height:14px;border-radius:50%;background:#a5271f}
#botw-ov.bt-ov .bt-g2{display:grid;grid-template-columns:1fr 1fr;gap:10px}
#botw-ov.bt-ov .bt-lb{font:800 16px var(--fh);color:#7a130e}
#botw-ov.bt-ov .bt-dsh{border-top:2px dashed #cdb27a}
#botw-ov.bt-ov .bt-acc{border:2px solid #d3b97f;border-radius:12px;background:#f6e3b0;overflow:hidden}
#botw-ov.bt-ov .bt-acc>button{width:100%;display:flex;align-items:center;gap:10px;padding:12px 14px;border:0;background:none;cursor:pointer;text-align:left;font:800 17px var(--fh);color:#3a1a0c;min-height:48px}
#botw-ov.bt-ov .bt-acc>button small{font:500 14px var(--fb);color:var(--ink2)}
#botw-ov.bt-ov .bt-acc>button::before{content:"▸";font-size:12px;color:#5a2410;transition:transform .2s}
#botw-ov.bt-ov .bt-acc.bt-open>button::before{transform:rotate(90deg)}
#botw-ov.bt-ov .bt-acc .bt-it{display:none;padding:2px 12px 12px;flex-wrap:wrap;gap:6px}
#botw-ov.bt-ov .bt-acc.bt-open .bt-it{display:flex}
#botw-ov.bt-ov .bt-chip{cursor:pointer;border:2px solid #b8935a;border-radius:99px;background:#fff6dc;padding:2px 12px;min-height:32px;font:600 13.5px var(--fb);color:#3a1a0c}
#botw-ov.bt-ov .bt-chip.bt-on{background:#a5271f;color:#fff;border-color:#ffd97a}
#botw-ov.bt-ov .bt-sel{min-height:40px;border-radius:10px;border:2px solid #7a130e;background:#3a0d09;color:#ffe9a8;padding:0 12px;font:700 15px var(--fb);width:max-content;max-width:100%}
#botw-ov.bt-ov .bt-rar{display:flex;gap:8px;flex-wrap:wrap}
#botw-ov.bt-ov .bt-rar button{cursor:pointer;border:2px solid transparent;border-radius:10px;padding:0 14px;min-height:42px;font:700 15px var(--fb);color:#2a1a0c;background:var(--c);opacity:.45}
#botw-ov.bt-ov .bt-rar button.bt-on{opacity:1;border-color:#5a2410;box-shadow:0 2px 0 #5a241088}
#botw-ov.bt-ov .bt-rar button.bt-on::before{content:"✓ "}
#botw-ov.bt-ov .bt-mon{display:grid;grid-template-columns:1fr 1fr;gap:10px}
#botw-ov.bt-ov .bt-qg{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:6px}
#botw-ov.bt-ov .bt-mon .bt-ck{background:#e8ecfa;border-color:#a9b4e0;align-items:center;padding:8px 10px}
#botw-ov.bt-ov .bt-mon .bt-ck>span:last-child{flex:1;min-width:0}
#botw-ov.bt-ov .bt-mon .bt-ck b{font:700 15.5px var(--fb);display:flex;justify-content:space-between;gap:6px}
#botw-ov.bt-ov .bt-mon .bt-ck em{font:500 13px var(--fb);color:var(--ink2);font-style:normal}
#botw-ov.bt-ov .bt-mon .bt-ck[aria-checked=true]{background:#fff0d0;border-color:#a5271f}
#botw-ov.bt-ov .bt-mon .bt-bx{width:28px;height:28px;margin:0}
#botw-ov.bt-ov .bt-hid{opacity:.5;pointer-events:none}
#botw-ov.bt-ov .bt-sl{display:flex;align-items:center;gap:12px;flex-wrap:nowrap;font-size:14px;color:var(--ink2)}
#botw-ov.bt-ov .bt-sl label{white-space:nowrap}
#botw-ov.bt-ov .bt-sl.bt-off{opacity:.55;pointer-events:none}
#botw-ov.bt-ov input[type=range]{flex:1;min-width:0;height:28px;-webkit-appearance:none;appearance:none;background:none}
#botw-ov.bt-ov input[type=range]::-webkit-slider-runnable-track{height:8px;border-radius:9px;background:linear-gradient(#d9c8a0,#e9dcb8);border:1px solid #b8935a}
#botw-ov.bt-ov input[type=range]::-moz-range-track{height:8px;border-radius:9px;background:#e0cfa5;border:1px solid #b8935a}
#botw-ov.bt-ov input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:24px;height:24px;border-radius:50%;background:radial-gradient(#ffe9a0,#d8a14a);border:3px solid #a5271f;margin-top:-9px;box-shadow:0 2px 0 #3a0d09}
#botw-ov.bt-ov input[type=range]::-moz-range-thumb{width:18px;height:18px;border-radius:50%;background:#ffd97a;border:3px solid #a5271f}
#botw-ov.bt-ov .bt-num{width:72px;min-height:42px;border:2px solid #b8935a;border-radius:10px;background:#fffdf3;text-align:center;font:800 18px var(--fh);color:#3a1a0c}
#botw-ov.bt-ov .bt-u{font-size:14px}
#botw-ov.bt-ov .bt-warn{border:2px solid #a5271f;border-radius:10px;background:#fbdcd2;color:#7a130e;padding:8px 12px;font:600 14px/1.6 var(--fb)}
#botw-ov.bt-ov .bt-ft{text-align:center;font-size:13px;color:var(--ink2)}
#botw-ov.bt-ov .bt-tw{display:flex;flex-direction:column;gap:14px}
@media(max-width:700px) and (min-height:521px){
#botw-ov.bt-ov .bt-modal{--bw:48px;height:calc(100dvh - 76px)}
#botw-ov.bt-ov .bt-hd{padding:6px 50px}
#botw-ov.bt-ov .bt-ttl{font-size:20px}
#botw-ov.bt-ov .bt-bd{padding:12px 10px 16px}
#botw-ov.bt-ov .bt-sh{font-size:16px}
#botw-ov.bt-ov .bt-st{grid-template-columns:1fr}
#botw-ov.bt-ov .bt-st>div:last-child{order:-1}
#botw-ov.bt-ov .bt-g2,#botw-ov.bt-ov .bt-mon{grid-template-columns:1fr}
#botw-ov.bt-ov .bt-card{padding:10px}
#botw-ov.bt-ov .bt-sl{flex-wrap:wrap}
#botw-ov.bt-ov .bt-sl label{width:100%}
#botw-ov.bt-ov .bt-num{width:64px}
}
@media(max-height:520px){
#botw-ov.bt-ov .bt-stage{max-width:100%}
#botw-ov.bt-ov .bt-modal{--bw:36px;height:calc(100dvh - 48px)}
#botw-ov.bt-ov .bt-hd{padding:3px 44px;min-height:32px}
#botw-ov.bt-ov .bt-ttl{font-size:16px}
#botw-ov.bt-ov .bt-x{width:26px;height:26px}
#botw-ov.bt-ov .bt-bd{padding:8px 10px 10px;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:start;gap:10px}
#botw-ov.bt-ov .bt-tw{gap:10px;min-width:0}
#botw-ov.bt-ov .bt-tw:first-child{grid-row:1/span 3}
#botw-ov.bt-ov .bt-tw:not(:first-child){grid-column:2}
#botw-ov.bt-ov .bt-g2,#botw-ov.bt-ov .bt-mon{grid-template-columns:minmax(0,1fr)}
#botw-ov.bt-ov .bt-sl{flex-wrap:wrap}
#botw-ov.bt-ov .bt-sl label{width:100%}
#botw-ov.bt-ov .bt-sh{font-size:14px;padding:4px 12px}
#botw-ov.bt-ov .bt-card{padding:8px 10px;gap:6px}
#botw-ov.bt-ov .bt-ck{padding:6px 8px}
#botw-ov.bt-ov .bt-ck b{font-size:14px}
#botw-ov.bt-ov .bt-ck span.bt-d{font-size:11.5px}
#botw-ov.bt-ov .bt-bx{width:24px;height:24px}
#botw-ov.bt-ov .bt-btn.bt-pri{min-height:38px;font-size:16px}
#botw-ov.bt-ov .bt-pill{min-height:38px;font-size:15px}
#botw-ov.bt-ov .bt-hint,#botw-ov.bt-ov .bt-sb{font-size:11.5px}
#botw-ov.bt-ov .bt-mon{gap:6px}
#botw-ov.bt-ov .bt-rar button{min-height:32px;font-size:13px;padding:0 10px}
#botw-ov.bt-ov .bt-lb{font-size:14px}
#botw-ov.bt-ov .bt-warn{font-size:12px;padding:4px 8px}
#botw-ov.bt-ov .bt-ft{grid-column:1/-1}
}
#botw-ov.bt-ov .bt-stage{width:min(780px,100%);margin:0}
#botw-ov.bt-ov .bt-modal{height:min(720px,calc(100dvh - 40px))}
#botw-ov.bt-ov .bt-acc .bt-it button.bt-all{background:#e4f6d4;border-color:#2f7a45;color:#1d5a2a}
#botw-ov.bt-ov .bt-acc .bt-it button.bt-none{background:#fbe0d2;border-color:#a5271f;color:#7a130e}
#botw-ov.bt-ov .bt-acc .bt-it{max-height:280px;overflow-y:auto}
#botw-ov.bt-ov .bt-num{width:72px;padding:0}
#botw-ov.bt-ov .bt-mon .bt-ck b{align-items:center}
#botw-ov.bt-ov .bt-mn{display:flex;align-items:center;gap:8px;min-width:0}
#botw-ov.bt-ov .bt-mi{flex:none;width:48px;height:48px;margin:-6px 0;object-fit:contain;image-rendering:pixelated;filter:drop-shadow(0 2px 1px #0003)}
@media(max-height:520px){#botw-ov.bt-ov .bt-mi{width:28px;height:28px}}
@media(max-width:700px) and (min-height:521px){#botw-ov.bt-ov .bt-modal{height:calc(100dvh - 24px)}}
@media(max-height:520px){#botw-ov.bt-ov{padding:4px} #botw-ov.bt-ov .bt-modal{height:calc(100dvh - 14px)}}
`;

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text?: string, parent?: HTMLElement) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; parent?.appendChild(e); return e; };
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T | null;
const fmtTime = (s: number) => [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map((n) => String(n).padStart(2, "0")).join(":");

export function mountBotWindow(deps: BotWindowDeps) {
  const st = el("style"); st.textContent = CSS; document.head.appendChild(st);
  const ov = el("div"); ov.id = "botw-ov"; ov.className = "bt-ov"; ov.hidden = true; document.body.appendChild(ov);
  const win = el("div", "bt-stage", undefined, ov); win.setAttribute("role", "dialog"); win.setAttribute("aria-label", "ตั้งค่าบอท");
  const cap = el("div"); cap.id = "bot-cap"; cap.hidden = true; document.body.appendChild(cap);

  let ext: BotExt = load();
  const open = new Set<LootKind>();   // หมวดที่กางรายการไอเทมอยู่ (หน้าต่างนี้เท่านั้น)
  let runSince = 0, kills = 0;
  const autoBtn = () => $("auto-btn");
  const isRunning = () => autoBtn()?.getAttribute("aria-pressed") === "true";
  // สตามิน่าบอท (server ส่ง bot_stamina → GameScene → event "bot-stamina") · นับถอยหลังเองระหว่างบอททำงาน
  let stam: { leftMs: number; limitMs: number; at: number } | null = null;
  document.addEventListener("bot-stamina", (e) => { const d = (e as CustomEvent<{ leftMs: number; limitMs: number }>).detail; stam = { leftMs: d.leftMs, limitMs: d.limitMs, at: Date.now() }; if (!ov.hidden) render(); });
  const stamLeft = (): number | null => (stam ? Math.max(0, stam.leftMs - (isRunning() ? Date.now() - stam.at : 0)) : null);
  const fmtHm = (ms: number) => { const m = Math.floor(ms / 60_000); return `${Math.floor(m / 60)} ชม. ${m % 60} นาที`; };
  const commit = () => { save(ext); deps.changed(); render(); };

  // ---- ควบคุมช่องเดิมในหน้าตั้งค่า (เป็นตัวเก็บค่า): ตั้งค่าแล้วยิง change ให้ main ส่ง server + บันทึก
  const getChk = (id: string) => $<HTMLInputElement>(id)?.checked ?? false;
  const setChk = (id: string, v: boolean) => { const e = $<HTMLInputElement>(id); if (e && e.checked !== v) { e.checked = v; e.dispatchEvent(new Event("change")); } };
  const getNum = (id: string, d: number) => Number($<HTMLInputElement>(id)?.value ?? d);
  const setNum = (id: string, v: number) => { const e = $<HTMLInputElement>(id); if (e) { e.value = String(v); e.dispatchEvent(new Event("input")); e.dispatchEvent(new Event("change")); } };

  const itemsOf = (k: LootKind) => Object.entries(ITEMS).filter(([, d]) => d.kind !== "quest" && !(d.card && d.charBound) && kindOf(d) === k).map(([id, d]) => ({ id, name: d.name })).sort((a, b) => a.name.localeCompare(b.name, "th"));   // การ์ดผูกตัวละคร (_cb จากแลกผง) ไม่ดรอป ไม่ต้องอยู่ในรายการเก็บของ

  // ---------- หน้าตาตามต้นแบบ siam_bot_settings.html (2026-10-19) · คลาส bt- ใต้ #botw-ov.bt-ov · ค่าและที่เก็บค่าเดิมทั้งหมด ----------
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
  const ck = (k: string, t: string, d: string, on: boolean, rd = false) => `<div class="bt-ck${rd ? " bt-rd" : ""}" role="${rd ? "radio" : "checkbox"}" tabindex="0" aria-checked="${on}" data-k="${esc(k)}"><span class="bt-bx"></span><span><b>${t}</b>${d ? `<span class="bt-d">${d}</span>` : ""}</span></div>`;
  /** รายชื่อสกิลที่บอทใช้ได้/ไม่ได้ (ไม่ได้ใส่ช่อง) · ช่องโจมตี 6 บัฟ 2 (shared/skillLoadout.ts) */
  const skRows = () => {
    const s = deps.skills?.();
    if (!s) return "";
    return `<div class="bt-d" data-sk="on"><b>สกิลที่บอทใช้:</b> ${s.on.length ? s.on.map(esc).join(", ") : "-"}</div>${s.off.length ? `<div class="bt-warn" data-sk="off">ไม่ได้ใส่ช่อง บอทใช้ไม่ได้: ${s.off.map(esc).join(", ")} · ใส่ช่องได้ในหน้าต่างสกิล (ปุ่ม "ใส่ช่องสกิล")</div>` : ""}`;
  };
  const sl = (k: string, lab: string, v: number, on: boolean, min: number, max: number, step: number, unit: string) => `<div class="bt-sl${on ? "" : " bt-off"}"><label>${lab}</label><input type="range" min="${min}" max="${max}" step="${step}" value="${v}" data-s="${k}" aria-label="${esc(lab)}"><input class="bt-num" data-n="${k}" value="${v}" inputmode="numeric" aria-label="${esc(lab)}"><span class="bt-u">${unit}</span></div>`;
  const POT: [string, string, string][] = [["small_first", "เล็กก่อน → ใหญ่", "ใช้ขวดเล็กจนหมดก่อน แล้วค่อยใช้ขวดใหญ่"], ["big_first", "ใหญ่ก่อน → เล็ก", "ใช้ขวดที่ฟื้นมากสุดก่อน (โถยา → พิเศษ → ใหญ่) แล้วค่อยใช้ขวดเล็ก"], ["small", "เฉพาะขวดเล็ก", "ไม่แตะขวดใหญ่ (เก็บไว้ใช้เอง)"], ["big", "เฉพาะขวดใหญ่", "ใช้เฉพาะขวดใหญ่"]];
  const radius = () => Math.max(4, Math.min(30, getNum("bot-radius", 12)));

  function render() {
    const bd0 = win.querySelector<HTMLElement>(".bt-bd"), top = bd0?.scrollTop ?? 0;
    const run = isRunning();
    const vip = deps.vip?.() ?? false;
    const stamHtml = stam ? (() => { const left = stamLeft() ?? 0, pct = stam!.limitMs > 0 ? Math.round((left / stam!.limitMs) * 100) : 0; return `<div class="bt-sb"><b>สตามิน่าบอทวันนี้</b><span>เหลือ ${fmtHm(left)} / ${fmtHm(stam!.limitMs)}</span></div><div class="bt-bar"><i style="width:${pct}%"></i></div>${left <= 0 ? `<div class="bt-hint">หมดแล้ววันนี้ · บอทยังทำงานได้ แต่ไม่ได้รับ EXP และไอเท็มจากมอน/บอสในแมพ จนถึง 05:00</div>` : ""}`; })() : "";
    const groups = LOOT_KINDS.map((k) => { const list = itemsOf(k), off = list.filter((i) => ext.off.includes(i.id)).length; return { k, list, off }; });
    const accs = groups.map(({ k, list, off }) => `<div class="bt-acc${open.has(k) ? " bt-open" : ""}"><button type="button" data-a="${k}">${KIL(k)} <small>· เก็บ ${list.length - off}/${list.length}</small></button><div class="bt-it">${open.has(k) ? `<button type="button" class="bt-chip bt-all" data-allk="${k}">✓ เก็บทั้งหมด</button><button type="button" class="bt-chip bt-none" data-nonek="${k}">✕ ไม่เก็บเลย</button>${list.map((i) => `<button type="button" class="bt-chip${ext.off.includes(i.id) ? "" : " bt-on"}" data-i="${esc(i.id)}">${esc(i.name)}</button>`).join("")}` : ""}</div></div>`).join("");
    const mobs = deps.mobs();
    const mobImg = (type: string) => { const s = (MOBS[type] as { sheet?: string } | undefined)?.sheet; return s ? `<img class="bt-mi" src="/sprites/monsters/${esc(s)}/walk_0.png" alt="" onerror="this.style.visibility='hidden'">` : ""; };   // รูปมอน (เฟรมแรกท่าเดิน)
    const mobHtml = mobs.length ? mobs.map((m) => ck(`mo:${m.type}`, `<span class="bt-mn">${mobImg(m.type)}${m.boss ? "▲ " : ""}${esc(m.name)}</span>${m.level ? `<em>Lv.${m.level}</em>` : ""}`, "", m.on)).join("") : `<div class="bt-hint">แมพนี้ไม่มีมอนสเตอร์</div>`;
    win.innerHTML = `<div class="bt-modal"><div class="bt-in"><header class="bt-hd"><div class="bt-ttl">ตั้งค่าบอท</div><button type="button" class="bt-x" data-close aria-label="ปิด"></button></header><div class="bt-bd">
      <div class="bt-tw"><div class="bt-card"><div class="bt-st"><div><small>สถานะตอนนี้</small><div class="bt-pill${run ? " bt-on" : ""}"><i></i>${run ? "กำลังทำงาน" : "หยุดอยู่"}</div></div><button type="button" class="bt-btn bt-pri" data-go>${run ? "หยุดบอท" : "เริ่มบอท"}</button></div>
        ${stamHtml}<div class="bt-hint">บอทตีมอนในวงรอบจุดที่กดเริ่ม · เดินเองหรือกด AUTO อีกครั้งเพื่อหยุด · สตามิน่าบอทรีเซ็ต 05:00 · ออกเกมขณะบอทอยู่ = บอทออฟไลน์ต่อ (สตามิน่าหมด = ไม่ได้ EXP/ไอเท็ม)</div></div>
      <div class="bt-sh">ไอเทมที่จะเก็บ</div><div class="bt-card"><div class="bt-g2">${LOOT_KINDS.map((k) => ck(`c:${k}`, KIL(k), KIND_LABEL[k].d, ext.kinds[k])).join("")}</div>
        <div class="bt-lb">อุปกรณ์ตามสี <small>(เก็บเฉพาะสีที่ติ๊ก)</small></div><div class="bt-qg">${QCOL.map(([q, n, c]) => ck(`q:${q}`, `<span style="color:${c}">●</span> ${n}`, "", ext.colors.includes(q))).join("")}</div>
        <div class="bt-lb">เลือกทีละชิ้น</div>${accs}
        <div class="bt-dsh"></div>
        <div class="bt-g2">${ck("m:loot", "เก็บของก่อน", "เก็บของที่ดรอปให้หมดก่อนตีตัวต่อไป", ext.mode === "loot", true)}${ck("m:exp", "เอาค่า EXP ก่อน", "สู้ต่อจนมอนในวงหมด แล้วค่อยเก็บของ", ext.mode === "exp", true)}</div>
        <div class="bt-dsh"></div><div${vip ? "" : ' style="opacity:.55" aria-disabled="true"'}>${ck("vloot", "เก็บของอัตโนมัติ (VIP)", vip ? "ของที่ดรอปให้เราเข้ากระเป๋าทันที ไม่ต้องเดินก้มเก็บ (ใช้ตัวกรองเก็บของด้านบน) · กระเป๋าเต็มหรือของที่ตั้งไม่เก็บ จะหล่นพื้นตามปกติ" : "เฉพาะ VIP", vip && ext.autoLoot)}
        ${ck("sell", "ขายของอัตโนมัติ (VIP)", vip ? "วัตถุดิบที่แม่ค้ายารับซื้อ เก็บแล้วขายเป็นเบี้ยทันทีในราคาร้าน ไม่เข้ากระเป๋า · ไม่ขายของที่ล็อกไว้และของที่เควสเก็บของยังต้องใช้" : "เฉพาะ VIP", vip && ext.autoSell)}
        <div class="bt-lb">ขายอุปกรณ์อัตโนมัติด้วย <small>(ติ๊กสีที่จะขาย · ไม่ติ๊ก = ไม่ขายอุปกรณ์)</small></div><div class="bt-qg">${QCOL.map(([q, n, c]) => ck(`sq:${q}`, `<span style="color:${c}">●</span> ${n}`, "", vip && ext.sellQs.includes(q))).join("")}</div>
        <div class="bt-lb">ประเภทอุปกรณ์ที่ขาย</div><div class="bt-qg">${GEAR_SELL_TYPES.map((t) => ck(`st:${t.k}`, esc(t.t), "", ext.sellTypes.includes(t.k))).join("")}</div>
        <div class="bt-hint">ขายอุปกรณ์ที่เพิ่งดรอปในราคาเดียวกับขายเองที่แม่ค้ายา (ต้องเปิด "ขายของอัตโนมัติ" ด้วย) · ไม่ขายสีแดง ของที่ล็อกไว้ ของผูกตัวละคร และของในกระเป๋าที่มีอยู่แล้ว (ตีบวก/ใส่การ์ด/สวมอยู่ ไม่โดนขาย)</div></div></div></div>
      <div class="bt-tw"><div class="bt-sh">มอนสเตอร์ที่จะโจมตี</div><div class="bt-card">${ck("all", "โจมตีทุกตัว", "ตีมอนทุกชนิดในวง ไม่สนว่าจะติ๊กชนิดไหนไว้", ext.atkAll)}<div class="bt-dsh"></div><div class="bt-hint">${ext.atkAll ? "ตอนนี้เปิด \"โจมตีทุกตัว\" รายการด้านล่างจึงไม่มีผล" : "ไม่ติ๊กชนิดไหนเลย = ตีทุกตัวในวง"}</div><div class="bt-mon${ext.atkAll ? " bt-hid" : ""}">${mobHtml}</div></div>
        <div class="bt-sh">ช่อง PK</div><div class="bt-card">${ck("pk:both", "ตีทั้งคนและมอน", "ไล่ตีผู้เล่นที่ตีได้ในวงก่อน ไม่มีคนค่อยตีมอน", ext.pk === "both", true)}${ck("pk:players", "ยิงคนอย่างเดียว", "ตีเฉพาะผู้เล่นในวง ไม่ตีมอน", ext.pk === "players", true)}${ck("pk:revenge", "ตีเฉพาะมอนและคนที่ตีก่อน", "ตีมอนตามปกติ ใครตีเราก่อนค่อยตีสวน (30 วิ)", ext.pk === "revenge", true)}${ck("pk:mobs", "ยิงมอนอย่างเดียว", "ไม่ตีผู้เล่น ตีแต่มอน", ext.pk === "mobs", true)}<div class="bt-hint">มีผลเฉพาะช่อง PK นอกเมือง · ไม่ตีปาร์ตี้/กิลด์เดียวกัน</div></div>
        <div class="bt-sh">สกิลอัตโนมัติ</div><div class="bt-card">${ck("sk", "ใช้สกิลอัตโนมัติ", "ตอนบอททำงาน ใช้สกิลโจมตีที่เรียนแล้วเมื่อพร้อม · บัฟและฮีลใช้ให้เองก่อนเสมอ", getChk("bot-skill"))}${ck("buff", "บัฟอย่างเดียว ไม่โจมตี", "ยืนใส่บัฟ/ฮีลเมื่อหมดเวลา ไม่ตีมอน ไม่เดินเก็บของ · สำหรับสายซัพพอร์ต", ext.buffOnly)}<div class="bt-dsh"></div>${ck("sp", "เก็บ SP ไว้ใช้บัฟ", "", ext.keepMpOn)}${sl("spv", "ใช้สกิลโจมตีเมื่อ SP ≥", ext.keepMp, ext.keepMpOn, 10, 90, 5, "%")}<div class="bt-warn">ใช้ได้เฉพาะสกิลที่เรียนแล้วของอาชีพปัจจุบันที่ใส่ช่องสกิลไว้ · หมุนใช้สกิลที่พร้อมใช้</div>${skRows()}</div></div>
      <div class="bt-tw"><div class="bt-sh">ยาอัตโนมัติ</div><div class="bt-card">${ck("hp", "ใช้ยาแดง (HP) อัตโนมัติ", "ดื่มเมื่อเลือดต่ำกว่าเกณฑ์", getChk("bot-potion"))}${sl("hpv", "เมื่อ HP ≤", getNum("bot-pct", 40), getChk("bot-potion"), 10, 90, 5, "%")}<div class="bt-dsh"></div>${ck("mp", "ใช้ยาฟ้า (SP) อัตโนมัติ", "ดื่มเมื่อ SP ต่ำกว่าเกณฑ์", getChk("bot-sp"))}${sl("mpv", "เมื่อ SP ≤", getNum("bot-sp-pct", 30), getChk("bot-sp"), 10, 90, 5, "%")}<div class="bt-dsh"></div><div class="bt-lb">ขวดยาที่จะใช้ (ยาเล็ก = ยาแดง/ยาฟ้า · ยาใหญ่ = ยาแดงใหญ่/ยาฟ้าใหญ่)</div><div class="bt-g2">${POT.map(([k, t, d]) => ck(`p:${k}`, t, d, ext.potion === k, true)).join("")}</div></div></div>
      <div class="bt-tw"><div class="bt-sh">ขอบเขตการล่า</div><div class="bt-card">${ck("lim", "จำกัดพื้นที่หาของ/มอนสเตอร์", "วงรอบจุดที่เริ่มบอท · ปิด = หาทั้งแมพ", ext.limitOn)}${sl("rad", "รัศมีจากจุดเริ่มบอท", radius(), ext.limitOn, 4, 30, 2, "ช่อง")}${ck("ring", "แสดงวงบนพื้น", "วงสีเขียวบอกขอบเขตตอนบอททำงาน", getChk("bot-ring"))}</div><div class="bt-ft">บันทึกการตั้งค่าอัตโนมัติในเครื่องนี้</div></div>
    </div></div></div>`;
    const bd = win.querySelector<HTMLElement>(".bt-bd"); if (bd) bd.scrollTop = top;
  }
  const setVal = (k: string, v: number) => {
    if (k === "spv") { ext.keepMp = v; commit(); }
    else if (k === "hpv") { setNum("bot-pct", v); render(); }
    else if (k === "mpv") { setNum("bot-sp-pct", v); render(); }
    else if (k === "rad") { setNum("bot-radius", v); render(); }
  };
  const LIM: Record<string, [number, number, number]> = { spv: [10, 90, 5], hpv: [10, 90, 5], mpv: [10, 90, 5], rad: [4, 30, 2] };
  const clampV = (k: string, v: number) => { const [a, b, s] = LIM[k] ?? [1, 95, 1]; return Math.max(a, Math.min(b, Math.round(v / s) * s)); };
  win.addEventListener("click", (e) => {
    const t = e.target as HTMLElement, g = (s: string) => t.closest<HTMLElement>(s);
    let b: HTMLElement | null;
    if (g("[data-close]")) { close(); return; }
    if (g("[data-go]")) { autoBtn()?.click(); setTimeout(render, 250); return; }
    if ((b = g("[data-a]"))) { const k = b.dataset.a as LootKind; if (open.has(k)) open.delete(k); else open.add(k); render(); return; }
    if ((b = g("[data-allk]"))) { const list = itemsOf(b.dataset.allk as LootKind); ext.off = ext.off.filter((id) => !list.some((i) => i.id === id)); commit(); return; }
    if ((b = g("[data-nonek]"))) { const list = itemsOf(b.dataset.nonek as LootKind); ext.off = [...new Set([...ext.off, ...list.map((i) => i.id)])]; commit(); return; }
    if ((b = g("[data-i]"))) { const id = b.dataset.i!; ext.off = ext.off.includes(id) ? ext.off.filter((x) => x !== id) : [...ext.off, id]; commit(); return; }
    if ((b = g("[data-k]"))) {
      const k = b.dataset.k!;
      if (k.startsWith("c:")) { const kk = k.slice(2) as LootKind; ext.kinds[kk] = !ext.kinds[kk]; commit(); }
      else if (k.startsWith("m:")) { ext.mode = k.slice(2) as BotExt["mode"]; commit(); }
      else if (k.startsWith("p:")) { ext.potion = k.slice(2) as BotExt["potion"]; commit(); }
      else if (k.startsWith("q:")) { const q = Number(k.slice(2)); if (ext.colors.includes(q)) { if (ext.colors.length > 1) ext.colors = ext.colors.filter((x) => x !== q); } else ext.colors = [...ext.colors, q]; commit(); }   // ต้องเหลืออย่างน้อย 1 สี
      else if (k.startsWith("mo:")) { const m = deps.mobs().find((x) => x.type === k.slice(3)); if (m) deps.setMob(m.type, !m.on); render(); }
      else if (k === "all") { ext.atkAll = !ext.atkAll; commit(); }
      else if (k === "sell") { if (!(deps.vip?.() ?? false)) return; ext.autoSell = !ext.autoSell; commit(); }   // ไม่ใช่ VIP = กดไม่ได้
      else if (k === "vloot") { if (!(deps.vip?.() ?? false)) return; ext.autoLoot = !ext.autoLoot; commit(); }
      else if (k.startsWith("sq:")) { if (!(deps.vip?.() ?? false)) return; const q = Number(k.slice(3)); ext.sellQs = ext.sellQs.includes(q) ? ext.sellQs.filter((x) => x !== q) : [...ext.sellQs, q]; commit(); }
      else if (k.startsWith("st:")) { if (!(deps.vip?.() ?? false)) return; const t = k.slice(3); if (ext.sellTypes.includes(t)) { if (ext.sellTypes.length > 1) ext.sellTypes = ext.sellTypes.filter((x) => x !== t); } else ext.sellTypes = [...ext.sellTypes, t]; commit(); }   // ต้องเหลืออย่างน้อย 1 ประเภท
      else if (k === "buff") { ext.buffOnly = !ext.buffOnly; commit(); }
      else if (k === "sp") { ext.keepMpOn = !ext.keepMpOn; commit(); }
      else if (k === "lim") { ext.limitOn = !ext.limitOn; commit(); }
      else if (k.startsWith("pk:")) { ext.pk = k.slice(3) as BotExt["pk"]; commit(); }
      else if (k === "sk") { setChk("bot-skill", !getChk("bot-skill")); render(); }
      else if (k === "hp") { setChk("bot-potion", !getChk("bot-potion")); render(); }
      else if (k === "mp") { setChk("bot-sp", !getChk("bot-sp")); render(); }
      else if (k === "ring") { setChk("bot-ring", !getChk("bot-ring")); render(); }
    }
  });
  win.addEventListener("keydown", (e) => { const t = e.target as HTMLElement; if ((e.key === " " || e.key === "Enter") && t.dataset?.k) { e.preventDefault(); t.click(); } });
  win.addEventListener("input", (e) => { const t = e.target as HTMLInputElement; if (t.dataset.s) { const n = t.parentElement?.querySelector<HTMLInputElement>(".bt-num"); if (n) n.value = t.value; } });
  win.addEventListener("change", (e) => {
    const t = e.target as HTMLInputElement | HTMLSelectElement;
    const k = (t as HTMLInputElement).dataset.s ?? (t as HTMLInputElement).dataset.n;
    if (k) setVal(k, clampV(k, Number(String(t.value).replace(/[^0-9]/g, "")) || 0));
  });
  const KIL = (k: LootKind) => KIND_LABEL[k].t;

  function close() { ov.hidden = true; }
  ov.addEventListener("pointerdown", (e) => { if (e.target === ov) close(); });
  ov.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Escape") close(); });

  // ---- ป้ายสถานะลอย: กำลังล่า · เวลา · จำนวนตัวที่ล้ม · ปุ่มหยุด
  const paintCap = () => {
    const run = isRunning();
    if (run && !runSince) { runSince = Date.now(); kills = 0; }
    if (!run) runSince = 0;
    cap.hidden = !run;
    if (!run) return;
    const min = capMin();
    cap.classList.toggle("min", min);
    cap.title = min ? "แตะเพื่อขยายแถบบอท" : "";
    cap.replaceChildren();
    el("span", "dot", undefined, cap); el("span", "", "บอทกำลังล่า", cap); el("span", "sep", undefined, cap);
    el("span", "", fmtTime(Math.floor((Date.now() - runSince) / 1000)), cap); el("span", "sep", undefined, cap);
    el("span", "", `${kills} ตัว`, cap);
    const sl = stamLeft(); if (sl !== null) { el("span", "sep", undefined, cap); el("span", "", `เหลือ ${fmtTime(Math.floor(sl / 1000))}`, cap); }   // สตามิน่าที่เหลือ
    const b = el("button", "", "หยุด", cap); b.type = "button"; b.setAttribute("aria-label", "หยุดบอท"); b.onclick = () => { autoBtn()?.click(); };
    const mn = el("button", "mn", "–", cap); mn.type = "button"; mn.setAttribute("aria-label", "ย่อแถบบอท"); mn.title = "ย่อ"; mn.onclick = (e) => { e.stopPropagation(); setCapMin(true); paintCap(); };   // หยุดฟองคลิก: ไม่งั้นคลิกไหลขึ้นไปที่แถบ ซึ่งเห็นว่าย่ออยู่แล้วจึงขยายกลับทันที (กดแล้วเหมือนไม่เกิดอะไร)
  };
  // ย่อแถบ "บอทกำลังล่า" เหลือจุดเขียวกะพริบ (จำค่าไว้ในเครื่อง) · แตะแถบที่ย่อไว้เพื่อขยาย
  const CAP_KEY = "bot.capMin";
  const capMin = (): boolean => { try { return localStorage.getItem(CAP_KEY) === "1"; } catch { return false; } };
  const setCapMin = (on: boolean) => { try { localStorage.setItem(CAP_KEY, on ? "1" : "0"); } catch { /* ไม่มี localStorage = จำไม่ได้ ใช้ได้ปกติ */ } };
  cap.addEventListener("click", () => { if (cap.classList.contains("min")) { setCapMin(false); paintCap(); } });
  setInterval(() => { paintCap(); if (!ov.hidden) { const pill = win.querySelector(".bt-pill"); if (pill && pill.classList.contains("bt-on") !== isRunning()) render(); } }, 1000);

  return {
    open() { ext = load(); render(); ov.hidden = false; },
    close,
    /** มอนตัวหนึ่งตายและเราได้ EXP (ข้อความ exp_gain) — นับตอนบอททำงานอยู่ */
    onKill() { if (isRunning()) kills++; },
    refresh() { if (!ov.hidden) render(); },
  };
}
