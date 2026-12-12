// หน้าต่างแลกเกล็ดเพชร (พรานเฒ่าเกล็ดเพชร ล็อบบี้ดันเจี้ยน · แพ็ก dungeon_chalawan (1) _preview/exchange_*.png) — คลาสขึ้นต้น sx- ขอบเขตใน #sx-ov
// กรอบ/ป้ายหัว/ปุ่มปิด/ปุ่มใหญ่ ใช้ชุดเดียวกับหน้าเลือกดันเจี้ยน (/ui/dungeon2/ui) · ฟอนต์ Sarabun
// ที่นี่แค่แสดงผลและส่งความตั้งใจ (scale_ex) · server ตรวจเกล็ด/ระยะ/กระเป๋า สุ่มค่าเอง แล้วส่ง scale_ex_res กลับ
import { CHALAWAN_BY_ITEM, CHALAWAN_EXCHANGE_COLOR, CHALAWAN_EXCHANGE_SCALES, CHALAWAN_PIECES, CHALAWAN_SCALE_RANGE, CHALAWAN_SET_LINES, chalawanItemId, chalawanRowCap, chalawanRowTop, type ChalawanPiece } from "../../../shared/chalawanGear";
import { LINE_LABEL, type GearRoll } from "../../../shared/gearRoll";
import type { ClientMsg } from "../../../shared/protocol";

const U = "/ui/dungeon2/ui", IT = "/ui/dungeon2/items/chalawan";
const PIECE_NAME: Record<ChalawanPiece, string> = { helm: "หัวบน", armor: "เสื้อ", boots: "รองเท้า" };
const num = (n: number) => n.toLocaleString("en-US");
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const ABIL_LABEL = (e: string) => (e === "ตีมอนธาตุน้ำ" ? "ตีมอนและบอสธาตุน้ำแรงขึ้น" : e);

