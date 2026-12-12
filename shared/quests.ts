// NPC และเควส อ่านจาก shared/data/npcs.json + quests.json (ตำแหน่ง NPC มาจาก layout แมพ: npcs ใน shared/data/maps)
// ใช้ร่วมกัน: server ตัดสินทุกอย่าง (รับเควส นับมอน ส่งเควส ให้รางวัล) client ใช้แสดงผล (! ? เหนือหัว, รายการเควส)
import { parseCbt } from "./cbtEvent";
import NPC_DATA from "./data/npcs.json";
import QUEST_DATA from "./data/quests.json";
import QUEST_DATA_TN from "./data/quests_thungna.json";   // เควส thung-na (ร่าง enabled:false จนกว่าผู้ใช้อนุมัติรางวัล)
import QUEST_DATA_MAPS from "./data/quests_maps.json";   // เควสประจำแมพ Lv.12–100 (tools/gen_map_quests.ts · ผู้ใช้สั่ง 2026-10-30)
import { MOB_ID, MAPS } from "./map";
import { ITEMS } from "./items";
import { expToNext, MAX_LEVEL } from "./game";
import { QUEST_LEVEL_REWARD_ENABLED, QUEST_LEVEL_REWARD_SLACK, QUEST_SYSTEM_ENABLED } from "./questRewardConfig";
import { parseTower, type TowerState } from "./tower";
import { parseDungeon, type DungeonState } from "./dungeon";
import { parseDgStats, type DgStats } from "./dungeonStats";
import { parseLocks } from "./itemLock";
import { parseDaily, parseDailies, parseDailyChest, type DailyBossState, type DailyChestState, type DailyCounter, type DailyKind } from "./dailyQuest";
import { parseHw, type HwState } from "./halloween";
import { parseLoy, type LoyState } from "./loyEvent";
import { parseAch, type AchState } from "./achievements";
import { parseSpass, type SpassState } from "./siamPass";
import { parsePresets, type PresetState } from "./gearPreset";
import { isSpwColor, isSw2Color } from "./spassWing";

export interface NpcDef {
  id: string;
  name: string;
  sprite: string; // โฟลเดอร์ภาพใน client/public/sprites/ (ยังไม่มีภาพ = ใช้ภาพชั่วคราว)
  quests: string[];
  greeting?: string; // คำพูดตอนไม่มีเควสให้ (แทน "ตอนนี้ยังไม่มีงานให้ช่วย") — NPC ที่ยืนพูดเฉย ๆ
  map: string; // แมพที่ NPC ยืนอยู่ (แมพแรกที่มีตำแหน่งของ NPC นี้)
  x: number; // ช่อง
  y: number;
}

export type QuestType = "talk" | "kill" | "collect";

export interface QuestDef {
  id: string;
  npc: string;       // NPC ที่ให้เควส
  name: string;
  minLevel: number;
  requires: string[];
  type: QuestType;
  target: string;    // talk = id NPC, kill = id มอนในเกม (MOBS), collect = id ไอเท็ม (ITEMS)
  count: number;
  turnIn: string;    // NPC ที่ต้องไปส่ง: talk = เป้าหมาย, อื่น ๆ = คนให้เควส
  text: { offer: string; progress: string; done: string };
  reward: { exp: number; money: number; items: { item: string; count: number }[]; /** ทอง (characters.gold) — ตอนนี้ใช้เฉพาะเควสประจำวันเสมือน */ gold?: number };
  /** "popup" = ทำครบแล้วกดรับรางวัลได้ทุกที่ (ไม่ต้องอยู่ใกล้ NPC) · ไม่ตั้ง = ต้องส่งที่ NPC เหมือนเดิม */
  claim?: "popup";
  // ---- ระบบเควสเด้งเอง (shared/questAuto.ts) ----
  /** เปิดใช้ (false = เควสมีในข้อมูลแต่ไม่เสนอ/รับ/ส่งไม่ได้ เช่น ร่างที่รออนุมัติรางวัล) */
  enabled: boolean;
  /** server เสนอเควสให้เองเมื่อเข้าเงื่อนไข (เลเวล/แมพ/เควสก่อนหน้า) โดยไม่ต้องไปหา NPC */
  autoOffer: boolean;
  /** ต้องคุยกับ NPC จริง (เควสเนื้อเรื่อง) */
  needNpc: boolean;
  /** รับรางวัลจากที่ไหนก็ได้ (ไม่ต้องอยู่ใกล้ NPC) */
  claimRemote: boolean;
  /** เงื่อนไขเสนอ: เฉพาะแมพนี้ / เลเวลต่ำสุด */
  offerWhen?: { map?: string; minLevel?: number };
  /** (สงวนไว้ ยังไม่มีระบบข้ามเควส) */
  skippable: boolean;
  /** true = ข้อมูลร่าง (ข้อความ/รางวัลรออนุมัติ) */
  draft?: boolean;
  /** หมวดในสมุดเควสต์ (ไม่ระบุ = main = เควสหลัก) */
  category?: "main" | "side" | "daily" | "event";
  /** true = เมื่อส่งเควสก่อนหน้าในสาย (requires) แล้ว เควสนี้ถูกรับให้ทันที (เลเวลต้องถึง) · ไม่ตั้ง = เสนอที่ NPC เหมือนเดิม */
  autoAccept?: boolean;
  /** รางวัลแบบเลเวล: สัดส่วนของ expToNext (ไม่ตั้ง = 1 เลเวลเต็ม · เควสแมพ Lv.12–100 = 0.5 ผู้ใช้สั่ง 2026-10-30) */
  levelFrac?: number;
}

