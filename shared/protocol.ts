import type { GsFxKind, GsLobby, GsMyMatch, GsResult, GsRoomState } from "./guildSiege";
import type { Cell } from "./pathfind";
import type { ComboKind, Element } from "./elementConfig";
import type { Channel, ChatErrorCode, PartyErrorCode, ReportReason, WhisperFrom } from "./chatConfig";
import type { Look } from "./appearance";
import type { BossCastPlan, BossElement } from "./bossSkills";
import type { FriendErrorCode } from "./friendsConfig";
import type { GuildErrorCode, GuildError2, GuildRole } from "./guildConfig";
import type { GuildRank } from "./guild2";
import type { ProfileErrorCode, RankBoard } from "./profileConfig";
import type { TradeCloseReason, TradeErrorCode } from "./tradeConfig";
import type { DuelEndReason, DuelErrorCode, DuelResult } from "./pvpConfig";
import type { Stats, StatKey, Derived } from "./game";
import type { QuestLog } from "./quests";
import type { QuestErrorCode } from "./questAuto";
import type { Equipped, SlotKey } from "./equipment";
import type { StatBatchAdd, StatErrorCode } from "./statBatch";
import type { EnhanceErrorCode, EnhanceOutcome, EnhanceSpent } from "./enhanceConfig";
import type { ForgeErrorCode } from "./forgeConfig";
import type { ElementErrorCode } from "./elementScroll";
import type { SkillErrorCode } from "./skillErrors";
import type { ClassErrorCode, ShopErrorCode } from "./classErrors";
import type { ClassId } from "./classConfig";
import type { SkillPoints, SkillWire } from "./skillRules";
import type { PathWire } from "./classPathConfig";
import type { StatusWire } from "./statusModel";
import type { PerkWire } from "./perkModel";
import type { ReviveErrorCode } from "./deathConfig";
import type { GearRoll } from "./gearRoll";
import type { HwPullOut, HwView } from "./halloweenGacha";
import type { LoyFloatOut, LoyView } from "./loyEvent";
import type { WeaponSkinKind } from "./mallConfig";

export type EntityKind = "player" | "mob";

export interface EntityState {
  id: string;
  kind: EntityKind;
  name: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  moveMs: number;
  path: Cell[];
  mobType?: string;
  look?: Look; // เฉพาะผู้เล่น
  np?: string;   // กรอบชื่อจากร้านทอง (NameplateKind) · ไม่มี = ไม่ส่ง
  wing?: string;   // crystal/angel/phoenix (ร้านทอง) หรือปีกกาชา (shared/wingGacha.ts)  // ปีกคอสตูมที่ซื้อในร้านทอง (ปีกคริสตัลจันทรา + ออร่าฟ้า) · ไม่มี = ไม่ส่ง
  wskin?: WeaponSkinKind;  // สกินอาวุธที่ใส่อยู่ (ร้านทอง: เอฟเฟกต์ที่อาวุธ + เลขดาเมจชุดสกิน) · ไม่มี = ไม่ส่ง
  mount?: string;   // ขี่สัตว์ขี่อยู่ = ชุดอานที่ใส่ (shared/mountConfig.ts SADDLE_KEYS) · ไม่ขี่ = ไม่มี
  costume?: "garuda" | "monk" | "bangrachan" | "royal" | "boran";   // สกินชุดที่ใส่อยู่ (ร้านทอง · ชุดครุฑ = ดาบคู่ชาย)
  gtag?: string;     // คำย่อกิลด์หน้าชื่อ (ไม่มีกิลด์ = ไม่ส่ง)
  vip?: boolean;     // มีบัตร VIP อยู่ (ป้าย VIP วิบวับหน้าชื่อ) · ไม่ใช่ = ไม่ส่ง
  petName?: string;  // ชื่อสัตว์เลี้ยงที่ตั้งเอง
  pet?: string;  // รหัสสัตว์เลี้ยงของผู้เล่น (ส่งเฉพาะคนที่มี · client ใช้วาดสัตว์ตามตัว)
  cls?: ClassId; // อาชีพของผู้เล่น (ส่งเฉพาะเมื่อสวิตช์อาชีพเปิดและมีอาชีพแล้ว · ไม่มี = ใช้ภาพ look เดิม) client ใช้เลือกสไปรต์รายอาชีพ (?class=1)
  dead?: boolean; // ผู้เล่นที่สลบอยู่ (รอกดกลับเมือง)
  left?: number;  // ผีที่เรียก: เวลาที่เหลือก่อนหาย (ms ณ ตอนส่ง) · client นับถอยหลังต่อท้ายชื่อ
  ally?: string;  // ผีที่หมอผีเรียก (kind "mob" ยืมภาพมอน mobType) = id ผู้เล่นเจ้าของ · client: ไม่ให้กดเป็นเป้า ไม่นับเป็นมอน (shared/summonConfig.ts)
  element?: Element; // ธาตุของมอน (ไร้ธาตุ = ไม่ส่ง)
  // สถานะธาตุปัจจุบันของมอน (ส่งไปกับข้อมูลมอนที่เข้าสายตา/เกิดใหม่ เพื่อให้หน้าจอวาดถูกตั้งแต่เฟรมแรก · ไม่มี = ไม่มี) remainMs = เหลืออีกกี่ ms ตามนาฬิกา server
  auras?: { element: Element; remainMs: number }[];
  status?: { kind: "frozen" | "burn" | "lava"; remainMs: number }[];
  fx?: StatusWire[];   // สถานะบัฟ/ดีบัฟปัจจุบัน (ขั้น B2 · ส่งเมื่อสวิตช์ STATUS_EFFECTS_ENABLED เปิดและมีสถานะเท่านั้น · remainMs ณ ตอนส่ง)
  ttl?: number;   // ฉายาที่ใส่ (id ความสำเร็จ · shared/achievements.ts) · ไม่ใส่ = ไม่ส่ง
  rb?: number;    // ผู้เล่นที่จุติแล้ว: กี่ครั้ง (ตราดอกบัวหน้าชื่อ + ออร่าดอกบัวที่เท้า · shared/rebirthConfig.ts) · 0 = ไม่ส่ง
}

/** ของที่หล่นบนพื้น (item = key ใน shared/items.ts) */
export interface GroundItem {
  id: string;
  item: string;
  x: number;
  y: number;
  /** คุณภาพของอุปกรณ์ที่หล่น 0–3 (เฉพาะเมื่อเปิดเซ็ตอุปกรณ์ · ไว้วาดแสงรอบไอเท็ม) — ค่าสุ่มเต็มอยู่ที่ server */
  q?: number;
}

/** ของในกระเป๋า */
/** อุปกรณ์ 1 ชิ้น (item-instance): รหัสชิ้น + ระดับตีบวก */
export interface ItemRef { id: string; enhance: number; element?: Element; roll?: GearRoll; origin?: string; cards?: (string | null)[] }   // origin = ชื่อเจ้าของแรก (ผู้เล่นที่ได้ชิ้นนี้มาครั้งแรก · ไม่มี = ได้มาก่อนมีระบบนี้)   // element = ธาตุของอาวุธชิ้นนี้ (ไม่มี = ไร้ธาตุ)
/** หน้าต่างยักษ์ช่างทอง: ของ 1 ชิ้น (eq = สวมอยู่) */
export interface TpUiItem { item: string; ref: ItemRef; eq: boolean; lock?: true }
/** สถานะหน้าต่างยักษ์ช่างทอง: เบี้ย · แร่/บาร์ · ยันต์เสริมโชค/กันลดระดับ · ใบย้ายทิพย์ (sc1) / ชั้นเอก (sc2) · จุติ · ของ T+ · ของเก่าที่ตีแล้ว */
export interface TpUi { money: number; ore: number; bar: number; luck: number; guard: number; sc1: number; sc2: number; rb: number; items: TpUiItem[]; old: TpUiItem[] }

// ---------- ตลาดผู้เล่น (shared/marketConfig.ts) ----------
/** รายการขายหนึ่งรายการ (อุปกรณ์ชิ้นเดียว / ของซ้อนกองหนึ่งกอง) · enhance/element/roll เฉพาะอุปกรณ์ */
export interface MarketListing { id: number; item: string; qty: number; price: number; seller: string; expiresAt: number; q: number; own?: true; enhance?: number; element?: string | null; roll?: GearRoll | null; origin?: string | null }
/** แถวผลค้นหา: stack = ของซ้อนกองรวมต่อชนิด (ราคาต่ำสุด/จำนวนรวม/จำนวนผู้ขาย) · one = รายการเดียว (อุปกรณ์ หรือรายการในหน้า "ดูรายการ") */
export type MarketRow = { kind: "stack"; item: string; minPrice: number; total: number; sellers: number } | { kind: "one"; l: MarketListing };
export interface MarketMine extends MarketListing { status: string; qty0: number }
export interface MarketMailRow { id: number; kind: string; item: string | null; qty: number; money: number; note: string | null; at: number; enhance?: number; q?: number }
export interface MarketHistRow { at: number; side: "buy" | "sell"; item: string; qty: number; unit: number; other: string }
/** แถวในคลังฝากของรวม: ของซ้อนกอง = qty ตามจริง · อุปกรณ์ = qty 1 + enhance/q/element/roll/origin (shared/storageConfig.ts) */
/** สัตว์เลี้ยงระบบเต็ม 1 ตัว (shared/petSystemConfig.ts) · mask = บิตระดับของที่เก็บ · fav = id อาหารโปรด · today/total = ชิ้นที่เก็บให้ */
export interface PetRowView { id: number; kind: string; name: string; hunger: number; level: number; exp: number; need: number; out: boolean; auto: boolean; range: number; mask: number; today: number; total: number; fav: string; expiresAt: number }
export interface PetsStateMsg { t: "pets_state"; ready: boolean; pets: PetRowView[]; foods: { id: string; count: number }[]; slots: number; maxSlots: number; focus?: number }   // focus = เพิ่งได้/ต่ออายุสัตว์ตัวนี้จากบัตร → เปิดหน้าสัตว์เลี้ยงเลือกตัวนี้
export interface StorageRow { id: number; item: string; qty: number; enhance?: number; q?: number; element?: string | null; roll?: GearRoll | null; origin?: string | null; by?: string; byName?: string }   // by/byName = อาชีพ + ชื่อตัวละครที่ฝากล่าสุด (ไม่มี = ฝากก่อนมีระบบนี้)
/** ข้อมูลเสริมของคลัง (ต้องรัน migrations_pending/0039_storage_v2.sql · ไม่มี = v2:false ขยายช่อง/ฝากเบี้ยไม่ได้) */
export interface StorageMeta { v2: boolean; bei: number; capMax: number; gold?: number }
/** รายการที่ยื่นของฝั่งหนึ่ง (อุปกรณ์ส่งรายละเอียดให้อีกฝ่ายตรวจก่อนกดพร้อม) */
export interface TradeGearView { id: string; item: string; enhance: number; element?: string | null; roll?: GearRoll | null; origin?: string | null }
export interface TradeSideView { stacks: { item: string; qty: number }[]; gear: TradeGearView[]; money: number; ready: boolean; confirmed?: boolean }
export interface MarketQuery { cat: string; q?: string; sort: string; page: number; item?: string; rar?: number[]; tier?: number; cls?: string; el?: string; lvMin?: number; lvMax?: number }   // lvMin/lvMax = ช่วงเลเวลที่ใส่อุปกรณ์ได้ (ของซ้อนกองไม่ถูกกรอง)

export interface InvItem {
  item: string;
  count: number;
  /** เฉพาะอุปกรณ์ในกระเป๋า: รายชิ้น (count = จำนวนชิ้น) — client เก่าไม่อ่านก็ใช้ได้ */
  inst?: ItemRef[];
}

export interface PlayerStats {
  level: number;
  exp: number;
  expNext: number;
  atk: number;
  hp: number;
  maxHp: number;
  money: number; // เบี้ย
  sp: number;
  maxSp: number;
  stats: Stats;       // ค่าหลัก 6 ค่า
  points: number;     // แต้มว่าง
  derived: Derived;   // ค่าที่คำนวณทั้งหมด (docs/stat-system.md)
  bonus: Stats;       // โบนัสค่าพลังจากอุปกรณ์
  equip: Equipped;    // ของที่ใส่อยู่
  equipInst?: Partial<Record<SlotKey, ItemRef>>;   // ของที่ใส่อยู่แบบรายชิ้น (รหัสชิ้น + ระดับตีบวก)
  statResetCost?: number;   // ราคารีเซ็ตค่าพลังครั้งถัดไป (0 = ฟรี ครั้งแรก)
  cls?: ClassId | null;   // อาชีพ (ส่งเฉพาะเมื่อสวิตช์ CLASS_SYSTEM_ENABLED เปิด · null = ยังไม่มีอาชีพ · ไม่ส่ง = ระบบอาชีพปิด)
  rb?: number;      // จุติแล้วกี่ครั้ง (0 = ไม่ส่ง · shared/rebirthConfig.ts)
  lvCap?: number;   // เลเวลตันของตัวละครนี้ (250 + 30 × จุติ)
  book?: import("./cardBook").BookMods;   // ค่าพลังจากสมุดมอน (ฝังการ์ด) ที่รวมอยู่ในค่าข้างบนแล้ว · หน้าค่าพลังแสดงที่มา "HP +N (สมุดมอน)" · ไม่มี/ศูนย์ = ไม่ส่ง
  preset?: number;   // พรีเซ็ตอุปกรณ์+สเตตัสที่ใช้อยู่ (0 = ชุด 1 · 1 = ชุด 2 · shared/gearPreset.ts) · ไม่ส่ง = ระบบปิด
}

// client → server
/** สมาชิกปาร์ตี้ในล็อบบี้หอคอย (server ประกอบให้) · why: null = พร้อม · level เลเวลไม่ถึง · runs รอบหมด · away ไม่อยู่แมพเดียวกัน/ออฟไลน์ · dead สลบ · in อยู่ในหอแล้ว · start/runs = null เมื่อ server ไม่รู้ (อยู่คนละแมพ) */
export interface TowerMember { id: string; name: string; cls: string | null; level: number; leader: boolean; start: number | null; runs: number | null; why: null | "level" | "runs" | "away" | "dead" | "in" }
/** ห้องดันเจี้ยน (แพ็กหน้าต่างดันเจี้ยน 2026-11-03): tier = คีย์ระดับ · priv = ใครเข้าได้ (ทุกคน/เพื่อน/กิลด์) · want = อาชีพที่หา (CLASS_IDS) · auto = รับเข้าทันที (ไม่ต้องรอหัวหน้ายืนยัน) */
export interface DgRoomMeta { code: string; name: string; dg?: string; tier?: string; diff: string; min: number; max: number; priv: string; want?: string[]; auto?: boolean }
/** คำขอเข้าห้องที่รอหัวหน้ายืนยัน */
export interface DgRoomReq { id: string; name: string; level: number; cls: string | null }
/** mcls = อาชีพสมาชิกตามลำดับ · mine = ห้องของเรา (ปุ่มยุบห้อง) · req = เราส่งคำขอห้องนี้ค้างอยู่ */
export interface DgRoomRow { id: string; name: string; dg?: string; tier?: string; ld: string; cls: string; lv: number; min: number; diff: string; n: number; max: number; lock: boolean; st: "รอ" | "เต็ม"; priv?: string; want?: string[]; auto?: boolean; mcls?: string[]; mine?: boolean; req?: boolean }
export interface DgRoomMember { id: string; name: string; cls: string | null; level: number; leader: boolean; ready: boolean; note: string | null }
export interface TowerRankRow { rank: number; name: string; cls: string | null; level: number; best: number; ms?: number }   // ms = เวลาตั้งแต่เข้าชั้น 1 ถึงชั้น best (อันดับรายสัปดาห์)
export interface TowerDmgRow { name: string; dmg: number }
/** สรุปโบนัส 1 หมวด (ดรอปของ / การ์ด / เบี้ย ...) · total = ผลรวมจริงเป็น % (คิดตามสูตร server รวมการคูณกันแล้ว) · rows = ที่มาแต่ละอย่าง (%) */
export interface DropInfoGroup { k: string; title: string; total: number; rows: { n: string; v: number }[]; note?: string }