const CSS = `
#sx-ov{position:fixed;inset:0;z-index:62;display:flex;align-items:center;justify-content:center;background:rgba(12,5,6,.62);font-family:Sarabun,"Noto Sans Thai",sans-serif;color:#4a2410;-webkit-tap-highlight-color:transparent}
#sx-ov[hidden]{display:none}
#sx-ov *,#sx-ov *::before,#sx-ov *::after{box-sizing:border-box}
#sx-ov button{font-family:inherit;cursor:pointer;margin:0}
#sx-ov button:disabled{cursor:not-allowed}
.sx-box{position:relative;width:min(760px,calc(100% - 80px));max-height:calc(var(--game-vh,100vh) - 70px);display:flex}
.sx-win{position:relative;isolation:isolate;flex:1;min-height:0;border:30px solid transparent;padding:10px 8px 6px;display:flex;flex-direction:column;gap:10px}
.sx-win::before{content:"";position:absolute;inset:-14px;z-index:-1;background:url(${U}/kranok_cream_tile.jpg) 0 0/256px repeat}
.sx-win::after{content:"";position:absolute;inset:-30px;z-index:1;pointer-events:none;border:30px solid transparent;border-image:url(${U}/frame_9slice.png) 150 stretch}
.sx-plq{position:absolute;z-index:2;top:-46px;left:50%;width:270px;height:56px;transform:translateX(-50%);background:url(${U}/title_plaque.png) center/100% 100% no-repeat;display:flex;align-items:center;justify-content:center;color:#fff1c9;font-weight:700;font-size:19px;text-shadow:0 2px 2px #4b0b04;pointer-events:none}
.sx-x{position:absolute;z-index:3;top:-46px;right:-50px;width:46px;height:46px;border:0;padding:0;background:url(${U}/btn_close.png) center/contain no-repeat}
.sx-x:hover{filter:brightness(1.12)}
.sx-scroll{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:10px;padding:2px}
.sx-npc{display:flex;align-items:center;gap:12px;padding:8px 12px;border-radius:8px;background:linear-gradient(180deg,#5a1210,#3a0a08);border:2px solid #c8963c;color:#fbe9c6;font-size:14px;line-height:1.4}
.sx-npc .av{flex:none;width:50px;height:50px;border-radius:50%;background:#1d3a32 center/80% no-repeat;border:2px solid #d8b060;box-shadow:0 0 0 2px #3a0a08}
.sx-npc b{color:#ffd88a}
.sx-npc .say{flex:1;min-width:0}
.sx-have{flex:none;display:flex;align-items:center;gap:6px;padding:4px 14px 4px 8px;border-radius:999px;border:1.5px solid #d8b060;background:rgba(0,0,0,.25);font-weight:800;font-size:17px;color:#fff3d6}
.sx-have img{width:24px;height:24px}
.sx-main{display:flex;gap:12px;min-height:0}
.sx-list{flex:none;width:210px;display:flex;flex-direction:column;gap:10px}
.sx-pc{display:flex;align-items:center;gap:10px;padding:8px;border-radius:9px;border:2px solid #d9b98a;background:#fff8e8;box-shadow:0 2px 0 #b8925a;text-align:left;color:#4a2410}
.sx-pc[aria-pressed=true]{background:linear-gradient(180deg,#fff2c6,#f2d78e);border-color:#a8331c}
.sx-pc .ic{flex:none;width:52px;height:52px;border-radius:8px;background:linear-gradient(180deg,#e0402a,#8a1a10);border:2px solid #ff8a6a;display:flex;align-items:center;justify-content:center;box-shadow:0 0 8px rgba(255,80,60,.55)}
.sx-pc .ic img{width:46px;height:46px}
.sx-pc b{display:block;font-size:15px}.sx-pc small{font-size:12px;color:#7a5a3a}
.sx-det{flex:1;min-width:0;border-radius:10px;border:2px solid #c8963c;background:#fbf0d8;overflow:hidden;display:flex;flex-direction:column}
.sx-dh{display:flex;justify-content:space-between;align-items:center;padding:6px 14px;background:linear-gradient(180deg,#b81e14,#7a0e08);color:#fff1c9;font-weight:700;font-size:14px}
.sx-dh small{font-size:12px;font-weight:600;color:#ffd9a0}
.sx-db{padding:12px 14px;display:flex;flex-direction:column;gap:10px}
.sx-top{display:flex;gap:12px;align-items:flex-start}
.sx-top .ic{flex:none;width:84px;height:84px;border-radius:10px;background:linear-gradient(180deg,#e0402a,#8a1a10);border:2px solid #ff8a6a;display:flex;align-items:center;justify-content:center;box-shadow:0 0 12px rgba(255,80,60,.6)}
.sx-top .ic img{width:76px;height:76px}
.sx-top h3{margin:0 0 6px;font-size:19px;color:#5a1a08}
.sx-tags{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.sx-tags .ex{position:relative;height:26px;aspect-ratio:3.25;background:url(/ui/dungeon2/ui/exclusive/exclusive_red.webp) center/100% 100% no-repeat}
.sx-tags .ex b{position:absolute;left:12%;right:12%;top:34%;bottom:9%;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:9.5px;letter-spacing:.09em;color:#ffe9b8;text-shadow:0 1px 0 #2a0c02,0 0 3px #1a0602}
.sx-tags .tg{padding:2px 8px;border-radius:5px;background:#3a0a08;color:#ffdca8;font-size:12px;font-weight:700;border:1px solid #8a3a18}
.sx-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.sx-stats div{padding:6px 10px;border-radius:7px;border:1.5px solid #e2c48e;background:#fffaf0}
.sx-stats small{display:block;font-size:12px;color:#7a5030;font-weight:700}
.sx-stats b{font-size:17px;color:#5a1a08}
.sx-h{font-size:13px;font-weight:800;color:#8a2a10}
.sx-h::before{content:"✦ ";color:#c8963c}
.sx-rows{display:flex;flex-direction:column;gap:4px}
.sx-rows div{display:flex;justify-content:space-between;padding:4px 10px;border-radius:6px;background:#fff6e2;font-size:13.5px}
.sx-rows em{font-style:normal;font-weight:800;color:#2a7a2a}
.sx-rows em.r{color:#2a5ab0}
.sx-rows .off{color:#8a7a6a}
.sx-bar{display:flex;align-items:center;gap:10px;padding:8px 12px;border-radius:8px;background:linear-gradient(180deg,#4a0e0c,#2e0806);border:2px solid #c8963c;color:#fbe9c6}
.sx-bar img{width:30px;height:30px;flex:none}
.sx-bar .w{flex:1;min-width:0}
.sx-bar .t{display:flex;justify-content:space-between;font-size:14px;font-weight:700}
.sx-bar .t span:last-child{color:#ffb4a0}
.sx-bar .t span.ok{color:#8affc8}
.sx-bar i{display:block;height:9px;margin-top:5px;border-radius:999px;background:#1a0404;overflow:hidden;border:1px solid #6a3a20}
.sx-bar i>i{margin:0;height:100%;border:0;border-radius:0;background:linear-gradient(90deg,#36b8a0,#8affe0)}
.sx-foot{display:flex;align-items:center;gap:12px}
.sx-note{flex:1;min-width:0;font-size:12.5px;color:#6a4a2a;line-height:1.45}
.sx-go{flex:none;height:64px;min-width:250px;border-style:solid;border-width:0 42px;border-image:url(${U}/ui_btn.png) 0 165 0 160 fill stretch;background:none;color:#5a1a04;font-weight:800;font-size:20px;text-shadow:0 1px 0 #ffe9a0;padding:0}
.sx-go:disabled{border-image-source:url(${U}/ui_btn_off.png);color:#303030;text-shadow:0 1px 0 #ddd}
.sx-mod{position:absolute;inset:0;z-index:5;display:flex;align-items:center;justify-content:center;background:rgba(10,3,3,.55)}
.sx-mod[hidden]{display:none}
.sx-card{width:min(380px,calc(100% - 24px));padding:18px;border-radius:14px;border:2px solid #f0b060;background:radial-gradient(circle at 50% 0,#6a1410,#3a0806);color:#fbe9c6;text-align:center;box-shadow:0 10px 30px rgba(0,0,0,.6)}
.sx-card h4{margin:0 0 10px;font-size:19px;color:#ffe0a0}
.sx-card p{margin:0 0 14px;font-size:14px;line-height:1.5}
.sx-card .ic{width:88px;height:88px;margin:0 auto 8px;border-radius:10px;background:linear-gradient(180deg,#e0402a,#8a1a10);border:2px solid #ff8a6a;display:flex;align-items:center;justify-content:center;box-shadow:0 0 16px rgba(255,90,60,.7)}
.sx-card .ic img{width:80px;height:80px}
.sx-card .nm{font-weight:800;margin-bottom:8px}
.sx-card .rr{display:flex;flex-direction:column;gap:4px;margin-bottom:14px}
.sx-card .rr div{display:flex;justify-content:space-between;padding:3px 10px;border-radius:6px;background:rgba(0,0,0,.25);font-size:14px}
.sx-card .rr div.top{background:linear-gradient(90deg,rgba(255,200,80,.35),rgba(255,230,140,.15));box-shadow:0 0 8px rgba(255,200,80,.6);color:#fff2c0}
.sx-card .rr em{font-style:normal;font-weight:800;color:#9affc0}.sx-card .rr small{color:#c8b090}
.sx-card .bt{display:flex;gap:10px;justify-content:center}
.sx-card button{min-width:120px;height:40px;border-radius:999px;border:2px solid #b07a20;background:linear-gradient(180deg,#ffe6a0,#e0a840);color:#4a1a04;font-weight:800;font-size:15px}
.sx-card button.no{background:linear-gradient(180deg,#e8dcc8,#b8a888);border-color:#8a7a5a}
@media (max-width:699px) and (orientation:portrait),(max-width:699px) and (min-height:521px){
  .sx-box{width:calc(100% - 24px);max-height:calc(var(--game-vh,100vh) - 64px)}
  .sx-win{border-width:22px;padding:14px 2px 4px}
  .sx-win::after{inset:-22px;border-width:22px}
  .sx-plq{top:-40px;width:200px;height:44px;font-size:16px}
  .sx-x{top:-38px;right:-16px;width:38px;height:38px}
  .sx-npc{flex-wrap:wrap}
  .sx-main{flex-direction:column}
  .sx-list{width:auto;flex-direction:row}
  .sx-pc{flex:1;flex-direction:column;gap:4px;text-align:center;padding:6px 4px}
  .sx-pc small{display:none}
  .sx-stats{grid-template-columns:1fr}
  .sx-foot{flex-direction:column;align-items:stretch}
  .sx-go{min-width:0;height:56px;font-size:18px}
}
@media (max-height:520px){.sx-box{max-height:calc(var(--game-vh,100vh) - 56px)}.sx-win{border-width:22px}.sx-win::after{inset:-22px;border-width:22px}.sx-plq{top:-38px;height:44px}.sx-x{top:-36px;width:38px;height:38px}}
`;

