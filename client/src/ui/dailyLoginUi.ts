// หน้าต่างรางวัลล็อกอินรายวัน 30 วัน (แพ็ก daily_login · ผู้ใช้สั่ง 2026-11-01) · ตารางรางวัล/กติกา shared/dailyLogin.ts · ภาพ /ui/daily-login/
// ไม่เด้งเองตอนเข้าเกม (iPhone แครช) · เปิดจากปุ่ม "รางวัล" ในเมนู (เหตุการณ์ open-daily) และปุ่มในตั้งค่า · server ตัดสินทุกอย่าง client ส่งแค่ daily_claim / daily_state
// คลาสทั้งหมดขึ้นต้น dlr- กันชน CSS ของเกม · ขนาดหน้าต่างยืดตามจอ (PC สูงสุด 1200×820 · มือถือแนวตั้ง 3 คอลัมน์ · แนวนอนจอเตี้ยใช้หัวแบบย่อ)
import { DAILY_CHESTS, DAILY_DAYS, DAILY_REWARDS, type DailyGrant } from "../../../shared/dailyLogin";

const IMG = "/ui/daily-login/";
const TH_MONTH = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const NOTE = "ทุกวันได้ยันต์ธาตุ 1 ใบ วนครบ 6 ธาตุ · ทุก 5 วันได้ทอง 10 · ช่องแดงคือรางวัลใหญ่ · ชี้หรือแตะไอเทมเพื่อดูชื่อ";
const BOUND_NOTE = "ไอเทมทุกชิ้นยกเว้นทองและเบี้ย ผูกตัวละคร";