/** ข้อมูลเควสใช้ชื่อแบบ layout/ภาพ (rice-crab, red-crab-claw) → แปลงเป็น id ในเกม */
const itemId = (s: string) => s.replace(/-/g, "_");

export const NPCS: Record<string, NpcDef> = Object.fromEntries(
  NPC_DATA.flatMap((n) => {
    const m = (n.map && MAPS[n.map]?.npcPos[n.id] ? MAPS[n.map] : undefined) ?? Object.values(MAPS).find((g) => g.npcPos[n.id]);   // แมพที่ระบุใน npcs.json ก่อน (NPC ย้ายแมพ เช่นฤๅษี บ้านปากอ่าว → นครสุวรรณ 2026-11-02) · ไม่มี = แมพแรกที่วาง
    return m ? [[n.id, { id: n.id, name: n.name, sprite: n.sprite, quests: QUEST_SYSTEM_ENABLED ? n.quests : [], map: m.id, ...m.npcPos[n.id] }]] : [];
  }),
);

/** แถวใน quests.json (ตอนนี้ว่าง — เอาเควสออกก่อน ชุดเดิมสำรองที่ docs/archive/quests-removed.json) */
interface RawQuest {
  id: string; npc: string; name: string; minLevel: number; requires: string[]; type: string; target: string; count: number;
  text: { offer: string; progress: string; done: string };
  reward: { exp: number; money: number; items: { id: string; count: number }[] };
  claim?: string;
  autoAccept?: boolean;
  level_frac?: number;
  // ฟิลด์ระบบเควสเด้งเอง (ไม่ใส่ = ค่าของเควสเดิม: need_npc=true auto_offer=false enabled=true)
  category?: string;
  enabled?: boolean; auto_offer?: boolean; need_npc?: boolean; claim_remote?: boolean; skippable?: boolean; draft?: boolean;
  offer_when?: { map?: string; min_level?: number }; prerequisite?: string | null;
}

/** ผู้ใช้สั่ง: รับ/ส่งเควสที่ไหนก็ได้ (ไม่ต้องเดินไปหา NPC) — เควสเดิมที่ไม่ใช่เควสคุย (kill/collect) ใช้แบบเด้งเอง: server เสนอเองในแมพของ NPC ที่ให้เควส · รับรางวัลระยะไกล
 *  เควสคุย (talk): รับได้ทุกที่เช่นกัน แต่ต้องไปคุยกับ NPC เป้าหมายจริงถึงจะส่ง (ไม่รับรางวัลระยะไกล) · false = กลับไปแบบเดิมทั้งหมด (ต้องคุย NPC รับ/ส่ง) */
export const QUEST_ANYWHERE = true;

