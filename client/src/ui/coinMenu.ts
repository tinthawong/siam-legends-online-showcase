// เมนู HUD "เหรียญลงรัก" มุมขวาบน (แทนปุ่มเมนูแถบล่างซ้ายเดิม #menu) — DOM ล้วน ไอคอนเป็นภาพวาดเรียบ (<img> ไม่ใช้ canvas pixelArt จึงไม่หยัก)
// ปุ่มใหม่ไม่มีตรรกะเปิดเมนูของตัวเอง: กดแล้วเรียก .click() ของปุ่มเดิมใน #menu (ตัวเดียวกัน) ทุกฟังก์ชันเดิม (toggle/openQuests/พับลิ้นชัก/aria-expanded) ทำงานเหมือนเดิม
// สวิตช์: เติม ?menu=classic ที่ URL = ใช้แถบล่างซ้ายเดิม (ไม่สร้างเมนูใหม่)
// ปุ่มที่ยังล็อก "ไม่แสดง" · ปลดล็อกแล้วเด้งเข้า 200ms ครั้งเดียว · ตะแกรงชิดขวาไม่มีรูโหว่ · เมนูที่เกมยังไม่มี (รางวัลรายวัน/ปาร์ตี้/สกิล/กิลด์/เพื่อน) ไม่สร้างปุ่ม

import { REBIRTH_MENU_LEVEL } from "../../../shared/rebirthConfig";
import { WB_ENABLED } from "../../../shared/worldBoss";
import { ARENA_ENABLED } from "../../../shared/arenaConfig";
import { openReport } from "./reportWindow";
import { FANPAGE_URL } from "../../../shared/constants";
import { QT_BADGE_EVENT, QT_VISIBLE_EVENT, isTrackerHidden, toggleTrackerHidden, trackerBadge } from "./questTrackerVisible";

export interface CoinState {
  questsStarted: boolean;   // เคยรับเควสแล้ว (กำลังทำหรือทำเสร็จ)
  level: number;
  hasItems: boolean;        // เคยมีของในกระเป๋า
  readyQuests: number;      // เควสพร้อมส่ง (ตัวเลขที่ปุ่มเควสต์)
  statDot: boolean;         // มีแต้มค่าพลังที่ยังไม่ใช้ (ตัวเดียวกับป้าย "แตะเพื่ออัพค่าพลัง")
  statPoints: number;       // จำนวนแต้มค่าพลังที่ยังไม่ใช้ → ป้าย "+N" ที่ปุ่มสเตตัส
  skillPoints: number;      // แต้มสกิลที่ยังไม่ใช้ → ป้าย "+N" ที่ปุ่มสกิล (เกมยังไม่มีแต้มสกิล = 0 จึงยังไม่ขึ้น)
}

