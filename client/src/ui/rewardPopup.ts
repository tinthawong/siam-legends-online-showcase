// ป๊อปอัพรับรางวัลเควส (claim:"popup") กลางจอ: ขึ้นเองเมื่อครบเป้า กด "รับรางวัล" ที่ไหนก็ได้ (ส่ง claimQuest) — server ตัดสินทุกอย่าง
// ภาพ+พิกัดสัดส่วนจาก client/public/ui/quest/quest-reward-layout.json · ตัดสินว่าพร้อมรับด้วย canClaim ใน shared/quests.ts (ห้ามเขียนเงื่อนไขซ้ำ)
import LAYOUT from "../../public/ui/quest/quest-reward-layout.json";
import { ITEMS } from "../../../shared/items";
import { QUESTS, autoAcceptAfter, canClaim, type QuestDef, type QuestLog } from "../../../shared/quests";
import type { ServerMsg } from "../../../shared/protocol";

type R = { x: number; y: number; w: number; h: number };
const IMG = "/ui/quest/";
const CAP = (LAYOUT.placement as { maxWidthPx?: number }).maxWidthPx ?? 480;
const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", parent?: HTMLElement) => {
  const e = document.createElement(tag); if (cls) e.className = cls; parent?.appendChild(e); return e;
};
const place = (e: HTMLElement, r: R) => { e.style.left = `${r.x * 100}%`; e.style.top = `${r.y * 100}%`; e.style.width = `${r.w * 100}%`; e.style.height = `${r.h * 100}%`; };
const fmt = (n: number) => n.toLocaleString("th-TH");

export interface RewardDeps {
  log(): QuestLog;
  inv(item: string): number;
  level(): number;
  /** ส่ง claimQuest { id } ไป server */
  claim(id: string): void;
  /** กำลังถูกโจมตี หรือ HP < 40% → ใช้แถบเล็กด้านบนแทนป๊อปอัพเต็ม */
  inCombat(): boolean;
  /** เลเวลอัปกำลังแสดง (ขึ้นก่อนเสมอ) */
  levelUpShowing(): boolean;
  /** ระบบเควสเด้งเอง (การ์ด qa) ดูแลเควสนี้อยู่แล้ว → ป๊อปอัพนี้ไม่เข้าคิว/ไม่เปิด (กันการ์ดซ้อนสองใบของเควสเดียวกัน) */
  skip?(id: string): boolean;
  /** รับสำเร็จ: next = เควสถัดไปที่ถูกรับให้อัตโนมัติ (ใช้ชี้ลูกศร/ตัวติดตาม) */
  onClaimed(next: string[]): void;
}

