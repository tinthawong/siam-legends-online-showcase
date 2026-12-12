// หน้าเลือกสายอาชีพที่เด้งเองตอนถึงเลเวล 10 (ขั้นเลือก → ขั้นยืนยัน → แถบ "พาไปหาครู") · โหลดด้วย dynamic import เฉพาะตอนเข้าเงื่อนไข (main chunk ไม่มีไฟล์นี้)
// กติกาไม่เปลี่ยน: server ตัดสินทุกอย่าง (เลเวล ระยะครู ยังไม่มีอาชีพ) — ที่นี่ส่งแค่ความตั้งใจด้วยข้อความเดิม:
//   talk (server เดินพาไปหาครูเอง) → ถึงแล้ว server ส่ง class_dialog → ส่ง choose_class (ข้อความเดิม reqId เดิม) → รอ class_ok / class_error
import "./classPick.css";
import { CLASS_MIN_LEVEL, type ClassId } from "../../../shared/classConfig";
import { CLASS_ERROR_TH } from "../../../shared/classErrors";
import { NPCS } from "../../../shared/quests";
import { getMap } from "../../../shared/map";
import type { ClientMsg, ServerMsg } from "../../../shared/protocol";
import { PICKS, cheb, className, teacherId, teacherName, walkProgress } from "./classPickModel";

export type ClassPickMsg = Extract<ServerMsg, { t: "class_dialog" | "class_ok" | "class_error" }>;
export interface ClassPickDeps {
  send(m: ClientMsg): void;
  toast(text: string): void;
  /** ตำแหน่งตัวเราเป็นช่อง (null = ยังไม่พร้อม) */
  me(): { x: number; y: number } | null;
  mapId(): string;
  /** เดินทางข้ามแมพไป mapId แล้วเรียก onArrive (false = ไม่มีเส้นทาง) · ใช้ตอนครูอยู่คนละแมพกับตอนนี้ */
  travelTo?(mapId: string, onArrive: () => void): boolean;
  travelStop?(): void;
}
export interface ClassPick {
  /** เปิดขั้นเลือก (ไม่ซ้อน: เปิดอยู่แล้ว/กำลังพาเดินอยู่ = ไม่ทำอะไร) */
  open(): void;
  /** true = ข้อความนี้เป็นของหน้านี้ (main ไม่ต้องส่งต่อให้กล่องครูเดิม) */
  handle(m: ClassPickMsg | { t: string }): boolean;
  /** ผู้เล่นสั่งเดิน/ทำอย่างอื่นเอง → เลิกนำทาง (server ก็ยกเลิก talk เมื่อรับคำสั่งเดิน) */
  userControl(): void;
  /** เข้าแมพใหม่/เชื่อมต่อใหม่ → เลิกนำทางและปิดหน้า */
  reset(): void;
  isOpen(): boolean;
  destroy(): void;
}

const SPARKS: [number, number, number][] = [[120, 150, 5], [60, 560, 6], [1330, 190, 5], [1380, 620, 4], [420, 60, 3], [1010, 80, 3]];
const MOBILE_MQ = "(max-width: 899px), (max-height: 599px)";
const SAVE_TIMEOUT_MS = 8000;

