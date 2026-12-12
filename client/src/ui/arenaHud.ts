// แมพนัว (ผู้ใช้สั่ง 2026-10-31): ป้าย "ใครฆ่าใคร" กลางบนจอ + ตารางอันดับคนฆ่าเยอะสุดวันนี้ (ขวา ใต้แผนที่เล็ก) — แสดงเฉพาะตอนอยู่ในแมพนัว
// ข้อมูลจาก server: arena_kill (ทุกครั้งที่มีคนล้มในห้อง) · arena_board (เข้าแมพ + หลังมีคนฆ่า รวบ 2 วิ) · ตรวจแมพทุก 1 วิ ออกจากแมพ = ซ่อน
import { ARENA_BOARD_TOP, ARENA_NAME, isArenaMap } from "../../../shared/arenaConfig";
import type { ServerMsg } from "../../../shared/protocol";

const CSS = `
#arena-feed{position:fixed;left:50%;top:96px;transform:translateX(-50%);z-index:2;display:flex;flex-direction:column;align-items:center;gap:4px;pointer-events:none;font-family:var(--font-ui,"Sarabun",sans-serif)}
#arena-feed[hidden],#arena-board[hidden]{display:none}
#arena-feed .af{padding:4px 14px;border-radius:999px;background:rgba(20,8,8,.82);border:1px solid rgba(233,189,85,.55);color:#f8eed6;font-size:14px;font-weight:700;white-space:nowrap;text-shadow:0 1px 0 #000;animation:afIn .25s ease-out;transition:opacity .6s}
#arena-feed .af b{color:#fbe6a0}#arena-feed .af i{font-style:normal;color:#ff8a7a;margin:0 6px}
#arena-feed .af.me{border-color:#e9bd55;box-shadow:0 0 10px rgba(233,189,85,.5)}#arena-feed .af.out{opacity:0}
@keyframes afIn{from{transform:translateY(-6px);opacity:0}}
#arena-board{position:fixed;right:8px;top:184px;z-index:2;width:220px;max-width:46vw;border-radius:12px;background:rgba(20,8,8,.84);border:1.5px solid rgba(233,189,85,.55);color:#f8eed6;font:600 13px/1.4 var(--font-ui,"Sarabun",sans-serif);box-shadow:0 4px 14px rgba(0,0,0,.45)}
#arena-board button{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:6px;width:100%;padding:6px 10px;cursor:pointer;font-weight:800;color:#fbe6a0}
#arena-board button span{margin-left:auto;font-size:11px;opacity:.8}
#arena-board ol{margin:0;padding:0 10px 8px;list-style:none;counter-reset:r}
#arena-board li{display:flex;gap:6px;padding:2px 0;border-top:1px solid rgba(233,189,85,.12);counter-increment:r}
#arena-board li::before{content:counter(r);width:18px;text-align:right;color:#c8932f;font-weight:800}
#arena-board li:nth-child(1)::before{color:#ffd54a}#arena-board li:nth-child(2)::before{color:#d8d8e8}#arena-board li:nth-child(3)::before{color:#e0965a}
#arena-board li em{flex:1;min-width:0;font-style:normal;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#arena-board li b{color:#fbe6a0;font-variant-numeric:tabular-nums}
#arena-board li.me em{color:#fbe6a0}#arena-board .empty{padding:2px 10px 8px;opacity:.75;font-weight:600}
#arena-board.fold ol,#arena-board.fold .empty{display:none}
@media (max-height:520px) and (orientation:landscape){#arena-feed{top:56px}#arena-feed .af{font-size:12px;padding:3px 10px}#arena-board{top:120px;width:180px;font-size:12px}}
`;

export function mountArenaHud(d: { mapId: () => string; myName: () => string }) {
  if (!document.getElementById("arena-hud-css")) { const st = document.createElement("style"); st.id = "arena-hud-css"; st.textContent = CSS; document.head.appendChild(st); }
  const feed = document.createElement("div"); feed.id = "arena-feed"; feed.setAttribute("aria-live", "polite");
  const board = document.createElement("section"); board.id = "arena-board"; board.setAttribute("aria-label", `อันดับคิล ${ARENA_NAME} วันนี้`);
  const head = document.createElement("button"); head.type = "button"; head.setAttribute("aria-expanded", "true");
  head.innerHTML = `⚔ อันดับคิลวันนี้ <span>Top ${ARENA_BOARD_TOP}</span>`;
  const list = document.createElement("ol"), empty = document.createElement("div"); empty.className = "empty"; empty.textContent = "ยังไม่มีใครล้มใคร";
  board.append(head, list, empty);
  document.body.append(feed, board);
  let folded = false;
  try { folded = localStorage.getItem("arenaBoardFold") === "1"; } catch { /* ไม่มีที่เก็บ */ }
  const applyFold = () => { board.classList.toggle("fold", folded); head.setAttribute("aria-expanded", String(!folded)); };
  head.onclick = () => { folded = !folded; try { localStorage.setItem("arenaBoardFold", folded ? "1" : "0"); } catch { /* ไม่มีที่เก็บ */ } applyFold(); };
  applyFold();
  const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);
  const sync = () => { const on = isArenaMap(d.mapId()); feed.hidden = !on; board.hidden = !on; if (!on) { feed.replaceChildren(); list.replaceChildren(); empty.hidden = false; } };
  sync(); setInterval(sync, 1000);
  return {
    onMsg(m: Extract<ServerMsg, { t: "arena_kill" | "arena_board" }>) {
      if (!isArenaMap(d.mapId())) return;
      sync();
      const me = d.myName();
      if (m.t === "arena_kill") {
        const el = document.createElement("div"); el.className = `af${m.killer === me || m.victim === me ? " me" : ""}`;
        el.innerHTML = `<b>${esc(m.killer)}</b><i>⚔ ฆ่า</i>${esc(m.victim)}`;
        feed.prepend(el);
        while (feed.children.length > 5) feed.lastElementChild?.remove();
        setTimeout(() => el.classList.add("out"), 5000); setTimeout(() => el.remove(), 5700);
        return;
      }
      list.innerHTML = m.rows.map((r) => `<li${r.name === me ? ' class="me"' : ""}><em>${esc(r.name)}</em><b>${r.kills.toLocaleString("en-US")}</b></li>`).join("");
      empty.hidden = m.rows.length > 0;
    },
  };
}
