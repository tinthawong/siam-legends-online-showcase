// หน้าแลกแคนดี้เป็นแต้ม (ยักษ์แจกขนม · อีเวนต์ฮาโลวีน) ตามแพ็กผู้ใช้ siam_halloween_pack (html/exchange.html · src/ex.html + ex.js)
// CSS/ภาพ: tools/import_hw_exchange_ui.py → hwExchange.css (#hwx + คำนำหน้า hx-) · ตัวเลขจริงจากเกม: จำนวนแคนดี้ในกระเป๋า + แต้มจาก server (hw_state)
// server ตรวจจำนวนจริงอีกครั้งตอนแลก (MapRoom.hwExchange) · ที่นี่แค่เลือกจำนวน
import "./hwExchange.css";
import type { ClientMsg, ServerMsg } from "../../../shared/protocol";
import { CANDIES, HW_ERROR_TH, type HwExchangeErr } from "../../../shared/halloween";

type HwMsg = Extract<ServerMsg, { t: "hw_state" | "hw_result" }>;
const U = "/ui/halloween/";
const SAY = ["เอาแคนดี้ที่ล่าได้มาให้ข้า แล้วข้าจะแปลงเป็นแต้มให้!", "ฮึๆ แคนดี้เยอะขนาดนี้ ข้าชอบ!", "ไปล่ามอนเพิ่มอีกนะ ข้าหิว!", "ตอนนี้หมดเวลาแลกแคนดี้แล้ว ไว้ปีหน้านะ!", "วันนี้แลกครบแล้ว พรุ่งนี้มาใหม่นะ!"];
const fmt = (n: number) => n.toLocaleString("en-US");
const HTML = `<div class="hx-win"><div class="hx-modal"><div class="hx-mi">
 <div class="hx-hd2"><div class="hx-ttl">ยักษ์แจกขนม<small>แลกแคนดี้เป็นแต้ม</small></div><div class="hx-pls"><div class="hx-pill" title="แต้มแคนดี้"><img src="${U}ex/candy_ic.png" alt=""><b id="hx-pp">0</b></div></div><button type="button" class="hx-xb" aria-label="ปิด"></button></div>
 <div class="hx-bd">
  <div class="hx-g2 hx-xg">
   <div class="hx-card hx-xn"><div class="hx-xst" id="hx-xst"><img id="hx-xg" alt=""><div class="hx-xsh"></div></div>
    <div class="hx-xsp" id="hx-xsp"></div></div>
   <div class="hx-card hx-xlc"><h3>แคนดี้ในกระเป๋า</h3><div id="hx-xl" class="hx-xl"></div></div>
   <div class="hx-card hx-xsum"><div class="hx-xr"><span>แลกได้วันนี้อีก</span><b id="hx-xq">0 แต้ม</b></div><div class="hx-xr"><span>เลือกแลก</span><b id="hx-xc">0 ชิ้น</b></div><div class="hx-xr hx-big"><span>ได้รับแต้ม</span><b><img src="${U}ex/candy_ic.png" alt=""><em id="hx-xp">+0</em></b></div>
    <div class="hx-xb2"><button type="button" class="hx-btn" id="hx-xa">เลือกทั้งหมด</button><button type="button" class="hx-btn hx-gd" id="hx-xe" disabled>แลกแต้ม</button></div></div>
  </div>
 </div>
</div></div></div>
<div class="hx-toast" id="hx-ts"></div>`;

export interface HwExchangeDeps { send: (m: ClientMsg) => void; count: (item: string) => number }
export interface HwExchange { onMsg: (m: HwMsg) => void; close: () => void }

