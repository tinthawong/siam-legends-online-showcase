// หน้าโปรไฟล์ผู้เล่น — ตามต้นแบบ siam_profile.html (2026-10-19): การ์ดชื่อ + ถูกใจ · ตัวละครหมุนได้ล้อมด้วยช่องอุปกรณ์ · พลังรบ/อันดับ/วันที่เล่น · สัตว์เลี้ยง · ชุดแฟชั่น · กระซิบ/ปาร์ตี้/เพื่อน
// เปิดด้วยเหตุการณ์ "open-profile" {name} (เมนูชื่อผู้เล่น) · ข้อมูลจาก server (profile_get → profile_view.v2) · ที่นี่แค่แสดงผลและส่งคำสั่ง
// แตะช่องอุปกรณ์ = เทียบกับชิ้นที่เราสวมช่องเดียวกัน (ขอโปรไฟล์ตัวเองเพิ่มอีกครั้ง) · ถูกใจ = ระบบหัวใจเดียวกับหน้าอันดับ (rank_heart สัปดาห์ละครั้งต่อคน · ผู้ส่งเลเวล 30 ขึ้นไป)
// CSS ยกจากต้นแบบ ขอบเขตใต้ #pf-ov.pq-ov และทุกคลาสขึ้นต้น pq- (กันชนคลาสกลางของ index.html)
import { titlePlateHtml } from "./titlePlate";   // ฉายาบอสดันเจี้ยน (ป้ายภาพ)
import { classNameOf } from "../../../shared/classNames";
import { petSheetOf } from "../../../shared/petConfig";
import { isClassId } from "../../../shared/classConfig";
import { ITEMS, slotIcon } from "../../../shared/items";
import { WEAPON_SKINS, wingByKind } from "../../../shared/mallConfig";
import { QUALITY_GLOW } from "../../../shared/gearRoll";
import { PROFILE_NAME_MAX, type ProfileErrorCode } from "../../../shared/profileConfig";
import PETS from "../../../shared/data/pets.json";
import type { Look } from "../../../shared/appearance";
import type { ChatClientMsg, ChatServerMsg, ProfileEquipSlot, ProfileView } from "../../../shared/protocol";
import { recolorCellData, recolorSprite } from "../recolor";
import { CLASS_ANIMS_URL } from "../classSprites/host";
import { pickAnim, sideOfDir } from "../classSprites/poses";
import { classKey, type ClassAnimsFile } from "../classSprites/types";
import { variantOf } from "../classSprites/variant";
import type { ClassId } from "../../../shared/classConfig";
import { attachItemTooltip } from "./itemTooltipHook";
import { isTwoHanded } from "../../../shared/equipment";
import { IDLE_FPS, animSource, idleDirs, idleFrameUrl, idleFrames } from "../sprites";
import { WING_GEOM as WG, wingArt, type WingKind } from "../costumeWings";
import { GACHA_DIR_ANG, gachaWingSheet, isGachaWingKind } from "../gachaWings";
import { spwColorOf, spwIcon, type SpwColor, sw2ColorOf, sw2Icon, type Sw2Color } from "../../../shared/spassWing";
import { SpwPainter, drawSpwOn } from "../spassWingFx";
import { Sw2Painter, drawSw2On } from "../spassWing2Fx";
import { AURA_GEOM as AG, AuraPainter, type AuraKind } from "../blueAura";
import { PAD as WPAD, WeaponFx } from "../weaponSkin/weaponFx";
import { previewWeaponFrameAt } from "../weaponSkin/layer";

export interface ProfileUiDeps { send(m: ChatClientMsg): boolean; toast(text: string): void; whisper(name: string): void; /** ชื่อตัวละครของเรา (ขอโปรไฟล์ตัวเองไว้เทียบอุปกรณ์) */ myName?: string }
const ERR: Record<ProfileErrorCode, string> = { DISABLED: "ระบบโปรไฟล์ยังไม่เปิด", BAD_REQUEST: "ชื่อไม่ถูกต้อง", NOT_FOUND: "ไม่พบตัวละครนี้", RATE_LIMITED: "เปิดโปรไฟล์ถี่เกินไป รอสักครู่", BUSY: "ระบบไม่ว่าง ลองใหม่อีกครั้ง", HEART_SELF: "ถูกใจตัวเองไม่ได้", HEART_DONE: "สัปดาห์นี้ถูกใจผู้เล่นคนนี้แล้ว", HEART_LOW_LEVEL: "ต้องมีเลเวล 30 ขึ้นไปจึงจะถูกใจได้" };
const DIRS = ["south", "south-east", "east", "north-east", "north", "north-west", "west", "south-west"];
const RC = ["#d3b97f", QUALITY_GLOW[1] ?? "#3b9a4a", QUALITY_GLOW[2] ?? "#3a7bd5", QUALITY_GLOW[3] ?? "#8a4fc7", QUALITY_GLOW[4] ?? "#e8a020", QUALITY_GLOW[5] ?? "#d23a4a"];
/** ช่องรอบตัวละคร: ซ้าย (หัว/ชุด/ผ้าคลุม) + สัตว์เลี้ยง · ขวา (อาวุธ/โล่/รองเท้า/เครื่องประดับ) */
const LEFT = ["head_top", "armor", "garment", "shoes"], RIGHT = ["weapon", "shield", "acc1", "acc2"];
const esc = (s: string | null | undefined) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const num = (n: number) => n.toLocaleString("en-US");
const clsName = (c: string | null) => (c && isClassId(c) ? classNameOf(c) : "ยังไม่มีอาชีพ");
const ago = (at: number, now = Date.now()): string => {
  if (!at) return "";
  const m = Math.max(0, Math.floor((now - at) / 60_000)); if (m < 1) return "เมื่อกี้"; if (m < 60) return `${m} นาทีที่แล้ว`;
  const h = Math.floor(m / 60); if (h < 24) return `${h} ชั่วโมงที่แล้ว`; return `${Math.floor(h / 24)} วันที่แล้ว`;
};
function icon(item: string): string {
  const si = slotIcon(ITEMS[item]);
  return si.iconUrl ? `<img src="${si.iconUrl}"${si.iconSrcset ? ` srcset="${si.iconSrcset}"` : ""} alt="" draggable="false"${si.pixel ? ' style="image-rendering:pixelated"' : ""}>` : `<span style="font-size:10px;font-weight:700">${esc(ITEMS[item]?.name ?? item)}</span>`;
}
// ---------- สไปรต์รายอาชีพ (ท่ายืน) · โหลดไฟล์ข้อมูล/แผ่นภาพครั้งเดียวต่อหน้า ----------
let animsP: Promise<ClassAnimsFile | null> | null = null;
const sheets = new Map<string, Promise<HTMLImageElement>>();
const loadImg = (url: string) => { let p = sheets.get(url); if (!p) { p = new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = `/${url}`; }); sheets.set(url, p); } return p; };
async function classIdleFrames(cls: ClassId, look: Look, dir: string): Promise<{ frames: HTMLCanvasElement[]; flip: boolean; ms: number; cells: [number, number][]; mask: string } | null> {
  animsP ??= fetch(`/${CLASS_ANIMS_URL}`).then((r) => (r.ok ? r.json() as Promise<ClassAnimsFile> : null)).catch(() => null);
  const file = await animsP, key = classKey(cls, look.gender), cfg = file?.classes[key];
  if (!file || !cfg) return null;
  const pk = pickAnim(cfg, "idle", dir, sideOfDir(dir, "right"));
  if (!pk) return null;
  const img = await loadImg(cfg.sheet), recol = !!variantOf(look), out: HTMLCanvasElement[] = [], cells: [number, number][] = [];
  for (let i = 0; i < pk.leaf.frames; i++) {
    const idx = pk.leaf.row * cfg.columns + i, cv = document.createElement("canvas"); cv.width = cfg.cell; cv.height = cfg.cell;
    const g = cv.getContext("2d", { willReadFrequently: recol })!;
    g.drawImage(img, (idx % cfg.columns) * cfg.cell, Math.floor(idx / cfg.columns) * cfg.cell, cfg.cell, cfg.cell, 0, 0, cfg.cell, cfg.cell);
    if (recol) { const d = g.getImageData(0, 0, cfg.cell, cfg.cell); recolorCellData(d, look, key === "twinblade_f"); g.putImageData(d, 0, 0); }
    out.push(cv); cells.push([(idx % cfg.columns) * cfg.cell, Math.floor(idx / cfg.columns) * cfg.cell]);
  }
  return { frames: out, flip: pk.flip, ms: pk.leaf.frameMs || file.timing.idleFrameMs, cells, mask: cfg.sheet.replace(/\.png$/, "-wmask.png") };
}
const petSprite = (kind: string, z: number) => {
  const sp = (PETS as { id: string; sprite: string }[]).find((p) => p.id === kind)?.sprite ?? "elephant";
  const sh = petSheetOf(sp), F = sh.frame, zz = (44 * z) / F;   // ขนาดเฟรมต่อสัตว์ (ลิง 48 · ปลาตะเพียนทอง 88 แผ่น 9×11)
  return `<div class="pq-petspr" style="--pw:${44 * z}px;width:${44 * z}px;height:${44 * z}px;background-image:url(/sprites/pets/${sp}/sheet.png);background-size:${F * sh.cols * zz}px ${F * sh.rows * zz}px;background-position:0 ${-44 * z * sh.idleSouthRow}px${sh.scale !== 1 ? ";image-rendering:auto" : ""}"></div>`;
};

