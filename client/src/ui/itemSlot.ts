// คอมโพเนนต์ "ช่องไอเทม" (ItemSlot) ตามดีไซน์ art/_incoming/ui/item_slot/item_slot.html · หน้าจอเท่านั้น (ไม่มีตรรกะธาตุ/ยันต์ฝั่งเกม)
// ข้อมูลที่รับ: ดู SlotProps · ภาพ/สี/ขนาด/สัญลักษณ์ธาตุอยู่ slotTheme.ts · สวิตช์สลับกลับช่องเดิม: เติม ?slot=classic ที่ URL
import { mallBg, rarityBg } from "./rarityBg";
import { SLOT_CSS } from "./slotStyles";
import { ELEMENT_STYLE, SLOT_THEME, applySlotTheme, asElement, gemIconUrls } from "./slotTheme";
import { MAX_Q, QUALITY_GLOW, QUALITY_NAMES } from "../../../shared/gearRoll";

export interface SlotProps {
  name: string;
  iconUrl?: string;
  /** srcset แบบ width descriptor (48w,96w,144w) ของไอคอนชุดอุปกรณ์ใหม่ — ไม่ใส่ = ใช้ iconUrl อย่างเดียวเหมือนเดิม */
  iconSrcset?: string;
  quantity?: number;
  /** ระดับตีบวก (อุปกรณ์): > 0 แสดง "+N" มุมซ้ายล่าง + อยู่ในชื่อที่อ่านออกเสียง */
  enhance?: number;
  /** คุณภาพของอุปกรณ์จากค่าสุ่ม 0–3 (> 0 = กรอบสี ดี ฟ้า · ดีเยี่ยม ม่วง · ยอด ส้ม + เพชรเล็กมุมขวาบน · ไม่มี/0 = เหมือนเดิม) — ธาตุยังแสดงด้วยลูกแก้วมุมซ้ายบน */
  quality?: number;
  /** ของมอลล์: พื้นสีทอง (ไม่มีคุณภาพ) */
  mall?: boolean;
  /** fire | water | wind | earth | light | dark — ไม่มี/ค่าที่ไม่รู้จัก = ช่องพื้นฐาน */
  element?: string | null;
  active?: boolean;
  remainingSeconds?: number;
  totalSeconds?: number;
  lockedLevel?: number;
  /** ผู้เล่นล็อกไอเทมนี้ไว้ (กันขาย/ทิ้ง · client/src/itemLock.ts): มุมขวาบนมีกุญแจ */
  itemLocked?: boolean;
  selected?: boolean;
  empty?: boolean;
  /** ชื่อช่อง (ใช้กับช่องว่างที่มีป้าย เช่น "เกราะ" "อาวุธ" ในหน้าอุปกรณ์) */
  label?: string;
  /** ไอคอนเป็นพิกเซลอาร์ต (ขยาย NEAREST) */
  pixel?: boolean;
  /** small 48 / medium 60 / large 72 / fill = เต็มกรอบที่วางไว้ (ใช้กับหน้ากระเป๋าที่วางตามพิกัดภาพ) */
  size?: "small" | "medium" | "large" | "fill";
  title?: string;
  onClick?: () => void;
}

export const itemSlotEnabled = () => new URLSearchParams(location.search).get("slot") !== "classic";

let injected = false;
function ensureStyle() {
  if (injected) return; injected = true;
  const st = document.createElement("style"); st.id = "item-slot-css"; st.textContent = SLOT_CSS; document.head.appendChild(st);
  applySlotTheme();
}

