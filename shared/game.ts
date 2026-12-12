// ข้อมูลเกมและสูตรคำนวณ — อยู่ใน shared เพื่อให้ client/server ใช้ค่าเดียวกัน
import { wbSlotOf } from "./worldBoss";
import MONSTERS from "./data/monsters.json";
import LEVELS from "./data/levels.json";
import { NO_GEAR, defPctAtLevel, type Gear } from "./equipment";
import { DROP_OF_MOB } from "./items";
import { DEF_PCT_MAX } from "./effectConfig";
import { FIERCE_ATK_MUL, FIERCE_BOSS_ATK_MUL, FIERCE_HIT_MUL, FIERCE_MAPS, MAP_ATK_MULT, MAP_FLEE_MAX, MAP_HP_MULT, MONSTER_TUNING_ENABLED, highLvHpMult } from "./monsterTuningConfig";
import { round2, tunedAtkAt, tunedDefBonusAt, tunedExp, tunedHpAt } from "./monsterTuning";
import { LOOT_DROP_CHANCE, LOOT_SELL_ENABLED } from "./lootSellConfig";
import { BOSS_CFG, BOSS_CFGS, CHALAWAN_TIERS, MAKARA_TIERS, MIRROR_TIERS, PUROI_AMULET_COLORS, PUROI_TIERS, TIGER_TIERS } from "./bossSkills";

export interface MobDef {
  name: string;
  maxHp: number;
  def: number;
  exp: number;
  moveMs: number;
  count: number; // จำนวนที่เกิดในแมพ
  // ชุดภาพจาก tools/slice_sheet.py ที่ client/public/sprites/monsters/<sheet>/ (sheet.json + เฟรม)
  // หันหน้าเข้ากล้องทิศเดียว ไม่มี = ใช้ภาพ placeholder วาดด้วยโค้ด ("poring" ใน GameScene.makeTextures)
  sheet?: string;
  // ชุดท่าเพิ่มที่ตัดแยกโฟลเดอร์ (sheet.json ของตัวเอง ขนาดเฟรม/จุดยึดต่างจากชุดหลักได้) เช่น ["hit"]
  sheetParts?: string[];
  level?: number;      // แสดงต่อท้ายชื่อ เช่น "ปูนา Lv.1"
  atk?: number;        // พลังโจมตี (ใช้ตอนตีกลับ)
  hit?: number; flee?: number; defPct?: number; defBonus?: number; mdefPct?: number; // ค่าพลังแบบ Ragnarok จาก monsters.json
  flipWalk?: boolean; // ท่ามีแค่ทิศ south: กลับภาพซ้าย-ขวาตามทิศที่เดิน/หันหาเป้า (ไปทางขวา = กลับ · แพ็กมอนเกาะสวรรค์ 3 · ผู้ใช้สั่ง 2026-11-04)
  retaliate?: boolean; // โดนผู้เล่นตีแล้วตีกลับ + ไล่ตาม (ดู MOB_* ใน constants.ts)
  fierce?: boolean;    // มอนโหด (FIERCE_MAPS ใน monsterTuningConfig.ts): ตีก่อน + ATK/HIT คูณเพิ่ม (ใส่ใน fromData เอง)
  zone?: string; // โซนที่เกิด/เดินเล่น (ZONES ใน shared/map.ts) ไม่มี = ทั้งแมพ
  drop?: { item: string; chance: number }; // ตายแล้วหล่นของ (key ใน shared/items.ts, โอกาส 0–1)
  money?: [number, number]; // ตายแล้วคนที่ฆ่าได้เบี้ย สุ่มระหว่าง [ต่ำสุด, สูงสุด]
  stunImmune?: boolean;     // ต้านมึน (ไม่ใส่ = บอสต้าน ตัวอื่นไม่ต้าน · ดู isStunImmune ใน effectConfig.ts)
  boss?: boolean;           // ผู้นำแมพ/บอส (monsters.json) ใช้กับกติกาธาตุพิเศษ (แช่แข็งไม่ได้ ฯลฯ)
  bossFight?: boolean;      // บอสดันเจี้ยนที่ใช้ระบบสกิลบอส+หลายร่าง (server/src/bossFight.ts · shared/bossSkills.ts) ยืนนิ่ง ไม่เดิน/ไม่ตีธรรมดา
  structure?: "outer" | "inner" | "stone";   // ศึกชิงเมือง: สิ่งก่อสร้าง (ประตูนอก/ใน/ศิลาเมือง) ไม่เดิน ไม่ตี ไม่ฟื้นเลือดเอง ดาเมจผ่าน gsStructDmg · client วาดด้วยภาพศึก (shared/guildSiege.ts)
  dummy?: boolean;          // หุ่นซ้อมดาเมจ: โดนตีได้ ขึ้นตัวเลขดาเมจ แต่ไม่ตาย/ไม่ตีกลับ/ไม่เดิน/ไม่ให้ของ
  minion?: boolean;         // ลูกน้องที่บอสเรียก (ปู่ร้อยพระ: ผีพราย/พระคุ้มกาย): ไม่เกิดเอง ตายแล้วหายไป ไม่ให้ EXP/เบี้ย/ของ/นับเควส
  still?: boolean;          // ยืนนิ่ง ไม่เดินเล่น ไม่ตี (พระคุ้มกาย)
  noShadow?: boolean;       // ไม่วาดเงาใต้ตัว (ผีเปรตปู่ร้อยพระ ตามแพ็ก)
  range?: number;           // ระยะตีของมอน (ช่อง · ไม่ใส่ = MOB_RANGE 1) · >1 = ยืนตีจากระยะ ไม่เดินเข้าประชิด (ยักษ์ค้อนหอคอย)
  towerOnly?: boolean;      // มอนเฉพาะหอคอย (TOWER_MOB_KINDS) ไม่เกิดในแมพ ไม่อยู่ในรายชื่อบอส/สมุดมอน
  element?: string;         // ธาตุของมอน fire|water|wind|earth|light|dark (ไม่ใส่/ไม่รู้จัก = ไร้ธาตุ) ดู shared/elementConfig.ts
  // บึงบัวมังกรทอง (heaven4_lotus_marsh_pack 2026-11-23):
  aspdMs?: number;          // ตีทุกกี่ ms (ไม่ใส่ = MOB_ASPD_MS)
  magic?: boolean;          // ตีเป็นดาเมจเวท (หัก MDEF ผู้เล่นแทน DEF · การ์ดลดกายภาพไม่มีผล)
  hitSlow?: { pct: number; ms: number };   // ตีโดนแล้วผู้เล่นช้าลง pct% นาน ms
  charge?: { tiles: number; cdMs: number };   // ตีโดนแล้วผลักถอย tiles ช่อง (พักทุก cdMs)
  respawnMs?: number;       // บอสแมพเกิดใหม่หลังตายกี่ ms (ไม่ใส่ = BOSS_RESPAWN_MS)
  // ต้นไม้ทองคำ (heaven5_golden_tree_pack 2026-11-24):
  hitFx?: readonly { kind: string; power: number; ms: number; pctHp?: boolean }[];   // ตีโดนแล้วติดสถานะ (pctHp = power เป็น % HP สูงสุดของผู้เล่น ใช้กับพิษ)
  lowHpRange?: { pct: number; range: number };   // เลือดเหลือไม่เกิน pct% ตีไกลขึ้นเป็น range ช่อง (กระรอกปาผลทอง)
  splash?: number;          // ตีโดนแล้วกระจายใส่ผู้เล่นรอบเป้าในรัศมีนี้ (ช่อง) ดาเมจเท่าตีปกติ
  deathBurst?: { radius: number; pct: number };   // ตายแล้วระเบิด: ดาเมจเวท pct% ของ ATK ใส่ผู้เล่นในรัศมี (ช่อง)
  // ลานเพลิงเรือทอง (heaven6_flame_barge_pack 2026-11-25):
  sweep?: { range: number; angle: number; knock: number; cdMs: number };   // ตีแล้วกวาดเป็นพัดไปทางเป้า (คนในพัดโดนด้วย) · ผลักถอย knock ช่อง (พักทุก cdMs)
  slam?: { radius: number; stunMs: number; cdMs: number; knock?: number };   // knock = ผลักถอยทุกคนในวง (อสูรหินอำพัน)   // ทุบพื้น: คนในรัศมีรอบตัวมอนโดน + มึน (พักทุก cdMs · ระหว่างพักตีปกติ)
  kite?: number;            // ผู้เล่นเข้าใกล้ไม่เกินกี่ช่อง = ถอยหนี (แล้วยิงต่อ)
  rush?: { min: number; max: number; moveMs: number; groundMs: number; groundMul: number; rootMs?: number };   // rootMs = ชนแล้วตรึงเป้า (สิงห์ทองกระโจน)
  // ผลึกอสุรา (heaven7_asura_crystal_pack 2026-11-25):
  twin?: number;            // ตีครั้งเดียวแทงติดกัน twin ครั้ง (ดาเมจรวม = ตีปกติ 1 ครั้ง แบ่งเท่า ๆ กัน · หลบได้ทีละแทง)
  blink?: { range: number; hideMs: number; cdMs: number };
  // ซากประตูลม (heaven9_windgate_pack 2026-11-26):
  pierce?: number;          // ใบมีดลมทะลุ: ยิงโดนเป้าแล้วโดนคนที่ยืนเลยเป้าไปในแนวเดียวกันด้วย รวม pierce คน
  spin?: { radius: number; hits: number; gapMs: number };
  // ภูผาน้ำตกทอง (heaven11_golden_falls_pack 2026-11-26):
  enrage?: { pct: number; aspdMul: number };   // เลือดเหลือไม่เกิน pct% = คลั่ง ตีเร็วขึ้น ×aspdMul   // หมุนฟันรอบตัว: ทุกคนในรัศมีโดน hits ครั้ง (ดาเมจรวม = ตี 1 ครั้ง แบ่งเท่า ๆ) ห่างกัน gapMs   // หายตัว: เป้าอยู่ในระยะ range = หายไป hideMs แล้วโผล่หลังเป้า (พักทุก cdMs)   // พุ่งชน: เป้าห่าง min–max ช่อง + charge พร้อม = วิ่งเร็ว moveMs เข้าชน (charge ผลักถอย) แล้วทิ้งพื้นไฟฟ้ารอบเป้า groundMs
}

/** FLEE ของมอนหลังเพดานต่อแมพ (MAP_FLEE_MAX): มอนธรรมดา = ไม่เกินเพดาน · บอส = คูณสัดส่วนที่ค่าเฉลี่ยมอนธรรมดาของแมพลดลง · ไม่เพิ่มเด็ดขาด */
function mapFlee(m: { map: string; flee: number; boss?: boolean }): number {
  const cap = MAP_FLEE_MAX[m.map];
  if (cap == null) return m.flee;
  if (!m.boss) return Math.min(m.flee, cap);
  const ns = MONSTERS.filter((x) => x.map === m.map && !x.boss);
  if (!ns.length) return m.flee;
  const before = ns.reduce((a, x) => a + x.flee, 0) / ns.length, after = ns.reduce((a, x) => a + Math.min(x.flee, cap), 0) / ns.length;
  return Math.min(m.flee, Math.round(m.flee * after / before));
}
/** ค่าพลังจาก shared/data/monsters.json (export จาก Excel) */
function fromData(id: string, extra: Partial<Pick<MobDef, "name">> & Pick<MobDef, "moveMs" | "count" | "sheet" | "sheetParts" | "retaliate" | "drop" | "zone" | "element" | "flipWalk"> & Partial<Pick<MobDef, "range" | "noShadow" | "aspdMs" | "magic" | "hitSlow" | "charge" | "respawnMs" | "hitFx" | "lowHpRange" | "splash" | "deathBurst" | "sweep" | "slam" | "kite" | "rush" | "twin" | "blink" | "pierce" | "spin" | "enrage">>): MobDef {   // extra.name = ชื่อที่แสดงในเกมแทนชื่อใน monsters.json (ผู้ใช้สั่งเติมวงเล็บท้ายชื่อบอส โดยไม่แก้ไฟล์ที่ export จาก Excel)
  const m = MONSTERS.find((x) => x.id === id);
  if (!m) throw new Error(`ไม่พบมอน ${id} ใน monsters.json`);
  const tune = MONSTER_TUNING_ENABLED;
  const fierce = FIERCE_MAPS.has(m.map), fAtk = fierce ? (m.boss === true ? FIERCE_BOSS_ATK_MUL : FIERCE_ATK_MUL) : 1;   // มอนโหดแมพสวรรค์ (ป่าไผ่สิงห์หินเป็นต้นไป · 2026-11-17)   // ปรับ HP/EXP ด้วยตัวคูณ (shared/monsterTuningConfig.ts) · ปิด = ค่าใน monsters.json ตรง ๆ
  const r2 = round2({ maxHp: tune ? tunedHpAt(m.hp, m.level) : m.hp, exp: tune ? tunedExp(m.exp, m.level, m.boss === true) : m.exp, defPct: m.defPct, defBonus: tune ? tunedDefBonusAt(m.defBonus, m.level) : m.defBonus, mdefPct: m.mdefPct }, m.level, m.boss === true);   // รอบ 2: HP ×10 · DEF/MDEF · เพดาน EXP (2026-10-19)
  return { name: m.name, level: m.level, maxHp: Math.max(1, Math.round(r2.maxHp * (MAP_HP_MULT[m.map] ?? 1) * highLvHpMult(m.level, m.boss === true))), def: m.def,   // Lv.150+ เลือด ×1.5→×3 (highLvHpMult · 2026-11-01)   // ตัวคูณ HP ต่อแมพ (บ้านปากอ่าว ×0.5)
    exp: r2.exp, atk: Math.max(1, Math.round((tune ? tunedAtkAt(m.atk, m.level) : m.atk) * (MAP_ATK_MULT[m.map] ?? 1) * fAtk)), money: [m.moneyMin, m.moneyMax],   // ตัวคูณพลังโจมตีต่อแมพ (ปากอ่าว ×0.5)
    hit: fierce ? Math.round(m.hit * FIERCE_HIT_MUL) : m.hit, flee: mapFlee(m), defPct: r2.defPct, defBonus: r2.defBonus, mdefPct: r2.mdefPct, boss: m.boss === true,
    drop: DROP_OF_MOB[id] ? { item: DROP_OF_MOB[id], chance: LOOT_SELL_ENABLED ? LOOT_DROP_CHANCE : 1 } : undefined, ...(fierce ? { fierce: true } : {}), ...extra };
}

