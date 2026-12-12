// ป้ายชื่อบนฉาก (ชื่อมอน/ผู้เล่น + เลเวล + ลูกแก้วธาตุ, ชื่อ NPC, ชื่อปลายทางทางออก) เป็น DOM overlay — เบราว์เซอร์วาดตัวหนังสือที่ความละเอียดจอจริงเสมอ
// จึงคมที่ทุก devicePixelRatio / ซูม (ในแคนวาส Phaser ตัวหนังสือเบลอ/แตก เพราะเฟรมบัฟเฟอร์เป็นขนาด CSS แล้วถูกขยายพิกเซล)
// • ชั้น #world-labels อยู่หลัง #game ใน DOM (เหนือฉาก ใต้ UI/หน้าต่าง/ป๊อปอัปทั้งหมด) pointer-events: none
// • พูล element (ใช้ซ้ำ ไม่สร้าง/ลบ DOM ทุกครั้ง) · เขียนตำแหน่งด้วย translate3d เป็นชุดเดียวต่อเฟรม (อ่านขนาดแคนวาสครั้งเดียวก่อนเขียน) · อัปเดตเฉพาะป้ายที่อยู่ในจอ
// • เพดานป้ายพร้อมกัน MAX_VISIBLE (เกินให้ซ่อนไกลสุดก่อน) · ขนาด/ขอบ/สี อยู่ที่ fonts/typography.css (.t-world) + CSS ด้านล่าง
import { nameplateByKind } from "../../../shared/mallConfig";
import { asElement, gemIconUrls } from "./slotTheme";
import { isGmName } from "../../../shared/gm";
import { titleOf } from "../../../shared/achievements";
import { strokeShadow, titlePlateHtml } from "./titlePlate";
import { RIVER_NAMEBAR_W } from "../../../shared/riverTitles";
import { layoutLabels, type LabelBox } from "./labelLayout";

export const WL = {
  MAX_VISIBLE: 60,
  /** ระยะห่างใต้เท้า (พิกเซลโลก × ซูม) ของป้ายชื่อตัวละคร */
  GAP_WORLD: 5,
  /** ขอบจอที่ยังอัปเดตต่อ (CSS px) */
  MARGIN: 120,
  color: { player: "#ffffff", mob: "#ffe0ec", npc: "#ffe39a", exit: "#ffe39a", pet: "#ffd9a8" },
};

export type LabelKind = "player" | "mob" | "npc" | "exit" | "pet";
export interface WorldLabel {
  el: HTMLDivElement;
  /** ตำแหน่งในโลก (เท้า) */
  x: number; y: number;
  /** ซ่อน/แสดง (ตรรกะเกม) และความโปร่ง 0–1 */
  visible: boolean; alpha: number;
  /** exit = กึ่งกลางที่จุด (ไม่ใช่ใต้เท้า) */
  center: boolean;
  dead: boolean;
  shown: boolean; lastAlpha: number;
  sx: number; sy: number;
  kind: LabelKind;
  /** ป้ายตัวเอง (ห้ามเลื่อน · ไม่โดนซ่อนชื่อผู้เล่นอื่น/ฉายา) */
  self: boolean;
  /** เป้าหมายที่เล็งอยู่ (ห้ามเลื่อน · ไม่โดนซ่อนชื่อ) — GameScene ตั้งทุกเฟรม */
  pin: boolean;
  /** เพื่อนร่วมปาร์ตี้ (ไม่โดนซ่อนชื่อผู้เล่นอื่น) */
  party: boolean;
  /** ขนาดที่วัดไว้ (CSS px · ฉายาเหนือกล่องนับรวม) · mDirty = เนื้อหาเปลี่ยน ต้องวัดใหม่ */
  mw: number; mh: number; mDirty: boolean;
  /** ระยะเลื่อนลงกันทับ: oy = ที่วาดอยู่ (ไหลเข้าหา ty ทีละนิด) */
  oy: number; ty: number;
}

// ---------- ตั้งค่า ซ่อนชื่อ/ฉายาผู้เล่นอื่น (ui/liteMode.ts เก็บค่า · อ่านครั้งเดียวต่อการเปลี่ยน ไม่อ่าน localStorage ทุกเฟรม) ----------
let hideNames = false, sizeEpoch = 0;
const readPrefs = () => { try { hideNames = localStorage.getItem("hideOtherNames") === "1"; document.body?.classList.toggle("hide-other-titles", localStorage.getItem("hideOtherTitles") === "1"); } catch { /* ไม่มี storage */ } sizeEpoch++; };
if (typeof window !== "undefined") {
  readPrefs();
  window.addEventListener("gfx-pref-change", readPrefs);   // ฉายาซ่อน/แสดง = ขนาดป้ายเปลี่ยน → วัดใหม่ทั้งหมด
  window.addEventListener("resize", () => { sizeEpoch++; });
  try { void document.fonts?.ready.then(() => { sizeEpoch++; }); } catch { /* ไม่มี FontFaceSet */ }
}
/** ขนาดตัวหนังสือป้ายเปลี่ยน (ตั้งค่าขนาดชื่อ/ฟอนต์โหลดเสร็จ): ให้วัดขนาดป้ายใหม่ */
export function invalidateLabelSizes() { sizeEpoch++; }
// ---------- รายชื่อเพื่อนร่วมปาร์ตี้ (chat.ts ตั้งตอนได้ party_state · GameScene ใช้ตัดสินว่าไม่ซ่อนชื่อ) ----------
export const partyNames = new Set<string>();
export function setPartyNames(names: readonly string[]) {
  partyNames.clear(); for (const n of names) partyNames.add(n);
  if (typeof window !== "undefined") window.dispatchEvent(new Event("party-names-change"));
}
/** รอบคำนวณจัดป้าย (ms) · ระหว่างรอบป้ายไหลเข้าหาตำแหน่งเป้าหมาย */
const LAYOUT_MS = 150, MEASURE_MS = 3000;

