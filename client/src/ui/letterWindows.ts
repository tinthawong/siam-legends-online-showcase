// หน้าต่าง "จดหมาย" (ผู้ใช้ส่งต้นแบบ 2026-10-20 · art/ui/mail/mail.html / notice.html) — โครงเดียวกัน: รายการซ้าย + แผ่นกระดาษขวา (มือถือ: กดแล้วเปิดเต็มจอ มีปุ่มกลับ)
// คลาสขึ้นต้น lw- ทั้งหมด (กันชน CSS ของเกม) · ภาพ client/public/ui/mail/
// จดหมาย: ข้อมูลจาก server (mail_list_r / mail_ok / mail_err · shared/mailConfig.ts) — หน้านี้ส่งแค่ความตั้งใจ (อ่าน/รับ/ลบ)
// ประกาศ: ย้ายไป ui/announceWindow.ts (แพ็กดีไซน์ announce_ui · 2026-11-03)
import { ITEMS } from "../../../shared/items";
import { MAIL_ERR_TEXT, MAIL_TABS, type MailErrCode, type MailView } from "../../../shared/mailConfig";
import type { ClientMsg, ServerMsg } from "../../../shared/protocol";
import { fitWindow } from "./fitWindow";

const U = "/ui/mail/";
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const QC = ["#d9d9d9", "#46c06c", "#4a8cff", "#a455e8", "#f08a2a", "#e0453a"];   // สีกรอบตามคุณภาพ 0 ขาว … 5 แดง