export const QUESTS: Record<string, QuestDef> = Object.fromEntries(
  (QUEST_SYSTEM_ENABLED ? [...(QUEST_DATA as RawQuest[]), ...(QUEST_DATA_TN as RawQuest[]), ...(QUEST_DATA_MAPS as RawQuest[])] : []).map((q) => {
    const type = q.type as QuestType;
    // เควสในไฟล์ใหม่ (มี auto_offer/need_npc/claim_remote) ใช้ค่าตามไฟล์ · เควสเดิมที่ไม่มีฟิลด์ = แบบเดิมทุกอย่าง (ต้องคุย NPC · รับรางวัลระยะไกลตาม claim:"popup")
    const isNew = q.auto_offer !== undefined || q.need_npc !== undefined || q.claim_remote !== undefined || q.offer_when !== undefined;
    const requires = [...(q.requires ?? []), ...(q.prerequisite && !(q.requires ?? []).includes(q.prerequisite) ? [q.prerequisite] : [])];
    const target = type === "kill" ? MOB_ID[q.target] ?? q.target : type === "collect" ? itemId(q.target) : q.target;
    const anywhere = QUEST_ANYWHERE && !isNew;   // เควสเดิมทั้งหมด → รับได้ทุกที่ (kill/collect ส่งได้ทุกที่ด้วย)
    return [q.id, {
      id: q.id, npc: q.npc, name: q.name, minLevel: q.offer_when?.min_level ?? q.minLevel, requires, type, target, count: q.count,
      turnIn: type === "talk" ? q.target : q.npc,
      text: q.text,
      claim: q.claim === "popup" ? "popup" : undefined,
      autoAccept: q.autoAccept === true,
      ...(typeof q.level_frac === "number" && q.level_frac > 0 && q.level_frac < 1 ? { levelFrac: q.level_frac } : {}),
      enabled: q.enabled !== false,
      autoOffer: q.auto_offer ?? anywhere,
      needNpc: q.need_npc ?? (!isNew && !anywhere),
      claimRemote: q.claim_remote ?? ((anywhere && type !== "talk") || (!isNew && q.claim === "popup")),
      offerWhen: q.offer_when ? { map: q.offer_when.map, minLevel: q.offer_when.min_level } : anywhere ? { map: NPCS[q.npc]?.map } : undefined,
      skippable: q.skippable === true,
      draft: q.draft === true ? true : undefined,
      category: q.category === "side" || q.category === "daily" || q.category === "event" ? q.category : undefined,
      reward: {
        exp: q.reward.exp, money: q.reward.money,
        items: q.reward.items.map((i) => ({ item: itemId(i.id), count: i.count })).filter((i) => ITEMS[i.item]),
      },
    } satisfies QuestDef];
  }),
);

/** EXP รางวัลที่ผู้เล่นเลเวล level จะได้จากเควสนี้ (server ใช้ตัดสิน · client ใช้แสดงตัวอย่างเท่านั้น)
 *  สวิตช์เปิด + level <= minLevel + QUEST_LEVEL_REWARD_SLACK + ยังไม่ถึงเลเวลสูงสุด → expToNext(level) (+1 เลเวลพอดี) · นอกนั้น reward.exp เดิม */
export const questExpReward = (q: QuestDef, level: number): number =>
  QUEST_LEVEL_REWARD_ENABLED && level <= q.minLevel + QUEST_LEVEL_REWARD_SLACK && level < MAX_LEVEL ? Math.max(1, Math.round(expToNext(level) * (q.levelFrac ?? 1))) : q.reward.exp;   // levelFrac 0.5 = ครึ่งเลเวล

