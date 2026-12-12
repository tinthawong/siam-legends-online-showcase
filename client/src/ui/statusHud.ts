// กล่องบัฟ/ดีบัฟของตัวเอง (DOM): ชื่อ + เวลานับถอยหลัง + แถบ — วางเองให้ไม่ทับ HUD เดิม (การ์ดตัวละคร มินิแมพ เมนูเหรียญ/แถบเหรียญ กรอบปาตี้ จอยสติ๊ก ปุ่มโจมตี แถบ EXP ฯลฯ)
// วิธีไม่ทับ: วัดสี่เหลี่ยมของทุกองค์ประกอบ position:fixed ที่มองเห็น (ลูกของ body และลูกของ #hud) ยกเว้นชั้นเต็มจอ แล้วให้ placeStatusBox เลือกที่ว่าง
// โหลดด้วย dynamic import หลัง ?status=1 เท่านั้น (ดู main.ts)
import { chipText, type Chip } from "./statusUiModel";
import { placeStatusBox, type Rect } from "./statusSlot";
import { statusIconUrl } from "./statusIcons";
import { skillIconFile } from "./skillIcons";
import type { PerkWire } from "../../../shared/perkModel";
import { perkParts } from "../../../shared/perkModel";
import { perkChipText } from "./buffPanelModel";
import { createBuffPanel, type BuffPanel } from "./buffPanel";

/** บัฟจากสกิล (k = รหัสสกิล) → iconId ของสกิล (main.ts ตั้งจากข้อมูลสกิลที่ server ส่งมา) · ไม่รู้จัก = วงตัวเลขเหมือนเดิม (ผู้ใช้สั่ง 2026-10-23 "ทำแสดงผลบัฟด้วย") */
let buffIconOf: ((k: string) => string | null | undefined) | null = null;
export const setBuffIconResolver = (f: (k: string) => string | null | undefined): void => { buffIconOf = f; };

const CSS = `
#status-hud { position: fixed; left: 0; top: 0; z-index: 4; display: flex; flex-wrap: wrap; justify-content: center; gap: 4px; max-width: min(520px, calc(100vw - 24px)); pointer-events: none; user-select: none; -webkit-user-select: none;
  font-family: var(--font-ui, Sarabun, system-ui, sans-serif); font-weight: 700; line-height: 1.2; }
#status-hud[hidden] { display: none; }
/* ป้ายกดได้ (เปิดหน้าต่าง "บัฟที่กำลังมีผล") · กล่องรอบนอกยังทะลุคลิก (pointer-events: none) ไม่บังการกดในฉากเกม */
#status-hud .sh-chip { pointer-events: auto; cursor: pointer; }
#status-hud .sh-chip.sh-perk { --sh-c: #ffd35a; }
#status-hud .sh-g { position: absolute; inset: 3px; display: flex; align-items: center; justify-content: center; font-size: 11px; color: #ffd35a; }
/* ป้ายบัฟ (ผู้เล่นแจ้ง 2026-11-02 "หาไม่เจอว่าบัฟอะไร หมดเมื่อไหร่"): วงไล่เวลา (--p 0–1) + ไอคอน · ชื่อบัฟ · เวลาเหลือ (นาที:วินาที) */
#status-hud .sh-chip { position: relative; height: 30px; display: flex; align-items: center; gap: 5px; padding: 0 9px 0 2px; border-radius: 16px; color: #fff4d8; font-size: 13px;
  background: rgba(30, 14, 6, 0.86); box-shadow: 0 1px 4px rgba(0, 0, 0, 0.55); text-shadow: 0 1px 1px #1e0e06; white-space: nowrap; }
#status-hud .sh-ring { position: relative; flex: none; width: 26px; height: 26px; border-radius: 50%; background: conic-gradient(var(--sh-c, #6fd88a) calc(var(--p, 1) * 360deg), rgba(255, 255, 255, 0.12) 0); }
#status-hud .sh-ring::before { content: ""; position: absolute; inset: 3px; border-radius: 50%; background: #2a140a; }
#status-hud .sh-chip.sh-debuff { --sh-c: #ff8a7a; color: #ffd2c8; }
#status-hud .sh-ic { position: absolute; inset: 3px; width: calc(100% - 6px); height: calc(100% - 6px); border-radius: 50%; }
#status-hud .sh-lb { max-width: 9em; overflow: hidden; text-overflow: ellipsis; }
#status-hud .sh-time { font-variant-numeric: tabular-nums; color: #ffd35a; }
#status-hud .sh-n { position: absolute; left: 18px; top: -4px; font-size: 10px; padding: 0 3px; border-radius: 6px; background: #1e0e06; color: #ffd35a; line-height: 1.3; }
@media (max-width: 640px), (max-height: 480px) { #status-hud .sh-chip { height: 26px; font-size: 12px; } #status-hud .sh-ring { width: 22px; height: 22px; } #status-hud .sh-lb { max-width: 6.5em; } #status-hud .sh-n { left: 15px; } }
`;

