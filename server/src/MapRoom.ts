import { hasDupTopKey } from "./msgGuard";
import { AmbientCrowd } from "./ambientCrowd";   // ตัวละครประกอบฉาก (shared/ambientBots.ts)
import { AMBIENT_BOTS_ENABLED, AMBIENT_CHANNEL, ambientSpecsFor } from "../../shared/ambientBots";
import { YAN_BY_ID, YAN_COST, YAN_ELEM, YAN_ENABLED, YAN_ITEM, YAN_PK_STRONG_MUL, YAN_SHOP, YAN_SOURCES, YAN_TIER, rollYan, yanKindOf, yanMerge, yanShopTotal, type YanErr, type YanRoll } from "../../shared/yantraConfig";
import { PLUK_CRAFT, PLUK_ENABLED, PLUK_ITEM, PLUK_MAX, planPlukCraft, plukCost, plukRate, plukableItem, type PlukErr } from "../../shared/plukConfig";
import { econ } from "./econLog";   // ตัวนับเบี้ยเข้า/ออกแยกตามแหล่ง (log ทุกชั่วโมง)
import { aggroRangeOf, chaseRangeOf } from "../../shared/aggroConfig";
import { DurableObject } from "cloudflare:workers";
import type { Env } from "./index";
import {
  TICK_MS, GROUND_ITEM_MS, MAX_GROUND_ITEMS, PLAYER_MOVE_MS, PLAYER_RANGE, AUTO_RADIUS, BOT_RADIUS_MIN, BOT_RADIUS_MAX, BOT_RADIUS_UNLIMITED, MOB_RESPAWN_MS, BOSS_RESPAWN_MS, MISS_LEVEL_GAP,
  MOB_ASPD_MS, MOB_RANGE, MOB_CHASE_RANGE,
  POTION_COOLDOWN_MS, MAX_BUY, maxBuyOf, REGEN_MS, REGEN_PCT, HP_REGEN_ENABLED, REGEN_MOVING, SP_REGEN_PCT,
  stepMs, cheb, PICKUP_HIT_MS,
} from "../../shared/constants";
import { MAPS, getMap, type GameMap } from "../../shared/map";
import { YS_ENABLED, YS_MAP_BOSS_MIN_LEVEL, mapBossYantraRoll, towerYantraRoll, wbYantraRoll, type YsDrop } from "../../shared/yantraSources";
import { WB_CHANNEL, WB_ENABLED, WB_MOBS, WB_LEAVE_AFTER_MS, WB_JOIN_MIN_DMG, WB_JOIN_REWARD, WB_LUCK_DRAW, WB_WING_DROP_PCT, isWbMap, isWbWing, wbWingDropPct, wbWingHpPct, wbWingOf, WB_RETURN_MAP, wbOpen, wbRewardOf, wbTimesText, wbWindow } from "../../shared/worldBoss";
import { PUROI_AMULET_COLORS, PUROI_FX, bossCfgFor, isPuroiCfg } from "../../shared/bossSkills";
import { rebirthStatBonus } from "../../shared/rebirthConfig";
import { PRESET_ENABLED, PRESET_COUNT, PRESET_SWITCH_COOLDOWN_MS, PRESET_TEXT, presetName, presetSpent, presetStatsFor, snapOf, type PresetState } from "../../shared/gearPreset";   // พรีเซ็ตอุปกรณ์ + สเตตัส ชุด 1/2
import { LOTUS_CRAFT_NPC, LOTUS_PETAL, PETAL_SHARD, SHARDS_PER_PETAL, planShardExchange, REBIRTH_EVERY, REBIRTH_LOTUS, REBIRTH_WING, levelCapOf, nextTier, planLotusCraft, rebirthAllStats, rebirthBagBonus, rebirthBuffBonus, rebirthExpPct, rebirthGhostAtkPct, rebirthGhostCapBonus, rebirthHpSpPct, rebirthKumanDurPct, rebirthOf, rebirthSkillBonus, rebirthStorageBonus } from "../../shared/rebirthConfig";   // ร้อยกลีบบัวทิพย์ + จุติ
import { isTplus, tplusRoll, rollTplusMapDrop, TPLUS_CLASSES, tplusFullSet, tplusSetCount, TPLUS_SET, TPLUS_SET_PK } from "../../shared/tplus";   // อุปกรณ์ T+ (แพ็ก 20261117)
import { LOY_ERR_TH, LOY_LEAF, LOY_MATS, LOY_MERIT_PRODUCT, LOY_MILES, LOY_NPC, LOY_PRIZES, LOY_TBOX_ENHANCE, LOY_TICKET, LOY_TITLES, LOY_WINGS, LOY_BUY_GOLD, LOY_BUY_MERIT, loyActive, loyAddCount, loyClaimMission, loyDay, loyExLeft, loyFloatCost, loyFullMoon, loyMsToday, loyMult, loyNextReset, loyPrize, loyShopItem, loyShopOpen, loyTopTier, loyWingPct, planLoyExchange, planLoyFloat, rollLoyMats, type LoyCounter, type LoyErr, type LoyState, type LoyView } from "../../shared/loyEvent";   // กิจกรรมลอยกระทง
import { loyAcctCounts, loyShopRecord, loyTopClaim, loyTopupThb } from "./loyStore";   // อุปกรณ์ T+ (แพ็ก 20261117)
import { RAINBOW_BAR, RAINBOW_ORE, SCROLL_TRANSFER, SCROLL_TRANSFER_SUPREME } from "../../shared/tplus";
import { TPLUS_AT_NORMAL_TEXT, TPLUS_BOUND_TEXT, TPLUS_ERR_TEXT, TPLUS_GUARD_ITEM, TPLUS_LUCK_ITEM, TPLUS_SMITH_GAP_MS, TPLUS_SMITH_NPC, planTplusEnhance, planTplusInherit, planTplusSmelt, planTplusTransfer, tplusBound, tplusSlotKey, type TpErr } from "../../shared/tplusSmith";   // ยักษ์ช่างทอง
import type { DropInfoGroup, TpUi, TpUiItem } from "../../shared/protocol";
import { TPLUS_SLOT_KEY } from "../../shared/tplus";
import { DELETE_STACK_SQL } from "./saveDiff";
import { CHALAWAN_EXCHANGE_COLOR, CHALAWAN_EXCHANGE_NPC, CHALAWAN_EXCHANGE_SCALES, CHALAWAN_PIECES, CHALAWAN_SCALE, chalawanAbilOf, chalawanItemId, chalawanRoll, isChalawanGear, rollChalawanReward, type ChalawanPiece } from "../../shared/chalawanGear";   // ชุดเกล็ดเพชรชาละวัน
import { PUROI_PITY_RUNS, PUROI_TIER_KEYS, emptyPuroiAbil, isPuroiAmulet, puroiAbilOf, puroiDupBlocked, puroiGcLines, puroiKindOf, puroiRoll, rollPuroiAmulet, type PuroiAbilFx, type PuroiTierKey } from "../../shared/puroiAmulets";   // ชุดสกิลต่อบอส (มายา / เสือ / บอสโลก)
import { towerAllowed, TOWER_DAILY_RUNS, TOWER_FLOOR_REWARD, TOWER_CLEAR_REWARD, rollTowerBox, TOWER_LUCKY_BOX, TOWER_BOX_MONEY, TOWER_ENABLED, TOWER_FLOORS, TOWER_ID, TOWER_MIN_LEVEL, TOWER_NEXT_DELAY_MS, TOWER_WIPE_MS, TOWER_DMG_SEND_MS, TOWER_WAVE_GAP_MS, bossHpMul, TOWER_END_IDLE_MS, chestOf, floorMobs, floorTitle, floorWaves, type WaveMob, isBossFloor, isTowerBox, rollBox, towerBoxTier, towerCheckpoint, towerDay, towerRunsLeft, towerStartFloor, type TowerState } from "../../shared/tower";
import { findPath, pathTo, pathNear, nearestWalkable, type Cell } from "../../shared/pathfind";
import { TILE, SEND_HZ, SEND_HZ_BUSY, SEND_BUSY_PLAYERS } from "../../shared/constants";
const WB_AURA_GAP_MS = 500;
/** เปิดกล่องสุ่มทีละได้สูงสุดกี่ใบ (ปุ่ม "เปิด ×10" ในกระเป๋า) */
const BOX_OPEN_MAX = 10;
/** ข้อความจากผู้เล่นต่อ socket (ชุด B 2026-11-01): เล่นปกติ (คลิกเดิน/จอย/สกิล/ปิง) ไม่ถึง 10 ต่อวินาที */
const MSG_RATE_PER_SEC = 40, MSG_FLOOD_CLOSE = 400, MSG_MAX_BYTES = 64 * 1024;
/** คำสั่ง move คำนวณเส้นทางได้ต่อผู้เล่น: burst 8 เฉลี่ย 5 ครั้ง/วิ (จอยสติ๊ก/WASD ส่ง ~4–8 ครั้ง/วิ เกินแล้วรวมเป็นปลายทางล่าสุดใน tick) */
export const MOVE_PATH_RATE = { burst: 8, perSec: 5 };
/** ปลายทางที่หาเส้นทางไม่ได้ (จากช่องเดิม) ไม่รัน A* ซ้ำภายในเวลานี้ */
export const NO_PATH_CACHE_MS = 3000;
/** ลานบัวทิพย์: คุยกับเทพธิดาในนครสุวรรณแล้ววาป (จุดเข้า rahu หน้าประตูมิติ) · เลเวลขั้นต่ำ */
const LOTUS_NPC = "npc_deva", LOTUS_MAP = "lotus-landing", LOTUS_MIN_LEVEL = 180;
/** จำนวนมอนปกติในแมพ × นี้ จากค่า spawns ในผังแมพ (ผู้ใช้สั่ง 2026-10-28 "มอนไม่พอ คนฟาร์มแย่งกัน" ×2) · บอสแมพ/หุ่นซ้อมไม่คูณ */
import { mobCountMulOf } from "../../shared/monsterTuningConfig";
const SELF_MSG_GAP_MS = 500;   // inv/stats ของตัวเอง ส่งไม่ถี่กว่านี้ (coalesceSelf)   // บอสโลก: ส่ง aura ของบอสไม่ถี่กว่านี้ (คนเยอะ = ข้อความล้น · มือถือแลค/iOS แครช)
/** auto: ยังมีมอนในวง → เดินเก็บของเฉพาะที่อยู่ห่างไม่เกินกี่ช่อง (ไกลกว่านั้นรอเก็บตอนมอนในวงหมด) */
const AUTO_LOOT_DETOUR = 3;
const LOOT_RUSH_MS = 9_000;   // ของบนพื้นเหลือเวลาน้อยกว่านี้ = บอทไปเก็บแม้ยังมีมอนในวง
import { BossFight, type BossTarget } from "./bossFight";
import { newBossFight } from "./makaraFight";   // พญามกรบัว (สระอโนดาต) ใช้ตัวควบคุมของตัวเอง
import { ANODAT_DAILY_RUNS, ANODAT_RUNS_LIMITED, ANODAT_SHARD_PER_WIN, anodatRunsLeft, anodatUseRun, anodatWhy, rollAnodatReward } from "../../shared/anodat";   // สระอโนดาตต้องสาป
import { BOSS_DROP_DEFS } from "../../shared/bossDropItems";
import { DUNGEON_LEGACY_DROPS, DUNGEON_DEFS, dungeonByMap, dungeonTier, isDungeonMap, rollStoneReward, type DungeonDef, type DungeonTier, DUNGEON_COUNTDOWN_MS, DUNGEON_RUNS_LIMITED, DUNGEON_TOP_DROP_RATE, DUNGEON_RESET_EPOCH, DUNGEON_ID, DUNGEON_MIN_LEVEL, DUNGEON_DAILY_RUNS, DUNGEON_MIRROR_MONEY, DUNGEON_REROLL_PCT, DUNGEON_SOLO_HP_MUL, DUNGEON_WIN_CLOSE_MS, DUNGEON_WIPE_MS, dungeonDay, dungeonRunsLeft, rollDungeonDrops } from "../../shared/dungeon";
import { rollDgCard, rollDgReward } from "../../shared/dungeonRewards";
import { cardDropAt } from "../../shared/cardHeavenDrop";   // การ์ดมอนแมพสวรรค์ ×0.4 (2026-12-03)
import { dgStatsSummary, fmtClear, recordDgClear } from "../../shared/dungeonStats";
/** แมพล็อบบี้ดันเจี้ยน (สร้างห้อง/ขอเข้าห้อง/เริ่มดัน ได้เฉพาะที่นี่) */
const DG_LOBBY = "dungeon-lobby";
import { CBT_LEVEL_EVENT_ENABLED, cbtRewardOf } from "../../shared/cbtEvent";
import { applyClassTraits, magicCritOf, CRIT_MULT, classHealMatk, classMoveMs, classTraitsOf, EXP_LEVEL_GAP, EXP_REDUCE_GAP, EXP_REDUCE_PCT, expLevelMult, isRangedPhys, statResetCost, newStats, statPointsTotal } from "../../shared/game";
import { MOBS, expToNext, expConvertV2, expConvertV3, MAX_LEVEL, STAT_KEYS, STAT_MAX, statCostN, statPointsForLevel, derive, physAtkOf, physicalAttack, PVP_MIN_HIT_PCT, mobDodgePct, foeDefense, magicAttack, slowedMs, type Stats, type Derived, type StatMods } from "../../shared/game";
import { CHAR_BOUND_TEXT, ITEMS, charBoundOf, mallGrantItem, pooledCount, pooledSplit } from "../../shared/items";
import { LOCKED_TEXT, LOCK_MAX, isLockedIn, lockKey, parseLocks } from "../../shared/itemLock";
import { dropBoostMult, expBoostMult } from "../../shared/eventConfig";
import { MOB_RAGE, MOB_RAGE_STRIKE, MOB_RAGE_WIND, MOB_SKILLS, MOB_SKILL_FIRST_MS, MOB_SKILL_LOOP, MOB_SUMMON, inSkillCone, mobSkillLine, mobSkillReach, type MobSkill, type SkillArea } from "../../shared/mobSkills";
import { NPCS, QUESTS, autoAcceptAfter, chapterCatchUp, canAccept, questExpReward, canClaim, isComplete, progressOf, talkTo, type QuestLog } from "../../shared/quests";
import { INV_SLOT_LIMIT, QUEST_AUTO_RATE, offerable, remoteClaimable, wouldOverflow, type QuestErrorCode } from "../../shared/questAuto";
import { EQUIP, SLOTS, gearOf, offKindOf, rollTierOf, slotsFor, type Equipped, type Gear, type SlotKey } from "../../shared/equipment";
import { SKILLS } from "../../shared/skills";
import { SKILL_LEARN_ENABLED, SKILL_MEMORY, SKILL_RATE, SKILL_RESET_SAFE_MS, starterSkillsUsable } from "../../shared/skillConfig";
import { planLearn, planReset, pointsOf, skillAllowed, skillClassOf, skillResetCost, wireFor, type SkillErrorCode } from "../../shared/skillRules";
import { LEARNABLE, PATH_SKILLS } from "../../shared/skillData";
import { effectiveLoadout, loadKindOf } from "../../shared/skillLoadout";
import { learnStatements, loadSkills, pathRevokeStatements, pathStatements, resetStatements } from "./skillStore";
import { CDR_CAP as CDR_CAP_SRV, CLASS_PATH_ENABLED, MASTERY_M4, MASTERY_STEPS, PATH_UNLOCK_LEVEL, chosenPathOf, pathRowId, wirePathsOf } from "../../shared/classPathConfig";   // ระบบแยกสายอาชีพ (สวิตช์ปิด = ไม่ทำอะไร)
import { pathStateOf, pathStatAdds, planPathChoose, type PathState } from "../../shared/classPath";
import { FX_SKILLS, asuraSweepMs, garudaSpinMs, nagaSlowMs, hawkForkMs, bullGatlingMs, tigerLeapMs, chiWaveMs, elemHitMs, fxCastMs } from "../../shared/pathFxConfig";
import { loadPetFull, savePet, savePetName } from "./petStore";
import { getPremium } from "./premiumStore";
import { DAILY_DAYS, DAILY_ENABLED, DAILY_REWARDS, dailyNext, dailyView, thaiDayKey } from "../../shared/dailyLogin";
import { planMove, type MoveErrorCode } from "../../shared/enhanceMoveConfig";
import { ARENA_ENABLED, ARENA_BOARD_TOP, ARENA_MAP, ARENA_MIN_LEVEL, ARENA_NAME, ARENA_SHIELD_MS, ARENA_SPAWNS, isArenaMap } from "../../shared/arenaConfig";
import { PETS, PET_DEFAULT, petCardMsOf, PET_DEFAULT_FOR_ALL, PET_ENABLED, PET_PICKUP_ENABLED, PET_PICK_INTERVAL_MS, cleanPetName, petById, petRadiusOf } from "../../shared/petConfig";
import { PET_ERRORS, PET_FOODS, PET_SYSTEM_ENABLED, petFoodBeiBuyable, petFoodBeiPrice, petFoodById, type PetFood } from "../../shared/petSystemConfig";
import { grantFood as petGrantFood } from "./petRoster";
import { GUILD_ENABLED, GUILD_MIN_LEVEL, GUILD_V2_ENABLED } from "../../shared/guildConfig";
import { donatePoints, GUILD_CREATE_COST, GUILD_DONATE_AMOUNTS, GUILD_DONATE_DAILY, guildDay, NO_BUFFS, type GuildBuffs } from "../../shared/guild2";
import { flush as petFlush, grant as petGrant, useCard as petUseCard, ensureUntil as petEnsureUntil, handle as petHandle, openSession as petOpenSession, outPet as petOutPet, pickRadius as petPickRadius, recordPick as petRecordPick, tick as petTick, viewOf as petViewOf, wantsQuality as petWantsQuality, type PetCmd, type PetSession, type PetSysDeps } from "./petSys";
import { BadWordFilter } from "./chat/text";
import { badWordFilter } from "./badWords";
import { enhanceQOf, planEnhanceTransfer, ENHANCE_MEMORY, ENHANCE_NPC, ENHANCE_MIN_GAP_MS, ENH, planEnhance, type EnhanceErrorCode } from "../../shared/enhanceConfig";
import { DASH_COOLDOWN_MS, dashLeadMs, dashMoveMs, dashRowOf, dashTarget, dashTotalMs } from "../../shared/dash";
import { planApplyElement, type ElementErrorCode } from "../../shared/elementScroll";
import { bagCounts, bagOf, elementStatement, weaponElementOf, enhOf, enhanceStatement, equipInst, equipOf, gearStatements, isGear, loadPlayerGear, mint, rollsOf, rollsEnabled, takeFromBag, unequipInst, type D1Like, type ItemInst } from "./gearStore";
import { BURN_MS, CRYSTALLIZE_CD_MS, CRYSTALLIZE_RADIUS, CRYSTALLIZE_SHIELD_MS, CRYSTALLIZE_SHIELD_PCT, ECLIPSE_BLAST_RADIUS, FREEZE_MS, LAVA_ATK_DEBUFF, LEADER, WILDFIRE_RADIUS, asElement, attackElement, badElements, elementFields, elementMultiplier, type Coat, permanentCoat, type Element } from "../../shared/elementConfig";
import { clearElem, commitHit, isElemActive, newElemState, planHit, snapshotElem, startBurn, tickElem, type ElemState, type HitCtx, type HitPlan } from "./elementEngine";
import { CLOSE_IDLE, CLOSE_KICKED, CLOSE_WARP, CLOSE_UPDATE } from "../../shared/protocol";
import { MONEY_DEBTS, debtTake } from "../../shared/moneyDebt";
import { DEFAULT_CHANNEL, roomCapOf, PK_BOSS, PK_DROP_MULT, PK_EXP_MULT, PK_LEVEL_GAP, PK_MIN_LEVEL, PK_WARP_LOCK_MS, PK_REVIVE_SHIELD_MS, PK_DEATHS_TO_TOWN, PK_SAFE_MAPS, pkScaleDamage, pkPlayerCurve, PK_DMG_ABS_ENABLED, pkClassOf, PK_BREAK_MUL, testHpFloor, isImmortal, pkDefense, pkCounterMul, PK_HEAL, ROOM_CAP, isPkChannel, normChannel, pkMoneyLoss, roomName } from "../../shared/channelConfig";
import { DEF_PCT_MAX, isDebuffKind, SKILL_HEAL_PULSES, SKILL_SEQ, SPIRIT_TIMING, skillMoveLockMs, type SeqEvent } from "../../shared/effectConfig";
import { BLINK_MAX_STEPS, DASH_PASS_REACH, KICK_WAVE_CELLS, PASS_HIT_MAX, SKILL_BLINK, MAX_ZONES, POISON_PLAYER_MIN_HP, LINE_LENGTH, SKILL_BURST, SKILL_CHAIN, SKILL_DASH_LINE, SKILL_HEAL_DELAY_MS, SKILL_HIT_GAP_MS, SKILL_KICK3, SKILL_LINE_DELAY_MS, SKILL_LINE_FULL, SKILL_LUNGE, SKILL_ORB, SKILL_RAIN, SKILL_SPRAY, SKILL_HIT_PLAN, ringHitMs, SKILL_STAB_PASS, SKILL_WINDUP_MS, STAB_STEP_MS, STATUS_EFFECTS_ENABLED, ZONE_TICK_MS, isStunImmune } from "../../shared/effectConfig";   // สถานะ + สกิลออกฤทธิ์ (B2) — สวิตช์ปิด = ไม่ทำอะไร
import { rollProc } from "../../shared/weaponProcs";
import type { WbDelta, WbSyncResult } from "./wbShared";
/** ส่งดาเมจบอสโลกไปรวมที่ตัวกลางทุกกี่ ms */
const WB_SYNC_MS = 300;
import { DAILY_BONUS, DAILY_BOSS_ID, DAILY_CHESTS, DAILY_IDS, DAILY_KINDS, DAILY_MIN_LEVEL, DAILY_POINTS_MAX, DAILY_QUEST_ENABLED, DAILY_REWARD, checkChest, dailyKey, dailyKindOf, dailyPoints, rollCounters, rollDaily, type DailyKind } from "../../shared/dailyQuest";
import { perksOf } from "../../shared/perkSource";
import { perkSig, type PerkWire } from "../../shared/perkModel";
import { applyStatus, combineMods, duePoison, hasStatus, isStunned, modsEmpty, modsOf, pruneExpired, wireOfStatus, type WireOpts, type ApplyResult, type NewStatus, type StatusList } from "../../shared/statusModel";
import { ACTIVE_BEHAVIOR, planBlink, castRangeOf, damagePctAt, durationMsAt, effectAt, healAmount, healPctAt, modsAt, needsTarget, passiveModsOf, lineCells, pickAoe, pickLine, pierceFactor, planStab, skillById, stunMsAt, supportedSkill } from "../../shared/skillEffects";
import type { LearnableSkill } from "../../shared/skillData";
import { MASK, PARTY_ENABLED, PARTY_EXP_RANGE, PARTY_SYNC_BEAT_MS, PARTY_VITALS_MIN_MS } from "../../shared/chatConfig";
import { expGainMsg, partyExpPlan, type PartyCand } from "../../shared/partyExp";
import { HEAL_EVERY_MS, UPSERT_STACK_SQL, planSave, snapshotOf, type Snapshot } from "./saveDiff";
import { AOE_MONEY_WINDOW_MS, LOOT_SELL_ENABLED, MONSTER_MONEY_ENABLED, aoeMoneyMult, mobMoneyRange } from "../../shared/lootSellConfig";
import { OFFLINE_RATE_WINDOW_MS, offlineRate, type AutoKill, OFFLINE_VIP_EXP_PCT, BOT_STAMINA_ENABLED, BOT_UNLIMITED, OFFLINE_UNLIMITED_MS, botDay, botLimitMs, fmtStamina, offlineKills, type BotOffline, type BotState } from "../../shared/botStamina";
import { gearSellPrice, isBuyerNpc, planSell, planSellGear, sellPriceOf } from "../../shared/lootSell";
import { gearSaleStatements, saleStatements } from "./sourceStore";
import { MONSTER_REGEN_ENABLED, REGEN_BROADCAST_MS } from "../../shared/monsterRegenConfig";
import { newRegenState, regenStep, type RegenState } from "../../shared/monsterRegen";
import { STAT_BATCH_MEMORY, STAT_BATCH_RATE, planStatBatch, type StatErrorCode } from "../../shared/statBatch";
import type { ClientMsg, ServerMsg, EntityState, PlayerStats, JoinCharacter, GroundItem, InvItem, ItemRef, ItemSnap, StorageMeta, TowerMember, TowerDmgRow } from "../../shared/protocol";
import type { Look } from "../../shared/appearance";
import { equipDeniedFor, equipDeniedText } from "../../shared/equipment";   // ตรวจเลเวล/สายอาชีพตอนสวมใหม่ (หลังสวิตช์ EQUIP_WEARABLE_ENABLED)
import { classNameOf } from "../../shared/classNames";
import { CLASS_ACTIVE, CLASS_MEMORY, CLASS_RATE, isClassId, isMagicClass, isPickableClass, type ClassId } from "../../shared/classConfig";   // ระบบอาชีพ (สวิตช์ปิด = ไม่ทำอะไร)
import { CLASS_SHOP, classOfTeacher, kitInstanceId, planChoose, planShopBuy, teacherState } from "../../shared/classRules";
import { RANGED_ACTIVE } from "../../shared/rangedConfig";   // ยิงไกลสายปืน/ฤๅษี (สวิตช์ปิด = ระยะติดตัวเท่าเดิมทุกจุด)
import { basicAttackRange, canShoot, pathToShoot } from "../../shared/ranged";
import { skillRangeOf } from "../../shared/rangedSkill";
import type { ClassErrorCode } from "../../shared/classErrors";
import { chooseStatements, readClass } from "./classStore";
import { ITEM_SOURCES_ACTIVE, SHOP_MEMORY, SHOP_RATE } from "../../shared/sourceConfig";   // แหล่งได้ของอุปกรณ์ (สวิตช์ปิด = ไม่ทำอะไร)
import { isGmUser } from "./gmUsers";
import { ownsMount } from "./mountOwners";
import { SiamPassSrv } from "./siamPassServer";   // Siam Pass (shared/siamPass.ts)
import { SPASS_HEAVEN_BOSSES, SPASS_NAGA_KING } from "../../shared/siamPass";
import { RefSrv } from "./referral";   // ชวนเพื่อน (shared/referral.ts)
import { ANON_ID, ANON_NAME, ANON_SKIN, ANON_SPEED_PCT, ELEPHANT_ID, ELEPHANT_NAME, ELEPHANT_SKIN, ELEPHANT_SPEED_PCT, MONKEY_ID, MONKEY_NAME, MONKEY_SKIN, MONKEY_SPEED_PCT, TURTLE_ID, TURTLE_NAME, TURTLE_SKIN, TURTLE_SPEED_PCT, MOUNT_ID, ROOSTER_ID, ROOSTER_NAME, ROOSTER_SKIN, ROOSTER_SPEED_PCT, ROOSTER_RENT_DAYS, isMountId, mountNameOf, mountSpeedPct, type MountId, MOUNT_ENABLED, MOUNT_NAME, MOUNT_SPEED_PCT, SADDLE_FREE, SADDLE_KEYS, SADDLE_NAMES, isSaddleKey, mountMoveMs, saddleItem, saddleOfItem, type MountState, type SaddleKey } from "../../shared/mountConfig";
import { ELEPH_GIFT_ENABLED, ELEPH_GIFT_FROM, ELEPH_GIFT_ITEM, ELEPH_GIFT_MAIL, ELEPH_GIFT_PRODUCT, ELEPH_GIFT_TTL_MS } from "../../shared/mountConfig";
import { restoreCombat, type CombatStash } from "./sessionLock";
import { BAG_SLOT_PRODUCT, gearBagFullText, gearBagMax, matCap, matRoom } from "../../shared/bagLimit";
import { NAMEPLATES, nameplateByItem, nameplateByProduct, type NameplateKind, WINGS, wingByItem, wingByProduct, type WingKind, WEAPON_SKINS, wskinByItem, wskinByProduct, type WeaponSkinKind, COSTUMES, hasPermaPerk, costumeByItem, costumeByProduct, costumeFits, type CostumeKind, CARD_DAILY_GIFT, CARD_DROP_PCT, CARD_MONEY_PCT, VIP_REVIVE_FREE_PER_DAY, DROP_TICKET_ITEM, GENDER_CARD_ITEM, RENAME_CARD_ITEM, REROLL_SCROLL_ITEM, DROP_TICKET_MS, DROP_TICKET_MULT, EXP_TICKET_ITEM, EXP_TICKET_MS, MALL_ENABLED, mallExpMult, planMallBuy } from "../../shared/mallConfig";
import { boostStatement, buyStatements, charOwner, claimGiftDay, inventoryStatements, loadMall, wgAssembleStatements, wgBiaPullStatements, wgLoad, wgPullStatements } from "./mallStore";
import { giftDone, giftFailCode, giftInfo, giftStatements, pruneMailbox } from "./giftStore";
import { GIFT_DAILY_MAX, MALL_GIFT_ENABLED, cleanGiftMessage, planGift, type GiftErr } from "../../shared/mallGift";
import { GACHA_WINGS, WG_HP_PCT, wgHpPct, wgAtkPct, WG_BIA_ENABLED, WG_BIA_PRICE, WG_PRICE_1, WG_PRICE_10, wgBiaPoolDone, wgDropExpPct, wgStatAdd, wgStatBonus, gachaWingByKind, isGachaWing, parseWg, planAssemble, planPulls, tierDef, type WgState } from "../../shared/wingGacha";
import type { PDb } from "./premiumStore";
import { HEAVEN_ZONE_MAP, WARP_COST, warpDecision } from "../../shared/worldmap";
import { POTION_PREFS } from "../../shared/constants";
import { loadOrigins, saveOrigins } from "./originStore";
import { MARKET_ENABLED, MARKET_HOURS, MARKET_MAX_LISTINGS, MARKET_MAIL_LIMIT, planMarketSell, isRedBound, RED_BOUND_TEXT, priceBand, taxOf, netOf, sellable } from "../../shared/marketConfig";
import { buyStatements as marketBuyStatements, cancelStatements as marketCancelStatements, claimStatements as marketClaimStatements, expireDue, history as marketHistory, instJson as marketInstJson, listMarket, listingById, mailCount, mailView, myListings, parseInst, quoteItem, sellStatements as marketSellStatements, unclaimedMail, usedSlots, type GearSnap } from "./marketStore";
import { MAIL_ENABLED, MAIL_MAX, type MailErrCode, type MailItem, type MailView } from "../../shared/mailConfig";
import { claimStatements as mailClaimStatements, deleteMail, listMail, markRead, sendMail, toView as mailToView } from "./mailStore";
import { CATALOG, planShopBuy as planShopBuyV2, rollGearDrops, sellersOf, shopTitle, shopVisible } from "../../shared/itemSources";
import { GEAR_SET_ENABLED } from "../../shared/gearSetConfig";
import { rollMapGearDrops } from "../../shared/gearDrops";
import { FORGE_ENABLED, FORGE_INPUT, SMELT_ENABLED, STONE_MERGE_ENABLED, RED_STONE, RED_STONE_DUNGEON_PCT, forgeTier, pickUpgradeStone, planSmelt, planStoneMerge, upgradeStone, UPGRADE_MONEY, type ForgeErrorCode } from "../../shared/forgeConfig";
import { planUnelement, UNELEM_ITEM, type UnelemErrorCode } from "../../shared/unelementConfig";
import { SMITH_REROLL_ENABLED, planReroll, rerollAllLines, rerollOneLine, type RerollErrorCode, type RerollReq } from "../../shared/rerollConfig";
import { QUALITY_NAMES, qRank, rollGear, rollBossOff, rerollOff, rollJson, upgradeRoll, wbwRoll, type GearRoll } from "../../shared/gearRoll";
import { WBW_DEFS, WBW_DROP_PCT, WBW_OFF_LINES, isWbw } from "../../shared/worldBossWeapons";
import { renameLive, type CDb } from "./charSlots";
import RELEASE from "../../shared/data/release.json";
import { planStatAuto, statAutoMatches, statAutoSummary } from "../../shared/statAuto";
import { ACH_BY_ID } from "../../shared/achievements";
import { AchEngine } from "./achievements";   // ความสำเร็จ + ฉายา (shared/achievements.ts)
import { CardBookSrv, type CbMsg } from "./cardBookServer";
import { CardGachaSrv } from "./cardGachaServer";   // กาชาการ์ด (shared/cardGacha.ts · แพ็ก card_gacha 2026-11-12)
import { CARD_GACHA_ENABLED, emptyGcFx, gcApplyFx, gcFxOf, isGachaCard, type GcFx } from "../../shared/cardGachaConfig";
/** ผลการ์ดกาชาที่ใช้ทางเดียวกับยันต์ (รหัสยันต์ → ช่องใน GcFx) · ผลอื่นอยู่ใน recalc / ดูดเลือด / ฮีล / SP */
const GC_YAN: Readonly<Record<string, Exclude<keyof GcFx, "elemRes">>> = { thepnom: "healRecv", thung: "moneyPct", metta: "expPct", sing: "critDmg", krawtong: "reduce", nam2: "reflect", samathi: "cdr", chok: "dropPct" };   // ฝังการ์ดลงสมุดมอน (shared/cardBook.ts · แพ็ก card_book_embed 2026-11-04)
import { planAutoEquip } from "../../shared/autoEquip";
import { rollLineText } from "../../shared/gearText";
import { purchaseStatements } from "./sourceStore";
import { RdRoom, type RdFighter } from "./rdRoom";
import { isDuelMap, rdOpen } from "../../shared/duelRanked";
import { GS_GUARD_AGGRO, GS_STRUCT_ID, GsRoom, type GsHost, type GsHubApi, type GsSpawnAt, type GsStructKey, type GsUnit } from "./gsRoom";
import { GS_BLESS, GS_FORT, GS_GUARD, GS_KUNSUEK_BUFF, GS_MAP, GS_NO_PERKS, GS_OBJ, GS_OWNER_BUFF, GS_SLOW_CELLS, GS_SLOW_PCT, isGsMap, type GsFortKey, type GsPass, type GsPerks, type GsSide } from "../../shared/guildSiege";
/** ศึกชิงเมือง: ภาษีร้าน NPC เก็บจากเมืองหลักนี้ (2% เข้าคลังกิลด์เจ้าเมือง · ChatHub คิด) */
const GS_TAX_MAP = "nakhon-suwan";
const GS_BOUNCE_MS = 1500;
import type { RdMatch } from "../../shared/protocol";
import { DEATH_AUTO_TOWN_MS, DEATH_MEMORY, DEATH_RATE, DEATH_REVIVE_ENABLED, DEATH_TOWN_MAP, REVIVE_GRACE_MS, reviveCost, type ReviveErrorCode } from "../../shared/deathConfig";
import { reviveStatements } from "./deathStore";
import { newInstId, upsertInstArgs, upsertInstSql, cardsStatement, cardsColumnReady } from "./gearStore";
import { CARDS_ENABLED, CARD_BY_ID, CARD_BY_MOB, cardBaseId, cardDefOf, cardSplit, cardTotal, isBoundCard, CARD_DROP, CARD_SLOT_EQUIP, CARD_SLOT_NAME, cardModsOf, cardGcLinesOf, emptyCardMods, socketCount, cardInsertCost, CARD_ERROR_TEXT, UNCARD_ITEM, type CardErrorCode, type BookState, type CardMods } from "../../shared/cardConfig";
import { WING_BOOK_ENABLED, WING_BOOK_BY_ITEM, WING_TIER_BONUS, wingBookBonus } from "../../shared/wingBook";
import { BOUND_TEXT, STARTER_NEXT_QUEST, STARTER_QUEST, STARTER_ENABLED, STARTER_ENHANCE, STARTER_GEAR, STARTER_ITEMS, STARTER_MONEY, STARTER_NPC, STARTER_PRODUCT } from "../../shared/starterKit";
import { TradeEngine } from "./trade";
import { TRADE_DAILY_MAX, TRADE_ENABLED } from "../../shared/tradeConfig";
import { DuelEngine } from "./duel";
import { createPvpStore } from "./pvpStore";
import { DUEL_RANK_TOP_N, PVP_ENABLED } from "../../shared/pvpConfig";
import { expandCardStatements, expandGoldStatements, moneyInStatements, moneyOutStatements, putGearStatements, putStackStatements, rowSnap, storageMeta, storageRow, storageRows, storageView, takeGearStatements, takeStackStatements, type StorageMetaRow } from "./storageStore";
import { CHAR_STORAGE_ENABLED, STORAGE_BEI_MAX, STORAGE_CARD_ITEM, STORAGE_ENABLED, STORAGE_NPC, STORAGE_EXPAND_GOLD, STORAGE_EXPAND_STEP, STORAGE_MAX_EXTRA, storageCapMax, storageMax, storageOwner, type StorageScope } from "../../shared/storageConfig";
import { HW_DAILY_EXCHANGE_PTS, HW_NPC, hwAddExchanged, hwDropActive, hwEnd, hwExchangeLeft, hwPullOpen, hwShopOpen, planExchange, rollCandy, thaiDay } from "../../shared/halloween";
import { HW_BUY_GOLD, HW_BUY_PTS, HW_GACHA_ERR_TH, HW_MILES, HW_MISSIONS, HW_POINTS_PRODUCT, HW_PRIZES, HW_TICKET, HW_WING_PCT, hwBuysToday, hwMsProgress, hwMsToday, hwPrize, hwPullCost, isHwWing, planPull, rollMileNameplate, type HwGachaErr, type HwView } from "../../shared/halloweenGacha";

/** AOI (ผู้เล่นแจ้งสวนซากุระแลค 2026-10-30: ช่อง 21 คน 18 คน ส่งคนละ ~19 KB/วิ ส่วนใหญ่เป็นการเดิน/ตีของที่อยู่นอกจอ)
 *  การเดิน/ตี/ร่ายสกิล/เลือดมอน ของสิ่งที่อยู่นอกจอผู้เล่น (ตามขนาดจอที่ client แจ้ง + ขอบเผื่อ AOI_MARGIN ช่อง) ไม่ส่ง · เข้าจอแล้วส่งตำแหน่ง+เลือดล่าสุด (ทุก AOI_RESYNC_MS)
 *  ไม่ใช้ในดันเจี้ยน/หอคอย/ลานบอสโลก (ลานเล็ก มีระบบของตัวเอง) · ข้อความที่เราเป็นผู้ตี/ผู้โดน ส่งเสมอ */
/** บอทโหมดตีสวน (ช่อง PK): ผู้เล่นที่ตีเราภายในเวลานี้ = ตีกลับได้ */
const PK_REVENGE_MS = 30_000;
const AOI_ENABLED = true, AOI_MARGIN = 6, AOI_RESYNC_MS = 300;
const AOI_TYPES = new Set(["move", "hit", "skill_hit", "proc", "cast", "mob_hp"]);
const SAVE_EVERY_MS = 60_000;   // เดิม 30 วิ → 60 วิ (2026-10-15 ลดแถวที่เขียน D1: รวมการเปลี่ยนของกองไอเทม/ตำแหน่งไว้เขียนครั้งเดียว) · ตอนวาป/ออกเกมยังบันทึกทันที
/** ไม่ขยับ/ไม่สั่งอะไรเลยนานเท่านี้ (และไม่ได้เปิด auto) = ตัดการเชื่อมต่อ (ลดเวลาที่ห้องตื่นค้างจากคนทิ้งเครื่อง) · เตือนก่อน 1 นาที · ห้องดันเจี้ยน/หอคอยไม่ตัด */
const IDLE_KICK_MS = 20 * 60_000, IDLE_WARN_MS = 19 * 60_000;
/** ตัดการเชื่อมต่อคนที่ไม่ขยับนาน: ปิด (ผู้ใช้สั่ง 2026-10-30 "เอาระบบนี้ออกไป") · true = เปิดกลับ (เตือนที่ 19 นาที ตัดที่ 20 นาที) */
const IDLE_KICK_ENABLED = false;
const EGRESS_LOG_MS = 10 * 60_000;   // log [egress] ห้องละครั้งต่อช่วงนี้ (ตรวจบั๊ก 2026-11-15 log ล้น)
const DG_AGAIN_LOG_MS = 10 * 60_000;   // log [dungeon-again] ห้องละครั้งต่อช่วงนี้ (รวมจำนวนรอบ)
const BAG_FULL_NOTE = "กระเป๋าอุปกรณ์เต็ม";   // note ของจดหมายอุปกรณ์ที่ล้นกระเป๋า (mailGear)
const BAG_MAIL_AUTOSELL = true;   // เปิด (ผู้ใช้อนุมัติ 2026-11-16): จดหมายอุปกรณ์ค้างเกิน BAG_MAIL_CAP = ขายสีขาว/เขียวที่ร้านอัตโนมัติ
const BAG_MAIL_CAP = 200;   // จดหมาย "กระเป๋าอุปกรณ์เต็ม" ที่ยังไม่รับต่อบัญชีสูงสุดเท่านี้ · เกิน = ขายร้านอัตโนมัติ (ตรวจบั๊ก 2026-11-15 ค้าง 65,750 ฉบับ)
const SAVE_FINAL_TRIES = 3;   // save ตอนหลุด/วาป ลองสูงสุดกี่ครั้ง
const WARP_LOCK_MS = 2000;   // เพิ่งเข้าแมพกี่ ms ทางออกยังไม่พาวาปซ้ำ
const TALK_RANGE = 2; // คุย/รับ/ส่งเควสได้เมื่ออยู่ห่าง NPC ไม่เกินกี่ช่อง

interface Ent {
  id: string;
  name: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  moveMs: number;
  path: Cell[];
  nextStepAt: number; // เวลาที่จะถึงช่องถัดไปใน path
}


interface Player extends Ent {
  kind: "player";
  userId: string;
  /** ลงยันต์: สถานะต่อบัญชี (โหลดครั้งแรกที่ใช้) · ยันต์ที่สุ่มค้างรอเลือก (หลุด/ออก = คงยันต์เดิม) */
  yanSt?: { pity: number; day: number; n: number };
  yanPend?: { inst: string; y: YanRoll };
  /** ยันต์บนอาวุธที่สวม (คิดใน recalc) · ตัวนับทศกัณฐ์ · คูลดาวน์ผลยันต์ · มหาอุด ไม่รับดาเมจถึง */
  yan?: YanRoll | null;
  /** ยันต์ทุกชิ้นที่สวม (อาวุธ + เกราะ หมวก ผ้าคลุม รองเท้า) ชนิดเดียวกันเหลือชิ้นที่ดีสุด (yanMerge) · ผลป้องกัน/ฟื้นฟู/ค่าพลังอ่านจากตรงนี้ */
  yans?: YanRoll[];
  yanHits?: number;
  yanCd?: { wes?: number; mahaud?: number; kong?: number; mon?: number; f5?: number; th?: number };
  yanInvUntil?: number;
  /** ชื่อตัวละครใน D1 ตอนเข้าเกม (ใช้กันบันทึกทับตัวอื่นหลังสลับตัวละคร · เทสต์ที่ไม่ตั้ง = ไม่เช็ค) */
  dbName?: string;
  /** ยันต์เคลือบธาตุอาวุธ (สถานะชั่วคราว เก็บในหน่วยความจำ: หายเมื่อออกจากแมพ/วาป/ออกเกม · ยังไม่เก็บ D1) */
  coat: Coat | null;        // Coat ถาวรที่สร้างจากธาตุอาวุธที่สวมอยู่ (ม้วนคาถาธาตุ) ใช้กลไก attackElement เดิม · เคลือบ 30 นาทีเลิกแล้ว
  weaponEl: Element | null; // ธาตุของอาวุธที่สวมอยู่ (มือเปล่า/ถอดอาวุธ = null)
  look: Look;
  ws: WebSocket;
  level: number;
  exp: number;
  target: string | null;
  /** ครึ่งกว้าง/ครึ่งสูงของจอที่ client เห็น (ช่อง · รวมขอบเผื่อแล้ว) · ไม่มี = client รุ่นเก่า ส่งทุกอย่างเหมือนเดิม */
  aoi?: { rx: number; ry: number };
  /** สิ่งที่ไม่ได้ส่งการเดิน/เลือดให้เพราะอยู่นอกจอ → เข้ามาในจอแล้วส่งตำแหน่ง/เลือดล่าสุดให้ (aoiResync) */
  aoiStale?: Set<string>;
  mailPingAt?: number;      // mail_ping ล่าสุด (กันถี่)
  moveTok?: { n: number; at: number };   // โควตาคำนวณเส้นทางของคำสั่ง move (MOVE_PATH_RATE)
  moveWant?: { x: number; y: number } | null;   // move ที่เกินโควตา: เก็บปลายทางล่าสุดไว้ทำใน tick (รวมเป็นครั้งเดียว)
  sliding?: boolean;        // กำลังไถลบนพื้นน้ำแข็ง (นางพญาหิมวันต์): สั่งเดินไม่ได้จนพ้นวง
  noPath?: { k: string; until: number };  // ปลายทางที่หาเส้นทางไม่ได้ล่าสุด (จากช่องเดิม) ไม่ต้องรัน A* ซ้ำจนหมดเวลา
  pkFoe?: string | null;    // ผู้เล่นคนล่าสุดที่เราตีเอง (ช่อง PK) · ผีที่เรียกตีต่อเองแม้เราตีครั้งเดียว/ใช้สกิล (ผู้ใช้สั่ง 2026-10-28)
  auto: boolean;
  nextAttackAt: number;
  chaseKey: string | null; // ตำแหน่งมอนตอนคำนวณเส้นทางไล่ล่าสุด
  nextHpRegenAt: number;   // ฟื้น HP ทุก 6 วิ / SP ทุก 8 วิ ตอนยืนนิ่ง
  nextSpRegenAt: number;
  sp: number;
  maxSp: number;
  pickup: string | null;   // ของบนพื้นที่กำลังเดินไปเก็บ
  autoSkip: Set<string>;   // ของที่ auto เก็บไม่ได้ (เดินไปไม่ถึง) ไม่ลองซ้ำ
  pickAt: number;          // ถึงของแล้ว กำลังก้มเก็บ: ของเข้ากระเป๋าตอนนี้ (0 = ยังไม่เริ่ม)
  dead: boolean;           // เลือดหมด สลบอยู่กับที่ จนกว่าจะกดกลับเมือง
  money: number;           // เบี้ย
  st: Stats;               // ค่าพลังหลัก 6 ค่า
  points: number;          // แต้มว่าง
  sbTimes?: number[];      // เวลาที่ส่ง stat_batch ล่าสุด (จำกัดอัตรา)
  presetAt?: number;       // สลับพรีเซ็ตล่าสุด (จำกัดความถี่ PRESET_SWITCH_COOLDOWN_MS)
  qOffered?: Set<string>;  // เควสที่เสนอ (quest_offer) แล้วในการเชื่อมต่อนี้ — ไม่ส่งซ้ำ เชื่อมต่อใหม่/วาปแล้วเสนอใหม่
  dailyCheckAt?: number;   // เควสประจำวัน: เวลาตรวจครั้งถัดไป (ออกเควสวันใหม่/ถึงเลเวล 30)
  qTimes?: number[];       // เวลาที่ส่ง quest_accept(แบบเด้งเอง)/quest_claim ล่าสุด (จำกัดอัตรา)
  qProg?: Map<string, number>;   // ความคืบหน้าเควสที่ส่งไปล่าสุด (ส่งเมื่อเปลี่ยนเท่านั้น)
  qDoneSent?: Set<string>;       // เควสที่ส่ง quest_complete แล้ว (ส่งครั้งเดียวต่อรอบ)
  sbDone?: Map<string, StatErrorCode | null>;  // รหัสคำขอ stat_batch ที่ประมวลผลแล้ว → ผล (null = สำเร็จ) กันหักแต้มซ้ำ
  der: Derived;            // ค่าที่คำนวณจากค่าหลัก (คิดใหม่ทุกครั้งที่ค่าหลัก/เลเวลเปลี่ยน)
  potionAt: number;        // กินยาอัตโนมัติเมื่อเลือดต่ำกว่ากี่ % (0 = ปิด)
  spAt?: number;           // กินยาฟ้าอัตโนมัติเมื่อ SP ต่ำกว่ากี่ % (ไม่มี/0 = ปิด)
  daily?: { claims: number; last: number };   // รางวัลล็อกอินรายวัน (undefined = ฟีเจอร์ปิด/ยังไม่มีคอลัมน์)
  dailyBusy?: boolean;
  chSwitchAt?: number;       // ย้ายช่องครั้งล่าสุด (จำกัดความถี่)
  petUntil?: number;         // สัตว์เลี้ยงหมดอายุเมื่อไร (ms epoch · ไม่มี/0 = ไม่หมดอายุ)
  pet?: string | null;
  petName?: string;          // ชื่อสัตว์เลี้ยงที่ตั้งเอง
  petNameAt?: number;      // รหัสสัตว์เลี้ยง (โหลดจาก D1 ตอนเข้าแมพ · ไม่มี = null)
  nextPetAt?: number;       // เวลาที่สัตว์จะเก็บของชิ้นถัดไปได้
  perkSig?: string;          // ลายเซ็นรายการ perks ที่ส่งล่าสุด (ส่งซ้ำเฉพาะเมื่อเปลี่ยน)
  gsPerks?: GsPerks;         // ศึกชิงเมือง: สิทธิ์/บัฟจาก ChatHub (gsPerks · เจ้าเมือง/ขุนศึก/สาส์นอวยพร)
  gBuff?: GuildBuffs;        // บัฟกิลด์ (GUILD_V2_ENABLED · แคชจาก ChatHub ทุก ~60 วิ)
  gKills?: number; gDung?: number;   // ฆ่ามอน/ผ่านดันเจี้ยนที่ยังไม่รายงานให้ภารกิจกิลด์ (รวมแล้วส่งตอน save)
  gRefAt?: number;
  tradeN?: { day: number; n: number };   // เทรดสำเร็จวันนี้กี่ครั้ง (โควตา TRADE_DAILY_MAX)
  gTag?: string | null;      // คำย่อกิลด์ที่แสดงหน้าชื่อ (null/ไม่มี = ไม่มีกิลด์)
  gBusy?: boolean;           // กำลังสร้างกิลด์/บริจาค (รอ ChatHub · กันกดซ้ำหักเบี้ยสองครั้ง)
  pets?: PetSession | null;  // ระบบสัตว์เลี้ยงเต็ม (PET_SYSTEM_ENABLED): รายการสัตว์ของบัญชี + ความอิ่มสด · null = ตารางยังไม่พร้อม
  remoteShopUntil?: number;  // เปิดร้านแม่ค้ายาจากปุ่มในกระเป๋า: ซื้อ/ขายกับแม่ค้ายาได้ทุกที่จนถึงเวลานี้ (เปิดใหม่ = ต่ออายุ)
  saveAt?: number;           // เวลาบันทึกรอบถัดไปของผู้เล่นคนนี้ (บันทึกทีละส่วน)
  activeAt?: number;         // เวลาที่ผู้เล่นสั่งอะไรล่าสุด (ตัดคนทิ้งเครื่อง)
  idleWarned?: boolean;
  expGapAt?: number;         // แจ้ง "มอนเลเวลห่างเกิน 20 ไม่ได้ EXP" ได้อีกครั้งเมื่อถึงเวลานี้
  bagMailN?: number; bagMailAt?: number;   // จดหมาย "กระเป๋าอุปกรณ์เต็ม" ที่ยังไม่รับ (โดยประมาณ) + เวลานับจากฐานรอบถัดไป (mailGear · BAG_MAIL_CAP)
  bagFullAt?: number;        // แจ้ง "กระเป๋าอุปกรณ์เต็ม" ได้อีกครั้งเมื่อถึงเวลานี้ (กันข้อความถี่ตอน auto/สัตว์เลี้ยงพยายามเก็บ)
  noPathNoticeAt?: number;  // แจ้ง "ไปถึงเป้าหมายไม่ได้" ล่าสุดเมื่อไหร่ (กันถี่)
  autoKills?: AutoKill[];   // มอนที่ฆ่าตอนเปิด auto (OFFLINE_RATE_WINDOW_MS ล่าสุด) → อัตราบอทออฟไลน์
  bot?: BotState & { ready: boolean; lastAt: number; savedAt: number };   // สตามิน่าบอท (shared/botStamina.ts) · ไม่มี = ตาราง bot_stamina ยังไม่มี/ยังโหลดไม่เสร็จ (ไม่จำกัด)
  autoMobs?: Set<string> | null;   // วงบอท: ชนิดมอนที่ให้ auto ตี (null/ว่าง = ทุกชนิด) · เลือกในตั้งค่า
  autoRadius?: number;             // วงบอท: รัศมี (ช่อง) · ไม่ตั้ง = AUTO_RADIUS · 0 = ไม่จำกัด
  autoLootKinds?: Set<string> | null;   // หน้าต่างบอท: หมวดของที่เก็บ (use/mat/tal/eq) · null = ทั้งหมด
  autoLootOff?: Set<string>;       // ไอเทมที่ไม่เก็บ
  autoSell?: boolean;              // ขายของอัตโนมัติ (VIP · shared/vipAutoSell.ts): ของที่แม่ค้ายารับซื้อ เก็บแล้วเป็นเบี้ยทันที
  asMoney?: boolean;               // ขายอัตโนมัติแล้วเบี้ยเปลี่ยน: tick ถัดไปส่ง stats ครั้งเดียว (vipAutoSell)
  asBatch?: AutoSellBatch;         // ยอดขายอัตโนมัติที่รอแจ้ง/บันทึก log (รวมทุก VIP_AUTOSELL_BATCH_MS)
  asLog?: AutoSellBatch;           // ยอดขายอัตโนมัติสะสมสำหรับ log ตรวจสอบ (เขียน 1 บรรทัดทุก VIP_AUTOSELL_LOG_MS / ออกเกม / บอทออฟไลน์)
  sellQs?: number[];               // ขายอัตโนมัติ (VIP): สีอุปกรณ์ที่ขาย (GEAR_SELL_QS) · ว่าง/ไม่ตั้ง = ไม่ขายอุปกรณ์
  sellTypes?: string[] | null;     // ขายอัตโนมัติ (VIP): ประเภทอุปกรณ์ที่ขาย · null/ไม่ตั้ง = ทุกประเภท
  vipLoot?: boolean;               // เก็บของอัตโนมัติ (VIP · vipDirectLoot): ไม่ตั้ง = VIP_AUTOLOOT_DEFAULT · false = ของหล่นพื้นตามเดิม
  alInv?: boolean;                 // เก็บของอัตโนมัติแล้วกระเป๋าเปลี่ยน: tick ถัดไปส่ง inv + questInvChanged ครั้งเดียว
  autoMinTier?: number;            // อุปกรณ์: เก็บเฉพาะขั้น (T) ตั้งแต่เท่านี้ขึ้นไป · 0 = ทุกขั้น
  autoQs?: Set<number> | null;     // อุปกรณ์: เก็บเฉพาะระดับสี/คุณภาพที่เลือก (0 ธรรมดา · 1 ฟ้า · 2 ม่วง · 3 ส้ม) · null = ทุกระดับ
  autoMinQ?: number;               // อุปกรณ์: เก็บเฉพาะคุณภาพค่าสุ่ม (0–3) ตั้งแต่เท่านี้ขึ้นไป · 0 = ทุกระดับ
  autoExpFirst?: boolean;          // true = ตีมอนให้หมดก่อนค่อยเก็บของ
  autoAtkAll?: boolean;            // true = ตีทุกตัวในวง ไม่สนชนิดที่เลือก
  autoBuffOnly?: boolean;          // true = ใส่บัฟอย่างเดียว ไม่ตี ไม่เก็บของ
  autoPkOnly?: boolean;            // ช่อง PK: บอทยิงคนอย่างเดียว ไม่ตีมอน (ผู้ใช้สั่ง 2026-10-22)
  autoPkRevenge?: boolean;         // ช่อง PK: บอทตีเฉพาะมอน + ผู้เล่นที่ตีเราก่อน (ผู้ใช้สั่ง 2026-10-30 "เผื่อใครไม่อยู่จอแล้วตายจะได้สู้ได้บ้าง")
  pkHitBy?: Map<string, number>;   // ผู้เล่นที่ตีเรา (id → เวลาล่าสุด) ใช้กับ autoPkRevenge
  pkAt?: number;            // ตี/โดนผู้เล่นตีครั้งล่าสุด (ล็อกวาป PK_WARP_LOCK_MS)
  crystal?: { amt: number; until: number };   // โล่ผลึกศิลา: ดาเมจจากมอน/บอสที่ดูดซับได้อีก + หมดเวลา
  crystalCdAt?: number;     // จุดผลึกศิลาได้อีกครั้งเมื่อ
  autoPk?: boolean;                // ช่อง PK: บอทตีผู้เล่นในวงด้วย (ไม่ส่ง = เปิด · ผู้ใช้สั่ง 2026-10-21)
  pkScanAt?: number;
  autoKeepMp?: number;             // ใช้สกิลโจมตีเมื่อ SP ≥ % ของสูงสุด (0 = ไม่เก็บ)
  autoCenter?: Cell | null;        // วงบอท: จุดศูนย์กลาง = ช่องที่ยืนตอนกด AUTO (ปิด auto = ล้าง)
  nextLeashAt?: number;            // เวลาที่ auto จะพากลับเข้าวงได้อีกครั้ง
  autoSkill?: boolean;     // auto ตีมอนแล้วใช้สกิลโจมตีที่พร้อมใช้เองด้วย
  nextPotionAt: number;    // ยาเลือด: ใช้ได้อีกครั้งเมื่อ (คูลดาวน์แยกจากยา SP)
  nextSpPotionAt?: number; // ยา SP: ใช้ได้อีกครั้งเมื่อ (ใช้ยาเลือดไม่ติดคูลดาวน์ยา SP และกลับกัน)
  potionPref?: "small_first" | "big_first" | "small" | "big";   // บอทกินยา: เลือกขวดเล็ก/ใหญ่ (ไม่ตั้ง = เล็กก่อนแล้วค่อยใหญ่)
  potionCd?: Record<string, number>;
  loyBusy?: boolean;   // หน้ากิจกรรมลอยกระทง: กำลังทำรายการ (กันกดซ้อน)
  loyDone?: Map<string, ServerMsg>;   // ผลตาม reqId (กดซ้ำ = ผลเดิม)
  hwBusy?: boolean;   // หน้ากิจกรรมฮาโลวีน: กำลังทำรายการ (กันกดซ้อน)
  co?: Partial<Record<"inv" | "stats", { at: number; msg: ServerMsg | null; timer: ReturnType<typeof setTimeout> | null }>>;   // รวมข้อความ inv/stats ที่ถี่เกิน (coalesceSelf)
  hwDone?: Map<string, ServerMsg>;   // ผลตาม reqId (กดซ้ำ = ผลเดิม ไม่หักซ้ำ)   // คูลดาวน์เฉพาะชนิดของยาใหญ่ (item → ms ที่ใช้ได้อีกครั้ง)
  skill: string | null;               // สกิลที่รอใช้กับเป้าหมาย (ใช้เมื่อเข้าระยะ)
  dash: { to: Cell; moveAt: number } | null; // กำลังแดช: ถึงเวลา moveAt ย้ายตำแหน่งไป to (ท่าอื่นถูกบล็อกจนกว่า now ≥ dashEndAt)
  dashEndAt: number;    // แดชจบท่า (ms)
  dashReadyAt: number;  // แดชได้อีกครั้ง (คูลดาวน์)
  skillReady: Record<string, number>; // สกิล → เวลาที่ใช้ได้อีกครั้ง
  lastSkillAt?: number;
  lotusAt?: number;   // ร้อยกลีบล่าสุด (กันกดรัว)
  tpAt?: number;   // ยักษ์ช่างทอง: คำขอล่าสุด (กันกดรัว)
  rebirthAt?: number;   // กดจุติล่าสุด (กันกดรัว/จุติซ้อน)
  scaleExAt?: number;   // แลกเกล็ดเพชรล่าสุด (กันกดรัว)   // ใช้สกิลล่าสุดเมื่อไร (ชาละวันมงกุฎสาปแสงเล็ง)
  castUntil?: number;                 // กำลังทำท่าสกิลสายฤาษี: เดิน/แดช/ตีปกติไม่ได้จนถึงเวลานี้ (ms)
  lastCdMs?: number;                  // คูลดาวน์จริงของสกิลที่เพิ่งใช้ (หลังลดจากพาสซีฟ/DEX) — ส่งไปใน cast ให้วงคูลดาวน์บนปุ่มตรงกับ server
  pathSt?: PathState | null;          // สายที่เลือก + Mastery/โบนัสรวม (คิดใหม่ใน recalc · null = ไม่มีสาย/สวิตช์ปิด)
  skl?: SkillRt;            // สกิลที่ต้องเรียน (ขั้น B1) — undefined = สวิตช์ปิดหรือยังโหลดไม่เสร็จ
  hurtAt?: number;          // เวลาที่ถูกมอนตีล่าสุด (ใช้ตัดสินว่าอยู่ในการต่อสู้ไหมตอนรีเซ็ตสกิล)
  inv: Map<string, number>; // กระเป๋า (เฉพาะของซ้อนกองได้): item → จำนวน · อุปกรณ์อยู่ใน items
  items: ItemInst[];        // อุปกรณ์ทุกชิ้น (item-instance) ทั้งในกระเป๋า (slot null) และที่สวมอยู่
  gearV: number;            // 0 = ยังไม่ได้บันทึกแบบ instance (บันทึกครั้งแรกจะล้างจำนวนอุปกรณ์เดิมใน inventory) · 1 = แล้ว
  saved?: Snapshot | null;  // สิ่งที่เขียนลง D1 สำเร็จล่าสุด (saveDiff) · null/ไม่มี = รอบหน้าเขียนเต็ม · เข้าใหม่/ถูกเตะ/ล้ม = null
  nextHealAt?: number;      // เวลาที่ต้องเขียนเต็มซ้ำเพื่อซ่อมตัวเอง (ไม่ใช้ snapshot)
  gearRemoved: Set<string>; // instance ที่ถูกเอาออก (เช่น ส่งเควสเก็บของ) รอลบแถวตอนบันทึก
  enhBusy?: string | null;  // reqId ของการตีบวกที่กำลังบันทึกลง D1 (กำลังทำอยู่ = ไม่รับตีบวกซ้อน)
  enhAt?: number;           // เวลาที่รับคำขอตีบวกล่าสุด (จำกัดอัตรา)
  enhDone?: Map<string, ServerMsg>;   // reqId ที่ประมวลผลแล้ว → ผล (คำขอซ้ำได้ผลเดิม ไม่หักซ้ำ)
  quests: QuestLog;         // เควสที่รับอยู่ / ทำเสร็จแล้ว
  talk: string | null;      // NPC ที่กำลังเดินไปคุย
  npcAsk?: { npc: string; until: number };   // NPC ถามแล้ว รอคำตอบ (npc_yes ภายในเวลานี้เท่านั้น)
  equip: Equipped;          // ของที่ใส่อยู่ ช่อง → ชนิด (สำเนาจาก items ใช้คำนวณค่า/เขียน characters.equip)
  party?: { members: string[]; rev: number; loot?: string } | null;   // loot "random" = ของดรอปสุ่มให้สมาชิก (หน้าต่างค้นหาปาร์ตี้ "แบ่งของเท่ากัน")   // ปาตี้ (userId สมาชิกทุกคน รวมตัวเอง · cache จาก ChatHub ผ่าน partySet/partyOf) null/ไม่มี = ไม่ได้อยู่ปาตี้
  partyVKey?: string;       // ค่า HP ล่าสุดที่รายงาน hub แล้ว (ส่งเมื่อเปลี่ยนเท่านั้น)
  partyVAt?: number;        // เวลาที่รายงานล่าสุด (ถี่สุด PARTY_VITALS_MIN_MS)
  partyBeatAt?: number;     // เวลาที่ซิงก์กับ hub ล่าสุด (ซ้ำทุก PARTY_SYNC_BEAT_MS)
  mapId: string;            // แมพที่บันทึกลง D1 (เปลี่ยนตอนวาป)
  gear: Gear;               // ค่ารวมจากของที่ใส่อยู่
  cls?: ClassId | null;     // อาชีพถาวร (null/ไม่มี = ยังไม่มี) · เปลี่ยนได้ครั้งเดียวผ่าน choose_class
  clsBusy?: string | null;  // reqId ของการเลือกอาชีพที่กำลังบันทึก D1 (กำลังทำอยู่ = ไม่รับซ้ำ)
  clsTimes?: number[];      // เวลารับคำขอเลือกอาชีพล่าสุด (จำกัดอัตรา)
  clsDone?: Map<string, ServerMsg>;   // reqId ที่ประมวลผลสำเร็จแล้ว → ผลเดิม (คำขอซ้ำไม่แจกซ้ำ)
  fx?: StatusList;          // สถานะบัฟ/ดีบัฟ (B2 · หน่วยความจำล้วน ไม่เก็บ D1 · สวิตช์ปิด = ว่างเสมอ)
  fxSig?: string;           // ลายเซ็นสถานะที่ส่ง client ล่าสุด (ส่งเมื่อเปลี่ยนเท่านั้น)
  /** ร้านทอง (shared/mallConfig.ts): เวลาบัตร EXP ที่เหลือ (ms · ลดตอนออนไลน์) · บัตรรายเดือนหมดอายุ · ยังไม่โหลด/ไม่มีตาราง = undefined */
  storage?: { busy: boolean; times: number[]; slot?: number };   // คลังฝากของรวม: กันกดซ้ำ/อัตราการเรียก
  market?: { busy: string | null; done: Map<string, ServerMsg>; times: number[] };   // ตลาดผู้เล่น: กันกดซ้ำ/อัตราการเรียก
  originNew?: Map<string, string>;   // อุปกรณ์ที่เพิ่งได้ (id → ชื่อเจ้าของแรก) รอบันทึกลง item_origin
  mailSt?: { busy: string | null; done: Map<string, ServerMsg>; times: number[] };   // จดหมาย: กันกดซ้ำ (reqId) + จำกัดอัตรา
  giftSt?: { busy: string | null; done: Map<string, ServerMsg>; times: number[] };   // ส่งของขวัญจากร้านทอง: กันกดซ้ำ (reqId) + จำกัดอัตรา
  npKind?: NameplateKind;   // กรอบชื่อจากร้านทอง (ผู้ใช้สั่ง 2026-10-20)
  wingKind?: WingKind;  // ปีกคอสตูมที่สวมอยู่ (ซื้อในร้านทอง · โหลดจาก mall_log ตอนเข้าเกม)
  spwAt?: number;       // ปีก Siam Pass: เปลี่ยนสีครั้งล่าสุด (กันกดรัว)
  starterBusy?: boolean;       // กำลังรับชุดมือใหม่ (กันกดซ้อน)
  ownerKey?: string;
  petCardBusy?: boolean;
  vipPetBusy?: boolean;
  vipCardBusy?: boolean;       // กำลังใช้บัตร VIP (กันกดซ้อน)        // กำลังให้/ต่ออายุช้าง VIP       // กำลังใช้บัตรสัตว์เลี้ยง (กันกดซ้อน)           // เจ้าของของจากร้านทอง/สัตว์เลี้ยง = ตัวละคร (charOwner: user_id#created_at) · โหลดครั้งแรกที่ใช้
  costumeKind?: CostumeKind;   // สกินชุดที่ใส่อยู่ (ร้านทอง · ชุดครุฑ)
  cardMods?: CardMods;         // ผลรวมการ์ดที่ใส่ในอุปกรณ์ที่สวมอยู่ (คิดใน recalc)
  cbook?: import("../../shared/cardBook").CardBookState | null;   // ฝังสมุด (characters.card_book) · undefined = ยังไม่โหลด · null = ใช้ไม่ได้ (ยังไม่รัน migration 0056)
  gc?: import("../../shared/cardGacha").GcState | null;   // กาชาการ์ด (characters.card_gacha) · undefined = ยังไม่โหลด · null = ใช้ไม่ได้ (ยังไม่รัน migration 0058)
  gcFx?: GcFx;   // ผลจากการ์ดกาชาที่ใส่ (คิดใน recalc)
  amu?: PuroiAbilFx;   // ความสามารถพระเครื่องปู่ร้อยพระที่สวม (คิดใน recalc · ไม่มี = ไม่ได้สวม)
  cbookMods?: import("../../shared/cardBook").BookMods;           // ค่าพลังจากสมุด (คิดใหม่เมื่อฝัง/โหลด · server/src/cardBookServer.ts)
  riding?: boolean;            // ขี่สัตว์ขี่อยู่ (shared/mountConfig.ts · เดินเร็วขึ้น)
  saddle?: SaddleKey;          // ชุดอานที่ใส่ (เปลี่ยนแค่หน้าตา)
  rideId?: MountId;            // ตัวที่ขี่อยู่ (ควาย/ไก่ชนยักษ์)
  wskinKind?: WeaponSkinKind;   // สกินอาวุธที่ใส่อยู่ (ซื้อในร้านทอง · โหลดจาก mall_log ตอนเข้าเกม)
  vipOn?: boolean;   // สถานะ VIP ที่ประกาศไปแล้ว (เทียบกับบัตรรายวินาที)
  dropAt?: number;   // บัตร x2 ดรอป: เวลา tick ล่าสุดที่หักเวลา
  debtNoticeAt?: number;   // หนี้เบี้ย: แจ้งครั้งถัดไปได้เมื่อ
  mall?: { boostMs: number; cardUntil: number; bagPacks: number; at: number; savedBoostS: number; busy: string | null; done: Map<string, ServerMsg>; times: number[] };
  /** กาชาปีก: สถานะที่โหลดแล้ว (โหลดตอนเปิดหน้ากาชาครั้งแรก) · busy = คำขอที่กำลังทำ · done = ผลของคำขอล่าสุด (กดซ้ำ = ผลเดิม) */
  wg?: { state: WgState; busy: string | null; done: Map<string, ServerMsg>; times: number[] };
  petFoodBusy?: boolean;              // กำลังซื้ออาหารสัตว์ด้วยเบี้ย (บันทึก D1 อยู่ = ไม่รับซ้ำ)
  dgStay?: boolean;                   // กด "เล่นต่อ" หลังบอสดันเจี้ยนตาย: ไม่ถูกส่งกลับเมืองเองตอนครบเวลา
  shopBusy?: string | null;           // reqId ของการซื้อในร้านที่กำลังบันทึก D1 (กำลังทำอยู่ = ไม่รับซ้ำ/ไม่ให้ใช้เบี้ยที่อื่น)
  shopTimes?: number[];               // เวลารับคำขอซื้อล่าสุด (จำกัดอัตรา)
  shopDone?: Map<string, ServerMsg>;  // reqId ที่ซื้อสำเร็จแล้ว → ผลเดิม (คำขอซ้ำไม่หักซ้ำ)
  graceUntil?: number;                // หลังฟื้น (DEATH_REVIVE_ENABLED): ก่อนเวลานี้มอนทำดาเมจไม่ได้ (ไม่ใช่สถานะ fx ไม่ซ้อนกับของอื่น)
  pkDied?: boolean;                   // สลบจากผู้เล่น (PK) · ฟื้นแล้วได้เกราะอมตะ PK_REVIVE_SHIELD_MS
  pkShieldUntil?: number;
  pkDeaths?: number;
  aoeKill?: { at: number; n: number };   // ฆ่ามอนติดกันภายใน AOE_MONEY_WINDOW_MS (ตีวง) · ใช้ลดเบี้ย                  // ตายจากผู้เล่นติดกันกี่ครั้ง (ฟื้นที่เดิม) · ครบ PK_DEATHS_TO_TOWN = ต้องกลับเมือง · กลับเมือง = นับใหม่             // เกราะอมตะหลังฟื้นจาก PK: ก่อนเวลานี้ผู้เล่นตีไม่ได้ (มอนใช้ graceUntil)
  deadAt?: number;                    // เวลาที่สลบ (ครบ DEATH_AUTO_TOWN_MS ไม่เลือก = กลับเมืองให้เอง)
  reviveBusy?: string | null;         // reqId ของการคืนชีพที่กำลังบันทึก D1 (กำลังทำอยู่ = ไม่รับซ้ำ/ไม่กลับเมืองให้เอง)
  reviveTimes?: number[];             // เวลารับคำขอคืนชีพล่าสุด (จำกัดอัตรา)
  reviveDone?: Map<string, ServerMsg>;   // reqId ที่คืนชีพสำเร็จแล้ว → ผลเดิม (คำขอซ้ำไม่หักซ้ำ)
  seq?: number;             // หมายเลขรุ่นการเข้าห้องนี้ (เพิ่มทุกครั้งที่มีผู้เล่นเข้า) — แนบกับ welcome/warp ให้ client ทิ้งข้อความของรุ่นเก่า
  warpLockUntil?: number;   // เพิ่งเข้าแมพ: ก่อนเวลานี้ทางออกไม่พาวาปซ้ำ (กันเด้งต่อทันที/วาปซ้ำซ้อน)
  warping?: boolean;        // กำลังวาป (ครั้งเดียว)
  dgOpAt?: number;          // เวลาคำสั่งห้องดันเจี้ยนล่าสุด (จำกัดอัตรา)
  dgStatAt?: number;        // เวลาขอสถิติดันเจี้ยนล่าสุด (จำกัดอัตรา)
  dgBusy?: boolean;         // กำลังเปิดดันเจี้ยน (รอ ChatHub ตอบ · กันกดซ้ำหักรอบสองครั้ง)
  towerBusy?: boolean;      // กำลังเปิดหอคอย (รอ ChatHub ตอบ · กันกดซ้ำหักรอบสองครั้ง)
  towerBoxes?: number[];    // ชั้นบอสที่ได้กล่องในรอบหอคอยนี้ (หน้าสรุปจบรอบ)
}

/** สถานะสกิลที่ต้องเรียนของผู้เล่น (ค่าจริงอยู่ D1 · เขียนทันทีตอนเรียน/รีเซ็ต) */
interface SkillRt {
  levels: Record<string, number>;
  load?: Set<string>;                       // ชุดสกิลที่ใส่ช่อง (แคช · ล้างเมื่อสกิล/สาย/ชุดเปลี่ยน)
  spent: number;
  busy: string | null;                      // reqId ที่กำลังบันทึก
  done: Map<string, { what: "learn" | "reset" | "path"; code: SkillErrorCode | null }>;   // reqId ที่ประมวลผลแล้ว → ผล (ซ้ำ = ผลเดิม ไม่หักซ้ำ)
  times: number[];                          // เวลาที่รับคำขอล่าสุด (จำกัดอัตรา)
}

interface Mob extends Ent {
  kind: "mob";
  type: string;
  alive: boolean;
  hitBy?: Set<string>;      // บอส: userId ที่ตีโดน (นับเควสล่ามอนให้ทุกคนที่ร่วมตี ไม่ใช่แค่คนตีปิด · ผู้ใช้แจ้ง 2026-10-21) · ล้างตอนตาย
  respawnAt: number;
  home?: number;   // กองที่เกิด (Zone.parts) เมื่อมอนชนิดนี้มีหลายกอง · เกิดใหม่กองเดิม จำนวนต่อกองคงที่
  nextWanderAt: number;
  // ตีกลับ: ผู้เล่นที่กำลังไล่ตี / จุดที่โดนตีครั้งแรก (ไล่ได้ไม่เกิน MOB_CHASE_RANGE จากจุดนี้)
  aggro: string | null;
  aggroFrom: Cell | null;
  scanAt?: number;          // มอนตีก่อน (shared/aggroConfig.ts): มองหาผู้เล่นรอบถัดไป · หลังเลิกไล่พักก่อนมองใหม่
  nextAttackAt: number;
  chaseKey: string | null;
  /** ออร่า/สถานะธาตุ (S2) เก็บในหน่วยความจำ ไม่มี timer ต่อมอน: ตรวจหมดอายุใน tick เดียวของแมพ เฉพาะมอนใน elemActive */
  elem: ElemState;
  auraRefreshed: Set<Element>;
  auraSentAt?: number;   // บอสโลก: ส่ง aura ล่าสุดเมื่อไร (จำกัดความถี่)
  fx?: StatusList;          // สถานะบัฟ/ดีบัฟของมอน (B2)
  fxSig?: string;
  regen?: RegenState;       // จับเวลาเลือดฟื้น (MONSTER_REGEN_ENABLED) · สร้างตอนเห็นครั้งแรก/เกิดใหม่
  cast?: { skill: MobSkill; at: number; endAt: number; done: boolean; x: number; y: number; dx?: number; dy?: number; areas?: SkillArea[]; hitN?: number; marks?: string[]; pullAt?: number };   // marks = ผู้เล่นที่ติดกรงอัสนี
  chargeAt?: number;        // ผลักถอยได้อีกเมื่อไร (def.charge) ·   // บอสกำลังร่ายสกิล (shared/mobSkills.ts)
  skillAt?: Record<string, number>;   // สกิลไหนพร้อมใช้เมื่อไร (ms)
  skillFirstAt?: number;
  loopIdx?: number;         // ลำดับท่าถัดไปใน MOB_SKILL_LOOP
  rage?: boolean;           // เข้าร่างคลั่งแล้ว (MOB_RAGE) · ล้างตอนตาย
  summoned?: boolean;       // เรียกลูกน้องแล้ว (MOB_SUMMON) · ล้างตอนตาย
  summonAt?: number;        // กำลังเรียก: ลูกน้องเกิดตอนนี้ (ยืนนิ่งระหว่างเตือน)
  summonPts?: Cell[];       // จุดเกิดลูกน้อง (ล็อกตอนเริ่มเตือน)
  minionIds?: string[];     // ลูกน้องที่เรียกไว้ (บอสตาย = หายไป)
  fleeUntil?: number;       // นักธนูถอยหนี: ระหว่างนี้ไม่หยุดเดินยิง
  rushing?: boolean;        // คชสารกำลังพุ่งชน (moveMs เร็ว) · ชนแล้ว/เลิกไล่/หมดเวลา = คืนความเร็ว
  rushUntil?: number;       // พุ่งชนได้ถึงเมื่อไร (ไม่วิ่งเร็วไล่ทั้งแมพ)
  rushCdAt?: number;        // พุ่งชนครั้งถัดไปได้เมื่อไร (นับตั้งแต่เริ่มพุ่ง · หลบได้ก็ไม่พุ่งซ้ำทันที)
  strikeAt?: number;        // ร่างคลั่งรามสูร: ฟ้าผ่าสุ่มรอบถัดไป
  windAt?: number;          // พระพายพิโรธ: ลมดันรอบถัดไป
  windTurnAt?: number;      // พระพายพิโรธ: เปลี่ยนทิศลมครั้งถัดไป
  windDir?: { dx: number; dy: number };
  blinkUntil?: number;      // ปีศาจหงายหลังหายตัว: ระหว่างนี้ไม่ขยับ/ไม่ตี (ย้ายไปหลังเป้าแล้ว รอโผล่)
  blinkCdAt?: number;       // หายตัวครั้งถัดไปได้เมื่อไร
  regenSentAt?: number;     // ส่ง mob_hp ล่าสุดเมื่อไร (จำกัดความถี่)
}

type Entity = Player | Mob;

/** ผีที่หมอผีเรียก (shared/summonConfig.ts) · เก็บแยกจาก mobs (ไม่โดนสกิล/บอท/นับมอนของระบบอื่น) · client วาดเป็นมอนที่มี ally = id เจ้าของ */
interface Summon extends Ent {
  kind: "summon";
  punches?: number;         // กุมารร่างล่ำ: นับหมัด (ครบ KUMAN_WAVE.every = คลื่นพลัง)
  holdUntil?: number;       // กุมารร่างล่ำกำลังเบ่ง/ปล่อยคลื่น: ยืนนิ่ง ไม่เดิน ไม่เปลี่ยนเป้า (ท่าชาร์จไม่ถูกท่าเดินขัด)
  key: string;              // ชนิดใน SUMMONS
  def: SummonDef;
  owner: string;            // id ผู้เล่นเจ้าของ
  bornAt: number;
  endAt: number;
  nextAttackAt: number;
  target: string | null;    // id มอนที่กำลังตี
  chaseKey: string | null;
  /** มอนที่หาทางเดินไปไม่ได้ (อยู่อีกฝั่งน้ำ/หน้าผา) → เวลาที่เลิกข้าม · กัน A* เต็ม 6000 ช่องซ้ำทุก tick (เซิร์ฟแลคเพราะกุมาร · 2026-11-03) */
  noPath?: Map<string, number>;
  /** หาทางใหม่ได้อีกเมื่อไร (ms) · ไล่มอนที่เดินอยู่ = เป้าเปลี่ยนช่องทุกก้าว ไม่ต้องคำนวณทุกก้าว */
  nextPathAt?: number;
}
const SUMMON_REPATH_MS = 400;      // ผีหาทางใหม่ได้ไม่ถี่กว่านี้ (ยกเว้นยังไม่มีทาง)
const SUMMON_NOPATH_MS = 4000;     // เป้าที่ไปไม่ถึง: ข้ามไปก่อนเท่านี้
const SUMMON_FOLLOW_FAIL_MS = 1500; // ตามเจ้าของไม่ได้ (หาทางไม่เจอ): รอเท่านี้ก่อนลองใหม่ (เกินระยะ = วาปไปหาเจ้าของเองอยู่แล้ว)

/** วงดาเมจต่อเนื่องที่พื้น (สกิล zone) */
interface Zone { owner: string; skill: string; x: number; y: number; r: number; max: number; pct: number; magic: boolean; nextAt: number; left: number }

/**
 * 1 instance = 1 แมพ
 * server เป็นผู้ตัดสินทุกอย่าง: client ส่งแค่ความตั้งใจ (เดินไปช่องนี้ / ตีตัวนี้ / เปิด auto)
 */
/** (เลิกดรอปแล้ว · ตารางว่าง) ยาที่เคยดรอปจากมอนทุกตัว */
const POTION_DROPS: { item: string; chance: number }[] = [];   // ผู้ใช้สั่ง (2026-10-11): เอาขวดยา (แดง/ฟ้า) ออกจากของที่มอนทุกตัวดรอป · ซื้อที่แม่ค้าอย่างเดียว
/** ตีบวกสำเร็จถึงระดับนี้ขึ้นไป (+8 ขึ้นไป · ผู้ใช้สั่ง 2026-10-12 เดิม +7) = ประกาศทั่วโลก · client: +7–+9 สีทอง · +10 สีรุ้ง */
export const ENHANCE_ANNOUNCE_MIN = 8;
export const ENHANCE_ANNOUNCE_MUTE: ReadonlySet<string> = new Set<string>();
/** วัสดุตีบวกที่มอนทุกตัวดรอปตอนตาย (ผู้ใช้สั่ง): สุ่มแยกจากยาและของประจำตัวมอน · เหล็กกล้า (mat_enh_a) 10% */
import { MATERIAL_DROPS as MATERIAL_DROPS_T } from "../../shared/dropTables";
import { SHAMAN_SKILL_FX, shamanHits, shamanSummonMs } from "../../shared/shamanFx";
import { SHAMAN_CAST_MS } from "../../shared/shamanCast";
import { SPW_ITEM, SPW_NAME, SPW_COLOR_INFO, isSpwKind, spwColorCheck, spwColorPick, spwKind, spassWingStats, type SpwColor } from "../../shared/spassWing";
import { SW2_ITEM, SW2_NAME, SW2_COLOR_INFO, isSw2Color, isSw2Kind, sw2ColorCheck, sw2ColorPick, sw2Kind, type Sw2Color } from "../../shared/spassWing";
import { VIP_AUTOLOOT_DEFAULT, VIP_AUTOLOOT_ENABLED, VIP_AUTOSELL_LOG_MS, autoSellMerge, autoSellAdd, autoSellDue, autoSellPrice, autoSellText, parseGearQs, parseGearTypes, type AutoSellBatch } from "../../shared/vipAutoSell";
import { KUMAN_WAVE, SUMMONS, SUMMON_BONUS_STATS, SUMMON_ENABLED, SUMMON_FOLLOW, SUMMON_LEASH, SUMMON_PK_MUL, SUMMON_SEEK, SUMMON_TAUNT_RANGE, SUMMON_TOTAL_MAX, emptySummonBonus, isSummonKind, type SummonBonus, type SummonDef } from "../../shared/summonConfig";
export const MATERIAL_DROPS = MATERIAL_DROPS_T;   // ย้ายไป shared/dropTables.ts (สมุดมอนสเตอร์ฝั่ง client ใช้ด้วย) · export ต่อไว้ให้เทสต์เดิม
function rollPotion(): string | null {
  let r = Math.random();
  for (const d of POTION_DROPS) { if (r < d.chance) return d.item; r -= d.chance; }
  return null;
}

const WINDUP_LEAD_MS = 50;
/** auto: เลือดต่ำกว่าสัดส่วนนี้ของเลือดสูงสุด = ใช้สกิลฮีล (ตั้งเอง 70% ปรับได้) */
const AUTO_HEAL_BELOW = 0.7;

/** โอนย้ายตีบวกอัตโนมัติตอนสวมชิ้นใหม่ · ปิด (ผู้ใช้สั่ง 2026-10-21 เอาออก) */
const ENHANCE_TRANSFER_ENABLED = false;
/** ดาเมจบอสโลกแยกที่มา (log ตอนจบ) · at = ตีธรรมดา · sk = สกิล · sm = ผี/กุมาร · n = ครั้งที่โดน · c = ครั้งที่คริ · first/last = เวลาตีครั้งแรก/ล่าสุด */
interface WbBreak { at: number; sk: number; sm: number; n: number; c: number; first: number; last: number }

/** คูลดาวน์ยันต์ (คงกระพัน 5 นาที · มหาอุด · เวสสุวรรณ ฯลฯ) ฝากไปกับคูลดาวน์สกิลตอนวาป/เปลี่ยนช่อง/ต่อใหม่ (คีย์ "yan:<ชื่อ>") · เดิมไม่ฝาก = วาปแล้วคูลดาวน์หาย ฟื้นซ้ำได้ */
const yanCdKeys = (y: Record<string, number | undefined> | undefined): Record<string, number> => Object.fromEntries(Object.entries(y ?? {}).filter(([, v]) => typeof v === "number" && v > Date.now()).map(([k, v]) => [`yan:${k}`, v as number]));
function splitYanCd(cd: Record<string, number>): { cd: Record<string, number>; yan: Record<string, number> | null } {
  const out: Record<string, number> = {}, yan: Record<string, number> = {};
  for (const [k, v] of Object.entries(cd)) if (k.startsWith("yan:")) yan[k.slice(4)] = v; else out[k] = v;
  return { cd: out, yan: Object.keys(yan).length ? yan : null };
}

/** ข้อมูลบัญชีของหน้ากิจกรรมลอยกระทง (โหลดทุกครั้งที่ทำรายการ) */
interface LoyCtx { db: PDb; owner: string; gold: number; bought: number; shop: Record<string, number>; topGot: number[]; top: number }

export class MapRoom extends DurableObject<Env> {
  private players = new Map<string, Player>();
  private mobs = new Map<string, Mob>();
  private summons = new Map<string, Summon>();
  private summonSeq = 0;
  private ground = new Map<string, GroundItem & { owner: string; roll?: GearRoll; at?: number }>(); // ของหล่นบนพื้น · owner = ผู้ฆ่า เห็นและเก็บได้คนเดียว (คนอื่นไม่ได้รับข้อความ drop)
  private groundExpire = new Map<string, number>(); // id ของบนพื้น → เวลาที่จะหาย
  private groundSeq = 0;
  private loop: ReturnType<typeof setInterval> | null = null;
  private awakeSince = 0;   // เวลาที่ลูปห้องเริ่มทำงาน (ใช้ log ว่าห้องตื่นนานแค่ไหน)
  /** ห้องดันเจี้ยนถ้ำกระจกมายา (null = แมพปกติ/หอคอย): 1 ปาร์ตี้ = 1 ห้อง · done = บอสตายแล้ว */
  private dungeon: { inst: string; done: boolean; endAt: number; allDeadAt: number; dmg: Map<string, { name: string; cls: string | null; dmg: number }>; prevHp: number;
    /** ปุ่มพร้อม: leader/members จากสิทธิ์เข้าห้อง (ChatHub) · goAt = เวลาที่บอสเริ่ม (0 = ยังรอ) · readySig = สถานะล่าสุดที่ส่งไปแล้ว */
    leader: string; members: string[]; ready: Set<string>; goAt: number; started: boolean; readySig: string;
    /** ดันเจี้ยนไหน/ระดับไหน (shared/dungeon.ts) */
    def?: DungeonDef; tier?: DungeonTier } | null = null;
  private lockNoticeAt = new Map<string, number>();
  private bossFights = new Map<string, BossFight>();   // บอสดันเจี้ยน (MobDef.bossFight) 1 ตัว = 1 ตัวควบคุม สร้างตอน tick ครั้งแรก
  /** ลูกน้องที่บอสเรียก (ปู่ร้อยพระ): id มอน → หมดเวลาเมื่อไร (Infinity = อยู่จนโดนตีแตก) · ตายแล้วลบออกจาก mobs */
  private minionUntil = new Map<string, number>();
  private minionSeq = 0;
  /** วงไฟค้างพื้นจากฝนเพลิงลงกา (MobSkill.burnMs): เผาผู้เล่นในวงทุก 1 วิ ตัวคูณ ATK ของมอนเจ้าของ */
  private burnZones: { mob: string; areas: SkillArea[]; until: number; next: number; mul: number; ice?: boolean }[] = [];   // ice = พื้นน้ำแข็งลื่น (ไถล)
  /** รูปปั้นน้ำแข็งของนางพญา: sid = มอนรูปปั้น · pid = คนที่ถูกแช่ · ตีครบ need = แตกก่อน (โดน mult) · หมดเวลา = แตกเอง (โดน mult×2) */
  private statues: { mob: string; sid: string; pid: string; until: number; hits: number; need: number; mult: number; shown?: number; x: number; y: number }[] = [];
  /** ฟ้าผ่าที่เตือนแล้วรอลง (ร่างคลั่งรามสูร MOB_RAGE_STRIKE): ถึงเวลา at = คนในวงโดนตัวคูณ ATK mult */
  private strikes: { mob: string; areas: SkillArea[]; at: number; mult: number }[] = [];
  /** แทงที่ 2 ขึ้นไปของมอนแทงคู่ (MobDef.twin): ถึงเวลา at = แทงเป้าซ้ำ (ยังอยู่ในระยะ · หลบได้) */
  private stabs: { mob: string; pid: string; at: number; mult: number; aoe?: number }[] = [];   // aoe = หมุนฟันรอบตัว (ทุกคนในรัศมี)
  /** พายุหมุนไล่ล่าของพระพาย: ไล่ผู้เล่น pid (ตำแหน่งทศนิยม หน่วยช่อง) จนถึง until · โดนแล้วลอย (มึน) · ตีคนเดิมซ้ำได้ทุก 1 วิ */
  private tornados: { mob: string; pid: string; x: number; y: number; until: number; last: number; mult: number; speed: number; airMs: number; }[] = [];
  private tornadoSentAt = 0;
  /** พายุหมุนตีคนเดิมได้อีกเมื่อไร (ร่วมทุกลูกของบอสตัวเดียวกัน · key = mob:pid) · เว้นนานกว่าเวลาลอย กันลอยค้างทั้ง 6 วิ */
  private tornadoHitAt = new Map<string, number>();
  private elemActive = new Set<Mob>();   // มอนที่ยังมีออร่า/สถานะธาตุ (ตรวจใน tick)
  private fxActive = new Set<Entity>();   // entity ที่ยังมีสถานะบัฟ/ดีบัฟ (B2 · ตรวจใน tick เดียว)
  private pathEl: string | null = null;   // ธาตุของสกิลสายที่กำลังตี (ตั้งเฉพาะช่วงตีของท่านั้น แล้วล้าง)
  private zones: Zone[] = [];             // วงดาเมจที่พื้น (B2)
  /** ฮิตที่เหลือของสกิลตีหลายครั้ง (ยิงทีละฮิต เว้น SKILL_HIT_GAP_MS) */
  /** ดาเมจที่รอจังหวะกระแทกของท่าง้าง (SKILL_WINDUP_MS) */
  private windups: { at: number; run: (now: number) => void }[] = [];
  /** กำลังลงดาเมจตามแผนเฟรมเอฟเฟกต์ของสกิล (SKILL_HIT_PLAN): ข้อความ hit ติด skill:true ให้ client ไม่เล่นท่าตีปกติ/ไม่ยิงลูกไฟทับ (ผู้ใช้แจ้ง 2026-10-29) */
  private planHitCtx = false;
  private hitSeries: { owner: string; mob: string; left: number; nextAt: number; pct: number; magic: boolean; factor: number; landed: boolean; stunMs: number }[] = [];
  private joinSeq = 0;
  private leftWs = new WeakSet<WebSocket>();   // socket ของผู้เล่นที่วาปออกไปแล้ว: ข้อความที่ยังส่งมาช้า ๆ ถูกทิ้งเงียบ ๆ (เดิม server ปิด socket ด้วย 4000 ทำให้ client ต่อใหม่ซ้อนกับวาป)
  private auraDirty = new Set<Mob>();     // มอนที่ออร่าเปลี่ยนใน tick นี้ → ส่งข้อความ aura รอบเดียวท้าย tick (รวมต่อมอนต่อ tick ไม่ท่วม)
  private nextSaveAt = 0;
  private nextIdleAt = 0;
  private nextAoiAt = 0;
  private dgAgainN = 0; private dgAgainLogAt = 0;   // log [dungeon-again] แบบรวมยอด
  private egressBytes = 0; private egressMsgs = 0; private nextEgressAt = 0; private egressTypes = new Map<string, number>();   // วัดข้อมูลที่ส่งออกจากห้องนี้ (ไว้ประเมินค่าใช้จ่ายถ้าย้ายโฮสต์ · ดูด้วย wrangler tail: [egress])
  /** แมพของห้องนี้ (รู้ตอนผู้เล่นคนแรกเข้า: Worker ส่ง id แมพมากับ X-Character) */
  private map!: GameMap;
  /** ตัวละครประกอบฉาก (ไม่อยู่ใน players · null = ห้องนี้ไม่มี) */
  private ambient: AmbientCrowd | null = null;
  private channel = DEFAULT_CHANNEL;   // ช่องของห้องนี้ (Worker ใส่ X-Channel · ห้องหนึ่งช่องเดียวตลอด)
  private get room(): string { return this.dungeon ? `${this.map.id}^${this.dungeon.inst}` : this.tower ? `${TOWER_ID}^${this.tower.inst}` : this.rk ? `${this.map.id}^${this.rk.m.inst}` : this.gs ? `${this.map.id}^${this.gs.inst}` : roomName(this.map.id, this.channel); }
  /** ห้องดวล 1v1 (null = แมพปกติ): ยก/เวลา/ผล server/src/rdRoom.ts · สิทธิ์จาก ChatHub (Worker ส่ง X-Duel) */
  private rk: RdRoom | null = null;
  /** ห้องศึกชิงเมือง (null = แมพปกติ): ช่วง/ตัวสำรอง/สถิติ/ผล server/src/gsRoom.ts · สิทธิ์จาก ChatHub (Worker ส่ง X-Siege) */
  private gs: GsRoom | null = null;
  /** ช่องที่ปิดเพิ่ม (ประตูที่ยังไม่พัง + ศิลาเมือง) index = y*W+x · แมพของห้องศึกเช็กเพิ่มจากแมพจริง (gsMapOf) */
  private gsBlock = new Set<number>();
  private gsGuardSeq = 0;
  private gsGuardQ: number[] = [];   // เวลาเกิดใหม่ของทหารยามที่ตาย
  private gsCannonQ: { at: number; id: string; fort: GsFortKey; side: GsSide }[] = [];   // ปืนใหญ่: ดาเมจลงตอนเฟรม 3 (~250 ms หลัง fx)
  private gsDown: GsStructKey[] = [];   // สิ่งก่อสร้างที่พังรอเอาออก (ทำใน tick ไม่แทรกกลางการตี)
  private gsHpAt = 0;
  /** คนฆ่าล่าสุด (ตั้งก่อน knockOut · ศึกชิงเมือง) */
  private gsKiller: { uid: string | null; side: GsSide | null; name: string } | null = null;
  private gsBounce = new Map<string, number>();   // uid → เวลาส่งกลับ (ตัวสำรองไม่มีช่อง · หน่วงให้เห็นข้อความก่อน)
  /** ห้องแมตช์ (ดวล/ศึก) ยังเดินอยู่ = ไม่หยุด loop แม้ไม่มีคน (นับเวลาหลุด/เวลาแมตช์) */
  private get matchBusy(): boolean { return !!this.rk?.busy || !!this.gs?.busy; }
  /** ผู้เล่นที่ถูกจับคู่ดวลแล้ว รอหน้า VS ก่อนวาป (ห้องปกติ): uid → ตัวจับเวลา */
  private rdPend = new Map<string, ReturnType<typeof setTimeout>>();
  /** ห้องหอคอย (null = แมพปกติ): 1 ปาร์ตี้ = 1 ห้อง · ชั้นปัจจุบัน/สถานะเคลียร์ (shared/tower.ts) */
  /** บอสโลก (ห้องลาน world-boss เท่านั้น · shared/worldBoss.ts): รอบ = เวลาเกิด · dmg = ดาเมจรายคน (userId) · done = จบแล้ว (ตาย/หนี) */
  private wbHpSent = -1; private wbHpAt = 0;
  private wb: { at: number; endAt: number; mob: string; maxHp: number; bossId: string | null; dmg: Map<string, { name: string; dmg: number; bd?: WbBreak }>; hp: number; done: "killed" | "fled" | null; doneAt: number; sendAt: number;
    /** บอสโลกหลายช่อง (2026-10-26): ดาเมจที่ยังไม่ส่งตัวกลาง · ผลรวมล่าสุดจากตัวกลาง (เลือด/อันดับรวมทุกช่อง) */
    pend: Map<string, { n: string; d: number }>; syncAt: number; syncing: boolean; glob: WbSyncResult | null;
    /** เลือดที่บอสได้คืนในห้องนี้ (โล่ดูด/ฮีล) ที่ยังไม่ส่งตัวกลาง */
    restore?: number; restoreE?: number } | null = null;
  private tower: { inst: string; floor: number; cleared: boolean; nextAt: number; allDeadAt: number; done: boolean; mobSeq: number; endAt: number; bossHp: number; bossAt: number; dmg: Map<string, { name: string; dmg: number }>; hp: Map<string, number>; dmgAt: number; dmgSig: string; bossSeen: Set<string>; bossId: string | null; waves: WaveMob[][]; wave: number; waveAt: number; runAt: number } | null = null;   // runAt = เวลาเริ่มรอบ (จับเวลาอันดับรายสัปดาห์)

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    // ธาตุที่พิมพ์ผิดในข้อมูลมอน/สกิล = ถือเป็นไร้ธาตุ (ไม่ล้ม) แต่เตือนใน log ให้เจ้าของเกมแก้
    const bad = [...badElements(MOBS), ...badElements(SKILLS)];
    if (bad.length) console.warn(`[element] ธาตุไม่รู้จัก (ถือเป็นไร้ธาตุ): ${bad.join(", ")}`);
    // ถ้า DO ถูกโหลดใหม่ สถานะในหน่วยความจำหายหมด → ปิด socket ค้างให้ client เข้าใหม่
    for (const ws of ctx.getWebSockets()) {
      try { ws.close(4000, "server restarted"); } catch { /* ignore */ }
    }
  }

  // ---------- การเชื่อมต่อ ----------

  /** เลขรุ่น "2026-10-15-158" → ตัวเลขเทียบทีละช่อง: a ใหม่กว่า b ไหม */
  private static buildNewer(a: string, b: string): boolean {
    const x = a.split("-").map(Number), y = b.split("-").map(Number);
    for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d > 0; }
    return false;
  }
  private restarting = false;
  /**
   * Durable Object ที่มีผู้เล่นอยู่ไม่ถูก Cloudflare รีสตาร์ตเองหลัง deploy (ค้างโค้ดเก่าได้นานเป็นชั่วโมง · เคยทำให้ร้านทอง/บัตรขึ้น "ไม่พบสินค้า")
   * Worker ใส่เลขรุ่นของตัวเองมาใน X-Build: ถ้าใหม่กว่าโค้ดของห้องนี้ → บันทึกผู้เล่นทุกคน ปิดการเชื่อมต่อ (1012 = ต่อใหม่) แล้ว abort ให้เริ่มห้องใหม่ด้วยโค้ดล่าสุด
   * ไม่ทำกับห้องดันเจี้ยน/หอคอยที่กำลังเล่นอยู่ (กันตัดกลางรอบ) · คืน true = กำลังรีสตาร์ต ให้ตอบ 503 (client ต่อใหม่เอง)
   */
  private async restartIfStale(build: string | null): Promise<boolean> {
    if (this.restarting) return true;
    // BUILD_RESTART "0" (VPS): ctx.abort ของตัวจำลองไม่สร้างห้องใหม่ → ห้องค้าง restarting ตอบ 503 ถาวร + ระหว่างอัปเดตทีละโปรเซสเตะทั้งห้องของโปรเซสเก่า (ตรวจบั๊ก 2026-11-15) · การอัปเดตทีละโปรเซส drain ห้องเอง
    if (this.env.BUILD_RESTART === "0" || !build || !MapRoom.buildNewer(build, RELEASE.id) || this.dungeon || this.tower || this.rk || this.gs) return false;
    this.restarting = true;
    console.warn("[restart] ห้องรันโค้ดเก่า", RELEASE.id, "→", build, "ผู้เล่น", this.players.size);
    try { await Promise.all([...this.players.values()].map((p) => this.saveFinal(p))); } catch (e) { console.error("[restart] save ล้ม", e); }
    for (const p of this.players.values()) { try { this.closeWs(p.ws, 1012, "new build"); } catch { /* ignore */ } }
    this.ctx.abort("new build");
    return true;
  }

  async fetch(req: Request): Promise<Response> {
    const joinT0 = Date.now(), joinStage: string[] = [];   // วินิจฉัยหน้าโหลดค้าง 96% (ฉากพร้อมแต่ไม่ได้ welcome): เข้าห้องช้าเกิน 3 วิ = log ขั้นที่ใช้เวลา
    if (await this.restartIfStale(req.headers.get("X-Build"))) return new Response("restarting", { status: 503 });
    if (this.draining) return new Response("updating", { status: 503 });   // กำลังอัปเดต: ให้ client ลองต่อใหม่ (ไปโปรเซสที่พร้อม)
    // X-Character ถูกใส่โดย Worker หลังตรวจ token และโหลดจาก D1 แล้วเท่านั้น
    let ch: JoinCharacter;
    try { ch = JSON.parse(req.headers.get("X-Character") ?? ""); }
    catch { return new Response("bad request", { status: 400 }); }
    if (ch.map === TOWER_ID && !this.map) {   // ห้องหอคอย: Worker ส่งสิทธิ์จาก ChatHub มาใน X-Tower เท่านั้น (ไม่มี = ปฏิเสธ)
      let t: { inst?: unknown; floor?: unknown; runAt?: unknown } = {};
      try { t = JSON.parse(req.headers.get("X-Tower") ?? ""); } catch { /* ไม่มี */ }
      const t0 = Date.now(), ra = Number(t.runAt), runAt = Number.isFinite(ra) && ra <= t0 && ra > t0 - 86_400_000 ? ra : t0;   // ห้องสร้างใหม่กลางรอบ (โปรเซสรีสตาร์ต): จับเวลาต่อจากเวลาเริ่มรอบเดิมที่ ChatHub จำไว้ (เดิมเริ่มนับใหม่ = เวลาอันดับสั้นผิดจริง ตรวจบั๊ก 2026-11-15)
      if (typeof t.inst !== "string" || !t.inst || !TOWER_ENABLED) return new Response("no tower pass", { status: 403 });
      this.map = getMap(TOWER_ID);
      this.tower = { inst: t.inst, floor: Math.min(TOWER_FLOORS, Math.max(1, Math.floor(Number(t.floor)) || 1)), cleared: false, nextAt: 0, allDeadAt: 0, done: false, mobSeq: 0, endAt: 0, bossHp: 100, bossAt: 0, dmg: new Map(), hp: new Map(), dmgAt: 0, dmgSig: "", bossSeen: new Set(), bossId: null, waves: [], wave: 0, waveAt: 0, runAt };
      this.spawnTowerFloor(Date.now());
    }
    if (isDungeonMap(ch.map) && !this.map) {   // ห้องดันเจี้ยน: Worker ส่งสิทธิ์จาก ChatHub มาใน X-Dungeon เท่านั้น (ไม่มี = ปฏิเสธ)
      let d: { inst?: unknown; leader?: unknown; members?: unknown; tier?: unknown } = {};
      try { d = JSON.parse(req.headers.get("X-Dungeon") ?? ""); } catch { /* ไม่มี */ }
      if (typeof d.inst !== "string" || !d.inst) return new Response("no dungeon pass", { status: 403 });
      this.map = getMap(ch.map);
      const def = dungeonByMap(ch.map)!, tier = dungeonTier(def, d.tier);
      const members = Array.isArray(d.members) ? d.members.filter((u): u is string => typeof u === "string").slice(0, 8) : [];
      this.dungeon = { inst: d.inst, done: false, endAt: 0, allDeadAt: 0, dmg: new Map(), prevHp: 0, leader: typeof d.leader === "string" ? d.leader : "", members, ready: new Set(), goAt: 0, started: false, readySig: "", def, tier };
      this.spawnMobs();
      for (const m of this.mobs.values()) if (MOBS[m.type]?.bossFight && m.type !== tier.mob && MOBS[tier.mob]) { m.type = tier.mob; m.hp = m.maxHp = MOBS[tier.mob].maxHp; }   // บอสตามระดับที่เลือก
      for (const m of this.mobs.values()) if (MOBS[m.type]?.bossFight) m.hp = m.maxHp = Math.max(1, Math.round(MOBS[m.type].maxHp * this.dgHpMul()));   // โซโล่ = เลือดบอสลดลง
    }
    if (isDuelMap(ch.map) && !this.map) {   // ห้องดวล: Worker ส่งสิทธิ์จาก ChatHub มาใน X-Duel เท่านั้น (ไม่มี = ปฏิเสธ)
      let d: { m?: RdMatch } = {};
      try { d = JSON.parse(req.headers.get("X-Duel") ?? ""); } catch { /* ไม่มี */ }
      const m = d.m;
      if (!m || typeof m.inst !== "string" || m.map !== ch.map || !m.red?.uid || !m.blue?.uid) return new Response("no duel pass", { status: 403 });
      this.map = getMap(ch.map);
      this.rk = new RdRoom(m, this.rdHost());
    }
    if (this.rk && this.rk.m.red.uid !== ch.userId && this.rk.m.blue.uid !== ch.userId) return new Response("not in this duel", { status: 403 });   // ห้องดวลเข้าได้เฉพาะคู่ดวล
    if (isGsMap(ch.map) && !this.map) {   // ห้องศึกชิงเมือง: Worker ส่งสิทธิ์จาก ChatHub มาใน X-Siege เท่านั้น (ไม่มี = ปฏิเสธ)
      let d: GsPass | null = null;
      try { d = JSON.parse(req.headers.get("X-Siege") ?? "") as GsPass; } catch { /* ไม่มี */ }
      if (!d || typeof d.inst !== "string" || !d.inst || !d.red || !d.blue || !Array.isArray(d.red.main) || !Array.isArray(d.blue.main) || !Number.isFinite(d.startAt)) return new Response("no siege pass", { status: 403 });
      d = { ...d, red: { ...d.red, subs: Array.isArray(d.red.subs) ? d.red.subs : [] }, blue: { ...d.blue, subs: Array.isArray(d.blue.subs) ? d.blue.subs : [] } };
      this.map = this.gsMapOf(getMap(ch.map));
      this.gs = new GsRoom(d, this.gsHost());
      this.gsSetup(Date.now());
    }
    if (this.gs) { const why = this.gs.admit(ch.userId); if (why) return new Response(why, { status: 403 }); }   // ห้องศึก: เฉพาะรายชื่อ 2 ฝ่าย (ตัวสำรองไม่มีช่อง = รับเข้าแล้วส่งกลับใน gs.joined ไม่ปฏิเสธ กัน client ต่อใหม่วนซ้ำ)
    if (!this.map) { this.map = getMap(ch.map); this.channel = normChannel(req.headers.get("X-Channel")); this.spawnMobs(); }

    // อุปกรณ์แบบ instance: ถ้าตัวเก่ายังอยู่ในห้องใช้ของในหน่วยความจำ ไม่งั้นโหลดจาก D1 (ข้อมูลเดิม gear_v = 0 → แปลงตอนนี้ ไม่ซ้ำเพราะรหัสกำหนดได้)
    let carried: { items: ItemInst[]; gearV: number; removed: Set<string> } | null = null;
    // ตัวก่อนหน้าเพิ่งหลุด/วาปและ save ตอนออกยังไม่จบ: Worker อ่าน D1 มาก่อนที่ save จะ commit ข้อมูลใน ch จึงเก่ากว่าจริง
    // รอให้ save จบ แล้วใช้ค่าสดของตัวนั้นแทน (ไม่งั้นรอบบันทึกถัดไปของตัวใหม่เขียนค่าเก่าทับ = ของหาย/เบี้ยกลับ)
    const departed = this.leaving.get(ch.userId);
    if (departed) {
      await departed.done; joinStage.push(`รอsaveตัวเก่า ${Date.now() - joinT0}ms`);
      const d = departed.p;
      console.warn("[rejoin-wait] เข้าใหม่ระหว่าง save ตอนออกยังไม่จบ ใช้ค่าสดของตัวเก่า", JSON.stringify({ user: ch.userId, d1Money: ch.money ?? 0, liveMoney: d.money }));
      carried = { items: d.items, gearV: d.gearV, removed: d.gearRemoved };
      ch = { ...ch, level: d.level, exp: d.exp, x: d.x, y: d.y, inv: [...d.inv].map(([item, count]) => ({ item, count })), money: d.money, stats: { ...d.st }, points: d.points, quests: d.quests, equip: d.equip, class: d.cls ?? ch.class };
    }
    const oldP = [...this.players.values()].find((x) => x.userId === ch.userId);
    let fromDb = false;   // โหลดกระเป๋า/อุปกรณ์จาก D1 ตรง ๆ = สถานะในหน่วยความจำตรงกับ D1 → ใช้เป็น snapshot ได้เลย (ไม่ต้องเขียนเต็มรอบแรก)
    if (!oldP && !carried) {
      const g = await loadPlayerGear(this.env.DB as unknown as D1Like, ch.userId, ch.inv ?? [], ch.equip ?? {}); joinStage.push(`โหลดอุปกรณ์ ${Date.now() - joinT0}ms`);
      carried = { items: g.items, gearV: g.gearV, removed: new Set() };
      fromDb = true;
    }
    // บัญชีเดียวกันเข้าซ้ำ → เตะตัวเก่า และใช้ค่าล่าสุดในหน่วยความจำ (ใหม่กว่าใน D1)
    for (const old of this.players.values()) {
      if (old.userId !== ch.userId) continue;
      carried = { items: old.items, gearV: old.gearV, removed: old.gearRemoved };
      ch = { ...ch, level: old.level, exp: old.exp, x: old.x, y: old.y, inv: [...old.inv].map(([item, count]) => ({ item, count })), money: old.money, stats: { ...old.st }, points: old.points, quests: old.quests, equip: old.equip, class: old.cls ?? ch.class };
      this.players.delete(old.id);
      this.broadcast({ t: "despawn", id: old.id });
      this.send(old, { t: "kicked" }); // แจ้งก่อน เพราะ close event อาจมาช้า
      try { this.closeWs(old.ws, CLOSE_KICKED, "logged in elsewhere"); } catch { /* ignore */ }
    }
    const pos = this.gs ? this.map.entryCell(this.gs.sideOf(ch.userId) ?? "red") : this.map.isWalkable(ch.x, ch.y) ? { x: ch.x, y: ch.y } : this.map.spawn;   // ห้องศึก: เข้า/กลับมาที่ค่ายฝ่ายตัวเองเสมอ

    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    if (new URL(req.url).searchParams.get("b") === "1") this.batchWs.add(server);
    if (new URL(req.url).searchParams.get("sd") === "1") this.statsDiffWs.add(server);   // client รับค่าสถานะแบบส่วนต่างได้ (stats_d · ลดข้อมูล ผู้เล่นแจ้งแลค 2026-11-02)
    if (new URL(req.url).searchParams.get("iv") === "1") this.invDiffWs.add(server);   // client รับกระเป๋าแบบส่วนต่างได้ (inv_d)   // client รับข้อความเป็นก้อนได้ (ส่งเป็นรอบ SEND_HZ)

    const id = "p" + crypto.randomUUID().slice(0, 8);
    server.serializeAttachment({ id });

    const items = carried!.items;
    const weaponEl0 = weaponElementOf(items);
    const equip0 = equipOf(items);
    const gear = gearOf(equip0, enhOf(items), undefined, undefined, rollsOf(items));
    const der0 = derive(ch.level, ch.stats, gear);
    const p: Player = {
      id, kind: "player", name: ch.name, dbName: ch.name, userId: ch.userId, look: ch.look,
      x: pos.x, y: pos.y,
      hp: der0.maxHp, maxHp: der0.maxHp,
      sp: der0.maxSp, maxSp: der0.maxSp,
      moveMs: PLAYER_MOVE_MS, path: [], nextStepAt: 0,
      ws: server, level: Math.min(Math.max(1, ch.level), Math.min(MAX_LEVEL, levelCapOf(rebirthOf(ch.quests)))), exp: ch.level > Math.min(MAX_LEVEL, levelCapOf(rebirthOf(ch.quests))) ? 0 : ch.exp,   // เลเวลตันตามจุติ
      target: null, auto: false, nextAttackAt: 0, chaseKey: null,
      nextHpRegenAt: 0, nextSpRegenAt: 0,
      pickup: null, pickAt: 0, autoSkip: new Set(), dead: false, money: ch.money ?? 0, st: { ...ch.stats }, points: ch.points, der: der0, potionAt: 0, nextPotionAt: 0, inv: new Map((ch.inv ?? []).filter((i) => !isGear(i.item)).map((i) => [i.item, i.count])), items, gearV: carried!.gearV, gearRemoved: carried!.removed,
      coat: permanentCoat(weaponEl0), weaponEl: weaponEl0, quests: ch.quests ?? { active: {}, done: [] }, saved: null, nextHealAt: 0, talk: null, equip: equip0, gear, skill: null, dash: null, dashEndAt: 0, dashReadyAt: 0, skillReady: {}, mapId: this.map.id,
    };
    if (p.quests.expV === 2) {   // หลอด Lv.350+ กลับเป็นหลอดเดิม (ผู้ใช้สั่งคืนวันเดียวกัน): EXP ที่สะสมตอนหลอด ×10 หาร 10 คง %
      const was = p.exp; p.exp = expConvertV3(p.level, p.exp); p.quests.expV = 3; p.saved = null;
      if (was !== p.exp) console.info("[exp-v3] คืนหลอดเดิม", p.name, "Lv", p.level, was, "→", p.exp);
    }
    if ((p.quests.expV ?? 0) < 2) {   // หลอด EXP แดนสวรรค์ (2026-12-03): แปลง EXP เดิมครั้งเดียวให้คง % หลอด (ไม่งั้นฆ่าตัวถัดไปขึ้นทีเดียว 20-30 เวล)
      const was = p.exp; p.exp = expConvertV2(p.level, p.exp); p.quests.expV = 3; p.saved = null;   // ข้าม 2: หลอด ×10 ยกเลิกแล้ว (expConvertV2 ไม่เปลี่ยนค่า) · ห้ามตั้ง 2 ไม่งั้นเข้ารอบหน้าโดนหาร 10
      if (was !== p.exp) console.info("[exp-v2] แปลงหลอด", p.name, "Lv", p.level, was, "→", p.exp);
    }
    this.players.set(id, p);
    {   // เข้าใหม่/วาป: เลือด/SP/คูลดาวน์/นับตาย PK เดิม (ตัวเก่าในห้องนี้ = ค่าสดในหน่วยความจำ · ไม่งั้นค่าที่ห้องเก่าฝากไว้ใน ChatHub) · ไม่มี/เกิน 5 นาที = เต็มเหมือนเดิม
      const live = oldP ?? departed?.p;
      const c = restoreCombat(live ? { hp: live.dead ? live.maxHp : live.hp, sp: live.dead ? live.maxSp : live.sp, cd: { ...live.skillReady, ...yanCdKeys(live.yanCd) }, potAt: live.nextPotionAt, dashAt: live.dashReadyAt, pk: live.pkDeaths ?? 0, at: Date.now(), pkAt: live.pkAt ?? 0 } : ch.combat, p.maxHp, p.maxSp, Date.now());
      if (c) { const sp = splitYanCd(c.cd); p.hp = c.hp; p.sp = c.sp; p.skillReady = sp.cd; if (sp.yan) p.yanCd = sp.yan; p.nextPotionAt = c.potAt; p.dashReadyAt = c.dashAt; p.pkDeaths = c.pk; if (c.pkAt > 0) p.pkAt = c.pkAt; }
    }
    let matCut = false;
    for (const [item, n] of p.inv) if (n > matCap(item)) { console.info("[mat-cap]", ch.name, item, n, "→", matCap(item)); p.inv.set(item, matCap(item)); matCut = true; }   // วัตถุดิบเดิมที่เกินเพดานตัดเหลือเพดาน (ผู้ใช้สั่ง 2026-10-17) · log จำนวนเดิมไว้ (ดึงคืนได้ถ้าต้องการ)
    if (fromDb && p.gearV !== 0 && !matCut) { p.saved = snapshotOf(p); p.nextHealAt = Date.now() + HEAL_EVERY_MS * (0.5 + Math.random() * 0.5); }   // รอบ save แรกเขียนเฉพาะส่วนที่เปลี่ยน · รอบซ่อมเต็มสุ่มกระจาย 3–6 ชม. (กันทุกคนเขียนเต็มพร้อมกัน)
    p.seq = ++this.joinSeq;
    p.warpLockUntil = Date.now() + WARP_LOCK_MS;
    p.cls = isClassId(ch.class) ? ch.class : null;
    this.mountRestore(p);   // สัตว์ขี่: ชุดอานที่เลือก + ขี่ต่อถ้าออก/วาปตอนขี่ (ก่อน welcome/spawn ให้คนอื่นเห็นทันที)
    this.trimCards(p);   // 1 ช่องทุกชิ้น (blacksmith v2): ใบที่เกินคืนกระเป๋า
    p.cardMods = this.cardModsFor(p);   // การ์ดในอุปกรณ์ที่สวม (ความเร็วเดิน +%) ก่อนตั้งความเร็ว
    p.moveMs = this.playerMoveMs(p, p.cls);   // อาชีพจาก D1 (สวิตช์ปิดก็เก็บไว้ แต่ไม่ส่งให้ client ไม่ใช้ตัดสินอะไร)
    this.chatPresence(p);   // แชท: แจ้งเลเวล/แมพ (แหล่งความจริงอยู่ที่นี่)
    this.partyPull(p);      // ปาตี้: ถาม hub ว่าตอนนี้อยู่ปาตี้ไหน (เข้าเกม/วาป)
    this.ensureDaily(p, Date.now(), true);   // เควสประจำวัน: ออกเควสวันนี้ก่อนส่ง welcome (ไม่ต้องรอรอบตรวจ)
    { const lg = p.quests; if (QUESTS[STARTER_QUEST] && !lg.done.includes(STARTER_QUEST) && !(STARTER_QUEST in lg.active) && (STARTER_NEXT_QUEST in lg.active || lg.done.includes(STARTER_NEXT_QUEST))) lg.done.push(STARTER_QUEST); }   // ตัวที่ทำเควสปูนาไปแล้ว (มีก่อนเควสมือใหม่) ไม่ต้องเห็นเควสไปหาชาวบ้าน

    this.ambientWake();   // ตัวละครประกอบฉาก: สร้างก่อน welcome (ชื่อตรวจแล้ว) · ครั้งแรกของห้องตรวจชื่อกับ D1 แล้วส่ง spawn ตามมา
    { const ms = Date.now() - joinT0; if (ms > 3000) console.warn("[join-slow]", this.room, ch.userId.slice(0, 8), `${ms}ms`, joinStage.join(" · ")); }
    this.send(p, {
      t: "welcome", seq: p.seq, ch: this.channel, map: this.map.id, you: id, entities: this.snapshot(), self: this.stats(p),
      ground: [...this.ground.values()].filter((g) => g.owner === id).map(({ owner: _o, ...g }) => g), inv: this.invOf(p), quests: p.quests,
    });
    p.perkSig = undefined; this.perksSync(p);   // ป้ายโบนัสต่อเนื่อง (ปีก · บัฟกิลด์ตามมาหลัง guildBuffRefresh)
    if (isPkChannel(this.channel)) {   // ช่อง PK: เลเวลไม่ถึง = ย้ายไปช่อง 1 (เช่น ตัวละครอื่นในเครื่องเดียวกันที่จำช่อง PK ไว้)
      if (p.level < PK_MIN_LEVEL) { this.send(p, { t: "notice", text: `ช่อง PK เข้าได้ตั้งแต่ Lv.${PK_MIN_LEVEL} · ย้ายไปช่อง 1` }); void this.warp(p, this.map.id, null, { keepPos: true, ch: DEFAULT_CHANNEL }); }
      else this.send(p, { t: "notice", text: `ช่อง PK: แตะผู้เล่นอื่นเพื่อโจมตี · EXP/ดรอป x${PK_EXP_MULT}${PK_SAFE_MAPS.includes(this.map.id) ? " · เมืองหลักตีกันไม่ได้" : ""}` });
    }
    if (ch.statReset) this.send(p, { t: "notice", text: `รีเซ็ตค่าพลังให้ฟรีแล้ว (สูตรแต้มใหม่: ${p.points} แต้ม ใช้ขั้นละ 1) · เปิดหน้าค่าพลังเพื่อแจกใหม่` });
    this.broadcast({ t: "spawn", e: this.view(p) }, id);
    if (this.mountOwned(p)) this.mountSend(p);   // มีสัตว์ขี่: client รู้ว่าคีย์ R = ขึ้น/ลง
    this.sendTowerState(p);
    { const nowB = Date.now(); for (const m of this.mobs.values()) if (!m.alive && MOBS[m.type]?.boss && Number.isFinite(m.respawnAt) && m.respawnAt > nowB) this.send(p, { t: "boss_timer", type: m.type, ms: m.respawnAt - nowB }); }   // เข้าแมพตอนบอสยังไม่เกิด
    for (const m of this.mobs.values()) if (m.alive && MOBS[m.type]?.bossFight) for (const msg of this.bossFightOf(m).snapshot(m, Date.now())) this.send(p, msg);   // บอสดันเจี้ยน: ธาตุ/ร่างปัจจุบัน
    if ((p.quests.dropMs ?? 0) > 0) { p.dropAt = Date.now(); this.send(p, { t: "drop_boost", ms: p.quests.dropMs! }); }   // บัตร x2 ดรอปที่ยังเหลือเวลา
    void this.dailyWelcome(p);   // รางวัลล็อกอินรายวัน
    if (!this.tower && p.quests.tower?.live) void this.towerRefundCheck(p);   
    else if (this.tower) { try { void this.chatHub().towerTouch(this.tower.inst, [p.userId], undefined, this.tower.runAt).catch(() => {}); } catch { /* ChatHub ไม่ตอบ */ } }   // เข้าห้องหอคอย = ต่อเวลาสิทธิ์   // หอคอย: รอบหายเพราะเซิร์ฟรีโหลด = คืนรอบ
    if (this.rk) this.rk.joined(p.userId);   // ห้องดวล: ส่งสถานะ/เริ่มยกเมื่อมาครบ
    else if (p.quests.rdBack) { delete p.quests.rdBack; p.saved = null; }   // กลับจากดวลแล้ว: ล้างจุดเดิม
    if (this.gs) {   // ห้องศึก: สถานะสนาม/หน้าผล (จบแล้ว = ส่งกลับ)
      const j = this.gs.joined(p.userId, p.name);
      if (j.back) { this.send(p, { t: "notice", text: j.back }); this.gsBounce.set(p.userId, Date.now() + GS_BOUNCE_MS); }   // ตัวสำรองไม่มีช่อง/ตัวจริงที่ถูกแทน: ขึ้นข้อความแล้วส่งกลับ
      else if (j.dead && !p.dead) {   // ออกตอนตายแล้วกลับเข้าก่อนครบเวลาเกิด: ตายต่อ (gs_dead ส่งแล้ว)
        const now = Date.now();
        p.dead = true; p.deadAt = now; p.hp = 0; p.path = []; p.target = null; p.auto = false;
        this.broadcast({ t: "dead", id: p.id, cause: "รอเกิดใหม่" });
        this.send(p, { t: "stats", self: this.stats(p) });
      }
    }
    else if (p.quests.gsBack) { delete p.quests.gsBack; p.saved = null; }   // กลับจากศึกแล้ว: ล้างจุดเดิม
    this.gsPerksRefresh(p).catch(() => {});   // ศึกชิงเมือง: บัฟเจ้าเมือง/ขุนศึก/สาส์นอวยพร + ฉายา
    void this.spass.welcome(p);   // Siam Pass: จบฤดูเก่า/นับล็อกอิน/ป้ายแดง
    void this.elephGift(p);   // แจกช้างเผือกน้อยฟรีทางจดหมาย ตัวละครละครั้ง (ผู้ใช้สั่ง 2026-11-04)
    void this.mallWelcome(p);   // ร้านทอง: โหลดบัตร/เวลาบัตร EXP + ของขวัญรายวันของบัตรรายเดือน (ไม่มีตาราง = เงียบ)
    void this.tradeInit(p);   // โควตาเทรดวันนี้ (สวิตช์ปิด = ไม่ทำอะไร)
    void this.originWelcome(p);   // ชื่อเจ้าของแรกของอุปกรณ์ (ตาราง item_origin · ไม่มี = เงียบ)
    if (GUILD_V2_ENABLED) void this.guildBuffRefresh(p);   // บัฟกิลด์ของผู้เล่น (ปิดสวิตช์ = ไม่เรียก)
    void this.mailUnread(p, Date.now());   // ป้ายแดงปุ่มจดหมาย
    if (this.arena) void this.arenaBoardSend(p);   // แมพนัว: อันดับคนฆ่าเยอะสุดวันนี้
    void this.botWelcome(p);   // สตามิน่าบอท: โหลดเวลาที่ใช้วันนี้ + คิดผลบอทออฟไลน์ที่ค้าง
    void this.petWelcome(p);   // สัตว์เลี้ยง: โหลดจาก D1 (ไม่มีคอลัมน์/ไม่มีสัตว์ = เงียบ ๆ)
    this.skillWelcome(p);   // สกิล B1 (บล็อกแยกท้ายคลาส) — สวิตช์ปิด = ไม่ทำอะไร
    this.questSync(p); this.questOffers(p);   // เควสเด้งเอง: ส่งความคืบหน้า/ครบแล้ว + เสนอเควสที่เข้าเงื่อนไขในแมพนี้
    this.loyCount(p, "login", 1, Date.now());   // ภารกิจลอยกระทง "เข้าเกมวันนี้"
    this.achs.welcome(p);   // ความสำเร็จ: อ่านค่าปัจจุบัน + ส่งสถานะ + ตรวจ CBT
    void this.cbookSrv.welcome(p);
    void this.gcSrv.welcome(p);   // กาชาการ์ด: โหลดตัวนับ/ช่องการ์ด → ค่าพลังจากการ์ดที่ใส่   // ฝังสมุด: โหลดดาว/ผง → ค่าพลังสมุดเข้าตัวละคร + book_state (จุดแดงปุ่มสมุด)
    this.ensureLoop();

    return new Response(null, { status: 101, webSocket: client });
  }

  /** คิวข้อความต่อ socket (2026-11-01 ช่องโหว่: VPS ส่งทุกเฟรมเข้า handler async พร้อมกัน → ส่ง 2 คำสั่งติดกันแทรกตรง await ได้
   *  เช่น ขายของ + ส่งเควสด้วยของชิ้นเดิม / ซื้อ + ตีบวกด้วยเงินก้อนเดิม) · ทำทีละข้อความ · ข้อความที่ค้างเกิน 3 วิ ปล่อยคิวเดินต่อ (กันค้างทั้งตัวเมื่อ ChatHub ช้า) */
  private msgQ = new WeakMap<WebSocket, Promise<unknown>>();
  private flooded(ws: WebSocket, raw: string | ArrayBuffer): boolean {
    void ws; void raw;
    return false;
  }
  /** ตี/โดนผู้เล่นตีภายใน PK_WARP_LOCK_MS = วาปหนีไม่ได้ (แจ้งเวลาที่เหลือ) */
  private pkLocked(p: Player, now: number): boolean {
    const left = (p.pkAt ?? -Infinity) + PK_WARP_LOCK_MS - now;
    if (left <= 0) return false;
    this.send(p, { t: "notice", text: `กำลังต่อสู้กับผู้เล่น วาป/ย้ายช่องได้อีก ${Math.ceil(left / 1000)} วินาที` });
    return true;
  }
  async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer) {
    if (this.flooded(ws, raw)) return;
    // แปลง JSON ครั้งเดียว แล้วตัดสินทางด่วนจาก msg.t จริง (เดิมดูแค่ต้นข้อความ: {"t":"ping","t":"market_buy"} ข้ามคิวได้ · 2026-11-05)
    const text = typeof raw === "string" ? raw : new TextDecoder().decode(raw);
    let msg: ClientMsg;
    try { msg = JSON.parse(text); } catch { return; }
    if (!msg || typeof msg !== "object" || hasDupTopKey(text, "t")) return;   // คีย์ t ซ้ำ = ข้อความปลอม ทิ้งเงียบ ๆ
    if (msg.t === "ping") return this.handleMessage(ws, text, msg);   // ปิงตอบทันที ไม่รอคิว (วัดปิงจริง)
    const prev = this.msgQ.get(ws);   // ไม่มีข้อความค้าง = ทำทันที (เริ่มแบบ sync เหมือนเดิม) · มีค้าง = ต่อคิว
    const run = prev ? prev.then(() => this.handleMessage(ws, text, msg)) : this.handleMessage(ws, text, msg);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const tail = Promise.race([run.catch(() => {}), new Promise<void>((r) => { timer = setTimeout(r, 3000); })]).finally(() => { if (timer !== undefined) clearTimeout(timer); });
    this.msgQ.set(ws, tail);
    void tail.then(() => { if (this.msgQ.get(ws) === tail) this.msgQ.delete(ws); });
    return run;
  }
  /**
   * คำสั่งเดินของผู้เล่น: คำนวณเส้นทางไม่เกิน MOVE_PATH_RATE ครั้ง/วิ (A* ครั้งละสูงสุด 6000 ช่อง ~1–3 ms · เดิมได้ 40 ครั้ง/วิต่อ socket = ห้องค้าง)
   * เกินโควตา = จำปลายทางล่าสุดไว้ทำใน tick ถัดไป (รวมหลายคำสั่งเป็นครั้งเดียว) · ปลายทางที่ไปไม่ได้จากช่องเดิม จำไว้ NO_PATH_CACHE_MS ไม่รัน A* ซ้ำ
   */
  private moveCmd(p: Player, x: number, y: number, now: number) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    const b = (p.moveTok ??= { n: MOVE_PATH_RATE.burst, at: now });
    b.n = Math.min(MOVE_PATH_RATE.burst, b.n + ((now - b.at) / 1000) * MOVE_PATH_RATE.perSec); b.at = now;
    if (b.n < 1) { p.moveWant = { x, y }; return; }
    b.n -= 1;
    p.moveWant = null;
    if (!this.map.isWalkable(x, y)) {
      // แตะบนพื้นที่วาปของทางออกที่เป็นช่องเดินไม่ได้ (เช่น ทางแคบริมแมพของป่าพรุ→ถ้ำ): พาเดินไปช่องเดินได้ที่ใกล้สุดในพื้นที่วาปนั้น แทนที่จะเงียบ
      const near = this.map.exitAt(x, y) ? nearestWalkable(this.map, x, y, 8) : null;
      if (!near) return;
      x = near.x; y = near.y;
    }
    const s = this.stepCell(p);
    if (x === p.x && y === p.y) { x = s.x; y = s.y; }   // สั่งหยุดที่ช่องเดิม (ปล่อยจอย/WASD เร็ว) ตอนกำลังก้าวไปช่องถัดไปแล้ว = หยุดที่ช่องนั้น ไม่เดินถอยกลับ
    const key = `${s.x},${s.y}>${x},${y}`;
    if (p.noPath && p.noPath.k === key && now < p.noPath.until) return;   // เพิ่งหาไม่เจอจากช่องเดิม = ไม่รัน A* ซ้ำ
    const path = x === s.x && y === s.y ? [] : pathTo(this.map, s.x, s.y, x, y);   // ปลายทาง = ช่องที่ยืน/กำลังก้าวเข้า = หยุด (pathTo คืน null กับช่องเดียวกัน)
    if (!path) { p.noPath = { k: key, until: now + NO_PATH_CACHE_MS }; return; }
    // เดินเองแปลว่ายกเลิกการตีและ auto
    if (p.auto) { p.auto = false; this.send(p, { t: "auto", on: false }); }
    if (p.target) { p.target = null; this.send(p, { t: "target", id: null }); }
    p.chaseKey = null;
    p.pickup = null;
    p.talk = null;
    p.skill = null;
    this.repath(p, path, now);
    this.flushOut(p.ws);   // คนที่สั่งเดินได้เส้นทางของตัวเองทันที ไม่รอรอบส่งรวม (10–15 ครั้ง/วิ) · จอยสติ๊กตอบสนองไวขึ้น ~0–100 ms
  }
  /** move ที่ค้างจากเกินโควตา: ทำเมื่อพร้อม (สลบ = ทิ้ง · ร่าย/แดช/มึน = รอ) */
  private movePending(p: Player, now: number) {
    if (!p.moveWant) return;
    if (p.dead) { p.moveWant = null; return; }
    if ((p.castUntil ?? 0) > now || now < p.dashEndAt || (STATUS_EFFECTS_ENABLED && isStunned(p.fx, now))) return;
    const w = p.moveWant;
    this.moveCmd(p, w.x, w.y, now);
  }
  private async handleMessage(ws: WebSocket, raw: string | ArrayBuffer, parsed?: ClientMsg) {
    const p = this.playerOf(ws);
    if (!p) { if (this.leftWs.has(ws)) return; ws.close(4000, "rejoin"); return; }

    let msg: ClientMsg;
    if (parsed) msg = parsed;   // webSocketMessage แปลงแล้ว
    else try {
      msg = JSON.parse(typeof raw === "string" ? raw : new TextDecoder().decode(raw));
    } catch { return; }
    if (!msg || typeof msg !== "object") return;   // JSON ที่ไม่ใช่ออบเจ็กต์ (null/ตัวเลข) ทิ้งเงียบ ๆ

    if (msg.t === "ping") { try { p.ws.send(JSON.stringify({ t: "pong", ts: Number(msg.ts) || 0 } satisfies ServerMsg)); } catch { /* closing */ } return; }   // ส่งทันที ไม่รอรอบ (ปิงตรงกับเน็ตจริง)   // วัดปิงจริง (ไม่นับว่าเคลื่อนไหว · ใช้ได้แม้สลบ)
    const now = Date.now();
    p.activeAt = now; p.idleWarned = false;   // สั่งอะไรก็นับว่าอยู่
    if (this.gs) {
      if (msg.t === "gs_spawn") { this.gs.spawnReq(p.userId, msg.at); return; }   // ตายในศึก: เลือกจุดเกิด
      if (msg.t === "move" || msg.t === "attack" || msg.t === "skill" || msg.t === "dash") this.gs.active(p.userId);   // ไม่ยืนนิ่ง (เกณฑ์เหรียญศึก)
    }
    if ((this.rk || this.gs) && (msg.t === "revive_paid" || msg.t === "revive")) return;   // ห้องดวล: ฟื้นเองตอนต้นยก · ห้องศึก: เกิดใหม่ตามเวลา (gs_spawn)
    if (DEATH_REVIVE_ENABLED && msg.t === "revive_paid") { await this.revivePaid(p, msg, now); return; }   // ก่อนด่านสลบ: คำขอซ้ำหลังฟื้นต้องได้ผลเดิม
    if (p.dead) {
      if (msg.t === "revive" && !p.reviveBusy) this.returnToTown(p, now);   // กำลังบันทึกคืนชีพจ่ายเบี้ย = ไม่กลับเมืองซ้อน (เดิมเสียเบี้ยแต่ไปโผล่เมือง · ตรวจบั๊ก 2026-11-15)
      return; // สลบอยู่: ทำอะไรไม่ได้นอกจากกดกลับเมือง (หรือคืนชีพ เมื่อเปิด DEATH_REVIVE_ENABLED)
    }
    // มึน (B2): ขยับ/ตี/ใช้สกิล/เก็บของ/คุย/แดช/เปิด auto ไม่ได้ (ใช้ยาได้) · สวิตช์ปิด = ไม่มีสถานะ ไม่ผ่านบรรทัดนี้
    if (STATUS_EFFECTS_ENABLED && isStunned(p.fx, now) && (msg.t === "move" || msg.t === "attack" || msg.t === "skill" || msg.t === "pickup" || msg.t === "talk" || msg.t === "dash" || msg.t === "auto")) return;
    // ระหว่างแดช: เดิน/โจมตี/สกิล/เก็บของ/คุย/แดชซ้ำ ไม่ได้
    if (now < p.dashEndAt && (msg.t === "move" || msg.t === "attack" || msg.t === "skill" || msg.t === "pickup" || msg.t === "talk" || msg.t === "dash" || msg.t === "auto")) return;
    switch (msg.t) {
      case "dash": {
        if (now < p.dashReadyAt || (p.castUntil ?? 0) > now || this.rooted(p, now)) return;   // ทำท่าสกิลอยู่/ติดตรึงขา แดชไม่ได้
        const dx = Math.sign(Math.trunc(Number(msg.dx))), dy = Math.sign(Math.trunc(Number(msg.dy)));
        if ((!dx && !dy) || !Number.isFinite(dx) || !Number.isFinite(dy)) return;   // dx:"a" → NaN ผ่าน !dx ได้ → ตำแหน่ง NaN → บันทึกล้มทั้งชุด (ตรวจโค้ด 2026-10-30)
        // ยกเลิกทุกอย่างที่กำลังทำ (เหมือนสั่งเดินเอง) แล้วเริ่มจากช่องที่ก้าวค้างอยู่
        const s = this.stepCell(p);
        p.x = s.x; p.y = s.y; p.path = [];
        if (p.auto) { p.auto = false; this.send(p, { t: "auto", on: false }); }
        if (p.target) { p.target = null; this.send(p, { t: "target", id: null }); }
        p.chaseKey = null; p.pickup = null; p.talk = null; p.skill = null;
        const from = { x: p.x, y: p.y };
        const to = dashTarget(from, dx, dy, (x, y) => this.map.isWalkable(x, y), (x, y) => !!this.map.exitAt(x, y));
        const row = dashRowOf(dx, dy);
        p.dash = { to, moveAt: now + dashLeadMs(row) + dashMoveMs(row) };
        p.dashEndAt = now + dashTotalMs(row);
        p.dashReadyAt = now + DASH_COOLDOWN_MS;
        this.broadcast({ t: "dash", id: p.id, from, to, ...(p.weaponEl ? { element: p.weaponEl } : {}) });
        break;
      }
      case "view": {
        const w = Math.round(Number(msg.w)), h = Math.round(Number(msg.h));
        if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return;
        p.aoi = { rx: Math.min(200, w) + AOI_MARGIN, ry: Math.min(200, h) + AOI_MARGIN };
        break;
      }
      case "move": {
        if ((p.castUntil ?? 0) > now) return;   // ทำท่าสกิลอยู่: เดินไม่ได้ (ไม่ยกเลิกเป้า/auto ด้วย)
        this.moveCmd(p, Math.floor(Number(msg.x)), Math.floor(Number(msg.y)), now);
        break;
      }
      case "pickup": {
        if ((p.castUntil ?? 0) > now) return;
        // กดที่ของบนพื้น = เดินไปเก็บ (ยกเลิกการตีและ auto เหมือนเดินเอง)
        const g = this.ground.get(String(msg.id));
        if (!g || g.owner !== p.id) return; // ของของผู้ฆ่าเท่านั้น
        if (p.auto) { p.auto = false; this.send(p, { t: "auto", on: false }); }
        if (p.target) { p.target = null; this.send(p, { t: "target", id: null }); }
        p.pickup = g.id;
        p.pickAt = 0;
        p.chaseKey = null;
        p.talk = null;
        p.skill = null;
        break;
      }
      case "skill": {
        if (STATUS_EFFECTS_ENABLED && !Object.prototype.hasOwnProperty.call(SKILLS, String(msg.id))) { const d = skillById(msg.id); if (d) this.learnedSkillMsg(p, d, msg, now); break; }   // สกิลที่เรียน (B2) — id ที่ไม่รู้จัก/สวิตช์ปิด ตกไปเส้นทางเดิม (ทิ้งเงียบ)
        if (Object.prototype.hasOwnProperty.call(SKILLS, String(msg.id)) && !this.starterOk(p)) { this.send(p, { t: "notice", text: "สกิลเริ่มต้นใช้ไม่ได้หลังเลือกอาชีพแล้ว" }); break; }   // client เก่าส่งมา = ปฏิเสธสุภาพ ไม่ตัดสินจาก client
        if (Object.prototype.hasOwnProperty.call(SKILLS, String(msg.id)) && this.pkSkillAim(p, String(msg.id), msg.target)) break;   // ช่อง PK: สกิลใส่ผู้เล่น
        const sk = Object.prototype.hasOwnProperty.call(SKILLS, String(msg.id)) ? SKILLS[String(msg.id)] : undefined;   // กัน id ที่เป็นชื่อคุณสมบัติของ Object (constructor/__proto__)
        let m = this.mobs.get(String(msg.target));
        if (sk && (!m || !m.alive)) { const nid = this.nearestMob(p); m = nid ? this.mobs.get(nid) : undefined; }   // ไม่ได้เลือกเป้า = เล็งมอนที่ใกล้สุด
        if (!sk || !m || !m.alive || p.sp < sk.sp || now < (p.skillReady[sk.id] ?? 0)) return;
        p.pickup = null;
        p.talk = null;
        p.skill = sk.id;
        if (p.target !== m.id) { p.target = m.id; p.chaseKey = null; this.send(p, { t: "target", id: m.id }); }
        break;
      }
      case "skill_learn": void this.skillLearn(p, msg, now); break;   // สกิล B1 (บล็อกแยกท้ายคลาส)
      case "skill_reset": void this.skillReset(p, msg, now); break;
      case "skill_loadout": {   // ตั้งชุดสกิลที่ใส่ช่อง: ตรวจ/ตัดเกินโควตา/เติมช่องว่างเอง แล้วบันทึกกับตัวละคร
        if (!p.skl || !Array.isArray(msg.ids) || msg.ids.length > 32) break;
        // ห้ามสลับชุดสกิลระหว่างต่อสู้ (ผู้ใช้สั่ง 2026-11-16 · เดิมสลับกลางสู้ = บัฟเกิน 2 ช่อง/หมุนสกิลโจมตีเกิน 6 ท่า) · ส่งชุดเดิมกลับให้หน้าต่างคืนค่า
        // ยังไม่เคยบันทึกชุด (client ส่งลำดับเริ่มต้นครั้งแรกเอง) = ไม่กัน
        if (p.quests.skillLoadout && (this.skillBusy(p, now) || now - (p.pkAt ?? -Infinity) < PK_WARP_LOCK_MS)) { this.send(p, { t: "notice", text: "เปลี่ยนชุดสกิลระหว่างต่อสู้ไม่ได้ (หยุดตี/ปิดบอท และพ้นการต่อสู้ 10 วินาทีก่อน)" }); this.skillSync(p); break; }
        const learnedL = this.loadoutLearned(p), want = msg.ids.filter((x): x is string => typeof x === "string");
        p.quests.skillLoadout = effectiveLoadout(want, learnedL, learnedL.map((d) => d.id), p.cls, rebirthBuffBonus(rebirthOf(p.quests)));   // ชุดที่ผู้เล่นเลือกเอง: ไม่เติมช่องว่างให้ (เอาออกได้)
        p.quests.skillLoadoutOff = learnedL.map((d) => d.id).filter((id) => !p.quests.skillLoadout!.includes(id));   // ที่เรียนแล้วแต่ไม่ได้ใส่ = ตั้งใจไม่ใส่ (สกิลที่เรียนใหม่ภายหลังยังเข้าช่องว่างเอง)
        p.saved = null;
        this.skillSync(p);
        break;
      }
      case "path_choose": void this.skillPathChoose(p, msg, now); break;   // ระบบสาย (สวิตช์ CLASS_PATH_ENABLED)
      case "choose_class": void this.chooseClass(p, msg, now); break;   // ระบบอาชีพ (บล็อกแยกท้ายคลาส) — สวิตช์ปิด = class_error DISABLED
      case "guild_refresh": if (GUILD_V2_ENABLED && now - (p.gRefAt ?? 0) > 1500) { p.gRefAt = now; void this.guildBuffRefresh(p); } break;
      case "guild_create_pay": void this.guildCreatePay(p, msg); break;
      case "guild_donate": void this.guildDonate(p, msg.amount); break;
      case "pets_open": case "pets_call": case "pets_name": case "pets_set": case "pets_feed": void this.petSysMsg(p, msg, now); break;
      case "pet_equip": if (!(PET_SYSTEM_ENABLED && p.pets)) void this.petEquip(p, msg.pet); break;   // ระบบเต็มเปิดอยู่ = สลับสัตว์ผ่าน pets_call แทน
      case "pet_name": {   // ตั้งชื่อสัตว์เลี้ยง: ต้องมีสัตว์ · ตรวจชื่อ · จำกัดความถี่ 3 วิ
        const nm = cleanPetName(msg.name);
        if (!PET_ENABLED || (PET_SYSTEM_ENABLED && p.pets) || !p.pet || !petById(p.pet)) return;   // ระบบเต็มเปิดอยู่ = ตั้งชื่อผ่าน pets_name แทน
        if (nm === null) { this.send(p, { t: "notice", text: "ชื่อสัตว์เลี้ยงใช้ได้ไทย/อังกฤษ/ตัวเลข/เว้นวรรค ยาว 1–12 ตัว" }); return; }
        if (now - (p.petNameAt ?? 0) < 3000) return;
        p.petNameAt = now; p.petName = nm;
        this.broadcast({ t: "pet", id: p.id, pet: p.pet, name: nm });
        void savePetName(this.env.DB as unknown as D1Like, p.userId, nm);
        this.send(p, { t: "notice", text: `ตั้งชื่อสัตว์เลี้ยงเป็น "${nm}" แล้ว` });
        break;
      }
      case "channel_switch": {   // ย้ายช่อง: ตำแหน่งเดิม · บันทึกเต็มแล้วส่ง warp (ชื่อแมพเดิม + ch ใหม่) client ต่อใหม่ที่ช่องนั้น
        const to = Math.floor(Number(msg.ch));
        if (!(to >= 1) || normChannel(to) !== to) { this.send(p, { t: "notice", text: "ไม่มีช่องนี้" }); return; }
        if (this.tower) { this.send(p, { t: "notice", text: "ย้ายช่องในหอคอยไม่ได้" }); return; }
        if (this.dungeon) { this.send(p, { t: "notice", text: "ย้ายช่องในดันเจี้ยนไม่ได้" }); return; }
        if (this.rk || this.gs) { this.send(p, { t: "notice", text: this.gs ? "ย้ายช่องในสนามศึกไม่ได้" : "ย้ายช่องในสนามดวลไม่ได้" }); return; }
        if (to === this.channel) { this.send(p, { t: "notice", text: `คุณอยู่ช่อง ${to} อยู่แล้ว` }); return; }
        if (isPkChannel(to) && isWbMap(this.map.id)) { this.send(p, { t: "notice", text: "ลานบอสโลกไม่มีช่อง PK" }); return; }
        if (isPkChannel(to) && p.level < PK_MIN_LEVEL) { this.send(p, { t: "notice", text: `ช่อง PK เข้าได้ตั้งแต่ Lv.${PK_MIN_LEVEL}` }); return; }
        if (p.dead || p.warping || p.shopBusy || p.enhBusy || p.clsBusy || p.reviveBusy) { this.send(p, { t: "notice", text: "ตอนนี้ย้ายช่องไม่ได้" }); return; }
        if (this.pkLocked(p, now)) return;
        if (now - (p.chSwitchAt ?? 0) < 5000) { this.send(p, { t: "notice", text: "ย้ายช่องบ่อยเกินไป รอสักครู่" }); return; }
        p.chSwitchAt = now;
        void (async () => {   // ช่องปลายทางเต็ม (ROOM_CAP) = ไม่ให้ย้าย
          let full = false;
          try { full = ((await this.chatHub().mapPopulation(this.map.id))[to - 1] ?? 0) >= roomCapOf(this.map.id); } catch { /* ไม่ตอบ = ให้ย้าย */ }
          if (full) { this.send(p, { t: "notice", text: `ช่อง ${to} เต็มแล้ว` }); return; }
          if (!this.players.has(p.id)) return;
          let wait = 0;
          try { wait = await this.chatHub().channelSwitchWait(p.userId, to); } catch { /* ChatHub ไม่ตอบ = ให้ย้าย */ }
          if (wait > 0) { this.send(p, { t: "notice", text: `ย้ายช่องได้ทุก 3 นาที รออีก ${Math.floor(Math.ceil(wait / 1000) / 60)} นาที ${Math.ceil(wait / 1000) % 60} วินาทีนาที` }); return; }
          if (!this.players.has(p.id) || p.dead || p.warping) return;   // สลบ/ออกระหว่างรอตัวกลาง = ไม่ย้าย (เดิมย้ายช่องแล้วฟื้นเต็มที่เดิม)
          void this.warp(p, this.map.id, null, { keepPos: true, ch: to });
        })();
        break;
      }
      case "daily_claim": void this.dailyClaim(p, now); break;
      case "daily_state": this.sendDaily(p); break;   // ขึ้นวันใหม่ขณะออนไลน์: client ขอสถานะใหม่ (คำนวณจากหน่วยความจำ ไม่แตะ DB)
      case "shop_buy": this.shopBuy(p, msg); break;
      case "shop_sell": if (LOOT_SELL_ENABLED) void this.shopSell(p, msg, now); else this.send(p, { t: "shop_error", code: "DISABLED" }); break;
      case "attack": {
        const pq = this.players.get(String(msg.target));
        if (pq && pq !== p) {   // ช่อง PK: ตีผู้เล่น (target ภายใน = "pk:<id>" · ทุกจุดที่ล้าง p.target ยกเลิกได้เหมือนเป้ามอน)
          const why = this.pkBlock(p, pq);
          if (why) { this.send(p, { t: "notice", text: why }); return; }
          p.skill = null; p.pickup = null; p.talk = null; p.chaseKey = null;
          if (p.auto) { p.auto = false; this.send(p, { t: "auto", on: false }); }
          p.target = `pk:${pq.id}`;
          this.send(p, { t: "target", id: pq.id });
          return;
        }
        const esm = this.summons.get(String(msg.target));
        if (esm && esm.owner !== p.id) {   // ช่อง PK: ตีผีที่คนอื่นเรียก (ผู้ใช้สั่ง 2026-10-28) · ตีได้เมื่อตีเจ้าของผีได้ตามกติกา PK
          const ow = this.players.get(esm.owner), why = ow ? this.pkBlock(p, ow) : "ตีไม่ได้";
          if (why) { this.send(p, { t: "notice", text: why }); return; }
          p.skill = null; p.pickup = null; p.talk = null; p.chaseKey = null;
          if (p.auto) { p.auto = false; this.send(p, { t: "auto", on: false }); }
          p.target = `sm:${esm.id}`;
          this.send(p, { t: "target", id: esm.id });
          return;
        }
        const m = this.mobs.get(String(msg.target));
        if (!m || !m.alive) return;
        p.skill = null;
        p.pickup = null;
        p.talk = null;
        p.target = m.id;
        p.chaseKey = null;
        this.send(p, { t: "target", id: m.id });
        break;
      }
      case "wb_enter": this.wbEnter(p, now); break;
      case "wb_leave": if (isWbMap(this.map.id) && !this.pkLocked(p, now)) void this.warp(p, WB_RETURN_MAP, null); break;
      case "tower_info": void this.towerInfo(p, now); break;
      case "tower_enter": void this.towerEnter(p, now, msg.solo === true); break;
      case "dg_room_create": if (this.dgLobbyOnly(p, "สร้างห้อง")) this.dgOp(p, now, async (h) => h.dgRoomCreate(p.userId, (msg.form && typeof msg.form === "object" ? msg.form : {}) as Record<string, unknown>), true); break;
      case "dg_lobby_out": {   // ออกจากล็อบบี้ (หน้าต่างดันเจี้ยน) = เดินออกทางออกของล็อบบี้ · ห้อง/คำขอยุบเองตอนออกจากแมพ (chatLeft)
        const ex = this.map.id === DG_LOBBY ? this.map.exits.find((e) => MAPS[e.to]) : undefined;
        if (!ex || p.dead || p.warping || this.pkLocked(p, now)) break;
        void this.warp(p, ex.to, ex.entry ?? null); break;
      }
      case "dg_room_cancel": this.dgOp(p, now, async (h) => h.dgRoomCancel(p.userId), true); break;
      case "dg_room_disband": this.dgOp(p, now, async (h) => h.dgRoomDisband(p.userId), true); break;
      case "dg_room_answer": if (this.dgLobbyOnly(p, "รับคำขอเข้าห้อง")) this.dgOp(p, now, async (h) => h.dgRoomAnswer(p.userId, typeof msg.id === "string" ? msg.id.slice(0, 64) : "", msg.ok === true), true); break;
      case "dg_stats": void this.dgStatsSend(p, now, typeof msg.dg === "string" ? msg.dg : "mirror"); break;
      case "dg_room_list": void this.dgRoomsSend(p, now); break;
      case "tower_lobby":   // ปุ่มหอคอย (เมนูเพิ่มเติม · ผู้ใช้สั่ง 2026-10-25): วาปไปล็อบบี้รอเข้าหอคอย · อยู่ในล็อบบี้แล้ว = เปิดหน้าต่างหอคอย
        if (p.dead || p.warping || !MAPS["tower-lobby"] || !TOWER_ENABLED || this.pkLocked(p, now)) break;
        if (this.map.id === "tower-lobby") { this.send(p, { t: "tower_open" }); break; }
        if (this.dungeon || this.tower || this.rk || this.gs) { this.send(p, { t: "notice", text: "ออกจากดันเจี้ยน/หอคอยก่อน" }); break; }
        this.send(p, { t: "notice", text: "วาปไปล็อบบี้หอคอย" }); void this.warp(p, "tower-lobby", "south"); break;
      case "arena_go": {   // ปุ่ม "แมพนัว" (เมนูเพิ่มเติม · ผู้ใช้สั่ง 2026-10-31): วาปเข้าแมพนัว จุดเกิดสุ่ม
        if (!ARENA_ENABLED) { this.send(p, { t: "notice", text: `${ARENA_NAME} เร็ว ๆ นี้` }); break; }   // ปิดไว้ก่อน (ผู้ใช้สั่ง 2026-11-01)
        if (p.dead || p.warping || !MAPS[ARENA_MAP] || this.map.id === ARENA_MAP || this.pkLocked(p, now)) break;
        if (this.dungeon || this.tower || this.rk || this.gs) { this.send(p, { t: "notice", text: "ออกจากดันเจี้ยน/หอคอยก่อน" }); break; }
        if (p.level < ARENA_MIN_LEVEL) { this.send(p, { t: "notice", text: `${ARENA_NAME} เข้าได้ตั้งแต่ Lv.${ARENA_MIN_LEVEL}` }); break; }
        this.send(p, { t: "notice", text: `วาปไป${ARENA_NAME} · ตีผู้เล่นได้ทั้งแมพ` });
        void this.warp(p, ARENA_MAP, `spawn${Math.floor(Math.random() * ARENA_SPAWNS.length)}`);
        break;
      }
      case "dg_lobby":   // หน้าต่างดันเจี้ยน: กดปุ่มนอกล็อบบี้ = วาปมาห้องรอเข้าดันเจี้ยน (ผู้ใช้สั่ง 2026-10-19)
        if (p.dead || p.warping || !MAPS[DG_LOBBY] || this.map.id === DG_LOBBY || this.pkLocked(p, now)) break;
        if (this.dungeon || this.tower || this.rk || this.gs) { this.send(p, { t: "notice", text: "ออกจากดันเจี้ยน/หอคอยก่อน" }); break; }
        this.send(p, { t: "notice", text: "วาปไปล็อบบี้ดันเจี้ยน" }); void this.warp(p, DG_LOBBY, "south"); break;
      case "dg_room_join": if (this.dgLobbyOnly(p, "ขอเข้าห้อง")) this.dgOp(p, now, async (h) => h.dgRoomJoin(p.userId, typeof msg.code === "string" ? msg.code.slice(0, 8) : undefined), true); break;
      case "dg_room_info": void this.dgRoomInfoSend(p); break;
      case "dg_room_ready": try { void this.chatHub().dgRoomReady(p.userId, msg.on === true).catch(() => {}); } catch { /* ไม่มี ChatHub */ } break;
      case "dg_room_leave": try { void this.chatHub().dgRoomLeave(p.userId).catch(() => {}); } catch { /* ไม่มี ChatHub */ } break;
      case "dungeon_enter": if (this.dgLobbyOnly(p, "เริ่มดันเจี้ยน")) void this.dungeonEnter(p, now, msg.solo === true, msg.dg, msg.tier); break;
      case "dg_ready": if (this.dungeon && !this.dungeon.started && !this.dungeon.goAt) { this.dungeon.ready.add(p.userId); this.dgReadyCheck(now); } break;
      case "dg_go": if (this.dungeon && !this.dungeon.started && !this.dungeon.goAt && this.dgCanGo(p)) this.dgStartCountdown(now); break;
      case "hw_exchange": this.hwExchange(p, msg, now); break;
      case "hw_open": void this.hwOpenEv(p, now); break;
      case "loy_open": void this.loyOpen(p, false); break;   // กิจกรรมลอยกระทง
      case "loy_float": void this.loyOp(p, msg.reqId, (c, id) => this.loyFloat(p, c, id, msg.n === 10 ? 10 : 1, now)); break;
      case "loy_ex": void this.loyOp(p, msg.reqId, (c, id) => this.loyExchange(p, c, id, msg.sel, now)); break;
      case "loy_buy": void this.loyOp(p, msg.reqId, (c, id) => this.loyBuy(p, c, id, now)); break;
      case "loy_shop": void this.loyOp(p, msg.reqId, (c, id) => this.loyShop(p, c, id, msg.id, now)); break;
      case "loy_claim": void this.loyOp(p, msg.reqId, (c, id) => this.loyClaim(p, c, id, msg, now)); break;
      case "loy_pray": void this.loyOp(p, msg.reqId, (c, id) => this.loyPray(p, c, id, now)); break;
      case "hw_buy": void this.hwOp(p, msg.reqId, (c, id) => this.hwBuy(p, c, id, now)); break;
      case "hw_pull": void this.hwOp(p, msg.reqId, async (c, id) => this.hwPull(p, c, id, msg.n === 10 ? 10 : 1, msg.ticket === true, now)); break;
      case "hw_shop": void this.hwOp(p, msg.reqId, async (c, id) => this.hwShop(p, c, id, msg.id, now)); break;
      case "hw_claim": void this.hwOp(p, msg.reqId, async (c, id) => this.hwClaim(p, c, id, msg, now)); break;
      case "rest": break;   // พักจอ: แค่นับว่ายังอยู่ (activeAt อัปเดตก่อน switch แล้ว)
      case "dungeon_stay": if (this.dungeon?.done && !p.dead) p.dgStay = true; break;
      case "dungeon_again": this.dungeonAgain(p, now); break;   // เล่นต่อในห้องหลังเคลียร์ (ห้องปิดเองเมื่อไม่มีใครเหลือ)
      case "dungeon_leave":
        if (this.dungeon && !this.dungeon.done && !p.dead && !this.dungeon.started) {   // ออกก่อนบอสเริ่ม: เอาออกจากรายชื่อที่ต้องรอกดพร้อม (ไม่งั้นคนที่เหลือรอคนที่ออกไปแล้วตลอด)
          this.dungeon.members = this.dungeon.members.filter((u) => u !== p.userId); this.dungeon.ready.delete(p.userId);
        }
        if (this.dungeon) { this.towerSendOut(p, now); if (!this.dungeon.started && !this.dungeon.goAt && this.players.size) this.dgReadyCheck(now); }   // ออกได้ทุกเมื่อ (ผู้ใช้สั่ง 2026-10-23 · ปุ่มออกจากดันเจี้ยน) · ออกก่อนจบ = ไม่ได้รางวัล ไม่เสียรอบ (นับรอบตอนบอสตาย)
        else console.warn("[dungeon-leave] ข้าม (ไม่ใช่ห้องดันเจี้ยน)", JSON.stringify({ room: this.room, user: p.userId.slice(0, 8) }));
        break;
      case "tower_leave": this.towerLeave(p, now); break;
      case "tower_rank": void this.towerRankSend(p); break;
      case "use": {
        if (ITEMS[String(msg.item)]?.box) this.openBox(p, String(msg.item), Math.max(1, Math.min(BOX_OPEN_MAX, Math.floor(Number(msg.n)) || 1)));
        else if (ITEMS[String(msg.item)]?.expTicket) this.useExpTicket(p, String(msg.item));
        else if (ITEMS[String(msg.item)]?.expPassMs) this.useExpPass(p, String(msg.item), now);
        else if (ITEMS[String(msg.item)]?.dropTicket) this.useDropTicket(p, String(msg.item));
        else if (ITEMS[String(msg.item)]?.petCard) void this.usePetCard(p, String(msg.item), now);
        else if (ITEMS[String(msg.item)]?.wingToggle) this.toggleWing(p, String(msg.item));
        else if (ITEMS[String(msg.item)]?.npToggle) this.toggleNameplate(p, String(msg.item));
        else if (ITEMS[String(msg.item)]?.wskinToggle) this.toggleWeaponSkin(p, String(msg.item));
        else if (ITEMS[String(msg.item)]?.costumeToggle) this.toggleCostume(p, String(msg.item));
        else if (ITEMS[String(msg.item)]?.buffaloPass) this.useBuffaloPass(p, String(msg.item));   // ตั๋วควายศึก (ถาวร)
        else if (ITEMS[String(msg.item)]?.elephPass) this.useElephPass(p, String(msg.item));   // บัตรช้างเผือกน้อย (ถาวร · แจกฟรี)
        else if (ITEMS[String(msg.item)]?.anonPass) this.useAnonPass(p, String(msg.item));
        else if (ITEMS[String(msg.item)]?.achTitle) this.useTitleItem(p, String(msg.item));   // ไอเทมฉายา Siam Pass (เจ้ามหานที · ฤดู 2)   // สัตว์ขี่ปลาอานนท์ (ถาวร · Siam Pass ฤดู 2)
        else if (ITEMS[String(msg.item)]?.roosterRent) this.useRoosterTicket(p, String(msg.item), now);   // ตั๋วไก่ชนยักษ์ 7 วัน
        else if (ITEMS[String(msg.item)]?.saddle) { const k = saddleOfItem(String(msg.item)); if (k) this.mountSaddle(p, k, now); }
        else if (ITEMS[String(msg.item)]?.genderCard) void this.useGenderCard(p, String(msg.item));
        else if (ITEMS[String(msg.item)]?.renameCard) void this.useRenameCard(p, String(msg.item), msg.name);
        else if (ITEMS[String(msg.item)]?.rerollScroll) this.useRerollScroll(p, String(msg.item), msg.inst);
        else if (ITEMS[String(msg.item)]?.card) this.send(p, { t: "notice", text: "ใส่การ์ดได้ที่สมุดสะสม (เมนูเพิ่มเติม)" });   // การ์ดอยู่แท็บใช้ได้ · client เปิดสมุดเอง ไม่ส่ง use
        else if (ITEMS[String(msg.item)]?.scroll) this.send(p, { t: "notice", text: "ใช้ม้วนคาถาธาตุที่หน้าตีบวก → ใส่ธาตุ" });   // เลิกเคลือบ 30 นาที
        else if (ITEMS[String(msg.item)]?.vipDays) void this.useVipCard(p, String(msg.item), now);
        else if (ITEMS[String(msg.item)]?.classCard) void this.useClassCard(p, String(msg.item), msg.cls, now);
        else { const it = String(msg.item), cb = charBoundOf(it); this.usePotion(p, cb && (p.inv.get(cb) ?? 0) > 0 ? cb : it, now); }   // ปุ่มยาด่วน (ยาปกติ): มียาผูกตัวละครชนิดเดียวกัน = ใช้อันนั้นก่อน
        break;
      }
      case "discard": {
        // ทิ้งของในกระเป๋า (ผู้ใช้สั่ง): server ตรวจเองทั้งหมด — ต้องมีของจริง · ไม่ใช่ไอเท็มเควส · อุปกรณ์ทิ้งทีละชิ้นด้วย inst และต้องอยู่ในกระเป๋า (ไม่ใช่ที่สวมอยู่) · ของซ้อนกองทิ้ง 1..จำนวนที่มี
        if (p.dead || p.shopBusy || p.enhBusy || p.clsBusy || p.reviveBusy) return;
        const item = String(msg.item), def = ITEMS[item];
        if (!def) return;
        if (def.kind === "quest") { this.send(p, { t: "notice", text: "ไอเท็มเควสทิ้งไม่ได้" }); return; }
        if (def.charBound) { this.send(p, { t: "notice", text: CHAR_BOUND_TEXT }); return; }   // ของผูกตัวละคร (แพ็กเติมเงิน) ทิ้งไม่ได้
        if (isLockedIn(p.quests.locks, item, isGear(item) && typeof msg.inst === "string" ? msg.inst : null)) { this.send(p, { t: "notice", text: LOCKED_TEXT }); return; }   // ล็อกไว้ = ทิ้งไม่ได้
        if (isGear(item)) {
          const instId = typeof msg.inst === "string" ? msg.inst : "";
          const i = instId ? bagOf(p.items).find((x) => x.id === instId && x.item === item) : undefined;
          if (!i) return;
          if (tplusBound(i.roll)) { this.send(p, { t: "notice", text: TPLUS_BOUND_TEXT }); return; }   // ของ T+ ผูกตัวละครแล้ว ทิ้งไม่ได้
          p.items.splice(p.items.indexOf(i), 1);
          this.releaseCards(p, i, "ทิ้ง");
          p.gearRemoved.add(i.id);
        } else {
          const n = Math.floor(Number(msg.count ?? 1));
          const have = p.inv.get(item) ?? 0;
          if (!Number.isFinite(n) || n < 1 || n > have) return;
          p.inv.set(item, have - n);
        }
        this.send(p, { t: "inv", items: this.invOf(p) });
        this.questInvChanged(p);
        this.send(p, { t: "notice", text: `ทิ้ง ${def.name} แล้ว` });
        break;
      }
      case "shop_remote": {   // ปุ่ม "ขายของ" ในกระเป๋า: เปิดหน้าต่างเดียวกับคุยกับแม่ค้ายา จากที่ไหนก็ได้ (ซื้อ/ขายใช้ได้ 15 นาทีหลังเปิดหรือจนกว่าจะเปิดใหม่)
        if (p.dead || p.shopBusy) return;
        p.remoteShopUntil = now + 15 * 60_000;
        this.openDialog(p, "npc_potion");
        break;
      }
      case "buy": {
        if (LOOT_SELL_ENABLED && p.shopBusy) return;   // กำลังบันทึกการขาย: ไม่ให้ใช้เบี้ยซ้อน (กันเบี้ยติดลบ)
        const petFood = petFoodById(msg.item);
        if (petFood) { void this.buyPetFood(p, petFood, Math.floor(Number(msg.count))); break; }   // อาหารสัตว์ (ร้านเบี้ยในกระเป๋า): เข้าคลังอาหารของบัญชี ไม่เข้ากระเป๋า
        if (ITEM_SOURCES_ACTIVE) {   // เปิดแหล่งได้ของอุปกรณ์: ซื้อได้เฉพาะตอนอยู่ใกล้ NPC ที่ขายชิ้นนั้น (สวิตช์ปิด = ไม่ตรวจ เหมือนเดิม)
          const sellers = sellersOf(String(msg.item));
          if (p.shopBusy) return;
          if (!sellers.some((n) => this.nearNpc(p, n))) { if (sellers.length) this.send(p, { t: "notice", text: "ต้องอยู่ใกล้ร้านที่ขายของชิ้นนั้นจึงจะซื้อได้" }); return; }
        }
        const def = ITEMS[String(msg.item)];
        const n = Math.floor(Number(msg.count));
        if (!def?.price || !(n >= 1 && n <= maxBuyOf(def.kind)) || p.money < def.price * n) return;
        p.money -= def.price * n; econ("npc_buy_item", -(def.price * n)); if (ITEM_SOURCES_ACTIVE) this.gsTax(p, def.price * n);   // ภาษีเมือง: เฉพาะซื้อจากร้าน NPC จริง (สวิตช์เปิด = ตรวจยืนใกล้แม่ค้าแล้ว · ปิด = ร้านเบี้ยซื้อได้ทุกที่ ไม่เก็บ)
        this.give(p, String(msg.item), n);
        this.send(p, { t: "inv", items: this.invOf(p) });
        this.send(p, { t: "stats", self: this.stats(p) });
        this.questInvChanged(p);
        break;
      }
      case "stat_add": {
        // ใช้แต้มค่าพลัง: server ตรวจชื่อค่า, ไม่เกิน STAT_MAX, แต้มพอ (ราคาขั้นละ floor((x-1)/10)+2)
        const k = msg.stat, n = Math.floor(Number(msg.amount));
        if (!STAT_KEYS.includes(k) || !(n >= 1) || p.st[k] + n > STAT_MAX) return;
        const cost = statCostN(p.st[k], n);
        if (cost > p.points) return;
        p.points -= cost;
        p.st[k] += n;
        this.recalc(p);
        this.send(p, { t: "stats", self: this.stats(p) });
        break;
      }
      case "stat_auto": {
        if (p.dead) return;
        // แบบแนะนำ: ที่ผู้เล่นเลือก (ต้องเป็นของอาชีพตัวเอง) ไม่งั้นแบบของสายที่เลือก/แบบพื้นฐานอาชีพ · แผนคิดจากค่าจริงบน server เสมอ
        const plan = planStatAuto(p.st, p.points, p.cls ?? null, msg.preset, p.skl ? chosenPathOf(p.skl.levels)?.id ?? null : null);
        if (plan.used <= 0) { this.send(p, { t: "notice", text: p.points > 0 ? "แต้มไม่พอสำหรับอัพเพิ่ม" : "ไม่มีแต้มว่างให้อัพ" }); return; }
        // หน้ายืนยันส่งแผนที่ผู้เล่นเห็นมาด้วย: ไม่ตรง (ค่า/แต้มเปลี่ยนระหว่างรอ) = ไม่อัพ ให้กดดูใหม่ (ไม่อัพสิ่งที่ผู้เล่นไม่ได้เห็น)
        if (msg.expect !== undefined && !statAutoMatches(plan.add, msg.expect)) { this.send(p, { t: "notice", text: "ค่าพลังหรือแต้มเปลี่ยนไปแล้ว กดอัพออโต้ใหม่เพื่อดูแผนล่าสุด" }); this.send(p, { t: "stats", self: this.stats(p) }); return; }
        for (const k of STAT_KEYS) p.st[k] += plan.add[k];
        p.points -= plan.used;
        this.recalc(p);
        this.send(p, { t: "stats", self: this.stats(p) });
        this.send(p, { t: "notice", text: `อัพค่าพลังอัตโนมัติ (${plan.preset.name}): ${statAutoSummary(plan.add)} · ใช้ ${plan.used} แต้ม เหลือ ${p.points}` });
        break;
      }
      case "auto_equip": {
        if (p.dead || p.warping) return;
        const plan = planAutoEquip(p.items, { level: p.level, cls: p.cls ?? null, stats: p.st });
        if (plan.changed <= 0) { this.send(p, { t: "notice", text: "สวมใส่ครบดีที่สุดแล้ว ไม่มีชิ้นที่ดีกว่าในกระเป๋า" }); return; }
        { const a1 = p.items.find((i) => plan.assign[i.id] === "acc1"), a2 = p.items.find((i) => plan.assign[i.id] === "acc2"), k1 = puroiKindOf(a1?.item);   // กันชั้นสอง: พระชนิดเดียวกัน 2 ช่อง = ไม่ทำตามแผน (ตรวจบั๊ก 2026-11-15)
          if (k1 && k1 === puroiKindOf(a2?.item) && (a1!.slot !== "acc1" || a2!.slot !== "acc2")) { this.send(p, { t: "notice", text: "สวมพระเครื่องชนิดเดียวกัน 2 ช่องไม่ได้" }); return; } }
        for (const i of p.items) if (i.id in plan.assign) i.slot = plan.assign[i.id];
        this.gearChanged(p);
        const gain = plan.before > 0 ? Math.round(((plan.after - plan.before) / plan.before) * 100) : 0;
        this.send(p, { t: "notice", text: `สวมใส่อัตโนมัติ: เปลี่ยน ${plan.changed} ช่อง · พลังรวม ${gain >= 0 ? "+" : ""}${gain}%` });
        break;
      }
      case "stat_reset": {
        if (p.dead) return;
        const cost = statResetCost(p.quests.statResets ?? 0);   // ครั้งแรกฟรี
        if (p.money < cost) { this.send(p, { t: "notice", text: `เบี้ยไม่พอ (ต้องใช้ ${cost.toLocaleString("en-US")} เบี้ย)` }); return; }
        p.money -= cost; econ("stat_reset", -cost); p.quests.statResets = (p.quests.statResets ?? 0) + 1; p.saved = null;
        p.st = newStats(); p.points = statPointsTotal(p.level) + rebirthStatBonus(p.quests);
        this.recalc(p);
        this.send(p, { t: "stats", self: this.stats(p) });
        this.send(p, { t: "notice", text: `รีเซ็ตค่าพลังแล้ว${cost ? "" : " (ครั้งแรกฟรี)"} อัพแต้มใหม่ได้เลย` });
        break;
      }
      case "map_warp": {
        if (p.dead || p.warping || typeof msg.map !== "string" || this.pkLocked(p, now)) return;
        if (this.dungeon || this.tower || this.rk || this.gs) { this.send(p, { t: "notice", text: "ออกจากดันเจี้ยน/หอคอยก่อน" }); return; }   // เหมือน npc_warp: เดิมวาปออกจากห้องรอดันเจี้ยนได้แต่ชื่อยังค้างในรายชื่อรอกดพร้อม (ตรวจบั๊ก 2026-11-15)
        const vip = (p.mall?.cardUntil ?? 0) > Date.now();   // บัตร VIP ยังไม่หมดอายุ = วาปทั่วโลกฟรี (ผู้ใช้สั่ง)
        const dec = warpDecision(msg.map, this.map.id, p.money, vip);
        if (!dec.ok) { this.send(p, { t: "notice", text: dec.reason ?? "วาปไม่ได้" }); return; }
        if (!vip) p.money -= WARP_COST; econ("warp", -WARP_COST);
        p.saved = null;   // หักเบี้ยแล้ว warp() บันทึกเต็ม (saveFinal) ก่อนส่งไปแมพใหม่
        this.send(p, { t: "stats", self: this.stats(p) });
        this.send(p, { t: "notice", text: `วาปไป ${MAPS[msg.map]?.name ?? msg.map} (${vip ? "ฟรี · บัตร VIP" : `−${WARP_COST.toLocaleString("en-US")} เบี้ย`})` });
        void this.warp(p, msg.map, null);
        break;
      }
      case "npc_warp": {   // VIP: วาปไปข้าง NPC (ปุ่มซื้อยา/ตีบวก · ผู้ใช้สั่ง 2026-10-21) · client คุยกับ NPC เองเมื่อถึง
        const npc = NPCS[String(msg.npc)];
        if (!npc || p.dead || p.warping || this.pkLocked(p, now)) return;
        if (this.dungeon || this.tower || this.rk || this.gs) { this.send(p, { t: "notice", text: "ออกจากดันเจี้ยน/หอคอยก่อน" }); return; }
        if ((p.mall?.cardUntil ?? 0) <= Date.now()) { this.send(p, { t: "notice", text: "วาปหา NPC ได้เฉพาะ VIP" }); return; }
        if (p.level < LOTUS_MIN_LEVEL && Object.values(HEAVEN_ZONE_MAP).includes(npc.map)) { this.send(p, { t: "notice", text: `เกาะสวรรค์เปิดรับผู้กล้าเลเวล ${LOTUS_MIN_LEVEL} ขึ้นไป` }); return; }   // เดิมวาปหา NPC บนเกาะสวรรค์ (ยายทิพย์) ข้ามเกณฑ์เลเวลได้ (ตรวจบั๊ก 2026-11-15)
        const dest = getMap(npc.map);
        const spots = [[0, 1], [1, 1], [-1, 1], [1, 0], [-1, 0], [0, 2], [0, -1]].map(([dx, dy]) => ({ x: npc.x + dx, y: npc.y + dy })).filter((c) => dest.isWalkable(c.x, c.y));
        const at = spots[0] ?? dest.entryCell(null);
        this.send(p, { t: "notice", text: `วาปไปหา ${npc.name} (VIP)` });
        void this.warp(p, npc.map, null, { pos: at });
        break;
      }
      case "storage_open": case "storage_put": case "storage_take": case "storage_expand": case "storage_money": void this.storageMsg(p, msg, now); break;   // expand/money เดิมไม่ได้ส่งต่อ = กดแล้วเงียบ (ตรวจโค้ด 2026-10-30)
      case "duel_request": this.duel.request(p.id, msg.name); break;
      case "duel_respond": this.duel.respond(p.id, msg.accept); break;
      case "duel_attack": this.duel.attack(p.id); break;
      case "duel_forfeit": this.duel.forfeit(p.id); break;
      case "duel_rank": void this.duelRank(p); break;
      case "trade_request": this.trade.request(p.id, msg.name); break;
      case "trade_respond": this.trade.respond(p.id, msg.accept); break;
      case "trade_offer": this.trade.offer(p.id, msg); break;
      case "trade_ready": this.trade.ready(p.id, msg.rev, msg.on); break;
      case "trade_confirm": this.trade.confirm(p.id, msg.rev, msg.on); break;
      case "trade_cancel": this.trade.cancel(p.id); break;
      case "mall_open": void this.mallOpen(p); break;
      case "market_open": case "market_list": case "market_quote": case "market_sell": case "market_buy": case "market_cancel": case "market_mine": case "market_mailbox": case "market_history": case "market_claim":
        void this.marketMsg(p, msg, now); break;
      case "mail_list": case "mail_read": case "mail_claim": case "mail_delete": void this.mailMsg(p, msg, now); break;
      case "mail_ping": if (now - (p.mailPingAt ?? 0) >= 5000) { p.mailPingAt = now; void this.mailUnread(p, now); } break;   // ป้ายแดงจดหมาย (ไม่ถี่กว่า 5 วิ)   // จดหมาย (shared/mailConfig.ts)
      case "mall_buy": void this.mallBuy(p, msg, now); break;
      case "tp_open": if (this.nearNpc(p, TPLUS_SMITH_NPC)) this.send(p, { t: "tp_ui", ui: this.tpUi(p) }); break;   // ยักษ์ช่างทอง (shared/tplusSmith.ts)
      case "tp_enh": case "tp_smelt": case "tp_inherit": case "tp_transfer": void this.tplusSmith(p, msg, now); break;
      case "mall_gift_open": void this.giftOpen(p, msg.to); break;
      case "mall_gift": void this.giftSend(p, msg, now); break;
      case "mount_open": this.mountSend(p); break;
      case "book_open": this.bookSend(p); break;
      case "gc_open": void this.gcSrv.open(p, now); this.bookSend(p); break;   // กาชาการ์ด (server/src/cardGachaServer.ts) · book_state = จำนวนการ์ด/ดาวฝัง/ผง
      case "gc_pull": void this.gcSrv.pull(p, msg.b, msg.n, msg.reqId, now); break;
      case "gc_equip": void this.gcSrv.equip(p, msg.card, now); break;
      case "gc_unequip": void this.gcSrv.unequip(p, msg.slot, now); break;
      case "gc_feature": void this.gcSrv.feature(p, msg.b, msg.card, now); break;
      case "cbook_embed": case "cbook_embed_all": case "cbook_dust": case "cbook_dust_extra": case "cbook_buy": case "cbook_lock": case "cbook_tut": void this.cbookSrv.handle(p, msg as CbMsg, now); break;   // ฝังสมุด (server/src/cardBookServer.ts)
      case "scale_ex": this.scaleExchange(p, msg.piece, Date.now()); break;
      case "lotus_craft": this.lotusCraft(p, msg.n, Date.now()); break;
      case "petal_shard_ex": this.shardExchange(p, msg.n, Date.now()); break;   // แลกเศษกลีบบัวทิพย์ 100 → กลีบ 1 (ยายทิพย์)
      case "rebirth": this.rebirth(p, Date.now()); break;   // จุติ (shared/rebirthConfig.ts)   // ร้อยกลีบบัวทิพย์ 10 → ดอกบัวจุติ 1 (ยายทิพย์)   // แลกเกล็ดเพชรชาละวัน (พรานเฒ่าเกล็ดเพชร)
      case "ach_open": this.achs.open(p); break;   // ความสำเร็จ (server/src/achievements.ts)
      case "ach_equip": this.achs.equip(p, msg.id); break;
      case "card_insert": if (typeof msg.card === "string" && typeof msg.inst === "string") void this.cardInsert(p, msg.reqId, msg.card, msg.inst); break;   // ช่างตีบวก (blacksmith v2)
      case "card_remove": if (typeof msg.inst === "string") void this.cardRemove(p, msg.reqId, msg.inst); break;
      case "element_remove": void this.unelement(p, msg); break;   // ถอดธาตุ (blacksmith v2)
      case "drop_info": this.dropInfoSend(p, now); break;
      case "wing_register": if (typeof msg.item === "string") this.wingRegister(p, msg.item, now); break;
      case "wing_unregister": if (typeof msg.item === "string") this.wingUnregister(p, msg.item, now); break;
      case "mount_ride": this.mountRide(p, typeof msg.on === "boolean" ? msg.on : !p.riding, now); break;
      case "mount_saddle": if (isSaddleKey(msg.skin)) this.mountSaddle(p, msg.skin, now); break;
      case "mount_select": if (isMountId(msg.id)) this.mountSelect(p, msg.id, now); break;   // เลือกตัวขี่ (ควาย/ไก่ชนยักษ์/เต่า)
      case "spw_color": this.spwColor(p, msg.color, now); break;   // ปีก Siam Pass: เปลี่ยนสี (shared/spassWing.ts)
      case "spass_open": await this.spass.open(p); break;   // Siam Pass (server/src/siamPassServer.ts)
      case "spass_claim": await this.spass.claim(p, msg.tier, msg.lane); break;
      case "spass_claim_all": await this.spass.claimAll(p); break;
      case "spass_mission": this.spass.claimMission(p, msg.id); break;
      case "spass_buy": await this.spass.buy(p, msg.reqId, msg.plus === true); break;
      case "spass_buy_lv": await this.spass.buyTiers(p, msg.reqId, msg.n); break;
      case "ref_open": await this.refs.open(p); break;   // ชวนเพื่อน (server/src/referral.ts)
      case "ref_code": await this.refs.setCode(p, msg.code); break;
      case "ref_bind": await this.refs.bind(p, msg.code, msg.auto === true); break;
      case "ref_claim": await this.refs.claim(p, msg.side === "invitee" ? "invitee" : "referrer", msg.id); break;
      case "wg_open": void this.wgOpen(p); break;
      case "wg_pull": void this.wgPull(p, msg.n === 10 ? 10 : 1, msg.reqId, now, msg.cur === "bia" ? "bia" : "gold"); break;
      case "wg_assemble": void this.wgAssemble(p, msg.kind, msg.reqId, now); break;
      case "starter_claim": void this.starterKitClaim(p, now); break;   // NPC สนับสนุนมือใหม่ (ตัวละครละครั้ง)
      case "stat_batch": this.statBatch(p, msg, now); break;
      case "preset_switch": this.presetSwitch(p, msg.to, now); break;   // พรีเซ็ตอุปกรณ์ + สเตตัส (shared/gearPreset.ts)
      case "bot": {
        if (typeof msg.potion === "string" && (POTION_PREFS as readonly string[]).includes(msg.potion)) p.potionPref = msg.potion;
        const v = Math.round(Number(msg.potionAt));
        p.potionAt = v >= 0 && v <= 95 ? v : 0;
        if (msg.autoSkill !== undefined) p.autoSkill = !!msg.autoSkill;   // ไม่ส่ง = คงค่าเดิม
        if (msg.mobs !== undefined) {   // วงบอท: เลือกชนิดมอนที่จะตี (เฉพาะชนิดที่มีในแมพนี้ · ว่าง/null = ทุกชนิด)
          const ok = Array.isArray(msg.mobs) ? msg.mobs.filter((x): x is string => typeof x === "string" && x in this.map.zones).slice(0, 16) : [];
          p.autoMobs = ok.length ? new Set(ok) : null;
        }
        if (msg.radius !== undefined) { const rv = Math.round(Number(msg.radius)); p.autoRadius = rv === 0 ? 0 : Number.isFinite(rv) ? Math.max(BOT_RADIUS_MIN, Math.min(BOT_RADIUS_MAX, rv)) : AUTO_RADIUS; }
        if (msg.lootKinds !== undefined) { const ks = Array.isArray(msg.lootKinds) ? msg.lootKinds.filter((x): x is string => x === "use" || x === "mat" || x === "tal" || x === "eq") : null; p.autoLootKinds = ks ? new Set(ks) : null; }
        if (msg.lootOff !== undefined) p.autoLootOff = new Set(Array.isArray(msg.lootOff) ? msg.lootOff.filter((x): x is string => typeof x === "string" && x in ITEMS).slice(0, 400) : []);
        if (msg.lootMinTier !== undefined) { const v = Math.round(Number(msg.lootMinTier)); p.autoMinTier = Number.isFinite(v) ? Math.max(0, Math.min(20, v)) : 0; }
        if (msg.lootQs !== undefined) { const qs = Array.isArray(msg.lootQs) ? msg.lootQs.map((x) => Math.round(Number(x))).filter((x) => x >= 0 && x <= 5) : []; p.autoQs = qs.length && ![0, 1, 2, 3, 4].every((q) => qs.includes(q)) ? new Set(qs) : null; }   // ครบ 5 สีที่ดรอป (ขาว/เขียว/ฟ้า/ม่วง/ส้ม) = ไม่กรอง · แดง (5) ส่งมาด้วยเสมอ
        if (msg.lootMinQ !== undefined) { const v = Math.round(Number(msg.lootMinQ)); p.autoMinQ = Number.isFinite(v) ? Math.max(0, Math.min(3, v)) : 0; }
        if (msg.mode !== undefined) p.autoExpFirst = msg.mode === "exp";
        if (msg.autoSell !== undefined) p.autoSell = msg.autoSell === true;   // ขายของอัตโนมัติ (VIP) · ไม่ส่ง = คงค่าเดิม
        if (msg.sellQs !== undefined) p.sellQs = parseGearQs(msg.sellQs);   // ขายอุปกรณ์อัตโนมัติ (VIP): สีที่ขาย · ว่าง = ไม่ขายอุปกรณ์
        if (msg.sellTypes !== undefined) p.sellTypes = parseGearTypes(msg.sellTypes);   // ประเภทอุปกรณ์ที่ขาย · null = ทุกประเภท
        if (typeof msg.vipLoot === "boolean") p.vipLoot = msg.vipLoot;   // เก็บของอัตโนมัติ (VIP) · ไม่ส่ง/ค่าเสีย = คงค่าเดิม
        if (msg.atkAll !== undefined) p.autoAtkAll = !!msg.atkAll;
        if (msg.buffOnly !== undefined) p.autoBuffOnly = !!msg.buffOnly;
        if (msg.pk !== undefined) p.autoPk = !!msg.pk;
        if (msg.pkOnly !== undefined) p.autoPkOnly = !!msg.pkOnly;
        if (msg.pkRevenge !== undefined) p.autoPkRevenge = !!msg.pkRevenge;
        if (msg.keepMp !== undefined) { const kv = Math.round(Number(msg.keepMp)); p.autoKeepMp = kv >= 0 && kv <= 95 ? kv : 0; }
        if (msg.spAt !== undefined) { const sv = Math.round(Number(msg.spAt)); p.spAt = sv >= 0 && sv <= 95 ? sv : 0; }   // ไม่ส่ง spAt (เช่นบอทผู้ชำนาญ) = คงค่าเดิม
        break;
      }
      case "npc_yes": {   // ตอบ "ไป" ในกล่องถามของ NPC: ต้องเป็น NPC ที่เพิ่งถาม · ยังอยู่ใกล้ · ตรวจเงื่อนไขซ้ำ
        const ask = p.npcAsk, npc = String(msg.npc);
        p.npcAsk = undefined;
        if (!ask || ask.npc !== npc || Date.now() > ask.until || !NPCS[npc] || NPCS[npc].map !== this.map.id || cheb(p.x, p.y, NPCS[npc].x, NPCS[npc].y) > TALK_RANGE + 3) return;
        if (npc === LOTUS_NPC && MAPS[LOTUS_MAP]) {
          if (p.level < LOTUS_MIN_LEVEL || p.dead || p.warping || this.dungeon || this.tower || this.rk || this.gs) return;
          this.send(p, { t: "notice", text: "เทพธิดาพาขึ้นสู่ลานบัวทิพย์" }); void this.warp(p, LOTUS_MAP, "rahu");
        }
        break;
      }
      case "talk": {
        // กดที่ NPC = เดินไปหา (ยกเลิกการตีและ auto เหมือนเดินเอง) ถึงแล้วเปิดหน้าคุย
        const npc = NPCS[String(msg.npc)];
        if (!npc || npc.map !== this.map.id) return;
        if (p.auto) { p.auto = false; this.send(p, { t: "auto", on: false }); }
        if (p.target) { p.target = null; this.send(p, { t: "target", id: null }); }
        p.pickup = null;
        p.chaseKey = null;
        p.talk = npc.id;
        break;
      }
      case "quest_accept": {
        const q0 = QUESTS[String(msg.id)];
        if (q0 && q0.autoOffer && !q0.needNpc) { this.questAcceptAuto(p, q0, now); break; }   // เควสแบบเด้งเอง: ตอบ quest_offer ไม่ต้องอยู่ใกล้ NPC
        const q = QUESTS[String(msg.id)];
        if (!q || !this.nearNpc(p, q.npc) || !canAccept(q, p.level, p.quests)) return;
        p.quests.active[q.id] = 0;
        this.send(p, { t: "quests", log: p.quests });
        this.openDialog(p, q.npc); // เควสคุยกับคนให้เอง (q001) ส่งได้ทันที
        break;
      }
      case "quest_done": {
        const q = QUESTS[String(msg.id)];
        if (!q || !this.nearNpc(p, q.turnIn) || !isComplete(q, p.quests, (i) => this.have(p, i))) return;
        this.completeQuest(p, q.id);
        this.openDialog(p, q.turnIn); // มีเควสต่อจากนี้ → เสนอต่อเลย
        break;
      }
      case "quest_claim": this.questClaim(p, msg.id, now); break;
      case "daily_chest": void this.dailyChest(p, msg.p, now); break;
      case "cbt_claim": this.cbtClaim(p, msg.lv); break;
      case "item_lock": {   // ล็อก/ปลดล็อกไอเทม (ของต้องมีอยู่จริง · อุปกรณ์ต้องเป็นชิ้นของเรา) · ตอบ quests (มี locks)
        const item = String(msg.item ?? ""), inst = typeof msg.inst === "string" ? msg.inst : null;
        if (!ITEMS[item]) return;
        if (inst && !p.items.some((i) => i.id === inst && i.item === item)) return;
        const s = new Set(p.quests.locks ?? []), k = lockKey(item, inst);
        if (msg.on === true) { if (s.size >= LOCK_MAX && !s.has(k)) { this.send(p, { t: "notice", text: `ล็อกได้สูงสุด ${LOCK_MAX} รายการ` }); return; } s.add(k); } else s.delete(k);
        p.quests.locks = [...s];
        this.send(p, { t: "quests", log: p.quests });
        break;
      }
      case "item_lock_sync": {   // ย้ายค่าล็อกเดิมในเครื่องมาเก็บที่ server: รับเฉพาะตอนยังไม่เคยมี locks (ครั้งแรก)
        if (p.quests.locks !== undefined) return;
        p.quests.locks = parseLocks(msg.keys) ?? [];
        this.send(p, { t: "quests", log: p.quests });
        break;
      }   // ชาเลนจ์รายวัน: หีบแต้ม
      case "quest_skip": this.questSkip(p, msg.id, now); break;
      case "claimQuest": {
        // รับรางวัลระยะไกล: ข้ามแค่เงื่อนไข nearNpc ที่เหลือ (กำลังทำอยู่ + ครบเป้าจริง + claim:"popup") ตัดสินด้วย canClaim ตัวเดียวกับ client
        // ส่งซ้ำ/สองแท็บ: completeQuest ลบเควสออกจาก active ทันที ครั้งถัดไปไม่ผ่านเงื่อนไข ไม่ได้รางวัล/ไม่หักของซ้ำ
        const q = QUESTS[String(msg.id)];
        if (!q || !canClaim(q, p.quests, (i) => this.have(p, i))) { this.send(p, { t: "quests", log: p.quests }); return; }
        this.completeQuest(p, q.id);
        break;
      }
      case "apply_element": {
        await this.applyElement(p, msg, now);
        break;
      }
      case "enhance": {
        await this.enhance(p, msg, now);
        break;
      }
      case "forge_smelt": await this.forgeSmelt(p, msg); break;   // ระบบหลอม (shared/forgeConfig.ts)
      case "forge_up": await this.forgeUp(p, msg); break;
      case "pluk_up": await this.plukUp(p, msg); break;         // ปลุกเสก (shared/plukConfig.ts)
      case "pluk_craft": await this.plukCraft(p, msg); break;   // หลอมหินปลุกเสก
      case "yan_state": await this.yanState(p); break;          // ลงยันต์ (shared/yantraConfig.ts)
      case "yan_roll": await this.yanRoll(p, msg); break;
      case "yan_pick": await this.yanPick(p, msg); break;
      case "yan_buy": await this.yanBuy(p, msg); break;
      case "enhance_move": await this.enhanceMove(p, msg); break;   // ย้ายตีบวก (ระบบใหม่ 2026-11-01)
      case "reroll_line": await this.smithReroll(p, msg.reqId, msg.inst, { mode: "line", idx: msg.idx }); break;   // รีออฟที่ช่างตีบวก (2026-11-01)
      case "reroll_all": await this.smithReroll(p, msg.reqId, msg.inst, { mode: "all", locks: msg.locks }); break;
      case "forge_stone": await this.forgeStone(p, msg); break;
      case "equip": {
        if (this.rk && (this.rk.ph === "count" || this.rk.ph === "fight")) { this.send(p, { t: "notice", text: "เปลี่ยนอุปกรณ์ระหว่างยกดวลไม่ได้" }); return; }   // กันถอด-ใส่เติมเลือดเลี่ยงเพดานยา
        if (p.shopBusy) return;   // กำลังฝาก/ลงขาย/ขาย/หลอม (รอฐาน): ห้ามสวมชิ้นที่กำลังถูกย้าย
        // ใส่ของจากกระเป๋า: ช่องว่างช่องแรกที่ใส่ได้ ถ้าเต็มทุกช่องสลับกับช่องแรก (ของเดิมกลับเข้ากระเป๋า)
        const item = String(msg.item);
        const instId = typeof msg.inst === "string" ? msg.inst : undefined;
        const denied = equipDeniedFor(item, p.level, p.cls, rebirthOf(p.quests));   // + T+ ต้องจุติถึงเทียร์   // สวิตช์ปิด = null เสมอ · ของที่สวมอยู่เดิมไม่ถูกแตะ (ตรวจเฉพาะตอนสวมใหม่) · ระบบอาชีพเปิด = ตรวจสายตามอาชีพของผู้เล่น
        if (denied) { this.send(p, { t: "notice", text: equipDeniedText(denied, item) }); return; }
        if (typeof msg.slot === "string" && puroiDupBlocked(item, msg.slot, p.equip)) { this.send(p, { t: "notice", text: "ใส่พระเครื่องชนิดเดียวกันซ้ำ 2 ช่องไม่ได้" }); return; }
        const slotsBefore = new Map(p.items.map((i) => [i.id, i.slot] as [string, string | null]));
        const eqSlot = equipInst(p.items, item, instId, typeof msg.slot === "string" ? msg.slot : undefined);
        if (eqSlot === null) return;   // ถอดของเก่าก่อนสวมของใหม่อยู่ในฟังก์ชัน (ไม่ชน unique ของช่อง)
        this.gearChanged(p);
        // โอนย้ายตีบวกอัตโนมัติ (ผู้ใช้สั่ง 2026-10-19): ชิ้นที่ถูกถอดออกจากช่องนี้ → ชิ้นใหม่ (สีเท่ากัน/สูงกว่า · ชิ้นใหม่ต่ำกว่าเท่านั้น) ชิ้นเก่าเหลือ +0
        const oldInst = p.items.find((i) => slotsBefore.get(i.id) === eqSlot && i.slot === null), newInst = p.items.find((i) => i.slot === eqSlot);
        if (newInst && isTplus(newInst.item) && !tplusBound(newInst.roll)) void this.tplusBind(p, newInst);   // ของ T+ สวมครั้งแรก = ผูกตัวละคร
        if (ENHANCE_TRANSFER_ENABLED && oldInst && newInst && oldInst !== newInst) void this.transferEnhance(p, oldInst, newInst);   // ปิดแล้ว (ผู้ใช้สั่ง 2026-10-21: เอาโอนย้ายตีบวกออก · เปลี่ยนชิ้นแล้ว + ติดไปด้วย)
        break;
      }
      case "unequip": {
        if (this.rk && (this.rk.ph === "count" || this.rk.ph === "fight")) { this.send(p, { t: "notice", text: "เปลี่ยนอุปกรณ์ระหว่างยกดวลไม่ได้" }); return; }
        const slot = SLOTS.find((s) => s.key === msg.slot)?.key;
        if (!slot || !unequipInst(p.items, slot)) return;
        this.gearChanged(p);
        break;
      }
      case "auto": {
        p.auto = !!msg.on;
        if (p.auto && !this.botAllowAuto(p, Date.now())) p.auto = false;   // สตามิน่าบอทหมด = เปิด auto ไม่ได้
        const r = this.autoR(p);
        if (p.auto) { const c = this.stepCell(p); p.autoCenter = { x: c.x, y: c.y }; } else p.autoCenter = null;   // วงบอท: ศูนย์กลาง = ช่องที่กด AUTO
        this.send(p, p.auto && p.autoCenter ? { t: "auto", on: true, cx: p.autoCenter.x, cy: p.autoCenter.y, r: r >= BOT_RADIUS_UNLIMITED ? 0 : r } : { t: "auto", on: p.auto });
        break;
      }
    }
  }

  async webSocketClose(ws: WebSocket, code: number) {
    await this.drop(ws);
    try { this.closeWs(ws, code === 1005 ? 1000 : code, "bye"); } catch { /* already closed */ }
  }

  async webSocketError(ws: WebSocket) {
    await this.drop(ws);
  }

  /** วาปไปแมพอื่น (1 แมพ = 1 Durable Object): ออกจากห้องนี้ บันทึกแมพ+จุดเข้าลง D1 ก่อน แล้วบอก client ให้ต่อใหม่
   *  (Worker อ่านแมพจาก D1 แล้วส่งไปห้องของแมพปลายทาง) */
  private async warp(p: Player, to: string, entry: string | null, opts: { keepPos?: boolean; ch?: number; pos?: { x: number; y: number } } = {}) {
    if (p.warping) return;   // เรียกซ้ำ: ครั้งแรกทำอยู่แล้ว
    if (this.rdPend.has(p.userId)) {   // วาปไปที่อื่นช่วงหน้า VS (กดวาปแผนที่/กลับเมือง ฯลฯ): ยกเลิกการเข้าสนาม = ไม่มาแข่ง (เดิมปฏิเสธวาปหลังหักค่าวาป/ฟื้นไปแล้ว)
      clearTimeout(this.rdPend.get(p.userId)!); this.rdPend.delete(p.userId);
      delete p.quests.rdBack; p.saved = null; this.send(p, { t: "rd_abort" });
    }
    p.warping = true;
    const dest = getMap(to);
    const pos = dest.entryCell(entry);
    if (this.tower) try { void this.chatHub().towerLeft(p.userId).catch(() => {}); } catch { /* ignore */ }   // ออกจากหอคอย: สิทธิ์เข้าห้องหมด
    if (this.dungeon) try { void this.chatHub().dungeonLeft(p.userId).catch(() => {}); } catch { /* ignore */ }   // ออกจากดันเจี้ยน: สิทธิ์เข้าห้องหมด
    this.players.delete(p.id);
    this.leftWs.add(p.ws);
    this.chatLeft(p);
    this.broadcast({ t: "despawn", id: p.id });
    for (const m of this.mobs.values()) if (m.aggro === p.id) this.dropAggro(m, Date.now());
    if (this.rk) this.rk.left(p.userId);   // ออกจากสนามดวลด้วยการวาป = นับเหมือนหลุด
    if (this.gs) { this.gs.left(p.userId); if (p.dead) { p.dead = false; p.hp = p.maxHp; } }   // ออกจากสนามศึก (จบแล้วส่งกลับ / วาปออก) · สลบอยู่ = ฟื้นก่อนไป
    if (this.players.size === 0 && !this.matchBusy) this.stopLoop();
    await this.botSave(p);   // สตามิน่าบอท: บันทึกก่อนไปห้องใหม่ (ห้องใหม่โหลดค่าล่าสุด)
    p.mapId = to; if (opts.pos) { p.x = opts.pos.x; p.y = opts.pos.y; } else if (!opts.keepPos) { p.x = pos.x; p.y = pos.y; }
    const saved = await this.saveFinal(p);   // วาป: เขียนเต็มเสมอ (ไม่พึ่ง snapshot) ลองใหม่ถ้าล้ม
    console.info("[warp] บันทึกแล้ว ส่ง warp", this.room, p.userId.slice(0, 8), "→", to, "save=", saved);
    if (!saved) this.send(p, { t: "notice", text: "บันทึกข้อมูลไม่สำเร็จ ระบบจะพากลับจุดเดิม ลองใหม่อีกครั้ง" });
    // ย้ายแมพ (เดินเข้าทางออก): คงช่องเดิมของผู้เล่น (ผู้ใช้สั่ง 2026-10-15 — เดิมรวมเข้าช่องต่ำสุดจนถูกพากลับช่อง 1) · ช่องนั้นเต็มก็ถอยไปช่องที่ยังไม่เต็มตามกติกาเดิม (pickChannel) · ออกจากดันเจี้ยน/หอคอยใช้กติกาเดิม
    // ส่ง ch เฉพาะตอนกดย้ายช่องเอง (ปุ่ม CH) · เดินผ่านประตู/ออกดันเจี้ยน = ไม่ส่ง → ต่อใหม่แล้ว server เลือกช่องปาร์ตี้/ช่องคนน้อยสุดให้ (ผู้ใช้สั่ง 2026-10-19)
    this.send(p, { t: "warp", map: to, name: dest.name, seq: p.seq, ...(opts.ch ? { ch: opts.ch } : {}) });
    try { this.closeWs(p.ws, CLOSE_WARP, "warp"); } catch { /* ignore */ }
  }

  /** RPC จาก Worker: บัญชีนี้ต่อเข้าห้องอื่น → ผู้เล่นในห้องนี้บันทึกแล้วถูกเตะออก (บัญชีเดียวอยู่ได้ห้องเดียวทั้งระบบ) รอบันทึกเสร็จก่อนตอบ */
  /** อัปเดตเซิร์ฟเวอร์ (VPS รีสตาร์ตทีละโปรเซส): บันทึกทุกคนให้เสร็จก่อน แล้วปิด socket ด้วย CLOSE_UPDATE → client ต่อใหม่ทันที (แมพหยุด 1–2 วิ) · ระหว่างนี้ไม่รับคนเข้าใหม่ · คืนจำนวนคน */
  draining = false;
  /** VPS (vps/shim/runtime.ts sweepIdle): ห้องว่างจริง (ไม่มีผู้เล่น ไม่มีบันทึกตอนออกค้าง ลูปหยุดแล้ว) = คืนหน่วยความจำได้ · Cloudflare ไม่เรียก */
  canFree(): boolean { return this.players.size === 0 && this.leaving.size === 0 && !this.loop; }
  async drainForUpdate(): Promise<number> {
    this.draining = true;
    const list = [...this.players.values()].filter((p) => !p.warping);
    await Promise.all(list.map(async (p) => {
      p.warping = true;
      this.players.delete(p.id);
      this.leftWs.add(p.ws);
      this.chatLeft(p);
      if (this.rk || this.gs) { if (p.dead) { p.dead = false; p.hp = p.maxHp; } } else this.deadLeave(p);
      try { await this.botSave(p); } catch { /* ข้าม */ }
      await this.saveFinal(p).catch(() => false);
      try { this.closeWs(p.ws, CLOSE_UPDATE, "update"); } catch { /* ignore */ }
    }));
    await Promise.all([...this.leaving.values()].map((x) => x.done.catch(() => false)));   // คนที่ออก/วาปไปก่อนหน้าแต่ save ตอนออกยังไม่จบ: รอให้จบก่อนปิดโปรเซส
    this.stopLoop();
    return list.length;
  }

  /** โอนตีบวกจากชิ้นที่ถอด → ชิ้นที่สวมแทน: เขียน D1 (2 แถวใน batch เดียว) สำเร็จแล้วค่อยเปลี่ยนในหน่วยความจำ · ล้ม = ไม่โอน (ของไม่เสียค่า) */
  private async transferEnhance(p: Player, from: ItemInst, to: ItemInst) {
    if ((ITEMS[from.item]?.bound && !ITEMS[from.item]?.packBound) || (ITEMS[to.item]?.bound && !ITEMS[to.item]?.packBound)) return;   // Siam Pack (packBound) ตีบวก/ย้ายได้   // ชุดมือใหม่ผูกไอดี (ตีบวกไม่ได้) ไม่โอนเข้า/ออก (กัน +5 ฟรีย้ายไปของที่ขายได้)
    const plan = planEnhanceTransfer({ enhance: from.enhance, q: enhanceQOf(from.item, from.roll?.q) }, { enhance: to.enhance, q: enhanceQOf(to.item, to.roll?.q) });
    if (!plan) return;
    const db = this.env.DB as unknown as D1Like;
    try { await this.env.DB.batch([enhanceStatement(db, p.userId, to.id, plan.to), enhanceStatement(db, p.userId, from.id, plan.from)] as unknown as D1PreparedStatement[]); }
    catch (e) { console.error("enhance transfer failed", e); return; }
    if (this.players.get(p.id) !== p) return;
    const was = from.enhance;
    to.enhance = plan.to; from.enhance = plan.from;
    this.gearChanged(p);
    this.send(p, { t: "notice", text: `โอนย้ายตีบวก +${was} → ${ITEMS[to.item]?.name ?? to.item} +${plan.to} (ชิ้นเดิมเหลือ +0)` });
  }

  /** ออกเกม/ถูกเตะตอนสลบ = เข้าใหม่ที่จุดเกิดของเมือง (เหมือนกด "กลับเมือง": เลือดเต็ม นับตาย PK ใหม่) · เดิมเกิดที่จุดเกิดของแมพนี้
   *  จึงหนีด่าน "ตาย PK ครบต้องกลับเมือง" / เกิดในดันเจี้ยนต่อได้ (2026-11-01) · สวิตช์คืนชีพปิด/อยู่เมืองแล้ว = จุดเกิดของแมพนี้เหมือนเดิม */
  private deadLeave(p: Player) {
    if (!p.dead) return;
    const town = DEATH_REVIVE_ENABLED && this.map.id !== DEATH_TOWN_MAP && MAPS[DEATH_TOWN_MAP] ? getMap(DEATH_TOWN_MAP) : null;
    if (town) p.mapId = town.id;
    const sp = (town ?? this.map).spawn;
    p.x = sp.x; p.y = sp.y;
    p.dead = false; p.hp = p.maxHp; p.sp = p.maxSp; p.pkDeaths = 0;
  }

  async evictUser(userId: string): Promise<void> {
    const p = [...this.players.values()].find((x) => x.userId === userId);
    if (!p || p.warping) { await this.leaving.get(userId)?.done; return; }   // กำลัง save ตอนออก/วาปอยู่: รอให้จบก่อน ไม่งั้นห้องใหม่อ่านข้อมูลเก่าจากฐาน (ของที่ได้หลัง autosave หาย)
    p.warping = true;
    this.players.delete(p.id);
    this.leftWs.add(p.ws);
    this.chatLeft(p);
    this.broadcast({ t: "despawn", id: p.id });
    for (const m of this.mobs.values()) if (m.aggro === p.id) this.dropAggro(m, Date.now());
    if (this.players.size === 0 && !this.matchBusy) this.stopLoop();   // ห้องดวล: เดินต่อเพื่อนับเวลาหลุด 30 วิ (เหมือน drop)
    if (this.rdPend.has(p.userId)) { clearTimeout(this.rdPend.get(p.userId)!); this.rdPend.delete(p.userId); }   // รีเฟรชช่วงหน้า VS = ไม่เข้าสนาม
    if (this.rk || this.gs) { this.rk?.left(p.userId); this.gs?.left(p.userId); if (p.dead) { p.dead = false; p.hp = p.maxHp; } }   // ห้องดวล/ศึก: รีเฟรชตอนสลบไม่ส่งเมือง ไม่ลบจุดเดิม
    else this.deadLeave(p);
    await this.botSave(p);
    await this.saveFinal(p);
    this.send(p, { t: "kicked" });
    try { this.closeWs(p.ws, CLOSE_KICKED, "logged in elsewhere"); } catch { /* ignore */ }
  }

  /** ตัดคนที่ทิ้งเครื่องไม่ขยับนานเกิน (ไม่นับคนเปิด auto · ห้องดันเจี้ยน/หอคอยไม่ตัด) · เตือนก่อน 1 นาที · ผู้เล่นต่อเข้าใหม่ได้ทันที */
  private idleSweep(now: number) {
    if (!IDLE_KICK_ENABLED) return;
    if (this.dungeon || this.tower || this.rk || this.gs || isWbMap(this.map.id)) return;   // ลานบอสโลก: รอบอสเกิด 10 นาทีไม่ถูกตัด
    for (const p of [...this.players.values()]) {
      if (p.warping || p.auto) continue;
      const idle = now - (p.activeAt ??= now);
      if (idle >= IDLE_KICK_MS) void this.idleKick(p);
      else if (idle >= IDLE_WARN_MS && !p.idleWarned) { p.idleWarned = true; this.send(p, { t: "notice", text: "ไม่ได้ขยับนานแล้ว อีก 1 นาทีจะถูกตัดการเชื่อมต่อ (ขยับหรือกดอะไรก็ได้เพื่ออยู่ต่อ)" }); }
    }
  }
  private async idleKick(p: Player) {
    if (p.warping) return;
    p.warping = true;
    this.players.delete(p.id);
    this.leftWs.add(p.ws);
    this.chatLeft(p);
    this.broadcast({ t: "despawn", id: p.id });
    for (const m of this.mobs.values()) if (m.aggro === p.id) this.dropAggro(m, Date.now());
    if (this.players.size === 0) this.stopLoop();
    this.deadLeave(p);
    await this.saveFinal(p);
    this.send(p, { t: "kicked", reason: "idle" });
    try { this.closeWs(p.ws, CLOSE_IDLE, "idle"); } catch { /* ignore */ }
  }

  /** หลุดการเชื่อมต่อ = ออกจากแมพทันที auto จึงหยุดไปด้วย แล้วบันทึกลง D1 */
  private async drop(ws: WebSocket) {
    const p = this.playerOf(ws);
    if (!p) return; // ถูกเตะไปแล้ว หรือไม่เคยเข้าแมพ
    this.players.delete(p.id);
    if (p.asBatch || p.asLog) { if (p.asBatch) p.asLog = autoSellMerge(p.asLog, p.asBatch); p.asBatch = undefined; this.autoSellLog(p, "leave"); }   // ขายอัตโนมัติ: ยอดค้างเขียน log ก่อนออก (ไม่หาย)
    this.chatLeft(p);
    this.broadcast({ t: "despawn", id: p.id });
    if (this.players.size === 0 && !this.matchBusy) this.stopLoop();   // ห้องดวล/ศึก: เดินต่อเพื่อนับเวลาหลุด/เวลาแมตช์
    if (this.rk || this.gs) { this.rk?.left(p.userId); this.gs?.left(p.userId); if (p.dead) { p.dead = false; p.hp = p.maxHp; } }   // ห้องดวล/ศึก: หลุดตอนสลบไม่ส่งกลับเมือง (กลับเข้าห้องได้)
    else this.deadLeave(p); // ออกเกมตอนสลบ = เข้าใหม่ที่จุดเกิด
    const offBot = this.botGoOffline(p, Date.now()).catch(() => {});   // เปิด auto อยู่ + สตามิน่าเหลือ = บอทออฟไลน์ต่อ (คิดผลตอนเข้าเกมครั้งถัดไป)
    if (this.rdPend.has(p.userId)) { clearTimeout(this.rdPend.get(p.userId)!); this.rdPend.delete(p.userId); }   // หลุดระหว่างหน้า VS: ไม่วาป (ห้องดวลนับเป็นไม่เข้าสนาม)
    const run = this.saveFinal(p), both = Promise.all([run, offBot]).then(([ok]) => ok);   // เข้าใหม่ต้องรอทั้ง save และบันทึกบอทออฟไลน์ (เดิมรอแค่ save → บอทเขียนทีหลังทับสถานะ)
    const lv = this.leaving.get(p.userId);
    if (lv?.done === run) { lv.done = both; void both.finally(() => { if (this.leaving.get(p.userId)?.done === both) this.leaving.delete(p.userId); }); }
    await both;   // หลุด: เขียนเต็มเสมอ (ครั้งเดียวต่อรอบเล่น) ไม่พึ่ง snapshot · ลองใหม่ถ้าล้ม
  }

  // ---------- บันทึก ----------

  /**
   * บันทึกลง D1 · เรียงต่อกันทีละงาน (saveTail) — save ของผู้เล่นคนเดียวไม่ซ้อนกัน จึงไม่ทำให้ snapshot ไม่ตรงกับที่เขียนจริง
   * (ใช้คิวระดับห้องเพราะทุกคนอยู่ใน batch เดียว = เรียก D1 ครั้งเดียวต่อรอบ ลดจำนวน query ต่อ invocation)
   * opts.full = เขียนเต็มทุกอย่าง ไม่ใช้ snapshot (หลุด/วาป)
   */
  private saveTail: Promise<unknown> = Promise.resolve();
  /** คืน true = เขียนสำเร็จทั้งหมด · false = ล้ม (ไม่ throw) */
  private save(list: Player[], opts: { full?: boolean } = {}): Promise<boolean> {
    if (!list.length) return Promise.resolve(true);
    const run = this.saveTail.then(() => this.doSave(list, opts));   // doSave ไม่ throw (จับเองทั้งหมด) คิวจึงไม่ค้าง
    this.saveTail = run;
    return run;
  }

  /** ผู้เล่นที่ออกจากห้องแล้วแต่ save ตอนออกยังไม่จบ (userId → ตัวนั้น + สัญญาว่า save จบ) ให้ fetch รอก่อนรับตัวใหม่ของบัญชีเดียวกัน */
  private leaving = new Map<string, { p: Player; done: Promise<boolean> }>();
  /**
   * save ตอนออก (หลุด/วาป): รอบแรก = เฉพาะส่วนที่เปลี่ยน (เต็มเมื่อไม่มั่นใจ snapshot) · ล้ม = ลองใหม่แบบเต็มสูงสุด SAVE_FINAL_TRIES ครั้ง (เว้น 150/300 ms)
   * เดิมล้มครั้งเดียว = ทิ้งเงียบ ๆ ทั้งที่ผู้เล่นออกไปแล้ว ไม่มีรอบ autosave มาเก็บ → ของที่ได้หลัง autosave ล่าสุดหายหมด
   */
  private saveFinal(p: Player): Promise<boolean> {
    const run = (async () => {
      if (this.env.CHAT_HUB) {   // สถานะต่อสู้ตอนออก: เขียนก่อน save จบ (Worker อ่านหลังรอห้องนี้ → เข้าใหม่/วาปได้ค่าเดิม ไม่เต็มฟรี)
        const st: CombatStash = { hp: p.dead ? p.maxHp : p.hp, sp: p.dead ? p.maxSp : p.sp, cd: { ...p.skillReady, ...yanCdKeys(p.yanCd) }, potAt: p.nextPotionAt, dashAt: p.dashReadyAt, pk: p.pkDeaths ?? 0, at: Date.now(), pkAt: p.pkAt ?? 0 };
        // รอ hub ไม่เกิน 1.5 วิ (ตรวจบั๊ก 2026-11-15: ปิดเซิร์ฟทั้งชุดแล้ว hub ออกก่อน → RPC ค้าง 15 วิ เท่าตัวจับเวลาบังคับออก = save ไม่ทัน ของหาย)
        await Promise.race([this.chatHub().combatPut(p.userId, st).catch(() => {}), new Promise<void>((r) => setTimeout(r, 1500))]);
      }
      for (let i = 1; i <= SAVE_FINAL_TRIES; i++) {
        // รอบแรกเขียนเฉพาะส่วนที่เปลี่ยนจาก snapshot (ลด D1 rows written: เดิมเขียนอุปกรณ์ทุกชิ้นซ้ำทุกครั้งที่หลุด/วาป/ต่อใหม่) · doSave เขียนเต็มเองเมื่อไม่มี snapshot / gear_v 0 / ถึงรอบซ่อม / ถูกตั้ง saved = null
        // ลองใหม่หลังล้ม = เขียนเต็มเสมอ (ล้มแล้ว p.saved ถูกตั้ง null อยู่แล้ว · ใส่ full ซ้ำเพื่อให้ชัด)
        if ((await this.save([p], i === 1 ? {} : { full: true })) !== false) return true;   // false เท่านั้นที่ถือว่าล้ม
        console.error("[save-final] ล้ม", JSON.stringify({ user: p.userId, try: i, of: SAVE_FINAL_TRIES, money: p.money }));
        if (i < SAVE_FINAL_TRIES) await new Promise<void>((r) => setTimeout(r, 150 * i));
      }
      console.error("[save-final] ยอมแพ้ ข้อมูลหลัง autosave ล่าสุดของผู้เล่นนี้จะหาย", JSON.stringify({ user: p.userId, money: p.money, inv: [...p.inv] }));
      return false;
    })();
    this.leaving.set(p.userId, { p, done: run });
    void run.finally(() => {
      if (this.leaving.get(p.userId)?.done === run) this.leaving.delete(p.userId);
      if (this.env.CHAT_HUB) void this.chatHub().roomReleased(p.userId, this.room).catch(() => {});   // บันทึกตอนออกจบ = ห้องนี้ไม่ถือตัวแล้ว (Worker เลิกรอ)
    });
    return run;
  }

  private async doSave(list0: Player[], opts: { full?: boolean }): Promise<boolean> {
    const now = Date.now();
    if (GUILD_V2_ENABLED && this.env.CHAT_HUB) for (const x of list0) {   // ภารกิจกิลด์: รายงานฆ่ามอน/ดันเจี้ยนที่สะสม + ต่ออายุบัฟกิลด์ (ทุกรอบ save ~60 วิ)
      const add = { kills: x.gKills ?? 0, dungeons: x.gDung ?? 0 };
      if (add.kills || add.dungeons) { x.gKills = 0; x.gDung = 0; void this.chatHub().guildProgress(x.userId, add).catch(() => {}); }
      void this.guildBuffRefresh(x);
    }
    if (PET_SYSTEM_ENABLED) await Promise.all(list0.map((x) => (x.pets ? petFlush(this.petDeps(), x.pets).catch(() => false) : true)));   // ความอิ่ม/ตัวนับสัตว์เลี้ยง (เขียนเฉพาะตัวที่เปลี่ยน)
    // กันบันทึกทับตัวละครอื่นของบัญชีเดียวกัน: สลับตัวละครแล้วแต่ห้องนี้ยังมี "ตัวเก่า" ค้างในหน่วยความจำ (ChatHub จำห้องไม่ได้หลังรีสตาร์ต = ไม่ได้สั่ง evictUser)
    // ถ้า D1 ตอนนี้เป็นตัวละครชื่ออื่น = ข้ามการบันทึกคนนั้น แล้วเตะออก (ของตัวใหม่ไม่ถูกทับ) · เช็คทีละคน 1 query ไม่ล้ม = บันทึกตามปกติ
    const list: Player[] = [];
    for (const p of list0) {
      let stale = false;
      if (!p.dbName) { list.push(p); continue; }
      try {
        const row = await (this.env.DB as unknown as D1Like).prepare("SELECT name FROM characters WHERE user_id = ?").bind(p.userId).first<{ name: string }>();
        stale = !!row && String(row.name).toLowerCase() !== p.dbName.toLowerCase();
      } catch { /* เช็คไม่ได้ = ไปต่อตามเดิม */ }
      if (!stale) { list.push(p); continue; }
      console.error("[save-guard] ตัวละครใน D1 ไม่ใช่ตัวที่เล่นอยู่ ข้ามบันทึก", JSON.stringify({ user: p.userId, mem: p.name }));
      p.saved = null;
      if (!p.warping) {
        p.warping = true; this.players.delete(p.id); this.leftWs.add(p.ws); this.chatLeft(p);
        this.broadcast({ t: "despawn", id: p.id });
        this.send(p, { t: "kicked" });
        try { this.closeWs(p.ws, CLOSE_KICKED, "character switched"); } catch { /* ignore */ }
      }
    }
    if (!list.length) return true;
    try {
      // ทุกอย่างของทุกคนใน batch เดียว (ทั้งหมดหรือไม่ทำเลย) · เขียนเฉพาะส่วนที่เปลี่ยนจาก snapshot (saveDiff) ยกเว้น: ขอเขียนเต็ม / ไม่มี snapshot / gear_v = 0 / ถึงรอบซ่อมตัวเอง
      const db = this.env.DB as unknown as D1Like;
      const plans = list.map((p) => {
        const full = opts.full || !!this.env.DEBUG_SAVE_FULL || !p.saved || p.gearV === 0 || now >= (p.nextHealAt ?? 0);   // DEBUG_SAVE_FULL = dev-only: เขียนเต็มทุกรอบ (ไว้วัดเทียบ "ก่อนแก้")
        return { p, plan: planSave(db, p, p.saved ?? null, full ? "full" : "diff", now) };
      });
      const stmts = plans.flatMap((x) => x.plan.stmts);
      const results = stmts.length ? await this.env.DB.batch(stmts as unknown as D1PreparedStatement[]) : [];
      // สำเร็จ: snapshot = สถานะที่จับไว้ตอนวางแผน (ไม่ใช่สถานะสดตอนจบ) · ที่เปลี่ยนระหว่างรอ batch จะถูกเขียนรอบหน้า
      for (const { p, plan } of plans) {
        p.saved = plan.next; p.gearV = 1;
        for (const id of plan.removed) p.gearRemoved.delete(id);
        if (plan.mode === "full") p.nextHealAt = now + HEAL_EVERY_MS;
      }
      // ชื่อเจ้าของแรก (แยกคำสั่ง: ไม่มีตาราง = ทิ้งเงียบ ๆ) · เขียนเฉพาะชิ้นที่ยังถืออยู่ (ตรวจบั๊ก 2026-11-15: ชิ้นที่ขายร้าน/ขายอัตโนมัติ/หลอมไปก่อนรอบบันทึก = แถวกำพร้า 98% ของตาราง)
      //   ชิ้นที่ออกจากกระเป๋าไปตลาด/คลัง/จดหมาย/แลก พกชื่อไปในข้อมูลชิ้น (inst JSON / i.origin) อยู่แล้ว ไม่ต้องมีแถวนี้
      for (const p of list) if (p.originNew?.size) { const held = new Set(p.items.map((i) => i.id)); const rows = [...p.originNew].filter(([id]) => held.has(id)); p.originNew.clear(); if (rows.length) await saveOrigins(this.env.DB as unknown as PDb, rows, now); }
      for (const p of list) if (p.mall && Math.floor(p.mall.boostMs / 1000) !== p.mall.savedBoostS) await this.saveMallBoost(p);   // เวลาบัตร EXP ที่เหลือ (แยกคำสั่ง: ไม่มีตาราง = ข้าม ไม่ทำให้ save หลักล้ม)
      if (this.env.DEBUG_SAVE_STATS) this.logSaveStats(plans.map((x) => x.plan), stmts.length, results as { meta?: { rows_written?: number; rows_read?: number } }[]);
      return true;
    } catch (e) {
      console.error("save failed", JSON.stringify({ users: list.map((p) => p.userId), full: !!opts.full }), e);
      for (const p of list) p.saved = null;   // ไม่แน่ใจว่า DB อยู่สถานะไหน → รอบหน้าเขียนเต็มแบบซ่อมตัวเอง (ไม่เสียข้อมูล แค่ช้ารอบหนึ่ง เหมือนเดิม)
      return false;
    }
  }

  /** dev-only (ตั้ง DEBUG_SAVE_STATS ใน .dev.vars เท่านั้น · ห้ามตั้งใน wrangler.toml / production): พิมพ์จำนวนแถวที่ D1 รายงานต่อ batch */
  private logSaveStats(plans: { mode: string }[], statements: number, results: { meta?: { rows_written?: number; rows_read?: number } }[]) {
    const has = results.some((r) => typeof r?.meta?.rows_written === "number");
    console.log("[save-stats]", JSON.stringify({
      players: plans.length, full: plans.filter((x) => x.mode === "full").length, diff: plans.filter((x) => x.mode === "diff").length, statements,
      rows_written: has ? results.reduce((a, r) => a + (r?.meta?.rows_written ?? 0), 0) : "unavailable", rows_read: has ? results.reduce((a, r) => a + (r?.meta?.rows_read ?? 0), 0) : "unavailable",
    }));
  }

  /** แจกแต้มค่าพลังเป็นชุด (จองแล้วยืนยัน): ตรวจทั้งชุดก่อน ทำทั้งหมดหรือไม่ทำเลย · id ซ้ำ = ตอบผลเดิม ไม่หักซ้ำ · จำกัดอัตรา */
  private statBatch(p: Player, msg: { id?: unknown; add?: unknown }, now: number) {
    const id = typeof msg.id === "string" && msg.id.length >= 1 && msg.id.length <= 64 ? msg.id : null;
    if (id === null) { this.send(p, { t: "stat_error", id: "", code: "BAD_REQUEST" }); return; }
    const done = (p.sbDone ??= new Map());
    const reply = (code: StatErrorCode | null) => {
      if (code) this.send(p, { t: "stat_error", id, code });
      else { this.send(p, { t: "stat_ok", id }); this.send(p, { t: "stats", self: this.stats(p) }); }
    };
    if (done.has(id)) { reply(done.get(id)!); return; }   // เคยประมวลผลแล้ว: ผลเดิม ไม่หักซ้ำ (ไม่นับอัตรา)
    const times = (p.sbTimes ??= []).filter((t) => now - t < STAT_BATCH_RATE.ms);
    p.sbTimes = times;
    if (times.length >= STAT_BATCH_RATE.max) { this.send(p, { t: "stat_error", id, code: "RATE_LIMITED" }); return; }   // ไม่จำผล: ลองใหม่ด้วย id เดิมได้ภายหลัง
    times.push(now);
    const plan = planStatBatch(p.st, p.points, msg.add);
    let code: StatErrorCode | null = null;
    if (plan.ok) {
      p.points -= plan.cost;
      p.st = plan.next;
      this.recalc(p);
    } else code = plan.code;
    done.set(id, code);
    if (done.size > STAT_BATCH_MEMORY) done.delete(done.keys().next().value as string);
    reply(code);
  }

  /**
   * สลับพรีเซ็ต (ชุด 1/2 · ฟรี): บันทึกอุปกรณ์+ค่าพลังจริงลงชุดเดิม → ใส่ค่าพลังของชุดใหม่ (แต้มว่างคิดจากแต้มรวมของตัวละคร) → ใส่อุปกรณ์ทีละช่องผ่านการตรวจเดียวกับ equip
   * ชิ้นที่ไม่อยู่กับตัวแล้ว (ขาย/เทรด/ฝากคลัง/ลงตลาด) หรือใส่ไม่ได้ (เลเวล/อาชีพ/จุติ/พระซ้ำ) = ข้าม ช่องนั้นคงของเดิม · ไม่เติมเลือด (HP/SP ไม่เกินค่าก่อนสลับ)
   */
  private presetSwitch(p: Player, rawTo: unknown, now: number) {
    const note = (text: string) => this.send(p, { t: "notice", text });
    if (!PRESET_ENABLED) { note(PRESET_TEXT.disabled); return; }
    const to = typeof rawTo === "number" && Number.isInteger(rawTo) && rawTo >= 0 && rawTo < PRESET_COUNT ? rawTo : -1;
    if (to < 0 || p.dead) return;
    if (now - (p.presetAt ?? -Infinity) < PRESET_SWITCH_COOLDOWN_MS) { note(PRESET_TEXT.cooldown); return; }
    if (p.warping || p.shopBusy || p.enhBusy || p.clsBusy || p.reviveBusy || this.forgeBusy.has(p.userId) || this.cardBusy.has(p.id) || this.gcSrv.isBusy(p) || this.cbookSrv.isBusy(p)) { note(PRESET_TEXT.busy); return; }
    { const left = (p.pkAt ?? -Infinity) + PK_WARP_LOCK_MS - now; if (left > 0) { note(PRESET_TEXT.pk(Math.ceil(left / 1000))); return; } }
    if ((this.rk && (this.rk.ph === "count" || this.rk.ph === "fight")) || this.gs?.fighting || this.duelEng?.opponentOf(p.id)) { note(PRESET_TEXT.duel); return; }
    if (this.tradeEng?.inTrade(p.id)) { note(PRESET_TEXT.trade); return; }
    const g: PresetState = (p.quests.gp ??= { cur: 0, s: Array.from({ length: PRESET_COUNT }, () => null) });
    if (to === g.cur) { note(PRESET_TEXT.same); return; }
    p.presetAt = now;
    const hp0 = p.hp, sp0 = p.sp;
    g.s[g.cur] = snapOf(p.st, p.items);   // ชุดเดิม = ของจริงตอนนี้
    const target = g.s[to];
    g.cur = to; p.saved = null;
    if (!target) {   // ใช้ครั้งแรก: เริ่มจากสำเนาของจริง (ไม่มีอะไรเปลี่ยน)
      g.s[to] = snapOf(p.st, p.items);
      this.send(p, { t: "stats", self: this.stats(p) });
      note(`สลับเป็น${presetName(to)} แล้ว (ครั้งแรก: คัดลอกอุปกรณ์และสเตตัสปัจจุบัน)`);
      return;
    }
    // ค่าพลัง: แต้มรวม = แต้มว่าง + แต้มที่ใช้ของจริง (เลเวล/จุติเท่ากันทุกชุด) · ชุดใช้แต้มเกิน = รีเซ็ตชุดนั้นคืนแต้ม
    const total = p.points + presetSpent(p.st), sv = presetStatsFor(target.st, total);
    p.st = sv.st; p.points = sv.points;
    if (sv.reset) target.st = { ...sv.st };
    // อุปกรณ์: วางผังสุดท้ายก่อน (ชิ้นที่ชุดต้องการ + ของเดิมที่คงไว้) แล้วตัดชิ้นที่ผิดกติกา (พระชนิดเดียวกัน 2 ช่อง) ออกจากผัง → ถอด/สวมตามผัง
    // ช่องว่างในชุด = ถอด · ชิ้นหาย/ใส่ไม่ได้ = คงของเดิมในช่องนั้น · สวมล้มตอนท้าย = ใส่ของเดิมของช่องนั้นกลับ (ไม่มีช่องว่างโดยไม่ตั้งใจ)
    const rb = rebirthOf(p.quests), byId = new Map(p.items.map((i) => [i.id, i] as [string, ItemInst]));
    const want = new Map<SlotKey, ItemInst>(), curAt = new Map<SlotKey, ItemInst>();
    for (const i of p.items) if (i.slot) curAt.set(i.slot, i);
    let skipped = 0;
    for (const sl of SLOTS) {
      const id = target.eq[sl.key];
      if (!id) continue;
      const inst = byId.get(id);
      if (!inst || !slotsFor(inst.item).includes(sl.key) || equipDeniedFor(inst.item, p.level, p.cls, rb)) { skipped++; continue; }
      want.set(sl.key, inst);
    }
    const planOf = (): Map<SlotKey, ItemInst | null> => {
      const wanted = new Set(want.values()), f = new Map<SlotKey, ItemInst | null>();
      for (const sl of SLOTS) {
        const w = want.get(sl.key), cur = curAt.get(sl.key);
        f.set(sl.key, w ?? (cur && target.eq[sl.key] && !wanted.has(cur) ? cur : null));   // ไม่มีชิ้นที่ต้องการ: ชุดบันทึกช่องนี้ไว้ = คงของเดิม · ชุดว่าง = ถอด
      }
      return f;
    };
    let plan = planOf();
    for (let guard = 0; guard <= SLOTS.length; guard++) {
      const eqMap: Partial<Record<string, string>> = {};
      for (const [k, v] of plan) if (v) eqMap[k] = v.item;
      const bad = [...want].find(([k, inst]) => puroiDupBlocked(inst.item, k, eqMap));
      if (!bad) break;
      want.delete(bad[0]); skipped++; plan = planOf();
    }
    const removed = new Map<SlotKey, ItemInst>();
    for (const [k, cur] of curAt) if (plan.get(k) !== cur) { cur.slot = null; removed.set(k, cur); }
    for (const sl of SLOTS) {
      const inst = plan.get(sl.key);
      if (!inst || inst.slot === sl.key) continue;
      const okEq = inst.slot === null && !p.items.some((i) => i.slot === sl.key) && !puroiDupBlocked(inst.item, sl.key, equipOf(p.items)) && equipInst(p.items, inst.item, inst.id, sl.key) !== null;
      if (okEq) { if (isTplus(inst.item) && !tplusBound(inst.roll)) void this.tplusBind(p, inst); continue; }   // ของ T+ สวมครั้งแรก = ผูกตัวละคร (เหมือน equip)
      skipped++;
      const old = removed.get(sl.key);   // สวมไม่สำเร็จ: ของเดิมของช่องนี้กลับเข้าช่อง (เคยสวมอยู่ช่องนี้ถูกกติกาแล้ว)
      if (old && old.slot === null && !p.items.some((i) => i.slot === sl.key) && !puroiDupBlocked(old.item, sl.key, equipOf(p.items))) old.slot = sl.key;
    }
    this.gearChanged(p);
    // ไม่เติมเลือด/SP จากการสลับ (กันสลับชุด HP สูง-ต่ำเพื่อฟื้นเลือด) · ไม่เกินค่าสูงสุดใหม่
    p.hp = Math.min(p.maxHp, hp0 > 0 ? Math.max(1, Math.min(p.hp, hp0)) : 0);
    p.sp = Math.min(p.maxSp, Math.max(0, Math.min(p.sp, sp0)));
    this.send(p, { t: "stats", self: this.stats(p) });
    note(`สลับเป็น${presetName(to)} แล้ว${sv.reset ? " · ค่าพลังของชุดนี้ใช้แต้มเกินที่มี รีเซ็ตเป็นค่าเริ่มต้นและคืนแต้มให้แล้ว" : ""}${skipped ? ` · ข้าม ${skipped} ชิ้นที่ไม่อยู่ในกระเป๋าหรือใส่ไม่ได้ (ช่องนั้นใช้ของเดิม)` : ""}`);
  }

  private playerOf(ws: WebSocket): Player | undefined {
    const id = (ws.deserializeAttachment() as { id?: string } | null)?.id;
    return id ? this.players.get(id) : undefined;
  }

  // ---------- game loop ----------

  private ensureLoop() {
    if (this.loop) return;
    this.nextSaveAt = Date.now() + SAVE_EVERY_MS;
    this.awakeSince = Date.now();
    this.loop = setInterval(() => this.tick(), TICK_MS);
    MapRoom.live.add(this);
  }

  private stopLoop() {
    MapRoom.live.delete(this);
    this.ambient?.clear();   // ห้องว่าง: ตัวละครประกอบฉากหายด้วย (ไม่กิน CPU · เข้าใหม่สร้างใหม่)
    this.flushOut();
    if (this.loop) { clearInterval(this.loop); this.loop = null; if (this.awakeSince) console.info("[room-awake]", this.room, "ตื่น", Math.round((Date.now() - this.awakeSince) / 1000), "วิ"); this.awakeSince = 0; }   // วินิจฉัยค่า duration (ดูด้วย wrangler tail)
    if (!this.dungeon && !isWbMap(this.map.id)) {   // ลานบอสโลก: เลือด/สถานะบอสคงไว้ (เกิด/ตายตามเวลาใน wbTick) · ห้องดันเจี้ยนปาร์ตี้: ห้ามรีเลือดบอส (ออก/หลุดชั่วคราวแล้วกลับมาสู้ต่อจากเดิม) · แมพปกติ: ห้องว่าง = บอสกลับร่าง 1 เลือดเต็ม
      for (const m of this.mobs.values()) if (MOBS[m.type]?.bossFight) { m.hp = m.maxHp = MOBS[m.type].maxHp; m.alive = true; }
      this.bossFights.clear();
    }
    if (STATUS_EFFECTS_ENABLED) this.statusWorldReset();   // ห้องว่าง: ไม่ปล่อยสถานะ/วงค้างไว้ (กลับมาแล้วพิษเก่าไม่ตกมาทีเดียว)
  }

  /** ข้อผิดพลาดใน tick: ส่วนอื่น/ผู้เล่นอื่น/รอบบันทึกยังทำต่อ · log ไม่ถี่กว่า 1 ครั้ง/10 วิต่อส่วน (นับจำนวนที่ข้ามไว้) */
  private tickErrAt = new Map<string, { at: number; n: number }>();
  private tickErr(part: string, e: unknown, who?: string) {
    const now = Date.now(), r = this.tickErrAt.get(part) ?? { at: -Infinity, n: 0 };
    r.n++;
    if (now - r.at >= 10_000) { console.error(`[tick-error] ${this.room} ${part}${who ? " " + who.slice(0, 8) : ""} (x${r.n})`, e instanceof Error ? e.stack ?? e.message : String(e)); r.at = now; r.n = 0; }
    this.tickErrAt.set(part, r);
  }

  private tick() {
    const now = Date.now();
    try {
      if (this.tradeEng && this.tradeEng.activeCount() > 0) this.tradeEng.sweep();
      if (this.duelEng && this.duelEng.activeCount() > 0) this.duelEng.sweep();
    } catch (e) { this.tickErr("sweep", e); }
    for (const p of this.players.values()) try { if ((p.wskinKind === "lion_gold" || p.wskinKind === "tw_thunder") && (p.inv.get(WEAPON_SKINS.find((w) => w.kind === p.wskinKind)?.item ?? "") ?? 0) < 1) { p.quests.wskinSel = "off"; p.saved = null; this.setWeaponSkin(p, undefined); } } catch (e) { this.tickErr("player", e, p.userId); }   // สกินที่เทรดได้ (สิงห์ทองคำ · อัสนีบาต): ไม่อยู่ในกระเป๋าแล้ว (เทรด/ขาย) = ถอด
    for (const p of this.players.values()) try {
      if (p.alInv) { p.alInv = false; this.send(p, { t: "inv", items: this.invOf(p) }); this.questInvChanged(p); }   // เก็บของอัตโนมัติ (VIP): กระเป๋าส่งครั้งเดียวต่อ tick
      if (p.asMoney) { p.asMoney = false; this.send(p, { t: "stats", self: this.stats(p) }); }   // ขายของอัตโนมัติ: เบี้ยใหม่ส่งครั้งเดียวต่อ tick (ไม่ใช่ทุกชิ้นที่ขาย)
      if (p.asBatch && autoSellDue(p.asBatch, now)) this.autoSellFlush(p);   // ขายของอัตโนมัติ: แจ้งยอดรวมทีละรอบ
    } catch (e) { this.tickErr("player", e, p.userId); }
    for (const p of this.players.values()) try { if (MONEY_DEBTS[p.userId] && p.money > 0) this.debtCollect(p, now); } catch (e) { this.tickErr("player", e, p.userId); }   // หนี้เบี้ย (ของปั๊ม · shared/moneyDebt.ts)
    for (const p of this.players.values()) try { if ((p.quests.dropMs ?? 0) > 0) { p.quests.dropMs = Math.max(0, p.quests.dropMs! - (now - (p.dropAt ?? now))); if (p.quests.dropMs <= 0) { delete p.quests.dropMs; this.send(p, { t: "drop_boost", ms: 0 }); } } p.dropAt = now; this.dashStep(p, now); if (now >= p.dashEndAt) this.advance(p, now); if (p.mall) { const vip = p.mall.cardUntil > now; if (vip !== !!p.vipOn) { p.vipOn = vip; this.broadcast({ t: "vip", id: p.id, on: vip }); this.chatPresence(p); } if (p.mall.boostMs > 0 && !(now < (p.quests.expPassUntil ?? 0))) p.mall.boostMs = Math.max(0, p.mall.boostMs - (now - p.mall.at)); p.mall.at = now; } } catch (e) { this.tickErr("player", e, p.userId); }   // บัตรเพิ่ม EXP: เวลาลดตอนออนไลน์
    if (this.burnZones.length) try { this.burnZoneTick(now); } catch (e) { this.tickErr("mob", e, "burnZone"); }
    if (this.strikes.length) try { this.strikeTick(now); } catch (e) { this.tickErr("mob", e, "strike"); }
    if (this.stabs.length) try { this.stabTick(now); } catch (e) { this.tickErr("mob", e, "stab"); }
    if (this.tornados.length) try { this.tornadoTick(now); } catch (e) { this.tickErr("mob", e, "tornado"); }
    if (this.statues.length) try { this.statueTick(now); } catch (e) { this.tickErr("mob", e, "statue"); }
    for (const m of this.mobs.values()) try {
      if (!m.alive) { if (now >= m.respawnAt) this.respawnMob(m, now); continue; }
      if (MOBS[m.type]?.dummy) { if (m.hp < m.maxHp * 0.9) { m.hp = m.maxHp; this.broadcast({ t: "mob_hp", id: m.id, hp: m.hp }); } continue; }   // หุ่นซ้อม: ยืนนิ่ง ไม่ตีกลับ เลือดเต็มเองเมื่อลดเกิน 10%
      if (MOBS[m.type]?.bossFight) { if (!this.dungeon || this.dungeon.started) { if (m.path.length) this.advance(m, now); this.bossTick(m, now); } continue; }   // ชาละวันเดินไล่แบบมอน (เส้นทางจาก bossWalkTo)
      if (MOBS[m.type]?.minion && now >= (this.minionUntil.get(m.id) ?? Infinity)) { this.minionDie(m); continue; }   // ผีพรายครบเวลา: หายไป
      if (MOBS[m.type]?.still) continue;   // พระคุ้มกาย: ลอยนิ่งรอบบอส ไม่เดิน ไม่ตี   // ห้องบอส: ยังไม่เริ่ม (รอพร้อม/นับถอยหลัง) = ยืนนิ่ง   // บอสดันเจี้ยน: ยืนนิ่ง ร่ายสกิลตามตารางเอง (ไม่ฟื้นเลือด/ไม่เดิน/ไม่ตีธรรมดา · ไม่โดนแช่แข็ง/มึน)
      if (MONSTER_REGEN_ENABLED) this.regenMob(m, now);   // ก่อนเช็กแช่แข็ง/มึน: ติดสถานะก็ยังฟื้นตามเวลา
      if (m.elem.frozenUntil > now) continue;   // แช่แข็ง: ขยับ/โจมตี/ร่ายไม่ได้
      if (STATUS_EFFECTS_ENABLED && m.fx && m.fx.length && isStunned(m.fx, now)) continue;   // มึน (B2): ขยับ/ตี/ร่ายไม่ได้
      this.advance(m, now);
      if (m.rage && m.aggro && (this.players.has(m.aggro) || this.summons.has(m.aggro)) && MOB_RAGE_STRIKE[m.type] && now >= (m.strikeAt ?? 0)) this.mobRageStrike(m, now);
      if (m.rage && m.aggro && (this.players.has(m.aggro) || this.summons.has(m.aggro)) && MOB_RAGE_WIND[m.type] && now >= (m.windAt ?? 0)) this.mobRageWind(m, now);   // พระพายพิโรธ: ลมพัดทั้งลาน   // รามสูรคลั่ง: ฟ้าผ่าสุ่มทุก 3 วิ (ระหว่างร่ายท่าอื่นก็ลง)
      if (m.cast) this.mobCastTick(m, now);   // บอสกำลังร่ายสกิล: ยืนนิ่ง รอจังหวะดาเมจ
      else if (m.aggro) this.updateAggro(m, now);
      else if (this.aggroScan(m, now)) { /* เห็นผู้เล่นในระยะ = เริ่มไล่ (รอบหน้า updateAggro) */ }
      else if (m.path.length === 0 && now >= m.nextWanderAt) this.wander(m, now);
    } catch (e) { this.tickErr("mob", e, m.type); }
    if (this.ambient?.size) try { if (this.players.size) this.ambient.tick(now); else this.ambient.clear(); } catch (e) { this.tickErr("ambient", e); }   // ตัวละครประกอบฉาก (เดินเล่นอย่างเดียว · ไม่มีผู้เล่นจริง = ล้าง)
    for (const p of this.players.values()) try { if (p.moveWant) this.movePending(p, now); if (p.riding && p.rideId === ROOSTER_ID) this.mountExpire(p, now); if (now >= p.dashEndAt) this.updatePlayer(p, now); if (PET_ENABLED && p.pet) this.updatePet(p, now); } catch (e) { this.tickErr("player", e, p.userId); }
    try {
      if (this.summons.size) this.summonTick(now);
      if (this.tower) this.towerTick(now);
      if (this.dungeon) this.dungeonTick(now);
      if (this.rk) { this.rk.tick(); if (!this.rk.busy && this.players.size === 0) this.stopLoop(); }
      if (this.gs) this.gsTick(now);
      this.tickElements(now);
      this.flushAuras(now);
      if (STATUS_EFFECTS_ENABLED) { this.tickStatuses(now); this.tickZones(now); this.tickWindups(now + WINDUP_LEAD_MS); this.tickHitSeries(now); }   // B2: หมดอายุ/พิษ/วงที่พื้น
    } catch (e) { this.tickErr("world", e); }
    for (const p of this.players.values()) try { this.regen(p, now); if (p.yans?.length) this.yanTick(p, now); } catch (e) { this.tickErr("player", e, p.userId); }
    for (const p of this.players.values()) try { this.autoPotion(p, now); } catch (e) { this.tickErr("player", e, p.userId); }
    if (BOT_STAMINA_ENABLED) for (const p of this.players.values()) try { this.botTick(p, now); } catch (e) { this.tickErr("player", e, p.userId); }
    for (const p of this.players.values()) try { this.partyTick(p, now); } catch (e) { this.tickErr("player", e, p.userId); }
    for (const p of this.players.values()) try { this.achs.poll(p, now); } catch (e) { this.tickErr("player", e, p.userId); }   // ความสำเร็จแบบ "ถึงค่า" (จำกัดความถี่ในตัว)
    if (DEATH_REVIVE_ENABLED) for (const p of this.players.values()) try { if (p.dead && !p.reviveBusy && !this.rk && !this.gs && now - (p.deadAt ?? now) >= DEATH_AUTO_TOWN_MS) this.returnToTown(p, now); } catch (e) { this.tickErr("player", e, p.userId); }   // ไม่เลือกภายในเวลา = กลับเมืองให้เอง
    try {
      for (const [id, at] of this.groundExpire) {
        if (now < at) continue;
        this.groundExpire.delete(id);
        this.ground.delete(id);
        this.broadcast({ t: "expire", id });
      }
    } catch (e) { this.tickErr("ground", e); }

    try {
      if (AOI_ENABLED && now >= this.nextAoiAt) { this.nextAoiAt = now + AOI_RESYNC_MS; this.aoiResync(); }
      if (now >= this.nextIdleAt) { this.nextIdleAt = now + 5000; this.idleSweep(now); }
      if (isWbMap(this.map.id)) this.wbTick(now);
      if (now >= this.nextEgressAt) {   // บันทึกยอดส่งออกทุก EGRESS_LOG_MS (ตัวอักษร JSON ≈ ไบต์ · ไทยนับเกินเล็กน้อย)
        // เดิมทุก 60 วิ ทุกห้อง = ~half ของ journal (ตรวจบั๊ก 2026-11-15 log ล้น 3.3 GB) → 10 นาทีต่อห้อง ยอดรวมเท่าเดิม (sec บอกช่วงเวลาจริง)
        if (this.nextEgressAt && this.egressMsgs) console.info("[egress]", this.room, JSON.stringify({ sec: Math.round((now - (this.nextEgressAt - EGRESS_LOG_MS)) / 1000), players: this.players.size, msgs: this.egressMsgs, bytes: this.egressBytes, top: [...this.egressTypes].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([t, b]) => `${t}:${b}`) }));
        this.egressBytes = 0; this.egressMsgs = 0; this.egressTypes.clear(); this.nextEgressAt = now + EGRESS_LOG_MS;
      }
    } catch (e) { this.tickErr("misc", e); }

    // autosave เผื่อ DO ถูกปิดกะทันหัน จะเสียข้อมูลไม่เกินรอบนี้
    // บันทึกทีละส่วน (ไม่บันทึกทุกคนพร้อมกันทุก 30 วิ): ผู้เล่นแต่ละคนมีรอบของตัวเอง (เริ่มสุ่มเหลื่อมกัน) ตรวจทุก 0.5 วิ บันทึกครั้งละไม่เกิน 4 คน
    // — เดิมทุกคนในห้องคำนวณแผนบันทึก (JSON/เทียบ snapshot) พร้อมกันใน tick เดียว ห้องคนเยอะจึงสะดุดเป็นจังหวะ (ปิงพุ่ง) · ทุกคนยังถูกบันทึกทุก 30 วิเท่าเดิม
    try {
      if (now >= this.nextSaveAt) {
        this.nextSaveAt = now + 500;
        const due: Player[] = [];
        for (const p of this.players.values()) {
          if (p.warping) continue;
          if (p.saveAt === undefined) p.saveAt = now + Math.floor(Math.random() * SAVE_EVERY_MS);
          if (now >= p.saveAt) { p.saveAt = now + SAVE_EVERY_MS; due.push(p); if (due.length >= 4) break; }
        }
        if (due.length) { void this.save(due); for (const x of due) this.chatPresence(x); }   // แจ้งตัวกลางซ้ำทุกรอบบันทึก: ChatHub รีสตาร์ต (presence หาย) แล้วกลับมารู้ว่าใครอยู่ห้องไหนภายใน 1 รอบ (กันบัญชีเดียวออนไลน์ซ้อน 2 ห้อง)
      }
    } catch (e) { this.tickErr("save", e); }
  }

  /** เลือดมอนฟื้น (กติกาใน shared/monsterRegen.ts): ถูกทำดาเมจ → จับเวลาใหม่ · กำลังไล่/ตีผู้เล่น (aggro) = ไม่ฟื้น · ฟื้นแล้วส่ง mob_hp ให้ทุกคน (ไม่เกินทุก REGEN_BROADCAST_MS · ถึงเต็มส่งทันที)
   *  เครดิต EXP/ดรอปตัดสินที่ killMob ตอนตายเท่านั้น (ไม่มีการสะสมดาเมจต่อคน) จึงไม่ถูกกระทบ */
  private regenMob(m: Mob, now: number) {
    const s = (m.regen ??= newRegenState(m.hp, now));
    const before = m.hp;
    m.hp = regenStep(s, m.hp, m.maxHp, now, !!MOBS[m.type].boss, !!m.aggro);
    if (!m.aggro && m.hp >= m.maxHp && (m.rage || m.summoned || m.minionIds?.length)) {   // เลิกสู้จนฟื้นเต็ม: เริ่มใหม่หมด (ไม่คลั่งค้างตอนเลือดเต็ม · เรียกพลได้อีกรอบ · พลยักษ์เก่าหายไป)
      const wasRage = m.rage;
      this.resetMobFight(m);
      if (wasRage) this.broadcast({ t: "mob_skill", id: m.id, skill: "rage_end", name: "", anim: "", x: m.x, y: m.y, radius: 0, windupMs: 0, animMs: 0, rage: false });   // client ถอดออร่าคลั่ง
    }
    if (m.hp > before && (m.hp >= m.maxHp || now - (m.regenSentAt ?? 0) >= REGEN_BROADCAST_MS)) {
      m.regenSentAt = now;
      this.broadcast({ t: "mob_hp", id: m.id, hp: m.hp });
    }
  }

  /** แดช: พ้นช่วงพุ่งแล้วย้ายตำแหน่งจริงไปปลายทาง (client เล่นท่าพุ่งเอง) */
  private dashStep(p: Player, now: number) {
    if (!p.dash || now < p.dash.moveAt) return;
    p.x = p.dash.to.x; p.y = p.dash.to.y; p.dash = null;
    p.nextStepAt = now;
  }

  /** เดินตาม path ตามเวลาจริง */
  private advance(e: Entity | Summon, now: number) {
    while (e.path.length && now >= e.nextStepAt) {
      const c = e.path.shift()!;
      // ผู้เล่นเดินเข้าทางออก: มีแมพปลายทาง = วาป, ยังไม่มี = แจ้งแล้วหยุดที่ช่องเดิม (ไม่เข้าช่องทางออก)
      const exit = e.kind === "player" ? this.map.exitAt(c.x, c.y) : undefined;
      if (e.kind === "player" && exit) {
        e.path = [];
        this.setPath(e, [], now);
        if (e.warping || now < (e.warpLockUntil ?? 0)) { console.info("[exit] ข้าม (กำลังวาป/เพิ่งเข้าแมพ)", this.room, e.userId.slice(0, 8), exit.to, !!e.warping, Math.max(0, (e.warpLockUntil ?? 0) - now)); return; }   // กำลังวาป/เพิ่งเข้าแมพ: ไม่วาปซ้ำ (ผู้เล่นหยุดหน้าทางออก)
        if (exit.to === TOWER_ID && TOWER_ENABLED && !e.dead) { this.send(e, towerAllowed(e.name, isGmUser(e.userId)) ? { t: "tower_open" } : { t: "notice", text: "หอคอย 100 ชั้น · เร็ว ๆ นี้" }); return; }   // ยังไม่เปิดทุกคน (TOWER_PUBLIC)   // บันได "ขึ้นหอคอย" ในล็อบบี้หอคอย: เปิดหน้าต่างหอคอย (เข้าคนเดียว/ปาร์ตี้ ตามระบบเดิม)
        if (MAPS[exit.to] && !e.dead) { console.info("[exit] วาป", this.room, e.userId.slice(0, 8), "→", exit.to, exit.entry); void this.warp(e, exit.to, exit.entry); return; }
        console.info("[exit] ยังไม่เปิด/ตาย", this.room, e.userId.slice(0, 8), exit.to, "มีแมพ=", !!MAPS[exit.to], "ตาย=", !!e.dead);
        this.send(e, { t: "notice", text: "เส้นทางนี้ยังไม่เปิด" });
        return;
      }
      const px0 = e.x, py0 = e.y;
      e.x = c.x; e.y = c.y;
      if (e.kind === "player" && (this.burnZones.length || e.sliding)) this.iceSlide(e, px0, py0, now);   // พื้นน้ำแข็งลื่น: ไถลต่อทางเดิม
      if (e.path.length) {
        const n = e.path[0];
        e.nextStepAt += this.stepAt(e, n);
      }
    }
  }

  /** ช่อง (x,y) อยู่บนพื้นน้ำแข็งลื่น (ปฐพีเยือกแข็ง) ที่ยังไม่หมดเวลาไหม */
  private iceAt(x: number, y: number, now = Date.now()): boolean {
    return this.burnZones.some((z) => z.ice && now < z.until && z.areas.some((a) => cheb(a.x, a.y, x, y) <= a.r));
  }
  /** ผู้เล่นก้าวจาก (px,py) มาอยู่บนน้ำแข็ง: ไถลตรงไปทางเดิม หยุด/เลี้ยวไม่ได้จนพ้นวง (หรือชนขอบเดินได้) · ออกนอกวง = เลิกไถล */
  private iceSlide(p: Player, px: number, py: number, now: number) {
    if (!this.iceAt(p.x, p.y, now)) { p.sliding = false; return; }
    const dx = Math.sign(p.x - px), dy = Math.sign(p.y - py);
    if (!dx && !dy) return;
    const path: Cell[] = [];
    let x = p.x, y = p.y;
    for (let i = 0; i < 14; i++) {
      const nx = x + dx, ny = y + dy;
      if (!this.map.isWalkable(nx, ny) || (dx && dy && (!this.map.isWalkable(x + dx, y) || !this.map.isWalkable(x, y + dy)))) break;
      x = nx; y = ny; path.push({ x, y });
      if (!this.iceAt(x, y, now)) break;   // ก้าวแรกที่พ้นน้ำแข็ง = หยุด
    }
    p.sliding = path.length > 0;
    if (!path.length || (p.path.length === path.length && p.path.every((c, i) => c.x === path[i].x && c.y === path[i].y))) return;
    p.path = path; p.moveWant = null;
    this.broadcast({ t: "move", id: p.id, from: { x: p.x, y: p.y }, path, moveMs: p.moveMs });
  }
  /** เวลาก้าวไปช่อง c · ห้องศึก: ทางลับ (GS_SLOW_CELLS) เดินช้าลง 30% (เวลาฝั่ง server · client เดินด้วย moveMs เดิมแล้วถูกดึงตามตำแหน่งจริง) */
  private stepAt(e: Entity | Summon, c: Cell): number {
    const ms = stepMs(c.x - e.x, c.y - e.y, e.moveMs);
    return this.gs && GS_SLOW_CELLS.has(`${c.x},${c.y}`) ? Math.round(ms / (1 - GS_SLOW_PCT / 100)) : ms;
  }
  /** ตั้งเส้นทางใหม่แล้วแจ้งทุกคน — client เดินตาม path เอง ไม่ต้องส่งตำแหน่งทุก tick */
  private setPath(e: Entity | Summon, path: Cell[], now: number) {
    if (e.kind === "player" && (e as Player).sliding) {
      if (path.length && e.path.length && this.iceAt(e.x, e.y, now)) { this.send(e as Player, { t: "move", id: e.id, from: { x: e.x, y: e.y }, path: e.path, moveMs: e.moveMs }); return; }   // กำลังไถลบนน้ำแข็ง: สั่งเดินไม่ได้ (ส่งทางไถลกลับ client)
      if (!path.length) (e as Player).sliding = false;   // หยุด (มึน/ถึงเป้า/เก็บของ ฯลฯ) = เลิกไถล ไม่ค้างล็อก
    }
    if (path.length && ((e as Player).castUntil ?? 0) > now) return;   // กำลังทำท่าสกิล: ไม่เริ่มเดิน (ทุกทางที่ทำให้เดิน: คลิก/จอย/auto/ไล่เป้า)
    if (path.length && this.rooted(e, now)) return;   // ตรึงขา: ทุกทางที่ทำให้เดิน (เก็บของ/คุย NPC ใช้ setPath ตรง)
    e.path = path;
    if (path.length) e.nextStepAt = now + this.stepAt(e, path[0]);
    this.broadcast({ t: "move", id: e.id, from: { x: e.x, y: e.y }, path, moveMs: e.moveMs });
  }

  /** ผู้เล่นติดตรึงขา (root) อยู่ไหม: เดิน/แดชไม่ได้ (ตี/ใช้สกิล/กินยาได้) */
  private rooted(e: Entity | Summon, now: number): boolean {
    return e.kind === "player" && STATUS_EFFECTS_ENABLED && !!e.fx?.length && hasStatus(e.fx, "root", now);
  }

  /** ช่องที่กำลังก้าวไปอยู่ (ก้าวที่เริ่มแล้วต้องเดินให้จบ) ไม่ได้เดิน = ช่องปัจจุบัน — ใช้เป็นจุดเริ่มหาเส้นทางใหม่ */
  private stepCell(e: Entity | Summon): Cell {
    return e.path[0] ?? { x: e.x, y: e.y };
  }

  /** เปลี่ยนเส้นทางระหว่างเดิน: path หาจาก stepCell → เดินก้าวที่ค้างอยู่ให้จบก่อน (เวลาเดิม) แล้วต่อเส้นทางใหม่
   *  ไม่อย่างนั้นภาพบน client ที่เดินไปครึ่งช่องแล้วจะถูกดึงย้อนกลับ (กระตุก) และ server ช้ากว่าภาพสะสมจนวาป */
  private repath(e: Entity | Summon, path: Cell[], now: number) {
    if (path.length && e.kind === "player" && (e as Player).sliding && e.path.length && this.iceAt(e.x, e.y, now)) { this.send(e as Player, { t: "move", id: e.id, from: { x: e.x, y: e.y }, path: e.path, moveMs: e.moveMs }); return; }   // กำลังไถลบนน้ำแข็ง: ส่งทางไถลกลับ client (จอยไม่เดินเพี้ยน)
    if (path.length && ((e as Player).castUntil ?? 0) > now) return;
    if (path.length && this.rooted(e, now)) return;   // ตรึงขา (มอนต้นไม้ทองคำ): ยืนตีอยู่ที่เดิม
    const c = e.path[0];
    if (!c) { this.setPath(e, path, now); return; }
    e.path = [c, ...path];
    this.broadcast({ t: "move", id: e.id, from: { x: e.x, y: e.y }, path: e.path, moveMs: e.moveMs });
  }

  // ---------- ผู้เล่น: ตีเป้าหมาย / auto ----------

  private updatePlayer(p: Player, now: number) {
    if (now >= (p.dailyCheckAt ?? 0)) { p.dailyCheckAt = now + 30_000; this.ensureDaily(p, now); }   // ข้ามเที่ยงคืน(05:00)/ขึ้นเลเวล 30 ระหว่างเล่น
    if (p.dead) return;
    if (STATUS_EFFECTS_ENABLED && isStunned(p.fx, now)) return;   // มึน: ไม่ตี ไม่เดินไล่ ไม่เก็บของ (B2)
    if (p.auto && p.autoSkill !== false && STATUS_EFFECTS_ENABLED && !p.dead && !isStunned(p.fx, now)) {   // auto: กดสกิลบัฟเป็นอันดับแรกเสมอเมื่อพร้อม (ไม่ต้องมีเป้า ก่อนเก็บของ/ตีมอน) (SP พอ + พ้นคูลดาวน์) · คูลดาวน์ยาวกว่าเวลาบัฟ จึงต่ออายุเองตามรอบ
      for (const d of LEARNABLE) {
        if (d.kind !== "buff") continue;
        const lv = this.learnedLevel(p, d);
        if (lv && p.sp >= (d.sp ?? 0) && now >= (p.skillReady[d.id] ?? 0) && this.castLearned(p, null, d, lv, now)) break;
      }
      // ฤๅษี: ตัวเอง "หรือเพื่อนในปาร์ตี้ที่อยู่ในรัศมีวงรักษา" เลือดต่ำกว่าเกณฑ์ → กดสกิลฮีลเอง (ใช้ได้ทั้งโหมดปกติและโหมดบัฟอย่างเดียว) ก่อนตีมอน
      for (const d of LEARNABLE) {
        if (ACTIVE_BEHAVIOR[d.id]?.shape !== "heal_party") continue;
        const lv = this.learnedLevel(p, d);
        if (!lv || p.sp < (d.sp ?? 0) || now < (p.skillReady[d.id] ?? 0)) continue;
        const hurt = this.partyNear(p, d.radius ?? 0).some((q) => !q.dead && q.hp < q.maxHp * AUTO_HEAL_BELOW);
        if (hurt && this.castLearned(p, null, d, lv, now)) break;
      }
    }
    if (p.auto && (p.autoPk !== false || !!this.rk) && !p.autoBuffOnly && !p.talk && !p.target?.startsWith("pk:") && (isPkChannel(this.channel) || this.arena || !!this.rk || !!this.gs) && now >= (p.pkScanAt ?? 0)) {   // สนามดวล: AUTO ตีคู่ดวลเสมอ (ไม่สนตั้งค่า "ยิงมอนอย่างเดียว" · ผู้เล่นแจ้ง 2026-12-03 กดออโต้แล้วยืนมองหน้ากัน)   // ช่อง PK: บอทหาผู้เล่นที่ตีได้ในวงก่อนมอน
      p.pkScanAt = now + 500;
      const fid = this.nearestFoe(p);
      if (fid) { p.pickup = null; p.skill = null; p.chaseKey = null; p.target = `pk:${fid}`; this.send(p, { t: "target", id: fid }); }
    }
    if (p.pickup) { this.updatePickup(p, now); return; }
    if (p.talk) { this.updateTalk(p, now); return; }
    if (p.target?.startsWith("pk:")) { this.pkTick(p, now); return; }   // ช่อง PK: ไล่/ตีผู้เล่น
    if (p.target?.startsWith("sm:")) { this.summonFoeTick(p, now); return; }   // ช่อง PK: ไล่/ตีผีของคนอื่น   // ช่อง PK: ไล่/ตีผู้เล่น
    if (p.auto && p.autoBuffOnly) { if (p.target) { p.target = null; p.skill = null; this.send(p, { t: "target", id: null }); } return; }   // โหมดบัฟอย่างเดียว: ใส่บัฟ/ฮีล (ด้านบน) แล้วยืนนิ่ง ไม่ตี ไม่เก็บของ
    // auto: ไม่มีเป้าหมายที่ยังมีชีวิต → เก็บของของเราที่ตกอยู่ในรัศมีก่อน แล้วหามอนที่ใกล้ที่สุดในรัศมี
    const pkOnlyNow = !!p.auto && !!p.autoPkOnly && p.autoPk !== false && ((isPkChannel(this.channel) && !PK_SAFE_MAPS.includes(this.map.id)) || this.arena || !!this.rk || !!this.gs);
    if (pkOnlyNow && this.aliveMob(p.target)) { p.target = null; p.skill = null; p.chaseKey = null; this.send(p, { t: "target", id: null }); }   // ยิงคนอย่างเดียว: เลิกตีมอนที่ค้างอยู่
    if (p.auto && p.target) {   // เลือกชนิดมอนไว้ แล้วเป้าปัจจุบันไม่ตรง/อยู่นอกวง (เลือกทีหลัง หรือถูกมอนอื่นล่อ) = ทิ้งเป้านั้น ให้หาตัวที่เลือกใหม่
      const cur = this.aliveMob(p.target), a = this.autoArea(p);
      if (cur && ((!p.autoAtkAll && p.autoMobs?.size && !p.autoMobs.has(cur.type)) || Math.hypot(cur.x - a.cx, cur.y - a.cy) > a.r + 2)) { p.target = null; p.skill = null; p.chaseKey = null; this.send(p, { t: "target", id: null }); }
    }
    if (p.auto && !this.aliveMob(p.target)) {
      const pkOnly = pkOnlyNow;   // ยิงคนอย่างเดียว: ไม่เลือกมอนเป็นเป้า
      const mobIn = pkOnly ? null : this.nearestMob(p, true);
      const loot = p.autoExpFirst && mobIn ? null : this.nearestLoot(p, mobIn ? AUTO_LOOT_DETOUR : Infinity);   // โหมดเอา EXP ก่อน: ยังมีมอนในวง = ข้ามการเก็บของไปตีก่อน · โหมดปกติ: ยังมีมอนในวง = เก็บเฉพาะของที่อยู่ใกล้ตัว (ไม่เดินไกลไปเก็บจนไม่ได้ใช้สกิล) ที่เหลือเก็บตอนมอนในวงหมด
      if (loot) {
        if (p.target) { p.target = null; this.send(p, { t: "target", id: null }); }
        p.pickup = loot; p.pickAt = 0; p.chaseKey = null; p.skill = null;   // auto ยังเปิดอยู่ (ต่างจากกดเก็บเอง)
        return;
      }
      const t = pkOnly ? null : this.nearestMob(p, true);
      if (t !== p.target) {
        p.target = t;
        p.chaseKey = null;
        this.send(p, { t: "target", id: t });
      }
      if (!t && p.autoCenter && this.autoR(p) < BOT_RADIUS_UNLIMITED && now >= (p.nextLeashAt ?? 0)) {   // ไม่มีมอนในวง: เดินกลับเข้ากลางวง (ไม่ให้ยืนค้างนอกวงหลังไล่ตี)
        p.nextLeashAt = now + 1500;
        const s0 = this.stepCell(p);
        if (Math.hypot(s0.x - p.autoCenter.x, s0.y - p.autoCenter.y) > 2) {
          const path = pathTo(this.map, s0.x, s0.y, p.autoCenter.x, p.autoCenter.y);
          if (path && path.length) this.repath(p, path, now);
        }
      }
    }
    if (!p.target) { p.skill = null; return; }
    if (p.auto && p.autoSkill !== false && !p.skill && now >= p.nextAttackAt) { const sk = this.pickAutoSkill(p, now); if (sk) p.skill = sk; }   // auto + เปิดใช้สกิลอัตโนมัติ: เลือกสกิลที่พร้อมใช้ (ที่เหลือใช้ทางเดิม: เดินเข้าระยะ → castSkill ตรวจ SP/คูลดาวน์อีกรอบ)

    const m = this.aliveMob(p.target);
    if (!m) { p.target = null; this.send(p, { t: "target", id: null }); return; }

    // อยู่ในระยะ → หยุดเดินแล้วตีตาม ASPD (ยิงไกล: ในระยะอาชีพ/สกิล + เห็นเป้า · สวิตช์ปิดหรือระยะ 1 = เงื่อนไขเดิมเป๊ะ)
    const range = this.engageRange(p);
    if (this.inReach(p, m, range)) {
      if (p.path.length) this.setPath(p, [], now);
      // สกิลที่พร้อมใช้ (SP พอ/พ้นคูลดาวน์) ออกทันทีที่อยู่ในระยะ ไม่ต้องรอจังหวะตีธรรมดา (เดิมต้องรอ ASPD → สกิลออกช้า) · ตีธรรมดายังตาม ASPD เหมือนเดิม
      if (p.skill ? this.skillUsable(p, p.skill, now) || now >= p.nextAttackAt : now >= p.nextAttackAt) { if (p.skill) this.castSkill(p, m, now); else this.attack(p, m, now); }
      return;
    }

    // ไม่อยู่ในระยะ → เดินไล่ (คำนวณใหม่เมื่อมอนย้ายช่อง)
    const key = `${m.x},${m.y}`;
    if (p.chaseKey !== key || p.path.length === 0) {
      p.chaseKey = key;
      const s = this.stepCell(p);
      const path = RANGED_ACTIVE && range > PLAYER_RANGE ? pathToShoot(this.map, s.x, s.y, m.x, m.y, range) : pathNear(this.map, s.x, s.y, m.x, m.y, range);
      if (!path) {   // เดินไปจุดที่ยิง/ตีเป้าได้ไม่ถึง (กั้นด้วยน้ำ/กำแพง/ต้นไม้ · แมพใหม่มักเจอ) — เดิมเงียบ ผู้เล่นเห็นสกิลไม่ออก → แจ้งเตือน (ไม่ถี่เกิน 1 ครั้ง/2 วิ)
        p.target = null; p.skill = null; this.send(p, { t: "target", id: null });
        if (now - (p.noPathNoticeAt ?? 0) > 2000) { p.noPathNoticeAt = now; this.send(p, { t: "notice", text: "ไปถึงเป้าหมายไม่ได้ (มีสิ่งกีดขวาง)" }); }
        return;
      }
      this.repath(p, path, now);
    }
  }

  /**
   * สกิลโจมตีที่พร้อมใช้ตอนนี้สำหรับ auto (null = ไม่มี → ตีธรรมดา): สกิลที่เรียน (active เป้าเดี่ยว/รอบตัว) ก่อน เลือกตัวที่กิน SP มากสุด (แรงสุด) แล้วสกิลเริ่มต้น
   * ตรวจ ระดับ/อาชีพ/SP/คูลดาวน์ ครบ (castSkill/castLearned ตรวจซ้ำอีกชั้น) · ไม่ใช้บัฟ/ฟื้นฟู/พาสซีฟ (ไม่เกี่ยวกับการตีมอน)
   */
  private pickAutoSkill(p: Player, now: number): string | null {
    // หมุนเวียนสกิล: ในบรรดาที่พร้อมใช้ เลือกตัวที่ "ว่างมานานที่สุด" (เวลาพร้อมน้อยสุด = ใช้ครั้งล่าสุดนานสุด) เสมอกัน → ตัวที่กิน SP มากกว่า
    // (เดิมเลือกตัวที่กิน SP มากสุดเสมอ → สกิลขั้นสูงคูลดาวน์สั้น/SP พอ ถูกใช้ซ้ำ สกิลขั้นต่ำไม่เคยได้ออก)
    let best: { id: string; sp: number; at: number } | null = null;
    const better = (sp: number, at: number) => !best || at < best.at || (at === best.at && sp > best.sp);
    if (STATUS_EFFECTS_ENABLED) for (const d of LEARNABLE) {
      if (d.kind !== "active" || (d.summon ? !this.summonWants(p, d) : d.target !== "mob" && d.target !== "area" && d.target !== "line")) continue;   // สกิลเรียกผี: ใช้เมื่อผียังไม่ครบ · line = กระสุนทะลวงของปืน (เดิมถูกข้าม บอทไม่กดให้)
      // (เดิม: เลือกชนิดมอนไว้ = ไม่ใช้สกิลวง · ยกเว้นทีละอาชีพจนครบ ดาบคู่สายครุฑเป็นสกิลวงทั้งหมด บอทไม่กดเลย → เลิกกฎนี้ทุกอาชีพ 2026-10-22)
      if (!this.learnedLevel(p, d) || p.sp < (d.sp ?? 0) || now < (p.skillReady[d.id] ?? 0)) continue;
      if (p.autoKeepMp && p.sp < p.maxSp * p.autoKeepMp / 100) continue;   // เก็บ SP ไว้ใช้บัฟ: SP ต่ำกว่าเกณฑ์ = ไม่ใช้สกิลโจมตี
      if (better(d.sp ?? 0, p.skillReady[d.id] ?? 0)) best = { id: d.id, sp: d.sp ?? 0, at: p.skillReady[d.id] ?? 0 };
    }
    if (best) return best.id;
    if (p.autoKeepMp && p.sp < p.maxSp * p.autoKeepMp / 100) return null;
    for (const sk of Object.values(SKILLS)) {
      if (p.sp < sk.sp || now < (p.skillReady[sk.id] ?? 0)) continue;
      if (better(sk.sp, p.skillReady[sk.id] ?? 0)) best = { id: sk.id, sp: sk.sp, at: p.skillReady[sk.id] ?? 0 };
    }
    return best?.id ?? null;
  }

  /** สกิล id นี้ใช้ได้ตอนนี้ไหม (ระดับ/อาชีพ/SP/คูลดาวน์/ไม่มึน) — ตัดสินว่าจะข้ามรอ ASPD ได้หรือไม่ (castSkill/castLearned ตรวจซ้ำอีกชั้น) */
  private skillUsable(p: Player, id: string, now: number): boolean {
    if (p.dead || (STATUS_EFFECTS_ENABLED && isStunned(p.fx, now)) || now < (p.skillReady[id] ?? 0)) return false;
    const sk = Object.prototype.hasOwnProperty.call(SKILLS, id) ? SKILLS[id] : undefined;
    if (sk) return p.sp >= sk.sp;
    const d = STATUS_EFFECTS_ENABLED ? skillById(id) : undefined;
    return !!d && this.learnedLevel(p, d) > 0 && p.sp >= (d.sp ?? 0);
  }

  /** ระยะโจมตีตอนนี้ของผู้เล่น (ช่อง): สวิตช์ปิด/ไม่มีอาชีพ = PLAYER_RANGE · กำลังจะใช้สกิล = ระยะสกิล · ไม่งั้น = ระยะตีธรรมดาของอาชีพ (shared/data/classes.json) */
  private engageRange(p: Player): number {
    if (!RANGED_ACTIVE) return this.skillRange(p);   // สวิตช์ยิงไกลปิด = ระยะเดิมของ skill-effects (ไม่มีสถานะ/สกิล = PLAYER_RANGE)
    // ยิงไกล: ระยะรายสกิลจากตาราง (สกิลที่ระบุระยะ 5 ยิงได้ไกล 5) หรือระยะตีธรรมดาของอาชีพ · พุ่งแทงที่ใช้ระยะของตัวเองไม่ถูกลดลง
    return Math.max(p.skill ? skillRangeOf(p.skill, p.cls) : basicAttackRange(p.cls), this.skillRange(p));
  }

  /** ตีเป้าได้ ณ ตำแหน่งปัจจุบันไหม — server ตรวจเองเสมอ (client ไม่มีทางบอกระยะ) */
  private inReach(p: Player, m: Mob, range: number): boolean {
    if (!RANGED_ACTIVE) return cheb(p.x, p.y, m.x, m.y) <= range;   // สวิตช์ปิด: เงื่อนไขเดิมเป๊ะ (ไม่ตรวจแนวสายตา)
    if (range <= PLAYER_RANGE) return cheb(p.x, p.y, m.x, m.y) <= PLAYER_RANGE;
    return canShoot((x, y) => this.map.isWalkable(x, y), p.x, p.y, m.x, m.y, range);
  }

  private attack(p: Player, m: Mob, now: number) {
    if (now < p.nextAttackAt) return;
    if (p.riding) this.mountSet(p, false, now);   // ตี = ลงจากหลัง (ผู้ขี่ไม่มีท่าโจมตีตอนนั่ง)   // ความเร็วตี (ASPD): ไม่ว่าเรียกจากทางไหน ตีก่อนครบรอบไม่ได้
    if (this.bossLocked(p, m, now)) return;
    if (RANGED_ACTIVE && !this.inReach(p, m, this.engageRange(p))) return;   // กันชั้นสอง: ไม่ว่าใครเรียก ตีนอกระยะ/ไม่เห็นเป้าไม่ได้
    p.nextAttackAt = now + p.der.aspdMs;
    const def = MOBS[m.type];
    // ตีไม่พลาด ยกเว้นมอนเลเวลสูงกว่าเราตั้งแต่ MISS_LEVEL_GAP ขึ้นไป
    const noMiss = isMagicClass(p.cls) || WB_MOBS.includes(m.type) || (def.level ?? 0) - p.level < MISS_LEVEL_GAP;   // สายเวท (ฤๅษี/หมอผี) ตีโดน 100% (ผู้ใช้สั่ง 2026-10-28) · บอสโลกหลบไม่ได้ ทุกอาชีพตีโดน (ผู้ใช้สั่ง 2026-11-01)
    // ธาตุ (S1): ตีธรรมดา = ธาตุยันต์เคลือบอาวุธ (ไม่มี = ไร้ธาตุ) · ตัวคูณแพ้ชนะเทียบธาตุมอน (server คำนวณเท่านั้น)
    const el = attackElement(this.pathEl ?? undefined, p.coat, now), em = elementMultiplier(el, def.element);
    if (em.advantage > 0 && p.pathSt?.bonus.elemPct) em.mul *= 1 + p.pathSt.bonus.elemPct / 100;   // สายผู้ควบคุมธาตุ: ธาตุที่ศัตรูแพ้แรงขึ้น
    // S2: ออร่า/คอมโบ — ลำดับตัวคูณ: ดาเมจฐาน → แพ้ชนะธาตุ → คอมโบ → แช่แข็ง(เวท) → ปัดเศษครั้งเดียวใน physicalAttack
    const ctx: HitCtx = { now, element: el, leader: !!def.boss }, plan = planHit(m.elem, ctx);
    const { dmg, crit, miss } = physicalAttack(
      { atk: this.atkOf(p), hit: p.der.hit, crit: this.critVs(p, def), noMiss, critMul: this.yanCritMul(p), elemMul: em.mul * plan.comboMul * plan.magicMul * this.cardOut(p, def, el, false) * this.yanOutMul(p, m, def, WB_MOBS.includes(m.type)) * this.yanTosakan(p) },
      this.yanFoe(p, this.foeOf(m, def, now)),
    );
    if (def.structure) { this.gsStructHit(p, m, miss ? 0 : dmg, false, crit, miss, null); return; }   // ศึก: สิ่งก่อสร้าง (บีบดาเมจ · ไม่มีธาตุ/ผลอาวุธ/ยันต์)
    const landed = !miss && dmg > 0;   // ตีพลาดไม่ติดออร่า ไม่จุดคอมโบ
    const after = landed ? this.elemCommit(p, m, plan, ctx, dmg, now) : null;
    if (landed) this.markHit(m, p);
    m.hp = Math.max(0, m.hp - dmg);
    this.broadcast({ t: "hit", src: p.id, dst: m.id, dmg, crit, hp: m.hp, miss, ...elementFields(el, em.advantage), ...(landed && plan.combo ? { comboPoint: true as const } : {}) });
    after?.();
    if (landed && m.hp > 0) this.weaponProc(p, m, now);   // ผลพิเศษของอาวุธ/อาชีพ (ตีธรรมดาที่โดนเท่านั้น)
    if (landed && p.yan) { const ex = this.yanOnHit(p, m, dmg, crit, now, false); if (ex > 0 && m.hp > 0) { m.hp = Math.max(0, m.hp - ex); this.broadcast({ t: "hit", src: p.id, dst: m.id, dmg: ex, crit: false, hp: m.hp, miss: false }); } }   // ยันต์: ดูดเลือด/บัฟ/ติดสถานะ/สายฟ้า/ตีซ้ำ/ระเบิด
    if (m.hp === 0) { this.killMob(m, p, now); return; }
    if (landed && def.bossFight && cheb(p.x, p.y, m.x, m.y) <= 2) this.bossReflect(p, m, dmg, now);   // ชาละวัน เกราะเกล็ดเพชร: สะท้อนระยะประชิด
    this.provoke(m, p, now);
  }
  /** สะท้อนดาเมจจากเกราะบอส (ชาละวัน 20% ของดาเมจที่ตี · เพดานต่อครั้ง armorReflectCapPct% เลือดสูงสุดผู้เล่น) */
  private bossReflect(p: Player, m: Mob, dmg: number, now: number) {
    const f = this.bossFights.get(m.id), pct = f?.reflectPct(now) ?? 0;
    if (!f || pct <= 0 || p.dead) return;
    const cap = f.reflectCapPct(), back = Math.max(1, Math.round(Math.min((dmg * pct) / 100, cap > 0 ? (p.maxHp * cap) / 100 : Infinity)));
    const hp = this.bossHurt(p.id, back, `${MOBS[m.type].name} สะท้อนดาเมจ (เกราะเกล็ดเพชร)`, now);
    this.broadcast({ t: "hit", src: m.id, dst: p.id, dmg: back, crit: false, hp, miss: false });
  }

  /** ผลพิเศษตอนตีสำเร็จ (shared/weaponProcs.ts): สุ่มติด → มึน/เกราะแตก/แผลเลือด/ดูดมานา · ติดจริงถึงประกาศ `proc` ให้ client แสดง (บอสกันมึน = ไม่ติด ไม่ประกาศ) */
  private weaponProc(p: Player, m: Mob, now: number) {
    const pr = rollProc(p.cls, this.procRng());
    if (!pr) return;
    const e = pr.effect;
    let ok = true;
    if (e.type === "stun") ok = this.applyFx(m, { kind: "stun", src: p.id, durationMs: e.ms, by: p.id }, now) !== "ignored";
    else if (e.type === "armor_break") ok = this.applyFx(m, { kind: "armor_break", src: p.id, durationMs: e.ms, power: e.pct, by: p.id }, now) !== "ignored";
    else if (e.type === "poison") ok = this.applyFx(m, { kind: "poison", src: p.id, durationMs: e.ms, power: Math.max(1, Math.round(this.atkOf(p) * e.atkPct / 100)), by: p.id }, now) !== "ignored";
    else {
      const gain = Math.min(p.maxSp - p.sp, Math.max(1, Math.round(p.maxSp * e.pct / 100)));
      if (gain <= 0) ok = false; else { p.sp += gain; this.send(p, { t: "stats", self: this.stats(p) }); }
    }
    if (ok) this.broadcast({ t: "proc", src: p.id, dst: m.id, id: pr.id, name: pr.name, color: pr.color });
  }
  procRng: () => number = Math.random;   // เทสต์ฉีดค่าได้

  /** ใช้สกิล (ในระยะแล้ว): ตรวจ SP/คูลดาวน์อีกครั้ง, ตีหลายครั้ง ATK × power ต่อครั้ง (สูตรเดียวกับตีปกติ) */
  private castSkill(p: Player, m: Mob, now: number) {
    if (p.skill && this.silenced(p, now)) { p.skill = null; return; }   // ติดเงียบ (บอสปู่ร้อยพระ พระม่วง): ใช้สกิลไม่ได้
    if (p.skill) p.lastSkillAt = now;   // ชาละวัน มงกุฎสาปแสง: เล็งคนที่ใช้สกิลล่าสุด
    if (p.riding) this.mountSet(p, false, now);
    if (this.bossLocked(p, m, now)) return;
    const learned = STATUS_EFFECTS_ENABLED && p.skill ? skillById(p.skill) : undefined;   // สกิลที่เรียน (B2) แยกไปบล็อกท้ายคลาส
    if (learned) {
      p.skill = null;
      const lv = this.learnedLevel(p, learned);
      // ใช้ไม่ได้ (ระดับ/SP/คูลดาวน์/พุ่งไม่ได้) = ไม่หักอะไร · ติดกับเป้าอยู่ก็ตีธรรมดาแทน เหมือนสกิลเริ่มต้น
      // ใช้ไม่ได้แล้วยังอยู่ในระยะตีธรรมดา → ตีธรรมดาแทน (ยิงไกล: attack() ตรวจระยะของอาชีพเองอีกชั้น)
      if ((!lv || !this.castLearned(p, m, learned, lv, now)) && (RANGED_ACTIVE ? this.inReach(p, m, basicAttackRange(p.cls)) : cheb(p.x, p.y, m.x, m.y) <= PLAYER_RANGE)) this.attack(p, m, now);
      return;
    }
    const sk = SKILLS[p.skill!];
    if (sk && !this.starterOk(p)) { p.skill = null; this.attack(p, m, now); return; }   // เลือกอาชีพระหว่างรอใช้สกิลเริ่มต้น = ไม่ใช้ ตีธรรมดาแทน
    if (RANGED_ACTIVE && sk && !this.inReach(p, m, this.engageRange(p))) { p.skill = null; return; }   // กันชั้นสอง (ก่อนหักSP/คูลดาวน์)
    p.skill = null;
    if (!sk || p.sp < sk.sp || now < (p.skillReady[sk.id] ?? 0)) { this.attack(p, m, now); return; }
    p.sp -= this.yanSp(p, sk.sp);
    const skCd = this.yanCd(p, sk.cooldownMs);
    p.skillReady[sk.id] = now + skCd;
    this.dailyCount(p, "skill", 1, now);   // เควสประจำวัน: ใช้สกิลต่อสู้
    this.spass.count(p, "skill", 1, now);   // Siam Pass
    p.nextAttackAt = now + p.der.aspdMs;
    const def = MOBS[m.type];
    const noMiss = isMagicClass(p.cls) || WB_MOBS.includes(m.type) || (def.level ?? 0) - p.level < MISS_LEVEL_GAP;   // สายเวท (ฤๅษี/หมอผี) ตีโดน 100% (ผู้ใช้สั่ง 2026-10-28) · บอสโลกหลบไม่ได้ ทุกอาชีพตีโดน (ผู้ใช้สั่ง 2026-11-01)
    // ธาตุของสกิลเองก่อน · ไม่มีใช้ธาตุยันต์เคลือบ · ไม่มีทั้งสอง = ไร้ธาตุ
    const el = attackElement(sk.element, p.coat, now), em = elementMultiplier(el, def.element);
    // ตีทีละครั้งตามลำดับ: ลูกก่อนหน้าอาจติดออร่า/จุดคอมโบ มีผลกับลูกถัดไป (ข้อความคอมโบ/สถานะส่งหลัง skill_hit)
    const hits: { dmg: number; crit: boolean; miss: boolean; comboPoint?: true }[] = [];
    const afters: (() => void)[] = [];
    for (let i = 0; i < sk.hits; i++) {
      const ctx: HitCtx = { now, element: el, leader: !!def.boss }, plan = planHit(m.elem, ctx);
      const h = physicalAttack(
        { atk: Math.max(1, Math.round(this.atkOf(p) * sk.power)), hit: p.der.hit, crit: this.critVs(p, def), noMiss, critMul: this.yanCritMul(p), elemMul: em.mul * plan.comboMul * plan.magicMul * this.cardOut(p, def, el, true) * this.yanOutMul(p, m, def, WB_MOBS.includes(m.type)) },
        this.yanFoe(p, this.foeOf(m, def, now)),
      );
      const landed = !h.miss && h.dmg > 0;
      if (landed && !def.structure) { const a = this.elemCommit(p, m, plan, ctx, h.dmg, now); if (a) afters.push(a); }
      hits.push(landed && plan.combo ? { ...h, comboPoint: true } : h);
    }
    if (def.structure) {   // ศึก: สิ่งก่อสร้าง · ดาเมจรวมบีบครั้งเดียว แล้วแบ่งตามสัดส่วนเดิมของแต่ละครั้ง
      const tot = hits.reduce((a, h) => a + h.dmg, 0), dealt = this.gsStructHit(p, m, tot, true, false, false, null, true);
      this.broadcast({ t: "skill_hit", src: p.id, dst: m.id, skill: sk.id, hits: hits.map((h) => ({ ...h, dmg: dealt > 0 ? Math.round((dealt * h.dmg) / (tot || 1)) : 0, miss: dealt <= 0, comboPoint: undefined })), hp: m.hp, ...(skCd !== sk.cooldownMs ? { cd: skCd } : {}) });
      this.send(p, { t: "stats", self: this.stats(p) });
      return;
    }
    if (hits.some((h) => !h.miss && h.dmg > 0)) this.markHit(m, p);
    m.hp = Math.max(0, m.hp - hits.reduce((a, h) => a + h.dmg, 0));
    { const real = this.realDmg(m, hits.reduce((a, h) => a + h.dmg, 0), now);   // ดูดเลือดตามดาเมจที่บอสรับจริง
      if (p.yan?.i === "chan") this.yanHeal(p, real * p.yan.v / 100);   // ยันต์จันทร์เพ็ญ: ดูดเลือด
      this.gcLeech(p, real); }   // การ์ดกาชา: ดูดเลือด
    this.broadcast({ t: "skill_hit", src: p.id, dst: m.id, skill: sk.id, hits, hp: m.hp, ...elementFields(el, em.advantage), ...(skCd !== sk.cooldownMs ? { cd: skCd } : {}) });   // cd: ปุ่มสกิลใช้คูลดาวน์หลังยันต์
    for (const f of afters) f();
    this.send(p, { t: "stats", self: this.stats(p) });
    if (m.hp === 0) { this.killMob(m, p, now); return; }
    { const tot = hits.reduce((a, h) => a + h.dmg, 0); if (tot > 0 && def.bossFight && cheb(p.x, p.y, m.x, m.y) <= 2) this.bossReflect(p, m, tot, now); }   // เกราะเกล็ดเพชร: สกิลเริ่มต้นระยะประชิดโดนสะท้อนด้วย
    this.provoke(m, p, now);
  }

  /** มอนที่ตีกลับ: จำคนที่ตีมันคนแรก และจุดที่โดนตี แล้วเริ่มไล่ (ตีกลับหลังโดนตีครู่หนึ่ง ไม่ใช่ทันที) */
  private provoke(m: Mob, p: Player, now: number) {
    if ((MOBS[m.type].retaliate || this.tower || this.dungeon) && !m.aggro) {   // หอคอย: มอนทุกตัวตีกลับ
      m.aggro = p.id;
      m.aggroFrom = { x: m.x, y: m.y };
      m.chaseKey = null;
      m.nextAttackAt = now + MOB_ASPD_MS / 2;
      if (m.path.length) this.setPath(m, [], now);
    }
  }

  // ---------- รางวัลล็อกอินรายวัน 30 วัน (shared/dailyLogin.ts) ----------
  private sendDaily(p: Player, got?: number): void {
    if (!p.daily) return;
    const v = dailyView(p.daily, Date.now());
    this.send(p, { t: "daily", claims: v.claims, canClaim: v.canClaim, y: v.y, m: v.m, days: v.days, date: v.date, nextAt: v.nextAt, ...(got ? { got } : {}) });
  }
  private async dailyLoad(p: Player): Promise<boolean> {
    const row = await this.env.DB.prepare("SELECT login_claims, login_last FROM characters WHERE user_id = ?").bind(p.userId).first<{ login_claims: number; login_last: number }>();
    if (!row || !this.players.has(p.id)) return false;
    p.daily = { claims: Number(row.login_claims) || 0, last: Number(row.login_last) || 0 };
    return true;
  }
  private async dailyWelcome(p: Player): Promise<void> {
    if (!DAILY_ENABLED) return;
    try { if (await this.dailyLoad(p)) this.sendDaily(p); } catch { /* ยังไม่มีคอลัมน์ = ปิดเงียบ ๆ */ }
  }

  /** รับรางวัลวันนี้: ตรวจรอบ/วัน → บันทึก DB ก่อน (เงื่อนไขค่าเดิมตรงกัน = compare-and-swap กันรับซ้ำแม้กดพร้อมกันจากหลายห้อง) พร้อมบวกทองในคำสั่งเดียวกัน → ค่อยแจกของ/เบี้ย */
  private async dailyClaim(p: Player, now: number): Promise<void> {
    const st = p.daily;
    if (!DAILY_ENABLED || !st || p.dailyBusy || p.dead) return;
    const wall = Date.now(), nx = dailyNext(st, wall);
    if (!nx) { this.sendDaily(p); this.send(p, { t: "notice", text: dailyView(st, wall).claims >= DAILY_DAYS ? "รับรางวัลล็อกอินครบ 30 วันของรอบนี้แล้ว" : "วันนี้รับรางวัลล็อกอินแล้ว" }); return; }
    const reward = DAILY_REWARDS[nx.slot - 1];
    const gold = reward.items.reduce((a, g) => a + (g.gold ?? 0), 0), money = reward.items.reduce((a, g) => a + (g.money ?? 0), 0);
    p.dailyBusy = true;
    try {
      const r = await this.env.DB.prepare("UPDATE characters SET login_claims = ?1, login_last = ?2, gold = gold + ?3 WHERE user_id = ?4 AND login_claims = ?5 AND login_last = ?6 AND login_last < ?2")
        .bind(nx.claims, nx.last, gold, p.userId, st.claims, st.last).run();
      if (!r.meta || r.meta.changes < 1) {   // รับไปแล้วจากที่อื่น (อีกห้อง/อีกแท็บ): โหลดค่าจริงจาก DB แล้วแจ้ง
        try { await this.dailyLoad(p); } catch { st.last = nx.last; }
        this.sendDaily(p);
        this.send(p, { t: "notice", text: "วันนี้รับรางวัลล็อกอินแล้ว" });
        return;
      }
    } catch (e) {
      console.error("daily claim save failed", e);
      this.send(p, { t: "notice", text: "รับรางวัลไม่สำเร็จ ลองใหม่อีกครั้ง" });
      return;
    } finally { p.dailyBusy = false; }
    st.claims = nx.claims; st.last = nx.last;
    if (money) p.money += money; econ("daily_login", money);
    for (const g of reward.items) if (g.item) this.give(p, g.item, g.qty);
    this.send(p, { t: "inv", items: this.invOf(p) });
    this.send(p, { t: "stats", self: this.stats(p) });
    this.sendDaily(p, nx.slot);
    if (gold) {   // ทองใหม่: อัปเดตร้านทอง/แถบทองให้เห็นทันที
      try {
        const fresh = await loadMall(this.env.DB as unknown as PDb, p.userId, await this.ownerKey(p));
        if (fresh) { this.send(p, this.mallStateMsg(p, fresh)); this.send(p, { t: "premium", gold: fresh.gold, petUntil: p.petUntil ?? 0 }); }
      } catch { /* ไม่เห็นทันที = เห็นตอนเปิดร้านครั้งต่อไป */ }
    }
    this.questInvChanged(p);
    void now;
  }

  // ---------- สัตว์เลี้ยง (เก็บของอัตโนมัติ · shared/petConfig.ts) ----------

  /** เข้าแมพ: โหลดสัตว์เลี้ยงจาก D1 แล้วบอกทุกคน (ล้มเหลว/ไม่มี = ไม่ทำอะไร) */
  private async petWelcome(p: Player): Promise<void> {
    if (!PET_ENABLED) return;
    if (PET_SYSTEM_ENABLED) { await this.petSysWelcome(p); if (p.pets) return; }   // ตารางระบบเต็มยังไม่มี/โหลดไม่ได้ (p.pets = null) = ใช้ระบบสัตว์ตัวเดียวแบบเดิมต่อ
    const db = this.env.DB as unknown as D1Like;
    const [full, prem] = await Promise.all([loadPetFull(db, p.userId), getPremium(this.env.DB as never, p.userId)]);
    if (!this.players.has(p.id)) return;
    const owned = full.pet && !(prem.ready && prem.petUntil > 0 && prem.petUntil <= Date.now()) ? full.pet : null;   // ซื้อมาแต่หมดอายุแล้ว = ไม่มี
    const pet = owned ?? (PET_DEFAULT_FOR_ALL ? PET_DEFAULT : null);
    p.petUntil = owned && prem.ready ? prem.petUntil : 0;
    if (prem.ready) this.send(p, { t: "premium", gold: prem.gold, petUntil: p.petUntil });
    p.pet = pet;
    void this.sendPetOwned(p);
    if (!pet) return;
    if (full.name) p.petName = full.name;
    this.broadcast({ t: "pet", id: p.id, pet, ...(p.petName ? { name: p.petName } : {}) });
  }

  /** สัตว์ที่ผู้เล่นสวมได้: ตัวแจกฟรี (PET_DEFAULT) + ตัวที่ซื้อจากร้านทองแล้ว (บัญชีเดียวกันใช้ได้ทุกตัวละคร) */
  private async ownedPets(p: Player): Promise<string[]> {
    const out: string[] = PET_DEFAULT_FOR_ALL ? [PET_DEFAULT] : [];
    const row = await loadMall(this.env.DB as unknown as PDb, p.userId, await this.ownerKey(p));
    if (row) for (const d of PETS) if (d.product && (row.counts[d.product] ?? 0) >= 1 && !out.includes(d.id)) out.push(d.id);
    return out;
  }
  private async sendPetOwned(p: Player): Promise<void> {
    if (!this.env.DB) return;
    const pets = await this.ownedPets(p);
    if (this.players.has(p.id)) this.send(p, { t: "pet_owned", pets });
  }
  /** สวมสัตว์: ต้องเป็นเจ้าของ (ตรวจกับร้านทองที่ server) · บันทึกลงตัวละคร · บอกทุกคนในแมพ */
  private async petEquip(p: Player, id: unknown): Promise<void> {
    if (!PET_ENABLED || !this.env.DB || typeof id !== "string" || !petById(id) || p.dead) return;
    if (p.pet === id) return;
    if (!(await this.ownedPets(p)).includes(id) || !this.players.has(p.id)) return;
    p.pet = id; p.petUntil = 0;
    this.broadcast({ t: "pet", id: p.id, pet: id, ...(p.petName ? { name: p.petName } : {}) });
    void savePet(this.env.DB as unknown as D1Like, p.userId, id);
  }

  /** RPC จาก Worker: เติมทอง/ซื้อของร้านพิเศษสำเร็จ → โหลดทอง+สัตว์เลี้ยงใหม่จาก D1 ให้ผู้เล่นที่ออนไลน์ (ไม่ได้ออนไลน์ = ไม่ทำอะไร) */
  async refreshPremium(userId: string): Promise<void> {
    const p = [...this.players.values()].find((x) => x.userId === userId);
    if (!p) return;
    const before = p.pet ?? null;
    await this.petWelcome(p);
    if (before && !p.pet) this.broadcast({ t: "pet", id: p.id, pet: null });
  }

  /** สัตว์เก็บของที่ตกของเจ้าของในรัศมี (วัดจากตัวเจ้าของ) ทีละชิ้น ทุก PET_PICK_INTERVAL_MS · ของเป็นของผู้ฆ่าเท่านั้นเหมือนเดิม · ตาย/กำลังเก็บเองอยู่ = ไม่ทำ */
  private updatePet(p: Player, now: number) {
    if (PET_SYSTEM_ENABLED && p.pets) { this.updatePetSys(p, now); return; }
    if (p.pet && (p.petUntil ?? 0) > 0 && Date.now() >= (p.petUntil ?? 0)) {   // สัตว์เลี้ยงที่ซื้อ (มีวันหมดอายุ) หมดอายุ: เลิกเก็บของ + ลบจากหน้าจอทุกคน
      const gone = p.pet; p.pet = null; p.petUntil = 0;
      this.broadcast({ t: "pet", id: p.id, pet: null });
      this.send(p, { t: "notice", text: `${petById(gone)?.name ?? "สัตว์เลี้ยง"}หมดอายุแล้ว ซื้อต่ออายุได้ที่ร้านพิเศษ` });
      return;
    }
    if (!p.pet || p.dead || now < (p.nextPetAt ?? 0) || !PET_PICKUP_ENABLED) return;   // เก็บของปิดแล้ว (PET_PICKUP_ENABLED)
    let best: (GroundItem & { owner: string; roll?: GearRoll }) | null = null, bd = Infinity;   // ไม่จำกัดระยะ (ผู้ใช้สั่ง 2026-10-18 เอาระบบใกล้/ไกลออก) · ของหลังหน้าผา/อีกฝั่งลำธารก็เก็บ
    for (const g of this.ground.values()) {
      if (g.owner !== p.id) continue;
      // สัตว์เลี้ยงไม่ใช้ตัวกรองของบอทแล้ว (ผู้ใช้สั่ง 2026-10-22: ปิดเก็บอุปกรณ์ในบอทแล้วให้สัตว์เก็บแทน)
      const d = cheb(p.x, p.y, g.x, g.y);
      if (d < bd) { bd = d; best = g; }
    }
    if (!best) return;
    p.nextPetAt = now + PET_PICK_INTERVAL_MS;
    if (this.gearBagFull(p, best.item, now)) return;   // กระเป๋าอุปกรณ์เต็ม: ของยังอยู่บนพื้น
    if (p.pickup === best.id) { p.pickup = null; p.pickAt = 0; }   // ผู้เล่นกำลังเดินไปเก็บชิ้นเดียวกัน = สัตว์เก็บให้เลย
    this.ground.delete(best.id);
    this.groundExpire.delete(best.id);
    if (!this.vipAutoSell(p, best.item, 1, now, undefined, best.roll)) this.give(p, best.item, 1, best.roll);   // VIP ขายอัตโนมัติ = เป็นเบี้ย ไม่เข้ากระเป๋า
    this.dailyCount(p, "drop", 1, now, best.item);   // เควสประจำวัน: เก็บของดรอป (สัตว์เลี้ยงเก็บให้ก็นับ)
    this.broadcast({ t: "picked", id: best.id, by: p.id, pet: true });   // pet = สัตว์เก็บ (client ให้สัตว์วิ่งไปหาของก่อนของหาย)
    this.send(p, { t: "inv", items: this.invOf(p) });
    this.questInvChanged(p);
  }

  // ---------- สัตว์เลี้ยงระบบเต็ม (shared/petSystemConfig.ts · server/src/petSys.ts · migrations_pending/0034_pet_roster.sql) ----------
  private petBad?: BadWordFilter;
  private petDeps(): PetSysDeps {
    const f = (this.petBad ??= badWordFilter());
    return { db: this.env.DB as unknown as PDb, isBad: (t) => f.mask(t, "*") !== null, cleanName: cleanPetName };
  }
  /** เข้าแมพ: โหลดรายการสัตว์ของบัญชี (ไม่มีตาราง = ปิดเงียบ ๆ) แล้วบอกทุกคนว่าตัวไหนออกมา */
  private async petSysWelcome(p: Player): Promise<void> {
    if (!this.env.DB) return;
    const full = await loadPetFull(this.env.DB as unknown as D1Like, p.userId);   // สัตว์ตัวเดียวแบบเดิม: ใช้สร้างรายการครั้งแรกของบัญชีที่ยังไม่มี
    const now = Date.now();
    const s = await petOpenSession(this.petDeps(), await this.ownerKey(p), { kind: full.pet ?? (PET_DEFAULT_FOR_ALL ? PET_DEFAULT : null), name: full.name }, now);
    if (!this.players.has(p.id)) return;
    p.pets = s;
    if (!s) return;
    // สัตว์จากร้านทอง: ได้เป็นบัตร 7 วันเท่านั้น (ไม่มีสัตว์ถาวร · ผู้ใช้สั่ง 2026-10-21) · ไม่แจกจากประวัติซื้ออีก
    await this.vipPetSync(p, now);   // VIP: ช้าง (ถ้าโหลดร้านทองเสร็จก่อน · ไม่งั้น mallWelcome เรียกซ้ำ)
    this.petSysAnnounce(p, now);
  }
  /** แจ้งทุกคนว่าผู้เล่นมี/ไม่มีสัตว์ออกมา (ชื่อตามที่ตั้ง) */
  private petSysAnnounce(p: Player, now: number): void {
    const out = p.pets ? petOutPet(p.pets, now) : null;
    p.pet = out ? out.kind : null; p.petName = out?.name || undefined; p.petUntil = out && out.expiresAt > 0 ? out.expiresAt : 0;
    this.broadcast({ t: "pet", id: p.id, pet: p.pet, ...(p.petName ? { name: p.petName } : {}) });
  }
  private async petSysMsg(p: Player, msg: ClientMsg, now: number): Promise<void> {
    if (!PET_SYSTEM_ENABLED || !PET_ENABLED) { if (msg.t === "pets_open") this.send(p, { t: "pets_state", ready: false, pets: [], foods: [], slots: 0, maxSlots: 0 }); else this.send(p, { t: "pets_error", code: "DISABLED" }); return; }
    if (!this.env.DB) { this.send(p, { t: "pets_error", code: "NOT_READY" }); return; }
    if (p.pets === undefined) await this.petSysWelcome(p);
    const s = p.pets;
    if (!s) { if (msg.t === "pets_open") this.send(p, { t: "pets_state", ready: false, pets: [], foods: [], slots: 0, maxSlots: 0 }); else this.send(p, { t: "pets_error", code: "NOT_READY" }); return; }
    if (msg.t === "pets_open") { this.send(p, petViewOf(s, now)); return; }
    if (p.dead && msg.t === "pets_call") { this.send(p, { t: "pets_error", code: "BAD_REQUEST" }); return; }
    const r = await petHandle(this.petDeps(), s, msg as PetCmd, now);
    if (!this.players.has(p.id)) return;
    if (!r.ok) { this.send(p, { t: "pets_error", code: r.code }); this.send(p, petViewOf(s, now)); return; }
    if (r.outChanged) this.petSysAnnounce(p, now);
    if (r.note) this.send(p, { t: "pets_note", text: r.note });
    this.send(p, petViewOf(s, now));
  }
  /** ซื้ออาหารสัตว์ด้วยเบี้ย (PET_FOOD_BEI_PRICE ต่อชิ้น · เฉพาะอาหารที่ไม่ใช่ของร้านทอง): หักเบี้ยในห้องก่อน → เพิ่มคลังอาหารใน D1 → ล้มเหลวคืนเบี้ย */
  private async buyPetFood(p: Player, f: PetFood, n: number): Promise<void> {
    if (!petFoodBeiBuyable(f) || !(n >= 1 && n <= MAX_BUY) || !PET_SYSTEM_ENABLED || !PET_ENABLED || !this.env.DB || p.dead || p.petFoodBusy) return;
    const cost = petFoodBeiPrice(f) * n;
    if (p.money < cost) { this.send(p, { t: "notice", text: "เบี้ยไม่พอ" }); return; }
    p.petFoodBusy = true;
    try {
      if (p.pets === undefined) await this.petSysWelcome(p);
      const s = p.pets;
      if (!s) { this.send(p, { t: "notice", text: "ระบบสัตว์เลี้ยงยังไม่พร้อม ซื้ออาหารไม่ได้" }); return; }
      if (p.money < cost) return;   // เบี้ยเปลี่ยนระหว่างรอโหลด
      p.money -= cost; econ("petfood", -cost);
      const ok = await petGrantFood(this.env.DB as unknown as PDb, s.userId, f.id, n);   // อาหารของตัวละคร (เจ้าของ session)
      if (!ok) { p.money += cost; econ("petfood", cost); this.send(p, { t: "notice", text: "ซื้ออาหารไม่สำเร็จ ลองใหม่ (ไม่เสียเบี้ย)" }); return; }
      s.roster.foods[f.id] = (s.roster.foods[f.id] ?? 0) + n;
      p.saved = null;
      this.send(p, { t: "notice", text: `ซื้อ${f.name} ×${n} แล้ว · อยู่ในคลังอาหารสัตว์ (หน้าสัตว์เลี้ยง)` });
      this.send(p, petViewOf(s, Date.now()));
    } finally {
      p.petFoodBusy = false;
      if (this.players.has(p.id)) this.send(p, { t: "stats", self: this.stats(p) });
    }
  }
  /** เก็บของให้เจ้าของ (ระบบเต็ม): ตามระยะ/ระดับที่ตั้ง · หิว/ปิดเก็บ = หยุด · ความอิ่มลดตามเวลา */
  private updatePetSys(p: Player, now: number) {
    const s = p.pets; if (!s) return;
    const t = petTick(s, now);
    if (t.becameHungry) { this.send(p, { t: "pets_note", text: "สัตว์เลี้ยงหิวแล้ว หยุดเก็บของ ให้อาหารได้ที่หน้าสัตว์เลี้ยง" }); this.send(p, petViewOf(s, now)); }
    const out = petOutPet(s, now);
    if (!out && p.pet) { this.petSysAnnounce(p, now); this.send(p, petViewOf(s, now)); return; }   // หมดอายุขณะออกมา = หายจากหน้าจอ
    if (!out || p.dead || now < (p.nextPetAt ?? 0) || !PET_PICKUP_ENABLED) return;   // เก็บของปิดแล้ว (PET_PICKUP_ENABLED)
    if (petPickRadius(s, now) === null) return;   // หิว/ปิดเก็บของ = ไม่เก็บ (ไม่ใช้ระยะแล้ว · เก็บได้ทุกชิ้นของเจ้าของ)
    let best: (GroundItem & { owner: string; roll?: GearRoll }) | null = null, bd = Infinity;
    for (const g of this.ground.values()) {
      if (g.owner !== p.id) continue;
      if (!petWantsQuality(s, now, g.q)) continue;   // สัตว์ใช้ตัวกรองของตัวเอง ไม่ใช้ตัวกรองบอท (ผู้ใช้สั่ง 2026-10-22)
      const d = cheb(p.x, p.y, g.x, g.y);
      if (d < bd) { bd = d; best = g; }
    }
    if (!best) return;
    p.nextPetAt = now + PET_PICK_INTERVAL_MS;
    if (this.gearBagFull(p, best.item, now)) return;
    if (p.pickup === best.id) { p.pickup = null; p.pickAt = 0; }
    this.ground.delete(best.id);
    this.groundExpire.delete(best.id);
    if (!this.vipAutoSell(p, best.item, 1, now, undefined, best.roll)) this.give(p, best.item, 1, best.roll);   // VIP ขายอัตโนมัติ = เป็นเบี้ย ไม่เข้ากระเป๋า
    petRecordPick(s, now);
    this.dailyCount(p, "drop", 1, now, best.item);
    this.broadcast({ t: "picked", id: best.id, by: p.id, pet: true });   // pet = สัตว์เก็บ (client ให้สัตว์วิ่งไปหาของก่อนของหาย)
    this.send(p, { t: "inv", items: this.invOf(p) });
    this.questInvChanged(p);
  }

  // ---------- กิลด์ส่วนขยาย (shared/guild2.ts · server/src/chat/guild2.ts): เบี้ยหักที่นี่ แล้วให้ ChatHub ทำส่วนกิลด์ ----------
  private guildNote(p: Player, text: string) { this.send(p, { t: "notice", text }); }
  private guildErrText(code: string): string {
    const T: Record<string, string> = {
      DISABLED: "ระบบกิลด์ยังไม่เปิด", NOT_READY: "ระบบกิลด์ยังไม่พร้อม", LEVEL: `ต้องเลเวล ${GUILD_MIN_LEVEL} ขึ้นไปถึงจะสร้างกิลด์ได้`, NAME_TAKEN: "ชื่อกิลด์นี้ถูกใช้แล้ว",
      ALREADY_IN_GUILD: "คุณมีกิลด์อยู่แล้ว", NOT_IN_GUILD: "คุณยังไม่มีกิลด์", BAD_REQUEST: "ข้อมูลไม่ถูกต้อง (ชื่อกิลด์ 2–12 ตัวอักษร ไทย/อังกฤษ/ตัวเลข/_)",
      DONATE_LIMIT: `วันนี้บริจาคครบ ${GUILD_DONATE_DAILY} ครั้งแล้ว`, BUSY: "ระบบไม่ว่าง ลองใหม่อีกครั้ง",
    };
    return T[code] ?? "ทำรายการไม่สำเร็จ";
  }
  /** คืนเบี้ยที่หักไปแล้วแต่ทำรายการไม่สำเร็จ: ผู้เล่นยังอยู่ = คืนในหน่วยความจำ · ออกไปแล้ว = คืนลง D1 ตรง (ตัวละครเดียวกัน) */
  private async guildRefund(p: Player, amount: number): Promise<void> {
    if (this.players.get(p.id) === p) { p.money += amount; econ("guild_refund", amount); this.send(p, { t: "stats", self: this.stats(p) }); return; }
    await this.leaving.get(p.userId)?.done;   // ออกไปแล้ว: รอ save ตอนออกจบก่อน ไม่งั้น save เขียนเบี้ยที่หักแล้วทับเงินคืน
    try { await this.env.DB.prepare("UPDATE characters SET money = money + ? WHERE user_id = ?").bind(amount, p.userId).run(); } catch (e) { console.error("guild refund failed", p.userId, amount, e); }
  }
  /** แถวสมาชิกกิลด์ของตัวละคร (อ่านฐานตรง ไม่ผ่าน hub) · null = ไม่มีกิลด์ · undefined = อ่านไม่ได้ */
  private async guildRowOf(uid: string): Promise<{ guild_id: string; day: number | null; donations: number | null } | null | undefined> {
    try { return (await this.env.DB.prepare("SELECT guild_id, day, donations FROM guild_members WHERE user_id = ?").bind(uid).first<{ guild_id: string; day: number | null; donations: number | null }>()) ?? null; } catch { return undefined; }
  }
  private async guildCreatePay(p: Player, msg: Extract<ClientMsg, { t: "guild_create_pay" }>): Promise<void> {
    if (!GUILD_V2_ENABLED || !GUILD_ENABLED || !this.env.CHAT_HUB || !this.env.DB) { this.guildNote(p, this.guildErrText("DISABLED")); return; }
    if (p.dead || p.gBusy) return;
    p.gBusy = true;
    try {
      const err = await this.chatHub().guildCanCreate(p.userId, msg.name);
      if (err) { this.guildNote(p, this.guildErrText(err)); return; }
      if (p.money < GUILD_CREATE_COST) { this.guildNote(p, `เบี้ยไม่พอ (ค่าสร้างกิลด์ ${GUILD_CREATE_COST.toLocaleString("en-US")} เบี้ย)`); return; }
      p.money -= GUILD_CREATE_COST; econ("guild_create", -GUILD_CREATE_COST); this.send(p, { t: "stats", self: this.stats(p) });
      let r: { ok: true; name: string } | { ok: false; code: string };
      try { r = await this.chatHub().guildCreatePaid(p.userId, msg.name, msg.emblem, msg.approval === true); } catch {
        // hub ไม่ตอบ/หมดเวลา: อาจสร้างไปแล้วแต่ตอบไม่ทัน (ก่อนหน้านี้ไม่มีกิลด์ เพราะ guildCanCreate ผ่าน) → มีแถวสมาชิกแล้ว = ถือว่าสำเร็จ ไม่คืนเบี้ย (เดิมคืนเบี้ยแต่กิลด์ยังอยู่ ตรวจบั๊ก 2026-11-15)
        await new Promise<void>((res) => setTimeout(res, 1500));
        const row = await this.guildRowOf(p.userId);
        r = row ? { ok: true, name: String(msg.name ?? "").trim() } : { ok: false, code: "BUSY" };
        if (row) console.warn("[guild] สร้างกิลด์: hub ไม่ตอบแต่สร้างแล้ว ไม่คืนเบี้ย", p.userId.slice(0, 8), row.guild_id);
      }
      if (!r.ok) { await this.guildRefund(p, GUILD_CREATE_COST); this.guildNote(p, this.guildErrText(r.code)); return; }
      this.guildNote(p, `สร้างกิลด์ “${r.name}” แล้ว · หักเบี้ย ${GUILD_CREATE_COST.toLocaleString("en-US")}`);
      void this.guildBuffRefresh(p);
      this.achs.guild(p);   // ความสำเร็จ: ก่อตั้งกิลด์
    } finally { p.gBusy = false; }
  }
  private async guildDonate(p: Player, amountRaw: unknown): Promise<void> {
    if (!GUILD_V2_ENABLED || !GUILD_ENABLED || !this.env.CHAT_HUB) { this.guildNote(p, this.guildErrText("DISABLED")); return; }
    const amount = typeof amountRaw === "number" && Number.isInteger(amountRaw) ? amountRaw : 0;
    if (p.dead || p.gBusy || !GUILD_DONATE_AMOUNTS.includes(amount)) return;
    if (p.money < amount) { this.guildNote(p, "เบี้ยไม่พอ"); return; }
    p.gBusy = true;
    try {
      const before = await this.guildRowOf(p.userId), day0 = guildDay(Date.now());   // ไว้เทียบถ้า hub ไม่ตอบ
      p.money -= amount; econ("guild_donate", -amount); this.send(p, { t: "stats", self: this.stats(p) });
      let r: { ok: true; points: number } | { ok: false; code: string };
      try { r = await this.chatHub().guildDonate(p.userId, amount); } catch {
        // hub ไม่ตอบ/หมดเวลา: อาจบันทึกไปแล้วแต่ตอบไม่ทัน → จำนวนครั้งบริจาควันนี้เพิ่มขึ้น 1 = สำเร็จ ไม่คืนเบี้ย (เดิมคืนเบี้ยแต่แต้มกิลด์ยังได้ ตรวจบั๊ก 2026-11-15)
        await new Promise<void>((res) => setTimeout(res, 1500));
        const after = before ? await this.guildRowOf(p.userId) : undefined;
        const n0 = before && before.day === day0 ? before.donations ?? 0 : 0;
        const done = !!before && !!after && after.guild_id === before.guild_id && after.day === day0 && (after.donations ?? 0) === n0 + 1;
        r = done ? { ok: true, points: donatePoints(amount) } : { ok: false, code: "BUSY" };
        if (done) console.warn("[guild] บริจาค: hub ไม่ตอบแต่บันทึกแล้ว ไม่คืนเบี้ย", p.userId.slice(0, 8), amount);
      }
      if (!r.ok) { await this.guildRefund(p, amount); this.guildNote(p, this.guildErrText(r.code)); return; }
      this.guildNote(p, `บริจาค ${amount.toLocaleString("en-US")} เบี้ย +${r.points} แต้มกิลด์`);
    } finally { p.gBusy = false; }
  }
  /** ส่งรายการโบนัสต่อเนื่อง (บัฟกิลด์ · ปีก) ให้เจ้าของเมื่อเปลี่ยน — แสดงผลอย่างเดียว ไม่แตะสูตร (shared/perkSource.ts) */
  private perksSync(p: Player) {
    const list = [...perksOf(p.gBuff, p.wingKind, GUILD_V2_ENABLED), ...this.gsPerkList(p)], sig = perkSig(list);
    if (sig === p.perkSig) return;
    p.perkSig = sig;
    this.send(p, { t: "perks", list });
  }
  /** บัฟกิลด์ของผู้เล่น (EXP/ดรอป/ATK/HP): ถาม ChatHub (แคช 60 วิ) แล้วคิดค่าพลังใหม่ถ้าเปลี่ยน */
  private async guildBuffRefresh(p: Player): Promise<void> {
    if (!GUILD_V2_ENABLED || !this.env.CHAT_HUB) return;
    let b: GuildBuffs; let tag: string | null; try { [b, tag] = await Promise.all([this.chatHub().guildBuffs(p.userId), this.chatHub().guildTag(p.userId)]); } catch { return; }
    if (this.players.get(p.id) !== p || !b) return;   // ห้องแชทตอบว่าง (ยังไม่พร้อม/เทสต์) = ข้าม ไม่ล้ม
    if ((p.gTag ?? null) !== tag) { p.gTag = tag; this.broadcast({ t: "gtag", id: p.id, tag }); }   // เข้า/ออก/สร้างกิลด์ = ป้ายหน้าชื่อเปลี่ยน (ทุกคนในแมพเห็น)
    const old = p.gBuff ?? NO_BUFFS;
    if (old.exp === b.exp && old.drop === b.drop && old.atk === b.atk && old.hp === b.hp) return;
    p.gBuff = b;
    if (old.atk !== b.atk || old.hp !== b.hp) { this.recalc(p); this.send(p, { t: "stats", self: this.stats(p) }); }
    this.perksSync(p);   // ป้ายบัฟกิลด์ (แสดงผล)
  }

  // ---------- ของบนพื้น / กระเป๋า ----------

  /** อุปกรณ์ในกระเป๋า (ไม่นับที่สวมอยู่) ถึงเพดานแล้วหรือยัง · เต็ม = แจ้งผู้เล่น (ไม่ถี่กว่า 5 วินาที) และคืน true */
  private gearBagFull(p: Player, item: string, now: number, extra = 1): boolean {
    if (!isGear(item) || bagOf(p.items).length + extra <= this.bagMax(p)) return false;
    if (now >= (p.bagFullAt ?? 0)) { p.bagFullAt = now + 5000; this.send(p, { t: "notice", text: gearBagFullText(this.bagMax(p)) }); }
    return true;
  }

  /** เดินไปที่ของ ถึงช่องนั้นหรือช่องติดกันแล้วก้มเก็บ (client เล่นท่า) ของเข้ากระเป๋าตอนเฟรมที่ 5 ของท่า
   *  ระหว่างก้ม: สั่งเดิน/ตี/คุย = p.pickup ถูกล้าง → ยกเลิก ของยังอยู่บนพื้น */
  private updatePickup(p: Player, now: number) {
    const g = this.ground.get(p.pickup!);
    if (!g || g.owner !== p.id) { p.pickup = null; return; } // ของหายไปแล้ว
    if (cheb(p.x, p.y, g.x, g.y) <= 1) {
      if (!p.pickAt) {
        if (p.path.length) this.setPath(p, [], now);
        p.pickAt = now + PICKUP_HIT_MS;
        this.broadcast({ t: "pickup_start", id: p.id, gid: g.id });
        return;
      }
      if (now < p.pickAt) return;
      p.pickup = null;
      p.pickAt = 0;
      if (this.gearBagFull(p, g.item, now)) return;   // กระเป๋าอุปกรณ์เต็ม: ของยังอยู่บนพื้น (หายเองตามเวลา)
      this.ground.delete(g.id);
      this.groundExpire.delete(g.id);
      if (!this.vipAutoSell(p, g.item, 1, now, undefined, g.roll)) this.give(p, g.item, 1, g.roll);   // VIP ขายอัตโนมัติ = เป็นเบี้ย ไม่เข้ากระเป๋า
      this.dailyCount(p, "drop", 1, now, g.item);   // เควสประจำวัน: เก็บของดรอป
      this.broadcast({ t: "picked", id: g.id, by: p.id });
      this.send(p, { t: "inv", items: this.invOf(p) });   // enhance-system: รวมอุปกรณ์รายชิ้น
      this.questInvChanged(p);                              // quest-auto: ของในกระเป๋าเปลี่ยน อาจทำให้เควสเก็บของครบ
      return;
    }
    if (p.path.length === 0) {
      const path = pathNear(this.map, p.x, p.y, g.x, g.y, 1);
      if (!path) { p.autoSkip.add(g.id); p.pickup = null; return; }
      this.setPath(p, path, now);
    }
  }

  // ---------- NPC / เควส ----------

  private nearNpc(p: Player, npc: string): boolean {
    const n = NPCS[npc];
    if (n && isBuyerNpc(npc) && Date.now() < (p.remoteShopUntil ?? 0)) return true;   // เปิดจากปุ่มในกระเป๋า = ไม่ต้องอยู่ใกล้แม่ค้ายา
    return !!n && n.map === this.map.id && cheb(p.x, p.y, n.x, n.y) <= TALK_RANGE;
  }

  /** แลกเกล็ดเพชรชาละวัน 1,500 → ชิ้นชุดเกล็ดเพชรระดับแดง (เลือกชิ้น) · ตรวจที่ server: อยู่ใกล้ NPC · เกล็ดพอ · กระเป๋าอุปกรณ์ว่าง · หักก่อนให้ · ออปสุ่มแบบ 60/30/10 */
  private scaleExchange(p: Player, raw: unknown, now: number) {
    const fail = (err: string) => this.send(p, { t: "scale_ex_res", ok: false, have: p.inv.get(CHALAWAN_SCALE) ?? 0, err });
    if (now - (p.scaleExAt ?? 0) < 800) return;   // กดรัว
    p.scaleExAt = now;
    const piece = typeof raw === "string" && (CHALAWAN_PIECES as readonly string[]).includes(raw) ? (raw as ChalawanPiece) : null;
    if (!piece) { fail("ไม่พบชิ้นนี้"); return; }
    if (p.dead) { fail("สลบอยู่ แลกไม่ได้"); return; }
    if (p.shopBusy || p.warping || p.enhBusy || this.forgeBusy.has(p.userId)) { fail("กำลังทำรายการอื่นอยู่ ลองใหม่อีกครั้ง"); return; }   // กันแลกซ้อนกับฝากคลัง/ลงตลาดที่ยังรอฐาน (เกล็ดซ้ำ · พบ 2026-11-15)
    if (!this.nearNpc(p, CHALAWAN_EXCHANGE_NPC)) { fail("ต้องอยู่ใกล้พรานเฒ่าเกล็ดเพชร"); return; }
    const have = p.inv.get(CHALAWAN_SCALE) ?? 0;
    if (have < CHALAWAN_EXCHANGE_SCALES) { fail(`เกล็ดเพชรไม่พอ ขาดอีก ${(CHALAWAN_EXCHANGE_SCALES - have).toLocaleString("en-US")}`); return; }
    const item = chalawanItemId(piece, CHALAWAN_EXCHANGE_COLOR);
    if (!ITEMS[item]) { fail("ไม่พบชิ้นนี้"); return; }
    if (this.gearBagFull(p, item, now)) { fail("กระเป๋าอุปกรณ์เต็ม"); return; }
    this.take(p, CHALAWAN_SCALE, CHALAWAN_EXCHANGE_SCALES);
    const roll = chalawanRoll(item, Math.random, true);
    this.give(p, item, 1, roll);
    p.saved = null;
    console.info("[chalawan] แลกเกล็ด", item, p.name, JSON.stringify(roll));
    this.send(p, { t: "inv", items: this.invOf(p) });
    this.send(p, { t: "scale_ex_res", ok: true, have: p.inv.get(CHALAWAN_SCALE) ?? 0, item, roll });
    this.questInvChanged(p);
  }

  private lotusUi(p: Player) { return { t: "lotus_ui" as const, petals: p.inv.get(LOTUS_PETAL) ?? 0, lotus: p.inv.get(REBIRTH_LOTUS) ?? 0, rb: rebirthOf(p.quests), shards: p.inv.get(PETAL_SHARD) ?? 0 }; }

  /** แลกเศษกลีบบัวทิพย์ 100 ชิ้น → กลีบบัวทิพย์ 1 กลีบ (กันดวงซวย · ไม่เสียเบี้ย แยกกลับไม่ได้) · ตรวจแบบเดียวกับร้อยกลีบ: ใกล้ยายทิพย์ · เศษพอ · ไม่ทำรายการอื่นค้าง · หักก่อนให้
   *  ได้กลีบปกติ (ลงตลาดได้) เหมือนกลีบที่ดรอป · ใช้ตัวกันกดรัวร่วมกับร้อยกลีบ */
  private shardExchange(p: Player, raw: unknown, now: number) {
    const fail = (err: string) => this.send(p, { ...this.lotusUi(p), t: "lotus_res", ok: false, err, op: "ex" });
    if (now - (p.lotusAt ?? 0) < 800) { fail("กดเร็วเกินไป ลองใหม่อีกครั้ง"); return; }   // กดรัว: ตอบกลับเสมอ (หน้าต่างไม่ค้างสถานะรอ)
    p.lotusAt = now;
    if (p.dead) { fail("สลบอยู่ แลกเศษกลีบไม่ได้"); return; }
    if (p.shopBusy || p.warping || p.enhBusy || this.forgeBusy.has(p.userId)) { fail("กำลังทำรายการอื่นอยู่ ลองใหม่อีกครั้ง"); return; }
    if (!this.nearNpc(p, LOTUS_CRAFT_NPC)) { fail("ต้องอยู่ใกล้ยายทิพย์"); return; }
    const plan = planShardExchange(p.inv.get(PETAL_SHARD) ?? 0, raw);
    if (!plan.ok) { fail(plan.err); return; }
    this.take(p, PETAL_SHARD, plan.shards);
    this.give(p, LOTUS_PETAL, plan.n);
    p.saved = null;
    console.info("[lotus] แลกเศษกลีบ", p.name, plan.shards, "ชิ้น →", plan.n, "กลีบ");
    this.send(p, { t: "inv", items: this.invOf(p) });
    this.send(p, { ...this.lotusUi(p), t: "lotus_res", ok: true, n: plan.n, op: "ex" });
    this.questInvChanged(p);
  }

  /** ร้อยกลีบบัวทิพย์ 10 กลีบ → ดอกบัวจุติ 1 ดอก (ไม่เสียเบี้ย แยกกลับไม่ได้) · ตรวจที่ server: อยู่ใกล้ยายทิพย์ · กลีบพอ · ไม่ทำรายการอื่นค้าง · หักก่อนให้ */
  private lotusCraft(p: Player, raw: unknown, now: number) {
    const fail = (err: string) => this.send(p, { ...this.lotusUi(p), t: "lotus_res", ok: false, err });
    if (now - (p.lotusAt ?? 0) < 800) { fail("กดเร็วเกินไป ลองใหม่อีกครั้ง"); return; }   // กดรัว: ตอบกลับเสมอ (เดิมเงียบ → หน้าต่างค้าง busy · ตรวจ 2026-11-22)
    p.lotusAt = now;
    if (p.dead) { fail("สลบอยู่ ร้อยกลีบไม่ได้"); return; }
    if (p.shopBusy || p.warping || p.enhBusy || this.forgeBusy.has(p.userId)) { fail("กำลังทำรายการอื่นอยู่ ลองใหม่อีกครั้ง"); return; }
    if (!this.nearNpc(p, LOTUS_CRAFT_NPC)) { fail("ต้องอยู่ใกล้ยายทิพย์"); return; }
    const plan = planLotusCraft(p.inv.get(LOTUS_PETAL) ?? 0, raw);
    if (!plan.ok) { fail(plan.err); return; }
    this.take(p, LOTUS_PETAL, plan.petals);
    this.give(p, REBIRTH_LOTUS, plan.n);
    p.saved = null;
    console.info("[lotus] ร้อยกลีบ", p.name, plan.n, "ดอก");
    this.send(p, { t: "inv", items: this.invOf(p) });
    this.send(p, { ...this.lotusUi(p), t: "lotus_res", ok: true, n: plan.n });
    this.questInvChanged(p);
  }

  // ---------- ยักษ์ช่างทอง (ของ T+ · shared/tplusSmith.ts · แพ็ก 20261117/01_tplus_smith) ----------
  /** ของ 1 ชิ้นสำหรับหน้าต่าง (ทั้งที่สวมอยู่และในกระเป๋า) */
  private tpItem(p: Player, i: ItemInst): TpUiItem {
    const ref: ItemRef = { id: i.id, enhance: i.enhance, ...(i.cards?.some(Boolean) ? { cards: i.cards } : {}), ...(i.element ? { element: i.element } : {}), ...(i.roll ? { roll: i.roll } : {}), ...(i.origin ? { origin: i.origin } : {}) };
    return { item: i.item, ref, eq: !!i.slot, ...(isLockedIn(p.quests.locks, i.item, i.id) ? { lock: true as const } : {}) };
  }
  /** ของธรรมดาที่สืบทอดได้: ตีแล้ว · ช่องอาวุธ/หมวก/เกราะ/ผ้าคลุม/รองเท้า · ไม่ใช่ T+ · ไม่ใช่ชุดมือใหม่ผูกไอดี */
  private tpOldOk(i: ItemInst): boolean {
    const slot = EQUIP[i.item]?.slot, d = ITEMS[i.item];
    return i.enhance > 0 && !isTplus(i.item) && !!slot && (Object.values(TPLUS_SLOT_KEY) as string[]).includes(slot) && !!d && !(d.bound && !d.packBound);
  }
  private tpUi(p: Player): TpUi {
    const c = this.invCount(p), cb = (id: string) => c(id) + c(`${id}_cb`);
    return {
      money: p.money, ore: pooledCount(RAINBOW_ORE, c), bar: pooledCount(RAINBOW_BAR, c), luck: cb(TPLUS_LUCK_ITEM), guard: cb(TPLUS_GUARD_ITEM),
      sc1: pooledCount(SCROLL_TRANSFER, c), sc2: pooledCount(SCROLL_TRANSFER_SUPREME, c), rb: rebirthOf(p.quests),
      items: p.items.filter((i) => isTplus(i.item)).map((i) => this.tpItem(p, i)),
      old: p.items.filter((i) => this.tpOldOk(i)).map((i) => this.tpItem(p, i)),
    };
  }
  /** ของ T+ สวมครั้งแรก = ผูกตัวละคร (roll.b) · ตั้งในหน่วยความจำก่อน (กันเทรดระหว่างรอฐาน) แล้วเขียนคอลัมน์ roll (save ปกติไม่เขียน roll ของแถวเดิม) */
  private async tplusBind(p: Player, inst: ItemInst) {
    const next: GearRoll = { ...(inst.roll ?? { q: 0, m: 1, x: [] }), b: 1 };
    inst.roll = next;
    if (!this.env.DB || !rollsEnabled()) return;
    try { await this.env.DB.prepare("UPDATE item_instances SET roll = ?1 WHERE id = ?2 AND owner_id = ?3").bind(rollJson(next), inst.id, p.userId).run(); }
    catch (e) { console.error("tplus bind save failed", e); }
  }
  /**
   * ยักษ์ช่างทอง: ตีบวก T+ / หลอมบาร์รุ้ง / สืบทอดของเก่า / ย้ายตีบวก T+ · ตรวจทั้งหมดที่ server (ระยะ NPC · สลบ · ทำรายการอื่น · ของ/เบี้ย) · สุ่มที่นี่
   * เขียน D1 ก่อน (batch เดียว) แล้วค่อยเปลี่ยนหน่วยความจำ · บันทึกล้ม = ไม่มีอะไรเปลี่ยน · ตอบ tp_res พร้อมสถานะล่าสุดเสมอ
   */
  private async tplusSmith(p: Player, msg: Extract<ClientMsg, { t: "tp_enh" | "tp_smelt" | "tp_inherit" | "tp_transfer" }>, now: number) {
    const kind = msg.t === "tp_enh" ? "enh" as const : msg.t === "tp_smelt" ? "smelt" as const : msg.t === "tp_inherit" ? "inherit" as const : "transfer" as const;
    const reqId = msg.t === "tp_enh" && typeof msg.reqId === "string" ? msg.reqId.slice(0, 40) : undefined;
    const fail = (err: string) => this.send(p, { t: "tp_res", kind, ok: false, err, ...(reqId ? { reqId } : {}), ui: this.tpUi(p) });
    const code = (c: TpErr) => fail(TPLUS_ERR_TEXT[c]);
    if (now - (p.tpAt ?? 0) < TPLUS_SMITH_GAP_MS) { fail("กดเร็วเกินไป ลองใหม่อีกครั้ง"); return; }
    p.tpAt = now;
    if (!this.env.DB) { fail("ระบบยังไม่พร้อม ลองใหม่อีกครั้ง"); return; }
    if (p.dead) { fail("สลบอยู่ ทำรายการไม่ได้"); return; }
    if (p.shopBusy || p.warping || p.enhBusy || this.forgeBusy.has(p.userId)) { fail("กำลังทำรายการอื่นอยู่ ลองใหม่อีกครั้ง"); return; }
    if (!this.nearNpc(p, TPLUS_SMITH_NPC)) { fail("ต้องอยู่ใกล้ยักษ์ช่างทอง"); return; }
    const db = this.env.DB as unknown as D1Like, c = this.invCount(p);
    const cbFirst = (id: string, n: number): [string, number][] => { const k = Math.min(n, c(`${id}_cb`)); return ([[`${id}_cb`, k], [id, n - k]] as [string, number][]).filter(([, x]) => x > 0); };   // ยันต์ผูกตัวละครใช้ก่อน (เหมือนช่างตีบวก)
    const byId = (id: unknown) => (typeof id === "string" ? p.items.find((i) => i.id === id) : undefined);
    let takes: [string, number][] = [], gives: [string, number][] = [], cost = 0;
    const stmts: unknown[] = [];
    let apply = () => {}, extra: Partial<Extract<ServerMsg, { t: "tp_res" }>> = {}, gearTouched = false, log = "";
    if (msg.t === "tp_enh") {
      const inst = byId(msg.inst);
      if (!inst) { code("BAD"); return; }
      const plan = planTplusEnhance({ item: inst.item, level: inst.enhance, money: p.money, bars: pooledCount(RAINBOW_BAR, c), luckHave: c(TPLUS_LUCK_ITEM) + c(`${TPLUS_LUCK_ITEM}_cb`), guardHave: c(TPLUS_GUARD_ITEM) + c(`${TPLUS_GUARD_ITEM}_cb`), luck: msg.luck === true, guard: msg.guard === true }, this.rollPct());
      if (!plan.ok) { code(plan.code); return; }
      takes = [...pooledSplit(RAINBOW_BAR, plan.bars, c), ...cbFirst(TPLUS_LUCK_ITEM, plan.luck), ...cbFirst(TPLUS_GUARD_ITEM, plan.guard)];
      cost = plan.bia;
      stmts.push(enhanceStatement(db, p.userId, inst.id, plan.to));
      const announce = plan.outcome === "success" && plan.to >= ENHANCE_ANNOUNCE_MIN && !!this.env.CHAT_HUB && !ENHANCE_ANNOUNCE_MUTE.has(p.userId);   // ตีบวกสำเร็จ +8 ขึ้นไป: ประกาศทั่วโลกแบบช่างตีบวก
      apply = () => {
        inst.enhance = plan.to;
        if (announce) void this.chatHub().announce(`🎉 ${p.name} ตีบวกสำเร็จ [#1]!`, plan.to, [this.itemSnapOf(inst.item, inst)]).catch(() => {});
      };
      gearTouched = !!inst.slot && plan.to !== plan.from;
      extra = { inst: inst.id, from: plan.from, to: plan.to, outcome: plan.outcome, rate: plan.rate, bars: plan.bars, bia: plan.bia, luck: plan.luck, guard: plan.guard };
      log = `ตีบวก ${inst.item} +${plan.from} → +${plan.to} (${plan.outcome} ${plan.rate}%)`;
    } else if (msg.t === "tp_smelt") {
      const plan = planTplusSmelt(c(RAINBOW_ORE), p.money, msg.n);
      if (!plan.ok) { code(plan.code); return; }
      takes = [[RAINBOW_ORE, plan.ore]]; gives = [[RAINBOW_BAR, plan.n]]; cost = plan.bia;
      extra = { n: plan.n, bia: plan.bia };
      log = `หลอมบาร์รุ้ง ${plan.n} แท่ง`;
    } else if (msg.t === "tp_inherit") {
      const old = byId(msg.old), dst = byId(msg.inst);
      if (!old || !dst) { code("BAD"); return; }
      if (old === dst) { code("SAME"); return; }
      if (isLockedIn(p.quests.locks, old.item, old.id)) { fail("ของเก่าล็อกไว้ ปลดล็อกก่อน"); return; }
      const od = ITEMS[old.item];
      const plan = planTplusInherit({ item: old.item, enhance: old.enhance, slot: EQUIP[old.item]?.slot, bound: !!od?.bound && !od.packBound }, { item: dst.item, enhance: dst.enhance }, p.money);
      if (!plan.ok) { code(plan.code); return; }
      const yanMove = !!old.roll?.y && !dst.roll?.y;
      const oldCard = (old.cards ?? []).find((x): x is string => !!x && !!cardDefOf(x)) ?? null;
      const cardMove = !!oldCard && !this.hasCards(dst) && cardsColumnReady();
      const nextRoll: GearRoll = { ...(dst.roll ?? { q: 0, m: 1, x: [] }), ...(yanMove ? { y: old.roll!.y } : {}), b: 1 };   // รับการสืบทอด = ผูกตัวละคร (inheritOld.targetBound)
      const nextCards = cardMove ? [oldCard] : null;
      cost = plan.fee;
      stmts.push(db.prepare("DELETE FROM item_instances WHERE id = ? AND owner_id = ?").bind(old.id, p.userId), enhanceStatement(db, p.userId, dst.id, plan.level));
      if (rollsEnabled()) stmts.push(db.prepare("UPDATE item_instances SET roll = ?1 WHERE id = ?2 AND owner_id = ?3").bind(rollJson(nextRoll), dst.id, p.userId));
      if (cardMove) stmts.push(cardsStatement(db, p.userId, dst.id, nextCards));
      apply = () => {
        const k = p.items.indexOf(old);
        if (k >= 0) p.items.splice(k, 1);
        p.gearRemoved.add(old.id);
        if (cardMove) old.cards = null;
        else if (oldCard) this.releaseCards(p, old, "สืบทอด (ช่องการ์ดของใหม่ไม่ว่าง)");   // การ์ดคืนกระเป๋า ไม่หาย
        dst.enhance = plan.level; dst.roll = nextRoll;
        if (cardMove) dst.cards = nextCards;
      };
      gearTouched = !!old.slot || !!dst.slot;
      extra = { inst: dst.id, from: 0, to: plan.level, bia: plan.fee };
      log = `สืบทอด ${old.item} +${old.enhance} → ${dst.item} +${plan.level}${yanMove ? " +ยันต์" : ""}${cardMove ? " +การ์ด" : ""}`;
    } else {
      const src = byId(msg.from), dst = byId(msg.to), supreme = msg.supreme === true;
      if (!src || !dst) { code("BAD"); return; }
      if (src === dst) { code("SAME"); return; }
      const scroll = supreme ? SCROLL_TRANSFER_SUPREME : SCROLL_TRANSFER;
      const plan = planTplusTransfer({ item: src.item, enhance: src.enhance }, { item: dst.item, enhance: dst.enhance }, supreme, { money: p.money, bars: pooledCount(RAINBOW_BAR, c), scrolls: pooledCount(scroll, c) });
      if (!plan.ok) { code(plan.code); return; }
      takes = [...pooledSplit(scroll, 1, c), ...pooledSplit(RAINBOW_BAR, plan.bars, c)]; cost = plan.bia;
      stmts.push(enhanceStatement(db, p.userId, dst.id, plan.level), enhanceStatement(db, p.userId, src.id, 0));
      const from = src.enhance;
      apply = () => { dst.enhance = plan.level; src.enhance = 0; };
      gearTouched = !!src.slot || !!dst.slot;
      extra = { inst: dst.id, from, to: plan.level, bars: plan.bars, bia: plan.bia };
      log = `ย้ายตีบวก ${src.item} +${from} → ${dst.item} +${plan.level} (${scroll})`;
    }
    // ---- เขียน D1 ก่อน (ของซ้อนกอง · เบี้ย · ค่าชิ้น) แล้วค่อยเปลี่ยนหน่วยความจำ ----
    const delta = new Map<string, number>();
    for (const [it, n] of takes) delta.set(it, (delta.get(it) ?? 0) - n);
    for (const [it, n] of gives) delta.set(it, (delta.get(it) ?? 0) + n);
    for (const [it, d] of delta) { const left = c(it) + d; stmts.push(left > 0 ? db.prepare(UPSERT_STACK_SQL).bind(p.userId, it, left) : db.prepare(DELETE_STACK_SQL).bind(p.userId, it)); }
    if (cost) stmts.push(db.prepare("UPDATE characters SET money = ? WHERE user_id = ?").bind(p.money - cost, p.userId));
    this.forgeBusy.add(p.userId); p.shopBusy = "forge";
    try { await this.env.DB.batch(stmts as unknown as D1PreparedStatement[]); }
    catch (e) { console.error("tplus smith save failed", kind, e); fail("บันทึกไม่สำเร็จ ลองใหม่อีกครั้ง (ของไม่หาย)"); return; }
    finally { this.forgeBusy.delete(p.userId); if (p.shopBusy === "forge") p.shopBusy = null; }
    if (this.players.get(p.id) !== p) return;
    for (const [it, d] of delta) p.inv.set(it, Math.max(0, (p.inv.get(it) ?? 0) + d));
    if (cost) { p.money -= cost; econ(`tplus_${kind}`, -cost); }
    apply();
    p.saved = null;
    console.info("[tplus]", p.name, log);
    if (gearTouched) this.gearChanged(p);   // ส่ง inv + stats ให้เอง
    else { this.send(p, { t: "inv", items: this.invOf(p) }); this.send(p, { t: "stats", self: this.stats(p) }); }
    this.send(p, { t: "tp_res", kind, ok: true, ...(reqId ? { reqId } : {}), ...extra, ui: this.tpUi(p) });
    this.questInvChanged(p);
  }

  /**
   * จุติ (แพ็ก rebirth_ui v2): ตรวจที่ server ทั้งหมด · เลเวลถึงตัน + เบี้ยพอ + ดอกบัวจุติพอ → หักก่อน → จุติ +1
   * รางวัล: เลเวลตัน +30 · แต้มสเตตัส +15 · ทุกสเตตัส +2 · HP/SP +5% · EXP +5% (recalc · ค่าใน REBIRTH_EVERY) · ฉายา · ครั้งที่ 5 ได้ปีกจุติ · ประกาศทั้งเซิร์ฟ · บันทึกทันที
   */
  private rebirth(p: Player, now: number) {
    const rb = rebirthOf(p.quests);
    const fail = (err: string) => this.send(p, { t: "rebirth_res", ok: false, rb, err });
    if (now - (p.rebirthAt ?? 0) < 1500) return;   // กดรัว = ไม่จุติซ้อน
    p.rebirthAt = now;
    const t = nextTier(rb);
    if (!t) { fail("จุติครบ 5 ครั้งแล้ว"); return; }
    if (p.dead) { fail("สลบอยู่ จุติไม่ได้"); return; }
    if (p.shopBusy || p.warping || p.enhBusy || this.forgeBusy.has(p.userId) || this.dungeon || this.tower || this.rk || this.gs || this.arena) { fail("จุติได้เฉพาะตอนว่าง (ไม่อยู่ในดันเจี้ยน/หอคอย/ลานประลอง/ทำรายการอื่น)"); return; }
    if (p.level < t.requireLevel) { fail(`ต้องถึง Lv.${t.requireLevel}`); return; }
    if (p.money < t.costBia) { fail("เบี้ยไม่พอ"); return; }
    if ((p.inv.get(REBIRTH_LOTUS) ?? 0) < t.costLotus) { fail("ดอกบัวจุติไม่พอ"); return; }
    p.money -= t.costBia;
    this.take(p, REBIRTH_LOTUS, t.costLotus);
    p.quests.rb = t.n;
    p.points += REBIRTH_EVERY.statPoints;
    if (t.n === 5 && (p.inv.get(REBIRTH_WING.item) ?? 0) < 1) this.give(p, REBIRTH_WING.item, 1);   // ปีกจุติ (ได้จากระบบนี้ทางเดียว)
    if (p.level >= this.lvCap(p)) p.exp = Math.min(p.exp, expToNext(p.level));
    this.recalc(p); p.hp = p.maxHp; p.sp = p.maxSp;
    p.saved = null;
    console.info("[rebirth]", p.name, "จุติครั้งที่", t.n, "lv", p.level, "เบี้ย", t.costBia, "ดอก", t.costLotus);
    void this.save([p]);   // บันทึกทันที (เบี้ย/ดอก/จุติ)
    this.send(p, { t: "inv", items: this.invOf(p) });
    this.send(p, { t: "stats", self: this.stats(p) });
    this.send(p, expGainMsg(0, p.exp, expToNext(p.level), p.level));
    this.send(p, { t: "quests", log: p.quests });
    this.skillSync(p);   // แต้มสกิล/ช่องบัฟ (จุติ 4)
    this.achs.rebirth(p, t.n, now);   // ฉายาจุติ (ปลด + ใส่ให้)
    this.send(p, { t: "rebirth_res", ok: true, rb: t.n });
    this.broadcast({ t: "rebirth_fx", id: p.id, rb: t.n });
    this.chatPresence(p);
    this.questInvChanged(p);
    if (this.env.CHAT_HUB) void this.chatHub().announce(`📢 ${p.name} จุติครั้งที่ ${t.n} สำเร็จ ได้รับฉายา "${t.title}"`, 10).catch(() => {});   // ประกาศทั้งเซิร์ฟ
  }

  /** เดินไปหา NPC ถึงระยะคุยแล้วเปิดหน้าคุย */
  private updateTalk(p: Player, now: number) {
    const n = NPCS[p.talk!];
    if (!n) { p.talk = null; return; }
    if (cheb(p.x, p.y, n.x, n.y) <= TALK_RANGE) {
      if (p.path.length) this.setPath(p, [], now);
      p.talk = null;
      this.openDialog(p, n.id);
      return;
    }
    if (p.path.length === 0) {
      const path = pathNear(this.map, p.x, p.y, n.x, n.y, TALK_RANGE);
      if (!path) { p.talk = null; return; }
      this.setPath(p, path, now);
    }
  }

  private openDialog(p: Player, npc: string) {
    if (npc === ENHANCE_NPC) { this.send(p, { t: "enhance_open", npc }); return; }   // ช่างตีบวก: เปิดหน้าตีบวกแทนบทสนทนา
    if (npc === STARTER_NPC && STARTER_ENABLED) { void this.starterKitUi(p, npc); return; }
    if (npc === LOY_NPC && this.loyShopOn(Date.now())) { void this.loyOpen(p, true); return; }   // นางยักษ์นพมาศ: หน้ากิจกรรมลอยกระทง + อธิษฐานริมน้ำ (นอกช่วง = บทสนทนาเดิม)
    if (npc === HW_NPC && this.hwShopOn(Date.now())) { void this.hwSend(p, true); return; }   // ยักษ์แจกขนม (ฮาโลวีน): ช่วงกิจกรรม (+ต่อเวลา) เปิดหน้าแลกแคนดี้ · ก่อนเริ่ม = บทสนทนาเดิม "เร็ว ๆ นี้"
    if (npc === TPLUS_SMITH_NPC) { this.send(p, { t: "tp_ui", ui: this.tpUi(p) }); return; }   // ยักษ์ช่างทอง (ลานบัวทิพย์): หน้าต่างตีบวก T+ / หลอมบาร์รุ้ง / สืบทอด / ย้ายตีบวก
    if (npc === LOTUS_CRAFT_NPC) { this.send(p, this.lotusUi(p)); return; }   // ยายทิพย์ (ลานบัวทิพย์): หน้าต่างร้อยกลีบบัวทิพย์ (ผู้ใช้สั่ง 2026-11-17)
    if (npc === CHALAWAN_EXCHANGE_NPC) { this.send(p, { t: "scale_ui", have: p.inv.get(CHALAWAN_SCALE) ?? 0 }); return; }   // พรานเฒ่าเกล็ดเพชร: หน้าต่างแลกเกล็ด
    if (npc === STORAGE_NPC) { this.send(p, STORAGE_ENABLED ? { t: "storage_ui", npc } : { t: "notice", text: "คลังยังไม่เปิดให้บริการ" }); return; }
    if (npc === "npc_dungeon_guide" && MAPS["dungeon-lobby"]) { this.send(p, { t: "notice", text: "ผู้นำทางพาไปล็อบบี้ดันเจี้ยน" }); void this.warp(p, "dungeon-lobby", "south"); return; }   // NPC นำทาง (นครสุวรรณ) พาไปล็อบบี้ดันเจี้ยน · ผู้ใช้สั่ง 2026-10-19   // ยักษ์เฝ้าคลัง: เปิดหน้าคลังแทนบทสนทนา (สวิตช์ปิด = แจ้งว่ายังไม่เปิด)
    if (npc === LOTUS_NPC && MAPS[LOTUS_MAP]) {   // เทพธิดา (นครสุวรรณ): วาปไปลานบัวทิพย์ เลเวล LOTUS_MIN_LEVEL ขึ้นไป (ผู้ใช้สั่ง 2026-10-28)
      if (p.level < LOTUS_MIN_LEVEL) { this.send(p, { t: "notice", text: `เทพธิดา: ลานบัวทิพย์เปิดรับผู้กล้าเลเวล ${LOTUS_MIN_LEVEL} ขึ้นไป` }); return; }
      p.npcAsk = { npc, until: Date.now() + 60_000 };   // ถามก่อนพาไป (ผู้ใช้สั่ง 2026-10-30) · ตอบ "ไป" = npc_yes
      this.send(p, { t: "npc_ask", npc, title: "เทพธิดา", text: "จะขึ้นไปลานบัวทิพย์หรือไม่?", ok: "ไปลานบัวทิพย์" }); return;
    }
    if (npc === "npc_lobby_potion") { p.remoteShopUntil = Date.now() + 15 * 60_000; this.openDialog(p, "npc_potion"); return; }   // แม่ค้ายาล็อบบี้ดันเจี้ยน: เปิดร้านเดียวกับแม่ค้ายานครสุวรรณ (ผู้ใช้ส่งภาพ 2026-10-19)
    if (this.classDialog(p, npc)) return;   // ระบบอาชีพ: ครู 4 ท่าน / ร้านชุดมือใหม่ (สวิตช์ปิด = false)
    const t = talkTo(npc, p.level, p.quests, (i) => this.have(p, i));
    this.send(p, { t: "dialog", npc, stage: t.stage, quest: t.quest?.id ?? null });
  }

  /** ส่งเควส: เก็บของที่ต้องส่ง (collect) แล้วให้รางวัล EXP / เบี้ย / ไอเท็ม */
  private completeQuest(p: Player, id: string, viaClaim = false) {
    const q = QUESTS[id];
    if (q.type === "collect") this.take(p, q.target, q.count);
    delete p.quests.active[id];
    p.quests.done.push(id);
    for (const it of q.reward.items) this.give(p, it.item, it.count);
    p.money += q.reward.money; econ("quest", q.reward.money);
    const exp = questExpReward(q, p.level);   // เควสละ 1 เลเวล (สวิตช์ใน shared/questRewardConfig.ts) · คิดจากเลเวลก่อนได้ EXP
    this.gainExp(p, exp, undefined, true);   // EXP เควสไม่คูณ (ผู้ใช้สั่ง 2026-11-01)
    // เควสถัดไปในสายที่ตั้ง autoAccept: รับให้ทันทีในจังหวะเดียวกัน (เลเวลใหม่หลังได้ EXP ถูกนับแล้ว) ที่เหลือเสนอที่ NPC เหมือนเดิม
    const next = autoAcceptAfter(id, p.level, p.quests);
    for (const n of next) { p.quests.active[n.id] = 0; this.send(p, { t: "notice", text: `รับเควสใหม่: ${n.name}` }); }
    this.send(p, { t: "quest_reward", id, exp, money: q.reward.money, items: q.reward.items.map((i) => ({ item: i.item, count: i.count })), next: next.map((n) => n.id) });
    this.send(p, { t: "quests", log: p.quests });
    this.send(p, { t: "inv", items: this.invOf(p) });
    this.send(p, { t: "stats", self: this.stats(p) });
    p.qProg?.delete(id); p.qDoneSent?.delete(id);
    if (viaClaim) this.send(p, { t: "quest_claimed", id, rewards: { exp, money: q.reward.money, items: q.reward.items.map((i) => ({ item: i.item, count: i.count })) } });
    this.questInvChanged(p);   // ของรางวัลเข้ากระเป๋า อาจทำให้เควสเก็บของอื่นครบ
    this.questOffers(p);       // ทำเควสก่อนหน้าสำเร็จ → เสนอเควสถัดไปที่เข้าเงื่อนไข
  }

  // ---------- เควสเด้งเอง (server ตัดสินทั้งหมด: เสนอ/รับ/ความคืบหน้า/รับรางวัล) ----------

  /** ขีดจำกัดช่องกระเป๋า (ชนิดไอเทม) null = ไม่จำกัด · ตอนนี้เกมยังไม่มีเพดาน (ทดสอบตั้งค่าได้) */
  invLimit: number | null = INV_SLOT_LIMIT;
  gearRng: () => number = Math.random;   // สุ่มดรอปอุปกรณ์ (เทสต์ฉีดตัวสุ่มที่กำหนดได้)

  // ---------- เควสประจำวัน: ล่าบอส → ม้วนคาถาธาตุสุ่ม (shared/dailyQuest.ts) ----------
  /** ออกเควสวันนี้ให้ผู้เล่น (เลเวล ≥ 30 · วันนี้ยังไม่มี) · silent = ไม่ส่ง quests (ผู้เรียกส่งเอง เช่น welcome) */
  private ensureDaily(p: Player, now: number, silent = false) {
    if (!DAILY_QUEST_ENABLED || p.level < DAILY_MIN_LEVEL) return;
    const key = dailyKey(now);
    let changed = false;
    if (p.quests.daily?.day !== key) {   // รูปแบบที่ 1: ล่าบอส
      const d = rollDaily(p.level, key);
      if (d) { p.quests.daily = d; changed = true; }   // ไม่มีบอสที่เหมาะกับเลเวลนี้ในเกม = ไม่ออก
    }
    const ds = p.quests.dailies;
    if (!ds || ds.kill?.day !== key || ds.enh?.day !== key) { p.quests.dailies = rollCounters(p.level, key); changed = true; }
    else if (ds.skill?.day !== key || ds.forge?.day !== key) {   // ชุดของวันนี้ออกก่อนมีเควสใช้สกิล/หลอม (อัปเดต 2026-10-19): เติมเฉพาะที่ขาด ไม่สุ่มของเดิมใหม่
      const add = rollCounters(p.level, key);
      if (ds.skill?.day !== key) ds.skill = add.skill;
      if (ds.forge?.day !== key) ds.forge = add.forge;
      changed = true;
    }   // รูปแบบที่ 2–4: ตัวนับ (ออกใหม่ทั้งชุดเมื่อข้ามวัน)
    if (changed && !silent) { this.send(p, { t: "quests", log: p.quests }); this.send(p, { t: "notice", text: "เควสประจำวันใหม่แล้ว (ดูในสมุดเควสต์ แท็บประจำวัน)" }); }
  }

  /** นับความคืบหน้าตัวนับประจำวันของผู้เล่น (วันนี้ · ยังไม่รับรางวัล) · คืน true = ค่าเปลี่ยน */
  private dailyCount(p: Player, kind: DailyKind, n: number, now: number, item?: string): boolean {
    if (kind === "drop" && item === LOY_LEAF) this.loyCount(p, "leaf", n, now);   // ภารกิจลอยกระทง "เก็บใบตอง" (สัตว์เลี้ยงเก็บให้ก็นับ)
    this.ensureDaily(p, now, true);
    const c = p.quests.dailies?.[kind];
    if (!c || c.day !== dailyKey(now) || c.claimed || c.got >= c.need) return false;
    if (kind === "drop" && c.item !== item) return false;
    const before = c.got;
    c.got = Math.min(c.need, c.got + n);
    if (c.got === before) return false;
    this.send(p, { t: "quests", log: p.quests });
    if (c.got >= c.need) this.send(p, { t: "notice", text: "เควสประจำวันสำเร็จ! กดรับรางวัลในสมุดเควสต์" });
    return true;
  }

  /** บอสตาย: ทุกคนที่ได้แบ่ง EXP และเควสวันนี้ของตัวเองเป็นบอสตัวนี้ = ล่าสำเร็จ (ครั้งเดียวต่อวัน) */
  private dailyBossKill(sharers: Player[], mobType: string, now: number) {
    for (const q of sharers) {
      this.ensureDaily(q, now, true);
      const d = q.quests.daily;
      if (!d || d.day !== dailyKey(now) || d.claimed || d.kills >= 1 || d.boss !== mobType) continue;
      d.kills = 1;
      this.send(q, { t: "quests", log: q.quests });
      this.send(q, { t: "notice", text: "ล่าบอสประจำวันสำเร็จ! กดรับม้วนคาถาธาตุในสมุดเควสต์" });
    }
  }

  /** รับรางวัลเควสประจำวัน (quest_claim id = DAILY_BOSS_ID): ล่าแล้ว · ยังไม่เคยรับ · เป็นของวันนี้ */
  private questDailyClaim(p: Player, id: string, now: number) {
    const err = (code: QuestErrorCode) => this.questErr(p, id, code);
    if (!this.questRate(p, now)) { err("RATE_LIMITED"); return; }
    const kind = dailyKindOf(id);
    if (kind) {   // ตัวนับ (เก็บของแมพยาก/ล่ามอน/ตีบวก)
      const c = p.quests.dailies?.[kind];
      if (!c) { err("BAD_REQUEST"); return; }
      if (c.day !== dailyKey(now)) { this.ensureDaily(p, now); err("BAD_REQUEST"); return; }
      if (c.claimed) { err("ALREADY_CLAIMED"); return; }
      if (c.got < c.need) { err("NOT_COMPLETE"); return; }
      c.claimed = true;   // ตั้งก่อนให้ของ: กดซ้ำ/สองแท็บไม่ได้ซ้ำ
      const items = DAILY_REWARD[kind].filter((r) => ITEMS[r.item]), bonus = DAILY_BONUS[kind];
      for (const r of items) this.give(p, r.item, r.count);
      if (bonus.money) p.money += bonus.money; econ("quest_daily", bonus.money);
      const exp = bonus.exp ? this.gainExp(p, bonus.exp, undefined, true) : 0;   // เควสประจำวัน: ไม่คูณ
      this.send(p, { t: "quest_claimed", id, rewards: { exp, money: bonus.money, items: items.map((r) => ({ item: r.item, count: r.count })) } });
      this.send(p, { t: "quests", log: p.quests });
      this.send(p, { t: "inv", items: this.invOf(p) });
      this.send(p, { t: "stats", self: this.stats(p) });
      const parts = [...(exp ? [`EXP ${exp.toLocaleString("en-US")}`] : []), ...(bonus.money ? [`เบี้ย ${bonus.money.toLocaleString("en-US")}`] : []), ...(bonus.gold ? [`ทอง ${bonus.gold}`] : []), ...items.map((r) => `${ITEMS[r.item].name} ×${r.count}`)];
      this.send(p, { t: "notice", text: `ได้รับ ${parts.join(", ")} · ชาเลนจ์รายวัน ${dailyPoints(p.quests, dailyKey(now))}/${DAILY_POINTS_MAX} แต้ม` });
      if (dailyPoints(p.quests, dailyKey(now)) >= DAILY_POINTS_MAX) this.spass.count(p, "dailyq", 1, now);   // Siam Pass ฤดู 2: ทำเควสรายวันครบ (ชาเลนจ์เต็ม)
      if (bonus.gold) void this.grantGold(p, bonus.gold);
      this.questInvChanged(p);
      return;
    }
    const d = p.quests.daily;
    if (!d) { err("BAD_REQUEST"); return; }
    if (d.day !== dailyKey(now)) { this.ensureDaily(p, now); err("BAD_REQUEST"); return; }   // ข้ามวันแล้ว: ออกเควสใหม่ให้ รางวัลเก่าหมดอายุ
    if (d.claimed) { err("ALREADY_CLAIMED"); return; }
    if (d.kills < 1) { err("NOT_COMPLETE"); return; }
    const item = `yantra_${d.el}_cb`;   // ผูกตัวละคร (ปิดช่องโหว่ปั๊มตัวละคร 2026-10-24)
    if (!ITEMS[item]) { err("BAD_REQUEST"); return; }
    d.claimed = true;   // ตั้งก่อนให้ของ: กดซ้ำ/สองแท็บไม่ได้ซ้ำ
    this.give(p, item, 1);
    this.send(p, { t: "quest_claimed", id: DAILY_BOSS_ID, rewards: { exp: 0, money: 0, items: [{ item, count: 1 }] } });
    this.send(p, { t: "quests", log: p.quests });
    this.send(p, { t: "inv", items: this.invOf(p) });
    this.send(p, { t: "notice", text: `ได้รับ ${ITEMS[item].name} · ชาเลนจ์รายวัน ${dailyPoints(p.quests, dailyKey(now))}/${DAILY_POINTS_MAX} แต้ม` });
    if (dailyPoints(p.quests, dailyKey(now)) >= DAILY_POINTS_MAX) this.spass.count(p, "dailyq", 1, now);   // Siam Pass ฤดู 2: ทำเควสรายวันครบ
    this.questInvChanged(p);
  }

  /** ชาเลนจ์รายวัน: รับหีบขั้น pts (แต้มถึง · วันนี้ยังไม่รับขั้นนี้) · ตั้งสถานะก่อนให้ของ กันกดซ้ำ */
  private async dailyChest(p: Player, raw: unknown, now: number) {
    if (!DAILY_QUEST_ENABLED || !this.questRate(p, now)) return;
    const pts = Math.floor(Number(raw)), day = dailyKey(now);
    const chk = checkChest(p.quests, pts, day);
    if (chk !== "OK") {
      this.send(p, { t: "notice", text: chk === "ALREADY" ? "รับหีบขั้นนี้แล้ว" : chk === "NOT_ENOUGH" ? `ต้องมี ${pts} แต้มก่อน (ตอนนี้ ${dailyPoints(p.quests, day)})` : "ไม่มีหีบขั้นนี้" });
      this.send(p, { t: "quests", log: p.quests });
      return;
    }
    const c = DAILY_CHESTS.find((x) => x.p === pts)!;
    const st = p.quests.dchest && p.quests.dchest.day === day ? p.quests.dchest : (p.quests.dchest = { day, got: [] });
    st.got.push(pts);
    const parts: string[] = [];
    if (c.money) { p.money += c.money; econ("daily_chest", c.money); parts.push(`เบี้ย ${c.money.toLocaleString("en-US")}`); }
    if (c.exp) parts.push(`EXP ${this.gainExp(p, c.exp, undefined, true).toLocaleString("en-US")}`);   // กล่องรางวัลประจำวัน: ไม่คูณ
    if (c.item && ITEMS[c.item]) { this.give(p, c.item, c.count ?? 1); parts.push(`${ITEMS[c.item].name} ×${c.count ?? 1}`); }
    if (c.gold) parts.push(`ทอง ${c.gold}`);
    if (YAN_ENABLED && pts === Math.max(...DAILY_CHESTS.map((x) => x.p))) { this.give(p, YAN_ITEM, YAN_SOURCES.daily); parts.push(`${ITEMS[YAN_ITEM].name} ×${YAN_SOURCES.daily}`); }   // ทำภารกิจรายวันครบ (หีบขั้นสุดท้าย): ผ้ายันต์ 3 ผืน
    this.send(p, { t: "quests", log: p.quests });
    this.send(p, { t: "inv", items: this.invOf(p) });
    this.send(p, { t: "stats", self: this.stats(p) });
    this.send(p, { t: "notice", text: `รับหีบ ${pts} แต้ม: ${parts.join(", ")}` });
    if (c.item) this.questInvChanged(p);
    if (c.gold) await this.grantGold(p, c.gold);
  }

  /** กิจกรรม CBT แจกของตามเลเวล (shared/cbtEvent.ts · ผู้ใช้สั่ง 2026-10-21): ถึงเลเวล + ยังไม่รับ = เบี้ย + แพ็กยา · ตัวละครละครั้งต่อขั้น */
  private cbtClaim(p: Player, lv: unknown) {
    const r = cbtRewardOf(lv);
    if (!CBT_LEVEL_EVENT_ENABLED || !r || p.dead) return;
    const got = p.quests.cbt ?? [];
    if (got.includes(r.lv)) { this.send(p, { t: "notice", text: `รับรางวัล Lv.${r.lv} ไปแล้ว` }); this.send(p, { t: "quests", log: p.quests }); return; }
    if (p.level < r.lv) { this.send(p, { t: "notice", text: `ต้องถึง Lv.${r.lv} ก่อน` }); return; }
    p.quests.cbt = [...got, r.lv].sort((a, b) => a - b);
    p.money += r.money; econ("cbt_claim", r.money);
    for (const it of r.items) if (ITEMS[it.item]) this.give(p, it.item, it.count);
    p.saved = null;
    this.send(p, { t: "quests", log: p.quests });
    this.send(p, { t: "inv", items: this.invOf(p) });
    this.send(p, { t: "stats", self: this.stats(p) });
    this.send(p, { t: "notice", text: `กิจกรรม CBT รางวัล Lv.${r.lv}: เบี้ย ${r.money.toLocaleString("en-US")} · ${r.items.map((i) => `${ITEMS[i.item]?.name ?? i.item} ×${i.count}`).join(" · ")}` });
    this.questInvChanged(p);
  }

  /** ข้ามเควส (เฉพาะเควสที่ตั้ง skippable): บันทึกว่าจบแล้วโดยไม่ให้รางวัล · ยังไม่รับก็ข้ามได้ (เลเวลถึง + ทำเควสก่อนหน้าแล้ว) */
  private questSkip(p: Player, raw: unknown, now: number) {
    const id = typeof raw === "string" && raw.length <= 64 ? raw : "";
    const q = id ? QUESTS[id] : undefined;
    if (!q || !q.skippable || p.quests.done.includes(id) || !this.questRate(p, now)) { this.send(p, { t: "quests", log: p.quests }); return; }
    if (!(id in p.quests.active) && !canAccept(q, p.level, p.quests)) { this.send(p, { t: "quests", log: p.quests }); return; }
    delete p.quests.active[id];
    p.quests.done.push(id);
    p.qProg?.delete(id); p.qDoneSent?.delete(id);
    this.send(p, { t: "quests", log: p.quests });
    this.send(p, { t: "notice", text: `ข้ามเควส "${q.name}" แล้ว (ไม่ได้รางวัล)` });
    this.questOffers(p);
  }

  private questErr(p: Player, id: string, code: QuestErrorCode) { this.send(p, { t: "quest_error", id, code }); }

  /** จำกัดอัตรา quest_accept(เด้งเอง)/quest_claim: ไม่เกิน QUEST_AUTO_RATE.max ครั้งต่อ ms (ไม่นับคำขอที่ถูกปฏิเสธเพราะเกินอัตรา) */
  private questRate(p: Player, now: number): boolean {
    const times = (p.qTimes ??= []).filter((t) => now - t < QUEST_AUTO_RATE.ms);
    p.qTimes = times;
    if (times.length >= QUEST_AUTO_RATE.max) return false;
    times.push(now);
    return true;
  }

  /** ส่งความคืบหน้าของเควสที่รับอยู่ (เมื่อเปลี่ยนเท่านั้น หรือ force) และ quest_complete ครั้งเดียวเมื่อครบ */
  private questProgress(p: Player, id: string, force = false) {
    const q = QUESTS[id];
    if (!q || !(id in p.quests.active) || q.type === "talk") return;
    const inv = (i: string) => p.inv.get(i) ?? 0;
    const n = progressOf(q, p.quests, inv), prog = (p.qProg ??= new Map());
    if (force || prog.get(id) !== n) { prog.set(id, n); this.send(p, { t: "quest_progress", id, n }); }
    const sent = (p.qDoneSent ??= new Set());
    if (isComplete(q, p.quests, inv)) { if (!sent.has(id)) { sent.add(id); this.send(p, { t: "quest_complete", id }); } }
    else sent.delete(id);
  }

  /** เควสเก็บของที่รับอยู่: ของในกระเป๋าเปลี่ยน → ส่งความคืบหน้าใหม่ */
  private questInvChanged(p: Player) {
    for (const id of Object.keys(p.quests.active)) if (QUESTS[id]?.type === "collect") this.questProgress(p, id);
  }

  /** เข้าแมพ: ส่งความคืบหน้า/ครบแล้วของเควสที่รับอยู่ให้ client (ตั้งหน้าจอให้ตรงกับ server) */
  private questSync(p: Player) {
    for (const id of Object.keys(p.quests.active)) this.questProgress(p, id, true);
  }

  /** เสนอเควสที่เข้าเงื่อนไข (เปิดใช้ · เด้งเอง · เลเวล · เควสก่อนหน้า · แมพนี้) ครั้งเดียวต่อเควสต่อการเชื่อมต่อ */
  private questOffers(p: Player) {
    const caught = chapterCatchUp(p.level, p.quests);   // เลเวลถึงตอนถัดไป (จบตอนก่อนแล้ว) = รับเควสแรกของตอนให้เลย (ผู้ใช้สั่ง 2026-11-01)
    if (caught.length) {
      for (const q of caught) { p.quests.active[q.id] = 0; this.send(p, { t: "notice", text: `รับเควสใหม่: ${q.name}` }); }
      p.saved = null; this.send(p, { t: "quests", log: p.quests });
    }
    const offered = (p.qOffered ??= new Set());
    for (const q of Object.values(QUESTS)) {
      if (offered.has(q.id) || !offerable(q, p.level, p.quests, this.map.id)) continue;
      offered.add(q.id);
      this.send(p, { t: "quest_offer", id: q.id });
    }
  }

  /** รับเควสที่เสนอเอง: ตรวจเงื่อนไขซ้ำที่ server (ไม่เชื่อ client) · ส่งซ้ำ = ไม่เกิดอะไรซ้อน */
  private questAcceptAuto(p: Player, q: (typeof QUESTS)[string], now: number) {
    if (q.id in p.quests.active) { this.questProgress(p, q.id, true); return; }   // รับไปแล้ว: ส่งสถานะซ้ำเฉย ๆ
    if (p.quests.done.includes(q.id)) { this.questErr(p, q.id, "ALREADY_CLAIMED"); return; }
    if (!this.questRate(p, now)) { this.questErr(p, q.id, "RATE_LIMITED"); return; }
    if (!(p.qOffered?.has(q.id)) || !offerable(q, p.level, p.quests, this.map.id)) { this.questErr(p, q.id, "BAD_REQUEST"); return; }
    p.quests.active[q.id] = 0;
    this.send(p, { t: "quests", log: p.quests });
    this.questProgress(p, q.id, true);
  }

  /** รับรางวัล (quest_claim): ต้องกำลังทำอยู่ · ครบจริง · ยังไม่เคยรับ · กระเป๋ารับได้ — ผ่านแล้วให้ EXP/เบี้ย/ไอเทมในจังหวะเดียว (completeQuest) */
  private questClaim(p: Player, rawId: unknown, now: number) {
    const id = typeof rawId === "string" && rawId.length <= 64 ? rawId : "";
    if (id === DAILY_BOSS_ID || dailyKindOf(id)) { this.questDailyClaim(p, id, now); return; }   // เควสประจำวัน (ไม่อยู่ใน QUESTS)
    const q = id ? QUESTS[id] : undefined;
    if (!q) { this.questErr(p, id, "BAD_REQUEST"); return; }
    if (p.quests.done.includes(id)) { this.questErr(p, id, "ALREADY_CLAIMED"); return; }   // กดซ้ำ/สองแท็บ: ไม่ให้รางวัลซ้ำ
    if (!this.questRate(p, now)) { this.questErr(p, id, "RATE_LIMITED"); return; }
    if (!(id in p.quests.active) || !remoteClaimable(q)) { this.questErr(p, id, "BAD_REQUEST"); return; }
    if (!isComplete(q, p.quests, (i) => p.inv.get(i) ?? 0)) { this.questErr(p, id, "NOT_COMPLETE"); return; }
    if (wouldOverflow(p.inv, q.reward.items, this.invLimit)) { this.questErr(p, id, "INVENTORY_FULL"); return; }   // ไม่เสียเควส/รางวัล: คงสถานะ "ทำเสร็จ รอรับ"
    this.completeQuest(p, id, true);
  }

  /** บอสโดนผู้เล่นตี: จำไว้ให้ได้นับเควสล่ามอนตอนบอสตาย (มอนทั่วไปนับเฉพาะคนตีปิดเหมือนเดิม) */
  private markHit(m: Mob, p: Player) { if (MOBS[m.type]?.boss) (m.hitBy ??= new Set()).add(p.userId); }

  /** ฆ่ามอน: นับให้เควสล่ามอนที่รับอยู่ */
  private countKill(p: Player, type: string) {
    let changed = false;
    for (const [id, n] of Object.entries(p.quests.active)) {
      const q = QUESTS[id];
      if (q.type !== "kill" || q.target !== type || n >= q.count) continue;
      p.quests.active[id] = n + 1;
      changed = true;
      this.send(p, { t: "notice", text: `${q.name} ${n + 1}/${q.count}` });
      this.questProgress(p, id);
    }
    if (changed) this.send(p, { t: "quests", log: p.quests });
  }

  // ---------- บอสดันเจี้ยน (สกิลบอส · server/src/bossFight.ts) ----------

  /** ตัวคูณเลือดบอสดันเจี้ยน: เข้าคนเดียว (โซโล่ / ปาร์ตี้คนเดียว) = DUNGEON_SOLO_HP_MUL · ปาร์ตี้ 2 คนขึ้นไป/ไม่ใช่ดันเจี้ยน = 1 */
  private dgHpMul(): number { return this.dungeon && this.dungeon.members.length <= 1 ? DUNGEON_SOLO_HP_MUL : 1; }

  private bossFightOf(m: Mob): BossFight {
    let f = this.bossFights.get(m.id);
    if (!f) {
      f = newBossFight({
        broadcast: (msg) => this.broadcast(msg),
        targets: () => this.bossTargets(Date.now()),
        hurt: (id, dmg, cause, now) => this.bossHurt(id, dmg, cause, now, m),
        setBossHp: (hp, maxHp) => { m.hp = hp; m.maxHp = maxHp; if (this.dungeon && MOBS[m.type]?.bossFight) this.dungeon.prevHp = hp; if (this.wb?.bossId === m.id) this.wb.hp = hp; this.broadcast({ t: "mob_hp", id: m.id, hp }); },   // บอสโลก: ฐานนับดาเมจ (wbCountDamage) ตามเลือดที่คืน ไม่งั้นตีแรกหลังคืนเลือดได้ค่าติดลบ · ดันเจี้ยน: dg.prevHp เช่นกัน (คืนจากพระคุ้มกาย/อมตะ/ฮีล)
        restored: (n, expiry) => { if (n > 0 && this.wb?.bossId === m.id) { if (expiry) this.wb.restoreE = (this.wb.restoreE ?? 0) + n; else this.wb.restore = (this.wb.restore ?? 0) + n; } },   // บอสโลก: ส่งเลือดที่คืนให้ตัวกลาง (เดิมหาย = โล่/ฮีลไม่มีผล)
        hpMul: () => this.dgHpMul(),
        aggro: () => {   // บอสโลก: เล็งคนที่ทำดาเมจสูงสุดที่ยังอยู่ในลาน
          const top = [...(this.wb?.dmg.entries() ?? this.dungeon?.dmg.entries() ?? [])].sort((a, b) => b[1].dmg - a[1].dmg).find(([uid]) => [...this.players.values()].some((q) => q.userId === uid && !q.dead));   // ดันเจี้ยน (ปู่ร้อยพระ ฟาดไม้เท้า/สาดน้ำมนต์/เป่ามนต์): เล็งคนทำดาเมจสูงสุด
          return top ? [...this.players.values()].find((q) => q.userId === top[0])?.id ?? null : null;
        },
        walk: (x, y) => this.map.isWalkable(Math.floor(x / TILE), Math.floor(y / TILE)),
        // ---- ปู่ร้อยพระ ----
        status: (id, fx, now) => { const q = this.players.get(id); if (q && !q.dead) { const s = PUROI_FX[fx]; if (s) this.applyFx(q, { kind: s.kind, src: `puroi:${fx}`, durationMs: s.ms, power: s.kind === "poison" ? Math.max(1, Math.round((q.maxHp * s.power) / 100)) : s.power, by: m.id }, now); } },
        knock: (id, fx, fy, tiles, now) => { const q = this.players.get(id); return q && !q.dead ? this.knockPlayer(q, fx, fy, tiles, now) : false; },
        moveBoss: (x, y, ms) => {
          const cx = Math.floor(x / TILE), cy = Math.floor(y / TILE);
          if (!this.map.isWalkable(cx, cy) || (cx === m.x && cy === m.y)) return;
          const from = { x: m.x, y: m.y }; m.x = cx; m.y = cy; m.path = [];
          this.broadcast({ t: "move", id: m.id, from, path: [{ x: cx, y: cy }], moveMs: ms });
        },
        spawnMinions: (kind, pts, o, now) => this.spawnMinions(m, kind, pts, o, now),
        // ---- พญาชาละวัน: เดินไล่แบบมอนบนกริดหดขอบ 1 ช่อง (ตัวบอสใหญ่) ----
        walkTo: (tx, ty, ms, now) => this.bossWalkTo(m, tx, ty, ms, now),
        stopBoss: (now) => { if (m.path.length) this.setPath(m, [], now); },
        bossWalk: (x, y) => this.bossCellOk(Math.floor(x / TILE), Math.floor(y / TILE)),
        pull: (id, x, y, tiles, now) => {   // ม้วนมรณะ: ผลักออกจากจุดสะท้อน = ดึงเข้าหา (x,y) · ไม่เกินระยะถึงตัวบอส
          const q = this.players.get(id); if (!q || q.dead) return;
          const px = q.x * TILE + TILE / 2, py = q.y * TILE + TILE / 2, n = Math.min(tiles, Math.max(0, Math.round(Math.hypot(px - x, py - y) / TILE) - 2));
          if (n > 0) this.knockPlayer(q, 2 * px - x, 2 * py - y, n, now);
        },
        drag: (id, x, y, now) => { const q = this.players.get(id); if (q && !q.dead) this.bossDrag(q, x, y, now); },   // พญามกรบัว วังน้ำวน
        minionsAlive: (ids) => ids.filter((id) => this.mobs.get(id)?.alive).length,
        killMinions: (ids) => { for (const id of ids) { const x = this.mobs.get(id); if (x) this.minionDie(x); } },
        killBoss: (now) => {   // ระดับง่ายตายที่ 30%: ฆ่าจริงโดยให้เครดิตคนทำดาเมจสูงสุดที่ยังอยู่ (เส้นทางเดียวกับตีตาย)
          const top = [...(this.dungeon?.dmg.entries() ?? [])].sort((a, b) => b[1].dmg - a[1].dmg).map(([u]) => [...this.players.values()].find((q) => q.userId === u && !q.dead)).find(Boolean)
            ?? [...this.players.values()].find((q) => !q.dead) ?? [...this.players.values()][0];
          if (!top || !m.alive) return;
          m.hp = 0; this.broadcast({ t: "mob_hp", id: m.id, hp: 0 });
          this.killMob(m, top, now);
        },
      }, MOBS[m.type].name, bossCfgFor(m.type));   // ชุดสกิลตามชนิดบอส (มายา / เสือ 4 ระดับ / บอสโลก) · เดิมไม่ส่ง = บอสเสือได้ชุดมายา
      this.bossFights.set(m.id, f);
    }
    return f;
  }

  private bossTick(m: Mob, now: number) { this.bossFightOf(m).tick(m, now); }
  /** กริดบอสชาละวัน: ช่องเดินได้ที่รอบ 8 ช่องเดินได้หมด (หดขอบลาน 1 ช่อง · สเปก pathing.bossGrid) */
  private bossCellOk(x: number, y: number): boolean {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!this.map.isWalkable(x + dx, y + dy)) return false;
    return true;
  }
  /** ชาละวันเดินไปหาช่อง (tx,ty): A* 8 ทิศบนกริดบอส ห้ามตัดมุม · ถึงระยะ 1 ช่องพอ · ตั้งเส้นทางแบบมอน (ตำแหน่ง server เดินทีละช่อง) · คืน false = ไปไม่ได้/ถึงแล้ว */
  private bossWalkTo(m: Mob, tx: number, ty: number, msPerTile: number, now: number): boolean {
    const grid = { W: this.map.W, isWalkable: (x: number, y: number) => this.bossCellOk(x, y) } as unknown as GameMap;
    const path = findPath(grid, m.x, m.y, (x, y) => Math.max(Math.abs(x - tx), Math.abs(y - ty)) <= 1, (x, y) => Math.max(Math.abs(x - tx), Math.abs(y - ty)), 2500);
    if (!path || !path.length) { if (m.path.length) this.setPath(m, [], now); return false; }
    const step = path.slice(0, 6);   // คำนวณใหม่ทุก 0.3 วิอยู่แล้ว: ส่งทีละไม่กี่ช่อง (ไม่ค้างทางเก่านาน)
    if (STATUS_EFFECTS_ENABLED && m.fx?.length) msPerTile = slowedMs(msPerTile, modsOf(m.fx, now).slowPct);   // ติดช้าจากผู้เล่น (อาวุธ/ยันต์/สกิล) มีผลกับความเร็วไล่ (เดิมถูกทับทุก 0.3 วิ)
    if (m.moveMs === msPerTile && m.path.length && m.path[m.path.length - 1].x === step[step.length - 1].x && m.path[m.path.length - 1].y === step[step.length - 1].y) return true;   // ทางเดิม: ไม่ส่งซ้ำ
    m.moveMs = msPerTile;
    this.setPath(m, step, now);
    return true;
  }

  /** ลูกน้องบอสตาย/หมดเวลา: ลบออกจากห้องทันที (ไม่เกิดใหม่ · ผู้เล่นที่เล็งอยู่ปล่อยเป้า) */
  private minionDie(m: Mob) {
    if (!this.mobs.has(m.id)) return;
    this.clearMobElem(m);
    if (STATUS_EFFECTS_ENABLED) this.clearFx(m, true);
    m.alive = false; m.path = []; m.aggro = null; m.respawnAt = Infinity;
    this.mobs.delete(m.id); this.minionUntil.delete(m.id);
    for (const p of this.players.values()) if (p.target === m.id) { p.target = null; if (p.skill) p.skill = null; }
    this.broadcast({ t: "die", id: m.id });
  }
  /** เรียกลูกน้องที่จุด px (ช่องเดินไม่ได้ = ช่องใกล้สุดที่เดินได้รอบ ๆ · หาไม่ได้ = ข้าม) · ผีพรายเล็งผู้เล่นสุ่ม */
  private spawnMinions(boss: Mob, kind: "ghost" | "amulet" | "croc", pts: { x: number; y: number }[], o: { hp?: number; lifeMs?: number }, now: number): string[] {
    const tier = boss.type.replace(/^(puroi|chalawan)_boss_/, ""), out: string[] = [];
    const alive = [...this.players.values()].filter((q) => !q.dead);
    const low = alive.reduce<Player | null>((a, q) => (!a || q.hp / Math.max(1, q.maxHp) < a.hp / Math.max(1, a.maxHp) ? q : a), null);   // ลูกจระเข้: ไล่คนเลือด % ต่ำสุด
    const off = Math.floor(Math.random() * Math.max(1, alive.length));
    pts.slice(0, 8).forEach((pt, i) => {
      const type = kind === "croc" ? `chalawan_croc_${tier}` : kind === "ghost" ? `puroi_ghost_${tier}` : `puroi_amulet_${PUROI_AMULET_COLORS[i % PUROI_AMULET_COLORS.length]}`;
      const def = MOBS[type];
      if (!def) return;
      let c: Cell | null = null;
      const cx = Math.floor(pt.x / TILE), cy = Math.floor(pt.y / TILE);
      for (let r = 0; r <= 2 && !c; r++) for (let dy = -r; dy <= r && !c; dy++) for (let dx = -r; dx <= r && !c; dx++) if (this.map.isWalkable(cx + dx, cy + dy) && !(cx + dx === boss.x && cy + dy === boss.y)) c = { x: cx + dx, y: cy + dy };
      if (!c) return;
      const id = "pm" + ++this.minionSeq, hp = Math.max(1, Math.round(o.hp ?? def.maxHp));
      const tgt = kind === "croc" ? low : kind === "ghost" && alive.length ? alive[(off + i) % alive.length] : null;   // ผีเปรต: ไล่ผู้เล่นคนละคน (คนน้อยกว่าผี = วนซ้ำ)
      const m: Mob = { id, kind: "mob", type, name: def.name, x: c.x, y: c.y, hp, maxHp: hp, moveMs: def.moveMs, path: [], nextStepAt: 0,
        alive: true, respawnAt: Infinity, nextWanderAt: now + 600, aggro: tgt?.id ?? null, aggroFrom: tgt ? { x: c.x, y: c.y } : null, nextAttackAt: now + 800, chaseKey: null, elem: newElemState(), auraRefreshed: new Set() };
      this.mobs.set(id, m);
      this.minionUntil.set(id, o.lifeMs ? now + o.lifeMs : Infinity);
      this.broadcast({ t: "spawn", e: this.view(m) });
      out.push(id);
    });
    return out;
  }
  /** ผลักผู้เล่นออกจากจุด (fx,fy) ทีละช่องตามทิศ · ชนช่องเดินไม่ได้ก่อนครบ = true (ดาเมจเพิ่ม) */
  private knockPlayer(p: Player, fx: number, fy: number, tiles: number, now: number): boolean {
    const px = p.x * TILE + TILE / 2, py = p.y * TILE + TILE / 2;
    let dx = px - fx, dy = py - fy;
    if (Math.hypot(dx, dy) < 1) { dx = 0; dy = 1; }
    const sx = Math.abs(dx) >= Math.abs(dy) * 0.41 ? Math.sign(dx) : 0, sy = Math.abs(dy) >= Math.abs(dx) * 0.41 ? Math.sign(dy) : 0;
    const path: Cell[] = [];
    let x = p.x, y = p.y, wall = false;
    for (let i = 0; i < tiles; i++) {
      const nx = x + sx, ny = y + sy;
      if (!this.map.isWalkable(nx, ny) || (sx && sy && (!this.map.isWalkable(x + sx, y) || !this.map.isWalkable(x, y + sy)))) { wall = true; break; }
      x = nx; y = ny; path.push({ x, y });
    }
    if (path.length) {
      p.path = []; p.moveWant = null; p.target = null; p.skill = null; p.pickup = null;
      const from = { x: p.x, y: p.y };
      p.x = x; p.y = y;
      this.broadcast({ t: "move", id: p.id, from, path, moveMs: 70 });
      p.nextStepAt = now;
    }
    return wall;
  }

  /** วังน้ำวน (พญามกรบัว): ขยับผู้เล่น 1 ช่องเข้าหา (x,y) · ช่องถัดไปเดินไม่ได้/ตัดมุมกำแพง = ไม่ขยับ · กำลังเดินอยู่ = เดินต่อไปปลายทางเดิมจากช่องใหม่ */
  private bossDrag(p: Player, x: number, y: number, now: number) {
    const px = p.x * TILE + TILE / 2, py = p.y * TILE + TILE / 2, dx = x - px, dy = y - py;
    if (Math.hypot(dx, dy) < TILE) return;
    const sx = Math.abs(dx) >= Math.abs(dy) * 0.41 ? Math.sign(dx) : 0, sy = Math.abs(dy) >= Math.abs(dx) * 0.41 ? Math.sign(dy) : 0;
    const nx = p.x + sx, ny = p.y + sy;
    if (!this.map.isWalkable(nx, ny) || (sx && sy && (!this.map.isWalkable(p.x + sx, p.y) || !this.map.isWalkable(p.x, p.y + sy)))) return;
    const dest = p.path.length ? p.path[p.path.length - 1] : null, from = { x: p.x, y: p.y };
    p.x = nx; p.y = ny; p.path = []; p.nextStepAt = now;
    this.broadcast({ t: "move", id: p.id, from, path: [{ x: nx, y: ny }], moveMs: 90 });
    if (dest && (dest.x !== nx || dest.y !== ny)) { const path = pathTo(this.map, nx, ny, dest.x, dest.y); if (path?.length) this.setPath(p, path, now); }
  }

  /** ผู้เล่นที่สกิลบอสโดนได้: ยังไม่สลบ/ไม่ได้กำลังวาป/พ้นช่วงป้องกันหลังฟื้น · ตำแหน่ง = ฝั่ง server (ช่องที่ยืนอยู่) */
  private bossTargets(now: number) {
    const out: BossTarget[] = [];
    for (const p of this.players.values()) {
      if (p.dead || p.warping || (DEATH_REVIVE_ENABLED && now < (p.graceUntil ?? 0))) continue;
      out.push({ id: p.id, px: p.x * TILE + TILE / 2, py: p.y * TILE + TILE / 2, hp: p.hp, maxHp: p.maxHp, cls: p.cls ?? null, skillAt: p.lastSkillAt ?? 0 });   // อาชีพ/ใช้สกิลล่าสุด: ชาละวันเล็งฮีลเลอร์ (ดำโคลน) · คนใช้สกิลล่าสุด (มงกุฎสาป)
    }
    return out;
  }

  private bossHurt(id: string, dmg: number, cause: string, now: number, boss?: Mob): number {
    const p = this.players.get(id);
    if (!p || p.dead) return 0;
    p.hurtAt = now;
    if (this.yanAvoid(p, now, false)) return p.hp;   // ยันต์ลวงตา/มหาอุด
    if (boss && isPuroiCfg(bossCfgFor(boss.type))) dmg = this.cardIn(p, dmg, false, MOBS[boss.type]?.element ?? null);   // ดันชาละวัน/ปู่ร้อยพระ: ต้านธาตุ (เซ็ต/พระ/การ์ด) ลดดาเมจสกิลบอสตามธาตุบอส (เดิมไม่มีผล · ตรวจพบ 2026-11-14)
    dmg = this.crystalIn(p, this.yanIn(p, Math.max(1, Math.round(dmg * this.bossInMul(p, boss ? MOBS[boss.type] : { bossFight: true })))), now);   // + โล่ผลึกศิลา   // พระเครื่อง: ลดดาเมจจากบอส (สกิลบอสดันเจี้ยน/บอสโลก) · ยันต์เกราะทอง/คชสาร
    p.hp = Math.max(0, p.hp - dmg);
    if (p.hp === 0) this.knockOut(p, cause, now); else { this.send(p, { t: "stats", self: this.stats(p) }); if (boss) this.yanReflect(p, boss, dmg, now, false); }   // ยันต์หนามทุเรียน: สะท้อนสกิลบอสดันเจี้ยน/บอสโลกด้วย (เดิมไม่สะท้อน)
    return p.hp;
  }

  // ---------- มอนตีกลับ ----------

  /** มอนตีก่อน (ผู้ใช้สั่ง 2026-10-19 · shared/aggroConfig.ts): ทุก 0.4 วิ มองหาผู้เล่นที่ใกล้ที่สุดในระยะ → เริ่มไล่/ตี · คืน true = เริ่มไล่ */
  private aggroScan(m: Mob, now: number): boolean {
    const guard = !!this.gs && m.type === GS_GUARD.mob;   // ศึก: ทหารยามไล่เฉพาะฝ่ายบุก ช่วงต่อสู้
    if (guard && !this.gs!.fighting) return false;
    const r = guard ? GS_GUARD_AGGRO : aggroRangeOf(this.map.id, MOBS[m.type]);
    if (!r || now < (m.scanAt ?? 0)) return false;
    m.scanAt = now + 400;
    let best: Player | null = null, bd = Infinity;
    for (const p of this.players.values()) {
      if (p.dead || p.warping || (DEATH_REVIVE_ENABLED && now < (p.graceUntil ?? 0))) continue;
      if (guard && this.gs!.sideOf(p.userId) !== "red") continue;
      const d = cheb(m.x, m.y, p.x, p.y);
      if (d <= r && d < bd) { bd = d; best = p; }
    }
    if (!best) return false;
    m.aggro = best.id;
    m.aggroFrom = { x: m.x, y: m.y };
    m.chaseKey = null;
    m.nextAttackAt = Math.max(m.nextAttackAt, now + MOB_ASPD_MS / 2);
    if (m.path.length) this.setPath(m, [], now);
    return true;
  }

  private updateAggro(m: Mob, now: number) {
    if (this.gs && m.type === GS_GUARD.mob && !this.gs.fighting) { this.dropAggro(m, now); return; }   // ศึกจบ/ยังไม่เริ่ม: ทหารยามเลิกไล่ (ไม่ตีต่อหลังจบ)
    const sm = this.summons.get(m.aggro!);
    if (sm) { this.mobVsSummon(m, sm, now); return; }   // มอนหันมาตีผีที่หมอผีเรียก
    const p = this.players.get(m.aggro!);
    const from = m.aggroFrom!;
    const lh = MOBS[m.type].lowHpRange;   // กระรอกทอง: เลือดต่ำปาผลทองจากระยะ
    const reach = lh && m.hp <= (MOBS[m.type].maxHp * lh.pct) / 100 ? lh.range : MOBS[m.type].range ?? MOB_RANGE;   // มอนตีไกล (ยักษ์ค้อนหอคอย 10 ช่อง): ยืนตีจากระยะ
    const leash = this.tower ? Infinity : Math.max(reach, this.dungeon ? MOB_CHASE_RANGE : chaseRangeOf(this.map.id, MOBS[m.type], MOB_CHASE_RANGE));   // หอคอย: รุมไล่ไม่จำกัดระยะ (spawnTowerWave)   // แมพ 6–10 = 6 ช่อง · แมพอื่น: ไล่ได้ไกลเท่าระยะมองเห็น (≥ MOB_CHASE_RANGE)
    // เป้าหมายออกจากแมพ / ฟื้นที่จุดเกิดแล้ว / หนีไกลเกินระยะไล่ → เลิกไล่ กลับไปเดินเล่น
    if (!p || p.dead || cheb(p.x, p.y, from.x, from.y) > leash || cheb(m.x, m.y, from.x, from.y) > leash) {
      this.dropAggro(m, now);
      return;
    }
    if (MOB_RAGE[m.type] && !m.rage) this.mobRageCheck(m, now);   // ร่างคลั่ง (ท้าวยักษ์ทอง)
    if (MOB_SUMMON[m.type] && this.mobSummonTick(m, now)) return;   // ทศกัณฐ์: เลือด 60% เรียกพลยักษ์ (ยืนนิ่งระหว่างเตือน)
    const rush = MOBS[m.type].rush, rd = cheb(m.x, m.y, p.x, p.y);   // คชสารอัสนี: เป้าห่าง 2–4 ช่อง + พร้อมชน = วิ่งเร็วเข้าชน
    if (m.rushing && now >= (m.rushUntil ?? 0)) this.endRush(m, now);   // พุ่งไม่ถึงในเวลา (เป้าหนี/อ้อมกำแพง): เลิกวิ่งเร็ว
    if (rush && !m.rushing && !m.cast && now >= (m.chargeAt ?? 0) && now >= (m.rushCdAt ?? 0) && rd >= rush.min && rd <= rush.max) {
      const s0 = this.stepCell(m), path = pathNear(this.map, s0.x, s0.y, p.x, p.y, 1);
      if (path?.length && path.length <= rush.max + 1) { m.rushing = true; m.rushUntil = now + 1500; m.rushCdAt = now + (MOBS[m.type].charge?.cdMs ?? 6000); m.moveMs = rush.moveMs; m.chaseKey = `${p.x},${p.y}`; this.repath(m, path, now); return; }   // ทางอ้อมไกล = ไม่พุ่ง
    }
    const bl = MOBS[m.type].blink;   // ปีศาจหงายหลัง: หายตัวแล้วโผล่หลังเป้า
    if (bl && now < (m.blinkUntil ?? 0)) return;   // กำลังหายตัว (ย้ายแล้ว รอโผล่)
    if (bl && !m.cast && now >= (m.blinkCdAt ?? 0) && rd >= 2 && rd <= bl.range && !(DEATH_REVIVE_ENABLED && now < (p.graceUntil ?? 0)) ) { if (this.mobBlink(m, p, bl.hideMs, now)) { m.blinkCdAt = now + bl.cdMs; return; } m.blinkCdAt = now + 1000; }   // หาช่องหลังเป้าไม่ได้: ลองใหม่อีก 1 วิ (ไม่หาเส้นทางทุกเฟรม)
    const kite = MOBS[m.type].kite;   // นักธนูเพลิง: ผู้เล่นเข้าใกล้ = ถอยหนีก่อนแล้วค่อยยิง
    if (kite && now < (m.fleeUntil ?? 0) && m.path.length) return;
    if (kite && cheb(m.x, m.y, p.x, p.y) <= kite && now >= (m.fleeUntil ?? 0) + 1500 && this.mobFlee(m, p, from, leash, now)) return;
    if (MOB_SKILLS[m.type] && this.mobCastStart(m, p, now)) return;   // บอสร่ายสกิลแรง ๆ แทนตีธรรมดา
    if (cheb(m.x, m.y, p.x, p.y) <= reach) {
      if (m.path.length) this.setPath(m, [], now);
      if (now >= m.nextAttackAt) this.mobAttack(m, p, now);
      return;
    }
    // ไม่อยู่ในระยะ → เดินไล่ (คำนวณใหม่เมื่อผู้เล่นย้ายช่อง)
    const key = `${p.x},${p.y}`;
    if (m.chaseKey !== key || m.path.length === 0) {
      m.chaseKey = key;
      const s = this.stepCell(m);
      const path = pathNear(this.map, s.x, s.y, p.x, p.y, reach);
      if (!path) { this.dropAggro(m, now); return; }
      this.repath(m, path, now);
    }
  }

  /** เริ่มร่ายสกิลบอส: มีเป้าในรัศมี + สกิลพร้อม (สุ่มจากที่พร้อม) → ยืนนิ่ง ส่ง mob_skill (ภาพ/วงเตือน) แล้วรอ windupMs ค่อยดาเมจ */
  private mobCastStart(m: Mob, p: Player, now: number): boolean {
    const list = MOB_SKILLS[m.type];
    if (!list || m.cast || p.dead) return false;
    if (m.skillFirstAt === undefined) m.skillFirstAt = now + MOB_SKILL_FIRST_MS;
    if (now < m.skillFirstAt || cheb(m.x, m.y, p.x, p.y) > mobSkillReach(m.type)) return false;
    const ready = list.filter((s) => now >= (m.skillAt?.[s.id] ?? 0) && cheb(m.x, m.y, p.x, p.y) <= (s.reach ?? s.radius));
    if (!ready.length) return false;
    const loop = MOB_SKILL_LOOP[m.type];
    let sk = ready[Math.floor(Math.random() * ready.length)];
    if (loop) {   // วนท่าตามลำดับ: ท่าถัดไปที่พร้อม (ข้ามท่าที่ติดคูลดาวน์/ไม่อยู่ในระยะ)
      const i0 = m.loopIdx ?? 0;
      for (let k = 0; k < loop.length; k++) { const s = ready.find((x) => x.id === loop[(i0 + k) % loop.length]); if (s) { sk = s; m.loopIdx = (i0 + k + 1) % loop.length; break; } }
    }
    (m.skillAt ??= {})[sk.id] = now + Math.round(sk.cooldownMs * (m.rage ? MOB_RAGE[m.type]?.cdMul ?? 1 : 1));   // ร่างคลั่ง: คูลดาวน์สั้นลง
    if (m.path.length) this.setPath(m, [], now);
    let tx = p.x, ty = p.y;
    if (sk.shape === "farline") for (const q of this.players.values()) if (!q.dead && !q.warping && cheb(m.x, m.y, q.x, q.y) <= (sk.reach ?? sk.len ?? 8) && cheb(m.x, m.y, q.x, q.y) > cheb(m.x, m.y, tx, ty)) { tx = q.x; ty = q.y; }   // จักรทอง: พุ่งไปทางคนที่ไกลสุด
    const dx = tx - m.x, dy = ty - m.y;   // สกิลเส้น: ล็อกตำแหน่งเป้าตอนเริ่มร่าย เส้นพุ่งผ่านเป้า (mobSkillLine)
    const areas = this.mobSkillAreas(m, p, sk);
    if (sk.pull) {   // วังวนคราส: ดูดผู้เล่นในระยะ pull เข้ามาข้างบอส (ยังมีเวลาเดินหนีออกจากวงก่อนระเบิด)
      const bx = m.x * TILE + TILE / 2, by = m.y * TILE + TILE / 2;
      for (const q of [...this.players.values()]) {
        if (q.dead || q.warping || (DEATH_REVIVE_ENABLED && now < (q.graceUntil ?? 0))) continue;
        const d = cheb(m.x, m.y, q.x, q.y);
        if (d <= 1 || d > sk.pull) continue;
        const qx = q.x * TILE + TILE / 2, qy = q.y * TILE + TILE / 2;
        this.knockPlayer(q, 2 * qx - bx, 2 * qy - by, d - 1, now);   // ผลักออกจากจุดสะท้อน = ดึงเข้าหาบอส
      }
    }
    let marks: string[] | undefined;
    if (sk.shape === "chain" && areas?.[0]) { const f = [...this.players.values()].find((q) => q.x === areas[0].x && q.y === areas[0].y && !q.dead && !q.warping && !(DEATH_REVIVE_ENABLED && now < (q.graceUntil ?? 0))); if (f) marks = [f.id]; }   // สายฟ้าโยงตัว: ล็อกคนเริ่ม (คนที่ขึ้นวงเตือน)
    if (sk.shape === "mark") {   // กรงอัสนี: ติดตัวผู้เล่น count คนในระยะ (สุ่ม · เป้าหลักก่อน)
      const pool = [...this.players.values()].filter((q) => q !== p && !q.dead && !q.warping && cheb(m.x, m.y, q.x, q.y) <= (sk.reach ?? 9)).sort(() => Math.random() - 0.5);
      marks = [p, ...pool].slice(0, sk.count ?? 1).map((q) => q.id);
    }
    m.cast = { skill: sk, at: now + sk.windupMs, endAt: now + sk.animMs, done: false, x: m.x, y: m.y, ...(sk.len || sk.shape === "cone" ? { dx, dy } : {}), ...(areas ? { areas } : {}), ...(marks ? { marks } : {}) };
    m.nextAttackAt = Math.max(m.nextAttackAt, now + sk.animMs + 400);
    console.info("[mob-skill]", this.room, m.type, sk.id, "เป้า", p.name, "ระยะ", cheb(m.x, m.y, p.x, p.y));
    this.broadcast({ t: "mob_skill", id: m.id, skill: sk.id, name: sk.name, anim: sk.anim, x: m.x, y: m.y, radius: sk.radius, windupMs: sk.windupMs, animMs: sk.animMs, ...(sk.len ? { dx, dy, len: sk.len } : {}), ...(areas ? { areas } : {}), ...(sk.shape === "cone" ? { cone: { dx, dy, range: sk.radius, angle: sk.angle ?? 90 } } : {}), ...(sk.burnMs ? { burnMs: sk.burnMs } : {}), ...(sk.hits && sk.hits > 1 ? { hits: sk.hits, hitGapMs: sk.hitGapMs ?? 0 } : {}), ...(marks ? { marks } : {}) });
    return true;
  }
  /** วงพื้นที่ของสกิล each/rand/far (null = วงรอบตัวบอส/เส้น/กรวย) · คิดตอนเริ่มร่าย แล้วล็อกไว้ */
  private mobSkillAreas(m: Mob, p: Player, sk: MobSkill): SkillArea[] | null {
    const reach = sk.reach ?? sk.radius;
    const near = [...this.players.values()].filter((q) => !q.dead && !q.warping && cheb(m.x, m.y, q.x, q.y) <= reach);
    if (sk.shape === "each") return (near.length ? near : [p]).map((q) => ({ x: q.x, y: q.y, r: sk.radius }));
    if (sk.shape === "chain") { const ok = near.filter((q) => !(DEATH_REVIVE_ENABLED && Date.now() < (q.graceUntil ?? 0))); const pool = ok.length ? ok : [p]; const f = pool.reduce((a, q) => (cheb(m.x, m.y, q.x, q.y) > cheb(m.x, m.y, a.x, a.y) ? q : a), pool[0]); return [{ x: f.x, y: f.y, r: 0 }]; }   // สายฟ้าโยงตัว: เตือนที่คนไกลสุด (จุดเริ่มโยง)
    if (sk.shape === "venom") {   // พิษเจ็ดเศียร: ลูกพิษ count ลูกเป็นพัด spread° ไปทางคนไกลสุด · ห่างบอส rangeMin–rangeMax (ตกช่องเดินไม่ได้ = ข้าม)
      const f = near.reduce((a, q) => (cheb(m.x, m.y, q.x, q.y) > cheb(m.x, m.y, a.x, a.y) ? q : a), p);
      const base = Math.atan2(f.y - m.y, f.x - m.x), n = sk.count ?? 7, sp = ((sk.spread ?? 120) * Math.PI) / 180, out: SkillArea[] = [];
      for (let i = 0; i < n; i++) {
        const a = base - sp / 2 + (n > 1 ? (sp * i) / (n - 1) : sp / 2), d = (sk.rangeMin ?? 4) + Math.random() * ((sk.rangeMax ?? 7) - (sk.rangeMin ?? 4));
        const x = Math.round(m.x + Math.cos(a) * d), y = Math.round(m.y + Math.sin(a) * d);
        if (this.map.isWalkable(x, y)) out.push({ x, y, r: sk.radius });
      }
      if (!out.length) out.push({ x: f.x, y: f.y, r: sk.radius });
      return out;
    }
    if (sk.shape === "safe") {   // ราหูอมจันทร์: วงแสงจันทร์ count วง สุ่มรอบบอส (ห่างบอส ≥2 · ห่างกัน ≥4 ช่อง) · ยืนในวง = รอด
      const out: SkillArea[] = [];
      const reachable = (x: number, y: number) => { const pa = pathTo(this.map, m.x, m.y, x, y); return !!pa && pa.length <= 9; };   // ไม่อยู่หลังกำแพง/อ้อมไกล (เดินถึงทันใน 3 วิ)
      for (let t = 0; out.length < (sk.count ?? 3) && t < 400; t++) {
        const x = m.x + Math.round((Math.random() * 2 - 1) * 6), y = m.y + Math.round((Math.random() * 2 - 1) * 6);
        if (this.map.isWalkable(x, y) && cheb(x, y, m.x, m.y) >= 2 && out.every((a) => cheb(a.x, a.y, x, y) >= 4) && reachable(x, y)) out.push({ x, y, r: sk.radius });
      }
      for (let t = 0; out.length < (sk.count ?? 3) && t < 200; t++) {   // ลานแคบ: ผ่อนเงื่อนไขระยะห่าง (ยังต้องมีครบ ไม่งั้นหลบไม่ได้)
        const x = m.x + Math.round((Math.random() * 2 - 1) * 6), y = m.y + Math.round((Math.random() * 2 - 1) * 6);
        if (this.map.isWalkable(x, y) && !out.some((a) => a.x === x && a.y === y) && reachable(x, y)) out.push({ x, y, r: sk.radius });
      }
      if (!out.length) out.push({ x: m.x, y: m.y, r: sk.radius });
      return out;
    }
    if (sk.shape === "far") { const f = near.reduce((a, q) => (cheb(m.x, m.y, q.x, q.y) > cheb(m.x, m.y, a.x, a.y) ? q : a), p); return [{ x: f.x, y: f.y, r: sk.radius }]; }
    if (sk.shape === "rand") {
      const out: SkillArea[] = [{ x: p.x, y: p.y, r: sk.radius }];
      for (let t = 0; out.length < (sk.count ?? 1) && t < 200; t++) {
        const x = m.x + Math.round((Math.random() * 2 - 1) * reach), y = m.y + Math.round((Math.random() * 2 - 1) * reach);
        if (this.map.isWalkable(x, y) && !out.some((a) => a.x === x && a.y === y)) out.push({ x, y, r: sk.radius });
      }
      return out;
    }
    return null;
  }
  /** หายตัวแล้วโผล่หลังเป้า (ฝั่งตรงข้ามกับที่มอนอยู่ · ช่องเดินได้รอบเป้าที่ "หลัง" ที่สุด) · ย้ายตำแหน่งทันที client ซ่อนภาพ hideMs แล้วโผล่ */
  private mobBlink(m: Mob, p: Player, hideMs: number, now: number): boolean {
    const vx = p.x - m.x, vy = p.y - m.y;
    const cells: Cell[] = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && this.map.isWalkable(p.x + dx, p.y + dy)) cells.push({ x: p.x + dx, y: p.y + dy });
    const dot = (c: Cell) => (c.x - p.x) * vx + (c.y - p.y) * vy;
    if (STATUS_EFFECTS_ENABLED && m.fx?.length && hasStatus(m.fx, "root", now)) return false;   // ติดตรึง: หายตัวไม่ได้
    const lim = (MOBS[m.type].blink?.range ?? 5) + 3;
    const dest = cells.filter((c) => dot(c) > 0).sort((a, b) => dot(b) - dot(a)).find((c) => { const pa = pathTo(this.map, m.x, m.y, c.x, c.y); return !!pa && pa.length <= lim; });   // ทะลุกำแพง/อ้อมไกล = ไม่หาย
    if (!dest) return false;
    const from = { x: m.x, y: m.y };
    if (m.path.length) this.setPath(m, [], now);
    m.x = dest.x; m.y = dest.y; m.path = []; m.chaseKey = null;
    m.blinkUntil = now + hideMs;
    m.nextAttackAt = Math.max(m.nextAttackAt, now + hideMs + 150);
    this.broadcast({ t: "mob_skill", id: m.id, skill: "blink", name: "", anim: "", x: from.x, y: from.y, radius: 0, windupMs: hideMs, animMs: hideMs, areas: [{ x: dest.x, y: dest.y, r: 0 }] });
    return true;
  }
  /** พระพายพิโรธ: ลมพัดดันผู้เล่นในระยะ 1 ช่องทุก everyMs ไปทางลม · เปลี่ยนทิศทุก changeMs (ส่งทิศให้ client วาดเส้นลม) */
  private mobRageWind(m: Mob, now: number) {
    const w = MOB_RAGE_WIND[m.type];
    m.windAt = now + w.everyMs;
    if (!m.windDir || now >= (m.windTurnAt ?? 0)) {
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].filter(([dx, dy]) => !m.windDir || dx !== m.windDir.dx || dy !== m.windDir.dy);
      const [dx, dy] = dirs[Math.floor(Math.random() * dirs.length)];
      m.windDir = { dx, dy }; m.windTurnAt = now + w.changeMs;
      this.broadcast({ t: "mob_skill", id: m.id, skill: "wind_dir", name: "", anim: "", x: m.x, y: m.y, radius: w.reach, windupMs: 0, animMs: w.changeMs, dx, dy });
    }
    const { dx, dy } = m.windDir;
    for (const q of [...this.players.values()]) {
      if (q.dead || q.warping || cheb(q.x, q.y, m.x, m.y) > w.reach || (DEATH_REVIVE_ENABLED && now < (q.graceUntil ?? 0))) continue;
      this.bossDrag(q, (q.x + dx * 3) * TILE + TILE / 2, (q.y + dy * 3) * TILE + TILE / 2, now);   // ดัน 1 ช่อง · เดินสวนลมได้ (ทางเดินเดิมคงอยู่)
    }
  }
  /** แช่ผู้เล่นเป็นรูปปั้น: มอนรูปปั้นเกิดทับช่องผู้เล่น (คนอื่นกดตีได้) + มึนเท่าเวลา */
  private statueStart(boss: Mob, q: Player, sk: MobSkill, now: number) {
    const def = MOBS.ice_statue; if (!def) return;
    if (this.applyFx(q, { kind: "stun", src: "mob:statue", durationMs: sk.statueMs!, by: boss.id }, now) === "ignored") return;   // ต้านสถานะ (การ์ด) = ไม่โดนสาป
    const id = "pm" + ++this.minionSeq;
    const st: Mob = { id, kind: "mob", type: "ice_statue", name: def.name, x: q.x, y: q.y, hp: def.maxHp, maxHp: def.maxHp, moveMs: def.moveMs, path: [], nextStepAt: 0,
      alive: true, respawnAt: Infinity, nextWanderAt: Infinity, aggro: null, aggroFrom: null, nextAttackAt: Infinity, chaseKey: null, elem: newElemState(), auraRefreshed: new Set() };
    this.mobs.set(id, st); this.minionUntil.set(id, Infinity); (boss.minionIds ??= []).push(id);
    this.broadcast({ t: "spawn", e: this.view(st) });
    if (q.path.length) this.setPath(q, [], now);
    const need = sk.statueHits ?? 5;
    this.statues.push({ mob: boss.id, sid: id, pid: q.id, until: now + sk.statueMs!, hits: 0, need, mult: sk.mult, shown: 0, x: q.x, y: q.y });
    this.broadcast({ t: "mob_skill", id: id, skill: "statue_hits", name: "", anim: "", x: q.x, y: q.y, radius: need, windupMs: 0, animMs: sk.statueMs!, hits: 0 });
  }
  /** รูปปั้น: นับการตี (เลือดลด = 1 ครั้ง แล้วเติมคืน) · ครบ = แตกก่อน · หมดเวลา = แตกเอง */
  private statueTick(now: number) {
    for (const s of [...this.statues]) {
      const st = this.mobs.get(s.sid), q = this.players.get(s.pid);
      if (!st || !q || q.dead) { this.statueEnd(s, 0, now); continue; }
      if (st.fx?.length) this.clearFx(st, true);   // รูปปั้นไม่ติดพิษ/ไฟ (ไม่นับเป็นครั้งตี)
      this.clearMobElem(st);   // ไฟธาตุ/แช่แข็งธาตุ ไม่ติดรูปปั้น
      if (st.hp < st.maxHp) { st.hp = st.maxHp; this.broadcast({ t: "mob_hp", id: st.id, hp: st.hp }); }
      if (s.hits !== s.shown) { s.shown = s.hits; this.broadcast({ t: "mob_skill", id: st.id, skill: "statue_hits", name: "", anim: "", x: st.x, y: st.y, radius: s.need, windupMs: 0, animMs: Math.max(0, s.until - now), hits: Math.min(s.hits, s.need) }); }
      if (s.hits >= s.need) this.statueEnd(s, s.mult, now);   // เพื่อนตีแตกทัน: โดนแค่ 100%
      else if (now >= s.until) this.statueEnd(s, s.mult * 2, now);   // แตกเอง: 200%
    }
  }
  private statueEnd(s: { mob: string; sid: string; pid: string; x: number; y: number }, mult: number, now: number) {
    this.statues = this.statues.filter((x) => x !== s);
    const st = this.mobs.get(s.sid), q = this.players.get(s.pid), boss = this.mobs.get(s.mob);
    this.broadcast({ t: "mob_skill", id: s.sid, skill: "statue_break", name: "", anim: "", x: st?.x ?? s.x, y: st?.y ?? s.y, radius: 1, windupMs: 0, animMs: 0 });   // เสมอ (ลบตัวนับบนจอ)
    if (st) this.minionDie(st);
    if (boss?.minionIds) boss.minionIds = boss.minionIds.filter((id) => id !== s.sid);
    if (q && q.fx?.length) { let ch = false; for (const f of q.fx) if (f.kind === "stun" && f.src === "mob:statue" && f.until > now) { f.until = now; ch = true; } if (ch) this.fxChanged(q, now); }   // ปล่อยตัว
    if (q && !q.dead && mult > 0 && boss?.alive) this.mobAoeHit(boss, q, mult, now);
  }
  /** พายุหมุนไล่ล่า: เคลื่อนเข้าหาเป้าคนละคน · ตีคนที่อยู่ห่างไม่เกิน 1 ช่อง (ซ้ำคนเดิมได้ทุก 1 วิ) + ลอย (มึน) · ส่งตำแหน่งทุก 250ms */
  private tornadoTick(now: number) {
    const live = this.tornados.filter((t) => now < t.until && this.mobs.get(t.mob)?.alive);
    if (!live.length && this.tornadoHitAt.size) this.tornadoHitAt.clear();
    const ended = this.tornados.length !== live.length;
    this.tornados = live;
    const byMob = new Map<string, typeof live>();
    for (const t of live) {
      const dt = Math.min(0.5, (now - t.last) / 1000); t.last = now;
      const p = this.players.get(t.pid);
      if (p && !p.dead && !p.warping) {
        const vx = p.x - t.x, vy = p.y - t.y, d = Math.hypot(vx, vy);
        if (d > 0.05) { const st = Math.min(d, t.speed * dt); t.x += (vx / d) * st; t.y += (vy / d) * st; }
      }
      const m = this.mobs.get(t.mob)!;
      for (const q of [...this.players.values()]) {
        const hk = `${t.mob}:${q.id}`;
        if (q.dead || q.warping || Math.max(Math.abs(q.x - t.x), Math.abs(q.y - t.y)) > 1.01 || now < (this.tornadoHitAt.get(hk) ?? 0)) continue;
        if (DEATH_REVIVE_ENABLED && now < (q.graceUntil ?? 0)) continue;
        this.tornadoHitAt.set(hk, now + t.airMs + 1000);   // ลง 1 วิแล้วมีเวลาหนีอีก 1 วิก่อนโดนซ้ำ (ทุกลูกรวมกัน)
        if (this.mobAoeHit(m, q, t.mult, now) && !q.dead && q.hp > 0) this.applyFx(q, { kind: "stun", src: `mob:${m.type}:air`, durationMs: t.airMs, by: m.id }, now);   // ลอยขึ้น: ทำอะไรไม่ได้
      }
      (byMob.get(t.mob) ?? byMob.set(t.mob, []).get(t.mob)!).push(t);
    }
    if (now - this.tornadoSentAt >= 250 || ended) {
      this.tornadoSentAt = now;
      for (const [mid, ts] of byMob) { const m = this.mobs.get(mid)!; this.broadcast({ t: "mob_skill", id: mid, skill: "tornado_pos", name: "", anim: "", x: m.x, y: m.y, radius: 1, windupMs: 0, animMs: 300, areas: ts.map((t) => ({ x: Math.round(t.x * 100) / 100, y: Math.round(t.y * 100) / 100, r: 1 })) }); }
      if (ended) for (const mid of new Set([...this.mobs.keys()].filter((id) => !byMob.has(id) && MOB_SKILLS[this.mobs.get(id)!.type]?.some((s) => s.shape === "tornado")))) { const m = this.mobs.get(mid)!; this.broadcast({ t: "mob_skill", id: mid, skill: "tornado_end", name: "", anim: "", x: m.x, y: m.y, radius: 0, windupMs: 0, animMs: 0 }); }
    }
  }
  /** แทงที่ 2 ของมอนแทงคู่: เป้ายังอยู่ใกล้ = แทงอีกครั้ง (หลบได้ตาม FLEE) */
  private stabTick(now: number) {
    const due = this.stabs.filter((x) => now >= x.at);
    if (!due.length) return;
    this.stabs = this.stabs.filter((x) => now < x.at);
    for (const z of due) {
      if (z.aoe) {   // กังหันอสูร: หมุนฟัน ทุกคนในรัศมีรอบตัว (หลบได้ทีละครั้ง)
        const m = this.mobs.get(z.mob);
        if (!m?.alive || m.elem.frozenUntil > now || (STATUS_EFFECTS_ENABLED && m.fx?.length && isStunned(m.fx, now))) continue;
        for (const q of [...this.players.values()]) { if (!m.alive) break; if (!q.dead && !q.warping && cheb(m.x, m.y, q.x, q.y) <= z.aoe && !(DEATH_REVIVE_ENABLED && now < (q.graceUntil ?? 0))) this.mobAttack(m, q, now, true, z.mult); }   // ตายจากหนามสะท้อนกลางรอบ = หยุด
        continue;
      }
      const m = this.mobs.get(z.mob), p = this.players.get(z.pid);
      if (!m?.alive || !p || p.dead || p.warping || m.aggro !== p.id || cheb(m.x, m.y, p.x, p.y) > (MOBS[m.type].range ?? MOB_RANGE) + 1) continue;
      if (DEATH_REVIVE_ENABLED && now < (p.graceUntil ?? 0)) continue;
      if (m.elem.frozenUntil > now || (STATUS_EFFECTS_ENABLED && m.fx?.length && isStunned(m.fx, now))) continue;   // แช่แข็ง/มึนระหว่างแทง: แทงที่ 2 ไม่มา
      this.mobAttack(m, p, now, true);   // หลบ/ยันต์/การ์ด/สะท้อน/ลาวา เหมือนตีปกติ
    }
  }
  /** ร่างคลั่งรามสูร: เตือนฟ้าผ่า count จุด (ลงที่ผู้เล่นในระยะก่อน ที่เหลือสุ่มรอบบอส) แล้วลงหลัง warnMs */
  private mobRageStrike(m: Mob, now: number) {
    const st = MOB_RAGE_STRIKE[m.type];
    m.strikeAt = now + st.everyMs;
    const pts: SkillArea[] = [];
    const near = [...this.players.values()].filter((q) => !q.dead && !q.warping && cheb(q.x, q.y, m.x, m.y) <= 10).sort(() => Math.random() - 0.5);
    for (const q of near) { if (pts.length >= st.count) break; pts.push({ x: q.x, y: q.y, r: st.radius }); }
    for (let t = 0; pts.length < st.count && t < 60; t++) { const x = m.x + Math.round((Math.random() * 2 - 1) * 7), y = m.y + Math.round((Math.random() * 2 - 1) * 7); if (this.map.isWalkable(x, y)) pts.push({ x, y, r: st.radius }); }
    if (!pts.length) return;
    this.strikes.push({ mob: m.id, areas: pts, at: now + st.warnMs, mult: st.mult });
    this.broadcast({ t: "mob_skill", id: m.id, skill: st.skill ?? "rage_bolt", name: "", anim: "", x: m.x, y: m.y, radius: st.radius, windupMs: st.warnMs, animMs: st.warnMs + 300, areas: pts });
  }
  /** เลิกพุ่งชน: คืนความเร็วเดินปกติ (รวมผลช้าที่ติดอยู่) */
  private endRush(m: Mob, now: number) {
    if (!m.rushing) return;
    m.rushing = false; m.rushUntil = undefined;
    m.moveMs = slowedMs(MOBS[m.type].moveMs, STATUS_EFFECTS_ENABLED && m.fx?.length ? modsOf(m.fx, now).slowPct : undefined);
    if (m.path.length && m.alive) this.broadcast({ t: "move", id: m.id, from: { x: m.x, y: m.y }, path: m.path, moveMs: m.moveMs });   // client เดินช้าลงตาม (ไม่ดึงกลับ)
  }
  /** ถอยหนีจากผู้เล่น: ช่องเดินได้ในวง 3–4 ช่องที่ไกลจากผู้เล่นที่สุด (ไม่ออกนอกระยะไล่) · หาไม่ได้ = ยืนยิงต่อ */
  private mobFlee(m: Mob, p: Player, from: Cell, leash: number, now: number): boolean {
    let best: Cell | null = null, bd = cheb(m.x, m.y, p.x, p.y);
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 3) continue;
      const x = m.x + dx, y = m.y + dy, d = cheb(x, y, p.x, p.y);
      if (d > bd && this.map.isWalkable(x, y) && cheb(x, y, from.x, from.y) < leash) { bd = d; best = { x, y }; }
    }
    if (!best) return false;
    const s = this.stepCell(m), path = pathTo(this.map, s.x, s.y, best.x, best.y);
    if (!path?.length || path.length > 7) return false;
    m.fleeUntil = now + 1200; m.chaseKey = null;
    this.repath(m, path, now);
    return true;
  }
  /** เรียกลูกน้อง (MOB_SUMMON): เลือดถึงเกณฑ์ครั้งแรก → เตือนที่จุดเกิด windupMs (ยืนนิ่ง) แล้วเกิด · คืน true = ยังอยู่ในช่วงเรียก */
  private mobSummonTick(m: Mob, now: number): boolean {
    const sm = MOB_SUMMON[m.type];
    if (m.summonAt !== undefined) {
      if (now < m.summonAt) return true;
      m.summonAt = undefined;
      const def = MOBS[sm.type], tgt = [...this.players.values()].filter((q) => !q.dead && cheb(q.x, q.y, m.x, m.y) <= 10);
      m.minionIds = (m.minionIds ?? []).filter((id) => this.mobs.get(id)?.alive);
      if (def) (m.summonPts ?? []).forEach((c, i) => {
        const id = "pm" + ++this.minionSeq, q = tgt.length ? tgt[i % tgt.length] : null;
        const x: Mob = { id, kind: "mob", type: sm.type, name: def.name, x: c.x, y: c.y, hp: def.maxHp, maxHp: def.maxHp, moveMs: def.moveMs, path: [], nextStepAt: 0,
          alive: true, respawnAt: Infinity, nextWanderAt: now + 600, aggro: q?.id ?? null, aggroFrom: q ? { x: c.x, y: c.y } : null, nextAttackAt: now + 800, chaseKey: null, elem: newElemState(), auraRefreshed: new Set() };
        this.mobs.set(id, x); this.minionUntil.set(id, Infinity); m.minionIds!.push(id);
        this.broadcast({ t: "spawn", e: this.view(x) });
      });
      m.summonPts = undefined;
      return false;
    }
    if (m.summoned || m.cast || m.hp > (m.maxHp * sm.hpPct) / 100) return false;   // maxHp จริง (ช่อง PK เลือดคูณ)
    m.summoned = true;
    const pts: Cell[] = [];
    for (const [dx, dy] of [[-2, -1], [2, -1], [-2, 2], [2, 2], [0, -3], [0, 3], [-3, 0], [3, 0]]) {
      if (pts.length >= sm.count) break;
      const x = m.x + dx, y = m.y + dy;
      if (this.map.isWalkable(x, y)) pts.push({ x, y });
    }
    m.summonPts = pts; m.summonAt = now + sm.windupMs;
    if (m.path.length) this.setPath(m, [], now);
    m.nextAttackAt = Math.max(m.nextAttackAt, m.summonAt + 400);
    console.info("[mob-summon]", this.room, m.type, pts.length);
    this.broadcast({ t: "mob_skill", id: m.id, skill: "summon", name: sm.name, anim: sm.anim, x: m.x, y: m.y, radius: 0, windupMs: sm.windupMs, animMs: sm.windupMs + 300, areas: pts.map((c) => ({ x: c.x, y: c.y, r: 0 })), summon: true });
    return true;
  }
  /** ร่างคลั่ง: เลือดถึงเกณฑ์ครั้งแรก → ติดธง rage (ATK/ความเร็วตี/คูลดาวน์ ใน mobAttack/mobCastStart/mobCastTick) + ข้อความให้ client เล่นท่า/ออร่า */
  private mobRageCheck(m: Mob, now: number) {
    const r = MOB_RAGE[m.type], def = MOBS[m.type];
    if (!r || m.rage || m.hp > (m.maxHp * r.hpPct) / 100) return;   // maxHp จริง (ช่อง PK เลือดคูณ)
    void def;
    m.rage = true;
    console.info("[mob-rage]", this.room, m.type, m.hp);
    this.broadcast({ t: "mob_skill", id: m.id, skill: "rage", name: r.name, anim: r.anim, x: m.x, y: m.y, radius: 0, windupMs: 0, animMs: 1125, rage: true });
    void now;
  }

  /** จังหวะดาเมจของสกิลบอส: ทุกคนที่ยังอยู่ในวง (ตำแหน่งตอนนี้ ไม่ใช่ตอนเริ่มร่าย) โดนพร้อมกัน แล้วจบท่า */
  private mobCastTick(m: Mob, now: number) {
    const c = m.cast;
    if (!c) return;
    if (c.skill.pullRate && !c.done && now < c.at && m.alive && now >= (c.pullAt ?? 0)) {   // วังวนดูดกลืน: ดูดเข้าหาบอสระหว่างเตือน (เดินสวนได้แต่ช้าลง)
      c.pullAt = now + Math.round(1000 / c.skill.pullRate);
      for (const q of [...this.players.values()]) if (!q.dead && !q.warping && cheb(c.x, c.y, q.x, q.y) <= (c.skill.reach ?? 10) && cheb(c.x, c.y, q.x, q.y) > 1 && !(DEATH_REVIVE_ENABLED && now < (q.graceUntil ?? 0))) this.bossDrag(q, c.x * TILE + TILE / 2, c.y * TILE + TILE / 2, now);
    }
    const nHits = Math.max(1, c.skill.hits ?? 1), gap = c.skill.hitGapMs ?? 0;
    while (!c.done && m.alive && now >= c.at + (c.hitN ?? 0) * gap) {   // ตีหลายครั้ง (พายุศาสตรา/จักรทองไป-กลับ): คนที่ยังอยู่ในพื้นที่ตอนแต่ละจังหวะโดน
      c.hitN = (c.hitN ?? 0) + 1;
      if (c.hitN >= nHits) c.done = true;
      let chainIds: Set<string> | null = null;
      if (c.skill.shape === "chain") {   // สายฟ้าโยงตัว: ผ่าคนไกลสุดในระยะ แล้วโยงไปคนใกล้สุดภายใน jump ช่อง (ยังไม่โดน) สูงสุด count คน · ยืนห่างกัน = ไม่โดนต่อ
        const alive = [...this.players.values()].filter((q) => !q.dead && !q.warping && !(DEATH_REVIVE_ENABLED && now < (q.graceUntil ?? 0)) && cheb(c.x, c.y, q.x, q.y) <= (c.skill.reach ?? 9));
        const order: Player[] = [];
        let cur: Player | null = alive.find((q) => q.id === c.marks?.[0]) ?? alive.reduce<Player | null>((a, q) => (!a || cheb(c.x, c.y, q.x, q.y) > cheb(c.x, c.y, a.x, a.y) ? q : a), null);   // คนที่ขึ้นวงเตือน · หาไม่เจอ (ออก/ตาย) = คนไกลสุดตอนนี้
        while (cur && order.length < (c.skill.count ?? 4)) {
          order.push(cur);
          const from = cur;
          cur = alive.filter((q) => !order.includes(q) && cheb(from.x, from.y, q.x, q.y) <= (c.skill.jump ?? 3)).reduce<Player | null>((a, q) => (!a || cheb(from.x, from.y, q.x, q.y) < cheb(from.x, from.y, a.x, a.y) ? q : a), null);
        }
        chainIds = new Set(order.map((q) => q.id));
        if (order.length) this.broadcast({ t: "mob_skill", id: m.id, skill: "chain_hit", name: "", anim: "", x: c.x, y: c.y, radius: 0, windupMs: 0, animMs: 0, areas: order.map((q) => ({ x: q.x, y: q.y, r: 0 })) });
      }
      if (c.skill.shape === "mark" && !c.skill.statueMs && !c.skill.markRootMs) {   // กรงอัสนี: ระเบิดวงรอบตัวคนที่ถูกติด (ตำแหน่งตอนนี้) · โดนคนรอบข้างด้วย
        c.areas = (c.marks ?? []).map((id) => this.players.get(id)).filter((q): q is Player => !!q && !q.dead && !q.warping).map((q) => ({ x: q.x, y: q.y, r: c.skill.radius }));
        if (c.areas.length) this.broadcast({ t: "mob_skill", id: m.id, skill: "prison_boom", name: "", anim: "", x: c.x, y: c.y, radius: c.skill.radius, windupMs: 0, animMs: 0, areas: c.areas });
      }
      if (c.hitN === 1 && c.skill.burnMs) {   // พื้นไฟค้าง: ฝนเพลิง (วงที่ตก) · ขวานผ่าปฐพี (ทุกช่องในกรวย)
        const za = c.areas ?? (c.skill.shape === "cone" ? (() => { const out: SkillArea[] = []; const R = c.skill.radius; for (let yy = -R; yy <= R; yy++) for (let xx = -R; xx <= R; xx++) if ((xx || yy) && inSkillCone(c.x, c.y, c.dx ?? 0, c.dy ?? 1, R, c.skill.angle ?? 90, c.x + xx, c.y + yy) && this.map.isWalkable(c.x + xx, c.y + yy)) out.push({ x: c.x + xx, y: c.y + yy, r: 0 }); return out; })() : null);
        if (za?.length) this.burnZones.push({ mob: m.id, areas: za, until: now + c.skill.burnMs + 1, next: now + 1000, mul: c.skill.burnMul ?? 0.1, ...(c.skill.iceFloor ? { ice: true } : {}) });
      }
      const def = MOBS[m.type];
      const line = c.skill.len ? mobSkillLine(c.x, c.y, c.dx ?? 0, c.dy ?? 1, c.skill.len) : null;
      if (c.skill.shape === "tornado") {   // พายุหมุนไล่ล่า: ปล่อย count ลูก ไล่คนละคน (เป้าหลักก่อน) · ดาเมจตอนพายุแตะตัว (tornadoTick)
        const tgt = [...this.players.values()].filter((q) => !q.dead && !q.warping && cheb(c.x, c.y, q.x, q.y) <= (c.skill.reach ?? 10)).sort((a, b) => (a.id === m.aggro ? -1 : b.id === m.aggro ? 1 : Math.random() - 0.5)).slice(0, c.skill.count ?? 3);
        tgt.forEach((q, i) => { const a = (i / Math.max(1, tgt.length)) * Math.PI * 2; this.tornados.push({ mob: m.id, pid: q.id, x: c.x + Math.cos(a) * 1.5, y: c.y + Math.sin(a) * 1.5, until: now + (c.skill.tornadoMs ?? 6000), last: now, mult: c.skill.mult, speed: c.skill.speed ?? 1.6, airMs: c.skill.airborneMs ?? 1000 }); });
        this.tornadoSentAt = 0;
        continue;
      }
      if (c.skill.markRootMs) {   // นาคพันธนาการ: ตรึงคนที่ถูกตรา markRootMs แล้วน้ำพุทองพุ่งใต้ตัวตอนจบ (โดน mult · ใช้คิวฟ้าผ่า strikes)
        const pts: SkillArea[] = [];
        for (const id of c.marks ?? []) { const q = this.players.get(id); if (!q || q.dead || q.warping || (DEATH_REVIVE_ENABLED && now < (q.graceUntil ?? 0))) continue; if (q.path.length) this.setPath(q, [], now); this.applyFx(q, { kind: "root", src: `mob:${m.type}:bind`, durationMs: c.skill.markRootMs, power: 0, by: m.id }, now); pts.push({ x: q.x, y: q.y, r: 0 }); }
        if (pts.length) { this.strikes.push({ mob: m.id, areas: pts, at: now + c.skill.markRootMs, mult: c.skill.mult }); this.broadcast({ t: "mob_skill", id: m.id, skill: "naga_geyser", name: "", anim: "", x: c.x, y: c.y, radius: 0, windupMs: c.skill.markRootMs, animMs: c.skill.markRootMs + 400, areas: pts, marks: c.marks }); }
        continue;
      }
      if (c.skill.statueMs) {   // สาปรูปปั้นน้ำแข็ง: แช่คนที่ถูกสาป (ตำแหน่งตอนนี้) เป็นรูปปั้น · ดาเมจตอนแตก (statueTick)
        for (const id of c.marks ?? []) { const q = this.players.get(id); if (q && !q.dead && !q.warping && !(DEATH_REVIVE_ENABLED && now < (q.graceUntil ?? 0))) this.statueStart(m, q, c.skill, now); }
        continue;
      }
      const lane = c.skill.shape === "lanes" ? c.skill.lanes?.[(c.hitN ?? 1) - 1] : undefined;
      const inLane = (p: Player) => !!lane && cheb(c.x, c.y, p.x, p.y) <= (c.skill.reach ?? 12) && Math.abs(p.x - c.x) <= (c.skill.laneW ?? 16) && lane.ys.some((o) => Math.abs(p.y - (c.y + o)) <= (c.skill.laneH ?? 2.3) / 2);
      const hitBy = (p: Player): boolean => c.skill.mult <= 0 ? false : c.skill.shape === "lanes" ? inLane(p) : chainIds ? chainIds.has(p.id) : line ? line.some((q) => q.x === p.x && q.y === p.y)
        : c.skill.shape === "safe" ? cheb(c.x, c.y, p.x, p.y) <= (c.skill.reach ?? 12) && !(c.areas ?? []).some((a) => cheb(a.x, a.y, p.x, p.y) <= a.r)   // ราหูอมจันทร์: นอกวงแสงจันทร์ = โดน
        : c.areas ? c.areas.some((a) => cheb(a.x, a.y, p.x, p.y) <= a.r)
        : c.skill.shape === "cone" ? inSkillCone(c.x, c.y, c.dx ?? 0, c.dy ?? 1, c.skill.radius, c.skill.angle ?? 90, p.x, p.y)
        : cheb(c.x, c.y, p.x, p.y) <= c.skill.radius;
      let silenced: string[] | undefined;
      for (const p of [...this.players.values()]) {
        if (p.dead || p.warping || !hitBy(p)) continue;
        if (DEATH_REVIVE_ENABLED && now < (p.graceUntil ?? 0)) continue;   // ช่วงป้องกันหลังฟื้น
        const { dmg } = physicalAttack(
          { atk: (def.atk ?? 1) * c.skill.mult * (this.pkBoss(m.type) ? PK_BOSS.atkMul : 1) * (m.rage ? MOB_RAGE[m.type]?.atkMul ?? 1 : 1), hit: def.hit ?? 0, crit: 0, noMiss: true },
          { flee: p.der.flee, defPct: p.der.defPct, defBonus: p.der.defBonus, perfectDodge: p.der.perfectDodge },
        );
        p.hurtAt = now;
        if (this.yanAvoid(p, now, false)) { this.broadcast({ t: "hit", src: m.id, dst: p.id, dmg: 0, crit: false, hp: p.hp, miss: true, skill: true }); continue; }   // ยันต์ลวงตา/มหาอุด
        const dmg2 = this.crystalIn(p, this.yanIn(p, Math.max(1, Math.round(this.cardIn(p, dmg, true, def.element ?? null) * this.bossInMul(p, def)))), now);   // + โล่ผลึกศิลา   // การ์ด: ลดดาเมจกายภาพ + ต้านธาตุ (เหมือนตีธรรมดา · เดิมท่าบอสแมพไม่ผ่านการ์ด ตรวจบั๊ก 2026-11-15) · พระเครื่อง: ลดดาเมจจากบอส (สกิลบอสแมพ)
        p.hp = Math.max(0, p.hp - dmg2);
        this.broadcast({ t: "hit", src: m.id, dst: p.id, dmg: dmg2, crit: false, hp: p.hp, miss: false, skill: true });
        this.yanReflect(p, m, dmg2, now, false);   // ยันต์หนามทุเรียน
        if (!m.alive) break;   // บอสตายจากหนามสะท้อนกลางท่า: คนที่เหลือไม่โดน
        if (p.hp === 0) this.knockOut(p, `${def.name}${def.level ? ` Lv.${def.level}` : ""} ใช้ ${c.skill.name}`, now);
        else {
          if (c.skill.knock && this.knockPlayer(p, lane ? (p.x - lane.dir * 5) * TILE + TILE / 2 : c.x * TILE + TILE / 2, lane ? p.y * TILE + TILE / 2 : c.y * TILE + TILE / 2, c.skill.knock, now) && c.skill.stunIfWallMs && p.hp > 0) this.applyFx(p, { kind: "stun", src: `mob:${m.type}:wall`, durationMs: c.skill.stunIfWallMs, by: m.id }, now);   // กระบองพายุ: ผลักออก · พัดโบกพายุ: ชนขอบ = มึน
          if (c.skill.bindMs) this.applyFx(p, { kind: "root", src: m.id, durationMs: c.skill.bindMs, power: 0, by: m.id }, now);   // คำรามเรียกราก: ตรึง
          if (c.skill.slowPct && c.skill.slowMs) this.applyFx(p, { kind: "slow", src: `mob:${m.type}:${c.skill.id}`, durationMs: c.skill.slowMs, power: c.skill.slowPct, by: m.id }, now);   // คลื่นหนามน้ำแข็ง: ช้าลง
          if (c.skill.silenceMs) { this.applyFx(p, { kind: "silence", src: `mob:${m.type}:silence`, durationMs: c.skill.silenceMs, power: 0, by: m.id }, now); (silenced ??= []).push(p.id); }   // ราหูอมจันทร์: ใบ้
          this.send(p, { t: "stats", self: this.stats(p) });
        }
      }
      if (silenced?.length && m.alive) this.broadcast({ t: "mob_skill", id: m.id, skill: "eclipse_hit", name: "", anim: "", x: c.x, y: c.y, radius: 0, windupMs: 0, animMs: c.skill.silenceMs ?? 3000, marks: silenced });   // โซ่ใต้ตัวคนที่ติดใบ้
    }
    if (now >= c.endAt) m.cast = undefined;
  }

  /** วงไฟค้างพื้น (ฝนเพลิงลงกา): ทุก 1 วิ เผาผู้เล่นที่ยืนในวง · มอนเจ้าของตาย/หมดเวลา = หายไป */
  private strikeTick(now: number) {
    const due = this.strikes.filter((x) => now >= x.at);
    if (!due.length) return;
    this.strikes = this.strikes.filter((x) => now < x.at);
    for (const z of due) {
      const m = this.mobs.get(z.mob);
      if (!m?.alive) continue;
      for (const q of [...this.players.values()]) if (!q.dead && !q.warping && z.areas.some((a) => cheb(a.x, a.y, q.x, q.y) <= a.r)) this.mobAoeHit(m, q, z.mult, now);
    }
  }
  private burnZoneTick(now: number) {
    this.burnZones = this.burnZones.filter((z) => now < z.until && this.mobs.get(z.mob)?.alive);
    for (const z of this.burnZones) {
      if (now < z.next) continue;
      z.next += 1000;
      const m = this.mobs.get(z.mob)!;
      for (const q of [...this.players.values()]) if (!q.dead && !q.warping && z.areas.some((a) => cheb(a.x, a.y, q.x, q.y) <= a.r)) this.mobAoeHit(m, q, z.mul, now);
    }
  }

  // ---------- ผีที่หมอผีเรียก (shared/summonConfig.ts) ----------
  /** เรียกผี 1 ตนข้างเจ้าของ · เกินจำนวนของชนิด/รวม = ตัวที่เรียกนานสุดหาย · คืนผีที่เรียก (สวิตช์ปิด/เจ้าของสลบ = null) */
  private summon(p: Player, key: string, now: number, opts?: { atkPct?: number; hpPct?: number; durationMs?: number }): Summon | null {
    const def = SUMMONS[key];
    if (!SUMMON_ENABLED || !def || p.dead) return null;
    const bo = this.summonBonusOf(p, now), rbS = rebirthOf(p.quests);
    const mine = [...this.summons.values()].filter((s) => s.owner === p.id).sort((a, b) => a.bornAt - b.bornAt);
    const same = mine.filter((s) => s.key === key);
    if (same.length >= def.max + bo.summonMaxAdd) this.unsummon(same[0], now, false);
    else if (mine.length >= SUMMON_TOTAL_MAX + rebirthGhostCapBonus(rbS)) this.unsummon(mine[0], now, false);   // จุติ 3 (หมอผี): เพดานผีรวม 8 → 10
    const c = this.summonCell(p);
    const maxHp = Math.max(1, Math.round(p.maxHp * (opts?.hpPct ?? def.hpPct) / 100 * (1 + bo.summonHpUpPct / 100)));
    const sm: Summon = {
      id: "s" + ++this.summonSeq, kind: "summon", key, def: { ...def, atkPct: opts?.atkPct ?? def.atkPct }, owner: p.id, name: def.name,
      x: c.x, y: c.y, hp: maxHp, maxHp, moveMs: def.moveMs, path: [], nextStepAt: now,
      bornAt: now, endAt: now + Math.round(((opts?.durationMs ?? def.durationMs) + bo.summonDurSec * 1000) * (key === "kumarn" ? 1 + rebirthKumanDurPct(rbS) / 100 : 1)),   // จุติ 3: กุมารทองอยู่นาน +30%
      nextAttackAt: now + 500, target: null, chaseKey: null,
    };
    this.summons.set(sm.id, sm);
    this.broadcast({ t: "spawn", e: this.summonView(sm) });
    return sm;
  }

  /** โบนัสผีของเจ้าของตอนนี้: พาสซีฟที่เรียน + บัฟที่ติดตัวอยู่ (effects ชื่อใน SUMMON_BONUS_STATS) รวมกัน */
  private summonBonusOf(p: Player, now: number): SummonBonus {
    const b = emptySummonBonus();
    b.summonDmgPct += rebirthGhostAtkPct(rebirthOf(p.quests));   // จุติ 2 (หมอผี): ผีทุกตัว ATK +10%
    if (!STATUS_EFFECTS_ENABLED) return b;
    for (const d of LEARNABLE) {
      if (d.kind !== "passive" && d.kind !== "buff") continue;
      if (d.kind === "buff" && !p.fx?.some((f) => f.kind === d.id && f.until > now)) continue;
      const lv = this.learnedLevel(p, d);
      if (!lv) continue;
      for (const k of SUMMON_BONUS_STATS) b[k] += effectAt(d, k, lv) ?? 0;
    }
    return b;
  }

  /** บอท: สกิลเรียกผีนี้ควรใช้ไหม (ผีชนิดนั้นยังไม่ครบจำนวนสูงสุด) */
  private summonWants(p: Player, d: LearnableSkill): boolean {
    const def = d.summon ? SUMMONS[d.summon] : undefined;
    if (!SUMMON_ENABLED || !def) return false;
    let n = 0;
    for (const sm of this.summons.values()) if (sm.owner === p.id && sm.key === d.summon) n++;
    return n < def.max + this.summonBonusOf(p, Date.now()).summonMaxAdd;
  }

  /** สกิลเรียกผี (ข้อมูลสกิลมี summon): หัก SP/คูลดาวน์ แล้วเรียก summonCount ตน · ค่าตามระดับจาก effects (ไม่มี = ค่าใน SUMMONS) */
  private castSummon(p: Player, d: LearnableSkill, lv: number, now: number, spend: () => void): boolean {
    if (!SUMMON_ENABLED || !isSummonKind(d.summon)) return false;
    spend();
    this.broadcast({ t: "cast", src: p.id, skill: d.id, name: d.name, lv, ...(p.lastCdMs !== undefined ? { cd: p.lastCdMs } : {}) });
    const n = Math.max(1, Math.round(effectAt(d, "summonCount", lv) ?? 1)) + (d.summon === "kumarn" ? this.summonBonusOf(p, now).summonMaxAdd : 0), dur = effectAt(d, "durationSec", lv);   // กุมาร: พาสซีฟสัญญาผี Lv5 (+1 ตน) = เรียกออกมาครั้งละ 2 ตนเลย (ผู้เล่นเสนอ 2026-10-29)
    const opts = { atkPct: effectAt(d, "summonAtkPct", lv), hpPct: effectAt(d, "summonHpPct", lv), durationMs: dur ? Math.round(dur * 1000) : undefined };
    const kind = d.summon, fx = SHAMAN_SKILL_FX[d.id], at = fx ? shamanSummonMs(fx) : [];   // ผีเกิดตรงจังหวะเอฟเฟกต์ (กุมารผุดจากวงอาคม · ผีพรายผุดทีละตน)
    for (let i = 0; i < n; i++) {
      const ms = at[i] ?? at[at.length - 1] ?? 0;
      if (ms <= 0) { this.summon(p, kind, now, opts); continue; }
      this.windups.push({ at: now + ms, run: (t) => { if (!p.dead && this.players.get(p.id) === p) this.summon(p, kind, t, opts); } });
    }
    return true;
  }

  /** ช่องว่างรอบเจ้าของ (เดินได้) สำหรับวางผี · ไม่มี = ช่องเจ้าของ */
  private summonCell(p: Player): Cell {
    const opts: Cell[] = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && this.map.isWalkable(p.x + dx, p.y + dy)) opts.push({ x: p.x + dx, y: p.y + dy });
    return opts.length ? opts[Math.floor(Math.random() * opts.length)] : { x: p.x, y: p.y };
  }

  private summonView(sm: Summon): EntityState {
    return { id: sm.id, kind: "mob", name: sm.name, x: sm.x, y: sm.y, hp: sm.hp, maxHp: sm.maxHp, moveMs: sm.moveMs, path: sm.path, mobType: sm.def.look, ally: sm.owner, left: Math.max(0, sm.endAt - Date.now()) };
  }

  /** ผีหาย: ตาย (died = เล่นท่าตาย) หรือหมดเวลา/เจ้าของไป · มอนที่ไล่ผีตัวนี้ หันกลับไปหาเจ้าของ (ยังอยู่และไม่สลบ) ไม่งั้นเลิกไล่ */
  private unsummon(sm: Summon, now: number, died: boolean) {
    if (!this.summons.delete(sm.id)) return;
    this.broadcast(died ? { t: "die", id: sm.id } : { t: "despawn", id: sm.id });
    const owner = this.players.get(sm.owner);
    for (const m of this.mobs.values()) {
      if (m.aggro !== sm.id) continue;
      if (owner && !owner.dead && !owner.warping) { m.aggro = owner.id; m.chaseKey = null; }
      else this.dropAggro(m, now);
    }
  }
  private unsummonAll(ownerId: string, now: number) { for (const sm of [...this.summons.values()]) if (sm.owner === ownerId) this.unsummon(sm, now, false); }

  /** ทุก tick: หมดเวลา/เจ้าของออกหรือสลบ = หาย · ห่างเจ้าของเกิน = วาปตาม · ดึงมอนที่ไล่เจ้าของ · ตีเป้าของเจ้าของ (หรือมอนที่ไล่เจ้าของ/ผี) · ไม่มีเป้า = เดินตาม */
  private summonTick(now: number) {
    for (const sm of [...this.summons.values()]) {
      const p = this.players.get(sm.owner);
      if (!p || p.dead || p.warping || now >= sm.endAt || sm.hp <= 0) { this.unsummon(sm, now, sm.hp <= 0); continue; }
      this.advance(sm, now);
      if (cheb(sm.x, sm.y, p.x, p.y) > SUMMON_LEASH) {
        const c = this.summonCell(p);
        sm.x = c.x; sm.y = c.y; sm.path = []; sm.target = null; sm.chaseKey = null;
        this.broadcast({ t: "spawn", e: this.summonView(sm) });
        continue;
      }
      if ((sm.holdUntil ?? 0) > now) continue;   // เบ่ง/ปล่อยคลื่นพลัง: ยืนท่าชาร์จจนจบ
      for (const m of this.mobs.values()) if (m.alive && m.aggro === p.id && cheb(m.x, m.y, sm.x, sm.y) <= SUMMON_TAUNT_RANGE && !MOBS[m.type]?.bossFight) { m.aggro = sm.id; m.chaseKey = null; }   // ผีรับมอนแทนเจ้าของ
      const t = this.summonTarget(sm, p);
      if (!t) {
        sm.target = null;
        if (cheb(sm.x, sm.y, p.x, p.y) > SUMMON_FOLLOW) {
          const key = `${p.x},${p.y}`;
          if ((sm.chaseKey !== key || sm.path.length === 0) && now >= (sm.nextPathAt ?? 0)) {
            sm.chaseKey = key; sm.nextPathAt = now + SUMMON_REPATH_MS;
            const s0 = this.stepCell(sm), path = pathNear(this.map, s0.x, s0.y, p.x, p.y, 1);
            if (path) this.repath(sm, path, now); else sm.nextPathAt = now + SUMMON_FOLLOW_FAIL_MS;
          }
        } else if (sm.path.length) { sm.chaseKey = null; this.setPath(sm, [], now); }
        continue;
      }
      if (sm.target !== t.id) { sm.target = t.id; sm.chaseKey = null; }   // (เป้าผู้เล่น: id ผู้เล่น · ไม่ใช่ id มอน)
      if (cheb(sm.x, sm.y, t.x, t.y) <= sm.def.range) {
        if (sm.path.length) this.setPath(sm, [], now);
        if (now >= sm.nextAttackAt) this.summonAttack(sm, p, t, now);
        continue;
      }
      const key = `${t.x},${t.y}`;
      if ((sm.chaseKey !== key && now >= (sm.nextPathAt ?? 0)) || sm.path.length === 0) {
        sm.chaseKey = key; sm.nextPathAt = now + SUMMON_REPATH_MS;
        const s0 = this.stepCell(sm), path = pathNear(this.map, s0.x, s0.y, t.x, t.y, sm.def.range);
        if (path) this.repath(sm, path, now);
        else { sm.target = null; sm.chaseKey = null; (sm.noPath ??= new Map()).set(t.id, now + SUMMON_NOPATH_MS); }   // ไปไม่ถึง: ข้ามเป้านี้ชั่วคราว ไม่หาทางซ้ำทุก tick
      }
    }
  }

  /** เป้าของผี: เป้ามอนของเจ้าของก่อน · ไม่มี = เป้าเดิม (ยังอยู่ใกล้เจ้าของ) · ไม่มี = มอนที่ไล่เจ้าของ/ผีของเจ้าของใกล้สุด */
  private summonTarget(sm: Summon, p: Player): Mob | Player | null {
    const foe = (id: string | null | undefined): Player | null => {   // ผู้เล่นที่ตีได้ตามกติกา PK เดียวกับเจ้าของ
      const q = id ? this.players.get(id) : undefined;
      return q && q !== p && !q.dead && !this.pkBlock(p, q) && cheb(q.x, q.y, p.x, p.y) <= SUMMON_LEASH ? q : null;
    };
    const botNoPk = p.auto && (p.autoPk === false || !!p.autoBuffOnly);   // บอทตั้งตีมอนอย่างเดียว/บัฟอย่างเดียว: ผีไม่ตีคน (เหมือน pkTick)
    if (botNoPk) p.pkFoe = null;
    if (!botNoPk && p.target?.startsWith("pk:")) { const q = foe(p.target.slice(3)); if (q) return q; }   // ช่อง PK: ผู้เล่นที่เจ้าของเล็งอยู่
    const now = Date.now(), np = sm.noPath;
    if (np) for (const [id, until] of np) if (until <= now) np.delete(id);
    const blocked = (id: string) => !!np && np.has(id);
    const ok = (m: Mob | undefined): m is Mob => !!m && m.alive && m.hp > 0 && cheb(m.x, m.y, p.x, p.y) <= SUMMON_LEASH && !blocked(m.id);
    const own = p.target && !p.target.startsWith("pk:") ? this.mobs.get(p.target) : undefined;
    if (ok(own)) return own;
    if (p.path.length > 0) return null;   // เจ้าของเดินเอง (ไม่ได้ล็อกเป้า): ผีเลิกตีแล้วเดินตาม (ผู้ใช้สั่ง 2026-10-29) · หยุดเดิน = กลับไปตีอัตโนมัติ
    if (p.pkFoe) {   // ผู้เล่นที่เจ้าของตีล่าสุด: ผีตีต่อเองจนเขาสลบ/ออก/พ้นกติกา PK (ไกลเกินระยะผี = รอ ไม่ลืม)
      const q = this.players.get(p.pkFoe);
      if (!q || q.dead || this.pkBlock(p, q)) p.pkFoe = null;
      else if (foe(q.id)) return q;
    }
    const cur = sm.target ? this.mobs.get(sm.target) : undefined;   // เป้าเดิมที่เป็นผู้เล่น (PK) ไม่อยู่ใน mobs = หาใหม่
    if (ok(cur)) return cur;
    // ตีอัตโนมัติ (ผู้ใช้สั่ง 2026-10-28): มอนตัวที่ใกล้ผีที่สุดในระยะ SUMMON_SEEK จากเจ้าของ · มอนที่กำลังตีเจ้าของ/ผีมาก่อน · ข้ามบอสที่ล็อกให้คนอื่น
    let best: Mob | null = null, bd = Infinity;
    const preBoss = !!this.dungeon && !this.dungeon.started;   // ห้องบอสยังไม่เริ่ม: ไม่ไปตีบอส (เงื่อนไขเดียวกับ bossLocked แต่ไม่แจ้งข้อความ)
    for (const m of this.mobs.values()) {
      if (!m.alive || m.hp <= 0 || cheb(m.x, m.y, p.x, p.y) > SUMMON_SEEK || (preBoss && MOBS[m.type]?.bossFight) || blocked(m.id) || (this.gs && this.gsMobWhy(p, m))) continue;
      const mine = !!m.aggro && (m.aggro === p.id || this.summons.get(m.aggro)?.owner === p.id);
      const d = cheb(m.x, m.y, sm.x, sm.y) - (mine ? 100 : 0);
      if (d < bd) { bd = d; best = m; }
    }
    return best;
  }

  /** ผีตี 1 ครั้ง: ดาเมจเวท atkPct% ของ MATK เจ้าของ (strike เดิม → ธาตุ/ออร่า/DEF ครบ) · ฆ่าได้ = เครดิตเจ้าของ · มอนที่โดนหันมาตีผี */
  private summonAttack(sm: Summon, p: Player, t: Mob | Player, now: number) {
    const bo = this.summonBonusOf(p, now);
    sm.nextAttackAt = now + Math.round(sm.def.attackMs / (1 + bo.summonAspdPct / 100));
    const pct = sm.def.atkPct * (1 + bo.summonDmgPct / 100);
    const leech = (dmg: number) => {   // ผีตีโดน: ฟื้นเลือดเจ้าของ % ของดาเมจ (บัฟ/พาสซีฟ)
      const lp = bo.summonLeechPct;
      const h = lp > 0 && dmg > 0 && !p.dead ? Math.min(Math.round(dmg * lp / 100), p.maxHp - p.hp) : 0;
      if (h > 0) { p.hp += h; this.broadcast({ t: "heal", id: p.id, amount: h }); this.send(p, { t: "stats", self: this.stats(p) }); }
    };
    if (t.kind === "player") {   // ช่อง PK: ดาเมจเวท × SUMMON_PK_MUL แล้วผ่านสูตร PK เดิม (เพดาน/MDEF/อาชีพ)
      const before = t.hp;
      const raw = magicAttack({ matkMin: p.der.matkMin, matkMax: p.der.matkMax, pct }, { mdefPct: 0 }).dmg;
      this.pkDamage(p, t, Math.max(1, Math.round(raw * SUMMON_PK_MUL)), false, false, now, undefined, false, true, sm.id);
      leech(before - t.hp);
      return;
    }
    const m = t;
    const r = this.strike(p, m, pct, true, 1, now, false, 1, sm.id);
    if (r.miss && r.dmg === 0) return;   // ข้าม (บอทกรองชนิด/บอสล็อก)
    leech(this.realDmg(m, r.dmg, now));   // ดูดเลือดตามดาเมจที่บอสรับจริง
    if (sm.key === "kumarn" && (p.fx ?? []).some((s) => s.kind === KUMAN_WAVE.buff && s.until > now) && (sm.punches = (sm.punches ?? 0) + 1) % KUMAN_WAVE.every === 0) this.kumanWave(sm, p, m, pct, now);
    if (m.hp === 0) { this.killMob(m, p, now); sm.target = null; return; }
    if (m.aggro !== sm.id && !MOBS[m.type]?.bossFight) { m.aggro = sm.id; m.aggroFrom ??= { x: m.x, y: m.y }; m.chaseKey = null; }
  }

  /** กุมารร่างล่ำ: คลื่นพลังเป็นแนวจากตัวกุมารไปทางเป้า (KUMAN_WAVE) · ทุกมอนในแนว (ห่างเส้นไม่เกิน width ช่อง) โดนดาเมจเวท mul × แรงหมัด */
  private kumanWave(sm: Summon, p: Player, toward: Mob, pct: number, now: number) {
    const dx = Math.sign(toward.x - sm.x), dy = Math.sign(toward.y - sm.y);
    if (!dx && !dy) return;
    const cells: { x: number; y: number }[] = [];
    for (let i = 1; i <= KUMAN_WAVE.len; i++) cells.push({ x: sm.x + dx * i, y: sm.y + dy * i });
    const end = cells[cells.length - 1];
    this.broadcast({ t: "kwave", id: sm.id, to: end });   // client: เบ่งพลัง chargeMs แล้วปล่อยลำแสง
    sm.nextAttackAt = Math.max(sm.nextAttackAt, now + KUMAN_WAVE.chargeMs + KUMAN_WAVE.beamMs);   // เบ่ง/ปล่อยคลื่น: ไม่ต่อยแทรก
    sm.holdUntil = now + KUMAN_WAVE.chargeMs + KUMAN_WAVE.beamMs;   // ยืนนิ่งจนปล่อยคลื่นจบ (เดิมเดินไล่เป้าต่อ ท่าเดินทับท่าชาร์จ)
    if (sm.path.length) this.setPath(sm, [], now);
    this.windups.push({ at: now + KUMAN_WAVE.chargeMs, run: (t) => {   // ดาเมจลงตอนปล่อยลำแสง · มอนที่อยู่ในแนว ณ ตอนนั้น
      if (p.dead || this.players.get(p.id) !== p || !this.summons.has(sm.id)) return;
      for (const m of [...this.mobs.values()]) {
        if (!m.alive || m.hp <= 0 || !cells.some((c) => cheb(c.x, c.y, m.x, m.y) <= KUMAN_WAVE.width)) continue;
        const r = this.strike(p, m, pct * KUMAN_WAVE.mul, true, 1, t, false, 1, sm.id);
        if (r.miss && r.dmg === 0) continue;
        if (m.hp === 0) this.killMob(m, p, t); else if (m.aggro !== sm.id && !MOBS[m.type]?.bossFight) { m.aggro = sm.id; m.aggroFrom ??= { x: m.x, y: m.y }; m.chaseKey = null; }
      }
    } });
  }

  /** มอนไล่/ตีผี (ระยะตีของมอนเอง) · ผีใช้ DEF% ของเจ้าของ · ผีตาย = unsummon */
  private mobVsSummon(m: Mob, sm: Summon, now: number) {
    this.endRush(m, now);   // หันไปตีผีที่เรียก: เลิกวิ่งเร็ว
    const reach = MOBS[m.type].range ?? MOB_RANGE;
    if (cheb(m.x, m.y, sm.x, sm.y) <= reach) {
      if (m.path.length) this.setPath(m, [], now);
      if (now < m.nextAttackAt) return;
      m.nextAttackAt = now + (STATUS_EFFECTS_ENABLED && m.fx && m.fx.length ? slowedMs(MOBS[m.type]?.aspdMs ?? MOB_ASPD_MS, modsOf(m.fx, now).slowPct) : MOBS[m.type]?.aspdMs ?? MOB_ASPD_MS);
      const def = MOBS[m.type], owner = this.players.get(sm.owner);
      const { dmg } = physicalAttack(
        { atk: (def.atk ?? 1) * (this.pkBoss(m.type) ? PK_BOSS.atkMul : 1), hit: def.hit ?? 0, crit: 0, noMiss: true },
        { flee: 0, defPct: owner?.der.defPct ?? 0, defBonus: owner?.der.defBonus ?? 0 },
      );
      sm.hp = Math.max(0, sm.hp - dmg);
      this.broadcast({ t: "hit", src: m.id, dst: sm.id, dmg, crit: false, hp: sm.hp, miss: false });
      if (sm.hp === 0) this.unsummon(sm, now, true);
      return;
    }
    const key = `${sm.x},${sm.y}`;
    if (m.chaseKey !== key || m.path.length === 0) {
      m.chaseKey = key;
      const s0 = this.stepCell(m), path = pathNear(this.map, s0.x, s0.y, sm.x, sm.y, reach);
      if (!path) { this.dropAggro(m, now); return; }
      this.repath(m, path, now);
    }
  }

  private dropAggro(m: Mob, now: number) {
    this.endRush(m, now);
    if (m.summonAt !== undefined) { m.summonAt = undefined; m.summonPts = undefined; m.summoned = undefined; }   // เป้าหายระหว่างเตือนเรียกพล: ยกเลิก (สู้ใหม่ = เตือนใหม่)
    m.scanAt = now + 3000;   // มอนตีก่อน: เลิกไล่แล้วพัก 3 วิก่อนมองหาใหม่ (ไม่ไล่วนทันที)
    m.aggro = null;
    m.aggroFrom = null;
    m.chaseKey = null;
    if (m.path.length) this.setPath(m, [], now);
    m.nextWanderAt = now + 1500;
  }

  /** stab = แทงที่ 2 ขึ้นไปของมอนแทงคู่ (stabTick): คิดดาเมจเส้นเดียวกับตีปกติ แต่ไม่ตั้งรอบตีใหม่ ไม่เข้าคิวแทงซ้ำ ไม่มีผลเสริม (กระจาย/ทุบ/ผลัก/ติดสถานะ) */
  private mobAttack(m: Mob, p: Player, now: number, stab = false, stabMult?: number) {
    if (DEATH_REVIVE_ENABLED && now < (p.graceUntil ?? 0)) { m.nextAttackAt = p.graceUntil!; return; }   // ช่วงป้องกันหลังฟื้น: ไม่ตี ไม่เจ็บ (จบแล้วตีตามปกติ)
    if (m.rushing && !stab) {   // คชสารชนแล้ว (ตีครั้งแรกหลังพุ่ง): คืนความเร็ว + พื้นไฟฟ้าวง 1 ช่องรอบเป้า · ทำก่อนคิดดาเมจ (เป้าตายก็ยังคืนความเร็ว)
      const d0 = MOBS[m.type]; this.endRush(m, now);
      if (d0.rush?.rootMs && m.alive && !p.dead && !(DEATH_REVIVE_ENABLED && now < (p.graceUntil ?? 0))) this.applyFx(p, { kind: "root", src: `mob:${m.type}:pounce`, durationMs: d0.rush.rootMs, power: 0, by: m.id }, now);   // สิงห์ทองกระโจน: ตะปบหยุดนิ่ง
      if (d0.rush && d0.rush.groundMs > 0 && m.alive) { const za = [{ x: p.x, y: p.y, r: 1 }]; this.burnZones.push({ mob: m.id, areas: za, until: now + d0.rush.groundMs + 1, next: now + 1000, mul: d0.rush.groundMul }); this.broadcast({ t: "mob_skill", id: m.id, skill: "elec_ground", name: "", anim: "", x: p.x, y: p.y, radius: 1, windupMs: 0, animMs: 0, burnMs: d0.rush.groundMs, areas: za }); }
    }
    const def = MOBS[m.type], tw = stabMult ?? 1 / Math.max(1, def.twin ?? 1), rg = m.rage ? MOB_RAGE[m.type] : undefined, aspd = Math.round((def.aspdMs ?? MOB_ASPD_MS) / (rg?.aspdMul ?? 1) / (def.enrage && m.hp <= (m.maxHp * def.enrage.pct) / 100 ? def.enrage.aspdMul : 1));   // ยักษ์ทวารบาล: เลือดต่ำคลั่งตีเร็วขึ้น   // ความเร็วตีรายตัว (บึงบัวมังกรทอง) · ร่างคลั่งตีเร็วขึ้น
    if (!stab) m.nextAttackAt = now + (STATUS_EFFECTS_ENABLED && m.fx && m.fx.length ? slowedMs(aspd, modsOf(m.fx, now).slowPct) : aspd);   // ช้า (B2) = ตีห่างขึ้น
    if (!stab && def.spin && m.alive) {   // กังหันอสูรทอง: หมุนฟันรอบตัว hits ครั้ง (ดาเมจรวม = ตี 1 ครั้ง) · ทุกคนในรัศมีโดน
      for (let k = 0; k < def.spin.hits; k++) this.stabs.push({ mob: m.id, pid: p.id, at: now + def.spin.gapMs * k, mult: 1 / def.spin.hits, aoe: def.spin.radius });
      this.broadcast({ t: "mob_skill", id: m.id, skill: "wheel_spin", name: "", anim: "", x: m.x, y: m.y, radius: def.spin.radius, windupMs: 0, animMs: def.spin.gapMs * def.spin.hits, burst: true });
      return;
    }
    if (!stab && def.twin && def.twin > 1 && m.alive) for (let k = 1; k < def.twin; k++) this.stabs.push({ mob: m.id, pid: p.id, at: now + 220 * k, mult: tw });   // ปีศาจคลานหกแขน: แทงที่ 2 ตามมา (ดาเมจรวม = ตี 1 ครั้ง · แทงแรกหลบได้ แทงสองยังมา)
    // ผู้เล่นหลบได้ตาม FLEE เทียบ HIT มอน (mobDodgePct · ผู้ใช้ให้ปรับสมดุล 2026-10-12) ก่อนคิดดาเมจ · ยันต์ลวงตา/มหาอุด = ไม่โดน
    if (this.yanAvoid(p, now, false) || Math.random() * 100 < mobDodgePct(p.der.flee, def.hit ?? 0)) {
      p.hurtAt = now; this.yanDodged(p, now);
      this.broadcast({ t: "hit", src: m.id, dst: p.id, dmg: 0, crit: false, hp: p.hp, miss: true });
      return;
    }
    // มอนไม่มีคริ และตีไม่พลาด (noMiss — ผู้เล่นหลบ/หลบสมบูรณ์ไม่ได้) หัก DEF % จากอุปกรณ์ และ DEF เสริมจาก VIT
    const { dmg: dmg0, crit, miss } = physicalAttack(
      { atk: (def.atk ?? 1) * tw * (rg?.atkMul ?? 1) * (this.pkBoss(m.type) ? PK_BOSS.atkMul : 1) * (m.elem.lavaUntil > now && (!def.boss || LEADER.lavaDebuffApplies) ? 1 - LAVA_ATK_DEBUFF : 1), hit: def.hit ?? 0, crit: 0, noMiss: true },   // ลาวา: ATK −25%
      { flee: p.der.flee, defPct: p.der.defPct, defBonus: p.der.defBonus, perfectDodge: p.der.perfectDodge },
    );
    const mAtk = (def.atk ?? 1) * tw * (rg?.atkMul ?? 1) * (this.pkBoss(m.type) ? PK_BOSS.atkMul : 1) * (m.elem.lavaUntil > now && (!def.boss || LEADER.lavaDebuffApplies) ? 1 - LAVA_ATK_DEBUFF : 1);   // ลาวา: ATK −25% เหมือนกายภาพ
    const raw = def.magic ? magicAttack({ matkMin: mAtk * 0.9, matkMax: mAtk * 1.1, pct: 100 }, { mdefPct: Math.min(DEF_PCT_MAX, p.der.mdefPct ?? 0) }).dmg : dmg0;   // มอนเวท (ภูตน้ำมังกรหยก): หัก MDEF แทน DEF
    const dmg = this.crystalIn(p, this.yanIn(p, Math.max(1, Math.round(this.cardIn(p, raw, !def.magic, def.element ?? null) * this.bossInMul(p, def)))), now);   // + โล่ผลึกศิลา   // การ์ด: ลดดาเมจกายภาพ + ต้านธาตุของมอน · พระเครื่อง: ลดดาเมจจากบอส · ยันต์เกราะทอง/คชสาร
    p.hurtAt = now;
    p.hp = Math.max(0, p.hp - dmg);
    this.broadcast({ t: "hit", src: m.id, dst: p.id, dmg, crit, hp: p.hp, miss });
    this.yanReflect(p, m, dmg, now, false);   // ยันต์หนามทุเรียน
    if (p.hp === 0) this.knockOut(p, `${MOBS[m.type].name}${MOBS[m.type].level ? ` Lv.${MOBS[m.type].level}` : ""} โจมตี`, now);
    if (stab) { if (p.hp > 0) this.send(p, { t: "stats", self: this.stats(p) }); return; }
    if (def.pierce && def.pierce > 1 && m.alive) {   // ภูตธงลม: ใบมีดลมทะลุไปโดนคนที่ยืนเลยเป้าในแนวเดียวกัน
      const dx = p.x - m.x, dy = p.y - m.y, R = (def.range ?? MOB_RANGE) + 2, d0 = cheb(m.x, m.y, p.x, p.y);
      const extra = [...this.players.values()].filter((q) => q !== p && !q.dead && !q.warping && cheb(m.x, m.y, q.x, q.y) > d0 && inSkillCone(m.x, m.y, dx, dy, R, 30, q.x, q.y)).sort((a, b) => cheb(m.x, m.y, a.x, a.y) - cheb(m.x, m.y, b.x, b.y)).slice(0, def.pierce - 1);
      for (const q of extra) this.mobAoeHit(m, q, 1, now);
      this.broadcast({ t: "mob_skill", id: m.id, skill: "wind_blade", name: "", anim: "", x: m.x, y: m.y, radius: 0, windupMs: 0, animMs: 300, areas: [p, ...extra].map((q) => ({ x: q.x, y: q.y, r: 0 })) });
    }
    if (def.splash && m.alive) for (const q of [...this.players.values()]) if (q !== p && !q.dead && !q.warping && cheb(q.x, q.y, p.x, p.y) <= def.splash) this.mobAoeHit(m, q, 1, now);   // ภูตเห็ด: สปอร์กระจายรอบเป้า
    if (def.sweep && m.alive) {   // ยักษ์ฝีพาย: กวาดพัดไปทางเป้า (คนในพัดโดนด้วย) · ผลักถอยทุก cdMs
      const sw = def.sweep, dx = p.x - m.x, dy = p.y - m.y, knock = now >= (m.chargeAt ?? 0);
      const hitQ = [...this.players.values()].filter((q) => q !== p && !q.dead && !q.warping && inSkillCone(m.x, m.y, dx, dy, sw.range, sw.angle, q.x, q.y));
      this.broadcast({ t: "mob_skill", id: m.id, skill: "oarsweep", name: "", anim: "", x: m.x, y: m.y, radius: sw.range, windupMs: 0, animMs: 300, cone: { dx, dy, range: sw.range, angle: sw.angle } });
      for (const q of hitQ) this.mobAoeHit(m, q, 1, now);
      if (knock && sw.knock > 0) { m.chargeAt = now + sw.cdMs; for (const q of [p, ...hitQ]) if (!q.dead && q.hp > 0 && !(DEATH_REVIVE_ENABLED && now < (q.graceUntil ?? 0))) this.knockPlayer(q, m.x * TILE + TILE / 2, m.y * TILE + TILE / 2, sw.knock, now); }
    }
    if (def.slam && m.alive && now >= (m.chargeAt ?? 0)) {   // กุมภัณฑ์: ทุบพื้นวงรอบตัว + มึน (พักทุก cdMs)
      const sl = def.slam;
      m.chargeAt = now + sl.cdMs;
      this.broadcast({ t: "mob_skill", id: m.id, skill: "slam", name: "", anim: "", x: m.x, y: m.y, radius: sl.radius, windupMs: 0, animMs: 0, burst: true });
      const hitQ = [...this.players.values()].filter((q) => q !== p && !q.dead && !q.warping && cheb(q.x, q.y, m.x, m.y) <= sl.radius);
      for (const q of hitQ) { if (this.mobAoeHit(m, q, 1, now) && q.hp > 0 && sl.stunMs > 0) this.applyFx(q, { kind: "stun", src: m.id, durationMs: sl.stunMs, by: m.id }, now); }
      if (p.hp > 0 && !p.dead && sl.stunMs > 0) this.applyFx(p, { kind: "stun", src: m.id, durationMs: sl.stunMs, by: m.id }, now);
      if (sl.knock) for (const q of [p, ...hitQ]) if (!q.dead && q.hp > 0 && !(DEATH_REVIVE_ENABLED && now < (q.graceUntil ?? 0))) this.knockPlayer(q, m.x * TILE + TILE / 2, m.y * TILE + TILE / 2, sl.knock, now);   // อสูรหินอำพัน: ผลักถอย
    }
    if (p.hp === 0) return;
    {
      if (def.hitSlow && m.alive) this.applyFx(p, { kind: "slow", src: m.id, durationMs: def.hitSlow.ms, power: def.hitSlow.pct, by: m.id }, now);   // ภูตน้ำ: โดนแล้วช้า
      if (m.alive) for (const f of def.hitFx ?? []) this.applyFx(p, { kind: f.kind, src: `mob:${m.type}:${f.kind}`, durationMs: f.ms, power: f.pctHp ? Math.max(1, Math.round((p.maxHp * f.power) / 100)) : f.power, by: m.id }, now);   // พิษ/ความแม่นลด/ตรึงขา (ต้นไม้ทองคำ)
      if (def.charge && m.alive && now >= (m.chargeAt ?? 0)) { m.chargeAt = now + def.charge.cdMs; this.knockPlayer(p, m.x * TILE + TILE / 2, m.y * TILE + TILE / 2, def.charge.tiles, now); }   // ควายน้ำ: ชาร์จชนผลักถอย
      this.send(p, { t: "stats", self: this.stats(p) });
    }
  }

  /** ดาเมจกระจาย/ระเบิดของมอน (ไม่หลบ ไม่คริ): มอนเวท = MATK หัก MDEF · มอนกายภาพ = หัก DEF · mult = ตัวคูณ ATK */
  /** คืน true = โดนจริง (ไม่อยู่ช่วงป้องกันหลังฟื้น/ไม่หลบด้วยยันต์) · ใช้ตัดสินผลเสริม (มึน/ลอย) */
  private mobAoeHit(m: Mob, q: Player, mult: number, now: number): boolean {
    if (DEATH_REVIVE_ENABLED && now < (q.graceUntil ?? 0)) return false;
    if (this.yanAvoid(q, now, false)) return false;
    const def = MOBS[m.type], atk = (def.atk ?? 1) * mult * (m.rage ? MOB_RAGE[m.type]?.atkMul ?? 1 : 1) * (this.pkBoss(m.type) ? PK_BOSS.atkMul : 1);   // ช่อง PK: บอสตีแรงขึ้นเหมือนท่าอื่น
    const raw = def.magic ? magicAttack({ matkMin: atk * 0.9, matkMax: atk * 1.1, pct: 100 }, { mdefPct: Math.min(DEF_PCT_MAX, q.der.mdefPct ?? 0) }).dmg
      : physicalAttack({ atk, hit: def.hit ?? 0, crit: 0, noMiss: true }, { flee: q.der.flee, defPct: q.der.defPct, defBonus: q.der.defBonus, perfectDodge: q.der.perfectDodge }).dmg;
    const dmg = this.crystalIn(q, this.yanIn(q, Math.max(1, Math.round(this.cardIn(q, raw, !def.magic, def.element ?? null) * this.bossInMul(q, def)))), now);
    q.hurtAt = now;
    q.hp = Math.max(0, q.hp - dmg);
    this.broadcast({ t: "hit", src: m.id, dst: q.id, dmg, crit: false, hp: q.hp, miss: false, skill: true });
    if (q.hp === 0) this.knockOut(q, `${def.name}${def.level ? ` Lv.${def.level}` : ""} โจมตี`, now);
    else this.send(q, { t: "stats", self: this.stats(q) });
    return true;
  }

  // ---------- ช่อง PK (shared/channelConfig.ts · ผู้ใช้สั่ง 2026-10-21) ----------
  /** ตีผู้เล่นคนนี้ได้ไหม · คืนข้อความเหตุผลที่ตีไม่ได้ (null = ตีได้) */
  private pkBlock(p: Player, q: Player): string | null {
    if (this.gs) {   // ห้องศึก: ตีได้เฉพาะฝ่ายตรงข้ามช่วงต่อสู้ (ไม่สนเลเวล/ปาร์ตี้/กิลด์) · เกราะหลังเกิดใหม่
      if (p.dead || q.dead) return "ตอนนี้โจมตีไม่ได้";
      if (!this.gs.canHit(p.userId, q.userId)) return this.gs.fighting ? "ตีได้เฉพาะฝ่ายตรงข้าม" : "รอเริ่มศึก";
      if (Date.now() < (q.pkShieldUntil ?? 0)) return `${q.name} มีเกราะอมตะหลังเกิดใหม่`;
      return null;
    }
    if (this.rk) return p.dead || q.dead ? "ตอนนี้โจมตีไม่ได้" : this.rk.canHit(p.userId, q.userId) ? null : this.rk.ph === "fight" ? "ตีได้เฉพาะคู่ดวล" : "รอเริ่มยก";   // ห้องดวล: ตีกันได้เฉพาะคู่ดวลช่วงต่อสู้ (ไม่สนเลเวล/ปาร์ตี้/กิลด์)
    if (this.arena) {   // แมพนัว (2026-10-31): ตีได้ทุกคน ไม่สนเลเวลห่าง/ปาร์ตี้/กิลด์ · ช่องไหนก็ได้
      if (p.dead || q.dead) return "ตอนนี้โจมตีไม่ได้";
      if (Date.now() < (q.pkShieldUntil ?? 0)) return `${q.name} มีเกราะอมตะหลังเกิดใหม่`;
      if (p.level < ARENA_MIN_LEVEL || q.level < ARENA_MIN_LEVEL) return `${ARENA_NAME} ตีกันได้ตั้งแต่ Lv.${ARENA_MIN_LEVEL}`;
      return null;
    }
    if (!isPkChannel(this.channel) || this.dungeon || this.tower) return "ตีผู้เล่นได้เฉพาะช่อง PK";
    if (PK_SAFE_MAPS.includes(this.map.id)) return "เมืองหลักตีกันไม่ได้";
    if (p.dead || q.dead) return "ตอนนี้โจมตีไม่ได้";
    if (Date.now() < (q.pkShieldUntil ?? 0)) return `${q.name} มีเกราะอมตะหลังเกิดใหม่`;
    if (p.level < PK_MIN_LEVEL || q.level < PK_MIN_LEVEL) return `ตีผู้เล่นได้ตั้งแต่ Lv.${PK_MIN_LEVEL}`;
    if (Math.abs(p.level - q.level) > PK_LEVEL_GAP) return `เลเวลห่างกันเกิน ${PK_LEVEL_GAP} ตีกันไม่ได้`;
    if (p.party?.members?.includes(q.userId)) return "ตีเพื่อนในปาร์ตี้ไม่ได้";
    if (p.gTag && p.gTag === q.gTag) return "ตีคนในกิลด์เดียวกันไม่ได้";
    return null;
  }
  /** ผู้เล่นที่ตีได้ใกล้สุดในวงบอท (ช่อง PK) */
  /** q ตีเราภายใน PK_REVENGE_MS ที่ผ่านมา (โหมดบอทตีสวน) */
  private pkHitMe(p: Player, qid: string): boolean { return Date.now() - (p.pkHitBy?.get(qid) ?? -Infinity) <= PK_REVENGE_MS; }
  private nearestFoe(p: Player): string | null {
    const a = this.autoArea(p);
    let best: string | null = null, bestD = Infinity;
    for (const q of this.players.values()) {
      if (q === p || this.pkBlock(p, q) || (!this.rk && Math.hypot(q.x - a.cx, q.y - a.cy) > a.r)) continue;   // สนามดวล: ไม่จำกัดวงบอท (จุดเกิด 2 ฝั่งห่าง ~78 ช่อง)
      if (p.autoPkRevenge && !this.rk && !this.pkHitMe(p, q.id)) continue;   // โหมดตีสวน: เฉพาะคนที่เพิ่งตีเรา
      const d = cheb(p.x, p.y, q.x, q.y);
      if (d < bestD) { bestD = d; best = q.id; }
    }
    return best;
  }
  /** กดสกิลโจมตีตอนเล็งผู้เล่น (target เป็น id ผู้เล่น หรือเป้าปัจจุบันเป็นผู้เล่น) → ตั้งสกิลค้างให้ pkTick ใช้เมื่อเข้าระยะ · true = จัดการแล้ว */
  private pkSkillAim(p: Player, id: string, target: unknown): boolean {
    const q = this.players.get(String(target)) ?? (p.target?.startsWith("pk:") && !this.mobs.has(String(target)) ? this.players.get(p.target.slice(3)) : undefined);
    if (!q || q === p) return false;
    const why = this.pkBlock(p, q);
    if (why) { this.send(p, { t: "notice", text: why }); return true; }
    p.pickup = null; p.talk = null; p.skill = id;
    if (p.target !== `pk:${q.id}`) { p.target = `pk:${q.id}`; p.chaseKey = null; this.send(p, { t: "target", id: q.id }); }
    return true;
  }
  /** ไล่/ตีผู้เล่นเป้าหมาย (ตีธรรมดาตาม ASPD · สกิลที่กด/บอทเลือกใช้เมื่อพร้อม · ระยะเท่าตีมอน) */
  private pkTick(p: Player, now: number) {
    const q = this.players.get(p.target!.slice(3));
    const stop = (why?: string) => { p.target = null; p.skill = null; this.send(p, { t: "target", id: null }); if (why) this.send(p, { t: "notice", text: why }); };
    if (!q) { stop(); return; }
    if (p.auto && ((p.autoPk === false && !this.rk) || p.autoBuffOnly)) { stop(); return; }   // สนามดวล: ตีคู่ดวลเสมอ   // บอทตั้ง "ตีมอนอย่างเดียว" (หรือบัฟอย่างเดียว) แต่ยังค้างเป้าผู้เล่น (เล็งไว้ก่อนเปิดบอท / ค่าบอทมาถึงช้ากว่า auto ตอนเข้าแมพ) = เลิกไล่ (ผู้เล่นแจ้ง 2026-10-30 "รีบอท ตั้งตีมอน มันก็ไปตีคน")
    const why = this.pkBlock(p, q);
    if (why) { stop(q.dead || p.auto ? undefined : why); return; }
    if (p.auto && !this.rk) { const a = this.autoArea(p); if (Math.hypot(q.x - a.cx, q.y - a.cy) > a.r + 2) { stop(); return; } }   // บอท: เป้าออกนอกวง = เลิกไล่ (สนามดวลไล่ทั่วแมพ)
    if (p.auto && p.autoSkill !== false && !p.skill && now >= p.nextAttackAt) { const sk = this.pickAutoSkill(p, now); if (sk) p.skill = sk; }
    const qm = q as unknown as Mob;
    const range = this.engageRange(p);
    if (this.inReach(p, qm, range)) {
      if (p.path.length) this.setPath(p, [], now);
      if (p.skill && this.skillUsable(p, p.skill, now)) { if (this.pkCast(p, q, now)) return; }
      else if (p.skill && now >= p.nextAttackAt) p.skill = null;
      if (!p.skill && now >= p.nextAttackAt && this.inReach(p, qm, this.engageRange(p))) this.pkHit(p, q, now);
      return;
    }
    const key = `${q.x},${q.y}`;
    if (p.chaseKey !== key || p.path.length === 0) {
      p.chaseKey = key;
      const s = this.stepCell(p);
      const path = pathNear(this.map, s.x, s.y, q.x, q.y, range);
      if (!path) { stop("ไปถึงเป้าหมายไม่ได้"); return; }
      this.repath(p, path, now);
    }
  }
  /** ช่อง PK: ไล่/ตีผีที่ผู้เล่นอื่นเรียก (ตีธรรมดาตาม ASPD · ผีไม่มีหลบ/DEF ของตัวเอง ใช้ DEF ของเจ้าของ เหมือนตอนมอนตีผี) · ผีตาย = หายไป */
  private summonFoeTick(p: Player, now: number) {
    const sm = this.summons.get(p.target!.slice(3)), ow = sm ? this.players.get(sm.owner) : undefined;
    const stop = (why?: string) => { p.target = null; p.skill = null; this.send(p, { t: "target", id: null }); if (why) this.send(p, { t: "notice", text: why }); };
    if (!sm || !ow || sm.hp <= 0) { stop(); return; }
    const why = this.pkBlock(p, ow);
    if (why) { stop(ow.dead ? undefined : why); return; }
    const range = this.engageRange(p), sx = sm as unknown as Mob;
    if (this.inReach(p, sx, range)) {
      if (p.path.length) this.setPath(p, [], now);
      if (now < p.nextAttackAt) return;
      p.nextAttackAt = now + p.der.aspdMs;
      const { dmg, crit, miss } = physicalAttack({ atk: this.atkOf(p), hit: p.der.hit, crit: p.der.crit, noMiss: isMagicClass(p.cls) }, { flee: 0, defPct: ow.der.defPct, defBonus: ow.der.defBonus });
      sm.hp = Math.max(0, sm.hp - dmg);
      this.broadcast({ t: "hit", src: p.id, dst: sm.id, dmg, crit, hp: sm.hp, miss });
      if (sm.hp === 0) { this.unsummon(sm, now, true); stop(); }
      return;
    }
    const key = `${sm.x},${sm.y}`;
    if (p.chaseKey !== key || p.path.length === 0) {
      p.chaseKey = key;
      const st = this.stepCell(p);
      const path = pathNear(this.map, st.x, st.y, sm.x, sm.y, range);
      if (!path) { stop("ไปถึงเป้าหมายไม่ได้"); return; }
      this.repath(p, path, now);
    }
  }
  private pkHit(p: Player, q: Player, now: number) {
    if (p.riding) this.mountSet(p, false, now);
    p.nextAttackAt = now + p.der.aspdMs;
    const { dmg, crit, miss } = physicalAttack(
      { atk: this.atkOf(p), hit: p.der.hit, minHit: PVP_MIN_HIT_PCT, crit: p.der.crit, noMiss: isMagicClass(p.cls), critMul: this.yanCritMul(p), elemMul: this.yanTosakan(p) },
      { flee: q.der.flee, defPct: 0, defBonus: 0, perfectDodge: q.der.perfectDodge },
    );
    const landed = this.pkDamage(p, q, dmg, crit, miss, now);
    if (landed && !q.dead && p.yan) { const ex = this.yanOnHit(p, q, dmg, crit, now, true); if (ex > 0 && !q.dead) this.pkDamage(p, q, ex, false, false, now); }   // โดนจริงเท่านั้น (หลบ/ลวงตา/มหาอุด = ไม่ติด) · ยันต์ใน PK (ตีซ้ำ/สายฟ้า/ระเบิด ผ่านสูตร PK)
    if (landed && !q.dead) {   // ปืนติดตัว "เจาะเกราะ!" (หลบด้วยยันต์ลวงตา/มหาอุด/หลบอาชีพ = ไม่ติด) ใช้กับผู้เล่นใน PK (ครึ่งแรง · ไม่ซ้อน)
      const pr = rollProc(p.cls, this.procRng());
      if (pr && pr.effect.type === "armor_break" && this.pkArmorBreak(p, q, pr.effect.pct, pr.effect.ms, now)) this.broadcast({ t: "proc", src: p.id, dst: q.id, id: pr.id, name: pr.name, color: pr.color });
    }
  }
  /** เกราะแตกบนผู้เล่น (PK): แรง × PK_BREAK_MUL · ไม่ซ้อน — มีเกราะแตกที่แรงกว่า/เท่ากันอยู่แล้ว = ไม่ทำ · อ่อนกว่า = แทนที่ */
  private pkArmorBreak(p: Player, q: Player, pct: number, ms: number, now: number): boolean {
    const power = pct * PK_BREAK_MUL;
    const cur = (q.fx ?? []).filter((x) => x.kind === "armor_break" && x.until > now);
    if (cur.some((x) => x.power * x.stacks >= power)) return false;
    if (q.fx) q.fx = q.fx.filter((x) => x.kind !== "armor_break");
    return this.applyFx(q, { kind: "armor_break", src: p.id, durationMs: ms, power, by: p.id }, now) !== "ignored";
  }
  /**
   * สกิลใส่ผู้เล่น (ช่อง PK · ผู้ใช้สั่ง 2026-10-21): ตรวจ ระดับ/SP/คูลดาวน์/มึน/ระยะ เหมือนตีมอน · ดาเมจ = ATK (หรือ MATK) × damagePct × จำนวนฮิต สูตรเดียวกับตีปกติ ใช้ค่าป้องกันของผู้เล่น
   * สกิลวง (รอบตัว/รอบเป้า) โดนผู้เล่นที่ตีได้ในรัศมีด้วย (ไม่เกิน maxTargets) · ไม่มีผลเสริม (มึน/พิษ/ชะลอ/พุ่ง) กับผู้เล่น · false = ใช้ไม่ได้ (ไม่หักอะไร)
   */
  private pkCast(p: Player, q: Player, now: number): boolean {
    const id = p.skill!;
    p.skill = null;
    const sk = Object.prototype.hasOwnProperty.call(SKILLS, id) ? SKILLS[id] : undefined;
    if (sk) {
      if (!this.starterOk(p) || p.sp < sk.sp || now < (p.skillReady[sk.id] ?? 0)) return false;
      const skCd = this.yanCd(p, sk.cooldownMs); p.sp -= this.yanSp(p, sk.sp); p.skillReady[sk.id] = now + skCd; p.nextAttackAt = now + p.der.aspdMs;
      const hits: { dmg: number; crit: boolean; miss: boolean }[] = [];
      for (let i = 0; i < sk.hits; i++) hits.push(physicalAttack({ atk: Math.max(1, Math.round(this.atkOf(p) * sk.power)), hit: p.der.hit, minHit: PVP_MIN_HIT_PCT, crit: p.der.crit, noMiss: isMagicClass(p.cls), critMul: this.yanCritMul(p) }, { flee: q.der.flee, defPct: 0, defBonus: 0, perfectDodge: q.der.perfectDodge }));
      this.pkDamage(p, q, hits.reduce((a, h) => a + h.dmg, 0), hits.some((h) => h.crit), hits.every((h) => h.miss), now, { skill: sk.id, hits, ...(skCd !== sk.cooldownMs ? { cd: skCd } : {}) }, true);
      this.send(p, { t: "stats", self: this.stats(p) });
      return true;
    }
    const d = STATUS_EFFECTS_ENABLED ? skillById(id) : undefined;
    const lv = d ? this.learnedLevel(p, d) : 0;
    if (!d || !lv || d.kind !== "active" || p.dead || isStunned(p.fx, now) || p.sp < (d.sp ?? 0) || now < (p.skillReady[d.id] ?? 0)) return false;
    const b = ACTIVE_BEHAVIOR[d.id];
    if (!b || b.shape === "heal_party") return false;
    const qm = q as unknown as Mob, around = b.shape === "aoe_self";
    const reach = around ? cheb(p.x, p.y, q.x, q.y) <= (d.radius ?? 1) : RANGED_ACTIVE ? this.inReach(p, qm, Math.max(skillRangeOf(d.id, p.cls), castRangeOf(d))) : cheb(p.x, p.y, q.x, q.y) <= castRangeOf(d);
    if (!reach) return false;
    // สกิลพุ่ง/แทงพุ่ง: เข้าประชิดผู้เล่นจริงเหมือนตอนตีมอน (ผู้ใช้สั่ง 2026-10-22 · มวย/ดาบคู่ปิดระยะกับสายยิง)
    const me = { x: p.x, y: p.y }, walkable = (x: number, y: number) => this.map.isWalkable(x, y);
    const stab = b.shape === "stab" ? planStab(me, qm, () => pathNear(this.map, me.x, me.y, q.x, q.y, PLAYER_RANGE), castRangeOf(d) + PLAYER_RANGE) : null;
    if (b.shape === "stab" && !stab) { if (p.auto) p.skillReady[d.id] = Math.max(p.skillReady[d.id] ?? 0, now + 1500); return false; }   // พุ่งไปถึงไม่ได้ (ถูกขวาง) = ยังไม่ใช้ · บอท: พักสกิลนี้ 1.5 วิ ให้เดินเข้า/ใช้สกิลอื่น (เดิมเลือกสกิลเดิมซ้ำทุก tick ยืนค้าง)
    const blinkMode = SKILL_BLINK[d.id];
    const blinkTo = blinkMode ? planBlink(me, qm, blinkMode, walkable, (x, y) => (x < 0 ? pathNear(this.map, me.x, me.y, q.x, q.y, 1) : pathNear(this.map, me.x, me.y, x, y, 0)), BLINK_MAX_STEPS) : null;
    p.sp -= this.yanSp(p, d.sp ?? 0);
    const cdr = Math.min(CDR_CAP_SRV, p.pathSt?.bonus.cdrPct ?? 0);
    p.lastCdMs = this.yanCd(p, Math.round((d.cooldownSec ?? 0) * 1000 * (1 - cdr / 100)));
    p.skillReady[d.id] = now + p.lastCdMs;
    p.nextAttackAt = Math.max(p.nextAttackAt, now + p.der.aspdMs, now + (fxCastMs(d.id) || SHAMAN_CAST_MS[d.id] || 0));
    const lockMs = skillMoveLockMs(d.id);
    if (lockMs > 0) { p.castUntil = now + lockMs; if (p.path.length) this.setPath(p, [], now); }
    const c = around ? p : q, multi = b.shape === "aoe_self" || b.shape === "aoe_target" || b.shape === "seq" || b.shape === "zone";
    const foes = [q];
    if (multi) for (const o of this.players.values()) {
      if (foes.length >= (d.maxTargets ?? 1)) break;
      if (o !== p && o !== q && !this.pkBlock(p, o) && cheb(c.x, c.y, o.x, o.y) <= (d.radius ?? 0)) foes.push(o);
    }
    const stabMove = !!stab?.moved && !SKILL_STAB_PASS[d.id]?.noMove;
    this.broadcast({ t: "cast", src: p.id, skill: d.id, name: d.name, lv, cd: p.lastCdMs, dst: q.id, ...(foes.length > 1 ? { tg: foes.map((o) => o.id) } : {}), ...(stabMove ? { to: stab!.cell } : {}), ...(blinkTo ? { to: blinkTo } : {}) });
    if (blinkTo) { p.x = blinkTo.x; p.y = blinkTo.y; p.path = []; p.chaseKey = null; }
    if (stabMove) { p.x = stab!.cell.x; p.y = stab!.cell.y; p.path = []; p.chaseKey = null; this.broadcast({ t: "move", id: p.id, from: me, path: stab!.path, moveMs: STAB_STEP_MS }); }
    const pct = damagePctAt(d, lv) * (d.hits ?? 1), magic = !!b.magic;
    const delay = SKILL_WINDUP_MS[d.id] ?? SKILL_HIT_PLAN[d.id]?.at[0] ?? 0;   // ดาเมจลงตอนเอฟเฟกต์กระแทก (ใกล้เคียงตีมอน)
    const land = (o: Player, t: number) => {
      if (p.dead || o.dead || this.players.get(p.id) !== p || this.players.get(o.id) !== o || this.pkBlock(p, o)) return;
      if (magic) { const hp0 = o.hp; if (!this.pkDamage(p, o, magicAttack({ matkMin: p.der.matkMin, matkMax: p.der.matkMax, pct }, { mdefPct: 0 }).dmg, false, false, t, undefined, true, true)) return; this.pkSkillExtras(p, o, d, lv, hp0 - o.hp, t); const mb = effectAt(d, "breakPct", lv) ?? 0; if (mb > 0 && !o.dead) this.pkArmorBreak(p, o, mb, Math.round((effectAt(d, "breakSec", lv) ?? 0) * 1000) || 8000, t); return; }   // MDEF หักหลังสุดใน pkDamage · สกิลเวทลดเกราะก็ใช้ได้
      const h = physicalAttack({ atk: Math.max(1, Math.round(this.atkOf(p) * (pct / 100))), hit: p.der.hit, minHit: PVP_MIN_HIT_PCT, crit: p.der.crit, noMiss: isMagicClass(p.cls), critMul: this.yanCritMul(p) }, { flee: o.der.flee, defPct: 0, defBonus: 0, perfectDodge: o.der.perfectDodge });
      const landed = this.pkDamage(p, o, h.dmg, h.crit, h.miss, t, undefined, true);
      const brk = effectAt(d, "breakPct", lv) ?? 0;   // สกิลลดเกราะใช้กับผู้เล่นใน PK (ครึ่งแรง · ไม่ซ้อน)
      if (brk > 0 && landed && !o.dead) this.pkArmorBreak(p, o, brk, Math.round((effectAt(d, "breakSec", lv) ?? 0) * 1000) || 8000, t);
    };
    for (const o of foes) { if (delay > 0) this.windups.push({ at: now + delay, run: (t) => land(o, t) }); else land(o, now); }
    this.send(p, { t: "stats", self: this.stats(p) });
    return true;
  }
  /** PK: ผลเสริมของสกิลเวทใส่ผู้เล่น (ผู้ใช้สั่ง 2026-10-29 "สกิลใหม่ของหมอผี PK ทำให้โดนด้วย"): ดูดเลือด (% ของดาเมจที่เข้าจริงหลังสูตร PK) · พิษ (แรงตามสัดส่วน PK เหมือนดาเมจตี · เลือดไม่ต่ำกว่า POISON_PLAYER_MIN_HP)
   *  ใช้กับสกิลที่มีค่า lifestealPct / poisonPct ในตาราง (ตอนนี้: วิญญาณหิวกระหาย / คำสาปทุกข์ทรมานของหมอผี · สายมนตร์ดำฤๅษี) */
  private pkSkillExtras(p: Player, o: Player, d: LearnableSkill, lv: number, dealt: number, at: number) {
    const steal = effectAt(d, "lifestealPct", lv) ?? 0;
    if (steal > 0 && dealt > 0 && !p.dead) { const h = Math.min(Math.round(dealt * steal / 100), p.maxHp - p.hp); if (h > 0) { p.hp += h; this.broadcast({ t: "heal", id: p.id, amount: h }); } }
    const poison = effectAt(d, "poisonPct", lv) ?? 0;
    if (poison > 0 && !o.dead && STATUS_EFFECTS_ENABLED) this.applyFx(o, { kind: "poison", src: p.id, durationMs: Math.round((effectAt(d, "poisonSec", lv) ?? 8) * 1000), power: pkScaleDamage(Math.max(1, Math.round(this.atkOf(p) * poison / 100))), by: p.id }, at);
  }
  /** ลดเลือดผู้เล่นจากการตี/สกิลของผู้เล่น · ล้ม = เสียเบี้ย 1% (ไม่เกิน 10,000) ให้คนฆ่า */
  /** ช่อง PK (ไม่ใช่ดันเจี้ยน/หอคอย): ใช้กฎฮีล/บัฟ PK (PK_HEAL · PK_CLASS) */
  /** ห้องดวลช่วงนับถอยหลัง/ต่อสู้ (ห้ามเติมเลือดทางอ้อม) */
  private rdLocked(): boolean { return !!this.rk && (this.rk.ph === "count" || this.rk.ph === "fight"); }
  private pkHealZone(): boolean { return ((isPkChannel(this.channel) || this.arena) && !this.dungeon && !this.tower) || !!this.rk || !!this.gs; }   // ห้องดวล = กฎช่อง PK
  /** แมพนัว (ลานประลอง PK ทั้งแมพ · shared/arenaConfig.ts) */
  private get arena(): boolean { return isArenaMap(this.map.id) && !this.dungeon && !this.tower; }
  /** ดาเมจที่ส่งเข้ามา = ยังไม่หักป้องกัน (DEF/MDEF หักหลังสุดที่นี่ หลังสูตรลดหลั่น/เพดาน · ใช้กับคริด้วย · ผู้ใช้ 2026-10-26 "def ไม่ค่อยมีผล") */
  private pkDamage(p: Player, q: Player, dmg: number, crit: boolean, miss: boolean, now: number, skillHit?: { skill: string; hits: { dmg: number; crit: boolean; miss: boolean }[]; cd?: number }, fromSkill = false, magic = false, src: string = p.id): boolean {   // คืน true = โดนจริง (ดาเมจเข้า) · ผู้เรียกใช้ตัดสินผลเสริม (พิษ/เกราะแตก) ไม่ให้ติดตอนหลบ/ลวงตา/มหาอุด
    if (q.dead) return false;
    if (!miss && dmg > 0 && this.yanAvoid(q, now, true)) { miss = true; dmg = 0; crit = false; if (skillHit) skillHit = { ...skillHit, hits: skillHit.hits.map((h) => ({ ...h, dmg: 0, crit: false, miss: true })) }; }   // ยันต์ลวงตา/มหาอุด (PK ครึ่งแรง)
    if (!miss && dmg > 0) dmg = Math.max(1, Math.round(dmg * this.yanOutMul(p, q, null)));   // ยันต์พยัคฆ์/ล่าเหยื่อ
    if (!miss && dmg > 0 && p.yan) { const ye = YAN_ELEM[p.yan.i], we = p.weaponEl ?? null; if (ye && we && (ye === "all" || ye === we)) dmg = Math.max(1, Math.round(dmg * (1 + p.yan.v / 100))); }   // ยันต์ธาตุ (ไฟ/น้ำ/ลม/ดิน/สุริยัน/ราตรี/พิรุณ) ใช้ใน PK ด้วย (เดิมมีผลเฉพาะตีมอน)
    if (!miss && dmg > 0 && !PK_DMG_ABS_ENABLED) dmg = this.cardIn(q, dmg, !isMagicClass(p.cls), p.weaponEl ?? null);   // การ์ดของคนโดน: ลดดาเมจกายภาพ / ต้านธาตุอาวุธคนตี (สูตรใหม่: หักหลังสูตรลดหลั่น ด้านล่าง)
    if (now < (p.pkShieldUntil ?? 0)) {   // ตีผู้เล่นคนอื่นระหว่างเกราะอมตะหลังเกิด = เกราะหายทันที (ผู้เล่นแจ้ง 2026-10-31 "เกิดมาอมตะ 5 วิ ตบตายอยู่ดี")
      p.pkShieldUntil = 0; p.graceUntil = Math.min(p.graceUntil ?? 0, now);
      this.send(p, { t: "notice", text: "โจมตีผู้เล่น · เกราะอมตะหายแล้ว" });
    }
    (q.pkHitBy ??= new Map()).set(p.id, now);   // จำคนที่ตีเรา (ตีเองหรือผีที่เรียก = เจ้าของ) · บอทโหมดตีสวน
    if (src === p.id) p.pkFoe = q.id;   // เราตีเอง (ไม่ใช่ผี): ผีจำเป้านี้ไว้ตีต่อ
    if (p.der.mobDmgPct) dmg = Math.round(dmg / (1 + p.der.mobDmgPct / 100));   // โบนัสดาเมจใส่มอน (พรปราบมาร/พระติดตัว) ไม่ใช้กับผู้เล่น
    const pc = pkClassOf(p.cls), qc = pkClassOf(q.cls);
    if (!miss && qc.dodge && !isMagicClass(p.cls) && Math.random() * 100 < qc.dodge) { miss = true; dmg = 0; crit = false; if (skillHit) skillHit = { ...skillHit, hits: skillHit.hits.map((h) => ({ ...h, dmg: 0, crit: false, miss: true })) }; }   // แอสหลบใน PK
    if (miss) this.yanDodged(q, now);   // ยันต์กวาง: หลบสำเร็จใน PK ได้บัฟด้วย (เดิมเฉพาะมอน)
    const raw = miss ? 0 : pkScaleDamage(dmg);   // ตีผู้เล่นแรง PK_DAMAGE_PCT% ของตีมอน
    // ดาเมจตามพลังแบบลดหลั่น + เพดานแข็ง (pkCurve) แล้วค่อยคูณสมดุลอาชีพ + แพ้ทาง (PK_CLASS · PK_COUNTER) — คูณหลังเพดาน ไม่งั้นคนของดีชนเพดานเท่ากันหมด ตัวคูณอาชีพไม่มีผล (2026-10-25)
    dmg = raw <= 0 ? 0 : Math.max(1, Math.round(pkPlayerCurve(raw, q.maxHp, q.level, fromSkill, Math.min(1, classTraitsOf(p.cls)?.atk ?? 1) /* ATK > 1 ไม่ขยายเพดาน */) * pc.dealt * qc.taken * pkCounterMul(p.cls, q.cls) * (1 - (magic ? Math.min(DEF_PCT_MAX, q.der.mdefPct) : pkDefense(q.der, DEF_PCT_MAX).defPct * (1 - this.yanPierce(p) / 100)) / 100)));   // ยันต์เจาะเกราะ   // ป้องกันหักหลังสุด (DEF% + VIT · หรือ MDEF% ฝั่งเวท)
    if (dmg > 0 && PK_DMG_ABS_ENABLED) dmg = this.cardIn(q, dmg, !isMagicClass(p.cls), p.weaponEl ?? null);   // การ์ดลดดาเมจ/ต้านธาตุ หักหลังสูตรลดหลั่นคู่กับ DEF = ได้ผลเต็ม % (ผู้ใช้สั่ง 2026-12-12 · เดิมหักก่อน ผลเหลือ ~ครึ่ง ชนเพดาน = ไม่มีผล)
    if (skillHit && !miss) { const sum = skillHit.hits.reduce((a, h) => a + h.dmg, 0) || 1; skillHit = { ...skillHit, hits: skillHit.hits.map((h) => ({ ...h, dmg: Math.round((dmg * h.dmg) / sum) })) }; }   // แบ่งยอดหลังเพดานตามสัดส่วนเดิมของแต่ละครั้ง
    if (this.gs && dmg > 0) dmg = Math.max(1, Math.round(dmg * this.gs.takenMul(this.gs.sideOf(q.userId))));   // ศึก: ฝ่ายป้องกันเสียป้อมทั้ง 2 = รับดาเมจ −10%
    if (dmg > 0) dmg = this.yanIn(q, dmg, magic ? null : pkDefense(q.der, DEF_PCT_MAX).defPct);   // ยันต์เกราะทอง/คชสาร (คชสารใช้ DEF ที่ PK หักจริง)
    p.hurtAt = now; q.hurtAt = now;
    p.pkAt = now; q.pkAt = now;
    q.hp = Math.max(0, q.hp - dmg);
    if (this.rk) { this.rk.onHit(p.userId, dmg, skillHit ? skillHit.hits.some((h) => h.crit) : crit); this.rk.push(false); }
    if (this.gs) { this.gs.playerDmg(p.userId, dmg); this.gs.active(p.userId); }   // ศึก: ดาเมจใส่ผู้เล่นรวมต่อฝ่าย (ตัดสินเสมอ)   // ห้องดวล: ดาเมจรวม/คริ + หลอดเลือดบน
    if (skillHit) this.broadcast({ t: "skill_hit", src: p.id, dst: q.id, skill: skillHit.skill, hits: skillHit.hits, hp: q.hp, ...(skillHit.cd !== undefined ? { cd: skillHit.cd } : {}) });
    else this.broadcast({ t: "hit", src, dst: q.id, dmg, crit, hp: q.hp, miss });   // src = ผีที่เรียก (ดาเมจคิดจากเจ้าของ)
    if (dmg > 0) { if (p.yan?.i === "chan") this.yanHeal(p, dmg * p.yan.v / 100); this.gcLeech(p, dmg); this.yanReflect(q, p, dmg, now, true); }   // ยันต์ดูดเลือด · หนามทุเรียน (PK)
    const landed = dmg > 0;
    if (q.hp > 0) { this.send(q, { t: "stats", self: this.stats(q) }); return landed; }
    if (this.immortalSave(q)) return landed;   // อมตะ: ไม่ตาย ไม่เสียเบี้ย ไม่นับตาย PK
    if (this.yanRevive(q, now, true)) return landed;   // ยันต์คงกระพัน (PK: HP ครึ่งหนึ่ง)
    const loss = this.arena || this.rk || this.gs ? 0 : pkMoneyLoss(q.money);   // ห้องดวล: ไม่เสียเบี้ย   // แมพนัว: ตายไม่เสียเบี้ย
    q.money -= loss; econ("pk_loss", -loss); q.saved = null;   // เบี้ยที่เสียหายไปเลย ไม่ให้คนฆ่า (ชุด C 2026-11-01: เดิมย้ายไปคนฆ่า = ใช้สองไอดีฆ่ากันเองโอนเบี้ยได้)
    if (!this.arena && !this.rk && !this.gs) q.pkDeaths = (q.pkDeaths ?? 0) + 1;   // ก่อน knockOut: revive_offer รู้ว่าต้องกลับเมือง (แมพนัวไม่นับ · คืนชีพฟรีในแมพ)
    if (this.arena) this.arenaKill(p, q, now);   // ขึ้นชื่อใครฆ่าใคร + นับอันดับรายวัน
    if (this.gs) this.gsKiller = { uid: p.userId, side: this.gs.sideOf(p.userId), name: p.name };   // ศึก: รายงาน "A ล้ม B" + นับฆ่า
    this.knockOut(q, `${p.name} (PK) โจมตี`, now);
    if (this.rk) this.rk.ko(q.userId);   // ห้องดวล: นับ K.O. ทันที (หลุดก่อน tick ถัดไปก็ยังนับ)
    else if (!this.gs) this.achs.pvpKill(p, q, now);   // ห้องศึกไม่นับความสำเร็จ PvP (เหมือนดวล)   // ความสำเร็จ: ชนะ PvP (ไม่นับในสนามดวล กันปั๊มกับไอดีรอง)
    q.pkDied = true;
    if (p.target === `pk:${q.id}`) { p.target = null; p.skill = null; this.send(p, { t: "target", id: null }); }
    this.send(p, { t: "stats", self: this.stats(p) });
    this.send(p, { t: "notice", text: `ล้ม ${q.name} ได้` });
    if (loss) this.send(q, { t: "notice", text: `ถูก ${p.name} ล้ม · เสียเบี้ย ${loss.toLocaleString("en-US")}` });
    return landed;
  }

  /** เลือดหมด → สลบอยู่กับที่ ยกเลิกเป้าหมาย/auto/เก็บของ มอนเลิกไล่ แล้วรอผู้เล่นกดกลับเมือง */
  // ---------- การ์ดมอน + สมุดปีก (shared/cardConfig.ts · shared/wingBook.ts · ผู้ใช้สั่ง 2026-11-01) ----------
  /** การ์ดที่มีผลของชิ้นนี้: ไม่เกินจำนวนช่องตามสี และชนิดช่องของการ์ดตรงกับช่องที่สวม */
  private instCards(i: ItemInst): (string | null)[] {
    const n = socketCount(i.roll?.q, i.id), cs = (i.cards ?? []).slice(0, n);
    while (cs.length < n) cs.push(null);
    return cs;
  }
  private cardFits(card: string, slot: string | null | undefined): boolean { const c = cardDefOf(card); return !!c && !!slot && CARD_SLOT_EQUIP[c.slot].includes(slot); }
  private cardModsFor(p: Player): CardMods {
    if (!CARDS_ENABLED) return emptyCardMods();
    const ids: string[] = [];
    for (const i of p.items) if (i.slot) for (const c of this.instCards(i)) if (c && this.cardFits(c, i.slot)) ids.push(c);
    return cardModsOf(ids);
  }
  /** บรรทัด fx ของการ์ดในอุปกรณ์ที่สวมที่ใช้ช่องการ์ดกาชา (การ์ดบอสดันเจี้ยน · shared/cardConfig.ts cardGcLinesOf) */
  private cardGcLinesFor(p: Player): string[] {
    if (!CARDS_ENABLED) return [];
    const ids: string[] = [];
    for (const i of p.items) if (i.slot) for (const c of this.instCards(i)) if (c && this.cardFits(c, i.slot)) ids.push(c);
    return cardGcLinesOf(ids);
  }
  /** ความเร็วเดินของผู้เล่น: อาชีพ → สัตว์ขี่ → การ์ด (+%) */
  private playerMoveMs(p: Player, cls: string | null | undefined): number {
    const kw = this.yv(p, "kwang") && (p.fx ?? []).some((x) => x.kind === "yan_kwang" && x.until > Date.now()) ? this.yv(p, "kwang") : 0;   // ยันต์กวางทอง: หลบสำเร็จ ความเร็วเดิน +v% 3 วิ
    const base = mountMoveMs(classMoveMs(PLAYER_MOVE_MS, cls), p.riding ? p.rideId ?? MOUNT_ID : null), mv = (p.cardMods?.movePct ?? 0) + kw;
    return mv > 0 ? Math.max(1, Math.round(base / (1 + mv / 100))) : base;
  }
  /** ตัวคูณดาเมจขาออกจากการ์ด: ดาเมจกับบอส · ดาเมจธาตุ (ธาตุที่ตี) · ดาเมจสกิล */
  private cardOut(p: Player, def: { boss?: boolean; element?: string } | undefined, el: string | null | undefined, skill: boolean): number {
    const c = p.cardMods;
    const vs = def?.element && p.amu?.vsEl[def.element as keyof PuroiAbilFx["vsEl"]] ? 1 + (p.amu.vsEl[def.element as keyof PuroiAbilFx["vsEl"]] ?? 0) / 100 : 1;   // พระเครื่อง: ตีมอนธาตุ X
    if (!c) return vs;
    return vs * (def?.boss ? 1 + c.bossDmgPct / 100 : 1) * (el ? 1 + (c.elemDmg[el as keyof typeof c.elemDmg] ?? 0) / 100 : 1) * (skill ? 1 + c.skillDmgPct / 100 : 1);
  }
  /** โอกาสคริของผู้เล่นต่อเป้านี้: ค่าปกติ + พระเครื่อง "คริติคอลใส่บอส" เมื่อเป้าเป็นบอส */
  private critVs(p: Player, def: { boss?: boolean } | undefined): number { return p.der.crit + (def?.boss ? p.amu?.bossCrit ?? 0 : 0); }
  /** ดาเมจที่ผู้เล่นโดนจากบอส (พระเครื่อง "ลดดาเมจจากบอส") · ไม่ใช่บอส/ไม่มีพระ = เท่าเดิม */
  private bossInMul(p: Player, def: { boss?: boolean; bossFight?: boolean } | undefined): number {
    const r = def?.boss || def?.bossFight ? p.amu?.bossReduce ?? 0 : 0;
    const low = (p.amu?.lowHp ?? 0) > 0 && p.hp < p.maxHp * 0.3 ? 1 - p.amu!.lowHp! / 100 : 1;   // มงกุฎเกล็ดเพชรแดง: HP ต่ำกว่า 30% ลดดาเมจที่ได้รับเพิ่ม 10% (ทุกแหล่งจากมอน/บอส)
    return (r > 0 ? Math.max(0.1, 1 - r / 100) : 1) * low;
  }
  /** ดาเมจขาเข้าหลังการ์ด: ลดดาเมจกายภาพ (เพดาน 60%) · ต้านธาตุของผู้ตี (เพดาน 60%) · โดนจริงอย่างน้อย 1 */
  private cardIn(p: Player, dmg: number, physical: boolean, el: string | null | undefined): number {
    const c = p.cardMods;
    if (!c || dmg <= 0) return dmg;
    const k = (physical ? 1 - Math.min(60, c.physReducePct) / 100 : 1) * (el ? 1 - Math.min(60, c.elemRes[el as keyof typeof c.elemRes] ?? 0) / 100 : 1);
    return k === 1 ? dmg : Math.max(1, Math.round(dmg * k));
  }
  private bookState(p: Player): BookState {
    const cards: Record<string, number> = {};
    const bound: Record<string, number> = {};   // การ์ดผูกตัวละคร (<การ์ด>_cb จากแลกผง) นับรวมใน cards ตามรหัสปกติ + แยกจำนวนใบผูกไว้โชว์
    for (const [item, n] of p.inv) { const d = n > 0 ? cardDefOf(item) : undefined; if (!d) continue; cards[d.id] = (cards[d.id] ?? 0) + n; if (isBoundCard(item)) bound[d.id] = (bound[d.id] ?? 0) + n; }
    const equip = p.items.filter((i) => i.slot).map((i) => ({ slot: i.slot as string, inst: i.id, item: i.item, q: i.roll?.q ?? 0, sockets: CARDS_ENABLED && cardsColumnReady() ? this.instCards(i) : [] }));
    const reg = p.quests.wingBook ?? [];
    const inBag = [...WING_BOOK_BY_ITEM.values()].filter((w) => !reg.includes(w.kind) && (p.inv.get(w.item) ?? 0) > 0).map((w) => w.kind);
    const seen = (p.quests.cardSeen ??= []);   // การ์ดที่มีอยู่ (กระเป๋า/ช่องอุปกรณ์) = เคยได้เสมอ · บางทางได้ของไม่ผ่าน give() เช่นรับจากจดหมาย (ผู้ใช้แจ้งบัค 2026-11-01)
    const gcEq = p.gc ? Object.values(p.gc.eq) : [];   // การ์ดกาชาที่ใส่ในช่องตัวละคร = เคยได้
    for (const raw of [...Object.keys(cards), ...p.items.flatMap((i) => i.cards ?? []), ...gcEq]) { const id = cardDefOf(raw)?.id; if (id && !seen.includes(id)) { seen.push(id); p.saved = null; } }
    return { cards, bound, seen, equip, wings: { registered: reg, inBag }, bonus: wingBookBonus(reg), book: this.cbookSrv.wire(p), ...(p.gc ? { gcEq: { ...p.gc.eq } } : {}) };
  }
  private bookSend(p: Player) { this.send(p, { t: "book_state", s: this.bookState(p) }); }
  private cardBusy = new Set<string>();
  /** ใส่การ์ดลงช่อง: การ์ดในกระเป๋า · อุปกรณ์ที่สวมอยู่ · ชนิดช่องตรง · ช่องว่าง · บันทึกช่องทันที (การ์ดในกระเป๋าบันทึกรอบปกติ) */
  /** ใส่การ์ดที่ช่างตีบวก (แพ็ก blacksmith v2 · ผู้ใช้เลือก 2026-11-01): อุปกรณ์ชิ้นไหนก็ได้ (กระเป๋า/ที่สวม · ของลงตลาดไม่อยู่ใน p.items) 1 ช่อง
   *  ชนิดช่องตรงการ์ด · ช่องเต็มต้องถอดก่อน · เบี้ย ดาว × 20,000 · บันทึก การ์ดในช่อง + การ์ดในกระเป๋า + เบี้ย batch เดียวก่อนเปลี่ยนในหน่วยความจำ */
  private async cardInsert(p: Player, reqIdRaw: unknown, card: string, instId: string) {
    const reqId = String(reqIdRaw ?? "").slice(0, 40);
    const err = (code: CardErrorCode) => { this.send(p, { t: "card_error", reqId, code }); this.send(p, { t: "notice", text: CARD_ERROR_TEXT[code] }); this.bookSend(p); };
    if (!CARDS_ENABLED || !cardsColumnReady() || !this.env.DB) return err("DISABLED");
    if (p.dead || this.cardBusy.has(p.id) || this.forgeBusy.has(p.userId) || p.shopBusy || this.cbookSrv.isBusy(p)) return err("BUSY");
    card = cardBaseId(card);   // ส่งรหัสปกติหรือแบบผูกมาก็ได้ · ใช้ใบผูกตัวละครก่อน (ใบผูกในช่องถอดแล้วกลับมาเป็นใบผูก)
    const c = CARD_BY_ID.get(card), i = p.items.find((x) => x.id === instId);
    if (!c || !i) return err(c ? "NOT_FOUND" : "BAD_REQUEST");
    if (isGachaCard(card)) return err("GACHA_CARD");   // การ์ดกาชาใส่ช่องของตัวละคร (กาชาการ์ด) ไม่ใช่ช่องบนชิ้นอุปกรณ์
    if (c.bookOnly) return err("BOOK_ONLY");   // การ์ดบอสดันเจี้ยน: ยังไม่มีเอฟเฟกต์ใส่อุปกรณ์ (ฝังสมุดได้อย่างเดียว)
    if (cardTotal(card, this.invCount(p)) < 1) return err("NO_CARD");
    if (!this.cardFitsItem(card, i.item)) return err("WRONG_SLOT");
    if (this.instCards(i)[0]) return err("SLOT_FULL");
    const cost = cardInsertCost(card);
    if (p.money < cost) return err("NO_MONEY");
    const [[use]] = cardSplit(card, 1, this.invCount(p));
    const next = [use], left = (p.inv.get(use) ?? 0) - 1, money = p.money - cost;
    this.cardBusy.add(p.id);
    try {
      const db = this.env.DB;
      await db.batch([
        cardsStatement(db as unknown as D1Like, p.userId, i.id, next) as unknown as D1PreparedStatement,
        db.prepare(UPSERT_STACK_SQL).bind(p.userId, use, left),
        db.prepare("UPDATE characters SET money = ? WHERE user_id = ?").bind(money, p.userId),
      ]);
    } catch (e) { console.error("card insert save failed", e); return err("SAVE_FAILED"); }
    finally { this.cardBusy.delete(p.id); }
    if (this.players.get(p.id) !== p || !p.items.includes(i)) return;
    i.cards = next; p.inv.set(use, Math.max(0, (p.inv.get(use) ?? 0) - 1)); p.money -= cost; econ("card_insert", -cost);
    console.info("[card] ใส่", p.name, i.item, i.id, use, i.slot ?? "กระเป๋า");
    this.gearChanged(p);   // ส่ง inv/stats (ชิ้นที่สวมอยู่ได้ค่าการ์ดทันที)
    this.send(p, { t: "card_result", reqId, op: "insert", inst: i.id, card: use, cost });
    this.spass.count(p, "card", 1);   // Siam Pass: ใส่การ์ด
    this.bookSend(p);
    this.questInvChanged(p);
  }
  /** ถอดการ์ด (แพ็ก blacksmith v2): ยันต์ถอดการ์ด 1 ใบ ไม่ใช้เบี้ย การ์ดคืนกระเป๋า */
  private async cardRemove(p: Player, reqIdRaw: unknown, instId: string) {
    const reqId = String(reqIdRaw ?? "").slice(0, 40);
    const err = (code: CardErrorCode) => { this.send(p, { t: "card_error", reqId, code }); this.send(p, { t: "notice", text: CARD_ERROR_TEXT[code] }); this.bookSend(p); };
    if (!CARDS_ENABLED || !cardsColumnReady() || !this.env.DB) return err("DISABLED");
    if (p.dead || this.cardBusy.has(p.id) || this.forgeBusy.has(p.userId) || p.shopBusy) return err("BUSY");
    const i = p.items.find((x) => x.id === instId);
    if (!i) return err("NOT_FOUND");
    const card = (i.cards ?? []).find((x): x is string => !!cardDefOf(x));   // ใบผูกตัวละครถอดแล้วคืนเป็นใบผูก
    if (!card) return err("NO_SLOT_CARD");
    if (pooledCount(UNCARD_ITEM, this.invCount(p)) < 1) return err("NO_UNCARD");
    const [[yItem]] = pooledSplit(UNCARD_ITEM, 1, this.invCount(p)), yLeft = (p.inv.get(yItem) ?? 0) - 1, cLeft = (p.inv.get(card) ?? 0) + 1;   // แบบผูกตัวละครก่อน
    this.cardBusy.add(p.id);
    try {
      const db = this.env.DB;
      await db.batch([
        cardsStatement(db as unknown as D1Like, p.userId, i.id, null) as unknown as D1PreparedStatement,
        db.prepare(UPSERT_STACK_SQL).bind(p.userId, yItem, yLeft),
        db.prepare(UPSERT_STACK_SQL).bind(p.userId, card, cLeft),
      ]);
    } catch (e) { console.error("card remove save failed", e); return err("SAVE_FAILED"); }
    finally { this.cardBusy.delete(p.id); }
    if (this.players.get(p.id) !== p || !p.items.includes(i)) return;
    i.cards = null; p.inv.set(yItem, Math.max(0, (p.inv.get(yItem) ?? 0) - 1)); this.give(p, card, 1);
    console.info("[card] ถอด", p.name, i.item, i.id, card);
    this.gearChanged(p);
    this.send(p, { t: "card_result", reqId, op: "remove", inst: i.id, card, cost: 0 });
    this.bookSend(p);
    this.questInvChanged(p);
  }
  /** การ์ดใส่ชิ้นนี้ได้ไหม (ชนิดช่องของการ์ด ↔ ช่องที่ชิ้นนี้ใส่ได้) */
  private cardFitsItem(card: string, item: string): boolean { const c = cardDefOf(card); return !!c && !c.bookOnly && slotsFor(item).some((s) => CARD_SLOT_EQUIP[c.slot].includes(s)); }
  /** เข้าเกม: ของที่ใส่การ์ดไว้เกิน 1 ใบ (ก่อนเปลี่ยนเป็น 1 ช่องทุกชิ้น) = ใบที่เกินคืนกระเป๋า */
  private trimCards(p: Player) {
    if (!CARDS_ENABLED || !cardsColumnReady() || !this.env.DB) return;
    for (const i of p.items) {
      const cs = (i.cards ?? []).filter((c): c is string => !!cardDefOf(c));
      if (cs.length <= 1 && (i.cards?.length ?? 0) <= 1) continue;
      for (const c of cs.slice(1)) this.give(p, c, 1);
      console.info("[card] ตัดการ์ดเกิน 1 ใบ", p.name, i.item, i.id, cs.join(","));
      i.cards = cs.length ? [cs[0]] : null; p.saved = null;
      void cardsStatement(this.env.DB as unknown as D1Like, p.userId, i.id, i.cards).first().catch((e) => console.error("trim cards failed", e));
    }
  }
  /** อุปกรณ์ออกจากตัว (ขาย/ตลาด/คลัง/ทิ้ง/หลอม): การ์ดที่ใส่อยู่กลับเข้ากระเป๋า และล้างช่องในฐานข้อมูล (ไม่ติดไปกับชิ้นนั้น) */
  private hasCards(i: ItemInst): boolean { return (i.cards ?? []).some((c) => !!c && !!cardDefOf(c)); }
  private releaseCards(p: Player, i: ItemInst, why: string) {
    const cs = (i.cards ?? []).filter((c): c is string => !!cardDefOf(c));
    if (!cs.length) return;
    console.info("[card] คืนกระเป๋า", why, p.name, i.item, i.id, cs.join(","));   // ผู้เล่นแจ้งการ์ดเด้งจากผ้าคลุม 2026-11-15 · เดิมไม่มี log
    for (const c of cs) this.give(p, c, 1);
    i.cards = null; p.saved = null;
    if (this.env.DB) void cardsStatement(this.env.DB as unknown as D1Like, p.userId, i.id, null).first().catch((e) => console.error("card release save failed", e));
    this.send(p, { t: "notice", text: `การ์ดในอุปกรณ์กลับเข้ากระเป๋า ${cs.length} ใบ` });
  }
  /** เก็บปีกเข้าสมุด: ปีกในกระเป๋าหายไป (ผู้ใช้สั่ง) · ได้โบนัสถาวรต่อตัวละคร */
  private wingRegister(p: Player, item: string, now: number) {
    const w = WING_BOOK_BY_ITEM.get(item);
    const no = (t: string) => { this.send(p, { t: "notice", text: t }); this.bookSend(p); };
    if (!WING_BOOK_ENABLED || p.dead) return;
    if (!w) return no("ไม่ใช่ปีกในสมุด");
    const reg = (p.quests.wingBook ??= []);
    if (reg.includes(w.kind)) return no("เก็บปีกนี้เข้าสมุดแล้ว");
    if ((p.inv.get(item) ?? 0) < 1) return no("ไม่มีปีกนี้ในกระเป๋า");
    if (p.wingKind === w.kind || (item === SPW_ITEM && isSpwKind(p.wingKind)) || (item === SW2_ITEM && isSw2Kind(p.wingKind))) { p.quests.wingSel = "off"; this.setWing(p, undefined); }   // ปีก Siam Pass สวมเป็น spw_<สี> แต่ช่องสมุดเป็น spw
    this.take(p, item, 1);
    reg.push(w.kind); p.saved = null;
    this.recalc(p, now);
    const b = WING_TIER_BONUS[w.tier];
    this.send(p, { t: "inv", items: this.invOf(p) });
    this.send(p, { t: "stats", self: this.stats(p) });
    this.send(p, { t: "notice", text: `เก็บ${w.name}เข้าสมุด · HP +${b.hp.toLocaleString("en-US")} · สเตตัสหลัก +${b.statPct}%` });
    this.bookSend(p);
  }
  /** เอาปีกออกจากสมุด (ผู้ใช้สั่ง 2026-11-01): ปีกกลับเข้ากระเป๋า 1 ชิ้น · โบนัสของปีกนั้นหายไป · เก็บเข้าใหม่ได้ */
  private wingUnregister(p: Player, item: string, now: number) {
    const w = WING_BOOK_BY_ITEM.get(item);
    const no = (t: string) => { this.send(p, { t: "notice", text: t }); this.bookSend(p); };
    if (!WING_BOOK_ENABLED || p.dead) return;
    if (!w) return no("ไม่ใช่ปีกในสมุด");
    const reg = p.quests.wingBook ?? [];
    if (!reg.includes(w.kind)) return no("ปีกนี้ไม่ได้อยู่ในสมุด");
    this.give(p, item, 1);
    p.quests.wingBook = reg.filter((k) => k !== w.kind); p.saved = null;
    this.recalc(p, now);
    this.send(p, { t: "inv", items: this.invOf(p) });
    this.send(p, { t: "stats", self: this.stats(p) });
    this.send(p, { t: "notice", text: `เอา${w.name}ออกจากสมุดแล้ว ปีกกลับเข้ากระเป๋า · โบนัสของปีกนี้หายไป` });
    this.bookSend(p);
  }

  /** ฝังการ์ดลงสมุด (server/src/cardBookServer.ts) */
  private cbookSrv: CardBookSrv = new CardBookSrv({
    db: () => (this.env.DB as unknown as PDb | undefined) ?? undefined,
    send: (p, m) => this.send(p as Player, m),
    here: (p) => this.players.get(p.id) === p,
    otherBusy: (p): boolean => { const q = p as Player; return this.cardBusy.has(q.id) || this.forgeBusy.has(q.userId) || !!q.shopBusy || !!q.enhBusy || this.gcSrv.isBusy(q); },
    give: (p, item, n) => { this.give(p as Player, item, n); (p as Player).saved = null; },
    changed: (p, stats) => {
      const q = p as Player;
      if (this.players.get(q.id) !== q) return;
      if (stats) { this.recalc(q); this.send(q, { t: "stats", self: this.stats(q) }); }
      this.send(q, { t: "inv", items: this.invOf(q) });
      this.bookSend(q);
      this.questInvChanged(q);
    },
  });

  /** กาชาการ์ด (server/src/cardGachaServer.ts) */
  private gcSrv: CardGachaSrv = new CardGachaSrv({
    db: () => (this.env.DB as unknown as PDb | undefined) ?? undefined,
    send: (p, m) => this.send(p as Player, m),
    here: (p) => this.players.get(p.id) === p,
    otherBusy: (p): boolean => { const q = p as Player; return this.cardBusy.has(q.id) || this.forgeBusy.has(q.userId) || !!q.enhBusy || this.cbookSrv.isBusy(q); },
    owner: (p) => this.ownerKey(p as Player),
    give: (p, item, n) => { this.give(p as Player, item, n); (p as Player).saved = null; },
    money: (p, delta, src) => { const q = p as Player; q.money += delta; econ(src, delta); q.saved = null; },
    gold: async (p) => { try { return (await this.env.DB!.prepare("SELECT gold FROM characters WHERE user_id = ?").bind(p.userId).first<{ gold: number }>())?.gold ?? null; } catch { return null; } },
    dust: (p) => (p as Player).cbook?.d ?? 0,
    changed: (p, stats) => {
      const q = p as Player;
      if (this.players.get(q.id) !== q) return;
      if (stats) this.recalc(q);
      this.send(q, { t: "stats", self: this.stats(q) });   // เบี้ย/ค่าพลัง
      this.send(q, { t: "inv", items: this.invOf(q) });
      this.bookSend(q);
      this.questInvChanged(q);
    },
    goldChanged: (p) => { const q = p as Player; void (async () => { try { const row = await loadMall(this.env.DB as unknown as PDb, q.userId, await this.ownerKey(q)); if (row && this.players.get(q.id) === q) this.send(q, this.mallStateMsg(q, row)); } catch { /* แถบทองอัปเดตรอบหน้า */ } })(); },
    announce: (text) => { if (this.env.CHAT_HUB) void this.chatHub().announce(text, 10).catch(() => {}); },
  });

  // ---------- Siam Pass (server/src/siamPassServer.ts) · ตัวเชื่อมกับ MapRoom ----------
  /** ชวนเพื่อน (server/src/referral.ts): กดรับ = ทอง + บัตรเข้ากระเป๋าตัวนี้ (DB ก้อนเดียวก่อน แล้วค่อยแก้หน่วยความจำ) */
  private refs = new RefSrv<Player>({
    db: () => (this.env.DB as unknown as PDb) ?? null,
    online: (p) => this.players.get(p.id) === p,
    send: (p, m) => this.send(p, m),
    give: (p, item, n) => { this.give(p, item, n); p.saved = null; },
    invChanged: (p) => { this.send(p, { t: "inv", items: this.invOf(p) }); this.send(p, { t: "stats", self: this.stats(p) }); this.questInvChanged(p); },
    goldChanged: async (p) => {
      try { const fresh = await loadMall(this.env.DB as unknown as PDb, p.userId, await this.ownerKey(p)); if (fresh && this.players.get(p.id) === p) { this.send(p, this.mallStateMsg(p, fresh)); this.send(p, { t: "premium", gold: fresh.gold, petUntil: p.petUntil ?? 0 }); } }
      catch { /* เห็นตอนเปิดร้านครั้งต่อไป */ }
    },
  });
  private spass = new SiamPassSrv<Player>({
    db: () => (this.env.DB as unknown as PDb) ?? null,
    online: (p) => this.players.get(p.id) === p,
    send: (p, m) => this.send(p, m),
    give: (p, item, n) => this.give(p, item, n),
    owner: (p) => this.ownerKey(p),
    invChanged: (p) => { this.send(p, { t: "inv", items: this.invOf(p) }); this.send(p, { t: "stats", self: this.stats(p) }); this.questInvChanged(p); },
    goldChanged: async (p) => {
      try { const fresh = await loadMall(this.env.DB as unknown as PDb, p.userId, await this.ownerKey(p)); if (fresh && this.players.get(p.id) === p) { this.send(p, this.mallStateMsg(p, fresh)); this.send(p, { t: "premium", gold: fresh.gold, petUntil: p.petUntil ?? 0 }); } }
      catch { /* เห็นตอนเปิดร้านครั้งต่อไป */ }
    },
    turtleGranted: (p) => { p.saved = null; this.mountSend(p); },
  });

  // ---------- สัตว์ขี่ (shared/mountConfig.ts · ผู้ใช้สั่ง 2026-11-01) ----------
  /** มีสัตว์ขี่ตัวนี้ไหม (ไม่ระบุ = มีตัวใดตัวหนึ่ง) · ควาย = GM/รายชื่อ · ไก่ชนยักษ์ = เช่ายังไม่หมดอายุ */
  private mountOwned(p: Player, id?: MountId): boolean {
    if (!MOUNT_ENABLED) return false;
    if (id === MOUNT_ID) return ownsMount(p.userId) || p.quests.buffalo === true;   // GM หรือใช้ตั๋วควายศึกแล้ว
    if (id === ROOSTER_ID) return p.quests.roosterPerm === true || (p.quests.roosterUntil ?? 0) > Date.now();   // ถาวร หรือ เช่ายังไม่หมด
    if (id === TURTLE_ID) return p.quests.turtle === true;   // เต่ายักษ์ศึก (ถาวร · Siam Pass)
    if (id === ELEPHANT_ID) return p.quests.elephant === true || ownsMount(p.userId);   // ช้างเผือกน้อย: ยังไม่มีทางได้ · GM ทดสอบได้
    if (id === MONKEY_ID) return p.quests.monkey === true || ownsMount(p.userId);   // ลิงศึก: ยังไม่มีทางได้ · GM ทดสอบได้
    if (id === ANON_ID) return p.quests.anon === true || ownsMount(p.userId);   // ปลาอานนท์: ใช้ไอเทม mount_anon (Siam Pass ฤดู 2 พรีเมียมขั้น 1) · GM ทดสอบได้
    return ownsMount(p.userId) || p.quests.buffalo === true || p.quests.roosterPerm === true || (p.quests.roosterUntil ?? 0) > Date.now() || p.quests.turtle === true || p.quests.elephant === true || p.quests.monkey === true || p.quests.anon === true;
  }
  /** ตัวที่เลือกไว้ (ยังมีอยู่) · ไม่ได้เลือก/หมดแล้ว = ตัวแรกที่มี */
  private mountSel(p: Player): MountId {
    const s = p.quests.mountSel;
    if (isMountId(s) && this.mountOwned(p, s)) return s;
    return this.mountOwned(p, MOUNT_ID) ? MOUNT_ID : this.mountOwned(p, ROOSTER_ID) ? ROOSTER_ID : this.mountOwned(p, TURTLE_ID) ? TURTLE_ID : this.mountOwned(p, ELEPHANT_ID) ? ELEPHANT_ID : this.mountOwned(p, MONKEY_ID) ? MONKEY_ID : this.mountOwned(p, ANON_ID) ? ANON_ID : ROOSTER_ID;
  }
  private rideSkin(p: Player): string { return p.rideId === ROOSTER_ID ? ROOSTER_SKIN : p.rideId === TURTLE_ID ? TURTLE_SKIN : p.rideId === ELEPHANT_ID ? ELEPHANT_SKIN : p.rideId === MONKEY_ID ? MONKEY_SKIN : p.rideId === ANON_ID ? ANON_SKIN : p.saddle ?? SADDLE_FREE; }
  private mountSaddles(_p: Player): SaddleKey[] { return [...SADDLE_KEYS]; }   // คนมีควายใช้ชุดอานได้ทุกสี (ผู้ใช้สั่ง 2026-11-02 · เอาออกจากร้านทอง)
  private mountState(p: Player): MountState {
    const owned = this.mountOwned(p), sel = this.mountSel(p);
    return { owned, riding: !!p.riding, skin: p.saddle ?? SADDLE_FREE, saddles: this.mountOwned(p, MOUNT_ID) ? this.mountSaddles(p) : [], speedPct: mountSpeedPct(p.riding ? p.rideId ?? sel : sel), sel,
      mounts: [{ id: MOUNT_ID, name: MOUNT_NAME, owned: this.mountOwned(p, MOUNT_ID), speedPct: MOUNT_SPEED_PCT }, { id: ROOSTER_ID, name: ROOSTER_NAME, owned: this.mountOwned(p, ROOSTER_ID), speedPct: ROOSTER_SPEED_PCT, ...(p.quests.roosterUntil && !p.quests.roosterPerm ? { until: p.quests.roosterUntil } : {}) }, { id: TURTLE_ID, name: TURTLE_NAME, owned: this.mountOwned(p, TURTLE_ID), speedPct: TURTLE_SPEED_PCT }, { id: ELEPHANT_ID, name: ELEPHANT_NAME, owned: this.mountOwned(p, ELEPHANT_ID), speedPct: ELEPHANT_SPEED_PCT }, { id: MONKEY_ID, name: MONKEY_NAME, owned: this.mountOwned(p, MONKEY_ID), speedPct: MONKEY_SPEED_PCT }, { id: ANON_ID, name: ANON_NAME, owned: this.mountOwned(p, ANON_ID), speedPct: ANON_SPEED_PCT }] };
  }
  private mountSend(p: Player) { this.send(p, { t: "mount_state", s: this.mountState(p) }); }
  /** เข้าแมพ: ชุดอานที่เลือกไว้ (ยังมีอยู่) + ขี่ต่อถ้าออก/วาปตอนขี่ */
  private mountRestore(p: Player) {
    const sel = p.quests.saddleSel;
    p.saddle = isSaddleKey(sel) && this.mountSaddles(p).includes(sel) ? sel : SADDLE_FREE;
    p.riding = this.mountOwned(p) && p.quests.mounted === true && !p.dead;
    p.rideId = p.riding ? this.mountSel(p) : undefined;
  }
  /** ขึ้น/ลง (ตรวจแล้ว) · ความเร็วเดินใหม่ผ่าน fxChanged (เดินอยู่ = ส่ง path ความเร็วใหม่) · บอกทุกคนในห้อง */
  private mountSet(p: Player, on: boolean, now: number) {
    if (!!p.riding === on) return;
    p.riding = on; p.rideId = on ? this.mountSel(p) : undefined;
    p.quests.mounted = on || undefined; p.saved = null;
    this.broadcast({ t: "mount", id: p.id, skin: on ? this.rideSkin(p) : null });
    this.fxChanged(p, now, false);
    this.mountSend(p);
  }
  private mountRide(p: Player, on: boolean, now: number) {
    if (!on) { this.mountSet(p, false, now); return; }
    if (!this.mountOwned(p)) { this.send(p, { t: "notice", text: "ยังไม่มีสัตว์ขี่" }); this.mountSend(p); return; }
    if (p.dead || p.warping) return;
    if (this.skillBusy(p, now) || now - (p.pkAt ?? -Infinity) < PK_WARP_LOCK_MS) { this.send(p, { t: "notice", text: "ขึ้นขี่ระหว่างต่อสู้ไม่ได้" }); this.mountSend(p); return; }
    this.mountSet(p, true, now);
    this.send(p, { t: "notice", text: `ขึ้นขี่${mountNameOf(p.rideId ?? MOUNT_ID)} · เดินเร็วขึ้น ${mountSpeedPct(p.rideId ?? MOUNT_ID)}%` });
  }
  /** เลือกตัวที่จะขี่ (ขี่อยู่ = สลับตัวทันที) */
  private mountSelect(p: Player, id: MountId, now: number) {
    if (!this.mountOwned(p, id)) { this.send(p, { t: "notice", text: id === ROOSTER_ID ? "ยังไม่มีไก่ชนยักษ์ (เช่าที่ร้านทอง)" : id === TURTLE_ID ? "ยังไม่มีเต่ายักษ์ศึก (รางวัล Siam Pass พรีเมียมขั้น 1)" : id === ELEPHANT_ID ? `ยังไม่มี${ELEPHANT_NAME} (เร็ว ๆ นี้)` : id === ANON_ID ? `ยังไม่มี${ANON_NAME} (รางวัล Siam Pass ฤดูกาล 2 พรีเมียมขั้น 1)` : id === MONKEY_ID ? `ยังไม่มี${MONKEY_NAME} (เร็ว ๆ นี้)` : "ยังไม่มีสัตว์ขี่ตัวนี้" }); this.mountSend(p); return; }
    p.quests.mountSel = id; p.saved = null;
    if (p.riding && p.rideId !== id) { p.rideId = id; this.broadcast({ t: "mount", id: p.id, skin: this.rideSkin(p) }); this.fxChanged(p, now, false); }
    this.mountSend(p);
  }
  /** ไก่ชนยักษ์หมดอายุระหว่างขี่ = ลงจากหลัง (ตรวจใน tick ทุกรอบเบา ๆ) */
  private mountExpire(p: Player, now: number) {
    if (p.riding && p.rideId === ROOSTER_ID && !p.quests.roosterPerm && (p.quests.roosterUntil ?? 0) <= now) { this.mountSet(p, false, now); this.send(p, { t: "notice", text: `${ROOSTER_NAME}หมดอายุแล้ว เช่าต่อได้ที่ร้านทอง` }); }
  }
  /** แจกยันต์รีออฟจากในเกม (บอสแมพ/หอคอย) เข้ากระเป๋าทันที + แจ้งเตือน · ไม่มีของ = ไม่ทำอะไร */
  private ysGive(p: Player, got: YsDrop[], from: string) {
    const ok = got.filter((d) => ITEMS[d.item] && d.count > 0);
    if (!ok.length) return;
    for (const d of ok) this.give(p, d.item, d.count);
    this.send(p, { t: "inv", items: this.invOf(p) });
    this.send(p, { t: "notice", text: `${from}: ได้รับ ${ok.map((d) => `${ITEMS[d.item].name} ×${d.count}`).join(", ")}` });
  }
  /** ใช้ตั๋วควายศึก: ได้ควายศึกถาวรต่อตัวละคร · มีอยู่แล้ว = ไม่หักตั๋ว */
  private useBuffaloPass(p: Player, item: string) {
    if ((p.inv.get(item) ?? 0) < 1 || !ITEMS[item]?.buffaloPass) return;
    if (this.mountOwned(p, MOUNT_ID)) { this.send(p, { t: "notice", text: `มี${MOUNT_NAME}อยู่แล้ว` }); return; }
    this.take(p, item, 1);
    p.quests.buffalo = true; p.quests.mountSel = MOUNT_ID; p.saved = null;
    this.send(p, { t: "inv", items: this.invOf(p) });
    this.send(p, { t: "notice", text: `ได้${MOUNT_NAME}แล้ว (ถาวร) · กด R หรือปุ่มสัตว์ขี่เพื่อขี่` });
    this.mountSend(p);
  }
  /** ใช้บัตรช้างเผือกน้อย: ได้ช้างเผือกน้อยถาวรต่อตัวละคร · มีอยู่แล้ว = ไม่หักบัตร */
  private useElephPass(p: Player, item: string) {
    if ((p.inv.get(item) ?? 0) < 1 || !ITEMS[item]?.elephPass) return;
    if (p.quests.elephant === true) { this.send(p, { t: "notice", text: `มี${ELEPHANT_NAME}อยู่แล้ว` }); return; }
    this.take(p, item, 1);
    p.quests.elephant = true; p.quests.mountSel = ELEPHANT_ID; p.saved = null;
    this.send(p, { t: "inv", items: this.invOf(p) });
    this.send(p, { t: "notice", text: `ได้${ELEPHANT_NAME}แล้ว (ถาวร) · กด R หรือปุ่มสัตว์ขี่เพื่อขี่` });
    this.mountSend(p);
  }
  /** ใช้ไอเทมสัตว์ขี่ปลาอานนท์ (รางวัล Siam Pass ฤดู 2 พรีเมียมขั้น 1): ได้ปลาอานนท์ถาวรต่อตัวละคร · มีอยู่แล้ว = ไม่หักไอเทม */
  private useAnonPass(p: Player, item: string) {
    if ((p.inv.get(item) ?? 0) < 1 || !ITEMS[item]?.anonPass) return;
    if (p.quests.anon === true) { this.send(p, { t: "notice", text: `มี${ANON_NAME}อยู่แล้ว` }); return; }
    this.take(p, item, 1);
    p.quests.anon = true; p.quests.mountSel = ANON_ID; p.saved = null;
    this.send(p, { t: "inv", items: this.invOf(p) });
    this.send(p, { t: "notice", text: `ได้${ANON_NAME}แล้ว (ถาวร) · ความเร็วเดิน +${ANON_SPEED_PCT}% · กด R หรือปุ่มสัตว์ขี่เพื่อขี่` });
    this.mountSend(p);
  }
  /** ใช้ไอเทมฉายา (รางวัล Siam Pass · ITEMS[].achTitle): ปลดฉายาในหน้าความสำเร็จ + ใส่ให้เลย · มีฉายานี้แล้ว = ไม่หักไอเทม */
  private useTitleItem(p: Player, item: string) {
    const id = ITEMS[item]?.achTitle;
    if (p.dead || (p.inv.get(item) ?? 0) < 1 || id === undefined) return;
    const a = ACH_BY_ID.get(id);
    if (!a?.metric) return;
    if (!this.achs.passTitle(p, a.metric, id)) { this.send(p, { t: "notice", text: `มีฉายา「${a.title}」อยู่แล้ว ดูได้ที่หน้าความสำเร็จ` }); return; }
    this.take(p, item, 1); p.saved = null;
    this.send(p, { t: "inv", items: this.invOf(p) });
    this.send(p, { t: "notice", text: `ได้ฉายา「${a.title}」แล้ว ใส่ให้เลย · เปลี่ยน/ถอดได้ที่หน้าความสำเร็จ` });
  }
  /**
   * แจกช้างเผือกน้อยฟรี (shared/mountConfig.ts ELEPH_GIFT_*): ตัวละครที่เข้าเกมตั้งแต่ ELEPH_GIFT_FROM ได้บัตร ×1 ทางจดหมาย (ไม่หมดอายุ) ครั้งเดียวต่อตัวละคร
   * สิทธิ์ = แถว mall_log req "eleph_gift:<uid#created_at>" (PK: เข้าพร้อมกัน/เซิร์ฟล่มก่อนบันทึกธง ก็ไม่ส่งซ้ำ) · ธง quests.elephGift = ไม่ต้องถามฐานทุกครั้งที่ย้ายแมพ
   * มีช้างอยู่แล้ว (ใช้บัตรแล้ว) = ตั้งธงเฉย ๆ ไม่ส่ง · ส่งจดหมายไม่สำเร็จ = ลบแถวสิทธิ์ ลองใหม่ตอนเข้าเกมครั้งหน้า
   */
  private async elephGift(p: Player): Promise<void> {
    const now = Date.now();
    if (!ELEPH_GIFT_ENABLED || !this.env.DB || now < ELEPH_GIFT_FROM || p.quests.elephGift === true) return;
    const done = () => { p.quests.elephGift = true; p.saved = null; };
    if (p.quests.elephant === true) { done(); return; }
    const db = this.env.DB;
    try {
      const owner = await this.ownerKey(p), req = `${ELEPH_GIFT_PRODUCT}:${owner}`;
      const r = await db.batch([db.prepare("INSERT OR IGNORE INTO mall_log (req, user_id, product, qty, gold, created_at) VALUES (?, ?, ?, 1, 0, ?)").bind(req, owner, ELEPH_GIFT_PRODUCT, now)]);
      if ((r[0]?.meta?.changes ?? 0) < 1) { done(); return; }   // ตัวละครนี้ได้ไปแล้ว
      const id = await sendMail(db as unknown as PDb, p.userId, { title: ELEPH_GIFT_MAIL.title, body: `${ELEPH_GIFT_MAIL.body}\nสำหรับตัวละคร: ${p.name}`, from: ELEPH_GIFT_MAIL.from, items: [{ item: ELEPH_GIFT_ITEM, qty: 1 }], ttlMs: ELEPH_GIFT_TTL_MS }, now);
      if (id === null) { await db.batch([db.prepare("DELETE FROM mall_log WHERE req = ?").bind(req)]); console.error("[eleph-gift] ส่งจดหมายไม่สำเร็จ", p.userId.slice(0, 8)); return; }
      done();
      if (!this.players.has(p.id)) return;
      this.send(p, { t: "notice", text: `ของขวัญ: ${ELEPHANT_NAME} (สัตว์ขี่ถาวร) ส่งเข้ากล่องจดหมายแล้ว` });
      void this.mailUnread(p, Date.now());
    } catch (e) { console.error("[eleph-gift] failed", p.userId.slice(0, 8), e); }
  }
  /** ใช้ตั๋วไก่ชนยักษ์: ต่ออายุ ROOSTER_RENT_DAYS วัน (นับต่อจากวันหมดเดิมถ้ายังไม่หมด) */
  private useRoosterTicket(p: Player, item: string, now: number) {
    if ((p.inv.get(item) ?? 0) < 1 || !ITEMS[item]?.roosterRent) return;
    const days = ITEMS[item].roosterDays ?? ROOSTER_RENT_DAYS;   // 0 = ถาวร (rooster_perm · ผู้ใช้สั่ง 2026-11-02)
    if (p.quests.roosterPerm) { this.send(p, { t: "notice", text: `มี${ROOSTER_NAME}ถาวรอยู่แล้ว` }); return; }
    this.take(p, item, 1);
    if (days <= 0) p.quests.roosterPerm = true;
    else p.quests.roosterUntil = Math.max(now, p.quests.roosterUntil ?? 0) + days * 86_400_000;
    p.saved = null;
    if (!this.mountOwned(p, MOUNT_ID)) p.quests.mountSel = ROOSTER_ID;
    this.send(p, { t: "inv", items: this.invOf(p) });
    if (days <= 0) { this.send(p, { t: "notice", text: `ได้${ROOSTER_NAME}ถาวรแล้ว · กด R หรือปุ่มสัตว์ขี่เพื่อขี่` }); this.mountSend(p); return; }
    this.send(p, { t: "notice", text: `ได้${ROOSTER_NAME}แล้ว ใช้ได้ถึง ${new Date((p.quests.roosterUntil ?? now) + 7 * 3_600_000).toISOString().slice(0, 16).replace("T", " ")} · กด R หรือปุ่มสัตว์ขี่เพื่อขี่` });
    this.mountSend(p);
  }
  private mountSaddle(p: Player, k: SaddleKey, now: number) {
    if (!this.mountOwned(p, MOUNT_ID)) { this.send(p, { t: "notice", text: "ยังไม่มีสัตว์ขี่" }); return; }
    if (!this.mountSaddles(p).includes(k)) { this.send(p, { t: "notice", text: "ยังไม่มีชุดอานนี้" }); this.mountSend(p); return; }
    if (p.saddle === k) { this.mountSend(p); return; }
    p.saddle = k; p.quests.saddleSel = k; p.saved = null;
    if (p.riding && p.rideId === MOUNT_ID) this.broadcast({ t: "mount", id: p.id, skin: k });
    this.send(p, { t: "notice", text: `เปลี่ยนชุดอานเป็น ${SADDLE_NAMES[k]}` });
    this.mountSend(p);
    void now;
  }

  private knockOut(p: Player, cause: string, now: number) {
    const gk = this.gsKiller; this.gsKiller = null;
    if (!p.dead && this.immortalSave(p)) return;   // อมตะ (IMMORTAL_NAMES)
    if (!p.dead && this.yanRevive(p, now, false)) return;   // ยันต์คงกระพันชาตรี: ฟื้นทันที
    if (p.riding) this.mountSet(p, false, now);   // สลบ = ลงจากหลัง
    p.dead = true;
    p.pkDied = false;   // pkDamage ตั้งเป็น true หลังเรียก (ตายจากผู้เล่น)
    if (STATUS_EFFECTS_ENABLED) this.clearFx(p);   // ตาย: ล้างสถานะทั้งหมด (B2)
    for (const m of this.mobs.values()) if (m.aggro === p.id) this.dropAggro(m, now);
    if (p.path.length) this.setPath(p, [], now);
    p.chaseKey = null;
    p.pickup = null;
    p.talk = null;
    if (p.target) { p.target = null; this.send(p, { t: "target", id: null }); }
    if (p.auto) { p.auto = false; this.send(p, { t: "auto", on: false }); }
    this.broadcast({ t: "dead", id: p.id, cause });
    this.achs.died(p, now);   // ความสำเร็จ: ผ่านดันเจี้ยนโดยไม่ตาย
    this.send(p, { t: "stats", self: this.stats(p) });
    if (this.gs) this.gsDied(p, gk, now);   // ห้องศึก: ไม่มีคืนชีพ/กลับเมือง · รอเกิดใหม่ตามเวลา (gs_dead)
    if (DEATH_REVIVE_ENABLED && !this.rk && !this.gs) { p.deadAt = now; const free = this.vipFreeRevives(p, now); this.send(p, { t: "revive_offer", cost: free > 0 || this.arena ? 0 : reviveCost(p.level, this.revPaidToday(p, now)), autoMs: DEATH_AUTO_TOWN_MS, ...(this.isVip(p, now) ? { vipFree: free } : {}), ...(this.pkMustTown(p) ? { pkTown: true as const } : {}), ...(this.dungeon?.def?.key === "anodat" ? { noRev: "ตายในสระอโนดาตฟื้นที่นี่ไม่ได้ · รอจบรอบหรือกลับเมือง" } : {}) }); }   // VIP: ฟรีวันละ 5 ครั้ง · สระอโนดาต: คืนชีพที่เดิมไม่ได้
  }

  /** คืนชีพที่เดิมแบบจ่ายเบี้ยไปแล้วกี่ครั้งวันนี้ (ราคาขึ้นตามครั้ง · shared/deathConfig.ts) */
  private revPaidToday(p: Player, now: number): number { const r = p.quests.revPaid; return r && r.d === thaiDayKey(now) ? r.n : 0; }
  /** ตายจากผู้เล่นครบ PK_DEATHS_TO_TOWN ครั้ง(ยังไม่ได้กลับเมือง) = คืนชีพที่เดิมไม่ได้ */
  private pkMustTown(p: Player): boolean { return (p.pkDeaths ?? 0) >= PK_DEATHS_TO_TOWN; }
  /** ฟื้นหลังตายจากผู้เล่น (PK): เกราะอมตะ PK_REVIVE_SHIELD_MS — ผู้เล่นตีไม่ได้ (pkBlock) + มอนไม่ตี (graceUntil) */
  private pkShield(p: Player, now: number) {
    if (!p.pkDied) return;
    p.pkDied = false;
    const ms = this.arena ? ARENA_SHIELD_MS : PK_REVIVE_SHIELD_MS;   // แมพนัว 3 วิ
    p.pkShieldUntil = now + ms;
    p.graceUntil = Math.max(p.graceUntil ?? 0, now + ms);
    this.send(p, { t: "notice", text: `เกราะอมตะ ${ms / 1000} วินาที` });
  }
  /** กดกลับเมือง → ฟื้นที่จุดเกิด (เมืองหลัก) เลือดเต็ม ไม่เสีย EXP */
  private revivePlayer(p: Player, now: number) {
    p.dead = false;
    p.path = [];
    p.dash = null; p.dashEndAt = 0;
    p.x = this.map.spawn.x; p.y = this.map.spawn.y;
    p.hp = p.maxHp;
    p.sp = p.maxSp; // ฟื้นที่จุดเกิด: เลือดและ SP เต็ม
    if (DEATH_REVIVE_ENABLED) p.graceUntil = now + REVIVE_GRACE_MS;
    this.pkShield(p, now);
    this.broadcast({ t: "respawn", id: p.id, x: p.x, y: p.y });
    this.send(p, { t: "stats", self: this.stats(p) });
  }

  /**
   * กลับเมือง (ฟรี): สวิตช์ปิด/ตายในเมืองอยู่แล้ว = ฟื้นที่จุดเกิดของแมพนี้เหมือนเดิม
   * ตายนอกเมือง = ฟื้นเลือด/SP เต็มแล้ววาปไปจุดเกิดของ DEATH_TOWN_MAP (ใช้ทางเดียวกับวาปปกติ: บันทึก D1 แล้วให้ client ต่อใหม่)
   */
  private returnToTown(p: Player, now: number) {
    if (!p.dead) return;
    p.pkDeaths = 0;   // กลับเมือง = นับตาย PK ใหม่
    if (!DEATH_REVIVE_ENABLED || this.map.id === DEATH_TOWN_MAP || !MAPS[DEATH_TOWN_MAP]) { this.revivePlayer(p, now); return; }
    p.dead = false; p.path = []; p.dash = null; p.dashEndAt = 0;
    p.hp = p.maxHp; p.sp = p.maxSp;
    void this.warp(p, DEATH_TOWN_MAP, null);
  }

  /**
   * คืนชีพที่เดิมด้วยเบี้ย (เมื่อเปิด DEATH_REVIVE_ENABLED): server คิดราคาจากเลเวลเอง · ราคา 0 = ฟรี ไม่แตะ D1
   * ราคา > 0: ตรวจเบี้ย → await D1 (batch เดียว เหมือนร้านค้า) → จึงหักในหน่วยความจำและฟื้น · ล้ม = ยังสลบ เบี้ยไม่หัก ส่ง SAVE_FAILED
   * reqId ซ้ำ = ผลเดิม ไม่หักซ้ำ · ระหว่างบันทึกไม่รับซ้อน/ไม่กลับเมืองให้เอง · จำกัดอัตรา
   */
  private async revivePaid(p: Player, msg: { reqId?: unknown }, now: number) {
    const reqId = typeof msg.reqId === "string" && msg.reqId.length >= 1 && msg.reqId.length <= 64 ? msg.reqId : null;
    const err = (code: ReviveErrorCode) => this.send(p, { t: "revive_error", reqId: reqId ?? "", code });
    if (reqId === null) { err("BAD_REQUEST"); return; }
    const done = (p.reviveDone ??= new Map());
    const prev = done.get(reqId);
    if (prev) { this.send(p, prev); return; }                                  // คำขอซ้ำ: ผลเดิม ไม่หักซ้ำ ไม่นับอัตรา
    if (p.reviveBusy) { if (p.reviveBusy !== reqId) err("BUSY"); return; }
    const times = (p.reviveTimes = (p.reviveTimes ?? []).filter((t) => now - t < DEATH_RATE.ms));
    if (times.length >= DEATH_RATE.max) { err("RATE_LIMITED"); return; }
    times.push(now);
    if (!p.dead) { err("NOT_DEAD"); return; }
    if (this.pkMustTown(p)) { err("PK_TOWN"); return; }   // ตายจาก PK ครบ 3 ครั้ง: ต้องกลับเมือง
    if (this.dungeon?.def?.key === "anodat") { err("NO_REVIVE"); return; }   // สระอโนดาต: ตายในดันฟื้นที่เดิมไม่ได้ (สเปกแพ็ก)
    if (p.shopBusy) { err("BUSY"); return; }                                   // กำลังบันทึกซื้อของ: เบี้ยยังไม่นิ่ง
    const vipFree = !this.arena && this.vipFreeRevives(p, now) > 0;   // VIP เกิดจุดเดิมฟรีวันละ 5 ครั้ง (ผู้ใช้สั่ง 2026-10-21) · แมพนัวฟรีอยู่แล้ว ไม่กินสิทธิ์
    const cost = vipFree || this.arena ? 0 : reviveCost(p.level, this.revPaidToday(p, now));
    if (p.money < cost) { err("NOT_ENOUGH_MONEY"); return; }
    if (cost > 0) {
      p.reviveBusy = reqId;
      try {
        await this.env.DB.batch(reviveStatements(this.env.DB as unknown as D1Like, p.userId, p.money - cost) as unknown as D1PreparedStatement[]);
      } catch (e) {
        console.error("revive save failed", e);
        p.reviveBusy = null;
        err("SAVE_FAILED");                                                    // ไม่จำผล: ลองใหม่ด้วย reqId เดิมได้
        return;
      }
      p.reviveBusy = null;
      p.money -= cost; econ("revive", -cost);
      { const d = thaiDayKey(now); p.quests.revPaid = { d, n: this.revPaidToday(p, now) + 1 }; p.saved = null; }   // ครั้งถัดไปแพงขึ้น
    }
    if (vipFree) { const d = thaiDayKey(now), r = p.quests.vipRev; p.quests.vipRev = { d, n: (r && r.d === d ? r.n : 0) + 1 }; }   // นับสิทธิ์ฟรี (บันทึกพร้อม quests รอบ save ปกติ)
    const result: ServerMsg = { t: "revive_ok", reqId, spent: cost };
    done.set(reqId, result);
    if (done.size > DEATH_MEMORY) done.delete(done.keys().next().value!);
    if (this.players.get(p.id) !== p) return;                                  // ระหว่างบันทึกผู้เล่นออกจากห้อง/วาปไปแล้ว: เบี้ยหักแล้วตามจริง ไม่มีใครให้ฟื้น
    p.dead = false; p.path = []; p.dash = null; p.dashEndAt = 0;
    p.hp = p.maxHp; p.sp = p.maxSp;                                            // ฟื้นเลือด/SP เต็ม เหมือนกลับเมือง · ตำแหน่งเดิม
    if (this.arena) { const [sx, sy] = ARENA_SPAWNS[Math.floor(Math.random() * ARENA_SPAWNS.length)]; p.x = sx; p.y = sy; }   // แมพนัว: เกิดใหม่จุดสุ่ม (วงสี/เวทีกลาง)
    p.graceUntil = Date.now() + REVIVE_GRACE_MS;
    this.pkShield(p, Date.now());
    this.broadcast({ t: "respawn", id: p.id, x: p.x, y: p.y });
    this.send(p, { t: "stats", self: this.stats(p) });
    this.send(p, result);
  }

  /** ใช้ยาในกระเป๋า: เติมเลือด (มีคูลดาวน์ POTION_COOLDOWN_MS) คืน true ถ้าได้กินจริง */
  /** กินยา: heal = เติม HP (เต็มแล้วกินไม่ได้), sp = เติม SP (เต็มแล้วกินไม่ได้) */
  private usePotion(p: Player, item: string, now: number): boolean {
    const def = ITEMS[item];
    if (!def || !(def.heal || def.sp) || p.dead || (p.inv.get(item) ?? 0) < 1 || now < (def.heal ? p.nextPotionAt : p.nextSpPotionAt ?? 0)) return false;
    if (this.rk && !this.rk.potionOk(p.userId)) return false;   // ห้องดวล: ยกละ 5 ขวด (ช่วงนับถอยหลัง/ต่อสู้)
    if (def.cdMs && now < (p.potionCd?.[item] ?? 0)) return false;   // ยาใหญ่: คูลดาวน์เฉพาะชนิด 5 วิ
    if (def.heal && def.sp ? p.hp >= p.maxHp && p.sp >= p.maxSp : def.heal ? p.hp >= p.maxHp : p.sp >= p.maxSp) return false;   // ยาคู่ (ยาบัฟฮาโลวีน): เต็มทั้งสองค่าถึงกินไม่ได้
    if (def.heal) p.nextPotionAt = now + POTION_COOLDOWN_MS;
    if (def.sp) p.nextSpPotionAt = now + POTION_COOLDOWN_MS;   // คูลดาวน์แยกยาเลือด/ยา SP (ยาคู่ติดทั้งสอง)
    if (def.cdMs) (p.potionCd ??= {})[item] = now + def.cdMs;
    p.inv.set(item, (p.inv.get(item) ?? 0) - 1);
    if (this.rk) this.rk.potionUsed(p.userId);
    if (def.heal) {
      const amount = Math.min(Math.round(def.heal * this.healInMul(p)), p.maxHp - p.hp);   // ยันต์เทพพนม: ยาที่ได้รับ +v%
      p.hp += amount;
      this.broadcast({ t: "heal", id: p.id, amount });
    }
    if (def.sp) p.sp += Math.min(def.sp, p.maxSp - p.sp);
    this.send(p, { t: "inv", items: this.invOf(p) });
    this.send(p, { t: "stats", self: this.stats(p) });
    return true;
  }

  /** Bot: เลือดต่ำกว่าที่ตั้งไว้ → กินยาแดงตัวแรกที่มีในกระเป๋า · ไม่ได้กิน (ไม่ต่ำกว่าเกณฑ์/ไม่มียา) แล้ว SP ต่ำกว่าเกณฑ์ → กินยาฟ้า (ใช้คูลดาวน์ยาร่วมกัน เลือดมาก่อน) */
  /** ลำดับยาที่บอทจะใช้ (kind heal = ยาเลือด · sp = ยา SP) ตามที่ผู้เล่นเลือก: เล็กก่อนใหญ่ / ใหญ่ก่อน / เฉพาะเล็ก / เฉพาะใหญ่ · ขวดใหญ่ = ยาที่มี cdMs · ภายในกลุ่มเรียงตามฤทธิ์น้อยไปมาก */
  private potionOrder(p: Player, kind: "heal" | "sp"): string[] {
    const all = [...p.inv].filter(([i, c]) => c > 0 && (kind === "heal" ? !!ITEMS[i]?.heal : !!ITEMS[i]?.sp && !ITEMS[i]?.heal)).map(([i]) => i);
    const val = (i: string) => (kind === "heal" ? ITEMS[i]?.heal : ITEMS[i]?.sp) ?? 0;
    const pref = p.potionPref ?? "small_first";
    const dual = (i: string) => !!(ITEMS[i]?.heal && ITEMS[i]?.sp);   // ยาคู่ HP+SP (ยาม่วงพิเศษ 8,000): ใช้หลังสุดในกลุ่ม ไม่เปลืองก่อนยาเลือดธรรมดา
    const bigDesc = pref === "big_first" || pref === "big";   // ใหญ่ก่อน/เฉพาะใหญ่: ขวดที่ฟื้นมากสุดก่อน (เดิมเรียงน้อย→มาก → มียาแดงใหญ่/พิเศษ บอทไม่เคยกินโถยา · ผู้ใช้แจ้ง 2026-10-27)
    const small = all.filter((i) => !ITEMS[i]?.cdMs).sort((a, b) => val(a) - val(b)), big = all.filter((i) => !!ITEMS[i]?.cdMs).sort((a, b) => (+dual(a) - +dual(b)) || (bigDesc ? val(b) - val(a) : val(a) - val(b)));
    return pref === "small" ? small : pref === "big" ? big : pref === "big_first" ? [...big, ...small] : [...small, ...big];
  }
  /** ใหญ่ก่อน/เฉพาะใหญ่: ขวดที่ใหญ่กว่ายังมีในกระเป๋าแต่ติดคูลดาวน์ของขวด = รอขวดนั้น (≤ 2 วิ) ไม่ข้ามไปกินขวดเล็กกว่า (ผู้เล่นแจ้ง 2026-10-28 เลือกขวดใหญ่แต่บอทสลับไปกินยาแดงใหญ่ 300) · ยาคู่ HP+SP ไม่นับ */
  private potionWaitBig(p: Player, item: string, now: number): boolean {
    const d = ITEMS[item];
    return (p.potionPref === "big_first" || p.potionPref === "big") && !!d?.cdMs && !(d.heal && d.sp) && (p.inv.get(item) ?? 0) > 0 && now < (p.potionCd?.[item] ?? 0);
  }
  private autoPotion(p: Player, now: number) {
    if (p.dead) return;
    if (now >= p.nextPotionAt && p.potionAt && (p.hp / p.maxHp) * 100 < p.potionAt) {
      for (const item of this.potionOrder(p, "heal")) { if (this.usePotion(p, item, now)) return; if (this.potionWaitBig(p, item, now)) break; }   // ตามที่เลือกในหน้าบอท (เริ่มต้น: เล็กก่อนแล้วค่อยใหญ่)
    }
    if (now >= (p.nextSpPotionAt ?? 0) && p.spAt && p.maxSp > 0 && (p.sp / p.maxSp) * 100 < p.spAt) {
      for (const item of this.potionOrder(p, "sp")) { if (this.usePotion(p, item, now)) return; if (this.potionWaitBig(p, item, now)) break; }
    }
  }

  /** ฟื้น HP ทุก 6 วิ และ SP ทุก 8 วิ ตอนยืนนิ่ง (docs/stat-system.md) */
  private regen(p: Player, now: number) {
    if (p.dead || now < p.nextHpRegenAt) return;
    p.nextHpRegenAt = now + REGEN_MS;
    // ยืนนิ่งได้เต็ม เดิน/กำลังตี (มีเป้าหมาย) ได้ครึ่งหนึ่ง
    const mul = p.path.length || p.target ? REGEN_MOVING : 1;
    const hp = HP_REGEN_ENABLED && p.hp < p.maxHp ? Math.min(p.maxHp - p.hp, Math.ceil((p.maxHp * REGEN_PCT + p.der.hpRegen) * mul)) : 0;
    const sp = p.sp < p.maxSp ? Math.min(p.maxSp - p.sp, Math.ceil(p.maxSp * SP_REGEN_PCT + p.der.spRegen)) : 0;   // SP ฟื้นเต็มอัตราแม้ตอนสู้ (บอทใช้สกิลต่อเนื่องได้)
    if (!hp && !sp) return;
    p.hp += hp; p.sp += sp;
    this.send(p, { t: "regen", hp, sp });
    this.send(p, { t: "stats", self: this.stats(p) });
  }

  /** คิดค่าที่คำนวณใหม่ (หลังเพิ่มค่าหลัก เลเวลขึ้น หรือเปลี่ยนอุปกรณ์) HP/SP สูงสุดที่เพิ่มขึ้นเติมให้ทันที ลดลงไม่ต่ำกว่า 1 */
  private recalc(p: Player, now = Date.now()) {
    const rb = rebirthOf(p.quests), pkHalf = this.rebirthPkHalf();   // จุติ: ค่าพลังจากจุติในช่อง PK ใช้ 50%
    p.pathSt = CLASS_PATH_ENABLED && p.skl ? pathStateOf(p.skl.levels, p.st, rb) : null;
    if (p.skl) p.skl.load = undefined;   // สาย/สกิลเปลี่ยน → คิดชุดสกิลที่ใส่ช่องใหม่   // สาย: Mastery + พาสซีฟสาย + แปลงสเตตัสรอง (คิดใหม่ทุกครั้งที่ค่าเปลี่ยน)
    const adds = pathStatAdds(p.pathSt ?? null);   // Mastery ขั้น 3: สเตตัสแนะนำของสาย +N
    let gear = Object.keys(adds).length ? { ...p.gear, bonus: { ...p.gear.bonus, ...Object.fromEntries(Object.entries(adds).map(([k, v]) => [k, (p.gear.bonus[k as keyof typeof p.gear.bonus] ?? 0) + (v ?? 0)])) } } : p.gear;
    { const a = rebirthAllStats(rb, pkHalf); if (a) gear = { ...gear, bonus: Object.fromEntries((Object.entries(gear.bonus) as [string, number][]).concat(STAT_KEYS.filter((k) => !(k in gear.bonus)).map((k) => [k, 0])).map(([k, v]) => [k, (v ?? 0) + a])) as typeof gear.bonus }; }   // จุติ: ทุกสเตตัส +1 ต่อครั้ง (โบนัสนอกเพดาน แบบอุปกรณ์)
    if (pkHalf) {   // เซ็ต T+ ในช่อง PK/ลานประลอง: ใช้ค่าก่อนยก (TPLUS_SET_PK · ชุด D 2026-11-22) · หักส่วนเพิ่มออกจากค่าอุปกรณ์
      const ts = tplusSetCount(p.items.filter((i) => i.slot).map((i) => i.item));
      const dHp = ts.n >= 2 ? TPLUS_SET[2].hpPct - TPLUS_SET_PK[2].hpPct : 0, dAtk = ts.n >= 4 ? TPLUS_SET[4].atkPct - TPLUS_SET_PK[4].atkPct : 0, mag = ts.cls === "mage" || ts.cls === "shaman";
      if (dHp || dAtk) gear = { ...gear, ...(dHp ? { hpPct: (gear.hpPct ?? 0) - dHp } : {}), ...(dAtk ? (mag ? { matkPct: (gear.matkPct ?? 0) - dAtk } : { atkPct: (gear.atkPct ?? 0) - dAtk }) : {}) };
    }
    const wgBonus = isGachaWing(p.wingKind) ? wgStatBonus(p.wingKind) : 0, hwWing = isHwWing(p.wingKind);
    const cm = (p.cardMods = this.cardModsFor(p)), wb = WING_BOOK_ENABLED ? wingBookBonus(p.quests.wingBook ?? []) : { hp: 0, statPct: 0 };
    const bk = this.cbookSrv.mods(p);   // สมุดมอน (ฝังการ์ด): HP/ATK บวกตรงเข้าค่าอุปกรณ์ · HP/ATK/คริ % เข้าช่องเดียวกับการ์ดในอุปกรณ์ · ดาเมจบอส % รวมกับการ์ด (cardOut)
    if (bk.bossPct) cm.bossDmgPct += bk.bossPct;
    if ((p.pathSt?.tier ?? 0) >= 4) cm.bossDmgPct += MASTERY_M4.bossPct;
    if (p.gear.bossPct) cm.bossDmgPct += p.gear.bossPct;   // เซ็ต T+ 4 ชิ้น: ดาเมจบอส +5%   // Mastery M4 (จุติ 3): ดาเมจใส่บอส +5% (บอสเป็นมอน · PK ไม่มีผล)
    p.yan = YAN_ENABLED ? p.items.find((i) => i.slot === "weapon")?.roll?.y ?? null : null;   // ยันต์บนอาวุธที่สวม (shared/yantraConfig.ts) · ผลตอนตี
    p.yans = YAN_ENABLED ? yanMerge(p.items.filter((i) => i.slot && yanKindOf(i.slot) && yanKindOf(EQUIP[i.item]?.slot) === yanKindOf(i.slot)).map((i) => i.roll?.y)) : [];   // อาวุธ + ชุด (ยันต์ป้องกัน 2026-11-12) ชนิดเดียวกันนับชิ้นที่ดีสุด
    for (const y of p.yans) {   // ยันต์: ต้านสถานะ · ความเร็วเดิน · ดาเมจบอส · ดาเมจธาตุ (ช่องเดียวกับการ์ด)
      const el = YAN_ELEM[y.i];
      if (y.i === "jai") cm.statusResPct += y.v; else if (y.i === "kao") cm.movePct += y.v; else if (y.i === "krut" || y.i === "narai") cm.bossDmgPct += y.v;
      else if (el) for (const k of el === "all" ? (["fire", "water", "wind", "earth", "light", "dark"] as const) : [el]) cm.elemDmg[k] = (cm.elemDmg[k] ?? 0) + y.v;
    }
    {   // การ์ดมอน (สเตตัส +N · HP/ATK % · คริ) + สมุดปีก (สเตตัสหลัก +% ของค่าตัวละคร ปัดขึ้น) → เข้าสูตรเดียวกับอุปกรณ์
      const b = { ...gear.bonus } as Record<string, number>;
      const swStat = spassWingStats(p.wingKind)?.stat ?? 0;   // ปีกสายน้ำ Siam Pass ฤดู 2: ทุกสเตตัส +2 ขณะสวม
      for (const k of ["str", "agi", "vit", "int", "dex", "luk"] as const) b[k] = (b[k] ?? 0) + (cm.stats[k] ?? 0) + (bk.stat ?? 0) + (wb.statPct ? wgStatAdd(p.st[k], wb.statPct) : 0) + swStat;   // bk.stat = ทุกสเตตัสจากสมุดสวรรค์
      gear = { ...gear, bonus: b as typeof gear.bonus, hpPct: (gear.hpPct ?? 0) + cm.hpPct + bk.hpPct, atkPct: (gear.atkPct ?? 0) + cm.atkPct + bk.atkPct, matkPct: (gear.matkPct ?? 0) + cm.atkPct + cm.matkPct + bk.atkPct + (bk.matkPct ?? 0), crit: (gear.crit ?? 0) + cm.critPct + bk.critPct,
        maxHp: gear.maxHp + bk.hp, atk: gear.atk + bk.atk, matk: gear.matk + bk.atk };
    }
    if (p.yans.length) { const v = (id: string) => this.yvY(p, id); gear = { ...gear, atkPct: (gear.atkPct ?? 0) + v("ha"), matkPct: (gear.matkPct ?? 0) + v("tri"), crit: (gear.crit ?? 0) + v("mue"), hpPct: (gear.hpPct ?? 0) + v("takrut") }; }
    let gxv = CARD_GACHA_ENABLED && p.gc && Object.keys(p.gc.eq).length ? gcFxOf(p.gc.eq) : undefined;
    {   // การ์ดบอสดันเจี้ยน (แพ็ก card_book_1203): บรรทัดที่การ์ดมอนไม่มีช่อง (DEF% สะท้อน ลดดาเมจที่ได้รับ ลดคูลดาวน์ ดาเมจคริ ดูดเลือด) + ค่าฝังสมุด สะท้อน/ลดดาเมจ/ลดคูลดาวน์ → ช่องเดียวกับการ์ดกาชา (บวกเพิ่มจากยันต์ · GC_YAN)
      const dl = this.cardGcLinesFor(p);
      if (dl.length) { gxv ??= emptyGcFx(); for (const l of dl) gcApplyFx(gxv, l); }
      if (bk.reflect || bk.reduce || bk.cdr) { gxv ??= emptyGcFx(); gxv.reflect += bk.reflect ?? 0; gxv.reduce += bk.reduce ?? 0; gxv.cdr += bk.cdr ?? 0; }
    }
    {   // พระเครื่องปู่ร้อยพระที่สวม (แพ็ก 3): ออปชั่นประจำพระ % (ช่องเดียวกับการ์ดกาชา) + ความสามารถ (ดาเมจธาตุ/ต้านธาตุ เข้าช่องการ์ด · ที่เหลือ p.amu ใช้ในจุดที่เกี่ยวข้อง)
      const worn = p.items.filter((i) => i.slot && isPuroiAmulet(i.item)), ab = emptyPuroiAbil();
      for (const i of worn) { for (const l of puroiGcLines(i.item, i.roll)) { gxv ??= emptyGcFx(); gcApplyFx(gxv, l); } puroiAbilOf(i.item, ab); }
      const cw = p.items.filter((i) => i.slot && isChalawanGear(i.item)).map((i) => i.item), ca = cw.length ? chalawanAbilOf(cw, ab) : null;   // ชุดเกล็ดเพชรชาละวัน: ความสามารถ + โบนัสเซ็ต (ช่องเดียวกับพระเครื่อง)
      ab.lowHp = ca?.lowHp ?? 0;
      for (const [e, v] of Object.entries(ab.elemDmg)) cm.elemDmg[e as keyof typeof cm.elemDmg] = (cm.elemDmg[e as keyof typeof cm.elemDmg] ?? 0) + (v ?? 0);
      for (const [e, v] of Object.entries(ab.res)) cm.elemRes[e as keyof typeof cm.elemRes] = (cm.elemRes[e as keyof typeof cm.elemRes] ?? 0) + (v ?? 0);
      p.amu = worn.length || cw.length ? ab : undefined;
    }
    const gx = (p.gcFx = gxv);   // การ์ดกาชาที่ใส่ (shared/cardGachaConfig.ts gcFxOf · บวกเพิ่มจากยันต์ ผู้ใช้อนุมัติ 2026-11-12)
    if (gx) {
      gear = { ...gear, atkPct: (gear.atkPct ?? 0) + gx.atkPct, matkPct: (gear.matkPct ?? 0) + gx.matkPct, crit: (gear.crit ?? 0) + gx.critPct, hpPct: (gear.hpPct ?? 0) + gx.hpPct };
      cm.bossDmgPct += gx.bossPct; cm.skillDmgPct += gx.skillPct; cm.movePct += gx.movePct;
      for (const [e, v] of Object.entries(gx.elemRes)) cm.elemRes[e as keyof typeof cm.elemRes] = (cm.elemRes[e as keyof typeof cm.elemRes] ?? 0) + (v ?? 0);
    }   // ยันต์: ATK% · MATK% · คริ · HP%
    { const wa = wgAtkPct(p.wingKind); if (wa) gear = { ...gear, atkPct: (gear.atkPct ?? 0) + wa, matkPct: (gear.matkPct ?? 0) + wa }; }
    { const sw = spassWingStats(p.wingKind); if (sw) gear = { ...gear, atkPct: (gear.atkPct ?? 0) + sw.atk, matkPct: (gear.matkPct ?? 0) + sw.matk }; }   // ปีก Siam Pass: ฤดู 1 ATK/MATK +4% (2026-11-21) · ฤดู 2 +6%
    { const lw = loyWingPct(p.wingKind); if (lw) gear = { ...gear, atkPct: (gear.atkPct ?? 0) + lw.atk, matkPct: (gear.matkPct ?? 0) + lw.matk }; }   // ปีกลอยกระทง: ATK หรือ MATK +5%   // ปีกกาชา: ATK/MATK +% ตามระดับ (ฟ้า 3 · ม่วง 5 · ส้ม 10 · ผู้ใช้สั่ง 2026-11-02)
    if (wgBonus || hwWing) {   // ปีกกาชา: ค่าพลังหลักทุกค่า +N% ของค่าพลังตัวละคร (ปัดขึ้น) ขณะสวม (shared/wingGacha.ts WG_STAT_PCT) · ปีกฮาโลวีน: INT +4%
      const b = { ...gear.bonus } as Record<string, number>;
      if (wgBonus) for (const k of ["str", "agi", "vit", "int", "dex", "luk"] as const) b[k] = (b[k] ?? 0) + wgStatAdd(p.st[k], wgBonus);
      if (hwWing) b.int = (b.int ?? 0) + wgStatAdd(p.st.int, HW_WING_PCT);
      p.der = derive(p.level, p.st, { ...gear, bonus: b as typeof gear.bonus }, this.modsFor(p, now));
    } else p.der = derive(p.level, p.st, gear, this.modsFor(p, now));   // B2: พาสซีฟ/สถานะเข้าสูตรที่จุดเดียวนี้ (สวิตช์ปิด = undefined = เท่าเดิม)
    p.der = applyClassTraits(p.der, p.cls, p.level);   // ค่าติดตัวประจำอาชีพ (CLASS_TRAITS: เลือด ATK คริ ตีไว หลบ ป้องกัน)
    const wbHp = wbWingHpPct(p.wingKind) + (hwWing ? HW_WING_PCT : 0) + wgHpPct(p.wingKind) + (spassWingStats(p.wingKind)?.hp ?? 0);   // + ปีก Siam Pass HP +4%   // ปีกกาชา: HP ตามระดับ ฟ้า 3% / ม่วง 5% / ส้ม 10% (2026-11-02)   // ปีกกาชา: HP +5% (2026-11-01)   // ปีกบอสโลกที่สวม: HP สูงสุด +3% · ปีกฮาโลวีน +4%
    if (wbHp) p.der = { ...p.der, maxHp: Math.round(p.der.maxHp * (1 + wbHp / 100)) };
    if (wb.hp) p.der = { ...p.der, maxHp: p.der.maxHp + wb.hp };   // สมุดปีก: HP บวกตรง
    { const v = rebirthHpSpPct(rb, pkHalf); if (v) p.der = { ...p.der, maxHp: Math.round(p.der.maxHp * (1 + v / 100)), maxSp: Math.round(p.der.maxSp * (1 + v / 100)) }; }   // จุติ: MAX HP/SP +3% ต่อครั้ง
    if (cm.fleePct) p.der = { ...p.der, flee: Math.round(p.der.flee * (1 + cm.fleePct / 100)) };   // การ์ด: หลบหลีก +%
    if (cm.aspdPct) p.der = { ...p.der, aspdMs: Math.max(300, Math.round(p.der.aspdMs / (1 + cm.aspdPct / 100))) };   // การ์ดสมุดสวรรค์: ความเร็วโจมตี +% (แบบยันต์ลม)
    for (const y of p.yans) {   // ยันต์: HIT · หลบหลีก% · DEF% · ความเร็วโจมตี% · MP(SP) สูงสุด%
      const v = y.v;
      if (y.i === "ta") p.der = { ...p.der, hit: p.der.hit + v };
      else if (y.i === "pad") p.der = { ...p.der, flee: Math.round(p.der.flee * (1 + v / 100)) };
      else if (y.i === "kraw") p.der = { ...p.der, defPct: Math.min(DEF_PCT_MAX, Math.round(p.der.defPct * (1 + v / 100) * 10) / 10) };   // เพดาน DEF% เดียวกับ derive (เดิมเกิน 90%)
      else if (y.i === "lom") p.der = { ...p.der, aspdMs: Math.max(300, Math.round(p.der.aspdMs / (1 + v / 100))) };
      else if (y.i === "jit") p.der = { ...p.der, maxSp: Math.round(p.der.maxSp * (1 + v / 100)) };
    }
    if (bk.defPct) p.der = { ...p.der, defPct: Math.min(DEF_PCT_MAX, Math.round(p.der.defPct * (1 + bk.defPct / 100) * 10) / 10) };   // โบนัสหน้าสมุด DEF +% (คูณ DEF% ที่มี)
    if (gx) {   // การ์ดกาชา: หลบหลีก% · DEF% (คูณแบบยันต์เกราะเพชร) · MP(SP) สูงสุด% · อัตราฟื้น HP%
      if (gx.fleePct) p.der = { ...p.der, flee: Math.round(p.der.flee * (1 + gx.fleePct / 100)) };
      if (gx.defPct) p.der = { ...p.der, defPct: Math.min(DEF_PCT_MAX, Math.round(p.der.defPct * (1 + gx.defPct / 100) * 10) / 10) };
      if (gx.spPct) p.der = { ...p.der, maxSp: Math.round(p.der.maxSp * (1 + gx.spPct / 100)) };
      if (gx.regenPct) p.der = { ...p.der, hpRegen: Math.round(p.der.hpRegen * (1 + gx.regenPct / 100)) };
      if (gx.spRegenPct) p.der = { ...p.der, spRegen: Math.round(p.der.spRegen * (1 + gx.spRegenPct / 100)) };   // การ์ดลอยกระทง: ฟื้น SP %
      if (gx.aspdPct) p.der = { ...p.der, aspdMs: Math.max(300, Math.round(p.der.aspdMs / (1 + gx.aspdPct / 100))) };   // การ์ดลอยกระทง: ความเร็วตี % (แบบยันต์ลม)
    }
    // ช่อง PK นอกเมือง/ลานประลอง (pkHalf) = จุติเหลือครึ่ง + เซ็ต T+ ค่าก่อนยก → ไม่บันทึกพลังรบ (ผู้เล่นแจ้ง 2026-12-02 พลังรบลดเองจนต้องถอดใส่ของ+เข้าเกมใหม่) · คงค่าล่าสุดจากช่องปกติ/เมือง
    if (!pkHalf && !(p.fx ?? []).some((s) => s.until > now)) {   // พลังรบในอันดับ/โปรไฟล์ (server/src/chat/profileDetail.ts): ค่าจริงรวมการ์ด/สมุด/ปีก/ยันต์/อาชีพ · คิดตอนไม่มีบัฟ/ดีบัฟชั่วคราว (ผู้เล่นแจ้ง 2026-11-14 ยัดการ์ดเต็ม 2 หน้าพลังรบไม่ขึ้น)
      const d = p.der, v = Math.round(physAtkOf(p.cls, d) + (d.matkMin + d.matkMax) / 2 + Math.floor(d.maxHp / 10) + d.defBonus);
      if (v > 0 && Number.isFinite(v) && p.quests.pw !== v) p.quests.pw = v;
    }
    { const fl = testHpFloor(p.name); if (fl > p.der.maxHp) p.der = { ...p.der, maxHp: fl }; }   // เลือดทดสอบ PK (TEST_HP_FLOOR)
    { const dHp = p.der.maxHp - p.maxHp; p.hp = Math.min(p.der.maxHp, Math.max(p.hp > 0 ? 1 : 0, p.hp + (this.rdLocked() ? Math.min(0, dHp) : dHp))); } p.maxHp = p.der.maxHp;   // ห้องดวลระหว่างยก: สลับปีก/การ์ด/ขี่สัตว์ ไม่ได้เลือดเพิ่ม (กันเลี่ยงเพดานยา)
    p.sp = Math.min(p.der.maxSp, Math.max(0, p.sp + p.der.maxSp - p.maxSp)); p.maxSp = p.der.maxSp;
    p.moveMs = slowedMs(this.playerMoveMs(p, p.cls), this.modsFor(p, now)?.slowPct);   // ความเร็วเดินตามค่าล่าสุด (ยันต์ม้าเร็ว: เดิมคิดตอนเข้าแมพก่อนรู้ยันต์ = ไม่มีผลจนกว่าจะติดบัฟ)
  }

  /** ใส่/ถอดอุปกรณ์แล้ว: คิดค่าใหม่ ส่งกระเป๋าและค่าพลังให้ผู้เล่น */
  /** ธาตุอาวุธที่สวมอยู่ เป็น p.weaponEl และ Coat ถาวร (ถอด/สลับอาวุธ = ธาตุตามชิ้นที่ถืออยู่ มือเปล่า = ไม่มีธาตุ) */
  private syncWeaponElement(p: Player) {
    p.weaponEl = weaponElementOf(p.items);
    p.coat = permanentCoat(p.weaponEl);
  }

  private gearChanged(p: Player) {
    p.equip = equipOf(p.items);
    this.syncWeaponElement(p);
    p.gear = gearOf(p.equip, enhOf(p.items), undefined, undefined, rollsOf(p.items));
    this.recalc(p);
    p.moveMs = slowedMs(this.playerMoveMs(p, p.cls), this.modsFor(p, Date.now())?.slowPct);   // การ์ดความเร็วเดินในชิ้นที่ใส่/ถอด
    this.send(p, { t: "inv", items: this.invOf(p) });
    this.send(p, { t: "stats", self: this.stats(p) });
  }

  /** บอสแมพในช่อง PK (PK_BOSS): ตีแรง/เลือด/เวลาเกิดต่างจากช่องปกติ */
  private pkBoss(type: string): boolean {
    const def = MOBS[type];
    return !!def?.boss && !def.bossFight && isPkChannel(this.channel) && !this.tower && !this.dungeon && !isWbMap(this.map.id);
  }
  private killMob(m: Mob, killer: Player, now: number) {
    if (this.wb && m.id === this.wb.bossId && !this.wb.done && this.wb.glob?.ended !== "killed") { m.hp = 1; this.wb.hp = 1; this.wb.syncAt = 0; return; }   // บอสโลก: ตายเมื่อเลือดรวมทุกช่องหมด (ตัวกลางตัดสิน) · ระหว่างรอ = เลือด 1
    if (MOBS[m.type]?.structure) { const k = MOBS[m.type].structure!; m.hp = this.gs ? this.gs.structHp(k) : m.maxHp; if (m.hp > 0) this.broadcast({ t: "mob_hp", id: m.id, hp: m.hp }); return; }   // ศึก: สิ่งก่อสร้างพังตาม GsSim เท่านั้น (เอาออกใน gsTick)
    if (this.gs && m.type === GS_GUARD.mob) { this.gsGuardDown(m, killer.userId, killer.name, now); return; }   // ทหารยาม: นับฆ่าให้ฝ่ายบุก ไม่มี EXP/ของ แล้วเกิดใหม่ที่ค่ายฝ่ายป้องกัน
    if (MOBS[m.type]?.dummy) { m.hp = m.maxHp; this.broadcast({ t: "mob_hp", id: m.id, hp: m.hp }); return; }   // หุ่นซ้อมไม่ตาย (กันดาเมจล้น)
    if (MOBS[m.type]?.minion) { this.minionDie(m); return; }   // ลูกน้องบอส: หายไป ไม่มี EXP/เบี้ย/ของ/นับเควส
    if (MOBS[m.type]?.bossFight) {   // บอสดันเจี้ยน: เลือดหมดแล้วยังมีร่างถัดไป = เปลี่ยนร่าง (ไม่ตาย) · ร่างสุดท้ายถึงตายจริง
      const f = this.bossFightOf(m);
      if (f.onZero(m, now)) return;
      f.reset(m, now, false); this.bossFights.delete(m.id); m.maxHp = MOBS[m.type].maxHp;
    }
    if (killer.auto && !MOBS[m.type]?.boss && !MOBS[m.type]?.bossFight) {   // จำการฆ่าตอน auto ไว้คิดบอทออฟไลน์
      const a = (killer.autoKills ??= []);
      a.push({ t: now, type: m.type });
      while (a.length && (now - a[0].t > OFFLINE_RATE_WINDOW_MS || a.length > 600)) a.shift();
    }
    if (MOBS[m.type]?.boss && !this.dungeon && !this.tower && m.skillFirstAt !== undefined) {   // บอสแมพตาย: บันทึกเวลาที่ใช้ตี + คนรอบ ๆ (ตรวจบอสตายง่ายเกิน · ผู้ใช้ถาม 2026-11-26)
      const near = [...this.players.values()].filter((q) => !q.dead && cheb(q.x, q.y, m.x, m.y) <= 12).map((q) => `${q.name}/${q.level}/${q.cls}`);
      console.info("[boss-kill]", this.room, m.type, "วิ", Math.round((now - (m.skillFirstAt - MOB_SKILL_FIRST_MS)) / 1000), "hp", m.maxHp, "โดย", killer.name, "รอบ ๆ", near.join(","));
    }
    this.clearMobElem(m);   // มอนตาย: ล้างออร่า/สถานะ
    if (STATUS_EFFECTS_ENABLED) this.clearFx(m, true);
    m.alive = false;
    m.path = [];
    const burst = !this.tower && !this.dungeon ? MOBS[m.type]?.deathBurst : undefined;   // ภูตเห็ดทอง: ตายแล้วระเบิดสปอร์ (ดาเมจเวท pct% ของ ATK ในรัศมี)
    if (burst) this.broadcast({ t: "mob_skill", id: m.id, skill: "spore", name: "", anim: "", x: m.x, y: m.y, radius: burst.radius, windupMs: 0, animMs: 0, burst: true });   // ภาพส่งก่อน die (client ยังมีตัวมอนให้วาด) · ดาเมจคิดท้าย killMob
    this.resetMobFight(m);   // สกิล/คลั่ง/เรียกพล/ลูกน้อง (ทศกัณฐ์ตาย: พลยักษ์หายไปด้วย)
    m.aggro = null; m.aggroFrom = null; m.chaseKey = null;
    m.respawnAt = this.mobRespawnAt(m, now);
    this.broadcast({ t: "die", id: m.id });
    if (this.wb && m.id === this.wb.bossId && !this.wb.done) this.wbEnd("killed", now);   // บอสโลกตาย: จัดอันดับดาเมจ
    if (MOBS[m.type]?.boss && Number.isFinite(m.respawnAt)) this.broadcast({ t: "boss_timer", type: m.type, ms: m.respawnAt - now });   // ป้ายนับถอยหลังกลางโซนบอส

    // ของดรอป: หล่นที่ช่องที่มอนตาย · ของประจำตัวมอน + ยา 1 อย่าง (ยาแดงหรือยาฟ้า ไม่ได้ทั้งคู่)
    const drop = MOBS[m.type].drop;
    const fm = this.fieldDropMul(m);   // มอนปกติในแมพ ×MOB_COUNT_MUL → ดรอป ÷ เท่ากัน (ผู้ใช้สั่ง 2026-10-28)
    const potion = Math.random() < fm ? rollPotion() : null;
    const dm = this.dropMult(killer, Date.now()) * fm;   // กิจกรรมดรอป x (shared/eventConfig.ts) หรือบัตร x2 ดรอปของผู้ฆ่า
    if (this.hwOn(now) && !MOBS[m.type]?.dummy) {   // ภารกิจฮาโลวีน "ล่ามอน 100 ตัว" (นับผู้ฆ่า)
      const hst = (killer.quests.hw ??= { pts: 0 }), ms = hwMsToday(hst, now);
      if (ms.kills < 100) hst.ms = { ...ms, kills: ms.kills + 1 };
    }
    const candy = hwDropActive(now) && !MOBS[m.type]?.dummy && !this.dungeon && !this.tower && !isWbMap(this.map.id) ? rollCandy(MOBS[m.type]?.level ?? 1, !!MOBS[m.type]?.boss) : null;   // แคนดี้ฮาโลวีน (ช่วงอีเวนต์ · shared/halloween.ts)
    const loyMats = this.loyOn(now) && !MOBS[m.type]?.dummy && !this.dungeon && !this.tower && !isWbMap(this.map.id) ? rollLoyMats(MOBS[m.type]?.level ?? 1, !!MOBS[m.type]?.boss, loyMult(now)) : [];   // วัตถุดิบลอยกระทง (shared/loyEvent.ts)
    const items = [drop && (drop.chance >= 1 || Math.random() < drop.chance * dm) ? drop.item : null, potion, candy, ...loyMats, ...(MOBS[m.type]?.boss ? [] : MATERIAL_DROPS.map((d) => (Math.random() < d.chance * dm ? d.item : null)))];   // บอสไม่ดรอปวัสดุตีบวก (ผู้ใช้สั่ง 2026-10-17)
    {   // การ์ดมอน (shared/cardConfig.ts): มอนทั่วไป CARD_DROP.n · บอสแมพ CARD_DROP.b · บอสโลกแจกทางจดหมาย (wbEnd)
      const cd = CARDS_ENABLED ? CARD_BY_MOB.get(m.type) : undefined;
      if (cd && cd.tier !== "w" && !this.dungeon && !this.tower && Math.random() < cardDropAt(CARD_DROP[cd.tier], this.map.id) * (1 + (killer.amu?.cardDrop ?? 0) / 100)) { items.push(cd.id); console.info("[card] ดรอป", cd.id, killer.name); }
    }
    if (YAN_ENABLED && !MOBS[m.type]?.dummy) {   // ผ้ายันต์ (shared/yantraConfig.ts YAN_SOURCES): บอส 1–3 ผืนแน่นอน · มอนทั่วไป 0.5% + 0.1% ทุก 10 เลเวลมอน
      if (MOBS[m.type]?.boss) { const n = YAN_SOURCES.boss[0] + Math.floor(Math.random() * (YAN_SOURCES.boss[1] - YAN_SOURCES.boss[0] + 1)); for (let i = 0; i < n; i++) items.push(YAN_ITEM); }
      else if (Math.random() * 100 < (YAN_SOURCES.mobPct + YAN_SOURCES.mobPctPer10Lv * Math.floor((MOBS[m.type]?.level ?? 1) / 10)) * dm) items.push(YAN_ITEM);
    }
    if (items[0] && killer.yan?.i === "phosop" && Math.random() < 0.03) items.push(items[0]);
    if ((this.dungeon?.def?.key === "puroi" || this.dungeon?.def?.key === "chalawan" || this.dungeon?.def?.key === "anodat") && MOBS[m.type]?.bossFight) items.length = 0;   // ตำหนักปู่ร้อยพระ: ดรอปพระเครื่องอย่างเดียว (แพ็ก dungeon_puroi) · ไม่มีผ้ายันต์/ยาหล่นพื้นตอนบอสตาย   // ยันต์พระแม่โพสพ: 3% ดรอปของประจำตัวมอนเป็น 2 เท่า
    for (const item of items) {
      if (!item || !ITEMS[item]) continue;
      const own = this.lootOwner(killer, m);
      if (this.botDry(own, now)) continue;   // เจ้าของของสตามิน่าหมดขณะ auto = ไม่ได้ไอเท็ม
      if (this.vipDirectLoot(own, item, undefined, now)) continue;   // VIP เก็บของอัตโนมัติ: เข้ากระเป๋า/ขายทันที ไม่หล่นพื้น (ตัวกรอง/กระเป๋าเต็ม = หล่นพื้นตามเดิม)
      const g: GroundItem = { id: "g" + ++this.groundSeq, item, x: m.x, y: m.y };   // ปาร์ตี้ "แบ่งของเท่ากัน" = สุ่มเจ้าของจากสมาชิกที่อยู่ใกล้ (ผู้ใช้สั่ง 2026-10-19)
      const mine = [...this.ground.entries()].filter(([, v]) => v.owner === own.id);
      for (const [old] of mine.slice(0, Math.max(0, mine.length - MAX_GROUND_ITEMS + 1))) {   // เกินเพดานต่อคน: ของที่หล่นนานสุดของคนนั้นหายก่อน
        this.ground.delete(old); this.groundExpire.delete(old);
        this.send(own, { t: "expire", id: old });
      }
      this.ground.set(g.id, { ...g, owner: own.id, at: Date.now() });
      this.groundExpire.set(g.id, now + GROUND_ITEM_MS);
      this.send(own, { t: "drop", g });   // เห็นเฉพาะเจ้าของ
    }

    if (!this.dungeon && !this.tower && !isWbMap(this.map.id) && !this.botDry(killer, now)) for (const it of rollTplusMapDrop(this.map.id, killer.cls)) {   // T+ แมพสวรรค์ (2026-12-03): ผู้ฆ่าคนเดียว โอกาสคงที่
      const roll = tplusRoll(it);
      console.info("[tplus-drop]", it, killer.name, this.map.id, m.type);
      if (this.vipDirectLoot(killer, it, roll, now)) continue;
      const g: GroundItem = { id: "g" + ++this.groundSeq, item: it, x: m.x, y: m.y, q: roll.q };
      this.ground.set(g.id, { ...g, owner: killer.id, at: Date.now(), roll });
      this.groundExpire.set(g.id, now + GROUND_ITEM_MS);
      this.send(killer, { t: "drop", g });
    }
    const def = MOBS[m.type];
    const aoe = killer.aoeKill && now - killer.aoeKill.at <= AOE_MONEY_WINDOW_MS ? { at: killer.aoeKill.at, n: killer.aoeKill.n + 1 } : { at: now, n: 1 }; killer.aoeKill = aoe;   // ตีวงฆ่าหลายตัวพร้อมกัน: เบี้ยลดตามลำดับตัว (2026-11-01)
    const mr = def.money ? mobMoneyRange(def.money[0], def.money[1], def.level ?? 1) : null, money0 = mr && MONSTER_MONEY_ENABLED && !this.botDry(killer, now) ? Math.round((mr[0] + Math.floor(Math.random() * (mr[1] - mr[0] + 1))) * aoeMoneyMult(aoe.n)) : 0, money = money0 > 0 ? Math.round(money0 * (this.isVip(killer, now) ? 1 + CARD_MONEY_PCT / 100 : 1) * (1 + this.cbookSrv.mods(killer).moneyPct / 100)) : money0;   // โบนัสหน้าสมุด เบี้ย +%   // VIP เบี้ย +20% (2026-10-22)   // ลดครึ่ง (MONSTER_MONEY_MULT)   // เปิดขายของมอน = ไม่ให้เบี้ยตรง ๆ (ได้จากขายวัตถุดิบให้ร้าน)
    const ym = money > 0 ? Math.round(money * (this.yv(killer, "thung") + this.yv(killer, "mahametta") + (def.boss ? killer.amu?.bossMoney ?? 0 : 0)) / 100) : 0;   // ยันต์ถุงเงิน/มหาเมตตา: เบี้ย +v% · พระเครื่อง: เบี้ยที่ได้จากบอส +v%
    killer.money += money + ym; econ("mob_kill", money + ym);
    { const wv = this.yv(killer, "winyan") + (killer.amu?.killHeal ?? 0); if (wv) this.yanHeal(killer, killer.maxHp * wv / 100); }   // ยันต์ดูดวิญญาณ / พระเครื่อง "ฆ่ามอนฟื้น HP": ฆ่ามอนได้ ฟื้น HP v%
    // EXP: ผู้ฆ่าไม่อยู่ปาตี้ (หรือไม่มีสมาชิกอื่นเข้าเกณฑ์) = ได้ def.exp เต็มเหมือนเดิม · อยู่ปาตี้ = แบ่งเท่ากันเฉพาะสมาชิกที่เข้าเกณฑ์ (ดู shared/partyExp.ts)
    const cand = (q: Player): PartyCand => ({ userId: q.userId, x: q.x, y: q.y, dead: q.dead, level: q.level, party: q.party?.members ?? null });
    const plan = partyExpPlan(def.exp, cand(killer), [...this.players.values()].map(cand), m);
    const each = plan.each;
    let gained = each;
    if (this.botDry(killer, now)) gained = 0;
    for (const q of [...this.players.values()].filter((x) => plan.sharers.includes(x.userId))) {
      if (this.botDry(q, now)) continue;   // สตามิน่าหมดขณะ auto = ไม่ได้ EXP (ส่วนแบ่งของคนอื่นเท่าเดิม)
      const lvMul = expLevelMult(q.level, def.level ?? 1);   // ห่าง 15–20 = 25% · เกิน 20 = 0
      if (lvMul < 1 && now >= (q.expGapAt ?? 0)) { q.expGapAt = now + 60_000; this.send(q, { t: "notice", text: `${def.name} Lv.${def.level ?? 1}${q !== killer ? ` (เพื่อนปาร์ตี้ตี)` : ""}: ` + (lvMul === 0 ? `ห่างจากคุณเกิน ${EXP_LEVEL_GAP} เลเวล ไม่ได้รับ EXP` : `ห่างจากคุณ ${EXP_REDUCE_GAP} เลเวลขึ้นไป ได้ EXP ${EXP_REDUCE_PCT}%`) }); }   // บอกชื่อมอน (ผู้เล่นแจ้ง 2026-11-04: Lv174 ตีมอน 188 แต่ขึ้นเตือนเพราะเพื่อนปาร์ตี้ตีมอน 196)
      const g = lvMul > 0 ? this.gainExp(q, Math.max(1, Math.floor(each * lvMul * (isPkChannel(this.channel) ? PK_EXP_MULT : 1))), plan.sharers.length) : 0;   // ช่อง PK: EXP x PK_EXP_MULT (1.25)
      if (q === killer) gained = g;
      if (q !== killer) this.send(q, { t: "stats", self: this.stats(q) });
    }
    this.send(killer, { t: "exp", x: m.x, y: m.y, exp: gained, money: money + ym });
    if (ITEM_SOURCES_ACTIVE) this.gearDrops(m, plan.sharers.filter((u) => { const q = [...this.players.values()].find((x) => x.userId === u); return !q || !this.botDry(q, now); }), now);   // สตามิน่าหมดขณะ auto = ไม่ได้อุปกรณ์   // ดรอปอุปกรณ์ (ผู้ฆ่า + ผู้ได้แบ่ง EXP คนละครั้ง · สวิตช์ปิด = ไม่ทำอะไร)
    this.countKill(killer, m.type);
    const hitters = m.hitBy ? [...this.players.values()].filter((x) => m.hitBy!.has(x.userId)) : [];   // บอส: คนที่ร่วมตีโดน (อยู่ในห้องนี้)
    m.hitBy = undefined;
    for (const q of hitters) if (q !== killer) this.countKill(q, m.type);   // ร่วมตีบอส = ได้นับเควสล่ามอนด้วย ไม่ต้องตีปิด/ไม่ต้องอยู่ปาร์ตี้เดียวกัน (ผู้ใช้สั่ง 2026-10-21)
    this.achs.kill([...this.players.values()].filter((x) => plan.sharers.includes(x.userId)), hitters, m.type, now);   // ความสำเร็จ: ล้มมอน
    if (GUILD_V2_ENABLED) killer.gKills = (killer.gKills ?? 0) + 1;   // ภารกิจกิลด์: ล่ามอน (รายงานตอน save)
    for (const q of [...this.players.values()].filter((x) => plan.sharers.includes(x.userId))) this.dailyCount(q, "kill", 1, now);   // เควสประจำวัน: ล่ามอน (ผู้ที่ได้แบ่ง EXP ทุกคน)
    {   // ภารกิจลอยกระทง: ล่ามอน (ผู้ได้แบ่ง EXP) · บอสสนาม (ผู้ได้แบ่ง EXP + ผู้ร่วมตี · ไม่นับดันเจี้ยน/หอคอย/บอสโลก)
      const sh = [...this.players.values()].filter((x) => plan.sharers.includes(x.userId));
      for (const q of sh) this.loyCount(q, "kill", 1, now);
      if (MOBS[m.type]?.boss && !this.dungeon && !this.tower && !isWbMap(this.map.id)) for (const q of new Set([...sh, ...hitters])) this.loyCount(q, "fboss", 1, now);
    }
    for (const q of [...this.players.values()].filter((x) => plan.sharers.includes(x.userId))) { this.spass.count(q, "hunt", 1, now); if ((q.party?.members.length ?? 0) > 1) this.spass.count(q, "phunt", 1, now); }   // Siam Pass: ล่ามอน / ล่ากับปาร์ตี้
    if (YS_ENABLED && MOBS[m.type].boss && (def.level ?? 0) >= YS_MAP_BOSS_MIN_LEVEL && !def.towerOnly && !WB_MOBS.includes(m.type) && Object.values(MAPS).some((g) => g.zones[m.type]))   // ยันต์รีออฟจากบอสแมพ Lv150+ (shared/yantraSources.ts)
      for (const q of [...this.players.values()].filter((x) => plan.sharers.includes(x.userId))) if (!this.botDry(q, now)) this.ysGive(q, mapBossYantraRoll(def.level ?? 0, Math.random), def.name);
    if (MOBS[m.type].boss) this.dailyBossKill([...this.players.values()].filter((x) => plan.sharers.includes(x.userId) || hitters.includes(x)), m.type, now);
    if (SPASS_HEAVEN_BOSSES.includes(m.type)) for (const q of [...this.players.values()].filter((x) => plan.sharers.includes(x.userId) || hitters.includes(x))) {   // Siam Pass ฤดู 2: ล้มบอสแมพสวรรค์ (ได้แบ่ง EXP หรือร่วมตี)
      this.spass.count(q, "hboss", 1, now, m.type);
      if (m.type === SPASS_NAGA_KING) this.spass.count(q, "nagaking", 1, now);
    }   // + คนที่ร่วมตีบอส   // เควสประจำวันล่าบอส (ผู้ที่ได้แบ่ง EXP ทุกคน)
    this.send(killer, { t: "stats", self: this.stats(killer) });
    if (this.tower) this.towerOnKill(now);
    if (this.dungeon && def.bossFight) this.dungeonWin(plan.sharers, now);
    if (burst) for (const q of [...this.players.values()]) if (!q.dead && !q.warping && cheb(q.x, q.y, m.x, m.y) <= burst.radius) this.mobAoeHit(m, q, burst.pct / 100, now);   // หลังแจก EXP/ของแล้ว (สลบจากระเบิดไม่เสีย EXP ตัวที่เพิ่งฆ่า)
  }

  // ---------- ปาตี้ (สถานะจริงอยู่ที่ ChatHub · ที่นี่ถือ cache ต่อผู้เล่นเพื่อให้ killMob ตัดสินแบบ sync) ----------

  private partyApply(p: Player, members: string[] | null, rev: number, loot?: string) {
    if (p.party && rev < p.party.rev) return;   // ข้อมูลเก่ากว่าที่ถืออยู่ (มาช้ากว่ากัน) ทิ้ง
    const first = p.party === undefined;   // ครั้งแรกหลังเข้าแมพ (ดึงจาก hub) ไม่ใช่การเข้าปาร์ตี้ใหม่
    const inParty = !!members && members.length > 1, was = !!p.party && p.party.members.length > 1;
    p.party = { members: inParty ? [...members!] : [], rev, ...(loot ? { loot } : {}) };   // ไม่อยู่ปาตี้ก็เก็บเลขรุ่นไว้ ไว้ปัดข้อมูลเก่าที่มาช้า
    if (inParty && !was) { p.partyVKey = undefined; p.partyVAt = 0; p.partyBeatAt = Date.now(); }   // เพิ่งเข้าปาตี้ → รายงาน HP ทันที
    if (inParty && !was && !first) this.achs.party(p);   // ความสำเร็จ: เข้าปาร์ตี้
  }
  /** RPC จาก ChatHub: สมาชิกภาพปาตี้ของผู้เล่นคนนี้เปลี่ยน */
  partySet(userId: string, members: string[] | null, rev: number, loot?: string): void {
    const p = [...this.players.values()].find((x) => x.userId === userId);
    if (p) this.partyApply(p, members, rev, loot);
  }
  /** เจ้าของของดรอปจากมอนตัวนี้: ปาร์ตี้ตั้ง "แบ่งของเท่ากัน" = สุ่มจากสมาชิกในห้องนี้ที่ยังไม่สลบและอยู่ใกล้มอน (เกณฑ์เดียวกับแบ่ง EXP) · ไม่งั้น = ผู้ฆ่า */
  private lootOwner(killer: Player, m: { x: number; y: number }): Player {
    const pt = killer.party;
    if (!PARTY_ENABLED || !pt || pt.members.length < 2 || pt.loot !== "random") return killer;
    const pool = [...this.players.values()].filter((q) => pt.members.includes(q.userId) && !q.dead && !q.warping && cheb(q.x, q.y, m.x, m.y) <= PARTY_EXP_RANGE);
    return pool.length ? pool[Math.floor(Math.random() * pool.length)] : killer;
  }
  private partyPull(p: Player) {
    if (!PARTY_ENABLED) return;
    try { void this.chatHub().partyOf(p.userId).then((r) => { if (this.players.get(p.id) === p) this.partyApply(p, r.members, r.rev, r.loot); }).catch(() => {}); } catch { /* ignore */ }
  }
  /** รายงาน HP ขึ้น hub เมื่อเปลี่ยน (ถี่สุด PARTY_VITALS_MIN_MS) และซิงก์ซ้ำทุก PARTY_SYNC_BEAT_MS — ผู้เล่นที่ไม่อยู่ปาตี้ไม่มีการเรียก hub เลย */
  private partyTick(p: Player, now: number) {
    if (!PARTY_ENABLED || !p.party || p.party.members.length < 2) return;
    const key = `${p.hp}|${p.maxHp}`;
    const changed = key !== p.partyVKey && now >= (p.partyVAt ?? 0) + PARTY_VITALS_MIN_MS;
    const beat = now >= (p.partyBeatAt ?? 0) + PARTY_SYNC_BEAT_MS;
    if (!changed && !beat) return;
    p.partyVKey = key; p.partyVAt = now; p.partyBeatAt = now;
    try { void this.chatHub().partyVitals(p.userId, p.hp, p.maxHp).then((r) => { if (this.players.get(p.id) === p) this.partyApply(p, r.members, r.rev, r.loot); }).catch(() => {}); } catch { /* ignore */ }
  }

  /** ได้ EXP แล้วเลเวลขึ้นกี่ขั้นก็ได้ (เลือด/SP เต็มเมื่อขึ้นเลเวล) เลเวลสูงสุดแล้ว EXP ไม่เกินหลอด */
  private expLogN?: number;
  private mktLogN?: number;
  /** plain = EXP เควส/รางวัล ไม่คูณตัวคูณใด ๆ (กิจกรรม/บัตร EXP/กิลด์/ปีก · ผู้ใช้สั่ง 2026-11-01 "ให้ x แค่กับมอน") */
  private gainExp(p: Player, exp: number, partyN?: number, plain = false): number {
    const wall = Date.now();
    const exp0 = exp;
    if (!plain && rebirthExpPct(rebirthOf(p.quests))) exp = Math.floor(exp * (1 + rebirthExpPct(rebirthOf(p.quests)) / 100));   // จุติ: EXP +5% ต่อครั้ง (rebirthExpPct)
    if (!plain && (p.yan || p.gcFx?.expPct)) exp = Math.floor(exp * (1 + (this.yv(p, "metta") + this.yv(p, "mahametta")) / 100));   // + การ์ดกาชา EXP (yv รวมแล้ว)   // ยันต์เมตตา/มหาเมตตา: EXP +v%
    if (!plain && this.gsExpPct(p, wall)) exp = Math.floor(exp * (1 + this.gsExpPct(p, wall) / 100));   // ศึกชิงเมือง: กิลด์เจ้าเมือง EXP +10% · สาส์นอวยพรกิลด์ +20%
    if (!plain) exp = Math.floor(exp * (GUILD_V2_ENABLED && p.gBuff?.exp ? 1 + p.gBuff.exp / 100 : 1) * (1 + this.cbookSrv.mods(p).expPct / 100) * (1 + wgDropExpPct(p.wingKind) / 100) * expBoostMult(wall) * mallExpMult(hasPermaPerk(p.name, "exp") || wall < (p.quests.expPassUntil ?? 0) ? Math.max(1, p.mall?.boostMs ?? 0) : p.mall?.boostMs ?? 0, p.mall?.cardUntil ?? 0, wall));   // บัตรรายวันมีผลแม้ข้อมูลร้านทองยังโหลดไม่ขึ้น   // + บัตร x2 EXP รายวัน (quests.expPassUntil)   // hasPermaPerk exp = EXP x2 ถาวร (ตามชื่อ)   // กิจกรรม EXP คูณ (shared/eventConfig.ts) × บัตร EXP/บัตรรายเดือน (ร้านทอง) · หมดเวลา = x1
    if (expBoostMult(wall) > 1 && (/kenny/i.test(p.name) || (this.expLogN = (this.expLogN ?? 0) + 1) <= 40)) console.info("[exp]", p.name, "lv", p.level, "base", exp0, "→", exp, "x", expBoostMult(wall), "mall", p.mall ? mallExpMult(p.mall.boostMs, p.mall.cardUntil, wall) : "-");   // วินิจฉัย EXP x2 (จำกัด 40 บรรทัดต่อห้อง)
    const before = p.level, cap = this.lvCap(p);   // เลเวลตันตามจุติ (250 + 30 × ครั้ง)
    p.exp += exp;
    if (p.level >= cap) p.exp = Math.min(p.exp, expToNext(p.level));
    while (p.level < cap && p.exp >= expToNext(p.level)) {
      p.exp -= expToNext(p.level);
      p.level++;
      p.points += statPointsForLevel(p.level);
      this.recalc(p);
      if (!this.rdLocked()) { p.hp = p.maxHp; p.sp = p.maxSp; }   // ห้องดวลระหว่างยก: เลเวลอัป (รับรางวัลเควส/หีบ) ไม่เติมเลือด กันเลี่ยงเพดานยา
    }
    // แถบ EXP (docs/hud-status.md): เจ้าตัวได้ค่าหลังได้ EXP, เลเวลขึ้น = ทุกคนในแมพเห็นแสง
    this.send(p, expGainMsg(exp, p.exp, expToNext(p.level), p.level, partyN));
    if (p.level > before) { this.broadcast({ t: "level_up", id: p.id, level: p.level }); this.chatPresence(p); this.questOffers(p); this.skillSync(p); this.send(p, { t: "stats", self: this.stats(p) }); }   // เลเวลขึ้น: แต้มสกิล/แต้มค่าพลังใหม่ส่งทันที (เดิมแต้มสกิลขึ้นตอนเปลี่ยนแมพ · ผู้ใช้แจ้ง 2026-10-25)
    return exp;   // EXP ที่ได้จริงหลังคูณกิจกรรม/บัตร (ตัวเลข "+EXP" ลอยเหนือหัวใช้ค่านี้)
  }

  private aliveMob(id: string | null): Mob | undefined {
    if (!id) return undefined;
    const m = this.mobs.get(id);
    return m && m.alive ? m : undefined;
  }

  // ---------- สตามิน่าบอท + บอทออฟไลน์ (shared/botStamina.ts · ผู้ใช้สั่ง 2026-10-18) ----------
  private isVipNow(p: Player, now: number): boolean { return (p.mall?.cardUntil ?? 0) > now; }
  private botLeftMs(p: Player, now: number): number { return p.bot?.ready && !BOT_UNLIMITED ? Math.max(0, botLimitMs(this.isVipNow(p, now)) - p.bot.usedMs) : Infinity; }
  /** เปิด auto ได้ไหม (แจ้งเวลาที่เหลือ/หมด) */
  private botAllowAuto(p: Player, now: number): boolean {
    if (!BOT_STAMINA_ENABLED || BOT_UNLIMITED || !p.bot?.ready) return true;   // ไม่จำกัดเวลาบอท: ไม่แจ้งสตามิน่า
    this.botRoll(p, now);
    const left = this.botLeftMs(p, now), lim = fmtStamina(botLimitMs(this.isVipNow(p, now)));
    p.bot.lastAt = now;
    if (left <= 0) { this.send(p, { t: "notice", text: `สตามิน่าบอทวันนี้หมดแล้ว — auto ทำงานต่อได้ แต่ไม่ได้รับ EXP และไอเท็มจากมอน/บอสในแมพ จนถึง 05:00` }); this.botSend(p, now); return true; }   // ผู้ใช้สั่ง 2026-10-20: หมดแล้วยัง auto ได้
    this.send(p, { t: "notice", text: `สตามิน่าบอทเหลือ ${fmtStamina(left)} (วันละ ${lim} · รีเซ็ต 05:00)` });
    this.botSend(p, now);
    return true;
  }
  /** สตามิน่าหมด + เปิด auto อยู่ในแมพทั่วไป (ไม่ใช่ดันเจี้ยน/หอคอย) = ฆ่ามอน/บอสในแมพไม่ได้ EXP และไอเท็ม จนรีเซ็ต 05:00 (ผู้ใช้สั่ง 2026-10-20) */
  private botDry(p: Player, now: number): boolean {
    if (!BOT_STAMINA_ENABLED || !p.bot?.ready || !p.auto || this.dungeon || this.tower || this.rk || this.gs) return false;
    this.botRoll(p, now);
    return this.botLeftMs(p, now) <= 0;
  }
  /** ส่งสตามิน่าที่เหลือให้หน้าเกม (หน้าต่าง/ป้ายบอท) */
  private botSend(p: Player, now: number) { if (p.bot?.ready && !BOT_UNLIMITED) this.send(p, { t: "bot_stamina", leftMs: Math.round(this.botLeftMs(p, now)), limitMs: botLimitMs(this.isVipNow(p, now)) }); }
  /** ข้ามวัน (05:00) = เริ่มนับใหม่ */
  private botRoll(p: Player, now: number) { const b = p.bot; if (b && b.day !== botDay(now)) { b.day = botDay(now); b.usedMs = 0; } }
  /** ทุก tick: เปิด auto และไม่สลบ = นับเวลา · ครบ = ปิด auto · บันทึกทุก 60 วิ */
  private botTick(p: Player, now: number) {
    const b = p.bot; if (!b?.ready) return;
    this.botRoll(p, now);
    const had = this.botLeftMs(p, now) > 0;
    if (p.auto && !p.dead && !this.dungeon && !this.tower) b.usedMs += Math.max(0, Math.min(1000, now - b.lastAt));
    b.lastAt = now;
    if (p.auto && had && this.botLeftMs(p, now) <= 0) {   // เพิ่งหมด: auto ทำงานต่อ (ผู้ใช้สั่ง 2026-10-20) แต่ฆ่ามอน/บอสในแมพไม่ได้ EXP/ไอเท็ม (botDry)
      this.send(p, { t: "notice", text: "สตามิน่าบอทวันนี้หมดแล้ว — auto ทำงานต่อได้ แต่ไม่ได้รับ EXP และไอเท็มจากมอน/บอสในแมพ จนถึง 05:00" });
      this.botSend(p, now);
      void this.botSave(p);
    } else if (p.auto && now - b.savedAt >= 60_000) { void this.botSave(p); this.botSend(p, now); }
  }
  private async botSave(p: Player): Promise<void> {
    const b = p.bot; if (!b?.ready || !this.env.DB) return;
    b.savedAt = Date.now();
    try {
      await this.env.DB.prepare("INSERT INTO bot_stamina (user_id, day, used_ms, off_at, off) VALUES (?, ?, ?, ?, ?) ON CONFLICT (user_id) DO UPDATE SET day = excluded.day, used_ms = excluded.used_ms, off_at = excluded.off_at, off = excluded.off")
        .bind(p.userId, b.day, Math.round(b.usedMs), b.offAt, b.off ? JSON.stringify(b.off) : null).run();
    } catch (e) { console.error("[bot] save failed", p.userId.slice(0, 8), String(e)); }
  }
  /** เข้าเกม: โหลดสตามิน่า (ไม่มีตาราง = ไม่จำกัด) แล้วคิดผลบอทออฟไลน์ที่ค้าง */
  private async botWelcome(p: Player): Promise<void> {
    if (!BOT_STAMINA_ENABLED || !this.env.DB) return;
    let row: { day: number; used_ms: number; off_at: number; off: string | null } | null = null;
    try { row = await this.env.DB.prepare("SELECT day, used_ms, off_at, off FROM bot_stamina WHERE user_id = ?").bind(p.userId).first(); }
    catch (e) { if (!/no such table/i.test(String(e))) console.error("[bot] load failed", String(e)); return; }
    if (!this.players.has(p.id)) return;
    const now = Date.now();
    let off: BotOffline | null = null; try { off = row?.off ? JSON.parse(row.off) as BotOffline : null; } catch { off = null; }
    p.bot = { day: row?.day ?? botDay(now), usedMs: row?.used_ms ?? 0, offAt: row?.off_at ?? 0, off, ready: true, lastAt: now, savedAt: now };
    const offDay = p.bot.offAt ? botDay(p.bot.offAt) : -1;
    this.botRoll(p, now);
    if (p.bot.offAt > 0 && p.bot.off) this.botSettle(p, p.bot.off, p.bot.offAt, offDay, now);
    p.bot.offAt = 0; p.bot.off = null;
    this.botSend(p, Date.now());
    await this.botSave(p);
  }
  /** ออกเกมตอนเปิด auto: จำแมพ/ชนิดมอนในวงบอท/ตัวกรองเก็บของ/สตามิน่าที่เหลือ */
  private async botGoOffline(p: Player, now: number): Promise<void> {
    const b = p.bot;
    if (!BOT_STAMINA_ENABLED || !b?.ready) return;
    this.botRoll(p, now);
    const leftMs = BOT_UNLIMITED ? OFFLINE_UNLIMITED_MS : this.botLeftMs(p, now);   // ไม่จำกัดเวลา: บอทออฟไลน์ฝึกตลอดที่ออกเกม
    if (!p.auto || p.dead || this.dungeon || this.tower || this.rk || this.gs || !Number.isFinite(leftMs)) { await this.botSave(p); return; }   // ไม่ได้บอทต่อ: บันทึกเวลาที่ใช้ไปอย่างเดียว
    const a = this.autoArea(p), only = !p.autoAtkAll && p.autoMobs?.size ? p.autoMobs : null;
    const circle = new Set([...this.mobs.values()].filter((m) => { const d = MOBS[m.type]; return !!d && !d.boss && !d.dummy && !d.bossFight && (!only || only.has(m.type)) && Math.hypot(m.x - a.cx, m.y - a.cy) <= a.r; }).map((m) => m.type));
    const rate = offlineRate(p.autoKills ?? [], now, (t) => circle.has(t));   // ฆ่าได้จริงไม่พอ (เช่น ยืนข้างมอนที่แรงเกิน) = ไม่มีบอทออฟไลน์
    if (!rate) { await this.botSave(p); return; }
    const mobs = rate.mobs;
    b.offAt = now;
    b.off = { map: this.map.id, mobs, leftMs, ...(p.autoSell ? { sell: true } : {}), ...(p.autoSell && p.sellQs?.length ? { gs: p.sellQs, gt: p.sellTypes ?? null } : {}), lootOff: [...(p.autoLootOff ?? [])], kinds: p.autoLootKinds ? [...p.autoLootKinds] : null, minTier: p.autoMinTier ?? 0, minQ: p.autoMinQ ?? 0, qs: p.autoQs ? [...p.autoQs] : null, vip: this.isVipNow(p, now), spk: rate.spk };
    await this.botSave(p);
  }
  /** คิดผลบอทออฟไลน์: เวลา = min(ออกเกม → ตอนนี้, สตามิน่าที่เหลือตอนออก) · ฆ่า 1 ตัวต่อ OFFLINE_SEC_PER_KILL วิ
   *  ได้ EXP + ของดรอปของมอนในวงบอท (สุ่มแบบเดียวกับตอนออนไลน์ · ตามตัวกรองเก็บของ) · ไม่ตาย ไม่ใช้ยา · อุปกรณ์ล้นกระเป๋า → จดหมาย */
  private botSettle(p: Player, off: BotOffline, offAt: number, offDay: number, now: number) {
    const ms = Math.max(0, Math.min(now - offAt, off.leftMs));
    const mobs = off.mobs.filter((t) => MOBS[t] && !MOBS[t].boss);
    const kills = mobs.length ? offlineKills(ms, Number(off.spk) || undefined) : 0;
    if (p.bot && offDay === p.bot.day) p.bot.usedMs += ms;   // ยังเป็นวันเดียวกับตอนออก = หักสตามิน่าวันนี้ (ข้ามวันแล้ว = วันใหม่เริ่มเต็ม)
    if (kills <= 0 && !(mobs.length && now - offAt > off.leftMs)) return;   // สตามิน่าหมด: ยังส่งรายงาน (บอทอยู่ต่อแต่ไม่ได้ EXP/ไอเท็ม)
    const keep = { off: p.autoLootOff, kinds: p.autoLootKinds, minTier: p.autoMinTier, minQ: p.autoMinQ, qs: p.autoQs };
    p.autoLootOff = new Set(off.lootOff); p.autoLootKinds = off.kinds ? new Set(off.kinds) : null; p.autoMinTier = off.minTier; p.autoMinQ = off.minQ; p.autoQs = off.qs ? new Set(off.qs) : null;
    let exp = 0, mailed = 0, gearN = 0;
    const stacks = new Map<string, number>(); const gears: { item: string; roll: GearRoll | null }[] = [];
    const monN = new Map<string, number>();
    for (let i = 0; i < kills; i++) {
      const type = mobs[Math.floor(Math.random() * mobs.length)], def = MOBS[type];
      monN.set(type, (monN.get(type) ?? 0) + 1);
      exp += Math.floor(def.exp * expLevelMult(p.level, def.level ?? 1));   // บอทออฟไลน์: ห่าง 15–20 = 25% · เกิน 20 = 0
      if (def.drop && Math.random() < def.drop.chance) stacks.set(def.drop.item, (stacks.get(def.drop.item) ?? 0) + 1);
      for (const d of MATERIAL_DROPS) if (Math.random() < d.chance) stacks.set(d.item, (stacks.get(d.item) ?? 0) + 1);
      if (GEAR_SET_ENABLED) for (const g of rollMapGearDrops(off.map, def.level ?? 1, false, this.gearRng, 1)) gears.push({ item: g.item, roll: rollsEnabled() ? g.roll : null });
      for (const it of rollTplusMapDrop(off.map, p.cls)) gears.push({ item: it, roll: tplusRoll(it) });   // T+ แมพสวรรค์: บอทออฟไลน์ได้เหมือนตีเอง (โอกาสคงที่)
    }
    const got: string[] = [], items = new Map<string, { item: string; n: number; q?: number }>();
    const vipOff = off.vip ?? this.isVipNow(p, now);   // ขายอัตโนมัติ (VIP): ใช้สถานะ VIP + ค่าที่ตั้งไว้ตอนออกเกม
    const sellOff = { on: !!off.sell, vip: vipOff, gearQs: parseGearQs(off.gs), gearTypes: parseGearTypes(off.gt) };   // ขายอุปกรณ์: สี/ประเภทที่ตั้งไว้ตอนออกเกม
    for (const [item, n] of stacks) if (ITEMS[item] && this.lootWanted(p, item)) { if (this.vipAutoSell(p, item, n, now, sellOff)) continue; this.give(p, item, n); got.push(`${ITEMS[item].name} ×${n}`); items.set(item, { item, n }); }
    for (const g of gears) {
      if (!ITEMS[g.item] || !this.lootWanted(p, g.item, g.roll?.q)) continue;
      if (this.vipAutoSell(p, g.item, 1, now, sellOff, g.roll ?? undefined)) continue;   // VIP ขายอุปกรณ์อัตโนมัติ: ไม่นับในรายงาน (แจ้งยอดขายแยก)
      gearN++;
      { const key = `${g.item}~${g.roll?.q ?? ""}`, e = items.get(key); if (e) e.n++; else items.set(key, { item: g.item, n: 1, ...(g.roll ? { q: g.roll.q } : {}) }); }
      if (bagOf(p.items).length + 1 > this.bagMax(p)) { this.mailGear(p, g.item, g.roll, now); mailed++; } else this.give(p, g.item, 1, g.roll ?? undefined);
    }
    p.autoLootOff = keep.off; p.autoLootKinds = keep.kinds; p.autoMinTier = keep.minTier; p.autoMinQ = keep.minQ; p.autoQs = keep.qs;
    const vip = off.vip ?? this.isVipNow(p, now);
    if (vip) exp = Math.floor(exp * (1 + OFFLINE_VIP_EXP_PCT / 100));   // VIP: EXP ออฟไลน์ +20% (ผู้ใช้สั่ง 2026-10-19)
    const pctOf = () => (p.level >= MAX_LEVEL ? 100 : Math.min(100, Math.floor((p.exp / Math.max(1, expToNext(p.level))) * 100)));
    const lv0 = p.level, pct0 = pctOf();
    const gained = this.gainExp(p, exp);
    this.send(p, { t: "inv", items: this.invOf(p) });
    this.questInvChanged(p);
    // หน้าต่างรายงาน (แทนข้อความ notice เดิม · ผู้ใช้สั่ง 2026-10-19): ไม่มีเบี้ย · สาเหตุหยุดมีแค่ สตามิน่าหมด / ฝึกตลอดที่ออฟไลน์
    this.send(p, { t: "bot_report", r: { awayMs: now - offAt, ms, out: now - offAt > off.leftMs, map: off.map, kills, exp: gained, vip, lv0, lv1: p.level, pct0, pct1: pctOf(),
      mons: [...monN].map(([type, n]) => ({ type, n })).sort((a, b) => b.n - a.n), items: [...items.values()], mailed } });
    void got;
    if (p.asBatch) this.autoSellFlush(p, "บอทออฟไลน์");
    console.info("[bot-offline]", p.userId.slice(0, 8), off.map, "ms", ms, "kills", kills, "exp", gained, "gear", gearN, "mailed", mailed);
  }

  /** ขายของอัตโนมัติ (VIP · shared/vipAutoSell.ts): ของที่แม่ค้ายารับซื้อ → เบี้ยทันทีที่ราคาร้าน ไม่เข้ากระเป๋า · คืน true = ขายแล้ว (ไม่ต้อง give)
   *  ไม่ขาย: ปิดช่อง/ไม่ใช่ VIP/ไม่ใช่วัตถุดิบที่ร้านรับซื้อ/ล็อกไว้/เควสเก็บของที่รับอยู่ยังต้องใช้ · เบี้ยบันทึกตามรอบปกติ (เหมือนเบี้ยจากมอน) */
  private vipAutoSell(p: Player, item: string, n: number, now: number, o?: { on: boolean; vip: boolean; gearQs?: number[]; gearTypes?: string[] | null }, roll?: GearRoll): boolean {
    if (n <= 0) return false;
    const price = autoSellPrice(item, { on: o ? o.on : !!p.autoSell, vip: o ? o.vip : this.isVipNow(p, now), locks: p.quests.locks, questNeed: (it) => this.collectNeed(p, it),
      gearQs: o ? o.gearQs : p.sellQs, gearTypes: o ? o.gearTypes : p.sellTypes }, { q: roll?.q ?? 0 });   // อุปกรณ์ที่เพิ่งดรอป: ตีบวก 0 ไม่มีการ์ด ยังไม่สวม (ของในกระเป๋าไม่ขายย้อนหลัง)
    if (price === undefined) return false;
    const gain = price * n;
    p.money += gain; econ("vip_autosell", gain);
    p.asBatch = autoSellAdd(p.asBatch, item, n, gain, now);
    p.asMoney = true;   // ส่ง stats (เบี้ย) รวมใน tick ถัดไป (เก็บ/ดรอปหลายชิ้นใน tick เดียว = คิด stats ครั้งเดียว)
    return true;
  }
  /** เก็บของอัตโนมัติ (VIP · ผู้เล่นขอ 2026-11-05 · เจ้าของอนุมัติ): ของที่ดรอปให้ผู้เล่นนี้เข้ากระเป๋า/ขายอัตโนมัติทันที ไม่หล่นพื้น · คืน false = ให้หล่นพื้นตามเดิม
   *  ต้อง: สวิตช์เปิด + ช่องในหน้าต่างบอทไม่ปิด + VIP + ออนไลน์อยู่ในห้องนี้ + ไม่สลบ · ตัวกรองหน้าต่างบอท (lootWanted) ไม่เก็บ = หล่นพื้น (เก็บเองได้)
   *  ขายอัตโนมัติก่อน (vipAutoSell) · ไม่ขายแล้วกระเป๋าอุปกรณ์เต็ม/วัตถุดิบเต็มเพดาน = หล่นพื้น (ของไม่หาย) · สตามิน่าหมด/ปาร์ตี้แบ่งของ ตัดสินก่อนเรียก (เจ้าของ = lootOwner) */
  private vipDirectLoot(p: Player, item: string, roll: GearRoll | undefined, now: number): boolean {
    if (!VIP_AUTOLOOT_ENABLED || !(p.vipLoot ?? VIP_AUTOLOOT_DEFAULT) || !this.isVipNow(p, now) || p.dead || this.players.get(p.id) !== p || !ITEMS[item]) return false;
    if (!this.lootWanted(p, item, roll?.q)) return false;
    if (this.vipAutoSell(p, item, 1, now, undefined, roll)) { this.dailyCount(p, "drop", 1, now, item); return true; }
    if (isGear(item) ? bagOf(p.items).length + 1 > this.bagMax(p) : matRoom(item, p.inv.get(item) ?? 0) < 1) return false;
    this.give(p, item, 1, roll);
    this.dailyCount(p, "drop", 1, now, item);   // เควสประจำวัน: เก็บของดรอป
    p.alInv = true;   // ส่ง inv ใน tick ถัดไป (ฆ่าทีเดียวได้หลายชิ้น = ส่งครั้งเดียว)
    this.send(p, { t: "gear_drop", item, ...(roll ? { q: roll.q } : {}) });   // client: "ได้รับ … x1" ในแชท (ใช้กับทุกชนิดของ)
    return true;
  }
  /** เควสเก็บของ (collect) ที่รับอยู่ยังขาดชิ้นนี้อีกกี่ชิ้น (เทียบของในกระเป๋า) */
  private collectNeed(p: Player, item: string): number {
    let need = 0;
    for (const id of Object.keys(p.quests.active)) { const q = QUESTS[id]; if (q?.type === "collect" && q.target === item) need = Math.max(need, q.count - (p.inv.get(item) ?? 0)); }
    return need;
  }
  /** แจ้งยอดขายอัตโนมัติที่รวมไว้ (ทุกรอบ 5 วิ) · log ตรวจสอบรวมต่อผู้เล่น 1 บรรทัดทุก VIP_AUTOSELL_LOG_MS (บอทออฟไลน์ = เขียนทันที) */
  private autoSellFlush(p: Player, tag?: string, now = Date.now()) {
    const b = p.asBatch; if (!b) return;
    p.asBatch = undefined;
    if (this.players.get(p.id) === p) this.send(p, { t: "notice", text: (tag ? `${tag} · ` : "") + autoSellText(b) });
    p.asLog = autoSellMerge(p.asLog, b);
    if (tag || now - p.asLog.since >= VIP_AUTOSELL_LOG_MS) this.autoSellLog(p, tag ?? "online", now);
  }
  /** เขียน log ตรวจสอบยอดขายอัตโนมัติที่สะสม (ช่วงเวลา · เบี้ยรวม · จำนวนต่อชนิด) แล้วล้าง */
  private autoSellLog(p: Player, tag: string, now = Date.now()) {
    const l = p.asLog; if (!l) return;
    p.asLog = undefined;
    console.info("[autosell]", p.userId.slice(0, 8), p.name, this.map.id, tag, "min", Math.round((now - l.since) / 60_000), "gain", l.gain, "money", p.money, [...l.items].map(([i, c]) => `${i}x${c}`).join(","));
  }

  /** หน้าต่างบอท: auto จะเก็บของชิ้นนี้ไหม (หมวด + รายการที่ไม่เก็บ) */
  private lootWanted(p: Player, item: string, q?: number): boolean {
    const dq = p.quests.dailies?.drop;   // ของที่เควสประจำวัน "เก็บของดรอป" ต้องการ (ยังไม่ครบ/ยังไม่รับ) บอทและสัตว์เลี้ยงต้องเก็บเสมอ แม้ผู้เล่นตั้งตัวกรองไม่เก็บหมวด/รายการนี้
    if (dq && dq.item === item && !dq.claimed && dq.got < dq.need && dq.day === dailyKey(Date.now())) return true;
    if (p.autoLootOff?.has(item)) return false;
    if (isTplus(item)) return true;   // T+ เก็บเสมอ (ไม่ผ่านตัวกรองขั้น/สี · เดิม _t<เลข> อ่านเป็นขั้น 1 = หลุดตัวกรอง บอทออฟไลน์ทิ้งของ)
    const def = ITEMS[item];
    const kind = !def ? "mat" : def.kind === "equip" ? "eq" : def.card ? "mat" : def.kind === "use" ? "use" : def.scroll ? "tal" : "mat";   // การ์ดมอนอยู่แท็บ "ใช้ได้" ในกระเป๋า แต่บอทยังนับเป็นวัตถุดิบเหมือนเดิม
    if (kind === "eq") {   // ระดับของอุปกรณ์: ขั้น (T ท้ายรหัส เช่น armor_t15 · ไม่มี T = ขั้น 1) และคุณภาพค่าสุ่มที่หล่น (ไม่รู้คุณภาพ = ไม่กรองด้วยคุณภาพ)
      const tier = Number(/_t(\d+)$/.exec(item)?.[1] ?? 1);
      if (tier < (p.autoMinTier ?? 0)) return false;
      if (q !== undefined) {   // ไม่มีค่าสุ่ม (ระบบเซ็ตปิด) = ไม่กรองด้วยคุณภาพ
        if (q < (p.autoMinQ ?? 0)) return false;
        if (p.autoQs && !p.autoQs.has(q)) return false;
      }
    }
    const ks = p.autoLootKinds;
    return !ks || ks.has(kind);
  }

  /** รัศมีวงบอทของผู้เล่น (ช่อง) */
  private autoR(p: Player): number { return p.autoRadius === 0 ? BOT_RADIUS_UNLIMITED : Math.max(BOT_RADIUS_MIN, Math.min(BOT_RADIUS_MAX, p.autoRadius ?? AUTO_RADIUS)); }
  /** จุดและรัศมีที่ auto ใช้หาเป้า: เปิด auto อยู่ = วงบอท (ศูนย์กลาง = ช่องที่กด AUTO · ระยะวงกลม) · ไม่งั้นรอบตัว */
  private autoArea(p: Player): { cx: number; cy: number; r: number } {
    const c = p.auto && p.autoCenter ? p.autoCenter : { x: p.x, y: p.y };
    return { cx: c.x, cy: c.y, r: this.autoR(p) };
  }

  /** ของของเราที่ใกล้ที่สุดในวงบอท (ที่ยังไม่เคยลองแล้วไปไม่ถึง) */
  private nearestLoot(p: Player, maxCheb = Infinity): string | null {
    const a = this.autoArea(p);
    let best: string | null = null;
    let bestD = Infinity;
    for (const g of this.ground.values()) {
      if (g.owner !== p.id || p.autoSkip.has(g.id)) continue;
      if (Math.hypot(g.x - a.cx, g.y - a.cy) > a.r) continue;
      if (p.auto && !this.lootWanted(p, g.item, g.q)) continue;
      if (this.gearBagFull(p, g.item, Date.now())) continue;   // กระเป๋าอุปกรณ์เต็ม: auto ไม่เดินไปเก็บอุปกรณ์ (ไม่วนเดินเก็บไม่ได้)
      const d = cheb(p.x, p.y, g.x, g.y);
      // ระยะเก็บระหว่างยังมีมอน: สายยิงไกลของตกไกลกว่า 3 ช่องเสมอ (ผู้เล่นแจ้ง 2026-10-22: ปืนตั้งเก็บของแล้วไม่เก็บ ของหายใน 20 วิ) → ไม่ต่ำกว่าระยะตีของอาชีพ +2 · ของใกล้หมดเวลา = ไปเก็บเลย
      const lim = maxCheb === Infinity ? Infinity : Math.max(maxCheb, basicAttackRange(p.cls) + 2);
      if (d > lim && !(g.at !== undefined && Date.now() - g.at > GROUND_ITEM_MS - LOOT_RUSH_MS)) continue;
      if (d < bestD) { bestD = d; best = g.id; }
    }
    return best;
  }

  /** มอนที่ใกล้ผู้เล่นที่สุด · auto = ในวงบอท (เฉพาะชนิดที่เลือกไว้ ถ้าเลือก) · ไม่ใช่ auto = รอบตัวในรัศมีเดิม (ใช้กับสกิลที่หาเป้าเอง) */
  private nearestMob(p: Player, auto = false): string | null {
    let best: string | null = null;
    let bestD = Infinity;
    if (auto) {
      const a = this.autoArea(p), only = !p.autoAtkAll && p.autoMobs && p.autoMobs.size ? p.autoMobs : null;
      for (const m of this.mobs.values()) {
        if (!m.alive || (only && !only.has(m.type)) || (this.gs && this.gsMobWhy(p, m))) continue;   // ศึก: ข้ามสิ่งก่อสร้างที่ยังตีไม่ได้/ทหารยามฝ่ายเดียวกัน
        if (Math.hypot(m.x - a.cx, m.y - a.cy) > a.r) continue;
        const d = cheb(p.x, p.y, m.x, m.y);
        if (d < bestD) { bestD = d; best = m.id; }
      }
      return best;
    }
    for (const m of this.mobs.values()) {
      if (!m.alive || (this.gs && this.gsMobWhy(p, m))) continue;
      const d = cheb(p.x, p.y, m.x, m.y);
      if (d <= AUTO_RADIUS && d < bestD) { bestD = d; best = m.id; }
    }
    return best;
  }

  // ---------- มอนสเตอร์ ----------

  // ---------- ดันเจี้ยนถ้ำกระจกมายา (shared/dungeon.ts · แบบเดียวกับหอคอย) ----------

  /** คำสั่งห้องดันเจี้ยน (สร้าง/เข้า): จำกัดอัตรา · ผลที่ล้มแจ้งเป็นข้อความ */
  private dgOp(p: Player, now: number, fn: (h: ReturnType<MapRoom["chatHub"]>) => Promise<{ ok: true; text?: string } | { ok: false; text: string }>, refresh = false) {
    if (now - (p.dgOpAt ?? 0) < 400) return;
    p.dgOpAt = now;
    void (async () => {
      try {
        const r = await fn(this.chatHub());
        if (!r.ok || r.text) this.send(p, { t: "notice", text: r.text! });
        if (refresh) { await this.dgRoomInfoSend(p); try { this.send(p, { t: "dg_rooms", rooms: await this.chatHub().dgRoomList(p.userId) }); } catch { /* ไม่มี ChatHub */ } }   // ผลทันที (ไม่ต้องรอรอบถาม 3 วิ)
      }
      catch { this.send(p, { t: "notice", text: "ทำรายการไม่ได้ ลองใหม่อีกครั้ง" }); }
    })();
  }
  /** สร้างห้อง / ขอเข้าห้อง / เริ่มดันเจี้ยน ได้เฉพาะในแมพล็อบบี้ดันเจี้ยน (ตรวจที่ server · ไม่เชื่อ client) */
  private dgLobbyOnly(p: Player, what: string): boolean {
    if (this.map.id === DG_LOBBY && !this.dungeon) return true;
    this.send(p, { t: "notice", text: `${what}ได้เฉพาะในล็อบบี้ดันเจี้ยน กด "เข้าดันเจี้ยน" เพื่อวาปไปก่อน` });
    return false;
  }
  /** แท็บสถิติ + สิทธิ์วันนี้: สถิติของเรา (quests.dgs) + อันดับรายสัปดาห์ของดัน dg (ChatHub) */
  private async dgStatsSend(p: Player, now: number, dg: string) {
    if (now - (p.dgStatAt ?? 0) < 400) return;
    p.dgStatAt = now;
    const key = DUNGEON_DEFS[dg] ? dg : "mirror";
    type RankBox = { list: { rank: number; name: string; tier: string; ms: number; cls: string[] }[]; me: { rank: number; name: string; tier: string; ms: number; cls: string[] } | null };
    let rank: RankBox | null = null, ranks: Record<string, RankBox> | null = null;   // ตารางอันดับทุกดัน (แพ็ก 03 rankingFix: เดิมกดดันที่ 3 ขึ้นไปแล้วค้าง/ว่าง)
    try { const all: Record<string, RankBox> = await this.chatHub().dgRankTopAll(p.userId, Object.keys(DUNGEON_DEFS)); ranks = all; rank = all[key] ?? null; } catch { /* ไม่มี ChatHub = ไม่มีอันดับ */ }
    this.send(p, { t: "dg_stats", left: dungeonRunsLeft(this.ensureDungeon(p, now), now), max: DUNGEON_DAILY_RUNS, level: p.level, rows: dgStatsSummary(p.quests.dgs).rows, rank: rank ? { dg: key, ...rank } : null,
      ...(ranks ? { ranks } : {}), ...(ANODAT_RUNS_LIMITED ? { adg: anodatRunsLeft(p.quests.adg, now), adgMax: ANODAT_DAILY_RUNS } : {}), rb: rebirthOf(p.quests) });
  }
  private async dgRoomsSend(p: Player, now: number) {
    if (now - (p.dgOpAt ?? 0) < 250) return;
    try { this.send(p, { t: "dg_rooms", rooms: await this.chatHub().dgRoomList(p.userId) }); } catch { /* ไม่มี ChatHub = ไม่ส่ง */ }
  }
  /** สถานะห้องที่เราอยู่ + เหตุผลที่แต่ละคนเข้าไม่ได้ (เลเวล/คนละแมพ/ออฟไลน์/สลบ) — client แสดงอย่างเดียว */
  private async dgRoomInfoSend(p: Player) {
    try {
      const info = await this.chatHub().dgRoomInfo(p.userId);
      const minLv = info.room?.min ?? DUNGEON_MIN_LEVEL, lead = info.members.find((m) => m.leader);
      const members = info.members.map((m) => {
        const live = [...this.players.values()].find((x) => x.userId === m.id);
        const note = !m.online ? "ออฟไลน์" : m.level < minLv ? `เลเวลไม่ถึง ${minLv}` : lead && m.map !== lead.map ? "อยู่คนละแมพ" : live?.dead ? "สลบอยู่" : null;
        return { id: m.id, name: m.name, cls: m.cls, level: m.level, leader: m.leader, ready: m.ready, note };
      });
      this.send(p, { t: "dg_room", room: info.room, leader: info.leader, members, reqs: info.reqs, myReq: info.myReq });
    } catch { /* ไม่มี ChatHub */ }
  }

  private ensureDungeon(p: Player, now: number) {
    const day = dungeonDay(now);
    const d = p.quests.dungeon;
    if (!d) p.quests.dungeon = { day, runs: 0, ep: DUNGEON_RESET_EPOCH };
    else if (d.day !== day || (d.ep ?? 0) !== DUNGEON_RESET_EPOCH) { d.day = day; d.runs = 0; d.ep = DUNGEON_RESET_EPOCH; }
    return p.quests.dungeon!;
  }
  // ---------- ดวล 1v1 จัดอันดับ (shared/duelRanked.ts · ChatHub server/src/chat/rdHub.ts · สนาม server/src/rdRoom.ts) ----------
  /** ผู้เล่นนี้เริ่มดวลได้ไหม (ห้องปกติ) · null = พร้อม */
  private rdWhy(p: Player): string | null {
    if (this.dungeon || this.tower || this.rk || this.gs) return "อยู่ในดันเจี้ยน/หอคอย/สนามดวล/สนามศึก";
    if (isWbMap(this.map.id)) return "อยู่ในลานบอสโลก";
    if (p.dead || p.warping || p.dgBusy) return "สลบอยู่/กำลังย้าย";
    if (this.rdPend.has(p.userId)) return "กำลังจะเข้าสนามดวล";
    if ((p.pkAt ?? -Infinity) + PK_WARP_LOCK_MS > Date.now()) return "กำลังต่อสู้กับผู้เล่น";   // หนี PK ด้วยการดวลไม่ได้ (เหมือนวาป)
    if (p.shopBusy || p.enhBusy || p.reviveBusy || this.forgeBusy.has(p.userId)) return "กำลังทำรายการอื่นอยู่";
    return null;
  }
  /** RPC จาก ChatHub: ผู้เล่นพร้อมดวลไหม */
  async rdCheck(userId: string): Promise<string | null> {
    const q = [...this.players.values()].find((x) => x.userId === userId);
    return q ? this.rdWhy(q) : "ไม่อยู่ในแมพ";
  }
  /** RPC จาก ChatHub: จับคู่แล้ว → จำจุดเดิม → หน้า VS → วาปเข้าสนามดวลตอน m.vsAt */
  async rdPull(userId: string, m: RdMatch, side: "red" | "blue"): Promise<boolean> {
    const q = [...this.players.values()].find((x) => x.userId === userId);
    if (!q || this.rdWhy(q)) return false;
    const now = Date.now();
    q.quests.rdBack = { map: this.map.id, x: q.x, y: q.y, ch: this.channel };
    q.saved = null;
    if (q.target) { q.target = null; q.skill = null; this.send(q, { t: "target", id: null }); }
    if (q.auto) { q.auto = false; this.send(q, { t: "auto", on: false }); }
    if (q.path.length) this.setPath(q, [], now);
    this.send(q, { t: "rd_vs", m, side, now });
    this.rdPend.set(userId, setTimeout(() => {
      this.rdPend.delete(userId);
      const r = [...this.players.values()].find((x) => x.userId === userId);
      if (r && !r.warping && !r.dead) void this.warp(r, m.map, side);   // สลบระหว่างหน้า VS = ไม่เข้าสนาม
    }, Math.max(0, m.vsAt - now)));
    return true;
  }
  /** RPC จาก ChatHub: อีกฝ่ายดึงไม่สำเร็จ → ยกเลิกการวาป */
  async rdAbort(userId: string): Promise<void> {
    const t = this.rdPend.get(userId);
    if (t) { clearTimeout(t); this.rdPend.delete(userId); }
    const q = [...this.players.values()].find((x) => x.userId === userId);
    if (q) { delete q.quests.rdBack; q.saved = null; this.send(q, { t: "rd_abort" }); }
  }
  /** ตัวต่อของสนามดวล (ห้องดวลเท่านั้น) */
  private rdHost() {
    const fighter = (uid: string): (Player & RdFighter) | undefined => [...this.players.values()].find((x) => x.userId === uid);
    return {
      now: () => Date.now(),
      fighter,
      send: (f: RdFighter, m: ServerMsg) => { const p = fighter(f.userId); if (p) this.send(p, m); },
      roundReset: (f: RdFighter, side: "red" | "blue") => {   // ต้นยก: ฟื้น · เลือด/SP เต็ม · ล้างบัฟ/ดีบัฟ · เก็บผี · หยุดเป้า · กลับจุดเกิดฝั่งตัวเอง
        const p = fighter(f.userId); if (!p) return;
        const now = Date.now();
        p.dead = false; p.deadAt = undefined; p.pkDied = false; p.pkShieldUntil = 0; p.graceUntil = 0;   // ไม่ล้างนับตาย PK (ดวลไม่ใช่ทางล้างตัวนับของช่อง PK)
        if (STATUS_EFFECTS_ENABLED) this.clearFx(p);
        this.unsummonAll(p.id, now);
        p.path = []; p.dash = null; p.dashEndAt = 0; p.chaseKey = null; p.pickup = null; p.talk = null;
        if (p.target) { p.target = null; p.skill = null; this.send(p, { t: "target", id: null }); }
        const at = this.map.entryCell(side);
        p.x = at.x; p.y = at.y;
        p.hp = p.maxHp; p.sp = p.maxSp;
        this.broadcast({ t: "respawn", id: p.id, x: p.x, y: p.y });
        this.send(p, { t: "stats", self: this.stats(p) });
      },
      result: async (winner: string | null, score: string, reason: string, stats: Record<string, { dmg: number; crits: number; pots: number }>) => {
        const rk = this.rk!;
        console.info("[rd] จบแมตช์", rk.m.inst, rk.m.map, rk.m.ranked ? "ranked" : "friendly", score, reason, winner ? winner.slice(0, 8) : "draw");
        try { return await this.chatHub().rdResult(rk.m.inst, winner, score, reason, stats); } catch (e) { console.error("[rd] บันทึกผลไม่สำเร็จ", String(e)); return null; }
      },
      cancel: () => { try { void this.chatHub().rdCancel(this.rk!.m.inst).catch(() => {}); } catch { /* ไม่ตอบ */ } },
      sendBack: (f: RdFighter) => {   // จบแมตช์: กลับจุดเดิมก่อนเข้าดวล (ไม่มี/แมพหาย = เมืองหลัก)
        const p = fighter(f.userId); if (!p || p.warping) return;
        if (p.dead) { p.dead = false; p.hp = p.maxHp; }
        const b = p.quests.rdBack, ok = !!b && !!MAPS[b.map] && !isDuelMap(b.map) && !isDungeonMap(b.map) && b.map !== TOWER_ID;
        delete p.quests.rdBack; p.saved = null;
        p.pkAt = undefined; p.pkHitBy = undefined;   // ตีกันในสนามดวลไม่นับเป็นติดต่อสู้ PK (ไม่ล็อกวาป/ดวลอีกครั้งได้ทันที)
        if (ok) void this.warp(p, b!.map, null, { pos: { x: b!.x, y: b!.y }, ...(b!.ch ? { ch: b!.ch } : {}) });
        else void this.warp(p, DEATH_TOWN_MAP, null);
      },
    };
  }
  // ---------- ศึกชิงเมือง (shared/guildSiege.ts · ChatHub ตัวกลาง · สนาม server/src/gsRoom.ts) ----------
  private gsHub(): GsHubApi { return this.chatHub() as unknown as GsHubApi; }
  /** ผู้เล่นนี้ถูกดึงเข้าสนามศึกได้ไหม (ห้องปกติ) · null = พร้อม */
  private gsWhy(p: Player): string | null {
    if (this.gs) return "อยู่ในสนามศึกแล้ว";
    if (this.dungeon || this.tower || this.rk) return "อยู่ในดันเจี้ยน/หอคอย/สนามดวล";
    if (this.rdPend.has(p.userId)) return "กำลังจะเข้าสนามดวล";
    if (p.dead || p.warping || p.dgBusy) return "สลบอยู่/กำลังย้าย";
    if ((p.pkAt ?? -Infinity) + PK_WARP_LOCK_MS > Date.now()) return "กำลังต่อสู้กับผู้เล่น";   // ติดต่อสู้ PK (เหมือนดวล)
    if (p.shopBusy || p.enhBusy || p.reviveBusy || this.forgeBusy.has(p.userId)) return "กำลังทำรายการอื่นอยู่";
    return null;
  }
  /** RPC จาก ChatHub: ผู้เล่นพร้อมเข้าสนามศึกไหม (null = พร้อม) */
  async gsCheck(userId: string): Promise<string | null> {
    const q = [...this.players.values()].find((x) => x.userId === userId);
    return q ? this.gsWhy(q) : "ไม่อยู่ในแมพ";
  }
  /** RPC จาก ChatHub: จำจุดเดิม (quests.gsBack) แล้ววาปเข้าค่ายฝ่ายตัวเองใน guildwar-1 (Worker ส่งต่อห้องตาม ChatHub.gsOf) */
  async gsPull(userId: string, pass: GsPass): Promise<boolean> {
    const q = [...this.players.values()].find((x) => x.userId === userId);
    if (!q || this.gsWhy(q) || !pass || typeof pass.inst !== "string") return false;
    const now = Date.now();
    q.quests.gsBack = { map: this.map.id, x: q.x, y: q.y, ch: this.channel };
    q.saved = null;
    if (q.target) { q.target = null; q.skill = null; this.send(q, { t: "target", id: null }); }
    if (q.auto) { q.auto = false; this.send(q, { t: "auto", on: false }); }
    if (q.path.length) this.setPath(q, [], now);
    this.warp(q, GS_MAP, pass.side === "blue" ? "blue" : "red").catch((e) => console.error("[gs] วาปเข้าสนามไม่สำเร็จ", String(e)));
    return true;
  }
  /** RPC จาก ChatHub: สิทธิ์/บัฟศึกเปลี่ยน (จบศึก/ซื้อฉายา/สาส์นอวยพร) → ดึงใหม่ */
  async gsRefresh(userId: string): Promise<void> {
    const q = [...this.players.values()].find((x) => x.userId === userId);
    if (q) await this.gsPerksRefresh(q);
  }
  /** สิทธิ์/บัฟศึกจาก ChatHub → ค่าพลัง (ATK/MATK) + ฉายา + ป้ายโบนัส · ChatHub ไม่ตอบ = คงค่าเดิม */
  private async gsPerksRefresh(p: Player): Promise<void> {
    let r: GsPerks | null = null;
    try { r = await this.gsHub().gsPerks(p.userId); } catch { return; }
    if (this.players.get(p.id) !== p || !r || typeof r !== "object") return;
    const v: GsPerks = { owner: !!r.owner, lord: !!r.lord, conqueror: !!r.conqueror, kunsuek: !!r.kunsuek, blessUntil: Number(r.blessUntil) || 0 };
    const old = p.gsPerks ?? GS_NO_PERKS;
    p.gsPerks = v;
    if (old.owner !== v.owner || old.kunsuek !== v.kunsuek) { this.recalc(p); this.send(p, { t: "stats", self: this.stats(p) }); }
    this.achs.gsTitles(p, v);
    this.perksSync(p);
  }
  /** ตัวปรับค่าพลังจากศึก: กิลด์เจ้าเมือง ATK/MATK +3% · ฉายาขุนศึก +1% */
  private gsPerkMods(p: Player): StatMods | null {
    const g = p.gsPerks; if (!g) return null;
    const atk = (g.owner ? GS_OWNER_BUFF.atkPct : 0) + (g.kunsuek ? GS_KUNSUEK_BUFF.atkPct : 0), matk = (g.owner ? GS_OWNER_BUFF.matkPct : 0) + (g.kunsuek ? GS_KUNSUEK_BUFF.matkPct : 0);
    return atk || matk ? { atkPct: atk, matkPct: matk } : null;
  }
  /** EXP % จากศึก: กิลด์เจ้าเมือง +10% · สาส์นอวยพรกิลด์ +20% (ถึง blessUntil) */
  private gsExpPct(p: Player, now: number): number {
    const g = p.gsPerks; if (!g) return 0;
    return (g.owner ? GS_OWNER_BUFF.expPct : 0) + (g.blessUntil > now ? GS_BLESS.expPct : 0);
  }
  /** ป้ายโบนัสต่อเนื่องของศึก (แสดงผลในรายการ perks) */
  private gsPerkList(p: Player): PerkWire[] {
    const g = p.gsPerks, out: PerkWire[] = [];
    if (!g) return out;
    if (g.owner) out.push({ k: "guild", nm: "กิลด์เจ้าเมือง (ศึกชิงเมือง)", exp: GS_OWNER_BUFF.expPct, atkm: GS_OWNER_BUFF.atkPct });
    if (g.kunsuek) out.push({ k: "guild", nm: "ฉายาขุนศึก", atkm: GS_KUNSUEK_BUFF.atkPct });
    if (g.blessUntil > Date.now()) out.push({ k: "guild", nm: "สาส์นอวยพรกิลด์", exp: GS_BLESS.expPct });
    return out;
  }
  /** ภาษีเมือง: ใช้เบี้ยซื้อร้าน NPC ในเมืองหลัก → แจ้ง ChatHub (2% เข้าคลังกิลด์เจ้าเมือง · ไม่รอผล) */
  private gsTax(p: Player, spent: number) {
    if (!(spent > 0) || this.map.id !== GS_TAX_MAP || this.gs) return;
    try { void this.gsHub().gsTax(p.userId, spent).catch(() => {}); } catch { /* ไม่มี ChatHub */ }
  }
  /** แมพของห้องศึก: ใช้ข้อมูลแมพเดิม (prototype) แต่ช่องใน gsBlock เดินไม่ได้ (ประตูที่ยังไม่พัง/ศิลาเมือง) · ไม่แตะแมพที่ห้องอื่นใช้ร่วม */
  private gsMapOf(base: GameMap): GameMap {
    const m = Object.create(base) as GameMap, blk = this.gsBlock, W = base.W;
    m.isWalkable = function (this: GameMap, x: number, y: number): boolean { return base.isWalkable.call(this, x, y) && !blk.has(y * W + x); };
    return m;
  }
  /** ช่องที่วางมอนสิ่งก่อสร้าง: เดินได้ ใกล้จุดยึดที่สุด ฝั่งซ้ายของช่องที่ปิด (ฝั่งฝ่ายบุก) ให้ตีระยะประชิดถึง */
  private gsStructCell(cells: readonly (readonly number[])[], ax: number, ay: number): Cell {
    const minX = Math.min(...cells.map((c) => c[0])), cx = Math.floor(ax / TILE), cy = Math.floor(ay / TILE);
    let best: Cell | null = null, bd = Infinity;
    for (let y = cy - 8; y <= cy + 8; y++) for (let x = minX - 8; x < minX; x++) {
      if (!this.map.isWalkable(x, y)) continue;
      const d = (x - cx) ** 2 + (y - cy) ** 2;
      if (d < bd) { bd = d; best = { x, y }; }
    }
    return best ?? { x: Math.max(0, minX - 1), y: cy };
  }
  /** สร้างห้องศึก: ปิดช่องประตู/ศิลา · วางสิ่งก่อสร้าง 3 ชิ้น · ทหารยาม (ถ้าฝ่ายป้องกันเป็น NPC) */
  private gsSetup(now: number) {
    const W = this.map.W;
    for (const c of [...GS_OBJ.gates.outer.cells, ...GS_OBJ.gates.inner.cells, ...GS_OBJ.stone.cells]) this.gsBlock.add(c[1] * W + c[0]);
    const put = (k: GsStructKey, type: string, c: Cell) => {
      const def = MOBS[type]; if (!def) return;
      this.mobs.set(GS_STRUCT_ID[k], { id: GS_STRUCT_ID[k], kind: "mob", type, name: def.name, x: c.x, y: c.y, hp: def.maxHp, maxHp: def.maxHp, moveMs: def.moveMs, path: [], nextStepAt: 0,
        alive: true, respawnAt: Infinity, nextWanderAt: Infinity, aggro: null, aggroFrom: null, nextAttackAt: Infinity, chaseKey: null, elem: newElemState(), auraRefreshed: new Set() });
    };
    put("outer", "gs_gate_outer", this.gsStructCell(GS_OBJ.gates.outer.cells, GS_OBJ.gates.outer.x, GS_OBJ.gates.outer.y));
    put("inner", "gs_gate_inner", this.gsStructCell(GS_OBJ.gates.inner.cells, GS_OBJ.gates.inner.x, GS_OBJ.gates.inner.y));
    put("stone", "gs_stone", this.gsStructCell(GS_OBJ.stone.cells, GS_OBJ.stone.x, GS_OBJ.stone.y));
    if (!this.gs?.pass.guards) return;
    // ทหารยาม: ลานระหว่างประตูในกับศิลาเมือง
    const x0 = Math.max(...GS_OBJ.gates.inner.cells.map((c) => c[0])) + 1, x1 = Math.min(...GS_OBJ.stone.cells.map((c) => c[0])) - 1, cy = Math.floor(GS_OBJ.stone.y / TILE);
    for (let i = 0; i < GS_GUARD.count; i++) {
      let c: Cell | null = null;
      for (let t = 0; t < 200 && !c; t++) { const x = x0 + Math.floor(Math.random() * Math.max(1, x1 - x0 + 1)), y = cy - 6 + Math.floor(Math.random() * 13); if (this.map.isWalkable(x, y)) c = { x, y }; }
      this.gsSpawnGuard(c ?? this.map.entryCell("blue"), now);
    }
  }
  private gsSpawnGuard(c: Cell, now: number) {
    const def = MOBS[GS_GUARD.mob]; if (!def) return;
    const id = "gsg" + ++this.gsGuardSeq;
    const m: Mob = { id, kind: "mob", type: GS_GUARD.mob, name: def.name, x: c.x, y: c.y, hp: def.maxHp, maxHp: def.maxHp, moveMs: def.moveMs, path: [], nextStepAt: 0,
      alive: true, respawnAt: Infinity, nextWanderAt: now + 2000, aggro: null, aggroFrom: null, nextAttackAt: 0, chaseKey: null, elem: newElemState(), auraRefreshed: new Set() };
    this.mobs.set(id, m);
    this.broadcast({ t: "spawn", e: this.view(m) });
  }
  /** ตีมอนในห้องศึกได้ไหม (null = ได้) · สิ่งก่อสร้าง: ฝ่ายบุก + ปลดล็อกแล้ว · ทหารยาม: ฝ่ายบุกเท่านั้น · ช่วงต่อสู้เท่านั้น */
  private gsMobWhy(p: Player, m: Mob): string | null {
    const gs = this.gs, d = MOBS[m.type];
    if (!gs || !d) return null;
    if (d.structure) {
      if (gs.canHitStruct(p.userId, d.structure)) return null;
      if (!gs.fighting) return "รอเริ่มศึก";
      if (gs.sideOf(p.userId) !== "red") return "ฝ่ายป้องกันตีสิ่งก่อสร้างไม่ได้";
      return d.structure === "inner" ? "ต้องพังประตูชั้นนอกก่อน" : d.structure === "stone" ? "ต้องพังประตูชั้นในก่อน" : "ตีไม่ได้แล้ว";
    }
    if (m.type === GS_GUARD.mob) return !gs.fighting ? "รอเริ่มศึก" : gs.sideOf(p.userId) !== "red" ? "ทหารยามเป็นฝ่ายเดียวกัน" : null;
    return null;
  }
  /** ดาเมจใส่สิ่งก่อสร้าง: raw (สูตรปกติใส่เป้า DEF 0) → GsRoom (บีบ gsStructDmg + GsSim) · เลือดมอน = เลือดใน GsSim · ส่ง hit (quiet = ผู้เรียกส่ง skill_hit เอง) */
  private gsStructHit(p: Player, m: Mob, raw: number, skill: boolean, crit: boolean, miss: boolean, src: string | null, quiet = false, dot = false): number {
    const k = MOBS[m.type]?.structure, gs = this.gs;
    if (!k || !gs) return 0;
    const dealt = raw > 0 ? gs.hitStruct(p.userId, k, raw, skill) : 0;
    gs.active(p.userId);
    m.hp = gs.structHp(k);
    if (!quiet) this.broadcast({ t: "hit", src: src ?? p.id, dst: m.id, dmg: dealt, crit: crit && dealt > 0, hp: m.hp, miss: miss || dealt <= 0, ...(this.planHitCtx ? { skill: true as const } : {}), ...(dot ? { tick: true as const } : {}) });
    return dealt;
  }
  /** ทหารยามล้ม: นับฆ่าให้ฝ่ายบุก · หายไป (ไม่มี EXP/ของ) · เกิดใหม่ที่ค่ายฝ่ายป้องกันตามเวลาเกิดฝ่ายป้องกัน */
  private gsGuardDown(m: Mob, killerUid: string | null, killerName: string, now: number) {
    const gs = this.gs; if (!gs || !this.mobs.has(m.id)) return;
    gs.kill(killerUid, "red", null, "blue", killerName, MOBS[m.type]?.name ?? "ทหารยาม");
    this.minionDie(m);
    if (gs.busy && gs.ph !== "done") this.gsGuardQ.push(now + gs.guardRespawnMs());
  }
  /** ผู้เล่นล้มในห้องศึก: รายงาน/นับ แล้วเริ่มนับเวลาเกิด (gs_dead) */
  private gsDied(p: Player, gk: { uid: string | null; side: GsSide | null; name: string } | null, now: number) {
    const gs = this.gs, side = gs?.sideOf(p.userId);
    if (!gs || !side) return;
    p.deadAt = now;
    gs.kill(gk?.uid ?? null, gk?.side ?? null, p.userId, side, gk?.name ?? MOBS[GS_GUARD.mob]?.name ?? "ทหารยาม", p.name);
    if (!gs.died(p.userId)) this.gsRespawn(p.userId, "camp");   // นอกช่วงต่อสู้ (จบแล้ว): ไม่นับตาย ฟื้นที่ค่ายทันที
  }
  /** เกิดใหม่ในศึก: ค่ายฝ่ายตัวเอง / ป้อมที่ยึดไว้ · เลือด/SP เต็ม · เกราะสั้น ๆ (เหมือนเกิดใหม่ช่อง PK) */
  private gsRespawn(uid: string, at: GsSpawnAt) {
    const p = [...this.players.values()].find((x) => x.userId === uid), side = this.gs?.sideOf(uid);
    if (!p || !side || !p.dead) return;
    const now = Date.now(), c = this.map.entryCell(at === "camp" ? side : at === "top" ? "fort_top" : "fort_bottom");
    p.dead = false; p.deadAt = undefined; p.pkDied = false;
    p.path = []; p.dash = null; p.dashEndAt = 0; p.chaseKey = null;
    p.x = c.x; p.y = c.y; p.hp = p.maxHp; p.sp = p.maxSp;
    p.pkShieldUntil = now + PK_REVIVE_SHIELD_MS; p.graceUntil = now + PK_REVIVE_SHIELD_MS;
    this.broadcast({ t: "respawn", id: p.id, x: p.x, y: p.y });
    this.send(p, { t: "stats", self: this.stats(p) });
  }
  /** ปืนใหญ่ป้อมยิงโดน: 5% เลือดสูงสุดของเป้า (ดาเมจจริง · ฆ่าได้ · ไม่มีคนได้เครดิตฆ่า นับให้ฝ่ายเจ้าของป้อม) */
  private gsCannonHit(c: { id: string; fort: GsFortKey; side: GsSide }, now: number) {
    if (!this.gs?.fighting) return;
    const src = `gs_cannon_${c.fort}`, q = this.players.get(c.id);
    if (q) {
      if (q.dead || now < (q.pkShieldUntil ?? 0)) return;
      const d = Math.max(1, Math.round((q.maxHp * GS_FORT.cannonPct) / 100));
      q.hp = Math.max(0, q.hp - d); q.hurtAt = now;
      this.broadcast({ t: "hit", src, dst: q.id, dmg: d, crit: false, hp: q.hp, miss: false });
      if (q.hp > 0) { this.send(q, { t: "stats", self: this.stats(q) }); return; }
      this.gsKiller = { uid: null, side: c.side, name: "ปืนใหญ่ป้อม" };
      this.knockOut(q, "ปืนใหญ่ป้อมโจมตี", now);
      return;
    }
    const m = this.mobs.get(c.id);
    if (!m || !m.alive || m.type !== GS_GUARD.mob) return;
    const d = Math.max(1, Math.round((m.maxHp * GS_FORT.cannonPct) / 100));
    m.hp = Math.max(0, m.hp - d);
    this.broadcast({ t: "hit", src, dst: m.id, dmg: d, crit: false, hp: m.hp, miss: false });
    if (m.hp === 0) this.gsGuardDown(m, null, "ปืนใหญ่ป้อม", now);
  }
  /** ทุก tick ของห้องศึก: แมตช์ · ปืนใหญ่ · เอาสิ่งก่อสร้างที่พังออก (เปิดช่องประตู) · เลือดสิ่งก่อสร้างตาม GsSim · ทหารยามเกิดใหม่ */
  private gsTick(now: number) {
    const gs = this.gs!;
    gs.tick();
    if (!gs.fighting) for (const m of this.mobs.values()) if (m.aggro && m.type === GS_GUARD.mob) this.dropAggro(m, now);   // จบศึก: ทหารยามเลิกไล่ทุกตัว
    for (const [uid, at] of this.gsBounce) if (now >= at) { this.gsBounce.delete(uid); const q = [...this.players.values()].find((x) => x.userId === uid); if (q) this.gsSendBack(q); }   // ตัวสำรองไม่มีช่อง/ตัวจริงที่ถูกแทน: ส่งกลับ
    if (this.gsCannonQ.length) { const due = this.gsCannonQ.filter((c) => now >= c.at); this.gsCannonQ = this.gsCannonQ.filter((c) => now < c.at); for (const c of due) this.gsCannonHit(c, now); }
    for (const k of this.gsDown.splice(0)) {
      const m = this.mobs.get(GS_STRUCT_ID[k]);
      if (m) {
        m.hp = 0; m.alive = false; this.mobs.delete(m.id);
        for (const p of this.players.values()) if (p.target === m.id) { p.target = null; p.skill = null; this.send(p, { t: "target", id: null }); }
        this.broadcast({ t: "die", id: m.id });
      }
      if (k !== "stone") for (const c of GS_OBJ.gates[k].cells) this.gsBlock.delete(c[1] * this.map.W + c[0]);   // ประตูพัง = เดินผ่านได้ (ศิลาเมืองยังขวาง)
    }
    if (now - this.gsHpAt >= 500) {   // ซ่อมประตู/ดาเมจจากทางอื่น (ระเบิด/ไหม้ ฯลฯ ที่ไม่ผ่านตัวบีบ) = กลับเป็นเลือดใน GsSim
      this.gsHpAt = now;
      for (const k of ["outer", "inner", "stone"] as const) { const m = this.mobs.get(GS_STRUCT_ID[k]); if (!m) continue; const hp = gs.structHp(k); if (hp !== m.hp) { m.hp = hp; this.broadcast({ t: "mob_hp", id: m.id, hp }); } }
    }
    if (this.gsGuardQ.length && gs.fighting) {
      const due = this.gsGuardQ.filter((t) => now >= t).length;
      this.gsGuardQ = this.gsGuardQ.filter((t) => now < t);
      for (let i = 0; i < due; i++) { const b = this.map.entryCell("blue"), c = nearestWalkable(this.map, b.x + Math.floor(Math.random() * 5) - 2, b.y + Math.floor(Math.random() * 5) - 2, 3) ?? b; this.gsSpawnGuard(c, now); }
    }
    if (!gs.busy && this.players.size === 0) this.stopLoop();
  }
  /** ส่งกลับจุดเดิมก่อนเข้าศึก (จบแมตช์/ไม่มีช่อง) · ไม่มี/แมพหาย = เมืองหลัก */
  private gsSendBack(p: Player) {
    if (p.warping) return;
    if (p.dead) { p.dead = false; p.hp = p.maxHp; }
    const b = p.quests.gsBack, ok = !!b && !!MAPS[b.map] && !isGsMap(b.map) && !isDuelMap(b.map) && !isDungeonMap(b.map) && b.map !== TOWER_ID;
    delete p.quests.gsBack; p.saved = null;
    p.pkAt = undefined; p.pkHitBy = undefined;   // ตีกันในสนามศึกไม่นับเป็นติดต่อสู้ PK (วาปได้ทันที)
    const fail = (e: unknown) => console.error("[gs] ส่งกลับไม่สำเร็จ", String(e));
    if (ok) this.warp(p, b!.map, null, { pos: { x: b!.x, y: b!.y }, ...(b!.ch ? { ch: b!.ch } : {}) }).catch(fail);
    else this.warp(p, DEATH_TOWN_MAP, null).catch(fail);
  }
  /** ตัวต่อของสนามศึก (ห้องศึกเท่านั้น) */
  private gsHost(): GsHost {
    const find = (uid: string): Player | undefined => [...this.players.values()].find((x) => x.userId === uid);
    return {
      now: () => Date.now(),
      here: (uid) => !!find(uid),
      units: () => {
        const out: GsUnit[] = [];
        for (const p of this.players.values()) { const side = this.gs?.sideOf(p.userId); if (side && !p.warping) out.push({ id: p.id, uid: p.userId, side, x: p.x, y: p.y, dead: p.dead }); }
        for (const m of this.mobs.values()) if (m.alive && m.type === GS_GUARD.mob) out.push({ id: m.id, side: "blue", x: m.x, y: m.y, dead: false });
        return out;
      },
      send: (uid, m) => { const p = find(uid); if (p) this.send(p, m); },
      broadcast: (m) => this.broadcast(m),
      result: async (r) => {
        console.info("[gs] จบแมตช์", r.inst, r.mode, r.winner, r.reason, "คน", r.stats.length);
        try { return await this.gsHub().gsResult(r); } catch (e) { console.error("[gs] บันทึกผลไม่สำเร็จ", String(e)); throw e; }   // ติดต่อไม่ได้ = throw (ห้องลองใหม่) · null = ChatHub ไม่รู้จักแมตช์
      },
      sendBack: (uid) => { const p = find(uid); if (p) this.gsSendBack(p); },
      alive: (present, info) => { try { void this.gsHub().gsAlive(this.gs?.inst ?? "", present, info).catch(() => {}); } catch { /* ไม่มี ChatHub */ } },
      respawn: (uid, at) => this.gsRespawn(uid, at),
      cannon: (id, fort, side) => { this.gsCannonQ.push({ at: Date.now() + 250, id, fort, side }); },   // ดาเมจลงตอนเฟรม 3 ของ cannon_blast
      onEvent: (ev) => { if (ev.k === "gate_down") this.gsDown.push(ev.g); else if (ev.k === "stone_down") this.gsDown.push("stone"); },
    };
  }
  private dungeonWhy(p: Player, now: number, minLevel = DUNGEON_MIN_LEVEL, dg = ""): string | null {
    if (this.rk) return "อยู่ในสนามดวล";
    if (this.gs) return "อยู่ในสนามศึก";
    if (this.rdPend.has(p.userId)) return "กำลังจะเข้าสนามดวล";
    if (this.dungeon) return "อยู่ในดันเจี้ยนแล้ว";
    if (this.tower) return "อยู่ในหอคอย";
    if (p.level < minLevel) return `เลเวลไม่ถึง ${minLevel}`;
    if (dg === "anodat") { const w = anodatWhy(rebirthOf(p.quests), p.quests.adg, now); if (w) return w; }   // สระอโนดาต: จุติ 1 + วันละ 3 รอบ (shared/anodat.ts)
    if (p.dead || p.warping || p.dgBusy) return "สลบอยู่/กำลังย้าย";
    if (dungeonRunsLeft(this.ensureDungeon(p, now), now) <= 0) return "สิทธิ์วันนี้หมดแล้ว";
    return null;
  }

  /** กด "เข้าดันเจี้ยน": หัวหน้าปาร์ตี้เท่านั้น (solo = คนเดียว) · ทุกคนต้องผ่านเกณฑ์และอยู่แมพเดียวกัน · ผ่านแล้วหักรอบทุกคนแล้ววาปเข้าห้องใหม่ */
  /** RPC จากห้องของหัวหน้าปาร์ตี้ (คนละแมพ/ช่อง): ผู้เล่นคนนี้เข้าดันเจี้ยนได้ไหม · null = ได้ ไม่ได้ = เหตุผล */
  async dungeonCheck(userId: string, minLevel = DUNGEON_MIN_LEVEL, dg = ""): Promise<string | null> {
    const q = [...this.players.values()].find((x) => x.userId === userId);
    if (!q) return "ไม่อยู่ในแมพ";
    return this.dungeonWhy(q, Date.now(), minLevel, dg);
  }
  /** RPC จากห้องของหัวหน้าปาร์ตี้ (หลังเปิดห้องดันเจี้ยนแล้ว): ย้ายผู้เล่นคนนี้เข้าดันเจี้ยน (ตรวจซ้ำอีกรอบ) */
  async dungeonPull(userId: string, dg = "mirror", tierKey = ""): Promise<boolean> {
    const q = [...this.players.values()].find((x) => x.userId === userId);
    if (!q) return false;
    const now = Date.now(), def = DUNGEON_DEFS[dg] ?? DUNGEON_DEFS.mirror, tier = dungeonTier(def, tierKey);
    if (this.dungeonWhy(q, now, tier.minLevel, def.key)) return false;
    const d = this.ensureDungeon(q, now);
    this.send(q, { t: "notice", text: DUNGEON_RUNS_LIMITED ? `หัวหน้าปาร์ตี้พาเข้า${def.name} · รอบที่เหลือวันนี้ ${dungeonRunsLeft(d, now)}/${DUNGEON_DAILY_RUNS} (นับรอบเมื่อเคลียร์บอสได้เท่านั้น)` : `หัวหน้าปาร์ตี้พาเข้า${def.name}` });
    void this.warp(q, def.mapId, null);
    return true;
  }

  private async dungeonEnter(p: Player, now: number, solo = false, dg: unknown = "mirror", tierKey: unknown = "") {
    const def = DUNGEON_DEFS[typeof dg === "string" ? dg : ""] ?? DUNGEON_DEFS.mirror, tier = dungeonTier(def, tierKey);   // ดันเจี้ยน/ระดับที่ขอ (ไม่รู้จัก = ถ้ำกระจกมายา / ระดับแรกที่เปิด)
    const say = (q: Player, text: string) => this.send(q, { t: "notice", text });
    if (this.dungeon) { say(p, "อยู่ในดันเจี้ยนแล้ว"); return; }
    if (p.dgBusy) return;
    let lobby: Awaited<ReturnType<ReturnType<MapRoom["chatHub"]>["towerLobby"]>> | null = null;
    try { lobby = await this.chatHub().towerLobby(p.userId); } catch { say(p, "เปิดดันเจี้ยนไม่ได้ ลองใหม่อีกครั้ง"); return; }
    const ids = solo ? [p.userId] : lobby.members.map((m) => m.userId);
    if (!solo && ids.length > 1 && lobby.leader !== p.userId) { say(p, "เฉพาะหัวหน้าปาร์ตี้ที่กดเข้าดันเจี้ยนได้"); return; }
    if (p.dgBusy) return;
    const group: Player[] = [], remote: { userId: string; room: string }[] = [], blocked: string[] = [];
    for (const u of ids) {
      const q = [...this.players.values()].find((x) => x.userId === u);
      const mem = lobby.members.find((m) => m.userId === u);
      const name = mem?.name ?? "?";
      if (!q) {   // อยู่ห้อง/แมพอื่น: ถามห้องนั้นตรง ๆ (ไม่ต้องอยู่แมพเดียวกัน · ไม่แตะฐานข้อมูล)
        if (!mem?.online || !mem.room) { blocked.push(`${name} (ออฟไลน์)`); continue; }
        let rwhy: string | null;
        try { rwhy = await this.env.MAP_ROOM.get(this.env.MAP_ROOM.idFromName(mem.room)).dungeonCheck(u, tier.minLevel, def.key); } catch { rwhy = "ติดต่อไม่ได้"; }
        if (rwhy) blocked.push(`${name} (${rwhy})`); else remote.push({ userId: u, room: mem.room });
        continue;
      }
      const why = this.dungeonWhy(q, now, tier.minLevel, def.key);
      if (why) blocked.push(`${q.name} (${why})`); else group.push(q);
    }
    if (blocked.length) { say(p, `เข้าไม่ได้: ${blocked.join(", ")}`); return; }
    for (const q of group) q.dgBusy = true;
    try {
      const res = await this.chatHub().dungeonOpen(p.userId, [...group.map((q) => q.userId), ...remote.map((r) => r.userId)], solo, def.key, tier.key);
      if (!res.ok) { say(p, res.text); return; }
      for (const q of group) {
        if (!this.players.has(q.id) || q.dead) continue;   // ระหว่างรอ ChatHub: ออก/ตายไปแล้ว = ไม่หักรอบ
        const d = this.ensureDungeon(q, now);
        if (def.key === "anodat" && !ANODAT_RUNS_LIMITED) say(q, `เข้า${def.name} (${tier.label}) · ไม่จำกัดรอบ (ตายในดันฟื้นไม่ได้)`); else
        if (def.key === "anodat") say(q, `เข้า${def.name} (${tier.label}) · รอบที่เหลือวันนี้ ${anodatRunsLeft(q.quests.adg, now)}/${ANODAT_DAILY_RUNS} (นับเมื่อชนะเท่านั้น · ตายในดันฟื้นไม่ได้)`); else
        say(q, DUNGEON_RUNS_LIMITED ? `เข้า${def.name}${def.key === "mirror" ? "" : ` (${tier.label})`} · รอบที่เหลือวันนี้ ${dungeonRunsLeft(d, now)}/${DUNGEON_DAILY_RUNS} (นับรอบเมื่อเคลียร์บอสได้เท่านั้น)` : `เข้า${def.name}${def.key === "mirror" ? "" : ` (${tier.label})`}`);
        void this.warp(q, def.mapId, null);
      }
      for (const r of remote) void this.env.MAP_ROOM.get(this.env.MAP_ROOM.idFromName(r.room)).dungeonPull(r.userId, def.key, tier.key).catch(() => {});   // สมาชิกคนละแมพ: ห้องของเขาย้ายเข้าถ้ำเอง
    } catch { say(p, "เปิดดันเจี้ยนไม่ได้ ลองใหม่อีกครั้ง"); }
    finally { for (const q of group) q.dgBusy = false; }
  }

  /** นับดาเมจที่ผู้เล่นทำกับบอส จากเลือดบอสที่ลดลงในข้อความตี (ทุกเส้นทางดาเมจ) · เปลี่ยนร่างเลือดเด้งขึ้น = ตั้งจุดเริ่มใหม่ ไม่นับ */
  private dungeonCountDamage(msg: ServerMsg) {
    const dg = this.dungeon;
    if (!dg) return;
    if (msg.t === "boss_form") { dg.prevHp = msg.hp; return; }
    if (msg.t !== "hit" && msg.t !== "skill_hit") return;
    const m = this.mobs.get(msg.dst);
    if (!m || !MOBS[m.type]?.bossFight) return;
    const prev = dg.prevHp || m.maxHp;
    dg.prevHp = msg.hp;
    const d = prev - msg.hp;
    const src = this.dmgOwner(msg.src);
    if (!src || d <= 0) return;
    const cur = dg.dmg.get(src.userId);
    if (cur) cur.dmg += d; else dg.dmg.set(src.userId, { name: src.name, cls: src.cls ?? null, dmg: d });
  }

  // ---------- ห้องบอส: ปุ่มพร้อม + นับถอยหลัง 3 2 1 ----------
  /** ตีบอสก่อนเริ่มไม่ได้ (แจ้งไม่เกิน 3 วิครั้ง) */
  private bossLocked(p: Player, m: Mob, now: number): boolean {
    if (this.gs) { const why = this.gsMobWhy(p, m); if (why) { if (now - (this.lockNoticeAt.get(p.userId) ?? 0) > 3000) { this.lockNoticeAt.set(p.userId, now); this.send(p, { t: "notice", text: why }); } return true; } }   // ศึก: สิ่งก่อสร้างที่ยังตีไม่ได้ / ทหารยามฝ่ายเดียวกัน / ยังไม่เริ่ม
    if (MOBS[m.type]?.bossFight && this.bossFights.get(m.id)?.hiddenNow(now)) return true;   // ชาละวันดำโคลนอยู่: ตีไม่ได้
    const dg = this.dungeon;
    if (!dg || dg.started || !MOBS[m.type]?.bossFight) return false;
    if (now - (this.lockNoticeAt.get(p.userId) ?? 0) > 3000) { this.lockNoticeAt.set(p.userId, now); this.send(p, { t: "notice", text: dg.goAt ? "บอสกำลังจะเริ่ม…" : "รอทุกคนกดพร้อมก่อน บอสยังไม่เริ่ม" }); }
    return true;
  }
  /** หัวหน้ากดเริ่มได้ · หัวหน้าไม่อยู่ในห้อง (หลุด/ยังไม่เข้า) = ใครในห้องก็กดได้ */
  private dgCanGo(p: Player): boolean {
    const dg = this.dungeon!;
    return p.userId === dg.leader || ![...this.players.values()].some((q) => q.userId === dg.leader);
  }
  private dgStartCountdown(now: number) {
    const dg = this.dungeon!;
    dg.goAt = now + DUNGEON_COUNTDOWN_MS;
    this.dgReadySync(now, true);
  }
  /** สมาชิกทุกคนในสิทธิ์เข้าห้องอยู่ในห้องและกดพร้อมแล้ว = เริ่มนับถอยหลังเอง */
  private dgReadyCheck(now: number) {
    const dg = this.dungeon!;
    const here = new Set([...this.players.values()].map((q) => q.userId));
    const need = new Set([...dg.members, ...here]);
    if (need.size && [...need].every((u) => here.has(u) && dg.ready.has(u))) this.dgStartCountdown(now);
    else this.dgReadySync(now);
  }
  /** ส่งรายชื่อ/สถานะพร้อมให้ทุกคนในห้อง เมื่อมีอะไรเปลี่ยน (คนเข้า/ออก/กดพร้อม/เริ่มนับ) */
  private dgReadySync(now: number, force = false) {
    const dg = this.dungeon!;
    const ps = [...this.players.values()];
    const here = new Map(ps.map((q) => [q.userId, q]));
    const ids = [...new Set([...dg.members, ...here.keys()])];
    const sig = `${dg.goAt}|${ids.map((u) => `${u}:${here.has(u) ? 1 : 0}${dg.ready.has(u) ? 1 : 0}`).join(",")}`;
    if (!force && sig === dg.readySig) return;
    dg.readySig = sig;
    const list = ids.map((u) => ({ name: here.get(u)?.name ?? "", ready: dg.ready.has(u), here: here.has(u) }));
    for (const q of ps) this.send(q, { t: "dg_ready_state", started: dg.started, goInMs: dg.goAt ? Math.max(0, dg.goAt - now) : 0, list, canGo: this.dgCanGo(q), me: dg.ready.has(q.userId) });
  }

  /** ทุก tick ในห้องดันเจี้ยน: ชนะแล้วรอเวลาส่งกลับ · ตายหมดห้องเกินเวลา = แพ้ ส่งกลับเมือง */
  private dungeonTick(now: number) {
    const dg = this.dungeon!;
    const ps = [...this.players.values()];
    if (!dg.started) {
      if (dg.goAt && now >= dg.goAt) { dg.started = true; for (const m of this.mobs.values()) if (MOBS[m.type]?.bossFight) this.bossFights.delete(m.id); }   // ครบนับถอยหลัง: บอสเริ่มตารางสกิลใหม่นับจากตอนนี้
      this.dgReadySync(now);
    }
    if (dg.endAt) {
      if (now >= dg.endAt) { dg.endAt = Infinity; for (const q of ps) if (!(dg.done && q.dgStay && !q.dead)) this.towerSendOut(q, now); }   // ครบเวลา: ส่งออกทุกคน ยกเว้นคนที่กด "เล่นต่อ" (หลังบอสตาย)
      return;
    }
    if (ps.length && ps.every((q) => q.dead)) {
      if (!dg.allDeadAt) { dg.allDeadAt = now; for (const q of ps) this.send(q, { t: "notice", text: "ทุกคนสลบ — กลับเมืองในไม่กี่วินาที" }); }
      else if (now - dg.allDeadAt >= DUNGEON_WIPE_MS) dg.endAt = now;   // แพ้: ส่งออกใน tick ถัดไป
    } else dg.allDeadAt = 0;
  }

  /** "เล่นอีกรอบ" หลังเคลียร์ (ผู้เล่นแจ้ง 2026-10-27 ต้องออกไปเปิดห้องใหม่ทุกรอบ): หัวหน้า (หรือใครก็ได้ถ้าหัวหน้าไม่อยู่ในห้อง) กด → บอสเกิดใหม่ในห้องเดิม
   *  ทุกคนที่ยังอยู่ในห้องเป็นสมาชิกรอบใหม่ (เลือดบอสคิดตามจำนวนคน) แล้วกดพร้อม/นับ 3 2 1 เหมือนเข้าครั้งแรก · คนอื่นกด = อยู่รอหัวหน้า (ไม่ถูกส่งกลับ) */
  private dungeonAgain(p: Player, now: number) {
    const dg = this.dungeon;
    if (!dg || !dg.done || p.dead) return;
    p.dgStay = true;
    if (!this.dgCanGo(p)) { this.send(p, { t: "notice", text: "รอหัวหน้าปาร์ตี้กด \"เล่นอีกรอบ\"" }); return; }
    const ps = [...this.players.values()].filter((q) => !q.warping);
    const minLv = dg.tier?.minLevel ?? DUNGEON_MIN_LEVEL;
    const adw = (q: Player) => (dg.def?.key === "anodat" ? anodatWhy(rebirthOf(q.quests), q.quests.adg, now) : null);   // สระอโนดาต: จุติ 1 + รอบวันนี้
    const blocked = ps.filter((q) => q.dead || q.level < minLv || dungeonRunsLeft(this.ensureDungeon(q, now), now) <= 0 || adw(q))
      .map((q) => `${q.name} (${q.dead ? "สลบอยู่" : q.level < minLv ? `เลเวลไม่ถึง ${minLv}` : adw(q) ?? "รอบวันนี้หมด"})`);
    if (blocked.length) { this.send(p, { t: "notice", text: `เล่นอีกรอบไม่ได้: ${blocked.join(", ")}` }); return; }
    Object.assign(dg, { done: false, endAt: 0, allDeadAt: 0, dmg: new Map(), prevHp: 0, ready: new Set<string>(), goAt: 0, started: false, readySig: "", members: ps.map((q) => q.userId) });
    if (!ps.some((q) => q.userId === dg.leader)) dg.leader = p.userId;
    for (const q of ps) q.dgStay = false;
    for (const m of this.mobs.values()) {
      if (m.alive) continue;
      const boss = !!MOBS[m.type]?.bossFight;
      if (boss) { this.bossFights.delete(m.id); m.maxHp = Math.max(1, Math.round(MOBS[m.type].maxHp * this.dgHpMul())); }
      this.respawnMob(m, now);
      if (boss) this.broadcast({ t: "boss_form", boss: m.id, form: 0, hp: m.hp, maxHp: m.maxHp, at: now, transformMs: 0 });   // client ที่จำร่างสุดท้ายไว้ กลับเป็นร่างแรก
    }
    try { void this.chatHub().dungeonRenew(dg.inst, dg.members).catch(() => {}); } catch { /* ไม่มี ChatHub */ }   // ต่ออายุสิทธิ์กลับเข้าห้อง (หลุดแล้วต่อใหม่ได้)
    // log ไม่เกินห้องละครั้งต่อ DG_AGAIN_LOG_MS พร้อมจำนวนรอบที่รวมไว้ (ตรวจบั๊ก 2026-11-15: เดิมทุกรอบ = ~30% ของ journal · ห้องบอทกดทุก 6 วิ)
    this.dgAgainN++;
    if (now - this.dgAgainLogAt >= DG_AGAIN_LOG_MS) { console.info("[dungeon-again]", this.room, JSON.stringify({ by: p.userId.slice(0, 8), n: ps.length, dg: dg.def?.key, tier: dg.tier?.key, runs: this.dgAgainN })); this.dgAgainN = 0; this.dgAgainLogAt = now; }
    for (const q of ps) { this.send(q, { t: "dungeon_again" }); this.send(q, { t: "notice", text: "เริ่มรอบใหม่ — กดพร้อมเพื่อสู้บอส" }); }
    this.dgReadySync(now, true);
  }

  /** บอสตายร่างสุดท้าย: แจกดรอป (สุ่มต่อชิ้นต่อคนที่ได้แบ่ง) แล้วนับถอยหลังส่งกลับ */
  private dungeonWin(sharers: string[], now: number) {
    const dg = this.dungeon;
    if (!dg || dg.done) return;
    dg.done = true;
    dg.endAt = now + DUNGEON_WIN_CLOSE_MS;
    this.achs.dungeonWin([...this.players.values()], dg.def?.key, dg.tier?.key, dg.goAt, this.players.size <= 1 && dg.members.length <= 1, now);   // ความสำเร็จ: ดันเจี้ยน
    const boost = dropBoostMult(Date.now());
    const ranking = [...dg.dmg.entries()].sort((a, b) => b[1].dmg - a[1].dmg);   // อันดับดาเมจ (รวมคนที่ออกไปแล้ว)
    const topUid = ranking.find(([u]) => sharers.includes(u) && [...this.players.values()].some((x) => x.userId === u))?.[0] ?? null;   // อันดับ 1 ที่ยังอยู่ในห้องและได้แบ่ง = ดรอป 1.0%
    const board = ranking.slice(0, 8).map(([, r]) => ({ name: r.name, cls: r.cls, dmg: Math.round(r.dmg) }));
    // รางวัลเคลียร์ (แพ็กหน้าต่างดันเจี้ยน 2026-11-03 · shared/dungeonRewards.ts): ทุกคนในห้องตอนบอสตาย · ของแน่นอน + สุ่มแยกทีละรายการ
    // ของเดิมที่ไม่อยู่ในแพ็ก (คงไว้ตามเดิม รอผู้ใช้ตัดสิน): ถ้ำกระจกระดับนรก (= บอสเดิม Lv.200) ยังได้ยันต์รีออฟ 30% + อาวุธแดงบอส (ผู้ได้แบ่ง)
    const dgKey = dg.def?.key ?? "mirror", tierKey = dg.tier?.key ?? "", legacy = DUNGEON_LEGACY_DROPS && dgKey === "mirror" && dg.tier?.mob === "mirror_boss";   // ปิดแล้ว (ผู้ใช้สั่ง 2026-11-03: ไม่ดรอปยันต์รีออฟ · เอาอาวุธบอสแดงออก)
    const clearMs = dg.goAt > 0 ? Math.max(1, now - dg.goAt) : 0;   // เวลาเคลียร์: บอสเริ่ม (จบนับ 3 2 1) ถึงบอสร่างสุดท้ายตาย
    const here = [...this.players.values()];
    const party = here.map((q) => q.cls ?? "").filter(Boolean);
    for (const q of here) {
      if (dgKey === "anodat" && ANODAT_RUNS_LIMITED && anodatRunsLeft(q.quests.adg, now) <= 0) {   // รอบวันนี้หมดแล้ว (เช่น หลุดแล้วกลับเข้าห้องเดิมตอนเพื่อนกดเล่นอีกรอบ) = ไม่ได้รางวัล/ไม่นับสถิติ · บั๊ก 2026-11-18
        this.send(q, { t: "notice", text: "สระอโนดาต: รอบวันนี้หมดแล้ว รอบนี้ไม่ได้รับรางวัล" });
        continue;
      }
      const used = this.ensureDungeon(q, now);   // นับรอบเมื่อเคลียร์บอสได้ (ทุกคนที่อยู่ในห้องตอนบอสตาย) · แพ้/ออกก่อน = ไม่เสียรอบ
      if (GUILD_V2_ENABLED) q.gDung = (q.gDung ?? 0) + 1;   // ภารกิจกิลด์: ผ่านดันเจี้ยน
      this.spass.count(q, "dungeon", 1, now);   // Siam Pass: เคลียร์ดันเจี้ยน
      if (tierKey === "hell") this.spass.count(q, "hell", 1, now);   // Siam Pass ฤดู 2: เคลียร์ดันเจี้ยนระดับนรก
      this.loyCount(q, "dg", 1, now);   // ภารกิจลอยกระทง: เคลียร์ดันเจี้ยน
      if (DUNGEON_RUNS_LIMITED) used.runs++;
      if (clearMs && tierKey) {   // สถิติเคลียร์ (ต่อตัวละคร) + อันดับเร็วสุดรายสัปดาห์
        recordDgClear((q.quests.dgs ??= { c: {} }), dgKey, tierKey, clearMs);
        try { void this.chatHub().dgRankSubmit(q.userId, q.name, dgKey, tierKey, clearMs, party).catch(() => {}); } catch { /* ไม่มี ChatHub */ }
      }
      const roll = rollDgReward(dgKey, tierKey);
      const got: string[] = [];
      for (const it of roll.items) if (ITEMS[it.item]) { this.give(q, it.item, it.count); for (let k = 0; k < it.count; k++) got.push(it.item); }
      { const card = CARDS_ENABLED ? rollDgCard(dgKey) : null; if (card && ITEMS[card]) { this.give(q, card, 1); got.push(card); console.info("[card] ดรอปดันเจี้ยน", card, q.name); } }   // การ์ดบอสดันเจี้ยน (ฝังสมุด/ใส่อุปกรณ์ · shared/dungeonRewards.ts DG_CARD_DROP · ทุกดันที่มีการ์ด: แพ็ก card_book_1203 เพิ่มชาละวัน/ปู่ร้อยพระ/อโนดาต · ดันที่ไม่มีการ์ด ITEMS ไม่มี = ไม่ได้)
      const gear: string[] = [];
      let amu: { item: string; roll: GearRoll } | null = null;
      const chg: { item: string; roll: GearRoll }[] = [];   // ชุดเกล็ดเพชรชาละวันที่ได้รอบนี้
      if (dgKey === "puroi" && (PUROI_TIER_KEYS as readonly string[]).includes(tierKey)) {   // ตำหนักปู่ร้อยพระ: พระเครื่องอย่างเดียว · สุ่มแยกคน · pity 40 รอบต่อระดับต่อตัวละคร
        const tk = tierKey as PuroiTierKey, pp = (q.quests.prPity ??= {}), r = rollPuroiAmulet(tk, pp[tk] ?? 0);
        if (r.pity > 0) pp[tk] = r.pity; else delete pp[tk];
        q.saved = null;
        if (r.item && ITEMS[r.item]) { amu = { item: r.item, roll: puroiRoll(r.item) }; console.info("[puroi] ได้พระ", r.item, q.name, `pity ${r.pity}`); }
      }
      if (dgKey === "chalawan" && (PUROI_TIER_KEYS as readonly string[]).includes(tierKey)) {   // ชาละวันเกล็ดเพชร: ชุดเกล็ดเพชร 3 ชิ้น (สุ่มแยกชิ้น) + เกล็ดเพชร + เบี้ย (DG_REWARDS)
        const cr = rollChalawanReward(tierKey as PuroiTierKey);
        if (cr.scales > 0 && ITEMS[CHALAWAN_SCALE]) { this.give(q, CHALAWAN_SCALE, cr.scales); for (let k = 0; k < cr.scales; k++) got.push(CHALAWAN_SCALE); }
        for (const it of cr.items) if (ITEMS[it]) { chg.push({ item: it, roll: chalawanRoll(it) }); console.info("[chalawan] ได้ชุด", it, q.name); }
      }
      if (dgKey === "anodat") {   // สระอโนดาตต้องสาป: นับรอบเมื่อชนะ · เบี้ย (DG_REWARDS) + โอกาสกลีบบัว/แร่รุ้ง/ของ T+ ตามอาชีพ สุ่มแยกคน (shared/anodat.ts)
        const left = anodatUseRun(q.quests, now); q.saved = null;
        if (ITEMS[PETAL_SHARD]) { this.give(q, PETAL_SHARD, ANODAT_SHARD_PER_WIN); for (let k = 0; k < ANODAT_SHARD_PER_WIN; k++) got.push(PETAL_SHARD); const sh = q.inv.get(PETAL_SHARD) ?? 0; this.send(q, { t: "notice", text: `เศษกลีบบัวทิพย์สะสม ${sh.toLocaleString("en-US")} ชิ้น · ครบ ${SHARDS_PER_PETAL} แลกกลีบ 1 กลีบที่ยายทิพย์` }); }   // เศษกลีบบัวทิพย์ทุกรอบที่ชนะ (กันดวงซวย · ครบ 100 แลกกลีบ 1 ที่ยายทิพย์)
        for (const it of rollAnodatReward(tierKey, q.cls)) {
          if (!ITEMS[it]) continue;
          if (isTplus(it)) { chg.push({ item: it, roll: tplusRoll(it) }); console.info("[anodat] ได้ T+", it, q.name); }
          else { this.give(q, it, 1); got.push(it); console.info("[anodat] ได้", it, q.name); }
        }
        if (ANODAT_RUNS_LIMITED) this.send(q, { t: "notice", text: `สระอโนดาต: รอบที่เหลือวันนี้ ${left}/${ANODAT_DAILY_RUNS}` });
      }
      if (legacy) {
        if (Math.random() * 100 < DUNGEON_REROLL_PCT) { this.give(q, REROLL_SCROLL_ITEM, 1); got.push(REROLL_SCROLL_ITEM); }
        if (sharers.includes(q.userId)) gear.push(...rollDungeonDrops(Math.random, boost, q.userId === topUid ? DUNGEON_TOP_DROP_RATE : undefined).filter((i) => ITEMS[i]));
      }
      q.money += roll.money; econ("dungeon", roll.money);
      if (dgKey !== "puroi" && dgKey !== "chalawan" && dgKey !== "anodat") { const ti = Math.max(0, dg.def?.tiers.findIndex((t) => t.key === tierKey) ?? 0), n = this.yanDaily(q, `dg:${dgKey}`, YAN_SOURCES.dungeonFirst + ti, now); for (let k = 0; k < n; k++) got.push(YAN_ITEM); }   // ผ้ายันต์: เคลียร์ครั้งแรกของวัน 5 ผืน + ระดับที่สูงขึ้นได้เพิ่ม
      const rk = ranking.findIndex(([u]) => u === q.userId);
      this.send(q, { t: "notice", text: `สำเร็จ! เคลียร์${dg.def?.name ?? "ดันเจี้ยน"} (${dg.tier?.label ?? ""})${clearMs ? ` ใน ${fmtClear(clearMs)}` : ""} · กลับเมืองใน ${Math.round(DUNGEON_WIN_CLOSE_MS / 1000)} วินาที` });
      if (DUNGEON_RUNS_LIMITED) this.send(q, { t: "notice", text: `สิทธิ์วันนี้เหลือ ${dungeonRunsLeft(used, now)}/${DUNGEON_DAILY_RUNS}` });
      this.send(q, { t: "dungeon_end", dname: dg.def?.name, money: roll.money, ranking: board, rank: rk < 0 ? 0 : rk + 1, dmg: Math.round(ranking[rk]?.[1].dmg ?? 0), drops: [...got, ...gear, ...(amu ? [amu.item] : []), ...chg.map((c) => c.item)], top: legacy && q.userId === topUid, returnMs: DUNGEON_WIN_CLOSE_MS });
      if (amu) { this.give(q, amu.item, 1, amu.roll); this.send(q, { t: "gear_drop", item: amu.item }); }
      for (const c of chg) { this.give(q, c.item, 1, c.roll); this.send(q, { t: "gear_drop", item: c.item }); }
      for (const item of gear) {
        this.give(q, item, 1, rollBossOff(Math.random, offKindOf(item)));   // ออฟสุ่มตอนดรอป (อาวุธแดง · คริเฉพาะอาวุธ)
        this.send(q, { t: "gear_drop", item });
      }
      this.send(q, { t: "inv", items: this.invOf(q) });
      this.send(q, { t: "stats", self: this.stats(q) });
      const all = [...got, ...gear, ...(amu ? [amu.item] : []), ...chg.map((c) => c.item)];
      const names = [...new Set(all)].map((i) => { const n = all.filter((x) => x === i).length; return `${ITEMS[i].name}${n > 1 ? ` x${n}` : ""}`; });
      if (dgKey === "puroi" && !amu) { const n = q.quests.prPity?.[tierKey as PuroiTierKey] ?? 0; this.send(q, { t: "notice", text: `รอบนี้ไม่ได้พระเครื่อง · สะสม ${n}/${PUROI_PITY_RUNS} รอบ (ครบแล้วรอบถัดไปได้แน่)` }); }
      else this.send(q, { t: "notice", text: `ได้รับ ${[...names, ...(roll.money ? [`${roll.money.toLocaleString("en-US")} เบี้ย`] : [])].join(", ") || "-"}` });
      this.questInvChanged(q);
    }
  }

  // ---------- หอคอย 100 ชั้น (shared/tower.ts · หน้าจอตามดีไซน์ art/ui/tower) ----------

  /** สถานะหอคอยของผู้เล่น (ข้ามวัน 05:00 = นับรอบใหม่) */
  /** เข้าแมพอื่นทั้งที่ยังมีรอบหอคอยค้าง (live): ห้องไม่อยู่แล้ว (ไม่มีสิทธิ์ใน ChatHub)
   *  · ChatHub รีสตาร์ตหลังเข้า (boot ไม่ตรง = เซิร์ฟรีโหลด/อัปเดต) → คืนรอบประจำวัน 1 รอบ ลงใหม่ได้ (เริ่มชั้น 1) · ผู้ใช้สั่ง 2026-10-27
   *  · ChatHub ตัวเดิม (หลุดนานเกินเวลาสิทธิ์/ออกเอง) → ไม่คืน · ยังมีสิทธิ์อยู่ = ยังกลับเข้าห้องได้ ไม่ทำอะไร */
  private async towerRefundCheck(p: Player): Promise<void> {
    const t = p.quests.tower;
    if (!t?.live) return;
    let c: { assigned: boolean; boot: string };
    try { c = await this.chatHub().towerCheck(p.userId); } catch { return; }
    if (c.assigned || !this.players.has(p.id) || !t.live) return;
    const lost = t.live.boot !== c.boot;
    delete t.live; p.saved = null;
    if (lost && t.day === towerDay(Date.now()) && t.runs > 0) {
      t.runs--;
      console.info("[tower] คืนรอบ (ห้องหายเพราะเซิร์ฟรีโหลด)", p.name);
      this.send(p, { t: "notice", text: "รอบหอคอยหายเพราะเซิร์ฟเวอร์อัปเดต · คืนสิทธิ์ลงหอคอย 1 รอบแล้ว (เริ่มชั้น 1 ใหม่)" });
    }
    this.send(p, { t: "quests", log: p.quests });
  }
  private ensureTower(p: Player, now: number): TowerState {
    const day = towerDay(now);
    const t = p.quests.tower;
    if (!t) p.quests.tower = { day, runs: 0, best: 0 };
    else if (t.day !== day) { t.day = day; t.runs = 0; }
    return p.quests.tower!;
  }

  /** เหตุผลที่ผู้เล่นคนนี้เข้าหอคอยไม่ได้ตอนนี้ (null = เข้าได้) */
  private towerCode(p: Player, now: number): NonNullable<TowerMember["why"]> | null {
    if (this.tower) return "in";
    if (p.level < TOWER_MIN_LEVEL) return "level";
    if (p.dead || p.warping || p.towerBusy) return "dead";
    if (towerRunsLeft(this.ensureTower(p, now), now) <= 0) return "runs";
    return null;
  }
  private towerWhyText(code: NonNullable<TowerMember["why"]>): string {
    return code === "level" ? `เลเวลไม่ถึง ${TOWER_MIN_LEVEL}` : code === "runs" ? "รอบหมด" : code === "away" ? "ไม่อยู่แมพเดียวกัน" : code === "dead" ? "สลบอยู่/กำลังย้าย" : "อยู่ในหอคอยแล้ว";
  }

  /** ข้อมูลล็อบบี้: สถานะตัวเอง + ปาร์ตี้ (หัวหน้า/สมาชิก/เกณฑ์ของแต่ละคน · คนที่อยู่คนละแมพ server ไม่รู้รอบ/ชั้นเริ่ม = null) */
  // ---------- แมพนัว: ใครฆ่าใคร + อันดับรายวัน (ตาราง arena_kills · migrations/0049_arena_kills.sql · สร้างเองถ้ายังไม่มี) ----------
  private static arenaTableOk = false;
  private arenaBoardTimer: ReturnType<typeof setTimeout> | null = null;
  private async arenaTable(): Promise<void> {
    if (MapRoom.arenaTableOk || !this.env.DB) return;
    await this.env.DB.prepare("CREATE TABLE IF NOT EXISTS arena_kills (day INTEGER NOT NULL, owner TEXT NOT NULL, name TEXT NOT NULL, kills INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, owner))").run();
    MapRoom.arenaTableOk = true;
  }
  /** ฆ่าในแมพนัว: ประกาศในแมพ (ทุกคนในห้องเห็นชื่อ) · +1 คิลรายวันของตัวละครผู้ฆ่า · อัปเดตอันดับ (รวบ 2 วิ) */
  private arenaKill(p: Player, q: Player, now: number) {
    this.broadcast({ t: "arena_kill", killer: p.name, victim: q.name });
    if (!this.env.DB) return;
    const day = thaiDayKey(now);
    void (async () => {
      try {
        await this.arenaTable();
        await this.env.DB!.prepare("INSERT INTO arena_kills (day, owner, name, kills) VALUES (?1, ?2, ?3, 1) ON CONFLICT (day, owner) DO UPDATE SET kills = kills + 1, name = excluded.name").bind(day, await this.ownerKey(p), p.name).run();
      } catch (e) { console.error("[arena] บันทึกคิลไม่สำเร็จ", String(e)); return; }
      if (this.arenaBoardTimer) return;
      this.arenaBoardTimer = setTimeout(() => { this.arenaBoardTimer = null; void this.arenaBoardSend(null); }, 2000);
    })();
  }
  /** อันดับวันนี้ Top ARENA_BOARD_TOP → ผู้เล่นคนเดียว (เข้าแมพ) หรือทุกคนในห้อง (null) */
  private async arenaBoardSend(to: Player | null) {
    if (!this.env.DB || !this.arena) return;
    try {
      await this.arenaTable();
      const day = thaiDayKey(Date.now());
      const rows = (await this.env.DB.prepare("SELECT name, kills FROM arena_kills WHERE day = ? ORDER BY kills DESC, name ASC LIMIT ?").bind(day, ARENA_BOARD_TOP).all<{ name: string; kills: number }>()).results ?? [];
      const msg: ServerMsg = { t: "arena_board", rows: rows.map((r) => ({ name: r.name, kills: r.kills | 0 })) };
      if (to) this.send(to, msg); else this.broadcast(msg);
      if (!to && rows[0] && rows[0].kills > 0) for (const q of this.players.values()) if (q.name === rows[0].name) this.achs.arenaTop(q);   // ความสำเร็จ: อันดับ 1 แมพนัว
    } catch (e) { console.error("[arena] อ่านอันดับไม่สำเร็จ", String(e)); }
  }

  private async towerInfo(p: Player, now: number) {
    const t = this.ensureTower(p, now);
    let lobby: Awaited<ReturnType<ReturnType<MapRoom["chatHub"]>["towerLobby"]>> | null = null;
    try { lobby = await this.chatHub().towerLobby(p.userId); } catch { /* ChatHub ไม่ตอบ = แสดงแค่ตัวเอง */ }
    const leader = lobby?.leader ?? p.userId;
    const list = lobby?.members ?? [{ userId: p.userId, name: p.name, level: p.level, cls: p.cls ?? null, room: null, online: true }];
    const party: TowerMember[] = list.map((m) => {
      const q = [...this.players.values()].find((x) => x.userId === m.userId);
      if (q) { const qt = this.ensureTower(q, now); return { id: q.userId, name: q.name, cls: q.cls ?? null, level: q.level, leader: q.userId === leader, start: towerCheckpoint(qt.best), runs: towerRunsLeft(qt, now), why: this.towerCode(q, now) }; }
      return { id: m.userId, name: m.name, cls: m.cls, level: m.level, leader: m.userId === leader, start: null, runs: null, why: m.online && m.level < TOWER_MIN_LEVEL ? "level" : "away" };
    });
    this.send(p, { t: "tower_info", minLevel: TOWER_MIN_LEVEL, runsLeft: towerRunsLeft(t, now), runsMax: TOWER_DAILY_RUNS, best: t.best, start: towerCheckpoint(t.best), floors: TOWER_FLOORS, leader: leader === p.userId, party });
  }

  /** กด "เข้าหอคอย": หัวหน้าปาร์ตี้เท่านั้น (solo = คนเดียวไม่พาปาร์ตี้) · ทุกคนในปาร์ตี้ต้องผ่านเกณฑ์และอยู่แมพเดียวกัน ไม่งั้นไม่มีใครเข้า (ข้อความบอกชื่อ+เหตุผล) → ChatHub ลงทะเบียนห้อง → หักรอบ + วาปเข้าห้อง */
  // ======================================================================================================
  // บอสโลก (shared/worldBoss.ts · ผู้ใช้สั่ง 2026-10-23): ลานเดียวทั้งเซิร์ฟ (ช่อง WB_CHANNEL) · เกิดตามเวลา · อันดับตามดาเมจ · รางวัล WB_REWARDS (ยังว่าง)
  // ======================================================================================================
  private wbEnter(p: Player, now: number) {
    const say = (text: string) => this.send(p, { t: "notice", text });
    if (!WB_ENABLED) { say("บอสโลกยังไม่เปิด"); return; }
    if (isWbMap(this.map.id)) { say("อยู่ในลานบอสโลกแล้ว"); return; }
    if (!wbOpen(now)) { say(`บอสโลกยังไม่เปิด · เวลาเกิด ${wbTimesText()} (เปิดให้เข้าก่อน 10 นาที)`); return; }
    if (p.dead || this.tower || this.dungeon || this.rk || this.gs) { say("ออกจากหอคอย/ดันเจี้ยนก่อน แล้วค่อยเข้าลานบอสโลก"); return; }
    if (p.warping || this.pkLocked(p, now)) return;   // ล็อกวาประหว่าง PK (เดิมเข้าลานบอสโลกหนีได้ · ตรวจบั๊ก 2026-11-15)
    void this.warp(p, wbWindow(now).slot.map, null, { ch: isPkChannel(this.channel) ? WB_CHANNEL : this.channel });   // ลานของบอสรอบนี้ · ช่องเดียวกับที่อยู่ (ทุกช่องตีบอสตัวเดียวกัน · 2026-10-26) · ช่อง PK = ช่อง 1
  }

  private wbTick(now: number) {
    let s = this.wb;
    const w = wbWindow(now);
    if (w.slot.map !== this.map.id && (!s || now >= s.endAt + WB_LEAVE_AFTER_MS)) {   // ไม่ใช่รอบของลานนี้: มีคนค้าง = ส่งกลับเมือง
      for (const p of [...this.players.values()]) if (!p.warping) void this.warp(p, WB_RETURN_MAP, null);
      return;
    }
    if (!s || (w.spawnAt !== s.at && now >= s.endAt + WB_LEAVE_AFTER_MS)) s = this.wb = { at: w.spawnAt, endAt: w.endAt, mob: w.slot.mob, maxHp: w.slot.hp, bossId: null, dmg: new Map(), hp: w.slot.hp, done: null, doneAt: 0, sendAt: 0, pend: new Map(), syncAt: 0, syncing: false, glob: null };
    if (!s.done && !s.bossId && now >= s.at && now < s.endAt) this.wbSpawn(s, now);
    if (!s.done && s.bossId && now >= s.syncAt && !s.syncing) { s.syncAt = now + WB_SYNC_MS; void this.wbSyncHub(s, now); }   // ส่งดาเมจไปรวมที่ตัวกลาง ได้เลือด/อันดับรวมทุกช่อง (ตัวกลางตัดสินตาย/หนี)
    if (!s.done && s.bossId && now >= s.endAt + 8000) this.wbEnd("fled", now);   // ตัวกลางไม่ตอบ: หมดเวลาแล้วจบเอง
    // จบแล้วครบเวลา / ลานปิดแล้วยังมีคนค้าง = ส่งกลับเมือง
    if ((s.done && now - s.doneAt >= WB_LEAVE_AFTER_MS) || (!s.done && !wbOpen(now))) for (const p of [...this.players.values()]) if (!p.warping) void this.warp(p, WB_RETURN_MAP, null);
    if (now >= s.sendAt) { s.sendAt = now + 1000; this.wbSendState(s); }
    const boss = s.bossId ? this.mobs.get(s.bossId) : undefined;   // เลือดบอสให้ทุกคน 4 ครั้ง/วิ (การตีของคนอื่นไม่ส่งแล้ว · wbPrivateTo)
    if (boss?.alive && boss.hp !== this.wbHpSent && now - this.wbHpAt >= 250) { this.wbHpSent = boss.hp; this.wbHpAt = now; this.broadcast({ t: "mob_hp", id: boss.id, hp: boss.hp }); }
  }

  private wbSpawn(s: NonNullable<MapRoom["wb"]>, now: number) {
    const def = MOBS[s.mob], z = this.map.zones[s.mob];
    if (!def) return;
    const c = z ? { x: Math.floor((z.x0 + z.x1) / 2), y: Math.floor((z.y0 + z.y1) / 2) } : this.map.spawn;
    const id = `wb${s.at}`;
    const m: Mob = {
      id, kind: "mob", type: s.mob, name: def.name,
      x: c.x, y: c.y, hp: s.maxHp, maxHp: s.maxHp,
      moveMs: def.moveMs, path: [], nextStepAt: 0,
      alive: true, respawnAt: Infinity, nextWanderAt: now + 3000,
      aggro: null, aggroFrom: null, nextAttackAt: 0, chaseKey: null, elem: newElemState(), auraRefreshed: new Set(),
    };
    this.mobs.set(id, m);
    s.bossId = id; s.hp = s.maxHp;
    this.broadcast({ t: "spawn", e: this.view(m) });
    for (const p of this.players.values()) this.send(p, { t: "notice", text: `${def.name} ปรากฏแล้ว! ร่วมกันโจมตี · จัดอันดับตามดาเมจ` });
    console.info("[world-boss] เกิด", this.room, "ผู้เล่นในลาน", this.players.size);
  }

  /** เจ้าของดาเมจในตารางบอส/หอคอย: ผู้เล่นเอง หรือเจ้าของผีที่เรียก (กุมาร/พราย/คลื่นพลังกุมาร ส่ง src = id ผี · เดิมไม่ถูกนับ หมอผีดาเมจในตารางต่ำกว่าจริง) */
  private dmgOwner(src: string): Player | undefined { return this.players.get(src) ?? this.players.get(this.summons.get(src)?.owner ?? ""); }

  private wbCountDamage(msg: ServerMsg) {
    const s = this.wb;
    if (!s || !s.bossId || s.done || (msg.t !== "hit" && msg.t !== "skill_hit") || msg.dst !== s.bossId) return;
    const d = s.hp - msg.hp;
    s.hp = msg.hp;
    const src = this.dmgOwner(msg.src);
    if (!src || d <= 0) return;
    const cur = s.dmg.get(src.userId) ?? (() => { const r: { name: string; dmg: number; bd?: WbBreak } = { name: src.name, dmg: 0 }; s.dmg.set(src.userId, r); return r; })();
    cur.dmg += d; cur.name = src.name;
    // แยกที่มาของดาเมจ (ผู้ใช้สั่ง 2026-11-04: ผู้เล่นถามทำไมอาวุธ +20 กับ +16 ดาเมจบอสใกล้กัน) · log ตอนจบ (wbEnd)
    const bd = (cur.bd ??= { at: 0, sk: 0, sm: 0, n: 0, c: 0, first: Date.now(), last: 0 }), now = Date.now();
    if (msg.src !== src.id) bd.sm += d; else if (msg.t === "skill_hit") bd.sk += d; else bd.at += d;
    bd.n++; if (msg.t === "hit" ? msg.crit : (msg.hits ?? []).some((h) => h.crit)) bd.c++; bd.last = now;
    const pd = s.pend.get(src.userId);
    if (pd) { pd.d += d; pd.n = src.name; } else s.pend.set(src.userId, { n: src.name, d });   // รอส่งตัวกลาง
  }

  /** ส่งดาเมจที่สะสมไปตัวกลาง (ChatHub.wbSync) → เลือดบอส = เลือดรวมทุกช่อง · อันดับรวม · ตัวกลางบอกจบ (ฆ่าได้/หนี) แล้วจบพร้อมกันทุกช่อง */
  private async wbSyncHub(s: NonNullable<MapRoom["wb"]>, now = Date.now()) {
    s.syncing = true;
    const heal = s.restore ?? 0, healE = s.restoreE ?? 0; s.restore = 0; s.restoreE = 0;
    const sent: WbDelta[] = [...s.pend].map(([u, r]) => ({ u, n: r.n, d: r.d }));
    if (heal > 0) sent.push({ u: "", n: "", d: 0, h: heal });
    if (healE > 0) sent.push({ u: "", n: "", d: 0, h: healE, e: 1 });
    s.pend.clear();
    let r: WbSyncResult | null = null;
    try { r = await this.chatHub().wbSync(`${s.mob}:${s.at}`, s.maxHp, s.endAt, this.room, sent, [...this.players.values()].map((p) => p.userId)); }
    catch { s.restore = (s.restore ?? 0) + heal; s.restoreE = (s.restoreE ?? 0) + healE; for (const x of sent) { if (!x.d) continue; const pd = s.pend.get(x.u); if (pd) pd.d += x.d; else s.pend.set(x.u, { n: x.n, d: x.d }); } }   // ส่งไม่ได้: เก็บไว้ส่งรอบหน้า
    s.syncing = false;
    if (!r || this.wb !== s || s.done) return;
    s.glob = r;
    const boss = s.bossId ? this.mobs.get(s.bossId) : undefined;
    if (r.ended === "fled") { this.wbEnd("fled", now); return; }
    if (!boss?.alive) return;
    if (r.ended === "killed") {
      boss.hp = 0; s.hp = 0;
      const killer = [...this.players.values()].filter((q) => !q.dead && (s.dmg.get(q.userId)?.dmg ?? 0) > 0).sort((a, b) => (s.dmg.get(b.userId)?.dmg ?? 0) - (s.dmg.get(a.userId)?.dmg ?? 0))[0];   // เครดิตฆ่า = คนที่ตีมากสุดในห้องนี้ (เดิมคนแรกที่ยังไม่สลบ แม้ไม่ได้ตีเลย)
      if (killer) this.killMob(boss, killer, now);
      else { boss.alive = false; boss.respawnAt = Infinity; this.broadcast({ t: "despawn", id: boss.id }); this.mobs.delete(boss.id); this.wbEnd("killed", now); }
      return;
    }
    let pendD = 0; for (const x of s.pend.values()) pendD += x.d;
    boss.hp = Math.max(1, Math.min(s.maxHp, r.hp - pendD + (s.restore ?? 0) + (s.restoreE ?? 0))); s.hp = boss.hp;   // เลือดรวม = ค่าตัวกลาง − ดาเมจที่ตีระหว่างรอ + เลือดคืนที่ยังไม่ได้ส่ง (เดิม min กับเลือดในห้อง → เลือดไม่ขึ้นตามฮีลช่องอื่น · แต่ละช่องเห็นเลือดไม่ตรงกัน)
    this.bossFights.get(boss.id)?.syncHp(boss.hp);   // เลือดลดจากห้องอื่น ไม่ใช่ดาเมจที่โล่ห้องนี้ต้องดูด
  }

  /** อันดับดาเมจ (ทุกคนที่ทำดาเมจ · รางวัล/ลุ้นอาวุธต้องถึง WB_JOIN_MIN_DMG) ของเลือดบอส) */
  private wbRanking(s: NonNullable<MapRoom["wb"]>): { userId: string; name: string; dmg: number; rank: number }[] {
    if (s.glob?.all) return s.glob.all;   // จบแล้ว: อันดับรวมทุกช่องจากตัวกลาง
    return [...s.dmg.entries()].filter(([, r]) => r.dmg > 0).sort((a, b) => b[1].dmg - a[1].dmg).map(([userId, r], i) => ({ userId, name: r.name, dmg: r.dmg, rank: i + 1 }));
  }

  private wbSendState(s: NonNullable<MapRoom["wb"]>) {
    if (!this.players.size) return;
    const boss = s.bossId ? this.mobs.get(s.bossId) : undefined;
    const g = s.glob, rank = g ? g.all ?? g.top : this.wbRanking(s), top = rank.slice(0, 5).map((r) => ({ name: r.name, dmg: r.dmg }));   // อันดับรวมทุกช่อง (ตัวกลาง)
    const phase = s.done ?? (s.bossId ? "fight" : "wait");
    for (const p of this.players.values()) {
      const gm = g?.mine[p.userId], mine = gm ? { userId: p.userId, name: p.name, ...gm } : rank.find((r) => r.userId === p.userId), raw = s.dmg.get(p.userId);
      this.send(p, { t: "wb_state", phase, boss: MOBS[s.mob]?.name ?? "บอสโลก", spawnAt: s.at, endAt: s.endAt, hp: boss?.alive ? boss.hp : 0, maxHp: s.maxHp, top, me: mine ? { rank: mine.rank, dmg: mine.dmg } : raw ? { rank: 0, dmg: raw.dmg } : null, n: this.players.size });
    }
  }

  private wbEnd(outcome: "killed" | "fled", now: number) {
    const s = this.wb;
    if (!s || s.done) return;
    s.done = outcome; s.doneAt = now;
    const boss = s.bossId ? this.mobs.get(s.bossId) : undefined;
    if (outcome === "fled" && boss) { boss.alive = false; boss.respawnAt = Infinity; this.broadcast({ t: "despawn", id: boss.id }); this.mobs.delete(boss.id); }
    const rank = this.wbRanking(s), top = rank.slice(0, 10).map((r) => ({ rank: r.rank, name: r.name, dmg: r.dmg }));
    if (outcome === "killed") for (const q of this.players.values()) if ((s.dmg.get(q.userId)?.dmg ?? 0) >= WB_JOIN_MIN_DMG) this.spass.count(q, "wboss", 1, now);   // Siam Pass: ร่วมปราบบอสโลก (ดาเมจถึงเกณฑ์รางวัลร่วมรบ · ผู้ที่อยู่ในห้องนี้)
    console.info("[world-boss] จบ", outcome, this.room, "ร่วมตี", s.dmg.size, "ติดอันดับ", rank.length, JSON.stringify(top.slice(0, 3)));
    {   // ดาเมจแยกที่มา 15 อันดับแรกของห้องนี้: ตีเอง/สกิล/ผี · ครั้ง · คริ · วินาทีที่ตี · เลเวล/อาชีพ/ตีบวกอาวุธ/MATK/ATK (ตอนจบ)
      const rows = [...s.dmg.entries()].filter(([, r]) => r.dmg > 0).sort((a, b) => b[1].dmg - a[1].dmg).slice(0, 15).map(([uid, r]) => {
        const q = [...this.players.values()].find((x) => x.userId === uid), b = r.bd;
        return { n: r.name, dmg: r.dmg, at: b?.at ?? 0, sk: b?.sk ?? 0, sm: b?.sm ?? 0, hits: b?.n ?? 0, crit: b?.c ?? 0, sec: b ? Math.round((b.last - b.first) / 1000) : 0,
          ...(q ? { lv: q.level, cls: q.cls, wpn: enhOf(q.items).weapon ?? 0, matk: q.der.matkMax, atk: this.atkOf(q) } : {}) };
      });
      console.info("[wb-dmg]", this.room, outcome, JSON.stringify(rows));
    }
    // รางวัลตามอันดับ (เฉพาะฆ่าสำเร็จ · WB_REWARDS ยังว่าง = ไม่ส่งอะไร) ทางจดหมาย · ส่งได้แม้ออกจากลานไปแล้ว
    const rewardText = new Map<string, string>();
    if (outcome === "killed" && this.env.DB && (!s.glob || s.glob.owner)) for (const r of rank) {
      const rw = wbRewardOf(r.rank);
      if (!rw) continue;
      const items = (rw.items ?? []).filter((i) => ITEMS[i.item]).map((i) => ({ item: i.item, qty: i.count }));
      const txt = [...items.map((i) => `${ITEMS[i.item]?.name ?? i.item} ×${i.qty}`), ...(rw.money ? [`${rw.money.toLocaleString("en-US")} เบี้ย`] : [])].join(" · ");
      rewardText.set(r.userId, txt);
      void sendMail(this.env.DB as unknown as PDb, r.userId, { title: `รางวัลบอสโลก อันดับ ${r.rank}`, body: `ดาเมจ ${r.dmg.toLocaleString("en-US")}\n${txt}`, from: "บอสโลก", money: rw.money, items }, now).catch((e) => console.error("[world-boss] ส่งรางวัลไม่สำเร็จ", r.userId.slice(0, 8), e));
    }
    // รางวัลร่วมรบ (WB_JOIN_REWARD): ทองเข้าบัญชีทันที · เบี้ย+ยันต์ส่งจดหมาย · เฉพาะปราบสำเร็จและดาเมจถึงเกณฑ์
    if (outcome === "killed" && this.env.DB && (!s.glob || s.glob.owner)) for (const r of rank) {
      if (r.dmg < WB_JOIN_MIN_DMG) continue;
      const jr = WB_JOIN_REWARD, money = jr.money[0] + Math.floor(Math.random() * (jr.money[1] - jr.money[0] + 1));
      const items = jr.items.filter((i) => ITEMS[i.item]).map((i) => ({ item: i.item, qty: i.count }));
      const txt = [`ทอง ×${jr.gold}`, `${money.toLocaleString("en-US")} เบี้ย`, ...items.map((i) => `${ITEMS[i.item]?.name ?? i.item} ×${i.qty}`)].join(" · ");
      rewardText.set(r.userId, [rewardText.get(r.userId), txt].filter(Boolean).join(" · "));
      const db = this.env.DB, uid = r.userId;
      void (async () => {
        try {
          if (jr.gold > 0) {
            await db.prepare("UPDATE characters SET gold = gold + ?1 WHERE user_id = ?2").bind(jr.gold, uid).run();
            const q = [...this.players.values()].find((x) => x.userId === uid);
            const row = q ? await db.prepare("SELECT gold FROM characters WHERE user_id = ?").bind(uid).first<{ gold: number }>() : null;
            if (q && row) this.send(q, { t: "premium", gold: row.gold, petUntil: q.petUntil ?? 0 });
          }
          await sendMail(db as unknown as PDb, uid, { title: "รางวัลร่วมรบบอสโลก", body: `ปราบ ${MOBS[s.mob]?.name ?? "บอสโลก"} สำเร็จ · อันดับ ${r.rank} · ดาเมจ ${r.dmg.toLocaleString("en-US")}\nทอง ×${jr.gold} เข้าบัญชีแล้ว`, from: "บอสโลก", money, items }, now);
        } catch (e) { console.error("[world-boss] ส่งรางวัลร่วมรบไม่สำเร็จ", uid.slice(0, 8), e); }
      })();
    }
    // ยันต์รีออฟ (shared/yantraSources.ts): ผู้ได้รางวัลร่วมรบทุกคนสุ่มของ · 10 อันดับแรก/อันดับ 1 ได้โบนัส · ส่งจดหมาย
    if (YS_ENABLED && outcome === "killed" && this.env.DB && (!s.glob || s.glob.owner)) for (const r of rank) {
      if (r.dmg < WB_JOIN_MIN_DMG) continue;
      const got = wbYantraRoll(r.rank, Math.random).filter((d) => ITEMS[d.item]);
      if (!got.length) continue;
      const txt = got.map((d) => `${ITEMS[d.item].name} ×${d.count}`).join(" · ");
      rewardText.set(r.userId, [rewardText.get(r.userId), txt].filter(Boolean).join(" · "));
      void sendMail(this.env.DB as unknown as PDb, r.userId, { title: "ยันต์จากบอสโลก", body: `ปราบ ${MOBS[s.mob]?.name ?? "บอสโลก"} สำเร็จ · อันดับ ${r.rank}\n${txt}`, from: "บอสโลก", items: got.map((d) => ({ item: d.item, qty: d.count })) }, now).catch((e) => console.error("[world-boss] ส่งยันต์ไม่สำเร็จ", r.userId.slice(0, 8), e));
    }
    // ยันต์เสริมโชค (WB_LUCK_DRAW): จับฉลาก winners คนจากผู้ผ่านเกณฑ์ทุกคน ไม่ดูอันดับ · ส่งจดหมาย
    const luck = WB_LUCK_DRAW;
    if (outcome === "killed" && this.env.DB && (!s.glob || s.glob.owner) && ITEMS[luck.item]) {
      const pool = rank.filter((r) => r.dmg >= WB_JOIN_MIN_DMG);
      for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
      for (const r of pool.slice(0, luck.winners)) {
        const name = `${ITEMS[luck.item].name} ×${luck.count}`;
        rewardText.set(r.userId, [rewardText.get(r.userId), `${name} (จับฉลาก)`].filter(Boolean).join(" · "));
        void sendMail(this.env.DB as unknown as PDb, r.userId, { title: "จับฉลากบอสโลก: ยันต์เสริมโชค", body: `ถูกจับฉลากจากผู้ร่วมปราบ ${MOBS[s.mob]?.name ?? "บอสโลก"} (${pool.length} คน · ${luck.winners} รางวัล)`, from: "บอสโลก", items: [{ item: luck.item, qty: luck.count }] }, now).catch((e) => console.error("[world-boss] ส่งยันต์จับฉลากไม่สำเร็จ", r.userId.slice(0, 8), e));
      }
      console.info("[world-boss] จับฉลากยันต์", Math.min(luck.winners, pool.length), "/", pool.length);
    }
    // ปีกประจำบอส (world_boss_ui_pack_v2): สุ่ม WB_WING_DROP_PCT % ต่อผู้ผ่านเกณฑ์ · ส่งจดหมาย
    const wing = wbWingOf(s.mob);
    if (outcome === "killed" && this.env.DB && (!s.glob || s.glob.owner) && wing) for (const r of rank) {
      if (r.dmg < WB_JOIN_MIN_DMG || Math.random() * 100 >= WB_WING_DROP_PCT) continue;
      rewardText.set(r.userId, [rewardText.get(r.userId), `${wing.name}!`].filter(Boolean).join(" · "));
      console.info("[world-boss] ปีก", wing.kind, r.name);
      void sendMail(this.env.DB as unknown as PDb, r.userId, { title: `ปีกบอสโลก: ${wing.name}`, body: `ได้รับจากการปราบ ${MOBS[s.mob]?.name ?? "บอสโลก"} (อันดับ ${r.rank})`, from: "บอสโลก", items: [{ item: wing.item, qty: 1 }] }, now).catch((e) => console.error("[world-boss] ส่งปีกไม่สำเร็จ", r.userId.slice(0, 8), e));
    }
    // การ์ดบอสโลก (shared/cardConfig.ts CARD_DROP.w ต่อผู้ผ่านเกณฑ์) · ส่งจดหมาย
    const wcard = CARDS_ENABLED ? CARD_BY_MOB.get(s.mob) : undefined;
    if (outcome === "killed" && this.env.DB && (!s.glob || s.glob.owner) && wcard) for (const r of rank) {
      if (r.dmg < WB_JOIN_MIN_DMG || Math.random() >= CARD_DROP.w) continue;
      rewardText.set(r.userId, [rewardText.get(r.userId), `${wcard.name}!`].filter(Boolean).join(" · "));
      console.info("[world-boss] การ์ด", wcard.id, r.name);
      void sendMail(this.env.DB as unknown as PDb, r.userId, { title: `การ์ดบอสโลก: ${wcard.name}`, body: `ได้รับจากการปราบ ${MOBS[s.mob]?.name ?? "บอสโลก"}`, from: "บอสโลก", money: 0, items: [{ item: wcard.id, qty: 1 }] }, now);
    }
    // อาวุธบอสโลก (ผู้ใช้สั่ง 2026-10-23 "ได้จากบอสโลกโอกาส 1%"): ฆ่าสำเร็จ · ผู้ติดอันดับแต่ละคนสุ่ม WBW_DROP_PCT% ได้ 1 ชิ้นจากชุดของบอสตัวนี้ (สุ่มจาก 8 แบบ) · ส่งเข้าจดหมาย
    const wbwSet = WBW_DEFS.filter((d) => d.boss === s.mob);
    if (outcome === "killed" && this.env.DB && (!s.glob || s.glob.owner) && wbwSet.length) for (const r of rank) {
      if (r.dmg < WB_JOIN_MIN_DMG || Math.random() * 100 >= WBW_DROP_PCT) continue;
      const w = wbwSet[Math.floor(Math.random() * wbwSet.length)];
      const name = ITEMS[w.item]?.name ?? w.item;
      rewardText.set(r.userId, [rewardText.get(r.userId), name].filter(Boolean).join(" · "));
      console.info("[world-boss] ดรอปอาวุธ", r.userId.slice(0, 8), w.item);
      void sendMail(this.env.DB as unknown as PDb, r.userId, { title: `อาวุธบอสโลก: ${name}`, body: `ได้รับจากการปราบ ${MOBS[s.mob]?.name ?? "บอสโลก"} (อันดับ ${r.rank})`, from: "บอสโลก", items: [{ item: w.item, qty: 1 }] }, now).catch((e) => console.error("[world-boss] ส่งอาวุธไม่สำเร็จ", r.userId.slice(0, 8), e));
    }
    for (const p of this.players.values()) {
      const mine = rank.find((r) => r.userId === p.userId);
      if (outcome === "killed" && mine) this.achs.worldBoss(p, mine.rank, mine.dmg >= WB_JOIN_MIN_DMG, now);   // ความสำเร็จ: บอสโลก
      this.send(p, { t: "wb_result", outcome, top, me: mine ? { rank: mine.rank, dmg: mine.dmg, reward: rewardText.get(p.userId) ?? null } : null, leaveMs: WB_LEAVE_AFTER_MS });
      if (rewardText.has(p.userId)) void this.mailUnread(p, now);
    }
    // รางวัลส่งเข้าจดหมายจากห้องที่แจกรางวัล (ห้องเดียวทั้งเซิร์ฟ · ส่งแบบไม่รอ) → ทุกช่องนับป้ายแดงจดหมายใหม่หลังส่งเสร็จ (ผู้ใช้แจ้ง 2026-10-30 "ของส่งมาแล้ว แต่ไม่ขึ้นสีแดง")
    if (outcome === "killed") for (const ms of [8000, 25000]) setTimeout(() => { for (const q of this.players.values()) void this.mailUnread(q, Date.now()); }, ms);
    this.wbSendState(s);
  }

  private async towerEnter(p: Player, now: number, solo = false) {
    const say = (q: Player, text: string) => this.send(q, { t: "notice", text });
    if (this.tower) { say(p, "อยู่ในหอคอยแล้ว"); return; }
    if (this.dungeon || (MAPS["tower-lobby"] && this.map.id !== "tower-lobby")) { say(p, "เข้าหอคอยได้ที่ล็อบบี้หอคอย"); return; }   // เดิมส่งคำสั่งจากแมพไหนก็ได้ รวมถึงในดันเจี้ยน (ตรวจบั๊ก 2026-11-15)
    if (this.pkLocked(p, now)) return;   // ล็อกวาประหว่าง PK
    if (!towerAllowed(p.name, isGmUser(p.userId))) { say(p, "หอคอย 100 ชั้น · เร็ว ๆ นี้"); return; }   // ยังไม่เปิดทุกคน (TOWER_PUBLIC)
    if (p.towerBusy) return;
    let lobby: Awaited<ReturnType<ReturnType<MapRoom["chatHub"]>["towerLobby"]>> | null = null;
    try { lobby = await this.chatHub().towerLobby(p.userId); } catch { say(p, "เปิดหอคอยไม่ได้ ลองใหม่อีกครั้ง"); return; }
    const ids = solo ? [p.userId] : lobby.members.map((m) => m.userId);
    if (!solo && ids.length > 1 && lobby.leader !== p.userId) { say(p, "เฉพาะหัวหน้าปาร์ตี้ที่กดเข้าหอคอยได้"); return; }
    if (p.towerBusy) return;   // กดซ้ำระหว่างรอ ChatHub
    const group: Player[] = [], blocked: string[] = [];
    for (const u of ids) {
      const q = [...this.players.values()].find((x) => x.userId === u);
      const name = lobby.members.find((m) => m.userId === u)?.name ?? "?";
      if (!q) { blocked.push(`${name} (${this.towerWhyText("away")})`); continue; }
      const code = this.towerCode(q, now);
      if (!towerAllowed(q.name, isGmUser(q.userId))) { blocked.push(`${q.name} (ยังไม่เปิดให้เข้า)`); continue; }
      if ((q.pkAt ?? -Infinity) + PK_WARP_LOCK_MS > now) { blocked.push(`${q.name} (กำลังต่อสู้กับผู้เล่น)`); continue; }
      if (code) blocked.push(`${q.name} (${this.towerWhyText(code)})`); else group.push(q);
    }
    if (blocked.length) { say(p, `เข้าไม่ได้: ${blocked.join(", ")}`); return; }
    for (const q of group) q.towerBusy = true;
    try {
      const floor = towerStartFloor(group.map((q) => this.ensureTower(q, now).best));
      const res = await this.chatHub().towerOpen(p.userId, group.map((q) => q.userId), floor, solo);
      if (!res.ok) { say(p, res.text); return; }
      for (const q of group) {
        if (!this.players.has(q.id) || q.dead) continue;   // ระหว่างรอ ChatHub: ออก/ตายไปแล้ว = ไม่หักรอบ
        const t = this.ensureTower(q, now);
        t.runs++;
        t.live = { boot: res.boot };   // กำลังลง: เซิร์ฟรีโหลดแล้วห้องหาย = คืนรอบตอนเข้าเกมใหม่ (towerRefundCheck)
        q.towerBoxes = [];
        say(q, `เข้าหอคอย ชั้น ${floor} · รอบที่เหลือวันนี้ ${towerRunsLeft(t, now)}`);
        void this.warp(q, TOWER_ID, null);
      }
    } catch { say(p, "เปิดหอคอยไม่ได้ ลองใหม่อีกครั้ง"); }
    finally { for (const q of group) q.towerBusy = false; }
  }

  private towerState(now: number): ServerMsg {
    const tw = this.tower!;
    let left = 0, boss: Mob | undefined;
    for (const m of this.mobs.values()) if (m.alive) left++;
    if (tw.bossId) boss = this.mobs.get(tw.bossId);
    const phase = tw.done ? "done" : tw.allDeadAt ? "wipe" : tw.cleared ? "clear" : "fight";
    const secs = phase === "clear" ? Math.max(0, Math.ceil((tw.nextAt - now) / 1000)) : phase === "wipe" ? Math.max(0, Math.ceil((tw.allDeadAt + TOWER_WIPE_MS - now) / 1000)) : undefined;
    return {
      t: "tower", floor: tw.floor, boss: isBossFloor(tw.floor), left, total: this.mobs.size, phase, ...(secs !== undefined ? { secs } : {}),
      ...(boss ? { bossName: boss.name, bossHp: boss.alive ? Math.max(1, Math.round((boss.hp / boss.maxHp) * 100)) : 0 } : {}),
    };
  }
  private sendTowerState(p: Player) { if (this.tower) this.send(p, this.towerState(Date.now())); }
  private broadcastTower(now = Date.now()) { if (this.tower) this.broadcast(this.towerState(now)); }

  /** ช่องเกิดมอนในห้องหอคอย: เดินได้ ห่างผู้เล่นทุกคนอย่างน้อย 6 ช่อง */
  private towerCell(): Cell {
    const ps = [...this.players.values()];
    for (let i = 0; i < 400; i++) {
      const x = Math.floor(Math.random() * this.map.W), y = Math.floor(Math.random() * this.map.H);
      if (this.map.isWalkable(x, y) && ps.every((q) => cheb(x, y, q.x, q.y) >= 6)) return { x, y };
    }
    return this.randomCell();
  }

  /** เริ่มชั้นปัจจุบัน (ล้างของชั้นก่อน): แบ่งมอนเป็นระลอก (shared/tower.ts floorWaves) แล้วปล่อยระลอกแรก */
  private spawnTowerFloor(now: number) {
    const tw = this.tower!;
    for (const m of this.mobs.values()) this.broadcast({ t: "despawn", id: m.id });
    this.mobs.clear();
    tw.cleared = false; tw.bossHp = 100;
    tw.hp.clear(); tw.bossId = null;
    const boss = isBossFloor(tw.floor);
    const plan = floorMobs(tw.floor, boss ? { rng: Math.random, exclude: tw.bossSeen } : {});   // ชั้นบอส: สุ่มบอสจากรายชื่อมอนทั้งหมด (ไม่ซ้ำตัวที่เจอแล้วในรอบนี้)
    if (boss && plan[0]) tw.bossSeen.add(plan[0].type);
    tw.waves = floorWaves(plan, boss); tw.wave = 0; tw.waveAt = 0;
    this.spawnTowerWave(now);
    this.broadcastTower(now);
  }
  /** ปล่อยระลอกที่ tw.wave: เกิดห่างผู้เล่น ≥ 6 ช่อง แล้ววิ่งเข้าตีผู้เล่นที่ใกล้สุดทันที (รุม · ผู้ใช้สั่ง 2026-10-25) */
  private spawnTowerWave(now: number) {
    const tw = this.tower!, wave = tw.waves[tw.wave] ?? [];
    for (const w of wave) {
      const def = MOBS[w.type];
      if (!def) continue;
      const hpMax = w.boss ? Math.round(def.maxHp * bossHpMul(tw.floor)) : def.maxHp;   // บอสเลือดเพิ่มตามชั้น (bossHpMul)
      const c = this.towerCell();
      const id = "m" + ++tw.mobSeq;
      if (w.boss) tw.bossId = id;
      const m: Mob = {
        id, kind: "mob", type: w.type, name: def.name,
        x: c.x, y: c.y, hp: hpMax, maxHp: hpMax,
        moveMs: def.moveMs, path: [], nextStepAt: 0,
        alive: true, respawnAt: 0, nextWanderAt: now + Math.random() * 3000,
        aggro: null, aggroFrom: null, nextAttackAt: 0, chaseKey: null, elem: newElemState(), auraRefreshed: new Set(),
      };
      this.mobs.set(id, m);
      this.broadcast({ t: "spawn", e: this.view(m) });
      const q = this.towerNearest(m);
      if (q) this.provoke(m, q, now);
    }
    if (tw.waves.length > 1) for (const q of this.players.values()) this.send(q, { t: "notice", text: `${floorTitle(tw.floor)} · ระลอก ${tw.wave + 1}/${tw.waves.length}` });
  }
  /** ผู้เล่นที่ยังไม่สลบซึ่งใกล้มอนตัวนี้ที่สุด */
  private towerNearest(m: Mob): Player | undefined {
    let best: Player | undefined, bd = Infinity;
    for (const q of this.players.values()) { if (q.dead) continue; const d = cheb(m.x, m.y, q.x, q.y); if (d < bd) { bd = d; best = q; } }
    return best;
  }

  /** กล่องบอส: ให้ของตายตัวตามสูตรดีไซน์ (chestOf) แก่ผู้เล่นที่ยังมีชีวิตทุกคน */
  private towerChest(q: Player, f: number) {
    const c = chestOf(f);   // ได้กล่องสุ่มหอคอยเข้ากระเป๋า (กดเปิดเอง · openBox)
    q.money += c.money; econ("tower_chest", c.money);
    for (const it of c.items) if (ITEMS[it.item]) this.give(q, it.item, it.count);
    (q.towerBoxes ??= []).push(f);
    const parts = [...(c.money ? [`เบี้ย ${c.money.toLocaleString("en-US")}`] : []), ...c.items.filter((it) => ITEMS[it.item]).map((it) => `${ITEMS[it.item].name} ×${it.count}`), ...(c.gold ? [`ทอง ${c.gold}`] : [])];
    this.send(q, { t: "notice", text: `ได้รับ${c.name} (ชั้น ${f}): ${parts.join(", ")}` });
    this.send(q, { t: "inv", items: this.invOf(q) });
    this.send(q, { t: "stats", self: this.stats(q) });
    this.questInvChanged(q);
    if (c.gold) void this.grantGold(q, c.gold);
  }
  /** ให้ทอง (สกุลพิเศษ · คอลัมน์ characters.gold ระดับบัญชี) แล้วส่งยอดใหม่ให้ client */
  private async grantGold(p: Player, n: number) {
    try {
      await this.env.DB.prepare("UPDATE characters SET gold = gold + ?1 WHERE user_id = ?2").bind(n, p.userId).run();
      const row = await this.env.DB.prepare("SELECT gold FROM characters WHERE user_id = ?").bind(p.userId).first<{ gold: number }>();
      if (row) this.send(p, { t: "premium", gold: row.gold, petUntil: p.petUntil ?? 0 });
    } catch { this.send(p, { t: "notice", text: "ได้รับทอง แต่บันทึกไม่สำเร็จ แจ้งทีมงาน" }); }
  }

  /** มอนตาย: ครบทั้งชั้น = เคลียร์ → บันทึกชั้นสูงสุด · ชั้นบอสได้กล่อง · รอแล้วขึ้นชั้นถัดไป (ชั้น 100 = ชนะ จบรอบ) */
  private towerOnKill(now: number) {
    const tw = this.tower!;
    if (tw.cleared || tw.waveAt) return;
    for (const m of this.mobs.values()) if (m.alive) { this.broadcastTower(now); return; }
    if (tw.wave < tw.waves.length - 1) { tw.waveAt = now + TOWER_WAVE_GAP_MS; this.broadcastTower(now); return; }   // ระลอกนี้หมด: ระลอกถัดไปมาใน TOWER_WAVE_GAP_MS
    tw.cleared = true;
    const f = tw.floor, boss = isBossFloor(f);
    tw.nextAt = now + TOWER_NEXT_DELAY_MS;
    if (f >= TOWER_FLOORS) tw.done = true;
    for (const q of this.players.values()) {
      if (q.dead) continue;
      const t = this.ensureTower(q, now);
      if (f > t.best) t.best = f;
      try { void this.chatHub().towerRankSubmit(q.userId, q.name, q.cls ?? null, q.level, f, now - tw.runAt).catch(() => {}); } catch { /* ChatHub ไม่ตอบ = ไม่ติดอันดับรอบนี้ */ }   // อันดับรายสัปดาห์: ชั้น + เวลาตั้งแต่เข้าชั้น 1 (ChatHub เก็บเฉพาะที่ดีกว่าเดิม)
      if (ITEMS[TOWER_FLOOR_REWARD.item] && f % TOWER_FLOOR_REWARD.every === 0) {   // ทุก 25 ชั้น: ยันต์กันลดระดับ (ผูกตัวละคร)
        this.give(q, TOWER_FLOOR_REWARD.item, TOWER_FLOOR_REWARD.count);
        this.send(q, { t: "notice", text: `ได้รับ ${ITEMS[TOWER_FLOOR_REWARD.item].name} ×${TOWER_FLOOR_REWARD.count}` });
        if (!boss) { this.send(q, { t: "inv", items: this.invOf(q) }); this.questInvChanged(q); }
      }
      this.spass.count(q, "towerfl", 1, now);   // Siam Pass ฤดู 2: ขึ้นหอคอย (เคลียร์ชั้น · คนที่ยังไม่สลบ)
      if (boss) this.towerChest(q, f);
      if (boss && YS_ENABLED) this.ysGive(q, towerYantraRoll(f, Math.random), `หอคอยชั้น ${f}`);   // ยันต์รีออฟจากชั้นบอสหอคอย (shared/yantraSources.ts)
      if (f >= TOWER_FLOORS && ITEMS[TOWER_CLEAR_REWARD.item]) {   // ครบ 100 ชั้น: หินแดงการันตี
        this.give(q, TOWER_CLEAR_REWARD.item, TOWER_CLEAR_REWARD.count);
        this.send(q, { t: "notice", text: `เคลียร์ครบ ${TOWER_FLOORS} ชั้น! ได้รับ ${ITEMS[TOWER_CLEAR_REWARD.item].name} ×${TOWER_CLEAR_REWARD.count}` });
        this.send(q, { t: "inv", items: this.invOf(q) }); this.questInvChanged(q);
      }
      this.send(q, { t: "quests", log: q.quests });
      if (!tw.done) this.send(q, { t: "notice", text: `เคลียร์ ${floorTitle(f)} แล้ว · ขึ้นชั้น ${f + 1} ใน ${Math.round(TOWER_NEXT_DELAY_MS / 1000)} วินาที` });
    }
    try { void this.chatHub().towerTouch(tw.inst, [...this.players.values()].map((q) => q.userId), tw.done ? undefined : Math.min(TOWER_FLOORS, f + 1), tw.runAt).catch(() => {}); } catch { /* ChatHub ไม่ตอบ */ }   // เคลียร์ชั้น = ต่อเวลาสิทธิ์ + จำชั้นถัดไป (ห้องหาย/โปรเซสห้องรีสตาร์ต กลับมาเล่นต่อชั้นนี้)
    this.broadcastTower(now);
    if (tw.done) this.towerFinish("win", now);
  }

  /** จบรอบ (ตายหมด/ชนะชั้น 100): ส่งหน้าสรุปให้ทุกคนในห้อง · ไม่ส่งกลับเมืองทันที รอกด "กลับเมือง" (ไม่กดครบ TOWER_END_IDLE_MS = ส่งกลับให้เอง) */
  private towerFinish(result: "wipe" | "win", now: number) {
    const tw = this.tower!;
    tw.endAt = now + TOWER_END_IDLE_MS;
    for (const q of this.players.values()) {
      const t = this.ensureTower(q, now);
      if (t.live) { delete t.live; q.saved = null; }   // จบรอบปกติ = ไม่คืนรอบ
      if (tw.floor > towerCheckpoint(t.best) || result === "win") { const n = this.yanDaily(q, "tower", YAN_SOURCES.dungeonFirst + Math.floor(tw.floor / 25), now); if (n) this.send(q, { t: "notice", text: `ได้${ITEMS[YAN_ITEM].name} ×${n} (เคลียร์หอคอยครั้งแรกของวัน)` }); if (n) this.send(q, { t: "inv", items: this.invOf(q) }); }   // ผ้ายันต์: หอคอยครั้งแรกของวัน 5 ผืน + ชั้นสูงได้เพิ่ม (ทุก 25 ชั้น +1)
      this.spass.count(q, "tower", 1, now);   // Siam Pass: เข้าหอคอยจนจบรอบ (ชนะ/แพ้)
      this.send(q, { t: "tower_end", result: result === "win" && !q.dead ? "win" : "wipe", floor: tw.floor, boxes: [...(q.towerBoxes ?? [])], start: towerCheckpoint(t.best), runsLeft: towerRunsLeft(t, now), runsMax: TOWER_DAILY_RUNS, dmg: this.towerDmgList() });
    }
  }
  private towerSendOut(q: Player, now: number) {
    if (q.dead) this.returnToTown(q, now); else void this.warp(q, DEATH_TOWN_MAP, null);
  }

  /** ทุก tick ในห้องหอคอย: ขึ้นชั้นถัดไป · นับถอยหลังตายหมด · มอนที่ผู้เล่นเข้าใกล้ไล่ตีเอง · อัปเดตเลือดบอส */
  private towerTick(now: number) {
    const tw = this.tower!;
    const ps = [...this.players.values()];
    if (tw.endAt) {   // จบรอบแล้ว: รอผู้เล่นกดกลับเมือง
      if (now >= tw.endAt) { tw.endAt = Infinity; for (const q of ps) this.towerSendOut(q, now); }
      return;
    }
    if (ps.length && ps.every((q) => q.dead)) {
      if (!tw.allDeadAt) { tw.allDeadAt = now; this.broadcastTower(now); }
      else if (now - tw.allDeadAt >= TOWER_WIPE_MS) { this.towerFinish("wipe", now); return; }   // ตายหมดทั้งปาร์ตี้ = จบรอบ
    } else if (tw.allDeadAt) { tw.allDeadAt = 0; this.broadcastTower(now); }
    if (tw.done) return;
    if (tw.cleared) {
      if (now >= tw.nextAt) {
        tw.floor++;
        this.spawnTowerFloor(now);
        for (const q of ps) this.send(q, { t: "notice", text: floorTitle(tw.floor) });
      }
      return;
    }
    if (tw.waveAt && now >= tw.waveAt) { tw.waveAt = 0; tw.wave++; this.spawnTowerWave(now); }
    for (const m of this.mobs.values()) {   // รุม: มอนที่ยังไม่ไล่ใคร (เพิ่งเลิกไล่/เป้าสลบ) วิ่งเข้าหาผู้เล่นที่ใกล้สุดเสมอ ไม่จำกัดระยะ
      if (!m.alive || m.aggro) continue;
      const q = this.towerNearest(m);
      if (q) this.provoke(m, q, now);
    }
    this.towerDmgSend(now);
    if (isBossFloor(tw.floor) && now - tw.bossAt >= 300) {   // เลือดบอสเปลี่ยน → ส่งแถบบน (ไม่ถี่เกิน 300 ms)
      const b = tw.bossId ? this.mobs.get(tw.bossId) : undefined;
      const pct = b ? (b.alive ? Math.max(1, Math.round((b.hp / b.maxHp) * 100)) : 0) : 100;
      if (pct !== tw.bossHp) { tw.bossHp = pct; tw.bossAt = now; this.broadcastTower(now); }
    }
  }

  /** นับดาเมจที่ผู้เล่นทำกับมอนในห้องหอคอย: ดักจากข้อความ hit/skill_hit ที่ broadcast (ทุกทางที่มอนโดนดาเมจผ่านจุดนี้) · ใช้เลือดที่ลดจริง (ไม่รวมดาเมจเกินเลือดที่เหลือ) */
  private towerCountDamage(msg: ServerMsg) {
    const tw = this.tower;
    if (!tw || (msg.t !== "hit" && msg.t !== "skill_hit")) return;
    const m = this.mobs.get(msg.dst);
    if (!m) return;   // ไม่ใช่มอน (ผู้เล่นโดนตี)
    const prev = tw.hp.get(m.id) ?? m.maxHp;
    tw.hp.set(m.id, msg.hp);
    const src = this.dmgOwner(msg.src);
    const d = prev - msg.hp;
    if (!src || d <= 0) return;
    const cur = tw.dmg.get(src.userId);
    if (cur) cur.dmg += d; else tw.dmg.set(src.userId, { name: src.name, dmg: d });
  }
  /** ตารางดาเมจในห้อง เรียงมากไปน้อย (คนที่ออกไปแล้วยังอยู่ในตารางของรอบนี้) */
  private towerDmgList(): TowerDmgRow[] {
    return [...this.tower!.dmg.values()].map((v) => ({ name: v.name, dmg: Math.round(v.dmg) })).sort((a, b) => b.dmg - a.dmg);
  }
  /** ส่งตารางดาเมจให้ทุกคนในห้อง (เปลี่ยนแล้วเท่านั้น · ไม่ถี่กว่า TOWER_DMG_SEND_MS) */
  private towerDmgSend(now: number) {
    const tw = this.tower!;
    if (now - tw.dmgAt < TOWER_DMG_SEND_MS) return;
    const list = this.towerDmgList();
    const sig = list.map((r) => `${r.name}:${r.dmg}`).join("|");
    if (sig === tw.dmgSig) return;
    tw.dmgAt = now; tw.dmgSig = sig;
    this.broadcast({ t: "tower_dmg", list });
  }
  /** ตอบอันดับหอคอยของเซิร์ฟเวอร์ */
  private async towerRankSend(p: Player) {
    try {
      const r = await this.chatHub().towerRankTop(p.userId);
      this.send(p, { t: "tower_rank", list: r.list, me: r.me, resetAt: r.resetAt });
    } catch { this.send(p, { t: "notice", text: "โหลดอันดับไม่ได้ ลองใหม่อีกครั้ง" }); }
  }

  /** กด "กลับเมือง" ที่หน้าสรุปจบรอบ (หรือสลบอยู่): ออกจากห้องหอคอย */
  private towerLeave(p: Player, now: number) {
    if (!this.tower) return;
    if (p.dead || this.tower.endAt) this.towerSendOut(p, now);
  }

  /** เปิดกล่องหอคอยรุ่นแรก (เลิกใช้แล้ว เก็บไว้ให้ของที่ผู้เล่นได้ไปก่อนหน้านี้ใช้ได้): หักกล่อง 1 ใบ สุ่มของตามขั้น */
  private openBox(p: Player, item: string, n = 1) {
    if (p.dead || !(isTowerBox(item) || item === TOWER_LUCKY_BOX) || (p.inv.get(item) ?? 0) < 1) return;
    n = Math.max(1, Math.min(BOX_OPEN_MAX, n, p.inv.get(item) ?? 0));   // เปิดทีละหลายใบ (ผู้เล่นขอ 2026-10-28) ไม่เกินที่มี
    p.inv.set(item, (p.inv.get(item) ?? 0) - n);
    const all: { item: string; count: number }[] = [];
    for (let k = 0; k < n; k++) all.push(...(item === TOWER_LUCKY_BOX ? [rollTowerBox(Math.random)] : rollBox(towerBoxTier(item), Math.random)));
    const merged = new Map<string, number>();
    for (const d of all) if (ITEMS[d.item]) merged.set(d.item, (merged.get(d.item) ?? 0) + d.count);   // ของชนิดเดียวกันรวมเป็นบรรทัดเดียว
    const money = all.filter((d) => d.item === TOWER_BOX_MONEY).reduce((a, d) => a + d.count, 0), drops = [...merged].map(([it, count]) => ({ item: it, count }));   // กล่องสุ่มหอคอยออกเบี้ยได้
    if (money > 0) { p.money += money; econ("box_open", money); p.saved = null; this.send(p, { t: "stats", self: this.stats(p) }); }   // กล่องสุ่มหอคอย: 1 อย่างจาก TOWER_BOX_POOL
    for (const d of drops) this.give(p, d.item, d.count);
    this.send(p, { t: "inv", items: this.invOf(p) });
    this.send(p, { t: "box_open", item, money, got: drops.map((d) => ({ item: d.item, count: d.count })), ...(n > 1 ? { n } : {}) });   // ป๊อปอัพของที่สุ่มได้
    this.send(p, { t: "notice", text: `เปิด${ITEMS[item].name}${n > 1 ? ` ×${n}` : ""} ได้รับ ${[...(money > 0 ? [`เบี้ย ${money.toLocaleString("en-US")}`] : []), ...drops.map((d) => `${ITEMS[d.item].name} ×${d.count}`)].join(", ")}` });
    this.questInvChanged(p);
  }

  /** มอนตามโซนเกิดในแมพนี้ (spawns ในผัง) — มอนที่ไม่มีใน MOBS ข้าม */
  private spawnMobs() {
    let n = 0;
    for (const [type, z] of Object.entries(this.map.zones)) {
      const def = MOBS[type];
      if (!def) continue;
      const n0 = def.dummy || def.boss || def.bossFight || this.dungeon || this.tower || isWbMap(this.map.id) ? z.count : Math.round(z.count * mobCountMulOf(this.map.id));   // ดันเจี้ยน/หอคอย/บอสโลกไม่คูณ (ตรงกับ fieldDropMul ที่ไม่หารดรอป)   // มอนปกติ ×MOB_COUNT_MUL (บอส/หุ่นซ้อมคงเดิม · บางแมพไม่คูณ MOB_COUNT_MUL_MAP)
      const mul = n0 / Math.max(1, z.count);
      for (let i = 0; i < n0; i++) {
        let home: number | undefined, acc = 0;   // หลายกอง: แบ่งตามจำนวนของแต่ละกอง
        if (z.parts) { home = z.parts.length - 1; for (let k = 0; k < z.parts.length; k++) { acc += z.parts[k].count * mul; if (i < Math.round(acc)) { home = k; break; } } }
        const c = def.dummy ? (this.map.dummyCells[i] ?? this.randomCell(type)) : this.randomCell(type, home);
        const id = "m" + ++n, hp0 = this.pkBoss(type) ? Math.round(def.maxHp * PK_BOSS.hpMul) : def.maxHp;   // บอสแมพช่อง PK: เลือด x2
        this.mobs.set(id, {
          id, kind: "mob", type, name: def.name, home,
          x: c.x, y: c.y, hp: hp0, maxHp: hp0,
          moveMs: def.moveMs, path: [], nextStepAt: 0,
          alive: true, respawnAt: 0, nextWanderAt: Date.now() + Math.random() * 3000,
          aggro: null, aggroFrom: null, nextAttackAt: 0, chaseKey: null, elem: newElemState(), auraRefreshed: new Set(),
        });
      }
    }
  }

  private respawnMob(m: Mob, now: number) {
    this.clearMobElem(m);
    if (STATUS_EFFECTS_ENABLED) this.clearFx(m, true);
    const c = this.randomCell(m.type, m.home);
    m.x = c.x; m.y = c.y;
    m.hp = m.maxHp;
    m.regen = undefined;   // เกิดใหม่เลือดเต็ม: เริ่มจับเวลาฟื้นใหม่
    m.alive = true;
    m.path = [];
    m.nextWanderAt = now + 2000;
    this.broadcast({ t: "spawn", e: this.view(m) });
  }

  /** มอนเดินสุ่มระยะสั้น ๆ */
  private wander(m: Mob, now: number) {
    m.nextWanderAt = now + 2500 + Math.random() * 4000;
    if (this.map.zones[m.type] && !this.map.inZone(m.type, m.x, m.y)) {   // หลุดนอกเขต (ไล่ตามผู้เล่น/ผีออกไปไกล) = เดินกลับเข้าเขต ไม่ยืนค้างนอกเขตจนตาย
      const c = this.randomCell(m.type, m.home), path = pathTo(this.map, m.x, m.y, c.x, c.y);
      if (path && path.length) { this.setPath(m, path, now); return; }
    }
    for (let i = 0; i < 6; i++) {
      const x = m.x + Math.floor(Math.random() * 7) - 3;
      const y = m.y + Math.floor(Math.random() * 7) - 3;
      if ((x === m.x && y === m.y) || !this.map.isWalkable(x, y) || !this.map.inZone(m.type, x, y)) continue;
      const path = pathTo(this.map, m.x, m.y, x, y);
      if (path && path.length <= 8) { this.setPath(m, path, now); return; }
    }
  }

  private randomCell(zone?: string, part?: number): Cell {
    const z0 = zone ? this.map.zones[zone] : undefined, z = z0?.parts?.[part ?? Math.floor(Math.random() * z0.parts.length)] ?? z0;
    for (let i = 0; i < 2000; i++) {
      const x = z ? z.x0 + Math.floor(Math.random() * (z.x1 - z.x0 + 1)) : Math.floor(Math.random() * this.map.W);
      const y = z ? z.y0 + Math.floor(Math.random() * (z.y1 - z.y0 + 1)) : Math.floor(Math.random() * this.map.H);
      if (this.map.isWalkable(x, y) && cheb(x, y, this.map.spawn.x, this.map.spawn.y) > 4) return { x, y };
    }
    return { ...this.map.spawn }; // โซนไม่มีช่องเดินได้ (ผังผิด) กันวนไม่รู้จบ
  }

  // ---------- ส่งข้อมูล ----------

  // ---------- ธาตุ S2: ออร่า / คอมโบ / สถานะ ----------

  private elemView(m: Mob): { auras?: NonNullable<EntityState["auras"]>; status?: NonNullable<EntityState["status"]> } {
    const s = snapshotElem(m.elem, Date.now());
    return { auras: s.auras.length ? s.auras : undefined, status: s.status.length ? s.status : undefined };
  }

  private markElem(m: Mob, refreshed?: Element | null) {
    this.elemActive.add(m);
    this.auraDirty.add(m);
    if (refreshed) m.auraRefreshed.add(refreshed);
  }

  private clearMobElem(m: Mob) {
    clearElem(m.elem);
    m.auraRefreshed.clear();
    this.elemActive.delete(m);
    this.auraDirty.delete(m);
  }

  /** ผลึกศิลา: ผู้จุด + เพื่อนปาร์ตี้ในห้องนี้ที่อยู่ในรัศมี ได้โล่ % ของ MaxHP ตัวเอง (ไม่ซ้อน: เอาค่าที่มากกว่า + ต่อเวลา) · ผู้จุดคนเดิมทุก CRYSTALLIZE_CD_MS */
  private crystalShield(p: Player, now: number) {
    if (p.dead || now < (p.crystalCdAt ?? 0)) return;
    p.crystalCdAt = now + CRYSTALLIZE_CD_MS;
    const mates = p.party?.members ?? [];
    for (const q of this.players.values()) {
      if (q.dead || (q !== p && (!mates.includes(q.userId) || cheb(q.x, q.y, p.x, p.y) > CRYSTALLIZE_RADIUS))) continue;
      const amt = Math.max(1, Math.round(q.maxHp * CRYSTALLIZE_SHIELD_PCT)), cur = q.crystal && now < q.crystal.until ? q.crystal.amt : 0;
      q.crystal = { amt: Math.max(cur, amt), until: now + CRYSTALLIZE_SHIELD_MS };
    }
  }
  /** โล่ผลึกศิลาดูดซับดาเมจจากมอน/บอส (ไม่ใช้กับ PK) · คืนดาเมจที่เหลือ */
  private crystalIn(q: Player, dmg: number, now: number): number {
    const c = q.crystal;
    if (!c || dmg <= 0) return dmg;
    if (now >= c.until) { q.crystal = undefined; return dmg; }
    const take = Math.min(c.amt, dmg);
    c.amt -= take; if (c.amt <= 0) q.crystal = undefined;
    return dmg - take;
  }
  private sendStatus(m: Mob, kind: "frozen" | "burn" | "lava", remainMs: number) {
    this.broadcast({ t: "status", id: m.id, kind, remainMs });
  }

  /** ตีโดนจริง: ติด/ต่อออร่า + จุดคอมโบ (เปลี่ยนสถานะทันที) · คืนฟังก์ชันส่งข้อความ combo/status/ผลข้างเคียง ให้เรียกหลังข้อความ hit */
  private elemCommit(p: Player, m: Mob, plan: HitPlan, ctx: HitCtx, dmg: number, now: number): (() => void) | null {
    const r = commitHit(m.elem, plan, ctx, p.id);
    if (r.burn && WB_MOBS.includes(m.type)) { m.elem.burnUntil = 0; m.elem.burnTickAt = 0; m.elem.burnBy = null; r.burn = false; }   // บอสโลกไม่โดนไหม้ (ผู้ใช้สั่ง 2026-10-23: ไหม้ 0.3% ของเลือดสูงสุด/วิ = 4.5 ล้าน/วิ ใครจุดก็ได้ดาเมจก้อนใหญ่)
    if (r.auraChanged) this.markElem(m, r.refreshed);   // ไร้ธาตุ = ไม่เปลี่ยนอะไร ไม่ส่งข้อความ aura
    if (!r.combo && !r.freeze && !r.burn && !r.lava && !r.blast && !r.crystallizePending) return null;
    return () => {
      if (r.combo) {
        const cm: ServerMsg = { t: "combo", id: m.id, kind: r.combo.kind, a: r.combo.a, b: r.combo.b, mul: r.combo.mul, magicBonus: r.combo.magicBonus, by: p.id };
        if (WB_MOBS.includes(m.type)) this.send(p, cm); else this.broadcast(cm);   // บอสโลก: ส่งเฉพาะคนจุดคอมโบ (คนอื่นไม่แสดงป้ายคอมโบอยู่แล้ว · คน 60–75 คนตีพร้อมกัน = ข้อความ combo ~9 MB/นาที · ตรวจ 2026-10-25)
      }
      if (r.freeze) {
        if (m.path.length) this.setPath(m, [], now);
        m.chaseKey = null;
        m.nextAttackAt = Math.max(m.nextAttackAt, m.elem.frozenUntil);
        this.sendStatus(m, "frozen", FREEZE_MS);
      }
      if (r.burn) this.sendStatus(m, "burn", BURN_MS);
      if (r.lava) this.sendStatus(m, "lava", BURN_MS);
      if (r.wildfireRadius > 0) {   // ไฟลามทุ่ง: มอนทุกตัวรอบเป้าหมาย (ระยะ cheb ≤ 2) ไหม้ 5 วินาที
        for (const o of [...this.mobs.values()]) {
          if (o === m || !o.alive || cheb(o.x, o.y, m.x, m.y) > WILDFIRE_RADIUS || WB_MOBS.includes(o.type) || this.botSkips(p, o) || this.bossLocked(p, o, now)) continue;   // บอสยังไม่เริ่ม/ซ่อนตัว + ชนิดที่บอทไม่ได้เลือก = ไม่ลาม (เหมือนทางดาเมจอื่น ตรวจบั๊ก 2026-11-15)
          startBurn(o.elem, now, p.id); this.markElem(o); this.sendStatus(o, "burn", BURN_MS);
        }
      }
      if (r.blast) {   // สุริยุปราคา: ระเบิดใส่มอนตัวอื่นรัศมี 2 ช่อง เท่าดาเมจก่อนคูณคอมโบ (ไม่ทิ้งออร่า ไม่จุดคอมโบต่อ)
        const base = Math.max(1, Math.round(dmg / plan.comboMul));
        for (const o of [...this.mobs.values()]) {
          if (o === m || !o.alive || cheb(o.x, o.y, m.x, m.y) > ECLIPSE_BLAST_RADIUS || this.botSkips(p, o) || this.bossLocked(p, o, now)) continue;   // บอสยังไม่เริ่ม/ซ่อนตัว + ชนิดที่บอทไม่ได้เลือก = ไม่โดน (ตรวจบั๊ก 2026-11-15)
          this.markHit(o, p); o.hp = Math.max(0, o.hp - base);
          this.broadcast({ t: "hit", src: p.id, dst: o.id, dmg: base, crit: false, miss: false, hp: o.hp, ...elementFields(ctx.element, 0) });
          if (o.hp === 0) this.killMob(o, p, now);
        }
      }
      if (r.crystallizePending) this.crystalShield(p, now);   // ผลึกศิลา: โล่ปาร์ตี้ (ผู้ใช้สั่ง 2026-11-16)
    };
  }

  /** ตรวจหมดอายุ/ไหม้ต่อวินาที ใน tick เดียวของแมพ (เฉพาะมอนที่ยังมีสถานะ) */
  private tickElements(now: number) {
    if (!this.elemActive.size) return;
    for (const m of [...this.elemActive]) {
      if (!m.alive) { this.clearMobElem(m); continue; }
      const by = m.elem.burnBy;
      const t = tickElem(m.elem, now, m.maxHp, !!MOBS[m.type].boss);
      if (t.auraExpired) this.auraDirty.add(m);
      if (t.frozenEnded) this.sendStatus(m, "frozen", 0);
      if (t.lavaEnded) this.sendStatus(m, "lava", 0);
      for (const d of WB_MOBS.includes(m.type) ? [] : t.burnDamage) {   // บอสโลกไม่โดนไหม้ (กันหลุด)
        if (!m.alive) break;
        m.hp = Math.max(0, m.hp - d);
        this.broadcast({ t: "hit", src: by ?? m.id, dst: m.id, dmg: d, crit: false, hp: m.hp, element: "fire", tick: true });   // ดาเมจไหม้ไม่ทิ้งออร่า ไม่จุดคอมโบ
        if (m.hp === 0) {
          const killer = by ? this.players.get(by) : undefined;
          if (killer) this.killMob(m, killer, now); else this.silentKill(m, now);
        }
      }
      if (t.burnEnded && m.alive) this.sendStatus(m, "burn", 0);
      if (m.alive && !isElemActive(m.elem)) this.elemActive.delete(m);
    }
  }

  /** ส่งข้อความ aura (ทั้งรายการ) ของมอนที่ออร่าเปลี่ยน รอบเดียวต่อมอนต่อ tick · บอสโลกไม่เกินทุก WB_AURA_GAP_MS */
  private flushAuras(now: number) {
    if (!this.auraDirty.size) return;
    for (const m of [...this.auraDirty]) {
      if (!m.alive) { this.auraDirty.delete(m); continue; }
      if (WB_MOBS.includes(m.type) && now - (m.auraSentAt ?? 0) < WB_AURA_GAP_MS) continue;   // บอสโลก: ไม่เกินทุก WB_AURA_GAP_MS (ค้างไว้ส่งรอบหน้า · เดิมทุก tick × ทุกคน ~9 MB/นาที)
      const s = snapshotElem(m.elem, now);
      this.broadcast({ t: "aura", id: m.id, auras: s.auras.map((a) => (m.auraRefreshed.has(a.element) ? { ...a, refreshed: true } : a)) });
      m.auraRefreshed.clear(); m.auraSentAt = now;
      this.auraDirty.delete(m);
    }
  }

  /** มอนตายจากไหม้ตอนผู้จุดออกจากแมพไปแล้ว: ตายเฉย ๆ ไม่มี EXP/ของดรอป */
  /** ล้างสถานะการต่อสู้ของบอส (ร่าย/คูลดาวน์/วนท่า/คลั่ง/เรียกพล) + ลูกน้องที่เรียกไว้หายไป · ใช้ตอนตาย (killMob/silentKill) และตอนเลิกสู้แล้วฟื้นเต็ม */
  private resetMobFight(m: Mob) {
    m.cast = undefined; m.skillFirstAt = undefined; m.skillAt = undefined; m.rage = undefined; m.loopIdx = undefined;
    m.summoned = undefined; m.summonAt = undefined; m.summonPts = undefined; m.strikeAt = undefined;
    if (this.strikes.length) this.strikes = this.strikes.filter((x) => x.mob !== m.id);
    if (this.stabs.length) this.stabs = this.stabs.filter((x) => x.mob !== m.id);
    if (this.tornados.length) { this.tornados = this.tornados.filter((x) => x.mob !== m.id); this.broadcast({ t: "mob_skill", id: m.id, skill: "tornado_end", name: "", anim: "", x: m.x, y: m.y, radius: 0, windupMs: 0, animMs: 0 }); }
    m.windAt = undefined; m.windTurnAt = undefined; m.windDir = undefined;
    if (this.statues.length) for (const s of this.statues.filter((x) => x.mob === m.id)) this.statueEnd(s, 0, Date.now());   // บอสตาย/รีเซ็ต: ปล่อยรูปปั้น ไม่มีดาเมจ
    m.blinkUntil = undefined;
    if (this.burnZones.length) this.burnZones = this.burnZones.filter((x) => x.mob !== m.id);
    this.endRush(m, Date.now());
    if (m.minionIds) { for (const id of m.minionIds) { const x = this.mobs.get(id); if (x) this.minionDie(x); } m.minionIds = undefined; }
  }
  /** เวลาเกิดใหม่หลังตาย: หอคอย/ดันเจี้ยน/บอสโลก = ไม่เกิด · บอส = respawnMs ของตัวเอง (ช่อง PK ไม่น้อยกว่า PK_BOSS) · มอนปกติ = MOB_RESPAWN_MS */
  private mobRespawnAt(m: Mob, now: number): number {
    return this.tower || this.dungeon || isWbMap(this.map.id) ? Infinity : now + (MOBS[m.type]?.boss ? (this.pkBoss(m.type) ? Math.max(PK_BOSS.respawnMs, MOBS[m.type]?.respawnMs ?? 0) : MOBS[m.type]?.respawnMs ?? BOSS_RESPAWN_MS) : MOB_RESPAWN_MS);   // บอสในแมพรอ 1 นาที   // หอคอย: ไม่เกิดใหม่ (เคลียร์ทั้งชั้นแล้วขึ้นชั้นถัดไป)
  }
  private silentKill(m: Mob, now: number) {
    if (this.gs) {   // ห้องศึก: ทหารยามตายจากไหม้/พิษ = นับฆ่าให้ฝ่ายบุก + เกิดใหม่ตามเวลา · สิ่งก่อสร้างไม่ตายเงียบ (เลือดตาม GsSim)
      if (m.type === GS_GUARD.mob) { this.gsGuardDown(m, null, this.gs.pass.red.name, now); return; }
      const k = (Object.keys(GS_STRUCT_ID) as GsStructKey[]).find((x) => GS_STRUCT_ID[x] === m.id);
      if (k) { m.hp = Math.max(1, this.gs.structHp(k)); this.broadcast({ t: "mob_hp", id: m.id, hp: m.hp }); return; }
    }
    if (MOBS[m.type]?.bossFight || this.dungeon || this.tower) { m.hp = Math.max(1, m.hp); this.broadcast({ t: "mob_hp", id: m.id, hp: m.hp }); return; }   // ไหม้/พิษหลังคนตีออกไปแล้ว: บอส/ดันเจี้ยน/หอคอยไม่ตายเงียบ (ข้ามชนะ/เปลี่ยนร่าง/เคลียร์ชั้น) · เหลือ 1 ให้คนที่อยู่ตีปิด
    this.clearMobElem(m);
    if (STATUS_EFFECTS_ENABLED) this.clearFx(m, true);
    if (MOBS[m.type]?.minion) { this.minionDie(m); return; }   // ลูกน้องบอส (พลยักษ์): หายไป ไม่เกิดใหม่
    m.alive = false; m.path = [];   // ก่อน resetMobFight (เลิกพุ่งชนไม่ส่ง move ก่อนตาย)
    this.resetMobFight(m);   // บอสตายจากพิษ/ไหม้หลังคนตีออกไป: ล้างสถานะ + ลูกน้องหายเหมือนตายปกติ
    m.aggro = null; m.aggroFrom = null; m.chaseKey = null;
    m.respawnAt = this.mobRespawnAt(m, now);   // เดิม MOB_RESPAWN_MS ทุกตัว (บอสเกิดเร็วกว่าที่ตั้ง)
    this.broadcast({ t: "die", id: m.id });
  }

  private view(e: Entity): EntityState {
    return {
      id: e.id, kind: e.kind, name: e.name,
      x: e.x, y: e.y, hp: e.hp, maxHp: e.maxHp,
      moveMs: e.moveMs, path: e.path,
      mobType: e.kind === "mob" ? e.type : undefined,
      look: e.kind === "player" ? e.look : undefined,
      vip: e.kind === "player" && e.vipOn ? true : undefined,
      gtag: e.kind === "player" && e.gTag ? e.gTag : undefined,
      np: e.kind === "player" ? e.npKind : undefined,
      wing: e.kind === "player" ? e.wingKind : undefined,
      wskin: e.kind === "player" ? e.wskinKind : undefined,
      costume: e.kind === "player" ? e.costumeKind : undefined,
      mount: e.kind === "player" && e.riding ? this.rideSkin(e as Player) : undefined,
      pet: PET_ENABLED && e.kind === "player" && e.pet ? e.pet : undefined,
      petName: PET_ENABLED && e.kind === "player" && e.pet && e.petName ? e.petName : undefined,   // สัตว์เลี้ยง (ไม่มี = ไม่ส่ง)
      cls: CLASS_ACTIVE && e.kind === "player" && e.cls ? e.cls : undefined,   // อาชีพ (ผู้เล่นคนอื่นเห็นสไปรต์รายอาชีพ) · สวิตช์ปิด = ไม่ส่ง
      ttl: e.kind === "player" ? this.achs.titleOf(e) : undefined,   // ฉายาที่ใส่ (ทุกคนเห็นเหนือชื่อ)
      rb: e.kind === "player" && rebirthOf(e.quests) ? rebirthOf(e.quests) : undefined,   // จุติ: ตราดอกบัว + ออร่า
      dead: e.kind === "player" && e.dead ? true : undefined,
      element: e.kind === "mob" ? asElement(MOBS[e.type]?.element) ?? undefined : undefined,   // ธาตุมอน (ไร้ธาตุ/ไม่รู้จัก = ไม่ส่ง)
      ...(e.kind === "mob" && isElemActive(e.elem) ? this.elemView(e) : {}),   // ออร่า/สถานะปัจจุบัน (หน้าจอวาดถูกตั้งแต่เฟรมแรก)
      ...(STATUS_EFFECTS_ENABLED && e.fx && e.fx.length ? { fx: wireOfStatus(e.fx, Date.now(), skillNameOf, this.fxWireOpts(e)) } : {}),   // บัฟ/ดีบัฟ (B2)
    };
  }

  private snapshot(): EntityState[] {
    const list: EntityState[] = [];
    for (const p of this.players.values()) list.push(this.view(p));
    for (const m of this.mobs.values()) if (m.alive) list.push(this.view(m));
    for (const sm of this.summons.values()) list.push(this.summonView(sm));
    if (this.ambient?.size) list.push(...this.ambient.views());
    return list;
  }

  /** ห้องนี้มีตัวละครประกอบฉากได้ไหม: ช่อง 1 แมพปกติในตาราง · ไม่ใช่ดันเจี้ยน/หอคอย/ดวล/แมพนัว/บอสโลก/ช่อง PK */
  private ambientEligible(): boolean {
    return AMBIENT_BOTS_ENABLED && this.channel === AMBIENT_CHANNEL && !isPkChannel(this.channel) && !this.dungeon && !this.tower && !this.rk && !this.gs && !this.arena && !isWbMap(this.map.id) && ambientSpecsFor(this.map.id).length > 0;
  }
  private ambientWake() {
    if (!this.ambient) {
      if (!this.ambientEligible()) return;
      this.ambient = new AmbientCrowd({
        map: this.map,
        broadcast: (msg) => this.broadcast(msg),
        mobs: () => this.mobs.values(),
        hasPlayers: () => this.players.size > 0,
        takenNames: async (names) => {   // ชื่อตัวละครจริงที่ชน (คอลัมน์ name เป็น NOCASE) · ทีละ 50 ชื่อ (D1 จำกัดตัวแปร 100)
          const out = new Set<string>();
          for (let i = 0; i < names.length; i += 50) {
            const part = names.slice(i, i + 50);
            const q = part.map(() => "?").join(",");
            const r = await this.env.DB.prepare(`SELECT name FROM characters WHERE name IN (${q})`).bind(...part).all<{ name: string }>();
            for (const x of r.results ?? []) out.add(String(x.name).toLowerCase());
            try { const v = await this.env.DB.prepare(`SELECT name FROM char_vault WHERE name IN (${q})`).bind(...part).all<{ name: string }>(); for (const x of v.results ?? []) out.add(String(x.name).toLowerCase()); } catch { /* ยังไม่มีตาราง char_vault */ }   // ตัวละครในคลังสลับตัวก็นับเป็นชื่อจริง (ตรวจบัค 2026-12-03)
          }
          return out;
        },
      }, ambientSpecsFor(this.map.id));
    }
    this.ambient.wake();
  }

  // ---------- ตีบวกอุปกรณ์ (ตรรกะอยู่ที่ shared/enhanceConfig.ts planEnhance · ตัดสินที่ server เท่านั้น) ----------
  /** เลขสุ่ม [0,100) จาก crypto ของ server (เทสต์แทนค่าได้) */
  private rollPct = (): number => { const a = new Uint32Array(1); crypto.getRandomValues(a); return (a[0] / 4294967296) * 100; };

  /**
   * ตีบวก: ตรวจ+หัก+สุ่ม+อัปเดตหน่วยความจำแบบซิงโครนัส (ไม่มี await คั่น) แล้ว await บันทึก D1 ด้วย batch เดียว (ระดับ+เงิน+inventory) ก่อนส่งผล
   * บันทึกล้ม → ย้อนหน่วยความจำ (บวกคืนของที่หัก ตั้งระดับเดิม) แล้วส่ง enhance_error · reqId ซ้ำ = ส่งผลเดิมซ้ำ ไม่ทำใหม่
   */
  private async enhance(p: Player, msg: { reqId?: unknown; inst?: unknown; luck?: unknown; protect?: unknown }, now: number) {
    const reqId = typeof msg.reqId === "string" && msg.reqId.length >= 1 && msg.reqId.length <= 64 ? msg.reqId : null;
    const err = (code: EnhanceErrorCode) => this.send(p, { t: "enhance_error", reqId: reqId ?? "", code });
    if (reqId === null) { err("BAD_REQUEST"); return; }
    const done = (p.enhDone ??= new Map());
    const prev = done.get(reqId);
    if (prev) { this.send(p, prev); return; }          // คำขอซ้ำ (กดรัว/ส่งซ้ำ): ผลเดิม ไม่หักซ้ำ
    if (p.enhBusy) { if (p.enhBusy !== reqId) err("BUSY"); return; }
    if (now - (p.enhAt ?? 0) < ENHANCE_MIN_GAP_MS) { err("RATE_LIMITED"); return; }
    p.enhAt = now;
    const inst = typeof msg.inst === "string" ? p.items.find((i) => i.id === msg.inst) : undefined;
    if (!inst) { err("NOT_FOUND"); return; }            // ไม่ใช่ของผู้เล่นคนนี้ = หาไม่เจอ
    if (ITEMS[inst.item]?.bound && !ITEMS[inst.item]?.packBound) { this.send(p, { t: "notice", text: BOUND_TEXT }); err("NOT_FOUND"); return; }   // Siam Pack ตีบวกต่อได้   // ชุดมือใหม่ T0: ตีบวกไม่ได้ (มากับ +5)
    if (isTplus(inst.item)) { this.send(p, { t: "notice", text: TPLUS_AT_NORMAL_TEXT }); err("BAD_REQUEST"); return; }   // ของ T+ ตีที่ยักษ์ช่างทองเท่านั้น
    const def = EQUIP[inst.item];
    const luckItem = ENH.luckCharm, protectItem = ENH.protectCharm;
    const k = inst.enhance;
    const plan = planEnhance({
      item: inst.item, slot: def?.slot ?? "", level: k, money: p.money, q: inst.roll?.q ?? 0, vip: this.isVip(p, now),
      matHave: { [ENH.matItem.A]: p.inv.get(ENH.matItem.A) ?? 0, [ENH.matItem.B]: p.inv.get(ENH.matItem.B) ?? 0 }, luckHave: (p.inv.get(luckItem) ?? 0) + (p.inv.get(`${luckItem}_cb`) ?? 0), protectHave: (p.inv.get(protectItem) ?? 0) + (p.inv.get(`${protectItem}_cb`) ?? 0),
      luck: msg.luck === true, protect: msg.protect === true,
    }, this.rollPct());
    if (!plan.ok) { err(plan.code); return; }
    // ---- หักและอัปเดตหน่วยความจำ (ซิงโครนัส) ----
    const sp = plan.spent;
    const take = (item: string, n: number) => { if (n > 0) p.inv.set(item, (p.inv.get(item) ?? 0) - n); };
    const cbFirst = (item: string, n: number): [string, number][] => { const c = Math.min(n, p.inv.get(`${item}_cb`) ?? 0); return [[`${item}_cb`, c], [item, n - c]]; };   // ยันต์ผูกตัวละคร (รางวัลรายวัน) ใช้ก่อน
    const charms = [...cbFirst(luckItem, sp.luck), ...cbFirst(protectItem, sp.protect)].filter(([, n]) => n > 0);
    p.money -= sp.money; econ("enhance", -sp.money); for (const m of sp.mats) take(m.item, m.count); for (const [it, n] of charms) take(it, n);
    inst.enhance = plan.to;
    p.enhBusy = reqId;
    const touched = [...new Set([...sp.mats.map((m) => m.item), ...charms.map(([it]) => it)])];
    try {
      const db = this.env.DB as unknown as D1Like;
      const inv = db.prepare("INSERT INTO inventory (user_id, item, count) VALUES (?, ?, ?) ON CONFLICT (user_id, item) DO UPDATE SET count = excluded.count");
      await this.env.DB.batch([
        enhanceStatement(db, p.userId, inst.id, plan.to),
        db.prepare("UPDATE characters SET money = ? WHERE user_id = ?").bind(p.money, p.userId),
        ...touched.map((item) => inv.bind(p.userId, item, p.inv.get(item) ?? 0)),
      ] as unknown as D1PreparedStatement[]);
    } catch (e) {
      console.error("enhance save failed", e);
      // ย้อนกลับ: บวกคืนของที่หัก ตั้งระดับเดิม (ไม่ทับสถานะอื่นที่เปลี่ยนระหว่างรอ)
      p.money += sp.money; econ("enhance", sp.money);
      const back = (item: string, n: number) => { if (n > 0) p.inv.set(item, (p.inv.get(item) ?? 0) + n); };
      for (const m of sp.mats) back(m.item, m.count); for (const [it, n] of charms) back(it, n);
      inst.enhance = plan.from;
      p.enhBusy = null;
      err("SAVE_FAILED");   // ย้อนกลับครบแล้ว ของไม่เสีย (แยกจาก BUSY = กำลังทำรายการก่อนหน้าอยู่)
      return;
    }
    p.enhBusy = null;
    const result: ServerMsg = { t: "enhance_result", reqId, inst: inst.id, from: plan.from, to: plan.to, outcome: plan.outcome, spent: sp };
    done.set(reqId, result);
    if (done.size > ENHANCE_MEMORY) done.delete(done.keys().next().value!);
    this.send(p, result);
    this.achs.enhance(p, plan.outcome === "success", sp.luck > 0 || sp.protect > 0, now);   // ความสำเร็จ: ตีบวก
    this.dailyCount(p, "enh", 1, now);   // เควสประจำวัน: ตีบวก (สำเร็จหรือไม่ก็นับ)
    this.loyCount(p, "enh", 1, now);   // ภารกิจลอยกระทง: ตีบวก (สำเร็จหรือไม่ก็นับ)
    this.spass.count(p, "enh", 1, now);   // Siam Pass: ตีบวก (สำเร็จหรือไม่ก็นับ)
    if (plan.outcome === "success") this.spass.count(p, "enhok", 1, now);   // Siam Pass ฤดู 2: ตีบวกสำเร็จ
    this.dailyCount(p, "forge", 1, now);   // เควสประจำวัน "ฝึกตีบวก" (เดิมหลอม · ผู้ใช้สั่ง 2026-10-22)
    if (this.hwOn(now)) {   // ภารกิจฮาโลวีน "ตีบวก 50 ครั้ง" (สำเร็จหรือไม่ก็นับ)
      const hst = (p.quests.hw ??= { pts: 0 }), ms = hwMsToday(hst, now);
      if ((ms.enh ?? 0) < 50) hst.ms = { ...ms, enh: (ms.enh ?? 0) + 1 };
    }
    if (plan.outcome === "success" && plan.to >= ENHANCE_ANNOUNCE_MIN && this.env.CHAT_HUB && !ENHANCE_ANNOUNCE_MUTE.has(p.userId)) {   // ตีบวกสำเร็จ +8 ขึ้นไป (ENHANCE_ANNOUNCE_MIN): ประกาศทั่วโลก
      void this.chatHub().announce(`🎉 ${p.name} ตีบวกสำเร็จ [#1]!`, plan.to, [this.itemSnapOf(inst.item, inst)]).catch(() => {});   // ชื่อของเป็นลิงก์ (สีตามคุณภาพ · ชี้/กดดูรายละเอียด · ผู้ใช้สั่ง 2026-10-30)
    }
    if (inst.slot) this.gearChanged(p);                 // สวมอยู่: คิดค่าสถานะใหม่ (ส่ง inv + stats)
    else { this.send(p, { t: "inv", items: this.invOf(p) }); this.send(p, { t: "stats", self: this.stats(p) }); }
  }

  /**
   * ม้วนคาถาธาตุ: ใส่ธาตุให้อาวุธ (สำเร็จเสมอ ใช้ 1 ใบ) · ใช้เครื่องสถานะเดียวกับตีบวก: enhBusy/enhAt/enhDone ร่วมกัน (ไม่ซ้อนกับตีบวก rate limit ตัวเดียว)
   * ตรวจ+หัก+ตั้งธาตุแบบซิงโครนัส แล้ว await บันทึก D1 (element + inventory) ก่อนตอบ · ล้ม → ย้อนกลับแล้วส่ง SAVE_FAILED · reqId ซ้ำ = ผลเดิม ไม่หักซ้ำ
   */
  private async applyElement(p: Player, msg: { reqId?: unknown; inst?: unknown; scroll?: unknown; confirmReplace?: unknown }, now: number) {
    const reqId = typeof msg.reqId === "string" && msg.reqId.length >= 1 && msg.reqId.length <= 64 ? msg.reqId : null;
    const err = (code: ElementErrorCode) => this.send(p, { t: "apply_element_error", reqId: reqId ?? "", code });
    if (reqId === null) { err("BAD_REQUEST"); return; }
    const done = (p.enhDone ??= new Map());
    const prev = done.get(reqId);
    if (prev) { this.send(p, prev); return; }
    if (p.enhBusy) { if (p.enhBusy !== reqId) err("BUSY"); return; }
    if (now - (p.enhAt ?? 0) < ENHANCE_MIN_GAP_MS) { err("RATE_LIMITED"); return; }
    p.enhAt = now;
    const inst = typeof msg.inst === "string" ? p.items.find((i) => i.id === msg.inst) : undefined;
    if (!inst) { err("NOT_FOUND"); return; }
    const scroll = typeof msg.scroll === "string" ? msg.scroll : "";
    const plan = planApplyElement({
      weapon: EQUIP[inst.item]?.slot === "weapon", current: asElement(inst.element), scrollElement: asElement(ITEMS[scroll]?.scroll),
      scrollHave: p.inv.get(scroll) ?? 0, confirmReplace: msg.confirmReplace === true,
    });
    if (!plan.ok) { err(plan.code); return; }
    // ---- หักและอัปเดตหน่วยความจำ (ซิงโครนัส) ----
    p.inv.set(scroll, (p.inv.get(scroll) ?? 0) - 1);
    inst.element = plan.to;
    p.enhBusy = reqId;
    try {
      const db = this.env.DB as unknown as D1Like;
      await this.env.DB.batch([
        elementStatement(db, p.userId, inst.id, plan.to),
        db.prepare("INSERT INTO inventory (user_id, item, count) VALUES (?, ?, ?) ON CONFLICT (user_id, item) DO UPDATE SET count = excluded.count").bind(p.userId, scroll, p.inv.get(scroll) ?? 0),
      ] as unknown as D1PreparedStatement[]);
    } catch (e) {
      console.error("apply_element save failed", e);
      p.inv.set(scroll, (p.inv.get(scroll) ?? 0) + 1);   // บวกคืนม้วนคาถา ตั้งธาตุเดิม (ไม่ทับสถานะอื่นที่เปลี่ยนระหว่างรอ)
      inst.element = plan.from;
      p.enhBusy = null;
      err("SAVE_FAILED");
      return;
    }
    p.enhBusy = null;
    const result: ServerMsg = { t: "apply_element_result", reqId, inst: inst.id, from: plan.from, to: plan.to, scroll };
    done.set(reqId, result);
    if (done.size > ENHANCE_MEMORY) done.delete(done.keys().next().value!);
    this.send(p, result);
    this.achs.element(p, plan.to);   // ความสำเร็จ: ใส่ธาตุ
    if (inst.slot) this.gearChanged(p);
    else { this.send(p, { t: "inv", items: this.invOf(p) }); this.send(p, { t: "stats", self: this.stats(p) }); }
  }

  /** ถอดธาตุอาวุธ (แพ็ก blacksmith v2 · shared/unelementConfig.ts): เบี้ย (+ ยันต์ถอดธาตุ ถ้าเก็บคัมภีร์ → ได้ม้วนคาถาธาตุเดิมคืน) · บันทึกก่อนเปลี่ยนในหน่วยความจำ */
  private async unelement(p: Player, msg: { reqId?: unknown; inst?: unknown; keep?: unknown }) {
    const reqId = String(msg.reqId ?? "").slice(0, 40);
    const err = (code: UnelemErrorCode) => this.send(p, { t: "unelem_error", reqId, code });
    if (!this.env.DB) { err("DISABLED"); return; }
    if (p.dead || p.enhBusy || this.forgeBusy.has(p.userId) || p.shopBusy) { err("BUSY"); return; }
    const inst = typeof msg.inst === "string" ? p.items.find((i) => i.id === msg.inst) : undefined;
    if (!inst) { err("NOT_FOUND"); return; }
    const keep = msg.keep === true;
    const plan = planUnelement({ weapon: EQUIP[inst.item]?.slot === "weapon", element: inst.element, keep, money: p.money, yantraHave: pooledCount(UNELEM_ITEM, this.invCount(p)) });
    if (!plan.ok) { err(plan.code); return; }
    const yUse = plan.yantra ? pooledSplit(UNELEM_ITEM, plan.yantra, this.invCount(p)) : [];   // แบบผูกตัวละครก่อน
    const money = p.money - plan.cost, sLeft = plan.scroll ? (p.inv.get(plan.scroll) ?? 0) + 1 : 0;
    this.forgeBusy.add(p.userId); p.shopBusy = "forge";
    try {
      const db = this.env.DB as unknown as D1Like;
      await this.env.DB.batch([
        elementStatement(db, p.userId, inst.id, null),
        db.prepare("UPDATE characters SET money = ? WHERE user_id = ?").bind(money, p.userId),
        ...yUse.map(([it, n]) => db.prepare(UPSERT_STACK_SQL).bind(p.userId, it, (p.inv.get(it) ?? 0) - n)),
        ...(plan.scroll ? [db.prepare(UPSERT_STACK_SQL).bind(p.userId, plan.scroll, sLeft)] : []),
      ] as unknown as D1PreparedStatement[]);
    } catch (e) { console.error("unelement save failed", e); err("SAVE_FAILED"); return; }
    finally { this.forgeBusy.delete(p.userId); if (p.shopBusy === "forge") p.shopBusy = null; }
    if (this.players.get(p.id) !== p || !p.items.includes(inst)) return;
    inst.element = null; p.money -= plan.cost; econ("unelement", -plan.cost);
    for (const [it, n] of yUse) p.inv.set(it, Math.max(0, (p.inv.get(it) ?? 0) - n));
    if (plan.scroll) this.give(p, plan.scroll, 1);
    if (inst.slot) this.gearChanged(p);
    else { this.send(p, { t: "inv", items: this.invOf(p) }); this.send(p, { t: "stats", self: this.stats(p) }); }
    this.send(p, { t: "unelem_result", reqId, inst: inst.id, from: plan.from, keep, scroll: plan.scroll, cost: plan.cost });
    this.questInvChanged(p);
  }

  // ---------- กระเป๋า/อุปกรณ์ (item-instance): ของซ้อนกองใช้ p.inv · อุปกรณ์ (kind "equip") ใช้ p.items ----------
  /** จำนวนที่มี (อุปกรณ์นับเฉพาะในกระเป๋า ไม่นับที่สวม) */
  private have(p: Player, item: string): number {
    return isGear(item) ? bagCounts(p.items).get(item) ?? 0 : p.inv.get(item) ?? 0;
  }
  /** เพิ่มของเข้ากระเป๋า (อุปกรณ์ = สร้าง instance +0 ต่อชิ้น) */
  // ---------- ร้านทอง ----------
  private mallErr(p: Player, reqId: string, code: string) { this.send(p, { t: "mall_error", reqId, code }); }
  private mallStateMsg(p: Player, row: NonNullable<Awaited<ReturnType<typeof loadMall>>>): ServerMsg {
    return { t: "mall_state", ready: true, gold: row.gold, counts: row.counts, cardUntil: p.mall?.cardUntil ?? row.cardUntil, boostMs: (p.mall?.boostMs ?? row.boostMs) + Math.max(0, (p.quests.expPassUntil ?? 0) - Date.now()) };   // + บัตรรายวันที่เหลือ (ป้ายนับถอยหลัง)
  }
  /** เข้าเกม: โหลดสถานะร้านทอง + ของขวัญรายวัน (บัตรรายเดือนยังไม่หมดอายุ · วันละครั้งตามเวลาไทย) */
  private async mallWelcome(p: Player): Promise<void> {
    if (!MALL_ENABLED || !this.env.DB) return;
    try {
      const row = await loadMall(this.env.DB as unknown as PDb, p.userId, await this.ownerKey(p));
      if (!row || !this.players.has(p.id)) return;
      const now = Date.now();
      const owned = WINGS.filter((w) => (row.counts[w.product] ?? 0) > 0 && !(p.quests.wingBook ?? []).includes(w.kind));   // ปีกที่เก็บเข้าสมุดแล้ว = ไม่คืนเข้ากระเป๋า   // ปีกที่ซื้อไว้ (ทั้งบัญชี): ให้ไอเท็มเข้ากระเป๋าถ้ายังไม่มี
      const ownedSkins = WEAPON_SKINS.filter((w) => (row.counts[w.product] ?? 0) > 0);   // สกินอาวุธ: เหมือนปีก
      const ownedCos = COSTUMES.filter((c) => (row.counts[c.product] ?? 0) > 0);   // สกินชุด: เหมือนปีก
      const ownedNp = NAMEPLATES.filter((n) => (row.counts[n.product] ?? 0) > 0);   // กรอบชื่อ: เหมือนปีก
      let invChanged = false;
      for (const w of [...owned, ...ownedSkins, ...ownedNp, ...ownedCos]) if ((p.inv.get(w.item) ?? 0) < 1) { this.give(p, w.item, 1); invChanged = true; }
      // ปีกกาชาที่ไม่มีบันทึกการได้มาใน mall_log (ถูกถอดสิทธิ์โดยแอดมิน) = เอาออกจากกระเป๋าตอนเข้าเกม (ผู้ใช้สั่ง 2026-10-22 · ลบที่ฐานขณะผู้เล่นออนไลน์แล้วปีกถูกบันทึกกลับ)
      for (const w of GACHA_WINGS) if ((row.counts[w.product] ?? 0) < 1 && (p.inv.get(w.item) ?? 0) > 0) {
        p.inv.set(w.item, 0); invChanged = true; p.saved = null;
        await this.env.DB.prepare(UPSERT_STACK_SQL).bind(p.userId, w.item, 0).run();
        if (p.quests.wingSel === w.kind) p.quests.wingSel = "off";
        console.info("[wing-revoke]", p.name, w.kind);
      }
      // ของที่ความเป็นเจ้าของ = มีไอเทมในกระเป๋า (ปีก/สกิน/กรอบชื่อฮาโลวีน · ปีกบอสโลก) ไม่มีใน mall_log: ใส่คืนเฉพาะแบบที่เลือกไว้ (เดิมย้ายแมพแล้วหลุด · ผู้เล่นแจ้ง 2026-10-25)
      const inBag = <T extends { kind: string; item: string }>(list: readonly T[], sel: string | undefined) => (sel && sel !== "off" ? list.find((x) => x.kind === sel && ((p.inv.get(x.item) ?? 0) > 0 || (p.inv.get(`${x.item}_cb`) ?? 0) > 0)) : undefined);   // _cb = ของขวัญจากเพื่อน (ผูกตัวละคร)
      const nsel = p.quests.npSel;
      const npick = nsel === "off" ? undefined : ownedNp.find((n) => n.kind === nsel) ?? inBag(NAMEPLATES, nsel) ?? ownedNp[0];
      if (npick) this.setNameplate(p, npick.kind);
      if (invChanged) this.send(p, { t: "inv", items: this.invOf(p) });
      const sel = p.quests.wingSel;
      const pick = sel === "off" ? undefined : owned.find((w) => w.kind === sel) ?? inBag(WINGS, sel) ?? owned[0];
      if (pick) this.setWing(p, pick.kind);
      const ssel = p.quests.wskinSel;
      const spick = ssel === "off" ? undefined : ownedSkins.find((w) => w.kind === ssel) ?? inBag(WEAPON_SKINS, ssel) ?? ownedSkins[0];
      if (spick) this.setWeaponSkin(p, spick.kind);
      const csel = p.quests.costumeSel, cpick = csel && csel !== "off" ? ownedCos.find((c) => c.kind === csel) ?? inBag(COSTUMES, csel) : undefined;   // สกินชุด: ใส่เฉพาะที่เลือกไว้ (ไม่ใส่ให้เอง) และอาชีพ/เพศตรง
      if (cpick && costumeFits(cpick, p.cls, p.look.gender)) this.setCostume(p, cpick.kind);
      p.mall = { boostMs: row.boostMs, cardUntil: hasPermaPerk(p.name, "vip") ? Math.max(row.cardUntil, now + 365 * 86_400_000) : row.cardUntil,   // VIP ถาวรตามชื่อ (หน่วยความจำเท่านั้น)
        bagPacks: row.counts[BAG_SLOT_PRODUCT] ?? 0, at: now, savedBoostS: Math.floor(row.boostMs / 1000), busy: null, done: new Map(), times: [] };
      void this.vipPetSync(p, now);   // VIP: ช้าง (ถ้าโหลดรายการสัตว์เสร็จก่อน · ไม่งั้น petSysWelcome เรียกซ้ำ)
      this.send(p, this.mallStateMsg(p, row));   // บอกบัตร VIP/ทองตั้งแต่เข้าเกม (ป้าย EXP +20% ข้างชื่อ · ทองในกระเป๋า) ไม่ต้องรอเปิดร้าน
      if (row.cardUntil > now && CARD_DAILY_GIFT.length && (await claimGiftDay(this.env.DB as unknown as PDb, await this.ownerKey(p), thaiDayKey(now)))) {
        // ของขวัญ 1 กล่องเข้าจดหมาย (ผู้ใช้สั่ง 2026-10-21) · กดรับในหน้าจดหมาย
        const list = CARD_DAILY_GIFT.map((g) => `${ITEMS[g.item]?.name ?? g.item} ×${g.count}`).join(" · ");
        const id = await sendMail(this.env.DB as unknown as PDb, p.userId, { title: "ของขวัญรายวัน VIP", body: `ของขวัญประจำวันจากบัตร VIP
${list}`, from: "ร้านทอง", items: CARD_DAILY_GIFT.map((g) => ({ item: g.item, qty: g.count })) }, now);
        if (id === null) console.error("[vip-gift] ส่งจดหมายไม่สำเร็จ", p.userId.slice(0, 8));
        else { this.send(p, { t: "notice", text: `ของขวัญรายวัน VIP 1 กล่อง (${list}) ส่งเข้าจดหมายแล้ว` }); void this.mailUnread(p, now); }
      }
    } catch (e) { console.error("mall welcome failed", e); }
  }
  private async mallOpen(p: Player): Promise<void> {
    const off: ServerMsg = { t: "mall_state", ready: false, gold: 0, counts: {}, cardUntil: 0, boostMs: 0 };
    if (!MALL_ENABLED || !this.env.DB) { this.send(p, off); return; }
    const row = await loadMall(this.env.DB as unknown as PDb, p.userId, await this.ownerKey(p));
    this.send(p, row ? this.mallStateMsg(p, row) : off);
  }
  private async mallBuy(p: Player, msg: { product?: unknown; qty?: unknown; dur?: unknown; reqId?: unknown }, now: number): Promise<void> {
    const reqId = typeof msg.reqId === "string" && msg.reqId.length >= 1 && msg.reqId.length <= 64 ? msg.reqId : null;
    if (reqId === null) { this.mallErr(p, "", "BAD_REQUEST"); return; }
    if (!MALL_ENABLED || !this.env.DB || p.dead) { this.mallErr(p, reqId, "DISABLED"); return; }
    if (typeof msg.product === "string" && msg.product.startsWith("saddle_") && !this.mountOwned(p, MOUNT_ID)) { this.mallErr(p, reqId, "NEED_MOUNT"); return; }   // ชุดอาน: ซื้อได้เฉพาะคนมีควาย (ผู้ใช้สั่ง 2026-11-01)
    { const cos = costumeByProduct(msg.product); if (cos?.buyOnlyFit && !costumeFits(cos, p.cls, p.look.gender)) { this.mallErr(p, reqId, "WRONG_CLASS"); return; } }   // คอสตูมที่ซื้อได้เฉพาะอาชีพนั้น (พระนเรศวร = นักปืน · แพ็กสั่ง 2026-11-08)
    if (!p.mall) await this.mallWelcome(p);   // ตอนเข้าเกมโหลดข้อมูลร้านทองไม่สำเร็จ (D1 สะดุด) = ลองโหลดอีกครั้งตอนจะซื้อ ไม่ต้องให้ผู้เล่นออก-เข้าใหม่
    const m = p.mall;
    if (!m) { console.error("mall buy: p.mall missing", p.userId); this.mallErr(p, reqId, "NOT_READY"); return; }   // ยังไม่โหลด/ไม่มีตาราง (ยังไม่รัน migration)
    const prev = m.done.get(reqId);
    if (prev) { this.send(p, prev); return; }                    // คำขอซ้ำ: ผลเดิม ไม่หักซ้ำ
    if (m.busy) { if (m.busy !== reqId) this.mallErr(p, reqId, "BUSY"); return; }
    m.times = m.times.filter((t) => now - t < 10_000);
    if (m.times.length >= 8) { this.mallErr(p, reqId, "RATE_LIMITED"); return; }
    m.times.push(now);
    m.busy = reqId;
    try {
      const row = await loadMall(this.env.DB as unknown as PDb, p.userId, await this.ownerKey(p));
      if (!row) { console.error("mall buy: loadMall null", p.userId); this.mallErr(p, reqId, "NOT_READY"); return; }
      const plan = planMallBuy({ product: msg.product, qty: msg.qty, dur: msg.dur, gold: row.gold, counts: row.counts });
      if (!plan.ok) { this.mallErr(p, reqId, plan.code); return; }
      const grant = plan.product.grant.map((g) => ({ item: mallGrantItem(g.item), count: g.count }));   // ของร้านทองทุกชิ้นผูกตัวละคร (เจ้าของสั่ง 2026-11-05 · ได้แบบ _cb)
      const inv = grant.map((g) => ({ item: g.item, countAfter: (p.inv.get(g.item) ?? 0) + g.count * plan.qty }));
      const cardUntilAfter = plan.product.id === "card" ? Math.max(now, m.cardUntil) + plan.days * 86_400_000 : undefined;
      let res: { meta?: { changes?: number } }[];
      try {
        res = await this.env.DB.batch(buyStatements(this.env.DB as unknown as PDb, { userId: p.userId, owner: await this.ownerKey(p), req: reqId, product: plan.product.id, qty: plan.qty, cost: plan.cost, now, once: !!plan.product.once, food: plan.product.food?.map((f) => ({ id: f.id, count: f.count * plan.qty })), inv, cardUntilAfter }) as unknown as D1PreparedStatement[]);
      } catch (e) { console.error("mall buy failed", e); this.mallErr(p, reqId, "SAVE_FAILED"); return; }
      if ((res[0]?.meta?.changes ?? 0) < 1) { this.mallErr(p, reqId, plan.product.once ? "ALREADY_OWNED" : "NOT_ENOUGH_GOLD"); return; }   // ทองไม่พอจริง (ซื้อซ้อน/ทองเพิ่งถูกใช้) หรือซื้อซ้ำ
      for (const g of grant) this.give(p, g.item, g.count * plan.qty);
      if (cardUntilAfter !== undefined) { m.cardUntil = cardUntilAfter; void this.vipPetSync(p, now); }   // ซื้อ/ต่อ VIP: ช้างอายุตาม VIP
      p.saved = null;
      const ok: ServerMsg = { t: "mall_ok", reqId, product: plan.product.id, qty: plan.qty, gold: row.gold - plan.cost };
      m.done.set(reqId, ok); if (m.done.size > 40) m.done.delete(m.done.keys().next().value!);
      this.send(p, { t: "inv", items: this.invOf(p) });
      this.send(p, ok);
      this.questInvChanged(p);
      const boughtWing = wingByProduct(plan.product.id);
      if (boughtWing) { p.quests.wingSel = boughtWing.kind; this.setWing(p, boughtWing.kind); this.send(p, { t: "notice", text: `ซื้อ${boughtWing.name}แล้ว · ไอเท็มอยู่ในกระเป๋า (แท็บมอล) กดใช้เพื่อสวม/ถอด` }); }
      const boughtNp = nameplateByProduct(plan.product.id);
      if (boughtNp) { p.quests.npSel = boughtNp.kind; this.setNameplate(p, boughtNp.kind); this.send(p, { t: "notice", text: `ซื้อ${boughtNp.name}แล้ว ใส่ให้เลย · ไอเท็มอยู่ในกระเป๋า (แท็บมอล) กดใช้เพื่อใส่/ถอด` }); }   // ผู้ใช้สั่ง: ซื้อแล้วเข้ากระเป๋าและเปลี่ยนกรอบชื่อ
      const boughtCos = costumeByProduct(plan.product.id);
      if (boughtCos) this.send(p, { t: "notice", text: `ซื้อ${boughtCos.name}แล้ว · ไอเท็มอยู่ในกระเป๋า (แท็บมอล) กดใช้เพื่อใส่/ถอด` });
      const boughtSkin = wskinByProduct(plan.product.id);
      if (boughtSkin) this.send(p, { t: "notice", text: `ซื้อ${boughtSkin.name}แล้ว · ไอเท็มอยู่ในกระเป๋า (แท็บมอล) กดใช้เพื่อใส่/ถอด` });   // สเปก: ซื้อแล้วไปกดใช้ในกระเป๋า (ไม่ใส่ให้เอง)
      if (plan.product.food && p.pets) {   // อาหารสัตว์: อัปเดตคลังอาหารในแคช + ส่งสถานะให้หน้าสัตว์เลี้ยง
        for (const f of plan.product.food) p.pets.roster.foods[f.id] = (p.pets.roster.foods[f.id] ?? 0) + f.count * plan.qty;
        this.send(p, petViewOf(p.pets, now)); this.send(p, { t: "notice", text: `ซื้อ${plan.product.name} ×${plan.qty} แล้ว · อยู่ในคลังอาหารสัตว์ (หน้าสัตว์เลี้ยง)` });
      }
      // สัตว์จากร้านทอง: ได้เป็นบัตร 7 วันเข้าช่องมอล (grant ใน mallConfig) · กดใช้แล้วค่อยเข้ารายการสัตว์ (usePetCard)
      const fresh = await loadMall(this.env.DB as unknown as PDb, p.userId, await this.ownerKey(p));
      if (fresh) { m.bagPacks = fresh.counts[BAG_SLOT_PRODUCT] ?? 0; this.send(p, this.mallStateMsg(p, fresh)); }   // ขยายกระเป๋า: ช่องเพิ่มทันที
      if (plan.product.id === BAG_SLOT_PRODUCT) this.send(p, { t: "notice", text: `ขยายกระเป๋าแล้ว · ช่องอุปกรณ์ ${this.bagMax(p)} ช่อง` });
    } finally { m.busy = null; }
  }
  // ---------- ส่งของขวัญจากร้านทองให้เพื่อน (shared/mallGift.ts · server/src/giftStore.ts) ----------
  private giftErr(p: Player, reqId: string, code: GiftErr) { this.send(p, { t: "mall_gift_error", reqId, code }); }
  private giftTo(raw: unknown): string | null { return typeof raw === "string" && /^[0-9A-Za-z_-]{1,64}$/.test(raw) ? raw : null; }
  private async giftOpen(p: Player, rawTo: unknown): Promise<void> {
    const to = this.giftTo(rawTo);
    const off = (code: GiftErr): ServerMsg => ({ t: "mall_gift_info", to: to ?? "", ready: false, gold: 0, left: 0, owned: [], code });
    if (!to) { this.send(p, off("BAD_REQUEST")); return; }
    if (!MALL_GIFT_ENABLED || !MALL_ENABLED || !this.env.DB) { this.send(p, off("DISABLED")); return; }
    if (to === p.userId) { this.send(p, off("SELF")); return; }
    try {
      const info = await giftInfo(this.env.DB as unknown as PDb, p.userId, to, Date.now());
      const code: GiftErr | undefined = !info.receiverName || info.friend === "none" ? "NOT_FRIENDS" : info.friend === "new" ? "FRIEND_TOO_NEW" : info.sent >= GIFT_DAILY_MAX ? "DAILY_LIMIT" : undefined;
      this.send(p, { t: "mall_gift_info", to, ready: true, gold: info.gold, left: Math.max(0, GIFT_DAILY_MAX - info.sent), owned: info.owned, ...(code ? { code } : {}) });
    } catch (e) { console.error("gift open failed", e); this.send(p, off("NOT_READY")); }
  }
  private async giftSend(p: Player, msg: { to?: unknown; product?: unknown; qty?: unknown; dur?: unknown; msg?: unknown; reqId?: unknown }, now: number): Promise<void> {
    const reqId = typeof msg.reqId === "string" && msg.reqId.length >= 1 && msg.reqId.length <= 64 ? msg.reqId : null;
    if (reqId === null) { this.giftErr(p, "", "BAD_REQUEST"); return; }
    const to = this.giftTo(msg.to);
    if (!to) { this.giftErr(p, reqId, "BAD_REQUEST"); return; }
    if (!MALL_GIFT_ENABLED || !MALL_ENABLED || !this.env.DB || p.dead) { this.giftErr(p, reqId, "DISABLED"); return; }
    if (to === p.userId) { this.giftErr(p, reqId, "SELF"); return; }
    const st = (p.giftSt ??= { busy: null, done: new Map<string, ServerMsg>(), times: [] as number[] });
    const prev = st.done.get(reqId);
    if (prev) { this.send(p, prev); return; }                  // ส่งซ้ำ: ผลเดิม ไม่หักซ้ำ
    if (st.busy) { if (st.busy !== reqId) this.giftErr(p, reqId, "BUSY"); return; }
    st.times = st.times.filter((t) => now - t < 10_000);
    if (st.times.length >= 6) { this.giftErr(p, reqId, "RATE_LIMITED"); return; }
    st.times.push(now);
    st.busy = reqId;
    const db = this.env.DB as unknown as PDb, req = `gift:${p.userId}:${reqId}`;
    try {
      const plan = planGift({ product: msg.product, qty: msg.qty, dur: msg.dur, gold: Number.MAX_SAFE_INTEGER });   // ราคา/ของจาก config ฝั่ง server · ทองตรวจในฐาน (WHERE gold >= ราคา)
      if (!plan.ok) { this.giftErr(p, reqId, plan.code); return; }
      const { entry, qty, cost, items } = plan.plan;
      let info;
      try {
        if (await giftDone(db, req).catch(() => null)) { const okm: ServerMsg = { t: "mall_gift_ok", reqId, to, product: entry.p.id, qty, gold: 0, left: 0 }; this.send(p, okm); return; }   // สำเร็จไปแล้ว (ตอบหลังหลุด/ต่อใหม่)
        info = await giftInfo(db, p.userId, to, now, [entry]);
      } catch (e) { console.error("gift check failed", e); this.giftErr(p, reqId, "NOT_READY"); return; }
      if (!info.receiverName) { this.giftErr(p, reqId, "NOT_FRIENDS"); return; }
      const gcos = costumeByProduct(entry.p.id);   // คอสตูมที่ซื้อได้เฉพาะอาชีพ (พระนเรศวร = นักปืน): ผู้รับต้องใส่ได้
      if (gcos?.buyOnlyFit) {
        const rc = await this.env.DB.prepare(`SELECT "class" AS c, gender AS g FROM characters WHERE user_id = ?`).bind(to).first<{ c: string | null; g: string | null }>().catch(() => null);
        if (!rc || !costumeFits(gcos, rc.c, rc.g)) { this.giftErr(p, reqId, "WRONG_CLASS"); return; }
      }
      const pre = giftFailCode(info, entry, cost);
      if (pre !== "BUSY") { this.giftErr(p, reqId, pre); return; }
      const raw = cleanGiftMessage(msg.msg);
      const message = raw ? ((this.petBad ??= badWordFilter()).mask(raw, MASK) ?? raw) : "";   // กรองคำหยาบชุดเดียวกับแชท
      const list = items.map((i) => `${ITEMS[i.item]?.name ?? i.item} ×${i.qty}`).join(" · ");
      const body = `${p.name} ซื้อ${entry.name}${qty > 1 ? ` ×${qty}` : ""} จากร้านทองส่งให้คุณ\n${list}${message ? `\n\nข้อความ: ${message}` : ""}\n\n(ของขวัญผูกกับตัวละครของคุณ เทรดหรือขายต่อไม่ได้)`;
      let res: { meta?: { changes?: number } }[];
      try {
        res = await this.env.DB.batch(giftStatements(db, { req, senderId: p.userId, senderOwner: await this.ownerKey(p), senderName: p.name, receiverId: to, entry, qty, cost, items, message, now, title: `${p.name} ส่งของขวัญให้คุณ`, body }) as unknown as D1PreparedStatement[]);
      } catch (e) { console.error("gift send failed", e); this.giftErr(p, reqId, "SAVE_FAILED"); return; }
      if ((res[0]?.meta?.changes ?? 0) < 1) {   // เงื่อนไขในฐานไม่ผ่าน (มีคนซื้อ/ส่งซ้อน ทองเพิ่งถูกใช้ ฯลฯ): บอกเหตุจากสถานะล่าสุด
        if (await giftDone(db, req).catch(() => null)) { this.send(p, { t: "mall_gift_ok", reqId, to, product: entry.p.id, qty, gold: 0, left: 0 }); return; }
        const again = await giftInfo(db, p.userId, to, now, [entry]).catch(() => null);
        this.giftErr(p, reqId, again ? giftFailCode(again, entry, cost) : "BUSY"); return;
      }
      console.info("[mall-gift]", p.name, "->", info.receiverName, entry.key, "x" + qty, cost, "gold");
      const ok: ServerMsg = { t: "mall_gift_ok", reqId, to, product: entry.p.id, qty, gold: info.gold - cost, left: Math.max(0, GIFT_DAILY_MAX - info.sent - 1) };
      st.done.set(reqId, ok); if (st.done.size > 40) st.done.delete(st.done.keys().next().value!);
      this.send(p, ok);
      this.send(p, { t: "notice", text: `ส่ง${entry.name}${qty > 1 ? ` ×${qty}` : ""} ให้ ${info.receiverName} แล้ว (เข้ากล่องจดหมายของเพื่อน)` });
      if (p.mall) { const fresh = await loadMall(db, p.userId, await this.ownerKey(p)); if (fresh) this.send(p, this.mallStateMsg(p, fresh)); }   // ทองในร้านทอง/กระเป๋า
      await pruneMailbox(db, to, now);
      for (const q of this.players.values()) if (q.userId === to) void this.mailUnread(q, now);   // ผู้รับอยู่แมพเดียวกัน = ป้ายจดหมายขึ้นทันที (แมพอื่น = ตอน mail_ping ถัดไป)
    } finally { st.busy = null; }
  }
  /** สัตว์ VIP (ผู้ใช้สั่ง 2026-10-21: ให้ช้างสำหรับคนที่เติม VIP): มีบัตร VIP = มีช้าง (PET_DEFAULT) หมดอายุพร้อมบัตร · ต่อ VIP = ช้างต่อตาม */
  private async vipPetSync(p: Player, now: number): Promise<void> {
    if (!PET_SYSTEM_ENABLED || !p.pets || !this.isVip(p, now) || p.vipPetBusy) return;
    p.vipPetBusy = true;
    try {
      if (await petEnsureUntil(this.petDeps(), p.pets, PET_DEFAULT, p.mall!.cardUntil, now)) { if (this.players.has(p.id)) this.send(p, petViewOf(p.pets, now)); }
    } catch (e) { console.error("vip pet sync failed", e); } finally { p.vipPetBusy = false; }
  }
  /** บัตรเปลี่ยนอาชีพ (ผู้ใช้สั่ง 2026-10-21): เปลี่ยนเป็นอาชีพ cls ทันที · รีเซ็ตค่าพลัง (ทุกค่า 5 + คืนแต้มตามเลเวล) สกิลและสาย (คืนแต้มสกิล) · อุปกรณ์ที่อาชีพใหม่ใส่ไม่ได้ถอดเข้ากระเป๋า
   *  บันทึก D1 ในก้อนเดียว (อาชีพ + ค่าพลัง + ลบสกิล + บัตรที่เหลือ) ก่อนเปลี่ยนในหน่วยความจำ · ต้องไม่อยู่ในการต่อสู้ (กติกาเดียวกับรีเซ็ตสกิล) */
  private async useClassCard(p: Player, item: string, rawCls: unknown, now: number) {
    if (!CLASS_ACTIVE || !this.env.DB || p.dead || p.clsBusy || (p.inv.get(item) ?? 0) < 1) return;
    const note = (text: string) => this.send(p, { t: "notice", text });
    if (!p.cls) { note("ยังไม่มีอาชีพ: ไปเลือกอาชีพกับครูก่อน"); return; }
    if (!isPickableClass(rawCls)) { note("เลือกอาชีพที่ต้องการก่อน"); return; }
    if (rawCls === p.cls) { note("เป็นอาชีพนี้อยู่แล้ว"); return; }
    if (this.skillBusy(p, now)) { note("ใช้บัตรเปลี่ยนอาชีพไม่ได้ระหว่างต่อสู้ (หยุดตี/ปิด auto ก่อน)"); return; }
    const cls: ClassId = rawCls, st = newStats(), pts = statPointsTotal(p.level) + rebirthStatBonus(p.quests), left = (p.inv.get(item) ?? 0) - 1;
    p.clsBusy = "class_card";
    try {
      const db = this.env.DB as unknown as D1Like;
      await this.env.DB.batch([
        db.prepare(`UPDATE characters SET "class" = ?, ${STAT_KEYS.map((k) => `"${k}" = ?`).join(", ")}, stat_points = ? WHERE user_id = ?`).bind(cls, ...STAT_KEYS.map((k) => st[k]), pts, p.userId),
        ...resetStatements(db, p.userId, p.money),
        ...inventoryStatements(this.env.DB as unknown as PDb, p.userId, [{ item, countAfter: left }]),
      ] as unknown as D1PreparedStatement[]);
    } catch (e) { console.error("class card failed", e); p.clsBusy = null; note("เปลี่ยนอาชีพไม่สำเร็จ ลองใหม่ (บัตรไม่หาย)"); return; }
    p.clsBusy = null;
    if (!this.players.has(p.id)) return;
    p.inv.set(item, left);
    const from = this.applyClass(p, cls, st, pts);
    note(`เปลี่ยนอาชีพ ${classNameOf(from)} → ${classNameOf(cls)} แล้ว · รีเซ็ตค่าพลัง/สกิล คืนแต้มทั้งหมด อัพใหม่ได้เลย`);
  }
  /** เปลี่ยนอาชีพในหน่วยความจำหลังบันทึก D1 แล้ว (บัตรเปลี่ยนอาชีพ / GM /class): รีเซ็ตค่าพลัง สกิล ถอดของอาชีพเดิม แจ้งทุกคน · คืนอาชีพเดิม */
  private applyClass(p: Player, cls: ClassId, st: Stats, pts: number): ClassId | null | undefined {
    const from = p.cls;
    p.cls = cls; p.st = st; p.points = pts;
    p.moveMs = this.playerMoveMs(p, cls);   // ความเร็วเดินตามอาชีพใหม่
    this.unsummonAll(p.id, Date.now());   // ผีของอาชีพเดิมหายไปด้วย
    this.costumeRecheck(p);   // ชุดครุฑ: ไม่ใช่ดาบคู่แล้ว = ถอด
    if (p.skl) { p.skl.levels = {}; p.skl.spent = 0; }
    for (const d of LEARNABLE) delete p.skillReady[d.id];
    if (p.skill && Object.prototype.hasOwnProperty.call(SKILLS, p.skill) && !this.starterOk(p)) p.skill = null;
    for (const i of p.items) if (i.slot && equipDeniedFor(i.item, p.level, cls) === "CLASS") unequipInst(p.items, i.slot as never);   // อาวุธ/ของอาชีพเดิม → กระเป๋า
    p.saved = null;   // รอบ save หน้าเขียนเต็ม (ช่องที่สวมเปลี่ยน)
    this.chatPresence(p);
    this.broadcast({ t: "spawn", e: this.view(p) }, p.id);   // คนอื่นเห็นสไปรต์อาชีพใหม่
    this.gearChanged(p);   // คิดค่าใหม่ + ส่ง inv / stats
    this.skillSync(p);
    return from;
  }
  /** บัตร VIP (แพ็กเติมเงิน · ผู้ใช้สั่ง 2026-10-21): VIP ของตัวละครนี้เพิ่ม vipDays วัน (ต่อจากวันหมดเดิมถ้ายังไม่หมด) · บันทึก D1 (สถานะ VIP + บัตรที่เหลือ) ก่อนเปลี่ยนในหน่วยความจำ */
  private async useVipCard(p: Player, item: string, now: number) {
    const days = ITEMS[item]?.vipDays, m = p.mall;
    if (!days || !m || p.dead || p.vipCardBusy || (p.inv.get(item) ?? 0) < 1 || !this.env.DB) { if (!m) this.send(p, { t: "notice", text: "ระบบร้านทองยังไม่พร้อม ลองใหม่อีกครั้ง" }); return; }
    p.vipCardBusy = true;
    try {
      const until = Math.max(now, m.cardUntil) + days * 86_400_000, left = (p.inv.get(item) ?? 0) - 1;
      const db = this.env.DB as unknown as PDb;
      await this.env.DB.batch([
        db.prepare("INSERT INTO mall_state (user_id, card_until) VALUES (?, ?) ON CONFLICT (user_id) DO UPDATE SET card_until = excluded.card_until").bind(await this.ownerKey(p), until),
        ...inventoryStatements(db, p.userId, [{ item, countAfter: left }]),
      ] as unknown as D1PreparedStatement[]);
      if (!this.players.has(p.id)) return;
      p.inv.set(item, left);
      m.cardUntil = until;
      this.send(p, { t: "inv", items: this.invOf(p) });
      const row = await loadMall(db, p.userId, await this.ownerKey(p));
      if (row) this.send(p, this.mallStateMsg(p, row));   // ป้าย VIP / กระเป๋า 250 / ตีบวก −20% ฝั่งหน้าจอ
      void this.vipPetSync(p, now);
      this.send(p, { t: "notice", text: `ใช้${ITEMS[item].name}แล้ว · VIP ถึง ${new Date(until).toLocaleString("th-TH", { timeZone: "Asia/Bangkok", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })}` });
    } catch (e) { console.error("vip card failed", e); this.send(p, { t: "notice", text: "ใช้บัตรไม่สำเร็จ ลองใหม่ (บัตรไม่หาย)" }); }
    finally { p.vipCardBusy = false; }
  }
  /** บัตรสัตว์เลี้ยง 7 วัน (ผู้ใช้สั่ง 2026-10-21): หักบัตรเมื่อได้สัตว์/ต่ออายุสำเร็จเท่านั้น */
  private async usePetCard(p: Player, item: string, now: number) {
    const kind = ITEMS[item]?.petCard, def = PETS.find((d) => d.id === kind);
    if (!kind || !def || p.dead || p.petCardBusy || (p.inv.get(item) ?? 0) < 1) return;
    if (!PET_SYSTEM_ENABLED || !p.pets) { this.send(p, { t: "notice", text: "ระบบสัตว์เลี้ยงยังไม่พร้อม ลองใหม่อีกครั้ง" }); return; }
    p.petCardBusy = true;
    try {
      const e = await petUseCard(this.petDeps(), p.pets, kind, petCardMsOf(kind), now);   // บัตรร้านทอง 7 วัน · บัตร Siam Pass (ปลาตะเพียนทอง) 30 วัน
      if (e) { this.send(p, { t: "notice", text: `ใช้บัตรไม่สำเร็จ: ${PET_ERRORS[e] ?? e}` }); return; }
      if (!this.players.has(p.id) || (p.inv.get(item) ?? 0) < 1) return;
      p.inv.set(item, (p.inv.get(item) ?? 0) - 1);
      const pet = p.pets.roster.pets.find((x) => x.kind === kind);
      this.send(p, { t: "inv", items: this.invOf(p) });
      this.send(p, { ...petViewOf(p.pets, now), ...(pet ? { focus: pet.id } : {}) });   // เด้งเปิดหน้าสัตว์เลี้ยงที่ตัวนี้ (มีนับถอยหลัง)
      this.send(p, { t: "notice", text: `ได้${def.name} · หมดอายุ ${new Date(pet?.expiresAt ?? now + petCardMsOf(kind)).toLocaleString("th-TH", { timeZone: "Asia/Bangkok", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })} · ดูได้ที่หน้าสัตว์เลี้ยง (P)` });
    } finally { p.petCardBusy = false; }
  }
  /** ใช้บัตรเพิ่ม EXP: หัก 1 ใบ + เพิ่มเวลา 2 ชม. (นับเฉพาะตอนออนไลน์) · บันทึกเวลาที่เหลือพร้อมรอบ save */
  private useExpTicket(p: Player, item: string) {
    const m = p.mall;
    if (!m || p.dead || !ITEMS[item]?.expTicket || (p.inv.get(item) ?? 0) < 1) return;
    p.inv.set(item, (p.inv.get(item) ?? 0) - 1);
    m.boostMs += ITEMS[item].ticketMs ?? EXP_TICKET_MS;   // บัตร 1/2/3 ชม. (ผู้ใช้สั่ง 2026-10-21)
    this.send(p, { t: "inv", items: this.invOf(p) });
    this.send(p, { t: "notice", text: `ใช้${ITEMS[item].name}แล้ว · EXP x2 เหลือ ${Math.ceil(this.expBoostLeft(p, Date.now()) / 60000)} นาที` });
    this.send(p, { t: "exp_boost", ms: this.expBoostLeft(p, Date.now()) });   // รวมบัตรรายวันที่เหลือ   // ป้ายนับถอยหลังบัตร EXP
    void this.saveMallBoost(p);
  }
  /** บัตร x2 EXP รายวัน: เวลาจริงตั้งแต่กดใช้ (เก็บใน quests.expPassUntil ของตัวละคร) · ใช้ซ้อน = ต่อจากเวลาเดิม */
  private useExpPass(p: Player, item: string, now: number) {
    const ms = ITEMS[item]?.expPassMs;
    if (!ms || p.dead || (p.inv.get(item) ?? 0) < 1) return;
    p.inv.set(item, (p.inv.get(item) ?? 0) - 1);
    p.quests.expPassUntil = Math.max(now, p.quests.expPassUntil ?? 0) + ms;
    p.saved = null;
    void this.save([p]);   // บันทึกทันที (ไม่เสียบัตรถ้าหลุด)
    this.send(p, { t: "inv", items: this.invOf(p) });
    this.send(p, { t: "notice", text: `ใช้${ITEMS[item].name}แล้ว · EXP x2 ถึง ${new Date(p.quests.expPassUntil).toLocaleString("th-TH", { timeZone: "Asia/Bangkok", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}` });
    this.send(p, { t: "exp_boost", ms: this.expBoostLeft(p, now) });
  }
  /** เวลา EXP x2 ที่เหลือ (ป้ายนับถอยหลัง): บัตรรายวันเหลือ + บัตรรายชั่วโมง (หยุดนับระหว่างบัตรรายวัน) */
  private expBoostLeft(p: Player, now: number): number {
    return Math.max(0, (p.quests.expPassUntil ?? 0) - now) + (p.mall?.boostMs ?? 0);
  }
  /** บัตรเปลี่ยนเพศ: ชาย↔หญิง สลับกัน (สีผม/ตาเดิม · อาชีพเดิม) · เขียน D1 ก่อน (เฉพาะแถวของตัวละครนี้ ชื่อต้องตรงกัน) แล้วค่อยหักบัตร/เปลี่ยนในหน่วยความจำ */
  private genderBusy = new Set<string>();
  private async useGenderCard(p: Player, item: string) {
    if ((item !== GENDER_CARD_ITEM && item !== `${GENDER_CARD_ITEM}_cb`) || p.dead || (p.inv.get(item) ?? 0) < 1 || this.genderBusy.has(p.userId)) return;
    const from = p.look.gender === "female" ? "female" : "male", to = from === "female" ? "male" : "female";
    if (!this.env.DB || !p.dbName) { this.send(p, { t: "notice", text: "ใช้บัตรเปลี่ยนเพศไม่ได้ในตอนนี้" }); return; }
    this.genderBusy.add(p.userId);
    try {
      const r = await this.env.DB.prepare("UPDATE characters SET gender = ?1 WHERE user_id = ?2 AND gender = ?3 AND LOWER(name) = LOWER(?4)").bind(to, p.userId, from, p.dbName).run();
      if ((r.meta?.changes ?? 0) < 1) { this.send(p, { t: "notice", text: "ใช้บัตรเปลี่ยนเพศไม่สำเร็จ ลองใหม่อีกครั้ง" }); return; }
      if (!this.players.has(p.id)) return;
      p.look = { ...p.look, gender: to };
      this.costumeRecheck(p);   // ชุดครุฑ: เปลี่ยนเป็นหญิง = ถอด
      p.inv.set(item, Math.max(0, (p.inv.get(item) ?? 0) - 1));
      p.saved = null;
      this.send(p, { t: "inv", items: this.invOf(p) });
      this.broadcast({ t: "look", e: this.view(p) });
      this.send(p, { t: "notice", text: to === "female" ? "เปลี่ยนเป็นตัวละครหญิงแล้ว" : "เปลี่ยนเป็นตัวละครชายแล้ว" });
      this.questInvChanged(p);
    } catch (e) { console.error("gender card failed", e); this.send(p, { t: "notice", text: "ใช้บัตรเปลี่ยนเพศไม่สำเร็จ ลองใหม่อีกครั้ง" }); }
    finally { this.genderBusy.delete(p.userId); }
  }
  // ---------- ระบบหลอม/เลื่อนขั้น (สเปกผู้ใช้ 2026-10-17 · shared/forgeConfig.ts) ----------
  // เขียน D1 ก่อน (batch เดียว) แล้วค่อยแตะหน่วยความจำ · ค่าสุ่ม (roll) ไม่อยู่ใน save ปกติ จึงต้องเขียนทันทีแบบยันต์รีออฟ · ล็อกต่อผู้เล่นกันกดซ้อน
  private forgeBusy = new Set<string>();
  private forgeErr(p: Player, reqId: string, code: ForgeErrorCode) { this.send(p, { t: "forge_error", reqId: String(reqId).slice(0, 40), code }); }
  private async forgeSmelt(p: Player, msg: Extract<ClientMsg, { t: "forge_smelt" }>) {
    const reqId = String(msg.reqId ?? "").slice(0, 40);
    if (!FORGE_ENABLED || !SMELT_ENABLED || !this.env.DB || !rollsEnabled()) { this.forgeErr(p, reqId, "DISABLED"); return; }
    if (p.dead || this.forgeBusy.has(p.userId) || p.shopBusy) { this.forgeErr(p, reqId, "BUSY"); return; }
    const ids = Array.isArray(msg.insts) ? msg.insts.filter((x): x is string => typeof x === "string").slice(0, FORGE_INPUT + 1) : [];
    const insts = ids.map((id) => p.items.find((i) => i.id === id));
    if (insts.some((i) => !i)) { this.forgeErr(p, reqId, "COUNT"); return; }
    if (insts.some((i) => isLockedIn(p.quests.locks, i!.item, i!.id))) { this.forgeErr(p, reqId, "LOCKED"); return; }   // ล็อกไว้ = หลอมไม่ได้
    const plan = planSmelt(insts.map((i) => ({ id: i!.id, item: i!.item, q: i!.roll?.q ?? 0, equipped: i!.slot !== null })));
    if (!plan.ok) { this.forgeErr(p, reqId, plan.code); return; }
    const have = p.inv.get(plan.stone) ?? 0;
    if (matRoom(plan.stone, have) < 1) { this.forgeErr(p, reqId, "STONE_FULL"); return; }
    this.forgeBusy.add(p.userId); p.shopBusy = "forge";
    try {
      const db = this.env.DB;
      await db.batch([
        ...insts.map((i) => db.prepare("DELETE FROM item_instances WHERE id = ?1 AND owner_id = ?2 AND slot IS NULL").bind(i!.id, p.userId)),
        db.prepare(UPSERT_STACK_SQL).bind(p.userId, plan.stone, have + 1),
      ]);
    } catch (e) { console.error("forge smelt save failed", e); this.forgeErr(p, reqId, "SAVE_FAILED"); return; }
    finally { this.forgeBusy.delete(p.userId); if (p.shopBusy === "forge") p.shopBusy = null; }
    if (!this.players.has(p.id)) return;
    for (const i of insts) { const k = p.items.indexOf(i!); if (k >= 0) p.items.splice(k, 1); this.releaseCards(p, i!, "หลอม"); p.gearRemoved.add(i!.id); }
    p.inv.set(plan.stone, (p.inv.get(plan.stone) ?? 0) + 1);
    this.send(p, { t: "inv", items: this.invOf(p) });
    this.send(p, { t: "forge_result", reqId, kind: "smelt", success: true, stone: plan.stone });
    this.spass.count(p, "smelt", 1);   // Siam Pass: หลอมหิน
    this.questInvChanged(p);
  }
  /** ย้ายตีบวก: ตรวจที่ server (ของอยู่ในกระเป๋า/สวมอยู่ · ช่องเดียวกัน · เพดานสีชิ้นใหม่ · ยันต์สีชิ้นใหม่ · เบี้ย) → batch เดียว (ค่าบวก 2 ชิ้น + ยันต์ + เบี้ย) → จึงแก้หน่วยความจำ · ล้ม = ไม่มีอะไรเปลี่ยน */
  /** รีออฟที่ช่างตีบวก (shared/rerollConfig.ts): ตรวจ → สุ่ม → เขียน D1 (ออฟ + ยันต์ + เบี้ย batch เดียว) → เปลี่ยนในหน่วยความจำ · ชิ้นที่สวมอยู่ได้ (คิดค่าพลังใหม่) · ของที่ลงขายไม่อยู่ใน p.items */
  private async smithReroll(p: Player, reqIdRaw: unknown, instId: unknown, req: RerollReq) {
    const reqId = String(reqIdRaw ?? "").slice(0, 40);
    const err = (code: RerollErrorCode) => this.send(p, { t: "reroll_error", reqId, code });
    if (!this.env.DB || !rollsEnabled()) { err("DISABLED"); return; }
    if (typeof instId !== "string") { err("BAD_REQUEST"); return; }
    if (p.dead || this.forgeBusy.has(p.userId) || this.genderBusy.has(p.userId) || p.shopBusy) { err("BUSY"); return; }
    const inst = p.items.find((i) => i.id === instId);
    if (!inst) { err("NOT_FOUND"); return; }
    if (isTplus(inst.item)) { this.send(p, { t: "notice", text: "ของ T+ รีออฟที่ช่างตีบวกไม่ได้" }); err("BAD_REQUEST"); return; }   // บั๊ก 2026-11-18: รีออฟใช้เพดาน/ชนิดแถวของ T10 → เกินเพดาน T+ (ปิดไว้จนกว่าจะมีกติกา T+)
    const plan = planReroll(inst.item, inst.roll, req, { money: p.money, count: (i) => pooledCount(i, this.invCount(p)) });
    if (!plan.ok) { err(plan.code); return; }
    const roll = inst.roll!;
    const next = req.mode === "line" ? rerollOneLine(inst.item, roll, req.idx!) : rerollAllLines(inst.item, roll, req.locks ?? []);
    if (!next) { err("NO_OFF"); return; }
    const use = plan.use.flatMap((u) => pooledSplit(u.item, u.n, this.invCount(p))).map(([item, n]) => ({ item, n }));   // ยันต์ผูกตัวละคร (รางวัลล็อกอิน/ดรอป) ใช้ก่อน
    const money = p.money - plan.cost, left = use.map((u) => ({ item: u.item, n: Math.max(0, (p.inv.get(u.item) ?? 0) - u.n) }));
    this.forgeBusy.add(p.userId); p.shopBusy = "forge";
    try {
      const db = this.env.DB;
      await db.batch([
        db.prepare("UPDATE item_instances SET roll = ?1 WHERE id = ?2 AND owner_id = ?3").bind(rollJson(next), inst.id, p.userId),
        ...left.map((u) => db.prepare(UPSERT_STACK_SQL).bind(p.userId, u.item, u.n)),
        db.prepare("UPDATE characters SET money = ? WHERE user_id = ?").bind(money, p.userId),
      ]);
    } catch (e) { console.error("smith reroll save failed", e); err("SAVE_FAILED"); return; }
    finally { this.forgeBusy.delete(p.userId); if (p.shopBusy === "forge") p.shopBusy = null; }
    if (this.players.get(p.id) !== p || !p.items.includes(inst)) return;
    inst.roll = next;
    for (const u of use) p.inv.set(u.item, Math.max(0, (p.inv.get(u.item) ?? 0) - u.n));
    p.money -= plan.cost; econ("reroll", -plan.cost);
    const changed = req.mode === "line" ? [req.idx!] : next.x.map((_, i) => i).filter((i) => !(req.locks ?? []).includes(i));   // แถวที่สุ่มใหม่ (ไว้ให้หน้าต่างเล่นแสง)
    this.gearChanged(p);   // ส่ง inv/stats (ชิ้นที่สวมอยู่ค่าเปลี่ยนทันที)
    this.send(p, { t: "reroll_result", reqId, inst: inst.id, roll: next, changed, cost: plan.cost });
    this.questInvChanged(p);
  }
  private async enhanceMove(p: Player, msg: Extract<ClientMsg, { t: "enhance_move" }>) {
    const reqId = String(msg.reqId ?? "").slice(0, 40);
    const err = (code: MoveErrorCode) => this.send(p, { t: "enhance_move_error", reqId, code });
    if (!this.env.DB || typeof msg.from !== "string" || typeof msg.to !== "string") { err("BAD_REQUEST"); return; }
    if (p.dead || this.forgeBusy.has(p.userId) || p.shopBusy) { err("BUSY"); return; }
    if (msg.from === msg.to) { err("SAME_ITEM"); return; }
    const from = p.items.find((i) => i.id === msg.from), to = p.items.find((i) => i.id === msg.to);
    if (!from || !to) { err("NOT_FOUND"); return; }   // ของที่ลงขายในตลาดไม่อยู่ใน p.items = ย้ายไม่ได้
    if (isTplus(from.item) || isTplus(to.item)) { this.send(p, { t: "notice", text: TPLUS_AT_NORMAL_TEXT }); err("BAD_REQUEST"); return; }   // ของ T+ ย้ายด้วยใบย้ายทิพย์ที่ยักษ์ช่างทอง
    const plan = planMove({ item: from.item, enhance: from.enhance, q: from.roll?.q, slot: EQUIP[from.item]?.slot }, { item: to.item, enhance: to.enhance, q: to.roll?.q, slot: EQUIP[to.item]?.slot }, { money: p.money, count: (i) => pooledCount(i, this.invCount(p)) });
    if (!plan.ok) { err(plan.code); return; }
    const [[yItem]] = pooledSplit(plan.yantra, 1, this.invCount(p)), left = (p.inv.get(yItem) ?? 0) - 1, money = p.money - plan.cost;   // แบบผูกตัวละครก่อน
    this.forgeBusy.add(p.userId); p.shopBusy = "forge";
    try {
      const db = this.env.DB as unknown as D1Like;
      await this.env.DB.batch([
        enhanceStatement(db, p.userId, to.id, plan.level), enhanceStatement(db, p.userId, from.id, 0),
        this.env.DB.prepare(UPSERT_STACK_SQL).bind(p.userId, yItem, left),
        this.env.DB.prepare("UPDATE characters SET money = ? WHERE user_id = ?").bind(money, p.userId),
      ] as unknown as D1PreparedStatement[]);
    } catch (e) { console.error("enhance move save failed", e); err("SAVE_FAILED"); return; }
    finally { this.forgeBusy.delete(p.userId); if (p.shopBusy === "forge") p.shopBusy = null; }
    if (this.players.get(p.id) !== p) return;
    to.enhance = plan.level; from.enhance = 0;
    p.inv.set(yItem, Math.max(0, (p.inv.get(yItem) ?? 0) - 1)); p.money -= plan.cost; econ("enhance_move", -plan.cost);
    this.gearChanged(p);   // ส่ง inv/stats ให้เอง (ของที่สวมอยู่ค่าเปลี่ยนทันที)
    this.send(p, { t: "enhance_move_result", reqId, from: from.id, to: to.id, level: plan.level, yantra: plan.yantra, cost: plan.cost });
    this.questInvChanged(p);
  }

  // ---------- ปลุกเสก (shared/plukConfig.ts · แพ็ก blacksmith ชุดใหม่ 2026-11-09) ----------
  /** ปลุกเสก 1 ขั้น: หินปลุกเสก 1 ก้อน (ผูกตัวก่อน) + เบี้ยตามขั้น · สุ่มที่นี่ · พลาด = ขั้นคงเดิม แต้มโชค +1 · สำเร็จ = แต้มโชครีเซ็ต */
  private async plukUp(p: Player, msg: Extract<ClientMsg, { t: "pluk_up" }>) {
    const reqId = String(msg.reqId ?? "").slice(0, 40);
    const err = (code: PlukErr) => this.send(p, { t: "pluk_error", reqId, code });
    if (!PLUK_ENABLED || !this.env.DB || !rollsEnabled()) { err("DISABLED"); return; }
    if (p.dead || this.forgeBusy.has(p.userId) || p.shopBusy) { err("BUSY"); return; }
    const inst = typeof msg.inst === "string" ? p.items.find((i) => i.id === msg.inst) : undefined;   // ของที่ลงขายอยู่ไม่อยู่ใน p.items
    if (!inst || !EQUIP[inst.item]) { err("NO_ITEM"); return; }
    if (!plukableItem(inst.item, EQUIP[inst.item].slot)) { err("NOT_WEAPON"); return; }   // ปลุกเสกเฉพาะอาวุธ
    const from = inst.roll?.p ?? 0, fails = inst.roll?.pl ?? 0;
    if (from >= PLUK_MAX) { err("MAXED"); return; }
    const cost = plukCost(from), rate = plukRate(from, fails);
    if (pooledCount(PLUK_ITEM, this.invCount(p)) < 1) { err("NO_STONE"); return; }
    if (p.money < cost) { err("NO_MONEY"); return; }
    const [[stone]] = pooledSplit(PLUK_ITEM, 1, this.invCount(p)), left = (p.inv.get(stone) ?? 0) - 1;
    const success = Math.random() * 100 < rate;
    const base: GearRoll = inst.roll ?? { q: 0, m: 1, x: [] };   // ชิ้นเก่าที่ไม่มีค่าสุ่ม: สร้าง roll กลาง (ตัวคูณ 1 = ค่าเท่าเดิม)
    const { p: _p0, pl: _pl0, ...rest } = base; void _p0; void _pl0;
    const to = success ? from + 1 : from, nf = success ? 0 : Math.min(100, fails + 1);
    const next: GearRoll = { ...rest, ...(to ? { p: to } : {}), ...(nf ? { pl: nf } : {}) };
    this.forgeBusy.add(p.userId); p.shopBusy = "forge";
    try {
      const db = this.env.DB;
      await db.batch([
        db.prepare("UPDATE item_instances SET roll = ?1 WHERE id = ?2 AND owner_id = ?3").bind(rollJson(next), inst.id, p.userId),
        db.prepare(UPSERT_STACK_SQL).bind(p.userId, stone, left),
        db.prepare("UPDATE characters SET money = ? WHERE user_id = ?").bind(p.money - cost, p.userId),
      ]);
    } catch (e) { console.error("pluk up save failed", e); err("SAVE_FAILED"); return; }
    finally { this.forgeBusy.delete(p.userId); if (p.shopBusy === "forge") p.shopBusy = null; }
    if (this.players.get(p.id) !== p) return;
    p.inv.set(stone, Math.max(0, (p.inv.get(stone) ?? 0) - 1));
    p.money -= cost; econ("pluk_up", -cost);
    if (p.items.includes(inst)) inst.roll = next;
    if (success && inst.slot) this.gearChanged(p);   // สวมอยู่: ค่าพลังเปลี่ยนทันที (ส่ง inv/stats ให้เอง)
    else { this.send(p, { t: "stats", self: this.stats(p) }); this.send(p, { t: "inv", items: this.invOf(p) }); }
    this.send(p, { t: "pluk_result", reqId, kind: "up", success, inst: inst.id, from, to, fails: nf, roll: next, cost, stone });
    if (success && to === PLUK_MAX && this.env.CHAT_HUB) void this.chatHub().announce(`✨ ${p.name} ปลุกเสก [#1] เต็มขั้น ${PLUK_MAX} สำเร็จ!`, inst.enhance, [this.itemSnapOf(inst.item, inst)]).catch(() => {});
    this.questInvChanged(p);
  }

  /** หลอมหินปลุกเสก n ก้อน: หินแดง 10 ก้อน (ผูกตัวก่อน) + เบี้ยต่อก้อน · พรศักดิ์สิทธิ์สุ่มที่นี่ · ของเข้ากระเป๋าทันที */
  private async plukCraft(p: Player, msg: Extract<ClientMsg, { t: "pluk_craft" }>) {
    const reqId = String(msg.reqId ?? "").slice(0, 40);
    const err = (code: PlukErr) => this.send(p, { t: "pluk_error", reqId, code });
    if (!PLUK_ENABLED || !this.env.DB) { err("DISABLED"); return; }
    if (p.dead || this.forgeBusy.has(p.userId) || p.shopBusy) { err("BUSY"); return; }
    const n = typeof msg.n === "number" ? Math.floor(msg.n) : 0;
    if (!(n >= 1 && n <= PLUK_CRAFT.maxPerReq)) { err("BAD_N"); return; }
    const redB = p.inv.get(`${RED_STONE}_cb`) ?? 0, redN = p.inv.get(RED_STONE) ?? 0;
    if (p.money < n * PLUK_CRAFT.money) { err("NO_MONEY"); return; }
    const plan = planPlukCraft(n, redB, redN, p.money);
    if (!plan) { err("NO_RED"); return; }
    const outB = `${PLUK_ITEM}_cb`, inv0 = (id: string) => p.inv.get(id) ?? 0;
    this.forgeBusy.add(p.userId); p.shopBusy = "forge";
    try {
      const db = this.env.DB;
      await db.batch([
        ...(plan.useBound ? [db.prepare(UPSERT_STACK_SQL).bind(p.userId, `${RED_STONE}_cb`, redB - plan.useBound)] : []),
        ...(plan.useNormal ? [db.prepare(UPSERT_STACK_SQL).bind(p.userId, RED_STONE, redN - plan.useNormal)] : []),
        ...(plan.outBound ? [db.prepare(UPSERT_STACK_SQL).bind(p.userId, outB, inv0(outB) + plan.outBound)] : []),
        ...(plan.outNormal ? [db.prepare(UPSERT_STACK_SQL).bind(p.userId, PLUK_ITEM, inv0(PLUK_ITEM) + plan.outNormal)] : []),
        db.prepare("UPDATE characters SET money = ? WHERE user_id = ?").bind(p.money - plan.cost, p.userId),
      ]);
    } catch (e) { console.error("pluk craft save failed", e); err("SAVE_FAILED"); return; }
    finally { this.forgeBusy.delete(p.userId); if (p.shopBusy === "forge") p.shopBusy = null; }
    if (this.players.get(p.id) !== p) return;
    if (plan.useBound) p.inv.set(`${RED_STONE}_cb`, Math.max(0, inv0(`${RED_STONE}_cb`) - plan.useBound));
    if (plan.useNormal) p.inv.set(RED_STONE, Math.max(0, inv0(RED_STONE) - plan.useNormal));
    if (plan.outBound) p.inv.set(outB, inv0(outB) + plan.outBound);
    if (plan.outNormal) p.inv.set(PLUK_ITEM, inv0(PLUK_ITEM) + plan.outNormal);
    p.money -= plan.cost; econ("pluk_craft", -plan.cost);
    this.send(p, { t: "stats", self: this.stats(p) });
    this.send(p, { t: "inv", items: this.invOf(p) });
    this.send(p, { t: "pluk_result", reqId, kind: "craft", n, got: plan.outBound + plan.outNormal, bonus: plan.bonus, bound: plan.outBound, cost: plan.cost });
    this.questInvChanged(p);
  }

  // ---------- ผลยันต์ในการต่อสู้ (shared/yantraConfig.ts · มีผลทุกที่ · ใน PK ผลแรงลดครึ่ง YAN_PK_STRONG_MUL) ----------
  /** ค่าของยันต์ id บนอาวุธ/ชุดที่สวมอยู่ (ชนิดเดียวกันหลายชิ้น = ชิ้นที่ดีสุด · ไม่มี = 0) */
  /** ค่ายันต์อย่างเดียว (ชนิดเดียวกันหลายชิ้นนับชิ้นที่ดีสุด) */
  private yvY(p: Player, id: string): number { const ys = p.yans; if (ys) { for (const y of ys) if (y.i === id) return y.v; return 0; } const y = p.yan; return y && y.i === id ? y.v : 0; }
  /** ค่ายันต์ + การ์ดกาชาที่ใส่ (ผลชนิดเดียวกัน บวกเพิ่มจากยันต์ · GC_YAN) */
  private yv(p: Player, id: string): number { const g = GC_YAN[id], x = p.gcFx; return this.yvY(p, id) + (g && x ? x[g] : 0); }
  /** ตัวคูณดาเมจขาออกจากยันต์ (นอกเหนือจาก การ์ด/ธาตุ/บอส ที่รวมใน cardMods แล้ว): พรานป่า (มอนทั่วไป) · พยัคฆ์คลั่ง (เลือดเรา < 40%) · ล่าเหยื่อ (เลือดเป้า < 30%) */
  private yanOutMul(p: Player, foe: { hp: number; maxHp: number }, mob: { boss?: boolean } | null, wb = false): number {
    const y = p.yan; if (!y) return 1;
    if (y.i === "pran") return mob && !mob.boss && !wb ? 1 + y.v / 100 : 1;
    if (y.i === "phayak") return p.hp < p.maxHp * 0.4 ? 1 + y.v / 100 : 1;
    if (y.i === "lao") return foe.hp < foe.maxHp * 0.3 ? 1 + y.v / 100 : 1;
    return 1;
  }
  /** ตัวคูณคริ (หัวใจสิงห์: ดาเมจคริ +v%) */
  private yanCritMul(p: Player): number { return CRIT_MULT * (1 + this.yv(p, "sing") / 100); }
  /** เจาะเกราะ % (ทะลวงเกราะ v · นารายณ์ทรงครุฑ 10) */
  private yanPierce(p: Player): number { return Math.min(90, this.yv(p, "tlu") + (p.yan?.i === "narai" ? 10 : 0)); }
  private yanFoe<T extends { defPct: number; defBonus: number }>(p: Player, foe: T): T { const k = this.yanPierce(p); return k ? { ...foe, defPct: foe.defPct * (1 - k / 100), defBonus: foe.defBonus * (1 - k / 100) } : foe; }
  /** ทศกัณฐ์: นับการตีธรรมดา ครั้งที่ 10 ดาเมจ +v% */
  private yanTosakan(p: Player): number { if (p.yan?.i !== "tosakan") return 1; p.yanHits = ((p.yanHits ?? 0) + 1) % 10; return p.yanHits === 0 ? 1 + p.yan.v / 100 : 1; }
  /** ฮีลตัวเอง (ส่ง heal + stats) */
  private yanHeal(p: Player, amount: number) {
    const h = Math.min(Math.round(amount), p.maxHp - p.hp);
    if (h <= 0 || p.dead) return;
    p.hp += h; this.broadcast({ t: "heal", id: p.id, amount: h }); this.send(p, { t: "stats", self: this.stats(p) });
  }
  /** ประกาศผลยันต์ (client แสดงข้อความเด้ง/เอฟเฟกต์ · ใช้ข้อความ proc เดิม) */
  private yanProc(p: Player, dst: string, id: string) {
    const d = YAN_BY_ID.get(id); if (!d) return;
    this.broadcast({ t: "proc", src: p.id, dst, id: `yan_${id}`, name: d.name.replace(/^ยันต์/, ""), color: parseInt(YAN_TIER[d.t].color.slice(1), 16) });
  }
  /** บัฟจากยันต์ (เสือเผ่น ความเร็วตี · หนุมาน ATK · กวางทอง ความเร็วเดิน) ใช้ระบบสถานะเดิม (fx) หมดเวลาเอง */
  private yanBuff(p: Player, id: string, ms: number, mods: StatMods, now: number) {
    if (!STATUS_EFFECTS_ENABLED) return;
    this.applyFx(p, { kind: `yan_${id}`, src: p.id, durationMs: ms, mods }, now);
    this.yanProc(p, p.id, id);
  }
  /** ตีโดนแล้ว (ตีธรรมดาใส่มอน/ผู้เล่น): ดูดเลือด · บัฟ · ติดสถานะ · สายฟ้า · ตีซ้ำ · ระเบิดรอบตัว → คืนดาเมจเพิ่มที่ลงเป้า (ยังไม่หักเลือด) */
  private yanOnHit(p: Player, dst: Mob | Player, dmg: number, crit: boolean, now: number, pk: boolean): number {
    const real = this.realDmg(dst, dmg, now);   // ดูดเลือดตามดาเมจที่บอสรับจริง
    if (!pk) this.gcLeech(p, real);   // การ์ดกาชา: ดูดเลือด (PK คิดใน pkDamage)
    const y = p.yan; if (!y || dmg <= 0) return 0;
    if (y.i === "chan") { if (!pk) this.yanHeal(p, real * y.v / 100); return 0; }   // ดูดเลือด (PK คิดจากดาเมจจริงใน pkDamage)
    if (dst.hp <= 0) return 0;   // ตีตายแล้ว: ไม่ติดผลอื่น
    const r = () => this.procRng() * 100, atk = this.atkOf(p);
    if (y.i === "suea" && crit && r() < 15) this.yanBuff(p, "suea", 3000, { aspdPct: y.v }, now);
    else if (y.i === "hanu" && r() < 8) this.yanBuff(p, "hanu", 5000, { atkPct: y.v, matkPct: y.v }, now);
    else if ((y.i === "nak" || y.i === "akkhani") && r() < 10 && STATUS_EFFECTS_ENABLED) {
      const power = Math.max(1, Math.round(atk * y.v / 100));
      if (this.applyFx(dst, { kind: "poison", src: `yan_${y.i}:${p.id}`, maxStacks: 1, durationMs: y.i === "nak" ? 4000 : 3000, power: pk ? pkScaleDamage(power) : power, by: p.id }, now) !== "ignored") this.yanProc(p, dst.id, y.i);
    } else if (y.i === "himma" && r() < y.v && STATUS_EFFECTS_ENABLED) {
      if (this.applyFx(dst, { kind: "slow", src: p.id, durationMs: 2000, power: 30, by: p.id }, now) !== "ignored") this.yanProc(p, dst.id, "himma");
    } else if (y.i === "fafad" && r() < y.v) { this.yanProc(p, dst.id, "fafad"); return Math.max(1, Math.round(atk * 0.6)); }
    else if (y.i === "rahu" && r() < y.v * (pk ? YAN_PK_STRONG_MUL : 1)) { this.yanProc(p, dst.id, "rahu"); return Math.max(1, Math.round(dmg * 0.8)); }
    else if (y.i === "wes" && now >= (p.yanCd?.wes ?? 0) && r() < 10) {
      (p.yanCd ??= {}).wes = now + 6000; this.yanProc(p, dst.id, "wes");
      const burst = Math.max(1, Math.round(atk * y.v / 100));
      if (!pk) for (const o of [...this.mobs.values()]) {   // ระเบิดรอบตัว 2 ช่อง: มอนตัวอื่นรอบตัว (ตัวที่ตีอยู่รับผ่านค่าที่คืน)
        if (o === dst || !o.alive || o.hp <= 0 || cheb(p.x, p.y, o.x, o.y) > 2 || this.botSkips(p, o) || this.bossLocked(p, o, now)) continue;
        this.markHit(o, p); o.hp = Math.max(0, o.hp - burst);
        this.broadcast({ t: "hit", src: p.id, dst: o.id, dmg: burst, crit: false, hp: o.hp, miss: false });
        if (o.hp === 0) this.killMob(o, p, now); else this.provoke(o, p, now);
      }
      return burst;
    }
    return 0;
  }
  /** ก่อนรับดาเมจ (มอน/ผู้เล่นตีเรา): ลวงตา (หลบแน่นอน) · มหาอุด (ไม่รับดาเมจ 1.5 วิ) → true = ไม่โดน */
  private yanAvoid(q: Player, now: number, pk: boolean): boolean {
    if (now < (q.yanInvUntil ?? 0)) return true;
    const lu = this.yv(q, "luang"), mu = this.yv(q, "mahaud"); if (!lu && !mu) return false;
    if (lu && this.procRng() * 100 < lu) { this.yanProc(q, q.id, "luang"); this.yanDodged(q, now); return true; }
    if (mu && now >= (q.yanCd?.mahaud ?? 0) && this.procRng() * 100 < mu * (pk ? YAN_PK_STRONG_MUL : 1)) { (q.yanCd ??= {}).mahaud = now + 10_000; q.yanInvUntil = now + 1500; this.yanProc(q, q.id, "mahaud"); return true; }
    return false;
  }
  /** หลบสำเร็จ: กวางทอง ความเร็วเดิน +v% 3 วิ */
  private yanDodged(q: Player, now: number) { const v = this.yv(q, "kwang"); if (v) this.yanBuff(q, "kwang", 3000, {}, now); }
  /** ดาเมจขาเข้าหลังยันต์: เกราะทอง (ลด v%) · คชสาร (เลือด < 30% DEF +v% → ลดเพิ่มตามสัดส่วน DEF% เดิม) */
  /** def = DEF% ที่ใช้จริงกับดาเมจนี้ (PK กายภาพ = pkDefense รวม VIT · null = ดาเมจที่ไม่หัก DEF เช่นเวทใน PK → ยันต์คชสารไม่มีผล) · ไม่ส่ง = DEF% ของตัว */
  private yanIn(q: Player, dmg: number, def?: number | null): number {
    if (dmg <= 0) return dmg;
    const kt = this.yv(q, "krawtong"), ko = this.yv(q, "kot");   // ชุดกับอาวุธคนละชนิด = ได้ทั้งสองผล
    if (kt) dmg = Math.max(1, Math.round(dmg * (1 - kt / 100)));
    if (ko && q.hp < q.maxHp * 0.3 && def !== null) { const d0 = Math.min(DEF_PCT_MAX, def ?? q.der.defPct), d1 = Math.min(DEF_PCT_MAX, d0 * (1 + ko / 100)); if (d0 < 100) dmg = Math.max(1, Math.round(dmg * (1 - d1 / 100) / (1 - d0 / 100))); }
    return dmg;
  }
  /** หนามทุเรียน: สะท้อน v% ของดาเมจที่ได้รับกลับใส่ผู้ตี (PK ครึ่งหนึ่ง) */
  private yanReflect(q: Player, src: Mob | Player, dmg: number, now: number, pk: boolean) {
    const v = this.yv(q, "nam2"); if (!v || dmg <= 0 || q.dead) return;
    const back = Math.max(1, Math.round(dmg * v / 100 * (pk ? YAN_PK_STRONG_MUL : 1)));
    if (pk) { const a = src as Player; if (a.dead || now < (a.yanInvUntil ?? 0)) return; a.hp = Math.max(1, a.hp - back); this.broadcast({ t: "hit", src: q.id, dst: a.id, dmg: back, crit: false, hp: a.hp, miss: false }); this.send(a, { t: "stats", self: this.stats(a) }); return; }   // PK: สะท้อนไม่ฆ่า (เหลือ 1)
    const m = src as Mob; if (!m.alive || m.hp <= 0 || this.bossLocked(q, m, now)) return;
    this.markHit(m, q);
    m.hp = Math.max(0, m.hp - back);
    this.broadcast({ t: "hit", src: q.id, dst: m.id, dmg: back, crit: false, hp: m.hp, miss: false });
    if (m.hp === 0) this.killMob(m, q, now);
  }
  /** คงกระพันชาตรี: ตายแล้วฟื้นทันทีพร้อม HP v% (PK ครึ่งหนึ่ง) คูลดาวน์ 5 นาที → true = ไม่ตาย */
  /** ตัวละครอมตะ (shared/channelConfig.ts IMMORTAL_NAMES): เลือดหมด = เต็มทันที ไม่ตาย */
  private immortalSave(q: Player): boolean {
    if (!isImmortal(q.name) || !isGmUser(q.userId)) return false;   // ชื่อ + ต้องเป็นบัญชี GM (ชื่อว่าง/เปลี่ยนชื่อแล้วมีคนตั้งชื่อซ้ำ ไม่อมตะ)
    q.hp = q.maxHp;
    this.broadcast({ t: "heal", id: q.id, amount: q.hp });
    this.send(q, { t: "stats", self: this.stats(q) });
    return true;
  }
  private yanRevive(q: Player, now: number, pk: boolean): boolean {
    const v = this.yv(q, "kong"); if (!v || now < (q.yanCd?.kong ?? 0)) return false;
    (q.yanCd ??= {}).kong = now + 5 * 60_000;
    q.hp = Math.max(1, Math.round(q.maxHp * v / 100 * (pk ? YAN_PK_STRONG_MUL : 1)));
    this.yanProc(q, q.id, "kong");
    this.broadcast({ t: "heal", id: q.id, amount: q.hp });
    this.send(q, { t: "stats", self: this.stats(q) });
    return true;
  }
  /** ผ้ายันต์จากดันเจี้ยน/หอคอย: ครั้งแรกของวันต่อคีย์ (เที่ยงคืนไทย) → จำนวนที่ให้ (ให้แล้ว = 0) */
  private yanDaily(q: Player, key: string, n: number, now: number): number {
    if (!YAN_ENABLED || n <= 0) return 0;
    const d = thaiDayKey(now), st = q.quests.yanDg && q.quests.yanDg.d === d ? q.quests.yanDg : (q.quests.yanDg = { d, got: [] });
    if (st.got.includes(key)) return 0;
    st.got.push(key); q.saved = null;
    this.give(q, YAN_ITEM, n);
    return n;
  }
  /** การ์ดกาชา: ดูดเลือด v% ของดาเมจที่ทำ */
  /** ดาเมจที่บอสรับจริง (อมตะ/ซ่อน/เกราะ/พระคุ้มกาย/โล่ คืนเลือดภายหลัง) · มอนอื่น = เท่าเดิม · ใช้คิดดูดเลือดทุกแบบ (ผู้ใช้สั่ง 2026-11-14 "ดูดตามจริง") */
  private realDmg(m: Mob | Player | undefined, dmg: number, now: number): number {
    if (!m || m.kind !== "mob" || dmg <= 0 || !MOBS[m.type]?.bossFight) return dmg;
    const k = this.bossFights.get(m.id)?.takenMul(now) ?? 1;
    return k >= 1 ? dmg : Math.round(dmg * k);
  }
  private gcLeech(p: Player, dmg: number): void { const v = p.gcFx?.leech; if (v && dmg > 0 && !p.dead) this.yanHeal(p, dmg * v / 100); }
  /** SP ที่ใช้จริง: ประหยัดมนต์ (−v%) · พระพิฆเนศ (v% ไม่เสีย) · การ์ดกาชา ใช้ MP −v% */
  private yanSp(p: Player, sp: number): number {
    if (p.gcFx?.spCost && sp > 0) sp = Math.max(0, Math.round(sp * (1 - Math.min(90, p.gcFx.spCost) / 100)));
    const y = p.yan; if (!y || sp <= 0) return sp;
    if (y.i === "kanes" && this.procRng() * 100 < y.v) { this.yanProc(p, p.id, "kanes"); return 0; }
    return y.i === "prayat" ? Math.max(0, Math.round(sp * (1 - y.v / 100))) : sp;
  }
  /** คูลดาวน์สกิลหลังยันต์สมาธิ / หงส์ทอง (−v%) */
  private yanCd(p: Player, ms: number): number { const v = this.yv(p, "samathi") + this.yv(p, "hong"); return v ? Math.round(ms * (1 - v / 100)) : ms; }
  /** ทุก tick: น้ำมนต์ (ฟื้น v ต่อวิ) · พระเจ้าห้าพระองค์ (ทุก 10 วิ v%) · แม่ธรณี (ล้างสถานะผิดปกติทุก v วิ) */
  private yanTick(p: Player, now: number) {
    if (p.dead) return;
    for (const y of p.yans ?? []) this.yanTickOne(p, y, now);
  }
  private yanTickOne(p: Player, y: YanRoll, now: number) {
    if (y.i === "mon") { const last = p.yanCd?.mon ?? now; if (now - last >= 1000) { (p.yanCd ??= {}).mon = now; if (p.hp < p.maxHp) this.yanHeal(p, y.v * Math.min(2, Math.floor((now - last) / 1000))); } else (p.yanCd ??= {}).mon ??= now; }   // เพดาน 2 วิ: ไม่สะสมตอนไม่ได้สวม/สลบ (สลับอาวุธแล้วฮีลก้อนใหญ่)
    else if (y.i === "5phra") { if (now >= (p.yanCd?.f5 ?? 0)) { const first = p.yanCd?.f5 === undefined; (p.yanCd ??= {}).f5 = now + 10_000; if (!first && p.hp < p.maxHp) { this.yanHeal(p, p.maxHp * y.v / 100); this.yanProc(p, p.id, "5phra"); } } }
    else if (y.i === "thorani2" && STATUS_EFFECTS_ENABLED) {
      if (now >= (p.yanCd?.th ?? 0)) {
        const first = p.yanCd?.th === undefined; (p.yanCd ??= {}).th = now + y.v * 1000;
        const ab = (k: string) => k === "stun" || k === "slow" || k === "poison" || k === "armor_break" || k === "root" || k === "hit_down" || k === "burn" || k === "bleed";   // ตรึงขา/ความแม่นลด (ต้นไม้ทองคำ) · ติดไฟ (ลานเพลิง) ก็ล้าง
        const bad = (p.fx ?? []).some((x) => ab(x.kind) && x.until > now);
        if (!first && bad) { p.fx = (p.fx ?? []).filter((x) => !ab(x.kind)); this.fxChanged(p, now); this.yanProc(p, p.id, "thorani2"); }
      }
    }
  }

  // ---------- ลงยันต์ (shared/yantraConfig.ts · แพ็ก blacksmith_pack 2 · 2026-11-09) ----------
  /** สถานะต่อบัญชี (การันตี/ซื้อผ้ายันต์วันนี้) · โหลดครั้งแรกที่ใช้ · ตาราง yantra_state (migration 0057) */
  private async yanLoad(p: Player): Promise<{ pity: number; day: number; n: number }> {
    if (p.yanSt) return p.yanSt;
    let st = { pity: 0, day: 0, n: 0 };
    try {
      const r = await this.env.DB!.prepare("SELECT pity, buy_day, buy_n FROM yantra_state WHERE owner = ?").bind(p.userId).first<{ pity: number; buy_day: number; buy_n: number }>();
      if (r) st = { pity: Number(r.pity) || 0, day: Number(r.buy_day) || 0, n: Number(r.buy_n) || 0 };
    } catch (e) { console.error("yan load failed", e); throw e; }
    return (p.yanSt = st);
  }
  private yanStateSql(p: Player, st: { pity: number; day: number; n: number }, now: number) {
    return this.env.DB!.prepare("INSERT INTO yantra_state (owner, pity, buy_day, buy_n, updated_at) VALUES (?1, ?2, ?3, ?4, ?5) ON CONFLICT (owner) DO UPDATE SET pity = excluded.pity, buy_day = excluded.buy_day, buy_n = excluded.buy_n, updated_at = excluded.updated_at")
      .bind(p.userId, st.pity, st.day, st.n, now);
  }
  private yanBought(st: { day: number; n: number }, now: number): number { return st.day === thaiDayKey(now) ? st.n : 0; }
  private async yanState(p: Player) {
    if (!YAN_ENABLED || !this.env.DB) return;
    try { const st = await this.yanLoad(p); this.send(p, { t: "yan_state", pity: st.pity, bought: this.yanBought(st, Date.now()), pend: p.yanPend ? { inst: p.yanPend.inst, y: p.yanPend.y } : null }); }
    catch { /* ตารางยังไม่มี = ไม่ส่ง (หน้าจอแสดงค่าเริ่มต้น) */ }
  }
  /** สุ่มยันต์ 1 ครั้ง: ไม่มียันต์เดิม = ลงทันที · มียันต์เดิม = หักของแล้วรอเลือก (yan_pick) · ผ้ายันต์ + เบี้ยหักตอนสุ่มเสมอ */
  private async yanRoll(p: Player, msg: Extract<ClientMsg, { t: "yan_roll" }>) {
    const reqId = String(msg.reqId ?? "").slice(0, 40);
    const err = (code: YanErr) => this.send(p, { t: "yan_error", reqId, code });
    if (!YAN_ENABLED || !this.env.DB || !rollsEnabled()) { err("DISABLED"); return; }
    if (p.dead || this.forgeBusy.has(p.userId) || p.shopBusy) { err("BUSY"); return; }
    if (p.yanPend) { err("BUSY"); return; }   // ต้องเลือกยันต์ที่สุ่มค้างไว้ก่อน
    const inst = typeof msg.inst === "string" ? p.items.find((i) => i.id === msg.inst) : undefined;
    if (!inst || !EQUIP[inst.item]) { err("NO_ITEM"); return; }
    const kind = yanKindOf(EQUIP[inst.item].slot);   // อาวุธ = ตาราง 57 แบบ · เกราะ หมวก ผ้าคลุม รองเท้า = ตารางป้องกัน (2026-11-12)
    if (!kind) { err("NOT_WEAPON"); return; }
    if ((p.inv.get(YAN_ITEM) ?? 0) < 1) { err("NO_CLOTH"); return; }
    if (p.money < YAN_COST) { err("NO_MONEY"); return; }
    let st: { pity: number; day: number; n: number };
    try { st = await this.yanLoad(p); } catch { err("SAVE_FAILED"); return; }
    if (this.players.get(p.id) !== p) return;
    // ตรวจซ้ำหลังรอโหลด (คำขออื่นอาจทำงานระหว่างนั้น): ไม่ว่าง/มีรอเลือก/ชิ้นหาย/ของหรือเบี้ยไม่พอ
    if (p.dead || this.forgeBusy.has(p.userId) || p.shopBusy || p.yanPend) { err("BUSY"); return; }
    if (!p.items.includes(inst)) { err("NO_ITEM"); return; }
    if ((p.inv.get(YAN_ITEM) ?? 0) < 1) { err("NO_CLOTH"); return; }
    if (p.money < YAN_COST) { err("NO_MONEY"); return; }
    const now = Date.now(), r = rollYan(st.pity, Math.random, kind), old = inst.roll?.y ?? null, apply = !old;
    const base: GearRoll = inst.roll ?? { q: 0, m: 1, x: [] };
    const next: GearRoll = { ...base, y: r.y };
    const st2 = { ...st, pity: r.pity }, left = (p.inv.get(YAN_ITEM) ?? 0) - 1;
    this.forgeBusy.add(p.userId); p.shopBusy = "forge";
    try {
      const db = this.env.DB;
      await db.batch([
        ...(apply ? [db.prepare("UPDATE item_instances SET roll = ?1 WHERE id = ?2 AND owner_id = ?3").bind(rollJson(next), inst.id, p.userId)] : []),
        db.prepare(UPSERT_STACK_SQL).bind(p.userId, YAN_ITEM, left),
        db.prepare("UPDATE characters SET money = ? WHERE user_id = ?").bind(p.money - YAN_COST, p.userId),
        this.yanStateSql(p, st2, now),
      ]);
    } catch (e) { console.error("yan roll save failed", e); err("SAVE_FAILED"); return; }
    finally { this.forgeBusy.delete(p.userId); if (p.shopBusy === "forge") p.shopBusy = null; }
    if (this.players.get(p.id) !== p) return;
    p.inv.set(YAN_ITEM, Math.max(0, (p.inv.get(YAN_ITEM) ?? 0) - 1));
    p.money -= YAN_COST; econ("yan_roll", -YAN_COST);
    p.yanSt = st2;
    if (apply) { if (p.items.includes(inst)) inst.roll = next; }
    else p.yanPend = { inst: inst.id, y: r.y };
    if (apply && inst.slot) this.gearChanged(p);
    else { this.send(p, { t: "stats", self: this.stats(p) }); this.send(p, { t: "inv", items: this.invOf(p) }); }
    this.send(p, { t: "yan_result", reqId, kind: "roll", inst: inst.id, y: r.y, old, applied: apply, forced: r.forced, pity: st2.pity, cost: YAN_COST });
    const d = YAN_BY_ID.get(r.y.i);
    if (apply) this.yanAnnounce(p, inst, r.y);
    this.questInvChanged(p);
  }
  /** ประกาศแชทเมื่อยันต์ตำนานลงบนอาวุธ/ชุดจริง (ลงทันที หรือเลือกใช้ยันต์ใหม่) */
  private yanAnnounce(p: Player, inst: ItemInst, y: YanRoll) {
    const d = YAN_BY_ID.get(y.i);
    if (d && d.t === "l" && this.env.CHAT_HUB) void this.chatHub().announce(`✨ ${p.name} ได้${d.name} (ตำนาน) ลงบน [#1]!`, inst.enhance, [this.itemSnapOf(inst.item, inst)]).catch(() => {});
  }
  /** เลือกยันต์ที่สุ่มค้างไว้: keep = คงยันต์เดิม (ไม่เขียนอะไร) · ใช้ยันต์ใหม่ = เขียน roll */
  private async yanPick(p: Player, msg: Extract<ClientMsg, { t: "yan_pick" }>) {
    const reqId = String(msg.reqId ?? "").slice(0, 40);
    const err = (code: YanErr) => this.send(p, { t: "yan_error", reqId, code });
    const pend = p.yanPend;
    if (!pend) { err("NO_PENDING"); return; }
    const inst = p.items.find((i) => i.id === pend.inst);
    if (msg.keep || !inst) { p.yanPend = undefined; this.send(p, { t: "yan_result", reqId, kind: "pick", inst: pend.inst, keep: true, y: inst?.roll?.y ?? null }); return; }
    if (p.dead || this.forgeBusy.has(p.userId) || p.shopBusy) { err("BUSY"); return; }
    const next: GearRoll = { ...(inst.roll ?? { q: 0, m: 1, x: [] }), y: pend.y };
    this.forgeBusy.add(p.userId); p.shopBusy = "forge";
    try { await this.env.DB!.prepare("UPDATE item_instances SET roll = ?1 WHERE id = ?2 AND owner_id = ?3").bind(rollJson(next), inst.id, p.userId).run(); }
    catch (e) { console.error("yan pick save failed", e); err("SAVE_FAILED"); return; }
    finally { this.forgeBusy.delete(p.userId); if (p.shopBusy === "forge") p.shopBusy = null; }
    if (this.players.get(p.id) !== p) return;
    p.yanPend = undefined;
    if (p.items.includes(inst)) inst.roll = next;
    if (inst.slot) this.gearChanged(p); else this.send(p, { t: "inv", items: this.invOf(p) });
    this.send(p, { t: "yan_result", reqId, kind: "pick", inst: inst.id, keep: false, y: pend.y });
    this.yanAnnounce(p, inst, pend.y);
  }
  /** ซื้อผ้ายันต์ n ผืน: ราคาขั้นบันได · จำกัดต่อวันต่อบัญชี (รีเซ็ตเที่ยงคืนไทย) */
  private async yanBuy(p: Player, msg: Extract<ClientMsg, { t: "yan_buy" }>) {
    const reqId = String(msg.reqId ?? "").slice(0, 40);
    const err = (code: YanErr) => this.send(p, { t: "yan_error", reqId, code });
    if (!YAN_ENABLED || !this.env.DB) { err("DISABLED"); return; }
    if (p.dead || this.forgeBusy.has(p.userId) || p.shopBusy) { err("BUSY"); return; }
    const n = typeof msg.n === "number" ? Math.floor(msg.n) : 0;
    if (!(n >= 1 && n <= YAN_SHOP.maxPerDay)) { err("BAD_N"); return; }
    let st: { pity: number; day: number; n: number };
    try { st = await this.yanLoad(p); } catch { err("SAVE_FAILED"); return; }
    if (this.players.get(p.id) !== p) return;
    if (p.dead || this.forgeBusy.has(p.userId) || p.shopBusy) { err("BUSY"); return; }   // ตรวจซ้ำหลังรอโหลด
    st = p.yanSt ?? st;
    const now = Date.now(), day = thaiDayKey(now), had = this.yanBought(st, now);
    if (had + n > YAN_SHOP.maxPerDay) { err("SHOP_LIMIT"); return; }
    const cost = yanShopTotal(had, n);
    if (p.money < cost) { err("NO_MONEY"); return; }
    const st2 = { ...st, day, n: had + n }, have = p.inv.get(YAN_ITEM) ?? 0;
    this.forgeBusy.add(p.userId); p.shopBusy = "forge";
    try {
      const db = this.env.DB;
      await db.batch([
        db.prepare(UPSERT_STACK_SQL).bind(p.userId, YAN_ITEM, have + n),
        db.prepare("UPDATE characters SET money = ? WHERE user_id = ?").bind(p.money - cost, p.userId),
        this.yanStateSql(p, st2, now),
      ]);
    } catch (e) { console.error("yan buy save failed", e); err("SAVE_FAILED"); return; }
    finally { this.forgeBusy.delete(p.userId); if (p.shopBusy === "forge") p.shopBusy = null; }
    if (this.players.get(p.id) !== p) return;
    p.inv.set(YAN_ITEM, (p.inv.get(YAN_ITEM) ?? 0) + n);
    p.money -= cost; econ("yan_buy", -cost);
    p.yanSt = st2;
    this.send(p, { t: "stats", self: this.stats(p) });
    this.send(p, { t: "inv", items: this.invOf(p) });
    this.send(p, { t: "yan_result", reqId, kind: "buy", n, cost, bought: st2.n });
    this.questInvChanged(p);
  }

  private async forgeUp(p: Player, msg: Extract<ClientMsg, { t: "forge_up" }>) {
    const reqId = String(msg.reqId ?? "").slice(0, 40);
    if (!FORGE_ENABLED || !this.env.DB || !rollsEnabled()) { this.forgeErr(p, reqId, "DISABLED"); return; }
    if (p.dead || this.forgeBusy.has(p.userId) || p.shopBusy) { this.forgeErr(p, reqId, "BUSY"); return; }
    const inst = typeof msg.inst === "string" ? p.items.find((i) => i.id === msg.inst) : undefined;
    if (!inst) { this.forgeErr(p, reqId, "CANT_UP"); return; }
    const from = inst.roll?.q ?? 0, up = upgradeStone(inst.item, from);
    if (!up) { this.forgeErr(p, reqId, "CANT_UP"); return; }
    const want = pickUpgradeStone(up, (id) => pooledCount(id, this.invCount(p))), stone = want ? pooledSplit(want, 1, this.invCount(p))[0][0] : null;   // หินแดงผูกตัวละคร (รางวัลล็อกอิน) ใช้ก่อน   // ส้ม→แดง: หินแดง T เดียวกันก่อน · ไม่มี = หินแดงแบบเดิม (ทุก T)
    if (!stone) { this.forgeErr(p, reqId, "NO_STONE"); return; }
    if (p.money < UPGRADE_MONEY) { this.forgeErr(p, reqId, "NO_MONEY"); return; }   // ค่าเลื่อนขั้น 1M เบี้ยต่อครั้ง (2026-10-31)
    const have = p.inv.get(stone) ?? 0;
    const success = Math.random() * 100 < up.rate;
    const next = success ? upgradeRoll(inst.roll, rollTierOf(inst.item, forgeTier(inst.item)), up.to, Math.random, offKindOf(inst.item)) : null;   // สเกลออฟตามเลเวล (เทียร์ใหม่: rollTier)
    this.forgeBusy.add(p.userId); p.shopBusy = "forge";
    try {
      const db = this.env.DB;
      await db.batch([
        ...(next ? [db.prepare("UPDATE item_instances SET roll = ?1 WHERE id = ?2 AND owner_id = ?3").bind(rollJson(next), inst.id, p.userId)] : []),
        db.prepare(UPSERT_STACK_SQL).bind(p.userId, stone, have - 1),
        db.prepare("UPDATE characters SET money = ? WHERE user_id = ?").bind(p.money - UPGRADE_MONEY, p.userId),
      ]);
    } catch (e) { console.error("forge up save failed", e); this.forgeErr(p, reqId, "SAVE_FAILED"); return; }
    finally { this.forgeBusy.delete(p.userId); if (p.shopBusy === "forge") p.shopBusy = null; }
    if (!this.players.has(p.id)) return;
    p.inv.set(stone, Math.max(0, (p.inv.get(stone) ?? 0) - 1));
    p.money -= UPGRADE_MONEY; econ("forge_up", -UPGRADE_MONEY);
    this.send(p, { t: "stats", self: this.stats(p) });
    if (next && p.items.includes(inst)) inst.roll = next;
    if (next && inst.slot) this.gearChanged(p);   // สวมอยู่: ค่าพลังเปลี่ยนทันที (ส่ง inv/stats ให้เอง)
    else this.send(p, { t: "inv", items: this.invOf(p) });
    this.send(p, { t: "forge_result", reqId, kind: "up", success, stone, inst: inst.id, from, to: success ? up.to : from, ...(next ? { roll: next } : {}) });
    if (success) this.spass.count(p, "gradeup", 1);   // Siam Pass: เลื่อนคุณภาพสำเร็จ
    if (success && this.env.CHAT_HUB) void this.chatHub().announce(`🎉 ${p.name} เลื่อนคุณภาพสำเร็จ [#1] เป็นสีแดง!`, inst.enhance, [this.itemSnapOf(inst.item, inst)]).catch(() => {});   // ประกาศทั้งเซิร์ฟเหมือนตีบวกสูง (blacksmith v2)
    if (success && up.to === 5) this.achs.redUp(p);   // ความสำเร็จ: เลื่อนคุณภาพเป็นสีแดง
    this.questInvChanged(p);
  }

  /** หลอมหิน (ผู้ใช้สั่ง 2026-10-19): หินสีเดียวกัน T เดียวกัน 5 ก้อน → หินสีถัดไป T เดียวกัน 1 ก้อน (สำเร็จเสมอ) · หินที่ล็อกไว้หลอมไม่ได้ */
  private async forgeStone(p: Player, msg: Extract<ClientMsg, { t: "forge_stone" }>) {
    const reqId = String(msg.reqId ?? "").slice(0, 40);
    if (!FORGE_ENABLED || !STONE_MERGE_ENABLED || !this.env.DB) { this.forgeErr(p, reqId, "DISABLED"); return; }
    if (p.dead || this.forgeBusy.has(p.userId) || p.shopBusy) { this.forgeErr(p, reqId, "BUSY"); return; }
    const src = typeof msg.stone === "string" ? msg.stone.slice(0, 40) : "";
    const have = p.inv.get(src) ?? 0;
    const plan = planStoneMerge(src, have);
    if (!plan.ok) { this.forgeErr(p, reqId, plan.code); return; }
    if (isLockedIn(p.quests.locks, src, null)) { this.forgeErr(p, reqId, "LOCKED"); return; }   // ล็อกไว้ = หลอมไม่ได้
    const dest = p.inv.get(plan.to) ?? 0;
    if (matRoom(plan.to, dest) < 1) { this.forgeErr(p, reqId, "STONE_FULL"); return; }
    this.forgeBusy.add(p.userId); p.shopBusy = "forge";
    try {
      const db = this.env.DB;
      await db.batch([
        db.prepare(UPSERT_STACK_SQL).bind(p.userId, src, have - FORGE_INPUT),
        db.prepare(UPSERT_STACK_SQL).bind(p.userId, plan.to, dest + 1),
      ]);
    } catch (e) { console.error("forge stone save failed", e); this.forgeErr(p, reqId, "SAVE_FAILED"); return; }
    finally { this.forgeBusy.delete(p.userId); if (p.shopBusy === "forge") p.shopBusy = null; }
    if (!this.players.has(p.id)) return;
    p.inv.set(src, Math.max(0, (p.inv.get(src) ?? 0) - FORGE_INPUT));
    p.inv.set(plan.to, (p.inv.get(plan.to) ?? 0) + 1);
    this.send(p, { t: "inv", items: this.invOf(p) });
    this.send(p, { t: "forge_result", reqId, kind: "stone", success: true, stone: plan.to, from_stone: src });
    this.questInvChanged(p);
  }

  /** ยันต์รีออฟ: เลือกอุปกรณ์ในกระเป๋า (ไม่ใช่ชิ้นที่สวมอยู่) ที่มีออฟ → สุ่มบรรทัดออฟใหม่ทั้งหมด · ค่าหลัก/คุณภาพเดิม · หักยันต์ 1 ใบ */
  private async useRerollScroll(p: Player, item: string, instId: unknown) {
    if (item !== REROLL_SCROLL_ITEM || p.dead || (p.inv.get(item) ?? 0) < 1 || this.genderBusy.has(p.userId)) return;
    if (SMITH_REROLL_ENABLED) { this.send(p, { t: "notice", text: "ใช้ยันต์รีออฟที่ช่างตีบวก หน้ารีออฟ" }); return; }   // รีออฟย้ายไปช่างตีบวก (ช่วงค่า 4 ระดับ + เบี้ย · ผู้ใช้สั่ง 2026-11-01) · ทางเดิมจากกระเป๋าข้ามกติกาใหม่
    if (typeof instId !== "string") { this.send(p, { t: "notice", text: "เลือกอุปกรณ์ที่ต้องการรีออฟก่อน" }); return; }
    const inst = bagOf(p.items).find((i) => i.id === instId);
    if (!inst) { this.send(p, { t: "notice", text: "ไม่พบอุปกรณ์ชิ้นนี้ในกระเป๋า (ชิ้นที่สวมอยู่ต้องถอดก่อน)" }); return; }
    const boss = BOSS_DROP_DEFS.some((d) => d.item === inst.item);
    const next = rerollOff(inst.roll, rollTierOf(inst.item), boss, Math.random, offKindOf(inst.item));   // คริเฉพาะอาวุธ
    if (!next) { this.send(p, { t: "notice", text: "อุปกรณ์ชิ้นนี้ไม่มีออฟ รีออฟไม่ได้" }); return; }
    // ค่าออฟ (roll) ถูก "เขียนครั้งเดียว" ตอนได้ของ: save ปกติ (ทั้งแบบเต็ม/ส่วนต่าง) ไม่อัปเดตคอลัมน์ roll ของแถวที่มีอยู่ → ต้องเขียนตรงเอง ไม่งั้นเข้าห้องใหม่/ดันเจี้ยนแล้วออฟกลับเป็นของเดิม
    // เขียน D1 ก่อน (roll + จำนวนยันต์ที่เหลือใน batch เดียว) แล้วค่อยเปลี่ยนในหน่วยความจำ · ชิ้นที่เพิ่งได้ยังไม่ถูก save (ไม่มีแถว) = UPDATE ไม่โดนแถวไหน แต่ save ครั้งแรกจะเขียน roll จากหน่วยความจำให้เอง
    if (!this.env.DB || !rollsEnabled()) { this.send(p, { t: "notice", text: "ใช้ยันต์รีออฟไม่ได้ในตอนนี้" }); return; }
    const left = Math.max(0, (p.inv.get(item) ?? 0) - 1);
    this.genderBusy.add(p.userId);
    try {
      const db = this.env.DB;
      await db.batch([
        db.prepare("UPDATE item_instances SET roll = ?1 WHERE id = ?2 AND owner_id = ?3").bind(rollJson(next), inst.id, p.userId),
        db.prepare(UPSERT_STACK_SQL).bind(p.userId, item, left),
      ]);
    } catch (e) { console.error("reroll save failed", e); this.send(p, { t: "notice", text: "รีออฟไม่สำเร็จ ลองใหม่อีกครั้ง (ยันต์ไม่หาย)" }); return; }
    finally { this.genderBusy.delete(p.userId); }
    if (!this.players.has(p.id) || !bagOf(p.items).some((i) => i === inst)) return;
    inst.roll = next;
    p.inv.set(item, left);
    this.send(p, { t: "inv", items: this.invOf(p) });
    this.send(p, { t: "notice", text: `รีออฟ ${ITEMS[inst.item]?.name ?? "อุปกรณ์"} แล้ว: ${next.x.map((l) => rollLineText(l)).join(" · ")}` });
    this.questInvChanged(p);
  }
  /** บัตรเปลี่ยนชื่อ: ตรวจชื่อ (NAME_RE · ไม่ซ้ำไม่สนตัวพิมพ์เล็ก/ใหญ่ ทั้งตัวละครที่เล่นอยู่และช่องเก็บ) เขียน D1 ก่อน แล้วค่อยหักบัตร + เปลี่ยนชื่อในห้อง */
  private async useRenameCard(p: Player, item: string, nameRaw: unknown) {
    if ((item !== RENAME_CARD_ITEM && item !== `${RENAME_CARD_ITEM}_cb`) || p.dead || (p.inv.get(item) ?? 0) < 1 || this.genderBusy.has(p.userId)) return;
    if (!this.env.DB || !p.dbName) { this.send(p, { t: "notice", text: "ใช้บัตรเปลี่ยนชื่อไม่ได้ในตอนนี้" }); return; }
    if (typeof nameRaw !== "string") { this.send(p, { t: "notice", text: "ใส่ชื่อใหม่ก่อนกดใช้บัตร" }); return; }
    this.genderBusy.add(p.userId);   // ล็อกเดียวกับบัตรเปลี่ยนเพศ: ไม่ให้ใช้บัตรสองใบพร้อมกัน
    try {
      const r = await renameLive(this.env.DB as unknown as CDb, p.userId, p.dbName, nameRaw);
      if (!r.ok) { this.send(p, { t: "notice", text: r.error }); return; }
      if (!this.players.has(p.id)) return;
      p.name = r.name; p.dbName = r.name;
      p.inv.set(item, Math.max(0, (p.inv.get(item) ?? 0) - 1));
      p.saved = null;
      this.send(p, { t: "inv", items: this.invOf(p) });
      this.broadcast({ t: "look", e: this.view(p) });   // ชื่อเหนือหัวของทุกคนเปลี่ยนทันที
      this.chatPresence(p);
      this.send(p, { t: "notice", text: `เปลี่ยนชื่อเป็น "${r.name}" แล้ว (แถบสถานะจะแสดงชื่อใหม่เมื่อเข้าเกมครั้งถัดไป)` });
      this.questInvChanged(p);
    } catch (e) { console.error("rename card failed", e); this.send(p, { t: "notice", text: "ใช้บัตรเปลี่ยนชื่อไม่สำเร็จ ลองใหม่อีกครั้ง" }); }
    finally { this.genderBusy.delete(p.userId); }
  }
  /** ตั้งกรอบชื่อ (undefined = ไม่ใส่) แล้วบอกทุกคนในแมพ */
  private setNameplate(p: Player, kind: NameplateKind | undefined) {
    if (p.npKind === kind) return;
    p.npKind = kind;
    this.broadcast({ t: "nameplate", id: p.id, kind: kind ?? null });
  }
  /** กรอบชื่อ: กดไอเท็ม = ใส่ (แทนแบบที่ใส่อยู่) หรือถอดถ้าแบบนี้ใส่อยู่แล้ว · ต้องมีไอเท็มในกระเป๋า */
  private toggleNameplate(p: Player, item: string) {
    const n = nameplateByItem(item);
    if (p.dead || !n || (p.inv.get(item) ?? 0) < 1) return;
    const on = p.npKind !== n.kind;
    p.quests.npSel = on ? n.kind : "off";
    this.setNameplate(p, on ? n.kind : undefined);
    this.send(p, { t: "notice", text: on ? `ใส่${n.name}แล้ว` : `ถอด${n.name}แล้ว` });
  }
  /** ตั้งปีกที่สวมอยู่ (undefined = ไม่สวม) แล้วบอกทุกคนในแมพ */
  private setWing(p: Player, kind: WingKind | undefined) {
    if (p.wingKind === kind) return;
    const statsBefore = wgStatBonus(p.wingKind), prevWing = p.wingKind;
    p.wingKind = kind;
    this.perksSync(p);   // ป้ายโบนัสปีก (แสดงผล)
    this.broadcast(kind ? { t: "wing", id: p.id, on: true, kind } : { t: "wing", id: p.id, on: false });
    if (statsBefore !== wgStatBonus(kind) || isGachaWing(p.wingKind) !== isGachaWing(prevWing) || wgHpPct(p.wingKind) !== wgHpPct(prevWing) || isWbWing(p.wingKind) !== isWbWing(prevWing) || isHwWing(p.wingKind) !== isHwWing(prevWing) || loyWingPct(p.wingKind)?.atk !== loyWingPct(prevWing)?.atk || loyWingPct(p.wingKind)?.matk !== loyWingPct(prevWing)?.matk || isSpwKind(p.wingKind) !== isSpwKind(prevWing) || isSw2Kind(p.wingKind) !== isSw2Kind(prevWing)) { this.recalc(p); this.send(p, { t: "stats", self: this.stats(p) }); }   // ปีกกาชา: ค่าพลังตามระดับ (สลับฟ้า↔ม่วงก็คิดใหม่)
  }

  // ---------- กาชาปีก (shared/wingGacha.ts · ผู้ใช้สั่ง 2026-10-21) ----------
  private wgErr(p: Player, reqId: string, code: string, text: string) { this.send(p, { t: "wg_err", reqId, code, text }); }
  /** ปีกกาชาที่ตัวละครนี้มี (จาก mall_log เหมือนปีกร้านทอง) */
  private wgOwned(counts: Record<string, number>): string[] { return GACHA_WINGS.filter((w) => (counts[w.product] ?? 0) > 0).map((w) => w.kind); }
  private async wgEnsure(p: Player): Promise<boolean> {
    if (p.wg) return true;
    try {
      const raw = await wgLoad(this.env.DB as unknown as PDb, await this.ownerKey(p));
      if (!this.players.has(p.id)) return false;
      p.wg ??= { state: parseWg(raw), busy: null, done: new Map(), times: [] };
      return true;
    } catch (e) { console.error("wing gacha load failed (ยังไม่ลง migration 0045?)", String(e)); return false; }
  }
  private async wgOpen(p: Player): Promise<void> {
    const off: ServerMsg = { t: "wg_state", ready: false, gold: 0, owned: [], state: parseWg(null) };
    if (!MALL_ENABLED || !this.env.DB || !(await this.wgEnsure(p))) { this.send(p, off); return; }
    const row = await loadMall(this.env.DB as unknown as PDb, p.userId, await this.ownerKey(p));
    this.send(p, row ? { t: "wg_state", ready: true, gold: row.gold, money: p.money, owned: this.wgOwned(row.counts), state: p.wg!.state } : off);
  }
  /** ได้ปีก (ดวงดี/ประกอบ): ไอเทมเข้าช่องมอล + ประกาศทั้งเซิร์ฟ */
  private wgGotWing(p: Player, kind: string) {
    const w = gachaWingByKind(kind);
    if (!w) return;
    if ((p.inv.get(w.item) ?? 0) < 1) this.give(p, w.item, 1);
    this.send(p, { t: "notice", text: `ได้รับ${w.th}! · อยู่ในกระเป๋า (แท็บมอล) กดใส่ได้` });
    if (this.env.CHAT_HUB) void this.chatHub().announce(`🪽 ${p.name} ได้รับ${w.th} (${tierDef(w.tier).name}) จากกาชาปีก!`, w.tier === 5 ? 10 : 8).catch(() => {});
  }
  private wgGate(p: Player, reqId: unknown, now: number): string | null {
    const id = typeof reqId === "string" && reqId.length >= 1 && reqId.length <= 64 ? reqId : null;
    if (!id) { this.wgErr(p, "", "BAD_REQUEST", "คำขอไม่ถูกต้อง"); return null; }
    const g = p.wg!;
    const prev = g.done.get(id);
    if (prev) { this.send(p, prev); return null; }   // กดซ้ำ: ผลเดิม ไม่หักซ้ำ
    if (g.busy) { if (g.busy !== id) this.wgErr(p, id, "BUSY", "กำลังสุ่มอยู่"); return null; }
    g.times = g.times.filter((t) => now - t < 10_000);
    if (g.times.length >= 8) { this.wgErr(p, id, "RATE_LIMITED", "กดเร็วเกินไป รอสักครู่"); return null; }
    g.times.push(now);
    return id;
  }
  private async wgPull(p: Player, n: 1 | 10, reqId: unknown, now: number, cur: "gold" | "bia" = "gold"): Promise<void> {
    if (!MALL_ENABLED || !this.env.DB || p.dead) { this.wgErr(p, String(reqId ?? ""), "DISABLED", "ระบบกาชายังไม่เปิด"); return; }
    if (!(await this.wgEnsure(p))) { this.wgErr(p, String(reqId ?? ""), "NOT_READY", "ระบบกาชายังไม่พร้อม ลองใหม่อีกครั้ง"); return; }
    const id = this.wgGate(p, reqId, now);
    if (!id) return;
    const g = p.wg!;
    g.busy = id;
    try {
      const db = this.env.DB as unknown as PDb, owner = await this.ownerKey(p);
      const row = await loadMall(db, p.userId, owner);
      if (!row) { this.wgErr(p, id, "NOT_READY", "ระบบกาชายังไม่พร้อม ลองใหม่อีกครั้ง"); return; }
      if (cur === "bia" && !WG_BIA_ENABLED) { this.wgErr(p, id, "DISABLED", "ปิดการสุ่มด้วยเบี้ยแล้ว"); return; }
      if (cur === "bia") {   // สุ่มด้วยเบี้ย (ผู้ใช้สั่ง 2026-10-22): หักเบี้ยตัวละคร · ไม่คืนเบี้ย · ครบทุกใบแล้วสุ่มไม่ได้
        const costB = WG_BIA_PRICE * n, ownedB = new Set(this.wgOwned(row.counts));
        if (p.shopBusy || p.reviveBusy) { this.wgErr(p, id, "BUSY", "กำลังทำรายการอื่นอยู่ ลองใหม่อีกครั้ง"); return; }
        if (p.money < costB) { this.wgErr(p, id, "NOT_ENOUGH_MONEY", `เบี้ยไม่พอ (ต้องใช้ ${costB.toLocaleString("en-US")} เบี้ย)`); return; }
        if (wgBiaPoolDone(g.state, ownedB)) { this.wgErr(p, id, "ALL_DONE", "สะสมปีกหายาก/มหากาพย์ครบทุกใบแล้ว สุ่มด้วยเบี้ยต่อไม่ได้"); return; }
        const planB = planPulls(g.state, ownedB, n, Math.random, now, "bia");
        p.shopBusy = `wg:${id}`;   // ล็อกรวมของ/เบี้ย ระหว่างรอฐาน (กันซื้อตลาด/ฝากเบี้ยซ้อนจนเบี้ยติดลบ)
        try { await this.env.DB.batch(wgBiaPullStatements(db, { userId: p.userId, owner, req: id, n, moneyAfter: p.money - costB, state: JSON.stringify(planB.state), newWings: planB.newWings, now }) as unknown as D1PreparedStatement[]); }
        catch (e) { console.error("wing gacha bia pull failed", e); this.wgErr(p, id, "SAVE_FAILED", "สุ่มไม่สำเร็จ ลองใหม่อีกครั้ง (ไม่เสียเบี้ย)"); return; }
        finally { if (p.shopBusy === `wg:${id}`) p.shopBusy = null; }
        p.money -= costB; econ("wing_gacha", -costB); p.saved = null;
        g.state = planB.state;
        for (const k of planB.newWings) { ownedB.add(k); this.wgGotWing(p, k); }
        if (planB.newWings.length) this.send(p, { t: "inv", items: this.invOf(p) });
        this.send(p, { t: "stats", self: this.stats(p) });
        const okB: ServerMsg = { t: "wg_result", reqId: id, results: planB.results, newWings: planB.newWings, refund: 0, gold: row.gold, money: p.money, owned: [...ownedB], state: g.state };
        g.done.set(id, okB); if (g.done.size > 20) g.done.delete(g.done.keys().next().value!);
        this.send(p, okB);
        return;
      }
      const cost = n === 10 ? WG_PRICE_10 : WG_PRICE_1;
      if (row.gold < cost) { this.wgErr(p, id, "NOT_ENOUGH_GOLD", `ทองไม่พอ (ต้องใช้ ${cost} ทอง)`); return; }
      const owned = new Set(this.wgOwned(row.counts));
      const plan = planPulls(g.state, owned, n, Math.random, now);
      let res: { meta?: { changes?: number } }[];
      try {
        res = await this.env.DB.batch(wgPullStatements(db, { userId: p.userId, owner, req: id, n, cost, refund: plan.refund, state: JSON.stringify(plan.state), newWings: plan.newWings, now }) as unknown as D1PreparedStatement[]);
      } catch (e) { console.error("wing gacha pull failed", e); this.wgErr(p, id, "SAVE_FAILED", "สุ่มไม่สำเร็จ ลองใหม่อีกครั้ง (ไม่เสียทอง)"); return; }
      if ((res[0]?.meta?.changes ?? 0) < 1) { this.wgErr(p, id, "NOT_ENOUGH_GOLD", `ทองไม่พอ (ต้องใช้ ${cost} ทอง)`); return; }
      g.state = plan.state;
      for (const k of plan.newWings) { owned.add(k); this.wgGotWing(p, k); }
      if (plan.newWings.length) { p.saved = null; this.send(p, { t: "inv", items: this.invOf(p) }); }
      const ok: ServerMsg = { t: "wg_result", reqId: id, results: plan.results, newWings: plan.newWings, refund: plan.refund, gold: row.gold - cost + plan.refund, owned: [...owned], state: g.state };
      g.done.set(id, ok); if (g.done.size > 20) g.done.delete(g.done.keys().next().value!);
      this.send(p, ok);
      const fresh = await loadMall(db, p.userId, owner);
      if (fresh) this.send(p, this.mallStateMsg(p, fresh));   // ทองบนแถบ/หน้าร้านทอง
    } finally { g.busy = null; }
  }
  private async wgAssemble(p: Player, kind: unknown, reqId: unknown, now: number): Promise<void> {
    if (!MALL_ENABLED || !this.env.DB || p.dead) { this.wgErr(p, String(reqId ?? ""), "DISABLED", "ระบบกาชายังไม่เปิด"); return; }
    if (!(await this.wgEnsure(p))) { this.wgErr(p, String(reqId ?? ""), "NOT_READY", "ระบบกาชายังไม่พร้อม ลองใหม่อีกครั้ง"); return; }
    const id = this.wgGate(p, reqId, now);
    if (!id) return;
    const g = p.wg!;
    g.busy = id;
    try {
      const db = this.env.DB as unknown as PDb, owner = await this.ownerKey(p);
      const row = await loadMall(db, p.userId, owner);
      if (!row) { this.wgErr(p, id, "NOT_READY", "ระบบกาชายังไม่พร้อม ลองใหม่อีกครั้ง"); return; }
      const owned = new Set(this.wgOwned(row.counts)), w = gachaWingByKind(kind);
      const next = planAssemble(g.state, owned, kind);
      if (!w || !next) { this.wgErr(p, id, owned.has(String(kind)) ? "ALREADY_OWNED" : "NOT_ENOUGH", owned.has(String(kind)) ? "มีปีกนี้แล้ว" : "ชิ้นส่วนยังไม่ครบ"); return; }
      let res: { meta?: { changes?: number } }[];
      try { res = await this.env.DB.batch(wgAssembleStatements(db, { owner, req: id, kind: w.kind, state: JSON.stringify(next), now }) as unknown as D1PreparedStatement[]); }
      catch (e) { console.error("wing gacha assemble failed", e); this.wgErr(p, id, "SAVE_FAILED", "ประกอบไม่สำเร็จ ลองใหม่อีกครั้ง"); return; }
      if ((res[0]?.meta?.changes ?? 0) < 1) { this.wgErr(p, id, "ALREADY_OWNED", "มีปีกนี้แล้ว"); return; }
      g.state = next; owned.add(w.kind);
      this.wgGotWing(p, w.kind);
      p.saved = null; this.send(p, { t: "inv", items: this.invOf(p) });
      const ok: ServerMsg = { t: "wg_result", reqId: id, results: [], newWings: [w.kind], refund: 0, gold: row.gold, owned: [...owned], state: g.state };
      g.done.set(id, ok);
      this.send(p, ok);
    } finally { g.busy = null; }
  }
  /** ปีกคอสตูม: กดไอเท็ม = สวม (แทนแบบที่สวมอยู่) หรือถอดถ้าแบบนี้สวมอยู่แล้ว · ไอเท็มไม่หาย (ต้องมีในกระเป๋า) */
  private toggleWing(p: Player, item: string) {
    const w = wingByItem(item);
    if (p.dead || !w || (p.inv.get(item) ?? 0) < 1) return;
    if (item === SPW_ITEM) {   // ปีก Siam Pass: 1 ไอเทม 6 สี · สวมด้วยสีที่เลือกไว้ล่าสุด · สวมสีไหนอยู่ก็ถอด
      const on = !isSpwKind(p.wingKind), k = spwKind(spwColorPick(p.quests.spwCol));
      p.quests.wingSel = on ? k : "off";
      this.setWing(p, on ? k : undefined);
      this.send(p, { t: "notice", text: on ? `สวม${SPW_NAME}แล้ว` : `ถอด${SPW_NAME}แล้ว` });
      return;
    }
    if (item === SW2_ITEM) {   // ปีกสายน้ำ (Siam Pass ฤดู 2): 1 ไอเทม 4 สี · สวมด้วยสีที่เลือกไว้ล่าสุด · สวมสีไหนอยู่ก็ถอด
      const on = !isSw2Kind(p.wingKind), k = sw2Kind(sw2ColorPick(p.quests.sw2Col));
      p.quests.wingSel = on ? k : "off";
      this.setWing(p, on ? k : undefined);
      this.send(p, { t: "notice", text: on ? `สวม${SW2_NAME}แล้ว` : `ถอด${SW2_NAME}แล้ว` });
      return;
    }
    const on = p.wingKind !== w.kind;
    p.quests.wingSel = on ? w.kind : "off";
    this.setWing(p, on ? w.kind : undefined);
    this.send(p, { t: "notice", text: on ? `สวม${w.name}แล้ว` : `ถอด${w.name}แล้ว` });
  }
  /** ปีก Siam Pass: เปลี่ยนสี (ฟรี ทุกเมื่อ) แล้วสวมปีกสีนั้นทันที · ต้องมีปีกในกระเป๋า · สีเก็บใน quests (เข้าเกมใหม่/คนอื่นเห็นสีเดียวกัน) */
  private spwColor(p: Player, color: unknown, now: number) {
    if (isSw2Color(color)) { this.sw2Color(p, color, now); return; }   // สีปีกสายน้ำ (ฤดู 2 · ชื่อสีไม่ซ้ำกับฤดู 1)
    if (p.dead || now - (p.spwAt ?? 0) < 250) return;
    const bad = spwColorCheck(color, (i) => p.inv.get(i) ?? 0);
    if (bad) { this.send(p, { t: "notice", text: bad }); return; }
    p.spwAt = now;
    const c = color as SpwColor, k = spwKind(c), was = p.wingKind;
    p.quests.spwCol = c; p.quests.wingSel = k; p.saved = null;
    this.setWing(p, k);
    if (!isSpwKind(was)) this.send(p, { t: "notice", text: `สวม${SPW_NAME} (${SPW_COLOR_INFO[c].th}) แล้ว` });
  }
  /** ปีกสายน้ำ (Siam Pass ฤดู 2): เปลี่ยนสี 4 สี (ฟรี ทุกเมื่อ) แล้วสวมสีนั้น · ต้องมีปีกในกระเป๋า (เก็บเข้าสมุดแล้ว = ไม่มีในกระเป๋า เปลี่ยนไม่ได้) */
  private sw2Color(p: Player, color: unknown, now: number) {
    if (p.dead || now - (p.spwAt ?? 0) < 250) return;
    const bad = sw2ColorCheck(color, (i) => p.inv.get(i) ?? 0);
    if (bad) { this.send(p, { t: "notice", text: bad }); return; }
    p.spwAt = now;
    const c = color as Sw2Color, k = sw2Kind(c), was = p.wingKind;
    p.quests.sw2Col = c; p.quests.wingSel = k; p.saved = null;
    this.setWing(p, k);
    if (!isSw2Kind(was)) this.send(p, { t: "notice", text: `สวม${SW2_NAME} (${SW2_COLOR_INFO[c].th}) แล้ว` });
  }
  /** ตั้งสกินอาวุธที่ใส่อยู่ (undefined = ไม่ใส่) แล้วบอกทุกคนในแมพ */
  private setWeaponSkin(p: Player, kind: WeaponSkinKind | undefined) {
    if (p.wskinKind === kind) return;
    p.wskinKind = kind;
    this.broadcast(kind ? { t: "wskin", id: p.id, on: true, kind } : { t: "wskin", id: p.id, on: false });
  }
  /** ตั้งสกินชุดที่ใส่อยู่ (undefined = ไม่ใส่) แล้วบอกทุกคนในแมพ */
  private setCostume(p: Player, kind: CostumeKind | undefined) {
    if (p.costumeKind === kind) return;
    p.costumeKind = kind;
    this.broadcast({ t: "costume", id: p.id, kind: kind ?? null });
  }
  /** สกินชุด: กดไอเท็ม = ใส่/ถอด · อาชีพ/เพศไม่ตรง = ใส่ไม่ได้ (ชุดครุฑ = ดาบคู่ชายเท่านั้น) */
  /** หนี้เบี้ย: หักเบี้ยที่มีทันทีจนกว่าจะครบยอด (ใช้/เทรด/โอนไม่ได้) · แจ้งไม่ถี่กว่า 60 วิ · log ทุกครั้งที่หัก */
  private debtCollect(p: Player, now: number) {
    const d = MONEY_DEBTS[p.userId]; if (!d) return;
    const paid = p.quests.debtPaid ?? 0, take = debtTake(p.money, d.total, paid);
    if (take <= 0) return;
    p.money -= take; econ("debt", -take); p.quests.debtPaid = paid + take; p.saved = null;
    const left = d.total - p.quests.debtPaid;
    console.info("[debt]", p.userId.slice(0, 8), p.name, "take", take, "paid", p.quests.debtPaid, "left", left);
    this.send(p, { t: "stats", self: this.stats(p) });
    if (now >= (p.debtNoticeAt ?? 0)) { p.debtNoticeAt = now + 60_000; this.send(p, { t: "notice", text: left > 0 ? `${d.reason}: หักแล้ว ${p.quests.debtPaid.toLocaleString("en-US")} / ${d.total.toLocaleString("en-US")} เบี้ย · เบี้ยที่ได้ต่อจากนี้จะถูกหักจนครบ (คงเหลือ ${left.toLocaleString("en-US")})` : `${d.reason}: คืนครบแล้ว` }); }
  }
  private toggleCostume(p: Player, item: string) {
    const c = costumeByItem(item);
    if (p.dead || !c || (p.inv.get(item) ?? 0) < 1) return;
    const on = p.costumeKind !== c.kind;
    if (on && !costumeFits(c, p.cls, p.look.gender)) { this.send(p, { t: "notice", text: `${c.name}ใส่ได้เฉพาะ${c.fitText}` }); return; }
    p.quests.costumeSel = on ? c.kind : "off";
    p.saved = null;
    this.setCostume(p, on ? c.kind : undefined);
    this.send(p, { t: "notice", text: on ? `ใส่${c.name}แล้ว` : `ถอด${c.name}แล้ว` });
  }
  /** อาชีพ/เพศเปลี่ยน (บัตรเปลี่ยนอาชีพ/เพศ): ชุดที่ใส่อยู่ใส่ไม่ได้แล้ว = ถอด */
  private costumeRecheck(p: Player) {
    const c = COSTUMES.find((x) => x.kind === p.costumeKind);
    if (c && !costumeFits(c, p.cls, p.look.gender)) { p.quests.costumeSel = "off"; p.saved = null; this.setCostume(p, undefined); }
  }
  /** สกินอาวุธ: กดไอเท็ม = ใส่ (แทนแบบที่ใส่อยู่) หรือถอดถ้าแบบนี้ใส่อยู่แล้ว · ไอเท็มไม่หาย (ต้องมีในกระเป๋า) */
  private toggleWeaponSkin(p: Player, item: string) {
    const w = wskinByItem(item);
    if (p.dead || !w || (p.inv.get(item) ?? 0) < 1) return;
    const on = p.wskinKind !== w.kind;
    p.quests.wskinSel = on ? w.kind : "off";
    p.saved = null;
    this.setWeaponSkin(p, on ? w.kind : undefined);
    this.send(p, { t: "notice", text: on ? `ใส่${w.name}แล้ว` : `ถอด${w.name}แล้ว` });
  }
  /** ใช้บัตร x2 ดรอป: หัก 1 ใบ + เพิ่มเวลา 1 ชม. (นับเฉพาะตอนออนไลน์ · เก็บใน quests.dropMs พร้อมรอบ save ปกติ ไม่เพิ่มคำสั่ง D1) */
  private useDropTicket(p: Player, item: string) {
    if (p.dead || !ITEMS[item]?.dropTicket || (p.inv.get(item) ?? 0) < 1) return;
    p.inv.set(item, (p.inv.get(item) ?? 0) - 1);
    p.quests.dropMs = (p.quests.dropMs ?? 0) + (ITEMS[item].ticketMs ?? DROP_TICKET_MS);   // บัตร 1/2/3 ชม. (ผู้ใช้สั่ง 2026-10-21)
    p.dropAt = Date.now();
    this.send(p, { t: "inv", items: this.invOf(p) });
    this.send(p, { t: "drop_boost", ms: p.quests.dropMs });
    this.send(p, { t: "notice", text: `ใช้บัตร x2 ดรอปแล้ว · เหลือ ${Math.ceil(p.quests.dropMs / 60000)} นาที` });
  }
  /** ตัวคูณดรอปของผู้เล่นคนนี้ ณ ตอนนี้: กิจกรรมทั้งเซิร์ฟกับบัตรส่วนตัว ใช้ค่าที่สูงกว่า (ไม่คูณซ้อน) */
  /** โอกาสดรอปของมอนปกติในแมพ = 1/MOB_COUNT_MUL (มอนเยอะขึ้นกี่เท่า ดรอปต่อตัวลดเท่านั้น · ผู้ใช้สั่ง 2026-10-28) · บอส/หุ่น/ดันเจี้ยน/หอคอย/บอสโลก = 1 */
  private fieldDropMul(m: Mob): number {
    const d = MOBS[m.type];
    return !d || d.boss || d.bossFight || d.dummy || this.dungeon || this.tower || isWbMap(this.map.id) ? 1 : 1 / mobCountMulOf(this.map.id);
  }
  /** สรุปโบนัสดรอป/การ์ด/เบี้ย (ผู้เล่นขอ · ผู้ใช้สั่ง 2026-11-21): อ่านค่าจากจุดเดียวกับ dropMult / killMob · total คิดจากสูตรจริง (กลุ่มต่าง ๆ คูณกัน) */
  private dropInfoSend(p: Player, now: number) {
    const r2 = (n: number) => Math.round(n * 100) / 100, yn = (id: string) => YAN_BY_ID.get(id)?.name ?? id;
    const bk = this.cbookSrv.mods(p), gcEq = CARD_GACHA_ENABLED && p.gc && Object.keys(p.gc.eq).length ? gcFxOf(p.gc.eq) : null, gx = p.gcFx;
    const cardDrop = gcEq?.dropPct ?? 0, amuDrop = Math.max(0, (gx?.dropPct ?? 0) - cardDrop), cardMoney = gcEq?.moneyPct ?? 0, amuMoney = Math.max(0, (gx?.moneyPct ?? 0) - cardMoney);
    const ev = Math.max(dropBoostMult(now), (p.quests.dropMs ?? 0) > 0 || hasPermaPerk(p.name, "drop") ? DROP_TICKET_MULT : 1), vip = this.isVip(p, now);
    const rows = (xs: [string, number][]) => xs.filter(([, v]) => v > 0).map(([n, v]) => ({ n, v: r2(v) }));
    const dropRows = rows([
      [yn("chok"), this.yvY(p, "chok")], [yn("phosop"), this.yvY(p, "phosop")], ["การ์ดกาชาที่ใส่", cardDrop], ["พระเครื่องที่สวม", amuDrop],
      ["โบนัสหน้าสมุดมอน", bk.dropPct], ["กิจกรรมดรอป / บัตรดรอป", (ev - 1) * 100], ["บัฟกิลด์", GUILD_V2_ENABLED ? p.gBuff?.drop ?? 0 : 0],
      ["VIP", !this.dungeon && vip ? CARD_DROP_PCT : 0], ["ปีกที่สวม", wgDropExpPct(p.wingKind) + wbWingDropPct(p.wingKind)], ["ช่อง PK", isPkChannel(this.channel) ? (PK_DROP_MULT - 1) * 100 : 0],
    ]);
    const moneyMul = (vip ? 1 + CARD_MONEY_PCT / 100 : 1) * (1 + bk.moneyPct / 100) * (1 + (this.yv(p, "thung") + this.yv(p, "mahametta")) / 100);
    const groups: DropInfoGroup[] = [
      { k: "drop", title: "โอกาสดรอปของ", total: r2((this.dropMult(p, now) - 1) * 100), rows: dropRows,
        note: `แต่ละแหล่งคูณกัน (ยันต์ การ์ด และพระเครื่องรวมกันก่อน) · เป็นการเพิ่มจากโอกาสเดิม เช่น เดิม 1% ได้ +20% = 1.2%${p.yan?.i === "phosop" ? ` · ${yn("phosop")}: 3% ดรอปของประจำมอนเป็น 2 เท่า` : ""}` },
      { k: "card", title: "โอกาสดรอปการ์ดมอน", total: r2(p.amu?.cardDrop ?? 0), rows: rows([["พระเครื่องที่สวม", p.amu?.cardDrop ?? 0]]), note: "เพิ่มจากโอกาสการ์ดเดิม · ไม่มีผลในดันเจี้ยน/หอคอย" },
      { k: "money", title: "เบี้ยจากมอน", total: r2((moneyMul - 1) * 100), rows: rows([
        [yn("thung"), this.yvY(p, "thung")], [yn("mahametta"), this.yvY(p, "mahametta")], ["การ์ดกาชาที่ใส่", cardMoney], ["พระเครื่องที่สวม", amuMoney],
        ["โบนัสหน้าสมุดมอน", bk.moneyPct], ["VIP", vip ? CARD_MONEY_PCT : 0]]) },
      { k: "boss", title: "เบี้ยจากบอสแมพ (เพิ่มอีก)", total: r2(p.amu?.bossMoney ?? 0), rows: rows([["พระเครื่องที่สวม", p.amu?.bossMoney ?? 0]]) },
    ];
    this.send(p, { t: "drop_info", groups, notes: ["รางวัลเคลียร์ดันเจี้ยน หอคอย และบอสโลก เป็นรางวัลคงที่ โบนัสดรอปไม่มีผล", "ค่าทั้งหมดคิดจากของที่สวมและบัฟ ณ ตอนนี้ (เปลี่ยนแมพ/ช่องแล้วอาจเปลี่ยน)"] });
  }
  private dropMult(p: Player, now: number): number {
    return (1 + (this.yv(p, "chok") + this.yv(p, "phosop")) / 100) * (isPkChannel(this.channel) ? PK_DROP_MULT : 1) * (1 + this.cbookSrv.mods(p).dropPct / 100) * Math.max(dropBoostMult(now), (p.quests.dropMs ?? 0) > 0 || hasPermaPerk(p.name, "drop") ? DROP_TICKET_MULT : 1) * (GUILD_V2_ENABLED && p.gBuff?.drop ? 1 + p.gBuff.drop / 100 : 1) * (!this.dungeon && this.isVip(p, now) ? 1 + CARD_DROP_PCT / 100 : 1) * (1 + wgDropExpPct(p.wingKind) / 100) * (1 + wbWingDropPct(p.wingKind) / 100);   // ปีกบอสโลก: ดรอป +5%   // ปีกกาชาที่สวม: ดรอป +1/3/5%   // VIP ดรอป +20% (ไม่มีผลในดันเจี้ยน · ผู้ใช้สั่ง 2026-10-21)   // × บัฟกิลด์ดรอป
  }
  /** เจ้าของของจากร้านทอง/สัตว์เลี้ยงของตัวละครนี้ (ผู้ใช้สั่ง 2026-10-21: ของในมอล + VIP ผูกตัวละคร) · อ่าน created_at ครั้งเดียวแล้วจำไว้ */
  private async ownerKey(p: Player): Promise<string> {
    if (p.ownerKey) return p.ownerKey;
    const row = await this.env.DB!.prepare("SELECT created_at FROM characters WHERE user_id = ?").bind(p.userId).first<{ created_at: number }>();
    if (!row) throw new Error("ownerKey: no character row");   // ไม่ให้ตกไปใช้ #0 (จะเห็นของของตัวอื่นที่ created_at = 0)
    return (p.ownerKey = charOwner(p.userId, Number(row.created_at) || 0));
  }
  /** บัตร VIP ของตัวละครนี้ยังไม่หมด */
  private isVip(p: Player, now = Date.now()): boolean { return (p.mall?.cardUntil ?? 0) > now; }
  /** สิทธิ์ VIP เกิดจุดเดิมฟรีที่เหลือวันนี้ (ไม่ใช่ VIP = 0) */
  private vipFreeRevives(p: Player, now: number): number {
    if (!this.isVip(p, now)) return 0;
    const r = p.quests.vipRev, d = thaiDayKey(now);
    return Math.max(0, VIP_REVIVE_FREE_PER_DAY - (r && r.d === d ? r.n : 0));
  }
  /** เพดานอุปกรณ์ในกระเป๋าของตัวละครนี้: ปกติ 100 · VIP (บัตรยังไม่หมด) 250 */
  private bagMax(p: Player): number { return gearBagMax((p.mall?.cardUntil ?? 0) > Date.now(), p.mall?.bagPacks ?? 0) + rebirthBagBonus(rebirthOf(p.quests)); }   // + จุติ 1 กระเป๋า +10
  /** เลเวลตันของตัวละคร (จุติ · shared/rebirthConfig.ts) */
  private lvCap(p: Player): number { return Math.min(MAX_LEVEL, levelCapOf(rebirthOf(p.quests))); }
  /** ห้องนี้ใช้ค่าพลังจากจุติ 50% (ช่อง PK นอกแมพปลอดภัย / ลานประลอง) */
  private rebirthPkHalf(): boolean { return (isPkChannel(this.channel) && !PK_SAFE_MAPS.includes(this.map.id)) || !!this.arena || !!this.rk || !!this.gs; }   // VIP +150 · ช่องที่ซื้อจากร้านทอง +10/ชุด
  private async saveMallBoost(p: Player) {
    const m = p.mall; if (!m || !this.env.DB) return;
    try { await this.env.DB.batch([boostStatement(this.env.DB as unknown as PDb, p.ownerKey ?? await this.ownerKey(p), m.boostMs)] as unknown as D1PreparedStatement[]); m.savedBoostS = Math.floor(m.boostMs / 1000); } catch { /* ไม่มีตาราง = ข้าม */ }
  }

  // ---------- คลังฝากของรวมของบัญชี (shared/storageConfig.ts · server/src/storageStore.ts) ----------
  private stoErr(p: Player, reqId: string, code: string) { this.send(p, { t: "storage_error", reqId, code }); }
  private async storageMsg(p: Player, msg: ClientMsg, now: number): Promise<void> {
    const reqId = "reqId" in msg && typeof msg.reqId === "string" && msg.reqId.length >= 1 && msg.reqId.length <= 64 ? msg.reqId : "";
    const scope: StorageScope = "scope" in msg && msg.scope === "char" ? "char" : "shared";
    if (!STORAGE_ENABLED || (scope === "char" && !CHAR_STORAGE_ENABLED) || !this.env.DB || p.dead || p.warping || p.shopBusy) {
      if (msg.t === "storage_open") this.send(p, { t: "storage_state", ready: false, rows: [], max: storageMax(scope), scope }); else this.stoErr(p, reqId, "NOT_READY");
      return;
    }
    const st = (p.storage ??= { busy: false, times: [] });
    st.times = st.times.filter((t) => now - t < 10_000);
    if (st.times.length >= 14) { this.stoErr(p, reqId, "RATE_LIMITED"); return; }
    st.times.push(now);
    const db = this.env.DB as unknown as PDb;
    const owner = await this.storageOwnerOf(p, scope, db);
    const meta = await storageMeta(db, owner);
    if (msg.t === "storage_open") {
      const rows = await storageRows(db, owner);
      this.send(p, { t: "storage_state", ready: rows !== null, rows: (rows ?? []).map(storageView), max: storageMax(scope) + meta.extra + rebirthStorageBonus(rebirthOf(p.quests)), scope, meta: this.stoMetaView(scope, meta) });
      return;
    }
    if (msg.t !== "storage_expand" && !this.nearNpc(p, STORAGE_NPC)) { this.stoErr(p, reqId, "TOO_FAR"); return; }   // ฝาก/เบิกของ/เบี้ย ต้องอยู่ใกล้ยักษ์เฝ้าคลัง (เดิมเชื่อ client · ส่งเองจากกลางดันเจี้ยน/บอสได้ ตรวจบั๊ก 2026-11-15) · เปิดดู/ขยายช่องไม่ต้อง
    if (st.busy || p.shopBusy) { this.stoErr(p, reqId, "BUSY"); return; }   // ล็อกรวมของ/เบี้ย (p.shopBusy) ร่วมกับร้าน/ตลาด/จดหมาย/หลอม: ทำทีละคำสั่ง กันฝากคลัง+ลงขายชิ้นเดียวกันพร้อมกันจนของซ้ำ
    const lock = `sto:${reqId}`;
    st.busy = true; p.shopBusy = lock;
    try {
      if (msg.t === "storage_put") await this.storagePut(p, msg, reqId, now, db, owner, scope, meta);
      else if (msg.t === "storage_take") await this.storageTake(p, msg, reqId, now, db, owner, scope);
      else if (msg.t === "storage_expand") await this.storageExpand(p, msg, reqId, db, owner, scope, meta);
      else if (msg.t === "storage_money") await this.storageMoney(p, msg, reqId, db, owner, scope, meta);
    } catch (e) { console.error("storage failed", e); this.stoErr(p, reqId, "ERROR"); }
    finally { st.busy = false; if (p.shopBusy === lock) p.shopBusy = null; }
  }
  /** เจ้าของแถวในตารางคลัง: คลังรวม = userId · คลังตัวละคร = userId#ช่องที่ใช้อยู่ (อ่านจาก account_slots ตอนเปิด แล้วจำไว้) */
  private async storageOwnerOf(p: Player, scope: StorageScope, db: PDb): Promise<string> {
    if (scope === "shared") return p.userId;
    const st = (p.storage ??= { busy: false, times: [] });
    if (st.slot === undefined) {
      try { st.slot = (await db.prepare("SELECT active FROM account_slots WHERE user_id = ?").bind(p.userId).first<{ active: number }>())?.active ?? 1; } catch { st.slot = 1; }
    }
    return storageOwner(p.userId, scope, st.slot);
  }
  private stoMetaView(scope: StorageScope, m: StorageMetaRow, gold?: number): StorageMeta { return { v2: m.v2, bei: m.bei, capMax: storageCapMax(scope), ...(gold !== undefined ? { gold } : {}) }; }
  private async storageDone(p: Player, reqId: string, op: "put" | "take" | "expand" | "money", db: PDb, owner: string, scope: StorageScope, gold?: number) {
    p.saved = null;
    this.send(p, { t: "inv", items: this.invOf(p) });
    const rows = await storageRows(db, owner), meta = await storageMeta(db, owner);
    this.send(p, { t: "storage_ok", reqId, op, rows: (rows ?? []).map(storageView), max: storageMax(scope) + meta.extra + rebirthStorageBonus(rebirthOf(p.quests)), scope, meta: this.stoMetaView(scope, meta, gold) });
    this.questInvChanged(p);
  }
  /** เขียนแถวอุปกรณ์ชิ้นนี้ตามสถานะในหน่วยความจำ (ยังไม่ได้สวม) ก่อนคำสั่งที่ลบชิ้นจากฐานใน batch เดียวกัน
   *  ของที่เพิ่งได้/เพิ่งถอดหลังรอบบันทึกล่าสุดยังไม่มีแถว (หรือแถวยังเป็นช่องที่สวม) → DELETE ... slot IS NULL ไม่โดน → ตัวกันพังล้มทั้ง batch
   *  (log เซิร์ฟ 2026-10-30: ลงขายตลาดล้ม 188 · ฝากคลังล้ม 95 ครั้ง/วัน "NOT NULL constraint failed: market_guard.ok / storage_guard.ok") */
  private instSyncStmt(p: Player, inst: ItemInst, now: number) {
    return this.env.DB.prepare(upsertInstSql()).bind(...upsertInstArgs(p.userId, { ...inst, slot: null }, now));
  }
  private async storagePut(p: Player, msg: Extract<ClientMsg, { t: "storage_put" }>, reqId: string, now: number, db: PDb, owner: string, scope: StorageScope, meta: StorageMetaRow): Promise<void> {
    const max = storageMax(scope) + meta.extra + rebirthStorageBonus(rebirthOf(p.quests));   // + จุติ 2 คลัง +10
    const by = meta.v2 ? { cls: p.cls ?? null, name: p.name } : undefined;   // ป้ายผู้ฝาก (มีเมื่อรัน migration 0039 แล้ว)
    const item = typeof msg.item === "string" ? msg.item : "";
    const def = ITEMS[item];
    if (!def || def.legacy || def.kind === "quest" || def.charBound) { this.stoErr(p, reqId, "NOT_ALLOWED"); return; }   // charBound: ของผูกตัวละครฝากคลังไม่ได้
    const gear = def.kind === "equip";
    if (gear) {
      const inst = p.items.find((i) => i.id === msg.inst && i.slot === null && i.item === item);
      if (!inst) { this.stoErr(p, reqId, "NOT_ENOUGH_ITEM"); return; }
      if (isRedBound(inst.item, inst.roll?.q, inst.enhance)) { this.send(p, { t: "notice", text: RED_BOUND_TEXT }); this.stoErr(p, reqId, "NOT_ALLOWED"); return; }
      if (scope === "shared" && tplusBound(inst.roll)) { this.send(p, { t: "notice", text: TPLUS_BOUND_TEXT }); this.stoErr(p, reqId, "NOT_ALLOWED"); return; }   // T+ ผูกตัวละคร: คลังรวม (ตัวอื่นเบิกได้) ไม่ได้ · คลังตัวละครได้
      if (this.hasCards(inst)) { this.stoErr(p, reqId, "CARD_INSIDE"); return; }   // มีการ์ด = ฝากไม่ได้ (เดิมการ์ดเด้งคืนกระเป๋า = ถอดการ์ดฟรีไม่ต้องใช้ยันต์ · ตรวจบั๊ก 2026-11-15)   // แดงจากเลื่อนขั้น: ฝากคลังรวม (ตัวอื่นเอาได้) ไม่ได้ · คลังตัวละครได้
      const locked = isLockedIn(p.quests.locks, inst.item, inst.id);
      const snap: GearSnap = { item: inst.item, enhance: inst.enhance, element: inst.element ?? null, roll: inst.roll ?? null, origin: inst.origin ?? null, ...(locked ? { locked: true } : {}) };
      try { await this.env.DB.batch([this.instSyncStmt(p, inst, now), ...putGearStatements(db, { userId: p.userId, owner, instId: inst.id, snap, max, now, by })] as unknown as D1PreparedStatement[]); }
      catch (e) { console.error("storage put gear failed", e); this.stoErr(p, reqId, ((await storageRows(db, owner))?.length ?? 0) >= max ? "STORAGE_FULL" : "SAVE_FAILED"); return; }
      { const k = p.items.indexOf(inst); if (k >= 0) p.items.splice(k, 1); } this.releaseCards(p, inst, "ฝากคลัง"); p.gearRemoved.add(inst.id);
      if (locked) { const lk = lockKey(inst.item, inst.id); p.quests.locks = (p.quests.locks ?? []).filter((x) => x !== lk); this.send(p, { t: "quests", log: p.quests }); }   // ล็อกย้ายไปอยู่กับชิ้นในคลัง (snap.locked)   // indexOf -1 → splice(-1) ลบชิ้นสุดท้าย (ชิ้นอื่น) จึงต้องเช็ก
    } else {
      const qty = msg.qty, have = p.inv.get(item) ?? 0;
      if (typeof qty !== "number" || !Number.isInteger(qty) || qty < 1) { this.stoErr(p, reqId, "BAD_REQUEST"); return; }
      if (qty > have) { this.stoErr(p, reqId, "NOT_ENOUGH_ITEM"); return; }
      try { await this.env.DB.batch(putStackStatements(db, { userId: p.userId, owner, item, qty, stackAfter: have - qty, max, now, by }) as unknown as D1PreparedStatement[]); }
      catch (e) { console.error("storage put failed", e); this.stoErr(p, reqId, ((await storageRows(db, owner))?.length ?? 0) >= max ? "STORAGE_FULL" : "SAVE_FAILED"); return; }
      p.inv.set(item, Math.max(0, (p.inv.get(item) ?? 0) - qty));   // ลดจากค่าปัจจุบัน (ไม่ทับด้วยค่าที่อ่านก่อนรอฐาน)
    }
    await this.storageDone(p, reqId, "put", db, owner, scope);
  }
  /** ขยายช่อง +STORAGE_EXPAND_STEP ด้วยทอง (หักจาก characters.gold) หรือบัตร 1 ใบ · เพดาน STORAGE_MAX_EXTRA · batch เดียว ล้ม = ไม่หักอะไร */
  private async storageExpand(p: Player, msg: Extract<ClientMsg, { t: "storage_expand" }>, reqId: string, db: PDb, owner: string, scope: StorageScope, meta: StorageMetaRow): Promise<void> {
    if (!meta.v2) { this.stoErr(p, reqId, "NOT_READY"); return; }
    const maxExtra = STORAGE_MAX_EXTRA[scope];
    if (meta.extra + STORAGE_EXPAND_STEP > maxExtra) { this.stoErr(p, reqId, "EXPAND_MAX"); return; }
    let goldAfter: number | undefined;
    if (msg.use === "gold") {
      let gold: number | null = null;
      try { gold = (await db.prepare("SELECT gold FROM characters WHERE user_id = ?").bind(p.userId).first<{ gold: number }>())?.gold ?? null; } catch { gold = null; }
      if (gold === null) { this.stoErr(p, reqId, "NOT_READY"); return; }
      if (gold < STORAGE_EXPAND_GOLD) { this.stoErr(p, reqId, "NOT_ENOUGH_GOLD"); return; }
      try { await this.env.DB.batch(expandGoldStatements(db, { userId: p.userId, owner, step: STORAGE_EXPAND_STEP, maxExtra, cost: STORAGE_EXPAND_GOLD }) as unknown as D1PreparedStatement[]); }
      catch (e) { console.error("storage expand gold failed", e); this.stoErr(p, reqId, "SAVE_FAILED"); return; }
      goldAfter = gold - STORAGE_EXPAND_GOLD;
    } else if (msg.use === "card") {
      const have = p.inv.get(STORAGE_CARD_ITEM) ?? 0;
      if (have < 1) { this.stoErr(p, reqId, "NOT_ENOUGH_CARD"); return; }
      try { await this.env.DB.batch(expandCardStatements(db, { userId: p.userId, owner, step: STORAGE_EXPAND_STEP, maxExtra, item: STORAGE_CARD_ITEM, cardsAfter: have - 1 }) as unknown as D1PreparedStatement[]); }
      catch (e) { console.error("storage expand card failed", e); this.stoErr(p, reqId, "SAVE_FAILED"); return; }
      p.inv.set(STORAGE_CARD_ITEM, Math.max(0, (p.inv.get(STORAGE_CARD_ITEM) ?? 0) - 1));
    } else { this.stoErr(p, reqId, "BAD_REQUEST"); return; }
    await this.storageDone(p, reqId, "expand", db, owner, scope, goldAfter);
  }
  /** ฝาก/ถอนเบี้ยกับคลัง (เบี้ยในคลังแต่ละอันไม่เกิน STORAGE_BEI_MAX) · batch เดียว · เบี้ยในกระเป๋าตั้งเป็นค่าสัมบูรณ์จากหน่วยความจำห้อง (แบบเดียวกับตลาด) */
  private async storageMoney(p: Player, msg: Extract<ClientMsg, { t: "storage_money" }>, reqId: string, db: PDb, owner: string, scope: StorageScope, meta: StorageMetaRow): Promise<void> {
    if (!meta.v2) { this.stoErr(p, reqId, "NOT_READY"); return; }
    const amount = msg.amount;
    if (typeof amount !== "number" || !Number.isInteger(amount) || amount < 1 || amount > STORAGE_BEI_MAX || (msg.dir !== "in" && msg.dir !== "out")) { this.stoErr(p, reqId, "BAD_REQUEST"); return; }
    if (msg.dir === "in") {
      if (amount > p.money) { this.stoErr(p, reqId, "NOT_ENOUGH_MONEY"); return; }
      if (meta.bei + amount > STORAGE_BEI_MAX) { this.stoErr(p, reqId, "BEI_FULL"); return; }
      try { await this.env.DB.batch(moneyInStatements(db, { userId: p.userId, owner, amount, max: STORAGE_BEI_MAX, moneyAfter: p.money - amount }) as unknown as D1PreparedStatement[]); }
      catch (e) { console.error("storage money in failed", e); this.stoErr(p, reqId, "SAVE_FAILED"); return; }
      p.money -= amount; econ("storage", -amount);
    } else {
      if (amount > meta.bei) { this.stoErr(p, reqId, "BEI_EMPTY"); return; }
      try { await this.env.DB.batch(moneyOutStatements(db, { userId: p.userId, owner, amount, moneyAfter: p.money + amount }) as unknown as D1PreparedStatement[]); }
      catch (e) { console.error("storage money out failed", e); this.stoErr(p, reqId, "SAVE_FAILED"); return; }
      p.money += amount; econ("storage", amount);
    }
    this.send(p, { t: "stats", self: this.stats(p) });
    await this.storageDone(p, reqId, "money", db, owner, scope);
  }
  private async storageTake(p: Player, msg: Extract<ClientMsg, { t: "storage_take" }>, reqId: string, now: number, db: PDb, owner: string, scope: StorageScope): Promise<void> {
    if (!Number.isInteger(msg.id)) { this.stoErr(p, reqId, "BAD_REQUEST"); return; }
    const row = await storageRow(db, owner, msg.id);
    if (row === undefined) { this.stoErr(p, reqId, "NOT_READY"); return; }
    if (!row) { this.stoErr(p, reqId, "NOT_FOUND"); return; }
    // ของผูกตัวละครในคลังรวม (ฝากไว้ก่อนตั้งธง charBound): เบิกได้เฉพาะตัวที่ฝาก (ตรวจบั๊ก 2026-11-15: เดิมตัวอื่นในบัญชีเบิกไปได้) · ไม่รู้ผู้ฝาก = เบิกไม่ได้ (ทีมงานย้ายให้)
    if (scope === "shared" && ITEMS[row.item]?.charBound && (row.by_name ?? "").toLowerCase() !== p.name.toLowerCase()) { this.send(p, { t: "notice", text: "ของผูกตัวละคร: เบิกได้เฉพาะตัวละครที่ฝากไว้" }); this.stoErr(p, reqId, "NOT_ALLOWED"); return; }
    if (row.kind === "gear") {
      const snap = rowSnap(row);
      if (!snap) { this.stoErr(p, reqId, "NOT_FOUND"); return; }
      if (bagOf(p.items).length + 1 > this.bagMax(p)) { this.stoErr(p, reqId, "BAG_FULL"); return; }
      const newId = newInstId();
      try { await this.env.DB.batch(takeGearStatements(db, { userId: p.userId, owner, rowId: row.id, newInstId: newId, snap, now }) as unknown as D1PreparedStatement[]); }
      catch (e) { console.error("storage take gear failed", e); this.stoErr(p, reqId, "NOT_FOUND"); return; }
      const ni: ItemInst = { id: newId, item: snap.item, enhance: snap.enhance, slot: null, ...(snap.element ? { element: asElement(snap.element) } : {}), ...(snap.roll ? { roll: snap.roll } : {}) };
      p.items.push(ni); this.setOrigin(p, ni, snap.origin);   // เจ้าของแรกติดชิ้นไปตลอด
      if (snap.locked) { const s = new Set(p.quests.locks ?? []); if (s.size < LOCK_MAX) { s.add(lockKey(ni.item, ni.id)); p.quests.locks = [...s]; this.send(p, { t: "quests", log: p.quests }); } }   // ฝากตอนล็อกอยู่ = ถอนแล้วยังล็อก (รหัสชิ้นใหม่)
    } else {
      const qty = msg.qty;
      if (typeof qty !== "number" || !Number.isInteger(qty) || qty < 1 || qty > row.qty) { this.stoErr(p, reqId, "BAD_REQUEST"); return; }
      const have = p.inv.get(row.item) ?? 0;
      if (qty > matRoom(row.item, have)) { this.stoErr(p, reqId, "MAT_FULL"); return; }   // วัตถุดิบเกิน 100
      try { await this.env.DB.batch(takeStackStatements(db, { userId: p.userId, owner, row, qty, stackAfter: have + qty }) as unknown as D1PreparedStatement[]); }
      catch (e) { console.error("storage take failed", e); this.stoErr(p, reqId, "NOT_FOUND"); return; }
      p.inv.set(row.item, (p.inv.get(row.item) ?? 0) + qty);
    }
    await this.storageDone(p, reqId, "take", db, owner, scope);
  }

  // ---------- ตลาดผู้เล่น (shared/marketConfig.ts · server/src/marketStore.ts) ----------
  private mktErr(p: Player, reqId: string, code: string) { this.send(p, { t: "market_error", reqId, code }); }
  private async marketMsg(p: Player, msg: ClientMsg, now: number): Promise<void> {
    const reqId = "reqId" in msg && typeof msg.reqId === "string" && msg.reqId.length >= 1 && msg.reqId.length <= 64 ? msg.reqId : "";
    const off = () => { if (msg.t === "market_open") this.send(p, { t: "market_state", ready: false, money: p.money, used: 0, max: MARKET_MAX_LISTINGS, mail: 0 }); else this.mktErr(p, reqId, "NOT_READY"); };
    if (!MARKET_ENABLED || !this.env.DB || p.dead) { off(); return; }
    const mk = (p.market ??= { busy: null, done: new Map(), times: [] });
    mk.times = mk.times.filter((t) => now - t < 10_000);
    if (mk.times.length >= 14) { this.mktErr(p, reqId, "RATE_LIMITED"); return; }
    mk.times.push(now);
    const db = this.env.DB as unknown as PDb;
    try {
      switch (msg.t) {
        case "market_open": {
          const ok = await expireDue(db, now), used = ok ? await usedSlots(db, p.userId, now) : null;
          if (used === null) { off(); return; }
          this.send(p, { t: "market_state", ready: true, money: p.money, used, max: MARKET_MAX_LISTINGS, mail: await mailCount(db, p.userId) });
          return;
        }
        case "market_list": {
          const q = msg.query, bad = !q || typeof q !== "object" || typeof q.cat !== "string" || q.cat.length > 12 || typeof q.sort !== "string" || q.sort.length > 12 || !Number.isInteger(q.page) || q.page < 0 || q.page > 5000 || (q.q !== undefined && (typeof q.q !== "string" || q.q.length > 30)) || (q.item !== undefined && typeof q.item !== "string");
          if (bad) { this.mktErr(p, reqId, "BAD_REQUEST"); return; }
          const r = await listMarket(db, q, now, p.userId);
          if (!r) { off(); return; }
          if (q.q && (this.mktLogN = (this.mktLogN ?? 0) + 1) <= 80) console.info("[market-search]", p.name, JSON.stringify(q), "rows", r.rows.length, "total", r.total);   // วินิจฉัยค้นหาตลาด (80 บรรทัดต่อห้อง)
          this.send(p, { t: "market_page", reqId, rows: r.rows, total: r.total, page: r.page, pages: r.pages, ...(q.item ? { item: q.item } : {}) });
          return;
        }
        case "market_quote": {
          if (typeof msg.item !== "string" || !ITEMS[msg.item]) return;
          const inst = typeof msg.inst === "string" ? p.items.find((i) => i.id === msg.inst && i.slot === null) : undefined;
          const b = priceBand(msg.item, inst?.roll?.q ?? 0, inst?.enhance ?? 0);
          const r = await quoteItem(db, msg.item, now);
          this.send(p, { t: "market_quote_r", item: msg.item, listed: r?.listed ?? 0, lowest: r?.lowest ?? 0, median: r?.median ?? b.ref, min: b.min, max: b.max, ref: b.ref });
          return;
        }
        case "market_mine": {
          const rows = await myListings(db, p.userId, now);
          if (!rows) { off(); return; }
          this.send(p, { t: "market_mine_r", rows, used: rows.length, max: MARKET_MAX_LISTINGS });
          return;
        }
        case "market_mailbox": {
          await expireDue(db, now);
          const rows = await unclaimedMail(db, p.userId, MARKET_MAIL_LIMIT);
          if (!rows) { off(); return; }
          this.send(p, { t: "market_mailbox_r", rows: rows.map(mailView) });
          return;
        }
        case "market_history": {
          const rows = await marketHistory(db, p.userId, 50);
          if (!rows) { off(); return; }
          this.send(p, { t: "market_hist_r", rows });
          return;
        }
        default: break;
      }
      // ---- คำสั่งที่แก้ข้อมูล: กันกดซ้ำด้วย reqId + ทำทีละคำสั่ง ----
      if (!reqId) { this.mktErr(p, "", "BAD_REQUEST"); return; }
      const prev = mk.done.get(reqId);
      if (prev) { this.send(p, prev); return; }
      if (mk.busy) { if (mk.busy !== reqId) this.mktErr(p, reqId, "BUSY"); return; }
      if (p.shopBusy) { this.mktErr(p, reqId, "BUSY"); return; }   // ล็อกรวมของ/เบี้ย (ดู storageMsg)
      mk.busy = reqId; p.shopBusy = `mkt:${reqId}`;
      try {
        if (msg.t === "market_sell") await this.marketSell(p, msg, reqId, now, db);
        else if (msg.t === "market_buy") await this.marketBuy(p, msg, reqId, now, db);
        else if (msg.t === "market_cancel") await this.marketCancel(p, msg, reqId, now, db);
        else if (msg.t === "market_claim") await this.marketClaim(p, msg, reqId, now, db);
      } finally { mk.busy = null; if (p.shopBusy === `mkt:${reqId}`) p.shopBusy = null; }
    } catch (e) { console.error("market failed", e); this.mktErr(p, reqId, "ERROR"); }
  }
  private marketDone(p: Player, reqId: string, op: string, info?: string) {
    const ok: ServerMsg = { t: "market_ok", reqId, op, money: p.money, ...(info ? { info } : {}) };
    const mk = p.market!; mk.done.set(reqId, ok); if (mk.done.size > 40) mk.done.delete(mk.done.keys().next().value!);
    p.saved = null;
    this.send(p, { t: "inv", items: this.invOf(p) });
    this.send(p, { t: "stats", self: this.stats(p) });
    this.send(p, ok);
    this.questInvChanged(p);
  }
  private marketSell(p: Player, msg: Extract<ClientMsg, { t: "market_sell" }>, reqId: string, now: number, db: PDb): Promise<void> {
    return (async () => {
      const item = typeof msg.item === "string" ? msg.item : "";
      const gear = ITEMS[item]?.kind === "equip";
      const inst = gear ? p.items.find((i) => i.id === msg.inst && i.slot === null && i.item === item) : undefined;
      if (gear && !inst) { this.mktErr(p, reqId, "NOT_ENOUGH_ITEM"); return; }
      if (inst && this.hasCards(inst)) { this.mktErr(p, reqId, "CARD_INSIDE"); return; }   // มีการ์ด = ลงขายไม่ได้ (เดิมการ์ดเด้งคืน = ถอดฟรี · ตรวจบั๊ก 2026-11-15)
      if (isLockedIn(p.quests.locks, item, inst?.id ?? null)) { this.mktErr(p, reqId, "LOCKED"); return; }   // ล็อกไว้ = ลงขายไม่ได้
      if (inst && tplusBound(inst.roll)) { this.send(p, { t: "notice", text: TPLUS_BOUND_TEXT }); this.mktErr(p, reqId, "NOT_SELLABLE"); return; }   // ของ T+ ผูกตัวละครแล้ว
      const used = await usedSlots(db, p.userId, now);
      if (used === null) { this.mktErr(p, reqId, "NOT_READY"); return; }
      const plan = planMarketSell({ item, gear, qty: msg.qty, price: msg.price, quality: inst?.roll?.q ?? 0, enhance: inst?.enhance ?? 0, have: gear ? 1 : (p.inv.get(item) ?? 0), used, money: p.money, level: p.level });   // ค่าลงขายตามเลเวล (Lv200+ 5%)
      if (!plan.ok) { this.mktErr(p, reqId, plan.code); return; }
      const snap: GearSnap | undefined = inst ? { item: inst.item, enhance: inst.enhance, element: inst.element ?? null, roll: inst.roll ?? null, origin: inst.origin ?? null } : undefined;
      try {
        await this.env.DB.batch([...(inst ? [this.instSyncStmt(p, inst, now)] : []), ...marketSellStatements(db, { userId: p.userId, seller: p.name, kind: gear ? "gear" : "stack", item, qty: plan.qty, price: plan.price, moneyAfter: p.money - plan.fee, stackAfter: gear ? undefined : (p.inv.get(item) ?? 0) - plan.qty, instId: inst?.id, snap, q: inst?.roll?.q ?? 0, max: MARKET_MAX_LISTINGS, now, expiresAt: now + MARKET_HOURS * 3_600_000 })] as unknown as D1PreparedStatement[]);
      } catch (e) { console.error("market sell failed", e); this.mktErr(p, reqId, (await usedSlots(db, p.userId, now) ?? 0) >= MARKET_MAX_LISTINGS ? "NO_SLOT" : "SAVE_FAILED"); return; }
      p.money -= plan.fee; econ("market_fee", -plan.fee);
      if (inst) { const k = p.items.indexOf(inst); if (k >= 0) p.items.splice(k, 1); this.releaseCards(p, inst, "ลงตลาด"); p.gearRemoved.add(inst.id); }
      else p.inv.set(item, (p.inv.get(item) ?? 0) - plan.qty);
      this.marketDone(p, reqId, "sell");
      if (this.env.CHAT_HUB) {   // ประกาศลงขายในแชท (ผู้ใช้สั่ง 2026-10-30): ชื่อของสีตามคุณภาพ · ชี้/กดดูรายละเอียดชิ้นนั้น
        const price = plan.price.toLocaleString("en-US");
        void this.chatHub().announce(`🛒 ${p.name} ลงขาย [#1]${plan.qty > 1 ? ` ×${plan.qty}` : ""} ในตลาดกลาง ราคา${plan.qty > 1 ? "ชิ้นละ" : ""} ${price} เบี้ย`, undefined, [this.itemSnapOf(item, inst)], true, true).catch(() => {});
      }
    })();
  }
  private marketBuy(p: Player, msg: Extract<ClientMsg, { t: "market_buy" }>, reqId: string, now: number, db: PDb): Promise<void> {
    return (async () => {
      const l = Number.isInteger(msg.listing) ? await listingById(db, msg.listing) : null;
      if (!l || l.status !== "active" || l.expires_at <= now || l.qty < 1) { this.mktErr(p, reqId, "LISTING_GONE"); return; }
      if (l.seller_id === p.userId) { this.mktErr(p, reqId, "OWN_LISTING"); return; }
      const gear = l.kind === "gear", qty = gear ? 1 : msg.qty;
      if (!sellable(l.item)) { this.mktErr(p, reqId, "LISTING_GONE"); return; }   // ของที่เปลี่ยนเป็นขายไม่ได้แล้ว (เช่น ของถาวรร้านทองที่ผูกตัวละคร 2026-11-05) = รายการค้างซื้อไม่ได้ (ถูกซ่อนจากตลาด + คืนผู้ขายด้วย returnUnsellable ใน marketStore)
      if (typeof qty !== "number" || !Number.isInteger(qty) || qty < 1 || qty > l.qty) { this.mktErr(p, reqId, "BAD_QTY"); return; }
      const total = l.price * qty;
      if (p.money < total) { this.mktErr(p, reqId, "NOT_ENOUGH_MONEY"); return; }
      const snap = gear ? parseInst(l.inst) : null;
      if (gear && !snap) { this.mktErr(p, reqId, "LISTING_GONE"); return; }
      if (gear && bagOf(p.items).length + 1 > this.bagMax(p)) { this.mktErr(p, reqId, "BAG_FULL"); return; }   // เพดานอุปกรณ์ในกระเป๋า
      if (!gear && qty > matRoom(l.item, p.inv.get(l.item) ?? 0)) { this.mktErr(p, reqId, "MAT_FULL"); return; }   // วัตถุดิบเกิน 100
      const newId = gear ? newInstId() : undefined;
      try {
        await this.env.DB.batch(marketBuyStatements(db, { buyerId: p.userId, listing: l.id, qty, unit: l.price, net: netOf(total), tax: taxOf(total), moneyAfter: p.money - total, kind: gear ? "gear" : "stack", item: l.item, stackAfter: gear ? undefined : (p.inv.get(l.item) ?? 0) + qty, newInstId: newId, snap, now }) as unknown as D1PreparedStatement[]);
      } catch (e) { console.warn("market buy failed", l.id, p.userId.slice(0, 8), String((e as Error)?.message ?? e)); this.mktErr(p, reqId, "LISTING_GONE"); return; }   // บรรทัดเดียว ไม่พิมพ์ stack (ส่วนใหญ่ = มีคนซื้อตัดหน้า เป็นกรณีปกติ ตรวจบั๊ก 2026-11-15)   // ตัวกันพังล้ม = ถูกซื้อไปแล้ว/หมดเวลา → ย้อนกลับทั้งชุด ไม่หักเบี้ย
      p.money -= total; econ("market_buy", -total);
      if (gear && snap) { const ni: ItemInst = { id: newId!, item: snap.item, enhance: snap.enhance, slot: null, ...(snap.element ? { element: asElement(snap.element) } : {}), ...(snap.roll ? { roll: snap.roll } : {}) }; p.items.push(ni); this.setOrigin(p, ni, snap.origin); }   // เจ้าของแรกติดชิ้นไปตลอด
      else p.inv.set(l.item, (p.inv.get(l.item) ?? 0) + qty);
      this.marketDone(p, reqId, "buy", `${ITEMS[l.item]?.name ?? l.item} ×${qty}`);
    })();
  }
  private marketCancel(p: Player, msg: Extract<ClientMsg, { t: "market_cancel" }>, reqId: string, now: number, db: PDb): Promise<void> {
    return (async () => {
      if (!Number.isInteger(msg.listing)) { this.mktErr(p, reqId, "BAD_REQUEST"); return; }
      try { await this.env.DB.batch(marketCancelStatements(db, p.userId, msg.listing, now) as unknown as D1PreparedStatement[]); }
      catch (e) {   // ยกเลิกไม่สำเร็จ: บันทึกสถานะจริงของรายการ (หาสาเหตุ · OBT 2026-11-02 เจอ 36 ครั้ง/8 ชม.) แล้วบอกผู้เล่นตามสถานะ
        const row = await db.prepare("SELECT status, qty, seller_id, expires_at FROM market_listings WHERE id = ?").bind(msg.listing).first<{ status: string; qty: number; seller_id: string; expires_at: number }>().catch(() => null);
        const gone = !!row && row.seller_id === p.userId && (row.status === "sold" || row.status === "cancelled");   // ยกเลิกซ้ำ/ขายไปแล้ว = กรณีปกติ (กดซ้ำ) ไม่ใช่ error (ตรวจบั๊ก 2026-11-15)
        (gone ? console.info.bind(console) : console.error.bind(console))("market cancel failed", JSON.stringify({ listing: msg.listing, user: p.userId.slice(0, 8), row: row ? { status: row.status, qty: row.qty, mine: row.seller_id === p.userId, expired: row.expires_at < now } : null }), String((e as Error)?.message ?? e));
        if (row && row.seller_id === p.userId && row.status === "sold") this.send(p, { t: "notice", text: "รายการนี้ขายหมดไปแล้ว เบี้ยอยู่ในกล่องจดหมายตลาด" });
        else if (row && row.seller_id === p.userId && row.status === "cancelled") this.send(p, { t: "notice", text: "รายการนี้ยกเลิกไปแล้ว ของอยู่ในกล่องจดหมายตลาด" });
        this.mktErr(p, reqId, "LISTING_GONE"); return;
      }
      this.marketDone(p, reqId, "cancel");
    })();
  }
  private marketClaim(p: Player, msg: Extract<ClientMsg, { t: "market_claim" }>, reqId: string, now: number, db: PDb): Promise<void> {
    return (async () => {
      await expireDue(db, now);
      let rows = await unclaimedMail(db, p.userId, MARKET_MAIL_LIMIT);
      if (!rows) { this.mktErr(p, reqId, "NOT_READY"); return; }
      if (typeof msg.mail === "number") rows = rows.filter((r) => r.id === msg.mail);
      rows = rows.slice(0, 30);
      if (!rows.length) { this.mktErr(p, reqId, "NOTHING"); return; }
      let money = 0; const stacks = new Map<string, number>(); const gears: { id: string; snap: GearSnap }[] = [];
      // รับเฉพาะรายการที่กระเป๋ารับไหว (ตรวจบั๊ก 2026-11-15: เดิมไม่เช็กช่องอุปกรณ์ = ได้อุปกรณ์เกินเพดานกระเป๋า · วัตถุดิบเต็ม = ล้มทั้งชุด)
      let room = this.bagMax(p) - bagOf(p.items).length, full: "BAG_FULL" | "MAT_FULL" | null = null;
      rows = rows.filter((r) => {
        if (!((r.kind === "return" || r.kind === "reward") && r.item && r.qty > 0)) return true;
        const g = ITEMS[r.item]?.kind === "equip" ? parseInst(r.inst) : null;
        if (g) { if (room < 1) { full = "BAG_FULL"; return false; } room--; return true; }
        if ((stacks.get(r.item) ?? 0) + r.qty > matRoom(r.item, p.inv.get(r.item) ?? 0)) { full = "MAT_FULL"; return false; }   // วัตถุดิบเกินเพดาน = รายการนี้ยังไม่รับ
        stacks.set(r.item, (stacks.get(r.item) ?? 0) + r.qty); return true;
      });
      if (!rows.length) { this.mktErr(p, reqId, full ?? "NOTHING"); return; }
      stacks.clear();
      for (const r of rows) {
        money += r.money | 0;
        if ((r.kind === "return" || r.kind === "reward") && r.item && r.qty > 0) { const g = ITEMS[r.item]?.kind === "equip" ? parseInst(r.inst) : null; if (g) gears.push({ id: newInstId(), snap: g }); else stacks.set(r.item, (stacks.get(r.item) ?? 0) + r.qty); }
      }
      try {
        await this.env.DB.batch(marketClaimStatements(db, p.userId, rows.map((r) => r.id), p.money + money, [...stacks].map(([item, n]) => ({ item, countAfter: (p.inv.get(item) ?? 0) + n })), gears, now) as unknown as D1PreparedStatement[]);
      } catch (e) { console.error("market claim failed", e); this.mktErr(p, reqId, "SAVE_FAILED"); return; }
      p.money += money; econ("market_claim", money);
      for (const [item, n] of stacks) p.inv.set(item, (p.inv.get(item) ?? 0) + n);
      for (const g of gears) { const ni: ItemInst = { id: g.id, item: g.snap.item, enhance: g.snap.enhance, slot: null, ...(g.snap.element ? { element: asElement(g.snap.element) } : {}), ...(g.snap.roll ? { roll: g.snap.roll } : {}) }; p.items.push(ni); this.setOrigin(p, ni, g.snap.origin); }
      this.marketDone(p, reqId, "claim", money > 0 ? `ได้รับ ${money.toLocaleString("en-US")} เบี้ย` : undefined);
    })();
  }

  // ---------- จดหมาย (ผู้ใช้สั่ง 2026-10-20 · shared/mailConfig.ts · server/src/mailStore.ts) ----------
  /** กล่องตลาดเดิม (market_mail) → จดหมาย 1 ฉบับ (id "m<เลข>") */
  private marketMailView(r: { id: number; kind: string; item: string | null; qty: number; money: number; note: string | null; created_at: number; inst: string | null }): MailView {
    const g = parseInst(r.inst), items: MailItem[] = r.item && r.qty > 0 && r.kind !== "sale" && ITEMS[r.item] ? [{ item: r.item, qty: r.qty, ...(g ? { enhance: g.enhance, q: g.roll?.q ?? 0 } : {}) }] : [];
    const title = r.kind === "sale" ? "ขายของในตลาดได้" : r.kind === "return" ? "ของที่ลงขายถูกส่งคืน" : "ของรางวัล (กระเป๋าเต็ม)";
    return { id: `m${r.id}`, tab: r.kind === "sale" ? "pl" : r.kind === "reward" ? "rw" : "sys", title, from: r.kind === "sale" ? "ตลาด" : "ระบบ", body: r.note ?? "", at: r.created_at, exp: 0, read: false, claimed: false, money: r.money | 0, items };
  }
  private async mailRows(db: PDb, p: Player, now: number) {
    const raw = await listMail(db, p.userId, now);
    if (MARKET_ENABLED) await expireDue(db, now);
    const mkt = MARKET_ENABLED ? await unclaimedMail(db, p.userId, MARKET_MAIL_LIMIT) : [];
    if (!raw && !mkt) return null;
    const rows: MailView[] = [...(raw ?? []).map(mailToView), ...(mkt ?? []).map((r) => this.marketMailView(r))].sort((a, b) => b.at - a.at);
    return { rows, mkt: mkt ?? [] };
  }
  private async mailUnread(p: Player, now: number) {
    if (!MAIL_ENABLED || !this.env.DB) return;
    const r = await this.mailRows(this.env.DB as unknown as PDb, p, now).catch(() => null);
    if (r && this.players.get(p.id) === p) this.send(p, { t: "mail_unread", n: r.rows.filter((m) => !m.read || !m.claimed).length });
  }
  private mailErr(p: Player, reqId: string, code: MailErrCode) { this.send(p, { t: "mail_err", reqId, code }); }
  private async mailMsg(p: Player, msg: ClientMsg, now: number): Promise<void> {
    const reqId = "reqId" in msg && typeof msg.reqId === "string" && msg.reqId.length >= 1 && msg.reqId.length <= 64 ? msg.reqId : "";
    if (!MAIL_ENABLED || !this.env.DB) { if (reqId) this.mailErr(p, reqId, "NOT_READY"); else this.send(p, { t: "mail_list_r", rows: [], max: MAIL_MAX }); return; }
    const db = this.env.DB as unknown as PDb;
    const st = (p.mailSt ??= { busy: null, done: new Map<string, ServerMsg>(), times: [] as number[] });
    st.times = st.times.filter((t) => now - t < 10_000);
    if (st.times.length >= 20) { if (reqId) this.mailErr(p, reqId, "BUSY"); return; }
    st.times.push(now);
    const list = async () => {
      const r = await this.mailRows(db, p, now);
      const rows = r?.rows ?? [];
      this.send(p, { t: "mail_list_r", rows, max: MAIL_MAX });
      this.send(p, { t: "mail_unread", n: rows.filter((m) => !m.read || !m.claimed).length });
    };
    try {
      if (msg.t === "mail_list") { await list(); return; }
      if (msg.t === "mail_read") { const m = /^n(\d{1,12})$/.exec(String(msg.id ?? "")); if (m) await markRead(db, p.userId, Number(m[1]), now); await this.mailUnread(p, now); return; }
      if (msg.t !== "mail_claim" && msg.t !== "mail_delete") return;
      if (!reqId) { this.mailErr(p, "", "BAD_REQUEST"); return; }
      const prev = st.done.get(reqId); if (prev) { this.send(p, prev); return; }
      if (st.busy) { if (st.busy !== reqId) this.mailErr(p, reqId, "BUSY"); return; }
      if (p.shopBusy) { this.mailErr(p, reqId, "BUSY"); return; }   // ล็อกรวมของ/เบี้ย (ดู storageMsg)
      st.busy = reqId; p.shopBusy = `mail:${reqId}`;
      try {
        const r = await this.mailRows(db, p, now);
        if (!r) { this.mailErr(p, reqId, "NOT_READY"); return; }
        const ok = (op: "claim" | "delete", info?: string) => { const m: ServerMsg = { t: "mail_ok", reqId, op, ...(info ? { info } : {}) }; st.done.set(reqId, m); if (st.done.size > 40) st.done.delete(st.done.keys().next().value!); this.send(p, m); };
        if (msg.t === "mail_delete") {
          const want = Array.isArray(msg.ids) ? new Set(msg.ids.filter((x): x is string => typeof x === "string").slice(0, 60)) : null;
          const pick = r.rows.filter((m) => m.id.startsWith("n") && (want ? want.has(m.id) : m.read && m.claimed));
          if (want && pick.some((m) => !m.claimed)) { this.mailErr(p, reqId, "HAS_ITEMS"); return; }
          const n = await deleteMail(db, p.userId, pick.filter((m) => m.claimed).map((m) => Number(m.id.slice(1))));
          ok("delete", `ลบ ${n} ฉบับ`); await list(); return;
        }
        // รับของแนบ: ฉบับเดียว (id) หรือทั้งหมดที่ยังไม่รับ · รวมกล่องตลาด
        let target = r.rows.filter((m) => !m.claimed && (m.money > 0 || m.items.length > 0) && (typeof msg.id === "string" ? m.id === msg.id : true)).slice(0, 30);
        if (!target.length) { this.mailErr(p, reqId, "NOTHING"); return; }
        if (typeof msg.id !== "string") {   // รับทั้งหมด: เลือกเฉพาะฉบับที่กระเป๋ารับไหว (ตรวจบั๊ก 2026-11-15: เดิมช่องอุปกรณ์ไม่พอ = ล้มทั้งชุด เบี้ย/วัตถุดิบก็ไม่ได้)
          let room = this.bagMax(p) - bagOf(p.items).length; const use = new Map<string, number>(); const fit: typeof target = [];
          for (const m of target) {
            const g = m.items.reduce((a, it) => a + (ITEMS[it.item]?.kind === "equip" ? it.qty : 0), 0);
            const st = m.items.filter((it) => ITEMS[it.item]?.kind !== "equip");
            if (g > room || st.some((it) => it.qty + (use.get(it.item) ?? 0) > matRoom(it.item, p.inv.get(it.item) ?? 0))) continue;
            room -= g; for (const it of st) use.set(it.item, (use.get(it.item) ?? 0) + it.qty); fit.push(m);
          }
          if (fit.length) target = fit;   // ไม่มีฉบับไหนรับได้ = ใช้ชุดเดิม ให้ตอบ BAG_FULL/MAT_FULL ตามเดิม
        }
        let money = 0; const stacks = new Map<string, number>(); const gears: { id: string; snap: GearSnap }[] = [];
        const mktRows = r.mkt.filter((x) => target.some((m) => m.id === `m${x.id}`));
        for (const x of mktRows) {
          money += x.money | 0;
          if ((x.kind === "return" || x.kind === "reward") && x.item && x.qty > 0) { const g = ITEMS[x.item]?.kind === "equip" ? parseInst(x.inst) : null; if (g) gears.push({ id: newInstId(), snap: g }); else stacks.set(x.item, (stacks.get(x.item) ?? 0) + x.qty); }
        }
        const fresh = target.filter((m) => m.id.startsWith("n")), newIds = fresh.map((m) => Number(m.id.slice(1)));
        { const need = gears.length + fresh.reduce((a, m) => a + m.items.reduce((b, it) => b + (ITEMS[it.item]?.kind === "equip" ? it.qty : 0), 0), 0); if (need > 0 && bagOf(p.items).length + need > this.bagMax(p)) { this.mailErr(p, reqId, "BAG_FULL"); return; } }   // อุปกรณ์ครบตามจำนวนที่แนบ (เดิมตัดที่ 20 ชิ้น ส่วนเกินหายเงียบแต่ปิดจดหมายว่ารับแล้ว ตรวจบั๊ก 2026-11-15) · ตรวจช่องก่อนสร้างของ
        for (const m of fresh) {
          money += m.money;
          for (const it of m.items) { if (ITEMS[it.item]?.kind === "equip") for (let k = 0; k < it.qty; k++) gears.push({ id: newInstId(), snap: { item: it.item, enhance: it.enhance ?? 0, ...(isWbw(it.item) ? { roll: wbwRoll(rollTierOf(it.item), WBW_OFF_LINES) } : isPuroiAmulet(it.item) ? { roll: puroiRoll(it.item) } : isChalawanGear(it.item) ? { roll: chalawanRoll(it.item) } : isTplus(it.item) ? { roll: tplusRoll(it.item) } : (it.q ?? 0) > 0 && isGear(it.item) ? { roll: rollGear(Number((CATALOG.find((e) => e.id === it.item)?.tier ?? "T10").slice(1)) || 10, 1, Math.random, it.q!, offKindOf(it.item)) } : {}) } }); else stacks.set(it.item, (stacks.get(it.item) ?? 0) + it.qty); }   // อาวุธบอสโลก: สุ่มออฟ 5 แถวตอนรับจากจดหมาย · ของแนบมี q (ทีมงานส่ง เช่นของขวัญครีเอเตอร์ 2026-10-31) = สุ่มค่าตามคุณภาพนั้นตอนรับ (เหมือน GM /give ... orange)
        }
        for (const [item, n] of stacks) if (n > matRoom(item, p.inv.get(item) ?? 0)) { this.mailErr(p, reqId, "MAT_FULL"); return; }
        if (gears.length && bagOf(p.items).length + gears.length > this.bagMax(p)) { this.mailErr(p, reqId, "BAG_FULL"); return; }
        const stackRows = [...stacks].map(([item, n]) => ({ item, countAfter: (p.inv.get(item) ?? 0) + n }));
        const stmts = [   // batch เดียว: ของ/เบี้ยเขียนครั้งเดียวในชุดแรก
          ...(newIds.length ? mailClaimStatements(db, p.userId, newIds, p.money + money, stackRows, gears, now) : []),
          ...(mktRows.length ? marketClaimStatements(db, p.userId, mktRows.map((x) => x.id), p.money + money, newIds.length ? [] : stackRows, newIds.length ? [] : gears, now) : []),
        ];
        try { await this.env.DB.batch(stmts as unknown as D1PreparedStatement[]); }
        catch (e) { console.error("mail claim failed", e); this.mailErr(p, reqId, "SAVE_FAILED"); return; }
        p.money += money; econ("mail", money);
        for (const [item, n] of stacks) p.inv.set(item, (p.inv.get(item) ?? 0) + n);
        for (const g of gears) { const ni: ItemInst = { id: g.id, item: g.snap.item, enhance: g.snap.enhance, slot: null, ...(g.snap.element ? { element: asElement(g.snap.element) } : {}), ...(g.snap.roll ? { roll: g.snap.roll } : {}) }; p.items.push(ni); this.setOrigin(p, ni, g.snap.origin); }
        p.saved = null;
        this.send(p, { t: "inv", items: this.invOf(p) });
        this.send(p, { t: "stats", self: this.stats(p) });
        this.questInvChanged(p);
        ok("claim", `รับของแนบ ${target.length} ฉบับ${money > 0 ? ` · ${money.toLocaleString("en-US")} เบี้ย` : ""}`);
        await list();
      } finally { st.busy = null; if (p.shopBusy === `mail:${reqId}`) p.shopBusy = null; }
    } catch (e) { console.error("mail failed", e); if (reqId) this.mailErr(p, reqId, "ERROR"); }
  }

  /**
   * ของดรอปเข้ากระเป๋าทันที (ผู้ใช้สั่ง 2026-10-18 แทนของหล่นพื้น + สัตว์เลี้ยงเก็บของ)
   * บอทเปิด + ตั้งไม่เก็บของชนิด/คุณภาพนี้ (lootWanted) = ไม่รับ · อุปกรณ์แต่กระเป๋าอุปกรณ์เต็ม = ส่งจดหมาย (รับเองที่จดหมาย)
   */
  private autoLoot(p: Player, item: string, roll: GearRoll | undefined, now: number) {
    if (p.auto && !this.lootWanted(p, item, roll?.q)) return;
    if (isGear(item) && bagOf(p.items).length + 1 > this.bagMax(p)) { this.mailGear(p, item, roll ?? null, now); return; }
    this.give(p, item, 1, roll);
    this.dailyCount(p, "drop", 1, now, item);   // เควสประจำวัน: เก็บของดรอป
    this.send(p, { t: "inv", items: this.invOf(p) });
    if (isGear(item)) this.send(p, { t: "gear_drop", item, ...(roll ? { q: roll.q } : {}) });
    this.questInvChanged(p);
  }
  /** อุปกรณ์ที่ล้นกระเป๋า → จดหมาย (ตาราง market_mail ชนิด reward · รับได้ที่หน้าจดหมายของตลาด) */
  private mailGear(p: Player, item: string, roll: GearRoll | null, now: number) {
    // จดหมายอุปกรณ์ค้างเกิน BAG_MAIL_CAP (ตรวจบั๊ก 2026-11-15: ไม่มีเพดาน ค้าง 65,750 ฉบับ บางบัญชี 2,800 ฉบับ หน้าจดหมายดึงได้แค่ 100 = รับไม่ทันอยู่แล้ว)
    //   → ของสีต่ำสุด (ธรรมดา/เขียว) ที่ร้านรับซื้อ = ขายร้านอัตโนมัติเป็นเบี้ย · สีสูงกว่า/ของดันเจี้ยน-บอสโลก/ร้านไม่รับ = ส่งจดหมายเหมือนเดิม (ไม่ทิ้งของดี)
    const q = roll?.q ?? 0;
    if (BAG_MAIL_AUTOSELL && qRank(q) <= 1 && !isPuroiAmulet(item) && !isChalawanGear(item) && !isTplus(item) && !isWbw(item) && this.bagMailFull(p, now)) {
      const gain = gearSellPrice(item, 0, q);
      if (gain !== undefined && gain > 0) {
        p.money += gain; econ("bagmail_autosell", gain); p.asMoney = true;
        if (now >= (p.bagFullAt ?? 0)) { p.bagFullAt = now + 5000; this.send(p, { t: "notice", text: `กระเป๋าอุปกรณ์เต็ม และจดหมายอุปกรณ์ค้างเกิน ${BAG_MAIL_CAP} ฉบับ · ขาย${QUALITY_NAMES[q] ?? ""}ที่ดรอปให้ร้านอัตโนมัติ +${gain} เบี้ย` }); }
        return;
      }
    }
    const inst = marketInstJson({ item, enhance: 0, element: null, roll, origin: p.name || null });
    void this.env.DB?.prepare("INSERT INTO market_mail (user_id, kind, item, qty, inst, money, note, created_at) VALUES (?, 'reward', ?, 1, ?, 0, ?, ?)")
      .bind(p.userId, item, inst, BAG_FULL_NOTE, now).run().catch((e: unknown) => console.error("mail gear failed", p.userId.slice(0, 8), item, e));
    p.bagMailN = (p.bagMailN ?? 0) + 1;
    if (now >= (p.bagFullAt ?? 0)) { p.bagFullAt = now + 5000; this.send(p, { t: "notice", text: "กระเป๋าอุปกรณ์เต็ม · อุปกรณ์ที่ดรอปส่งไปที่จดหมายแล้ว" }); }
  }
  /** จดหมาย "กระเป๋าอุปกรณ์เต็ม" ที่ยังไม่รับถึงเพดานหรือยัง · นับจากฐานไม่ถี่กว่า 10 นาทีต่อคน (ผู้เล่นรับจดหมายแล้วยอดลดเอง) ระหว่างนั้นนับเพิ่มในหน่วยความจำ */
  private bagMailFull(p: Player, now: number): boolean {
    if (this.env.DB && now >= (p.bagMailAt ?? 0)) {
      p.bagMailAt = now + 10 * 60_000;
      void this.env.DB.prepare("SELECT COUNT(*) AS n FROM market_mail WHERE user_id = ? AND claimed = 0 AND kind = 'reward' AND note = ?").bind(p.userId, BAG_FULL_NOTE)
        .first<{ n: number }>().then((r) => { if (r) p.bagMailN = Number(r.n) || 0; }).catch(() => { /* นับไม่ได้ = ใช้ยอดในหน่วยความจำ */ });
    }
    return (p.bagMailN ?? 0) >= BAG_MAIL_CAP;
  }

  /** ตัวนับของซ้อนกองในกระเป๋า (ใช้กับ pooledCount / pooledSplit) */
  private invCount(p: Player): (item: string) => number { return (item) => p.inv.get(item) ?? 0; }
  private give(p: Player, item: string, n: number, roll?: GearRoll) {
    { const cd = n > 0 ? cardDefOf(item) : undefined; if (cd) { const seen = (p.quests.cardSeen ??= []); if (!seen.includes(cd.id)) { seen.push(cd.id); p.saved = null; } } }   // สมุดมอน: บันทึกการ์ดที่เคยได้
    if (isGear(item) && !roll && (isPuroiAmulet(item) || isChalawanGear(item))) { for (let k = 0; k < n; k++) this.give(p, item, 1, isPuroiAmulet(item) ? puroiRoll(item) : chalawanRoll(item)); return; }   // ของดันเจี้ยน: ต้องมีค่าสุ่มประจำชิ้น (pa) เสมอ ไม่งั้นค่าเพี้ยน (พบ 2026-11-15)
    if (isGear(item) && !roll && isTplus(item)) { for (let k = 0; k < n; k++) this.give(p, item, 1, tplusRoll(item)); return; }   // อุปกรณ์ T+: ออปชั่นสุ่ม + สีเทียร์ประจำชิ้น
    if (isGear(item) && !roll && isWbw(item)) { for (let k = 0; k < n; k++) this.give(p, item, 1, wbwRoll(rollTierOf(item), WBW_OFF_LINES)); return; }   // อาวุธบอสโลก: ออฟสุ่ม 5 แถวทุกชิ้น (สุ่มแยกชิ้นละชุด)
    if (isGear(item)) { for (const i of mint(p.items, item, n, undefined, roll ?? null)) this.setOrigin(p, i, p.name); }
    else { const have = p.inv.get(item) ?? 0; p.inv.set(item, have + Math.min(n, matRoom(item, have))); }   // วัตถุดิบเกิน 100 = ส่วนเกินหาย (shared/bagLimit.ts)
  }
  /** ตั้งชื่อเจ้าของแรกของอุปกรณ์ชิ้นที่ได้มาใหม่ (ชื่อว่าง = ไม่ตั้ง) แล้วรอบันทึก */
  /**
   * สิทธิ์ชุดมือใหม่ "ตัวละครละ 1 ครั้ง" (ผู้ใช้สั่ง 2026-10-19 · เดิมไอดีละครั้ง สร้างช่องใหม่แล้วรับไม่ได้)
   * ตัวละคร = บัญชี + created_at (คงที่ตอนสลับช่อง/เก็บตู้) · แถว mall_log req = starter:<uid>:<created_at>
   * แถวแบบเดิม (req = starter:<uid>) = ตัวละครที่มีอยู่แล้วตอนบัญชีรับไป (created_at ≤ เวลารับ) นับว่ารับแล้ว · ตัวที่สร้างหลังจากนั้นรับได้
   */
  private async starterKey(p: Player): Promise<{ req: string; legacy: string; cAt: number }> {
    const row = await this.env.DB!.prepare("SELECT created_at FROM characters WHERE user_id = ?").bind(p.userId).first<{ created_at: number }>();
    const cAt = Number(row?.created_at) || 0;
    return { req: `starter:${p.userId}:${cAt}`, legacy: `starter:${p.userId}`, cAt };
  }
  private static readonly STARTER_TAKEN = "SELECT 1 FROM mall_log WHERE user_id = ?2 AND product = ?3 AND (req = ?1 OR (req = ?5 AND created_at >= ?6))";
  /** NPC สนับสนุนมือใหม่: บอกว่าตัวละครนี้รับชุดมือใหม่ไปแล้วหรือยัง (mall_log product = starter_kit) */
  private async starterKitUi(p: Player, npc: string) {
    let claimed = false;
    try { const k = await this.starterKey(p); claimed = !!(await this.env.DB?.prepare(`${MapRoom.STARTER_TAKEN} LIMIT 1`).bind(k.req, p.userId, STARTER_PRODUCT, 0, k.legacy, k.cAt).first()); }
    catch (e) { console.error("starter ui failed", e); this.send(p, { t: "notice", text: "ระบบรับของมือใหม่ยังไม่พร้อม ลองใหม่อีกครั้ง" }); return; }
    if (!this.players.has(p.id)) return;
    if (claimed) this.starterQuestDone(p);   // ตัวนี้รับชุดไปแล้ว: คุยกับชาวบ้าน = ส่งเควสเลย (ไปเควสปูนาต่อ)
    this.send(p, { t: "starter_ui", npc, claimed });
  }

  /**
   * รับชุดมือใหม่ (สเปกผู้ใช้ 2026-10-18 · ตัวละครละครั้งตั้งแต่ 2026-10-19 ดู starterKey) · บันทึกสิทธิ์ใน mall_log ก่อน (INSERT … WHERE NOT EXISTS กันกดซ้อน/หลายตัวละคร) แล้วจึงให้ของ
   * ของ: อุปกรณ์ T0 4 ชิ้น +5 (ไม่มีออฟ) + ยาแดง 5 + ยาฟ้า 5 + เบี้ย 1,000 เข้าตัวละครที่กดรับ · บันทึกตัวละครตามรอบปกติ (p.saved = null = เขียนเต็มรอบถัดไป เหมือนร้านทอง)
   */
  private async starterKitClaim(p: Player, now: number) {
    if (!STARTER_ENABLED || !this.env.DB || p.dead || p.starterBusy) return;
    if (!this.nearNpc(p, STARTER_NPC)) { this.send(p, { t: "notice", text: "เดินไปคุยกับชาวบ้านก่อน" }); return; }
    p.starterBusy = true;
    try {
      let changes = 0;
      try {
        const k = await this.starterKey(p);
        const r = await this.env.DB.batch([this.env.DB.prepare(`INSERT INTO mall_log (req, user_id, product, qty, gold, created_at) SELECT ?1, ?2, ?3, 1, 0, ?4 WHERE NOT EXISTS (${MapRoom.STARTER_TAKEN})`).bind(k.req, p.userId, STARTER_PRODUCT, now, k.legacy, k.cAt)]);
        changes = r[0]?.meta?.changes ?? 0;
      } catch (e) { console.error("starter claim failed", e); this.send(p, { t: "notice", text: "รับของไม่สำเร็จ ลองใหม่อีกครั้ง" }); return; }
      if (!this.players.has(p.id)) return;
      if (changes < 1) { this.send(p, { t: "starter_ui", npc: STARTER_NPC, claimed: true }); this.send(p, { t: "notice", text: "ตัวละครนี้รับชุดมือใหม่ไปแล้ว" }); return; }
      for (const g of STARTER_GEAR) for (const i of mint(p.items, g.id, 1, undefined, null)) { i.enhance = STARTER_ENHANCE; this.setOrigin(p, i, p.name); }
      void sendMail(this.env.DB as unknown as PDb, p.userId, { title: "ยาเริ่มต้นสำหรับผู้เล่นใหม่", body: "ยาแดงและยาฟ้าอย่างละ 500 ขวด ใช้ระหว่างเก็บเลเวล", items: STARTER_ITEMS.map((s) => ({ item: s.item, qty: s.count })) }, now)
        .then(() => this.mailUnread(p, Date.now())).catch((e) => console.error("starter potion mail failed", e));   // ยาเริ่มต้นส่งทางจดหมาย (ผู้ใช้สั่ง 2026-11-01)
      p.money += STARTER_MONEY; econ("starter", STARTER_MONEY);
      p.saved = null;
      this.starterQuestDone(p);   // เควสมือใหม่: รับชุด = ส่งเควส (EXP + รับเควสปูนาต่อ)
      this.send(p, { t: "inv", items: this.invOf(p) });
      this.send(p, { t: "stats", self: this.stats(p) });
      this.send(p, { t: "starter_ui", npc: STARTER_NPC, claimed: true, got: true });
      this.questInvChanged(p);
    } finally { p.starterBusy = false; }
  }

  /** รับชุดมือใหม่แล้ว = ส่งเควส "ของฝากชาวบ้าน" เสมอ แม้ยังไม่ได้กดรับเควส (ปิดหน้าเสนอไป/ไปหา NPC ก่อน) → เควสปูนาขึ้นต่อ (ผู้ใช้แจ้ง 2026-11-01 รับชุดแล้วไม่มีเควสต่อ) */
  private starterQuestDone(p: Player) {
    const lg = p.quests;
    if (!QUESTS[STARTER_QUEST] || lg.done.includes(STARTER_QUEST)) return;
    if (!(STARTER_QUEST in lg.active)) lg.active[STARTER_QUEST] = 0;
    this.completeQuest(p, STARTER_QUEST);
  }
  private setOrigin(p: Player, i: ItemInst, name: string | null | undefined) {
    if (!name) return;
    i.origin = name; (p.originNew ??= new Map()).set(i.id, name);
  }
  /** เข้าเกม: โหลดชื่อเจ้าของแรกของอุปกรณ์ที่ถืออยู่ (ไม่มีตาราง = ไม่มีข้อมูล) แล้วส่งกระเป๋าใหม่ */
  private async originWelcome(p: Player): Promise<void> {
    if (!this.env.DB) return;
    try {
      const m = await loadOrigins(this.env.DB as unknown as PDb, p.userId);
      if (!m.size || !this.players.has(p.id)) return;
      for (const i of p.items) { const n = m.get(i.id); if (n && !i.origin) i.origin = n; }
      this.send(p, { t: "inv", items: this.invOf(p) });
    } catch { /* ข้าม */ }
  }
  /** เอาของออกจากกระเป๋า (อุปกรณ์: ชิ้นบวกต่ำสุดก่อน และจดไว้ลบแถวตอนบันทึก) */
  // ---------- อีเวนต์ฮาโลวีน (shared/halloween.ts · docs/halloween-event.md) ----------
  private async hwSend(p: Player, open = false) {
    const c = await this.hwLoad(p), now = Date.now();
    if (!this.players.has(p.id)) return;
    this.send(p, { t: "hw_state", pts: (p.quests.hw?.pts ?? 0) + (c?.bought ?? 0), open, exchange: this.hwShopOn(now), left: hwExchangeLeft(p.quests.hw, now), cap: HW_DAILY_EXCHANGE_PTS });
  }
  /** แลกแคนดี้ → แต้ม: ตรวจจำนวนในกระเป๋าจริงก่อนหัก · หักของ + บวกแต้มในหน่วยความจำ แล้วบันทึกรอบ save ถัดไป (p.saved = null) */
  private hwExchange(p: Player, msg: { reqId?: unknown; sel?: unknown }, now: number) {
    const reqId = typeof msg.reqId === "string" ? msg.reqId.slice(0, 64) : "";
    const plan = planExchange(msg.sel, (i) => p.inv.get(i) ?? 0, this.hwShopOn(now), hwExchangeLeft(p.quests.hw, now));   // วันละไม่เกิน HW_DAILY_EXCHANGE_PTS
    if (!plan.ok) { this.send(p, { t: "hw_result", reqId, ok: false, code: plan.code }); return; }
    for (const [item, n] of plan.take) this.take(p, item, n);
    p.quests.hw = hwAddExchanged(p.quests.hw, plan.pts, now);
    p.saved = null;
    console.info("[halloween] แลก", p.name, JSON.stringify(plan.take), "+", plan.pts, "รวม", p.quests.hw.pts);
    this.send(p, { t: "inv", items: this.invOf(p) });
    this.send(p, { t: "hw_result", reqId, ok: true, got: plan.pts });
    void this.hwSend(p);
    this.questInvChanged(p);
  }
  // ---------- หน้ากิจกรรมฮาโลวีน (shared/halloweenGacha.ts · แพ็ก siam_halloween_pack_v2) ----------
  /** ช่วงสุ่ม/ซื้อแต้ม/ภารกิจ · env HW_TEST = "1" เปิดทดสอบก่อนวันเริ่ม (เฉพาะเครื่องทดสอบ) */
  private hwOn(now: number): boolean { return hwPullOpen(now) || this.env.HW_TEST === "1"; }
  private hwShopOn(now: number): boolean { return hwShopOpen(now) || this.env.HW_TEST === "1"; }
  /** ของรางวัลหายากขึ้นไปที่มีแล้ว (ผูกตัวละคร ฝากคลังไม่ได้ → ดูในกระเป๋าพอ) */
  private hwOwned(p: Player): Set<string> { return new Set(HW_PRIZES.filter((x) => x.r > 0 && (p.inv.get(x.item) ?? 0) > 0).map((x) => x.item)); }
  /** ทอง + แต้มที่ซื้อด้วยทอง (ผลรวม mall_log hw_points ของตัวละคร) */
  private async hwLoad(p: Player): Promise<{ db: PDb; owner: string; gold: number; bought: number } | null> {
    if (!MALL_ENABLED || !this.env.DB) return null;
    try {
      const db = this.env.DB as unknown as PDb, owner = await this.ownerKey(p), row = await loadMall(db, p.userId, owner);
      return row ? { db, owner, gold: row.gold, bought: row.counts[HW_POINTS_PRODUCT] ?? 0 } : null;
    } catch { return null; }
  }
  private hwView(p: Player, gold: number, bought: number, now: number): HwView {
    const st = p.quests.hw, ms = hwMsToday(st, now);
    return {
      pts: (st?.pts ?? 0) + bought, gold, coins: st?.coins ?? 0, total: st?.total ?? 0, mile: st?.mile ?? [], tickets: p.inv.get(HW_TICKET) ?? 0, buys: hwBuysToday(st, now),
      ms: HW_MISSIONS.map((m) => ({ id: m.id, cur: hwMsProgress(m, ms), got: ms.got.includes(m.id) })), owned: [...this.hwOwned(p)], end: hwEnd(), pull: this.hwOn(now), shop: this.hwShopOn(now),
    };
  }
  private async hwOpenEv(p: Player, now: number) {
    const c = await this.hwLoad(p);
    if (this.players.has(p.id)) this.send(p, { t: "hw_ev", v: this.hwView(p, c?.gold ?? 0, c?.bought ?? 0, now) });
  }
  private hwFail(p: Player, reqId: string, code: HwGachaErr) { this.send(p, { t: "hw_err", reqId, code, text: HW_GACHA_ERR_TH[code] }); }
  /** ทำรายการทีละอย่าง · reqId ซ้ำ = ส่งผลเดิม */
  private async hwOp(p: Player, rawReq: unknown, op: (c: { db: PDb; owner: string; gold: number; bought: number }, id: string) => Promise<ServerMsg | HwGachaErr>) {
    const id = typeof rawReq === "string" && rawReq.length >= 1 && rawReq.length <= 64 ? rawReq : null;
    if (!id) { this.hwFail(p, "", "BAD_REQUEST"); return; }
    const prev = p.hwDone?.get(id);
    if (prev) { this.send(p, prev); return; }
    if (p.hwBusy || p.dead) { this.hwFail(p, id, "BUSY"); return; }
    p.hwBusy = true;
    try {
      const c = await this.hwLoad(p);
      if (!c || !this.players.has(p.id)) { this.hwFail(p, id, "NOT_READY"); return; }
      const r = await op(c, id);
      if (typeof r === "string") { this.hwFail(p, id, r); return; }
      const done = (p.hwDone ??= new Map());
      done.set(id, r); if (done.size > 20) done.delete(done.keys().next().value!);
      this.send(p, r);
    } finally { p.hwBusy = false; }
  }
  /** ซื้อแต้มด้วยทอง: หักทอง + บันทึก mall_log (hw_points) ใน batch เดียว · แต้มนับจาก mall_log จึงไม่หายแม้เซิร์ฟล่มก่อนบันทึกตัวละคร */
  private async hwBuy(p: Player, c: { db: PDb; owner: string; gold: number; bought: number }, id: string, now: number): Promise<ServerMsg | HwGachaErr> {
    if (!this.hwOn(now)) return "CLOSED";
    if (c.gold < HW_BUY_GOLD) return "NOT_ENOUGH_GOLD";
    let res: { meta?: { changes?: number } }[];
    try { res = await this.env.DB!.batch(buyStatements(c.db, { userId: p.userId, owner: c.owner, req: `hw:${p.userId}:${id}`, product: HW_POINTS_PRODUCT, qty: HW_BUY_PTS, cost: HW_BUY_GOLD, now, once: false, inv: [] }) as unknown as D1PreparedStatement[]); }
    catch (e) { console.error("halloween buy points failed", e); return "SAVE_FAILED"; }
    if ((res[0]?.meta?.changes ?? 0) < 1) return "NOT_ENOUGH_GOLD";
    const st = (p.quests.hw ??= { pts: 0 });
    st.buys = hwBuysToday(st, now) + 1; st.bday = thaiDay(now); p.saved = null;
    console.info("[halloween] ซื้อแต้ม", p.name, HW_BUY_PTS, "ทอง", HW_BUY_GOLD);
    const fresh = await loadMall(c.db, p.userId, c.owner);
    if (fresh) { this.send(p, this.mallStateMsg(p, fresh)); this.send(p, { t: "premium", gold: fresh.gold, petUntil: p.petUntil ?? 0 }); }
    return { t: "hw_ok", reqId: id, text: `ซื้อ ${HW_BUY_PTS.toLocaleString("en-US")} แต้มแล้ว`, v: this.hwView(p, fresh?.gold ?? c.gold - HW_BUY_GOLD, c.bought + HW_BUY_PTS, now) };
  }
  /** สุ่มกาชา: หักแต้ม (หรือตั๋ว 1 ใบ) → ของเข้ากระเป๋า · ของซ้ำ/เหรียญแถม → เหรียญแลก */
  private hwPull(p: Player, c: { gold: number; bought: number }, id: string, n: 1 | 10, ticket: boolean, now: number): ServerMsg | HwGachaErr {
    if (!this.hwOn(now)) return "CLOSED";
    const useTicket = ticket && n === 1, cost = useTicket ? 0 : hwPullCost(n), st = (p.quests.hw ??= { pts: 0 });
    if (useTicket ? (p.inv.get(HW_TICKET) ?? 0) < 1 : st.pts + c.bought < cost) return useTicket ? "BAD_REQUEST" : "NOT_ENOUGH_PTS";
    const plan = planPull(n, this.hwOwned(p));
    if (useTicket) this.take(p, HW_TICKET, 1);
    st.pts -= cost; st.coins = (st.coins ?? 0) + plan.coins;
    for (const [item, k] of plan.grant) this.give(p, item, k);
    p.saved = null;
    this.send(p, { t: "inv", items: this.invOf(p) });
    for (const r of plan.results) {   // ได้สกินอาวุธ/ปีก (ไม่ซ้ำ) = ประกาศทั้งเซิร์ฟ แบบกาชาปีก
      const pz = hwPrize(r.id);
      if (pz && pz.r >= 2 && !r.dup && this.env.CHAT_HUB) void this.chatHub().announce(`🎃 ${p.name} ได้รับ${pz.name} จากกาชาฮาโลวีน!`, pz.r === 3 ? 10 : 8).catch(() => {});
    }
    console.info("[halloween] สุ่ม", p.name, n, useTicket ? "ตั๋ว" : `${cost} แต้ม`, JSON.stringify(plan.results.map((r) => r.id + (r.dup ? "(ซ้ำ)" : ""))), "+เหรียญ", plan.coins);
    return { t: "hw_pulled", reqId: id, results: plan.results, bonus: plan.bonus, v: this.hwView(p, c.gold, c.bought, now) };
  }
  /** ร้านแลก: ของที่ยังไม่มี แลกด้วยเหรียญแลก */
  private hwShop(p: Player, c: { gold: number; bought: number }, id: string, prizeId: unknown, now: number): ServerMsg | HwGachaErr {
    if (!this.hwShopOn(now)) return "CLOSED";
    const pz = hwPrize(prizeId), st = (p.quests.hw ??= { pts: 0 });
    if (!pz?.price) return "BAD_REQUEST";
    if (this.hwOwned(p).has(pz.item)) return "OWNED";
    if ((st.coins ?? 0) < pz.price) return "NOT_ENOUGH_COINS";
    st.coins = (st.coins ?? 0) - pz.price;
    this.give(p, pz.item, 1);
    p.saved = null;
    this.send(p, { t: "inv", items: this.invOf(p) });
    console.info("[halloween] ร้านแลก", p.name, pz.id, "-", pz.price, "เหรียญ");
    return { t: "hw_ok", reqId: id, text: `แลก${pz.name}แล้ว`, v: this.hwView(p, c.gold, c.bought, now) };
  }
  /** รับรางวัลสะสม (mile = เป้าแต้ม) หรือรางวัลภารกิจวันนี้ (ms = รหัสภารกิจ) */
  private hwClaim(p: Player, c: { gold: number; bought: number }, id: string, msg: { mile?: unknown; ms?: unknown }, now: number): ServerMsg | HwGachaErr {
    const st = (p.quests.hw ??= { pts: 0 });
    let text = "";
    if (msg.mile != null) {
      if (!this.hwShopOn(now)) return "CLOSED";
      const m = HW_MILES.find((x) => x.at === msg.mile);
      if (!m || (st.total ?? 0) < m.at) return "BAD_REQUEST";
      if (st.mile?.includes(m.at)) return "DONE";
      st.mile = [...(st.mile ?? []), m.at];
      if (m.coins) st.coins = (st.coins ?? 0) + m.coins;
      if (m.item) this.give(p, m.item, m.count ?? 1);
      text = `ได้รับ ${m.label}`;
      if (m.np) {
        const r = rollMileNameplate(this.hwOwned(p));
        if ("item" in r) { this.give(p, r.item, 1); text = `ได้รับ${HW_PRIZES.find((x) => x.item === r.item)?.name ?? "กรอบชื่อ"}`; }
        else { st.coins = (st.coins ?? 0) + r.coins; text = `มีกรอบชื่อครบแล้ว ได้เหรียญแลก ×${r.coins} แทน`; }
      }
    } else {
      if (!this.hwOn(now)) return "CLOSED";
      const m = HW_MISSIONS.find((x) => x.id === msg.ms), ms = hwMsToday(st, now);
      if (!m || hwMsProgress(m, ms) < m.need) return "BAD_REQUEST";
      if (ms.got.includes(m.id)) return "DONE";
      st.ms = { ...ms, got: [...ms.got, m.id] };
      st.pts += m.pts;
      text = `ได้รับ ${m.pts} แต้ม`;
    }
    p.saved = null;
    this.send(p, { t: "inv", items: this.invOf(p) });
    return { t: "hw_ok", reqId: id, text, v: this.hwView(p, c.gold, c.bought, now) };
  }

  // ---------- กิจกรรมลอยกระทง (shared/loyEvent.ts · server/src/loyStore.ts) ----------
  /** ช่วงลอย/ภารกิจ/แลกแต้มบุญ · env LOY_TEST = "1" เปิดทดสอบนอกช่วง (เฉพาะเครื่องทดสอบ) */
  private loyOn(now: number): boolean { return loyActive(now) || this.env.LOY_TEST === "1"; }
  /** ร้านแลก/รับรางวัลสะสม/ฉายา/โปรเติม (ต่อเวลาถึง 3 ธ.ค.) */
  private loyShopOn(now: number): boolean { return loyShopOpen(now) || this.env.LOY_TEST === "1"; }
  private loySt(p: Player): LoyState { return (p.quests.loy ??= { merit: 0 }); }
  /** ตัวนับภารกิจรายวัน (เฉพาะช่วงกิจกรรม) */
  private loyCount(p: Player, c: LoyCounter, n: number, now: number) {
    if (n <= 0 || !this.loyOn(now)) return;
    if (loyAddCount(this.loySt(p), c, n, now)) p.saved = null;
  }
  /** ปีก/กรอบชื่อที่มีแล้ว (ได้ซ้ำ = แตกเป็นเหรียญ): ในกระเป๋า + ปีกที่เก็บเข้าสมุดแล้ว */
  private loyOwned(p: Player): Set<string> {
    const book = new Set(p.quests.wingBook ?? []);
    return new Set(LOY_PRIZES.filter((x) => x.dup !== undefined && x.item && ((p.inv.get(x.item) ?? 0) > 0 || LOY_WINGS.some((w) => w.item === x.item && book.has(w.kind)))).map((x) => x.item!));
  }
  private async loyLoad(p: Player): Promise<LoyCtx | null> {
    if (!this.env.DB) return null;
    try {
      const db = this.env.DB as unknown as PDb, owner = await this.ownerKey(p);
      const [row, acct, top] = await Promise.all([MALL_ENABLED ? loadMall(db, p.userId, owner) : Promise.resolve(null), loyAcctCounts(db, p.userId), loyTopupThb(db, p.userId)]);
      return { db, owner, gold: row?.gold ?? 0, bought: row?.counts[LOY_MERIT_PRODUCT] ?? 0, shop: acct.shop, topGot: acct.topGot, top };
    } catch (e) { console.error("[loy] load failed", String(e)); return null; }
  }
  private loyView(p: Player, c: LoyCtx, now: number): LoyView {
    const st = p.quests.loy, ms = loyMsToday(st, now);
    return {
      merit: (st?.merit ?? 0) + c.bought, coins: st?.coins ?? 0, tickets: p.inv.get(LOY_TICKET) ?? 0, gold: c.gold, fl: st?.fl ?? 0, ex: st?.ex ?? 0, exLeft: loyExLeft(st, now),
      mile: st?.mile ?? [], tt: st?.tt ?? [], ms: { c: ms.c, got: ms.got }, reset: loyNextReset(now), owned: [...this.loyOwned(p)], shop: c.shop, top: c.top, topGot: c.topGot, topOk: true,
      mats: LOY_MATS.map((m) => p.inv.get(m.item) ?? 0), prayed: (ms.c.pray ?? 0) > 0, active: this.loyOn(now), shopOpen: this.loyShopOn(now), moon: loyFullMoon(now),
    };
  }
  /** เปิดหน้ากิจกรรม (npc = คุยกับนางยักษ์นพมาศ) · โหลดยอดเติม/ขีดจำกัดของบัญชีไม่ได้ = ยังเปิดได้ (ยอดเป็น 0 · ปุ่มรับโปรเติมปิด) */
  private async loyOpen(p: Player, npc: boolean) {
    const now = Date.now(), c = await this.loyLoad(p);
    if (!this.players.has(p.id)) return;
    this.loyCount(p, "login", 1, now);   // "เข้าเกมวันนี้": คนที่ออนไลน์ข้าม 05:00 / ก่อนกิจกรรมเริ่ม (นับตอนเข้าแมพเท่านั้น) เปิดหน้ากิจกรรมแล้วนับ · บั๊ก 2026-11-18
    const v = this.loyView(p, c ?? { db: null as unknown as PDb, owner: "", gold: 0, bought: 0, shop: {}, topGot: [], top: 0 }, now);
    if (!c) v.topOk = false;
    this.send(p, { t: "loy_ev", v, ...(npc ? { npc: true } : {}) });
  }
  private loyFail(p: Player, reqId: string, code: LoyErr) { this.send(p, { t: "loy_err", reqId, code, text: LOY_ERR_TH[code] }); }
  /** ทำรายการทีละอย่างต่อผู้เล่น · reqId ซ้ำ = ส่งผลเดิม (กดซ้ำ/เน็ตส่งซ้ำไม่หักซ้ำ) */
  private async loyOp(p: Player, rawReq: unknown, op: (c: LoyCtx, id: string) => Promise<ServerMsg | LoyErr> | ServerMsg | LoyErr) {
    const id = typeof rawReq === "string" && rawReq.length >= 1 && rawReq.length <= 64 ? rawReq : null;
    if (!id) { this.loyFail(p, "", "BAD_REQUEST"); return; }
    const prev = p.loyDone?.get(id);
    if (prev) { this.send(p, prev); return; }
    if (p.loyBusy || p.dead) { this.loyFail(p, id, "BUSY"); return; }
    p.loyBusy = true;
    try {
      const c = await this.loyLoad(p);
      if (!c || !this.players.has(p.id)) { this.loyFail(p, id, "NOT_READY"); return; }
      const r = await op(c, id);
      if (typeof r === "string") { this.loyFail(p, id, r); return; }
      const done = (p.loyDone ??= new Map());
      done.set(id, r); if (done.size > 20) done.delete(done.keys().next().value!);
      this.send(p, r);
    } finally { p.loyBusy = false; }
  }
  /** ลอยกระทง n ใบ: ตั๋วก่อน ที่เหลือใบละ 90 แต้มบุญ · สุ่มที่ server · ของซ้ำ/เหรียญแถม → เหรียญแลก */
  private loyFloat(p: Player, c: LoyCtx, id: string, n: 1 | 10, now: number): ServerMsg | LoyErr {
    if (!this.loyOn(now)) return "CLOSED";
    const st = this.loySt(p), cost = loyFloatCost(n, p.inv.get(LOY_TICKET) ?? 0);
    if (st.merit + c.bought < cost.merit) return "NOT_ENOUGH_MERIT";
    const plan = planLoyFloat(n, this.loyOwned(p));
    if (cost.tickets) this.take(p, LOY_TICKET, cost.tickets);
    st.merit -= cost.merit; st.coins = (st.coins ?? 0) + plan.coins; st.fl = (st.fl ?? 0) + n;
    loyAddCount(st, "float", n, now);
    for (const [item, k] of plan.grant) this.give(p, item, k);
    p.saved = null;
    this.send(p, { t: "inv", items: this.invOf(p) });
    for (const r of plan.results) {   // ปีกตำนานขึ้นไป (ไม่ซ้ำ) = ประกาศทั้งเซิร์ฟ
      const pz = loyPrize(r.id);
      if (pz && pz.r >= 2 && !r.dup && this.env.CHAT_HUB) void this.chatHub().announce(`🏮 ${p.name} ลอยกระทงได้${pz.name}!`, pz.r === 3 ? 10 : 8).catch(() => {});
    }
    console.info("[loy] ลอย", p.name, n, `ตั๋ว ${cost.tickets} แต้ม ${cost.merit}`, JSON.stringify(plan.results.map((r) => r.id + (r.dup ? "(ซ้ำ)" : ""))), "+เหรียญ", plan.coins);
    return { t: "loy_floated", reqId: id, results: plan.results, v: this.loyView(p, c, now) };
  }
  /** แลกวัตถุดิบเป็นแต้มบุญ (วันละ LOY_EX_DAILY แต้ม · คืนวันเพ็ญได้ ×2 · โควตา/รางวัลสะสมนับแต้มก่อนคูณ) */
  private loyExchange(p: Player, c: LoyCtx, id: string, sel: unknown, now: number): ServerMsg | LoyErr {
    if (!this.loyOn(now)) return "CLOSED";
    const st = this.loySt(p), plan = planLoyExchange(sel, (i) => p.inv.get(i) ?? 0, loyExLeft(st, now));
    if (!plan.ok) return plan.code;
    for (const [item, k] of plan.take) this.take(p, item, k);
    const day = loyDay(now), gain = plan.pts * loyMult(now);
    st.xt = (st.xd === day ? st.xt ?? 0 : 0) + plan.pts; st.xd = day; st.ex = (st.ex ?? 0) + plan.pts; st.merit += gain;
    loyAddCount(st, "ex", 1, now);
    p.saved = null;
    this.send(p, { t: "inv", items: this.invOf(p) });
    this.questInvChanged(p);
    console.info("[loy] แลกแต้มบุญ", p.name, JSON.stringify(plan.take), "+", gain);
    return { t: "loy_ok", reqId: id, text: `ได้แต้มบุญ ${gain.toLocaleString("en-US")} แต้ม`, v: this.loyView(p, c, now) };
  }
  /** ซื้อแต้มบุญด้วยทอง: หักทอง + mall_log (loy_merit ของตัวละคร) ใน batch เดียว · แต้มนับจาก mall_log จึงไม่หายแม้เซิร์ฟล่ม */
  private async loyBuy(p: Player, c: LoyCtx, id: string, now: number): Promise<ServerMsg | LoyErr> {
    if (!this.loyOn(now)) return "CLOSED";
    if (!MALL_ENABLED || c.gold < LOY_BUY_GOLD) return "NOT_ENOUGH_GOLD";
    let res: { meta?: { changes?: number } }[];
    try { res = await this.env.DB!.batch(buyStatements(c.db, { userId: p.userId, owner: c.owner, req: `loy:${p.userId}:${id}`, product: LOY_MERIT_PRODUCT, qty: LOY_BUY_MERIT, cost: LOY_BUY_GOLD, now, once: false, inv: [] }) as unknown as D1PreparedStatement[]); }
    catch (e) { console.error("[loy] buy merit failed", e); return "SAVE_FAILED"; }
    if ((res[0]?.meta?.changes ?? 0) < 1) return "NOT_ENOUGH_GOLD";
    console.info("[loy] ซื้อแต้มบุญ", p.name, LOY_BUY_MERIT, "ทอง", LOY_BUY_GOLD);
    const fresh = await loadMall(c.db, p.userId, c.owner);
    if (fresh && this.players.has(p.id)) { this.send(p, this.mallStateMsg(p, fresh)); this.send(p, { t: "premium", gold: fresh.gold, petUntil: p.petUntil ?? 0 }); }
    return { t: "loy_ok", reqId: id, text: `ซื้อแต้มบุญ ${LOY_BUY_MERIT.toLocaleString("en-US")} แต้มแล้ว`, v: this.loyView(p, { ...c, gold: fresh?.gold ?? c.gold - LOY_BUY_GOLD, bought: c.bought + LOY_BUY_MERIT }, now) };
  }
  /** ร้านแลก: บันทึกขีดจำกัดของบัญชีก่อน (ในคำสั่งเดียว) แล้วจึงหักเหรียญ + ให้ของ · บันทึกตัวละครทันที */
  private async loyShop(p: Player, c: LoyCtx, id: string, sid: unknown, now: number): Promise<ServerMsg | LoyErr> {
    if (!this.loyShopOn(now)) return "CLOSED";
    const it = loyShopItem(sid), st = this.loySt(p);
    if (!it || !it.item || !ITEMS[it.item]) return "BAD_REQUEST";
    if ((c.shop[it.id] ?? 0) >= it.lim) return "LIMIT";
    if ((st.coins ?? 0) < it.price) return "NOT_ENOUGH_COINS";
    let ok = false;
    try { ok = await loyShopRecord(c.db, { userId: p.userId, req: id, id: it.id, lim: it.lim, now }); } catch (e) { console.error("[loy] shop record failed", e); return "SAVE_FAILED"; }
    if (!ok) return "LIMIT";
    st.coins = (st.coins ?? 0) - it.price;
    this.give(p, it.item, it.count);
    c.shop[it.id] = (c.shop[it.id] ?? 0) + 1;
    p.saved = null;
    this.send(p, { t: "inv", items: this.invOf(p) });
    void this.save([p]);
    console.info("[loy] ร้านแลก", p.name, it.id, "-", it.price, "เหรียญ");
    return { t: "loy_ok", reqId: id, text: `แลก${it.name}แล้ว`, v: this.loyView(p, c, now), got: [{ item: it.item, count: it.count }] };
  }
  /** อุปกรณ์ T+ จากกล่องโปรเติม: ออปชั่นสุ่มประจำชิ้น · enh = ตีบวกไว้แล้ว */
  private loyGiveGear(p: Player, item: string, enh: number) {
    for (const i of mint(p.items, item, 1, undefined, tplusRoll(item))) { if (enh) i.enhance = enh; this.setOrigin(p, i, p.name); }
  }
  /** รับรางวัล: ms = ภารกิจวันนี้ · mile = รางวัลสะสม · tt = ฉายา t1/t2 · top = โปรเติม (cls = อาชีพของกล่องชุด T+) */
  private async loyClaim(p: Player, c: LoyCtx, id: string, msg: { ms?: unknown; mile?: unknown; tt?: unknown; top?: unknown; cls?: unknown }, now: number): Promise<ServerMsg | LoyErr> {
    const st = this.loySt(p), got: { item: string; count: number }[] = [];
    let text = "";
    if (msg.ms != null) {
      if (!this.loyOn(now)) return "CLOSED";
      const r = loyClaimMission(st, msg.ms, now);
      if (typeof r === "string") return r;
      text = `ได้รับแต้มบุญ ${r.merit} แต้ม`;
    } else if (msg.mile != null) {
      if (!this.loyShopOn(now)) return "CLOSED";
      const m = LOY_MILES.find((x) => x.at === msg.mile);
      if (!m) return "BAD_REQUEST";
      if ((st.ex ?? 0) < m.at) return "NOT_DONE";
      if (st.mile?.includes(m.at)) return "DONE";
      st.mile = [...(st.mile ?? []), m.at];
      this.give(p, m.item, m.count); got.push({ item: m.item, count: m.count });
      text = `ได้รับ ${m.name}`;
    } else if (msg.tt != null) {
      if (!this.loyShopOn(now)) return "CLOSED";
      const t = LOY_TITLES.find((x) => x.id === msg.tt && x.fl);
      if (!t) return "BAD_REQUEST";
      if ((st.fl ?? 0) < (t.fl ?? 0)) return "NOT_DONE";
      if (st.tt?.includes(t.id)) return "DONE";
      st.tt = [...(st.tt ?? []), t.id];
      this.achs.loyTitle(p, t.n, now);
      text = `ได้รับฉายา "${t.name}"`;
    } else if (msg.top != null) {
      if (!this.loyShopOn(now)) return "CLOSED";
      const tier = loyTopTier(msg.top);
      if (!tier) return "BAD_REQUEST";
      if (c.top < tier.baht) return "NOT_DONE";
      if (c.topGot.includes(tier.baht)) return "DONE";
      const cls = typeof msg.cls === "string" && (TPLUS_CLASSES as readonly string[]).includes(msg.cls) ? msg.cls : null;
      if (tier.rewards.some((r) => r.tbox) && !cls) return "NEED_CLASS";
      let ok = false;
      try { ok = await loyTopClaim(c.db, p.userId, tier.baht, now); } catch (e) { console.error("[loy] top claim failed", e); return "SAVE_FAILED"; }
      if (!ok) return "DONE";
      c.topGot = [...c.topGot, tier.baht];
      for (const r of tier.rewards) {
        if (r.item) { this.give(p, r.item, r.count ?? 1); got.push({ item: r.item, count: r.count ?? 1 }); }
        else if (r.tbox && cls) for (const item of tplusFullSet(cls, r.tbox)) { this.loyGiveGear(p, item, r.tbox === 2 ? LOY_TBOX_ENHANCE : 0); got.push({ item, count: 1 }); }
        else if (r.monkey && !p.quests.monkey) { p.quests.monkey = true; this.mountSend(p); }
        else if (r.title) { if (!st.tt?.includes("t3")) st.tt = [...(st.tt ?? []), "t3"]; this.achs.loyTitle(p, 3, now); }
      }
      text = `รับรางวัลโปรเติม ฿${tier.baht.toLocaleString("en-US")} แล้ว`;
      console.info("[loy] รับโปรเติม", p.name, tier.baht, cls ?? "", "ยอด", c.top);
    } else return "BAD_REQUEST";
    p.saved = null;
    this.send(p, { t: "inv", items: this.invOf(p) });
    if (msg.ms == null) void this.save([p]);
    return { t: "loy_ok", reqId: id, text, v: this.loyView(p, c, now), got };
  }
  /** อธิษฐานริมน้ำ: ต้องอยู่ใกล้นางยักษ์นพมาศ · วันละครั้ง */
  private loyPray(p: Player, c: LoyCtx, id: string, now: number): ServerMsg | LoyErr {
    if (!this.loyOn(now)) return "CLOSED";
    const n = NPCS[LOY_NPC];
    if (!n || n.map !== this.map.id || cheb(p.x, p.y, n.x, n.y) > TALK_RANGE + 3) return "FAR";
    const st = this.loySt(p);
    if ((loyMsToday(st, now).c.pray ?? 0) > 0) return "DONE";
    loyAddCount(st, "pray", 1, now);
    p.saved = null;
    return { t: "loy_ok", reqId: id, text: "นางยักษ์นพมาศอวยพรแล้ว ภารกิจอธิษฐานริมน้ำสำเร็จ", v: this.loyView(p, c, now) };
  }

  private take(p: Player, item: string, n: number) {
    if (isGear(item)) { for (const i of takeFromBag(p.items, item, n)) { this.releaseCards(p, i, `ระบบใช้ของ (take ${item})`); p.gearRemoved.add(i.id); } }
    else p.inv.set(item, Math.max(0, (p.inv.get(item) ?? 0) - n));   // ไม่ติดลบ (กันกองติดลบจากคำสั่งแทรกกัน)
  }
  /** รายการกระเป๋าที่ส่ง client: ของซ้อนกอง + อุปกรณ์ในกระเป๋า (count = จำนวนชิ้น, inst = รายชิ้น) */
  private invOf(p: Player): InvItem[] {
    const out = invList(p.inv);
    const by = new Map<string, ItemRef[]>();
    for (const i of bagOf(p.items)) { const l = by.get(i.item) ?? []; l.push({ id: i.id, enhance: i.enhance, ...(i.cards?.some(Boolean) ? { cards: i.cards } : {}), ...(i.element ? { element: i.element } : {}), ...(i.roll ? { roll: i.roll } : {}), ...(i.origin ? { origin: i.origin } : {}) }); by.set(i.item, l); }
    for (const [item, inst] of by) out.push({ item, count: inst.length, inst });
    return out;
  }
  private equipInstOf(p: Player): PlayerStats["equipInst"] {
    const out: NonNullable<PlayerStats["equipInst"]> = {};
    for (const i of p.items) if (i.slot) out[i.slot] = { id: i.id, enhance: i.enhance, ...(i.cards?.some(Boolean) ? { cards: i.cards } : {}), ...(i.element ? { element: i.element } : {}), ...(i.roll ? { roll: i.roll } : {}), ...(i.origin ? { origin: i.origin } : {}) };
    return out;
  }

  private stats(p: Player): PlayerStats {
    return {
      level: p.level, exp: p.exp, expNext: expToNext(p.level),
      atk: this.atkOf(p), hp: p.hp, maxHp: p.maxHp, sp: p.sp, maxSp: p.maxSp, money: p.money,
      stats: { ...p.st }, points: p.points, derived: p.der, statResetCost: statResetCost(p.quests.statResets ?? 0),
      bonus: { ...p.gear.bonus }, equip: { ...p.equip }, equipInst: this.equipInstOf(p),
      ...(CLASS_ACTIVE ? { cls: p.cls ?? null } : {}),
      ...(p.cbookMods && Object.values(p.cbookMods).some((v) => v) ? { book: p.cbookMods } : {}),   // ที่มาของค่า (สมุดมอน) ในหน้าค่าพลัง
      ...(rebirthOf(p.quests) ? { rb: rebirthOf(p.quests) } : {}), lvCap: this.lvCap(p),   // จุติ
      ...(PRESET_ENABLED ? { preset: p.quests.gp?.cur ?? 0 } : {}),   // พรีเซ็ตที่ใช้อยู่ (shared/gearPreset.ts)
    };
  }

  // ---------- แชท (ChatHub): เราแจ้งแค่เลเวล/แมพ/การออก และตอบว่าผู้เล่นมีไอเทมจริงไหม · กติกาแชททั้งหมดอยู่ที่ ChatHub ----------
  private chatHub() { return this.env.CHAT_HUB.get(this.env.CHAT_HUB.idFromName("world")); }
  /** ใช้สกิลเริ่มต้นได้ไหม: อาชีพที่ server เก็บ (ถ้าระบบอาชีพทำงาน) ตัดสินเอง */
  private starterOk(p: Player): boolean { return starterSkillsUsable(CLASS_ACTIVE ? p.cls : null); }
  private chatPresence(p: Player) { if (!this.env.CHAT_HUB) return; void this.chatHub().presenceSet(p.userId, p.name, p.level, this.room, CLASS_ACTIVE && p.cls ? p.cls : undefined, !!p.vipOn).catch(() => {}); }
  /** เทรดตรงระหว่างผู้เล่น (ปิดอยู่จน TRADE_ENABLED · shared/tradeConfig.ts · server/src/trade.ts) */
  private tradeEng: TradeEngine | null = null;
  private get trade(): TradeEngine {
    return (this.tradeEng ??= new TradeEngine({
      now: () => Date.now(),
      byId: (id) => this.players.get(id),
      byName: (n) => { const k = n.toLowerCase(); for (const q of this.players.values()) if (q.name.toLowerCase() === k) return q; return undefined; },
      busy: (a) => { const q = a as Player; return !!(q.warping || q.shopBusy); },
      isVip: (a) => ((a as Player).mall?.cardUntil ?? 0) > Date.now(),   // บัตร VIP ยังไม่หมดอายุ
      daily: { left: (a) => this.tradeLeft(a as Player), used: (a) => this.tradeUsed(a as Player) },
      send: (id, m) => { const q = this.players.get(id); if (q) this.send(q, m); },
      persist: (list) => this.save(list as Player[], { full: true }),   // สองคนใน D1 batch เดียว (ทั้งหมดหรือไม่ทำเลย)
      afterApply: (list) => { for (const a of list) { const q = a as Player; q.saved = null; this.send(q, { t: "inv", items: this.invOf(q) }); this.send(q, { t: "stats", self: this.stats(q) }); this.questInvChanged(q); } },
      newInstId,
      setOrigin: (a, i, name) => this.setOrigin(a as Player, i, name),
    }));
  }
  /** โควตาเทรดต่อวัน (ตัดรอบ 05:00 ไทย): เก็บใน D1 ตาราง trade_daily (migrations_pending/0037) · ยังไม่มีตาราง = นับในหน่วยความจำของห้อง */
  private tradeNow(p: Player): { day: number; n: number } {
    const day = guildDay(Date.now());
    if (!p.tradeN || p.tradeN.day !== day) p.tradeN = { day, n: 0 };
    return p.tradeN;
  }
  private tradeLeft(p: Player): number { return Math.max(0, TRADE_DAILY_MAX - this.tradeNow(p).n); }
  private tradeUsed(p: Player): void {
    const t = this.tradeNow(p); t.n++;
    if (this.env.DB) void (this.env.DB as unknown as { prepare(s: string): { bind(...v: unknown[]): { run(): Promise<unknown> } } })
      .prepare("INSERT INTO trade_daily (user_id, day, n) VALUES (?1, ?2, ?3) ON CONFLICT (user_id) DO UPDATE SET day = ?2, n = ?3").bind(p.userId, t.day, t.n).run().catch(() => undefined);
  }
  /** เข้าเกม: โหลดโควตาวันนี้จาก D1 (ไม่มีตาราง/แถว = ยังไม่เคยเทรดวันนี้) แล้วบอก client */
  private async tradeInit(p: Player): Promise<void> {
    if (!TRADE_ENABLED) return;
    try {
      const r = this.env.DB ? await (this.env.DB as unknown as { prepare(s: string): { bind(...v: unknown[]): { first<T>(): Promise<T | null> } } }).prepare("SELECT day, n FROM trade_daily WHERE user_id = ?").bind(p.userId).first<{ day: number; n: number }>() : null;
      if (r && r.day === guildDay(Date.now())) p.tradeN = { day: r.day, n: r.n };
    } catch { /* ยังไม่มีตาราง: นับในหน่วยความจำ */ }
    if (this.players.get(p.id) === p) this.send(p, { t: "trade_daily", left: this.tradeLeft(p) });
  }
  /** ดวล PVP 1 ต่อ 1 (ปิดอยู่จน PVP_ENABLED · shared/pvpConfig.ts · server/src/duel.ts) */
  /** ความสำเร็จ + ฉายา (server/src/achievements.ts) */
  private achEng: AchEngine | null = null;
  private get achs(): AchEngine {
    return (this.achEng ??= new AchEngine({
      send: (p, m) => this.send(p as Player, m),
      broadcast: (m) => this.broadcast(m),
      here: (p) => this.players.get(p.id) === p,
      db: () => (this.env.DB as unknown as PDb | undefined) ?? undefined,
      ownerKey: (p) => this.ownerKey(p as Player),
      hearts: async (u) => (this.env.CHAT_HUB ? await this.chatHub().heartsOf(u) : 0),
      announce: (text) => { if (this.env.CHAT_HUB) void this.chatHub().announce(text, 10).catch(() => {}); },
    }));
  }
  private duelEng: DuelEngine | null = null;
  private get duel(): DuelEngine {
    return (this.duelEng ??= new DuelEngine({
      now: () => Date.now(),
      byId: (id) => this.players.get(id),
      byName: (n) => { const k = n.toLowerCase(); for (const q of this.players.values()) if (q.name.toLowerCase() === k) return q; return undefined; },
      busy: (a) => { const q = a as Player; return !!(q.warping || q.shopBusy); },
      combat: (a) => { const q = a as Player; return { noMiss: isMagicClass(q.cls), maxHp: q.maxHp, atk: this.atkOf(q), hit: q.der.hit, crit: q.der.crit, flee: q.der.flee, defPct: q.der.defPct, defBonus: q.der.defBonus, perfectDodge: q.der.perfectDodge, aspdMs: q.der.aspdMs, ranged: q.cls === "gun" || q.cls === "mage" }; },
      send: (id, m) => { const q = this.players.get(id); if (q) this.send(q, m); },
      store: this.env.DB ? createPvpStore(this.env.DB as never) : undefined,
    }));
  }
  private async duelRank(p: Player) {
    if (!PVP_ENABLED || !this.env.DB) { this.send(p, { t: "duel_error", code: "DISABLED" }); return; }
    const st = createPvpStore(this.env.DB as never);
    this.send(p, { t: "duel_rank_list", rows: await st.top(DUEL_RANK_TOP_N), me: await st.mine(p.userId) });
  }
  private chatLeft(p: Player) {
    if (this.duelEng) this.duelEng.leave(p.id); if (this.tradeEng) this.tradeEng.leave(p.id); if (!this.env.CHAT_HUB) return;
    void this.chatHub().presenceLeft(p.userId, this.room).catch(() => {});
    if (this.map?.id === DG_LOBBY) void this.chatHub().dgLobbyLeft(p.userId).catch(() => {});   // ออกจากล็อบบี้ดันเจี้ยน (วาป/หลุด/ออกเกม) = ยุบห้องตัวเอง + ยกเลิกคำขอ (แพ็กหน้าต่างดันเจี้ยน 2026-11-03)
  }
  /** RPC จาก ChatHub: ผู้เล่นมีไอเทมทุกรหัสในกระเป๋าจริงไหม → ข้อมูลย่อแบบตายตัว (ชื่อ/ค่าสเตตัสของอุปกรณ์) · ไม่ครบ = null */
  /** ลิงก์ไอเทมในประกาศ (ลงขาย/ตีบวก): ชื่อ +ตีบวก · คุณภาพ (สี) · ชิ้นนั้นจริง (ทูลทิป) */
  private itemSnapOf(item: string, inst?: ItemInst): ItemSnap {
    const q = inst?.roll?.q ?? 0, eq = EQUIP[item];
    return { id: item, name: `${inst?.enhance ? `+${inst.enhance} ` : ""}${ITEMS[item]?.name ?? item}`, rarity: null, ...(q > 0 ? { q } : {}),
      ...(inst ? { ref: { id: inst.id, enhance: inst.enhance, ...(inst.element ? { element: inst.element } : {}), ...(inst.roll ? { roll: inst.roll } : {}) } } : {}),
      stats: eq ? { level: eq.level, atk: eq.atk, defPct: eq.defPct, mdefPct: eq.mdefPct, ...eq.bonus } : null };
  }
  verifyItems(userId: string, ids: string[]): ItemSnap[] | null {
    const p = [...this.players.values()].find((x) => x.userId === userId);
    if (!p) return null;
    const out: ItemSnap[] = [];
    for (const id of ids) {
      const def = ITEMS[id];
      if (!def || this.have(p, id) < 1) return null;
      const eq = EQUIP[id];
      const best = bagOf(p.items).filter((i) => i.item === id).sort((x, y) => qRank(y.roll?.q ?? 0) - qRank(x.roll?.q ?? 0) || y.enhance - x.enhance)[0];   // ชิ้นที่ดีที่สุดของชนิดนี้ที่ผู้ส่งมี
      const q = best?.roll?.q ?? 0;
      const ref: ItemRef | undefined = best ? { id: best.id, enhance: best.enhance, ...(best.element ? { element: best.element } : {}), ...(best.roll ? { roll: best.roll } : {}) } : undefined;
      out.push({
        ...(q > 0 ? { q } : {}), ...(ref && isGear(id) ? { ref } : {}),
        id, name: def.name, rarity: null,   // เกมยังไม่มีระดับความหายาก
        stats: eq ? { level: eq.level, atk: eq.atk, defPct: eq.defPct, mdefPct: eq.mdefPct, ...eq.bonus } : null,
      });
    }
    return out;
  }

  private send(p: Player, msg: ServerMsg) {
    if ((msg.t === "inv" || msg.t === "stats") && this.coalesceSelf(p, msg)) return;
    this.sendNow(p, msg);
  }
  /** inv (กระเป๋าทั้งใบ) / stats (ค่าสถานะทั้งชุด) ส่งไม่ถี่กว่า SELF_MSG_GAP_MS ต่อคน: ครั้งแรกส่งทันที · ที่ตามมาในช่วงนั้นรวมเป็นครั้งเดียวด้วยค่าล่าสุด
   *  (ผู้ใช้สั่ง 2026-10-25: inv+stats ~134 GB/วัน จาก ~183 GB · client ไม่ต้องแก้ เพราะทุกข้อความเป็นสถานะเต็มชุด) · คืน true = เลื่อนไปส่งทีหลัง */
  private coalesceSelf(p: Player, msg: ServerMsg & { t: "inv" | "stats" }): boolean {
    const k = msg.t, now = Date.now(), co = (p.co ??= {});
    const s = (co[k] ??= { at: 0, msg: null, timer: null });
    if (!s.timer && now - s.at >= SELF_MSG_GAP_MS) { s.at = now; return false; }
    s.msg = msg;
    s.timer ??= setTimeout(() => {
      s.timer = null;
      const m = s.msg; s.msg = null;
      if (!m || this.players.get(p.id) !== p) return;   // ออกจากแมพไปแล้ว: ห้องใหม่ส่ง welcome ให้เอง
      s.at = Date.now();
      this.sendNow(p, m);
    }, Math.max(0, s.at + SELF_MSG_GAP_MS - now));
    return true;
  }
  private sendNow(p: Player, msg: ServerMsg) {
    const statFields = (s: object) => new Map(Object.entries(s).map(([k, v]) => [k, JSON.stringify(v)]));
    if (msg.t === "welcome") { this.invSent.set(p, new Map(msg.inv.map((i) => [i.item, JSON.stringify(i)]))); if (msg.self) this.statsSent.set(p, statFields(msg.self)); }   // ฐานของส่วนต่าง = กระเป๋า/ค่าสถานะใน welcome
    else if (msg.t === "stats" && this.statsDiffWs.has(p.ws)) {   // ส่งเฉพาะช่องที่เปลี่ยน (ค่าสถานะทั้งชุด ~1 KB ส่งทุกครั้งที่เลือด/SP ขยับ · ผู้เล่นแจ้งแลค 2026-11-02)
      const next = statFields(msg.self), prev = this.statsSent.get(p);
      this.statsSent.set(p, next);
      if (prev) {
        const set: Record<string, unknown> = {};
        for (const [k, v] of next) if (prev.get(k) !== v) set[k] = (msg.self as unknown as Record<string, unknown>)[k];
        const del = [...prev.keys()].filter((k) => !next.has(k));
        if (!Object.keys(set).length && !del.length) return;   // ไม่มีอะไรเปลี่ยน
        msg = { t: "stats_d", set: set as Partial<PlayerStats>, del };
      }
    }
    else if (msg.t === "inv" && this.invDiffWs.has(p.ws)) {   // ส่งเฉพาะรายการที่เปลี่ยน (ผู้เล่นมือถือแจ้งแลค 2026-10-27: กระเป๋าทั้งใบ ~8–10 KB ส่งทุกครั้งที่เก็บของ = ข้อมูลส่วนใหญ่ของห้องฟาร์ม)
      const next = new Map(msg.items.map((i) => [i.item, JSON.stringify(i)])), prev = this.invSent.get(p);
      this.invSent.set(p, next);
      if (prev) {
        const set = msg.items.filter((i) => prev.get(i.item) !== next.get(i.item)), del = [...prev.keys()].filter((k) => !next.has(k));
        if (!set.length && !del.length) return;   // ไม่มีอะไรเปลี่ยน
        msg = { t: "inv_d", set, del };
      }
    }
    try { const d = JSON.stringify(msg); this.egressBytes += d.length; this.egressMsgs++; this.egressTypes.set(msg.t, (this.egressTypes.get(msg.t) ?? 0) + d.length); this.out(p.ws, d); } catch { /* socket closing */ }
  }

  // ---------- ส่งเป็นรอบ (SEND_HZ): รวมข้อความของแต่ละคนเป็นก้อน JSON array เดียวต่อรอบ · เฉพาะ client ที่บอกว่ารับได้ (?b=1) ----------
  /** ทุกห้องที่ตื่นในโปรเซสนี้ (นับผู้เล่นรวมของกลุ่ม → เลือก 15 หรือ 10 รอบ/วิ) */
  private static live = new Set<MapRoom>();
  private batchWs = new WeakSet<WebSocket>();
  private statsDiffWs = new WeakSet<WebSocket>();   // client รับ stats_d ได้
  private statsSent = new WeakMap<Player, Map<string, string>>();   // ค่าสถานะที่ client ของคนนี้มีอยู่ (ช่อง → JSON) เทียบหาส่วนต่าง
  private invDiffWs = new WeakSet<WebSocket>();   // client รับ inv_d ได้ (ส่งเฉพาะรายการกระเป๋าที่เปลี่ยน)
  private invSent = new WeakMap<Player, Map<string, string>>();   // กระเป๋าที่ client ของคนนี้มีอยู่ (item → JSON ของรายการ) เทียบหาส่วนต่าง
  private outQ = new Map<WebSocket, string[]>();
  private outTimer: ReturnType<typeof setTimeout> | null = null;
  private lastFlushAt = 0;
  private sendHz(): number {
    let n = 0;
    for (const r of MapRoom.live) n += r.players.size;
    return n > SEND_BUSY_PLAYERS ? SEND_HZ_BUSY : SEND_HZ;
  }
  private out(ws: WebSocket, d: string) {
    if (!this.batchWs.has(ws)) { ws.send(d); return; }   // client รุ่นเก่า: ส่งทันทีทีละข้อความเหมือนเดิม
    const q = this.outQ.get(ws);
    if (q) q.push(d); else this.outQ.set(ws, [d]);
    if (this.outTimer) return;
    const gap = 1000 / this.sendHz(), wait = Math.max(0, this.lastFlushAt + gap - Date.now());
    this.outTimer = setTimeout(() => this.flushOut(), wait);
  }
  /** ส่งที่ค้างทั้งหมด (ws = เฉพาะคนนี้ ก่อนปิด socket) */
  private flushOut(only?: WebSocket) {
    if (!only) { this.outTimer = null; this.lastFlushAt = Date.now(); }
    for (const [ws, q] of this.outQ) {
      if (only && ws !== only) continue;
      this.outQ.delete(ws);
      try { ws.send(q.length === 1 ? q[0] : `[${q.join(",")}]`); } catch { /* socket closing */ }
    }
  }
  /** ปิด socket หลังส่งข้อความที่ค้างของคนนั้นก่อน (warp/kicked ต้องถึงก่อนปิด) */
  private closeWs(ws: WebSocket, code: number, reason: string) {
    this.flushOut(ws);
    ws.close(code, reason);
  }

  private broadcast(msg: ServerMsg, exceptId?: string) {
    if (this.statues.length && msg.t === "hit" && !msg.miss && !msg.tick && msg.dmg > 0) { const s = this.statues.find((x) => x.sid === msg.dst); if (s && (this.players.has(msg.src) || (this.summons.has(msg.src) && this.summons.get(msg.src)!.owner !== s.pid))) s.hits++; }   // รูปปั้นน้ำแข็ง: ผู้เล่น/ผีที่เรียกตีโดน = 1 ครั้ง
    const cm = (msg.t === "hit" && this.summons.get(msg.src)) ? { ...msg, src: this.summons.get(msg.src)!.owner } : msg;   // ดาเมจของผีที่เรียก = ของเจ้าของ (ตารางดาเมจ)
    if (this.dungeon) this.dungeonCountDamage(cm);   // ดันเจี้ยน: นับดาเมจที่แต่ละคนทำกับบอส (อันดับ + ดรอป)
    if (this.tower) this.towerCountDamage(cm);
    if (this.wb) this.wbCountDamage(cm);   // บอสโลก: ดาเมจรายคน   // หอคอย: นับดาเมจที่แต่ละคนทำ (ตารางดาเมจปาร์ตี้)
    const data = JSON.stringify(msg);
    const wbOnlyFor = isWbMap(this.map.id) ? this.wbPrivateTo(msg) : null;   // ลานบอสโลก: การตี/สกิล/บัฟของผู้เล่น ส่งเฉพาะคนที่เกี่ยวข้อง (คนเยอะ = ข้อความโตแบบ คน×คน จนปิงพุ่ง/จอค้าง)
    const aoi = AOI_ENABLED && AOI_TYPES.has(msg.t) && !this.dungeon && !this.tower && !isWbMap(this.map.id);
    for (const p of this.players.values()) {
      if (p.id === exceptId) continue;
      if (wbOnlyFor && !wbOnlyFor.has(p.id)) continue;
      if (aoi && p.aoi && !this.aoiWants(p, msg)) continue;
      try { this.out(p.ws, data); this.egressBytes += data.length; this.egressMsgs++; this.egressTypes.set(msg.t, (this.egressTypes.get(msg.t) ?? 0) + data.length); } catch { /* socket closing */ }
    }
  }

  /** ตำแหน่งของสิ่งในห้อง (ผู้เล่น/มอน/ผีที่เรียก) · ไม่รู้จัก = undefined (ส่งเสมอ) */
  private aoiPos(id: string): (Ent & { alive?: boolean }) | Summon | undefined { return this.players.get(id) ?? this.mobs.get(id) ?? this.summons.get(id) ?? this.ambient?.get(id); }
  private aoiIn(p: Player, x: number, y: number): boolean { return Math.abs(x - p.x) <= p.aoi!.rx && Math.abs(y - p.y) <= p.aoi!.ry; }
  /** ส่งข้อความนี้ให้ p ไหม (เฉพาะชนิดใน AOI_TYPES) · ไม่ส่ง = จำไว้ใน aoiStale แล้ว aoiResync ส่งสถานะล่าสุดตอนเข้าจอ */
  private aoiWants(p: Player, msg: ServerMsg): boolean {
    const near = (id: string | undefined): boolean => { if (!id) return false; if (id === p.id) return true; const e = this.aoiPos(id); return !e || this.aoiIn(p, e.x, e.y); };
    const skip = (id: string | undefined) => { if (id && this.aoiPos(id)) (p.aoiStale ??= new Set()).add(id); return false; };
    switch (msg.t) {
      case "move": {
        if (msg.id === p.id || this.aoiIn(p, msg.from.x, msg.from.y) || msg.path.some((c) => this.aoiIn(p, c.x, c.y)) || !this.aoiPos(msg.id)) { p.aoiStale?.delete(msg.id); return true; }
        return skip(msg.id);
      }
      case "mob_hp": return near(msg.id) || skip(msg.id);
      case "hit": case "skill_hit": case "proc": return near(msg.src) || near(msg.dst) || skip(msg.dst);
      case "cast": return near(msg.src) || (!!msg.dst && near(msg.dst));
      default: return true;
    }
  }
  /** สิ่งที่ข้ามไว้ (นอกจอ) เข้ามาในจอแล้ว: ส่งตำแหน่ง+เส้นทางที่เหลือ และเลือดล่าสุด */
  private aoiResync() {
    for (const p of this.players.values()) {
      const st = p.aoiStale;
      if (!st?.size || !p.aoi) continue;
      for (const id of st) {
        const e = this.aoiPos(id);
        if (!e || (e as { alive?: boolean }).alive === false) { st.delete(id); continue; }
        if (!this.aoiIn(p, e.x, e.y)) continue;
        st.delete(id);
        this.send(p, { t: "move", id, from: { x: e.x, y: e.y }, path: e.path, moveMs: e.moveMs });
        if (typeof e.hp === "number") this.send(p, { t: "mob_hp", id, hp: e.hp });
      }
    }
  }

  /** ลานบอสโลก: ข้อความนี้ส่งเฉพาะใคร (null = ส่งทุกคนตามปกติ) · ตี/สกิลโดน/ผลพิเศษอาวุธ = ผู้ตี + ผู้โดน · ร่ายสกิล = ผู้ร่าย · บัฟ/ดีบัฟของผู้เล่น = เจ้าตัว
   *  สกิลบอสโดน = คนที่โดน · เลือดบอสของคนที่ไม่ได้ตีส่งแยกเป็นรอบ (wbTick → mob_hp 4 ครั้ง/วิ) */
  private wbPrivateTo(msg: ServerMsg): Set<string> | null {
    if (msg.t === "hit" || msg.t === "skill_hit" || msg.t === "proc") return this.players.has(msg.src) ? new Set([msg.src, msg.dst]) : null;
    if (msg.t === "cast") return this.players.has(msg.src) ? new Set([msg.src]) : null;
    if (msg.t === "fx") return this.players.has(msg.id) ? new Set([msg.id]) : null;
    if (msg.t === "boss_skill_hit") return new Set([msg.id]);   // สกิลบอสโดนใคร = ส่งเฉพาะคนนั้น (ส่งให้ทุกคน = คน×คน)
    return null;
  }

  // ======================================================================================================
  // สกิลที่ต้องเรียน (ขั้น B1) — บล็อกแยก: ข้อมูลจริงอยู่ D1 (character_skills / characters.skill_points_spent) เขียนทันทีตอนยืนยัน
  // สวิตช์ SKILL_LEARN_ENABLED ปิด = ไม่อ่าน/ไม่เขียน D1 ไม่ส่ง `skills` · ไม่ยุ่งกับ castSkill (สกิลเริ่มต้นใน shared/skills.ts)
  // ======================================================================================================

  /** เข้าแมพ: โหลดระดับสกิลจาก D1 แล้วส่ง `skills` · ล้มเหลว (เช่นยังไม่ได้รัน migration 0017) = ไม่ส่ง หน้าต่างสกิลแสดง "เร็ว ๆ นี้" ตามเดิม */
  private async skillWelcome(p: Player): Promise<void> {
    if (!SKILL_LEARN_ENABLED) return;
    try {
      const l = await loadSkills(this.env.DB as unknown as D1Like, p.userId);
      await this.revokeEarlyPath(p, l);   // เลือกสายไว้แต่เลเวลยังไม่ถึงขั้น 3 (Lv100): ถอนสาย + คืนแต้ม (ผู้ใช้สั่ง 2026-10-20)
      p.skl = { levels: l.levels, spent: l.spent, busy: null, done: new Map(), times: [] };
      this.skillSync(p);
      this.skillModsChanged(p);
    } catch (e) { console.error("skill load failed", e); }
  }

  /** สายถูกย้ายไปขั้น 3 (PATH_UNLOCK_LEVEL = 100 · ผู้ใช้สั่ง 2026-10-20): ตัวที่เลือกสายไว้ตอนเลเวลยังไม่ถึง = ถอนสายและคืนแต้มที่ลงในสายทั้งหมด
   *  ทำตอนโหลดสกิล (เข้าเกม/วาป/สลับช่อง) จึงครอบคลุมตัวในตู้ด้วยเมื่อสลับออกมาเล่น · เขียน D1 ก่อน ล้ม = ไม่แตะค่าในหน่วยความจำ (ลองใหม่รอบหน้า) */
  private async revokeEarlyPath(p: Player, l: { levels: Record<string, number>; spent: number }): Promise<void> {
    if (!CLASS_PATH_ENABLED || p.level >= PATH_UNLOCK_LEVEL) return;
    const path = chosenPathOf(l.levels);
    if (!path) return;
    const rows = [pathRowId(path.id)];
    let refund = 0;
    for (const d of PATH_SKILLS) {
      const lv = d.path === path.id ? (l.levels[d.id] ?? 0) : 0;
      if (lv > 0) { rows.push(d.id); refund += lv * (d.costPerLevel ?? 1); }
    }
    const spent = Math.max(0, l.spent - refund);
    try {
      await this.env.DB.batch(pathRevokeStatements(this.env.DB as unknown as D1Like, p.userId, rows, spent) as unknown as D1PreparedStatement[]);
    } catch (e) { console.error("path revoke failed", p.userId.slice(0, 8), e); return; }
    for (const id of rows) delete l.levels[id];
    l.spent = spent;
    console.log(`[path-revoke] ${p.userId.slice(0, 8)} Lv${p.level} ${path.id} คืน ${refund} แต้ม`);
    this.send(p, { t: "notice", text: `ระบบสายย้ายไปขั้น 3 (เลือกได้ที่ Lv${PATH_UNLOCK_LEVEL}) · ถอนสาย${path.name}และคืนแต้มสกิล ${refund} แต้มแล้ว` });
  }

  private skillSync(p: Player) {
    const s = p.skl;
    if (!s) return;
    s.load = undefined;
    const pathOn = CLASS_PATH_ENABLED && wirePathsOf(p.cls).length > 0;
    const ps = pathOn ? pathStateOf(s.levels, p.st, rebirthOf(p.quests)) : null;
    // คูลดาวน์ที่ส่งให้หน้าจอ = หลังหักลดคูลดาวน์จากสาย (ตรงกับที่ server ใช้จริง · ผู้เล่นแจ้ง 2026-11-06 "ลด cd ไม่มีผล" เพราะเห็นแต่ค่าเดิม)
    const cdrNow = Math.min(CDR_CAP_SRV, ps?.bonus.cdrPct ?? 0);
    const defsNow = wireFor(skillClassOf(p.cls)).map((d) => (cdrNow > 0 && d.cooldownSec ? { ...d, cooldownSec: Math.round(d.cooldownSec * (1 - cdrNow / 100) * 10) / 10 } : d));
    this.send(p, { t: "skills", defs: defsNow, ...(cdrNow > 0 ? { cdr: cdrNow } : {}), levels: { ...s.levels }, points: pointsOf(p.level, s.spent, rebirthSkillBonus(rebirthOf(p.quests))), resetCost: skillResetCost(p.level, p.quests.skillResets ?? 0), loadout: [...this.loadoutSet(p)], loadoutSaved: Array.isArray(p.quests.skillLoadout),
      ...(pathOn ? { path: ps?.path.id ?? null, paths: wirePathsOf(p.cls), pathInfo: { spent: ps?.spent ?? 0, tier: ps?.tier ?? 0, steps: [...MASTERY_STEPS], unlock: PATH_UNLOCK_LEVEL } } : {}) });
  }

  /** อยู่ในการต่อสู้ไหม (กันรีเซ็ตสกิลระหว่างสู้): มีเป้าหมาย/auto/สกิลรอใช้/ตาย/แดช/ถูกมอนไล่/เพิ่งถูกตี */
  private skillBusy(p: Player, now: number): boolean {
    if (p.dead || p.target || p.auto || p.skill || now < p.dashEndAt) return true;
    if (now - (p.hurtAt ?? -Infinity) < SKILL_RESET_SAFE_MS) return true;
    for (const m of this.mobs.values()) if (m.aggro === p.id) return true;
    return false;
  }

  /** ด่านร่วมของ skill_learn / skill_reset: สวิตช์ → รหัสคำขอ → ผลเดิม → กำลังบันทึก → จำกัดอัตรา · คืน reqId ถ้าผ่านทั้งหมด */
  private skillGate(p: Player, msg: { reqId?: unknown }, now: number): string | null {
    const raw = typeof msg.reqId === "string" && msg.reqId.length >= 1 && msg.reqId.length <= 64 ? msg.reqId : null;
    const err = (code: SkillErrorCode) => this.send(p, { t: "skill_error", reqId: raw ?? "", code });
    if (!SKILL_LEARN_ENABLED) { err("DISABLED"); return null; }
    if (raw === null) { err("BAD_REQUEST"); return null; }
    const s = p.skl;
    if (!s) { err("BUSY"); return null; }                         // ยังโหลดจาก D1 ไม่เสร็จ
    const prev = s.done.get(raw);
    if (prev) {                                                   // คำขอซ้ำ: ผลเดิม ไม่หักซ้ำ ไม่นับอัตรา
      if (prev.code) err(prev.code); else { this.send(p, { t: "skill_ok", reqId: raw, what: prev.what }); this.skillSync(p); }
      return null;
    }
    if (s.busy) { if (s.busy !== raw) err("BUSY"); return null; }
    s.times = s.times.filter((t) => now - t < SKILL_RATE.ms);
    if (s.times.length >= SKILL_RATE.max) { err("RATE_LIMITED"); return null; }   // ไม่จำผล: ลองใหม่ด้วย reqId เดิมได้ภายหลัง
    s.times.push(now);
    return raw;
  }

  private skillRemember(s: SkillRt, reqId: string, what: "learn" | "reset" | "path", code: SkillErrorCode | null) {
    s.done.set(reqId, { what, code });
    if (s.done.size > SKILL_MEMORY) s.done.delete(s.done.keys().next().value as string);
  }

  /** เรียนสกิลเป็นชุด: ตรวจทั้งหมดที่ server → เขียน D1 (batch เดียว) → จึงอัปเดตหน่วยความจำ · ล้ม = ไม่มีอะไรเปลี่ยน */
  private async skillLearn(p: Player, msg: { reqId?: unknown; changes?: unknown }, now: number) {
    const reqId = this.skillGate(p, msg, now);
    if (reqId === null) return;
    const s = p.skl!;
    const plan = planLearn({ level: p.level, levels: s.levels, spent: s.spent, cls: skillClassOf(p.cls), path: chosenPathOf(s.levels)?.id ?? null, bonus: rebirthSkillBonus(rebirthOf(p.quests)) }, msg.changes);
    if (!plan.ok) { this.skillRemember(s, reqId, "learn", plan.code); this.send(p, { t: "skill_error", reqId, code: plan.code }); return; }
    s.busy = reqId;
    try {
      await this.env.DB.batch(learnStatements(this.env.DB as unknown as D1Like, p.userId, plan.writes, s.spent + plan.cost) as unknown as D1PreparedStatement[]);
    } catch (e) {
      console.error("skill learn save failed", e);
      s.busy = null;
      this.send(p, { t: "skill_error", reqId, code: "SAVE_FAILED" });   // ไม่จำผล: ลองใหม่ด้วย reqId เดิมได้
      return;
    }
    const before = s.levels;
    s.levels = plan.levels; s.spent += plan.cost; s.busy = null;
    this.skillRemember(s, reqId, "learn", null);
    this.send(p, { t: "skill_ok", reqId, what: "learn" });
    this.skillSync(p);
    this.skillModsChanged(p);
    this.loadoutFullNotice(p, before);
  }

  /** เลือกสายอาชีพ: ตรวจที่ server (สวิตช์/อาชีพ/เลเวล/ยังไม่เลือก/สายถูกอาชีพ) → เขียนแถว path:<id> ใน D1 → จึงอัปเดตหน่วยความจำ · ล้ม = ไม่มีอะไรเปลี่ยน */
  private async skillPathChoose(p: Player, msg: { reqId?: unknown; path?: unknown }, now: number) {
    const reqId = this.skillGate(p, msg, now);
    if (reqId === null) return;
    const s = p.skl!;
    const plan = planPathChoose({ cls: skillClassOf(p.cls), level: p.level, levels: s.levels, path: msg.path });
    if (!plan.ok) { this.skillRemember(s, reqId, "path", plan.code); this.send(p, { t: "skill_error", reqId, code: plan.code }); return; }
    s.busy = reqId;
    const row = pathRowId(plan.path.id);
    try {
      await this.env.DB.batch(pathStatements(this.env.DB as unknown as D1Like, p.userId, row) as unknown as D1PreparedStatement[]);
    } catch (e) {
      console.error("path choose save failed", e);
      s.busy = null;
      this.send(p, { t: "skill_error", reqId, code: "SAVE_FAILED" });
      return;
    }
    s.levels = { ...s.levels, [row]: 1 }; s.busy = null;
    this.skillRemember(s, reqId, "path", null);
    this.send(p, { t: "skill_ok", reqId, what: "path" });
    this.skillSync(p);
    this.recalc(p);
    this.send(p, { t: "stats", self: this.stats(p) });
  }

  /** รีเซ็ตสกิลทั้งหมด: จ่ายเบี้ยตามเลเวล นอกการต่อสู้เท่านั้น · เคลียร์คูลดาวน์เฉพาะสกิลที่เรียน (สกิลเริ่มต้นคงคูลดาวน์ไว้ กันใช้รีเซ็ตข้ามคูลดาวน์) */
  private async skillReset(p: Player, msg: { reqId?: unknown }, now: number) {
    const reqId = this.skillGate(p, msg, now);
    if (reqId === null) return;
    const s = p.skl!;
    const plan = planReset({ level: p.level, money: p.money, spent: s.spent, busy: this.skillBusy(p, now), hasPath: !!chosenPathOf(s.levels), used: p.quests.skillResets ?? 0 });
    if (!plan.ok) {
      if (plan.code !== "IN_COMBAT") this.skillRemember(s, reqId, "reset", plan.code);   // IN_COMBAT เปลี่ยนได้เมื่อเวลาผ่านไป: ไม่จำ
      this.send(p, { t: "skill_error", reqId, code: plan.code });
      return;
    }
    s.busy = reqId;
    p.money -= plan.cost; econ("skill_reset", -plan.cost);                                    // หักก่อนบันทึก (เหมือนตีบวก) ล้ม = คืน
    try {
      await this.env.DB.batch(resetStatements(this.env.DB as unknown as D1Like, p.userId, p.money) as unknown as D1PreparedStatement[]);
    } catch (e) {
      console.error("skill reset save failed", e);
      p.money += plan.cost; econ("skill_reset", plan.cost); s.busy = null;
      this.send(p, { t: "skill_error", reqId, code: "SAVE_FAILED" });
      return;
    }
    if (s.spent > 0) { p.quests.skillResets = (p.quests.skillResets ?? 0) + 1; p.saved = null; }   // นับครั้งเฉพาะรีเซ็ตที่คืนแต้มจริง (เปลี่ยนสายก่อนลงแต้ม = ฟรีไม่นับ) · ครั้งแรกฟรี
    s.levels = {}; s.spent = 0; s.busy = null;
    // คูลดาวน์สกิลคงอยู่หลังรีเซ็ต (ผู้ใช้สั่ง 2026-11-16 · เดิมล้าง = รีเซ็ตแล้วเรียนกลับใช้ท่าคูลดาวน์ยาวได้ทันที) · รหัสสกิลเดิมเมื่อเรียนกลับ
    this.skillRemember(s, reqId, "reset", null);
    this.send(p, { t: "skill_ok", reqId, what: "reset" });
    this.skillSync(p);
    if (STATUS_EFFECTS_ENABLED) this.recalc(p);   // พาสซีฟหายไปพร้อมระดับสกิล
    this.send(p, { t: "stats", self: this.stats(p) });
  }

  // ---------- ระบบอาชีพ (บล็อกแยกท้ายคลาส) ----------
  // สวิตช์ CLASS_ACTIVE ปิด = ไม่ทำอะไร ไม่อ่าน/เขียน D1 ไม่ส่งข้อความอาชีพ · ข้อมูลจริงอยู่ D1 คอลัมน์ characters."class" (migration 0018)

  /** กดคุยกับครู/พ่อค้าอาวุธ: ส่งหน้าอาชีพ/ร้านแทนบทสนทนาเควส · คืน true = จัดการแล้ว */
  private classDialog(p: Player, npc: string): boolean {
    const sell = LOOT_SELL_ENABLED && isBuyerNpc(npc) ? this.sellRows(p) : undefined;   // ของในกระเป๋าที่ร้านรับซื้อ (สวิตช์ปิด = undefined ไม่เปลี่ยนอะไร)
    if (!CLASS_ACTIVE) return this.sellOnlyShop(p, npc, sell);
    const cls = classOfTeacher(npc);
    if (cls) {
      this.send(p, { t: "class_dialog", npc, state: teacherState(cls, p.cls ?? null, p.level), cls, have: p.cls ?? null });
      return true;
    }
    if (ITEM_SOURCES_ACTIVE) {   // ร้านตามกฎ shop.json (T1 + T2) · อาวุธเฉพาะสายผู้ซื้อ
      const rows = shopVisible(npc, p.level, p.cls ?? null).filter((r) => r.slot !== "use" || isBuyerNpc(npc));   // แม่ค้ายา: แสดงยาแดง/ยาฟ้าให้ซื้อในหน้าต่างร้านด้วย
      const foodRows = isBuyerNpc(npc) && PET_SYSTEM_ENABLED && PET_ENABLED ? PET_FOODS.filter(petFoodBeiBuyable).map((f) => ({ item: f.id, price: petFoodBeiPrice(f) })) : [];   // อาหารสัตว์ขายที่แม่ค้ายาด้วย
      if (rows.length) { this.send(p, { t: "shop_open", npc, title: shopTitle(npc), items: [...rows.map((r) => ({ item: r.item, price: r.price, minLevel: r.minLevel })), ...foodRows], ...(sell ? { sell, buys: this.buyList(), sellGear: this.gearSellRows(p) } : {}) }); return true; }
    }
    if (npc === CLASS_SHOP.npc && p.level >= 1 && p.level <= CLASS_SHOP.maxLevel) {
      this.send(p, { t: "shop_open", npc, items: CLASS_SHOP.items.map((x) => ({ ...x })), ...(sell ? { sell, buys: this.buyList(), sellGear: this.gearSellRows(p) } : {}) });
      return true;
    }
    return this.sellOnlyShop(p, npc, sell);
  }

  // ---------- ขายวัตถุดิบมอนให้ร้าน (LOOT_SELL_ENABLED · บล็อกแยก) ----------

  /** รายการที่ร้านรับซื้อของมอนในแมพนี้ (ของที่มอนซึ่งเกิดในแมพนี้ดรอป · เรียงตามเลเวลมอน) — ไว้บอกผู้เล่นว่าเก็บอะไรมาขายได้ */
  private buyList(): { item: string; price: number }[] {
    const seen = new Map<string, { item: string; price: number; lv: number }>();
    for (const m of this.mobs.values()) {
      const def = MOBS[m.type], item = def?.drop?.item, price = item ? sellPriceOf(item) : undefined;
      if (item && price !== undefined && !seen.has(item)) seen.set(item, { item, price, lv: def.level ?? 0 });
    }
    return [...seen.values()].sort((a, b) => a.lv - b.lv).slice(0, 12).map(({ item, price }) => ({ item, price }));
  }

  /** อุปกรณ์ในกระเป๋า (ไม่รวมที่สวมอยู่) ที่ร้านรับซื้อ พร้อมราคา (คิดจากคุณภาพ/ตีบวกของชิ้นนั้น) */
  private gearSellRows(p: Player): { inst: string; item: string; price: number; enhance?: number; q?: number }[] {
    const out: { inst: string; item: string; price: number; enhance?: number; q?: number }[] = [];
    for (const i of bagOf(p.items)) {
      const q = i.roll?.q ?? 0, price = gearSellPrice(i.item, i.enhance, q);
      if (price !== undefined) out.push({ inst: i.id, item: i.item, price, ...(i.enhance ? { enhance: i.enhance } : {}), ...(q ? { q } : {}) });
    }
    return out.slice(0, 200);
  }

  /** ของในกระเป๋าที่ร้านรับซื้อ: วัตถุดิบมอนที่มีราคาขาย (จำนวน > 0) */
  private sellRows(p: Player): { item: string; price: number; count: number }[] {
    const out: { item: string; price: number; count: number }[] = [];
    for (const [item, count] of p.inv) { const price = sellPriceOf(item); if (price !== undefined && count > 0) out.push({ item, price, count }); }
    return out;
  }
  /** NPC รับซื้อที่ไม่มีหน้าร้านขายของ (เช่น แม่ค้ายา): เปิดหน้าต่างร้านที่มีแต่ส่วนขาย · ไม่ใช่ร้านรับซื้อ/สวิตช์ปิด = false (ไปบทสนทนาเดิม) */
  private sellOnlyShop(p: Player, npc: string, sell: { item: string; price: number; count: number }[] | undefined): boolean {
    if (!sell) return false;
    this.send(p, { t: "shop_open", npc, title: shopTitle(npc), items: [], sell, buys: this.buyList(), sellGear: this.gearSellRows(p) });
    return true;
  }

  /** ขายอุปกรณ์ชิ้นเดียวให้แม่ค้ายา (เรียกจาก shopSell หลังผ่านด่านร่วม reqId/อัตรา/busy แล้ว): ลบแถว instance + บวกเบี้ยใน DB.batch เดียว แล้วค่อยแตะหน่วยความจำ */
  private async shopSellGear(p: Player, msg: { npc?: unknown; item?: unknown; inst?: unknown }, reqId: string, _now: number) {
    const err = (code: Extract<ServerMsg, { t: "shop_error" }>["code"]) => this.send(p, { t: "shop_error", code, reqId });
    const plan = planSellGear({ npc: msg.npc, inst: msg.inst, item: msg.item, nearNpc: (npc) => this.nearNpc(p, npc), find: (id) => { const i = bagOf(p.items).find((x) => x.id === id); return i ? { item: i.item, enhance: i.enhance, quality: i.roll?.q ?? 0 } : null; } });
    if (!plan.ok) { err(plan.code); return; }
    const sellDef = ITEMS[p.items.find((x) => x.id === plan.inst)?.item ?? ""];
    if (sellDef?.bound && !sellDef.packBound) { this.send(p, { t: "notice", text: BOUND_TEXT }); err("NOT_FOR_SALE"); return; }   // T0 ขายไม่ได้
    if (isLockedIn(p.quests.locks, p.items.find((x) => x.id === plan.inst)?.item ?? "", plan.inst)) { err("LOCKED"); return; }   // ล็อกไว้ = ขายไม่ได้
    const done = (p.shopDone ??= new Map());
    const idx = p.items.findIndex((x) => x.id === plan.inst && x.slot === null);
    if (idx < 0) { err("NOT_ENOUGH_ITEM"); return; }
    const [taken] = p.items.splice(idx, 1);   // เอาออกจากกระเป๋าก่อนรอ DB (กันสวม/ทิ้ง/ขายซ้ำระหว่างรอ) · DB ล้ม = ใส่คืน
    p.shopBusy = reqId;
    try {
      await this.env.DB.batch(gearSaleStatements(this.env.DB as unknown as D1Like, p.userId, p.money + plan.gain, plan.inst) as unknown as D1PreparedStatement[]);
    } catch (e) {
      console.error("shop sell gear save failed", e);
      p.items.push(taken);
      p.shopBusy = null;
      err("SAVE_FAILED");
      return;
    }
    this.releaseCards(p, taken, "ขายร้าน");
    p.gearRemoved.add(plan.inst);
    p.money += plan.gain; econ("npc_sell_gear", plan.gain);
    p.shopBusy = null;
    const result: ServerMsg = { t: "shop_sold", item: plan.item, count: 1, gain: plan.gain, reqId, inst: plan.inst };
    done.set(reqId, result);
    if (done.size > SHOP_MEMORY) done.delete(done.keys().next().value!);
    this.send(p, { t: "inv", items: this.invOf(p) });
    this.send(p, { t: "stats", self: this.stats(p) });
    this.send(p, result);
    this.questInvChanged(p);
  }

  /**
   * ขายวัตถุดิบมอนให้ร้าน: ตรวจที่ server ทั้งหมด (ชนิดข้อมูล/จำนวนเต็ม/NPC รับซื้อ/ไอเทมขายได้/ระยะ/จำนวนที่มีจริง) → DB.batch เดียว (ตั้งเบี้ยหลังขาย + จำนวนกอง) → จึงแตะหน่วยความจำ
   * ทางเดียวกับซื้อของร้าน (shopBuyV2): reqId ซ้ำ = ผลเดิม ไม่ขายซ้ำ · จำกัดอัตรา · ระหว่างบันทึกไม่รับซ้อน · ล้ม = ไม่เปลี่ยนอะไร ส่ง SAVE_FAILED
   */
  private async shopSell(p: Player, msg: { npc?: unknown; item?: unknown; count?: unknown; reqId?: unknown; inst?: unknown }, now: number) {
    const reqId = typeof msg.reqId === "string" && msg.reqId.length >= 1 && msg.reqId.length <= 64 ? msg.reqId : null;
    const err = (code: Extract<ServerMsg, { t: "shop_error" }>["code"]) => this.send(p, { t: "shop_error", code, ...(reqId ? { reqId } : {}) });
    if (reqId === null || p.dead) { err("BAD_REQUEST"); return; }
    const done = (p.shopDone ??= new Map());
    const prev = done.get(reqId);
    if (prev) { this.send(p, prev); return; }                                  // คำขอซ้ำ: ผลเดิม ไม่ขายซ้ำ ไม่นับอัตรา
    if (p.shopBusy) { if (p.shopBusy !== reqId) err("BUSY"); return; }
    const times = (p.shopTimes = (p.shopTimes ?? []).filter((t) => now - t < SHOP_RATE.ms));
    if (times.length >= SHOP_RATE.max) { err("RATE_LIMITED"); return; }
    times.push(now);
    if (typeof msg.inst === "string") { await this.shopSellGear(p, msg, reqId, now); return; }   // ขายอุปกรณ์รายชิ้น
    const plan = planSell({ npc: msg.npc, item: msg.item, count: msg.count, have: (i) => p.inv.get(i) ?? 0, nearNpc: (npc) => this.nearNpc(p, npc) });
    if (!plan.ok) { err(plan.code); return; }
    if (isLockedIn(p.quests.locks, plan.item)) { err("LOCKED"); return; }   // ล็อกไว้ = ขายไม่ได้
    const left = (p.inv.get(plan.item) ?? 0) - plan.count;
    p.shopBusy = reqId;
    try {
      await this.env.DB.batch(saleStatements(this.env.DB as unknown as D1Like, p.userId, p.money + plan.gain, plan.item, left) as unknown as D1PreparedStatement[]);
    } catch (e) {
      console.error("shop sell save failed", e);
      p.shopBusy = null;
      err("SAVE_FAILED");                                                      // ไม่จำผล: ลองใหม่ด้วย reqId เดิมได้
      return;
    }
    this.take(p, plan.item, plan.count);
    p.money += plan.gain; econ("npc_sell", plan.gain);
    p.shopBusy = null;
    const result: ServerMsg = { t: "shop_sold", item: plan.item, count: plan.count, gain: plan.gain, reqId };
    done.set(reqId, result);
    if (done.size > SHOP_MEMORY) done.delete(done.keys().next().value!);
    this.send(p, { t: "inv", items: this.invOf(p) });
    this.send(p, { t: "stats", self: this.stats(p) });
    this.send(p, result);
    this.questInvChanged(p);
  }

  /**
   * เลือกอาชีพ (ถาวร): ตรวจที่ server ทั้งหมด → เขียน D1 (batch เดียว: ชุดเริ่มต้น + ตั้ง class เฉพาะที่ยังเป็น NULL) → จึงอัปเดตหน่วยความจำและสวมชุดให้
   * ล้ม = ไม่แตะหน่วยความจำ ส่ง SAVE_FAILED · reqId ซ้ำ = ผลเดิม ไม่แจกซ้ำ
   */
  private async chooseClass(p: Player, msg: { reqId?: unknown; cls?: unknown }, now: number) {
    const reqId = typeof msg.reqId === "string" && msg.reqId.length >= 1 && msg.reqId.length <= 64 ? msg.reqId : null;
    const err = (code: ClassErrorCode) => this.send(p, { t: "class_error", reqId: reqId ?? "", code });
    if (!CLASS_ACTIVE) { err("DISABLED"); return; }
    if (reqId === null) { err("BAD_REQUEST"); return; }
    const done = (p.clsDone ??= new Map());
    const prev = done.get(reqId);
    if (prev) { this.send(p, prev); return; }                                  // คำขอซ้ำ: ผลเดิม ไม่แจกซ้ำ ไม่นับอัตรา
    if (p.clsBusy) { if (p.clsBusy !== reqId) err("BUSY"); return; }
    const times = (p.clsTimes = (p.clsTimes ?? []).filter((t) => now - t < CLASS_RATE.ms));
    if (times.length >= CLASS_RATE.max) { err("RATE_LIMITED"); return; }
    times.push(now);
    const plan = planChoose({
      cls: msg.cls, have: p.cls ?? null, level: p.level, nearNpc: (npc) => this.nearNpc(p, npc),
      invLimit: this.invLimit, haveKinds: [...[...p.inv].filter(([, n]) => n > 0).map(([k]) => k), ...bagOf(p.items).map((i) => i.item)],
    });
    if (!plan.ok) { err(plan.code); return; }
    // ---- เขียน D1 ก่อน (หน่วยความจำยังไม่เปลี่ยน) ----
    p.clsBusy = reqId;
    const db = this.env.DB as unknown as D1Like;
    let cAt = 0;   // เวลาสร้างตัวละคร: ใส่ในรหัสชิ้นชุดเริ่มต้น (ตัวอื่นในบัญชีเดียวกันได้รหัสคนละชุด · อ่านไม่ได้ = รหัสแบบเดิม)
    try { cAt = Number((await this.env.DB.prepare("SELECT created_at FROM characters WHERE user_id = ?").bind(p.userId).first<{ created_at: number }>())?.created_at) || 0; } catch { cAt = 0; }
    try {
      await this.env.DB.batch(chooseStatements(db, p.userId, plan.cls, plan.items, now, cAt) as unknown as D1PreparedStatement[]);
    } catch (e) {
      console.error("choose_class save failed", e);
      p.clsBusy = null;
      err("SAVE_FAILED");                                                      // ไม่จำผล: ลองใหม่ด้วย reqId เดิมได้
      return;
    }
    let now0: string | null | undefined = plan.cls;
    try { now0 = await readClass(db, p.userId); } catch { /* batch สำเร็จแล้ว ถือว่าได้ตามที่ขอ */ }
    if (now0 !== plan.cls) {                                                   // มีอาชีพอยู่แล้วใน D1 (เช่น คำขอสองคำขอแข่งกัน): batch ไม่เปลี่ยนอะไร ไม่แจกชุด
      p.clsBusy = null;
      if (isClassId(now0)) p.cls = now0;
      err("ALREADY_HAS_CLASS");
      return;
    }
    // ---- สำเร็จ: ใส่ชุดเป็น instance (รหัสเดียวกับที่เขียนใน D1) แล้วสวมให้ ของเดิมที่สวมช่องเดียวกันกลับกระเป๋า ----
    p.cls = plan.cls;
    p.st = newStats(); p.points = statPointsTotal(p.level) + rebirthStatBonus(p.quests);   // เลือกอาชีพ = รีเซ็ตค่าพลังทุกค่าเป็น 5 แล้วคืนแต้มรวมตามเลเวล ให้ผู้เล่นอัพใหม่ตรงสาย (บันทึกลง D1 ในรอบ save หน้า)
    if (p.skill && Object.prototype.hasOwnProperty.call(SKILLS, p.skill) && !this.starterOk(p)) p.skill = null;   // สกิลเริ่มต้นที่รอใช้อยู่ ยกเลิก
    for (const item of plan.items) {
      const id = kitInstanceId(p.userId, item, cAt);
      if (!p.items.some((i) => i.id === id)) p.items.push({ id, item, enhance: 0, slot: null });
      equipInst(p.items, item, id);
    }
    p.clsBusy = null;
    p.saved = null;                                                            // รอบ save หน้าเขียนเต็ม (ช่องที่สวมเปลี่ยน)
    const result: ServerMsg = { t: "class_ok", reqId, cls: plan.cls };
    done.set(reqId, result);
    if (done.size > CLASS_MEMORY) done.delete(done.keys().next().value!);
    this.send(p, result);
    this.send(p, { t: "notice", text: "รีเซ็ตค่าพลังแล้ว อัพแต้มใหม่ให้ตรงอาชีพได้เลย (ดูคำแนะนำในหน้าค่าพลัง)" });
    this.chatPresence(p);                                                      // รายชื่อเพื่อนเห็นอาชีพใหม่
    this.broadcast({ t: "spawn", e: this.view(p) }, p.id);                     // คนอื่นในแมพเห็นสไปรต์อาชีพทันที (ใช้ข้อความ spawn เดิม ไม่เพิ่มชนิดข้อความ)
    this.gearChanged(p);                                                       // คำนวณค่าใหม่ + ส่ง inv / stats
    this.skillSync(p);                                                         // สกิลของสายใหม่ (สวิตช์สกิลปิด = ไม่ทำอะไร)
  }

  /**
   * ซื้อในร้านตามกฎ shop.json (T1 + T2) เมื่อเปิดแหล่งได้ของอุปกรณ์: ตรวจที่ server ทั้งหมด (ชิ้น/อาชีพ/ระยะ/เลเวล/เบี้ย/กระเป๋า) → DB.batch เดียว (ตั้งเบี้ยเหลือ + เพิ่ม instance)
   * → จึงแตะหน่วยความจำ · ล้ม = ไม่แตะอะไร ส่ง SAVE_FAILED · reqId ซ้ำ = ผลเดิม ไม่หักซ้ำ · จำกัดอัตรา · ระหว่างบันทึกไม่รับซื้อซ้อนและ `buy` ยาถูกปฏิเสธ (กันเบี้ยติดลบ)
   */
  /** ซื้อไอเท็มแบบกองซ้อน (ยาแดง/ยาฟ้า) จากร้านในหน้าต่างร้าน — ผ่านด่านร่วมของ shopBuyV2 แล้ว (reqId/อัตรา/ระยะ/เบี้ย/ที่ว่างกระเป๋า) · เขียน D1 ก่อน (ล้ม = ย้อนทั้งก้อน หน่วยความจำยังไม่เปลี่ยน) */
  private async shopBuyStack(p: Player, item: string, count: number, cost: number, reqId: string, err: (code: Extract<ServerMsg, { t: "shop_error" }>["code"]) => void) {
    const left = (p.inv.get(item) ?? 0) + count;
    p.shopBusy = reqId;
    try {
      await this.env.DB.batch(saleStatements(this.env.DB as unknown as D1Like, p.userId, p.money - cost, item, left) as unknown as D1PreparedStatement[]);
    } catch (e) {
      console.error("shop buy save failed", e);
      p.shopBusy = null;
      err("SAVE_FAILED");
      return;
    }
    p.money -= cost; econ("npc_buy_stack", -cost); this.gsTax(p, cost);
    this.give(p, item, count);
    p.shopBusy = null;
    const result: ServerMsg = { t: "shop_ok", item, count, reqId };
    const done = (p.shopDone ??= new Map());
    done.set(reqId, result);
    if (done.size > SHOP_MEMORY) done.delete(done.keys().next().value!);
    this.send(p, { t: "inv", items: this.invOf(p) });
    this.send(p, { t: "stats", self: this.stats(p) });
    this.send(p, result);
    this.questInvChanged(p);
  }

  /** ซื้ออาหารสัตว์จากหน้าต่างร้านแม่ค้ายา (shop_buy): ตรวจร้าน/ระยะ/จำนวน/เบี้ย → เพิ่มคลังอาหารใน D1 → จึงหักเบี้ยในห้อง · ล้ม = ไม่เสียเบี้ย */
  private async shopBuyPetFood(p: Player, f: PetFood, msg: { npc?: unknown; count?: unknown }, reqId: string, err: (code: Extract<ServerMsg, { t: "shop_error" }>["code"]) => void) {
    const n = typeof msg.count === "number" ? Math.floor(msg.count) : NaN;
    if (typeof msg.npc !== "string" || !isBuyerNpc(msg.npc) || !petFoodBeiBuyable(f) || !(n >= 1 && n <= MAX_BUY)) { err("BAD_REQUEST"); return; }
    if (!PET_SYSTEM_ENABLED || !PET_ENABLED || !this.env.DB || p.dead) { err("NOT_FOR_SALE"); return; }
    if (!this.nearNpc(p, msg.npc)) { err("TOO_FAR"); return; }
    const cost = petFoodBeiPrice(f) * n;
    if (p.money < cost) { err("NOT_ENOUGH_MONEY"); return; }
    if (p.petFoodBusy) { err("BUSY"); return; }
    p.petFoodBusy = true; p.shopBusy = reqId;
    try {
      if (p.pets === undefined) await this.petSysWelcome(p);
      const s = p.pets;
      if (!s) { err("DISABLED"); return; }
      if (p.money < cost) { err("NOT_ENOUGH_MONEY"); return; }   // เบี้ยเปลี่ยนระหว่างรอโหลด
      p.money -= cost; econ("petfood", -cost);
      const ok = await petGrantFood(this.env.DB as unknown as PDb, s.userId, f.id, n);   // อาหารของตัวละคร (เจ้าของ session)
      if (!ok) { p.money += cost; econ("petfood", cost); err("SAVE_FAILED"); return; }
      s.roster.foods[f.id] = (s.roster.foods[f.id] ?? 0) + n;
      p.saved = null;
      const result: ServerMsg = { t: "shop_ok", item: f.id, count: n, reqId };
      const done = (p.shopDone ??= new Map());
      done.set(reqId, result);
      if (done.size > SHOP_MEMORY) done.delete(done.keys().next().value!);
      this.send(p, { t: "notice", text: `ซื้อ${f.name} ×${n} แล้ว · อยู่ในคลังอาหารสัตว์ (หน้าสัตว์เลี้ยง)` });
      this.send(p, petViewOf(s, Date.now()));
      this.send(p, result);
    } finally {
      p.petFoodBusy = false; p.shopBusy = null;
      if (this.players.has(p.id)) this.send(p, { t: "stats", self: this.stats(p) });
    }
  }

  private async shopBuyV2(p: Player, msg: { npc?: unknown; item?: unknown; count?: unknown; reqId?: unknown }, now: number) {
    const reqId = typeof msg.reqId === "string" && msg.reqId.length >= 1 && msg.reqId.length <= 64 ? msg.reqId : null;
    const err = (code: Extract<ServerMsg, { t: "shop_error" }>["code"]) => this.send(p, { t: "shop_error", code, ...(reqId ? { reqId } : {}) });
    if (reqId === null) { err("BAD_REQUEST"); return; }
    const done = (p.shopDone ??= new Map());
    const prev = done.get(reqId);
    if (prev) { this.send(p, prev); return; }                                  // คำขอซ้ำ: ผลเดิม ไม่หักซ้ำ ไม่นับอัตรา
    if (p.shopBusy) { if (p.shopBusy !== reqId) err("BUSY"); return; }
    const times = (p.shopTimes = (p.shopTimes ?? []).filter((t) => now - t < SHOP_RATE.ms));
    if (times.length >= SHOP_RATE.max) { err("RATE_LIMITED"); return; }
    times.push(now);
    const petFood = petFoodById(msg.item);
    if (petFood) { await this.shopBuyPetFood(p, petFood, msg, reqId, err); return; }   // อาหารสัตว์ในร้านแม่ค้ายา: เข้าคลังอาหารของบัญชี ไม่เข้ากระเป๋า
    const plan = planShopBuyV2({
      npc: msg.npc, item: msg.item, count: msg.count, level: p.level, money: p.money, cls: p.cls ?? null, nearNpc: (npc) => this.nearNpc(p, npc), maxCount: maxBuyOf(ITEMS[String(msg.item)]?.kind),
      invLimit: this.invLimit, haveKinds: [...[...p.inv].filter(([, n]) => n > 0).map(([k]) => k), ...bagOf(p.items).map((i) => i.item)],
    });
    if (!plan.ok) { err(plan.code); return; }
    if (!isGear(plan.item)) { await this.shopBuyStack(p, plan.item, plan.count, plan.cost, reqId, err); return; }   // ยา (แม่ค้ายา): กองซ้อน ตั้งเบี้ย+จำ
    if (bagOf(p.items).length + plan.count > this.bagMax(p)) { err("INV_FULL"); return; }   // เพดานอุปกรณ์ในกระเป๋านวนกองแบบค่าสัมบูรณ์ใน DB.batch เดียว
    const insts: ItemInst[] = Array.from({ length: plan.count }, () => ({ id: newInstId(), item: plan.item, enhance: 0, slot: null }));
    // ---- เขียน D1 ก่อน (หน่วยความจำยังไม่เปลี่ยน) ----
    p.shopBusy = reqId;
    try {
      await this.env.DB.batch(purchaseStatements(this.env.DB as unknown as D1Like, p.userId, p.money - plan.cost, insts, now) as unknown as D1PreparedStatement[]);
    } catch (e) {
      console.error("shop buy save failed", e);
      p.shopBusy = null;
      err("SAVE_FAILED");                                                      // ไม่จำผล: ลองใหม่ด้วย reqId เดิมได้
      return;
    }
    p.money -= plan.cost; econ("npc_buy_gear", -plan.cost); this.gsTax(p, plan.cost);
    for (const i of insts) { p.items.push(i); this.setOrigin(p, i, p.name); }
    p.shopBusy = null;
    const result: ServerMsg = { t: "shop_ok", item: plan.item, count: plan.count, reqId };
    done.set(reqId, result);
    if (done.size > SHOP_MEMORY) done.delete(done.keys().next().value!);
    this.send(p, { t: "inv", items: this.invOf(p) });
    this.send(p, { t: "stats", self: this.stats(p) });
    this.send(p, result);
    this.questInvChanged(p);
  }

  /**
   * ดรอปอุปกรณ์เมื่อมอนตาย (เปิดแหล่งได้ของอุปกรณ์): ผู้ได้แบ่ง EXP ทุกคน (รวมผู้ฆ่า) สุ่มคนละครั้งตามกฎ gear_drops.json (เลเวลมอน/บอส/อาชีพของผู้นั้น)
   * ได้แล้วเข้ากระเป๋าตรง + ข้อความ gear_drop · กระเป๋าเต็ม (มีเพดาน) = หล่นที่พื้นให้เจ้าของเก็บ เหมือนของดรอปเดิม ไม่ให้ของหาย
   */
  private gearDrops(m: Mob, sharers: string[], now: number) {
    const def = MOBS[m.type];
    if (!def) return;
    for (const q of [...this.players.values()].filter((x) => sharers.includes(x.userId))) {
      // เปิดเซ็ตอุปกรณ์: ดรอปตามแมพ + ค่าสุ่ม (อาวุธทุกสาย) · ปิด = กฎเดิมตามช่วงเลเวลมอน ไม่มีค่าสุ่ม
      const drops: { item: string; roll: GearRoll | null }[] = GEAR_SET_ENABLED
        ? rollMapGearDrops(this.map.id, def.level ?? 1, def.boss === true, this.gearRng, this.dropMult(q, Date.now()) * this.fieldDropMul(m))
        : rollGearDrops(def.level ?? 1, def.boss === true, q.cls ?? null, this.gearRng).map((item) => ({ item, roll: null }));
      for (const { item, roll } of drops) {
        if (!ITEMS[item]) continue;
        const kinds = new Set([...[...q.inv].filter(([, n]) => n > 0).map(([k]) => k), ...bagOf(q.items).map((i) => i.item)]);
        // เปิดเซ็ตอุปกรณ์: ของหล่นลงพื้นเสมอ (ให้เห็นรูป/แสงตามคุณภาพ แล้วสัตว์เลี้ยง/เดินเอง/auto เก็บ) · ปิด = เข้ากระเป๋าตรงเหมือนเดิม ยกเว้นกระเป๋าเต็ม
        if (GEAR_SET_ENABLED || (this.invLimit !== null && !kinds.has(item) && kinds.size + 1 > this.invLimit)) {
          const rr = rollsEnabled() ? roll : null;   // ยังไม่รัน migration 0020 = ชิ้นธรรมดา
          if (this.vipDirectLoot(q, item, rr ?? undefined, now)) continue;   // VIP เก็บของอัตโนมัติ: เข้ากระเป๋า/ขายทันที (กระเป๋าเต็ม/ตัวกรองไม่เก็บ = หล่นพื้น)
          const g: GroundItem = { id: "g" + ++this.groundSeq, item, x: m.x, y: m.y, ...(rr ? { q: rr.q } : {}) };
          this.ground.set(g.id, { ...g, owner: q.id, at: Date.now(), ...(rr ? { roll: rr } : {}) });
          this.groundExpire.set(g.id, now + GROUND_ITEM_MS);
          this.send(q, { t: "drop", g });
          continue;
        }
        if (this.vipAutoSell(q, item, 1, now, undefined, (rollsEnabled() ? roll : null) ?? undefined)) continue;   // VIP ขายอุปกรณ์อัตโนมัติ (สี/ประเภทที่เลือก)
        this.give(q, item, 1, (rollsEnabled() ? roll : null) ?? undefined);   // ยังไม่รัน migration 0020 = ได้ชิ้นธรรมดา (ไม่เขียนค่าสุ่มที่เก็บไม่ได้)
        this.send(q, { t: "inv", items: this.invOf(q) });
        this.send(q, { t: "gear_drop", item, ...(rollsEnabled() && roll ? { q: roll.q } : {}) });
        this.questInvChanged(q);
      }
    }
  }

  /** ซื้อชุดมือใหม่ T1 ที่พ่อค้าอาวุธ: ตรวจชิ้น/ระยะ/เลเวล 1–9/เบี้ยที่ server · หักเบี้ย + ใส่ instance ในหน่วยความจำ (เขียน D1 ตามรอบ save ปกติ เหมือน buy เดิม) */
  private shopBuy(p: Player, msg: { npc?: unknown; item?: unknown; count?: unknown; reqId?: unknown }) {
    if (ITEM_SOURCES_ACTIVE) { void this.shopBuyV2(p, msg, Date.now()); return; }   // เปิดแหล่งได้ของอุปกรณ์: ซื้อผ่าน DB.batch + reqId
    const fail = (code: Extract<ServerMsg, { t: "shop_error" }>["code"]) => this.send(p, { t: "shop_error", code });
    if (!CLASS_ACTIVE) { fail("DISABLED"); return; }
    const plan = planShopBuy({ npc: msg.npc, item: msg.item, count: msg.count, level: p.level, money: p.money, nearNpc: (npc) => this.nearNpc(p, npc), maxCount: maxBuyOf(ITEMS[String(msg.item)]?.kind) });
    if (!plan.ok) { fail(plan.code); return; }
    p.money -= plan.cost; econ("npc_buy", -plan.cost); this.gsTax(p, plan.cost);
    this.give(p, plan.item, plan.count);
    this.send(p, { t: "inv", items: this.invOf(p) });
    this.send(p, { t: "stats", self: this.stats(p) });
    this.send(p, { t: "shop_ok", item: plan.item, count: plan.count });
  }

  // ======================================================================================================
  // สถานะ (บัฟ/ดีบัฟ) + สกิลที่เรียนออกฤทธิ์ในการต่อสู้ (ขั้น B2) — บล็อกแยกท้ายคลาส
  // สวิตช์ STATUS_EFFECTS_ENABLED ปิด = ไม่มีสถานะ ไม่ส่ง fx/cast ไม่รับสกิลที่ต้องเรียน ไม่แตะ derive/ความเร็ว (พฤติกรรมเท่าเดิม 100%)
  // กติกา: shared/statusModel.ts (ซ้อน/รีเฟรช/หมดอายุ) · ค่าคงที่: shared/effectConfig.ts · สกิล: shared/skillEffects.ts + shared/data/skills.json
  // สถานะอยู่ในหน่วยความจำของห้อง ไม่บันทึก D1 · หายเมื่อ ตาย / ออกเกม / วาปแมพ (ผู้เล่นถูกเอาออกจากห้องเดิม)
  // ======================================================================================================

  /** ห้องว่างแล้ว: ล้างสถานะของมอนทุกตัว วงที่พื้น และรายการติดตาม (ผู้เล่นออกไปแล้ว ไม่มีใครรับผล) */
  private statusWorldReset() {
    for (const m of this.mobs.values()) if (m.fx && m.fx.length) { m.fx.length = 0; m.fxSig = ""; m.moveMs = MOBS[m.type].moveMs; m.nextAttackAt = 0; }
    this.fxActive.clear();
    this.zones.length = 0;
  }

  /** ตัวปรับค่าของผู้เล่น = พาสซีฟที่เรียน + สถานะที่ติดอยู่ (undefined = ไม่มี → derive ให้ค่าเท่าเดิมทุกตัวเลข) */
  private modsFor(p: Player, now: number): StatMods | undefined {
    const gb0: StatMods = GUILD_V2_ENABLED && p.gBuff && (p.gBuff.atk || p.gBuff.hp) ? { atkPct: p.gBuff.atk, maxHpPct: p.gBuff.hp } : {};   // บัฟกิลด์ ATK/HP (ปิดสวิตช์ = ไม่มี)
    const gsm = this.gsPerkMods(p), gb = gsm ? combineMods(gb0, gsm) : gb0;   // ศึกชิงเมือง: กิลด์เจ้าเมือง ATK/MATK +3% · ฉายาขุนศึก +1%
    if (!STATUS_EFFECTS_ENABLED) return modsEmpty(gb) ? undefined : gb;
    const pb = p.pathSt?.bonus, pm: StatMods = pb ? { ...(pb.matkPct ? { matkPct: pb.matkPct } : {}), ...(pb.atkPct ? { atkPct: pb.atkPct } : {}), ...(pb.aspdPct ? { aspdPct: pb.aspdPct } : {}), ...(pb.critPct ? { critPct: pb.critPct } : {}) } : {};   // โบนัสสายที่เป็น % ของ MATK/ATK (Mastery + แปลงสเตตัส)
    const m = combineMods(combineMods(combineMods(p.skl ? passiveModsOf(p.skl.levels, skillClassOf(p.cls), p.pathSt?.path.id ?? null) : {}, pm), modsOf(p.fx, now)), gb);
    return modsEmpty(m) ? undefined : m;
  }

  /** ค่าสู้ของมอนที่ถูกตี (เกราะแตกลด DEF) — สวิตช์ปิดหรือไม่มีสถานะ = ค่าเดิมของมอน */
  private foeOf(m: Mob, def: (typeof MOBS)[string], now: number) {
    return foeDefense(def, STATUS_EFFECTS_ENABLED && m.fx && m.fx.length ? modsOf(m.fx, now) : undefined);
  }

  /** พาสซีฟเปลี่ยน (โหลด/เรียน): คิดค่าพลังใหม่ + ส่ง stats — สวิตช์ปิดไม่ทำอะไร */
  private skillModsChanged(p: Player) {
    if (!STATUS_EFFECTS_ENABLED) return;
    this.recalc(p);
    this.send(p, { t: "stats", self: this.stats(p) });
  }

  /** ระยะที่ผู้เล่นต้องเข้าถึงเป้าก่อนใช้สกิลที่รอคิวอยู่ */
  private skillRange(p: Player): number {
    if (!STATUS_EFFECTS_ENABLED || !p.skill) return PLAYER_RANGE;
    const d = skillById(p.skill);
    return d ? castRangeOf(d) : PLAYER_RANGE;
  }

  /** ติดเงียบ (ใช้สกิลไม่ได้) · แจ้งไม่ถี่กว่า 1.5 วิ */
  private silenced(p: Player, now: number): boolean {
    if (!STATUS_EFFECTS_ENABLED || !p.fx?.length || !hasStatus(p.fx, "silence", now)) return false;
    if (now - (this.lockNoticeAt.get(`sil:${p.userId}`) ?? 0) > 1500) { this.lockNoticeAt.set(`sil:${p.userId}`, now); this.send(p, { t: "notice", text: "ติดสถานะเงียบ ใช้สกิลไม่ได้ชั่วครู่" }); }
    return true;
  }
  /** ตัวคูณฮีลที่ได้รับ: ยันต์เทพพนม/การ์ด (+%) × วงยันต์ปู่ร้อยพระ (heal_cut ลด power %) */
  private healInMul(q: Player): number {
    let mul = 1 + this.yv(q, "thepnom") / 100;
    if (STATUS_EFFECTS_ENABLED && q.fx?.length) { const now = Date.now(); let cut = 0; for (const s of q.fx) if (s.kind === "heal_cut" && s.until > now) cut = Math.max(cut, s.power); if (cut > 0) mul *= Math.max(0.1, 1 - cut / 100); }
    return mul;
  }

  /** ใส่สถานะให้ entity (ผู้เล่น/มอน) · มอนต้านมึน (บอส/ตั้งค่าไว้) = ignored · เป้าหมายตายแล้ว = ignored */
  applyFx(e: Entity, inc: NewStatus, now = Date.now()): ApplyResult {
    if (!STATUS_EFFECTS_ENABLED) return "ignored";
    if (e.kind === "player" ? e.dead : !e.alive) return "ignored";
    if (e.kind === "mob" && MOBS[e.type]?.structure) return "ignored";   // ศึก: สิ่งก่อสร้างไม่ติดสถานะ (มึน/พิษ/ช้า/เกราะแตก)
    if (inc.kind === "stun" && e.kind === "mob" && MOBS[e.type]?.bossFight) this.bossFights.get(e.id)?.interrupt(e, now);   // สกิลมึนโดนบอส: ขัดท่าที่ขัดได้ (ปู่ร้อยพระร่ายฮีล) แม้บอสต้านมึน
    if (inc.kind === "stun" && e.kind === "mob" && isStunImmune(MOBS[e.type], e.type)) return "ignored";
    if (e.kind === "player" && isDebuffKind(inc.kind) && inc.src !== e.id && (e.cardMods?.statusResPct ?? 0) > 0 && Math.random() * 100 < Math.min(90, e.cardMods!.statusResPct)) return "ignored";   // การ์ด: ต้านสถานะผิดปกติ (เพดาน 90%)
    const list = (e.fx ??= []);
    const r = applyStatus(list, inc, now);
    if (r === "ignored") return r;
    if (inc.kind === "stun") this.stunStart(e, list, now);
    if (inc.kind === "root" && e.path.length) this.setPath(e, [], now);   // ตรึงขา: หยุดเดินทันที
    this.fxActive.add(e);
    this.fxChanged(e, now);
    return r;
  }

  /** เริ่มมึน: หยุดเดิน/ยกเลิกสิ่งที่รออยู่ · มอนตีไม่ได้จนกว่าจะหาย */
  private stunStart(e: Entity, list: StatusList, now: number) {
    if (e.path.length) this.setPath(e, [], now);
    e.chaseKey = null;
    const until = Math.max(...list.filter((s) => s.kind === "stun").map((s) => s.until));
    if (e.kind === "mob") e.nextAttackAt = Math.max(e.nextAttackAt, until);
    else { e.pickup = null; e.talk = null; e.skill = null; }
  }

  /** สถานะของ entity เปลี่ยน: คิดความเร็วเดิน/ค่าพลัง (ผู้เล่น) ใหม่ แล้วส่ง `fx` เมื่อรายการต่างจากที่ส่งไปล่าสุด */
  private fxChanged(e: Entity, now: number, quiet = false) {
    const list = e.fx ?? [];
    const mods = e.kind === "player" ? this.modsFor(e, now) : modsOf(list, now);
    const mv = slowedMs(e.kind === "player" ? this.playerMoveMs(e, e.cls) : e.rushing ? MOBS[e.type].rush?.moveMs ?? MOBS[e.type].moveMs : MOBS[e.type].moveMs, mods?.slowPct);   // อาชีพเดินไว (หมอผี)
    if (mv !== e.moveMs && !(e.kind === "mob" && MOBS[e.type]?.bossFight)) {   // บอสระบบสกิล (ชาละวันเดินไล่): ความเร็วคิดใน bossWalkTo (ระดับ/คลั่ง + ช้า) ไม่เขียนทับที่นี่
      e.moveMs = mv;
      if (e.path.length && !quiet) this.broadcast({ t: "move", id: e.id, from: { x: e.x, y: e.y }, path: e.path, moveMs: e.moveMs });   // client เดินตามความเร็วใหม่
    }
    if (e.kind === "player") { this.recalc(e, now); if (!quiet) this.send(e, { t: "stats", self: this.stats(e) }); }
    const sig = list.map((s) => `${s.kind}:${s.src}:${s.until}:${s.stacks}`).join("|");
    if (!list.length) this.fxActive.delete(e);
    if (sig === (e.fxSig ?? "")) return;
    e.fxSig = sig;
    if (!quiet) this.broadcast({ t: "fx", id: e.id, list: wireOfStatus(list, now, skillNameOf, this.fxWireOpts(e)) });
  }
  /** บัฟที่เพื่อนร่ายให้ (บัฟปาตี้): ส่งไอคอนสกิล + ชื่อผู้ร่ายไปด้วย (client ไม่รู้จักสกิลอาชีพอื่น) · มอน = ไม่ต้อง */
  private fxWireOpts(e: Entity): WireOpts | undefined {
    return e.kind === "player" ? { self: e.id, iconOf: skillIconOf, whoOf: (src) => this.players.get(src)?.name } : undefined;
  }

  /** ล้างสถานะทั้งหมด (ตาย/เกิดใหม่) — quiet = ไม่ส่งข้อความ (มอนที่ตายหายจากจออยู่แล้ว) */
  private clearFx(e: Entity, quiet = false) {
    this.fxActive.delete(e);
    if (!e.fx || !e.fx.length) return;
    e.fx.length = 0;
    this.fxChanged(e, Date.now(), quiet);
  }

  /** tick: พิษถึงรอบ → ดาเมจตรง (ไม่คริ ไม่หัก DEF) · หมดอายุ → เอาออก + คิดค่าใหม่ · เฉพาะ entity ที่ยังมีสถานะ */
  private tickStatuses(now: number) {
    if (!this.fxActive.size) return;
    for (const e of [...this.fxActive]) {
      const gone = e.kind === "player" ? this.players.get(e.id) !== e : !e.alive;
      const list = e.fx;
      if (gone || !list) { this.fxActive.delete(e); if (list) list.length = 0; continue; }
      for (const t of duePoison(list, now)) if (!this.poisonHit(e, t.dmg, t.by, now, t.kind)) break;
      if (e.kind === "mob" ? !e.alive : e.dead) continue;
      if (pruneExpired(list, now).length) this.fxChanged(e, now);
      else if (!list.length) this.fxActive.delete(e);
    }
  }

  /** พิษ 1 รอบ · คืน false ถ้า entity ตาย · มอนตายเพราะพิษ = ผู้ก่อได้เครดิต (ไม่อยู่แล้ว = ตายเฉย ๆ) · ผู้เล่นเลือดไม่ต่ำกว่า POISON_PLAYER_MIN_HP (พิษไม่ฆ่าผู้เล่น) */
  private poisonHit(e: Entity, dmg: number, by: string | undefined, now: number, kind?: string): boolean {
    if (e.kind === "mob") {
      e.hp = Math.max(0, e.hp - dmg);
      this.broadcast({ t: "hit", src: by ?? e.id, dst: e.id, dmg, crit: false, hp: e.hp, tick: true });
      if (e.hp > 0) return true;
      const killer = by ? this.players.get(by) : undefined;
      if (killer) this.killMob(e, killer, now); else this.silentKill(e, now);
      return false;
    }
    const hp = Math.max(POISON_PLAYER_MIN_HP, e.hp - dmg), dealt = e.hp - hp;
    if (dealt <= 0) return true;
    e.hp = hp;
    this.broadcast({ t: "hit", src: by ?? e.id, dst: e.id, dmg: dealt, crit: false, hp: e.hp, tick: true, ...(kind ? { tk: kind } : {}) });   // tk = ชนิด (พิษเขียว/เลือดไหลแดง)
    this.send(e, { t: "stats", self: this.stats(e) });
    return true;
  }

  // ---------- สกิลที่เรียน: ข้อความ skill → เข้าคิว (มีเป้า) หรือใช้ทันที (ไม่ต้องมีเป้า) ----------

  /** ระดับที่ใช้ได้จริงของสกิลนี้ (0 = ใช้ไม่ได้): ต้องเรียนแล้ว · implemented · ออกฤทธิ์ได้ · เป็นสายอาชีพของเรา — ทั้งหมดอ่านจากสถานะใน server */
  private learnedLevel(p: Player, d: LearnableSkill): number {
    const lv = this.learnedLevelRaw(p, d);
    if (lv && loadKindOf(d.kind, d.id) && !this.loadoutSet(p).has(d.id)) return 0;   // สกิลโจมตี/บัฟที่ไม่ได้ใส่ช่อง = ใช้ไม่ได้ (กดเองและบอท · ผู้ใช้สั่ง 2026-10-22)
    return lv;
  }
  /** ชุดสกิลที่ใส่ช่อง: ที่ผู้เล่นตั้ง + เติมช่องว่างด้วยสกิลที่เรียนแล้ว (shared/skillLoadout.ts) */
  private loadoutList(p: Player): string[] {
    return effectiveLoadout(p.quests.skillLoadout, this.loadoutLearned(p), p.quests.skillLoadoutOff, p.cls, rebirthBuffBonus(rebirthOf(p.quests)));
  }
  /** สกิลโจมตี/บัฟที่เรียนแล้วและใช้ได้ · สายดูจากระดับสกิลที่เรียน (chosenPathOf) ไม่ใช่ p.pathSt ที่คิดทีหลังใน recalc
   *  (เข้าแมพ/วาป: skillSync ส่งก่อน recalc → สกิลสายหลุดจากชุดที่ส่งให้ client แถบสกิลหาย · ผู้เล่นแจ้ง 2026-10-22) */
  private loadoutLearned(p: Player): LearnableSkill[] {
    const pathId = p.skl ? chosenPathOf(p.skl.levels)?.id ?? null : null;
    return LEARNABLE.filter((d) => loadKindOf(d.kind, d.id) && this.learnedLevelRaw(p, d, pathId) > 0);
  }
  /** เรียนสกิลโจมตี/บัฟใหม่แต่ช่องเต็ม (ไม่ได้เข้าชุด = กดเอง/บอทใช้ไม่ได้) → บอกผู้เล่นให้ใส่ช่องเอง (เดิมเงียบ ผู้เล่นงงว่าบอทไม่ใช้สกิลใหม่) */
  private loadoutFullNotice(p: Player, before: Readonly<Record<string, number>>) {
    if (!p.skl) return;
    const set = this.loadoutSet(p);
    const miss = this.loadoutLearned(p).filter((d) => !((before[d.id] ?? 0) >= 1) && !set.has(d.id));
    if (miss.length) this.send(p, { t: "notice", text: `ช่องสกิลเต็ม: ${miss.map((d) => d.name).join(", ")} ยังไม่ได้ใส่ช่อง (กดเอง/บอทใช้ไม่ได้) · ใส่ช่องได้ในหน้าต่างสกิล` });
  }
  private loadoutSet(p: Player): Set<string> {
    if (!p.skl) return new Set();
    return (p.skl.load ??= new Set(this.loadoutList(p)));
  }
  private learnedLevelRaw(p: Player, d: LearnableSkill, pathId?: string | null): number {
    const lv = Math.floor(p.skl?.levels[d.id] ?? 0);
    if (lv < 1 || !d.implemented || !supportedSkill(d) || !skillAllowed(d, skillClassOf(p.cls))) return 0;
    if (d.path && d.path !== (pathId !== undefined ? pathId : p.pathSt?.path.id ?? null)) return 0;   // สกิลสาย: ใช้ได้เฉพาะสายที่เลือกอยู่
    return Math.min(lv, d.maxLevel);
  }

  private learnedSkillMsg(p: Player, d: LearnableSkill, msg: { target?: unknown; at?: unknown }, now: number) {
    if (d.kind === "passive") return;
    const lv = this.learnedLevel(p, d);
    if (!lv) return;
    if (p.sp < (d.sp ?? 0)) { this.send(p, { t: "notice", text: "SP ไม่พอ" }); return; }   // เดิมเงียบ ผู้เล่นงงว่าสกิลไม่ออก
    if (now < (p.skillReady[d.id] ?? 0)) { this.send(p, { t: "notice", text: "สกิลยังไม่พร้อม (รอคูลดาวน์)" }); return; }
    const gd = SKILL_BURST[d.id];
    if (gd && msg.at && typeof msg.at === "object") {   // สกิลเลือกจุดลง (มณฑลแสง): ตรวจช่องเอง — เป็นจำนวนเต็มในแมพ และอยู่ในระยะ · เกินระยะ = ไม่ใช้ (ไม่เสีย SP)
      const a = msg.at as { x?: unknown; y?: unknown };
      const ax = Number(a.x), ay = Number(a.y);
      if (!Number.isInteger(ax) || !Number.isInteger(ay) || ax < 0 || ay < 0 || ax >= this.map.W || ay >= this.map.H) return;
      if (cheb(p.x, p.y, ax, ay) > gd.range) { this.send(p, { t: "notice", text: "ไกลเกินระยะสกิล" }); return; }
      this.castLearned(p, null, d, lv, now, { x: ax, y: ay });
      return;
    }
    if ((needsTarget(d) || ACTIVE_BEHAVIOR[d.id]?.shape === "aoe_self") && this.pkSkillAim(p, d.id, msg.target)) return;   // ช่อง PK: สกิลโจมตีใส่ผู้เล่น
    let m = this.mobs.get(String(msg.target));
    if (m && !m.alive) m = undefined;
    const seek = (): Mob | undefined => { const id = this.nearestMob(p); const c = id ? this.mobs.get(id) : undefined; return c && c.alive ? c : undefined; };   // มอนที่ใกล้สุดในรัศมีหา (AUTO_RADIUS)
    const chase = (t: Mob) => {   // ตั้งสกิลค้าง + เป้า: updatePlayer เดินเข้าระยะแล้วค่อยใช้สกิล (ไม่หัก SP ตอนนี้)
      p.pickup = null; p.talk = null; p.skill = d.id;
      if (p.target !== t.id) { p.target = t.id; p.chaseKey = null; this.send(p, { t: "target", id: t.id }); }
    };
    if (!needsTarget(d)) {
      if (ACTIVE_BEHAVIOR[d.id]?.shape === "aoe_self") {   // สกิลรอบตัวที่ตีศัตรู: ไม่มีมอนอยู่ในวง = ยังไม่ใช้ (กันเสียฟรี) เดินไปหามอนจนอยู่ในระยะก่อนค่อยใช้
        const r = d.radius ?? 1;
        let near = false;
        for (const c of this.mobs.values()) if (c.alive && cheb(p.x, p.y, c.x, c.y) <= r) { near = true; break; }
        if (!near) {
          const t = m ?? seek();
          if (!t) { this.send(p, { t: "notice", text: "ไม่มีเป้าหมายใกล้ ๆ" }); return; }
          chase(t);
          return;
        }
      }
      this.castLearned(p, null, d, lv, now);
      return;
    }
    const t = m ?? seek();   // ไม่ได้เลือกเป้า = เล็งมอนที่ใกล้สุด แล้วเดินเข้าระยะก่อนใช้ (เดิม: ไม่ทำอะไรเงียบ ๆ)
    if (!t) { this.send(p, { t: "notice", text: "ไม่มีเป้าหมายใกล้ ๆ" }); return; }
    p.pickup = null; p.talk = null; p.skill = d.id;
    m = t;
    if (p.target !== m.id) { p.target = m.id; p.chaseKey = null; this.send(p, { t: "target", id: m.id }); }
  }

  private aliveMobPos() {
    const out: { id: string; x: number; y: number }[] = [];
    for (const m of this.mobs.values()) if (m.alive) out.push({ id: m.id, x: m.x, y: m.y });
    return out;
  }

  /** ผู้เล่นตัวเอง + เพื่อนปาตี้ที่ยังไม่สลบ อยู่ในรัศมี (ช่อง) รอบตัวเรา — server ดูปาตี้จาก cache ของ hub เท่านั้น */
  private partyNear(p: Player, radius: number): Player[] {
    const out = [p];
    const mem = p.party?.members;
    if (!mem) return out;
    for (const q of this.players.values()) if (q !== p && !q.dead && mem.includes(q.userId) && cheb(q.x, q.y, p.x, p.y) <= radius) out.push(q);
    return out;
  }

  /**
   * ใช้สกิลที่เรียน (ตรวจซ้ำทุกอย่างที่ server: ระดับ/SP/คูลดาวน์/มึน/ระยะ/เป้าหมาย) · คืน true = ใช้แล้ว (หัก SP + คูลดาวน์) · false = ไม่มีอะไรเปลี่ยน
   * ดาเมจ = ATK (หรือ MATK) × damagePct ตามระดับจาก skills.json · ทุกครั้งที่ตีผ่านสูตรเดียวกับตีธรรมดา (physicalAttack/magicAttack + ธาตุ/ออร่า)
   */
  private castLearned(p: Player, m: Mob | null, d: LearnableSkill, lv: number, now: number, at?: { x: number; y: number }): boolean {
    if (p.dead || isStunned(p.fx, now) || this.silenced(p, now)) return false;
    const sp = d.sp ?? 0;
    if (p.sp < sp || now < (p.skillReady[d.id] ?? 0)) return false;
    const spend = () => {
      p.sp -= this.yanSp(p, sp);   // ยันต์ประหยัดมนต์ / พระพิฆเนศ
      const cdSec = d.cooldownSec ?? 0, cdr = Math.min(CDR_CAP_SRV, p.pathSt?.bonus.cdrPct ?? 0);   // ลดคูลดาวน์จากสาย (Mastery/พาสซีฟ) · DEX ไม่ลดคูลดาวน์แล้ว (ผู้ใช้สั่ง 2026-10-20)
      const healSk = ACTIVE_BEHAVIOR[d.id]?.shape === "heal_party" || (effectAt(d, "pulseHealPct", lv) ?? 0) > 0;
      p.lastCdMs = Math.round(cdSec * 1000 * (1 - cdr / 100) * (healSk && this.pkHealZone() ? PK_HEAL.cdMul : 1));   // ช่อง PK: สกิลฮีลคูลดาวน์นานขึ้น (PK_HEAL.cdMul)
      p.lastCdMs = this.yanCd(p, p.lastCdMs);   // ยันต์สมาธิ / หงส์ทอง: คูลดาวน์สกิล -v%
      p.skillReady[d.id] = now + p.lastCdMs;   // สาย: ลดคูลดาวน์ (Mastery/พาสซีฟ)
      const castMs = fxCastMs(d.id) || (d.kind === "active" ? SHAMAN_CAST_MS[d.id] ?? 0 : 0);   // หมอผี: ท่าสกิลโจมตีทำจนจบ ไม่ตีปกติแทรก (shared/shamanCast.ts) · บัฟไม่พัก (ออโต้ร่ายบัฟ 3 ตัวต่อกันแล้วเริ่มตีช้า ~10 วิ · ผู้เล่นแจ้ง 2026-10-29)
      p.nextAttackAt = Math.max(p.nextAttackAt, now + p.der.aspdMs, now + castMs);   // สกิลสายฤาษี: ตัวละครทำท่าจนจบ ไม่ตีปกติแทรกระหว่างท่า
      const lockMs = skillMoveLockMs(d.id);   // ทุกอาชีพ: ล็อกแค่ถึงจังหวะกระแทกแรก แล้วเดินต่อได้ (ตีปกติยังรอจนท่าจบ · ผู้ใช้สั่ง 2026-10-17)
      if (lockMs > 0) { p.castUntil = now + lockMs; if (p.path.length) this.setPath(p, [], now); }   // และเดินไม่ได้จนถึงจังหวะกระแทกแรก (หยุดที่ช่องที่ก้าวอยู่)
      p.pickup = null; p.talk = null;
      if (d.kind === "active" && d.target !== "self" && d.target !== "party") { this.dailyCount(p, "skill", 1, now); this.spass.count(p, "skill", 1, now); }   // เควสประจำวัน: ใช้สกิลต่อสู้
    };
    if (d.kind === "buff") return this.castBuff(p, d, lv, now, spend);
    if (d.summon) return this.castSummon(p, d, lv, now, spend);   // หมอผี: สกิลเรียกผี (shared/summonConfig.ts)
    const b = ACTIVE_BEHAVIOR[d.id];
    if (!b) return false;
    const groundAt = at && SKILL_BURST[d.id] ? at : undefined;   // เลือกจุดลงเอง: ไม่ต้องมีมอนเป้า
    if (needsTarget(d) && !groundAt) {
      // ระยะใช้สกิล: ยิงไกลเปิด = ระยะรายสกิลจากตาราง (เช่น 5) + ต้องเห็นเป้า (ไม่น้อยกว่าระยะพุ่งแทงเดิม) · ปิด = castRangeOf เดิมเป๊ะ
      const reach = !m || !m.alive ? false : RANGED_ACTIVE ? this.inReach(p, m, Math.max(skillRangeOf(d.id, p.cls), castRangeOf(d))) : cheb(p.x, p.y, m.x, m.y) <= castRangeOf(d);
      if (!reach) return false;
    }
    const me = { x: p.x, y: p.y };
    if (b.shape === "heal_party") {
      spend();
      this.broadcast({ t: "cast", src: p.id, skill: d.id, name: d.name, lv, ...(p.lastCdMs !== undefined ? { cd: p.lastCdMs } : {}) });
      const hm = classHealMatk(p.der, p.cls);   // ฮีลไม่ลดตาม ATK อาชีพ + ฮีลเพิ่มของอาชีพ (CLASS_TRAITS.heal)
      const amount = healAmount(hm.matkMin, hm.matkMax, healPctAt(d, lv), (this.modsFor(p, now)?.healGivenPct ?? 0) + (p.gcFx?.healGiven ?? 0));
      const pulses = SKILL_HEAL_PULSES[d.id];
      const pkCap = this.pkHealZone() ? PK_HEAL.capPct / (pulses?.n ?? 1) : 0;   // ช่อง PK: ฮีลต่อครั้งไม่เกิน PK_HEAL.capPct% ของเลือดคนรับ (แบ่งตามจำนวนคลื่น)   // ฮีลหลายคลื่น (ลมปราณพงไพรคลื่นฮีลรอบตัว): ยอดรวมหารเท่า ๆ กันต่อคลื่น
      const doHeal = (amt = amount) => {   // วงรักษาจากตัวผู้ใช้: ตัวเอง + เพื่อนในปาร์ตี้ที่อยู่ในรัศมี ณ ตอนที่วงบาน (ผู้ใช้ตายก่อนวงบาน = ไม่ฟื้น)
        for (const q of this.partyNear(p, d.radius ?? 0)) {
          if (q.dead) continue;
          const a2 = Math.round(amt * this.healInMul(q) * (q !== p ? 1 + (p.amu?.partyHeal ?? 0) / 100 : 1)), h = Math.min(a2, pkCap ? Math.ceil((q.maxHp * pkCap) / 100) : a2, q.maxHp - q.hp);   // ยันต์เทพพนม: ฮีลที่ได้รับ +v%
          if (h <= 0) continue;
          q.hp += h;
          this.broadcast({ t: "heal", id: q.id, amount: h });
          this.send(q, { t: "stats", self: this.stats(q) });
        }
      };
      if (pulses) {
        for (let k = 0; k < pulses.n; k++) this.windups.push({ at: now + pulses.firstMs + pulses.gapMs * k, run: () => { if (!p.dead && this.players.get(p.id) === p) doHeal(Math.max(1, Math.round(amount / pulses.n))); } });
        return true;
      }
      const delay = SKILL_HEAL_DELAY_MS[d.id] ?? 0;
      if (delay > 0) this.windups.push({ at: now + delay, run: () => { if (!p.dead && this.players.get(p.id) === p) doHeal(); } });
      else doHeal();
      return true;
    }
    const target = m!;
    const walkable = (x: number, y: number) => this.map.isWalkable(x, y);
    const stab = b.shape === "stab" ? planStab(me, target, () => pathNear(this.map, me.x, me.y, target.x, target.y, PLAYER_RANGE), castRangeOf(d) + PLAYER_RANGE) : null;
    if (b.shape === "stab" && !stab) { if (p.auto) p.skillReady[d.id] = Math.max(p.skillReady[d.id] ?? 0, now + 1500); return false; }   // พุ่งไปถึงไม่ได้ (ถูกขวาง) = ยังไม่ใช้ · บอท: พักสกิลนี้ 1.5 วิ ให้เดินเข้า/ใช้สกิลอื่น (เดิมเลือกสกิลเดิมซ้ำทุก tick ยืนค้าง)
    spend();
    const pct = damagePctAt(d, lv);
    const hitPlan = SKILL_HIT_PLAN[d.id];   // ดาเมจตามเฟรมเอฟเฟกต์ (สกิลสาย) · เลือกเป้า ณ ตอนกด แล้วส่งลำดับ (tg) ให้ client วาดเอฟเฟกต์ตรงกับที่ตี
    const planIds: string[] | null = hitPlan ? (b.shape === "single" ? [target.id] : b.shape === "aoe_self" ? pickAoe(me, this.aliveMobPos(), d.radius ?? 0, d.maxTargets ?? 1) : b.shape === "line" ? [target.id, ...pickLine(me, { x: target.x, y: target.y }, this.aliveMobPos(), d.maxTargets ?? 1, (x: number, y: number) => this.map.isWalkable(x, y), d.range ?? LINE_LENGTH).filter((i) => i !== target.id)] : pickAoe({ x: target.x, y: target.y }, this.aliveMobPos(), d.radius ?? 0, d.maxTargets ?? 1, target.id)) : null;
    const seqIds = planIds ?? (b.shape === "seq" ? pickAoe({ x: target.x, y: target.y }, this.aliveMobPos(), d.radius ?? 0, d.maxTargets ?? 1, target.id) : null);   // ลำดับเป้า (ตัวที่กดก่อน) ให้เอฟเฟกต์ฝั่ง client ใช้ตรงกับที่ server ตี
    const blinkMode = SKILL_BLINK[d.id];   // สกิลพุ่ง: ไปอยู่ที่จุดลงเลย ไม่กลับที่เดิม (ผู้ใช้สั่ง 2026-10-19)
    const land = blinkMode && m && m.alive ? planBlink(me, target, blinkMode, walkable, (x, y) => (x < 0 ? pathNear(this.map, me.x, me.y, target.x, target.y, 1) : pathNear(this.map, me.x, me.y, x, y, 0)), BLINK_MAX_STEPS) : null;
    this.broadcast({ t: "cast", src: p.id, skill: d.id, name: d.name, lv, ...(p.lastCdMs !== undefined ? { cd: p.lastCdMs } : {}), ...(m ? { dst: m.id } : {}), ...(seqIds ? { tg: seqIds } : {}), ...(groundAt ? { at: groundAt } : {}), ...(stab?.moved && !SKILL_STAB_PASS[d.id]?.noMove ? { to: stab.cell } : {}), ...(b.shape === "zone" && !SKILL_BURST[d.id] ? { zone: { x: target.x, y: target.y, r: d.radius ?? 0, ms: (d.hits ?? 1) * ZONE_TICK_MS } } : {}), ...(land ? { to: land } : {}) });
    if (land) { p.x = land.x; p.y = land.y; p.path = []; p.chaseKey = null; }   // ตำแหน่งจริงย้ายทันที · ภาพพุ่งฝั่ง client จบท่าแล้ววางตัวที่ to
    if (stab?.moved && !SKILL_STAB_PASS[d.id]?.noMove) {   // ย้ายตำแหน่งจริงที่ server ทันที · client เล่นภาพพุ่งเร็ว ๆ ตาม path (เส้นทางเดินได้ตามกฎช่องเดิม)
      p.x = stab.cell.x; p.y = stab.cell.y; p.path = []; p.chaseKey = null;
      this.broadcast({ t: "move", id: p.id, from: me, path: stab.path, moveMs: STAB_STEP_MS });
    }
    const hitsEach = hitPlan ? 1 : (d.hits ?? 1);   // สกิลมีแผนเวลา: แต่ละจังหวะตีครั้งเดียว · จำนวนฮิตของข้อมูล (วงเพลิง 6 ติ๊ก) ไปคูณที่น้ำหนักแทน (planMul)
    const planMul = hitPlan ? (d.hits ?? 1) : 1;
    const series = (o: Mob, factor: number, at = now) => {
      // ฮิตแรกทันที (สกิลออกไวไม่รอ) · ฮิตที่เหลือเว้น SKILL_HIT_GAP_MS ทีละฮิต (tickHitSeries) → ตัวเลขดาเมจ/ประกาย/เลือดมอนทยอยลงเป็นเกมตีหลายฮิต
      this.pathEl = d.element ?? null;   // ธาตุของท่าสาย (ล้างทันทีหลังตี)
      const first = this.strike(p, o, pct, !!b.magic, factor, at);
      this.pathEl = null;
      if ((d.path || d.id.startsWith("shaman_")) && !first.miss) this.pathHitExtras(p, o, d, lv, first.dmg, at);   // หมอผี: วิญญาณหิวกระหาย (ดูดเลือด) / คำสาปทุกข์ทรมาน (พิษ) ใช้ผลเสริมแบบสายมนตร์ดำ
      const stunMs = stunMsAt(d, lv);
      if (hitsEach > 1 && o.hp > 0) { this.hitSeries.push({ owner: p.id, mob: o.id, left: hitsEach - 1, nextAt: at + SKILL_HIT_GAP_MS, pct, magic: !!b.magic, factor, landed: !first.miss, stunMs }); this.provoke(o, p, at); return; }
      if (!first.miss && o.hp > 0 && stunMs > 0) this.applyFx(o, { kind: "stun", src: p.id, durationMs: stunMs, by: p.id }, at);
      if (o.hp === 0) this.killMob(o, p, at); else this.provoke(o, p, at);
    };
    const windup = SKILL_WINDUP_MS[d.id] ?? 0;   // ท่าง้างนาน (หมัดยักษ์): ดาเมจลงตอนหมัดกระแทก ไม่ใช่ตอนกด · ถึงเวลาแล้วเป้า/ผู้เล่นต้องยังอยู่ ไม่งั้นเสียท่า (SP/คูลดาวน์หักไปแล้ว)
    const strikeAfter = (o: Mob, factor: number) => {
      if (windup <= 0) { series(o, factor); return; }
      this.windups.push({ at: now + windup, run: (t) => { const o2 = this.mobs.get(o.id); if (!p.dead && this.players.get(p.id) === p && o2 && o2.alive && o2.hp > 0) series(o2, factor, t); } });
    };
    const pick = (ids: string[], factorOf?: (i: number) => number) => ids.forEach((id, i) => { const o = this.mobs.get(id); if (o && o.alive) strikeAfter(o, factorOf ? factorOf(i) : 1); });
    if (hitPlan && planIds) {   // ดาเมจตามเฟรมเอฟเฟกต์: ทุกจังหวะตีด้วยสูตรเดิม (series) ที่เวลาตาม SKILL_HIT_PLAN · เป้า/ผู้ร่ายหายก่อนถึงเวลา = จังหวะนั้นหาย
      const fire = (id: string, factor: number, ms: number) => this.windups.push({ at: now + ms, run: (t) => { const o2 = this.mobs.get(id); if (!p.dead && this.players.get(p.id) === p && o2 && o2.alive && o2.hp > 0) { this.planHitCtx = true; try { series(o2, factor * dotMul * planMul, t); } finally { this.planHitCtx = false; } } } });
      const dotMul = hitPlan.dot ? 1 + (p.pathSt?.bonus.dotPct ?? 0) / 100 : 1;
      const wsum = (hitPlan.w ?? []).reduce((a, x) => a + x, 0) || 1;
      if (hitPlan.mode === "all") for (const id of planIds) hitPlan.at.forEach((ms, i) => fire(id, (hitPlan.w?.[i] ?? 1 / hitPlan.at.length) / (hitPlan.w ? wsum : 1), ms));
      else if (hitPlan.mode === "shaman") {   // หมอผี: รันโมดูลเอฟเฟกต์ (ตัวเดียวกับ client) ด้วยตำแหน่งเป้าจริง → ดาเมจลงตรงเฟรมที่เอฟเฟกต์โดน (shared/shamanFx.ts)
        const sg = m && m.x < me.x ? -1 : 1;
        const ahead = planIds.map((id) => { const o3 = this.mobs.get(id); return o3 ? (o3.x - me.x) * sg * TILE : 0; });
        const hs = shamanHits(hitPlan.fx ?? "", ahead);
        if (hitPlan.pow) {   // ขั้น 3: ส่วนดาเมจตาม power · รวมต่อเป้า = 1 (spread = ทุกเป้าโดนทุกจังหวะ)
          const sum = new Map<number, number>();
          for (const h of hs) sum.set(h.index, (sum.get(h.index) ?? 0) + (h.power ?? 0));
          for (const h of hs) { const f = (h.power ?? 0) / (sum.get(h.index) || 1); if (f <= 0) continue; if (hitPlan.spread) for (const id of planIds) fire(id, f, h.ms); else fire(planIds[h.index] ?? planIds[0], f, h.ms); }
        } else for (const h of hs) fire(planIds[h.index] ?? planIds[0], hitPlan.w?.[0] ?? 1, h.ms);
      } else if (hitPlan.mode === "cycle") {
        const n = planIds.length, bites = planIds.map((_, j) => hitPlan.at.filter((__, i) => i % n === j).length);
        hitPlan.at.forEach((ms, i) => fire(planIds[i % n], 1 / Math.max(1, bites[i % n]), ms));
      } else if (hitPlan.mode === "stagger") planIds.slice(0, hitPlan.max ?? 8).forEach((id, j) => fire(id, 1, hitPlan.at[0] + (hitPlan.gap ?? 0) * j));
      else if (hitPlan.mode === "gale" || hitPlan.mode === "primal") {   // เอฟเฟกต์ธาตุ: เวลาโดนตามระยะแนวหน้าผู้ร่าย (สูตรเดียวกับโมดูล · shared/pathFxConfig.ts)
        const sc = FX_SKILLS[d.id]?.scale ?? 1, sg = m && m.x < me.x ? -1 : 1, ahead = (o: Mob) => (o.x - me.x) * sg * TILE;
        for (const id of planIds.slice(0, 10)) { const o3 = this.mobs.get(id); if (o3) fire(id, 1, elemHitMs(hitPlan.mode, sc, ahead(target), ahead(o3))); }
      } else if (hitPlan.mode === "ring") {   // วงระเบิดรอบเป้าหลัก: ลำดับตามระยะแนวนอนจากเป้าหลัก (สูตร ringHitMs)
        const sc = FX_SKILLS[d.id]?.scale ?? 1, sg = m && m.x < me.x ? -1 : 1, ahead = (o: Mob) => (o.x - me.x) * sg * TILE;
        const order = planIds.map((id, i) => ({ id, i, o: this.mobs.get(id) })).filter((e) => e.o).sort((a, b) => (a.id === m?.id ? -1 : b.id === m?.id ? 1 : Math.abs(ahead(a.o!) - (m ? ahead(m) : 0)) - Math.abs(ahead(b.o!) - (m ? ahead(m) : 0)) || a.i - b.i));
        order.forEach((e, rank) => ringHitMs(hitPlan, rank, Math.abs(ahead(e.o!) - ahead(target)) / sc).forEach((ms, j) => fire(e.id, (hitPlan.w?.[j] ?? 1 / hitPlan.at.length) / (hitPlan.w ? wsum : 1), Math.round(ms))));
      } else if (hitPlan.mode === "gatling") {   // ปืนกลสาดหนัก: เรียงตามระยะแนวตัว ใกล้→ไกล ≤6 ตัว
        const sc = FX_SKILLS[d.id]?.scale ?? 1, sg = m && m.x < me.x ? -1 : 1;
        const order = planIds.map((id) => ({ id, o: this.mobs.get(id) })).filter((e) => e.o).sort((a, b) => (a.o!.x - b.o!.x) * sg).slice(0, 6);
        order.forEach((e, rank) => fire(e.id, 1, bullGatlingMs(sc, (e.o!.x - me.x) * sg * TILE, rank)));
      } else if (hitPlan.mode === "fork") {   // กระสุนแฉกทะลวง: เป้าหลักดาเมจ 0.9 ตัวอื่น 0.75 · เวลาตามระยะแนวหน้าผู้ร่าย
        const sc = FX_SKILLS[d.id]?.scale ?? 1, sg = m && m.x < me.x ? -1 : 1;
        for (const id of planIds.slice(0, 10)) { const o3 = this.mobs.get(id); if (o3) fire(id, id === m?.id ? 0.9 : 0.75, hawkForkMs(sc, (o3.x - me.x) * sg * TILE)); }
      } else if (hitPlan.mode === "slowarc") {   // ปาดเงาชะลอ: ใบมีดปาดผ่านแต่ละตัวครั้งเดียว เวลาตามตำแหน่งแนวหน้า/หลังผู้ร่าย
        const sc = FX_SKILLS[d.id]?.scale ?? 1, sg = m && m.x < me.x ? -1 : 1;
        for (const id of planIds.slice(0, 10)) { const o3 = this.mobs.get(id); if (o3) fire(id, 1, nagaSlowMs(sc, (o3.x - me.x) * sg * TILE)); }
      } else if (hitPlan.mode === "spin") {   // ฟันหมุนวาย: ทุกตัวโดน 2 ที (ครึ่งละที) เวลาตามระยะแนวหน้า/หลังผู้ร่าย
        const sc = FX_SKILLS[d.id]?.scale ?? 1, sg = m && m.x < me.x ? -1 : 1;
        for (const id of planIds.slice(0, 10)) { const o3 = this.mobs.get(id); if (o3) for (const ms of garudaSpinMs(sc, (o3.x - me.x) * sg * TILE)) fire(id, 0.5, ms); }
      } else if (hitPlan.mode === "pounce") {   // กระโจนข้ามฟ้า (พยัคฆ์): เสือพุ่งผ่านทีละตัว เวลาตามระยะแนวหน้าผู้ร่าย (ตัวข้างหลัง/ชิดตัว = ทันทีที่เริ่มพุ่ง)
        const sc = FX_SKILLS[d.id]?.scale ?? 1, sg = m && m.x < me.x ? -1 : 1;
        for (const id of planIds.slice(0, 10)) { const o3 = this.mobs.get(id); if (o3) fire(id, 1, tigerLeapMs(sc, (o3.x - me.x) * sg * TILE)); }
      } else if (hitPlan.mode === "wave") {   // คลื่นปราณกระแทกกลับ (ลมปราณ): คลื่นแผ่จากตัว เวลาตามระยะแนวตัว (หน้า/หลังเท่ากัน)
        const sc = FX_SKILLS[d.id]?.scale ?? 1, sg = m && m.x < me.x ? -1 : 1;
        for (const id of planIds.slice(0, 10)) { const o3 = this.mobs.get(id); if (o3) fire(id, 1, chiWaveMs(sc, (o3.x - me.x) * sg * TILE)); }
      } else if (hitPlan.mode === "sweep") {   // ฟันกวาดสองสาย: ทุกตัวโดนรอบละครั้ง (ครึ่งละครั้ง) เวลาตามตำแหน่งแนวหน้าผู้ร่าย
        const sc = FX_SKILLS[d.id]?.scale ?? 1, sg = m && m.x < me.x ? -1 : 1;
        for (const id of planIds.slice(0, 10)) { const o3 = this.mobs.get(id); if (o3) for (const ms of asuraSweepMs(sc, (o3.x - me.x) * sg * TILE)) fire(id, 0.5, ms); }
      } else for (const id of planIds) {   // dist: เวลาโดนตามระยะ x จากผู้ร่าย (คลื่นเร็วใกล้ตัว)
        const o3 = this.mobs.get(id); if (!o3) continue;
        const q = 1 - Math.pow(1 - Math.min(1, Math.abs(o3.x - me.x) * TILE / (hitPlan.reachPx ?? 250)), 1 / 3);
        fire(id, 1, Math.round(hitPlan.at[0] + (hitPlan.span ?? 0) * q));
      }
    } else switch (b.shape) {
      case "single": case "stab": if (SKILL_KICK3[d.id]) this.startKick3(p, target, pct * hitsEach, !!b.magic, SKILL_KICK3[d.id], stunMsAt(d, lv), now, RANGED_ACTIVE ? Math.max(skillRangeOf(d.id, p.cls), castRangeOf(d) + PLAYER_RANGE) : castRangeOf(d) + PLAYER_RANGE); else if (SKILL_ORB[d.id]) this.startOrb(p, target, pct * hitsEach, !!b.magic, SKILL_ORB[d.id], now); else if (SKILL_STAB_PASS[d.id] && stab) this.startStabPass(p, target, pct, !!b.magic, stab.path, SKILL_STAB_PASS[d.id], now); else if (SKILL_CHAIN[d.id]) { if (land) pick(this.dashPassIds(me, land, target.id)); this.startChain(p, target, pct * hitsEach, !!b.magic, SKILL_CHAIN[d.id], now); } else if (SKILL_SPRAY[d.id]) this.startSpray(p, target, pct * hitsEach, !!b.magic, SKILL_SPRAY[d.id], RANGED_ACTIVE ? Math.max(skillRangeOf(d.id, p.cls), castRangeOf(d) + PLAYER_RANGE) : castRangeOf(d) + PLAYER_RANGE, now); else { if (land) pick(this.dashPassIds(me, land, target.id)); strikeAfter(target, 1); } break;   // พุ่งผ่าน = ตัวข้างทางโดนด้วย
      case "aoe_self": if (SKILL_DASH_LINE[d.id]) { this.startDashLine(p, m, pct * hitsEach, !!b.magic, SKILL_DASH_LINE[d.id], d.radius ?? 0, d.maxTargets ?? 1, now); break; } if (SKILL_LUNGE[d.id]) { this.startLunge(p, m, pct, !!b.magic, SKILL_LUNGE[d.id], d.radius ?? 0, d.maxTargets ?? 1, now); break; } pick(pickAoe(me, this.aliveMobPos(), d.radius ?? 0, d.maxTargets ?? 1)); break;
      case "aoe_target": if (SKILL_RAIN[d.id]) { this.startRain(p, { x: target.x, y: target.y }, pct, !!b.magic, hitsEach, SKILL_RAIN[d.id], d.radius ?? 0, d.maxTargets ?? 1, now); break; } pick(pickAoe({ x: target.x, y: target.y }, this.aliveMobPos(), d.radius ?? 0, d.maxTargets ?? 1, target.id)); break;
      case "line": {
        if (SKILL_LINE_FULL[d.id]) {   // ทุกตัวบนเส้น (ยาวตามระยะสกิล) ได้ดาเมจเต็ม เรียงใกล้→ไกล
          const delay = SKILL_LINE_DELAY_MS[d.id] ?? 0;
          const aim = { x: target.x, y: target.y };
          const land = () => {   // ลำแสงยิงถึง: เลือกมอนบนเส้น ณ ตอนนั้น (เส้นตามทิศที่กด · ตัวที่ตายแล้วไม่ถูกตี)
            const all = pickLine(me, aim, this.aliveMobPos(), 999, walkable, Math.max(d.range ?? LINE_LENGTH, RANGED_ACTIVE ? skillRangeOf(d.id, p.cls) : 0));
            if (!all.includes(target.id) && this.mobs.get(target.id)?.alive) all.unshift(target.id);
            pick(all);
          };
          if (delay > 0) this.windups.push({ at: now + delay, run: () => { if (!p.dead && this.players.get(p.id) === p) land(); } });
          else land();
          break;
        }
        const ids = pickLine(me, { x: target.x, y: target.y }, this.aliveMobPos(), d.maxTargets ?? 1, walkable);
        if (!ids.includes(target.id)) ids.unshift(target.id);
        pick(ids.slice(0, d.maxTargets ?? 1), pierceFactor);
        break;
      }
      case "seq": this.startSeq(p, d, lv, pct, seqIds ?? [target.id], now, !!b.magic); break;
      case "zone": {
        if (SKILL_BURST[d.id]) { this.startBurst(p, groundAt ?? { x: target.x, y: target.y }, pct * hitsEach, !!b.magic, d.radius ?? 0, SKILL_BURST[d.id].landMs, now); break; }
        this.zones = this.zones.filter((z) => !(z.owner === p.id && z.skill === d.id));
        if (this.zones.length >= MAX_ZONES) this.zones.shift();
        this.zones.push({ owner: p.id, skill: d.id, x: target.x, y: target.y, r: d.radius ?? 0, max: d.maxTargets ?? 1, pct, magic: !!b.magic, nextAt: now + ZONE_TICK_MS, left: hitsEach });
        break;
      }
    }
    this.send(p, { t: "stats", self: this.stats(p) });
    return true;
  }

  /** ผลเสริมของท่าสายหลังตีโดน: ชะลอ/พิษ/ลดเกราะ (จาก effects ของท่า) + ดูดเลือด (ของท่า + พาสซีฟ/Mastery) · พิษแรงขึ้นตาม dotPct */
  private pathHitExtras(p: Player, o: Mob, d: LearnableSkill, lv: number, dmg: number, at: number) {
    const dotM = 1 + (p.pathSt?.bonus.dotPct ?? 0) / 100;
    const sec = (stat: string) => Math.round((effectAt(d, stat, lv) ?? 0) * 1000);
    const slow = effectAt(d, "slowPct", lv) ?? 0, poison = effectAt(d, "poisonPct", lv) ?? 0, brk = effectAt(d, "breakPct", lv) ?? 0;
    if (slow > 0 && o.hp > 0) this.applyFx(o, { kind: "slow", src: p.id, durationMs: sec("slowSec") || 6000, power: slow, by: p.id }, at);
    if (brk > 0 && o.hp > 0) this.applyFx(o, { kind: "armor_break", src: p.id, durationMs: sec("breakSec") || 8000, power: brk, by: p.id }, at);
    if (poison > 0 && o.hp > 0) this.applyFx(o, { kind: "poison", src: p.id, durationMs: sec("poisonSec") || 8000, power: Math.max(1, Math.round(this.atkOf(p) * (poison / 100) * dotM)), by: p.id }, at);
    const steal = (effectAt(d, "lifestealPct", lv) ?? 0) + (p.pathSt?.bonus.lifestealPct ?? 0);
    dmg = this.realDmg(o, dmg, at);   // ดูดเลือดตามดาเมจที่บอสรับจริง
    if (steal > 0 && dmg > 0 && !p.dead) {
      const h = Math.min(Math.round(dmg * steal / 100), p.maxHp - p.hp);
      if (h > 0) { p.hp += h; this.broadcast({ t: "heal", id: p.id, amount: h }); }
    }
  }

  /** ตี 1 ครั้งด้วยสูตรเดิม (กายภาพ: physicalAttack · เวท: magicAttack ไม่พลาด) + ธาตุ/ออร่า/คอมโบ · factor = ตัวคูณดาเมจ (เส้นตรงทะลุตัวที่ 2+) · dot = ดาเมจต่อเนื่อง (ไม่ติดออร่า) */
  /** พลังโจมตีกายภาพที่ใช้จริง (ตีปกติ + สกิลกายภาพ): ฤๅษีใช้ค่าที่สูงกว่าระหว่าง ATK กับ MATK เฉลี่ย (ตีปกติด้วยเวท ผู้ใช้สั่งปรับสมดุล 2026-10-11) · สายปืนใช้ค่าที่สูงกว่าระหว่าง "พลังยิง" (ratk จาก DEX) กับ ATK (STR) — สายปืนสาย DEX ไม่เบา และสาย STR ไม่เบากว่าเดิม · สายอื่นใช้ ATK เหมือนเดิม */
  private atkOf(p: Player): number { return isRangedPhys(p.cls) ? Math.max(p.der.ratk, p.der.atk) : isMagicClass(p.cls) ? Math.max(p.der.atk, Math.round((p.der.matkMin + p.der.matkMax) / 2)) : p.der.atk; }   // กลับเป็นแบบก่อน 2026-10-18 (ผู้ใช้สั่ง 2026-10-20/21): นักบุญ = max(ATK, MATK เฉลี่ย) · สายยิง = max(พลังยิง, ATK)

  /** บอทเลือกชนิดมอนไว้ (และไม่ได้เปิด "โจมตีทุกตัว"): มอนชนิดอื่นที่สกิลวง/เส้น/ทะลวงลามไปโดน ไม่ถูกตี · ใช้เฉพาะตอน auto เปิดอยู่ (ผู้เล่นกดสกิลเองตอนไม่ auto ไม่โดนกรอง) */
  private botSkips(p: Player, m: Mob): boolean {
    return !!p.auto && !p.autoAtkAll && !!p.autoMobs?.size && !p.autoMobs.has(m.type);
  }

  private strike(p: Player, m: Mob, pct: number, magic: boolean, factor: number, now: number, dot = false, defShare = 1, src: string = p.id): { dmg: number; miss: boolean } {
    if (this.botSkips(p, m) || this.bossLocked(p, m, now)) return { dmg: 0, miss: true };   // สกิลของบอทลามไปโดนชนิดที่ไม่ได้เลือก = ข้าม (ไม่ตี ไม่ส่ง hit)
    const def = MOBS[m.type];
    const noMiss = isMagicClass(p.cls) || WB_MOBS.includes(m.type) || (def.level ?? 0) - p.level < MISS_LEVEL_GAP;   // สายเวท (ฤๅษี/หมอผี) ตีโดน 100% (ผู้ใช้สั่ง 2026-10-28) · บอสโลกหลบไม่ได้ ทุกอาชีพตีโดน (ผู้ใช้สั่ง 2026-11-01)
    const el = attackElement(undefined, p.coat, now), em = elementMultiplier(el, def.element);
    const ctx: HitCtx = { now, element: el, kind: magic ? "magic" : "physical", leader: !!def.boss, ...(dot ? { dot: true } : {}) }, plan = planHit(m.elem, ctx);
    const foe0 = this.yanFoe(p, this.foeOf(m, def, now)), elemMul = em.mul * plan.comboMul * plan.magicMul * this.cardOut(p, def, el, true) * this.yanOutMul(p, m, def, WB_MOBS.includes(m.type));   // strike = ดาเมจสกิล · ยันต์: เจาะเกราะ/พรานป่า/พยัคฆ์/ล่าเหยื่อ
    const foe = defShare === 1 ? foe0 : { ...foe0, defBonus: foe0.defBonus * defShare };   // สกิลซอยหลายนัด: DEF คงที่หักตามสัดส่วนของนัดนั้น (ไม่ใช่เต็มทุกนัดจนเหลือ 1)
    let dmg: number, crit = false, miss = false;
    if (magic) { dmg = magicAttack({ matkMin: p.der.matkMin, matkMax: p.der.matkMax, pct: pct * factor, elemMul }, foe).dmg; if (!dot && magicCritOf(p.cls) && Math.random() * 100 < this.critVs(p, def)) { dmg = Math.round(dmg * this.yanCritMul(p)); crit = true; } }   // เวทติดคริ (หมอผี 2026-10-30 · ทุกอาชีพ 2026-10-31 MAGIC_CRIT_ALL) · พิษไม่ติดคริ
    else ({ dmg, crit, miss } = physicalAttack({ atk: Math.max(1, Math.round(this.atkOf(p) * (pct / 100) * factor)), hit: p.der.hit, crit: this.critVs(p, def), noMiss, critMul: this.yanCritMul(p), elemMul }, foe));
    if (def.structure) { const dealt = this.gsStructHit(p, m, miss ? 0 : dmg, true, crit, miss, src, false, dot); return { dmg: dealt, miss: dealt <= 0 }; }   // ศึก: สิ่งก่อสร้าง (สกิล/ผี/วง · บีบแบบสกิล)
    const landed = !miss && dmg > 0;
    const after = landed ? this.elemCommit(p, m, plan, ctx, dmg, now) : null;
    if (landed) this.markHit(m, p);
    m.hp = Math.max(0, m.hp - dmg);
    const real = landed ? this.realDmg(m, dmg, now) : 0;   // ดูดเลือดตามดาเมจที่บอสรับจริง
    if (landed && p.yan?.i === "chan") this.yanHeal(p, real * p.yan.v / 100);   // ยันต์จันทร์เพ็ญ: ดูดเลือดจากดาเมจสกิล
    if (landed) this.gcLeech(p, real);   // การ์ดกาชา: ดูดเลือด
    this.broadcast({ t: "hit", src, dst: m.id, dmg, crit, hp: m.hp, miss, ...(this.planHitCtx ? { skill: true as const } : {}), ...elementFields(el, em.advantage), ...(landed && plan.combo ? { comboPoint: true as const } : {}), ...(dot ? { tick: true as const } : {}) });   // src = ผีที่เรียก (ดาเมจคิดจากเจ้าของ)
    after?.();
    if (landed && !dot && src === p.id && m.hp > 0 && def.bossFight && cheb(p.x, p.y, m.x, m.y) <= 2) this.bossReflect(p, m, dmg, now);   // เกราะเกล็ดเพชร: สกิลที่เรียนระยะประชิดโดนสะท้อนด้วย (ผีที่เรียก/พิษไม่สะท้อน)
    return { dmg, miss };
  }

  /** บัฟ: ตัวเอง หรือ ตัวเอง + เพื่อนปาตี้ในรัศมี (ตาม target ของสกิล) · ค่าจาก effects ตามระดับของ "ผู้ร่าย" ณ ตอนร่าย */
  private castBuff(p: Player, d: LearnableSkill, lv: number, now: number, spend: () => void): boolean {
    const pkK = this.pkHealZone() ? pkClassOf(p.cls).buff ?? 1 : 1;   // ช่อง PK: ฤๅษีบัฟแรงขึ้น (PK_CLASS.buff · ฮีลไม่คูณ ใช้ PK_HEAL)
    const mods0 = modsAt(d, lv), mods = pkK === 1 ? mods0 : (Object.fromEntries(Object.entries(mods0).map(([k, v]) => [k, typeof v === "number" && v > 0 ? Math.round(v * pkK) : v])) as typeof mods0);
    const ms = durationMsAt(d, lv), spirit = effectAt(d, "spiritPct", lv) ?? 0, pulse = effectAt(d, "pulseHealPct", lv) ?? 0;
    const summonBuff = SUMMON_BONUS_STATS.some((k) => (effectAt(d, k, lv) ?? 0) > 0);   // บัฟผี (หมอผี): ไม่มีตัวปรับค่าพลัง แต่มีค่าผี → ติดสถานะไว้ให้ summonBonusOf อ่าน
    if (ms <= 0 || (modsEmpty(mods) && spirit <= 0 && pulse <= 0 && !summonBuff)) return false;
    spend();
    this.broadcast({ t: "cast", src: p.id, skill: d.id, name: d.name, lv, ...(p.lastCdMs !== undefined ? { cd: p.lastCdMs } : {}) });
    if (spirit > 0) { this.startSpirit(p, d, spirit, ms, now, lv); this.send(p, { t: "stats", self: this.stats(p) }); return true; }
    if (pulse > 0) { this.startPulse(p, d, pulse, ms, now); this.send(p, { t: "stats", self: this.stats(p) }); return true; }
    for (const q of d.target === "party" ? this.partyNear(p, d.radius ?? 0) : [p]) this.applyFx(q, { kind: d.id, src: p.id, durationMs: ms, mods }, now);
    this.send(p, { t: "stats", self: this.stats(p) });
    return true;
  }

  /** ยิงฮิตที่เหลือของสกิลตีหลายครั้ง: เจ้าของสลบ/ออก หรือมอนตาย = เลิก · ฮิตสุดท้ายแล้วมึนถ้าโดนอย่างน้อยหนึ่งครั้ง (เหมือนเดิม) */
  /** ท่าตามเฟรม (SKILL_SEQ): ดาเมจลงตามเวลาของแต่ละเฟรมต่อเป้าหมาย · ตัวอื่นคูณ othersMul · เป้าตาย/ผู้ร่ายสลบหรือออก = ข้ามฮิตนั้น */
  private startSeq(p: Player, d: LearnableSkill, lv: number, total: number, ids: string[], now: number, magic = false) {
    const cfg = SKILL_SEQ[d.id];
    if (!cfg) return;
    const stunMs = stunMsAt(d, lv), secMs = Math.round((effectAt(d, "statusSec", lv) ?? 0) * 1000);
    const slowPct = effectAt(d, "slowPct", lv) ?? 0, burnPct = effectAt(d, "burnPct", lv) ?? 0;
    const hit = (ev: SeqEvent, id: string, idx: number, t: number) => {
      if (p.dead || this.players.get(p.id) !== p) return;
      const o = this.mobs.get(id);
      if (!o || !o.alive || o.hp <= 0) return;
      let landed = true;
      if (ev.share > 0) {
        const r = this.strike(p, o, total * ev.share * (idx > 0 ? cfg.othersMul : 1), magic, 1, t, false, ev.share);
        landed = !r.miss;
        if (o.hp === 0) { this.killMob(o, p, t); return; }
        this.provoke(o, p, t);
      }
      if (ev.stun && stunMs > 0) this.applyFx(o, { kind: "stun", src: p.id, durationMs: stunMs, by: p.id }, t);
      if (ev.status && landed && secMs > 0) {
        if (burnPct > 0) this.applyFx(o, { kind: "poison", src: p.id, durationMs: secMs, power: Math.max(1, Math.round(this.atkOf(p) * burnPct / 100)), by: p.id }, t);
        if (slowPct > 0) this.applyFx(o, { kind: "slow", src: p.id, durationMs: secMs, power: slowPct, by: p.id }, t);
      }
    };
    const pm = ids.length ? this.mobs.get(ids[0]) : undefined, sgn = pm && pm.x < p.x ? -1 : 1;   // ทิศหน้าของผู้ร่าย (ซ้าย/ขวา) = ทางที่เป้าหลักอยู่
    for (const ev of cfg.events) {
      ids.forEach((id, idx) => {
        if (ev.to === "primary" && idx > 0) return;
        const relPx = ev.dist ? ((this.mobs.get(id)?.x ?? p.x) - p.x) * sgn * 32 - ev.dist.x0 : 0, fwdPx = ev.dist?.abs ? Math.abs(relPx) : Math.max(0, relPx);
        const at = now + ev.at + (ev.perCount ?? 0) * Math.min(6, ids.length) + (ev.perIdx ?? 0) * idx + (idx > 0 ? (ev.otherDelay ?? 0) + (ev.stagger ?? 0) * (idx - 1) : 0) + (ev.dist ? Math.round(fwdPx / ev.dist.pxPerSec * 1000) : 0);
        this.windups.push({ at, run: (t) => hit(ev, id, idx, t) });
      });
    }
  }

  /** ลมปราณพงไพร (ฤๅษี V2): สถานะบัฟที่ผู้ร่าย + คลื่นฮีลทุก SPIRIT_TIMING.gap ms (เริ่ม first) ฟื้นตัวเองและเพื่อนปาร์ตี้ในวง (radius ของสกิล) = MATK × pct · ร่ายซ้ำ = เริ่มรอบใหม่ รอบเก่าเลิก */
  private startPulse(p: Player, d: LearnableSkill, pct: number, ms: number, now: number) {
    this.applyFx(p, { kind: d.id, src: p.id, durationMs: ms, power: pct }, now);
    const gen = (this.spiritGen.get(p.id) ?? 0) + 1;
    this.spiritGen.set(p.id, gen);
    const tm = SPIRIT_TIMING[d.id] ?? { first: 800, gap: 1000, range: 0 };
    const gap = this.pkHealZone() ? tm.gap * PK_HEAL.pulseGapMul : tm.gap;   // ช่อง PK: คลื่นฮีลห่างขึ้น
    for (let at = tm.first; at < ms; at += gap) {
      this.windups.push({ at: now + at, run: (t) => {
        if (p.dead || this.players.get(p.id) !== p || this.spiritGen.get(p.id) !== gen) return;
        const hm = classHealMatk(p.der, p.cls), amount = healAmount(hm.matkMin, hm.matkMax, pct, (this.modsFor(p, t)?.healGivenPct ?? 0) + (p.gcFx?.healGiven ?? 0)), pk = this.pkHealZone();
        for (const q of this.partyNear(p, d.radius ?? 0)) {
          if (q.dead) continue;
          const a2 = Math.round(amount * this.healInMul(q) * (q !== p ? 1 + (p.amu?.partyHeal ?? 0) / 100 : 1)), h = Math.min(a2, pk ? Math.ceil((q.maxHp * PK_HEAL.pulseCapPct) / 100) : a2, q.maxHp - q.hp);   // ช่อง PK: ต่อคลื่นไม่เกิน PK_HEAL.pulseCapPct%
          if (h <= 0) continue;
          q.hp += h;
          this.broadcast({ t: "heal", id: q.id, amount: h });
          this.send(q, { t: "stats", self: this.stats(q) });
        }
      } });
    }
  }

  /** ดาบวิญญาณคู่: สถานะบัฟ + ฟันซ้ำทุก SPIRIT_GAP_MS (เริ่ม SPIRIT_FIRST_MS) ใส่เป้าที่ผู้ใช้กำลังตี (ไม่มี = มอนที่ใกล้สุดในระยะ) · ร่ายซ้ำ = เริ่มรอบใหม่ รอบเก่าเลิก */
  private spiritGen = new Map<string, number>();
  private startSpirit(p: Player, d: LearnableSkill, pct: number, ms: number, now: number, lv = 1) {
    const magic = isMagicClass(p.cls), steal = effectAt(d, "lifestealPct", lv) ?? 0;   // หมอผี (ผียักษ์ดูดเลือด): กัดเป็นเวท + ดูดเลือดให้เจ้าของทุกครั้งที่กัด
    this.applyFx(p, { kind: d.id, src: p.id, durationMs: ms, power: pct }, now);
    const gen = (this.spiritGen.get(p.id) ?? 0) + 1;
    this.spiritGen.set(p.id, gen);
    const tm = SPIRIT_TIMING[d.id] ?? { first: 800, gap: 1100, range: 7 };
    const hits = Math.max(1, tm.hits ?? 1);
    for (let at0 = tm.first; at0 < ms; at0 += tm.gap) for (let j = 0; j < hits; j++) {
      const at = at0 + j * (tm.hitGap ?? 0);
      this.windups.push({ at: now + at, run: (t) => {
        if (p.dead || this.players.get(p.id) !== p || this.spiritGen.get(p.id) !== gen) return;
        let o = p.target ? this.mobs.get(p.target) : undefined;
        if (!o || !o.alive || o.hp <= 0 || cheb(p.x, p.y, o.x, o.y) > tm.range) {
          o = undefined;
          let best = Infinity;
          for (const c of this.mobs.values()) {
            if (!c.alive || c.hp <= 0) continue;
            const dd = cheb(p.x, p.y, c.x, c.y);
            if (dd <= tm.range && dd < best) { best = dd; o = c; }
          }
        }
        if (!o) return;
        const tag = d.id.startsWith("shaman_");   // ผียักษ์ (หมอผี): ติด skill:true ให้ client ขึ้นตัวเลขตอนกัดทันที · เดิมไปเข้าคิวท่าตีปกติ ตัวเลขดาเมจขึ้นช้า/ไม่ขึ้น เห็นแต่เลือดดูดคืน (ผู้เล่นแจ้ง 2026-10-30)
        if (tag) this.planHitCtx = true;
        let r: { dmg: number; miss: boolean };
        try { r = this.strike(p, o, pct / hits, magic, 1, t); } finally { if (tag) this.planHitCtx = false; }   // หลายฮิตต่อรอบ (กำปั้นอสุรา 6 ลูก) = แบ่งดาเมจรอบนั้นเท่ากัน
        if (steal > 0 && r.dmg > 0 && !p.dead) { const h = Math.min(Math.round(this.realDmg(o, r.dmg, t) * steal / 100), p.maxHp - p.hp); if (h > 0) { p.hp += h; this.broadcast({ t: "heal", id: p.id, amount: h }); } }   // ดูดเลือดตามดาเมจที่บอสรับจริง
        if (o.hp === 0) this.killMob(o, p, t); else this.provoke(o, p, t);
      } });
    }
  }

  /** หมัดรัวชิ่ง (SKILL_CHAIN): คิวหมัดทีละหมัด ถึงเวลาแล้วตรวจเป้า ณ ตอนนั้น (ตัวเดิมตายแล้ว = ชิ่งไปตัวที่ใกล้สุดที่ยังอยู่) */
  private startChain(p: Player, first: Mob, pct: number, magic: boolean, cfg: (typeof SKILL_CHAIN)[string], now: number) {
    const st = { cur: first.id, used: new Set([first.id]), x: first.x, y: first.y };
    const bigShare = cfg.bigAtMs !== undefined ? (cfg.bigShare ?? 0) : 0;
    const per = pct * (1 - bigShare) / cfg.jabs;
    const total = cfg.jabs + (bigShare > 0 ? 1 : 0);
    for (let i = 0; i < total; i++) {
      const isBig = i === cfg.jabs;
      this.windups.push({ at: now + (isBig ? cfg.bigAtMs! : cfg.startMs + i * cfg.gapMs), run: (t) => {
        if (p.dead || this.players.get(p.id) !== p) return;
        let o = this.mobs.get(st.cur);
        if (!o || !o.alive || o.hp <= 0) {
          o = undefined;
          if (st.used.size < cfg.maxTargets) {
            let best = Infinity;
            for (const c of this.mobs.values()) {
              if (!c.alive || c.hp <= 0 || st.used.has(c.id)) continue;
              const dd = Math.max(Math.abs(c.x - st.x), Math.abs(c.y - st.y));
              if (dd <= cfg.radius && dd < best) { best = dd; o = c; }
            }
          }
          if (!o) return;
          st.cur = o.id; st.used.add(o.id);
        }
        st.x = o.x; st.y = o.y;
        // DEF คงที่หักตามส่วนแบ่งของหมัดนั้น (หมัดรัว 12 หมัด + หมัดใหญ่ รวมกันหัก DEF เท่ากับตีครั้งเดียว) — เดิมหักเต็มทุกหมัด ดาเมจเหลือ 1 1 1 … เกือบทุกหมัด
        this.strike(p, o, isBig ? pct * bigShare : per, magic, 1, t, false, isBig ? bigShare : (1 - bigShare) / cfg.jabs);
        if (o.hp === 0) this.killMob(o, p, t); else this.provoke(o, p, t);
      } });
    }
  }

  /** ยิงรัวสุ่มเป้า (SKILL_SPRAY): นัดแรกเป้าที่กด นัดต่อ ๆ ไปสุ่มมอนที่ยังอยู่ในระยะยิง (วัดจากตัวผู้ยิง ณ ตอนยิง) */
  private startSpray(p: Player, first: Mob, pctTotal: number, magic: boolean, cfg: (typeof SKILL_SPRAY)[string], reach: number, now: number) {
    const fire = (o: Mob, pct: number, t: number) => {
      this.strike(p, o, pct, magic, 1, t, false, pctTotal > 0 ? pct / pctTotal : 1);
      if (o.hp === 0) this.killMob(o, p, t); else this.provoke(o, p, t);
    };
    const per = pctTotal * (1 - cfg.bigShare) / cfg.shots, big = pctTotal * cfg.bigShare;
    const ok = () => !p.dead && this.players.get(p.id) === p;
    const st = { cur: first.id };   // เป้าปัจจุบัน: ยิงเป้าที่กดจนตาย แล้วเล็งตัวที่ใกล้ผู้ยิงที่สุด (ไม่สุ่ม)
    const aim = (): Mob | null => {
      const c = this.mobs.get(st.cur);
      if (c && c.alive && c.hp > 0) return c;
      let best: Mob | null = null, bd = Infinity;
      for (const m of this.mobs.values()) {
        if (!m.alive || m.hp <= 0) continue;
        const d = Math.max(Math.abs(m.x - p.x), Math.abs(m.y - p.y));
        if (d <= reach && (d < bd || (d === bd && best && m.id < best.id))) { bd = d; best = m; }
      }
      if (best) st.cur = best.id;
      return best;
    };
    for (let i = 0; i < cfg.shots; i++) {
      this.windups.push({ at: now + cfg.startMs + i * cfg.gapMs, run: (t) => { if (!ok()) return; const o = aim(); if (o) fire(o, per, t); } });
    }
    this.windups.push({ at: now + cfg.bigMs, run: (t) => { if (!ok()) return; const o = aim(); if (o) fire(o, big, t); } });   // นัดใหญ่ปิดท้ายลงเป้าปัจจุบัน
  }

  /** พุ่งแล้วระเบิด (SKILL_LUNGE): ตีมอนที่พุ่งผ่านตามจังหวะ แล้วระเบิดเป็นวงที่ปลายทาง (เลือกเป้า ณ ตอนนั้น ตัวที่ตายแล้วไม่ถูกตี) */
  private startLunge(p: Player, target: Mob | null, pct: number, magic: boolean, cfg: (typeof SKILL_LUNGE)[string], radius: number, max: number, now: number) {
    // ทิศพุ่ง: ไปทางเป้าที่กด · ไม่มีเป้า = ไปทางมอนที่ใกล้สุดในระยะวง · ไม่มีเลย = ทิศขวา
    let aim: { x: number; y: number } | null = target;
    if (!aim) { let best = Infinity; for (const m of this.mobs.values()) { const dd = Math.max(Math.abs(m.x - p.x), Math.abs(m.y - p.y)); if (m.alive && m.hp > 0 && dd <= radius && dd < best) { best = dd; aim = m; } } }
    const dx = aim ? Math.sign(aim.x - p.x) : 1, dy = aim ? Math.sign(aim.y - p.y) : 0, sx = dx === 0 && dy === 0 ? 1 : dx;
    const path: { x: number; y: number }[] = [];
    for (let k = 1; k <= cfg.dashCells; k++) {
      const c = { x: p.x + sx * k, y: p.y + dy * k };
      if (!this.map.isWalkable(c.x, c.y)) break;
      path.push(c);
    }
    const end = path.length ? path[path.length - 1] : { x: p.x, y: p.y };
    const hitAt = (o: Mob, factor: number, t: number) => {
      this.strike(p, o, pct, magic, factor, t);
      if (o.hp === 0) this.killMob(o, p, t); else this.provoke(o, p, t);
    };
    // ช่วงพุ่ง: มอนที่ตัวผ่านใกล้ช่องไหนก่อน โดนก่อน (เรียงตามช่องที่พุ่งผ่านก่อน)
    const victims: { id: string; k: number }[] = [];
    for (const m of this.mobs.values()) {
      if (!m.alive || m.hp <= 0) continue;
      const k = path.findIndex((c) => Math.max(Math.abs(c.x - m.x), Math.abs(c.y - m.y)) <= cfg.dashReach);
      if (k >= 0) victims.push({ id: m.id, k });
    }
    victims.sort((a, b) => a.k - b.k).slice(0, max).forEach((v) => {
      const at = now + cfg.dashStartMs + (cfg.dashEndMs - cfg.dashStartMs) * ((v.k + 1) / Math.max(1, path.length));
      this.windups.push({ at, run: (t) => {
        if (p.dead || this.players.get(p.id) !== p) return;
        const o = this.mobs.get(v.id);
        if (o && o.alive && o.hp > 0) hitAt(o, cfg.dashShare, t);
      } });
    });
    // ระเบิดปลายทาง
    this.windups.push({ at: now + cfg.blastMs, run: (t) => {
      if (p.dead || this.players.get(p.id) !== p) return;
      for (const id of pickAoe(end, this.aliveMobPos(), radius, max)) { const o = this.mobs.get(id); if (o && o.alive && o.hp > 0) hitAt(o, 1, t); }
    } });
  }

  /** ฝนกระสุน (SKILL_RAIN): ทีละนัด ถึงพื้นตามเวลา ตีมอนที่ยังอยู่ในวงรอบจุดที่กด */
  private startRain(p: Player, center: { x: number; y: number }, pct: number, magic: boolean, shots: number, cfg: (typeof SKILL_RAIN)[string], radius: number, max: number, now: number) {
    for (let i = 0; i < shots; i++) {
      this.windups.push({ at: now + cfg.flightMs + i * cfg.gapMs, run: (t) => {
        if (p.dead || this.players.get(p.id) !== p) return;
        for (const id of pickAoe(center, this.aliveMobPos(), radius, max)) {
          const o = this.mobs.get(id);
          if (!o || !o.alive || o.hp <= 0) continue;
          this.strike(p, o, pct, magic, 1, t);
          if (o.hp === 0) this.killMob(o, p, t); else this.provoke(o, p, t);
        }
      } });
    }
  }

  /** พุ่งผ่านเป็นเส้นตรง (SKILL_DASH_LINE): ย้ายผู้เล่นไปปลายเส้น + มอนบนเส้นโดนทันทีตอนผ่านช่องนั้น */
  private startDashLine(p: Player, target: Mob | null, pct: number, magic: boolean, cfg: (typeof SKILL_DASH_LINE)[string], radius: number, max: number, now: number) {
    let aim: { x: number; y: number } | null = target;
    if (!aim) { let best = Infinity; for (const m of this.mobs.values()) { const dd = Math.max(Math.abs(m.x - p.x), Math.abs(m.y - p.y)); if (m.alive && m.hp > 0 && dd <= radius && dd < best) { best = dd; aim = m; } } }
    const dx = aim ? Math.sign(aim.x - p.x) : 1, dy = aim ? Math.sign(aim.y - p.y) : 0, sx = dx === 0 && dy === 0 ? 1 : dx;
    const from = { x: p.x, y: p.y };
    const cells = lineCells(from, { x: from.x + sx * 10, y: from.y + dy * 10 }, cfg.length, (x, y) => this.map.isWalkable(x, y));
    const occupied = (c: { x: number; y: number }) => { for (const m of this.mobs.values()) if (m.alive && m.hp > 0 && m.x === c.x && m.y === c.y) return true; return false; };
    // มอนบนเส้น เรียงตามช่องที่ผ่าน (ใกล้ → ไกล) ตัดที่ max
    const victims: { id: string; i: number }[] = [];
    for (const m of this.mobs.values()) {
      if (!m.alive || m.hp <= 0) continue;
      const i = cells.findIndex((c) => c.x === m.x && c.y === m.y);
      if (i >= 0) victims.push({ id: m.id, i });
    }
    victims.sort((a, b) => a.i - b.i).slice(0, max).forEach((v) => {
      const at = cfg.waveStartMs !== undefined ? now + Math.max(cfg.waveStartMs, cfg.waveStartMs + ((v.i + 1) * 32 - (cfg.waveOffsetPx ?? 0)) / ((cfg.waveSpeed ?? 560) / 1000)) : now + (v.i + 1) * STAB_STEP_MS;   // คลื่นฟันวิ่งตรง: ถึงช่องที่ k เมื่อ waveStart + (k×32 − offset) ÷ ความเร็ว
      this.windups.push({ at, run: (t) => {
        if (p.dead || this.players.get(p.id) !== p) return;
        const o = this.mobs.get(v.id);
        if (!o || !o.alive || o.hp <= 0) return;
        this.strike(p, o, pct, magic, 1, t);
        if (o.hp === 0) this.killMob(o, p, t); else this.provoke(o, p, t);
      } });
    });
    if (cfg.noMove) return;   // ผู้ใช้ไม่ขยับ (ภาพคลื่นฟันพุ่งออกจากตัว)
    // ปลายทางพุ่ง = ช่องไกลสุดที่ไม่มีมอนยืน
    let end = -1;
    for (let i = cells.length - 1; i >= 0; i--) if (!occupied(cells[i])) { end = i; break; }
    if (end >= 0) {
      p.x = cells[end].x; p.y = cells[end].y; p.path = []; p.chaseKey = null;
      this.broadcast({ t: "move", id: p.id, from, path: cells.slice(0, end + 1), moveMs: STAB_STEP_MS });
    }
  }

  /** พุ่งแทงตีตามทาง (SKILL_STAB_PASS): มอนใกล้เส้นทางโดนตอนผ่าน · เป้าโดนตอนถึง */
  private startStabPass(p: Player, target: Mob, pct: number, magic: boolean, path: { x: number; y: number }[], cfg: (typeof SKILL_STAB_PASS)[string], now: number) {
    const fire = (o: Mob, pc: number, t: number) => {
      this.strike(p, o, pc, magic, 1, t);
      if (o.hp === 0) this.killMob(o, p, t); else this.provoke(o, p, t);
    };
    const guard = (id: string, pc: number, t: number) => {
      if (p.dead || this.players.get(p.id) !== p) return;
      const o = this.mobs.get(id);
      if (o && o.alive && o.hp > 0) fire(o, pc, t);
    };
    // เวลาที่ผ่านช่องที่ i (0-based): แบบเดิม = ช่องละ STAB_STEP_MS · แบบเอฟเฟกต์ (passStartMs..passEndMs) = เฉลี่ยตลอดช่วงพุ่ง
    const passAt = (i: number) => cfg.passStartMs !== undefined && cfg.passEndMs !== undefined ? now + cfg.passStartMs + (cfg.passEndMs - cfg.passStartMs) * ((i + 1) / Math.max(1, path.length)) : now + (i + 1) * STAB_STEP_MS;
    for (const m of this.mobs.values()) {
      if (m.id === target.id || !m.alive || m.hp <= 0) continue;
      const i = path.findIndex((c) => Math.max(Math.abs(c.x - m.x), Math.abs(c.y - m.y)) <= cfg.reach);
      if (i >= 0) this.windups.push({ at: passAt(i), run: (t) => guard(m.id, pct, t) });
    }
    if (cfg.slashes) {   // เป้า: ฟัน slashes ครั้งตามเอฟเฟกต์ (แบ่ง slashShare) แล้วระเบิดที่ detMs (ที่เหลือ)
      const share = cfg.slashShare ?? 0.6;
      for (let i = 0; i < cfg.slashes; i++) this.windups.push({ at: now + (cfg.slashStartMs ?? 0) + i * (cfg.slashGapMs ?? 0), run: (t) => guard(target.id, pct * share / cfg.slashes!, t) });
      this.windups.push({ at: now + (cfg.detMs ?? 0), run: (t) => guard(target.id, pct * (1 - share), t) });
      return;
    }
    if (!path.length) { fire(target, pct, now); return; }
    this.windups.push({ at: now + path.length * STAB_STEP_MS, run: (t) => guard(target.id, pct, t) });
  }

  /** จันทร์เสี้ยวเพลิง (SKILL_KICK3): คลื่น 3 ลูกถึงเป้าตามเวลาที่คิดจากระยะ · ฮิตสุดท้ายติดมึน */
  /**
   * คลื่นเตะ (SKILL_KICK3) · ผู้ใช้สั่ง 2026-10-19: คลื่นผ่านตัวไหนโดนตัวนั้นด้วย (มอนบนเส้นผู้เตะ→เป้า ยาว KICK_WAVE_CELLS ช่อง ทั้งก่อนและหลังเป้า ≤ PASS_HIT_MAX ตัว ดาเมจเท่าเป้า)
   * เป้าตายก่อนคลื่นลูกถัดไปถึง = ลูกนั้นไปหามอนที่ยังมีชีวิตใกล้ผู้เตะที่สุดในระยะสกิล (reach) · ไม่มีเลย = ลูกนั้นหาย · มึนติดเฉพาะเป้าหลักของลูกสุดท้าย
   */
  private startKick3(p: Player, target: Mob, pctTotal: number, magic: boolean, cfg: (typeof SKILL_KICK3)[string], stunMs: number, now: number, reach = 1) {
    const targetPx = Math.max(cfg.minTargetPx, Math.abs(target.x - p.x) * 32);
    const st = { cur: target.id };
    const aim = (): Mob | null => {
      const c = this.mobs.get(st.cur);
      if (c && c.alive && c.hp > 0) return c;
      const n = this.nearestAliveMob(p, reach);
      if (n) st.cur = n.id;
      return n;
    };
    const walkable = (x: number, y: number) => this.map.isWalkable(x, y);
    for (let i = 0; i < cfg.launchMs.length; i++) {
      const at = now + Math.round(cfg.launchMs[i] + 1000 * (targetPx + 32 - cfg.kt[i]) / cfg.speed[i]);
      const last = i === cfg.launchMs.length - 1;
      this.windups.push({ at, run: (t) => {
        if (p.dead || this.players.get(p.id) !== p) return;
        const o = aim();
        if (!o) return;
        const pass = pickLine({ x: p.x, y: p.y }, { x: o.x, y: o.y }, this.aliveMobPos(), PASS_HIT_MAX + 1, walkable, Math.max(KICK_WAVE_CELLS, cheb(p.x, p.y, o.x, o.y))).filter((id) => id !== o.id).slice(0, PASS_HIT_MAX);   // คลื่นวิ่งต่อผ่านเป้าไปจนสุดระยะคลื่น
        for (const id of pass) {   // ตัวที่คลื่นผ่าน (ระหว่างผู้เตะกับเป้า)
          const q = this.mobs.get(id);
          if (!q || !q.alive || q.hp <= 0) continue;
          this.strike(p, q, pctTotal * cfg.shares[i], magic, 1, t);
          if (q.hp === 0) this.killMob(q, p, t); else this.provoke(q, p, t);
        }
        const r = this.strike(p, o, pctTotal * cfg.shares[i], magic, 1, t);
        if (o.hp === 0) { this.killMob(o, p, t); return; }
        if (last && !r.miss && stunMs > 0) this.applyFx(o, { kind: "stun", src: p.id, durationMs: stunMs, by: p.id }, t);
        this.provoke(o, p, t);
      } });
    }
  }
  /** มอนที่ยังมีชีวิตใกล้ผู้เล่นที่สุดในระยะ reach ช่อง (เท่ากัน = id น้อยกว่า) */
  private nearestAliveMob(p: Player, reach: number): Mob | null {
    let best: Mob | null = null, bd = Infinity;
    for (const m of this.mobs.values()) {
      if (!m.alive || m.hp <= 0) continue;
      const d = cheb(m.x, m.y, p.x, p.y);
      if (d <= reach && (d < bd || (d === bd && best && m.id < best.id))) { bd = d; best = m; }
    }
    return best;
  }
  /** สกิลพุ่ง (SKILL_BLINK) ที่ตีเป้าเดียว: มอนที่อยู่ใกล้ทางพุ่ง (ห่าง ≤ DASH_PASS_REACH ช่อง จากช่องที่ผ่าน) โดนด้วย ≤ PASS_HIT_MAX ตัว (ผู้ใช้สั่ง 2026-10-19) */
  private dashPassIds(from: { x: number; y: number }, to: { x: number; y: number }, skip: string): string[] {
    const cells = [from, ...lineCells(from, to, cheb(from.x, from.y, to.x, to.y))];
    const out: { id: string; d: number }[] = [];
    for (const m of this.mobs.values()) {
      if (m.id === skip || !m.alive || m.hp <= 0) continue;
      if (cells.some((c) => cheb(c.x, c.y, m.x, m.y) <= DASH_PASS_REACH)) out.push({ id: m.id, d: cheb(from.x, from.y, m.x, m.y) });
    }
    return out.sort((a, b) => a.d - b.d || (a.id < b.id ? -1 : 1)).slice(0, PASS_HIT_MAX).map((e) => e.id);
  }

  /** ลำแสงธรรม (SKILL_ORB): ลูกเล็กทีละลูกใส่เป้า แล้วลูกใหญ่ + ระเบิดเล็กรอบเป้า */
  private startOrb(p: Player, target: Mob, pctTotal: number, magic: boolean, cfg: (typeof SKILL_ORB)[string], now: number) {
    const per = pctTotal * cfg.orbShare / cfg.orbs, big = pctTotal * (1 - cfg.orbShare);
    const at = { x: target.x, y: target.y };
    const fire = (o: Mob, pct: number, t: number) => {
      this.strike(p, o, pct, magic, 1, t);
      if (o.hp === 0) this.killMob(o, p, t); else this.provoke(o, p, t);
    };
    const ok = () => !p.dead && this.players.get(p.id) === p;
    for (let i = 0; i < cfg.orbs; i++) {
      this.windups.push({ at: now + cfg.firstMs + i * cfg.gapMs, run: (t) => {
        if (!ok()) return;
        const o = this.mobs.get(target.id);
        if (o && o.alive && o.hp > 0) { at.x = o.x; at.y = o.y; fire(o, per, t); }
      } });
    }
    this.windups.push({ at: now + cfg.bigMs, run: (t) => {
      if (!ok()) return;
      const o = this.mobs.get(target.id);
      if (o && o.alive && o.hp > 0) { at.x = o.x; at.y = o.y; fire(o, big, t); }
      const near: Mob[] = [];
      for (const c of this.mobs.values()) if (c.id !== target.id && c.alive && c.hp > 0 && Math.max(Math.abs(c.x - at.x), Math.abs(c.y - at.y)) <= cfg.splashRadius) near.push(c);
      near.sort((a, b) => (Math.abs(a.x - at.x) + Math.abs(a.y - at.y)) - (Math.abs(b.x - at.x) + Math.abs(b.y - at.y)) || (a.id < b.id ? -1 : 1));
      for (const c of near.slice(0, cfg.maxSplash)) if (c.alive && c.hp > 0) fire(c, big * cfg.splashPct, t);
    } });
  }

  /** มณฑลแสง (SKILL_BURST): แสงลงถึงพื้นแล้วตีทุกตัวในวงพร้อมกัน ดาเมจเท่ากัน */
  private startBurst(p: Player, center: { x: number; y: number }, pct: number, magic: boolean, radius: number, landMs: number, now: number) {
    this.windups.push({ at: now + landMs, run: (t) => {
      if (p.dead || this.players.get(p.id) !== p) return;
      for (const id of pickAoe(center, this.aliveMobPos(), radius, 9999)) {
        const o = this.mobs.get(id);
        if (!o || !o.alive || o.hp <= 0) continue;
        this.strike(p, o, pct, magic, 1, t);
        if (o.hp === 0) this.killMob(o, p, t); else this.provoke(o, p, t);
      }
    } });
  }

  /** tick ละ 100 ms: ดาเมจตามจังหวะเอฟเฟกต์จึงช้าได้ 0–100 ms (เฉลี่ย 50) → เรียกก่อนเวลาครึ่ง tick ให้คลาดเคลื่อนเฉลี่ย 0 (เทสต์เรียก tickWindups ตรง ๆ ด้วยเวลาที่กำหนดเอง ไม่ผ่านค่านี้) */
  private tickWindups(now: number) {
    if (!this.windups.length) return;
    const due = this.windups.filter((w) => w.at <= now);
    if (!due.length) return;
    this.windups = this.windups.filter((w) => w.at > now);
    for (const w of due) w.run(now);
  }

  private tickHitSeries(now: number) {
    if (!this.hitSeries.length) return;
    for (const s of [...this.hitSeries]) {
      const p = this.players.get(s.owner), m = this.mobs.get(s.mob);
      if (!p || p.dead || !m || !m.alive || m.hp <= 0) { this.hitSeries.splice(this.hitSeries.indexOf(s), 1); continue; }
      while (s.left > 0 && now >= s.nextAt && m.alive && m.hp > 0) {
        s.left--; s.nextAt += SKILL_HIT_GAP_MS;
        if (!this.strike(p, m, s.pct, s.magic, s.factor, now).miss) s.landed = true;
      }
      if (m.hp === 0) { this.killMob(m, p, now); this.hitSeries.splice(this.hitSeries.indexOf(s), 1); continue; }
      if (s.left <= 0) {
        if (s.landed && s.stunMs > 0) this.applyFx(m, { kind: "stun", src: p.id, durationMs: s.stunMs, by: p.id }, now);
        this.provoke(m, p, now);
        this.hitSeries.splice(this.hitSeries.indexOf(s), 1);
      }
    }
  }

  /** วงดาเมจที่พื้น: ทุก ZONE_TICK_MS ตีมอนในวง (ไม่เกิน maxTargets) · เจ้าของออก/สลบ = วงหาย */
  private tickZones(now: number) {
    if (!this.zones.length) return;
    for (const z of [...this.zones]) {
      const p = this.players.get(z.owner);
      if (!p || p.dead) { this.zones.splice(this.zones.indexOf(z), 1); continue; }
      while (z.left > 0 && now >= z.nextAt) {
        z.left--; z.nextAt += ZONE_TICK_MS;
        for (const id of pickAoe({ x: z.x, y: z.y }, this.aliveMobPos(), z.r, z.max)) {
          const m = this.mobs.get(id);
          if (!m || !m.alive) continue;
          this.strike(p, m, skillById(z.skill)?.path ? z.pct * (1 + (p.pathSt?.bonus.dotPct ?? 0) / 100) : z.pct, z.magic, 1, now, true);   // วงสาย: พิษ/ดาเมจต่อเนื่องแรงขึ้นตามโบนัส dotPct
          if (m.hp === 0) this.killMob(m, p, now); else this.provoke(m, p, now);
        }
      }
      if (z.left <= 0) this.zones.splice(this.zones.indexOf(z), 1);
    }
  }
}

/** ชื่อสกิลที่เรียน (ส่งไปกับ fx/cast ให้ client แสดง — client ไม่มีตารางสกิลของตัวเอง) */
const skillNameOf = (id: string): string | undefined => skillById(id)?.name ?? (id.startsWith("yan_") ? YAN_BY_ID.get(id.slice(4))?.name : undefined);   // บัฟจากยันต์ (yan_<id>)
const skillIconOf = (id: string): string | undefined => skillById(id)?.iconId || undefined;
const invList = (inv: Map<string, number>): InvItem[] =>
  [...inv].filter(([, count]) => count > 0).map(([item, count]) => ({ item, count }));