/** สถานะเควสของผู้เล่น (เก็บใน D1 คอลัมน์ quests เป็น JSON) active = id → จำนวนที่ทำได้ (kill) */
export interface QuestLog {
  active: Record<string, number>;
  done: string[];
  /** id ที่ build นี้ไม่รู้จัก (เควสถูกถอด/เปลี่ยนชื่อ/มาจาก build อื่น): เก็บไว้ให้ save เขียนกลับ ไม่นำไปใช้ — ไม่มี = ไม่ใส่ฟิลด์ */
  unknown?: { active: Record<string, number>; done: string[] };
  /** เควสประจำวันแบบสุ่ม (shared/dailyQuest.ts): ล่าบอส → ม้วนคาถาธาตุ · ไม่มี = ยังไม่เคยออกเควส */
  daily?: DailyBossState;
  /** เควสประจำวันแบบตัวนับ (เก็บของแมพยาก / ล่ามอน / ตีบวก) */
  dailies?: Partial<Record<DailyKind, DailyCounter>>;
  /** ชาเลนจ์รายวัน: หีบแต้มที่รับแล้ววันนี้ (shared/dailyQuest.ts DAILY_CHESTS) */
  dchest?: DailyChestState;
  /** กิจกรรม CBT แจกของตามเลเวล: เลเวลขั้นที่รับแล้ว (shared/cbtEvent.ts) */
  cbt?: number[];
  /** ไอเทมที่ล็อกไว้ (shared/itemLock.ts) · ไม่มี = ยังไม่เคยตั้ง (client ส่งค่าล็อกเดิมในเครื่องมารวมครั้งแรก) */
  locks?: string[];
  /** จำนวนครั้งที่จุติแล้ว 0–5 (shared/rebirthConfig.ts) · ไม่มี = 0 · เลเวลตัน = 250 + 30 × rb */
  rb?: number;
  /** หอคอย 100 ชั้น: รอบที่ใช้วันนี้ + ชั้นสูงสุดที่เคยเคลียร์ (shared/tower.ts) */
  tower?: TowerState;
  /** ดันเจี้ยนถ้ำกระจกมายา: รอบที่ใช้วันนี้ (shared/dungeon.ts) */
  dungeon?: DungeonState;
  /** สถิติเคลียร์ดันเจี้ยน: ครั้ง + เวลาดีที่สุดต่อ ดัน+ระดับ (shared/dungeonStats.ts · เริ่มเก็บ 2026-11-03) */
  dgs?: DgStats;
  /** ตำหนักปู่ร้อยพระ: จำนวนรอบที่เคลียร์ติดกันโดยไม่ได้พระ ต่อระดับ (pity 40 · shared/puroiAmulets.ts) */
  prPity?: Partial<Record<"easy" | "normal" | "hard" | "hell", number>>;
  /** สระอโนดาตต้องสาป: รอบที่ชนะวันนี้ (วันละ 3 · รีเซ็ต 05:00 · shared/anodat.ts) */
  adg?: DungeonState;
  /** พลังรบล่าสุดที่ห้องคิดจากค่าจริง (ไม่มีบัฟชั่วคราว) · อันดับพลังรบ/โปรไฟล์ใช้ค่านี้ (server/src/chat/profileDetail.ts) */
  pw?: number;
  /** บัตร x2 ดรอป: เวลาที่เหลือ (ms · ลดตอนออนไลน์) — ไม่มี = ไม่มีบัตรทำงาน */
  dropMs?: number;
  expPassUntil?: number;   // บัตร x2 EXP รายวัน: หมดเวลาเมื่อไร (epoch ms · นับเวลาจริง · ผู้ใช้สั่ง 2026-11-25)
  debtPaid?: number;   // หนี้เบี้ย (shared/moneyDebt.ts): ยอดที่หักคืนไปแล้วสะสม
  /** ปีกคอสตูมที่เลือกสวม (kind ใน shared/mallConfig.ts WINGS) หรือ "off" = ถอดไว้ · ไม่มี = สวมแบบที่ซื้อไว้แบบแรก */
  wingSel?: string;
  /** ปีก Siam Pass: สีที่เลือกล่าสุด (shared/spassWing.ts) · ใช้ตอนกดสวมจากกระเป๋า */
  spwCol?: string;
  /** ปีกสายน้ำ (Siam Pass ฤดู 2): สีที่เลือกล่าสุด (shared/spassWing.ts SW2_*) */
  sw2Col?: string;
  npSel?: string;   // กรอบชื่อที่เลือก (ร้านทอง) · "off" = ถอด
  /** สกินอาวุธที่เลือกใส่ (kind ใน shared/mallConfig.ts WEAPON_SKINS) หรือ "off" = ถอดไว้ · ไม่มี = ใส่แบบที่ซื้อไว้แบบแรก */
  wskinSel?: string;
  costumeSel?: string;   // สกินชุดที่ใส่อยู่ ("off" = ถอด)
  /** ดวล 1v1: จุดเดิมก่อนเข้าห้องดวล (แมตช์จบ/หลุดแล้วแมตช์จบ = กลับที่นี่) · shared/duelRanked.ts */
  rdBack?: { map: string; x: number; y: number; ch?: number };
  gsBack?: { map: string; x: number; y: number; ch?: number };   // ศึกชิงเมือง: จุดเดิมก่อนเข้าสนาม (จบแมตช์ส่งกลับ)
  /** รุ่นหลอด EXP ที่แปลงแล้ว (2 = หลอดแดนสวรรค์ 2026-12-03 · server/src/MapRoom.ts ตอนเข้าแมพ) */
  expV?: number;
  saddleSel?: string;    // ชุดอานสัตว์ขี่ที่ใส่อยู่ (shared/mountConfig.ts)
  mounted?: boolean;     // ขี่อยู่ตอนออก/วาป = เข้าใหม่ขี่ต่อ
  mountSel?: string;     // สัตว์ขี่ที่เลือก (buffalo/rooster)
  roosterUntil?: number; // ไก่ชนยักษ์เช่าถึงเมื่อไหร่ (ms)
  turtle?: boolean;
  elephant?: boolean;
  elephGift?: boolean;   // ส่งจดหมายแจกช้างเผือกน้อยให้ตัวละครนี้แล้ว (shared/mountConfig.ts ELEPH_GIFT_*)
  anon?: boolean;        // มีปลาอานนท์ (ถาวร · ใช้ไอเทม mount_anon รางวัล Siam Pass ฤดูกาล 2 พรีเมียมขั้น 1)
  monkey?: boolean;      // มีลิงศึก (ถาวร · ยังไม่มีทางได้ ผู้ใช้จะกำหนด)    // มีช้างเผือกน้อย (ถาวร · ยังไม่มีทางได้ ผู้ใช้จะกำหนด)      // มีเต่ายักษ์ศึก (ถาวร · รางวัล Siam Pass พรีเมียมขั้น 1)
  buffalo?: boolean;
  roosterPerm?: boolean;   // ไก่ชนยักษ์ถาวร (ตั๋ว rooster_perm)     // มีควายศึก (ถาวร · ตั๋ว buffalo_pass · ของแจก TOP 5 ยอดเติม CBT ตอนเปิด OBT)
  spass?: SpassState;    // Siam Pass ฤดูกาลปัจจุบัน (shared/siamPass.ts)
  cardSeen?: string[];   // การ์ดมอนที่เคยได้ (บันทึกในสมุดมอน · shared/cardConfig.ts)
  wingBook?: string[];   // ปีก (kind) ที่เก็บเข้าสมุดปีกแล้ว · โบนัสถาวร (shared/wingBook.ts)
  /** ชุดสกิลที่ใส่ช่อง (shared/skillLoadout.ts · โจมตี ≤ 6 บัฟ ≤ 2) · ไม่มี = ยังไม่เคยตั้ง (ใช้ค่าเริ่มต้น) */
  skillLoadout?: string[];
  /** สกิลที่ผู้เล่นเอาออกจากช่องเอง (ไม่เติมกลับอัตโนมัติ · 2026-10-23) */
  skillLoadoutOff?: string[];
  /** VIP เกิดจุดเดิมฟรี: วันที่ (thaiDayKey) + ใช้ไปกี่ครั้งวันนั้น (ผู้ใช้สั่ง 2026-10-21 · วันละ VIP_REVIVE_FREE_PER_DAY) */
  vipRev?: { d: number; n: number };
  /** คืนชีพที่เดิมแบบจ่ายเบี้ยวันนี้กี่ครั้ง (d = วันไทย) · ราคาขึ้นตามครั้ง (shared/deathConfig.ts) */
  revPaid?: { d: number; n: number };
  /** ผ้ายันต์จากดันเจี้ยน/หอคอยวันนี้ (d = thaiDayKey · got = คีย์ที่ได้แล้ว) shared/yantraConfig.ts */
  yanDg?: { d: number; got: string[] };
  /** อีเวนต์ฮาโลวีน: แต้มแคนดี้ (shared/halloween.ts) */
  hw?: HwState;
  /** กิจกรรมลอยกระทง: แต้มบุญ เหรียญ ภารกิจ รางวัลสะสม (shared/loyEvent.ts) */
  loy?: LoyState;
  /** จำนวนครั้งที่รีเซ็ตค่าพลัง / สกิลไปแล้ว (ครั้งแรกฟรี · ผู้ใช้สั่ง 2026-10-23) */
  statResets?: number;
  skillResets?: number;
  /** ความสำเร็จ + ฉายา (shared/achievements.ts) */
  ach?: AchState;
  /** พรีเซ็ตอุปกรณ์ + สเตตัส ชุด 1/2 (shared/gearPreset.ts) · ไม่มี = ยังไม่เคยสลับ */
  gp?: PresetState;
}
export const emptyLog = (): QuestLog => ({ active: {}, done: [] });

