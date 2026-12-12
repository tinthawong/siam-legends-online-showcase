// ปุ่มช่องเซิร์ฟเวอร์ "CHn ▾" ใต้มินิแมพ (กดแล้วขึ้นรายการช่อง เลือกเพื่อย้าย) — ตรรกะย้ายอยู่ที่ server (channel_switch)
// วางตำแหน่งตามกรอบมินิแมพจริงทุกครั้งที่ขนาด/ที่วางเปลี่ยน · มือถือที่ซ่อนมินิแมพ = วางมุมขวาบนใต้แถวเมนู
import { CHANNEL_COUNT, PK_CHANNEL, PK_EXP_MULT, PK_MIN_LEVEL, channelLabel, isPkChannel, roomCapOf } from "../../../shared/channelConfig";
import { getChannelCount, getMapChannelCount } from "./onlineTotal";
import { channelEnteredAt } from "../channel";

/** ย้ายช่องได้หลังเข้าแมพ/ช่องกี่ ms (เท่ากับที่ server กันกดถี่ 5 วิ) · กดไว้ก่อนได้ ย้ายให้เองเมื่อครบ (ผู้ใช้สั่ง 2026-10-30) */
const SWITCH_WAIT_MS = 5000;

const CSS = `
#ch-chip { position: fixed; z-index: 4; min-width: 64px; white-space: nowrap; min-height: 36px; padding: 0 12px; border-radius: 999px; border: 1px solid var(--gold, #e9b949); background: linear-gradient(180deg, var(--lacquer-2, #2a140e), var(--lacquer, #1a0d0a)); color: var(--gold-lite, #ffe39a); font: 600 13px var(--font, sans-serif); cursor: pointer; box-shadow: 0 3px 10px rgba(0,0,0,.5); -webkit-tap-highlight-color: transparent; touch-action: manipulation; }
#ch-chip:hover { filter: brightness(1.15); }
#ch-chip[hidden], #ch-pop[hidden] { display: none; }
#ch-pop { overflow-y: auto; overscroll-behavior: contain; position: fixed; z-index: 7; width: 270px; padding: 6px; border-radius: 8px; border: 2px solid var(--gold, #e9b949); outline: 1px solid var(--gold-deep, #9a6a1c); outline-offset: -5px; background: linear-gradient(180deg, var(--lacquer-2, #2a140e), var(--lacquer, #1a0d0a)); color: var(--ink, #fbf1dc); font-family: var(--font, sans-serif); box-shadow: 0 10px 28px rgba(0,0,0,.6); }
#ch-pop .t { padding: 2px 6px 6px; font-size: 12px; opacity: .8; text-align: center; }
#ch-pop button { display: flex; width: 100%; min-height: 44px; align-items: center; justify-content: space-between; margin: 3px 0; padding: 0 12px; border-radius: 6px; border: 1px solid var(--gold-deep, #9a6a1c); background: rgba(60,30,8,.85); color: inherit; font: inherit; font-size: 14px; cursor: pointer; touch-action: manipulation; }
#ch-pop button:hover:not(:disabled) { border-color: var(--gold, #e9b949); }
#ch-pop button.on { background: linear-gradient(var(--gold-lite, #ffe39a), var(--gold, #e9b949) 55%, var(--gold-deep, #9a6a1c)); color: #2b1d00; font-weight: 700; cursor: default; }
#ch-pop .cd { margin: 2px 0 6px; padding: 8px 10px; border-radius: 8px; background: #fff3d6; color: #5a3a00; font-size: 12px; line-height: 1.4; }
#ch-pop .cd b { display: block; font-size: 14px; }
#ch-pop button.quiet { justify-content: flex-start; gap: 6px; white-space: normal; text-align: left; line-height: 1.3; padding: 6px 12px; background: #e6f4ea; color: #1d3b26; border-color: #8cc79c; font-size: 13px; }
#ch-pop button.quiet b { color: #1f8a4c; }
#ch-pop .sh { margin: 8px 4px 2px; font-size: 12px; font-weight: 700; opacity: .85; }
#ch-pop .row { display: flex; align-items: center; gap: 8px; }
#ch-pop .lv { display: inline-flex; align-items: flex-end; gap: 2px; height: 14px; }
#ch-pop .lv i { width: 4px; background: rgba(255,255,255,.25); border-radius: 1px; }
#ch-pop .lv i:nth-child(1) { height: 6px; } #ch-pop .lv i:nth-child(2) { height: 10px; } #ch-pop .lv i:nth-child(3) { height: 14px; }
#ch-pop .d { font-size: 12px; font-weight: 700; }
#ch-pop .safe { font-size: 11px; opacity: .75; } #ch-pop .pk { font-size: 11px; color: #ff6b6b; font-weight: 700; }
#ch-pop button:disabled { opacity: .5; cursor: default; }
`;

