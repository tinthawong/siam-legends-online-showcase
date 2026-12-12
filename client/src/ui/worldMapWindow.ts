// หน้าต่างแผนที่โลกใหม่ (ค่าเริ่มต้น · ?worldmap=0 = แบบเดิม): สร้างลงใน #map-panel เดิม จึงใช้ปุ่มแผนที่ / คีย์ M / Esc / การซ่อน-แสดงเดิมทั้งหมด
// ข้อมูลโซน/สถานะ/ปุ่ม "นำไป" มาจากโมเดล shared/worldmap.ts (ผ่านเทสต์) · ซูม/เลื่อนมาจาก worldMapView.ts · หน้าตา = worldMap.css (--wm-*)
import "./worldMap.css";
import { MAPS } from "../../../shared/map";
import { WARP_COST, warpMapIds, mapOfZone, warpDecision, WORLD_ZONES, WORLD_ATLAS, atlasOfMap, type Atlas, goDecision, GO_LABEL, levelText, mapGraph, zoneById, zoneLevelState, zoneOfMap, zoneStatus, type WorldZone } from "../../../shared/worldmap";
import { buildMonsterBook, fmtChance, type BookMob } from "../../../shared/monsterBook";
import { clampView, focusView, labelsHidden, pinchFactor, zoomAt, type Box, type View } from "./worldMapView";

export interface WorldMapDeps {
  level(): number;                    // เลเวลผู้เล่นจริง
  mapId(): string | null;             // แมพที่ยืนอยู่ตอนนี้
  goTo(mapId: string): boolean;       // เดินไปใกล้ทางออกที่ไปแมพนั้น (GameScene.goToExitTo) คืน false = ทำไม่ได้
  close(): void;                      // ปิดหน้าต่างแผนที่
  money?(): number;                   // เบี้ยของผู้เล่น (ปุ่มวาป)
  vip?(): boolean;                    // มีบัตร VIP ที่ยังไม่หมดอายุ = วาปฟรี
  warp?(mapId: string): void;         // ส่งคำสั่งวาปไป server (เสียเบี้ย WARP_COST)
}

const NS = "http://www.w3.org/2000/svg";
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", parent?: HTMLElement, text?: string) => {
  const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; parent?.appendChild(e); return e;
};

export interface WorldMapApi { refresh(): void; paint(): void; pick(id: string): void; closeCard(): void; show(mapId: string): void; root: HTMLElement }
const mounted = new WeakMap<HTMLElement, WorldMapApi>();