// ---------- ดวล 1v1 จัดอันดับ (shared/duelRanked.ts · server/src/chat/rdHub.ts · MapRoom ห้อง "<duel-N>^<inst>") ----------
/** ผู้เล่นฝั่งหนึ่งของแมตช์ (tier = แรงก์ 1..5) */
export interface RdSide { uid: string; name: string; cls: string | null; level: number; tier: number; points: number }
/** แมตช์ดวล: inst = รหัสห้อง · ranked = คิดแต้มแรงก์ · vsAt = เวลาวาปเข้าแมพ (หลังหน้า VS) */
export interface RdMatch { inst: string; map: string; mapName: string; ranked: boolean; red: RdSide; blue: RdSide; created: number; vsAt: number }
/** ข้อมูลล็อบบี้สนามดวลของตัวเอง */
export interface RdLobby {
  points: number; tier: number; prot: number; streak: number; bestStreak: number; wins: number; losses: number; draws: number;
  tokens: number; dayTokens: number; rankedLeft: number; rankNo: number; seasonBest: number;
  open: boolean; openAt: number; closeAt: number; season: number; seasonEnd: number; queuedAt: number; now: number;
}
/** สถิติของผู้เล่นในแมตช์ (หน้าผลดวล) */
export interface RdStats { dmg: number; crits: number; pots: number }
/** แถวอันดับดวล */
export interface RdBoardRow { uid: string; name: string; cls: string | null; level: number; points: number; tier: number; wins: number; losses: number }
export type RdScope = "all" | "friends" | "class";
export type ClientMsg =
  | { t: "gs_spawn"; at: "camp" | "top" | "bottom" }   // ศึกชิงเมือง: เลือกจุดเกิด (ค่าย/ป้อมที่ยึดไว้)
  | { t: "tower_lobby" }   // ปุ่มหอคอยในเมนูเพิ่มเติม: วาปไปล็อบบี้หอคอย (อยู่ในล็อบบี้แล้ว = เปิดหน้าต่างหอคอย)
  | { t: "arena_go" }   // ปุ่มแมพนัวในเมนูเพิ่มเติม: วาปเข้าแมพนัว (Lv.30+)
  | { t: "tower_info" }   // ถามสถานะหอคอย 100 ชั้น + ปาร์ตี้ของตัวเอง (ล็อบบี้) → ตอบ tower_info
  | { t: "tower_enter"; solo?: boolean }   // เปิดหอคอย: หัวหน้าปาร์ตี้ (ทุกคนในปาร์ตี้ต้องผ่านเกณฑ์/อยู่แมพเดียวกัน ไม่งั้นไม่เข้า) · solo = เข้าคนเดียว ไม่พาปาร์ตี้ · server ตรวจเองทั้งหมด
  | { t: "dungeon_enter"; solo?: boolean; dg?: string; tier?: string }   // dg = ดันเจี้ยน (mirror/tiger · shared/dungeon.ts DUNGEON_DEFS · ไม่ใส่ = mirror) · tier = คีย์ระดับ (easy/normal/hard/hell)   // เข้าดันเจี้ยนถ้ำกระจกมายา: หัวหน้าปาร์ตี้ (ทุกคนต้องผ่านเกณฑ์/อยู่แมพเดียวกัน) · solo = เข้าคนเดียว · server ตรวจเองทั้งหมด
  | { t: "dg_room_create"; form: { name: string; dg?: string; tier?: string; diff?: string; min: number; max?: number; priv: string; pw?: string; want?: string[]; auto?: boolean } }   // สร้างห้องดันเจี้ยน (= ปาตี้ + ข้อมูลห้อง) · เฉพาะในล็อบบี้ · server ตรวจทุกช่อง
  | { t: "dg_lobby" }   // ปุ่มในหน้าต่างดันเจี้ยน (เข้าคนเดียว/สร้างห้อง/หาปาร์ตี้) ตอนอยู่นอกล็อบบี้ → วาปไปห้องรอเข้าดันเจี้ยน (dungeon-lobby) · server ตรวจเอง
  | { t: "dg_room_list" }
  | { t: "dg_room_join"; code?: string; pw?: string; quick?: boolean }
  | { t: "dg_room_info" }
  | { t: "dg_room_ready"; on: boolean }
  | { t: "dg_room_leave" }
  | { t: "dg_lobby_out" }                           // ปุ่ม "ออกจากล็อบบี้" ในหน้าต่างดันเจี้ยน: วาปกลับนครสุวรรณ (ทางออกของล็อบบี้)
  | { t: "dg_room_cancel" }                          // ยกเลิกคำขอเข้าห้องของเรา
  | { t: "dg_room_answer"; id: string; ok: boolean }  // หัวหน้าห้องตอบคำขอเข้าห้อง (id = userId ผู้ขอ)
  | { t: "dg_room_disband" }                         // ยุบห้องของเรา (ปาร์ตี้ยังอยู่)
  | { t: "dg_stats"; dg?: string }                   // ขอสถิติเคลียร์ของเรา + อันดับรายสัปดาห์ของดัน dg + สิทธิ์วันนี้
  // กาชาการ์ด (shared/cardGacha.ts · แพ็ก card_gacha 2026-11-12): server สุ่ม/หักเงิน/ตัดสินทั้งหมด · ฝัง/ย่อย/แลกผงใช้ cbook_* เดิม
  | { t: "gc_open" }   // ขอ gc_state (ส่ง book_state ตามด้วย: จำนวนการ์ด/ดาวฝัง/ผง)
  | { t: "gc_pull"; b: "coin" | "gold"; n: 1 | 10; reqId: string }   // → gc_result / gc_err · reqId กันกดซ้ำ
  | { t: "gc_equip"; card: string }   // ใส่การ์ดกาชาในช่องของตัวละคร (ช่องตามชนิดการ์ด · ทับ = เสีย 100K) → gc_done / gc_err
  | { t: "gc_feature"; b: "coin" | "gold"; card: string }   // เลือกการ์ดเด่น (การ์ดเทพ) ของตู้นี้ → gc_state / gc_err
  | { t: "gc_unequip"; slot: string }   // ถอด: การ์ดคืนกระเป๋า เสีย 100K → gc_done / gc_err
  | { t: "wg_open" }   // หน้ากาชาปีก: ขอสถานะ (ทอง/ชิ้นส่วน/การันตี/ประวัติ/ปีกที่มี) → wg_state
  | { t: "wg_pull"; n: number; reqId: string; cur?: "gold" | "bia" }   // cur bia = สุ่มด้วยเบี้ย (2026-10-22)   // สุ่ม 1 หรือ 10 ครั้ง (server สุ่ม/หักทอง · reqId กันกดซ้ำ) → wg_result / wg_err
  | { t: "wg_assemble"; kind: string; reqId: string }   // ประกอบปีกจากชิ้นส่วน → wg_result (results ว่าง) / wg_err
  | { t: "dg_ready" }   // ห้องบอส: กดพร้อม (ทุกคนพร้อม = นับ 3 2 1 แล้วบอสเริ่ม)
  | { t: "dg_go" }      // ห้องบอส: หัวหน้า (หรือใครก็ได้ถ้าหัวหน้าไม่อยู่ในห้อง) กดเริ่มเลยโดยไม่รอคนที่ยังไม่พร้อม
  | { t: "dungeon_stay" }   // หน้าสรุปผลดันเจี้ยน "เล่นต่อ": อยู่ในห้องต่อ ไม่ถูกส่งกลับเมืองเองตอนครบเวลา (ออกเองด้วย dungeon_leave · ใช้ได้หลังบอสตายแล้วเท่านั้น)
  | { t: "dungeon_again" }   // หน้าสรุปผลดันเจี้ยน "เล่นอีกรอบ": หัวหน้า (หรือใครก็ได้ถ้าหัวหน้าไม่อยู่ในห้อง) = บอสเกิดใหม่ในห้องเดิม ปาร์ตี้เดิม · คนอื่น = อยู่รอหัวหน้า
  | { t: "dungeon_leave" }   // ออกจากห้องดันเจี้ยนกลับเมือง (กดได้เมื่อจบรอบ/บอสตาย)
  | { t: "tower_rank" }   // ขออันดับหอคอย (ชั้นสูงสุดที่เคลียร์ · ทั้งเซิร์ฟเวอร์) → ตอบ tower_rank
  | { t: "tower_leave" }   // กด "กลับเมือง" ที่หน้าสรุปจบรอบ (ออกจากห้องหอคอย)
  | { t: "channel_switch"; ch: number }   // ย้ายช่องเซิร์ฟเวอร์เกม (ตำแหน่งเดิม · server บันทึกแล้วส่ง warp พร้อม ch ใหม่)
  | { t: "pet_equip"; pet: string }   // สวมสัตว์เลี้ยงที่เป็นเจ้าของ (server ตรวจเอง)
  | { t: "guild_refresh" }   // กิลด์ของเราเปลี่ยน (เข้า/ออก/ตั้งคำย่อ) → server อ่านสถานะกิลด์ใหม่ แล้วอัปเดตป้ายคำย่อหน้าชื่อ + บัฟทันที
  | { t: "guild_create_pay"; name: string; emblem: number; approval: boolean }   // สร้างกิลด์แบบหักเบี้ย (server หักที่เกม แล้วสร้างผ่านแชท · ปิดสวิตช์ = ไม่ทำอะไร)
  | { t: "guild_donate"; amount: number }   // บริจาคเบี้ยให้กิลด์ (ยอดต้องอยู่ในรายการ GUILD_DONATE_AMOUNTS)
  | { t: "pets_open" }   // ระบบสัตว์เลี้ยงเต็ม: ขอรายการ (ปิดอยู่ = ตอบ ready:false)
  | { t: "pets_call"; id: number; out: boolean }   // เรียกออกมา/เก็บเข้ากระเป๋า (ออกได้ทีละตัว)
  | { t: "pets_name"; id: number; name: string }
  | { t: "pets_set"; id: number; auto?: boolean; range?: number; mask?: number }   // ตั้งค่าเก็บของ: เปิด/ปิด · ระยะ 0–2 · บิตระดับของ
  | { t: "pets_feed"; id: number; food: string; qty: number }
  | { t: "pet_name"; name: string }   // ตั้งชื่อสัตว์เลี้ยงของตัวเอง (server ตรวจชื่อ/อัตรา เอง)
  | { t: "auto_equip" }   // สวมใส่อัตโนมัติ: server เลือกของที่ค่ารวมดีสุดต่อช่อง (shared/autoEquip.ts) แล้วสลับให้
  | { t: "stat_auto"; preset?: string; expect?: Partial<Record<"str" | "agi" | "vit" | "int" | "dex" | "luk", number>> }   // อัพค่าพลังอัตโนมัติ: server แจกแต้มว่างทั้งหมดตามแบบแนะนำ (preset ของอาชีพ/สาย · shared/statAuto.ts) · expect = แผนที่ผู้เล่นเห็นในหน้ายืนยัน (ส่งมา = server ทำเฉพาะเมื่อแผนตรงกันเป๊ะ)
  | { t: "preset_switch"; to: number }   // สลับพรีเซ็ตอุปกรณ์+สเตตัส (ชุด 1/2 · ฟรี · server ตรวจทุกอย่างเอง)
  | { t: "stat_reset" }   // รีเซ็ตค่าพลังทุกค่าเป็น 5 + คืนแต้มรวม (หัก STAT_RESET_COST เบี้ย · server ตรวจเงินเอง)
  | { t: "daily_claim" }   // รับรางวัลล็อกอินรายวัน (server ตรวจวัน/ลำดับเอง)
  | { t: "daily_state" }   // ขอสถานะรางวัลล็อกอินใหม่ (ขึ้นวันใหม่ 05:00 ขณะออนไลน์)
  | { t: "move"; x: number; y: number }
  | { t: "shop_remote" }   // เปิดหน้าต่างร้านแม่ค้ายา (ซื้อ/ขาย) จากปุ่มในกระเป๋า ไม่ต้องอยู่ใกล้ NPC
  | { t: "ping"; ts: number }   // วัดปิงจริงของเกม (ไปกลับถึงห้องเกม) · ไม่นับเป็นการเคลื่อนไหว (ตัดคนไม่ขยับ)
  | { t: "attack"; target: string }
  | { t: "auto"; on: boolean }
  | { t: "pickup"; id: string } // เดินไปเก็บของบนพื้น
  | { t: "revive" }            // สลบอยู่ → กลับเมือง (ฟื้นที่จุดเกิด · DEATH_REVIVE_ENABLED เปิด = วาปไปเมือง DEATH_TOWN_MAP)
  | { t: "revive_paid"; reqId: string }   // สลบอยู่ → คืนชีพที่เดิม (server คิดราคาเองจากเลเวล หักเบี้ยด้วย D1 ก่อนฟื้น · reqId ซ้ำ = ผลเดิม ไม่หักซ้ำ)
  | { t: "use"; item: string; name?: string; inst?: string; cls?: string; n?: number }   // n = เปิดกล่องทีละหลายใบ (1–10 · กล่องสุ่มหอคอย)   // cls = อาชีพใหม่ (บัตรเปลี่ยนอาชีพ)  // ใช้ไอเท็มในกระเป๋า (ยา)
  | { t: "spw_color"; color: string }   // ปีก Siam Pass: เปลี่ยนสี (server ตรวจว่ามีปีก + สีถูก · สวมปีกสีนี้ให้ด้วย · shared/spassWing.ts)
  | { t: "discard"; item: string; inst?: string; count?: number }   // ทิ้งของในกระเป๋า (ถาวร · ไม่ใช่ของเควส · ไม่ใช่ของที่สวมอยู่ · อุปกรณ์ต้องระบุ inst · ของซ้อนกองระบุ count)
  | { t: "buy"; item: string; count: number } // ซื้อของด้วยเบี้ย
  | { t: "map_warp"; map: string }   // วาปไปแมพที่เปิดแล้วจากแผนที่โลก (เสียเบี้ย WARP_COST · server ตรวจ/หักเอง)
  | { t: "market_open" }                                                   // เปิดตลาด: ขอสถานะ (ช่องลงขาย/จดหมาย/เบี้ย)
  | { t: "market_list"; reqId: string; query: MarketQuery }                // ค้นหา/เรียกดูรายการ
  | { t: "market_quote"; item: string; inst?: string }                     // ตลาดตอนนี้ของไอเทมนี้ (ลงขาย): ต่ำสุด/ราคากลาง/ช่วงราคาที่ตั้งได้
  | { t: "market_sell"; reqId: string; item: string; inst?: string; qty: number; price: number }
  | { t: "market_buy"; reqId: string; listing: number; qty: number }
  | { t: "market_cancel"; reqId: string; listing: number }
  | { t: "market_mine" } | { t: "market_mailbox" } | { t: "market_history" }
  | { t: "market_claim"; reqId: string; mail?: number }                    // รับจดหมาย (ไม่ระบุ = รับทั้งหมด)
  | { t: "mail_ping" }   // ขอนับป้ายแดงจดหมายใหม่ (บอสโลกจบ: รางวัลส่งเข้าจดหมายจากห้องอื่น) → mail_unread
  | { t: "mail_list" } | { t: "mail_read"; id: string }                     // จดหมาย (shared/mailConfig.ts)
  | { t: "mail_claim"; reqId: string; id?: string }                          // รับของแนบ (ไม่ระบุ = รับทั้งหมด)
  | { t: "mail_delete"; reqId: string; ids?: string[] }                      // ลบ (ไม่ระบุ = ลบที่อ่านแล้วและไม่มีของค้าง)
  | { t: "storage_open"; scope?: "shared" | "char" }                                                            // คลังฝากของรวมของบัญชี: ขอรายการ
  | { t: "storage_put"; reqId: string; item: string; inst?: string; qty: number; scope?: "shared" | "char" }   // ฝาก (อุปกรณ์ระบุ inst · ของซ้อนกองระบุ qty)
  | { t: "storage_take"; reqId: string; id: number; qty: number; scope?: "shared" | "char" }                  // เบิก (id = แถวในคลัง)
  | { t: "storage_expand"; reqId: string; use: "gold" | "card"; scope?: "shared" | "char" }                   // ขยายช่อง +10 (ทอง 50 หรือบัตรขยายคลัง 1 ใบ)
  | { t: "storage_money"; reqId: string; dir: "in" | "out"; amount: number; scope?: "shared" | "char" }      // ฝาก/ถอนเบี้ย (ในคลังรวมไม่เกิน 10,000,000)
  // เทรดตรงระหว่างผู้เล่น (ปิดสวิตช์ TRADE_ENABLED = trade_error DISABLED) · rev = รุ่นของรายการที่ผู้ส่งเห็น (รายการเปลี่ยนแล้วกด "พร้อม" ค้าง = ถูกปฏิเสธ STALE)
  // ดวล PVP 1 ต่อ 1 (ปิดสวิตช์ PVP_ENABLED = duel_error DISABLED) · ใช้เลือดดวลแยกจากเลือดจริง
  | { t: "duel_request"; name: string }
  | { t: "duel_respond"; accept: boolean }
  | { t: "duel_attack" }
  | { t: "duel_forfeit" }
  | { t: "duel_rank" }
  | { t: "trade_request"; name: string }
  | { t: "trade_respond"; accept: boolean }
  | { t: "trade_offer"; stacks: { item: string; qty: number }[]; gear: string[]; money: number }
  | { t: "trade_ready"; rev: number; on: boolean }      // ล็อก/ปลดล็อกข้อเสนอของเรา
  | { t: "trade_confirm"; rev: number; on: boolean }    // ยืนยันเทรด (ทำได้เมื่อทั้งคู่ล็อกแล้ว) · ทั้งคู่ยืนยัน = นับถอยหลังแล้วโอน
  | { t: "trade_cancel" }
  | { t: "mall_open" }   // เปิดร้านทอง: ขอสถานะ (ทอง/ซื้อไปแล้ว/บัตร)
  | { t: "mount_ride"; on?: boolean }   // ขึ้น/ลงสัตว์ขี่ (ไม่ส่ง on = สลับ · คีย์ R)
  | { t: "mount_saddle"; skin: string }   // สวมชุดอาน (ต้องมี)
  | { t: "mount_select"; id: string }   // เลือกตัวขี่ (buffalo/rooster · ต้องมี) · R ขี่ตัวที่เลือก
  | import("./siamPass").SpassClientMsg   // Siam Pass (shared/siamPass.ts)
  | import("./referral").RefClientMsg   // ชวนเพื่อน (shared/referral.ts)
  | { t: "book_open" }   // เปิดสมุดสะสม (สมุดมอน/สมุดปีก): ขอ book_state
  // ฝังการ์ดลงสมุด (shared/cardBook.ts · server คิดใหม่จากของจริงทุกครั้ง · ตอบ cbook_done/cbook_error + book_state)
  | { t: "cbook_embed"; card: string }        // ฝังดาวถัดไป 1 ขั้น
  | { t: "cbook_embed_all"; page: string }    // ฝังทั้งหมดในหน้า (รหัสหน้า BookPage.key · ไม่ใช่ลำดับ)
  | { t: "cbook_dust"; card: string; n?: number }   // ย่อย n ใบ (ค่าเริ่มต้น 1) เป็นผง
  | { t: "cbook_dust_extra"; page: string }   // ย่อยการ์ดที่เกินจำนวนที่ยังต้องใช้ถึง ★5 ทั้งหน้า (รหัสหน้า BookPage.key)
  | { t: "cbook_buy"; key: string }           // แลกผง: card id ในหน้า หรือ item ในร้านผง (DUST_SHOP)
  | { t: "cbook_lock"; card: string; on: boolean }   // ล็อกการ์ดในสมุด (ไม่ถูกฝัง/ย่อย)
  | { t: "cbook_tut" }                        // เห็นคำแนะนำครั้งแรกแล้ว
  | { t: "card_insert"; reqId?: string; card: string; inst: string; idx: number }   // (blacksmith v2) ช่างตีบวก: อุปกรณ์ชิ้นไหนก็ได้ในกระเป๋า/ที่สวม · เบี้ย ดาว × 20,000 · ตอบ card_result/card_error
  | { t: "card_remove"; reqId?: string; inst: string; idx: number }   // (blacksmith v2) ใช้ยันต์ถอดการ์ด 1 ใบ การ์ดคืนกระเป๋า
  | { t: "element_remove"; reqId: string; inst: string; keep: boolean }   // ถอดธาตุอาวุธ (shared/unelementConfig.ts): keep = ใช้ยันต์ถอดธาตุ ได้คัมภีร์ธาตุเดิมคืน
  | { t: "drop_info" }   // ขอสรุปโบนัสดรอป/การ์ด/เบี้ยของตัวเอง (หน้าสเตตัส · ผู้ใช้สั่ง 2026-11-21)
  | { t: "wing_register"; item: string }   // เก็บปีกเข้าสมุด (ปีกในกระเป๋าหายไป · ได้โบนัสถาวร)
  | { t: "wing_unregister"; item: string }   // เอาปีกออกจากสมุด: ปีกกลับเข้ากระเป๋า · เสียโบนัสของปีกนั้น (ผู้ใช้สั่ง 2026-11-01)
  | { t: "mount_open" }   // เปิดหน้าต่างสัตว์ขี่: ขอ mount_state
  | { t: "mall_buy"; product: string; qty?: number; dur?: number; reqId: string }   // ซื้อของร้านทอง (server ตรวจ/หักทอง/ให้ของ)
  // ยักษ์ช่างทอง (ของ T+ · shared/tplusSmith.ts): server ตรวจระยะ NPC / ของ / เบี้ย แล้วสุ่มและหักเองทุกครั้ง · ตอบ tp_res (ui = สถานะล่าสุด)
  | { t: "tp_open" }
  | { t: "tp_enh"; reqId: string; inst: string; luck?: boolean; guard?: boolean }
  | { t: "tp_smelt"; n: number }
  | { t: "tp_inherit"; old: string; inst: string }
  | { t: "tp_transfer"; from: string; to: string; supreme: boolean }
  | { t: "mall_gift_open"; to: string }   // หน้าต่างส่งของขวัญ (shared/mallGift.ts): ขอทอง/สิทธิ์ที่เหลือวันนี้/ของที่เพื่อน (to = user id) มีแล้ว → mall_gift_info
  | { t: "mall_gift"; to: string; product: string; qty?: number; dur?: number; msg?: string; reqId: string }   // ซื้อของร้านทองส่งให้เพื่อนทางจดหมาย (server ตรวจ/หักทอง/สร้างจดหมายในก้อนเดียว)
  | { t: "starter_claim" }   // รับชุดมือใหม่จาก NPC สนับสนุนมือใหม่ (ตัวละครละครั้ง · server ตรวจ/บันทึกเอง)
  | { t: "bot"; potionAt: number; spAt?: number; autoSkill?: boolean; mobs?: string[] | null; radius?: number;
    lootKinds?: string[] | null; lootOff?: string[]; lootMinTier?: number; lootMinQ?: number; lootQs?: number[]; mode?: "loot" | "exp"; atkAll?: boolean; buffOnly?: boolean; keepMp?: number; pk?: boolean; pkOnly?: boolean; pkRevenge?: boolean; autoSell?: boolean; sellQs?: number[]; sellTypes?: string[] | null; vipLoot?: boolean; potion?: "small_first" | "big_first" | "small" | "big" }   // หน้าต่างบอท: radius 0 = ไม่จำกัด · lootKinds = หมวดของที่เก็บ (use/mat/tal/eq · null = ทั้งหมด) · lootOff = ไอเทมที่ไม่เก็บ · mode exp = ตีให้หมดก่อนค่อยเก็บ · atkAll = ตีทุกตัว · buffOnly = ใส่บัฟอย่างเดียว · keepMp = ใช้สกิลโจมตีเมื่อ SP ≥ % // กินยาอัตโนมัติเมื่อเลือดต่ำกว่ากี่ % (0 = ปิด) · spAt = กินยาฟ้า (เติม SP) เมื่อ SP ต่ำกว่ากี่ % (ไม่ส่ง/0 = ปิด) · autoSkill = ตอน auto ตีมอน ให้ใช้สกิลโจมตีที่พร้อมใช้เองด้วย (ไม่ส่ง = คงค่าเดิม) · autoSell = ขายของที่แม่ค้ายารับซื้ออัตโนมัติตอนเก็บ (เฉพาะ VIP · server ตรวจ VIP เอง) · sellQs/sellTypes = ขายอุปกรณ์อัตโนมัติตามสี (0 ขาว 4 เขียว 1 ฟ้า 2 ม่วง 3 ส้ม · ว่าง = ไม่ขาย) / ประเภท (slot · null = ทุกประเภท) · vipLoot = เก็บของอัตโนมัติ VIP (ของเข้ากระเป๋าไม่หล่นพื้น · ไม่ส่ง = คงค่าเดิม)
  | { t: "view"; w: number; h: number }   // ขนาดจอที่เห็น (ช่อง · ครึ่งกว้าง/ครึ่งสูงรวมซูม) → server ส่งการเดิน/ตีของสิ่งที่อยู่นอกจอให้น้อยลง (AOI)
  | { t: "stat_add"; stat: StatKey; amount: number } // ใช้แต้มค่าพลัง (ทีละค่า ของเดิม คงไว้)
  | { t: "stat_batch"; id: string; add: StatBatchAdd } // ใช้แต้มค่าพลังเป็นชุดเดียว (จองแล้วยืนยัน) ทำทั้งหมดหรือไม่ทำเลย · id = รหัสคำขอ (ซ้ำ = ตอบผลเดิม ไม่หักซ้ำ)
  | { t: "talk"; npc: string }         // กดที่ NPC: เดินไปหาแล้วคุย
  | { t: "npc_yes"; npc: string }      // ตอบ "ไป" ในกล่องถามของ NPC (npc_ask) · server ตรวจระยะ/เงื่อนไขซ้ำเอง
  | { t: "quest_accept"; id: string }  // รับเควส (ต้องอยู่ใกล้ NPC)
  | { t: "quest_done"; id: string }    // ส่งเควส รับรางวัล (ต้องอยู่ใกล้ NPC ที่ส่ง)
  | { t: "quest_claim"; id: string }   // รับรางวัลเควสแบบเด้งเอง (server ตรวจว่าเสร็จจริง/ยังไม่เคยรับ · จำกัดอัตรา) ตอบ quest_claimed หรือ quest_error
  | { t: "item_lock"; item: string; inst?: string; on: boolean }   // ล็อก/ปลดล็อกไอเทม (server เก็บใน QuestLog.locks · ตอบ quests)
  | { t: "item_lock_sync"; keys: string[] }   // ครั้งแรก: ส่งค่าล็อกเดิมที่เก็บในเครื่อง (localStorage) มารวม · server รับเฉพาะตอนยังไม่เคยมี locks
  | { t: "npc_warp"; npc: string }   // VIP: วาปไปข้าง NPC (ปุ่มซื้อยา/ตีบวกในกระเป๋า)
  | { t: "cbt_claim"; lv: number }   // กิจกรรม CBT: รับรางวัลขั้นเลเวล lv (shared/cbtEvent.ts · server ตรวจเลเวล/รับซ้ำ)
  | { t: "ach_open" }   // ความสำเร็จ: ขอสถานะล่าสุด (เปิดหน้าต่าง)
  | { t: "rebirth" }   // กดจุติ (หน้าจุติ) · server ตรวจเลเวลตัน/เบี้ย/ดอกบัว หักแล้วให้รางวัลเอง
  | { t: "lotus_craft"; n: number }   // ร้อยกลีบบัวทิพย์ 10 → ดอกบัวจุติ 1 · n ดอก (1–99) · server ตรวจกลีบ/ระยะยายทิพย์
  | { t: "petal_shard_ex"; n: number }   // แลกเศษกลีบบัวทิพย์ 100 → กลีบ 1 · n กลีบ (1–999) · server ตรวจเศษ/ระยะยายทิพย์ · ตอบ lotus_res op "ex"
  | { t: "scale_ex"; piece: string }   // แลกเกล็ดเพชรชาละวัน 1,500 → ชิ้นชุดแดง (helm/armor/boots) · server ตรวจเกล็ด/ระยะ NPC/กระเป๋า
  | { t: "ach_equip"; id: number | null }   // ใส่ฉายา (id ความสำเร็จที่ปลดแล้ว) / null = ถอด
  | { t: "daily_chest"; p: number }    // ชาเลนจ์รายวัน: รับหีบขั้น p แต้ม (20/40/60/80/100 · server ตรวจแต้ม/รับซ้ำ) ตอบ quests + notice
  | { t: "quest_skip"; id: string }    // ข้ามเควส (เฉพาะเควสที่ตั้ง skippable · ไม่ได้รางวัล) ตอบ quests
  | { t: "claimQuest"; id: string }    // รับรางวัลเควสระยะไกล (เฉพาะเควสที่ตั้ง claim:"popup" ครบเป้าแล้ว ไม่ต้องอยู่ใกล้ NPC)
  | { t: "forge_smelt"; reqId: string; insts: string[] }   // หลอมอุปกรณ์สีเดียวกัน T เดียวกัน 5 ชิ้น → หิน (shared/forgeConfig.ts · server ตัดสิน)
  | { t: "forge_up"; reqId: string; inst: string }
  | { t: "pluk_up"; reqId: string; inst: string }   // ปลุกเสก 1 ขั้น (shared/plukConfig.ts)
  | { t: "pluk_craft"; reqId: string; n: number }   // หลอมหินปลุกเสก n ก้อน (หินแดง 10 + เบี้ยต่อก้อน)
  | { t: "yan_state" }   // ขอสถานะลงยันต์ (การันตี/ซื้อผ้ายันต์วันนี้ · shared/yantraConfig.ts)
  | { t: "yan_roll"; reqId: string; inst: string }   // ลงยันต์อาวุธ 1 ครั้ง (ผ้ายันต์ 1 + เบี้ย)
  | { t: "yan_pick"; reqId: string; keep: boolean }   // มียันต์เดิม: คงยันต์เดิม / ใช้ยันต์ใหม่
  | { t: "yan_buy"; reqId: string; n: number }   // ซื้อผ้ายันต์ที่ร้านช่างตีบวก (ราคาขั้นบันได · จำกัดต่อวันต่อบัญชี)
  | { t: "reroll_line"; reqId: string; inst: string; idx: number }   // ช่างตีบวก รีแถวนี้ (ยันต์รีแถว + เบี้ย · shared/rerollConfig.ts)
  | { t: "reroll_all"; reqId: string; inst: string; locks: number[] }   // ช่างตีบวก รีทั้งหมด (ยันต์รีออฟ + ยันต์ล็อคต่อแถวที่ล็อค + เบี้ย)
  | { t: "enhance_move"; reqId: string; from: string; to: string }   // ย้ายตีบวก (shared/enhanceMoveConfig.ts) ชิ้นเดิม → ชิ้นใหม่ช่องเดียวกัน          // อัพสีอุปกรณ์ด้วยหิน 1 ก้อน (ล้ม = เสียหิน ชิ้นคงเดิม)
  | { t: "forge_stone"; reqId: string; stone: string }      // หลอมหิน 5 ก้อน (สีเดียวกัน T เดียวกัน) → หินสีถัดไป T เดียวกัน 1 ก้อน
  | { t: "enhance"; reqId: string; inst: string; luck?: boolean; protect?: boolean }   // ตีบวกอุปกรณ์ชิ้น inst (ตรรกะทั้งหมดอยู่ที่ server)
  | { t: "apply_element"; reqId: string; inst: string; scroll: string; confirmReplace?: boolean }   // ใส่ธาตุให้อาวุธชิ้น inst ด้วยม้วนคาถา scroll (รหัสไอเทม) · ใส่ทับต้องส่ง confirmReplace
  | { t: "equip"; item: string; inst?: string; slot?: string }       // ใส่อุปกรณ์จากกระเป๋า (ช่องว่างช่องแรกที่ใส่ได้ เต็มแล้วสลับกับช่องแรก)
  | { t: "unequip"; slot: SlotKey }    // ถอดอุปกรณ์กลับเข้ากระเป๋า
  | { t: "dash"; dx: number; dy: number }  // แดชไปทิศที่หัน (dx,dy ∈ −1..1) server ตรวจคูลดาวน์ + คิดปลายทางเอง
  | { t: "skill"; id: string; target: string; at?: Cell } // ใช้สกิล (shared/skills.ts) กับมอน: เดินเข้าระยะแล้วใช้ server ตรวจ SP/คูลดาวน์ · สกิลที่เรียน (B2): id = รหัสสกิล, target = มอน (สกิลที่ไม่ต้องมีเป้า ส่ง "" ได้) — ระดับ/อาชีพ/SP/คูลดาวน์ server ตัดสินเอง
  // ---- สกิลที่ต้องเรียน (ขั้น B1 · ทำงานเมื่อ SKILL_LEARN_ENABLED เปิดเท่านั้น) ----
  | { t: "skill_learn"; reqId: string; changes: { skill: string; to: number }[] } // เรียนเป็นชุด: ระดับเป้าหมายต่อสกิล (ไม่มี from) ทำทั้งหมดหรือไม่ทำเลย · reqId ซ้ำ = ผลเดิม
  | { t: "skill_reset"; reqId: string }
  | { t: "hw_exchange"; reqId: string; sel: number[] }   // อีเวนต์ฮาโลวีน: แลกแคนดี้เป็นแต้มกับยักษ์แจกขนม · sel = จำนวนต่อระดับ t1..t5 (server ตรวจของจริง)
  // หน้ากิจกรรมฮาโลวีน (shared/halloweenGacha.ts): เปิดหน้า / ซื้อแต้มด้วยทอง / สุ่ม (ticket = ใช้ตั๋วกาชาแทนแต้ม สุ่ม 1 ครั้ง) / แลกของด้วยเหรียญ / รับรางวัลสะสมหรือภารกิจ
  | { t: "hw_open" }
  | { t: "hw_buy"; reqId: string }
  | { t: "hw_pull"; reqId: string; n: 1 | 10; ticket?: boolean }
  | { t: "hw_shop"; reqId: string; id: string }
  | { t: "hw_claim"; reqId: string; mile?: number; ms?: string }
  // กิจกรรมลอยกระทง (shared/loyEvent.ts · server ตรวจทุกอย่าง · reqId ซ้ำ = ผลเดิม)
  | { t: "loy_open" }
  | { t: "loy_float"; reqId: string; n: 1 | 10 }
  | { t: "loy_ex"; reqId: string; sel: number[] }
  | { t: "loy_buy"; reqId: string }
  | { t: "loy_shop"; reqId: string; id: string }
  | { t: "loy_claim"; reqId: string; ms?: string; mile?: number; tt?: string; top?: number; cls?: string }
  | { t: "loy_pray"; reqId: string }
  | { t: "rest" }   // โหมดพักจอ (client/src/ui/screenRest.ts): ส่งเป็นระยะ = ยังอยู่ ไม่โดนตัดเพราะไม่ได้ขยับ
  | { t: "wb_enter" } | { t: "wb_leave" }   // บอสโลก (shared/worldBoss.ts): เข้าลาน (server ตรวจเวลาเปิด) / ออกกลับเมือง
  | { t: "skill_loadout"; ids: string[] }   // ชุดสกิลที่ใส่ช่อง (โจมตี ≤ 6 บัฟ ≤ 2 · server ตรวจ/เติมเอง · 2026-10-22)
  | { t: "path_choose"; reqId: string; path: string }   // เลือกสายอาชีพ (เลเวล 60 · ครั้งเดียว · เปลี่ยนด้วยรีเซ็ตสกิล) · server ตรวจทั้งหมด ตอบ skill_ok what:"path" หรือ skill_error
  // ---- ระบบอาชีพ (ทำงานเมื่อ CLASS_SYSTEM_ENABLED เปิดเท่านั้น) ----
  | { t: "choose_class"; reqId: string; cls: string }   // เลือกอาชีพที่ครู (ถาวร · server ตรวจเลเวล 10 / ระยะครู / ยังไม่มีอาชีพ แล้วแจกชุด T1 ใน batch เดียว)
  | { t: "shop_buy"; npc: string; item: string; count: number; reqId?: string }   // ซื้อชุดมือใหม่ T1 ที่ npc_weapon (เลเวล 1–9 · ตรวจระยะที่ server)   // รีเซ็ตสกิลทั้งหมด (จ่ายเบี้ย นอกการต่อสู้เท่านั้น)
  | { t: "shop_sell"; npc: string; item: string; count: number; reqId: string; inst?: string };   // ขายวัตถุดิบมอนให้ร้าน (เมื่อเปิด LOOT_SELL_ENABLED · ตรวจของ/ระยะที่ server)

