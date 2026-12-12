// ปุ่มสกิลชุดใหม่ (?skillbtn=1): รวมสกิลเริ่มต้น + สกิลที่เรียนแล้วเป็นรายการเดียว แล้วจัดวาง
//   มือถือ = วงโค้ง 4 ปุ่ม/หน้า รอบปุ่มโจมตี (สลับหน้าได้) + แดช/AUTO/ยาเลือด · คอม = แถบล่างกลาง 8 ช่อง + ยา + แดช + ปุ่มโจมตี
// server ตัดสินทุกอย่างเหมือนเดิม (ปุ่มแค่ส่ง {t:"skill"} / {t:"use"} / attack) · ใช้โมเดลล้วน skillBarModel (สถานะ/คูลดาวน์/คีย์) และ skillLayout (ตำแหน่ง)
// ไม่เปลี่ยนสไตล์ปุ่มโจมตี/แดช/AUTO — แค่ย้ายตำแหน่ง (inline style) เมื่อเปิดแฟล็ก
import { LOADOUT_ATTACK, LOADOUT_BUFF, loadCap, loadKindOf, presetLoadout, promotable, promoteHighTier, splitLoadout } from "../../../shared/skillLoadout";
import type { SkillWire } from "../../../shared/skillRules";
import type { SkillDef } from "../../../shared/skills";
import { ITEMS } from "../../../shared/items";
import { POTION_COOLDOWN_MS } from "../../../shared/constants";
import { clampPage, keySlot, onCast, pageCount, skillStatus, tryUse, turnPage, tryUsePotion, potionSlots, potionSent, type PotionState, applyOrder, swapTo } from "./skillBarModel";
import { enableHotkeys, mountHotkeyDrag, onSlotsChange, openSlotChoice, registerSkillSlots, slotItem } from "./quickSlots";
import { asSkillDef, learnedList } from "./learnedSkillBar";
import { skillIconHtml } from "./skillIcons";
import { shouldAttackKey, type DashKeyEvent } from "./dashKey";
import { hud2Plan } from "./hud2/hud2Layout";
import { pcPagerWant, pcWants, placeAll, rectOf, wheelPlan, type Obstacle, type Placed, type Rect, type Want } from "./skillLayout";

export const MANA_ITEM = "potion_sky";   // ยาฟ้า (เติม SP) · ปุ่มอยู่ข้างยาเลือด คีย์ E
export const POTION_ITEM = "potion_red";   // ร้านแม่ค้ายา (npc_potion) ขายตัวนี้ · ใช้ผ่าน {t:"use"} → server usePotion

export interface SkillButtonsDeps {
  bar: HTMLElement;
  attack: HTMLButtonElement;
  auto: HTMLElement;
  starters: readonly SkillDef[];
  /** แสดงสกิลเริ่มต้นไหม (มีอาชีพแล้ว = ไม่แสดง สกิลที่เรียนเลื่อนขึ้นมาเรียงต่อจากช่องแรก) · ไม่ใส่ = แสดง */
  showStarters?(): boolean;
  defs(): readonly SkillWire[];
  levels(): Readonly<Record<string, number>>;
  sp(): number;
  hp(): { hp: number; maxHp: number };
  potionCount(): number;
  /** จำนวนไอเทมใดก็ได้ (ปุ่มยาใช้ยาที่ผู้เล่นตั้งเป็น hotkey ได้ เช่น ยาแดงใหญ่) · ไม่ใส่ = นับเฉพาะยาแดง/ยาฟ้า */
  count?(item: string): number;
  /** จำนวนยาฟ้า · SP/SP สูงสุด (ไม่ใส่ = ปุ่มยาฟ้าแสดงแต่กดไม่ได้) */
  manaCount?(): number;
  spInfo?(): { sp: number; maxSp: number };
  /** อาชีพผู้เล่น (ช่องบัฟตามอาชีพ · พระ 4 ช่อง) */
  cls?(): string | null;
  /** ช่องบัฟเพิ่ม (จุติครั้งที่ 4 +1) */
  buffExtra?(): number;
  useStarter(id: string): void;
  useLearned(id: string): void;
  usePotion(item: string): void;
  attackNow(): void;
  /** ชุดสกิลที่ใส่ช่องจาก server (โจมตี ≤ 6 บัฟ ≤ 2) · ไม่ใส่/null = แบบเดิม (ทุกสกิลที่เรียน เรียงตามที่จัดเองในเครื่อง) */
  loadout?(): { ids: string[]; saved: boolean } | null;
  setLoadout?(ids: string[]): void;
  /** ผู้เล่นตายอยู่ (กินยาไม่ได้) */
  dead?(): boolean;
  now?(): number;
  /** บังคับโหมด (เทสต์) · ไม่ใส่ = ดู (pointer: coarse) */
  wheel?: boolean;
}

/** คูลดาวน์ต่อท้ายป้าย SP ใต้ปุ่ม (ผู้ใช้สั่ง 2026-10-23 "เขียนคูลดาวน์ไว้ใต้ปุ่ม") เช่น " · 8วิ" · ไม่มีคูลดาวน์ = ไม่เขียน */
const cdLabel = (ms: number): string => { if (!(ms > 0)) return ""; const s = ms / 1000; return ` · ${s < 10 && s % 1 ? s.toFixed(1) : Math.round(s)}วิ`; };
interface Entry { def: SkillDef; wire: SkillWire | null; run(): void; icon: string; tip: string }
type Node = { id: string; el: HTMLButtonElement; cd: HTMLElement; cdt: HTMLElement; entry: Entry | null };

