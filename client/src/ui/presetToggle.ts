// ปุ่มสลับพรีเซ็ต "ชุด 1 | ชุด 2" (อุปกรณ์ + สเตตัสทั้งชุด · ฟรี) ในหน้ากระเป๋า/อุปกรณ์/สเตตัส
// client ส่งแค่ความตั้งใจ { t: "preset_switch", to } · server ตรวจ/สลับ/แจ้งเหตุสลับไม่ได้ (notice ภาษาไทย) แล้วส่ง stats ที่มี preset กลับมา
// หน้าต่างบางแบบวาดเนื้อหาใหม่ทั้งก้อน (replaceChildren) จึงคอยแปะปุ่มกลับเองเมื่อหลุด (MutationObserver)
import { PRESET_COUNT, presetName } from "../../../shared/gearPreset";

const CSS = `
.pz-tog { position: absolute; left: 10px; top: 10px; z-index: 6; display: inline-flex; gap: 0; padding: 2px; border-radius: 999px; background: rgba(42, 14, 6, .82); border: 1px solid #c9922f; box-shadow: 0 2px 0 rgba(0,0,0,.35); font-family: Sarabun, sans-serif; pointer-events: auto; }
.pz-tog[hidden] { display: none; }
.pz-tog button { appearance: none; border: 0; margin: 0; min-width: 52px; height: 26px; padding: 0 10px; border-radius: 999px; background: transparent; color: #f2dca4; font-size: 13px; font-weight: 700; cursor: pointer; white-space: nowrap; }
.pz-tog button[aria-pressed="true"] { background: #f2b632; color: #5a1a0a; box-shadow: inset 0 -2px 0 #b07a12; }
.pz-tog button:disabled { opacity: .55; cursor: default; }
.pz-tog button:focus-visible { outline: 2px solid #fff3c4; outline-offset: 1px; }
.bd-wrap > .pz-tog { left: 14px; top: 6px; }
.bd-wrap.bd-land > .pz-tog { left: auto; right: calc(100% + 6px); top: 0; }
#equip-panel > .pz-tog { left: 8%; top: 5.2%; }
#stat-panel > .pz-tog { left: 4.2%; top: 3.2%; }
@media (max-height: 520px) and (min-width: 561px) { #equip-panel > .pz-tog { top: auto; bottom: 4.6%; left: 10%; } }   /* แนวนอนมือถือ: หน้าต่างอุปกรณ์เล็ก ปุ่มชนป้ายชื่อด้านบน → ย้ายลงแถบล่าง */
@media (max-width: 560px) {
  .pz-tog button { min-width: 44px; height: 24px; padding: 0 8px; font-size: 12px; }
  #equip-panel > .pz-tog { top: auto; bottom: 4.6%; left: 10%; }
  #stat-panel > .pz-tog { top: auto; bottom: 3px; left: 50%; transform: translateX(-50%); }
}
`;
let cssDone = false;
const TIP = "สลับอุปกรณ์ 8 ช่องและสเตตัสทั้งชุด (ฟรี · ไม่รวมปีกและชุดแต่งกาย)";

export interface PresetToggle { update(cur: number | undefined): void }

/** แปะปุ่มสลับลงหน้าต่างที่ให้มา (ไม่มี = ข้าม) · update(undefined) = ระบบปิด ซ่อนปุ่ม */
export function mountPresetToggle(hosts: (HTMLElement | null)[], onSwitch: (to: number) => void): PresetToggle {
  if (!cssDone) { cssDone = true; const st = document.createElement("style"); st.textContent = CSS; document.head.append(st); }
  let cur: number | undefined, waitUntil = 0;
  const groups: HTMLElement[] = [];
  const paint = () => {
    const busy = Date.now() < waitUntil;
    for (const g of groups) {
      g.hidden = cur === undefined;
      g.querySelectorAll<HTMLButtonElement>("button").forEach((b, i) => { b.setAttribute("aria-pressed", String(i === cur)); b.disabled = busy; });
    }
  };
  for (const host of hosts) {
    if (!host) continue;
    const g = document.createElement("div");
    g.className = "pz-tog"; g.setAttribute("role", "group"); g.setAttribute("aria-label", "ชุดอุปกรณ์และสเตตัส"); g.hidden = true;
    g.title = TIP;
    for (let i = 0; i < PRESET_COUNT; i++) {
      const b = document.createElement("button");
      b.type = "button"; b.textContent = presetName(i); b.title = TIP;
      b.onclick = (e) => {
        e.stopPropagation();
        if (cur === undefined || i === cur || Date.now() < waitUntil) return;
        waitUntil = Date.now() + 1500; paint(); setTimeout(paint, 1600);   // กันกดรัวระหว่างรอ server (server จำกัดความถี่เองอีกชั้น)
        onSwitch(i);
      };
      g.append(b);
    }
    groups.push(g);
    // กระเป๋าแบบใหม่ (ui/bagDesign.ts): แปะในกรอบ .bd-wrap (ตัว #bag ไม่รับคลิก และ layout() สร้างกรอบใหม่เมื่อเปลี่ยนโหมดจอ)
    const where = () => host.querySelector<HTMLElement>(":scope > .bd-wrap") ?? host;
    const attach = () => { const t = where(); if (g.parentElement !== t) t.append(g); if (t === host && getComputedStyle(host).position === "static") host.style.position = "relative"; };
    attach();
    new MutationObserver(() => { if (g.parentElement !== where()) attach(); }).observe(host, { childList: true });
  }
  return {
    update(c) {
      const next = typeof c === "number" && c >= 0 && c < PRESET_COUNT ? c : undefined;
      if (next !== cur) waitUntil = 0;   // server ตอบแล้ว (สลับสำเร็จ) = ปลดล็อกปุ่มทันที
      cur = next; paint();
    },
  };
}
