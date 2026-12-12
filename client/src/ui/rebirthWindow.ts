// หน้าต่างจุติ (แพ็ก rebirth_ui v2 · _preview/j_pc.png j_m.png j_l.png j_preview.png j_shaman.png j_max.png) — คลาสขึ้นต้น rb- ขอบเขตใน #rb-ov
// กรอบ/ป้ายหัว/ปุ่มปิด/กล่อง/ปุ่มใหญ่ ชุดเดียวกับหน้าเลือกดันเจี้ยน (/ui/dungeon2/ui) · ฟอนต์ Sarabun
// ที่นี่แค่แสดงผลและส่ง { t: "rebirth" } · server ตรวจเงื่อนไข หักเบี้ย/ดอกบัว ให้รางวัลเอง แล้วส่ง rebirth_res กลับ → เล่นคัทซีน
// ดูตัวอย่างระดับอื่น (แตะดอกบัวบนแถบ/ตัวละคร/ปุ่ม "ดูตัวอย่าง") เป็นการแสดงผลฝั่ง client อย่างเดียว · ระหว่างดูตัวอย่างปุ่มจุติยังเป็นของครั้งจริง
import { LOTUS_PER_REBIRTH, PETALS_PER_LOTUS, REBIRTH_EVERY, REBIRTH_MAX, REBIRTH_TIERS, levelCapOf, type RebirthTier } from "../../../shared/rebirthConfig";
import { rbTitleId } from "../../../shared/achievements";
import { classNameOf } from "../../../shared/classNames";
import { isClassId } from "../../../shared/classConfig";
import type { Look } from "../../../shared/appearance";
import type { ClientMsg } from "../../../shared/protocol";
import { titlePlateHtml } from "./titlePlate";
import { ImgAura, type Aura } from "../rebirth/lotusAura";
import { idleFramesOf, type IdleFrames } from "../rebirth/charIdle";

const U = "/ui/dungeon2/ui", A = "/ui/rebirth";
const num = (n: number) => Math.floor(n).toLocaleString("en-US");
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const COLORS = ["green", "blue", "purple", "orange", "red"] as const;
const HEX = ["#7dff6a", "#7cc8ff", "#c58bff", "#ffb24a", "#ff5a4a"];

export interface RebirthState { name: string; cls: string | null; look: Look; level: number; exp: number; expNext: number; money: number; lotus: number; rb: number; pathName: string | null }
export interface RebirthWindowApi { open(): void; refresh(): void; result(m: { ok: boolean; rb: number; err?: string }): void; close(): void; isOpen(): boolean }

