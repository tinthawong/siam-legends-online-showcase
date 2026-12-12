// ประกาศบอสโลกเกิด (แพ็ก world_boss_announce_pack · ผู้ใช้สั่ง 2026-10-23 "เวลาเตือนบอสเกิดจะแจ้ง") — เรียกจาก ui/worldBoss.ts ตอนถึงเวลาเกิด
// ขอบจอกะพริบสีธาตุ → แถบประกาศด้านบน 9 วิ (แตะ = เปิดหน้าต่างใหญ่) → ปุ่มนับถอยหลังกลางจอบน (ที่เดียวกับปุ่มเข้าลานเดิม) จนบอสหมดเวลา
// หน้าต่างใหญ่: ภาพบอส · ชื่อ/คำบรรยาย · ธาตุ/แมพ/HP · เวลาที่เหลือ · รางวัลปีก/อาวุธ · ปุ่มเข้าแมพบอส / ไว้ทีหลัง · ภาพจาก ui/worldboss/pack (ชุดเดียวกับหน้าต่างบอสโลก)
const P = "/ui/worldboss/pack/";
const CSS = `
#wban-edge{position:fixed;inset:0;pointer-events:none;z-index:40;opacity:0;box-shadow:inset 0 0 120px 30px var(--bc,#ff3a2a)}
#wban-edge.on{animation:wban-edge 3.2s ease-out both}
@keyframes wban-edge{0%,40%,80%{opacity:.9}20%,60%,100%{opacity:0}}
#wban-ban{position:fixed;left:50%;top:calc(10px + env(safe-area-inset-top,0px));translate:-50% -160%;width:min(720px,calc(100vw - 16px));z-index:50;transition:translate .6s cubic-bezier(.2,1.5,.4,1);font-family:"Sarabun","Noto Sans Thai",system-ui,sans-serif}
#wban-ban.on{translate:-50% 0}
#wban-ban .in{position:relative;display:flex;align-items:center;gap:12px;padding:10px 14px 10px 10px;border-radius:14px;border:2px solid #e0b050;background:linear-gradient(180deg,#a01c18,#5a0c0c 70%,#3a0608);box-shadow:0 8px 30px #000a,0 0 30px var(--bc),inset 0 0 0 2px #ffffff18;overflow:hidden;cursor:pointer}
#wban-ban .in::after{content:"";position:absolute;top:0;bottom:0;width:60px;left:-80px;background:linear-gradient(100deg,transparent,#fff7,transparent)}
#wban-ban.on .in::after{animation:wban-sh 2.4s ease-in-out infinite}
@keyframes wban-sh{60%,100%{left:110%}}
#wban-ban .pt{position:relative;flex:none;width:58px;height:58px;border-radius:50%;border:3px solid #ffe9a8;background:#000 center/cover;box-shadow:0 0 0 3px var(--bc),0 0 18px var(--bc)}
#wban-ban.on .pt{animation:wban-pul 1.2s ease-in-out infinite}
@keyframes wban-pul{50%{box-shadow:0 0 0 6px var(--bc),0 0 30px var(--bc)}}
#wban-ban .tx{position:relative;min-width:0;flex:1}
#wban-ban .tg{font:800 12px "Sarabun",sans-serif;letter-spacing:.14em;color:#ffd36a}
#wban-ban .nm{font:700 clamp(18px,3.4vw,24px)/1.15 "Pridi","Sarabun",serif;color:#fff3d0;text-shadow:0 2px 0 #3a0608;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#wban-ban .sb{font:600 13px "Sarabun",sans-serif;color:#ffe0b0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#wban-ban .go{position:relative;flex:none;border-radius:10px;padding:8px 14px;font:800 15px "Sarabun",sans-serif;color:#4a0a12;border:2px solid #fff3d0;background:linear-gradient(#fff0b8,#f2c14e 55%,#b5832a);box-shadow:0 3px 0 #5a3a08;cursor:pointer}
#wban-chip{position:fixed;left:50%;translate:-50% 0;top:116px;z-index:45;display:none;align-items:center;gap:8px;padding:4px 14px 4px 4px;border-radius:999px;border:2px solid #e0b050;background:linear-gradient(#7a130e,#3a0608);color:#fff3d0;font:800 14px "Sarabun",sans-serif;box-shadow:0 4px 14px #000a,0 0 16px var(--bc);cursor:pointer}
#wban-chip.on{display:flex;animation:wban-pop .5s cubic-bezier(.2,1.6,.4,1)}
@keyframes wban-pop{from{scale:.4;opacity:0}}
#wban-chip i{width:34px;height:34px;border-radius:50%;background:#000 center/cover;border:2px solid #ffe9a8;box-shadow:0 0 10px var(--bc);animation:wban-pul 1.2s ease-in-out infinite}
#wban-chip small{display:block;font:600 10px/1 "Sarabun",sans-serif;color:#ffd36a;letter-spacing:.1em;text-align:left}#wban-chip b{font-variant-numeric:tabular-nums;font-size:16px;line-height:1.1}
#wban-ov{position:fixed;inset:0;z-index:70;display:none;place-items:center;background:radial-gradient(ellipse at 50% 45%,#000a,#000e);font-family:"Sarabun","Noto Sans Thai",system-ui,sans-serif;font-weight:700;color:#fff}
#wban-ov.on{display:grid;animation:wban-fade .35s both}
@keyframes wban-fade{from{opacity:0}}
#wban-ov .rays{position:absolute;left:50%;top:50%;width:160vmax;height:160vmax;translate:-50% -50%;pointer-events:none;background:repeating-conic-gradient(from 0deg,color-mix(in srgb,var(--bc) 40%,transparent) 0 6deg,transparent 6deg 24deg);mask:radial-gradient(circle,#000 0,transparent 55%);-webkit-mask:radial-gradient(circle,#000 0,transparent 55%);animation:wban-spin 40s linear infinite;opacity:.5}
@keyframes wban-spin{to{rotate:360deg}}
#wban-ov canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
#wban-ov .win{position:relative;width:min(980px,calc(100vw - 8px));height:min(600px,calc(100dvh - 8px));--bw:72px;animation:wban-in .6s cubic-bezier(.2,1.2,.4,1) both}
@keyframes wban-in{from{opacity:0;scale:.94}}
#wban-ov .modal{position:absolute;inset:0;border:var(--bw) solid transparent;filter:drop-shadow(0 10px 26px #000a);display:flex;flex-direction:column;min-height:0}
#wban-ov .modal::after{content:"";position:absolute;inset:calc(-1*var(--bw));border:var(--bw) solid transparent;border-image:url(${P}frame.png) 144 / var(--bw) round;pointer-events:none;z-index:5}
#wban-ov .mi{position:relative;margin:calc(var(--bw)*-.5);border-radius:6px;background:#14080a;overflow:hidden;flex:1;min-height:0;display:flex;flex-direction:column}
#wban-ov .hd2{flex:none;display:flex;align-items:center;gap:10px;padding:8px calc(var(--bw)*.62);min-height:56px;background:linear-gradient(180deg,#a01c18,#7a130e);border-bottom:2px solid #5a0c08}
#wban-ov .alert{font:700 22px "Pridi","Sarabun",serif;color:#fff3d0;text-shadow:0 2px 0 #4a0d09;display:flex;align-items:center;gap:10px}
#wban-ov .alert::before{content:"";width:12px;height:12px;border-radius:50%;background:#ff4a2a;animation:wban-blink 1s infinite}
@keyframes wban-blink{70%{box-shadow:0 0 0 12px #ff4a2a00}0%{box-shadow:0 0 0 0 #ff4a2a}}
#wban-ov .x2{z-index:6;position:absolute;right:calc(var(--bw)*.1);top:calc(var(--bw)*.08);width:40px;height:40px;border:0;padding:0;background:url(${P}close.png) center/contain no-repeat;cursor:pointer}
#wban-ov .sp{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,.82fr) minmax(0,1.18fr)}
#wban-ov .art{position:relative;overflow:hidden;background:#000 center/cover;border-right:3px solid #b5832a}
#wban-ov .art::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,#0000 60%,#14080a),linear-gradient(0deg,#14080a,#0000 35%)}
#wban-ov .lv{position:absolute;left:12px;top:12px;z-index:2;border-radius:999px;background:#000b;border:1.5px solid #e0b050;color:#ffe9a8;font:800 15px "Sarabun",sans-serif;padding:2px 12px}
#wban-ov .inf{position:relative;display:flex;flex-direction:column;justify-content:center;gap:10px;padding:18px 26px 18px 22px;background:radial-gradient(ellipse at 70% 0,color-mix(in srgb,var(--bc) 30%,#2a0a10),#14080a 70%);overflow:auto}
#wban-ov .wbt{font:700 15px "Sarabun",sans-serif;letter-spacing:.32em;color:var(--bc);text-shadow:0 0 14px var(--bc)}
#wban-ov .bn{font:700 clamp(30px,5.4vw,52px)/1.05 "Pridi","Sarabun",serif;color:#ffe9a8;text-shadow:0 4px 0 #2a0508,0 0 30px var(--bc);animation:wban-tin .7s .25s cubic-bezier(.2,1.6,.4,1) both}
@keyframes wban-tin{from{opacity:0;scale:1.6}}
#wban-ov .bs{font:600 15px "Sarabun",sans-serif;color:#f6dcb0}
#wban-ov .chs{display:flex;flex-wrap:wrap;gap:8px}
#wban-ov .chs span{display:inline-flex;align-items:center;gap:6px;border-radius:999px;padding:4px 12px;font:800 14px "Sarabun",sans-serif;background:#000a;border:1.5px solid color-mix(in srgb,var(--bc) 70%,#fff3);color:#fff3d0}
#wban-ov .chs img{width:20px;height:20px;object-fit:contain}
#wban-ov .cdw{display:flex;align-items:center;gap:12px;border-radius:14px;padding:10px 14px;background:#000a;border:2px solid #d8a14a;box-shadow:inset 0 0 0 2px #4a0a12}
#wban-ov .cdw small{font:700 13px "Sarabun",sans-serif;color:#f6dcb0;line-height:1.25}
#wban-ov .cdw b{margin-left:auto;font:700 38px/1 "Pridi",serif;color:#fff3d0;font-variant-numeric:tabular-nums;text-shadow:0 0 18px var(--bc)}
#wban-ov .rwd{display:flex;align-items:center;gap:10px;font:700 13px "Sarabun",sans-serif;color:#f6dcb0}
#wban-ov .rwd img{height:38px;width:auto;filter:drop-shadow(0 0 6px #ffcf3a88)}
#wban-ov .btns{display:flex;gap:10px;flex-wrap:wrap}
#wban-ov .btn{position:relative;overflow:hidden;flex:1;min-width:130px;border-radius:12px;padding:12px 14px;font:800 18px "Sarabun",sans-serif;color:#fff3d0;border:2px solid #e0b050;background:linear-gradient(#c42a3a,#7a1420 70%,#4a0a12);box-shadow:0 4px 0 #2a0508;cursor:pointer}
#wban-ov .btn.ghost{background:#000a;box-shadow:none;border-color:#8a6a3a;color:#e9d6b0}
#wban-ov .btn:disabled{filter:grayscale(.8) brightness(.7);cursor:default}
@media(max-width:780px){#wban-ov .sp{grid-template-columns:1fr;grid-template-rows:150px minmax(0,1fr)}#wban-ov .art{border-right:0;border-bottom:3px solid #b5832a}#wban-ov .inf{padding:14px 16px;gap:8px;justify-content:flex-start}#wban-ov .win{--bw:56px;height:calc(100dvh - 8px)}#wban-ov .alert{font-size:18px}#wban-ov .cdw b{font-size:30px}#wban-ov .btn{font-size:16px;padding:10px}#wban-ban .go{padding:6px 10px;font-size:13px}#wban-ban .nm,#wban-ban .sb,#wban-ban .tg{white-space:normal}#wban-ban .tg{font-size:11px;letter-spacing:.06em}#wban-ban .nm{font-size:17px}#wban-ban .pt{width:46px;height:46px}}
@media(max-height:620px) and (min-width:781px){#wban-ov .win{height:calc(100dvh - 8px);--bw:48px}#wban-ov .bn{font-size:34px}#wban-ov .inf{gap:6px}#wban-ov .cdw b{font-size:28px}#wban-ov .btn{padding:8px 12px;font-size:16px}}
@media(max-height:460px) and (min-width:781px){#wban-ov .win{--bw:36px;height:calc(100dvh - 4px)}#wban-ov .hd2{min-height:36px;padding:2px 26px}#wban-ov .alert{font-size:16px}#wban-ov .x2{width:28px;height:28px}#wban-ov .bn{font-size:28px}#wban-ov .bs{font-size:13px}#wban-ov .inf{padding:10px 16px;gap:5px}#wban-ov .cdw{padding:6px 10px}#wban-ov .cdw b{font-size:24px}#wban-ov .rwd img{height:30px}#wban-ov .btn{padding:6px 10px;font-size:15px}}
`;