const CSS = `
.lw-ov{position:fixed;inset:0;z-index:1900;display:grid;place-items:center;background:#0008;font:15px/1.45 var(--font-ui,Sarabun),"Noto Sans Thai",sans-serif;color:#3a1d12}
.lw-ov[hidden]{display:none}
.lw-win{position:relative;width:min(1000px,calc(100vw - 8px));height:min(660px,calc(var(--game-vh, 100dvh) - 8px));--bw:72px}
.lw-modal{position:absolute;inset:0;border:var(--bw) solid transparent;filter:drop-shadow(0 10px 26px #000a);display:flex;flex-direction:column;min-height:0}
.lw-modal::after{content:"";position:absolute;inset:calc(-1*var(--bw));border:var(--bw) solid transparent;border-image:url(${U}frame.png) 144 / var(--bw) round;pointer-events:none;z-index:8}
.lw-mi{position:relative;margin:calc(var(--bw)*-.5);border-radius:6px;background:#f9eed1;overflow:hidden;flex:1;min-height:0;display:flex;flex-direction:column}
.lw-hd{flex:none;display:flex;align-items:center;gap:10px;padding:8px calc(var(--bw)*.62);min-height:56px;background:linear-gradient(180deg,#9a1c15,#7a130e);border-bottom:2px solid #5a0c08}
.lw-ttl{font-weight:800;font-size:24px;line-height:1.1;color:#fff3d0;text-shadow:0 2px 0 #4a0d09}
.lw-hi{width:40px;height:40px;object-fit:contain;margin:-4px 0 -4px -6px;filter:drop-shadow(0 2px 2px #000a)}
.lw-pill{margin-left:auto;margin-right:34px;font-weight:700;font-size:13.5px;color:#fff3d0;background:#00000040;border:1.5px solid #e8b84a99;border-radius:999px;padding:2px 12px;white-space:nowrap}
.lw-x{position:absolute;z-index:9;right:calc(var(--bw)*.1);top:calc(var(--bw)*.08);width:40px;height:40px;border:0;padding:0;background:url(${U}close.png) center/contain no-repeat;cursor:pointer;filter:drop-shadow(0 3px 4px #0009)}
.lw-tabs{flex:none;display:flex;gap:6px;padding:8px calc(var(--bw)*.5 + 4px) 0;background:#ecd9a6;border-bottom:2px solid #c79a3a}
.lw-tab{border:2px solid #b08a45;border-bottom:0;border-radius:10px 10px 0 0;background:linear-gradient(#f3e1ac,#e0c783);color:#6b2a14;font:inherit;font-weight:700;font-size:14.5px;padding:6px 16px;position:relative;top:2px;cursor:pointer}
.lw-tab.on{background:linear-gradient(#fff8e6,#f9eed1);color:#7d1812;border-color:#c79a3a;box-shadow:0 -2px 0 #e8b84a inset}
.lw-tab i{font-style:normal;margin-left:6px;background:#d23a2f;color:#fff;border-radius:99px;font-size:11px;font-weight:700;padding:1px 6px}
.lw-body{flex:1;min-height:0;display:grid;grid-template-columns:minmax(260px,330px) 1fr;background:linear-gradient(#f9eed1d8,#f9eed1d8),#f9eed1 url(${U}bg.jpg) 0 0/360px}
.lw-list{overflow-y:auto;padding:10px 8px 10px calc(var(--bw)*.5 + 4px);border-right:2px solid #d3b97f;scrollbar-width:thin;scrollbar-color:#b08a55 #e6d2a2}
.lw-it{display:flex;gap:10px;align-items:center;width:100%;text-align:left;border:2px solid #d3b97f;border-radius:12px;background:linear-gradient(#fff8e6,#f6e6b8);padding:8px 10px;margin-bottom:6px;color:#3a1d12;position:relative;font:inherit;cursor:pointer}
.lw-it:hover{border-color:#e8b84a}.lw-it.on{border-color:#c0392b;box-shadow:0 0 0 2px #e8b84a,0 3px 8px #7d181233}
.lw-it.rd{opacity:.72;background:linear-gradient(#f3ead2,#eadcb4)}
.lw-env{flex:none;width:44px;height:44px}.lw-env img{width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 2px 2px #0005)}.lw-it.rd .lw-env img{filter:saturate(.55) brightness(.92)}
.lw-it .lw-t{min-width:0;flex:1}.lw-it b{display:block;font-weight:700;font-size:14.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.lw-it small{color:#7a5a40;font-size:12px;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lw-dot{position:absolute;right:8px;top:8px;width:10px;height:10px;border-radius:50%;background:#d23a2f;box-shadow:0 0 0 2px #fff8e6}
.lw-det{display:flex;flex-direction:column;min-width:0;min-height:0;padding:12px calc(var(--bw)*.5 + 4px) 12px 16px}
.lw-paper{flex:1;min-height:0;display:flex;flex-direction:column;border:2px solid #c79a3a;border-radius:14px;background:linear-gradient(#fffdf4,#fbf0d4);box-shadow:inset 0 0 0 3px #fff8e6,0 3px 0 #a67a2244;overflow:hidden}
.lw-ph{padding:10px 16px;border-bottom:2px dashed #d3b97f}.lw-ph h3{margin:0;font-weight:700;font-size:20px;color:#7d1812}.lw-ph p{margin:2px 0 0;color:#7a5a40;font-size:13px}
.lw-pb{flex:1;min-height:0;overflow-y:auto;padding:12px 16px;font-size:15px;line-height:1.65}
.lw-pb.pre{white-space:pre-line}
.lw-sign{margin-top:10px;text-align:right;font-weight:600;font-size:14px;color:#7d1812}
.lw-att{flex:none;border-top:2px dashed #d3b97f;padding:10px 16px;background:linear-gradient(#f6e6b8aa,#f1deaa)}
.lw-att h4{margin:0 0 6px;font-weight:700;font-size:13.5px;color:#7d1812}
.lw-ar{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.lw-sl{position:relative;width:54px;height:54px;border-radius:10px;border:3px solid var(--c,#8a6a4a);background:radial-gradient(circle at 50% 40%,color-mix(in srgb,var(--c,#000) 35%,#2a1a1a),#150a0c);display:grid;place-items:center}
.lw-sl img{width:44px;height:44px;object-fit:contain;image-rendering:auto}.lw-sl em{position:absolute;right:2px;bottom:0;font-weight:700;font-size:12px;font-style:normal;color:#fff;text-shadow:0 1px 2px #000,0 0 3px #000}
.lw-sl span{font-size:10px;color:#fff;text-align:center;line-height:1.1;padding:2px}
.lw-cash{display:inline-flex;align-items:center;gap:6px;height:54px;padding:0 14px;border-radius:10px;border:3px solid #e8b84a;background:linear-gradient(#4a2a14,#2a140a);color:#ffe9a8;font-weight:700;font-size:16px}
.lw-cash img{width:34px;height:34px;margin:0 -2px 0 -6px}
.lw-act{flex:none;display:flex;gap:8px;justify-content:flex-end;align-items:center;margin-top:10px;flex-wrap:wrap}
.lw-btn{border:2px solid #a67a22;border-radius:12px;padding:6px 18px;min-height:40px;font:inherit;font-weight:700;font-size:15px;color:#6b2a14;background:linear-gradient(#fff6dc,#f0d995);box-shadow:0 3px 0 #a67a22aa;cursor:pointer;display:inline-flex;align-items:center}
.lw-btn img{width:22px;height:22px;object-fit:contain;margin-right:4px}.lw-btn:active{transform:translateY(2px);box-shadow:0 1px 0 #a67a22aa}
.lw-btn.pri{color:#fff3d0;border-color:#e8b84a;background:linear-gradient(#d23a2f,#8a1912);box-shadow:0 3px 0 #3a0d09;text-shadow:0 2px 0 #4a0d09}
.lw-btn[disabled]{filter:grayscale(1) brightness(.9);opacity:.55;cursor:default}
.lw-claimed{font-weight:700;font-size:14px;color:#2f7a3f}
.lw-exp{margin-right:auto;color:#7a5a40;font-size:12.5px}
.lw-empty{margin:auto;color:#7a5a40;text-align:center;font-weight:600;font-size:16px;padding:40px 0}
.lw-bar{flex:none;display:flex;gap:8px;padding:8px calc(var(--bw)*.5 + 4px);background:#ecd9a6;border-top:2px solid #c79a3a;align-items:center}
.lw-bar .lw-btn{white-space:nowrap;padding-inline:12px}.lw-cnt{margin-right:auto;color:#7a5a40;font-size:13px}
.lw-back{display:none}
.lw-toast{position:absolute;left:50%;bottom:74px;translate:-50% 0;z-index:7;background:#000d;border:2px solid #e8b84a;color:#fff3d0;font-weight:700;font-size:14px;padding:6px 18px;border-radius:99px;opacity:0;transition:.3s;pointer-events:none;white-space:nowrap}.lw-toast.s{opacity:1}
@media(max-width:780px){.lw-win{--bw:52px}.lw-ttl{font-size:19px}.lw-hd{padding:6px 12px 6px 22px}.lw-x{width:32px;height:32px;right:-3px;top:-3px}.lw-pill{display:none}.lw-tabs{padding-inline:20px;overflow-x:auto}.lw-tab{padding:6px 11px;font-size:13px;white-space:nowrap}
 .lw-body{grid-template-columns:1fr;position:relative}.lw-list{border:0;padding:8px 20px}.lw-det{position:absolute;inset:0;padding:8px 18px;background:#f9eed1 url(${U}bg.jpg) 0 0/360px;display:none}.lw-body.d .lw-det{display:flex}.lw-back{display:inline-flex;margin-bottom:6px;align-self:flex-start;min-height:32px;padding:2px 12px;font-size:13px}.lw-bar{padding-inline:20px}.lw-sl{width:46px;height:46px}.lw-sl img{width:37px;height:37px}.lw-cash{height:46px}}
@media(max-height:560px){.lw-ph p{display:none}.lw-ph h3{font-size:17px}.lw-pb{font-size:13.5px;line-height:1.5;padding:8px 12px}.lw-att h4{display:none}.lw-act{margin-top:6px}.lw-det{padding-top:8px;padding-bottom:8px}.lw-win{--bw:48px}.lw-hd{min-height:44px}.lw-ttl{font-size:18px}.lw-ph{padding:6px 12px}.lw-att{padding:6px 12px}.lw-sl{width:42px;height:42px}.lw-sl img{width:34px;height:34px}.lw-cash{height:42px}.lw-btn{min-height:34px;padding:3px 14px}.lw-tab{padding:4px 12px}.lw-it{padding:5px 8px}}
`;
function ensureCss() { if (document.getElementById("lw-css")) return; const st = document.createElement("style"); st.id = "lw-css"; st.textContent = CSS; document.head.appendChild(st); }

