// เมนูเหรียญแถวเดียวชิดขอบบน + ปุ่ม "เพิ่มเติม" (?hudbar=1) — โหลดแบบ dynamic import เฉพาะเมื่อเปิด flag (main.ts) · ไม่อยู่ใน main chunk
// ทำงานบน DOM ของเมนูเหรียญเดิม (#coin-menu จาก coinMenu.ts): ปุ่มเดิมทุกปุ่มยังเป็นตัวเดิม (ตรรกะ/badge/จุดแดง/aria เดิมไม่เปลี่ยน) แค่ย้ายที่อยู่ระหว่างแถว (.cm-grid) กับแผง "เพิ่มเติม"
// ตัดสินใจวางด้วย coinBarModel.ts (ทดสอบด้วย node) · ปุ่ม "ย่อเมนู" เดิมซ่อน (รวมเข้ากับ "เพิ่มเติม") · เมนูล่าง (body.menu-bottom) และ ?menu=classic ไม่ใช้โหมดนี้
import { fitPanelLabels, groupMenuPanel, panelButtons } from "./menuGroups";
import "./coinBar.css";
import { COMPACT_MENU_MORE, COMPACT_MENU_ROW, COMPACT_TILE_MIN_PORTRAIT } from "./compactHudFlag";
import { skillMenuEnabled } from "./skillMenuFlag";
import { pcBtnEnabled } from "./pcBtnFlag";
import { barLayout, barOpts, panelOrder, planCompactFixed, COMPACT_TILE_MIN, BTN_H, BTN_W, MIN_SLOTS, S_MAX, S_MIN, TOP_PC, aggregateBadges, bandBlocked, freeIntervals, isLandscape, placeBar, planRow, widestInterval, type Rect } from "./coinBarModel";
const PANEL_COL_W = 84;
/** ปุ่มในแผง "เพิ่มเติม" เล็กกว่าแถวบน (× --cm-s) · คอลัมน์สูงสุด 7 */
const PANEL_SCALE = 0.72;   // ความกว้างช่องในแผง "เพิ่มเติม" (× --cm-s · ตรงกับ coinBar.css)

const PHONE_MQ = "(max-width: 900px) and (pointer: coarse), (max-width: 560px)";   // เหมือน coinMenu.ts/index.html
const LAYOUT = barLayout(skillMenuEnabled(location.search)), BAR_ORDER = LAYOUT.order;
/** PC: พื้นที่แถบบนว่างหลังย้ายแถบสถานะไปซ้ายล่าง → ดึง 3 ปุ่มนี้ออกมาแถวหลัก (กิลด์/มอลล์/ตลาด) ต่อจากปุ่มเดิม · จำกัดแถวไม่เกิน PC_MAX_SLOTS ช่อง (ปุ่ม + "เพิ่มเติม") */
const PC_FIRST = ["elephant", "mall", "market"], PC_MAX_SLOTS = 9;
const PC_ORDER: readonly string[] = [...LAYOUT.always, ...PC_FIRST, ...LAYOUT.more.filter((id) => !PC_FIRST.includes(id))];
const pcRestore = () => pcBtnEnabled(location.search) && !matchMedia("(pointer: coarse)").matches;   // PC (ตัวชี้ละเอียด) — ตัวตรวจเดียวกับ detectDevice() ไม่ดูความกว้างจอ
const SELF = "__hudbar";   // เหตุการณ์ resize ที่แถวนี้ส่งเอง (ให้ตัวจัดตำแหน่งอื่นคำนวณใหม่) — ตัวมันเองไม่ฟังซ้ำ
/** สิ่งที่แถวต้องหลบ (หาตอนวัด) — องค์ประกอบใหม่ที่ต้องการให้แถวหลบ (เช่น กรอบปาร์ตี้ภายหลัง) ใส่ data-hud-avoid ได้โดยไม่ต้องแก้ที่นี่ */
const AVOID = ["#status-bar", "#hud-card .hc", "#hud-status", "#minimap-wrap", "[data-hud-avoid]"];
const BLOCKERS = ["#joystick", "#attack-btn", "#skill-bar", "#auto-btn", "#chat", "#chat-coin"];   // ตัวควบคุม/แชทที่แถวใต้การ์ดของมือถือแนวนอนต้องไม่ทับ
const SHORT_LABEL: Record<string, string> = { chest: "รางวัล" };   // "รางวัลรายวัน" ยาวเกินช่อง (aria-label ยังเป็นชื่อเต็ม)

