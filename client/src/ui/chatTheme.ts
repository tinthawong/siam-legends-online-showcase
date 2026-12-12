// ธีมของแชททั้งหมด: ภาพ สี ขนาดกรอบ อยู่ที่ไฟล์นี้ที่เดียว (ไฟล์ภาพอยู่ client/public/assets/ui/chat/ ดู README.md ในโฟลเดอร์นั้น)
// ตรรกะแชท (chat.ts) และสไตล์ (chatStyles.ts) ห้ามฝังพาธภาพ/สี/ขนาดกรอบเอง ให้อ้างตัวแปร --chat-* ที่ applyChatTheme() ตั้งไว้
// เปลี่ยนภาพ = วางไฟล์ชื่อเดิมทับ (หรือเปลี่ยนพาธในตาราง ICONS/FRAME) · เปลี่ยนกรอบ = แก้ FRAME (slice/ความหนา/ระยะเว้น) เนื้อหาคำนวณระยะตามเอง

export const ASSET_BASE = "/assets/ui/chat/";

export type ChatChannelKey = "world" | "map" | "trade" | "lfg" | "party" | "guild" | "whisper" | "sys" | "exp";
export type ChatTabKey = "all" | ChatChannelKey;

/** ชื่อและสีของช่อง (ป้ายสีนำหน้าข้อความ ใช้คู่กับชื่อเสมอ ไม่ใช้สีอย่างเดียว) */
export const CHANNEL_STYLE: Record<ChatTabKey, { name: string; tab: string; color: string }> = {
  all:     { name: "รวม",       tab: "ทั้งหมด",   color: "#ffe9a8" },
  world:   { name: "โลก",       tab: "โลก",       color: "#ffd24a" },
  map:     { name: "แมพ",       tab: "แมพ",       color: "#7ee08a" },
  trade:   { name: "ซื้อขาย",    tab: "ซื้อขาย",    color: "#ff9b4a" },
  lfg:     { name: "หาปาร์ตี้",  tab: "หาปาร์ตี้",  color: "#c8e65a" },
  party:   { name: "ปาร์ตี้",    tab: "ปาร์ตี้",    color: "#6fb6ff" },
  guild:   { name: "กิลด์",      tab: "กิลด์",      color: "#c79bff" },
  whisper: { name: "กระซิบ",    tab: "กระซิบ",    color: "#ff8fc2" },
  sys:     { name: "ระบบ",      tab: "ระบบ",      color: "#b8c4d4" },
  exp:     { name: "ได้รับ",     tab: "ได้รับ",     color: "#5fe0d0" },
};
export const TAB_ORDER: ChatTabKey[] = ["all", "world", "map", "trade", "lfg", "party", "guild", "whisper", "sys", "exp"];
export const SEND_ORDER: ChatChannelKey[] = ["world", "map", "trade", "lfg", "party", "guild", "whisper"];

const svg = (inner: string) => `<svg viewBox="0 0 24 24" aria-hidden="true">${inner}</svg>`;

/**
 * ไอคอนต่อคีย์ (sharp = ชุดย่อคมไว้แล้ว icons_sharp/<คีย์>_28|56|84.png แสดงที่ 28 CSS px ผ่าน srcset 1x/2x/3x ห้ามให้เบราว์เซอร์ย่อไฟล์ใหญ่เอง)
 * ไอคอนต่อคีย์ (all, world, map, trade, lfg, party, guild, whisper, sys, exp) + ปุ่มอื่น (bag = แทรกไอเทม)
 * file = ไฟล์ภาพใน ASSET_BASE (ถ้ามี) · svg = ไอคอนชั่วคราวจากดีไซน์ (ใช้เมื่อไม่มี file) — ได้ภาพจริงแล้วใส่ file ได้เลย
 */
