// หน้าต่างสเตตัสดีไซน์ใหม่ (กรอบลายไทยแดง-น้ำเงิน-ทอง · art/_incoming/stat-ui/design) · ใช้ตรรกะเดียวกับ statWindow.ts
// (จองแต้มฝั่ง client → ยืนยัน = ส่ง stat_batch ชุดเดียว · server ตัดสินทุกอย่าง) เพิ่ม: ช่องกรอกจำนวน, ปุ่ม +10, การ์ดตัวละคร + HP/SP/EXP,
// ปุ่มรีเซ็ตสเตตัส (หัก STAT_RESET_COST เบี้ย ผ่าน stat_reset เดิม · ถามยืนยันก่อน) · ภาพชุดอยู่ /ui/stats2 (tools/make_stat_ui_assets.py)
// ไม่ทำ "อัพอัตโนมัติเมื่อเลเวลอัพ" ตามดีไซน์ เพราะ server ยังไม่มีระบบนี้ (มีแค่ปุ่มอัพออโต้ครั้งเดียว stat_auto)
// ปุ่มอัพออโต้ (ผู้เล่นขอ 2026-11-05): เปิดหน้ายืนยัน เลือกแบบแนะนำของอาชีพ/สาย (shared/statAuto.ts · คำอธิบายบรรทัดเดียวต่อแบบ) + แผนที่จะอัพจริง
// (STR 5 → 42 (+37) · ใช้/เหลือแต้ม) กดยืนยันแล้วจึงส่ง stat_auto พร้อม preset + expect (server อัพเฉพาะเมื่อแผนตรงกับที่เห็น) · อัพแล้วขึ้นสรุปสั้น ๆ
import { applyClassTraits, derive, STAT_KEYS, STAT_MAX, STAT_POINTS_FROM_LEVEL, STAT_RESET_COST, statCost, statCostN, type Derived, type StatKey, type Stats } from "../../../shared/game";
import { gearOf, levelsOfInst, rollsOfInst } from "../../../shared/equipment";
import { STAT_ERROR_TH, type StatBatchAdd, type StatBatchKey } from "../../../shared/statBatch";
import { classNameOf } from "../../../shared/classNames";
import { defaultStatAutoPreset, planStatAuto, statAutoPresetsFor, statAutoSummary, type StatAutoPreset } from "../../../shared/statAuto";
import type { PlayerStats } from "../../../shared/protocol";
import type { Look } from "../../../shared/appearance";
import { recolorSprite } from "../recolor";
import { IDLE_FPS, IDLE_FRAMES, idleDirs, idleFrameUrl } from "../sprites";
import { DV_META, format, type StatReply, type StatWindow, type StatWindowHooks } from "./statWindow";
import type { BookMods } from "../../../shared/cardBook";

/** ที่มาของค่าจากสมุดมอน (ฝังการ์ด) ต่อท้ายคำอธิบายค่า เช่น "HP +17,905 (สมุดมอน)" · ไม่มี = ว่าง */
export function bookSrcLine(cell: string, b: BookMods | undefined): string {
  if (!b) return "";
  const f = (n: number) => Math.round(n).toLocaleString("en-US"), out: string[] = [];
  if (cell === "MAX HP") { if (b.hp) out.push(`HP +${f(b.hp)}`); if (b.hpPct) out.push(`HP +${b.hpPct}%`); }
  else if (cell === "ATK" || cell === "MATK") { if (b.atk) out.push(`${cell} +${f(b.atk)}`); if (b.atkPct) out.push(`${cell} +${b.atkPct}%`); if (cell === "MATK" && b.matkPct) out.push(`MATK +${b.matkPct}%`); if (b.bossPct) out.push(`ดาเมจกับบอส +${b.bossPct}%`); }
  else if (cell === "CRITICAL") { if (b.critPct) out.push(`คริติคอล +${b.critPct}%`); }
  else if (cell === "DEF") { if (b.defPct) out.push(`DEF +${b.defPct}%`); }
  return out.length ? `
${out.join(" · ")} (สมุดมอน)` : "";
}

export const statDesignEnabled = (): boolean => { try { const v = new URLSearchParams(location.search).get("stat"); return v !== "classic" && v !== "booked"; } catch { return true; } };

export interface StatDesignHooks extends StatWindowHooks {
  /** รีเซ็ตค่าพลังทั้งหมด (server หัก STAT_RESET_COST เบี้ยและตรวจเงินเอง) */
  onReset(): void;
  look: Look;
  name: string;
  /** สายที่เลือกแล้ว (รหัสสาย เช่น muay_kacha · null = ยังไม่เลือก) ใช้เป็นแบบอัพออโต้เริ่มต้น */
  pathOf?(): string | null;
  /** เปิดหน้าสรุปโบนัสดรอป (ui/dropInfo.ts) · ไม่ส่ง = ไม่มีปุ่ม */
  onDropInfo?(): void;
}

const A = "/ui/stats2/";
const MAIN: { key: StatKey; th: string; en: string; desc: string; color: string; shade: string }[] = [
  { key: "str", th: "พลัง", en: "STR", desc: "โจมตีกายภาพ HP", color: "#d9342b", shade: "#6e130e" },
  { key: "agi", th: "ว่องไว", en: "AGI", desc: "ความเร็วโจมตี หลบหลีก", color: "#2fa84f", shade: "#134d26" },
  { key: "vit", th: "อึด", en: "VIT", desc: "HP สูงสุด ป้องกัน", color: "#ee7a22", shade: "#6e3207" },
  { key: "int", th: "ปัญญา", en: "INT", desc: "พลังเวท SP สูงสุด", color: "#2f6fe0", shade: "#122e6a" },
  { key: "dex", th: "แม่นยำ", en: "DEX", desc: "แม่นยำ พลังยิง", color: "#9a4be0", shade: "#45177a" },
  { key: "luk", th: "โชค", en: "LUK", desc: "คริติคอล หลบสมบูรณ์", color: "#e2ad16", shade: "#6e4c06" },
];
const GROUPS: { title: string; icon: string; rows: { cell: string; en: string; th: string; icon: string }[] }[] = [
  { title: "โจมตี", icon: "g-attack", rows: [{ cell: "ATK", en: "ATK", th: "พลังโจมตี", icon: "i-atk" }, { cell: "HIT", en: "HIT", th: "ความแม่น", icon: "i-hit" }, { cell: "CRITICAL", en: "CRI", th: "คริติคอล", icon: "i-cri" }, { cell: "ASPD", en: "ASPD", th: "ความเร็วโจมตี", icon: "i-aspd" }] },
  { title: "เวทมนตร์", icon: "g-magic", rows: [{ cell: "MATK", en: "MATK", th: "พลังเวท", icon: "i-matk" }, { cell: "MDEF", en: "MDEF", th: "ต้านเวท", icon: "i-mdef" }, { cell: "MAX SP", en: "SP", th: "พลังเวทสูงสุด", icon: "i-sp" }] },
  { title: "ป้องกัน", icon: "g-defense", rows: [{ cell: "DEF", en: "DEF", th: "ป้องกัน", icon: "i-def" }, { cell: "FLEE", en: "FLEE", th: "หลบหลีก", icon: "i-flee" }, { cell: "MAX HP", en: "HP", th: "พลังชีวิตสูงสุด", icon: "i-hp" }] },
];