// server → client
export type ServerMsg =
  | { t: "rd_abort" }   // จับคู่แล้วแต่อีกฝ่ายไม่พร้อม: ปิดหน้า VS ไม่วาป
  | { t: "rd_vs"; m: RdMatch; side: "red" | "blue"; now: number }   // หน้า VS (วาปเข้าแมพตอน m.vsAt)
  | { t: "gs_state"; s: GsRoomState }   // ศึกชิงเมือง: สถานะสนาม (ห้อง guildwar-1 · shared/guildSiege.ts)
  | { t: "gs_dots"; d: [number, number, 0 | 1][] }   // แผนที่ย่อ: ช่อง x,y ของผู้เล่นทุกคน (0 = แดง 1 = น้ำเงิน) ทุก 1 วิ
  | { t: "gs_feed"; text: string; side?: "red" | "blue" }   // แถบรายงานเหตุการณ์
  | { t: "gs_dead"; at: number; choices: ("camp" | "top" | "bottom")[] }   // ตายในศึก: เกิดได้เมื่อ at · เลือกจุดเกิด
  | { t: "gs_fx"; k: GsFxKind; x: number; y: number; g?: "outer" | "inner" }   // เอฟเฟกต์ศึก (พิกเซลในแมพ)
  | { t: "gs_result"; r: GsResult }
  | { t: "rd_state"; m: RdMatch; side: "red" | "blue"; ph: "wait" | "count" | "fight" | "gap" | "done"; round: number; wins: { red: number; blue: number }; endsAt: number; now: number; hp: { red: number; blue: number }; pots: number }   // hp = % ×10 (0..1000) · pots = ยาที่ใช้ได้ในยกนี้ของตัวเอง
  | { t: "rd_banner"; kind: "round" | "start" | "ko" | "timeup" | "draw"; round: number; winner?: "red" | "blue" }   // ป้ายกลางจอ
  | { t: "rd_result"; m: RdMatch; side: "red" | "blue"; winner: "red" | "blue" | null; reason: string; wins: { red: number; blue: number }; stats: Record<string, RdStats>; d: { points: number; tokens: number; tierBefore: number; tierAfter: number; streak: number } | null; points: number; tokens: number; backAt: number }   // ผลดวล (d = null: ไม่ได้คิดผล)
  | { t: "tower_open" }   // เดินเข้าบันได "ขึ้นหอคอย" ในล็อบบี้ / กดปุ่มหอคอยในล็อบบี้ → client เปิดหน้าต่างหอคอย
  | { t: "tower_info"; minLevel: number; runsLeft: number; runsMax: number; best: number; start: number; floors: number; leader: boolean; party: TowerMember[] }
  // อยู่ในห้องหอคอย: ชั้น + มอนที่เหลือ + ช่วง (fight สู้ · clear เคลียร์ชั้นแล้วนับถอยหลังขึ้นชั้นถัดไป · wipe ตายหมดนับถอยหลังจบรอบ · done เคลียร์ครบ 100 ชั้น) · secs = วินาทีที่เหลือของ clear/wipe · boss* เฉพาะชั้นบอส (bossHp = เปอร์เซ็นต์เลือด 0–100)
  | { t: "tower"; floor: number; boss: boolean; left: number; total: number; phase: "fight" | "clear" | "wipe" | "done"; secs?: number; bossName?: string; bossHp?: number }
  | { t: "wg_state"; ready: boolean; gold: number; money?: number; owned: string[]; state: import("./wingGacha").WgState }
  | { t: "wg_result"; reqId: string; results: import("./wingGacha").WgPullResult[]; newWings: string[]; refund: number; gold: number; money?: number; owned: string[]; state: import("./wingGacha").WgState }
  | { t: "wg_err"; reqId: string; code: string; text: string }
  | { t: "gc_state"; ready: boolean; gold: number; money: number; dust: number; day: number; st: import("./cardGacha").GcWire }
  | { t: "gc_result"; reqId: string; b: "coin" | "gold"; results: (import("./cardGacha").GcPullResult & { isNew: boolean })[]; gold: number; money: number; day: number; st: import("./cardGacha").GcWire }
  | { t: "gc_done"; op: "equip" | "unequip"; slot: string; card?: string; old?: string; money: number; st: import("./cardGacha").GcWire; day: number }
  | { t: "gc_err"; reqId?: string; code: import("./cardGacha").GcErr; text: string }
  | { t: "dg_ready_state"; started: boolean; goInMs: number; list: { name: string; ready: boolean; here: boolean }[]; canGo: boolean; me: boolean }   // ห้องบอส: รายชื่อ/ใครพร้อม · goInMs > 0 = กำลังนับถอยหลัง · started = บอสเริ่มแล้ว (ซ่อนแผง)
  | { t: "dungeon_again" }   // เริ่มรอบใหม่ในห้องดันเจี้ยนเดิมแล้ว: ปิดหน้าสรุป (แผงพร้อมมากับ dg_ready_state)
  | { t: "dungeon_end"; dname?: string; money?: number; ranking: { name: string; cls: string | null; dmg: number }[]; rank: number; dmg: number; drops: string[]; top: boolean; returnMs: number }   // บอสถ้ำตายร่างสุดท้าย: อันดับดาเมจ + ของที่ได้ + นับถอยหลังกลับเมือง
  | { t: "dg_rooms"; rooms: DgRoomRow[] }
  | { t: "dg_room"; room: DgRoomMeta | null; leader: boolean; members: DgRoomMember[]; reqs?: DgRoomReq[]; myReq?: string | null }   // ห้องดันเจี้ยนที่เราอยู่ (room null + members ว่าง = ไม่ได้อยู่ในห้อง) · reqs = คำขอรอยืนยัน (หัวหน้า) · myReq = รหัสห้องที่เราขอค้างอยู่
  | { t: "dg_stats"; left: number; max: number; level: number; rows: { dg: string; tier: string; n: number; best: number }[]; rank: { dg: string; list: { rank: number; name: string; tier: string; ms: number; cls: string[] }[]; me: { rank: number; name: string; tier: string; ms: number; cls: string[] } | null } | null;
      /** อันดับทุกดัน (คีย์ = ดัน · list ว่าง = ยังไม่มีใครเคลียร์) · adg/adgMax = รอบสระอโนดาตที่เหลือวันนี้ · rb = จุติ */
      ranks?: Record<string, { list: { rank: number; name: string; tier: string; ms: number; cls: string[] }[]; me: { rank: number; name: string; tier: string; ms: number; cls: string[] } | null }>; adg?: number; adgMax?: number; rb?: number }   // แท็บสถิติ + สิทธิ์เข้าวันนี้ (left/max) · rows = ครั้ง/เวลาดีที่สุดต่อ ดัน+ระดับ · rank = อันดับเร็วสุดรายสัปดาห์ของดัน dg
  | { t: "tower_rank"; list: TowerRankRow[]; me: { rank: number; best: number; ms?: number } | null; resetAt?: number }   // อันดับสูงสุดของเซิร์ฟเวอร์ + อันดับของตัวเอง (null = ยังไม่เคยเคลียร์ชั้นไหน)
  | { t: "tower_dmg"; list: TowerDmgRow[] }   // ดาเมจที่แต่ละคนในห้องทำกับมอนในรอบนี้ เรียงมากไปน้อย (ปาร์ตี้)
  | { t: "tower_end"; result: "wipe" | "win"; floor: number; boxes: number[]; start: number; runsLeft: number; runsMax: number; dmg: TowerDmgRow[] }   // จบรอบ: ชั้นไกลสุด · ชั้นบอสที่ได้กล่องรอบนี้ · จุดเซฟใหม่ · รอบที่เหลือ → หน้าสรุป
  | { t: "ach_state"; s: import("./achievements").AchWire; fresh?: number[] }   // ความสำเร็จของตัวเอง · fresh = เพิ่งปลด (แจ้งเตือน + จุดแดง)
  | { t: "title"; id: string; title: number | null }   // ผู้เล่น id ใส่/ถอดฉายา (ทุกคนในแมพเห็นทันที)
  | { t: "premium"; gold: number; petUntil: number }   // ทอง (สกุลเงินพิเศษ) + วันหมดอายุสัตว์เลี้ยง (ms · 0 = ไม่หมดอายุ) — ส่งตอนเข้าเกมและเมื่อเติม/ซื้อ (เฉพาะเมื่อรัน migration 0023 แล้ว)
  | { t: "daily"; claims: number; canClaim: boolean; y?: number; m?: number; days?: number; date?: number; nextAt?: number; got?: number }   // สถานะรางวัลล็อกอิน 30 วัน (shared/dailyLogin.ts dailyView): claims = ช่องที่รับแล้วในรอบ (เดือน) นี้ · got = ช่องที่เพิ่งรับ (เปิดหน้าต่างรับรางวัล) · ส่งตอนเข้าแมพ/หลังรับ/เมื่อขอ
  | { t: "welcome"; seq?: number; ch?: number; map: string; you: string; entities: EntityState[]; self: PlayerStats; ground: GroundItem[]; inv: InvItem[]; quests: QuestLog }
  | { t: "spawn"; e: EntityState }
  | { t: "look"; e: EntityState }   // รูปลักษณ์ผู้เล่นเปลี่ยน (บัตรเปลี่ยนเพศ): ทุกคนในแมพสร้างตัวละครนี้ใหม่ · ตัวเองด้วย
  | { t: "despawn"; id: string }
  | { t: "move"; id: string; from: Cell; path: Cell[]; moveMs: number }
  | { t: "proc"; src: string; dst: string; id: string; name: string; color: number }   // ผลพิเศษของอาวุธติดตอนตีธรรมดาโดน (shared/weaponProcs.ts) · ไว้แสดงเอฟเฟกต์/ข้อความ
  | { t: "hit"; src: string; dst: string; dmg: number; crit: boolean; hp: number; miss?: boolean; element?: Element; advantage?: 1 | 0 | -1; comboPoint?: true; tick?: true; tk?: string; absorbed?: number; skill?: true } // comboPoint = ลูกที่จุดคอมโบ · tick = ดาเมจต่อเนื่อง (ไหม้) · absorbed = โล่ดูดซับ (S3) · element = ธาตุของสิ่งที่ตี (ไร้ธาตุ = ไม่ส่ง) · advantage = ได้เปรียบ 1 / เป็นกลาง 0 / เสียเปรียบ -1 (server คำนวณ)
  | { t: "dash"; id: string; from: Cell; to: Cell; element?: Element } // ผู้เล่นแดช: เล่นท่าตามเวลาเฟรม (shared/dash.ts) แล้วอยู่ที่ to · element = ธาตุอาวุธ (สีเงา)
  | { t: "die"; id: string }
  | { t: "boss_timer"; type: string; ms: number }   // บอสในแมพตาย: นับถอยหลังเกิดใหม่ (ms ที่เหลือ) แสดงกลางโซนบอส · ผู้ใช้ขอ 2026-10-19
  | { t: "mob_skill"; id: string; skill: string; name: string; anim: string; x: number; y: number; radius: number; windupMs: number; animMs: number; dx?: number; dy?: number; len?: number; areas?: { x: number; y: number; r: number }[]; cone?: { dx: number; dy: number; range: number; angle: number }; rage?: boolean; burst?: boolean; burnMs?: number; hits?: number; hitGapMs?: number; summon?: boolean; marks?: string[] } // บอสร่ายสกิล · marks = id ผู้เล่นที่ถูกติดกรง (กรงอัสนี): เล่นท่า anim · วงเตือนรัศมี radius ช่อง ที่ช่อง (x,y) นาน windupMs ก่อนดาเมจ (ภาพเท่านั้น · ดาเมจมาเป็นข้อความ hit)
  | { t: "dead"; id: string; cause: string }           // ผู้เล่นเลือดหมด สลบอยู่กับที่ (cause = สาเหตุ เช่น "ปูแดง Lv.3 โจมตี")
  | { t: "respawn"; id: string; x: number; y: number } // กดกลับเมืองแล้ว → ฟื้นที่จุดเกิด
  | { t: "arena_kill"; killer: string; victim: string }   // แมพนัว: ใครฆ่าใคร (ส่งทุกคนในห้อง)
  | { t: "arena_board"; rows: { name: string; kills: number }[] }   // แมพนัว: อันดับคนฆ่าเยอะสุดวันนี้
  | { t: "revive_offer"; cost: number; autoMs: number; vipFree?: number; pkTown?: true; noRev?: string }   // noRev = คืนชีพที่เดิมไม่ได้ (สระอโนดาต) พร้อมเหตุผล   // pkTown = ตายจาก PK ครบ PK_DEATHS_TO_TOWN ครั้ง: คืนชีพที่เดิมไม่ได้ ต้องกลับเมือง   // vipFree = สิทธิ์ VIP เกิดที่เดิมฟรีที่เหลือวันนี้ (มีเฉพาะ VIP)   // ส่งให้เจ้าตัวหลัง dead (เมื่อเปิด DEATH_REVIVE_ENABLED): ราคาคืนชีพ (0 = ฟรี) + ไม่เลือกภายใน autoMs = กลับเมืองให้เอง
  | { t: "revive_ok"; reqId: string; spent: number }       // คืนชีพที่เดิมสำเร็จ (ตามด้วย respawn / stats)
  | { t: "revive_error"; reqId: string; code: ReviveErrorCode }   // ไม่มีอะไรเปลี่ยน (ยังสลบอยู่ เบี้ยไม่หัก)
  | { t: "exp"; x: number; y: number; exp: number; money: number } // ส่งให้คนที่ตีมอนตาย: ได้ EXP/เบี้ยเท่าไหร่ (x,y = ช่องที่มอนตาย)
  | { t: "notice"; text: string } // ข้อความแจ้งผู้เล่น เช่น "เส้นทางนี้ยังไม่เปิด"
  | { t: "heal"; id: string; amount: number } // ผู้เล่นกินยา (ทุกคนเห็นตัวเลขเขียว)
  | { t: "drop"; g: GroundItem }          // ของหล่นบนพื้น
  | { t: "picked"; id: string; by: string; pet?: boolean } // ของบนพื้นถูกเก็บแล้ว (by = id ผู้เล่นที่เก็บ · pet = สัตว์เลี้ยงเก็บ)
  | { t: "pickup_start"; id: string; gid: string } // ผู้เล่น id ถึงของ gid แล้ว เริ่มท่าก้มเก็บ (ของหายตอน picked)
  | { t: "enhance_result"; reqId: string; inst: string; from: number; to: number; outcome: EnhanceOutcome; spent: EnhanceSpent }   // ผลตีบวก (บันทึก D1 สำเร็จแล้ว)
  | { t: "enhance_error"; reqId: string; code: EnhanceErrorCode }
  | { t: "box_open"; item: string; money: number; got: { item: string; count: number }[]; n?: number }   // เปิดกล่อง (กล่องสุ่มหอคอย ฯลฯ): ป๊อปอัพบอกของที่สุ่มได้ (ผู้ใช้สั่ง 2026-10-27)
  | { t: "reroll_result"; reqId: string; inst: string; roll: GearRoll; changed: number[]; cost: number }   // รีออฟสำเร็จ (บันทึกแล้ว) · changed = แถวที่เปลี่ยน
  | { t: "reroll_error"; reqId: string; code: import("./rerollConfig").RerollErrorCode }
  | { t: "enhance_move_result"; reqId: string; from: string; to: string; level: number; yantra: string; cost: number }   // ย้ายตีบวกสำเร็จ (บันทึก D1 แล้ว)
  | { t: "enhance_move_error"; reqId: string; code: import("./enhanceMoveConfig").MoveErrorCode }
  | { t: "forge_result"; reqId: string; kind: "smelt" | "up" | "stone"; from_stone?: string; success: boolean; stone: string; inst?: string; from?: number; to?: number; roll?: GearRoll }   // ผลหลอม/อัพสี (บันทึก D1 แล้ว)
  | { t: "forge_error"; reqId: string; code: ForgeErrorCode }
  | { t: "pluk_result"; reqId: string; kind: "up"; success: boolean; inst: string; from: number; to: number; fails: number; roll: GearRoll; cost: number; stone: string }   // ผลปลุกเสก (บันทึกแล้ว) · fails = แต้มโชคหลังครั้งนี้
  | { t: "pluk_result"; reqId: string; kind: "craft"; n: number; got: number; bonus: number; bound: number; cost: number }   // ผลหลอมหิน (ของเข้ากระเป๋าแล้ว) · bound = จำนวนที่ผูกตัว
  | { t: "pluk_error"; reqId: string; code: import("./plukConfig").PlukErr }
  | { t: "yan_state"; pity: number; bought: number; pend: { inst: string; y: import("./yantraConfig").YanRoll } | null }   // pity = สุ่มไปแล้วกี่ครั้งที่ไม่ได้ล้ำค่าขึ้นไป · bought = ซื้อผ้ายันต์วันนี้แล้วกี่ผืน
  | { t: "yan_result"; reqId: string; kind: "roll"; inst: string; y: import("./yantraConfig").YanRoll; old: import("./yantraConfig").YanRoll | null; applied: boolean; forced: boolean; pity: number; cost: number }   // applied = ลงแล้ว (ไม่มียันต์เดิม) · false = รอเลือก yan_pick
  | { t: "yan_result"; reqId: string; kind: "pick"; inst: string; keep: boolean; y: import("./yantraConfig").YanRoll | null }   // y = ยันต์ที่อยู่บนอาวุธหลังเลือก
  | { t: "yan_result"; reqId: string; kind: "buy"; n: number; cost: number; bought: number }
  | { t: "yan_error"; reqId: string; code: import("./yantraConfig").YanErr }
  | { t: "apply_element_result"; reqId: string; inst: string; from: Element | null; to: Element; scroll: string }   // ใส่ธาตุสำเร็จ (บันทึก D1 แล้ว) ใช้ม้วนคาถา 1 ใบ
  | { t: "apply_element_error"; reqId: string; code: ElementErrorCode }
  | { t: "market_state"; ready: boolean; money: number; used: number; max: number; mail: number }
  | { t: "market_page"; reqId: string; rows: MarketRow[]; total: number; page: number; pages: number; item?: string }
  | { t: "market_quote_r"; item: string; listed: number; lowest: number; median: number; min: number; max: number; ref: number }
  | { t: "market_mine_r"; rows: MarketMine[]; used: number; max: number }
  | { t: "market_mailbox_r"; rows: MarketMailRow[] }
  | { t: "mail_list_r"; rows: import("./mailConfig").MailView[]; max: number }
  | { t: "mail_unread"; n: number }                                         // ป้ายแดงปุ่มจดหมาย (ยังไม่อ่าน + ของค้างรับ)
  | { t: "mail_ok"; reqId: string; op: "claim" | "delete"; info?: string }
  | { t: "mail_err"; reqId: string; code: import("./mailConfig").MailErrCode }
  | { t: "market_hist_r"; rows: MarketHistRow[] }
  | { t: "market_ok"; reqId: string; op: string; money: number; info?: string }
  | { t: "market_error"; reqId: string; code: string }
  | { t: "storage_state"; ready: boolean; rows: StorageRow[]; max: number; scope?: "shared" | "char"; meta?: StorageMeta }
  | { t: "storage_ok"; reqId: string; op: "put" | "take" | "expand" | "money"; rows: StorageRow[]; max: number; scope?: "shared" | "char"; meta?: StorageMeta }
  | { t: "storage_error"; reqId: string; code: string }
  | { t: "duel_invite"; from: string; ttlMs: number }
  | { t: "duel_state"; phase: "countdown" | "fight"; opponent: string; myHp: number; myMax: number; oppHp: number; oppMax: number; startsInMs: number; endsInMs: number }
  | { t: "duel_hit"; byMe: boolean; dmg: number; crit: boolean; miss: boolean; myHp: number; oppHp: number }   // มุมมองของผู้รับ: byMe = เราเป็นฝ่ายตี · เลือดดวลหลังโดนของทั้งสองฝั่ง
  | { t: "duel_end"; result: DuelResult; reason: DuelEndReason }
  | { t: "duel_error"; code: DuelErrorCode }
  | { t: "duel_rank_list"; rows: { rank: number; name: string; rating: number; wins: number; losses: number }[]; me: { rating: number; wins: number; losses: number } | null }
  | { t: "trade_invite"; from: string; ttlMs: number }
  | { t: "trade_state"; partner: string; rev: number; mine: TradeSideView; theirs: TradeSideView; countdownEnd?: number; dailyLeft?: number; feePct?: number }   // countdownEnd = เวลา server (ms) ที่จะโอน (ไม่มี = ยังไม่นับ)
  | { t: "trade_daily"; left: number }   // โควตาเทรดวันนี้ที่เหลือ (ส่งตอนเข้าเกม/หลังเทรด)
  | { t: "trade_closed"; reason: TradeCloseReason }
  | { t: "trade_error"; code: TradeErrorCode }
  | { t: "starter_ui"; npc: string; claimed: boolean; got?: boolean }   // NPC สนับสนุนมือใหม่: รับไปแล้วหรือยัง (got = เพิ่งรับสำเร็จ)
  | { t: "kwave"; id: string; to: { x: number; y: number } }   // กุมารทองร่างล่ำปล่อยคลื่นพลัง (ภาพ) จากผี id ไปช่อง to · ดาเมจมาเป็น hit ตามปกติ
  | { t: "mount"; id: string; skin: string | null }   // ผู้เล่นคนนี้ขึ้นขี่ (skin = ชุดอานควาย · "rooster" = ไก่ชนยักษ์) / ลงจากหลัง (null)
  | import("./siamPass").SpassServerMsg   // Siam Pass (shared/siamPass.ts)
  | import("./referral").RefServerMsg   // ชวนเพื่อน (shared/referral.ts)
  | { t: "book_state"; s: import("./cardConfig").BookState }
  | { t: "cbook_done"; op: "embed" | "embed_all" | "dust" | "dust_extra" | "buy"; steps: import("./cardBook").EmbedStep[]; dust: number; cost: number; item?: string; cards: number; lvFrom?: number; lvTo?: number; unlocked?: string[] }   // ฝัง/ย่อย/แลกสำเร็จ (บันทึกแล้ว · book_state ตามมาก่อน)
  | { t: "cbook_error"; code: import("./cardBook").BookErr }
  | { t: "card_result"; reqId: string; op: "insert" | "remove"; inst: string; card: string; cost: number }   // ใส่/ถอดการ์ดสำเร็จ (บันทึกแล้ว · ตามด้วย inv/stats/book_state)
  | { t: "card_error"; reqId: string; code: import("./cardConfig").CardErrorCode }
  | { t: "unelem_result"; reqId: string; inst: string; from: string; keep: boolean; scroll: string | null; cost: number }   // ถอดธาตุสำเร็จ
  | { t: "unelem_error"; reqId: string; code: import("./unelementConfig").UnelemErrorCode }   // สมุดสะสม (shared/cardConfig.ts)
  | { t: "mount_state"; s: import("./mountConfig").MountState }   // สถานะสัตว์ขี่ของตัวเอง (หน้าต่างสัตว์ขี่ · ส่งตอนเข้าแมพ/เปลี่ยน/เปิดหน้าต่าง)
  | { t: "costume"; id: string; kind: "garuda" | "monk" | "bangrachan" | "royal" | "boran" | null }   // ผู้เล่นคนนี้ใส่/ถอดสกินชุด
  | { t: "wskin"; id: string; on: boolean; kind?: WeaponSkinKind }   // ผู้เล่นคนนี้ใส่/ถอดสกินอาวุธ (client วาดเอฟเฟกต์ที่อาวุธ + เลขดาเมจชุดสกิน)
  | { t: "nameplate"; id: string; kind: string | null }   // กรอบชื่อของผู้เล่นคนนี้เปลี่ยน (null = ถอด)
  | { t: "wing"; id: string; on: boolean; kind?: string }   // ผู้เล่นคนนี้ซื้อ/มีปีกคริสตัลจันทรา (client วาดปีก+ออร่าฟ้า)
  | { t: "drop_info"; groups: DropInfoGroup[]; notes: string[] }   // ตอบ drop_info: ค่าที่ใช้ในสูตรจริง ณ ตอนนี้
  | { t: "perks"; list: PerkWire[] }   // โบนัสต่อเนื่องของตัวเอง (บัฟกิลด์ · ปีกที่สวม) ทั้งรายการ ส่งตอนเข้าแมพและเมื่อเปลี่ยน · แสดงผลอย่างเดียว (shared/perkModel.ts)
  | { t: "gtag"; id: string; tag: string | null }   // ผู้เล่นคนนี้เข้า/ออกกิลด์ → ป้ายคำย่อกิลด์หน้าชื่อ
  | { t: "vip"; id: string; on: boolean }   // ผู้เล่นคนนี้เปิด/ปิดสถานะ VIP (ซื้อบัตร/บัตรหมดอายุ) → ป้ายหน้าชื่อ
  | { t: "exp_boost"; ms: number }   // เวลาบัตรเพิ่ม EXP ที่เหลือ (ms · นับเฉพาะตอนออนไลน์) ส่งตอนใช้บัตร → ป้ายนับถอยหลัง
  | { t: "drop_boost"; ms: number }   // เวลาบัตร x2 ดรอปที่เหลือ (ms · 0 = หมด) ส่งตอนเข้าแมพ/ใช้บัตร/หมดเวลา
  | { t: "mall_state"; ready: boolean; gold: number; counts: Record<string, number>; cardUntil: number; boostMs: number }
  | { t: "mall_ok"; reqId: string; product: string; qty: number; gold: number }
  | { t: "mall_error"; reqId: string; code: string }
  | { t: "tp_ui"; ui: TpUi }   // คุยกับยักษ์ช่างทอง → เปิดหน้าต่าง (ของ T+ ทั้งตัว + ของเก่าที่ตีแล้ว + วัสดุ)
  | { t: "tp_res"; kind: "enh" | "smelt" | "inherit" | "transfer"; ok: boolean; err?: string; reqId?: string; inst?: string; from?: number; to?: number; outcome?: "success" | "fail_keep" | "fail_drop" | "fail_protected"; rate?: number; n?: number; bars?: number; bia?: number; luck?: number; guard?: number; ui: TpUi }
  | { t: "mall_gift_info"; to: string; ready: boolean; gold: number; left: number; owned: string[]; code?: string }   // owned = id สินค้าที่ผู้รับมีแล้ว (ส่งไม่ได้) · code = เหตุที่ส่งไม่ได้เลย (NOT_FRIENDS / FRIEND_TOO_NEW / DAILY_LIMIT ...)
  | { t: "mall_gift_ok"; reqId: string; to: string; product: string; qty: number; gold: number; left: number }
  | { t: "mall_gift_error"; reqId: string; code: string }
  | { t: "inv"; items: InvItem[] }          // กระเป๋าของเราเปลี่ยน
  | { t: "inv_d"; set: InvItem[]; del: string[] }   // กระเป๋าเปลี่ยน (ส่งเฉพาะรายการที่เปลี่ยน · client ที่ต่อด้วย iv=1): set = แทน/เพิ่มทั้งรายการของ item นั้น · del = item ที่หมดแล้ว · ฐานคือ inv ใน welcome/inv ล่าสุด
  | { t: "expire"; id: string }             // ของบนพื้นหมดเวลา หายไป
  | { t: "stats"; self: PlayerStats }
  | { t: "stats_d"; set: Partial<PlayerStats>; del: string[] }   // ค่าสถานะเฉพาะช่องที่เปลี่ยน (client ที่ต่อด้วย sd=1 · ฐาน = self ใน welcome/stats ล่าสุด)
  | { t: "stat_ok"; id: string }                      // stat_batch สำเร็จ (ตามด้วย stats ค่าใหม่) · id เดียวกับคำขอ
  | { t: "stat_error"; id: string; code: StatErrorCode } // stat_batch ไม่ผ่าน ไม่มีอะไรเปลี่ยน
  | { t: "target"; id: string | null }
  | { t: "bot_report"; r: import("./botStamina").BotReport }   // รายงานบอทออฟไลน์ตอนเข้าเกม (แทนข้อความ notice เดิม)
  | { t: "bot_stamina"; leftMs: number; limitMs: number }   // สตามิน่าบอทวันนี้ที่เหลือ (shared/botStamina.ts) · ส่งตอนเข้าเกม/เปิด auto/ทุก 1 นาทีขณะบอท/หมด
  | { t: "auto"; on: boolean; cx?: number; cy?: number; r?: number }   // r = 0 → ไม่จำกัด (ไม่วาดวง)   // cx,cy,r = จุดศูนย์กลางวงบอท (ช่อง) + รัศมี ตอนเปิด auto (ไม่ใส่ = ไม่มีวง)
  | { t: "quests"; log: QuestLog }                    // สถานะเควสของเราเปลี่ยน
  | { t: "npc_ask"; npc: string; title: string; text: string; ok: string }   // NPC ถามก่อนทำ (เช่น เทพธิดาพาไปลานบัวทิพย์) · กดตกลง = ส่ง npc_yes
  | { t: "dialog"; npc: string; stage: "offer" | "progress" | "done" | "idle"; quest: string | null } // เปิดหน้าคุยกับ NPC
  | { t: "quest_offer"; id: string }                  // server เสนอเควสใหม่ (เด้งเอง) ครั้งเดียวต่อเควสต่อการเชื่อมต่อ · ตอบด้วย quest_accept {id}
  | { t: "quest_progress"; id: string; n: number }    // ความคืบหน้าเควสที่รับอยู่ (นับที่ server)
  | { t: "quest_complete"; id: string }               // ทำครบแล้ว รอรับรางวัล (quest_claim)
  | { t: "quest_claimed"; id: string; rewards: { exp: number; money: number; items: InvItem[] } } // รับรางวัลสำเร็จ
  | { t: "quest_error"; id: string; code: QuestErrorCode } // quest_accept/quest_claim ไม่ผ่าน ไม่มีอะไรเปลี่ยน
  | { t: "quest_reward"; id: string; exp: number; money: number; items: InvItem[]; next?: string[] } // ส่งเควสสำเร็จ (next = เควสถัดไปที่ถูกรับให้อัตโนมัติ)
  | { t: "exp_gain"; amount: number; exp: number; expNext: number; level: number; party?: { n: number } } // party = มีเฉพาะตอนแบ่ง EXP ปาตี้จริง (n = จำนวนสมาชิกที่ได้ส่วนแบ่ง รวมตัวเอง) ไม่ได้อยู่ปาตี้ = ไม่มี field นี้ · ได้ EXP (ค่าหลังได้แล้ว) ส่งให้เจ้าตัว
  | { t: "level_up"; id: string; level: number }    // เลเวลขึ้น ส่งทุกคนในแมพ (เห็นแสงรอบตัว)
  | { t: "skill_hit"; src: string; dst: string; skill: string; hits: { dmg: number; crit: boolean; miss: boolean; comboPoint?: true }[]; hp: number; element?: Element; advantage?: 1 | 0 | -1; /** คูลดาวน์จริงของผู้ใช้ (สกิลเริ่มต้นที่ไม่มีข้อความ cast · หลังยันต์สมาธิ/หงส์ทอง) */ cd?: number } // ใช้สกิลโดน (ทุกคนเห็น)
  // ---- สกิลบอสถ้ำกระจกมายา (shared/bossSkills.ts · server ตัดสินทั้งหมด · client วาดตามแผนที่ server ส่ง) ----
  | { t: "boss_skill_start"; boss: string; skill: string; name: string; startAt: number; srvNow: number; seed: number; plan: BossCastPlan; element: BossElement; form: number }   // startAt = เวลา server (ms) ที่เริ่มนับเวลาเตือน · srvNow = เวลา server ตอนส่ง · เอฟเฟกต์เริ่มจาก startAt ไม่ใช่เวลารับ
  | { t: "boss_skill_hit"; boss: string; skill: string; id: string; dmg: number; hp: number; shape: number; at: number }   // ผู้เล่น id โดนจริง (server ตัดสิน) · hp = เลือดหลังโดน
  | { t: "boss_skill_cancel"; boss: string; skill: string; reason: "cut" | "form" | "reset"; stunMs: number }              // ตัดชาร์จสำเร็จ (บอสสตัน stunMs) / เปลี่ยนร่าง / ห้องรีเซ็ต
  | { t: "boss_cut"; boss: string; gauge: number; need: number }                                                              // ความคืบหน้าเกจตัดชาร์จระเบิดแกนรุ้ง (ส่งทุก ~200ms ระหว่างชาร์จ)
  | { t: "boss_element"; boss: string; element: BossElement; at: number }                                                    // ธาตุบอสเปลี่ยน (ปริซึมเปลี่ยนธาตุ จบท่า) · ส่งตอนผู้เล่นเข้าห้องด้วย
  | { t: "boss_shield"; boss: string; hp: number; max: number; until: number; state: "up" | "broken" | "healed" | "end"; heal?: number }   // โล่บอส (บอสโลก ม่านน้ำ): up = กาง/เหลือ hp · broken = แตก · healed = ครบเวลาไม่แตก บอสฟื้น heal · end = ล้าง
  | { t: "boss_form"; boss: string; form: number; hp: number; maxHp: number; at: number; transformMs: number }              // บอสเปลี่ยนร่าง: เลือดเต็มของร่างใหม่ · ช่วง transformMs บอสไม่ร่าย
  | { t: "mob_hp"; id: string; hp: number }               // เลือดมอนฟื้นเอง (MONSTER_REGEN_ENABLED) ส่งให้ทุกคนในแมพ
  | { t: "regen"; hp: number; sp: number }          // ฟื้นเอง (เฉพาะเจ้าตัว) ตัวเลขลอยเหนือหัว
  | { t: "warp"; map: string; name: string; seq?: number; ch?: number; keep?: boolean }          // เดินเข้าทางออก → ย้ายแมพ (server ปิด socket ด้วย CLOSE_WARP) client ต่อใหม่
  // ---- ธาตุ ช่วง S2 (ทุกเวลา = "เหลืออีกกี่ ms ณ ตอนส่ง" ตามนาฬิกา server ไม่ใช่เวลา epoch) ----
  | { t: "aura"; id: string; auras: { element: Element; remainMs: number; refreshed?: boolean }[] } // ออร่าบนมอน: ส่งทั้งรายการ (เรียงเก่า→ใหม่) เมื่อเปลี่ยน (ติดใหม่/ต่อซ้ำ/หมดอายุ) รวมต่อมอนต่อ tick
  | { t: "combo"; id: string; kind: ComboKind; a: Element; b: Element; mul?: number; magicBonus?: number; by: string } // a = ธาตุที่ตี, b = ธาตุของออร่าที่ใช้, by = ผู้โจมตี
  | { t: "status"; id: string; kind: "frozen" | "burn" | "lava"; remainMs: number } // remainMs = 0 หมายถึงเลิก
  | { t: "fx"; id: string; list: StatusWire[] }   // สถานะบัฟ/ดีบัฟของ entity (ทั้งรายการ ส่งเมื่อเปลี่ยน · list ว่าง = ไม่มีแล้ว · ms = เหลืออีกกี่ ms ณ ตอนส่ง) — ส่งเมื่อ STATUS_EFFECTS_ENABLED เปิดเท่านั้น
  | PetsStateMsg
  | { t: "pets_error"; code: string }
  | { t: "pets_note"; text: string }   // เช่น ให้อาหารแล้ว/สนิทเลเวลอัป/สัตว์หิว
  | { t: "pet_owned"; pets: string[] }   // สัตว์เลี้ยงที่ผู้เล่นสวมได้ (ส่งเฉพาะเจ้าของ)
  | { t: "pet"; id: string; pet: string | null; name?: string }   // ผู้เล่น id มี/ไม่มีสัตว์เลี้ยง (ส่งหลังโหลดตอนเข้าแมพ · ผู้เล่นอื่นเห็นด้วย)
  | { t: "cast"; src: string; skill: string; name?: string; lv: number; cd?: number; dst?: string; tg?: string[]; to?: Cell; at?: Cell; zone?: { x: number; y: number; r: number; ms: number } } // ใช้สกิลที่เรียน (B2) สำเร็จ: ผลดาเมจ/ฟื้นส่งเป็น hit/heal ตามปกติ · to = ช่องที่พุ่งไปถึง (พุ่งแทง) · zone = วงที่พื้น
  | { t: "shield"; id: string; remain: number; remainMs: number } // โล่ผลึกศิลาของผู้เล่น (ช่วง S3 กำหนดรูปแบบไว้ก่อน)
  | { t: "wb_state"; phase: "wait" | "fight" | "killed" | "fled"; boss: string; spawnAt: number; endAt: number; hp: number; maxHp: number; top: { name: string; dmg: number }[]; me: { rank: number; dmg: number } | null; n: number }   // บอสโลก: สถานะในลาน (ส่งทุก 1 วิ)
  | { t: "wb_result"; outcome: "killed" | "fled"; top: { rank: number; name: string; dmg: number }[]; me: { rank: number; dmg: number; reward: string | null } | null; leaveMs: number }   // บอสโลกจบ: อันดับดาเมจ
  | { t: "skills"; defs: SkillWire[]; /** ลดคูลดาวน์จากสาย (%) · defs.cooldownSec หักแล้ว */ cdr?: number; levels: Record<string, number>; points: SkillPoints; resetCost: number; loadout?: string[]; loadoutSaved?: boolean; path?: string | null; paths?: PathWire[]; pathInfo?: { spent: number; tier: number; steps: number[]; unlock: number } } // สกิลที่เรียนได้ + ระดับที่เรียน + แต้ม (ส่งตอน welcome/หลังเรียน/รีเซ็ต/เลเวลขึ้น · ไม่ส่งเลยเมื่อสวิตช์ปิด)
  | { t: "skill_ok"; reqId: string; what: "learn" | "reset" | "path" }   // ตามด้วย skills ค่าใหม่
  | { t: "skill_error"; reqId: string; code: SkillErrorCode }     // ไม่มีอะไรเปลี่ยน
  // ---- ระบบอาชีพ ----
  | { t: "class_dialog"; npc: string; state: "low" | "offer" | "own" | "other"; cls: ClassId; have: ClassId | null }   // กดคุยกับครู (แทน dialog เควส) · ส่งเมื่อสวิตช์เปิดเท่านั้น
  | { t: "class_ok"; reqId: string; cls: ClassId }                 // เลือกอาชีพสำเร็จ (ตามด้วย inv / stats)
  | { t: "class_error"; reqId: string; code: ClassErrorCode }      // ไม่มีอะไรเปลี่ยน
  | { t: "shop_open"; npc: string; items: { item: string; price: number; minLevel?: number }[]; title?: string; sell?: { item: string; price: number; count: number }[]; buys?: { item: string; price: number }[]; sellGear?: { inst: string; item: string; price: number; enhance?: number; q?: number }[] }   // buys = รายการที่ร้านรับซื้อในแมพนี้ (ของที่มอนแมพนี้ดรอป) แสดงให้ผู้เล่นรู้ว่าต้องเก็บอะไรมาขาย · กดคุยกับพ่อค้าอาวุธตอนเลเวล 1–9 (ร้านชุดมือใหม่)
  | { t: "shop_ok"; item: string; count: number; reqId?: string }
  | { t: "shop_sold"; item: string; count: number; gain: number; reqId: string; inst?: string }   // ขายสำเร็จ (ตามด้วย inv / stats)
  | { t: "shop_error"; code: ShopErrorCode; reqId?: string }
  | { t: "enhance_open"; npc: string }   // คุยกับช่างตีบวก → ให้ client เปิดหน้าตีบวก
  | { t: "hw_state"; pts: number; open: boolean; exchange: boolean; left: number; cap: number }   // แต้มแคนดี้ฮาโลวีน · open = เปิดหน้าแลก (คุยยักษ์แจกขนม) · exchange = ตอนนี้แลกได้ไหม · left/cap = โควตาแลกวันนี้ที่เหลือ/ต่อวัน
  | { t: "hw_result"; reqId: string; ok: boolean; pts?: number; got?: number; code?: string }   // ผลแลกแคนดี้
  | { t: "hw_ev"; v: HwView }   // ข้อมูลหน้ากิจกรรมฮาโลวีน
  | { t: "hw_pulled"; reqId: string; results: HwPullOut[]; bonus: number; v: HwView }   // ผลสุ่มกาชา (bonus = เหรียญแลกที่แถม)
  | { t: "hw_ok"; reqId: string; text: string; v: HwView }   // ซื้อแต้ม/แลกของ/รับรางวัลสำเร็จ
  | { t: "hw_err"; reqId: string; code: string; text: string }
  | { t: "loy_ev"; v: LoyView; npc?: boolean }   // ข้อมูลหน้ากิจกรรมลอยกระทง · npc = คุยกับนางยักษ์นพมาศ (เปิดหน้าต่าง + กล่องอธิษฐาน)
  | { t: "loy_floated"; reqId: string; results: LoyFloatOut[]; v: LoyView }
  | { t: "loy_ok"; reqId: string; text: string; v: LoyView; got?: { item: string; count: number }[] }
  | { t: "loy_err"; reqId: string; code: string; text: string }
  | { t: "rebirth_res"; ok: boolean; rb: number; err?: string }   // ผลจุติ (สำเร็จ = เล่นคัทซีน · ค่าพลัง/กระเป๋ามาแยกตามปกติ)
  | { t: "rebirth_fx"; id: string; rb: number }   // ผู้เล่น id จุติสำเร็จ (คนในแมพเห็นตรา/ออร่าเปลี่ยน)
  | { t: "lotus_ui"; petals: number; lotus: number; rb: number; shards: number }   // คุยกับยายทิพย์ → เปิดหน้าร้อยกลีบ (กลีบ/ดอก/เศษกลีบที่มี + จุติแล้วกี่ครั้ง)
  | { t: "lotus_res"; ok: boolean; petals: number; lotus: number; rb: number; shards: number; n?: number; err?: string; op?: "ex" }   // ผลร้อยกลีบ · op "ex" = ผลแลกเศษกลีบ (n = กลีบที่ได้)
  | { t: "scale_ui"; have: number }   // คุยกับพรานเฒ่าเกล็ดเพชร → เปิดหน้าต่างแลก (เกล็ดที่มี)
  | { t: "scale_ex_res"; ok: boolean; have: number; item?: string; roll?: GearRoll; err?: string }   // ผลแลกเกล็ด (ได้ชิ้นไหน + ค่าสุ่ม)
  | { t: "storage_ui"; npc: string }   // คุยกับยักษ์เฝ้าคลัง (npc_storage) → ให้ client เปิดหน้าคลัง
  | { t: "gear_drop"; item: string; q?: number }   // ได้อุปกรณ์จากมอน/บอสเข้ากระเป๋าตรง (เมื่อเปิดแหล่งได้ของอุปกรณ์) client แสดงเหมือนเก็บของ: "ได้รับ … x1" · VIP เก็บของอัตโนมัติส่งข้อความนี้กับของทุกชนิดด้วย
  | { t: "kicked"; reason?: "idle" }
  | { t: "pong"; ts: number };