const CSS = `
#rb-ov{position:fixed;inset:0;z-index:62;display:flex;align-items:center;justify-content:center;background:rgba(14,5,8,.66);font-family:Sarabun,"Noto Sans Thai",sans-serif;color:#4a2410;-webkit-tap-highlight-color:transparent;overflow:hidden}
#rb-ov[hidden]{display:none}
#rb-ov *,#rb-ov *::before,#rb-ov *::after{box-sizing:border-box}
#rb-ov button{font-family:inherit;cursor:pointer;margin:0;width:auto;box-shadow:none}
#rb-ov button:disabled{cursor:not-allowed}
.rb-fall{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.rb-fall i{position:absolute;top:-6%;width:14px;height:10px;border-radius:70% 0 70% 0;background:radial-gradient(circle at 30% 30%,#ffe2ee,#f39ab8 60%,#d0608a);opacity:.7;animation:rb-fall linear infinite}
@keyframes rb-fall{0%{transform:translate(0,0) rotate(0)}50%{transform:translate(40px,55vh) rotate(200deg)}100%{transform:translate(-20px,112vh) rotate(420deg)}}
body.rb-nofall .rb-fall,#rb-ov.lite .rb-fall{display:none}
.rb-box{position:relative;width:min(860px,calc(100% - 80px));max-height:calc(var(--game-vh,100vh) - 70px);display:flex}
.rb-win{position:relative;isolation:isolate;flex:1;min-height:0;border:30px solid transparent;padding:10px 8px 6px;display:flex;flex-direction:column}
.rb-win::before{content:"";position:absolute;inset:-14px;z-index:-1;background:url(${U}/kranok_cream_tile.jpg) 0 0/256px repeat}
.rb-win::after{content:"";position:absolute;inset:-30px;z-index:1;pointer-events:none;border:30px solid transparent;border-image:url(${U}/frame_9slice.png) 150 stretch}
.rb-plq{position:absolute;z-index:2;top:-46px;left:50%;width:270px;height:56px;transform:translateX(-50%);background:url(${U}/title_plaque.png) center/100% 100% no-repeat;display:flex;align-items:center;justify-content:center;color:#fff1c9;font-weight:700;font-size:20px;text-shadow:0 2px 2px #4b0b04;pointer-events:none}
.rb-x{position:absolute;z-index:3;top:-46px;right:-50px;width:46px;height:46px;border:0;padding:0;background:url(${U}/btn_close.png) center/contain no-repeat}
.rb-scroll{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:10px;padding:2px}
.rb-steps{position:relative;display:grid;grid-template-columns:repeat(5,1fr);padding:10px 6px 8px;border-radius:9px;background:linear-gradient(180deg,#3a0808,#220404);border:2px solid #c8963c}
.rb-steps .ln{position:absolute;left:10%;right:10%;top:36px;height:4px;border-radius:2px;background:#5a2a14}
.rb-steps .ln b{position:absolute;left:0;top:0;bottom:0;border-radius:2px;background:linear-gradient(90deg,${HEX.join(",")});background-size:var(--lnw,100%) 100%;overflow:hidden}
.rb-steps .ln b::after{content:"";position:absolute;top:-2px;bottom:-2px;width:40px;left:-40px;background:linear-gradient(90deg,transparent,rgba(255,255,255,.9),transparent);animation:rb-flow 2.4s linear infinite}
.rb-steps .ln b i{position:absolute;right:-5px;top:-4px;width:12px;height:12px;border-radius:50%;background:var(--hc,#fff);box-shadow:0 0 10px 3px var(--hc,#fff)}
@keyframes rb-flow{to{left:100%}}
.rb-st{position:relative;z-index:1;display:flex;flex-direction:column;align-items:center;gap:2px;border:0;background:none;padding:2px;border-radius:8px;color:#e8d0b0}
.rb-st[aria-pressed=true]{background:rgba(255,220,150,.12);outline:1.5px solid rgba(255,210,120,.6)}
.rb-st .lt{position:relative;width:52px;height:52px;display:flex;align-items:center;justify-content:center}
.rb-st .lt img{width:46px;height:46px;object-fit:contain;filter:grayscale(1) brightness(.45)}
.rb-st.done .lt img{filter:none;animation:rb-bob 3s ease-in-out infinite}
.rb-st.next .lt img{filter:saturate(.75) brightness(1.05);animation:rb-blink 1.6s ease-in-out infinite}
.rb-st.done .lt::before{content:"";position:absolute;inset:-3px;border-radius:50%;background:conic-gradient(from 0deg,transparent,var(--c) 30%,transparent 55%);-webkit-mask:radial-gradient(circle,transparent 60%,#000 62%);mask:radial-gradient(circle,transparent 60%,#000 62%);animation:rb-spin 3s linear infinite}
.rb-st.next .lt::before{content:"";position:absolute;inset:-4px;border-radius:50%;border:2px dashed #e8c070;animation:rb-spin 8s linear infinite}
.rb-st b{font-size:14px;color:#fff3d6}
.rb-st small{font-size:11.5px;color:#c8a888;line-height:1.2;text-align:center}
.rb-st.done small{color:var(--c)}
@keyframes rb-spin{to{transform:rotate(360deg)}}
@keyframes rb-blink{50%{opacity:.55;transform:scale(.94)}}
@keyframes rb-bob{50%{transform:translateY(-2px)}}
.rb-hint{text-align:center;font-size:12.5px;font-weight:700;color:#8a4a20}
.rb-main{display:grid;grid-template-columns:270px 1fr;gap:16px;align-items:start}
.rb-hero{position:relative;border-radius:10px;border:2px solid #c8963c;background:radial-gradient(circle at 50% 38%,#4a1418,#1e0608 72%);overflow:hidden;display:flex;flex-direction:column;align-items:center;padding:8px 10px 12px;min-height:322px;cursor:pointer}
.rb-hero .mnd{position:absolute;left:50%;top:44%;width:240px;height:240px;margin:-120px 0 0 -120px;background:url(${A}/mandala.webp) center/contain no-repeat;opacity:.38;animation:rb-spin 40s linear infinite;pointer-events:none}
.rb-hero canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
.rb-hero .ttl{position:relative;z-index:1;min-height:34px;display:flex;align-items:center;justify-content:center}
.rb-hero .none{padding:3px 14px;border-radius:999px;border:1.5px solid #c8a070;background:rgba(0,0,0,.35);color:#f0d8b0;font-size:13px;font-weight:700}
.rb-hero .pv{position:relative;z-index:1;margin-top:4px;padding:2px 10px;border-radius:999px;background:rgba(10,40,20,.85);border:1.5px solid #8ad08a;color:#e8ffe8;font-size:11.5px;font-weight:700}
.rb-hero .info{position:relative;z-index:1;margin-top:auto;display:flex;flex-direction:column;align-items:center;gap:4px;width:100%}
.rb-hero .nm{font-size:19px;font-weight:800;color:#fff3d6;text-shadow:0 2px 3px #000}
.rb-hero .path{padding:2px 12px;border-radius:999px;border:1.5px solid #d8a850;background:rgba(0,0,0,.35);color:#ffd88a;font-size:12.5px;font-weight:700}
.rb-hero .path.sh{border-color:#b890ff;color:#e0c8ff}
.rb-hero .lv{font-size:13.5px;color:#f0dcc0}
.rb-hero .bar{width:180px;height:8px;border-radius:999px;background:#1a0404;border:1px solid #6a3a20;overflow:hidden}
.rb-hero .bar i{display:block;height:100%;background:linear-gradient(90deg,#e8c070,#fff0b0)}
.rb-pn{position:relative;border-style:solid;border-width:40px 30px 22px;border-image:url(${U}/panel.webp) 185 175 110 fill stretch;padding:4px 6px 2px;min-width:0}
.rb-pn>.hd{position:absolute;top:-35px;left:-8px;right:-8px;height:29px;display:flex;align-items:center;justify-content:space-between;color:#fff1c9;font-weight:700;font-size:15px;text-shadow:0 1px 2px #4b0b04;padding:0 22px}
.rb-pn>.hd small{font-size:12px;font-weight:600;white-space:nowrap}
.rb-h{font-size:14px;font-weight:800;color:#8a2a10;margin:4px 0 6px}
.rb-h::before{content:"✦ ";color:#c8963c}
.rb-req{display:flex;flex-direction:column;gap:6px}
.rb-rq{position:relative;display:flex;align-items:center;gap:8px;padding:6px 10px 8px;border-radius:7px;border:1.5px solid #e2c48e;background:#fffaf0;font-size:14px;overflow:hidden}
.rb-rq .ic{flex:none;width:20px;height:20px;border-radius:50%;display:flex;align-items:center;justify-content:center;color:#fff;font-size:12px;font-weight:900;background:#b8322a}
.rb-rq.ok .ic{background:#2a9a4a}
.rb-rq .lb{flex:1;min-width:0}
.rb-rq .v{flex:none;font-weight:800;color:#b8322a}
.rb-rq.ok .v{color:#2a7a3a}
.rb-rq .pg{position:absolute;left:0;bottom:0;height:3px;background:#e0a840}
.rb-rq.ok .pg{background:#3ac060}
.rb-basic{display:grid;grid-template-columns:1fr 1fr;gap:6px}
.rb-basic div{display:flex;align-items:center;gap:7px;padding:5px 9px;border-radius:7px;border:1.5px solid #ecd6a8;background:#fffaf0;font-size:13.5px}
.rb-basic img{width:24px;height:24px;object-fit:contain;flex:none}
.rb-basic b{color:#5a1a08}
.rb-sp{position:relative;display:flex;align-items:center;gap:10px;min-height:52px;margin-top:6px;border-style:solid;border-width:9px 18px 7px 14px;border-image:url(${A}/ri/row_frame.webp) 35 65 25 50 fill stretch;padding:0 6px 0 0;font-size:14px;font-weight:800;color:#5a1a08;overflow:hidden}
.rb-sp::after{content:"";position:absolute;top:0;bottom:0;width:60px;left:-80px;background:linear-gradient(100deg,transparent,rgba(255,255,255,.55),transparent);transform:skewX(-18deg);animation:rb-sweep 5s ease-in-out infinite;pointer-events:none}
@keyframes rb-sweep{0%{left:-80px}55%,100%{left:110%}}
.rb-sp .sl{flex:none;width:40px;height:43px;background:url(${A}/ri/slot_frame.webp) center/100% 100% no-repeat;display:flex;align-items:center;justify-content:center}
.rb-sp .sl img{width:28px;height:28px;object-fit:contain}
.rb-sp .tx{flex:1;min-width:0;line-height:1.35}
.rb-sp .tx em{font-style:normal;color:#a8331c}
.rb-sp .pvb{flex:none;position:relative;z-index:1;height:26px;padding:0 12px;border-radius:999px;border:1.5px solid #b07a20;background:linear-gradient(180deg,#ffe6a0,#e0a840);color:#4a1a04;font-weight:800;font-size:12px}
.rb-sp .badge{width:26px;height:26px;object-fit:contain}
.rb-note{margin-top:8px;font-size:12px;color:#6a4a2a;line-height:1.5}
.rb-max{padding:10px 14px;border-radius:9px;border:2px solid #d8a850;background:linear-gradient(180deg,#fff2c6,#f2d78e);text-align:center;font-weight:800;font-size:16px;color:#5a1a08;margin-bottom:8px}
.rb-sum{font-size:13px;line-height:1.6;color:#5a3a1a}
.rb-foot{flex:none;display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:8px 2px 0}
.rb-chip{display:flex;align-items:center;gap:6px;padding:3px 12px 3px 5px;border-radius:999px;border:1.5px solid #d8b060;background:#3a0a08;color:#fff3d6;font-weight:800;font-size:15px}
.rb-chip img{width:24px;height:24px;object-fit:contain}
#rb-ov .rb-go{margin-left:auto;flex:none;height:64px;min-width:250px;border-style:solid;border-width:0 42px;border-image:url(${U}/ui_btn.png) 0 165 0 160 fill stretch;background:none;color:#5a1a04;font-weight:800;font-size:20px;text-shadow:0 1px 0 #ffe9a0;padding:0}
#rb-ov .rb-go:not(:disabled){animation:rb-pulse 1.6s ease-in-out infinite}
@keyframes rb-pulse{50%{filter:brightness(1.18) drop-shadow(0 0 10px rgba(255,210,100,.9))}}
#rb-ov .rb-go:disabled{border-image-source:url(${U}/ui_btn_off.png);color:#303030;text-shadow:0 1px 0 #ddd}
.rb-mod{position:absolute;inset:0;z-index:5;display:flex;align-items:center;justify-content:center;background:rgba(10,3,3,.6)}
.rb-mod[hidden]{display:none}
.rb-card{width:min(420px,calc(100% - 24px));padding:18px;border-radius:14px;border:2px solid #f0b060;background:radial-gradient(circle at 50% 0,#6a1410,#3a0806);color:#fbe9c6;text-align:center;box-shadow:0 10px 30px rgba(0,0,0,.6)}
.rb-card h4{margin:0 0 8px;font-size:20px;color:#ffe0a0}
.rb-card .lt{width:84px;height:84px;margin:0 auto 6px;object-fit:contain;display:block}
.rb-card p{margin:0 0 10px;font-size:14px;line-height:1.55}
.rb-card p b{color:#fff}
.rb-card ul{list-style:none;margin:0 0 12px;padding:8px 12px;border-radius:8px;background:rgba(0,0,0,.25);text-align:left;font-size:13.5px;line-height:1.7}
.rb-card .bt{display:flex;gap:10px;justify-content:center}
.rb-card button{min-width:120px;height:40px;border-radius:999px;border:2px solid #b07a20;background:linear-gradient(180deg,#ffe6a0,#e0a840);color:#4a1a04;font-weight:800;font-size:15px;padding:0 14px}
.rb-card button.no{background:linear-gradient(180deg,#e8dcc8,#b8a888);border-color:#8a7a5a}
@media (max-width:759px) and (orientation:portrait),(max-width:759px) and (min-height:521px){
  .rb-box{width:calc(100% - 24px);max-height:calc(var(--game-vh,100vh) - 64px)}
  .rb-win{border-width:22px;padding:14px 2px 4px}
  .rb-win::after{inset:-22px;border-width:22px}
  .rb-plq{top:-40px;width:200px;height:44px;font-size:17px}
  .rb-x{top:-38px;right:-16px;width:38px;height:38px}
  .rb-steps{padding:8px 2px 6px}
  .rb-st .lt{width:42px;height:42px}.rb-st .lt img{width:38px;height:38px}
  .rb-steps .ln{top:30px}
  .rb-st b{font-size:12.5px}.rb-st small{font-size:10px}
  .rb-main{grid-template-columns:1fr}
  .rb-hero{min-height:290px}
  .rb-pn{border-width:36px 22px 18px}
  .rb-pn>.hd{top:-32px;height:27px;padding:0 16px;font-size:14px}
  .rb-basic{grid-template-columns:1fr}
  #rb-ov .rb-go{margin-left:0;width:100%;min-width:0;height:56px;font-size:18px}
}
@media (max-height:520px){.rb-box{max-height:calc(var(--game-vh,100vh) - 56px)}.rb-steps{padding:4px 4px 3px}.rb-st .lt{width:34px;height:34px}.rb-st .lt img{width:30px;height:30px}.rb-steps .ln{top:21px}.rb-st b{font-size:12px}.rb-st small{font-size:10px}#rb-ov .rb-go{height:48px;font-size:17px}.rb-win{border-width:22px}.rb-win::after{inset:-22px;border-width:22px}.rb-plq{top:-38px;height:44px}.rb-x{top:-36px;width:38px;height:38px}.rb-main{grid-template-columns:230px 1fr}.rb-hero{min-height:280px}}
@media (prefers-reduced-motion:reduce){.rb-fall{display:none}.rb-hero .mnd{animation:none}}
`;