export function parseLog(raw: unknown): QuestLog {
  try {
    const v = typeof raw === "string" ? JSON.parse(raw) : raw;
    const active: Record<string, number> = {}, xActive: Record<string, number> = {};
    const done: string[] = [], xDone: string[] = [];
    // อ่านทั้งส่วนหลักและส่วน unknown (log ที่เคยผ่าน parseLog/ถูกเก็บไว้) แล้วแยกใหม่ตาม QUESTS ของ build นี้ — id ที่ build นี้รู้จักแล้วจะกลับมาใช้ได้
    for (const src of [v, v?.unknown]) {
      for (const [k, n] of Object.entries(src?.active ?? {})) {
        const c = Math.max(0, Math.floor(Number(n)) || 0);
        if (QUESTS[k]) active[k] = c; else xActive[k] = c;
      }
      for (const k of Array.isArray(src?.done) ? src.done : []) {
        if (typeof k !== "string") continue;
        const into = QUESTS[k] ? done : xDone;
        if (!into.includes(k)) into.push(k);
      }
    }
    const log: QuestLog = { active, done };
    // id ที่ไม่รู้จักไม่ถูกนำไปใช้ แต่เก็บไว้ใน unknown เพื่อให้ save เขียนกลับ (กันข้อมูลหายตอนอัปเดต/สลับ build)
    if (Object.keys(xActive).length || xDone.length) log.unknown = { active: xActive, done: xDone };
    const daily = parseDaily(v?.daily);
    if (daily) log.daily = daily;
    const dailies = parseDailies(v?.dailies);
    if (dailies) log.dailies = dailies;
    const dchest = parseDailyChest(v?.dchest);
    if (dchest) log.dchest = dchest;
    const cbt = parseCbt(v?.cbt);
    if (cbt) log.cbt = cbt;
    const locks = parseLocks(v?.locks);
    if (locks) log.locks = locks;
    const tower = parseTower(v?.tower);
    if (tower) log.tower = tower;
    const dungeon = parseDungeon(v?.dungeon);
    if (dungeon) log.dungeon = dungeon;
    { const adg = parseDungeon(v?.adg); if (adg) log.adg = adg; }   // สระอโนดาต (shared/anodat.ts)
    const dgs = parseDgStats(v?.dgs);
    if (dgs) log.dgs = dgs;
    { const pw = Math.floor(Number(v?.pw)); if (pw > 0 && pw < 1e9) log.pw = pw; }
    { const rb = Math.floor(Number(v?.rb)); if (rb > 0 && rb <= 5) log.rb = rb; }   // จุติ (shared/rebirthConfig.ts)
    if (v?.prPity && typeof v.prPity === "object") { const pp: NonNullable<QuestLog["prPity"]> = {}; for (const k of ["easy", "normal", "hard", "hell"] as const) { const n = Math.floor(Number(v.prPity[k])); if (n > 0 && n <= 1000) pp[k] = n; } if (Object.keys(pp).length) log.prPity = pp; }
    const dropMs = Math.floor(Number(v?.dropMs));
    if (dropMs > 0 && dropMs <= 400 * 3600_000) log.dropMs = dropMs;
    const passU = Math.floor(Number(v?.expPassUntil));   // บัตร x2 EXP รายวัน (epoch ms) · ไม่เก็บ = หายทุกครั้งวาป/ล็อกอิน
    if (passU > 0 && passU < 9e15) log.expPassUntil = passU;
    if (typeof v?.wingSel === "string" && /^[a-z0-9_]{2,24}$/.test(v.wingSel)) log.wingSel = v.wingSel;
    if (isSpwColor(v?.spwCol)) log.spwCol = v.spwCol;
    if (isSw2Color(v?.sw2Col)) log.sw2Col = v.sw2Col;
    if (typeof v?.wskinSel === "string" && /^[a-z0-9_]{2,24}$/.test(v.wskinSel)) log.wskinSel = v.wskinSel;
    if (typeof v?.costumeSel === "string" && /^[a-z]{2,12}$/.test(v.costumeSel)) log.costumeSel = v.costumeSel;
    if (Number.isInteger(v?.expV) && v.expV > 0 && v.expV < 100) log.expV = v.expV;   // หลอด EXP แปลงแล้ว (กันแปลงซ้ำ)
    { const b = v?.rdBack; if (b && typeof b.map === "string" && b.map.length <= 40 && Number.isFinite(b.x) && Number.isFinite(b.y)) log.rdBack = { map: b.map, x: Number(b.x), y: Number(b.y), ...(Number.isInteger(b.ch) && b.ch > 0 ? { ch: b.ch } : {}) }; }   // ดวล 1v1: จุดเดิมก่อนเข้าสนาม
    { const b = v?.gsBack; if (b && typeof b.map === "string" && b.map.length <= 40 && Number.isFinite(b.x) && Number.isFinite(b.y)) log.gsBack = { map: b.map, x: Number(b.x), y: Number(b.y), ...(Number.isInteger(b.ch) && b.ch > 0 ? { ch: b.ch } : {}) }; }   // ศึกชิงเมือง: จุดเดิมก่อนเข้าสนาม
    if (typeof v?.saddleSel === "string" && /^[a-z]{2,12}$/.test(v.saddleSel)) log.saddleSel = v.saddleSel;
    if (v?.mounted === true) log.mounted = true;
    if (v?.mountSel === "buffalo" || v?.mountSel === "rooster" || v?.mountSel === "turtle" || v?.mountSel === "elephant" || v?.mountSel === "monkey" || v?.mountSel === "anon") log.mountSel = v.mountSel;
    if (v?.turtle === true) log.turtle = true;
    if (v?.elephant === true) log.elephant = true;
    if (v?.elephGift === true) log.elephGift = true;
    const debtPaid = Math.floor(Number(v?.debtPaid));
    if (debtPaid > 0) log.debtPaid = debtPaid;
    if (v?.monkey === true) log.monkey = true;
    if (v?.anon === true) log.anon = true;
    if (v?.buffalo === true) log.buffalo = true;
    if (v?.roosterPerm === true) log.roosterPerm = true;
    { const sp = parseSpass(v?.spass); if (sp) log.spass = sp; }
    if (typeof v?.roosterUntil === "number" && Number.isFinite(v.roosterUntil) && v.roosterUntil > 0) log.roosterUntil = Math.floor(v.roosterUntil);
    if (Array.isArray(v?.cardSeen)) log.cardSeen = [...new Set((v.cardSeen as unknown[]).filter((x: unknown): x is string => typeof x === "string" && /^card_[a-z0-9_]{2,40}$/.test(x)))].slice(0, 300);
    if (Array.isArray(v?.wingBook)) log.wingBook = [...new Set((v.wingBook as unknown[]).filter((x: unknown): x is string => typeof x === "string" && /^[a-z0-9_]{2,24}$/.test(x)))].slice(0, 100);
    if (Array.isArray(v?.skillLoadoutOff)) log.skillLoadoutOff = (v.skillLoadoutOff as unknown[]).filter((x): x is string => typeof x === "string" && /^[a-z0-9_]{2,40}$/.test(x)).slice(0, 64);
    if (Array.isArray(v?.skillLoadout)) log.skillLoadout = (v.skillLoadout as unknown[]).filter((x): x is string => typeof x === "string" && /^[a-z0-9_]{2,40}$/.test(x)).slice(0, 8);
    if (typeof v?.npSel === "string" && /^[a-z0-9_]{2,24}$/.test(v.npSel)) log.npSel = v.npSel;   // กรอบชื่อที่เลือก/ถอด (เดิมไม่ได้อ่านกลับ: ถอดแล้วเข้าเกมใหม่กลับมาใส่เอง)
    { const hw = parseHw(v?.hw); if (hw) log.hw = hw; }
    { const loy = parseLoy(v?.loy); if (loy) log.loy = loy; }
    { const ach = parseAch(v?.ach); if (ach) log.ach = ach; }
    { const gp = parsePresets(v?.gp); if (gp) log.gp = gp; }   // พรีเซ็ตอุปกรณ์ + สเตตัส
    for (const k of ["statResets", "skillResets"] as const) { const n = Math.floor(Number(v?.[k])); if (n > 0 && n < 1e6) log[k] = n; }
    if (Number.isInteger(v?.vipRev?.d) && Number.isInteger(v?.vipRev?.n) && v.vipRev.n >= 0) log.vipRev = { d: v.vipRev.d, n: v.vipRev.n };
    if (Number.isInteger(v?.revPaid?.d) && Number.isInteger(v?.revPaid?.n) && v.revPaid.n >= 0) log.revPaid = { d: v.revPaid.d, n: v.revPaid.n };
    if (Number.isInteger(v?.yanDg?.d) && Array.isArray(v?.yanDg?.got)) log.yanDg = { d: v.yanDg.d, got: v.yanDg.got.filter((x: unknown) => typeof x === "string").slice(0, 20) };
    return log;
  } catch {
    return emptyLog();
  }
}

