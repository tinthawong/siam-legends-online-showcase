// หน้าเลือกตัวละคร (ก่อนเข้าเกม): 6 ช่อง · เข้าเกม/สร้าง/เปลี่ยนชื่อ/ลบ · ปลดล็อกช่องด้วยทอง — ดีไซน์ใหม่ 2026-10-15 (PC 1440×900 · มือถือ 390×844)
// ตรรกะอยู่ที่ server (server/src/charSlots.ts) หน้านี้แค่แสดงและส่งคำสั่ง · DOM แบบ template + event delegation เหมือนหน้าอื่นของเกม
import { CHAR_RENAME_COST, CHAR_SLOT_MAX, cooldownText, lastPlayedText, slotPrice, unlockDecision, type CharSlotsView, type SlotInfo } from "../../../shared/charSlots";
import { getMap } from "../../../shared/map";

export interface CharSelectDeps {
  /** ส่งคำสั่งไป /api/characters/<act> · คืนผลของ server (ok/error + view ล่าสุด) */
  call(act: "select" | "create" | "delete" | "rename" | "unlock", body: unknown): Promise<{ ok: boolean; status: number; body: { error?: string; view?: CharSlotsView } & Record<string, unknown> }>;
  /** เข้าเกมด้วยตัวละครช่องนี้ (main.ts สลับช่องที่ server แล้วเริ่มเกม) */
  enter(info: SlotInfo): Promise<void>;
  /** ไปหน้าสร้างตัวละครของช่องว่าง */
  create(slot: number): void;
  logout(): void;
  toast(text: string): void;
}

const CLASS_TH: Record<string, string> = { muay: "นักมวย", gun: "นักปืน", mage: "นักบุญ", twinblade: "ดาบคู่" };
const CLASS_IMG: Record<string, string> = { muay: "muay", gun: "gun", mage: "mage", twinblade: "twinblade", shaman: "shaman" };
const GOLD = "/ui/gold/gold_128.png", CLOSE = "/ui/charselect/close.png";
const esc = (t: unknown): string => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const fmt = (n: number): string => n.toLocaleString("en-US");
const clsText = (s: SlotInfo): string => (s.cls && CLASS_TH[s.cls]) || "ยังไม่เลือกอาชีพ";
/** รูปตัวละคร: อาชีพ = ภาพเต็มตัวของอาชีพ · ยังไม่มีอาชีพ = สไปรต์พื้นฐานตามเพศ */
import { eyeRampOf, hairRampOf, type Look } from "../../../shared/appearance";
import { recolorCellData } from "../recolor";

/** ภาพอาชีพที่เปลี่ยนสีผม/ตาแล้ว (key = อาชีพ_ผม_ตา → data URL) · ภาพต้นฉบับเป็นสไปรต์ขยาย ×6 ของท่ายืน จึงย่อกลับเป็นพิกเซลจริง → เปลี่ยนสีแบบเดียวกับในเกม → ขยาย ×6 */
const tinted = new Map<string, string>(), tinting = new Set<string>();
const PIC_SCALE = 6;
function tintPortrait(src: string, look: Look, key: string, done: () => void, torsoGuard = false): void {
  if (tinting.has(key)) return;
  tinting.add(key);
  const img = new Image();
  img.onload = () => {
    try {
      const w = Math.round(img.width / PIC_SCALE), h = Math.round(img.height / PIC_SCALE);
      const sm = document.createElement("canvas"); sm.width = w; sm.height = h;
      const sx = sm.getContext("2d", { willReadFrequently: true })!; sx.imageSmoothingEnabled = false;
      sx.drawImage(img, 0, 0, img.width, img.height, 0, 0, w, h);
      const d = sx.getImageData(0, 0, w, h); recolorCellData(d, look, torsoGuard); sx.putImageData(d, 0, 0);
      const big = document.createElement("canvas"); big.width = img.width; big.height = img.height;
      const bx = big.getContext("2d")!; bx.imageSmoothingEnabled = false; bx.drawImage(sm, 0, 0, w, h, 0, 0, img.width, img.height);
      tinted.set(key, big.toDataURL("image/png")); done();
    } catch { /* ใช้ภาพต้นฉบับ */ }
  };
  img.src = src;
}
/** รูปที่แสดงจริง: มีอาชีพ + เลือกสีผม/ตาที่ไม่ใช่ค่าเริ่มต้น → ภาพที่เปลี่ยนสี (ทำเสร็จแล้ว render ใหม่) · ไม่งั้นภาพต้นฉบับ */
let rerender: () => void = () => {};
const pic = (s: SlotInfo): string => {
  const base = portraitOf(s);
  if (!s.cls || !CLASS_IMG[s.cls] || !s.hair || !s.eyes) return base;
  const look = { gender: s.gender === "female" ? "female" : "male", hair: s.hair, eyes: s.eyes } as Look;
  if (!hairRampOf(look.hair) && !eyeRampOf(look.eyes)) return base;
  const key = `${s.cls}${s.gender === "female" ? "_f" : ""}_${s.hair}_${s.eyes}`;
  const hit = tinted.get(key);
  if (hit) return hit;
  tintPortrait(base, look, key, () => rerender(), s.cls === "twinblade" && s.gender === "female");
  return base;
};

export const portraitOf = (s: SlotInfo): string => (s.cls && CLASS_IMG[s.cls] ? `/ui/charselect/${CLASS_IMG[s.cls]}${s.gender === "female" ? "_f" : ""}.png` : `/sprites/base-${s.gender === "female" ? "female" : "male"}/south.png`);
const LOCK_SVG = (w: number, h: number) => `<svg width="${w}" height="${h}" viewBox="0 0 28 32" aria-hidden="true"><path d="M7 14V9a7 7 0 0 1 14 0v5" fill="none" stroke="#6b5a3c" stroke-width="3"/><rect x="3" y="14" width="22" height="15" rx="2" fill="#d4a24a" stroke="#5a3b14" stroke-width="2"/><circle cx="14" cy="21" r="2.4" fill="#5a3b14"/><path d="M14 22v4" stroke="#5a3b14" stroke-width="2.4"/></svg>`;
const PLUS_SVG = (s: number, sw: number) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v16M4 12h16" stroke="#fff0c8" stroke-width="${sw}" stroke-linecap="square"/></svg>`;