const fmtTime = (s: number) => { const t = Math.max(0, Math.ceil(s)); return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`; };
const LOCK_SVG = '<svg viewBox="0 0 12 12"><rect x="2.2" y="5.2" width="7.6" height="5.6" rx="1" fill="#ffd35a" stroke="#3b2314" stroke-width="1"/><path d="M4 5.2V3.8a2 2 0 0 1 4 0v1.4" fill="none" stroke="#3b2314" stroke-width="1.3"/></svg>';
const CHECK = '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M2 5.2l2.2 2.2L8.2 3" stroke="#fff" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/** สร้าง/อัปเดตช่องไอเทม (ปุ่มจริง) — เรียก update(props) ซ้ำเพื่ออัปเดตสถานะ */
/** tag = "div": ช่องแสดงผลอย่างเดียว (ใช้ซ้อนในปุ่มอื่น ไม่ซ้อนปุ่มในปุ่ม) */
export function createItemSlot(initial: SlotProps, tag: "button" | "div" = "button") {
  ensureStyle();
  const el = document.createElement(tag) as HTMLButtonElement;
  if (tag === "button") el.type = "button"; else el.setAttribute("role", "img");
  let handler: (() => void) | undefined;
  el.addEventListener("click", () => { if (!el.disabled) handler?.(); });

  function update(p: SlotProps) {
    handler = p.onClick;
    el.replaceChildren();
    const size = p.size ?? "medium";
    el.className = `islot${size === "fill" ? " fill" : ""}`;
    if (size !== "fill") el.style.setProperty("--slot-size", `${SLOT_THEME.sizes[size]}px`); else el.style.removeProperty("--slot-size");
    el.removeAttribute("aria-pressed"); el.title = p.title ?? "";
    const isBtn = tag === "button";
    if (p.empty) {
      el.classList.add("empty"); if (isBtn) el.disabled = true; el.setAttribute("aria-label", p.label ? `ช่องว่าง ${p.label}` : "ช่องว่าง");
      if (p.label) { const l = document.createElement("span"); l.className = "lbl"; l.textContent = p.label; el.appendChild(l); }
      return el;
    }
    if (isBtn) el.disabled = false;
    const e = asElement(p.element);
    // อาวุธดรอปบอสระดับ SPECIAL (ภาพ eq/boss-*): กรอบแดงเสมอ (คุณภาพ 4 = แดง · ไม่มีในตารางสุ่มค่าปกติ)
    const red = !!p.iconUrl && p.iconUrl.includes("/eq/boss-");
    const qn = Math.max(0, Math.min(MAX_Q, Math.floor(p.quality ?? 0))), qc = red ? "#e0392b" : qn > 0 ? QUALITY_GLOW[qn] : null;
    const label = [p.name + (p.enhance && p.enhance > 0 ? ` +${p.enhance}` : ""), qc ? `คุณภาพ${red ? "SPECIAL" : QUALITY_NAMES[qn]}` : "", e ? `ธาตุ${ELEMENT_STYLE[e].name}` : "", p.quantity ? `จำนวน ${p.quantity}` : "", p.active ? "กำลังใช้" : "", p.lockedLevel ? `ต้องการเลเวล ${p.lockedLevel}` : ""].filter(Boolean).join(" ");
    el.setAttribute("aria-label", label);
    if (isBtn) el.setAttribute("aria-pressed", String(!!p.selected));
    if (e) { el.classList.add("has-el"); el.style.setProperty("--el", `var(--slot-el-${e})`); }
    else if (qc) { el.classList.add("has-el"); el.style.setProperty("--el", qc); }   // ไม่มีธาตุ: ใช้กรอบสีคุณภาพ (ตัวเดียวกับกรอบธาตุ) · มีธาตุ: กรอบเป็นสีธาตุ คุณภาพโชว์ด้วยเพชร
    else el.style.removeProperty("--el");
    if (qc) el.style.setProperty("--q", qc); else el.style.removeProperty("--q");
    { const bg = red ? rarityBg(5) : rarityBg(qn) ?? (p.mall ? mallBg() : null); if (bg) el.style.background = bg; else el.style.removeProperty("background"); }   // พื้นหลังสีตามคุณภาพ (ui/rarityBg.ts · ผู้ใช้สั่ง 2026-10-30)
    if (p.lockedLevel) el.classList.add("locked");
    if (p.itemLocked) { const k = document.createElement("span"); k.className = "lk-badge"; k.setAttribute("aria-hidden", "true"); k.innerHTML = LOCK_SVG; el.appendChild(k); }
    if (p.iconUrl) { const i = document.createElement("img"); i.className = `ico${p.pixel ? " pixel" : ""}`; i.src = p.iconUrl; if (p.iconSrcset) { i.srcset = p.iconSrcset; i.sizes = `${size === "fill" ? 60 : SLOT_THEME.sizes[size]}px`; } i.alt = ""; i.draggable = false; el.appendChild(i); }
    else { const n = document.createElement("span"); n.className = "nm"; n.textContent = p.name; el.appendChild(n); }   // ยังไม่มีภาพ: แสดงชื่อแทน
    if (qc) { const d = document.createElement("span"); d.className = "qb"; d.setAttribute("aria-hidden", "true"); el.appendChild(d); }   // เพชรคุณภาพมุมขวาบน
    if (e) {
      // ลูกแก้วธาตุ: ภาพกรอบทอง (รูปทรง+สัญลักษณ์บอกธาตุได้ไม่พึ่งสีอย่างเดียว) · ไฟล์หาย = ใช้สัญลักษณ์ SVG สำรอง
      const g = document.createElement("span"); g.className = "eb";
      const im = document.createElement("img"), u = gemIconUrls(e); im.src = u.src; im.srcset = u.srcset; im.alt = ""; im.draggable = false;
      im.onerror = () => { g.innerHTML = ELEMENT_STYLE[e].glyph; };
      g.appendChild(im); el.appendChild(g);
    }
    if (p.active) { const on = document.createElement("span"); on.className = "on"; on.innerHTML = CHECK; el.appendChild(on); }
    const timed = p.active && p.remainingSeconds !== undefined;
    if (timed) {
      el.classList.add("timed");
      const total = p.totalSeconds && p.totalSeconds > 0 ? p.totalSeconds : p.remainingSeconds!;
      const tm = document.createElement("span"); tm.className = "tm"; tm.style.setProperty("--p", `${Math.max(0, Math.min(100, ((p.remainingSeconds ?? 0) / total) * 100))}%`);
      tm.append(document.createElement("i"), Object.assign(document.createElement("span"), { textContent: fmtTime(p.remainingSeconds ?? 0) }));
      el.appendChild(tm);
    } else if (p.lockedLevel) {
      const lk = document.createElement("span"); lk.className = "lk"; lk.textContent = `Lv.${p.lockedLevel}`; el.appendChild(lk);
    }
    if (p.enhance && p.enhance > 0) { const en = document.createElement("span"); en.className = "enh"; en.textContent = `+${p.enhance}`; el.appendChild(en); }   // ระดับตีบวก
    if (p.quantity && p.quantity > 0 && !(p.lockedLevel && !timed)) { const q = document.createElement("span"); q.className = "qty"; q.textContent = `x${p.quantity}`; el.appendChild(q); }
    return el;
  }
  update(initial);
  return { el, update };
}