export const ICONS: Record<ChatTabKey | "bag", { file?: string; sharp?: boolean; svg: string }> = {
  all:     { sharp: true, svg: svg('<path d="M2 4h12a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H7l-3 3v-3H2a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" fill="#ffe9a8" transform="translate(1 0)"/><path d="M9 11h11a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-1v3l-3-3H11a2 2 0 0 1-2-2z" fill="#7ab8ff"/>') },
  world:   { sharp: true, svg: svg('<circle cx="12" cy="12" r="10" fill="#3e8fe0"/><path d="M5.5 8c2-2.5 4.5-1.5 5.5 0s0 3-2 3-3 2-3 4c-2-2-2-5 0-7zM14 5c2.5 0 4.5 1.5 5.5 3.5-1.5 1-3.5 1-3.5 3.5s-2.5 2.5-3.5 1 0-6 1.5-8z" fill="#59d49a"/>') },
  map:     { sharp: true, svg: svg('<circle cx="12" cy="12" r="10" fill="#59d49a"/>') },
  trade:   { sharp: true, svg: svg('<circle cx="12" cy="12" r="10" fill="#f2c14e"/><circle cx="12" cy="12" r="6.8" fill="none" stroke="#a86b12" stroke-width="1.7"/><path d="M12 7v10M9.5 9.5h4a1.7 1.7 0 0 1 0 3.4h-3a1.7 1.7 0 0 0 0 3.4h4" stroke="#a86b12" stroke-width="1.6" fill="none" stroke-linecap="round"/>') },
  lfg:     { sharp: true, svg: svg('<circle cx="10" cy="10" r="6.8" fill="#cfe6ff" stroke="#f2c14e" stroke-width="2.5"/><path d="M15.2 15.2l6.3 6.3" stroke="#f2c14e" stroke-width="3.4" stroke-linecap="round"/>') },
  party:   { sharp: true, svg: svg('<circle cx="12" cy="12" r="10" fill="#6fb6ff"/>') },
  guild:   { sharp: true, svg: svg('<circle cx="12" cy="12" r="10" fill="#c79bff"/>') },
  whisper: { sharp: true, svg: svg('<path d="M3 3h18a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-8l-5 4v-4H3a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" fill="#ff8fc2"/><circle cx="7.5" cy="10" r="1.5" fill="#fff"/><circle cx="12" cy="10" r="1.5" fill="#fff"/><circle cx="16.5" cy="10" r="1.5" fill="#fff"/>') },
  sys:     { sharp: true, svg: svg('<path d="M12 2a6 6 0 0 0-6 6v4l-2 3h16l-2-3V8a6 6 0 0 0-6-6z" fill="#b8c4d4"/><path d="M9.3 18.2a2.7 2.7 0 0 0 5.4 0z" fill="#b8c4d4"/>') },
  exp:     { sharp: true, svg: svg('<path d="M11 4l2.7 5.7 6.2.8-4.6 4.3 1.2 6.2L11 18l-5.5 3 1.2-6.2L2.1 10.5l6.2-.8z" fill="#f2c14e"/><path d="M20 8V2M17 5l3-3 3 3" stroke="#59d49a" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>') },
  bag:     { file: "icons/bag.png", svg: svg('<rect x="3" y="6" width="18" height="14" rx="3" fill="#b8742e" stroke="#4a2610" stroke-width="1.5"/>') },
};

