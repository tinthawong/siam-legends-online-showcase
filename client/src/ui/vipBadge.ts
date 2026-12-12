// ป้าย VIP ใต้การ์ดตัวละคร (ผู้ใช้สั่ง 2026-10-30 · แพ็กสำเร็จรูป vip_badge_pack: ต้นฉบับ art/ui/vip_badge/ · ภาพ client/public/ui/vip-badge/vip_plate.png · ห้ามแก้ข้อความ/ภาพ)
// 4 สถานะ: ใช้งานอยู่ · เหลือไม่ถึง 24 ชม. (ขอบกระพริบส้ม) · หมดอายุ (เทา + ต่ออายุ) · ไม่เคยซื้อ (ซ่อน) · เวลาหมดอายุมาจาก server (mall_state.cardUntil) ชดเชยนาฬิกาเครื่องที่คลาด
import "./vipBadge.css";

export interface VipBadgeOpts { perks: readonly string[]; onRenew: () => void }
const HG = '<svg viewBox="0 0 14 18" aria-hidden="true"><path d="M2 1h10M2 17h10M3 1c0 5 4 6 4 8s-4 3-4 8M11 1c0 5-4 6-4 8s4 3 4 8" fill="none" stroke="#fbe6a0" stroke-width="1.6" stroke-linecap="round"/><path d="M4.5 4h5L7 7.5zM4.5 16h5L7 12.5z" fill="#e9bd55"/></svg>';
const fmt = (ms: number) => { const m = Math.max(0, Math.floor(ms / 6e4)), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mm = m % 60; return d > 0 ? `${d} วัน ${h} ชม.` : h > 0 ? `${h} ชม. ${mm} นาที` : `${mm} นาที`; };
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

let root: HTMLElement | null = null, chip: HTMLButtonElement, pop: HTMLElement, opt: VipBadgeOpts = { perks: [], onRenew: () => {} };
let state: { expiresAt: number | null; expBonus: number } = { expiresAt: null, expBonus: 20 };
const q = <T extends HTMLElement>(s: string) => root!.querySelector<T>(s)!;

function render(): void {
  if (!root) return;
  if (state.expiresAt == null) { if (!root.hidden) { root.hidden = true; lastSig = ""; window.dispatchEvent(new Event("hud-badges-change")); } return; }
  if (root.hidden) { root.hidden = false; lastSig = ""; }
  const left = state.expiresAt - Date.now();
  root.classList.toggle("is-soon", left > 0 && left < 864e5); root.classList.toggle("is-off", left <= 0);
  q(".vipb-body").innerHTML = left > 0
    ? `<span class="vipb-sep"></span><span class="vipb-perk">EXP <b>+${state.expBonus}%</b></span><span class="vipb-sep"></span><span class="vipb-time">${HG}${fmt(left)}</span>`
    : `<span class="vipb-sep"></span><span class="vipb-perk">หมดอายุ</span><span class="vipb-renew">ต่ออายุ</span>`;
  chip.setAttribute("aria-label", left > 0 ? `VIP เหลือ ${fmt(left)} กดดูสิทธิ์` : "VIP หมดอายุ กดเพื่อต่ออายุ");
  const d = new Date(state.expiresAt), tz = { timeZone: "Asia/Bangkok" } as const;
  q(".vipb-left").textContent = left > 0 ? "เหลือ " + fmt(left) : "";
  q(".vipb-exp").textContent = left > 0 ? `หมดอายุ ${d.toLocaleDateString("th-TH", { ...tz, day: "numeric", month: "short" })} เวลา ${d.toLocaleTimeString("th-TH", { ...tz, hour: "2-digit", minute: "2-digit" })} น.` : "หมดอายุแล้ว ต่ออายุเพื่อใช้สิทธิ์อีกครั้ง";
  q(".vipb-perks").innerHTML = opt.perks.map((p) => `<li>${esc(p)}</li>`).join("");
  place();
}
const toggle = (open: boolean) => { pop.hidden = !open; chip.setAttribute("aria-expanded", String(open)); };

