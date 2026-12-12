// UI เควสฝั่ง client: แถบบทพูดคุย NPC (#qbar) · ลิ้นชักรายการเควส (#quest-panel) · ตัวติดตามเควส (#qtrack)
// ภาพ+พิกัดสัดส่วน 0–1 มาจาก client/public/ui/quest/*.json (ห้ามเดาตัวเลขเอง) — server ตัดสินทุกอย่าง ที่นี่แค่แสดงและเรียกฟังก์ชันที่ส่งเข้ามา
import BAR from "../../public/ui/quest/quest-layout.json";
import DRAWER from "../../public/ui/quest/drawer/quest-drawer-layout.json";
import { ITEMS } from "../../../shared/items";
import { NPCS, QUESTS, isComplete, progressOf, type QuestDef, type QuestLog } from "../../../shared/quests";

type R = { x: number; y: number; w: number; h: number };
const IMG = "/ui/quest/";
const hi = () => window.devicePixelRatio >= 1.5;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", parent?: HTMLElement) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  parent?.appendChild(e);
  return e;
};
const place = (e: HTMLElement, r: R) => {
  e.style.left = `${r.x * 100}%`; e.style.top = `${r.y * 100}%`; e.style.width = `${r.w * 100}%`; e.style.height = `${r.h * 100}%`;
};

export interface QuestUiDeps {
  log(): QuestLog;
  inv(item: string): number;
  /** ปุ่มของแถบบทพูด: เรียกฟังก์ชันเดิมของระบบ (รับ/ส่ง/ปิด/นำทาง) */
  accept(q: QuestDef): void;
  turnIn(q: QuestDef): void;
  navigate(q: QuestDef): void;
  detail(q: QuestDef): void;
  focus(id: string | null): void;
  openDrawer(): void;
}

export type BarMode = "offer" | "progress" | "done" | "idle" | "detail";

/** ข้อความเป้าหมายของเควส เช่น "ล่าปูนา" / "3/6" */
export function progressFrac(q: QuestDef, log: QuestLog, inv: (i: string) => number): { n: number; of: number; done: boolean } {
  const done = isComplete(q, log, inv) && q.type !== "talk" || (q.type === "talk" && q.id in log.active);
  if (q.type === "talk") return { n: done ? 1 : 0, of: 1, done };
  return { n: progressOf(q, log, inv), of: q.count, done };
}

/** ค่า safe-area (px) วัดจริงด้วยตัวตรวจ (env() อ่านใน JS ตรง ๆ ไม่ได้) */
const safeInsets = () => {
  const pr = document.createElement("div");
  pr.style.cssText = "position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)";
  document.body.appendChild(pr);
  const cs = getComputedStyle(pr), v = { t: parseFloat(cs.paddingTop) || 0, r: parseFloat(cs.paddingRight) || 0, b: parseFloat(cs.paddingBottom) || 0, l: parseFloat(cs.paddingLeft) || 0 };
  pr.remove();
  return v;
};
const hudRect = (id: string) => { const e = document.getElementById(id); if (!e || e.hidden) return null; const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 ? r : null; };
/** ซ้ายบนของลิ้นชัก/ตัวย่อ: left/top 8px + safe-area · ถ้ากรอบสถานะ/เมนูอยู่ซ้ายบนด้วย (มือถือ) เลื่อนลงใต้กลุ่มนั้น +8px เพื่อไม่ทับ */
const leftTop = () => {
  const sa = safeInsets(), H = window.innerHeight;
  let top = 8 + sa.t;
  const cluster = ["hud-status", "menu", "minimap-wrap", "tunic-test", "weapon-test", "pants-test"].map(hudRect).filter((r): r is DOMRect => !!r && r.top < H / 2 && r.left < 330);
  if (cluster.length) top = Math.max(top, Math.max(...cluster.map((r) => r.bottom)) + 8 + (hudRect("minimap-wrap") && !hudRect("tunic-test") ? 8 : 0));   // ป้ายชื่อแมพยื่นใต้มินิแมพ ~6px
  return { left: 8 + sa.l, top, sa };
};
let miniPick: string | null = null;   // เควสที่ตัวย่อแสดงอยู่ (ลิ้นชักเลื่อนเข้าแล้วเลือกแถวนี้)
/** เควสที่ตัวย่อแสดงอยู่ตอนนี้ (หน้าต่างเควสมือถือใช้เลือกแถวตอนเปิด) */
export const miniPickId = (): string | null => miniPick;

// ---------------------------------------------------------------- A) แถบบทพูด
const BAR_CAP = (BAR.placement as { maxWidthPx?: number }).maxWidthPx ?? 720;   // เพดานกว้าง (CSS px) จาก quest-layout.json
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const OBSTACLES = ["hud-status", "menu", "coin-menu", "chat", "chat-coin", "auto-btn", "attack-btn", "joystick", "skill-bar"];   // กรอบสถานะ + แถบเมนู + ปุ่มควบคุมล่าง: แถบบทพูดต้องไม่ทับ