const SPRITE = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<symbol id="pq-g-rot" viewBox="0 0 24 24"><path d="M20 12a8 8 0 1 1-2.400-5.700M20 4v5h-5" fill="none" stroke="#6b2a14" stroke-width="2.500" stroke-linecap="round" stroke-linejoin="round"/></symbol>
<symbol id="pq-g-heart" viewBox="0 0 24 24"><path d="M12 21s-8-5.500-8-11a4.500 4.500 0 0 1 8-2.800A4.500 4.500 0 0 1 20 10c0 5.500-8 11-8 11z" fill="currentColor"/></symbol>
<symbol id="pq-g-crown" viewBox="0 0 24 24"><path d="M3 18l-1-11 5 4 5-7 5 7 5-4-1 11z" fill="#e8b84a" stroke="#7a4a12" stroke-width="1.500" stroke-linejoin="round"/></symbol>
<symbol id="pq-g-chat" viewBox="0 0 24 24"><path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-8l-5 4v-4H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z" fill="currentColor"/></symbol>
<symbol id="pq-g-party" viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.500" fill="currentColor"/><circle cx="17" cy="9" r="3" fill="currentColor"/><path d="M2 20c0-4 3-6 7-6s7 2 7 6zM15 14c4 0 7 1.500 7 5h-5" fill="currentColor"/></symbol>
<symbol id="pq-g-add" viewBox="0 0 24 24"><circle cx="10" cy="8" r="4" fill="currentColor"/><path d="M2 21c0-4.500 3-7 8-7s8 2.500 8 7zM19 5v6M16 8h6" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></symbol>
<symbol id="pq-g-pet" viewBox="0 0 64 64"><ellipse cx="32" cy="38" rx="18" ry="16" fill="#f2e2c8" stroke="#5a3a1a" stroke-width="3"/><path d="M26 10c2 6 2 10 0 14M38 10c-2 6-2 10 0 14" stroke="#4aa84a" stroke-width="4" stroke-linecap="round" fill="none"/><circle cx="25" cy="38" r="2.500" fill="#3a1d12"/><circle cx="39" cy="38" r="2.500" fill="#3a1d12"/></symbol>
</defs></svg>`;
const u = (n: string) => `<svg aria-hidden="true"><use href="#pq-g-${n}"/></svg>`;

const R = "#pf-ov.pq-ov";
const CSS = `
${R}{--cream:#f9eed1;--cream2:#f6ead0;--card:#fff8e6;--ink:#3a1d12;--ink2:#7a5a40;--tan:#c9a96a;--tan2:#b8935a;--rd:#7d1812;--rd2:#a5271f;--gold:#e8b84a;--gold2:#ffd97a;--goldd:#a67a22;--jade:#2f9a52;--jade2:#46c06c;color-scheme:light;
 --fh:Pridi,"Noto Serif Thai","Thonburi",Georgia,serif;--fb:Sarabun,"Noto Sans Thai",Tahoma,sans-serif;--c-leg:#e8a020;--c-epic:#3a7bd5;--c-mythic:#d23a4a;
 position:fixed;inset:0;z-index:1700;display:grid;place-items:center;padding:8px max(8px,env(safe-area-inset-left,0px));background:transparent;
 color:var(--ink);font:15px/1.45 var(--fb);-webkit-font-smoothing:antialiased;letter-spacing:.01em;text-align:left}