// มอนในเกม: ยังว่าง — เอามอนชุดเก่าออกหมดแล้ว (ผู้ใช้สั่ง) ตัวเลขมอนใหม่ 78 ตัว (13 แมพ × 6) อยู่ใน monsters.json (mob001–mob078)
// เพิ่มมอนเมื่อได้ภาพ: MOBS.<id> = fromData("mobNNN", { moveMs, count: 0, sheet, sheetParts, retaliate, drop, zone }) แล้วใส่ชื่อใน MOB_ID (shared/map.ts) + spawns ของแมพ
export const MOBS: Record<string, MobDef> = {
  training_dummy: { name: "หุ่นซ้อม", maxHp: 2_000_000_000, def: 0, exp: 0, moveMs: 600_000, count: 0, sheet: "training-dummy", dummy: true, atk: 0, hit: 0, flee: 0, defPct: 0, defBonus: 0, mdefPct: 0 },   // หุ่นซ้อมดาเมจ (ตำแหน่งตายตัวใน layout.dummies ของนครสุวรรณ)
  // ศึกชิงเมือง (shared/guildSiege.ts · ห้องแมพ guildwar-1): สิ่งก่อสร้าง = มอนพิเศษ (คลิกตีได้ทั้งตีปกติ/สกิล/ออโต้) · เลือดตามแพ็ก ดาเมจบีบด้วย gsStructDmg
  gs_gate_outer: { name: "ประตูชั้นนอก", maxHp: 400_000, def: 0, exp: 0, moveMs: 600_000, count: 0, sheet: "", structure: "outer", still: true, noShadow: true, atk: 0, hit: 0, flee: 0, defPct: 0, defBonus: 0, mdefPct: 0, stunImmune: true, money: [0, 0] },
  gs_gate_inner: { name: "ประตูชั้นใน", maxHp: 600_000, def: 0, exp: 0, moveMs: 600_000, count: 0, sheet: "", structure: "inner", still: true, noShadow: true, atk: 0, hit: 0, flee: 0, defPct: 0, defBonus: 0, mdefPct: 0, stunImmune: true, money: [0, 0] },
  gs_stone: { name: "ศิลาเมือง", maxHp: 1_500_000, def: 0, exp: 0, moveMs: 600_000, count: 0, sheet: "", structure: "stone", still: true, noShadow: true, atk: 0, hit: 0, flee: 0, defPct: 0, defBonus: 0, mdefPct: 0, stunImmune: true, money: [0, 0] },
  // ทหารยามเมือง: ฝ่ายป้องกันเมื่อยังไม่มีเจ้าเมือง (ผู้ใช้เลือก 2026-12-07 "10 ตัว เท่ามอน Lv250") ค่าพลังเท่าเสือดาวไผ่ใบ (mob085 Lv250) ภาพยักษ์เฝ้าประตู · ไม่ให้ EXP/เบี้ย/ของ
  gs_guard: { ...fromData("mob085", { moveMs: 520, count: 0, sheet: "gate-guardian", retaliate: true, element: "earth" }), name: "ทหารยามเมือง", exp: 0, money: [0, 0], drop: undefined, minion: true },
  // ผีที่หมอผีเรียก (ภาพเท่านั้น · shared/summonConfig.ts look) — ไม่เกิดในแมพ ไม่มีค่าต่อสู้ของมอน · dummy = ไม่นับในรายการมอน/ธาตุ/หอคอย
  summon_kuman: { name: "กุมารทอง", maxHp: 1, def: 0, exp: 0, moveMs: 360, count: 0, sheet: "summon-kuman", dummy: true },
  summon_phrai: { name: "ผีพราย", maxHp: 1, def: 0, exp: 0, moveMs: 360, count: 0, sheet: "summon-phrai", dummy: true },
  mud_crab: fromData("mob001", { moveMs: 420, count: 0, sheet: "rice-crab", retaliate: true, element: "earth", }),
  lotus_frog: fromData("mob002", { moveMs: 520, count: 0, sheet: "lotus-frog", retaliate: true, element: "water", }),
  grasshopper: fromData("mob003", { moveMs: 380, count: 0, sheet: "grasshopper", retaliate: true, element: "wind", flipWalk: true }),
  mudskipper: fromData("mob004", { moveMs: 460, count: 0, sheet: "mudskipper", retaliate: true, element: "water", }),
  fiddler_crab: fromData("mob005", { moveMs: 420, count: 0, sheet: "fiddler-crab", retaliate: true, element: "earth", }),
  monitor_lizard: fromData("mob006", { moveMs: 600, count: 0, sheet: "monitor-lizard", retaliate: true, element: "dark", drop: { item: "monitor_hide", chance: 1 } }),   // หนังตะกวดเฒ่า 100% (เควส q120 · ผู้ใช้สั่ง 2026-11-01)
  field_rat: fromData("mob007", { moveMs: 380, count: 0, sheet: "field-rat", retaliate: true, element: "earth", }),
  haunted_scarecrow: fromData("mob008", { moveMs: 520, count: 0, sheet: "haunted-scarecrow", retaliate: true, element: "dark", }),
  banded_krait: fromData("mob009", { moveMs: 440, count: 0, sheet: "banded-krait", retaliate: true, element: "dark", }),
  water_buffalo: fromData("mob010", { moveMs: 460, count: 0, sheet: "water-buffalo", retaliate: true, element: "earth", }),
  giant_centipede: fromData("mob011", { moveMs: 420, count: 0, sheet: "giant-centipede", retaliate: true, element: "earth", }),
  macaque: fromData("mob013", { moveMs: 400, count: 0, sheet: "macaque", retaliate: true, element: "wind", }),
  mangrove_crab: fromData("mob014", { moveMs: 440, count: 0, sheet: "mangrove-crab", retaliate: true, element: "earth", }),
  horseshoe_crab: fromData("mob015", { moveMs: 520, count: 0, sheet: "horseshoe-crab", retaliate: true, element: "water", }),
  water_spirit: fromData("mob018", { moveMs: 600, count: 0, sheet: "water-spirit", retaliate: true, element: "water", }),
  giant_mosquito: fromData("mob019", { moveMs: 340, count: 0, sheet: "giant-mosquito", retaliate: true, element: "wind", }),
  fruit_bat: fromData("mob020", { moveMs: 340, count: 0, sheet: "fruit-bat", retaliate: true, element: "wind", }),
  swamp_boar: fromData("mob021", { moveMs: 400, count: 0, sheet: "swamp-boar", retaliate: true, element: "earth", }),
  king_cobra: fromData("mob022", { moveMs: 420, count: 0, sheet: "king-cobra", retaliate: true, element: "dark", }),
  krasue: fromData("mob023", { moveMs: 460, count: 0, sheet: "krasue", retaliate: true, element: "dark", }),
  river_crocodile: fromData("mob012", { moveMs: 600, count: 0, sheet: "river-crocodile", retaliate: true, element: "water", }),
  fishing_tiger: fromData("mob016", { moveMs: 420, count: 0, sheet: "fishing-tiger", retaliate: true, element: "water", }),
  mangrove_python: fromData("mob017", { moveMs: 440, count: 0, sheet: "mangrove-python", retaliate: true, element: "earth", }),
  were_tiger: fromData("mob024", { moveMs: 600, count: 0, sheet: "were-tiger", retaliate: true, element: "dark", }),
  cave_bat: fromData("mob025", { moveMs: 340, count: 0, sheet: "cave-bat", retaliate: true, element: "dark", }),
  limestone_spider: fromData("mob026", { moveMs: 440, count: 0, sheet: "limestone-spider", retaliate: true, element: "earth", }),
  cave_langur: fromData("mob027", { moveMs: 400, count: 0, sheet: "cave-langur", retaliate: true, element: "earth", }),
  stalagmite_golem: fromData("mob028", { moveMs: 560, count: 0, sheet: "stalagmite-golem", retaliate: true, element: "earth", }),
  hungry_ghost: fromData("mob029", { moveMs: 440, count: 0, sheet: "hungry-ghost", retaliate: true, element: "dark", }),
  emerald_scorpion: fromData("mob030", { moveMs: 600, count: 0, sheet: "emerald-scorpion", retaliate: true, element: "earth", }),
  forest_leech: fromData("mob031", { moveMs: 520, count: 0, sheet: "forest-leech", retaliate: true, element: "water", }),
  poison_butterfly: fromData("mob032", { moveMs: 360, count: 0, sheet: "poison-butterfly", retaliate: true, element: "wind", }),
  pig_tailed_macaque: fromData("mob033", { moveMs: 400, count: 0, sheet: "pig-tailed-macaque", retaliate: true, element: "wind", }),
  leopard: fromData("mob034", { moveMs: 380, count: 0, sheet: "leopard", retaliate: true, element: "wind", }),
  gaur: fromData("mob035", { moveMs: 460, count: 0, sheet: "gaur", retaliate: true, element: "earth", }),
  musth_elephant: fromData("mob036", { moveMs: 600, count: 0, sheet: "musth-elephant", retaliate: true, element: "earth", }),
  giant_termite: fromData("mob037", { moveMs: 440, count: 0, sheet: "giant-termite", retaliate: true, element: "earth", }),
  dhole: fromData("mob038", { moveMs: 360, count: 0, sheet: "dhole", retaliate: true, element: "wind", }),
  red_armored_monitor: fromData("mob039", { moveMs: 480, count: 0, sheet: "red-armored-monitor", retaliate: true, element: "fire", }),
  field_vulture: fromData("mob040", { moveMs: 360, count: 0, sheet: "field-vulture", retaliate: true, element: "wind", }),
  laterite_golem: fromData("mob041", { moveMs: 560, count: 0, sheet: "laterite-golem", retaliate: true, element: "earth", }),
  muay_thai_giant: fromData("mob042", { moveMs: 600, count: 0, sheet: "muay-thai-giant", retaliate: true, element: "fire", }),
  skeleton_soldier: fromData("mob043", { moveMs: 460, count: 0, sheet: "skeleton-soldier", retaliate: true, element: "dark", }),
  ghost_bat: fromData("mob044", { moveMs: 340, count: 0, sheet: "ghost-bat", retaliate: true, element: "dark", }),
  ghost_dancer: fromData("mob045", { moveMs: 480, count: 0, sheet: "ghost-dancer", retaliate: true, element: "dark", }),
  stone_lion_guardian: fromData("mob046", { moveMs: 520, count: 0, sheet: "stone-lion-guardian", retaliate: true, element: "earth", }),
  gate_guardian: fromData("mob047", { moveMs: 560, count: 0, sheet: "gate-guardian", retaliate: true, element: "earth", }),
  undead_general: fromData("mob048", { moveMs: 600, count: 0, sheet: "undead-general", retaliate: true, element: "dark", }),
  mountain_wolf: fromData("mob049", { moveMs: 360, count: 0, sheet: "mountain-wolf", retaliate: true, element: "wind", }),
  black_bear: fromData("mob050", { moveMs: 460, count: 0, sheet: "black-bear", retaliate: true, element: "earth", }),
  spirit_owl: fromData("mob051", { moveMs: 380, count: 0, sheet: "spirit-owl", retaliate: true, element: "dark", }),
  fog_wraith: fromData("mob052", { moveMs: 480, count: 0, sheet: "fog-wraith", retaliate: true, element: "water", }),
  snow_tiger: fromData("mob053", { moveMs: 380, count: 0, sheet: "snow-tiger", retaliate: true, element: "water", }),
  white_tiger_king: fromData("mob054", { moveMs: 600, count: 0, sheet: "white-tiger-king", retaliate: true, element: "light", }),
  mekong_catfish: fromData("mob055", { moveMs: 520, count: 0, sheet: "mekong-catfish", retaliate: true, element: "water", }),
  giant_blue_crab: fromData("mob056", { moveMs: 460, count: 0, sheet: "giant-blue-crab", retaliate: true, element: "water", }),
  electric_eel: fromData("mob057", { moveMs: 400, count: 0, sheet: "electric-eel", retaliate: true, element: "wind", }),
  gharial: fromData("mob058", { moveMs: 480, count: 0, sheet: "gharial", retaliate: true, element: "water", }),
  blue_river_spirit: fromData("mob059", { moveMs: 440, count: 0, sheet: "blue-river-spirit", retaliate: true, element: "water", }),
  river_guardian: fromData("mob060", { moveMs: 600, count: 0, sheet: "river-guardian", retaliate: true, element: "water", }),
  kilen: fromData("mob061", { moveMs: 400, count: 0, sheet: "kilen", retaliate: true, element: "light", }),
  makara: fromData("mob062", { moveMs: 500, count: 0, sheet: "makara", retaliate: true, element: "water", }),
  kotchasi: fromData("mob063", { moveMs: 460, count: 0, sheet: "kotchasi", retaliate: true, element: "earth", }),
  singha: fromData("mob064", { moveMs: 420, count: 0, sheet: "singha", retaliate: true, element: "fire", }),
  hamsa_swan: fromData("mob065", { moveMs: 380, count: 0, sheet: "hamsa-swan", retaliate: true, element: "light", }),
  celestial_bull: fromData("mob066", { moveMs: 600, count: 0, sheet: "celestial-bull", retaliate: true, element: "light", }),
  rock_asura: fromData("mob067", { moveMs: 540, count: 0, sheet: "rock-asura", retaliate: true, element: "earth", }),
  iron_club_asura: fromData("mob068", { moveMs: 520, count: 0, sheet: "iron-club-asura", retaliate: true, element: "earth", }),
  cliff_hawk: fromData("mob069", { moveMs: 340, count: 0, sheet: "cliff-hawk", retaliate: true, element: "wind", }),
  snow_asura: fromData("mob070", { moveMs: 500, count: 0, sheet: "snow-asura", retaliate: true, element: "water", }),
  asura_general: fromData("mob071", { moveMs: 520, count: 0, sheet: "asura-general", retaliate: true, element: "earth", }),
  asura_king: fromData("mob072", { moveMs: 600, count: 0, sheet: "asura-king", retaliate: true, element: "earth", }),
  shadow_wisp: fromData("mob073", { moveMs: 400, count: 0, sheet: "shadow-wisp", retaliate: true, element: "dark", }),
  eclipse_specter: fromData("mob074", { moveMs: 480, count: 0, sheet: "eclipse-specter", retaliate: true, element: "dark", }),
  lava_golem: fromData("mob075", { moveMs: 560, count: 0, sheet: "lava-golem", retaliate: true, element: "fire", }),
  shadow_asura: fromData("mob076", { moveMs: 480, count: 0, sheet: "shadow-asura", retaliate: true, element: "dark", }),
  volcanic_demon: fromData("mob077", { moveMs: 460, count: 0, sheet: "volcanic-demon", retaliate: true, element: "fire", }),
  rahu_asura: fromData("mob078", { name: "อสูรราหูอมจันทร์ (ร่างอวตาร)", moveMs: 600, count: 0, sheet: "rahu-asura", retaliate: true, element: "dark", }),
  // สวนซากุระทิพย์ (เกาะสวรรค์ 2 · ผู้ใช้ส่งภาพ+เลเวล 2026-10-30 · Lv230–245)
  heavenly_butterfly: fromData("mob079", { moveMs: 420, count: 0, sheet: "heavenly-butterfly", retaliate: true, element: "wind", }),
  floating_stone_turtle: fromData("mob080", { moveMs: 600, count: 0, sheet: "floating-stone-turtle", retaliate: true, element: "earth", }),
  crystal_crane: fromData("mob081", { moveMs: 480, count: 0, sheet: "crystal-crane", retaliate: true, element: "water", }),
  jade_rabbit: fromData("mob082", { moveMs: 400, count: 0, sheet: "jade-rabbit", retaliate: true, element: "light", }),
  sakura_deer: fromData("mob083", { moveMs: 440, count: 0, sheet: "sakura-deer", retaliate: true, element: "earth", }),
  sakura_golem: fromData("mob084", { moveMs: 600, count: 0, sheet: "sakura-golem", retaliate: true, element: "earth", }),
  // ป่าไผ่สิงห์หิน (เกาะสวรรค์ 3 · ภาพ heaven3_monsters_pack · Lv250–265 ต่อจากสวนซากุระทิพย์ ผู้ใช้กำหนด 2026-11-04) · ธาตุ/ความเร็วตั้งชั่วคราว
  bamboo_leopard: fromData("mob085", { moveMs: 400, count: 0, sheet: "bamboo-leopard", retaliate: true, element: "wind", flipWalk: true }),
  bamboo_stone_ape: fromData("mob086", { moveMs: 480, count: 0, sheet: "bamboo-stone-ape", retaliate: true, element: "earth", flipWalk: true }),
  jade_bamboo_viper: fromData("mob087", { moveMs: 440, count: 0, sheet: "jade-bamboo-viper", retaliate: true, element: "water", flipWalk: true }),
  bamboo_stone_tortoise: fromData("mob088", { moveMs: 600, count: 0, sheet: "bamboo-stone-tortoise", retaliate: true, element: "earth", flipWalk: true }),
  emerald_bamboo_stag: fromData("mob089", { moveMs: 420, count: 0, sheet: "emerald-bamboo-stag", retaliate: true, element: "light", flipWalk: true }),
  emperor_stone_lion: fromData("mob090", { moveMs: 600, count: 0, sheet: "emperor-stone-lion", retaliate: true, element: "earth", flipWalk: true }),
  // บึงบัวมังกรทอง (เกาะสวรรค์ 4 · heaven4_lotus_marsh_pack ผู้ใช้ส่ง 2026-11-23 · Lv270–285) · ค่าพลังจากแพ็ก (ตั้งใจแรงกว่าป่าไผ่ เลือด ~3 เท่า ตี ~2.7 เท่า ห้ามลดเอง)
  // ความเร็วเดิน = 500 ÷ moveSpeedMul · ระยะตี/ความเร็วตี/AI ตาม role ในแพ็ก · บอสเกิดใหม่ 60 นาที สกิลแทงเส้น/กวาดรอบตัว (shared/mobSkills.ts)
  golden_lotus_crab: fromData("mob091", { moveMs: 500, count: 0, sheet: "golden-lotus-crab", retaliate: true, element: "water", flipWalk: true, aspdMs: 1200 }),
  jade_egret: fromData("mob092", { moveMs: 556, count: 0, sheet: "jade-egret", retaliate: true, element: "wind", flipWalk: true, range: 6, aspdMs: 1800 }),
  glasswing_dragonfly: fromData("mob093", { moveMs: 333, count: 0, sheet: "glasswing-dragonfly", retaliate: true, element: "wind", flipWalk: true, range: 2, aspdMs: 1100 }),
  lotus_water_buffalo: fromData("mob094", { moveMs: 625, count: 0, sheet: "lotus-water-buffalo", retaliate: true, element: "earth", flipWalk: true, aspdMs: 1700, charge: { tiles: 2, cdMs: 6000 } }),
  jade_dragon_water_spirit: fromData("mob095", { moveMs: 556, count: 0, sheet: "jade-dragon-water-spirit", retaliate: true, element: "water", flipWalk: true, range: 5, aspdMs: 2000, magic: true, hitSlow: { pct: 30, ms: 3000 } }),
  // ต้นไม้ทองคำ (เกาะสวรรค์ 5 · heaven5_golden_tree_pack ผู้ใช้ส่ง 2026-11-24 · Lv290–305) · ค่าพลังจากแพ็ก (แรงกว่าบึงบัว ห้ามลดเอง) · ท่าตาม role ในแพ็ก · บอสใช้สกิล 6 ท่า (shared/mobSkills.ts)
  golden_fruit_squirrel: fromData("mob097", { moveMs: 385, count: 0, sheet: "golden-fruit-squirrel", retaliate: true, element: "earth", flipWalk: true, aspdMs: 1100, lowHpRange: { pct: 30, range: 3 } }),
  golden_honey_bee: fromData("mob098", { moveMs: 333, count: 0, sheet: "golden-honey-bee", retaliate: true, element: "wind", flipWalk: true, range: 2, aspdMs: 1000, hitFx: [{ kind: "poison", power: 1, ms: 5000, pctHp: true }] }),
  golden_peacock: fromData("mob099", { moveMs: 500, count: 0, sheet: "golden-peacock", retaliate: true, element: "light", flipWalk: true, range: 6, aspdMs: 1800, magic: true, hitFx: [{ kind: "hit_down", power: 15, ms: 4000 }] }),
  golden_root_golem: fromData("mob100", { moveMs: 714, count: 0, sheet: "golden-root-golem", retaliate: true, element: "earth", flipWalk: true, aspdMs: 1800, hitFx: [{ kind: "root", power: 0, ms: 1500 }] }),
  golden_mushroom_spirit: fromData("mob101", { moveMs: 556, count: 0, sheet: "golden-mushroom-spirit", retaliate: true, element: "dark", flipWalk: true, range: 4, aspdMs: 2000, magic: true, splash: 2, deathBurst: { radius: 2, pct: 50 } }),
  golden_giant_guardian: fromData("mob102", { moveMs: 500, count: 0, sheet: "golden-giant-guardian", retaliate: true, element: "light", flipWalk: true, range: 2, aspdMs: 1500, noShadow: true, respawnMs: 60 * 60_000 }),
  // ลานเพลิงเรือทอง (เกาะสวรรค์ 6 · heaven6_flame_barge_pack ผู้ใช้ส่ง 2026-11-25 · Lv310–325) · ค่าพลังจากแพ็ก (แรงกว่าต้นไม้ทองคำ ห้ามลดเอง) · moveMs = 500 / moveSpeedMul · บอสใช้สกิล 4 ท่า + เรียกพล 60% + คลั่ง 30% (shared/mobSkills.ts)
  flame_soldier: fromData("mob103", { moveMs: 455, count: 0, sheet: "flame-soldier", retaliate: true, element: "fire", flipWalk: true, aspdMs: 1200, hitFx: [{ kind: "burn", power: 1, ms: 3000, pctHp: true }] }),
  flame_oarsman: fromData("mob104", { moveMs: 556, count: 0, sheet: "flame-oarsman", retaliate: true, element: "water", flipWalk: true, range: 2, aspdMs: 1600, sweep: { range: 2, angle: 180, knock: 1, cdMs: 4000 } }),
  flame_archer: fromData("mob105", { moveMs: 500, count: 0, sheet: "flame-archer", retaliate: true, element: "fire", flipWalk: true, range: 7, aspdMs: 1700, kite: 2 }),
  flame_sorceress: fromData("mob106", { moveMs: 526, count: 0, sheet: "flame-sorceress", retaliate: true, element: "fire", flipWalk: true, range: 5, aspdMs: 2000, magic: true, splash: 1 }),
  flame_brute: fromData("mob107", { moveMs: 714, count: 0, sheet: "flame-brute", retaliate: true, element: "earth", flipWalk: true, aspdMs: 1900, slam: { radius: 2, stunMs: 1000, cdMs: 6000 } }),
  flame_soldier_minion: { ...fromData("mob103", { moveMs: 455, count: 0, sheet: "flame-soldier", retaliate: true, element: "fire", flipWalk: true, aspdMs: 1200, hitFx: [{ kind: "burn", power: 1, ms: 3000, pctHp: true }] }), name: "พลยักษ์เพลิง", exp: 0, money: [0, 0], drop: undefined, minion: true },   // พลยักษ์ที่ทศกัณฐ์เรียก (ชื่อไม่ซ้ำพลทหารในแมพ) (MOB_SUMMON): ไม่ให้ EXP/เบี้ย/ของ · บอสตาย = หายไป
  thotsakan_flame_king: fromData("mob108", { moveMs: 500, count: 0, sheet: "thotsakan-flame-king", retaliate: true, element: "fire", flipWalk: true, range: 2, aspdMs: 1500, noShadow: true, respawnMs: 60 * 60_000 }),
  // พายุฟ้าม่วง (เกาะสวรรค์ 8 · heaven8_storm_pack ผู้ใช้ส่ง 2026-11-25 · Lv350–365) · ค่าพลังจากแพ็ก (แรงกว่าผลึกอสุรา ห้ามลดเอง) · moveMs = 500 / moveSpeedMul · บอสรามสูร 4 ท่า + เรียกภูตเมฆ 50% + คลั่ง 30% ฟ้าผ่าสุ่ม
  // ผลึกอสุรา (เกาะสวรรค์ 7 · heaven7_asura_crystal_pack ผู้ใช้ส่ง 2026-11-25 · Lv330–345) · ค่าพลังจากแพ็ก (แรงกว่าลานเพลิง ห้ามลดเอง) · moveMs = 500 / moveSpeedMul · บอสพระราหู 4 ท่า + เรียกปีศาจคลาน 50% + จันทร์เลือด 30%
  six_arm_crawler: fromData("mob109", { moveMs: 333, count: 0, sheet: "six-arm-crawler", retaliate: true, element: "dark", flipWalk: true, aspdMs: 1000, twin: 2 }),
  crystal_centipede: fromData("mob110", { moveMs: 500, count: 0, sheet: "crystal-centipede", retaliate: true, element: "earth", flipWalk: true, range: 2, aspdMs: 1500, hitFx: [{ kind: "root", power: 0, ms: 1000 }] }),
  crystal_wisp: fromData("mob111", { moveMs: 500, count: 0, sheet: "crystal-wisp", retaliate: true, element: "dark", flipWalk: true, range: 6, aspdMs: 1900, magic: true }),
  backbend_crawler: fromData("mob112", { moveMs: 357, count: 0, sheet: "backbend-crawler", retaliate: true, element: "dark", flipWalk: true, aspdMs: 1100, blink: { range: 5, hideMs: 1000, cdMs: 8000 } }),
  crystal_golem: fromData("mob113", { moveMs: 714, count: 0, sheet: "crystal-golem", retaliate: true, element: "earth", flipWalk: true, aspdMs: 1900, slam: { radius: 2, stunMs: 1000, cdMs: 6000 } }),
  six_arm_minion: { ...fromData("mob109", { moveMs: 333, count: 0, sheet: "six-arm-crawler", retaliate: true, element: "dark", flipWalk: true, aspdMs: 1000, twin: 2 }), name: "เงาปีศาจราหู", exp: 0, money: [0, 0], drop: undefined, minion: true },   // ปีศาจคลานที่พระราหูเรียก (MOB_SUMMON): ไม่ให้ EXP/เบี้ย/ของ · บอสตาย = หายไป
  rahu_eclipse_lord: fromData("mob114", { moveMs: 556, count: 0, sheet: "rahu-eclipse-lord", retaliate: true, element: "dark", flipWalk: true, range: 3, aspdMs: 1600, magic: true, noShadow: true, respawnMs: 60 * 60_000 }),
  // ซากประตูลม (เกาะสวรรค์ 9 · heaven9_windgate_pack ผู้ใช้ส่ง 2026-11-26 · Lv370–385) · ค่าพลังจากแพ็ก (แรงกว่าพายุฟ้าม่วง ห้ามลดเอง) · moveMs = 500 / moveSpeedMul · บอสพระพาย 4 ท่า + เรียกครุฑ 50% + พิโรธ 30% ลมพัดทั้งลาน
  // เกาะน้ำแข็งทิพย์ (เกาะสวรรค์ 10 · heaven10_frost_pack ผู้ใช้ส่ง 2026-11-26 · Lv390–405) · ค่าพลังจากแพ็ก (แรงกว่าซากประตูลม ห้ามลดเอง) · moveMs = 500 / moveSpeedMul · บอสนางพญาหิมวันต์ 4 ท่า + เรียกภูตเทียน 50% + พายุหิมะ 30%
  // ภูผาน้ำตกทอง (เกาะสวรรค์ 11 · heaven11_golden_falls_pack ผู้ใช้ส่ง 2026-11-26 · Lv410–425 แมพสุดท้าย) · ค่าพลังจากแพ็ก (แรงกว่าเกาะน้ำแข็ง ห้ามลดเอง) · moveMs = 500 / moveSpeedMul · บอสพญานาคราช 4 ท่า + เรียกนาคบริวาร 50% + ทองหลอม 30%
  golden_makara: fromData("mob133", { moveMs: 455, count: 0, sheet: "golden-makara", retaliate: true, element: "water", flipWalk: true, aspdMs: 1700, hitFx: [{ kind: "bleed", power: 2, ms: 4000, pctHp: true }] }),
  gold_guardian_yaksha: fromData("mob134", { moveMs: 526, count: 0, sheet: "gold-guardian-yaksha", retaliate: true, element: "earth", flipWalk: true, aspdMs: 1600, twin: 2, enrage: { pct: 30, aspdMul: 1.3 } }),
  black_gold_naga: fromData("mob135", { moveMs: 500, count: 0, sheet: "black-gold-naga", retaliate: true, element: "dark", flipWalk: true, range: 6, aspdMs: 1900, magic: true, hitFx: [{ kind: "poison", power: 1.5, ms: 5000, pctHp: true }] }),
  golden_demon_lion: fromData("mob136", { moveMs: 400, count: 0, sheet: "golden-demon-lion", retaliate: true, element: "fire", flipWalk: true, aspdMs: 1500, rush: { min: 3, max: 4, moveMs: 110, groundMs: 0, groundMul: 0, rootMs: 1000 } }),
  amber_titan: fromData("mob137", { moveMs: 667, count: 0, sheet: "amber-titan", retaliate: true, element: "earth", flipWalk: true, aspdMs: 2100, slam: { radius: 2, stunMs: 0, cdMs: 6000, knock: 2 } }),
  black_naga_minion: { ...fromData("mob135", { moveMs: 500, count: 0, sheet: "black-gold-naga", retaliate: true, element: "dark", flipWalk: true, range: 6, aspdMs: 1900, magic: true, hitFx: [{ kind: "poison", power: 1.5, ms: 5000, pctHp: true }] }), name: "นาคบริวารเรียก", exp: 0, money: [0, 0], drop: undefined, minion: true },   // นาคที่พญานาคราชเรียก (MOB_SUMMON): ไม่ให้ EXP/เบี้ย/ของ
  seven_head_naga_king: fromData("mob138", { moveMs: 556, count: 0, sheet: "seven-head-naga-king", retaliate: true, element: "water", flipWalk: true, range: 3, aspdMs: 1500, magic: true, noShadow: true, respawnMs: 60 * 60_000 }),
  frost_kilen: fromData("mob127", { moveMs: 385, count: 0, sheet: "frost-kilen", retaliate: true, element: "water", flipWalk: true, aspdMs: 1200, hitSlow: { pct: 30, ms: 2000 }, rush: { min: 2, max: 3, moveMs: 140, groundMs: 0, groundMul: 0 } }),
  snow_swan: fromData("mob128", { moveMs: 455, count: 0, sheet: "snow-swan", retaliate: true, element: "water", flipWalk: true, range: 6, aspdMs: 1800, magic: true, hitSlow: { pct: 30, ms: 2000 } }),
  snow_yaksha: fromData("mob129", { moveMs: 625, count: 0, sheet: "snow-yaksha", retaliate: true, element: "water", flipWalk: true, aspdMs: 1900, slam: { radius: 2, stunMs: 1000, cdMs: 6000 } }),
  ice_candle_spirit: fromData("mob130", { moveMs: 500, count: 0, sheet: "ice-candle-spirit", retaliate: true, element: "water", flipWalk: true, range: 6, aspdMs: 1900, magic: true, twin: 3 }),
  himmapan_ice_bear: fromData("mob131", { moveMs: 625, count: 0, sheet: "himmapan-ice-bear", retaliate: true, element: "water", flipWalk: true, aspdMs: 2000, twin: 2, hitSlow: { pct: 40, ms: 3000 } }),
  ice_candle_minion: { ...fromData("mob130", { moveMs: 500, count: 0, sheet: "ice-candle-spirit", retaliate: true, element: "water", flipWalk: true, range: 6, aspdMs: 1900, magic: true, twin: 3 }), name: "เทียนหิมะแยกร่าง", exp: 0, money: [0, 0], drop: undefined, minion: true },   // ภูตเทียนที่นางพญาเรียก (MOB_SUMMON): ไม่ให้ EXP/เบี้ย/ของ
  himavanta_frost_queen: fromData("mob132", { moveMs: 500, count: 0, sheet: "himavanta-frost-queen", retaliate: true, element: "water", flipWalk: true, range: 3, aspdMs: 1500, magic: true, noShadow: true, respawnMs: 60 * 60_000 }),
  ice_statue: { name: "รูปปั้นน้ำแข็ง", maxHp: 1e9, def: 0, exp: 0, moveMs: 600_000, count: 0, sheet: "ice-statue", still: true, minion: true, stunImmune: true, noShadow: true, money: [0, 0] },   // สาปรูปปั้นของนางพญา: ผู้เล่นอื่นตีครบ statueHits ครั้ง = แตกก่อนเวลา (นับครั้ง ไม่นับดาเมจ · server/statueTick)
  wind_garuda: fromData("mob121", { moveMs: 357, count: 0, sheet: "wind-garuda", retaliate: true, element: "wind", flipWalk: true, aspdMs: 1100, twin: 2 }),
  conch_giant: fromData("mob122", { moveMs: 556, count: 0, sheet: "conch-giant", retaliate: true, element: "wind", flipWalk: true, range: 4, aspdMs: 1800, sweep: { range: 4, angle: 60, knock: 3, cdMs: 0 } }),
  wind_flag_spirit: fromData("mob123", { moveMs: 500, count: 0, sheet: "wind-flag-spirit", retaliate: true, element: "wind", flipWalk: true, range: 6, aspdMs: 1900, magic: true, pierce: 2 }),
  golden_wheel_asura: fromData("mob124", { moveMs: 500, count: 0, sheet: "golden-wheel-asura", retaliate: true, element: "wind", flipWalk: true, range: 2, aspdMs: 1600, spin: { radius: 2, hits: 3, gapMs: 250 } }),
  wind_gate_golem: fromData("mob125", { moveMs: 714, count: 0, sheet: "wind-gate-golem", retaliate: true, element: "earth", flipWalk: true, aspdMs: 2000, slam: { radius: 2, stunMs: 1000, cdMs: 6000 } }),
  wind_garuda_minion: { ...fromData("mob121", { moveMs: 357, count: 0, sheet: "wind-garuda", retaliate: true, element: "wind", flipWalk: true, aspdMs: 1100, twin: 2 }), name: "ครุฑวายุแยกร่าง", exp: 0, money: [0, 0], drop: undefined, minion: true },   // ครุฑที่พระพายเรียก (MOB_SUMMON): ไม่ให้ EXP/เบี้ย/ของ · บอสตาย = หายไป
  phraphai_wind_god: fromData("mob126", { moveMs: 455, count: 0, sheet: "phraphai-wind-god", retaliate: true, element: "wind", flipWalk: true, range: 3, aspdMs: 1500, noShadow: true, respawnMs: 60 * 60_000 }),
  storm_kinnari: fromData("mob115", { moveMs: 417, count: 0, sheet: "storm-kinnari", retaliate: true, element: "wind", flipWalk: true, range: 7, aspdMs: 1700, kite: 2 }),
  thunder_elephant: fromData("mob116", { moveMs: 500, count: 0, sheet: "thunder-elephant", retaliate: true, element: "earth", flipWalk: true, aspdMs: 1800, charge: { tiles: 2, cdMs: 6000 }, rush: { min: 2, max: 4, moveMs: 140, groundMs: 3000, groundMul: 0.1 } }),
  sky_drummer: fromData("mob117", { moveMs: 556, count: 0, sheet: "sky-drummer", retaliate: true, element: "wind", flipWalk: true, range: 2, aspdMs: 1700, slam: { radius: 3, stunMs: 1000, cdMs: 6000 } }),
  rain_cloud_spirit: fromData("mob118", { moveMs: 500, count: 0, sheet: "rain-cloud-spirit", retaliate: true, element: "water", flipWalk: true, range: 6, aspdMs: 1900, magic: true }),
  thunder_serpent: fromData("mob119", { moveMs: 714, count: 0, sheet: "thunder-serpent", retaliate: true, element: "dark", flipWalk: true, range: 3, aspdMs: 2000, magic: true, sweep: { range: 3, angle: 90, knock: 0, cdMs: 0 } }),
  rain_cloud_minion: { ...fromData("mob118", { moveMs: 500, count: 0, sheet: "rain-cloud-spirit", retaliate: true, element: "water", flipWalk: true, range: 6, aspdMs: 1900, magic: true }), name: "เมฆพายุรามสูร", exp: 0, money: [0, 0], drop: undefined, minion: true },   // ภูตเมฆที่รามสูรเรียก (MOB_SUMMON): ไม่ให้ EXP/เบี้ย/ของ · บอสตาย = หายไป
  ramasun_storm_lord: fromData("mob120", { moveMs: 500, count: 0, sheet: "ramasun-storm-lord", retaliate: true, element: "wind", flipWalk: true, range: 2, aspdMs: 1500, noShadow: true, respawnMs: 60 * 60_000 }),
  dragon_scale_guard: fromData("mob096", { moveMs: 600, count: 0, sheet: "dragon-scale-guard", retaliate: true, element: "water", flipWalk: true, range: 2, aspdMs: 1500, noShadow: true, respawnMs: 60 * 60_000 }),

  // บอสดันเจี้ยนถ้ำกระจกมายา (Lv.150 · เลือดหลักล้าน ร่างถัดไปเลือดมากขึ้น: shared/data/bossSkills.json) · ค่าชั่วคราว: ชื่อ/EXP/เงินไม่มีใน monsters.json (ปรับระดับเดียวกับบอส Lv.140–160) · ยังไม่มีของดรอป (รอระบบคุณภาพแดง)
  mirror_boss: { name: "จอมพลออร์คผลึกกระจก", maxHp: BOSS_CFG.forms[0].hp, def: 160, exp: 2250000, moveMs: 600, count: 0, sheet: "mirror_boss", level: 200, atk: 1800, hit: 270, flee: 240, defPct: 40, defBonus: 75, mdefPct: 29, money: [520000, 780000], boss: true, bossFight: true, element: "fire" },
  // ถ้ำกระจกมายา ระดับง่าย/ปกติ/ยาก (Lv.30/80/130 · shared/bossSkills.ts MIRROR_TIERS · ระดับนรก = mirror_boss เดิม): ภาพ/สกิลเดียวกับบอสเดิม
  // ค่าป้องกัน/หลบ/EXP/เบี้ยตอนฆ่า = บอสแมพเลเวลใกล้เคียงใน monsters.json (เดิมบอส Lv.200 ให้ EXP/เบี้ยของ Lv.200 · ถ้าคงไว้ ระดับง่าย Lv.30 จะได้ของ Lv.200) · เลือดจาก BOSS_CFGS.mirror_<ระดับ>
  ...Object.fromEntries((["easy", "normal", "hard"] as const).map((k) => {
    const base = fromData(({ easy: "mob018", normal: "mob036", hard: "mob048" } as const)[k], { moveMs: 600, count: 0, sheet: "mirror_boss", element: "fire" });
    return [`mirror_boss_${k}`, { ...base, name: "จอมพลออร์คผลึกกระจก", level: MIRROR_TIERS[k].level, maxHp: BOSS_CFGS[`mirror_${k}`].forms[0].hp, drop: undefined, boss: true, bossFight: true } as MobDef];
  })),
  // เจ้าพยัคฆ์ยันต์ทอง (ดันเจี้ยนหินสี 4 ระดับ · shared/dungeon.ts DUNGEON_DEFS.tiger) · ค่าป้องกัน/หลบจากบอสแมพเลเวลใกล้เคียงใน monsters.json · เลือดจาก shared/data/bossSkills_tiger.json
  // ไม่ให้ EXP/เบี้ยตอนฆ่า (ผู้ใช้สั่ง: รางวัลคือหินสี + เบี้ยตอนผ่านดันเท่านั้น) · ไม่มีของดรอป
  ...Object.fromEntries((["easy", "normal", "hard", "hell"] as const).map((k) => {
    const base = fromData(({ easy: "mob024", normal: "mob042", hard: "mob054", hell: "mob072" } as const)[k], { moveMs: 600, count: 0, sheet: "tiger_boss", element: "light" });
    return [`tiger_boss_${k}`, { ...base, name: "เจ้าพยัคฆ์ยันต์ทอง", level: TIGER_TIERS[k].level, maxHp: BOSS_CFGS[`tiger_${k}`].forms[0].hp, exp: 0, money: [0, 0] as [number, number], drop: undefined, boss: true, bossFight: true } as MobDef];
  })),
  // ปู่ร้อยพระ (ตำหนักปู่ร้อยพระ 4 ระดับ Lv.90/140/190/240 · shared/data/bossSkills_puroi.json · ผู้ใช้สั่ง 2026-11-13 เลือด 2.5M/7M/11.4M/15.5M) · ค่าป้องกัน/หลบจากมอนเลเวลใกล้เคียง
  // ไม่ให้ EXP/เบี้ย/ของตอนฆ่า (รางวัล = พระเครื่องตอนผ่านดัน) · ผีพราย = ลูกน้องที่เรียก (ค่าตีจากมอนเลเวลเดียวกัน) · พระคุ้มกาย = ลูกน้องยืนนิ่ง เลือดตั้งตอนเรียก (3% เลือดบอส)
  ...Object.fromEntries((["easy", "normal", "hard", "hell"] as const).flatMap((k) => {
    const src = ({ easy: "mob039", normal: "mob055", hard: "mob069", hell: "mob082" } as const)[k];
    const base = fromData(src, { moveMs: 600, count: 0, sheet: "puroi_boss", element: "dark" });
    const ghost = fromData(src, { moveMs: 520, count: 0, sheet: "puroi-preta", element: "dark", retaliate: true });   // ผีเปรตห้อยพระ (แพ็ก 3 แทนผีพราย) เดินช้าไล่ผู้เล่น
    return [
      [`puroi_boss_${k}`, { ...base, name: "ปู่ร้อยพระ", level: PUROI_TIERS[k].level, maxHp: BOSS_CFGS[`puroi_${k}`].forms[0].hp, exp: 0, money: [0, 0] as [number, number], drop: undefined, boss: true, bossFight: true } as MobDef],
      [`puroi_ghost_${k}`, { ...ghost, name: "ผีเปรตห้อยพระ", level: PUROI_TIERS[k].level, exp: 0, money: [0, 0] as [number, number], drop: undefined, boss: false, minion: true, noShadow: true } as MobDef],
    ];
  })),
  // พญาชาละวัน (ชาละวันเกล็ดเพชร 4 ระดับ Lv.70/120/170/220 · shared/data/bossSkills_chalawan.json · เลือดค่าร่าง รอผู้ใช้ยืนยัน) · ค่าป้องกัน/หลบจากมอนเลเวลใกล้เคียง
  // ไม่ให้ EXP/เบี้ย/ของตอนฆ่า (รางวัลตอนผ่านดัน) · ลูกจระเข้ = ลูกน้องจากท่าเรียกลูกจระเข้ ไล่คนเลือดต่ำสุด (ค่าตีจากมอนเลเวลเดียวกัน) · ไม่มีเงาทั้งบอสและลูก (สเปกแพ็ก)
  ...Object.fromEntries((["easy", "normal", "hard", "hell"] as const).flatMap((k) => {
    const src = ({ easy: "mob034", normal: "mob049", hard: "mob064", hell: "mob077" } as const)[k];   // มอนธรรมดาเลเวลใกล้ระดับ (ไม่ใช่บอสแมพ)
    const base = fromData(src, { moveMs: 140, count: 0, sheet: "chalawan_boss", element: "water" });
    const croc = fromData(src, { moveMs: 480, count: 0, sheet: "chalawan-croc", element: "water" });   // 1.9 ช่อง/วิ ≈ 480 ms/ช่อง ตามสเปก (เทียบความเร็วผู้เล่น 150)
    return [
      [`chalawan_boss_${k}`, { ...base, name: "พญาชาละวัน", level: CHALAWAN_TIERS[k].level, maxHp: BOSS_CFGS[`chalawan_${k}`].forms[0].hp, exp: 0, money: [0, 0] as [number, number], drop: undefined, boss: true, bossFight: true, noShadow: true } as MobDef],
      [`chalawan_croc_${k}`, { ...croc, name: "ลูกจระเข้", level: CHALAWAN_TIERS[k].level, exp: 0, money: [0, 0] as [number, number], drop: undefined, boss: false, minion: true, noShadow: true, flipWalk: true } as MobDef],
    ];
  })),
  // พญามกรบัว (สระอโนดาตต้องสาป 4 ระดับ Lv.250/265/280/310 · shared/data/bossSkills_makara.json · server/src/makaraFight.ts · เลือดค่าร่าง รอผู้ใช้ยืนยัน) · ค่าป้องกัน/หลบจากมอนแดนสวรรค์เลเวลสูงสุด (mob089)
  // ไม่ให้ EXP/เบี้ย/ของตอนฆ่า (รางวัลตอนชนะ shared/anodat.ts) · ไม่มีลูกน้อง · ไม่มีเงา (สเปกแพ็ก) · ภาพร่าง 1 makara_f1 / ร่าง 2 makara_f2 (client/src/bossFx/bossForms.ts)
  ...Object.fromEntries((["easy", "normal", "hard", "hell"] as const).map((k) => {
    const base = fromData("mob089", { moveMs: 680, count: 0, sheet: "makara_f1", element: "water" });
    return [`makara_boss_${k}`, { ...base, name: "พญามกรบัว", level: MAKARA_TIERS[k].level, maxHp: BOSS_CFGS[`makara_${k}`].forms[0].hp, exp: 0, money: [0, 0] as [number, number], drop: undefined, boss: true, bossFight: true, noShadow: true, fierce: undefined, stunImmune: true } as MobDef];
  })),
  ...Object.fromEntries(PUROI_AMULET_COLORS.map((c) => [`puroi_amulet_${c}`, { name: "พระคุ้มกาย", maxHp: 1, def: 0, exp: 0, moveMs: 600_000, count: 0, sheet: `puroi-amulet-${c}`, atk: 0, hit: 0, flee: 0, defPct: 0, defBonus: 0, mdefPct: 0, money: [0, 0], minion: true, still: true, stunImmune: true } as MobDef])),
  // บอสโลก 3 ตัว (shared/worldBoss.ts WB_SLOTS · ผู้ใช้สั่ง 2026-10-23): ค่าพลังฐานจากบอสเขาราหู (mob078) · ภาพยืมมอนเดิมจนกว่าจะได้ชุดภาพจริง · เลือดตามรอบ (WB_SLOTS.hp)
  // ไม่ให้ EXP/เบี้ย/ของดรอป (รางวัลตามอันดับดาเมจ WB_REWARDS)
  ...Object.fromEntries(([["wb_elephant", "คชาสามเศียรสายฟ้า", "wb-elephant", "wind", "mob054"], ["wb_naga", "พญานาคเจ็ดเศียร", "wb-naga", "water", "mob042"], ["wb_demon", "ราชาอสูรสิบกร", "wb-demon", "fire", "mob048"]] as const).map(([id, name, sheet, element, base]) =>
    [id, { ...fromData(base, { moveMs: 700, count: 0, sheet, retaliate: true }), element: undefined, name: `${name} (บอสโลก)`, maxHp: wbSlotOf(id)?.hp ?? 30_000_000, exp: 0, money: [0, 0] as [number, number], drop: undefined, boss: true, bossFight: true } as MobDef])),   // bossFight = ยืนนิ่ง ร่ายสกิลตามตาราง (shared/data/bossSkills_wb.json)
};

