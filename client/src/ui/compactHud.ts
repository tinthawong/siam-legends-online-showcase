// HUD มือถือแบบกะทัดรัด (?compacthud) — โหลดแบบ dynamic import จาก main.ts · ใส่คลาส body.compact-hud ตามตัวตรวจมือถือ + วัดตำแหน่งการ์ดให้ CSS ใช้
// ตัวหน้าตาอยู่ที่ compactHud.css (ขึ้นต้นด้วย body.compact-hud ทุกกฎ) · ปิด = ถอดคลาส ทุกอย่างกลับเลย์เอาต์เดิม
import { isGmName } from "../../../shared/gm";
import "./compactHud.css";
import { compactHudActive, compactHudPhone } from "./compactHudFlag";

export interface CompactHud { active(): boolean; recompute(): void; destroy(): void }

export function mountCompactHud(search = location.search): CompactHud {
  const body = document.body, root = document.documentElement;
  const mq = matchMedia("(pointer: coarse)");   // ฟังการเปลี่ยนของตัวตรวจเดียวกับ detectDevice() เท่านั้น
  const cleanups: Array<() => void> = [];
  let raf = 0;

  const measure = () => {
    if (!body.classList.contains("compact-hud")) return;
    const hc = document.querySelector("#hud-card .hc");
    if (hc && hc.getClientRects().length) {
      const b = hc.getBoundingClientRect();
      root.style.setProperty("--ch-l", `${Math.round(b.left)}px`);
      root.style.setProperty("--ch-r", `${Math.round(b.right)}px`);
      root.style.setProperty("--ch-b", `${Math.round(b.bottom)}px`);
      root.style.setProperty("--ch-w", `${Math.round(b.width)}px`);
    }
  };
  const schedule = () => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; measure(); placeChat(); }); };

  const apply = () => {
    const on = compactHudActive(search, compactHudPhone());
    const was = body.classList.contains("compact-hud");
    if (on !== was) body.classList.toggle("compact-hud", on);
    if (!on) for (const p of ["--ch-l", "--ch-r", "--ch-b", "--ch-w"]) root.style.removeProperty(p);
    else measure();
    if (on !== was) window.dispatchEvent(new Event("resize"));   // กล้อง (ซูม) / เมนู / ปุ่มสกิล วางใหม่ตามโหมด
  };

  // แถบ EXP แคบใต้การ์ด: อ่านจากแถบ EXP เต็มจอเดิม (#xp-fill) ไม่คำนวณเอง · ข้อมูลอื่น (เช่น Drop) ไม่มีในเกม จึงไม่แสดง
  const exp = document.createElement("div"); exp.id = "ch-exp"; exp.setAttribute("aria-hidden", "true");
  exp.innerHTML = '<span class="ch-t">EXP</span><span class="ch-bar"><i class="ch-fill"></i></span>';
  document.body.appendChild(exp);
  const fill = exp.querySelector<HTMLElement>(".ch-fill")!, label = exp.querySelector<HTMLElement>(".ch-t")!;
  const syncExp = () => {
    const src = document.getElementById("xp-fill"); const w = src?.style.width || "0%";
    if (fill.style.width !== w) fill.style.width = w;
    const t = `EXP ${(parseFloat(w) || 0).toFixed(1)}%`; if (label.textContent !== t) label.textContent = t;
  };
  const moExp = new MutationObserver(syncExp);
  const watchExp = () => { const src = document.getElementById("xp-fill"); if (src && !(src as unknown as { __ch?: boolean }).__ch) { (src as unknown as { __ch?: boolean }).__ch = true; moExp.observe(src, { attributes: true, attributeFilter: ["style"] }); } syncExp(); };
  cleanups.push(() => { moExp.disconnect(); exp.remove(); });

  // แชทโปร่ง 4 บรรทัดล่าสุด: ฟังเหตุการณ์ `chatmsg` จาก chat.ts (ข้อความล้วน ไม่แตะแชทจริง) แสดงเฉพาะตอนแชทพับ (ปุ่ม #chat-coin ขึ้น) · EXP/ของที่ได้ไปอยู่ #chat-feed เดิม
  const CHAT_OVERLAY = false;   // แชทโปร่ง 4 บรรทัดลอยบนจอ: ปิดถาวรตามที่ผู้ใช้สั่ง (เปิดกลับได้ที่ค่านี้)
  const ov = document.createElement("div"); ov.id = "ch-chat"; ov.setAttribute("aria-hidden", "true"); document.body.appendChild(ov);
  const lines: Array<{ cls: string; text: string }> = [];
  const syncChat = () => {
    const coin = document.getElementById("chat-coin");
    const show = CHAT_OVERLAY && !!coin && !coin.hidden && lines.length > 0;   // ผู้ใช้สั่งเอาแชทโปร่งลอยบนจอมือถือออก (2026-10-12) — ดูแชทกดปุ่มแชทเอา
    ov.classList.toggle("show", show);
    if (!show) return;
    ov.replaceChildren(...lines.map((l) => { const d = document.createElement("div"); d.className = `cl ${l.cls}`; d.textContent = l.text; return d; }));
    placeChat();
  };
  // วางแชทโปร่งไม่ให้ซ้อนปุ่มกด: ลองตำแหน่งตามลำดับ (แนวนอน: กลางล่าง · แนวตั้ง: ข้างจอย) แล้วถอยไป "เหนือจอย" ชิดซ้าย — แต่ละที่ลดความกว้างให้หยุดก่อนปุ่มที่ขวางในช่วงความสูงของกล่องแชทจริง · ไม่มีที่กว้างพอ = ใช้ที่กว้างสุด
  const CHAT_GAP = 6, CHAT_MIN_W_PORTRAIT = 150, CHAT_MIN_W_LANDSCAPE = 180;
  const CTRL_SEL = "#joystick, #attack-btn, #auto-btn, .skill-btn, #status-bar";
  const ctrlRects = (): Array<[number, number, number, number]> => {
    const out: Array<[number, number, number, number]> = [];
    for (const e of Array.from(document.querySelectorAll(CTRL_SEL))) { if (!e.getClientRects().length) continue; const r = e.getBoundingClientRect(); if (r.width > 0 && r.height > 0) out.push([r.left, r.top, r.right, r.bottom]); }
    return out;
  };
  const clearChatPos = () => { for (const p of ["left", "bottom", "width", "max-width", "transform"]) ov.style.removeProperty(p); };
  let safeL = -1;   // วัดครั้งเดียว (probe ใส่ใน <html> ไม่ใช่ <body> เพราะ mo ด้านล่างเฝ้า childList ของ body — ห้ามให้การวัดกระตุ้นตัวเอง)
  const safeLeft = () => { if (safeL >= 0) return safeL; const p = document.createElement("div"); p.style.cssText = "position:fixed;left:0;top:0;width:env(safe-area-inset-left,0px);height:0;visibility:hidden"; root.appendChild(p); safeL = p.getBoundingClientRect().width; p.remove(); return safeL; };
  let chatSig = "";
  const placeChat = (force = false) => {
    if (!ov.classList.contains("show") || !body.classList.contains("compact-hud")) { if (chatSig) { chatSig = ""; clearChatPos(); } return; }
    const vw = innerWidth, vh = innerHeight, portrait = vh > vw;
    const obs = ctrlRects(); const sig = `${vw}x${vh}|${lines.map((l) => l.text.length).join(",")}|${obs.map((r) => r.map(Math.round).join(",")).join(";")}`;
    if (!force && sig === chatSig) return;
    clearChatPos();
    const safeB = Number.parseFloat(getComputedStyle(ov).bottom) || 40, edge = 8 + safeLeft();
    const joy = obs.find((r) => r[0] < vw * 0.45 && r[1] > vh * 0.4 && r[3] - r[1] > 60);   // จอยสติ๊ก (ใหญ่ล่างซ้าย)
    const maxW = portrait ? 280 : 360, minW = portrait ? CHAT_MIN_W_PORTRAIT : CHAT_MIN_W_LANDSCAPE;
    type Pos = { left: number; width: number; bottom: number };
    /** วางที่ (x เริ่ม/ศูนย์กลาง, bottom) → ลดความกว้างตามปุ่มที่ขวาง · null = ปุ่มคลุมจุดเริ่มอยู่ */
    const fit = (anchor: number, bottom: number, centered: boolean): Pos | null => {
      let lo = centered ? edge : anchor, hi = vw - edge, h = 0;
      for (let k = 0; k < 3; k++) {   // ความสูงกล่องขึ้นกับความกว้าง (ข้อความตัดบรรทัด) → วนวัดซ้ำ
        const w = Math.max(40, Math.min(maxW, hi - lo));
        ov.style.left = `${Math.round(centered ? Math.max(lo, Math.min(hi - w, (vw - w) / 2)) : lo)}px`; ov.style.bottom = `${Math.round(bottom)}px`; ov.style.width = `${Math.round(w)}px`; ov.style.transform = "none";
        h = ov.offsetHeight;
        const top = vh - bottom - h, bot = vh - bottom; lo = centered ? edge : anchor; hi = vw - edge;
        for (const o of obs) {
          if (!(o[3] > top && o[1] < bot)) continue;   // ไม่ซ้อนในแนวตั้ง
          const mid = centered ? vw / 2 : lo;
          if (o[0] <= mid && o[2] > mid && !centered) return null;   // ปุ่มคลุมจุดเริ่ม
          if (o[2] <= mid) lo = Math.max(lo, o[2] + CHAT_GAP); else hi = Math.min(hi, o[0] - CHAT_GAP);
        }
        if (hi - lo < 40) return null;
      }
      const w = Math.max(40, Math.min(maxW, hi - lo)), left = centered ? Math.max(lo, Math.min(hi - w, (vw - w) / 2)) : lo;
      return { left, width: w, bottom };
    };
    const cands: Array<() => Pos | null> = [];
    if (!portrait) cands.push(() => fit(vw / 2, safeB, true));
    if (joy) cands.push(() => fit(joy[2] + CHAT_GAP + 2, safeB, false));
    cands.push(() => fit(edge, joy ? vh - joy[1] + 4 : safeB, false));   // เหนือจอย ชิดซ้าย
    let best: Pos | null = null;
    for (const c of cands) { const p = c(); if (!p) continue; if (p.width >= minW) { best = p; break; } if (!best || p.width > best.width) best = p; }
    if (best) { ov.style.left = `${Math.round(best.left)}px`; ov.style.bottom = `${Math.round(best.bottom)}px`; ov.style.width = `${Math.round(best.width)}px`; ov.style.maxWidth = "none"; ov.style.transform = "none"; }
    else clearChatPos();
    chatSig = sig;
  };
  const onMsg = (e: Event) => {
    const m = (e as CustomEvent<{ ch?: string; text?: string; from?: { name?: string } }>).detail; if (!m || m.ch === "exp" || !m.text) return;
    lines.push({ cls: m.ch === "sys" ? "sys" : "", text: m.from?.name ? `${isGmName(m.from.name) ? "[GM] " : ""}${m.from.name}: ${m.text}` : m.text }); while (lines.length > 4) lines.shift();
    syncChat();
  };
  let chatCoin: Element | null = null;
  const moChat = new MutationObserver(syncChat);
  const watchChat = () => { const coin = document.getElementById("chat-coin"); if (coin && coin !== chatCoin) { chatCoin = coin; moChat.observe(coin, { attributes: true, attributeFilter: ["hidden"] }); } syncChat(); };
  window.addEventListener("chatmsg", onMsg); window.addEventListener("chatmodechange", syncChat);
  cleanups.push(() => { moChat.disconnect(); window.removeEventListener("chatmsg", onMsg); window.removeEventListener("chatmodechange", syncChat); ov.remove(); });

  const ro = new ResizeObserver(schedule);
  const watch = () => { const hc = document.querySelector("#hud-card .hc"); if (hc) ro.observe(hc); };
  const mo = new MutationObserver((recs) => {
    if (recs.every((r) => [...Array.from(r.addedNodes), ...Array.from(r.removedNodes)].every((n) => n instanceof HTMLElement && n.dataset.cbProbe === "1"))) return;   // div วัดขอบจอของแถบเมนู: ไม่นับ
    watch(); watchExp(); watchChat(); schedule();
  });
  mo.observe(document.body, { childList: true });
  window.addEventListener("resize", schedule);
  mq.addEventListener?.("change", apply);
  cleanups.push(() => { ro.disconnect(); mo.disconnect(); window.removeEventListener("resize", schedule); mq.removeEventListener?.("change", apply); });

  const chatTimer = window.setInterval(() => placeChat(), 500);   // ปุ่มสกิล/แดชถูกสร้าง/ย้ายทีหลัง (skillButtons.ts) → วางแชทใหม่ถ้าตำแหน่งปุ่มเปลี่ยน
  cleanups.push(() => clearInterval(chatTimer));
  watch(); watchExp(); watchChat(); apply();
  return {
    active: () => body.classList.contains("compact-hud"),
    recompute: measure,
    destroy() { cleanups.forEach((f) => f()); body.classList.remove("compact-hud"); },
  };
}