const CSS = `
#world-labels { position: fixed; inset: 0; z-index: 0; pointer-events: none; overflow: hidden; }
.wl { position: absolute; left: 0; top: 0; white-space: nowrap; pointer-events: none; will-change: transform; display: flex; align-items: center; gap: 0.25em;
  padding: 4px 2px; font-family: var(--font-ui); font-weight: var(--fw-strong, 700); font-size: var(--fs-label-world, 16px);   /* ค่าจริงอยู่ fonts/typography.css (--fs-label-world) */ line-height: var(--lh-th, 1.45);
  text-shadow: 1.5px 0 var(--ol-world, #1b0f08), -1.5px 0 var(--ol-world, #1b0f08), 0 1.5px var(--ol-world, #1b0f08), 0 -1.5px var(--ol-world, #1b0f08), 0 1.5px 3px rgba(0, 0, 0, 0.55); }
.wl.off { visibility: hidden; }
.wl.k-pet { font-size: calc(var(--fs-label-world, 16px) * 0.75); }
/* ผู้เล่นปรับขนาดชื่อเองได้ใน ตั้งค่า (--nm-mob / --nm-self = ตัวคูณ ค่าเริ่มต้น 1) */
.wl.k-mob { font-size: calc(var(--fs-label-world, 16px) * var(--nm-mob, 1)); }
.wl.k-self { font-size: calc(var(--fs-label-world, 16px) * var(--nm-self, 1)); }
body.no-mob-names .wl.k-mob:not(.k-ally) { visibility: hidden; }   /* ตั้งค่า "ซ่อนชื่อมอน" (แถบเลือดมอนวาดใน Phaser ยังอยู่) */
.wl.k-ally { color: #d7b8ff !important; }
.wl .sm-t { margin-left: 4px; color: #ffd36b; }   /* ผีที่เรียก: วินาทีที่เหลือก่อนหาย (ผู้ใช้สั่ง 2026-10-29) */   /* ผีที่หมอผีเรียก: ชื่อสีม่วงอ่อน (ต่างจากมอน) */
.wl.k-player:not(.k-self) { font-size: calc(var(--fs-label-world, 16px) * var(--nm-other, 1)); }
/* มือถือ (Android): ชื่อ+เลเวลมอนเล็กมาก (ผู้ทดสอบบอกบังจอ) · NPC เล็กลงเล็กน้อย · วงวาร์ป/ผู้เล่น/ทางออกคงเดิม */
@media (pointer: coarse) { .wl.k-mob { font-size: calc(var(--fs-label-world, 16px) * 0.55 * var(--nm-mob, 1)); padding: 1px 2px; text-shadow: 1px 0 var(--ol-world, #1b0f08), -1px 0 var(--ol-world, #1b0f08), 0 1px var(--ol-world, #1b0f08), 0 -1px var(--ol-world, #1b0f08); } .wl.k-npc { font-size: calc(var(--fs-label-world, 16px) * 0.85); } }
/* กรอบชื่อ (ร้านทอง · ผู้ใช้สั่ง 2026-10-20): ภาพซ้าย/ขวา 34 px + ภาพกลาง 1 px ยืดตามชื่อ · ภาพออกแบบสำหรับตัวหนังสือ 11 px → ขนาดเป็น em (÷11)
   ภาพกลางวาดเฉพาะพื้นที่ตัวหนังสือ (content-box) ภาพซ้าย/ขวาอยู่ในช่อง padding · ปิดเงาตัวหนังสือหนา ๆ ให้เข้ากับกรอบ */
.wl.wl-np { min-width: calc(var(--np-wl, var(--np-w)) + var(--np-wr, var(--np-w)) + 6px); justify-content: center; padding: var(--np-pt, 0px) calc(var(--np-wr, var(--np-w)) * var(--np-pr, 0.62)) var(--np-pb, 0px) calc(var(--np-wl, var(--np-w)) * var(--np-pr, 0.62)); min-height: var(--np-h); height: var(--np-h); box-sizing: border-box; image-rendering: pixelated;
  background: var(--np-l) left center / auto 100% no-repeat border-box, var(--np-r) right center / auto 100% no-repeat border-box, var(--np-m) calc(var(--np-wl, var(--np-w)) - 1px) center / calc(100% - var(--np-wl, var(--np-w)) - var(--np-wr, var(--np-w)) + 2px) 100% no-repeat border-box;   /* แถบกลางเต็มสูงระหว่างหัว/ท้าย ไม่ขึ้นกับ padding ที่ดันตัวหนังสือ (ผู้ใช้แจ้งเพี้ยน 2026-10-20) */
  font-size: calc(var(--fs-label-world, 16px) * 0.85 * var(--nm-other, 1)); color: #fff !important; }
.wl.k-self.wl-np { font-size: calc(var(--fs-label-world, 16px) * 0.85 * var(--nm-self, 1)); }
/* กรอบชื่อแบบภาพเดียว (กรอบชื่อสายน้ำ · Siam Pass ฤดู 2): กว้างคงที่ ~146 px (ภาพ -300) · ชื่อวางที่ช่องข้อความ (textCenter) · ชื่อยาว = ย่อตัวอักษร (--npi-k · fitNpi) */
#world-labels .wl.wl-npi { width: var(--npi-w); min-width: 0; height: var(--npi-h); min-height: var(--npi-h); box-sizing: border-box; padding: var(--npi-pt) var(--npi-pr) 0 var(--npi-pl); justify-content: center; gap: 0.2em;
  background: var(--npi-img) center / 100% 100% no-repeat; font-family: Sarabun, var(--font-ui), sans-serif; font-weight: 800; font-size: calc(var(--npi-fs) * var(--npi-k, 1)); line-height: 1.2; color: #fff !important; text-shadow: var(--npi-ts); }
#world-labels .wl.wl-npi.wl-hb, #world-labels .wl.wl-npi.wl-hb2 { padding-top: var(--npi-pt); }
.wl.wl-npi .wl-bars { top: -10px; } .wl.wl-npi.wl-hb2 .wl-bars { top: -15px; }   /* หลอดเลือดเหนือป้าย (ไม่ทับช่องชื่อ) */
.wl.wl-npi .wl-ttl { font-size: calc(var(--fs-label-world, 16px) * 0.8); }
.wl .wl-gt { flex: none; margin-right: 0.3em; font-weight: 800; color: #ffd86b; }
.wl .wl-gm { flex: none; padding: 0 0.38em; font-size: 0.78em; font-weight: 800; letter-spacing: 0.06em; line-height: 1.35; color: #fff; background: rgba(150, 12, 18, 0.88); border: 1.5px solid #ff4545; border-radius: 0.3em; text-shadow: none; box-shadow: 0 0 4px rgba(255, 60, 60, 0.7); }
.wl .wl-vip { position: relative; overflow: hidden; flex: none; padding: 0 0.42em; margin-right: 0.15em; font-size: 0.78em; font-weight: 900; letter-spacing: 0.08em; line-height: 1.35; color: #5a2a00; background: linear-gradient(180deg, #fff1b0, #f2c24a 55%, #d99a1e); border: 1.5px solid #fff3c4; border-radius: 0.3em; text-shadow: none; box-shadow: 0 0 5px rgba(255, 205, 80, 0.9), 0 0 0 1px #9a6a10; }
.wl .wl-vip::after { content: ""; position: absolute; top: -20%; bottom: -20%; width: 40%; left: -60%; background: linear-gradient(100deg, transparent, rgba(255, 255, 255, 0.95), transparent); transform: skewX(-20deg); animation: wl-vip-shine 1.8s ease-in-out infinite; }
@keyframes wl-vip-shine { 0% { left: -60%; } 55%, 100% { left: 130%; } }
@media (prefers-reduced-motion: reduce) { .wl .wl-vip::after { animation: none; } }
.wl .wl-gem { width: 1.15em; height: 1.15em; flex: none; filter: drop-shadow(0 0 1px #10192a); }
.wl .wl-arrow { width: 1.15em; height: 0.9em; flex: none; overflow: visible; }
/* หลอดเลือด/SP ใต้ชื่อตัวเอง (ผู้ใช้สั่ง 2026-10-25 ภาพตัวอย่าง: แดง = HP · น้ำเงิน = SP) · วางนอกกล่องชื่อ (absolute) ชื่อไม่ขยับ */
/* 2026-10-30 ผู้ใช้สั่ง "หลอดเลือดบนชื่อแบบนี้ แต่ขอสีแดง": ย้ายขึ้นเหนือชื่อ · หลอดทรงแคปซูลขอบเข้ม+ขอบนอกอ่อน */
.wl.wl-hb { padding-top: 10px; } .wl.wl-hb2 { padding-top: 16px; }   /* เว้นที่เหนือชื่อให้หลอด (ไม่ทับขาตัวละคร) */
.wl .wl-bars { position: absolute; left: 50%; top: 1px; transform: translateX(-50%); width: 46px; display: flex; flex-direction: column; gap: 2px; }
.wl .wl-bars i { display: block; height: 6px; background: #2a1414; border: 1.5px solid #1a0c0c; border-radius: 999px; overflow: hidden; box-shadow: 0 0 0 1px rgba(255, 230, 220, 0.35); }
.wl .wl-bars b { display: block; height: 100%; border-radius: 999px; transition: width 0.15s linear; }
.wl .wl-bars .hp b { background: linear-gradient(#ff8a7a, #e0302a 55%, #b8161a); }
.wl .wl-bars .sp { height: 4px; }
.wl .wl-bars .sp b { background: linear-gradient(#8cc6ff, #2a63e0); }
/* ฉายา (ความสำเร็จ · shared/achievements.ts): บรรทัดเหนือชื่อ/กรอบชื่อ/หลอดเลือด · ป้ายเลื่อนลงด้วย margin-top (ไม่ทับตัวละคร ไม่ยุ่งกับ padding ของกรอบชื่อ)
   ไล่สีแบบ background-clip:text ตัดสระบน/ล่างไทย → เผื่อ padding บน/ล่าง แล้วชดเชยตำแหน่ง · ขอบตัวหนังสือของไล่สีใช้ drop-shadow (text-shadow ทะลุตัวอักษรโปร่ง) */
.wl.wl-tt { margin-top: 1.25em; }
.wl .wl-rb { width: 1.25em; height: 1.2em; object-fit: contain; vertical-align: -0.22em; margin-right: 0.15em; filter: drop-shadow(0 0 2px rgba(0, 0, 0, 0.8)); }
.wl .wl-ttl { position: absolute; left: 50%; bottom: 100%; transform: translateX(-50%); margin-bottom: 0.1em; font-size: 0.8em; font-weight: 800; line-height: 1.25; white-space: nowrap; pointer-events: none; }
.wl.wl-np .wl-ttl { font-size: 0.94em; }
.wl .wl-ttl.r0 { color: #f6dcae; } .wl .wl-ttl.r1 { color: #8ec4ff; }
.wl .wl-ttl.r2, .wl .wl-ttl.r3, .wl .wl-ttl.r4 { padding: 0.4em 0.15em 0.3em; margin-bottom: -0.2em; color: transparent; -webkit-background-clip: text; background-clip: text; text-shadow: none; }
.wl .wl-ttl.r2 { background-image: linear-gradient(180deg, #e2b8ff, #a24ef0); filter: drop-shadow(0 0 1px #2a0846) drop-shadow(0 0 2px rgba(170, 90, 255, 0.7)); }
.wl .wl-ttl.r3 { background-image: linear-gradient(100deg, #d08a10 0, #ffd95a 30%, #fff6c8 45%, #ffd95a 60%, #d08a10 100%); background-size: 220% 100%; animation: wl-ttl-sh 2.6s linear infinite; filter: drop-shadow(0 0 1px #3a2000) drop-shadow(0 0 3px rgba(255, 180, 40, 0.75)); }
.wl .wl-ttl.r4 { background-image: linear-gradient(100deg, #ff2a4a 0, #ffb02a 25%, #fff3b0 40%, #ff6aa8 55%, #ff2a4a 75%, #ffb02a 100%); background-size: 250% 100%; animation: wl-ttl-sh 2.2s linear infinite; filter: drop-shadow(0 0 1px #4a0010) drop-shadow(0 0 3px rgba(255, 60, 90, 0.8)); }
@keyframes wl-ttl-sh { to { background-position: -220% 0; } }
@media (prefers-reduced-motion: reduce) { .wl .wl-ttl.r3, .wl .wl-ttl.r4 { animation: none; } }
/* ตั้งค่า "ซ่อนฉายาผู้เล่นอื่น" (ผู้ใช้สั่ง 2026-11-04): ซ่อนบรรทัดฉายา + คำย่อกิลด์ของผู้เล่นอื่น · ชื่อตัวเองคงเดิม */
body.hide-other-titles .wl.k-player:not(.k-self) .wl-ttl, body.hide-other-titles .wl.k-player:not(.k-self) .wl-gt { display: none; }
body.hide-other-titles .wl.k-player:not(.k-self).wl-tt { margin-top: 0; }
/* ฉายาแบบป้ายภาพ (ฉายาบอสดันเจี้ยน): ใต้ชื่อ กึ่งกลาง · ไม่ขยายกล่องชื่อ */
.wl .wl-tp { position: absolute; left: 50%; top: 100%; transform: translateX(-50%); margin-top: -2px; pointer-events: none; line-height: 0; }
body.hide-other-titles .wl.k-player:not(.k-self) .wl-tp { display: none; }
.wl .wl-gem-fb { width: 1.15em; height: 1.15em; flex: none; border-radius: 50%; background: #10192a; }
`;