const CSS = `
#stat-panel.sd-on { aspect-ratio: auto; width: min(940px, calc(100vw - 12px)); height: min(580px, calc(100dvh - 12px)); container: sd / inline-size; }
#stat-panel.sd-on > .sp-frame, #stat-panel.sd-on > .sp-close, #stat-panel.sd-on > .sp-box { display: none !important; }
.sd { position: absolute; inset: 0; font-family: var(--font, "Sarabun", sans-serif); color: #3f150e; }
.sd * { box-sizing: border-box; }
.sd-bg { position: absolute; inset: 3.4% 3.2%; background: #f6ead0; border-radius: 6px; }
.sd-frame { position: absolute; inset: 0; border: 58px solid transparent; border-image: url(${A}frame.png) 19% round; image-rendering: pixelated; pointer-events: none; }
.sd-crown { position: absolute; left: 50%; top: -52px; transform: translateX(-50%); width: 140px; z-index: 2; pointer-events: none; }
.sd-title { position: absolute; left: 50%; top: 8px; transform: translateX(-50%); width: 270px; height: 56px; z-index: 3; background: url(${A}plaque.png) center/100% 100% no-repeat; display: flex; align-items: center; justify-content: center; font-family: var(--font-title, "Pridi", serif); font-weight: 600; font-size: 25px; color: #f8d77a; letter-spacing: .04em; text-shadow: 0 2px 0 #3d0b07; }
.sd-close { position: absolute; right: 6px; top: 6px; width: 56px; height: 56px; padding: 0; border: 0; background: url(${A}close.png) center/contain no-repeat; z-index: 4; cursor: pointer; }
.sd-body { position: absolute; left: 60px; right: 60px; top: 80px; bottom: 56px; display: grid; grid-template-columns: 196px minmax(0, 1fr) 226px; gap: 16px; }
.sd-col { display: flex; flex-direction: column; gap: 8px; min-width: 0; min-height: 0; }
.sd-portrait { position: relative; height: 176px; flex: none; background: url(${A}portrait.png) center/100% 100% no-repeat; display: flex; align-items: flex-end; justify-content: center; padding-bottom: 24px; }
.sd-portrait::before { content: ""; position: absolute; width: 56%; height: 66%; bottom: 13%; background: #1d2a4f; border-radius: 4px; }
.sd-portrait canvas { position: relative; width: 104px; height: 104px; image-rendering: pixelated; margin-bottom: -6px; }
.sd-c1info { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 8px; }
.sd-who { text-align: center; line-height: 1.2; } .sd-who b { display: block; font-size: 18px; font-weight: 800; overflow-wrap: anywhere; } .sd-who span { font-size: 13px; font-weight: 600; color: #7a3a22; }
.sd-bars { display: flex; flex-direction: column; gap: 8px; padding: 0 2px; }
.sd-bar { display: flex; align-items: center; gap: 6px; }
.sd-bar i { width: 28px; height: 28px; flex: none; border-radius: 50%; border: 2px solid #f0c75a; box-shadow: 0 0 0 2px #3d0b07; display: grid; place-items: center; color: #fff; font: 800 11px/1 var(--font, sans-serif); font-style: normal; text-shadow: 0 1px 0 #0008; }
.sd-bar div { position: relative; flex: 1; min-width: 0; height: 18px; border-radius: 20px; background: #241010; border: 2px solid #e6b54a; box-shadow: 0 0 0 2px #3d0b07, inset 0 2px 3px #000b; overflow: hidden; }
.sd-bar div > u { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 20px; text-decoration: none; background-image: linear-gradient(180deg, #fff6 0, #fff0 40%, #0004 100%); }
.sd-bar div > b { position: absolute; inset: 0; display: grid; place-items: center; line-height: 1; font-size: 12px; font-weight: 800; color: #fff; font-variant-numeric: tabular-nums; text-shadow: 1px 0 #2a0806, -1px 0 #2a0806, 0 1px #2a0806, 0 -1px #2a0806; }
.sd-bar.exp div { height: 17px; } .sd-bar.exp div > b { font-size: 10.5px; } .sd-bar.exp i { font-size: 9px; }
.sd-red { height: 38px; margin-top: auto; font: 800 14px var(--font, sans-serif); display: flex; align-items: center; justify-content: center; gap: 6px; border: 2px solid #f0c75a; border-radius: 10px; background: #c0261c; color: #fff; text-shadow: 0 1px 0 #4a0f0a; box-shadow: 0 0 0 2px #4a0f0a, 0 3px 0 2px #4a0f0a, inset 0 -4px 0 #0003, inset 0 3px 0 #fff3; cursor: pointer; }
.sd-red small { font-size: 11px; font-weight: 700; opacity: .9; }
.sd-drop { height: 32px; margin-top: auto; font: 800 13px var(--font, sans-serif); border: 2px solid #c99a3c; border-radius: 10px; background: #fff3d6; color: #5a1a10; box-shadow: 0 2px 0 #8a5a1a; cursor: pointer; }
.sd-drop + .sd-red { margin-top: 6px; }
.sd-drop:active { transform: translateY(2px); }
.sd-head { height: 46px; flex: none; background: url(${A}plaque.png) center/100% 100% no-repeat; display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 0 9% 0 14%; font-family: var(--font-title, serif); font-size: 16px; white-space: nowrap; font-weight: 600; color: #f8d77a; }
.sd-pts { display: flex; align-items: center; gap: 6px; height: 28px; padding: 0 10px 0 6px; margin-right: 0; flex: none; background: #3d0b07; border: 2px solid #e6b54a; border-radius: 999px; box-shadow: inset 0 2px 3px #0008; }
.sd-pts img { width: 18px; } .sd-pts b { min-width: 2ch; text-align: right; font-size: 19px; line-height: 1; color: #ffe08a; font-variant-numeric: tabular-nums; text-shadow: 0 1px 0 #000; }
.sd-pts.err { background: #5a1410; } .sd-pts.err b { font-size: 13px; color: #ffb08a; text-align: left; }
.sd-rows { display: flex; flex-direction: column; gap: 4px; min-height: 0; }
.sd-row { display: grid; grid-template-columns: 38px minmax(0, 1fr) 50px 46px 36px 40px; align-items: center; gap: 5px; padding: 3px 2px; border-bottom: 1px solid #e0caa0; }
.sd-row > img { width: 38px; height: 38px; cursor: help; }
.sd-nm { display: flex; flex-direction: column; min-width: 0; } .sd-nm div { display: flex; align-items: baseline; gap: 6px; } .sd-nm strong { font-size: 15px; } .sd-nm em { font-style: normal; font-size: 12px; font-weight: 700; color: #9a5a2a; letter-spacing: .05em; } .sd-nm span { font-size: 11px; color: #7a5a40; }
.sd-val { display: flex; flex-direction: column; align-items: flex-end; line-height: 1.1; font-variant-numeric: tabular-nums; } .sd-val strong { font-size: 19px; } .sd-val.booked strong { color: #b4440c; } .sd-val small { font-size: 13px; font-weight: 700; color: #2f7d3a; }
.sd-in { width: 46px; height: 34px; padding: 0 4px; border: 2px solid #c9922f; border-radius: 6px; background: #fffaf0; color: #3f150e; font: 800 16px var(--font, sans-serif); text-align: center; -moz-appearance: textfield; appearance: textfield; }
.sd-in::-webkit-inner-spin-button, .sd-in::-webkit-outer-spin-button { -webkit-appearance: none; margin: 0; }
.sd-plus { position: relative; width: 36px; height: 36px; padding: 0; border-radius: 50%; border: 3px solid #f0c75a; color: #fff; display: grid; place-items: center; overflow: hidden; cursor: pointer; touch-action: none; user-select: none; }
.sd-plus svg { width: 54%; height: 54%; } .sd-plus::after { content: ""; position: absolute; left: 22%; top: 9%; width: 40%; height: 20%; border-radius: 50%; background: #fff; opacity: .5; }
.sd-p10 { width: 40px; height: 28px; padding: 0; border-radius: 8px; border: 2px solid #f0c75a; color: #fff; font: 800 13px var(--font, sans-serif); cursor: pointer; }
.sd-plus:disabled, .sd-p10:disabled { background: #a89c8c !important; box-shadow: none !important; opacity: .55; cursor: not-allowed; }
.sd-plus:active:not(:disabled), .sd-p10:active:not(:disabled), .sd-red:active, .sd-btn:active:not(:disabled) { transform: translateY(2px); }
.sd-btns { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; margin-top: auto; padding: 0 4px 3px; }
.sd-btn { height: 38px; padding: 0 10px; font: 800 14px var(--font, sans-serif); display: flex; align-items: center; justify-content: center; gap: 6px; border: 2px solid #f0c75a; border-radius: 10px; cursor: pointer; box-shadow: 0 0 0 2px #4a0f0a, 0 3px 0 2px #4a0f0a, inset 0 -4px 0 #0003, inset 0 3px 0 #fff3; }
.sd-btn.bronze { background: #c0261c; color: #fff; text-shadow: 0 1px 0 #4a0f0a; } .sd-btn.gold { background: #f0a21c; color: #4a1a05; text-shadow: 0 1px 0 #ffe9a0; }
.sd-btn:disabled { filter: grayscale(.8) brightness(.8); cursor: not-allowed; } .sd-btn.armed { filter: hue-rotate(-20deg) saturate(1.5); }
.sd-g { display: flex; flex-direction: column; gap: 2px; background: #efdcb6; border: 2px solid #c9922f; border-radius: 6px; padding: 6px 10px 7px; }
.sd-g h3 { margin: 0; display: flex; align-items: center; gap: 8px; border-bottom: 1px solid #c9922f; padding-bottom: 3px; font: 600 15px var(--font-title, serif); color: #7a1c14; } .sd-g h3 img { width: 24px; height: 24px; object-fit: contain; }
.sd-gr { display: flex; justify-content: space-between; align-items: center; gap: 6px; font-size: 12.5px; min-height: 26px; cursor: help; } .sd-gr > span:first-child { display: flex; align-items: center; gap: 5px; min-width: 0; flex: 1; } .sd-gr > span:first-child > span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .sd-gr .v { flex: none; white-space: nowrap; } .sd-gr img { width: 22px; height: 22px; object-fit: contain; flex: none; }
.sd-gr .v { font-weight: 700; font-variant-numeric: tabular-nums; text-align: right; } .sd-gr .v i { font-style: normal; color: #2f7d3a; }
.sd-gr .t { color: #6d4a33; }
.sd-dlg[hidden], .sd-tip[hidden] { display: none !important; }
.sd-dlg { position: absolute; inset: 0; z-index: 10; display: grid; place-items: center; background: #120b09b8; }
.sd-dlg > div { width: min(380px, 92%); background: #f6ead0; border: 3px solid #c9922f; border-radius: 10px; box-shadow: 0 0 0 3px #8e1c1c, 0 12px 30px #000; padding: 20px; display: flex; flex-direction: column; gap: 12px; align-items: center; text-align: center; }
.sd-dlg img { width: 34px; } .sd-dlg h2 { margin: 0; font: 600 22px var(--font-title, serif); color: #7a1c14; } .sd-dlg p { margin: 0; font-size: 15px; line-height: 1.5; }
.sd-dlg .sd-btns { width: 100%; grid-template-columns: repeat(2, minmax(0, 1fr)); margin: 0; }
.sd-dlg > div.sd-auto { width: min(600px, 94%); max-height: 94%; padding: 14px 16px; gap: 8px; text-align: left; align-items: stretch; overflow-y: auto; overscroll-behavior: contain; }
.sd-auto h2 { text-align: center; } .sd-auto > p { font-size: 13px; color: #7a3a22; text-align: center; }
.sd-apre { display: flex; flex-direction: column; gap: 5px; }
.sd-apre button { display: block; width: 100%; text-align: left; padding: 6px 10px; border: 2px solid #d8b878; border-radius: 8px; background: #fff8e8; color: #3f150e; font: 13px/1.35 var(--font, sans-serif); cursor: pointer; }
.sd-apre button b { font-size: 14px; font-weight: 800; color: #7a1c14; } .sd-apre button em { font-style: normal; font-size: 11px; font-weight: 700; color: #fff; background: #2f8a4a; border-radius: 6px; padding: 0 5px; margin-left: 6px; }
.sd-apre button span { display: block; color: #5a2a18; }
.sd-apre button[aria-checked="true"] { border-color: #c0261c; background: #ffe3a6; box-shadow: 0 0 0 2px #c0261c55; }
.sd-aplan { margin: 0; padding: 6px 10px; list-style: none; display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 3px 12px; background: #fff3d6; border: 2px dashed #d8b878; border-radius: 8px; font: 700 14px/1.5 var(--font, sans-serif); font-variant-numeric: tabular-nums; }
.sd-aplan li b { color: #2f8a4a; } .sd-aplan li.none { grid-column: 1 / -1; color: #9a2a1a; text-align: center; }
.sd-auto .sd-asum { text-align: center; font-weight: 800; color: #3f150e; font-size: 14px; }
.sd-toast { position: absolute; left: 50%; bottom: 14px; transform: translateX(-50%); z-index: 11; max-width: 92%; padding: 7px 14px; border-radius: 10px; background: #2f8a4a; color: #fff; border: 2px solid #f0c75a; box-shadow: 0 0 0 2px #134d26, 0 6px 16px #0008; font: 800 14px/1.35 var(--font, sans-serif); text-align: center; pointer-events: none; }
.sd-toast[hidden] { display: none !important; }
.sd-tip { position: absolute; z-index: 9; max-width: 260px; white-space: pre-line; padding: 6px 9px; border-radius: 6px; background: #1d1208ee; color: #ffe9a8; font-size: 13px; line-height: 1.35; border: 1px solid #c9962e; pointer-events: none; }
.sd button:focus-visible, .sd input:focus-visible { outline: 3px solid #f3c74e; outline-offset: 2px; }
.sd-pop { animation: sd-pop .14s ease-out; } @keyframes sd-pop { 50% { transform: scale(1.18); } }
@media (prefers-reduced-motion: reduce) { .sd-pop { animation: none; } }
/* มือถือแนวตั้ง / จอแคบ: คอลัมน์เดียว เลื่อนในกรอบ */
@container sd (max-width: 760px) {
  .sd-frame { border-width: 34px; } .sd-bg { inset: 2.4% 5%; }
  .sd-crown { display: none; } .sd-title { top: 6px; width: min(56%, 220px); height: 48px; font-size: 22px; }
  .sd-close { width: 44px; height: 44px; right: 8px; top: 8px; }
  .sd-body { left: 36px; right: 36px; top: 62px; bottom: 36px; display: flex; flex-direction: column; gap: 10px; overflow-y: auto; overscroll-behavior: contain; padding-right: 2px; }
  .sd-col { flex: none; min-height: auto; } .sd-col.c1 { flex-direction: row; flex-wrap: wrap; align-items: center; }
  .sd-portrait { height: 120px; width: 96px; padding-bottom: 8px; } .sd-portrait canvas { width: 80px; height: 80px; }
  .sd-c1info { flex: 1; min-width: 150px; display: flex; flex-direction: column; gap: 6px; }
  .sd-red { width: 100%; } .sd-row { grid-template-columns: 36px minmax(0, 1fr) 46px 46px 38px 40px; gap: 4px; } .sd-row > img { width: 36px; height: 36px; }
  .sd-val strong { font-size: 19px; } .sd-in { width: 46px; } .sd-p10 { width: 40px; }
  .sd-head { padding: 0 9% 0 14%; font-size: 15px; }
}
/* มือถือแนวนอน (จอเตี้ย): 3 คอลัมน์ย่อ เลื่อนในคอลัมน์ได้ */
@media (max-height: 520px) and (min-width: 700px) {
  #stat-panel.sd-on { width: min(844px, calc(100vw - 8px)); height: calc(100dvh - 8px); }
  .sd-frame { border-width: 30px; } .sd-crown { display: none; } .sd-title { top: 4px; width: 200px; height: 40px; font-size: 18px; } .sd-close { width: 40px; height: 40px; right: 6px; top: 4px; }
  .sd-body { left: 38px; right: 38px; top: 46px; bottom: 34px; grid-template-columns: 150px minmax(0, 1fr) 190px; gap: 10px; }
  .sd-col { overflow-y: auto; } .sd-portrait { height: 110px; padding-bottom: 8px; } .sd-portrait canvas { width: 76px; height: 76px; }
  .sd-who b { font-size: 15px; } .sd-who span { font-size: 12px; } .sd-bar i { width: 24px; height: 24px; font-size: 9px; } .sd-bar div { height: 15px; } .sd-bar div > b { font-size: 10px; }
  .sd-red { height: 34px; font-size: 13px; } .sd-red small { display: none; } .sd-col > * { flex-shrink: 0; } .sd-btns { position: sticky; bottom: 0; padding-top: 4px; background: #f6ead0; } .sd-head { height: 38px; font-size: 13px; padding: 0 9% 0 15%; } .sd-pts { height: 26px; } .sd-pts b { font-size: 17px; }
  .sd-row { grid-template-columns: 32px minmax(0, 1fr) 44px 42px 34px 38px; gap: 3px; padding: 2px; } .sd-row > img { width: 32px; height: 32px; } .sd-nm strong { font-size: 14px; } .sd-nm span { display: none; }
  .sd-val strong { font-size: 17px; } .sd-in { width: 42px; height: 30px; font-size: 14px; } .sd-plus { width: 32px; height: 32px; } .sd-p10 { width: 38px; height: 26px; font-size: 12px; }
  .sd-btn { height: 34px; font-size: 13px; } .sd-g { padding: 5px 8px 6px; } .sd-gr { font-size: 12px; min-height: 22px; }
}`;

