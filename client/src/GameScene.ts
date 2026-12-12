import { packedImage, releaseAtlases } from "./atlasLoader";
import { MountRig, mountKindOf, riderKeyOf } from "./mountRig";
import { KUMAN_WAVE } from "../../shared/summonConfig";   // คลื่นพลังกุมารร่างล่ำ (เบ่ง/ลำแสง)
import { SHAMAN_CAST_MS } from "../../shared/shamanCast";   // เวลาท่าสกิลหมอผี (ไม่ยิงลูกไฟตีปกติช่วงนี้)
import { startLazyVfxImages } from "./vfx/lazyImages";
import { FootstepTracker, footstepEvent } from "./audio/footstep";
import WEAPON_DATA from "../../shared/data/weapons2.json";
import { MAX_Q, QUALITY_GLOW } from "../../shared/gearRoll";
import Phaser from "phaser";
import { joyOwns } from "./controls";
import { getCurrentChannel, setChannel, setCurrentChannel } from "./channel";
import { isPkZone } from "../../shared/arenaConfig";
import { autoLeanOn, crowdCap, crumb, hideOthersFxOn, hideOthersOn, isPc, liteOn } from "./ui/liteMode";
import { setBaseFps } from "./ui/mobileHeat";
import { setBossFxForceLow } from "./bossFx/quality";
import { screenResting } from "./ui/screenRest";
/** มือถือในลานบอสโลก: วาดผู้เล่นอื่นใกล้สุดกี่คน */
const WB_MOBILE_CROWD = 15;
const WB_PC_CROWD = 40;   // คอมในลานบอสโลก: วาดผู้เล่นอื่นแค่ 40 คนที่ใกล้สุด (คนเข้า 270+ คน FPS เหลือ 3–8 · ผู้ใช้แจ้ง 2026-10-25)
import { glyphRun, reserveNumber } from "./ui/numberGlyphs";
import { WeaponSkinLayer } from "./weaponSkin/layer";
import { spawnSkinNumber } from "./weaponSkin/damageSkin";
import type { WskinCharHook } from "./classSprites/skillVfx";
import { damageKind, spawnNumber } from "./ui/damageFx";
import { PetLayer } from "./pets/petLayer";
import { PETS, petById } from "../../shared/petConfig";
import { attachElementGem, smoothGems, spawnElementDamage, useElementStyle } from "./ui/damageNumbers";
import { gemTextureFiles } from "./ui/elementVfxTheme";
import { ElementFx, type FxView } from "./ui/elementFx";
import { PORTAL_COLOR, createPortal, preloadPortalParts, type Portal, type PortalTheme } from "./ui/portalFx";
import type { Net } from "./net";
import type { NetDebug } from "./netDebug";
import { WorldLabels, partyNames, type WorldLabel } from "./ui/worldLabels";
import { crisp } from "./ui/textCrisp";
import { clampZoom, minZoomFor } from "./zoomLimit";
import { COMPACT_ZOOM_OUT, compactHudActive, compactHudPhone } from "./ui/compactHudFlag";
import { exitEntryCell } from "../../shared/exitWalk";
import { DPR_K } from "./hidpi";
import { MOVE_TUNE, reconcile } from "./moveSmooth";
import type { EntityState, PlayerStats, ServerMsg } from "../../shared/protocol";
import type { Cell } from "../../shared/pathfind";
import { TILE, AUTO_RADIUS, cheb } from "../../shared/constants";
import { cursorCss, gameCursorsOn, type CursorKind } from "./ui/gameCursors";
import { ACTIVE_BEHAVIOR, lineCells, skillById } from "../../shared/skillEffects";
import { LINE_LENGTH, SKILL_BURST, SKILL_LUNGE, skillMoveLockMs } from "../../shared/effectConfig";
import PROP_HIRES_LIST from "../../shared/data/propHires.json";
import { FLAT_PROPS, MIST_PROPS, TERRAIN_NAMES, PROP_SETS, ARCH_BRIDGES, hiresFileOf, isSolidProp, PROP_SET_OF, getMap, MAPS, type GameMap, type MapExit } from "../../shared/map";
import { mapGraph, nextHop } from "../../shared/worldmap";
import { TOWER_ID } from "../../shared/tower";
import { ANODAT_DUNGEON_ID, CHALAWAN_DUNGEON_ID, PUROI_DUNGEON_ID, isDungeonMap } from "../../shared/dungeon";
import { isWbMap } from "../../shared/worldBoss";
import { GS_OBJ, GS_SLOW_CELLS, GS_SLOW_PCT, isGsMap, type GsRoomState } from "../../shared/guildSiege";   // ศึกชิงเมือง: แมพ guildwar-1 (โมดูลภาพ siege/siegeWorld.ts โหลดเฉพาะแมพนี้)
import type { GsStructKind, SiegeWorld } from "./siege/siegeWorld";
import { forestTrees, FOREST_KINDS } from "./forest";
import { renderGround, TILE_URLS } from "./mapRender";
import { playBossSkillFx } from "./bossSkillFx";
import { GUARDIAN_TYPE, ensureGuardianFx, guardianRage, playGuardianFx } from "./bossSkillFxImg";
import { FLAME_BOSS_TYPE, ensureFlameFx, flameRage, flameStep, playFlameFx } from "./bossSkillFxFlame";
import { STORM_BOSS_TYPE, ensureStormFx, playStormFx, stormRage, stormWeather } from "./bossSkillFxStorm";
import { RAHU_BOSS_TYPE, ensureRahuFx, playRahuFx, rahuRage } from "./bossSkillFxRahu";
import { WIND_BOSS_TYPE, ensureWindFx, playWindFx, windDir, windRage, windWeather } from "./bossSkillFxWind";
import { FROST_BOSS_TYPE, ensureFrostFx, frostRage, frostWeather, playFrostFx } from "./bossSkillFxFrost";
import { NAGA_BOSS_TYPE, ensureNagaFx, nagaRage, nagaWeather, playNagaFx } from "./bossSkillFxNaga";
import { showBossHp } from "./bossFx/hpBar";
import { critShakeOn } from "./critShake";
import { bossCfgFor, wbBossCfg } from "../../shared/bossSkills";
/** บอสโลก: ป้ายเฟสบนหลอดเลือดใหญ่ (ตามเกณฑ์ phasePct เดียวกับ server) · ไม่ใช่บอสโลก = null */
const wbPhaseLabel = (mob: string | null | undefined, hp: number, maxHp: number): string | null => { const c = wbBossCfg(mob); if (!c?.phasePct) return null; const pct = (hp / Math.max(1, maxHp)) * 100, ph = c.phasePct.filter((t) => pct <= t).length; return ["ร่างที่ 1", "ร่างที่ 2", "ร่างที่ 3", "บ้าคลั่ง!"][ph]; };
import { bossFxOf, ensureChalawanFx, ensureMakaraFx, ensurePuroiFx, ensureWbFx, onBossCancel, onBossCut, onBossElement, onBossForm, onBossHit, onBossShield, playBossSkill, resetBossFx, type BossActor, type BossFxCtx } from "./bossFx";
import { BOSS_VIS, bossForm, isBossVis } from "./bossFx/bossForms";
import { puroiPretaDeath } from "./bossFx/puroiSkills";
import { chalawanCrocDeath } from "./bossFx/chalawanSkills";
import { getTone, toneUrl, type ToneId } from "./tone";
import { DEFAULT_LOOK, GENDERS, lookKey, type Look } from "../../shared/appearance";
import { recolorPixels, recolorSprite } from "./recolor";
import { MOBS, minionTypesOf } from "../../shared/game";
import { ITEMS } from "../../shared/items";
import type { GroundItem, InvItem } from "../../shared/protocol";
import type { StatErrorCode } from "../../shared/statBatch";
import { NPCS, QUESTS, emptyLog, isComplete, npcMark, talkTo, type QuestDef, type QuestLog } from "../../shared/quests";
import { SKILLS } from "../../shared/skills";
import { HURT_ANIMS, HURT_FRAME_MS, MIRROR, PICKUP_ANIMS, PUNCH_ANIMS, SKILL_ANIMS, skillAnimFrameUrl, WALK_ANIMS, WALK_PAD, animSource, pickupDirs, pickupFrameUrl, hurtFrameUrl, punchDirs, punchFrameMs, punchFrameUrl, walkDirs, walkFrameUrl } from "./sprites";
import { PICKUP_FRAME_MS } from "../../shared/constants";
import { DASH_ANIM, DASH_CELL, DASH_COLOR, DASH_COLOR_NONE, DASH_COLS, DASH_FEET, DASH_ROWS, dashLeadMs, dashMoveMs, dashRowOf, dashTotalMs, type DashRow } from "../../shared/dash";
import { DashVfx } from "./dashVfx";
import type { ClassActor } from "./classSprites/actor";   // type เท่านั้น (ไม่ลากโค้ดสไปรต์รายอาชีพเข้า main chunk · ตัวจริงโหลดด้วย dynamic import หลัง ?class=1)
import type { ClassHost } from "./classSprites/host";
import type { BuffVfx, BuffView } from "./classSprites/buffVfx";
import { isPathSkill, playPathFx } from "./pathFx";
import { isArchFx, playArchFx } from "./mageArchVfx";
import { FX_SKILLS, fxCastMs } from "../../shared/pathFxConfig";
import type { RangedFx } from "./ranged/rangedFx";   // type เท่านั้น: โค้ดกระสุนโหลดด้วย dynamic import หลัง ?ranged=1 (main chunk ไม่มี)
import { isMagicClass, type ClassId } from "../../shared/classConfig";
import type { ClassKey } from "./classSprites/types";
import { hasDemonWings, hasPurpleAura } from "../../shared/costumeConfig";
import { CostumeAura } from "./costumeAura";
import { GachaWings, ensureGachaWing, isGachaWingKind } from "./gachaWings";
import { V2Wings, ensureV2Wing, isV2WingKind } from "./v2Wings";
import { RebirthMapAura } from "./rebirth/mapAura";   // ออร่าดอกบัวจุติที่เท้า
import { SpWings, ensureSpWing } from "./spassWings";
import { Sw2Wings, ensureSw2Wing, SW2_CROWD } from "./spassWings2";
import { SPW_ITEM, isSpwColor, isSpwKind, spwColorOf, spwIcon, type SpwColor, SW2_ITEM, isSw2Color, isSw2Kind, sw2ColorOf, sw2Icon } from "../../shared/spassWing";
import { HwWings, ensureHwWing, isHwWingKind } from "./hwWings";
import type { WeaponSkinKind } from "../../shared/mallConfig";
import { CostumeWings, ensureWingSheet } from "./costumeWings";
import { BlueAura } from "./blueAura";
import { dyeCanvas, type DyeOutfit } from "./dye";
import { getReduceMotion, shakeScale } from "./ui/devicePrefs";
import { clampFrameDt, frameStalled, skipVisuals, visfixEnabled } from "./ui/visfixFlag";
import type { CardMsg, ElementErrorMsg, ElementResultMsg, ErrorMsg, ForgeMsg, MoveErrorMsg, MoveResultMsg, PlukMsg, RerollMsg, ResultMsg, UnelemMsg, YanMsg } from "./ui/enhanceModel";
import { WALK_FRAME_MS, flipCanvas, makeWalkFrames, walkShift, type Foot } from "./walkgen";
import { applyServerLocks, bindLockSender } from "./itemLock";
import { DAY_NIGHT_ENABLED, initDayNight, type DayNight } from "./dayNight";
import { createAmbient, hasAmbient, type AmbientFx } from "./ambient";   // แมพมีชีวิต (เงาเมฆ ประกาย แสงโคม ฯลฯ)
import type { AmbProp } from "./ambient/types";
import { ambCfgOf } from "./ambient/config";
import { drawCastShadow, castShadowSkip } from "./ambient/castShadow";
import { mapFx } from "./ui/mapFxPref";

/** ท่าแดชที่กำลังเล่น: เวลาเดินตามเฟรมใน shared/dash.ts */
interface DashRun { row: DashRow; t: number; started: boolean; stopped: boolean; from: { x: number; y: number }; to: { x: number; y: number }; vx: number; vy: number; img: Phaser.GameObjects.Image; vfx: DashVfx; cls?: { row: number; frames: number; cols: number; flip: boolean } }

interface FadeProp { img: Phaser.GameObjects.Image; depth: number; l: number; t: number; r: number; b: number; target: number; fast?: boolean }   // fast = ของ fadeBehind (จางเร็ว ~0.15 วิ)

interface View {
  id: string;
  kind: EntityState["kind"];
  c: Phaser.GameObjects.Container;
  body: Phaser.GameObjects.Sprite;
  hpBar: Phaser.GameObjects.Graphics | null;
  inner: Phaser.GameObjects.Container; // ตัว + เงา (ยกขึ้นตอนอยู่บนสะพานโค้ง)
  outfit: Phaser.GameObjects.Image | null; // เสื้อ: ภาพทับขนาดเท่าตัวละคร ทิศละไฟล์ (ทดสอบ)
  pants: Phaser.GameObjects.Image | null;  // กางเกง: ภาพทับแบบเดียวกับเสื้อ อยู่ใต้เสื้อ (ทดสอบ)
  skin: Phaser.GameObjects.Image | null;   // พิกเซลสีผิวของเฟรมตัวที่เล่นอยู่ วาดทับเสื้อ (มีเฉพาะตอนใส่เสื้อ)
  weapon: Phaser.GameObjects.Image | null; // อาวุธในมือ (ทดสอบ) แบบหมุนรอบ grip
  wover: Phaser.GameObjects.Image | null;  // อาวุธภาพทับ 8 ทิศ (มีเฉพาะอาวุธที่มีภาพครบ) ท่ายืน/เดิน ใช้แทน weapon
  swing: { a: number; on: boolean };       // มุมเหวี่ยงอาวุธตอนตี (องศา ก่อนกลับด้าน) · on = กำลังเหวี่ยง
  lift: number;                         // ยกขึ้นกี่ px (สะพานโค้ง) — ข้อความ/เอฟเฟกต์เหนือตัวต้องยกตาม
  oc: Phaser.GameObjects.Container; // ชื่อ + แถบ HP ลอยอยู่ชั้นบนสุด ไม่โดนต้นไม้/หลังคาบัง (ตามตำแหน่ง c ทุกเฟรม)
  hp: number;
  maxHp: number;
  path: Cell[];
  moveMs: number;
  /** ชนิดมอน (MOBS id) — ผู้เล่น/NPC = ไม่มี */
  mobType?: string;
  /** ผีที่หมอผีเรียก: id ผู้เล่นเจ้าของ (วาดด้วยภาพมอน แต่ไม่ใช่มอน: กดเป็นเป้าไม่ได้ ไม่นับในรายการมอน) */
  ally?: string;
  culled?: boolean;   // มอนนอกจอ: ซ่อนไว้ ไม่จัดท่า/ตำแหน่งชิ้นส่วน (ตรวจ FPS ตก 2026-11-25 · แมพสวรรค์มอน ~129 ตัว)
  /** ป้ายชื่อ (DOM overlay: ui/worldLabels.ts) */
  lbl: WorldLabel | null;
  /** ผีที่เรียก: เวลาหาย (performance.now) + ป้ายวินาทีต่อท้ายชื่อ */
  endAt?: number; tEl?: HTMLSpanElement; tSec?: number;
  /** ผู้เล่น: มีบัตร VIP (เทรดต้อง VIP ทั้งคู่) */
  vip?: boolean;
  /** จุดเล็งชั่วคราว (px) ไล่เข้าเส้นทางใหม่อย่างนุ่ม (moveSmooth.ts) เดินถึงแล้วค่อยเข้าก้าวถัดไปของ path */
  wp?: { x: number; y: number } | null;
  behind?: number;   // px ที่ตามหลัง server (เน็ตช้า) → เดินเร็วขึ้นจนทัน (moveSmooth CATCHUP_MUL)
  pendAct?: { run: () => void; until: number } | null;   // ท่าตีที่มาถึงตอนยังเดินอยู่: รอหยุดเดินก่อนค่อยเล่น (ไม่ไถในท่าตี)
  sprite: string | null; // มี = ภาพ 8 ทิศ (ผู้เล่น หรือมอนที่มีภาพ)
  look: Look | null;     // ผู้เล่น: เพศใช้เลือกทิศที่มีท่ายืน
  dead: boolean;         // ผู้เล่นสลบ (นิ่ง ไม่ขยับ)
  breathing: boolean; // ผู้เล่นยืนนิ่ง: สลับภาพนิ่ง/ภาพหายใจเข้า (update)
  breath0: number;    // จุดเริ่มจังหวะหายใจ (สุ่ม ทุกคนไม่พร้อมกัน)
  sheet: string | null;  // มี = มอนจาก sheet (ทิศเดียว มีท่า walk/attack/death)
  bob: Phaser.Tweens.Tween | null; // ท่ายืนของมอนจาก sheet (ขยับขึ้นลงด้วยโค้ด)
  name: string;          // ชื่อ (ใช้ชี้ฟองแชทเหนือหัวตามชื่อผู้เล่น)
  topY: number;          // ขอบบนของตัว (ใช้วางแถบ HP / ตัวเลขดาเมจ)
  dir: Dir;              // ทิศที่หันอยู่
  pose: string;          // texture/animation ที่แสดงอยู่ (กันตั้งซ้ำทุกเฟรม)
  acting: boolean;       // ผู้เล่นกำลังเล่นท่าครั้งเดียว (ต่อย/ก้มเก็บของ) ห้ามท่ายืน/หายใจทับ จนกว่าจะจบหรือสั่งเดินใหม่
  actDir: string;        // ทิศของท่าที่เล่นอยู่ (ต่อยหัน south/north ยืมทิศทแยง จบท่ากลับไปใช้ dir เดิม)
  dash: DashRun | null;  // กำลังเล่นท่าแดช (ตัวเดิมถูกซ่อนแทนด้วยภาพแดช)
  cls: ClassActor | null;  // ผู้เล่นชายที่มีอาชีพ (?class=1): ใช้สไปรต์รายอาชีพแทน look เดิมทั้งตัว (ท่ายืน/เดิน/คอมโบ/สกิล/โดนตี/ก้มเก็บ) · null = ระบบสไปรต์เดิม 100%
  clsWant: string | null;
  mount?: MountRig | null;   // ขี่สัตว์ขี่อยู่ (mountRig.ts): ควาย+ผู้ขี่แทนตัวละคร
  mountHid?: Set<Phaser.GameObjects.GameObject>;   // ชิ้นใน inner ที่ซ่อนไว้ตอนขี่ (คืนตอนลง)
  mountTop?: number;         // topY เดิมก่อนขี่
  mountRaise?: number;       // อาชีพ/เพศที่ไม่มีชีตท่านั่ง: ยกตัวละครจริงขึ้นไปยืนบนหลังควายกี่ px (inner ขึ้น · ควาย/เงาลงเท่ากัน)
  mountShadow?: Map<Phaser.GameObjects.GameObject, number>;   // y เดิมของเงาตอนยก
  mountBody?: { x: number; y: number; alpha: number };   // ตำแหน่ง/ความทึบเดิมของตัวละคร (ตอนขี่ย้ายไปจุดนั่ง โปร่งใส ให้ปีก/ออร่ายึดตาม)
  clsBase?: ClassId | null;  // อาชีพฐานที่ server บอก (ใช้สร้างแผ่นใหม่ตอนใส่/ถอดสกินชุด)
  costume?: string | null;   // สกินชุดที่ใส่อยู่ (ชุดครุฑ = ดาบคู่ชายใช้แผ่น twinblade_garuda)  // อาชีพที่ server บอก (แผ่นภาพอาจยังโหลดไม่เสร็จ)
  clsVar?: string;          // รหัสสีผม/ตาของแผ่นอาชีพที่แสดงอยู่/รออยู่ ("" = ต้นฉบับ)
  clsCapped?: boolean;      // สีอิสระเกินเพดานแผ่นต่อเครื่อง: แสดงสีต้นฉบับชั่วคราว (ว่างเมื่อไหร่เปลี่ยนเป็นสีจริง · customVarSweep)
  wingKind?: string | null;   // crystal/angel/phoenix (ร้านทอง) หรือปีกกาชา (gachaWings.ts)   // ปีกคอสตูมจากร้านทองที่สวมอยู่
  wskinKind?: WeaponSkinKind | null;   // สกินอาวุธจากร้านทองที่ใส่อยู่ (เลขดาเมจที่คนนี้ตีใช้ชุดเดียวกัน)
  wsk?: WeaponSkinLayer | null;          // เอฟเฟกต์ที่อาวุธ (weaponSkin/layer.ts)
  rba?: RebirthMapAura | null;   // ออร่าดอกบัวจุติ (rebirth/mapAura.ts) · rb = จุติแล้วกี่ครั้ง
  rb?: number;
  gtag?: string;   // คำย่อกิลด์ (ศึกชิงเมือง: แตะภาพประตู/ศิลาไม่เล็งคนกิลด์เดียวกัน)
  gsKind?: GsStructKind;   // ศึกชิงเมือง: มอนสิ่งก่อสร้าง (ประตูนอก/ใน/ศิลา) ไม่วาดตัว/เงา/ชื่อ ภาพและพื้นที่กดอยู่ที่ siege/siegeWorld.ts
  aura: CostumeAura | BlueAura | null;   // ออร่าม่วงค้างติดตัว (คอสตูม)
  wings: CostumeWings | GachaWings | HwWings | V2Wings | SpWings | Sw2Wings | null;
  red: { t0: number; fx: [Phaser.GameObjects.Image | Phaser.GameObjects.Sprite, Phaser.FX.ColorMatrix | null][] } | null; // อมแดงตอนโดนตี (update)
  bossForm?: number;  // บอสถ้ำกระจก: ร่างที่แสดงอยู่ 0–2 (สไปรต์ตาม client/src/bossFx/bossForms.ts)
  bossAtk?: string;   // บอสเสือ: ท่าใน sheet ที่สกิลปัจจุบันใช้เป็นท่าตี (tigerSkills.ts) · จบท่า = ล้าง
}

/** sheet.json ที่ได้จาก tools/slice_sheet.py */
interface SheetMeta {
  frameWidth: number;
  frameHeight: number;
  anchor: { x: number; y: number }; // จุดกึ่งกลางเท้า
  scale?: number;                    // NPC ตัวใหญ่ (เช่น ยักษ์เฝ้าดันเจี้ยน = 2 · จำนวนเต็มเท่านั้น พิกเซลไม่แตก)
  animations: Record<string, { frames: string[]; frameMs: number; loop: boolean; hitFrame?: number; frameWidth?: number; frameHeight?: number; anchor?: { x: number; y: number } }>; // ท่าที่เฟรมใหญ่กว่าชุดหลัก (เช่น สกิลบอสมีเอฟเฟกต์ล้นกรอบ) ใส่ frameWidth/frameHeight/anchor ของท่านั้นเอง // hitFrame = เฟรมที่ท่า attack โดนเป้า
}

/** ชุดภาพมอนทั้งหมดที่ต้องโหลด: ชุดหลัก (part = "") และชุดท่าเพิ่มในโฟลเดอร์ย่อย */
function sheetList(only: ReadonlySet<string>): { name: string; part: string }[] {
  const out = new Map<string, { name: string; part: string }>();
  for (const [id, d] of Object.entries(MOBS)) {
    if (!d.sheet || !only.has(id)) continue;   // โหลดเฉพาะมอนที่เกิดในแมพนี้ (มอนทั้งเกมมี 70+ ตัว ไม่โหลดทั้งหมดทุกแมพ)
    for (const part of ["", ...(d.sheetParts ?? [])]) out.set(`${d.sheet}/${part}`, { name: d.sheet, part });
  }
  return [...out.values()];
}

const center = (n: number) => n * TILE + TILE / 2;
/** ตอนขี่: เท้าของตัวละคร (โปร่งใส ใช้ยึดปีก) อยู่ต่ำกว่าสะโพกผู้ขี่เท่านี้ ให้ปีกอยู่ระดับหลัง */
const MOUNT_BODY_FROM_HIP = 12;
/** รัศมีภาพวงแสงของประกายตี (ภาพเดียวย่อ/ขยายตามคริ) */
const HITFX_FLASH_R = 11;
/** ของบนพื้น (ไม่ใช่คุณภาพสูง) ที่มีเส้นเรือง shader พร้อมกันได้ไม่เกินนี้ */
const GROUND_GLOW_MAX = 12;
const PROP_HIRES = new Set(PROP_HIRES_LIST as string[]);   // ภาพ prop ความละเอียดสูงที่มีจริง (tools/gen_prop_hires_list.py)

// 8 ทิศ เรียงตามมุม atan2 (แกน y ของจอชี้ลง = ทิศใต้)
const DIRS = ["east", "south-east", "south", "south-west", "west", "north-west", "north", "north-east"] as const;
type Dir = (typeof DIRS)[number];

const DIR_VEC: Record<string, [number, number]> = {
  east: [1, 0], "south-east": [1, 1], south: [0, 1], "south-west": [-1, 1],
  west: [-1, 0], "north-west": [-1, -1], north: [0, -1], "north-east": [1, -1],
};
// ก้าวของแต่ละทิศ ตามลำดับ DIRS
const STEPS = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]] as const;
/** ?move=old = เดินแบบเดิม (ไม่ฉายลงเส้นทาง ไม่ล็อก dt) เทียบก่อน-หลัง · ค่าเกณฑ์วาร์ป/ไล่เข้าเส้นอยู่ที่ MOVE_TUNE (moveSmooth.ts) */
/** ?prefx=1 = เอฟเฟกต์ตัวผู้เล่น (อมแดงตอนโดนตี / ออร่าทองตอนเลเวลอัป) ใช้ preFX (ColorMatrix/Glow) แบบเดิมเพื่อเทียบ · ปกติไม่ใช้ preFX เลย (สงสัยว่า GPU มือถือบางรุ่นวาดตัวเป็นสีเขียวค้าง) ใช้ tint + ชั้นแสง additive แทน */
const PREFX = new URLSearchParams(location.search).get("prefx") === "1";
const MOVE_OLD = new URLSearchParams(location.search).get("move") === "old";
const DT_CLAMP_MS = MOVE_OLD ? Infinity : 50;
/** ?visfix=0 = ปิดการซิงก์ตอนกลับจากหน้าซ่อน (พฤติกรรมเดิม) */
const VISFIX = visfixEnabled(location.search);
/** ขั้นซูมของลูกกลิ้งเมาส์ (จำนวนเต็ม) */
const ZOOM_MAX = 3;   // ใกล้สุด (ไกลสุดคิดจากขนาดแมพ/จอ: minZoom() — ไม่ให้เห็นนอกขอบแมพ)
const ZOOM_PER_NOTCH = 0.25;        // ลูกกลิ้ง 1 คลิกมาตรฐาน (deltaY 100) = 0.25 เท่า · ทัชแพดที่ส่งค่าเล็กจะเลื่อนตามสัดส่วน
const ZOOM_SMOOTH_S = 0.22;   // เวลาไหลของซูม (วินาที) เพิ่ม = นุ่มและช้าลง
const JOY_AHEAD = 6;     // จอยสติ๊ก: สั่งเดินไปช่องข้างหน้ากี่ช่อง
const JOY_RESEND_MS = 150;
const JOY_HYST = 0.14;   // ~8° เผื่อนิ้วสั่นที่เส้นแบ่งทิศ (จอยสติ๊ก)
/** จอยสติ๊ก: ตัวเราเริ่มเดิน/เลี้ยวทันทีตามทิศที่ลาก (ภาพเท่านั้น) ไม่รอเส้นทางจาก server · server ยังตัดสินตำแหน่ง (เส้นทางที่ส่งกลับมาปรับภาพด้วย reconcile) · ?joypredict=0 = ปิด */
const JOY_PREDICT = (() => { try { return new URLSearchParams(location.search).get("joypredict") !== "0"; } catch { return true; } })();
const LOOT_BTN_TILES = 2.5;   // ปุ่มโจมตีกลายเป็นปุ่มเก็บเมื่อของของเราอยู่ใกล้กว่านี้ (ช่อง)
const NPC_TALK_BTN_TILES = 3;   // มือถือ: ปุ่มโจมตีกลายเป็นปุ่มคุยเมื่อ NPC อยู่ใกล้กว่านี้ (ช่อง)
const PUNCH_WINDUP_MS = 80;
/** อุปกรณ์ชุดใหม่ (ภาพ 48 px · eqIcon) บนพื้น: แสดงที่ 22 px (ย่อ 2:1 ใกล้เคียง) โหลดภาพตอนมีของหล่นครั้งแรก ไม่โหลดทั้งชุดตอนเปิดเกม */
const EQ_GROUND_PX = 22;
const GROUND_PIXEL_SCALE = 0.75; // ของบนพื้นที่เป็นภาพพิกเซล 32×32 (ยา) แสดงที่ 24 px
// ท่ายืนผู้เล่น (โค้ดล้วน): สลับภาพนิ่ง ↔ หายใจเข้า ทุก 660 ms
// หายใจเข้า = แถว y 0–32 เลื่อนขึ้น 1 px (แถว y ใช้ค่าจากแถว y+1) แถว 33 คงเดิม แถว 34 ลงไป (ขา) ไม่ขยับ
const BREATH_MS = 660, BREATH_ROW = 33;
/** ประกายตีเป้าเดียวกันไม่ถี่กว่านี้ (ผู้ใช้สั่ง 2026-10-23 ลดแลค · เลขดาเมจกลับมาขึ้นทีละฮิตตามเดิม) */
const HITFX_GAP_MS = 120;
/** เฟรมหายใจเข้า (ตัวละครและเสื้อ): แถว 0..32 ← แถว 1..33 ของภาพนิ่ง ที่เหลือคงเดิม */
function inhaleCanvas(still: HTMLImageElement | HTMLCanvasElement): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = still.width; cv.height = still.height;
  const ctx = cv.getContext("2d")!;
  ctx.drawImage(still, 0, 0);
  ctx.clearRect(0, 0, still.width, BREATH_ROW);
  ctx.drawImage(still, 0, 1, still.width, BREATH_ROW, 0, 0, still.width, BREATH_ROW);
  return cv;
}
// [เลื่อนตัวช่วงบน, เลื่อนทั้งตัว] px ไปทางทิศถอย (ตรงข้ามกับทิศที่หัน) · ตัวช่วงบน = แถว y 0–32 (BREATH_ROW) ส่วนที่ล้นทิ้ง
const HURT_CODE_DIRS = ["north", "north-east", "north-west"];
const HURT_STEPS: [number, number][] = [[0, 0], [1, 1], [1, 2], [1, 2], [1, 1], [0, 1], [0, 0]];
const HURT_RED = [0, 0.45, 0.3, 0.15];
/** ชื่อ texture ต่อท้ายของเฟรมท่าโดนตีด้วยโค้ด (ไม่เลื่อนเลย = ภาพยืนนิ่ง) */
const hurtSuffix = (s: number, w: number) => (s || w ? `_hurt${s}${w}` : "");
/** เฟรมท่าโดนตี (ตัวละคร/เสื้อภาพทับ): แถว 0..32 เลื่อน s px แล้วเลื่อนทั้งภาพอีก w px ไปทาง (bx, by) ส่วนที่ล้นทิ้ง */
function hurtCanvas(still: HTMLImageElement | HTMLCanvasElement, s: number, w: number, bx: number, by: number): HTMLCanvasElement {
  const W = still.width, H = still.height;
  const up = document.createElement("canvas");
  up.width = W; up.height = H;
  const ctx = up.getContext("2d")!;
  ctx.drawImage(still, 0, 0);
  ctx.clearRect(0, 0, W, BREATH_ROW);
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, W, BREATH_ROW); ctx.clip();
  ctx.drawImage(still, s * bx, s * by);
  ctx.restore();
  const cv = document.createElement("canvas");
  cv.width = W; cv.height = H;
  cv.getContext("2d")!.drawImage(up, w * bx, w * by);
  return cv;
}
/** ชั้นสีผิว: เก็บเฉพาะพิกเซลสีผิวของเฟรมตัว (R>180, 100<G<190, 70<B<170, R-B>40) ที่เหลือโปร่งใส
 *  วาดทับเสื้อ → แขนที่แกว่งผ่านหน้าลำตัวอยู่หน้าเสื้อเสมอ หน้าไม่โดนทับ (สร้างครั้งเดียวต่อเฟรมตอนโหลด) */
function skinCanvas(src: HTMLImageElement | HTMLCanvasElement): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = src.width; cv.height = src.height;
  const ctx = cv.getContext("2d", { willReadFrequently: true })!;
  // ภาพที่ recolorSprite ทำไว้ → ใช้พิกเซลที่จำไว้ (สำเนา) ไม่ต้อง drawImage + getImageData ซ้ำ (การอ่านพิกเซลกลับช้าที่สุดตอนตัวละครหน้าใหม่เข้าจอ)
  const known = recolorPixels(src);
  let img: ImageData;
  if (known && known.length === cv.width * cv.height * 4) img = new ImageData(new Uint8ClampedArray(known), cv.width, cv.height);
  else { ctx.drawImage(src, 0, 0); img = ctx.getImageData(0, 0, cv.width, cv.height); }
  const p = img.data;
  for (let i = 0; i < p.length; i += 4) {
    const r = p[i], g = p[i + 1], b = p[i + 2];
    if (!(r > 180 && g > 100 && g < 190 && b > 70 && b < 170 && r - b > 40)) p[i + 3] = 0;
  }
  ctx.putImageData(img, 0, 0);
  return cv;
}
const skinKey = (bodyKey: string) => `${bodyKey}_skin`;
// เสื้อมี 2 แบบ
// - "dye" ย้อมสี (dye.ts): ย้อมเสื้อกล้ามของตัวละครในทุกเฟรม ใช้ได้ทุกท่า texture ย้อมแล้วสร้างครั้งเดียวต่อเฟรมตอนใส่เสื้อ
//   shades = สีเข้ม → สว่าง 4 ระดับตามความสว่างของเสื้อเดิม, trim = ขอบล่างชายเสื้อ
// - "overlay" ภาพทับ (เสื้อทรงอื่น): ภาพ 48×48 ทิศละไฟล์ sprites/equipment/body/<id>/<id>-<ทิศ>.png
//   วาดซ้อนตำแหน่งเดียวกับตัวละคร ไม่ย่อ · หายใจเข้าใช้เฟรมเลื่อนแบบเดียวกับตัว (ไฟล์ไม่ครบ 8 ทิศ = ไม่ขึ้นในปุ่มทดสอบ)
type Outfit = DyeOutfit | { id: string; type: "overlay" };
const BODY_OUTFITS: Outfit[] = [
  { id: "muay-shirt", type: "dye", shades: ["#70060A", "#9E0E10", "#C41E1E", "#E23A32"], trim: "#E8B43C" },
  { id: "red-vest", type: "overlay" },
  { id: "black-armor", type: "overlay" },
  { id: "straw-tunic", type: "overlay" },
  { id: "golden-armor", type: "overlay" },
  { id: "green-armor", type: "overlay" },
  { id: "blue-shirt", type: "overlay" },
  { id: "red-gold-vest", type: "overlay" },
  { id: "bronze-vest", type: "overlay" },
  { id: "forest-camo", type: "overlay" },
  { id: "lava-armor", type: "overlay" },
  { id: "red-ornate-vest", type: "overlay" },
  { id: "tiger-stripe-vest", type: "overlay" },
];
const outfitKey = (id: string, dir: string) => `outfit_${id}_${dir}`;
const dyeKey = (bodyKey: string, id: string) => `${bodyKey}_dye_${id}`;
// กางเกง (ภาพทับ 8 ทิศ tools/make_outfit.py โหมดกางเกง) ไฟล์เดียวกับเสื้อที่ sprites/equipment/body/<id>/<id>-<ทิศ>.png
/** ความแรงของการสั่น (จอสั่น/ตัวสั่นตอนตีและโดนตี) 1 = เดิม · ผู้ใช้ขอให้ลดลงครึ่งหนึ่ง */
const SHAKE_BASE = 0;   // จอสั่นปิดถาวร (ผู้ใช้สั่ง 2026-10-12: บางคนลายตา/เวียนหัว) · ใส่ค่า > 0 เพื่อเปิดกลับ (ยังเคารพตั้งค่าลดการเคลื่อนไหว)
const shake = () => SHAKE_BASE * shakeScale();   // ลดการเคลื่อนไหว (ตั้งค่า / prefers-reduced-motion) = 0
const PANTS = ["pants-muay", "pants-tiger", "pants-patchwork", "pants-ember", "pants-torn-blue"];
const pantsKey = (id: string, dir: string) => `pants_${id}_${dir}`;
// อาวุธในมือ (ทดสอบ) ภาพ sprites/weapons/<file> ตาม shared/data/weapons2.json (ต้นฉบับ art/equipment/weapon-angle-guide.png)
// ภาพแนวตั้ง ปลายชี้ขึ้น ขนาดจริง 1 พิกเซล = 1 พิกเซลตัวละคร จุดหมุน = grip
// ไฟล์ภาพที่ยังไม่มีจะโหลดไม่ขึ้น → ไม่อยู่ในรายการปุ่มทดสอบ
const LIT_PROP = /(?:^|-)(?:house|hut|home|stilt|granary|sala|shed|stall|shop|school|temple|headman|coffee|inn|hall|store|warehouse|pavilion|shrine)(?:-|$)/;   // ชื่อมีคำนำหน้าแมพได้ (tn-farm-house, ns-…)
const WEAPON_FILES_PRESENT = new Set(["daab.png", "knight-sword.png", "katana.png", "spear.png", "red-dagger.png"]);
const WEAPONS = Object.entries(WEAPON_DATA).map(([id, w]) => ({ id, ...w } as { id: string; file: string; size: number[]; grip: number[]; overlay?: string }));
// อาวุธภาพทับ 8 ทิศ (overlay ใน weapons2.json): ภาพ 48×48 ต่อทิศ sprites/equipment/weapon/<ชื่อ>/<ชื่อ>-<ทิศ>.png (ต้นฉบับ art/equipment/weapons/<ชื่อ>/)
// วางซ้อนตำแหน่งเดียวกับตัวละครแบบเสื้อภาพทับ (placeOverlay) · ท่ายืน/หายใจ/เดิน/โดนตีด้วยโค้ด = ภาพทับ
const woverKey = (name: string, dir: string) => `wover_${name}_${dir}`;
// ต่อทิศ: จุดมือในภาพ 48×48, deg = ทิศปลายอาวุธ (ทวนเข็ม 0° = ขวา 90° = ขึ้น), len = ความยาวที่เหลือตามความลึก,
// back = วาดก่อนตัวละคร (อยู่หลังตัว)
const HAND: Record<string, { x: number; y: number; deg: number; len: number; back: boolean }> = {
  south: { x: 15, y: 33, deg: -100, len: 0.62, back: false },
  "south-east": { x: 18, y: 34, deg: -55, len: 0.82, back: false },
  east: { x: 24, y: 33, deg: -25, len: 1, back: false },
  "north-east": { x: 31, y: 34, deg: 55, len: 0.82, back: false },
  north: { x: 32, y: 33, deg: 95, len: 0.62, back: true },
  "north-west": { x: 30, y: 32, deg: 130, len: 0.82, back: true },
  west: { x: 23, y: 33, deg: -155, len: 1, back: true },
  "south-west": { x: 15, y: 33, deg: -125, len: 0.82, back: true },
};
// ตีปกติ: หมุนรอบ grip -10° → -60° → +85° → 0° รวม 0.3 วินาที (โดนเป้าตอนฟันลงสุด)
const SWING_STEPS = [{ a: -10, ms: 30 }, { a: -60, ms: 90 }, { a: 85, ms: 90 }, { a: 0, ms: 90 }];
const SWING_HIT_MS = 210;
const FX_NAMES = ["flurry", "golden-fist"]; // เอฟเฟกต์สกิล (ตีปกติวาดด้วยโค้ด: punchFx)
// มินิแมพ: ภาพพื้นแมพย่อเก็บไว้ที่สัดส่วนนี้ แสดงพื้นที่กว้าง MINI_VIEW px (โลก) รอบตัวเรา วาดใหม่ทุก 100 ms
// ต้นไม้/หลังคาโปร่งแสงเมื่อบังผู้เล่น (ปรับค่าที่นี่) · เฉพาะ prop ที่ขวางทาง (เรียงความลึกตาม y) ไม่ใช่ชิ้นแบน
const FADE_ENABLED = true;
const FADE_ALPHA = 0.45;                 // alpha เป้าหมายตอนบังผู้เล่น
const FADE_SPEED = 6;                    // ความเร็วปรับ alpha เข้าหาเป้า (ต่อวินาที ใช้เวลาเฟรม)
const FADE_MIN_H = 32;                   // สูงที่แสดง (สูงภาพ × scale) อย่างน้อยกี่ px ถึงโปร่งได้
const FADE_EXCLUDE = new Set<string>();  // ชนิด prop ที่ไม่ให้โปร่ง (ใส่ชื่อ kind)
const FADE_CELL = 128;                   // กริดค้นหา prop ใกล้ผู้เล่น (px)
const FADE_BODY = { w: 22, h: 44 };      // กรอบตัวผู้เล่นที่เท้า
// ของที่ตั้ง fadeBehind: true ใน props.json (เช่นกอไผ่ป่าไผ่สิงห์หิน hv3-grove-*): จางเสมอเมื่อเราเดินอยู่ข้างหลัง (ไม่ดูความสูงขั้นต่ำ) ใช้กรอบภาพเต็ม และจางเร็ว
const FADE_BEHIND_SPEED = 20;            // ~0.15 วิ ถึงเป้า (1 − e^(−20×0.15) ≈ 95%)
// ซากมอนหลังตาย: สีเทาค้างอยู่กี่ ms (หลังท่าตายจบ) แล้วจางหาย · server เกิดมอนใหม่หลังจากนั้น (MOB_RESPAWN_MS ใน shared/constants.ts)
const CORPSE_GREY_MS = 1000;
const CORPSE_TINT = 0x6b6b6b;
const FONT = 'Sarabun, Kanit, "Noto Sans Thai", system-ui, sans-serif'; // ฟอนต์ข้อความ Phaser ทั้งหมด (โหลดไฟล์ใน client/public/fonts/kanit/ ผ่าน index.html)
// ภาพ prop ทุกชิ้นรวมเป็น atlas เดียว + เงาอบลงพื้น (ปิด = วาดแยกชิ้นแบบเดิม ใช้เทียบ fps)
const PROP_ATLAS = true;
const MINI_SCALE = 0.25;
const MINI_VIEW = 560; // ต่อย: ง้างก่อนกี่ ms แล้วค่อยแสดงผลที่เป้า (ตัวเลข/ประกาย)

/** ทิศ → รหัสทิศของท่าแยกทิศใน sheet มอน (`<ท่า>@<รหัส>`) */
/** สกิลหมอผี: ช่วงที่ดาเมจเป็นของสกิล (ms = ความยาวภาพ shared/shamanVfx.js DURATION − SKIP) · ช่วงนี้ไม่ยิงลูกไฟตีปกติซ้อน (ผู้ใช้แจ้ง 2026-10-29 ผีอาฆาตมีลูกไฟตีปกติพุ่งออกไปด้วย) */
const DIR_CODE: Record<string, string> = { east: "E", "south-east": "SE", south: "S", "south-west": "SW", west: "W", "north-west": "NW", north: "N", "north-east": "NE" };
function dirOf(dx: number, dy: number): Dir {
  const i = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));
  return DIRS[((i % 8) + 8) % 8];
}

// พื้นหญ้าใช้ภาพ sprites/tiles/grass.png / หิน ต้นไม้ วงเป้าหมาย ยังเป็นภาพ placeholder วาดด้วยโค้ดใน makeTextures() / drawMap()
declare const __ASSET_V__: string | undefined;
/** ต่อท้าย URL ภาพแมพ/ของตั้ง: รุ่นไฟล์ของ build นี้ (vite define) → deploy ใหม่ = เบราว์เซอร์โหลดใหม่ ไม่ใช้แคชเก่า */
const ASSET_Q = typeof __ASSET_V__ === "string" ? `?v=${__ASSET_V__}` : "";
/** ขนาดภาพบอสแมพสวรรค์ (คูณจากภาพในชีต · ผู้ใช้สั่ง 2026-11-26 "ขอมอนตัวใหญ่กว่านี้ บอสเกือบทุกแมพของสวรรค์") · ตัวเล็กในชีตขยายมากกว่า ให้สูงบนจอใกล้ ๆ กัน */
const BOSS_DISPLAY_SCALE: Readonly<Record<string, number>> = {
  sakura_golem: 2.2, emperor_stone_lion: 1.9, dragon_scale_guard: 2, golden_giant_guardian: 1.6,
  thotsakan_flame_king: 1.6, rahu_eclipse_lord: 1.6, ramasun_storm_lord: 1.5, phraphai_wind_god: 1.6, himavanta_frost_queen: 1.6, seven_head_naga_king: 1.5,
};
export class GameScene extends Phaser.Scene {
  private views = new Map<string, View>();
  /** ตำแหน่งหน้าจอ (px หน้าเว็บ) เหนือหัวผู้เล่นชื่อนี้ (ฟองแชทแมพ) · ไม่อยู่ในฉาก = null */
  anchorOfName(name: string): { x: number; y: number } | null {
    for (const v of this.views.values()) {
      if (v.kind !== "player" || v.name !== name) continue;
      const cam = this.cameras.main, cv = this.game.canvas.getBoundingClientRect();
      const k = cv.width / (this.scale.width || cv.width);
      const x = ((v.c.x - cam.worldView.x) * cam.zoom) * k + cv.left;
      const y = ((v.c.y - v.lift + v.topY - cam.worldView.y) * cam.zoom) * k + cv.top;
      return x < -40 || y < -40 || x > innerWidth + 40 || y > innerHeight + 40 ? null : { x, y };
    }
    return null;
  }
  private fadeProps: FadeProp[] = [];                    // prop ที่โปร่งได้ (สร้างตอนเข้าแมพ)
  private fadeGrid = new Map<number, FadeProp[]>();      // กริดช่อง FADE_CELL px → prop ที่กรอบภาพทับช่องนั้น
  private fadeActive = new Set<FadeProp>();              // prop ที่ alpha ≠ 1 หรือเป้า ≠ 1 (ต้องปรับต่อ)
  private fadeNear = new Set<FadeProp>();                // ใช้ซ้ำทุกการตรวจ ไม่สร้างใหม่
  private fadeFrame = 0;
  private exitLabels: { l: WorldLabel; e: MapExit }[] = [];
  /** ป้ายชื่อบนฉากทั้งหมดเป็น DOM overlay (คมที่ทุก DPR/ซูม) */
  private labels = new WorldLabels();
  private pinLbl: WorldLabel | null = null;
  private pets: PetLayer | null = null;                     // สัตว์เลี้ยงตามเจ้าของ (pets/petLayer.ts)
  private petShowOthers = true;
  private botRing: { cx: number; cy: number; r: number } | null = null;   // วงบอทที่ server บอก (ช่อง)
  private botRingShow = true;
  private botRingG: Phaser.GameObjects.Graphics | null = null;
  setBotRingVisible(on: boolean) { this.botRingShow = on; this.drawBotRing(); }
  /** วาด/ซ่อนวงบอทบนพื้น (วงกลมจางสีเขียว · ใต้ตัวละครทุกตัว) */
  private drawBotRing() {
    this.botRingG?.destroy(); this.botRingG = null;
    const b = this.botRing;
    if (!b || !this.botRingShow) return;
    const x = center(b.cx), y = center(b.cy), r = b.r * TILE;
    const g = this.add.graphics().setDepth(2);
    g.fillStyle(0x3fd0a4, 0.07).fillCircle(x, y, r);
    g.lineStyle(3, 0x3fd0a4, 0.85).strokeCircle(x, y, r);
    g.lineStyle(2, 0xffffff, 0.35).strokeCircle(x, y, r - 3);
    g.fillStyle(0x3fd0a4, 0.9).fillCircle(x, y, 4);
    this.botRingG = g;
  }
  onPetOwned: ((pets: string[]) => void) | null = null;   // สัตว์ที่สวมได้ (ตั้งค่าใช้ทำรายการเลือก)
  onMyPet: ((p: { pet: string; name: string } | null) => void) | null = null;   // สัตว์เลี้ยงของเรามี/เปลี่ยนชื่อ (ตั้งค่าใช้)
  setShowOtherPets(on: boolean) { this.petShowOthers = on; this.pets?.setShowOthers(on); }
  private warpFxOn = false;   // กำลังเล่นท่าวาปออกทางวง (กันวาปซ้อน)
  private warpTimer: number | null = null;   // รอเปลี่ยนแมพหลังท่าวาป (window.setTimeout)
  private portals: Portal[] = [];   // ประตูวาป (ui/portalFx.ts) ที่ทางออกทุกจุด
  private groundViews = new Map<string, Phaser.GameObjects.Image>(); // ของบนพื้น
  private eqLoading = new Set<string>();   // ภาพอุปกรณ์ที่กำลังโหลดตอนหล่นบนพื้น
  private sheets = new Map<string, SheetMeta & { name: string }>();
  private animOrigin = new Map<string, [number, number]>(); // key animation → origin ของจุดยึดเท้า
  private me: string | null = null;
  private targetId: string | null = null;
  private targetRing!: Phaser.GameObjects.Image;
  private tapMarker!: Phaser.GameObjects.Image;
  private autoOn = false;
  private autoBtn = document.getElementById("auto-btn") as HTMLButtonElement;
  // จอยสติ๊ก: ทิศที่ลากอยู่ (index ใน DIRS) และคำสั่งเดินล่าสุดที่ส่งไป
  private joyDir: number | null = null;
  private iconLoading = new Set<string>();
  private groundPending = new Set<string>();   // ของที่รอไอคอนโหลด
  private groundGone = new Set<string>();   // ของที่ถูกเก็บ/หายไปแล้ว: ห้ามวางซ้ำ (บั๊ก 2026-10-19: อุปกรณ์ที่ไอคอนโหลดช้า ถูกเก็บก่อนโหลดเสร็จ แล้วโผล่ค้างบนพื้น)
  private lootChk = 0; private lootOn = false; private talkOn = false;   // ปุ่มโจมตี↔เก็บ
  private joyMoved = false;
  private joySent = { dir: -1, x: -1, y: -1, at: 0 };

  /** กระเป๋าเปลี่ยน → main.ts วาดหน้ากระเป๋า (HTML) */
  onInventory: ((items: InvItem[]) => void) | null = null;
  /** เราสลบ (cause = สาเหตุ) / กลับเมืองแล้ว → main.ts เปิด-ปิดหน้าต่างสลบ */
  onKnockedOut: ((cause: string) => void) | null = null;
  /** เสียงผีที่หมอผีของเราเรียก (kuman/phrai · ไฟล์ <ชนิด>_<attack|hurt|death> · ไม่มีไฟล์ = เงียบ) · ผีของคนอื่นไม่ส่งเสียง (กันเสียงรก) */
  private summonSfx(v: View | undefined, what: string) {
    if (!what || !v || v.ally !== this.me || !v.mobType?.startsWith("summon_")) return;
    (window as unknown as { __sound?: { play(n: string): void } }).__sound?.play(`${v.mobType.slice(7)}_${what}`);
  }
  /** เฟรมที่ตีโดนเป้า (ระบบเสียง ?sound=1) · unarmed = ผู้ตีเป็นผู้เล่นมือเปล่า */
  onImpact: ((i: { mine: boolean; victimMe: boolean; crit: boolean; miss: boolean; unarmed: boolean; cls?: string | null; skill?: boolean; critOnly?: boolean }) => void) | null = null;
  /** เก็บของเข้ากระเป๋าได้ (เฉพาะของเรา): main.ts แสดงแถบ "ได้รับ …" บนจอ */
  onLoot: ((item: string) => void) | null = null;
  /** คุยกับช่างตีบวก → เปิดหน้าตีบวก */
  onEnhanceOpen: (() => void) | null = null;
  onMoney: ((n: number) => void) | null = null;      // ได้เบี้ยจากฆ่ามอน (รายการ "ได้รับ")
  onExpBoost: ((ms: number) => void) | null = null;   // บัตรเพิ่ม EXP: เวลาที่เหลือ (ป้ายนับถอยหลัง)
  onDropBoost: ((ms: number) => void) | null = null;   // บัตร x2 ดรอป: เวลาที่เหลือจาก server (ป้ายนับถอยหลัง)
  onMallMsg: ((m: Extract<ServerMsg, { t: "mall_state" | "mall_ok" | "mall_error" }>) => void) | null = null;
  onBoxOpen: ((m: Extract<ServerMsg, { t: "box_open" }>) => void) | null = null;
  onGcMsg: ((m: Extract<ServerMsg, { t: "gc_state" | "gc_result" | "gc_done" | "gc_err" }>) => void) | null = null;   // กาชาการ์ด (ui/cardGacha.ts · main.ts)
  onWgMsg: ((m: Extract<ServerMsg, { t: "wg_state" | "wg_result" | "wg_err" }>) => void) | null = null;   // กาชาปีก   // ร้านทอง (shared/mallConfig.ts)
  onDuelMsg: ((m: ServerMsg) => void) | null = null;   // ดวล PVP (duel_*)
  onTradeMsg: ((m: ServerMsg) => void) | null = null;   // เทรดตรงระหว่างผู้เล่น (trade_*)
  onStorageMsg: ((m: ServerMsg) => void) | null = null;   // คลังฝากของ (storage_*)
  onStorageUi: (() => void) | null = null;
  /** พรานเฒ่าเกล็ดเพชร: เปิดหน้าต่างแลก (เกล็ดที่มี) · ผลการแลก */
  onRebirthRes: ((m: Extract<ServerMsg, { t: "rebirth_res" }>) => void) | null = null;   // ผลจุติ (หน้าจุติ · คัทซีน)
  onLotusUi: ((m: Extract<ServerMsg, { t: "lotus_ui" }>) => void) | null = null;   // ยายทิพย์: หน้าร้อยกลีบบัวทิพย์
  onLotusRes: ((m: Extract<ServerMsg, { t: "lotus_res" }>) => void) | null = null;
  onTpUi: ((m: Extract<ServerMsg, { t: "tp_ui" }>) => void) | null = null;   // ยักษ์ช่างทอง (ของ T+)
  onTpRes: ((m: Extract<ServerMsg, { t: "tp_res" }>) => void) | null = null;
  onScaleUi: ((have: number) => void) | null = null;
  onScaleRes: ((m: Extract<ServerMsg, { t: "scale_ex_res" }>) => void) | null = null;
  /** อีเวนต์ฮาโลวีน: แต้ม/เปิดหน้าแลกแคนดี้ (คุยยักษ์แจกขนม) + ผลแลก */
  onHw: ((m: Extract<ServerMsg, { t: "hw_state" | "hw_result" }>) => void) | null = null;
  onHwEv: ((m: Extract<ServerMsg, { t: "hw_ev" | "hw_pulled" | "hw_ok" | "hw_err" }>) => void) | null = null;   // หน้ากิจกรรมฮาโลวีน (ui/hwEvent.ts)
  onStarterUi: ((m: Extract<ServerMsg, { t: "starter_ui" }>) => void) | null = null;   // NPC สนับสนุนมือใหม่ (shared/starterKit.ts)   // คุยกับยักษ์เฝ้าคลัง → เปิดหน้าคลัง
  /** ของแต่งตัวจากร้านทองที่ตัวเราใส่อยู่ (ปีก/สกินอาวุธ/กรอบชื่อ) → กระเป๋าแสดงปุ่ม ใช้/ถอด · null = ไม่ได้ใส่ */
  myCos: { wing: string | null; wskin: string | null; np: string | null; costume?: string | null } = { wing: null, wskin: null, np: null, costume: null };
  onMyCosmetic: (() => void) | null = null;
  private mySpw: SpwColor | null = null;
  /** ปีก Siam Pass: ไอคอนไอเทมของเรา (กระเป๋า/รายละเอียด/tooltip) ตามสีที่สวมอยู่ หรือสีที่เลือกไว้ล่าสุด (quests.spwCol) · ITEMS ฝั่ง client เท่านั้น */
  /** จำนวนผู้เล่นในแมพที่เห็น (ปีกสายน้ำ: คนเยอะ = ตัดน้ำของคนอื่น) */
  playerViewCount(): number { let n = 0; for (const v of this.views.values()) if (v.kind === "player") n++; return n; }
  private syncSpwIcon() {
    const worn = spwColorOf(this.myCos.wing);
    if (worn) this.mySpw = worn;
    const c = worn ?? this.mySpw ?? (isSpwColor(this.questLog?.spwCol) ? this.questLog.spwCol : null);
    const d = ITEMS[SPW_ITEM]; if (d) d.icon = spwIcon(c);
    const c2 = sw2ColorOf(this.myCos.wing) ?? (isSw2Color(this.questLog?.sw2Col) ? this.questLog.sw2Col : null);   // ปีกสายน้ำ (ฤดู 2): ไอคอนตามสีที่สวม/เลือกไว้
    const d2 = ITEMS[SW2_ITEM]; if (d2) d2.icon = sw2Icon(c2);
  }
  onMountState: ((m: Extract<ServerMsg, { t: "mount_state" }>) => void) | null = null;   // หน้าต่างสัตว์ขี่ (main.ts)
  onAchState: ((m: Extract<ServerMsg, { t: "ach_state" }>) => void) | null = null;   // ความสำเร็จ (main.ts)
  onBookState: ((m: Extract<ServerMsg, { t: "book_state" }>) => void) | null = null;   // สมุดสะสม การ์ด/ปีก (main.ts)
  onDropInfo: ((m: Extract<ServerMsg, { t: "drop_info" }>) => void) | null = null;   // สรุปโบนัสดรอป (ui/dropInfo.ts · main.ts)
  onCbookMsg: ((m: Extract<ServerMsg, { t: "cbook_done" | "cbook_error" }>) => void) | null = null;   // ฝังสมุด: ผลฝัง/ย่อย/แลก (main.ts)
  onPetsMsg: ((m: ServerMsg) => void) | null = null;   // สัตว์เลี้ยงระบบเต็ม (pets_*) · ?pets=1
  onMarketMsg: ((m: ServerMsg) => void) | null = null;   // ตลาดผู้เล่น (market_*)
  onSpassMsg: ((m: Extract<ServerMsg, { t: "spass_state" | "spass_got" | "spass_err" }>) => void) | null = null;   // Siam Pass (ui/siamPass.ts)
  onMailMsg: ((m: ServerMsg) => void) | null = null;   // จดหมาย (mail_* · ui/letterWindows.ts)
  onTowerMsg: ((m: ServerMsg) => void) | null = null;
  onWbMsg: ((m: ServerMsg) => void) | null = null;   // บอสโลก: สถานะในลาน / ผลอันดับ   // หอคอย 100 ชั้น (tower / tower_info)
  onPremium: ((m: { gold: number; petUntil: number }) => void) | null = null;   // ทอง/วันหมดอายุสัตว์เลี้ยง (ระบบเติมเงิน)
  onDaily: ((m: Extract<ServerMsg, { t: "daily" }>) => void) | null = null;   // รางวัลล็อกอินรายวัน
  onNotice: ((text: string) => void) | null = null;  // ข้อความแจ้งจาก server (ช่องระบบ)
  onRevived: (() => void) | null = null;
  onReviveMsg: ((m: Extract<ServerMsg, { t: "revive_offer" | "revive_ok" | "revive_error" }>) => void) | null = null;
  onArenaMsg: ((m: Extract<ServerMsg, { t: "arena_kill" | "arena_board" }>) => void) | null = null;
  /** ธาตุช่วง S2: ออร่า/ป้ายคอมโบ/สถานะบนมอน (ui/elementFx.ts) — สร้างครั้งแรกที่ใช้ */
  /** สถานะบัฟ/ดีบัฟ (B2 · ?status=1 เท่านั้น): main.ts โหลด ui/statusFx.ts ด้วย dynamic import แล้วตั้งตัวนี้ — ไม่ตั้ง = ไม่ทำอะไร (main chunk ไม่มีโค้ดแสดงสถานะ) */
  statusHook: { onMsg(m: ServerMsg): void; update(): void } | null = null;
  /** เอฟเฟกต์บัฟของสไปรต์รายอาชีพ (classSprites/buffVfx.ts · ?class=1 เท่านั้น · ไม่มี = ไม่มีเอฟเฟกต์) */
  buffVfx: BuffVfx | null = null;
  /** ให้ buffVfx อ่านตัวละคร (โครงเดียวกับ BuffView) */
  vfxView(id: string) { return this.views.get(id) as unknown as BuffView | undefined; }
  /** มอนที่ยังไม่ตายรอบจุด (x, y) ในระยะ r px (แกนที่ห่างสุด) เรียงใกล้→ไกล — กำปั้นอสุราแดง (มวย V2) พุ่งไปต่อยมอนจริง */
  /** ผีที่เรียกของเจ้าของ owner (ยันต์สะกดผีของหมอผี · classSprites/skillVfx.ts) */
  vfxAllies(owner: string): string[] { const out: string[] = []; for (const v of this.views.values()) if (v.ally === owner && v.hp > 0) out.push(v.id); return out; }
  vfxMobsNear(x: number, y: number, r: number): { x: number; y: number }[] { const out: { x: number; y: number; d: number }[] = []; for (const v of this.views.values()) if (v.kind === "mob" && !v.ally && v.hp > 0 && v.c.active) { const d = Math.max(Math.abs(v.c.x - x), Math.abs(v.c.y - y)); if (d <= r) out.push({ x: v.c.x, y: v.c.y, d }); } return out.sort((a, b) => a.d - b.d); }
  private portraitRt: Phaser.GameObjects.RenderTexture | null = null;
  /** หน้ากระเป๋า: ภาพตัวเราตามที่เห็นในเกมตอนนี้ (สกินชุด ปีก อาวุธ สัตว์ขี่ · ผู้เล่นขอ 2026-11-02) กว้าง w สูง h เท้าห่างขอบล่าง feet px · false = ยังไม่มีตัว */
  selfPortrait(w: number, h: number, feet: number, cb: (img: HTMLImageElement) => void): boolean {
    const v = this.me ? this.views.get(this.me) : undefined;
    if (!v || !v.inner.active || !this.sys.isActive()) return false;
    if (!this.portraitRt?.scene || this.portraitRt.width !== w || this.portraitRt.height !== h) { this.portraitRt?.destroy(); this.portraitRt = this.make.renderTexture({ width: w, height: h }, false); }
    const rt = this.portraitRt;
    rt.clear(); rt.draw(v.inner, w / 2, h - feet);
    rt.snapshot((s) => { if (s instanceof HTMLImageElement) cb(s); });
    return true;
  }
  /** ตัวอย่างปีก/สกินอาวุธในร้านทอง: ภาพท่ายืนของตัวเราทิศ dir ณ เวลา ms (ไม่แตะตัวในฉาก) · foot = แถวเท้าในภาพ · mask = มาสก์อาวุธ (สไปรต์อาชีพเท่านั้น) · null = ยังไม่มีตัว */
  previewFrame(dir: string, ms: number, pose = "idle"): { img: CanvasImageSource; sx: number; sy: number; sw: number; sh: number; foot: number; flip: boolean; mask: string | null; dur?: number } | null {   // pose = ท่าของสไปรต์อาชีพ (idle/walk/combo1 · ไม่มี = ยืน) หน้าลองใส่สกินอาวุธ
    const v = this.me ? this.views.get(this.me) : undefined;
    if (!v) return null;
    let key: string, frame: string | number | undefined, foot: number, flip = false, dur: number | undefined;
    const cf = (pose !== "idle" ? v.cls?.poseFrame(pose, dir, ms) : null) ?? v.cls?.idleFrame(dir, ms);
    if (cf) ({ key, frame, foot, flip, dur } = cf);
    else if (v.sprite) { key = `${v.sprite}_${dir}${Math.floor(ms / BREATH_MS) % 2 ? "_in" : ""}`; foot = 45; }
    else return null;
    if (!this.textures.exists(key)) return null;
    const f = this.textures.getFrame(key, frame);
    if (!f) return null;
    return { img: f.source.image as CanvasImageSource, sx: f.cutX, sy: f.cutY, sw: f.cutWidth, sh: f.cutHeight, foot, flip, mask: cf ? this.wmaskUrlOf(v) : null, dur };
  }
  /** เป้าหมายที่เลือกอยู่ (ตัวช่วยทดสอบ cast() ใน ?status=1 ใช้ — ยังไม่มีแถบสกิลในสาขานี้) */
  statusTargetId(): string | null { return this.targetId; }
  /** ตัวต่อให้ ui/statusFx.ts เข้าถึงตัวละครบนฉาก (แสดงผลอย่างเดียว) */
  statusHost() {
    return { scene: this as Phaser.Scene, view: (id: string) => this.views.get(id) as unknown as { id: string; kind: string; c: Phaser.GameObjects.Container; lift: number; topY: number; body: Phaser.GameObjects.Sprite } | undefined, me: () => this.me ?? "", font: FONT, floatText: (x: number, y: number, t: string, c: string, ms: number) => this.floatText(x, y, t, c, ms), auraShown: (id: string) => this.fxInst?.auraShown(id) ?? 0 };
  }
  private fxInst: ElementFx | null = null;
  private get fx(): ElementFx {
    return this.fxInst ??= new ElementFx({ scene: this, view: (id) => this.views.get(id) as unknown as FxView | undefined, me: () => this.me ?? "", font: FONT });
  }
  onStats: ((s: PlayerStats) => void) | null = null;
  onEnhanceMsg: ((m: ResultMsg | ErrorMsg | ElementResultMsg | ElementErrorMsg | ForgeMsg | MoveResultMsg | MoveErrorMsg | RerollMsg | CardMsg | UnelemMsg | PlukMsg | YanMsg) => void) | null = null;   // ผลตีบวก/ใส่ธาตุ (enhance_* / apply_element_*) → หน้าต่างตีบวก
  onSkillMsg: ((m: Extract<ServerMsg, { t: "skills" | "skill_ok" | "skill_error" }>) => void) | null = null;   // สกิลที่ต้องเรียน (B1): ข้อมูล/ผลเรียน-รีเซ็ต
  onLevelForSkill: (() => void) | null = null;   // เลเวลเปลี่ยน → หน้าต่างสกิลคิดแต้มใหม่
  private castBars = new Map<string, { g: Phaser.GameObjects.Graphics; t: Phaser.GameObjects.Text; t0: number; ms: number }>();   // หลอดร่ายเวทใต้เท้าผู้ใช้สกิลสายที่มีท่า (เต็มเมื่อท่าจบ)
  private fxCastUntil = new Map<string, number>();   // ผู้ร่ายสกิลสายฤาษีที่มีท่า → เวลา (ms) ที่ท่าจบ: ดาเมจช่วงนี้เป็นของสกิล ไม่ยิงลูกขาวของตีปกติ
  skillsMsg: Extract<ServerMsg, { t: "skills" }> | null = null;   // `skills` ล่าสุด (มาตอน welcome อาจก่อน main ตั้ง handler → main อ่านย้อนหลังได้)
  onStatReply: ((m: { t: "stat_ok"; id: string } | { t: "stat_error"; id: string; code: StatErrorCode }) => void) | null = null;   // ผลคำขอแจกแต้มเป็นชุด (stat_batch)
  onJoined: (() => void) | null = null;
  /** welcome บอกแมพที่ client ไม่มีข้อมูล (client เก่ากว่า server) → main.ts ขึ้นหน้าต่างให้รีเฟรช */
  onUnknownMap: ((map: string) => void) | null = null;
  private mismatchFor: string | null = null;
  /** เควส: สถานะเปลี่ยน / NPC เปิดหน้าคุย / ส่งเควสสำเร็จ → main.ts แสดงหน้าต่าง */
  onQuests: ((log: QuestLog) => void) | null = null;
  onDialog: ((m: Extract<ServerMsg, { t: "dialog" }>) => void) | null = null;
  /** สไปรต์รายอาชีพ (main.ts ตั้งให้เมื่อเปิด ?class=1 และโหลดข้อมูลสำเร็จ · null = ไม่ใช้เลย) */
  classHost: ClassHost | null = null;
  /** กระสุนสายปืน/ฤๅษี (?ranged=1 เท่านั้น · ภาพล้วน): null = ไม่มี → ดาเมจขึ้นตามเดิมทุกกรณี */
  ranged: RangedFx | null = null;
  private castLockUntil = 0;   // server ล็อกเดินช่วงร่ายสกิล (skillMoveLockMs) · ระหว่างนี้จอยไม่ทำนายเดิน (server ทิ้งคำสั่ง move เงียบ ๆ แล้วตัวดึงกลับ · พบ 2026-11-15)
  private lastCastAt = -1e9;   // เวลาที่เรากดสกิลล่าสุด (server ยืนยัน cast) — ฮิตหลังจากนี้ไม่เกิน 2.2 วิ ถือเป็นฮิตของสกิล
  private myCls: ClassId | null = null;   // อาชีพของเรา (จากข้อความ stats)
  onClassMsg: ((m: Extract<ServerMsg, { t: "class_dialog" | "class_ok" | "class_error" | "shop_open" | "shop_ok" | "shop_error" | "shop_sold" }>) => void) | null = null;   // ระบบอาชีพ: หน้าครู / ผลเลือกอาชีพ / ร้านชุดมือใหม่ (server ส่งเมื่อสวิตช์เปิดเท่านั้น)
  onQuestReward: ((m: Extract<ServerMsg, { t: "quest_reward" }>) => void) | null = null;
  /** ข้อความเควสเด้งเอง (quest_offer/progress/complete/claimed/error) → ui/questAuto.ts */
  onQuestAuto: ((m: ServerMsg) => void) | null = null;
  /** การ์ดเควสเด้งเปิดอยู่ (เควสเด้งเองให้การ์ดจัดการ ป้ายนำทางไม่ชี้ไปหา NPC) */
  qaCards = false;
  /** ผู้ชำนาญ MMORPG: ซ่อนคำแนะนำเควสทั้งหมด (ป้ายนำทาง/ลูกศร/เครื่องหมายเหนือ NPC) · คุย NPC รับเควสเองได้ปกติ · false = เหมือนเดิม */
  questHintsOff = false;
  setQuestHintsOff(off: boolean) { if (this.questHintsOff === off) return; this.questHintsOff = off; this.updateMarks(); }
  isAutoOn(): boolean { return this.autoOn; }
  /** ผู้เล่นสั่งเอง (แตะเดิน/ตี/เก็บ จอยสติ๊ก ปุ่มโจมตี ปุ่ม auto) → บอทเควสหยุด ไม่แย่งการควบคุม */
  onUserControl: (() => void) | null = null;
  onAutoState: ((on: boolean) => void) | null = null;   // server ยืนยันสถานะออโต้ (ไว้จำเพื่อต่อบอทหลังหลุด/รีเฟรช)
  /** เควสที่ทำครบแล้ว รอส่ง (null = ไม่มี) → main.ts แสดงป้าย "เควสสำเร็จ! แตะเพื่อไปรับของ" */
  onQuestGuide: ((g: { kind: "turnin" | "offer" | "objective"; quest: string; npc: string; npcName: string; label?: string } | null) => void) | null = null;
  /** ได้ EXP → main.ts เลื่อนแถบ EXP (docs/hud-status.md) */
  onExpGain: ((m: Extract<ServerMsg, { t: "exp_gain" }>) => void) | null = null;
  onMyLevelUp: ((level: number) => void) | null = null;   // เลเวลของเราเพิ่งขึ้นเป็น level
  // ลูกศร/ป้ายนำทาง: turnin (ส่งเควส) > objective (เป้าหมายเควสที่กำลังทำ) > offer (เควสใหม่ "!") ชี้ทีละอัน ไม่ข้ามแมพ
  private guideKind: "turnin" | "offer" | "objective" | null = null;
  private guidePos: { x: number; y: number } | null = null;                       // ตำแหน่งโลก (px) ที่ลูกศรชี้
  private guideAct: { npc?: string; pickup?: string; to?: { x: number; y: number } } | null = null; // goToGuide ทำอะไร
  private guidePayload: Parameters<NonNullable<GameScene["onQuestGuide"]>>[0] = null;
  private guideKey = "";                  // ค่าที่ส่งให้ป้ายล่าสุด (ส่งเมื่อเปลี่ยนเท่านั้น)
  private guideEvalAt = 0;                // คำนวณเป้าหมาย objective ใหม่ทุก 2 วินาที (กันค่าเก่า)
  private guideWalkAt = 0;                // แตะป้ายแล้วกำลังเดินอยู่ (0 = ไม่ได้เดิน)
  private guideWalkSeen = false;
  private offerNpcs: string[] = [];       // NPC ในแมพนี้ที่มี "!"
  /** main.ts: มีหน้าต่าง/ป๊อปอัพเปิดอยู่หรือไม่ (ถ้าเปิด ไม่ชี้เป้าหมายเควส) */
  guideBlocked: (() => boolean) | null = null;
  private guideArrow!: Phaser.GameObjects.Sprite;
  private mini: { ctx: CanvasRenderingContext2D; src: HTMLCanvasElement; next: number } | null = null;

  // NPC: เครื่องหมาย ! / ? เหนือหัว คิดจากเลเวล กระเป๋า และสถานะเควสของเรา
  private npcMarks = new Map<string, Phaser.GameObjects.Image>();
  private markState = new Map<string, string>();   // NPC id → "ready" | "offer" | "progress" | ""
  private markPopAt = new Map<string, number>();
  private markReduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  private expLive: { num: Phaser.GameObjects.Text; lab: Phaser.GameObjects.Image; total: number; born: number; gap: number } | null = null;   // ก้อน EXP ล่าสุด (ไว้รวมค่าที่ได้ซ้ำภายใน 400ms)
  private expPopups: { born: number; h: number }[] = [];   // ก้อน "+EXP" ที่ยังลอยอยู่ (เรียงซ้อนไม่ทับกัน)
  private lastHurtAt = -1e9;                  // เวลาที่เราโดนตีล่าสุด (ใช้เลื่อนป๊อปอัพรางวัลเควสจนพ้นการสู้)
  private guideFocus: string | null = null;        // เควสที่ผู้เล่นเลือกจากลิ้นชัก (ชี้ลูกศรไปเควสนี้ก่อน)
  private questLog: QuestLog = emptyLog();
  private level = 1;
  private invCount = new Map<string, number>();
  private weaponId: string | null = null; // ปุ่มทดสอบอาวุธ: id ใน weapons2.json (null = มือเปล่า)
  private pantsId: string | null = null; // ปุ่มทดสอบกางเกง
  private outfitId: string | null = null; // ปุ่มทดสอบเสื้อ (เห็นเฉพาะตัวเอง ยังไม่มีระบบอุปกรณ์)
  /** ตำแหน่งเท้าซ้าย/ขวาของแต่ละเฟรมท่าเดิน (key = ชื่อ texture) ไว้วางรองเท้าในอนาคต */
  readonly walkFeet = new Map<string, { left: Foot; right: Foot }>();
  private walkShifts = new Map<string, { dx: number; dy: number }>();
  private walkFlip = new Set<string>();
  /** ท่าโดนตีด้วยโค้ด: ตัวช่วงบน (มือ) เลื่อนจากภาพยืนเท่าไหร่ (key = ชื่อ texture เฟรม) ใช้วางอาวุธ */
  private hurtShifts = new Map<string, { dx: number; dy: number }>();
  /** เราใช้สกิลโดน → main.ts เริ่มนับคูลดาวน์ที่ปุ่ม */
  /** คูลดาวน์จริงจากข้อความ cast ล่าสุดต่อสกิล: skill_hit ที่ตามมาเรียก onSkillCast ซ้ำโดยไม่มี cd → ใช้ค่านี้ ไม่ทับด้วยคูลดาวน์ฐาน (เดิมทับ = ยันต์สมาธิ/หงส์ทองดูไม่มีผล ผู้เล่นแจ้ง 2026-11-10) */
  private castCd = new Map<string, { cd: number; at: number }>();
  private recentCd(skill: string): number | undefined { const c = this.castCd.get(skill); return c && this.time.now - c.at < 3000 ? c.cd : undefined; }
  onSkillCast: ((id: string, cdMs?: number) => void) | null = null;   // cdMs = คูลดาวน์จริงจาก server (หลังลดจากพาสซีฟ/DEX)
  /** แตะผู้เล่นอื่นในแมพ (x,y = พิกัดหน้าจอ px) → main.ts เปิดเมนูผู้เล่น · null (ค่าเริ่มต้น) = ไม่ตรวจเลย พฤติกรรมเดิมทุกอย่าง */
  onPlayerTap: ((name: string, x: number, y: number) => void) | null = null;

  /** แมพที่แสดงอยู่ (shared/map.ts) เปลี่ยนตอนวาป */
  private gm: GameMap;
  private resizeBound = false;
  /** เดินเข้าทางออกแล้ว server สั่งย้ายแมพ → main.ts ต่อ server ใหม่แล้วเรียก warpTo */
  onWarp: ((map: string, name: string) => void) | null = null;
  /** ความคืบหน้าโหลดภาพของแมพ 0–1 → main.ts วาดแถบหน้าโหลด */
  /** แผงวัดการเดินกระตุก (?netdebug=1) ปกติ null */
  dbg: NetDebug | null = null;
  onLoadProgress: ((p: number) => void) | null = null;
  /** เข้าแมพแล้ว (ชื่อแมพ) → main.ts อัปเดตป้ายมินิแมพ/จุดบนแผนที่โลก */
  onMapReady: ((id: string, name: string) => void) | null = null;
  onKill: (() => void) | null = null;   // ได้ EXP จากมอนที่ล้ม (ป้ายสถานะบอทนับตัว)
  onBotMap: ((id: string) => void) | null = null;   // เข้าแมพ: ตั้งค่าบอท (รายการมอน/วงบอท) ของแมพนี้

  constructor(private net: Net, mapId: string) {
    super("game");
    this.gm = getMap(mapId);
    bindLockSender((m) => this.net.send(m));   // ล็อกไอเทม: ส่ง item_lock ให้ server
  }

  /** ไฟล์ที่ตัวโหลดยังทำไม่เสร็จ (รายงานหน้าโหลดค้าง) */
  pendingLoads(): string[] {
    const l = this.load as unknown as { inflight?: { entries?: { key: string }[] }; list?: { entries?: { key: string }[] } };
    return [...(l.inflight?.entries ?? []), ...(l.list?.entries ?? [])].map((f) => f.key);
  }
  /** id แมพที่แสดงอยู่ (ใช้ตอนต่อใหม่หลังหลุด) */
  get mapId() { return this.gm.id; }
  /** กำลังสู้บอส (ลานบอสโลก/ดันเจี้ยน/หอคอย หรือเล็งบอสอยู่) — หน้าต่างเตือน FPS รอให้จบก่อน */
  bossBusy(): boolean {
    if (isWbMap(this.gm.id) || /dungeon|tower/.test(this.gm.id)) return true;
    const t = this.targetId ? this.views.get(this.targetId) : undefined;
    return !!t?.mobType && !!MOBS[t.mobType]?.boss;
  }
  /** ผู้เล่นอื่นที่อยู่ในฉาก (หน้าต่างเตือน FPS: คนเยอะ = ติ๊ก ซ่อนสกิลคนอื่น ไว้ก่อน) */
  othersCount(): number { let n = 0; for (const v of this.views.values()) if (v.kind === "player" && v.id !== this.me) n++; return n; }
  /** มือถือ (จอสัมผัส) ในลานบอสโลก: โหมดเบา — วาดผู้เล่นอื่นจำกัด · ไม่วาดสัตว์เลี้ยง/ปีก/ออร่าของคนอื่น · เอฟเฟกต์สกิลบอสคุณภาพต่ำ */
  private wbLean = false;
  /** ศึกชิงเมือง (guildwar-1): เอฟเฟกต์ผู้เล่นอื่นแบบเบา (rules.lowFx: ไม่วาดปีก/สกินอาวุธของคนอื่น · เลขดาเมจที่ไม่เกี่ยวกับเราน้อยลงและไม่มีประกาย) */
  private gsLean = false;
  private siege: SiegeWorld | null = null;
  private gsLast: GsRoomState | null = null;   // สถานะล่าสุด (มาก่อนโมดูลภาพโหลดเสร็จ)
  private gsNumAt = new Map<string, number>();   // เลขดาเมจของคนอื่นต่อเป้า: ขึ้นล่าสุดเมื่อไร
  private gsNumWin = { t: 0, n: 0 };              // เลขดาเมจของคนอื่นต่อวินาที (ทั้งจอ)
  private static fpsBase: number | undefined;   // FPS limit ตอนเปิดเกม (ก่อนลานบอสโลกปรับ)

  /** วาป: ใช้การเชื่อมต่อใหม่กับห้องของแมพปลายทาง แล้วโหลดฉากใหม่ทั้งหมด */
  warpTo(mapId: string, net: Net) {
    this.net = net;
    this.gm = getMap(mapId);
    // ยกเลิกงานโหลดที่ค้างของแมพเดิม (เช่น ร่างบอสดันเจี้ยน 2–3 ที่โหลดล่วงหน้า หลายร้อยไฟล์): ไม่งั้นคิวเก่าไปกินแบนด์วิดท์/ตัวนับของแมพใหม่ หน้าโหลดค้างที่ 0% หลังออกดันเจี้ยน
    // reset() แค่ล้างรายการ ไม่ได้หยุดไฟล์ที่กำลังดาวน์โหลด → ไฟล์เก่า (ภาพบอสดันเจี้ยน/แผ่นรวม) โหลดต่อเบื้องหลังแย่งช่องเชื่อมต่อกับแมพใหม่ เน็ตช้า = ค้าง 0% วน (pitchakorn 2026-11-13: ลงดันเสือแล้วเข้าหอคอยค้างทุกครั้ง) · ตัดตัวรับก่อนแล้ว abort ไม่ให้ไปนับในตัวโหลดของแมพใหม่
    try { (this.load as unknown as { inflight?: { entries?: { resetXHR?: () => void; xhrLoader?: XMLHttpRequest | null }[] } }).inflight?.entries?.forEach((f) => { try { const x = f.xhrLoader; f.resetXHR?.(); x?.abort(); } catch { /* ข้าม */ } }); } catch { /* ไม่มีอะไรกำลังโหลด */ }
    try { this.load.reset(); this.load.removeAllListeners(); } catch { /* ไม่มีอะไรให้ยกเลิก */ }
    this.sheetState.clear();   // sheet ที่ "กำลังโหลด" ถูกยกเลิกแล้ว ขอใหม่ได้
    this.scene.restart();
  }

  /** เริ่มฉากใหม่ (ครั้งแรกและทุกครั้งที่วาป): ล้างสถานะของแมพเดิม (วัตถุในฉาก Phaser ลบให้เองตอน restart) */
  init() {
    try { resetBossFx(this); } catch { /* ยังไม่มีเอฟเฟกต์ */ }   // เข้าแมพใหม่/ออกดันเจี้ยน (ทุกคนสลบ/ออกเอง): ซ่อนหลอดเลือดบอสที่ค้างบนจอ
    this.botRingG = null; this.botRing = null;   // วงบอท: วัตถุวาดถูกลบตอนฉากเริ่มใหม่
    this.pets?.clear(); this.pets = null;
    this.buffVfx?.clear();
    this.aim = null;   // โหมดเล็งสกิลเลือกจุด: วัตถุวาดถูกลบตอนฉากเริ่มใหม่ ห้ามค้างอ้างถึง
    this.views.clear();
    this.dashFx.clear();
    this.groundViews.clear();
    this.groundPending.clear();
    this.groundGone.clear();
    this.iconLoading.clear();
    this.labels.clear();
    this.exitLabels = [];
    this.portals = [];
    this.warpFxOn = false;
    this.ambientProps = [];
    this.npcMarks.clear();
    this.mini = null;
    this.me = null;
    this.targetId = null;
    this.guideKind = null; this.guidePos = null; this.guideAct = null; this.guidePayload = null; this.guideKey = ""; this.guideWalkAt = 0; this.offerNpcs = [];
    this.joyDir = null;
  }

  /** โทนที่ภาพฉากหลังใน texture cache ถูกโหลดมา (static: อยู่ข้ามการ restart ของฉาก) */
  private static loadedTone: ToneId | null = null;
  /** เปลี่ยนโทน: ล้างภาพฉากหลังชุดเก่าออกจากแคช Phaser (ไม่ให้ค้างสองชุด) แล้วโหลดชุดใหม่ใน preload */
  private purgeToneTextures() {
    for (const k of this.textures.getTextureKeys())
      if (k.startsWith("prop_") || k.startsWith("props_atlas_") || k.startsWith("baked_") || k.startsWith("tile_") || k === "map_ground") this.textures.remove(k);
  }

  preload() {
    const tone = getTone();
    if (GameScene.loadedTone && GameScene.loadedTone !== tone) this.purgeToneTextures();
    GameScene.loadedTone = tone;
    const onProgress = (v: number) => this.onLoadProgress?.(v);
    this.load.on("progress", onProgress);
    this.load.on("loaderror", (f: { key?: string }) => (window as unknown as { __diag?: (s: string) => void }).__diag?.(`loaderror ${f?.key ?? "?"}`));
    this.load.once("complete", () => this.load.off("progress", onProgress));
    // ตัว base ของแต่ละเพศ (client/public/sprites/base-<เพศ>/<ทิศ>.png)
    for (const g of Object.keys(GENDERS))
      for (const d of DIRS) packedImage(this, `base_${g}_${d}`, `sprites/base-${g}/${d}.png`);   // แผ่นรวม (atlasLoader.ts · tools/pack_atlases.py)
    for (const pd of PETS) PetLayer.preload(this, pd.sprite);   // ภาพสัตว์เลี้ยง
    // พื้นหญ้า 64×64 ปูซ้ำทั้งแมพ (ขนาดเดิม ไม่ย่อ/ขยาย)
    TILE_URLS.forEach((url, i) => this.load.image(`tile_${TERRAIN_NAMES[i]}`, toneUrl(url, tone)));
    // พื้นที่ bake แล้ว (npm run bake / npm run map) ถ้ามี ใช้แทนพื้นที่วาดด้วยโค้ด ไม่มี = วาดเอง (renderGround)
    this.load.image(`baked_${this.gm.id}`, toneUrl(`maps/${this.gm.id}/ground.webp`, tone) + ASSET_Q);
    // ของประดับในแมพ: props.json (ขนาด, จุดยึด, ความกว้างเงา) + รูปแต่ละชิ้น
    for (const set of Object.keys(PROP_SETS)) this.load.json(`props_${set}`, `sprites/props/${set}/props.json` + ASSET_Q);
    // สะพานโค้งใช้ภาพสองชั้น (-back/-front) ของที่ยังไม่มีภาพ (ไม่อยู่ในชุดไหน) ข้าม
    const kinds = new Set([...this.gm.props.flatMap((p) => ARCH_BRIDGES.has(p.kind) ? [`${p.kind}-back`, `${p.kind}-front`] : [p.kind]), ...FOREST_KINDS]);
    for (const kind of kinds) if (PROP_SET_OF[kind]) this.load.image(`prop_${kind}`, toneUrl(`sprites/props/${PROP_SET_OF[kind]}/${kind}.png`, tone) + ASSET_Q);
    // ภาพต้นฉบับความละเอียดสูงของ prop ที่ scale ≠ 1 (sprites/props/hires/<kind>.png) ใช้สร้าง texture ย่อ/ขยายให้คมกว่าภาพเล็ก
    // ไม่มีไฟล์/โหลดไม่ได้ = ข้ามเงียบ ๆ ใช้ภาพเล็กเดิม · ลบทิ้งหลังสร้าง texture ครบ (prepareScaledProps)
    // ขอเฉพาะไฟล์ที่มีจริง (PROP_HIRES · tools/gen_prop_hires_list.py) · เดิมขอทุกชิ้น ได้ 404 หลายสิบไฟล์ต่อแมพ ทำให้เข้าแมพช้า (log OBT 2026-11-02 · 43 ไฟล์)
    for (const kind of new Set([...this.pendingScaledProps().keys(), ...this.sharpKinds()])) if (PROP_HIRES.has(hiresFileOf(kind))) this.load.image(`prop_${kind}@hi`, toneUrl(`sprites/props/hires/${hiresFileOf(kind)}.png`, tone) + ASSET_Q);
    // รูปไอเท็ม 16px ใช้ตอนหล่นบนพื้น (64px ใช้ในหน้ากระเป๋าซึ่งเป็น HTML)
    // ของบนพื้น: ภาพพิกเซล 32×32 ใช้ขนาดจริง นอกนั้นใช้ภาพ 16
    // (ไอคอนของบนพื้นไม่โหลดตอนเข้าแมพแล้ว — โหลดเฉพาะชิ้นที่ตกจริงตอน addGround เพื่อให้เข้าแมพเร็วขึ้น)
    // โหลดเฉพาะภาพอาวุธที่มีไฟล์จริง (เดิมขอครบ 18 ชิ้นทุกครั้งที่เข้าแมพ ทั้งที่มีไฟล์แค่ 5 → 404 13 ครั้งต่อการเข้าแมพของผู้เล่นทุกคน ทำให้หน้าโหลดช้า/ค้างที่ 0% · ผู้เล่นรายงานออกดันเจี้ยนแล้วค้าง 2026-10-15)
    // ได้ภาพอาวุธใหม่: วางไฟล์ใน public/sprites/weapons/ แล้วเพิ่มชื่อไฟล์ใน WEAPON_FILES_PRESENT
    for (const w of WEAPONS) if (WEAPON_FILES_PRESENT.has(w.file)) this.load.image(`weapon_${w.id}`, `sprites/weapons/${w.file}`);
    // เครื่องหมายเหนือหัว NPC (S / @L) และลูกศรนำทาง 8 ทิศ (แผ่นละ 8 เฟรม 40×40): ภาพพิกเซล เรนเดอร์ที่สเกลจำนวนเต็มเท่านั้น
    for (const k of ["offer", "ready", "progress"]) {
      this.load.image(`mark_${k}`, `ui/quest/marks/npc-mark-${k}.png`);
      this.load.image(`mark_${k}_L`, `ui/quest/marks/npc-mark-${k}@L.png`);
    }
    preloadPortalParts(this);   // วงวาปบัวทอง (ui/portalFx.ts · แพ็ก warp_lotus)
    for (const g of gemTextureFiles()) this.load.image(g.key, g.url);   // ลูกแก้วธาตุข้างชื่อมอน (24/48/72px ชุดย่อคมไว้แล้ว)
    this.load.image("exp_label_20", "ui/exp-label/exp-label-20.png");   // ป้าย EXP เขียว (ซูม ≥ 2) / exp_label_14 (ซูมต่ำ) — ภาพพิกเซล สเกลจำนวนเต็มบนจอ
    this.load.image("exp_label_14", "ui/exp-label/exp-label-14.png");
    this.load.spritesheet("dash_sheet", "sprites/dash/dash-spritesheet.png", { frameWidth: DASH_CELL, frameHeight: DASH_CELL });
    for (const c of ["gold", "green", "cream"]) this.load.spritesheet(`guide_arrow_${c}`, `ui/quest/guide/guide-arrow-${c}-8dir.png`, { frameWidth: 40, frameHeight: 40 });
    for (const w of WEAPONS) if (w.overlay)
      for (const d of DIRS) packedImage(this, woverKey(w.overlay, d), `sprites/equipment/weapon/${w.overlay}/${w.overlay}-${d}.png`);
    for (const [g, dirs] of Object.entries(WALK_ANIMS))
      for (const [d, n] of Object.entries(dirs))
        for (let i = 0; i < n; i++) packedImage(this, `base_${g}_walk_${d}_${i}`, walkFrameUrl(g, d, i));
    // ท่าต่อย/ก้มเก็บ/โดนตี: โหลดทีหลังหลังฉากพร้อมแล้ว (loadLateActionFrames) ท่าที่ยังไม่มาใช้ท่าด้วยโค้ดแทนชั่วครู่
    for (const { id } of BODY_OUTFITS.filter((o) => o.type === "overlay"))
      for (const d of DIRS) packedImage(this, outfitKey(id, d), `sprites/equipment/body/${id}/${id}-${d}.png`);
    for (const id of PANTS)
      for (const d of DIRS) packedImage(this, pantsKey(id, d), `sprites/equipment/body/${id}/${id}-${d}.png`);
    // เอฟเฟกต์การโจมตี/สกิล (tools/slice_fx.py): sprites/fx/<ชื่อ>/sheet.json + เฟรม
    for (const name of FX_NAMES) {
      const key = `fxsheet_${name}`;
      this.load.once(`filecomplete-json-${key}`, (_k: string, _t: string, data: { frames: string[] }) => {
        data.frames.forEach((f, i) => this.load.image(`fx_${name}_${i}`, `sprites/fx/${name}/${f}`));
      });
      this.load.json(key, `sprites/fx/${name}/sheet.json`);
    }
    // NPC: client/public/sprites/<sprite>/sheet.json (ท่ายืน) ยังไม่มีภาพ = โหลดไม่เจอ ใช้ภาพชั่วคราว (drawNpcs)
    for (const n of Object.values(NPCS).filter((n) => n.map === this.gm.id)) {
      const dir = `sprites/${n.sprite}`, key = `npcsheet_${n.id}`;
      this.load.once(`filecomplete-json-${key}`, (_key: string, _type: string, data: SheetMeta) => {
        for (const a of Object.values(data.animations))
          for (const f of a.frames) packedImage(this, `${n.id}_${f.replace(/\.png$/, "")}`, `${dir}/${f}`);
      });
      this.load.json(key, `${dir}/sheet.json`);
    }
    // มอนจาก sheet: โหลด sheet.json ก่อน แล้วค่อยโหลดทุกเฟรมที่ระบุในนั้น (ชุดหลัก + ชุดท่าเพิ่มแต่ละโฟลเดอร์)
    const zoneMobs = new Set(Object.keys(this.gm.zones));
    for (const t of [...zoneMobs]) for (const x of minionTypesOf(t)) zoneMobs.add(x);   // ลูกน้องที่บอสเรียก (ผีพราย/พระคุ้มกาย) ไม่อยู่ใน spawns
    for (const { name, part } of sheetList(zoneMobs)) {
      const dir = `sprites/monsters/${name}${part ? `/${part}` : ""}`;
      const key = `sheet_${name}${part ? `_${part}` : ""}`;
      this.load.once(`filecomplete-json-${key}`, (_key: string, _type: string, data: SheetMeta) => {
        for (const a of Object.values(data.animations))
          for (const f of a.frames) packedImage(this, `${name}_${f.replace(/\.png$/, "")}`, `${dir}/${f}`);   // อยู่ในแผ่นรวม (ผีที่เรียก) = โหลดแผ่นเดียว · ไม่อยู่ = ไฟล์เดี่ยวเหมือนเดิม
      });
      this.load.json(key, `${dir}/sheet.json`);
    }
  }

  /** สร้าง animation ของมอนจาก sheet ตาม ms ต่อเฟรมใน sheet.json และจำจุดยึดเท้าของแต่ละท่า */
  private makeSheetAnims() {
    const zoneMobs = new Set(Object.keys(this.gm.zones));
    for (const t of [...zoneMobs]) for (const x of minionTypesOf(t)) zoneMobs.add(x);   // ลูกน้องที่บอสเรียก (ผีพราย/พระคุ้มกาย) ไม่อยู่ใน spawns
    for (const { name, part } of sheetList(zoneMobs)) {
      const data = this.cache.json.get(`sheet_${name}${part ? `_${part}` : ""}`) as SheetMeta | undefined;
      if (data) this.buildSheetAnims(name, part, data);
    }
  }

  private buildSheetAnims(name: string, part: string, data: SheetMeta) {
    if (!part) this.sheets.set(name, { name, ...data });
    for (const [anim, a] of Object.entries(data.animations)) {
      const key = `${name}_${anim}`;
      const old = this.anims.get(key);
      if (old && old.frames.length) continue;
      if (old) this.anims.remove(key);   // ท่าที่สร้างไว้ตอนภาพยังโหลดไม่เสร็จ (เน็ตหลุดกลางโหลดแล้วต่อใหม่) = ไม่มีเฟรม · เล่นแล้วพังทุกเฟรมจนตัวละครค้าง (OBT 2026-11-02) → สร้างใหม่
      const frames = a.frames.map((f) => ({ key: `${name}_${f.replace(/\.png$/, "")}` })).filter((f) => this.textures.exists(f.key));
      if (!frames.length) continue;   // ภาพยังไม่มา: ยังไม่สร้าง (โหลดเสร็จแล้วเรียกใหม่)
      this.anims.create({
        key,
        frames,
        frameRate: 1000 / a.frameMs,
        repeat: a.loop ? -1 : 0,
      });
      const an = a.anchor ?? data.anchor;
      this.animOrigin.set(key, [an.x / (a.frameWidth ?? data.frameWidth), an.y / (a.frameHeight ?? data.frameHeight)]);
    }
  }

  // ---------- โหลดภาพมอนตามต้องการ (แทนสไลม์ชมพู "poring" ภาพสำรอง) ----------
  /** มอนที่ client หาภาพ/ข้อมูลไม่เจอ (รหัสมอน → เหตุผล) — รายงานใน console และ window.__missingMobs */
  readonly missingMobs = new Map<string, string>();
  private sheetState = new Map<string, "loading" | "failed">();
  /** มอนที่รอภาพ: ชื่อ sheet → (id → ข้อมูล entity ตอนเข้าจอ) · โหลดเสร็จแล้วสร้างตัวใหม่ */
  private waitingMobs = new Map<string, Map<string, EntityState>>();

  private reportMissingMob(type: string, why: string) {
    if (this.missingMobs.has(type)) return;
    this.missingMobs.set(type, why);
    console.warn(`[มอน] ${type}: ${why}`);
    (window as unknown as { __missingMobs?: Record<string, string> }).__missingMobs = Object.fromEntries(this.missingMobs);
  }

  /** สร้างตัวที่รอภาพใหม่ (โหลดเสร็จ/ล้มเหลวแล้ว): ใช้ตำแหน่ง/เลือดล่าสุดของตัวที่ซ่อนอยู่ */
  private rebuildWaiting(name: string) {
    const w = this.waitingMobs.get(name);
    this.waitingMobs.delete(name);
    for (const e of w?.values() ?? []) {
      const v = this.views.get(e.id);
      if (v) this.addView({ ...e, x: Math.floor(v.c.x / TILE), y: Math.floor(v.c.y / TILE), hp: v.hp, maxHp: v.maxHp, path: v.path, moveMs: v.moveMs, dead: v.dead });
    }
  }

  /** โหลด sheet ของมอนถ้ายังไม่มี (เช่น มอนนอกรายการเกิดของแมพ หรือโหลดตอนเข้าแมพล้ม) · ล้ม = ลองใหม่ 2 ครั้ง (ต่อท้าย ?r=n กันแคชของคำตอบเสีย) แล้วรายงาน */
  private ensureSheet(name: string, attempt = 0) {
    if (this.sheets.has(name) || (attempt === 0 && this.sheetState.has(name))) return;
    this.sheetState.set(name, "loading");
    const parts = new Set([""]);
    for (const d of Object.values(MOBS)) if (d.sheet === name) for (const pt of d.sheetParts ?? []) parts.add(pt);
    const bust = attempt ? `?r=${attempt}` : "";
    const keys = new Map<string, string>();   // key ของ json → part
    for (const part of parts) {
      const key = `sheet_${name}${part ? `_${part}` : ""}`;
      keys.set(key, part);
      if (this.cache.json.exists(key)) continue;
      const dir = `sprites/monsters/${name}${part ? `/${part}` : ""}`;
      this.load.once(`filecomplete-json-${key}`, (_k: string, _t: string, data: SheetMeta) => {
        for (const a of Object.values(data.animations))
          for (const f of a.frames) { const k = `${name}_${f.replace(/\.png$/, "")}`; if (!this.textures.exists(k)) packedImage(this, k, `${dir}/${f}${bust}`); }   // ผีที่เรียก: แผ่นรวม (client/src/atlasLoader.ts)
      });
      this.load.json(key, `${dir}/sheet.json${bust}`);
    }
    const done = () => {
      if (!this.sys.isActive()) return;   // ฉากถูกปิด/รีสตาร์ตระหว่างโหลด
      let ok = true;
      for (const key of keys.keys()) {
        const data = this.cache.json.get(key) as SheetMeta | undefined;
        if (!data) { ok = false; continue; }
        for (const a of Object.values(data.animations)) for (const f of a.frames) if (!this.textures.exists(`${name}_${f.replace(/\.png$/, "")}`)) ok = false;
      }
      if (ok) {
        for (const [key, part] of keys) this.buildSheetAnims(name, part, this.cache.json.get(key) as SheetMeta);
        this.sheetState.delete(name);
        this.rebuildWaiting(name);
        return;
      }
      for (const key of keys.keys()) if (!this.cache.json.exists(key)) this.cache.json.remove(key);
      if (attempt < 2) { this.time.delayedCall(1200 * (attempt + 1), () => this.ensureSheet(name, attempt + 1)); return; }
      this.sheetState.set(name, "failed");
      for (const [t, d] of Object.entries(MOBS)) if (d.sheet === name) this.reportMissingMob(t, `โหลดภาพ sprites/monsters/${name} ไม่สำเร็จหลังลอง 3 ครั้ง`);
      this.rebuildWaiting(name);
    };
    this.load.once(Phaser.Loader.Events.COMPLETE, done);
    if (!this.load.isLoading()) this.load.start();
  }

  // ---------- บอสถ้ำกระจกมายา (mirror_boss): ตัวแทนให้โมดูลเอฟเฟกต์ bossFx ----------
  private bossCtx: BossFxCtx | null = null;
  /** ร่างล่าสุดที่ server บอกของบอสแต่ละตัว (สร้างตัวใหม่ตอนเข้าจอ = ใส่ร่างเดิมกลับ) */
  private bossFormOf = new Map<string, number>();

  private bossFxCtx(): BossFxCtx {
    return this.bossCtx ??= {
      actor: (id) => this.bossActor(id),
      isMe: (id) => id === this.me,
      floatText: (x, y, t, c, ms) => this.floatText(x, y, t, c, ms),
      playerPos: (id) => { const v = this.views.get(id); return v ? { x: v.c.x, y: v.c.y } : null; },
      hurt: (m) => {   // ผู้เล่นโดนสกิลบอส (server ตัดสิน): เลือด + ตัวเลข + ท่าโดนตี
        const dst = this.views.get(m.id);
        if (!dst) return;
        dst.hp = m.hp; this.drawHp(dst);
        if (m.id === this.me) this.lastHurtAt = this.time.now;
        if (this.fastForward()) return;
        this.floatDamage(dst, m.dmg, false);
        if (dst.kind === "player" && dst.sprite) this.playHurt(dst);
      },
      setForm: (m) => this.applyBossForm(m),
    };
  }

  /** มองบอสเป็น BossActor: เอฟเฟกต์อ่านตำแหน่ง/ขนาด และสั่งเฟรมท่าตีผ่านตัวนี้ (ไม่แตะ View ตรง ๆ) */
  private bossActor(id: string): BossActor | null {
    const v = this.views.get(id);
    if (!v || !isBossVis(v.mobType) || !v.sheet) return null;
    const f = () => bossForm(v.bossForm ?? 0, v.mobType), key = () => `${v.sheet}_${v.bossAtk && this.anims.exists(`${v.sheet}_${v.bossAtk}`) ? v.bossAtk : f().attackAnim}`;   // bossAtk = ท่าที่สกิลเลือก (บอสเสือ)
    return {
      get x() { return v.c.x; }, get y() { return v.c.y; },
      get height() { return v.body.height * f().scale; },
      sprite: v.body, get baseScale() { return f().scale; },
      attackFrames: () => this.anims.get(key())?.frames.length ?? 0,
      impactFrame: () => f().impactFrame,
      setAttackFrame: (i) => {
        if (!v.body.active) return;
        v.pose = "attack"; v.bob?.pause(); v.body.y = 8; v.body.stop();
        const o = this.animOrigin.get(key());
        if (o) v.body.setOrigin(o[0], o[1]);
        const fr = this.anims.get(key())?.frames[i];   // ท่าที่สกิลเลือก (บอสโลก r1–r6) · เดิมหยิบภาพจากท่าตีธรรมดาเสมอ ท่าสกิลจึงไม่ขึ้น (2026-10-26)
        if (fr) v.body.setTexture(fr.textureKey, fr.textureFrame); else v.body.setTexture(`${v.sheet}_${f().attackAnim}_${i}`);
      },
      endAttack: () => { v.bossAtk = undefined; if (v.pose === "attack") { v.pose = ""; this.updatePose(v); } },
      setAttackAnim: (anim) => { v.bossAtk = anim ?? undefined; },
      hit: () => {
        if (!v.body.active || !this.anims.exists(`${v.sheet}_hit`)) return;
        v.pose = "hit"; v.bob?.pause(); v.body.y = 8;
        const hk = this.playSheet(v, "hit");
        v.body.once(Phaser.Animations.Events.ANIMATION_COMPLETE_KEY + hk, () => { v.pose = ""; this.updatePose(v); });
      },
    };
  }

  /** boss_form: สลับสไปรต์เป็นร่างใหม่ + เลือดเต็มของร่างนั้น (ภาพร่าง 2–3 โหลดตามต้องการ แล้วค่อยสลับ) */
  private applyBossForm(m: Extract<ServerMsg, { t: "boss_form" }>) {
    this.bossFormOf.set(m.boss, m.form);
    const v = this.views.get(m.boss);
    if (!v || !isBossVis(v.mobType)) return;
    v.maxHp = m.maxHp; v.hp = m.hp; this.drawHp(v);
    this.setBossSheet(v, m.form);
  }
  private setBossSheet(v: View, form: number, tries = 0) {
    const f = bossForm(form, v.mobType), sheet = this.sheets.get(f.sheet);
    if (!sheet) {   // ยังโหลดภาพร่างนี้ไม่เสร็จ: สั่งโหลดแล้วลองใหม่ (สูงสุด ~10 วิ)
      this.ensureSheet(f.sheet);
      if (tries < 40 && this.views.get(v.id) === v) this.time.delayedCall(250, () => this.setBossSheet(v, form, tries + 1));
      return;
    }
    v.bossForm = form; v.sheet = f.sheet; v.pose = "";
    v.body.setScale(f.scale);
    v.topY = 8 - sheet.anchor.y * f.scale;
    this.updatePose(v);
    this.drawHp(v);
  }

  /** เล่นท่าของมอนจาก sheet โดยตั้งจุดยึดเท้าตามชุดของท่านั้น (แต่ละชุดขนาดเฟรมไม่เท่ากัน) · คืน key ที่เล่น (ใช้รอท่าจบ)
   *  sheet ที่มีท่าแยกทิศ (`<ท่า>@<ทิศ>` เช่น walk@SE · ผีที่หมอผีเรียก) = เล่นท่าตามทิศที่หัน · ไม่มี = ท่าเดิม (หันเข้ากล้อง) */
  private playSheet(v: View, anim: string): string {
    const dk = `${v.sheet}_${anim}@${DIR_CODE[v.dir] ?? "S"}`;
    const key = this.anims.exists(dk) ? dk : `${v.sheet}_${anim}`;
    const o = this.animOrigin.get(key);
    if (o) v.body.setOrigin(o[0], o[1]);
    if (!this.anims.get(key)?.frames.length) return key;   // ท่าไม่มี/ยังไม่มีเฟรม = ไม่เล่น (เดิมพังทุกเฟรม ตัวละครค้าง · OBT 2026-11-02)
    v.body.play(key, true);
    return key;
  }

  /** หน้าเว็บถูกซ่อน (สลับแท็บ/ออกจากแอป) — ข้อความที่รับตอนนี้ปรับสถานะทันที ข้ามภาพที่เล่นตามเวลา (Phaser หยุดเดินเฟรม) */
  /** ปีกคริสตัลจันทรา + ออร่าฟ้า (ซื้อในร้านทอง): เปิด/ปิดบนตัวละครนี้ · คนที่มีปีกอสูร/ออร่าม่วงตามชื่ออยู่แล้วไม่ทับ */
  private setWing(v: View, kind: string | null) {
    if (v.kind !== "player") return;
    if (v.wingKind === kind) return;
    if ((this.wbLean || this.gsLean) && v.id !== this.me) { v.wingKind = kind; return; }   // มือถือในลานบอสโลก / ศึกชิงเมือง (lowFx): ไม่โหลด/สร้างปีกของคนอื่น (ไม่ได้วาดอยู่แล้ว)
    v.wingKind = kind;   // สลับแบบ = ทำลายของเดิมก่อนสร้างใหม่ (ปีกอสูรของ GM/ออร่าม่วงไม่แตะ)
    // ปีกอสูรของ GM เก็บไว้ · ปีกอื่น (รวมปีกกาชาที่โหลดเสร็จก่อนปีกอสูร) ลบทิ้งเสมอ (บั๊ก 2026-10-21: ถอดปีกกาชาแล้วภาพค้าง)
    if (v.wings && (!hasDemonWings(v.name) || v.wings instanceof GachaWings || v.wings instanceof HwWings || v.wings instanceof V2Wings || v.wings instanceof SpWings || v.wings instanceof Sw2Wings)) { v.wings.destroy(); v.wings = null; }
    if (v.aura instanceof BlueAura) { v.aura.destroy(); v.aura = null; }
    if (!kind) {
      if (hasDemonWings(v.name) && !v.wings) ensureWingSheet(this, () => { if (this.views.get(v.id) === v && !v.wings && !v.wingKind && v.body.active) v.wings = new CostumeWings(this, v.inner, v.body); });   // ถอดปีก = กลับเป็นปีกอสูรของ GM
      return;
    }
    if (isHwWingKind(kind)) {   // ปีกฮาโลวีน: ภาพ 4 มุม + แสง/ประกายแบบหน้าลองใส่ (hwWings.ts · เอฟเฟกต์ปิดในโหมดประหยัด)
      if (!v.wings) ensureHwWing(this, kind, () => { if (this.views.get(v.id) === v && v.wingKind === kind && !v.wings && v.body.active) v.wings = new HwWings(this, v.inner, v.body, kind, !liteOn(), v.id === this.me); });   // ปีกคนอื่น: ไม่มีเส้นเรือง shader (คนเยอะ FPS ตก)
      return;
    }
    if (isSpwKind(kind)) {   // ปีก Siam Pass 6 สี (spassWings.ts · 2026-11-03): ปีกนิ่ง + เอฟเฟกต์บนตัวปีก ภาพเอฟเฟกต์ใช้ร่วมต่อสี · โหมดประหยัดไม่มีเอฟเฟกต์
      if (!v.wings) ensureSpWing(this, kind, () => { if (this.views.get(v.id) === v && v.wingKind === kind && !v.wings && v.body.active) v.wings = new SpWings(this, v.inner, v.body, kind, !liteOn()); });
      return;
    }
    if (isSw2Kind(kind)) {   // ปีกสายน้ำ Siam Pass ฤดู 2 (spassWings2.ts): ปีกนิ่ง + ออร่า/แสง/น้ำ · คนเยอะ = ปีกคนอื่นไม่มีน้ำ · โหมดประหยัดไม่มีเอฟเฟกต์
      if (!v.wings) ensureSw2Wing(this, kind, () => { if (this.views.get(v.id) === v && v.wingKind === kind && !v.wings && v.body.active) v.wings = new Sw2Wings(this, v.inner, v.body, kind, !liteOn(), v.id === this.me, () => this.playerViewCount() > SW2_CROWD); });
      return;
    }
    if (isV2WingKind(kind)) {   // ปีกกาชาชุด v2 (2026-11-01): ปีกนิ่ง + เรืองขอบ + แถบแสง + อนุภาคตามธีม (v2Wings.ts · ปีกคนอื่นอนุภาคน้อย · โหมดประหยัดไม่มีเอฟเฟกต์)
      if (!v.wings) ensureV2Wing(this, kind, () => { if (this.views.get(v.id) === v && v.wingKind === kind && !v.wings && v.body.active) v.wings = new V2Wings(this, v.inner, v.body, kind, !liteOn(), v.id === this.me); });
      return;
    }
    if (isGachaWingKind(kind)) {   // ปีกกาชา: ภาพนิ่งกระพือ 8 เฟรม ไม่มีออร่า (ปีกอสูรของ GM ยังอยู่ = ไม่ซ้อน)
      if (!v.wings) ensureGachaWing(this, kind, () => { if (this.views.get(v.id) === v && v.wingKind === kind && !v.wings && v.body.active) v.wings = new GachaWings(this, v.inner, v.body, kind, !liteOn() && v.id === this.me); });   // ปีกบอสโลก: แสงเรือง shader เฉพาะปีกของเรา (ปีกคนอื่นเรืองด้วย = คนเยอะ FPS ตกหนัก · 2026-11-01)
      return;
    }
    if (kind !== "crystal" && kind !== "angel" && kind !== "phoenix") return;   // ปีกชนิดที่หน้านี้ไม่รู้จัก (หน้าเว็บเก่ากว่าเซิร์ฟ) = ไม่วาด · เดิมพังทั้งตัวละคร (welcome:addView:player "sheet" · OBT 2026-11-01)
    const wk = kind as "crystal" | "angel" | "phoenix";
    if (!v.wings) ensureWingSheet(this, () => { if (this.views.get(v.id) === v && v.wingKind === kind && !v.wings && v.body.active) v.wings = new CostumeWings(this, v.inner, v.body, wk); }, wk);
    if (!v.aura && v.body.active) v.aura = new BlueAura(this, v.inner, v.body, wk);
  }
  /** สกินอาวุธ (ร้านทอง): ใส่/ถอดบนตัวละครนี้ · เอฟเฟกต์ที่อาวุธวาดทุกเฟรมใน updateFrame (ต้องเป็นสไปรต์อาชีพที่มีมาสก์อาวุธ) */
  private setWeaponSkin(v: View, kind: WeaponSkinKind | null) {
    if (v.kind !== "player" || v.wskinKind === kind) return;
    v.wskinKind = kind;
    if ((this.wbLean || this.gsLean) && v.id !== this.me) return;   // มือถือในลานบอสโลก / ศึกชิงเมือง (lowFx): ไม่สร้างเอฟเฟกต์สกินอาวุธของคนอื่น
    v.wsk?.destroy();
    v.wsk = kind ? new WeaponSkinLayer(this, v.inner, kind) : null;
  }
  /** มาสก์อาวุธของแผ่นสไปรต์อาชีพที่ตัวนี้ใช้ (tools/make_weapon_masks.py) · ไม่ใช่สไปรต์อาชีพ = null */
  private wmaskUrlOf(v: View): string | null { return v.cls ? v.cls.cfg.sheet.replace(/\.png$/, "-wmask.png") : null; }
  private fastForward(): boolean { return skipVisuals(document.hidden || screenResting() || frameStalled(performance.now(), this.lastFrameAt, VISFIX), VISFIX); }   // พักจอ = เหมือนแท็บถูกซ่อน (ข้ามงานภาพ) · เฟรมไม่เดินเกิน 1 วิ (แท็บแช่แข็ง/เบราว์เซอร์ในแอปที่ไม่บอกว่าซ่อน) = เหมือนกัน
  /** performance.now() ของเฟรมล่าสุด (update) · 0 = ยังไม่มีเฟรม */
  private lastFrameAt = 0;
  /** ออกจากพักจอ: ตัวที่มี path ค้างวาร์ปไปปลายทาง (เหมือนกลับมาเห็นหน้าเว็บ) */
  syncAfterRest() { this.onVisible(); }
  /** ตั้งค่า "ซ่อนผู้เล่นอื่น": เอฟเฟกต์/สกิล/ตัวเลขที่เกิดจากผู้เล่นคนอื่นไม่ต้องวาด (เลือดมอนยังอัปเดตตามจริง) */
  private othersQuiet(src: string | undefined): boolean {
    const sv = src ? this.views.get(src) : undefined;
    if (sv?.ally && sv.ally !== this.me) return hideOthersOn() || hideOthersFxOn() || this.wbLean || this.crowdLean.has(sv.ally);   // ผี/กุมารของคนอื่น = เอฟเฟกต์สกิลของเจ้าของ (ผู้เล่นแจ้ง 2026-11-04 "กุมารเบ่งกล้ามยิงลำแสงจนเฟรมดิ่ง")
    return !!src && src !== this.me && (hideOthersOn() || hideOthersFxOn() || this.wbLean || this.crowdLean.has(src)) && sv?.kind === "player";
  }   // มือถือในลานบอสโลก (wbLean): ไม่วาดท่า/สกิล/เลขดาเมจของคนอื่นเลย (iOS แครชเพราะหน่วยความจำ · 139/324 แครช iOS 48 ชม. อยู่ในลานบอสโลก · ตรวจ 2026-10-25)

  /** กลับมาเห็นหน้าเว็บ: ซิงก์สถานะล่าสุดที่รับไว้ — ตัวที่ยังมี path ค้างวาร์ปไปปลายทางเลย (ไม่เดินไล่เวลาที่หายไป) */
  private onVisible = () => {
    if (!VISFIX || document.hidden) return;
    for (const v of this.views.values()) {
      if (v.dash || !v.path.length) continue;
      const end = v.path[v.path.length - 1];
      v.c.setPosition(center(end.x), center(end.y));
      v.path = []; v.wp = null;
    }
  };

  create() {
    let coarse = false; try { coarse = matchMedia("(pointer: coarse)").matches; } catch { /* ไม่มี matchMedia */ }
    this.wbLean = coarse && isWbMap(this.gm.id);   // มือถือในลานบอสโลก: โหมดเบา (ฉากใหม่ทุกครั้งที่เข้าแมพ = คิดใหม่)
    setBossFxForceLow(this.wbLean);
    this.gsLean = isGsMap(this.gm.id);   // ศึกชิงเมือง: ทุกเครื่อง (มือถือ 20 คนต้องลื่น)
    this.siege = null; this.gsLast = null; this.gsNumAt.clear();
    if (!this.gsLean && this.textures.exists("gs_obj_gate_0")) {   // ออกจากสนามศึก: ล้างภาพวัตถุ/เอฟเฟกต์ศึก (~50 MB หน่วยความจำ GPU · siege/siegeWorld.ts โหลดใหม่ตอนเข้าครั้งหน้า)
      for (const k of this.textures.getTextureKeys()) if (k.startsWith("gs_obj_") || k.startsWith("gs_fx_")) { if (this.anims.exists(k)) this.anims.remove(k); if (this.anims.exists(`${k}_hold`)) this.anims.remove(`${k}_hold`); this.textures.remove(k); }
    }
    {   // มือถือในลานบอสโลก: จำกัด 30 FPS (ผู้เล่นแจ้ง 2026-10-27 FPS 1 ปิง 999 ตอนบอสพญานาค) · ออกจากลาน = กลับค่าเดิม (ค่าจากตั้งค่า/โหมดประหยัด)
      const lp = this.game.loop as unknown as { fpsLimit: number; hasFpsLimit: boolean; _limitRate: number };
      GameScene.fpsBase ??= lp.fpsLimit;
      const lim = this.wbLean ? (GameScene.fpsBase > 0 ? Math.min(GameScene.fpsBase, 30) : 30) : GameScene.fpsBase;
      setBaseFps(this.game, lim);   // มือถือไม่ได้แตะจอ 30 วิ: จำกัดต่ำกว่านี้อีก (ui/mobileHeat.ts)
    }
    {   // รายชื่อปาร์ตี้เปลี่ยน (chat.ts → setPartyNames): ป้ายชื่อเพื่อนร่วมปาร์ตี้ไม่โดนตั้งค่า "ซ่อนชื่อผู้เล่นอื่น"
      const onParty = () => { for (const v of this.views.values()) if (v.kind === "player" && v.lbl) v.lbl.party = partyNames.has(v.name); };
      window.addEventListener("party-names-change", onParty);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => window.removeEventListener("party-names-change", onParty));
    }
    this.lastFrameAt = 0;   // ฉากเริ่มใหม่ (วาป): เวลาโหลดแมพไม่นับเป็นเฟรมค้าง
    if (VISFIX) {
      document.addEventListener("visibilitychange", this.onVisible);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => document.removeEventListener("visibilitychange", this.onVisible));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.mobBlinkTok.clear());   // เปลี่ยนแมพ: ไม่พา token หายตัวข้ามแมพ
    }
    smoothGems(this);   // ลูกแก้วธาตุใช้ตัวกรองเรียบ (เกมตั้ง pixelArt = nearest จึงหยัก)
    const wskinHook: WskinCharHook = (id, ctx, frame, x, y, mask, dt) => { try { this.views.get(id)?.wsk?.drawSkill(ctx, frame, x, y, mask, dt); } catch (e) { console.error("wskin.skill", e); } };
    (globalThis as { __wskinCharHook?: WskinCharHook }).__wskinCharHook = wskinHook;   // ท่าสกิลที่วาดตัวละครเอง (classSprites/skillVfx.ts) → เอฟเฟกต์สกินอาวุธยังติดอาวุธ
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { const g = globalThis as { __wskinCharHook?: WskinCharHook }; if (g.__wskinCharHook === wskinHook) delete g.__wskinCharHook; });
    this.makeTextures();
    this.makeSheetAnims();
    this.pets = new PetLayer(this, this.labels, (tx, ty) => this.gm.isWalkable(tx, ty)); this.pets.setShowOthers(this.petShowOthers);
    (window as unknown as Record<string, unknown>).__petDebug = () => ({ me: this.me, layer: this.pets?.debug(), views: this.views.size });
    for (const name of FX_NAMES) {
      const d = this.cache.json.get(`fxsheet_${name}`) as { frames: string[]; frameMs: number; durations?: number[] } | undefined;
      if (!d) continue;
      // เวลาต่อเฟรมไม่เท่ากัน (durations): Phaser บวก duration เพิ่มจาก msPerFrame จึงตั้ง frameRate 1000 (1 ms) แล้วใส่ที่เหลือ
      if (d.durations) this.anims.create({ key: `fx_${name}`, frameRate: 1000, repeat: 0,
        frames: d.frames.map((_, i) => ({ key: `fx_${name}_${i}`, duration: d.durations![i] - 1 })) });
      else this.anims.create({ key: `fx_${name}`, frames: d.frames.map((_, i) => ({ key: `fx_${name}_${i}` })), frameRate: 1000 / d.frameMs, repeat: 0 });
    }
    this.drawMap();
    this.drawNpcs();
    {   // ศึกชิงเมือง: วัตถุสนาม (ประตู/ป้อม/ศิลา/เอฟเฟกต์) โหลดเฉพาะแมพ guildwar-1 · ป้ายเจ้าเมืองในเมืองหลัก · แจ้ง UI ว่าเข้าแมพไหน (gs-map detail = รหัสแมพ)
      const mid = this.gm.id;
      if (isGsMap(mid)) void import("./siege/siegeWorld").then((mod) => {
        if (!this.sys.isActive() || this.gm.id !== mid || this.siege) return;
        const w = new mod.SiegeWorld(this, { targetId: () => this.targetId, quiet: () => this.fastForward() }, ASSET_Q);
        this.siege = w;
        if (this.gsLast) w.onState(this.gsLast);
        for (const v of this.views.values()) if (v.gsKind) w.bind(v.id, v.gsKind, v.hp, v.maxHp);
      }).catch((e) => console.error("siegeWorld", e));
      else if (mid === "nakhon-suwan") void import("./siege/citySign").then((mod) => { if (this.sys.isActive() && this.gm.id === mid) mod.mountCitySign(this, ASSET_Q); }).catch((e) => console.error("citySign", e));
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { this.siege?.destroy(); this.siege = null; });
      document.dispatchEvent(new CustomEvent("gs-map", { detail: mid }));
    }
    { const onEnd = (id: string, dx: number) => this.landBlink(id, dx); this.events.on("skill-vfx-end", onEnd); this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { this.events.off("skill-vfx-end", onEnd); this.blinkLand.clear(); this.bossTimers.clear(); }); }   // สกิลพุ่ง: จบท่าแล้ววางตัวที่จุดลง
    // เช้า-ค่ำ (day_phaser.js ผู้ใช้ 2026-10-19) · ห้องหอคอย/ดันเจี้ยนเป็นในร่ม ไม่ใช้ · ตะเกียงในแมพมีแสงตอนกลางคืน
    if (DAY_NIGHT_ENABLED && !isDungeonMap(this.gm.id) && this.gm.id !== "tower") {
      this.dayNight = initDayNight(this, this.gm.W * TILE, this.gm.H * TILE, this.gm.props.filter((p) => /lantern|lamp|torch|ตะเกียง/.test(p.kind)).map((p) => ({ x: p.px, y: p.py - 24 })), this.propImgs);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { this.dayNight?.destroy(); this.dayNight = null; });
    }
    {   // แมพมีชีวิต (ambient/ · ตั้งค่า เอฟเฟกต์แมพ ปิด/ต่ำ/สูง ui/mapFxPref.ts) · เปลี่ยนค่ากลางแมพ = สร้างชั้นใหม่ทันที (เงาทอดอบลงพื้นแล้ว เปลี่ยนตอนเข้าแมพครั้งหน้า)
      this.ambient = null;
      this.syncAmbient();
      const onFx = () => this.syncAmbient();
      const evs = ["map-fx-change", "gfx-pref-change", "lite-change", "reduce-motion-change"];
      for (const ev of evs) window.addEventListener(ev, onFx);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { for (const ev of evs) window.removeEventListener(ev, onFx); this.ambient?.destroy(); this.ambient = null; });
    }

    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.gm.W * TILE, this.gm.H * TILE);
    // ไม่ปัดตำแหน่งกล้องเป็นพิกเซลโลก: ปัดแล้วตัวละครแกว่ง 0–1 px (2 px จอตอนซูม 2) เทียบกลางจอทุกก้าวที่เดิน ทั้งที่วัตถุยังถูกปัดเป็นพิกเซลจอตาม roundPixels ของ pixelArt อยู่
    cam.setRoundPixels(false);
    this.fitZoom();
    if (!this.resizeBound) { this.resizeBound = true; this.scale.on("resize", () => this.fitZoom()); }

    this.targetRing = this.add.image(0, 0, "ring").setVisible(false);
    this.tapMarker = this.add.image(0, 0, "marker_cell").setVisible(false).setDepth(1);
    // ลูกศรนำทาง: สไปรท์ 8 ทิศ (เลือกเฟรมตามมุม ไม่ใช้ setRotation เพื่อไม่ให้ภาพพิกเซลหมุนแล้วหยัก)
    this.guideArrow = this.add.sprite(0, 0, "guide_arrow_gold", 0).setDepth(90002).setVisible(false);

    this.input.on("pointerdown", this.onTap, this);
    this.input.on("pointermove", this.updateCursor, this);   // เคอร์เซอร์เกมตามสิ่งที่ชี้ (ui/gameCursors.ts)
    if (!this.cursorBound) { this.cursorBound = true; window.addEventListener("game-cursor-change", () => { this.curKind = ""; this.updateCursor(this.input.activePointer, true); }); }
    this.curKind = ""; this.updateCursor(this.input.activePointer, true);
    this.input.on("pointermove", this.onAimMove, this);
    this.input.keyboard?.on("keydown-ESC", () => this.endAim());
    this.autoBtn.onclick = () => { this.onUserControl?.(); this.net.send({ t: "auto", on: !this.autoOn }); };
    // คีย์ลัด Z (แป้นไทย ผ) = กดปุ่ม AUTO (ผู้ใช้สั่ง 2026-10-22) · ไม่ทำงานตอนพิมพ์ในช่องข้อความ/กดพร้อม Ctrl Alt
    this.autoBtn.title = "AUTO (Z)";
    const onAutoKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || (e.key !== "z" && e.key !== "Z" && e.key !== "ผ")) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
      if (!this.autoBtn.getClientRects().length) return;   // ปุ่มซ่อนอยู่ (display:none) = ไม่ทำ · ไม่ใช้ offsetParent (ปุ่ม position:fixed ได้ null เสมอ)
      this.autoBtn.click();
    };
    window.addEventListener("keydown", onAutoKey);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => window.removeEventListener("keydown", onAutoKey));

    this.input.on("wheel", (_p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => this.onWheel(dy));
    const mine = this.net;
    mine.listen((m) => { if (this.net === mine) this.onMsg(m); });   // ข้อความจากการเชื่อมต่อที่ถูกแทนที่แล้ว (แมพเก่า) ถูกทิ้ง
    this.onMapReady?.(this.gm.id, this.gm.name);
    this.onBotMap?.(this.gm.id);
    this.loadLateActionFrames();
    if (this.gm.id === PUROI_DUNGEON_ID) ensurePuroiFx(this);
    if (this.gm.id === CHALAWAN_DUNGEON_ID) ensureChalawanFx(this);
    if (this.gm.id === ANODAT_DUNGEON_ID) ensureMakaraFx(this);   // สระอโนดาต: ภาพเอฟเฟกต์สกิลพญามกรบัว   // ลานชาละวัน: โหลดภาพเอฟเฟกต์สกิลบอส   // ลานปู่ร้อยพระ: โหลดภาพเอฟเฟกต์สกิลบอสหลังฉากพร้อม (ระหว่างนับ 3 2 1)
  }

  /** ซูมที่ผู้เล่นเลือกด้วยลูกกลิ้งเมาส์ (จำนวนเต็มเท่านั้น ให้พิกเซลอาร์ตคม) · null = ซูมอัตโนมัติตามขนาดจอ · จำไว้ใน localStorage */
  private userZoom: number | null = (() => { try { const v = Number(localStorage.getItem("zoomLevel")); return v > 0 && v <= ZOOM_MAX ? v : null; } catch { return null; } })();

  /** ซูมต่ำสุดตอนนี้ (หน่วย CSS): ทำให้ภาพแมพเต็มจอพอดี = max(กว้างจอ/กว้างแมพ, สูงจอ/สูงแมพ) · คำนวณใหม่ทุกครั้งที่ใช้ (เปลี่ยนแมพ/ขนาดจอ) */
  private minZoom(): number {
    return minZoomFor(this.scale.width / DPR_K, this.scale.height / DPR_K, this.gm.W * TILE, this.gm.H * TILE, ZOOM_MAX);
  }

  private fitZoom() {
    const s = Math.min(this.scale.width, this.scale.height) / DPR_K;   // พิกเซล CSS (hidpi: เกมวัดเป็นพิกเซลอุปกรณ์)
    this.zoomTarget = null; this.zoomVel = 0;
    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.gm.W * TILE, this.gm.H * TILE);   // ขอบเขตกล้องตรงแมพที่แสดงอยู่เสมอ (เปลี่ยนแมพ/ขนาดจอ)
    const compact = compactHudActive(location.search, compactHudPhone()) ? COMPACT_ZOOM_OUT : 0;   // ?compacthud มือถือ: ซูมออกหนึ่งขั้นจากค่าอัตโนมัติ (ค่าที่ผู้เล่นตั้งเองไม่ถูกแตะ)
    cam.setZoom(clampZoom(this.userZoom ?? ((s < 520 ? 1.25 : 2) - compact), this.minZoom(), ZOOM_MAX) * DPR_K);   // ค่าที่บันทึกไว้/ค่าอัตโนมัติ ถูกบีบไม่ให้ไกลกว่าแมพเต็มจอ
    this.refreshMarkScale();
  }

  /** หน้าตั้งค่า: ซูมเข้า (1) / ออก (-1) หนึ่งขั้นเท่ากับเลื่อนลูกกลิ้งหนึ่งนิ้ว */
  zoomBy(dir: 1 | -1) { this.onWheel(-dir * 100); }
  /** หน้าตั้งค่า: กลับไปซูมอัตโนมัติตามขนาดจอ */
  resetZoom() { this.userZoom = null; try { localStorage.removeItem("zoomLevel"); } catch { /* ignore */ } this.fitZoom(); }
  /** ข้อความซูมปัจจุบัน */
  zoomLabel() { return this.userZoom === null ? "อัตโนมัติ" : `${this.userZoom.toFixed(2)}×`; }

  /** ลูกกลิ้งเมาส์: เลื่อนขึ้น = ซูมเข้า เลื่อนลง = ซูมออก ตามสัดส่วนที่เลื่อน (ละเอียดตามลูกกลิ้ง) ไหลเข้าหาเป้าอย่างนุ่ม */
  private onWheel(dy: number) {
    if (!dy) return;
    const cur = (this.zoomTarget ?? this.cameras.main.zoom) / DPR_K;   // ขณะกำลังไหลอยู่ นับต่อจากเป้าหมาย (หน่วย CSS)
    const next = clampZoom(Math.round((cur - Math.max(-300, Math.min(300, dy)) / 100 * ZOOM_PER_NOTCH) * 100) / 100, this.minZoom(), ZOOM_MAX);
    if (next === cur) return;
    this.userZoom = next;
    try { localStorage.setItem("zoomLevel", String(next)); } catch { /* ไม่มีที่เก็บ = ใช้แค่รอบนี้ */ }
    this.zoomTarget = next * DPR_K;
  }

  /** เป้าหมายซูมที่กำลังไหลเข้าหา (null = อยู่นิ่ง) · ถึงแล้วจึงตั้งค่าจริงและคำนวณสเกลป้ายใหม่ (ระหว่างไหล ป้ายขยับตามเอง) */
  private zoomTarget: number | null = null;
  private zoomVel = 0;
  /** ไหลแบบสปริงหน่วงพอดี (SmoothDamp): เริ่มช้า เร่ง แล้วชะลอเข้าเป้า ไม่กระตุกตอนเริ่ม/จบ · ZOOM_SMOOTH_S = เวลาไหล (วินาที ยิ่งมากยิ่งนุ่ม/ช้า) */
  private stepZoom(dt: number) {
    if (this.zoomTarget === null) return;
    const cam = this.cameras.main, h = Math.min(dt, 50) / 1000, w = 2 / ZOOM_SMOOTH_S, x = w * h;
    const e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
    const ch = cam.zoom - this.zoomTarget, tmp = (this.zoomVel + w * ch) * h;
    this.zoomVel = (this.zoomVel - w * tmp) * e;
    const z = this.zoomTarget + (ch + tmp) * e;
    if (Math.abs(z - this.zoomTarget) < 0.003 && Math.abs(this.zoomVel) < 0.02) { cam.setZoom(this.zoomTarget); this.zoomTarget = null; this.zoomVel = 0; this.refreshMarkScale(); return; }
    cam.setZoom(z);
  }

  // ---------- input ----------

  private onTap(pointer: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) {
    if (joyOwns(pointer.event && (pointer.event as PointerEvent).pointerId)) return;   // นิ้วนี้กำลังเป็นจอยล่องหน ไม่ใช่การแตะเดิน
    if (this.myDashing()) return;   // ระหว่างแดชห้ามเดิน/โจมตี
    if (this.aim) { this.confirmAim(pointer); return; }   // โหมดเล็ง: แตะ = เลือกจุดลงสกิล (ไม่เดิน/ตี)
    this.onUserControl?.();
    // กดที่ NPC → เดินไปคุย
    const npc = over.find((o) => o.getData("npcId"));
    if (npc) {
      this.net.send({ t: "talk", npc: npc.getData("npcId") as string });
      this.setTarget(null);
      return;
    }
    // กดที่ของบนพื้น → เดินไปเก็บ
    const item = over.find((o) => o.getData("groundId"));
    if (item) {
      this.net.send({ t: "pickup", id: item.getData("groundId") as string });
      this.setTarget(null);
      return;
    }
    const mob = over.find((o) => o.getData("mobId"));
    if (mob) {
      if (mob.getData("gsStruct") && isPkZone(getCurrentChannel(), this.mapId)) {   // ศึกชิงเมือง: ผู้เล่นที่ยืนทับภาพประตู/ศิลา = ตีผู้เล่นก่อน (ภาพสิ่งก่อสร้างใหญ่ บังการแตะตัวคน)
        const myTag = this.me ? this.views.get(this.me)?.gtag : undefined, pv = this.otherPlayerAt(pointer.worldX, pointer.worldY);
        if (pv && !(myTag && pv.gtag === myTag)) { this.net.send({ t: "attack", target: pv.id }); this.setTarget(pv.id); return; }
      }
      const id = mob.getData("mobId") as string;
      this.net.send({ t: "attack", target: id });
      this.setTarget(id);
      return;
    }
    // ช่อง PK: แตะผู้เล่นอื่น = โจมตี (server ตรวจกติกา ปาร์ตี้/กิลด์/เมืองหลัก/เลเวล)
    if (isPkZone(getCurrentChannel(), this.mapId)) {
      const pv = this.otherPlayerAt(pointer.worldX, pointer.worldY);
      if (pv) { this.net.send({ t: "attack", target: pv.id }); this.setTarget(pv.id); return; }
    }
    // แตะผู้เล่นอื่น (เฉพาะเมื่อเปิดเมนูผู้เล่น ?party=1): ตรวจต่อท้ายเสมอ = ถ้าใต้นิ้วมี NPC/ของบนพื้น/มอน ลำดับเดิมชนะ · ไม่ตั้ง interactive ให้ตัวละคร จึงไม่ไปแย่ง input ของวัตถุอื่น
    if (this.onPlayerTap) {
      const pv = this.otherPlayerAt(pointer.worldX, pointer.worldY);
      if (pv) {
        const cv = this.game.canvas.getBoundingClientRect(), k = cv.width / (this.scale.width || cv.width);
        this.onPlayerTap(pv.name, cv.left + pointer.x * k, cv.top + pointer.y * k);
        return;
      }
    }
    const x = Math.floor(pointer.worldX / TILE);
    const y = Math.floor(pointer.worldY / TILE);
    // กดช่องที่เดินไม่ได้ (น้ำ/ผา/ฐานของ/นอกแมพ/ซากมอน): หาช่องที่เดินถึงได้ใกล้จุดที่กดที่สุด แล้วเดินไปที่นั้นเสมอ (มาร์กตรงช่องที่จะไปจริง)
    const cell = this.gm.isWalkable(x, y) ? { x, y } : this.nearestWalkable(pointer.worldX, pointer.worldY);
    if (!cell) return;
    this.net.send({ t: "move", x: cell.x, y: cell.y });
    this.tapMarker.setPosition(center(cell.x), center(cell.y)).setVisible(true).setAlpha(1).setScale(1);
    this.tweens.killTweensOf(this.tapMarker);
    this.tweens.add({ targets: this.tapMarker, alpha: 0, scale: 0.4, duration: 450 });
  }

  /** ชื่อผู้เล่นอื่นที่อยู่ในแมพนี้ตอนนี้ (ข้อมูลที่ client มีอยู่แล้วจาก spawn/welcome) — แผง "ปาร์ตี้" ใช้เป็นรายชื่อชวน */
  /** เทรด: ผู้เล่นชื่อนี้ในแมพเรา → VIP ไหม + ห่างกี่ช่อง (null = ไม่อยู่ในแมพ) */
  tradePartner(name: string): { vip: boolean; tiles: number } | null {
    const me = (this.me ? this.views.get(this.me) : undefined), key = name.toLowerCase();
    if (!me) return null;
    for (const v of this.views.values()) {
      if (v.kind !== "player" || v.id === this.me || v.name?.toLowerCase() !== key) continue;
      return { vip: !!v.vip, tiles: Math.hypot(v.c.x - me.c.x, v.c.y - me.c.y) / TILE };
    }
    return null;
  }
  /** เดินไปหาผู้เล่นชื่อนี้ในแมพ (ปุ่ม "เดินไปหา" ของเพื่อนปาร์ตี้) · false = ไม่เห็นในแมพนี้ */
  walkToPlayer(name: string): boolean {
    for (const v of this.views.values()) {
      if (v.kind !== "player" || v.id === this.me || v.name !== name) continue;
      const cx = Math.floor(v.c.x / TILE), cy = Math.floor(v.c.y / TILE);
      const cell = this.gm.isWalkable(cx, cy) ? { x: cx, y: cy } : this.nearestWalkable(v.c.x, v.c.y);
      if (!cell) return false;
      this.net.send({ t: "move", x: cell.x, y: cell.y });
      return true;
    }
    return false;
  }
  nearbyPlayerNames(): string[] {
    const out: string[] = [];
    for (const v of this.views.values()) if (v.kind === "player" && v.id !== this.me && v.name) out.push(v.name);
    return out;
  }
  /** ผู้เล่นอื่น (ไม่ใช่เรา) ที่ตัวคลุมจุดโลก (wx,wy) — ใกล้เท้าที่สุดชนะ · null = ไม่มี */
  /** เคอร์เซอร์เกม (แพ็กผู้ใช้ 2026-10-30): ของบนพื้น = loot · มอน/บอส (และผู้เล่นศัตรูในช่อง PK) = attack · NPC = talk · อื่น ๆ = default · ปิดในตั้งค่า/จอสัมผัส = เคอร์เซอร์ระบบ */
  private curKind = ""; private curAt = 0; private cursorBound = false;
  private updateCursor(p: Phaser.Input.Pointer, force = false) {
    if (!gameCursorsOn()) { if (this.curKind !== "off") { this.curKind = "off"; this.input.setDefaultCursor(""); } return; }
    const now = performance.now();
    if (!force && now - this.curAt < 50) return;
    this.curAt = now;
    const over = p ? this.input.hitTestPointer(p) : [];
    let k: CursorKind = "default";
    if (over.some((o) => o.getData("groundId"))) k = "loot";
    else if (over.some((o) => o.getData("mobId"))) k = "attack";
    else if (over.some((o) => o.getData("npcId"))) k = "talk";
    else if (p && isPkZone(getCurrentChannel(), this.mapId) && this.otherPlayerAt(p.worldX, p.worldY)) k = "attack";
    if (k !== this.curKind) { this.curKind = k; this.input.setDefaultCursor(cursorCss(k)); }
  }

  private otherPlayerAt(wx: number, wy: number): View | null {
    let best: View | null = null, bd = Infinity;
    for (const v of this.views.values()) {
      if (v.kind !== "player" || v.id === this.me) continue;
      const feet = v.c.y - v.lift + 8, top = v.c.y - v.lift + v.topY;
      if (Math.abs(wx - v.c.x) > 16 || wy < top || wy > feet + 6) continue;
      const d = Math.abs(wx - v.c.x) + Math.abs(wy - feet);
      if (d < bd) { bd = d; best = v; }
    }
    return best;
  }

  /** ช่องที่เดินได้ใกล้จุดโลก (wx,wy) ที่สุด ค้นเป็นวงรอบ ๆ ช่องที่กด (เดินได้ในที่นี้ = ต่อกับพื้นที่เดินหลักแล้ว เพราะ GameMap ตัดช่องที่ปิดตายทิ้ง) */
  private nearestWalkable(wx: number, wy: number): Cell | null {
    const cx = Math.floor(wx / TILE), cy = Math.floor(wy / TILE);
    for (let r = 1; r <= 25; r++) {
      let best: Cell | null = null, bd = Infinity;
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
          const x = cx + dx, y = cy + dy;
          if (!this.gm.isWalkable(x, y)) continue;
          const d = (center(x) - wx) ** 2 + (center(y) - wy) ** 2;
          if (d < bd) { bd = d; best = { x, y }; }
        }
      if (best) return best;
    }
    return null;
  }

  /** จอยสติ๊ก: dir = ทิศที่ลาก, null = ปล่อยนิ้ว (หยุดที่ช่องถัดไป) */
  setJoystick(dir: { dx: number; dy: number } | null) {
    if (dir) {
      this.onUserControl?.();
      const a = Math.atan2(dir.dy, dir.dx), i = Math.round(a / (Math.PI / 4));
      const nd = ((i % 8) + 8) % 8;
      // ฮิสเทอรีซิส: นิ้วสั่นอยู่ใกล้เส้นแบ่งทิศ ไม่สลับทิศไปมา (ทุกการสลับ = เส้นทางใหม่ = กระตุก) · เปลี่ยนทิศต่อเมื่อเลยกึ่งกลางช่องทิศใหม่ไปแล้ว JOY_HYST
      if (this.joyDir !== null && nd !== this.joyDir) {
        let off = Math.abs(a - this.joyDir * (Math.PI / 4)); off = Math.min(off, Math.PI * 2 - off);
        if (off < Math.PI / 8 + JOY_HYST) return;
      }
      if (this.joyDir !== null && nd !== this.joyDir) {
        // เปลี่ยนทิศ: เดินให้จบแค่ก้าวที่กำลังก้าว ไม่เดินต่อตามเส้นทางเก่าระหว่างรอ server (เดิมเลยไป ~1 ช่องแล้วถอยกลับ = กระตุกตอนเลี้ยว · ผู้ใช้แจ้ง 2026-10-25)
        const v = this.me ? this.views.get(this.me) : undefined;
        if (v && !v.dash && v.path.length > 1) v.path.length = 1;
      }
      this.joyDir = nd;
      return;
    }
    this.joyDir = null;
    const v = this.me ? this.views.get(this.me) : undefined;
    // ปล่อยแล้วหยุดที่ช่องถัดไป · ยังไม่มีเส้นทางจาก server (กดสั้น ๆ แล้วปล่อยเร็ว) = หยุดที่ช่องปัจจุบัน (ผู้ใช้แจ้ง 2026-10-22: กด WASD ทีเดียวแล้วเดินยาว 6 ช่อง)
    if (this.joyMoved && v) {
      if (v.path.length > 1) this.net.send({ t: "move", x: v.path[0].x, y: v.path[0].y });
      else if (!v.path.length) this.net.send({ t: "move", x: Math.floor(v.c.x / TILE), y: Math.floor(v.c.y / TILE) });
    }
    this.joyMoved = false;
    this.joySent.dir = -1;
  }

  /** เดินตามจอย: server หาเส้นทางเอง client แค่บอกช่องปลายทางข้างหน้า แล้วส่งใหม่เมื่อใกล้ถึง/เปลี่ยนทิศ */
  private joyStep(time: number) {
    const v = this.me ? this.views.get(this.me) : undefined;
    if (!v || this.joyDir === null || v.dash) return;
    if (time < this.castLockUntil) return;   // ล็อกร่ายสกิล: server ไม่รับคำสั่งเดิน · รอพ้นแล้วส่งทันที
    if (this.joyDir === this.joySent.dir && v.path.length > 3) return;   // ทิศเดิม: ต่อเส้นทางก่อนจะหมด (เหลือ ≤3 ก้าว) ไม่ให้หยุดรอ server
    if (this.joyDir === this.joySent.dir && time - this.joySent.at < JOY_RESEND_MS) return;   // เปลี่ยนทิศ = ส่งทันที (ฮิสเทอรีซิสกันนิ้วสั่นแล้ว) · ทิศเดิมเว้น JOY_RESEND_MS
    const cx = Math.floor(v.c.x / TILE), cy = Math.floor(v.c.y / TILE);
    // ติดกำแพงตรง ๆ ลองทิศข้างเคียง (ไถลเลียบกำแพง)
    for (const d of [this.joyDir, (this.joyDir + 1) % 8, (this.joyDir + 7) % 8]) {
      const [sx, sy] = STEPS[d];
      let k = 0;
      while (k < JOY_AHEAD && this.gm.isWalkable(cx + sx * (k + 1), cy + sy * (k + 1))) k++;
      if (!k) continue;
      const x = cx + sx * k, y = cy + sy * k;
      // ส่งปลายทางเดิมซ้ำเฉพาะเมื่อผ่านไปนานพอ (กันส่งรัวตอนเดินไม่ได้)
      if (x === this.joySent.x && y === this.joySent.y && time - this.joySent.at < 500) return;
      if (JOY_PREDICT && (d !== this.joySent.dir || !v.path.length) && !v.dead && !v.acting && time >= this.castLockUntil) {   // เริ่มเดิน/เลี้ยว: ทำนายเส้นตรงตามทิศ ให้ตัวขยับทันที (เส้นทางจริงจาก server มาแทนเมื่อถึง)
        const base = v.path.length ? v.path[0] : { x: cx, y: cy }, cells: Cell[] = [];
        let px = base.x, py = base.y;
        for (let i = 0; i < k; i++) {
          const nx = px + sx, ny = py + sy;
          if (!this.gm.isWalkable(nx, ny) || (sx && sy && (!this.gm.isWalkable(px + sx, py) || !this.gm.isWalkable(px, py + sy)))) break;   // ห้ามตัดมุม (เหมือน A* ของ server)
          cells.push({ x: nx, y: ny }); px = nx; py = ny;
        }
        if (cells.length) { v.path = v.path.length ? [v.path[0], ...cells] : cells; v.wp = null; }
      }
      this.net.send({ t: "move", x, y });
      this.joySent = { dir: this.joyDir, x, y, at: time };
      this.joyMoved = true;
      return;
    }
  }

  /** ของบนพื้น (เฉพาะของผู้เล่นเอง — server ส่งให้ผู้ฆ่าคนเดียว) ที่ใกล้ตัวที่สุดภายใน LOOT_BTN_TILES ช่อง · ไม่มี = null */
  private nearLoot(): string | null {
    const me = this.me ? this.views.get(this.me) : undefined;
    if (!me || this.groundViews.size === 0) return null;
    let best: string | null = null, bd = TILE * LOOT_BTN_TILES;
    for (const [id, img] of this.groundViews) {
      const d = Math.hypot(img.x - me.c.x, img.y - me.c.y);
      if (d <= bd) { bd = d; best = id; }
    }
    return best;
  }

  /** NPC ที่ใกล้ตัวที่สุดภายใน NPC_TALK_BTN_TILES ช่อง (มือถือ: ปุ่มโจมตีกลายเป็น "คุย") · ไม่มี/ไม่ใช่จอสัมผัส = null */
  private nearNpcId(): string | null {
    if (!matchMedia("(pointer: coarse)").matches) return null;
    const me = this.me ? this.views.get(this.me) : undefined;
    if (!me) return null;
    let best: string | null = null, bd = TILE * NPC_TALK_BTN_TILES;
    for (const n of Object.values(NPCS)) {
      if (n.map !== this.gm.id) continue;
      const d = Math.hypot(center(n.x) - me.c.x, center(n.y) - me.c.y);
      if (d <= bd) { bd = d; best = n.id; }
    }
    return best;
  }

  /** ปุ่มโจมตีสลับเป็นปุ่ม "เก็บ" เมื่อมีของใกล้ตัว (ตรวจเฉพาะตอนสถานะเปลี่ยน) */
  private updateLootButton(time: number) {
    if (time - this.lootChk < 120) return;
    this.lootChk = time;
    const on = !this.myDashing() && this.nearLoot() !== null;
    const talk = !on && !this.myDashing() && this.nearNpcId() !== null;   // ของบนพื้นมาก่อน · ไม่มีของแต่อยู่ใกล้ NPC = ปุ่ม "คุย"
    if (talk !== this.talkOn) { this.talkOn = talk; document.getElementById("attack-btn")?.classList.toggle("talk", talk); }
    if (on === this.lootOn) return;
    this.lootOn = on;
    document.getElementById("attack-btn")?.classList.toggle("pick", on);
  }

  /** ปุ่มโจมตี: ตีเป้าหมายที่เลือกอยู่ ถ้าไม่มี เลือกมอนที่ใกล้ที่สุดในระยะ (รัศมีเดียวกับ auto) */
  attackButton(keyOnly = false) {   // keyOnly = กด Space: ตีอย่างเดียว ไม่เก็บของ/ไม่คุย (เก็บของ = Ctrl · ผู้ใช้สั่ง 2026-11-01)
    if (this.myDashing()) return;
    this.onUserControl?.();
    const loot = keyOnly ? null : this.nearLoot();
    if (loot) { this.net.send({ t: "pickup", id: loot }); this.setTarget(null); return; }
    const npc = keyOnly ? null : this.nearNpcId();
    if (npc) { this.net.send({ t: "talk", npc }); this.setTarget(null); return; }   // ใกล้ NPC (มือถือ) = ปุ่มนี้เป็นปุ่มคุย   // มีของของเราตกอยู่ใกล้ตัว = ปุ่มนี้เป็นปุ่มเก็บ (server เดินเข้าไปก้มเก็บเอง)
    const id = this.pickTarget();
    if (!id) return;
    this.net.send({ t: "attack", target: id });
    this.setTarget(id);
  }

  /** ปุ่ม Ctrl: เก็บของของเราที่ใกล้ตัวที่สุด (ผู้ใช้สั่ง 2026-11-01) · ไม่มีของใกล้ = ไม่ทำอะไร */
  pickupKey(): boolean {
    if (this.myDashing()) return false;
    const loot = this.nearLoot();
    if (!loot) return false;
    this.onUserControl?.();
    this.net.send({ t: "pickup", id: loot });
    return true;
  }

  /** ใช้สกิล: เป้าหมายที่เลือกอยู่ หรือมอนใกล้สุดในระยะ (server เดินเข้าระยะแล้วใช้ ตรวจ SP/คูลดาวน์เอง) */
  useSkill(skill: string) {
    if (this.myDashing()) return;
    const id = this.pickTarget();
    if (!id) return;
    this.net.send({ t: "skill", id: skill, target: id });
    this.setTarget(id);
  }

  /** ใช้สกิลที่เรียน (ปุ่ม/คีย์ในแถบสกิล): มีเป้าก็ส่งเป้าไปด้วย · ไม่มีเป้า = ส่งเป้าว่าง (สกิลรอบตัว/บัฟ/ฟื้นฟู server ใช้ได้เลย · สกิลที่ต้องมีเป้า server ไม่ทำอะไร) — server ตรวจ SP/คูลดาวน์/ระยะ/สถานะเองทั้งหมด */
  useSkillAny(skill: string) {
    if (this.myDashing()) return;
    const gi = this.buffVfx?.ground(skill);
    if (gi) { this.toggleAim(skill, gi.range, gi.radius); return; }   // สกิลเลือกจุดลง: เข้าโหมดเล็ง แล้วแตะพื้นเพื่อใช้
    const id = this.pickTarget();
    this.net.send({ t: "skill", id: skill, target: id ?? "" });
    if (id) this.setTarget(id);
  }

  // ---- โหมดเล็กสกิลเลือกจุดลง (มณฑลแสง): กดปุ่มสกิล → วงแสดงที่เล็ง (PC ตามเมาส์ · มือถือแตะเพื่อวาง) → แตะ/คลิกพื้นเพื่อใช้ · กดปุ่มเดิมซ้ำ/ESC/รอ 8 วิ = ยกเลิก ·
  //      ส่งแค่ช่องที่เลือก (at) ให้ server ตรวจระยะและตัดสินเอง ----
  private aim: { skill: string; range: number; radius: number; g: Phaser.GameObjects.Graphics; cell: { x: number; y: number } | null; timer: Phaser.Time.TimerEvent } | null = null;
  /**
   * วงพื้นที่โดนของสกิลวงกว้าง (เฉพาะสกิลของเรา · ผู้ใช้สั่ง 2026-10-30 "สกิล aoe ให้บอกวงด้วยว่าโดนตรงไหนบ้าง คนเล่นใหม่ไม่รู้")
   * พื้นที่ตรงกับที่ server เลือกเป้า: วงรอบตัว/รอบเป้า = ช่องที่ห่างจากจุดกลางไม่เกิน radius (cheb = สี่เหลี่ยม) · เส้นตรง = ช่องบนเส้น (lineCells) · วงพื้นต่อเนื่องอยู่จนหมดเวลา
   */
  private showSkillArea(m: { skill: string; dst?: string; at?: { x: number; y: number }; zone?: { x: number; y: number; r: number; ms: number } }) {
    const d = skillById(m.skill), b = ACTIVE_BEHAVIOR[m.skill], me = this.myCell();
    if (!d || !b || !me) return;
    const dv = m.dst ? this.views.get(m.dst) : undefined, tgt = m.at ?? (dv ? { x: Math.floor(dv.c.x / TILE), y: Math.floor(dv.c.y / TILE) } : null);
    const cells: { x: number; y: number }[] = [];
    let ms = 650;
    const square = (c: { x: number; y: number }, r: number) => { for (let y = c.y - r; y <= c.y + r; y++) for (let x = c.x - r; x <= c.x + r; x++) cells.push({ x, y }); };
    const r = d.radius ?? 0;
    if (m.zone) { square(m.zone, m.zone.r); ms = Math.max(ms, m.zone.ms); }
    else if (b.shape === "zone" && SKILL_BURST[m.skill] && tgt) square(tgt, r);
    else if (b.shape === "aoe_self" && r > 0) {
      const lu = SKILL_LUNGE[m.skill];   // พุ่งแล้วระเบิด: วงอยู่ที่ปลายทางพุ่ง
      if (lu && tgt) { const n = Math.max(1, cheb(me.x, me.y, tgt.x, tgt.y)), k = Math.min(lu.dashCells, n); square({ x: Math.round(me.x + ((tgt.x - me.x) * k) / n), y: Math.round(me.y + ((tgt.y - me.y) * k) / n) }, r); }
      else square(me, r);
    } else if ((b.shape === "aoe_target" || b.shape === "seq") && r > 0 && tgt) square(tgt, r);
    else if (b.shape === "line" && tgt) cells.push(...lineCells(me, tgt, d.range ?? LINE_LENGTH, (x, y) => this.gm.isWalkable(x, y)));
    if (!cells.length) return;
    const g = this.add.graphics().setDepth(1), col = b.magic ? 0x9fd8ff : 0xffb347;
    const set = new Set(cells.map((c) => `${c.x},${c.y}`)), has = (x: number, y: number) => set.has(`${x},${y}`);
    g.fillStyle(col, 0.22);
    for (const c of cells) g.fillRect(c.x * TILE, c.y * TILE, TILE, TILE);
    g.lineStyle(2, col, 0.9);   // เส้นขอบรอบนอกของพื้นที่ (ไม่ขีดเส้นระหว่างช่องข้างใน)
    for (const c of cells) {
      const x0 = c.x * TILE, y0 = c.y * TILE, x1 = x0 + TILE, y1 = y0 + TILE;
      if (!has(c.x, c.y - 1)) g.lineBetween(x0, y0, x1, y0);
      if (!has(c.x, c.y + 1)) g.lineBetween(x0, y1, x1, y1);
      if (!has(c.x - 1, c.y)) g.lineBetween(x0, y0, x0, y1);
      if (!has(c.x + 1, c.y)) g.lineBetween(x1, y0, x1, y1);
    }
    this.tweens.add({ targets: g, alpha: 0, delay: Math.max(0, ms - 400), duration: 400, onComplete: () => g.destroy() });
  }

  /** บอก server ว่าจอเห็นกว้างแค่ไหน (ครึ่งกว้าง/ครึ่งสูง เป็นช่อง รวมซูม) → server ไม่ส่งการเดิน/ตีของสิ่งที่อยู่นอกจอ (AOI · แก้แลคห้องคนเยอะ 2026-10-30) · ส่งเมื่อเปลี่ยน */
  private aoiKey = ""; private aoiNext = 0;
  private sendView(time: number) {
    this.aoiNext = time + 500;
    const wv = this.cameras.main.worldView;
    if (!(wv.width > 0 && wv.height > 0)) return;
    const w = Math.ceil(wv.width / 2 / TILE), h = Math.ceil(wv.height / 2 / TILE), k = `${w}x${h}`;
    if (k === this.aoiKey) return;
    this.aoiKey = k;
    this.net.send({ t: "view", w, h });
  }

  private myCell() { const v = this.me ? this.views.get(this.me) : undefined; return v ? { x: Math.floor(v.c.x / TILE), y: Math.floor(v.c.y / TILE) } : null; }
  private toggleAim(skill: string, range: number, radius: number) {
    if (this.aim) {
      if (this.aim.skill === skill) {   // กดปุ่มสกิลเดิมซ้ำ = ใช้ที่วงเล็งอยู่ตอนนี้ (ไม่ใช่ยกเลิก) — ยกเลิกด้วย ESC / รอ 8 วิ / เลือกสกิลอื่น
        const cell = this.aim.cell;
        this.endAim();
        if (cell) this.net.send({ t: "skill", id: skill, target: "", at: cell });
        return;
      }
      this.endAim();
    }
    const me = this.myCell();
    if (!me) return;
    const g = this.add.graphics().setDepth(90001);
    const timer = this.time.delayedCall(8000, () => this.endAim());
    this.aim = { skill, range, radius, g, cell: null, timer };
    const t = this.targetId ? this.views.get(this.targetId) : undefined;
    this.setAimWorld(t ? t.c.x : (this.views.get(this.me!)!.c.x + TILE * 3), t ? t.c.y : this.views.get(this.me!)!.c.y);   // เริ่มที่มอนเป้าหมาย (ไม่มี = ข้างหน้า 3 ช่อง)
    this.onNotice?.("แตะพื้นที่ต้องการให้แสงลง หรือกดสกิลซ้ำเพื่อใช้ตรงวง (ESC ยกเลิก)");
  }
  private endAim() { if (!this.aim) return; this.aim.timer.remove(false); this.aim.g.destroy(); this.aim = null; }
  /** ช่องเล็งจากพิกัดโลก ตัดให้อยู่ในระยะ (ลากเส้นจากตัวเราไปทางจุดที่ชี้ ตัดที่ range ช่อง) */
  private aimCellOf(wx: number, wy: number) {
    const me = this.myCell();
    if (!me || !this.aim) return null;
    let x = Math.floor(wx / TILE), y = Math.floor(wy / TILE);
    const d = Math.max(Math.abs(x - me.x), Math.abs(y - me.y));
    if (d > this.aim.range) { const k = this.aim.range / d; x = me.x + Math.round((x - me.x) * k); y = me.y + Math.round((y - me.y) * k); }
    return { x: Math.max(0, Math.min(this.gm.W - 1, x)), y: Math.max(0, Math.min(this.gm.H - 1, y)) };
  }
  private setAimWorld(wx: number, wy: number) {
    const a = this.aim; if (!a) return;
    const c = this.aimCellOf(wx, wy); if (!c) return;
    a.cell = c;
    const cx = (c.x + 0.5) * TILE, cy = (c.y + 0.5) * TILE, rx = a.radius * TILE + TILE / 2, me = this.views.get(this.me!)!;
    a.g.clear();
    a.g.lineStyle(1, 0xffe9a8, 0.45); a.g.strokeEllipse(me.c.x, me.c.y, (a.range * 2 + 1) * TILE, (a.range * 2 + 1) * TILE * 0.6);   // ขอบระยะที่ใช้ได้
    a.g.fillStyle(0xffd86b, 0.22); a.g.fillEllipse(cx, cy, rx * 2, rx * 2 * 0.6);
    a.g.lineStyle(2, 0xfff3b0, 0.95); a.g.strokeEllipse(cx, cy, rx * 2, rx * 2 * 0.6);
  }
  private onAimMove(p: Phaser.Input.Pointer) { if (this.aim) this.setAimWorld(p.worldX, p.worldY); }
  private confirmAim(p: Phaser.Input.Pointer) {
    const a = this.aim; if (!a) return;
    this.setAimWorld(p.worldX, p.worldY);
    const cell = a.cell, skill = a.skill;
    this.endAim();
    if (cell) this.net.send({ t: "skill", id: skill, target: "", at: cell });
  }

  private pickTarget(): string | null {
    let id = this.targetId && this.views.has(this.targetId) ? this.targetId : null;
    if (!id) {
      const me = this.me ? this.views.get(this.me) : undefined;
      if (!me) return null;
      const cx = Math.floor(me.c.x / TILE), cy = Math.floor(me.c.y / TILE);
      let best = Infinity;
      for (const v of this.views.values()) {
        if (v.kind !== "mob" || v.ally || v.hp <= 0) continue;
        const d = cheb(cx, cy, Math.floor(v.c.x / TILE), Math.floor(v.c.y / TILE));
        if (d <= AUTO_RADIUS && d < best) { best = d; id = v.id; }
      }
      if (!id && isPkZone(getCurrentChannel(), this.mapId)) {   // แมพนัว/ช่อง PK ไม่มีมอนในระยะ: ผู้เล่นใกล้สุด (เดิมหาแค่มอน → แมพนัวกดปุ่มโจมตี/สกิลแล้วไม่เกิดอะไร · ผู้ใช้แจ้ง 2026-11-01) · server ตรวจกติกา PK เอง
        for (const v of this.views.values()) {
          if (v.kind !== "player" || v.id === this.me || v.dead) continue;
          const d = cheb(cx, cy, Math.floor(v.c.x / TILE), Math.floor(v.c.y / TILE));
          if (d <= AUTO_RADIUS && d < best) { best = d; id = v.id; }
        }
      }
    }
    return id;
  }

  // ---------- ข้อความจาก server ----------

  private onMsg(m: ServerMsg) {
    this.dbg?.onMsg(m, this.me);
    this.statusHook?.onMsg(m);
    if (m.t === "fx") { const on = m.list.some((x) => x.k === "shaman_v3_b1"); if (on !== this.kumanBuffed.has(m.id)) { if (on) this.kumanBuffed.add(m.id); else this.kumanBuffed.delete(m.id); this.applyKumanForm(m.id); } }   // พลังกุมารทอง: กุมารเปลี่ยนร่างล่ำ
    if (!("src" in m && typeof m.src === "string" && this.othersQuiet(m.src))) this.buffVfx?.onMsg(m);
    switch (m.t) {
      case "welcome":
        this.aoiKey = "";   // ห้องใหม่ (วาป/ต่อใหม่): ส่งขนาดจอให้ห้องนี้อีกครั้ง
        if (m.ch) setCurrentChannel(m.ch);   // ช่องที่อยู่จริง (ช่องที่เลือกเต็ม server พาไปช่องอื่น)
        // server บอกแมพจริงที่ผู้เล่นอยู่: ไม่ตรงกับฉากที่โหลดไว้ (วาปซ้อน/บันทึกแมพไม่ทัน/เวอร์ชัน client เก่า) → เริ่มฉากใหม่ด้วยแมพของ server แล้วใช้ welcome นี้ซ้ำ (ไม่ปนมอน/พื้น/ป้าย)
        if (m.map && m.map !== this.gm.id) {
          if (!MAPS[m.map] && m.map !== TOWER_ID && !isDungeonMap(m.map) && !isWbMap(m.map)) { this.onUnknownMap?.(m.map); return; }
          if (this.mismatchFor === m.map) { this.onUnknownMap?.(m.map); return; }   // กันวนไม่รู้จบ
          this.mismatchFor = m.map;
          this.net.requeue(m);
          this.warpTo(m.map, this.net);
          return;
        }
        this.mismatchFor = null;
        this.dbg?.setMap(this.gm.id);
        this.me = m.you;
        // เข้าห้องใหม่ (ต่อใหม่หลังหลุด/วาป): ตัวละครบน server เริ่มด้วยออโต้ปิดเสมอ → ล้างสถานะออโต้ค้างฝั่งเรา (เดิมปุ่มยังสว่าง/isAutoOn=true ทั้งที่บอทไม่ทำงาน และกันไม่ให้ต่อออโต้อัตโนมัติ) · ไม่เรียก onAutoState (กันล้างค่าจำสำหรับต่อบอท)
        this.autoOn = false; this.autoBtn.classList.remove("on"); this.autoBtn.setAttribute("aria-pressed", "false"); this.botRing = null; this.drawBotRing();
        // ขั้นตอนเข้าแมพแต่ละขั้นกันพังแยกกัน: ขั้นไหนล้ม (เช่นสร้างภาพตัวละครใหม่บนมือถือไม่ได้) ก็ไปต่อและปิดหน้าโหลดได้ ไม่ค้างตลอดไป
        const safe = (what: string, fn: () => void) => { try { fn(); } catch (err) { console.error("welcome", what, err); (window as unknown as { __diag?: (s: string) => void }).__diag?.(`welcome:${what} ${String(err).slice(0, 110)}`); (window as unknown as { __diagSend?: (k: string) => void }).__diagSend?.("welcome-step-failed"); } };
        for (const e of m.entities) safe(`addView:${e.kind}`, () => this.addView(e));
        safe("outfit", () => { const mv = this.views.get(m.you); if (mv) { this.setOutfit(mv); this.setWeapon(mv); } });
        for (const g of m.ground) safe("ground", () => this.addGround(g, false));
        // กล้องล็อกตัวเรา (lerp 1): ถ้าไล่ตามช้า ๆ กล้องกับตัวปัดเศษพิกเซลคนละจังหวะ ตัวละครสั่นไปมา 1 px ตอนเดิน
        safe("camera", () => this.cameras.main.startFollow(this.views.get(m.you)!.c, true, 1, 1));
        safe("stats", () => this.updateStats(m.self));
        safe("inv", () => this.setInv(m.inv));
        this.questLog = m.quests;
        safe("spwIcon", () => { this.mySpw = null; this.syncSpwIcon(); this.onMyCosmetic?.(); });   // ปีก Siam Pass: ไอคอนตามสีที่เลือกไว้
        safe("locks", () => applyServerLocks(m.quests?.locks));   // ล็อกไอเทม (server เก็บ)
        safe("quests", () => this.onQuests?.(m.quests));
        safe("marks", () => this.updateMarks());
        this.onJoined?.();
        break;
      case "quests":
        this.questLog = m.log;
        applyServerLocks(m.log.locks);
        this.onQuests?.(m.log);
        this.updateMarks();
        break;
      case "dialog":
        this.onDialog?.(m);
        break;
      case "npc_ask":   // NPC ถามก่อนทำ (เทพธิดาพาไปลานบัวทิพย์) · กดตกลง = ตอบ server
        void import("./ui/theme/uiKit").then((k) => k.confirmDialog({ title: m.title, text: m.text, okText: m.ok, cancelText: "ไม่ไป" })).then((yes) => { if (yes) this.net.send({ t: "npc_yes", npc: m.npc }); });
        break;
      case "drop_boost": this.onDropBoost?.(m.ms); break;
      case "exp_boost": this.onExpBoost?.(m.ms); break;
      case "mall_state": case "mall_ok": case "mall_error": this.onMallMsg?.(m); break;
      case "mall_gift_info": case "mall_gift_ok": case "mall_gift_error": document.dispatchEvent(new CustomEvent("mall-gift-msg", { detail: m })); break;   // ส่งของขวัญ (ui/friendGift.ts)
      case "gc_state": case "gc_result": case "gc_done": case "gc_err": this.onGcMsg?.(m); break;   // กาชาการ์ด (ui/cardGacha.ts)
      case "wg_state": case "wg_result": case "wg_err": this.onWgMsg?.(m); break;   // กาชาปีก (ui/wingGacha.ts)
      case "storage_state": case "storage_ok": case "storage_error": this.onStorageMsg?.(m); break;
      case "pets_state": case "pets_error": case "pets_note": this.onPetsMsg?.(m); break;
      case "duel_invite": case "duel_state": case "duel_hit": case "duel_end": case "duel_error": case "duel_rank_list": this.onDuelMsg?.(m); break;
      case "trade_daily": case "trade_invite": case "trade_state": case "trade_closed": case "trade_error": this.onTradeMsg?.(m); break;
      case "wb_state": case "wb_result": this.onWbMsg?.(m); break;   // บอสโลก (ui/worldBoss.ts)
      case "dungeon_end": case "dungeon_again": case "dg_ready_state": case "dg_rooms": case "dg_room": case "dg_stats": case "tower": case "tower_info": case "tower_open": case "tower_end": case "tower_rank": case "tower_dmg": this.onTowerMsg?.(m); break;
      case "mail_list_r": case "mail_unread": case "mail_ok": case "mail_err": this.onMailMsg?.(m); break;
      case "spass_state": case "spass_got": case "spass_err": this.onSpassMsg?.(m); break;   // Siam Pass
      case "ref_state": case "ref_ok": case "ref_err": document.dispatchEvent(new CustomEvent("referral-msg", { detail: m })); break;   // ชวนเพื่อน (ui/referralWindow.ts ผ่าน main.ts)
      case "market_state": case "market_page": case "market_quote_r": case "market_mine_r": case "market_mailbox_r": case "market_hist_r": case "market_ok": case "market_error": this.onMarketMsg?.(m); break;
      case "enhance_open": this.onEnhanceOpen?.(); break;
      case "storage_ui": this.onStorageUi?.(); break;
      case "rebirth_res": this.onRebirthRes?.(m); break;   // จุติ
      case "rebirth_fx": this.setRebirth(m.id, m.rb); break;   // คนในแมพจุติ: ตรา/ออร่าเปลี่ยน
      case "lotus_ui": this.onLotusUi?.(m); break;   // ร้อยกลีบบัวทิพย์ (ยายทิพย์)
      case "lotus_res": this.onLotusRes?.(m); break;
      case "tp_ui": this.onTpUi?.(m); break;   // ยักษ์ช่างทอง (ui/tplusSmith.ts)
      case "tp_res": this.onTpRes?.(m); break;
      case "scale_ui": this.onScaleUi?.(m.have); break;   // แลกเกล็ดเพชรชาละวัน
      case "scale_ex_res": this.onScaleRes?.(m); break;
      case "hw_state": case "hw_result": this.onHw?.(m); break;
      case "hw_ev": case "hw_pulled": case "hw_ok": case "hw_err": this.onHwEv?.(m); break;
      case "loy_ev": case "loy_floated": case "loy_ok": case "loy_err": document.dispatchEvent(new CustomEvent("loy-msg", { detail: m })); break;   // กิจกรรมลอยกระทง (ui/loyEvent.ts ผ่าน main.ts)
      case "starter_ui": this.onStarterUi?.(m); break;
      case "gear_drop": this.onLoot?.(m.item); break;   // ได้อุปกรณ์จากมอน/บอสเข้ากระเป๋าตรง → ข้อความ "ได้รับ … x1" เหมือนเก็บของ
      case "revive_offer": case "revive_ok": case "revive_error": this.onReviveMsg?.(m); break;
      case "rd_vs": case "rd_abort": case "rd_state": case "rd_banner": case "rd_result": document.dispatchEvent(new CustomEvent("rd-game", { detail: m })); break;   // ดวล 1v1 (ui/rdUi.ts)
      case "gs_state": this.gsLast = m.s; this.siege?.onState(m.s); document.dispatchEvent(new CustomEvent("gs-game", { detail: m })); break;   // ศึกชิงเมือง: ภาพสนาม (siege/siegeWorld.ts) + HUD (ฝั่ง UI)
      case "gs_dots": case "gs_feed": case "gs_dead": case "gs_result": document.dispatchEvent(new CustomEvent("gs-game", { detail: m })); break;
      case "gs_fx": this.siege?.onFx(m.k, m.x, m.y, m.g); break;
      case "arena_kill": case "arena_board": this.onArenaMsg?.(m); break;   // แมพนัว: ใครฆ่าใคร / อันดับวันนี้ (ui/arenaHud.ts)   // ระบบตาย: ราคาคืนชีพ / ผลคืนชีพ (server ส่งเมื่อสวิตช์เปิดเท่านั้น)
      case "class_dialog": case "class_ok": case "class_error": case "shop_open": case "shop_ok": case "shop_error": case "shop_sold":
        this.onClassMsg?.(m);
        break;
      case "quest_offer": case "quest_progress": case "quest_complete": case "quest_claimed": case "quest_error":
        this.onQuestAuto?.(m);
        break;
      case "quest_reward": {
        const v = this.me ? this.views.get(this.me) : undefined;
        if (v) {
          this.floatText(v.c.x, v.c.y - v.lift + v.topY - 26, "เควสสำเร็จ!", "#ffd84a", 1500);
        }
        this.onQuestReward?.(m);
        break;
      }
      case "drop":
        this.addGround(m.g, !this.fastForward());   // ซ่อนอยู่/เฟรมค้าง: วางของเลย ไม่เล่นท่าเด้ง
        break;
      case "pickup_start":
        this.pickupStart(m.id, m.gid);
        break;
      case "picked": {
        this.groundPending.delete(m.id); this.groundGone.add(m.id);
        const img = this.groundViews.get(m.id);
        if (!img) break;
        this.groundViews.delete(m.id);
        const name = ITEMS[img.getData("item") as string]?.name;
        const by = this.views.get(m.by);
        if (m.by === this.me && name && by) this.floatText(by.c.x, by.c.y - by.lift + by.topY - 12, `ได้รับ ${name} ×1`, "#b9f0c8", 1300);
        if (m.by === this.me && name) this.onLoot?.(img.getData("item") as string);
        if (this.fastForward()) { img.destroy(); break; }   // ซ่อนอยู่/เฟรมค้าง: ของหายทันที ไม่ค้าง tween ไว้เล่นตอนกลับมา
        if (m.pet && this.pets) {   // สัตว์เลี้ยงเก็บ: สัตว์วิ่งไปถึงของก่อน แล้วของค่อยหาย (ลอยขึ้นจางหาย)
          this.time.delayedCall(3000, () => { if (img.active) img.destroy(); });   // กันค้าง: สัตว์ไปไม่ถึง/ถูกซ่อน = ของหายเองใน 3 วิ
          this.pets.fetch(m.by, img.x, img.y, () => {
            if (!img.active) return;
            this.tweens.killTweensOf(img);
            this.tweens.add({ targets: img, y: img.y - 14, alpha: 0, scale: img.scale * 0.6, duration: 200, onComplete: () => img.destroy() });
          });
          break;
        }
        // ท่าก้มเก็บ (เฟรมที่ 5): ของบนพื้นหาย ไอคอนโผล่ที่มือ ลอยขึ้นหาหัวแล้วจางหาย 0.4 วินาที
        const hand = by ? this.pickupHand(by) : null;
        if (by && hand) {
          const icon = this.add.image(hand.x, hand.y, img.texture.key).setScale(img.scaleX).setDepth(by.c.y + 5);
          img.destroy();
          this.tweens.add({ targets: icon, x: by.c.x, y: by.c.y - by.lift + by.topY, alpha: 0, duration: 400, ease: "Quad.easeOut",
            onComplete: () => icon.destroy() });
          break;
        }
        // ของลอยเข้าหาคนเก็บแล้วหายไป
        this.tweens.killTweensOf(img);
        this.tweens.add({ targets: img, x: by?.c.x ?? img.x, y: (by?.c.y ?? img.y) - 16, alpha: 0, scale: 0.5, duration: 220, onComplete: () => img.destroy() });
        break;
      }
      case "inv":
        this.setInv(m.items);
        break;
      case "inv_d":
        this.applyInvDiff(m.set, m.del);
        break;
      case "expire": {
        this.groundPending.delete(m.id); this.groundGone.add(m.id);
        const img = this.groundViews.get(m.id);
        if (!img) break;
        this.groundViews.delete(m.id);
        if (this.fastForward()) { img.destroy(); break; }
        this.tweens.add({ targets: img, alpha: 0, duration: 400, onComplete: () => img.destroy() });
        break;
      }
      case "spawn": {
        this.addView(m.e);
        const sv = this.views.get(m.e.id);   // มอนที่มีท่าเกิด (ผีเปรตปู่ร้อยพระ): เล่นท่าเกิดครั้งเดียวก่อนท่าปกติ
        if (sv?.sheet && m.e.kind === "mob" && this.anims.exists(`${sv.sheet}_spawn`)) { sv.pose = "spawn"; const k = this.playSheet(sv, "spawn"); sv.body.once(Phaser.Animations.Events.ANIMATION_COMPLETE_KEY + k, () => { if (sv.pose === "spawn") { sv.pose = ""; this.updatePose(sv); } }); }
      }
        if (m.e.mobType) this.clearBossTimer(m.e.mobType);   // บอสเกิดแล้ว: ลบป้ายนับถอยหลัง
        break;
      case "boss_timer": this.setBossTimer(m.type, m.ms); break;
      case "look": {   // เปลี่ยนรูปลักษณ์ (บัตรเปลี่ยนเพศ): สร้างตัวละครใหม่ด้วยข้อมูลล่าสุด · ตัวเอง = ตามกล้องใหม่
        this.addView(m.e);
        if (m.e.id === this.me) { const nv = this.views.get(m.e.id); if (nv) this.cameras.main.startFollow(nv.c, true, 1, 1); }
        break;
      }
      case "despawn":
        this.removeView(m.id);
        break;
      case "wing": { const wv = this.views.get(m.id); if (wv) this.setWing(wv, m.on ? m.kind ?? "crystal" : null); if (m.id === this.me) { this.myCos.wing = m.on ? m.kind ?? "crystal" : null; this.syncSpwIcon(); this.onMyCosmetic?.(); } break; }   // ซื้อ/มีปีกคริสตัลจันทรา
      case "kwave": {   // กุมารร่างล่ำปล่อยคลื่นพลัง: ท่าดันฝ่ามือ + ลำแสงทองไปช่องปลายทาง (ดาเมจมาเป็น hit ตามปกติ)
        const kv = this.views.get(m.id);
        if (!kv || this.fastForward() || this.othersQuiet(m.id)) break;   // ซ่อนเอฟเฟกต์ของคนอื่น = ไม่วาดลำแสงกุมารของคนอื่น
        const tx = center(m.to.x), ty = center(m.to.y);
        this.face(kv, tx - kv.c.x, ty - kv.c.y);
        if (kv.sheet && this.anims.exists(`${kv.sheet}_wave`)) {
          kv.pose = "wave";
          const k = this.playSheet(kv, "wave");
          const done = () => { if (kv.pose !== "wave" || this.views.get(kv.id) !== kv) return; kv.pose = ""; this.updatePose(kv); };   // จบท่า → ยืน/เดินตามจริง
          kv.body.once(Phaser.Animations.Events.ANIMATION_COMPLETE_KEY + k, done);
          this.time.delayedCall(KUMAN_WAVE.chargeMs + KUMAN_WAVE.beamMs + 400, done);   // กันค้างท่าดันฝ่ามือ (ท่าถูกขัด/เปลี่ยนแผ่นกลางท่า = ไม่มีอีเวนต์จบ)
        }
        const ang = Math.atan2(ty - kv.c.y, tx - kv.c.x), hx = kv.c.x + Math.cos(ang) * 16, hy = kv.c.y - 22 + Math.sin(ang) * 10;   // มือ (ดันฝ่ามือไปทางเป้า · ตามทิศจริง 8 ทิศ ไม่ใช่แค่ซ้าย/ขวา)
        this.kumanCharge(hx, hy, KUMAN_WAVE.chargeMs);
        this.time.delayedCall(KUMAN_WAVE.chargeMs, () => this.kumanBeam(hx, hy, tx, ty - 12));
        break;
      }
      case "mount": { const mv = this.views.get(m.id); if (mv) this.setMount(mv, m.skin); break; }   // ขึ้นขี่/ลง/เปลี่ยนชุดอาน
      case "mount_state": this.onMountState?.(m); break;
      case "title": this.labels.setTitle(this.views.get(m.id)?.lbl, m.title); break;   // ใส่/ถอดฉายา (ทุกคนในแมพ)
      case "ach_state": this.onAchState?.(m); break;   // ความสำเร็จของตัวเอง (main.ts → ui/achievementWindow.ts)
      case "book_state": this.onBookState?.(m); break;
      case "drop_info": this.onDropInfo?.(m); break;
      case "cbook_done": case "cbook_error": this.onCbookMsg?.(m); break;
      case "costume": { const cv = this.views.get(m.id); if (cv) { cv.costume = m.kind; this.setClass(cv, cv.clsBase ?? null); } if (m.id === this.me) { this.myCos.costume = m.kind; this.onMyCosmetic?.(); } break; }   // ใส่/ถอดสกินชุด: สร้างแผ่นอาชีพใหม่
      case "wskin": { const wv = this.views.get(m.id); if (wv) this.setWeaponSkin(wv, m.on ? m.kind ?? "light" : null); if (m.id === this.me) { this.myCos.wskin = m.on ? m.kind ?? "light" : null; this.onMyCosmetic?.(); } break; }   // ใส่/ถอดสกินอาวุธ
      case "gtag": { const gv = this.views.get(m.id); if (gv) gv.gtag = m.tag || undefined; this.labels.setTag(gv?.lbl, m.tag); break; }   // เข้า/ออกกิลด์
      case "nameplate": this.labels.setPlate(this.views.get(m.id)?.lbl, m.kind); if (m.id === this.me) { this.myCos.np = m.kind; this.onMyCosmetic?.(); } break;   // ใส่/ถอดกรอบชื่อ (ร้านทอง)
      case "vip": { const vv = this.views.get(m.id); if (vv) vv.vip = m.on; } this.labels.setVip(this.views.get(m.id)?.lbl, m.on); break;   // ป้าย VIP หน้าชื่อ (ซื้อบัตร/หมดอายุ)
      case "move": {
        if (this.mobBlinkTok.delete(m.id)) { const bv = this.views.get(m.id); if (bv) { this.tweens.killTweensOf([bv.c, bv.oc]); bv.c.setAlpha(1); bv.oc.setAlpha(1); if (bv.lbl && !bv.culled) bv.lbl.visible = true; } }   // ปีศาจหงายหลังโผล่ก่อนเวลา (โดนผลัก/เลิกไล่): ตามตำแหน่งใหม่ของ server
        this.blinkLand.delete(m.id);   // เดินต่อ = server มีตำแหน่งใหม่แล้ว ไม่ต้องวางตัวที่จุดลงของสกิลพุ่ง
        const v = this.views.get(m.id);
        if (!v || v.dash) break;   // กำลังแดช: ตำแหน่งตามท่าแดช
        const fx = center(m.from.x), fy = center(m.from.y);
        const mine = m.id === this.me;
        const drift = Phaser.Math.Distance.Between(v.c.x, v.c.y, fx, fy);
        // ทิศที่กำลังเดินอยู่ก่อนรับ path ใหม่ (จากตัวที่วาดไปเป้าหมายเดิม) — ใช้วัดการถอยหลัง/เปลี่ยนทิศในแผงวัด
        const oldHead = v.wp ? { x: v.wp.x - v.c.x, y: v.wp.y - v.c.y } : v.path.length ? { x: center(v.path[0].x) - v.c.x, y: center(v.path[0].y) - v.c.y } : null;
        const oldNext = v.path.length ? v.path[0] : null;
        v.moveMs = m.moveMs;
        let trimmed = 0, cause = "old", lead = 0, lateral = drift;
        if (!MOVE_OLD) {
          // ทุกตัว (เรา/ผู้เล่นอื่น/มอน): ฉายตำแหน่งที่วาดลงเส้นทางใหม่ ตัดก้าวข้างหลังทิ้ง ไม่ถอยหลัง · ไล่เข้าเส้นอย่างนุ่ม · ตามหลัง = เร่งตามทัน · วาร์ปเมื่อห่างเกิน SNAP_TILES
          const rec = reconcile({ x: v.c.x, y: v.c.y }, m.from, m.path, TILE / m.moveMs, !m.path.length ? oldNext : null, oldHead);
          if (rec.snap) v.c.setPosition(fx, fy);
          trimmed = m.path.length - rec.path.length; cause = rec.cause; lead = rec.lead; lateral = rec.lateral;
          v.path = rec.path; v.wp = rec.wp; v.behind = rec.snap ? 0 : rec.behind;
        } else {
          // ผู้เล่นอื่น/มอน (และ ?move=old): วิธีเดิม — ภาพเพี้ยนเกิน 1.5 ช่องกระโดดไปตำแหน่งจริง
          if (drift > TILE * 1.5) v.c.setPosition(fx, fy);
          const path = m.path.length ? m.path.slice() : [m.from]; // path ว่าง = หยุดที่ช่อง from
          // เปลี่ยนเส้นทางระหว่างเดิน: server ส่งก้าวแรก = ช่องที่มันนับว่ากำลังก้าวไป ซึ่งอาจช้ากว่าภาพบนจอไม่เกิน 1 tick (ตัวเลยช่องนั้นมาแล้ว)
          // ถ้าตัวเลยไปทางก้าวถัดไปแล้ว ตัดก้าวแรกทิ้ง ไม่เช่นนั้นตัวจะถอยกลับไปช่องเดิมแล้วค่อยเดินต่อ (เห็นเป็นการกระชาก)
          if (v.path.length && path.length > 1) {
            const c = path[0], n = path[1];
            if ((n.x - c.x) * (v.c.x - center(c.x)) + (n.y - c.y) * (v.c.y - center(c.y)) > 0) { path.shift(); trimmed = 1; }
          }
          v.path = path; v.wp = null;
        }
        if (mine && this.dbg) {
          const first = v.wp ?? (v.path.length ? { x: center(v.path[0].x), y: center(v.path[0].y) } : null);
          const nd = first ? { x: first.x - v.c.x, y: first.y - v.c.y } : null;
          const ln = (p: { x: number; y: number } | null) => (p ? Math.hypot(p.x, p.y) : 0);
          const backstep = !!oldHead && !!nd && ln(oldHead) > 1 && ln(nd) > 1 && oldHead.x * nd.x + oldHead.y * nd.y < 0;
          const turn = oldHead && nd && ln(oldHead) > 1 && ln(nd) > 1 ? (Math.acos(Math.max(-1, Math.min(1, (oldHead.x * nd.x + oldHead.y * nd.y) / (ln(oldHead) * ln(nd))))) * 180) / Math.PI : 0;
          this.dbg.onOwnMove({ drift, lateral, lead, snapped: mine && !MOVE_OLD ? cause === "snap" || (cause === "stop" && lateral > TILE * 3) : drift > TILE * 1.5, trimmed, backstep, turnDeg: turn, cause });
        }
        // สั่งเดินใหม่จริง = เลิกต่อย · path ว่าง (server หยุดตัวเพื่อตี) ไม่เลิก ท่าต่อยเล่นไปพร้อมเลื่อนเข้าช่องให้จบ
        if (m.path.length) { v.acting = false; v.cls?.interrupt(); }
        break;
      }
      case "proc": {   // ผลพิเศษของอาวุธติด (มึน/เกราะแตก/แผลเลือด/ดูดมานา)
        if (this.fastForward() || this.othersQuiet(m.src)) break;
        const pd = this.views.get(m.dst);
        if (pd) this.procFx(pd, m.color, m.name, m.src === this.me);
        if (m.src === this.me && m.id === "siphon") { const sv = this.views.get(m.src); if (sv) this.procFx(sv, m.color, "", false); }   // ดูดมานา: วงสีม่วงที่ตัวเราด้วย
        break;
      }
      case "hit": {
        if (m.dst === this.me) this.lastHurtAt = this.time.now;
        const dst = this.views.get(m.dst);
        if (this.fastForward() || this.othersQuiet(m.src)) { if (dst) { dst.hp = m.hp; this.drawHp(dst); } break; }   // ซ่อนอยู่/ซ่อนผู้เล่นอื่น: อัปเดตเลือดอย่างเดียว
        const src = this.views.get(m.src);
        if (src && dst && !m.tick && !(m.skill && src.kind === "player")) { this.face(src, dst.c.x - src.c.x, dst.c.y - src.c.y);   // tick = ดาเมจพิษรอบ ๆ (ไม่ใช่การตี): ผู้ร่ายไม่หัน/ไม่ทำท่า
          this.buffVfx?.faceSkill(m.src, dst.c.x - src.c.x); src.cls?.turnTo(dst.c.x - src.c.x); }
        const punchAnim = src && this.isPunch(src.id) ? this.punchAnim(src, dst) : null;
        const atk = src?.sheet ? this.sheets.get(src.sheet)?.animations.attack : undefined;
        const sheetHitMs = atk?.hitFrame ? atk.hitFrame * atk.frameMs : 0;
        if (dst) {
          dst.hp = m.hp;
          this.drawHp(dst);
          if (dst.gsKind && !m.miss) this.siege?.structHp(dst.id, dst.hp, dst.maxHp, true);   // สิ่งก่อสร้างโดนตี: แถบเลือดเล็ก + เอฟเฟกต์ประตูโดนตี (ถ้า server ไม่ส่ง gs_fx gate_hit)
          // ต่อย: ง้างหมัดก่อน ตัวเลข/ประกายขึ้นตอนหมัดถึงเป้า
          const impact = () => {
            if (!dst.body.active) return;
            this.summonSfx(this.views.get(m.src), "attack");   // ผีของเราฟัน/กัดโดน (เฟรม hitFrame ของท่า attack)
            if (!m.miss) this.summonSfx(dst, m.hp > 0 ? "hurt" : "");   // ผีของเราโดนตี (ตายเล่นเสียงตอน die)
            this.onImpact?.({ mine: m.src === this.me, victimMe: m.dst === this.me, crit: m.crit, miss: !!m.miss, unarmed: this.isPunch(m.src), cls: m.src === this.me ? this.myCls : null, skill: m.src === this.me && this.time.now - this.lastCastAt < 2200 });   // cls = อาชีพของเรา (เสียงตีตามอาชีพ) · skill = ฮิตนี้มาจากสกิลที่เพิ่งกด (สกิลมีเสียงของตัวเอง)
            if (m.miss) this.missNumber(dst, m.src);
            else { this.floatDamage(dst, m.dmg, m.crit, m); if (!this.gsLight(m.src, m.dst)) this.hitFx(dst, this.views.get(m.src), m.crit); }   // ศึกชิงเมือง: การตีที่ไม่เกี่ยวกับเราไม่มีประกาย
            if (m.miss) return;
            // ผู้เล่นโดนตี: ท่าโดนตี + อมแดง (แทนกะพริบขาว)
            if (dst.kind === "player" && dst.sprite) { this.playHurt(dst); return; }
            dst.body.setTintFill(0xffffff);
            this.time.delayedCall(dst.sheet && !this.anims.exists(`${dst.sheet}_hit`) ? 150 : 70, () => dst.body.clearTint());   // ไม่มีท่าโดนตี (นกกระยางหยก): กะพริบขาว 0.15 วิแทน
          };
          if (m.tick || (m.skill && src?.kind === "player")) impact();   // skill = ดาเมจตามเฟรมสกิล (server ติด skill:true) · พิษ (tick): ตัวเลขขึ้นที่เป้าเท่านั้น ไม่เล่นท่าตี/ไม่ยิงลูกไฟ (ผู้ใช้แจ้ง 2026-10-29 "หลังใช้สกิลคำสาป มีลูกไฟตีปกติออกไป")
          else if (src?.cls) { /* สไปรต์รายอาชีพ: เล่นท่าคอมโบ แล้วดาเมจ/ประกายขึ้นที่เฟรมเกิดผล (ด้านล่างหลังประกาศ hitAnim) */ }
          else if (punchAnim) this.time.delayedCall(punchAnim.hitMs, () => { impact(); hitAnim(); });
          else if (this.isPunch(m.src)) this.time.delayedCall(PUNCH_WINDUP_MS, impact);
          else if (this.views.get(m.src)?.weapon) this.time.delayedCall(SWING_HIT_MS, impact);
          else if (sheetHitMs && !m.skill) this.time.delayedCall(sheetHitMs, impact); // มอนตี: ดาเมจขึ้นตอนท่า attack ถึงเฟรมที่โดน
          else impact();
          // มอนจาก sheet ที่มีท่าโดนตี: เล่นพร้อมกะพริบขาว แต่ไม่ขัดท่า attack ที่กำลังเล่นอยู่
          const hitAnim = () => {
            if (!dst.body.active || !dst.sheet || dst.pose === "attack" || dst.pose === "wave" || !this.anims.exists(`${dst.sheet}_hit`)) return;   // กุมารเบ่งพลังอยู่: ไม่ขัดท่าชาร์จ
            if (dst.mobType?.startsWith("chalawan_boss") && m.dmg < dst.maxHp * 0.05) return;   // ชาละวัน: สะดุ้งเฉพาะโดนหนัก ≥ 5% เลือด (สเปกแพ็ก)
            dst.pose = "hit";
            dst.bob?.pause(); dst.body.y = 8;
            const hk = this.playSheet(dst, "hit");
            dst.body.once(Phaser.Animations.Events.ANIMATION_COMPLETE_KEY + hk, () => {
              dst.pose = "";
              this.updatePose(dst);
            });
          };
          if (m.tick || (m.skill && src?.kind === "player")) { /* พิษ/ดาเมจสกิล: ขึ้นตัวเลขไปแล้วด้านบน */ }
          else if (src?.cls && (this.fxCastUntil.get(m.src) ?? 0) > this.time.now) { impact(); hitAnim(); }   // กำลังใช้สกิลสาย: ไม่เล่นคอมโบตีปกติทับ
          else if (src?.cls) this.afterWalk(src, () => {
            // คอมโบฝั่ง client (ภาพเท่านั้น): หันหาเป้าก่อนเริ่มแต่ละท่า · ท่าที่รอคิวคำนวณทิศ/ระยะใหม่ตอนเริ่มเล่น · ยังเดินอยู่ = รอหยุดก่อน (ไม่ไถในท่าง้างธนู/ฟัน)
            if (!src.cls || !dst.body.active) { impact(); hitAnim(); return; }
            const cellOf = (x: number) => Math.floor(x / TILE);
            src.cls.attack({
              targetId: m.dst,
              dir: () => { this.face(src, dst.c.x - src.c.x, dst.c.y - src.c.y); return src.dir; },
              dist: () => Math.max(Math.abs(cellOf(dst.c.x) - cellOf(src.c.x)), Math.abs(cellOf(dst.c.y) - cellOf(src.c.y))),
            }, () => {
              if (m.src === this.me && this.myCls === "shaman") (window as unknown as { __sound?: { play(n: string): void } }).__sound?.play("shaman_attack");   // หมอผีตีปกติ: เสียงปล่อยลูกไฟตรงเฟรมปล่อย (เสียงโดนเล่นตอนลูกไฟถึงเป้า · shaman_attack_hit)
              // ยิงไกล: กระสุนวิ่งถึงเป้าก่อน แล้วค่อยขึ้นดาเมจ (เวลาที่ server คิดดาเมจไม่เปลี่ยน · ไม่ใช่ยิงไกล = ทันทีเหมือนเดิม)
              if ((this.fxCastUntil.get(m.src) ?? 0) > this.time.now || !this.ranged?.shoot(src, dst, {}, () => { impact(); hitAnim(); })) { impact(); hitAnim(); }   // ช่วงทำท่าสกิลสาย: ไม่มีลูกกระสุนตีปกติ ดาเมจขึ้นตามเฟรมเอฟเฟกต์
            });
          });
          else if (!punchAnim) hitAnim();
        }
        // ผู้เล่นตี: พุ่งตัว + รอยฟัน (ตีพลาดก็เห็นท่าเหวี่ยง)
        if (m.tick || (m.skill && src?.kind === "player") || src?.cls) { /* พิษ (tick) / ดาเมจสกิล ไม่ใช่การตีปกติ · ท่าตีอยู่ในสไปรต์รายอาชีพแล้ว ไม่ซ้อนรอยฟัน/หมัดที่วาดด้วยโค้ด */ }
        else if (src && punchAnim) this.playPunch(src, punchAnim, dst, m.crit, !m.miss);
        else if (src?.kind === "player" && dst) {
          if (src.weapon) this.afterWalk(src, () => this.weaponSwing(src));
          else if (this.isPunch(src.id)) this.punchFx(src, dst, m.crit);
          else this.swingFx(src, dst, m.crit);
        }
        // มอนจาก sheet ตีผู้เล่น: เล่นท่า attack จนจบแล้วกลับท่าเดิม
        if (!m.skill && !m.tick && src?.sheet && this.anims.exists(`${src.sheet}_attack`)) this.afterWalk(src, () => {
          if (!src.body.active || src.dead) return;
          src.pose = "attack";
          src.bob?.pause(); src.body.y = 8;
          const ak = this.playSheet(src, "attack");
          src.body.once(Phaser.Animations.Events.ANIMATION_COMPLETE_KEY + ak, () => {
            src.pose = "";
            this.updatePose(src);
          });
        });
        break;
      }
      case "dead": {
        const v = this.views.get(m.id);
        if (v) this.setDead(v, true);
        if (m.id === this.me) this.onKnockedOut?.(m.cause);
        break;
      }
      case "dash":
        this.startDash(m);
        break;
      case "respawn": {
        const v = this.views.get(m.id);
        if (!v) break;
        this.endDash(v);
        this.setDead(v, false);
        if (m.id === this.me) this.onRevived?.();
        v.path = [];
        v.c.setPosition(center(m.x), center(m.y));
        v.dir = "south";
        this.updatePose(v);
        break;
      }
      case "daily": this.onDaily?.(m); break;
      case "premium": this.onPremium?.(m); break;
      case "pet_owned": this.onPetOwned?.(m.pets); break;
      case "pet": this.setPet(m.id, m.pet, m.name); break;
      case "notice": {
        const v = this.me ? this.views.get(this.me) : undefined;
        if (v) this.floatText(v.c.x, v.c.y - v.lift + v.topY - 12, m.text, "#ffe39a", 1600);
        this.onNotice?.(m.text);
        break;
      }
      case "exp":
        // EXP ลอยเหนือหัวเรา (exp_gain) ที่ตัวมอนเหลือแค่เบี้ย
        if (m.money) { this.floatText(center(m.x), center(m.y) - 12, `+${m.money} เบี้ย`, "#ffe39a", 1100); this.onMoney?.(m.money); }
        break;
      case "exp_gain": {
        this.onKill?.();   // นับตัวที่ล้มให้ป้ายสถานะบอท
        // ป๊อปอัพ EXP สีเขียวกลางจอเอาออกแล้ว (ผู้ใช้สั่ง) — EXP แสดงในรายการ "ได้รับ" ซ้ายจอ (onExpGain) · queueExpPopup/showExpPopup ยังอยู่ในโค้ด ไม่ถูกเรียก
        this.onExpGain?.(m);
        break;
      }
      case "mob_hp": {   // เลือดมอนฟื้นเอง (server)
        const v = this.views.get(m.id);
        if (v) { v.hp = m.hp; this.drawHp(v); }
        break;
      }
      case "regen": {
        const v = this.me ? this.views.get(this.me) : undefined;
        if (!v) break;
        const y = v.c.y - v.lift + v.topY - 6;
        if (m.hp) this.floatText(v.c.x - (m.sp ? 10 : 0), y, `+${m.hp}`, "#7ee08a", 900);
        if (m.sp) this.floatText(v.c.x + (m.hp ? 10 : 0), y, `+${m.sp}`, "#6cc8ff", 900);
        break;
      }
      case "warp":
        if (m.ch) setChannel(m.ch);   // กดย้ายช่องเอง: จำว่าเลือกช่องนี้ (Net ตัวถัดไป + เข้าแมพต่อ ๆ ไปอยู่ช่องนี้)
        // ไม่มี ch (ออกจากดันเจี้ยน/หอคอย/ตายแล้วกลับเมือง): คงช่องล่าสุดที่จำไว้ ไม่ล้างให้ระบบพากลับช่อง 1 (ผู้ใช้สั่ง 2026-10-15) · ช่องนั้นเต็ม server ถอยไปช่องที่ยังไม่เต็มเอง
        this.onAutoState?.(false);   // วาป/ย้ายช่อง: ออโต้หยุดตามเดิม ไม่ต่อให้เองในแมพใหม่
        {   // เดินเข้าวงวาปบัวทอง: กลีบหุบ + ลำแสง + ตัวละครสว่างลอยขึ้นจาง 0.6 วิ + แสงวาบเต็มจอ แล้วจึงเปลี่ยนแมพ (วาปทางอื่น/ซ่อนอยู่ = เปลี่ยนทันทีเหมือนเดิม)
          const meV = this.me ? this.views.get(this.me) : undefined;
          if (this.warpTimer !== null) { window.clearTimeout(this.warpTimer); this.warpTimer = null; }   // วาปใหม่มาระหว่างรอท่าเดิม: ใช้อันล่าสุดทันที
          const pt = meV && !this.fastForward() && !this.warpFxOn ? this.portals.find((x) => x.open && x.dest === m.map && Math.max(Math.abs(meV.c.x - x.center.x), Math.abs(meV.c.y - x.center.y)) <= Math.max(TILE * 4, x.radius * 1.5)) : undefined;
          if (pt && meV) {
            this.warpFxOn = true;
            pt.warpFx();
            const col = PORTAL_COLOR[pt.theme].a;
            meV.body.setTintFill(0xffffff);
            this.tweens.add({ targets: meV.body, alpha: 0, duration: 600, ease: "Cubic.easeIn" });
            this.tweens.add({ targets: [meV.inner, meV.oc], y: "-=26", alpha: 0, duration: 600, ease: "Cubic.easeIn" });   // ลอยขึ้นจาง (แถบเลือด/ชื่อตาม oc) · ไม่แตะ c ที่ระบบเดินเขียนทุกเฟรม
            this.time.delayedCall(380, () => this.cameras.main.flash(320, (col >> 16) & 255, (col >> 8) & 255, col & 255));
            this.warpTimer = window.setTimeout(() => { this.warpTimer = null; this.warpFxOn = false; this.onWarp?.(m.map, m.name); }, 650);   // นาฬิกาจริง: แท็บซ่อน/จอล็อกก็ยังวาป
          } else { this.warpFxOn = false; this.onWarp?.(m.map, m.name); }
        }
        break;
      case "cast":   // สกิลที่เรียน (server ยืนยันว่าใช้แล้ว): ปุ่มของเราเริ่มวงคูลดาวน์ (เอฟเฟกต์/สถานะอยู่ที่ statusHook)
        if (m.src === this.me) { if (m.cd !== undefined) this.castCd.set(m.skill, { cd: m.cd, at: this.time.now }); this.onSkillCast?.(m.skill, m.cd); this.lastCastAt = this.time.now; this.castLockUntil = this.time.now + skillMoveLockMs(m.skill); this.showSkillArea(m); }
        { const cm = SHAMAN_CAST_MS[m.skill] || fxCastMs(m.skill) || (/^(mage|muay|twin|gun)_[a-z]+_[atu]\d$/.test(m.skill) ? 1200 : 0); if (cm > 0) this.fxCastUntil.set(m.src, this.time.now + cm + 300); }   // สกิลสายทุกอาชีพ (ไม่ใช่บัฟ): ดาเมจช่วงนี้เป็นของสกิล ไม่เล่นท่าตี/ลูกกระสุนของตีปกติ
        // หลอดร่ายสกิล: เอาออกทั้งหมด (ผู้ใช้สั่ง 2026-10-17) · showCastBar ยังเก็บไว้ ไม่มีที่เรียกแล้ว
        if (this.othersQuiet(m.src)) { if (m.to) { this.blinkLand.set(m.src, m.to); this.landBlink(m.src, 0); } break; }
        let skillPlayed = false, blinkVia = false;
        if (this.buffVfx?.isSkill(m.skill) && !this.fastForward()) {   // ท่าสกิลที่เอฟเฟกต์วาดตัวละครเอง (มวย/ปืน/ดาบคู่/ฤๅษี) — server หน่วงดาเมจให้ตรงจังหวะของเอฟเฟกต์
          const s = this.views.get(m.src), t = m.dst ? this.views.get(m.dst) : undefined;
          const atPx = m.at ? { x: (m.at.x + 0.5) * TILE, y: (m.at.y + 0.5) * TILE } : undefined;
          const tw = atPx ?? (t ? { x: t.c.x, y: t.c.y } : undefined);   // ตำแหน่งเป้าจริง (พิกัดโลก) ให้เอฟเฟกต์ v3 ปรับระยะ
          const tg = m.tg?.map((id) => this.views.get(id)).filter((x): x is NonNullable<typeof x> => !!x).map((x) => ({ x: x.c.x, y: x.c.y, ...(x.mobType && MOBS[x.mobType]?.element ? { el: MOBS[x.mobType]?.element } : {}) }));   // ท่า V2: เป้าทั้งหมดตามลำดับ server (+ธาตุมอน ให้เอฟเฟกต์ธาตุเลือกสีที่เป้าแพ้)
          const landD = m.to && s ? { x: center(m.to.x) - s.c.x, y: center(m.to.y) - s.c.y } : undefined;   // สกิลพุ่ง: ระยะจากตัวเราถึงจุดลง (px โลก)
          skillPlayed = blinkVia = this.buffVfx?.playSkill(m.src, m.skill, tw && s ? tw.x - s.c.x : 0, tw, !!atPx, { tg, own: m.src === this.me, ...(landD ? { land: landD } : {}) }) != null;
          if (blinkVia && m.to && s) { s.c.setPosition(center(m.to.x), center(m.to.y)); s.path = []; s.wp = null; }   // ย้ายตัวจริงทันที (กล้องเลื่อนพร้อมท่าพุ่ง) · ภาพท่าตรึงไว้ที่เดิมแล้วพุ่งไปพอดีจุดนี้
          if (!skillPlayed && m.src !== this.me && this.buffVfx?.othersFull?.()) skillPlayed = true;   // เอฟเฟกต์ของคนอื่นเต็มเพดาน: ไม่เล่นเอฟเฟกต์โค้ดแทน (ก็หนักเมื่อหลายคนร่ายพร้อมกัน) · ดาเมจ/ตัวเลขยังขึ้นตามปกติ
        }
        if (!skillPlayed && isPathSkill(m.skill) && !this.fastForward()) {
          const sv = this.views.get(m.src), dv = m.dst ? this.views.get(m.dst) : undefined;
          const near = (m.tg ?? []).filter((id) => id !== m.dst).map((id) => this.views.get(id)).filter((v): v is NonNullable<typeof v> => !!v);   // เป้าที่ server เลือกไว้ (ลำดับเดียวกับที่ตี)
          const dfn = isArchFx(m.skill) ? this.skillsMsg?.defs.find((x) => x.id === m.skill) : undefined, dur = dfn?.effects.find((e) => e.label === "ระยะเวลา");
          const buffSec = dur ? (dur.values?.[m.lv - 1] ?? dur.base + dur.perLevel * (m.lv - 1)) : undefined;
          if (sv?.cls && FX_SKILLS[m.skill]?.buff) { /* บัฟ: ระบบสไปรต์อาชีพวาดออร่าตามสถานะบัฟเอง (buffVfx.spirit) */ }
          else if (!(sv && isArchFx(m.skill) && playArchFx({ scene: this, skill: m.skill, srcId: m.src, src: sv, dst: dv, others: near, reduce: this.markReduced, shakeScale: shakeScale(), buffSec }))) playPathFx(this, (id) => this.views.get(id), m, this.markReduced, shakeScale());
        }   // ท่าสกิลสาย: เอฟเฟกต์โค้ด (ลูกเวท/ระเบิด/วง/ลำแสง ตามสายและธาตุ)
        if (!skillPlayed && this.buffVfx?.isRain(m.skill) && !this.fastForward()) {   // ฝนกระสุน: กระสุนตกรอบเป้าที่กด (6 นัดไล่ตามเวลาที่ server ตี) · วงกว้าง 2 ช่อง
          const s = this.views.get(m.src), t = m.dst ? this.views.get(m.dst) : undefined, at = t ?? s;
          if (at) this.buffVfx?.playRain(m.skill, at.c.x, at.c.y, 6, TILE * 2);
        }
        if (!skillPlayed && this.buffVfx?.isSpray(m.skill) && !this.fastForward()) {   // ยิงรัวตามเฟรม: เล่นท่าสกิลของอาชีพ (slot ท้ายรหัส เช่น gunner_v1_a1 → a1) · hit แต่ละนัดมาตามจังหวะ server
          const s = this.views.get(m.src), t = m.dst ? this.views.get(m.dst) : undefined;
          if (s?.cls) s.cls.skill(m.skill.split("_").pop() ?? "", s && t ? t.c.x - s.c.x : 0, true);
        }
        if (this.buffVfx?.isBuff(m.skill)) {   // ท่าสกิลบัฟของอาชีพ (skill_buff) + บอก buffVfx ให้ปะทุที่เฟรมเกิดผลของท่า (รหัสสกิลอยู่ใน chunk ของ buffVfx ไม่อยู่ใน main)
          const s = this.views.get(m.src);
          if (s?.cls && !this.fastForward()) this.buffVfx?.hint(m.src, s.cls.skill("buff", 0) ?? 0);
        }
        if (m.to && !blinkVia) { this.blinkLand.set(m.src, m.to); this.landBlink(m.src, 0); }   // ไม่มีท่าที่วาดตัวละคร: เลื่อนไปจุดลงเลย   // สกิลพุ่ง: server ย้ายตัวแล้ว · ท่าที่วาดตัวละครจบแล้ววางตัวที่นี่ (skill-vfx-end) · ไม่มีท่า = เลื่อนไปเลย   // ไม่มีท่าที่วาดตัวละคร (เอฟเฟกต์สำรอง/เกินเพดาน): เลื่อนไปจุดลงเลย
        break;
      case "skill_hit": {
        if (this.fastForward()) break;
        if (this.othersQuiet(m.src)) { const qd = this.views.get(m.dst); if (qd) { qd.hp = m.hp; this.drawHp(qd); } break; }   // ซ่อนผู้เล่นอื่น: ไม่เล่นท่า/เอฟเฟกต์/ตัวเลข อัปเดตเลือดอย่างเดียว
        // สไปรต์รายอาชีพ: เล่นท่าสกิลของอาชีพ แล้วเอฟเฟกต์/ดาเมจเดิม (skillFx) เกิดที่เฟรมเกิดผล ~45% · ไม่มีท่า = เหมือนเดิม
        const s = this.views.get(m.src), t = this.views.get(m.dst);
        const wait = s?.cls ? s.cls.skill(m.skill, t ? t.c.x - s.c.x : 0) : null;
        if (wait) {
          if (m.src === this.me) this.onSkillCast?.(m.skill, m.cd ?? this.recentCd(m.skill));   // ปุ่มสกิลเริ่มคูลดาวน์ทันที ไม่รอเฟรมเกิดผล
          this.time.delayedCall(wait, () => this.skillFx(m, true));
        } else this.skillFx(m);
        break;
      }
      case "level_up": {
        const v = this.views.get(m.id);
        if (m.id === this.me) this.onMyLevelUp?.(m.level);   // เลเวลเราขึ้น (main.ts: ถึงเลเวลเลือกอาชีพ = เด้งหน้าเลือกอาชีพ)
        if (v && !this.fastForward()) this.levelUpFx(v);
        break;
      }
      case "heal": {
        const v = this.views.get(m.id);
        if (v && v.kind === "player") { v.hp = Math.min(v.maxHp, v.hp + m.amount); this.drawHp(v); }
        if (v && m.id !== this.me && !this.cameras.main.worldView.contains(v.c.x, v.c.y)) break;   // ฮีลคนนอกจอ: อัปเดตเลือดอย่างเดียว ไม่สร้างตัวเลข (ฮีลส่งทั้งห้อง · ตรวจ FPS ตก 2026-11-15)   // ฮีล/ยา: อัปเดตหลอดเลือด (ก่อนเช็กโหมดซ่อนคนอื่น)
        if (this.othersQuiet(m.id) || this.fastForward()) break;
        if (v && !spawnNumber(this, "heal", m.amount, v.c.x, v.c.y - v.lift + v.topY - 12, { quiet: true })) this.floatText(v.c.x, v.c.y - v.lift + v.topY - 9, `+${m.amount}`, "#7ee08a", 900);
        break;
      }
      case "mob_skill": {
        // บอสร่ายสกิล: เล่นท่าสกิล + ชื่อสกิลลอย + วงเตือนสี่เหลี่ยมตามระยะดาเมจ (server ตัดสินดาเมจ · นี่คือภาพเท่านั้น)
        const v = this.views.get(m.id);
        if (m.skill === "rage_end") { const a = v?.c.getByName("rage_aura"); if (a) { this.tweens.killTweensOf(a); a.destroy(); } break; }   // บอสเลิกสู้จนฟื้นเต็ม: ถอดออร่าคลั่ง
        if (m.skill === "statue_hits" || m.skill === "statue_break") { if (!this.fastForward() || m.skill === "statue_break") playFrostFx(this, m, { x: 0, y: 0 }, (id) => this.views.get(id)); break; }   // รูปปั้นน้ำแข็ง: ตัวนับตีแตก / แตก (ลบตัวนับเสมอ)
        if (m.skill === "tornado_end") { playWindFx(this, m, { x: 0, y: 0 }); break; }   // เก็บพายุเสมอ (ซ่อนจอ/พักจออยู่ก็ต้องเก็บ ไม่งั้นค้าง)
        if (m.skill === "tornado_pos") { if (v && !this.fastForward()) playWindFx(this, m, { x: v.c.x, y: v.c.y }); break; }   // พายุหมุนไล่ล่าของพระพาย (ตำแหน่งจาก server)   // พายุหมุนไล่ล่าของพระพาย (ตำแหน่งจาก server)
        if (m.skill === "wind_dir") { windDir(this, m.dx ?? 1, m.dy ?? 0); if (v && !v.c.getByName("rage_aura")) m.rage = true; else break; }   // พระพายพิโรธ: เปลี่ยนทิศลม (เข้าแมพทีหลัง = สร้างออร่า/เส้นลมด้วย)
        if (m.skill === "blink") {   // ปีศาจหงายหลังหายตัว: ซ่อนภาพ windupMs แล้วโผล่ที่ช่องหลังเป้า (server ย้ายตำแหน่งแล้ว)
          const d = m.areas?.[0];
          if (!v || !d) break;
          v.path = []; v.wp = null;
          const parts = [v.c, v.oc];
          const tok = (this.mobBlinkTok.get(v.id) ?? 0) + 1; this.mobBlinkTok.set(v.id, tok);
          const land = () => { if (this.views.get(v.id) !== v || this.mobBlinkTok.get(v.id) !== tok) return; this.mobBlinkTok.delete(v.id); v.path = []; v.wp = null; v.c.setPosition(center(d.x), center(d.y)); if (v.lbl && !v.culled && v.c.visible) v.lbl.visible = true; this.tweens.killTweensOf(parts); for (const o of parts) o.setAlpha(1); };
          if (this.fastForward()) { land(); break; }
          if (v.lbl) v.lbl.visible = false;
          this.tweens.add({ targets: parts, alpha: 0, duration: 150 });
          this.time.delayedCall(m.windupMs, () => { if (this.views.get(v.id) !== v || this.mobBlinkTok.get(v.id) !== tok) return; land(); for (const o of parts) o.setAlpha(0); this.tweens.add({ targets: parts, alpha: 1, duration: 180 }); });
          break;
        }
        if (!v || this.fastForward()) break;
        if (m.name) this.floatText(v.c.x, v.c.y - v.lift + v.topY - 30, m.name, m.rage ? "#ff9a5a" : "#e6c8ff", 1700);
        const lateRage = (m.skill === "rage_bolt" && v.mobType === STORM_BOSS_TYPE) || (m.skill === "hail_bolt" && v.mobType === FROST_BOSS_TYPE) || (m.skill === "gold_bolt" && v.mobType === NAGA_BOSS_TYPE) || (m.skill === "wind_dir" && v.mobType === WIND_BOSS_TYPE);   // เข้าแมพหลังบอสคลั่ง: สร้างออร่า/อากาศพายุจากฟ้าผ่ารอบแรกที่เห็น
        if ((m.rage || lateRage) && !v.c.getByName("rage_aura")) {   // ร่างคลั่ง (ท้าวยักษ์ทอง): ออร่าเปลวทองใต้ตัว (ภาพ fx_rage_aura ของแพ็ก · ยังไม่โหลด = วงรี) ค้างจนตาย (ลูกของ container หายไปพร้อมตัวมอน)
          const img = v.mobType === GUARDIAN_TYPE && !this.fastForward() ? guardianRage(this, { x: v.c.x, y: v.c.y }, v.body.displayWidth)
            : v.mobType === FLAME_BOSS_TYPE && !this.fastForward() ? flameRage(this, { x: v.c.x, y: v.c.y }, v.body.displayWidth, v.body.displayHeight)   // ทศกัณฐ์: วงสิบพักตร์หลังหัว
            : v.mobType === STORM_BOSS_TYPE && !this.fastForward() ? stormRage(this, { x: v.c.x, y: v.c.y }, v.body.displayWidth, v.body.displayHeight)   // รามสูร: วงพายุหลังตัว
            : v.mobType === RAHU_BOSS_TYPE && !this.fastForward() ? rahuRage(this, { x: v.c.x, y: v.c.y }, v.body.displayWidth, v.body.displayHeight)   // พระราหู: จันทร์เลือดหลังตัว
            : v.mobType === WIND_BOSS_TYPE && !this.fastForward() ? windRage(this, { x: v.c.x, y: v.c.y }, v.body.displayWidth, v.body.displayHeight)   // พระพาย: พัดทิพย์หลังตัว
            : v.mobType === FROST_BOSS_TYPE && !this.fastForward() ? frostRage(this, { x: v.c.x, y: v.c.y }, v.body.displayWidth, v.body.displayHeight)   // นางพญาหิมวันต์: ออร่าน้ำแข็งหลังตัว
            : v.mobType === NAGA_BOSS_TYPE && !this.fastForward() ? nagaRage(this, { x: v.c.x, y: v.c.y }, v.body.displayWidth, v.body.displayHeight) : null;   // พญานาคราช: เปลวทองดำหลังตัว
          const aura = (img ?? this.add.ellipse(0, 4, 120, 44, v.mobType === STORM_BOSS_TYPE ? 0x7fd4ff : v.mobType === RAHU_BOSS_TYPE ? 0xff2a5a : v.mobType === WIND_BOSS_TYPE ? 0x9effd8 : v.mobType === FROST_BOSS_TYPE ? 0xbfeaff : v.mobType === NAGA_BOSS_TYPE ? 0xffc640 : 0xff7a2a, 0.35).setBlendMode(Phaser.BlendModes.ADD)).setName("rage_aura");
          v.c.addAt(aura, 0);
          if (v.mobType === NAGA_BOSS_TYPE) nagaWeather(this, () => aura.active && v.c.active && this.views.get(v.id) === v);   // ทองหลอม: ฝนทองทั้งจอ จนตาย/เลิกคลั่ง
          if (v.mobType === FROST_BOSS_TYPE) frostWeather(this, () => aura.active && v.c.active && this.views.get(v.id) === v);   // พายุหิมะ: หิมะทั้งจอ จนตาย/เลิกคลั่ง
          if (v.mobType === WIND_BOSS_TYPE) windWeather(this, () => aura.active && v.c.active && this.views.get(v.id) === v);   // พระพายพิโรธ: เส้นลมทั้งจอตามทิศลม จนตาย/เลิกพิโรธ
          if (v.mobType === STORM_BOSS_TYPE) stormWeather(this, () => aura.active && v.c.active && this.views.get(v.id) === v);   // รามสูรคลั่ง: จอมืด + ฝนตก จนตาย/เลิกคลั่ง
          {   // ตัวจับเวลาเดียวต่อออร่า: ทศกัณฐ์เดินทิ้งรอยไฟทุก ~1 ช่อง · ออร่าถูกถอด (rage_end)/ตัวตายหาย = หยุด + หยุด tween วน
            let lx = v.c.x, ly = v.c.y, flip = false;
            const flame = v.mobType === FLAME_BOSS_TYPE;
            const ev = this.time.addEvent({ delay: 200, loop: true, callback: () => {
              if (!aura.active || !v.c.active || this.views.get(v.id) !== v) { ev.remove(); this.tweens.killTweensOf(aura); return; }
              if (!flame || Math.hypot(v.c.x - lx, v.c.y - ly) < TILE * 0.9) return;
              flip = !flip; lx = v.c.x; ly = v.c.y;
              if (v.c.visible) flameStep(this, v.c.x, v.c.y, flip);
            } });
          }
          this.tweens.add({ targets: aura, scaleX: aura.scaleX * (img ? 1.08 : 1.25), scaleY: aura.scaleY * (img ? 1.08 : 1.25), alpha: img ? 1 : 0.6, duration: 600, yoyo: true, repeat: -1, ease: "Sine.easeInOut" });
        }
        if (m.anim && v.sheet && this.anims.exists(`${v.sheet}_${m.anim}`)) {
          v.pose = "attack";
          v.bob?.pause(); v.body.y = 8;
          const bk = this.playSheet(v, m.anim);
          v.body.once(Phaser.Animations.Events.ANIMATION_COMPLETE_KEY + bk, () => { v.pose = ""; this.updatePose(v); });
        }
        const quiet = m.skill === "oarsweep" || m.skill === "slam" || m.skill === "elec_ground" || m.skill === "rage_bolt" || m.skill === "hail_bolt" || m.skill === "gold_bolt" || m.skill === "eclipse_hit" || m.skill === "wheel_spin" || m.skill === "wind_blade" || m.skill === "wind_dir";   // ท่าตีธรรมดาของมอน (ฝีพายกวาด/กุมภัณฑ์ทุบ): ไม่สั่นจอ
        if (!m.rage && !(m.marks && m.skill === "prison") && m.skill !== "devour" && m.skill !== "eclipse_hit" && m.skill !== "wind_tornado" && m.skill !== "wind_blade" && m.skill !== "wind_dir" && !(m.marks && m.skill === "frost_statue") && m.skill !== "naga_flood" && m.skill !== "naga_geyser" && !(m.marks && m.skill === "naga_bind")) playBossSkillFx(this, m, v.c.x, v.c.y, quiet ? () => {} : (ms) => this.cameras.main.shake(ms, 0.005));   // กรงอัสนี (marks) = วงติดตัวผู้เล่น วาดใน bossSkillFxStorm แทน
        if (!m.rage && v.mobType === GUARDIAN_TYPE) playGuardianFx(this, m, { x: v.c.x, y: v.c.y });
        if (!m.rage && (v.mobType === FLAME_BOSS_TYPE || (m.skill === "slam" && v.mobType === "flame_brute"))) playFlameFx(this, m, { x: v.c.x, y: v.c.y });
        if (!m.rage && (v.mobType === WIND_BOSS_TYPE || m.skill === "wheel_spin" || m.skill === "wind_blade") && this.nearMe(v.c.x, v.c.y, 1400)) playWindFx(this, m, { x: v.c.x, y: v.c.y });   // ภาพสกิลพระพาย / กังหันหมุนฟัน / ใบมีดลมทะลุ
        if (!m.rage && (v.mobType === NAGA_BOSS_TYPE || (m.skill === "slam" && v.mobType === "amber_titan")) && this.nearMe(v.c.x, v.c.y, 1400)) playNagaFx(this, m, { x: v.c.x, y: v.c.y }, (id) => this.views.get(id));   // ภาพสกิลพญานาคราช / อสูรหินอำพันทุบพื้น
        if (!m.rage && (v.mobType === FROST_BOSS_TYPE || (m.skill === "slam" && v.mobType === "snow_yaksha")) && this.nearMe(v.c.x, v.c.y, 1400)) playFrostFx(this, m, { x: v.c.x, y: v.c.y }, (id) => this.views.get(id));   // ภาพสกิลนางพญาหิมวันต์ / ยักษ์หิมะทุบพื้น
        if (!m.rage && v.mobType === RAHU_BOSS_TYPE && this.nearMe(v.c.x, v.c.y, 1100)) playRahuFx(this, m, { x: v.c.x, y: v.c.y }, (id) => this.views.get(id));   // ภาพสกิลพระราหู (ราหูอมจันทร์: จอมืด + วงแสงจันทร์แทนวงเตือนแดง)
        if (!m.rage && (v.mobType === STORM_BOSS_TYPE || m.skill === "elec_ground" || (m.skill === "slam" && v.mobType === "sky_drummer"))) playStormFx(this, m, { x: v.c.x, y: v.c.y }, (id) => this.views.get(id));   // ภาพสกิลรามสูร / คชสารทิ้งพื้นไฟฟ้า   // ภาพสกิลทศกัณฐ์ / กุมภัณฑ์ทุบพื้น   // ภาพสกิลจากแพ็ก (ทุบ/หมุน/ราก/ฝน/กระโดด) ทับบนวงเตือน   // วงเตือน/ระเบิดวาดด้วยโค้ด (client/src/bossSkillFx.ts) · ร่างคลั่ง = ออร่าอย่างเดียว
        break;
      }
      // สกิลบอสถ้ำกระจกมายา: server ตัดสินทุกอย่าง · นี่คือภาพ/ตัวเลขตามแผนที่ server ส่ง (client/src/bossFx/)
      case "boss_skill_start": if (!this.fastForward()) playBossSkill(this, m, this.bossFxCtx()); break;
      case "boss_skill_hit": onBossHit(this, m, this.bossFxCtx()); break;
      case "boss_skill_cancel": onBossCancel(this, m, this.bossFxCtx()); break;
      case "boss_cut": onBossCut(this, m, this.bossFxCtx()); break;
      case "boss_element": onBossElement(this, m, this.bossFxCtx()); if (isWbMap(this.mapId)) ensureWbFx(this); break;   // บอสโลก: โหลดภาพสกิลตอนบอสเริ่มสู้
      case "boss_shield": onBossShield(this, m, this.bossFxCtx()); break;   // บอสโลก: โล่ม่านน้ำ
      case "boss_form":
        if (this.fastForward()) this.applyBossForm(m); else onBossForm(this, m, this.bossFxCtx());
        break;
      case "die": {
        const v = this.views.get(m.id);
        this.summonSfx(v, "death");   // ผีของเราตาย (ผีพราย · กุมารไม่มีไฟล์ = เงียบ)
        if (isBossVis(v?.mobType)) resetBossFx(this);   // บอสตาย: ล้างเอฟเฟกต์/แถบร่ายที่ค้าง
        if (v && v.mobType?.startsWith("puroi_ghost_") && !this.fastForward()) puroiPretaDeath(bossFxOf(this), v.c.x, v.c.y);
        if (v && v.mobType?.startsWith("chalawan_croc_") && !this.fastForward()) chalawanCrocDeath(bossFxOf(this), v.c.x, v.c.y);   // ลูกจระเข้ตาย: ประกายเกล็ดแตก   // ผีเปรตตาย: พระหลากสีกระเด็น + ควันเทา (แพ็ก dungeon_puroi 3)
        if (m.id === this.targetId) this.setTarget(null);
        if (v?.gsKind) this.siege?.unbind(m.id);   // สิ่งก่อสร้างพัง: ภาพเลิกรับการกด (ภาพพังมาจาก gs_state/gs_fx)
        if (v && this.mobBlinkTok.delete(m.id)) { this.tweens.killTweensOf([v.c, v.oc]); v.c.setAlpha(1); v.oc.setAlpha(1); }   // ตายระหว่างหายตัว: ให้เห็นท่าตาย
        if (v && this.fastForward()) { this.removeView(m.id); break; }   // ซ่อนอยู่: ลบซากทันที ไม่เล่นท่าตาย
        if (v) {
          if (v.culled) { v.culled = false; v.c.setVisible(true); v.oc.setVisible(true); }   // ตายตอนถูกซ่อนนอกจอ: ซากต้องเห็นเมื่อกล้องเลื่อนไปถึง
          this.views.delete(m.id);
          v.body.disableInteractive();   // ซากไม่รับการกดอีก (เดิมกดโดนซาก = สั่งตีมอนที่ตายแล้ว ตัวเลยไม่เดิน)
          if (v.sheet && this.anims.exists(`${v.sheet}_death`)) {
            // มอนจาก sheet: เล่นท่าตายจนจบ แล้วค่อยจางหาย
            v.bob?.stop(); v.body.y = 8; v.hpBar?.clear();
            v.pose = "death";
            this.playSheet(v, "death");
            v.body.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
              v.body.setTint(CORPSE_TINT);   // ซากสีเทาค้างอยู่ CORPSE_GREY_MS แล้วจางหาย
              this.tweens.add({ targets: [v.c, v.oc], alpha: 0, delay: CORPSE_GREY_MS, duration: 300, onComplete: () => { v.c.destroy(); v.oc.destroy(); this.labels.destroy(v.lbl); } });
            });
          } else {
            v.body.setTint(CORPSE_TINT);
            this.tweens.add({ targets: [v.c, v.oc], alpha: 0, scaleY: 0.2, delay: CORPSE_GREY_MS, duration: 300, onComplete: () => { v.c.destroy(); v.oc.destroy(); this.labels.destroy(v.lbl); } });
          }
        }
        break;
      }
      case "stats":
        this.updateStats(m.self);
        break;
      case "stats_d": {   // ค่าสถานะเฉพาะช่องที่เปลี่ยน: รวมกับชุดล่าสุดแล้วทำเหมือน stats เต็ม
        if (!this.lastSelf) break;   // ยังไม่มีฐาน (ไม่ควรเกิด: welcome มาก่อนเสมอ)
        const s = { ...this.lastSelf, ...m.set } as PlayerStats;
        for (const k of m.del) delete (s as unknown as Record<string, unknown>)[k];
        this.updateStats(s);
        break;
      }
      case "enhance_result":
      case "enhance_error":
      case "apply_element_result":
      case "apply_element_error":
      case "forge_result":
      case "forge_error":
      case "enhance_move_result":   // ย้ายตีบวก (ผู้ใช้สั่ง 2026-11-01 · แพ็ก blacksmith_pack)
      case "enhance_move_error":
      case "reroll_result":   // รีออฟที่ช่างตีบวก (2026-11-01)
      case "reroll_error":
      case "card_result":   // ใส่/ถอดการ์ดที่ช่างตีบวก (แพ็ก blacksmith v2)
      case "card_error":
      case "unelem_result":   // ถอดธาตุ (แพ็ก blacksmith v2)
      case "unelem_error":
      case "pluk_result":   // ปลุกเสก (แพ็ก blacksmith ชุดใหม่ 2026-11-09)
      case "pluk_error":
      case "yan_state":   // ลงยันต์ (แพ็ก blacksmith_pack 2)
      case "yan_result":
      case "yan_error":
        this.onEnhanceMsg?.(m);
        break;
      case "box_open": this.onBoxOpen?.(m); break;   // เปิดกล่อง: ป๊อปอัพของที่ได้ (ui/boxPopup.ts)
      case "stat_ok":
      case "stat_error":
        this.onStatReply?.(m);
        break;
      case "skills": this.skillsMsg = m; this.onSkillMsg?.(m); break;
      case "skill_ok":
      case "skill_error": this.onSkillMsg?.(m); break;
      case "aura": this.fx.aura(m); break;
      case "combo": this.fx.combo(m); break;
      case "status": this.fx.status(m); break;
      case "shield": this.fx.shield(m); break;
      case "target":
        this.setTarget(m.id);
        break;
      case "bot_report": (window as unknown as { __botReportPending?: unknown }).__botReportPending = m.r; document.dispatchEvent(new CustomEvent("bot-report", { detail: m.r })); break;   // รายงานบอทออฟไลน์ (main.ts เปิดหน้าต่าง)
      case "bot_stamina": document.dispatchEvent(new CustomEvent("bot-stamina", { detail: { leftMs: m.leftMs, limitMs: m.limitMs } })); break;   // หน้าต่าง/ป้ายบอทแสดงเวลาที่เหลือ
      case "auto":
        this.autoOn = m.on; this.onAutoState?.(m.on);
        this.autoBtn.classList.toggle("on", m.on);
        this.autoBtn.setAttribute("aria-pressed", String(m.on));
        this.botRing = m.on && m.cx !== undefined && m.cy !== undefined && m.r ? { cx: m.cx, cy: m.cy, r: m.r } : null;   // วงบอท (ศูนย์กลาง = ช่องที่กด AUTO)
        this.drawBotRing();
        break;
    }
  }

  // ---------- เงานุ่ม ----------

  /** เงานุ่มใต้เท้า: ภาพ shadow_soft กว้าง w สูง h (ค่าเริ่ม 0.3 เท่าของความกว้าง) */
  private softShadow(x: number, y: number, w: number, h = w * 0.3, key = "shadow_soft") {
    return this.add.image(x, y, key).setDisplaySize(w, h);
  }

  /** เงาผู้เล่น/NPC: เข้มและกว้างกว่าเงามอน ให้เห็นชัดบนหญ้า (bw = ความกว้างตัวที่เห็น) */
  private charShadow(x: number, y: number, bw: number) {
    const w = Math.max(18, 0.95 * bw);
    return this.softShadow(x, y, w, w * 0.34, "shadow_char");
  }

  private bodyWidthCache = new Map<string, number>();
  /** ความกว้างของตัวที่มองเห็นจริงในภาพ (ขอบพิกเซลทึบซ้าย-ขวา) วัดครั้งเดียวต่อ texture ไว้คิดขนาดเงา */
  private visibleWidth(key: string): number {
    const hit = this.bodyWidthCache.get(key);
    if (hit !== undefined) return hit;
    let w = 22;
    try {
      const img = this.textures.get(key).getSourceImage() as HTMLImageElement | HTMLCanvasElement;
      const cv = document.createElement("canvas");
      cv.width = img.width; cv.height = img.height;
      const cx = cv.getContext("2d", { willReadFrequently: true })!;
      cx.drawImage(img, 0, 0);
      const d = cx.getImageData(0, 0, cv.width, cv.height).data;
      let x0 = cv.width, x1 = -1;
      for (let yy = 0; yy < cv.height; yy++)
        for (let xx = 0; xx < cv.width; xx++)
          if (d[(yy * cv.width + xx) * 4 + 3] > 40) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; }
      if (x1 >= x0) w = x1 - x0 + 1;
    } catch { /* ใช้ค่าเริ่มต้น */ }
    this.bodyWidthCache.set(key, w);
    return w;
  }

  // ---------- entity ----------

  private addView(e: EntityState) {
    this.removeView(e.id);
    const c = this.add.container(center(e.x), center(e.y));
    const isMob = e.kind === "mob";
    const sheetName = isMob && e.mobType ? MOBS[e.mobType]?.sheet : undefined;
    const sheet = sheetName ? this.sheets.get(sheetName) : undefined;
    let sprite: string | null = null;
    if (!isMob) {
      try { sprite = this.lookSprite(e.look ?? DEFAULT_LOOK); }
      catch (err) {   // สร้างภาพตามสีผม/สีตาไม่ได้ (เช่นบนมือถือ) → ใช้รูปลักษณ์พื้นฐานแทน ตัวละครยังเข้าเกมได้
        console.error("lookSprite", err); (window as unknown as { __diag?: (s: string) => void }).__diag?.(`lookSprite ${JSON.stringify(e.look)} ${String(err).slice(0, 100)}`); (window as unknown as { __diagSend?: (k: string) => void }).__diagSend?.("look-sprite-failed");
        sprite = this.lookSprite({ ...DEFAULT_LOOK, gender: e.look?.gender ?? "male" });
      }
    }
    // มอนที่ยังไม่มีภาพ: ไม่ขึ้นสไลม์ชมพู — โหลดภาพตามต้องการแล้วสร้างใหม่ (รอระหว่างนั้นซ่อนตัว) · โหลดล้ม/ไม่รู้จักรหัส = ภาพ "?" สีเทา + รายงานรหัสมอน
    let waitSheet: string | undefined;
    if (isMob) {
      const def = e.mobType ? MOBS[e.mobType] : undefined;
      if (!def) this.reportMissingMob(e.mobType ?? "(ไม่มีรหัส)", "client ไม่รู้จักรหัสมอนนี้ (client เก่ากว่า server?)");
      else if (!def.sheet) { if (!def.structure) this.reportMissingMob(e.mobType!, "ไม่มี sheet ใน MOBS"); }   // สิ่งก่อสร้างศึกชิงเมือง: ไม่มี sheet โดยตั้งใจ (ภาพอยู่ siege/siegeWorld.ts)
      else if (!sheet && this.sheetState.get(def.sheet) !== "failed") { waitSheet = def.sheet; this.ensureSheet(def.sheet); }
    }
    const tex = sprite ? `${sprite}_south` : sheet ? `${sheet.name}_walk_0` : "mob_unknown";
    let body: Phaser.GameObjects.Sprite, topY: number;
    if (sprite) {
      // ผู้เล่น 48px: เท้าอยู่บรรทัด 45 ตั้ง origin ให้เท้าตรงกลางช่อง
      body = this.add.sprite(0, 8, tex).setOrigin(0.5, 45 / 48);
      topY = 8 - 45 + 2;
    } else if (sheet) {
      // มอนจาก sheet: จุดยึดที่เท้าตาม sheet.json วางระดับเดียวกับเท้าผู้เล่น
      const bs = isMob && e.mobType && !e.ally ? BOSS_DISPLAY_SCALE[e.mobType] ?? 1 : 1;   // บอสแมพสวรรค์: ขยายภาพให้ใหญ่สมเป็นบอส (ผู้ใช้สั่ง 2026-11-26)
      body = this.add.sprite(0, 8, tex).setOrigin(sheet.anchor.x / sheet.frameWidth, sheet.anchor.y / sheet.frameHeight).setScale(bs);
      topY = 8 - sheet.anchor.y * bs;
    } else {
      body = this.add.sprite(0, 4, tex).setOrigin(0.5, 1);
      topY = 4 - body.height;
    }
    const gsKind = isMob && e.mobType ? MOBS[e.mobType]?.structure : undefined;
    if (gsKind) {   // ศึกชิงเมือง: สิ่งก่อสร้างไม่วาดตัวมอน · เลขดาเมจลอยราวกลางภาพสิ่งก่อสร้าง (จุดยึด GS_OBJ ขนาดจริง)
      body.setVisible(false);
      const o = gsKind === "stone" ? GS_OBJ.stone : GS_OBJ.gates[gsKind], im = GS_OBJ.img[gsKind === "stone" ? "citystone" : "gate_0"];
      topY = o.y - im.ay * 0.6 - center(e.y);
    }
    const lv = isMob && e.mobType && !e.ally ? MOBS[e.mobType]?.level : undefined;
    const lbl = this.labels.create(lv ? `${e.name} Lv.${lv}` : e.name, isMob ? "mob" : "player", c.x, c.y, isMob ? (e as { element?: unknown }).element : undefined, !!e.vip);
    if (!isMob && e.gtag) this.labels.setTag(lbl, e.gtag);   // คำย่อกิลด์หน้าชื่อ
    if (!isMob && e.ttl != null) this.labels.setTitle(lbl, e.ttl);   // ฉายา (ความสำเร็จ) เหนือชื่อ
    if (!isMob && e.np) this.labels.setPlate(lbl, e.np);   // กรอบชื่อจากร้านทอง
    if (e.kind === "player") lbl.party = partyNames.has(e.name);   // เพื่อนร่วมปาร์ตี้: ไม่โดน "ซ่อนชื่อผู้เล่นอื่น"
    if (!isMob && e.id === this.me && this.mySp.maxSp > 0) this.labels.setBars(lbl, e.hp, e.maxHp, this.mySp.sp, this.mySp.maxSp);
    else if (!isMob && e.id !== this.me && e.maxHp > 0) this.labels.setBars(lbl, e.hp, e.maxHp);   // ผู้เล่นอื่น: หลอดเลือดอย่างเดียว   // หลอด HP/SP ใต้ชื่อตัวเอง (วิวสร้างใหม่ตอนเปลี่ยนแมพ)
    if (gsKind) lbl.el.style.display = "none";   // สิ่งก่อสร้าง: ไม่มีป้ายชื่อมอน (HUD ศึกมีแถบเลือด · siegeWorld วาดแถบเล็กตอนเป็นเป้า/โดนตี)
    if (!isMob && e.id === this.me) { this.labels.setSelf(lbl); this.myCos = { wing: e.wing ?? null, wskin: e.wskin ?? null, np: e.np ?? null, costume: e.costume ?? null }; this.syncSpwIcon(); this.onMyCosmetic?.(); }   // ชื่อตัวเอง: ขนาดปรับได้ใน ตั้งค่า
    // เงาวงรีที่พื้นใต้เท้า (อยู่กับที่ ไม่ขยับตามตัวตอนเด้ง/เดิน/ท่ายืน): มอนจาก sheet และผู้เล่น
    const inner = this.add.container(0, 0);
    if (sprite) inner.add(this.charShadow(0, 7, this.visibleWidth(tex)).setName("shadow"));   // name: ลานบอสซ่อนตัวคนไกล (applyLean) ย้ายเงานี้ออกมาใช้แทนตัว   // ผู้เล่น: เงาเข้ม (ผู้ใช้ขอ 2026-10-21)
    else if (sheet && !(e.mobType && MOBS[e.mobType]?.noShadow)) inner.add(this.softShadow(0, 7, 0.7 * this.visibleWidth(tex) * body.scaleX));   // มอน: เงานุ่ม กว้าง 0.7 เท่าของตัวที่เห็น · noShadow = ไม่มีเงา (ผีเปรตปู่ร้อยพระ ตามแพ็ก)
    inner.add(body);
    c.add(inner);
    const oc = this.add.container(c.x, c.y, []).setDepth(90000);   // แถบ HP เท่านั้น (ชื่อ/ลูกแก้วธาตุเป็น DOM overlay)

    let hpBar: Phaser.GameObjects.Graphics | null = null;
    if (isMob && !gsKind) {
      hpBar = this.add.graphics();
      oc.add(hpBar);
      // พื้นที่แตะใหญ่กว่าตัว เพื่อให้กดบนมือถือง่าย
      if (!e.ally || (e.ally !== this.me && isPkZone(getCurrentChannel(), this.mapId))) {   // ผีที่เรียก: ของเรากดเป็นเป้าไม่ได้ · ผีคนอื่นในช่อง PK กดตีได้ (server ตรวจกติกา PK)
        body.setInteractive(new Phaser.Geom.Circle(body.width / 2, body.height / 2, 22), Phaser.Geom.Circle.Contains);
        body.setData("mobId", e.id);
      }
      // Poring เด้งดึ๋ง / มอนจาก sheet ใช้ท่ายืนเป็นการขยับขึ้นลงด้วยโค้ด (หยุดตอนเดิน ดู updatePose)
      if (!sheet) this.tweens.add({
        targets: body, scaleY: 0.86, scaleX: 1.1, yoyo: true, repeat: -1,
        duration: 380 + Math.random() * 120, ease: "Sine.easeInOut",
      });
    }
    const bob = sheet
      ? this.tweens.add({ targets: body, y: 7, yoyo: true, repeat: -1, duration: 450 + Math.random() * 150, ease: "Sine.easeInOut", paused: true })
      : null;

    const v: View = {
      id: e.id, kind: e.kind, gtag: (e as { gtag?: string }).gtag || undefined, c, oc, lbl, body, hpBar, inner, lift: 0, outfit: null, pants: null, skin: null, weapon: null, wover: null, swing: { a: 0, on: false }, hp: e.hp, maxHp: e.maxHp, path: e.path.slice(), moveMs: e.moveMs,
      mobType: e.mobType, sprite, look: e.look ?? null, dead: !!e.dead, breathing: false, breath0: Math.random() * BREATH_MS * 2, sheet: sheet?.name ?? null, bob, topY, name: e.name, dir: "south", pose: "", acting: false, actDir: "", red: null, dash: null, cls: null, clsWant: null, wings: null, aura: null,
    };
    if (e.vip) v.vip = true;
    if (gsKind) { v.gsKind = gsKind; this.siege?.bind(e.id, gsKind, e.hp, e.maxHp); }
    if (e.ally) { v.ally = e.ally; lbl.el.classList.add("k-ally"); if (e.mobType === "summon_kuman" && this.kumanBuffed.has(e.ally)) this.time.delayedCall(0, () => this.setAllySheet(v, "summon-kuman-buff")); if (e.left) { v.endAt = performance.now() + e.left; v.tEl = document.createElement("span"); v.tEl.className = "sm-t"; lbl.el.appendChild(v.tEl); this.allyTimers.add(v); } }   // ผีที่เรียก: นับถอยหลังวินาทีที่เหลือ
    this.views.set(e.id, v);
    if (isMob && e.mobType === GUARDIAN_TYPE) ensureGuardianFx(this);
    if (isMob && (e.mobType === FLAME_BOSS_TYPE || e.mobType === "flame_brute")) ensureFlameFx(this);
    if (isMob && (e.mobType === STORM_BOSS_TYPE || e.mobType === "thunder_elephant" || e.mobType === "sky_drummer")) ensureStormFx(this);
    if (isMob && e.mobType === RAHU_BOSS_TYPE) ensureRahuFx(this);
    if (isMob && (e.mobType === NAGA_BOSS_TYPE || e.mobType === "amber_titan")) ensureNagaFx(this);
    if (isMob && (e.mobType === FROST_BOSS_TYPE || e.mobType === "snow_yaksha" || e.mobType === "ice_statue")) ensureFrostFx(this);
    if (isMob && (e.mobType === WIND_BOSS_TYPE || e.mobType === "golden_wheel_asura" || e.mobType === "wind_flag_spirit")) ensureWindFx(this);   // โหลดภาพสกิลไว้ก่อนบอสเริ่มร่าย
    if (isMob && isBossVis(e.mobType)) {   // บอสถ้ำกระจก: โหลดภาพร่าง 2–3 ล่วงหน้า · ตัวสร้างใหม่ใส่ร่างล่าสุดที่ server เคยบอก
      for (const bf of BOSS_VIS[e.mobType!].slice(1)) this.ensureSheet(bf.sheet);
      const bfm = this.bossFormOf.get(e.id);
      this.setBossSheet(v, bfm ?? 0);   // ใส่สเกล/ภาพของร่างที่แสดงอยู่เสมอ (ร่าง 1 ด้วย)
    }
    if (e.kind === "player" && e.pet) this.setPet(e.id, e.pet, e.petName);
    if (waitSheet) {   // รอภาพ: ซ่อนตัว/ป้ายชื่อ/แถบเลือด จนกว่าจะโหลดเสร็จแล้วสร้างใหม่
      (this.waitingMobs.get(waitSheet) ?? this.waitingMobs.set(waitSheet, new Map()).get(waitSheet)!).set(e.id, e);
      c.setVisible(false); oc.setVisible(false); lbl.visible = false;
    }
    if (!isMob) v.costume = e.costume ?? null;   // ก่อน setClass: ชุดครุฑเลือกแผ่นตั้งแต่แรก
    if (!isMob) this.setClass(v, e.id === this.me && this.myCls ? this.myCls : e.cls ?? null);
    if (!isMob && sprite && hasDemonWings(e.name)) ensureWingSheet(this, () => { if (this.views.get(v.id) === v && !v.wings && v.body.active) v.wings = new CostumeWings(this, v.inner, v.body); });
    if (!isMob && sprite && hasPurpleAura(e.name)) v.aura = new CostumeAura(this, v.inner, v.body);
    if (!isMob && sprite && e.wing) this.setWing(v, e.wing);
    if (!isMob && e.rb) this.applyRebirth(v, e.rb);   // จุติ: ตราดอกบัวหน้าชื่อ + ออร่า
    if (!isMob && e.wskin) this.setWeaponSkin(v, e.wskin);
    if (e.dead) this.setDead(v, true);
    if (!isMob && e.mount) this.setMount(v, e.mount);   // ขี่สัตว์ขี่อยู่ตอนเห็นครั้งแรก
    this.updatePose(v);
    this.drawHp(v);
    c.setDepth(c.y);
  }

  /** ของหล่นบนพื้น: รูป 16px ในช่องที่มอนตาย กดได้ทั้งช่อง (pop = เพิ่งหล่นจากมอน ให้เด้งออกมา) */
  /** เฟรมท่าต่อย/ก้มเก็บ/โดนตี (กว่า 100 ไฟล์) โหลดหลังเข้าแมพ ไม่ให้ขวางหน้าโหลด · เสร็จแล้วสร้าง animation ให้ตัวที่อยู่ในฉากแล้วเติมให้ (ตัวที่มาทีหลังสร้างเต็มชุดเองตอนปกติ) */
  private loadLateActionFrames() {
    const tables: [string, Record<string, Record<string, { frames: number }>>, (g: string, d: string, i: number) => string][] = [
      ["punch", PUNCH_ANIMS, punchFrameUrl], ["pickup", PICKUP_ANIMS, pickupFrameUrl], ["hurt", HURT_ANIMS, hurtFrameUrl],
      ["skill1", SKILL_ANIMS.skill1, skillAnimFrameUrl("skill1")], ["skill2", SKILL_ANIMS.skill2, skillAnimFrameUrl("skill2")],
    ];
    let queued = 0;
    for (const [kind, tbl, url] of tables)
      for (const [g, dirs] of Object.entries(tbl))
        for (const [d, p] of Object.entries(dirs))
          for (let i = 0; i < p.frames; i++) { const key = `base_${g}_${kind}_${d}_${i}`; if (!this.textures.exists(key)) { packedImage(this, key, url(g, d, i)); queued++; } }
    const finish = () => {
      if (!this.sys.isActive()) return;   // วาป/เริ่มฉากใหม่ไปแล้ว: ฉากใหม่จะโหลดเอง
      this.lateActionsReady = true;   // ท่าครั้งเดียวสร้างทีหลังเมื่อจะใช้ (ensureActionAnims) ไม่สร้างให้ทุกคนตรงนี้
      releaseAtlases(this);   // ตัดชิ้นจากแผ่นรวมครบแล้ว (ภาพนิ่ง/ท่าเดิน/อุปกรณ์/NPC ตอนเข้าแมพ + ท่าทีหลัง) คืนหน่วยความจำ
    };
    if (!queued) { this.lateActionsReady = true; releaseAtlases(this); return; }
    if (this.load.list.size === 0 && !this.load.isLoading()) { finish(); return; }   // ตัดจากแผ่นรวมที่โหลดไว้แล้วได้ทันที (ไม่มีไฟล์ต้องโหลด)
    this.load.once("complete", finish);
    this.load.start();
  }

  /** ของบนพื้นที่ไอคอนยังไม่โหลด: โหลดเฉพาะชิ้นนั้นแล้วค่อยวาง (ถ้าของหายไปก่อนโหลดเสร็จ ไม่วาง) */
  private loadGroundIcon(g: GroundItem, pop: boolean, key: string, url: string) {
    this.groundPending.add(g.id);
    const go = () => { if (this.groundPending.delete(g.id) && this.sys.isActive()) this.addGround(g, pop); };
    this.load.once(`filecomplete-image-${key}`, go);
    if (!this.iconLoading.has(key)) { this.iconLoading.add(key); this.load.image(key, url); }
    if (!this.load.isLoading()) this.load.start();
  }

  private addGround(g: GroundItem, pop: boolean) {
    const def = ITEMS[g.item];
    if (!def || this.groundViews.has(g.id) || this.groundGone.has(g.id)) return;
    // อุปกรณ์ชุดใหม่ใช้ eqIcon (ไม่มี icon 16 px): โหลดภาพ 48 px ครั้งแรกที่เจอ แล้วค่อยวาด
    const eqKey = !def.icon && def.eqIcon ? `eq_${def.eqIcon}` : null;
    if (eqKey && !this.textures.exists(eqKey)) {
      if (!this.eqLoading.has(eqKey)) {
        this.eqLoading.add(eqKey);
        this.load.image(eqKey, `sprites/items/eq/${def.eqIcon}-48.png`);
        this.load.once(`filecomplete-image-${eqKey}`, () => { this.eqLoading.delete(eqKey); });
        this.load.once(Phaser.Loader.Events.COMPLETE, () => { if (this.sys.isActive()) this.addGround(g, pop); });
        this.load.once(`loaderror`, () => { this.eqLoading.delete(eqKey); });
        this.load.start();
      } else this.load.once(Phaser.Loader.Events.COMPLETE, () => { if (this.sys.isActive()) this.addGround(g, pop); });
      return;
    }
    if (def.icon && !this.textures.exists(`item_${def.icon}`)) {
      if (!this.groundPending.has(g.id)) this.loadGroundIcon(g, pop, `item_${def.icon}`, `sprites/items/${def.icon}-${def.pixel ? 32 : 16}.png`);
      return;
    }
    // จุดตกเยื้องจากกลางช่องเล็กน้อย (แค่ภาพ ตำแหน่งจริงบน server ยังเป็นช่องเดิม)
    const x1 = center(g.x) + (pop ? Phaser.Math.Between(-7, 7) : 0);
    const y1 = center(g.y) + 6 + (pop ? Phaser.Math.Between(-3, 3) : 0);
    const shadow = this.softShadow(x1, y1 + 7, 0.7 * (eqKey ? EQ_GROUND_PX : def.pixel ? 32 * GROUND_PIXEL_SCALE : 16)).setDepth(-0.5);
    const shx = shadow.scaleX, shy = shadow.scaleY;
    const img = this.add.image(x1, y1, def.icon ? `item_${def.icon}` : eqKey ?? "marker")
      .setDepth(center(g.y) - 2)
      // พื้นที่กดใหญ่เท่า 1 ช่อง (32px) แม้รูปจะเล็ก เพื่อให้กดบนมือถือง่าย
      .setInteractive({ hitArea: new Phaser.Geom.Rectangle(-8, -8, 32, 32), hitAreaCallback: Phaser.Geom.Rectangle.Contains });   // เคอร์เซอร์: updateCursor (loot)
    // ภาพพิกเซล 32×32 (ยา) บนพื้นย่อเหลือ 24 px · พื้นที่กดยังเป็น 32×32 บนจอ ตรงกลางภาพ (พิกัดก่อนย่อ)
    const scale = eqKey ? EQ_GROUND_PX / 48 : def.pixel ? GROUND_PIXEL_SCALE : 1;
    img.setScale(scale);
    (img.input!.hitArea as Phaser.Geom.Rectangle).setTo(img.width / 2 - 16 / scale, img.height / 2 - 16 / scale, 32 / scale, 32 / scale);
    img.setData("groundId", g.id).setData("item", g.item);
    this.groundViews.set(g.id, img);

    // ให้เห็นชัดบนพื้นหญ้า: เรืองแสงขอบขาว + ลอยขึ้นลงเบา ๆ + ประกายวิบวับเป็นระยะ
    // คุณภาพสูง (ค่าสุ่มของอุปกรณ์): แสงสีตามระดับ — ดี = ฟ้า · ดีเยี่ยม = ม่วง (กะพริบเบา ๆ) · ยอด = ส้มทอง (แรง + ประกายลอยขึ้น) · ธรรมดา = ขอบขาวเดิม
    const q = Math.max(0, Math.min(MAX_Q, Math.floor(g.q ?? 0)));
    const qCol = q > 0 && QUALITY_GLOW[q] ? parseInt(QUALITY_GLOW[q]!.slice(1), 16) : null;
    // เส้นเรือง = shader ต่อชิ้น: ของธรรมดาเรืองได้พร้อมกันไม่เกิน GROUND_GLOW_MAX ชิ้น (ฟาร์มตีวงของตกเต็มพื้น FPS ตก · 2026-11-01) · ของคุณภาพสูงเรืองเสมอ
    if (img.preFX && (qCol || this.groundGlowLive < GROUND_GLOW_MAX)) {
      img.preFX.addGlow(qCol ?? 0xffffff, qCol ? 4 + q : 3, 0, false, 0.1, 10);
      if (!qCol) { this.groundGlowLive++; img.once(Phaser.GameObjects.Events.DESTROY, () => { this.groundGlowLive--; }); }
    }
    let qSparks: Phaser.Time.TimerEvent | null = null;
    if (qCol) {
      if (!this.textures.exists("fx_halo")) {
        const cv = this.textures.createCanvas("fx_halo", 64, 64), ctx = cv?.getContext();
        if (cv && ctx) { const gr = ctx.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, "rgba(255,255,255,0.9)"); gr.addColorStop(0.4, "rgba(255,255,255,0.35)"); gr.addColorStop(1, "rgba(255,255,255,0)"); ctx.fillStyle = gr; ctx.fillRect(0, 0, 64, 64); cv.refresh(); }
      }
      const halo = this.add.image(x1, y1, "fx_halo").setTint(qCol).setBlendMode(Phaser.BlendModes.ADD).setDepth(center(g.y) - 3).setScale(0.5 + 0.18 * q).setAlpha(0.35 + 0.1 * q);
      img.setData("halo", halo);
      const pulse = this.markReduced ? null : this.tweens.add({ targets: halo, alpha: { from: 0.25 + 0.08 * q, to: 0.5 + 0.12 * q }, scale: { from: 0.45 + 0.16 * q, to: 0.6 + 0.2 * q }, yoyo: true, repeat: -1, duration: q === 3 ? 520 : 900, ease: "Sine.easeInOut" });
      if (q === 3 && !this.markReduced) {
        qSparks = this.time.addEvent({ delay: 380, loop: true, callback: () => {
          const sx = img.x + Phaser.Math.Between(-9, 9), sy = img.y + Phaser.Math.Between(-2, 6);
          const st = this.add.star(sx, sy, 4, 0.8, 3, qCol).setDepth(center(g.y) - 1).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.9);
          this.tweens.add({ targets: st, y: sy - 18, alpha: 0, angle: 90, duration: 900, onComplete: () => st.destroy() });
        } });
      }
      img.once(Phaser.GameObjects.Events.DESTROY, () => { pulse?.remove(); halo.destroy(); });
    }
    const spark = this.add.star(x1 + 5, y1 - 7, 4, 1, 4, 0xfff6c0).setDepth(center(g.y) - 1).setScale(0).setBlendMode(Phaser.BlendModes.ADD);
    const twinkle = this.tweens.add({
      targets: spark, scale: { from: 0, to: 1 }, angle: 90, yoyo: true, duration: 260,
      repeat: -1, repeatDelay: 1400 + Math.random() * 800, delay: 600 + Math.random() * 800,
    });
    let bob: Phaser.Tweens.Tween | null = null;
    const startBob = () => {
      bob = this.tweens.add({ targets: img, y: img.y - 3, yoyo: true, repeat: -1, duration: 700, ease: "Sine.easeInOut" });
    };
    img.once(Phaser.GameObjects.Events.DESTROY, () => { shadow.destroy(); spark.destroy(); twinkle.remove(); bob?.remove(); qSparks?.remove(); });
    if (!pop) { startBob(); return; }

    // เด้งออกจากตัวมอนเป็นโค้ง (หมุนนิดหน่อย ขยายจากเล็กไปเต็ม) แล้วกระดอนเบา ๆ อีกครั้ง
    const x0 = center(g.x), y0 = center(g.y) - 8;
    const arc = (from: { x: number; y: number }, h: number, t: number) => ({
      x: Phaser.Math.Linear(from.x, x1, t),
      y: Phaser.Math.Linear(from.y, y1, t) - h * 4 * t * (1 - t),
    });
    const first = (t: number) => {
      const p = arc({ x: x0, y: y0 }, 22, t);
      img.setPosition(p.x, p.y).setScale((0.4 + 0.6 * t) * scale).setRotation((1 - t) * -0.9);
      shadow.setScale(shx * (0.3 + 0.7 * t), shy * (0.3 + 0.7 * t)).setAlpha(t);
    };
    first(0);
    this.tweens.addCounter({
      from: 0, to: 1, duration: 480, ease: "Sine.easeOut",
      onUpdate: (tw) => first(tw.getValue() ?? 1),
      onComplete: () => {
        first(1);
        this.tweens.addCounter({
          from: 0, to: 1, duration: 200, ease: "Sine.easeInOut",
          onUpdate: (tw) => { const p = arc({ x: x1, y: y1 }, 4, tw.getValue() ?? 1); img.setPosition(p.x, p.y); },
          onComplete: () => { img.setPosition(x1, y1); startBob(); },
        });
      },
    });
  }

  /** สลบ: ตัวเป็นสีเทาและโปร่งลง (ทุกคนเห็น) */
  private setDead(v: View, dead: boolean) {
    v.path = [];
    v.dead = dead;
    v.pose = ""; // ให้ updatePose ตั้งท่าใหม่ (สลบ = นิ่ง)
    if (dead) v.body.setTint(0x6b6b6b).setAlpha(0.7);
    else v.body.clearTint().setAlpha(1);
  }

  /** สัตว์เลี้ยงของผู้เล่น id มี/เปลี่ยนชื่อ (pet = รหัสใน pets.json · null = ไม่มี) */
  private setPet(id: string, petId: string | null | undefined, name?: string) {
    const def = petById(petId);
    const v = this.views.get(id);
    this.pets?.set(id, def?.sprite ?? null, name || def?.name || "", v ? { x: v.c.x, y: v.c.y } : undefined, id === this.me);
    if (id === this.me) this.onMyPet?.(def ? { pet: def.id, name: name ?? "" } : null);
  }

  /** ผู้เล่น id จุติแล้ว rb ครั้ง (rebirth_fx · ตอนเห็นครั้งแรกใช้ applyRebirth) */
  setRebirth(id: string, rb: number) { const v = this.views.get(id); if (v) this.applyRebirth(v, rb); }
  private applyRebirth(v: View, rb: number) {
    const n = Math.max(0, Math.min(5, Math.floor(rb)));
    v.rb = n;
    this.labels.setRebirth(v.lbl, n);
    if (v.rba && v.rba.tier === n - 1) return;
    v.rba?.destroy(); v.rba = null;
    if (n > 0 && v.sprite) v.rba = new RebirthMapAura(this, v.inner, v.body, n - 1, v.id === this.me, liteOn());
  }

  private removeView(id: string) {
    this.mobBlinkTok.delete(id);
    if (isBossVis(this.views.get(id)?.mobType)) resetBossFx(this);   // บอสหายไป (บอสโลกหนี/ออกจากจอ): ล้างวงเตือน/โล่/แถบร่ายที่ค้าง + ซ่อนหลอดเลือด
    const v = this.views.get(id);
    if (!v) return;
    if (v.gsKind) this.siege?.unbind(id);
    this.fxInst?.drop(id);
    this.pets?.remove(id);
    this.buffVfx?.drop(id);
    for (const w of this.waitingMobs.values()) w.delete(id);
    v.cls?.destroy();
    v.aura?.destroy();
    v.rba?.destroy();
    v.wsk?.destroy();
    v.c.destroy();
    v.oc.destroy();
    this.labels.destroy(v.lbl);
    this.views.delete(id);
  }

  private drawHp(v: View) {
    if (v.id === this.targetId) this.emitTarget();
    if (v.gsKind) this.siege?.structHp(v.id, v.hp, v.maxHp, false);   // ศึกชิงเมือง: ภาพประตูตามเลือด (siegeWorld)
    if (v.id === this.me) this.drawMyBars();
    else if (v.kind === "player") this.labels.setBars(v.lbl, v.hp, v.maxHp);   // หลอดเลือดใต้ชื่อผู้เล่นอื่น (ผู้ใช้สั่ง 2026-10-26)
    if (isBossVis(v.mobType)) showBossHp(v.name, v.bossForm ?? this.bossFormOf.get(v.id) ?? 0, bossCfgFor(v.mobType).forms.length, v.hp, v.maxHp, wbPhaseLabel(v.mobType, v.hp, v.maxHp));   // หลอดเลือดบอสใหญ่กลางจอ
    if (!v.hpBar) return;
    const g = v.hpBar.clear();
    if (v.hp >= v.maxHp && !v.ally) return; // เต็มแล้วไม่ต้องโชว์ · ผีที่หมอผีเรียก = โชว์หลอดตลอด (ผู้ใช้สั่ง 2026-10-28)
    const y = v.topY - 7;
    g.fillStyle(0x10192a).fillRect(-13, y, 26, 5);
    g.fillStyle(v.ally ? 0xb98cff : v.kind === "mob" ? 0xe0383e : 0x6fe07a).fillRect(-12, y + 1, 24 * (v.hp / v.maxHp), 3);   // ผีที่เรียก = ม่วง   // มอน = แดง (ผู้ใช้ขอ) ผู้เล่น = เขียว
  }

  /** ตัวเลขดาเมจ: ตีมอน = ขาว (คริ = ทอง), ผู้เล่นโดนตี = แดง */
  /** ตัวเลขดาเมจ: เด้งขยายแล้วหดกลับ ลอยโค้งขึ้นไปด้านข้างแล้วจาง คริใหญ่กว่า สีทอง มี ! */
  /** ext = ข้อความโจมตีจาก server: ถ้ามี field element (แม้เป็น null) และเป้าเป็นมอน = เลขสไตล์ธาตุ (ui/damageNumbers.ts)
   *  ไม่มี field = เลขแบบเดิมทุกอย่าง · advantage (ได้เปรียบ/เสียเปรียบ) มาจาก server หน้าจอไม่คำนวณเอง (ยังไม่มี field นี้ใน shared/protocol.ts) */
  /** ตีพลาด: MISS สีเทา (ดีไซน์ผู้ใช้) · ใช้ไม่ได้ = ข้อความเดิม */
  private missNumber(dst: View, src?: string) {
    if (this.fastForward() || this.gsLight(src, dst.id)) return;   // ศึกชิงเมือง: พลาดของคนอื่นไม่ขึ้น
    if (!spawnNumber(this, "miss", "MISS", dst.c.x, dst.c.y - dst.lift + dst.topY - 12, { quiet: true })) this.floatText(dst.c.x, dst.c.y - dst.lift + dst.topY - 9, "พลาด", "#bfc7d5", 700);
  }

  /** ศึกชิงเมือง (lowFx): การตีนี้ไม่เกี่ยวกับเรา (ไม่ใช่เราตี/โดนตี/ผีของเรา) = แสดงแบบเบา */
  private gsLight(src: string | undefined, dst: string): boolean {
    if (!this.gsLean || !this.me || dst === this.me || src === this.me) return false;
    return !src || this.views.get(src)?.ally !== this.me;
  }
  /** ศึกชิงเมือง: เลขดาเมจที่ไม่เกี่ยวกับเรา ขึ้นได้ 1 ตัวต่อเป้าต่อ 0.4 วิ และไม่เกิน 6 ตัวต่อวินาทีทั้งจอ */
  private gsNumOk(dst: string): boolean {
    const now = this.time.now;
    if (now - (this.gsNumAt.get(dst) ?? -1e9) < 400) return false;
    if (now - this.gsNumWin.t >= 1000) { this.gsNumWin.t = now; this.gsNumWin.n = 0; }
    if (this.gsNumWin.n >= 6) return false;
    this.gsNumWin.n++;
    this.gsNumAt.set(dst, now);
    if (this.gsNumAt.size > 64) for (const [k, t] of this.gsNumAt) if (now - t > 2000) this.gsNumAt.delete(k);
    return true;
  }

  private floatDamage(v: View, dmg: number, crit: boolean, ext?: object) {
    if (this.fastForward()) return;
    const gsLite = this.gsLight((ext as { src?: string } | undefined)?.src, v.id);
    if (gsLite && !this.gsNumOk(v.id)) return;
    {   // สกินอาวุธ (ร้านทอง): ดาเมจที่ผู้ใส่สกินตี (ไม่ใช่ผู้เล่นโดนตี) ใช้เลขชุดสกิน · คริยังใหญ่+เด้ง · ฮีล/พลาดใช้เลขเดิม
      const sId = (ext as { src?: string } | undefined)?.src, sk = sId ? this.views.get(sId)?.wskinKind : null;
      if (sk && !gsLite && v.id !== this.me && v.id !== sId) {   // ศึกชิงเมือง: เลขชุดสกินของคนอื่นใช้เลขธรรมดา   // ตีมอนหรือยิงคนอื่น (PK · ผู้ใช้สั่ง 2026-10-26) = เลขชุดสกิน · ตัวเราโดนตียังเป็นเลขแดงเดิม
        const rel = reserveNumber(sId !== this.me, crit);
        if (!rel) return;
        if (spawnSkinNumber(this, sk, dmg, v.c.x, v.c.y - v.lift + v.topY - 10, { crit, other: sId !== this.me, onDone: rel })) { if (crit) this.views.get(sId!)?.wsk?.crit(); return; }   // คริ = อาวุธผู้ตีวาบ + ฟ้าผ่า (อัสนีบาต)
        rel();
      }
    }
    if (useElementStyle(ext, v.kind)) {
      if (!ext) return;
      const e = ext as { element?: unknown; advantage?: unknown; src?: string; comboPoint?: boolean; tick?: boolean };
      const style = { element: e.element, advantage: e.advantage, crit, other: !!e.src && e.src !== this.me && this.views.get(e.src)?.ally !== this.me, font: FONT, tick: !!e.tick };
      this.fx.number(v as unknown as FxView, dmg, style, !!e.comboPoint);
      return;
    }
    const mine = v.kind === "player";
    const srcId = (ext as { src?: string } | undefined)?.src;
    const release = reserveNumber(!!srcId && srcId !== this.me && this.views.get(srcId)?.ally !== this.me, crit);   // เพดานจำนวนเลขที่ลอยพร้อมกัน (เต็ม = ข้ามเลขนี้)
    if (!release) return;
    {   // ดาเมจต่อวิของสถานะ (server ส่ง tk): เลือดไหลสีแดง · พิษสีเขียว · ติดไฟสีส้ม (แพ็ก heaven11 · 2026-11-26)
      const tk = (ext as { tk?: string } | undefined)?.tk;
      if (tk === "bleed" || tk === "poison" || tk === "burn") {
        const g = glyphRun(this, String(dmg), { font: FONT, px: 20, color: tk === "bleed" ? "#ff4a4a" : tk === "poison" ? "#7dff6a" : "#ffa040", stroke: "#1e0e06", strokePx: 3, shadowY: 1 });
        if (g) {
          g.box.x = -g.width / 2;
          const o = this.add.container(v.c.x + (Math.random() - 0.5) * 16, v.c.y - v.lift + v.topY - 14, [g.box]).setDepth(100000);
          o.once(Phaser.GameObjects.Events.DESTROY, release);
          this.tweens.add({ targets: o, y: o.y - 24, alpha: 0, duration: 800, ease: "Cubic.easeIn", onComplete: () => o.destroy() });
          return;
        }
      }
    }
    {   // ตัวเลขตามดีไซน์ผู้ใช้ (ui/damageFx.ts): ตี/คริ/คริสุดยอด/คริเวท/โดนตี/โดนคริ · ของคนอื่นเงียบ (ไม่มีจอสั่น/แฟลช/ประกาย)
      const mineHit = !!srcId && srcId === this.me, victimPlayer = v.kind === "player";
      const kind = damageKind({ victimPlayer, crit, magic: mineHit && isMagicClass(this.myCls), value: dmg, mine: mineHit });
      if (spawnNumber(this, kind, dmg, v.c.x, v.c.y - v.lift + v.topY - (kind === "hit" || kind === "hurt" ? 12 : 26), { quiet: (!mineHit && !victimPlayer) || (victimPlayer && v.id !== this.me), onDone: release })) return;
    }
    const g = glyphRun(this, crit ? `${dmg}!` : String(dmg), { font: FONT, px: crit ? 28 : 22, color: mine ? "#ff6b6b" : crit ? "#ffd84a" : "#ffffff", stroke: "#1e0e06", strokePx: 3, shadowY: 1 });
    if (g) {   // เลขจากแผ่นตัวอักษรสำเร็จรูป (ไม่ต้องวาดข้อความใหม่ทุกครั้ง)
      g.box.x = -g.width / 2;
      const o = this.add.container(v.c.x, v.c.y - v.lift + v.topY - 9, [g.box]).setDepth(100000).setScale(0.3).setAlpha(0);
      o.once(Phaser.GameObjects.Events.DESTROY, release);
      const dr = (Math.random() - 0.5) * 18;
      this.tweens.chain({
        targets: o,
        tweens: [
          { scale: crit ? 1.7 : 1.35, alpha: 1, duration: 90, ease: "Back.easeOut" },
          { scale: 1, duration: 110, ease: "Quad.easeOut" },
          { x: o.x + dr, y: o.y - (crit ? 30 : 22), alpha: 0, duration: crit ? 750 : 600, ease: "Cubic.easeIn" },
        ],
        onComplete: () => o.destroy(),
      });
      return;
    }
    release();   // แผ่นตัวอักษรใช้ไม่ได้: ถอยไปใช้ Text เดิม (นับเพดานเองไม่ได้ จึงคืนที่ไว้ก่อน)
    const t = this.add.text(v.c.x, v.c.y - v.lift + v.topY - 9, crit ? `${dmg}!` : String(dmg), {
      fontFamily: FONT, fontStyle: "700", fontSize: crit ? "28px" : "22px",
      color: mine ? "#ff6b6b" : crit ? "#ffd84a" : "#ffffff",
      stroke: "#1e0e06", strokeThickness: 3,
      shadow: { offsetX: 0, offsetY: 1, color: "#000", blur: 2, fill: true, stroke: true },
    }).setOrigin(0.5).setDepth(100000).setScale(0.3).setAlpha(0); // ซ่อนเฟรมแรก (กันภาพเพี้ยนก่อนเริ่มเด้ง)
    crisp(t, this);
    const drift = (Math.random() - 0.5) * 18;
    this.tweens.chain({
      targets: t,
      tweens: [
        { scale: crit ? 1.7 : 1.35, alpha: 1, duration: 90, ease: "Back.easeOut" },
        { scale: 1, duration: 110, ease: "Quad.easeOut" },
        { x: t.x + drift, y: t.y - (crit ? 30 : 22), alpha: 0, duration: crit ? 750 : 600, ease: "Cubic.easeIn" },
      ],
      onComplete: () => t.destroy(),
    });
  }

  /** ผู้เล่นมือเปล่า = ต่อย (ผู้เล่นคนอื่นยังไม่รู้ว่าถืออะไร ถือว่ามือเปล่า) */
  private isPunch(id: string): boolean {
    const v = this.views.get(id);
    return v?.kind === "player" && !v.cls && !v.weapon;   // ยังไม่มีอาชีพ = ท่าต่อยเสมอ ถืออาวุธไหนก็ตาม (ไม่มีภาพอาวุธ · ผู้ใช้สั่ง 2026-11-01 เคียว/ไม้กระบอง)
  }

  private punchAnim(v: View, dst?: View): { key: string; dir: string; hitMs: number } | null {
    if (!v.sprite || !v.look || v.dead) return null;
    this.ensureActionAnims(v);
    let dir = v.dir;
    if ((dir === "south" || dir === "north") && !punchDirs(v.look.gender).includes(dir)) dir = `${dir}-${!dst || dst.c.x >= v.c.x ? "east" : "west"}`;
    const key = `${v.sprite}_punch_${dir}`;
    const src = animSource(punchDirs(v.look.gender), dir);
    if (!src || !this.anims.exists(key)) return null;
    const p = PUNCH_ANIMS[v.look.gender][src.dir];
    return { key, dir, hitMs: (p.hit - 1) * punchFrameMs(p) };
  }

  /** ท่าสกิลเริ่มต้นของผู้เล่นมือเปล่า (หมัดรัว/หมัดทอง) ตามฝั่งเป้า · ไม่มีภาพท่า (เพศอื่น/ยังไม่โหลด) = null ใช้เอฟเฟกต์เดิม */
  private skillAnim(v: View, dst: View, skill: string): { key: string; dir: string; hitMs: number } | null {
    const kind = skill === "flurry" ? "skill1" : skill === "golden_fist" ? "skill2" : null;
    if (!kind || !v.sprite || !v.look || v.dead) return null;
    this.ensureActionAnims(v);
    const dir = dst.c.x >= v.c.x ? "east" : "west", key = `${v.sprite}_${kind}_${dir}`;
    const p = SKILL_ANIMS[kind][v.look.gender]?.east;
    if (!p || !this.anims.exists(key)) return null;
    return { key, dir, hitMs: (p.hit - 1) * (p.frameMs ?? 70) };
  }

  /** เล่นท่าตีหลังหยุดเดิน: ยังเดินอยู่ = รอให้ถึงช่องก่อน (ขาเดินตามปกติ ไม่ไถไปในท่าตี) · รอไม่เกิน 600 ms · ท่าที่รอซ้อนกัน = ท่าเก่าเล่นทันที */
  private afterWalk(v: View, run: () => void) {
    if (!(v.path.length || v.wp)) { run(); return; }
    const prev = v.pendAct; v.pendAct = { run, until: this.time.now + 600 };
    if (prev) prev.run();
  }

  /** เล่นท่าต่อยครั้งเดียว (ตีซ้ำระหว่างท่า = เริ่มใหม่) จบแล้วกลับท่ายืน · โดน = แรงกระแทก (strikeFx) ที่มอนตอนถึงเฟรม hit */
  private playPunch(v: View, p: { key: string; dir: string; hitMs: number }, dst: View | undefined, crit: boolean, hit: boolean) {
    this.playAction(v, p.key, p.dir);
    if (hit && dst) this.time.delayedCall(p.hitMs, () => { if (dst.body.active) this.strikeFx(v, dst, crit); });
  }

  /** เล่นท่าครั้งเดียว (ต่อย/ก้มเก็บ) เล่นซ้ำระหว่างท่า = เริ่มใหม่ · จบแล้วกลับท่ายืน (หายใจ)
   *  faceEnd: จบท่าแล้วหันตามทิศของท่า (ก้มเก็บ) ไม่งั้นกลับทิศเดิม (ต่อยที่ยืมท่าทแยง) */
  private playAction(v: View, key: string, dir: string, faceEnd = false) {
    v.acting = true;
    v.actDir = dir;
    v.breathing = false;
    v.pose = key;
    const pad = this.anims.get(key).frames[0].frame.height > 48 ? WALK_PAD : 0;
    v.body.setFlipX(this.walkFlip.has(key)).setOrigin(0.5, (45 + pad) / (48 + pad * 2)).setScale(1);
    v.body.play(key);
    v.body.once(Phaser.Animations.Events.ANIMATION_COMPLETE_KEY + key, () => {
      if (!v.acting || v.pose !== key) return;
      v.acting = false;
      v.pose = "";
      if (faceEnd) v.dir = dir as View["dir"];
      this.updatePose(v);
    });
  }

  /** server: ผู้เล่นถึงของแล้ว → หันหน้าไปทางของ แล้วเล่นท่าก้มเก็บ (ไม่มีภาพท่านี้ = หันหน้าอย่างเดียว) */
  private pickupStart(id: string, gid: string) {
    const v = this.views.get(id), img = this.groundViews.get(gid);
    if (!v?.sprite || !v.look || !img) return;
    this.face(v, img.x - v.c.x, img.y - v.c.y);
    if (v.cls) { v.cls.pickup(v.dir); return; }
    this.ensureActionAnims(v);
    const key = `${v.sprite}_pickup_${v.dir}`;
    if (this.anims.exists(key)) this.playAction(v, key, v.dir, true);
  }

  private playHurt(v: View) {
    if (v.dead || !v.sprite) return;
    this.hurtRed(v);
    if (v.cls) { v.cls.hurt(v.path.length > 0, v.dir); return; }
    this.ensureActionAnims(v);
    const key = `${v.sprite}_hurt_${v.dir}`;
    if (v.path.length || (v.acting && !v.pose.startsWith(`${v.sprite}_hurt_`)) || !this.anims.exists(key)) return;
    this.playAction(v, key, v.dir);
  }

  /** เริ่มอมแดง: ColorMatrix (WebGL) ที่ตัว เสื้อ ชั้นสีผิว และอาวุธ ค่าความแดงเปลี่ยนตามจังหวะใน update (redStep) */
  private hurtRed(v: View) {
    this.clearRed(v);
    const parts = [v.body, v.pants, v.outfit, v.skin, v.weapon, v.wover].filter((p): p is NonNullable<typeof p> => !!p);
    v.red = { t0: this.time.now, fx: parts.map((p) => [p, PREFX ? p.preFX?.addColorMatrix() ?? null : null]) };
    this.redStep(v);
  }

  private redStep(v: View) {
    const r = v.red!;
    if (v.dead) { this.clearRed(v); return; }   // สลบระหว่างอมแดง: เลิก (tint เทาของสถานะสลบต้องไม่ถูกล้าง)
    const k = HURT_RED[Math.floor((this.time.now - r.t0) / HURT_FRAME_MS)];
    if (k === undefined) { this.clearRed(v); return; }
    for (const [p, fx] of r.fx) {
      if (!p.active) continue;
      if (fx) fx.set([1 - k, 0, 0, 0, 255 * k, 0, 1 - k / 2, 0, 0, 0, 0, 0, 1 - k / 2, 0, 0, 0, 0, 0, 1, 0]);
      else if (k) p.setTint(Phaser.Display.Color.GetColor(255, Math.round(255 * (1 - k / 2)), Math.round(255 * (1 - k / 2))));
      else p.clearTint(); // canvas: tint ทำได้แค่ลดสี ใช้ลด G,B แทน
    }
  }

  private clearRed(v: View) {
    if (!v.red) return;
    for (const [p, fx] of v.red.fx) {
      if (!p.active) continue;
      if (fx) p.preFX?.remove(fx as unknown as Phaser.FX.Controller);
      else p.clearTint();
    }
    v.red = null;
    if (v.dead) v.body.setTint(0x6b6b6b);   // clearTint ข้างบนล้างสีเทาของสถานะสลบไปด้วย → ใส่คืน
  }

  /** ตำแหน่งมือในท่าก้มเก็บ (พิกัดโลก) จากตาราง PICKUP_ANIMS · ทิศกลับด้าน x = 63 - x */
  private pickupHand(v: View): { x: number; y: number } | null {
    if (!v.look || !v.acting || !v.pose.startsWith(`${v.sprite}_pickup_`)) return null;
    const src = animSource(pickupDirs(v.look.gender), v.actDir);
    if (!src) return null;
    const [hx, hy] = PICKUP_ANIMS[v.look.gender][src.dir].hand;
    const x = src.flip ? 63 - hx : hx;
    // body: จุดยึด (0.5, 53/64) อยู่ที่ (0, 8) ของ inner
    return { x: v.c.x + x - 32, y: v.c.y - v.lift + 8 + hy - (45 + WALK_PAD) };
  }

  /** แรงกระแทกตอนต่อย/ถีบโดน (โค้ดล้วน หันตามทิศที่ตี): เส้นความเร็วพุ่งเข้าหาจุดโดน + แสงวาบรีตามแนวตี
   *  + วงกระแทกครึ่งวงด้านหลังเป้า + เศษแสงกระเด็นไปทางเดียวกับแรงตี · คริ = สีทองและใหญ่กว่า */
  private strikeFx(src: View, dst: View, crit: boolean) {
    const ADD = Phaser.BlendModes.ADD;
    const a = Math.atan2(dst.c.y - src.c.y, dst.c.x - src.c.x);
    const ux = Math.cos(a), uy = Math.sin(a) * 0.7; // มุมมองเอียง: แกนตั้งแบนลง
    const nx = -Math.sin(a), ny = Math.cos(a) * 0.7;
    const x = dst.c.x - ux * 4, y = dst.c.y - dst.lift + dst.topY / 2 - uy * 4, depth = dst.c.y + 2;
    const main = crit ? 0xffd84a : 0xffffff, glow = crit ? 0xfff2b0 : 0xbfe3ff;
    const k = crit ? 1.35 : 1;

    // เส้นความเร็ว: มาจากฝั่งคนตี พุ่งเข้าจุดโดนแล้วหดหาย
    for (const off of crit ? [-9, -5, -1, 3, 7] : [-7, -3, 1, 5]) {
      const len = (16 + Math.random() * 8) * k;
      const g = this.add.graphics({ x: x + nx * off, y: y + ny * off }).setBlendMode(ADD).setDepth(depth);
      g.lineStyle(off === -1 || off === 1 ? 3 : 2, off % 2 ? glow : main, 1).lineBetween(-ux * (len + 10), -uy * (len + 10), -ux * 4, -uy * 4);
      this.tweens.add({ targets: g, x: g.x + ux * 8, y: g.y + uy * 8, alpha: 0, duration: 140, ease: "Quad.easeOut", onComplete: () => g.destroy() });
    }
    // แสงวาบรีตามแนวตี
    const flash = this.add.ellipse(x, y, 22 * k, 10 * k, main).setRotation(a).setBlendMode(ADD).setDepth(depth + 1).setScale(0.3);
    this.tweens.add({ targets: flash, scaleX: 1.6, scaleY: 1.1, alpha: 0, duration: 150, ease: "Quad.easeOut", onComplete: () => flash.destroy() });
    // วงกระแทกครึ่งวง ด้านหลังเป้า (ฝั่งที่แรงพุ่งออกไป)
    const arc = this.add.graphics({ x: x + ux * 4, y: y + uy * 4 }).setBlendMode(ADD).setDepth(depth + 1);
    arc.lineStyle(3, glow, 1).beginPath().arc(0, 0, 9 * k, a - 1.1, a + 1.1).strokePath();
    arc.setScale(1, 0.75);
    this.tweens.add({ targets: arc, scaleX: 2.2, scaleY: 1.6, x: arc.x + ux * 10, y: arc.y + uy * 10, alpha: 0, duration: 220,
      ease: "Cubic.easeOut", onComplete: () => arc.destroy() });
    // เศษแสงกระเด็นไปทางเดียวกับแรงตี
    for (let i = 0; i < (crit ? 9 : 6); i++) {
      const b = a + (Math.random() - 0.5) * 1.6, d = (18 + Math.random() * 14) * k;
      const p = this.add.rectangle(x, y, 4, 2, i % 2 ? main : glow).setRotation(b).setBlendMode(ADD).setDepth(depth + 1);
      this.tweens.add({ targets: p, x: x + Math.cos(b) * d, y: y + Math.sin(b) * d * 0.7, scaleX: 0.2, alpha: 0,
        duration: 200 + Math.random() * 100, ease: "Quad.easeOut", onComplete: () => p.destroy() });
    }
  }

  /** ต่อย (โค้ดล้วน ใช้กับทิศที่ยังไม่มีภาพท่าต่อย): ง้าง = ถอยหลัง+เอนไปข้างหลัง → ต่อย = พุ่งไปข้างหน้า มีหมัดพุ่งออกไปหาเป้า + เส้นความเร็ว
   *  แขนอยู่ในภาพตัวละครภาพเดียว ขยับแยกไม่ได้ จึงใช้หมัดที่วาดด้วยโค้ดแทน */
  private punchFx(src: View, dst: View, crit: boolean) {
    const dx = dst.c.x - src.c.x, dy = dst.c.y - src.c.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    const depth = Math.max(src.c.y, dst.c.y) + 2;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const lean = ux >= 0 ? 1 : -1;

    // ง้าง แล้วต่อย (ขยับแค่ภาพตัว ตำแหน่งจริงบน server ไม่เปลี่ยน)
    if (!calm) {
      const bx = src.body.x, by = src.body.y;
      const push = crit ? 8 : 6;
      this.tweens.chain({
        targets: src.body,
        tweens: [
          { x: bx - ux * 3, y: by - uy * 2, angle: -lean * 8, duration: PUNCH_WINDUP_MS, ease: "Quad.easeOut" },
          { x: bx + ux * push, y: by + uy * push * 0.7, angle: lean * 7, duration: 55, ease: "Quad.easeIn" },
          { x: bx, y: by, angle: 0, duration: 120, ease: "Quad.easeOut" },
        ],
        onComplete: () => { src.body.setPosition(bx, by).setAngle(0); },
      });
    }

    // หมัด: วงกลมสีผิวขอบเข้ม พุ่งจากหน้าอกไปหาเป้าตอนต่อย แล้วจางหาย
    const sx = src.c.x + ux * 6, sy = src.c.y - 17 + uy * 4;
    const ex = src.c.x + ux * 24, ey = src.c.y - 15 + uy * 14;
    const r = crit ? 8 : 6;
    const fist = this.add.graphics({ x: sx, y: sy }).setDepth(depth).setAlpha(0);
    // หมัด: เงาเรือง + ขอบเข้ม + สีผิว + ข้อนิ้ว + ไฮไลต์
    fist.fillStyle(crit ? 0xffd84a : 0xffffff, 0.35).fillCircle(0, 0, r + 4)
      .fillStyle(0x5a2e1e).fillCircle(0, 0, r + 1.5)
      .fillStyle(crit ? 0xffd9a0 : 0xf0b089).fillCircle(0, 0, r)
      .lineStyle(1, 0x8a4a30, 0.9).lineBetween(-r * 0.5, -r * 0.2, -r * 0.5, r * 0.5).lineBetween(0, -r * 0.3, 0, r * 0.5).lineBetween(r * 0.5, -r * 0.2, r * 0.5, r * 0.5)
      .fillStyle(0xffffff, 0.7).fillCircle(-r * 0.35, -r * 0.45, r * 0.25);
    this.tweens.chain({
      targets: fist,
      tweens: [
        { alpha: 1, duration: 1, delay: PUNCH_WINDUP_MS - 10 },
        { x: ex, y: ey, duration: 55, ease: "Quad.easeIn" },
        { alpha: 0, scale: 1.6, duration: 130 },
      ],
      onComplete: () => fist.destroy(),
    });

    // เส้นความเร็วด้านหลังหมัด
    this.time.delayedCall(PUNCH_WINDUP_MS + 20, () => {
      const nx = -uy, ny = ux; // ตั้งฉากกับทิศต่อย
      for (const off of crit ? [-8, -4, 0, 4, 8] : [-6, -2, 2, 6]) {
        const g = this.add.graphics().setDepth(depth).setBlendMode(Phaser.BlendModes.ADD);
        const ax = ex - ux * 9 + nx * off, ay = ey - uy * 7 + ny * off;
        const l = 14 + Math.random() * 6;
        g.lineStyle(2.5, crit ? 0xffd84a : 0xffffff, 0.95).lineBetween(ax, ay, ax - ux * l, ay - uy * l * 0.8);
        this.tweens.add({ targets: g, alpha: 0, duration: 200, onComplete: () => g.destroy() });
      }
    });
  }

  /** เล่นเอฟเฟกต์จาก sprites/fx/<name> พุ่งจากตัว src ไปทาง dst (ภาพต้นฉบับหันขวา หมุนตามทิศ ทางซ้ายกลับหัวให้ตั้งตรง)
   *  ภาพเก็บที่ 2 เท่า (sheet.json scale) + ชั้นแสงเรืองซ้อนแบบ ADD ให้แสงสว่างจ้า */
  private playFx(name: string, src: View, dst: View, o: { from: number; to: number; height: number; scale: number; glow?: number }) {
    if (!this.anims.exists(`fx_${name}`)) return;
    const meta = this.cache.json.get(`fxsheet_${name}`) as { scale?: number } | undefined;
    const sc = (meta?.scale ?? 1) * o.scale;
    const dx = dst.c.x - src.c.x, dy = dst.c.y - src.c.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    const a = Math.atan2(dy, dx);
    const y0 = src.c.y - src.lift + o.height;
    const depth = Math.max(src.c.y, dst.c.y) + 3;
    const mk = (add: boolean) => this.add.sprite(src.c.x + ux * o.from, y0 + uy * o.from * 0.7, `fx_${name}_0`)
      .setOrigin(0.92, 0.5).setRotation(a).setFlipY(Math.abs(a) > Math.PI / 2) /* จุดยึด = ปลายหมัด/เท้า */
      .setScale(add ? sc * 1.12 : sc).setDepth(add ? depth + 0.1 : depth)
      .setBlendMode(add ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL).setAlpha(add ? (o.glow ?? 0.45) : 1);
    const parts = [mk(false), mk(true)];
    const dur = this.anims.get(`fx_${name}`).duration;
    for (const fx of parts) {
      fx.play(`fx_${name}`);
      this.tweens.add({ targets: fx, x: src.c.x + ux * o.to, y: y0 + uy * o.to * 0.7, duration: dur * 0.6, ease: "Quad.easeOut" });
    }
    parts[0].once(Phaser.Animations.Events.ANIMATION_COMPLETE, () =>
      this.tweens.add({ targets: parts, alpha: 0, duration: 90, onComplete: () => parts.forEach((p) => p.destroy()) }));
  }

  /** หมัดทองชนเป้า: (ไม่วาบจอ) คลื่นทองขยาย 2 วง, ดาวทองพุ่ง, จอสั่นแรง */
  private goldenImpact(dst: View) {
    const x = dst.c.x, y = dst.c.y - dst.lift + dst.topY / 2, depth = dst.c.y + 4, ADD = Phaser.BlendModes.ADD;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!calm && critShakeOn()) this.cameras.main.shake(260, 0.012 * shake());   // ไม่วาบจอแล้ว (ผู้ใช้สั่ง: แสงวาบจากเพื่อนแสบตา) · จอสั่นคงเดิม
    for (let k = 0; k < 2; k++) {
      const ring = this.add.ellipse(x, y + 10, 24, 10).setStrokeStyle(4 - k, k ? 0xfff2b0 : 0xffc62a).setBlendMode(ADD).setDepth(depth);
      this.tweens.add({ targets: ring, scaleX: 4.5, scaleY: 4.5, alpha: 0, delay: k * 90, duration: 420, ease: "Cubic.easeOut", onComplete: () => ring.destroy() });
    }
    const sun = this.add.star(x, y, 12, 8, 34, 0xffe27a).setBlendMode(ADD).setDepth(depth).setScale(0.3);
    this.tweens.add({ targets: sun, scale: 1.4, alpha: 0, angle: 30, duration: 300, ease: "Quad.easeOut", onComplete: () => sun.destroy() });
  }

  /** สกิลโดน: ชื่อสกิลเหนือหัว + เอฟเฟกต์สกิล แล้วตัวเลข/ประกายของแต่ละครั้งทยอยขึ้น */
  private skillFx(m: Extract<ServerMsg, { t: "skill_hit" }>, castSent = false) {
    const src = this.views.get(m.src), dst = this.views.get(m.dst);
    const sk = SKILLS[m.skill];
    if (!sk) return;
    const shot = !!src && !!dst && !!this.ranged && this.ranged.flightMs(src, dst) > 0;   // สกิลจากระยะไกล (สายปืน/ฤๅษี)
    const sa = src && dst && !shot && this.isPunch(src.id) ? this.skillAnim(src, dst, m.skill) : null;   // ท่าสกิลภาพ (มือเปล่า)
    if (src && dst) {
      this.face(src, dst.c.x - src.c.x, dst.c.y - src.c.y);
      if (sa) this.playAction(src, sa.key, sa.dir);
      this.floatText(src.c.x, src.c.y - src.lift + src.topY - 16, `${sk.name}!`, "#ffd84a", 900);
      if (shot) { /* ยิงไกล: กระสุนแทนเอฟเฟกต์หมัด (ด้านล่าง) */ }
      else if (m.skill === "flurry") this.playFx(sk.fx, src, dst, { from: 12, to: 28, height: -16, scale: 1.15, glow: 0.5 });
      else if (sa) this.time.delayedCall(Math.max(0, sa.hitMs - 240), () => { if (src.body.active && dst.body.active) this.playFx(sk.fx, src, dst, { from: 10, to: 30, height: -16, scale: 1.35, glow: 0.7 }); });   // หมัดทอง: เอฟเฟกต์ออกตอนหมัดจริงใกล้โดน
      else this.playFx(sk.fx, src, dst, { from: 10, to: 30, height: -16, scale: 1.35, glow: 0.7 });
      if (m.src === this.me && !castSent) this.onSkillCast?.(m.skill, m.cd ?? this.recentCd(m.skill));
    }
    if (!dst) return;
    const gap = m.skill === "flurry" ? 90 : 0;
    const start = m.skill === "flurry" ? 60 : sa && m.skill === "golden_fist" ? sa.hitMs : 240; // หมัดทองชนเป้าตอนท้ายภาพ (มีท่าภาพ = ตรงเฟรมที่หมัดโดน)
    const land = (h: (typeof m.hits)[number]) => {
      if (!dst.body.active) return;
      if (h.miss) { this.missNumber(dst, m.src); return; }
      if (h.crit) this.onImpact?.({ mine: m.src === this.me, victimMe: m.dst === this.me, crit: true, miss: false, unarmed: false, cls: m.src === this.me ? this.myCls : null, skill: true, critOnly: true });   // สกิลเริ่มต้นติดคริ: เสียงคริ (เสียงสกิลเล่นตอนกดอยู่แล้ว)
      this.floatDamage(dst, h.dmg, h.crit || m.skill === "golden_fist", { ...(m as object), ...(h as object), src: m.src });
      if (m.skill === "golden_fist") this.goldenImpact(dst);
      if (!this.gsLight(m.src, m.dst)) this.hitFx(dst, src, h.crit || m.skill === "golden_fist");   // ศึกชิงเมือง: สกิลที่ไม่เกี่ยวกับเราไม่มีประกาย
      dst.body.setTintFill(0xffffff);
      this.time.delayedCall(70, () => dst.body.clearTint());
    };
    if (shot && src && this.ranged) {
      // ยิงไกล: ทุกครั้งที่โดนปล่อยกระสุนหนึ่งนัด (เว้น gap เท่าเดิม) ดาเมจของนัดนั้นขึ้นเมื่อกระสุนถึงเป้า · เลือดเป้าลดเมื่อนัดสุดท้ายถึง
      const ranged = this.ranged, last = m.hits.length - 1;
      m.hits.forEach((h, i) => this.time.delayedCall(i * gap, () => {
        const arrive = () => { land(h); if (i === last) { dst.hp = m.hp; this.drawHp(dst); } };
        if (!ranged.shoot(src, dst, { big: m.skill === "golden_fist" }, arrive)) arrive();
      }));
      return;
    }
    m.hits.forEach((h, i) => this.time.delayedCall(start + i * gap, () => land(h)));
    this.time.delayedCall(start + (m.hits.length - 1) * gap, () => { dst.hp = m.hp; this.drawHp(dst); });
  }

  /** ท่าตีของผู้เล่น (โค้ดล้วน ยังไม่มีภาพท่าตี): พุ่งเข้าหาเป้านิดหนึ่งแล้วดีดกลับ + รอยฟันโค้งกวาดไปทางเป้า
   *  มุมมองเอียงจากด้านบน จึงบีบแกนตั้งของรอยฟันให้แบนลง */
  private swingFx(src: View, dst: View, crit: boolean) {
    const dx = dst.c.x - src.c.x, dy = dst.c.y - src.c.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    const a = Math.atan2(dy, dx);
    const cx = src.c.x + ux * 14, cy = src.c.y - src.lift - 14 + uy * 10;
    const depth = Math.max(src.c.y, dst.c.y) + 2;
    const sweep = 1.3; // ครึ่งมุมกวาด (เรเดียน)
    const dirSign = Math.random() < 0.5 ? 1 : -1; // ฟันสลับซ้าย-ขวา
    // ชั้นแรก = แถบเรืองหนา (ตัวรอยฟัน) ถัดมา = เส้นคม และขอบนอก
    const layers = crit
      ? [{ r: 22, w: 16, c: 0xffd84a, a: 0.3 }, { r: 28, w: 8, c: 0xffd84a, a: 1 }, { r: 35, w: 4, c: 0xfff2b0, a: 0.85 }]
      : [{ r: 18, w: 12, c: 0xbfe3ff, a: 0.25 }, { r: 24, w: 6, c: 0xffffff, a: 0.95 }, { r: 30, w: 3, c: 0xbfe3ff, a: 0.7 }];
    for (const [i, l] of layers.entries()) {
      const g = this.add.graphics({ x: cx, y: cy }).setDepth(depth).setBlendMode(Phaser.BlendModes.ADD).setScale(1, 0.62);
      g.lineStyle(l.w, l.c, l.a);
      g.beginPath();
      g.arc(0, 0, l.r, -0.9, 0.9);
      g.strokePath();
      g.rotation = a - dirSign * sweep;
      this.tweens.add({
        targets: g, rotation: a + dirSign * sweep * 0.6, alpha: { from: 1, to: 0 },
        delay: i * 20, duration: crit ? 260 : 200, ease: "Cubic.easeOut", onComplete: () => g.destroy(),
      });
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // พุ่งตัว: ขยับภาพตัวไปทางเป้าแล้วกลับที่เดิม (ตัวจริงบน server ไม่ได้ขยับ)
    const bx = src.body.x, by = src.body.y;
    const push = crit ? 7 : 5;
    this.tweens.add({
      targets: src.body, x: bx + ux * push, y: by + uy * push * 0.7, duration: 60, yoyo: true, ease: "Quad.easeOut",
      onComplete: () => { src.body.x = bx; src.body.y = by; },
    });
  }

  /** เอฟเฟกต์ตีโดน (โค้ดล้วน ใหญ่ ชัด): แสงวาบดาวแหลม + วงแสงกลาง + คลื่นกระแทก + ประกายกระจาย + เส้นแตก
   *  hit-stop + ตัวสั่น, จอสั่นทุกครั้งที่เราตีหรือโดนตี · เราโดนตี = สีแดง, คริ = สีทองและใหญ่กว่า */
  /** ผลพิเศษของอาวุธติด: ข้อความสีตามอาวุธลอยเหนือเป้า + วงแสง 2 ชั้นขยาย + ประกายพุ่ง (ของเราเองเด่นกว่า) */
  private procFx(v: View, color: number, name: string, mine: boolean) {
    const x = v.c.x, y = v.c.y - v.lift + v.topY / 2, depth = v.c.y + 2, ADD = Phaser.BlendModes.ADD;
    const css = `#${color.toString(16).padStart(6, "0")}`;
    if (name) this.floatText(v.c.x, v.c.y - v.lift + v.topY - 22, name, css, mine ? 1100 : 800);
    for (let k = 0; k < 2; k++) {
      const ring = this.add.circle(x, y, 7).setStrokeStyle(3 - k, color).setBlendMode(ADD).setDepth(depth).setScale(1, 0.62);
      this.tweens.add({ targets: ring, scaleX: mine ? 4.2 : 3.2, scaleY: mine ? 2.6 : 2, alpha: 0, delay: k * 70, duration: 360, ease: "Cubic.easeOut", onComplete: () => ring.destroy() });
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    for (let i = 0; i < (mine ? 10 : 6); i++) {
      const a = Math.random() * Math.PI * 2, d = 18 + Math.random() * 16;
      const st = this.add.star(x, y, 4, 1.5, 5, color).setBlendMode(ADD).setDepth(depth + 1).setAngle(Math.random() * 90);
      this.tweens.add({ targets: st, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.7, scale: 0, angle: st.angle + 160, duration: 320 + Math.random() * 120, ease: "Quad.easeOut", onComplete: () => st.destroy() });
    }
  }

  private hitFxAt = new Map<string, number>();
  private groundGlowLive = 0;   // ของบนพื้น (ธรรมดา) ที่มีเส้นเรืองอยู่ตอนนี้
  private hitFxT: Record<"burst" | "burstC" | "flash" | "ring" | "ringThin" | "spark" | "sparkC", string> | null = null;
  /** ภาพรูปทรงของประกายตี (สีขาว · ย้อมสีด้วย tint) วาดครั้งเดียวต่อเกม ขนาดเท่ารูปทรงเดิม */
  private hitFxTex() {
    if (this.hitFxT) return this.hitFxT;
    const g = this.make.graphics({ x: 0, y: 0 }, false);
    const star = (key: string, pts: number, inner: number, outer: number) => {
      const sz = Math.ceil(outer) * 2 + 2, c = sz / 2, v: Phaser.Math.Vector2[] = [];
      for (let i = 0; i < pts * 2; i++) { const r = i % 2 ? inner : outer, a = (i / (pts * 2)) * Math.PI * 2 - Math.PI / 2; v.push(new Phaser.Math.Vector2(c + Math.cos(a) * r, c + Math.sin(a) * r)); }
      g.clear().fillStyle(0xffffff, 1).fillPoints(v, true).generateTexture(key, sz, sz);
    };
    const ring = (key: string, r: number, w: number) => { const sz = Math.ceil(r + w) * 2 + 2; g.clear().lineStyle(w, 0xffffff, 1).strokeCircle(sz / 2, sz / 2, r).generateTexture(key, sz, sz); };
    star("hfx_burst", 8, 4, 18); star("hfx_burstC", 8, 6, 26); star("hfx_spark", 4, 1.5, 4.5); star("hfx_sparkC", 4, 1.5, 6);
    { const sz = HITFX_FLASH_R * 2 + 2; g.clear().fillStyle(0xffffff, 1).fillCircle(sz / 2, sz / 2, HITFX_FLASH_R).generateTexture("hfx_flash", sz, sz); }
    ring("hfx_ring", 8, 3); ring("hfx_ringThin", 8, 2.2);
    g.destroy();
    return (this.hitFxT = { burst: "hfx_burst", burstC: "hfx_burstC", flash: "hfx_flash", ring: "hfx_ring", ringThin: "hfx_ringThin", spark: "hfx_spark", sparkC: "hfx_sparkC" });
  }
  private hitFx(dst: View, src: View | undefined, crit: boolean) {
    if (this.fastForward()) return;
    const at = this.hitFxAt.get(dst.id) ?? -1e9;   // ฮิตรัวใส่เป้าเดียวกัน: ประกาย/วงแสงไม่เกิน 1 ชุดต่อ HITFX_GAP_MS (คริยังขึ้นเสมอ) · ลดแลค
    if (!crit && this.time.now - at < HITFX_GAP_MS) return;
    this.hitFxAt.set(dst.id, this.time.now);
    if (this.hitFxAt.size > 300) this.hitFxAt.clear();
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const x = dst.c.x, y = dst.c.y - dst.lift + dst.topY / 2, depth = dst.c.y + 1;
    const onMe = !!this.me && dst.id === this.me;
    const main = onMe ? 0xff5a5a : crit ? 0xffd84a : 0xffffff;
    const glow = onMe ? 0xff9a8a : crit ? 0xfff2b0 : 0xbfe3ff;
    const ADD = Phaser.BlendModes.ADD;

    const T = this.hitFxTex();   // รูปทรงวาดเป็นภาพครั้งเดียว (เดิม add.star/circle = Phaser คำนวณรูปหลายเหลี่ยมใหม่ทุกเฟรม · คนเยอะตีพร้อมกัน FPS ตก · 2026-11-01)
    // แสงวาบ: ดาวแหลม 8 แฉก ขยายเร็วแล้วหาย
    const burst = this.add.image(x, y, crit ? T.burstC : T.burst).setTint(main).setBlendMode(ADD).setDepth(depth + 1)
      .setScale(0.2).setAngle(Math.random() * 45);
    this.tweens.add({ targets: burst, scale: crit ? 1.25 : 1, alpha: 0, angle: burst.angle + 25, duration: crit ? 240 : 170,
      ease: "Quad.easeOut", onComplete: () => burst.destroy() });
    // วงแสงขาวตรงกลาง
    const fs = (crit ? 11 : 8) / HITFX_FLASH_R;
    const flash = this.add.image(x, y, T.flash).setBlendMode(ADD).setDepth(depth + 1).setScale(fs);
    this.tweens.add({ targets: flash, scale: 1.9 * fs, alpha: 0, duration: 130, ease: "Quad.easeOut", onComplete: () => flash.destroy() });
    // ผู้เล่นคนอื่นตีกันเอง (ไม่ใช่เรา ไม่ได้ตีเรา): แสงวาบ+วงแสงพอ · ตัดวงคลื่น/ประกาย/เส้นแตก/หยุดชั่ววูบ (คนเยอะตีพร้อมกัน = วัตถุพันกว่าชิ้นค้างในฉาก FPS ตก · ผู้ใช้แจ้ง 2026-11-01)
    if (src && src.kind === "player" && src.id !== this.me && !onMe && src.ally !== this.me) return;
    // คลื่นกระแทก (แบนตามมุมมองเอียง)
    for (let k = 0; k < (crit ? 3 : 2); k++) {
      const ring = this.add.image(x, y, k ? T.ringThin : T.ring).setTint(k ? glow : main).setBlendMode(ADD).setDepth(depth).setScale(1, 0.6);
      this.tweens.add({ targets: ring, scaleX: crit ? 4 : 3, scaleY: crit ? 2.4 : 1.8, alpha: 0, delay: k * 55, duration: 280,
        ease: "Cubic.easeOut", onComplete: () => ring.destroy() });
    }
    // ประกาย: ดาวพุ่งกระจาย
    const n = crit ? 16 : 10;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, d = (crit ? 30 : 22) + Math.random() * 14;
      const star = this.add.image(x, y, crit ? T.sparkC : T.spark).setTint(i % 3 ? main : glow)
        .setBlendMode(ADD).setDepth(depth + 1).setAngle(Math.random() * 90);
      this.tweens.add({ targets: star, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.7, scale: 0, angle: star.angle + 180,
        duration: 260 + Math.random() * 120, ease: "Quad.easeOut", onComplete: () => star.destroy() });
    }
    // เส้นแตกพุ่งออกจากจุดโดน
    const streaks = this.add.graphics({ x, y }).setBlendMode(ADD).setDepth(depth + 1);
    streaks.lineStyle(crit ? 3 : 2, main, 1);
    for (let i = 0; i < (crit ? 8 : 6); i++) {
      const a = (i / (crit ? 8 : 6)) * Math.PI * 2 + Math.random() * 0.4, r0 = 6, r1 = (crit ? 22 : 16) + Math.random() * 6;
      streaks.lineBetween(Math.cos(a) * r0, Math.sin(a) * r0 * 0.7, Math.cos(a) * r1, Math.sin(a) * r1 * 0.7);
    }
    this.tweens.add({ targets: streaks, scale: 1.4, alpha: 0, duration: 180, ease: "Quad.easeOut", onComplete: () => streaks.destroy() });
    if (calm) return;

    // hit-stop: หยุดท่าของทั้งคนตีและคนโดนชั่ววูบ ตัวที่โดนสั่นซ้ายขวา
    const stop = crit ? 140 : 80;
    for (const v of [dst, src]) v?.body.anims.pause();
    const bx = dst.body.x;
    this.tweens.add({ targets: dst.body, x: bx + 3 * shake(), duration: stop / 4, yoyo: true, repeat: 1, onComplete: () => { dst.body.x = bx; } });
    this.time.delayedCall(stop, () => { for (const v of [dst, src]) if (v?.body.active) v.body.anims.resume(); });

    // จอสั่น: ทุกครั้งที่เราตีหรือเราโดนตี
    if (this.me && (src?.id === this.me || onMe) && !crit)   // ฮิตคริไม่สั่นจอ (ผู้ใช้สั่ง 2026-10-19 · ทั้งมือถือและคอม)   // ตั้งค่าปิดจอสั่นตอนคริ = ข้ามเฉพาะฮิตคริ
      this.cameras.main.shake(crit ? 180 : onMe ? 140 : 90, (crit ? 0.01 : onMe ? 0.007 : 0.004) * shake());
  }

  // ---------- มินิแมพ (มุมขวาบน) ----------

  /** ย่อภาพพื้นแมพ (รวมป่า) เก็บไว้ครั้งเดียว */
  private setupMinimap(ground: HTMLCanvasElement) {
    const cv = document.getElementById("minimap") as HTMLCanvasElement | null;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx) return;
    const src = document.createElement("canvas");
    src.width = Math.ceil(ground.width * MINI_SCALE);
    src.height = Math.ceil(ground.height * MINI_SCALE);
    const sctx = src.getContext("2d")!;
    sctx.imageSmoothingEnabled = true;
    sctx.drawImage(ground, 0, 0, src.width, src.height);
    this.mini = { ctx, src, next: 0 };
  }

  /** วาดพื้นที่รอบตัวเรา (เราอยู่กลางเสมอ แมพเลื่อนตาม) + จุด มอน (แดง) ผู้เล่น (ฟ้า) NPC (ทอง) ทางออก (เขียว) */
  private drawMinimap(time: number) {
    const m = this.mini;
    const me = this.me ? this.views.get(this.me) : undefined;
    if (!m || !me || time < m.next) return;
    m.next = time + 100;
    const cv = m.ctx.canvas;
    const dpr = window.devicePixelRatio || 1, px = Math.round(cv.clientWidth * dpr), py = Math.round(cv.clientHeight * dpr) || px;   // hud2: มินิแมพสี่เหลี่ยมผืนผ้า (กว้าง ≠ สูง) · แบบเดิมจัตุรัส (สูง = กว้าง)
    if (!px) return;
    if (cv.width !== px || cv.height !== py) { cv.width = px; cv.height = py; }
    const ctx = m.ctx, W = cv.width, H = cv.height, k = W / MINI_VIEW; // พิกเซลมินิแมพต่อพิกเซลโลก
    const cx = me.c.x, cy = me.c.y;
    ctx.fillStyle = "#0b1626";
    ctx.fillRect(0, 0, W, H);
    ctx.imageSmoothingEnabled = true;
    const sw = MINI_VIEW * MINI_SCALE, sh = sw * (H / W);
    ctx.drawImage(m.src, (cx - MINI_VIEW / 2) * MINI_SCALE, (cy - (MINI_VIEW * (H / W)) / 2) * MINI_SCALE, sw, sh, 0, 0, W, H);
    const at = (x: number, y: number) => [(x - cx) * k + W / 2, (y - cy) * k + H / 2] as const;
    const dot = (x: number, y: number, r: number, fill: string) => {
      const [dx, dy] = at(x, y);
      if (dx < -r || dy < -r || dx > W + r || dy > H + r) return;
      ctx.beginPath(); ctx.arc(dx, dy, r, 0, Math.PI * 2);
      ctx.fillStyle = fill; ctx.fill();
      ctx.lineWidth = Math.max(1, r * 0.4); ctx.strokeStyle = "rgba(0,0,0,0.7)"; ctx.stroke();
    };
    const r = Math.max(2, W / 60);
    for (const e of this.gm.exits) {
      const [x0, y0] = at(e.x0 * TILE, e.y0 * TILE), [x1, y1] = at((e.x1 + 1) * TILE, (e.y1 + 1) * TILE);
      ctx.fillStyle = "rgba(126, 224, 138, 0.8)";
      ctx.fillRect(x0, y0, Math.max(r, x1 - x0), Math.max(r, y1 - y0));
    }
    for (const n of Object.values(NPCS)) if (n.map === this.gm.id) dot(center(n.x), center(n.y), r * 1.1, "#ffd84a");
    for (const v of this.views.values()) {
      if (v.id === this.me) continue;
      dot(v.c.x, v.c.y, r * (v.kind === "mob" ? 0.9 : 1.1), v.ally ? "#b98cff" : v.kind === "mob" ? "#ff5a5a" : "#6cc8ff");
    }
    // เรา: ลูกศรชี้ทิศที่หัน
    const [vx, vy] = DIR_VEC[me.dir] ?? [1, 0];
    const a = Math.atan2(vy, vx);
    ctx.save();
    ctx.translate(W / 2, H / 2);
    ctx.rotate(a);
    const s = r * 2.2;
    ctx.beginPath(); ctx.moveTo(s, 0); ctx.lineTo(-s * 0.7, -s * 0.65); ctx.lineTo(-s * 0.35, 0); ctx.lineTo(-s * 0.7, s * 0.65); ctx.closePath();
    ctx.fillStyle = "#fff"; ctx.fill(); ctx.lineWidth = Math.max(1, r * 0.5); ctx.strokeStyle = "#3a1a05"; ctx.stroke();
    ctx.restore();
  }

  /** เลเวลขึ้น (ทุกคนในแมพเห็น): เสาแสงทองพุ่งขึ้นรอบตัว + ประกายลอยขึ้น + วงแสงที่เท้า + ออร่าทองแบบซูเปอร์ไซย่า */
  private levelUpFx(v: View) {
    this.superAura(v);
    const x = v.c.x, y = v.c.y - v.lift, depth = v.c.y + 2, ADD = Phaser.BlendModes.ADD;
    const ring = this.add.ellipse(x, y + 6, 20, 8).setStrokeStyle(3, 0xffd84a).setBlendMode(ADD).setDepth(v.c.y - 1);
    this.tweens.add({ targets: ring, scaleX: 2.6, scaleY: 2.6, alpha: 0, duration: 700, ease: "Cubic.easeOut", onComplete: () => ring.destroy() });
    const beam = this.add.rectangle(x, y + 6, 26, 10, 0xffe27a, 0.55).setOrigin(0.5, 1).setBlendMode(ADD).setDepth(depth);
    this.tweens.add({ targets: beam, height: 90, alpha: 0, duration: 900, ease: "Cubic.easeOut", onComplete: () => beam.destroy() });
    for (let i = 0; i < 22; i++) {
      const a = Math.random() * Math.PI * 2, r = 8 + Math.random() * 14;
      const sx = x + Math.cos(a) * r, sy = y + 4 + Math.sin(a) * r * 0.4;
      const star = this.add.star(sx, sy, 4, 1.2, 3 + Math.random() * 2, i % 3 ? 0xffd84a : 0xfff6c0).setBlendMode(ADD).setDepth(depth).setAlpha(0);
      this.tweens.add({ targets: star, y: sy - 50 - Math.random() * 40, alpha: { from: 1, to: 0 }, angle: 180,
        delay: Math.random() * 500, duration: 800 + Math.random() * 400, ease: "Quad.easeOut", onComplete: () => star.destroy() });
    }
  }

  /** วงแสงทองไล่สีจากกลางออกขอบ (texture วาดด้วยโค้ดครั้งเดียว) ใช้เป็นชั้นเรืองแสงหลังตัวตอนเลเวลอัป แทน glow shader */
  private auraHaloTexture(): string {
    const key = "aura_halo";
    if (this.textures.exists(key)) return key;
    const cv = document.createElement("canvas"); cv.width = cv.height = 64;
    const g = cv.getContext("2d")!, grad = g.createRadialGradient(32, 32, 4, 32, 32, 32);
    grad.addColorStop(0, "rgba(255,216,74,0.95)"); grad.addColorStop(0.55, "rgba(255,200,60,0.4)"); grad.addColorStop(1, "rgba(255,200,60,0)");
    g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
    this.textures.addCanvas(key, cv);
    return key;
  }

  /** ออร่าทอง (ราว 2.5 วิ): เปลวทองลุกท่วมรอบตัวจากเท้าถึงหัว, ตัวเรืองแสงทอง, ประกายไฟฟ้าแวบ ๆ
   *  เปลวอยู่ใน v.inner (หลังตัว) จึงเดินตามตัว (และยกตามสะพาน) */
  private superAura(v: View) {
    const ADD = Phaser.BlendModes.ADD;
    const H = -v.topY + 8; // ความสูงตัวจากเท้า
    const aura = this.add.container(0, 0);
    v.inner.addAt(aura, 0); // ข้างหลังตัว (เปลวทับหน้าตัวทำให้หน้าเป็นหย่อมเทา จึงอยู่หลังตัวทั้งหมด)
    const DUR = 2500;
    const flame = (parent: Phaser.GameObjects.Container, alpha: number) => {
      const side = Math.random() < 0.5 ? -1 : 1;
      const x = side * (6 + Math.random() * 8), y = 8 - Math.random() * H * 0.9;
      // สามเหลี่ยมยอดแหลมชี้ขึ้น (พิกัดบวก: ฐานล่าง ยอดบน) จุดยึดกลางฐาน
      const h = 12 + Math.random() * 12;
      const f = this.add.triangle(x, y, 0, h, 4, 0, 8, h, Math.random() < 0.35 ? 0xfff2b0 : 0xffc62a, alpha)
        .setBlendMode(ADD).setOrigin(0.5, 1).setAngle(side * (6 + Math.random() * 12));
      parent.add(f);
      this.tweens.add({ targets: f, y: y - 14 - Math.random() * 12, scaleY: 1.6, scaleX: 0.5, alpha: 0, duration: 380 + Math.random() * 220,
        ease: "Quad.easeOut", onComplete: () => f.destroy() });
    };
    // แสงเรืองรอบตัว (วงรีหลายชั้น เต้นเป็นจังหวะ)
    const glow = this.add.ellipse(0, 8 - H / 2, 34, H + 12, 0xffd84a, 0.28).setBlendMode(ADD);
    aura.add(glow);
    this.tweens.add({ targets: glow, scaleX: 1.15, scaleY: 1.08, alpha: 0.42, yoyo: true, repeat: -1, duration: 160 });
    // ตัวเรืองแสงทอง: glow shader ถ้ามี (WebGL) ไม่มีก็ใช้สีทองทับ
    // ปกติ: ไม่ใช้ preFX — แสงเรืองแยกเป็นภาพไล่สี additive อยู่หลังตัว (ใน aura) · ?prefx=1 = glow shader เดิม
    const fx = PREFX ? v.body.preFX?.addGlow(0xffd84a, 3, 0, false, 0.1, 12) : undefined;
    if (PREFX && !fx) v.body.setTint(0xfff0a0);
    if (!PREFX) {
      const halo = this.add.image(0, 8 - H / 2, this.auraHaloTexture()).setBlendMode(ADD).setAlpha(0.55);
      halo.setDisplaySize(52, H + 30);
      aura.add(halo);
      this.tweens.add({ targets: halo, alpha: 0.9, scaleX: halo.scaleX * 1.1, scaleY: halo.scaleY * 1.08, yoyo: true, repeat: -1, duration: 160 });
    }
    const flames = this.time.addEvent({ delay: 45, repeat: Math.floor(DUR / 45), callback: () => {
      flame(aura, 0.85); flame(aura, 0.7);
    } });
    // ประกายไฟฟ้า: เส้นซิกแซกสีฟ้าอมขาวแวบ ๆ
    const sparks = this.time.addEvent({ delay: 260, repeat: Math.floor(DUR / 260), callback: () => {
      const g = this.add.graphics().setBlendMode(ADD);
      aura.add(g);
      let x = (Math.random() - 0.5) * 24, y = 8 - Math.random() * H;
      g.lineStyle(1.5, 0xd8f4ff, 1).beginPath().moveTo(x, y);
      for (let i = 0; i < 4; i++) { x += (Math.random() - 0.5) * 10; y -= 4 + Math.random() * 5; g.lineTo(x, y); }
      g.strokePath();
      this.tweens.add({ targets: g, alpha: 0, duration: 120, onComplete: () => g.destroy() });
    } });
    this.time.delayedCall(DUR, () => {
      flames.remove(); sparks.remove();
      if (PREFX) { if (fx) v.body.preFX?.remove(fx); else if (v.body.active) v.body.clearTint(); }
      this.tweens.add({ targets: aura, alpha: 0, duration: 400, onComplete: () => aura.destroy() });
    });
  }

  /** ปุ่มทดสอบ: สลับเสื้อ ไม่ใส่ → เสื้อแต่ละชุด (ภาพทับต้องมีไฟล์ครบ 8 ทิศ) → ไม่ใส่ (เฉพาะตัวเรา ฝั่ง client) คืน id */
  cycleOutfit(): string | null {
    const list = BODY_OUTFITS
      .filter((o) => o.type === "dye" || DIRS.every((d) => this.textures.exists(outfitKey(o.id, d))))
      .map((o) => o.id);
    const i = this.outfitId ? list.indexOf(this.outfitId) : -1;
    this.outfitId = list[i + 1] ?? null;
    const v = this.me ? this.views.get(this.me) : undefined;
    if (v) this.setOutfit(v);
    return this.outfitId;
  }

  /** ปุ่มทดสอบ: สลับกางเกง ไม่ใส่ → กางเกงแต่ละชุด (ต้องมีไฟล์ครบ 8 ทิศ) → ไม่ใส่ คืน id */
  cyclePants(): string | null {
    const list = PANTS.filter((id) => DIRS.every((d) => this.textures.exists(pantsKey(id, d))));
    const i = this.pantsId ? list.indexOf(this.pantsId) : -1;
    this.pantsId = list[i + 1] ?? null;
    const v = this.me ? this.views.get(this.me) : undefined;
    if (v) this.setPants(v);
    return this.pantsId;
  }

  private setPants(v: View) {
    if (v.cls) return;   // สไปรต์รายอาชีพมีชุด/อาวุธในตัว (รอบนี้ไม่ซ้อน overlay)
    v.pants?.destroy();
    v.pants = null;
    const id = this.pantsId;
    if (!id || !v.sprite || !this.textures.exists(pantsKey(id, "south"))) return;
    for (const d of DIRS) {   // เฟรมหายใจเข้า สร้างครั้งแรกครั้งเดียว
      const k = pantsKey(id, d);
      if (this.textures.exists(k) && !this.textures.exists(`${k}_in`))
        this.textures.addCanvas(`${k}_in`, inhaleCanvas(this.textures.get(k).getSourceImage() as HTMLImageElement));
    }
    v.pants = this.add.image(0, 0, pantsKey(id, v.dir));
    v.inner.addAt(v.pants, v.inner.getIndex(v.body) + 1);
    this.placePants(v);
  }

  private placePants(v: View) {
    const id = this.pantsId;
    if (v.pants && id) this.placeOverlay(v, v.pants, v.body, (d) => pantsKey(id, d), v.body.texture.key);
  }

  private setOutfit(v: View) {
    if (v.cls) return;
    v.outfit?.destroy();
    v.skin?.destroy();
    v.outfit = v.skin = null;
    const id = this.outfitId;
    const def = BODY_OUTFITS.find((o) => o.id === id);
    if (!id || !def || !v.sprite) return;
    if (def.type === "dye") {
      // ย้อมทุกเฟรมของตัวนี้ที่มีอยู่ (ยืน หายใจ เดิน) ครั้งเดียว เก็บไว้ · เฟรมท่าใหม่ที่ยังไม่มีย้อมตอนเจอครั้งแรก (placeOutfit)
      for (const k of this.textures.getTextureKeys())
        if (k.startsWith(`${v.sprite}_`) && !k.endsWith("_skin") && !k.includes("_dye_")) this.dyeFrame(k, def);
    } else if (!this.textures.exists(outfitKey(id, "south"))) return;
    // เฟรมหายใจเข้าของเสื้อภาพทับ สร้างครั้งแรกครั้งเดียว
    if (def.type === "overlay") for (const d of DIRS) {
      const k = outfitKey(id, d);
      if (this.textures.exists(k) && !this.textures.exists(`${k}_in`))
        this.textures.addCanvas(`${k}_in`, inhaleCanvas(this.textures.get(k).getSourceImage() as HTMLImageElement));
    }
    // ลำดับวาด: ตัวละคร → เสื้อ → สีผิวของตัว → อาวุธ (อาวุธด้านหน้าอยู่บนสุดของ inner, ด้านหลังอยู่ใต้ตัว)
    v.outfit = this.add.image(0, 0, def.type === "dye" ? "__MISSING" : outfitKey(id, v.dir));
    v.inner.addAt(v.outfit, v.inner.getIndex(v.pants ?? v.body) + 1);
    v.skin = this.add.image(0, 0, "__MISSING");
    v.inner.addAt(v.skin, v.inner.getIndex(v.outfit) + 1);
    this.placeOutfit(v);
  }

  private bodyShift(v: View): { dx: number; dy: number } {
    const key = v.body.texture.key;
    if (key.endsWith("_in")) return { dx: 0, dy: -1 };
    const h = this.hurtShifts.get(key);
    if (h) return h;
    const w = this.walkShifts.get(key);
    return w ? { dx: v.body.flipX ? -w.dx : w.dx, dy: w.dy } : { dx: 0, dy: 0 };
  }

  /** เสื้อซ้อนตรงตัวละครทุกเฟรม (ย้อมสี = ภาพย้อมของเฟรมนั้น, ภาพทับ = placeOverlay) แล้ววางชั้นสีผิวทับ */
  private placeOutfit(v: View) {
    const o = v.outfit!, b = v.body, id = this.outfitId!;
    const key = b.texture.key;
    const def = BODY_OUTFITS.find((x) => x.id === id);
    if (def?.type === "dye") {
      // ย้อมสี: ภาพย้อมของเฟรมที่ตัวเล่นอยู่ ตรงกับตัวทุกอย่าง (ต่อย/ท่าอื่นที่ขยับตัวด้วย tween ก็ตามไปด้วย)
      const dk = this.dyeFrame(key, def);
      if (o.texture.key !== dk) o.setTexture(dk);
      o.setFlipX(b.flipX).setOrigin(b.originX, b.originY).setPosition(b.x, b.y).setScale(b.scaleX, b.scaleY).setAngle(b.angle);
    } else this.placeOverlay(v, o, b, (d) => outfitKey(id, d), key);
    // ชั้นสีผิว: ตรงกับตัวทุกอย่าง (ภาพเฟรมเดียวกัน กลับด้าน/จุดยึดเดียวกัน)
    const sk = v.skin!, sKey = skinKey(key);
    sk.setVisible(this.textures.exists(sKey));
    if (sk.visible && sk.texture.key !== sKey) sk.setTexture(sKey);
    sk.setFlipX(b.flipX).setOrigin(b.originX, b.originY).setPosition(b.x, b.y).setScale(b.scaleX, b.scaleY).setAngle(b.angle);
  }

  /** texture ย้อมสีของเฟรมตัวละคร (สร้างครั้งแรกครั้งเดียว) คืนชื่อ texture */
  private dyeFrame(bodyKey: string, def: DyeOutfit): string {
    const k = dyeKey(bodyKey, def.id);
    if (!this.textures.exists(k))
      this.textures.addCanvas(k, dyeCanvas(this.textures.get(bodyKey).getSourceImage() as HTMLImageElement | HTMLCanvasElement, def));
    return k;
  }

  private placeOverlay(v: View, o: Phaser.GameObjects.Image, b: Phaser.GameObjects.Sprite, tex: (dir: string) => string, key: string) {
    const walking = key.startsWith(`${v.sprite}_walk_`) || this.walkShifts.has(key);
    const flip = walking && (b.flipX || (!this.walkShifts.has(key) && v.dir.endsWith("west")));
    const dir = v.acting ? v.actDir : v.dir; // ต่อยทิศทแยงที่ยืมมา: เสื้อตามทิศของท่า
    const hurt = key.match(/_hurt(\d)(\d)$/); // ท่าโดนตีด้วยโค้ด: เสื้อเลื่อนแบบเดียวกับตัว (สร้างเฟรมตอนเจอครั้งแรก)
    const k = tex(flip ? MIRROR[dir] : dir) + (key.endsWith("_in") ? "_in" : hurt ? hurt[0] : "");
    if (hurt && !this.textures.exists(k) && this.textures.exists(tex(dir))) {
      const [bx, by] = DIR_VEC[dir].map((n) => -n);
      this.textures.addCanvas(k, hurtCanvas(this.textures.get(tex(dir)).getSourceImage() as HTMLImageElement, +hurt[1], +hurt[2], bx, by));
    }
    if (o.texture.key !== k && this.textures.exists(k)) o.setTexture(k);
    const sh = this.walkShifts.has(key) ? this.bodyShift(v) : { dx: 0, dy: 0 };
    o.setFlipX(flip).setOrigin(0.5, 45 / 48).setPosition(b.x + sh.dx, b.y + sh.dy).setScale(b.scaleX, b.scaleY).setAngle(b.angle);
  }



  /** ปุ่มทดสอบ: สลับอาวุธ มือเปล่า → อาวุธที่มีภาพแต่ละชิ้น → มือเปล่า (เฉพาะตัวเรา ฝั่ง client) คืน id อาวุธ */
  cycleWeapon(): string | null {
    const list = WEAPONS.filter((w) => this.textures.exists(`weapon_${w.id}`)).map((w) => w.id);
    const i = this.weaponId ? list.indexOf(this.weaponId) : -1;
    this.weaponId = list[i + 1] ?? null;
    const v = this.me ? this.views.get(this.me) : undefined;
    if (v) this.setWeapon(v);
    return this.weaponId;
  }

  private setWeapon(v: View) {
    if (v.cls) return;
    const w = WEAPONS.find((x) => x.id === this.weaponId);
    v.weapon?.destroy();
    v.wover?.destroy();
    v.weapon = v.wover = null;
    this.tweens.killTweensOf(v.swing);
    v.swing.a = 0;
    v.swing.on = false;
    if (!w || !this.textures.exists(`weapon_${w.id}`)) return;
    v.weapon = this.add.image(0, 0, `weapon_${w.id}`).setOrigin(w.grip[0] / w.size[0], w.grip[1] / w.size[1]);
    v.weapon.setData("back", null);
    // ภาพทับ 8 ทิศ (ไฟล์ครบทุกทิศเท่านั้น): วาดต่อจากชั้นสีผิว/เสื้อ/ตัว · หายใจเข้าใช้เฟรมเลื่อนแบบเดียวกับตัว
    const name = w.overlay;
    if (name && DIRS.every((d) => this.textures.exists(woverKey(name, d)))) {
      for (const d of DIRS) {
        const k = woverKey(name, d);
        if (!this.textures.exists(`${k}_in`)) this.textures.addCanvas(`${k}_in`, inhaleCanvas(this.textures.get(k).getSourceImage() as HTMLImageElement));
      }
      v.wover = this.add.image(0, 0, woverKey(name, v.dir)).setData("name", name);
      v.inner.addAt(v.wover, v.inner.getIndex(v.skin ?? v.outfit ?? v.pants ?? v.body) + 1);
    }
    this.placeWeapon(v);
  }

  /** วาง grip ที่มือตามทิศ เลื่อนขึ้นลงตามหัว · หมุนให้ปลายชี้ไปทาง deg · หดความยาวตาม len
   *  หลัง = ใต้ตัวละคร, หน้า = ทับตัวละคร (และเสื้อ) */
  private placeWeapon(v: View) {
    const w = v.weapon!, h = HAND[v.dir] ?? HAND.south;
    const over = !!v.wover && !v.swing.on && (!v.acting || this.hurtShifts.has(v.body.texture.key));
    if (v.wover) {
      v.wover.setVisible(over);
      w.setVisible(!over);
      const name = v.wover.getData("name") as string;
      if (over) this.placeOverlay(v, v.wover, v.body, (d) => woverKey(name, d), v.body.texture.key);
    }
    if (w.getData("back") !== h.back) {
      w.setData("back", h.back);
      if (w.parentContainer) v.inner.remove(w);
      v.inner.addAt(w, h.back ? v.inner.getIndex(v.body) : v.inner.length);
    }
    // ภาพปลายชี้ขึ้น (90°) → หมุนตามเข็มใน Phaser = 90 - deg · ท่าตี: ปลายชี้ซ้ายหมุนทิศตรงข้าม
    const side = Math.cos((h.deg * Math.PI) / 180) < 0 ? -1 : 1;
    w.setScale(1, h.len)
      .setPosition(v.body.x + h.x - 24 + this.bodyShift(v).dx, 8 + h.y - 45 + this.bodyShift(v).dy)
      .setAngle(90 - h.deg + side * v.swing.a);
  }

  /** ตีปกติด้วยอาวุธ: หมุนรอบ grip ตาม SWING_STEPS */
  private weaponSwing(v: View) {
    this.tweens.killTweensOf(v.swing);
    v.swing.a = 0;
    v.swing.on = true;
    this.tweens.chain({
      targets: v.swing,
      tweens: SWING_STEPS.map((st) => ({ a: st.a, duration: st.ms, ease: "Sine.easeInOut" })),
      onComplete: () => { v.swing.on = false; },
    });
  }

  /** ข้อความลอยขึ้นแล้วจางหาย (+EXP, ฟื้นที่จุดเกิด) */
  /** หลอดร่ายเวท: แถบทองใต้เท้าผู้ร่าย เติมเต็มตามความยาวท่า + ชื่อสกิล (ของเราใหญ่/สว่างกว่าของคนอื่น) */
  private showCastBar(id: string, name: string, ms: number, mine: boolean) {
    this.castBars.get(id)?.g.destroy(); this.castBars.get(id)?.t.destroy();
    const g = this.add.graphics().setDepth(90003);
    const t = this.add.text(0, 0, name, { fontFamily: FONT, fontStyle: "600", fontSize: mine ? "12px" : "10px", color: mine ? "#ffe9b0" : "#d8d0c0", stroke: "#10192a", strokeThickness: 3 }).setOrigin(0.5, 0).setDepth(90003);
    crisp(t, this);
    this.castBars.set(id, { g, t, t0: this.time.now, ms });
    this.updateCastBars();
  }
  private updateCastBars() {
    if (!this.castBars.size) return;
    const now = this.time.now;
    for (const [id, b] of [...this.castBars]) {
      const v = this.views.get(id), q = (now - b.t0) / b.ms;
      if (!v || v.dead || q >= 1.02) { b.g.destroy(); b.t.destroy(); this.castBars.delete(id); continue; }
      const mine = id === this.me, w = mine ? 56 : 40, h = mine ? 7 : 5, x = v.c.x - w / 2, y = v.c.y + 14, p = Math.max(0, Math.min(1, q));
      b.g.clear();
      b.g.fillStyle(0x10192a, 0.85).fillRoundedRect(x - 2, y - 2, w + 4, h + 4, 3);
      b.g.fillStyle(0x3a2a14, 1).fillRect(x, y, w, h);
      b.g.fillStyle(mine ? 0xffd45a : 0xc8b070, 1).fillRect(x, y, Math.round(w * p), h);
      b.g.fillStyle(0xfff3b0, 0.7).fillRect(x, y, Math.round(w * p), 2);
      b.t.setPosition(v.c.x, y + h + 3);
    }
  }

  private floatText(x: number, y: number, text: string, color: string, ms: number) {
    if (this.fastForward()) return;
    const t = this.add.text(x, y, text, {
      fontFamily: FONT, fontStyle: "600", fontSize: "12px", color, stroke: "#10192a", strokeThickness: 3,
    }).setOrigin(0.5).setDepth(100001);
    crisp(t, this);
    this.tweens.add({ targets: t, y: y - 26, alpha: 0, delay: ms * 0.4, duration: ms * 0.6, ease: "Cubic.easeIn", onComplete: () => t.destroy() });
  }

  /** สไปรต์รายอาชีพ: ผู้เล่นชายที่ server บอกอาชีพ + เปิด ?class=1 (มี classHost) ใช้ภาพอาชีพแทน look เดิมทั้งตัว
   *  หญิง / ไม่มีอาชีพ / ไม่มี classHost / แผ่นภาพโหลดไม่ได้ = ระบบสไปรต์เดิม 100% (ไม่แตะอะไร) */
  private setClass(v: View, base: ClassId | null) {
    const host = this.classHost, gender = v.look?.gender;
    v.clsBase = base;
    let cls: ClassKey | null = base && (gender === "male" || gender === "female") ? ((gender === "female" ? `${base}_f` : base) as ClassKey) : null;   // หญิง = ชุด "<id>_f"
    const cosKey: ClassKey | null = cls === "twinblade" && v.costume === "garuda" ? "twinblade_garuda" : (cls === "twinblade" || cls === "twinblade_f") && v.costume === "bangrachan" ? "twinblade_bangrachan" : (cls === "gun" || cls === "gun_f") && v.costume === "royal" ? "gun_royal" : (cls === "muay" || cls === "muay_f") && v.costume === "boran" ? "muay_boran" : (cls === "mage" || cls === "mage_f") && v.costume === "monk" ? "mage_monk" : null;   // สกินชุด (ร้านทอง): ชุดครุฑ = ดาบคู่ชาย · ชุดพระ = ฤๅษีทุกเพศ (ตรงกับ costumeKey ใน classSprites/costume.ts)
    const garuda = !!cosKey && !!host?.has(cosKey);
    if (garuda) cls = cosKey;
    if (!host || v.kind !== "player" || !cls || !host.has(cls)) { v.clsWant = null; return; }
    let variant = garuda ? "" : host.variantOf(v.look);   // สกินชุดใช้สีผม/ตาของชุดเอง
    v.clsCapped = false;
    if (variant && v.id !== this.me && !this.customVarRoom(variant, v.id)) { variant = ""; v.clsCapped = true; }   // สีผม/ตาของคนอื่นเกินเพดานแผ่นเปลี่ยนสี = สีต้นฉบับไปก่อน
    if (v.cls && v.clsWant === cls && v.clsVar === variant) return;
    v.clsWant = cls; v.clsVar = variant;
    const want = cls;
    host.ensure(this, want, () => { if (this.views.get(v.id) === v && v.clsWant === want && v.clsVar === variant && v.body.active) this.attachClass(v, host, want, variant); }, garuda ? null : v.look);
  }

  /**
   * iOS แครชตอนบอสโลก (ผู้ใช้แจ้ง 2026-10-25 · แครช 110 ครั้งช่วงบอส 12:00): ทุกคู่ อาชีพ+สีผม/ตา ที่ไม่ใช่สีเริ่มต้น = แผ่นใหม่ 7–11 MB · คน 70 คนสีต่างกัน = หลายร้อย MB
   * → เพดานรวมทุกสี (สำเร็จรูป + อิสระ) ของผู้เล่นอื่น: มือถือ 3 · มือถือในลานบอสโลก 0 (คนอื่นเห็นสีต้นฉบับ) · คอม 12 · ตัวเราได้สีจริงเสมอ
   * สีผม/ตาอิสระ (shared/appearance.ts): ทุกสีที่ต่างกันต้องทำแผ่นอาชีพใหม่ทั้งแผ่น (~7–11 MB ต่อแผ่น + เวลาเปลี่ยนสี)
   * เพดานจำนวนสีอิสระของผู้เล่นอื่นที่แสดงพร้อมกัน (มือถือ 6 · คอม 12) · เกินเพดาน = เห็นสีต้นฉบับจนกว่าจะว่าง · ตัวเราได้สีจริงเสมอ
   * แผ่นสีอิสระที่ไม่มีใครใช้เกิน 30 วิ ถูกลบออกจากหน่วยความจำ (customVarSweep) · สีสำเร็จรูป 6×6 ทำงานเหมือนเดิม
   */
  private customVarAt = new Map<string, number>();
  private customVarSweepAt = 0;
  private customVarRoom(variant: string, id: string): boolean {
    const inUse = new Set<string>();
    for (const x of this.views.values()) if (x.id !== this.me && x.id !== id && x.clsVar) inUse.add(x.clsVar);
    const cap = isPc() ? 12 : isWbMap(this.gm.id) ? 0 : 3;
    return cap > 0 && (inUse.has(variant) || inUse.size < cap);
  }
  private customVarSweep(now: number) {
    if (now < this.customVarSweepAt) return;
    this.customVarSweepAt = now + 10_000;
    const used = new Set<string>();
    for (const x of this.views.values()) if (x.clsVar) used.add(x.clsVar);
    for (const k of used) this.customVarAt.set(k, now);
    for (const [k, at] of this.customVarAt) {
      if (used.has(k) || now - at < 30_000) continue;
      this.customVarAt.delete(k);
      const tail = `_${k}`;
      for (const t of this.textures.getTextureKeys()) if (t.endsWith(tail)) this.textures.remove(t);   // แผ่นอาชีพ + แผ่นท่าสกิลของสีนี้
      const anims = (this.anims as unknown as { anims: Phaser.Structs.Map<string, Phaser.Animations.Animation> }).anims;
      for (const a of anims.keys()) if (a.includes(`${tail}_`)) this.anims.remove(a);
    }
    for (const x of this.views.values()) if (x.clsCapped && x.clsBase && this.customVarRoom(this.classHost?.variantOf(x.look) ?? "", x.id)) this.setClass(x, x.clsBase);   // มีที่ว่างแล้ว: เปลี่ยนเป็นสีจริง
  }

  private attachClass(v: View, host: ClassHost, cls: ClassKey, variant = "") {
    v.cls?.destroy();
    for (const k of ["pants", "outfit", "skin", "weapon", "wover"] as const) { v[k]?.destroy(); v[k] = null; }   // ไม่ซ้อน overlay เสื้อ/กางเกง/อาวุธ (อยู่ในสไปรต์อาชีพ)
    v.breathing = false; v.acting = false; v.pose = "";
    v.body.stop().setFlipX(false).setScale(1).setPosition(0, 8);
    v.cls = host.create(this, v.body, cls, () => this.updatePose(v), variant);
    v.topY = v.cls.topY;
    this.drawHp(v);
    this.updatePose(v);
    if (cls.startsWith("muay")) startLazyVfxImages();   // นักมวยในฉาก: เริ่มโหลดภาพเอฟเฟกต์สกิลนักมวย (vfx/lazyImages.ts · คนที่ไม่เจอนักมวยไม่ต้องโหลด)
    if (cls.endsWith("_f")) this.buffVfx?.warmFemale();   // ตัวหญิง: โหลดแผ่นท่าสกิลหญิงล่วงหน้า (ครั้งเดียว)
    this.buffVfx?.refresh(v.id);   // บัฟที่ค้างอยู่ก่อนสไปรต์อาชีพโหลดเสร็จ เริ่มเอฟเฟกต์ตอนนี้
  }

  /** สร้าง texture ของรูปลักษณ์นี้ครบ 8 ทิศ (ครั้งแรกครั้งเดียว) แล้วคืนชื่อนำหน้า */
  /** เพิ่มภาพที่วาดด้วยโค้ดของตัวละครเป็น texture แบบภาพนิ่ง (addImage) แทน addCanvas — addCanvas สร้าง CanvasTexture ที่อ่านพิกเซลกลับทั้งภาพทุกครั้ง (วัดแล้วกินเวลาสร้างตัวละครหน้าใหม่ส่วนใหญ่) ภาพพวกนี้ไม่ถูกแก้ภายหลัง */
  private addLookTex(key: string, cv: HTMLCanvasElement) { return this.textures.addImage(key, cv as unknown as HTMLImageElement); }

  private lookSprite(look: Look): string {
    const prefix = `p_${lookKey(look)}`;
    if (!this.textures.exists(`${prefix}_south`)) {
      const stills: Record<string, HTMLCanvasElement> = {};
      for (const d of DIRS) {
        const src = this.textures.get(`base_${look.gender}_${d}`).getSourceImage() as HTMLImageElement;
        const still = recolorSprite(src, look);
        stills[d] = still;
        this.addLookTex(`${prefix}_${d}`, still);
        const inhale = inhaleCanvas(still);
        this.addLookTex(`${prefix}_${d}_in`, inhale);
        this.addLookTex(skinKey(`${prefix}_${d}`), skinCanvas(still));
        this.addLookTex(skinKey(`${prefix}_${d}_in`), skinCanvas(inhale));
      }
      // ไม่มี (เช่น ตัวละครที่ยังไม่มีท่าเดิน) = โค้ดล้วน (walkgen.ts) 4 เฟรมจากภาพยืนนิ่ง ทิศซ้าย 3 ทิศใช้ภาพฝั่งขวาที่กลับด้านแล้วค่อยแบ่งขา
      const pl = walkDirs(look.gender);
      for (const d of DIRS) {
        const src = animSource(pl, d);
        let frames: { key: string }[];
        if (src) {
          const n = WALK_ANIMS[look.gender][src.dir];
          frames = [];
          for (let i = 0; i < n; i++) {
            const key = `${prefix}_pwalk_${src.dir}_${i}`;
            if (!this.textures.exists(key)) {
              const raw = `base_${look.gender}_walk_${src.dir}_${i}`;
              if (!this.textures.exists(raw)) break;
              const img = this.textures.get(raw).getSourceImage() as HTMLImageElement;
              const frame = recolorSprite(img, look);
              this.addLookTex(key, frame);
              this.addLookTex(skinKey(key), skinCanvas(frame));
              const stand = this.textures.get(`base_${look.gender}_${src.dir}`).getSourceImage() as HTMLImageElement;
              this.walkShifts.set(key, walkShift(img, stand, WALK_PAD));
            }
            frames.push({ key });
          }
          if (src.flip) this.walkFlip.add(`${prefix}_walk_${d}`);
        } else {
          const left = d.endsWith("west");
          const base = left ? flipCanvas(stills[MIRROR[d]]) : stills[d];
          frames = makeWalkFrames(base).map((f, i) => {
            const key = `${prefix}_walk_${d}_${i}`;
            this.addLookTex(key, f.canvas);
            this.addLookTex(skinKey(key), skinCanvas(f.canvas));
            this.walkFeet.set(key, { left: f.left, right: f.right });
            return { key };
          });
        }
        if (frames.length) this.anims.create({ key: `${prefix}_walk_${d}`, frames, frameRate: 1000 / WALK_FRAME_MS, repeat: -1 });
      }
      // ท่าโดนตีด้วยโค้ด (ทิศเหนือ): เฟรม <prefix>_<ทิศ>_hurt<บน><ทั้งตัว> จากภาพยืน (เปลี่ยนสีแล้ว)
      for (const d of HURT_CODE_DIRS) {
        const anim = `${prefix}_hurt_${d}`;
        if (this.anims.exists(anim)) continue;
        const [bx, by] = DIR_VEC[d].map((n) => -n);
        const frames = HURT_STEPS.map(([s, w]) => {
          const key = `${prefix}_${d}${hurtSuffix(s, w)}`;
          if (!this.textures.exists(key)) {
            const f = hurtCanvas(stills[d], s, w, bx, by);
            this.addLookTex(key, f);
            this.addLookTex(skinKey(key), skinCanvas(f));
            this.hurtShifts.set(key, { dx: (s + w) * bx, dy: (s + w) * by });
          }
          return { key };
        });
        this.anims.create({ key: anim, frames, frameRate: 1000 / HURT_FRAME_MS, repeat: 0 });
      }
    }
    return prefix;
  }

  private lateActionsReady = false;   // ภาพท่าครั้งเดียว (base_<เพศ>_<ท่า>_*) โหลดครบแล้ว
  private actionReady = new Set<string>();   // prefix ภาพ look ที่สร้างท่าครั้งเดียวแล้ว
  /** ท่าต่อย/ก้มเก็บ/โดนตี/สกิลเริ่มต้นของภาพ look (เปลี่ยนสีผม/ตาทีละเฟรม = หนัก) สร้างเมื่อตัวนั้นจะเล่นท่าครั้งแรก · ผู้เล่นสไปรต์อาชีพไม่ใช้ = ไม่สร้าง
   *  (ผู้ใช้แจ้ง 2026-10-28 เข้าแมพแล้วค้าง: trace ชี้ actionAnims 3.8 วิ — เดิมสร้างให้ทุกคนบนจอรวดเดียวหลังโหลดภาพท่า) */
  private ensureActionAnims(v: View) {
    if (!this.lateActionsReady || !v.look || !v.sprite || v.cls || v.clsWant || this.actionReady.has(v.sprite)) return;
    this.actionReady.add(v.sprite);
    const look = v.look, prefix = v.sprite, gender = look.gender;
    this.actionAnims(look, prefix, "punch", PUNCH_ANIMS[gender] ?? {}, (p) => punchFrameMs(p));
    this.actionAnims(look, prefix, "pickup", PICKUP_ANIMS[gender] ?? {}, () => PICKUP_FRAME_MS);
    this.actionAnims(look, prefix, "hurt", HURT_ANIMS[gender] ?? {}, () => HURT_FRAME_MS);
    this.actionAnims(look, prefix, "skill1", SKILL_ANIMS.skill1[gender] ?? {}, (p) => p.frameMs ?? 70);
    this.actionAnims(look, prefix, "skill2", SKILL_ANIMS.skill2[gender] ?? {}, (p) => p.frameMs ?? 60);
  }
  private actionAnims<T extends { frames: number }>(look: Look, prefix: string, kind: string, table: Record<string, T>, frameMs: (p: T) => number) {
    for (const d of DIRS) {
      const src = animSource(Object.keys(table), d);
      if (!src) continue;
      const frames: { key: string }[] = [];
      for (let i = 0; i < table[src.dir].frames; i++) {
        const key = `${prefix}_p${kind}_${src.dir}_${i}`;
          if (!this.textures.exists(key)) {
          const raw = `base_${look.gender}_${kind}_${src.dir}_${i}`;
          if (!this.textures.exists(raw)) break;
          const img = this.textures.get(raw).getSourceImage() as HTMLImageElement;
          const frame = recolorSprite(img, look);
          this.addLookTex(key, frame);
          this.addLookTex(skinKey(key), skinCanvas(frame));
          const stand = this.textures.get(`base_${look.gender}_${src.dir}`).getSourceImage() as HTMLImageElement;
          this.walkShifts.set(key, walkShift(img, stand, WALK_PAD));
        }
        frames.push({ key });
      }
      if (!frames.length) continue;
      const anim = `${prefix}_${kind}_${d}`;
      if (!this.anims.exists(anim)) this.anims.create({ key: anim, frames, frameRate: 1000 / frameMs(table[src.dir]), repeat: 0 });
      if (src.flip) this.walkFlip.add(anim);
    }
  }

  /** หันหน้า: ผู้เล่นเปลี่ยนภาพตามทิศ, Poring พลิกซ้าย-ขวา, มอนจาก sheet หันเข้ากล้องตลอด */
  private face(v: View, dx: number, dy: number) {
    if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
    const d0 = v.dir;
    v.dir = dirOf(dx, dy);
    if (v.sheet && v.dir !== d0 && (v.pose === "walk" || v.pose === "stand") && this.anims.exists(`${v.sheet}_walk@S`)) this.playSheet(v, v.pose === "walk" ? "walk" : this.anims.exists(`${v.sheet}_idle`) ? "idle" : "walk");   // ท่าแยกทิศ: เปลี่ยนทิศระหว่างเดิน/ยืน = เปลี่ยนท่าตามทิศ
    if (v.sprite) this.updatePose(v);
    else if (!v.sheet && Math.abs(dx) > 0.5) v.body.setFlipX(dx < 0);
    else if (v.sheet && Math.abs(dx) > 0.5 && v.mobType && MOBS[v.mobType]?.flipWalk) v.body.setFlipX(dx > 0);   // มอนท่า south อย่างเดียว (flipWalk): ไปทางขวา = กลับภาพ
  }

  private updatePose(v: View) {
    if (v.sheet) {
      if (v.pose === "hit" || v.pose === "attack" || v.pose === "wave") return; // ท่าที่เล่นครั้งเดียว รอให้จบก่อน (wave = กุมารร่างล่ำเบ่งพลัง/ปล่อยคลื่น)
      const pose = v.path.length ? "walk" : "stand";
      if (pose === v.pose) return;
      v.pose = pose;
      if (pose === "walk") {
        v.bob?.pause(); v.body.y = 8;
        this.playSheet(v, "walk");
      } else if (this.anims.exists(`${v.sheet}_idle`)) {
        // มีท่ายืนจากภาพ → เล่นวน (ไม่ต้องขยับขึ้นลงด้วยโค้ด)
        v.bob?.pause(); v.body.y = 8;
        this.playSheet(v, "idle");
      } else {
        v.body.stop(); v.body.setTexture(`${v.sheet}_walk_0`);
        const o = this.animOrigin.get(`${v.sheet}_walk`);
        if (o) v.body.setOrigin(o[0], o[1]);
        v.bob?.resume();
      }
      return;
    }
    if (v.cls) { v.cls.refresh(v.path.length > 0, v.dir, v.dead); return; }   // สไปรต์รายอาชีพ: ยืน/เดิน/สลบ (ท่าครั้งเดียวไม่ถูกขัด)
    if (!v.sprite) return;
    const walking = v.path.length > 0;
    const alive = v.kind === "player" && !v.dead;
    if (v.acting) {
      // ต่อยจนจบท่า (ANIMATION_COMPLETE ปลด) · สลบ = เลิกต่อย · สั่งเดินใหม่ = เลิก (ข้อความ move)
      // ยังเลื่อนเข้าช่องที่ server หยุดไม่เสร็จ ไม่นับว่าเดิน (ไม่อย่างนั้นท่าต่อยโดนยกเลิกทันที)
      if (alive) return;
      v.acting = false;
    }
    const walk = alive && walking && this.anims.exists(`${v.sprite}_walk_${v.dir}`) ? `${v.sprite}_walk_${v.dir}` : null;
    const pose = walk ?? `${v.sprite}_${v.dir}:${alive ? "breath" : "still"}`;
    if (pose === v.pose) return;
    v.pose = pose;
    v.breathing = !walk && alive && !this.markReduced;   // ค่าที่อ่านไว้ตอนสร้างฉาก (เดิมเรียก matchMedia ทุกครั้งที่ท่าเปลี่ยน = ทุกคนในแมพ)
    v.body.setScale(1);
    if (walk) {
      const padded = this.walkShifts.has(this.anims.get(walk).frames[0].textureKey);
      v.body.setFlipX(this.walkFlip.has(walk)).setOrigin(0.5, padded ? (45 + WALK_PAD) / (48 + WALK_PAD * 2) : 45 / 48);
      v.body.play(walk); // เปลี่ยนทิศระหว่างเดิน = เริ่มเฟรมแรกของทิศใหม่
    } else v.body.stop().setFlipX(false).setOrigin(0.5, 45 / 48).setTexture(`${v.sprite}_${v.dir}`);
  }

  /** HUD แบบใหม่ (hud2): แถบเป้าหมายกลางบน — ชื่อ/เลเวล/เลือดมอนที่เล็งอยู่ (null = ไม่มีเป้า) */
  onTarget: ((t: { name: string; level: number | null; hp: number; maxHp: number } | null) => void) | null = null;
  private emitTarget() {
    if (!this.onTarget) return;
    const v = this.targetId ? this.views.get(this.targetId) : undefined;
    if (!v || v.kind !== "mob" || v.ally === this.me || v.dead || v.hp <= 0) { this.onTarget(null); return; }
    this.onTarget({ name: v.name, level: v.mobType ? MOBS[v.mobType]?.level ?? null : null, hp: v.hp, maxHp: v.maxHp });
  }
  private setTarget(id: string | null) {
    this.targetId = id;
    this.targetRing.setVisible(!!id && this.views.has(id));
    this.emitTarget();
  }

  private invItems: InvItem[] = [];
  /** inv_d: ใส่ส่วนต่างลงกระเป๋าที่มีอยู่ (รายการเดิมแทนที่ตำแหน่งเดิม · ใหม่ต่อท้าย · del ลบ) แล้วทำเหมือนได้ inv ทั้งใบ */
  private applyInvDiff(set: InvItem[], del: string[]) {
    const gone = new Set(del), bySet = new Map(set.map((i) => [i.item, i]));
    const out = this.invItems.filter((i) => !gone.has(i.item)).map((i) => { const n = bySet.get(i.item); if (n) bySet.delete(i.item); return n ?? i; });
    this.setInv([...out, ...bySet.values()]);
  }
  private setInv(items: InvItem[]) {
    this.invItems = items;
    this.invCount = new Map(items.map((i) => [i.item, i.count]));
    this.onInventory?.(items);
    this.updateMarks();
  }

  private updateMarks() {
    const offers: string[] = [];   // NPC ในแมพนี้ที่มี "!" (เควสใหม่ที่รับได้ตอนนี้ — เลเวลถึงและทำเควสก่อนหน้าครบ)
    const inv = (i: string) => this.invCount.get(i) ?? 0;
    const active = Object.keys(this.questLog.active).map((k) => QUESTS[k]).filter((q): q is QuestDef => !!q);
    for (const id of this.npcMarks.keys()) {
      const offer = npcMark(id, this.level, this.questLog, inv) === "!";
      if (offer && !this.questHintsOff) offers.push(id);
      // ลำดับ: พร้อมส่ง (?) > เควสใหม่ (!) > กำลังทำ (…)
      const state = this.questHintsOff ? "" : active.some((q) => q.turnIn === id && isComplete(q, this.questLog, inv)) ? "ready"
        : offer ? "offer"
        : active.some((q) => q.npc === id && (q.type === "talk" || !isComplete(q, this.questLog, inv))) ? "progress" : "";
      if (this.markState.get(id) !== state) { this.markState.set(id, state); if (state) this.markPopAt.set(id, this.time.now); }
    }
    this.refreshMarkScale();
    this.offerNpcs = offers;
    this.refreshGuide();
  }

  /** เครื่องหมายเหนือหัว NPC: ภาพพิกเซลต้องสเกลเป็นจำนวนเต็มบนจอ n = max(1, round(0.6*44*zoom/สูงภาพ)) แล้ว setScale(n/zoom) (ซูม ≥3 ใช้รุ่น @L) */
  private refreshMarkScale() {
    const zoom = this.cameras.main.zoom;
    for (const [id, img] of this.npcMarks) {
      const state = this.markState.get(id) ?? "";
      img.setVisible(!!state);
      if (!state) continue;
      const key = `mark_${state}${zoom >= 3 ? "_L" : ""}`;
      if (img.texture.key !== key) img.setTexture(key);
      const n = Math.max(1, Math.round((0.6 * 44 * zoom) / img.height));
      img.setData("n", n).setScale(n / zoom);
    }
  }

  /** ลอยขึ้นลง ±2 พิกเซลบนจอ × n (ปัดเป็นจำนวนเต็มบนจอ) คาบ ~1.2 วิ · เด้ง 200ms ตอนสถานะเปลี่ยน · ปิดเมื่อ prefers-reduced-motion */
  private updateMarkBob(time: number) {
    const zoom = this.cameras.main.zoom;
    for (const [id, img] of this.npcMarks) {
      if (!img.visible) continue;
      const n = (img.getData("n") as number) || 1;
      const off = this.markReduced ? 0 : Math.round(Math.sin(time / 190) * 2 * n) / zoom;
      img.y = (img.getData("baseY") as number) + off;
      const t0 = this.markPopAt.get(id);
      const k = t0 !== undefined && !this.markReduced && time - t0 < 200 ? 1 + 0.15 * Math.sin((Math.PI * (time - t0)) / 200) : 1;
      img.setScale((n / zoom) * k);
    }
  }

  /** แสดง EXP ทันทีที่ได้ (ตรงจังหวะกับมอนตาย/ส่งเควส) · ได้ซ้ำภายใน 400ms หลังก้อนแรก = รวมเข้าก้อนเดิม (อัปเดตตัวเลขในที่เดิม) ไม่หน่วงก่อนแสดง */
  private queueExpPopup(amount: number) {
    const now = this.time.now, L = this.expLive;
    if (L && now - L.born < 400 && L.num.active) {
      L.total += amount;
      L.num.setText(`+${L.total.toLocaleString("th-TH")}`);
      const w = L.num.width + L.gap + L.lab.displayWidth;
      L.num.x = -w / 2; L.lab.x = -w / 2 + L.num.width + L.gap;
      return;
    }
    this.expLive = this.showExpPopup(amount);
  }

  /** "+<จำนวน>" (Kanit 700 #96fb3c ขอบ #0f4501) + ป้าย EXP ชิดขวา ห่าง 0.25×ขนาดตัวอักษร เป็นก้อนเดียวกึ่งกลางเหนือหัว (ห่างยอดหัว ~14px)
   *  ลอยขึ้น 24px ใน 900ms แล้วจาง · ป้ายเป็นภาพพิกเซล สเกลจำนวนเต็มบนจอ n = max(1, round(เป้าหมายสูง / สูงภาพ)) แล้ว setScale(n / zoom) */
  private showExpPopup(total: number): GameScene["expLive"] {
    const v = this.me ? this.views.get(this.me) : undefined;
    if (!v) return null;
    const zoom = this.cameras.main.zoom, FONT_PX = 12;   // เท่าตัวเลขรีเจนเลือด/มานา (floatText 12px) · ใช้ป้ายเล็ก 39×14 ทุกซูม
    const key = "exp_label_14";
    const tex = this.textures.get(key); tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
    const src = tex.getSourceImage() as HTMLImageElement;
    const n = Math.max(1, Math.round((FONT_PX * zoom * 0.55) / src.height));   // ป้ายสูง ~0.55 ของตัวอักษรบนจอ (ซูม 2 → 1×, ซูมต่ำ → 1×)
    const sc = n / zoom;
    const num = this.add.text(0, 0, `+${total.toLocaleString("th-TH")}`, {
      fontFamily: FONT, fontStyle: "700", fontSize: `${FONT_PX}px`, color: "#96fb3c", stroke: "#0f4501", strokeThickness: 3,
      shadow: { offsetX: 0, offsetY: 1, color: "#000", blur: 2, fill: true, stroke: true },
    }).setOrigin(0, 0.5);
    crisp(num, this);
    const lab = this.add.image(0, 0, key).setOrigin(0, 0.5).setScale(sc);
    const gap = 0.25 * FONT_PX, w = num.width + gap + lab.displayWidth, h = Math.max(num.height, lab.displayHeight);
    num.x = -w / 2; lab.x = -w / 2 + num.width + gap;
    const c = this.add.container(0, 0, [num, lab]).setDepth(100001);
    // ซ้อนหลายก้อน: เรียงขึ้นไม่ทับกัน · โดนตีอยู่ (เลขดาเมจแดงเหนือหัว) = เยื้องขึ้นจากเลขดาเมจ
    const now = this.time.now;
    this.expPopups = this.expPopups.filter((p) => now - p.born < 900);
    const stack = this.expPopups.reduce((a, p) => a + p.h + 2, 0) + (now - this.lastHurtAt < 700 ? 24 : 0);
    this.expPopups.push({ born: now, h });
    const snap = (x: number) => Math.round(x * zoom) / zoom;   // ให้ก้อนวางที่พิกเซลจอเต็ม (ภาพไม่เบลอ)
    const x0 = snap(v.c.x), y0 = snap(v.c.y - v.lift + v.topY - 14 - h / 2 - stack);
    c.setPosition(x0, y0);
    if (this.markReduced) {   // reduced-motion: นิ่งแล้วจาง
      this.tweens.add({ targets: c, alpha: 0, delay: 600, duration: 300, onComplete: () => c.destroy() });
    } else {
      this.tweens.add({ targets: c, y: snap(y0 - 24), duration: 900, ease: "Cubic.easeOut" });
      this.tweens.add({ targets: c, alpha: 0, delay: 450, duration: 450, ease: "Quad.easeIn", onComplete: () => c.destroy() });
    }
    return { num, lab, total, born: now, gap };
  }

  /** เพิ่งถูกโจมตีภายใน 2 วินาที */
  underAttack(): boolean { const t = this.time?.now; return t !== undefined && t - this.lastHurtAt < 2000; }   // ฉากยังไม่เริ่ม (บอทเควสถามก่อนเกมพร้อม) = ไม่ได้โดนตี
  // ---- ตัวช่วยของบอทนำทำเควส (ui/questBot.ts): อ่านสถานะอย่างเดียว + เดิน — การตี/เก็บของส่งเป็น attack/pickup เดิมให้ server ตัดสิน ----
  botMe() {
    const v = this.me ? this.views.get(this.me) : undefined;
    return v ? { x: Math.floor(v.c.x / TILE), y: Math.floor(v.c.y / TILE), moving: v.path.length > 0, targetId: this.targetId, dead: v.dead } : null;
  }
  botMobs(type: string) {
    const out: { id: string; x: number; y: number }[] = [];
    for (const v of this.views.values()) if (v.kind === "mob" && !v.ally && v.mobType === type && !v.dead) out.push({ id: v.id, x: Math.floor(v.c.x / TILE), y: Math.floor(v.c.y / TILE) });
    return out;
  }
  botGround(item: string) {
    const out: { id: string; x: number; y: number }[] = [];
    for (const [id, img] of this.groundViews) if (img.getData("item") === item) out.push({ id, x: Math.floor(img.x / TILE), y: Math.floor((img.y - 6) / TILE) });
    return out;
  }
  botZone(type: string) { const z = this.gm.zones[type]; return z ? { x0: z.x0, y0: z.y0, x1: z.x1, y1: z.y1 } : null; }
  /** เดินไปใกล้ช่องนี้ (ช่องเดินไม่ได้ = หาช่องเดินได้ใกล้สุด) */
  walkNear(x: number, y: number): boolean {
    const cell = this.gm.isWalkable(x, y) ? { x, y } : this.nearestWalkable(center(x), center(y));
    if (!cell) return false;
    this.net.send({ t: "move", x: cell.x, y: cell.y });
    return true;
  }
  /** กำลังสู้อยู่ไหม (มีเป้าหมาย/เปิด auto/เพิ่งถูกตี) — การ์ดเควสเด้งไม่ขึ้นจนสงบ */
  isFighting(): boolean { return !!this.targetId || this.autoOn || this.underAttack(); }
  /** มีทางออกตรงจากแมพนี้ไปแมพ mapId และแมพนั้นเปิดอยู่ (ไว้ให้บอทเลือกข้ามแมพเฉพาะทางที่เปิดจริง) */
  hasExitTo(mapId: string): boolean { return !!MAPS[mapId] && this.gm.exits.some((x) => x.to === mapId); }
  /** เดินไปใกล้ทางออกที่ไปแมพ mapId (หยุดห่างทางออก 3 ช่อง ไม่ก้าวเข้า ไม่วาร์ปเอง) · false = ไม่มีทางออกตรงไปแมพนั้น */
  goToExitTo(mapId: string): boolean {
    const e = this.gm.exits.find((x) => x.to === mapId);
    const me = this.me ? this.views.get(this.me) : undefined;
    if (!e || !me || !MAPS[mapId]) return false;
    const cx = (e.x0 + e.x1 + 1) / 2, cy = (e.y0 + e.y1 + 1) / 2, px = me.c.x / TILE, py = me.c.y / TILE;
    const d = Math.hypot(px - cx, py - cy) || 1, far = Math.max((e.x1 - e.x0 + 1), (e.y1 - e.y0 + 1)) / 2 + 3;
    const cell = this.nearestWalkable((cx + ((px - cx) / d) * far) * TILE, (cy + ((py - cy) / d) * far) * TILE);
    if (!cell || this.gm.exitAt(cell.x, cell.y)) return false;
    this.net.send({ t: "move", x: cell.x, y: cell.y });
    return true;
  }

  /** ผู้เล่นสั่งเดินไปทางออกแล้ว "เดินเข้าไปวาปจริง" (แผนที่โลก "นำไป" / เควส "ไปทางออก") — ต่างจาก goToExitTo ที่หยุดห่าง 3 ช่องไว้ให้บอท · false = ไม่มีทางออกที่เปิด/เดินถึงไม่ได้ */
  enterExitTo(mapId: string): boolean {
    const me = this.me ? this.views.get(this.me) : undefined;
    if (!me) return false;
    const cell = exitEntryCell(this.gm, mapId, { x: Math.floor(me.c.x / TILE), y: Math.floor(me.c.y / TILE) });
    if (!cell) return false;
    this.net.send({ t: "move", x: cell.x, y: cell.y });
    return true;
  }

  /** ลิ้นชักเควส: เลือกเควสแล้วลูกศร/ป้ายชี้ไปเควสนั้นก่อน (null = กลับไปลำดับปกติ) */
  setGuideFocus(id: string | null) { this.guideFocus = id; this.refreshGuide(); }

  /** เลือกเป้าหมายนำทาง: turnin > objective > offer (คำนวณเมื่อเควส/กระเป๋า/เลเวล/แมพเปลี่ยน และทุก 2 วินาที) */
  private refreshGuide() {
    if (this.questHintsOff) { this.setGuide(null, null, null, null); return; }
    const inv = (i: string) => this.invCount.get(i) ?? 0;
    const me = this.me ? this.views.get(this.me) : undefined;
    const npcPos = (id: string) => { const n = NPCS[id]; return n && n.map === this.gm.id ? { x: center(n.x), y: center(n.y) } : null; };
    const active = Object.keys(this.questLog.active).map((k) => QUESTS[k]).filter((q): q is QuestDef => !!q);
    // 1) เควสครบแล้วรอส่ง (เควสคุย type talk ไม่นับ — เป็นเป้าหมาย ไปคุยกับ NPC)
    const pick = (list: QuestDef[]) => list.find((q) => q.id === this.guideFocus) ?? list[0];
    const ready = pick(active.filter((q) => q.type !== "talk" && NPCS[q.turnIn] && isComplete(q, this.questLog, inv)));
    if (ready) {
      this.setGuide("turnin", npcPos(ready.turnIn), { npc: ready.turnIn }, { kind: "turnin", quest: ready.name, npc: ready.turnIn, npcName: NPCS[ready.turnIn].name });
      return;
    }
    // 2) เป้าหมายของเควสที่กำลังทำ: เควสที่ยังไม่ครบและมาก่อนสุดในรายการ
    const cur = pick(active.filter((q) => q.type === "talk" || !isComplete(q, this.questLog, inv)));
    const obj = cur ? this.objectiveOf(cur, me) : null;
    if (obj === "hide") { this.setGuide(null, null, null, null); return; }   // อยู่ใกล้/ในเขตเป้าหมายแล้ว
    if (cur && obj) {
      this.setGuide("objective", obj.pos, obj.act, { kind: "objective", quest: cur.name, npc: "", npcName: "", label: obj.label });
      return;
    }
    const via = cur && !obj ? this.exitGuideOf(cur) : null;   // เป้าหมายอยู่แมพอื่น: ชี้ทางออกไปแมพถัดไปบนเส้นทาง (ผู้ใช้แจ้ง 2026-10-21: เควสปูนาขึ้นที่นครสุวรรณแต่ไม่มีลูกศร)
    if (cur && via) {
      this.setGuide("objective", via.pos, via.act, { kind: "objective", quest: cur.name, npc: "", npcName: "", label: via.label });
      return;
    }
    // 3) เควสใหม่ "!" ใกล้สุด (ไม่มี "!" = ไม่ชี้ เช่น เควสถัดไปยังเลเวลไม่ถึง)
    const dist = (id: string) => me ? Math.hypot(center(NPCS[id].x) - me.c.x, center(NPCS[id].y) - me.c.y) : 0;
    const near = this.offerNpcs.filter((id) => NPCS[id]).sort((a, b) => dist(a) - dist(b))[0];
    let offer = near ? talkTo(near, this.level, this.questLog, inv).quest : null;
    if (offer && this.qaCards && offer.autoOffer && !offer.needNpc) offer = null;   // เควสเด้งเอง: การ์ดเสนอแล้ว ไม่ต้องชี้ให้ไปหา NPC
    if (offer) this.setGuide("offer", npcPos(near), { npc: near }, { kind: "offer", quest: offer.name, npc: near, npcName: NPCS[near].name });
    else this.setGuide(null, null, null, null);
  }

  /** เควสที่เป้าหมายอยู่คนละแมพ: ทางออกของแมพนี้ที่ไปแมพถัดไปบนเส้นทางสั้นสุด (กราฟเดียวกับปุ่ม "นำไป") · ไม่มีทาง = null */
  private exitGuideOf(q: QuestDef): { pos: { x: number; y: number }; act: NonNullable<GameScene["guideAct"]>; label: string } | null {
    const mobIds = q.type === "kill" ? [q.target] : q.type === "collect" ? Object.entries(MOBS).filter(([, m]) => m.drop?.item === q.target).map(([k]) => k) : [];
    const target = q.type === "talk" ? NPCS[q.target]?.map : Object.values(MAPS).find((g) => mobIds.some((m) => g.zones[m]))?.id;
    if (!target || target === this.gm.id) return null;
    const hop = nextHop((this.mapGraphC ??= mapGraph(MAPS)), this.gm.id, target);
    const e = hop ? this.gm.exits.find((x) => x.to === hop) : undefined;
    if (!e) return null;
    const pos = { x: ((e.x0 + e.x1 + 1) / 2) * TILE, y: ((e.y0 + e.y1 + 1) / 2) * TILE };
    return { pos, act: { to: pos }, label: `ไปที่ ${MAPS[target]?.name ?? target}` };
  }
  private mapGraphC: Record<string, string[]> | null = null;

  /** ตำแหน่งเป้าหมายของเควส (talk = NPC เป้าหมาย, kill = เขตเกิดมอน, collect = ของบนพื้นใกล้ตัว หรือเขตเกิดมอนที่ดรอป) "hide" = อยู่ใกล้เขตแล้ว ไม่ต้องชี้ null = หาเป้าหมายไม่ได้ */
  private objectiveOf(q: QuestDef, me: View | undefined): { pos: { x: number; y: number }; act: NonNullable<GameScene["guideAct"]>; label: string } | "hide" | null {
    if (q.type === "talk") {
      const n = NPCS[q.target];
      return n && n.map === this.gm.id ? { pos: { x: center(n.x), y: center(n.y) }, act: { npc: n.id }, label: `ไปคุยกับ ${n.name}` } : null;
    }
    if (!me) return null;
    const zoneOf = (mobId: string, label: string) => {
      const z = this.gm.zones[mobId];
      if (!z) return null;
      const dx = Math.max(z.x0 * TILE - me.c.x, 0, me.c.x - (z.x1 + 1) * TILE), dy = Math.max(z.y0 * TILE - me.c.y, 0, me.c.y - (z.y1 + 1) * TILE);
      const pos = { x: ((z.x0 + z.x1 + 1) / 2) * TILE, y: ((z.y0 + z.y1 + 1) / 2) * TILE };
      return { near: Math.hypot(dx, dy) < TILE * 6, pos, act: { to: pos }, label, d: Math.hypot(pos.x - me.c.x, pos.y - me.c.y) };
    };
    if (q.type === "kill") {
      const z = zoneOf(q.target, `ไปล่า ${MOBS[q.target]?.name ?? ""}`);
      return !z ? null : z.near ? "hide" : z;
    }
    // collect: ของชิ้นนี้ตกพื้นใกล้ตัว (ไม่เกิน 12 ช่อง) → ชี้ของที่ใกล้สุด
    const def = ITEMS[q.target];
    if (!def) return null;
    let best: Phaser.GameObjects.Image | null = null, bd = TILE * 12;
    if (def.icon) for (const img of this.groundViews.values()) {
      if (img.texture.key !== `item_${def.icon}`) continue;
      const d = Math.hypot(img.x - me.c.x, img.y - me.c.y);
      if (d <= bd) { bd = d; best = img; }
    }
    if (best) return { pos: { x: best.x, y: best.y }, act: { pickup: best.getData("groundId") as string }, label: `ไปเก็บ ${def.name}` };
    // ไม่มีของตกพื้น → เขตเกิดของมอนที่ดรอปไอเท็มนี้ (ตาราง drop จาก shared/game)
    const zones = Object.entries(MOBS).filter(([, m]) => m.drop?.item === q.target)
      .map(([id, m]) => zoneOf(id, `ไปล่า ${m.name} เก็บ${def.name}`)).filter((z): z is NonNullable<typeof z> => !!z);
    if (!zones.length) return null;
    if (zones.some((z) => z.near)) return "hide";
    return zones.sort((a, b) => a.d - b.d)[0];
  }

  private setGuide(kind: GameScene["guideKind"], pos: GameScene["guidePos"], act: GameScene["guideAct"], payload: GameScene["guidePayload"]) {
    this.guideKind = kind; this.guidePos = pos; this.guideAct = act; this.guidePayload = payload;
    this.emitGuide();
  }

  /** ไม่ชี้ objective เมื่อ: กำลังสู้ (มีเป้าหมายมอน) / มีหน้าต่างเปิด / กำลังเดินตามที่แตะป้าย (turnin/offer ไม่โดน) */
  private guideSuppressed(): boolean {
    return this.guideKind === "objective" && (this.targetId !== null || this.guideWalkAt > 0 || !!this.guideBlocked?.());
  }

  /** ส่งให้ป้ายเมื่อค่าเปลี่ยนเท่านั้น */
  private emitGuide() {
    const shown = this.guidePayload && !this.guideSuppressed() ? this.guidePayload : null;
    const key = shown ? JSON.stringify(shown) : "";
    if (key === this.guideKey) return;
    this.guideKey = key;
    this.onQuestGuide?.(shown);
  }

  /** สมุดเควสต์ "ไปยังเป้าหมาย": เดินไปทำเควสที่เลือก (ไม่ขึ้นกับป้ายนำทาง/สวิตช์ซ่อนป้าย) — ยังไม่รับ = ไปหา NPC ผู้ให้ · ครบแล้ว = NPC ที่ส่ง · กำลังทำ = เป้าหมายของเควส · อยู่คนละแมพ = เดินไปทางออกไปแมพนั้น · ทำไม่ได้ = บอกเหตุผลเหนือหัว */
  goToQuest(id?: string, def?: QuestDef): string | undefined {
    const q = (id ? QUESTS[id] : undefined) ?? def;   // def = เควสเสมือน (เควสประจำวันสุ่ม ไม่อยู่ใน QUESTS)
    if (!q) { this.goToGuide(); return; }
    const me = this.me ? this.views.get(this.me) : undefined;
    const inv = (i: string) => this.invCount.get(i) ?? 0;
    const say = (t: string) => { if (me) this.floatText(me.c.x, me.c.y - me.lift + me.topY - 12, t, "#ffe39a", 2200); };
    if (q.id === "daily_kill") { say("ปราบมอนสเตอร์ที่ไหนก็ได้ตามต้องการ"); return; }
    const accepted = q.id in this.questLog.active || q.id === "daily_boss" || q.id === "daily_drop";
    if (q.id === "daily_enh") { const g = NPCS.npc_smith ? { map: NPCS.npc_smith.map, act: { npc: "npc_smith" } as NonNullable<GameScene["guideAct"]> } : null; if (!g) { say("ไปที่ช่างตีบวก"); return; } if (g.map !== this.gm.id) { if (this.goToExitTo(g.map)) say(`ไปที่ ${MAPS[g.map]?.name ?? g.map}`); else say(`ช่างตีบวกอยู่ที่ ${MAPS[g.map]?.name ?? g.map}`); return; } this.guideAct = g.act; this.goToGuide(); return; }
    const ready = accepted && q.type !== "talk" && isComplete(q, this.questLog, inv);
    const npcAct = (npcId: string) => { const n = NPCS[npcId]; return n ? { map: n.map, act: { npc: n.id } as NonNullable<GameScene["guideAct"]> } : null; };
    let map: string | null = null, act: NonNullable<GameScene["guideAct"]> | null = null, near = false;
    if (!accepted) { const g = npcAct(q.npc); if (g) { map = g.map; act = g.act; } }
    else if (ready) { const g = npcAct(q.turnIn); if (g) { map = g.map; act = g.act; } }
    else if (q.type === "talk") { const g = npcAct(q.target); if (g) { map = g.map; act = g.act; } }
    else {
      const mobIds = q.type === "kill" ? [q.target] : Object.entries(MOBS).filter(([, m]) => m.drop?.item === q.target).map(([k]) => k);
      const here = mobIds.find((m) => this.gm.zones[m]);
      if (here) {
        const o = this.objectiveOf(q, me);
        if (o === "hide") near = true; else if (o) { map = this.gm.id; act = o.act; }
      } else {
        const other = Object.values(MAPS).find((g) => mobIds.some((m) => g.zones[m]));
        if (other) map = other.id;
      }
    }
    if (near) { say("คุณอยู่ที่พื้นที่เป้าหมายแล้ว"); return; }
    if (map && map !== this.gm.id) { say(`ไปที่ ${MAPS[map]?.name ?? map}`); return map; }   // คนละแมพ: คืนรหัสแมพให้ผู้เรียกเดินทางข้ามแมพอัตโนมัติ (travel · ข้ามหลายแมพได้) แล้วเรียกซ้ำเมื่อถึง
    if (!act) { say("ยังไม่รู้ตำแหน่งเป้าหมายของเควสนี้"); return; }
    this.guideAct = act;
    this.goToGuide();
  }

  /** เดินไปคุยกับ NPC (ปุ่มเมนู "คลัง") · NPC อยู่คนละแมพ = คืนรหัสแมพให้ผู้เรียกเดินทางข้ามแมพ (travel) แล้วเรียกซ้ำเมื่อถึง · ไม่มี NPC = บอกเหนือหัว */
  goToNpc(npcId: string, label: string): string | undefined {
    const n = NPCS[npcId];
    const me = this.me ? this.views.get(this.me) : undefined;
    const say = (t: string) => { if (me) this.floatText(me.c.x, me.c.y - me.lift + me.topY - 12, t, "#ffe39a", 2200); };
    if (!n) { say(`ยังไม่พบ${label}`); return; }
    if (n.map !== this.gm.id) { say(`ไปที่ ${MAPS[n.map]?.name ?? n.map}`); return n.map; }
    this.guideAct = { npc: npcId };
    this.goToGuide();
  }

  /** ป้ายนำทางถูกแตะ: เดินไปหาเป้าหมาย (NPC = คุย, ของ = เก็บ, เขตมอน = เดินไปที่เขต) */
  goToGuide() {
    const a = this.guideAct;
    if (!a) return;
    this.guideWalkAt = this.time.now; this.guideWalkSeen = false;
    if (a.npc) this.net.send({ t: "talk", npc: a.npc });
    else if (a.pickup) this.net.send({ t: "pickup", id: a.pickup });
    else if (a.to) {
      const cx = Math.floor(a.to.x / TILE), cy = Math.floor(a.to.y / TILE);
      const cell = this.gm.isWalkable(cx, cy) ? { x: cx, y: cy } : this.nearestWalkable(a.to.x, a.to.y);
      if (cell) this.net.send({ t: "move", x: cell.x, y: cell.y });
      else {
        this.guideWalkAt = 0;
        const v = this.me ? this.views.get(this.me) : undefined;
        if (v) this.floatText(v.c.x, v.c.y - v.lift + v.topY - 12, "เส้นทางนี้ยังไม่เปิด", "#ffe39a", 1600);
      }
    }
    this.setTarget(null);
    this.emitGuide();
  }

  /** ลูกศรรอบตัวเรา ชี้ไปทางเป้าหมายนำทาง (ใกล้แล้วซ่อน) ขยับเข้าออกเบา ๆ ให้สะดุดตา */
  private updateGuideArrow(time: number) {
    const me = this.me ? this.views.get(this.me) : undefined;
    // เป้าหมายเควสอาจเปลี่ยน (ของตก/เดินเข้าเขต): คำนวณใหม่ทุก 2 วินาที
    if (time - this.guideEvalAt > 2000) { this.guideEvalAt = time; this.refreshGuide(); }
    // แตะป้ายแล้วเดินอยู่: จบเมื่อถึง (เคยเห็นเส้นทางแล้วหมด) หรือไม่มีเส้นทางมาใน 4 วินาที
    if (this.guideWalkAt) {
      if (me && me.path.length > 0) this.guideWalkSeen = true;
      if ((this.guideWalkSeen && (!me || me.path.length === 0)) || this.time.now - this.guideWalkAt > 4000) { this.guideWalkAt = 0; this.refreshGuide(); }
    }
    this.emitGuide();   // เงื่อนไขซ่อนเปลี่ยน (สู้/หน้าต่าง/เดิน) → อัปเดตป้ายทันที
    const pos = this.guidePos;
    if (!me || !pos || this.guideSuppressed()) { this.guideArrow.setVisible(false); return; }
    const dx = pos.x - me.c.x, dy = pos.y - me.c.y;
    const d = Math.hypot(dx, dy);
    if (d < TILE * 3) { this.guideArrow.setVisible(false); return; }
    const r = 30 + Math.sin(time / 180) * 3;
    // สี: offer = gold, turnin = green, objective = cream · เฟรม = round(มุมจากเหนือตามเข็มนาฬิกา / 45) mod 8 (ไม่ใช้ setRotation)
    const color = this.guideKind === "turnin" ? "green" : this.guideKind === "objective" ? "cream" : "gold";
    if (this.guideArrow.texture.key !== `guide_arrow_${color}`) this.guideArrow.setTexture(`guide_arrow_${color}`);
    const deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
    this.guideArrow.setFrame(((Math.round(deg / 45) % 8) + 8) % 8);
    const zoom = this.cameras.main.zoom, n = 1;   // 1× (ลูกศรสูง 28px บนจอ) เล็กที่สุดที่ยังเป็นสเกลจำนวนเต็ม — ผู้ใช้ขอให้เล็กลงจาก 2× บนคอม
    this.guideArrow.setVisible(true).setScale(n / zoom)
      .setPosition(me.c.x + (dx / d) * r, me.c.y - me.lift - 14 + (dy / d) * r * 0.8);
  }

  /** NPC ยืนนิ่งตามตำแหน่งใน layout แมพ: ชื่อสีทอง + เครื่องหมายเควสเหนือหัว กดแล้วเดินไปคุย */
  private drawNpcs() {
    for (const n of Object.values(NPCS).filter((n) => n.map === this.gm.id)) {
      const x = center(n.x), y = center(n.y);
      const data = this.cache.json.get(`npcsheet_${n.id}`) as SheetMeta | undefined;
      let body: Phaser.GameObjects.Sprite;
      const frames = data?.animations.idle ? data.animations.idle.frames.map((f) => ({ key: `${n.id}_${f.replace(/\.png$/, "")}` })).filter((f) => this.textures.exists(f.key)) : [];   // ภาพโหลดไม่ได้ (เช่นไฟล์ขาดบนเซิร์ฟ) = ใช้ตัว base แทน · เดิมสร้างท่าที่ไม่มีเฟรมแล้ว play พัง → โหลดค้าง 95% (2026-10-25)
      if (data?.animations.idle && frames.length) {
        if (this.anims.exists(`${n.id}_idle`) && !this.anims.get(`${n.id}_idle`).frames.length) this.anims.remove(`${n.id}_idle`);
        if (!this.anims.exists(`${n.id}_idle`))
          this.anims.create({ key: `${n.id}_idle`, frames, frameRate: 1000 / data.animations.idle.frameMs, repeat: -1 });
        body = this.add.sprite(x, y, frames[0].key).setOrigin(data.anchor.x / data.frameWidth, data.anchor.y / data.frameHeight).setScale(data.scale ?? 1).play(`${n.id}_idle`);
      } else {
        // ยังไม่มีภาพ NPC: ใช้ตัว base ผู้ชายไปก่อน
        body = this.add.sprite(x, y, "base_male_south").setOrigin(0.5, 45 / 48);
      }
      this.charShadow(x, y, this.visibleWidth(body.texture.key) * body.scaleX).setDepth(-0.5);
      body.setDepth(y).setInteractive().setData("npcId", n.id);   // เคอร์เซอร์: updateCursor (talk)
      this.labels.create(n.name, "npc", x, y);
      const mark = this.add.image(x, y - body.displayHeight - 2, "mark_offer").setOrigin(0.5, 1).setDepth(90001).setVisible(false);
      mark.setData("baseY", mark.y);
      this.npcMarks.set(n.id, mark);
      this.markState.set(n.id, "");
    }
  }

  /** หลอด HP/SP ใต้ชื่อตัวเอง (ผู้ใช้สั่ง 2026-10-25) · HP จากวิวตัวเอง (อัปเดตทันทีตอนโดนตี) · SP จาก stats ล่าสุด */
  private mySp = { sp: 0, maxSp: 0 };
  private drawMyBars() {
    const mv = this.me ? this.views.get(this.me) : undefined;
    if (mv) this.labels.setBars(mv.lbl, mv.hp, mv.maxHp, this.mySp.sp, this.mySp.maxSp);
  }
  private lastSelf: PlayerStats | null = null;   // ค่าสถานะชุดล่าสุด (ฐานของ stats_d)
  private updateStats(s: PlayerStats) {
    this.lastSelf = s;
    this.onStats?.(s);
    { const mv = this.me ? this.views.get(this.me) : undefined; if (mv) { mv.hp = s.hp; mv.maxHp = s.maxHp; } this.mySp = { sp: s.sp, maxSp: s.maxSp }; this.drawMyBars(); }
    if (s.level !== this.level) { this.level = s.level; this.updateMarks(); }
    if (s.cls !== undefined) {   // ระบบอาชีพเปิดที่ server: เลือกอาชีพแล้วภาพเปลี่ยนทันที
      this.myCls = s.cls;
      const mv = this.me ? this.views.get(this.me) : undefined;
      if (mv) this.setClass(mv, s.cls);
    }
  }

  // ---------- เดินตาม path ทุกเฟรม ----------

  /** เวลาที่ update() ใช้ต่อเฟรม (ms ค่าเฉลี่ยเคลื่อนที่) — ตัวนับ fps (F3) ใน main.ts อ่านไปแสดง */
  updMs = 0;
  /** จำนวนผู้เล่น (รวมเรา) ที่เห็นอยู่ในแมพนี้ — แถบสถานะกลางบนแสดง */
  playerCount(): number { let n = 0; for (const v of this.views.values()) if (v.kind === "player") n++; return n; }
  /** โหมดประหยัดเครื่อง: วาดผู้เล่นอื่นเฉพาะที่ใกล้เราที่สุด crowdCap() คน (ที่เหลือซ่อนตัว/ป้ายชื่อ ไม่ลบ · กลับมาแสดงเมื่อเข้ามาใกล้หรือปิดโหมด) · เช็กทุก 0.5 วิ */
  private crowdAt = 0;
  private crowdHidden = new Set<string>();
  private dynCap = 0; private fpsLow = 0; private fpsHigh = 0;   // เพดานผู้เล่นอื่นที่วาดแบบอัตโนมัติตาม FPS (0 = ไม่จำกัด)
  private crumbAt = 0;
  /** คนเยอะแล้ว FPS ตก (< 32 ต่อเนื่อง 3 วิ) = ลดจำนวนผู้เล่นอื่นที่วาดลงทีละขั้น (เหลือใกล้เราที่สุด ≥ 10 คน) · FPS ดีต่อเนื่อง 12 วิ = ค่อย ๆ คืน · ไม่ต้องรอผู้เล่นเปิดโหมดประหยัดเอง (ผู้เล่นรายงานแลคตอนคนเยอะ FPS ~19) */
  private tuneCrowd() {
    if (document.hidden) return;
    const others = Array.from(this.views.values()).filter((v) => v.kind === "player" && v.id !== this.me).length;
    const fps = this.game.loop.actualFps, lite = liteOn(), lowT = lite ? 22 : 32, highT = lite ? 28 : 54;
    if (fps < lowT && others > 12) { this.fpsLow++; this.fpsHigh = 0; } else if (fps >= highT) { this.fpsHigh++; this.fpsLow = 0; } else { this.fpsLow = 0; this.fpsHigh = 0; }
    if (this.fpsLow >= 6) { this.fpsLow = 0; const base = this.dynCap > 0 ? this.dynCap : others; this.dynCap = Math.max(10, Math.floor(base * 0.65)); }
    else if (this.fpsHigh >= 24 && this.dynCap > 0) { this.fpsHigh = 0; const next = Math.ceil(this.dynCap * 1.3); this.dynCap = next >= others ? 0 : next; }
  }
  /**
   * ลานบอสโลก (ผู้ใช้สั่ง 2026-10-30): FPS ต่ำต่อเนื่อง → ซ่อนตัวผู้เล่นที่อยู่ไกล (เหลือเงา+ชื่อ · ท่า/สกิลของเขาไม่วาด) ทีละขั้น · ลื่นแล้วค่อยคืน
   * แจ้งครั้งแรกที่เริ่มซ่อน · ปิดได้ที่ ตั้งค่า → การแสดงผล (autoLeanOn)
   */
  private leanKeep = 0; private leanLow = 0; private leanHigh = 0; private leanNoticed = false;
  private crowdLean = new Map<string, Phaser.GameObjects.GameObject | null>();   // id → เงาเดิมของตัวที่ย้ายออกมาแสดงแทนตัว (ไม่มีเงา = null)
  private applyLean() {
    const on = isWbMap(this.gm.id) && autoLeanOn() && !hideOthersOn() && !document.hidden;
    const me = this.me ? this.views.get(this.me) : undefined;
    const others = on && me ? [...this.views.values()].filter((v) => v.kind === "player" && v.id !== this.me && !this.crowdHidden.has(v.id)).sort((a, b) => ((a.c.x - me.c.x) ** 2 + (a.c.y - me.c.y) ** 2) - ((b.c.x - me.c.x) ** 2 + (b.c.y - me.c.y) ** 2)) : [];
    if (on) {
      const fps = this.game.loop.actualFps, lowT = liteOn() ? 22 : 35;
      if (fps < lowT && others.length > 2) { this.leanLow++; this.leanHigh = 0; } else if (fps >= (liteOn() ? 28 : 50)) { this.leanHigh++; this.leanLow = 0; } else { this.leanLow = 0; this.leanHigh = 0; }
      if (this.leanLow >= 4) {   // กระตุก 2 วิ: ลดคนที่วาดเต็มตัวลง 40% (เหลืออย่างน้อย 2 คนที่ใกล้สุด)
        this.leanLow = 0;
        this.leanKeep = Math.max(2, Math.floor((this.leanKeep > 0 ? this.leanKeep : others.length) * 0.6));
        if (!this.leanNoticed) { this.leanNoticed = true; this.onNotice?.("คนเยอะ เครื่องเริ่มกระตุก · เกมซ่อนตัวผู้เล่นที่อยู่ไกลให้อัตโนมัติ (เหลือเงากับชื่อ) · ปิดได้ที่ ตั้งค่า → การแสดงผล"); }
      } else if (this.leanHigh >= 20 && this.leanKeep > 0) {   // ลื่น 10 วิ: คืนทีละขั้น
        this.leanHigh = 0;
        const next = Math.ceil(this.leanKeep * 1.5);
        this.leanKeep = next >= others.length ? 0 : next;
      }
    } else this.leanKeep = 0;
    const lean = new Set(this.leanKeep > 0 ? others.slice(this.leanKeep).map((v) => v.id) : []);
    for (const v of others) if (lean.has(v.id) && !this.crowdLean.has(v.id)) {
      v.inner.setVisible(false);
      // ใช้เงาเดิมของตัวละคร (ขนาดตอนสร้างตัว) ย้ายออกมานอกกล่องตัวที่ซ่อน · เดิมวาดเงาใหม่จากความกว้างภาพสไปรต์อาชีพทั้งเฟรม = วงดำใหญ่ (ผู้ใช้แจ้ง 2026-10-30)
      const sh = v.inner.getByName("shadow") as Phaser.GameObjects.GameObject | null;
      if (sh) { v.inner.remove(sh); v.c.addAt(sh, 0); }
      this.crowdLean.set(v.id, sh);
    }
    for (const [id, sh] of [...this.crowdLean]) {
      if (lean.has(id)) continue;
      this.crowdLean.delete(id);
      const v = this.views.get(id);
      if (!v) continue;
      if (sh && sh.active) { v.c.remove(sh); v.inner.addAt(sh, 0); }
      v.inner.setVisible(true);
    }
  }

  private applyCrowdCap(time: number) {
    if (time - this.crumbAt >= 1000) {   // กล่องดำ: ขนาดงานในฉากทุก 1 วิ (DOM / วัตถุ Phaser / texture / มุมมองตัวละคร+มอน / ของบนพื้น) ไว้ไล่สาเหตุแครช
      this.crumbAt = time;
      try { crumb(`st d${document.getElementsByTagName("*").length} o${this.children.length} v${this.views.size} g${this.groundViews.size} f${Math.round(this.game.loop.actualFps)}`); } catch { /* ข้าม */ }
    }
    if (time - this.crowdAt < 500) return;
    this.crowdAt = time;
    this.tuneCrowd();
    this.applyLean();
    const hideAll = hideOthersOn();
    const hideSm = hideAll || hideOthersFxOn();   // ผี/กุมารของคนอื่น: ซ่อนทั้งตัวเมื่อซ่อนผู้เล่นอื่นหรือซ่อนเอฟเฟกต์สกิลของคนอื่น
    for (const v of this.views.values()) if (v.ally && v.ally !== this.me) { const on = !hideSm; if (v.c.visible !== on) { v.c.setVisible(on); v.oc.setVisible(on); if (v.lbl) v.lbl.visible = on; } }
    const wbCap = this.wbLean ? WB_MOBILE_CROWD : isWbMap(this.gm.id) ? WB_PC_CROWD : 0;
    const c0 = crowdCap(), c1 = wbCap ? (c0 > 0 ? Math.min(c0, wbCap) : wbCap) : c0, c2 = this.dynCap, cap = c1 > 0 && c2 > 0 ? Math.min(c1, c2) : c1 || c2;   // มือถือในลานบอสโลก: วาดผู้เล่นอื่นแค่ WB_MOBILE_CROWD คนที่ใกล้สุด
    if (cap <= 0 && !hideAll && this.crowdHidden.size === 0) return;
    const me = this.me ? this.views.get(this.me) : undefined;
    const others: { v: View; d: number }[] = [];
    if (me && (cap > 0 || hideAll)) for (const v of this.views.values()) if (v.kind === "player" && v.id !== this.me) others.push({ v, d: (v.c.x - me.c.x) ** 2 + (v.c.y - me.c.y) ** 2 });
    others.sort((a, b) => a.d - b.d);
    const keep = new Set(hideAll ? [] : others.slice(0, cap).map((o) => o.v.id));
    const setShown = (v: View, on: boolean) => { v.c.setVisible(on); v.oc.setVisible(on); if (v.lbl) v.lbl.visible = on; };
    for (const o of others) {
      if (keep.has(o.v.id)) { if (this.crowdHidden.delete(o.v.id)) setShown(o.v, true); }
      else if (!this.crowdHidden.has(o.v.id)) { this.crowdHidden.add(o.v.id); setShown(o.v, false); }
    }
    for (const id of [...this.crowdHidden]) {   // ปิดโหมด/คนออกจากแมพ: คืนค่า
      const v = this.views.get(id);
      if (!v) { this.crowdHidden.delete(id); continue; }
      if (cap <= 0 && !hideAll) { this.crowdHidden.delete(id); setShown(v, true); }
    }
  }

  private dayNight: DayNight | null = null;
  /** เอฟเฟกต์แมพ (ambient/) · null = ปิด/แมพนี้ไม่มี */
  private ambient: AmbientFx | null = null;
  /** ของประดับที่วาดเป็น Image (drawMap เก็บ) ส่งให้ชั้นเอฟเฟกต์ (ต้นไม้ไหว แสงโคม หิ่งห้อย) */
  private ambientProps: AmbProp[] = [];
  /** ระดับเอฟเฟกต์ที่ใช้ได้ในแมพนี้ ("off" = ไม่สร้าง) · ห้องหอคอย/ดันเจี้ยน/ลานบอสโลกบนมือถือ = ปิด */
  private ambientLevel(): "off" | "low" | "high" {
    const id = this.gm.id;
    if (!hasAmbient(id) || this.wbLean || isDungeonMap(id) || id === "tower") return "off";
    return mapFx();
  }
  /** ค่าลดการเคลื่อนไหวตอนสร้างเอฟเฟกต์แมพ (เปลี่ยนกลางแมพ = สร้างใหม่) */
  private ambientRm = false;
  /** เวลาเฟรมที่ข้ามไว้ตอนคนเยอะ (ส่งรวมให้รอบถัดไป ของจะไม่ช้าลง) */
  private ambientSkipDt = 0;
  private ambientTick = 0;
  /** สร้าง/สร้างใหม่ตามระดับปัจจุบัน (ระดับ + ลดการเคลื่อนไหวเดิม = ไม่ทำอะไร) */
  private syncAmbient() {
    const lv = this.ambientLevel();
    const rm = getReduceMotion();
    if ((this.ambient?.level ?? "off") === lv && (lv === "off" || rm === this.ambientRm)) return;
    this.ambient?.destroy(); this.ambient = null;
    if (lv === "off") return;
    this.ambientRm = rm;
    try { this.ambient = createAmbient(this, { mapId: this.gm.id, W: this.gm.W * TILE, H: this.gm.H * TILE, props: this.ambientProps, level: lv, reduceMotion: rm }); }
    catch (e) { console.error("ambient", e); this.ambient = null; }
  }
  /** ป้ายนับถอยหลังบอสเกิดใหม่ (ผู้ใช้ขอ 2026-10-19): กลางโซนเกิดของบอส · ลบเมื่อบอสเกิด/หมดเวลา */
  private bossTimers = new Map<string, { t: Phaser.GameObjects.Text; endAt: number; name: string; last: string }>();
  private setBossTimer(type: string, ms: number) {
    this.clearBossTimer(type);
    const z = this.gm.zones[type], def = MOBS[type];
    if (!z || !def || ms <= 0) return;
    const x = ((z.x0 + z.x1 + 1) / 2) * TILE, y = ((z.y0 + z.y1 + 1) / 2) * TILE;
    const res = Math.min(6, Math.max(2, Math.ceil((this.cameras.main.zoom || 1) * (window.devicePixelRatio || 1))));   // วาดข้อความละเอียดเท่าจอจริง (กล้องซูม 2–3 เท่า ไม่งั้นเบลอ)
    const t = this.add.text(x, y, "", { fontFamily: FONT, fontStyle: "700", fontSize: "15px", color: "#ffe08a", stroke: "#3a0c08", strokeThickness: 4, align: "center", resolution: res }).setOrigin(0.5).setDepth(90004);
    t.texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
    this.bossTimers.set(type, { t, endAt: this.time.now + ms, name: `${def.name}${def.level ? ` Lv.${def.level}` : ""}`, last: "" });
    this.tickBossTimers();
  }
  private clearBossTimer(type: string) { const b = this.bossTimers.get(type); if (b) { b.t.destroy(); this.bossTimers.delete(type); } }
  private tickBossTimers() {
    for (const [type, b] of this.bossTimers) {
      const left = Math.ceil((b.endAt - this.time.now) / 1000);
      if (left <= 0) { this.clearBossTimer(type); continue; }
      const txt = `👑 ${b.name}
เกิดใหม่ใน ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
      if (txt !== b.last) { b.last = txt; b.t.setText(txt); }
    }
  }
  /** สกิลพุ่ง (SKILL_BLINK): จุดลงที่ server ย้ายตัวไปแล้ว รอจบท่าค่อยวางตัวละคร */
  private blinkLand = new Map<string, { x: number; y: number }>();
  /** วางตัวละครที่จุดลงของสกิลพุ่ง · dx = ภาพตัวละครพุ่งไปไกลเท่าไหร่ตอนจบท่า (px) → เริ่มจากตรงนั้นแล้วเลื่อนเข้าช่องจริงนุ่ม ๆ */
  private landBlink(id: string, dx: number) {
    const to = this.blinkLand.get(id); if (!to) return;
    this.blinkLand.delete(id);
    const v = this.views.get(id); if (!v) return;
    const tx = center(to.x), ty = center(to.y);
    v.path = []; v.wp = null;
    if (dx) v.c.x += dx;
    if (Math.hypot(tx - v.c.x, ty - v.c.y) < 2) { v.c.setPosition(tx, ty); return; }
    this.tweens.add({ targets: v.c, x: tx, y: ty, duration: dx ? 120 : 160, ease: "Quad.easeOut" });
  }
  private propImgs: Phaser.GameObjects.Image[] = [];
  /** ของที่มีไฟในภาพ (บ้าน/กระท่อม/ศาลา/แผงร้าน/ยุ้ง/โรงเรือน) */
  /** ผีที่เรียกที่มีป้ายนับถอยหลัง */
  private allyTimers = new Set<View>();
  /** เบ่งพลังก่อนปล่อยคลื่น (KUMAN_WAVE.chargeMs): ลูกพลังทองที่มือโตขึ้น + ประกายวิ่งเข้าหา + วงแสงหดเข้า */
  private kumanCharge(x: number, y: number, ms: number) {
    const g = this.add.graphics().setDepth(y + 5000).setBlendMode(Phaser.BlendModes.ADD);
    const sparks = Array.from({ length: 14 }, (_, i) => ({ a: (i / 14) * Math.PI * 2 + Math.random() * 0.4, r0: 34 + Math.random() * 18, ph: Math.random() }));
    this.tweens.addCounter({ from: 0, to: 1, duration: ms, onUpdate: (tw) => {
      const k = tw.getValue() ?? 0, t = this.time.now / 1000, pulse = 1 + Math.sin(t * 28) * 0.12 * k;
      g.clear();
      g.lineStyle(2, 0xffd84a, 0.6 * (1 - k)).strokeCircle(x, y, 40 * (1 - k) + 6);   // วงแสงหดเข้า
      for (const s2 of sparks) { const q = (k * 1.6 + s2.ph) % 1, r = s2.r0 * (1 - q); g.fillStyle(0xfff1b0, 0.9 * q).fillCircle(x + Math.cos(s2.a) * r, y + Math.sin(s2.a) * r * 0.7, 1.6); }
      g.fillStyle(0xffb020, 0.35).fillCircle(x, y, (6 + 16 * k) * pulse).fillStyle(0xffd84a, 0.8).fillCircle(x, y, (4 + 9 * k) * pulse).fillStyle(0xffffff, 1).fillCircle(x, y, (2 + 4 * k) * pulse);
    }, onComplete: () => g.destroy() });
  }
  /** ลำแสงคลื่นพลังของกุมารร่างล่ำ (ผู้ใช้สั่ง 2026-10-29 "ลำแสงใหญ่กว่านี้"): กว้าง ~48 px · แกนขาว ชั้นทอง/ส้มบวกสี สั่นไหว · ค้าง KUMAN_WAVE.beamMs แล้วหด · ระเบิดที่ปลาย + จอสั่นเบา ๆ */
  private kumanBeam(x0: number, y0: number, x1: number, y1: number) {
    const g = this.add.graphics().setDepth(Math.max(y0, y1) + 5000);   // ผสมปกติ (ADD บนพื้นทรายสีอ่อนจางจนมองไม่เห็น)
    const ang = Math.atan2(y1 - y0, x1 - x0), nx = -Math.sin(ang), ny = Math.cos(ang);
    const ex = x1 + Math.cos(ang) * 24, ey = y1 + Math.sin(ang) * 24;   // ปลายเลยเป้าเล็กน้อย
    const draw = (k: number) => {
      const t = this.time.now / 1000, wob = 1 + Math.sin(t * 40) * 0.08;
      g.clear();
      for (const [w, c, a] of [[48, 0xff8a00, 0.22], [34, 0xffb020, 0.4], [22, 0xffd84a, 0.75], [10, 0xfff6d0, 1]] as const) {   // แถบสี่เหลี่ยมหมุนตามทิศ (lineStyle หนา ๆ ไม่ขึ้นจอในบางเครื่อง)
        const h = (w * k * wob) / 2;
        g.fillStyle(c, a).fillPoints([{ x: x0 + nx * h, y: y0 + ny * h }, { x: ex + nx * h, y: ey + ny * h }, { x: ex - nx * h, y: ey - ny * h }, { x: x0 - nx * h, y: y0 - ny * h }], true);
      }
      for (let i = 0; i < 6; i++) { const u = ((t * 2.2 + i / 6) % 1), px = x0 + (ex - x0) * u, py = y0 + (ey - y0) * u, o = Math.sin(t * 30 + i) * 10 * k; g.fillStyle(0xffffff, 0.8 * k).fillCircle(px + nx * o, py + ny * o, 2.5 * k); }
      g.fillStyle(0xffb020, 0.4 * k).fillCircle(x0, y0, 22 * k).fillStyle(0xfff1b0, 0.9 * k).fillCircle(x0, y0, 12 * k);   // ต้นลำแสงที่มือ
      g.fillStyle(0xff8a00, 0.35 * k).fillCircle(ex, ey, 34 * k * wob).fillStyle(0xffd84a, 0.8 * k).fillCircle(ex, ey, 20 * k * wob).fillStyle(0xffffff, k).fillCircle(ex, ey, 9 * k);   // ปลายระเบิด
    };
    const hold = KUMAN_WAVE.beamMs * 0.7;
    this.cameras.main.shake(180, 0.004);
    this.tweens.addCounter({ from: 0, to: 1, duration: KUMAN_WAVE.beamMs, onUpdate: (tw) => { const q = (tw.getValue() ?? 0) * KUMAN_WAVE.beamMs; draw(q < 80 ? q / 80 : q < hold ? 1 : Math.max(0, 1 - (q - hold) / (KUMAN_WAVE.beamMs - hold))); }, onComplete: () => g.destroy() });
  }
  /** กุมารทองร่างล่ำ: เจ้าของมีบัฟพลังกุมารทอง (shaman_v3_b1) → กุมารของเจ้าของใช้แผ่น summon-kuman-buff (ภาพเท่านั้น) */
  private kumanBuffed = new Set<string>();
  /** ปีศาจหงายหลังที่กำลังหายตัว: id → รอบ (move ใหม่มาก่อนโผล่ = ยกเลิกการโผล่ที่ช่องเดิม) */
  private mobBlinkTok = new Map<string, number>();
  /** จุด (x,y) อยู่ใกล้ตัวเรา (พิกเซลโลก) ไหม · ใช้ตัดเอฟเฟกต์เต็มจอของบอสที่อยู่ไกล */
  private nearMe(x: number, y: number, px: number): boolean { const me = this.me ? this.views.get(this.me) : undefined; return !me || Math.hypot(me.c.x - x, me.c.y - y) <= px; }
  private setAllySheet(v: View, sheetName: string, tries = 0) {
    if (v.sheet === sheetName || this.views.get(v.id) !== v) return;
    const sheet = this.sheets.get(sheetName);
    if (!sheet) { this.ensureSheet(sheetName); if (tries < 40) this.time.delayedCall(250, () => this.setAllySheet(v, sheetName, tries + 1)); return; }
    v.sheet = sheetName; v.pose = "";
    v.topY = 8 - sheet.anchor.y;
    this.updatePose(v);
    this.drawHp(v);
  }
  private applyKumanForm(owner: string) {
    const on = this.kumanBuffed.has(owner);
    for (const v of this.views.values()) if (v.ally === owner && v.mobType === "summon_kuman") this.setAllySheet(v, on ? "summon-kuman-buff" : "summon-kuman");
  }
  private tickAllyTimers() {
    for (const v of this.allyTimers) {
      if (!v.tEl || v.endAt === undefined || this.views.get(v.id) !== v) { this.allyTimers.delete(v); continue; }
      const sec = Math.max(0, Math.ceil((v.endAt - performance.now()) / 1000));
      if (sec !== v.tSec) { v.tSec = sec; v.tEl.textContent = `${sec} วิ`; }
    }
  }
  update(time: number, dt: number) {
    {   // เฟรมแรกหลังเฟรมค้างนาน (แท็บแช่แข็ง/เบราว์เซอร์ในแอปที่ไม่ยิง visibilitychange): ซิงก์ตำแหน่งเหมือนกลับมาเห็นหน้า
      const now = performance.now();
      if (frameStalled(now, this.lastFrameAt, VISFIX)) this.onVisible();
      this.lastFrameAt = now;
    }
    if (this.bossTimers.size) this.tickBossTimers();
    if (time >= this.aoiNext) this.sendView(time);
    if (this.allyTimers.size) this.tickAllyTimers();
    this.customVarSweep(time);   // แผ่นสีผม/ตาอิสระที่ไม่มีใครใช้: ล้างทุก 10 วิ
    if (this.dayNight) { const mv = this.me ? this.views.get(this.me) : undefined; this.dayNight.update(mv ? mv.c.x : null, mv ? mv.c.y : null); }
    dt = clampFrameDt(dt, VISFIX);   // เฟรมแรกหลังกลับจากหน้าซ่อน/GC ค้าง: ทุกอย่างที่ขยับตามเวลาเดินไม่เกิน 100 ms ต่อเฟรม
    const t0 = performance.now();
    this.dbg?.begin();
    this.stepZoom(dt);
    this.dbg?.mark("ซูม");
    try { this.updateFrame(time, dt); } catch (e) {   // ข้อผิดพลาดในเฟรมเดียวห้ามหยุดลูปทั้งเกม (ภาพค้างแต่เสียง/EXP จาก server ยังเข้า) — แจ้งใน console ไม่ถี่เกิน 1 ครั้ง/วินาที
      if (time - this.lastUpdErrAt > 1000) { this.lastUpdErrAt = time; console.error("updateFrame", e); }
    }
    this.applyCrowdCap(time);
    this.footsteps();
    for (const gi of this.groundViews.values()) { const hl = gi.getData("halo") as Phaser.GameObjects.Image | undefined; if (hl) hl.setPosition(gi.x, gi.y); }   // แสงคุณภาพตามตัวไอเท็มที่ลอยขึ้นลง
    const ms = performance.now() - t0;
    this.updMs += (ms - this.updMs) * 0.1;
    if (this.dbg) {
      const meV = this.me ? this.views.get(this.me) : undefined;
      this.dbg.frame(Math.min(dt, DT_CLAMP_MS), ms, meV ? { x: meV.c.x, y: meV.c.y, moving: meV.path.length > 0, moveMs: meV.moveMs } : null, this.cameras.main.zoom, this.views.size);
    }
  }

  /** เสียงเดินตามพื้น: ตัวเราเองเดินครบระยะ → เล่นเสียงชนิดพื้นใต้เท้า (ไม่มีระบบเสียง = ข้าม · แดช/ตาย/นิ่ง = ไม่นับ) */
  private stepTracker = new FootstepTracker();
  private footsteps() {
    const v = this.me ? this.views.get(this.me) : undefined;
    const moving = !!v && !v.dead && !v.dash && v.path.length > 0;
    if (!v || !this.stepTracker.update(v.c.x, v.c.y, moving)) return;
    const tx = Math.floor(v.c.x / TILE), ty = Math.floor(v.c.y / TILE);
    const ev = footstepEvent(this.gm.terrainAt(tx, ty), this.gm.isBridgeAt(tx, ty));
    if (ev) (window as unknown as { __sound?: { play(n: string): void } }).__sound?.play(ev);
  }

  /** ลำดับความลึก / ยกตามสะพาน / ชื่อ+ป้ายตามตัว */
  /** ขึ้นขี่ (skin = ชุดอาน · "rooster" = ไก่ชนยักษ์) / ลง (null) · ภาพสัตว์ขี่+ผู้ขี่อยู่ใน v.inner แทนตัวละคร (เรียง y ตามเดิม) */
  setMount(v: View, skin: string | null) {
    if (!skin) {
      if (!v.mount) return;
      v.mount.destroy(); v.mount = null;
      for (const o of v.mountHid ?? []) if ((o as Phaser.GameObjects.Sprite).active) (o as Phaser.GameObjects.Sprite).setVisible(true);
      v.mountHid = undefined;
      if (v.mountTop !== undefined) { v.topY = v.mountTop; v.mountTop = undefined; }
      if (v.mountBody) { v.body.setPosition(v.mountBody.x, v.mountBody.y).setAlpha(v.mountBody.alpha); v.mountBody = undefined; }
      this.unraiseMount(v);
      this.updatePose(v);
      return;
    }
    const rider = riderKeyOf(v.clsBase ?? null, v.look);
    if (v.mount && !!rider !== v.mount.hasRider) this.setMount(v, null);   // สลับระหว่างมี/ไม่มีชีตท่านั่ง (เปลี่ยนอาชีพตอนขี่) = ลงแล้วขึ้นใหม่
    if (v.mount && v.mount.kind !== mountKindOf(skin)) this.setMount(v, null);   // สลับตัวขี่ระหว่างขี่ (ควาย ↔ ไก่ชนยักษ์) = สร้างภาพใหม่ทันที
    if (v.mount) { v.mount.setSkin(skin); v.mount.setRider(rider); return; }
    v.mount = new MountRig(this, v.inner, skin, rider, v.look);
    v.mountHid = new Set();
  }
  /** ทุกเฟรมตอนขี่: ท่าควาย (ยืน/เดิน) ตามทิศ · ซ่อนตัวละครและชิ้นส่วนอื่นใน inner (โหลดภาพควายเสร็จก่อนถึงซ่อน) · ป้ายชื่อ/หลอดเลือดยกขึ้นเหนือผู้ขี่ */
  private stepMount(v: View, dt: number) {
    const rig = v.mount!;
    rig.update(dt, v.dir, v.path.length > 0 || !!v.wp);
    if (!rig.ready) return;
    if (!rig.hasRider) {   // ไม่มีชีตท่านั่ง (หมอผีหญิง ฤๅษีชาย สองดาบชาย): ตัวละครจริงทั้งชุดยืนบนหลังควาย ควายอยู่หลังตัวละคร
      const raise = Math.max(0, Math.round(8 - (rig.seat.y + 6)));
      if (v.mountRaise !== raise) {
        v.mountShadow ??= new Map();
        for (const o of v.inner.list) if (o.name === "shadow" && !v.mountShadow.has(o)) v.mountShadow.set(o, (o as Phaser.GameObjects.Image).y);
        for (const [o, y] of v.mountShadow) (o as Phaser.GameObjects.Image).y = y + raise;
        v.mountRaise = raise; v.inner.y = -v.lift - raise; rig.root.y = raise;
      }
      const bi = v.inner.getIndex(v.body), ri = v.inner.getIndex(rig.root);
      if (bi >= 0 && ri > bi) { v.inner.remove(rig.root); v.inner.addAt(rig.root, v.inner.getIndex(v.body)); }
      rig.front.y = rig.root.y;   // หัวไก่: อยู่ท้าย inner (หน้าตัวละครที่ยืนบนหลัง) ตั้งแต่สร้าง
      if (v.mountTop === undefined) v.mountTop = v.topY;
      v.topY = v.mountTop - raise;
      return;
    }
    // ปีก/ออร่า (คอสตูม) แสดงต่อ (ผู้ใช้สั่ง 2026-11-01) · ชิ้นอื่นของตัวละครยืน (เสื้อ/กางเกง/อาวุธ/ท่าแดช) ซ่อน
    const keep = new Set<unknown>([rig.root, rig.front]);
    for (const deco of [v.wings, v.aura]) if (deco) for (const o of Object.values(deco)) if (o instanceof Phaser.GameObjects.GameObject) keep.add(o);
    for (const o of v.inner.list) {
      if (keep.has(o) || o === v.body || o.name === "shadow") continue;
      const s = o as Phaser.GameObjects.Sprite;
      if (s.visible) { s.setVisible(false); v.mountHid!.add(o); }
    }
    // ตัวละครจริงโปร่งใสแต่อยู่ตรงจุดนั่ง: ปีก/ออร่ายึดตำแหน่งจาก body · ภาพควาย+ผู้ขี่อยู่ถัดจาก body (ปีกหลัง/หน้าเรียงถูก)
    if (!v.mountBody) v.mountBody = { x: v.body.x, y: v.body.y, alpha: v.body.alpha };
    v.body.setAlpha(0).setPosition(rig.seat.x, rig.seat.y + MOUNT_BODY_FROM_HIP);
    const bi = v.inner.getIndex(v.body);
    if (bi >= 0 && v.inner.getIndex(rig.root) !== bi + 1) { v.inner.remove(rig.root); v.inner.addAt(rig.root, v.inner.getIndex(v.body) + 1); }
    if (bi >= 0 && v.inner.getIndex(rig.front) !== v.inner.getIndex(rig.root) + 1) { v.inner.remove(rig.front); v.inner.addAt(rig.front, v.inner.getIndex(rig.root) + 1); }   // หัวไก่ทับผู้ขี่
    if (v.mountTop === undefined) v.mountTop = v.topY;
    v.topY = rig.topY;
  }

  /** คืนตัวละครที่ยกขึ้นยืนบนหลังควาย (ไม่มีชีตท่านั่ง) */
  private unraiseMount(v: View) {
    if (v.mountRaise === undefined) return;
    for (const [o, y] of v.mountShadow ?? []) if ((o as Phaser.GameObjects.Image).active) (o as Phaser.GameObjects.Image).y = y;
    v.mountShadow = undefined; v.mountRaise = undefined; v.inner.y = -v.lift;
  }

  private placeView(v: View) {
    v.c.setDepth(v.c.y);
    const lift = this.gm.bridgeLift(v.c.x, v.c.y);
    if (lift !== v.lift) { v.lift = lift; v.inner.y = -lift - (v.mountRaise ?? 0); }
    v.oc.setPosition(v.c.x, v.c.y - v.lift);
    if (v.lbl && !v.lbl.dead) { v.lbl.x = v.c.x; v.lbl.y = v.c.y - v.lift; v.lbl.alpha = v.oc.alpha; }
  }

  // ---------- แดช ----------

  /** เราแดชแล้ว (server ยืนยัน) — main.ts ใช้เริ่มวงคูลดาวน์ปุ่ม */
  onDashCast: (() => void) | null = null;
  private dashFx = new Set<DashVfx>();   // เอฟเฟกต์แดชที่ยังไม่จางหมด

  /** ตัวเราเองกำลังแดช (ห้ามเดิน/โจมตี) */
  myDashing(): boolean { return !!(this.me && this.views.get(this.me)?.dash); }

  /** ขอแดชไปทิศที่หันอยู่ (server ตรวจคูลดาวน์/คิดปลายทางเอง) */
  dashButton() {
    const v = this.me ? this.views.get(this.me) : undefined;
    if (!v || v.dead || v.dash || !v.sprite) return;
    this.onUserControl?.();
    const [dx, dy] = DIR_VEC[v.dir] ?? [0, 1];
    this.net.send({ t: "dash", dx, dy });
  }

  /** ชีตแดชย้อมสีผม/ตาตามตัวละคร (ภาพต้นฉบับผมดำ) สร้างครั้งเดียวต่อสี · ไม่ต้องย้อม = ชีตเดิม */
  private dashSheetFor(look: Look | null): string {
    if (!look) return "dash_sheet";
    const key = `dash_sheet_${look.hair}_${look.eyes}`;
    if (this.textures.exists(key)) return key;
    const src = this.textures.get("dash_sheet").getSourceImage() as HTMLImageElement;
    const out = document.createElement("canvas");
    out.width = src.width; out.height = src.height;
    const og = out.getContext("2d")!;
    for (let r = 0; r < src.height / DASH_CELL; r++)
      for (let c = 0; c < DASH_COLS; c++) {
        // canvas ใหม่ทุกเฟรม: recolorSprite แคชพิกเซล/มาสก์โดยใช้ตัว canvas เป็นคีย์ ใช้ซ้ำใบเดียว = ทุกเฟรมได้พิกเซลของเฟรมแรก
        const cell = document.createElement("canvas");
        cell.width = DASH_CELL; cell.height = DASH_CELL;
        const cg = cell.getContext("2d", { willReadFrequently: true })!;
        cg.drawImage(src, c * DASH_CELL, r * DASH_CELL, DASH_CELL, DASH_CELL, 0, 0, DASH_CELL, DASH_CELL);
        og.drawImage(recolorSprite(cell, look), c * DASH_CELL, r * DASH_CELL);   // ย้อมทีละเฟรม (หาผม/ตาจากตัวในเฟรมนั้น)
      }
    const tex = this.textures.addCanvas(key, out)!;
    for (let r = 0; r < src.height / DASH_CELL; r++) for (let c = 0; c < DASH_COLS; c++) tex.add(r * DASH_COLS + c, 0, c * DASH_CELL, r * DASH_CELL, DASH_CELL, DASH_CELL);
    return key;
  }

  private startDash(m: Extract<ServerMsg, { t: "dash" }>) {
    const v = this.views.get(m.id);
    if (!v || v.dash || v.dead || !v.sprite) return;
    const dx = Math.sign(m.to.x - m.from.x), dy = Math.sign(m.to.y - m.from.y);
    // ไม่ขยับ (ติดกำแพง) ใช้ทิศที่หันอยู่
    const [vx, vy] = dx || dy ? [dx, dy] : (DIR_VEC[v.dir] ?? [0, 1]);
    const row = dashRowOf(vx, vy);
    v.path = []; v.wp = null;
    v.acting = false;
    v.breathing = false;
    this.clearRed(v);
    const cd = v.cls && this.classHost ? this.classHost.dashOf(v.cls, vx, vy) : null;   // สไปรต์รายอาชีพ: ท่า dash ของอาชีพ (ระยะ/คูลดาวน์/จังหวะพุ่งใช้กติกาแดชเดิมทั้งหมด)
    v.cls?.dashBegin();
    const img = cd
      ? this.add.image(0, v.body.y, cd.texture, cd.row * cd.cols).setOrigin(0.5, cd.originY).setFlipX(cd.flip)
      : this.add.image(0, v.body.y - DASH_FEET, this.dashSheetFor(v.look), DASH_ROWS.indexOf(row) * DASH_COLS).setOrigin(0.5);
    v.inner.add(img);
    for (const o of [v.body, v.pants, v.outfit, v.skin, v.weapon, v.wover]) o?.setVisible(false);
    const vfx = cd ? new DashVfx(this, cd.texture, m.element ? DASH_COLOR[m.element] : DASH_COLOR_NONE, { cell: cd.cell, cols: cd.cols, feet: cd.feet, flip: cd.flip })
      : new DashVfx(this, "dash_sheet", m.element ? DASH_COLOR[m.element] : DASH_COLOR_NONE);
    v.dash = { row, t: 0, started: false, stopped: false, from: { x: v.c.x, y: v.c.y }, to: { x: center(m.to.x), y: center(m.to.y) }, vx, vy, img, vfx, cls: cd ? { row: cd.row, frames: cd.frames, cols: cd.cols, flip: cd.flip } : undefined };
    this.dashFx.add(vfx);
    if (m.id === this.me) this.onDashCast?.();
  }

  /** ท่าแดช: เคลื่อนที่เฉพาะเฟรม move[0]..move[1] · vfx.start ตอนเข้าเฟรมแรกที่พุ่ง, track ทุกเฟรม, stop ตอนพ้นเฟรมสุดท้ายที่พุ่ง */
  private stepDash(v: View, dt: number) {
    const d = v.dash!, a = DASH_ANIM[d.row], [m0, m1] = a.move;
    d.t += dt;
    let acc = 0, f = 0;
    while (f < a.dur.length && d.t >= acc + a.dur[f]) { acc += a.dur[f]; f++; }
    const fin = f >= a.dur.length;
    f = Math.min(f, a.dur.length - 1);
    // กึ่งกลางเซลล์ 64×64 ของตัวละคร (เท้าอยู่ต่ำกว่ากึ่งกลาง DASH_FEET)
    const cellY = () => v.c.y + v.body.y - DASH_FEET - v.lift;
    if (!d.started && f >= m0) { d.started = true; d.vfx.start(v.c.x, cellY(), d.vx, d.vy); }
    // ตำแหน่ง: เลื่อนเชิงเส้นตลอดช่วงเฟรมพุ่ง
    const k = Phaser.Math.Clamp((d.t - dashLeadMs(d.row)) / dashMoveMs(d.row), 0, 1);
    v.c.setPosition(d.from.x + (d.to.x - d.from.x) * k, d.from.y + (d.to.y - d.from.y) * k);
    if (!d.stopped && d.started && (f > m1 || fin)) { d.stopped = true; d.vfx.stop(v.c.x, cellY()); }
    // สไปรต์รายอาชีพ: เฟรมของท่า dash ตามสัดส่วนเวลาของท่าแดชเดิม (จำนวนเฟรมไม่ต้องเท่ากัน) · ปกติ = ชีตแดชเดิม
    const frame = d.cls ? d.cls.row * d.cls.cols + Math.min(d.cls.frames - 1, Math.floor((f * d.cls.frames) / a.dur.length)) : DASH_ROWS.indexOf(d.row) * DASH_COLS + f;
    d.img.setFrame(frame);
    d.vfx.track(v.c.x, cellY(), frame);
    d.vfx.update(dt, v.c.y);
    if (fin || d.t >= dashTotalMs(d.row)) this.endDash(v);
  }

  /** จบท่า: ตัวเดิมกลับมา ยืนที่ปลายทาง หันตามทิศพุ่ง (เงา/ฝุ่นที่เหลือจางหายเอง ใน updateDashFx) */
  private endDash(v: View) {
    const d = v.dash;
    if (!d) return;
    v.dash = null;
    v.cls?.dashEnd();
    v.c.setPosition(d.to.x, d.to.y);
    d.img.destroy();
    v.body.setVisible(true);
    v.pants?.setVisible(true);
    v.outfit?.setVisible(true);
    v.dir = dirOf(d.vx, d.vy);
    v.pose = "";
    v.path = []; v.wp = null;
    this.updatePose(v);
  }

  /** เงา/ฝุ่น/เส้นของท่าแดชที่จบแล้ว ให้จางจนหมด (ตัวละครอาจกลับมาเดินแล้ว) */
  private updateDashFx(dt: number) {
    const live = new Set<DashVfx>();
    for (const v of this.views.values()) if (v.dash) live.add(v.dash.vfx);
    for (const f of this.dashFx) {
      if (live.has(f)) continue;
      f.update(dt);
      if (!f.alive) { f.destroy(); this.dashFx.delete(f); }
    }
  }

  private lastUpdErrAt = -1e9;
  private updateFrame(time: number, dt: number) {
    const dbg = this.dbg;
    const step = Math.min(dt, DT_CLAMP_MS);   // ก: เฟรมค้างนาน (แท็บถูกพัก/GC) ไม่ทำให้ตัวพุ่งเกิน 50 ms ของระยะเดิน
    if (this.joyDir !== null) this.joyStep(time);
    dbg?.mark("จอย");
    this.updateLootButton(time);
    dbg?.mark("ปุ่มเก็บของ/คุย");
    try { this.buffVfx?.update(dt); } catch (e) { console.error("buffVfx.update", e); }   // เอฟเฟกต์พังต้องไม่ทำให้ลูปฉากหยุด
    dbg?.mark("ออร่าบัฟ+เอฟเฟกต์สกิล");
    this.updateGuideArrow(time);
    try { this.pets?.update(dt, (id) => { if (this.wbLean && id !== this.me) return undefined; const v = this.views.get(id); return v ? { x: v.c.x, y: v.c.y, dir: v.dir, moving: v.path.length > 0 || !!v.wp } : undefined; }); } catch (e) { console.error("pets.update", e); }
    this.updateMarkBob(time);
    dbg?.mark("ลูกศร/ป้าย");
    this.fxInst?.update();
    this.statusHook?.update();
    this.updateCastBars();
    dbg?.mark("เอฟเฟกต์");
    this.drawMinimap(time);
    dbg?.mark("มินิแมพ");
    const meV = this.me ? this.views.get(this.me) : undefined;
    if (meV) for (const { l, e } of this.exitLabels) {
      const cx = ((e.x0 + e.x1 + 1) / 2) * TILE, cy = ((e.y0 + e.y1 + 1) / 2) * TILE;
      l.visible = Math.abs(meV.c.x - cx) < TILE * 11 && Math.abs(meV.c.y - cy) < TILE * 11;   // ป้ายชื่อปลายทางเห็นจากไกลขึ้น (เดิม 7 ช่อง)
    }
    for (const p of this.portals) p.update(time);
    dbg?.mark("ป้ายทางออก/พอร์ทัล");
    const wv = this.cameras.main.worldView, CULL = 200;   // ตัวที่อยู่นอกจอ (เผื่อขอบ 200px): ไม่วาดปีก/ออร่า (เดิมวาดทุกตัวทั้งแมพทุกเฟรม · ตรวจ FPS ตก 2026-11-15)
    for (const v of this.views.values()) {
      const hid = this.crowdHidden.has(v.id);
      const cm = CULL + Math.abs(v.topY || 0);   // ตัวสูง (บอส) เผื่อขอบตามความสูง ไม่ให้หัว/ออร่าโผล่หาย
      const onScr = v.id === this.me || (v.c.x > wv.x - cm && v.c.x < wv.right + cm && v.c.y > wv.y - CULL && v.c.y < wv.bottom + cm);   // ซ่อนเพราะคนเยอะ (applyCrowdCap): ไม่ต้องอัปเดตปีก/ออร่า/สกินอาวุธ/ท่า · เดินตาม path ต่อให้ตำแหน่งถูกเมื่อกลับมาแสดง
      const cull = !onScr && v.kind === "mob" && !v.ally;   // มอนนอกจอ (เผื่อขอบ 200px): ซ่อนทั้งตัว+แถบเลือด+ป้ายชื่อ · กลับเข้าจอ = แสดงแล้วจัดท่าในเฟรมนั้น
      if (cull && !v.culled) { if (v.c.visible) { v.culled = true; v.c.setVisible(false); v.oc.setVisible(false); if (v.lbl) v.lbl.visible = false; } }   // ซ่อนอยู่แล้ว (รอภาพ) = ไม่แตะ
      else if (!cull && v.culled) { v.culled = false; v.c.setVisible(true); v.oc.setVisible(true); if (v.lbl && !this.mobBlinkTok.has(v.id)) v.lbl.visible = true; }   // หายตัวอยู่ = ป้ายยังซ่อน
      const deco = onScr && !v.dead && !hid && !(this.wbLean && v.id !== this.me && v.kind === "player");   // มือถือในลานบอสโลก: ไม่วาดปีก/ออร่าของคนอื่น
      v.wings?.update(time, v.dir, v.body, deco && !(this.gsLean && v.id !== this.me));   // ศึกชิงเมือง (lowFx): ปีกอสูรตามชื่อของคนอื่นไม่วาด   // ปีกอยู่ตลอด แม้ตอนใช้สกิล (skillVfx ซ่อน body ชั่วคราว)
      v.aura?.update(time, v.body, deco);
      v.rba?.update(time, v.body, deco && !v.mount);   // ออร่าจุติ (ขี่สัตว์ = ซ่อน)
      if (v.wsk && !hid) { try { v.wsk.update(dt / 1000, v.body, this.wmaskUrlOf(v), !v.dead); } catch (e) { console.error("wskin.update", e); } }   // สกินอาวุธ: ตามเฟรม body (ท่าสกิลที่ซ่อน body วาดผ่าน __wskinCharHook)
      if (v.dash) { this.stepDash(v, step); this.placeView(v); if (v.mount) this.stepMount(v, dt); continue; }   // ขี่อยู่: ควายพุ่งไปกับแดช (ท่าแดชของตัวละครซ่อน)
      // หายใจ: สลับภาพนิ่ง/หายใจเข้าตามจังหวะของแต่ละคน (เสื้อ/จุดมืออาวุธตาม bodyShift)
      if (v.breathing) {
        const key = `${v.sprite}_${v.dir}${Math.floor((time + v.breath0) / BREATH_MS) % 2 ? "_in" : ""}`;
        if (v.body.texture.key !== key) v.body.setTexture(key);
      }
      if (v.path.length || v.wp) {
        // ระยะที่เดินได้ในเฟรมนี้ ถึงช่องแล้วเหลือเท่าไหร่เดินต่อช่องถัดไป (ไม่ทิ้งเศษ ความเร็วสม่ำเสมอทุกช่อง)
        let rest = (TILE / v.moveMs) * step; // ทแยงใช้เวลา ×1.414 ตรงกับ server
        if (this.gsLean && v.path.length && GS_SLOW_CELLS.has(`${v.path[0].x},${v.path[0].y}`)) rest *= 1 - GS_SLOW_PCT / 100;   // ศึกชิงเมือง: ทางลับเดินช้า 30% ตรงกับ server (MapRoom.stepAt)
        if (v.behind && v.behind > 0) { const extra = Math.min(v.behind, rest * (MOVE_TUNE.CATCHUP_MUL - 1)); rest += extra; v.behind -= extra; }   // ตามหลัง server: เดินเร็วขึ้นเล็กน้อยจนทัน (ไม่กระโดด)
        let fx = 0, fy = 0;
        while ((v.path.length || v.wp) && rest > 0) {
          const w = v.wp;   // จุดเล็งชั่วคราว (ไล่เข้าเส้นทางใหม่) ก่อน ถึงแล้วค่อยเข้าช่อง
          const n = w ? null : v.path[0];
          const tx = w ? w.x : center(n!.x), ty = w ? w.y : center(n!.y);
          const dx = tx - v.c.x, dy = ty - v.c.y;
          const dist = Math.hypot(dx, dy);
          fx = dx; fy = dy;
          if (dist <= rest) { v.c.setPosition(tx, ty); if (w) v.wp = null; else v.path.shift(); rest -= dist; }
          else { v.c.x += (dx / dist) * rest; v.c.y += (dy / dist) * rest; rest = 0; }
        }
        this.face(v, fx, fy);
      }
      if (v.pendAct && (!(v.path.length || v.wp) || time >= v.pendAct.until)) { const a = v.pendAct; v.pendAct = null; a.run(); }
      if (hid || v.culled) continue;   // มองไม่เห็น: ข้ามท่า/จัดชิ้นส่วน (แสดงอีกครั้ง = เฟรมถัดไปจัดให้เอง)   // หยุดเดินแล้ว (หรือรอนานเกิน) ค่อยเล่นท่าตีที่ค้างไว้
      const tp = dbg ? performance.now() : 0;
      this.updatePose(v);
      if (dbg) dbg.add("updatePose", performance.now() - tp);
      this.placeView(v);
      if (v.mount) this.stepMount(v, dt);
      if (v.pants) this.placePants(v);
      if (v.outfit) this.placeOutfit(v);
      if (v.weapon) this.placeWeapon(v);
      if (v.red) this.redStep(v);
    }
    if (this.dashFx.size) this.updateDashFx(step);
    dbg?.mark("วนตัวละคร(path+ท่า+ชิ้นส่วน)");
    const t = this.targetId ? this.views.get(this.targetId) : undefined;
    if (t?.gsKind) this.targetRing.setVisible(false);   // สิ่งก่อสร้างศึก: ไม่มีวงเป้าใต้เท้า (siegeWorld แสดงแถบเลือดเหนือภาพแทน)
    else if (t) {
      const pk = t.kind === "player" || (!!t.ally && t.ally !== this.me);   // เป้าเป็นผู้เล่น/ผีของคนอื่น (ช่อง PK) = วงแดงกะพริบ
      if (this.targetRing.texture.key !== (pk ? "ring_pk" : "ring")) this.targetRing.setTexture(pk ? "ring_pk" : "ring");
      this.targetRing.setPosition(t.c.x, t.c.y + 2 - t.lift).setDepth(t.c.y - 1).setVisible(true).setAlpha(pk ? 0.7 + 0.3 * Math.sin(time / 120) : 1);
    }
    this.updatePropFade(dt);
    this.siege?.update();   // ศึกชิงเมือง: ประตูพัง/ป้อมหลังเอฟเฟกต์ + แถบเลือดสิ่งก่อสร้าง
    if (this.ambient && !this.fastForward()) {   // คนเยอะ (crowdLean) = อัปเดตเอฟเฟกต์แมพเว้นเฟรม ส่ง dt รวมให้รอบถัดไป
      if (this.crowdLean.size > 0 && (++this.ambientTick & 1)) this.ambientSkipDt += dt;
      else {
        const adt = Math.min(100, dt + this.ambientSkipDt);
        this.ambientSkipDt = 0;
        try { this.ambient.update(time, adt, this.cameras.main.worldView); } catch (e) { console.error("ambient", e); }
      }
    }
    dbg?.mark("เป้า/ของตั้งจาง");
    const tl = t?.lbl ?? null;   // ป้ายเป้าหมาย: ไม่ถูกเลื่อนกันทับ/ไม่โดนซ่อนชื่อ
    if (tl !== this.pinLbl) { if (this.pinLbl) this.pinLbl.pin = false; if (tl) tl.pin = true; this.pinLbl = tl; }
    this.labels.update(this.cameras.main, this.game.canvas);   // ป้ายชื่อ DOM: ฉายตำแหน่งแล้วเขียน transform ชุดเดียว
    dbg?.mark("ป้ายชื่อ DOM");
  }

  // ---------- ภาพ placeholder ----------

  private makeTextures() {
    // เงานุ่ม: วงรีไล่ความโปร่งใสจากกลาง (0.35) ออกขอบ สร้างครั้งเดียวด้วย canvas ใช้ร่วมทุกที่ (ตัวละคร/มอน/NPC/ของตก/props)
    if (!this.textures.exists("shadow_soft")) {
      const cv = document.createElement("canvas");
      cv.width = 64; cv.height = 20;
      const cx = cv.getContext("2d")!;
      cx.translate(32, 10);
      cx.scale(1, 10 / 32);
      const gr = cx.createRadialGradient(0, 0, 0, 0, 0, 32);
      gr.addColorStop(0, "rgba(0,0,0,0.35)");
      gr.addColorStop(0.6, "rgba(0,0,0,0.22)");
      gr.addColorStop(1, "rgba(0,0,0,0)");
      cx.fillStyle = gr;
      cx.beginPath(); cx.arc(0, 0, 32, 0, Math.PI * 2); cx.fill();
      this.textures.addCanvas("shadow_soft", cv);
    }
    if (!this.textures.exists("shadow_char")) {   // เงาผู้เล่น/NPC: ทึบกว่า shadow_soft
      const cv = document.createElement("canvas");
      cv.width = 64; cv.height = 20;
      const cx = cv.getContext("2d")!;
      cx.translate(32, 10);
      cx.scale(1, 10 / 32);
      const gr = cx.createRadialGradient(0, 0, 0, 0, 0, 32);
      gr.addColorStop(0, "rgba(0,0,0,0.55)");
      gr.addColorStop(0.65, "rgba(0,0,0,0.4)");
      gr.addColorStop(1, "rgba(0,0,0,0)");
      cx.fillStyle = gr;
      cx.beginPath(); cx.arc(0, 0, 32, 0, Math.PI * 2); cx.fill();
      this.textures.addCanvas("shadow_char", cv);
    }
    const g = this.make.graphics({}, false);


    // ภาพแทนมอนที่หาภาพไม่เจอ: วงกลมเทา "?" (ไม่ใช่สไลม์ชมพูเดิม ซึ่งผู้เล่นเข้าใจว่าเป็นมอนจริง) · ขึ้นเมื่อ client ไม่รู้จักรหัสมอน/โหลดภาพล้ม พร้อมรายงานใน console
    g.fillStyle(0x000000, 0.25).fillEllipse(14, 22, 22, 6);
    g.fillStyle(0x8a8f99).fillCircle(14, 13, 11);
    g.lineStyle(2, 0x3c4048).strokeCircle(14, 13, 11);
    g.fillStyle(0x2c2f36).fillRect(12, 17, 3, 3).fillRect(12, 6, 5, 2).fillRect(16, 8, 2, 4).fillRect(13, 12, 4, 2).fillRect(12, 13, 2, 3);
    g.generateTexture("mob_unknown", 28, 24);

    g.clear();
    g.lineStyle(2, 0xffd84a).strokeEllipse(18, 8, 32, 12);
    g.generateTexture("ring", 36, 16);
    g.clear();   // ล็อคเป้าผู้เล่น (PK) / ผีของผู้เล่นอื่น: วงแดงหนา (ผู้ใช้สั่ง 2026-10-29)
    g.lineStyle(3, 0xff2a2a).strokeEllipse(20, 9, 36, 14);
    g.lineStyle(1, 0xffb0a0).strokeEllipse(20, 9, 28, 9);
    g.generateTexture("ring_pk", 40, 18);

    g.clear();
    g.lineStyle(2, 0xffffff).strokeCircle(8, 8, 6);
    g.generateTexture("marker", 16, 16);

    g.clear();   // จุดมาร์กสี่เหลี่ยมของช่องปลายทางที่กดเดิน (ขนาด 1 ช่อง)
    g.fillStyle(0xffffff, 0.18).fillRect(2, 2, 28, 28);
    g.lineStyle(3, 0x2a1a05).strokeRect(2, 2, 28, 28);
    g.lineStyle(2, 0xffe27a).strokeRect(2.5, 2.5, 27, 27);
    g.generateTexture("marker_cell", 32, 32);

    g.destroy();
  }

  private drawMap() {
    this.ambientProps = [];
    // เงาทอดยาว (ambient/castShadow.ts): อบลงพื้นครั้งเดียวตอนเข้าแมพ · เอฟเฟกต์แมพปิด/แมพไม่มีค่าตั้ง = เงาวงรีเดิม
    const cast = this.ambientLevel() !== "off" ? ambCfgOf(this.gm.id)?.castShadow ?? null : null;
    // พื้นทั้งแผ่น (ลายพื้น + ขอบโค้ง + ทรายเปียก + ฟองคลื่น + เส้นขอบหญ้า) วาดครั้งเดียว
    const tiles = TERRAIN_NAMES.map((n) => this.textures.get(`tile_${n}`).getSourceImage() as HTMLImageElement);
    const meta0 = Object.assign({}, ...Object.keys(PROP_SETS).map((set) => this.cache.json.get(`props_${set}`) ?? {})) as Record<string, { width: number; height: number; anchor: { x: number; y: number }; shadowWidth: number }>;
    let ground: HTMLCanvasElement;
    if (this.textures.exists(`baked_${this.gm.id}`)) {
      ground = document.createElement("canvas");
      ground.width = this.gm.W * TILE; ground.height = this.gm.H * TILE;
      ground.getContext("2d")!.drawImage(this.textures.get(`baked_${this.gm.id}`).getSourceImage() as HTMLImageElement, 0, 0, ground.width, ground.height);
    } else ground = renderGround(this.gm, tiles);

    // ป่า: ต้นไม้ด้านในวาดรวมกับพื้น (ประหยัดเครื่อง) ต้นริมป่าเป็น sprite เรียงความลึกตาม y
    const gctx = ground.getContext("2d")!;
    gctx.imageSmoothingEnabled = false;
    for (const t of forestTrees(this.gm)) {
      const m = meta0[t.kind];
      if (!m) continue;
      const ox = m.anchor.x, oy = m.anchor.y + 1;
      if (t.sprite) {
        this.softShadow(t.x, t.y, m.shadowWidth * 0.8, 6).setDepth(-2);
        const fi = this.add.image(t.x, t.y, `prop_${t.kind}`).setOrigin(ox / m.width, oy / m.height).setFlipX(t.flip).setDepth(t.y - 8);
        this.ambientProps.push({ img: fi, kind: t.kind, x: t.x, y: t.y, scale: 1, flip: t.flip });
        continue;
      }
      const img = this.textures.get(`prop_${t.kind}`).getSourceImage() as HTMLImageElement;
      gctx.imageSmoothingEnabled = true;   // เงานุ่ม ต้องใช้การเกลี่ยพิกเซลตอนย่อ/ขยาย
      gctx.drawImage(this.textures.get("shadow_soft").getSourceImage() as HTMLCanvasElement, t.x - m.shadowWidth * 0.4, t.y - 3, m.shadowWidth * 0.8, 6);
      gctx.imageSmoothingEnabled = false;
      gctx.save();
      gctx.translate(t.x, t.y);
      if (t.flip) gctx.scale(-1, 1);
      gctx.drawImage(img, -ox, -oy);
      gctx.restore();
    }
    if (this.textures.exists("map_ground")) this.textures.remove("map_ground"); // วาปมาแมพใหม่: พื้นของแมพเดิมทิ้ง
    this.textures.addCanvas("map_ground", ground);
    // ภาพพื้น bake ใช้เสร็จแล้ว (คัดลอกลงแคนวาสพื้นแล้ว): คืนหน่วยความจำ — เดิมค้างทุกแมพที่เคยเข้า (หลายสิบ MB ต่อแมพ) จนมือถือแครช
    if (this.textures.exists(`baked_${this.gm.id}`)) this.textures.remove(`baked_${this.gm.id}`);
    this.setupMinimap(ground);
    this.add.image(0, 0, "map_ground").setOrigin(0, 0).setDepth(-3);

    // ทางออก: ชื่อแมพปลายทางลอยเหนือทางออก เห็นเมื่อผู้เล่นเข้าใกล้ (ดู update)
    for (const e of this.gm.exits) {
      const l = this.labels.create(e.label, "exit", ((e.x0 + e.x1 + 1) / 2) * TILE, e.y0 * TILE + ((e.y1 - e.y0 + 1) * TILE) / 2);
      l.visible = false;
      this.exitLabels.push({ l, e });
      const theme: PortalTheme = e.to === "nakhon-suwan" ? "town" : /dungeon|tower|arena/.test(e.to) ? "dungeon" : "heaven";   // สีวงตามปลายทาง: ฟ้า = กลับเมือง · ม่วงแดง = ดันเจี้ยน/หอคอย/แมพนัว · ทอง = อื่น ๆ
      this.portals.push(createPortal(this, ((e.x0 + e.x1 + 1) / 2) * TILE, ((e.y0 + e.y1 + 1) / 2) * TILE, (e.x1 - e.x0 + 1) * TILE, !!MAPS[e.to], { w: this.gm.W * TILE, h: this.gm.H * TILE },
        { dest: e.to, theme, tile: TILE, me: () => { const v = this.me ? this.views.get(this.me) : undefined; return v ? { x: v.c.x, y: v.c.y } : null; } }));
    }

    // ของประดับ: จุดยึดกึ่งกลางฐานวางใกล้ขอบล่างของช่อง พร้อมเงาวงรี
    // ชิ้นที่ขวางทางเรียงลำดับตามแกน y กับตัวละคร/มอน ชิ้นเล็กเดินผ่านได้อยู่ระดับพื้น (ใต้ตัวละครเสมอ)
    const meta = Object.assign({}, ...Object.keys(PROP_SETS).map((set) => this.cache.json.get(`props_${set}`) ?? {})) as Record<string, { width: number; height: number; anchor: { x: number; y: number }; shadowWidth: number; fadeBehind?: boolean }>;
    this.prepareScaledProps();
    this.fadeProps = []; this.fadeGrid = new Map(); this.fadeActive = new Set(); this.fadeNear = new Set();
    // ลดภาระวาด: รวมภาพ prop ทุกชิ้นเป็น atlas เดียว (WebGL วาดต่อกันใน draw call เดียวแทนสลับ texture ทีละชิ้น) + อบเงาลงภาพพื้น (เงาไม่ขยับ ไม่ต้องเป็นวัตถุแยก)
    const atlasKey = PROP_ATLAS ? this.buildPropAtlas(meta) : null;
    const shadows: { x: number; y: number; w: number; h: number; a: number }[] = [];
    const casts: { key: string; kind: string; x: number; y: number; scale: number; flip: boolean; ax: number; ay: number; mw: number; mh: number }[] = [];
    for (const p of this.gm.props) {
      if (ARCH_BRIDGES.has(p.kind)) {
        // สะพานโค้ง: ชั้นหลัง (พื้น+ราวไกล) ใต้ตัวละครทุกตัว, ชั้นหน้า (ราวใกล้+เสา) เรียงความลึกตามขอบล่างของภาพ
        for (const [part, depth] of [["back", -1], ["front", p.py - 8]] as const) {
          const mm = meta[`${p.kind}-${part}`];
          if (mm) this.add.image(p.px, p.py, `prop_${p.kind}-${part}`).setOrigin(mm.anchor.x / mm.width, (mm.anchor.y + 1) / mm.height).setDepth(depth);
        }
        continue;
      }
      const m = meta[p.kind];
      if (!m) continue;
      const x = p.px, y = p.py; // จุดยึดกึ่งกลางฐานตาม layout (พิกเซล)
      // ชิ้นใหญ่ (ต้นไม้/สิ่งก่อสร้าง/เรือ) และชิ้นที่ขวางทาง เรียงตามแกน y กับตัวละคร ชิ้นแบนอยู่ใต้ตัวละครเสมอ
      const block = !FLAT_PROPS.has(p.kind) && (isSolidProp(p.kind) || PROP_SET_OF[p.kind] !== "set1");
      const mist = MIST_PROPS.has(p.kind);   // หมอกดอยหมอก: ชั้นบนสุดของโลก (เหนือตัวละคร/ต้นไม้ ใต้ชื่อ-แถบเลือดที่ 90000) ไม่มีเงา
      const depth = mist ? 89000 : block ? y - 8 : -1;
      const sw = m.shadowWidth * p.scale;
      if (!FLAT_PROPS.has(p.kind) && !mist && m.shadowWidth > 0) {
        const tall = !!cast && !castShadowSkip(p.kind, cast) && this.textures.exists(`prop_${p.kind}`);
        if (tall) casts.push({ key: `prop_${p.kind}`, kind: p.kind, x, y, scale: p.scale, flip: p.flip, ax: m.anchor.x, ay: m.anchor.y + 1, mw: m.width, mh: m.height });
        const a = tall ? cast!.contact : 1;   // มีเงาทอด: เงาวงรีที่ฐานเหลือ contact ส่วน (0 = ไม่มี)
        if (a > 0) {
          if (PROP_ATLAS || tall) shadows.push({ x, y, w: sw, h: Math.max(3, Math.round(sw * 0.3)), a });
          else this.softShadow(x, y, sw, Math.max(3, Math.round(sw * 0.3))).setDepth(-2);
        }
      }
      // scale ≠ 1: ใช้ texture ที่ย่อ/ขยายล่วงหน้าแบบเรียบ (setScale ภายใต้ pixelArt = nearest ขอบหยาบ) จุดยึดอยู่ที่เดิม
      let key = `prop_${p.kind}`, ox = m.anchor.x / m.width, oy = (m.anchor.y + 1) / m.height;
      const sharp = this.sharpTex.get(`${p.kind}@${Math.round(p.scale * 20)}`);
      if (sharp) {   // ของคม: texture R เท่า แสดงย่อ 1/R
        const im = this.add.image(x, y, sharp.key).setOrigin((m.anchor.x * sharp.s) / sharp.w, ((m.anchor.y + 1) * sharp.s) / sharp.h).setScale(1 / this.sharpR).setDepth(depth).setFlipX(p.flip);
        if (LIT_PROP.test(p.kind)) this.propImgs.push(im);
        this.ambientProps.push({ img: im, kind: p.kind, x, y, scale: p.scale, flip: p.flip });
        if (FADE_ENABLED && (block || m.fadeBehind) && !mist && !FADE_EXCLUDE.has(p.kind)) this.registerFade(im, m.fadeBehind ? y - 8 : depth, m.fadeBehind);
        continue;
      }
      if (Math.abs(p.scale - 1) > 0.01 && Math.round(p.scale * 20) !== 20) {
        const t = this.scaledPropTexture(key, p.scale);
        key = t.key; ox = (m.anchor.x * t.s) / t.w; oy = ((m.anchor.y + 1) * t.s) / t.h;
      }
      const img = (atlasKey && this.textures.get(atlasKey).has(key) ? this.add.image(x, y, atlasKey, key) : this.add.image(x, y, key))
        .setOrigin(ox, oy).setDepth(depth).setFlipX(p.flip);
      this.ambientProps.push({ img, kind: p.kind, x, y, scale: p.scale, flip: p.flip });
      if (LIT_PROP.test(p.kind)) this.propImgs.push(img);   // เช้า-ค่ำ: หาไฟหน้าต่าง/โคมที่วาดในภาพ — เฉพาะอาคาร (ต้นไม้ดอกส้มจะถูกนับเป็นไฟ)
      if (FADE_ENABLED && (block || m.fadeBehind) && !mist && !FADE_EXCLUDE.has(p.kind)) this.registerFade(img, m.fadeBehind ? y - 8 : depth, m.fadeBehind);
    }
    if (shadows.length || casts.length) {   // อบเงาลงภาพพื้น (วาดก่อน prop เสมอ เหมือนที่เคยอยู่ depth -2)
      const gctx = ground.getContext("2d")!;
      if (casts.length && cast) {   // เงาทอดรูปทรงของ: ใช้ภาพต้นฉบับ (scale 1) ย่อ/ขยายในตัววาดเงา · ไม่อ่านพิกเซล (ไม่มี getImageData)
        gctx.imageSmoothingEnabled = true;
        for (const c of casts) {
          try {
            const fr = this.textures.getFrame(c.key);
            if (!fr || !fr.cutWidth || !fr.cutHeight) continue;
            const kx = fr.cutWidth / c.mw, ky = fr.cutHeight / c.mh;   // ภาพจริงอาจคนละขนาดกับ props.json: เทียบจุดยึดตามสัดส่วน
            drawCastShadow(gctx, fr.source.image as CanvasImageSource, { x: fr.cutX, y: fr.cutY, w: fr.cutWidth, h: fr.cutHeight }, { x: c.ax * kx, y: c.ay * ky }, c.x, c.y, c.scale / kx, c.flip, cast);
          } catch (e) { console.error("castShadow", c.kind, e); }
        }
        gctx.imageSmoothingEnabled = false;   // เงาวงรีวาดแบบเดิม
      }
      if (shadows.length) {
        const sh = this.textures.get("shadow_soft").getSourceImage() as HTMLCanvasElement | HTMLImageElement;
        for (const d of shadows) { gctx.globalAlpha = d.a; gctx.drawImage(sh, d.x - d.w / 2, d.y - d.h / 2, d.w, d.h); }
        gctx.globalAlpha = 1;
      }
      (this.textures.get("map_ground") as Phaser.Textures.CanvasTexture).refresh();
    }
  }

  /** รวมภาพ prop ที่แมพใช้ (ภาพเดิม + ภาพย่อ/ขยาย) เป็น texture เดียว "props_atlas_<แมพ>" เฟรมชื่อ = key เดิม · เกินขนาดที่ GPU รับ = คืน null (ใช้วิธีเดิม) */
  private buildPropAtlas(meta: Record<string, unknown>): string | null {
    const keys = new Set<string>();
    for (const p of this.gm.props) {
      if (ARCH_BRIDGES.has(p.kind) || !meta[p.kind] || this.sharpTex.has(`${p.kind}@${Math.round(p.scale * 20)}`)) continue;
      const base = `prop_${p.kind}`;
      const k = Math.abs(p.scale - 1) > 0.01 && Math.round(p.scale * 20) !== 20 ? `${base}@${Math.round(p.scale * 20)}` : base;
      if (this.textures.exists(k)) keys.add(k);
    }
    const items = [...keys].map((k) => {
      const img = this.textures.get(k).getSourceImage() as HTMLImageElement | HTMLCanvasElement;
      return { k, img, w: img.width, h: img.height, x: 0, y: 0 };
    }).sort((a, b) => b.h - a.h);
    if (!items.length) return null;
    const gl = (this.game.renderer as Phaser.Renderer.WebGL.WebGLRenderer).gl;
    const maxSize = Math.min(4096, gl ? (gl.getParameter(gl.MAX_TEXTURE_SIZE) as number) : 2048);
    const W = Math.min(2048, maxSize), PAD = 2;
    let x = PAD, y = PAD, rowH = 0;   // จัดเรียงเป็นแถว (shelf) เรียงสูงไปต่ำ เว้นขอบโปร่งใส 2 px กันสีรั่วข้างเคียง
    for (const it of items) {
      if (x + it.w + PAD > W) { x = PAD; y += rowH + PAD; rowH = 0; }
      it.x = x; it.y = y; x += it.w + PAD; rowH = Math.max(rowH, it.h);
    }
    const H = y + rowH + PAD;
    if (H > maxSize) return null;
    const cv = document.createElement("canvas");
    cv.width = W; cv.height = H;
    const cx = cv.getContext("2d")!;
    for (const it of items) cx.drawImage(it.img, it.x, it.y);
    const key = `props_atlas_${this.gm.id}`;
    if (this.textures.exists(key)) this.textures.remove(key);
    const tex = this.textures.addCanvas(key, cv)!;
    for (const it of items) tex.add(it.k, 0, it.x, it.y, it.w, it.h);
    return key;
  }

  /** ลงทะเบียน prop ที่โปร่งได้: กรอบภาพหด 10% ทุกด้านเก็บไว้ตรวจ + ใส่กริดช่อง FADE_CELL ครั้งเดียวตอนเข้าแมพ
   *  fadeBehind (props.json): กรอบภาพเต็ม ไม่ดูความสูงขั้นต่ำ จางเร็ว (FADE_BEHIND_SPEED) · ชนได้ตามฐานเดิม (โปร่งแค่ภาพ) */
  private registerFade(img: Phaser.GameObjects.Image, depth: number, behind = false) {
    const b = img.getBounds();
    if (b.height < FADE_MIN_H && !behind) return;
    const ins = behind ? 0 : 0.1;
    const f: FadeProp = { img, depth, l: b.x + b.width * ins, r: b.right - b.width * ins, t: b.y + b.height * ins, b: b.bottom - b.height * ins, target: 1, fast: behind || undefined };
    this.fadeProps.push(f);
    for (let gy = Math.floor(b.y / FADE_CELL); gy <= Math.floor(b.bottom / FADE_CELL); gy++)
      for (let gx = Math.floor(b.x / FADE_CELL); gx <= Math.floor(b.right / FADE_CELL); gx++) {
        const k = (gx + 100) * 1000 + (gy + 100);
        const list = this.fadeGrid.get(k);
        if (list) list.push(f); else this.fadeGrid.set(k, [f]);
      }
  }

  /** ต้นไม้/หลังคาที่บังผู้เล่นโปร่งลง: ตรวจเฉพาะ prop ในช่องรอบผู้เล่น ±1 (fps < 40 ตรวจทุก 4 เฟรม) แล้วปรับ alpha เข้าหาเป้าแบบนุ่มด้วยเวลาเฟรม */
  private updatePropFade(dt: number) {
    if (!this.fadeProps.length) return;
    const me = this.me ? this.views.get(this.me) : undefined;
    if (me && (this.game.loop.actualFps >= 40 || ++this.fadeFrame % 4 === 0)) {
      const depth = me.c.y, fy = me.c.y - me.lift;
      const bx0 = me.c.x - FADE_BODY.w / 2, bx1 = me.c.x + FADE_BODY.w / 2, by0 = fy - FADE_BODY.h, by1 = fy;
      const cx = Math.floor(me.c.x / FADE_CELL), cy = Math.floor(fy / FADE_CELL);
      const near = this.fadeNear;
      near.clear();
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const list = this.fadeGrid.get((cx + dx + 100) * 1000 + (cy + dy + 100));
          if (!list) continue;
          for (const f of list) {
            if (near.has(f)) continue;
            near.add(f);
            // prop อยู่ด้านหน้าผู้เล่น (depth มากกว่า) และกรอบตัวทับกรอบภาพที่หด 10%
            f.target = f.depth > depth && bx0 < f.r && bx1 > f.l && by0 < f.b && by1 > f.t ? FADE_ALPHA : 1;
            if (f.img.alpha !== f.target) this.fadeActive.add(f);
          }
        }
      for (const f of this.fadeActive) if (!near.has(f)) f.target = 1;   // ออกนอกรัศมีตรวจ → ค่อย ๆ กลับทึบ
    }
    const k = Math.min(1, (FADE_SPEED * dt) / 1000), kFast = Math.min(1, (FADE_BEHIND_SPEED * dt) / 1000);
    for (const f of this.fadeActive) {
      const a = f.img.alpha + (f.target - f.img.alpha) * (f.fast ? kFast : k);
      if (Math.abs(f.target - a) < 0.01) { f.img.setAlpha(f.target); if (f.target === 1) this.fadeActive.delete(f); }
      else f.img.setAlpha(a);
    }
  }

  /** ชนิดของ prop ที่ scale ≠ 1 และยังไม่มี texture ย่อ/ขยาย: kind → ชุด step (round(scale*20)) */
  private pendingScaledProps(): Map<string, Set<number>> {
    const out = new Map<string, Set<number>>();
    for (const p of this.gm.props) {
      const step = Math.round(p.scale * 20);
      if (Math.abs(p.scale - 1) <= 0.01 || step === 20 || ARCH_BRIDGES.has(p.kind) || !PROP_SET_OF[p.kind]) continue;
      if (this.textures.exists(`prop_${p.kind}@${step}`)) continue;
      let set = out.get(p.kind);
      if (!set) out.set(p.kind, (set = new Set()));
      set.add(step);
    }
    return out;
  }

  /** สร้าง texture ย่อ/ขยายครบทุกขนาดของแต่ละชนิดก่อนวาด แล้วลบภาพความละเอียดสูงชั่วคราว (<key>@hi) คืนหน่วยความจำ */
  private prepareScaledProps() {
    // ของคม (SHARP_PROP_MAPS): texture ละเอียด R เท่าของขนาดในโลกจากต้นฉบับ hires แล้วแสดงย่อ 1/R (ไม่ขยายภาพเล็กด้วยกล้อง)
    this.sharpTex.clear();
    const sk = this.sharpKinds();
    if (sk.size) {
      const R = (this.sharpR = Math.min(3, Math.max(2, Math.ceil(2 * (window.devicePixelRatio || 1)))));
      for (const p of this.gm.props) {
        if (!sk.has(p.kind) || !this.textures.exists(`prop_${p.kind}@hi`)) continue;
        const step = Math.round(p.scale * 20), id = `${p.kind}@${step}`;
        if (!this.sharpTex.has(id)) this.sharpTex.set(id, this.hiPropTexture(`prop_${p.kind}`, step / 20, R));
      }
    }
    for (const kind of sk) if (this.textures.exists(`prop_${kind}@hi`) && !this.pendingScaledProps().has(kind)) this.textures.remove(`prop_${kind}@hi`);
    for (const [kind, steps] of this.pendingScaledProps()) {
      for (const st of steps) this.scaledPropTexture(`prop_${kind}`, st / 20);
      if (this.textures.exists(`prop_${kind}@hi`)) this.textures.remove(`prop_${kind}@hi`);
    }
  }

  /** แมพที่ใช้ของคม (ต้นฉบับ hires ย่อตามความละเอียดจอ) · ผู้ใช้ขอทุ่งนา 2026-10-19 · เพิ่มแมพได้ (โหลดภาพเพิ่ม) */
  private static readonly SHARP_PROP_MAPS = new Set<string>(["nakhon-suwan"]);   // ทุ่งนาปิด: ผู้ใช้ไม่ชอบแบบคม (2026-10-19) · นครสุวรรณเปิด: ผู้ใช้ขอให้ object ชัดขึ้น (2026-10-20) · ?sharp=0 = แบบเดิม
  private sharpTex = new Map<string, { key: string; w: number; h: number; s: number }>();
  private sharpR = 2;
  private sharpKinds(): Set<string> {
    if (!GameScene.SHARP_PROP_MAPS.has(this.gm.id) || /[?&]sharp=0(&|$)/.test(location.search)) return new Set();
    // มือถือ (จอสัมผัส): ปิดของคม — โหลดต้นฉบับ hires ~5MB + ย่อทีละชิ้นบน main thread ทำเข้าแมพนครสุวรรณค้างนาน/FPS 0 (ผู้ใช้แจ้ง 2026-10-21) · ?sharp=1 = บังคับเปิด
    try { if (matchMedia("(pointer: coarse)").matches && !/[?&]sharp=1(&|$)/.test(location.search)) return new Set(); } catch { /* ไม่มี matchMedia */ }   // ?sharp=0 = แบบเดิม (เทียบภาพ)
    return new Set(this.gm.props.filter((p) => !ARCH_BRIDGES.has(p.kind) && PROP_SET_OF[p.kind] && PROP_HIRES.has(hiresFileOf(p.kind))).map((p) => p.kind));
  }
  /** texture คม: ขนาด = ภาพในเกม × scale × R จากต้นฉบับ hires (ย่อทีละขั้นไม่เกินครึ่ง) · กรองแบบ linear */
  private hiPropTexture(key: string, scale: number, R: number): { key: string; w: number; h: number; s: number } {
    const step = Math.round(scale * 20), s = step / 20, k = `${key}@s${step}r${R}`;
    const base = this.textures.get(key).getSourceImage() as HTMLImageElement;
    const w = Math.max(1, Math.round(base.width * s * R)), h = Math.max(1, Math.round(base.height * s * R));
    if (!this.textures.exists(k)) {
      const draw = (from: CanvasImageSource, tw: number, th: number) => { const cv = document.createElement("canvas"); cv.width = tw; cv.height = th; const cx = cv.getContext("2d")!; cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = "high"; cx.drawImage(from, 0, 0, tw, th); return cv; };
      const hi = this.textures.get(`${key}@hi`).getSourceImage() as HTMLImageElement;
      let cur: CanvasImageSource = hi, cw = hi.width, ch = hi.height;
      while (cw / w > 2 && ch / h > 2) { cw = Math.round(cw / 2); ch = Math.round(ch / 2); cur = draw(cur, cw, ch); }
      this.textures.addCanvas(k, draw(cur, w, h))?.setFilter(Phaser.Textures.FilterMode.LINEAR);
    }
    return { key: k, w, h, s: s * R };
  }

  /** texture ของ prop ที่ย่อ/ขยายแล้ว key = <key เดิม>@<round(scale*20)> (ปัด scale เป็นทวีคูณ 0.05 ใช้ซ้ำ ไม่สร้างซ้ำ)
   *  วาดลง canvas ด้วย smoothing คุณภาพสูง ย่อมากกว่า 2 เท่าให้ย่อทีละขั้นไม่เกินครึ่ง แล้ววาดบนจอ 1:1 */
  private scaledPropTexture(key: string, scale: number): { key: string; w: number; h: number; s: number } {
    const step = Math.round(scale * 20), s = step / 20, k = `${key}@${step}`;
    const src = this.textures.get(key).getSourceImage() as HTMLImageElement;
    const w = Math.max(1, Math.round(src.width * s)), h = Math.max(1, Math.round(src.height * s));
    if (!this.textures.exists(k)) {
      const draw = (from: CanvasImageSource, tw: number, th: number) => {
        const cv = document.createElement("canvas");
        cv.width = tw; cv.height = th;
        const cx = cv.getContext("2d")!;
        cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = "high";
        cx.drawImage(from, 0, 0, tw, th);
        return cv;
      };
      // มีภาพความละเอียดสูง (<key>@hi) ใช้เป็นแหล่งแทนภาพเล็ก: ย่อมากกว่า 2.5 เท่าให้ย่อทีละขั้นไม่เกินครึ่ง ขนาดเป้าหมายเดิม
      const hi = this.textures.exists(`${key}@hi`) ? (this.textures.get(`${key}@hi`).getSourceImage() as HTMLImageElement) : null;
      let cur: CanvasImageSource = hi ?? src, cw = (hi ?? src).width, ch = (hi ?? src).height;
      if (hi) {
        while (cw / w > 2.5 && ch / h > 2.5) { cw = Math.round(cw / 2); ch = Math.round(ch / 2); cur = draw(cur, cw, ch); }
      } else {
        while (Math.round(cw / 2) >= w && Math.round(ch / 2) >= h && cw > 1 && ch > 1) {
          cw = Math.round(cw / 2); ch = Math.round(ch / 2);
          cur = draw(cur, cw, ch);
        }
      }
      this.textures.addCanvas(k, draw(cur, w, h));
    }
    return { key: k, w, h, s };
  }
}
