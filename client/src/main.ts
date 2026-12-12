import Phaser from "phaser";
import { fpsCapOn, fpsLimitFor, measureRefresh } from "./ui/fpsCap";
import { initIdleFps, setBaseFps } from "./ui/mobileHeat";
import { bookEntries } from "./ui/questBookModel";
import { DAY_NIGHT_ENABLED } from "./dayNight";
import { DASH_COOLDOWN_MS } from "../../shared/dash";
import { createClient, type Session, type SupabaseClient } from "@supabase/supabase-js";
import { applyHandoff, redirectIfMoved, takeHandoff } from "./domainMove";
import { GameScene } from "./GameScene";
import { PETS } from "../../shared/petConfig";
import "../../shared/cardConfig";   // ลงทะเบียนไอเทมการ์ดมอนใน ITEMS (ชื่อ/ไอคอนในกระเป๋า ของหล่น ร้าน) ตั้งแต่เข้าเกม
import { NetDebug, netDebugEnabled } from "./netDebug";
import { bindHidpiResize, hidpiScale } from "./hidpi";
import { layoutLoadTitle as layoutTitle } from "./ui/loadLayout";
import { createQuestAuto, questMap } from "./ui/questAuto";
import { QUEST_SYSTEM_ENABLED } from "../../shared/questRewardConfig";
import { BOT, createQuestBot, type QuestBot } from "./ui/questBot";
import { Net, bgTicker } from "./net";
import { createTokenSource, KEEP_FRESH_EVERY_MS } from "./authKeep";
import type { Look } from "../../shared/appearance";
import { Creator } from "./creator";
import { NAME_RE } from "../../shared/constants";
import { ITEMS, slotIcon } from "../../shared/items";
import { sellersOf } from "../../shared/itemSources";
import { PET_FOODS, petFoodBeiBuyable, petFoodBeiPrice, petFoodIcon } from "../../shared/petSystemConfig";
import type { ClientMsg, InvItem, PlayerStats, ServerMsg } from "../../shared/protocol";
import { isDungeonMap } from "../../shared/dungeon";
import { statCost, STAT_MAX, MOBS, type StatKey } from "../../shared/game";
import { NPCS, QUESTS, autoAcceptAfter, emptyLog, progressOf, isComplete, questExpReward, type QuestLog } from "../../shared/quests";
import { STARTER_GEAR, STARTER_ITEMS, STARTER_MONEY, STARTER_QUEST } from "../../shared/starterKit";
import { createCoinMenu } from "./ui/coinMenu";
import { skillBadgePoints, skillMenuEnabled } from "./ui/skillMenuFlag";
import { loadKindOf } from "../../shared/skillLoadout";
import { createSkillPanelShell, skillUiEnabled } from "./ui/skillWindowFlag";
import { onboardEligible, onboardEnabled } from "./ui/onboardFlag";
import { isVeteran } from "./ui/veteranBotFlag";
import type { VeteranBotHandle } from "./ui/veteranBot";
import { bindLayoutPrefs } from "./ui/layoutPrefs";
import { bindSettingsPanel } from "./ui/settingsPanel";
import { applyCard, applyCtl, applyReduceMotion, applyUiScale, detectDevice } from "./ui/devicePrefs";
import { LITE_FPS, crumbRx, fps30On, initCrashGuard, liteOn } from "./ui/liteMode";
import { lowFpsTick } from "./ui/lowFpsHint";
import { applyHtmlCursors } from "./ui/gameCursors";
import { hud2Enabled } from "./ui/hud2/hud2Flag";
import { captureRefParam, clearPendingRef, pendingRef } from "./ui/referralLink";
captureRefParam();   // ลิงก์ชวนเพื่อน ?ref=CODE: จำไว้ก่อนล็อกอิน/สมัคร (ui/referralLink.ts)
import { bindGameVh } from "./ui/fitWindow";
bindGameVh();   // --game-vh = ความสูงจอเกมจริง ให้หน้าต่าง UI ใช้แทน 100dvh (ui/fitWindow.ts · กันหน้าต่างล้นจอ)
/** เกมเคยหยุดทำงานกลางคัน (หน้าแครช) → เปิดโหมดประหยัดเครื่องให้เอง · ทำก่อนอย่างอื่นทั้งหมด */
// ?resethud=1 = คืนตำแหน่งปุ่ม/หน้าต่าง/เมนูบนจอเป็นค่าเริ่มต้น (ผู้ใช้สั่ง 2026-10-26: ผู้เล่นลากไอคอนไปไว้ล่างจนหาปุ่มตั้งค่าไม่เจอ · ค่าเก็บในเครื่องผู้เล่น เซิร์ฟแก้ให้ไม่ได้)
try {
  const q = new URLSearchParams(location.search);
  if (q.get("resethud") === "1") {
    for (const k of ["hudDrag", "hudLayout", "winpos"]) localStorage.removeItem(k);
    q.delete("resethud");
    history.replaceState(null, "", location.pathname + (q.toString() ? `?${q}` : "") + location.hash);
  }
} catch { /* ไม่มี storage = ข้าม */ }
const liteAutoNow = initCrashGuard();
applyHtmlCursors();   // เคอร์เซอร์เกมใน UI ที่เป็น HTML (ui/gameCursors.ts · แคนวาสเกมตั้งที่ GameScene.updateCursor)
Net.crumbRecv = (t) => { crumbRx(t); if (t === "welcome") diagPush(`welcome: รับจาก server`); };   // วินิจฉัยหน้าโหลดค้าง 96%: welcome มาถึงไหม (ฉากพร้อมแล้วแต่ยังไม่ได้ welcome = รอ server)
import { arrange, canMulti } from "./ui/multiWindow";
import { blockingOverlayOpen, escapeAction, isTyping } from "./ui/escapeKey";
import { SHIFT_CODES, shouldDash } from "./ui/dashKey";
import { skillBtnEnabled } from "./ui/skillBtnFlag";
import { hintsHidden } from "./ui/hintsFlag";
import type { HudCard } from "./ui/hudCard";
import { bindChat, chatTap } from "./ui/chat";
import { clearAutoResume, markAuto, RESUME_BEAT_MS, shouldResumeAuto } from "./autoResume";
import { partyEnabled } from "./ui/partyFlag";
import { SESSION_TIMEOUT_MS, WarpFlow } from "./warpFlow";
import { bindViewportSync, type ViewportSync } from "./viewportSync";
import { classEnabled } from "./ui/classFlag";
import { fullscreenModeEnabled } from "./ui/fullscreenModel";
import { classPickEnabled, shouldOfferClassPick } from "./ui/classPickFlag";
import { CLASS_MIN_LEVEL } from "../../shared/classConfig";
import { statusEnabled } from "./ui/statusFlag";
import { rangedEnabled } from "./ui/rangedFlag";
import { classNameOf } from "../../shared/classNames";
import { soundEnabled } from "./audio/flag";
import { pwaEnabled } from "./ui/pwaFlag";
import { friendsEnabled } from "./ui/friendsFlag";
import { createItemSlot, itemSlotEnabled } from "./ui/itemSlot";
import { createInventory } from "./inventory";
import { createMobileBag, mobileBagEnabled } from "./ui/mobileBag";
import { bindQuests } from "./quests";
import { EQUIP, SLOTS } from "../../shared/equipment";
import { setWorldMapPin } from "./worldmap";
import { getOnlineTotal } from "./ui/onlineTotal";
import { load as botLoad, toWire as botToWire } from "./bot/botSettings";
import { getChannel, getCurrentChannel } from "./channel";
import { CHANNEL_COUNT, PK_CHANNEL, channelLabel, parseRoom, roomName } from "../../shared/channelConfig";
import { worldMapEnabled } from "./ui/worldMapFlag";
import { tooltipEnabled } from "./ui/tooltipFlag";
import { hudBarEnabled } from "./ui/hudBarFlag";
import { compactHudEnabled } from "./ui/compactHudFlag";
import { rotateHintEnabled } from "./ui/rotateHintFlag";
import { enableItemTooltips } from "./ui/itemTooltipHook";
import LOADING_TIPS from "../../shared/data/loading_tips.json";
import { getMap, MAPS, NEW_CHAR_MAP } from "../../shared/map";
import { STORAGE_NPC } from "../../shared/storageConfig";
import { mapGraph, nextHop } from "../../shared/worldmap";
import { createTravel } from "./travel";
import { createHud } from "./hud";
import { SKILL_LIST } from "../../shared/skills";
import { starterSkillsUsable } from "../../shared/skillConfig";
import { SKILL_TIERS, skillPointsTotal } from "../../shared/skillConfig";
import { rebirthBuffBonus, rebirthSkillBonus } from "../../shared/rebirthConfig";   // จุติ: ช่องบัฟ/แต้มสกิล
import { SKILL_ERROR_TH } from "../../shared/skillErrors";
import { bindGamepad } from "./gamepad";
import { mountTower } from "./ui/towerWin";
import { applyJoyRing, bindAttackButton, bindFloatingJoystick, bindJoystick, floatingJoyWanted, loadJoyRing, saveJoyRing } from "./controls";
import { createStatPanel, STATS } from "./statpanel";
import { createStatWindow, statWindowEnabled } from "./ui/statWindow";
import { createStatDesign, statDesignEnabled } from "./ui/statDesign";
import { mountBotGear } from "./ui/botGear";
import { bagDesignEnabled, bagWornChanged, createBagDesign, setBagPacks, setBagVipUntil, setBagWorn } from "./ui/bagDesign";
import { CARD_EXP_PCT, MALL_PRODUCTS, costumeByItem, nameplateByItem, wingByItem, wskinByItem } from "../../shared/mallConfig";
import { SPW_ITEM, isSpwKind, spwColorOf, SW2_ITEM, isSw2Kind, sw2ColorOf } from "../../shared/spassWing";
import { mountDropInfo } from "./ui/dropInfo";
let dropInfoUi: ReturnType<typeof mountDropInfo> | null = null;   // สร้างใน bindHud · scene.onDropInfo ส่งคำตอบมาที่นี่
import { enableWindowDrag, windowDragEnabled } from "./ui/windowDrag";
import { createEquipWindow } from "./ui/equipWindow";
import { mountPresetToggle } from "./ui/presetToggle";   // สลับพรีเซ็ต ชุด 1 | ชุด 2 (อุปกรณ์ + สเตตัส)
import { createEnhanceWindow, type EnhanceWindow, type SmithPage } from "./ui/enhanceWindow";
import { mountPlayPage, type PlayPage } from "./ui/playPage";
import { riderKeyOf } from "./mountRig";
import { ERROR_TEXT, setEnhanceVipUntil, type ElementErrorMsg, type ElementResultMsg, type ErrorMsg, type ForgeMsg, type MoveErrorMsg, type MoveResultMsg, type ResultMsg, type RerollMsg, type CardMsg, type UnelemMsg, type PlukMsg, type YanMsg } from "./ui/enhanceModel";
import { applyVignette, createToneWindow, TONE_PANEL_ID } from "./ui/toneWindow";
import { TONE_LABEL, VIGNETTE_STRENGTH, getSavedTone, getTone, getVignette, markToneNoticeSeen, toneNoticePending } from "./tone";
import { equipWindowEnabled } from "./ui/equipTheme";
import type { StatErrorCode } from "../../shared/statBatch";
import { deathUiEnabled } from "./ui/deathFlag";
import { bindDeathWindow } from "./ui/deathUi";
// หลัง deploy ไฟล์แยก (chunk) ที่เปิดค้างไว้เปลี่ยนชื่อ → โหลดไม่ได้ (ตลาด/หน้าต่างที่โหลดทีหลังเปิดไม่ขึ้น หน้าค้าง) = โหลดหน้าใหม่ให้เองครั้งเดียว (กันวน: จำเวลาไว้ใน sessionStorage)
// เข้าเกมแล้ว (started) = ห้ามรีโหลดเอง (เคยเด้งกลับหน้าเลือกตัวละคร/ช่อง 1 ตอนเปลี่ยนแมพ): ส่งวินิจฉัย + แจ้งเตือนเฉยๆ ให้ผู้เล่นกดรีเฟรชเองเมื่อสะดวก
const reloadOnStale = (why = "") => {
  try { diagPush(`stale-chunk ${String(why).slice(0, 100)}`); sendDiag("stale-chunk"); } catch { /* ข้าม */ }
  if (started) { try { toast("มีเวอร์ชันใหม่ของเกม ส่วนนี้เปิดไม่ได้ชั่วคราว · รีเฟรชหน้าเมื่อสะดวก", 6000); } catch { /* ข้าม */ } return; }
  try { const t = Number(sessionStorage.getItem("staleReloadAt") ?? 0); if (Date.now() - t < 60_000) return; sessionStorage.setItem("staleReloadAt", String(Date.now())); } catch { /* ไม่มี sessionStorage = ลองโหลดใหม่เลย */ }
  location.reload();
};
window.addEventListener("vite:preloadError", (e) => { e.preventDefault(); reloadOnStale(String((e as { payload?: unknown }).payload ?? "preloadError")); });
window.addEventListener("unhandledrejection", (e) => { if (/dynamically imported module|Importing a module script failed|error loading dynamically/i.test(String((e.reason as Error)?.message ?? e.reason))) reloadOnStale(String((e.reason as Error)?.message ?? e.reason)); });

interface Character { name: string; level: number; exp: number; look: Look; map?: string }

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const screens = ["loading", "login", "charselect", "create", "hud"];
function show(id: string) {
  if (id === "loading" && started) { diagPush("show:loading ถูกปฏิเสธ (เกมเริ่มแล้ว)"); return; }   // เกมเริ่มแล้วห้ามกลับหน้าโหลด (กดเข้าเกมซ้ำสองทีบนมือถือ: คำสั่งที่ช้ากว่าเคยทับหน้า HUD)
  for (const s of screens) $(s).hidden = s !== id;
  if (id === "loading") play?.loader.open(1);   // หน้าโหลดเกม (play_pack): เชื่อมต่อเซิร์ฟเวอร์
  else if (id !== "hud") play?.loader.close();   // ไปหน้าเลือก/สร้างตัวละคร/บัญชี = ปิดหน้าโหลด
  diagPush(`show:${id}`);
  clearTimeout(loadScreenTimer);
  if (id === "loading") loadScreenTimer = window.setTimeout(() => sendDiag("loading-screen"), 25_000);   // หน้าจอ "กำลังโหลด…" ค้างเกิน 25 วิ = ส่งขั้นตอนที่ผ่านมาให้เซิร์ฟเวอร์ดู
}
let loadScreenTimer = 0;
function say(id: string, text: string, ok = false) {
  const el = $(id);
  el.textContent = text;
  el.classList.toggle("ok", ok);
}

/** หน้าโหลดตอนเข้าแมพ/วาป: แถบทองวิ่งตามความคืบหน้าโหลดภาพ */
function setLoadingBar(p: number) {
  diagProgress = Math.max(diagProgress, p);
  const pct = Math.round(Math.max(0, Math.min(1, p)) * 100);
  $("warp-fill").style.width = `${pct}%`;
  $("warp-pct").textContent = `${pct}%`;
  $("warp-bar").setAttribute("aria-valuenow", String(pct));
  if (play?.loader.active) play.loader.progress(p);   // เข้าเกมครั้งแรก: หลอดของหน้าโหลด play_pack ตามความคืบหน้าจริง
}
/** ข้อมูลหน้าโหลดของแมพ: /loading/<แมพ>/info.json (ชื่อ ภาพ ตำแหน่งข้อความ เคล็ดลับ ฟอนต์) ไม่มีไฟล์ = หน้าโหลดแบบเรียบเดิม */
interface LoadInfo {
  name?: string; subtitle?: string; image?: string; imagePortrait?: string; tips?: string[];
  layout?: { wide?: LoadPos; portrait?: LoadPos };
  font?: { title?: string; weightTitle?: number; body?: string; weightBody?: number };
  titleSize?: { wide?: number; portrait?: number };
  levelMin?: number; levelMax?: number;   // ไม่มีฟิลด์ = ไม่แสดงป้ายเลเวล
}
interface LoadPos { align?: "right" | "center" | "left"; x?: number; y?: number }
const loadInfoCache = new Map<string, Promise<LoadInfo | null>>();
const fetchLoadInfo = (mapId: string) => {
  let p = loadInfoCache.get(mapId);
  if (!p) {
    p = fetch(`/loading/${mapId}/info.json`).then((r) => (r.ok ? (r.json() as Promise<LoadInfo>) : null)).catch(() => null);
    loadInfoCache.set(mapId, p);
  }
  return p;
};
let loadShown: { mapId: string; info: LoadInfo } | null = null;
let loadToken = 0;

function layoutLoadTitle() { if (loadShown) layoutTitle(loadShown.info); }
window.addEventListener("resize", layoutLoadTitle);