export interface ScaleExchangeApi { open(have: number): void; result(m: { ok: boolean; have: number; item?: string; roll?: GearRoll; err?: string }): void; close(): void; isOpen(): boolean }

export function mountScaleExchange(deps: { send(m: ClientMsg): void; toast(text: string): void }): ScaleExchangeApi {
  if (!document.getElementById("sx-css")) { const st = document.createElement("style"); st.id = "sx-css"; st.textContent = CSS; document.head.appendChild(st); }
  document.getElementById("sx-ov")?.remove();
  const ov = document.createElement("div");
  ov.id = "sx-ov"; ov.hidden = true; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "แลกเกล็ดเพชร");
  document.body.appendChild(ov);
  let have = 0, sel: ChalawanPiece = "helm", busy = false;
  const need = CHALAWAN_EXCHANGE_SCALES;

  function render() {
    const item = chalawanItemId(sel, CHALAWAN_EXCHANGE_COLOR), d = CHALAWAN_BY_ITEM.get(item)!;
    const sc = CHALAWAN_SCALE_RANGE;
    const pct = Math.min(100, (have / need) * 100), ok = have >= need;
    const second = d.mdef ? ["MDEF ป้องกันเวท", num(d.mdef)] : ["FLEE หลบหลีก", `+${d.flee ?? 0}`];
    ov.innerHTML = `<div class="sx-box"><div class="sx-win">
      <div class="sx-plq">แลกเกล็ดเพชร</div><button type="button" class="sx-x" data-a="close" aria-label="ปิด"></button>
      <div class="sx-scroll">
        <div class="sx-npc"><span class="av" style="background-image:url(${IT}/chalawan_scale.webp)"></span><div class="say"><b>พรานเฒ่าเกล็ดเพชร:</b> เอาเกล็ดของพญาชาละวันมาให้ข้า แล้วเลือกเอาเลยว่าจะได้ชิ้นไหน</div>
          <span class="sx-have"><img src="${IT}/chalawan_scale.webp" alt="">${num(have)}</span></div>
        <div class="sx-main">
          <div class="sx-list" role="tablist">${CHALAWAN_PIECES.map((pc) => `<button type="button" class="sx-pc" data-pc="${pc}" aria-pressed="${pc === sel}"><span class="ic"><img src="${IT}/${chalawanItemId(pc, CHALAWAN_EXCHANGE_COLOR)}.webp" alt=""></span><span><b>${PIECE_NAME[pc]}</b><small>${num(need)} เกล็ด</small></span></button>`).join("")}</div>
          <div class="sx-det"><div class="sx-dh"><span>รายละเอียด</span><small>คุณภาพแดง · ออปสุ่มตอนแลก</small></div>
            <div class="sx-db">
              <div class="sx-top"><span class="ic"><img src="${IT}/${item}.webp" alt=""></span><div><h3>${esc(d.name)}</h3>
                <div class="sx-tags"><span class="ex"><b>EXCLUSIVE</b></span><span class="tg">${PIECE_NAME[sel]}</span><span class="tg">คุณภาพแดง</span><span class="tg">Lv.${d.lv}</span></div></div></div>
              <div class="sx-stats"><div><small>DEF ป้องกัน</small><b>${num(d.def[0])} ถึง ${num(d.def[1])}</b></div><div><small>${second[0]}</small><b>${second[1]}</b></div><div><small>MAX HP</small><b>+${d.hpPct}%</b></div></div>
              <div class="sx-h">ความสามารถ เกล็ดเพชรชาละวัน</div>
              <div class="sx-rows">${d.abil.map(([e, v]) => `<div><span>${esc(ABIL_LABEL(e))}</span><em>+${v}%</em></div>`).join("")}${d.lowHp ? `<div><span>HP ต่ำกว่า 30% ลดดาเมจที่ได้รับ</span><em>+${d.lowHp}%</em></div>` : ""}<div><span>ออปสุ่ม ${d.rows} แถว</span><em class="r">สุ่มตอนแลก</em></div></div>
              <div class="sx-h">โบนัสเซ็ต ชุดเกล็ดเพชรชาละวัน (ใส่สีผสมได้)</div>
              <div class="sx-rows">${CHALAWAN_SET_LINES.map((l) => `<div><span class="off">${l.need} ชิ้น</span><span>${esc(l.text)}</span></div>`).join("")}</div>
            </div></div>
        </div>
        <div class="sx-bar"><img src="${IT}/chalawan_scale.webp" alt=""><div class="w"><div class="t"><span>เกล็ดเพชรชาละวัน</span><span class="${ok ? "ok" : ""}">${num(have)} / ${num(need)}</span></div><i><i style="width:${pct}%"></i></i></div></div>
        <div class="sx-foot"><div class="sx-note">ได้เกล็ดทุกรอบที่เคลียร์ดันชาละวัน (ง่าย ${sc.easy[0]} ถึง ${sc.easy[1]}, ปกติ ${sc.normal[0]} ถึง ${sc.normal[1]}, ยาก ${sc.hard[0]} ถึง ${sc.hard[1]}, นรก ${sc.hell[0]} ถึง ${sc.hell[1]}) · ของที่แลกเป็นของ EXCLUSIVE เทรดไม่ได้</div>
          <button type="button" class="sx-go" data-a="go" ${ok && !busy ? "" : "disabled"}>${ok ? "แลก" : `ขาดอีก ${num(need - have)}`}</button></div>
      </div>
      <div class="sx-mod" hidden></div>
    </div></div>`;
  }
  const modal = (html: string) => { const m = ov.querySelector<HTMLElement>(".sx-mod")!; m.innerHTML = html; m.hidden = !html; };
  function confirmGo() {
    const item = chalawanItemId(sel, CHALAWAN_EXCHANGE_COLOR), d = CHALAWAN_BY_ITEM.get(item)!;
    modal(`<div class="sx-card"><h4>ยืนยันการแลก</h4><div class="ic"><img src="${IT}/${item}.webp" alt=""></div><p>ใช้เกล็ดเพชร <b>${num(need)}</b> ชิ้น แลก <b>${esc(d.name)}</b> (คุณภาพแดง)<br>DEF และออปชั่น ${d.rows} แถวสุ่มตอนแลก</p>
      <div class="bt"><button type="button" class="no" data-a="no">ยกเลิก</button><button type="button" data-a="yes">แลกเลย</button></div></div>`);
  }
  ov.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    if (t === ov || t.closest("[data-a=close]")) { api.close(); return; }
    const pc = t.closest<HTMLElement>("[data-pc]")?.dataset.pc as ChalawanPiece | undefined;
    if (pc && pc !== sel) { sel = pc; render(); return; }
    if (t.closest("[data-a=go]")) { if (have >= need && !busy) confirmGo(); return; }
    if (t.closest("[data-a=no]") || t.closest("[data-a=ok]")) { modal(""); return; }
    if (t.closest("[data-a=yes]")) { busy = true; modal(""); render(); deps.send({ t: "scale_ex", piece: sel }); return; }
  });
  ov.addEventListener("keydown", (e) => { e.stopPropagation(); if (e.key === "Escape") api.close(); });
  ov.addEventListener("keyup", (e) => e.stopPropagation());

  const api: ScaleExchangeApi = {
    open(h) { have = Math.max(0, Math.floor(h) || 0); busy = false; ov.hidden = false; render(); },
    result(m) {
      have = m.have; busy = false;
      if (ov.hidden) return;
      render();
      if (!m.ok || !m.item || !m.roll) { if (m.err) deps.toast(m.err); return; }
      const d = CHALAWAN_BY_ITEM.get(m.item);
      if (!d) return;
      const rows = m.roll.x.map((l) => `<div class="${chalawanRowTop(d.color, l) ? "top" : ""}"><span>${LINE_LABEL[l.k] ?? l.k}</span><span><em>+${l.v}</em> <small>/ ${chalawanRowCap(d.color, l.k)}</small></span></div>`).join("");
      modal(`<div class="sx-card"><h4>แลกสำเร็จ!</h4><div class="ic"><img src="${IT}/${m.item}.webp" alt=""></div><div class="nm">${esc(d.name)} · DEF ${num(m.roll.pa?.mv ?? d.def[1])}</div><div class="rr">${rows}</div>
        <div class="bt"><button type="button" data-a="ok">เก็บเข้ากระเป๋า</button></div></div>`);
    },
    close() { ov.hidden = true; },
    isOpen: () => !ov.hidden,
  };
  document.addEventListener("net-lost", () => api.close());   // วาป/หลุดการเชื่อมต่อ: ปิดหน้าต่าง (ต้องอยู่ใกล้พรานเฒ่า) (ตรวจบั๊ก 2026-11-15)
  return api;
}