/** ลูกน้องที่บอสเรียกระหว่างสู้ (ไม่อยู่ใน spawns ของแมพ): client ต้องโหลดภาพไว้ก่อน · ปู่ร้อยพระ = ผีพราย + พระคุ้มกาย */
export const minionTypesOf = (mobType: string): string[] => (mobType.startsWith("puroi_boss") ? Object.keys(MOBS).filter((k) => k.startsWith("puroi_ghost_") || k.startsWith("puroi_amulet_"))
  : mobType.startsWith("chalawan_boss") ? Object.keys(MOBS).filter((k) => k.startsWith("chalawan_croc_")) : mobType === "thotsakan_flame_king" ? ["flame_soldier_minion"] : mobType === "ramasun_storm_lord" ? ["rain_cloud_minion"] : mobType === "rahu_eclipse_lord" ? ["six_arm_minion"] : mobType === "phraphai_wind_god" ? ["wind_garuda_minion"] : mobType === "himavanta_frost_queen" ? ["ice_candle_minion", "ice_statue"] : mobType === "seven_head_naga_king" ? ["black_naga_minion"] : []);   // ทศกัณฐ์ = พลยักษ์   // ชาละวัน = ลูกจระเข้

export const TOWER_MOB_KINDS = {
  tower_orc: { name: "ยักษ์เฝ้าหอคอย", sheet: "tower-orc", moveMs: 560 },
  tower_mace: { name: "ยักษ์ทองคุมหอคอย", sheet: "tower-orc-mace", moveMs: 600, range: 10 },
} as const;
export const TOWER_MOB_LEVELS: readonly [number, number] = [100, 250];
export const towerMobId = (kind: keyof typeof TOWER_MOB_KINDS, level: number): string => `${kind}_${Math.round(level)}`;
/** ค่าพลังมอนที่เลเวล lv: เทียบเส้นตรงระหว่าง 2 ตัวใน ref (เรียงตามเลเวล) ที่เลเวลคร่อมอยู่ · เกินช่วง = ต่อเส้นจาก 2 ตัวริมสุด (หอคอย: ยักษ์ + บอสชั้น) */
export function mobStatsAtLevel(ref: readonly MobDef[], lv: number): Partial<MobDef> {
  const NUM = ["maxHp", "def", "exp", "atk", "hit", "flee", "defPct", "defBonus", "mdefPct"] as const;
  let i = ref.findIndex((d) => d.level! >= lv);
  if (i < 0) i = ref.length - 1; else if (i === 0) i = 1;
  let a = ref[i - 1], b = ref[i];
  for (let j = i - 1; j > 0 && a.level === b.level; j--) a = ref[j - 1];   // เลเวลซ้ำ: ถอยไปหาตัวที่เลเวลต่างกัน
  const t = a.level === b.level ? 0 : (lv - a.level!) / (b.level! - a.level!);
  const out: Partial<MobDef> = {};
  for (const k of NUM) out[k] = Math.max(0, Math.round((a[k] ?? 0) + ((b[k] ?? 0) - (a[k] ?? 0)) * t));
  const ma = a.money ?? [0, 0], mb = b.money ?? [0, 0];
  out.money = [Math.max(0, Math.round(ma[0] + (mb[0] - ma[0]) * t)), Math.max(0, Math.round(ma[1] + (mb[1] - ma[1]) * t))];
  return out;
}
{
  // gs_ = ศึกชิงเมือง (ทหารยาม exp 0 ไม่นับ ไม่งั้นค่าหอคอยชั้น 96-100 เป็น 0)
  const ref = Object.entries(MOBS).filter(([k, d]) => !k.startsWith("gs_") && !d.boss && !d.dummy && !d.bossFight && d.sheet && d.level && d.maxHp > 0).map(([, d]) => d).sort((a, b) => a.level! - b.level!);
  const at = (lv: number) => mobStatsAtLevel(ref, lv);
  if (ref.length >= 2) for (let lv = TOWER_MOB_LEVELS[0]; lv <= TOWER_MOB_LEVELS[1]; lv++) {
    const st = at(lv);
    for (const [kind, k] of Object.entries(TOWER_MOB_KINDS)) MOBS[towerMobId(kind as keyof typeof TOWER_MOB_KINDS, lv)] = { name: k.name, level: lv, count: 0, sheet: k.sheet, moveMs: k.moveMs, retaliate: true, towerOnly: true, ...("range" in k ? { range: k.range } : {}), maxHp: st.maxHp!, def: st.def!, exp: st.exp!, ...st };
  }
}

