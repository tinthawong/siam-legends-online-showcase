// โหมดพักจอ (ผู้ใช้สั่ง 2026-10-23): หน้าพักหน้าจอตามแพ็ก rest_screen_pack + หยุดวาดเกม (game.loop.sleep) ประหยัดแบต/เครื่องไม่ร้อน
// การเชื่อมต่อ/AUTO/บอทกินยาทำงานต่อบน server ตามปกติ · ข้อความที่เข้ามาระหว่างพักจออัปเดตสถานะแต่ข้ามภาพ (GameScene.fastForward)
// นับว่ายังอยู่ (ผู้ใช้สั่ง "ยังอยู่"): ส่ง { t: "rest" } ทุก REST_PING_MS ไม่โดนตัดเพราะไม่ได้ขยับ 20 นาที · แตะจอ = กลับเข้าเกม
// ภาพในแพ็ก: กรอบ/ปุ่มใช้ชุดเดียวกับบอสโลก (/ui/worldboss/pack/ ไฟล์เหมือนกัน) · ตัวละคร = ท่ายืนของตัวเราจริง (GameScene.previewFrame)
import type Phaser from "phaser";
import type { ClientMsg, PlayerStats } from "../../../shared/protocol";
import { ITEMS } from "../../../shared/items";
import { MOBS } from "../../../shared/game";
import { wbOpen, wbWindow } from "../../../shared/worldBoss";

const REST_PING_MS = 4 * 60_000;
/** ไม่แตะจอ/กดปุ่มนานเท่านี้ = เข้าพักจอเอง (ผู้ใช้สั่ง 20 นาที) · server เตือนว่าจะตัด (ไม่ได้ขยับ 19 นาที) ก็เข้าพักจอทันที กันโดนตัดก่อน */
export const REST_IDLE_MS = 20 * 60_000;
/** พักจออัตโนมัติ (ไม่แตะจอ 20 นาที): สวิตช์ "พักจออัตโนมัติ" ในตั้งค่า (#set-rest-auto · ผู้เล่นขอปุ่มปิด 2026-10-24) · ปุ่ม "ไม่ต้องพักหน้าจออีก" = ปิด · เก็บในเครื่อง */
const AUTO_KEY = "restAuto";
let resting = false;
/** อยู่ในโหมดพักจอไหม (GameScene ใช้ข้ามงานภาพเหมือนแท็บถูกซ่อน) */
export const screenResting = (): boolean => resting;

const P = "/ui/worldboss/pack/";
const BOSS: Record<string, { id: string; arena: string }> = {   // รูป/ชื่อลานตาม worldBoss.ts (META)
  wb_elephant: { id: "erw", arena: "ลานฟ้าเอราวัณ" }, wb_naga: { id: "nag", arena: "บึงบัวนาคา" }, wb_demon: { id: "tsk", arena: "ลานเพลิงลงกา" },
};
type FrameFn = (dir: string, ms: number) => { img: CanvasImageSource; sx: number; sy: number; sw: number; sh: number; foot: number; flip: boolean } | null;