type BarPlacementT = NonNullable<ReturnType<typeof placeBar>>;
export interface CoinBar { recompute(): void; destroy(): void; isOpen(): boolean }

export function mountCoinBar(): CoinBar | null {
  const nav = document.getElementById("coin-menu"), grid = nav?.querySelector<HTMLElement>(".cm-grid"), bar = nav?.querySelector<HTMLElement>(".cm-bar");
  if (!nav || !grid || !bar) return null;
  const cells = Array.from(grid.querySelectorAll<HTMLElement>(".cm-btn[data-cm]"));
  const gear = bar.querySelector<HTMLElement>(".cm-gear[data-cm]");
  if (!cells.length || !gear) return null;
  const byId = new Map<string, HTMLElement>(); for (const c of [...cells, gear]) byId.set(c.dataset.cm!, c);
  const origOrder = [...cells];   // ลำดับเดิมในตะแกรง (ไว้คืนค่า)
  const mq = matchMedia(PHONE_MQ);
  const orderOf = (): readonly string[] => (mq.matches ? BAR_ORDER : PC_ORDER);

  let active = false, open = false, sig = "";
  let moreBtn: HTMLButtonElement | null = null, moreBadge: HTMLElement | null = null, panel: HTMLElement | null = null;
  const origLabels = new Map<string, string>();
  const ro = new ResizeObserver(() => schedule());
  const observed = new Set<Element>();

  // ขอบปลอดภัยด้านบน (รอยบาก): วัดครั้งเดียวแล้วจำ · ล้างค่าเมื่อจอเปลี่ยนขนาด/หมุน
  // เดิมสร้าง div วัดทุกครั้ง → MutationObserver ของ body เห็น childList เปลี่ยน → คำนวณใหม่เฟรมถัดไป → วัดอีก = วนทุกเฟรม (บังคับ layout ทุกเฟรม เครื่องทุกคน · ผู้ใช้แจ้ง FPS ตก 2026-10-23)
  let safeTopPx: number | null = null;
  const safeTop = () => {
    if (safeTopPx !== null) return safeTopPx;
    const p = document.createElement("div"); p.dataset.cbProbe = "1"; p.style.cssText = "position:fixed;left:0;top:0;width:0;height:env(safe-area-inset-top,0px);visibility:hidden";
    document.body.appendChild(p); safeTopPx = p.getBoundingClientRect().height; p.remove(); return safeTopPx;
  };
  const isProbe = (n: Node) => n instanceof HTMLElement && n.dataset.cbProbe === "1";
  const blockers = (): Rect[] => { const out: Rect[] = []; for (const sel of BLOCKERS) for (const el of Array.from(document.querySelectorAll(sel))) { if (!el.getClientRects().length) continue; if (!observed.has(el)) { observed.add(el); ro.observe(el); } const b = el.getBoundingClientRect(); if (b.width > 0 && b.height > 0) out.push({ x0: b.left, y0: b.top, x1: b.right, y1: b.bottom }); } return out; };
  const barBottom = () => { let b = 0; for (const sel of ["#status-bar", "#hud-status"]) { const e = document.querySelector(sel); if (e && e.getClientRects().length) { const r = e.getBoundingClientRect(); if (r.top < innerHeight * 0.4) b = Math.max(b, r.bottom); } } return b; };   // เฉพาะที่อยู่ครึ่งบน (แถบสถานะบน PC ย้ายไปซ้ายล่างแล้ว ไม่นับ)
  const measure = (): Rect[] => {
    const out: Rect[] = [];
    for (const sel of AVOID) for (const el of Array.from(document.querySelectorAll(sel))) {
      if (!el.getClientRects().length) continue;
      if (!observed.has(el)) { observed.add(el); ro.observe(el); }
      const b = el.getBoundingClientRect(); if (b.width > 0 && b.height > 0) out.push({ x0: b.left, y0: b.top, x1: b.right, y1: b.bottom });
    }
    return out;
  };

  const build = () => {
    if (moreBtn) return;
    moreBtn = document.createElement("button"); moreBtn.type = "button"; moreBtn.className = "cm-btn cm-more"; moreBtn.dataset.cm = "more";
    moreBtn.setAttribute("aria-label", "เพิ่มเติม"); moreBtn.setAttribute("aria-haspopup", "true"); moreBtn.setAttribute("aria-expanded", "false"); moreBtn.setAttribute("aria-controls", "cm-panel");
    const base = document.createElement("span"); base.className = "cm-base";
    const dots = document.createElement("span"); dots.className = "cm-dots"; dots.setAttribute("aria-hidden", "true");
    const label = document.createElement("span"); label.className = "cm-label"; label.textContent = "เพิ่มเติม";
    moreBadge = document.createElement("span"); moreBadge.className = "cm-badge"; moreBadge.hidden = true;
    moreBtn.append(base, dots, label, moreBadge);
    moreBtn.onclick = () => setOpen(!open);
    panel = document.createElement("div"); panel.id = "cm-panel"; panel.className = "cm-panel"; panel.setAttribute("role", "group"); panel.setAttribute("aria-label", "เมนูเพิ่มเติม"); panel.hidden = true;
    panel.addEventListener("click", (e) => { if ((e.target as Element).closest(".cm-btn")) setTimeout(() => setOpen(false), 0); });   // กดปุ่มในแผงแล้วปิดแผง (หน้าต่างที่ปุ่มนั้นเปิดทำงานตามเดิม)
    nav.appendChild(panel);
  };

  const setOpen = (v: boolean) => {
    open = v && !!panel && !!moreBtn && moreBtn.parentElement === grid;   // ไม่มีปุ่มเพิ่มเติมในแถว = เปิดไม่ได้
    if (!panel || !moreBtn) return;
    panel.hidden = !open; nav.classList.toggle("cm-open", open); moreBtn.classList.toggle("on", open); moreBtn.setAttribute("aria-expanded", String(open));
    if (open) { placePanel(); requestAnimationFrame(() => { fitPanelLabels(panel!); placePanel(); }); }   // ป้ายยาว: ย่อตัวอักษรให้คำครบ
    paintMoreBadge();
  };
  /** วางแผง "เพิ่มเติม" ให้อยู่ในจอเสมอ จากกรอบจริงของแถว (รวม translate ที่ผู้เล่นลากย้ายใน hudDrag.ts)
   *  แถวอยู่ล่างจอ (ที่ใต้แถวไม่พอ และที่เหนือแถวมากกว่า) = เปิดขึ้นด้านบน · สูงเกินที่ว่าง = เลื่อนในแผง · ล้นซ้าย/ขวา = เลื่อนแผงกลับเข้าจอ
   *  (ผู้เล่นแจ้ง 2026-11-21: ย้ายเมนูไปล่างสุดแล้วกด "เพิ่มเติม" แผงเปิดลงใต้ขอบจอ หาปุ่มอื่นไม่เจอ) */
  const placePanel = () => {
    if (!panel || panel.hidden) return;
    if (document.body.classList.contains("hud2")) { delete nav.dataset.drop; return; }   // hud2 วางแผงเอง (position: fixed · hud2.css)
    const M = 8, r = nav.getBoundingClientRect();
    const below = innerHeight - r.bottom - M, above = r.top - M;
    const need = panel.scrollHeight + 8;
    const up = below < need && above > below;
    if (nav.dataset.drop !== (up ? "up" : "down")) nav.dataset.drop = up ? "up" : "down";
    nav.style.setProperty("--cm-pmaxh", `${Math.max(120, Math.round((up ? above : below) - 4))}px`);
    panel.style.translate = "";
    const pr = panel.getBoundingClientRect();
    const dx = pr.width > innerWidth - 2 * M ? M - pr.left : pr.left < M ? M - pr.left : pr.right > innerWidth - M ? innerWidth - M - pr.right : 0;
    if (Math.abs(dx) > 0.5) panel.style.translate = `${Math.round(dx)}px 0px`;
  };
  const hiddenIds = (): string[] => Array.from(panel?.children ?? []).map((e) => (e as HTMLElement).dataset.cm!).filter(Boolean);
  const paintMoreBadge = () => {
    if (!moreBadge) return;
    const texts = hiddenIds().map((id) => { const b = byId.get(id)?.querySelector<HTMLElement>(".cm-badge"); return b && !b.hidden ? (b.textContent ?? "") : null; });
    const agg = aggregateBadges(texts);
    const hide = agg.text === null || open;   // แผงเปิดอยู่ = ดู badge ของแต่ละปุ่มในแผงเอง
    if (moreBadge.hidden !== hide) moreBadge.hidden = hide;
    if (!hide) { if (moreBadge.textContent !== agg.text) moreBadge.textContent = agg.text; moreBadge.classList.toggle("dot", agg.dot); }
  };

  let raf = 0;
  const schedule = () => { if (!active || raf) return; raf = requestAnimationFrame(() => { raf = 0; compute(); }); };

  const compute = () => {
    if (!active) return;
    if (document.body.classList.contains("compact-hud")) { computeCompact(); return; }   // ?compacthud (มือถือ): แถวเดียวเต็มความกว้างที่เหลือถัดจากการ์ด ปุ่ม ≥ 40px
    const phone = mq.matches, vw = innerWidth, lo = barOpts(LAYOUT, pcRestore());
    // มือถือแนวนอน: ถ้าแถวใต้การ์ดชนจอย/ปุ่มโจมตี/สกิล/AUTO/แชทจริง (จอเตี้ย) → วางแถบบนใต้แถบสถานะแทน (วัดสด ไม่ใช้ค่าคงที่ของขนาดจอ) · จอสูงพอ = ใต้การ์ดเหมือนเดิม
    let low = false;
    if (phone && isLandscape(vw, innerHeight)) { const p0 = placeBar(vw, true, measure(), BTN_H, 0); low = !!p0 && bandBlocked(p0.interval, p0.top, BTN_H, blockers()); }
    const top = !phone || low; let rowH = BTN_H * (phone ? 1 : S_MAX);
    const below = Math.max(safeTop(), barBottom());   // ใต้แถบสถานะกลางจอ
    if (top && !low && below > safeTop()) {   // แถบบนแคบเกินใส่ปุ่มพอ (จอเตี้ยกว้างไม่ถึง ~1000: แถบสถานะ+การ์ด+มินิแมพกินที่) → ลองใต้แถบสถานะ ถ้ากว้างกว่าก็ใช้
      const p1 = placeBar(vw, false, measure(), rowH, safeTop()), p2 = placeBar(vw, false, measure(), rowH, below);
      if (p1 && p2 && p1.avail < (lo.minSlots ?? MIN_SLOTS) * BTN_W * (lo.sMin ?? S_MIN) && p2.avail > p1.avail) low = true;
    }
    if (low) rowH = BTN_H;   // แถบใต้แถบสถานะ: ปุ่มขนาดมือถือ (สูง 82) ไม่ล้ำลงไปทับกรอบปาร์ตี้/แผงเควสใต้การ์ด
    const inset = low ? below : top ? safeTop() : 0;   // แนวนอนเตี้ย: ใต้แถบสถานะกลางจอ (กว้างขวางแถวทั้งช่วง) ส่วนการ์ด/มินิแมพยังเป็นสิ่งกีดขวางด้านข้าง
    const pl = placeBar(vw, !top, measure(), rowH, inset);
    if (!pl) return;
    const present = orderOf().filter((id) => { const el = byId.get(id); return !!el && !el.hidden; });
    const plan = planRow(pl.avail, present, { ...lo, ...(phone || low ? { sMax: 1.0 } : { maxSlots: PC_MAX_SLOTS }) });
    applyPlan(pl, plan, !top || low ? `${pl.top}px` : `calc(${TOP_PC}px + env(safe-area-inset-top))`);
  };
  let safeRightPx: number | null = null;   // ขอบปลอดภัยขวา: วัดครั้งเดียว (ล้างเมื่อจอเปลี่ยนขนาด) · เหมือน safeTop
  const safeRight = () => { if (safeRightPx !== null) return safeRightPx; const p = document.createElement("div"); p.dataset.cbProbe = "1"; p.style.cssText = "position:fixed;left:0;top:0;width:env(safe-area-inset-right,0px);height:0;visibility:hidden"; document.body.appendChild(p); safeRightPx = p.getBoundingClientRect().width; p.remove(); return safeRightPx; };
  const computeCompact = () => {
    const vw = innerWidth;
    const hc = document.querySelector("#hud-card .hc") ?? document.querySelector("#hud-status");
    const cardR = hc && hc.getClientRects().length ? hc.getBoundingClientRect().right : 0;
    const gap = innerHeight > vw ? 4 : 6;   // แนวตั้ง: ชิดการ์ด/ขอบจอ 4px ให้ได้ช่องมากขึ้น
    const l = Math.round(Math.max(cardR + gap, gap)), edge = Math.round(gap + safeRight());
    const top0 = Math.round(safeTop() + 2);
    // กรอบที่ใส่ทีหลังด้วย data-hud-avoid (เช่น กรอบปาร์ตี้รุ่นเก่า) ต้องไม่ถูกแถวทับ: ตัดช่วงของมันออก ใช้ช่วงว่างที่กว้างสุดในแถบแถว (ไม่มี = เต็มความกว้างเหมือนเดิม)
    const avoid: Rect[] = [];
    for (const el of Array.from(document.querySelectorAll("[data-hud-avoid]"))) { if (!el.getClientRects().length) continue; if (!observed.has(el)) { observed.add(el); ro.observe(el); } const b = el.getBoundingClientRect(); if (b.width > 0 && b.height > 0) avoid.push({ x0: b.left, y0: b.top, x1: b.right, y1: b.bottom }); }
    const iv = widestInterval(freeIntervals(vw, avoid.filter((o) => o.x1 > l && o.x0 < vw - edge), { y0: top0, y1: top0 + BTN_H * 0.56 }, 4, 0));
    const lo = Math.max(l, Math.round(iv?.[0] ?? l)), hi = Math.min(vw - edge, Math.round(iv?.[1] ?? vw - edge));
    const pl: BarPlacementT = { top: top0, interval: [lo, hi], avail: hi - lo, align: "right" };
    const present = orderOf().filter((id) => { const el = byId.get(id); return !!el && !el.hidden; });
    const minTile = innerHeight > vw ? COMPACT_TILE_MIN_PORTRAIT : COMPACT_TILE_MIN;   // แนวตั้งใช้ค่าใน config (compactHudFlag.ts) · แนวนอน 40
    const plan = planCompactFixed(pl.avail, present, COMPACT_MENU_ROW, COMPACT_MENU_MORE, minTile);   // แถวคงที่ตาม config (compactHudFlag.ts) + "เพิ่มเติม"
    nav.style.setProperty("--ch-tile", `${plan.tile}px`); nav.style.setProperty("--ch-tile-min", `${minTile}px`);
    if (plan.width < pl.avail - 0.5) { pl.interval = [Math.round(pl.interval[1] - plan.width), pl.interval[1]]; pl.avail = plan.width; }   // 5 ช่องไม่เต็มความกว้าง (แนวนอน/จอกว้าง): ชิดขวา ปุ่ม "เพิ่มเติม" อยู่ใต้มือโป้ง แผงเปิดใต้ปุ่มเอง
    applyPlan(pl, plan, `${pl.top}px`);
  };
  const applyPlan = (pl: BarPlacementT, plan: ReturnType<typeof planRow>, topCss: string) => {
    const vw = innerWidth;
    const present = orderOf().filter((id) => { const el = byId.get(id); return !!el && !el.hidden; });
    build();
    // ย้ายปุ่มเดิมเข้าแถว/แผง ตามลำดับ (ปุ่มที่ยังล็อกอยู่ ไม่อยู่ใน present: วางท้ายแถว ไม่มีผล เพราะซ่อนอยู่)
    const rowNodes: HTMLElement[] = [...plan.shown.map((id) => byId.get(id)!), ...orderOf().filter((id) => !present.includes(id) && byId.get(id)).map((id) => byId.get(id)!)];
    if (plan.more) rowNodes.push(moreBtn!);
    else if (moreBtn!.parentElement) moreBtn!.remove();   // ที่พอครบทุกปุ่ม: ไม่มีปุ่ม "เพิ่มเติม" ในแถว (ไม่ให้เหลือที่ว่าง)
    const same = (parent: Element, want: HTMLElement[]) => parent.children.length === want.length && want.every((n, i) => parent.children[i] === n);
    if (!same(grid, rowNodes)) for (const n of rowNodes) grid.appendChild(n);
    const panelNodes = panelOrder(plan.hidden).map((id) => byId.get(id)!);   // คลังบนสุดของแผง (PANEL_TOP)
    {   // แผงเรียงตามหมวด (ui/menuGroups.ts): เทียบเป็น "ชุดปุ่ม" ไม่เทียบลำดับ — เทียบลำดับแล้วย้ายกลับลำดับเดิมทุกรอบ → การจัดหมวดย้ายอีก → MutationObserver สั่งคำนวณใหม่วนทุกเฟรม (กดเพิ่มเติมไม่ได้ · 2026-10-30)
      const cur = panelButtons(panel!), want = new Set(panelNodes);
      if (cur.length !== panelNodes.length || cur.some((n) => !want.has(n))) for (const n of panelNodes) panel!.appendChild(n);
      groupMenuPanel(panel!);
    }
    if (!plan.more && open) setOpen(false);
    nav.style.setProperty("--cm-s", String(plan.s));
    // แผง "เพิ่มเติม" 5 คอลัมน์ (ผู้ใช้สั่ง 2026-10-25 "เริ่มยาวละ อยากให้จัดแถวแบบนี้" · เดิม 3 คอลัมน์ยาวล้นจอ) · จอแคบลดตามที่ใส่ได้ (อย่างน้อย 3) · สูงเกินจอ = เลื่อนในแผง
    const popTop = pl.top + BTN_H * plan.s + 8, colW = document.body.classList.contains("compact-hud") && "tile" in plan ? (plan as { tile: number }).tile : PANEL_COL_W * plan.s;
    const compact = document.body.classList.contains("compact-hud"), k = compact ? 1 : PANEL_SCALE;   // แผงเพิ่มเติมกระชับกว่าแถวบน (ผู้ใช้สั่ง 2026-10-30 "เต็มจอไป ให้มันชิดอีก") · มือถือ (compact) ใช้ขนาดช่องของตัวเองเท่าเดิม
    const ps = Math.round(plan.s * k * 1000) / 1000;
    nav.style.setProperty("--cm-ps", String(ps));
    nav.style.setProperty("--cm-pcols", String(Math.max(3, Math.min(compact ? 5 : 7, Math.floor((innerWidth - 16 - 14 * ps) / (colW * k))))));
    nav.style.setProperty("--cm-pmaxh", `${Math.max(120, Math.round(innerHeight - popTop - 8))}px`);
    nav.dataset.align = pl.align;
    nav.style.top = topCss;
    if (document.body.classList.contains("compact-hud")) { nav.style.left = `${Math.round(pl.interval[0])}px`; nav.style.right = `${Math.round(vw - pl.interval[1])}px`; }   // ?compacthud: ยึดสองขอบ (ช่องเท่ากันเต็มความกว้าง · แผง "เพิ่มเติม" ชิดขวา)
    else if (pl.align === "right") { nav.style.right = `${Math.round(vw - pl.interval[1])}px`; nav.style.left = "auto"; }
    else { nav.style.left = `${Math.round(pl.interval[0])}px`; nav.style.right = "auto"; }
    paintMoreBadge();
    placePanel();   // แผงเปิดค้างอยู่ระหว่างจัดแถวใหม่ (จอเปลี่ยนขนาด/ปุ่มปลดล็อก): วางใหม่ให้อยู่ในจอ
    const r = nav.getBoundingClientRect();
    document.documentElement.style.setProperty("--hudbar-bottom", `${Math.round(r.bottom)}px`);
    const now = [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom), plan.s, plan.shown.length, plan.more].join("|");
    if (now !== sig) { sig = now; fire(); }   // กรอบแถวเปลี่ยน: แจ้งตัวจัดตำแหน่งอื่น (questAuto / veteranBot / questUi อ่านกรอบ #coin-menu ตอน resize)
  };
  const fire = () => { const ev = new Event("resize") as Event & Record<string, unknown>; ev[SELF] = true; window.dispatchEvent(ev); };

  const activate = () => {
    if (active) return;
    active = true; document.body.classList.add("hudbar");
    for (const [id, text] of Object.entries(SHORT_LABEL)) { const l = byId.get(id)?.querySelector<HTMLElement>(".cm-label"); if (l) { origLabels.set(id, l.textContent ?? ""); l.textContent = text; } }
    fire();   // ให้ coinMenu.ts คำนวณ layout ใหม่ (ไม่ซ่อนปุ่มตัวที่ 6+ ตอนย่อ · ไม่ตั้ง --cm-s เอง) ก่อนวัด
    compute();
  };
  const deactivate = () => {
    if (!active) return;
    active = false; open = false; sig = "";
    document.body.classList.remove("hudbar");
    for (const c of origOrder) grid.appendChild(c);
    bar.appendChild(gear);
    moreBtn?.remove(); panel?.remove(); moreBtn = moreBadge = panel = null;
    for (const [id, t] of origLabels) { const l = byId.get(id)?.querySelector<HTMLElement>(".cm-label"); if (l) l.textContent = t; }
    origLabels.clear();
    for (const p of ["top", "right", "left"]) nav.style.removeProperty(p);
    nav.style.removeProperty("--cm-s"); nav.style.removeProperty("--ch-tile"); nav.style.removeProperty("--ch-tile-min"); delete nav.dataset.align; delete nav.dataset.drop;
    nav.classList.remove("cm-open"); document.documentElement.style.removeProperty("--hudbar-bottom");
    window.dispatchEvent(new Event("resize"));   // coinMenu.ts คำนวณขนาด/แถวเดิมใหม่
  };
  const syncMode = () => { if (document.body.classList.contains("menu-bottom")) deactivate(); else activate(); };

  // ---- ตัวฟังเหตุการณ์ ----
  const onResize = (e: Event) => { if ((e as unknown as Record<string, unknown>)[SELF]) return; safeTopPx = null; safeRightPx = null; schedule(); };   // จอเปลี่ยนขนาด/หมุน: วัดขอบปลอดภัยใหม่
  const onDown = (e: PointerEvent) => { if (open && panel && moreBtn && !panel.contains(e.target as Node) && !moreBtn.contains(e.target as Node)) setOpen(false); };   // แตะนอกแผง = ปิด (ไม่กลืนการแตะ)
  const onKey = (e: KeyboardEvent) => {   // Esc: ปิดแผงก่อน (ไม่ให้ main.ts เปิดตั้งค่า/ปิดหน้าต่างอื่นในครั้งเดียวกัน)
    if (e.key === "Escape" && open) { setOpen(false); e.stopImmediatePropagation(); e.preventDefault(); }
  };
  window.addEventListener("resize", onResize);
  document.addEventListener("pointerdown", onDown, true);
  window.addEventListener("keydown", onKey, true);
  mq.addEventListener?.("change", schedule);
  const mo = new MutationObserver((recs) => {
    recs = recs.filter((r) => !(r.type === "childList" && [...Array.from(r.addedNodes), ...Array.from(r.removedNodes)].every(isProbe)));   // div วัดขอบของตัวเอง: ไม่นับ
    if (!recs.length) return;
    if (recs.some((r) => r.target === document.body)) syncMode();   // คลาส body เปลี่ยน (เมนูล่าง/มินิแมพ ซ้าย-ขวา/ซ่อนการ์ด)
    schedule();
  });
  mo.observe(document.body, { attributes: true, attributeFilter: ["class"], childList: true });   // childList: การ์ดตัวละคร/ป้ายอื่นที่เพิ่มเข้ามาทีหลัง
  mo.observe(nav, { attributes: true, attributeFilter: ["hidden", "class"], childList: true, characterData: true, subtree: true });   // ปุ่มปลดล็อก (hidden) · badge เปลี่ยน · ปุ่มถูกเลือก (on)

  syncMode();
  return {
    recompute: () => { if (active) compute(); },
    isOpen: () => open,
    destroy() {
      deactivate(); mo.disconnect(); ro.disconnect();
      window.removeEventListener("resize", onResize); document.removeEventListener("pointerdown", onDown, true); window.removeEventListener("keydown", onKey, true); mq.removeEventListener?.("change", schedule);
    },
  };
}