export class WorldLabels {
  private root: HTMLDivElement;
  private items = new Set<WorldLabel>();
  private free: HTMLDivElement[] = [];
  private scratch: { l: WorldLabel; d: number }[] = [];

  constructor() {
    if (!document.getElementById("world-labels-css")) { const st = document.createElement("style"); st.id = "world-labels-css"; st.textContent = CSS; document.head.appendChild(st); }
    let r = document.getElementById("world-labels") as HTMLDivElement | null;
    if (!r) {
      r = document.createElement("div"); r.id = "world-labels"; r.setAttribute("aria-hidden", "true");
      const after = document.getElementById("vignette") ?? document.getElementById("game");
      if (after?.parentNode) after.parentNode.insertBefore(r, after.nextSibling); else document.body.appendChild(r);
    }
    this.root = r;
  }

  create(text: string, kind: LabelKind, x: number, y: number, element?: unknown, vip = false): WorldLabel {
    const el = this.free.pop() ?? document.createElement("div");
    el.className = `wl off k-${kind}`; el.replaceChildren(); el.style.opacity = "";
    el.style.color = WL.color[kind];
    const em = kind === "mob" ? asElement(element) : null;
    if (em) {
      const g = gemIconUrls(em), im = document.createElement("img"); im.className = "wl-gem"; im.alt = ""; im.draggable = false; im.src = g.src; im.srcset = g.srcset;
      im.onerror = () => { const fb = document.createElement("span"); fb.className = "wl-gem-fb"; im.replaceWith(fb); };
      el.appendChild(im);
    }
    if (kind === "exit") {   // ลูกศรทางออกเป็น SVG (ไม่พึ่งฟอนต์ระบบ): เส้นขอบเข้มซ้อนใต้เส้นสี currentColor
      el.insertAdjacentHTML("beforeend", '<svg class="wl-arrow" viewBox="0 0 16 12" aria-hidden="true"><path d="M1.5 6h11M8.8 1.6L13.6 6 8.8 10.4" stroke="#1b0f08" stroke-width="4.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M1.5 6h11M8.8 1.6L13.6 6 8.8 10.4" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>');
    }
    if (kind === "player" && isGmName(text)) { const b = document.createElement("span"); b.className = "wl-gm"; b.textContent = "GM"; el.appendChild(b); }   // ป้าย GM กรอบแดงหน้าชื่อทีมงาน
    if (kind === "player" && vip) el.appendChild(WorldLabels.vipBadge());
    el.appendChild(document.createTextNode(text));
    this.root.appendChild(el);
    const l: WorldLabel = { el, x, y, visible: true, alpha: 1, center: kind === "exit", dead: false, shown: false, lastAlpha: 1, sx: 0, sy: 0, kind, self: false, pin: false, party: false, mw: 0, mh: 0, mDirty: true, oy: 0, ty: 0 };
    this.items.add(l);
    return l;
  }

