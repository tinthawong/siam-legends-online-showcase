// หน้าต่างค่าพลังแบบ "จองแต้มแล้วกดยืนยัน" (คงกรอบ/ป้ายหัวข้อ/ปุ่มปิดของเดิม เปลี่ยนแถวค่าหลัก ช่องความสามารถ แถบล่าง)
// - กด + = จองฝั่ง client เท่านั้น (ยังไม่ส่ง) · กด − ถอนทีละแต้ม · ยืนยัน = ส่ง stat_batch ครั้งเดียวทั้งชุด · รีเซ็ต = ล้างเฉพาะที่จอง
// - server ตัดสินทุกอย่าง (ตรวจแต้ม/เพดานซ้ำ) หน้าจออัปเดตจากค่าที่ server ตอบ · error = ข้อความไทย คงแต้มที่จองไว้
// - พรีวิวความสามารถ: คำนวณด้วย derive() ตัวเดียวกับ server (shared/game.ts) และตรวจก่อนว่าให้ค่าเท่าที่ server ส่งมา ถ้าไม่ตรงจะปิดพรีวิว (ไม่เดา)
// เปิดสวิตช์: ค่าตั้งต้น = ใหม่ · ?stat=classic กลับหน้าต่างเดิม (statpanel.ts)
import { detectDevice } from "./devicePrefs";
import STAT_LAYOUT from "../../../shared/data/stat-panel-layout.json";
import type { PlayerStats } from "../../../shared/protocol";
import { physAtkOf, derive, STAT_KEYS, STAT_MAX, statCost, statCostN, type Derived, type StatKey, type Stats } from "../../../shared/game";
import { gearOf, levelsOfInst, rollsOfInst } from "../../../shared/equipment";
import { STAT_ERROR_TH, type StatBatchAdd, type StatBatchKey, type StatErrorCode } from "../../../shared/statBatch";
import { STATS } from "../statpanel";
import { STAT_ASSET, STAT_CELL_ORDER, STAT_CSS, STAT_SIZE } from "./statTheme";

export const statWindowEnabled = () => { try { return new URLSearchParams(location.search).get("stat") !== "classic"; } catch { return true; } };

export interface StatWindowHooks {
  /** ส่งคำขอแจกแต้มทั้งชุด (id = รหัสคำขอ ส่งซ้ำ id เดิมได้ server ตอบผลเดิม) */
  onBatch(id: string, add: StatBatchAdd): void;
  /** อัพค่าพลังอัตโนมัติ (แจกแต้มว่างทั้งหมดตามสัดส่วนสายอาชีพ · server ตัดสิน) — ไม่ส่ง = ไม่มีปุ่ม */
  /** req = แบบแนะนำที่เลือก + แผนที่ผู้เล่นเห็นในหน้ายืนยัน (ไม่ส่ง = แบบเริ่มต้นของอาชีพ/สาย) */
  onAuto?(req?: { preset: string; expect: Partial<Stats> }): void;
}
export type StatReply = { t: "stat_ok"; id: string } | { t: "stat_error"; id: string; code: StatErrorCode };
export interface StatWindow {
  update(s: PlayerStats): void;
  reply(m: StatReply): void;
  /** สำหรับหน้าทดสอบ/ตรวจ */
  state(): { booked: Stats; pending: boolean; remaining: number; previewOn: boolean };
}