/** ข้อมูลตัวละครที่ Worker โหลดจาก D1 แล้วส่งต่อให้ MapRoom */
export interface JoinCharacter {
  userId: string;
  name: string;
  level: number;
  exp: number;
  x: number;
  y: number;
  look: Look;
  inv: InvItem[];
  money: number;
  stats: Stats;
  points: number;
  quests: QuestLog;
  equip: Equipped;
  class?: ClassId | null; // อาชีพจาก D1 (คอลัมน์ class · NULL/ไม่มีคอลัมน์ = ยังไม่มี)
  statReset?: boolean;    // ค่าพลังถูกรีเซ็ตฟรีตอนเข้าเกมรอบนี้ (เปลี่ยนสูตรแต้ม) → MapRoom แจ้งผู้เล่น
  map: string; // id แมพ (shared/map.ts MAPS)
  /** สถานะต่อสู้ตอนออกล่าสุด (Worker อ่านจาก ChatHub หลังห้องเก่าบันทึกเสร็จ · server/src/sessionLock.ts) */
  combat?: { hp: number; sp: number; cd: Record<string, number>; potAt: number; dashAt: number; pk: number; at: number } | null;
}

/** close code ที่ client ต้องรู้ */
export const CLOSE_KICKED = 4001; // บัญชีเดียวกันเข้าจากที่อื่น
export const CLOSE_IDLE = 4003;   // ไม่ได้ขยับ/สั่งอะไรนานเกิน (server ตัดการเชื่อมต่อ ไม่ให้ห้องตื่นค้าง · ค่าใช้จ่าย Durable Objects)
export const CLOSE_UPDATE = 4010; // เซิร์ฟเวอร์อัปเดต (รีสตาร์ตทีละโปรเซส): บันทึกแล้ว client ต่อใหม่ทันทีแบบเงียบ ๆ
export const CLOSE_WARP = 4002;   // วาปไปแมพอื่น (client ต่อใหม่ ไม่ใช่หลุด)