const KR = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='56' height='56' viewBox='0 0 56 56'%3E%3Cg fill='none' stroke='%23b5832a' stroke-opacity='.16' stroke-width='1.2'%3E%3Cpath d='M28 6c4 8 4 14 0 22-4-8-4-14 0-22zM28 28c4 8 4 14 0 22-4-8-4-14 0-22zM6 28c8-4 14-4 22 0-8 4-14 4-22 0zM28 28c8-4 14-4 22 0-8 4-14 4-22 0z'/%3E%3C/g%3E%3C/svg%3E")`;
const CSS = `
#srest{--lac:#7a1420;--lac2:#4a0a12;--gold:#e0b050;--gold2:#ffe9a8;--gold3:#b5832a;--ink:#3a1d12;--ink2:#7a5238;--ui:"Sarabun","Noto Sans Thai",system-ui,sans-serif;--orn:"Pridi","Sarabun",serif;--kr:${KR};
 position:fixed;inset:0;z-index:100000;background:#1a0a0e;background-image:radial-gradient(900px 500px at 50% -10%,#5a1620,transparent 70%),linear-gradient(#2a1014,#12080a);color:#fff;font:400 14px var(--ui);-webkit-font-smoothing:antialiased;user-select:none;-webkit-user-select:none;touch-action:manipulation;cursor:pointer;overflow:hidden}
#srest[hidden]{display:none}
#srest *{box-sizing:border-box}
#srest .rs-win{position:fixed;left:50%;top:50%;translate:-50% -48%;width:min(600px,calc(100vw - 8px));height:calc(100dvh - 8px);--bw:56px;animation:rs-in .45s cubic-bezier(.2,1.2,.4,1) both}
@keyframes rs-in{from{opacity:0;scale:.94}}
#srest .rs-modal{position:absolute;inset:0;border:var(--bw) solid transparent;filter:drop-shadow(0 10px 26px #000a);display:flex;flex-direction:column;min-height:0}
#srest .rs-modal::after{content:"";position:absolute;inset:calc(-1*var(--bw));border:var(--bw) solid transparent;border-image:url(${P}frame.png) 144 / var(--bw) round;pointer-events:none;z-index:5}
#srest .rs-mi{position:relative;margin:calc(var(--bw)*-.5);border-radius:6px;background:#f9eed1;overflow:hidden;flex:1;min-height:0;display:flex;flex-direction:column}
#srest .rs-hd{position:relative;flex:none;display:flex;align-items:center;gap:10px;padding:8px calc(var(--bw)*.62);min-height:56px;background:linear-gradient(180deg,#9a1c15,#7a130e);border-bottom:2px solid #5a0c08;box-shadow:inset 0 -2px 0 #c0392b55}
#srest .rs-ttl{font:700 26px/1 var(--orn);color:#fff3d0;text-shadow:0 2px 0 #4a0d09;white-space:nowrap;margin-right:auto}
#srest .rs-ttl small{font:600 11px var(--ui);letter-spacing:.3em;color:#f0c080;margin-left:8px;text-transform:uppercase}
#srest .rs-pill{display:inline-flex;align-items:center;gap:7px;border-radius:999px;background:#7a130e;border:2px solid #d8a14a;font:700 13px var(--ui);color:#fff3d0;box-shadow:inset 0 2px 4px #0006;white-space:nowrap;min-height:30px;padding:2px 12px 2px 8px}
#srest .rs-bat{display:inline-block;width:18px;height:9px;border:1.5px solid #ffe9a8;border-radius:2px;padding:1px}#srest .rs-bat::before{content:"";display:block;height:100%;width:70%;background:#ffe9a8}
#srest .rs-bd{position:relative;flex:1;min-height:0;display:flex;flex-direction:column;gap:clamp(6px,1.2dvh,12px);padding:clamp(8px,1.6dvh,14px) calc(var(--bw)*.5) clamp(8px,1.4dvh,12px);background:var(--kr),linear-gradient(180deg,#fbf1d6,#f0dfb4);color:var(--ink);transition:translate 4s ease-in-out}
#srest .rs-plq{position:relative;text-align:center;border:2.5px solid var(--gold);border-radius:14px;padding:4px 10px 6px;background:var(--kr),linear-gradient(180deg,#9a1c15,#5a0c12);box-shadow:inset 0 0 0 2px #0006,0 3px 0 #3a0608}
#srest .rs-plq .t{font:700 clamp(44px,9.5dvh,80px)/1.05 var(--orn);color:var(--gold2);text-shadow:0 3px 0 #2a0508,0 0 22px #ffcf6a55;font-variant-numeric:tabular-nums}
#srest .rs-plq .t b{display:inline-block;animation:rs-bl 2s steps(1) infinite}@keyframes rs-bl{50%{opacity:.3}}
#srest .rs-plq .d{font:700 clamp(13px,2dvh,16px) var(--ui);color:#f6dcb0;letter-spacing:.04em}
#srest .rs-scene{position:relative;flex:1;min-height:130px;max-height:250px;border:3px solid var(--gold3);border-radius:14px;overflow:hidden;background:radial-gradient(ellipse 90% 80% at 50% 30%,#1b2b5c,#0b1330 70%,#05070f);box-shadow:inset 0 0 0 2px #0008,inset 0 -30px 40px #000a,0 2px 0 #fff8}
#srest .rs-st,#srest .rs-fc{position:absolute;inset:0;width:100%;height:100%}
#srest .rs-moon{position:absolute;right:9%;top:9%;width:30px;height:30px;border-radius:50%;background:radial-gradient(circle at 36% 34%,#fff8dc,#e8d9a0 60%,#b9a468);box-shadow:0 0 24px 6px #ffe9a822;opacity:.85}
#srest .rs-hero{position:absolute;left:50%;bottom:7%;translate:calc(-50% - 56px) 0;image-rendering:pixelated;filter:drop-shadow(0 0 3px #0008)}
#srest .rs-zz{position:absolute;left:calc(50% - 84px);bottom:72%;font:700 17px var(--orn);color:var(--gold2)}
#srest .rs-zz span{position:absolute;opacity:0;animation:rs-z 4.8s ease-in infinite}#srest .rs-zz span:nth-child(2){animation-delay:1.6s;font-size:.8em}#srest .rs-zz span:nth-child(3){animation-delay:3.2s;font-size:.65em}
@keyframes rs-z{0%{opacity:0;translate:0 10px}20%{opacity:.9}100%{opacity:0;translate:26px -46px}}
#srest .rs-lf{display:contents}
#srest .rs-card{display:flex;align-items:center;gap:12px}
#srest .rs-av{flex:none;width:62px;height:62px;border-radius:50%;border:3px solid var(--gold3);box-shadow:0 0 0 3px #7a1420,0 2px 6px #0006;background:#1a2447;image-rendering:pixelated}
#srest .rs-card .n{font:700 22px var(--orn);color:var(--lac)}#srest .rs-card .n small{font:800 15px var(--ui);color:var(--ink2);margin-left:6px}
#srest .rs-card .s{font:700 14px var(--ui);color:var(--ink2);display:flex;align-items:center;gap:7px}#srest .rs-card .s i{width:9px;height:9px;border-radius:50%;background:#9fb0d8;border:1px solid #0004}
#srest .rs-card .s.ko{color:#c0392b}
#srest .rs-bars{display:grid;gap:7px;padding:9px 12px;border:2px solid #c9a25a;border-radius:12px;background:#fff7e0aa}
#srest .rs-br{display:grid;grid-template-columns:34px 1fr auto;align-items:center;gap:10px;font:800 13px var(--ui);color:var(--ink2)}
#srest .rs-br em{font:700 14px var(--ui);font-style:normal;color:var(--ink);font-variant-numeric:tabular-nums}
#srest .rs-tk{position:relative;height:11px;border-radius:99px;background:#d9c49a;border:1.5px solid #8a6a3a;overflow:hidden}
#srest .rs-tk b{position:absolute;inset:0 auto 0 0;width:0;border-radius:99px;background:linear-gradient(180deg,#fff6,transparent 50%),var(--c);transition:width 1.2s}
#srest .rs-tk.hp{--c:linear-gradient(90deg,#c9302c,#f2605a)}#srest .rs-tk.mp{--c:linear-gradient(90deg,#2a66c9,#5fa0f5)}#srest .rs-tk.xp{--c:linear-gradient(90deg,#d9941c,#ffd45c)}
#srest .rs-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}
#srest .rs-stats div{text-align:center;padding:5px 2px;border:2px solid #c9a25a;border-radius:12px;background:linear-gradient(#fffaf0,#f5e6c2);box-shadow:inset 0 -2px 0 #e0c88e}
#srest .rs-stats small{display:block;font:800 12px var(--ui);color:var(--ink2)}
#srest .rs-stats b{display:block;font:700 clamp(16px,4.4vw,21px)/1.25 var(--orn);color:var(--lac);font-variant-numeric:tabular-nums;white-space:nowrap}
#srest .rs-stats b.up{animation:rs-up .5s}@keyframes rs-up{40%{color:#d4382a;scale:1.12}}
#srest .rs-log{height:20px;overflow:hidden;font:700 13px var(--ui);color:var(--ink2);text-align:center}#srest .rs-log span{display:block;animation:rs-lg .5s}@keyframes rs-lg{from{opacity:0;translate:0 8px}}#srest .rs-log b{color:var(--lac)}
#srest .rs-log:empty{display:none}
#srest .rs-boss{display:none;align-items:center;gap:10px;border:2px solid var(--gold);border-radius:12px;padding:7px 12px;background:linear-gradient(#9a1c15,#5a0c12);box-shadow:0 0 0 2px #0006,0 0 22px #ff3a2a66;animation:rs-bp 1.4s ease-in-out infinite}
#srest .rs-boss.on{display:flex}@keyframes rs-bp{50%{box-shadow:0 0 0 2px #0006,0 0 34px #ff3a2aaa}}
#srest .rs-boss i{flex:none;width:36px;height:36px;border-radius:50%;border:2px solid var(--gold2);background:#000 center/cover}
#srest .rs-boss div{min-width:0;flex:1;font:700 12px/1.25 var(--ui);color:#ffd9a8}#srest .rs-boss b{display:block;font:700 15px var(--orn);color:#fff3d0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#srest .rs-boss u{text-decoration:none;font:700 17px var(--orn);color:#fff3d0;font-variant-numeric:tabular-nums}
#srest .rs-wake{display:grid;gap:8px;justify-items:center;margin-top:auto}
#srest .rs-wake p{margin:0;font:800 15px var(--ui);color:var(--lac);animation:rs-br 3s ease-in-out infinite}@keyframes rs-br{50%{opacity:.4}}
#srest .rs-wake button{font:800 14px var(--ui);color:var(--ink2);background:transparent;border:2px solid #b5832a;border-radius:999px;padding:7px 20px;min-height:40px;cursor:pointer}
#srest .rs-dim{position:fixed;inset:0;z-index:7;pointer-events:none;background:#05070f;opacity:0;transition:opacity 2.5s}#srest .rs-dim.on{opacity:.62}
.rs-curt{position:fixed;inset:0;z-index:100001;display:grid;place-items:center;pointer-events:none;opacity:0;background:radial-gradient(circle,#7a1420,#2a0610 75%);font:700 26px "Pridi","Sarabun",serif;color:#ffe9a8}
.rs-curt.on{animation:rs-cu 1.1s both}@keyframes rs-cu{0%,35%{opacity:1}100%{opacity:0}}
@media(max-width:400px){#srest .rs-bt{display:none}}
@media(max-width:450px){#srest .rs-hd{gap:6px}#srest .rs-ttl small{display:none}#srest .rs-pill{font-size:12px;padding:2px 9px 2px 7px;min-height:28px}}
@media(orientation:landscape) and (max-height:620px){
 #srest .rs-win{width:calc(100vw - 8px);--bw:40px}
 #srest .rs-hd{min-height:44px;padding-block:4px}#srest .rs-ttl{font-size:20px}
 #srest .rs-bd{display:grid;grid-template-columns:1fr 1.1fr;grid-template-rows:minmax(0,1fr) auto auto;column-gap:16px;row-gap:6px;padding-block:8px}
 #srest .rs-lf{display:flex;flex-direction:column;gap:6px;grid-column:1;grid-row:1;min-height:0}#srest .rs-plq .t{font-size:clamp(34px,13dvh,56px)}#srest .rs-plq .d{font-size:12px}#srest .rs-scene{flex:1;min-height:0;max-height:none}
 #srest .rs-rt{grid-column:2;grid-row:1;align-self:center}
 #srest .rs-boss{grid-column:2;grid-row:2}#srest .rs-wake{grid-column:1/-1;grid-row:3;display:flex;justify-content:center;align-items:center;gap:12px;margin:0}#srest .rs-wake p{font-size:13px}#srest .rs-wake button{min-height:32px;padding:3px 14px}
 #srest .rs-log{display:none}#srest .rs-av{width:48px;height:48px}#srest .rs-card .n{font-size:18px}#srest .rs-bars{padding:6px 10px;gap:4px;margin-top:6px}#srest .rs-stats{margin-top:6px}#srest .rs-stats b{font-size:17px}}
@media(orientation:portrait) and (max-height:720px){#srest .rs-wake p{display:none}#srest .rs-scene{min-height:96px}#srest .rs-plq .t{font-size:44px}#srest .rs-av{width:50px;height:50px}#srest .rs-card .n{font-size:19px}#srest .rs-bars{padding:6px 10px;gap:4px}#srest .rs-stats div{padding:3px 2px}#srest .rs-boss{padding:5px 10px}#srest .rs-log{height:16px}}
@media(orientation:landscape) and (max-height:420px){#srest .rs-zz{display:none}#srest .rs-plq .d{display:none}#srest .rs-plq{padding-block:2px}#srest .rs-plq .t{font-size:clamp(32px,12dvh,44px)}#srest .rs-scene{min-height:70px}}
@media(prefers-reduced-motion:reduce){#srest *,.rs-curt{animation-duration:.01s!important}}
`;