export const HOLD_ATTACK_MS = 450;   // กด Space ค้าง: ส่งโจมตีซ้ำทุกช่วงนี้ (target เดิม server ไม่ตีซ้ำถ้ายังไม่ถึงเวลา)

export function mountSkillButtons(d: SkillButtonsDeps) {
  const now = d.now ?? (() => performance.now());
  const wheel = d.wheel ?? matchMedia("(pointer: coarse)").matches;
  const perPage = wheel ? 4 : 8;
  const body = document.body;
  body.classList.add("sb", wheel ? "sb-wheel" : "sb-pc");
  let readyAt: Record<string, number> = {};
  let potionReadyAt = 0, manaReadyAt = 0;   // คูลดาวน์ยาเลือด/ยา SP แยกกัน (ตรงกับ server)
  let page = 0;
  let selUntil: Record<string, number> = {};
  let nodes: Node[] = [];
  let pager: HTMLButtonElement | null = null;
  const dashBtn = () => d.bar.querySelector<HTMLButtonElement>(".dash-btn");

  // ---------- ทูลทิป (คอม) : กล่องเดียว ลอยเหนือแถบ ไม่ทับปุ่ม · มือถือใช้ title เดิม ----------
  let tipEl: HTMLElement | null = null;
  const esc = (t: string) => t.replace(/[&<>]/g, (c) => (c === "&" ? "&amp;" : c === "<" ? "&lt;" : "&gt;"));
  function showTip(el: HTMLElement, text: string) {
    if (!tipEl) { tipEl = document.createElement("div"); tipEl.id = "sb-tip"; tipEl.hidden = true; document.body.appendChild(tipEl); }
    const [head, ...rest] = text.split("\n");
    tipEl.innerHTML = `<b>${esc(head)}</b>${esc(rest.join("\n"))}`;
    tipEl.hidden = false;
    const t = tipEl.getBoundingClientRect(), b = el.getBoundingClientRect();
    const top = Math.min(d.bar.getBoundingClientRect().top, b.top);   // เหนือปุ่มที่สูงสุดของแถบ (ปุ่มโจมตี) → ไม่ทับปุ่มไหนเลย
    const left = Math.max(4, Math.min(innerWidth - t.width - 4, (b.left + b.right) / 2 - t.width / 2));
    tipEl.style.left = `${Math.round(left)}px`; tipEl.style.top = `${Math.max(4, Math.round(top - t.height - 8))}px`;
  }
  const hideTip = () => { if (tipEl) tipEl.hidden = true; };
  function bindTip(el: HTMLElement, text: string) {
    if (wheel) { el.title = text; return; }
    el.removeAttribute("title"); el.dataset.tip = text;
    if (el.dataset.tipBound) return;
    el.dataset.tipBound = "1";
    el.addEventListener("pointerenter", (e) => { if ((e as PointerEvent).pointerType === "mouse") showTip(el, el.dataset.tip ?? ""); });
    el.addEventListener("pointerleave", hideTip);
    el.addEventListener("pointerdown", hideTip);
  }

  const entries = (): Entry[] => {
    const out: Entry[] = (d.showStarters?.() ?? true ? d.starters : []).map((s) => ({
      def: s, wire: null, run: () => d.useStarter(s.id),
      icon: `<img src="/sprites/fx/${s.fx}/${s.id === "flurry" ? 2 : 4}.png" alt="" draggable="false" />`,
      tip: `${s.name}\nSP ${s.sp}${s.cooldownMs ? ` · คูลดาวน์ ${s.cooldownMs / 1000} วิ` : ""}`,
    }));
    const lo = d.loadout?.() ?? null;
    let learned = learnedList(d.defs(), d.levels());
    if (lo) {   // ชุดสกิล: เฉพาะที่ใส่ช่อง เรียงโจมตีก่อนแล้วบัฟ (คอม: คีย์ 1–6 โจมตี · 7–8 บัฟ)
      const by = new Map(learned.map((w) => [w.id, w])), sp = splitLoadout(lo.ids, (id) => by.get(id)?.kind);
      learned = [...sp.attack, ...sp.buff].map((id) => by.get(id)).filter((w): w is SkillWire => !!w);
    }
    for (const w of learned) {
      out.push({
        def: asSkillDef(w), wire: w, run: () => d.useLearned(w.id), icon: skillIconHtml(w.iconId, "sm"),
        tip: `${w.name}\nSP ${w.sp ?? 0}${w.range ? ` · ระยะ ${w.range} ช่อง` : ""}${w.cooldownSec ? ` · คูลดาวน์ ${w.cooldownSec} วิ` : ""}`,
      });
    }
    return lo ? out : applyOrder(out, loadOrder(), (e) => e.def.id);   // ลำดับที่ผู้เล่นจัดเอง (ไม่มีชุดสกิลจาก server เท่านั้น)
  };
  /** ครั้งแรกที่ server ยังไม่มีชุดที่บันทึก: ส่งลำดับที่ผู้เล่นเคยจัดไว้ในเครื่องให้เป็นชุดเริ่มต้น (server ตัดเกินโควตาเอง) */
  let loSent = false;
  function syncLoadoutOnce() {
    const lo = d.loadout?.();
    if (!lo || lo.saved || loSent || !d.setLoadout) return;
    const learned = learnedList(d.defs(), d.levels()).filter((w) => lo.ids.includes(w.id));   // เฉพาะชุดที่ server เลือกให้ (ขั้นสูงก่อน) · เดิมส่งทุกสกิลเรียงพื้นฐานก่อน → server ตัดสกิลสายทิ้งเกินโควตา แล้วจำว่า "ตั้งใจเอาออก"
    if (!learned.length) return;
    loSent = true;
    d.setLoadout(applyOrder(learned, loadOrder(), (w) => w.id).map((w) => w.id));
  }
  /** หน้าต่างใส่ช่อง (ชุดสกิล): เลือกช่องโจมตี/บัฟ → แทนตัวที่อยู่ช่องนั้น (สกิลที่อยู่ในชุดแล้ว = สลับช่อง) */
  function openLoadoutSlot(id: string): boolean {
    const lo = d.loadout?.();
    if (!lo || !d.setLoadout) return false;
    const by = new Map(learnedList(d.defs(), d.levels()).map((w) => [w.id, w])), w = by.get(id), k = w ? loadKindOf(w.kind, w.id) : null;
    if (!w || !k) return false;
    const sp = splitLoadout(lo.ids, (x) => by.get(x)?.kind), list = k === "attack" ? sp.attack : sp.buff, cap = loadCap(k, d.cls?.(), d.buffExtra?.() ?? 0);
    openSlotChoice({
      title: `ใส่ช่อง: ${w.name}`, sub: `สกิลโจมตีใส่ได้ ${LOADOUT_ATTACK} ช่อง บัฟ ${loadCap("buff", d.cls?.(), d.buffExtra?.() ?? 0)} ช่อง · สกิลที่ไม่ได้ใส่ช่องใช้ไม่ได้ (บอทก็ใช้ไม่ได้)`,
      slots: Array.from({ length: cap }, (_, i) => ({ label: `${k === "attack" ? "ช่องโจมตี" : "ช่องบัฟ"} ${i + 1}`, who: list[i] ? by.get(list[i])?.name ?? list[i] : "ว่าง", current: list[i] === id })),
      onPick: (i) => {
        const next: (string | undefined)[] = [...list], cur = next.indexOf(id);
        if (cur >= 0) { next[cur] = next[i]; next[i] = id; } else next[i] = id;
        const mine = next.filter((x): x is string => !!x);
        d.setLoadout!(k === "attack" ? [...mine, ...sp.buff] : [...sp.attack, ...mine]);
      },
      // เอาออกจากช่อง (ผู้ใช้สั่ง 2026-10-23): server จำว่าตั้งใจเอาออก ไม่เติมกลับเอง · สกิลนอกช่องใช้ไม่ได้
      ...(lo.ids.includes(id) ? { extra: { label: "เอาออกจากช่อง", onClick: () => d.setLoadout!(lo.ids.filter((x) => x !== id)) } } : {}),
    });
    return true;
  }
  /** แตะ/คลิกขวาปุ่มบนแถบ (ชุดสกิล): เลือกสกิลที่จะอยู่ช่องนี้ จากสกิลชนิดเดียวกันที่เรียนแล้วทั้งหมด (รวมสกิลสายที่ยังไม่ได้ใส่ช่อง)
   *  เดิมเปิดได้แค่ "ย้ายสกิลนี้ไปช่องอื่น" รายชื่อมีแต่สกิลที่อยู่ในช่อง (ขั้น 1–2) ผู้เล่นเข้าใจว่าสกิลสายใส่ช่องไม่ได้ (แจ้ง 2026-11-05) */
  function openLoadoutAt(id: string): boolean {
    const lo = d.loadout?.();
    if (!lo || !d.setLoadout || !lo.ids.includes(id)) return false;
    const learned = learnedList(d.defs(), d.levels()), by = new Map(learned.map((w) => [w.id, w])), w = by.get(id), k = w ? loadKindOf(w.kind, w.id) : null;
    if (!w || !k) return false;
    const sp = splitLoadout(lo.ids, (x) => by.get(x)?.kind), list = k === "attack" ? sp.attack : sp.buff, at = list.indexOf(id);
    const cands = learned.filter((x) => loadKindOf(x.kind, x.id) === k).sort((a, b) => b.tier - a.tier);
    openSlotChoice({
      title: `${k === "attack" ? "ช่องโจมตี" : "ช่องบัฟ"} ${at + 1}: เลือกสกิล`, sub: "เลือกสกิลที่จะใส่ช่องนี้ (สกิลที่อยู่ช่องอื่นจะสลับช่องกัน · สกิลที่ไม่ได้ใส่ช่องใช้ไม่ได้ บอทก็ใช้ไม่ได้)",
      slots: cands.map((c) => { const j = list.indexOf(c.id); return { label: c.name, who: j < 0 ? "ยังไม่ได้ใส่ช่อง" : `อยู่ช่อง ${j + 1}`, current: c.id === id }; }),
      onPick: (i) => {
        const pick = cands[i]?.id;
        if (!pick) return;
        const next = [...list], j = next.indexOf(pick);
        if (j >= 0) next[j] = id;
        next[at] = pick;
        d.setLoadout!(k === "attack" ? [...next, ...sp.buff] : [...sp.attack, ...next]);
      },
      extra: { label: "ย้ายสกิลนี้ไปช่องอื่น / เอาออก", onClick: () => setTimeout(() => openLoadoutSlot(id), 0) },
    });
    return true;
  }
  const loadoutLearnedWire = () => learnedList(d.defs(), d.levels()).filter((w) => !!loadKindOf(w.kind, w.id));
  const ORDER_KEY = "qs.skillOrder";
  function loadOrder(): string[] { try { const a = JSON.parse(localStorage.getItem(ORDER_KEY) ?? "[]"); return Array.isArray(a) ? a.filter((x): x is string => typeof x === "string") : []; } catch { return []; } }
  const saveOrder = (ids: string[]) => { try { if (ids.length) localStorage.setItem(ORDER_KEY, JSON.stringify(ids)); else localStorage.removeItem(ORDER_KEY); } catch { /* ไม่มี storage = ข้าม */ } };
  /** หน้าต่างเลือกช่องของสกิล id: เลือกช่องแล้วสลับกับสกิลที่อยู่ช่องนั้น */
  function openSkillSlot(id: string) {
    if (openLoadoutSlot(id)) return;
    const all = entries(), me = all.find((e) => e.def.id === id);
    if (!me) return;
    openSlotChoice({
      title: `ตั้ง hotkey: ${me.def.name}`, sub: "เลือกช่องที่จะให้สกิลนี้อยู่ (สลับกับสกิลที่อยู่ช่องนั้น)",
      slots: all.map((e, i) => ({ label: `${all.length > perPage ? `หน้า ${Math.floor(i / perPage) + 1} · ` : ""}ช่อง ${(i % perPage) + 1}`, who: e.def.name, current: e.def.id === id })),
      onPick: (i) => { saveOrder(swapTo(all.map((e) => e.def.id), id, i)); render(); window.dispatchEvent(new Event("qs-skill-order")); },
      onReset: () => { saveOrder([]); render(); window.dispatchEvent(new Event("qs-skill-order")); },
    });
  }
  registerSkillSlots({
    has: (id) => (d.loadout?.() ? learnedList(d.defs(), d.levels()).some((w) => w.id === id && !!loadKindOf(w.kind, w.id)) : entries().some((e) => e.def.id === id)),
    open: openSkillSlot,
    inBar: (id) => { const lo = d.loadout?.(); return !lo || lo.ids.includes(id); },
    openAt: (id) => { if (!openLoadoutAt(id)) openSkillSlot(id); },
    promotable: () => {
      const lo = d.loadout?.();
      if (!lo) return [];
      const ws = loadoutLearnedWire(), by = new Map(ws.map((w) => [w.id, w.name]));
      return promotable(lo.ids, ws, d.cls?.(), d.buffExtra?.() ?? 0).map((id) => by.get(id) ?? id);
    },
    promote: () => { const lo = d.loadout?.(); if (lo && d.setLoadout) d.setLoadout(promoteHighTier(lo.ids, loadoutLearnedWire(), d.cls?.(), d.buffExtra?.() ?? 0)); },
    loadoutIds: () => d.loadout?.()?.ids ?? null,
    applyLoadout: (ids) => { if (d.loadout?.() && d.setLoadout) d.setLoadout(presetLoadout(ids, loadoutLearnedWire(), d.cls?.(), d.buffExtra?.() ?? 0)); },   // ชุดเก่ามีสกิลที่ไม่ได้เรียนแล้ว = เติมช่องว่างด้วยสกิลที่เรียนแล้ว
    cls: () => d.cls?.() ?? null,
  });
  const state = () => ({ sp: d.sp(), now: now(), readyAt });

  function mkBtn(cls: string): HTMLButtonElement {
    const b = document.createElement("button");
    b.type = "button"; b.className = `skill-btn sb-btn ${cls}`;
    return b;
  }

  function render() {
    syncLoadoutOnce();
    for (const n of nodes) n.el.remove();
    pager?.remove(); nodes = []; pager = null;
    const all = entries();
    const pages = pageCount(all.length, perPage);
    page = clampPage(page, pages);
    for (let i = 0; i < perPage; i++) {
      const e = all[page * perPage + i] ?? null;
      const el = mkBtn(e ? "sb-slot" : "sb-slot empty");
      el.dataset.slot = String(i);
      if (e) {
        el.dataset.skill = e.def.id; bindTip(el, wheel ? e.tip : `${e.tip}\nคีย์ ${i + 1}`);
        el.innerHTML = `${e.icon}<span class="key">${wheel ? "" : i + 1}</span><span class="sp">SP ${e.def.sp}${cdLabel(e.def.cooldownMs)}</span><i class="cd"></i><b class="cdt"></b>`;
        // คลิกซ้าย/แตะ = ใช้สกิล · คลิกขวา (คอม) = เลือกช่อง hotkey ของสกิลนี้ · มือถือ: ตั้งใน จัดตำแหน่งปุ่ม (แตะปุ่มสกิลเฉย ๆ) หรือหน้าต่างสกิล
        el.addEventListener("pointerdown", (ev) => { ev.preventDefault(); if (ev.button === 0 || ev.pointerType !== "mouse") press(i); });
        el.addEventListener("contextmenu", (ev) => { ev.preventDefault(); if (!openLoadoutAt(e.def.id)) openSkillSlot(e.def.id); });
      } else {
        el.disabled = true; el.setAttribute("aria-hidden", "true");
        el.innerHTML = `<span class="key">${wheel ? "" : i + 1}</span><i class="cd"></i><b class="cdt"></b>`;
      }
      d.bar.appendChild(el);
      nodes.push({ id: e?.def.id ?? "", el, cd: el.querySelector(".cd")!, cdt: el.querySelector(".cdt")!, entry: e });
    }
    if (pages > 1) {
      pager = mkBtn("sb-pager");
      bindTip(pager, `สลับหน้าสกิล (${page + 1}/${pages})`);
      pager.innerHTML = `<span class="pg">${page + 1}/${pages}</span>`;
      pager.addEventListener("pointerdown", (ev) => { ev.preventDefault(); page = turnPage(page, pages, 1); render(); layout(true); });
      d.bar.appendChild(pager);
    }
    ensurePotion(); ensureMana(); syncPotionLook();
    paint();
    layout(true);
  }

  // ---------- ยาเลือด ----------
  let potion: HTMLButtonElement | null = null, potionCd: HTMLElement, potionCdt: HTMLElement, potionCount: HTMLElement;
  function ensurePotion() {
    if (potion) return;
    potion = mkBtn("sb-potion");
    const def = ITEMS[slotItem("hp")];
    bindTip(potion, `${def?.name ?? "ยาเลือด"}${wheel ? " (Q)" : " · Q"}\nเติมเลือด ${def?.heal ?? 0}`);
    potion.innerHTML = `<img src="/sprites/items/${def?.icon ?? "potion-red"}-64.png" alt="" draggable="false" /><span class="key">${wheel ? "" : "Q"}</span><span class="pcount"></span><i class="cd"></i><b class="cdt"></b>`;
    potion.addEventListener("pointerdown", (ev) => { ev.preventDefault(); pressPotion(); });
    d.bar.appendChild(potion);
    potionCd = potion.querySelector(".cd")!; potionCdt = potion.querySelector(".cdt")!; potionCount = potion.querySelector(".pcount")!;
  }
  // ปุ่มยาฟ้า (SP) ข้างยาเลือด: โมเดลเดิม (POTION_SOCKETS ช่อง 1) · คูลดาวน์ร่วมกับยาเลือด (server ใช้ nextPotionAt ตัวเดียว)
  let mana: HTMLButtonElement | null = null, manaCd: HTMLElement, manaCdt: HTMLElement, manaCount: HTMLElement;
  function ensureMana() {
    if (mana) return;
    mana = mkBtn("sb-potion sb-mana");
    const def = ITEMS[slotItem("sp")];
    bindTip(mana, `${def?.name ?? "ยาฟ้า"}${wheel ? "" : " · E"}
เติม SP ${def?.sp ?? 0}`);
    mana.innerHTML = `<img src="/sprites/items/${def?.icon ?? "potion-sky"}-64.png" alt="" draggable="false" /><span class="key">${wheel ? "" : "E"}</span><span class="pcount"></span><i class="cd"></i><b class="cdt"></b>`;
    mana.addEventListener("pointerdown", (ev) => { ev.preventDefault(); pressMana(); });
    d.bar.appendChild(mana);
    manaCd = mana.querySelector(".cd")!; manaCdt = mana.querySelector(".cdt")!; manaCount = mana.querySelector(".pcount")!;
  }
  function pressMana(): boolean {
    const r = tryUsePotion(1, potionState(), socks());
    if (!r.send) return false;
    d.usePotion(r.item);
    manaReadyAt = potionSent(now());
    paint();
    return true;
  }
  /** ยาที่ปุ่มยาเลือด/ยา SP ใช้ตอนนี้ (ผู้เล่นตั้งเองได้ที่ quickSlots · ค่าเริ่มต้น ยาแดง/ยาฟ้า) */
  // ยาที่ตั้งไว้หมด (นับรวมยาผูกตัวละคร) แต่มียาขนาดอื่นชนิดเดียวกัน = ปุ่มใช้/แสดงขนาดที่มีแทน (เล็ก→กลาง→ใหญ่) · ผู้เล่นแจ้ง 2026-10-22: เปลี่ยนไปใช้ยาขนาดอื่นแล้วปุ่ม Q ยังเป็นยาเล็ก 0
  const SIZES = { hp: ["potion_red", "potion_red_mid", "potion_red_big", "potion_red_xl", "potion_red_jar", "potion_hp2000", "potion_hp5000", "potion_purple"], sp: ["potion_sky", "potion_sky_mid", "potion_sky_big", "potion_sky_xl", "potion_sky_jar", "potion_sp2000", "potion_sp5000"] } as const;
  const haveOf = (item: string) => (d.count ? d.count(item) : item === POTION_ITEM ? d.potionCount() : item === MANA_ITEM ? d.manaCount?.() ?? 0 : 0);
  const effective = (g: "hp" | "sp") => { const want = slotItem(g); return haveOf(want) > 0 ? want : SIZES[g].find((x) => haveOf(x) > 0) ?? want; };
  const socks = () => [{ item: effective("hp"), gauge: "hp" as const }, { item: effective("sp"), gauge: "sp" as const }];
  /** เปลี่ยนรูป/ทูลทิปของปุ่มยาเมื่อผู้เล่นเปลี่ยน hotkey */
  const syncPotionLook = () => {
    for (const [el, i] of [[potion, 0], [mana, 1]] as const) {
      if (!el) continue;
      const item = socks()[i].item, def = ITEMS[item];
      if (el.dataset.item === item) continue;
      el.dataset.item = item;
      const img = el.querySelector<HTMLImageElement>("img"); if (img && def?.icon) img.src = `/sprites/items/${def.icon}-64.png`;
      bindTip(el, `${def?.name ?? item}${wheel ? "" : i === 0 ? " · Q" : " · E"}\n${def?.heal ? `เติมเลือด ${def.heal}` : `เติม SP ${def?.sp ?? 0}`}`);
    }
  };
  const potionState = (): PotionState => {
    const h = d.hp(), t = now(), s = d.spInfo?.() ?? { sp: d.sp(), maxSp: 0 };
    return { count: (item) => (d.count ? d.count(item) : item === POTION_ITEM ? d.potionCount() : item === MANA_ITEM ? d.manaCount?.() ?? 0 : 0), hp: h.hp, maxHp: h.maxHp, sp: s.sp, maxSp: s.maxSp, now: t, readyAt: potionReadyAt, readyAtSp: manaReadyAt, dead: d.dead?.() ?? h.hp <= 0 };
  };
  function pressPotion(): boolean {
    const r = tryUsePotion(0, potionState(), socks());
    if (!r.send) return false;
    d.usePotion(r.item);
    potionReadyAt = potionSent(now());   // กันกดซ้ำ (เวลาเดียวกับ server)
    paint();
    return true;
  }

  // ---------- กดใช้สกิล ----------
  function press(slot: number): boolean {
    const n = nodes[slot]; const e = n?.entry;
    if (!e) return false;
    const r = tryUse(e.def, state());
    if (!r.send) return false;
    e.run();
    selUntil[e.def.id] = now() + 350;   // "เลือกอยู่" = แสงทองชั่วครู่หลังกดผ่าน
    paint();
    return true;
  }

  function paint() {
    syncPotionLook();   // ยาที่ตั้งไว้หมดแล้วสลับไปขนาดอื่น = เปลี่ยนรูปปุ่มตาม
    const st = state(), t = st.now;
    for (const n of nodes) {
      const e = n.entry; if (!e) continue;
      const s = skillStatus(e.def, st);
      const cdMs = e.def.cooldownMs;
      n.el.classList.toggle("nosp", s.status === "no_sp");
      n.el.classList.toggle("oncd", s.status === "cooldown");
      n.el.classList.toggle("sel", (selUntil[e.def.id] ?? 0) > t);
      n.cd.style.setProperty("--p", `${cdMs > 0 ? Math.min(100, (s.cooldownLeftMs / cdMs) * 100) : 0}%`);
      n.cdt.textContent = s.cooldownLeftMs > 0 ? String(Math.ceil(s.cooldownLeftMs / 1000)) : "";
    }
    if (potion) {
      const p = potionSlots(potionState(), socks())[0];
      potion.classList.toggle("nosp", p.status === "empty");   // เลือด/SP เต็ม: ไม่ทำปุ่มเทา (ผู้เล่นเข้าใจว่าปุ่มเสีย 2026-11-02) ขึ้นคำว่า "เต็ม" แทน
      potion.classList.toggle("oncd", p.status === "cooldown");
      potion.dataset.status = p.status;
      potionCount.textContent = String(p.count);
      potionCd.style.setProperty("--p", `${Math.min(100, (p.cooldownLeftMs / POTION_COOLDOWN_MS) * 100)}%`);
      potionCdt.textContent = p.cooldownLeftMs > 0 ? String(Math.ceil(p.cooldownLeftMs / 1000)) : p.status === "full" ? "เต็ม" : "";
    }
    if (mana) {
      const p = potionSlots(potionState(), socks())[1];
      mana.classList.toggle("nosp", p.status === "empty");   // เลือด/SP เต็ม: ไม่ทำปุ่มเทา (ผู้เล่นเข้าใจว่าปุ่มเสีย 2026-11-02) ขึ้นคำว่า "เต็ม" แทน
      mana.classList.toggle("oncd", p.status === "cooldown");
      mana.dataset.status = p.status;
      manaCount.textContent = String(p.count);
      manaCd.style.setProperty("--p", `${Math.min(100, (p.cooldownLeftMs / POTION_COOLDOWN_MS) * 100)}%`);
      manaCdt.textContent = p.cooldownLeftMs > 0 ? String(Math.ceil(p.cooldownLeftMs / 1000)) : p.status === "full" ? "เต็ม" : "";
    }
  }

  // ---------- จัดวาง ----------
  const vis = (e: Element | null): Rect | null => {
    if (!e || (e as HTMLElement).hidden) return null;
    const cs = getComputedStyle(e); if (cs.display === "none" || cs.visibility === "hidden") return null;
    const b = e.getBoundingClientRect();
    // ตัดระยะที่ผู้เล่นลากย้ายเอง (hudDrag ใช้ CSS translate) ออก: การวางปุ่มอัตโนมัติอ้างตำแหน่งเดิมของแต่ละชิ้น
    // ไม่งั้นลากปุ่มโจมตี/มินิแมพ/จอย แล้วปุ่มสกิลที่วางล้อมมันจะวิ่งตามไปทั้งชุด (ผู้ใช้อยากแยกวางทีละปุ่ม)
    const m = /(-?[\d.]+)px\s+(-?[\d.]+)px/.exec((e as HTMLElement).style?.translate ?? "");
    const dx = m ? Number(m[1]) : 0, dy = m ? Number(m[2]) : 0;
    return b.width > 0 && b.height > 0 ? [b.left - dx, b.top - dy, b.right - dx, b.bottom - dy] : null;
  };
  const OBST = ["#minimap-wrap", "#hud-card .hc", "#coin-menu", "#chat-coin", "#chat", "#joystick", "#hud-exp", "#party-ui", "#hud-status", "#menu"];
  function obstacles(): Obstacle[] {
    const o: Obstacle[] = [];
    for (const sel of OBST) { const r = vis(document.querySelector(sel)); if (r) o.push({ kind: "rect", r }); }
    return o;
  }
  let sig = "", lastPlan: Placed[] = [];
  const exp = () => { const r = vis(document.getElementById("hud-exp")); return r ? r[3] - r[1] : 18; };

  function attackGeom() {
    const vw = innerWidth, vh = innerHeight;
    const r = vis(d.attack);
    if (r) return { cx: (r[0] + r[2]) / 2, cy: (r[1] + r[3]) / 2, D: r[2] - r[0] };
    // ปุ่มโจมตีถูกซ่อน (ค่าตั้ง): ใช้ตำแหน่งตาม CSS ปกติ
    const D = Math.min(vmin() * 0.22, 170);
    return { cx: vw - 12 - D / 2, cy: vh - exp() - 10 - D / 2, D };
  }
  const vmin = () => Math.min(innerWidth, innerHeight);

  function style(el: HTMLElement, p: { cx: number; cy: number; size: number }, h = p.size) {
    const s = el.style;
    s.setProperty("position", "fixed", "important");
    s.setProperty("right", "auto", "important"); s.setProperty("bottom", "auto", "important");
    s.setProperty("left", `${Math.round(p.cx - p.size / 2)}px`, "important"); s.setProperty("top", `${Math.round(p.cy - h / 2)}px`, "important");
    s.setProperty("width", `${Math.round(p.size)}px`, "important"); s.setProperty("height", `${Math.round(h)}px`, "important");
    s.setProperty("margin", "0", "important");
  }

  function layout(force = false) {
    const vw = innerWidth, vh = innerHeight, hasPager = !!pager;
    const obs = obstacles();
    const s2 = JSON.stringify([vw, vh, hasPager, document.body.classList.contains("compact-hud"), nodes.length, obs.map((o) => (o.kind === "rect" ? o.r.map(Math.round) : 0)), attackGeom()]);
    if (!force && s2 === sig) return;
    sig = s2;
    let plan: Placed[];
    const dash = dashBtn();
    if (wheel) {
      const a = attackGeom();
      obs.push({ kind: "circle", cx: a.cx, cy: a.cy, r: a.D / 2 });
      plan = document.body.classList.contains("hud2") ? hud2Plan(vw, vh, nodes.length, hasPager) : wheelPlan(a, hasPager, document.body.classList.contains("compact-hud"), obs, vw, vh);
    } else {
      d.attack.hidden = false;   // คอม: ปุ่มโจมตีแสดงเสมอเมื่อเปิดแฟล็ก (ไม่ขึ้นกับค่าตั้ง ctl.<device>)
      // แถวชิดขวาของแชท/กรอบสถานะที่ล้ำเข้าแถบล่างฝั่งซ้าย (ไม่ทับ) · ไม่มี = กึ่งกลางจอ
      const bandTop = vh - exp() - 12 - 84 - 4;
      const left = obs.reduce((m, o) => (o.kind === "rect" && o.r[3] > bandTop && o.r[1] < vh - exp() && o.r[2] - o.r[0] < vw * 0.9 && (o.r[0] + o.r[2]) / 2 < vw / 2 ? Math.max(m, o.r[2]) : m), 0);
      const p = pcWants(vw, vh - exp() - 12, left, vw);
      const wants: Want[] = [...p.wants];
      if (hasPager) wants.push(pcPagerWant(p));
      plan = placeAll(wants, obs.filter((o) => !(o.kind === "rect" && o.r[2] - o.r[0] > vw * 0.9)), vw, vh);   // แถบ EXP เต็มจอไม่นับ (แถวอยู่เหนือมันอยู่แล้ว)
    }
    lastPlan = plan;
    if (document.body.classList.contains("hud2")) nodes.forEach((n, i) => { const k = n.el.querySelector(".key"); if (k) k.textContent = String(i + 1); });   // ป้ายเลขช่องตามแบบ (hud2)
    const by = new Map(plan.map((p) => [p.id, p]));
    nodes.forEach((n, i) => { const p = by.get(`s${i}`); if (p) style(n.el, p); });
    const set = (id: string, el: HTMLElement | null) => { const p = by.get(id); if (p && el) style(el, p); };
    set("pager", pager); set("potion", potion); set("mana", mana); set("dash", dash);
    if (mana) mana.style.setProperty("display", by.get("mana")?.failed ? "none" : "", by.get("mana")?.failed ? "important" : "");   // จอแน่นจนไม่มีที่วางยาฟ้า = ซ่อน (ยาเลือด/สกิลไม่โดนเบียด)
    if (wheel) set("auto", d.auto);
    else { const p = by.get("attack"); if (p) style(d.attack, p); }
    // #skill-bar เองเป็นกล่องครอบทุกปุ่ม (ไม่รับสัมผัส) — กล่องเควสใช้หลบ
    const all = plan.filter((p) => by.has(p.id) && !(p.id === "mana" && p.failed)).map(rectOf);
    if (all.length) {
      const u: Rect = [Math.min(...all.map((r) => r[0])), Math.min(...all.map((r) => r[1])), Math.max(...all.map((r) => r[2])), Math.max(...all.map((r) => r[3]))];
      const s = d.bar.style;
      s.setProperty("position", "fixed", "important"); s.setProperty("right", "auto", "important"); s.setProperty("bottom", "auto", "important");
      s.setProperty("left", `${u[0]}px`, "important"); s.setProperty("top", `${u[1]}px`, "important");
      s.setProperty("width", `${u[2] - u[0]}px`, "important"); s.setProperty("height", `${u[3] - u[1]}px`, "important");
    }
    // ป้ายต้นทุน SP อ่านไม่ชัดเมื่อปุ่มเล็ก → ซ่อนบนปุ่มที่ < 50px (ยังมีใน tooltip)
    nodes.forEach((n, i) => n.el.classList.toggle("tiny", (by.get(`s${i}`)?.size ?? 99) < 40));
  }

  // ---------- คีย์ ----------
  const typing = (t: HTMLElement | null) => !!t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable);
  const onKey = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement | null;
    if (e.altKey || e.ctrlKey || e.metaKey || e.repeat || e.isComposing || typing(t)) return;
    if (e.code === "KeyQ") { pressPotion(); return; }
    if (e.code === "KeyE") { pressMana(); return; }
    const slot = keySlot(e.code, e.key);
    if (slot !== null && slot < perPage) press(slot);
  };
  window.addEventListener("keydown", onKey);

  // Space = โจมตี กดค้างได้ (ตีซ้ำเป็นช่วง) · เดินด้วยการคลิกเมาส์ทำพร้อมกันได้
  let holdTimer = 0, held = false;
  const stopHold = () => { held = false; if (holdTimer) { clearInterval(holdTimer); holdTimer = 0; } d.attack.classList.remove("held"); };
  const toEv = (e: KeyboardEvent): DashKeyEvent => ({ code: e.code, repeat: e.repeat, isComposing: e.isComposing, altKey: e.altKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey, target: e.target as HTMLElement | null });
  const onSpaceDown = (e: KeyboardEvent) => {
    if (!shouldAttackKey(toEv(e))) return;
    e.preventDefault();
    if (e.repeat || held) return;
    held = true; d.attack.classList.add("held");
    d.attackNow();
    holdTimer = window.setInterval(() => d.attackNow(), HOLD_ATTACK_MS);
  };
  const onSpaceUp = (e: KeyboardEvent) => { if (e.code === "Space") stopHold(); };
  window.addEventListener("keydown", onSpaceDown);
  window.addEventListener("keyup", onSpaceUp);
  window.addEventListener("blur", stopHold);

  // ---------- ป้ายคีย์ปุ่มแดช/โจมตีบนคอม ----------
  function badges() {
    if (wheel) return;
    const db = dashBtn(); const k = db?.querySelector<HTMLElement>(".key");
    if (k) k.textContent = "Shift";
    if (db) bindTip(db, "แดช · Shift");
    if (!d.attack.querySelector(".key")) { const s = document.createElement("span"); s.className = "key sb-atk-key"; s.textContent = "Space"; d.attack.appendChild(s); }
    bindTip(d.attack, "โจมตี · Space\nกดครั้งเดียว = ตีเป้าที่ล็อกอยู่\nกดค้าง = โจมตีต่อเนื่อง ใช้คู่กับคลิกเมาส์เพื่อเดินถอย");
  }

  let layoutN = 0;
  const timer = window.setInterval(() => { paint(); if (++layoutN % 5 === 0) layout(); }, 200);   // ตำแหน่งปุ่มเช็กทุก 1 วิ (วัดตำแหน่งสิ่งกีดขวางทุก 0.2 วิ = บังคับ layout ถี่ · ผู้ใช้แจ้ง FPS ตก 2026-10-23) · จอเปลี่ยนขนาด = วางทันที
  const onResize = () => layout(true);
  window.addEventListener("resize", onResize);
  window.addEventListener("resize", hideTip);
  new MutationObserver(() => { if (!wheel && d.attack.hidden) layout(true); }).observe(d.attack, { attributes: true, attributeFilter: ["hidden"] });
  badges();
  render();
  enableHotkeys(); mountHotkeyDrag(); onSlotsChange(() => { syncPotionLook(); paint(); });
  document.fonts?.ready.then(() => layout(true)).catch(() => {});

  return {
    refresh() { render(); window.dispatchEvent(new Event("qs-skill-order")); },   // ชุดสกิลเปลี่ยน (ตอบจาก server) → โหมดจัดตำแหน่งปุ่มวางกรอบใหม่
    /** server ยืนยันว่าเราใช้สกิลนี้ → เริ่มวงคูลดาวน์ (ไม่ใช่สกิลในรายการ = false) */
    onCast(id: string, cdMs?: number): boolean {
      const e = entries().find((x) => x.def.id === id);
      if (!e) return false;
      readyAt = onCast(readyAt, cdMs !== undefined ? { ...e.def, cooldownMs: cdMs } : e.def, now());   // คูลดาวน์จริงจาก server (ลดจากพาสซีฟ/DEX แล้ว)
      paint();
      return true;
    },
    tip: () => tipEl, showTipFor: (sel: string) => { const el = document.querySelector<HTMLElement>(sel); if (el) showTip(el, el.dataset.tip ?? el.title); },
    press, pressPotion, pressMana, relayout: () => layout(true),
    plan: () => lastPlan, page: () => page,
    destroy() {
      clearInterval(timer); stopHold();
      window.removeEventListener("keydown", onKey); window.removeEventListener("keydown", onSpaceDown); window.removeEventListener("keyup", onSpaceUp); window.removeEventListener("resize", onResize);
      for (const n of nodes) n.el.remove(); pager?.remove(); potion?.remove(); mana?.remove(); tipEl?.remove();
    },
  };
}