/** รับเควสนี้ได้ไหม (ยังไม่เคยรับ, เลเวลถึง, ทำเควสก่อนหน้าครบ) */
export const canAccept = (q: QuestDef, level: number, log: QuestLog) =>
  q.enabled && !(q.id in log.active) && !log.done.includes(q.id) && level >= q.minLevel && q.requires.every((r) => log.done.includes(r));

/** ทำครบแล้วหรือยัง (talk = ครบทันทีเมื่อไปคุยกับเป้าหมาย, collect = นับจากกระเป๋า) */
export function isComplete(q: QuestDef, log: QuestLog, invCount: (item: string) => number): boolean {
  if (!(q.id in log.active)) return false;
  if (q.type === "talk") return true;
  if (q.type === "kill") return log.active[q.id] >= q.count;
  return invCount(q.target) >= q.count;
}

/** กดรับรางวัลระยะไกลได้ไหม (server และ client ใช้ตัวเดียวกัน): ตั้ง claim:"popup", กำลังทำอยู่, ครบเป้าจริง (ฆ่าครบ/ของในกระเป๋าพอ)
 *  เควสคุย (talk) ไม่ได้ เพราะ isComplete เป็นจริงทันทีที่รับ ต้องไปคุยกับ NPC เป้าหมายจริง */