const CSS = `
#dlr-ov { position: fixed; inset: 0; z-index: 60; display: grid; place-items: center; background: rgba(20,4,2,.66); font-family: 'Sarabun', sans-serif; color: #4a2a12; -webkit-tap-highlight-color: transparent; }
#dlr-ov[hidden] { display: none; }
#dlr-ov * { box-sizing: border-box; }
#dlr-ov button { font-family: inherit; cursor: pointer; padding: 0; border: 0; background: none; color: inherit; }
.dlr-win { --b: 46px; position: relative; display: flex; flex-direction: column; width: min(1200px, calc(100vw - 12px)); height: min(820px, calc(100dvh - 12px)); padding: calc(var(--b) * .78) calc(var(--b) * .7) calc(var(--b) * .62); isolation: isolate; }
.dlr-win::before { content: ""; position: absolute; inset: calc(var(--b) * .42); z-index: -1; background: #f6ead0 url(${IMG}kranok_cream_tile.webp) 0 0 / 220px repeat; }
.dlr-win::after { content: ""; position: absolute; inset: 0; z-index: 5; pointer-events: none; border: var(--b) solid transparent; border-image: url(${IMG}frame_9slice.webp) 150 round; }
.dlr-title { position: absolute; left: 50%; top: calc(var(--b) * -.42); z-index: 6; transform: translateX(-50%); width: min(440px, 62%); aspect-ratio: 1050 / 222; display: grid; place-items: center; background: url(${IMG}title_plaque.webp) center / 100% 100% no-repeat; color: #fff3c8; font-weight: 700; font-size: clamp(16px, 2.3vw, 25px); padding-bottom: .2em; text-shadow: 0 2px 0 #5a0b07, 0 0 6px rgba(0,0,0,.4); white-space: nowrap; pointer-events: none; }
#dlr-ov .dlr-x { position: absolute; z-index: 7; right: -4px; top: -4px; width: 54px; height: 54px; background: url(${IMG}btn_close.webp) center / contain no-repeat; transition: transform .15s; }
#dlr-ov .dlr-x:hover { transform: scale(1.08) rotate(8deg); }
.dlr-bar { flex: none; display: flex; align-items: center; gap: 14px; margin-top: 10px; padding: 8px 18px 8px 10px; border-radius: 10px; background: linear-gradient(180deg, #a3221a, #74100b); border: 2px solid #e7b54d; box-shadow: inset 0 0 0 2px #5c0c08, 0 2px 4px rgba(60,10,0,.35); color: #fff0c6; }
.dlr-cal { flex: none; width: 64px; height: 64px; object-fit: contain; }
.dlr-cnt { flex: none; line-height: 1.15; }
.dlr-cnt small { display: block; font-size: 14px; font-weight: 600; color: #f6d89a; }
.dlr-cnt b { font-size: 30px; color: #ffd34d; } .dlr-cnt span { font-size: 18px; font-weight: 700; }
.dlr-track { position: relative; flex: 1; min-width: 0; height: 64px; margin: 0 26px 0 14px; }
.dlr-line { position: absolute; left: 0; right: 0; top: 24px; height: 14px; border-radius: 7px; background: #3a0604 radial-gradient(circle, #d7a744 1.6px, transparent 2px) 0 50% / 22px 100% repeat-x; border: 1px solid #c58f35; overflow: hidden; }
.dlr-fill { height: 100%; border-radius: 7px; background: linear-gradient(180deg, #ffe08a, #f0a530 60%, #d07a18); box-shadow: 0 0 6px rgba(255,200,80,.8); }
.dlr-mk { position: absolute; top: 0; width: 54px; transform: translateX(-50%); text-align: center; pointer-events: none; }
.dlr-mk img { display: block; width: 46px; height: 42px; margin: 0 auto; object-fit: contain; filter: drop-shadow(0 2px 2px rgba(0,0,0,.5)); }
.dlr-mk.off img { filter: grayscale(1) brightness(.85) drop-shadow(0 2px 2px rgba(0,0,0,.5)); }
.dlr-mk span { display: block; font-size: 12px; font-weight: 700; color: #ffe7ad; text-shadow: 0 1px 0 #3a0604; white-space: nowrap; }
.dlr-st { flex: none; display: flex; justify-content: space-between; gap: 6px 16px; flex-wrap: wrap; padding: 8px 4px 6px; font-size: 15px; font-weight: 600; color: #7a3a14; }
.dlr-st b { color: #a8150f; }
.dlr-sc { position: relative; flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; touch-action: pan-y; padding: 22px 6px 10px; scrollbar-width: thin; scrollbar-color: #b2832e #ecdcb5; }
.dlr-sc::-webkit-scrollbar { width: 10px; } .dlr-sc::-webkit-scrollbar-track { background: #ecdcb5; border-radius: 5px; } .dlr-sc::-webkit-scrollbar-thumb { background: #b2832e; border-radius: 5px; }
.dlr-grid { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 26px 16px; }
.dlr-c { position: relative; aspect-ratio: 438 / 600; container-type: inline-size; user-select: none; }
.dlr-fr { position: absolute; left: 0; top: 0; width: 100%; height: 100%; pointer-events: none; }
.dlr-c.big .dlr-fr { left: -1.8%; top: -4.2%; width: 103.6%; height: 107%; }
.dlr-c.today .dlr-fr { left: -3.1%; top: -.8%; width: 106.2%; height: 104.5%; }
.dlr-c.today { cursor: pointer; }
.dlr-c.today::before { content: ""; position: absolute; inset: 4% -2% -2%; border-radius: 9%; box-shadow: 0 0 18px 6px rgba(255,214,70,.95); opacity: .35; animation: dlrGlow 1.4s ease-in-out infinite; pointer-events: none; }
.dlr-c.done > :not(.dlr-ok, .dlr-day) { opacity: .55; filter: saturate(.45) brightness(.97); }
.dlr-c.done .dlr-day { opacity: .8; }
.dlr-day { position: absolute; left: 22%; right: 22%; top: 10.6%; height: 9%; display: grid; place-items: center; font-size: 8.6cqw; font-weight: 700; color: #fff3cf; text-shadow: 0 1px 0 #6a0d07; white-space: nowrap; pointer-events: none; }
.dlr-c.big .dlr-day { left: 27%; right: 27%; top: 13.5%; height: 9.5%; border-radius: 99px; background: linear-gradient(180deg, #8f1610, #5e0905); border: 1px solid #f0c45a; font-size: 8cqw; }
.dlr-its { position: absolute; left: 9%; right: 9%; top: 26%; bottom: 9%; display: flex; flex-wrap: wrap; align-content: center; justify-content: center; gap: 4cqw 5cqw; }
.dlr-c.big .dlr-its { top: 27%; bottom: 15%; gap: 3cqw 3.5cqw; }
.dlr-it { position: relative; width: 33cqw; height: 33cqw; border-radius: 5cqw; background: linear-gradient(180deg, #fbf3df, #ead7ad); border: .7cqw solid #c9a15a; box-shadow: inset 0 0 0 .5cqw rgba(255,255,255,.6); display: grid; place-items: center; }
.dlr-its.n5 .dlr-it { width: 23cqw; height: 23cqw; border-radius: 4cqw; }
.dlr-it.gold { background: linear-gradient(180deg, #ffe7a0, #e7b03c); border-color: #a86e12; }
.dlr-it img { width: 82%; height: 82%; object-fit: contain; pointer-events: none; }
.dlr-q { position: absolute; right: -2.5cqw; bottom: -2.2cqw; min-width: 9cqw; padding: 0 1.6cqw; border-radius: 99px; background: #5b1a0c; border: .5cqw solid #e2b25a; color: #fff; font-size: 6.4cqw; font-weight: 700; line-height: 1.35; text-align: center; white-space: nowrap; pointer-events: none; }
.dlr-ok { position: absolute; left: 50%; top: 56%; width: 46%; aspect-ratio: 1; transform: translate(-50%, -50%); background: url(${IMG}check.webp) center / contain no-repeat; filter: drop-shadow(0 3px 3px rgba(0,0,0,.45)); pointer-events: none; z-index: 2; }
.dlr-ft { flex: none; display: flex; align-items: center; gap: 14px; padding-top: 10px; }
.dlr-note { flex: 1; min-width: 0; font-size: 13.5px; font-weight: 600; color: #6b3a18; line-height: 1.45; }
#dlr-ov .dlr-btn { flex: none; height: 56px; min-width: 240px; padding: 0 34px; background: url(${IMG}ui_btn_red.webp) center / 100% 100% no-repeat; color: #fff2c6; font-size: 19px; font-weight: 700; text-shadow: 0 2px 0 #4a0604; transition: transform .15s, filter .15s; }
#dlr-ov .dlr-btn.gold { min-width: 140px; background-image: url(${IMG}ui_btn.webp); color: #6a1408; text-shadow: 0 1px 0 #ffe9a8; }
#dlr-ov .dlr-btn:not(:disabled):hover { transform: translateY(-2px); filter: brightness(1.08); }
#dlr-ov .dlr-btn:disabled { filter: grayscale(1) brightness(.92); cursor: default; }
.dlr-tip { position: fixed; z-index: 70; max-width: 240px; padding: 5px 10px; border-radius: 8px; background: #3a1206; border: 1px solid #e2b25a; color: #fff2cf; font: 600 14px/1.35 'Sarabun', sans-serif; pointer-events: none; box-shadow: 0 3px 8px rgba(0,0,0,.4); }
.dlr-tip[hidden] { display: none; }
.dlr-tip small { display: block; color: #f3c873; font-size: 12px; }
.dlr-pop { position: absolute; inset: 0; z-index: 8; display: grid; place-items: center; background: rgba(30,6,2,.55); }
.dlr-dlg { position: relative; width: min(680px, 94%); max-height: 96%; overflow: hidden; padding: 0 4px; border: 58px solid transparent; border-image: url(${IMG}ui_dlg.webp) 170 fill / 58px stretch; text-align: center; }
.dlr-dlg h3 { position: relative; margin: -6px 0 4px; font-size: 22px; font-weight: 700; color: #a8150f; }
.dlr-burst { position: absolute; left: 50%; top: 50%; width: 360px; height: 360px; margin: -180px 0 0 -180px; background: url(${IMG}pop_burst.webp) center / contain no-repeat; opacity: .8; animation: dlrSpin 9s linear infinite; pointer-events: none; }
.dlr-got { position: relative; display: flex; flex-wrap: wrap; justify-content: center; gap: 10px 12px; margin: 8px 0 10px; }
.dlr-g { width: 92px; }
.dlr-g .dlr-it { width: 68px; height: 68px; margin: 0 auto; border-width: 2px; border-radius: 12px; animation: dlrPop .45s cubic-bezier(.2,1.6,.4,1) both; }
.dlr-g .dlr-q { font-size: 12px; right: -6px; bottom: -6px; min-width: 22px; padding: 0 5px; border-width: 1px; }
.dlr-g p { margin: 6px 0 0; font-size: 13px; font-weight: 700; line-height: 1.25; color: #4a2a12; }
.dlr-bn { position: relative; margin: 2px 0 8px; font-size: 13.5px; font-weight: 600; color: #8a3c12; }
#dlr-ov .dlr-dlg .dlr-btn { position: relative; min-width: 180px; height: 50px; }
@keyframes dlrGlow { 50% { opacity: 1; } }
@keyframes dlrSpin { to { transform: rotate(360deg); } }
@keyframes dlrPop { from { transform: scale(.3); opacity: 0; } }
@media (max-width: 760px) {
  .dlr-win { --b: 30px; width: min(420px, calc(100vw - 8px)); height: min(860px, calc(100dvh - 8px)); padding: calc(var(--b) * .95) calc(var(--b) * .85) calc(var(--b) * .7); }
  .dlr-win::before { inset: calc(var(--b) * .4); }
  .dlr-title { width: 72%; font-size: 18px; top: -6px; }
  #dlr-ov .dlr-x { width: 44px; height: 44px; right: -6px; top: -6px; }
  .dlr-bar { flex-wrap: wrap; gap: 4px 10px; padding: 8px 12px 6px; }
  .dlr-cal { width: 52px; height: 52px; } .dlr-cnt b { font-size: 26px; }
  .dlr-track { flex: 1 1 100%; height: 50px; margin: 0 20px; }
  .dlr-line { top: 18px; height: 12px; }
  .dlr-mk { width: 40px; } .dlr-mk img { width: 38px; height: 36px; margin-top: 3px; } .dlr-mk span { display: none; }
  .dlr-st { flex-direction: column; font-size: 13.5px; padding: 6px 2px 2px; }
  .dlr-sc { padding: 18px 2px 8px; }
  .dlr-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 18px 10px; }
  .dlr-ft { flex-wrap: wrap; gap: 8px; }
  .dlr-note { flex: 1 1 100%; font-size: 12.5px; }
  #dlr-ov .dlr-btn { flex: 1; min-width: 0; height: 48px; font-size: 17px; padding: 0 12px; }
  #dlr-ov .dlr-btn.gold { flex: 0 0 34%; min-width: 0; }
  .dlr-burst { width: 260px; height: 260px; margin: -130px 0 0 -130px; }
  .dlr-dlg { border-width: 38px; padding: 0; } .dlr-dlg h3 { margin: 6px 0 2px; font-size: 19px; } .dlr-g { width: 80px; } .dlr-g .dlr-it { width: 58px; height: 58px; }
}
@media (max-height: 520px) and (min-width: 761px) {
  .dlr-win { --b: 30px; height: calc(100dvh - 6px); padding: calc(var(--b) * 1.45) calc(var(--b) * .85) calc(var(--b) * .65); }
  .dlr-title { width: 220px; font-size: 15px; top: -4px; }
  #dlr-ov .dlr-x { width: 42px; height: 42px; }
  .dlr-bar { margin-top: 0; padding: 3px 12px 3px 6px; gap: 8px; }
  .dlr-cal { width: 40px; height: 40px; } .dlr-cnt small { display: none; } .dlr-cnt b { font-size: 22px; } .dlr-cnt span { font-size: 15px; }
  .dlr-track { height: 40px; } .dlr-line { top: 14px; height: 10px; } .dlr-mk img { width: 32px; height: 30px; margin-top: 2px; } .dlr-mk span { display: none; }
  .dlr-st { padding: 3px 2px 0; font-size: 13px; }
  .dlr-sc { padding-top: 14px; } .dlr-grid { gap: 16px 10px; }
  .dlr-ft { padding-top: 4px; } .dlr-note { font-size: 12px; } #dlr-ov .dlr-btn { height: 40px; font-size: 16px; min-width: 190px; } #dlr-ov .dlr-btn.gold { min-width: 110px; }
  .dlr-burst { width: 240px; height: 240px; margin: -120px 0 0 -120px; } .dlr-dlg { border-width: 36px; padding: 0; } .dlr-dlg h3 { margin: 8px 0 0; font-size: 18px; } .dlr-got { margin: 2px 0 4px; } #dlr-ov .dlr-dlg .dlr-btn { height: 40px; } .dlr-g .dlr-it { width: 52px; height: 52px; }
}
body.lite #dlr-ov *, body.reduce-motion #dlr-ov * { animation: none !important; transition: none !important; }
`;

