// หน้าสรุปผลดันเจี้ยนถ้ำกระจกมายา (บอสตายร่างสุดท้าย): อันดับดาเมจ · ของที่ได้ · ปุ่ม "กลับเมือง" + นับถอยหลังกลับเอง
// server ตัดสินทุกอย่าง (อันดับ/ดรอป/เวลา) — ที่นี่แสดงอย่างเดียว · ปุ่มส่ง dungeon_leave (server ตรวจเองว่าบอสตายแล้ว)
import type { ServerMsg } from "../../../shared/protocol";
import { ITEMS } from "../../../shared/items";

type EndMsg = Extract<ServerMsg, { t: "dungeon_end" }>;
const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const MEDAL = ["🥇", "🥈", "🥉"];

export function mountDungeonResult(deps: { leave: () => void; stay: () => void; again: () => void }): { show: (m: EndMsg) => void; hide: () => void; showExit: () => void; again: () => void } {
  let box: HTMLDivElement | null = null, timer = 0, bar: HTMLButtonElement | null = null;
  const hideBar = () => { bar?.remove(); bar = null; };
  const hide = () => { clearInterval(timer); box?.remove(); box = null; hideBar(); };
  /** เล่นต่อแล้ว: ปุ่ม "กลับเมือง" เล็กค้างบนจอ (ห้องไม่ส่งกลับเอง) */
  const showBar = (exit = false) => {
    hideBar();
    bar = document.createElement("button"); bar.type = "button"; bar.textContent = exit ? "ออกจากดันเจี้ยน" : "กลับเมือง";
    bar.style.cssText = "position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 74px);transform:translateX(-50%);z-index:69;height:38px;padding:0 20px;border:2px solid #e8c36a;border-radius:19px;background:linear-gradient(#d63a30,#8d1410);color:#fff3d0;font:700 15px Kanit,'Noto Sans Thai',sans-serif;box-shadow:0 3px 10px rgba(0,0,0,.5)";
    bar.onclick = () => { if (exit && !confirm("ออกจากดันเจี้ยนตอนนี้? ออกก่อนจบจะไม่ได้รางวัล (ไม่เสียรอบ)")) return; deps.leave(); hideBar(); };   // ระหว่างเล่น: ถามก่อน
    document.body.appendChild(bar);
  };
  /** ปุ่มออกจากดันเจี้ยนระหว่างเล่น (ผู้ใช้สั่ง 2026-10-23) · จบรอบแล้วหน้าสรุปแทนที่ */
  const showExit = () => showBar(true);
  const show = (m: EndMsg) => {
    hide();
    box = document.createElement("div");
    box.style.cssText = "position:fixed;inset:0;z-index:70;display:flex;align-items:center;justify-content:center;background:rgba(10,3,5,.6);font-family:Kanit,'Noto Sans Thai',sans-serif;padding:12px";
    const total = Math.max(1, m.ranking.reduce((a, r) => a + r.dmg, 0));
    const rows = m.ranking.map((r, i) => `<div style="display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:6px;${i === m.rank - 1 ? "background:#fff1c7;border:1px solid #d7a94b" : ""}"><span style="width:28px;text-align:center;font-size:18px">${MEDAL[i] ?? i + 1}</span><b style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(r.name)}</b><span style="font-variant-numeric:tabular-nums">${r.dmg.toLocaleString("en-US")}</span><span style="width:46px;text-align:right;color:#7a5c3e;font-size:13px">${Math.round((r.dmg / total) * 100)}%</span></div>`).join("");
    const drops = m.drops.length
      ? [...new Set(m.drops)].map((it) => { const d = ITEMS[it], n = m.drops.filter((x) => x === it).length; const src = d?.eqIcon ? `/sprites/items/eq/${d.eqIcon}-96.png` : `/sprites/items/${d?.icon ?? ""}-64.png`; return `<div style="display:flex;align-items:center;gap:8px"><img src="${src}" width="48" height="48" alt="" style="image-rendering:pixelated"><b style="color:#a8201f">${esc(d?.name ?? it)}${n > 1 ? ` ×${n}` : ""}</b></div>`; }).join("")   // ของซ้ำรวมเป็นแถวเดียว (ตารางรางวัลใหม่มีของแน่นอนหลายชิ้น)
      : `<div style="color:#7a5c3e">รอบนี้ไม่มีของพิเศษ${m.top ? "" : " · ทำดาเมจสูงสุดในห้องจะได้โอกาสดรอป 1.0%"}</div>`;
    box.innerHTML = `<div style="width:min(94vw,440px);max-height:92vh;overflow:auto;background:#fbf4e0;border:4px solid #b08a4a;border-radius:12px;padding:16px;color:#3b2314;box-shadow:0 10px 40px rgba(0,0,0,.7)">
      <div style="text-align:center;font-size:22px;font-weight:700;color:#8d1410">เคลียร์${esc(m.dname ?? "ถ้ำกระจกมายา")}!</div>
      <div style="text-align:center;font-size:13px;color:#7a5c3e;margin-bottom:10px">อันดับดาเมจที่ทำกับบอส</div>
      <div style="display:grid;gap:2px">${rows || '<div style="text-align:center;color:#7a5c3e">ไม่มีข้อมูลดาเมจ</div>'}</div>
      <div style="margin:12px 0 4px;font-weight:700">${m.rank ? `คุณอยู่อันดับ ${m.rank} · ${m.dmg.toLocaleString("en-US")}` : "ของที่ได้"}${m.top ? ' <span style="color:#a8201f">(ดาเมจสูงสุด: โอกาสดรอป 1.0%)</span>' : ""}</div>
      <div style="display:grid;gap:6px;margin-bottom:12px">${drops}${m.money ? `<div style="font-weight:700;color:#7a4a00">+${m.money.toLocaleString("en-US")} เบี้ย</div>` : ""}</div>
      <div style="display:flex;gap:8px"><button id="dgr-stay" style="flex:1;height:46px;border:2px solid #b08a4a;border-radius:8px;background:linear-gradient(#fff6d8,#efd48c);color:#7a1515;font-size:17px;font-weight:700;font-family:inherit">เล่นอีกรอบ</button><button id="dgr-go" style="flex:1;height:46px;border:0;border-radius:8px;background:linear-gradient(#d63a30,#8d1410);color:#fff;font-size:17px;font-weight:700;font-family:inherit">กลับเมือง (<span id="dgr-n"></span>)</button></div></div>`;
    document.body.appendChild(box);
    const end = Date.now() + m.returnMs, n = box.querySelector<HTMLElement>("#dgr-n")!;
    const tick = () => { const s = Math.max(0, Math.ceil((end - Date.now()) / 1000)); n.textContent = `${s} วิ`; if (s <= 0) { hide(); } };   // server ส่งกลับเองเมื่อครบเวลา
    tick(); timer = window.setInterval(tick, 500);
    box.querySelector("#dgr-go")!.addEventListener("click", () => { deps.leave(); hide(); });
    box.querySelector("#dgr-stay")!.addEventListener("click", () => { deps.again(); clearInterval(timer); box?.remove(); box = null; showBar(); });   // เล่นอีกรอบ (ผู้เล่นแจ้ง 2026-10-27): หัวหน้ากด = บอสเกิดใหม่ในห้องเดิม · คนอื่น = อยู่รอหัวหน้า (server ตอบ dungeon_again → ปุ่มออกระหว่างเล่น)   // เล่นต่อ: ปิดหน้าสรุป ค้างอยู่ในห้อง + ปุ่มกลับเมืองเล็ก
  };
  /** server เริ่มรอบใหม่ในห้องเดิม: ปิดหน้าสรุป เหลือปุ่มออกระหว่างเล่น */
  const again = () => { hide(); showBar(true); };
  return { show, hide, showExit, again };
}