const BASIC_ICON = ["ri_lv", "ri_sp", "ri_all", "ri_hp"];
const iconUrl = (name: string) => `${A}/ri/${name}.webp`;
const pathOf = (cls: string | null) => cls === "shaman";

export function mountRebirthWindow(deps: { send(m: ClientMsg): void; toast(text: string): void; state(): RebirthState; cutscene(rb: number, s: RebirthState): Promise<void> }): RebirthWindowApi {
  if (!document.getElementById("rb-css")) { const st = document.createElement("style"); st.id = "rb-css"; st.textContent = CSS; document.head.appendChild(st); }
  document.getElementById("rb-ov")?.remove();
  const ov = document.createElement("div");
  ov.id = "rb-ov"; ov.hidden = true; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "จุติ");
  document.body.appendChild(ov);
  let pv: number | null = null, busy = false, raf = 0, idle: IdleFrames | null = null, idleKey = "";
  const aura: Aura = ImgAura.create(undefined, { haloDy: 66 });
  const t0 = performance.now();

  const fallHtml = () => `<div class="rb-fall">${Array.from({ length: 14 }, (_, i) => `<i style="left:${(i * 7.3 + 3) % 100}%;animation-duration:${11 + (i % 5) * 2.3}s;animation-delay:-${(i * 1.7) % 12}s;transform:scale(${0.7 + (i % 3) * 0.2})"></i>`).join("")}</div>`;

  function stepsHtml(s: RebirthState): string {
    const done = s.rb, w = done <= 1 ? 0 : ((done - 1) / 4) * 100;
    const ln = `<div class="ln">${done >= 2 ? `<b style="width:${w}%;--lnw:${(100 / Math.max(1, w)) * 100}%;--hc:${HEX[done - 1]}"><i></i></b>` : ""}</div>`;
    return `<div class="rb-steps">${ln}${REBIRTH_TIERS.map((t, i) => {
      const st = i < done ? "done" : i === done ? "next" : "";
      return `<button class="rb-st ${st}" data-pv="${i}" aria-pressed="${pv === i}" style="--c:${HEX[i]}"><span class="lt"><img src="${A}/lotus_${COLORS[i]}.webp" alt=""></span><b>ครั้งที่ ${t.n}</b><small>${esc(t.title)}</small></button>`;
    }).join("")}</div>`;
  }

  function heroHtml(s: RebirthState): string {
    const show = pv !== null ? pv + 1 : s.rb;   // ระดับที่แสดงในช่องตัวละคร
    const ttl = show > 0 ? titlePlateHtml(rbTitleId(show), 210, true) ?? "" : `<span class="none">ยังไม่จุติ</span>`;
    const cap = levelCapOf(s.rb), pct = s.level >= cap ? 100 : Math.min(100, Math.floor((s.exp / Math.max(1, s.expNext)) * 100));
    const path = pathOf(s.cls) ? `<span class="path sh">${esc(classNameOf(isClassId(s.cls) ? s.cls : null) ?? "หมอผี")} · ไม่มีสาย</span>` : `<span class="path">${esc(classNameOf(isClassId(s.cls) ? s.cls : null) ?? "ยังไม่มีอาชีพ")}${s.pathName ? ` · ${esc(s.pathName)}` : ""}</span>`;
    return `<div class="rb-hero" data-hero="1"><div class="mnd"></div><canvas class="hcv"></canvas><div class="ttl">${ttl}</div>${pv !== null ? `<span class="pv">ตัวอย่างจุติครั้งที่ ${pv + 1} · แตะเพื่อกลับ</span>` : ""}
      <div class="info"><div class="nm">${esc(s.name)}</div>${path}<div class="lv">Lv.${s.level} / ${cap} · จุติ ${s.rb} / ${REBIRTH_MAX}</div><div class="bar"><i style="width:${pct}%"></i></div></div></div>`;
  }

  const specialText = (t: RebirthTier, i: number, sh: boolean) => (sh ? t.special[i].shaman : t.special[i].all4);

  function tierPanel(s: RebirthState, idx: number, live: boolean): string {
    const t = REBIRTH_TIERS[idx], sh = pathOf(s.cls);
    const fromCap = levelCapOf(idx), toCap = levelCapOf(idx + 1);
    let req = "";
    if (live) {
      const rows: [boolean, string, string, number][] = [
        [s.level >= t.requireLevel, "เลเวลถึงตัน", `Lv.${s.level} / ${t.requireLevel}`, s.level / t.requireLevel],
        [s.money >= t.costBia, "เบี้ย", `${num(s.money)} / ${num(t.costBia)}`, s.money / t.costBia],
        [s.lotus >= t.costLotus, `ดอกบัวจุติ (ร้อยจากกลีบบัวทิพย์ ${PETALS_PER_LOTUS} กลีบ ที่ยายทิพย์)`, `${num(s.lotus)} / ${t.costLotus}`, s.lotus / t.costLotus],
      ];
      req = `<div class="rb-h">เงื่อนไข</div><div class="rb-req">${rows.map(([ok, lb, v, p]) => `<div class="rb-rq${ok ? " ok" : ""}"><span class="ic">${ok ? "✓" : "✕"}</span><span class="lb">${esc(lb)}</span><span class="v">${v}</span><i class="pg" style="width:${Math.min(100, Math.max(0, p * 100)).toFixed(1)}%"></i></div>`).join("")}</div>`;
    } else req = `<div class="rb-h">เงื่อนไข</div><div class="rb-req"><div class="rb-rq"><span class="ic">i</span><span class="lb">เลเวล ${t.requireLevel} · เบี้ย ${num(t.costBia)} · ดอกบัวจุติ ${t.costLotus} ดอก</span></div></div>`;
    const basic = [`เลเวลตัน <b>${fromCap} → ${toCap}</b>`, `แต้มสเตตัส <b>+${REBIRTH_EVERY.statPoints}</b>`, `ทุกสเตตัส <b>+${REBIRTH_EVERY.allStats}</b>`, `MAX HP/SP <b>+${REBIRTH_EVERY.maxHpSpPct}%</b>`, `EXP <b>+${REBIRTH_EVERY.expPct}%</b>`];
    const sp = t.special.map((x, i) => `<div class="rb-sp"><span class="sl"><img src="${iconUrl(x.icon)}" alt=""></span><span class="tx">${esc(specialText(t, i, sh))}</span></div>`).join("")
      + `<div class="rb-sp"><span class="sl"><img src="${iconUrl("ri_lotus")}" alt=""></span><span class="tx">ตราดอกบัว<em>${t.colorTh}</em> · ฉายา <em>${esc(t.title)}</em> · ออร่าดอกบัว</span><button class="pvb" data-pv="${idx}">ดูตัวอย่าง</button></div>`;
    return `<div class="rb-pn"><div class="hd"><span>${live ? "" : "ตัวอย่าง · "}จุติครั้งที่ ${t.n}</span><small>ฉายา ${esc(t.title)}</small></div>
      ${req}<div class="rb-h">ได้รับเมื่อจุติ</div><div class="rb-basic">${basic.map((b, i) => `<div><img src="${iconUrl(BASIC_ICON[i])}" alt="">${b}</div>`).join("")}</div>${sp}
      <div class="rb-note">เลเวลไม่รีเซ็ต จุติแล้วเก็บเลเวลต่อได้ทันที อุปกรณ์และสกิลใช้ได้เหมือนเดิม${sh ? "" : " · สายอาชีพที่เลือกตอน Lv.100 ยังอยู่ จุติไม่เปลี่ยนสาย"}</div></div>`;
  }

  function maxPanel(s: RebirthState): string {
    const sh = pathOf(s.cls);
    const sum = sh
      ? `แต้มสเตตัส +${REBIRTH_EVERY.statPoints * 5} · ทุกสเตตัส +${REBIRTH_EVERY.allStats * 5} · MAX HP/SP +${REBIRTH_EVERY.maxHpSpPct * 5}% · ผีทุกตัวแรงขึ้น +10% · เพดานผีรวม 10 · กุมารทองอยู่นานขึ้น 30% · EXP +${REBIRTH_EVERY.expPct * 5}% · ช่องบัฟ +1 · แต้มสกิล +20 · กระเป๋าและคลัง +10 ช่อง · ปีกจุติ`
      : `Keystone 15% · Mastery M4 · แต้มสเตตัส +${REBIRTH_EVERY.statPoints * 5} · ทุกสเตตัส +${REBIRTH_EVERY.allStats * 5} · MAX HP/SP +${REBIRTH_EVERY.maxHpSpPct * 5}% · แต้มสกิล +20 · EXP +${REBIRTH_EVERY.expPct * 5}% · ช่องบัฟ +1 · กระเป๋าและคลัง +10 ช่อง · ปีกจุติ`;
    return `<div class="rb-pn"><div class="hd"><span>จุติครบแล้ว</span></div><div class="rb-max">ท่านบรรลุ ${esc(REBIRTH_TIERS[4].title)} แล้ว · เลเวลตัน ${levelCapOf(5)}</div><div class="rb-h">พลังจากการจุติทั้งหมด</div><div class="rb-sum">${sum}</div><div class="rb-note">ท่าไม้ตายประจำสาย (Mastery M5) เร็ว ๆ นี้</div></div>`;
  }

  function goState(s: RebirthState): { ok: boolean; label: string } {
    const t = REBIRTH_TIERS[s.rb];
    if (!t) return { ok: false, label: `จุติครบ ${REBIRTH_MAX} ครั้ง` };
    if (s.level < t.requireLevel) return { ok: false, label: `ต้องถึง Lv.${t.requireLevel}` };
    if (s.money < t.costBia || s.lotus < t.costLotus) return { ok: false, label: "วัตถุดิบไม่พอ" };
    return { ok: true, label: "จุติ" };
  }

  function render() {
    const s = deps.state(), g = goState(s);
    const right = pv !== null ? tierPanel(s, pv, pv === s.rb) : s.rb >= REBIRTH_MAX ? maxPanel(s) : tierPanel(s, s.rb, true);
    ov.innerHTML = `${fallHtml()}<div class="rb-box"><div class="rb-win"><div class="rb-plq">จุติ</div><button class="rb-x" data-a="x" aria-label="ปิด"></button>
      <div class="rb-scroll">${stepsHtml(s)}<div class="rb-hint">แตะดอกบัวแต่ละขั้นเพื่อดูตัวอย่างออร่าและฉายา</div>
        <div class="rb-main">${heroHtml(s)}${right}</div></div>
        <div class="rb-foot"><span class="rb-chip"><img src="/ui/dungeon2/items/icon_bia.png" alt="">${num(s.money)}</span><span class="rb-chip"><img src="${A}/item_lotus.webp" alt="">ดอกบัวจุติ ${num(s.lotus)}</span>
          <button class="rb-go" data-a="go" ${g.ok && !busy ? "" : "disabled"}>${g.label}</button></div>
      <div class="rb-mod" hidden></div></div></div>`;
    void loadIdle(s);
  }

  async function loadIdle(s: RebirthState) {
    const k = `${s.cls}|${s.look.gender}|${s.look.hair}|${s.look.eyes}`;
    if (k === idleKey && idle) return;
    idleKey = k; idle = null;
    const r = await idleFramesOf(s.cls, s.look);
    if (idleKey === k) idle = r;
  }

  /** วาดช่องตัวละคร: ออร่า (หลัง) → ตัวละคร → ออร่า (หน้า) → ละออง · เท้าอยู่เหนือข้อความเสมอ (แบบ window_hero_reference.js) */
  const bbox = new WeakMap<HTMLCanvasElement, { top: number; bot: number }>();
  function frameBox(f: HTMLCanvasElement) {
    let b = bbox.get(f);
    if (b) return b;
    const d = f.getContext("2d")!.getImageData(0, 0, f.width, f.height).data;
    let top = f.height, bot = 0;
    for (let y = 0; y < f.height; y++) for (let x = 0; x < f.width; x++) if (d[(y * f.width + x) * 4 + 3] > 20) { if (y < top) top = y; if (y > bot) bot = y; }
    b = { top, bot: Math.max(top + 1, bot) }; bbox.set(f, b); return b;
  }
  function loop(now: number) {
    raf = 0;
    if (ov.hidden) return;
    raf = requestAnimationFrame(loop);
    const cv = ov.querySelector<HTMLCanvasElement>(".hcv"); if (!cv) return;
    const D = Math.min(2, devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return;
    if (cv.width !== Math.round(w * D) || cv.height !== Math.round(h * D)) { cv.width = Math.round(w * D); cv.height = Math.round(h * D); }
    const g = cv.getContext("2d")!, t = (now - t0) / 1000, s = deps.state(), tier = pv !== null ? pv : s.rb - 1;
    g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, w, h);
    const inf = cv.parentElement?.querySelector<HTMLElement>(".info"), fy = Math.min(h * 0.62, (inf ? inf.offsetTop : h) - 6);
    const ch = Math.max(64, Math.min(130, (fy - 70) * 0.78)), k = ch / 74, fx = w / 2;
    aura.back(g, fx, fy, tier, t, k);
    if (idle?.frames.length) {
      const f = idle.frames[Math.floor((now - t0) / idle.ms) % idle.frames.length], b = frameBox(f), sc = ch / (b.bot - b.top);
      g.save(); g.imageSmoothingEnabled = false;
      if (idle.flip) { g.translate(fx, 0); g.scale(-1, 1); g.translate(-fx, 0); }
      g.drawImage(f, fx - (f.width * sc) / 2, fy - (b.bot + 1) * sc, f.width * sc, f.height * sc);
      g.restore();
    }
    aura.front(g, fx, fy, tier, t, k); aura.motes(g, tier);
  }

  const modal = (html: string) => { const m = ov.querySelector<HTMLElement>(".rb-mod"); if (!m) return; m.innerHTML = html; m.hidden = !html; };
  function confirmGo() {
    const s = deps.state(), t = REBIRTH_TIERS[s.rb]; if (!t) return;
    modal(`<div class="rb-card"><h4>จุติครั้งที่ ${t.n}</h4><img class="lt" src="${A}/lotus_${t.color}.webp" alt="">
      <p>ใช้ <b>เบี้ย ${num(t.costBia)}</b> และ <b>ดอกบัวจุติ ${t.costLotus} ดอก</b></p>
      <ul><li>เลเวลตัน ${levelCapOf(s.rb)} → ${levelCapOf(s.rb + 1)} (เลเวลไม่รีเซ็ต)</li><li>ฉายา「${esc(t.title)}」· ตราดอกบัว${t.colorTh} · ออร่าดอกบัว</li></ul>
      <div class="bt"><button class="no" data-a="no">ยกเลิก</button><button data-a="yes">จุติเลย</button></div></div>`);
  }

  ov.addEventListener("click", (e) => {
    const el = e.target as HTMLElement;
    if (el === ov || el.classList.contains("rb-fall")) { if (!busy) close(); return; }
    const pvEl = el.closest<HTMLElement>("[data-pv]");
    if (pvEl) { const i = Number(pvEl.dataset.pv), s = deps.state(); pv = pv === i || (i === s.rb - 1 && pv === null) ? null : i; render(); return; }
    if (el.closest("[data-hero]")) { const s = deps.state(); pv = pv !== null ? null : Math.min(REBIRTH_MAX - 1, s.rb); render(); return; }
    const a = el.closest<HTMLElement>("[data-a]")?.dataset.a;
    if (a === "x") { if (!busy) close(); return; }
    if (a === "go") { if (!busy && goState(deps.state()).ok) confirmGo(); return; }
    if (a === "no") { modal(""); return; }
    if (a === "yes") { busy = true; modal(""); render(); deps.send({ t: "rebirth" }); return; }
  });

  function open() { pv = null; busy = false; render(); ov.hidden = false; try { ov.classList.toggle("lite", localStorage.getItem("rbFallOff") === "1"); } catch { /* ไม่มี storage */ } if (!raf) raf = requestAnimationFrame(loop); }
  function close() { ov.hidden = true; modal(""); if (raf) cancelAnimationFrame(raf); raf = 0; }
  return {
    open,
    refresh() { if (!ov.hidden && !busy) render(); },
    result(m) {
      busy = false;
      if (!m.ok) { deps.toast(m.err ?? "จุติไม่สำเร็จ"); if (!ov.hidden) render(); return; }
      const s = deps.state();
      ov.hidden = true;
      void deps.cutscene(m.rb, s).finally(() => { pv = null; render(); ov.hidden = false; if (!raf) raf = requestAnimationFrame(loop); });
    },
    close,
    isOpen: () => !ov.hidden,
  };
}

/** ใช้ในเทสต์/หน้าพรีวิว */
export const REBIRTH_LOTUS_NEED = LOTUS_PER_REBIRTH;