${R}[hidden]{display:none}
${R} *{box-sizing:border-box}
${R} button{margin:0;width:auto;min-width:0;max-width:none;height:auto;text-shadow:none;letter-spacing:normal;text-transform:none;-webkit-text-stroke:0;-webkit-tap-highlight-color:transparent;font-family:var(--fb)}
${R} button{font:inherit;color:inherit}
${R} .pq-stage{max-width:900px;margin:0 auto;position:relative}
${R} .pq-modal{--bw:72px;position:relative;border:var(--bw) solid transparent;filter:drop-shadow(0 10px 22px #0005);display:flex;flex-direction:column;height:min(640px,calc(100dvh - 84px));min-height:0}
${R} .pq-modal::after{content:"";position:absolute;inset:calc(-1*var(--bw));border:var(--bw) solid transparent;border-image:url(/ui/questbook2/frame.webp) 144 / var(--bw) round;pointer-events:none;z-index:5}
${R} .pq-in{position:relative;margin:calc(var(--bw)*-.5);border-radius:6px;background:var(--cream);overflow:hidden;flex:1;min-height:0;display:flex;flex-direction:column}
${R} .pq-hd{position:relative;flex:none;display:flex;align-items:center;gap:10px;padding:8px calc(var(--bw)*.62) 8px calc(var(--bw)*.62);min-height:56px;background:linear-gradient(180deg,#9a1c15,#7a130e);border-bottom:2px solid #5a0c08;box-shadow:inset 0 -2px 0 #c0392b55}
${R} .pq-ttl{font:700 26px/1 Pridi,serif;color:#fff3d0;text-shadow:0 2px 0 #4a0d09;white-space:nowrap}
${R} .pq-cur{margin-left:auto;display:flex;gap:8px;margin-right:46px}
${R} .pq-pill{display:inline-flex;align-items:center;gap:7px;padding:3px 16px 3px 10px;min-height:32px;border-radius:999px;background:#7a130e;border:2px solid #d8a14a;font:700 16px Pridi,serif;color:#fff3d0;font-variant-numeric:tabular-nums;box-shadow:inset 0 2px 4px #0006}
${R} .pq-pill svg,${R} .pq-pill .pq-ic{width:24px;height:24px;object-fit:contain;flex:none}
${R} .pq-x{z-index:6;position:absolute;right:calc(var(--bw)*.1);top:calc(var(--bw)*.08);width:40px;height:40px;border:0;padding:0;background:url(/ui/questbook2/close.webp) center/contain no-repeat;cursor:pointer;image-rendering:pixelated;filter:drop-shadow(0 3px 4px #0009);transition:transform .15s,filter .15s}
${R} .pq-x:hover{transform:scale(1.08) rotate(6deg);filter:brightness(1.15) drop-shadow(0 3px 4px #0009)}
@keyframes pqPulse{50%{transform:scale(1.25)}}
${R} .pq-btn{cursor:pointer;white-space:nowrap;border-radius:9px;padding:0 18px;min-height:36px;font:700 14.5px Pridi,serif;border:2px solid var(--goldd);display:inline-flex;align-items:center;justify-content:center;gap:6px;transition:.15s;background:linear-gradient(#fff6dc,#f0d48a);color:#6b2a14;box-shadow:0 2px 0 #a67a22aa}
${R} .pq-btn:hover{filter:brightness(1.06)}
${R} .pq-btn:active{transform:translateY(2px);box-shadow:none}
${R} .pq-btn.pq-pri{margin-left:auto;min-width:170px;min-height:40px;font-size:16px;border-color:var(--gold2);background:linear-gradient(#d23a2f,#8a1912);color:#fff3d0;box-shadow:0 3px 0 #3a0d09,0 0 14px #e8b84a55}
${R} .pq-btn[disabled]{cursor:not-allowed;filter:none;background:#e4d7b8;border-color:#cbb98c;color:#9a8a6a;box-shadow:none;transform:none}
${R} .pq-btn svg{width:16px;height:16px}
${R} button{font-family:var(--fb)}
${R} .pq-stage{max-width:880px}
${R} .pq-modal{height:min(640px,calc(100dvh - 84px))}
${R} .pq-ttl,${R} .pq-btn,${R} .pq-nm,${R} .pq-lk b,${R} .pq-sec h4,${R} .pq-cmp h5,${R} .pq-tg{font-family:var(--fh)}
${R} .pq-ttl{font-size:26px;line-height:1.35}
${R} .pq-cur{margin-right:46px}
${R} .pq-pg{flex:1;min-height:0;overflow-y:auto;padding:10px 16px 12px;display:grid;grid-template-columns:minmax(0,370px) minmax(0,1fr);grid-template-areas:"dl pl" "dl pe" "dl sx" "fa ct";grid-template-rows:auto auto auto auto;gap:10px 16px;align-content:start;background:linear-gradient(#f9eed1d0,#f9eed1d0),var(--cream) url(/ui/questbook2/paper.webp) 0 0/360px 360px;scrollbar-width:thin;scrollbar-color:#b08a55 #e6d2a2}
${R} .pq-box{border:2px solid #d3b97f;border-radius:12px;background:linear-gradient(#fff8e6,#f9eed1);padding:10px}
${R} .pq-dl{grid-area:dl;align-self:start;position:relative;border-radius:14px;border:2px solid var(--tan2);background:radial-gradient(90% 60% at 50% 45%,#fff6d8,#efd391 70%,#e0be78);padding:10px 8px 12px;display:grid;grid-template-columns:50px minmax(0,1fr) 50px;gap:6px;align-items:stretch}
${R} .pq-dl::before{content:"";position:absolute;inset:6px;border:1px dashed #b8935a88;border-radius:10px;pointer-events:none}
${R} .pq-col{display:flex;flex-direction:column;gap:10px;justify-content:flex-end;padding-bottom:8px}   /* ช่องอุปกรณ์เกาะกลุ่มรอบตัวละคร (ล่างแผง) (ผู้ใช้สั่ง 2026-10-25 · เดิม space-between ห่างเกิน) */
${R} .pq-col .pq-sl{flex:none;height:50px;aspect-ratio:auto}
${R} .pq-mid{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;min-height:0}
${R} .pq-mid .pq-ch{width:130px;height:186px;transition:transform .4s;filter:drop-shadow(0 5px 3px #5a3a1a55);margin-bottom:6px}
${R} .pq-mid .pq-pd{width:96px;height:14px;border-radius:50%;background:#7a4a1255;position:absolute;bottom:42px}
${R} .pq-rot{position:absolute;right:2px;top:0;width:34px;height:34px;border-radius:50%;border:2px solid var(--goldd);background:linear-gradient(#fff6dc,#f0d48a);cursor:pointer;display:grid;place-items:center;padding:0;box-shadow:0 2px 0 #a67a22aa}
${R} .pq-rot svg{width:19px;height:19px}
${R} .pq-lvb{position:absolute;left:2px;top:0;font:700 13px/1 var(--fh);color:#ffe9a8;background:linear-gradient(#a5271f,#7a130e);border:1.5px solid #ffd97a;border-radius:8px;padding:5px 9px}
${R} .pq-sl{position:relative;width:100%;aspect-ratio:1;border-radius:10px;border:2.5px solid #d3b97f;background:#fffdf3;display:grid;place-items:center;cursor:pointer;padding:0;transition:.15s;color:inherit}
${R} .pq-sl:hover{transform:translateY(-2px)}
${R} .pq-sl.pq-on{box-shadow:0 0 0 3px #a5271f66}
${R} .pq-sl svg{width:62%;height:62%}
${R} .pq-sl .pq-pl{position:absolute;right:-3px;bottom:-4px;font:700 10.5px/15px var(--fh);padding:0 5px;border-radius:6px;background:#3a2a1a;color:#ffe9a8}
${R} .pq-sl.pq-e{border-style:dashed;background:#f1e5c4aa;color:#a89a7c;font-size:10.5px;line-height:1.1;text-align:center;cursor:default}
${R} .pq-sl.pq-e:hover{transform:none}
${R} .pq-sl.pq-p{border-color:#a98bd8;background:#f3ecff}
${R} .pq-r2{border-color:var(--c-leg)}
${R} .pq-r3{border-color:var(--c-epic)}
${R} .pq-r4{border-color:var(--c-mythic)}
${R} .pq-plq{grid-area:pl;position:relative;border-radius:14px;border:2px solid #d8a14a;background:linear-gradient(180deg,#9a1c15,#6e100b);color:#fff3d0;padding:12px 14px;box-shadow:inset 0 0 0 2px #5a0c08,0 3px 0 #3a0d09;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 12px;align-items:center}
${R} .pq-nm{display:flex;align-items:center;gap:6px;font-size:24px;line-height:1.35;font-weight:700;color:#ffe9a8;text-shadow:0 2px 0 #3a0d09}
${R} .pq-nm svg{width:20px;height:20px;flex:none}
${R} .pq-tg{display:inline-block;font-size:13.5px;font-weight:700;color:#ffe9a8;letter-spacing:.02em}
${R} .pq-ln{grid-column:1;font-size:13.5px;line-height:1.55;color:#f3dcc0}
${R} .pq-ln b{color:#fff}
${R} .pq-bd{grid-column:1;display:flex;gap:6px;flex-wrap:wrap}
${R} .pq-bd span{font-size:12px;line-height:20px;padding:0 10px;border-radius:99px;border:1px solid #d8a14a88;background:#00000030;color:#f3dcc0}
${R} .pq-bd .pq-on{background:#2f7a45;border-color:#8fe0a8;color:#e4ffe8;font-weight:700}
${R} .pq-lk{grid-column:2;grid-row:1/5;display:flex;flex-direction:column;align-items:center;gap:6px}
${R} .pq-lk .pq-btn{min-height:42px;padding:0 18px;font-size:15px}
${R} .pq-lk .pq-btn.pq-liked{background:linear-gradient(#f4b8bd,#e08590);border-color:#a5271f;color:#7d1812}
${R} .pq-lk b{display:flex;align-items:center;gap:4px;font-size:17px;color:#ffb0a8}
${R} .pq-lk b svg{width:17px;height:17px}
${R} .pq-mid .pq-pt{position:absolute;left:2px;bottom:10px;width:54px;height:54px;filter:drop-shadow(0 3px 2px #5a3a1a55)}
@keyframes pqBob{50%{transform:translateY(-4px)}}
${R} .pq-petc{display:flex;align-items:center;gap:10px;padding:8px 12px;margin-bottom:8px;border:2px solid #a98bd8;border-radius:12px;background:linear-gradient(#f6f0ff,#e8dcfb)}
${R} .pq-petc .pq-pi{flex:none;width:46px;height:46px;border-radius:50%;background:#fff;border:2px solid #a98bd8;display:grid;place-items:center}
${R} .pq-petc .pq-pi svg{width:32px;height:32px}
${R} .pq-petc b{display:block;font:700 15px/1.4 var(--fh);color:#4a2a7a}
${R} .pq-petc small{display:block;font-size:12.5px;line-height:1.45;color:#6a5a8a}
${R} .pq-petc .pq-lv{margin-left:auto;flex:none;font:700 12px var(--fh);background:#6a3a9a;color:#fff;border-radius:8px;padding:2px 9px}
${R} .pq-mid .pq-ch{transform-box:fill-box;transform-origin:50% 100%;animation:pqBreathe 2.6s ease-in-out infinite}
@keyframes pqBreathe{0%,100%{transform:scale(1,1)}50%{transform:scale(1.025,.975) translateY(1px)}}
${R} .pq-mid .pq-pd{animation:pqShad 2.6s ease-in-out infinite}
@keyframes pqShad{50%{transform:scaleX(.94);opacity:.8}}
${R} .pq-mid .pq-pt{animation:pqHop 1.8s cubic-bezier(.3,.7,.4,1) infinite}
@keyframes pqHop{0%,55%,100%{transform:translateY(0) scale(1,1)}62%{transform:translateY(0) scale(1.08,.9)}75%{transform:translateY(-12px) scale(.96,1.05)}90%{transform:translateY(0) scale(1.06,.94)}}
${R} .pq-sl.pq-r4{animation:pqGlowr 2s ease-in-out infinite}
@keyframes pqGlowr{50%{box-shadow:0 0 10px #d23a4acc}}
${R} .pq-sl.pq-r3{animation:pqGlowb 2.6s ease-in-out infinite}
@keyframes pqGlowb{50%{box-shadow:0 0 8px #3a7bd5aa}}
${R} .pq-lk .pq-btn:not([disabled]):hover{animation:pqPop .3s}
@keyframes pqPop{50%{transform:scale(1.06)}}
${R} .pq-heartb{animation:pqBeat 1.4s infinite}
@keyframes pqBeat{0%,100%{transform:scale(1)}15%{transform:scale(1.25)}30%{transform:scale(1)}}
@media(prefers-reduced-motion:reduce){
${R} .pq-mid .pq-ch,${R} .pq-mid .pq-pd,${R} .pq-mid .pq-pt,${R} .pq-sl.pq-r3,${R} .pq-sl.pq-r4,${R} .pq-heartb{animation:none}
}
${R} .pq-cp{grid-area:cp}
${R} .pq-pe{grid-area:pe}
${R} .pq-fa{grid-area:fa}
${R} .pq-ct{grid-area:ct;align-self:end}
${R} .pq-fa{align-self:end}
${R} .pq-sx{grid-area:sx;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;align-content:start}
${R} .pq-sx div{border:1.5px solid #d3b97f;border-radius:10px;background:var(--card);padding:6px 10px;text-align:center}
${R} .pq-sx small{display:block;font-size:12px;color:var(--ink2);line-height:1.4}
${R} .pq-sx b{font:700 19px/1.4 var(--fh);color:var(--rd)}
${R} .pq-pe .pq-petc{margin-bottom:0}
${R} .pq-sec h4,${R} .pq-cap{margin:0 0 6px;font:700 15px/1.4 var(--fh);color:var(--rd)}
${R} .pq-cap small{font:500 12px var(--fb);color:var(--ink2);margin-left:8px}
${R} .pq-cmp{border:1.5px dashed var(--tan2);border-radius:10px;background:#fbf3dc99;padding:8px 12px;font-size:13.5px;line-height:1.6;min-height:92px}
${R} .pq-cmp h5{margin:0 0 3px;font:700 15px var(--fh);color:var(--rd)}
${R} .pq-cmp .pq-row{display:flex;justify-content:space-between;gap:10px}
${R} .pq-up{color:#2c8a3a;font-weight:700}
${R} .pq-dn{color:#b0281e;font-weight:700}
${R} .pq-cmp .pq-hint{color:var(--ink2)}
${R} .pq-fsg{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
${R} .pq-fsg .pq-sl{aspect-ratio:auto;height:56px}
${R} .pq-fsg .pq-sl.pq-has.pq-fic{display:flex;flex-direction:row;align-items:center;justify-content:flex-start;gap:6px;padding:0 6px;text-align:left;min-width:0}
${R} .pq-fsg .pq-sl.pq-has.pq-fic img{flex:none;width:40px;height:40px;object-fit:contain;image-rendering:pixelated}
${R} .pq-fsg .pq-sl.pq-has.pq-fic span{min-width:0;overflow:hidden;line-height:1.15}
${R} .pq-fsg .pq-sl.pq-has.pq-fic small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
${R} .pq-ct .pq-row3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
${R} .pq-ct .pq-btn{height:56px;min-height:56px;font-size:14.5px;padding:0 8px;gap:7px}
${R} .pq-ct .pq-btn svg{width:22px;height:22px;flex:none}
${R} .pq-btn.pq-pri{margin-left:0;min-width:0}
${R} .pq-btn.pq-bl{border-color:#2a5aa0;background:linear-gradient(#e2eefc,#a9c8f0);color:#173f78;box-shadow:0 2px 0 #3a6ab0}
${R} .pq-btn.pq-og{border-color:#a66010;background:linear-gradient(#ffeccb,#f5c36a);color:#6a3a05}
${R} .pq-btn.pq-gn{border-color:#2f7a45;background:linear-gradient(#e4f6d4,#b6e096);color:#1d5a2a;box-shadow:0 2px 0 #4c8a3a}
${R} .pq-btn[disabled]{background:#e4d7b8!important;color:#9a8a6a!important;border-color:#cbb98c!important;cursor:not-allowed}
@media(max-width:700px) and (min-height:521px){
${R} .pq-modal{--bw:48px;height:calc(100dvh - 76px)}
${R} .pq-hd{padding:8px calc(var(--bw)*.5);min-height:48px}
${R} .pq-ttl{font-size:19px}
${R} .pq-pg{display:flex;flex-direction:column;padding:10px 12px 12px;gap:10px}
${R} .pq-plq{order:1}
${R} .pq-dl{order:2}
${R} .pq-fa{order:3}
${R} .pq-pe{order:5}
${R} .pq-sx{order:6}
${R} .pq-ct{order:7}
${R} .pq-plq{grid-template-columns:1fr;padding:10px 12px}
${R} .pq-lk{grid-column:1;grid-row:auto;flex-direction:row;justify-content:space-between;width:100%}
${R} .pq-lk .pq-btn{flex:1}
${R} .pq-nm{font-size:21px}
${R} .pq-dl{grid-template-columns:46px minmax(0,1fr) 46px;padding:8px 6px 10px}
${R} .pq-col .pq-sl{height:46px}
${R} .pq-mid{min-height:0}
${R} .pq-mid .pq-ch{width:112px;height:160px}
${R} .pq-ct .pq-btn{flex-direction:column;font-size:13px;gap:3px;padding:0 4px;min-height:56px}
}
@media(max-height:520px){
${R} .pq-modal{--bw:36px;height:calc(100dvh - 48px)}
${R} .pq-hd{padding:3px calc(var(--bw)*.7);min-height:34px}
${R} .pq-ttl{font-size:16px;line-height:1.3}
${R} .pq-x{width:26px;height:26px}
${R} .pq-pg{grid-template-columns:230px minmax(0,1fr);padding:6px 10px 8px;gap:6px 10px}
${R} .pq-dl{grid-template-columns:34px minmax(0,1fr) 34px;gap:4px;padding:6px 5px}
${R} .pq-col{gap:4px}
${R} .pq-col .pq-sl{height:34px}
${R} .pq-mid{min-height:0}
${R} .pq-mid .pq-ch{width:70px;height:100px;margin-bottom:2px}
${R} .pq-mid .pq-pd{display:none}
${R} .pq-rot{width:24px;height:24px}
${R} .pq-rot svg{width:14px;height:14px}
${R} .pq-lvb{font-size:10.5px;padding:3px 6px}
${R} .pq-sl.pq-e{font-size:8px}
${R} .pq-sx{gap:4px}
${R} .pq-sx div{padding:2px 4px}
${R} .pq-sx small{font-size:10px}
${R} .pq-sx b{font-size:13px}
${R} .pq-mid .pq-pt{width:34px;height:34px;bottom:4px}
${R} .pq-petc{padding:4px 8px;margin-bottom:4px}
${R} .pq-petc .pq-pi{width:30px;height:30px}
${R} .pq-petc .pq-pi svg{width:22px;height:22px}
${R} .pq-petc b{font-size:13px}
${R} .pq-petc small{font-size:11px}
${R} .pq-sl .pq-pl{font-size:8.5px;line-height:12px;padding:0 3px}
${R} .pq-plq{padding:6px 10px;gap:1px 8px}
${R} .pq-nm{font-size:17px;line-height:1.3}
${R} .pq-tg{font-size:11.5px}
${R} .pq-ln{font-size:11.5px;line-height:1.35}
${R} .pq-bd span{font-size:10.5px;line-height:17px;padding:0 7px}
${R} .pq-lk .pq-btn{min-height:32px;padding:0 12px;font-size:13px}
${R} .pq-lk b{font-size:14px}
${R} .pq-cmp{padding:4px 8px;font-size:11.5px;line-height:1.4;min-height:0}
${R} .pq-cmp h5{font-size:12.5px}
${R} .pq-cap{font-size:13px;margin-bottom:3px}
${R} .pq-cap small{display:none}
${R} .pq-fsg{gap:5px}
${R} .pq-fsg .pq-sl{aspect-ratio:auto;height:36px}
${R} .pq-fsg .pq-sl.pq-has.pq-fic img{width:28px;height:28px}
${R} .pq-ct .pq-btn{height:36px;min-height:36px;font-size:12px;padding:0 4px;gap:3px}
${R} .pq-ct .pq-btn svg{width:16px;height:16px}
}
${R} .pq-stage{width:min(880px,100%);margin:0}
${R} .pq-modal{height:min(640px,calc(100dvh - 40px))}
${R} .pq-pg{grid-template-areas:"dl pl" "dl pe" "dl sx" "dl cp" "fa ct"}
${R} .pq-dl{align-self:stretch}
${R} .pq-mid{--chs:230px}
${R} .pq-stg{position:relative;width:var(--chs);height:var(--chs);margin-bottom:calc(var(--chs) * -.12)}   /* กรอบ 64 ช่อง: เท้าแถว 53 → เงา/สัตว์เลี้ยงวางที่ 82.8% */
${R} .pq-stg .pq-sh{position:absolute;left:27%;top:78.8%;width:46%;height:8%;border-radius:50%;background:#7a4a1255;animation:pqShad 2.6s ease-in-out infinite}
${R} .pq-mid .pq-ch{position:absolute;inset:0;width:auto;height:auto;margin:0;filter:drop-shadow(0 5px 3px #5a3a1a40)}
${R} .pq-mid .pq-ch canvas{width:100%;height:100%;image-rendering:pixelated;display:block;cursor:grab;touch-action:pan-y}
${R} .pq-mid .pq-ch canvas.pq-fl{transform:scaleX(-1)}
${R} .pq-dl .pq-col{position:relative;z-index:4}   /* ช่องอุปกรณ์อยู่เหนือปีก (ปีกใหญ่ล้นทับคอลัมน์ข้าง · เดิมเลือก .pq-mid .pq-sl ซึ่งไม่ตรงช่องจริง = ปีกบังภาพและบังเมาส์ ชี้ดูของไม่ได้) */
${R} .pq-mid .pq-ch canvas.pq-big{position:absolute;width:250%;height:200%;left:-75%;top:-65.625%;max-width:none}   /* ชุดแฟชั่น: ผ้าใบ 160×128 สเกลเดียวกับตัว 64 ช่อง · เท้า (80,95) ตรงเท้าเดิม (32,53) */
${R} .pq-mid .pq-pt{position:absolute;left:4%;top:auto;bottom:calc(17.2% - 6px);width:auto;height:auto;display:block;animation:none;z-index:1}   /* ยืนข้างตัวละคร เท้าบนเส้นเงาเดียวกัน */
${R} .pq-petspr{image-rendering:pixelated}
@keyframes pqPetBreath{to{background-position-x:calc(var(--pw) * -9)}}
${R} .pq-pt .pq-petspr,${R} .pq-pal .pq-petspr{animation:pqPetBreath 1.1s steps(9) infinite}   /* สัตว์เลี้ยงยืนหายใจ (แถว 9 ของแผ่นภาพ · 9 เฟรม) */
@media(prefers-reduced-motion:reduce){${R} .pq-pt .pq-petspr,${R} .pq-pal .pq-petspr{animation:none}}
${R} .pq-sl img{width:72%;height:72%;object-fit:contain}
${R} .pq-sl .pq-pl{z-index:1}
${R} .pq-fsg .pq-pal{border-color:#a98bd8;background:#f3ecff;gap:0}   /* สหาย = สัตว์เลี้ยงที่ออกอยู่ (ผู้ใช้สั่งย้ายจากช่องข้างตัวละคร) */
${R} .pq-fsg .pq-sl.pq-has{border-style:solid;background:#fffdf3;color:var(--ink);font:700 11px/1.2 var(--fh);flex-direction:column;gap:2px;padding:2px;text-align:center}
${R} .pq-fsg .pq-sl.pq-has small{font:500 9.5px var(--fb);color:var(--ink2)}
${R} .pq-blk{margin:0 0 4px;display:flex;justify-content:flex-end;gap:6px;align-items:center;font-size:12px;color:var(--ink2)}
${R} .pq-blk button{border:0;background:none;color:var(--ink2);text-decoration:underline;cursor:pointer;padding:0 2px;font-size:12px}
${R} .pq-blk button.pq-yes{color:var(--rd2);font-weight:700}
${R} .pq-load{display:grid;place-items:center;gap:10px;padding:60px 10px;color:var(--ink2)}
${R} .pq-spin{width:36px;height:36px;border-radius:50%;border:4px solid #e4d3a4;border-top-color:var(--rd2);animation:pqSpin 1s linear infinite}
@keyframes pqSpin{to{transform:rotate(360deg)}}
${R} .pq-toast{position:fixed;left:50%;bottom:22px;transform:translate(-50%,30px);background:#2a100d;border:2px solid var(--gold);color:var(--gold2);padding:10px 20px;border-radius:12px;font:600 15px var(--fh);opacity:0;transition:.35s;pointer-events:none;z-index:9;max-width:90vw;text-align:center}
${R} .pq-toast.pq-show{opacity:1;transform:translate(-50%,0)}
@media(max-width:700px) and (min-height:521px){${R} .pq-modal{height:calc(100dvh - 24px)} ${R} .pq-cp{order:4} ${R} .pq-fa,${R} .pq-cp,${R} .pq-ct{align-self:stretch} ${R} .pq-mid{--chs:180px}}
@media(max-height:520px){${R}{padding:4px} ${R} .pq-modal{height:calc(100dvh - 14px)} ${R} .pq-mid{--chs:110px} ${R} .pq-mid .pq-pt .pq-petspr{transform:scale(.6);transform-origin:50% 100%}}
`;

let cssIn = false;
const ensureCss = () => {
  if (cssIn) return; cssIn = true;
  const s = document.createElement("style"); s.id = "pq-css"; s.textContent = CSS; document.head.appendChild(s);
  const d = document.createElement("div"); d.innerHTML = SPRITE; document.body.appendChild(d.firstElementChild!);
};

export function createProfileWindow(d: ProfileUiDeps) {
  ensureCss();
  const ov = document.createElement("div"); ov.id = "pf-ov"; ov.className = "pq-ov"; ov.hidden = true; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "โปรไฟล์ผู้เล่น");
  document.body.appendChild(ov);
  const toastEl = document.createElement("div"); toastEl.className = "pq-toast"; toastEl.setAttribute("role", "status");
  let tt = 0;
  const toast = (t: string) => { toastEl.textContent = t; toastEl.classList.add("pq-show"); clearTimeout(tt); tt = window.setTimeout(() => toastEl.classList.remove("pq-show"), 2200); };
  let P: ProfileView | null = null, mine: ProfileView | null = null, loading = "", mineLoading = false, sel = "", view = 0, blockAsk = false, heartBusy = false, hideBusy = false;
  let frames: HTMLCanvasElement[] = [], fi = 0, animTimer = 0, canvas: HTMLCanvasElement | null = null;
  // ชุดแฟชั่นบนตัวละคร (ผู้ใช้ขอ 2026-10-19): ปีก + ออร่า + เอฟเฟกต์สกินอาวุธ วาดแบบเดียวกับในเกม/ร้านทอง · ผ้าใบใหญ่ 160×128 เท้าที่ (80,95)
  let cells: [number, number][] = [], wmask: string | null = null, raf = 0, lastT = -1;
  let cosKey = "", painter: AuraPainter | null = null, wfx: WeaponFx | null = null;
  const sc = document.createElement("canvas"); sc.width = sc.height = AG.CELL;
  const bc = document.createElement("canvas"); bc.width = AG.W; bc.height = AG.H;
  const fc = document.createElement("canvas"); fc.width = AG.W; fc.height = AG.H;
  const spwPainters = new Map<SpwColor, SpwPainter>();
  const sw2Painters = new Map<Sw2Color, Sw2Painter>();   // ปีกสายน้ำ (ฤดู 2): ปีก+ออร่า (ไม่มีน้ำ/ปล่อยพลังในโปรไฟล์)   // ปีก Siam Pass: ตัววาดเอฟเฟกต์ต่อสี (ภาพชุดเดียวกับในเกม)
  const wingImgs = new Map<string, HTMLImageElement>();
  const wingImg = (url: string) => { let im = wingImgs.get(url); if (!im) { im = new Image(); im.src = `/${url}`; wingImgs.set(url, im); } return im; };
  const AURA_KINDS: readonly string[] = ["crystal", "angel", "phoenix"];
  const costume = () => ({ wing: P?.v2?.wing?.kind ?? null, wskin: P?.v2?.wskin?.kind ?? null });
  const bigView = () => { const c = costume(); return !!(c.wing || c.wskin); };

  // ---------- ตัวละคร (ภาพ base + สีผม/ตาของเจ้าของ · หมุน 8 ทิศ) ----------
  const lookOf = (p: ProfileView): Look => ({ gender: (p.gender === "female" ? "female" : "male"), hair: p.hair, eyes: p.eyes } as Look);
  // มีอาชีพ = สไปรต์รายอาชีพ (ท่ายืนจาก class_anims.json · สีผม/ตาของเจ้าของ) · ไม่มีอาชีพ/โหลดไม่ได้ = ภาพ base เดิม · เท้าทั้งสองแบบอยู่แถว 53 ของกรอบ 64
  let loadTok = 0, flipNow = false, frameMs = 1000 / IDLE_FPS;
  function loadFrames() {
    clearInterval(animTimer); frames = []; fi = 0;
    if (!P) return;
    const tok = ++loadTok, look = lookOf(P), cls = P.cls;
    const start = (fs: HTMLCanvasElement[], flip: boolean, ms: number, cl: [number, number][] = [], mk: string | null = null) => {
      if (tok !== loadTok) return;
      frames = fs; flipNow = flip; frameMs = ms; fi = 0; cells = cl; wmask = mk;
      canvas?.classList.toggle("pq-fl", flip && !bigView()); draw();
      if (bigView() && !raf) { lastT = -1; const loop = () => { if (ov.hidden || !canvas?.isConnected) { raf = 0; return; } draw(); raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop); }
      clearInterval(animTimer);
      animTimer = window.setInterval(() => { if (ov.hidden || !frames.length) return; fi = (fi + 1) % frames.length; draw(); }, frameMs);
    };
    const base = () => {
      const src = animSource(idleDirs(look.gender), DIRS[view]);
      if (!src) return;
      const n = idleFrames(look.gender, src.dir), fs: HTMLCanvasElement[] = []; let loaded = 0;
      for (let i = 0; i < n; i++) {
        const img = new Image();
        img.onload = () => { fs[i] = recolorSprite(img, look); if (++loaded === n) start(fs, src.flip, 1000 / IDLE_FPS); };
        img.src = `/${idleFrameUrl(look.gender, src.dir, i)}`;
      }
    };
    if (cls && isClassId(cls)) void classIdleFrames(cls, look, DIRS[view]).then((r) => (r ? start(r.frames, r.flip, r.ms, r.cells, r.mask) : base())).catch(base);
    else base();
  }
  function draw() {
    const f = frames[fi % Math.max(1, frames.length)], g = canvas?.getContext("2d");
    if (!f || !g || !canvas) return;
    if (canvas.width !== 64) { drawBig(g, f); return; }
    g.clearRect(0, 0, 64, 64); g.drawImage(f, 0, 0, 64, 64);
  }
  /** ตัวละคร 64×64 (เท้าแถว 53) วางให้เท้าอยู่ที่ (x,y) · กลับซ้าย-ขวาตามทิศ */
  const charAt = (c: CanvasRenderingContext2D, f: HTMLCanvasElement, x: number, y: number) => {
    const L = Math.round(x - 32), T = Math.round(y - 53);
    c.save(); if (flipNow) { c.translate(L * 2 + 64, 0); c.scale(-1, 1); } c.drawImage(f, L, T); c.restore();
  };
  function drawBig(g: CanvasRenderingContext2D, f: HTMLCanvasElement) {
    const now = performance.now(), t = now / 1000, dt = lastT < 0 ? 0 : Math.min(0.05, (now - lastT) / 1000); lastT = now;
    const c = costume(), key = `${c.wing}|${c.wskin}`;
    if (key !== cosKey) { cosKey = key; painter = c.wing && AURA_KINDS.includes(c.wing) ? new AuraPainter(c.wing as AuraKind) : null; wfx = c.wskin ? new WeaponFx(c.wskin, 7) : null; }
    const FX = WG.FEET_X, FY = WG.FEET_Y, dir = DIRS[view];
    g.imageSmoothingEnabled = false; g.clearRect(0, 0, canvas!.width, canvas!.height);
    let wing: ((r: number) => void) | null = null, row = 0, gfront = false;
    const spc = spwColorOf(c.wing), s2c = sw2ColorOf(c.wing);
    if (s2c) {   // ปีกสายน้ำ: ตำแหน่ง/ขนาดแบบในเกม (spassWings2.ts · สูง 66 ขอบบนเท่าปีกฤดู 1)
      const im = wingImg(`sprites/wings/spass2/${s2c}_hi.webp`);
      if (im.complete && im.naturalWidth > 0 && !sw2Painters.has(s2c)) sw2Painters.set(s2c, new Sw2Painter(im, s2c, false));
      const sp = sw2Painters.get(s2c), th = (GACHA_DIR_ANG[dir] ?? 0) * Math.PI / 180, sx = Math.max(0.2, Math.abs(Math.cos(th)));
      const top = FY - 53 + 64 * 0.1, cy = top + 64 * 0.83 * 0.36 + 6.2 - 5.5, cx = FX - Math.sin(th) * 7.8;
      gfront = Math.cos(th) < -0.2;
      wing = () => { if (!sp) return; g.save(); g.imageSmoothingEnabled = true; drawSw2On(g, sp, t, cx, cy, 66, sx); g.restore(); };
      if (!gfront) wing(0);
    } else if (spc) {   // ปีก Siam Pass สีที่เลือก (2026-11-03): ตำแหน่ง/ขนาด/เอฟเฟกต์แบบเดียวกับในเกม (spassWings.ts)
      const im = wingImg(`sprites/wings/spass/${spc}.webp`);
      if (im.complete && im.naturalWidth > 0 && !spwPainters.has(spc)) spwPainters.set(spc, new SpwPainter(im, spc));
      const sp = spwPainters.get(spc), th = (GACHA_DIR_ANG[dir] ?? 0) * Math.PI / 180, sx = Math.max(0.2, Math.abs(Math.cos(th)));
      const top = FY - 53 + 64 * 0.1, cy = top + 64 * 0.83 * 0.36 + 6.2, cx = FX - Math.sin(th) * 7.8;
      gfront = Math.cos(th) < -0.2;
      wing = () => { if (!sp) return; g.save(); g.imageSmoothingEnabled = true; drawSpwOn(g, sp, t, cx, cy, 77, sx); g.restore(); };
      if (!gfront) wing(0);
    } else if (c.wing && isGachaWingKind(c.wing)) {   // ปีกกาชา (ผู้เล่นแจ้ง 2026-10-22: ใส่ปีกกาชาแล้วโปรไฟล์ไม่ขึ้นตัวละคร · เดิมหาภาพในชุดปีกร้านทองไม่เจอ error ทั้งภาพ) — วางแบบเดียวกับในเกม (gachaWings.ts)
      const sh = gachaWingSheet(c.wing), im = wingImg(sh.url), ok = im.complete && im.naturalWidth > 0;
      const th = (GACHA_DIR_ANG[dir] ?? 0) * Math.PI / 180, sx = Math.max(0.2, Math.abs(Math.cos(th)));
      const top = FY - 53 + 64 * 0.1, cy = top + 64 * 0.83 * 0.36 + sh.fh * 0.08, cx = FX - Math.sin(th) * sh.fw * 0.1;   // มุมจากทิศจริง (ไม่ต้องกลับตามภาพตัวละคร)
      const fr = Math.floor(now / sh.frameMs) % sh.frames;
      gfront = Math.cos(th) < -0.2;   // หันขึ้น: ปีกบังตัว
      wing = () => { if (!ok) return; g.save(); g.translate(cx, cy); g.scale(sx, 1); g.drawImage(im, fr * sh.fw, 0, sh.fw, sh.fh, -sh.fw / 2, -sh.fh / 2, sh.fw, sh.fh); g.restore(); };
      if (!gfront) wing(0);
    } else if (c.wing && (() => { try { wingArt(c.wing as WingKind); return true; } catch { return false; } })()) {
      const art = wingArt(c.wing as WingKind), gy = FY - WG.GLOW_CENTER_UP, gr = g.createRadialGradient(FX, gy, 0, FX, gy, 52);
      gr.addColorStop(0, art.c0); gr.addColorStop(1, art.c1);
      g.globalAlpha = 0.2 + 0.08 * (0.5 + 0.5 * Math.sin(t * 2.2)); g.fillStyle = gr; g.fillRect(FX - 52, gy - 52, 104, 104); g.globalAlpha = 1;
      const im = wingImg(art.url), ok = im.complete && im.naturalWidth > 0;
      const wi = Math.floor((((t % WG.PERIOD_S) + WG.PERIOD_S) % WG.PERIOD_S) / WG.PERIOD_S * WG.FRAMES);
      row = (WG.DIR_ROW[dir as keyof typeof WG.DIR_ROW] ?? 0) * 2;
      wing = (r: number) => { if (ok) g.drawImage(im, wi * WG.CELL_W, r * WG.CELL_H, WG.CELL_W, WG.CELL_H, FX - WG.FEET_X, FY - WG.FEET_Y, WG.CELL_W, WG.CELL_H); };
      wing(row);
    }
    if (painter) {
      const s = sc.getContext("2d")!; s.imageSmoothingEnabled = false; s.clearRect(0, 0, AG.CELL, AG.CELL); charAt(s, f, AG.CELL / 2, AG.FOOT);
      painter.draw(bc.getContext("2d")!, fc.getContext("2d")!, sc, t);
      g.drawImage(bc, FX - AG.FX, FY - AG.FY);
    }
    charAt(g, f, FX, FY);
    if (wfx) {   // เอฟเฟกต์ที่อาวุธ: ต้องมีมาสก์อาวุธของแผ่นอาชีพ (ไม่มีอาชีพ = ไม่มีอาวุธให้เรือง)
      const cell = cells[fi % Math.max(1, cells.length)];
      wfx.flipDir = flipNow ? -1 : 1;
      wfx.setFrame(cell && wmask ? previewWeaponFrameAt(c.wskin!, f, wmask, cell[0], cell[1], 64, 64) : null);
      wfx.update(dt); wfx.render();
      const L = Math.round(FX - 32) - WPAD, T = Math.round(FY - 53) - WPAD;
      g.save(); if (flipNow) { g.translate(L * 2 + wfx.width, 0); g.scale(-1, 1); } g.drawImage(wfx.canvas, L, T); g.restore();
    }
    if (wing && (isGachaWingKind(c.wing) || spc ? gfront : true)) wing(row + 1);
    if (painter) g.drawImage(fc, FX - AG.FX, FY - AG.FY);
  }
  const flipped = () => flipNow;
  function spin(dn: number) { view = (view + dn + 8) % 8; loadFrames(); }

  // ---------- วาด ----------
  const slotOf = (p: ProfileView, key: string): ProfileEquipSlot | undefined => p.v2?.equip.find((e) => e.slot === key);
  const slotHtml = (p: ProfileView, key: string, name: string): string => {
    const w = slotOf(p, "weapon");
    if (key === "shield" && !slotOf(p, key)?.item && w?.item && isTwoHanded(w.item)) {   // ปืนยาว/ดาบคู่: ช่องโล่แสดงอาวุธเดียวกัน (จาง · ชี้แล้วเห็นทูลทิปอาวุธ)
      const q = Math.min(5, w.q ?? 0);
      return `<button type="button" class="pq-sl pq-twoh" data-s="weapon" style="border-color:${RC[q]};opacity:.55" aria-label="โล่: ใช้สองมือ">${icon(w.item)}</button>`;
    }
    const e = slotOf(p, key);
    if (!e?.item) return `<div class="pq-sl pq-e">${esc(e?.slotName ?? name)}</div>`;
    const q = Math.min(5, e.q ?? 0);   // กรอบสีตามคุณภาพ (สีเดียวกับกระเป๋า/ดรอป) + แสงเรือง · ธรรมดา = ขอบครีม
    return `<button type="button" class="pq-sl${sel === key ? " pq-on" : ""}" data-s="${key}" style="border-color:${RC[q]};border-width:3px${q > 0 ? `;box-shadow:0 0 0 1px ${RC[q]}66,0 0 10px ${RC[q]}aa` : ""}" aria-label="${esc(e.slotName)}: ${esc(e.name)}">${icon(e.item)}${e.enhance ? `<span class="pq-pl">+${e.enhance}</span>` : ""}</button>`;
  };
  function cmpHtml(p: ProfileView): string {
    if (p.gearHidden && !p.me) return `<section class="pq-cp"><div class="pq-cmp"><span class="pq-hint">🔒 ผู้เล่นนี้ซ่อนอุปกรณ์ไว้</span></div></section>`;
    const e = sel ? slotOf(p, sel) : undefined;
    if (!e?.item) return `<section class="pq-cp"><div class="pq-cmp"><span class="pq-hint">แตะช่องอุปกรณ์เพื่อเทียบกับของคุณ</span></div></section>`;
    const st = e.st ?? {}, my = p.me ? null : mine ? slotOf(mine, sel) : undefined, myst = my?.st ?? {};
    const keys = [...new Set([...Object.keys(st), ...(p.me ? [] : Object.keys(myst))])];
    const rows = keys.map((k) => {
      const a = st[k] ?? 0, b = myst[k] ?? 0, df = a - b;
      const tag = p.me || my === undefined ? "" : df > 0 ? `<span class="pq-up">▲ +${num(df)}</span>` : df < 0 ? `<span class="pq-dn">▼ ${num(df)}</span>` : "เท่ากัน";
      return `<div class="pq-row"><span>${esc(k)}</span><span>${num(a)} ${tag}</span></div>`;
    }).join("");
    const hint = p.me ? "นี่คืออุปกรณ์ของคุณเอง" : my === undefined ? "กำลังโหลดอุปกรณ์ของคุณ…" : my?.item ? `เทียบกับ${esc(my.name)}${my.enhance ? ` +${my.enhance}` : ""} ที่คุณสวมอยู่` : `คุณยังไม่ได้สวม${esc(e.slotName)}`;
    return `<section class="pq-cp"><div class="pq-cmp"><h5>${esc(e.name)}${e.enhance ? ` +${e.enhance}` : ""}${e.qName && (e.q ?? 0) > 0 ? ` · ${esc(e.qName)}` : ""}</h5>${rows || '<div class="pq-hint">ไม่มีค่าพลังเพิ่ม</div>'}<div class="pq-hint">${hint}</div></div></section>`;
  }
  function pageHtml(p: ProfileView): string {
    const v = p.v2;
    const where = p.online ? `● ออนไลน์${v?.map ? ` · ${esc(v.map)}` : ""}` : `ออฟไลน์${v?.lastSeen ? ` · ${ago(v.lastSeen)}` : ""}`;
    const guild = p.guild ? `กิลด์ ${esc(p.guild)}${v?.guildRank ? ` · ${esc(v.guildRank)}` : ""}` : "ยังไม่มีกิลด์";
    const hearts = v?.hearts ?? 0, liked = !!v?.hearted;
    const days = v?.createdAt ? Math.max(1, Math.ceil((Date.now() - v.createdAt) / 86_400_000)) : 0;
    const pet = v?.pet;
    const plq = `<section class="pq-plq"><div class="pq-nm">${p.rank && p.rank <= 10 ? u("crown") : ""}${esc(p.name)}${p.me ? " (คุณ)" : ""}</div>${(() => { const t = titlePlateHtml(v?.title, 220, true); return t ? `<div class="pq-tp" style="margin:2px 0 4px;line-height:0">${t}</div>` : ""; })()}
      <div class="pq-ln"><b>Lv ${p.level}</b> · ${esc(clsName(p.cls))}<br>${guild}</div>
      <div class="pq-bd"><span class="${p.online ? "pq-on" : ""}">${where}</span>${v ? `<span>UID ${v.id}</span>` : ""}</div>
      <div class="pq-lk"><button type="button" class="pq-btn${liked ? " pq-liked" : ""}" data-a="like" ${p.me || liked || heartBusy ? "disabled" : ""}>${liked ? "♥ ถูกใจแล้ว" : "♥ ถูกใจ"}</button><b class="${liked ? "pq-heartb" : ""}">${u("heart")}${num(hearts)}</b></div></section>`;
    const dl = `<aside class="pq-dl"><div class="pq-col">${LEFT.map((k) => slotHtml(p, k, k)).join("")}</div>
      <div class="pq-mid"><span class="pq-lvb">Lv ${p.level}</span><button type="button" class="pq-rot" data-a="rot" aria-label="หมุนตัวละคร">${u("rot")}</button><div class="pq-stg"><i class="pq-sh"></i>${pet ? `<div class="pq-pt">${petSprite(pet.kind, 1.4)}</div>` : ""}<div class="pq-ch"><canvas id="pq-cv" class="${bigView() ? "pq-big" : flipped() ? "pq-fl" : ""}" width="${bigView() ? WG.CELL_W : 64}" height="${bigView() ? WG.CELL_H : 64}" aria-label="${esc(p.name)}"></canvas></div></div></div>
      <div class="pq-col">${RIGHT.map((k) => slotHtml(p, k, k)).join("")}</div></aside>`;
    const sx = `<section class="pq-sx"><div><small>พลังรบรวม</small><b>${v ? num(v.power) : "—"}</b></div><div><small>อันดับเซิร์ฟเวอร์</small><b>${p.rank ? `#${num(p.rank)}` : "—"}</b></div><div><small>เล่นมาแล้ว</small><b>${days ? `${num(days)} วัน` : "—"}</b></div></section>`;
    const pe = `<section class="pq-pe"><div class="pq-cap">สัตว์เลี้ยง</div>${pet ? `<div class="pq-petc"><span class="pq-pi">${petSprite(pet.kind, 0.9)}</span><div><b>${esc(pet.name)}</b><small>${esc(pet.type)} · เก็บของตกรอบตัวอัตโนมัติ</small></div>${pet.level ? `<span class="pq-lv">Lv ${pet.level}</span>` : ""}</div>` : `<div class="pq-petc"><span class="pq-pi">${u("pet")}</span><div><b>ยังไม่มีสัตว์เลี้ยง</b><small>ซื้อได้ที่ร้านทอง</small></div></div>`}</section>`;
    // ช่องชุดแฟชั่น: มีของ = ไอคอนของชิ้นนั้น + ชื่อ (ผู้ใช้สั่ง 2026-10-23 "โชว์ไอคอนด้วยว่าใส่อะไร")
    const iconOf = (item: string | undefined) => { const d = item ? ITEMS[item] : undefined; return d?.icon ? `/sprites/items/${d.icon}-64.png` : d?.eqIcon ? `/sprites/items/eq/${d.eqIcon}-96.png` : null; };
    const fs = (label: string, has?: { name: string } | null, item?: string, icon?: string) => {   // icon = ไอคอนเฉพาะของผู้เล่นคนนั้น (ปีก Siam Pass ตามสีที่เลือก)
      if (!has) return `<div class="pq-sl pq-e">${esc(label)}</div>`;
      const ic = icon ?? iconOf(item);
      return ic ? `<div class="pq-sl pq-has pq-fic" title="${esc(`${label}: ${has.name}`)}"><img src="${ic}" alt="" draggable="false"><span>${esc(label)}<small>${esc(has.name)}</small></span></div>` : `<div class="pq-sl pq-has" title="${esc(has.name)}">${esc(label)}<small>${esc(has.name)}</small></div>`;
    };
    const fa = `<section class="pq-fa"><div class="pq-cap">ชุดแฟชั่น</div><div class="pq-fsg">${fs("ชุดแฟชั่น")}${fs("หลัง", v?.wing, wingByKind(v?.wing?.kind)?.item, spwColorOf(v?.wing?.kind) ? `/sprites/items/${spwIcon(spwColorOf(v?.wing?.kind))}-64.png` : sw2ColorOf(v?.wing?.kind) ? `/sprites/items/${sw2Icon(sw2ColorOf(v?.wing?.kind))}-64.png` : undefined)}${fs("ออร่า", v?.wskin, WEAPON_SKINS.find((w) => w.kind === v?.wskin?.kind)?.item)}${pet ? `<div class="pq-sl pq-has pq-pal" title="${esc(pet.name)}">${petSprite(pet.kind, 0.8)}<small>${esc(pet.name)}</small></div>` : fs("สหาย")}</div></section>`;
    const blk = p.me ? "" : `<div class="pq-blk">${blockAsk ? `ปิดเสียง ${esc(p.name)}? <button type="button" class="pq-yes" data-a="blky">ยืนยัน</button><button type="button" data-a="blkn">ยกเลิก</button>` : `<button type="button" data-a="blk">ปิดเสียงผู้เล่นนี้</button>`}</div>`;
    // ซ่อนอุปกรณ์ (ผู้ใช้สั่ง 2026-11-06): โปรไฟล์ตัวเองแสดงปุ่มนี้ในช่องปุ่มติดต่อ (ปุ่มกระซิบ/ปาร์ตี้/เพื่อนกดไม่ได้กับตัวเองอยู่แล้ว · เดิมเป็น section แยกคลาส pq-ct ซ้อนทับกันจนมองไม่เห็น) · server ตัดข้อมูลอุปกรณ์ให้คนอื่นเอง
    const hideBtn = `<button type="button" class="pq-btn${p.gearHidden ? " pq-og" : " pq-gn"}" data-a="hide" style="grid-column:1/-1" ${hideBusy ? "disabled" : ""}>${p.gearHidden ? "🔒 ซ่อนอุปกรณ์จากผู้อื่นอยู่ (กดเพื่อแสดง)" : "👁 ผู้อื่นเห็นอุปกรณ์ของคุณ (กดเพื่อซ่อน)"}</button>`;
    const ct = `<section class="pq-ct">${blk}<div class="pq-row3">${p.me ? hideBtn : `<button type="button" class="pq-btn pq-bl" data-a="chat" ${p.me ? "disabled" : ""}>${u("chat")}กระซิบ</button><button type="button" class="pq-btn pq-og" data-a="party" ${p.me || !p.online ? "disabled" : ""}>${u("party")}ชวนเข้าปาร์ตี้</button><button type="button" class="pq-btn pq-gn" data-a="add" ${p.me ? "disabled" : ""}>${u("add")}ขอเป็นเพื่อน</button>`}</div></section>`;
    return plq + dl + sx + pe + cmpHtml(p) + fa + ct;
  }
  function render() {
    clearInterval(animTimer);
    const body = loading ? `<div class="pq-load"><div class="pq-spin"></div><div>กำลังโหลดโปรไฟล์ ${esc(loading)}…</div></div>` : P ? pageHtml(P) : "";
    const keep = ov.querySelector<HTMLElement>(".pq-pg")?.scrollTop ?? 0;
    ov.innerHTML = `<div class="pq-stage"><div class="pq-modal"><div class="pq-in"><header class="pq-hd"><div class="pq-ttl">โปรไฟล์ผู้เล่น</div><button type="button" class="pq-x" data-a="close" aria-label="ปิด"></button></header><div class="pq-pg">${body}</div></div></div></div>`;
    ov.appendChild(toastEl);
    const pg = ov.querySelector<HTMLElement>(".pq-pg"); if (pg) pg.scrollTop = keep;
    // เอาเมาส์ชี้ช่องอุปกรณ์ = ทูลทิปไอเทมแบบเดียวกับกระเป๋า (เทียบกับของที่เราสวมช่องเดียวกันให้เอง)
    if (P) for (const el of Array.from(ov.querySelectorAll<HTMLElement>("[data-s]"))) {
      const e = slotOf(P, el.dataset.s!);
      if (e?.item) attachItemTooltip(el, () => ({ item: e.item!, ref: { id: `pf-${el.dataset.s}`, enhance: e.enhance ?? 0, ...(e.element ? { element: e.element as never } : {}), ...(e.roll ? { roll: e.roll } : {}) } }));
    }
    canvas = ov.querySelector<HTMLCanvasElement>("#pq-cv");
    if (canvas) { loadFrames(); bindDrag(); }
  }
  function bindDrag() {
    const cv = canvas; if (!cv) return; let sx: number | null = null;
    cv.onpointerdown = (e) => { sx = e.clientX; cv.setPointerCapture(e.pointerId); };
    cv.onpointermove = (e) => { if (sx === null) return; if (Math.abs(e.clientX - sx) > 40) { spin(e.clientX > sx ? 1 : -1); sx = e.clientX; } };
    cv.onpointerup = () => { sx = null; };
  }

  // ---------- เหตุการณ์ ----------
  const closeAll = () => { ov.hidden = true; clearInterval(animTimer); cancelAnimationFrame(raf); raf = 0; blockAsk = false; };
  ov.addEventListener("click", (e) => {
    const t = e.target as HTMLElement;
    const sl = t.closest<HTMLElement>("[data-s]"); if (sl && P) { sel = sel === sl.dataset.s ? "" : sl.dataset.s!; requestMine(); render(); return; }
    const a = t.closest<HTMLElement>("[data-a]")?.dataset.a;
    if (!a) return;
    if (a === "close") { closeAll(); return; }
    if (a === "rot") { spin(1); return; }
    if (!P) return;
    if (a === "chat") { closeAll(); d.whisper(P.name); return; }
    if (a === "add") { d.send({ t: "friend_request", name: P.name }); toast(`ส่งคำขอเป็นเพื่อนถึง ${P.name} แล้ว`); return; }
    if (a === "party") { d.send({ t: "party_invite", name: P.name }); toast(`ส่งคำเชิญเข้าปาร์ตี้ให้ ${P.name} แล้ว`); return; }
    if (a === "like") { if (heartBusy || P.me || P.v2?.hearted) return; heartBusy = true; if (!d.send({ t: "rank_heart", name: P.name })) { heartBusy = false; toast("ยังไม่ได้เชื่อมต่อแชท"); } render(); return; }
    if (a === "hide") { if (!P.me || hideBusy) return; hideBusy = true; if (!d.send({ t: "profile_hide", on: !P.gearHidden })) { hideBusy = false; toast("ยังไม่ได้เชื่อมต่อแชท"); } render(); return; }
    if (a === "blk") { blockAsk = true; render(); return; }
    if (a === "blkn") { blockAsk = false; render(); return; }
    if (a === "blky") { d.send({ t: "chat_block", name: P.name }); blockAsk = false; render(); toast(`ปิดเสียง ${P.name} แล้ว`); }
  });
  ov.addEventListener("pointerdown", (e) => { if (e.target === ov) closeAll(); });
  addEventListener("keydown", (e) => { if (ov.hidden) return; if (e.key === "Escape") { if (blockAsk) { blockAsk = false; render(); } else closeAll(); } else if (e.key === "ArrowLeft") spin(-1); else if (e.key === "ArrowRight") spin(1); });

  /** โปรไฟล์ตัวเอง (ไว้เทียบอุปกรณ์) · ขอครั้งเดียวต่อการเปิด */
  function requestMine() {
    if (!P || P.me || mine || mineLoading || !d.myName) return;
    mineLoading = true;
    if (!d.send({ t: "profile_get", name: d.myName })) mineLoading = false;
  }

  return {
    /** เปิดโปรไฟล์ของผู้เล่นชื่อนี้ (ขอจาก server) */
    open(name: string) {
      const n = name.trim(); if (!n || n.length > PROFILE_NAME_MAX) { d.toast("ชื่อไม่ถูกต้อง"); return; }
      loading = n; P = null; mine = null; mineLoading = false; sel = ""; view = 0; blockAsk = false; heartBusy = false; hideBusy = false; ov.hidden = false; render();
      if (!d.send({ t: "profile_get", name: n })) { loading = ""; closeAll(); d.toast("ยังไม่ได้เชื่อมต่อแชท ลองใหม่อีกครั้ง"); }
    },
    onMsg(m: ChatServerMsg) {
      if (m.t === "profile_view") {
        if (mineLoading && d.myName && m.profile.name.toLowerCase() === d.myName.toLowerCase() && (!loading || loading.toLowerCase() !== d.myName.toLowerCase())) { mineLoading = false; mine = m.profile; if (!ov.hidden && P) render(); return; }
        if (!loading || loading.toLowerCase() !== m.profile.name.toLowerCase()) return;
        loading = ""; P = m.profile; render();
      } else if (m.t === "profile_hide_ok") {
        hideBusy = false; if (P?.me) { P.gearHidden = m.on; if (!ov.hidden) render(); } toast(m.on ? "ซ่อนอุปกรณ์จากผู้อื่นแล้ว" : "ผู้อื่นเห็นอุปกรณ์ของคุณแล้ว");
      } else if (m.t === "rank_heart_ok" && P && m.name.toLowerCase() === P.name.toLowerCase()) {
        heartBusy = false; if (P.v2) { P.v2.hearts = m.hearts; P.v2.hearted = true; } if (!ov.hidden) render(); toast(`ถูกใจ ${P.name} แล้ว`);
      } else if (m.t === "profile_error") {
        if (loading) { loading = ""; closeAll(); d.toast(ERR[m.code] ?? "เปิดโปรไฟล์ไม่ได้"); return; }
        if (hideBusy) { hideBusy = false; if (!ov.hidden) render(); toast(ERR[m.code] ?? "ตั้งค่าไม่สำเร็จ"); return; }
        if (heartBusy && (m.code === "HEART_DONE" || m.code === "HEART_SELF" || m.code === "HEART_LOW_LEVEL" || m.code === "RATE_LIMITED" || m.code === "DISABLED")) {
          heartBusy = false; if (m.code === "HEART_DONE" && P?.v2) P.v2.hearted = true; if (!ov.hidden) render(); toast(ERR[m.code]);
        } else if (mineLoading) mineLoading = false;
      }
    },
    isOpen: () => !ov.hidden,
    destroy() { clearInterval(animTimer); ov.remove(); },
  };
}
export type ProfileWindowApi = ReturnType<typeof createProfileWindow>;