export function createQuestBar(deps: QuestUiDeps) {
  const root = el("div"); root.id = "qbar"; root.hidden = true; root.setAttribute("aria-live", "polite");
  const bg = el("img", "qb-bg", root); bg.alt = ""; bg.draggable = false;
  const portrait = el("div", "qb-portrait", root); const canvas = el("canvas", "", portrait);
  const nameTab = el("div", "qb-name", root);
  const text = el("div", "qb-text", root);
  const next = el("span", "qb-next", root); next.textContent = "▾";
  const rewards = el("div", "qb-rewards", root);
  const expPill = el("div", "qb-pill", rewards), moneyPill = el("div", "qb-pill", rewards);
  const slots = [0, 1, 2].map(() => el("div", "qb-slot", rewards));
  const primary = el("button", "qb-btn qb-primary", root); primary.type = "button";
  const secondary = el("button", "qb-btn qb-secondary", root); secondary.type = "button";
  const rg = BAR.regions;
  const grow = (r: R, dx: number, dy: number): R => ({ x: r.x - dx, y: r.y - dy, w: r.w + 2 * dx, h: r.h + 2 * dy });   // dx/dy เป็นสัดส่วนความกว้าง/สูงของภาพแถบ (แถบกว้างกว่าสูง ~5 เท่า)
  place(portrait, rg.portrait); place(nameTab, rg.nameTab); place(text, rg.text);
  place(primary, rg.btnPrimary); place(secondary, rg.btnSecondary);
  place(expPill, rg.expPill); place(moneyPill, rg.moneyPill);
  rg.itemSlots.forEach((r, i) => place(slots[i], r));
  document.body.appendChild(root);

  let mode: BarMode = "idle", npc = "", quest: QuestDef | null = null, body = "";
  let pages: { t: string; gold?: boolean }[][] = [[]], page = 0, fs = 13;
  const mctx = document.createElement("canvas").getContext("2d")!;
  const seg = typeof Intl !== "undefined" && "Segmenter" in Intl ? new (Intl as unknown as { Segmenter: new (l: string, o: object) => { segment(s: string): Iterable<{ segment: string }> } }).Segmenter("th", { granularity: "word" }) : null;

  const closeBar = () => { root.hidden = true; document.body.classList.remove("qbar-hide-ctl"); };

  /** แบ่งบรรทัดด้วยความกว้างจริง (ตัดที่ขอบคำ/ช่องว่างก่อน คำยาวเกินช่องให้ตัดตัวอักษร) */
  const wrap = (s: string, maxW: number, weight = 400): string[] => {
    mctx.font = `${weight} ${fs}px Sarabun, Kanit, "Noto Sans Thai", system-ui, sans-serif`;
    const tokens = seg ? [...seg.segment(s)].map((x) => x.segment) : s.split(/(\s+)/).filter(Boolean);
    const lines: string[] = [];
    let cur = "";
    const push = () => { if (cur.trim()) lines.push(cur.trimEnd()); cur = ""; };
    for (const tk of tokens) {
      if (mctx.measureText(cur + tk).width <= maxW) { cur += tk; continue; }
      push();
      if (mctx.measureText(tk).width <= maxW) { cur = tk.trimStart(); continue; }
      for (const ch of tk) {   // คำเดียวยาวเกินช่อง: ตัดตัวอักษร
        if (mctx.measureText(cur + ch).width > maxW) push();
        cur += ch;
      }
    }
    push();
    return lines;
  };

  /** ขนาด/ตำแหน่งแถบ: กว้าง = min(0.92·W, 0.34·H·aspect, เพดานพิกเซล) · เว้นล่างพ้นแถบ EXP + 6px · ไม่ทับกรอบสถานะ/ปุ่มควบคุม
   *  (ทับ: จอสัมผัส = ซ่อนปุ่มควบคุมล่างขณะแถบเปิด · คอม = ลดความกว้างให้พอดีช่องว่าง ไม่ต่ำกว่า 420px ถ้าไม่พอ = เลื่อนแถบขึ้นเหนือ HUD) */
  const fit = () => {
    const W = window.innerWidth, H = window.innerHeight, P = BAR.placement;
    document.body.classList.remove("qbar-hide-ctl");
    const expEl = document.getElementById("hud-exp");
    const bottom0 = (expEl && !expEl.hidden ? expEl.getBoundingClientRect().height : 0) + 6;
    const obs = OBSTACLES.map((id) => document.getElementById(id)).filter((e): e is HTMLElement => !!e && !e.hidden)
      .map((e) => ({ id: e.id, r: e.getBoundingClientRect() })).filter((o) => o.r.width > 1 && o.r.height > 1);
    let w = Math.min(P.maxWidthFracOfScreen * W, P.maxHeightFracOfScreen * H * BAR.aspect, BAR_CAP), bottom = bottom0;
    // ลิ้นชักเควสเปิดอยู่: แถบชิดขวา ขอบซ้ายแถบ >= ขอบขวาลิ้นชัก + 8px และกว้างไม่เกินพื้นที่ที่เหลือ (ที่เหลือน้อยกว่า 320px = วางกลางจอตามเดิม)
    const dr = hudRect("quest-panel");
    const sa = safeInsets();
    let alignRight = false;
    if (dr) { const avail = W - 8 - sa.r - (dr.right + 8); if (avail >= 320) { w = Math.min(w, avail); alignRight = true; } }
    const spanOf = (ww: number): [number, number] => alignRight ? [W - 8 - sa.r - ww, W - 8 - sa.r] : [W / 2 - ww / 2, W / 2 + ww / 2];
    const hit = (list: typeof obs, ww: number, bb: number) => {
      const hh = ww / BAR.aspect, top = H - bb - hh, bot = H - bb, [sl, sr] = spanOf(ww);
      return list.filter((o) => o.r.bottom > top && o.r.top < bot && o.r.right > sl && o.r.left < sr);
    };
    const side = obs.filter((o) => o.id !== "menu");   // ลดความกว้าง/ซ่อนได้เฉพาะกรอบสถานะและปุ่มควบคุม · แถบเมนูอยู่ติดกรอบสถานะ ถ้าทับให้ยกแถบขึ้นเหนือ
    let hideCtl = false;
    if (hit(side, w, bottom).length) {
      if (window.matchMedia?.("(pointer: coarse)").matches) hideCtl = true;   // จอสัมผัส: ซ่อนจอยสติ๊ก/โจมตี/สกิล/AUTO ขณะแถบเปิด
      else {
        const hh = w / BAR.aspect, top = H - bottom - hh, bot = H - bottom;
        const band = side.filter((o) => o.r.bottom > top && o.r.top < bot);
        const leftMax = Math.max(0, ...band.filter((o) => o.r.right <= W / 2).map((o) => o.r.right));
        const rightMin = Math.min(W, ...band.filter((o) => o.r.left >= W / 2).map((o) => o.r.left));
        const avail = 2 * Math.min(W / 2 - leftMax, rightMin - W / 2) - 16;
        if (avail >= 420) w = Math.min(w, avail);                              // พอดีช่องว่างระหว่างสองฝั่ง (ไม่ต่ำกว่า 420px)
      }
    }
    if (hideCtl) document.body.classList.add("qbar-hide-ctl");
    const ctl = ["auto-btn", "attack-btn", "joystick", "skill-bar"];
    const rest = hit(obs.filter((o) => !(hideCtl && ctl.includes(o.id))), w, bottom);
    if (rest.length) bottom = H - Math.min(...rest.map((o) => o.r.top)) + 6;   // ยังทับ (ที่ว่างไม่พอ/แถบเมนู): ยกแถบขึ้นเหนือ HUD ไม่บังกรอบสถานะ
    return { w, h: w / BAR.aspect, bottom, alignRight, rightPx: 8 + sa.r };
  };

  const layout = () => {
    const { w, h, bottom, alignRight, rightPx } = fit();
    root.style.width = `${w}px`; root.style.height = `${h}px`; root.style.bottom = `${Math.round(bottom)}px`;
    if (alignRight) { root.style.left = "auto"; root.style.right = `${rightPx}px`; root.style.transform = "none"; }
    else { root.style.left = "50%"; root.style.right = "auto"; root.style.transform = "translateX(-50%)"; }
    fs = clamp(BAR.textStyle.fontSizeFracOfBarHeight * h, 12, 16);          // CSS px แบบ clamp ไม่โตตามแถบบนจอใหญ่
    root.style.setProperty("--qb-fs", `${fs}px`);
    root.style.setProperty("--qb-s", `${clamp(0.085 * h, 12, 16)}px`);
    // ปุ่ม: พื้นที่กด >= 44px ขยายโดยไม่ซ้อนกัน (ขยายขึ้น/ลงตามที่ว่าง แล้วแบ่งช่องว่างกลางครึ่งละครึ่ง)
    const rp = rg.btnPrimary, rs = rg.btnSecondary;
    const p0 = rp.y * h, p1 = (rp.y + rp.h) * h, s0 = rs.y * h, s1 = (rs.y + rs.h) * h, gap = Math.max(0, s0 - p1);
    const setPad = (b: HTMLElement, up: number, down: number) => { b.style.setProperty("--pu", `${Math.max(0, up)}px`); b.style.setProperty("--pd", `${Math.max(0, down)}px`); };
    if (secondary.hidden) { const need = Math.max(0, 44 - (p1 - p0)) / 2; setPad(primary, need, need); }
    else {
      const needP = Math.max(0, 44 - (p1 - p0)), needS = Math.max(0, 44 - (s1 - s0));
      const pUp = Math.min(needP, p0 + 12), pDown = Math.min(needP - pUp, gap / 2);
      const sDown = Math.min(needS, h - s1 + 12), sUp = Math.min(needS - sDown, gap / 2);
      setPad(primary, pUp, pDown); setPad(secondary, sUp, sDown);
    }
    // ช่องบทพูด: เว้นบนให้พ้นก้นแท็บชื่อ +4px (แท็บทับแนวบนของช่อง) · เว้นข้างตามสเปก
    const tw = rg.text.w * w, th = rg.text.h * h, padPx = BAR.textStyle.paddingFracOfTextBox * tw;
    const tabBottom = (rg.nameTab.y + rg.nameTab.h) * h, padTop = Math.max(0, tabBottom + 4 - rg.text.y * h);
    text.style.padding = `${padTop}px ${padPx}px 0`;
    return { maxW: tw - 2 * padPx, lines: Math.max(1, Math.floor((th - padTop) / (fs * BAR.textStyle.lineHeight) + 0.02)) };
  };

  const paginate = () => {
    const { maxW, lines } = layout();
    const all: { t: string; gold?: boolean }[] = [];
    if (quest && mode !== "idle") all.push(...wrap(quest.name, maxW, 700).slice(0, 1).map((t) => ({ t, gold: true })));   // ชื่อเควส = บรรทัดแรก (ทอง 700)
    all.push(...wrap(body, maxW).map((t) => ({ t })));
    pages = [];
    for (let i = 0; i < all.length; i += lines) pages.push(all.slice(i, i + lines));
    if (!pages.length) pages = [[]];
    page = Math.min(page, pages.length - 1);
  };

  const fmt = (n: number) => n.toLocaleString("th-TH");
  const drawPortrait = () => {
    const box = portrait.getBoundingClientRect(), s = Math.max(1, Math.round(Math.min(box.width, box.height) * (window.devicePixelRatio || 1)));
    canvas.width = s; canvas.height = s; canvas.style.width = "100%"; canvas.style.height = "100%";
    const g = canvas.getContext("2d")!;
    g.clearRect(0, 0, s, s);
    g.save(); g.beginPath(); g.arc(s / 2, s / 2, s / 2, 0, Math.PI * 2); g.clip();
    g.fillStyle = "#2d2117"; g.fillRect(0, 0, s, s);
    const n = NPCS[npc];
    const letter = () => { g.fillStyle = "#e9c76a"; g.font = `700 ${s * 0.5}px Sarabun, Kanit, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText((n?.name ?? "?").charAt(0), s / 2, s / 2); };
    if (!n) { letter(); g.restore(); return; }
    const img = new Image();
    img.onload = () => {   // ตัดวงกลมจากหัว NPC (ครึ่งบนของเฟรมแรก ท่ายืน)
      const side = Math.min(img.width, img.height * 0.62);
      g.imageSmoothingEnabled = false;
      g.drawImage(img, (img.width - side) / 2, 0, side, side, 0, 0, s, s);
      g.restore();
    };
    img.onerror = () => { letter(); g.restore(); };
    img.src = `/sprites/${n.sprite}/idle_0.png`;
  };

  /** แถวรางวัล: เควสที่เสนอ/พร้อมส่งแสดงตั้งแต่หน้าแรก (ไอคอน 16px + ตัวเลข ไม่ใส่หน่วย) ช่องที่ไม่ใช้ถูกแผ่นสีพื้นปิดทับ */
  const renderRewards = () => {
    const show = !!quest && (mode === "offer" || mode === "done");
    rewards.hidden = !show;
    const r = show && quest ? quest.reward : null;
    const unusedPills = [true, true], unusedSlots = [true, true, true];
    const pill = (p: HTMLElement, icon: string, v: number, k: number) => {
      p.replaceChildren();
      unusedPills[k] = !v;
      if (!v) return;
      if (p.getBoundingClientRect().height >= 16) {
        const im = el("img", "", p); im.alt = ""; im.draggable = false;
        if (icon === "exp") { im.width = 39; im.height = 14; im.src = "/ui/exp-label/exp-label-14.png"; }   // ป้าย EXP เขียว (เหมือนตัวเลขที่เด้งบนจอ)
        else { im.width = 16; im.height = 16; im.src = `${IMG}icons/${icon}-16.png`; }
      }
      const t = el("span", "", p); t.textContent = fmt(v);
    };
    pill(expPill, "exp", r?.exp ?? 0, 0);
    pill(moneyPill, "money", r?.money ?? 0, 1);
    const items = r?.items ?? [];
    slots.forEach((s, i) => {
      s.replaceChildren(); s.hidden = i >= items.length || !r;
      unusedSlots[i] = s.hidden;
      if (s.hidden || !r) return;
      if (i === 2 && items.length > 3) { s.textContent = `+${items.length - 2}`; return; }
      const def = ITEMS[items[i].item];
      const px = s.getBoundingClientRect().width >= 36 ? 32 : 16;
      if (def?.icon) {
        const im = el("img", "", s); im.alt = def.name; im.draggable = false; im.width = px; im.height = px;
        im.src = `/sprites/items/${def.pixel ? `${def.icon}-32` : `${def.icon}-${px === 32 ? 64 : 16}`}.png`;   // ภาพพิกเซล 32×32 ใช้ -32 (ย่อ 2:1 เป็น 16)
        if (def.pixel) im.style.imageRendering = "pixelated";
      } else s.textContent = def?.name ?? "";
      if (items[i].count > 1) { const c = el("span", "qb-n", s); c.textContent = `×${items[i].count}`; }
    });
    return { slots: unusedSlots, pills: unusedPills };
  };

  const render = () => {
    const last = page === pages.length - 1;
    text.replaceChildren();
    for (const ln of pages[page] ?? []) { const d = el("div", ln.gold ? "qb-gold" : "", text); d.textContent = ln.t; }
    next.hidden = last;                                    // ▾ เฉพาะหน้าที่ยังมีต่อ
    nameTab.textContent = NPCS[npc]?.name ?? "";           // แท็บ = ชื่อ NPC อย่างเดียว
    const q = quest;
    // ปุ่มรอง: มีตามสถานะ (แสดงทุกหน้า) ไม่มี = แผ่นสีพื้นปิดช่อง · ปุ่มหลัก: ยังมีต่อ = "ถัดไป" หน้าสุดท้าย = ตามสถานะ
    const sec = mode === "offer" ? "ไว้ก่อน" : (mode === "done" || mode === "detail") && q ? "ปิด" : null;
    secondary.hidden = !sec;
    if (sec) { secondary.textContent = sec; secondary.onclick = closeBar; }
    if (!last) { primary.textContent = "ถัดไป"; primary.onclick = () => { page++; render(); }; }
    else if (mode === "offer" && q) { primary.textContent = "รับเควส"; primary.onclick = () => { closeBar(); deps.accept(q); }; }
    else if (mode === "done" && q) { primary.textContent = "ส่งเควส"; primary.onclick = () => { closeBar(); deps.turnIn(q); }; }
    else if (mode === "detail" && q) { primary.textContent = "นำทาง"; primary.onclick = () => { closeBar(); deps.navigate(q); }; }
    else { primary.textContent = "ปิด"; primary.onclick = closeBar; }
    layout();
    const un = renderRewards();
    refreshBg({ slots: un.slots, pills: un.pills, sec: !sec });
  };

  text.onclick = () => { if (page < pages.length - 1) { page++; render(); } };
  window.addEventListener("resize", () => { if (!root.hidden) { paginate(); render(); drawPortrait(); } });
  const qp = document.getElementById("quest-panel");   // ลิ้นชักเปิด/พับ: จัดตำแหน่งแถบใหม่ (ชิดขวาลิ้นชัก / กลับกลางจอ)
  if (qp) new MutationObserver(() => { if (!root.hidden) { paginate(); render(); drawPortrait(); } }).observe(qp, { attributes: true, attributeFilter: ["hidden"] });
  // ภาพแถบวาดช่องรางวัล/ปุ่มรองไว้ครบ: ช่องที่ไม่ใช้ถูก "ลบ" ออกจากภาพพื้นเอง — เขียนทับพื้นที่ช่อง (+ขอบเผื่อให้คลุมเส้นทอง) ด้วยคอลัมน์พิกเซล 1px
  // จากจุดว่างข้างช่อง (ช่วงความสูงเดียวกัน) ยืดตามแนวนอน คัดลอกทั้งสีและความโปร่งใส จึงกลมกลืนกับพื้นแถบแม้พื้นโปร่งแสง (วางแผ่นทึบทับจะเห็นขอบ)
  const orig = new Image();
  const bgCache = new Map<string, string>();
  let bgKey = "", origReady = false, pendingUnused: { slots: boolean[]; pills: boolean[]; sec: boolean } | null = null;
  const buildBg = (un: { slots: boolean[]; pills: boolean[]; sec: boolean }): string | null => {
    try {
      const c = document.createElement("canvas"); c.width = orig.naturalWidth; c.height = orig.naturalHeight;
      const g = c.getContext("2d"); if (!g) return null;
      g.drawImage(orig, 0, 0);
      const src = g.getImageData(0, 0, c.width, c.height);   // ต้นฉบับ (อ่านคอลัมน์จากตรงนี้ ไม่ปนกับที่ลบไปแล้ว)
      const colCanvas = document.createElement("canvas"); const cg = colCanvas.getContext("2d")!;
      const erase = (reg: R, dx: number, dy: number, colFx: number) => {
        const x0 = Math.max(0, Math.floor((reg.x - dx) * c.width)), x1 = Math.min(c.width, Math.ceil((reg.x + reg.w + dx) * c.width));
        const y0 = Math.max(0, Math.floor((reg.y - dy) * c.height)), y1 = Math.min(c.height, Math.ceil((reg.y + reg.h + dy) * c.height));
        const cx = Math.min(c.width - 1, Math.max(0, Math.round(colFx * c.width)));
        colCanvas.width = 1; colCanvas.height = y1 - y0;
        const col = cg.createImageData(1, y1 - y0);
        for (let y = y0; y < y1; y++) for (let k = 0; k < 4; k++) col.data[(y - y0) * 4 + k] = src.data[(y * c.width + cx) * 4 + k];
        cg.putImageData(col, 0, 0);
        g.clearRect(x0, y0, x1 - x0, y1 - y0);
        g.drawImage(colCanvas, 0, 0, 1, y1 - y0, x0, y0, x1 - x0, y1 - y0);
      };
      const sl = rg.itemSlots, pe = rg.expPill, pm = rg.moneyPill, bs = rg.btnSecondary;
      sl.forEach((r0, i) => { if (un.slots[i]) erase(r0, 0.006, 0.014, (sl[0].x + sl[0].w + sl[1].x) / 2); });
      if (un.pills[0]) erase(pe, 0.003, 0.012, (pe.x + pe.w + pm.x) / 2);
      if (un.pills[1]) erase(pm, 0.003, 0.012, (pe.x + pe.w + pm.x) / 2);
      if (un.sec) erase(bs, 0.004, 0.012, bs.x - 0.012);
      return c.toDataURL("image/png");
    } catch { return null; }   // อ่านพิกเซลไม่ได้: ใช้ภาพเดิม (ช่องว่างยังเห็น)
  };
  const refreshBg = (un: { slots: boolean[]; pills: boolean[]; sec: boolean }) => {
    if (!origReady) { pendingUnused = un; return; }
    const key = `${un.slots.map(Number).join("")}|${un.pills.map(Number).join("")}|${Number(un.sec)}`;
    if (key === bgKey) return;
    bgKey = key;
    if (!un.slots.some(Boolean) && !un.pills.some(Boolean) && !un.sec) { bg.src = orig.src; return; }
    let url = bgCache.get(key);
    if (!url) { url = buildBg(un) ?? orig.src; bgCache.set(key, url); }
    bg.src = url;
  };
  orig.onload = () => { origReady = true; if (pendingUnused) refreshBg(pendingUnused); };
  orig.src = IMG + (hi() ? "quest-bar@2x.webp" : "quest-bar.webp");
  bg.src = orig.src;

  return {
    isOpen: () => !root.hidden,
    hide: closeBar,
    /** เปิดแถบ: mode = สถานะ, body = ข้อความ (ไม่มีเควส = ข้อความทั่วไป) */
    show(m: BarMode, npcId: string, q: QuestDef | null, bodyText: string) {
      mode = m; npc = npcId; quest = q; body = bodyText; page = 0;
      root.hidden = false;
      paginate(); render(); drawPortrait();
    },
  };
}

// ---------------------------------------------------------------- B) ลิ้นชักรายการเควส
export function createQuestDrawer(root: HTMLElement, deps: QuestUiDeps) {
  root.classList.add("qdrawer");
  const bg = el("img", "qd-bg", root); bg.alt = ""; bg.draggable = false;
  // ไม่มีเควส = ภาพ quest-drawer-empty (ไม่มีแผ่นแถวและรางเลื่อน) · มีเควส = quest-drawer
  const DIR = IMG + "drawer/";
  const imgFull = DIR + (hi() ? "quest-drawer@2x.webp" : "quest-drawer.webp"), imgEmpty = DIR + (hi() ? "quest-drawer-empty@2x.webp" : "quest-drawer-empty.webp");
  new Image().src = imgEmpty;   // โหลดล่วงหน้า สลับแล้วไม่กะพริบ
  bg.src = imgEmpty;
  const head = el("div", "qd-head", root); head.textContent = "เควส";
  place(head, DRAWER.regions.header);
  const closeBtn = el("button", "panel-close qd-close", root); closeBtn.type = "button"; closeBtn.setAttribute("aria-label", "พับเก็บ"); closeBtn.textContent = "‹";   // ปุ่มวงกลมหัวแถบ = พับเก็บ (เครื่องหมาย ‹ วาดด้วยโค้ด)
  place(closeBtn, DRAWER.regions.closeButton);
  const sel = el("img", "qd-sel", root); sel.alt = ""; sel.draggable = false; sel.hidden = true;
  sel.src = DIR + (hi() ? "quest-row-selected@2x.webp" : "quest-row-selected.webp");
  // สถานะว่าง (emptyState ในไฟล์พิกัด): ไอคอน ! (สเกลจำนวนเต็ม) → ห่าง 8px → ชื่อ → ข้อความ วางกึ่งกลางพื้นที่ region ยกขึ้น 6% · แตะ = ชี้ NPC ที่มี !
  const ES = DRAWER.emptyState;
  const empty = el("div", "qd-empty", root); empty.setAttribute("role", "button");
  const emptyIcon = el("canvas", "qd-empty-ic", empty);
  const emptyTitle = el("div", "qd-empty-t", empty); emptyTitle.textContent = ES.title.text;
  const emptyBody = el("div", "qd-empty-b", empty); emptyBody.textContent = ES.body.text;
  empty.style.left = `${ES.region.x * 100}%`; empty.style.width = `${ES.region.w * 100}%`;
  empty.style.top = `${(ES.region.y + ES.region.h * 0.5 - ES.region.h * 0.06) * 100}%`;   // ศูนย์กลางพื้นที่ ยกขึ้น 6% (ของความสูงพื้นที่)
  emptyTitle.style.cssText = `font-weight:700;font-size:${ES.title.sizePx}px;color:${ES.title.color}`;
  emptyBody.style.cssText = `font-weight:400;font-size:${ES.body.sizePx}px;color:${ES.body.color};width:${ES.body.maxWidthFrac * 100}%;text-align:${ES.body.align};line-height:${ES.body.lineHeight}`;
  empty.onclick = () => {
    // มี NPC ที่มี "!" ในแมพนี้ (ป้ายนำทางเป็นชนิด offer) = ล้างโฟกัสให้ลูกศรชี้ NPC นั้น แล้วปิดลิ้นชักให้เห็นลูกศร · ไม่มี = ไม่ทำอะไร
    const g = document.getElementById("quest-guide");
    if (!g || g.hidden || g.dataset.kind !== "offer") return;
    deps.focus(null);
    closeBtn.click();
  };
  const rowEls = DRAWER.regions.rows.map((r) => {
    const row = el("div", "qd-row", root); place(row, r.plate);
    const icon = el("canvas", "qd-ic", root); place(icon, r.icon);
    const title = el("div", "qd-title", root); place(title, r.titleArea);
    const track = el("div", "qd-track", root); place(track, r.progressTrack);
    const fill = el("div", "qd-fill", track);
    const cnt = el("div", "qd-cnt", root); place(cnt, { x: r.titleArea.x, y: r.titleArea.y + r.titleArea.h * 0.5, w: r.titleArea.w, h: r.titleArea.h * 0.5 });
    return { row, icon, title, track, fill, cnt, plate: r.plate };
  });
  const sTrack = el("div", "qd-scroll", root); place(sTrack, DRAWER.regions.scrollTrack);
  const thumb = el("div", "qd-thumb", sTrack);

  let top = 0, selected: string | null = null, quests: QuestDef[] = [];
  const markImgs: Record<string, HTMLImageElement> = {};
  let rerender = () => {};
  const loadMark = (k: string, file: string) => { const im = new Image(); im.onload = () => rerender(); im.src = `${IMG}marks/${file}`; markImgs[k] = im; };
  loadMark("progress", "npc-mark-progress.png"); loadMark("ready", "npc-mark-ready.png"); loadMark("offer", "npc-mark-offer.png"); loadMark("offerL", "npc-mark-offer@L.png");
  loadMark("progressL", "npc-mark-progress@L.png"); loadMark("readyL", "npc-mark-ready@L.png");

  /** ซ้ายบน left/top 8px (+safe-area · ใต้กรอบสถานะ/เมนูถ้าอยู่ซ้ายบน) · สูง = min(0.9·H, ขอบบนกรอบสถานะซ้ายล่าง − top − 8, 560) กว้างตาม aspect ไม่เกิน 300 */
  const layout = () => {
    const H = window.innerHeight, cap = DRAWER.placement;
    const lt = leftTop();
    const exp = hudRect("hud-exp"), st = hudRect("hud-status");
    let limit = H - (exp ? exp.height : 0) - 8;                         // ไม่ทับแถบ EXP ล่างสุด
    if (st && st.top >= H / 2) limit = Math.min(limit, st.top - 8);      // กรอบสถานะซ้ายล่าง (คอม): ขอบบนกรอบ − 8
    const h = Math.max(160, Math.min(0.9 * H, limit - lt.top, cap.maxHeightPx, cap.maxWidthPx / DRAWER.aspect)), w = h * DRAWER.aspect;
    root.style.height = `${h}px`; root.style.width = `${w}px`;
    root.style.left = `${lt.left}px`; root.style.top = `${lt.top}px`; root.style.right = "auto";
    closeBtn.style.fontSize = `${Math.max(12, Math.round(DRAWER.regions.closeButton.w * w * 0.95))}px`;   // เครื่องหมาย ‹ พอดีวงปุ่ม (ไม่เล็กกว่า 12px)
    return { w, h };
  };

  const drawIcon = (c: HTMLCanvasElement, kind: "progress" | "ready", boxW: number, boxH: number) => {
    // สเกลจำนวนเต็มของภาพเครื่องหมาย (ภาพ S หรือ @L) ที่ใหญ่ที่สุดที่พอดีวง
    const cands: [HTMLImageElement, number][] = [];
    for (const [k, im] of [[kind, markImgs[kind]], [kind + "L", markImgs[kind + "L"]]] as [string, HTMLImageElement][]) for (let n = 1; n <= 4; n++) cands.push([im, n]);
    const fit = cands.filter(([im, n]) => im.naturalWidth * n <= boxW && im.naturalHeight * n <= boxH && im.naturalWidth > 0).sort((a, b) => b[0].naturalHeight * b[1] - a[0].naturalHeight * a[1])[0];
    const dpr = window.devicePixelRatio || 1;
    c.width = Math.round(boxW * dpr); c.height = Math.round(boxH * dpr);
    const g = c.getContext("2d")!; g.imageSmoothingEnabled = false; g.clearRect(0, 0, c.width, c.height);
    if (!fit) return;
    const [im, n] = fit, s = n * dpr;   // dpr ที่เป็นจำนวนเต็มคงความคม
    g.drawImage(im, Math.round((c.width - im.naturalWidth * s) / 2), Math.round((c.height - im.naturalHeight * s) / 2), im.naturalWidth * s, im.naturalHeight * s);
  };

  const render = () => {
    const log = deps.log();
    quests = Object.keys(log.active).map((k) => QUESTS[k]).filter(Boolean);
    const { w, h } = layout();
    const isEmpty = quests.length === 0;
    empty.hidden = !isEmpty;
    const want = isEmpty ? imgEmpty : imgFull;
    if (!bg.src.endsWith(want)) bg.src = want;
    head.hidden = false;
    if (isEmpty) drawEmptyIcon();
    const maxTop = Math.max(0, quests.length - DRAWER.rowsVisible);
    top = Math.min(top, maxTop);
    sel.hidden = true;
    rowEls.forEach((r, i) => {
      const q = quests[top + i];
      for (const e of [r.row, r.icon, r.title, r.track, r.cnt]) e.hidden = !q;
      if (!q) return;
      const f = progressFrac(q, log, deps.inv);
      const ready = f.done;
      r.title.textContent = q.name;
      r.title.classList.toggle("sel", q.id === selected);
      r.fill.style.width = `${Math.round(Math.min(1, f.of ? f.n / f.of : 0) * 100)}%`;
      r.fill.classList.toggle("done", ready);
      r.cnt.textContent = q.type === "talk" ? "ไปคุยกับ " + (NPCS[q.target]?.name ?? "") : `${f.n}/${f.of}`;
      r.cnt.classList.toggle("ok", ready);
      drawIcon(r.icon, ready ? "ready" : "progress", DRAWER.regions.rows[i].icon.w * w, DRAWER.regions.rows[i].icon.h * h);
      r.row.onclick = () => { selected = q.id; render(); deps.focus(q.id); deps.detail(q); };
      if (q.id === selected) { place(sel, r.plate); sel.hidden = false; }
    });
    sTrack.hidden = maxTop === 0;
    if (maxTop) { thumb.style.height = `${(DRAWER.rowsVisible / quests.length) * 100}%`; thumb.style.top = `${(top / quests.length) * 100}%`; }
  };

  rerender = () => { if (!root.hidden) render(); };
  /** ไอคอน ! สถานะว่าง: สเกลจำนวนเต็มของภาพ S/@L ที่ใหญ่ที่สุดไม่เกิน 56px สูง */
  const drawEmptyIcon = () => {
    const im = markImgs.offer;
    if (!im?.naturalWidth) return;
    const imL = markImgs.offerL, dpr = window.devicePixelRatio || 1;
    const opts: [HTMLImageElement, number][] = [];
    for (const src of [im, imL]) if (src?.naturalWidth) for (let n = 1; n <= 3; n++) if (src.naturalHeight * n <= 56) opts.push([src, n]);
    const [pick, n] = opts.sort((a, b) => b[0].naturalHeight * b[1] - a[0].naturalHeight * a[1])[0];
    const cw = pick.naturalWidth * n, ch = pick.naturalHeight * n;
    emptyIcon.width = Math.round(cw * dpr); emptyIcon.height = Math.round(ch * dpr);
    emptyIcon.style.width = `${cw}px`; emptyIcon.style.height = `${ch}px`;
    const g = emptyIcon.getContext("2d")!; g.imageSmoothingEnabled = false; g.clearRect(0, 0, emptyIcon.width, emptyIcon.height);
    g.drawImage(pick, 0, 0, emptyIcon.width, emptyIcon.height);
  };
  // เลื่อนรายการ: ลูกกลิ้ง / ลากนิ้วแนวตั้ง
  const scrollBy = (d: number) => { const maxTop = Math.max(0, quests.length - DRAWER.rowsVisible); const nt = Math.max(0, Math.min(maxTop, top + d)); if (nt !== top) { top = nt; render(); } };
  root.addEventListener("wheel", (e) => { e.preventDefault(); scrollBy(e.deltaY > 0 ? 1 : -1); }, { passive: false });
  let dragY = 0;
  root.addEventListener("pointerdown", (e) => { dragY = e.clientY; });
  root.addEventListener("pointermove", (e) => {
    if (!e.buttons && e.pointerType === "mouse") return;
    const step = root.getBoundingClientRect().height * DRAWER.regions.rows[0].plate.h * 1.1;
    if (Math.abs(e.clientY - dragY) > step) { scrollBy(e.clientY < dragY ? 1 : -1); dragY = e.clientY; }
  });
  // ---- 3 สถานะ: เปิด (ลิ้นชักแสดง) / พับ (ตัวย่อ .qm) / ไม่มี (ไม่มีเควส) — สถานะเปิด/พับ = แอตทริบิวต์ hidden ของ #quest-panel (ระบบเมนูเดิมสลับให้)
  // พับเก็บ (ปุ่ม ‹ / แตะนอก / Esc / กดปุ่มเควสที่ HUD ซ้ำ): เลื่อนออกซ้าย 200ms แล้วค่อยพับจริง (ไม่ปิดทิ้ง) ตัวย่อแสดงเอง
  const hudBtn = () => document.querySelector<HTMLButtonElement>('#menu button[data-panel="quest-panel"]');
  let leaving = false, forceClose = false;
  const fold = () => {
    if (root.hidden || leaving) return;
    leaving = true; root.classList.add("qd-leave");
    window.setTimeout(() => {
      leaving = false; root.classList.remove("qd-leave");
      forceClose = true; hudBtn()?.click(); forceClose = false;   // ผ่านระบบเมนูเดิม (aria-expanded ต้องตรงกัน)
      if (!root.hidden) root.hidden = true;
    }, 200);
  };
  closeBtn.addEventListener("click", (e) => { e.stopImmediatePropagation(); e.preventDefault(); fold(); }, true);
  const hb = hudBtn();
  if (hb) hb.addEventListener("click", (e) => { if (forceClose || root.hidden) return; e.stopImmediatePropagation(); e.preventDefault(); fold(); }, true);
  window.addEventListener("keydown", (e) => { if (e.key === "Escape" && !root.hidden) { e.stopImmediatePropagation(); e.preventDefault(); fold(); } }, true);
  // แตะนอกลิ้นชัก = พับเก็บ
  document.addEventListener("pointerdown", (e) => {
    if (root.hidden) return;
    const t = e.target as Node;
    if (root.contains(t) || document.getElementById("qbar")?.contains(t) || document.getElementById("quest-mini")?.contains(t) || document.getElementById("menu")?.contains(t)) return;
    fold();
  });
  // ขยาย (เปิดลิ้นชัก): เลือกแถวของเควสที่ตัวย่อแสดงอยู่ · ขณะเปิดซ่อนจอยสติ๊ก (จอสัมผัส ผ่าน CSS)
  new MutationObserver(() => {
    const open = !root.hidden;
    document.body.classList.toggle("qdrawer-open", open);
    if (!open) return;
    if (miniPick) selected = miniPick;
    render();
    const i = quests.findIndex((q) => q.id === selected);
    if (i >= 0) { if (i < top) top = i; else if (i >= top + DRAWER.rowsVisible) top = i - DRAWER.rowsVisible + 1; render(); }
  }).observe(root, { attributes: true, attributeFilter: ["hidden"] });
  window.addEventListener("resize", () => { if (!root.hidden) render(); });
  return { render, select(id: string | null) { selected = id; render(); } };
}

// ---------------------------------------------------------------- C) ตัวย่อเควส (.qm) — แทนตัวติดตามเดิม #qtrack (ชื่อฟังก์ชันคงเดิมเพื่อไม่ต้องแก้ quests.ts)
export function createQuestTracker(deps: QuestUiDeps) {
  const b = el("button", "qm"); b.type = "button"; b.id = "quest-mini"; b.hidden = true; b.setAttribute("aria-label", "เควสที่ทำอยู่ (แตะเพื่อเปิดรายการ)");
  const ic = el("span", "qm-ic", b), img = el("img", "", ic); img.alt = ""; img.draggable = false;
  const badge = el("span", "qm-badge", ic); badge.hidden = true;
  const txt = el("span", "qm-txt", b), t = el("span", "qm-t", txt), s2 = el("span", "qm-s", txt);
  const bar = el("span", "qm-bar", s2), fill = el("i", "", bar), n = el("span", "qm-n", s2);
  const chev = el("span", "qm-chev", b); chev.innerHTML = '<svg viewBox="0 0 7 11" aria-hidden="true"><path d="M1.6 1.4l4 4.1-4 4.1" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  document.body.appendChild(b);
  const panel = document.getElementById("quest-panel");
  let sig = "", flashTimer = 0;
  b.onclick = () => deps.openDrawer();   // แตะ = ลิ้นชักเลื่อนเข้า เลือกแถวเควสที่ตัวย่อแสดงอยู่
  const update = () => {
    const log = deps.log();
    const list = Object.keys(log.active).map((k) => QUESTS[k]).filter(Boolean);
    const ready = list.find((q) => progressFrac(q, log, deps.inv).done && q.type !== "talk");
    const q = ready ?? list.find((x) => !progressFrac(x, log, deps.inv).done || x.type === "talk");
    miniPick = q?.id ?? null;
    const drawerOpen = !!panel && !panel.hidden;
    b.hidden = !q || drawerOpen;   // ซ่อนเมื่อไม่มีเควสที่ทำอยู่หรือลิ้นชักเปิดอยู่
    if (!q) return;
    const f = progressFrac(q, log, deps.inv);
    const lt = leftTop(); b.style.left = `${lt.left}px`; b.style.top = `${lt.top}px`;
    const isReady = !!ready;
    b.dataset.state = isReady ? "ready" : "";
    img.src = `${IMG}marks/${isReady ? "npc-mark-ready" : "npc-mark-progress"}.png`;
    t.textContent = q.name;
    fill.style.width = `${Math.round(Math.min(1, f.of ? f.n / f.of : 0) * 100)}%`;
    n.textContent = isReady ? "พร้อมส่ง" : q.type === "talk" ? "ไปคุย" : `${f.n}/${f.of}`;
    badge.hidden = list.length <= 1; badge.textContent = `+${list.length - 1}`;
    const next = list.map((x) => `${x.id}:${progressFrac(x, log, deps.inv).n}`).join(",") + `|${q.id}`;   // เควสใหม่/ความคืบหน้าของเควสใดเปลี่ยน → กะพริบแสง 600ms
    if (sig && sig !== next && !b.hidden) { b.classList.remove("qm-flash"); void b.offsetWidth; b.classList.add("qm-flash"); clearTimeout(flashTimer); flashTimer = window.setTimeout(() => b.classList.remove("qm-flash"), 600); }
    sig = next;
  };
  if (panel) new MutationObserver(update).observe(panel, { attributes: true, attributeFilter: ["hidden"] });
  window.addEventListener("resize", update);
  return { update };
}