interface Item { id: string; panel: string; label: string; unlock: (s: CoinState) => boolean; soon?: boolean; tip?: string; }
const ALWAYS = () => true;
/** ปุ่ม "อุปกรณ์" ปลดล็อกเมื่อเลเวลถึงเท่านี้ (เดิมปลดด้วยเควส q106 ที่ถูกเอาออกแล้ว) */
export const EQUIP_UNLOCK_LEVEL = 5;
const ITEMS: Item[] = [
  // เรียงตามความสำคัญแบบ MMORPG: แถวบน (ย่อแล้วเหลือแค่แถวนี้) = สิ่งที่เปิดบ่อยสุด · แถวล่าง = ฟีเจอร์รอง/สังคม
  { id: "emblem", panel: "stat-panel", label: "สเตตัส", unlock: (s) => s.level > 1 || s.statDot },
  { id: "bag", panel: "bag", label: "กระเป๋า", unlock: (s) => s.hasItems },
  { id: "storage", panel: "", label: "คลัง", unlock: ALWAYS },   // ผู้ใช้สั่ง 2026-10-16: แทนปุ่มอุปกรณ์ · กด = เดินไปหายักษ์เฝ้าคลัง (นครสุวรรณ) แล้วเปิดหน้าคลัง · อุปกรณ์เปิดด้วย Alt+Q หรือในกระเป๋า
  { id: "spellbook", panel: "", label: "สกิล", unlock: ALWAYS, soon: true },   // ปุ่มที่เกมยังไม่มีเมนู: แสดงไว้ก่อน กดแล้วขึ้น "เร็ว ๆ นี้"
  { id: "notice", panel: "quest-panel", label: "เควสต์", unlock: (s) => s.questsStarted },
  { id: "map", panel: "map-panel", label: "แผนที่", unlock: (s) => s.questsStarted || matchMedia("(pointer: coarse)").matches },   // มือถือ: ปุ่มแผนที่อยู่แถวเมนูตั้งแต่แรก (ย้ายมาจากมินิแมพมุมขวา)
  { id: "party", panel: "", label: "ปาร์ตี้", unlock: ALWAYS, soon: true },
  { id: "elephant", panel: "", label: "กิลด์", unlock: ALWAYS },
  { id: "friends", panel: "", label: "เพื่อน", unlock: ALWAYS, soon: true },
  { id: "referral", panel: "", label: "ชวนเพื่อน", unlock: ALWAYS, tip: "ชวนเพื่อนมาเล่น รับทองฟรี" },   // หน้าต่างชวนเพื่อน (ui/referralWindow.ts · ผู้ใช้สั่ง 2026-11-03) · เหตุการณ์ open-referral · ตัวเลขแดง = รางวัลที่กดรับได้ (setBadge) · ไอคอน tools/chroma_referral_btn.py
  { id: "rank", panel: "", label: "อันดับ", unlock: ALWAYS },   // หน้าอันดับ 5 แท็บ (R) · เปิดด้วยเหตุการณ์ open-ranking
  { id: "chest", panel: "", label: "รางวัล", unlock: ALWAYS },   // รางวัลล็อกอินรายวัน · เปิดด้วยเหตุการณ์ open-daily
  { id: "mall", panel: "", label: "มอลล์", unlock: ALWAYS },   // ร้านทอง (ไอเทมมอลล์) · เปิดด้วยเหตุการณ์ open-mall
  { id: "market", panel: "", label: "ตลาด", unlock: ALWAYS },   // ตลาดผู้เล่น (ซื้อ-ขายระหว่างผู้เล่น) · เปิดด้วยเหตุการณ์ open-market
  { id: "shop", panel: "", label: "ซื้อ/ขาย", unlock: ALWAYS, tip: "เดินไปหาแม่ค้ายา (ซื้อยา/ขายของ)" },   // ผู้ใช้สั่ง 2026-11-01 · เหตุการณ์ walk-to-npc (main.ts → walkToNpc: VIP วาปไปข้าง NPC เหมือนปุ่มซื้อยาในกระเป๋า)
  { id: "topup", panel: "", label: "เติมเงิน", unlock: ALWAYS },
  { id: "siampack", panel: "", label: "Siam Pack", unlock: ALWAYS, tip: "Siam Pack ชุดอุปกรณ์ +5 ตามอาชีพ" },   // แพ็กเงินจริง (ผู้ใช้สั่ง 2026-11-01 · ui/siamPack.ts) · ซ่อนจนกว่า server บอกว่าเปิดขายและตัวละครนี้ยังไม่ซื้อ (setHidden) · ป้ายราคา setTag · เหตุการณ์ open-siampack   // เปิดหน้าเติมเงิน/ร้านพิเศษ (ทอง)
  { id: "dungeon", panel: "", label: "ดันเจี้ยน", unlock: ALWAYS },
  { id: "tower", panel: "", label: "หอคอย", unlock: ALWAYS, tip: "ไปล็อบบี้หอคอย 100 ชั้น" },   // ผู้ใช้สั่ง 2026-10-25 · ไอคอน coin-menu/tower_*.png (tools/make_menu_icon.py)   // หน้าต่างดันเจี้ยน/หาปาร์ตี้ (client/src/ui/dungeonMenu.ts) · เปิดด้วยเหตุการณ์ open-dungeon
  { id: "duel", panel: "", label: "สนามดวล", unlock: ALWAYS, tip: "ดวล 1v1 จัดอันดับ (18:00 ถึง 23:00) · ท้าเพื่อนได้ตลอด" },   // duel_1v1_pack 2026-12-03 · ไอคอน ui/duel/icon_duel
  { id: "arena", panel: "", label: "แมพนัว", unlock: ALWAYS, tip: "แมพนัว: ตีผู้เล่นได้ทั้งแมพ (Lv.30+)" },   // ผู้ใช้สั่ง 2026-10-31 · ไอคอน = เวทีกลางของภาพแมพ (tools: art/_incoming/map/pvp-arena/menu-icon-512.png)
  { id: "pet", panel: "", label: "สัตว์เลี้ยง", unlock: ALWAYS },   // เปิดตั้งค่าสัตว์เลี้ยง (ชื่อ/แสดงของคนอื่น)
  { id: "bot", panel: "", label: "บอท", unlock: ALWAYS },   // ปุ่มแยก: เปิดตั้งค่าบอท (เลือกมอน/วงบอท/กินยา)
  { id: "announce", panel: "", label: "ประกาศ", unlock: ALWAYS },   // ผู้ใช้สั่ง 2026-10-20 · เปิดด้วยเหตุการณ์ open-notice (ui/letterWindows.ts)
  { id: "mail", panel: "", label: "จดหมาย", unlock: ALWAYS },   // เปิดด้วยเหตุการณ์ open-mail
  { id: "gacha", panel: "", label: "กาชา", unlock: ALWAYS },
  { id: "cardgacha", panel: "", label: "สุ่มการ์ด", unlock: ALWAYS },   // ผู้ใช้สั่ง 2026-11-12 ปุ่มสุ่มการ์ดข้างกาชา · หน้ากาชาการ์ด (ui/cardGacha.ts · แพ็ก card_gacha) · เหตุการณ์ open-cardgacha · ไอคอน tools/make_menu_icon.py (art/ui/menu/cardgacha-source.png)
  { id: "worldboss", panel: "", label: "บอสโลก", unlock: ALWAYS },   // บอสโลก (ui/worldBoss.ts · ผู้ใช้สั่ง 2026-10-23) · เปิดด้วยเหตุการณ์ open-worldboss   // กาชาปีก (ui/wingGacha.ts) · เปิดด้วยเหตุการณ์ open-gacha
  { id: "event", panel: "", label: "กิจกรรม", unlock: ALWAYS },   // ปุ่มกิจกรรม (ผู้ใช้สั่ง 2026-10-24 · ไอคอน tools/make_menu_icon.py) · เปิดหน้ากิจกรรมฮาโลวีน (ui/hwEvent.ts) ด้วยเหตุการณ์ open-hw-event · ไม่อยู่ในช่วงกิจกรรม = "เร็ว ๆ นี้"
  { id: "element", panel: "", label: "ธาตุ", unlock: ALWAYS },   // หน้ารวมอธิบายระบบธาตุ (ui/elementGuide.ts · ผู้ใช้สั่ง 2026-10-23) · เปิดด้วยเหตุการณ์ open-element-guide
  { id: "wiki", panel: "", label: "วิกิ", unlock: ALWAYS, tip: "วิกิเกม (เปิดแท็บใหม่)" },   // ผู้ใช้สั่ง 2026-10-25 · ไอคอน tools/make_menu_icon.py · เปิด /wiki/ แท็บใหม่
  // ปุ่มใหม่ (ผู้ใช้สั่ง 2026-11-01 "เพิ่มปุ่มไว้ก่อน แล้วเดี๋ยวผมส่ง ui ให้ทีหลัง"): ยังไม่มีหน้าต่าง = กดแล้วขึ้น "เร็ว ๆ นี้" · ไอคอนจากภาพผู้ใช้ (tools/make_menu_icon.py · art/ui/menu/<id>-source.png)
  { id: "mount", panel: "", label: "สัตว์ขี่", unlock: ALWAYS },   // หน้าต่างสัตว์ขี่ (ui/mountWindow.ts) · เหตุการณ์ open-mount
  { id: "rebirth", panel: "", label: "จุติ", unlock: (s) => s.level >= REBIRTH_MENU_LEVEL },   // หน้าจุติ (ui/rebirthWindow.ts · แพ็ก rebirth_ui v2 · ผู้ใช้สั่ง 2026-11-17) · โชว์ตั้งแต่ Lv.100 · เหตุการณ์ open-rebirth   // แทนปุ่มเปลี่ยนอาชีพ (ผู้ใช้สั่ง 2026-11-16) · ยังไม่มีระบบ = กดแล้วขึ้น "เร็ว ๆ นี้" · ไอคอน coin-menu/rebirth_*.png (เดิมมีแค่ไอคอน ไม่มีปุ่มในรายการ = ไม่แสดง)
  { id: "collection", panel: "", label: "สมุดสะสม", unlock: ALWAYS },
  { id: "achievement", panel: "", label: "ความสำเร็จ", unlock: ALWAYS },   // ผู้ใช้สั่ง 2026-11-01 · หน้าต่างความสำเร็จ/ฉายา (ui/achievementWindow.ts) · เหตุการณ์ open-achievement · ไอคอน tools/make_menu_icon.py (art/ui/menu/achievement-source.png)   // สมุดการ์ดมอน + สมุดปีก (ui/collectionBook.ts) · เหตุการณ์ open-book
  { id: "guildwar", panel: "", label: "สงครามกิลด์", unlock: ALWAYS },   // ศึกชิงเมือง (ui/gsUi.ts · guild_siege_pack 2026-12-07) · เหตุการณ์ open-siege
  { id: "yuttha", panel: "", label: "ยุทธหัตถี", unlock: ALWAYS, soon: true },
  { id: "pass", panel: "", label: "Siam Pass", unlock: ALWAYS, tip: "Siam Pass พาสฤดูกาล" },   // ผู้ใช้สั่ง 2026-11-01 (ui/siamPass.ts) · เหตุการณ์ open-spass · ตัวเลขแดง = ของ/ภารกิจที่รับได้ (setBadge)
  { id: "report", panel: "", label: "แจ้งปัญหา", unlock: ALWAYS },   // หน้าต่างแจ้งปัญหา (ui/reportWindow.ts · แพ็ก report_ui 2026-11-01) · ปุ่มไป Discord
  { id: "discord", panel: "", label: "Discord", unlock: ALWAYS },
  { id: "facebook", panel: "", label: "เฟซบุ๊ก", unlock: ALWAYS, tip: "แฟนเพจ Siam Legends Online" },   // แฟนเพจ: เปิดแท็บใหม่ไป FANPAGE_URL (shared/constants.ts) · อยู่ในเมนู "เพิ่มเติม"   // ลิงก์ชุมชน: เปิดแท็บใหม่ไป DISCORD_URL (อยู่ในปุ่ม "เพิ่มเติม" ตามลำดับท้ายแถว)
];
const NUDGE: Record<string, [number, number]> = { emblem: [0, -0.025], bag: [0.007, -0.025], storage: [0, -0.024], spellbook: [0.002, 0.006], notice: [0.004, -0.022], map: [-0.007, -0.004], party: [-0.005, -0.048], elephant: [0, -0.035], friends: [-0.005, -0.033], chest: [0, -0.024] };
const ICON = "/ui/hud/coin-menu/";
/** ไอคอนที่เปลี่ยนภาพแล้ว (ชื่อไฟล์เดิม): เลขรุ่นต่อท้ายให้เบราว์เซอร์/Cloudflare โหลดภาพใหม่ */
const ICON_V: Record<string, string> = { storage: "2", discord: "2", facebook: "2" };
/** ไอคอนที่ไม่ใช่ชุดเหรียญ (ไม่มีฐานเหรียญ · ลอยขึ้นลง คลาส cm-float ใน index.html) */
const ICON_SRC: Record<string, string> = { siampack: "/ui/siampack/icon_siam_pack_128.webp", pass: "/ui/spass/icons/menu_siam_pass.webp", referral: "/ui/referral/menu_referral_128.webp" };   // จุติ: ภาพเหรียญเต็มเหมือนปุ่มอื่น ใช้ชุดเหรียญปกติ
const DISCORD_URL = "https://discord.gg/4nEa67wwS";
const oldBtn = (panel: string) => document.querySelector<HTMLButtonElement>(`#menu button[data-panel="${panel}"]`);

