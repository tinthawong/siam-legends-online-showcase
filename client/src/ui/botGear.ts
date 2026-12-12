// ปุ่มตั้งค่าบอทติดข้างปุ่ม AUTO (ผู้เล่นแจ้ง 2026-11-02: ตั้งค่าบอทอยู่ไกล ต้องเข้าเมนูเพิ่มเติม)
// ปุ่ม AUTO ย้ายได้ (ลากจัด HUD / แถบสกิล / มือถือ) จึงไม่ฝังใน layout แต่วัดตำแหน่งปุ่ม AUTO แล้ววางตามทุกครั้ง
// กด = เหตุการณ์ open-bot-settings เดิม (main.ts เปิดหน้าต่างบอท)

const CSS = `
#bot-gear { position: fixed; z-index: 6; width: 30px; height: 30px; padding: 0; border-radius: 50%; border: 2px solid #f0c75a; cursor: pointer;
  background: #3a1a0c url(/ui/hud/coin-menu/bot_128.png) center / 84% no-repeat; box-shadow: 0 1px 4px rgba(0, 0, 0, 0.6); touch-action: manipulation; }
#bot-gear[hidden] { display: none; }
#bot-gear:active { transform: scale(0.92); }
#rest-quick { position: fixed; z-index: 6; width: 30px; height: 30px; padding: 0; border-radius: 50%; border: 2px solid #f0c75a; cursor: pointer;
  background: #1c2440; color: #ffe9a8; font: 700 12px/26px Pridi, serif; text-align: center; box-shadow: 0 1px 4px rgba(0, 0, 0, 0.6); touch-action: manipulation; }
#rest-quick[hidden] { display: none; }
#rest-quick:active { transform: scale(0.92); }
`;

export function mountBotGear(): void {
  const auto = document.getElementById("auto-btn");
  if (!auto || document.getElementById("bot-gear")) return;
  const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
  const b = document.createElement("button");
  b.id = "bot-gear"; b.type = "button"; b.title = "ตั้งค่าบอท"; b.setAttribute("aria-label", "ตั้งค่าบอท"); b.hidden = true;
  b.onclick = (e) => { e.stopPropagation(); document.dispatchEvent(new Event("open-bot-settings")); };
  document.body.appendChild(b);
  // ปุ่มพักจอข้างปุ่ม AUTO อีกฝั่ง (ผู้เล่นขอ 2026-11-06 "ขอปุ่มพักจอมาอยู่ข้างนอก เหมือนตั้งค่าบอท") = เหตุการณ์ start-screen-rest เดียวกับปุ่มในตั้งค่า
  const rb = document.createElement("button");
  rb.id = "rest-quick"; rb.type = "button"; rb.textContent = "Zz"; rb.title = "พักจอ"; rb.setAttribute("aria-label", "พักจอ"); rb.hidden = true;
  rb.onclick = (e) => { e.stopPropagation(); document.dispatchEvent(new Event("start-screen-rest")); };
  document.body.appendChild(rb);
  let last = "";
  const place = () => {
    const r = auto.getBoundingClientRect(), cs = getComputedStyle(auto);
    const show = r.width > 0 && cs.display !== "none" && cs.visibility !== "hidden" && !auto.closest("[hidden]");
    // มุมบนซ้ายของปุ่ม AUTO (ด้านในจอ): ไม่บังตัวปุ่ม ไม่ล้นขอบ
    const x = Math.max(4, Math.round(r.left - 18)), y = Math.max(4, Math.round(r.top - 14));
    const rx = Math.min(innerWidth - 34, Math.round(r.right - 12));   // มุมบนขวาของปุ่ม AUTO
    const key = show ? `${x},${y},${rx}` : "off";
    if (key === last) return;
    last = key; b.hidden = !show; rb.hidden = !show;
    if (show) { b.style.left = `${x}px`; b.style.top = `${y}px`; rb.style.left = `${rx}px`; rb.style.top = `${y}px`; }
  };
  place();
  window.setInterval(place, 400);   // ปุ่ม AUTO ถูกลาก/สลับ layout ได้ตลอด: วัดซ้ำถูก ๆ (getBoundingClientRect ตัวเดียว)
  addEventListener("resize", place);
}