// ---------- แชท (socket แยกจากแมพ: /chat) กติกาและค่าตั้งอยู่ที่ shared/chatConfig.ts · server บังคับทุกข้อ ----------
export interface ItemSnap { id: string; name: string; rarity: string | null; stats: Record<string, number> | null; q?: number; ref?: ItemRef }   // q = ระดับคุณภาพสูงสุด (1 ดี 2 ดีเยี่ยม 3 ยอด) ของชิ้นชนิดนี้ในกระเป๋าผู้ส่ง (ไม่ใส่ = ธรรมดา) → client ใส่สีชื่อในแชท · ref = ชิ้นที่ดีที่สุดชนิดนี้ (คุณภาพ/ตีบวก/ธาตุ/โบนัส) ให้ผู้อ่านส่องดูการ์ดเต็มได้   // ข้อมูลไอเทมที่ server แนบตอนส่ง (ปลอมไม่ได้)
export interface ChatLine {
  id: string; ch: Channel; from: { id: string; name: string; vip?: boolean }; text: string; items: ItemSnap[]; mentions: string[]; at: number;
  to?: { id: string; name: string };
}
export type ChatClientMsg =
  | { t: "rd_get" }   // ล็อบบี้สนามดวล
  | { t: "rd_board"; scope: RdScope }   // อันดับดวล 100 คน
  | { t: "rd_queue" } | { t: "rd_cancel" }   // เข้า/ออกคิวหาคู่ (จัดอันดับ)
  | { t: "rd_challenge"; name: string }   // ท้าดวลผู้เล่นออนไลน์ตามชื่อ
  | { t: "gs_get" }   // ศึกชิงเมือง: ล็อบบี้ → gs_lobby
  | { t: "gs_owner_get" }   // ป้ายเมือง: ชื่อกิลด์เจ้าเมือง → gs_owner (ไม่สร้างล็อบบี้)
  | { t: "gs_reg"; main: string[]; subs: string[] }   // หัวกิลด์/รอง ลงชื่อ/แก้ตัวแทน (uid) จันทร์ถึงศุกร์
  | { t: "gs_unreg" }   // ถอนชื่อ
  | { t: "gs_enter" }   // เข้าสนาม (ตัวแทนที่มีแมตช์อยู่)
  | { t: "gs_buy"; id: string }   // ร้านเหรียญศึก
  | { t: "gs_chest" }   // รับกล่องคลังเมือง (สมาชิกกิลด์เจ้าเมือง วันละ 1)
  | { t: "rd_answer"; id: string; ok: boolean }   // ตอบคำท้า
  | { t: "chat"; ch: Channel; text: string; to?: string; items?: string[] }   // items = รหัสไอเทมในกระเป๋า ตรงกับโทเค็น [#1] [#2] ในข้อความ · to = ชื่อผู้รับ (กระซิบ)
  | { t: "chat_block"; name: string }
  | { t: "chat_unblock"; account: string }
  | { t: "chat_blocks" }
  | { t: "chat_whisper_set"; mode: WhisperFrom }
  | { t: "chat_report"; id: string; reason: ReportReason }   // รหัสข้อความ + เหตุผลเท่านั้น (บริบท server แนบเอง)
  // ปาตี้ (ผู้ส่งคือบัญชีของ socket เสมอ ไม่มี field ผู้ส่งจาก client) · name = ชื่อตัวละครผู้ถูกเชิญ · from/id = รหัสบัญชีที่ server บอกมาใน party_invited / party_state
  | { t: "party_invite"; name: string }
  | { t: "party_accept"; from: string }
  | { t: "party_decline"; from: string }
  | { t: "party_leave" }
  | { t: "party_kick"; id: string }
  | { t: "party_leader"; id: string }
  | { t: "party_invites_set"; on: boolean }
  | { t: "party_create"; settings?: Partial<import("./chatConfig").PartySettings>; listed?: boolean }   // สร้างปาตี้ · settings = รับอัตโนมัติ/ช่วงเลเวล/แบ่งของ · listed = ลงประกาศ (ไม่ส่ง = ลงประกาศ เหมือนเดิม)
  | { t: "party_settings"; settings: Partial<import("./chatConfig").PartySettings> }   // หัวหน้าแก้ค่าตั้งปาร์ตี้
  | { t: "party_req_accept"; id: string }   // หัวหน้ารับคำขอเข้า (id = userId ผู้ขอ)
  | { t: "party_req_decline"; id: string }  // หัวหน้าปฏิเสธคำขอเข้า
  | { t: "party_open"; on: boolean }      // หัวหน้าเปิด/ปิดรับสมาชิก
  | { t: "party_list" }                    // ขอรายการปาตี้เปิดรับ
  | { t: "party_join"; id: string }        // เข้าปาตี้เปิดรับ (server ตรวจเปิดรับ/ที่ว่าง/ช่วงเลเวล) · ปาร์ตี้ที่ต้องขอเข้า = ส่งคำขอให้หัวหน้า
  // เพื่อน (ผู้ส่งคือบัญชีของ socket เสมอ · name = ชื่อตัวละครเป้าหมาย · id = รหัสบัญชีที่ server บอกมาใน friend_state) — ปิดอยู่จนกว่า FRIENDS_ENABLED (shared/friendsConfig.ts)
  | { t: "friend_list" }
  | { t: "friend_request"; name: string }
  | { t: "friend_accept"; id: string }
  | { t: "friend_decline"; id: string }
  | { t: "friend_remove"; id: string }
  // กิลด์ (ผู้ส่งคือบัญชีของ socket เสมอ · name = ชื่อตัวละครเป้าหมาย · id = รหัสบัญชี/รหัสกิลด์ที่ server บอกมาใน guild_state) — ปิดสวิตช์ GUILD_ENABLED = guild_error DISABLED
  // โปรไฟล์/อันดับ (อ่านอย่างเดียว · ปิดสวิตช์ = profile_error DISABLED) · name = ชื่อตัวละคร
  | { t: "profile_get"; name: string }
  | { t: "profile_hide"; on: boolean }   // ซ่อนอุปกรณ์ที่สวมจากคนอื่นในหน้าโปรไฟล์ (ต่อตัวละคร · ตัวเองยังเห็น)
  | { t: "rank_get"; board: RankBoard; cls?: string | null; period?: number; fr?: boolean; mg?: boolean; q?: string }   // อันดับ (กรองฝั่ง server จากภาพรวมที่แคชไว้ 10 นาที) · period 0/1/2 ใช้เฉพาะแท็บความนิยม
  | { t: "rank_heart"; name: string }   // ส่งหัวใจให้ผู้เล่น (วันละ 1 ครั้งต่อคน · ส่งให้ตัวเองไม่ได้)
  | { t: "guild_get" }
  | { t: "guild_create"; name: string }
  | { t: "guild_invite"; name: string }
  | { t: "guild_accept"; id: string }       // id = รหัสกิลด์ที่เชิญ
  | { t: "guild_decline"; id: string }
  | { t: "guild_leave" }
  | { t: "guild_kick"; id: string }         // id = รหัสบัญชีสมาชิก
  | { t: "guild_promote"; id: string }
  | { t: "guild_demote"; id: string }
  | { t: "guild_leader"; id: string }       // โอนหัวหน้า
  | { t: "guild_notice"; text: string }
  | { t: "guild_disband" }
  // กิลด์ส่วนขยาย (v2 · shared/guild2.ts): ผู้ส่งคือบัญชีของ socket เสมอ · เบี้ย (สร้าง/บริจาค) ไปทางสถานะเกม guild_create_pay / guild_donate ไม่ผ่านแชท
  | { t: "guild2_get" }
  | { t: "guild2_search"; q?: string; open?: boolean }
  | { t: "guild2_join"; id: string }                      // id = รหัสกิลด์ · เปิดรับ = เข้าเลย · ต้องอนุมัติ = ส่งใบสมัคร
  | { t: "guild2_app"; id: string; accept: boolean }      // id = รหัสบัญชีผู้สมัคร (ผู้อาวุโสขึ้นไป)
  | { t: "guild2_checkin" }
  | { t: "guild2_upgrade"; skill: number }                // ดัชนีสกิล 0–3 (หัวกิลด์/รอง)
  | { t: "guild2_claim"; q: string }                      // id ภารกิจ kill|donate|dungeon|checkin
  | { t: "guild2_set"; approval: boolean }                // เปิดรับ/ต้องอนุมัติ (หัวกิลด์/รอง)
  | { t: "guild2_tag"; tag: string }                      // ตั้งคำย่อกิลด์ (1–5 ตัว · หัวกิลด์/รอง)
  | { t: "guild2_elder"; id: string; on: boolean };       // ตั้ง/ถอดผู้อาวุโส (หัวกิลด์/รอง)   // ตัวเลือก "ไม่รับคำเชิญ" (อยู่ในหน่วยความจำของ hub เท่านั้น ไม่บันทึก D1: หายเมื่อ hub โหลดใหม่)
