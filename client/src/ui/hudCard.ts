// การ์ดตัวละคร (HP/SP/เหรียญ/เลเวล/พอร์เทรต) ใหม่ — DOM ล้วน ภาพกรอบจาก /ui/hud-card/ (9-slice ผ่าน .nineslice)
// เปิดเป็นค่าเริ่มต้น (?hudcard=0 = ไม่โหลดโมดูลนี้ ใช้ #hud-status เดิม) · main.ts โหลดแบบ dynamic import · #hud-status เดิมยังอยู่ในหน้า (ซ่อนด้วยคลาส body.hudcard)
// ไม่มีแถว EXP/Job (ตั้งใจ — EXP อยู่ที่แถบเต็มจอล่างเดิม #hud-exp) · ช่องคลาสซ่อนไว้ (ยังไม่มีระบบอาชีพ) ให้ชื่อใช้ที่นั้น
import "./nineslice.css";
import "./hudCard.css";
import type { Look } from "../../../shared/appearance";
import type { PlayerStats } from "../../../shared/protocol";
import { recolorSprite } from "../recolor";
import { detectDevice } from "./devicePrefs";
import { CARD_EXP_PCT } from "../../../shared/mallConfig";
import { NAME_MAX, chooseSize, fmtCoins, isLowHp, pct, ratio, trailMode, truncateName, type CardSize } from "./hudCardLogic";

const MAX_LEVEL_TXT = 250;   // เลเวลสูงสุด (ตรงกับ levels.json maxLevel)
const SVG = (inner: string) => `<svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">${inner}</svg>`;
const ICON = {
  heart: '<span class="hc-t">HP</span>',   // ป้ายตัวอักษรแทนไอคอนหัวใจ (ผู้ใช้สั่ง)
  drop: '<span class="hc-t">SP</span>',   // ป้ายตัวอักษรแทนไอคอนหยดน้ำ (ผู้ใช้สั่ง)
  warn: SVG('<path d="M8 1.800 15 14H1z"/><path d="M8 6v4.200M8 11.600v1.200" stroke="#3a0b10" stroke-width="1.700" stroke-linecap="round" fill="none"/>'),
};
/** พอร์เทรตสำรอง: เงาตัวละครสีเรียบ (ไม่ให้วงว่างเป็นพื้นน้ำเงิน) */
const SILHOUETTE = '<svg viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" fill="#5a4a3c"/><circle cx="24" cy="19" r="9" fill="#2a1d16"/><path d="M6 48c1-11 8-16 18-16s17 5 18 16z" fill="#2a1d16"/></svg>';

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", parent?: HTMLElement) => {
  const e = document.createElement(tag); if (cls) e.className = cls; parent?.appendChild(e); return e;
};

/** หน้าและไหล่จากภาพนิ่งทิศใต้ 48×48: ครอป 28×28 (x 10–38, y 2–30) ขยาย 2 เท่าแบบ nearest ลง canvas 56×56 */
const CROP = { x: 10, y: 2, w: 28, h: 28 };
export function makePortrait(look: Look): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        const rec = recolorSprite(img, look);
        const c = document.createElement("canvas"); c.width = CROP.w * 2; c.height = CROP.h * 2;
        const g = c.getContext("2d")!; g.imageSmoothingEnabled = false;
        g.drawImage(rec, CROP.x, CROP.y, CROP.w, CROP.h, 0, 0, c.width, c.height);
        resolve(c);
      } catch (e) { reject(e); }
    };
    img.onerror = () => reject(new Error("portrait image"));
    img.src = `/sprites/base-${look.gender}/south.png`;
  });
}