  /** คำย่อกิลด์หน้าชื่อ [ABC] (null = เอาออก) */
  setTag(l: WorldLabel | null | undefined, tag: string | null | undefined) {
    if (!l || l.dead) return;
    l.mDirty = true;
    const cur = l.el.querySelector(".wl-gt");
    if (!tag) { cur?.remove(); return; }
    if (cur) { cur.textContent = `[${tag}]`; return; }
    const b = document.createElement("span"); b.className = "wl-gt"; b.textContent = `[${tag}]`;
    const last = l.el.lastChild;   // ชื่อ (ข้อความ) อยู่ท้ายสุด: แทรกก่อนชื่อ หลังป้าย VIP/GM
    l.el.insertBefore(b, last);
  }
  /** กรอบชื่อ (null = เอาออก) · ชนิดที่ไม่รู้จัก = ไม่ใส่ */
  setPlate(l: WorldLabel | null | undefined, kind: string | null | undefined) {
    if (!l || l.dead) return;
    l.mDirty = true;
    const n = kind ? nameplateByKind(kind) : undefined, st = l.el.style;
    if (n?.img) {   // กรอบชื่อแบบภาพเดียว (สายน้ำ): ไม่ยืด · ชื่อที่ช่องข้อความ
      l.el.classList.remove("wl-np");
      const W = RIVER_NAMEBAR_W, H = W * n.img.ar, tx = n.img.text;
      st.setProperty("--npi-img", `url(/ui/nameplate/np-${n.kind}-s.webp)`);
      st.setProperty("--npi-w", `${W}px`); st.setProperty("--npi-h", `${H.toFixed(1)}px`);
      st.setProperty("--npi-pl", `${(tx.x[0] * W).toFixed(1)}px`); st.setProperty("--npi-pr", `${((1 - tx.x[1]) * W).toFixed(1)}px`);
      st.setProperty("--npi-pt", `${Math.max(0, (2 * tx.cy - 1) * H).toFixed(1)}px`);   // กึ่งกลางเนื้อหา = textCenter y (ไม่ใช่กลางภาพ)
      st.setProperty("--npi-fs", `${(tx.h * H * 0.95).toFixed(1)}px`); st.setProperty("--npi-k", "1");
      st.setProperty("--npi-ts", strokeShadow(tx.stroke, tx.glow)); st.color = tx.color;
      l.el.dataset.npiAvail = ((tx.x[1] - tx.x[0]) * W).toFixed(1); l.el.dataset.npiFs = (tx.h * H * 0.95).toFixed(2);
      l.el.classList.add("wl-npi");
      return;
    }
    if (l.el.classList.contains("wl-npi")) {
      l.el.classList.remove("wl-npi"); delete l.el.dataset.npiAvail; delete l.el.dataset.npiFs; st.color = WL.color[l.kind];
      for (const k of ["--npi-img", "--npi-w", "--npi-h", "--npi-pl", "--npi-pr", "--npi-pt", "--npi-fs", "--npi-k", "--npi-ts"]) st.removeProperty(k);
    }
    if (!n) { l.el.classList.remove("wl-np"); for (const k of ["--np-l", "--np-m", "--np-r", "--np-h", "--np-w", "--np-wl", "--np-wr", "--np-pr", "--np-pt", "--np-pb"]) st.removeProperty(k); return; }
    const u = (s: string) => `url(/ui/nameplate/np-${n.kind}_${s}.png)`;
    st.setProperty("--np-l", u("L")); st.setProperty("--np-m", u("M")); st.setProperty("--np-r", u("R"));
    // ขยายเป็นจำนวนเต็มเท่าของพิกเซลจอจริง (คมทุกสเกลจอ · ผู้ใช้แจ้งว่าเบลอ 2026-10-20): ~1.25 เท่าของภาพ (ตัวหนังสือ 13–14 px)
    const dpr = typeof devicePixelRatio === "number" && devicePixelRatio > 0 ? devicePixelRatio : 1, k = Math.max(1, Math.round(1.25 * dpr));
    st.setProperty("--np-h", `${(n.h * k) / dpr}px`); st.setProperty("--np-w", `${(34 * k) / dpr}px`); st.setProperty("--np-wl", `${((n.cl ?? 34) * k) / dpr}px`); st.setProperty("--np-wr", `${((n.cr ?? 34) * k) / dpr}px`); st.setProperty("--np-pr", n.cl ? "0.9" : "0.62"); const ty = ((n.ty ?? 0) * k) / dpr; st.setProperty("--np-pt", `${Math.max(0, 2 * ty)}px`); st.setProperty("--np-pb", `${Math.max(0, -2 * ty)}px`);   // ตัวหนังสือตรงแถบกลาง   // ชุดใหญ่: หัว/ท้ายกว้างไม่เท่ากัน
    l.el.classList.add("wl-np");
  }
  /** ตราดอกบัวจุติหน้าชื่อ (0 = เอาออก · สีตามครั้ง เขียว/ฟ้า/ม่วง/ส้ม/แดง) */
  setRebirth(l: WorldLabel | null | undefined, rb: number) {
    if (!l || l.dead) return;
    l.mDirty = true;
    const cur = l.el.querySelector<HTMLImageElement>(".wl-rb");
    const col = ["green", "blue", "purple", "orange", "red"][rb - 1];
    if (!col) { cur?.remove(); return; }
    const src = `/ui/rebirth/ri/lotus_badge_${col}.webp`;
    if (cur) { cur.src = src; return; }
    const im = document.createElement("img"); im.className = "wl-rb"; im.alt = ""; im.draggable = false; im.src = src;
    l.el.insertBefore(im, l.el.lastChild);   // หน้าชื่อ (ชื่อเป็นลูกตัวท้าย)
  }
  /** ฉายาเหนือชื่อ (id ความสำเร็จ · null/ไม่รู้จัก = เอาออก) */
  setTitle(l: WorldLabel | null | undefined, id: number | null | undefined) {
    if (!l || l.dead) return;
    l.mDirty = true;
    const t = titleOf(id);
    let el = l.el.querySelector<HTMLElement>(".wl-ttl");
    const pl = l.el.querySelector<HTMLElement>(".wl-tp");
    if (t?.plate) {   // ฉายาบอสดันเจี้ยน: ป้ายภาพใต้ชื่อ (กว้าง ~140 px · แพ็ก dungeon_titles)
      el?.remove(); l.el.classList.remove("wl-tt");
      const html = titlePlateHtml(id, 140) ?? "";
      if (pl) pl.innerHTML = html; else { const b = document.createElement("span"); b.className = "wl-tp"; b.innerHTML = html; l.el.appendChild(b); }
      l.el.classList.add("wl-tpl");
      return;
    }
    pl?.remove(); l.el.classList.remove("wl-tpl");
    if (!t) { el?.remove(); l.el.classList.remove("wl-tt"); return; }
    if (!el) { el = document.createElement("span"); l.el.prepend(el); }   // ต้นป้าย (setTag แทรกก่อนลูกตัวท้าย = ชื่อ)
    el.className = `wl-ttl r${t.rarity}`; el.textContent = `「${t.text}」`;
    l.el.classList.add("wl-tt");
  }
  /** หลอด HP/SP ใต้ชื่อ (ตัวเอง) · สร้างครั้งแรกที่เรียก · ป้ายถูกสร้างใหม่ (create) = หายไป เรียกซ้ำแล้วกลับมา */
  setBars(l: WorldLabel | null | undefined, hp: number, maxHp: number, sp?: number, maxSp?: number) {   // sp ไม่ส่ง = หลอดเลือดอย่างเดียว (ผู้เล่นอื่น · server ไม่ส่ง SP คนอื่น)
    if (!l) return;
    const withSp = sp !== undefined && maxSp !== undefined;
    let box = l.el.querySelector<HTMLElement>(".wl-bars");
    if (box && (box.childElementCount === 2) !== withSp) { box.remove(); box = null; }
    l.el.classList.toggle("wl-hb", !withSp); l.el.classList.toggle("wl-hb2", withSp);
    if (!box) { l.mDirty = true; box = document.createElement("span"); box.className = "wl-bars"; box.innerHTML = withSp ? '<i class="hp"><b></b></i><i class="sp"><b></b></i>' : '<i class="hp"><b></b></i>'; l.el.appendChild(box); }
    const pct = (a: number, b: number) => `${b > 0 ? Math.max(0, Math.min(100, (a / b) * 100)) : 0}%`;
    const b = box.querySelectorAll<HTMLElement>("b");
    b[0].style.width = pct(hp, maxHp); if (withSp) b[1].style.width = pct(sp!, maxSp!);
  }
  static vipBadge(): HTMLSpanElement { const b = document.createElement("span"); b.className = "wl-vip"; b.textContent = "VIP"; return b; }
  /** เปิด/ปิดป้าย VIP ของป้ายผู้เล่นที่มีอยู่แล้ว (ซื้อบัตร/บัตรหมดอายุระหว่างเล่น) */
  setVip(l: WorldLabel | null | undefined, on: boolean) {
    if (!l || l.dead) return;
    l.mDirty = true;
    const cur = l.el.querySelector(".wl-vip");
    if (on && !cur) { const gm = l.el.querySelector(".wl-gm"); l.el.insertBefore(WorldLabels.vipBadge(), gm ? gm.nextSibling : l.el.firstChild); }
    else if (!on && cur) cur.remove();
  }