export const canClaim = (q: QuestDef, log: QuestLog, invCount: (item: string) => number) =>
  q.claim === "popup" && q.type !== "talk" && isComplete(q, log, invCount);

/** หลังส่งเควส doneId: เควสถัดไปในสายที่ตั้ง autoAccept และรับได้ (เลเวลถึง requires ครบ ยังไม่เคยรับ) — ให้รับทันที */
export const autoAcceptAfter = (doneId: string, level: number, log: QuestLog): QuestDef[] => {
  const next = Object.values(QUESTS).filter((q) => q.autoAccept && q.requires.includes(doneId) && canAccept(q, level, log));
  const ch = CHAPTER_NEXT.get(doneId), cq = ch ? QUESTS[ch] : undefined;   // จบตอน: รับเควสแรกของตอนถัดไปให้เลย (เลเวลไม่ถึง = เด้งเสนอเองตอนถึง)
  if (cq && !next.includes(cq) && canAccept(cq, level, log)) next.push(cq);
  return next;
};
/** เข้าเกม: จบตอนไปแล้วแต่ยังไม่ได้รับเควสแรกของตอนถัดไป (ก่อนมีกติกานี้) = รับให้ */
export const chapterCatchUp = (level: number, log: QuestLog): QuestDef[] => {
  const out: QuestDef[] = [];
  for (const [end, next] of CHAPTER_NEXT) { const q = QUESTS[next]; if (q && log.done.includes(end) && canAccept(q, level, log)) out.push(q); }
  return out;
};
/** เควสสุดท้ายของตอน → เควสแรกของตอนถัดไป (ผู้ใช้สั่ง 2026-11-01 "จบเควสตะกวดแล้วให้เด้งเควสต่อไปมาเลย") · ตอนที่ 1 จบที่ q120 · ตอนต่อไปเรียงตาม quests_maps.json (เควสแรกของตอน = requires ว่าง) */
const CHAPTER_NEXT: ReadonlyMap<string, string> = (() => {
  const m = new Map<string, string>(), list = QUEST_DATA_MAPS as RawQuest[];
  let prevEnd = "q120";
  list.forEach((q, i) => {
    if (q.requires.length) return;
    if (i > 0) prevEnd = list[i - 1].id;
    m.set(prevEnd, q.id);
  });
  return m;
})();