// EXP ขึ้นเลเวล จากตารางสมดุล (ชีตเลเวล → shared/data/levels.json) = 15 × เลเวล³
export const MAX_LEVEL = LEVELS.maxLevel;
/** หลอด EXP ยาวขึ้น (ผู้ใช้สั่ง 2026-10-21 "ขยายหลอด exp ให้เวลยากขึ้น 3 เท่า"): EXP ที่ต้องใช้ขึ้นเลเวล = ค่าใน levels.json × ตัวนี้ · 1 = ตามตาราง Excel */
// Lv.350+ = หลอดเดิม ×10 (EXP_HARD_FROM ด้านล่าง) · Lv.250–349 ใช้ขั้น 250 ×280
export const EXP_CURVE_STEPS: readonly { from: number; mult: number }[] = [{ from: 1, mult: 1 }, { from: 30, mult: 2 }, { from: 60, mult: 3 }, { from: 150, mult: 9 }, { from: 200, mult: 30 }, { from: 225, mult: 45 }, { from: 250, mult: 280 }];   // 250+ = หลังจุติ: ×280 ทุกเลเวล (ผู้ใช้เลือก 2026-11-18 · วัดอัตราจริง Lv225–249: คนฟาร์มเร็วสุดได้ราววันละ 1 เลเวล คนกลาง ๆ ราว 3 วันต่อเลเวล)   // 2026-11-02 ผู้ใช้สั่ง "200-250 ยากมาก ๆ": 200–224 ×30 (เดิม ×14) · 225+ ×45   // OBT วันแรกเลเวลขึ้นเร็วมาก (Lv.135 ใน 6 ชม.) ผู้ใช้สั่งชะลอ 150–200 ให้ช้าลง 2 เท่า 2026-11-01 (เดิม 150: ×4.5 · 200: ×7)
export const expCurveMult = (level: number): number => EXP_CURVE_STEPS.reduce((m, s) => (level >= s.from ? s.mult : m), 1);
/** หลอด EXP ก่อน 2026-12-03 (ไม่มีตัวคูณ Lv.350+) · ใช้แปลง EXP ที่เก็บไว้ให้คง % หลอดเดิม (expConvertV2) */
export const expToNextLegacy = (level: number) => { const l = Math.min(Math.max(level, 1), MAX_LEVEL); return Math.round(LEVELS.expToNext[l - 1] * expCurveMult(l)); };
/** Lv.350 ขึ้นไป (ผู้ใช้สั่ง 2026-12-03 "250-349 หลอดเดิม · 350 ขึ้นไป หลอดโหด 1 วัน 1 เวล"): หลอดเดิม ×10
 *  (ข้อมูลจริง 30 พ.ย.→3 ธ.ค.: ท็อป 4 คนได้ ~10 เวล/วันกับหลอดเดิม → ×10 ≈ 1 เวล/วัน) */