export function createHudCard(name: string, look: Look) {
  document.getElementById("hud-card")?.remove();   // เข้าเกมซ้ำ (ต่อใหม่) ไม่ให้ซ้อนสองใบ
  document.body.classList.add("hudcard");

  const root = el("div"); root.id = "hud-card"; root.setAttribute("role", "group"); root.setAttribute("aria-label", "ข้อมูลตัวละคร");
  const hc = el("div", "hc nineslice", root);
  const por = el("div", "hc-por", hc), ph = el("div", "hc-ph", por); el("div", "hc-rg", por);
  const lv = el("span", "hc-lv", por);
  por.style.cursor = "pointer"; por.title = "ดูโปรไฟล์ของฉัน"; por.addEventListener("click", () => document.dispatchEvent(new CustomEvent("open-profile", { detail: { name } })));   // แตะรูปตัวละคร = เปิดโปรไฟล์ตัวเอง
  const top = el("div", "hc-top", hc), nm = el("span", "hc-nm", top), vipEl = el("span", "hc-vip", top), coin = el("span", "hc-coin", top);
  vipEl.hidden = true; vipEl.textContent = `EXP +${CARD_EXP_PCT}%`;   // ป้ายบัตร VIP ข้างชื่อ (เฉพาะตอนบัตรยังไม่หมดอายุ)
  let vipTimer = 0;
  coin.setAttribute("aria-label", "เบี้ย");
  const bars = el("div", "hc-bars", hc);
  const xp = el("div", "hc-xp", root);   // EXP% (แสดงเฉพาะจอสัมผัส ที่ไม่มีหลอด EXP ล่างจอ)

  const mkBar = (kind: "hp" | "sp", label: string, icon: string) => {
    const bar = el("div", `hc-bar ${kind}`, bars); bar.setAttribute("role", "progressbar"); bar.setAttribute("aria-label", label); bar.setAttribute("aria-valuemin", "0");
    const ic = el("span", "hc-ic", bar); ic.innerHTML = icon;
    const track = el("div", "hc-track nineslice", bar), inn = el("div", "hc-in", track);
    const trail = kind === "hp" ? el("div", "hc-trail", inn) : null;
    const fill = el("div", "hc-fill nineslice", inn), val = el("div", "hc-val", inn);
    const sr = kind === "hp" ? el("span", "hc-sr", bar) : null; if (sr) sr.hidden = true;
    return { bar, ic, fill, val, trail, sr };
  };
  const hp = mkBar("hp", "HP", ICON.heart), sp = mkBar("sp", "SP", ICON.drop);
  document.body.appendChild(root);

  // พอร์เทรต: ยังโหลดไม่เสร็จ/ล้มเหลว = เงาเรียบ
  ph.innerHTML = SILHOUETTE;
  makePortrait(look).then((c) => { ph.replaceChildren(c); }).catch(() => { /* คงเงาเรียบ */ });

  // ---- ขนาดการ์ด (เต็ม/กะทัดรัด/มินิ) ตามอุปกรณ์ + ขนาดจอ + แนวจอ
  let size: CardSize = "full";
  const shownName = () => { nm.textContent = truncateName(name, NAME_MAX[size]); nm.title = name; };
  const measure = () => {   // ตัวแปรที่ CSS เดิม ~33 จุดอ้างความสูงกรอบสถานะ: --hs-h = ความสูงการ์ดจริง · --hs-w ตั้งให้สูตรเดิม (--hs-w*187/653) ได้ค่าเดียวกัน
    const h = Math.ceil(hc.getBoundingClientRect().height + 10 * (size === "full" ? 1 : 0.84));
    if (h < 20) return;
    const de = document.documentElement.style;
    de.setProperty("--hs-h", `${h}px`); de.setProperty("--hs-w", `${((h * 653) / 187).toFixed(1)}px`);
  };
  const apply = () => {
    size = chooseSize({ device: detectDevice(), width: innerWidth, height: innerHeight });
    root.dataset.size = size; root.dataset.narrow = size === "compact" && innerWidth < 420 ? "1" : "0"; shownName(); requestAnimationFrame(measure);
  };
  apply();
  window.addEventListener("resize", apply);
  window.addEventListener("orientationchange", apply);
  const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(() => measure()) : null;
  ro?.observe(hc);

  // ---- ข้อมูล
  let lastHp = -1;
  const api = {
    /** บัตร VIP: until = เวลาหมดอายุ (ms) · เลยแล้ว/0 = ซ่อนป้าย · ตั้งเวลาซ่อนเองเมื่อหมดอายุระหว่างเล่น */
    vip(until: number) {
      clearTimeout(vipTimer);
      const left = until - Date.now();
      vipEl.hidden = !(left > 0);
      if (left > 0) {
        vipEl.title = `บัตร VIP: EXP +${CARD_EXP_PCT}% ถึง ${new Date(until).toLocaleString("th-TH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`;
        vipTimer = window.setTimeout(() => api.vip(until), Math.min(left + 500, 2_000_000_000));
      }
    },
    stats(s: PlayerStats) {
      lv.textContent = `Lv. ${s.level}`;
      xp.textContent = s.level >= (s.lvCap ?? MAX_LEVEL_TXT) ? "EXP MAX" : `EXP ${pct(s.exp, s.expNext)}%`;
      coin.textContent = fmtCoins(s.money);

      const hpP = pct(s.hp, s.maxHp), low = isLowHp(s.hp, s.maxHp);
      hp.fill.style.width = `${hpP}%`;
      hp.fill.style.visibility = hpP <= 0 ? "hidden" : "";   // 0 = ว่างเปล่า (ไม่โชว์ปลายกรอบเล็ก ๆ)
      hp.val.textContent = `${s.hp} / ${s.maxHp}`;
      hp.bar.setAttribute("aria-valuemax", String(s.maxHp)); hp.bar.setAttribute("aria-valuenow", String(s.hp));
      const t = hp.trail!;
      t.classList.toggle("snap", lastHp < 0 || trailMode(lastHp, hpP) === "snap");
      t.style.setProperty("--p", String(ratio(s.hp, s.maxHp)));
      if (t.classList.contains("snap")) { void t.offsetWidth; }   // ตามทันที (ไม่มี transition ในเฟรมนี้)
      lastHp = hpP;
      if (root.classList.contains("low") !== low) {
        root.classList.toggle("low", low);
        hp.ic.innerHTML = low ? ICON.warn : ICON.heart;
        hp.sr!.hidden = !low; hp.sr!.textContent = low ? "HP ต่ำ" : "";
      }

      sp.fill.style.width = `${pct(s.sp, s.maxSp)}%`;
      sp.fill.style.visibility = s.sp <= 0 || s.maxSp <= 0 ? "hidden" : "";
      sp.val.textContent = `${s.sp} / ${s.maxSp}`;
      sp.bar.setAttribute("aria-valuemax", String(s.maxSp)); sp.bar.setAttribute("aria-valuenow", String(s.sp));
    },
    destroy() {
      window.removeEventListener("resize", apply); window.removeEventListener("orientationchange", apply); ro?.disconnect();
      root.remove(); document.body.classList.remove("hudcard");
      document.documentElement.style.removeProperty("--hs-h"); document.documentElement.style.removeProperty("--hs-w");
    },
  };
  return api;
}
export type HudCard = ReturnType<typeof createHudCard>;