export interface WbAnnounceBoss { id: string; name: string; sub: string; lv: number; el: string; ei: string; arena: string; hp: number; color: string; wing: string }
export interface WbAnnounce { show(b: WbAnnounceBoss, endAt: number): void; off(): void; destroy(): void }

const mmss = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`; };
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export function mountWbAnnounce(d: { enter(): void; canEnter(): boolean }): WbAnnounce {
  if (!document.getElementById("wban-css")) { const st = document.createElement("style"); st.id = "wban-css"; st.textContent = CSS; document.head.appendChild(st); }
  const root = document.createElement("div");
  root.innerHTML = `<div id="wban-edge"></div>
    <div id="wban-ban"><div class="in"><div class="pt"></div><div class="tx"><div class="tg">⚠ ประกาศทั่วเซิร์ฟเวอร์ · WORLD BOSS</div><div class="nm"></div><div class="sb"></div></div><button type="button" class="go">ดูรายละเอียด</button></div></div>
    <button type="button" id="wban-chip"><i></i><span><small>บอสโลก</small><b>--:--</b></span></button>
    <div id="wban-ov"><div class="rays"></div><canvas></canvas><div class="win"><div class="modal"><div class="mi"><div class="hd2"><div class="alert">ประกาศจากเซิร์ฟเวอร์</div></div>
      <div class="sp"><div class="art"><span class="lv"></span></div><div class="inf"><div class="wbt">World Boss · บอสโลกปรากฏแล้ว</div><div class="bn"></div><div class="bs"></div>
        <div class="chs"><span data-k="el"></span><span data-k="map"></span><span data-k="hp"></span></div>
        <div class="cdw"><small>บอสจะหนีไปใน<br>(ต้องปราบก่อนหมดเวลา)</small><b>30:00</b></div>
        <div class="rwd"><img alt=""><span>มีโอกาสได้ปีกประจำบอส 0.01%<br>และอาวุธบอสโลก 1% ต่อผู้ผ่านเกณฑ์</span></div>
        <div class="btns"><button type="button" class="btn" data-a="go">⚔ เข้าแมพบอส</button><button type="button" class="btn ghost" data-a="later">ไว้ทีหลัง</button></div>
      </div></div></div></div><button type="button" class="x2" aria-label="ปิด"></button></div></div>`;
  document.body.append(...Array.from(root.children));
  const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector<T>(s)!;
  const edge = $("#wban-edge"), ban = $("#wban-ban"), chip = $("#wban-chip"), ov = $("#wban-ov"), cv = $<HTMLCanvasElement>("#wban-ov canvas");
  let cur: WbAnnounceBoss | null = null, endAt = 0, banT = 0, tick = 0, raf = 0;
  const setC = (c: string) => { for (const el of [edge, ban, chip, ov]) el.style.setProperty("--bc", c); };
  const paint = () => {
    if (!cur) return;
    const left = endAt - Date.now();
    if (left <= 0) { off(); return; }
    const t = mmss(left);
    ban.querySelector(".sb")!.textContent = `ที่ ${cur.arena} · เหลือเวลา ${t}`;
    chip.querySelector("b")!.textContent = t;
    ov.querySelector(".cdw b")!.textContent = t;
    const go = ov.querySelector<HTMLButtonElement>("[data-a=go]")!;
    go.disabled = !d.canEnter();
  };
  const particles = () => {   // ประกายลอยขึ้นหลังหน้าต่าง (สีธาตุ)
    const x = cv.getContext("2d"); if (!x) return;
    const pt: { x: number; y: number; v: number; s: number; ph: number }[] = [];
    cancelAnimationFrame(raf);
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (cv.width !== innerWidth || cv.height !== innerHeight) { cv.width = innerWidth; cv.height = innerHeight; }
      x.clearRect(0, 0, cv.width, cv.height);
      if (Math.random() < 0.8) pt.push({ x: Math.random() * cv.width, y: cv.height + 10, v: 1 + Math.random() * 2.6, s: 1.5 + Math.random() * 3.5, ph: Math.random() * 6 });
      x.globalCompositeOperation = "lighter";
      for (let i = pt.length - 1; i >= 0; i--) {
        const p = pt[i]; p.y -= p.v; p.x += Math.sin(p.y / 40 + p.ph) * 0.7;
        if (p.y < -10) { pt.splice(i, 1); continue; }
        x.globalAlpha = Math.min(1, (p.y / cv.height) * 1.6); x.fillStyle = cur?.color ?? "#ff4a2a"; x.beginPath(); x.arc(p.x, p.y, p.s, 0, 6.3); x.fill();
      }
      x.globalAlpha = 1;
    };
    loop();
  };
  const openSplash = () => { if (!cur) return; ov.classList.add("on"); ban.classList.remove("on"); chip.classList.remove("on"); clearTimeout(banT); paint(); particles(); };
  const closeSplash = (quiet = false) => { ov.classList.remove("on"); cancelAnimationFrame(raf); if (!quiet && cur) chip.classList.add("on"); };
  const off = () => { clearInterval(tick); clearTimeout(banT); cur = null; ban.classList.remove("on"); chip.classList.remove("on"); closeSplash(true); };
  ban.querySelector(".in")!.addEventListener("click", openSplash);
  chip.addEventListener("click", openSplash);
  ov.addEventListener("click", (e) => {
    const t = e.target as HTMLElement, a = t.closest<HTMLElement>("[data-a]")?.dataset.a;
    if (a === "go") { if (d.canEnter()) { d.enter(); off(); } }
    else if (a === "later" || t.closest(".x2")) closeSplash();
  });
  return {
    show(b, end) {
      cur = b; endAt = end; setC(b.color); clearTimeout(banT);
      ban.querySelector<HTMLElement>(".pt")!.style.backgroundImage = `url(${P}${b.id}.png)`;
      chip.querySelector("i")!.style.backgroundImage = `url(${P}${b.id}.png)`;
      ban.querySelector(".nm")!.textContent = `${b.name} ปรากฏแล้ว!`;
      ov.querySelector<HTMLElement>(".art")!.style.backgroundImage = `url(${P}art_${b.id}.jpg)`;
      ov.querySelector(".lv")!.textContent = `Lv.${b.lv}`;
      ov.querySelector(".bn")!.textContent = b.name; ov.querySelector(".bs")!.textContent = b.sub;
      ov.querySelector("[data-k=el]")!.innerHTML = `<img src="${P}${b.ei}.png" alt="">ธาตุ${esc(b.el)}`;
      ov.querySelector("[data-k=map]")!.textContent = `📍 ${b.arena}`;
      ov.querySelector("[data-k=hp]")!.textContent = `HP ${b.hp.toLocaleString("en-US")}`;
      ov.querySelector<HTMLImageElement>(".rwd img")!.src = `${P}wg_${b.id}.png`;
      edge.classList.remove("on"); void edge.offsetWidth; edge.classList.add("on");
      ban.classList.add("on"); chip.classList.remove("on"); closeSplash(true);
      clearInterval(tick); tick = window.setInterval(paint, 1000); paint();
      banT = window.setTimeout(() => { ban.classList.remove("on"); if (cur) chip.classList.add("on"); }, 9000);
    },
    off,
    destroy() { off(); for (const id of ["wban-edge", "wban-ban", "wban-chip", "wban-ov"]) document.getElementById(id)?.remove(); },
  };
}