export function mountWorldMap(root: HTMLElement, deps: WorldMapDeps): WorldMapApi {
  const prev = mounted.get(root);
  if (prev) return prev;   // เรียกซ้ำ (เช่น เข้าเกมใหม่ในหน้าเดิม) = ใช้ตัวเดิม ไม่สร้างหัว/ภาพ/ฉากมืดซ้ำ
  // กรอบเดียวกับหน้าต่างอื่น (.window.frame-lacquer: ภาพ ui/settings-frame, หัว .fl-head, ปุ่มปิด .panel-close.fl-x) แทนกรอบทองเดิมของ #map-panel
  root.classList.remove("gold-panel-theme");
  root.classList.add("wm2", "window", "frame-lacquer");
  // แผ่นแผนที่ตามแมพที่ยืนอยู่: เกาะสวรรค์ (ลานบัวทิพย์ ฯลฯ) = แผนที่สวรรค์ · ที่อื่น = แผนที่โลก (ผู้ใช้สั่ง 2026-10-30)
  let A: Atlas = WORLD_ATLAS;
  let [W, H] = A.size;
  const graph = mapGraph(MAPS);
  let main: WorldZone[] = [], city: WorldZone | null = null;
  const zById = (id: string) => zoneById(id, A), mOf = (id: string) => mapOfZone(id, A), zOf = (m: string | null | undefined) => zoneOfMap(m, A);

  // ---------- โครง ----------
  for (const [src, cls] of [["top-ornament", "fl-orn fl-top"], ["side-gem", "fl-orn fl-gem l"], ["side-gem", "fl-orn fl-gem r"]] as const) {
    const o = el("img", cls, root); o.src = `/ui/settings-frame/${src}.webp`; o.alt = ""; o.draggable = false;
  }
  const head = el("div", "fl-head", root), title = el("b", "fl-title", head);
  const t1 = el("span", "fl-t1", title, "World Map"), t2 = el("span", "fl-t2", title, "· แผนที่โลก (M)");
  const closeBtn = el("button", "panel-close fl-x", head); closeBtn.type = "button"; closeBtn.setAttribute("aria-label", "ปิด");
  const body = el("div", "fl-body", root);
  // แถบแท็บ: แผนที่โลก / สมุดมอนสเตอร์ & ดรอป · ปุ่มวาปด่วน (W)
  const tabsEl = el("div", "wm-tabs", body);
  const tab0 = el("button", "wm-tab on", tabsEl, "แผนที่โลก") as HTMLButtonElement, tab1 = el("button", "wm-tab", tabsEl);
  tab0.type = "button"; tab1.type = "button";
  el("span", "lg", tab1, "สมุดมอนสเตอร์ & ดรอป"); el("span", "sm", tab1, "สมุดมอน");
  const hintEl = el("span", "wm-hint", tabsEl, "แตะหมายเลขเพื่อดูรายละเอียด · ลากเพื่อเลื่อน · เลื่อนล้อเมาส์เพื่อซูม");
  const qwBtn = el("button", "wm-btn wm-qw", tabsEl); qwBtn.type = "button"; qwBtn.setAttribute("aria-label", "วาปด่วน"); qwBtn.hidden = !deps.warp;
  el("span", "", qwBtn, "⚡ วาป"); el("small", "", qwBtn, " (W)");
  const page = el("div", "wm-page", body), mainEl = el("div", "wm-main", page);
  const view = el("div", "wm-view", mainEl), stage = el("div", "wm-stage", view);
  const dexEl = el("div", "wm-dex", page); dexEl.hidden = true;
  const modal = el("div", "wm-modal", root); modal.hidden = true;
  const img = el("img", "", stage); img.alt = ""; img.draggable = false;
  const route = document.createElementNS(NS, "svg"); route.setAttribute("class", "wm-route"); stage.appendChild(route);
  const zoom = el("div", "wm-zoom", view);
  const mkZ = (txt: string, label: string, size?: string) => { const b = el("button", "", zoom, txt); b.type = "button"; b.setAttribute("aria-label", label); if (size) b.style.fontSize = size; return b; };
  const zIn = mkZ("+", "ขยาย"), zOut = mkZ("−", "ย่อ"), zFit = mkZ("⤢", "พอดีจอ", "15px");
  const card = el("div", "wm-card", mainEl), toastEl = el("div", "wm-toast", view);
  toastEl.setAttribute("role", "status");
  // การ์ดโซนเป็นแผงติดกับแผนที่ตลอด: จอแนวนอน (PC / มือถือแนวนอน) = แผงข้างขวา · มือถือแนวตั้ง = แผงใต้แผนที่ (จัดใน worldMap.css)
  // ข้อมูลมอน/ดรอปจริงจากสมุดมอน (shared/monsterBook) จัดตามชื่อแมพ
  const book = buildMonsterBook();
  const mapNameOf = (zoneId: string): string | null => { const id = mOf(zoneId); return id ? (MAPS as Record<string, { name: string }>)[id]?.name ?? null : null; };
  const mobsOfZone = (zoneId: string): BookMob[] => { const n = mapNameOf(zoneId); return n ? book.find((b) => b.map === n)?.mobs ?? [] : []; };

  const nodes = new Map<string, HTMLElement>();
  const pin = el("div", "wm-pin", stage, "คุณอยู่ที่นี่"); pin.hidden = true;
  let gateEl: HTMLElement | null = null;
  /** สร้างภาพ/จุดของแผ่น a (เรียกตอนเปิดหน้าต่างเมื่อแผ่นเปลี่ยน) */
  function useAtlas(a: Atlas) {
    A = a; [W, H] = a.size;
    main = a.zones.filter((z) => !z.hub).sort((x, y) => x.order - y.order); city = a.zones.find((z) => z.hub) ?? null;
    root.style.setProperty("--wm-aspect", String(W / H));
    stage.style.width = `${W}px`; stage.style.height = `${H}px`;
    img.src = a.image; route.setAttribute("viewBox", `0 0 ${W} ${H}`);
    for (const n of nodes.values()) n.remove();
    nodes.clear(); gateEl?.remove(); gateEl = null;
    for (const z of a.zones) {
      const n = el("div", `wm-node${z.hub ? " hub" : ""}`, stage); n.style.left = `${(z.x / W) * 100}%`; n.style.top = `${(z.y / H) * 100}%`;
      const hit = el("button", "wm-hit", n); hit.type = "button"; hit.setAttribute("aria-label", `${z.name} ${levelText(z)}`);
      const dot = el("span", "wm-dot", hit); el("span", "", dot, z.hub ? "★" : String(z.order));
      const lab = el("div", `wm-lab ${z.lab}`, n); el("b", "", lab, z.name); el("i", "", lab, levelText(z));
      hit.addEventListener("click", (e) => { e.stopPropagation(); pick(z.id); });
      nodes.set(z.id, n);
    }
    if (a.gate) {   // ประตูสวรรค์ (ป้ายอย่างเดียว ยังไม่มีแมพ)
      gateEl = el("div", "wm-node hub far", stage); gateEl.style.left = `${(a.gate.x / W) * 100}%`; gateEl.style.top = `${(a.gate.y / H) * 100}%`;
      const dot = el("span", "wm-dot", el("span", "wm-hit", gateEl)); el("span", "", dot, "◆");
      const lab = el("div", "wm-lab b", gateEl); el("b", "", lab, "ประตูสวรรค์"); el("i", "", lab, "ยังไม่เปิด");
    }
    stage.appendChild(pin);
    const heaven = a.key === "heaven";
    t1.textContent = heaven ? "Heaven Map" : "World Map"; t2.textContent = `· ${a.title} (M)`; tab0.textContent = a.title;
    selected = null;
  }

  // ---------- สถานะ ----------
  let selected: string | null = null;
  let v: View = { k: 1, x: 0, y: 0 };
  const box = (): Box => ({ vw: view.clientWidth, vh: view.clientHeight, w: W, h: H });

  const seg = (a: WorldZone, b: WorldZone, cls: string) => {
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, dx = b.x - a.x, dy = b.y - a.y;
    const p = document.createElementNS(NS, "path");
    p.setAttribute("class", `wm-seg ${cls}`); p.setAttribute("d", `M${a.x},${a.y} Q${mx - dy * 0.12},${my + dx * 0.12} ${b.x},${b.y}`);
    return p;
  };
  const paint = () => {
    const lv = deps.level(), at = deps.mapId();
    route.replaceChildren();
    if (city && main[0]) route.appendChild(seg(main[0], city, "hub"));
    for (let i = 0; i < main.length - 1; i++) {
      const st = zoneLevelState(main[i], lv);
      route.appendChild(seg(main[i], main[i + 1], st === "cleared" ? "done" : st === "now" ? "cur" : "up"));
    }
    for (const z of A.zones) {
      const s = zoneStatus(z, lv, at, A), n = nodes.get(z.id)!;
      n.classList.toggle("cleared", s.state === "cleared"); n.classList.toggle("far", s.state === "far");
      n.classList.toggle("here", s.here); n.classList.toggle("sel", selected === z.id);
    }
    const here = zOf(at);
    pin.hidden = !here;
    if (here) { pin.style.left = `${(here.x / W) * 100}%`; pin.style.top = `${(here.y / H) * 100}%`; }
  };
  const apply = () => {
    stage.style.transform = `translate(${v.x}px, ${v.y}px) scale(${v.k})`;
    stage.style.setProperty("--iz", String(1 / v.k));   // โหนด/ป้ายคงขนาดหน้าจอไม่ว่าซูมเท่าไร
    stage.classList.toggle("nolab", labelsHidden(v.k));
  };
  const focusHere = (full = false) => {
    const here = zOf(deps.mapId());
    v = focusView(box(), here ? here.x : W / 2, here ? here.y : H / 2, full || !here); apply();
  };
  let toastTimer = 0;
  const toast = (t: string) => { toastEl.textContent = t; toastEl.classList.add("on"); clearTimeout(toastTimer); toastTimer = window.setTimeout(() => toastEl.classList.remove("on"), 1800); };

  // ---------- การ์ดโซน ----------
  const defaultZone = () => zOf(deps.mapId())?.id ?? main[0]?.id ?? null;
  const closeCard = () => {
    selected = null; card.classList.remove("on"); view.classList.remove("card-on");
    const d = defaultZone();
    if (d) pick(d); else paint();   // แผงไม่ปิด: กลับไปแสดงโซนที่ยืนอยู่
  };
  // ข้อความปุ่ม 2 ขนาด: ยาว (จอกว้าง) / สั้น (มือถือ ให้ปุ่ม 3 ตัวพอดีหนึ่งแถว) — สลับด้วย CSS
  const labelBtn = (b: HTMLElement, long: string, short = long) => { b.replaceChildren(); el("span", "lg", b, long); el("span", "sm", b, short); };
  // รูปมอน: เฟรมแรกของท่าเดิน (sprites/monsters/<sheet>/walk_0.png) · โหลดไม่ได้/ไม่มีภาพ = ตัวอักษรแรกของชื่อเหมือนเดิม
  const monIcon = (parent: HTMLElement, mo: BookMob, big = false): HTMLElement => {
    const b = el("span", big ? "ico big" : "ico", parent, mo.name[0]);
    if (mo.sheet) { const im = document.createElement("img"); im.alt = ""; im.draggable = false; im.src = `/sprites/monsters/${mo.sheet}/walk_0.png`; im.onload = () => { b.textContent = ""; b.classList.add("has-img"); b.appendChild(im); }; }
    return b;
  };
  function pick(id: string) {
    const z = zById(id); if (!z) return;
    selected = id;
    const s = zoneStatus(z, deps.level(), deps.mapId(), A), d = goDecision(id, deps.mapId(), graph, A), mobs = mobsOfZone(id), mname = mapNameOf(id);
    card.replaceChildren();
    const cb = el("div", "wm-cbody", card);
    const ph = el("div", "ph", cb), num = el("span", "num", ph, z.hub ? "★" : String(z.order)); num.dataset.st = s.state;
    el("h3", "", ph, z.name);
    const row = el("div", "lvrow", cb);
    el("span", "lv", row, levelText(z));
    if (s.tag) el("span", `tag${s.here ? " here" : s.warn ? " warn" : ""}`, row, s.tag);
    el("p", "", cb, z.desc);
    el("div", "sep", cb);
    el("div", "sec", cb, "มอนสเตอร์ที่พบ");
    const list = el("div", "wm-mons", cb);
    if (!mobs.length) el("div", "wm-note", list, "ยังไม่มีข้อมูลมอนของแมพนี้");
    for (const mo of mobs) {
      const b = el("button", "mon", list); b.type = "button";
      monIcon(b, mo);
      const info = el("span", "mi", b), top = el("span", "mt", info);
      el("b", "", top, mo.name); el("small", "", top, `Lv.${mo.level}${mo.boss ? " · บอส" : ""}`);
      b.onclick = () => openDex(mname ?? "", mo.id);
    }
    if (d.reason) el("p", "why", cb, d.reason);
    const btns = el("div", "wm-row", card);
    const dx = el("button", "wm-btn cream", btns); labelBtn(dx, "ดูดรอปทั้งหมด", "ดูดรอป"); dx.type = "button"; dx.disabled = !mobs.length;
    dx.onclick = () => openDex(mname ?? "", "");
    const go = el("button", "wm-btn", btns); labelBtn(go, d.label, d.label === GO_LABEL ? "นำไป" : d.label); go.type = "button"; go.disabled = !d.enabled;
    go.onclick = () => {
      const now = goDecision(id, deps.mapId(), graph, A);   // ตัดสินซ้ำตอนกด (แมพอาจเปลี่ยนแล้ว)
      if (!now.enabled || !now.exitTo) { toast(now.reason ?? "ไปไม่ได้ตอนนี้"); return; }
      if (deps.goTo(now.exitTo)) { toast(`กำลังเดินไปยัง ${z.name}`); deps.close(); } else toast("เดินไปไม่ได้ในตอนนี้ ลองขยับเข้าใกล้ทางออก");
    };
    const target = mOf(id);
    if (deps.warp && target && warpMapIds().includes(target)) {   // วาปได้เฉพาะแมพบนแผนที่โลก (เกาะสวรรค์ไปทางเทพธิดา)   // ปุ่มวาป: เสียเบี้ย · กดแล้วขึ้นหน้าต่างยืนยัน
      const vip = !!deps.vip?.();
      const wd = warpDecision(target, deps.mapId(), deps.money?.() ?? 0, vip);
      const wp = el("button", "wm-btn warp", btns); labelBtn(wp, vip ? "วาปฟรี (VIP)" : `วาป ${WARP_COST.toLocaleString("en-US")} เบี้ย`, vip ? "วาปฟรี" : `วาป ${WARP_COST.toLocaleString("en-US")}`); wp.type = "button";
      wp.disabled = !wd.ok && wd.reason === "คุณอยู่ที่แมพนี้แล้ว"; if (!wd.ok && !wp.disabled) wp.classList.add("poor");
      wp.onclick = () => askWarp(id);   // (โซนแผนที่โลกเท่านั้น)
    }
    card.classList.add("on");
    paint();
  }

  // ---------- หน้าต่างย่อย: ยืนยันวาป / วาปด่วน ----------
  const closeModal = () => { modal.hidden = true; modal.replaceChildren(); };
  modal.addEventListener("click", (e) => { if (e.target === modal) closeModal(); });
  const dialog = (title: string, build: (c: HTMLElement) => void) => {
    modal.replaceChildren(); modal.hidden = false;
    const m = el("div", "wm-mdl", modal); m.setAttribute("role", "dialog"); m.setAttribute("aria-label", title);
    el("div", "t", m, title); build(el("div", "c", m));
  };
  const costText = () => (deps.vip?.() ? "ฟรี (บัตร VIP)" : `${WARP_COST.toLocaleString("en-US")} เบี้ย`);
  function askWarp(zoneId: string) {
    const z = zoneById(zoneId), target = mapOfZone(zoneId); if (!z || !target || !deps.warp) return;
    dialog("เดินทางไปที่นี่", (c) => {
      const wd = warpDecision(target, deps.mapId(), deps.money?.() ?? 0, !!deps.vip?.());
      const p = el("div", "", c); p.append("วาปไป "); el("b", "", p, z.name); p.append(` (${levelText(z)}) ?`);
      el("div", "wm-note", c, `ค่าวาป ${costText()} · เซิร์ฟเวอร์ตรวจเงื่อนไขอีกครั้งก่อนย้ายตัวละคร`);
      if (!wd.ok) el("div", "why", c, wd.reason ?? "วาปไม่ได้");
      const r = el("div", "wm-row", c);
      const no = el("button", "wm-btn cream", r, "ยกเลิก"); no.type = "button"; no.onclick = closeModal;
      const yes = el("button", "wm-btn", r, "ยืนยัน"); yes.type = "button"; yes.disabled = !wd.ok;
      yes.onclick = () => {
        const now = warpDecision(target, deps.mapId(), deps.money?.() ?? 0, !!deps.vip?.());
        if (!now.ok) { toast(now.reason ?? "วาปไม่ได้"); closeModal(); return; }
        deps.warp!(target); closeModal(); deps.close();
      };
    });
  }
  function openQuick() {
    if (!deps.warp) return;
    dialog("⚡ วาปด่วน", (c) => {
      el("div", "wm-note", c, "เลือกแมพที่เปิดแล้ว · เซิร์ฟเวอร์ตรวจเงื่อนไขซ้ำก่อนย้ายตัว");
      const list = el("div", "wl", c);
      for (const z of WORLD_ZONES) {
        const target = mapOfZone(z.id); if (!target || !warpMapIds().includes(target)) continue;
        const wd = warpDecision(target, deps.mapId(), deps.money?.() ?? 0, !!deps.vip?.());
        const b = el("button", "wi", list); b.type = "button"; b.disabled = !wd.ok && wd.reason === "คุณอยู่ที่แมพนี้แล้ว";
        el("span", "n", b, z.hub ? "★" : String(z.order));
        const t = el("span", "wt", b); el("b", "", t, z.name); el("small", "", t, `${levelText(z)}${!wd.ok ? ` · ${wd.reason}` : ""}`);
        el("span", "cost", b, deps.vip?.() ? "ฟรี" : `${WARP_COST.toLocaleString("en-US")}`);
        b.onclick = () => askWarp(z.id);
      }
      const cl = el("button", "wm-btn cream", c, "ปิด"); cl.type = "button"; cl.onclick = closeModal;
    });
  }
  qwBtn.onclick = openQuick;

  // ---------- แท็บสมุดมอนสเตอร์ & ดรอป ----------
  const EL_TH: Record<string, string> = { fire: "ไฟ", water: "น้ำ", wind: "ลม", earth: "ดิน", light: "แสง", dark: "มืด" };
  let tab = 0, dexMap = "", dexSel = "", dexDetail = false;
  function openDex(map: string, mobId: string) { dexMap = map; dexSel = mobId; dexDetail = !!mobId; setTab(1); }
  function renderDex() {
    dexEl.replaceChildren();
    const all = book.flatMap((b) => b.mobs.map((m) => ({ m, map: b.map })));
    const list = dexMap ? all.filter((x) => x.map === dexMap) : all;
    if (!list.find((x) => x.m.id === dexSel)) { dexSel = list[0]?.m.id ?? ""; }
    dexEl.classList.toggle("det", dexDetail);
    const dl = el("div", "wm-dl", dexEl), fl = el("div", "dlf", dl);
    const sel = el("select", "fc", fl); sel.setAttribute("aria-label", "เลือกแมพ");
    const o0 = el("option", "", sel, "ทุกแมพ"); o0.value = "";
    for (const b of book) { const o = el("option", "", sel, `${b.map} · Lv.${b.lo}–${b.hi}`); o.value = b.map; }
    sel.value = dexMap;
    sel.onchange = () => { dexMap = sel.value; dexSel = ""; dexDetail = false; renderDex(); };
    const items = el("div", "dll", dl);
    for (const x of list) {
      const b = el("button", `li${x.m.id === dexSel ? " on" : ""}`, items); b.type = "button";
      monIcon(b, x.m);
      const t = el("span", "wt", b); el("b", "", t, x.m.name); el("small", "", t, `Lv.${x.m.level}${x.m.boss ? " · บอส" : ""} · ${x.map}`);
      b.onclick = () => { dexSel = x.m.id; dexDetail = true; renderDex(); };
    }
    const dd = el("div", "dd", dexEl), cur = list.find((x) => x.m.id === dexSel);
    if (!cur) { el("div", "wm-note", dd, "ไม่มีข้อมูลมอน"); return; }
    const m = cur.m;
    const back = el("button", "wm-btn cream wm-back", dd, "‹ รายการมอน"); back.type = "button"; back.onclick = () => { dexDetail = false; renderDex(); };
    const hd = el("div", "dhd", dd); monIcon(hd, m, true);
    const ht = el("div", "", hd), nm = el("div", "dnm", ht); el("b", "", nm, m.name); el("span", "lv", nm, `Lv.${m.level}`);
    if (m.boss) el("span", "tag warn", nm, "บอส");
    el("div", "wm-note", ht, `พบที่ ${cur.map}${m.element ? ` · ธาตุ${EL_TH[m.element] ?? m.element}` : ""}`);
    const st = el("div", "stats", dd);
    for (const [k, v] of [["HP", m.hp.toLocaleString("en-US")], ["ATK", String(m.atk)], ["EXP", m.exp.toLocaleString("en-US")], ["เบี้ย", m.money[0] === m.money[1] ? String(m.money[0]) : `${m.money[0]}–${m.money[1]}`]]) { const t = el("div", "stat", st); el("i", "", t, k); el("b", "", t, v); }
    const zone = A.zones.find((z) => mapNameOf(z.id) === cur.map);
    if (zone) { const g = el("button", "wm-btn cream", dd, `ดู ${cur.map} บน${A.title}`); g.type = "button"; g.onclick = () => { setTab(0); pick(zone.id); }; }
    el("div", "sec", dd, "ของที่ดรอป");
    for (const dr of m.drops) {
      const r = el("div", "dr", dd), t = el("div", "dt", r); el("b", "", t, dr.label); if (dr.note) el("small", "", t, dr.note);
      el("b", "pc", r, dr.text ?? fmtChance(dr.chance));
    }
  }
  function setTab(n: number) {
    tab = n; tab0.classList.toggle("on", n === 0); tab1.classList.toggle("on", n === 1);
    mainEl.hidden = n !== 0; dexEl.hidden = n !== 1; hintEl.style.visibility = n === 0 ? "visible" : "hidden";
    root.classList.toggle("wm-dextab", n === 1);
    if (n === 1) renderDex(); else requestAnimationFrame(() => { v = clampView(v, box()); apply(); });
  }
  tab0.onclick = () => setTab(0); tab1.onclick = () => { dexDetail = false; setTab(1); };

  // ---------- ซูม / เลื่อน (เมาส์ ล้อ นิ้วเดียว สองนิ้ว) ----------
  const pts = new Map<number, { x: number; y: number }>();
  let moved = 0;
  const ignore = (t: EventTarget | null) => !!(t as HTMLElement | null)?.closest?.(".wm-card, .wm-zoom, .wm-hit");
  view.addEventListener("wheel", (e) => { e.preventDefault(); const r = view.getBoundingClientRect(); v = zoomAt(v, box(), e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - r.left, e.clientY - r.top); apply(); }, { passive: false });
  view.addEventListener("pointerdown", (e) => {
    if (ignore(e.target)) return;
    view.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved = 0; view.classList.add("drag");
  });
  view.addEventListener("pointermove", (e) => {
    const o = pts.get(e.pointerId); if (!o) return;
    const n = { x: e.clientX, y: e.clientY };
    if (pts.size === 1) {
      moved += Math.abs(n.x - o.x) + Math.abs(n.y - o.y); pts.set(e.pointerId, n);
      v = clampView({ k: v.k, x: v.x + n.x - o.x, y: v.y + n.y - o.y }, box()); apply();
    } else {
      const [i0, i1] = [...pts.keys()], a = pts.get(i0)!, b = pts.get(i1)!, d0 = Math.hypot(a.x - b.x, a.y - b.y);
      pts.set(e.pointerId, n);
      const a2 = pts.get(i0)!, b2 = pts.get(i1)!, r = view.getBoundingClientRect();
      moved += 10;   // สองนิ้ว = ไม่ใช่การแตะ
      v = zoomAt(v, box(), pinchFactor(d0, Math.hypot(a2.x - b2.x, a2.y - b2.y)), (a2.x + b2.x) / 2 - r.left, (a2.y + b2.y) / 2 - r.top); apply();
    }
  });
  const up = (e: PointerEvent) => { pts.delete(e.pointerId); if (!pts.size) view.classList.remove("drag"); };
  view.addEventListener("pointerup", up); view.addEventListener("pointercancel", up);
  const center = () => [view.clientWidth / 2, view.clientHeight / 2] as const;
  zIn.onclick = () => { v = zoomAt(v, box(), 1.4, ...center()); apply(); };
  zOut.onclick = () => { v = zoomAt(v, box(), 1 / 1.4, ...center()); apply(); };
  zFit.onclick = () => focusHere(true);
  closeBtn.onclick = () => deps.close();

  // ---------- เปิด/ปิด (ตามแอตทริบิวต์ hidden ของ #map-panel ที่ main.ts สลับ) ----------
  const visible = () => !root.hidden;
  // ฉากเกมด้านหลังมืดลง (ภาพอย่างเดียว ไม่รับการแตะ — ปิดด้วยปุ่มปิด / Esc / M เหมือนหน้าต่างอื่น)
  const backdrop = el("div", "wm-backdrop", document.body); backdrop.hidden = !visible();
  const syncBackdrop = () => { backdrop.hidden = !visible(); };
  const refresh = () => { if (!visible()) return; const a = atlasOfMap(deps.mapId()); if (a !== A) useAtlas(a); closeCard(); paint(); focusHere(); };
  new MutationObserver(() => { syncBackdrop(); if (visible()) refresh(); }).observe(root, { attributes: true, attributeFilter: ["hidden"] });
  window.addEventListener("resize", () => { if (visible()) { v = clampView(v, box()); apply(); } });
  // Esc: ถ้าการ์ดเปิดอยู่ ปิดการ์ดก่อน (ไม่ให้ไปปิดทั้งหน้าต่าง) · ไม่เปิด = ปล่อยให้ตัวจัดการ Esc เดิมปิดหน้าต่าง
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && visible() && !modal.hidden) { e.stopImmediatePropagation(); e.preventDefault(); closeModal(); return; }
  }, true);
  // วาปด่วนด้วยคีย์ W (อ่าน e.code = ตำแหน่งปุ่ม ใช้ได้ทั้งแป้นไทย/อังกฤษ · เดิมเช็ก "ๆ" ซึ่งอยู่ปุ่ม Q ชนดื่มยา) เฉพาะตอนหน้าต่างเปิดและไม่ได้พิมพ์อยู่
  // capture + stopImmediatePropagation: ไม่ให้ตัวจัด WASD สั่งตัวละครเดินขึ้นพร้อมกัน (ตรวจบั๊ก 2026-11-15)
  window.addEventListener("keydown", (e) => {
    if (e.code !== "KeyW" || !visible() || e.ctrlKey || e.altKey || e.metaKey || /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName ?? "")) return;
    e.stopImmediatePropagation(); e.preventDefault();
    if (e.repeat) return;
    if (modal.hidden) openQuick(); else closeModal();
  }, true);
  useAtlas(atlasOfMap(deps.mapId())); paint(); apply();
  if (visible()) refresh();
  /** เปิดแผ่นแผนที่ของแมพนั้น (เช่น แผนที่สวรรค์) เลื่อนไปที่โซนและเปิดการ์ดโซน · ปุ่มในประกาศ (เหตุการณ์ open-worldmap) · เปิดหน้าต่างครั้งถัดไป = กลับแผ่นของแมพที่ยืนอยู่ (refresh) */
  const show = (mapId: string) => {
    if (!visible()) return;
    const a = atlasOfMap(mapId); if (a !== A) useAtlas(a);
    closeCard(); paint();
    const z = zOf(mapId); if (!z) { focusHere(); return; }
    v = focusView(box(), z.x, z.y, false); apply(); pick(z.id);
  };
  const api: WorldMapApi = { refresh, paint, pick, closeCard, show, root };
  mounted.set(root, api);
  return api;
}