export type ChatServerMsg =
  | { t: "rd_lobby"; l: RdLobby }
  | { t: "gs_lobby"; l: GsLobby }
  | { t: "gs_owner"; name: string | null }   // ชื่อกิลด์เจ้าเมือง (null = ยังไม่มี)
  | { t: "gs_note"; text: string; ok?: boolean }
  | { t: "gs_call"; m: GsMyMatch }   // แมตช์ของเรากำลังเริ่ม: ขึ้นปุ่มเข้าสนาม
  | { t: "rd_board"; scope: RdScope; rows: RdBoardRow[]; me: RdBoardRow | null; myRank: number }
  | { t: "rd_q"; st: "wait" | "idle" | "timeout" | "closed" | "found"; since?: number }   // สถานะคิวหาคู่
  | { t: "rd_invite"; id: string; until: number; now: number; ranked?: boolean; from: { name: string; cls: string | null; level: number; tier: number; points: number } }   // มีคนท้าดวล (นับถอยหลังถึง until)
  | { t: "rd_invite_end"; id: string }   // คำท้าหมดเวลา/ยกเลิก
  | { t: "rd_note"; text: string }   // ข้อความแจ้ง (ผิดพลาด/สถานะ)
  | { t: "wb_over"; at: number; outcome: "killed" | "fled"; replay?: true }   // บอสโลกรอบนี้ (spawnAt = at) จบแล้ว (ตัวกลางตัดสิน · ทุกช่อง) → ปิดแถบนับเวลา/ปุ่มเข้าลาน (2026-10-26)
  | { t: "announce"; text: string; lv?: number; rel?: string; quiet?: true; banner?: string; items?: ItemSnap[]; ticker?: true }   // items = ลิงก์ไอเทมใน text ([#1]) เช่น ประกาศลงขายตลาด (สีตามคุณภาพ · ชี้/กดดูรายละเอียด) · ticker = ขึ้นแถบข้อความวิ่งขวา→ซ้าย (ลงขายตลาด)   // ประกาศทั่วโลก (เช่น มีคนตีบวกสำเร็จ +4 ขึ้นไป) · แสดงในช่องระบบ + ป้ายแจ้ง
  | { t: "chat_online"; n: number; ch?: number[]; mc?: number[] }   // mc = จำนวนคนต่อช่องในแมพที่ผู้รับอยู่ (หน้าเลือกช่อง "แมพนี้ N คน")   // จำนวนผู้เล่นออนไลน์ทั้งเซิร์ฟเวอร์ (ทุกแมพ/ทุกห้อง) · ch = จำนวนคนต่อช่อง (ดัชนี 0 = ช่อง 1 · รวมทุกแมพ) · ส่งเมื่อมีคนเข้า/ออก/ย้ายห้อง
  | { t: "chat"; line: ChatLine }
  | { t: "chat_history"; ch: Channel; lines: ChatLine[] }
  | { t: "chat_error"; code: ChatErrorCode; extra?: Record<string, unknown> }
  | { t: "chat_muted"; until: number; reason: string }
  | { t: "chat_blocks"; list: { account: string; name: string }[] }
  | { t: "chat_settings"; whisperFrom: WhisperFrom }
  | { t: "chat_ok"; what: "block" | "unblock" | "report" | "whisper_set" }
  | { t: "party_state"; party: PartyView | null }                 // null = ไม่ได้อยู่ในปาตี้ (ส่งทุกครั้งที่สมาชิก/หัวหน้า/ออนไลน์เปลี่ยน)
  | { t: "party_invited"; from: { id: string; name: string }; ttlMs: number }
  | { t: "party_vitals"; id: string; hp: number; maxHp: number; level: number; map: string | null }
  | { t: "party_list"; parties: PartyListItem[] }               // ตอบ party_list
  | { t: "party_requested"; id: string; name: string }          // ส่งคำขอเข้าปาร์ตี้แล้ว (id = รหัสปาร์ตี้ · name = หัวหน้า)
  | { t: "party_request"; from: { id: string; name: string; level: number }; ttlMs: number }   // หัวหน้า: มีคนขอเข้าปาร์ตี้
  | { t: "party_error"; code: PartyErrorCode; extra?: Record<string, unknown> }
  | { t: "friend_state"; state: FriendState }                                  // สถานะเพื่อนทั้งหมดของเรา (ส่งตอนต่อ/หลังเปลี่ยน/เมื่อเพื่อนเข้า-ออก-ย้ายแมพ)
  | { t: "friend_ok"; what: "sent" | "auto_accepted" | "accepted" | "declined" | "removed"; name?: string }   // ผลคำสั่ง (ไว้ขึ้นข้อความ)
  | { t: "friend_error"; code: FriendErrorCode; extra?: Record<string, unknown> }
  | { t: "guild_state"; guild: GuildView | null; invites: GuildInviteView[] }   // กิลด์ของเรา (null = ไม่มี) + คำเชิญที่รอตอบ · ส่งตอนต่อ/หลังเปลี่ยน/เมื่อสมาชิกออนไลน์เปลี่ยน
  | { t: "guild_ok"; what: "created" | "invited" | "accepted" | "declined" | "left" | "kicked" | "promoted" | "demoted" | "leader" | "notice" | "disbanded" | "removed"; name?: string }   // removed = เราถูกเชิญออก (name = ชื่อกิลด์)
  | { t: "guild_error"; code: GuildErrorCode; extra?: Record<string, unknown> }
  | { t: "guild2_state"; state: Guild2State | null }       // รายละเอียดกิลด์ส่วนขยายของเรา (null = ไม่มีกิลด์/ปิดสวิตช์)
  | { t: "guild2_find"; list: GuildFindRow[] }
  | { t: "guild2_ok"; what: string; text?: string }
  | { t: "guild2_error"; code: GuildErrorCode | GuildError2 }
  | { t: "profile_view"; profile: ProfileView }
  | { t: "profile_hide_ok"; on: boolean }
  | { t: "rank_list"; board: RankBoard; period: number; cls: string | null; rows: RankRow[]; guilds?: RankGuildRow[]; me: RankMe | null; meRow?: RankRow | RankGuildRow | null; total: number; at: number; resetAt: number | null }
  | { t: "rank_heart_ok"; name: string; hearts: number }
  | { t: "profile_error"; code: ProfileErrorCode; extra?: Record<string, unknown> };