// ---------- ดีไซน์ใหม่ (art/_incoming/charselect-ui · artifact "หน้าเลือกตัวละคร": PC 1440×900 · มือถือ 390×844) ----------
// วาดกล่องขนาดตามดีไซน์ (px) แล้วย่อให้พอดีจอด้วย scale · ภาพกรอบ/ปุ่ม/ป้ายอยู่ /ui/charselect2/ (border-image 9-slice ตามดีไซน์)
const U = "/ui/charselect2/";
const CSS = `
#charselect { position: fixed; inset: 0; z-index: 50; display: flex; background: radial-gradient(90% 80% at 50% 30%, #1c3677 0%, #0d1b3d 55%, #070e22 100%); font-family: 'Sarabun', sans-serif; color: #3b1d10; overflow: auto; }
#charselect[hidden] { display: none; }
#charselect * { box-sizing: border-box; }
#charselect .cs-tex { position: fixed; inset: 0; background: url(${U}tex.jpg) 0 0 / 560px 560px; opacity: .05; pointer-events: none; }
#charselect .cs-wrap { position: relative; margin: auto; flex: none; }
#charselect .cs-box { position: absolute; left: 0; top: 0; transform-origin: 0 0; }
#charselect button { font-family: inherit; cursor: pointer; }
#charselect .px { image-rendering: pixelated; }
#charselect .csg { position: absolute; border: 29px solid transparent; border-image: url(${U}stage.png) 138 98 / 74px 53px stretch; background: #f6ebcb url(${U}tex.jpg) 0 0 / 560px 560px padding-box; filter: drop-shadow(0 18px 30px #000b); display: flex; flex-direction: column; }
#charselect.m .csg { border-width: 22px; border-image-width: 58px 42px; background-size: 420px 420px; filter: drop-shadow(0 14px 24px #000b); }
#charselect .plq { border: solid transparent; border-width: 0 48px; border-image: url(${U}plq.png) 0 92 fill / 0 48px stretch; }
#charselect.m .plq { border-width: 0 38px; border-image-width: 0 38px; }
#charselect .rib { border: solid transparent; border-width: 0 30px; border-image: url(${U}rib.png) 0 58 fill / 0 30px stretch; }
#charselect .fsq { border: 26px solid transparent; border-image: url(${U}fsq.png) 124 / 44px stretch; background: rgba(255, 250, 236, .88) padding-box; }
#charselect .csb { display: flex; align-items: center; justify-content: center; text-align: center; border: 13px solid transparent; background: none; padding: 0 14px; min-height: 50px; font: 700 16px 'Sarabun', sans-serif; letter-spacing: .02em; white-space: nowrap; }
#charselect .csb.sm { border-width: 11px; min-height: 44px; font-size: 14px; }
#charselect .csb.g { border-image: url(${U}btn-g.png) 26 fill / 13px stretch; color: #4a0e10; text-shadow: 0 1px 0 #fff6; }
#charselect .csb.b { border-image: url(${U}btn-b.png) 26 fill / 13px stretch; color: #fff1cf; text-shadow: 0 1px 0 #3a1a0688; }
#charselect .csb.r { border-image: url(${U}btn-r.png) 26 fill / 13px stretch; color: #fff0e8; text-shadow: 0 1px 0 #3a0508; }
#charselect .csb.sm.g, #charselect .csb.sm.b, #charselect .csb.sm.r { border-image-width: 11px; }
#charselect .csb:hover:not(:disabled) { filter: brightness(1.08); } #charselect .csb:active:not(:disabled) { transform: translateY(1px); }
#charselect .csb:disabled { filter: grayscale(.85) brightness(.9); opacity: .75; cursor: default; }
#charselect .sun { background: radial-gradient(circle at 50% 78%, #fff4cf 0, #f4dc98 55%, #e2b862 100%); }
#charselect .rays { background: repeating-conic-gradient(from 0deg at 50% 80%, #ffffff40 0 7deg, #ffffff00 7deg 14deg); }
#charselect .tag { padding: 2px 12px; border-radius: 999px; font: 700 13px 'Sarabun', sans-serif; }
#charselect .tag.on { border: 1.5px solid #f0c24a; background: linear-gradient(#b02c2c, #5a1014); color: #fff1cf; }
#charselect .tag.off { border: 1.5px solid #c9953a; background: linear-gradient(#8a2a2a, #4a1014); color: #ffe9c0; }
#charselect .tag.lk { border: 1.5px solid #a58c58; background: #7a6746; color: #f5e9c8; }
#charselect .goldchip { display: flex; align-items: center; gap: 8px; padding: 4px 6px 4px 14px; border-radius: 999px; border: 2px solid #8a5c14; background: linear-gradient(#a8231f, #5a0d0f); box-shadow: inset 0 0 0 1px #000a, inset 0 0 0 3px #f0c24a30; }
#charselect .goldchip b { font: 700 22px 'Pridi', serif; color: #ffe9a8; font-variant-numeric: tabular-nums; }
/* การ์ดตัวละคร PC */
#charselect .cs-grid { flex-grow: 1; min-width: 0; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); grid-template-rows: repeat(2, minmax(0, 1fr)); gap: 14px; }
#charselect .cs-card { position: relative; display: flex; flex-direction: column; overflow: hidden; padding: 0; text-align: left; border-radius: 8px; border: 2px solid #d2a85a; background: #fffaf0; box-shadow: 0 3px 0 #b78f4a66; min-height: 0; }
#charselect .cs-card.on { border: 3px solid #a02626; box-shadow: 0 0 0 2px #f0c24a, 0 0 22px #d8353a88, 0 4px 0 #5a101455; }
#charselect .cs-pic { position: relative; flex-grow: 1; min-height: 0; }
#charselect .cs-pic .shd { position: absolute; left: 50%; bottom: 8px; width: 110px; height: 18px; transform: translateX(-50%); background: radial-gradient(closest-side, #0006, #0000); }
#charselect .cs-pic img.p { position: absolute; left: 50%; bottom: 12px; height: 156px; max-height: 84%; width: auto; transform: translateX(-50%); }
#charselect .cs-pic .tag { position: absolute; left: 10px; top: 10px; }
#charselect .cs-sel { position: absolute; right: 10px; top: 8px; display: flex; align-items: center; gap: 4px; padding: 2px 10px 2px 6px; border-radius: 999px; background: #3a0a0ecc; border: 1px solid #f0c24a; color: #ffe9a8; font: 600 12px 'Sarabun', sans-serif; }
#charselect .cs-sel img { width: 14px; height: 15px; }
#charselect .cs-inf { padding: 10px 14px 12px; border-top: 2px solid #d2a85a; display: flex; flex-direction: column; gap: 3px; }
#charselect .cs-inf .cs-n { font: 700 22px/1.2 'Pridi', serif; color: #3b1d10; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#charselect .cs-inf .r { display: flex; align-items: center; gap: 8px; font: 500 14px 'Sarabun', sans-serif; }
#charselect .chipc { padding: 0 10px; border-radius: 999px; background: linear-gradient(#b02c2c, #5a1014); color: #fff1cf; font-weight: 700; font-size: 13px; white-space: nowrap; }
#charselect .chipc.none { background: #ede0bd; border: 1px solid #c9a65c; color: #6b5a3c; font-weight: 600; }
#charselect .cs-inf .lv { font-weight: 700; font-variant-numeric: tabular-nums; }
#charselect .cs-inf .m { font: 500 13px 'Sarabun', sans-serif; color: #7a6746; }
#charselect .cs-empty { align-items: center; justify-content: center; gap: 8px; border: 2px dashed #b88a3a; background: rgba(255, 252, 240, .6); box-shadow: none; text-align: center; }
#charselect .cs-empty.on { border: 3px solid #a02626; background: rgba(255, 252, 240, .85); }
#charselect .cs-empty .tag, #charselect .cs-lock .tag { position: absolute; left: 10px; top: 10px; }
#charselect .plusm { width: 84px; height: 85px; background: url(${U}plus.png) center / contain no-repeat; display: flex; align-items: center; justify-content: center; font: 700 46px/1 'Pridi', serif; color: #ffe9a8; text-shadow: 0 2px 0 #3a0508; padding-bottom: 6px; }
#charselect .cs-empty b { font: 700 22px 'Pridi', serif; color: #7d1a1c; } #charselect .cs-empty small { font: 500 14px 'Sarabun', sans-serif; color: #7a6746; }
#charselect .cs-lock { align-items: center; justify-content: center; gap: 8px; border: 2px solid #cdb27a; background: repeating-linear-gradient(45deg, #ecdcb0 0 14px, #e4d1a0 14px 28px); text-align: center; box-shadow: none; }
#charselect .cs-lock.on { border: 3px solid #a02626; }
#charselect .cs-lock b { font: 700 20px 'Pridi', serif; color: #5a4420; } #charselect .cs-lock small { font: 500 13px 'Sarabun', sans-serif; color: #6b5a3c; }
#charselect .pricechip { display: flex; align-items: center; gap: 8px; padding: 4px 18px 4px 12px; border-radius: 999px; border: 2px solid #8a5c14; background: linear-gradient(#a8231f, #5a0d0f); box-shadow: inset 0 0 0 1px #000a; }
#charselect .pricechip span { font: 700 22px 'Pridi', serif; color: #ffe9a8; }
/* แผงขวา PC */
#charselect .cs-side { width: 392px; flex-shrink: 0; padding: 0 4px 14px; display: flex; flex-direction: column; gap: 10px; }
#charselect .cs-side .rib { min-height: 34px; display: flex; align-items: center; justify-content: center; font: 600 15px 'Pridi', serif; color: #ffe9a8; text-shadow: 0 1px 0 #2a0508; }
#charselect .cs-shot { position: relative; height: 230px; flex-shrink: 0; border-radius: 6px; border: 2px solid #c9953a; overflow: hidden; box-shadow: inset 0 0 0 1px #fff8; display: flex; align-items: center; justify-content: center; flex-direction: column; gap: 10px; }
#charselect .cs-shot .rays { position: absolute; inset: 0; background: repeating-conic-gradient(from 0deg at 50% 78%, #ffffff55 0 7deg, #ffffff00 7deg 14deg); }
#charselect .cs-shot .shd { position: absolute; left: 50%; bottom: 10px; width: 150px; height: 20px; transform: translateX(-50%); background: radial-gradient(closest-side, #0007, #0000); }
#charselect .cs-shot img.p { position: absolute; left: 50%; bottom: 14px; height: 196px; width: auto; transform: translateX(-50%); }
#charselect .cs-shot.e, #charselect .cs-shot.l { height: 150px; }
#charselect .cs-shot.e { background: #f7ecd2; border: 2px dashed #c9953a; box-shadow: none; } #charselect .cs-shot.e b { position: relative; font: 700 22px 'Pridi', serif; color: #7d1a1c; }
#charselect .cs-shot.l { background: repeating-linear-gradient(45deg, #ecdcb0 0 14px, #e4d1a0 14px 28px); } #charselect .cs-shot.l b { position: relative; font: 700 22px 'Pridi', serif; color: #5a4420; }
#charselect .cs-who { display: flex; flex-direction: column; gap: 6px; padding: 0 6px; }
#charselect .cs-who .nm { font: 700 32px/1.1 'Pridi', serif; color: #7d1a1c; overflow-wrap: anywhere; }
#charselect .cs-who .cc { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
#charselect .chipb { padding: 1px 14px; border-radius: 999px; font: 700 14px 'Sarabun', sans-serif; white-space: nowrap; }
#charselect .chipb.red { background: linear-gradient(#b02c2c, #5a1014); border: 1.5px solid #f0c24a; color: #fff1cf; }
#charselect .chipb.cream { background: #fffaf0; border: 1.5px solid #d2a85a; color: #3b1d10; font-variant-numeric: tabular-nums; }
#charselect .fbox { margin: 0 6px; padding: 8px 14px; border-radius: 6px; border: 1.5px solid #d2a85a; background: #fffdf6; display: flex; flex-direction: column; gap: 6px; font: 500 15px 'Sarabun', sans-serif; }
#charselect .fbox .cs-row { display: flex; justify-content: space-between; align-items: center; gap: 12px; } #charselect .fbox .cs-row span:first-child { color: #7a6746; } #charselect .fbox .cs-row span:last-child { font-weight: 700; color: #3b1d10; text-align: right; }
#charselect .fbox hr { height: 1px; border: 0; background: #e6d2a0; margin: 0; }
#charselect .fbox.tx { display: block; line-height: 1.5; color: #5a4028; font-size: 14px; }
#charselect .cs-note { margin: 0 8px; font: 600 13.5px 'Sarabun', sans-serif; }
#charselect .cs-spc { flex-grow: 1; min-height: 4px; }
#charselect .cs-act { display: flex; flex-direction: column; gap: 6px; padding: 0 4px; }
#charselect .cs-act .two { display: flex; gap: 6px; } #charselect .cs-act .two .csb { flex: 1 1 0; }
/* หน้าต่างย่อย (ปลดล็อก/เปลี่ยนชื่อ/ลบ) */
#charselect .cs-ov { position: fixed; inset: 0; z-index: 5; display: flex; align-items: center; justify-content: center; background: rgba(5, 10, 28, .7); padding: 12px; }
#charselect .cs-dlg { position: relative; width: min(520px, 100%); max-height: 100%; overflow: auto; border: 26px solid transparent; border-image: url(${U}fsq.png) 124 / 44px stretch; background: #fff7e2 padding-box; filter: drop-shadow(0 12px 24px #000a); }
#charselect .cs-dh { position: relative; display: flex; align-items: center; min-height: 40px; padding-right: 44px; }
#charselect .cs-dh b { font: 700 24px 'Pridi', serif; color: #7d1a1c; }
#charselect .cs-dx { position: absolute; right: -8px; top: -8px; width: 44px; height: 44px; padding: 0; background: transparent; border: 0; } #charselect .cs-dx img { width: 100%; height: 100%; display: block; }
#charselect .cs-db { padding: 10px 6px 4px; display: flex; flex-direction: column; gap: 14px; }
#charselect .cs-uh { display: flex; gap: 16px; align-items: center; padding: 12px; background: #fffaf0; border: 1.5px solid #d2a85a; border-radius: 6px; }
#charselect .cs-uh .ic { flex: none; width: 76px; height: 76px; display: flex; align-items: center; justify-content: center; background: repeating-linear-gradient(45deg, #ecdcb0 0 10px, #e4d1a0 10px 20px); border: 2px solid #cdb27a; border-radius: 6px; }
#charselect .cs-uh b { display: block; font-size: 19px; line-height: 26px; } #charselect .cs-uh span { font-size: 14.5px; line-height: 21px; color: #7a6746; }
#charselect .cs-calc { display: flex; flex-direction: column; gap: 10px; font-size: 17px; }
#charselect .cs-calc .r { display: flex; justify-content: space-between; align-items: center; } #charselect .cs-calc .r span:first-child { color: #7a6746; font-weight: 600; } #charselect .cs-calc .r span:last-child { display: flex; align-items: center; gap: 6px; font-weight: 700; } #charselect .cs-calc img { width: 26px; height: auto; }
#charselect .cs-calc hr { width: 100%; height: 0; border: 0; border-top: 2px dashed #d2a85a; margin: 0; }
#charselect .cs-warn { padding: 12px 14px; background: #f6ebcb; border: 1px solid #d2a85a; border-radius: 6px; font-size: 14.5px; line-height: 21px; color: #5a4028; }
#charselect .cs-acts { display: flex; gap: 10px; } #charselect .cs-acts .csb { flex: 1; } #charselect .cs-acts .csb:last-child { flex: 1.4; }
#charselect .cs-in-txt { width: 100%; height: 48px; padding: 0 14px; border: 2px solid #c9953a; border-radius: 8px; background: #fffaf0; font: 600 18px 'Sarabun', sans-serif; color: #3b1d10; }
#charselect .cs-err { min-height: 20px; font-size: 14px; font-weight: 600; color: #a02626; }
#charselect .cs-busy { opacity: .6; pointer-events: none; }
/* มือถือ: รายการแถวตามดีไซน์ */
#charselect .m-list { flex-grow: 1; min-height: 0; display: flex; flex-direction: column; gap: 6px; }
#charselect .mrow { flex: 1 1 0; min-height: 0; display: flex; overflow: hidden; border-radius: 8px; border: 2px solid #d2a85a; background: #fffaf0; box-shadow: 0 2px 0 #b78f4a66; padding: 0; text-align: left; }
#charselect .mrow.on { border: 3px solid #a02626; box-shadow: 0 0 0 2px #f0c24a, 0 0 14px #d8353a77; }
#charselect .mrow .mpic { position: relative; width: 72px; flex-shrink: 0; border-right: 2px solid #d2a85a; }
#charselect .mrow .mpic .rays { position: absolute; inset: 0; background: repeating-conic-gradient(from 0deg at 50% 82%, #ffffff40 0 8deg, #ffffff00 8deg 16deg); }
#charselect .mrow .mpic img.p { position: absolute; left: 50%; bottom: 4px; height: 56px; width: auto; transform: translateX(-50%); }
#charselect .mrow .mpic .tg { position: absolute; left: 4px; top: 4px; padding: 0 7px; border-radius: 999px; font: 700 10px 'Sarabun', sans-serif; border: 1px solid #c9953a; background: linear-gradient(#8a2a2a, #4a1014); color: #ffe9c0; }
#charselect .mrow.on .mpic .tg { border-color: #f0c24a; background: linear-gradient(#b02c2c, #5a1014); color: #fff1cf; }
#charselect .mrow .minf { flex-grow: 1; min-width: 0; padding: 4px 10px; display: flex; flex-direction: column; justify-content: center; gap: 1px; }
#charselect .mrow .minf .cs-n { font: 700 18px/1.2 'Pridi', serif; color: #3b1d10; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#charselect .mrow .minf .r { display: flex; align-items: center; gap: 6px; font: 700 12px 'Sarabun', sans-serif; color: #3b1d10; }
#charselect .mrow .minf .m { font: 500 12px 'Sarabun', sans-serif; color: #7a6746; }
#charselect .mrow .msel { align-self: center; margin-right: 8px; display: flex; align-items: center; gap: 3px; padding: 1px 8px 1px 4px; border-radius: 999px; background: #3a0a0e; border: 1px solid #f0c24a; color: #ffe9a8; font: 600 11px 'Sarabun', sans-serif; white-space: nowrap; } #charselect .mrow .msel img { width: 12px; height: 13px; }
#charselect .mrow.e { align-items: center; gap: 10px; padding: 0 12px; border: 2px dashed #b88a3a; background: rgba(255, 252, 240, .6); box-shadow: none; }
#charselect .mrow.e.on { border: 3px solid #a02626; }
#charselect .mrow.e .plusm { width: 46px; height: 47px; flex-shrink: 0; font-size: 28px; padding-bottom: 3px; }
#charselect .mrow.e .tt { display: flex; flex-direction: column; } #charselect .mrow.e .tt b { font: 700 17px 'Pridi', serif; color: #7d1a1c; } #charselect .mrow.e .tt small { font: 500 12px 'Sarabun', sans-serif; color: #7a6746; }
#charselect .mrow.l { align-items: center; gap: 10px; padding: 0 12px; border: 2px solid #cdb27a; background: repeating-linear-gradient(45deg, #ecdcb0 0 12px, #e4d1a0 12px 24px); box-shadow: none; }
#charselect .mrow.l.on { border: 3px solid #a02626; }
#charselect .mrow.l .tt { flex-grow: 1; display: flex; flex-direction: column; } #charselect .mrow.l .tt b { font: 700 16px 'Pridi', serif; color: #5a4420; } #charselect .mrow.l .tt small { font: 500 12px 'Sarabun', sans-serif; color: #6b5a3c; }
#charselect .mrow.l .pricechip { padding: 2px 12px 2px 8px; gap: 5px; } #charselect .mrow.l .pricechip span { font-size: 17px; }
#charselect .m-act { display: flex; flex-direction: column; gap: 2px; padding-top: 0; }
#charselect .m-act .two { display: flex; gap: 2px; } #charselect .m-act .two .csb { flex: 1 1 0; padding: 0 6px; }
@media (prefers-reduced-motion: no-preference) { #charselect .cs-card, #charselect .mrow { transition: box-shadow .15s, border-color .15s; } }
`;

