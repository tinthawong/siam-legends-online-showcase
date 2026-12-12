// จัดตำแหน่งปุ่มบนจอเอง (ตั้งค่า → "จัดตำแหน่งปุ่ม"): ลากปุ่มโจมตี/ออโต้/จอยสติ๊ก/ปุ่มสกิล/ยา/มินิแมพ/เมนู ไปวางที่ต้องการ แล้วบันทึกต่อเครื่อง
// ไม่แตะโค้ดจัดวางเดิม: ใช้คุณสมบัติ CSS `translate` (แยกจาก `transform` ที่โค้ดเดิมใช้) เลื่อนจากตำแหน่งที่เกมวางให้ · เก็บเป็นสัดส่วนของจอ แยกแนวตั้ง/แนวนอน
// รีเซ็ต = ลบค่าที่เก็บ กลับไปใช้ตำแหน่งอัตโนมัติของเกม · ในโหมดจัด ทุกการสัมผัสถูกจับโดยฉากทับ (ปุ่มเกมไม่ทำงานระหว่างจัด)

import { UI_MAX, UI_MIN, applyUiScale, loadUiScale, saveUiScale } from "./devicePrefs";
import { canSetSkillSlot, openSkillSlotAt } from "./quickSlots";

const KEY = "hudDrag";
type Offsets = Record<string, [number, number]>;   // key → [dx/vw, dy/vh]
type Store = { landscape?: Offsets; portrait?: Offsets };

interface Target { key: string; label: string; el: HTMLElement }

const orient = (): "landscape" | "portrait" => (innerWidth >= innerHeight ? "landscape" : "portrait");
const load = (): Store => { try { const p = JSON.parse(localStorage.getItem(KEY) ?? "null"); return p && typeof p === "object" ? p : {}; } catch { return {}; } };
const save = (s: Store) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ไม่มี storage = ข้าม */ } };

/** ปุ่ม/ส่วนที่ย้ายได้ ณ ตอนนี้ (เฉพาะที่แสดงอยู่จริง) · key ของปุ่มสกิลอิงลำดับช่อง */
export function targets(): Target[] {
  const out: Target[] = [];
  const add = (key: string, label: string, el: Element | null) => { if (el instanceof HTMLElement && el.getClientRects().length) out.push({ key, label, el }); };
  add("atk", "ปุ่มโจมตี", document.getElementById("attack-btn"));
  add("auto", "ปุ่มออโต้", document.getElementById("auto-btn"));
  add("joy", "จอยสติ๊ก", document.getElementById("joystick"));
  document.querySelectorAll(".sb-slot").forEach((e, i) => add(`slot${i}`, `สกิล ${i + 1}`, e));
  add("pager", "ปุ่มเปลี่ยนหน้าสกิล", document.querySelector(".sb-pager"));
  add("potion", "ปุ่มยา", document.querySelector(".sb-potion:not(.sb-mana)"));
  add("mana", "ปุ่มยามานา", document.querySelector(".sb-mana"));
  add("map", "แผนที่ย่อ", document.getElementById("minimap-wrap"));
  add("menu", "เมนู", document.getElementById("coin-menu"));
  return out;
}

const clampDelta = (el: HTMLElement, dx: number, dy: number, curX: number, curY: number): [number, number] => {
  const r = el.getBoundingClientRect(), M = 4;
  const nx = Math.min(innerWidth - M - r.width, Math.max(M, r.left - curX + dx)) - (r.left - curX);
  const ny = Math.min(innerHeight - M - r.height, Math.max(M, r.top - curY + dy)) - (r.top - curY);
  return [nx, ny];
};