export interface StatusHud { update(chips: Chip[], now: number): void; setPerks(list: PerkWire[]): void; openPanel(): void; relayout(): void; destroy(): void; el: HTMLElement }

const visible = (e: Element): CSSStyleDeclaration | null => {
  const cs = getComputedStyle(e);
  return cs.display === "none" || cs.visibility === "hidden" || +cs.opacity === 0 ? null : cs;
};

/** องค์ประกอบ fixed ที่ต้องหลบ (ไม่นับกล่องนี้ ชั้นเต็มจอ และภาพฉาก) */
export function measureObstacles(self: HTMLElement): Rect[] {
  const out: Rect[] = [], vw = innerWidth, vh = innerHeight, big = vw * vh * 0.6;
  const roots: Element[] = [document.body];
  const hud = document.getElementById("hud");
  if (hud) roots.push(hud);
  const seen = new Set<Element>();
  for (const root of roots) for (const e of Array.from(root.children)) {
    if (seen.has(e) || e === self) continue;
    seen.add(e);
    const cs = visible(e);
    if (!cs || cs.position !== "fixed") continue;
    const r = e.getBoundingClientRect();
    if (r.width * r.height > big) continue;   // ชั้นเต็มจอ (เช่น #game, #vignette, ฉากโหลด) ไม่นับ — ลูกของมันถูกสแกนผ่าน roots ถ้าเป็น #hud
    if (r.width > 0 && r.height > 0) out.push([r.left, r.top, r.right, r.bottom]);
  }
  // ลูกของ #hud ที่ไม่ใช่ fixed แต่กินที่ (กรณี #hud เป็นกล่องปกติ)
  if (hud) for (const e of Array.from(hud.children)) {
    if (e === self || seen.has(e)) continue;
    const cs = visible(e);
    if (!cs || cs.position === "fixed") continue;
    const r = e.getBoundingClientRect();
    if (r.width > 0 && r.height > 0 && r.width * r.height <= big) out.push([r.left, r.top, r.right, r.bottom]);
  }
  return out;
}