/** โปรไฟล์สาธารณะของตัวละคร (ไม่มีเงิน/ค่าพลัง/ตำแหน่ง) · online = ต่อแชทอยู่ตอนนี้ · guild = ชื่อกิลด์ (ไม่มี = null) */
export interface ProfileView { name: string; level: number; exp: number; cls: string | null; gender: string; hair: string; eyes: string; online: boolean; guild: string | null; equip: string[]; rank: number | null; me?: boolean; v2?: Profile2; /** เจ้าของซ่อนอุปกรณ์ (คนอื่นได้ช่องว่าง) */ gearHidden?: boolean }
/** อุปกรณ์ที่สวมอยู่ 1 ช่อง (item = null → ช่องว่าง) */
export interface ProfileEquipSlot { slot: string; slotName: string; item: string | null; name?: string; enhance?: number; q?: number; qName?: string; element?: string | null; lines?: string[]; /** ค่าของชิ้นนี้ (ATK/DEF/HP/STR… ไม่เป็น 0) ไว้เทียบกับของเรา */ st?: Record<string, number>; /** ค่าสุ่มของชิ้น (ทูลทิปไอเทมแบบเดียวกับกระเป๋า) */ roll?: GearRoll }
/** รายละเอียดโปรไฟล์ (หน้าโปรไฟล์ใหม่) · stats.base/bonus เรียง STR AGI VIT INT DEX LUK */
export interface Profile2 {
  id: number; power: number; map: string | null; lastSeen: number; guildRank: string | null;
  stats: { base: number[]; bonus: number[] }; hp: number; sp: number; atk: number; matk: number[];
  equip: ProfileEquipSlot[]; skills: { id: string; name: string; kind: string; lv: number; max: number }[];
  pet: { kind: string; name: string; type: string; level: number } | null; quests: number; pvp: { rating: number; wins: number; losses: number } | null;
  /** วันสร้างตัวละคร (ms · 0 = ไม่ทราบ) · ปีก/สกินอาวุธที่สวมอยู่ (ชุดแฟชั่น) · หัวใจตลอดกาล + วันนี้ส่งให้แล้วหรือยัง (เติมใน ChatHub) */
  createdAt?: number; wing?: { kind: string; name: string } | null; wskin?: { kind: string; name: string } | null; hearts?: number; hearted?: boolean;
  /** ฉายาที่ใส่ (id ความสำเร็จ · shared/achievements.ts) */
  title?: number | null;
}
/** แถวอันดับผู้เล่น · value = ค่าของแท็บนั้น (เลเวล/พลังรบ/ชั้น/หัวใจ) · x = EXP% (แท็บเลเวล) · at = เวลาที่ถึงชั้น (หอคอย) · delta = ขึ้น(+)/ลง(−) เทียบรอบก่อน · pw/hr = ข้อมูลในหน้าต่างผู้เล่น (ไม่มี = ยังไม่ได้คำนวณ) · g/h/e = หน้าตา (วาดรูปตัวละคร) */
export interface RankRow { rank: number; name: string; level: number; cls: string | null; guild: string | null; value: number; x?: number; at?: number; ms?: number; delta: number; isNew?: boolean; friend?: boolean; mine?: boolean; pw?: number; hr: number; g: string; h: string; e: string; /** ฉายาที่ใส่ (id ความสำเร็จ) */ ttl?: number }
export interface RankGuildRow { rank: number; id: string; name: string; emblem: number; level: number; members: number; cap: number; leader: string; points: number; delta: number; isNew?: boolean; mine?: boolean }
/** อันดับของฉัน (ในรายการที่กรองแล้ว) · next = ถึงอันดับถัดขึ้นไปต้องเพิ่มอีกเท่าไร · topPct = อยู่ใน Top กี่ % */
export interface RankMe { rank: number; value: number; delta: number; isNew: boolean; topPct: number; pct: number; next: { rank: number; diff: number } | null; name: string }