export const EXP_HARD_FROM = 350, EXP_HARD_MULT = 1;   // ยกเลิก ×10 แล้ว (ผู้ใช้สั่ง 2026-12-03 คืน "ผู้เล่นโวย เอาหลอดเดิมก่อนปรับ") · ×10 ใช้ช่วง 18:36–คืนเดียว (expV 2)
export const expToNext = (level: number) => {
  const l = Math.min(Math.max(level, 1), MAX_LEVEL);
  return l >= EXP_HARD_FROM ? expToNextLegacy(l) * EXP_HARD_MULT : expToNextLegacy(l);
};
/** แปลง EXP ที่เก็บไว้จากหลอดเก่า → หลอดใหม่ (คง % เดิม · ไม่เกินหลอด) · ใช้ครั้งเดียวต่อตัวละคร (quests.expV) */
export const expConvertV2 = (level: number, exp: number): number => {
  if (level < EXP_HARD_FROM || !(exp > 0)) return Math.max(0, exp || 0);
  const o = expToNextLegacy(level), n = expToNext(level);
  return Math.max(0, Math.min(n, Math.floor((exp / Math.max(1, o)) * n)));
};
/** expV 2 → 3: ตัวละคร Lv.350+ ที่สะสม EXP ตอนหลอด ×10 (รุ่น 192) → กลับหลอดเดิม คง % (หาร 10) · ต่ำกว่า 350 ไม่แตะ */
export const expConvertV3 = (level: number, exp: number): number =>
  level < EXP_HARD_FROM || !(exp > 0) ? Math.max(0, exp || 0) : Math.max(0, Math.min(expToNext(level), Math.floor(exp / 10)));
