// หน้าต่างสกิลใหม่ (ค่าเริ่มต้น · ?skillui=0 = ปิด) — กรอบ .frame-lacquer เดิม + ชุดภาพ ui/skill/window · DOM ล้วน ตรรกะอยู่ skillWindowModel.ts
// ขั้น A: ข้อมูลมาจากผู้เรียก (หน้าพรีวิวใส่ข้อมูลจำลอง) · จุดต่อ server = deps.confirm (ขั้น B เสียบทีหลัง) · ยังไม่ส่งอะไรออกเครือข่าย
import "./skillWindow.css";
import { skillWin2Enabled } from "./skillWin2Flag";
import { skillIconHtml } from "./skillIcons";
import { loadKindOf } from "../../../shared/skillLoadout";
import { applySkillLoadout, canSetSkillSlot, currentLoadout, openSkillSlotPicker, promotableSkills, promoteSkills, skillClass, skillInBar } from "./quickSlots";
import { PRESET_COUNT, activePreset, loadPresets, savePresets, withPreset } from "./skillPresets";
import * as M from "./skillWindowModel";
import type { SkillChange, SkillKind, SkillSnapshot, SkillState, SkillView, TierInfo } from "./skillWindowModel";

export interface SkillConfirmResult { ok: boolean; error?: string }
export interface SkillWindowDeps {
  /** ข้อมูลสกิลทั้งหมด (ทุกขั้น) */
  defs: () => SkillView[];
  tiers: () => TierInfo[];
  /** ค่าที่บันทึกล่าสุด (เลเวล แต้มรวม ระดับที่เรียน) — ภายหลังมาจาก server */
  snapshot: () => SkillSnapshot;
  /** จุดต่อ server: ส่งรายการที่เปลี่ยนแล้วตอบผล · ok = หน้าต่างบันทึกร่างเป็นค่าที่บันทึก · ขั้น A ตัวจำลองตอบ ok ทันที */
  confirm: (changes: SkillChange[]) => Promise<SkillConfirmResult> | SkillConfirmResult;
  /** ปิดหน้าต่าง (ปุ่ม ✕) */
  close?: () => void;
  toast?: (text: string) => void;
  /** รีเซ็ตสกิลทั้งหมด (จ่ายเบี้ย · ส่ง skill_reset ให้ server) — ไม่ใส่ = ไม่มีปุ่มรีเซ็ตสกิล (สวิตช์ปิด/หน้าพรีวิวเก่า เหมือนเดิม 100%) */
  reset?: () => Promise<SkillConfirmResult> | SkillConfirmResult;
  /** ราคารีเซ็ตที่ server ส่งมา (resetCost ในข้อความ skills) · ยังไม่มี/0 = ซ่อนปุ่ม */
  resetCost?: () => number | null | undefined;
  /** เบี้ยที่มี (ใช้ปิดปุ่มเมื่อไม่พอ · server ตรวจจริงอีกชั้น) */
  money?: () => number;
  /** อาชีพของผู้เล่น: undefined = ระบบอาชีพปิด (ไม่กรอง) · null = ยังไม่มีอาชีพ · มีค่า = แสดงสกิลสาย all + สายนั้นเท่านั้น (server ก็กรองให้อยู่แล้ว) */
  cls?: () => string | null | undefined;
  /** ระบบสาย (สวิตช์ปิด = ไม่ใส่/ว่าง = ไม่มีแท็บสาย): รายการสายให้เลือก + สายที่เลือกแล้ว + ข้อมูล Mastery */
  paths?: () => { list: PathChoice[]; chosen: string | null; spent: number; tier: number; steps: number[]; unlock: number } | undefined;
  /** เลือกสาย (ส่ง path_choose · server ตัดสิน) */
  choosePath?: (id: string) => Promise<SkillConfirmResult> | SkillConfirmResult;
}
export interface PathChoice { id: string; name: string; blurb: string; stats: string[]; masteryText: [string, string, string] }
export interface SkillWindowApi {
  root: HTMLElement;
  /** ดึง snapshot ใหม่ (เลเวล/แต้มเปลี่ยน): ร่างที่ยังทำได้คงไว้ */
  refresh(): void;
  select(id: string): void;
  setTier(tier: number): void;
  getState(): SkillState;
}