const CSS = `
body.hud-editing .hud-edit-target { outline: 2px dashed #ffd35a !important; outline-offset: 3px; }
#hud-edit-ov { position: fixed; inset: 0; z-index: 2990; touch-action: none; cursor: grab; background: rgba(0,0,0,.12); }
#hud-edit-bar { position: fixed; z-index: 3000; left: 50%; top: calc(env(safe-area-inset-top, 0px) + 8px); transform: translateX(-50%); display: flex; flex-wrap: wrap; gap: 8px; align-items: center; justify-content: center; max-width: calc(100vw - 16px); padding: 8px 10px; border-radius: 14px; background: rgba(18,7,9,.94); border: 2px solid #e8c36a; color: #f7e3a8; font: 700 14px 'Sarabun', sans-serif; box-shadow: 0 4px 18px rgba(0,0,0,.6); }
#hud-edit-bar span { flex: 1 1 100%; text-align: center; font-weight: 600; font-size: 13px; color: #f0d9b0; }
#hud-edit-bar button { min-height: 44px; padding: 0 16px; border-radius: 22px; border: 2px solid #e8c36a; background: #a8201f; color: #fff0c8; font: 700 15px 'Sarabun', sans-serif; cursor: pointer; }
#hud-edit-bar .hud-ui-s { flex: 1 1 100%; display: flex; align-items: center; gap: 8px; justify-content: center; font: 600 13px 'Sarabun', sans-serif; color: #f0d9b0; } #hud-edit-bar .hud-ui-s input { flex: 0 1 200px; min-height: 28px; } #hud-edit-bar .hud-ui-s b { min-width: 40px; color: #ffd35a; }
#hud-edit-bar button.g { background: #f7e3a8; color: #7a1515; }
#hud-edit-tip { position: fixed; z-index: 3000; pointer-events: none; padding: 2px 8px; border-radius: 10px; background: rgba(18,7,9,.9); color: #ffd35a; font: 700 12px 'Sarabun', sans-serif; transform: translate(-50%, -100%); display: none; }
#set-hud-edit { margin: 8px 0; padding: 8px 0; display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
#set-hud-edit b { flex: 1 1 100%; font-size: 13px; opacity: .85; font-weight: 600; }
#set-hud-edit button { min-height: 44px; padding: 0 14px; border-radius: 22px; cursor: pointer; font: 700 14px inherit; }
`;