/** ไอคอนรายการ "ได้รับ" มุมซ้ายบน (วาดด้วยโค้ดชั่วคราวจากดีไซน์ · ใส่ file ได้เมื่อมีภาพจริง) */
export const FEED_ICONS: Record<"coin" | "star" | "item" | "warn", { loot?: string; file?: string; svg: string }> = {   // loot = ชุดย่อคมไว้แล้ว loot/<ชื่อ>_18|36|54.png (แสดง 18 CSS px srcset 1x/2x/3x)
  coin: { loot: "cowrie", svg: svg('<ellipse cx="12" cy="12" rx="10" ry="7" fill="#f2c14e" stroke="#a86b12" stroke-width="1.6" transform="rotate(-20 12 12)"/><path d="M5 14.2C9 10.5 15 9 19.5 10" stroke="#6e3a0c" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M8 11.7l.6 2M10.7 10.8l.5 2M13.5 10.3l.4 2M16 10l.3 1.8" stroke="#6e3a0c" stroke-width="1.1" stroke-linecap="round"/>') },
  star: { svg: svg('<path d="M12 2l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 16.8 6.1 20.1l1.3-6.6L2.5 8.9l6.6-.8z" fill="#ffd24a" stroke="#a86b12" stroke-width="1.2"/>') },
  item: { loot: "pouch", svg: svg('<rect x="3" y="6" width="18" height="14" rx="3" fill="#b8742e" stroke="#4a2610" stroke-width="1.5"/><path d="M8 6V4.5A2.5 2.5 0 0 1 10.5 2h3A2.5 2.5 0 0 1 16 4.5V6" fill="none" stroke="#4a2610" stroke-width="1.5"/>') },
  warn: { loot: "warn", svg: svg('<circle cx="12" cy="12" r="10" fill="#e2262f" stroke="#fff3c4" stroke-width="1.5"/><path d="M12 6.5v7M12 16.8v1" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>') },
};

/** กรอบหน้าต่าง (โหมดเต็ม): border-image 9 ส่วน · slice = ระยะตัดมุมในภาพต้นฉบับ (px) · draw = ขนาดมุมที่แสดง (px) · border = ความหนา border ของ CSS
 *  inset = ระยะเว้นเนื้อหาจากขอบกรอบ (px) เนื้อหาในหน้าต่างใช้ค่านี้เป็น padding จึงไม่ถูกมุมกรอบทับ — เปลี่ยนกรอบแล้วปรับค่านี้ที่เดียว */
export const FRAME = { file: "frame_pixel.png", slice: 20, draw: 20, border: 4, inset: 8, pixelated: true };

export interface Palette {
  panelTop: string; panelBot: string;          // พื้นหน้าต่างโหมดเต็ม
  miniBg: string; miniBgIdle: string;          // พื้นแถบย่อ (ปกติ / ไม่มีการเคลื่อนไหว 8 วินาที)
  listBg: string; ink: string; inkDim: string; line: string; accent: string; accentLite: string;
  btnRedA: string; btnRedB: string; warn: string; warnBg: string; mention: string;
}
export const PALETTES: Record<"translucent" | "solid", Palette> = {
  translucent: {
    panelTop: "rgba(46,21,27,.94)", panelBot: "rgba(18,7,9,.94)", miniBg: "rgba(18,7,9,.66)", miniBgIdle: "rgba(18,7,9,.26)", listBg: "rgba(0,0,0,.28)",
    ink: "#fbf0d4", inkDim: "#cdb68c", line: "rgba(242,193,78,.45)", accent: "#f2c14e", accentLite: "#ffe9a8",
    btnRedA: "#b8424a", btnRedB: "#6e1820", warn: "#ffd0d0", warnBg: "rgba(226,38,47,.2)", mention: "rgba(242,193,78,.18)",
  },
  solid: {
    panelTop: "#2e151b", panelBot: "#120709", miniBg: "#1a0b0f", miniBgIdle: "#1a0b0f", listBg: "#0f0608",
    ink: "#fbf0d4", inkDim: "#cdb68c", line: "#a86b12", accent: "#f2c14e", accentLite: "#ffe9a8",
    btnRedA: "#b8424a", btnRedB: "#6e1820", warn: "#ffd0d0", warnBg: "#4a1519", mention: "#4a3a14",
  },
};

/** ขนาด/ตัวเลขของเลย์เอาต์ (px) */
export const SIZES = {
  fontLevels: [12, 13, 15, 17],     // ตัวหนังสือข้อความ A−/A+ (ไม่เล็กกว่า 12)
  miniWidth: 380, miniHeight: 200,  // แถบย่อ (คอม)
  fullWidth: 480, fullHeight: 430,  // หน้าต่างเต็ม (คอม)
  railWidth: 68, coin: 46, minTouch: 40,
  feedRows: 6, feedMs: 4200, feedWidth: 300,
  bubbleMs: 5000, bubbleMax: 40,
  idleMs: 8000,
};

