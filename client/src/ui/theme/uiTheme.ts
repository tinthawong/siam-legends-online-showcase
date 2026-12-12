// ธีมหน้าต่างกลางของเกม (UI Kit) · ค่าสี/ฟอนต์/ขนาดกรอบ/ระยะ/ภาพ ทั้งหมดอยู่ที่ไฟล์นี้ไฟล์เดียว → ตัวแปร CSS --uw-* บน :root
// ชิ้นส่วน (uiKit.ts) และสไตล์ (uiKitStyles.ts) ห้ามฝังค่าเอง ให้อ้าง var(--uw-*) เท่านั้น · เปลี่ยนสี/ภาพ/กรอบ = แก้ที่นี่ + วางไฟล์ทับใน client/public/assets/ui/theme/
// กฎ 2 พื้นผิว: หน้าต่างที่ผู้เล่นเปิดดู/จัดการ = พื้นครีม กรอบแดงลงรักลายทอง (.uw-win) · ของที่ลอยทับฉากตลอด (แชท รายการได้รับ เมนูมุมขวา tooltip) = พื้นดำลงรักโปร่งแสง ขอบทองบาง (.uw-tip / chat*)
import { ELEMENT_STYLE, SLOT_ELEMENTS } from "../slotTheme";
import { UI_KIT_CSS } from "./uiKitStyles";

export const UW_ASSET = "/assets/ui/theme/";

/** กรอบหน้าต่าง: border-image slice ทุกด้าน = c, border-image-width = c px, border-width = t r b l (ระยะจากขอบภาพถึงช่องเปิดด้านใน) · ค่าจาก README ของชุดไฟล์ */
export const UW_FRAMES = {
  M: { file: "frame_red_M.png", c: 48, t: 24, r: 23, b: 25, l: 23 },   // จอปกติ/คอม (ไฟล์ 117×118)
  S: { file: "frame_red_S.png", c: 42, t: 21, r: 20, b: 22, l: 20 },   // จอเตี้ย/แคบ (ไฟล์ 102×103)
  S_WHEN: { maxHeight: 430, maxWidth: 420 },                            // สูง ≤ 430 หรือ กว้าง ≤ 420 ใช้กรอบ S
  FALLBACK: "frame_pixel.png",                                          // กรอบทองเดิม ใช้เฉพาะเมื่อยังไม่มี frame_red
} as const;

export const UW_TOKENS = {
  // สีหลัก
  gold: "#f2c14e", "gold-d": "#a86b12", "gold-p": "#ffe9a8", ink: "#2a1206", ink2: "#3a1a10", mute: "#6e5036",
  paper0: "#fbf3dc", paper1: "#f1e2bd", paper2: "#e3cf9f",
  red: "#b8424a", "red-d": "#6e1820", lac0: "#120709", lac1: "#1e0d11", lac2: "#2e151b", cream: "#fbf0d4", grn: "#1f7a4f", warn: "#ffa65c",
  "row-a": "#fffaea", "row-b": "#f3e5c2", field: "#fffdf6", "sec-a": "#5a1a22", "sec-b": "#3a0f16", "gold-hi": "#ffe08a",
  // สีธาตุ (ใช้ร่วมกับช่องไอเทม)
  ...Object.fromEntries(SLOT_ELEMENTS.map((e) => [e, ELEMENT_STYLE[e].color])),
  // ฟอนต์
  font: '"Sarabun","Kanit","Noto Sans Thai","Leelawadee UI",Tahoma,sans-serif', display: '"Chonburi","Sarabun",serif',
  "fs-min": "12px", "fs-body": "14px", "fs-title": "22px", "fs-sec": "14px", "fs-tab": "13px", "fs-btn": "15px", "fs-tip": "16px",
  // ขนาด/ระยะ
  radius: "9px", "radius-lg": "12px", touch: "44px", "touch-sm": "34px", close: "36px", "badge-ico": "62px", "plaque-w": "261px", "plaque-top": "-14px", "badge-left": "34px", "badge-top": "-10px",
  "row-h": "36px", "box-w": "46px", "box-h": "26px", "bar-h": "12px", "sec-h": "22px", pad: "12px", gap: "8px", "coin": "36px",
  // ชั้น z-index (หน้าต่าง < กล่องยืนยัน < tooltip) · แชท/โมดอลของแชทอยู่ชั้นของมันเอง (30–50)
  "z-win": "20", "z-dialog": "34", "z-tip": "36",
} as const;

const px = (n: number) => `${n}px`;
function frameVars(f: { c: number; t: number; r: number; b: number; l: number }) {
  return `--uw-frame-s:${f.c};--uw-frame-c:${px(f.c)};--uw-frame-t:${px(f.t)};--uw-frame-r:${px(f.r)};--uw-frame-b:${px(f.b)};--uw-frame-l:${px(f.l)};`;
}

/** สร้างบล็อก :root ของธีมทั้งชุด (รวมกรอบ M เป็นค่าตั้งต้น และ S ภายใต้ media ของจอเตี้ย/แคบ) */
export function themeCss(): string {
  const vars = Object.entries(UW_TOKENS).map(([k, v]) => `--uw-${k}:${v};`).join("");
  const A = UW_ASSET, M = UW_FRAMES.M, S = UW_FRAMES.S;
  return `:root{${vars}--uw-frame-url:url("${A}${M.file}");${frameVars(M)}--uw-plaque-url:url("${A}title_plaque_pixel_261x55.png");--uw-badge-bag:url("${A}icons/bag_128.png");--uw-badge-emblem:url("${A}icons/emblem_128.png");}
@media (max-height:${UW_FRAMES.S_WHEN.maxHeight}px),(max-width:${UW_FRAMES.S_WHEN.maxWidth}px){:root{--uw-frame-url:url("${A}${S.file}");${frameVars(S)}}}
${UI_KIT_CSS}`;
}

let injected = false;
/** ฉีดสไตล์ธีมครั้งเดียว (ชิ้นส่วนทุกชิ้นเรียกเอง) */
export function ensureUiTheme() {
  if (injected || typeof document === "undefined") return;
  injected = true;
  const st = document.createElement("style");
  st.id = "uw-theme"; st.textContent = themeCss();
  document.head.appendChild(st);
}

/** รายการธาตุสำหรับหน้าทดสอบ */
export { SLOT_ELEMENTS };