export function createClassPick(deps: ClassPickDeps): ClassPick {
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", parent?: HTMLElement, text?: string): HTMLElementTagNameMap[K] => {
    const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; parent?.appendChild(e); return e;
  };
  const btn = (cls: string, text: string, parent: HTMLElement, fn: () => void) => { const b = el("button", cls, parent, text); b.type = "button"; b.addEventListener("click", fn); return b; };

  let sel: ClassId = PICKS[0].cls;
  let root: HTMLElement | null = null;
  let bar: HTMLElement | null = null;
  let pending: { cls: ClassId; d0: number; reqId: string | null; timer?: ReturnType<typeof setTimeout>; travel?: boolean } | null = null;
  let tick: ReturnType<typeof setInterval> | null = null;
  let seq = 0;
  const mq = typeof matchMedia === "function" ? matchMedia(MOBILE_MQ) : null;

  const refs = { cards: new Map<ClassId, HTMLButtonElement>(), go: null as HTMLButtonElement | null, cf: null as HTMLElement | null,
    cfImg: null as HTMLImageElement | null, cfName: null as HTMLElement | null, cfTeach: null as HTMLElement | null, cfYes: null as HTMLButtonElement | null, stage: null as HTMLElement | null };

  const layout = () => {
    if (!root) return;
    const m = !!mq?.matches;
    root.classList.toggle("m", m);
    const s = refs.stage; if (!s) return;
    if (m) { s.style.removeProperty("--k"); s.style.removeProperty("--ox"); s.style.removeProperty("--oy"); return; }
    const k = Math.min(1, innerWidth / 1440, innerHeight / 860);
    s.style.setProperty("--k", String(k));
    s.style.setProperty("--ox", `${Math.round((innerWidth - 1440 * k) / 2)}px`);
    s.style.setProperty("--oy", `${Math.round((innerHeight - 860 * k) / 2)}px`);
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== "Escape" || !root || root.hidden) return;
    e.stopImmediatePropagation(); e.preventDefault();
    if (refs.cf && !refs.cf.hidden) toPick(); else closeAll();
  };

  const select = (c: ClassId) => {
    sel = c;
    for (const [id, b] of refs.cards) b.setAttribute("aria-pressed", String(id === c));
    if (refs.go) refs.go.textContent = `เลือกสาย ${className(c)}`;
  };
  const toPick = () => { if (refs.cf) refs.cf.hidden = true; refs.cards.get(sel)?.focus(); };
  const toConfirm = () => {
    const card = PICKS.find((p) => p.cls === sel)!;
    if (!refs.cf) return;
    refs.cfImg!.src = card.img;
    refs.cfName!.textContent = className(sel);
    refs.cfTeach!.textContent = teacherName(sel);
    refs.cf.hidden = false;
    refs.cfYes!.focus();
  };

  function build() {
    root = el("div", "cpk", document.body);
    root.id = "class-pick"; root.setAttribute("role", "dialog"); root.setAttribute("aria-modal", "true"); root.setAttribute("aria-labelledby", "cpk-title");
    el("div", "cpk-ray", root);
    for (const [x, y, s] of SPARKS) { const i = el("span", "cpk-sp", root); i.style.cssText = `left:${x}px;top:${y}px;width:${s}px;height:${s}px`; }
    const stage = refs.stage = el("div", "cpk-stage", root);
    const main = el("div", "cpk-main", stage);
    const title = el("div", "cpk-title", main); const h = el("span", "", title, "เลือกสายอาชีพของคุณ"); h.id = "cpk-title";
    const sub = el("div", "cpk-sub", main); el("b", "", sub, `เลเวล ${CLASS_MIN_LEVEL}!`); el("span", "", sub, "เลือกสายที่อยากเล่น"); el("span", "cpk-sub-d", sub, "ครูฝึกจะสอนวิชาให้");
    const cards = el("div", "cpk-cards", main); cards.setAttribute("role", "group"); cards.setAttribute("aria-label", "สายอาชีพ");
    for (const p of PICKS) {
      const b = el("button", "cd", cards); b.type = "button"; b.dataset.cls = p.cls; b.setAttribute("aria-pressed", "false");
      const inn = el("span", "cd-in", b);
      const art = el("span", "cd-art", inn); const im = el("img", "", art); im.src = p.img; im.alt = ""; im.draggable = false;
      const tx = el("span", "cd-tx", inn);
      el("span", "cd-name", tx, className(p.cls)); el("span", "cd-role", tx, p.role);
      const l1 = el("span", "cd-l1", tx); l1.append(p.line1, document.createElement("br"), p.line2);
      el("span", "cd-l1m", tx, p.line1m);
      const chips = el("span", "cd-chips", tx); el("span", "chip", chips, p.chipA); el("span", "chip g", chips, p.chipB);
      el("span", "cd-on", inn, "กำลังเลือกสายนี้");
      b.addEventListener("click", () => select(p.cls));
      refs.cards.set(p.cls, b);
    }
    const foot = el("div", "cpk-foot", main);
    refs.go = btn("go", "", foot, toConfirm);
    const note = el("div", "cpk-note", foot); el("span", "", note, "เลือกฟรี"); el("i", "", note, "|"); el("span", "", note, "เลือกแล้วเปลี่ยนสายไม่ได้");
    const x = btn("cpk-x", "✕", root, closeAll); x.setAttribute("aria-label", "ไว้ก่อน (ปิดหน้านี้ไปคุยกับครูเองภายหลังได้)"); x.title = "ไว้ก่อน";

    const cf = refs.cf = el("div", "cpk-cf", root); cf.hidden = true;
    cf.addEventListener("pointerdown", (e) => { if (e.target === cf) toPick(); });
    const box = el("div", "cf-box", cf); box.setAttribute("role", "alertdialog"); box.setAttribute("aria-label", "ยืนยันการเลือกสาย");
    el("div", "cf-h", box, "ยืนยันการเลือกสาย");
    const body = el("div", "cf-b", box);
    refs.cfImg = el("img", "", body); refs.cfImg.alt = "";
    refs.cfName = el("div", "cf-n", body);
    const t = el("div", "cf-t", body);
    t.append("เลือกแล้ว ", Object.assign(document.createElement("b"), { textContent: "เปลี่ยนสายไม่ได้" }), document.createElement("br"), "หลังยืนยัน บอทจะพาคุณไปหา");
    refs.cfTeach = el("span", "", t);
    const bs = el("div", "cf-btns", body);
    btn("bt navy", "กลับไปเลือก", bs, toPick);
    refs.cfYes = btn("bt gold", "ยืนยัน ไปหาครู", bs, confirm);
    select(sel);
    document.addEventListener("keydown", onKey, true);
    addEventListener("resize", layout);
    mq?.addEventListener?.("change", layout);
    layout();
  }

  // ---------- หลังยืนยัน: server พาเดินไปหาครูด้วย talk เดิม ----------
  function confirm() {
    const cls = sel, teacher = NPCS[teacherId(cls)];
    if (!teacher) { deps.toast("ยังไม่พบครูของสายนี้"); return; }
    if (teacher.map !== deps.mapId() && deps.travelTo) {   // ครูอยู่คนละแมพ: บอทพาข้ามแมพไปก่อน ถึงแล้วค่อยเดินไปคุยครู
      pending = { cls, d0: 0, reqId: null, travel: true };
      const ok = deps.travelTo(teacher.map, () => {
        if (!pending || !pending.travel) return;
        pending.travel = false;
        const me2 = deps.me();
        pending.d0 = me2 ? cheb(me2.x, me2.y, teacher.x, teacher.y) : 0;
        deps.send({ t: "talk", npc: teacher.id });
        updateBar();
      });
      if (!ok) { pending = null; deps.toast("ยังไม่มีเส้นทางไปหาครู ลองเดินไป " + getMap(teacher.map).name + " เอง"); closeAll(); return; }
      closeRoot();
      showBar();
      return;
    }
    if (teacher.map !== deps.mapId()) {   // ครูอยู่คนละแมพ: พาเดินข้ามแมพไม่ได้ บอกที่อยู่แล้วเลิก (ยังไม่ได้เลือกอะไร)
      deps.toast(`${teacherName(cls)}อยู่ที่ ${getMap(teacher.map).name} ไปที่นั่นก่อนนะ`);
      closeAll();
      return;
    }
    const me = deps.me();
    pending = { cls, d0: me ? cheb(me.x, me.y, teacher.x, teacher.y) : 0, reqId: null };
    deps.send({ t: "talk", npc: teacher.id });
    closeRoot();
    showBar();
  }
  function showBar() {
    if (!pending) return;
    const c = pending.cls, card = PICKS.find((p) => p.cls === c)!;
    bar?.remove();
    bar = el("div", "cpk-bar", document.body);
    bar.id = "class-pick-bar"; bar.setAttribute("role", "status");
    const im = el("img", "", bar); im.src = card.img; im.alt = "";
    const tx = el("div", "bar-tx", bar);
    el("div", "bar-t", tx, `บอทกำลังพาคุณไปหา${teacherName(c)}`);
    el("div", "bar-s", tx, pending.travel ? `กำลังเดินทางไป ${getMap(NPCS[teacherId(c)].map).name} (ข้ามแมพอัตโนมัติ)` : `คุยกับครูเพื่อเปลี่ยนเป็นสาย${className(c)}`);
    const pg = el("div", "bar-pg", bar); el("i", "", pg);
    btn("bt navy", "หยุดนำทาง", bar, stopGuide);
    tick = setInterval(updateBar, 250);
    updateBar();
  }
  function updateBar() {
    if (!pending || !bar || pending.reqId) return;
    const sTx = bar.querySelector<HTMLElement>(".bar-s"); if (sTx && !pending.travel) sTx.textContent = `คุยกับครูเพื่อเปลี่ยนเป็นสาย${className(pending.cls)}`;
    if (pending.travel) return;
    const t = NPCS[teacherId(pending.cls)], me = deps.me();
    if (!t || !me) return;
    const i = bar.querySelector<HTMLElement>(".bar-pg i");
    if (i) i.style.width = `${Math.round(walkProgress(pending.d0, cheb(me.x, me.y, t.x, t.y)) * 100)}%`;
  }
  function endGuide() {
    if (pending?.timer) clearTimeout(pending.timer);
    pending = null;
    if (tick) { clearInterval(tick); tick = null; }
    bar?.remove(); bar = null;
  }
  /** กด "หยุดนำทาง": สั่งเดินไปช่องที่ยืนอยู่ (server ยกเลิก talk เหมือนผู้เล่นเดินเอง) แล้วกลับหน้าเลือก */
  function stopGuide() {
    if (pending?.reqId) return;   // กำลังบันทึกอยู่ ห้ามหยุดกลางคัน
    deps.travelStop?.();
    const me = deps.me();
    if (me) deps.send({ t: "move", x: me.x, y: me.y });
    endGuide();
    reopen();
  }
  function submit() {
    if (!pending) return;
    const reqId = `cp${Date.now().toString(36)}${(++seq).toString(36)}`;
    pending.reqId = reqId;
    const pg = bar?.querySelector<HTMLElement>(".bar-pg i"); if (pg) pg.style.width = "100%";
    const s = bar?.querySelector<HTMLElement>(".bar-s"); if (s) s.textContent = "กำลังบันทึก…";
    const b = bar?.querySelector<HTMLButtonElement>("button"); if (b) b.disabled = true;
    pending.timer = setTimeout(() => { endGuide(); deps.toast("เซิร์ฟเวอร์ไม่ตอบ ลองคุยกับครูอีกครั้ง"); }, SAVE_TIMEOUT_MS);
    deps.send({ t: "choose_class", reqId, cls: pending.cls });
  }

  function closeRoot() { if (root) root.hidden = true; }
  function closeAll() { closeRoot(); }
  function reopen() { if (!root) build(); root!.hidden = false; if (refs.cf) refs.cf.hidden = true; layout(); refs.cards.get(sel)?.focus(); }

  return {
    open() { if (pending || (root && !root.hidden)) return; reopen(); },
    handle(m) {
      if (m.t === "class_dialog") {
        const d = m as Extract<ClassPickMsg, { t: "class_dialog" }>;
        if (!pending || pending.reqId || d.cls !== pending.cls) return false;   // ไม่ใช่ครูที่เรากำลังไปหา = กล่องครูเดิมจัดการ
        if (d.state !== "offer") { endGuide(); return false; }                 // เช่นมีอาชีพแล้ว/เลเวลไม่ถึง: เลิกนำทาง ให้กล่องเดิมบอกเหตุผล
        submit();
        return true;
      }
      if ((m.t === "class_ok" || m.t === "class_error") && pending?.reqId && (m as { reqId: string }).reqId === pending.reqId) {
        if (m.t === "class_ok") { const c = (m as Extract<ClassPickMsg, { t: "class_ok" }>).cls; endGuide(); deps.toast(`เลือกอาชีพ${className(c)}แล้ว ได้รับชุดเริ่มต้น`); }
        else { const code = (m as Extract<ClassPickMsg, { t: "class_error" }>).code; endGuide(); deps.toast(CLASS_ERROR_TH[code]); }
        return true;
      }
      return false;
    },
    userControl() { if (pending && !pending.reqId) { deps.travelStop?.(); endGuide(); } },
    reset() { if (pending?.travel) return; endGuide(); closeRoot(); },   // เข้าแมพใหม่ระหว่างเดินทางข้ามแมพ = ไม่เลิก
    isOpen: () => !!root && !root.hidden,
    destroy() {
      endGuide(); root?.remove(); root = null;
      document.removeEventListener("keydown", onKey, true);
      removeEventListener("resize", layout);
      mq?.removeEventListener?.("change", layout);
    },
  };
}
