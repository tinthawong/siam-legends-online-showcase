// หน้าเลือกเส้นทาง "ผู้เล่นใหม่ / ผู้ชำนาญ MMORPG" (ขั้น A: UI อย่างเดียว) — เรียกจาก main.ts ผ่าน choosePath(ch, session) ด้วย dynamic import เมื่อเข้าเงื่อนไขเท่านั้น
// ภาพ: ui/onboard/*.webp (ตัวละคร/เหรียญตรา/ลายดอกบัว/กนก) + กรอบเดิมจาก ui/skill/window (detail_panel, ribbon, divider) · ไม่พบภาพใดภาพหนึ่ง = ซ่อนภาพนั้น หน้ายังใช้ได้
import "./onboardChoice.css";
import { BOT_READY, PAGE_TEXT, PATHS, choiceText, nextPath, readStoredPath, savePath, shouldAsk, type Path, type SaveResult, type StorageLike } from "./onboardChoiceModel";

const IMG = "/ui/onboard/";
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", parent?: HTMLElement, text?: string) => {
  const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; parent?.appendChild(e); return e;
};
/** ภาพประกอบ: โหลดไม่ได้ (ยังไม่มีไฟล์) = ซ่อน ไม่ขึ้นรูปแตก */
const art = (parent: HTMLElement, cls: string, file: string): HTMLImageElement => {
  const i = el("img", cls, parent); i.src = `${IMG}${file}.webp`; i.alt = ""; i.draggable = false; i.addEventListener("error", () => { i.hidden = true; });
  return i;
};
const SPARKS: [number, number, number, number][] = [[8, 18, 3, 0], [16, 62, 2, 1.2], [24, 34, 4, 2.1], [31, 80, 2, 0.6], [43, 12, 3, 1.7], [52, 90, 3, 2.6], [61, 26, 2, 0.9], [70, 72, 4, 1.4], [78, 8, 2, 2.3], [84, 55, 3, 0.3], [90, 86, 2, 1.9], [12, 46, 2, 2.8], [66, 48, 2, 0.2], [37, 94, 3, 1.1]];

export interface OnboardPage {
  root: HTMLElement;
  selected(): Path;
  select(p: Path, focus?: boolean): void;
  destroy(): void;
}

