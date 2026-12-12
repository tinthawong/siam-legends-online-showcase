// หน้าต่างรวมกลีบบัวทิพย์ (ยายทิพย์ ลานบัวทิพย์ · แพ็ก lotus_petal _preview/lotus_*.png) — คลาสขึ้นต้น lp- ขอบเขตใน #lp-ov
// กรอบ/ป้ายหัว/ปุ่มปิด/กล่อง/ปุ่มใหญ่ ใช้ชุดเดียวกับหน้าเลือกดันเจี้ยน (/ui/dungeon2/ui) · ฟอนต์ Sarabun
// ที่นี่แค่แสดงผลและส่งความตั้งใจ (lotus_craft / petal_shard_ex) · server ตรวจกลีบ/เศษ/ระยะ หักแล้วให้ของ ส่ง lotus_res กลับ
// แลกเศษกลีบ (กันดวงซวย 2026-11-22): เศษ 100 ชิ้น → กลีบ 1 · ได้เศษ 1 ชิ้นทุกรอบที่ชนะสระอโนดาต
import { LOTUS_CRAFT_MAX, LOTUS_PER_REBIRTH, PETAL_SOURCES, PETALS_PER_LOTUS, REBIRTH_MAX, SHARD_EX_MAX, SHARDS_PER_PETAL } from "../../../shared/rebirthConfig";
import type { ClientMsg } from "../../../shared/protocol";

const U = "/ui/dungeon2/ui", L = "/ui/lotus", SHARD_IMG = "/sprites/items/petal-shard-64.png";
const num = (n: number) => n.toLocaleString("en-US");
const RING = 10;