export function mountHudDrag() {
  if (document.getElementById("hud-drag-css")) return;
  const st = document.createElement("style"); st.id = "hud-drag-css"; st.textContent = CSS; document.head.appendChild(st);
  let store = load();
  let editing = false, pending: Offsets = {};
  let curOrient = orient();

  const txOf = (el: HTMLElement): [number, number] => { const m = /(-?[\d.]+)px(?:\s+(-?[\d.]+)px)?/.exec(el.style.translate); return m ? [Number(m[1]), Number(m[2] ?? 0)] : [0, 0]; };   // เบราว์เซอร์ย่อ "12px 0px" เหลือ "12px" ได้
  const current = (): Offsets => (editing ? pending : store[orient()] ?? {});
  /** ใส่ค่าเลื่อนลงทุกปุ่ม (ปุ่มที่ไม่มีค่า = ล้าง translate กลับตำแหน่งเดิมของเกม) */
  const applyAll = () => {
    const offs = current();
    for (const t of targets()) {
      const o = offs[t.key];
      if (!o) { if (t.el.style.translate) t.el.style.translate = ""; continue; }
      // ค่าเก็บเป็นสัดส่วนจอ แต่ขนาดปุ่ม/ตำแหน่งตั้งต้นไม่ได้ย่อตามจอ (จอเตี้ยลง · ขนาด UI ใหญ่ขึ้น · แถวเมนูจัดใหม่) → ตัดให้อยู่ในจอทุกครั้ง ไม่ให้ปุ่มที่วางชิดขอบล่างหลุดจอ (ไม่แก้ค่าที่เก็บ)
      const raw: [number, number] = [o[0] * innerWidth, o[1] * innerHeight], r = t.el.getBoundingClientRect();
      const [nx, ny] = r.width || r.height ? clampDelta(t.el, raw[0], raw[1], ...txOf(t.el)) : raw;   // ซ่อนอยู่ (display:none กรอบ 0×0 ที่มุมจอ) = ไม่ clamp · เดิมคิดจากกรอบผิดแล้วเลื่อนเพิ่มทุก 1.2 วิ
      const want = `${nx.toFixed(1)}px ${ny.toFixed(1)}px`;
      if (t.el.style.translate !== want) t.el.style.translate = want;
    }
  };
  const hasAny = () => Object.keys(store[orient()] ?? {}).length > 0;
  setInterval(() => { if (editing) return; if (orient() !== curOrient) curOrient = orient(); if (hasAny()) applyAll(); }, 1200);   // ปุ่มสกิลถูกสร้างใหม่เมื่อเรียนสกิล/เปลี่ยนหน้า
  addEventListener("resize", () => { if (!editing) applyAll(); });

  // ---------- โหมดจัด ----------
  let ov: HTMLDivElement | null = null, bar: HTMLDivElement | null = null, tip: HTMLDivElement | null = null;
  let drag: { t: Target; sx: number; sy: number; baseX: number; baseY: number } | null = null;

  const markTargets = (on: boolean) => { for (const t of targets()) t.el.classList.toggle("hud-edit-target", on); if (!on) document.querySelectorAll(".hud-edit-target").forEach((e) => e.classList.remove("hud-edit-target")); };
  const hitTarget = (x: number, y: number): Target | null => {
    let best: Target | null = null, bestA = Infinity;
    for (const t of targets()) {
      const r = t.el.getBoundingClientRect(), P = 8;
      if (x >= r.left - P && x <= r.right + P && y >= r.top - P && y <= r.bottom + P) { const a = r.width * r.height; if (a <= bestA) { best = t; bestA = a; } }   // ซ้อนกัน = เลือกชิ้นเล็กกว่า
    }
    return best;
  };

  function enter() {
    if (editing) return;
    editing = true; curOrient = orient(); pending = JSON.parse(JSON.stringify(store[curOrient] ?? {}));
    document.body.classList.add("hud-editing"); markTargets(true);
    ov = document.createElement("div"); ov.id = "hud-edit-ov";
    bar = document.createElement("div"); bar.id = "hud-edit-bar";
    bar.innerHTML = '<span>ลากปุ่มที่มีกรอบเส้นประไปวางตำแหน่งที่ต้องการ · แตะปุ่มสกิลเฉย ๆ = เลือกช่อง hotkey ของสกิลนั้น</span><label class="hud-ui-s">ขนาด UI <b data-uiv></b><input type="range" data-ui min="' + UI_MIN + '" max="' + UI_MAX + '" step="5"></label><button type="button" data-ok>บันทึก</button><button type="button" class="g" data-reset>รีเซ็ตทั้งหมด</button><button type="button" class="g" data-cancel>ยกเลิก</button>';
    tip = document.createElement("div"); tip.id = "hud-edit-tip";
    document.body.append(ov, bar, tip);
    ov.addEventListener("pointerdown", (e) => {
      const t = hitTarget(e.clientX, e.clientY); if (!t) return;
      e.preventDefault(); ov!.setPointerCapture?.(e.pointerId);
      const [bx, by] = txOf(t.el); drag = { t, sx: e.clientX, sy: e.clientY, baseX: bx, baseY: by };
      tip!.textContent = t.label; tip!.style.display = "block";
    });
    ov.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const [nx, ny] = clampDelta(drag.t.el, drag.baseX + e.clientX - drag.sx, drag.baseY + e.clientY - drag.sy, ...txOf(drag.t.el));
      drag.t.el.style.translate = `${nx.toFixed(1)}px ${ny.toFixed(1)}px`;
      const r = drag.t.el.getBoundingClientRect(); tip!.style.left = `${r.left + r.width / 2}px`; tip!.style.top = `${Math.max(14, r.top - 4)}px`;
      e.preventDefault();
    });
    const uiR = bar.querySelector<HTMLInputElement>("[data-ui]")!, uiV = bar.querySelector<HTMLElement>("[data-uiv]")!;
    uiR.value = String(loadUiScale()); uiV.textContent = `${uiR.value}%`;
    uiR.oninput = () => {   // ปรับขนาด UI ระหว่างจัดตำแหน่ง (ใช้ค่าเดียวกับ ตั้งค่า → ขนาด UI · เก็บทันที)
      const v = Number(uiR.value); saveUiScale(v); applyUiScale(v); uiV.textContent = `${v}%`;
      const sr = document.getElementById("set-ui-scale") as HTMLInputElement | null, sv = document.getElementById("set-ui-scale-v");
      if (sr) sr.value = String(v); if (sv) sv.textContent = `${v}%`;
      window.dispatchEvent(new Event("resize"));
    };
    const end = (e?: Event) => {
      if (!drag) return;
      const t = drag.t, moved = e instanceof PointerEvent ? Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) : 99;
      const [x, y] = txOf(t.el); pending[t.key] = [x / innerWidth, y / innerHeight]; drag = null; if (tip) tip.style.display = "none";
      const sk = t.el.dataset.skill;   // แตะปุ่มสกิลเฉย ๆ (ไม่ลาก) = เปิดหน้าต่างเลือกช่อง hotkey
      if (moved < 6 && sk && t.key.startsWith("slot") && canSetSkillSlot(sk)) { delete pending[t.key]; openSkillSlotAt(sk); }   // ชุดสกิล: เลือกสกิลใส่ช่องนี้ (รวมสกิลสายที่ยังไม่ได้ใส่)
    };
    // เลือกช่องเสร็จ ปุ่มสกิลถูกสร้างใหม่ → ใส่กรอบเส้นประ/ตำแหน่งที่ลากไว้กลับ
    const onOrder = () => { if (editing) setTimeout(() => { applyAll(); markTargets(true); }, 0); };
    window.addEventListener("qs-skill-order", onOrder);
    ov.addEventListener("pointerup", end); ov.addEventListener("pointercancel", end);
    bar.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest("button"); if (!b) return;
      if (b.hasAttribute("data-ok")) { store[curOrient] = pending; if (!Object.keys(pending).length) delete store[curOrient]; save(store); leave(); }
      else if (b.hasAttribute("data-reset")) { pending = {}; for (const t of targets()) t.el.style.translate = ""; }
      else leave();
    });
  }
  function leave() {
    editing = false; drag = null;
    ov?.remove(); bar?.remove(); tip?.remove(); ov = bar = tip = null;
    document.body.classList.remove("hud-editing"); markTargets(false);
    applyAll();   // ยกเลิก = กลับค่าที่บันทึกไว้
  }

  // ---------- ปุ่มในหน้าตั้งค่า ----------
  const slot = document.getElementById("set-layout-slot") ?? document.getElementById("settings-panel");
  if (slot && !document.getElementById("set-hud-edit")) {
    const row = document.createElement("div"); row.id = "set-hud-edit";
    row.innerHTML = '<b>ตำแหน่งปุ่มบนจอ (ลากวางเอง)</b><button type="button" class="pill gold" data-edit>จัดตำแหน่งปุ่ม</button><button type="button" class="pill" data-reset>รีเซ็ตตำแหน่ง</button>';
    row.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest("button"); if (!b) return;
      if (b.hasAttribute("data-edit")) { document.querySelector<HTMLElement>("#settings-panel .panel-close")?.click(); setTimeout(enter, 120); }
      else { delete store.landscape; delete store.portrait; save(store); applyAll(); for (const t of targets()) t.el.style.translate = ""; }
    });
    slot.appendChild(row);
  }
  document.addEventListener("open-hud-edit", () => enter());
  applyAll();
}
