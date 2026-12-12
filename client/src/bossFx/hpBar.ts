// หลอดเลือดบอสดันเจี้ยน (ใหญ่ กลางจอด้านบน) — DOM overlay อ่านอย่างเดียว: ค่าเลือดมาจาก server เท่านั้น
// เรียกจาก GameScene.drawHp (เลือดเปลี่ยน/เปลี่ยนร่าง) · ซ่อนเมื่อบอสตาย/ออกจากแมพ (resetBossFx)
const CSS_ID = "bossfx-hp-css";
const CSS = `
.bfx-hp{position:fixed;left:50%;top:calc(54px + env(safe-area-inset-top));transform:translateX(-50%);z-index:7;width:min(88vw,620px);pointer-events:none;font-family:Kanit,"Noto Sans Thai",sans-serif;filter:drop-shadow(0 3px 8px rgba(0,0,0,.6))}
.bfx-hp[hidden]{display:none}
.bfx-hp .bh-top{display:flex;justify-content:space-between;align-items:baseline;gap:10px;padding:0 6px 2px;color:#fff;text-shadow:0 1px 3px #000,0 0 6px #000}
.bfx-hp .bh-name{font-size:17px;font-weight:700;letter-spacing:.3px;color:#ffe9a8}
.bfx-hp .bh-form{font-size:13px;font-weight:600;color:#ffd0b8;white-space:nowrap}
.bfx-hp .bh-bar{position:relative;height:30px;border:3px solid #d7a94b;border-radius:6px;background:#1a0b0b;box-shadow:inset 0 0 0 2px #3b1411,0 0 0 1px #000;overflow:hidden}
.bfx-hp .bh-lag{position:absolute;inset:0 auto 0 0;width:100%;background:#f0d9a0;opacity:.85;transition:width .6s ease-out .25s}
.bfx-hp .bh-fill{position:absolute;inset:0 auto 0 0;width:100%;background:linear-gradient(180deg,#ff6b4d 0%,#d0291f 55%,#8d1410 100%);transition:width .15s linear}
.bfx-hp .bh-fill::after{content:"";position:absolute;inset:0 0 55% 0;background:linear-gradient(180deg,rgba(255,255,255,.35),rgba(255,255,255,0))}
.bfx-hp .bh-num{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:15px;font-weight:700;color:#fff;text-shadow:0 1px 3px #000,0 0 5px #000}
body.reduce-motion .bfx-hp .bh-lag,body.reduce-motion .bfx-hp .bh-fill{transition:none}
@media (max-width:560px){.bfx-hp .bh-bar{height:26px}.bfx-hp .bh-name{font-size:15px}.bfx-hp .bh-num{font-size:13px}}
`;

let root: HTMLDivElement | null = null;
let nameEl: HTMLElement, formEl: HTMLElement, fillEl: HTMLElement, lagEl: HTMLElement, numEl: HTMLElement;

function mount() {
  if (root) return;
  if (!document.getElementById(CSS_ID)) { const st = document.createElement("style"); st.id = CSS_ID; st.textContent = CSS; document.head.appendChild(st); }
  const r = document.createElement("div"); r.className = "bfx-hp"; r.setAttribute("aria-hidden", "true");
  r.innerHTML = `<div class="bh-top"><span class="bh-name"></span><span class="bh-form"></span></div><div class="bh-bar"><div class="bh-lag"></div><div class="bh-fill"></div><div class="bh-num"></div></div>`;
  document.body.appendChild(r);
  root = r;
  nameEl = r.querySelector(".bh-name")!; formEl = r.querySelector(".bh-form")!; fillEl = r.querySelector(".bh-fill")!; lagEl = r.querySelector(".bh-lag")!; numEl = r.querySelector(".bh-num")!;
}

/** แสดง/อัปเดตหลอดเลือดบอส · form = ร่างที่ 0.. จาก forms ทั้งหมด formsTotal */
export function showBossHp(name: string, form: number, formsTotal: number, hp: number, maxHp: number, label?: string | null) {
  mount();
  root!.hidden = false;
  const pct = Math.min(100, Math.max(0, (hp / Math.max(1, maxHp)) * 100));
  if (nameEl.textContent !== name) nameEl.textContent = name;
  const f = label ?? `ร่างที่ ${form + 1}/${formsTotal}`; if (formEl.textContent !== f) formEl.textContent = f;
  fillEl.style.width = `${pct}%`; lagEl.style.width = `${pct}%`;
  numEl.textContent = `${Math.max(0, Math.round(hp)).toLocaleString("en-US")} / ${Math.round(maxHp).toLocaleString("en-US")}  (${pct.toFixed(pct < 10 ? 1 : 0)}%)`;
}
export function hideBossHp() { if (root && !root.hidden) root.hidden = true; }