  /** ป้ายตัวเอง: ขนาดตามตั้งค่า "ขนาดชื่อตัวเอง" · ไม่ถูกเลื่อน/ซ่อน */
  setSelf(l: WorldLabel | null | undefined) {
    if (!l || l.dead) return;
    l.self = true; l.mDirty = true; l.el.classList.add("k-self");
  }
  /** เนื้อหาป้ายเปลี่ยนจากภายนอก (เพิ่ม/ลบลูกเอง) → วัดขนาดใหม่ */
  touch(l: WorldLabel | null | undefined) { if (l) l.mDirty = true; }

  destroy(l: WorldLabel | null | undefined) {
    if (!l || l.dead) return;
    l.dead = true; this.items.delete(l);
    l.el.remove(); this.free.push(l.el);
  }

  private cvRect: DOMRect | null = null; private cvAt = 0; private cvCanvas: HTMLCanvasElement | null = null;
  clear() { for (const l of [...this.items]) this.destroy(l); }

  // จัดป้ายกันทับ (ui/labelLayout.ts): เฉพาะป้ายผู้เล่น + NPC ที่อยู่ในจอ · ทุก LAYOUT_MS · ของที่ใช้ซ้ำ (ไม่สร้าง object ทุกรอบ)
  private layAt = 0; private measAt = 0; private epoch = -1; private lastNow = 0;
  private boxes: LabelBox[] = []; private boxL: WorldLabel[] = []; private dys: number[] = [];
  /** วัดขนาดป้าย (อ่าน layout · เรียกเฉพาะตอนเนื้อหาเปลี่ยน/ทุก MEASURE_MS) · mt = ขอบบนที่เห็นเทียบจุดยึด (ฉายาอยู่เหนือกล่อง) */
  private mt = new WeakMap<WorldLabel, number>();
  private rng: Range | null = null;
  /** กรอบชื่อภาพเดียว: วัดความกว้างชื่อ + ป้ายหน้าชื่อ (ไม่นับลูกที่ลอย: ฉายา/ป้ายฉายา/หลอดเลือด) แล้วย่อตัวอักษรให้อยู่ในช่องข้อความ · คืน true = ขนาดเปลี่ยน */
  private fitNpi(l: WorldLabel): boolean {
    const el = l.el, avail = Number(el.dataset.npiAvail), base = Number(el.dataset.npiFs);
    if (!(avail > 0) || !(base > 0)) return false;
    const k0 = Number(el.style.getPropertyValue("--npi-k")) || 1;
    const r = (this.rng ??= document.createRange());
    let w = 0, n = 0;
    for (const c of Array.from(el.childNodes)) {
      if (c.nodeType === 3) { if (!c.textContent) continue; r.selectNodeContents(c); w += r.getBoundingClientRect().width; n++; }
      else if (c instanceof HTMLElement && !c.matches(".wl-ttl, .wl-tp, .wl-bars")) { w += c.offsetWidth; n++; }
    }
    if (n > 1) w += (n - 1) * 0.2 * base * k0;   // gap 0.2em
    if (!(w > 0)) return false;
    const k = Math.max(0.5, Math.min(1, (k0 * avail) / w));
    if (Math.abs(k - k0) < 0.02 || (w <= avail && k0 >= 1)) return false;
    el.style.setProperty("--npi-k", k.toFixed(3));
    return true;
  }
  private measure(l: WorldLabel) {
    if (l.el.classList.contains("wl-npi")) this.fitNpi(l);
    const el = l.el, top = el.offsetTop, ttl = el.querySelector<HTMLElement>(".wl-ttl");
    const th = ttl ? ttl.offsetHeight : 0, tw = ttl ? ttl.offsetWidth : 0;
    const t0 = th > 0 ? Math.max(0, top - th) : top;
    const PAD = 3;   // padding บน/ล่างของ .wl (เงาตัวหนังสือ) ยอมซ้อนได้
    const tp = el.querySelector<HTMLElement>(".wl-tp"), ph = tp ? tp.offsetHeight - 2 : 0;   // ป้ายฉายาใต้ชื่อ: นับรวมในกล่องกันทับ
    l.mw = Math.max(el.offsetWidth - 2, tw, tp ? tp.offsetWidth : 0);
    l.mh = Math.max(0, top + el.offsetHeight + ph - t0 - 2 * PAD);
    this.mt.set(l, t0 + PAD);
    l.mDirty = false;
  }
  private layout(live: { l: WorldLabel }[], now: number) {
    const remeasure = this.epoch !== sizeEpoch || now - this.measAt > MEASURE_MS;
    if (remeasure) { this.epoch = sizeEpoch; this.measAt = now; }
    const boxes = this.boxes, L = this.boxL; L.length = 0;
    let n = 0;
    for (const { l } of live) {
      if (l.kind !== "player" && l.kind !== "npc") { l.ty = 0; continue; }
      if (remeasure || l.mDirty) this.measure(l);
      const b = boxes[n] ?? (boxes[n] = { x: 0, y: 0, w: 0, h: 0, depth: 0, pin: false, prev: 0 });
      b.x = l.sx; b.y = l.sy + (this.mt.get(l) ?? 0); b.w = l.mw; b.h = l.mh; b.depth = l.y; b.pin = l.self || l.pin || l.kind === "npc"; b.prev = l.ty;
      L.push(l); n++;
    }
    layoutLabels(boxes, this.dys, undefined, n);
    for (let i = 0; i < n; i++) L[i].ty = this.dys[i];
  }

