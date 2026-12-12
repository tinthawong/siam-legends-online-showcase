// ป้ายกิจกรรมคูณ (EXP x / ดรอป x + เวลานับถอยหลัง) อยู่กลางจอด้านบน (ไม่บังการ์ดโปรไฟล์ · ผู้ใช้สั่ง 2026-10-14) · แสดงเฉพาะตอนอยู่ในเกม (อยู่ใน #hud) · ดึงค่าจาก /api/config (server เป็นผู้ตัดสิน: shared/eventConfig.ts) ทุก 60 วิ
// ภาพเท่านั้น: ค่าคูณจริงคิดที่ server (MapRoom.gainExp / killMob / gearDrops) ไม่เกี่ยวกับตัวเลขที่ป้ายนี้แสดง
interface Boost { mult: number; until: number }
interface Cfg { expBoost?: Boost; dropBoost?: Boost; release?: string; now?: number }

import { CARD_EXP_PCT, EXP_TICKET_PCT } from "../../../shared/mallConfig";
import { PK_DROP_MULT, PK_EXP_MULT, isPkChannel } from "../../../shared/channelConfig";
import { getCurrentChannel } from "../channel";
import { vipBadgeBottom } from "./vipBadge";

/** บัตร x2 ดรอปส่วนตัว: เวลาที่เหลือจาก server (ms) → ป้ายดรอปแสดงนับถอยหลังของบัตร (ภาพเท่านั้น ค่าคูณจริงคิดที่ server) */
let personalDropUntil = 0;
export function setPersonalDropBoost(ms: number): void { personalDropUntil = ms > 0 ? Date.now() + ms : 0; document.dispatchEvent(new Event("personal-drop-change")); }
/** บัตรเพิ่ม EXP (+50% · เวลานับเฉพาะตอนออนไลน์) และบัตร VIP (EXP +20% · หมดอายุตามวันที่) → แถวนับถอยหลังของตัวเอง (ผู้ใช้สั่ง 2026-10-21) */
let personalExpUntil = 0, vipUntil = 0;
export function setPersonalExpBoost(ms: number): void { personalExpUntil = ms > 0 ? Date.now() + ms : 0; document.dispatchEvent(new Event("personal-drop-change")); }
export function setVipUntil(until: number): void { vipUntil = until > Date.now() ? until : 0; document.dispatchEvent(new Event("personal-drop-change")); }

/** นาฬิกา server − นาฬิกาเครื่อง (ms) จาก /api/config · ป้าย VIP ใช้ชดเชยเวลาหมดอายุ */
let serverSkew = 0;
export const getServerSkew = (): number => serverSkew;
/** กิจกรรมคูณทั้งเซิร์ฟล่าสุดจาก /api/config (เวลา server) · ใช้ในหน้าต่าง "บัฟที่กำลังมีผล" */
let evExp: Boost = { mult: 1, until: 0 }, evDrop: Boost = { mult: 1, until: 0 };
/** ภาพรวมโบนัสที่ป้ายนี้รู้ (แสดงผลเท่านั้น) · บัตร EXP/ดรอป = เวลาเครื่อง · VIP/กิจกรรม = เวลา server */
export function boostSnapshot(): { skew: number; expEvent: Boost; dropEvent: Boost; expTicketUntil: number; dropTicketUntil: number; vipUntil: number } {
  return { skew: serverSkew, expEvent: { ...evExp }, dropEvent: { ...evDrop }, expTicketUntil: personalExpUntil, dropTicketUntil: personalDropUntil, vipUntil };
}

