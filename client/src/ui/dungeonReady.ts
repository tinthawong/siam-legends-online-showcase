// ห้องบอสดันเจี้ยน: แผง "พร้อม" (รายชื่อสมาชิก ✓ · ปุ่มพร้อม · หัวหน้ากดเริ่มเลย) + ตัวเลขนับถอยหลัง 3 2 1 กลางจอ
// server ตัดสินทั้งหมด (MapRoom.dgReadySync) — หน้านี้แสดงตาม dg_ready_state และส่งแค่ dg_ready / dg_go
import type { ServerMsg } from "../../../shared/protocol";

type ReadyMsg = Extract<ServerMsg, { t: "dg_ready_state" }>;

const CSS = `
#dgr{position:fixed;left:50%;top:calc(96px + env(safe-area-inset-top));transform:translateX(-50%);z-index:1500;width:min(320px,calc(100vw - 24px));padding:12px 14px 14px;border-radius:12px;border:2px solid #d8a14a;background:rgba(20,10,8,.88);color:#ffe9b8;font:600 14px/1.4 Sarabun,"Noto Sans Thai",system-ui,sans-serif;box-shadow:0 8px 24px #0008;text-align:center}
#dgr[hidden]{display:none}
#dgr h3{margin:0 0 8px;font:700 18px/1.2 Pridi,serif;color:#ffd97a}
#dgr ul{list-style:none;margin:0 0 10px;padding:0;display:flex;flex-direction:column;gap:4px;text-align:left}
#dgr li{display:flex;justify-content:space-between;gap:8px;padding:4px 8px;border-radius:6px;background:#ffffff10}
#dgr li .ok{color:#7ee08a} #dgr li .wait{color:#c9b48a} #dgr li .away{color:#8a7a68}
#dgr .row{display:flex;gap:8px}
#dgr button{flex:1;min-height:40px;border-radius:9px;border:2px solid #ffd97a;font:700 16px Pridi,serif;cursor:pointer}
#dgr .go-ready{background:linear-gradient(#3fae5c,#1f7a3a);color:#fff}
#dgr .go-now{background:linear-gradient(#d23a2f,#8a1912);color:#fff3d0}
#dgr button[disabled]{filter:grayscale(.7);opacity:.6;cursor:default}
#dgr .hint{margin-top:8px;font-size:12px;color:#c9b48a}
#dgr-cd{position:fixed;inset:0;z-index:1501;display:grid;place-items:center;pointer-events:none}
#dgr-cd[hidden]{display:none}
#dgr-cd b{font:800 min(28vw,180px)/1 Pridi,serif;color:#ffd97a;-webkit-text-stroke:4px #5a0c08;text-shadow:0 6px 0 #3a0d09,0 0 30px #ffb34a;animation:dgr-pop .9s ease-out both}
#dgr-cd b.go{color:#fff;font-size:min(20vw,130px)}
@keyframes dgr-pop{0%{transform:scale(1.8);opacity:0}25%{transform:scale(1);opacity:1}80%{opacity:1}100%{transform:scale(.9);opacity:0}}
`;

export function mountDungeonReady(send: (m: { t: "dg_ready" } | { t: "dg_go" }) => void) {
  const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
  const box = document.createElement("div"); box.id = "dgr"; box.hidden = true; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "เตรียมพร้อมสู้บอส");
  const cd = document.createElement("div"); cd.id = "dgr-cd"; cd.hidden = true; cd.setAttribute("aria-live", "assertive");
  document.body.append(box, cd);
  let timers: number[] = [], counting = false;
  const clear = () => { timers.forEach((t) => clearTimeout(t)); timers = []; };
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

  /** ตัวเลข 3 2 1 แล้ว "เริ่ม!" ตามเวลาที่เหลือจาก server */
  const countdown = (inMs: number) => {
    if (counting) return;
    counting = true; clear(); box.hidden = true;
    const show = (txt: string, go = false) => { cd.innerHTML = `<b class="${go ? "go" : ""}">${txt}</b>`; cd.hidden = false; };
    for (let n = 3; n >= 1; n--) { const at = inMs - n * 1000; if (at > -1000) timers.push(window.setTimeout(() => show(String(n)), Math.max(0, at))); }
    timers.push(window.setTimeout(() => show("เริ่ม!", true), Math.max(0, inMs)));
    timers.push(window.setTimeout(() => { cd.hidden = true; counting = false; }, Math.max(0, inMs) + 900));
  };

  const handle = (m: ReadyMsg) => {
    if (m.started) { hide(); return; }
    if (m.goInMs > 0) { countdown(m.goInMs); return; }
    const waiting = m.list.filter((x) => !x.ready).length;
    const rows = m.list.map((x) => `<li><span>${x.here ? esc(x.name) : "สมาชิก (ยังไม่เข้าห้อง)"}</span>${x.ready ? '<span class="ok">✓ พร้อม</span>' : x.here ? '<span class="wait">รอ…</span>' : '<span class="away">—</span>'}</li>`).join("");
    box.innerHTML = `<h3>เตรียมพร้อมสู้บอส</h3><ul>${rows}</ul><div class="row"><button type="button" class="go-ready" data-a="ready" ${m.me ? "disabled" : ""}>${m.me ? "พร้อมแล้ว" : "พร้อม"}</button>${m.canGo && m.list.length > 1 ? `<button type="button" class="go-now" data-a="go">เริ่มเลย</button>` : ""}</div>
      <div class="hint">${waiting ? `รออีก ${waiting} คน · ทุกคนพร้อมแล้วนับ 3 2 1 บอสเริ่มตี` : "ทุกคนพร้อมแล้ว"}${m.canGo && m.list.length > 1 ? " · หัวหน้ากด “เริ่มเลย” ได้โดยไม่ต้องรอ" : ""}</div>`;
    box.hidden = false;
  };
  box.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLButtonElement>("button[data-a]");
    if (!b || b.disabled) return;
    if (b.dataset.a === "ready") { b.disabled = true; b.textContent = "พร้อมแล้ว"; send({ t: "dg_ready" }); }
    else send({ t: "dg_go" });
  });
  const hide = () => { clear(); counting = false; box.hidden = true; cd.hidden = true; };
  return { handle, hide };
}