  /** ทุกเฟรม: ฉายตำแหน่งโลก → จอ แล้วเขียน transform ทีเดียว (ไม่อ่านเลย์เอาต์ระหว่างเขียน) */
  update(cam: { worldView: { x: number; y: number }; zoom: number; width: number }, canvas: HTMLCanvasElement) {
    const now = performance.now();   // ตำแหน่ง canvas: อ่านซ้ำทุก 0.5 วิ (อ่านทุกเฟรมหลังเขียน transform = บังคับ layout ทุกเฟรม · ผู้ใช้แจ้ง FPS ตก 2026-10-23)
    if (!this.cvRect || now - this.cvAt > 500 || this.cvCanvas !== canvas) { this.cvRect = canvas.getBoundingClientRect(); this.cvAt = now; this.cvCanvas = canvas; }
    const cv = this.cvRect;
    const k = cv.width / (cam.width || cv.width), z = cam.zoom, gap = WL.GAP_WORLD * z * k;
    const W = innerWidth, H = innerHeight, M = WL.MARGIN;
    const cx = W / 2, cy = H / 2;
    const live = this.scratch; live.length = 0;
    for (const l of this.items) {
      const sx = (l.x - cam.worldView.x) * z * k + cv.left, sy = (l.y - cam.worldView.y) * z * k + cv.top + (l.center ? 0 : gap);
      const pref = hideNames && l.kind === "player" && !l.self && !l.pin && !l.party;   // ตั้งค่า ซ่อนชื่อผู้เล่นอื่น (ตัวเอง/เป้าหมาย/ปาร์ตี้ยังเห็น)
      const on = l.visible && !pref && l.alpha > 0.01 && sx > -M && sx < W + M && sy > -M && sy < H + M;
      if (on) { l.sx = sx; l.sy = sy; live.push({ l, d: (sx - cx) ** 2 + (sy - cy) ** 2 }); }
      else { if (l.shown) { l.shown = false; l.el.classList.add("off"); } l.oy = l.ty = 0; }
    }
    if (live.length > WL.MAX_VISIBLE) {                   // เกินเพดาน: ซ่อนที่ไกลจากกลางจอสุดก่อน
      live.sort((a, b) => a.d - b.d);
      for (let i = WL.MAX_VISIBLE; i < live.length; i++) { const l = live[i].l; if (l.shown) { l.shown = false; l.el.classList.add("off"); } l.oy = l.ty = 0; }
      live.length = WL.MAX_VISIBLE;
    }
    if (now - this.layAt >= LAYOUT_MS) { this.layAt = now; this.layout(live, now); }
    const dt = Math.min(100, Math.max(0, now - (this.lastNow || now))); this.lastNow = now;
    const ease = Math.min(1, dt / 90);   // ไหลเข้าหาตำแหน่งใหม่ ~0.1–0.2 วิ (ไม่กระตุก)
    const dpr = devicePixelRatio || 1;
    for (const { l } of live) {
      if (l.oy !== l.ty) { l.oy += (l.ty - l.oy) * ease; if (Math.abs(l.ty - l.oy) < 0.3) l.oy = l.ty; }
      // ปัดเป็นพิกเซลจอจริง (ตามความละเอียดอุปกรณ์) กันตัวหนังสือสั่น/เบลอจากเศษพิกเซล
      const x = Math.round(l.sx * dpr) / dpr, y = Math.round((l.sy + l.oy) * dpr) / dpr;
      l.el.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, ${l.center ? "-50%" : "0"})`;
      if (l.alpha !== l.lastAlpha) { l.lastAlpha = l.alpha; l.el.style.opacity = String(l.alpha); }
      if (!l.shown) { l.shown = true; l.el.classList.remove("off"); }
    }
  }
}

// ---------- ขนาดชื่อ (ตั้งค่า): ชื่อมอน / ชื่อตัวเอง เป็น % (60–160) เก็บในเครื่อง ----------
export const NAME_SCALE_MIN = 60, NAME_SCALE_MAX = 160;
export type NameScaleKind = "mob" | "self" | "other";
const nmKey = (k: NameScaleKind) => `nm.${k}`;
export function loadNameScale(k: NameScaleKind): number {
  try { const v = Number(localStorage.getItem(nmKey(k))); return Number.isFinite(v) && v > 0 ? Math.max(NAME_SCALE_MIN, Math.min(NAME_SCALE_MAX, Math.round(v))) : 100; } catch { return 100; }
}
export function saveNameScale(k: NameScaleKind, pct: number): void { try { localStorage.setItem(nmKey(k), String(Math.max(NAME_SCALE_MIN, Math.min(NAME_SCALE_MAX, Math.round(pct))))); } catch { /* ไม่มี storage = ข้าม */ } }
export function applyNameScale(): void {
  const st = document.documentElement.style;
  for (const k of ["mob", "self", "other"] as const) { const p = loadNameScale(k); if (p === 100) st.removeProperty(`--nm-${k}`); else st.setProperty(`--nm-${k}`, String(p / 100)); }
  invalidateLabelSizes();
}