const CSS = `
#lp-ov{position:fixed;inset:0;z-index:62;display:flex;align-items:center;justify-content:center;background:rgba(12,5,6,.62);font-family:Sarabun,"Noto Sans Thai",sans-serif;color:#4a2410;-webkit-tap-highlight-color:transparent}
#lp-ov[hidden]{display:none}
#lp-ov *,#lp-ov *::before,#lp-ov *::after{box-sizing:border-box}
#lp-ov button{font-family:inherit;cursor:pointer;margin:0;width:auto;box-shadow:none}
#lp-ov button:disabled{cursor:not-allowed}
.lp-box{position:relative;width:min(760px,calc(100% - 80px));max-height:calc(var(--game-vh,100vh) - 70px);display:flex}
.lp-win{position:relative;isolation:isolate;flex:1;min-height:0;border:30px solid transparent;padding:10px 8px 6px;display:flex;flex-direction:column}
.lp-win::before{content:"";position:absolute;inset:-14px;z-index:-1;background:url(${U}/kranok_cream_tile.jpg) 0 0/256px repeat}
.lp-win::after{content:"";position:absolute;inset:-30px;z-index:1;pointer-events:none;border:30px solid transparent;border-image:url(${U}/frame_9slice.png) 150 stretch}
.lp-plq{position:absolute;z-index:2;top:-46px;left:50%;width:270px;height:56px;transform:translateX(-50%);background:url(${U}/title_plaque.png) center/100% 100% no-repeat;display:flex;align-items:center;justify-content:center;color:#fff1c9;font-weight:700;font-size:19px;text-shadow:0 2px 2px #4b0b04;pointer-events:none}
.lp-x{position:absolute;z-index:3;top:-46px;right:-50px;width:46px;height:46px;border:0;padding:0;background:url(${U}/btn_close.png) center/contain no-repeat}
.lp-x:hover{filter:brightness(1.12)}
.lp-scroll{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:14px;padding:2px 2px 4px}
.lp-npc{display:flex;align-items:center;gap:12px;padding:8px 12px;border-radius:8px;background:linear-gradient(180deg,#5a1210,#3a0a08);border:2px solid #c8963c;color:#fbe9c6;font-size:14px;line-height:1.45}
.lp-npc .av{flex:none;width:50px;height:50px;border-radius:50%;background:radial-gradient(circle,#fff3d8,#e8b878) center/cover;border:2px solid #d8b060;box-shadow:0 0 0 2px #3a0a08;display:flex;align-items:center;justify-content:center}
.lp-npc .av img{width:36px;height:auto}
.lp-npc b{color:#ffd88a}
.lp-npc .say{flex:1;min-width:0}
.lp-chips{flex:none;display:flex;gap:6px}
.lp-chip{display:flex;align-items:center;gap:6px;padding:3px 12px 3px 6px;border-radius:999px;border:1.5px solid #d8b060;background:rgba(0,0,0,.25);font-weight:800;font-size:16px;color:#fff3d6}
.lp-chip img{width:26px;height:26px;object-fit:contain}
.lp-grid{display:grid;grid-template-columns:1fr 1fr;gap:16px 14px;align-items:start}
.lp-col{display:flex;flex-direction:column;gap:14px;min-width:0}
.lp-pn{position:relative;border-style:solid;border-width:40px 30px 22px;border-image:url(${U}/panel.webp) 185 175 110 fill stretch;padding:4px 4px 2px;min-width:0}
.lp-pn>.hd{position:absolute;top:-35px;left:-8px;right:-8px;height:29px;display:flex;align-items:center;justify-content:space-between;color:#fff1c9;font-weight:700;font-size:15px;text-shadow:0 1px 2px #4b0b04;padding:0 22px}
.lp-pn>.hd small{font-size:12px;font-weight:600;white-space:nowrap}
.lp-stage{position:relative;width:100%;max-width:300px;aspect-ratio:1;margin:0 auto}
.lp-stage .glow{position:absolute;inset:14%;border-radius:50%;background:radial-gradient(circle,rgba(255,170,200,var(--g,.2)) 0%,rgba(255,200,220,calc(var(--g,.2)*.6)) 45%,rgba(255,220,230,0) 72%);transition:background .4s}
.lp-stage .orbit{position:absolute;inset:3%;border-radius:50%;border:1.5px dashed rgba(200,150,90,.35)}
.lp-stage .ring{position:absolute;inset:0;animation:lp-spin 60s linear infinite}
.lp-stage .pt{position:absolute;left:50%;top:50%;width:15%;aspect-ratio:102/128;margin:-9.4% 0 0 -7.5%;background:url(${L}/petal_ring.webp) center/contain no-repeat;transform:rotate(var(--a)) translateY(-150%) rotate(calc(var(--a) * -1 + 20deg));transition:filter .4s,opacity .4s}
.lp-stage .pt.off{filter:grayscale(1) brightness(1.35) contrast(.55);opacity:.55}
.lp-stage .pt.fly{transition:transform .55s cubic-bezier(.5,0,.8,.4),opacity .55s;transform:rotate(var(--a)) translateY(0) scale(.4);opacity:0}
.lp-stage .fl{position:absolute;left:50%;top:50%;width:34%;transform:translate(-50%,-52%);filter:grayscale(1) brightness(1.1);transition:filter .5s}
.lp-stage.full .fl{filter:none}
.lp-stage .fl img{width:100%;height:auto;display:block}
.lp-stage.bloom .fl{animation:lp-bloom .9s ease-out}
.lp-stage .flash{position:absolute;inset:0;border-radius:50%;background:radial-gradient(circle,#fff 0%,rgba(255,230,180,.8) 25%,rgba(255,200,220,0) 60%);opacity:0;pointer-events:none}
.lp-stage.bloom .flash{animation:lp-flash .9s ease-out}
@keyframes lp-spin{to{transform:rotate(360deg)}}
@keyframes lp-bloom{0%{transform:translate(-50%,-52%) scale(.85)}45%{transform:translate(-50%,-52%) scale(1.22)}100%{transform:translate(-50%,-52%) scale(1)}}
@keyframes lp-flash{0%{opacity:0}30%{opacity:1}100%{opacity:0}}
.lp-cnt{text-align:center;font-weight:800;font-size:15px;color:#5a1a08;padding:2px 0 6px}
.lp-cnt em{font-style:normal;color:#c0306a}
.lp-rec{display:flex;align-items:center;justify-content:center;gap:12px;padding:4px 0 2px}
.lp-rec .it{position:relative;width:64px;height:64px;display:flex;align-items:center;justify-content:center}
.lp-rec .it img{max-width:100%;max-height:100%}
.lp-rec .it b{position:absolute;right:-2px;bottom:-4px;font-size:13px;color:#fff;text-shadow:0 0 2px #000,0 1px 2px #000}
.lp-rec .ar{color:#a8331c;font-size:22px;font-weight:900}
.lp-qty{display:flex;align-items:center;justify-content:center;gap:8px;padding:6px 0 8px}
#lp-ov .lp-qty .rb{width:38px;flex:none;height:38px;border-radius:50%;border:2px solid #c09050;background:linear-gradient(180deg,#fff2c6,#e8c070);color:#6a3a10;font-size:20px;font-weight:800;padding:0;line-height:1}
.lp-qty .rb:disabled{background:linear-gradient(180deg,#e8e4dc,#c8c0b4);border-color:#a8a098;color:#8a8478}
.lp-qty .n{width:70px;height:34px;border-radius:7px;border:2px solid #d9b98a;background:#fffaf0;font-size:20px;font-weight:800;color:#5a1a08;display:flex;align-items:center;justify-content:center}
.lp-qty .mx{height:38px;padding:0 12px;border-radius:999px;border:2px solid #c09050;background:linear-gradient(180deg,#fff2c6,#e8c070);color:#6a3a10;font-size:14px;font-weight:800}
.lp-qty .mx:disabled{background:linear-gradient(180deg,#e8e4dc,#c8c0b4);border-color:#a8a098;color:#8a8478}
.lp-use{display:flex;justify-content:space-between;padding:6px 12px;border-radius:7px;border:1.5px solid #e2c48e;background:#fffaf0;font-size:14px;font-weight:700;margin:0 4px 4px}
.lp-use em{font-style:normal;font-weight:800;color:#5a1a08}
.lp-use em.no{color:#c0201a}
.lp-prog{padding:10px 12px;border-radius:8px;background:linear-gradient(180deg,#4a0e0c,#2e0806);border:2px solid #c8963c;color:#fbe9c6}
.lp-prog .t{display:flex;justify-content:space-between;gap:8px;font-size:14px;font-weight:700}
.lp-prog .t em{font-style:normal;color:#ffb0c8}
.lp-prog .t em.ok{color:#8affc8}
.lp-prog i{display:block;height:9px;margin:8px 0 6px;border-radius:999px;background:#1a0404;overflow:hidden;border:1px solid #6a3a20}
.lp-prog i>i{margin:0;height:100%;border:0;border-radius:0;background:linear-gradient(90deg,#e0608a,#ffb0c8)}
.lp-prog small{font-size:12.5px;color:#e8d0b0}
.lp-src{display:flex;flex-direction:column;gap:6px;padding:2px 8px 4px}
.lp-src div{display:flex;align-items:center;gap:8px;padding:5px 8px;border-radius:7px;border:1.5px solid #ecd6a8;background:#fffaf0;font-size:14px}
.lp-src .lv{flex:none;min-width:52px;padding:1px 6px;border-radius:5px;background:#3a0a08;color:#ffdca8;font-size:12px;font-weight:800;text-align:center}
.lp-src .nm{flex:1;min-width:0}
.lp-src .rw{flex:none;font-weight:800;color:#b8306a;font-size:13.5px}
.lp-foot{display:flex;align-items:flex-end;gap:12px;padding-top:4px}
.lp-note{flex:1;min-width:0;font-size:12.5px;color:#6a4a2a;line-height:1.45}
.lp-go{flex:none;height:64px;min-width:250px;border-style:solid;border-width:0 42px;border-image:url(${U}/ui_btn.png) 0 165 0 160 fill stretch;background:none;color:#5a1a04;font-weight:800;font-size:20px;text-shadow:0 1px 0 #ffe9a0;padding:0}
.lp-go:disabled{border-image-source:url(${U}/ui_btn_off.png);color:#303030;text-shadow:0 1px 0 #ddd}
.lp-sx{display:flex;align-items:center;gap:14px;padding:4px 8px 6px;flex-wrap:wrap}
.lp-sx .lp-rec{flex:none;padding:0}
.lp-sx .lp-rec .it{width:54px;height:54px}
.lp-sx .w{flex:1;min-width:180px}
.lp-sx .t{display:flex;justify-content:space-between;gap:8px;font-size:14px;font-weight:700;color:#5a1a08}
.lp-sx .t em{font-style:normal;font-weight:800;color:#c0306a}
.lp-sx .bar{display:block;height:9px;margin:6px 0 4px;border-radius:999px;background:#ead7b4;overflow:hidden;border:1px solid #c8a070}
.lp-sx .bar>i{display:block;height:100%;background:linear-gradient(90deg,#e0608a,#ffb0c8)}
.lp-sx small{font-size:12.5px;color:#6a4a2a}
#lp-ov .lp-sx .ex{flex:none;height:42px;padding:0 18px;border-radius:999px;border:2px solid #b07a20;background:linear-gradient(180deg,#ffe6a0,#e0a840);color:#4a1a04;font-weight:800;font-size:15px}
#lp-ov .lp-sx .ex:disabled{background:linear-gradient(180deg,#e8e4dc,#c8c0b4);border-color:#a8a098;color:#8a8478}
.lp-mod{position:absolute;inset:0;z-index:5;display:flex;align-items:center;justify-content:center;background:rgba(10,3,3,.6)}
.lp-mod[hidden]{display:none}
.lp-card{width:min(400px,calc(100% - 24px));padding:18px;border-radius:14px;border:2px solid #f0b060;background:radial-gradient(circle at 50% 0,#6a1410,#3a0806);color:#fbe9c6;text-align:center;box-shadow:0 10px 30px rgba(0,0,0,.6)}
.lp-card h4{margin:0 0 10px;font-size:20px;color:#ffe0a0}
.lp-card p{margin:0 0 14px;font-size:14px;line-height:1.55}
.lp-card p b{color:#fff}
.lp-card .ic{position:relative;width:120px;height:120px;margin:0 auto 8px;border-radius:50%;background:radial-gradient(circle,rgba(255,170,200,.45),rgba(255,170,200,0) 70%);display:flex;align-items:center;justify-content:center}
.lp-card .ic img{width:80px;height:auto}
.lp-card .ic b{position:absolute;right:14px;bottom:14px;font-size:14px;color:#fff;text-shadow:0 1px 2px #000}
.lp-card .bt{display:flex;gap:10px;justify-content:center}
.lp-card button{min-width:120px;height:40px;border-radius:999px;border:2px solid #b07a20;background:linear-gradient(180deg,#ffe6a0,#e0a840);color:#4a1a04;font-weight:800;font-size:15px;padding:0 14px}
.lp-card button.no{background:linear-gradient(180deg,#e8dcc8,#b8a888);border-color:#8a7a5a}
@media (max-width:699px) and (orientation:portrait),(max-width:699px) and (min-height:521px){
  .lp-box{width:calc(100% - 24px);max-height:calc(var(--game-vh,100vh) - 64px)}
  .lp-win{border-width:22px;padding:14px 2px 4px}
  .lp-win::after{inset:-22px;border-width:22px}
  .lp-plq{top:-40px;width:200px;height:44px;font-size:16px}
  .lp-x{top:-38px;right:-16px;width:38px;height:38px}
  .lp-npc{flex-wrap:wrap}
  .lp-chips{width:100%}
  .lp-grid{grid-template-columns:1fr}
  .lp-pn{border-width:36px 22px 18px}
  .lp-pn>.hd{top:-32px;height:27px;padding:0 16px;font-size:14px}
  .lp-src div{flex-wrap:wrap}
  .lp-src .rw{width:100%;text-align:right}
  .lp-foot{flex-direction:column;align-items:stretch}
  .lp-go{min-width:0;height:56px;font-size:18px}
}
@media (max-height:520px){.lp-box{max-height:calc(var(--game-vh,100vh) - 56px)}.lp-win{border-width:22px}.lp-win::after{inset:-22px;border-width:22px}.lp-plq{top:-38px;height:44px}.lp-x{top:-36px;width:38px;height:38px}.lp-stage{max-width:220px}}
@media (prefers-reduced-motion:reduce){.lp-stage .ring{animation:none}}
`;