export function createStatusHud(): StatusHud {
  if (!document.getElementById("status-hud-css")) { const st = document.createElement("style"); st.id = "status-hud-css"; st.textContent = CSS; document.head.appendChild(st); }
  const el = document.createElement("div");
  el.id = "status-hud"; el.hidden = true; el.setAttribute("aria-label", "สถานะบัฟและดีบัฟของคุณ");
  document.body.appendChild(el);
  let shown = "", nextLayout = 0, layoutKey = "", perks: PerkWire[] = [], last: Chip[] = [];
  let panel: BuffPanel | null = null;
  const openPanel = () => { (panel ??= createBuffPanel({ skills: () => last, perks: () => perks, buffIcon: (k) => buffIconOf?.(k), anchor: () => (el.hidden ? null : el) })).toggle(); };
  el.addEventListener("click", (e) => { if ((e.target as HTMLElement).closest?.(".sh-chip")) openPanel(); });
  const onOpenBuffs = () => openPanel();   // ป้าย EXP/กิจกรรม และปุ่มในป้าย VIP เปิดหน้ารวมบัฟได้ด้วย (ผู้ใช้สั่ง 2026-11-04 · ป้ายพวกนั้นอยู่ main chunk จึงส่งเป็นอีเวนต์)
  document.addEventListener("open-buffs", onOpenBuffs);
  for (const ev of ["pointerdown", "mousedown", "touchstart"] as const) el.addEventListener(ev, (e) => { if ((e.target as HTMLElement).closest?.(".sh-chip")) e.stopPropagation(); }, { passive: true });   // กดป้าย = ไม่ส่งต่อให้ฉากเกม (ไม่เดิน/ไม่เลือกเป้า)
  const rows = new Map<string, { box: HTMLDivElement; txt: HTMLSpanElement; time: HTMLSpanElement; bar: HTMLElement }>();
  const place = () => {
    // วางข้างชื่อบนซ้าย: ถัดจากขอบขวาของการ์ดตัวละคร ระดับเดียวกับแถวชื่อ (ไม่มีการ์ด/ถูกซ่อน = ใช้ตำแหน่งอัตโนมัติด้านล่าง)
    const hc = document.querySelector("#hud-card .hc") as HTMLElement | null;
    const cr = hc && visible(hc) ? hc.getBoundingClientRect() : null;
    if (cr && cr.width > 0 && cr.right + 220 < innerWidth) {   // ข้างการ์ดเหลือที่พอวางป้ายชื่อบัฟ (มือถือแนวตั้งไม่พอ: หาที่ว่างด้านล่าง)
      el.style.maxWidth = `${Math.max(140, Math.min(560, innerWidth - cr.right - 18))}px`; el.style.flexWrap = "wrap"; el.style.justifyContent = "flex-start";   // ป้ายมีชื่อแล้วยาวขึ้น: ห่อหลายแถวแทนล้นจอ
      el.style.left = `${Math.round(cr.right + 6)}px`; el.style.top = `${Math.round(cr.top + 6)}px`;
      el.dataset.spot = "name"; el.dataset.overlap = "0";
      layoutKey = `${innerWidth}x${innerHeight}:${el.children.length}`;
      return;
    }
    el.style.flexWrap = ""; el.style.justifyContent = "";
    // ลองจากกว้างสุดก่อน แล้วบีบความกว้างให้ชิปห่อเป็นหลายแถว (สูงขึ้นแต่แคบลง) จนหาที่ว่างได้ · ไม่มีที่ว่างเลย = เลือกแบบทับน้อยสุด
    el.style.maxWidth = ""; el.style.left = "0px"; el.style.top = "0px";
    const natural = el.getBoundingClientRect().width;
    const obs = measureObstacles(el);
    const widths = [...new Set([Math.ceil(natural), 360, 280, 220].filter((w) => w <= Math.ceil(natural)))].sort((a, b) => b - a);
    let best: { w: number; p: ReturnType<typeof placeStatusBox> } | null = null;
    for (const w of widths) {
      el.style.maxWidth = `${w}px`;
      const r = el.getBoundingClientRect();
      const p = placeStatusBox({ vw: innerWidth, vh: innerHeight, w: r.width, h: r.height, obstacles: obs });
      if (!best || p.overlap < best.p.overlap) best = { w, p };
      if (p.overlap === 0) break;
    }
    if (!best) return;
    el.style.maxWidth = `${best.w}px`;
    el.style.left = `${best.p.left}px`; el.style.top = `${best.p.top}px`;
    el.dataset.spot = best.p.spot; el.dataset.overlap = String(Math.round(best.p.overlap));
    layoutKey = `${innerWidth}x${innerHeight}:${el.children.length}`;
  };
  const onResize = () => { nextLayout = 0; };
  addEventListener("resize", onResize); addEventListener("orientationchange", onResize);
  return {
    el,
    update(chips, now) {
      last = chips;
      const key = chips.map((c) => `${c.k}${c.n}${c.ic ?? ""}`).join(",") + "|" + perks.map((p) => `${p.k}:${perkParts(p).join()}`).join(",");
      if (key !== shown) {   // รายการเปลี่ยน: สร้างแถวใหม่ทั้งชุด (น้อยมาก — เปลี่ยนเมื่อติด/หมดบัฟ)
        shown = key; rows.clear(); el.textContent = "";
        for (const c of chips) {
          const box = document.createElement("div"); box.className = `sh-chip ${c.debuff ? "sh-debuff" : "sh-buff"}`; box.dataset.kind = c.k;
          const txt = document.createElement("span"), time = document.createElement("span"), bar = document.createElement("i"), ring = document.createElement("span"), lb = document.createElement("span");
          txt.className = "sh-n"; time.className = "sh-time"; bar.className = "sh-bar"; bar.hidden = true; ring.className = "sh-ring"; lb.className = "sh-lb"; lb.textContent = c.label;
          const bi = !c.debuff ? c.ic ?? buffIconOf?.(c.k) : null;   // บัฟจากเพื่อนต่างอาชีพ: ไอคอนมากับข้อความ fx (ic)
          const url = statusIconUrl(c.k) ?? (bi ? skillIconFile(bi, 48) : null);
          if (url) { const ic = document.createElement("img"); ic.className = "sh-ic"; ic.src = url; ic.alt = ""; ic.draggable = false; box.classList.add("sh-has-ic"); ring.append(ic); }
          box.append(ring, txt, lb, time, bar); el.appendChild(box); rows.set(c.k, { box, txt, time, bar });
        }
        for (const p of perks) {   // โบนัสต่อเนื่อง (บัฟกิลด์ · ปีก) ต่อท้ายบัฟสกิล: วงเต็ม (ไม่มีเวลาหมด)
          const box = document.createElement("div"); box.className = "sh-chip sh-buff sh-perk"; box.dataset.kind = `perk:${p.k}`; box.style.setProperty("--p", "1");
          const ring = document.createElement("span"), g = document.createElement("span"), lb = document.createElement("span"), time = document.createElement("span");
          ring.className = "sh-ring"; g.className = "sh-g"; g.textContent = p.k === "guild" ? "กิ" : "ปี"; ring.append(g);
          lb.className = "sh-lb"; lb.textContent = p.k === "guild" ? "กิลด์" : p.nm; time.className = "sh-time"; time.textContent = perkChipText(p);
          const all = perkParts(p).join(" · ");
          box.title = `${p.nm}: ${all} (${p.k === "wing" ? "ตลอดที่สวม" : "ถาวร"})`; box.setAttribute("aria-label", box.title);
          box.append(ring, lb, time); el.appendChild(box);
        }
        el.hidden = chips.length === 0 && perks.length === 0; nextLayout = 0;
      }
      for (const c of chips) {
        const r = rows.get(c.k); if (!r) continue;
        r.txt.textContent = c.n > 1 ? `×${c.n}` : ""; r.time.textContent = c.sec >= 60 ? `${Math.floor(c.sec / 60)}:${String(c.sec % 60).padStart(2, "0")}` : `${c.sec} วิ`;
        r.box.style.setProperty("--p", c.frac.toFixed(3));
        r.box.title = `${chipText(c, true)}${c.by ? ` (จาก ${c.by})` : ""} · เหลือ ${c.sec} วิ · กดดูบัฟทั้งหมด`;
        r.box.setAttribute("aria-label", `${chipText(c)} วินาที`);
      }
      // วางใหม่เมื่อรายการเปลี่ยน/จอเปลี่ยน/ทุก 1.5 วินาที (HUD อื่นอาจโผล่ เช่น กรอบปาตี้)
      if (!el.hidden && (now >= nextLayout || layoutKey !== `${innerWidth}x${innerHeight}:${el.children.length}`)) { place(); nextLayout = now + 1500; }
    },
    setPerks(list) { perks = list; shown = ""; },
    openPanel,
    relayout() { nextLayout = 0; },
    destroy() { panel?.destroy(); panel = null; document.removeEventListener("open-buffs", onOpenBuffs); removeEventListener("resize", onResize); removeEventListener("orientationchange", onResize); el.remove(); },
  };
}