/** ความคืบหน้าที่แสดงผล เช่น 3 / 10 */
export function progressOf(q: QuestDef, log: QuestLog, invCount: (item: string) => number): number {
  if (q.type === "kill") return Math.min(q.count, log.active[q.id] ?? 0);
  if (q.type === "collect") return Math.min(q.count, invCount(q.target));
  return 0;
}

export type NpcTalk =
  | { stage: "done" | "progress" | "offer"; quest: QuestDef }
  | { stage: "idle"; quest: null };

/** คุยกับ NPC แล้วได้อะไร: ส่งเควสที่ครบ > เควสที่ค้างอยู่กับคนนี้ > เควสใหม่ > ไม่มีงาน */
export function talkTo(npc: string, level: number, log: QuestLog, invCount: (item: string) => number): NpcTalk {
  const active = Object.keys(log.active).map((k) => QUESTS[k]).filter((q): q is QuestDef => !!q);   // id ที่ไม่มีในตาราง (เควสถูกถอด/เควสเสมือน) = ข้าม · เดิมพังทั้งหน้าตอนเข้าแมพ (welcome:marks/inv · OBT 2026-11-01)
  const ready = active.find((q) => q.turnIn === npc && isComplete(q, log, invCount));
  if (ready) return { stage: "done", quest: ready };
  const pending = active.find((q) => q.npc === npc || q.turnIn === npc);
  if (pending) return { stage: "progress", quest: pending };
  const offer = (NPCS[npc]?.quests ?? []).map((k) => QUESTS[k]).find((q) => q && canAccept(q, level, log));
  // เควสที่ไม่ได้อยู่ในรายการของ NPC แต่ NPC นี้เป็นคนให้ (เช่น q002 ของหลวงพี่)
  const extra = offer ?? Object.values(QUESTS).find((q) => q.npc === npc && canAccept(q, level, log));
  return extra ? { stage: "offer", quest: extra } : { stage: "idle", quest: null };
}

/** เครื่องหมายเหนือหัว NPC: ? = มีเควสส่งได้, ! = มีเควสใหม่ให้รับ */
export function npcMark(npc: string, level: number, log: QuestLog, invCount: (item: string) => number): "?" | "!" | null {
  const t = talkTo(npc, level, log, invCount);
  return t.stage === "done" ? "?" : t.stage === "offer" ? "!" : null;
}