// ---------- ค่าพลังแบบ Ragnarok (docs/stat-system.md) — server คำนวณทุกค่า ----------
export type StatKey = "str" | "agi" | "vit" | "int" | "dex" | "luk";
export type Stats = Record<StatKey, number>;
export const STAT_KEYS: StatKey[] = ["str", "agi", "vit", "int", "dex", "luk"];
export const STAT_START = 5;   // ตัวละครใหม่ทุกค่าเริ่มที่ 5
export const STAT_MAX = 100;   // เพดานต่อค่า (เดิม 150 · ผู้ใช้สั่งลดเป็น 100 เมื่อ 2026-10-16) · ตัวละครที่มีค่าเกินอยู่แล้วคงเดิม แต่อัปเพิ่มไม่ได้
/** ราคารีเซ็ตค่าพลัง (เบี้ย · ผู้ใช้กำหนด) */
export const STAT_RESET_COST = 100_000;
/** ราคารีเซ็ตค่าพลังตามจำนวนครั้งที่เคยรีเซ็ต: ครั้งแรกฟรี ครั้งต่อไป STAT_RESET_COST (ผู้ใช้สั่ง 2026-10-23) */
export const statResetCost = (used: number): number => (used > 0 ? STAT_RESET_COST : 0);
export const newStats = (): Stats => ({ str: 5, agi: 5, vit: 5, int: 5, dex: 5, luk: 5 });
/** แต้มที่ได้ตอนเลเวลขึ้นเป็น newLevel */
/** เลเวลแรกที่ได้แต้ม: ได้ตั้งแต่เลเวลอัปครั้งแรก (ผู้ใช้สั่ง 2026-10-30 "สเตตัสอัพได้ตั้งแต่เวล 1" มือใหม่ Lv.1–100 เล่นยาก · เดิม 2026-10-16 เริ่มที่เลเวล 16) */
export const STAT_POINTS_FROM_LEVEL = 2;
/** เลเวลแรกที่ได้แต้มของกติกาก่อนหน้า (ใช้แปลงข้อมูลผู้เล่นเดิม: เพิ่มแต้มว่างที่ขาดให้ ไม่รีเซ็ต) */
export const STAT_POINTS_FROM_LEVEL_PREV = 16;
export const statPointsForLevel = (newLevel: number) => (newLevel >= STAT_POINTS_FROM_LEVEL ? 1 : 0);   // 1 แต้มต่อเลเวล (เลเวล 250 = 249 แต้ม)
/** แต้มรวมทั้งหมดที่ได้ตั้งแต่เลเวล 1 ถึง level */
export const statPointsTotal = (level: number, from: number = STAT_POINTS_FROM_LEVEL) => { let n = 0; for (let l = 2; l <= level; l++) if (l >= from) n++; return n; };
/**
 * รีเซ็ตค่าพลังฟรีรอบเปลี่ยนสูตร (ผู้ใช้สั่ง 2026-10-16: 1 แต้มต่อเลเวล ราคาขั้นละ 1) — ทำตอนผู้เล่นเข้าเกม ไม่ต้องรัน SQL
 * ตัวตรวจ: สูตรใหม่ ผลรวม (ค่า−5) + แต้มว่าง = statPointsTotal(เลเวล) เสมอ (ทุกการอัป/เลเวลอัปรักษาความเท่ากันนี้) · ถ้าไม่เท่า = ข้อมูลสูตรเก่า → ทุกค่าเป็น 5 + แต้มว่าง = statPointsTotal(เลเวล)
 * ทำซ้ำกี่ครั้งก็ได้ผลเท่าเดิม (ครั้งที่สองเป็นสูตรใหม่แล้ว ไม่เปลี่ยน) · บันทึกลง D1 ตามรอบ save ปกติ
 */
export function normalizeStatsForRule(level: number, st: Stats, points: number, bonus = 0, bonusPrev = bonus): { st: Stats; points: number; reset: boolean } {   // bonusPrev = แต้มนอกเลเวลตามกติกาก่อนหน้า (จุติเดิม 10/ครั้ง → 15 · 2026-11-22)   // bonus = แต้มนอกเลเวล (จุติ 10 แต้ม/ครั้ง · statPointsAll)
  const lv = Math.max(1, Math.floor(level));
  let spent = 0; for (const k of STAT_KEYS) spent += Math.max(0, st[k] - STAT_START);
  const total = statPointsTotal(lv) + bonus;
  if (spent + points === total) return { st, points, reset: false };
  const prev = statPointsTotal(lv, STAT_POINTS_FROM_LEVEL_PREV) + bonus;   // ข้อมูลกติกาเริ่มเลเวล 16: เติมแต้มว่างส่วนที่ขาด (สูงสุด 14) คงค่าที่อัปไว้
  if (spent + points === prev) return { st, points: points + (total - prev), reset: false };
  if (bonusPrev !== bonus && spent + points === statPointsTotal(lv) + bonusPrev) return { st, points: Math.max(0, points + (bonus - bonusPrev)), reset: false };   // ตัวละครที่จุติก่อนยกแต้มจุติ: เติมแต้มว่างส่วนต่าง คงค่าที่อัปไว้
  return { st: newStats(), points: total, reset: true };
}
/** ราคาเพิ่มค่าจาก x เป็น x+1 */
export const statCost = (_x: number) => 1;   // ราคาคงที่ 1 แต้มต่อขั้น (ผู้ใช้สั่ง 2026-10-16 · เดิม floor((x-1)/10)+2)
/** ราคารวมเพิ่มจาก x ไป n ขั้น */
export const statCostN = (x: number, n: number) => { let c = 0; for (let i = 0; i < n; i++) c += statCost(x + i); return c; };

/** อาชีพโจมตีกายภาพระยะไกล: ใช้ค่าที่สูงกว่าระหว่างพลังยิง (ratk · DEX หลัก + STR) กับ ATK (กลับเป็นแบบก่อน 2026-10-18 · ผู้ใช้สั่ง 2026-10-21 · เลิกกฎ "STR ไม่เพิ่ม ATK สายปืน" ของ 10-19) · อาชีพใหม่สายยิงใส่เพิ่มที่นี่ */
export const RANGED_PHYS_CLASSES: ReadonlySet<string> = new Set(["gun"]);
export const isRangedPhys = (cls: string | null | undefined): boolean => !!cls && RANGED_PHYS_CLASSES.has(cls);
/** พลังโจมตีกายภาพที่แสดง/ใช้ของอาชีพ: สายยิง = max(ratk, atk) · อื่น = atk */
export const physAtkOf = (cls: string | null | undefined, d: { atk: number; ratk: number }): number => (isRangedPhys(cls) ? Math.max(d.ratk, d.atk) : d.atk);