export function startExpEvent(): void {
  const hud = document.getElementById("hud");
  if (!hud || document.getElementById("exp-event")) return;
  const box = document.createElement("div");
  box.id = "exp-event";
  box.hidden = true;
  box.setAttribute("role", "status");
  box.style.pointerEvents = "auto"; box.style.cursor = "pointer"; box.title = "กดดูบัฟที่กำลังมีผลทั้งหมด";
  box.addEventListener("click", () => document.dispatchEvent(new Event("open-buffs")));   // หน้ารวมบัฟ (statusHud)
  for (const ev of ["pointerdown", "mousedown", "touchstart"] as const) box.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });   // กดป้าย = ไม่เดิน/ไม่เลือกเป้า
  hud.appendChild(box);
  const rows: { el: HTMLElement; mul: HTMLElement; time: HTMLElement; b: Boost }[] = [];
  const mk = (kind: "exp" | "drop") => {
    const el = document.createElement("div"); el.className = `ee-row ee-${kind}`; el.hidden = true;
    el.innerHTML = kind === "exp"
      ? `<img src="ui/event/exp-logo-120.png" srcset="ui/event/exp-logo-120.png 1x, ui/event/exp-logo-240.png 2x" alt="EXP" draggable="false"><span class="ee-mul"></span><span class="ee-time"></span>`
      : `<span class="ee-tag">ดรอป</span><span class="ee-mul"></span><span class="ee-time"></span>`;
    box.appendChild(el);
    return { el, mul: el.querySelector<HTMLElement>(".ee-mul")!, time: el.querySelector<HTMLElement>(".ee-time")!, b: { mult: 1, until: 0 } };
  };
  const exp = mk("exp"), drop = mk("drop");
  rows.push(exp, drop);
  // แถวบัตรส่วนตัว (บัตรเพิ่ม EXP / VIP): ป้าย + % + เวลาที่เหลือ
  const mkCard = (tag: string, pct: number) => {
    const el = document.createElement("div"); el.className = "ee-row ee-card"; el.hidden = true;
    el.innerHTML = `<span class="ee-tag"></span><span class="ee-mul"></span><span class="ee-time"></span>`;
    el.querySelector<HTMLElement>(".ee-tag")!.textContent = tag; el.querySelector<HTMLElement>(".ee-mul")!.textContent = `EXP +${pct}%`;
    box.appendChild(el);
    return { el, time: el.querySelector<HTMLElement>(".ee-time")! };
  };
  const ticket = mkCard("บัตร EXP", EXP_TICKET_PCT), vip = mkCard("VIP", CARD_EXP_PCT);
  const pk = mkCard("⚔ ช่อง PK", 0);   // ช่อง PK: EXP/ดรอป x2 (ผู้ใช้แจ้ง 2026-10-21 "pk ไม่เห็นมี x2") · ค่าจริงคิดที่ server
  pk.el.querySelector<HTMLElement>(".ee-mul")!.textContent = `EXP x${PK_EXP_MULT} · ดรอป x${PK_DROP_MULT}`;
  let skew = 0, firstRelease = "", warned = false;
  /** ไฟล์เกมฝั่งเครื่อง (index-<hash>.js) บนเซิร์ฟเวอร์ต่างจากที่หน้านี้โหลดไว้ไหม · อ่านไม่ได้ = ถือว่าเปลี่ยน (เตือนแบบเดิม) */
  const clientChanged = async (): Promise<boolean> => {
    const mine = Array.from(document.querySelectorAll<HTMLScriptElement>("script[src]")).map((s) => /assets\/index-[\w-]+\.js/.exec(s.src)?.[0]).find(Boolean);
    if (!mine) return true;
    try { const html = await (await fetch("/index.html", { cache: "no-store" })).text(); const now = /assets\/index-[\w-]+\.js/.exec(html)?.[0]; return !now || now !== mine; } catch { return true; }
  };
  /** เซิร์ฟเวอร์ออกเวอร์ชันใหม่ระหว่างที่หน้านี้เปิดค้าง → เตือนให้รีเฟรช (หน้าเก่าไม่รู้จักแมพ/ฟีเจอร์ใหม่ เช่นเดินเข้าแมพใหม่ไม่ได้) */
  const warnStale = () => {
    if (warned) return; warned = true;
    const b = document.createElement("button"); b.type = "button"; b.id = "stale-bar";
    b.textContent = "มีเวอร์ชันใหม่ของเกม แตะเพื่อรีเฟรช (จะได้เข้าแมพ/ฟีเจอร์ใหม่ได้)";
    b.style.cssText = "position:fixed;left:50%;top:6px;transform:translateX(-50%);z-index:9999;padding:8px 16px;border-radius:999px;border:2px solid #f4dc9a;background:linear-gradient(#a8212b,#650c14);color:#ffe9a8;font:700 14px Sarabun,sans-serif;cursor:pointer;box-shadow:0 4px 14px #000a";
    b.onclick = () => location.reload();
    document.body.appendChild(b);
  };
  const fmt = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)), d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), r = s % 60, p = (n: number) => String(n).padStart(2, "0"); return d > 0 ? `${d} วัน ${h} ชม.` : h > 0 ? `${h}:${p(m)}:${p(r)}` : `${p(m)}:${p(r)}`; };   // เกิน 1 วัน (บัตร VIP) = วัน + ชม.
  /** ใต้การ์ดตัวละคร (ผู้ใช้สั่ง 2026-10-30 "ย้ายมาใต้ชื่อนี้") · ไม่มีการ์ด/การ์ดซ่อน = กลางจอด้านบนตามเดิม (CSS #exp-event) */
  const place = () => {
    const card = document.getElementById("hud-card") ?? document.getElementById("h2-card");
    const r = card && card.getClientRects().length ? card.getBoundingClientRect() : null;
    if (r && r.width > 0) {
      box.classList.add("ee-under");
      let top = Math.max(r.bottom, vipBadgeBottom() ?? 0) + 2;
      const cb = document.getElementById("chat-coin")?.getBoundingClientRect();   // มือถือ: ไม่บังปุ่มแชทใต้การ์ด
      if (cb && cb.width > 0 && cb.top < top + box.offsetHeight && cb.bottom > top - 4 && cb.left < innerWidth / 2) top = Math.max(top, cb.bottom + 4);
      const t = `${Math.round(top)}px`; if (box.style.top !== t) { box.style.top = t; window.dispatchEvent(new Event("hud-badges-change")); }   // ต่อใต้ป้าย VIP ถ้ามี box.style.maxWidth = `${Math.round(Math.max(r.width + 24, 230))}px`;
      const half = box.offsetWidth / 2;   // กึ่งกลางใต้การ์ด แต่ไม่ล้นขอบจอ (การ์ดมือถือแคบ)
      box.style.left = `${Math.round(Math.min(innerWidth - 4 - half, Math.max(4 + half, r.left + r.width / 2)))}px`;
    } else { box.classList.remove("ee-under"); box.style.left = ""; box.style.top = ""; box.style.maxWidth = ""; }
  };
  const paint = () => {
    const now = Date.now() + skew;
    let any = false;
    for (const r of rows) {
      let left = r.b.until - now, mult = r.b.mult;
      if (r === drop) { const pl = personalDropUntil - Date.now(); if (pl > 0) { left = pl; mult = Math.max(mult, 2); } }   // บัตร x2 ดรอปส่วนตัวทำงานอยู่ = แสดงเวลาของบัตร
      const on = mult > 1 && left > 0;
      r.el.hidden = !on;
      if (on) { any = true; r.mul.textContent = `x${mult}`; r.time.textContent = left > 365 * 86_400_000 ? "" : fmt(left); }   // กิจกรรมไม่มีกำหนดหมด (until ไกลเกิน 1 ปี) = ไม่แสดงเวลานับถอยหลัง
    }
    vip.el.hidden = true;   // VIP ย้ายไปป้ายใหม่ใต้การ์ด (ui/vipBadge.ts · แพ็กผู้ใช้ 2026-10-30)
    for (const [c, until] of [[ticket, personalExpUntil]] as const) {
      const left = until - Date.now(), on = left > 0;
      c.el.hidden = !on;
      if (on) { any = true; c.time.textContent = fmt(left); }
    }
    const inPk = isPkChannel(getCurrentChannel());
    pk.el.hidden = !inPk; if (inPk) { any = true; pk.time.textContent = ""; }
    if (box.hidden !== !any) { box.hidden = !any; window.dispatchEvent(new Event("hud-badges-change")); }   // โผล่/หาย = กล่องเควสจัดที่ใหม่
    if (any) place();
  };
  const load = async () => {
    try {
      const c: Cfg = await fetch(`/api/config?_=${Date.now()}`, { cache: "no-store" }).then((r) => r.json());
      exp.b = { mult: c.expBoost?.mult ?? 1, until: c.expBoost?.until ?? 0 };
      drop.b = { mult: c.dropBoost?.mult ?? 1, until: c.dropBoost?.until ?? 0 };
      evExp = { ...exp.b }; evDrop = { ...drop.b };
      if (c.release) { if (!firstRelease) firstRelease = c.release; else if (c.release !== firstRelease) { firstRelease = c.release; void clientChanged().then((ch) => { if (ch) warnStale(); }); } }   // เตือนเฉพาะเมื่อไฟล์เกมฝั่งเครื่องเปลี่ยนจริง (อัปเดตแค่เซิร์ฟเวอร์ = ไม่เตือน · ผู้ใช้สั่ง 2026-10-19)
      skew = typeof c.now === "number" ? c.now - Date.now() : 0; serverSkew = skew; document.dispatchEvent(new Event("server-skew"));   // นาฬิกา server กับเครื่องเราต่างกันเท่าไหร่
    } catch { /* ไม่มีเน็ต = ใช้ค่าเดิม */ }
    paint();
  };
  void load();
  document.addEventListener("personal-drop-change", paint);
  setInterval(paint, 1000);
  setInterval(() => void load(), 60_000);
  addEventListener("resize", paint);
}