/** จำนวนบนป้าย: 1 = ไม่แสดง · 5000 = x5K · 10 = x10 */
export const qtyText = (n: number): string => (n <= 1 ? "" : n >= 1000 && n % 1000 === 0 ? `x${n / 1000}K` : `x${n.toLocaleString("en-US")}`);
const fmt = (n: number) => n.toLocaleString("en-US");
const icon = (g: DailyGrant) => `${IMG}items/${g.key}.webp`;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export interface DailyMsg { claims: number; canClaim: boolean; y?: number; m?: number; days?: number; date?: number; nextAt?: number; got?: number }

export function mountDailyLogin(send: () => void, requestState: () => void = () => {}) {
  const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
  const ov = document.createElement("div"); ov.id = "dlr-ov"; ov.hidden = true; document.body.appendChild(ov);
  const tip = document.createElement("div"); tip.className = "dlr-tip"; tip.hidden = true; document.body.appendChild(tip);
  let s: DailyMsg = { claims: 0, canClaim: false }, known = false, sent = false, popSlot = 0;
  let timer = 0, waitedFor = 0, retries = 0;

  const itemHtml = (g: DailyGrant, delay = -1) => `<div class="dlr-it${g.gold ? " gold" : ""}"${delay >= 0 ? ` style="animation-delay:${delay}s"` : ""} data-tip="${esc(g.name)}" data-q="${g.qty}" data-b="${g.bound ? 1 : 0}"><img src="${icon(g)}" alt="" draggable="false">${qtyText(g.qty) ? `<span class="dlr-q">${qtyText(g.qty)}</span>` : ""}</div>`;
  const cell = (i: number) => {
    const d = DAILY_REWARDS[i], n = i + 1, done = n <= s.claims, today = s.canClaim && n === s.claims + 1;
    const fr = today ? "fr_today" : d.big ? "fr_big" : "fr_day";
    return `<div class="dlr-c${d.big ? " big" : ""}${today ? " today" : ""}${done ? " done" : ""}" data-n="${n}"${today ? ` role="button" tabindex="0" aria-label="รับรางวัลวันที่ ${n}"` : ""}>
      <img class="dlr-fr" src="${IMG}${fr}.webp" alt="" draggable="false"><div class="dlr-day">วันที่ ${n}</div>
      <div class="dlr-its${d.items.length >= 5 ? " n5" : ""}">${d.items.map((g) => itemHtml(g)).join("")}</div>${done ? `<div class="dlr-ok"></div>` : ""}</div>`;
  };
  const roundText = () => {
    if (!s.m || !s.y) return "ไม่ต้องเข้าติดกัน · เปลี่ยนวัน 05:00 น.";
    return `รอบนี้: 1 ถึง ${s.days ?? 30} ${TH_MONTH[s.m - 1]} ${String((s.y + 543) % 100).padStart(2, "0")} · ไม่ต้องเข้าติดกัน · เปลี่ยนวัน 05:00 น.`;
  };
  const statusText = () => {
    const nextSlot = s.claims + 1;
    if (s.canClaim) return `วันนี้ยังไม่ได้รับ · กดรับรางวัลของ<b>วันที่ ${nextSlot}</b>`;
    if (s.claims >= DAILY_DAYS) return `รับครบ ${DAILY_DAYS} วันแล้ว · รอบใหม่เริ่มวันที่ 1 เดือนหน้า`;
    if (s.days && s.date && s.date >= s.days) return `วันนี้รับแล้ว · พรุ่งนี้เริ่มรอบใหม่ ได้รางวัล<b>วันที่ 1</b>`;
    const d = DAILY_REWARDS[nextSlot - 1];
    return `วันนี้รับแล้ว · พรุ่งนี้ได้รางวัล<b>วันที่ ${nextSlot}</b>: ${esc(d.items.map((g) => g.name + (g.qty > 1 ? ` ${qtyText(g.qty)}` : "")).join(", "))}`;
  };
  const claimLabel = () => (s.canClaim ? `รับรางวัลวันที่ ${s.claims + 1}` : s.claims >= DAILY_DAYS ? "รับครบแล้ว" : "รับแล้ว กลับมาพรุ่งนี้");
  const popHtml = (slot: number) => {
    const d = DAILY_REWARDS[slot - 1];
    return `<div class="dlr-pop" data-a="pop"><div class="dlr-dlg"><div class="dlr-burst"></div><h3>ได้รับรางวัลวันที่ ${slot}</h3>
      <div class="dlr-got">${d.items.map((g, k) => `<div class="dlr-g">${itemHtml(g, k * 0.07)}<p>${esc(g.name)}<br>${fmt(g.qty)}${g.money || g.gold ? "" : " ชิ้น"}</p></div>`).join("")}</div>
      <div class="dlr-bn">${BOUND_NOTE}</div><button type="button" class="dlr-btn" data-a="popok">ตกลง</button></div></div>`;
  };

  const render = () => {
    const pct = (s.claims / DAILY_DAYS) * 100;
    const mk = (d: number, img: string, label: string) => `<div class="dlr-mk${s.claims >= d ? "" : " off"}" style="left:${(d / DAILY_DAYS) * 100}%"><img src="${IMG}${img}" alt=""><span>${label}</span></div>`;
    const marks = DAILY_CHESTS.map((d, k) => mk(d, `ch${k + 1}${s.claims >= d ? "o" : ""}.webp`, `วันที่ ${d}`)).join("") + mk(DAILY_DAYS, "items/red.webp", `วันที่ ${DAILY_DAYS}`);
    ov.innerHTML = `<div class="dlr-win" role="dialog" aria-label="รางวัลล็อกอินรายวัน">
      <div class="dlr-title">รางวัลล็อกอินรายวัน</div><button type="button" class="dlr-x" data-a="close" aria-label="ปิด"></button>
      <div class="dlr-bar"><img class="dlr-cal" src="${IMG}ic_cal.webp" alt=""><div class="dlr-cnt"><small>ล็อกอินแล้ว</small><b>${s.claims}</b><span> / ${DAILY_DAYS} วัน</span></div>
        <div class="dlr-track"><div class="dlr-line"><div class="dlr-fill" style="width:${pct}%"></div></div>${marks}</div></div>
      <div class="dlr-st"><div>${statusText()}</div><div>${roundText()}</div></div>
      <div class="dlr-sc"><div class="dlr-grid">${Array.from({ length: DAILY_DAYS }, (_, i) => cell(i)).join("")}</div></div>
      <div class="dlr-ft"><div class="dlr-note">${NOTE}</div>
        <button type="button" class="dlr-btn" data-a="claim"${s.canClaim && !sent ? "" : " disabled"}>${claimLabel()}</button>
        <button type="button" class="dlr-btn gold" data-a="close">ปิด</button></div>
      ${popSlot ? popHtml(popSlot) : ""}</div>`;
  };
  const scrollToToday = () => {
    const sc = ov.querySelector<HTMLElement>(".dlr-sc");
    const n = s.canClaim ? s.claims + 1 : Math.max(1, s.claims);
    const c = ov.querySelector<HTMLElement>(`.dlr-c[data-n="${n}"]`);
    if (sc && c) sc.scrollTop = Math.max(0, c.offsetTop - (sc.clientHeight - c.offsetHeight) / 2);
  };
  /** วาดใหม่โดยคงตำแหน่งเลื่อนเดิม */
  const redraw = () => { const top = ov.querySelector<HTMLElement>(".dlr-sc")?.scrollTop ?? 0; render(); const sc = ov.querySelector<HTMLElement>(".dlr-sc"); if (sc) sc.scrollTop = top; };

  const showTip = (el: HTMLElement) => {
    const q = Number(el.dataset.q) || 1;
    tip.innerHTML = `${el.dataset.tip}${q > 1 ? ` ${fmt(q)}` : ""}${el.dataset.b === "1" ? "<small>ผูกตัวละคร</small>" : ""}`;
    tip.hidden = false;
    const r = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = `${Math.max(4, Math.min(innerWidth - w - 4, r.left + r.width / 2 - w / 2))}px`;
    tip.style.top = `${r.top - h - 6 < 4 ? r.bottom + 6 : r.top - h - 6}px`;
  };
  const hideTip = () => { tip.hidden = true; };
  const claim = () => { if (!s.canClaim || sent) return; sent = true; send(); redraw(); };
  const close = () => { ov.hidden = true; popSlot = 0; hideTip(); };

  ov.addEventListener("pointerover", (e) => { const it = (e.target as HTMLElement).closest<HTMLElement>(".dlr-it[data-tip]"); if (it && e.pointerType === "mouse") showTip(it); });
  ov.addEventListener("pointerout", (e) => { if ((e.target as HTMLElement).closest(".dlr-it") && e.pointerType === "mouse") hideTip(); });
  ov.addEventListener("scroll", hideTip, true);
  let lastPointer = "mouse";
  ov.addEventListener("pointerdown", (e) => { lastPointer = e.pointerType || "mouse"; });
  ov.addEventListener("click", (e) => {
    const t = e.target as HTMLElement, a = t.closest<HTMLElement>("[data-a]")?.dataset.a;
    if (a === "popok" || (a === "pop" && t.classList.contains("dlr-pop"))) { popSlot = 0; redraw(); return; }
    if (a === "pop") return;
    if (e.target === ov || a === "close") { close(); return; }
    if (a === "claim") { claim(); return; }
    const it = t.closest<HTMLElement>(".dlr-it[data-tip]");
    if (it && lastPointer !== "mouse") { showTip(it); return; }   // แตะไอเทม = ดูชื่อ (มือถือ)
    hideTip();
    if (t.closest(".dlr-c.today")) claim();
  });
  ov.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && (e.target as HTMLElement).classList?.contains("today")) { e.preventDefault(); claim(); } });
  addEventListener("keydown", (e) => { if (e.key === "Escape" && !ov.hidden) close(); });

  /** ขึ้นวันใหม่ (05:00) ขณะเปิดเกมค้าง: ขอสถานะใหม่จาก server (นาฬิกาเครื่องเพี้ยน = ลองซ้ำทุก 1 นาที ไม่เกิน 30 ครั้ง) */
  const schedule = () => {
    clearTimeout(timer);
    if (!s.nextAt || s.canClaim) return;
    const repeat = waitedFor === s.nextAt;
    if (repeat && ++retries > 30) return;
    if (!repeat) retries = 0;
    const delay = repeat ? 60_000 : Math.max(5_000, s.nextAt - Date.now() + 2_000);
    waitedFor = s.nextAt;
    timer = window.setTimeout(requestState, Math.min(delay, 2_000_000_000));
  };

  return {
    /** ข้อความ daily จาก server · got = ช่องที่เพิ่งรับ (เปิดหน้าต่างรับรางวัล) */
    update(m: DailyMsg) {
      s = { ...m, claims: Math.max(0, Math.min(DAILY_DAYS, m.claims | 0)) };
      sent = false; known = true;
      if (m.got) popSlot = m.got;
      schedule();
      if (!ov.hidden) redraw();
    },
    /** คืน false = server ยังไม่ส่งสถานะ (เปิดไม่ได้) */
    open() { if (!known) return false; popSlot = 0; render(); ov.hidden = false; scrollToToday(); return true; },
    available: () => known,
  };
}