let cssDone = false;
function ensureCss() {
  if (cssDone || typeof document === "undefined") return;
  cssDone = true;
  const st = document.createElement("style");
  st.id = "sw-style"; st.textContent = STAT_CSS;
  document.head.appendChild(st);
}
const zero = (): Stats => ({ str: 0, agi: 0, vit: 0, int: 0, dex: 0, luk: 0 });
const newId = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`).slice(0, 64);

const TIP_MOBILE_MS = 2000;
export const DV_META: Record<string, { icon: string; tip: string }> = {
  ATK: { icon: "atk", tip: "พลังโจมตีกายภาพ · เพิ่มจาก STR (มาก), DEX, LUK · นักปืนใช้ค่าที่สูงกว่าระหว่าง ATK กับพลังยิง (DEX มาก, STR, LUK)" },
  MATK: { icon: "matk", tip: "พลังเวท ต่ำสุด ~ สูงสุด · เพิ่มจาก INT" },
  HIT: { icon: "hit", tip: "ความแม่นยำ ยิ่งสูงยิ่งตีโดน · เพิ่มจากเลเวลและ DEX" },
  CRITICAL: { icon: "critical", tip: "โอกาสคริติคอล ตีโดนแน่นอน แรงขึ้น 40% ไม่สน DEF · เพิ่มจาก LUK" },
  "MAX HP": { icon: "maxhp", tip: "พลังชีวิตสูงสุด · เพิ่มจากเลเวล, VIT (มาก), STR และ AGI" },
  DEF: { icon: "def", tip: "DEF รวมของที่สวม (ลดดาเมจกายภาพกี่ %) + DEF เสริมจาก VIT" },
  MDEF: { icon: "mdef", tip: "MDEF รวมของที่สวม (ลดดาเมจเวทกี่ %) + MDEF เสริมจาก INT และ VIT (ทุก 5 VIT +1)" },   // VIT ก็เพิ่ม MDEF เสริม (shared/game.ts mdefBonus · ตรวจบั๊ก 2026-11-15)
  FLEE: { icon: "flee", tip: "การหลบ + หลบสมบูรณ์ · FLEE เพิ่มจากเลเวลและ AGI, หลบสมบูรณ์เพิ่มจาก LUK" },
  ASPD: { icon: "aspd", tip: "ความเร็วโจมตี ยิ่งสูงยิ่งตีถี่ · เพิ่มจาก AGI" },
  "MAX SP": { icon: "maxsp", tip: "พลังเวทสูงสุด · เพิ่มจากเลเวลและ INT" },
};

/** รูปแบบแสดงผลของแต่ละค่า (เหมือนหน้าต่างเดิม) + ส่วนต่างที่พรีวิว (ตัวเลข 1 ค่า) */
export function format(name: string, dv: Derived, maxHp: number, maxSp: number, cls?: string | null): { text: string; main: number; dec: number } {
  const r1 = (n: number) => Math.round(n * 10) / 10;
  switch (name) {
    case "ATK": { const a = physAtkOf(cls, dv); return { text: String(a), main: a, dec: 0 }; }   // มือปืน: ค่าที่สูงกว่าระหว่าง ATK กับพลังยิง (ตรงกับที่ server ใช้ตี)
    case "DEF": return { text: dv.rawDef ? `${dv.rawDef} (−${Math.round(dv.defPct * 10) / 10}%) + ${dv.defBonus}` : `${dv.defPct} + ${dv.defBonus}`, main: dv.defPct + dv.defBonus, dec: 0 };   // มีของสวม: ค่าดิบรวม (ลดดาเมจ %) + เสริมจาก VIT · ไม่มี = รูปแบบเดิม
    case "MATK": return { text: `${dv.matkMin} ~ ${dv.matkMax}`, main: dv.matkMax, dec: 0 };
    case "MDEF": return { text: dv.rawMdef ? `${dv.rawMdef} (−${Math.round(dv.mdefPct * 10) / 10}%) + ${dv.mdefBonus}` : `${dv.mdefPct} + ${dv.mdefBonus}`, main: dv.mdefPct + dv.mdefBonus, dec: 0 };
    case "HIT": return { text: String(dv.hit), main: dv.hit, dec: 0 };
    case "FLEE": return { text: `${dv.flee} + ${r1(dv.perfectDodge)}`, main: dv.flee + r1(dv.perfectDodge), dec: 1 };
    case "CRITICAL": return { text: `${dv.crit.toFixed(1)}%`, main: dv.crit, dec: 1 };
    case "ASPD": { const v = 200 - dv.aspdMs / 20; return { text: v.toFixed(1), main: v, dec: 1 }; }
    case "MAX HP": return { text: String(maxHp), main: maxHp, dec: 0 };
    default: return { text: String(maxSp), main: maxSp, dec: 0 };
  }
}

export function createStatWindow(root: HTMLElement, hooks: StatWindowHooks): StatWindow {
  ensureCss();
  const S = STAT_SIZE;
  let last: PlayerStats | null = null;
  let booked = zero();
  let pending: { id: string; ok: boolean; timer: number } | null = null;
  let lastReq: { id: string; key: string } | null = null;   // เฉพาะกรณีหมดเวลารอ: ส่งซ้ำด้วย id เดิมได้ (server กันหักซ้ำ)
  let previewOn = false;
  let message: { text: string; until: number } | null = null;
  let msgTimer = 0;

  // ---- โครง: เปลี่ยนภาพกรอบเป็นภาพสะอาด · ป้ายหัวข้อ/ปุ่มปิดคงของเดิม (วางตาม stat-panel-layout.json)
  root.classList.add("sw-on");
  const frame = root.querySelector<HTMLImageElement>(".sp-frame");
  if (frame) frame.src = STAT_ASSET.frame;
  const tipEl = root.querySelector<HTMLElement>("#st-tip")!;
  const wrap = document.createElement("div");
  wrap.className = "sw";
  root.insertBefore(wrap, tipEl);
  const [PW, PH] = STAT_LAYOUT.size;
  type Box = { x: number; y: number; w: number; h: number };
  const place = <T extends HTMLElement>(el: T, b: Box): T => {
    el.style.left = `${(b.x / PW) * 100}%`; el.style.top = `${(b.y / PH) * 100}%`; el.style.width = `${(b.w / PW) * 100}%`; el.style.height = `${(b.h / PH) * 100}%`;
    return el;
  };
  const label = (cls: string, b: Box, text: string) => {
    const el = document.createElement("div");
    el.className = `sp-box ${cls}`; el.textContent = text;
    root.insertBefore(place(el, b), wrap);
  };
  label("sp-title", STAT_LAYOUT.title, "ค่าพลัง");
  label("sp-head", STAT_LAYOUT.leftHeader, "ค่าพลังหลัก");
  label("sp-head", STAT_LAYOUT.rightHeader, "ความสามารถ");
  const cl = STAT_LAYOUT.close;
  const closeBtn = root.querySelector<HTMLElement>(".sp-close");
  if (closeBtn) place(closeBtn, { x: cl.cx - cl.r, y: cl.cy - cl.r, w: cl.r * 2, h: cl.r * 2 });

  // ---- คำอธิบาย (แตะ/ชี้ที่ลูกแก้ว ชื่อ หรือช่องความสามารถ)
  // มือถือ (pointer: coarse): ป้ายไม่มีเมาส์ให้ชี้ออก → หายเองหลัง 2 วินาที หรือเมื่อแตะที่อื่น (รวมนอกหน้าต่าง) · PC คงเดิม
  let tipTimer = 0;
  const hideTip = () => { tipEl.hidden = true; clearTimeout(tipTimer); tipTimer = 0; };
  document.addEventListener("pointerdown", (e) => { if (!tipEl.hidden && detectDevice() === "mobile" && !(e.target as HTMLElement).closest(".sw-gem, .sw-name, .sw-cell")) hideTip(); }, true);
  const showTip = (el: HTMLElement, text: string) => {
    tipEl.textContent = text; tipEl.hidden = false;
    clearTimeout(tipTimer); tipTimer = 0;
    if (detectDevice() === "mobile") tipTimer = window.setTimeout(hideTip, TIP_MOBILE_MS);
    const p = root.getBoundingClientRect(), r = el.getBoundingClientRect();
    const left = Math.max(0, Math.min(r.left - p.left, p.width - tipEl.offsetWidth));
    const below = r.bottom - p.top + 4;
    tipEl.style.left = `${left}px`;
    tipEl.style.top = `${below + tipEl.offsetHeight > p.height ? r.top - p.top - tipEl.offsetHeight - 4 : below}px`;
  };
  const bindTip = (el: HTMLElement, text: string) => {
    el.addEventListener("pointerenter", () => showTip(el, text));
    el.addEventListener("click", () => showTip(el, text));
    el.addEventListener("pointerleave", (e) => { if ((e as PointerEvent).pointerType === "mouse") hideTip(); });
  };
  root.addEventListener("click", (e) => { if (!(e.target as HTMLElement).closest(".sw-gem, .sw-name, .sw-cell")) hideTip(); });

  // ---- ตรรกะจอง
  const bookedCost = () => STAT_KEYS.reduce((a, k) => a + (booked[k] ? statCostN(last!.stats[k], booked[k]) : 0), 0);
  const bookedTotal = () => STAT_KEYS.reduce((a, k) => a + booked[k], 0);
  const remaining = () => (last ? last.points - bookedCost() : 0);
  const canAdd = (k: StatKey) => !!last && !pending && last.stats[k] + booked[k] < STAT_MAX && remaining() >= statCost(last.stats[k] + booked[k]);
  /** ค่าหลักเปลี่ยนจาก server (เลเวลอัป/ใส่ของ) → ตัดที่จองเกินกำลังออก */
  const clamp = () => {
    if (!last) return;
    for (const k of STAT_KEYS) booked[k] = Math.max(0, Math.min(booked[k], STAT_MAX - last.stats[k]));
    while (bookedCost() > last.points) {
      const k = [...STAT_KEYS].reverse().find((x) => booked[x] > 0);
      if (!k) break;
      booked[k]--;
    }
  };
  const say = (text: string) => {
    message = { text, until: Date.now() + S.errorShowMs };
    clearTimeout(msgTimer);
    msgTimer = window.setTimeout(() => { message = null; render(); }, S.errorShowMs);
  };

  // ---- แถวค่าหลัก 6 แถว
  type Row = { row: HTMLElement; val: HTMLElement; b: HTMLElement; bonus: HTMLElement; minus: HTMLButtonElement; plus: HTMLButtonElement; shown: number };
  const rows = {} as Record<StatKey, Row>;
  STAT_LAYOUT.baseOrder.forEach((name, i) => {
    const st = STATS.find((x) => x.name === name);
    if (!st) return;
    const row = document.createElement("div");
    row.className = "sw-row";
    row.style.top = `${((S.rows.y + i * S.rows.pitch) / 765) * 100}cqw`;
    const gem = document.createElement("div");
    gem.className = "sw-gem";
    gem.innerHTML = `<img src="${STAT_ASSET.gem(st.key, 36)}" srcset="${STAT_ASSET.gem(st.key, 36)} 1x, ${STAT_ASSET.gem(st.key, 72)} 2x, ${STAT_ASSET.gem(st.key, 108)} 3x" alt="" draggable="false" />`;
    const nm = document.createElement("div");
    nm.className = "sw-name"; nm.textContent = st.name;
    const val = document.createElement("div");
    val.className = "sw-val";
    val.innerHTML = "<b>5</b>";
    const bonus = document.createElement("div");
    bonus.className = "sw-bonus";
    const minus = document.createElement("button");
    minus.type = "button"; minus.className = "sw-minus"; minus.setAttribute("aria-label", `ถอนแต้ม ${st.name}`);
    const plus = document.createElement("button");
    plus.type = "button"; plus.className = "sw-plus"; plus.setAttribute("aria-label", `จองแต้ม ${st.name} (${st.desc})`);
    plus.innerHTML = "<i></i>";
    row.append(gem, nm, val, bonus, minus, plus);
    wrap.appendChild(row);
    bindTip(gem, `${st.name} (${st.desc}): ${st.tip}`); bindTip(nm, `${st.name} (${st.desc}): ${st.tip}`);
    rows[st.key] = { row, val, b: val.querySelector("b")!, bonus, minus, plus, shown: 5 };

    minus.addEventListener("click", () => { if (pending || booked[st.key] <= 0) return; booked[st.key]--; render(); });
    // + : จอง 1 แต้ม · กดค้างจองต่อเนื่อง (จองฝั่ง client เท่านั้น ปลอดภัย)
    let timer = 0;
    const stop = () => { clearTimeout(timer); clearInterval(timer); timer = 0; };
    const add = () => { if (!canAdd(st.key)) { stop(); return; } booked[st.key]++; render(); };
    plus.addEventListener("pointerdown", (e) => { e.preventDefault(); add(); timer = window.setTimeout(() => { timer = window.setInterval(add, S.repeatEveryMs); }, S.repeatDelayMs); });
    for (const ev of ["pointerup", "pointerleave", "pointercancel"]) plus.addEventListener(ev, stop);
    plus.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); add(); } });
  });

  // ---- ช่องความสามารถ 10 ช่อง
  type Cell = { name: string; val: HTMLElement; b: HTMLElement; diff: HTMLElement; shown: string };
  const cells: Cell[] = [];
  STAT_CELL_ORDER.forEach((name, i) => {
    const meta = DV_META[name], col = i % 2, r = Math.floor(i / 2);
    const el = document.createElement("div");
    el.className = "sw-cell";
    el.style.left = `${(S.cells.xs[col] / 765) * 100}cqw`; el.style.width = `${(S.cells.w[col] / 765) * 100}cqw`; el.style.top = `${((S.cells.y + r * S.cells.pitch) / 765) * 100}cqw`;
    el.innerHTML = `<img src="${STAT_ASSET.derivedIcon(meta.icon)}" alt="" draggable="false" /><span class="sw-cname">${name}</span><span class="sw-cval"><b></b><small hidden></small></span>`;
    wrap.appendChild(el);
    bindTip(el, meta.tip);
    const val = el.querySelector<HTMLElement>(".sw-cval")!;
    cells.push({ name, val, b: val.querySelector("b")!, diff: val.querySelector("small")!, shown: "" });
  });

  // ---- แถบล่าง
  const bar = document.createElement("div");
  bar.className = "sw-bar";
  const pts = document.createElement("div"); pts.className = "sw-points"; pts.setAttribute("role", "status"); pts.setAttribute("aria-live", "polite");
  const used = document.createElement("div"); used.className = "sw-used";
  const reset = document.createElement("button"); reset.type = "button"; reset.className = "sw-reset"; reset.textContent = "รีเซ็ต";
  const confirm = document.createElement("button"); confirm.type = "button"; confirm.className = "sw-confirm"; confirm.textContent = "ยืนยัน";
  const auto = document.createElement("button"); auto.type = "button"; auto.className = "sw-auto"; auto.textContent = "อัตโนมัติ"; auto.hidden = !hooks.onAuto;
  auto.title = "แจกแต้มว่างทั้งหมดตามสัดส่วนของสายอาชีพ (ไม่คืนแต้ม)";
  let autoArmed = 0;
  auto.addEventListener("click", () => {   // ใช้แต้มถาวร (รีเซ็ตเสียเบี้ย): กดสองครั้งภายใน 3 วิ
    if (pending || bookedTotal() > 0 || remaining() <= 0) return;
    if (!autoArmed) { autoArmed = window.setTimeout(() => { autoArmed = 0; auto.textContent = "อัตโนมัติ"; auto.classList.remove("armed"); }, 3000); auto.textContent = "กดอีกครั้ง"; auto.classList.add("armed"); return; }
    clearTimeout(autoArmed); autoArmed = 0; auto.textContent = "อัตโนมัติ"; auto.classList.remove("armed");
    hooks.onAuto?.();
  });
  bar.append(reset, auto, pts, used, confirm);
  wrap.appendChild(bar);
  reset.addEventListener("click", () => { if (pending) return; booked = zero(); lastReq = null; render(); });
  confirm.addEventListener("click", () => {
    if (!last || pending || bookedTotal() <= 0) return;
    const add: StatBatchAdd = {};
    for (const k of STAT_KEYS) if (booked[k] > 0) add[k.toUpperCase() as StatBatchKey] = booked[k];
    const key = JSON.stringify(add);
    const id = lastReq && lastReq.key === key ? lastReq.id : newId();   // หมดเวลารอแล้วกดซ้ำ = id เดิม (กันหักซ้ำ)
    lastReq = { id, key };
    message = null;
    pending = { id, ok: false, timer: window.setTimeout(() => {
      if (pending && pending.id === id && !pending.ok) { pending = null; say("ไม่ได้รับคำตอบจากเซิร์ฟเวอร์ กดยืนยันอีกครั้ง"); render(); }
    }, S.replyTimeoutMs) };
    render();
    hooks.onBatch(id, add);
  });

  // ---- วาดตามสถานะ
  let preview: Derived | null = null;
  function computePreview() {
    preview = null;
    if (!last || bookedTotal() <= 0 || !previewOn) return;
    const next = { ...last.stats };
    for (const k of STAT_KEYS) next[k] += booked[k];
    const gear = gearOf(last.equip, levelsOfInst(last.equipInst), undefined, undefined, rollsOfInst(last.equipInst));
    // พรีวิว = ค่าจริงจาก server + ผลต่างที่ client คำนวณ (ค่าหลังจอง − ค่าปัจจุบัน) · ไม่เทียบทั้งชุดกับ server แล้ว:
    // หลังเปลี่ยนอาชีพ พาสซีฟ/บัฟฝั่ง server ทำให้ค่า derive ของ client ไม่ตรง เดิมจึงปิดพรีวิว (ตัวเลขสีเขียวหายทั้งที่ยังจองแต้มได้)
    const a = derive(last.level, last.stats, gear), b = derive(last.level, next, gear);
    const out = { ...last.derived } as Record<string, number>;
    for (const k of Object.keys(a) as (keyof Derived)[]) if (typeof a[k] === "number" && typeof b[k] === "number" && typeof out[k] === "number") out[k] = out[k] + (b[k] - a[k]);
    preview = out as unknown as Derived;
  }
  function render() {
    if (!last) return;
    computePreview();
    const rem = remaining();
    for (const k of STAT_KEYS) {
      const r = rows[k]; if (!r) continue;
      const base = last.stats[k], shown = base + booked[k], isBooked = booked[k] > 0;
      r.b.textContent = String(shown);
      r.val.classList.toggle("booked", isBooked);
      if (r.shown !== shown) { r.shown = shown; r.val.classList.remove("pop"); void r.val.offsetWidth; r.val.classList.add("pop"); }
      const bo = last.bonus[k];
      r.bonus.textContent = bo ? `${bo > 0 ? "+" : ""}${bo}` : "";
      r.minus.disabled = !isBooked || !!pending;
      r.plus.disabled = !canAdd(k);
      r.row.setAttribute("aria-label", `${k.toUpperCase()} ${shown}${isBooked ? ` (จอง ${booked[k]})` : ""}`);
    }
    const cur = last.derived, now = preview ?? cur;
    const curMaxHp = last.maxHp, curMaxSp = last.maxSp;
    for (const c of cells) {
      const a = format(c.name, cur, curMaxHp, curMaxSp, last?.cls), b = preview ? format(c.name, now, now.maxHp, now.maxSp, last?.cls) : a;
      const text = b.text;
      c.b.textContent = text;
      const dMain = Math.round((b.main - a.main) * 10 ** a.dec) / 10 ** a.dec;
      if (preview && dMain > 0) { c.diff.hidden = false; c.diff.textContent = `+${a.dec ? dMain.toFixed(a.dec) : dMain}`; } else c.diff.hidden = true;
      if (c.shown !== text) { c.shown = text; c.val.classList.remove("pop"); void c.val.offsetWidth; c.val.classList.add("pop"); }
    }
    const spent = bookedCost(), any = bookedTotal() > 0;
    pts.classList.toggle("zero", rem <= 0 && !message);
    pts.classList.toggle("error", !!message);
    if (message) pts.textContent = message.text; else pts.innerHTML = `แต้มว่าง <b>${rem}</b>`;
    used.textContent = any ? `ใช้ไป ${spent}` : "";
    reset.disabled = !any || !!pending;
    auto.disabled = !!pending || any || rem <= 0;
    confirm.disabled = !any || !!pending;
    confirm.textContent = pending ? "กำลังส่ง…" : "ยืนยัน";
    wrap.setAttribute("aria-busy", String(!!pending));
  }

  return {
    update(s) {
      last = s;
      previewOn = true;   // พรีวิวใช้ผลต่าง (ดู computePreview) จึงเปิดได้เสมอ แม้ค่า client ไม่ตรง server (พาสซีฟ/บัฟ)
      if (pending && pending.ok) { clearTimeout(pending.timer); pending = null; booked = zero(); lastReq = null; }
      else clamp();
      render();
    },
    reply(m) {
      if (!pending || m.id !== pending.id) return;   // คำตอบของคำขอเก่า/ไม่ใช่ของเรา
      if (m.t === "stat_ok") {
        pending.ok = true;
        const id = pending.id;
        clearTimeout(pending.timer);
        // stats ค่าใหม่ตามมาทันที (update ล้างที่จอง) · กันกรณีไม่มา: ปล่อยหลัง okFallbackMs
        pending.timer = window.setTimeout(() => { if (pending && pending.id === id) { pending = null; booked = zero(); lastReq = null; render(); } }, S.okFallbackMs);
        render();
      } else {
        clearTimeout(pending.timer); pending = null; lastReq = null;
        say(STAT_ERROR_TH[m.code] ?? STAT_ERROR_TH.BAD_REQUEST);
        clamp(); render();
      }
    },
    state: () => ({ booked: { ...booked }, pending: !!pending, remaining: remaining(), previewOn }),
  };
}