export interface LotusState { petals: number; lotus: number; rb: number; shards: number }
export interface LotusCraftApi { open(s: LotusState): void; result(m: LotusState & { ok: boolean; n?: number; err?: string; op?: "ex" }): void; close(): void; isOpen(): boolean }

export function mountLotusCraft(deps: { send(m: ClientMsg): void; toast(text: string): void }): LotusCraftApi {
  if (!document.getElementById("lp-css")) { const st = document.createElement("style"); st.id = "lp-css"; st.textContent = CSS; document.head.appendChild(st); }
  document.getElementById("lp-ov")?.remove();
  const ov = document.createElement("div");
  ov.id = "lp-ov"; ov.hidden = true; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "รวมกลีบบัวทิพย์");
  document.body.appendChild(ov);
  let st: LotusState = { petals: 0, lotus: 0, rb: 0, shards: 0 }, qty = 1, busy = false, anim = false;
  const maxN = () => Math.max(0, Math.min(LOTUS_CRAFT_MAX, Math.floor(st.petals / PETALS_PER_LOTUS)));
  /** กลีบที่แลกจากเศษได้ตอนนี้ (แลกทีเดียวทั้งหมด) */
  const shardN = () => Math.max(0, Math.min(SHARD_EX_MAX, Math.floor(st.shards / SHARDS_PER_PETAL)));
  const pick = (m: LotusState): LotusState => ({ petals: m.petals, lotus: m.lotus, rb: m.rb, shards: m.shards ?? 0 });

  /** แผงแลกเศษกลีบ: เศษ 100 → กลีบ 1 · หลอดไปกลีบถัดไป · ปุ่มแลกทั้งหมด */
  function shardHtml(): string {
    const sh = st.shards, n = shardN(), rest = sh % SHARDS_PER_PETAL;
    const pct = n > 0 ? 100 : Math.round((rest / SHARDS_PER_PETAL) * 100);
    const t = n > 0 ? `แลกได้ <em>${num(n)}</em> กลีบ` : `ขาดอีก <em>${num(SHARDS_PER_PETAL - rest)}</em> ชิ้น`;
    return `<div class="lp-pn"><div class="hd"><span>แลกเศษกลีบบัวทิพย์</span><small>ได้ 1 ชิ้นทุกรอบที่ชนะ</small></div>
      <div class="lp-sx"><div class="lp-rec"><span class="it"><img src="${SHARD_IMG}" alt=""><b>${SHARDS_PER_PETAL}</b></span><span class="ar">➜</span><span class="it"><img src="${L}/item_petal.webp" alt=""><b>1</b></span></div>
        <div class="w"><div class="t"><span>มีเศษ ${num(sh)} ชิ้น</span><span>${t}</span></div><span class="bar"><i style="width:${pct}%"></i></span><small>ชนะสระอโนดาตระดับไหนก็ได้ 1 ชิ้นต่อรอบ · เศษผูกตัวละคร กลีบที่แลกได้ลงตลาดได้</small></div>
        <button class="ex" data-a="sx" ${n > 0 && !busy && !anim ? "" : "disabled"}>${n > 0 ? `แลกเป็นกลีบ ×${num(n)}` : "เศษยังไม่ครบ"}</button></div></div>`;
  }

  function stageHtml(lit: number): string {
    const pts = Array.from({ length: RING }, (_, i) => `<span class="pt${i < lit ? "" : " off"}" data-i="${i}" style="--a:${i * 36}deg"></span>`).join("");
    return `<div class="lp-stage${st.petals >= PETALS_PER_LOTUS ? " full" : ""}" style="--g:${(0.15 + 0.07 * lit).toFixed(2)}"><div class="glow"></div><div class="orbit"></div><div class="ring">${pts}</div><div class="fl"><img src="${L}/item_lotus.webp" alt=""></div><div class="flash"></div></div>`;
  }

  function render() {
    const have = st.petals, mx = maxN();
    qty = Math.max(1, Math.min(qty, Math.max(1, mx)));
    const need = qty * PETALS_PER_LOTUS, enough = have >= need;
    const lit = Math.min(RING, have);
    const cnt = have >= PETALS_PER_LOTUS ? `กลีบครบแล้ว <em>${num(have)}</em> กลีบ · ร้อยได้ ${num(mx)} ดอก` : `มีกลีบ <em>${have}</em> / ${PETALS_PER_LOTUS} · ขาดอีก ${PETALS_PER_LOTUS - have} กลีบ`;
    const rbN = st.rb + 1, lotusNeed = LOTUS_PER_REBIRTH[st.rb] ?? 0;
    const prog = st.rb >= REBIRTH_MAX
      ? `<div class="lp-prog"><div class="t"><span>จุติครบ ${REBIRTH_MAX} ครั้งแล้ว</span><em class="ok">ไม่ต้องใช้ดอกบัวแล้ว</em></div></div>`
      : (() => {
          const short = Math.max(0, lotusNeed - st.lotus), petalShort = Math.max(0, short * PETALS_PER_LOTUS - have);
          const pct = Math.min(100, Math.round((st.lotus / Math.max(1, lotusNeed)) * 100));
          return `<div class="lp-prog"><div class="t"><span>จุติครั้งที่ ${rbN} ใช้ดอกบัวจุติ</span><em class="${short ? "" : "ok"}">${num(st.lotus)} / ${lotusNeed} ดอก</em></div><i><i style="width:${pct}%"></i></i><small>${!short ? "ดอกบัวพอสำหรับจุติครั้งนี้แล้ว" : petalShort ? `ต้องใช้กลีบอีก ${num(petalShort)} กลีบ` : "กลีบพอแล้ว ร้อยเป็นดอกได้เลย"}</small></div>`;
        })();
    const src = PETAL_SOURCES.map((s) => `<div><span class="lv">Lv.${s.lv}</span><span class="nm">สระอโนดาต ระดับ${s.mode}</span><span class="rw">${s.text}</span></div>`).join("")
      + `<div><span class="lv">ทุกระดับ</span><span class="nm">เศษกลีบบัวทิพย์ ${SHARDS_PER_PETAL} ชิ้น แลกกลีบ 1 กลีบ</span><span class="rw">เศษ 1 ชิ้นทุกรอบที่ชนะ</span></div>`
      + `<div><span class="lv">ตลาด</span><span class="nm">ซื้อกลีบจากผู้เล่นอื่น</span><span class="rw">ลงตลาดได้</span></div>`;
    ov.innerHTML = `<div class="lp-box"><div class="lp-win"><div class="lp-plq">รวมกลีบบัวทิพย์</div><button class="lp-x" data-a="x" aria-label="ปิด"></button>
      <div class="lp-scroll">
        <div class="lp-npc"><span class="av"><img src="${L}/item_lotus.webp" alt=""></span><div class="say"><b>ยายทิพย์:</b> กลีบบัวที่ร่วงจากสระอโนดาต เอามาให้ยายสิบกลีบ ยายจะร้อยรวมเป็นดอกบัวจุติให้เจ้า</div>
          <div class="lp-chips"><span class="lp-chip" title="กลีบบัวทิพย์"><img src="${L}/item_petal.webp" alt="">${num(have)}</span><span class="lp-chip" title="ดอกบัวจุติ"><img src="${L}/item_lotus.webp" alt="">${num(st.lotus)}</span><span class="lp-chip" title="เศษกลีบบัวทิพย์"><img src="${SHARD_IMG}" alt="">${num(st.shards)}</span></div></div>
        <div class="lp-grid">
          <div class="lp-pn"><div class="hd"><span>ดอกบัวจุติ</span><small>ครบ ${PETALS_PER_LOTUS} กลีบ = 1 ดอก</small></div>${stageHtml(lit)}<div class="lp-cnt">${cnt}</div></div>
          <div class="lp-col">
            <div class="lp-pn"><div class="hd"><span>ร้อยกลีบเป็นดอก</span></div>
              <div class="lp-rec"><span class="it"><img src="${L}/item_petal.webp" alt=""><b>${PETALS_PER_LOTUS}</b></span><span class="ar">➜</span><span class="it"><img src="${L}/item_lotus.webp" alt=""><b>1</b></span></div>
              <div class="lp-qty"><button class="rb" data-a="dec" ${qty <= 1 ? "disabled" : ""} aria-label="ลด">−</button><span class="n">${qty}</span><button class="rb" data-a="inc" ${qty >= mx ? "disabled" : ""} aria-label="เพิ่ม">+</button><button class="mx" data-a="max" ${mx <= 1 ? "disabled" : ""}>สูงสุด</button></div>
              <div class="lp-use"><span>ใช้กลีบบัวทิพย์</span><em class="${enough ? "" : "no"}">${num(need)} / มี ${num(have)}</em></div></div>
            ${prog}
          </div>
        </div>
        ${shardHtml()}
        <div class="lp-pn"><div class="hd"><span>หากลีบบัวทิพย์ได้ที่</span><small>ต่อการเคลียร์ 1 รอบ</small></div><div class="lp-src">${src}</div></div>
        <div class="lp-foot"><div class="lp-note">สระอโนดาตเข้าได้ไม่จำกัดรอบ · ดอกบัวจุติผูกตัวละคร ซื้อขายไม่ได้ · กลีบลงตลาดได้</div>
          <button class="lp-go" data-a="go" ${enough && !busy && !anim ? "" : "disabled"}>${enough ? `ร้อยเป็นดอก${qty > 1 ? ` ×${qty}` : ""}` : `ขาดอีก ${num(need - have)} กลีบ`}</button></div>
      </div>
      <div class="lp-mod" hidden></div></div></div>`;
  }

  const modal = (html: string) => { const m = ov.querySelector<HTMLElement>(".lp-mod"); if (!m) return; m.innerHTML = html; m.hidden = !html; };

  function confirmCraft() {
    const need = qty * PETALS_PER_LOTUS;
    modal(`<div class="lp-card"><h4>ร้อยกลีบเป็นดอก</h4><div class="ic"><img src="${L}/item_lotus.webp" alt=""><b>×${qty}</b></div>
      <p>ใช้กลีบบัวทิพย์ <b>${num(need)} กลีบ</b> ร้อยเป็น <b>ดอกบัวจุติ ${qty} ดอก</b><br>ดอกบัวจุติผูกตัวละคร ซื้อขายไม่ได้ และแยกกลับเป็นกลีบไม่ได้</p>
      <div class="bt"><button class="no" data-a="no">ยกเลิก</button><button data-a="yes">ร้อยเลย</button></div></div>`);
  }

  /** กลีบที่สว่างบินเข้าหาดอกทีละกลีบ → ดอกบาน + แสงวาบ → หน้าต่างสำเร็จ */
  function playCraft(after: () => void) {
    const stage = ov.querySelector<HTMLElement>(".lp-stage");
    const lit = stage ? Array.from(stage.querySelectorAll<HTMLElement>(".pt:not(.off)")) : [];
    if (!stage || !lit.length || matchMedia("(prefers-reduced-motion: reduce)").matches) { after(); return; }
    anim = true;
    const step = Math.max(60, Math.min(140, 1100 / lit.length));
    lit.forEach((el, i) => setTimeout(() => el.classList.add("fly"), i * step));
    setTimeout(() => { stage.classList.add("full", "bloom"); }, lit.length * step + 420);
    setTimeout(() => { anim = false; after(); }, lit.length * step + 1250);
  }

  function confirmShard() {
    const n = shardN();
    modal(`<div class="lp-card"><h4>แลกเศษกลีบ</h4><div class="ic"><img src="${L}/item_petal.webp" alt=""><b>×${num(n)}</b></div>
      <p>ใช้เศษกลีบบัวทิพย์ <b>${num(n * SHARDS_PER_PETAL)} ชิ้น</b> แลกเป็น <b>กลีบบัวทิพย์ ${num(n)} กลีบ</b><br>แยกกลับเป็นเศษไม่ได้</p>
      <div class="bt"><button class="no" data-a="no">ยกเลิก</button><button data-a="sxyes">แลกเลย</button></div></div>`);
  }

  function done(n: number) {
    render();
    modal(`<div class="lp-card"><h4>ร้อยสำเร็จ!</h4><div class="ic"><img src="${L}/item_lotus.webp" alt=""><b>×${n}</b></div>
      <p>ได้รับ <b>ดอกบัวจุติ ${n} ดอก</b><br>ตอนนี้มีทั้งหมด ${num(st.lotus)} ดอก</p><div class="bt"><button data-a="ok">เก็บเข้ากระเป๋า</button></div></div>`);
  }

  ov.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    if (t === ov) { if (!busy && !anim) close(); return; }
    const a = t.closest<HTMLElement>("[data-a]")?.dataset.a;
    if (!a) return;
    if (a === "x") { if (!anim) close(); return; }
    if (a === "dec") { qty = Math.max(1, qty - 1); render(); return; }
    if (a === "inc") { qty = Math.min(maxN(), qty + 1); render(); return; }
    if (a === "max") { qty = Math.max(1, maxN()); render(); return; }
    if (a === "go") { if (!busy && !anim && st.petals >= qty * PETALS_PER_LOTUS) confirmCraft(); return; }
    if (a === "no" || a === "ok") { modal(""); render(); return; }
    if (a === "yes") { busy = true; modal(""); deps.send({ t: "lotus_craft", n: qty }); return; }
    if (a === "sx") { if (!busy && !anim && shardN() > 0) confirmShard(); return; }
    if (a === "sxyes") { const n = shardN(); if (n <= 0) { modal(""); return; } busy = true; modal(""); render(); deps.send({ t: "petal_shard_ex", n }); return; }
  });

  function open(s: LotusState) { st = pick(s); qty = 1; busy = false; anim = false; render(); ov.hidden = false; }
  function close() { ov.hidden = true; modal(""); busy = false; }
  return {
    open,
    result(m) {
      busy = false;
      if (!m.ok) { st = pick(m); deps.toast(m.err ?? (m.op === "ex" ? "แลกเศษกลีบไม่สำเร็จ" : "ร้อยกลีบไม่สำเร็จ")); if (!ov.hidden) render(); return; }
      const n = m.n ?? 1;
      if (ov.hidden) { st = pick(m); return; }
      if (m.op === "ex") {   // แลกเศษ: ไม่เล่นท่ากลีบบินเข้าดอก (กลีบเพิ่ม ไม่ได้ร้อย)
        st = pick(m); render();
        modal(`<div class="lp-card"><h4>แลกสำเร็จ!</h4><div class="ic"><img src="${L}/item_petal.webp" alt=""><b>×${num(n)}</b></div>
          <p>ได้รับ <b>กลีบบัวทิพย์ ${num(n)} กลีบ</b><br>ตอนนี้มีกลีบทั้งหมด ${num(st.petals)} กลีบ</p><div class="bt"><button data-a="ok">เก็บเข้ากระเป๋า</button></div></div>`);
        return;
      }
      playCraft(() => { st = pick(m); qty = 1; done(n); });
    },
    close,
    isOpen: () => !ov.hidden,
  };
}
