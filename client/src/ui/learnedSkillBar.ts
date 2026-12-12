// ปุ่มสกิลที่เรียนแล้ว (ต่อท้ายปุ่มสกิลเริ่มต้นใน #skill-bar) — ใช้โมเดลล้วน skillBarModel (สถานะ ready/no_sp/cooldown · ไม่ผ่าน = ไม่ส่งและไม่เริ่มวงคูลดาวน์ · คีย์ด้วย e.code · แบ่งหน้า)
// ข้อมูลสกิลมาจากข้อความ server `skills` (defs + levels) — ไม่มี = ไม่มีปุ่ม · server ตัดสินทุกอย่าง (SP/คูลดาวน์/ระยะ/สถานะ) ปุ่มแค่ส่ง {t:"skill", id, target}
// โหลดด้วย dynamic import จาก main.ts เมื่อมีสกิลที่เรียนแล้วเท่านั้น (ไม่อยู่ใน main chunk)
import type { SkillWire } from "../../../shared/skillRules";
import type { SkillDef } from "../../../shared/skills";
import { clampPage, keySlot, onCast, pageCount, showPager, tryUse, turnPage } from "./skillBarModel";
import { skillIconHtml } from "./skillIcons";

export interface LearnedBarDeps {
  bar: HTMLElement;
  defs(): readonly SkillWire[];
  levels(): Readonly<Record<string, number>>;
  sp(): number;
  /** ส่งคำสั่งใช้สกิล (เลือกเป้าให้เองฝั่งเกม) */
  use(id: string): void;
  now?(): number;
  /** ช่องที่สกิลเริ่มต้นใช้อยู่ก่อน (คีย์ 1,2) → สกิลที่เรียนเริ่มที่คีย์ถัดไป */
  startSlot?: number;
  perPage?: number;
}

/** สกิลที่ใช้เป็นปุ่มได้: เรียนแล้ว (ระดับ ≥ 1) และไม่ใช่แพสซีฟ · เรียงตามช่อง (a1,a2,…) */
export function learnedList(defs: readonly SkillWire[], levels: Readonly<Record<string, number>>): SkillWire[] {
  return defs.filter((d) => (levels[d.id] ?? 0) >= 1 && d.kind !== "passive").sort((a, b) => a.slot.localeCompare(b.slot) || a.tier - b.tier);
}
/** แปลงเป็น SkillDef ให้โมเดลใช้ (เฉพาะค่าที่โมเดลอ่าน: id/sp/คูลดาวน์) */
export const asSkillDef = (d: SkillWire): SkillDef => ({ id: d.id, name: d.name, key: "", sp: d.sp ?? 0, cooldownMs: Math.round((d.cooldownSec ?? 0) * 1000), hits: 1, power: 0, fx: "" });

export function mountLearnedSkillBar(d: LearnedBarDeps) {
  const now = d.now ?? (() => performance.now());
  const startSlot = d.startSlot ?? 2;
  const perPage = d.perPage ?? (matchMedia("(pointer: coarse)").matches ? 4 : 9 - startSlot);
  let readyAt: Record<string, number> = {};
  let page = 0;
  let nodes: { id: string; btn: HTMLButtonElement; cd: HTMLElement; cdt: HTMLElement }[] = [];
  let pager: HTMLButtonElement | null = null;
  const list = () => learnedList(d.defs(), d.levels());
  const state = () => ({ sp: d.sp(), now: now(), readyAt });

  function clear() { for (const n of nodes) n.btn.remove(); pager?.remove(); nodes = []; pager = null; }

  function render() {
    clear();
    const all = list();
    const pages = pageCount(all.length, perPage);
    page = clampPage(page, pages);
    all.slice(page * perPage, page * perPage + perPage).forEach((s, i) => {
      const key = startSlot + i + 1;   // คีย์ลัดตามตำแหน่งในหน้า (สกิลเริ่มต้นใช้ 1,2)
      const btn = document.createElement("button");
      btn.type = "button"; btn.className = "skill-btn learned"; btn.dataset.skill = s.id;
      btn.title = `${s.name}${key <= 9 ? ` (${key})` : ""} · SP ${s.sp ?? 0}${s.cooldownSec ? ` · คูลดาวน์ ${s.cooldownSec} วิ` : ""}`;
      btn.innerHTML = `${skillIconHtml(s.iconId, "sm")}<span class="key">${key <= 9 ? key : ""}</span><span class="sp">SP ${s.sp ?? 0}</span><i class="cd"></i><b class="cdt"></b>`;
      btn.addEventListener("pointerdown", (e) => { e.preventDefault(); press(s.id); });
      d.bar.appendChild(btn);
      nodes.push({ id: s.id, btn, cd: btn.querySelector(".cd")!, cdt: btn.querySelector(".cdt")! });
    });
    if (showPager(all.length, perPage)) {
      pager = document.createElement("button");
      pager.type = "button"; pager.className = "skill-btn learned-pager"; pager.title = `สลับหน้าสกิล (${page + 1}/${pages})`;
      pager.innerHTML = `<span style="font-size:15px;font-weight:700;color:#fff;text-shadow:0 0 2px #000">${page + 1}/${pages}</span>`;
      pager.addEventListener("pointerdown", (e) => { e.preventDefault(); page = turnPage(page, pages, 1); render(); });
      d.bar.appendChild(pager);
    }
    paint();
  }

  /** ปุ่มกด/คีย์: ผ่านโมเดล (ไม่พร้อม = ไม่ส่งอะไรและไม่แตะวงคูลดาวน์) */
  function press(id: string): boolean {
    const sk = list().find((s) => s.id === id);
    const r = tryUse(sk ? asSkillDef(sk) : null, state());
    if (!r.send) return false;
    d.use(r.id);
    return true;
  }

  function paint() {
    const st = state();
    for (const n of nodes) {
      const sk = list().find((s) => s.id === n.id); if (!sk) continue;
      const def = asSkillDef(sk), left = Math.max(0, (readyAt[n.id] ?? 0) - st.now);
      n.btn.classList.toggle("nosp", def.sp > st.sp);
      n.cd.style.setProperty("--p", `${def.cooldownMs > 0 ? Math.max(0, (left / def.cooldownMs) * 100) : 0}%`);
      n.cdt.textContent = left > 0 ? String(Math.ceil(left / 1000)) : "";
    }
  }
  const timer = window.setInterval(paint, 200);

  const onKey = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement | null;
    if (e.altKey || e.ctrlKey || e.metaKey || e.repeat || e.isComposing || (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) || t?.isContentEditable) return;
    const slot = keySlot(e.code, e.key);
    if (slot === null || slot < startSlot) return;
    const n = nodes[slot - startSlot];
    if (n) press(n.id);
  };
  window.addEventListener("keydown", onKey);
  render();

  return {
    /** สกิลหรือระดับเปลี่ยน (ข้อความ skills ใหม่) */
    refresh: render,
    /** server ยืนยันว่าเราใช้สกิลนี้แล้ว (skill_hit/cast ของเรา) → เริ่มวงคูลดาวน์ */
    onCast(id: string, cdMs?: number): boolean {
      const sk = list().find((s) => s.id === id);
      if (!sk) return false;
      const def = asSkillDef(sk);
      readyAt = onCast(readyAt, cdMs !== undefined ? { ...def, cooldownMs: cdMs } : def, now());   // คูลดาวน์จริงจาก server (ลดจากพาสซีฟ/DEX แล้ว)
      paint();
      return true;
    },
    press,
    destroy() { clearInterval(timer); window.removeEventListener("keydown", onKey); clear(); },
  };
}