export function createRewardPopup(deps: RewardDeps) {
  const rg = LAYOUT.regions;
  const back = el("div"); back.id = "qreward"; back.hidden = true;
  const card = el("div", "qr-card", back);
  const bg = el("img", "qr-bg", card); bg.alt = ""; bg.draggable = false;
  bg.src = IMG + (window.devicePixelRatio >= 1.5 ? "quest-reward@2x.webp" : "quest-reward.webp");
  // แผ่นปิดช่องที่ไม่ใช้ (ภาพการ์ดวาดช่องไว้ครบ): สีเก็บตัวอย่างจากภาพจริง
  const maskPills = [0, 1].map(() => el("div", "qr-mask", card)), maskSlots = [0, 1, 2].map(() => el("div", "qr-mask", card));
  const ribbon = el("div", "qr-ribbon", card), text = el("div", "qr-text", card);
  const expPill = el("div", "qr-pill", card), moneyPill = el("div", "qr-pill", card);
  const slots = [0, 1, 2].map(() => el("div", "qr-slot", card));
  const nextBox = el("div", "qr-next", card);
  const nextA = el("span", "qr-next-a", nextBox), nextB = el("span", "qr-next-b", nextBox);
  const msg = el("div", "qr-msg", card); msg.hidden = true;
  const btn = el("button", "qr-btn", card); btn.type = "button"; btn.textContent = "รับรางวัล";
  const grow = (r: R, d: number): R => ({ x: r.x - d, y: r.y - d, w: r.w + 2 * d, h: r.h + 2 * d });
  place(ribbon, rg.ribbon); place(text, rg.text); place(expPill, rg.expPill); place(moneyPill, rg.moneyPill); place(nextBox, rg.nextQuest); place(btn, rg.btnPrimary);
  place(msg, { x: rg.text.x, y: rg.text.y + rg.text.h * 0.55, w: rg.text.w, h: rg.text.h * 0.45 });
  place(maskPills[0], grow(rg.expPill, 0.004)); place(maskPills[1], grow(rg.moneyPill, 0.004));
  rg.itemSlots.forEach((r, i) => { place(slots[i], r); place(maskSlots[i], grow(r, 0.004)); });

  const strip = el("button", "qstrip"); strip.type = "button"; strip.id = "qstrip"; strip.hidden = true;
  strip.textContent = "เควสสำเร็จ · แตะเพื่อรับรางวัล";
  document.body.append(back, strip);

  let queue: string[] = [], current: string | null = null, pending = false, timer = 0;
  /** การ์ดแบบกำหนดเอง (รับชุดมือใหม่จากชาวบ้าน): กดรับแล้วเรียก claim นี้แทน claimQuest · ผลสำเร็จมาทาง customDone() */
  let custom: { claim(): void; reward: { exp: number; money: number; items: { item: string; count: number }[] } } | null = null;
  const seen = new Set<string>();   // ที่เด้งอัตโนมัติไปแล้วในรอบเล่นนี้ (ปิดดูภายหลังแล้วไม่เด้งซ้ำ ยังกดจากลิ้นชักได้)

  // skip = เควสที่ระบบเด้งเองดูแล: ไม่ถือว่ารับได้ในป๊อปอัพนี้ → ทั้ง refresh() (เข้าคิว) pump() และ open() ข้ามไปหมด
  const claimable = (id: string) => { const q = QUESTS[id]; return !!q && !deps.skip?.(id) && canClaim(q, deps.log(), deps.inv); };

  const layout = () => {
    const W = window.innerWidth, H = window.innerHeight, P = LAYOUT.placement;
    const h = Math.min(P.maxHeightFracOfScreen * H, P.maxWidthFracOfScreen * W / LAYOUT.aspect, CAP / LAYOUT.aspect), w = h * LAYOUT.aspect;
    card.style.width = `${w}px`; card.style.height = `${h}px`;
    // ปุ่ม: พื้นที่กด >= 44px ขยายขึ้น/ลงเท่ากัน (ช่องว่างเหนือปุ่มพอ ไม่ซ้อนแถวรางวัล)
    const bh = rg.btnPrimary.h * h, pad = Math.max(0, 44 - bh) / 2;
    btn.style.setProperty("--pad", `${pad}px`);
    return { w, h };
  };

  const sampleMasks = () => {
    try {
      const c = document.createElement("canvas"); c.width = bg.naturalWidth; c.height = bg.naturalHeight;
      const g = c.getContext("2d"); if (!g) return;
      g.drawImage(bg, 0, 0);
      const at = (fx: number, fy: number) => { const d = g.getImageData(Math.round(fx * c.width), Math.round(fy * c.height), 1, 1).data; return `rgb(${d[0]},${d[1]},${d[2]})`; };
      const sl = rg.itemSlots, pe = rg.expPill, pm = rg.moneyPill;
      const pillC = at((pe.x + pe.w + pm.x) / 2, pe.y + pe.h / 2), slotC = at((sl[0].x + sl[0].w + sl[1].x) / 2, sl[0].y + sl[0].h / 2);
      maskPills.forEach((m) => { m.style.background = pillC; }); maskSlots.forEach((m) => { m.style.background = slotC; });
    } catch { /* ใช้สีเริ่มต้นใน CSS */ }
  };
  bg.onload = sampleMasks;

  const close = (fade = false) => {
    const done = () => { back.hidden = true; back.classList.remove("out"); };
    current = null; pending = false; custom = null; clearTimeout(timer);
    if (fade) { back.classList.add("out"); setTimeout(done, 200); } else done();   // จางออก 200ms (reduced-motion ก็จางอย่างเดียว)
  };

  /** เปิดการ์ดของเควส id (ต้องพร้อมรับ) */
  const open = (id: string) => {
    if (!claimable(id)) return;
    const q = QUESTS[id] as QuestDef;
    custom = null;
    show(id, `เควสสำเร็จ · ${q.name}`, q.text.done, q.reward, true);
  };
  /** วาดการ์ด (ใช้ร่วมกันทั้งเควส claim:"popup" และการ์ดแบบกำหนดเอง) · tickOn = ติ๊กถูกเขียวหน้าริบบิ้น */
  const show = (id: string, title: string, body: string, r: { exp: number; money: number; items: { item: string; count: number }[] }, tickOn: boolean) => {
    current = id; pending = false; msg.hidden = true; btn.disabled = false;
    // ติ๊กถูกเขียวนำหน้าริบบิ้น (เควสเสร็จพร้อมรับรางวัล) + ข้อความตัดด้วย … ถ้ายาว
    const tick = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    tick.setAttribute("viewBox", "0 0 24 24"); tick.setAttribute("width", "14"); tick.setAttribute("height", "14"); tick.setAttribute("aria-hidden", "true"); tick.classList.add("qr-tick");
    tick.innerHTML = '<circle cx="12" cy="12" r="11" fill="#2f6b32" stroke="#9fdc92" stroke-width="1.6"/><path d="M6.5 12.5l3.6 3.6 7.4-8" fill="none" stroke="#d8ffd0" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>';
    const rt = document.createElement("span"); rt.className = "qr-ribbon-t"; rt.textContent = title;
    if (tickOn) ribbon.replaceChildren(tick, rt); else ribbon.replaceChildren(rt);
    text.textContent = body;
    const pill = (p: HTMLElement, icon: string, v: number, mask: HTMLElement) => {
      p.replaceChildren(); mask.hidden = !!v;
      if (!v) return;
      const im = el("img", "", p); im.alt = ""; im.draggable = false;
      if (icon === "exp") { im.width = 39; im.height = 14; im.src = "/ui/exp-label/exp-label-14.png"; }   // ป้าย EXP เขียว (เหมือนตัวเลขที่เด้งบนจอ)
      else { im.width = 16; im.height = 16; im.src = `${IMG}icons/${icon}-16.png`; }
      el("span", "", p).textContent = fmt(v);
    };
    pill(expPill, "exp", r.exp, maskPills[0]); pill(moneyPill, "money", r.money, maskPills[1]);
    back.hidden = false; back.classList.remove("out");
    const { w } = layout();
    slots.forEach((s, i) => {
      s.replaceChildren(); const it = r.items[i]; s.hidden = !it; maskSlots[i].hidden = !!it;
      if (!it) return;
      if (i === 2 && r.items.length > 3) { s.textContent = `+${r.items.length - 2}`; return; }
      const def = ITEMS[it.item];
      const px = rg.itemSlots[i].w * w >= 36 ? 32 : 16;
      if (def?.icon) {
        const im = el("img", "", s); im.alt = def.name; im.draggable = false; im.width = px; im.height = px;
        im.src = `/sprites/items/${def.pixel ? `${def.icon}-32` : `${def.icon}-${px === 32 ? 64 : 16}`}.png`;
        if (def.pixel) im.style.imageRendering = "pixelated";
      } else s.textContent = def?.name ?? "";
      if (it.count > 1) el("span", "qr-n", s).textContent = `×${it.count}`;
    });
    // เควสต่อไป: เฉพาะที่ autoAccept (คำนวณจากสถานะถ้าส่งเควสนี้แล้ว)
    const log = deps.log();
    const after: QuestLog = { active: Object.fromEntries(Object.entries(log.active).filter(([k]) => k !== id)), done: [...log.done, id] };
    const nxt = tickOn ? autoAcceptAfter(id, deps.level(), after) : [];   // ไม่ใช่เควส = ไม่มีเควสต่อไป
    nextBox.hidden = !nxt.length;
    if (nxt.length) { nextA.textContent = "เควสต่อไป"; nextB.textContent = nxt[0].name; }
    strip.hidden = true;
  };

  const startClaim = () => {
    if (!current || pending) return;
    pending = true; btn.disabled = true; msg.hidden = true;
    if (custom) custom.claim(); else deps.claim(current);
    clearTimeout(timer);
    timer = window.setTimeout(() => {   // ไม่มีผลตอบกลับ = ถูกปฏิเสธ: แสดงข้อความสั้น ไม่ปิดการ์ด
      if (!pending) return;
      pending = false; btn.disabled = false; msg.textContent = "รับรางวัลไม่ได้ในตอนนี้ ลองอีกครั้ง"; msg.hidden = false;
    }, 2500);
  };
  btn.onclick = startClaim;
  card.addEventListener("pointerdown", (e) => e.stopPropagation());
  back.addEventListener("pointerdown", () => {   // แตะนอกการ์ด = ปิดดูภายหลัง (ไม่ใช่รับ ไม่เสียรางวัล)
    if (pending) return;
    queue = queue.filter((x) => x !== current); close();
  });
  window.addEventListener("resize", () => { if (!back.hidden) layout(); });
  layout();

  /** รับสำเร็จ (quest_reward จาก server): ตัวเลขลอย + ไอเท็มบินเข้ากระเป๋า แล้วการ์ดจางหาย 200ms */
  const success = (m: Extract<ServerMsg, { t: "quest_reward" }>) => {
    clearTimeout(timer); msg.hidden = true;
    queue = queue.filter((x) => x !== m.id);
    const fly = !reduced();
    if (fly) {
      const floatUp = (src: HTMLElement, label: string) => {
        const r = src.getBoundingClientRect(); if (!r.width) return;
        const f = el("div", "qr-float"); f.textContent = label; f.style.left = `${r.left + r.width / 2}px`; f.style.top = `${r.top}px`; document.body.appendChild(f);
        f.animate([{ transform: "translate(-50%, 0)", opacity: 1 }, { transform: "translate(-50%, -34px)", opacity: 0 }], { duration: 700, easing: "ease-out" }).onfinish = () => f.remove();
      };
      if (m.exp) floatUp(expPill, `+${fmt(m.exp)} EXP`);
      if (m.money) floatUp(moneyPill, `+${fmt(m.money)}`);
      const bag = document.querySelector<HTMLElement>('#menu button[data-panel="bag"]')?.getBoundingClientRect();
      for (const s of slots) {
        const im = s.querySelector("img"); if (!im || s.hidden || !bag) continue;
        const r = im.getBoundingClientRect(), c = im.cloneNode() as HTMLImageElement;
        Object.assign(c.style, { position: "fixed", left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, zIndex: "9", pointerEvents: "none", imageRendering: im.style.imageRendering });
        document.body.appendChild(c);
        c.animate([{ transform: "translate(0,0) scale(1)", opacity: 1 }, { transform: `translate(${bag.left + bag.width / 2 - r.left - r.width / 2}px, ${bag.top + bag.height / 2 - r.top - r.height / 2}px) scale(0.4)`, opacity: 0.2 }],
          { duration: 520, easing: "ease-in" }).onfinish = () => c.remove();
      }
    }
    setTimeout(() => close(true), fly ? 640 : 0);
    deps.onClaimed(m.next ?? []);
  };

  /** แถบเล็กด้านบน (กำลังสู้) / ป๊อปอัพเต็ม: ทีละใบ เลเวลอัปขึ้นก่อน */
  const pump = () => {
    queue = queue.filter((id) => claimable(id));
    if (current && !custom && !claimable(current) && !pending) close();   // การ์ดแบบกำหนดเองไม่ผูกกับ canClaim
    if (current || !queue.length) { strip.hidden = true; return; }
    if (deps.levelUpShowing()) { strip.hidden = true; return; }
    if (deps.inCombat()) { strip.hidden = false; return; }
    strip.hidden = true;
    open(queue[0]);
  };
  strip.onclick = () => { strip.hidden = true; if (queue[0]) open(queue[0]); };
  window.setInterval(pump, 300);

  return {
    /** เควส/กระเป๋าเปลี่ยน: เควสที่เพิ่งพร้อมรับเข้าคิว (ตอนเข้าเกมใหม่ก็นับ) */
    refresh() {
      const log = deps.log();
      for (const k of Object.keys(log.active)) if (!seen.has(k) && claimable(k)) { seen.add(k); queue.push(k); }
      pump();
    },
    isReady: (id: string) => claimable(id),
    open: (id: string) => { open(id); },
    onReward(m: Extract<ServerMsg, { t: "quest_reward" }>) { if (current === m.id && pending && !custom) success(m); },
    /** เปิดการ์ดใบเดียวกันด้วยรางวัลที่กำหนดเอง (id = เควสที่ใช้คำนวณ "เควสต่อไป" · ไม่ใช่เควส = ไม่มีติ๊ก) */
    openCustom(id: string, o: { title: string; text: string; quest: boolean; reward: { exp: number; money: number; items: { item: string; count: number }[] }; claim(): void }) {
      if (pending) return;
      strip.hidden = true;
      custom = { claim: o.claim, reward: o.reward };
      show(id, o.title, o.text, o.reward, o.quest);
    },
    /** server ยืนยันว่าได้ของแล้ว (การ์ดแบบกำหนดเอง): เล่นแอนิเมชันรับรางวัลเหมือนเควส */
    customDone(next: string[] = []) {
      if (!custom || !current) return;
      const r = custom.reward;
      success({ t: "quest_reward", id: current, exp: r.exp, money: r.money, items: r.items, next });
    },
    isOpen: () => !back.hidden,
  };
}