export function mountHwExchange(d: HwExchangeDeps): HwExchange {
  if (!document.getElementById("dg-font")) { const l = document.createElement("link"); l.id = "dg-font"; l.rel = "stylesheet"; l.href = "https://fonts.googleapis.com/css2?family=Pridi:wght@500;600;700&family=Sarabun:wght@400;500;600;700;800&display=swap"; document.head.appendChild(l); }
  const root = document.createElement("div");
  root.id = "hwx"; root.hidden = true; root.innerHTML = HTML;
  document.body.appendChild(root);
  const $ = <T extends HTMLElement = HTMLElement>(id: string) => root.querySelector<T>(`#hx-${id}`)!;
  let pts = 0, left = Infinity, cap = 0, canTrade = true, busy = false, anim = 0, frame = 0;
  const sel = CANDIES.map(() => 0);
  const have = () => CANDIES.map((c) => d.count(c.item));
  const picked = (skip = -1) => sel.reduce((a, q, i) => a + (i === skip ? 0 : q * CANDIES[i].pts), 0);
  /** จำนวนสูงสุดที่เลือกได้ของระดับ i (ไม่เกินที่มี และไม่เกินโควตาแลกวันนี้) */
  const most = (i: number, h: number[]) => Math.max(0, Math.min(h[i], Math.floor((left - picked(i)) / CANDIES[i].pts)));
  const say = (i: number) => { $("xsp").textContent = SAY[i]; };
  const toast = (m: string) => { const t = $("ts"); t.textContent = m; t.classList.add("hx-on"); window.clearTimeout(Number(t.dataset.h)); t.dataset.h = String(window.setTimeout(() => t.classList.remove("hx-on"), 1800)); };
  const ui = () => {
    const h = have();
    for (let i = 0; i < sel.length; i++) sel[i] = Math.max(0, Math.min(h[i], sel[i]));
    for (let i = sel.length - 1; i >= 0; i--) sel[i] = Math.min(sel[i], most(i, h));
    $("pp").textContent = fmt(pts);
    let c = 0, p = 0;
    $("xl").innerHTML = CANDIES.map((t, i) => {
      const q = sel[i]; c += q; p += q * t.pts;
      return `<div class="hx-xrow${h[i] ? "" : " hx-emp"}"><img src="${U}candy_t${i + 1}.png" alt=""><div class="hx-xnm"><b>${t.name}</b><small>${fmt(t.pts)} แต้ม / ชิ้น</small></div><div class="hx-xhv">มี <b>${fmt(h[i])}</b></div>
  <div class="hx-xsp2"><button type="button" data-i="${i}" data-d="-1" ${q ? "" : "disabled"}>−</button><input value="${q}" data-i="${i}" inputmode="numeric" aria-label="จำนวน"><button type="button" data-i="${i}" data-d="1" ${q < most(i, h) ? "" : "disabled"}>+</button><button type="button" class="hx-mx" data-i="${i}" data-d="m" ${q < most(i, h) ? "" : "disabled"}>สูงสุด</button></div>
  <div class="hx-xsb${q ? " hx-on" : ""}">+${fmt(q * t.pts)}</div></div>`;
    }).join("");
    $("xq").textContent = `${fmt(Math.max(0, left - p))} / ${fmt(cap)} แต้ม`;
    $("xc").textContent = `${fmt(c)} ชิ้น`; $("xp").textContent = `+${fmt(p)}`;
    $<HTMLButtonElement>("xe").disabled = !c || busy || !canTrade || p > left;
    $("xa").textContent = c ? "ล้างที่เลือก" : "เลือกทั้งหมด";
  };
  $("xl").addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest("button") as HTMLButtonElement | null;
    if (!b || b.disabled) return;
    const i = Number(b.dataset.i), dd = b.dataset.d, h = have();
    sel[i] = dd === "m" ? most(i, h) : Math.max(0, Math.min(most(i, h), sel[i] + Number(dd)));
    ui();
  });
  $("xl").addEventListener("change", (e) => {
    const n = e.target as HTMLInputElement;
    if (n.tagName !== "INPUT") return;
    const i = Number(n.dataset.i);
    sel[i] = Math.max(0, Math.min(most(i, have()), parseInt(n.value, 10) || 0));
    ui();
  });
  // เลือกทั้งหมด (ระดับสูงก่อน จนเต็มโควตาวันนี้) / มีที่เลือกอยู่ = ล้าง
  $("xa").onclick = () => { const h = have(), any = sel.some(Boolean); sel.fill(0); if (!any) for (let i = sel.length - 1; i >= 0; i--) sel[i] = most(i, h); ui(); };
  $("xe").onclick = () => {
    if (busy || !sel.some(Boolean)) return;
    busy = true; ui();
    d.send({ t: "hw_exchange", reqId: `hx${Date.now().toString(36)}`, sel: [...sel] });
  };
  const close = () => { root.hidden = true; window.clearInterval(anim); };
  root.querySelector<HTMLButtonElement>(".hx-xb")!.onclick = close;
  root.addEventListener("pointerdown", (e) => { if (e.target === root) close(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !root.hidden) { e.stopPropagation(); close(); } }, true);
  const open = () => {
    sel.fill(0); busy = false; say(!canTrade ? 3 : left <= 0 ? 4 : 0); ui();
    root.hidden = false;
    window.clearInterval(anim);
    const g = $<HTMLImageElement>("xg");
    g.src = `${U}ex/giant_0.png`;
    anim = window.setInterval(() => { frame = (frame + 1) % 8; g.src = `${U}ex/giant_${frame}.png`; }, 170);
  };
  return {
    onMsg(m) {
      if (m.t === "hw_state") { pts = m.pts; left = m.left; cap = m.cap; canTrade = m.exchange; if (m.open) open(); else if (!root.hidden) ui(); return; }
      busy = false;
      if (!m.ok) { toast(HW_ERROR_TH[m.code as HwExchangeErr] ?? "แลกไม่สำเร็จ ลองใหม่อีกครั้ง"); ui(); return; }
      const c = sel.reduce((a, b) => a + b, 0);
      sel.fill(0); pts = m.pts ?? pts; ui(); say(1);
      toast(`แลก ${fmt(c)} ชิ้น ได้รับ ${fmt(m.got ?? 0)} แต้ม`);
      const f = document.createElement("div"); f.className = "hx-xfly"; f.textContent = `+${fmt(m.got ?? 0)} แต้ม`; $("xst").appendChild(f); window.setTimeout(() => f.remove(), 1400);
      if (!have().some(Boolean)) window.setTimeout(() => say(2), 1200);
    },
    close,
  };
}
