// ป๊อปอัพเปิดกล่อง (ผู้ใช้สั่ง 2026-10-27 "กดใช้ให้ขึ้น popup บอกว่าสุ่มได้อะไร"): กลางจอ รูปกล่อง + ของที่ได้ทุกรายการ (รวมเบี้ย)
// แบบเดียวกับ gotStonePopup (ui/enhanceWindow.ts) · กดตกลง/คลิกนอกกรอบ/รอ 6 วิ = ปิด · server เป็นผู้สุ่ม ที่นี่แสดงผลเท่านั้น
import { ITEMS } from "../../../shared/items";
import type { ServerMsg } from "../../../shared/protocol";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const fmt = (n: number) => n.toLocaleString("en-US");
const icon = (item: string) => { const d = ITEMS[item]; return d?.icon ? `<img src="/sprites/items/${d.icon}-64.png" alt="" style="width:56px;height:56px;image-rendering:auto;filter:drop-shadow(0 0 8px rgba(255,220,120,.9))">` : ""; };

export function showBoxPopup(m: Extract<ServerMsg, { t: "box_open" }>) {
  if (typeof document === "undefined") return;
  document.getElementById("box-got")?.remove();
  const box = ITEMS[m.item];
  const rows = [
    ...(m.money > 0 ? [`<div class="bg-row"><img src="/ui/tower/tz-r-beeya.png" alt="" style="width:56px;height:56px"><b>เบี้ย ${fmt(m.money)}</b></div>`] : []),
    ...m.got.map((g) => `<div class="bg-row">${icon(g.item)}<b>${esc(ITEMS[g.item]?.name ?? g.item)} ×${fmt(g.count)}</b></div>`),
  ];
  const ov = document.createElement("div");
  ov.id = "box-got";
  ov.style.cssText = "position:fixed;inset:0;z-index:95;display:flex;align-items:center;justify-content:center;background:rgba(10,4,2,.45);font-family:var(--font-ui,Sarabun),sans-serif";
  ov.innerHTML = `<style>#box-got .bg-row{display:flex;align-items:center;gap:10px;justify-content:center;margin:4px 0}#box-got .bg-row b{font:700 17px/1.3 inherit;color:#3a1f14}</style>
  <div style="min-width:260px;max-width:calc(100vw - 32px);max-height:calc(100vh - 32px);overflow:auto;padding:18px 26px 16px;border-radius:14px;text-align:center;background:linear-gradient(#fff8e2,#f3dfae);border:3px solid #c08a2a;box-shadow:0 0 0 2px #6e3a0a,0 10px 30px rgba(0,0,0,.55),0 0 24px rgba(255,200,80,.5)">
    <div style="font:800 20px/1.2 inherit;color:#9a2a10;letter-spacing:.04em">เปิด${esc(box?.name ?? "กล่อง")}${m.n && m.n > 1 ? ` ×${m.n}` : ""}</div>
    ${box?.icon ? `<img src="/sprites/items/${box.icon}-64.png" alt="" style="width:72px;height:72px;margin:6px auto 2px;display:block">` : ""}
    <div style="font:600 14px/1.2 inherit;color:#7a4a20;margin-bottom:4px">ได้รับ</div>
    ${rows.join("") || '<div class="bg-row"><b>—</b></div>'}
    <button type="button" style="margin-top:12px;min-width:120px;height:38px;border-radius:19px;border:2px solid #8a5a10;background:linear-gradient(#fff3b0,#f2c24a 50%,#d38d14);color:#5a2a00;font:800 16px/1 inherit;cursor:pointer">ตกลง</button>
  </div>`;
  const close = () => { clearTimeout(t); ov.remove(); };
  const t = setTimeout(close, 6000);
  ov.addEventListener("click", (e) => { if (e.target === ov || (e.target as HTMLElement).tagName === "BUTTON") close(); });
  document.body.appendChild(ov);
}