/** วางใต้การ์ดตัวละคร (ชิดซ้ายเท่าการ์ด) · ไม่มีการ์ด = มุมซ้ายบน */
function place(): void {
  if (!root || root.hidden) return;
  const card = document.getElementById("hud-card") ?? document.getElementById("h2-card");
  const r = card && card.getClientRects().length ? card.getBoundingClientRect() : null;
  let top = r ? r.bottom - 4 : 8;   // ชิดใต้กรอบการ์ด (ผู้ใช้สั่ง 2026-10-30 "ขยับขึ้นไปอีกให้อยู่ใต้ hud profile")
  const chatBtn = document.getElementById("chat-coin");   // มือถือ: ปุ่มแชทอยู่ใต้การ์ด → ป้ายลงไปใต้ปุ่มแชท ไม่บังปุ่ม
  const cb = chatBtn && chatBtn.getClientRects().length ? chatBtn.getBoundingClientRect() : null;
  if (cb && cb.width > 0 && cb.top < top + root.offsetHeight && cb.bottom > top - 4) top = cb.bottom + 4;
  const sig = `${Math.round(r ? r.left : 8)},${Math.round(top)}`;
  if (sig !== lastSig) { lastSig = sig; root.style.left = `${Math.round(r ? r.left : 8)}px`; root.style.top = `${Math.round(top)}px`; window.dispatchEvent(new Event("hud-badges-change")); }   // ย้าย = กล่องเควสจัดที่ใหม่
}
let lastSig = "";
/** ขอบล่างของป้าย (px) · ซ่อนอยู่ = null — ป้ายกิจกรรม/บัตร EXP (expEvent) วางต่อใต้ป้ายนี้ */
export const vipBadgeBottom = (): number | null => (root && !root.hidden ? root.getBoundingClientRect().bottom : null);

export function mountVipBadge(o: VipBadgeOpts): void {
  if (root) { opt = o; render(); return; }
  opt = o;
  root = document.createElement("div"); root.className = "vipb under"; root.id = "vipBadge"; root.hidden = true;
  root.innerHTML = `<button class="vipb-chip" type="button" aria-expanded="false"><span class="vipb-spark"></span><span class="vipb-lbl">VIP</span><span class="vipb-body"></span></button>
<div class="vipb-pop" hidden><h2>สิทธิ์ VIP <small class="vipb-left"></small></h2><ul class="vipb-perks"></ul><p class="vipb-exp"></p><button class="vipb-go" type="button">ต่ออายุ VIP</button><button class="vipb-go vipb-all" type="button">ดูบัฟที่กำลังมีผลทั้งหมด</button></div>`;
  document.body.appendChild(root);
  chip = q<HTMLButtonElement>(".vipb-chip"); pop = q(".vipb-pop");
  chip.addEventListener("click", () => { if (root!.classList.contains("is-off")) { opt.onRenew(); return; } toggle(pop.hidden); });
  q(".vipb-go:not(.vipb-all)").addEventListener("click", () => { toggle(false); opt.onRenew(); });
  q(".vipb-all").addEventListener("click", () => { toggle(false); document.dispatchEvent(new Event("open-buffs")); });   // หน้ารวมบัฟ (statusHud)
  document.addEventListener("pointerdown", (e) => { if (!pop.hidden && !root!.contains(e.target as Node)) toggle(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") toggle(false); });
  setInterval(render, 30e3);
  setInterval(place, 1000);   // การ์ดเปลี่ยนขนาด/ตำแหน่ง (หมุนจอ ฯลฯ)
  addEventListener("resize", place);
  render();
}
/** expiresAt = เวลาหมดอายุตามนาฬิกาเครื่องนี้ (ชดเชยส่วนต่างกับ server แล้ว) · null = ไม่เคยซื้อ (ซ่อน) */
export function setVipBadge(s: { expiresAt: number | null; expBonus?: number }): void { state = { ...state, ...s, expBonus: s.expBonus ?? state.expBonus }; render(); }