/** โครงหน้าต่างร่วม: หัว (ไอคอน + ชื่อ + ป้าย) · แท็บ · รายการ/รายละเอียด · แถบล่าง */
function shell(title: string, icon: string, onClose: () => void) {
  ensureCss();
  const ov = document.createElement("div"); ov.className = "lw-ov"; ov.hidden = true; ov.style.height = "var(--game-vh, 100%)";
  ov.innerHTML = `<div class="lw-win" role="dialog" aria-label="${esc(title)}"><div class="lw-modal"><div class="lw-mi">
    <div class="lw-hd"><img class="lw-hi" src="${U}${icon}.png" alt=""><div class="lw-ttl">${esc(title)}</div><div class="lw-pill"></div></div>
    <div class="lw-tabs" role="tablist"></div>
    <div class="lw-body"><div class="lw-list"></div><div class="lw-det"></div></div>
    <div class="lw-bar"></div><div class="lw-toast" role="status"></div>
  </div><button type="button" class="lw-x" aria-label="ปิด"></button></div></div>`;
  document.body.appendChild(ov);
  const q = <T extends HTMLElement>(s: string) => ov.querySelector<T>(s)!;
  q(".lw-x").onclick = onClose;
  ov.addEventListener("pointerdown", (e) => { if (e.target === ov) onClose(); });
  addEventListener("keydown", (e) => { if (e.key === "Escape" && !ov.hidden) { e.stopImmediatePropagation(); onClose(); } });   // Esc ปิดหน้าต่าง (เดิมไม่มี · ตรวจบั๊ก 2026-11-15)
  let th = 0;
  const toast = (s: string) => { const t = q(".lw-toast"); t.textContent = s; t.classList.add("s"); clearTimeout(th); th = window.setTimeout(() => t.classList.remove("s"), 1800); };
  fitWindow(q(".lw-win"), { margin: 8 });   // สูงไม่เกินจอเกมจริง (ui/fitWindow.ts)
  return { ov, pill: q(".lw-pill"), tabs: q(".lw-tabs"), list: q(".lw-list"), det: q(".lw-det"), body: q(".lw-body"), bar: q(".lw-bar"), toast };
}