export const coinMenuEnabled = () => new URLSearchParams(location.search).get("menu") !== "classic";

// ปุ่มโผล่ครบเสมอ (ผู้ใช้สั่ง ไม่ต้องทำเควสปลดล็อก) · ?menu=locked = กลับไปกติกาปลดล็อกเดิม
const unlockAll = new URLSearchParams(location.search).get("menu") !== "locked";

/** skill: หน้าต่างสกิลใหม่ (ค่าเริ่มต้น · ?skillui=0 = ไม่ส่งมา) — ปุ่ม "สกิล" เปิด/ปิดหน้าต่างนี้แทน "เร็ว ๆ นี้" (ไม่มี = เหมือนเดิม) */
export interface CoinHooks { open: () => void; el: HTMLElement }
/** ปุ่ม "ปาร์ตี้" (?party=1): open คืน false = ยังเปิดไม่ได้ (โมดูลยังโหลดไม่เสร็จ) → ใช้ "เร็ว ๆ นี้" เหมือนเดิม */
export interface CoinPartyHook { open: () => boolean }
/** ปุ่ม "เพื่อน" (?friends=1): เหมือน CoinPartyHook — open คืน false = ยังเปิดไม่ได้ → "เร็ว ๆ นี้" เหมือนเดิม */
export type CoinFriendsHook = CoinPartyHook;