/** ความหนาแน่นของช่อง (คนในแมพนี้ ÷ เกณฑ์: ลานบอสโลก = เพดานห้อง · แมพทั่วไป 30 คน) */
const density = (n: number, mapId: string): { lv: 1 | 2 | 3; text: string; color: string } => {
  const r = n / (/^world-boss-/.test(mapId) ? roomCapOf(mapId) : 30);
  return r < 0.4 ? { lv: 1, text: "น้อย", color: "#2fbf5f" } : r < 0.8 ? { lv: 2, text: "ปกติ", color: "#e0a020" } : { lv: 3, text: "หนาแน่น", color: "#e04848" };
};

export function mountChannelChip(deps: { current: () => number; switchTo: (ch: number) => void; mapId?: () => string }) {
  const st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
  const chip = document.createElement("button"); chip.type = "button"; chip.id = "ch-chip"; chip.setAttribute("aria-haspopup", "true"); chip.setAttribute("aria-expanded", "false"); chip.title = "เปลี่ยนช่องเซิร์ฟเวอร์";
  const pop = document.createElement("div"); pop.id = "ch-pop"; pop.hidden = true; pop.setAttribute("role", "menu");
  document.body.append(chip, pop);

  const paint = () => { const n = getMapChannelCount(deps.current()) ?? getChannelCount(deps.current()); chip.textContent = `${channelLabel(deps.current())}${n === null ? "" : ` · ${n} คน`} ▾`; };
  const place = () => {
    const mm = document.getElementById("minimap-wrap");
    const r = mm && mm.getClientRects().length ? mm.getBoundingClientRect() : null;
    const w = chip.offsetWidth || 70;
    if (r && r.width > 0) { chip.style.left = `${Math.round(r.left + r.width / 2 - w / 2)}px`; chip.style.top = `${Math.round(r.bottom + 12)}px`; chip.style.right = "auto"; }
    else { chip.style.left = "auto"; chip.style.right = "12px"; chip.style.top = "calc(70px + env(safe-area-inset-top))"; }   // มินิแมพซ่อน (มือถือ)
    if (!pop.hidden) { const c = chip.getBoundingClientRect(); const pw = Math.min(270, innerWidth - 12); pop.style.width = `${pw}px`; pop.style.left = `${Math.max(6, Math.min(innerWidth - pw - 6, c.left + c.width / 2 - pw / 2))}px`; pop.style.top = `${c.bottom + 6}px`; pop.style.maxHeight = `${Math.max(120, innerHeight - c.bottom - 18)}px`; }
  };
  const close = () => { pop.hidden = true; chip.setAttribute("aria-expanded", "false"); };
  let queued = 0;   // กดย้ายระหว่างรอ = ย้ายให้เองเมื่อครบเวลา
  const waitLeft = () => Math.max(0, SWITCH_WAIT_MS - (Date.now() - channelEnteredAt()));
  const go = (c: number) => {
    if (c === deps.current()) { queued = 0; close(); return; }
    if (waitLeft() > 0) { queued = c; render(); return; }
    queued = 0; close(); deps.switchTo(c);
  };
  const countOf = (c: number): { n: number | null; map: boolean } => { const m = getMapChannelCount(c); return m !== null ? { n: m, map: true } : { n: getChannelCount(c), map: false }; };
  const render = () => {
    const keepScroll = pop.scrollTop;   // รายการถูกสร้างใหม่ทุก 0.6 วิ (อัปเดตจำนวนคน/นับถอยหลัง) — จำตำแหน่งเลื่อน
    pop.replaceChildren();
    const cur = deps.current(), mapId = deps.mapId?.() ?? "", cap = roomCapOf(mapId), left = waitLeft();
    if (left > 0) {
      const d = document.createElement("div"); d.className = "cd";
      d.innerHTML = `<b>เปลี่ยน Channel ได้อีก ${Math.ceil(left / 1000)} วิ</b>${queued ? `จะย้ายไป ${channelLabel(queued)} ให้เองเมื่อครบ` : "เพิ่งเข้า Channel / แมพนี้ · กด Channel ไว้ก่อนได้ จะย้ายให้เองเมื่อครบ"}`;
      pop.appendChild(d);
    }
    const normal = Array.from({ length: CHANNEL_COUNT }, (_, i) => i + 1).filter((c) => !isPkChannel(c));
    const quiet = normal.filter((c) => c !== cur && (countOf(c).n ?? Infinity) < cap).sort((a, b) => (countOf(a).n ?? 0) - (countOf(b).n ?? 0))[0];
    if (quiet && countOf(quiet).n !== null) {
      const q = countOf(quiet), b = document.createElement("button"); b.type = "button"; b.className = "quiet";
      b.innerHTML = `เงียบสุด: <b>${channelLabel(quiet)}</b> ${q.map ? "แมพนี้" : "ทั้งเซิร์ฟ"} ${q.n} คน · กดเพื่อย้าย`;
      b.addEventListener("click", (e) => { e.stopPropagation(); go(quiet); });
      pop.appendChild(b);
    }
    const row = (c: number) => {
      const b = document.createElement("button"); b.type = "button"; b.setAttribute("role", "menuitem");
      const { n, map } = countOf(c), full = n !== null && n >= cap && c !== cur;
      if (c === cur) b.className = "on"; b.disabled = full;
      const dn = n === null ? null : density(n, mapId);
      const bars = dn ? `<span class="lv">${[1, 2, 3].map((k) => `<i${k <= dn.lv ? ` style="background:${dn.color}"` : ""}></i>`).join("")}</span><span class="d" style="color:${c === cur ? "inherit" : dn.color}">${dn.text}</span>` : "";
      const tag = isPkChannel(c) ? `<span class="pk">⚔ PK Lv.${PK_MIN_LEVEL}+ · x${PK_EXP_MULT}</span>` : `<span class="safe">ปลอดภัย</span>`;
      b.innerHTML = `<span class="row"><b>${channelLabel(c)}</b>${bars}${n === null ? "" : `<small>${n} คน${map ? "" : "*"}</small>`}${tag}</span><span>${c === cur ? "อยู่ที่นี่" : full ? "เต็ม" : queued === c ? "รอย้าย" : ""}</span>`;
      b.addEventListener("click", (e) => { e.stopPropagation(); if (!full) go(c); });
      pop.appendChild(b);
    };
    const sh = (t: string) => { const d = document.createElement("div"); d.className = "sh"; d.textContent = t; pop.appendChild(d); };
    sh("Channel ปกติ"); normal.forEach(row);
    if (!/^world-boss-/.test(mapId)) { sh("Channel PK (ตีผู้เล่นได้)"); [...Array.from({ length: CHANNEL_COUNT }, (_, i) => i + 1).filter(isPkChannel), PK_CHANNEL].forEach(row); }
    if (getMapChannelCount(1) === null) { const d = document.createElement("div"); d.className = "t"; d.textContent = "* จำนวนคนทั้งเซิร์ฟ (ยังไม่ได้ข้อมูลแมพนี้)"; pop.appendChild(d); }
    place();
    pop.scrollTop = keepScroll;
  };
  const open = () => { render(); pop.hidden = false; chip.setAttribute("aria-expanded", "true"); place(); };
  const tick = () => {
    if (queued && (queued === deps.current() || waitLeft() <= 0)) { const c = queued; queued = 0; if (c !== deps.current()) { close(); deps.switchTo(c); } }
    if (!pop.hidden) render();
  };
  chip.addEventListener("click", (e) => { e.stopPropagation(); if (pop.hidden) open(); else close(); });
  document.addEventListener("pointerdown", (e) => { if (!pop.hidden && !(e.target as Element).closest("#ch-pop, #ch-chip")) close(); }, true);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
  addEventListener("resize", place);
  paint(); place();
  const timer = setInterval(() => { paint(); tick(); if (pop.hidden) place(); }, 600);   // มินิแมพ/เลย์เอาต์ขยับ (เปิดตั้งค่าตำแหน่ง ฯลฯ) ก็ตามไปด้วย
  return { refresh() { paint(); place(); }, destroy() { clearInterval(timer); chip.remove(); pop.remove(); } };
}