export function mountScreenRest(d: { game: () => Phaser.Game | null; send: (m: ClientMsg) => void; stats: () => PlayerStats | null; onWake?: () => void; frame?: FrameFn; name?: () => string; autoOn?: () => boolean; /** สถานะการเชื่อมต่อ (Net.health) · ไม่ส่ง = ไม่แสดง */ conn?: () => { open: boolean; silentMs: number } }) {
  if (!document.getElementById("srest-css")) { const st = document.createElement("style"); st.id = "srest-css"; st.textContent = CSS; document.head.appendChild(st); }
  if (!document.getElementById("dg-font")) { const l = document.createElement("link"); l.id = "dg-font"; l.rel = "stylesheet"; l.href = "https://fonts.googleapis.com/css2?family=Pridi:wght@500;600;700&family=Sarabun:wght@400;500;600;700;800&display=swap"; document.head.appendChild(l); }
  const el = document.createElement("div");
  el.id = "srest"; el.hidden = true;
  el.innerHTML = `<div class="rs-win"><div class="rs-modal"><div class="rs-mi">
 <div class="rs-hd"><div class="rs-ttl">พักหน้าจอ<small>REST MODE</small></div><span class="rs-pill"><em class="rs-bat"></em><span class="rs-bt">ประหยัดไฟ</span></span></div>
 <div class="rs-bd">
  <div class="rs-lf"><div class="rs-plq"><div class="t" data-k="tm"></div><div class="d" data-k="dt"></div></div>
  <div class="rs-scene"><canvas class="rs-st"></canvas><div class="rs-moon"></div><canvas class="rs-fc"></canvas><canvas class="rs-hero"></canvas><div class="rs-zz"><span>Z</span><span>z</span><span>z</span></div></div></div>
  <div class="rs-rt">
   <div class="rs-card"><canvas class="rs-av" width="62" height="62"></canvas><div><div class="n"><span data-k="nm"></span><small data-k="lv"></small></div><div class="s"><i></i><span data-k="st">ยืนพัก</span></div></div></div>
   <div class="rs-bars">
    <div class="rs-br">HP<div class="rs-tk hp"><b data-k="hpb"></b></div><em data-k="hp">-</em></div>
    <div class="rs-br">SP<div class="rs-tk mp"><b data-k="spb"></b></div><em data-k="sp">-</em></div>
    <div class="rs-br">EXP<div class="rs-tk xp"><b data-k="xpb"></b></div><em data-k="xp">-</em></div>
   </div>
   <div class="rs-stats"><div><small>เวลาพัก</small><b data-k="time">00:00</b></div><div><small>EXP</small><b data-k="exp">+0</b></div><div><small>เบี้ย</small><b data-k="money">+0</b></div><div><small>ไอเทม</small><b data-k="items">0 ชิ้น</b></div></div>
  </div>
  <div class="rs-log" data-k="log"></div>
  <div class="rs-boss"><i></i><div><small data-k="bh">⚠ บอสโลกปรากฏแล้ว</small><b data-k="bn"></b></div><u data-k="bt">00:00</u></div>
  <div class="rs-wake"><p>แตะหน้าจอเพื่อกลับมาเล่น</p><button type="button" data-k="nb">ไม่ต้องพักหน้าจออีก</button></div>
 </div>
</div></div></div><div class="rs-dim"></div>`;
  document.body.appendChild(el);
  const curt = document.createElement("div"); curt.className = "rs-curt"; curt.textContent = "กลับเข้าเกม…"; document.body.appendChild(curt);
  const q = (k: string) => el.querySelector<HTMLElement>(`[data-k=${k}]`)!;
  const pad = (n: number) => String(n).padStart(2, "0");
  const fmt = (n: number) => Math.max(0, Math.round(n)).toLocaleString("en-US");
  const pct = (a: number, b: number) => Math.max(0, Math.min(100, (a / Math.max(1, b)) * 100));
  const bump = (e: HTMLElement) => { e.classList.remove("up"); void e.offsetWidth; e.classList.add("up"); };
  const autoEnabled = () => { try { return localStorage.getItem(AUTO_KEY) !== "0"; } catch { return true; } };
  const autoBox = document.getElementById("set-rest-auto") as HTMLInputElement | null;
  const setAuto = (on: boolean) => { try { localStorage.setItem(AUTO_KEY, on ? "1" : "0"); } catch { /* ไม่มี storage */ } if (autoBox) autoBox.checked = on; };
  if (autoBox) { autoBox.checked = autoEnabled(); autoBox.onchange = () => setAuto(autoBox.checked); }

  let startAt = 0, expSum = 0, moneySum = 0, items = 0, prev: { lv: number; exp: number; next: number; money: number } | null = null;
  let tick = 0, ping = 0, drift = 0, dimT = 0, raf = 0, bossSeen = 0;
  const clock = () => {
    const t = new Date();
    q("tm").innerHTML = `${pad(t.getHours())}<b>:</b>${pad(t.getMinutes())}`;
    q("dt").textContent = t.toLocaleDateString("th-TH", { weekday: "long", day: "numeric", month: "short" });
  };
  /** EXP/เบี้ยที่ได้ระหว่างพัก: บวกส่วนต่างจากรอบก่อน (ขึ้นเลเวล = ส่วนที่เหลือของเลเวลเก่า + EXP เลเวลใหม่) */
  const gain = (s: PlayerStats) => {
    if (prev) {
      const e = s.level > prev.lv ? Math.max(0, prev.next - prev.exp) + s.exp : s.level === prev.lv ? s.exp - prev.exp : 0;
      if (e > 0) { expSum += e; bump(q("exp")); }
      if (s.money > prev.money) { moneySum += s.money - prev.money; bump(q("money")); }
    }
    prev = { lv: s.level, exp: s.exp, next: s.expNext, money: s.money };
  };
  const paint = () => {
    const sec = Math.floor((Date.now() - startAt) / 1000);
    q("time").textContent = sec >= 3600 ? `${Math.floor(sec / 3600)}:${pad(Math.floor((sec % 3600) / 60))}:${pad(sec % 60)}` : `${pad(Math.floor(sec / 60))}:${pad(sec % 60)}`;
    if (sec % 10 === 0) clock();
    const s = d.stats();
    if (s) {
      gain(s);
      q("lv").textContent = `Lv.${s.level}`;
      q("hp").textContent = `${fmt(s.hp)} / ${fmt(s.maxHp)}`; q("hpb").style.width = `${pct(s.hp, s.maxHp)}%`;
      q("sp").textContent = `${fmt(s.sp)} / ${fmt(s.maxSp)}`; q("spb").style.width = `${pct(s.sp, s.maxSp)}%`;
      const xp = pct(s.exp, s.expNext); q("xp").textContent = `${xp.toFixed(1)}%`; q("xpb").style.width = `${xp}%`;
      q("exp").textContent = `+${fmt(expSum)}`; q("money").textContent = `+${fmt(moneySum)}`;
    }
    // หลุดการเชื่อมต่อ (socket ปิด หรือไม่มีข้อมูลจาก server เกิน 15 วิ) = ไม่ขึ้น "กำลังต่อสู้" ค้าง · ผู้เล่นแจ้ง 2026-11-09
    // (ตัวเฝ้า socket ตายเงียบของ Net ตัดสินที่ 30 วิ แล้วระบบต่อใหม่ออกจากพักจอเอง · ตรงนี้แค่บอกผู้เล่นก่อน)
    const c = d.conn?.(), lost = !!c && (!c.open || c.silentMs > 15_000);
    const ko = !lost && !!s && s.hp <= 0, auto = !lost && !ko && !!d.autoOn?.();
    const st = q("st"); st.textContent = lost ? "การเชื่อมต่อขาด · แตะจอเพื่อกลับเข้าเกม" : ko ? "ตัวละครสลบ!" : auto ? "ออโต้ฟาร์ม · กำลังต่อสู้" : "ยืนพัก";
    st.parentElement!.classList.toggle("ko", ko || lost);
    (st.previousElementSibling as HTMLElement).style.background = lost || ko ? "#c0392b" : auto ? "#3fbf6a" : "#9fb0d8";
    boss();
  };
  /** แถบบอสโลก: ช่วงเปิดลาน (ก่อนเกิด 10 นาที → หนีไป) · นับถอยหลังถึงเกิด แล้วถึงหมดเวลา */
  const boss = () => {
    const now = Date.now(), w = wbWindow(now), b = el.querySelector<HTMLElement>(".rs-boss")!, on = wbOpen(now, w);
    b.classList.toggle("on", on);
    if (!on) return;
    const before = now < w.spawnAt, left = Math.max(0, Math.ceil(((before ? w.spawnAt : w.endAt) - now) / 1000)), m = BOSS[w.slot.mob];
    q("bh").textContent = before ? "⚠ บอสโลกใกล้ปรากฏ" : "⚠ บอสโลกปรากฏแล้ว";
    q("bn").textContent = `${MOBS[w.slot.mob]?.name ?? "บอสโลก"}${m ? ` · ${m.arena}` : ""}`;
    q("bt").textContent = `${pad(Math.floor(left / 60))}:${pad(left % 60)}`;
    if (m) b.querySelector("i")!.style.backgroundImage = `url(${P}${m.id}.png)`;
    if (bossSeen !== w.spawnAt) { bossSeen = w.spawnAt; try { navigator.vibrate?.([200, 100, 200]); } catch { /* ไม่รองรับ */ } }
  };

  // ฉาก: ดาว + กองไฟ + ตัวเรายืนหายใจ (ราว 15 ภาพ/วิ · แท็บซ่อน = หยุด)
  const sc = el.querySelector<HTMLCanvasElement>(".rs-st")!, sx = sc.getContext("2d")!;
  const fc = el.querySelector<HTMLCanvasElement>(".rs-fc")!, fx = fc.getContext("2d")!;
  const hc = el.querySelector<HTMLCanvasElement>(".rs-hero")!, hx = hc.getContext("2d")!;
  let S: { x: number; y: number; r: number; p: number; s: number }[] = [], Pt: { x: number; y: number; vx: number; vy: number; l: number; s: number; e: number }[] = [], W = 1, H = 1;
  const fit = () => {
    const r = sc.getBoundingClientRect();
    sc.width = Math.max(1, r.width); sc.height = Math.max(1, r.height);
    S = Array.from({ length: Math.round((sc.width * sc.height) / 1800) }, () => ({ x: Math.random() * sc.width, y: Math.random() * sc.height * 0.7, r: Math.random() * 1.3 + 0.3, p: Math.random() * 6, s: 0.5 + Math.random() * 1.2 }));
    const dpr = Math.min(2, devicePixelRatio || 1); W = fc.width = Math.max(1, r.width * dpr); H = fc.height = Math.max(1, r.height * dpr);
  };
  const GL: Record<string, HTMLCanvasElement> = {};
  const glow = (c: string, r: number) => {
    const k = c + r; if (GL[k]) return GL[k];
    const g = document.createElement("canvas"); g.width = g.height = r * 2;
    const x = g.getContext("2d")!, gr = x.createRadialGradient(r, r, 0, r, r, r); gr.addColorStop(0, c); gr.addColorStop(1, "rgba(0,0,0,0)"); x.fillStyle = gr; x.fillRect(0, 0, r * 2, r * 2);
    return (GL[k] = g);
  };
  const stars = (t: number) => {
    sx.clearRect(0, 0, sc.width, sc.height);
    for (const s of S) { sx.globalAlpha = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin((t / 1000) * s.s + s.p)); sx.fillStyle = "#dfe8ff"; sx.beginPath(); sx.arc(s.x, s.y, s.r, 0, 6.3); sx.fill(); }
  };
  const fire = (t: number) => {
    fx.clearRect(0, 0, W, H);
    const u = H / 200, cx = W / 2 + 62 * u * 1.15, gy = H * 0.9;
    fx.globalCompositeOperation = "source-over"; fx.fillStyle = "#0006"; fx.beginPath(); fx.ellipse(W / 2, gy + 4 * u, W * 0.38, 9 * u, 0, 0, 6.3); fx.fill();
    fx.globalCompositeOperation = "lighter";
    const fl = 0.85 + 0.15 * Math.sin(t / 90) + 0.08 * Math.sin(t / 37);
    fx.globalAlpha = 0.55 * fl; fx.drawImage(glow("rgba(255,140,40,.9)", 90), cx - 90 * u * 1.8, gy - 100 * u * 1.8, 180 * u * 1.8, 180 * u * 1.8);
    if (Math.random() < 0.9) Pt.push({ x: cx + (Math.random() - 0.5) * 14 * u, y: gy - 4 * u, vx: (Math.random() - 0.5) * 0.35 * u, vy: -(0.8 + Math.random() * 1.1) * u, l: 1, s: (12 + Math.random() * 12) * u, e: 0 });
    if (Math.random() < 0.18) Pt.push({ x: cx + (Math.random() - 0.5) * 10 * u, y: gy - 14 * u, vx: (Math.random() - 0.5) * 1.2 * u, vy: -(1.2 + Math.random() * 1.8) * u, l: 1, s: 1.6 * u, e: 1 });
    for (let i = Pt.length - 1; i >= 0; i--) {
      const p = Pt[i]; p.x += p.vx + Math.sin(t / 300 + i) * 0.15 * u; p.y += p.vy; p.l -= p.e ? 0.012 : 0.022;
      if (p.l <= 0) { Pt.splice(i, 1); continue; }
      if (p.e) { fx.globalAlpha = p.l; fx.fillStyle = "#ffc066"; fx.beginPath(); fx.arc(p.x, p.y, p.s, 0, 6.3); fx.fill(); }
      else { fx.globalAlpha = p.l * 0.75; const s = p.s * (0.5 + p.l); fx.drawImage(glow(p.l > 0.55 ? "rgba(255,210,100,1)" : "rgba(255,90,20,1)", 32), p.x - s, p.y - s, s * 2, s * 2); }
    }
    fx.globalAlpha = 1; fx.globalCompositeOperation = "source-over";
    fx.strokeStyle = "#4a2a14"; fx.lineWidth = 7 * u; fx.lineCap = "round"; fx.beginPath();
    fx.moveTo(cx - 20 * u, gy + 2 * u); fx.lineTo(cx + 20 * u, gy - 3 * u); fx.moveTo(cx - 20 * u, gy - 3 * u); fx.lineTo(cx + 20 * u, gy + 2 * u); fx.stroke();
  };
  /** ตัวเรา: ท่ายืนหันหน้า (ภาพจริงจากฉากเกม) ขยายเป็นจำนวนเท่าลงตัว · เท้าแตะพื้นฉาก */
  const hero = (t: number) => {
    const f = d.frame?.("south", t);
    if (!f) { hc.style.display = "none"; return; }
    hc.style.display = "";
    if (hc.width !== f.sw || hc.height !== f.sh) { hc.width = f.sw; hc.height = f.sh; }
    const k = Math.max(1, Math.min(3, Math.round((hc.parentElement!.clientHeight * 0.45) / 48)));
    hc.style.width = `${f.sw * k}px`; hc.style.height = `${f.sh * k}px`; hc.style.marginBottom = `${-(f.sh - f.foot) * k}px`;
    hx.clearRect(0, 0, f.sw, f.sh); hx.save();
    if (f.flip) { hx.translate(f.sw, 0); hx.scale(-1, 1); }
    hx.drawImage(f.img, f.sx, f.sy, f.sw, f.sh, 0, 0, f.sw, f.sh); hx.restore();
  };
  /** รูปโปรไฟล์: ครึ่งบนของท่ายืน ขยาย 2 เท่า */
  const avatar = () => {
    const c = el.querySelector<HTMLCanvasElement>(".rs-av")!, x = c.getContext("2d")!, f = d.frame?.("south", 0);
    x.clearRect(0, 0, c.width, c.height);
    if (!f) return;
    x.imageSmoothingEnabled = false;
    x.drawImage(f.img, f.sx, f.sy, f.sw, f.sh, Math.round(31 - f.sw), Math.round(6 - (f.foot - 42) * 2), f.sw * 2, f.sh * 2);
  };
  let last = 0;
  const loop = (t: number) => {
    raf = requestAnimationFrame(loop);
    if (document.hidden || t - last < 66) return;
    last = t; stars(t); fire(t); hero(t);
  };
  const dimEl = el.querySelector<HTMLElement>(".rs-dim")!;
  const undim = () => { dimEl.classList.remove("on"); clearTimeout(dimT); dimT = window.setTimeout(() => dimEl.classList.add("on"), 15_000); };   // ไม่แตะ 15 วิ = หรี่จอ

  const start = () => {
    if (resting) return;
    resting = true; startAt = Date.now(); expSum = 0; moneySum = 0; items = 0; prev = null; bossSeen = 0;
    q("nm").textContent = d.name?.() ?? ""; q("items").textContent = "0 ชิ้น"; q("log").textContent = "";
    el.hidden = false; clock(); fit(); avatar(); paint(); undim();
    try { d.game()?.loop.sleep(); } catch { /* ไม่มีเกม */ }
    tick = window.setInterval(paint, 1000);
    const bd = el.querySelector<HTMLElement>(".rs-bd")!;
    drift = window.setInterval(() => { bd.style.translate = `${(Math.random() * 12 - 6).toFixed(1)}px ${(Math.random() * 12 - 6).toFixed(1)}px`; }, 20_000);   // ขยับเนื้อหากันจอไหม้
    raf = requestAnimationFrame(loop);
    d.send({ t: "rest" });
    ping = window.setInterval(() => d.send({ t: "rest" }), REST_PING_MS);   // นับว่ายังอยู่ (ไม่โดนตัด 20 นาที)
  };
  const stop = () => {
    if (!resting) return;
    resting = false; el.hidden = true;
    clearInterval(tick); clearInterval(ping); clearInterval(drift); clearTimeout(dimT); cancelAnimationFrame(raf); Pt = [];
    curt.classList.remove("on"); void curt.offsetWidth; curt.classList.add("on");
    try { d.game()?.loop.wake(); } catch { /* ไม่มีเกม */ }
    d.onWake?.();
  };
  /** ได้ของระหว่างพัก (scene.onLoot) */
  const loot = (item: string) => {
    if (!resting) return;
    items++; q("items").textContent = `${items} ชิ้น`; bump(q("items"));
    const name = ITEMS[item]?.name;
    if (name) { const s = document.createElement("span"); s.append("ได้รับ "); const b = document.createElement("b"); b.textContent = name; s.append(b, " ×1"); q("log").replaceChildren(s); }
  };
  q("nb").addEventListener("pointerdown", (e) => e.stopPropagation());
  q("nb").addEventListener("click", (e) => { e.stopPropagation(); setAuto(false); stop(); });
  el.addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); stop(); });
  window.addEventListener("resize", () => { if (resting) { fit(); } });
  let lastTouch = Date.now();
  const onKey = (e: KeyboardEvent) => { lastTouch = Date.now(); if (resting) { e.preventDefault(); e.stopImmediatePropagation(); stop(); } };
  window.addEventListener("keydown", onKey, true);
  window.addEventListener("pointerdown", () => { lastTouch = Date.now(); }, true);
  document.addEventListener("start-screen-rest", start);   // กดพักจอเองในตั้งค่า (ไม่แตะสวิตช์อัตโนมัติ)
  window.setInterval(() => { if (!resting && autoEnabled() && !document.hidden && Date.now() - lastTouch >= REST_IDLE_MS) start(); }, 15_000);   // ไม่แตะจอ 20 นาที = พักจอเอง (พับจอ/สลับแอป = ไม่ต้องวาดอยู่แล้ว)
  return { start, stop, loot, isOn: () => resting, onIdleWarn: () => { if (!resting && autoEnabled()) start(); } };
}