const KIND_TEXT: Record<SkillKind, string> = { active: "ท่าต่อสู้", passive: "ติดตัว", buff: "บัฟ" };
/** ป้ายชนิด: ท่าที่ใส่ช่องโจมตี (ผียักษ์ดูดเลือด) แสดงเป็นท่าต่อสู้ ไม่ใช่บัฟ (ผู้ใช้สั่ง 2026-10-30 "ไม่ใช่บัฟแต่เป็นสกิล") */
const kindText = (d: { id: string; kind: SkillKind }): string => KIND_TEXT[loadKindOf(d.kind, d.id) === "attack" ? "active" : d.kind];
const REPEAT_DELAY_MS = 400, REPEAT_EVERY_MS = 110;   // กด +/− ค้าง: เหมือนหน้าค่าพลัง (statTheme)
const mounted = new WeakMap<HTMLElement, SkillWindowApi>();
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", parent?: HTMLElement, text?: string) => {
  const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; parent?.appendChild(e); return e;
};

const rib = (parent: HTMLElement, text: string) => { const h = el("h3", "sk-rib", parent); el("span", "", h, text); };

interface Cell { def: SkillView; btn: HTMLButtonElement; sub: HTMLElement; pips: HTMLElement[]; tag: HTMLElement }

export function mountSkillWindow(root: HTMLElement, deps: SkillWindowDeps): SkillWindowApi {
  const prev = mounted.get(root);
  if (prev) return prev;
  root.classList.add("sk2", "window", "frame-lacquer", "panel-pop");
  // เลย์เอาต์มือถือ (sk-v2): เฉพาะอุปกรณ์สัมผัส (pointer: coarse เหมือน detectDevice) · PC (pointer: fine) ใช้เลย์เอาต์เดิมทุกขนาดจอ
  { const mq = matchMedia("(pointer: coarse)"), apply = () => root.classList.toggle("sk-v2", skillWin2Enabled(location.search) && mq.matches); apply(); mq.addEventListener?.("change", apply); }
  root.setAttribute("aria-label", "สกิล");
  root.replaceChildren();

  // ---------- โครงกรอบเดียวกับหน้าต่างอื่น ----------
  for (const [src, cls] of [["top-ornament", "fl-orn fl-top"], ["side-gem", "fl-orn fl-gem l"], ["side-gem", "fl-orn fl-gem r"]] as const) {
    const o = el("img", cls, root); o.src = `/ui/settings-frame/${src}.webp`; o.alt = ""; o.draggable = false;
  }
  const head = el("div", "fl-head", root), title = el("b", "fl-title", head);
  el("span", "fl-t1", title, "Skills"); el("span", "fl-t2", title, "· สกิล (K)");
  const closeBtn = el("button", "panel-close fl-x", head); closeBtn.type = "button"; closeBtn.setAttribute("aria-label", "ปิด");
  closeBtn.addEventListener("click", () => deps.close?.());
  const body = el("div", "fl-body", root);
  const wrap = el("div", "sk-wrap", body);

  const top = el("div", "sk-top", wrap), classEl = el("div", "sk-class", top), tabsEl = el("div", "sk-tabs", top);
  tabsEl.setAttribute("role", "tablist"); tabsEl.setAttribute("aria-label", "ขั้นสกิล");
  const scroll = el("div", "sk-scroll", wrap);
  const left = el("section", "sk-left", scroll), mid = el("section", "sk-mid", scroll);
  const presetBox = el("div", "sk-preset", left); presetBox.hidden = true;   // ชุดสกิล 1–3 (preset · ผู้เล่นขอ 2026-11-13)
  rib(left, "ท่าต่อสู้"); const cardsEl = el("div", "sk-cards", left);
  const hintEl = el("p", "sk-hint", left), legend = el("div", "sk-legend", left);
  for (const [k, t] of [["gold", "บันทึกแล้ว"], ["green", "รอยืนยัน"], ["empty", "ยังไม่ได้"]] as const) { const s = el("span", "sk-lg", legend); el("i", `sk-pip ${k}`, s); s.append(t); }
  const emptyEl = el("div", "sk-empty", left); emptyEl.hidden = true;
  const pathBox = el("div", "sk-path", left); pathBox.hidden = true;   // ขั้นสาย: การ์ดเลือกสาย (ยังไม่เลือก) หรือสรุปสาย+Mastery (เลือกแล้ว)
  rib(mid, "ติดตัว · บัฟ"); const tilesEl = el("div", "sk-tiles", mid);

  // ---------- แผงรายละเอียด ----------
  const detail = el("aside", "sk-detail", wrap);
  const dScroll = el("div", "sk-d-scroll", detail);
  const dTop = el("div", "sk-d-top", dScroll), dSock = el("span", "sk-sock", dTop), dIco = el("span", "sk-ico", dSock);
  const dHead = el("div", "sk-d-head", dTop), dName = el("b", "sk-d-name", dHead), dKind = el("span", "sk-d-kind", dHead);
  const dDesc = el("p", "sk-d-desc", dScroll);
  el("div", "sk-div", dScroll);
  const dRows = el("div", "sk-d-rows", dScroll), dMeta = el("div", "sk-d-meta", dScroll), dNotes = el("div", "sk-d-notes", dScroll);
  const dLv = el("div", "sk-d-lv", detail);
  const minus = el("button", "sk-rbtn minus", dLv), dLvMid = el("div", "sk-d-lvmid", dLv), plus = el("button", "sk-rbtn plus", dLv);
  minus.type = plus.type = "button"; minus.textContent = "−"; plus.textContent = "+";
  minus.setAttribute("aria-label", "ลดระดับ"); plus.setAttribute("aria-label", "เพิ่มระดับ");
  const dPips = el("div", "sk-pips", dLvMid), dLvText = el("b", "sk-d-lvtext", dLvMid), dWhy = el("small", "sk-d-why", dLvMid);

  // ---------- แถบล่าง ----------
  const foot = el("div", "sk-foot", wrap);
  const coin = el("div", "sk-coin", foot), coinNum = el("b", "", coin);
  const btns = el("div", "sk-btns", foot);
  const resetBtn = el("button", "sk-btn s", btns, "ยกเลิกการเลือก"), okBtn = el("button", "sk-btn p", btns, "ยืนยัน");   // ล้างร่างที่ยังไม่ยืนยัน (ไม่ใช่รีเซ็ตสกิล)
  resetBtn.type = okBtn.type = "button";
  const resetAllBtn = el("button", "sk-btn r", btns); resetAllBtn.type = "button"; resetAllBtn.hidden = true;   // "รีเซ็ตสกิล (N เบี้ย)" · แสดงเมื่อ server ส่งราคามา
  const status = el("div", "sk-status", wrap); status.setAttribute("aria-live", "polite");
  const statusLbl = el("small", "", status, "แต้มสกิลคงเหลือ"); const statusMsg = el("span", "msg", status);

  // ---------- สถานะ (อยู่ในหน่วยความจำ: ปิดหน้าต่างแล้วร่างยังอยู่ จนกว่ายืนยัน/รีเซ็ต/รีโหลด) ----------
  const defs = () => M.visibleDefs(deps.defs(), deps.cls?.(), deps.paths?.()?.chosen ?? null);
  let st: SkillState = M.newState(deps.snapshot());
  let tier = pickTier();
  let selected: string | null = null;
  let busy = false;
  let cells: Cell[] = [], cellKey = "";

  function pickTier(): number {
    const ts = deps.tiers().filter((t) => M.tabState(t, -1, st.snap.level) !== "locked");
    return ts.length ? ts[ts.length - 1].tier : (deps.tiers()[0]?.tier ?? 1);
  }
  /** ลำดับแสดงในหน้าต่างสกิล (ผู้ใช้สั่ง 2026-10-21 · นักบุญขั้น 1: ลำแสงธรรม มณฑลแสง รัศมีรักษา ให้พร กำลังนักพรต จิตสงบ เมตตา) · ไม่อยู่ในรายการ = ตามลำดับข้อมูลเดิม */
  const ORDER: readonly string[] = ["hermit_v1_a2", "hermit_v1_a3", "hermit_v1_a1", "hermit_v1_b1", "hermit_v1_b2", "hermit_v1_p2", "hermit_v1_p1", "hermit_v1_p3"];
  const rank = (id: string) => { const i = ORDER.indexOf(id); return i < 0 ? ORDER.length : i; };
  const tierDefs = () => defs().map((d, i) => ({ d, i })).filter(({ d }) => d.tier === tier).sort((a, b) => rank(a.d.id) - rank(b.d.id) || a.i - b.i).map(({ d }) => d);
  const toast = (s: string) => deps.toast?.(s);

  const mkPips = (parent: HTMLElement, n: number) => Array.from({ length: n }, () => el("i", "sk-pip", parent));
  const paintPips = (pips: HTMLElement[], kinds: M.PipKind[]) => pips.forEach((p, i) => { p.className = `sk-pip ${kinds[i] ?? "empty"}`; });

  function makeCell(def: SkillView, kind: "card" | "tile"): Cell {
    const btn = el("button", `sk-${kind}`); btn.type = "button"; btn.dataset.id = def.id;
    const inner = el("span", "sk-in", btn), sock = el("span", "sk-sock", inner), ico = el("span", "sk-ico", sock);
    const txt = el("span", "sk-txt", inner), nameEl = el("b", "sk-name", txt, def.name);
    el("span", "sk-kind", txt, kindText(def)); const sub = el("span", "sk-sub", txt);
    void nameEl;
    const pips = mkPips(el("span", "sk-pips", txt), def.maxLevel), tag = el("span", "sk-tag", inner);
    ico.innerHTML = skillIconHtml(def.iconId, "sm");
    btn.addEventListener("click", () => { selected = def.id; paint(); });
    return { def, btn, sub, pips, tag };
  }

  function build() {
    const list = tierDefs();
    const key = `${tier}|${list.map((d) => d.id).join(",")}`;
    if (key === cellKey) return;
    cellKey = key;
    cardsEl.replaceChildren(); tilesEl.replaceChildren();
    cells = list.map((d) => makeCell(d, d.kind === "active" ? "card" : "tile"));
    for (const c of cells) (c.def.kind === "active" ? cardsEl : tilesEl).appendChild(c.btn);
    if (!list.some((d) => d.id === selected)) selected = list[0]?.id ?? null;
  }

  function paintTabs() {
    tabsEl.replaceChildren();
    for (const t of deps.tiers()) {
      const state = M.tabState(t, tier, st.snap.level);
      const b = el("button", `sk-tab ${state}`, tabsEl); b.type = "button"; b.setAttribute("role", "tab"); b.setAttribute("aria-selected", String(state === "active"));
      el("span", "sk-tab-t", b, t.label ?? `ขั้น ${t.tier}`);
      if (state === "locked") { b.setAttribute("aria-disabled", "true"); b.title = `ขั้น ${t.tier}: ต้องถึง ${M.tabLockText(t)}`; el("small", "", b, M.tabLockText(t)); }
      else b.addEventListener("click", () => { tier = t.tier; paint(); });
    }
  }

  function paintCell(c: Cell) {
    const cs = M.cardState(c.def, st, selected);
    c.btn.className = `sk-${c.def.kind === "active" ? "card" : "tile"} ${cs.look}${cs.selected ? " sel" : ""}${M.draftLevel(st, c.def.id) > 0 ? " has" : ""}`;
    c.btn.setAttribute("aria-pressed", String(cs.selected));
    const tag = M.tagOf(c.def, st);
    c.tag.className = `sk-tag ${tag.kind}`; c.tag.textContent = tag.text;
    c.sub.textContent = `${M.draftLevel(st, c.def.id)}/${c.def.maxLevel}`;
    paintPips(c.pips, M.pipsOf(c.def, st));
    c.btn.setAttribute("aria-label", `${c.def.name} ระดับ ${M.draftLevel(st, c.def.id)} จาก ${c.def.maxLevel} ${tag.text}`);
  }

  function paintDetail() {
    const d = defs().find((x) => x.id === selected && x.tier === tier) ?? null;
    detail.classList.toggle("none", !d); detail.classList.toggle("has", !!d && M.draftLevel(st, d.id) > 0);
    if (!d) {
      dIco.innerHTML = ""; dName.textContent = "เลือกสกิล"; dKind.textContent = ""; dDesc.textContent = "แตะการ์ดสกิลเพื่อดูรายละเอียดและเพิ่มระดับ";
      dRows.replaceChildren(); dMeta.replaceChildren(); dNotes.replaceChildren(); dLvText.textContent = ""; dWhy.textContent = ""; dPips.replaceChildren();
      minus.disabled = plus.disabled = true;
      return;
    }
    dIco.innerHTML = skillIconHtml(d.iconId, "lg");
    dName.textContent = d.name; dKind.textContent = kindText(d); dDesc.textContent = d.desc;
    dRows.replaceChildren();
    for (const r of M.detailRows(d, st)) {
      const row = el("div", "sk-row", dRows); el("span", "sk-row-l", row, r.label);
      const now = el("span", "sk-row-n", row); el("small", "", now, "ตอนนี้"); el("b", "", now, r.now);
      const next = el("span", "sk-row-x", row); el("small", "", next, "ระดับถัดไป"); el("b", "", next, r.next ?? "สูงสุด");
    }
    dMeta.replaceChildren();
    for (const [t, v] of [["แต้ม/ระดับ", String(d.costPerLevel)], ["SP", d.sp != null ? String(d.sp) : null], ["คูลดาวน์", d.cooldownSec != null ? `${d.cooldownSec} วิ` : null], ["ระยะเวลา", d.durationSec != null ? `${d.durationSec} วิ` : null], ["ระยะ", d.range != null ? `${d.range} ช่อง` : null], ["จำนวนครั้ง", d.hits != null && d.hits > 1 ? `${d.hits} ครั้ง` : null]] as const)
      if (v) { const m = el("span", "sk-chip", dMeta); el("small", "", m, t); el("b", "", m, v); }
    dNotes.replaceChildren();
    for (const r of d.requires ?? []) { const ok = M.draftLevel(st, r.skill) >= r.level; el("span", `sk-note${ok ? "" : " warn"}`, dNotes, `${ok ? "✔" : "✖"} ต้องมี ${defs().find((x) => x.id === r.skill)?.name ?? r.skill} ระดับ ${r.level}`); }
    if (d.keystone) el("span", "sk-note", dNotes, "พาสซีฟประจำสาย: แปลงค่าหลักของสายเป็นโบนัสเพิ่ม");
    for (const n of d.notes ?? []) el("span", "sk-note", dNotes, n);
    if (d.kind !== "passive" && canSetSkillSlot(d.id)) {   // สกิลที่เรียนแล้วและอยู่ในแถบสกิล: เลือกช่อง hotkey ได้
      const inBar = skillInBar(d.id);   // ชุดสกิล: โจมตี 6 ช่อง บัฟ 2 ช่อง · ไม่ได้ใส่ช่อง = ใช้ไม่ได้ (2026-10-22)
      const hb = el("button", "sk-btn s", dNotes, inBar ? "ย้าย/เอาออกจากช่องสกิล" : "ใส่ช่องสกิล (ยังไม่ได้ใส่ ใช้ไม่ได้)"); hb.type = "button";
      dNotes.prepend(hb);   // ไว้บนสุด ไม่ให้จมใต้ข้อความหมายเหตุยาว ๆ
      hb.addEventListener("click", () => openSkillSlotPicker(d.id));
    }
    if (dPips.childElementCount !== d.maxLevel) { dPips.replaceChildren(); mkPips(dPips, d.maxLevel); }
    paintPips(Array.from(dPips.children) as HTMLElement[], M.pipsOf(d, st));
    dLvText.textContent = `ระดับ ${M.draftLevel(st, d.id)}/${d.maxLevel}`;
    const block = M.addStatus(defs(), st, d);
    plus.disabled = block !== "ok"; minus.disabled = !M.canRemove(st, d, defs());
    plus.title = block === "ok" ? `เพิ่มระดับ (ใช้ ${d.costPerLevel} แต้ม)` : M.addBlockText(block, d); minus.title = M.canRemove(st, d, defs()) ? "ลดระดับ" : "ลดต่ำกว่าที่บันทึกไม่ได้";
    dWhy.textContent = block === "ok" ? `อัพระดับถัดไปใช้ ${d.costPerLevel} แต้ม (เหลือ ${M.pointsLeft(defs(), st)} แต้ม)` : M.addBlockText(block, d);   // บอกแต้มที่ต้องใช้ (ผู้ใช้สั่ง 2026-10-22)
  }

  function paintPath() {
    const pi = deps.paths?.();
    pathBox.replaceChildren();
    const show = tier === 4 && !!pi;
    pathBox.hidden = !show;
    if (!show || !pi) return;
    if (!pi.chosen) {
      el("p", "sk-path-h", pathBox, `เลือกสายของคุณ (เลือกได้ครั้งเดียว · เปลี่ยนสายต้องรีเซ็ตสกิลทั้งหมด)`);
      for (const p of pi.list) {
        const card = el("div", "sk-pcard", pathBox);
        el("b", "sk-pname", card, p.name); el("p", "sk-pblurb", card, p.blurb);
        el("small", "sk-pstats", card, `ค่าหลักแนะนำ: ${p.stats.map((s) => s.toUpperCase()).join(" / ")}`);
        p.masteryText.forEach((m, i) => el("small", "sk-pm", card, `Mastery ${pi.steps[i]} แต้ม: ${m}`));
        const go = el("button", "sk-btn p", card, `เลือก ${p.name}`); go.type = "button"; go.disabled = busy;
        go.addEventListener("click", () => {   // กล่องยืนยันอีกชั้นก่อนเลือกสาย (ผู้ใช้สั่ง 2026-10-22 · เลือกได้ครั้งเดียว)
          if (busy || !deps.choosePath) return;
          closeDlg();
          dlg = el("div", "sk-confirm", root); dlg.setAttribute("role", "alertdialog"); dlg.setAttribute("aria-modal", "true"); dlg.setAttribute("aria-label", `ยืนยันเลือกสาย ${p.name}`);
          const card = el("div", "sk-cf-card", dlg);
          el("b", "sk-cf-t", card, `ยืนยันเลือกสาย ${p.name}?`);
          el("p", "sk-cf-l", card, "เลือกสายได้ครั้งเดียว ถ้าจะเปลี่ยนสายภายหลังต้องรีเซ็ตสกิลทั้งหมด");
          el("p", "sk-cf-l", card, `ค่าหลักแนะนำ: ${p.stats.map((x) => x.toUpperCase()).join(" / ")}`);
          const row = el("div", "sk-cf-row", card);
          const yes = el("button", "sk-btn p", row, "ยืนยันเลือกสาย"), no = el("button", "sk-btn s", row, "ยกเลิก");
          yes.type = no.type = "button";
          no.addEventListener("click", closeDlg);
          dlg.addEventListener("pointerdown", (e) => { if (e.target === dlg) closeDlg(); });
          yes.addEventListener("click", async () => {
            if (busy) return;
            busy = true; yes.disabled = no.disabled = true; paint();
            try { const r = await deps.choosePath!(p.id); toast(r.ok ? `เลือกสาย ${p.name} แล้ว` : (r.error ?? "เลือกสายไม่สำเร็จ")); } catch { toast("เลือกสายไม่สำเร็จ"); }
            busy = false; closeDlg(); paint();
          });
          document.addEventListener("keydown", onDlgKey, true);
          no.focus({ preventScroll: true });
        });
      }
      return;
    }
    const cur = pi.list.find((p) => p.id === pi.chosen);
    el("b", "sk-pname", pathBox, cur ? `${cur.name} · Mastery ขั้น ${pi.tier}/3 (ลงแล้ว ${pi.spent} แต้ม)` : "สายที่เลือก");
    cur?.masteryText.forEach((m, i) => el("small", `sk-pm${pi.tier > i ? " on" : ""}`, pathBox, `${pi.tier > i ? "✔" : "○"} ${pi.steps[i]} แต้ม: ${m}`));
    // ช่องสกิลเต็มด้วยสกิลขั้น 1–2 → สกิลสายที่เรียนแล้วไม่ได้ใส่ช่อง (กดเอง/บอทใช้ไม่ได้) · ปุ่มเดียวใส่แทนให้ (ผู้เล่นแจ้ง 2026-11-05)
    const miss = promotableSkills(), hideKey = `sk.promoteHide:${miss.join(",")}`;
    let hidden = false; try { hidden = localStorage.getItem("sk.promoteHide") === hideKey; } catch { /* ไม่มี storage */ }
    if (miss.length && !hidden) {
      const box = el("div", "sk-note warn sk-promote", pathBox); box.style.cssText = "display:flex;flex-wrap:wrap;gap:6px;align-items:center";
      el("span", "", box, `สกิลสายที่ยังไม่ได้ใส่ช่อง (กดเอง/บอทใช้ไม่ได้): ${miss.join(", ")}`);
      const go = el("button", "sk-btn p", box, "ใส่สกิลสายแทนสกิลพื้นฐาน"); go.type = "button"; go.disabled = busy;
      go.addEventListener("click", () => { promoteSkills(); toast("ใส่สกิลสายลงช่องแล้ว (เปลี่ยนเองได้ที่ปุ่ม ใส่ช่องสกิล)"); });
      const no = el("button", "sk-btn s", box, "ไม่ต้องเตือน"); no.type = "button";
      no.addEventListener("click", () => { try { localStorage.setItem("sk.promoteHide", hideKey); } catch { /* ไม่มี storage */ } paint(); });
    }
  }

  // ---------- ชุดสกิล (preset): กดชุด = ใส่ชุดนั้น (บันทึกไว้แล้ว) · ปุ่มบันทึก = เก็บช่องที่ใส่อยู่ลงชุดที่เลือก ----------
  let presetSel = -1, presetAt = 0;
  function paintPreset() {
    const ids = currentLoadout();
    presetBox.replaceChildren();
    presetBox.hidden = !ids;
    if (!ids) return;
    const cls = skillClass(), ps = loadPresets(cls), act = activePreset(ps, ids);
    if (presetSel < 0) presetSel = act >= 0 ? act : 0;
    el("span", "sk-pre-l", presetBox, "ชุดสกิล");
    for (let i = 0; i < PRESET_COUNT; i++) {
      const b = el("button", `sk-pre-b${ps[i] ? " has" : ""}${i === act ? " on" : ""}${i === presetSel ? " sel" : ""}`, presetBox, `ชุด ${i + 1}`);
      b.type = "button";
      b.title = ps[i] ? (i === act ? `ชุด ${i + 1} (ใช้อยู่)` : `ใส่ชุด ${i + 1}`) : `ชุด ${i + 1} ยังว่าง`;
      b.addEventListener("click", () => {
        presetSel = i;
        const cur = loadPresets(cls)[i];
        if (!cur) { toast(`ชุด ${i + 1} ยังว่าง กด "บันทึกชุด" เพื่อเก็บสกิลที่ใส่ช่องอยู่ตอนนี้`); paint(); return; }
        if (i === activePreset(loadPresets(cls), currentLoadout())) { paint(); return; }
        if (performance.now() - presetAt < 1000) { toast("รอสักครู่ก่อนสลับชุดสกิล"); return; }
        presetAt = performance.now();
        applySkillLoadout(cur); toast(`ใส่ชุดสกิล ${i + 1} แล้ว`); paint();
      });
    }
    const sv = el("button", "sk-pre-b save", presetBox, "บันทึกชุด"); sv.type = "button";
    sv.title = `บันทึกสกิลที่ใส่ช่องอยู่ลงชุด ${presetSel + 1}`;
    sv.addEventListener("click", () => {
      const now = currentLoadout(); if (!now) return;
      savePresets(cls, withPreset(loadPresets(cls), presetSel, now));
      toast(`บันทึกชุดสกิล ${presetSel + 1} แล้ว`); paint();
    });
  }

  function paint() {
    build();
    paintPreset();
    classEl.textContent = `${st.snap.className} · Lv.${st.snap.level}`;
    paintTabs();
    paintPath();
    const pickPath = tier === 4 && !!deps.paths?.() && !deps.paths()?.chosen;
    const empty = cells.length === 0 && !pickPath;
    emptyEl.hidden = !empty; cardsEl.hidden = hintEl.hidden = legend.hidden = empty || pickPath; mid.hidden = empty || pickPath;
    if (empty) emptyEl.textContent = M.emptyText(defs().length, deps.cls?.());
    cells.forEach(paintCell);
    const sel = cells.find((c) => c.def.id === selected);
    hintEl.textContent = sel ? sel.def.short : "";
    paintDetail();
    coinNum.textContent = String(M.pointsLeft(defs(), st));
    const pending = M.hasPending(defs(), st);
    statusLbl.hidden = defs().length === 0;   // ไม่มีสกิลเลย: ข้อความ "ระบบสกิลกำลังจะเปิดเร็ว ๆ นี้" อย่างเดียว ไม่มีป้ายแต้มนำหน้า
    statusMsg.textContent = busy ? "กำลังบันทึก…" : M.statusText(defs(), st);
    status.classList.toggle("pend", pending);
    resetBtn.disabled = !pending || busy; okBtn.disabled = !pending || busy;
    const rc = deps.resetCost?.() ?? 0;
    resetAllBtn.hidden = !deps.reset || defs().length === 0 || !(rc >= 0) || deps.resetCost?.() == null;   // 0 = ครั้งแรกฟรี (ยังแสดงปุ่ม)
    if (!resetAllBtn.hidden) {
      const c = M.canReset(defs(), st, deps.money?.() ?? 0, rc, busy);
      resetAllBtn.textContent = M.resetLabel(rc); resetAllBtn.disabled = !c.ok; resetAllBtn.title = c.ok ? "" : c.reason;
    }
  }

  // ---------- ปุ่ม +/− (กดค้างเพิ่ม/ลดต่อเนื่อง เหมือนหน้าค่าพลัง) ----------
  const step = (dir: 1 | -1): boolean => {
    if (!selected) return false;
    const next = dir > 0 ? M.add(defs(), st, selected) : M.remove(defs(), st, selected);
    if (next === st) return false;
    st = next; paint(); return true;
  };
  let hold: { t: number; i: number } | null = null;
  const stopHold = () => { if (hold) { clearTimeout(hold.t); clearInterval(hold.i); hold = null; } };
  const bindHold = (btn: HTMLButtonElement, dir: 1 | -1) => {
    btn.addEventListener("pointerdown", (e) => {
      if (btn.disabled || (e.pointerType === "mouse" && e.button !== 0)) return;
      e.preventDefault(); stopHold();
      if (!step(dir)) return;
      const h = { t: 0, i: 0 }; hold = h;
      h.t = window.setTimeout(() => { h.i = window.setInterval(() => { if (!step(dir)) stopHold(); }, REPEAT_EVERY_MS); }, REPEAT_DELAY_MS);
    });
    btn.addEventListener("click", (e) => { if (e.detail === 0) step(dir); });   // คีย์บอร์ด (Enter/Space)
  };
  bindHold(plus, 1); bindHold(minus, -1);
  for (const ev of ["pointerup", "pointercancel", "blur"]) window.addEventListener(ev, stopHold);

  resetBtn.addEventListener("click", () => { st = M.reset(st); paint(); });

  // ---------- รีเซ็ตสกิลทั้งหมด: กดปุ่ม → กล่องยืนยัน (ราคา + คืนแต้ม) → ส่ง skill_reset เมื่อกด "ยืนยันรีเซ็ต" เท่านั้น ----------
  let dlg: HTMLElement | null = null;
  const onDlgKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopImmediatePropagation(); e.preventDefault(); closeDlg(); } };
  function closeDlg() { dlg?.remove(); dlg = null; document.removeEventListener("keydown", onDlgKey, true); }
  resetAllBtn.addEventListener("click", () => {
    const rc = deps.resetCost?.() ?? 0;
    if (busy || !deps.reset || !M.canReset(defs(), st, deps.money?.() ?? 0, rc, busy).ok) return;
    closeDlg();
    const t = M.resetConfirmText(rc, M.spentSaved(defs(), st));
    dlg = el("div", "sk-confirm", root); dlg.setAttribute("role", "alertdialog"); dlg.setAttribute("aria-modal", "true"); dlg.setAttribute("aria-label", t.title);
    const card = el("div", "sk-cf-card", dlg);
    el("b", "sk-cf-t", card, t.title);
    for (const l of t.lines) el("p", "sk-cf-l", card, l);
    const row = el("div", "sk-cf-row", card);
    const yes = el("button", "sk-btn r", row, "ยืนยันรีเซ็ต"), no = el("button", "sk-btn s", row, "ยกเลิก");
    yes.type = no.type = "button";
    no.addEventListener("click", closeDlg);
    dlg.addEventListener("pointerdown", (e) => { if (e.target === dlg) closeDlg(); });
    yes.addEventListener("click", async () => {
      if (busy) return;
      busy = true; yes.disabled = no.disabled = true; paint();
      try {
        const res = await deps.reset!();
        if (res.ok) { st = M.afterReset(st); toast("รีเซ็ตสกิลแล้ว คืนแต้มทั้งหมด"); }
        else toast(res.error ?? "รีเซ็ตสกิลไม่สำเร็จ");
      } catch { toast("รีเซ็ตสกิลไม่สำเร็จ"); }
      busy = false; closeDlg(); paint();
    });
    document.addEventListener("keydown", onDlgKey, true);
    no.focus({ preventScroll: true });
  });
  // เปิดหน้าต่างอีกครั้ง: คำนวณปุ่มรีเซ็ตสกิลใหม่ (เบี้ยอาจเปลี่ยนระหว่างปิดอยู่) · ปิดหน้าต่าง: ปิดกล่องยืนยัน
  new MutationObserver(() => { if (root.hidden) closeDlg(); else paint(); }).observe(root, { attributes: true, attributeFilter: ["hidden"] });
  okBtn.addEventListener("click", async () => {
    const changes = M.changesOf(defs(), st);
    if (!changes.length || busy) return;
    busy = true; paint();
    try {
      const res = await deps.confirm(changes);
      if (res.ok) { st = M.applyConfirmed(st); toast("บันทึกสกิลแล้ว"); }
      else toast(res.error ?? "บันทึกสกิลไม่สำเร็จ");
    } catch { toast("บันทึกสกิลไม่สำเร็จ"); }
    busy = false; paint();
  });

  const api: SkillWindowApi = {
    root,
    refresh() { st = M.rebase(defs(), st, deps.snapshot()); if (!deps.tiers().some((t) => t.tier === tier && M.tabState(t, tier, st.snap.level) !== "locked")) tier = pickTier(); paint(); },
    select(id) { selected = id; paint(); },
    setTier(t) { if (deps.tiers().some((x) => x.tier === t && M.tabState(x, t, st.snap.level) !== "locked")) { tier = t; paint(); } },
    getState: () => st,
  };
  mounted.set(root, api);
  paint();
  return api;
}
