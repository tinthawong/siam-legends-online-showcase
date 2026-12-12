// สรุปโบนัสดรอป/การ์ด/เบี้ย (ผู้เล่นขอ "มีสรุปว่าเพิ่มกี่เปอร์เซ็นต์ คนจะได้รู้ว่าต้องใส่ของแบบไหน" · ผู้ใช้สั่ง 2026-11-21)
// เปิดจากปุ่มในหน้าสเตตัส → ส่ง drop_info → server ตอบค่าที่ใช้ในสูตรจริง ณ ตอนนี้ (server/src/MapRoom.ts dropInfoSend) · หน้านี้แสดงอย่างเดียว
// คลาสขึ้นต้น dpi- กันชน CSS ของเกม
import type { ClientMsg, DropInfoGroup, ServerMsg } from "../../../shared/protocol";

type DropInfoMsg = Extract<ServerMsg, { t: "drop_info" }>;
const CSS = `
.dpi-ov { position: fixed; inset: 0; z-index: 1300; display: flex; align-items: center; justify-content: center; background: #0007; padding: 12px; }
.dpi-box { width: min(440px, 100%); max-height: min(560px, calc(100dvh - 24px)); display: flex; flex-direction: column; background: #fbf3df; color: #3f150e; border: 2px solid #c99a3c; border-radius: 12px; box-shadow: 0 0 0 2px #5a1a10, 0 10px 30px #0008; font-family: var(--font, "Sarabun", sans-serif); }
.dpi-hd { display: flex; align-items: center; gap: 8px; padding: 10px 12px; background: #8e1f16; color: #fff3d6; border-radius: 9px 9px 0 0; }
.dpi-hd b { flex: 1; font-size: 16px; }
.dpi-x { width: 30px; height: 30px; border: 0; border-radius: 8px; background: #fff2; color: #fff; font-size: 18px; cursor: pointer; }
.dpi-bd { overflow-y: auto; overscroll-behavior: contain; padding: 10px 12px 12px; display: flex; flex-direction: column; gap: 10px; }
.dpi-g { background: #fffaf0; border: 1px solid #e6cf9c; border-radius: 10px; padding: 8px 10px; }
.dpi-gh { display: flex; align-items: baseline; gap: 8px; font-weight: 800; font-size: 14px; }
.dpi-gh span { flex: 1; }
.dpi-gh em { font-style: normal; font-size: 18px; color: #1f7a3a; }
.dpi-gh em.z { color: #9a8a74; }
.dpi-g ul { list-style: none; margin: 6px 0 0; padding: 0; font-size: 13px; }
.dpi-g li { display: flex; justify-content: space-between; gap: 8px; padding: 3px 0; border-top: 1px dashed #ead9b5; }
.dpi-g li b { color: #1f7a3a; }
.dpi-g p { margin: 6px 0 0; font-size: 12px; color: #7a5a40; }
.dpi-none { font-size: 12px; color: #9a8a74; margin-top: 4px; }
.dpi-notes { margin: 0; padding-left: 18px; font-size: 12px; color: #7a3a22; }
.dpi-wait { text-align: center; padding: 20px 0; color: #7a5a40; }
`;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const pct = (v: number) => `+${(Math.round(v * 100) / 100).toLocaleString("en-US")}%`;

export function groupHtml(g: DropInfoGroup): string {
  const rows = g.rows.map((r) => `<li><span>${esc(r.n)}</span><b>${pct(r.v)}</b></li>`).join("");
  return `<section class="dpi-g"><div class="dpi-gh"><span>${esc(g.title)}</span><em class="${g.total > 0 ? "" : "z"}">${pct(g.total)}</em></div>`
    + (rows ? `<ul>${rows}</ul>` : `<div class="dpi-none">ยังไม่มีของ/บัฟที่เพิ่มค่านี้</div>`) + (g.note ? `<p>${esc(g.note)}</p>` : "") + `</section>`;
}

export function mountDropInfo(send: (m: ClientMsg) => void): { open(): void; handle(m: DropInfoMsg): void } {
  let ov: HTMLDivElement | null = null, body: HTMLElement | null = null;
  const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && ov) { e.stopImmediatePropagation(); e.preventDefault(); close(); } };   // Esc ปิดหน้านี้ก่อน (ไม่ไปปิดหน้าสเตตัสข้างหลัง)
  const close = () => { ov?.remove(); ov = null; body = null; window.removeEventListener("keydown", onKey, true); };
  return {
    open() {
      if (!document.getElementById("dpi-css")) { const st = document.createElement("style"); st.id = "dpi-css"; st.textContent = CSS; document.head.append(st); }
      close();
      ov = document.createElement("div"); ov.className = "dpi-ov";
      ov.innerHTML = `<div class="dpi-box" role="dialog" aria-modal="true" aria-label="สรุปโบนัสดรอป"><div class="dpi-hd"><b>สรุปโบนัสดรอป</b><button type="button" class="dpi-x" aria-label="ปิด">✕</button></div><div class="dpi-bd"><div class="dpi-wait">กำลังโหลด…</div></div></div>`;
      body = ov.querySelector(".dpi-bd");
      ov.addEventListener("click", (e) => { if (e.target === ov || (e.target as HTMLElement).closest(".dpi-x")) close(); });
      document.body.append(ov);
      window.addEventListener("keydown", onKey, true);
      send({ t: "drop_info" });
    },
    handle(m) {
      if (!body) return;
      body.innerHTML = m.groups.map(groupHtml).join("") + (m.notes.length ? `<ul class="dpi-notes">${m.notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>` : "");
    },
  };
}