let cssDone = false;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", html?: string) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; };
const zero = (): Stats => ({ str: 0, agi: 0, vit: 0, int: 0, dex: 0, luk: 0 });
const newId = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`).slice(0, 64);
const PLUS = `<svg aria-hidden="true" viewBox="0 0 20 20"><path d="M10 4v12M4 10h12" stroke="#2a0806" stroke-opacity=".5" stroke-width="6.5" stroke-linecap="round" fill="none" transform="translate(0 1.2)"/><path d="M10 4v12M4 10h12" stroke="#fff" stroke-width="3.8" stroke-linecap="round" fill="none"/></svg>`;
const fmtN = (n: number) => Math.round(n).toLocaleString("en-US");

export function createStatDesign(root: HTMLElement, hooks: StatDesignHooks): StatWindow {
  if (!cssDone) { cssDone = true; const st = document.createElement("style"); st.id = "sd-style"; st.textContent = CSS; document.head.appendChild(st); }
  root.classList.add("sd-on");
  const wrap = el("div", "sd");
  wrap.append(el("div", "sd-bg"), el("div", "sd-frame"));
  wrap.append(el("div", "sd-title", "สเตตัส"));
  const close = el("button", "sd-close"); close.type = "button"; close.setAttribute("aria-label", "ปิดหน้าต่างสเตตัส");
  close.addEventListener("click", () => root.querySelector<HTMLElement>(".sp-close")?.click());
  wrap.append(close);
  const body = el("div", "sd-body"); wrap.append(body);
  root.insertBefore(wrap, root.firstChild);
  const tip = el("div", "sd-tip"); tip.hidden = true; wrap.append(tip);
  let tipTimer = 0;
  const showTip = (target: HTMLElement, text: string) => {
    tip.textContent = text; tip.hidden = false; clearTimeout(tipTimer); tipTimer = window.setTimeout(() => { tip.hidden = true; }, 2500);
    const p = wrap.getBoundingClientRect(), r = target.getBoundingClientRect();
    tip.style.left = `${Math.max(4, Math.min(r.left - p.left, p.width - tip.offsetWidth - 4))}px`;
    const below = r.bottom - p.top + 4; tip.style.top = `${below + tip.offsetHeight > p.height ? Math.max(4, r.top - p.top - tip.offsetHeight - 4) : below}px`;
  };
  const bindTip = (e: HTMLElement, text: string | (() => string)) => { const t = () => (typeof text === "function" ? text() : text); e.addEventListener("pointerenter", () => showTip(e, t())); e.addEventListener("click", () => showTip(e, t())); e.addEventListener("pointerleave", (ev) => { if ((ev as PointerEvent).pointerType === "mouse") tip.hidden = true; }); };

  // ---- ซ้าย: ตัวละคร + แถบ + รีเซ็ต
  const c1 = el("section", "sd-col c1");
  const portrait = el("div", "sd-portrait"); const cv = document.createElement("canvas"); cv.width = 64; cv.height = 64; portrait.append(cv);
  const info = el("div", "sd-c1info");
  const who = el("div", "sd-who", `<b></b><span></span>`);
  const mkBar = (cls: string, label: string, color: string) => { const b = el("div", `sd-bar ${cls}`, `<i style="background:${color}">${label}</i><div><u style="background-color:${color}"></u><b></b></div>`); return { b, fill: b.querySelector("u")!, txt: b.querySelector("div > b")! }; };
  const hp = mkBar("hp", "HP", "#cf2a1e"), sp = mkBar("sp", "SP", "#2a6fe0"), ex = mkBar("exp", "EXP", "#e3a01a");
  const bars = el("div", "sd-bars"); bars.append(hp.b, sp.b, ex.b);
  const redBtn = el("button", "sd-red", `<svg aria-hidden="true" viewBox="0 0 20 20" width="16" height="16"><path d="M15.5 10a5.5 5.5 0 1 1-1.8-4.1" stroke="#fff" stroke-width="2.4" stroke-linecap="round" fill="none"/><path d="M14.6 2.6l-.4 4.3-4.2-.6" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg><span>รีเซ็ตสเตตัส <small data-rc>${fmtN(STAT_RESET_COST)} เบี้ย</small></span>`) as HTMLButtonElement; redBtn.type = "button";
  const dropBtn = el("button", "sd-drop", "สรุปโบนัสดรอป / เบี้ย") as HTMLButtonElement; dropBtn.type = "button";   // ผู้ใช้สั่ง 2026-11-21
  dropBtn.addEventListener("click", () => hooks.onDropInfo?.());
  info.append(who, bars, ...(hooks.onDropInfo ? [dropBtn] : []), redBtn);
  c1.append(portrait, info);
  (who.querySelector("b") as HTMLElement).textContent = hooks.name;

  // ตัวละคร: ท่ายืนทิศใต้ (สีผม/ตาตามตัวละคร) เหมือนหน้าต่างอุปกรณ์
  const frames: HTMLCanvasElement[] = []; let fi = 0;
  const draw = () => { const f = frames[fi % Math.max(1, frames.length)]; const g = cv.getContext("2d"); if (f && g) { g.clearRect(0, 0, 64, 64); g.drawImage(f, 0, 0); } };
  if (idleDirs(hooks.look.gender).includes("south")) {
    let loaded = 0;
    for (let i = 0; i < IDLE_FRAMES; i++) {
      const img = new Image();
      img.onload = () => { frames[i] = recolorSprite(img, hooks.look); if (++loaded === IDLE_FRAMES || i === 0) draw(); };
      img.src = `/${idleFrameUrl(hooks.look.gender, "south", i)}`;
    }
    const calm = (() => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return false; } })();
    if (!calm) window.setInterval(() => { if (root.hidden || !frames.length) return; fi = (fi + 1) % IDLE_FRAMES; draw(); }, 1000 / IDLE_FPS);
  }

  // ---- กลาง: แต้ม + 6 แถว + ปุ่ม
  const c2 = el("section", "sd-col c2");
  const head = el("div", "sd-head", `<span>แต้มสเตตัสคงเหลือ</span><span class="sd-pts" role="status" aria-live="polite"><img src="${A}gem-pt.png" alt=""><b>0</b></span>`);
  const ptsBox = head.querySelector<HTMLElement>(".sd-pts")!, ptsNum = ptsBox.querySelector("b")!;
  const rowsBox = el("div", "sd-rows");
  type Row = { val: HTMLElement; strong: HTMLElement; bonus: HTMLElement; cost: HTMLElement; input: HTMLInputElement; plus: HTMLButtonElement; p10: HTMLButtonElement; shown: number };
  const rows = {} as Record<StatKey, Row>;
  let last: PlayerStats | null = null; let booked = zero();
  /** "1 STR = ATK +2 · HP +6 …": ส่วนต่างของค่ารองเมื่อเพิ่มแต้มอีก 1 (สูตรเดียวกับ server: derive + อุปกรณ์ที่ใส่) · ค่าที่ไม่เปลี่ยนไม่แสดง */
  const perPoint = (k: StatKey, en: string): string => {
    if (!last) return "";
    const cur = { ...last.stats }; for (const x of STAT_KEYS) cur[x] += booked[x];
    if (cur[k] >= STAT_MAX) return "\nเต็มแล้ว (สูงสุด " + STAT_MAX + ")";
    const gear = gearOf(last.equip, levelsOfInst(last.equipInst), undefined, undefined, rollsOfInst(last.equipInst));
    const a = derivedOf(last.level, cur, gear), b = derivedOf(last.level, { ...cur, [k]: cur[k] + 1 }, gear);
    const num = (v: number) => (Math.abs(v - Math.round(v)) < 1e-9 ? String(Math.round(v)) : v.toFixed(1));
    const out: string[] = [];
    const add = (label: string, d: number, unit = "") => { if (Math.abs(d) > 1e-9) out.push(`${label} ${d > 0 ? "+" : ""}${num(d)}${unit}`); };
    const gun = last.cls === "gun";
    add("ATK", b.atk - a.atk);
    if (gun) add("ATK ยิง", b.ratk - a.ratk);
    const dm = b.matkMax - a.matkMax, dn = b.matkMin - a.matkMin;
    if (dm || dn) out.push(`MATK +${num(dn)}${dn !== dm ? `~${num(dm)}` : ""}`);
    add("HP", b.maxHp - a.maxHp); add("SP", b.maxSp - a.maxSp);
    add("HIT", b.hit - a.hit); add("FLEE", b.flee - a.flee);
    add("คริ", b.crit - a.crit, "%"); add("หลบสมบูรณ์", b.perfectDodge - a.perfectDodge, "%");
    add("DEF", b.defBonus - a.defBonus); add("MDEF", b.mdefBonus - a.mdefBonus);
    if (b.aspdMs !== a.aspdMs) out.push(`ตีเร็วขึ้น ${num(a.aspdMs - b.aspdMs)} ms/ครั้ง`);
    add("ฟื้น HP", b.hpRegen - a.hpRegen); add("ฟื้น SP", b.spRegen - a.spRegen);
    return out.length ? `\n1 ${en} = ${out.join(" · ")}` : `\n1 ${en} ตอนนี้ยังไม่เพิ่มค่าไหน (บางค่าเพิ่มทุก ๆ หลายแต้ม)`;
  };
  let pending: { id: string; ok: boolean; timer: number } | null = null; let lastReq: { id: string; key: string } | null = null;
  let message: { text: string; timer: number } | null = null;
  const bookedCost = () => STAT_KEYS.reduce((a, k) => a + (booked[k] ? statCostN(last!.stats[k], booked[k]) : 0), 0);
  const bookedTotal = () => STAT_KEYS.reduce((a, k) => a + booked[k], 0);
  const remaining = () => (last ? last.points - bookedCost() : 0);
  const canAdd = (k: StatKey) => !!last && !pending && last.stats[k] + booked[k] < STAT_MAX && remaining() >= statCost(last.stats[k] + booked[k]);
  /** จองเพิ่ม (หรือตั้งเป็น n) เท่าที่แต้มและเพดานพอ — จองฝั่ง client เท่านั้น server ตรวจซ้ำตอนยืนยัน */
  const setBooked = (k: StatKey, n: number) => {
    if (!last || pending) return;
    n = Math.max(0, Math.floor(Number.isFinite(n) ? n : 0));
    booked[k] = 0;
    let take = 0;
    while (take < n && last.stats[k] + take < STAT_MAX && remaining() >= statCost(last.stats[k] + take)) { booked[k] = ++take; }
    render();
  };
  const clamp = () => {
    if (!last) return;
    for (const k of STAT_KEYS) booked[k] = Math.max(0, Math.min(booked[k], STAT_MAX - last.stats[k]));
    while (bookedCost() > last.points) { const k = [...STAT_KEYS].reverse().find((x) => booked[x] > 0); if (!k) break; booked[k]--; }
  };
  for (const m of MAIN) {
    const row = el("div", "sd-row");
    const img = el("img") as HTMLImageElement; img.src = `${A}${m.key}.png`; img.alt = ""; img.draggable = false;
    const nm = el("div", "sd-nm", `<div><strong>${m.th}</strong><em>${m.en}</em></div><span></span>`);
    const val = el("div", "sd-val", `<strong>5</strong><small></small>`);
    const input = el("input", "sd-in") as HTMLInputElement; input.type = "number"; input.min = "0"; input.inputMode = "numeric"; input.placeholder = "0"; input.setAttribute("aria-label", `จำนวนแต้มที่จะเพิ่ม ${m.en}`);
    const plus = el("button", "sd-plus", PLUS) as HTMLButtonElement; plus.type = "button"; plus.style.cssText = `background:${m.color};box-shadow:0 0 0 2px ${m.shade},0 3px 0 2px ${m.shade},inset 0 -5px 0 #0003`; plus.setAttribute("aria-label", `เพิ่ม ${m.en}`);
    const p10 = el("button", "sd-p10", "+10") as HTMLButtonElement; p10.type = "button"; p10.style.cssText = `background:${m.color};box-shadow:0 0 0 2px ${m.shade},0 3px 0 1px ${m.shade}`; p10.setAttribute("aria-label", `เพิ่ม ${m.en} 10 ขั้น`);
    row.append(img, nm, val, input, plus, p10); rowsBox.append(row);
    bindTip(img, () => `${m.en} (${m.desc})${perPoint(m.key, m.en)}`);   // ผู้ใช้ขอ 2026-10-20: ชี้แล้วบอกว่า 1 แต้มได้อะไร (คิดจากค่าจริงของตัวละคร + แต้มที่จองไว้)
    nm.addEventListener("pointerenter", () => showTip(img, `${m.en} (${m.desc})${perPoint(m.key, m.en)}`));
    rows[m.key] = { val, strong: val.querySelector("strong")!, bonus: val.querySelector("small")!, cost: nm.querySelector("span")!, input, plus, p10, shown: 5 };
    input.addEventListener("change", () => setBooked(m.key, Number(input.value)));
    p10.addEventListener("click", () => setBooked(m.key, booked[m.key] + 10));
    // + : จอง 1 แต้ม · กดค้างจองต่อเนื่อง
    let timer = 0; const stop = () => { clearTimeout(timer); clearInterval(timer); timer = 0; };
    const add = () => { if (!canAdd(m.key)) { stop(); return; } booked[m.key]++; render(); };
    plus.addEventListener("pointerdown", (e) => { e.preventDefault(); add(); timer = window.setTimeout(() => { timer = window.setInterval(add, 110); }, 400); });
    for (const ev of ["pointerup", "pointerleave", "pointercancel"]) plus.addEventListener(ev, stop);
    plus.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); add(); } });
  }
  const btns = el("div", "sd-btns");
  const cancel = el("button", "sd-btn bronze", "ยกเลิก") as HTMLButtonElement, auto = el("button", "sd-btn bronze", "อัพออโต้") as HTMLButtonElement, confirmB = el("button", "sd-btn gold", "ยืนยัน") as HTMLButtonElement;
  for (const b of [cancel, auto, confirmB]) b.type = "button";
  auto.hidden = !hooks.onAuto; auto.title = "เลือกแบบแนะนำของอาชีพ/สาย แล้วดูแผนก่อนยืนยัน (ไม่คืนแต้ม)";
  btns.append(cancel, auto, confirmB);
  c2.append(head, rowsBox, btns);

  // ---- ขวา: ค่าความสามารถ 3 กลุ่ม
  const c3 = el("section", "sd-col c3");
  type GR = { cell: string; v: HTMLElement; shown: string };
  const grs: GR[] = [];
  for (const g of GROUPS) {
    const box = el("div", "sd-g", `<h3><img src="${A}${g.icon}.png" alt="">${g.title}</h3>`);
    for (const r of g.rows) {
      const line = el("div", "sd-gr", `<span><img src="${A}${r.icon}.png" alt=""><span><strong>${r.en}</strong> <span class="t">${r.th}</span></span></span><span class="v"></span>`);
      box.append(line); bindTip(line, () => DV_META[r.cell].tip + bookSrcLine(r.cell, last?.book));
      grs.push({ cell: r.cell, v: line.querySelector<HTMLElement>(".v")!, shown: "" });
    }
    c3.append(box);
  }
  body.append(c1, c2, c3);

  // ---- ยืนยันรีเซ็ต
  const dlg = el("div", "sd-dlg", `<div role="dialog" aria-modal="true" aria-labelledby="sd-rt"><img src="${A}gem-pt.png" alt=""><h2 id="sd-rt">รีเซ็ตสเตตัสทั้งหมด?</h2><p>สเตตัสทุกตัวจะกลับเป็น 5 และคืนแต้มทั้งหมดให้แจกใหม่<br><span data-rcl>ใช้ <strong>${fmtN(STAT_RESET_COST)} เบี้ย</strong></span></p><div class="sd-btns"><button type="button" class="sd-btn bronze" data-no>ยกเลิก</button><button type="button" class="sd-btn gold" data-yes>รีเซ็ต</button></div></div>`);
  dlg.hidden = true; wrap.append(dlg);
  redBtn.addEventListener("click", () => { if (!pending) dlg.hidden = false; });
  dlg.querySelector("[data-no]")!.addEventListener("click", () => { dlg.hidden = true; });
  dlg.querySelector("[data-yes]")!.addEventListener("click", () => { dlg.hidden = true; booked = zero(); lastReq = null; hooks.onReset(); render(); });
  dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.hidden = true; });

  const say = (text: string) => { if (message) clearTimeout(message.timer); message = { text, timer: window.setTimeout(() => { message = null; render(); }, 4500) }; };
  cancel.addEventListener("click", () => { if (pending) return; booked = zero(); lastReq = null; render(); });
  // ---- อัพออโต้: หน้ายืนยัน (เลือกแบบ + แผนที่จะอัพ) → ยืนยันจึงส่ง
  const adlg = el("div", "sd-dlg", `<div class="sd-auto" role="dialog" aria-modal="true" aria-labelledby="sd-at"><h2 id="sd-at">อัพสเตตัสอัตโนมัติ</h2><p>เลือกแบบตามสายที่เล่น ตรวจดูสิ่งที่จะอัพ แล้วกดยืนยัน (ใช้แต้มถาวร รีเซ็ตต้องเสียเบี้ย)</p><div class="sd-apre" role="radiogroup" aria-label="แบบแนะนำ"></div><ul class="sd-aplan" aria-live="polite"></ul><p class="sd-asum"></p><div class="sd-btns"><button type="button" class="sd-btn bronze" data-no>ยกเลิก</button><button type="button" class="sd-btn gold" data-yes>ยืนยัน</button></div></div>`);
  adlg.hidden = true; wrap.append(adlg);
  const apre = adlg.querySelector<HTMLElement>(".sd-apre")!, aplan = adlg.querySelector<HTMLElement>(".sd-aplan")!, asum = adlg.querySelector<HTMLElement>(".sd-asum")!, ayes = adlg.querySelector<HTMLButtonElement>("[data-yes]")!;
  const toast = el("div", "sd-toast"); toast.hidden = true; toast.setAttribute("role", "status"); wrap.append(toast);
  let toastTimer = 0;
  const showToast = (text: string) => { toast.textContent = text; toast.hidden = false; clearTimeout(toastTimer); toastTimer = window.setTimeout(() => { toast.hidden = true; }, 4500); };
  let autoPick: string | null = null;   // แบบที่เลือกล่าสุด (จำระหว่างเปิดหน้าต่าง · แบบไม่ใช่ของอาชีพตอนนี้ = กลับไปแบบเริ่มต้น)
  let autoPlan: { preset: StatAutoPreset; add: Stats; used: number } | null = null;
  let autoWait: { add: Stats; used: number; name: string; points: number; timer: number } | null = null;   // ส่งแล้ว รอ stats ใหม่
  function renderAuto() {
    if (!last) return;
    const list = statAutoPresetsFor(last.cls), path = hooks.pathOf?.() ?? null, def = defaultStatAutoPreset(last.cls, path);
    if (!autoPick || !list.some((p) => p.id === autoPick)) autoPick = def.id;
    const plan = planStatAuto(last.stats, last.points, last.cls, autoPick, path);
    autoPlan = plan;
    apre.replaceChildren(...list.map((p) => {
      const b = el("button", "", `<b></b>${p.path && p.path === path ? "<em>สายของคุณ</em>" : !p.path && !path ? "<em>ตอนนี้</em>" : ""}<span></span>`) as HTMLButtonElement;
      b.type = "button"; b.setAttribute("role", "radio"); b.setAttribute("aria-checked", String(p.id === plan.preset.id));
      (b.querySelector("b") as HTMLElement).textContent = p.name; (b.querySelector("span") as HTMLElement).textContent = p.line;
      b.addEventListener("click", () => { autoPick = p.id; renderAuto(); });
      return b;
    }));
    const cur = last.stats;
    const lines = STAT_KEYS.filter((k) => plan.add[k] > 0).map((k) => {
      const li = el("li"); li.textContent = `${k.toUpperCase()} ${cur[k]} → ${cur[k] + plan.add[k]} `;
      const b = el("b"); b.textContent = `(+${plan.add[k]})`; li.append(b); return li;
    });
    if (!lines.length) { const li = el("li", "none"); li.textContent = last.points > 0 ? "แต้มไม่พอสำหรับอัพแบบนี้ (หรือค่าที่แบบนี้เน้นเต็มแล้ว)" : "ไม่มีแต้มว่างให้อัพ"; lines.push(li); }
    aplan.replaceChildren(...lines);
    asum.textContent = `ใช้ ${fmtN(plan.used)} แต้ม · เหลือ ${fmtN(last.points - plan.used)} แต้ม`;
    ayes.disabled = plan.used <= 0;
  }
  const closeAuto = () => { adlg.hidden = true; autoPlan = null; };
  auto.addEventListener("click", () => {
    if (!last || pending || autoWait || bookedTotal() > 0 || remaining() <= 0) return;
    renderAuto(); adlg.hidden = false; ayes.focus();
  });
  adlg.querySelector("[data-no]")!.addEventListener("click", closeAuto);
  adlg.addEventListener("click", (e) => { if (e.target === adlg) closeAuto(); });
  adlg.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); closeAuto(); } });
  ayes.addEventListener("click", () => {
    if (!last || !autoPlan || autoPlan.used <= 0 || pending || autoWait) return;
    const pl = autoPlan, expect: Partial<Stats> = {};
    for (const k of STAT_KEYS) if (pl.add[k] > 0) expect[k] = pl.add[k];
    autoWait = { add: pl.add, used: pl.used, name: pl.preset.name, points: last.points, timer: window.setTimeout(() => { autoWait = null; render(); }, 8000) };
    closeAuto(); render();
    hooks.onAuto?.({ preset: pl.preset.id, expect });
  });
  confirmB.addEventListener("click", () => {
    if (!last || pending || bookedTotal() <= 0) return;
    const add: StatBatchAdd = {};
    for (const k of STAT_KEYS) if (booked[k] > 0) add[k.toUpperCase() as StatBatchKey] = booked[k];
    const key = JSON.stringify(add);
    const id = lastReq && lastReq.key === key ? lastReq.id : newId();   // หมดเวลารอแล้วกดซ้ำ = id เดิม (กันหักซ้ำ)
    lastReq = { id, key };
    if (message) { clearTimeout(message.timer); message = null; }
    pending = { id, ok: false, timer: window.setTimeout(() => { if (pending && pending.id === id && !pending.ok) { pending = null; say("ไม่ได้รับคำตอบจากเซิร์ฟเวอร์ กดยืนยันอีกครั้ง"); render(); } }, 8000) };
    render(); hooks.onBatch(id, add);
  });

  const SCALED: ReadonlySet<string> = new Set(["maxHp", "maxSp", "atk", "ratk", "matkMin", "matkMax"]);
  // ---- วาดตามสถานะ
  /** ค่ารองแบบเดียวกับ server: derive + ค่าประจำอาชีพ (เดิมไม่คิดอาชีพ → หมอผีหลบ −100% ตัวอย่างขึ้น FLEE +17.7 แต่จริง 0 · เลือดตัวอย่างสูงกว่าจริง · ผู้เล่นแจ้ง 2026-10-30) */
  function derivedOf(level: number, st: Stats, gear: Parameters<typeof derive>[2]): Derived { return applyClassTraits(derive(level, st, gear), last?.cls, level); }
  function previewOf(): Derived | null {
    if (!last || bookedTotal() <= 0) return null;
    const next = { ...last.stats }; for (const k of STAT_KEYS) next[k] += booked[k];
    const gear = gearOf(last.equip, levelsOfInst(last.equipInst), undefined, undefined, rollsOfInst(last.equipInst));
    const a = derivedOf(last.level, last.stats, gear), b = derivedOf(last.level, next, gear);
    const out = { ...last.derived } as Record<string, number>;
    for (const k of Object.keys(a) as (keyof Derived)[]) if (typeof a[k] === "number" && typeof b[k] === "number" && typeof out[k] === "number") {
      const d = (b[k] as number) - (a[k] as number);
      out[k] = out[k] + (SCALED.has(k) && (a[k] as number) > 0 ? d * (out[k] / (a[k] as number)) : d);   // ค่าที่คูณ % จากพาสซีฟ/บัฟ/อุปกรณ์ทีหลัง: ส่วนต่างคูณอัตราเดียวกับค่าจริง
    }
    return out as unknown as Derived;
  }
  const pop = (e: HTMLElement) => { e.classList.remove("sd-pop"); void e.offsetWidth; e.classList.add("sd-pop"); };
  function render() {
    if (!last) return;
    const rem = remaining(), pv = previewOf(), any = bookedTotal() > 0;
    (head.firstElementChild as HTMLElement).textContent = last.level < STAT_POINTS_FROM_LEVEL && last.points <= 0 ? `ได้แต้มสเตตัสเมื่อถึงเลเวล ${STAT_POINTS_FROM_LEVEL}` : "แต้มสเตตัสคงเหลือ";   // เลเวล 1–15 ไม่ได้แต้ม
    for (const m of MAIN) {
      const r = rows[m.key], base = last.stats[m.key], shown = base + booked[m.key], bo = last.bonus[m.key];
      r.strong.textContent = String(shown); r.val.classList.toggle("booked", booked[m.key] > 0);
      if (r.shown !== shown) { r.shown = shown; pop(r.strong); }
      r.bonus.textContent = bo ? `${bo > 0 ? "+" : ""}${bo}` : "";
      r.cost.textContent = shown >= STAT_MAX ? "สูงสุดแล้ว" : `ใช้ ${statCost(shown)} แต้ม/ขั้น`;
      if (document.activeElement !== r.input) r.input.value = booked[m.key] ? String(booked[m.key]) : "";
      r.input.disabled = !!pending; r.plus.disabled = !canAdd(m.key); r.p10.disabled = !canAdd(m.key);
    }
    const cur = last.derived, now = pv ?? cur;
    for (const g of grs) {
      const a = format(g.cell, cur, last.maxHp, last.maxSp, last.cls), b = pv ? format(g.cell, now, now.maxHp, now.maxSp, last.cls) : a;
      const d = Math.round((b.main - a.main) * 10 ** a.dec) / 10 ** a.dec;
      const html = `${b.text}${pv && d > 0 ? ` <i>▲${a.dec ? d.toFixed(a.dec) : d}</i>` : ""}`;
      if (g.shown !== html) { g.shown = html; g.v.innerHTML = html; pop(g.v); }
    }
    ptsBox.classList.toggle("err", !!message);
    ptsNum.textContent = message ? message.text : String(rem);
    cancel.disabled = !any || !!pending; auto.disabled = !!pending || !!autoWait || any || rem <= 0; confirmB.disabled = !any || !!pending;
    confirmB.textContent = pending ? "กำลังส่ง…" : "ยืนยัน";
    redBtn.disabled = !!pending; wrap.setAttribute("aria-busy", String(!!pending));
    {   // ราคารีเซ็ตครั้งถัดไปจาก server (ครั้งแรกฟรี · ผู้ใช้สั่ง 2026-10-23)
      const rc = last?.statResetCost ?? STAT_RESET_COST;
      redBtn.querySelector<HTMLElement>("[data-rc]")!.textContent = rc > 0 ? `${fmtN(rc)} เบี้ย` : "ฟรีครั้งแรก";
      dlg.querySelector<HTMLElement>("[data-rcl]")!.innerHTML = rc > 0 ? `ใช้ <strong>${fmtN(rc)} เบี้ย</strong>` : "<strong>ครั้งแรกฟรี</strong> (ครั้งต่อไป " + fmtN(STAT_RESET_COST) + " เบี้ย)";
    }
    // การ์ดตัวละคร
    (who.querySelector("span") as HTMLElement).textContent = `Lv.${last.level} · ${classNameOf(last.cls)}`;
    const pct = (a: number, b: number) => `${Math.max(0, Math.min(100, b > 0 ? (a / b) * 100 : 0))}%`;
    hp.fill.style.width = pct(last.hp, last.maxHp); hp.txt.textContent = `${fmtN(last.hp)} / ${fmtN(last.maxHp)}`;
    sp.fill.style.width = pct(last.sp, last.maxSp); sp.txt.textContent = `${fmtN(last.sp)} / ${fmtN(last.maxSp)}`;
    ex.fill.style.width = pct(last.exp, last.expNext); ex.txt.textContent = last.expNext > 0 ? `${((last.exp / last.expNext) * 100).toFixed(1)}%` : "MAX";
  }

  return {
    update(s) {
      if (autoWait && last) {   // ผลอัพออโต้: ค่าเพิ่มตามแผนเป๊ะ = ขึ้นสรุป · ไม่ตรง (server ปฏิเสธและแจ้งเอง) = เลิกรอเฉย ๆ
        const w = autoWait, prev = last.stats;
        if (STAT_KEYS.every((k) => s.stats[k] === prev[k] + w.add[k]) && s.points === w.points - w.used) showToast(`อัพแล้ว (${w.name}): ${statAutoSummary(w.add)} · ใช้ ${fmtN(w.used)} แต้ม`);
        clearTimeout(w.timer); autoWait = null;
      }
      last = s;
      if (pending && pending.ok) { clearTimeout(pending.timer); pending = null; booked = zero(); lastReq = null; } else clamp();
      render();
      if (!adlg.hidden) renderAuto();
    },
    reply(m: StatReply) {
      if (!pending || m.id !== pending.id) return;
      if (m.t === "stat_ok") {
        pending.ok = true; const id = pending.id; clearTimeout(pending.timer);
        pending.timer = window.setTimeout(() => { if (pending && pending.id === id) { pending = null; booked = zero(); lastReq = null; render(); } }, 1500);
        render();
      } else { clearTimeout(pending.timer); pending = null; lastReq = null; say(STAT_ERROR_TH[m.code] ?? STAT_ERROR_TH.BAD_REQUEST); clamp(); render(); }
    },
    state: () => ({ booked: { ...booked }, pending: !!pending, remaining: remaining(), previewOn: true }),
  };
}