const px = (n: number) => `${n}px`;

/** ตั้งตัวแปร CSS ทั้งชุดบน :root (เรียกตอนเริ่ม และเมื่อสลับชุดสี) */
export function applyChatTheme(palette: "translucent" | "solid" = "translucent", root: HTMLElement = document.documentElement) {
  const set = (k: string, v: string) => root.style.setProperty(`--chat-${k}`, v);
  const p = PALETTES[palette];
  (Object.keys(CHANNEL_STYLE) as ChatTabKey[]).forEach((k) => set(`c-${k}`, CHANNEL_STYLE[k].color));
  set("panel-top", p.panelTop); set("panel-bot", p.panelBot); set("mini-bg", p.miniBg); set("mini-bg-idle", p.miniBgIdle); set("list-bg", p.listBg);
  set("ink", p.ink); set("ink-dim", p.inkDim); set("line", p.line); set("accent", p.accent); set("accent-lite", p.accentLite);
  set("red-a", p.btnRedA); set("red-b", p.btnRedB); set("warn", p.warn); set("warn-bg", p.warnBg); set("mention", p.mention);
  set("frame-url", `url("${ASSET_BASE}${FRAME.file}")`);
  set("frame-slice", String(FRAME.slice)); set("frame-draw", px(FRAME.draw)); set("frame-border", px(FRAME.border)); set("frame-pad", px(FRAME.inset));
  set("frame-render", FRAME.pixelated ? "pixelated" : "auto");
  set("mini-w", px(SIZES.miniWidth)); set("mini-h", px(SIZES.miniHeight)); set("full-w", px(SIZES.fullWidth)); set("full-h", px(SIZES.fullHeight));
  set("rail-w", px(SIZES.railWidth)); set("coin", px(SIZES.coin)); set("touch", px(SIZES.minTouch)); set("feed-w", px(SIZES.feedWidth));
  set("fs", px(SIZES.fontLevels[0]));
  // สีโครงสร้างที่ใช้ร่วมกันทุกชุดสี
  set("danger", "#e2262f"); set("edge", "#fff3c4"); set("dark", "#2a1206"); set("link", "#8fd3ff"); set("ok", "#59d49a");
  set("sys-ink", "#c9d5e6"); set("exp-ink", "#9fe8dc"); set("hint", "#ffc98f"); set("time", "#9a8566"); set("field", "#0f0608");
  set("menu-top", "#3a1a20"); set("menu-bot", "#1d0b12"); set("gold-grad-a", "#ffe08a"); set("bubble", "#fff8e6");
}

/** HTML ของไอคอน (ภาพถ้ามีไฟล์ ไม่งั้นใช้ไอคอนชั่วคราว) */
export function iconHtml(key: ChatTabKey | "bag"): string {
  const i = ICONS[key];
  if (i.sharp) return `<img src="${ASSET_BASE}icons_sharp/${key}_28.png" srcset="${ASSET_BASE}icons_sharp/${key}_56.png 2x, ${ASSET_BASE}icons_sharp/${key}_84.png 3x" width="28" height="28" alt="" draggable="false">`;
  return i.file ? `<img src="${ASSET_BASE}${i.file}" alt="" draggable="false">` : i.svg;
}
export function feedIconHtml(kind: keyof typeof FEED_ICONS): string {
  const i = FEED_ICONS[kind];
  if (i.loot) return `<img src="${ASSET_BASE}loot/${i.loot}_18.png" srcset="${ASSET_BASE}loot/${i.loot}_36.png 2x, ${ASSET_BASE}loot/${i.loot}_54.png 3x" width="18" height="18" alt="" draggable="false">`;
  return i.file ? `<img src="${ASSET_BASE}${i.file}" alt="" draggable="false">` : i.svg;
}
