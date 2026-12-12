// ป้ายเวลาในเกม (ไอคอนช่วงวันของผู้ใช้ 2026-10-19): ไอคอน เช้า/กลางวัน/เย็น/กลางคืน + ชั่วโมง:นาที · วางใต้ปุ่มช่อง (CH) · เวลาเดียวกับระบบเช้า-ค่ำ (dayNight.gameHour)
import { gameHour } from "../dayNight";

const PH: { from: number; to: number; key: string; name: string }[] = [
  { from: 5, to: 8, key: "dawn", name: "เช้า" }, { from: 8, to: 16.5, key: "day", name: "กลางวัน" }, { from: 16.5, to: 19.5, key: "dusk", name: "เย็น" },
];
export const phaseOf = (h: number) => PH.find((p) => h >= p.from && h < p.to) ?? { key: "night", name: "กลางคืน" };

export function mountDayClock(): void {
  const st = document.createElement("style");
  st.textContent = `#day-clock{position:fixed;z-index:4;display:flex;align-items:center;gap:6px;height:30px;padding:0 10px 0 6px;border-radius:999px;border:1px solid var(--gold,#e9b949);background:rgba(30,10,5,.78);color:#ffe9b0;font:700 13px var(--font-ui,Sarabun,sans-serif);white-space:nowrap;pointer-events:none;font-variant-numeric:tabular-nums}
#day-clock img{width:22px;height:22px;object-fit:contain;image-rendering:pixelated}#day-clock small{font-weight:600;opacity:.85}
body.no-hud #day-clock{display:none}`;
  document.head.appendChild(st);
  const el = document.createElement("div"); el.id = "day-clock"; el.setAttribute("aria-label", "เวลาในเกม");
  const img = document.createElement("img"); img.alt = ""; const tx = document.createElement("span"); const nm = document.createElement("small");
  el.append(img, tx, nm); document.body.appendChild(el);
  let lastKey = "";
  const tick = () => {
    const h = gameHour(), p = phaseOf(h), hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
    if (p.key !== lastKey) { lastKey = p.key; img.src = `/ui/daytime/${p.key}.png`; nm.textContent = p.name; }
    tx.textContent = `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
    const ch = document.getElementById("ch-chip"), r = ch && !ch.hidden ? ch.getBoundingClientRect() : null;
    if (r && r.width > 0) { el.style.left = `${Math.round(r.left + r.width / 2 - el.offsetWidth / 2)}px`; el.style.top = `${Math.round(r.bottom + 6)}px`; el.style.right = "auto"; }
    else { el.style.left = "auto"; el.style.right = "12px"; el.style.top = "calc(110px + env(safe-area-inset-top))"; }
  };
  tick(); setInterval(tick, 1000);
}