export interface Derived {
  defPct: number; mdefPct: number; // DEF / MDEF เกราะ (% จากอุปกรณ์)
  atk: number; ratk: number; matkMin: number; matkMax: number;
  hit: number; flee: number; perfectDodge: number; crit: number; // % ทั้งสองค่าหลัง
  maxHp: number; maxSp: number; defBonus: number; mdefBonus: number;
  aspdMs: number; castMul: number; hpRegen: number; spRegen: number; weight: number;
  rawDef?: number; rawMdef?: number;   // DEF/MDEF ดิบรวมของที่สวม (แสดงผลอย่างเดียว ไม่เข้าสูตร)
  mobDmgPct?: number;   // ดาเมจใส่มอน % ที่รวมอยู่ใน ATK/MATK แล้ว (PK หักออก)
}
const f = Math.floor;

/**
 * ตัวปรับค่าจากสถานะ/พาสซีฟ (ขั้น B2) — จุดเดียวที่บัฟ/ดีบัฟเข้าสูตรค่าพลัง (derive) · ทุกค่าเป็น 0 = ไม่เปลี่ยนอะไร
 * *Pct = เปอร์เซ็นต์คูณค่าเดิม (atk matk maxHp maxSp) หรือ "จุด %" บวกเข้า (defPct) · critPct/hit/flee = บวกตรง ๆ · aspdPct = ตีเร็วขึ้น %
 * slowPct = ช้าลง % (เวลาตี/เดินนานขึ้น) · breakPct = เกราะแตก (ลด defPct เป็นจุด % และลด DEF เสริม %)
 */
export interface StatMods {
  atkPct?: number; matkPct?: number; defPct?: number; critPct?: number; hit?: number; flee?: number;
  maxHpPct?: number; maxSpPct?: number; aspdPct?: number; healGivenPct?: number; slowPct?: number; breakPct?: number;
  hitDownPct?: number;  // ความแม่นลด % (ดีบัฟ hit_down · นกยูงทองรำแพน)
  mobDmgPct?: number;   // ดาเมจใส่มอน/บอส % (บัฟพรปราบมาร · พระติดตัว) = บวก ATK/MATK แล้วหักออกตอน PK (pkDamage) และไม่เพิ่มฮีล (classHealMatk)
}
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** ใช้ตัวปรับกับค่าที่คำนวณแล้ว (derive เรียกเท่านั้น) · เกราะแตกลดเฉพาะ DEF (ไม่แตะ MDEF) */
function applyMods(d: Derived, m: StatMods): Derived {
  const up = (v: number, pct?: number) => (pct ? Math.round(v * (1 + pct / 100)) : v);
  const maxHp = m.maxHpPct ? f(d.maxHp * (1 + m.maxHpPct / 100)) : d.maxHp;
  const maxSp = m.maxSpPct ? f(d.maxSp * (1 + m.maxSpPct / 100)) : d.maxSp;
  const brk = m.breakPct ?? 0;
  let aspdMs = d.aspdMs;
  if (m.aspdPct) aspdMs = Math.max(300, Math.round(aspdMs / (1 + m.aspdPct / 100)));
  if (m.slowPct) aspdMs = Math.round(aspdMs / (1 - clamp(m.slowPct, 0, 95) / 100));
  return {
    ...d,
    atk: up(up(d.atk, m.atkPct), m.mobDmgPct), ratk: up(up(d.ratk, m.atkPct), m.mobDmgPct),
    matkMin: up(up(d.matkMin, m.matkPct), m.mobDmgPct), matkMax: up(up(d.matkMax, m.matkPct), m.mobDmgPct),
    ...(m.mobDmgPct ? { mobDmgPct: (d.mobDmgPct ?? 0) + m.mobDmgPct } : {}),
    hit: m.hitDownPct ? Math.round((d.hit + (m.hit ?? 0)) * (1 - clamp(m.hitDownPct, 0, 100) / 100)) : d.hit + (m.hit ?? 0), flee: d.flee + (m.flee ?? 0), crit: Math.min(CRIT_MAX, d.crit + (m.critPct ?? 0)),
    defPct: clamp(d.defPct + (m.defPct ?? 0) - brk, 0, DEF_PCT_MAX),
    defBonus: brk ? f(d.defBonus * (1 - clamp(brk, 0, 100) / 100)) : d.defBonus,
    maxHp, maxSp, aspdMs,
    hpRegen: d.hpRegen - f(d.maxHp / 200) + f(maxHp / 200),   // ส่วนที่ผูกกับ HP/SP สูงสุดคิดใหม่ตามค่าหลังปรับ
    spRegen: d.spRegen - f(d.maxSp / 100) + f(maxSp / 100),
  };
}

/** ค่าที่คำนวณจากค่าหลัก + อุปกรณ์ (โบนัสค่าพลังบวกเข้าค่าหลัก, ATK อาวุธบวกเข้า ATK) · mods = สถานะ/พาสซีฟ (ไม่ใส่ = เหมือนเดิมทุกตัวเลข) */
export function derive(level: number, base: Stats, gear: Gear = NO_GEAR, mods?: StatMods): Derived {
  const d = deriveBase(level, base, gear);
  return mods ? applyMods(d, mods) : d;
}

/** เพิ่ม % ของค่ารวม (ปัดลงเหมือนสูตรอื่น) · ไม่มี % = ค่าเดิมเป๊ะ (ไม่แตะเลขทศนิยม) */
const pct = (v: number, p?: number): number => (p ? f(v * (1 + p / 100)) : v);

function deriveBase(level: number, base: Stats, gear: Gear): Derived {
  const s = { ...base };
  for (const k of STAT_KEYS) s[k] += gear.bonus[k];
  // HP: VIT 1% · STR 0.5% · AGI 0.2% ของ HP ฐานต่อแต้ม (ผู้ใช้สั่ง 2026-10-18 · เดิมมีแค่ VIT)
  const maxHp = pct(f((40 + level * 12) * (1 + s.vit / 100 + s.str * 0.005 + s.agi * 0.002)) + gear.maxHp, gear.hpPct);   // gear.* = ค่าเพิ่มจากอุปกรณ์ฐาน (0 เมื่อไม่มี)
  const maxSp = pct(f((10 + level * 2) * (1 + s.int / 200)) + Math.max(0, s.int - 5) * (1 + Math.floor(level / 20)) + gear.maxSp, gear.spPct);   // INT แต่ละแต้มเหนือ 5 เพิ่ม SP ตรง ๆ (1 + เลเวล÷10) (เดิมเพิ่มแค่ ~0.3 ต่อแต้ม น้อยเกินไป — ผู้เล่นแจ้ง)
  return {
    defPct: gear.rawDef ? defPctAtLevel(gear.rawDef, gear.defFlat ?? 0, level) : gear.defPct, mdefPct: gear.mdefPct,   // DEF ดิบ → % ตามเลเวล (defPctAtLevel 2026-10-26)
    atk: pct(s.str + f(s.str / 10) ** 2 + f(s.dex / 5) + f(s.luk / 5) + gear.atk, gear.atkPct),
    ratk: pct(s.dex + f(s.dex / 10) ** 2 + f(s.str / 5) + f(s.luk / 5) + gear.atk, gear.atkPct),   // STR เพิ่มพลังยิงเหมือนเดิม (ผู้ใช้สั่ง 2026-10-21)
    matkMin: pct(s.int + f(s.int / 7) ** 2 + gear.matk, gear.matkPct),
    matkMax: pct(s.int + f(s.int / 5) ** 2 + gear.matk, gear.matkPct),
    hit: level + s.dex + (gear.hit ?? 0),
    flee: level + s.agi + gear.flee,
    perfectDodge: 1 + s.luk / 10,
    crit: Math.min(CRIT_MAX, 1 + s.luk * 0.3 + (gear.crit ?? 0)),
    maxHp, maxSp,
    defBonus: f(s.vit / 2),
    mdefBonus: s.int + f(s.vit / 5),   // ทุก 5 VIT ได้ MDEF เสริม +1 (ผู้ใช้สั่ง 2026-10-18)
    aspdMs: aspdMsOf(s.agi, s.dex),
    castMul: Math.max(0, 1 - s.dex / 150),
    hpRegen: 1 + f(s.vit / 5) + f(maxHp / 200),   // โบนัสฟื้น HP (บวกกับ 5% ของ HP สูงสุด ทุก REGEN_MS)
    spRegen: 1 + f(s.int / 6) + f(maxSp / 100),   // โบนัสฟื้น SP (ผู้ใช้สั่ง 2026-10-20 กลับเป็นสูตรก่อน 2026-10-18)
    weight: 2000 + s.str * 30,
    ...(gear.rawDef ? { rawDef: gear.rawDef } : {}), ...(gear.rawMdef ? { rawMdef: gear.rawMdef } : {}),
  };
}

/** ความเร็วตี (ผู้ใช้ให้ปรับสมดุลเอง 2026-10-12: เดิมต่อแต้ม AGI ลดแค่ ~5 ms จนไม่รู้สึก)
 *  ตีเร็วขึ้น % = AGI × 0.8 · ช่วงเวลา = 1200 ÷ (1 + %/100) · ต่ำสุด 300 ms
 *  ตัวอย่าง: AGI 20 → 1034 ms · AGI 50 → 857 ms · AGI 100 → 667 ms · AGI 150 (สูงสุด) → 545 ms */
export const ASPD_BASE_MS = 1200;
export const aspdMsOf = (agi: number, _dex?: number): number => Math.max(300, Math.round(ASPD_BASE_MS / (1 + (agi * 0.8) / 100)));   // DEX ไม่เพิ่มความเร็วตีแล้ว (ผู้ใช้สั่ง 2026-10-18)

/** โอกาสผู้เล่นหลบการโจมตีของมอน % (ผู้ใช้ให้ปรับสมดุลเอง 2026-10-12: เดิมมอนตีไม่พลาด ค่าหลบไม่มีผล)
 *  = (FLEE ผู้เล่น − HIT มอน × 0.55) × 0.5 · ขอบ 0–60 · มอนเลเวลสูงกว่า (HIT มากกว่า) หลบยากขึ้น เลเวลต่ำกว่าหลบง่ายขึ้น
 *  ตัวอย่าง Lv.87 ปะทะมอน Lv.87 (HIT ≈ 156): AGI 5 → ~3% · AGI 30 → ~15% · AGI 100 → ~50% · AGI 150 → 60% */
export const MOB_DODGE_MAX = 60;
/** PvP (ดวล/PK/ศึกชิงเมือง): โอกาสตีโดนขั้นต่ำ 30% · ผู้ใช้สั่ง 2026-12-08 (ผู้เล่นแจ้ง FLEE 1300+ แต่ HIT สูงสุด ~1000 = ตีโดนแค่ 5%) · ตีมอนใช้ 5% เดิม */
export const PVP_MIN_HIT_PCT = 30;
export const mobDodgePct = (playerFlee: number, mobHit: number): number => Math.min(MOB_DODGE_MAX, Math.max(0, (playerFlee - mobHit * 0.55) * 0.5));

/** ตัวคูณดาเมจคริติคอล (ไม่หัก DEF · ผู้ใช้สั่ง 2026-10-20 กลับเป็นแบบก่อน 2026-10-18 ที่เคยเป็น ×2.0 หัก DEF) */
export const CRIT_MULT = 1.4;
/** เพดานโอกาสคริ (%) (ผู้ใช้สั่ง 2026-10-25 "คริติคอลควรตันที่ 100") */
export const CRIT_MAX = 100;
/** ค่าติดตัวประจำอาชีพ (ผู้ใช้กำหนด 2026-10-26 · ใช้ทั้งเกม · server recalc เรียก applyClassTraits หลัง derive)
 *  hp = คูณเลือดสูงสุด · atk = คูณ ATK/ATK ระยะไกล/MATK (ดาเมจ — ฮีลไม่ลดตาม ใช้ classHealMatk) · crit = +% คริ · aspd = ตีเร็วขึ้น % · flee = FLEE +% · def = DEF% +/- จุด · heal = ฮีลแรงขึ้น %
 *  มวย: เลือดเยอะ ถึกสุด โจมตีกลาง ๆ · ดาบคู่: คริ ตีไว หลบ เลือดน้อย · ปืน: ตีแรง ตีไกล คริ เลือด/ป้องกันน้อยสุด · พระ (ฤๅษี): ตีเบา ฮีลแรง เลือดเยอะ */