type Modal = null | { kind: "unlock"; slot: number } | { kind: "rename"; slot: number; err: string } | { kind: "delete"; slot: number; err: string };

export function mountCharSelect(root: HTMLElement, d: CharSelectDeps) {
  if (!document.getElementById("charselect-css")) { const st = document.createElement("style"); st.id = "charselect-css"; st.textContent = CSS; document.head.appendChild(st); }
  let view: CharSlotsView | null = null, sel = 1, modal: Modal = null, busy = false;
  const mobile = (): boolean => innerWidth <= 860 || innerHeight <= 520;
  const slotOf = (n: number): SlotInfo | undefined => view?.slots.find((s) => s.slot === n);
  const usedCount = () => view?.slots.filter((s) => s.state === "filled").length ?? 0;

  // ---------- ส่วนประกอบ ----------
  const unlockInfo = (s: SlotInfo) => { const dd = unlockDecision(view!.unlocked, s.slot, view!.gold); const price = s.price ?? slotPrice(s.slot); return { dd, price, short: price - view!.gold }; };
  const noteOf = (s: SlotInfo): { text: string; color: string; label: string; off: boolean } => {
    const { dd, price } = unlockInfo(s);
    if (dd.ok) return { text: `เหลือทอง ${fmt(view!.gold - price)} หลังปลดล็อก`, color: "#1d6b35", label: "ปลดล็อกช่องนี้", off: false };
    if (s.slot !== view!.unlocked + 1) return { text: `ปลดล็อกช่อง ${view!.unlocked + 1} ก่อน`, color: "#a02626", label: "ยังปลดล็อกไม่ได้", off: true };
    if (!price) return { text: "ช่องนี้ยังไม่เปิดขาย", color: "#a02626", label: "ยังไม่เปิดขาย", off: true };
    return { text: `ขาดอีก ${fmt(Math.max(0, price - view!.gold))} ทอง`, color: "#a02626", label: "ทองไม่พอ", off: true };
  };
  const createNote = (): string => view!.ready || usedCount() === 0 ? "" : '<div class="cs-note" style="color:#a02626">ระบบหลายตัวละครกำลังเตรียมเปิดใช้งาน ยังสร้างตัวละครเพิ่มไม่ได้</div>';
  const canCreate = (): boolean => !!view && (view.ready || usedCount() === 0);
  const goldImg = (w: number, h: number) => { const n = Math.round((w + h) / 2) + 2; return `<img src="${GOLD}" alt="" style="width:${n}px;height:${n}px">`; };
  const priceChip = (n: number, w = 28, h = 23) => `<div class="pricechip">${goldImg(w, h)}<span>${fmt(n)}</span></div>`;
  const chipCls = (s: SlotInfo) => `<span class="chipc${s.cls && CLASS_TH[s.cls] ? "" : " none"}">${esc(clsText(s))}</span>`;
  const mapName = (s: SlotInfo) => esc(getMap(s.map).name);

  // การ์ดตัวละคร (PC)
  const card = (s: SlotInfo): string => {
    const on = s.slot === sel;
    if (s.state === "filled") return `<button type="button" class="cs-card${on ? " on" : ""}" data-pick="${s.slot}"><div class="sun cs-pic"><div class="rays" style="position:absolute;inset:0"></div><div class="shd"></div><img class="px p" src="${pic(s)}" alt="ตัวละคร ${esc(s.name)}"><span class="tag ${on ? "on" : "off"}">ช่อง ${s.slot}</span>${on ? `<span class="cs-sel"><img src="${U}check.png" alt="">เลือกอยู่</span>` : ""}</div><div class="cs-inf"><div class="cs-n">${esc(s.name)}</div><div class="r">${chipCls(s)}<span class="lv">Lv.${s.level}</span></div><div class="m">${mapName(s)}</div></div></button>`;
    if (s.state === "empty") return `<button type="button" class="cs-card cs-empty${on ? " on" : ""}" data-pick="${s.slot}"><span class="tag off">ช่อง ${s.slot}</span><div class="plusm">+</div><b>สร้างตัวละครใหม่</b><small>ช่องนี้ว่างอยู่</small></button>`;
    return `<button type="button" class="cs-card cs-lock${on ? " on" : ""}" data-pick="${s.slot}"><span class="tag lk">ช่อง ${s.slot}</span>${LOCK_SVG(64, 76)}<b>ช่องล็อกอยู่</b>${priceChip(s.price ?? slotPrice(s.slot))}<small>แตะเพื่อปลดล็อก</small></button>`;
  };

  // แผงขวา (PC)
  const sidePanel = (s: SlotInfo): string => {
    const head = `<div class="rib">${s.state === "filled" ? "ตัวละครที่เลือก" : s.state === "empty" ? "ช่องว่าง" : "ปลดล็อกช่อง"}</div>`;
    if (s.state === "filled") return `${head}<div class="sun cs-shot"><div class="rays"></div><div class="shd"></div><img class="px p" src="${pic(s)}" alt="${esc(s.name)}"></div>
      <div class="cs-who"><div class="nm">${esc(s.name)}</div><div class="cc"><span class="chipb red">${esc(clsText(s))}</span><span class="chipb cream">Lv.${s.level}</span></div></div>
      <div class="fbox"><div class="cs-row"><span>แมพล่าสุด</span><span>${mapName(s)}</span></div><hr><div class="cs-row"><span>เล่นล่าสุด</span><span>${esc(lastPlayedText(s.updatedAt, Date.now()) || "-")}</span></div></div>
      <div class="cs-spc"></div><div class="cs-act"><button type="button" class="csb g" style="min-height:60px;font-size:20px;letter-spacing:.06em" data-act="enter">เข้าเกม</button><div class="two"><button type="button" class="csb sm b" data-act="rename">เปลี่ยนชื่อ</button><button type="button" class="csb sm r" data-act="delete">ลบตัวละคร</button></div></div>`;
    if (s.state === "empty") return `${head}<div class="cs-shot e"><div class="plusm">+</div><b>ช่อง ${s.slot} ว่างอยู่</b></div>
      <div class="fbox tx">เลือกอาชีพที่ Lv.10 ได้อิสระ ตัวละครแต่ละตัวมีกระเป๋า สกิล และเบี้ยของตัวเอง ส่วนทองเป็นของบัญชี ใช้ร่วมกันทุกตัวละคร · ของจากร้านทองและบัตร VIP เป็นของตัวละครที่ซื้อ</div>${createNote()}
      <div class="cs-spc"></div><div class="cs-act"><button type="button" class="csb g" style="min-height:60px;font-size:20px;letter-spacing:.06em" data-act="create"${canCreate() ? "" : " disabled"}>สร้างตัวละคร</button></div>`;
    const n = noteOf(s), price = s.price ?? slotPrice(s.slot);
    return `${head}<div class="cs-shot l">${LOCK_SVG(76, 90)}<b>ช่องที่ ${s.slot} ยังล็อกอยู่</b></div>
      <div class="fbox tx">ปลดล็อกถาวร ใช้ได้ตลอดบัญชี ไม่หายเมื่อลบตัวละคร ต้องปลดล็อกทีละช่องตามลำดับ</div>
      <div class="fbox"><div class="cs-row"><span>ราคาปลดล็อก</span><span style="display:flex;align-items:center;gap:6px;font-size:20px;color:#7d1a1c">${goldImg(26, 21)}${fmt(price)}</span></div><hr><div class="cs-row"><span>ทองที่มี</span><span style="display:flex;align-items:center;gap:6px">${goldImg(24, 20)}${fmt(view!.gold)}</span></div></div>
      <div class="cs-note" style="color:${n.color}">${esc(n.text)}</div><div class="cs-spc"></div><div class="cs-act"><button type="button" class="csb g" style="min-height:60px;font-size:20px;letter-spacing:.06em" data-act="unlock"${n.off ? " disabled" : ""}>${esc(n.label)}</button></div>`;
  };

  // แถวตัวละคร (มือถือ)
  const mrow = (s: SlotInfo): string => {
    const on = s.slot === sel;
    if (s.state === "filled") return `<button type="button" class="mrow${on ? " on" : ""}" data-pick="${s.slot}"><div class="sun mpic"><div class="rays"></div><img class="px p" src="${pic(s)}" alt=""><span class="tg">ช่อง ${s.slot}</span></div><div class="minf"><div class="cs-n">${esc(s.name)}</div><div class="r">${chipCls(s)}Lv.${s.level}</div><div class="m">${mapName(s)}</div></div>${on ? `<div class="msel"><img src="${U}check.png" alt="">เลือกอยู่</div>` : ""}</button>`;
    if (s.state === "empty") return `<button type="button" class="mrow e${on ? " on" : ""}" data-pick="${s.slot}"><div class="plusm">+</div><div class="tt"><b>สร้างตัวละครใหม่</b><small>ช่อง ${s.slot} ว่างอยู่</small></div></button>`;
    return `<button type="button" class="mrow l${on ? " on" : ""}" data-pick="${s.slot}">${LOCK_SVG(34, 40)}<div class="tt"><b>ช่อง ${s.slot} ล็อกอยู่</b><small>แตะเพื่อปลดล็อก</small></div><div class="pricechip">${goldImg(22, 18)}<span>${fmt(s.price ?? slotPrice(s.slot))}</span></div></button>`;
  };

  const modalHtml = (): string => {
    if (!modal || !view) return "";
    const s = slotOf(modal.slot); if (!s) return "";
    const close = `<button type="button" class="cs-dx" data-act="mclose" aria-label="ปิด"><img class="px" src="${CLOSE}" alt=""></button>`;
    if (modal.kind === "unlock") {
      const { price } = unlockInfo(s);
      return `<div class="cs-ov" data-ov><div class="cs-dlg"><div class="cs-dh"><b>ปลดล็อกช่องตัวละคร</b>${close}</div>
        <div class="cs-db"><div class="cs-uh"><div class="ic">${LOCK_SVG(46, 52)}</div><div><b>ช่องตัวละครที่ ${s.slot}</b><span>เก็บตัวละครเพิ่มได้อีก 1 ตัว ปลดล็อกถาวร</span></div></div>
        <div class="cs-calc"><div class="r"><span>ทองที่มีตอนนี้</span><span><img src="${GOLD}" alt="">${fmt(view.gold)}</span></div><div class="r"><span>ราคาปลดล็อก</span><span style="color:#a02626"><img src="${GOLD}" alt="">− ${fmt(price)}</span></div><hr><div class="r"><span style="font-weight:700;color:#3b1d10">ทองคงเหลือ</span><span style="font-size:24px;color:#1d6b35"><img src="${GOLD}" alt="" style="width:30px">${fmt(view.gold - price)}</span></div></div>
        <div class="cs-warn">ช่องที่ปลดล็อกแล้วไม่หายแม้ลบตัวละคร หลังซื้อแล้วไม่สามารถขอคืนทองได้</div><div class="cs-err" data-merr></div>
        <div class="cs-acts"><button type="button" class="csb sm b" data-act="mclose">ยกเลิก</button><button type="button" class="csb sm g" data-act="munlock">ยืนยันปลดล็อก</button></div></div></div></div>`;
    }
    const isDel = modal.kind === "delete";
    const delWait = isDel && view?.deleteReadyAt ? Math.max(0, view.deleteReadyAt - Date.now()) : 0;   // คูลดาวน์ลบ 3 ชม. ต่อบัญชี (server ตรวจอีกชั้น)
    return `<div class="cs-ov" data-ov><div class="cs-dlg"><div class="cs-dh"><b>${isDel ? "ลบตัวละคร" : "เปลี่ยนชื่อตัวละคร"}</b>${close}</div>
      <div class="cs-db">${isDel
        ? `<div class="cs-warn"><b>${esc(s.name)}</b> (${esc(clsText(s))} Lv.${s.level}) จะถูกลบถาวร รวมถึงของในกระเป๋า สกิล และอุปกรณ์ของตัวละครนี้ กู้คืนไม่ได้<br>ทองของบัญชีและช่องที่ปลดล็อกไว้ไม่หาย พิมพ์ชื่อตัวละครเพื่อยืนยัน</div><input class="cs-in-txt" data-mtxt placeholder="${esc(s.name)}" autocomplete="off" maxlength="16">`
        : `<div class="cs-warn">ชื่อ 2–16 ตัว ใช้ได้เฉพาะตัวอักษร ตัวเลข และ _ · ห้ามซ้ำกับผู้อื่น</div><input class="cs-in-txt" data-mtxt value="${esc(s.name)}" autocomplete="off" maxlength="16">
        ${s.clash ? `<div class="cs-warn" style="color:#a02626">ชื่อนี้ซ้ำกับตัวละครของผู้เล่นอื่น จึงเข้าเกมด้วยตัวนี้ไม่ได้ · เปลี่ยนชื่อตัวนี้ฟรี</div>` : `<div class="cs-calc"><div class="r"><span>ค่าเปลี่ยนชื่อ</span><span style="color:#a02626"><img src="${GOLD}" alt="">${fmt(CHAR_RENAME_COST)}</span></div><div class="r"><span>ทองที่มี</span><span style="${view.gold < CHAR_RENAME_COST ? "color:#a02626" : ""}"><img src="${GOLD}" alt="">${fmt(view.gold)}</span></div></div>`}`}
      ${delWait ? `<div class="cs-warn" style="color:#a02626">ลบตัวละครได้ทุก 3 ชม. ลบได้อีกครั้งใน ${cooldownText(delWait)}</div>` : ""}
      <div class="cs-err" data-merr>${esc(modal.err)}</div>
      <div class="cs-acts"><button type="button" class="csb sm b" data-act="mclose">ยกเลิก</button><button type="button" class="csb sm ${isDel ? "r" : "g"}" data-act="${isDel ? "mdelete" : "mrename"}"${delWait ? " disabled" : ""}>${isDel ? "ลบตัวละคร" : (s.clash ? "เปลี่ยนชื่อ (ฟรี)" : `จ่าย ${CHAR_RENAME_COST} ทอง · เปลี่ยนชื่อ`)}</button></div></div></div></div>`;
  };

  // ---------- วาดหน้า ----------
  rerender = () => { if (!root.hidden) render(); };   // ภาพอาชีพที่เปลี่ยนสีทำเสร็จแล้ววาดใหม่
  function layout(m: boolean) {
    const wrap = root.querySelector<HTMLElement>(".cs-wrap"), box = root.querySelector<HTMLElement>(".cs-box");
    if (!wrap || !box) return;
    const w = m ? 390 : 1440, h = m ? 844 : 900, vw = innerWidth, vh = innerHeight;
    // จอเตี้ย (มือถือแนวนอน): ขนาดจริง 1:1 เลื่อนแนวตั้งดูได้ · อื่น ๆ ย่อ/ขยายให้พอดีจอ
    const sc = m && vh <= 520 ? Math.min(1, vw / w) : Math.max(0.3, Math.min(vw / w, vh / h, m ? 1.6 : 1.25));
    wrap.style.width = `${w * sc}px`; wrap.style.height = `${h * sc}px`;
    box.style.width = `${w}px`; box.style.height = `${h}px`; box.style.transform = `scale(${sc})`;
  }
  function render() {
    if (!view) return;
    const m = mobile();
    root.classList.toggle("m", m);
    const s = slotOf(sel) ?? view.slots[0];
    sel = s.slot;
    let inner: string;
    if (!m) {
      const head = `<div style="display:flex;align-items:center;gap:14px"><div class="plq" style="flex-grow:1;min-width:0;min-height:56px;display:flex;align-items:center;gap:16px;padding:0 4px"><h1 style="margin:0;font:600 26px/1.15 'Pridi',serif;color:#ffe9a8;text-shadow:0 2px 0 #2a0508,0 0 8px #0008;white-space:nowrap">เลือกตัวละคร</h1><span style="font:500 14px 'Sarabun',sans-serif;color:#f4dc9a;text-shadow:0 1px 0 #2a0508;white-space:nowrap">ใช้ช่องแล้ว ${usedCount()} จาก ${view.unlocked} · ปลดล็อกได้สูงสุด ${CHAR_SLOT_MAX} ช่อง</span></div>
        <div class="goldchip"><img src="${GOLD}" alt="" style="width:34px;height:34px"><b>${fmt(view.gold)}</b><button type="button" class="csb sm g" data-act="topup" style="min-height:36px;padding:0 6px">เติมทอง</button></div><button type="button" class="csb sm b" data-act="logout">ออกจากระบบ</button></div>`;
      inner = `<div class="cs-box"><div class="cs-tex" style="display:none"></div><div class="csg cs-in${busy ? " cs-busy" : ""}" style="left:32px;top:62px;width:1376px;height:776px;padding:12px 24px 22px;gap:16px">${head}<div style="display:flex;gap:20px;flex-grow:1;min-height:0"><div class="cs-grid">${view.slots.map(card).join("")}</div><div class="fsq cs-side">${sidePanel(s)}</div></div></div></div>`;
    } else {
      const head = `<div class="plq" style="min-height:48px;display:flex;align-items:center;justify-content:center"><h1 style="margin:0;font:600 21px/1.15 'Pridi',serif;color:#ffe9a8;text-shadow:0 2px 0 #2a0508,0 0 8px #0008">เลือกตัวละคร</h1></div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px"><div class="goldchip" style="padding:3px 5px 3px 10px;gap:6px"><img src="${GOLD}" alt="" style="width:28px;height:28px"><b style="font-size:17px">${fmt(view.gold)}</b><button type="button" class="csb sm g" data-act="topup" style="min-height:30px;padding:0 2px;font-size:12px;border-width:9px;border-image-width:9px">เติมทอง</button></div><div style="font:600 12px 'Sarabun',sans-serif;color:#6b5a3c;text-align:right">ใช้ช่อง ${usedCount()} จาก ${view.unlocked}<br>ปลดล็อกได้สูงสุด ${CHAR_SLOT_MAX}</div></div>`;
      const filled = s.state === "filled", n = s.state === "locked" ? noteOf(s) : null;
      const primary = filled ? `<button type="button" class="csb g" style="min-height:54px;font-size:19px;letter-spacing:.06em" data-act="enter">เข้าเกม</button>`
        : s.state === "empty" ? `<button type="button" class="csb g" style="min-height:54px;font-size:19px;letter-spacing:.06em" data-act="create"${canCreate() ? "" : " disabled"}>สร้างตัวละคร</button>`
        : `<button type="button" class="csb g" style="min-height:54px;font-size:19px" data-act="unlock"${n!.off ? " disabled" : ""}>${esc(n!.label)}</button>`;
      const note = s.state === "empty" ? createNote() : n ? `<div class="cs-note" style="color:${n.color};text-align:center;margin:0">${esc(n.text)}</div>` : "";
      inner = `<div class="cs-box"><div class="csg cs-in${busy ? " cs-busy" : ""}" style="left:6px;top:76px;width:378px;height:756px;padding:6px 8px 14px;gap:8px">${head}<div class="m-list">${view.slots.map(mrow).join("")}</div>${note}<div class="m-act">${primary}<div class="two"><button type="button" class="csb sm b" data-act="rename"${filled ? "" : " disabled"}>เปลี่ยนชื่อ</button><button type="button" class="csb sm r" data-act="delete"${filled ? "" : " disabled"}>ลบตัวละคร</button><button type="button" class="csb sm b" data-act="logout">ออกจากระบบ</button></div></div></div></div>`;
    }
    const old = root.querySelector<HTMLInputElement>("[data-mtxt]"), keep = old && modal ? { v: old.value, focus: document.activeElement === old } : null;   // วาดใหม่ระหว่างพิมพ์ (ภาพเปลี่ยนสีเสร็จ ฯลฯ): คงข้อความ/โฟกัสเดิม
    root.innerHTML = `<div class="cs-tex"></div><div class="cs-wrap">${inner}</div>${modalHtml()}`;
    layout(m);
    const t = root.querySelector<HTMLInputElement>("[data-mtxt]");
    if (t && keep) { t.value = keep.v; if (keep.focus) t.focus(); }
    else if (t) { t.focus(); t.select?.(); }
  }
  // เปลี่ยนขนาดจอ: วาดใหม่ทั้งหน้าเฉพาะตอนสลับแบบคอม↔มือถือ · นอกนั้นแค่ย่อ/ขยาย — มือถือแป้นพิมพ์เด้งขึ้นตอนแตะช่องชื่อ = resize
  // ถ้าวาดใหม่ ช่องกรอกถูกสร้างใหม่ (ข้อความที่พิมพ์หาย + โฟกัสใหม่ แป้นพิมพ์ปิด/เปิดวน) → เปลี่ยนชื่อ/ยืนยันลบในมือถือไม่ได้
  addEventListener("resize", () => { if (root.hidden) return; const m = mobile(); if (m === root.classList.contains("m")) layout(m); else render(); });

  const setErr = (t: string) => { if (modal && "err" in modal) modal.err = t; const e = root.querySelector("[data-merr]"); if (e) e.textContent = t; };
  async function run<T>(f: () => Promise<T>): Promise<T | undefined> { if (busy) return undefined; busy = true; root.querySelector(".cs-in")?.classList.add("cs-busy"); try { return await f(); } finally { busy = false; root.querySelector(".cs-in")?.classList.remove("cs-busy"); } }
  const apply = (v: CharSlotsView | undefined) => { if (v) view = v; };

  root.addEventListener("click", async (e) => {
    const t = e.target as HTMLElement;
    if (t.matches("[data-ov]")) { modal = null; render(); return; }
    const pick = t.closest<HTMLElement>("[data-pick]");
    if (pick) { sel = Number(pick.dataset.pick); render(); return; }
    const act = t.closest<HTMLElement>("[data-act]")?.dataset.act;
    if (!act || !view) return;
    const s = slotOf(sel);
    if (act === "logout") { d.logout(); return; }
    if (act === "topup") { d.toast("เติมทองได้ในเกม: ตั้งค่า → เติมเงิน / ร้านพิเศษ"); return; }
    if (act === "mclose") { modal = null; render(); return; }
    if (!s) return;
    if (act === "enter" && s.state === "filled" && s.clash) { modal = { kind: "rename", slot: s.slot, err: "" }; render(); return; }   // ชื่อชน: เปิดหน้าเปลี่ยนชื่อ (ฟรี) แทน
    if (act === "enter" && s.state === "filled") { await run(() => d.enter(s)); return; }
    if (act === "create" && s.state === "empty" && canCreate()) { d.create(s.slot); return; }
    if (act === "unlock" && s.state === "locked") { if (!noteOf(s).off) { modal = { kind: "unlock", slot: s.slot }; render(); } return; }
    if (act === "rename" && s.state === "filled") { modal = { kind: "rename", slot: s.slot, err: "" }; render(); return; }
    if (act === "delete" && s.state === "filled") { modal = { kind: "delete", slot: s.slot, err: "" }; render(); return; }
    if (!modal) return;
    const txt = root.querySelector<HTMLInputElement>("[data-mtxt]")?.value.trim() ?? "";
    if (act === "munlock") {
      const r = await run(() => d.call("unlock", { slot: modal!.slot }));
      if (!r) return;
      if (!r.ok) { setErr(r.body.error ?? "ปลดล็อกไม่สำเร็จ"); return; }
      apply(r.body.view); modal = null; sel = s.slot; render(); d.toast(`ปลดล็อกช่อง ${s.slot} แล้ว`);
    } else if (act === "mrename") {
      if (txt === s.name) { modal = null; render(); return; }   // ชื่อเดิม ไม่เสียทอง
      if (!s.clash && view.gold < CHAR_RENAME_COST) { setErr(`ทองไม่พอ (ต้องใช้ ${CHAR_RENAME_COST} ทอง)`); return; }
      const r = await run(() => d.call("rename", { slot: modal!.slot, name: txt }));
      if (!r) return;
      if (!r.ok) { setErr(r.body.error ?? "เปลี่ยนชื่อไม่สำเร็จ"); return; }
      apply(r.body.view); modal = null; render(); d.toast(s.clash ? "เปลี่ยนชื่อแล้ว (ฟรี) · กดเข้าเกมได้เลย" : `เปลี่ยนชื่อแล้ว (−${CHAR_RENAME_COST} ทอง)`);
    } else if (act === "mdelete") {
      if (txt.toLowerCase() !== (s.name ?? "").toLowerCase()) { setErr("ชื่อที่พิมพ์ไม่ตรงกับชื่อตัวละคร"); return; }
      const r = await run(() => d.call("delete", { slot: modal!.slot }));
      if (!r) return;
      if (!r.ok) { setErr(r.body.error ?? "ลบไม่สำเร็จ"); return; }
      apply(r.body.view); modal = null; sel = view!.slots.find((x) => x.state === "filled")?.slot ?? 1; render(); d.toast("ลบตัวละครแล้ว");
    }
  });
  root.addEventListener("keydown", (e) => { if (e.key === "Escape" && modal) { modal = null; render(); } if (e.key === "Enter" && modal && (e.target as HTMLElement).matches("[data-mtxt]")) { e.preventDefault(); root.querySelector<HTMLElement>(".cs-acts .csb:last-child")?.click(); } });

  return {
    /** แสดงหน้า (selectSlot = ช่องที่เลือกเริ่มต้น · ไม่ใส่ = ช่องที่เล่นอยู่/ช่องแรกที่มีตัวละคร) */
    show(v: CharSlotsView, selectSlot?: number) {
      view = v; modal = null;
      sel = selectSlot ?? ((v.active || v.slots.find((s) => s.state === "filled")?.slot) || 1);
      root.hidden = false; render();
    },
    hide() { root.hidden = true; },
    view: () => view,
    refresh(v: CharSlotsView) { view = v; render(); },
  };
}