/** สร้างหน้าเลือก (ไม่ผูกการบันทึก — preview/เทสต์ใช้ตรง ๆ) · onConfirm ถูกเรียกเมื่อกดยืนยัน/Enter */
export function createOnboardPage(opts: { botReady?: boolean; initial?: Path; parent?: HTMLElement; onConfirm: (p: Path) => void }): OnboardPage {
  const botReady = opts.botReady ?? BOT_READY;
  const root = el("div", "ob");
  root.id = "onboard"; root.setAttribute("role", "dialog"); root.setAttribute("aria-modal", "true"); root.setAttribute("aria-labelledby", "ob-title");
  el("div", "ob-rays", root);
  const sparks = el("div", "ob-sparks", root);
  for (const [x, y, s, d] of SPARKS) { const i = el("i", "", sparks); i.style.cssText = `left:${x}%;top:${y}%;--sz:${s}px;animation-delay:${d}s`; }
  const wrap = el("div", "ob-wrap", root);

  const head = el("header", "ob-head", wrap);
  art(head, "ob-deco l", "deco_lotus");
  const brand = el("div", "ob-brand", head);
  const logo = el("div", "ob-logo", brand, PAGE_TEXT.brand); logo.dataset.text = PAGE_TEXT.brand;
  const online = el("div", "ob-online", brand); el("i", "", online); el("span", "", online, PAGE_TEXT.brandSub); el("i", "", online);
  art(head, "ob-deco r", "deco_lotus");

  const rib = el("div", "ob-rib", wrap); const title = el("h2", "", rib, PAGE_TEXT.title); title.id = "ob-title";
  el("p", "ob-q", wrap, PAGE_TEXT.question);
  el("div", "ob-div top", wrap);

  const cards = el("div", "ob-cards", wrap); cards.setAttribute("role", "group"); cards.setAttribute("aria-label", "เส้นทาง");
  const refs = new Map<Path, { card: HTMLButtonElement }>();
  for (const p of PATHS) {
    const t = choiceText(p, botReady);
    const card = el("button", `ob-card ${p}`, cards); card.type = "button"; card.dataset.path = p;
    const hero = el("span", "ob-hero", card); art(hero, "ob-chibi", p === "newbie" ? "chibi_newbie" : "chibi_veteran"); el("i", "ob-shadow", hero);
    const info = el("span", "ob-info", card);
    art(info, "ob-badge", p === "newbie" ? "badge_sprout" : "badge_crossed");
    el("b", "ob-name", info, t.name); el("span", "ob-sub", info, t.sub);
    const desc = el("span", "ob-desc", info); for (const l of t.desc) el("span", "", desc, l);
    const pills = el("span", "ob-pills", info); el("i", "red", pills, t.pills[0]); el("i", "gold", pills, t.pills[1]);
    card.addEventListener("click", () => select(p));
    refs.set(p, { card });
  }
  const go = el("button", "ob-go", wrap); go.type = "button";
  el("div", "ob-div bottom", wrap);
  art(root, "ob-kranok l", "deco_kranok"); art(root, "ob-kranok r", "deco_kranok");

  let sel: Path = opts.initial ?? "newbie";
  let done = false;
  function select(p: Path, focus = false) {
    sel = p;
    for (const [k, r] of refs) { const on = k === p; r.card.classList.toggle("sel", on); r.card.setAttribute("aria-pressed", String(on)); }
    go.textContent = choiceText(p, botReady).confirm;
    if (focus) refs.get(p)!.card.focus();
  }
  function confirm() { if (done) return; done = true; go.disabled = true; opts.onConfirm(sel); }
  go.addEventListener("click", confirm);

  // แป้นพิมพ์: ←/→ สลับการ์ด · Enter ที่การ์ด = ยืนยัน · Tab วนในหน้า · ไม่มี Esc (ต้องเลือกก่อนเข้า)
  root.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); select(nextPath(sel, e.key === "ArrowRight" ? 1 : -1), true); }
    else if (e.key === "Enter" && (e.target as HTMLElement).classList.contains("ob-card")) { e.preventDefault(); confirm(); }
    else if (e.key === "Escape") e.preventDefault();
    else if (e.key === "Tab") {
      const f = [refs.get("newbie")!.card, refs.get("veteran")!.card, go].filter((b) => !b.disabled);
      if (!f.length) return;
      const i = f.indexOf(document.activeElement as HTMLButtonElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    }
  });
  select(sel);
  (opts.parent ?? document.body).appendChild(root);
  refs.get(sel)!.card.focus({ preventScroll: true });
  return { root, selected: () => sel, select, destroy: () => root.remove() };
}

export interface OnboardDeps {
  userId: string;
  metadata?: Record<string, unknown> | null;
  /** บันทึกลง Supabase user_metadata (main.ts ส่ง sb.auth.updateUser) · ใช้ไม่ได้ = ตกกลับ localStorage */
  updateMetadata?: (data: Record<string, unknown>) => Promise<unknown>;
  search?: string;
  botReady?: boolean;
  storage?: StorageLike | null;
}
export interface OnboardResult { asked: boolean; path: Path | null; saved?: SaveResult }

/** ถาม (ถ้าเข้าเงื่อนไข) แล้วบันทึก · ไม่เข้าเงื่อนไข = ไม่แสดงอะไร คืน asked:false · เคยเลือกไว้ใน user_metadata แต่ยังไม่มีในเครื่อง = คัดลอกลงเครื่อง ไม่ถามซ้ำ */
export async function runOnboardChoice(ch: { level: number; exp: number }, d: OnboardDeps): Promise<OnboardResult> {
  const search = d.search ?? location.search;
  const stored = readStoredPath(d.userId, d.metadata, d.storage);
  if (!shouldAsk({ level: ch.level, exp: ch.exp, stored, search })) {
    if (stored && !readStoredPath(d.userId, null, d.storage)) await savePath(stored, { userId: d.userId, storage: d.storage });   // ย้ายค่าจากบัญชีลงเครื่อง (getter ขั้น B อ่านซิงก์)
    return { asked: false, path: stored };
  }
  const path = await new Promise<Path>((resolve) => { const page = createOnboardPage({ botReady: d.botReady, onConfirm: (p) => { page.destroy(); resolve(p); } }); });
  const saved = await savePath(path, { userId: d.userId, storage: d.storage, updateMetadata: d.updateMetadata });
  return { asked: true, path, saved };
}