async function applyLoadInfo(mapId: string, token: number) {
  const info = await fetchLoadInfo(mapId);
  if (!info || token !== loadToken || $("warp").hidden) return;
  const w = $("warp"), base = `/loading/${mapId}/`;
  if (info.image) w.style.setProperty("--bg-wide", `url("${base}${info.image}")`);
  if (info.imagePortrait) w.style.setProperty("--bg-portrait", `url("${base}${info.imagePortrait}")`);
  else w.style.removeProperty("--bg-portrait");
  w.style.setProperty("--warp-title", `"${info.font?.title ?? "Pridi"}", "Pridi", "Chonburi", serif`);
  w.style.setProperty("--warp-title-w", String(info.font?.weightTitle ?? 600));
  $("warp-name").textContent = info.name ?? "";
  const sub = $("warp-sub");
  sub.textContent = info.subtitle ?? "";
  sub.hidden = !info.subtitle;                                    // subtitle ว่าง = ซ่อนบรรทัด
  const lv = $("warp-lv"), has = typeof info.levelMin === "number" && typeof info.levelMax === "number";
  lv.textContent = has ? `เลเวล ${info.levelMin} - ${info.levelMax}` : "";
  lv.hidden = !has;                                               // ไม่มี levelMin/levelMax = ไม่แสดงป้ายเลเวล
  // เคล็ดลับ: รวมของแมพนี้ + เคล็ดเกมทั่วไป (shared/data/loading_tips.json) สุ่ม แล้วสลับทุก 6 วินาทีระหว่างโหลดนาน ไม่ซ้ำอันเดิมติดกัน
  const pool = [...(info.tips ?? []), ...(LOADING_TIPS as { tips: string[] }).tips];
  const tipEl = $("warp-tip"); let tipAt = -1;
  const nextTip = () => { if (token !== loadToken || $("warp").hidden) return; let i = Math.floor(Math.random() * pool.length); if (pool.length > 1 && i === tipAt) i = (i + 1) % pool.length; tipAt = i; tipEl.textContent = `เคล็ดลับ: ${pool[i]}`; };
  nextTip();
  const tipTimer = window.setInterval(() => { if (token !== loadToken || $("warp").hidden) { clearInterval(tipTimer); return; } nextTip(); }, 6000);
  loadShown = { mapId, info };
  w.classList.add("rich");                                        // ต้องใส่ก่อนจัดวาง: ก่อนมี .rich ชื่อ display:none วัดความกว้างได้ 0 เคล็ดลับเลยไม่หยุดก่อนชื่อ
  layoutLoadTitle();
}
// ---- วินิจฉัยหน้าโหลดค้าง (มือถือ): เก็บ error/ไฟล์โหลดไม่ได้ไว้ ถ้าหน้าโหลดค้างเกิน 30 วิ ส่งสรุปไป /api/diag (เซิร์ฟเวอร์ log ไว้ดู ไม่เก็บลง DB)
const diagLog: string[] = [];
const diagPush = (s: string) => { diagLog.push(String(s).slice(0, 160)); if (diagLog.length > 14) diagLog.shift(); if (/^(wf |err |rej |loaderror|welcome:|pending )/.test(String(s))) console.info("[diag]", String(s)); };   // ขั้นวาป/หลุด/โหลดล้ม แสดงใน console ด้วย (ผู้เล่นส่งภาพ console มาได้ · หาต้นเหตุโหลดวนเฉพาะดัน/หอ 2026-11-13)
let diagWho = "";   // ชื่อตัวละคร (ไปกับรายงาน /api/diag · หาว่ารายงานไหนของใคร)
let diagPending: (() => string[]) | null = null;   // ไฟล์ที่ยังโหลดไม่เสร็จ (ฉากเกม)
(window as unknown as { __diag?: (s: string) => void }).__diag = diagPush;
/** สแต็กย่อ 4 บรรทัดแรก (ตัด URL) สำหรับรายงานวินิจฉัย */
const stackTop = (err: unknown): string => String((err as Error | undefined)?.stack ?? "").split("\n").slice(1, 5).map((s) => s.trim().replace(/https?:\/\/[^/]+\/assets\//, "")).join(" ; ");
addEventListener("error", (e) => diagPush(`err ${e.message} ${(e.filename ?? "").split("/").pop()}:${e.lineno}:${e.colno} | ${stackTop(e.error)}`));   // + คอลัมน์/สแต็ก (หาต้นเหตุหน้าโหลดค้างหลังออกดันเจี้ยน)
addEventListener("unhandledrejection", (e) => diagPush(`rej ${String((e as PromiseRejectionEvent).reason)}`));
let slowTimer = 0, diagSent = 0, diagMap = "", diagProgress = 0;
// แท็บซ่อน: rAF หยุดแต่ setTimeout ยังเดิน → รายงาน slow-load เท็จ (progress 0 · pending 0) เกือบ 80% · จำเวลาที่แท็บกลับมาแสดง แล้วนับ 30 วิใหม่จากตอนนั้น (ตรวจบั๊ก 2026-11-15)
let diagVisibleAt = 0;
document.addEventListener("visibilitychange", () => { if (!document.hidden) diagVisibleAt = performance.now(); });
const SLOW_LOAD_MS = 30_000;
function armSlowLoad(ms = SLOW_LOAD_MS) {
  clearTimeout(slowTimer);
  slowTimer = window.setTimeout(() => {
    const seen = performance.now() - diagVisibleAt;
    if (document.hidden || seen < SLOW_LOAD_MS) { armSlowLoad(document.hidden ? SLOW_LOAD_MS : SLOW_LOAD_MS - seen); return; }   // ซ่อนอยู่/เพิ่งกลับมา: ยังไม่นับว่าค้าง
    try { const p = diagPending?.() ?? []; diagPush(`pending ${p.length} ${p.slice(0, 6).join(",")}`); } catch { /* ข้าม */ }
    sendDiag("slow-load");
  }, ms);
}
(window as unknown as { __diagSend?: (k: string) => void }).__diagSend = (k) => sendDiag(k);
function sendDiag(kind: string) {
  if (diagSent >= 3) return;
  diagSent++;
  try {
    void fetch("/api/diag", { method: "POST", headers: { "Content-Type": "application/json" }, keepalive: true, body: JSON.stringify({
      kind, vis: document.visibilityState, who: diagWho, ua: navigator.userAgent.slice(0, 150), ch: getChannel(), map: diagMap, progress: Math.round(diagProgress * 100), tone: getTone(),
      vp: `${innerWidth}x${innerHeight}@${devicePixelRatio}`, mem: (navigator as unknown as { deviceMemory?: number }).deviceMemory ?? null, log: diagLog,
    }) }).catch(() => undefined);
  } catch { /* ข้าม */ }
}
function showLoadingBar(text: string, mapId?: string) {
  $("warp-text").textContent = text;
  setLoadingBar(0);
  diagMap = mapId ?? diagMap; diagProgress = 0;
  armSlowLoad();
  $("warp").classList.remove("rich");
  loadShown = null;
  const token = ++loadToken;
  $("warp").hidden = false;
  if (mapId) void applyLoadInfo(mapId, token);
}

// หอคอย 100 ชั้น: หน้าต่าง + ป้ายชั้น สร้างครั้งเดียวต่อหน้าเว็บ · ส่งข้อความผ่าน net ปัจจุบัน (ตั้งใหม่ทุกครั้งที่เข้าแมพ)
let towerApi: ReturnType<typeof mountTower> | null = null;
let towerSend: (m: ClientMsg) => void = () => {};
let towerMyName = "";
let dgResult: ReturnType<typeof import("./ui/dungeonResult")["mountDungeonResult"]> | null = null;
/** หน้าสรุป/ปุ่มออกดันเจี้ยน (โหลดตอนใช้ครั้งแรก) */
const dgResultUi = () => import("./ui/dungeonResult").then((r) => (dgResult ??= r.mountDungeonResult({ leave: () => liveNetRef?.send({ t: "dungeon_leave" }), stay: () => liveNetRef?.send({ t: "dungeon_stay" }), again: () => liveNetRef?.send({ t: "dungeon_again" }) })));
let liveNetRef: { send(m: ClientMsg): void } | null = null;
/** บอสโลกจบ (ฆ่าได้): รางวัลส่งเข้าจดหมายจากห้องที่แจกรางวัล → ขอนับป้ายแดงจดหมายใหม่ (ผู้ใช้แจ้ง 2026-10-30 "ของส่งมาแล้ว แต่ไม่ขึ้นสีแดง") · ประกาศจบที่ส่งซ้ำตอนต่อแชทใหม่ (live ไม่มี) ไม่ต้องขอ */
window.addEventListener("wb-over", (e) => {
  const d = (e as CustomEvent<{ outcome?: string; live?: boolean } | null>).detail;
  if (d?.outcome !== "killed" || !d.live) return;
  for (const ms of [15_000, 40_000]) setTimeout(() => liveNetRef?.send({ t: "mail_ping" }), ms);
});
let dgReady: ReturnType<typeof import("./ui/dungeonReady")["mountDungeonReady"]> | null = null;   // ห้องบอส: ปุ่มพร้อม + นับ 3 2 1 (โหลดเมื่อเข้าห้องบอส)   // หน้าสรุปผลดันเจี้ยน (โหลดตอนบอสตายครั้งแรก)
let dgArrived: ((mapId: string) => void) | null = null;
const dgSocial = { party: null as import("../../shared/protocol").PartyView | null, friends: [] as import("../../shared/protocol").FriendView[], guild: [] as import("../../shared/protocol").GuildMemberView[] };   // หน้าต่างดันเจี้ยน: ปาร์ตี้/เพื่อน/กิลด์ล่าสุดจากแชท   // หน้าต่างดันเจี้ยน: วาปมาล็อบบี้แล้วเปิดหน้าต่างต่อ
let dgMenuInfo: ((m: Extract<import("../../shared/protocol").ServerMsg, { t: "dg_room" | "dg_rooms" | "dg_stats" }>) => void) | null = null;   // ห้องรอของหน้าต่างดันเจี้ยนรับ tower_info (สมาชิกปาร์ตี้)
let towerCharFrame: import("./ui/wingPreview").CharFrameFn | null = null;   // ท่ายืนตัวเรา (ปุ่ม "ลองใส่" สกินรางวัลหอคอย) · ตั้งตอนสร้างฉาก
const towerUi = () => (towerApi ??= mountTower({ send: (m) => towerSend(m), toast: (t) => toast(t), myName: () => towerMyName, charFrame: (d, ms) => towerCharFrame?.(d, ms) ?? null }));
let toastTimer = 0;
/** ข้อความผูก/เข้าสู่ระบบ Google ล้มเหลว → ไทยที่บอกวิธีแก้ (Supabase ส่งอังกฤษ ผู้เล่นงง) */
function oauthErrorTh(raw: string): string {
  const m = raw.toLowerCase();
  if (/already (been )?linked|identity_already_exists|already registered|already exists/.test(m)) return "Google นี้ผูกกับบัญชีอื่นอยู่แล้ว (เคยเข้าเกมด้วย Google นี้) · ออกจากระบบแล้วกด \"เข้าสู่ระบบด้วย Google\" เพื่อเข้าตัวละครเดิม หรือเลือก Google บัญชีอื่น";
  if (/manual linking|linking is disabled|manual_linking/.test(m)) return "ตอนนี้ผูก Google ยังใช้ไม่ได้ (ระบบกำลังเปิด) · ใช้ปุ่ม \"ผูกอีเมล + รหัสผ่าน\" แทนได้เลย เก็บตัวละครไว้ถาวรเหมือนกัน และเข้าจากเครื่องอื่นได้";
  if (/disallowed_useragent|access_denied|denied/.test(m)) return "Google ไม่อนุญาตให้เข้าจากเบราว์เซอร์นี้ ลองเปิดเกมด้วย Chrome หรือ Safari แล้วผูกอีกครั้ง";
  if (/popup|cancel/.test(m)) return "ยกเลิกการผูก Google";
  return `ผูก Google ไม่สำเร็จ: ${raw}`;
}
/** เบราว์เซอร์ในแอป (LINE/Facebook/Instagram ฯลฯ) — Google บล็อกการล็อกอินจากที่นี่ */
const inAppBrowser = (): boolean => /FBAN|FBAV|FB_IAB|Instagram|Line\/|MicroMessenger|TikTok|Snapchat|; wv\)/i.test(navigator.userAgent);
/** กลับจากหน้า Google พร้อม error ใน URL (เช่น ?error_description=...) → จับไว้ก่อน supabase เคลียร์ URL */
const OAUTH_RETURN_ERROR: string | null = (() => {
  try {
    const q = new URLSearchParams(location.search), h = new URLSearchParams(location.hash.replace(/^#/, ""));
    const raw = q.get("error_description") ?? h.get("error_description") ?? q.get("error_code") ?? h.get("error_code");
    if (!raw) return null;
    history.replaceState(null, "", location.pathname);
    return oauthErrorTh(raw.replace(/\+/g, " "));
  } catch { return null; }
})();

function toast(text: string, ms = 2600) {
  const el = $("toast");
  el.textContent = text;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (el.hidden = true), ms);
}

/** ลิงก์ที่ยังไม่มีปลายทาง (href="#" data-soon) และปุ่มตั้งค่าใน footer ทำงานได้แม้ยังไม่ได้ตั้งค่า Supabase */
function bindChrome() {
  document.querySelectorAll<HTMLAnchorElement>("a[data-soon]").forEach((a) => {
    a.addEventListener("click", (e: MouseEvent) => {
      if (a.getAttribute("href") !== "#") return;
      e.preventDefault();
      toast("เร็ว ๆ นี้");
    });
  });

  const btn = document.getElementById("btn-settings"), pop = document.getElementById("settings-pop"), fx = document.getElementById("opt-fx") as HTMLInputElement | null;
  if (!btn || !pop || !fx) { try { document.body.classList.toggle("no-fx", localStorage.getItem("fx") === "off"); } catch { /* ข้าม */ } return; }   // หน้าเข้าเล่นใหม่ (play_pack) ไม่มีปุ่มตั้งค่านี้
  btn.onclick = () => {
    pop.hidden = !pop.hidden;
    btn.setAttribute("aria-expanded", String(!pop.hidden));
  };
  let fxOn = true;
  try { fxOn = localStorage.getItem("fx") !== "off"; } catch {}
  fx.checked = fxOn;
  document.body.classList.toggle("no-fx", !fxOn);
  fx.onchange = () => {
    document.body.classList.toggle("no-fx", !fx.checked);
    try { localStorage.setItem("fx", fx.checked ? "on" : "off"); } catch {}
  };
}

let sb: SupabaseClient;
let started = false;
let creator: Creator | null = null;

/** หน้าสร้างตัวละคร: guest = มาจากปุ่มผู้เยี่ยมชม ยังไม่มีบัญชี จะสร้างบัญชีตอนกดยืนยัน */
let guestFlow = false;
/** ช่องที่กำลังสร้างตัวละคร (มาจากหน้าเลือกตัวละคร) · null = ผู้เล่นใหม่ที่ยังไม่มีตัวละครเลย (เส้นทางเดิม) */
let createSlot: number | null = null;
function showCreate(guest = false) {
  guestFlow = guest;
  $("btn-create").textContent = guest ? "เข้าเกม" : "สร้างตัวละคร";
  $("btn-create-back").hidden = !guest && createSlot === null;
  $("create-guest-note").hidden = !guest;
  say("create-msg", "");
  show("create");
  creator ??= new Creator($<HTMLCanvasElement>("preview"));
  creator.init();
  $<HTMLInputElement>("char-name").focus();
}

const API_TIMEOUT_MS = 15_000;
/** เรียก API ของเกม · หมดเวลา 15 วิ (เดิมไม่มี: fetch ค้าง = ค้างหน้า "กำลังโหลด" จนรีเฟรชเอง) · GET ล้ม/หมดเวลา = ลองซ้ำเอง 1 ครั้ง (POST ไม่ลองซ้ำ กันสร้างซ้ำ) · ยังล้ม = throw (ตรวจบั๊ก 2026-11-15) */
async function api(path: string, session: Session, init: RequestInit = {}) {
  const once = async () => {
    const ac = new AbortController(), t = setTimeout(() => ac.abort(), API_TIMEOUT_MS);
    try {
      const r = await fetch(path, {
        ...init,
        signal: ac.signal,
        headers: { ...init.headers, Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" },
      });
      const body = await r.json().catch(() => ({}));
      return { ok: r.ok, status: r.status, body };
    } finally { clearTimeout(t); }
  };
  if (init.method && init.method !== "GET") return once();
  try { return await once(); } catch (e) { diagPush(`api retry ${path} ${e instanceof Error ? e.name : String(e)}`); return once(); }
}

/** หน้าเลือกเส้นทาง "ผู้เล่นใหม่ / ผู้ชำนาญ MMORPG" (ขั้น A: UI + บันทึกค่าเท่านั้น) — ค่าเริ่มต้นเปิด · ?onboard=0 = ข้าม
 *  เรียกก่อน startGame ที่สองจุด: (ก) หลังสร้างตัวละคร (ข) ตัวละครเดิมที่ Lv.1 EXP 0 · ไม่ใช่ Lv.1 EXP 0 / ปิด = ไม่โหลดหน้านี้เลย · ที่เหลือ (เคยเลือกแล้วหรือยัง/ที่เก็บ localStorage + user_metadata) อยู่ใน ui/onboardChoice */
let choosing = false;
async function choosePath(ch: Character, session: Session): Promise<void> {
  if (!onboardEnabled(location.search) || !onboardEligible(ch)) return;
  choosing = true;
  play?.loader.close();
  diagPush("choosePath ask");
  try {
    const m = await import("./ui/onboardChoice");
    await m.runOnboardChoice(ch, { userId: session.user.id, metadata: session.user.user_metadata, updateMetadata: (data) => sb.auth.updateUser({ data }) });
  } catch (e) { console.warn("หน้าเลือกเส้นทางข้าม (เข้าเกมต่อตามปกติ)", e); } finally { choosing = false; diagPush("choosePath done"); }
}

/** หน้าเลือกตัวละคร (หลายตัวละครต่อบัญชี) — ปิดด้วย ?charselect=0 (กลับเส้นทางเดิม: เข้าเกมด้วยตัวละครเดียวทันที) */
const charSelectOn = new URLSearchParams(location.search).get("charselect") !== "0";
let entering = false;   // กำลังเข้าเกมจากหน้าเลือกตัวละคร (กันแตะซ้ำ)
let csApi: ReturnType<typeof import("./ui/charSelect").mountCharSelect> | null = null;
let csSession: Session | null = null;
async function showCharSelect(view: import("../../shared/charSlots").CharSlotsView, session: Session, pick?: number) {
  csSession = session;
  if (!csApi) {
    const m = await import("./ui/charSelect");
    csApi = m.mountCharSelect($("charselect"), {
      call: (act, body) => api(`/api/characters/${act}`, csSession!, { method: "POST", body: JSON.stringify(body) }) as never,
      enter: async (info) => {
        if (started || entering) return;   // แตะ "เข้าเกม" ซ้ำ/ดับเบิลแท็ป: ทำครั้งเดียว (ซ้ำเดิมทำให้หน้าโหลดทับเกมที่เริ่มแล้ว)
        entering = true;
        const s = csSession!;
        const v = csApi!.view();
        if (v && info.slot !== v.active) {   // สลับตัวละครที่ server (เก็บตัวเดิมเข้าตู้ ใส่ตัวที่เลือก) แล้วค่อยเข้าเกม
          const r = await api("/api/characters/select", s, { method: "POST", body: JSON.stringify({ slot: info.slot }) }).catch(() => null);   // เน็ตล้ม/หมดเวลา = แจ้ง ไม่ค้าง entering (ตรวจบั๊ก 2026-11-15)
          if (!r?.ok) { entering = false; toast(r?.body.error ?? "สลับตัวละครไม่สำเร็จ ลองใหม่อีกครั้ง", 5000); return; }
          if (r.body.view) csApi!.refresh(r.body.view);
        }
        const ch: Character = { name: info.name!, level: info.level ?? 1, exp: info.exp ?? 0, look: { gender: info.gender, hair: info.hair, eyes: info.eyes } as Look, map: info.map };
        csApi!.hide(); show("loading");
        await choosePath(ch, s);
        startGame(ch, s);
      },
      create: (slot) => { createSlot = slot; showCreate(false); },
      logout: async () => { await sb.auth.signOut(); location.reload(); },
      toast: (t) => toast(t, 3500),
    });
  }
  show("charselect");
  csApi.show(view, pick);
}

/** API ตอบ 401: ลองต่ออายุ token 1 ครั้งก่อน (token ในเครื่องหมดอายุ/ต่ออายุไม่ทัน ≠ หลุดจากระบบ) · คืน session ใหม่ของบัญชีเดิม หรือ null */
async function refreshedSession(old: Session): Promise<Session | null> {
  const r = await Promise.race([sb.auth.refreshSession().catch(() => null), new Promise<null>((res) => setTimeout(() => res(null), 8000))]);
  const s = r?.data.session ?? null;
  return s && s.user?.id === old.user.id && s.access_token !== old.access_token ? s : null;
}
/** ออกจากระบบเพราะ server ไม่รับ token: เฉพาะเครื่อง/แท็บนี้ (scope local) · เดิม signOut() = global เพิกถอนทุกเซสชันของบัญชี แท็บ/เครื่องอื่นหลุดตามไปหมด */
const signOutHere = () => sb.auth.signOut({ scope: "local" }).catch(() => undefined);

/** ล็อกอินแล้ว: มีตัวละครหรือยัง · เน็ตล้ม/หมดเวลา = กลับหน้าเข้าเกมพร้อมข้อความ ไม่ค้างหน้าโหลด (ตรวจบั๊ก 2026-11-15) */
async function afterLogin(session: Session) {
  try { await afterLoginInner(session); }
  catch (e) {
    diagPush(`afterLogin rej ${e instanceof Error ? e.name : String(e)}`);
    if (!started && !$("loading").hidden) { say("login-msg", "โหลดตัวละครไม่สำเร็จ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่อีกครั้ง"); show("login"); }
  }
}
async function afterLoginInner(session: Session) {
  diagPush(`afterLogin started=${started} guest=${guestFlow} choosing=${choosing} slot=${createSlot} csHidden=${$("charselect").hidden}`);
  if (started || guestFlow || choosing) return; // ระหว่างสร้างตัวละครผู้เยี่ยมชม ฟอร์มจัดการเอง · ระหว่างเลือกเส้นทางไม่เริ่มซ้ำ
  if (createSlot !== null || (charSelectOn && !$("charselect").hidden)) return;   // อยู่หน้าเลือกตัวละคร/กำลังสร้างตัวในช่อง: token ต่ออายุแล้วเรียกซ้ำ ไม่รีเซ็ตหน้า
  show("loading");
  if (charSelectOn) {   // หน้าเลือกตัวละคร: มีตัวละครอย่างน้อยหนึ่งตัว = ให้เลือกก่อนเข้าเกม · ไม่มีเลย = สร้างตัวแรก (เส้นทางเดิม)
    let cs = await api("/api/characters", session);
    if (cs.status === 401) { const s2 = await refreshedSession(session); if (s2) { session = s2; cs = await api("/api/characters", session); } }
    if (cs.status === 401) { await signOutHere(); play.showLogin(); show("login"); return; }
    if (cs.ok && cs.body && Array.isArray(cs.body.slots)) {
      const view = cs.body as import("../../shared/charSlots").CharSlotsView;
      if (view.active > 0 || view.slots.some((s) => s.state === "filled")) {
        createSlot = null;
        try { await showCharSelect(view, session); return; } catch (e) { console.warn("หน้าเลือกตัวละครโหลดไม่ได้ ใช้เส้นทางเดิม", e); csApi = null; $("charselect").hidden = true; show("loading"); }   // พังตรงไหน = เข้าเกมด้วยตัวที่เล่นอยู่แบบเดิม ไม่ให้ค้าง
      } else {
        createSlot = null; showCreate(!!session.user.is_anonymous); return;
      }
    }   // โหลดรายการช่องไม่ได้ (เซิร์ฟเวอร์เก่า/ล้ม) = ใช้เส้นทางเดิมด้านล่าง
  }
  let r = await api("/api/character", session);
  if (r.status === 401) { const s2 = await refreshedSession(session); if (s2) { session = s2; r = await api("/api/character", session); } }
  if (r.status === 401) { await signOutHere(); play.showLogin(); show("login"); return; }
  if (!r.ok) { say("login-msg", r.body.error ?? "โหลดตัวละครไม่สำเร็จ ลองใหม่อีกครั้ง"); show("login"); return; }
  if (r.body.character) { await choosePath(r.body.character, session); startGame(r.body.character, session); }   // (ข) ตัวละครเดิม
  else showCreate(!!session.user.is_anonymous);
}

let viewportSync: ViewportSync | null = null;
async function startGame(ch: Character, session: Session) {
  diagPush(`startGame started=${started}`);
  if (started) return;
  started = true;
  // ผู้ชำนาญ MMORPG (เลือกไว้ที่หน้าเลือกเส้นทาง · ปิดทั้งหมดด้วย ?veteranbot=0): ไม่เด้งเควสเอง + บอทฟาร์มถึง Lv.10 · ผู้เล่นใหม่/ยังไม่เคยเลือก = เหมือนเดิมทุกอย่าง
  const vet = isVeteran(session.user.id, location.search);
  let vbot: VeteranBotHandle | null = null;
  show("hud");
  play?.loader.open(2);
  if (fullscreenModeEnabled(location.search)) void import("./ui/fullscreenMode").then((m) => m.mountFullscreen()).catch(() => undefined);   // เต็มจอ (Android/คอม): แตะครั้งแรกเข้าเอง + สวิตช์ในตั้งค่า (โหลดด้วย dynamic import)
  if (rotateHintEnabled(location.search) && detectDevice() === "mobile") import("./ui/rotateHint").then((m) => m.startRotateHint()).catch(() => undefined);   // มือถือ: popup หมุนจอ/ป้ายเต็มจอ (?rotatehint=0 ปิด)
  showLoadingBar(`กำลังเข้าสู่ ${getMap(ch.map).name}…`, ch.map ?? "ban-pak-ao");
  const bars = createHud(ch.name);
  // การ์ดตัวละครใหม่ (HP/SP): เปิดเป็นค่าเริ่มต้น · ?hudcard=0 = กลับไปใช้กรอบสถานะเดิม (#hud-status) · ซ่อน/แสดงได้ที่ตั้งค่า > การแสดงผล
  let hudCard: HudCard | null = null;
  let cardUntil = 0;   // บัตร VIP หมดอายุเมื่อ (ms) จาก mall_state ตอนเข้าเกม/ซื้อบัตร → ป้าย EXP +20% ข้างชื่อ
  type HintFn = (cls: import("../../shared/classConfig").ClassId | null | undefined) => void;
  let statHint = null as HintFn | null;
  void import("./ui/statHint").then((m) => { statHint = m.mountStatHint(document.getElementById("stat-panel")!, statDesignEnabled() ? undefined : () => net.send({ t: "stat_reset" })); statHint(lastStats?.cls); }).catch(() => undefined);   // แนะนำค่าพลังตามอาชีพ
  let lastStats: import("../../shared/protocol").PlayerStats | null = null;
  let rbRefresh: (() => void) | null = null;   // หน้าจุติเปิดอยู่: วาดใหม่เมื่อค่าพลัง/เบี้ยเปลี่ยน   // stats ที่มาก่อนโมดูลโหลดเสร็จ
  void import("./ui/equipCompare").then((m) => m?.setCompareContext(() => ({ level: lastStats?.level ?? 1, equip: lastStats?.equip ?? {}, equipInst: lastStats?.equipInst }))).catch(() => { /* โหลดไม่ได้ = ไม่มีเทียบอุปกรณ์ */ });   // ใช้เทียบอุปกรณ์ในการ์ดรายละเอียดของกระเป๋า (โหลดแยก)
  if (tooltipEnabled(location.search)) enableItemTooltips(() => ({ level: lastStats?.level ?? 1, equip: lastStats?.equip ?? {}, equipInst: lastStats?.equipInst, cls: lastStats?.cls }));   // ทูลทิปไอเทม ?tooltip=1 (โหลดแบบ dynamic)
  if (new URLSearchParams(location.search).get("hudcard") !== "0") import("./ui/hudCard").then((m) => { hudCard = m.createHudCard(ch.name, ch.look); if (lastStats) hudCard.stats(lastStats); hudCard.vip(cardUntil); });

  let net = new Net(session.access_token);
  // token ต่อใหม่/วาป/แชท (client/src/authKeep.ts): แท็บซ่อน supabase-js ไม่ต่ออายุเอง → ต่อล่วงหน้าเองทุกนาที (Web Worker) · ไม่ได้ token ใหม่ = token ล่าสุดของบัญชีนี้ (เดิม = token ตอนเริ่มเกม หมดอายุใน 1 ชม.)
  const tokens = createTokenSource(sb.auth, session, SESSION_TIMEOUT_MS);
  bgTicker(() => { if (document.hidden) void tokens.keepFresh(); }, KEEP_FRESH_EVERY_MS);
  // การเชื่อมต่อ/เปลี่ยนแมพทั้งหมดผ่านตัวควบคุมเดียว (warpFlow.ts): รุ่นล่าสุดชนะ · หน้าจอโหลดอยู่จนเข้าแมพสำเร็จ · หมดเวลา = ลองใหม่ แล้วบอกผู้เล่น (ไม่ค้างเงียบ)
  // หลุดโดยไม่ได้ตั้งใจ: ต่อใหม่เองสูงสุด 5 ครั้ง · ถูกเตะ (บัญชีเข้าที่อื่น) ไม่ต่อใหม่
  const makeNet = async (): Promise<Net> => new Net(await tokens.token());   // ขอ token ใหม่ไม่ทัน/ไม่ได้ = token ล่าสุดของบัญชีนี้ (ไม่ค้างตรงนี้)
  const flow: WarpFlow<Net> = new WarpFlow<Net>({
    hidden: () => document.hidden,
    setTimer: (fn, ms) => window.setTimeout(fn, ms),
    clearTimer: (id) => window.clearTimeout(id),
    makeNet,
    closeNet: (n) => n.dispose(),
    restartScene: (map, n) => { restStop?.(); net = n; scene.warpTo(map ?? scene.mapId, n); },
    showLoading: (text, map) => showLoadingBar(text, map ?? scene.mapId),
    hideLoading: () => { clearTimeout(slowTimer); setLoadingBar(1); play?.loader.done(); setTimeout(() => { $("warp").hidden = true; }, 250); },
    onLost: () => { restStop?.(); resumedReset?.(); vbot?.bot.connectionLost(); document.dispatchEvent(new CustomEvent("net-lost")); },   // net-lost: ตีออโต้ที่ช่างตีบวกหยุด   // หลุดการเชื่อมต่อ/วาป: บอทหยุด ไม่เปิดใหม่เอง
    fail: (kind) => {
      if (kind === "kicked" || kind === "idle") clearAutoResume();
      $("dc-text").textContent = kind === "kicked" ? "บัญชีนี้เข้าเกมจากอุปกรณ์อื่น การเชื่อมต่อนี้จึงถูกปิด"
        : kind === "idle" ? "ตัดการเชื่อมต่อเพราะไม่ได้ขยับนาน (ตัวละครบันทึกแล้ว) กดเชื่อมต่อใหม่เพื่อกลับเข้าเกม"
        : kind === "join" ? `เข้าแมพไม่สำเร็จ (เชื่อมต่อไม่ติดหลังลองหลายครั้ง) กดเชื่อมต่อใหม่เพื่อเข้าแมพที่บันทึกไว้ [${flow.diag.opened ? "เชื่อมต่อเซิร์ฟเวอร์ได้" : "เชื่อมต่อเซิร์ฟเวอร์ไม่ติด"} · โหลดภาพ ${Math.round(flow.diag.progress * 100)}%]`
        : "หลุดการเชื่อมต่อกับเซิร์ฟเวอร์ ตัวละครออกจากแมพแล้ว";
      restStop?.();
      play?.loader.close();
      $("warp").hidden = true;
      $("dc").hidden = false;
    },
  });
  { const wl = flow.log, push = wl.push.bind(wl); wl.push = (...a: string[]) => { for (const x of a) diagPush(`wf ${x} st=${flow.state} op=${flow.diag.opened} pr=${Math.round(flow.diag.progress * 100)}`); return push(...a); }; }   // วินิจฉัยหน้าโหลดค้างตอนวาป/ออกดันเจี้ยน: ลำดับเหตุการณ์ของ WarpFlow ไปกับรายงาน /api/diag
  document.addEventListener("visibilitychange", () => { if (!document.hidden) flow.resume(); });   // กลับมาเห็นหน้า: เริ่มนับเวลาเข้าแมพใหม่ (ระหว่างซ่อนภาพไม่โหลด)
  $("set-switch-char").onclick = () => location.reload();   // กลับไปหน้าเลือกตัวละคร (รีโหลด: เซสชันเดิมอยู่ · ออกจากแมพแล้วบันทึกอัตโนมัติ)
  $("logout").onclick = async () => {
    clearAutoResume();
    if (session.user.is_anonymous && !confirm("ตัวละครผู้เยี่ยมชมจะหายไปถาวรหลังออกจากระบบ ถ้ายังไม่ได้ผูก Google ต้องการออกจริงหรือไม่?")) return;
    net.close();
    chat.close();
    await sb.auth.signOut();
    location.reload();
  };

  // ผู้เยี่ยมชม: ผูก Google เพื่อเก็บตัวละครไว้ถาวร (ต้องเปิด Manual Linking ใน Supabase)
  const link = $<HTMLButtonElement>("link-google");
  link.hidden = !session.user.is_anonymous;
  if (OAUTH_RETURN_ERROR && session.user.is_anonymous) toast(OAUTH_RETURN_ERROR, 12000);   // กลับมาจาก Google พร้อม error (เช่น Google นี้ผูกบัญชีอื่นอยู่)
  link.onclick = async () => {
    if (inAppBrowser()) { toast("Google ไม่อนุญาตในเบราว์เซอร์ในแอป (LINE/Facebook ฯลฯ) · เปิดเกมด้วย Chrome หรือ Safari แล้วผูกอีกครั้ง", 9000); return; }
    const { error } = await sb.auth.linkIdentity({ provider: "google", options: { redirectTo: location.origin } });
    if (error) toast(oauthErrorTh(error.message), 12000);
  };
  // ผูกอีเมล+รหัสผ่านให้ผู้เยี่ยมชม (ย้ายเครื่องได้) · บัญชีถาวรแล้ว = แสดงว่าผูกกับอะไร
  const linkEmail = $<HTMLButtonElement>("link-email"), accInfo = document.getElementById("acc-info");
  linkEmail.hidden = !session.user.is_anonymous;
  if (!session.user.is_anonymous && accInfo) {
    const providers = (session.user.identities ?? []).map((i) => i.provider === "google" ? "Google" : i.provider === "email" ? "อีเมล" : i.provider).join(" + ");
    accInfo.hidden = false; accInfo.firstElementChild!.textContent = `บัญชีนี้ผูกกับ ${session.user.email ?? providers} · เข้าสู่ระบบจากเครื่องอื่นด้วยวิธีเดียวกันได้`;
  }
  if (session.user.is_anonymous) void import("./ui/linkAccount").then((m) => {
    const ui = m.mountLinkAccount({ link: (email, password) => sb.auth.updateUser({ email, password }) });
    linkEmail.onclick = () => ui.open();
  }).catch(() => undefined);

  if (compactHudEnabled(location.search) && !hud2Enabled()) void import("./ui/compactHud").then((m) => m.mountCompactHud()).catch(() => { /* โหลดไม่ได้ = เลย์เอาต์เดิม */ });   // ?compacthud: HUD มือถือกะทัดรัด (ค่าเริ่มต้นเปิดเฉพาะมือถือ · ?compacthud=0 ปิด)
  const scene = new GameScene(net, ch.map ?? "ban-pak-ao");
  scene.onDropInfo = (m) => dropInfoUi?.handle(m);   // สรุปโบนัสดรอป (ui/dropInfo.ts)
  towerCharFrame = (d, ms) => scene.previewFrame(d, ms);
  // สไปรต์รายอาชีพ (?class=1 เท่านั้น): โหลดโมดูล+ข้อมูลท่าด้วย dynamic import ไม่เปิด = ไม่โหลดอะไรเลย · โหลดไม่ได้ = ใช้ภาพเดิม
  if (classEnabled(location.search)) {
    scene.classHost = await import("./classSprites/host").then((m) => m.loadClassHost()).catch(() => null);
    // เอฟเฟกต์บัฟของสไปรต์อาชีพ (ตาลุกเป็นไฟ/ตาเหยี่ยว/เงาพราง/ให้พร) — โหลดไม่ได้ = ไม่มีเอฟเฟกต์ เกมเล่นต่อได้
    if (scene.classHost) scene.buffVfx = await import("./classSprites/buffVfx").then((m) => m.createBuffVfx(scene, (id) => scene.vfxView(id))).catch(() => null);
  }
  if (soundEnabled(location.search)) scene.onImpact = (i) => { const gunSkill = i.cls === "gun" && i.skill && !i.victimMe; if (gunSkill && !i.crit) return; snd?.impact({ ...i, ...(gunSkill ? { critOnly: true } : {}), cls: i.cls === "gun" ? "gunner" : i.cls === "twinblade" ? "twinblade" : null }); };   // ตอนนี้มีเสียงตีเฉพาะสายปืน (ชื่อเสียง gunner = ClassId gun) อาชีพอื่นใช้เสียงเดิม   // เสียงตี ?sound=1: เล่นตอนเฟรมที่ตีโดน
  // สถานะบัฟ/ดีบัฟ (B2): ปิดเป็นค่าเริ่มต้น · ?status=1 = โหลดโมดูลแสดงผลด้วย dynamic import (main chunk ไม่มีโค้ดนี้) โหลดไม่ได้ = เกมเล่นต่อตามปกติ
  if (statusEnabled(location.search)) await import("./ui/statusFx").then((m) => {
    scene.statusHook = m.mountStatusFx(scene.statusHost());
    m.setBuffIconResolver((k) => scene.skillsMsg?.defs.find((d) => d.id === k)?.iconId ?? null);   // วงบัฟของตัวเองแสดงไอคอนสกิล
    // ตัวช่วยทดสอบชั่วคราว (เฉพาะ ?status=1 · จนกว่าจะมีแถบสกิล): เลือกมอนแล้วพิมพ์ในคอนโซล cast("muay_v1_a1") หรือ cast("muay_v1_b1") — server ตัดสินทุกอย่างเหมือนปุ่มจริง
    (window as unknown as Record<string, unknown>).cast = (id: string, target?: string) => net.send({ t: "skill", id: String(id), target: target ?? scene.statusTargetId() ?? "" });
  }).catch((e) => console.warn("แสดงสถานะไม่ได้ (เล่นต่อตามปกติ)", e));
  // กระสุนสายปืน/ฤๅษี (?ranged=1 เท่านั้น · ภาพล้วน): ไม่เปิด = ไม่โหลดอะไร ดาเมจขึ้นตามเดิม
  if (rangedEnabled(location.search)) scene.ranged = await import("./ranged/rangedFx").then((m) => m.createRangedFx(scene)).catch(() => null);
  if (netDebugEnabled()) { const d = new NetDebug(); scene.dbg = d; (window as unknown as { __netdbg?: NetDebug }).__netdbg = d; const prev = Net.tapSend; Net.tapSend = (m) => { prev?.(m); d.onSend(m); }; }   // แผงวัดการเดินกระตุก (?netdebug=1 เท่านั้น)
  // วาป: หน้าจอดำ "กำลังเดินทาง" → ต่อ server ใหม่ (Worker ส่งไปห้องของแมพปลายทางตามที่บันทึกใน D1) → โหลดฉากใหม่
  towerSend = (m) => net.send(m); towerMyName = ch.name; diagWho = ch.name; diagPending = () => scene.pendingLoads();
  scene.onTowerMsg = (m) => { if (m.t === "dg_ready_state") { void import("./ui/dungeonReady").then((r) => { (dgReady ??= r.mountDungeonReady((x) => liveNet.send(x))).handle(m); }); return; } if (m.t === "dungeon_end") { void dgResultUi().then((r) => r.show(m)); } else if (m.t === "dungeon_again") { void dgResultUi().then((r) => r.again()); } else if (m.t === "dg_room" || m.t === "dg_rooms" || m.t === "dg_stats") dgMenuInfo?.(m); else if (m.t === "tower_info") towerUi().handleInfo(m); else if (m.t === "tower_open") towerUi().open();   /* หอคอยปิดไว้ก่อน (ผู้ใช้สั่ง 2026-10-25) · เดิม towerUi().open() */ else if (m.t === "tower") towerUi().handleState(m); else if (m.t === "tower_end") towerUi().handleEnd(m); else if (m.t === "tower_rank") towerUi().handleRank(m); else if (m.t === "tower_dmg") towerUi().handleDmg(m.list); };
  scene.onWarp = (map, name) => { vbot?.bot.connectionLost(); towerUi().hideHud(); dgReady?.hide(); document.dispatchEvent(new CustomEvent("rd-map", { detail: { map } })); flow.warp(map, name); };   // วาป: บอทหยุด (เหมือนเดิม)
  scene.onUnknownMap = (map) => { $("dc-text").textContent = `แมพ ${map} ไม่มีในเวอร์ชันของเครื่องคุณ (เกมอัปเดตแล้ว) กดเชื่อมต่อใหม่เพื่อโหลดเวอร์ชันล่าสุด`; play?.loader.close(); $("warp").hidden = true; $("dc").hidden = false; };
  flow.adopt(net);   // การเชื่อมต่อแรก: เริ่มจับเวลาเข้าแมพด้วย
  // ปุ่มทดสอบเสื้อ/กางเกง/อาวุธ: ซ่อนไว้ (hidden ใน index.html) ปลดเฉพาะเมื่อ URL มี ?testgear
  if (new URLSearchParams(location.search).has("testgear")) for (const id of ["tunic-test", "pants-test", "weapon-test"]) $(id).hidden = false;
  $("weapon-test").onclick = () => {
    const name = scene.cycleWeapon();
    $("weapon-test").textContent = `อาวุธ: ${name ?? "มือเปล่า"}`; // ยังไม่มีชื่อไทยใน weapons2.json ใช้ id
    $("weapon-test").setAttribute("aria-pressed", String(!!name));
  };
  $("pants-test").onclick = () => {
    const id = scene.cyclePants();
    $("pants-test").textContent = `กางเกง: ${id ?? "ไม่ใส่"}`;
    $("pants-test").setAttribute("aria-pressed", String(!!id));
  };
  $("tunic-test").onclick = () => {
    const id = scene.cycleOutfit();
    $("tunic-test").textContent = `เสื้อ: ${id ?? "ไม่ใส่"}`;
    $("tunic-test").setAttribute("aria-pressed", String(!!id));
  };
  scene.onLoadProgress = (p) => { setLoadingBar(p * 0.95); flow.progress(p); };   // ภาพยังโหลดคืบหน้า = ต่ออายุตัวจับเวลาเข้าแมพ (เน็ตมือถือช้าไม่ถูกนับว่าล้มเหลว)
  let announced = false;   // หน้าต่างประกาศเด้งครั้งเดียวต่อการเข้าเกม (ย้ายแมพ/ต่อใหม่ไม่เด้งซ้ำ)
  // คิวหน้าต่างที่เด้งตอนเข้าเกม (ผู้ใช้สั่ง 2026-11-03): ประกาศ iframe (ถ้าเปิดไว้) → ประกาศข่าวสาร → รางวัลล็อกอิน (รอ entryGate) ไม่ซ้อนกัน
  type NoticeWin = import("./ui/announceWindow").NoticeWindow;
  let setNotice: (n: NoticeWin | null) => void = () => undefined;
  const noticeP = new Promise<NoticeWin | null>((r) => { setNotice = r; setTimeout(() => r(null), 15_000); });   // โหลดหน้าต่างไม่สำเร็จ = ข้าม (หน้าอื่นยังเด้งได้)
  let entryDone: () => void = () => undefined;
  const entryGate = new Promise<void>((r) => { entryDone = r; });
  scene.onMapReady = (id, name) => {
    viewportSync?.kick();   // เข้าแมพ: อ่านขนาดจริงใหม่
    setLoadingBar(1);
    if (!announced) {
      announced = true;
      setTimeout(() => void (async () => {
        try { await import("./ui/announcePopup").then((m) => new Promise<void>((res) => m.showAnnouncement(0, res))); } catch { /* ข้าม */ }
        try { await (await noticeP)?.autoOpen(); } catch { /* ข้าม */ }
        entryDone();
      })(), 500);
    }
    const ch = getCurrentChannel();
    $("minimap-name").textContent = ch > 1 ? `${name} · ${channelLabel(ch)}` : name;
    chat.setMap(roomName(id, ch));   // ชื่อห้อง (แมพ+ช่อง) — ตรงกับที่ ChatHub รายงานของเพื่อน/ปาร์ตี้
    setWorldMapPin(id);
  };
  let invCount = new Map<string, number>();
  {   // อีเวนต์ฮาโลวีน: คุยยักษ์แจกขนม → หน้าแลกแคนดี้เป็นแต้ม (โหลดแยกครั้งแรกที่ server ส่ง hw_state)
    let hwx: import("./ui/hwExchange").HwExchange | null = null;
    let hwe: import("./ui/hwEvent").HwEvent | null = null, hweSoon: (() => void) | null = null;   // หน้ากิจกรรมฮาโลวีน (ปุ่มกิจกรรมในเพิ่มเติม)
    const hwEv = () => (hwe ? Promise.resolve(hwe) : import("./ui/hwEvent").then((x) => (hwe = x.mountHwEvent({ send: (q) => liveNet.send(q), soon: () => (hweSoon ? hweSoon() : toast("เร็ว ๆ นี้")) }))));
    document.addEventListener("open-hw-event", (e) => { hweSoon = (e as CustomEvent<{ soon?: () => void }>).detail?.soon ?? null; void hwEv().then((w) => w.open()).catch(() => toast("โหลดหน้ากิจกรรมไม่สำเร็จ ลองใหม่อีกครั้ง")); });
    scene.onHwEv = (m) => { void hwEv().then((w) => w.onMsg(m)).catch(() => {}); };
    scene.onHw = (m) => { void (hwx ? Promise.resolve(hwx) : import("./ui/hwExchange").then((x) => (hwx = x.mountHwExchange({ send: (q) => liveNet.send(q), count: (i) => invCount.get(i) ?? 0 })))).then((w) => w.onMsg(m)).catch(() => toast("โหลดหน้าแลกแคนดี้ไม่สำเร็จ ลองใหม่อีกครั้ง")); };
  }
  {   // กิจกรรมลอยกระทง (ui/loyEvent.ts · โหลดแยกครั้งแรก): ปุ่มกิจกรรม/ข่าว ("open-loy-event" detail.page) · คุยนางยักษ์นพมาศ / ผลจาก server ("loy-msg") · ต่อใหม่ไม่ให้ตัวฟังซ้อน
    let loy: import("./ui/loyEvent").LoyEvent | null = null;
    const loyW = () => (loy ? Promise.resolve(loy) : import("./ui/loyEvent").then((x) => (loy = x.mountLoyEvent({ send: (q) => liveNet.send(q), toast: (t) => toast(t, 2600) }))));
    const w = window as unknown as { __loyOpen?: (e: Event) => void; __loyMsg?: (e: Event) => void };
    if (w.__loyOpen) document.removeEventListener("open-loy-event", w.__loyOpen);
    if (w.__loyMsg) document.removeEventListener("loy-msg", w.__loyMsg);
    w.__loyOpen = (e) => { const page = (e as CustomEvent<{ page?: string } | null>).detail?.page; void loyW().then((x) => x.open(page)).catch(() => toast("โหลดหน้ากิจกรรมไม่สำเร็จ ลองใหม่อีกครั้ง")); };
    w.__loyMsg = (e) => { const m = (e as CustomEvent<Extract<ServerMsg, { t: "loy_ev" | "loy_floated" | "loy_ok" | "loy_err" }>>).detail; void loyW().then((x) => x.onMsg(m)).catch(() => {}); };
    document.addEventListener("open-loy-event", w.__loyOpen);
    document.addEventListener("loy-msg", w.__loyMsg);
  }
  const cbCount = (i: string): number => (invCount.get(i) ?? 0) + (ITEMS[`${i}_cb`]?.charBound ? invCount.get(`${i}_cb`) ?? 0 : 0);   // ปุ่มยาด่วน: ยาปกติ + ยาผูกตัวละครชนิดเดียวกัน
  let coinPrevItems = -1;   // -1 = ยังไม่เคยได้รับรายการกระเป๋า (ครั้งแรกไม่ขึ้นจุดแดง)
  const travel = createTravel({   // เดินทางข้ามแมพอัตโนมัติ (แผนที่โลก "นำไป" + บอทพาไปครูอาชีพ)
    graph: () => mapGraph(MAPS), mapId: () => scene.mapId,
    me: () => { const m = scene.botMe(); return m ? { moving: m.moving, dead: m.dead } : null; },
    enter: (to) => scene.enterExitTo(to), toast: (t) => toast(t, 3200),
  });
  setInterval(() => travel.tick(), 500);
  /** ปุ่มซื้อยา/ตีบวก (ผู้ใช้สั่ง 2026-10-21): เดินไปหา NPC (ข้ามแมพอัตโนมัติ) แล้วคุย · VIP = วาปไปข้าง NPC แล้วคุยเมื่อถึง */
  let npcArrive: { npc: string; label: string; map: string; until: number } | null = null;
  const walkToNpc = (npc: string, label: string) => {
    const n = NPCS[npc];
    if (n && cardUntil > Date.now()) { npcArrive = { npc, label, map: n.map, until: Date.now() + 20_000 }; net.send({ t: "npc_warp", npc }); return; }
    const to = scene.goToNpc(npc, label); if (to) travel.start(to, () => { toast(`ถึง ${getMap(to).name} แล้ว`); scene.goToNpc(npc, label); });
  };
  walkToNpcRef = walkToNpc;
  {   // ปุ่มเมนู "ซื้อ/ขาย" (ui/coinMenu.ts): เดินไปหา NPC ตาม detail (แม่ค้ายา) · เข้าเกมซ้ำ (ต่อใหม่) ไม่ให้ตัวฟังซ้อน
    const w = window as unknown as { __walkNpc?: (e: Event) => void };
    if (w.__walkNpc) document.removeEventListener("walk-to-npc", w.__walkNpc);
    w.__walkNpc = (e) => { const d = (e as CustomEvent<{ npc?: string; label?: string }>).detail; if (d?.npc) walkToNpc(d.npc, d.label ?? ""); };
    document.addEventListener("walk-to-npc", w.__walkNpc);
  }
  {   // ข่าว "ไปหายักษ์ช่างทอง" (announce_1118): ยังไม่จุติ = แจ้งก่อน · จุติแล้ว = เดินทางไปลานบัวทิพย์หา NPC
    const w = window as unknown as { __tsmithGo?: (e: Event) => void };
    if (w.__tsmithGo) document.removeEventListener("open-tsmith", w.__tsmithGo);
    w.__tsmithGo = () => { if ((lastStats?.rb ?? 0) < 1) { toast("ต้องจุติครั้งที่ 1 ก่อน จึงจะใช้อุปกรณ์ T+ และยักษ์ช่างทองได้"); return; } walkToNpc("npc_demon_smith", "ยักษ์ช่างทอง"); };
    document.addEventListener("open-tsmith", w.__tsmithGo);
  }
  {   // ข่าว "วาปไปบึงบัวมังกรทอง" (announce_1124): ยังไม่จุติ = แจ้ง · อยู่บนเกาะสวรรค์ = เดินทางไปเอง · อยู่ข้างล่าง = ไปหาเทพธิดา (เกาะสวรรค์เข้าทางเทพธิดาเท่านั้น)
    const w = window as unknown as { __h4Go?: (e: Event) => void };
    if (w.__h4Go) document.removeEventListener("go-heaven4", w.__h4Go);
    w.__h4Go = () => {
      const to = "golden-lotus-marsh";
      if ((lastStats?.rb ?? 0) < 1) { toast("ต้องจุติครั้งที่ 1 ก่อน จึงจะไปบึงบัวมังกรทองได้"); return; }
      if (scene.mapId === to) { toast("อยู่ที่บึงบัวมังกรทองแล้ว"); return; }
      if (nextHop(mapGraph(MAPS), scene.mapId, to)) { toast("กำลังเดินทางไปบึงบัวมังกรทอง"); travel.start(to, () => toast("ถึง บึงบัวมังกรทอง แล้ว")); return; }
      toast("ไปหาเทพธิดาเพื่อขึ้นเกาะสวรรค์ แล้วเดินต่อไปบึงบัวมังกรทอง (ผ่านป่าไผ่สิงห์หิน)", 4200);
      walkToNpc("npc_deva", "เทพธิดา");
    };
    document.addEventListener("go-heaven4", w.__h4Go);
  }
  {   // ข่าวแมพสวรรค์ "วาปไป(ชื่อแมพ)" (announce_1127): แบบเดียวกับ go-heaven4 แต่ปลายทางตาม go.map · ไปร้านยา = เดินไปหาแม่ค้ายาแล้วเลื่อนไปยาใหม่
    const w = window as unknown as { __goMap?: (e: Event) => void; __goPot?: (e: Event) => void; __shopFocus?: string };
    if (w.__goMap) document.removeEventListener("go-map", w.__goMap);
    if (w.__goPot) document.removeEventListener("go-potion-shop", w.__goPot);
    w.__goMap = (e: Event) => {
      const to = String((e as CustomEvent<{ map?: string }>).detail?.map ?? "");
      if (!MAPS[to]) { toast("แมพนี้ยังไม่เปิด"); return; }
      const name = getMap(to).name;
      if ((lastStats?.rb ?? 0) < 1) { toast(`ต้องจุติครั้งที่ 1 ก่อน จึงจะไป${name}ได้`); return; }
      if (scene.mapId === to) { toast(`อยู่ที่${name}แล้ว`); return; }
      if (nextHop(mapGraph(MAPS), scene.mapId, to)) { toast(`กำลังเดินทางไป${name}`); travel.start(to, () => toast(`ถึง ${name} แล้ว`)); return; }
      toast(`ไปหาเทพธิดาเพื่อขึ้นเกาะสวรรค์ แล้วเดินต่อไป${name}`, 4200);
      walkToNpc("npc_deva", "เทพธิดา");
    };
    w.__goPot = () => {
      w.__shopFocus = "potion_hp2000";   // หน้าร้านเปิดแล้วเลื่อนไปยาใหม่ (shopWindow อ่านครั้งเดียวแล้วล้าง)
      const to = scene.goToNpc("npc_potion", "แม่ค้ายา");
      if (to) travel.start(to, () => { toast(`ถึง ${getMap(to).name} แล้ว`); scene.goToNpc("npc_potion", "แม่ค้ายา"); });
    };
    document.addEventListener("go-map", w.__goMap);
    document.addEventListener("go-potion-shop", w.__goPot);
  }
  addEventListener("party-goto", (ev) => {   // เมนูสมาชิกปาร์ตี้ "เดินไปหา": แมพ+ช่องเดียวกัน = เดินไปหา · คนละแมพ = เดินทางข้ามแมพแล้วเดินต่อ · คนละช่อง = แจ้งให้ย้ายช่อง
    const { name, room } = (ev as CustomEvent<{ name: string; room: string }>).detail ?? { name: "", room: "" };
    if (!name || !room) { toast("เพื่อนออฟไลน์อยู่"); return; }
    const { map, ch } = parseRoom(room);
    if (/\^/.test(room) || !MAPS[map]) { toast(`${name} อยู่ในพื้นที่ที่ตามไปไม่ได้`); return; }
    if (ch !== getCurrentChannel()) { toast(`${name} อยู่ ${channelLabel(ch)} · ย้ายช่องก่อนแล้วกดเดินไปหาอีกครั้ง`); return; }
    const go = () => { if (!scene.walkToPlayer(name)) toast(`ไม่เห็น ${name} ในแมพนี้`); };
    if (map === scene.mapId) { go(); return; }
    toast(`กำลังไป ${getMap(map).name}`);
    travel.start(map, () => { toast(`ถึง ${getMap(map).name} แล้ว`); setTimeout(go, 1500); });
  });
  setInterval(() => {   // VIP วาปแล้ว: ถึงแมพของ NPC = คุย (เปิดร้าน/หน้าตีบวก)
    if (!npcArrive) return;
    if (Date.now() > npcArrive.until) { npcArrive = null; return; }
    if (scene.mapId === npcArrive.map && scene.botMe()) { const a = npcArrive; npcArrive = null; setTimeout(() => scene.goToNpc(a.npc, a.label), 400); }
  }, 300);
  let classPick: import("./ui/classPick").ClassPick | null = null;   // หน้าเลือกสายอาชีพที่เด้งเอง (สร้างตอนถึงเลเวล · ดู offerClassPick)
  let classPickShown = false;
  let myLevel = 1, hpFrac = 1, lvHold = 0, lvSeen = 0;   // ป๊อปอัพรางวัลเควส: เลเวลอัปขึ้นก่อน (ถือไว้ ~3 วิหลังเลเวลขึ้น) / กำลังสู้หรือ HP < 40% = ใช้แถบเล็ก
  // net ถูกสร้างใหม่ทุกครั้งที่ต่อใหม่/วาป: ส่งตัวกลางที่อ่าน net ล่าสุดเสมอ (ถ้าส่ง net ตัวแรกไป ปุ่มรับ/ส่งเควสและปุ่ม HUD จะส่งเข้า socket ที่ปิดแล้วเงียบ ๆ)
  const liveNet = { send: (m: ClientMsg) => net.send(m) } as unknown as Net;
  liveNetRef = liveNet;
  let qaHandles: (id: string) => boolean = () => false;   // ผูกกับ qa.handles หลังสร้าง qa (ด้านล่าง) · ป๊อปอัพรางวัลเดิมข้ามเควสที่ qa ดูแล
  let botRef: QuestBot | null = null;
  const quests = bindQuests(liveNet, (i) => invCount.get(i) ?? 0, { focus: (id) => scene.setGuideFocus(id), go: (id, qd) => { const to = scene.goToQuest(id, qd); if (to) travel.start(to, () => { toast(`ถึง ${getMap(to).name} แล้ว`); scene.goToQuest(id, qd); }); } }, {
    wallet: () => ({ money: lastStats?.money ?? 0, gold: lastGold }),
    level: () => myLevel,
    inCombat: () => scene.underAttack() || hpFrac < 0.4,
    levelUpShowing: () => performance.now() < lvHold || !$("levelup-banner").hidden,
    skip: (id) => qaHandles(id),
    bot: { start: (id) => botRef?.start(id), stop: () => botRef?.stop(), active: () => botRef?.active() ?? null },   // บอทสร้างทีหลัง (หลัง qa) อ้างผ่าน botRef
  });
  const skillOn = skillUiEnabled(location.search);   // หน้าต่างสกิลใหม่ = ค่าเริ่มต้น · ?skillui=0 = ปุ่มสกิล "เร็ว ๆ นี้" เหมือนเดิม ไม่สร้าง/ไม่โหลดอะไร
  const skillRoot = skillOn ? createSkillPanelShell() : null;
  const hud = bindHud(liveNet, () => quests.openList(), ch.look);
  scene.onBotMap = (id) => { botMapHook?.(id); resumeAuto(); dgResult?.hide(); if (isDungeonMap(id)) void dgResultUi().then((r) => r.showExit()); };   // ห้องดันเจี้ยน: ปุ่ม "ออกจากดันเจี้ยน" ระหว่างเล่น   // เข้าแมพใหม่ (ออกดันเจี้ยน): ล้างปุ่มกลับเมืองที่ค้างจากเล่นต่อ
  // บอทต่อหลังหลุด/รีเฟรช (deploy): จำว่าเปิดออโต้อยู่ → เข้าแมพแล้วเปิดให้ใหม่ภายใน 3 นาที
  scene.onAutoState = (on) => markAuto(on);
  window.setInterval(() => { if (scene.isAutoOn()) markAuto(true); }, RESUME_BEAT_MS);
  let resumed = false;
  resumedReset = () => { resumed = false; };   // หลุด/ต่อใหม่ในหน้าเดิม (ไม่รีเฟรช) = ให้ต่อออโต้ได้อีกครั้ง
  const resumeAuto = () => {
    if (resumed) return; resumed = true;   // ต่อให้ครั้งเดียวต่อการโหลดหน้า (วาปข้ามแมพไม่เข้าเงื่อนไขนี้: ออโต้ถูกเคลียร์ตอนวาป)
    if (!shouldResumeAuto()) return;
    window.setTimeout(() => { if (!scene.isAutoOn()) { net.send({ t: "auto", on: true }); toast("ต่อบอทให้อัตโนมัติหลังกลับเข้าเกม", 3500); } }, 2000);
  };
  botRingHook = (on) => scene.setBotRingVisible(on);
  scene.onKill = () => botKillHook?.();
  // แผนที่โลกใหม่ = ค่าเริ่มต้น (?worldmap=0 กลับไปแบบเดิม): สร้างลงใน #map-panel เดิม (ปุ่มแผนที่/คีย์ M/Esc ใช้ของเดิม ไม่มีหน้าต่างซ้อน) · mountWorldMap เรียกซ้ำไม่สร้างซ้ำ
  if (worldMapEnabled(location.search)) {
    import("./ui/worldMapWindow").then((m) => m.mountWorldMap($("map-panel"), {
      level: () => myLevel, mapId: () => scene.mapId, goTo: (to) => travel.start(to, () => toast(`ถึง ${getMap(to).name} แล้ว`)),   // ผู้เล่นกด "นำไป" = เดินข้ามแมพอัตโนมัติทุกจุด (ข้ามหลายแมพได้)
      close: () => $("map-panel").querySelector<HTMLButtonElement>(".panel-close")?.click(),
      money: () => lastStats?.money ?? 0, vip: () => cardUntil > Date.now(), warp: (to) => liveNet.send({ t: "map_warp", map: to }),   // วาปไปแมพที่เปิดแล้ว เสียเบี้ย 100,000 (บัตร VIP ฟรี)
    })).then((api) => { (window as unknown as { __wmShow?: (map: string) => void }).__wmShow = api.show; });   // ปุ่ม "เปิดแผนที่" ในประกาศ (open-worldmap) เลื่อนไปแมพที่ระบุ
  }
  // ปุ่มสกิลที่เรียนแล้ว (ต่อท้ายปุ่มสกิลเริ่มต้นใน #skill-bar): โหลดโมดูลด้วย dynamic import เมื่อมีสกิลที่เรียนแล้วเท่านั้น (ข้อมูลสกิลมากับข้อความ server `skills`)
  const sbOn = skillBtnEnabled(location.search);   // ?skillbtn=1 ปุ่มสกิลชุดใหม่ (ปิดเป็นค่าเริ่มต้น = ทุกอย่างเหมือนเดิม)
  let sbar: { refresh(): void; onCast(id: string, cdMs?: number): boolean } | null = null;
  let sbSkills: () => Extract<ServerMsg, { t: "skills" }> | null = () => null;
  let learnedBar: { refresh(): void; onCast(id: string, cdMs?: number): boolean } | null = null;
  let syncLearned: () => void = () => {};
  let setSkillPoints: (n: number) => void = () => {};   // ป้าย "+N" ที่ปุ่มสกิล (กำหนดตอนสร้างเมนูเหรียญด้านล่าง)
  if (skillRoot) {
    // หน้าต่างสกิลอ่านจากข้อความ server (`skills`): server ไม่ส่ง (สวิตช์ปิด/ยังไม่รัน migration) = defs ว่าง → "ระบบสกิลกำลังจะเปิดเร็ว ๆ นี้" เหมือนเดิม ยืนยันปิด
    // ข้อมูลสกิลไม่อยู่ใน main chunk: มากับข้อความ server · ที่ import มาที่นี่มีแค่ค่าคงที่เล็ก (skillConfig/skillErrors)
    let skillSrv: Extract<ServerMsg, { t: "skills" }> | null = scene.skillsMsg;
    let skillApi: { refresh(): void } | null = null;   // (ไม่ import type จาก ./ui/skillWindow เพื่อให้ main ไม่มี import ตัวหน้าต่างเลย)
    const waiters = new Map<string, (r: { ok: boolean; error?: string }) => void>();
    scene.onSkillMsg = (m) => {
      if (m.t === "skills") { skillSrv = m; skillApi?.refresh(); syncLearned(); setSkillPoints(m.points.left); return; }
      const w = waiters.get(m.reqId);
      if (!w) return;
      waiters.delete(m.reqId);
      w(m.t === "skill_ok" ? { ok: true } : { ok: false, error: SKILL_ERROR_TH[m.code] });
    };
    sbSkills = () => skillSrv;
    botSkillInfo = () => {   // หน้าต่างบอท: สกิลที่ใส่ช่อง (บอทใช้ได้) / เรียนแล้วแต่ไม่ได้ใส่ช่อง (server ไม่ให้ใช้)
      const m = skillSrv;
      if (!m?.loadout) return null;
      const learned = m.defs.filter((d) => (m.levels[d.id] ?? 0) >= 1 && !!loadKindOf(d.kind, d.id)), name = new Map(learned.map((d) => [d.id, d.name]));
      return { on: m.loadout.filter((id) => name.has(id)).map((id) => name.get(id)!), off: learned.filter((d) => !m.loadout!.includes(d.id)).map((d) => d.name) };
    };
    syncLearned = () => {
      if (sbOn) { sbar?.refresh(); return; }
      if (learnedBar) { learnedBar.refresh(); return; }
      if (!Object.values(skillSrv?.levels ?? {}).some((v) => v >= 1)) return;
      void import("./ui/learnedSkillBar").then((m) => {
        if (!learnedBar) learnedBar = m.mountLearnedSkillBar({ bar: $("skill-bar"), defs: () => skillSrv?.defs ?? [], levels: () => skillSrv?.levels ?? {}, sp: () => lastStats?.sp ?? 0, use: (id) => scene.useSkillAny(id) });
      }).catch(() => { /* โหลดไม่ได้ = ไม่มีปุ่มสกิลที่เรียน (ใช้จากหน้าต่างสกิลไม่ได้ แต่เกมเล่นต่อปกติ) */ });
    };
    syncLearned();
    // ส่งคำขอสกิลแล้วรอ skill_ok/skill_error ด้วย reqId (หมดเวลา 8 วิ) — ใช้ทั้งเรียนและรีเซ็ต
    const skillReq = (mk: (reqId: string) => ClientMsg): Promise<{ ok: boolean; error?: string }> => {
      if (!skillSrv) return Promise.resolve({ ok: false, error: "ยังไม่เปิดให้บันทึกสกิล" });
      const reqId = `sk${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
      return new Promise((resolve) => {
        const timer = setTimeout(() => { waiters.delete(reqId); resolve({ ok: false, error: "เซิร์ฟเวอร์ไม่ตอบ ลองใหม่อีกครั้ง" }); }, 8000);
        waiters.set(reqId, (r) => { clearTimeout(timer); resolve(r); });
        liveNet.send(mk(reqId));
      });
    };
    scene.onLevelForSkill = () => skillApi?.refresh();
    import("./ui/skillWindow").then((m) => { skillApi = m.mountSkillWindow(skillRoot, {
      defs: () => skillSrv?.defs ?? [], tiers: () => [...SKILL_TIERS, ...(skillSrv?.paths?.length ? [{ tier: 4, reqLevel: skillSrv.pathInfo?.unlock ?? 60, label: "สาย" }] : [])],
      paths: () => !skillSrv?.paths?.length ? undefined : ({ list: skillSrv?.paths ?? [], chosen: skillSrv?.path ?? null, spent: skillSrv?.pathInfo?.spent ?? 0, tier: skillSrv?.pathInfo?.tier ?? 0, steps: skillSrv?.pathInfo?.steps ?? [20, 60, 120], unlock: skillSrv?.pathInfo?.unlock ?? 60 }),
      choosePath: (id) => skillReq((reqId) => ({ t: "path_choose", reqId, path: id })),   // server ตัดสิน (เลเวล/อาชีพ/ยังไม่เลือก)
      snapshot: () => ({ className: classNameOf(lastStats?.cls), level: myLevel, totalPoints: skillSrv ? skillPointsTotal(myLevel, rebirthSkillBonus(lastStats?.rb ?? 0)) : 0, saved: skillSrv?.levels ?? {} }),
      confirm: (changes) => skillReq((reqId) => ({ t: "skill_learn", reqId, changes: changes.map((c) => ({ skill: c.id, to: c.to })) })),
      reset: () => skillReq((reqId) => ({ t: "skill_reset", reqId })),   // ปุ่ม "รีเซ็ตสกิล (N เบี้ย)" หลังกล่องยืนยัน · ราคา/เบี้ยพอ server ตัดสินจริง
      resetCost: () => skillSrv?.resetCost, money: () => lastStats?.money ?? 0,
      cls: () => lastStats?.cls,   // ระบบอาชีพ: undefined = ปิด (ไม่กรอง) · null = ยังไม่มีอาชีพ
      close: () => hud.toggle("skill-panel", false), toast: (s) => toast(s),
    }); });
  }
  scene.onStatReply = (m) => hud.statReply(m);
  scene.onEnhanceMsg = (m) => hud.enhanceMsg(m);
  scene.onEnhanceOpen = () => hud.enhanceOpen();
  // จอยสติ๊กมุมซ้ายล่าง + ปุ่มโจมตีมุมขวาล่าง แสดงทั้งมือถือและคอม (คอมลากด้วยเมาส์ได้)
  applyUiScale();                // ขนาด UI ที่ตั้งไว้ (--ui-s)
  applyCtl();                    // จอยกับปุ่มโจมตี: เปิด/ปิดตามค่าตั้ง (ตั้งต้น มือถือเปิด คอมปิด) ตั้งค่าที่หน้าตั้งค่า
  applyReduceMotion();
  applyCard();                   // การ์ดข้อมูลตัวละคร: แสดง/ซ่อนตามค่าตั้งของอุปกรณ์นี้
  bindJoystick($("joystick"), (d) => scene.setJoystick(d));
  {   // เดินด้วย WASD (คอม · ผู้ใช้สั่ง 2026-10-22): ใช้ทางเดียวกับจอยสติ๊ก (server หาเส้นทาง) · อ่าน e.code จึงใช้ได้ทั้งแป้นไทย/อังกฤษ · ไม่ทำงานตอนพิมพ์/กด Ctrl Alt
    const KEYS: Record<string, [number, number]> = { KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] };
    const held = new Set<string>();
    const typing = (t: EventTarget | null) => { const e = t as HTMLElement | null; return !!e && (e.tagName === "INPUT" || e.tagName === "TEXTAREA" || e.tagName === "SELECT" || e.isContentEditable); };
    const push = () => {
      let dx = 0, dy = 0;
      for (const k of held) { dx += KEYS[k][0]; dy += KEYS[k][1]; }
      scene.setJoystick(dx || dy ? { dx, dy } : null);
    };
    window.addEventListener("keydown", (e) => {
      if (!KEYS[e.code] || e.ctrlKey || e.altKey || e.metaKey || typing(e.target)) return;
      if (held.has(e.code)) return;   // กดค้าง (repeat) ไม่ต้องส่งซ้ำ
      held.add(e.code); push();
    });
    window.addEventListener("keyup", (e) => { if (held.delete(e.code)) push(); });
    window.addEventListener("blur", () => { if (held.size) { held.clear(); push(); } });   // สลับหน้าต่างขณะกดค้าง = หยุดเดิน
  }
  if (floatingJoyWanted()) {   // มือถือ: จอยล่องหนไม่ fix ตำแหน่ง (แตะซ้ายล่าง→ซ้ายกลางเพื่อเริ่ม) · วงจางเป็นตัวเลือกในตั้งค่า
    bindFloatingJoystick($("joystick"), (d) => scene.setJoystick(d));
    applyJoyRing();
    const jr = document.getElementById("set-joyring") as HTMLInputElement | null;
    if (jr) { jr.checked = loadJoyRing(); jr.addEventListener("change", () => { saveJoyRing(jr.checked); applyJoyRing(jr.checked); }); }
  } else document.getElementById("set-joyring-row")?.setAttribute("hidden", "");
  bindAttackButton($<HTMLButtonElement>("attack-btn"), () => scene.attackButton());
  window.addEventListener("keydown", (e) => {   // Ctrl = เก็บของใกล้ตัว (ผู้ใช้สั่ง 2026-11-01 · เดิมปุ่มโจมตี/Space เก็บเมื่อมีของใกล้) · กดค้างได้ เก็บทีละชิ้น
    if ((e.code !== "ControlLeft" && e.code !== "ControlRight") || e.altKey || e.metaKey || e.shiftKey || e.isComposing || isTyping(e.target as HTMLElement)) return;
    scene.pickupKey();
  });
  bindGamepad({ move: (d) => scene.setJoystick(d), attack: () => scene.attackButton(), dash: () => scene.dashButton() });   // เล่นด้วยจอยเกมแพด (เสียบแล้วกดปุ่มใดปุ่มหนึ่งให้เบราว์เซอร์เห็น)
  // ปุ่มสกิล + คีย์ 1 / 2: วงคูลดาวน์เริ่มเมื่อ server ตอบว่าใช้สกิลโดน, SP ไม่พอ = ปุ่มจาง
  let starterShown = true;
  const starterOn = () => starterSkillsUsable(lastStats?.cls);   // มีอาชีพแล้ว = ซ่อนหมัดรัว/หมัดทอง (server ปฏิเสธเองด้วย)
  const skillUi = new Map<string, { btn: HTMLButtonElement; cd: HTMLElement; cdt: HTMLElement; until: number }>();
  for (const sk of sbOn ? [] : SKILL_LIST) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "skill-btn";
    btn.title = `${sk.name} (${sk.key}) · SP ${sk.sp}`;
    btn.innerHTML = `<img src="/sprites/fx/${sk.fx}/${sk.id === "flurry" ? 2 : 4}.png" alt="" draggable="false" /><span class="key">${sk.key}</span><span class="sp">SP ${sk.sp}</span><i class="cd"></i><b class="cdt"></b>`;
    btn.addEventListener("pointerdown", (e) => { e.preventDefault(); scene.useSkill(sk.id); });
    $("skill-bar").appendChild(btn);
    skillUi.set(sk.id, { btn, cd: btn.querySelector(".cd")!, cdt: btn.querySelector(".cdt")!, until: 0 });
  }
  // แดช: ปุ่มบนจอ + คีย์ Space · คูลดาวน์ 1.5 วิ (server ตัดสิน วงเริ่มเมื่อ server ยืนยันว่าแดชแล้ว)
  {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "skill-btn dash-btn";
    btn.title = sbOn ? "แดช (Shift)" : "แดช (Space)";
    btn.innerHTML = '<span style="font-size:15px;font-weight:700;color:#fff;text-shadow:0 0 2px #000">แดช</span><span class="key">␣</span><i class="cd"></i><b class="cdt"></b>';
    btn.addEventListener("pointerdown", (e) => { e.preventDefault(); scene.dashButton(); });
    $("skill-bar").appendChild(btn);
    const cd = btn.querySelector<HTMLElement>(".cd")!, cdt = btn.querySelector<HTMLElement>(".cdt")!;
    scene.onDashCast = () => {
      const until = performance.now() + DASH_COOLDOWN_MS;
      const tick = () => {
        const left = until - performance.now();
        cd.style.setProperty("--p", `${Math.max(0, (left / DASH_COOLDOWN_MS) * 100)}%`);
        cdt.textContent = left > 0 ? (Math.ceil(left / 100) / 10).toFixed(1) : "";
        if (left > 0) requestAnimationFrame(tick);
      };
      tick();
    };
    window.addEventListener("keydown", (e) => {
      if (!shouldDash({ code: e.code, repeat: e.repeat, isComposing: e.isComposing, altKey: e.altKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey, target: e.target as HTMLElement | null }, sbOn ? SHIFT_CODES : undefined)) return;   // พิมพ์/IME/กดค้าง/มีคีย์ประกอบ/โฟกัสอยู่ที่ปุ่มหรือช่องกรอก = ไม่แดช ไม่แย่งคีย์
      e.preventDefault();
      scene.dashButton();
    });
  }
  window.addEventListener("keydown", (e) => {
    if (sbOn || isTyping(e.target as HTMLElement) || e.altKey || e.ctrlKey || e.metaKey || e.repeat || e.isComposing) return;   // (?skillbtn=1: คีย์ 1–8 จัดการใน skillButtons) พิมพ์อยู่ (INPUT/TEXTAREA/SELECT/contenteditable) · ถือคีย์ค้าง · IME ไม่ลั่นสกิล
    const sk = SKILL_LIST.find((s) => s.key === e.key);
    if (sk && starterOn()) scene.useSkill(sk.id);
  });
  if (sbOn) {   // ปุ่มสกิลชุดใหม่: โหลดแบบ dynamic เฉพาะเมื่อเปิดแฟล็ก (ต้องมีปุ่มแดชใน #skill-bar แล้ว)
    void import("./ui/skillButtons").then((m) => {
      sbar = m.mountSkillButtons({
        bar: $("skill-bar"), attack: $<HTMLButtonElement>("attack-btn"), auto: $("auto-btn"), starters: SKILL_LIST, showStarters: starterOn,
        defs: () => sbSkills()?.defs ?? [], levels: () => sbSkills()?.levels ?? {}, sp: () => lastStats?.sp ?? 0,
        hp: () => ({ hp: lastStats?.hp ?? 0, maxHp: lastStats?.maxHp ?? 1 }), potionCount: () => cbCount(m.POTION_ITEM), count: (i) => cbCount(i), manaCount: () => cbCount(m.MANA_ITEM), spInfo: () => ({ sp: lastStats?.sp ?? 0, maxSp: lastStats?.maxSp ?? 0 }),   // นับรวมยาผูกตัวละคร (server ใช้ตัวนั้นก่อน) · spInfo เคยหลุดไปอยู่ในคอมเมนต์ = ปุ่มยา SP ขึ้น "เต็ม" ตลอด (ผู้เล่นแจ้ง 2026-11-10)
        useStarter: (id) => scene.useSkill(id), useLearned: (id) => scene.useSkillAny(id), usePotion: (item) => liveNet.send({ t: "use", item }),
        attackNow: () => scene.attackButton(true),   // Space = ตีอย่างเดียว (เก็บของ = Ctrl)
        loadout: () => { const s = sbSkills(); return s?.loadout ? { ids: s.loadout, saved: !!s.loadoutSaved } : null; },
        setLoadout: (ids) => liveNet.send({ t: "skill_loadout", ids }),
        cls: () => lastStats?.cls ?? null,
        buffExtra: () => rebirthBuffBonus(lastStats?.rb ?? 0),   // จุติ 4: ช่องบัฟ +1
      });
    }).catch(() => { /* โหลดไม่ได้ = ไม่มีปุ่มสกิลชุดใหม่ (เกมเล่นต่อได้) */ });
  }
  scene.onSkillCast = (id, cdMs) => {
    if (sbar?.onCast(id, cdMs) || learnedBar?.onCast(id, cdMs)) return;   // สกิลที่เรียน: วงคูลดาวน์อยู่ในแถบของมัน
    const u = skillUi.get(id), sk = SKILL_LIST.find((s) => s.id === id);
    if (!u || !sk) return;
    u.until = performance.now() + sk.cooldownMs;
    const tick = () => {
      const left = u.until - performance.now();
      u.cd.style.setProperty("--p", `${Math.max(0, (left / sk.cooldownMs) * 100)}%`);
      u.cdt.textContent = left > 0 ? String(Math.ceil(left / 1000)) : "";
      if (left > 0) requestAnimationFrame(tick);
    };
    tick();
  };
  let guideLog: QuestLog = emptyLog();
  // เควสเด้งเอง: การ์ดเสนอ/สำเร็จ + แผงติดตาม (ui/questAuto.ts) · สวิตช์ในตั้งค่า ปิด = กลับไปใช้ป้ายนำทางเดิม
  let bot!: QuestBot;   // สร้างหลัง qa (บอทกับการ์ดอ้างถึงกัน)
  const qa = createQuestAuto({
    send: (m) => liveNet.send(m), log: () => guideLog, inv: (i) => invCount.get(i) ?? 0, mapId: () => scene.mapId, fighting: () => scene.isFighting(),
    level: () => cs.level, go: (id) => { scene.setGuideFocus(id); scene.goToGuide(); }, goExit: (m) => scene.enterExitTo(m), openDrawer: () => quests.openList(),
    startBot: (id) => bot.start(id), stopBot: () => bot.stop(), botActive: () => bot.active(),
    suppress: () => vet,   // ผู้ชำนาญ: ปิดการ์ดเสนอ/สำเร็จ/รับรางวัลอัตโนมัติ/กล่องติดตามโดยไม่แก้ค่าตั้งของผู้เล่น
  });
  scene.questHintsOff = vet;   // ผู้ชำนาญ: ซ่อนลูกศร/ป้ายนำทางเควสและเครื่องหมายเหนือ NPC (คุย NPC รับเควสเองได้ปกติ)
  qaHandles = (id) => qa.handles(id);
  // บอทนำทำเควส: รับเควสแล้วพาไปตีมอน/เก็บของให้เอง (ส่งแค่ attack/pickup/move เดิม server ตัดสินและนับเอง) · ผู้เล่นสั่งเอง = หยุด
  bot = botRef = createQuestBot({
    now: () => performance.now(), send: (m) => liveNet.send(m), me: () => scene.botMe(), mobs: (t) => scene.botMobs(t), ground: (i) => scene.botGround(i), zone: (t) => scene.botZone(t),
    mobOfItem: (i) => Object.entries(MOBS).find(([, d]) => d.drop?.item === i)?.[0] ?? null, walkTo: (x, y) => scene.walkNear(x, y),
    log: () => guideLog, inv: (i) => invCount.get(i) ?? 0, mapId: () => scene.mapId, questMap: (id) => questMap(QUESTS[id]), goExit: (m) => scene.enterExitTo(m),   // เดินเข้าทางออกจริง (ผู้ใช้แจ้ง 2026-10-22 บอทเดินไปไม่สุด)
   
    hpFrac: () => hpFrac, toast: (s) => toast(s, 3200), onChange: () => qa.refresh(),
  });
  setInterval(() => bot.tick(), BOT.TICK_MS);
  scene.onUserControl = () => { bot.userControl(); vbot?.bot.userControl(); classPick?.userControl(); travel.stop(); };
  scene.onQuestAuto = (m) => qa.onMsg(m);
  scene.qaCards = qa.enabled();
  const qaBox = { card: $<HTMLInputElement>("qa-pref-card"), offer: $<HTMLInputElement>("qa-pref-offer"), done: $<HTMLInputElement>("qa-pref-done"), auto: $<HTMLInputElement>("qa-pref-auto"), bot: $<HTMLInputElement>("qa-pref-bot") };
  const qaSync = () => { const p = qa.prefs(); for (const k of ["card", "offer", "done", "auto", "bot"] as const) qaBox[k].checked = p[k]; for (const k of ["offer", "done"] as const) qaBox[k].disabled = !p.card; };
  qaSync();
  for (const k of ["card", "offer", "done", "auto", "bot"] as const) qaBox[k].onchange = () => { qa.setPrefs({ [k]: qaBox[k].checked }); if (k === "bot" && !qaBox.bot.checked) bot.stop(); scene.qaCards = qa.enabled(); qaSync(); renderGuide(); };
  // เมนูเหรียญลงรัก (มุมขวาบน): สถานะที่ใช้ปลดล็อก/ป้าย อัปเดตจากเควส/กระเป๋า/ค่าพลัง (ตรรกะเปิดเมนูยังเป็นของปุ่มเดิมใน #menu)
  bindLayoutPrefs();
  void import("./ui/hudDrag").then((m) => m.mountHudDrag()).catch(() => undefined);   // จัดตำแหน่งปุ่มเอง (ตั้งค่า → จัดตำแหน่งปุ่ม)
  const coin = createCoinMenu(() => toast("เร็ว ๆ นี้"), skillRoot ? { open: () => hud.toggle("skill-panel"), el: skillRoot } : undefined, partyEnabled(location.search) ? { open: () => chat.partyPanel() } : undefined, friendsEnabled(location.search) ? { open: () => chat.friendsPanel() } : undefined);   // ปุ่มปาร์ตี้ = แผงปาร์ตี้เฉพาะ ?party=1 (ไม่ใส่/โมดูลยังไม่พร้อม = "เร็ว ๆ นี้")
  {   // เปิดหน้าต่างเพื่อนจากที่อื่น (ปุ่มในประกาศข่าวสาร · 2026-11-03) = ทางเดียวกับปุ่มเพื่อนในเมนู
    const w = window as unknown as { __openFriends?: () => void };
    if (w.__openFriends) document.removeEventListener("open-friends", w.__openFriends);   // เข้าเกมซ้ำ (ต่อใหม่) ไม่ให้ตัวฟังซ้อน
    w.__openFriends = () => { if (!friendsEnabled(location.search) || !chat.friendsPanel()) toast("เร็ว ๆ นี้"); };
    document.addEventListener("open-friends", w.__openFriends);
  }
  if (hudBarEnabled(location.search) && coin.enabled && !hud2Enabled()) void import("./ui/coinBar").then((m) => m.mountCoinBar()).catch(() => { /* โหลดไม่ได้ = เมนูเดิม */ });   // ?hudbar=1: เมนูแถวเดียวชิดขอบบน + "เพิ่มเติม" (ค่าเริ่มต้นปิด)
  const cs = { questsStarted: false, level: 1, hasItems: false, readyQuests: 0, statDot: false, statPoints: 0, skillPoints: 0 };
  const coinRefresh = () => {
    cs.questsStarted = Object.keys(guideLog.active).length > 0 || guideLog.done.length > 0;
    cs.readyQuests = bookEntries(guideLog, cs.level, (i) => invCount.get(i) ?? 0).filter((e) => e.st === "active" || e.st === "ready" || e.st === "new").length;   // ป้ายแดงที่ปุ่มเควสต์ = จำนวนเควสที่ยังไม่ทำให้เสร็จ/ยังไม่ได้รับรางวัล (รวมประจำวัน)
    coin.update({ ...cs });
  };
  // แต้มสกิลที่ยังไม่ใช้ = points.left จากข้อความ `skills` เดิม (server ส่งตอน welcome/เรียน/รีเซ็ต/เลเวลขึ้น) · ?skillmenu=0 = ไม่ขึ้นป้าย
  setSkillPoints = (n) => { const v = skillBadgePoints(skillMenuEnabled(location.search), n); if (cs.skillPoints !== v) { cs.skillPoints = v; coinRefresh(); } };
  if (scene.skillsMsg) setSkillPoints(scene.skillsMsg.points.left);
  // แชท (ช่วง B): หน้าจอแชท + รายการ "ได้รับ" ใช้เหตุการณ์เดิมของเกม (EXP/ไอเทม/เบี้ย) ต่อ ChatHub ของช่วง A
  const chat = bindChat({
    getToken: () => tokens.token(),
    myName: ch.name, myId: session.user.id, anchorOf: (n) => scene.anchorOfName(n), nearby: () => scene.nearbyPlayerNames(),
    gameSend: (m) => { liveNet.send(m); return true; },   // ส่งของขวัญจากร้านทองในหน้าต่างเพื่อน (mall_gift)
  });
  // หน้าต่างดันเจี้ยน (แพ็ก 2026-11-03): ช่องปาร์ตี้/กล่องเชิญใช้ปาร์ตี้จริง + รายชื่อเพื่อน/กิลด์จากข้อความแชท (ดักตั้งแต่ต่อครั้งแรก ไม่พลาดสถานะแรก)
  { const prev = chatTap.fn; chatTap.fn = (m) => { prev?.(m); if (m.t === "party_state") dgSocial.party = m.party; else if (m.t === "friend_state") dgSocial.friends = m.state.friends; else if (m.t === "guild_state") dgSocial.guild = m.guild?.members ?? []; }; }
  // HUD มือถือแบบใหม่ตามแบบ (?hud2=1 · ทดลอง): การ์ด/เควส/เป้าหมาย/เมนู/แชทย่อ/ปุ่มควบคุม · ใช้ข้อมูลและตรรกะเดิมทั้งหมด
  let h2: import("./ui/hud2/hud2").Hud2 | null = null;
  if (hud2Enabled()) void import("./ui/hud2/hud2").then(async (m) => {
    const c = await import("./ui/chat");
    h2 = m.mountHud2({ name: ch.name, look: ch.look, chat: { say: (t, k) => chat.say(t, k), openFull: () => chat.openFull(), quick: c.QUICK_PHRASES_REF.get() } });
    if (lastStats) h2.stats(lastStats);
    h2.vip(cardUntil);
    scene.onTarget = (t) => h2?.target(t);
  }).catch(() => { /* โหลดไม่ได้ = HUD เดิม */ });
  void import("./ui/settingsMobile").then((m) => m.mountSettingsMobile()).catch(() => { /* ไม่มี = หน้าตั้งค่าเดิม */ });   // หน้าตั้งค่ามือถือแนวนอนตามแบบ (6 หมวด)
  bindSettingsPanel({
    openChatSettings: (r) => chat.openSettings(r),
    zoom: { step: (d) => scene.zoomBy(d), reset: () => scene.resetZoom(), label: () => scene.zoomLabel() },
  });
  if (friendsEnabled(location.search)) chat.onFriendsBadge((t) => coin.setBadge("friends", t));   // ป้ายจำนวนคำขอเพื่อนค้างที่ปุ่มเพื่อนในเมนู (?friends=1)
  if (partyEnabled(location.search) || friendsEnabled(location.search)) scene.onPlayerTap = (name, x, y) => chat.playerMenu(name, x, y);   // ปาตี้ (?party=1): แตะผู้เล่นอื่นในแมพ → เมนู
  scene.onMoney = (n) => chat.feed("coin", `ได้รับ ${n} เบี้ย`);
  scene.onNotice = (t) => { chat.sys(t); if (t.startsWith("ไม่ได้ขยับนานแล้ว")) restIdleWarn?.(); };   // server เตือนจะตัด (ไม่ได้ขยับ 19 นาที) = เข้าพักจอ (นับว่ายังอยู่)
  // บอสโลก (shared/worldBoss.ts): ปุ่มเข้าลานช่วงเปิด · แผงในลาน · ผลอันดับ — โหลดแยก chunk
  void import("./ui/worldBoss").then((m) => { const wb = m.mountWorldBoss({ send: (x) => liveNet.send(x), mapId: () => scene.mapId, sys: (t) => chat.sys(t) }); scene.onWbMsg = (x) => wb.onMsg(x); }).catch(() => { /* โหลดไม่ได้ = ไม่มีปุ่มบอสโลก เล่นต่อได้ */ });
  if (liteAutoNow) setTimeout(() => chat.sys("ตรวจพบว่าเกมเคยหยุดทำงานกลางคัน · เปิด \"โหมดประหยัดเครื่อง\" ให้อัตโนมัติ (30 FPS · แสดงผู้เล่นอื่นน้อยลง) ปิดได้ที่ ตั้งค่า > โหมดประหยัดเครื่อง"), 5000);
  scene.onDropBoost = (ms) => { void import("./ui/expEvent").then((m) => m.setPersonalDropBoost(ms)).catch(() => undefined); };   // บัตร x2 ดรอป: ป้ายนับถอยหลัง
  scene.onExpBoost = (ms) => { void import("./ui/expEvent").then((m) => m.setPersonalExpBoost(ms)).catch(() => undefined); };   // บัตรเพิ่ม EXP: ป้ายนับถอยหลัง
  setBagWorn((item) => { const w = wingByItem(item); if (w) return item === SPW_ITEM ? isSpwKind(scene.myCos.wing) : item === SW2_ITEM ? isSw2Kind(scene.myCos.wing) : scene.myCos.wing === w.kind; const k = wskinByItem(item); if (k) return scene.myCos.wskin === k.kind; const cz = costumeByItem(item); if (cz) return scene.myCos.costume === cz.kind; const n = nameplateByItem(item); return !!n && scene.myCos.np === n.kind; });   // กระเป๋า: ปุ่ม ใช้/ถอด ของแต่งตัว
  scene.onMyCosmetic = () => bagWornChanged();
  scene.onBoxOpen = (m) => { void import("./ui/boxPopup").then((x) => x.showBoxPopup(m)); };   // เปิดกล่อง: ป๊อปอัพของที่สุ่มได้
  scene.onMallMsg = (m) => { if (m.t === "mall_state" && m.ready) { cardUntil = m.cardUntil; setBagVipUntil(m.cardUntil); setBagPacks(m.counts); setEnhanceVipUntil(m.cardUntil); hudCard?.vip(cardUntil); h2?.vip(cardUntil); const bm = m.boostMs; void import("./ui/expEvent").then((x) => { x.setPersonalExpBoost(bm); x.setVipUntil(m.cardUntil); }).catch(() => undefined); syncVipBadge(m.cardUntil); } };   // บัตร VIP (mall_state ตอนเข้าเกม/ซื้อบัตร) → ป้าย EXP +20% ข้างชื่อ · ร้านทองครอบต่อทีหลัง (prevMall)
  if (DAY_NIGHT_ENABLED) void import("./ui/dayClock").then((m) => m.mountDayClock()).catch(() => undefined);   // ป้ายเวลาในเกม (เช้า-ค่ำ)
  void import("./ui/channelChip").then((m) => m.mountChannelChip({ current: getCurrentChannel, switchTo: (c) => net.send({ t: "channel_switch", ch: c }), mapId: () => scene.mapId })).catch(() => undefined);   // ปุ่ม CHn ใต้มินิแมพ
  {   // ช่องเซิร์ฟเวอร์เกม: แสดงช่องปัจจุบัน + ปุ่มย้ายช่อง (ตำแหน่งเดิม · ผู้เล่นช่องอื่นมองไม่เห็นกัน · แชทโลก/ปาร์ตี้ข้ามช่องได้)
    const box = document.getElementById("set-ch-btns");
    if (box) {
      const cur = getCurrentChannel();
      for (const c of [...Array.from({ length: CHANNEL_COUNT }, (_, i) => i + 1), PK_CHANNEL]) {   // + ช่อง PK
        const b = document.createElement("button"); b.type = "button"; b.textContent = channelLabel(c); b.setAttribute("aria-pressed", String(c === cur));
        b.style.cssText = `min-width:52px;min-height:36px;border-radius:8px;border:1px solid var(--gold-deep);background:${c === cur ? "var(--gold)" : "rgba(0,0,0,.35)"};color:${c === cur ? "#3a1a05" : "var(--ink)"};font:inherit;font-weight:${c === cur ? 700 : 400};cursor:pointer`;
        b.addEventListener("click", () => { if (c !== getCurrentChannel()) net.send({ t: "channel_switch", ch: c }); });
        box.appendChild(b);
      }
    }
  }
  {   // สัตว์เลี้ยง: ตั้งชื่อ (เก็บในเครื่องด้วย ส่งซ้ำให้ server ตอนเข้าเกม ถ้ายังไม่มีคอลัมน์ pet_name) + เลือกว่าให้เห็นสัตว์เลี้ยงคนอื่นไหม
    const NAME_KEY = "pet.name", OTH_KEY = "pet.others";
    const rd = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
    const wr = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* ข้าม */ } };
    const row = document.getElementById("set-pet-row"), inp = document.getElementById("set-pet-name") as HTMLInputElement | null, save = document.getElementById("set-pet-save");
    const oth = document.getElementById("set-pets-others") as HTMLInputElement | null;
    const showOthers = rd(OTH_KEY) !== "0";
    scene.setShowOtherPets(showOthers);
    if (oth) { oth.checked = showOthers; oth.addEventListener("change", () => { wr(OTH_KEY, oth.checked ? "1" : "0"); scene.setShowOtherPets(oth.checked); }); }
    const pick = document.getElementById("set-pet-pick") as HTMLSelectElement | null, pickRow = document.getElementById("set-pet-pick-row");
    let myPet = "";
    scene.onPetOwned = (pets) => {   // เลือกสัตว์ที่สวม (เฉพาะเมื่อมีมากกว่า 1 ตัว) · server ตรวจสิทธิ์อีกครั้ง
      if (!pick || !pickRow) return;
      pickRow.hidden = pets.length < 2;
      pick.innerHTML = "";
      for (const id of pets) { const o = document.createElement("option"); o.value = id; o.textContent = PETS.find((d) => d.id === id)?.name ?? id; pick.appendChild(o); }
      if (myPet) pick.value = myPet;
    };
    pick?.addEventListener("change", () => { if (pick.value) net.send({ t: "pet_equip", pet: pick.value }); });
    scene.onMyPet = (p) => {
      myPet = p?.pet ?? ""; if (pick && myPet) pick.value = myPet;
      if (row) row.hidden = !p;
      if (!p) return;
      const saved = rd(NAME_KEY);
      if (inp && document.activeElement !== inp) inp.value = p.name || saved || "";
      if (!p.name && saved) net.send({ t: "pet_name", name: saved });   // server ยังไม่มีชื่อ (ยังไม่ได้รัน migration/เพิ่งเข้า) → ส่งชื่อที่เครื่องจำไว้
    };
    save?.addEventListener("click", () => { const v = inp?.value.trim() ?? ""; if (!v) return; wr(NAME_KEY, v); net.send({ t: "pet_name", name: v }); });
  }
  if (!worldMapEnabled(location.search)) void import("./ui/monsterBookUi").then((m) => {   // สมุดมอนสเตอร์ & ดรอป (แผนที่เดิม ?worldmap=0): ปุ่มในหน้าต่างแผนที่โลก · แผนที่ใหม่มีสมุดเป็นแท็บในหน้าต่างเอง
    const panel = document.getElementById("map-panel"), head = panel?.querySelector(".bag-head");
    if (!panel || !head) return;
    const host = document.createElement("div"); host.style.textAlign = "center"; head.after(host);
    m.mountMonsterBook({ host, currentMap: () => document.getElementById("minimap-name")?.textContent ?? "" });
  }).catch(() => undefined);
  void import("./ui/premiumShop").then((m) => {   // เติมเงิน (ทอง) + ร้านพิเศษ: เปิดจากปุ่มในตั้งค่า / กลับจาก Stripe (?topup=success)
    const ui = m.mountPremiumShop({ getToken: () => tokens.token(), toast: (t) => chat.sys(t), onGold: (g) => { lastGold = g; goldSink?.(g); }, getMoney: () => lastStats?.money ?? 0, playerName: () => ch.name });
    let mallUi: { isOpen(): boolean } | null = null;
    scene.onPremium = (p) => { ui.setGold(p.gold); lastGold = p.gold; goldSink?.(p.gold); if (mallUi?.isOpen()) liveNet.send({ t: "mall_open" }); };   // เติมเงินเข้า: อัปเดตทองในกระเป๋า + ร้านทองที่เปิดค้างอยู่ (เดิมอัปเดตแค่หน้าเติมเงิน)
    void import("./ui/mallShop").then((mm) => {   // ร้านทอง (ไอเทมมอลล์): เปิดจากปุ่ม/เหตุการณ์ open-mall · ปุ่ม "เติมทอง" ในร้านเปิดหน้าเติมเงิน
      const mall = mm.mountMallShop({ send: (x) => liveNet.send(x), toast: (t) => chat.sys(t), onGold: (g) => { lastGold = g; goldSink?.(g); ui.setGold(g); }, openTopup: () => { mall.close(); ui.open(); }, charFrame: (d, ms) => scene.previewFrame(d, ms), myFit: () => ({ cls: lastStats?.cls ?? null, gender: ch.look?.gender ?? null }), wornCostume: () => scene.myCos.costume ?? null, myName: () => ch.name });
      const prevMall = scene.onMallMsg;
      scene.onMallMsg = (m) => { prevMall?.(m); mall.handle(m); };
      mallUi = mall;
      document.addEventListener("open-mall", (e) => mall.open((e as CustomEvent<{ cat?: string } | null>).detail?.cat));
    }).catch(() => undefined);
    setTimeout(() => ui.sync(), 3000);   // เข้าเกม: เช็คออเดอร์เติมเงินที่จ่ายแล้วแต่ทองยังไม่เข้า (webhook พลาด/PromptPay จ่ายทีหลัง)
    document.addEventListener("open-mall", () => ui.sync());
    addEventListener("focus", () => ui.sync());   // กลับมาจากหน้าชำระเงิน
    document.getElementById("set-topup")?.addEventListener("click", () => ui.open());
    document.addEventListener("open-topup", () => ui.open());   // ปุ่ม เติมเงิน ในเมนูเพิ่มเติม
    void import("./ui/siamPack").then((sp) => {   // Siam Pack ฿35 (ผู้ใช้สั่ง 2026-11-01): ปุ่ม HUD แสดงเมื่อ server บอกว่าเปิดขายและตัวละครนี้ยังไม่ซื้อ · ชำระด้วยหน้า QR/สลิปของหน้าเติมเงิน
      const spk = sp.mountSiamPack({
        getToken: () => tokens.token(), toast: (t) => chat.sys(t), myClass: () => lastStats?.cls ?? null,
        pay: (ref, pp, onPaid) => ui.payOrder(ref, pp, { title: "ชำระเงิน Siam Pack", doneStep: "ระบบตรวจสลิปแล้วส่งของเข้าจดหมายทันที", doneToast: "ซื้อ Siam Pack สำเร็จ ของเข้าจดหมายแล้ว", onPaid }),
        onState: (s) => { coin.setHidden("siampack", !(s?.enabled && !s.bought)); coin.setTag("siampack", s ? `฿${s.thb}` : null); },
      });
      const w = window as unknown as { __openSpk?: () => void };
      if (w.__openSpk) document.removeEventListener("open-siampack", w.__openSpk);   // เข้าเกมซ้ำ (ต่อใหม่) ไม่ให้ตัวฟังซ้อน
      w.__openSpk = () => spk.open();
      document.addEventListener("open-siampack", w.__openSpk);
    }).catch(() => undefined);
    const q = new URLSearchParams(location.search).get("topup");
    if (q === "success" || q === "cancel") { ui.afterCheckout(q === "success", new URLSearchParams(location.search).get("ref") ?? undefined); try { history.replaceState(null, "", location.pathname); } catch { /* ข้าม */ } }
  }).catch(() => undefined);
  void import("./ui/letterWindows").then((m) => {   // จดหมาย + ประกาศ (ผู้ใช้สั่ง 2026-10-20 · ปุ่มในเมนูเพิ่มเติม)
    const mail = m.mountMailWindow({ send: (x) => liveNet.send(x), onUnread: (n) => coin.setBadge("mail", n > 0 ? String(n) : null) });
    const prevMail = scene.onMailMsg;
    scene.onMailMsg = (x) => { prevMail?.(x); mail.handle(x); };
    document.addEventListener("open-mail", () => (mail.isOpen() ? mail.close() : mail.open()));
  }).catch(() => undefined);
  void import("./ui/announceWindow").then((m) => {   // ประกาศข่าวสาร (แพ็ก announce_ui · ผู้ใช้สั่ง 2026-11-03): ปุ่ม "ประกาศ" ในเมนู + เด้งทุกครั้งที่เข้าเกม (คิวด้านบน · เว้นติ๊กไม่แสดงอีกวันนี้)
    const notice = m.mountAnnounceWindow({ account: session.user.id, onUnread: (n) => coin.setBadge("announce", n > 0 ? String(n) : null) });
    const w = window as unknown as { __openNotice?: () => void };
    if (w.__openNotice) document.removeEventListener("open-notice", w.__openNotice);   // เข้าเกมซ้ำ (ต่อใหม่) ไม่ให้ตัวฟังซ้อน
    w.__openNotice = () => (notice.isOpen() ? notice.close() : notice.open());
    document.addEventListener("open-notice", w.__openNotice);
    setNotice(notice);
  }).catch(() => setNotice(null));
  {   // Siam Pass (ui/siamPass.ts · ผู้ใช้สั่ง 2026-11-01): ตัวเลขแดงที่ปุ่ม "Siam Pass" จากสถานะที่ server ส่งตอนเข้าเกม · หน้าต่างโหลดตอนกดครั้งแรก
    let sp: import("./ui/siamPass").SiamPassApi | null = null, spLoading = false;
    scene.onSpassMsg = (x) => {
      if (x.t === "spass_state") void import("../../shared/siamPass").then(({ spBadge }) => { const n = spBadge(x.s); coin.setBadge("pass", n > 0 ? String(n) : null); });
      if (sp) sp.handle(x); else if (x.t === "spass_err") chat.sys(x.text);
    };
    const w = window as unknown as { __openSpass?: () => void };
    if (w.__openSpass) document.removeEventListener("open-spass", w.__openSpass);   // เข้าเกมซ้ำ (ต่อใหม่) ไม่ให้ตัวฟังซ้อน
    w.__openSpass = () => {
      if (sp) { sp.toggle(); return; }
      if (spLoading) return;
      spLoading = true;
      void Promise.all([import("./ui/siamPass"), import("./ui/anonMountTry"), import("./ui/waveSkinTry"), import("./ui/riverTitleTry")]).then(([m, an, ws, rt]) => { an.registerAnonMountTry(() => riderKeyOf(lastStats?.cls ?? null, ch.look)); ws.registerWaveSkinTry(); rt.registerRiverTitleTry(() => ch.name); sp = m.createSiamPass({ send: (x) => liveNet.send(x), toast: (t) => chat.sys(t), gold: () => lastGold, charFrame: (dd, ms, pose) => scene.previewFrame(dd, ms, pose) }); sp.open(); })
        .catch(() => chat.sys("เปิดหน้า Siam Pass ไม่สำเร็จ ลองรีเฟรชหน้าเกม")).finally(() => { spLoading = false; });
    };
    document.addEventListener("open-spass", w.__openSpass);
  }
  {   // ชวนเพื่อน (ui/referralWindow.ts · ผู้ใช้สั่ง 2026-11-03): ปุ่มเมนู "ชวนเพื่อน" / ปุ่ม "ชวนเพื่อนมาเล่น" ในหน้าต่างเพื่อน / ประกาศกิจกรรม → เหตุการณ์ open-referral
    type RefMsg = import("../../shared/referral").RefServerMsg;
    let rw: import("./ui/referralWindow").ReferralWindow | null = null, rwLoading: Promise<void> | null = null, autoBind = false;
    const loadRw = () => (rwLoading ??= import("./ui/referralWindow").then((m) => { rw = m.createReferralWindow({ send: (x) => { liveNet.send(x); return true; }, toast: (t) => chat.sys(t), onBadge: (n) => coin.setBadge("referral", n > 0 ? String(n) : null) }); }));
    const w = window as unknown as { __refMsg?: (e: Event) => void; __openRef?: () => void; __inviteRef?: (e: Event) => void };
    if (w.__refMsg) document.removeEventListener("referral-msg", w.__refMsg);   // เข้าเกมซ้ำ (ต่อใหม่) ไม่ให้ตัวฟังซ้อน
    if (w.__openRef) document.removeEventListener("open-referral", w.__openRef);
    if (w.__inviteRef) document.removeEventListener("open-invite-friends", w.__inviteRef);
    w.__refMsg = (e) => {
      const m = (e as CustomEvent<RefMsg>).detail;
      if (autoBind && (m.t === "ref_ok" || m.t === "ref_err")) { autoBind = false; if (m.t === "ref_err") return; }   // ผูกอัตโนมัติจากลิงก์: ไม่ผ่าน (เกิน 7 วัน/โค้ดตัวเอง ฯลฯ) = เงียบ
      if (rw) rw.handle(m); else void loadRw().then(() => rw?.handle(m)).catch(() => undefined);
    };
    w.__openRef = () => { void loadRw().then(() => rw?.toggle()).catch(() => chat.sys("เปิดหน้าชวนเพื่อนไม่สำเร็จ ลองรีเฟรชหน้าเกม")); };
    w.__inviteRef = (e) => { const d = (e as CustomEvent<{ handled?: boolean }>).detail; if (d) d.handled = true; document.dispatchEvent(new CustomEvent("open-referral")); };   // ปุ่ม "ชวนเพื่อนมาเล่น" ในหน้าต่างเพื่อน
    document.addEventListener("referral-msg", w.__refMsg);
    document.addEventListener("open-referral", w.__openRef);
    document.addEventListener("open-invite-friends", w.__inviteRef);
    const ref = pendingRef();
    if (ref) setTimeout(() => { autoBind = true; liveNet.send({ t: "ref_bind", code: ref, auto: true }); clearPendingRef(); }, 4000);   // มาจากลิงก์ชวนเพื่อน: server ตัดสินว่าผูกได้ไหม
  }
  void import("./ui/dailyLoginUi").then((m) => {   // รางวัลล็อกอินรายวัน 30 วัน (ไม่มีคอลัมน์ใน DB = server ไม่ส่ง = ไม่เด้ง)
    const ui = m.mountDailyLogin(() => net.send({ t: "daily_claim" }), () => net.send({ t: "daily_state" }));
    // รับได้ = ป้ายแดงที่ปุ่ม "รางวัล" + เด้งหน้ารางวัลเองครั้งแรกของวันตอนเข้าเกม (ผู้ใช้สั่ง 2026-11-03 · จำวันที่เด้งแล้วในเครื่อง กันเด้งซ้ำตอนวาป/ต่อใหม่)
    const popKey = "dailyPop";   // เก็บ "<ชื่อตัวละคร>:<จำนวนวันที่รับแล้ว>" ที่เด้งไปแล้ว: รับวันใหม่ได้ = ค่าเปลี่ยน = เด้งอีกครั้ง (ไม่ขึ้นกับเวลารีเซ็ตรายวันของ server)
    scene.onDaily = (d) => {
      ui.update(d); coin.setBadge("chest", d.canClaim ? "!" : null);
      let seen: string | null = null; try { seen = localStorage.getItem(popKey); } catch { /* ไม่มี storage */ }
      const mark = `${ch.name}:${d.claims}`;
      if (d.canClaim && seen !== mark) { try { localStorage.setItem(popKey, mark); } catch { /* ไม่มี storage */ } void entryGate.then(() => window.setTimeout(() => ui.open(), 600)); }   // รอหน้าประกาศตอนเข้าเกมปิดก่อน
    };
    const b = document.getElementById("set-daily");
    if (b) b.addEventListener("click", () => ui.open());
    document.addEventListener("open-daily", () => { if (!ui.open()) toast("กำลังโหลดข้อมูลรางวัล ลองใหม่อีกครั้ง"); });   // ปุ่ม "รางวัล" ในเมนู
  }).catch(() => undefined);
  {   // กาชาปีก (ui/wingGacha.ts · ผู้ใช้สั่ง 2026-10-21): โหลดตอนเปิดครั้งแรกจากปุ่ม "กาชา" ในเมนูเพิ่มเติม
    let wg: ReturnType<typeof import("./ui/wingGacha")["mountWingGacha"]> | null = null, wgLoading = false;
    scene.onWgMsg = (x) => wg?.handle(x);
    const prevCos = scene.onMyCosmetic;
    scene.onMyCosmetic = () => { prevCos?.(); wg?.refresh(); };
    document.addEventListener("open-gacha", () => {
      if (wg) { wg.isOpen() ? wg.close() : wg.open(); return; }
      if (wgLoading) return;
      wgLoading = true;
      void import("./ui/wingGacha").then((m) => {
        wg = m.mountWingGacha({ send: (x) => liveNet.send(x as never), toast: (t) => chat.sys(t), useItem: (item) => liveNet.send({ t: "use", item }), wornWing: () => scene.myCos.wing, myName: () => ch.name || "คุณ" });
        wg.open();
      }).catch(() => chat.sys("เปิดหน้ากาชาไม่สำเร็จ ลองรีเฟรชหน้าเกม")).finally(() => { wgLoading = false; });
    });
  }
  void import("./ui/dungeonMenu").then((m) => {   // หน้าต่างดันเจี้ยน (เมนูเพิ่มเติม · แพ็กดีไซน์ 2026-11-03)
    const dg = m.mountDungeonMenu({ level: () => lastStats?.level ?? 1, name: () => ch.name || "คุณ", myId: () => session.user.id, cls: () => lastStats?.cls, toast: (t) => chat.sys(t), nearby: () => scene.nearbyPlayerNames(), invite: (n) => chat.inviteParty(n), kick: (id) => chat.kickParty(id), send: (x) => liveNet.send(x), mapId: () => scene.mapId, mapName: () => MAPS[scene.mapId]?.name ?? scene.mapId, social: () => dgSocial });
    dgMenuInfo = dg.handleMsg; dgArrived = dg.arrived;
    document.addEventListener("open-dungeon", (e) => { const pg = (e as CustomEvent<{ page?: unknown } | null>).detail?.page; dg.open(typeof pg === "string" ? pg : undefined); });   // detail.page = เปิดพร้อมเลือกดัน (ปุ่มข่าว "anodat")
  }).catch(() => undefined);
  let marketUi: import("./ui/marketShop").MarketShop | null = null;   // ตลาดผู้เล่น (โหลดตอนเปิดครั้งแรก)
  let lastInv: import("../../shared/protocol").InvItem[] = [];
  let storageUi: import("./ui/storageUi").StorageUi | null = null;
  let tradeUi: import("./ui/tradeUi").TradeUi | null = null;
  const openMarket = () => {
    if (marketUi) { marketUi.open(); return; }
    void import("./ui/marketShop").then((mm) => {
      marketUi = mm.mountMarket({ send: (x) => liveNet.send(x), toast: (t) => chat.sys(t), money: () => lastStats?.money ?? 0, gold: () => lastGold, level: () => lastStats?.level ?? 1, equip: () => (lastStats?.equip ?? {}) as Record<string, string>, onMoney: (n) => { if (lastStats) lastStats = { ...lastStats, money: n }; } });
      scene.onMarketMsg = (m) => marketUi?.handle(m);
      marketUi.setInventory(lastInv); marketUi.open();
    }).catch(() => { toast("เปิดตลาดไม่สำเร็จ กำลังโหลดเกมเวอร์ชันใหม่…"); reloadOnStale("market chunk"); });
  };
  document.addEventListener("open-market", openMarket);
  if (new URLSearchParams(location.search).get("pvp") === "1") {   // ?pvp=1: ดวล PVP 1 ต่อ 1 (ต้องเปิด PVP_ENABLED ฝั่ง server ด้วย)
    void import("./ui/duelUi").then((md) => {
      const ui = md.createDuelUi({ send: (x) => liveNet.send(x), toast: (t) => chat.sys(t) });
      scene.onDuelMsg = (m) => ui.handle(m);
    }).catch(() => undefined);
  }
  if (new URLSearchParams(location.search).get("trade") !== "0") {   // เปิดเป็นค่าเริ่มต้น (?trade=0 ปิด): เทรด VIP ตรงระหว่างผู้เล่น · เมนูเทรดโผล่เมื่อ server เปิด TRADE_ENABLED เท่านั้น
    void import("./ui/tradeUi").then((mt) => {
      const ui = mt.createTradeUi({
        send: (x) => liveNet.send(x), toast: (t) => chat.sys(t), money: () => lastStats?.money ?? 0,
        vip: () => cardUntil > Date.now(), level: () => myLevel, partner: (n) => scene.tradePartner(n),
        openMall: () => document.dispatchEvent(new CustomEvent("open-mall")),
      });
      scene.onTradeMsg = (m) => ui.handle(m);
      tradeUi = ui; ui.setInventory(lastInv);
    }).catch(() => undefined);
  }
  {   // ปุ่มเมนู "คลัง" (แทนปุ่มอุปกรณ์): เดินไปหายักษ์เฝ้าคลัง (ข้ามแมพอัตโนมัติ) พอถึงคุย → server ส่ง storage_ui เปิดหน้าคลัง
    const w = window as unknown as { __walkStorage?: () => void };
    if (w.__walkStorage) document.removeEventListener("walk-to-storage", w.__walkStorage);   // เข้าเกมซ้ำ (ต่อใหม่) ไม่ให้ตัวฟังซ้อน
    const go = () => { const to = scene.goToNpc(STORAGE_NPC, "ยักษ์เฝ้าคลัง"); if (to) travel.start(to, () => { toast(`ถึง ${getMap(to).name} แล้ว`); scene.goToNpc(STORAGE_NPC, "ยักษ์เฝ้าคลัง"); }); };
    w.__walkStorage = go; document.addEventListener("walk-to-storage", go);
  }
  {   // รายงานบอทออฟไลน์ (server ส่งตอนเข้าเกม): ขายของ = เดินไปหาแม่ค้ายา (ข้ามแมพอัตโนมัติ) · เริ่มบอทต่อ = เปิด auto
    const w = window as unknown as { __botReport?: (e: Event) => void };
    if (w.__botReport) document.removeEventListener("bot-report", w.__botReport);
    const onReport = (e: Event) => {
      const r = (e as CustomEvent).detail;
      (window as unknown as { __botReportPending?: unknown }).__botReportPending = undefined;
      const sell = () => { const to = scene.goToNpc("npc_potion", "แม่ค้ายา"); if (to) travel.start(to, () => { toast(`ถึง ${getMap(to).name} แล้ว`); scene.goToNpc("npc_potion", "แม่ค้ายา"); }); };
      void import("./bot/offlineReport").then((m) => m.showOfflineReport(r, { sell, resume: () => { if (!scene.isAutoOn()) liveNet.send({ t: "auto", on: true }); } })).catch(() => undefined);
    };
    w.__botReport = onReport; document.addEventListener("bot-report", onReport);
    const pend = (window as unknown as { __botReportPending?: unknown }).__botReportPending;   // มาก่อนตัวฟังพร้อม (เข้าเกมครั้งแรก)
    if (pend) onReport(new CustomEvent("bot-report", { detail: pend }));
  }
  {   // ชาวบ้าน (npc_newbie): รับชุดมือใหม่ผ่านการ์ดรางวัลเควสใบเดียวกัน (ตัวละครละครั้ง · server ตรวจ/ให้ของ · shared/starterKit.ts) · มีเควส "ของฝากจากชาวบ้าน" = ส่งเควส + เควสปูนาต่อ
    let starterNext: string[] = [];
    scene.onStarterUi = (m) => {
      if (m.got) { quests.customDone(starterNext); setTimeout(() => void import("./ui/equipTutorial").then((t) => t.startEquipTutorial({ toast: (x) => chat.sys(x) })).catch(() => undefined), 900); return; }   // รับของแล้ว: tutorial ชี้กระเป๋า → สวมอัตโนมัติ
      if (m.claimed) {
        void import("./ui/theme/uiKit").then((k) => k.confirmDialog({ title: "ชาวบ้าน", text: "ตัวละครนี้รับชุดมือใหม่ไปแล้ว (ตัวละครละ 1 ครั้ง)", okText: "ตกลง", cancelText: "ปิด" })).catch(() => undefined);
        return;
      }
      const lg = quests.log(), q = QUESTS[STARTER_QUEST], inQuest = !!q && STARTER_QUEST in lg.active;
      starterNext = inQuest ? autoAcceptAfter(STARTER_QUEST, lastStats?.level ?? 1, { active: Object.fromEntries(Object.entries(lg.active).filter(([k]) => k !== STARTER_QUEST)), done: [...lg.done, STARTER_QUEST] }).map((x) => x.id) : [];
      quests.openCustom(STARTER_QUEST, {
        title: inQuest ? `เควสสำเร็จ · ${q.name}` : "ของฝากจากชาวบ้าน", quest: inQuest,
        text: q?.text.done ?? "มาใหม่ใช่ไหม รับของพวกนี้ไปใช้ก่อนนะ",
        reward: {
          exp: inQuest ? questExpReward(q, lastStats?.level ?? 1) : 0, money: STARTER_MONEY,
          items: [...STARTER_GEAR.map((g) => ({ item: g.id, count: 1 })), ...STARTER_ITEMS],
        },
        claim: () => liveNet.send({ t: "starter_claim" }),
      });
    };
  }
  {   // หน้าต่างรวมกลีบบัวทิพย์ (ยายทิพย์ ลานบัวทิพย์ · ui/lotusCraft.ts): โหลดตอนคุยครั้งแรก
    let lp: import("./ui/lotusCraft").LotusCraftApi | null = null;
    const get = () => import("./ui/lotusCraft").then((ms) => (lp ??= ms.mountLotusCraft({ send: (x) => liveNet.send(x), toast: (t) => chat.sys(t) })));
    scene.onLotusUi = (m) => { void get().then((u) => u.open(m)).catch(() => undefined); };
    scene.onLotusRes = (m) => { void get().then((u) => u.result(m)).catch(() => undefined); };
  }
  {   // หน้าต่างยักษ์ช่างทอง (ลานบัวทิพย์ · ui/tplusSmith.ts): ตีบวก T+ / หลอมบาร์รุ้ง / สืบทอด / ย้ายตีบวก · โหลดตอนคุยครั้งแรก
    let ts: import("./ui/tplusSmith").TplusSmithApi | null = null;
    const get = () => import("./ui/tplusSmith").then((ms) => (ts ??= ms.mountTplusSmith({ send: (x) => liveNet.send(x), toast: (t) => chat.sys(t), gold: () => lastGold })));
    scene.onTpUi = (m) => { void get().then((u) => u.open(m.ui)).catch(() => undefined); };
    scene.onTpRes = (m) => { void get().then((u) => u.result(m)).catch(() => undefined); };
    const prevMall = scene.onMallMsg;
    scene.onMallMsg = (m) => { prevMall?.(m); if (ts) ts.mall(m); };   // ปุ่มซื้อใบย้ายทิพย์ชั้นเอกในแท็บย้าย
  }
  {   // หน้าต่างแลกเกล็ดเพชร (พรานเฒ่าเกล็ดเพชร ล็อบบี้ดันเจี้ยน · ui/scaleExchange.ts): โหลดตอนคุยครั้งแรก
    let sx: import("./ui/scaleExchange").ScaleExchangeApi | null = null;
    const get = () => import("./ui/scaleExchange").then((ms) => (sx ??= ms.mountScaleExchange({ send: (x) => liveNet.send(x), toast: (t) => chat.sys(t) })));
    scene.onScaleUi = (have) => { void get().then((u) => u.open(have)).catch(() => undefined); };
    scene.onScaleRes = (m) => { void get().then((u) => u.result(m)).catch(() => undefined); };
  }
  {   // หน้าคลังฝากของ (คลังรวม + คลังตัวละคร): เปิดจากยักษ์เฝ้าคลัง (npc_storage → ข้อความ storage_ui) · ?storage=1 = โหมดทดสอบ (ปุ่มลอย + ปุ่ม K) · ต้องรัน migration ฝั่ง server ด้วยถึงฝากได้จริง
    void import("./ui/storageUi").then((ms) => {
      const ui = ms.createStorageUi({ send: (x) => liveNet.send(x), toast: (t) => chat.sys(t), wallet: () => ({ bei: lastStats?.money ?? 0, gold: lastGold }), onGold: (g) => { lastGold = g; goldSink?.(g); }, dev: ms.storageFlag(location.search) });
      scene.onStorageMsg = (m) => ui.handle(m);
      scene.onStorageUi = () => ui.open();
      storageUi = ui; ui.setInventory(lastInv);
    }).catch(() => undefined);
  }
  if (new URLSearchParams(location.search).get("guild") !== "0") {   // เปิดเป็นค่าเริ่มต้น (?guild=0 ปิด): หน้ากิลด์ใหม่ (chat.ts สร้างหน้าต่าง) · สะพานนี้ให้ส่งข้อความเกม (หักเบี้ยสร้าง/บริจาค) + อ่านเบี้ย/เลเวล
    void import("./ui/guildBridge").then((gb) => { gb.guildBridge.sendGame = (x) => liveNet.send(x); gb.guildBridge.money = () => lastStats?.money ?? 0; gb.guildBridge.gold = () => lastGold; gb.guildBridge.level = () => myLevel; gb.guildBridge.openChat = () => chat.openGuild(); }).catch(() => undefined);
  }
  if (new URLSearchParams(location.search).get("pets") !== "0") {   // เปิดเป็นค่าเริ่มต้น (?pets=0 ปิด): หน้าสัตว์เลี้ยงระบบเต็ม (ต้องเปิดสวิตช์ PET_SYSTEM_ENABLED + รัน migration 0034 ฝั่ง server ด้วย · ปิด = ขึ้น "ยังไม่เปิด")
    void import("./ui/petWindow").then((mp) => {
      const ui = mp.createPetWindow({ send: (x) => liveNet.send(x), toast: (t) => chat.sys(t), openShop: () => document.dispatchEvent(new CustomEvent("open-mall")) });
      scene.onPetsMsg = (m) => ui.handle(m);
      petUiOpen = () => ui.open();
    }).catch(() => undefined);
  }
  {   // สัตว์ขี่ (ผู้ใช้สั่ง 2026-11-01 · shared/mountConfig.ts): หน้าต่าง (ui/mountWindow.ts โหลดตอนเปิดครั้งแรก) · คีย์ R = ขึ้น/ลง เฉพาะคนมีสัตว์ขี่ (ไม่มี = หน้าอันดับตามเดิม · chat.ts)
    let mountS: Extract<import("../../shared/protocol").ServerMsg, { t: "mount_state" }> | null = null;
    let mountUi: { handle(m: NonNullable<typeof mountS>): void; open(): void } | null = null;
    let mountMod: Promise<void> | null = null;
    const mountWin = () => (mountMod ??= import("./ui/mountWindow").then((mw) => {
      mountUi = mw.createMountWindow({ send: (x) => liveNet.send(x), toast: (t) => chat.sys(t), riderKey: () => riderKeyOf(lastStats?.cls ?? null, ch.look), openShop: () => document.dispatchEvent(new CustomEvent("open-mall", { detail: { cat: "mount" } })) });
      if (mountS) mountUi.handle(mountS);
    }).catch((e) => { mountMod = null; console.warn("หน้าต่างสัตว์ขี่โหลดไม่ได้", e); }));
    scene.onMountState = (m) => { mountS = m; mountUi?.handle(m); };
    const w = window as unknown as { __mountR?: () => boolean; __openMount?: () => void };
    w.__mountR = () => { if (!mountS?.s.owned) return false; liveNet.send({ t: "mount_ride" }); return true; };
    if (w.__openMount) document.removeEventListener("open-mount", w.__openMount);   // เข้าเกมซ้ำ (ต่อใหม่) ไม่ให้ตัวฟังซ้อน
    w.__openMount = () => { void mountWin().then(() => mountUi?.open()); };
    document.addEventListener("open-mount", w.__openMount);
  }
  {   // สมุดสะสม (ผู้ใช้สั่ง 2026-11-01 · shared/cardConfig.ts + wingBook.ts): โหลดหน้าต่างตอนเปิดครั้งแรก · open() ขอสถานะจาก server เอง (book_open)
    let bookUi: import("./ui/collectionBook").CollectionBookApi | null = null;
    let bookMod: Promise<void> | null = null;
    const bookWin = () => (bookMod ??= import("./ui/collectionBook").then((cb) => {
      bookUi = cb.createCollectionBook({ send: (x) => liveNet.send(x), toast: (t) => chat.sys(t) });
    }).catch((e) => { bookMod = null; console.warn("สมุดสะสมโหลดไม่ได้", e); }));
    // ฝังสมุด (shared/cardBook.ts): จุดแดงปุ่มสมุดบน HUD เมื่อมีหน้าที่ฝังได้ · คิดจาก book_state ล่าสุด + กระเป๋าปัจจุบัน (ได้การ์ดใหม่ระหว่างล่า = ขึ้นเอง)
    let bookLast: import("../../shared/cardConfig").BookState | null = null;
    const bookDot = () => {
      const b = bookLast?.book; if (!b) return;
      void Promise.all([import("../../shared/cardBook"), import("./itemLock")]).then(([cb, il]) => {
        const inv = new Map(lastInv.map((i) => [i.item, i.count])), seen = new Set(bookLast?.seen ?? []);
        const on = cb.BOOK_PAGES.some((pg) => cb.pageCanEmbed(b, pg, (id) => (inv.get(id) ?? 0) + (inv.get(`${id}_cb`) ?? 0), (id) => seen.has(id), (id) => il.isLocked(id) || il.isLocked(`${id}_cb`)));   // รวมการ์ดผูกตัวละคร (<การ์ด>_cb จากแลกผง) · ล็อกในกระเป๋าไม่นับ
        coin.setBadge("collection", on ? "" : null);
      }).catch(() => undefined);
    };
    scene.onBookState = (m) => { bookLast = m.s; bookUi?.handle(m); bookDot(); };
    scene.onCbookMsg = (m) => { if (bookUi) bookUi.done(m); else if (m.t === "cbook_done") chat.sys("บันทึกสมุดแล้ว"); };
    const w = window as unknown as { __openBook?: () => void; __cbookInv?: () => void };
    if (w.__cbookInv) document.removeEventListener("cbook-inv", w.__cbookInv);   // เข้าเกมซ้ำ (ต่อใหม่) ไม่ให้ตัวฟังซ้อน
    w.__cbookInv = bookDot; document.addEventListener("cbook-inv", bookDot);
    if (w.__openBook) document.removeEventListener("open-book", w.__openBook);
    w.__openBook = (e?: Event) => { const dt = (e as CustomEvent | undefined)?.detail as { tab?: import("./ui/collectionBook").BookTab; card?: string; page?: string } | undefined; void bookWin().then(() => bookUi?.open(dt?.tab ?? (dt?.page === "heaven" ? "hv" : undefined), dt?.card)); };   // page "heaven" = ข่าวสมุดสวรรค์ (announce_1203)   // detail: เปิดแท็บ/การ์ด (การ์ดกาชาจากกระเป๋า/หน้ากาชา)
    document.addEventListener("open-book", w.__openBook);
  }
  {   // กาชาการ์ด (ui/cardGacha.ts · แพ็ก card_gacha 2026-11-12): โหลดตอนเปิดครั้งแรกจากปุ่ม "สุ่มการ์ด" ในเมนูเพิ่มเติม
    let cg: import("./ui/cardGacha").CardGachaApi | null = null, cgLoading = false;
    scene.onGcMsg = (x) => { if ((x.t === "gc_state" && x.ready) || x.t === "gc_result") { lastGold = x.gold; goldSink?.(x.gold); } cg?.handle(x); };
    const prevBook = scene.onBookState; scene.onBookState = (m) => { prevBook?.(m); cg?.book(m); };
    const prevCb = scene.onCbookMsg; scene.onCbookMsg = (m) => { if (cg?.isOpen()) cg.cbook(m); else prevCb?.(m); };   // ฝัง/ย่อยจากหน้ากาชา: หน้ากาชาแสดงผล (สมุดได้ book_state เหมือนเดิม)
    cgMoney = (n) => cg?.money(n); cgGold = (g) => cg?.gold(g);
    const w2 = window as unknown as { __openCg?: (e: Event) => void };
    if (w2.__openCg) document.removeEventListener("open-cardgacha", w2.__openCg);   // เข้าเกมซ้ำ (ต่อใหม่) ไม่ให้ตัวฟังซ้อน
    w2.__openCg = (e: Event) => {
      const dt = (e as CustomEvent).detail as { cat?: string; card?: string } | undefined, cat = dt?.cat, bn = cat === "coin" || cat === "gold" ? cat : undefined, card = dt?.card;   // ปุ่มในข่าว: cat = ตู้ที่จะเปิด · card = เปิดหน้าดูการ์ด (การ์ดลอยกระทงจากกระเป๋า)
      if (cg) { if (bn || card) cg.open(bn, card); else if (cg.isOpen()) cg.close(); else cg.open(); return; }
      if (cgLoading) return;
      cgLoading = true;
      void Promise.all([import("./ui/cardGacha"), import("./itemLock")]).then(([m, il]) => {
        cg = m.mountCardGacha({ send: (x) => liveNet.send(x), toast: (t) => chat.sys(t), isLocked: (item) => il.isLocked(item) });   // ไม่ส่ง openBookCard: สเปกมีปุ่ม 3 ปุ่มในหน้าดูการ์ด (ไม่มี "ดูในสมุด")
        cg.money(lastStats?.money ?? 0); cg.gold(lastGold);
        cg.open(bn, card);
      }).catch(() => chat.sys("เปิดหน้ากาชาการ์ดไม่สำเร็จ ลองรีเฟรชหน้าเกม")).finally(() => { cgLoading = false; });
    };
    document.addEventListener("open-cardgacha", w2.__openCg);
  }
  {   // ความสำเร็จ + ฉายา (สเปกผู้ใช้ 2026-11-01 · shared/achievements.ts): หน้าต่างโหลดตอนเปิดครั้งแรก · ปลดใหม่ = แจ้งเตือน + จุดแดงที่ปุ่มเมนู
    type AchMsg = Extract<import("../../shared/protocol").ServerMsg, { t: "ach_state" }>;
    let achS: AchMsg | null = null;
    let achUi: import("./ui/achievementWindow").AchWindowApi | null = null;
    let achMod: Promise<void> | null = null;
    const achWin = () => (achMod ??= import("./ui/achievementWindow").then((aw) => {
      achUi = aw.createAchievementWindow({
        send: (x) => liveNet.send(x), toast: (t) => toast(t), name: () => ch.name,
        portrait: () => { const c = lastStats?.cls, f = ch.look?.gender === "female"; return c ? `/ui/charselect/${c}${f ? "_f" : ""}.png` : `/sprites/base-${f ? "female" : "male"}/south.png`; },
      });
      if (achS) achUi.handle(achS);
    }).catch((e) => { achMod = null; console.warn("หน้าต่างความสำเร็จโหลดไม่ได้", e); }));
    scene.onAchState = (m) => {
      achS = m; achUi?.handle(m);
      if (m.fresh?.length) {
        void import("./ui/titlePlate").then((tp) => { for (const id of m.fresh!) tp.showTitlePopup(id); });   // ฉายาบอสดันเจี้ยน: ป๊อปอัปป้ายภาพ (ฉายาข้อความ = ไม่มีป้าย ข้ามเอง)
        void import("../../shared/achievements").then((a) => { const t = a.titleOf(m.fresh![0]); toast(m.fresh!.length > 1 ? `ปลดฉายาใหม่ ${m.fresh!.length} ฉายา` : `ปลดฉายาใหม่「${t?.text ?? ""}」`); });
        if (!achUi?.isOpen()) coin.setBadge("achievement", "");
      }
    };
    const w = window as unknown as { __openAch?: () => void };
    if (w.__openAch) document.removeEventListener("open-achievement", w.__openAch);
    w.__openAch = () => { coin.setBadge("achievement", null); void achWin().then(() => achUi?.open()); };
    document.addEventListener("open-achievement", w.__openAch);
  }
  {   // หน้าจุติ (ui/rebirthWindow.ts · แพ็ก rebirth_ui v2): ปุ่มเมนู "จุติ" → open-rebirth · ผล rebirth_res → คัทซีน (rebirth/cutscene.ts)
    let rbUi: import("./ui/rebirthWindow").RebirthWindowApi | null = null;
    const rbState = (): import("./ui/rebirthWindow").RebirthState => {
      const sk = scene.skillsMsg, pn = sk?.path ? sk.paths?.find((x) => x.id === sk.path)?.name ?? null : null;
      return { name: ch.name, cls: lastStats?.cls ?? null, look: ch.look, level: lastStats?.level ?? 1, exp: lastStats?.exp ?? 0, expNext: lastStats?.expNext ?? 1, money: lastStats?.money ?? 0, lotus: invCount.get("rebirth_lotus") ?? 0, rb: lastStats?.rb ?? 0, pathName: pn };
    };
    const rbGet = () => import("./ui/rebirthWindow").then((m) => (rbUi ??= m.mountRebirthWindow({
      send: (x) => liveNet.send(x), toast: (t) => chat.sys(t), state: rbState,
      cutscene: async (n, s) => { const [cs, ci] = await Promise.all([import("./rebirth/cutscene"), import("./rebirth/charIdle")]); await cs.playRebirthCutscene(n, await ci.idleFramesOf(s.cls, s.look)); },
    })));
    const w = window as unknown as { __openRb?: () => void };
    if (w.__openRb) document.removeEventListener("open-rebirth", w.__openRb);
    w.__openRb = () => { void rbGet().then((u) => u.open()).catch(() => toast("โหลดหน้าจุติไม่สำเร็จ ลองใหม่อีกครั้ง")); };
    document.addEventListener("open-rebirth", w.__openRb);
    scene.onRebirthRes = (m) => { void rbGet().then((u) => u.result(m)).catch(() => undefined); };
    rbRefresh = () => rbUi?.refresh();
  }
  document.addEventListener("open-tower", () => towerUi().open());
  {   // ดวล 1v1 จัดอันดับ (duel_1v1_pack · ui/rdUi.ts): โหลดหน้าต่างครั้งแรกที่มีเหตุการณ์ · ข้อความแชท/เกมส่งต่อผ่าน document event (chat.ts / GameScene)
    type RdApi = import("./ui/rdUi").RdUi;
    let rd: Promise<RdApi> | null = null;
    const rdGet = () => (rd ??= import("./ui/rdUi").then((m) => m.mountRdUi({
      send: (x) => document.dispatchEvent(new CustomEvent("rd-send", { detail: x })),
      toast: (t) => toast(t),
      myName: () => ch.name,
      myCls: () => lastStats?.cls ?? null,
      myLevel: () => lastStats?.level ?? 1,
      mapId: () => scene.mapId,
    })).catch((err) => { rd = null; toast("โหลดหน้าต่างดวลไม่สำเร็จ ลองรีเฟรชหน้าเว็บ"); throw err; }));   // chunk หาย (แท็บเก่าหลัง deploy): ลองใหม่ได้
    document.addEventListener("open-duel", (e) => { void rdGet().then((u) => u.open((e as CustomEvent<{ tab?: string }>).detail?.tab)); });
    document.addEventListener("rd-chat", (e) => { void rdGet().then((u) => u.chat((e as CustomEvent).detail)); });
    document.addEventListener("rd-game", (e) => { void rdGet().then((u) => u.game((e as CustomEvent).detail)); });
    document.addEventListener("rd-challenge", (e) => { void rdGet().then((u) => u.challenge(String((e as CustomEvent<{ name: string }>).detail?.name ?? ""))); });
    document.addEventListener("rd-map", (e) => { const x = (e as CustomEvent<{ map: string; joined?: boolean }>).detail; if (rd) void rd.then((u) => u.map(String(x?.map ?? ""), !!x?.joined)).catch(() => {}); });   // joined = เข้าแมพเสร็จ (รวมต่อใหม่ที่ Worker ส่งกลับจุดเดิมเอง)
  }
  {   // ศึกชิงเมือง (guild_siege_pack · ui/gsUi.ts): โหลดหน้าต่างครั้งแรกที่มีเหตุการณ์ · แชท gs_* มาทาง gs-chat (chat.ts) · ห้องแมพ gs_* มาทาง gs-game (GameScene)
    type GsApi = import("./ui/gsUi").GsUi;
    let gs: Promise<GsApi> | null = null;
    const gsGet = () => (gs ??= import("./ui/gsUi").then((m) => m.mountGsUi({
      send: (x) => document.dispatchEvent(new CustomEvent("gs-send", { detail: x })),
      gameSend: (x) => liveNet.send(x),
      toast: (t) => toast(t, 3200),
      mapId: () => scene.mapId,
      camView: () => { try { const v = scene.cameras?.main?.worldView; return v ? { x: v.x, y: v.y, width: v.width, height: v.height } : null; } catch { return null; } },
      myPos: () => {   // ตำแหน่งตัวเราในโลกจากป้ายชื่อบนจอ (แปลงกลับด้วยกล้อง) · ใช้วาดจุดตัวเราในแผนที่ย่อ
        try {
          const a = scene.anchorOfName(ch.name), cam = scene.cameras?.main; if (!a || !cam) return null;
          const cv = scene.game.canvas.getBoundingClientRect(), k = (cv.width / (scene.scale.width || cv.width)) * cam.zoom;
          return k > 0 ? { x: cam.worldView.x + (a.x - cv.left) / k, y: cam.worldView.y + (a.y - cv.top) / k + 40 } : null;
        } catch { return null; }
      },
    })).catch((err) => { gs = null; toast("โหลดหน้าศึกชิงเมืองไม่สำเร็จ ลองรีเฟรชหน้าเว็บ"); throw err; }));
    document.addEventListener("open-siege", (e) => { const x = (e as CustomEvent<{ tab?: string; page?: string }>).detail; void gsGet().then((u) => u.open(x?.tab ?? x?.page)); });   // ข่าว guildwar_open: go.page "reg" = แท็บลงชื่อ
    document.addEventListener("gs-chat", (e) => {
      const m = (e as CustomEvent).detail as { t?: string; name?: string | null; l?: { owner?: { name?: string } | null } };
      if (m?.t === "gs_owner") { document.dispatchEvent(new CustomEvent("gs-owner", { detail: { name: m.name ?? null } })); return; }   // ชื่อเจ้าเมืองอย่างเดียว (ป้ายนครสุวรรณ) ไม่ต้องโหลดหน้าศึก
      if (m?.t === "gs_lobby" && m.l) document.dispatchEvent(new CustomEvent("gs-owner", { detail: { name: m.l.owner?.name ?? null } }));   // ป้ายเจ้าเมืองนครสุวรรณ (siege/citySign.ts)
      void gsGet().then((u) => u.chat(m as never));
    });
    document.addEventListener("gs-game", (e) => { void gsGet().then((u) => u.game((e as CustomEvent).detail)); });
    const gsMap = (e: Event) => { const x = (e as CustomEvent<string | { map?: string }>).detail; const id = typeof x === "string" ? x : String(x?.map ?? ""); if (id === "guildwar-1") void gsGet().then((u) => u.map(id)).catch(() => {}); else if (gs) void gs.then((u) => u.map(id)).catch(() => {}); };
    document.addEventListener("gs-map", gsMap);
    document.addEventListener("rd-map", gsMap);   // วาป/เข้าแมพเสร็จ (main.ts ส่ง rd-map อยู่แล้ว) · เข้า guildwar-1 = โหลด HUD ศึก
  }
  document.addEventListener("open-tower-rewards", () => { const t = towerUi(); t.open(); t.showRewards(); });   // ข่าวสกินอัสนีบาต: หน้ารางวัลอันดับ 1
  document.addEventListener("go-tower-lobby", () => liveNet.send({ t: "tower_lobby" }));
  document.addEventListener("go-arena", () => liveNet.send({ t: "arena_go" }));   // ปุ่มแมพนัว (เมนูเพิ่มเติม · 2026-10-31): server ตรวจเลเวลแล้ววาปเข้าแมพนัว
  {   // แมพนัว: ป้ายใครฆ่าใคร + อันดับวันนี้ (โหลดหน้าจอตอนได้ข้อความแรก · ui/arenaHud.ts)
    let arena: { onMsg(m: Extract<ServerMsg, { t: "arena_kill" | "arena_board" }>): void } | null = null, arenaLoading: Promise<void> | null = null;
    scene.onArenaMsg = (m) => {
      if (arena) { arena.onMsg(m); return; }
      arenaLoading ??= import("./ui/arenaHud").then((x) => { arena = x.mountArenaHud({ mapId: () => scene.mapId, myName: () => ch.name }); }).catch(() => { arenaLoading = null; });
      void arenaLoading.then(() => arena?.onMsg(m));
    };
  }   // ปุ่มหอคอย (เมนูเพิ่มเติม): server วาปไปล็อบบี้หอคอย · ขึ้นชั้น 1 ปิดไว้ก่อน (tower_open → "เร็ว ๆ นี้")
  scene.onInventory = (items) => {
    lastInv = items; marketUi?.setInventory(items); storageUi?.setInventory(items); tradeUi?.setInventory(items);
    document.dispatchEvent(new Event("cbook-inv"));   // จุดแดงปุ่มสมุด (ฝังการ์ด)
    chat.setInventory(items);
    const total = items.reduce((a, i) => a + i.count, 0);
    if (coinPrevItems >= 0 && total > coinPrevItems) coin.markBag();
    coinPrevItems = total;
    cs.hasItems = cs.hasItems || total > 0;
    invCount = new Map(items.map((i) => [i.item, i.count]));
    qa.inventoryChanged();
    coinRefresh();
    hud.inventory(items);
    quests.refresh();
    renderGuide();   // ความคืบหน้าเก็บของเปลี่ยน
  };
  scene.onQuests = (log) => { guideLog = log; quests.setLog(log); renderGuide(); coinRefresh(); };
  scene.onDialog = quests.dialog;
  // ระบบอาชีพ (?class=1): หน้าเลือกอาชีพ/ร้านชุดมือใหม่อยู่ในโมดูลแยก (dynamic import) โหลดเมื่อ server ส่งข้อความอาชีพมาเท่านั้น · ไม่เปิด ?class=1 = กลับไปบทสนทนาเดิมของ NPC
  let classUi: Promise<import("./ui/classUi").ClassUi> | null = null;
  // หน้าเลือกสายอาชีพที่เด้งเองตอนถึงเลเวล 10 (?classpick=0 ปิด = คุยครูแล้วเลือกในกล่องเดิม) · โหลดเมื่อถึงเลเวลเท่านั้น
  const offerClassPick = async (tries = 8): Promise<void> => {
    if (!$("ko").hidden) { setTimeout(() => void offerClassPick(tries), 3000); return; }   // กำลังสลบ: รอก่อน
    const s = lastStats;
    if (s && s.cls !== null && s.cls !== undefined) return;             // ระหว่างรอ เลือกอาชีพไปแล้ว
    // สถานะใหม่ (เลเวล 10 / cls) ยังมาไม่ถึง (เน็ตช้า/มือถือ): รอแล้วลองใหม่ ไม่ทิ้ง — เดิมคืนค่าเงียบ ๆ แล้ว classPickShown ค้างเป็น true หน้าเลือกเลยไม่เด้งจนกว่าจะรีเฟรช
    if (!s || s.cls === undefined || s.level < CLASS_MIN_LEVEL) { if (tries > 0) setTimeout(() => void offerClassPick(tries - 1), 1500); return; }
    const m = await import("./ui/classPick");
    classPick ??= m.createClassPick({ send: (x) => liveNet.send(x), toast: (t) => toast(t, 4200), me: () => scene.botMe(), mapId: () => scene.mapId, travelTo: (mp, done) => travel.start(mp, done), travelStop: () => travel.stop() });
    classPick.open();
  };
  // ขึ้นเลเวล 10 (เลเวลที่เลือกอาชีพได้) แล้วยังไม่มีอาชีพ = เด้งหน้าเลือกอาชีพทันที แม้เคยเด้งแล้วในรอบนี้/ปิดไว้ (เด้งซ้ำเฉพาะตอนข้ามเลเวลนี้ครั้งเดียว)
  scene.onMyLevelUp = (lv) => {
    const crossed = lv === CLASS_MIN_LEVEL || (lv > CLASS_MIN_LEVEL && !!lastStats && lastStats.level < CLASS_MIN_LEVEL);   // ขึ้นข้ามเลเวล 10 ทีเดียวหลายเลเวลก็เด้ง
    if (!crossed || !classEnabled(location.search) || !classPickEnabled(location.search)) return;
    if (lastStats && lastStats.cls !== null && lastStats.cls !== undefined) return;   // มีอาชีพแล้ว
    classPickShown = true;
    setTimeout(offerClassPick, 3500);   // รอป้าย LEVEL UP + stats ใหม่ (cls/level) มาถึงก่อน
  };
  scene.onClassMsg = (m) => {
    if (m.t === "class_ok") setTimeout(() => void import("./ui/equipTutorial").then((t) => t.startSkillTutorial({ toast: (x) => chat.sys(x) })).catch(() => undefined), 1500);   // เปลี่ยนอาชีพแล้วสอนอัพสกิล (ผู้ใช้สั่ง 2026-11-01)
    if (classPick?.handle(m)) return;   // คำตอบของการเลือกผ่านหน้าใหม่ (ไม่ส่งต่อให้กล่องครูเดิมซ้ำ)
    if (!classEnabled(location.search)) {
      if (m.t === "class_dialog" || m.t === "shop_open") quests.dialog({ t: "dialog", npc: m.npc, stage: "idle", quest: null });
      return;
    }
    classUi ??= import("./ui/classUi").then((u) => u.createClassUi({ send: (x) => liveNet.send(x), toast: (t) => toast(t, 4200), stats: () => lastStats, gold: () => lastGold }));
    void classUi.then((ui) => ui.handle(m));
  };
  // ป้ายด้านบนจอ: เควสครบแล้ว (turnin, สีทอง) หรือมีเควสใหม่ให้รับ (offer, สีฟ้า) แตะ = เดินไปหา NPC (มีลูกศรในเกมชี้ทางด้วย)
  document.body.classList.toggle("no-quest", !QUEST_SYSTEM_ENABLED);   // เอาระบบเควสออก: ซ่อนปุ่ม/แผง/ตัวติดตาม/ป้ายนำทางเควส
  document.body.classList.toggle("hide-hints", hintsHidden(location.search));   // ซ่อนป๊อปอัพ #lvup / #quest-guide (?hints=1 = แสดง)
  const guide = $<HTMLButtonElement>("quest-guide");
  guide.onclick = () => scene.goToGuide();
  // หน้าต่าง/ป๊อปอัพเปิดอยู่ = ไม่ชี้เป้าหมายเควส (ป้ายและลูกศร)
  const guidePanels = ["qbar", "dialog", "stat-panel", "map-panel", "equip-panel", "quest-panel", "bag", "gold-panel", "settings-panel", "enhance-panel", "skill-panel", "ko"];
  scene.guideBlocked = () => guidePanels.some((id) => { const el = document.getElementById(id); return !!el && !el.hidden; });
  // ป้ายนำทาง (#quest-guide.qg): offer "!" รับเควสใหม่ · turnin "?" ส่งเควส · objective ลูกศร ไปทำเป้าหมายเควส (ความคืบหน้าอัปเดตเมื่อเควส/กระเป๋าเปลี่ยน)
  const ARROW_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="#2a1a06" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h13M13 6l6 6-6 6"/></svg>';
  let lastGuide: Parameters<NonNullable<typeof scene.onQuestGuide>>[0] = null;
  let guideKind = "";
  const renderGuide = () => {
    const g = lastGuide;
    guide.hidden = !g;
    if (!g) return;
    guide.dataset.kind = g.kind;
    let title: string, sub: string;
    if (g.kind === "offer") { title = `เควสใหม่ · ${g.quest}`; sub = `แตะเพื่อไปรับที่${g.npcName}`; }
    else if (g.kind === "turnin") { title = `พร้อมส่ง · ${g.quest}`; sub = `แตะเพื่อไปส่งที่${g.npcName}`; }
    else {
      const q = Object.values(QUESTS).find((x) => x.name === g.quest);
      const done = q ? progressOf(q, guideLog, (i) => invCount.get(i) ?? 0) : 0;
      if (q?.type === "talk") { const n = NPCS[q.target]?.name ?? ""; title = `คุยกับ${n}`; sub = `แตะเพื่อเดินไป${n}`; }
      else if (q?.type === "kill") { const m = MOBS[q.target]?.name ?? ""; title = `ล่า${m} ${done}/${q.count}`; sub = `แตะเพื่อเดินไปเขต${m}`; }
      else if (q?.type === "collect") {
        const it = ITEMS[q.target]?.name ?? "";
        title = `เก็บ${it} ${done}/${q.count}`;
        const zone = /^ไปล่า (.+?) เก็บ/.exec(g.label ?? "");
        sub = zone ? `แตะเพื่อเดินไปเขต${zone[1]}` : `แตะเพื่อเดินไปเก็บ${it}`;
      } else { title = g.label ?? g.quest; sub = "แตะเพื่อเดินไป"; }
    }
    if (guideKind !== g.kind) {   // เปลี่ยนไอคอนเฉพาะตอนชนิดเปลี่ยน (ไม่ให้ลูกศรกระตุกทุกครั้งที่ตัวเลขเปลี่ยน)
      guideKind = g.kind;
      const ic = $("quest-guide-ic");
      if (g.kind === "objective") ic.innerHTML = ARROW_SVG; else ic.textContent = g.kind === "offer" ? "!" : "?";
    }
    $("quest-guide-title").textContent = title;
    $("quest-guide-sub").textContent = sub;
  };
  scene.onQuestGuide = (g) => { lastGuide = g; renderGuide(); };
  scene.onQuestReward = (m) => { if (!qa.handles(m.id)) quests.onReward(m); qa.afterReward(m.id, m.next); };   // เควสเด้งเอง: การ์ดแสดงรางวัลแล้ว (quest_claimed) ไม่ซ้อนป๊อปอัปเดิม
  // เก็บของ: รายการ "ได้รับ" มุมซ้ายบน + บันทึกในช่อง "ได้รับ" (แทน #loot-log เดิม)
  scene.onLoot = (item) => { const def = ITEMS[item]; if (def) chat.feed("item", `ได้รับ ${def.name} x1`); };
  scene.onStats = (s) => {
    if (lvSeen && s.level > lvSeen) lvHold = performance.now() + 3000;
    if (lvSeen && s.level > lvSeen) chat.feed("star", `เลเวลอัป! Lv.${s.level}`);
    chat.setLevel(s.level);
    chat.setSelfVitals(s.hp, s.maxHp, s.level);
    lvSeen = s.level; { const lvChanged = s.level !== myLevel; myLevel = s.level; if (lvChanged) scene.onLevelForSkill?.(); }   // ตั้งเลเวลใหม่ก่อนให้หน้าต่างสกิลคิดแต้ม (เดิมเรียกก่อน → ใช้เลเวลเก่า ต้องรีหน้าจอถึงอัพสกิลได้ · ผู้ใช้แจ้ง 2026-11-01)
    hpFrac = s.maxHp ? s.hp / s.maxHp : 1;
    cs.level = s.level; cs.statDot = s.points > 0; cs.statPoints = Math.max(0, s.points); coinRefresh();
    lastStats = s; rbRefresh?.(); cgMoney?.(s.money); (statHint as HintFn | null)?.(s.cls); hud.stats(s); bars.stats(s); hudCard?.stats(s); h2?.stats(s);
    if (classEnabled(location.search) && classPickEnabled(location.search) && shouldOfferClassPick(s, CLASS_MIN_LEVEL, classPickShown)) {
      classPickShown = true; setTimeout(offerClassPick, lvHold > performance.now() ? 3500 : 1500);   // เพิ่งเลเวลอัป: รอป้าย LEVEL UP จบก่อน
    }
    for (const sk of SKILL_LIST) { const u = skillUi.get(sk.id); u?.btn.classList.toggle("nosp", s.sp < sk.sp); if (u) u.btn.hidden = !starterOn(); }
    if (starterShown !== starterOn()) { starterShown = starterOn(); sbar?.refresh(); }   // ได้อาชีพ (หรือเข้าเกมด้วยตัวที่มีอาชีพ) → จัดช่องสกิลใหม่
  };
  scene.onExpGain = (m) => { bars.expGain(m); if (m.party && partyEnabled(location.search)) chat.partyExp(m.amount, m.party.n); if (m.amount > 0) chat.feed("star", `ได้รับ EXP +${m.amount}`); };
  let vetJoined = false;
  scene.onJoined = () => {
    qa.reset(); bot.reset(); hud.joined();
    if (!vet) return;
    if (vetJoined) { vbot?.bot.connectionLost(); return; }   // เข้าแมพ/เชื่อมต่อใหม่ครั้งที่ 2 ขึ้นไป = บอทเดิมหยุด ไม่เปิดใหม่เอง
    vetJoined = true;
    setTimeout(() => {   // รอ stats/แมพพร้อมสักครู่ แล้วเริ่มบอท (โหลดโค้ดบอทเฉพาะผู้ชำนาญ)
      const WINDOWS = ["stat-panel", "map-panel", "equip-panel", "quest-panel", "bag", "gold-panel", "settings-panel", "enhance-panel", "skill-panel", TONE_PANEL_ID];
      import("./ui/veteranBot").then((m) => {
        vbot = m.startVeteranBot({
          now: () => performance.now(), send: (msg) => liveNet.send(msg), me: () => scene.botMe(), level: () => myLevel,
          progress: () => (lastStats ? lastStats.level * 1e9 + lastStats.exp : 0),
          mapId: () => scene.mapId, zone: (t) => scene.botZone(t), walkTo: (x, y) => scene.walkNear(x, y), goExit: (id) => scene.enterExitTo(id), exitsTo: (id) => scene.hasExitTo(id),
          autoOn: () => scene.isAutoOn(), menuOpen: () => WINDOWS.some((id) => { const e = document.getElementById(id); return !!e && !e.hidden; }),
          potions: () => [...invCount].reduce((a, [id, c]) => a + (ITEMS[id]?.heal ? c : 0), 0), money: () => lastStats?.money ?? 0, potionPrice: ITEMS.potion_red?.price ?? 50,   // นับยาเลือดทุกชนิด · ซื้อยาแดง (เดิม herb_potion ไม่มีในเกม · ตรวจบั๊ก 2026-11-15)
          canBuy: () => { const me = scene.botMe(); return !!me && sellersOf("potion_red").some((id) => { const n = NPCS[id]; return !!n && n.map === scene.mapId && Math.max(Math.abs(me.x - n.x), Math.abs(me.y - n.y)) <= 2; }); },   // ใกล้ร้านขายยา (server ตรวจระยะคุย 2 ช่อง) เท่านั้นจึงซื้อ
          userPotionAt: () => { try { const s = JSON.parse(localStorage.getItem("bot") ?? "null"); return s?.on ? Number(s.pct) || 0 : 0; } catch { return 0; } },
          toast: (s) => toast(s, 3600),
        });
      }).catch((e) => console.warn("บอทฟาร์มโหลดไม่สำเร็จ (เล่นเองตามปกติ)", e));
    }, 1500);
  };   // เข้าแมพ/เชื่อมต่อใหม่: server เสนอเควสและส่งความคืบหน้าให้ใหม่
  // เข้าแมพสำเร็จจริง (ได้ welcome ของแมพที่ถูกต้องและสร้างตัวละครแล้ว) → ซ่อนหน้าจอโหลด + ลงแชท "เข้าสู่ …" ครั้งเดียวต่อการเข้าแมพ (ห่อ onJoined เดิมของเควส/บอท)
  { const inner = scene.onJoined; scene.onJoined = () => { diagPush("joined"); death.hide(); flow.joined(); { const wasOpen = !!classPick?.isOpen(); classPick?.reset(); if (wasOpen && !classPick?.isOpen()) setTimeout(() => void offerClassPick(), 1500); /* หน้าเลือกอาชีพเด้งก่อนเข้าแมพเสร็จแล้วถูกปิดตอนเข้าแมพ = เปิดกลับ (ผู้ใช้แจ้ง 2026-11-01) */ } chat.sys(`เข้าสู่ ${getMap(scene.mapId).name}`); dgArrived?.(scene.mapId); document.dispatchEvent(new CustomEvent("rd-map", { detail: { map: scene.mapId, joined: true } })); inner?.(); }; }
  // สลบ: แสดงสาเหตุ กดกลับเมืองแล้ว server ฟื้นให้ที่จุดเกิด
  // หน้าต่างสลบ: เปิดทางเลือกคืนชีพเมื่อ server ส่ง revive_offer เท่านั้น (สวิตช์ server ปิด หรือ ?deathui=0 = ปุ่มกลับเมืองปุ่มเดียวแบบเดิม) — ตรรกะอยู่ ui/deathUi.ts
  const death = bindDeathWindow({ send: (m) => net.send(m), money: () => lastStats?.money ?? 0, enabled: deathUiEnabled(location.search) });
  scene.onKnockedOut = (cause) => { if (scene.mapId !== "guildwar-1") death.knockedOut(cause); };   // ศึกชิงเมือง: เกิดใหม่ผ่านหน้าต่างศึก (gsUi) ไม่มีปุ่มกลับเมือง
  scene.onRevived = () => death.hide();
  scene.onReviveMsg = (m) => death.onMsg(m);

  bindStatusBar(scene);
  bindFpsMeter(scene);
  await fontsReady;
  const fpsLimit = fpsLimitFor(fpsCapOn() && !liteOn() ? await measureRefresh() : 60, liteOn(), LITE_FPS);   // จอรีเฟรชสูง: วาดเว้นรอบ (ui/fpsCap.ts) · โหมดประหยัด 30 FPS
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: "game",
    backgroundColor: "#3d6b35",
    pixelArt: true,
    ...(fpsLimit ? { fps: { limit: fpsLimit } } : {}),   // โหมดประหยัดเครื่อง: จำกัด 30 FPS (ลดภาระ CPU/GPU/แบต) · จอ ≥100 Hz: ครึ่งรีเฟรช
    scale: hidpiScale(),   // ปกติ RESIZE · ?hidpi=1 (ต้นแบบ) = เฟรมบัฟเฟอร์เท่าความละเอียดจอจริง
    scene: [scene],
  });
  bindHidpiResize(game);
  initIdleFps(game);
  {   // FPS สูงสุด 30 (ตั้งค่า/หน้าต่างเตือน FPS · มีผลทันที ไม่ต้องรีเฟรช): ปิด = กลับเพดานเดิมตอนเปิดเกม
    const applyFps30 = () => setBaseFps(game, fps30On() ? Math.min(30, fpsLimit || 30) : fpsLimit ?? 0);
    if (fps30On()) applyFps30();
    window.addEventListener("gfx-pref-change", applyFps30);
  }   // มือถือ: ไม่ได้แตะจอ 30 วิ = 30 FPS (ลดความร้อน · ui/mobileHeat.ts)
  {   // ข้อผิดพลาดในเฟรมเดียวต้องไม่ทำให้ลูปเกมหยุดถาวร (Phaser เรียก callback ก่อนขอเฟรมถัดไป → exception = เกมค้างทั้งหน้า · หน้าโหลดค้าง 0% หลังออกดันเจี้ยน/บอส)
    const raf = game.loop.raf, start = raf.start.bind(raf);
    let lastLog = 0;
    raf.start = (cb: FrameRequestCallback, forceSetTimeOut?: boolean, delay?: number) => start((time: number) => {
      try { cb(time); } catch (err) {
        (game.scene as unknown as { isProcessing: boolean }).isProcessing = false;   // เฟรมที่พังค้างสถานะ "กำลังประมวลผลฉาก" ไว้ ล้างไม่งั้นสั่งเปลี่ยนฉากไม่ได้
        const now = performance.now();
        if (now - lastLog > 2000) { lastLog = now; diagPush(`frame-err ${(err as Error)?.message ?? err} | ${stackTop(err)}`); }
      }
    }, forceSetTimeOut ?? false, delay ?? 0);
  }
  viewportSync = bindViewportSync(game);   // ขนาดจริงของจอ → แคนวาส/กล้อง (เบราว์เซอร์ในแอปที่ไม่ยิง resize)
  fpsGame = game;
  if (!elementGuideBound) {   // ปุ่ม "ธาตุ" ในเมนูเพิ่มเติม → หน้ารวมอธิบายระบบธาตุ (ผูกครั้งเดียว · ธาตุอาวุธอ่านจากค่าพลังล่าสุด)
    elementGuideBound = true;
    document.addEventListener("open-element-guide", () => { void import("./ui/elementGuide").then((m) => m.openElementGuide({ weaponEl: () => lastStats?.equipInst?.weapon?.element ?? null })).catch(() => toast("โหลดหน้าธาตุไม่สำเร็จ ลองใหม่อีกครั้ง")); });
  }
  void import("./ui/screenRest").then((m) => {   // โหมดพักจอ: กดเองในตั้งค่า · ไม่แตะจอ 20 นาที · server เตือนจะตัด = เข้าเอง
    const sr = m.mountScreenRest({ game: () => game, send: (x) => liveNet.send(x), stats: () => lastStats, onWake: () => scene.syncAfterRest(), frame: (dir, ms) => scene.previewFrame(dir, ms), name: () => ch.name, autoOn: () => scene.isAutoOn(), conn: () => net.health() });
    restIdleWarn = sr.onIdleWarn; restStop = sr.stop;
    const lootPrev = scene.onLoot;
    scene.onLoot = (item) => { lootPrev?.(item); sr.loot(item); };   // ของที่ได้ระหว่างพักจอ
  }).catch(() => { /* โหลดไม่ได้ = ไม่มีพักจอ */ });
}
let restIdleWarn: (() => void) | null = null;
/** ออกจากพักจอ: ต้องต่อใหม่/วาป/หลุด (โหลดแมพต้องใช้ loop เกม · พักจอหยุด loop ไว้ = ค้างหน้าโหลด · ผู้เล่นแจ้ง 2026-10-24 "ทำเกมหลุด") */
let restStop: (() => void) | null = null;
let elementGuideBound = false;

/** วันเริ่มเบต้า (นับ "Beta day N" ตั้งแต่วันนี้ = วันที่ 1) — ตั้งต้นเป็นวันเริ่มโปรเจกต์ (commit แรก) ปรับได้ */
/** แสดงยอดทองในกระเป๋า (ตั้งค่าตอนสร้างกระเป๋า · ระบบเติมเงินส่งยอดมา) */
let goldSink: ((g: number) => void) | null = null;
let cgMoney: ((n: number) => void) | null = null, cgGold: ((g: number) => void) | null = null;   // หน้ากาชาการ์ด (เบี้ย/ทองบนหัวหน้าต่าง)
let petUiOpen: (() => void) | null = null;   // ?pets=1: เปิดหน้าสัตว์เลี้ยงใหม่ (ตั้งค่าเมื่อโหลดหน้าเสร็จ)
let lastGold = 0;   // ยอดทองล่าสุดที่ server แจ้ง (กระเป๋าสร้างทีหลังข้อความ premium ได้ จึงจำไว้ใส่ตอนสร้าง)
/** วงบอท: bindHud ตั้งค่าไว้ ฉากเรียกตอนเข้าแมพ / เปลี่ยนการแสดงวง */
let botMapHook: ((id: string) => void) | null = null;
let resumedReset: (() => void) | null = null;
let botRingHook: ((on: boolean) => void) | null = null;
let botKillHook: (() => void) | null = null;
const BETA_START = new Date("2026-11-01T00:00:00");   // เปิด OBT 2026-11-01 = OBT DAY 1 (ผู้ใช้สั่ง "แก้เป็น OBT DAY 1" · เดิม CBT นับจาก 2026-10-21)
/** แถบสถานะกลางบน: เวลา · แบต · เครือข่าย · FPS · Ping · ผู้เล่นในแมพ · วันเบต้า */
function bindStatusBar(scene: GameScene) {
  const clock = $("sb-clock"), batt = $("sb-batt"), wifi = $("sb-wifi"), fpsEl = $("sb-fps"), pingEl = $("sb-ping");
  const tickClock = () => {
    const d = new Date();
    clock.textContent = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    $("sb-beta").textContent = `OBT DAY ${Math.max(1, Math.floor((d.getTime() - BETA_START.getTime()) / 86_400_000) + 1)}`;
    $("sb-players-n").textContent = String(Math.max(1, getOnlineTotal() ?? scene.playerCount()));   // ออนไลน์ทั้งเซิร์ฟเวอร์ (ChatHub) · ยังไม่ได้รับ = นับในแมพ
  };
  tickClock();
  setInterval(tickClock, 1000);
  // แบตเตอรี่ (Battery API มีเฉพาะบางเบราว์เซอร์ ไม่มี = ซ่อน)
  type Batt = EventTarget & { level: number; charging: boolean };
  (navigator as unknown as { getBattery?: () => Promise<Batt> }).getBattery?.().then((b) => {
    const draw = () => {
      batt.hidden = false;
      batt.style.setProperty("--lv", `${Math.round(b.level * 100)}%`);
      batt.classList.toggle("low", b.level < 0.2 && !b.charging);
      batt.title = `แบตเตอรี่ ${Math.round(b.level * 100)}%${b.charging ? " (กำลังชาร์จ)" : ""}`;
    };
    draw();
    b.addEventListener("levelchange", draw);
    b.addEventListener("chargingchange", draw);
  }).catch(() => {});
  const net = () => wifi.classList.toggle("off", !navigator.onLine);
  net();
  window.addEventListener("online", net);
  window.addEventListener("offline", net);
  // FPS: นับภาพที่เกมวาดจริงทุก 1 วินาที (เกมเริ่มแล้ว = นับรอบ step ของ Phaser · ยังไม่เริ่ม = รอบ requestAnimationFrame)
  //   จำกัด FPS จอรีเฟรชสูง (ui/fpsCap.ts) วาดเว้นรอบ — นับรอบ rAF จะขึ้นเท่ารีเฟรชจอ (165) ทั้งที่วาดจริง ~83
  let frames = 0, steps = 0, stepHooked: Phaser.Game | null = null, t0 = performance.now();
  const raf = (now: number) => {
    frames++;
    if (fpsGame && stepHooked !== fpsGame) { stepHooked = fpsGame; fpsGame.events.on("poststep", () => { steps++; }); steps = 0; }
    if (now - t0 >= 1000) {
      if (stepHooked) frames = steps;
      steps = 0;
      const fps = Math.round((frames * 1000) / (now - t0));
      fpsEl.textContent = `FPS ${fps}`;
      fpsEl.className = fps < 30 ? "bad" : fps < 50 ? "slow" : "";
      if (stepHooked && fpsGame) {   // FPS ต่ำต่อเนื่อง: หน้าต่างเตือนให้ปรับภาพ (ui/lowFpsHint.ts)
        const gs = fpsGame.scene.getScenes(true)[0] as GameScene | undefined, g = fpsGame;
        lowFpsTick(fps, { fps: () => g.loop.actualFps, bossBusy: () => !!gs?.bossBusy() || !document.getElementById("settings-pop")?.hidden, others: () => gs?.othersCount() ?? 0 });
      }
      frames = 0; t0 = now;
    }
    requestAnimationFrame(raf);
  };
  requestAnimationFrame(raf);
  // Ping: เวลาไป-กลับของคำขอเล็ก ๆ ไปที่ Worker ทุก 60 วินาที (ไม่ใช่ความหน่วงของเกมเซิร์ฟเวอร์โดยตรง แต่ใกล้เคียงกับเครือข่ายถึงเซิร์ฟเวอร์)
  let rttAt = 0;   // ได้ปิงจริงของเกมแล้ว (ไปกลับผ่านเว็บซ็อกเก็ตถึงห้องเกม) = แสดงค่านี้แทน (ปิงแบบ HTTP วัดรวมเครื่องช้า/เครือข่ายอื่นจึงสูงกว่าจริง)
  Net.onRtt = (ms) => { rttAt = Date.now(); pingEl.textContent = `Ping ${ms} ms`; pingEl.className = ms > 300 ? "bad" : ms > 150 ? "slow" : ""; };
  const ping = async () => {
    if (Date.now() - rttAt < 30_000) return;   // ปิงจริงยังสดอยู่ ไม่ต้องยิง HTTP
    const s = performance.now();
    try {
      await fetch(`/api/config?_=${Date.now()}`, { cache: "no-store" });
      const ms = Math.round(performance.now() - s);
      if (ms > 10_000) return;   // แท็บถูกแช่แข็งระหว่างรอ = ไม่ใช่ความหน่วงจริง (เหมือน Net.onRtt)
      pingEl.textContent = `Ping ${ms} ms`;
      pingEl.className = ms > 300 ? "bad" : ms > 150 ? "slow" : "";
    } catch { pingEl.textContent = "Ping -- ms"; pingEl.className = "bad"; }
  };
  // เดิมยิงทุก 5 วิ = ผู้เล่น 1 คนเปิดทั้งวัน ~17,000 invocations/วัน (ตัวนับ Workers ของ Cloudflare · ผู้ใช้ถามเรื่องโควตา 2026-10-11)
  // ตอนนี้: ทุก 60 วิ และเฉพาะตอนแท็บเปิดอยู่ (ซ่อน/พับจอ = ไม่ยิง) · กลับมาดูแท็บแล้ววัดทันที · ลดลง ~12 เท่า+
  void ping();
  setInterval(() => { if (!document.hidden) void ping(); }, 60_000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) void ping(); });
}

/** ตัวนับ fps (กด F3 เปิด/ปิด): fps จริง, เวลาต่อเฟรมเฉลี่ย/สูงสุดใน 1 วินาที, เวลาที่ update() ของเกมใช้, อัตรารีเฟรชจอที่วัดได้ */
let fpsGame: Phaser.Game | null = null;
function bindFpsMeter(scene: GameScene) {
  const el = document.createElement("div");
  el.id = "fps-meter";
  el.hidden = true;
  el.style.cssText = "position:fixed;left:8px;top:8px;z-index:60;padding:4px 8px;border-radius:4px;background:rgba(0,0,0,0.6);color:#9cff9c;font:12px/1.5 monospace;pointer-events:none;white-space:pre";
  document.body.appendChild(el);
  let frames = 0, worst = 0, last = performance.now(), start = last, raf = 0;
  const tick = (now: number) => {   // นับรอบ requestAnimationFrame ของเบราว์เซอร์เอง = เพดานที่จอ/เบราว์เซอร์ให้ได้
    frames++;
    worst = Math.max(worst, now - last);
    last = now;
    if (now - start >= 1000) {
      const fps = (frames * 1000) / (now - start);
      el.textContent = `${fps.toFixed(0)} fps (เกม ${fpsGame ? fpsGame.loop.actualFps.toFixed(0) : "-"})
${(1000 / fps).toFixed(1)} ms/เฟรม · แย่สุด ${worst.toFixed(1)} ms
update ${scene.updMs.toFixed(2)} ms`;
      frames = 0; worst = 0; start = now;
    }
    raf = requestAnimationFrame(tick);
  };
  window.addEventListener("keydown", (e) => {
    if (e.key !== "F3") return;
    e.preventDefault();
    el.hidden = !el.hidden;
    cancelAnimationFrame(raf);
    if (!el.hidden) { frames = 0; worst = 0; last = start = performance.now(); raf = requestAnimationFrame(tick); }
  });
}

function bindForms() {
  const email = $<HTMLInputElement>("email");
  const password = $<HTMLInputElement>("password");
  const busy = (on: boolean) => {
    for (const id of ["btn-signin", "btn-signup", "btn-google", "btn-guest"]) $<HTMLButtonElement>(id).disabled = on;
  };

  $<HTMLFormElement>("login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    busy(true); say("login-msg", "");
    const { data, error } = await sb.auth.signInWithPassword({ email: email.value, password: password.value });
    busy(false);
    if (error) return say("login-msg", `เข้าสู่ระบบไม่สำเร็จ: ${error.message}`);
    showAccount(data.session);
  });

  $("btn-signup").onclick = async () => {
    if (!$<HTMLFormElement>("login-form").reportValidity()) return;
    busy(true); say("login-msg", "");
    const { data, error } = await sb.auth.signUp({
      email: email.value, password: password.value,
      options: { emailRedirectTo: location.origin },
    });
    busy(false);
    if (error) return say("login-msg", `สมัครไม่สำเร็จ: ${error.message}`);
    if (data.session) showAccount(data.session);
    else say("login-msg", "ส่งลิงก์ยืนยันไปที่อีเมลแล้ว กดลิงก์ในอีเมลเพื่อเข้าเกม", true);
  };

  $("btn-google").onclick = async () => {
    const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin } });
    if (error) say("login-msg", `เข้าสู่ระบบด้วย Google ไม่สำเร็จ: ${error.message}`);
  };
  if (OAUTH_RETURN_ERROR) say("login-msg", OAUTH_RETURN_ERROR);   // กลับจาก Google ด้วย error ตอนยังไม่ได้ล็อกอิน

  // Guest: ไปหน้าสร้างตัวละครก่อน บัญชีชั่วคราว (Supabase anonymous sign-in) สร้างตอนกด "เข้าเกม"
  $("btn-guest").onclick = () => {
    say("login-msg", "");
    showCreate(true);
  };
  $("btn-create-back").onclick = async () => {
    if (createSlot !== null && csApi?.view()) { createSlot = null; show("charselect"); csApi.refresh(csApi.view()!); return; }   // กลับหน้าเลือกตัวละคร
    guestFlow = false;
    show("login");
  };

  $<HTMLFormElement>("create-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const name = $<HTMLInputElement>("char-name").value.trim();
    if (!NAME_RE.test(name)) return say("create-msg", "ชื่อต้องยาว 2–16 ตัว ใช้ได้เฉพาะตัวอักษร ตัวเลข หรือ _");

    const btn = $<HTMLButtonElement>("btn-create");
    btn.disabled = true;
    say("create-msg", "");
    try {
      let { data: { session } } = await sb.auth.getSession();
      // ผู้เยี่ยมชม: สร้างบัญชีตอนยืนยัน (ถ้ามีบัญชีผู้เยี่ยมชมค้างจากรอบก่อน ใช้อันเดิม)
      if (!session && guestFlow) {
        const { data, error } = await sb.auth.signInAnonymously();
        if (error) {
          if (/anonymous sign-ins are disabled/i.test(error.message)) console.error("ยังไม่ได้เปิดโหมด Guest: เปิด Allow anonymous sign-ins ใน Supabase (Authentication → Sign In / Providers)");   // วิธีตั้งค่าไว้ดูใน console ไม่โชว์ผู้เล่น (ตรวจบั๊ก 2026-11-15)
          return say("create-msg", /anonymous sign-ins are disabled/i.test(error.message) ? "ตอนนี้เข้าแบบ Guest ไม่ได้ ลองเข้าด้วย Google หรืออีเมล" : `เข้าแบบ Guest ไม่สำเร็จ: ${error.message}`);
        }
        session = data.session;
      }
      if (!session) { show("login"); return; }
      let sess: Session = session;
      const post = async (path: string, body: unknown) => {   // ค้างหน้าสร้างนานจน token หมดอายุ (401) = ต่ออายุแล้วลองซ้ำ 1 ครั้ง (เหมือนตอนโหลดตัวละคร · ตรวจบั๊ก 2026-11-15)
        let r = await api(path, sess, { method: "POST", body: JSON.stringify(body) });
        if (r.status === 401) { const s2 = await refreshedSession(sess); if (s2) { sess = s2; r = await api(path, sess, { method: "POST", body: JSON.stringify(body) }); } }
        return r;
      };

      if (createSlot !== null && !guestFlow) {   // สร้างจากหน้าเลือกตัวละคร: ช่องที่เลือก (ตัวใหม่ที่ไม่ใช่ตัวที่เล่นอยู่ต้องสลับเข้ามาก่อนเข้าเกม)
        const slot = createSlot;
        const rc = await post("/api/characters/create", { slot, name, look: creator?.look });
        if (!rc.ok) return say("create-msg", rc.body.error ?? "สร้างตัวละครไม่สำเร็จ");
        if (!rc.body.activated) {
          const rs = await post("/api/characters/select", { slot });
          if (!rs.ok) { say("create-msg", rs.body.error ?? "สร้างแล้ว แต่สลับตัวละครไม่สำเร็จ กลับไปเลือกที่หน้าเลือกตัวละคร"); return; }
        }
        createSlot = null;
        const ch: Character = { name: rc.body.name as string, level: 1, exp: 0, look: rc.body.look as Look, map: typeof rc.body.map === "string" ? rc.body.map : NEW_CHAR_MAP };   // ตัวใหม่เกิดนครสุวรรณ (เดิมเขียน ban-pak-ao ตายตัว → หน้าโหลด/ฉากผิดแมพ · ผู้ใช้แจ้ง 2026-10-20)
        await choosePath(ch, sess);
        startGame(ch, sess);
        return;
      }
      const r = await post("/api/character", { name, look: creator?.look });
      if (!r.ok) return say("create-msg", r.body.error ?? "สร้างตัวละครไม่สำเร็จ");
      await choosePath(r.body.character, sess);   // (ก) หลังสร้างตัวละคร ก่อนเข้าแมพ
      startGame(r.body.character, sess);
    } catch (err) {   // เน็ตล้ม/หมดเวลา: เดิมเงียบ (unhandled rejection) ปุ่มกระพริบแต่ไม่มีข้อความ (ตรวจบั๊ก 2026-11-15)
      console.warn("สร้างตัวละครไม่สำเร็จ", err);
      if (!started) say("create-msg", "เชื่อมต่อไม่สำเร็จ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่อีกครั้ง");
    } finally {
      btn.disabled = false;
    }
  });
}

/** หน้าต่างบอท: รายชื่อสกิลในช่อง/นอกช่อง (ตั้งตอนได้ข้อความ skills ในฉากเกม) */
let botSkillInfo: () => { on: string[]; off: string[] } | null = () => null;
/** แถบเมนูล่าง + หน้าต่าง สถานะ / กระเป๋า / เบี้ย / บอท */
function bindHud(net: Net, openQuests: () => void, look: Look) {
  const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>("#menu button[data-panel]"));
  // หน้าต่างทั้งหมด: ของปุ่มเมนู + ร้านเบี้ย (เปิดจากแถบเงินในกระเป๋า / คีย์ G)
  const panelIds = [...buttons.map((b) => b.dataset.panel!), "gold-panel", TONE_PANEL_ID, "enhance-panel", ...(document.getElementById("skill-panel") ? ["skill-panel"] : [])];
  const panels = panelIds.map((id) => $(id));
  // คอมจอกว้าง: เปิดพร้อมกันได้ 2 บาน (จัดเรียงข้างกัน เช่น กระเป๋า+อุปกรณ์) บานที่ 3 ปิดบานที่เปิดนานสุด · มือถือ/จอแคบ: ทีละบานเหมือนเดิม · กดปุ่มเดิมซ้ำ = ปิด
  let openOrder: string[] = [];
  const relayout = () => requestAnimationFrame(() => { if (!windowDragEnabled()) arrange(openOrder.map((i) => $(i)).filter((p) => !p.hidden)); });   // ลากหน้าต่างได้ (คอม) = ไม่จัดเรียงข้างกันอัตโนมัติ (จะทับตำแหน่งที่ผู้เล่นวาง)
  const FULLSCREEN_PANELS: readonly string[] = ["quest-panel"];   // เต็มจอ + พื้นมืด: เปิดได้บานเดียว (ผู้ใช้แจ้ง 2026-10-18 กระเป๋าค้างข้างหลังสมุดเควส)
  const toggle = (id: string, open?: boolean) => {
    const dragging = windowDragEnabled();   // คอม: เปิดซ้อนได้ไม่จำกัด ลากวางที่ไหนก็ได้ (ui/windowDrag.ts)
    const multi = (dragging || (canMulti() && !(bagDesignEnabled() && (id === "bag" || openOrder.includes("bag"))))) && !FULLSCREEN_PANELS.includes(id);   // หน้าต่างเต็มจอ (สมุดเควส) เปิดแล้วปิดหน้าต่างอื่น ไม่ให้โผล่เป็นกล่องมืดข้างหลัง   // กระเป๋าดีไซน์ใหม่ใหญ่ทั้งหน้าจอ: เปิดบานเดียว (ไม่จับคู่ข้างกับบานอื่น)
    const self = $(id);
    const show = open ?? self.hidden;
    for (const p of panels) {
      if (p.id === id) p.hidden = !show;
      else if (!multi && show) p.hidden = true;
    }
    openOrder = openOrder.filter((i) => i !== id && !$(i).hidden);
    if (show) openOrder.push(id);
    while (multi && !dragging && openOrder.length > 2) { const old = openOrder.shift()!; $(old).hidden = true; }
    for (const b of buttons) b.setAttribute("aria-expanded", String(!$(b.dataset.panel!).hidden));
    relayout();
  };
  addEventListener("resize", relayout);
  enableWindowDrag(panels.map((el) => ({ el, id: el.id, ...(el.id === "bag" ? { target: () => el.querySelector<HTMLElement>(".bd-wrap") } : {}) })));
  for (const b of buttons) b.onclick = () => { if (b.dataset.panel === "quest-panel") openQuests(); toggle(b.dataset.panel!); };
  $("minimap-wrap").onclick = () => toggle("map-panel");
  for (const p of panels) {
    const close = p.querySelector<HTMLButtonElement>(".panel-close");
    if (close) close.onclick = () => toggle(p.id, false);
  }
  // กราฟิก: โทนสีฉากหลัง (ภาพปรับที่ตัวภาพ มีผลเมื่อเข้าแมพใหม่/โหลดเกมใหม่) + มุมมืดที่ขอบจอ (มีผลทันที)
  document.documentElement.style.setProperty("--vg-strength", String(VIGNETTE_STRENGTH));
  applyVignette(getVignette());
  const toneLabel = () => { $("tone-open-label").textContent = TONE_LABEL[getSavedTone()]; };
  toneLabel();
  const toneWin = createToneWindow($(TONE_PANEL_ID), { toast: (s) => toast(s, 4200), onVignette: (on) => { applyVignette(on); toneLabel(); } });
  $("tone-open").onclick = () => { toneWin.refresh(); toggle(TONE_PANEL_ID, true); };
  // ผู้เล่นทุกคน (รวมของเดิม) ได้ค่าเริ่มต้น สบายตา · แจ้งครั้งเดียว
  if (toneNoticePending()) {
    markToneNoticeSeen();
    if (getTone() === "comfort") setTimeout(() => toast("ปรับโทนสีใหม่ให้สบายตา เปลี่ยนกลับได้ที่ ตั้งค่า > กราฟิก", 6000), 1800);
  }
  // กระเป๋า: แตะนอกกรอบ = ปิด
  const bagEl = $("bag");
  document.addEventListener("pointerdown", (e) => {
    const t = e.target as HTMLElement;
    if (!bagEl.hidden && !windowDragEnabled() && !bagEl.contains(t) && !panels.some((p) => !p.hidden && p !== bagEl && p.contains(t)) && !t.closest('#menu button[data-panel], .itp-back, .itp, .chat-modal, .uw-back, .uw-dialog, #shop-ov, #mall-ov, #mall-cf, #mk-ov, #mk-md, #hud-edit-ov')) toggle("bag", false);   // แตะในหน้าต่างอื่นที่เปิดคู่กันไม่ปิดกระเป๋า   // แผ่นรายละเอียดไอเทม/หน้าต่างอื่นที่ลอยทับ ไม่นับเป็น "แตะนอกกระเป๋า"
  }, true);
  // คีย์ลัดบนคอม (รองรับแป้นไทยตำแหน่งเดียวกัน · I = ร ไม่ใช่ ไ — ไ อยู่ที่ปุ่ม W ชนกับเดิน WASD ผู้ใช้แจ้ง 2026-10-22)
  const keys: Record<string, string> = { c: "stat-panel", "แ": "stat-panel", i: "bag", "ร": "bag", b: "settings-panel", "ิ": "settings-panel", m: "map-panel", "ท": "map-panel" };
  if (document.getElementById("skill-panel")) { keys.k = "skill-panel"; keys["า"] = "skill-panel"; }   // K = สกิล (เมื่อเปิดหน้าต่างสกิล · ?skillui=0 ไม่ผูก) · แป้นไทย K = า · ไม่ชนคีย์เดิม (c i b m / 1 2 / Space · G เอาออกแล้ว ผู้ใช้สั่ง)
  // จำไว้ก่อนตัวจัด Esc ของหน้าต่างอื่นทำงาน (capture บน window วิ่งก่อนทุกตัว) ว่าตอนกดมี overlay ใหญ่เปิดอยู่ไหม · หน้าต่างพวกนั้นปิดตัวเองไปก่อนแล้วก็ยังไม่เปิดตั้งค่าซ้อน (ตรวจบั๊ก 2026-11-15)
  let overlayAtKey = false;
  window.addEventListener("keydown", () => { overlayAtKey = blockingOverlayOpen(); }, true);
  window.addEventListener("keydown", (e) => {
    const tgt = e.target as HTMLElement;
    if (isTyping(tgt)) return;   // กำลังพิมพ์ (INPUT/TEXTAREA/SELECT/contenteditable): ไม่แย่งคีย์
    // Esc: ปิดหน้าต่างที่เปิดอยู่ก่อน · ไม่มีหน้าต่างเปิด = เปิดตั้งค่า (docs/hud-status.md) · ช่องแชท/ลิ้นชักเควสจัดการ Esc ของตัวเองก่อน (capture + stopImmediatePropagation) · หน้าต่าง uiKit ปิดตัวเอง
    if (e.key === "Escape") {
      const act = escapeAction({ target: tgt, openIds: panels.filter((p) => !p.hidden).map((p) => p.id), uiKitOpen: !!document.querySelector(".uw-win.fixed"), overlayOpen: overlayAtKey || blockingOverlayOpen() });
      if (act.kind === "close") toggle(act.id, false); else if (act.kind === "settings") toggle("settings-panel", true);
      return;
    }
    if (e.altKey) return; // Alt+… จัดการแยก (ค่าพลัง/กระเป๋า/อุปกรณ์/เควส)
    if (overlayAtKey || blockingOverlayOpen()) return;   // มีร้าน/ตลาด/จดหมาย ฯลฯ เปิดอยู่: ไม่เปิดหน้าต่างไปซ่อนข้างหลัง (ตรวจบั๊ก 2026-11-15)
    const id = keys[e.key.toLowerCase()];
    if (id) toggle(id);
  });

  let money = 0;
  let inv: InvItem[] = [];

  // ร้าน (อยู่ในหน้าเบี้ย): ของที่มีราคาใน shared/items.ts
  const shop = $("shop");
  const shopItems = Object.entries(ITEMS).filter(([, d]) => d.price);
  const buyButtons: { btn: HTMLButtonElement; cost: number }[] = [];
  // ซื้อจากแผงเบี้ย: ขึ้น "สำเร็จ" เมื่อ server หักเบี้ยแล้วจริง (stats) · เดิมขึ้นทันทีแม้ server ปฏิเสธ (ไม่ได้อยู่ใกล้ร้าน/กำลังบันทึก) (ตรวจบั๊ก 2026-11-15)
  let shopPend: { done: string; money: number; timer: number } | null = null;
  const shopBuy = (item: string, name: string, n: number) => {
    if (shopPend) clearTimeout(shopPend.timer);
    net.send({ t: "buy", item, count: n });
    say("shop-msg", `กำลังซื้อ${name} ×${n}…`);
    shopPend = { done: `ซื้อ${name} ×${n} แล้ว`, money, timer: window.setTimeout(() => { if (shopPend) { shopPend = null; say("shop-msg", "ซื้อไม่สำเร็จ ลองใหม่อีกครั้ง"); } }, 4000) };
  };
  for (const [key, d] of shopItems) {
    const row = document.createElement("div");
    row.className = "shop-item";
    row.innerHTML = `<img src="/sprites/items/${d.icon}-64.png" alt=""${d.pixel ? ' style="image-rendering:pixelated"' : ""} /><div class="info">${d.name}<small>${d.heal ? `เติมเลือด ${d.heal} · ` : d.sp ? `เติม SP ${d.sp} · ` : ""}${d.price} เบี้ย</small></div>`;
    // ช่องไอเทมใหม่แทนรูปไอคอน (แสดงผลอย่างเดียว) · ?slot=classic = รูปเดิม
    if (itemSlotEnabled()) { const img = row.querySelector("img"); if (img) img.replaceWith(createItemSlot({ name: d.name, iconUrl: `/sprites/items/${d.icon}-64.png`, pixel: d.pixel, size: "small" }, "div").el); }
    for (const n of [1, 10]) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = `ซื้อ ×${n}`;
      btn.onclick = () => shopBuy(key, d.name, n);
      row.appendChild(btn);
      buyButtons.push({ btn, cost: d.price! * n });
    }
    shop.appendChild(row);
  }
  // อาหารสัตว์เลี้ยง (ผู้ใช้สั่ง): ขายในร้านเบี้ยชิ้นละ PET_FOOD_BEI_PRICE · เข้าคลังอาหารของบัญชี (ดู/ให้อาหารที่หน้าสัตว์เลี้ยง) · ไม่ใช่ไอเทมในกระเป๋า จึงไม่มีรูป ใช้อีโมจิ
  for (const f of PET_FOODS.filter(petFoodBeiBuyable)) {
    const row = document.createElement("div");
    row.className = "shop-item";
    row.innerHTML = `<div style="width:40px;height:40px;display:flex;align-items:center;justify-content:center;font-size:26px;flex:none"><img src="${petFoodIcon(f.id)}" alt="" style="width:40px;height:40px;object-fit:contain"></div><div class="info">${f.name}<small>อาหารสัตว์เลี้ยง · อิ่ม +${f.hunger} · ${petFoodBeiPrice(f).toLocaleString("en-US")} เบี้ย</small></div>`;
    for (const n of [1, 10]) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = `ซื้อ ×${n}`;
      btn.onclick = () => shopBuy(f.id, f.name, n);
      row.appendChild(btn);
      buyButtons.push({ btn, cost: petFoodBeiPrice(f) * n });
    }
    shop.appendChild(row);
  }

  // บอท: ตั้งค่าเก็บในเครื่อง ส่งให้ server ทุกครั้งที่เปลี่ยนและตอนเข้าเกม
  const chk = $<HTMLInputElement>("bot-potion"), pct = $<HTMLInputElement>("bot-pct");
  const spChk = $<HTMLInputElement>("bot-sp"), spPct = $<HTMLInputElement>("bot-sp-pct"), skChk = $<HTMLInputElement>("bot-skill");   // กินยาฟ้าอัตโนมัติ (เติม SP)
  skChk.checked = true;   // กดออโต้แล้วใช้สกิลให้ด้วย = เปิดเป็นค่าเริ่มต้น (ปิดได้ในหน้าตั้งค่า/บอท)
  try {
    const saved = JSON.parse(localStorage.getItem("bot") ?? "null");
    if (saved) { chk.checked = !!saved.on; pct.value = String(saved.pct ?? 40); spChk.checked = !!saved.spOn; spPct.value = String(saved.spPct ?? 30); skChk.checked = !saved.skillOff; }
  } catch {}
  // วงบอท: รัศมี + แสดงวง (เก็บในเครื่อง) · เลือกชนิดมอนที่จะตี (เก็บรายแมพ) — ส่งให้ server ทุกครั้งที่เปลี่ยน/เข้าแมพ
  void import("./critShake").then((m) => m.bindCritShake(document.getElementById("crit-shake") as HTMLInputElement | null)).catch(() => undefined);   // ตั้งค่า: จอสั่นตอนคริ
  void import("./keepAwake").then((m) => m.initKeepAwake(document.getElementById("keep-awake") as HTMLInputElement | null)).catch(() => undefined);   // ไม่ให้หน้าจอดับระหว่างเล่น (Screen Wake Lock · ตั้งค่าปิดได้)
  const radiusEl = $<HTMLInputElement>("bot-radius"), ringEl = $<HTMLInputElement>("bot-ring"), mobsBox = $("bot-mobs");
  let botMap = "";
  const MOBS_KEY = "bot.mobs";
  const readMobs = (): Record<string, string[]> => { try { return JSON.parse(localStorage.getItem(MOBS_KEY) ?? "{}") ?? {}; } catch { return {}; } };
  const mobsOf = (): string[] | null => { const v = readMobs()[botMap]; return Array.isArray(v) && v.length ? v : null; };
  try { const rr = JSON.parse(localStorage.getItem("bot.ring") ?? "null"); if (rr) { radiusEl.value = String(rr.r ?? 12); ringEl.checked = rr.show !== false; } } catch {}
  const buildMobList = () => {   // รายการมอนของแมพปัจจุบัน (จากเขตเกิดในผังแมพ) พร้อมเลเวล
    mobsBox.replaceChildren();
    const zones = MAPS[botMap]?.zones ?? {};
    const picked = new Set(mobsOf() ?? []);
    for (const type of Object.keys(zones)) {
      const d = MOBS[type]; if (!d) continue;
      const lb = document.createElement("label"); lb.className = "st-row";
      const sp = document.createElement("span"); sp.textContent = `${d.name}${d.level ? ` Lv.${d.level}` : ""}${d.boss ? " (บอส)" : ""}`;
      const cb = document.createElement("input"); cb.type = "checkbox"; cb.className = "st-sw"; cb.checked = picked.has(type);
      cb.onchange = () => { const all = readMobs(); const cur = new Set(all[botMap] ?? []); if (cb.checked) cur.add(type); else cur.delete(type); all[botMap] = [...cur]; try { localStorage.setItem(MOBS_KEY, JSON.stringify(all)); } catch {} sendBot(); };
      lb.append(sp, cb); mobsBox.appendChild(lb);
    }
  };
  radiusEl.oninput = () => { $("bot-radius-text").textContent = `${radiusEl.value} ช่อง`; };
  radiusEl.onchange = () => sendBot();
  ringEl.onchange = () => sendBot();
  // หน้าต่างบอท (ปุ่ม บอท ในเมนูเพิ่มเติม): โหลดตอนเปิดครั้งแรก · ใช้ช่องตั้งค่าเดิมเป็นตัวเก็บค่า
  let botWin: { open(): void; onKill(): void; refresh(): void } | null = null;
  const mobRows = () => Object.keys(MAPS[botMap]?.zones ?? {}).filter((t) => MOBS[t]).map((t) => ({ type: t, name: MOBS[t].name, level: MOBS[t].level, boss: MOBS[t].boss, on: (mobsOf() ?? []).includes(t) }));
  const setMobOn = (type: string, on: boolean) => { const all = readMobs(); const cur = new Set(all[botMap] ?? []); if (on) cur.add(type); else cur.delete(type); all[botMap] = [...cur]; try { localStorage.setItem(MOBS_KEY, JSON.stringify(all)); } catch {} buildMobList(); sendBot(); };
  const botWinReady = import("./bot/botWindow").then((m) => { botWin ??= m.mountBotWindow({ mobs: mobRows, setMob: setMobOn, changed: () => sendBot(), vip: () => vipCardUntil > Date.now(), skills: () => botSkillInfo() }); return botWin; }).catch(() => null);   // โหลดทันที: ป้ายสถานะบอทต้องขึ้นแม้ยังไม่เคยเปิดหน้าต่าง
  document.addEventListener("open-worldmap", (e) => {   // ปุ่ม "เปิดแผนที่" ในประกาศ: เปิดหน้าต่างแผนที่ + เลื่อนไปแมพใน detail.map (เช่น ป่าไผ่สิงห์หิน บนแผนที่สวรรค์)
    const to = (e as CustomEvent<{ map?: string } | null>).detail?.map;
    toggle("map-panel", true);
    if (to) window.setTimeout(() => (window as unknown as { __wmShow?: (map: string) => void }).__wmShow?.(to), 0);   // หลัง refresh ของหน้าต่าง (MutationObserver ตอนเปิด)
  });
  document.addEventListener("open-bot-settings", () => {
    void botWinReady.then((w) => { if (w) w.open(); else toggle("settings-panel", true); });   // โหลดไม่ได้ = ใช้หน้าตั้งค่าเดิม
  });
  botKillHook = () => botWin?.onKill();
  mountBotGear();   // ปุ่มตั้งค่าบอทติดปุ่ม AUTO (ผู้เล่นขอ 2026-11-02)
  document.addEventListener("open-pet-settings", () => {
    if (petUiOpen) { petUiOpen(); return; }   // ?pets=1: หน้าสัตว์เลี้ยงใหม่แทนตั้งค่าเดิม
    // (เดิม) ปุ่ม "สัตว์เลี้ยง" ในเมนูเพิ่มเติม: เปิดตั้งค่าแล้วเลื่อนไปแถวสัตว์เลี้ยง · ยังไม่มีสัตว์ = แจ้ง
    toggle("settings-panel", true);
    const row = document.getElementById("set-pet-row");
    const sec = row?.closest("details");
    if (sec) (sec as HTMLDetailsElement).open = true;
    if (!row || row.hidden) { toast("ยังไม่มีสัตว์เลี้ยง · ซื้อได้ที่ปุ่ม เติมเงิน > ร้านพิเศษ"); return; }
    setTimeout(() => row.scrollIntoView({ block: "center", behavior: "smooth" }), 50);
  });
  botMapHook = (id) => { botMap = id; buildMobList(); sendBot(); };   // เข้าแมพ: สร้างรายการมอน + ส่งค่าบอทให้ห้องใหม่
  const sendBot = () => {
    $("bot-pct-text").textContent = `${pct.value}%`;
    $("bot-sp-pct-text").textContent = `${spPct.value}%`;
    $("bot-radius-text").textContent = `${radiusEl.value} ช่อง`;
    botRingHook?.(ringEl.checked);
    try { localStorage.setItem("bot.ring", JSON.stringify({ r: Number(radiusEl.value), show: ringEl.checked })); } catch {}
    net.send({ t: "bot", potionAt: chk.checked ? Number(pct.value) : 0, spAt: spChk.checked ? Number(spPct.value) : 0, autoSkill: skChk.checked, mobs: mobsOf(), ...botToWire(botLoad(), Number(radiusEl.value)) });
    try { localStorage.setItem("bot", JSON.stringify({ on: chk.checked, pct: Number(pct.value), spOn: spChk.checked, spPct: Number(spPct.value), skillOff: !skChk.checked })); } catch {}
  };
  chk.onchange = sendBot;
  spChk.onchange = sendBot;
  skChk.onchange = sendBot;
  pct.oninput = () => { $("bot-pct-text").textContent = `${pct.value}%`; };
  spPct.oninput = () => { $("bot-sp-pct-text").textContent = `${spPct.value}%`; };
  pct.onchange = sendBot;
  spPct.onchange = sendBot;
  $("bot-pct-text").textContent = `${pct.value}%`;
  $("bot-sp-pct-text").textContent = `${spPct.value}%`;

  // หน้าตีบวก: เปิดจากปุ่มในหน้าต่างอุปกรณ์และการ์ดกระเป๋า (เรียกตัวเดียวกัน) · server ตัดสินผลทั้งหมด
  let enhWin: EnhanceWindow | null = null;
  const openEnhance = (instId?: string, page?: SmithPage, card?: string) => { enhWin?.open(instId, page, card); toggle("enhance-panel", true); };
  document.addEventListener("open-smith", (e) => { const d = (e as CustomEvent<{ page?: SmithPage; card?: string }>).detail ?? {}; smithNext = { page: d.page, card: d.card, until: Date.now() + 180_000 }; walkToNpcRef("npc_smith", "ช่างตีบวก"); });   // ต้องเดินไปหาช่างก่อน (ผู้ใช้แจ้ง 2026-11-04 "กดใส่การ์ดเปิดหน้าตีบวกเลย ปกติต้องเดินไป") · ถึงแล้วเปิดหน้าที่ขอไว้ (smithNext)   // สมุดสะสม: ปุ่มใส่/ถอดการ์ด = หน้าใส่/ถอดการ์ดของช่างตีบวก (แพ็ก blacksmith v2)   // ยันต์รีออฟในกระเป๋า = เปิดหน้ารีออฟ (ทางเดิม rerollPick + use ข้ามกติกาใหม่ · 2026-11-01)
  document.addEventListener("open-enhance", () => openEnhance());   // เควสประจำวันตีบวก: "ไปยังเป้าหมาย" = เปิดหน้าตีบวกเลย (ตีบวกที่ไหนก็ได้)
  let hudCls: PlayerStats["cls"] = undefined;   // อาชีพล่าสุด (บัตรเปลี่ยนอาชีพ)
  const bagUseItem = (item: string, _inst?: string, n?: number) => { if (ITEMS[item]?.card) { toggle("bag", false); if (item.startsWith("card_g_loy_")) { document.dispatchEvent(new CustomEvent("open-cardgacha", { detail: { card: item.replace(/_cb$/, "") } })); return; } document.dispatchEvent(new CustomEvent("open-book", item.startsWith("card_g_") ? { detail: { tab: "gc", card: item.replace(/_cb$/, "") } } : { detail: { card: item.replace(/_cb$/, "") } })); return; }   // การ์ดมอน: เปิดที่การ์ดใบนั้น (สมุดมอน/สมุดสวรรค์ตามที่การ์ดอยู่)   // การ์ดกาชา = เปิดแท็บสมุดการ์ดที่ใบนั้น   // การ์ดมอน (แท็บใช้ได้) = เปิดสมุดสะสมไปใส่การ์ด
    if (n && n > 1 && ITEMS[item]?.box) { net.send({ t: "use", item, n }); return; } if (ITEMS[item]?.classCard) void import("./ui/classCardPick").then((m) => m.pickClassCard(hudCls, (cls) => net.send({ t: "use", item, cls }))); else if (ITEMS[item]?.rerollScroll) openEnhance(undefined, "reroll"); else if (ITEMS[item]?.renameCard) void import("./ui/renameCard").then((m) => m.askNewName(towerMyName, (name) => net.send({ t: "use", item, name }))); else net.send({ t: "use", item }); };
  // กระเป๋า: ดีไซน์ใหม่ (ค่าตั้งต้น · ui/bagDesign.ts รวมอุปกรณ์ไว้หน้าเดียว) · ?bag=old = กระเป๋ารุ่นก่อน (inventory.ts / mobileBag.ts)
  const bag: import("./inventory").Inventory & { update?(s: PlayerStats): void } = bagDesignEnabled()
    ? createBagDesign(bagEl, {
      onUse: bagUseItem, onEquip: (item, inst, slot) => net.send({ t: "equip", item, ...(inst ? { inst } : {}), ...(slot ? { slot } : {}) }), onUnequip: (slot) => net.send({ t: "unequip", slot }),
      onAuto: () => net.send({ t: "auto_equip" }), onClose: () => toggle("bag", false), onMoney: () => { toggle("bag", false); walkToNpcRef("npc_potion", "แม่ค้ายา"); }, onEnhance: openEnhance, onEnhanceWin: () => { toggle("bag", false); walkToNpcRef("npc_smith", "ช่างตีบวก"); },   // แถบเบี้ย: ไปหาแม่ค้ายา (เอาร้านเบี้ยซื้อได้ทุกที่ออก · ผู้ใช้สั่ง 2026-11-02) · เดิมคอมเมนต์นี้อยู่กลางบรรทัด ทำให้ปุ่มตีบวกหาย (ผู้ใช้แจ้ง 2026-11-03)
      onDiscard: (item, count, inst) => { net.send({ t: "discard", item, count, ...(inst ? { inst } : {}) }); },
      onSell: () => { toggle("bag", false); net.send({ t: "shop_remote" }); }, onBuyPotion: () => { toggle("bag", false); walkToNpcRef("npc_potion", "แม่ค้ายา"); }, look,
      portrait: (w, h, feet, cb) => (fpsGame?.scene.getScenes(true)[0] as GameScene | undefined)?.selfPortrait?.(w, h, feet, cb) ?? false,
      spwWorn: () => spwColorOf((fpsGame?.scene.getScenes(true)[0] as GameScene | undefined)?.myCos.wing), onSpwColor: (color) => net.send({ t: "spw_color", color }),
      sw2Worn: () => sw2ColorOf((fpsGame?.scene.getScenes(true)[0] as GameScene | undefined)?.myCos.wing), onSw2Color: (color) => net.send({ t: "spw_color", color }),   // ปีกสายน้ำ (ฤดู 2)   // ปีก Siam Pass: เลือกสีในกระเป๋า   // ตัวละครพร้อมสกิน/ปีก/สัตว์ขี่ (ผู้เล่นขอ 2026-11-02)
    })
    : (mobileBagEnabled() ? createMobileBag : createInventory)(bagEl, bagUseItem, (item, inst) => net.send({ t: "equip", item, ...(inst ? { inst } : {}) }), () => toggle("bag", false),
    () => { openQuests(); toggle("quest-panel", true); }, () => { toggle("bag", false); walkToNpcRef("npc_potion", "แม่ค้ายา"); }, () => toggle("settings-panel", true), openEnhance,
    (item, count, inst) => { net.send({ t: "discard", item, count, ...(inst ? { inst } : {}) }); },   // ทิ้งของแล้วกระเป๋ายังเปิดอยู่ (ผู้ใช้สั่ง 2026-10-14 · เดิมปิดเอง)
    () => { toggle("bag", false); net.send({ t: "shop_remote" }); });   // ปิดกระเป๋าก่อน ไม่งั้นหน้าต่างร้านโดนกระเป๋าทับ   // ปุ่ม "ขายของ": เปิดร้านแม่ค้ายาจากที่ไหนก็ได้
  goldSink = (g) => { bag.setGold?.(g); cgGold?.(g); };
  goldSink(lastGold);
  const renderBag = () => {
    bag.setItems(inv);
    $("bot-potions").textContent = String(inv.filter((i) => ITEMS[i.item]?.heal).reduce((a, i) => a + i.count, 0));
    $("bot-sp-potions").textContent = String(inv.filter((i) => ITEMS[i.item]?.sp && !ITEMS[i.item]?.heal).reduce((a, i) => a + i.count, 0));
  };
  document.addEventListener("item-locks-changed", () => renderBag());   // ค่าล็อกจาก server มาถึง (หลังกระเป๋าวาดแล้ว): วาดไอคอนล็อกใหม่ (เดิมไม่มีใครฟัง · ตรวจบั๊ก 2026-11-15)

  // หน้าต่างอุปกรณ์: ใหม่ (ค่าตั้งต้น, ui/equipWindow.ts) = ช่องสวมใส่ 10 ช่อง + ตัวละครกลาง + ค่าที่ได้จากอุปกรณ์ แตะช่อง = รายละเอียด/เปลี่ยน/ถอด (ส่ง equip/unequip เดิมให้ server ตัดสิน)
  // ?equip=classic = หน้าเดิม (รายการ 2 คอลัมน์ แตะช่องที่มีของ = ถอดกลับเข้ากระเป๋า)
  const equipWin = equipWindowEnabled() ? createEquipWindow($("equip-panel"), look, { onEquip: (item, inst, slot) => net.send({ t: "equip", item, ...(inst ? { inst } : {}), ...(slot ? { slot } : {}) }), onUnequip: (slot) => net.send({ t: "unequip", slot }), onAuto: () => net.send({ t: "auto_equip" }), onEnhance: openEnhance }) : null;
  enhWin = createEnhanceWindow($("enhance-panel"), { send: (m) => net.send(m), onGiveUp: () => toast(ERROR_TEXT.NO_REPLY, 4200) });
  const slotEls = new Map<string, HTMLButtonElement>();
  if (!equipWin) for (const sl of SLOTS) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "eq-slot";
    b.onclick = () => { if (b.dataset.item) net.send({ t: "unequip", slot: sl.key }); };
    $(sl.key.startsWith("acc") || ["weapon", "shield", "garment", "shoes"].includes(sl.key) ? "eq-right" : "eq-left").appendChild(b);
    slotEls.set(sl.key, b);
  }
  const renderEquip = (s: PlayerStats) => {
    if (equipWin) { equipWin.update(s); return; }
    for (const sl of SLOTS) {
      const b = slotEls.get(sl.key)!, item = s.equip[sl.key], def = item ? ITEMS[item] : undefined;
      b.replaceChildren();
      b.dataset.item = item ?? "";
      const icon = document.createElement("span");
      icon.className = "eq-icon";
      if (itemSlotEnabled()) {
        // ช่องไอเทมใหม่ (แสดงผลอย่างเดียว ปุ่มถอดคือแถวทั้งแถว) · ?slot=classic = ช่องเดิม
        icon.className = "eq-icon-slot";
        icon.appendChild(createItemSlot({ name: def?.name ?? sl.name, ...slotIcon(def), empty: !item, size: "small" }, "div").el);
      } else if (def?.icon) { const img = document.createElement("img"); img.src = `/sprites/items/${def.icon}-64.png`; img.alt = ""; if (def.pixel) img.style.imageRendering = "pixelated"; icon.appendChild(img); }
      const txt = document.createElement("span");
      txt.className = "eq-text";
      txt.innerHTML = `<small>${sl.name}</small>`;
      const name = document.createElement("b");
      name.textContent = def?.name ?? "—";
      txt.appendChild(name);
      b.append(icon, txt);
      b.classList.toggle("empty", !item);
      const d = item ? EQUIP[item] : undefined;
      b.title = d ? `${def?.name} · ${[d.atk && `ATK +${d.atk}`, d.defPct && `DEF ${d.defPct}%`, d.mdefPct && `MDEF ${d.mdefPct}%`].filter(Boolean).join(" · ")} · กดเพื่อถอด` : sl.name;
    }
    const dv = s.derived;
    $("eq-sum").textContent = `ATK ${dv.atk} · DEF ${dv.defPct}% + ${dv.defBonus} · MDEF ${dv.mdefPct}% + ${dv.mdefBonus}`;
  };

  // หน้าต่างค่าพลัง (statpanel.ts)
  // ใหม่ (ค่าตั้งต้น): จองแต้มแล้วกดยืนยัน ส่ง stat_batch ชุดเดียว · ?stat=classic = หน้าต่างเดิม (ส่ง stat_add ทีละแต้ม) ใช้ทางเดียวต่อหนึ่งโหมด ไม่ปนกัน
  const dropInfo = (dropInfoUi = mountDropInfo((m) => net.send(m)));   // สรุปโบนัสดรอป (ปุ่มในหน้าสเตตัส · 2026-11-21 · รับคำตอบที่ scene.onDropInfo)
  const statWin = statDesignEnabled()
    ? createStatDesign($("stat-panel"), { onBatch: (id, add) => net.send({ t: "stat_batch", id, add }), onAuto: (r) => net.send({ t: "stat_auto", ...(r ?? {}) }), onReset: () => net.send({ t: "stat_reset" }), onDropInfo: () => dropInfo.open(), pathOf: () => (fpsGame?.scene.getScenes(true)[0] as GameScene | undefined)?.skillsMsg?.path ?? null, look, name: towerMyName })   // ดีไซน์ใหม่ (ค่าตั้งต้น) · ?stat=booked = หน้าต่างจองแต้มรุ่นก่อน · ?stat=classic = หน้าเดิม
    : statWindowEnabled() ? createStatWindow($("stat-panel"), { onBatch: (id, add) => net.send({ t: "stat_batch", id, add }), onAuto: () => net.send({ t: "stat_auto" }) }) : null;
  const statPanel = statWin ?? createStatPanel($("stat-panel"), (stat) => net.send({ t: "stat_add", stat, amount: 1 }));
  const presetUi = mountPresetToggle([document.getElementById("bag"), document.getElementById("equip-panel"), document.getElementById("stat-panel")], (to) => net.send({ t: "preset_switch", to }));   // server ตัดสิน/แจ้งเหตุสลับไม่ได้เอง
  // เลเวลอัพ: ป็อปอัพ ! ชวนอัพค่าพลัง กดแล้วเปิดหน้าค่าพลัง หายเองเมื่อไม่มีแต้มพอเพิ่มค่าไหนได้แล้ว
  let prevLevel = 0;
  const lvup = $<HTMLButtonElement>("lvup");
  lvup.onclick = () => toggle("stat-panel", true);
  const canSpend = (s: PlayerStats) => STATS.some((st) => s.stats[st.key] < STAT_MAX && s.points >= statCost(s.stats[st.key]));
  // Alt+A เปิด/ปิดหน้าต่างค่าพลัง แบบ Ragnarok
  window.addEventListener("keydown", (e) => {
    if (!e.altKey || isTyping(e.target as HTMLElement) || blockingOverlayOpen()) return;   // พิมพ์อยู่ (ช่องค้นหาตลาด/คลัง) หรือมี overlay ใหญ่เปิดอยู่: ไม่เปิดหน้าต่างไปซ่อนข้างหลัง (ตรวจบั๊ก 2026-11-15)
    if (e.altKey && (e.key === "a" || e.key === "A" || e.key === "ฟ")) { e.preventDefault(); toggle("stat-panel"); }
    // Alt+Q เปิด/ปิดหน้าต่างอุปกรณ์ แบบ Ragnarok
    if (e.altKey && (e.key === "q" || e.key === "Q" || e.key === "ๆ")) { e.preventDefault(); toggle("equip-panel"); }
    // Alt+U เปิด/ปิดรายการเควส
    if (e.altKey && (e.key === "u" || e.key === "U" || e.key === "ี")) { e.preventDefault(); openQuests(); toggle("quest-panel"); }
    // Alt+E เปิด/ปิดกระเป๋า แบบ Ragnarok
    if (e.altKey && (e.key === "e" || e.key === "E" || e.key === "ำ")) { e.preventDefault(); toggle("bag"); }
  });

  return {
    toggle,
    inventory: (items: InvItem[]) => { inv = items; renderBag(); equipWin?.setInv(items); enhWin?.setInv(items); },
    enhanceOpen: () => { const nx = smithNext && smithNext.until > Date.now() ? smithNext : null; smithNext = null; if (nx) openEnhance(undefined, nx.page, nx.card); else openEnhance(); },   // คุยกับช่างตีบวก (npc_smith) = เปิดหน้าตีบวก
    enhanceMsg: (m: ResultMsg | ErrorMsg | ElementResultMsg | ElementErrorMsg | ForgeMsg | MoveResultMsg | MoveErrorMsg | RerollMsg | CardMsg | UnelemMsg | PlukMsg | YanMsg) => { if (m.t === "yan_state" || m.t === "yan_result" || m.t === "yan_error") enhWin?.onYan(m); else if (m.t === "pluk_result" || m.t === "pluk_error") enhWin?.onPluk(m); else if (m.t === "card_result" || m.t === "card_error") enhWin?.onCard(m); else if (m.t === "unelem_result" || m.t === "unelem_error") enhWin?.onUnelem(m); else if (m.t === "reroll_result" || m.t === "reroll_error") enhWin?.onReroll(m); else if (m.t === "enhance_move_result" || m.t === "enhance_move_error") enhWin?.onMove(m); else if (m.t === "forge_result" || m.t === "forge_error") enhWin?.onForge(m); else if (m.t === "enhance_result" || m.t === "apply_element_result") enhWin?.onResult(m); else enhWin?.onError(m); },
    statReply: (m: { t: "stat_ok"; id: string } | { t: "stat_error"; id: string; code: StatErrorCode }) => statWin?.reply(m),
    stats: (s: PlayerStats) => {
      money = s.money;
      if (shopPend && money < shopPend.money) { clearTimeout(shopPend.timer); say("shop-msg", shopPend.done, true); shopPend = null; }
      $("gold-amount").textContent = money.toLocaleString("th-TH");
      bag.setMoney(money);
      for (const { btn, cost } of buyButtons) btn.disabled = money < cost;
      hudCls = s.cls; statPanel.update(s); bag.update?.(s); presetUi.update(s.preset);
      $("stat-badge").hidden = s.points <= 0; // จุดแดงเตือนเมื่อมีแต้มว่าง
      if (prevLevel && s.level > prevLevel && canSpend(s)) lvup.hidden = false;
      if (!canSpend(s)) lvup.hidden = true;
      prevLevel = s.level;
      renderEquip(s);
      enhWin?.update(s);
    },
    joined: sendBot, // ส่งค่าบอทให้ server ตอนเข้าแมพ (server ไม่ได้เก็บค่านี้)
  };
}

/** โหลดฟอนต์ Sarabun 600/700 (+ Pridi 600 หัวข้อประดับ) ก่อนสร้างฉาก Phaser (ข้อความ Phaser วัดขนาดตอนสร้าง) รอไม่เกิน 2 วินาที เกินแล้วเล่นต่อด้วยฟอนต์สำรอง */
const fontsReady: Promise<void> = Promise.race([
  Promise.all(["600 14px Sarabun", "700 14px Sarabun", "600 14px Pridi"].map((f) => document.fonts.load(f, "กขคงจฉชซญฎฏฐ0123456789AaBb"))).then(() => undefined, () => undefined),
  new Promise<void>((res) => setTimeout(res, 2000)),
]);

/** ระบบเสียง (?sound=1 เท่านั้น · dynamic import · ไม่ใส่ = ไม่โหลดโค้ดเสียงเลย) */
let snd: import("./audio/sound").SoundApi | null = null;
function bootSound() {
  if (!soundEnabled(location.search)) return;
  import("./audio/sound").then((m) => m.startSound()).then((api) => {
    snd = api;
    Net.tapRecv = (m) => snd?.onServer(m);
    { const prevTap = chatTap.fn; chatTap.fn = (m) => { prevTap?.(m); snd?.onChat(m); }; }   // ต่อจากตัวดักเดิม (หน้าต่างดันเจี้ยนใช้ด้วย)
    const prev = Net.tapSend; Net.tapSend = (m) => { prev?.(m); snd?.onClient(m); };
  }).catch(() => undefined);
}

/** ปุ่มซื้อยา/ตีบวกในกระเป๋า → เดิน/วาปไปหา NPC (ตั้งค่าตอนเข้าเกม) */
let walkToNpcRef: (npc: string, label: string) => void = () => undefined;
/** ปุ่มใส่/ถอดการ์ดในสมุด: เดินไปหาช่างตีบวกแล้วเปิดหน้านี้ (หมดอายุ 3 นาที · คุยกับช่างเองตามปกติ = หน้าเริ่มต้น) */
let smithNext: { page?: SmithPage; card?: string; until: number } | null = null;
async function main() {
  play = mountPlayPage($("login"));
  bootSound();
  if (pwaEnabled(location.search)) import("./ui/pwaInstall").then((m) => m.startPwaInstall(document.getElementById("login")!)).catch(() => undefined);
  bindChrome();
  import("./ui/expEvent").then((m) => m.startExpEvent()).catch(() => undefined);
  void import("./ui/vipBadge").then((m) => m.mountVipBadge({   // ป้าย VIP ใต้การ์ดตัวละคร (แพ็กผู้ใช้ 2026-10-30) · สิทธิ์ = รายการของบัตร VIP ในมอลล์ (shared/mallConfig.ts)
    perks: (MALL_PRODUCTS.find((x) => x.id === "card")?.lines ?? []).filter((l) => !l.startsWith("ใช้ได้เฉพาะ")),
    onRenew: () => document.dispatchEvent(new CustomEvent("open-mall", { detail: { cat: "card" } })),
  })).catch(() => undefined);   // ป้ายกิจกรรม EXP คูณ + นับถอยหลัง (ถ้ามี)
  const cfg = await fetch("/api/config").then((r) => r.json()).catch(() => null);
  if (!cfg?.supabaseUrl || String(cfg.supabaseUrl).includes("YOUR-PROJECT")) {
    say("loading-text", "ยังไม่ได้ตั้งค่า Supabase ใส่ SUPABASE_URL และ SUPABASE_ANON_KEY ใน wrangler.toml แล้วรัน wrangler dev ใหม่");
    return;
  }
  const handoff = takeHandoff();   // มาจากโดเมนเก่า (ย้ายโดเมน · client/src/domainMove.ts)
  sb = createClient(cfg.supabaseUrl, cfg.supabaseAnonKey);
  if (await redirectIfMoved(sb)) return;
  if (handoff) await applyHandoff(sb, handoff);
  if (cfg.maintenance && cfg.gmOnly) say("login-msg", `${cfg.maintenanceMsg || "ปิดปรับปรุงชั่วคราว"} · ตอนนี้เข้าได้เฉพาะทีมงาน`);   // เปิดให้ GM เข้าทดสอบ (MAINTENANCE_ALLOW): ล็อกอินได้ · บัญชีอื่น server ตอบ 503
  else if (cfg.maintenance) {   // server ตั้ง MAINTENANCE=1: หน้าล็อบบี้แสดงปกติ (ลิงก์ข้อตกลง/คืนเงิน/ความเป็นส่วนตัวเข้าได้) แต่เข้าสู่ระบบ/เข้าเกมไม่ได้
    play.showLogin(); show("login");
    play.setDisabled(true);
    say("login-msg", cfg.maintenanceMsg || "ปิดปรับปรุงชั่วคราว ประมาณ 10–15 นาที · กลับมาเข้าเกมใหม่อีกครั้งภายหลัง");
    return;
  }
  bindForms();

  // กลับมาจาก Google หรือจากลิงก์ยืนยันอีเมล supabase-js จะอ่าน session จาก URL ให้เอง
  // ล็อกอินอยู่ = หน้าบัญชี (กดเริ่มเกมแล้วจึงเข้าเลือกตัวละคร) · กลับมาจาก Google / ลิงก์ยืนยันอีเมล supabase-js อ่าน session จาก URL ให้เอง
  // ระหว่างสร้างตัว Guest / หน้าเลือกตัวละคร / กำลังโหลดเข้าเกม ไม่ดึงกลับมาหน้าบัญชี (token ต่ออายุแล้วยิง SIGNED_IN ซ้ำได้)
  sb.auth.onAuthStateChange((event, session) => {
    if ((event === "SIGNED_IN" || event === "USER_UPDATED") && session && !started && !guestFlow && !choosing && !entering && !play.loader.active && $("charselect").hidden && $("create").hidden) showAccount(session);
  });

  const { data } = await sb.auth.getSession();
  if (data.session) showAccount(data.session);
  else { play.showLogin(); show("login"); }
}

let play: PlayPage;
/** หน้าบัญชี (play_pack): ปุ่มเริ่มเกม / ผูก Google / ตั้งอีเมล+รหัสผ่าน / ออกจากระบบ ต่อกับระบบเดิมทั้งหมด */
function showAccount(session: Session) {
  const u = session.user, meta = (u.user_metadata ?? {}) as { full_name?: string; name?: string };
  play.showAccount({ id: u.id, anonymous: !!u.is_anonymous, email: u.email, name: meta.full_name ?? meta.name ?? null, google: (u.identities ?? []).some((i) => i.provider === "google") }, {
    start: () => {
      if (started || entering) return;
      void sb.auth.getSession().then(({ data }) => { if (data.session) afterLogin(data.session); else { play.showLogin(); show("login"); } });
    },
    linkGoogle: async () => {
      if (inAppBrowser()) { toast("Google ไม่อนุญาตในเบราว์เซอร์ในแอป (LINE/Facebook ฯลฯ) · เปิดเกมด้วย Chrome หรือ Safari แล้วผูกอีกครั้ง", 9000); return; }
      const { error } = await sb.auth.linkIdentity({ provider: "google", options: { redirectTo: location.origin } });
      if (error) say("login-msg", oauthErrorTh(error.message));
    },
    setPassword: async (email, password) => {
      const { error } = await sb.auth.updateUser({ email, password });
      if (!error) return null;
      return import("./ui/linkAccount").then((m) => m.linkErrorTh(error.message)).catch(() => error.message);
    },
    logout: async () => { clearAutoResume(); await sb.auth.signOut(); location.reload(); },
    token: async () => (await sb.auth.getSession()).data.session?.access_token ?? null,
    toast: (t) => toast(t, 3500),
  });
  if (OAUTH_RETURN_ERROR) say("login-msg", OAUTH_RETURN_ERROR);
  show("login");
}

main();

/** ป้าย VIP: เวลาหมดอายุจาก server (mall_state.cardUntil) ชดเชยนาฬิกาเครื่องที่คลาด (expEvent.getServerSkew) · 0 = ไม่เคยซื้อ (ซ่อน) */
let vipCardUntil = 0;
function syncVipBadge(until: number): void {
  vipCardUntil = until;
  void Promise.all([import("./ui/vipBadge"), import("./ui/expEvent")]).then(([v, e]) => v.setVipBadge({ expiresAt: vipCardUntil > 0 ? vipCardUntil - e.getServerSkew() : null, expBonus: CARD_EXP_PCT })).catch(() => undefined);
}
document.addEventListener("server-skew", () => { if (vipCardUntil > 0) syncVipBadge(vipCardUntil); });