const ago = (at: number, now = Date.now()): string => {
  const d = new Date(at), t = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  const days = Math.floor((new Date(now).setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / 86_400_000);
  return days <= 0 ? `วันนี้ ${t}` : days === 1 ? `เมื่อวาน ${t}` : `${days} วันก่อน`;
};
const expText = (exp: number, now = Date.now()): string => (exp > 0 && exp - now < 3650 * 86_400_000 ? `หมดอายุใน ${Math.max(1, Math.ceil((exp - now) / 86_400_000))} วัน` : "เก็บไว้จนกว่าจะรับ");

// ================= จดหมาย =================
export interface MailWindow { open(): void; close(): void; isOpen(): boolean; handle(m: ServerMsg): void }
export function mountMailWindow(deps: { send: (m: ClientMsg) => void; onUnread?: (n: number) => void }): MailWindow {
  let rows: MailView[] = [], max = 50, cur: string | null = null, tab: string = "all", seq = 0, wait = "";
  const W = shell("จดหมาย", "mailbox", () => close());
  const att = (m: MailView) => m.money > 0 || m.items.length > 0;
  const icon = (m: MailView) => (m.tab === "sys" && !m.read ? "scroll" : att(m) && !m.claimed ? "gift" : !m.read ? "unread" : m.id === cur ? "open" : "read");
  const req = () => (wait = `ml${Date.now().toString(36)}${++seq}`);
  const itemSlot = (i: MailView["items"][number]) => {
    const def = ITEMS[i.item], c = QC[i.q ?? 0] ?? QC[0];
    const img = def?.icon ? `<img src="/sprites/items/${def.icon}-64.png" alt="">` : def?.eqIcon ? `<img src="/sprites/items/eq/${def.eqIcon}-96.png" alt="" style="image-rendering:pixelated">` : `<span>${esc(def?.name ?? i.item)}</span>`;   // อุปกรณ์/ยันต์ใช้ภาพชุด eq
    return `<div class="lw-sl" style="--c:${c}" title="${esc(`${def?.name ?? i.item}${i.enhance ? ` +${i.enhance}` : ""}`)}">${img}<em>${i.enhance ? `+${i.enhance} ` : ""}×${i.qty}</em></div>`;
  };
  function render() {
    W.tabs.innerHTML = MAIL_TABS.map(([k, n]) => { const u = rows.filter((m) => (k === "all" || m.tab === k) && !m.read).length; return `<button type="button" class="lw-tab ${tab === k ? "on" : ""}" data-k="${k}">${n}${u ? `<i>${u}</i>` : ""}</button>`; }).join("");
    const L = rows.filter((m) => tab === "all" || m.tab === tab);
    W.list.innerHTML = L.length ? L.map((m) => `<button type="button" class="lw-it ${m.read ? "rd" : ""} ${m.id === cur ? "on" : ""}" data-id="${m.id}"><span class="lw-env"><img src="${U}${icon(m)}.png" alt=""></span><span class="lw-t"><b>${esc(m.title)}</b><small>${esc(m.from)} · ${ago(m.at)}</small></span>${!m.read || (att(m) && !m.claimed) ? '<i class="lw-dot"></i>' : ""}</button>`).join("") : '<div class="lw-empty">ไม่มีจดหมาย</div>';
    const m = rows.find((x) => x.id === cur);
    W.det.innerHTML = m ? `<button type="button" class="lw-btn lw-back" data-a="back">‹ กลับ</button><div class="lw-paper"><div class="lw-ph"><h3>${esc(m.title)}</h3><p>จาก ${esc(m.from)} · ${ago(m.at)}</p></div><div class="lw-pb pre">${esc(m.body)}${m.sign ? `<div class="lw-sign">${esc(m.sign)}</div>` : ""}</div>
      ${att(m) ? `<div class="lw-att"><h4>ของแนบ ${m.claimed ? "(รับแล้ว)" : ""}</h4><div class="lw-ar" style="${m.claimed ? "opacity:.45;filter:grayscale(.6)" : ""}">${m.money > 0 ? `<span class="lw-cash"><img src="${U}bei.png" alt="">${m.money.toLocaleString("en-US")}</span>` : ""}${m.items.map(itemSlot).join("")}</div></div>` : ""}</div>
      <div class="lw-act"><span class="lw-exp">${expText(m.exp)}</span>${att(m) ? (m.claimed ? '<span class="lw-claimed">✔ รับของแล้ว</span>' : '<button type="button" class="lw-btn pri" data-a="claim">รับของ</button>') : ""}${m.id.startsWith("n") ? `<button type="button" class="lw-btn" data-a="del"><img src="${U}trash.png" alt="">ลบ</button>` : ""}</div>` : '<div class="lw-empty">เลือกจดหมายเพื่ออ่าน</div>';
    const un = rows.filter((x) => !x.read).length, cl = rows.filter((x) => att(x) && !x.claimed).length;
    W.pill.textContent = `ยังไม่อ่าน ${un} · ของแนบ ${cl}`;
    W.bar.innerHTML = `<span class="lw-cnt">จดหมาย ${rows.length}/${max}</span><button type="button" class="lw-btn" data-a="delRead" ${rows.some((x) => x.id.startsWith("n") && x.read && x.claimed) ? "" : "disabled"}><img src="${U}trash.png" alt="">ลบที่อ่านแล้ว</button><button type="button" class="lw-btn pri" data-a="claimAll" ${cl && !wait ? "" : "disabled"}>รับทั้งหมด</button>`;
  }
  W.ov.addEventListener("click", (e) => {
    const el = e.target as HTMLElement;
    const t = el.closest<HTMLElement>(".lw-tab"); if (t) { tab = t.dataset.k ?? "all"; render(); return; }
    const it = el.closest<HTMLElement>(".lw-it");
    if (it) { cur = it.dataset.id ?? null; const m = rows.find((x) => x.id === cur); if (m && !m.read) { m.read = true; deps.send({ t: "mail_read", id: m.id }); } W.body.classList.add("d"); render(); return; }
    const a = el.closest<HTMLElement>("[data-a]")?.dataset.a;
    if (!a) return;
    if (a === "back") { W.body.classList.remove("d"); return; }
    if (wait) return;
    const m = rows.find((x) => x.id === cur);
    if (a === "claim" && m) deps.send({ t: "mail_claim", reqId: req(), id: m.id });
    else if (a === "claimAll") deps.send({ t: "mail_claim", reqId: req() });
    else if (a === "del" && m) { if (att(m) && !m.claimed) { W.toast("รับของแนบก่อนจึงจะลบได้"); return; } deps.send({ t: "mail_delete", reqId: req(), ids: [m.id] }); }
    else if (a === "delRead") deps.send({ t: "mail_delete", reqId: req() });
    render();
  });
  const isOpen = () => !W.ov.hidden;
  function open() { W.ov.hidden = false; W.body.classList.remove("d"); render(); deps.send({ t: "mail_list" }); }
  function close() { W.ov.hidden = true; }
  return {
    open, close, isOpen,
    handle(m) {
      if (m.t === "mail_unread") { deps.onUnread?.(m.n); return; }
      if (m.t === "mail_list_r") { rows = m.rows; max = m.max; if (cur && !rows.some((x) => x.id === cur)) cur = null; if (!cur && rows.length && matchMedia("(min-width: 781px)").matches) cur = rows[0].id; if (isOpen()) render(); return; }
      if (m.t === "mail_ok" && m.reqId === wait) { wait = ""; if (m.info) W.toast(m.info); render(); return; }
      if (m.t === "mail_err" && (m.reqId === wait || !m.reqId)) { wait = ""; W.toast(MAIL_ERR_TEXT[m.code as MailErrCode] ?? "เกิดข้อผิดพลาด"); render(); }
    },
  };
}