export interface ClassTraits { hp: number; atk: number; mobDmg?: number; crit?: number; aspd?: number; flee?: number; hit?: number; def?: number; mdef?: number; heal?: number; noCrit?: boolean; magicCrit?: boolean; move?: number }   // magicCrit = เวทติดคริได้ (ปกติเวทไม่ติดคริ · ใช้ค่าคริของตัวละคร × CRIT_MULT · เฉพาะตีมอน) · hit = HIT ± % · mdef = MDEF ± % · noCrit = ตีไม่ติดคริเลย · move = เดินไวขึ้น %
/* ตารางล่าสุดจากผู้ใช้ 2026-10-26 */
export const MAGIC_CRIT_ALL = true;   // เวททุกอาชีพติดคริได้ (ผู้ใช้สั่ง 2026-10-31 "ปรับให้ธาตุสามารถคริได้" → เวททุกอาชีพ) · false = เฉพาะอาชีพที่มี magicCrit (หมอผี)
export const magicCritOf = (cls: string | null | undefined): boolean => !!cls && (MAGIC_CRIT_ALL || !!CLASS_TRAITS[cls]?.magicCrit);
export const CLASS_TRAITS: Readonly<Record<string, ClassTraits>> = {
  muay: { hp: 1.65, atk: 1.5, flee: -50, hit: 40, def: 20 },   // ผู้ใช้สั่ง 2026-11-10: atk 1.25 → 1.35 → 1.5 (เป้า ~75% ของปืนในบอสโลก) · 2026-11-09: atk 1.0 → 1.25 · ผู้ใช้สั่ง 2026-10-26 (รอบล่าสุด): หลบ −50% · ฮิต +40% (ตีแอสโดน)
  twinblade: { hp: 1.5, atk: 1.65, crit: 10, aspd: 15, flee: 10, def: 5 },   // ผู้ใช้สั่ง 2026-11-10: atk 1.35 → 1.45 → 1.65 (เป้า ~80% ของปืนในบอสโลก) · 2026-11-09: atk 1.2 → 1.35
  gun: { hp: 1.0, atk: 1.6, crit: 20, aspd: 10, flee: -50, hit: 20, def: -15 },   // ผู้ใช้สั่ง 2026-11-09: atk 1.5 → 1.6 (บัฟปืนคู่กับเนิฟหมอผี) · 2026-10-26 (รอบล่าสุด)
  mage: { hp: 1.8, atk: 0.8, mobDmg: 15, heal: 20, def: 0 },   // mobDmg = ดาเมจใส่มอน +15% ติดตัว (ผู้ใช้สั่ง 2026-10-26 "พระต้องฟาร์มคนเดียวได้")
  shaman: { hp: 1.0, atk: 1.25, magicCrit: true, def: -30, mdef: -30, flee: -100, hit: 100, move: 10 },   // หมอผี (ผู้ใช้สั่ง 2026-11-10: 1.15 → 1.25 ผู้เล่นบ่นเยอะ · 2026-11-09: atk 1.5 → 1.35 → 1.25 → 1.15 เนิฟ ดาเมจบอสโลกนำปืน 20–40% + ผู้เล่นร้องเรียน PK · 2026-10-31: เลือด 0.65 → 1.0 เท่าปืน · 2026-10-30: atk 1.35 → 1.5 · ติดคริได้แล้ว (เดิมเวทไม่ติดคริ) · ผู้ใช้สั่ง 2026-10-29: เลือด 0.65 · DEF/MDEF −30% · หลบ −100% · HIT +100% · เวทไม่ติดคริ · เดินไว 10% · atk 1.35 เดิม 2026-10-27) ดู docs/shaman-class.md
};
export const classTraitsOf = (cls: string | null | undefined): ClassTraits | undefined => CLASS_TRAITS[cls ?? ""];
export const classHpMul = (cls: string | null | undefined): number => classTraitsOf(cls)?.hp ?? 1;
export function applyClassTraits(d: Derived, cls: string | null | undefined, level = 250): Derived {
  const t = classTraitsOf(cls);
  if (!t) return d;
  const maxHp = Math.round(d.maxHp * t.hp), k = t.atk * (1 + (t.mobDmg ?? 0) / 100);
  return {
    ...d, maxHp,
    atk: Math.max(1, Math.round(d.atk * k)), ratk: Math.max(1, Math.round(d.ratk * k)),
    matkMin: Math.max(1, Math.round(d.matkMin * k)), matkMax: Math.max(1, Math.round(d.matkMax * k)),
    ...(t.mobDmg ? { mobDmgPct: Math.round(((1 + (d.mobDmgPct ?? 0) / 100) * (1 + t.mobDmg / 100) - 1) * 1000) / 10 } : {}),
    crit: t.noCrit ? 0 : Math.min(CRIT_MAX, d.crit + (t.crit ?? 0)),
    aspdMs: t.aspd ? Math.max(300, Math.round(d.aspdMs / (1 + t.aspd / 100))) : d.aspdMs,
    flee: t.flee ? Math.max(0, Math.round(d.flee * (1 + t.flee / 100))) : d.flee,
    hit: t.hit ? Math.max(0, Math.round(d.hit * (1 + t.hit / 100))) : d.hit,   // ตีแม่น ± % (มวย +50)   // หลบ ± % (มวย/ปืน −30 · แอส +20)
    // ป้องกันอาชีพ = % ของ DEF ดิบ (ผู้ใช้สั่ง 2026-10-26 "คิด % หน้า"): มวย DEF ดิบ +15% · ปืน −10% แล้วแปลงเป็น % ตามสูตรเดิม (ไม่มี DEF ดิบ = ไม่มีผล)
    ...(t.def && d.rawDef ? (() => { const raw2 = Math.max(0, Math.round(d.rawDef * (1 + t.def / 100))); return { rawDef: raw2, defPct: Math.round(Math.min(DEF_PCT_MAX, Math.max(0, d.defPct - defPctAtLevel(d.rawDef, 0, level) + defPctAtLevel(raw2, 0, level))) * 10) / 10 }; })() : {}),
    ...(t.mdef ? { mdefPct: Math.max(0, Math.round(d.mdefPct * (1 + t.mdef / 100) * 10) / 10) } : {}),   // MDEF เกราะ ± % (หมอผี −30)
    hpRegen: d.hpRegen - Math.floor(d.maxHp / 200) + Math.floor(maxHp / 200),
  };
}
/** เวลาเดิน 1 ช่องของอาชีพ (ms) · move = เดินไวขึ้น % ของเวลาเดิน (หมอผี 10% → 150 → 135 · ผู้ใช้เลือก 2026-10-29) */
export const classMoveMs = (base: number, cls: string | null | undefined): number => { const m = classTraitsOf(cls)?.move ?? 0; return m ? Math.round(base * (1 - m / 100)) : base; };
/** MATK ที่ใช้คิดฮีล: ไม่ลดตาม atk ของอาชีพ (พระตีเบาแต่ฮีลแรง) × ฮีลเพิ่มของอาชีพ */
export const classHealMatk = (d: { matkMin: number; matkMax: number; mobDmgPct?: number }, cls: string | null | undefined): { matkMin: number; matkMax: number } => {
  const t = classTraitsOf(cls);
  const k = (1 + (t?.heal ?? 0) / 100) / (t?.atk || 1) / (1 + (d.mobDmgPct ?? 0) / 100);   // ไม่นับโบนัสดาเมจใส่มอน
  if (k === 1) return d;
  return { matkMin: Math.round(d.matkMin * k), matkMax: Math.round(d.matkMax * k) };
};
/** โจมตีกายภาพ 1 ครั้ง ตามสูตรใน docs/stat-system.md */
export function physicalAttack(
  att: { atk: number; hit: number; crit: number; noMiss?: boolean; elemMul?: number; critMul?: number; minHit?: number },   // minHit = โอกาสโดนขั้นต่ำ % (PvP = PVP_MIN_HIT_PCT · ไม่ใส่ = 5)   // critMul = ตัวคูณคริ (ไม่ใส่ = CRIT_MULT · ยันต์หัวใจสิงห์)  // crit เป็น %, noMiss = ตีโดนแน่นอน (ไม่พลาด และผู้เล่นหลบสมบูรณ์ไม่ได้), elemMul = ตัวคูณธาตุ (ไม่ใส่ = 1 ผลเท่าสูตรเดิมทุกตัวเลข)
  def: { flee: number; defPct: number; defBonus: number; perfectDodge?: number },    // perfectDodge % (เฉพาะผู้เล่น)
  rng: () => number = Math.random,
): { dmg: number; crit: boolean; miss: boolean } {
  const em = att.elemMul ?? 1;   // ตัวคูณธาตุ คูณก่อนปัดเศษ (ปัดครั้งเดียว) ลำดับคำนวณดู shared/elementConfig.ts
  // สุ่มโดน/หลบก่อน แล้วค่อยสุ่มคริจากครั้งที่โดน: คริ X% = X% ของครั้งที่ตีโดนจริง (ผู้ใช้สั่ง 2026-11-01 · เดิมสุ่มคริก่อนและคริโดนเสมอ ตีมอนหลบเก่งเห็นคริถี่เกิน %)
  const hitPct = att.noMiss ? 100 : Math.min(95, Math.max(att.minHit ?? 5, 80 + att.hit - def.flee));
  if (rng() * 100 >= hitPct) return { dmg: 0, crit: false, miss: true };
  if (!att.noMiss && def.perfectDodge && rng() * 100 < def.perfectDodge) return { dmg: 0, crit: false, miss: true };
  if (rng() * 100 < att.crit) return { dmg: Math.max(1, Math.round(att.atk * (att.critMul ?? CRIT_MULT) * em)), crit: true, miss: false };   // คริ: ไม่หัก DEF
  const dmg = Math.round(att.atk * (0.9 + rng() * 0.2) * (1 - def.defPct / 100) * em - def.defBonus);
  return { dmg: Math.max(1, dmg), crit: false, miss: false };
}

/**
 * ค่าสู้ของมอนหลังสถานะ (เกราะแตก = ลด defPct เป็นจุด % และลด defBonus เป็น %) · ไม่มี mods = ค่าเดิมของมอน
 * ใช้ฝั่งตั้งค่าผู้ถูกตีใน physicalAttack/magicAttack (จุดเดียว)
 */
export function foeDefense(def: { flee?: number; defPct?: number; defBonus?: number; mdefPct?: number }, mods?: StatMods): { flee: number; defPct: number; defBonus: number; mdefPct: number } {
  const brk = clamp(mods?.breakPct ?? 0, 0, 100);
  return {
    flee: def.flee ?? 0,
    defPct: brk ? Math.max(0, (def.defPct ?? 0) - brk) : (def.defPct ?? 0),
    defBonus: brk ? f((def.defBonus ?? 0) * (1 - brk / 100)) : (def.defBonus ?? 0),
    mdefPct: def.mdefPct ?? 0,
  };
}

/** เวลาเดิน/ตี 1 ครั้งหลังช้า (slowPct = % ช้าลง): 0 = เท่าเดิม */
export const slowedMs = (ms: number, slowPct?: number): number => (slowPct ? Math.round(ms / (1 - clamp(slowPct, 0, 95) / 100)) : ms);

/**
 * โจมตีเวท 1 ครั้ง (ฮีล/ดาเมจเวทของฤๅษี): MATK สุ่มระหว่าง matkMin–matkMax × pct% × ตัวคูณธาตุ หัก MDEF % ของเป้า · ไม่พลาด ไม่คริ
 * ปัดเศษครั้งเดียวตอนท้ายเหมือน physicalAttack
 */
export function magicAttack(
  att: { matkMin: number; matkMax: number; pct: number; elemMul?: number },
  def: { mdefPct?: number },
  rng: () => number = Math.random,
): { dmg: number } {
  const roll = att.matkMin + (att.matkMax - att.matkMin) * rng();
  const dmg = Math.round(roll * (att.pct / 100) * (1 - (def.mdefPct ?? 0) / 100) * (att.elemMul ?? 1));
  return { dmg: Math.max(1, dmg) };
}

/** ตีมอนที่เลเวลต่างจากผู้เล่นเกินนี้ (สูงหรือต่ำกว่า) ไม่ได้ EXP (ผู้ใช้สั่ง 2026-10-21) · ใช้กับฆ่ามอนในแมพ (รวมแบ่งปาร์ตี้) และบอทออฟไลน์ */
export const EXP_LEVEL_GAP = 20;
export const expLevelOk = (playerLevel: number, mobLevel: number): boolean => Math.abs((mobLevel || 1) - playerLevel) <= EXP_LEVEL_GAP;
/** ห่าง 15–20 เลเวล = ได้ EXP 25% (ผู้ใช้สั่ง 2026-10-21) · ห่างไม่ถึง 15 = เต็ม · เกิน 20 = 0 */
export const EXP_REDUCE_GAP = 15, EXP_REDUCE_PCT = 25;
export const expLevelMult = (playerLevel: number, mobLevel: number): number => { const g = Math.abs((mobLevel || 1) - playerLevel); return g > EXP_LEVEL_GAP ? 0 : g >= EXP_REDUCE_GAP ? EXP_REDUCE_PCT / 100 : 1; };