export function createCoinMenu(onSoon: () => void = () => {}, skill?: CoinHooks, party?: CoinPartyHook, friends?: CoinFriendsHook) {
  if (!coinMenuEnabled()) return { enabled: false, update(_s: CoinState) {}, markBag() {}, setBadge(_id: string, _text: string | null) {}, setHidden(_id: string, _hidden: boolean) {}, setTag(_id: string, _text: string | null) {} };
  document.body.classList.add("coin-menu");
  document.getElementById("coin-menu")?.remove();   // เข้าเกมซ้ำ (ต่อใหม่) ไม่ให้ซ้อนสองชุด
  const nav = document.createElement("nav"); nav.id = "coin-menu"; nav.setAttribute("aria-label", "เมนู");
  const grid = document.createElement("div"); grid.className = "cm-grid";
  const bar = document.createElement("div"); bar.className = "cm-bar";
  const fold = document.createElement("button"); fold.type = "button"; fold.className = "cm-fold"; fold.setAttribute("aria-expanded", "true"); fold.textContent = "ย่อเมนู"; fold.hidden = true;
  // ตั้งค่า: หน้าตาเหมือนปุ่มเมนูอื่น (ฐานเหรียญ + ไอคอน + ป้ายชื่อ) ไม่ถูกซ่อนตอนย่อเมนู
  const gear = document.createElement("button"); gear.type = "button"; gear.className = "cm-btn cm-gear"; gear.dataset.cm = "gear"; gear.setAttribute("aria-label", "ตั้งค่า (Esc)"); gear.title = "ตั้งค่า (Esc)";
  const gb = document.createElement("span"); gb.className = "cm-base";
  const gi = document.createElement("img"); gi.alt = ""; gi.draggable = false; gi.src = `${ICON}settings_256.png`;
  const gl = document.createElement("span"); gl.className = "cm-label"; gl.textContent = "ตั้งค่า";
  gear.append(gb, gi, gl);
  gear.onclick = () => oldBtn("settings-panel")?.click();
  bar.append(fold, gear); nav.append(grid, bar);
  document.body.appendChild(nav);

  const cells = new Map<string, { el: HTMLButtonElement; badge: HTMLElement; item: Item; shown: boolean }>();
  for (const it of ITEMS) {
    const b = document.createElement("button"); b.type = "button"; b.className = "cm-btn"; b.dataset.panel = it.panel; b.dataset.cm = it.id; b.hidden = true;
    b.setAttribute("aria-label", it.tip ?? it.label); b.setAttribute("aria-expanded", "false"); if (it.tip) b.title = it.tip;
    const base = document.createElement("span"); base.className = "cm-base";
    const img = document.createElement("img"); img.alt = ""; img.draggable = false; img.src = ICON_SRC[it.id] ?? `${ICON}${it.id}_256.png${ICON_V[it.id] ? `?v=${ICON_V[it.id]}` : ""}`; if (ICON_SRC[it.id]) b.classList.add("cm-float"); const nz = NUDGE[it.id]; if (nz) { img.style.setProperty("--dx", String(nz[0])); img.style.setProperty("--dy", String(nz[1])); } 
    const label = document.createElement("span"); label.className = "cm-label"; label.textContent = it.label;
    const badge = document.createElement("span"); badge.className = "cm-badge"; badge.hidden = true;
    b.append(base, img, label, badge);
    if (ICON_SRC[it.id]) { const tag = document.createElement("em"); tag.className = "cm-tag"; tag.hidden = true; b.appendChild(tag); }   // ป้ายราคามุมขวาบน (ข้อความจริง · setTag)
    b.onclick = () => (it.id === "guildwar" ? void document.dispatchEvent(new CustomEvent("open-siege")) : it.id === "duel" ? void document.dispatchEvent(new CustomEvent("open-duel")) : it.id === "wiki" ? void window.open("/wiki/", "_blank", "noopener") : it.id === "event" ? void document.dispatchEvent(new CustomEvent("open-loy-event")) : it.id === "element" ? void document.dispatchEvent(new CustomEvent("open-element-guide")) : it.id === "worldboss" ? (WB_ENABLED ? void document.dispatchEvent(new CustomEvent("open-worldboss")) : onSoon()) : it.id === "gacha" ? void document.dispatchEvent(new CustomEvent("open-gacha")) : it.id === "cardgacha" ? void document.dispatchEvent(new CustomEvent("open-cardgacha")) : it.id === "mail" ? void document.dispatchEvent(new CustomEvent("open-mail")) : it.id === "announce" ? void document.dispatchEvent(new CustomEvent("open-notice")) : it.id === "market" ? void document.dispatchEvent(new CustomEvent("open-market")) : it.id === "mall" ? void document.dispatchEvent(new CustomEvent("open-mall")) : it.id === "topup" ? void document.dispatchEvent(new CustomEvent("open-topup")) : it.id === "siampack" ? void document.dispatchEvent(new CustomEvent("open-siampack")) : it.id === "chest" ? void document.dispatchEvent(new CustomEvent("open-daily")) : it.id === "storage" ? void document.dispatchEvent(new CustomEvent("walk-to-storage")) : it.id === "mount" ? void document.dispatchEvent(new CustomEvent("open-mount")) : it.id === "collection" ? void document.dispatchEvent(new CustomEvent("open-book")) : it.id === "pass" ? void document.dispatchEvent(new CustomEvent("open-spass")) : it.id === "referral" ? void document.dispatchEvent(new CustomEvent("open-referral")) : it.id === "achievement" ? void document.dispatchEvent(new CustomEvent("open-achievement")) : it.id === "rebirth" ? void document.dispatchEvent(new CustomEvent("open-rebirth")) : it.id === "shop" ? void document.dispatchEvent(new CustomEvent("walk-to-npc", { detail: { npc: "npc_potion", label: "แม่ค้ายา" } })) : it.id === "dungeon" ? void document.dispatchEvent(new CustomEvent("open-dungeon")) : it.id === "tower" ? void document.dispatchEvent(new CustomEvent("go-tower-lobby")) : it.id === "arena" ? (ARENA_ENABLED ? void document.dispatchEvent(new CustomEvent("go-arena")) : onSoon()) : it.id === "elephant" ? void document.dispatchEvent(new CustomEvent("open-guild")) : it.id === "rank" ? void document.dispatchEvent(new CustomEvent("open-ranking")) : it.id === "pet" ? void document.dispatchEvent(new CustomEvent("open-pet-settings")) : it.id === "bot" ? void document.dispatchEvent(new CustomEvent("open-bot-settings")) : it.id === "discord" ? void window.open(DISCORD_URL, "_blank", "noopener") : it.id === "report" ? openReport(DISCORD_URL) : it.id === "facebook" ? void window.open(FANPAGE_URL, "_blank", "noopener") : it.id === "spellbook" && skill ? skill.open() : it.id === "party" && party ? (party.open() || onSoon()) : it.id === "friends" && friends ? (friends.open() || onSoon()) : it.soon ? onSoon() : oldBtn(it.panel)?.click());   // เควสต์ = เปิด/ปิดสมุดเควสต์ (เดิมเป็นสวิตช์ซ่อนกล่องเควส — ผู้ใช้แจ้ง: กดแล้วหน้าต่างไม่ปิด)   // เควสต์ = สวิตช์ซ่อน/แสดงกล่องเควสซ้าย (ไม่เปิดลิ้นชักแล้ว · ลิ้นชักเปิดจากตัวย่อ/Alt+U/กระเป๋า)
    grid.appendChild(b);
    cells.set(it.id, { el: b, badge, item: it, shown: false });
  }

  // ปุ่มที่เลือก: ตามปุ่มเดิม (aria-expanded) ทีละปุ่ม · ป้ายหายเมื่อเปิดเมนูนั้น
  let state: CoinState | null = null, bagDot = false;
  const forceHidden = new Set<string>(["siampack"]);   // ปุ่มที่ระบบอื่นสั่งซ่อน (setHidden) · Siam Pack เริ่มซ่อนจนกว่าจะรู้สถานะจาก server
  const ext: Record<string, string | null> = {};   // ป้ายที่ระบบอื่นตั้งเอง (เช่น จำนวนคำขอเพื่อนค้าง) — setBadge
  const sync = () => {
    for (const c of cells.values()) {
      const on = c.item.id === "spellbook" && skill ? !skill.el.hidden : oldBtn(c.item.panel)?.getAttribute("aria-expanded") === "true";
      c.el.classList.toggle("on", on); c.el.setAttribute("aria-expanded", String(on));
      if (c.item.id === "bag" && on) bagDot = false;
    }
    paintBadges();
  };
  const paintBadges = () => {
    if (!state) return;
    const put = (id: string, text: string | null, always = false) => { const c = cells.get(id)!; const on = c.el.classList.contains("on") && !always; c.badge.hidden = !text || on; c.badge.textContent = text ?? ""; c.badge.classList.toggle("dot", text === ""); };
    // เควสต์: ตัวเลขเควสพร้อมส่งขึ้นเสมอ (ปุ่ม "on" = กล่องแสดงอยู่ ไม่ได้แปลว่าเปิดหน้าต่างที่เห็นตัวเลขแล้ว) · กล่องซ่อนอยู่ + มีเควสใหม่/พร้อมรับแต่ไม่มีตัวเลข = "!" จุดแดง
    put("notice", state.readyQuests > 0 ? String(state.readyQuests) : null, true);
    // แต้มค่าพลังค้าง: "+N" ตามจำนวน (menu-badges) · ไม่มีจำนวน (สถานะเก่า) ใช้ "!" (ไม่ใช่ "" — ข้อความว่างทำให้ป้ายถูกซ่อน จึงไม่เคยขึ้น) (levelup-stat-hint)
    put("emblem", state.statPoints > 0 ? `+${state.statPoints}` : state.statDot ? "!" : null);
    put("spellbook", state.skillPoints > 0 ? `+${state.skillPoints}` : null);
    put("bag", bagDot ? "" : null);
    for (const id of Object.keys(ext)) if (cells.has(id)) put(id, ext[id]);
  };
  window.addEventListener(QT_VISIBLE_EVENT, sync); window.addEventListener(QT_BADGE_EVENT, () => paintBadges());
  const menu = document.getElementById("menu");
  if (menu) new MutationObserver(sync).observe(menu, { attributes: true, attributeFilter: ["aria-expanded"], subtree: true });
  if (skill) new MutationObserver(sync).observe(skill.el, { attributes: true, attributeFilter: ["hidden"] });   // หน้าต่างสกิลเปิด/ปิด → ปุ่มสกิลสลับสถานะ "on"

  // ย่อเมนู: ซ่อนแถวล่าง (แถว 2) · ปุ่มนี้แสดงเมื่อมีปุ่มเกิน 1 แถว (5 ปุ่ม)
  let collapsed = matchMedia("(max-width: 900px) and (pointer: coarse), (max-width: 560px)").matches;   // มือถือ: เริ่มแบบย่อ (แถวเดียว)
  const layout = () => {
    const shown = ITEMS.map((i) => cells.get(i.id)!).filter((c) => c.shown);
    const row = document.body.classList.contains("menu-bottom") || document.body.classList.contains("hudbar");   // เมนูล่าง / แถวเดียวชิดขอบบน (?hudbar=1 coinBar.ts): เรียงแถวเดียวยาว ไม่มีย่อเมนู
    shown.forEach((c, i) => { c.el.hidden = collapsed && !row && i >= 5; });
    fold.hidden = row || shown.length <= 5;
    fold.textContent = collapsed ? "เมนูทั้งหมด" : "ย่อเมนู";
    fold.setAttribute("aria-expanded", String(!collapsed));
  };
  fold.onclick = () => { collapsed = !collapsed; layout(); };

  // ขนาด UI ตามจอ: 1917×910 = 100% (ช่อง 70×82) ต่ำสุด 75% (ช่องกว้าง ≥ 52px พื้นที่กดเกิน 44px)
  // ปุ่มใหญ่ขึ้น 1.25 เท่าของสเปกเดิม (ผู้ใช้ขอ) · มือถือจำกัดความกว้างตะแกรงไม่ให้ชนมินิแมพ (ซ้าย 10px ... ถึงขอบมินิแมพ 122px)
  const phone = matchMedia("(max-width: 900px) and (pointer: coarse), (max-width: 560px)");
  const scale = () => {
    if (document.body.classList.contains("hudbar")) return;   // ?hudbar=1: coinBar.ts ตั้ง --cm-s เองจากพื้นที่ว่างที่วัดจริง
    let s = Math.max(0.9, Math.min(1, Math.min(innerWidth / 1917, innerHeight / 910))) * 1.25;
    if (phone.matches) {
      s = Math.min(s, Math.max(0.6, (innerWidth - 132) / 350));
      if (innerHeight <= 450) s = Math.min(s, Math.max(0.6, (innerHeight - 274) / 164));   // แนวนอน: เมนู 2 แถว (ปุ่ม+ย่อ/ตั้งค่า) ต้องจบก่อนกล่องแชทย่อด้านล่าง
    }
    else if (document.body.classList.contains("menu-bottom")) {
      // แถวเดียว: ชิดซ้ายล่าง 12px กว้างไม่เกินครึ่งจอ เหลือที่ให้กล่องแชท (ย่อ) ต่อท้าย + ปุ่มควบคุมขวา
      const room = Math.min(innerWidth * 0.5, innerWidth - 12 - 400 - 220);
      const cells = ITEMS.length + 1;
      s = Math.max(0.6, Math.min(s, room / (70 * cells)));
    }
    nav.style.setProperty("--cm-s", String(s));
  };
  scale(); window.addEventListener("resize", () => { scale(); layout(); });
  // ความกว้างของเมนูล่างให้แชทเลื่อนต่อท้าย (chatStyles ใช้ --cm-bottom-w) · เมนูบน = 0
  new ResizeObserver(() => document.documentElement.style.setProperty("--cm-bottom-w", document.body.classList.contains("menu-bottom") ? `${Math.round(nav.getBoundingClientRect().width)}px` : "0px")).observe(nav);

  let first = true;
  const api = {
    enabled: true,
    /** สถานะเกมเปลี่ยน: คำนวณว่าปุ่มไหนปลดล็อก (ยังล็อก = ไม่แสดง) ปลดล็อกระหว่างเล่น = เด้งเข้า 200ms ครั้งเดียว */
    update(s: CoinState) {
      state = s;
      for (const c of cells.values()) {
        const ok = (unlockAll || c.item.unlock(s)) && !forceHidden.has(c.item.id);   // unlockAll = ปลดล็อกทุกปุ่มตั้งแต่เริ่ม
        if (ok && !c.shown) { c.shown = true; c.el.hidden = false; if (!first) { c.el.classList.remove("cm-pop"); void c.el.offsetWidth; c.el.classList.add("cm-pop"); } }
        else if (!ok && c.shown) { c.shown = false; c.el.hidden = true; }
      }
      first = false;
      layout(); sync();
    },
    /** เก็บของใหม่: จุดแดงที่ปุ่มกระเป๋า (หายเมื่อเปิดกระเป๋า) */
    markBag() { if (cells.get("bag")?.el.getAttribute("aria-expanded") !== "true") { bagDot = true; paintBadges(); } },
    /** ตั้ง/ล้างป้ายที่ปุ่ม id (null = ไม่แสดง) — หายเองเมื่อเปิดแผงของปุ่มนั้น */
    setBadge(id: string, text: string | null) { ext[id] = text; paintBadges(); },
    /** ซ่อน/แสดงปุ่มตามระบบอื่น (เช่น Siam Pack ซื้อแล้ว) · ใช้กับสถานะล่าสุดทันที */
    setHidden(id: string, hidden: boolean) { if (hidden === forceHidden.has(id)) return; if (hidden) forceHidden.add(id); else forceHidden.delete(id); if (state) api.update(state); },
    /** ป้ายข้อความมุมขวาบนของปุ่มที่มีป้าย (Siam Pack: ราคา) · null = ซ่อน */
    setTag(id: string, text: string | null) { const t = cells.get(id)?.el.querySelector<HTMLElement>(".cm-tag"); if (t) { t.textContent = text ?? ""; t.hidden = !text; } },
  };
  return api;
}