/** สมาชิกกิลด์ 1 คน · map/online เห็นเฉพาะคนในกิลด์เดียวกัน · cls = อาชีพ (ไม่มี = ไม่ส่ง) */
export interface GuildMemberView { id: string; name: string; level: number; role: GuildRole; online: boolean; map: string | null; cls?: string; joinedAt: number }
export interface GuildView { id: string; name: string; notice: string; leader: string; members: GuildMemberView[]; max: number; officerMax: number; myRole: GuildRole; createdAt: number }
/** กิลด์ส่วนขยาย: ข้อมูลที่ต่อเติมจาก GuildView (สมาชิกจับคู่ด้วย id) */
export interface Guild2Member { id: string; weekPts: number; seen: number; elder: boolean }
export interface Guild2Quest { id: string; cur: number; max: number; claimed: boolean }
export interface Guild2State {
  id: string; tag: string; emblem: number; approval: boolean; level: number; exp: number; need: number; points: number; beads: number; skills: number[];
  quests: Guild2Quest[]; log: { who: string; text: string; at: number }[]; rank: number; members: Guild2Member[];
  apps: { id: string; name: string; level: number }[]; me: { id: string; rank: GuildRank; checked: boolean; donationsLeft: number }; checkedCount: number;
}
export interface GuildFindRow { id: string; name: string; emblem: number; level: number; approval: boolean; blurb: string; members: number; max: number; pending: boolean; leader?: string }
export interface GuildInviteView { guildId: string; guildName: string; from: string; at: number }

/** เพื่อน 1 คนในรายชื่อ · map/online เห็นเฉพาะเพื่อนที่ accepted · cls = อาชีพ (ไม่มีระบบอาชีพ/ยังไม่เลือก = ไม่ส่ง) */
export interface FriendView { id: string; name: string; level: number; online: boolean; map: string | null; cls?: string; /** ออฟไลน์: เวลาบันทึกตัวละครล่าสุด (ms · characters.updated_at) */ seen?: number; /** เป็นเพื่อนกันตั้งแต่ (ms · friendships.accepted_at) */ since?: number; }
export interface FriendRequestView { id: string; name: string; level: number; at: number; }
export interface FriendState { friends: FriendView[]; incoming: FriendRequestView[]; outgoing: FriendRequestView[]; max: number; outgoingMax: number; }

export interface PartyMemberView { id: string; name: string; online: boolean; hp: number | null; maxHp: number | null; level: number; map: string | null; }
/** open = เปิดรับสมาชิก · range = ช่วงเลเวลที่เข้าได้ตอนนี้ (partyLevelRange) */
export interface PartyView { id: string; leader: string; members: PartyMemberView[]; open?: boolean; range?: { min: number; max: number }; settings?: import("./chatConfig").PartySettings; requests?: { id: string; name: string; level: number }[]; }   // range = ช่วงเลเวลที่หัวหน้าตั้ง (ไม่จำกัด = 1–9999) · requests = คำขอเข้าที่รอ (หัวหน้าเห็น)
export interface PartyListItem { id: string; leaderName: string; leaderLevel: number; size: number; max: number; range: { min: number; max: number }; map: string | null; canJoin: boolean; approve?: boolean; requested?: boolean; cls?: string | null; ch?: number; leaderId?: string; }   // map = ชื่อห้องของหัวหน้า (แมพ~ช่อง) · approve = ต้องขอเข้า · requested = เราส่งคำขอแล้ว   // members เรียงตามลำดับเข้า
