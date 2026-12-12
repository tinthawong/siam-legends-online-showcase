// หอคอย 100 ชั้น (ดันเจี้ยนปาร์ตี้): ลอจิกล้วนใช้ร่วม client/server · สเปกที่ผู้ใช้ตกลง (2026-10-11):
//   ปาร์ตี้เข้า (คนเดียวก็นับเป็นปาร์ตี้ 1 คน) · เลเวล 30+ · วันละ 2 รอบต่อคน (รีเซ็ต 05:00 เหมือนเควสประจำวัน)
//   1 ปาร์ตี้ = 1 ห้อง ปิดเมื่อทุกคนออก/ตายหมด · เคลียร์มอนทั้งชั้นแล้วขึ้นชั้นถัดไป · ทุก 10 ชั้นเป็นบอส + กล่องสุ่ม
//   จุดเซฟทุก 10 ชั้น (ชั้น 11, 21, …) รอบหน้าเริ่มจากจุดเซฟที่ถึงแล้วได้
import { MOBS, mobStatsAtLevel } from "./game";
import { MOB_SKILLS } from "./mobSkills";
import { MAPS } from "./map";
import { DAILY_RESET_HOUR } from "./dailyQuest";

export const TOWER_ENABLED = true;
/** เปิดชั้น 1 ให้ทุกคน (false = เข้าได้เฉพาะ GM + TOWER_TESTERS · คนอื่นเห็น "เร็ว ๆ นี้" · ผู้ใช้สั่ง 2026-10-26 ทดสอบก่อนเปิดจริง) */
export const TOWER_PUBLIC = true;   // เปิดให้ทุกคนแล้ว (ผู้ใช้สั่ง 2026-10-27 "เปิดให้ดันลงได้แล้ว")
export const TOWER_TESTERS: string[] = [];   // เทสต์เติมชื่อเพิ่มได้
export const towerAllowed = (name: string, isGm: boolean): boolean => TOWER_PUBLIC || isGm || TOWER_TESTERS.some((n) => n.toLowerCase() === name.trim().toLowerCase());
export const TOWER_ID = "tower";            // id แมพของห้องหอคอย (ไม่อยู่ใน MAPS · ดู getMap)
export const TOWER_MIN_LEVEL = 100;   // ผู้ใช้สั่ง 2026-10-25 (เดิม 30): ชั้นแรกมอน Lv.100
export const TOWER_FLOORS = 100;
export const TOWER_DAILY_RUNS = 1;   // ผู้ใช้สั่ง 2026-10-25 "ลงได้วันละ 1 ครั้ง" (เดิม 2)
export const TOWER_BOSS_EVERY = 10;
export const TOWER_NEXT_DELAY_MS = 4000;    // เคลียร์ชั้นแล้วรอเท่านี้ก่อนย้ายไปชั้นถัดไป
export const TOWER_IDLE_CLOSE_MS = 10 * 60_000;

/** สถานะหอคอยของผู้เล่น (เก็บใน QuestLog.tower → D1 คอลัมน์ quests · ไม่ต้องมี migration) */
/** live = รอบที่กำลังลงอยู่ (boot = รหัสรอบเปิดของ ChatHub ตอนเข้า) · เซิร์ฟรีโหลดแล้วห้องหาย = คืนรอบ (ผู้ใช้สั่ง 2026-10-27) */
export interface TowerState { day: number; runs: number; best: number; live?: { boot: string } }
/** สิทธิ์กลับเข้าห้องหอคอย: หมดเมื่อไม่มีความเคลื่อนไหว (เคลียร์ชั้น/เข้าห้อง) เกินเท่านี้ (ผู้ใช้สั่ง 2026-10-27 นับจากล่าสุด ไม่ใช่ตอนเริ่ม) */
export const TOWER_ASSIGN_IDLE_MS = 30 * 60_000;

const dayKey = (ms: number): number => Math.floor((ms + (7 - DAILY_RESET_HOUR) * 3600_000) / 86_400_000);
export const towerDay = dayKey;

export function parseTower(raw: unknown): TowerState | undefined {
  const v = raw as Partial<TowerState> | null | undefined;
  if (!v || typeof v !== "object") return undefined;
  const n = (x: unknown) => (Number.isFinite(x) && (x as number) >= 0 ? Math.floor(x as number) : 0);
  const live = v.live && typeof v.live === "object" && typeof (v.live as { boot?: unknown }).boot === "string" ? { boot: String((v.live as { boot: string }).boot).slice(0, 40) } : undefined;
  return { day: n(v.day), runs: n(v.runs), best: Math.min(TOWER_FLOORS, n(v.best)), ...(live ? { live } : {}) };
}
/** รอบที่เหลือวันนี้ (ข้ามวันแล้ว = เต็ม) */
export const towerRunsLeft = (t: TowerState | undefined, now: number): number =>
  Math.max(0, TOWER_DAILY_RUNS - (t && t.day === dayKey(now) ? t.runs : 0));
/** ชั้นเริ่ม (เดิมเป็นจุดเซฟทุก 10 ชั้น · ตอนนี้ทุกคนเริ่มชั้น 1) */
export const towerCheckpoint = (_best: number): number => 1;   // ผู้ใช้สั่ง 2026-10-25 "ลงไปแล้วก็รันยาว 1-100": เริ่มชั้น 1 ทุกรอบ (เดิมเริ่มต่อจากชั้นบอสที่ผ่านแล้ว)
/** ชั้นเริ่มของปาร์ตี้ = จุดเซฟต่ำสุดของสมาชิก (คนที่ถึงน้อยสุดไม่ถูกข้ามชั้น) */
export const towerStartFloor = (bests: number[]): number => (bests.length ? Math.min(...bests.map(towerCheckpoint)) : 1);

export const isBossFloor = (f: number): boolean => f % TOWER_BOSS_EVERY === 0;
/** เลเวลมอนเป้าหมายของชั้น: ชั้น 1 = 100 → ชั้น 100 = 250 (ผู้ใช้สั่ง 2026-10-25 · เดิม 25 → 225) */
export const floorLevel = (f: number): number => Math.round(100 + ((Math.min(Math.max(f, 1), TOWER_FLOORS) - 1) * 150) / 99);
/** มอนมาเป็นระลอก (ผู้ใช้สั่ง 2026-10-25 "มอนจะมารุมตี"): ชั้นปกติแบ่ง TOWER_WAVES ระลอก · ชั้นบอส = ลูกน้องก่อนแล้วบอส
 *  ระลอกใหม่มาเมื่อระลอกเดิมตายหมดแล้ว TOWER_WAVE_GAP_MS · ทุกตัวที่เกิดวิ่งเข้าตีผู้เล่นที่ใกล้สุดทันที ไม่จำกัดระยะ (server: spawnTowerWave) */
export const TOWER_WAVES = 1;   // ผู้ใช้สั่ง 2026-10-27 "1 ชั้นมี 1 ระลอกพอ" (เดิม 3) = ชั้นละ 20 ตัว
export const TOWER_WAVE_GAP_MS = 1500;
/** รางวัลยันต์กันลดระดับ (ผูกตัวละคร): จบชั้นที่หาร every ลงตัว ได้ count ใบ · กล่องบอสไม่มียันต์แล้ว (รวมทั้งหอ 4 ใบ) */
export const TOWER_FLOOR_REWARD = { item: "charm_protect_cb", count: 1, every: 25 } as const;   // ผู้ใช้สั่ง 2026-10-26 "จบทุก 25 ชั้นได้ยันต์กันแตก 1 อัน รวม 4 อัน" (ชั้น 25/50/75/100 · เดิมทุกชั้น)
export const TOWER_WAVE_SIZE = 20;   // มอนต่อระลอก (ผู้ใช้สั่ง 2026-10-25 "ระลอกละ 20 ตัว") · ชั้นบอส: ลูกสมุน 1 ระลอก แล้วบอส
export interface WaveMob { type: string; boss: boolean }
export function floorWaves(plan: FloorMob[], boss: boolean): WaveMob[][] {
  if (boss && plan.length) {
    const adds = plan.slice(1).flatMap((m) => Array.from({ length: m.count }, () => ({ type: m.type, boss: false })));
    return [...(adds.length ? [adds] : []), [{ type: plan[0].type, boss: true }]];
  }
  const all: WaveMob[] = [];   // สลับชนิดกันให้แต่ละระลอกมีทั้งสองชนิด
  const left = plan.map((m) => ({ ...m }));
  while (left.some((m) => m.count > 0)) for (const m of left) if (m.count > 0) { all.push({ type: m.type, boss: false }); m.count--; }
  const n = Math.min(TOWER_WAVES, all.length), waves: WaveMob[][] = [];
  for (let i = 0, at = 0; i < n; i++) { const size = Math.ceil((all.length - at) / (n - i)); waves.push(all.slice(at, at + size)); at += size; }
  return waves;
}

export interface FloorMob { type: string; count: number }
/** เลือดบอสคูณตามชั้น (ผู้ใช้สั่ง: ไปไกลขึ้นบอสเลือดเยอะขึ้นเรื่อย ๆ): ชั้น 10 ×2.5 · ชั้น 50 ×8.5 · ชั้น 100 ×16 (ปรับที่ค่านี้ค่าเดียว) */
export const bossHpMul = (f: number): number => 1 + 0.15 * Math.min(Math.max(f, 1), TOWER_FLOORS);
/** บอสที่สุ่มได้: บอสประจำแมพที่เกิดในแมพของเกม (มีภาพ) */
export const bossPool = (): string[] => Object.keys(MOBS).filter((id) => MOBS[id].boss && MOBS[id].sheet && MOBS[id].maxHp > 0 && !MOBS[id].towerOnly && !MOBS[id].dummy && Object.values(MAPS).some((g) => g.zones[id]));   // บอสประจำแมพเรา (ผู้ใช้สั่ง 2026-10-25 "เอามอนมาจากแมพเรา") · ไม่เอาบอสโลก/ดันเจี้ยน/หุ่นซ้อม
/** บอสชั้นหอคอย (ผู้ใช้สั่ง 2026-10-25 "เริ่มที่แมพ 3-13 จบที่เขาราหู" → เลือกเรียงแมพ 4–13): ชั้น 10 = บอสแมพ 4 … ชั้น 100 = บอสแมพ 13 (อสูรราหู)
 *  ลำดับแมพ = บอสประจำแมพเรียงตามเลเวล · ค่าพลัง = เลเวลเท่าชั้น (เทียบเส้นบอสแมพทั้งหมด) · เลือดคูณ bossHpMul ตอนเกิดเหมือนเดิม · id = tower_boss_<ชั้น> */
export const TOWER_BOSS_FIRST_MAP = 4;
export const towerBossId = (f: number): string => `tower_boss_${f}`;
{
  const ref = bossPool().sort((a, b) => (MOBS[a].level ?? 0) - (MOBS[b].level ?? 0));
  for (let k = 1; k * TOWER_BOSS_EVERY <= TOWER_FLOORS; k++) {
    const f = k * TOWER_BOSS_EVERY, base = ref[TOWER_BOSS_FIRST_MAP - 2 + k];
    if (!base) continue;
    const lv = floorLevel(f);
    MOBS[towerBossId(f)] = { ...MOBS[base], ...mobStatsAtLevel(ref.map((id) => MOBS[id]), lv), level: lv, towerOnly: true };
    if (MOB_SKILLS[base]) MOB_SKILLS[towerBossId(f)] = MOB_SKILLS[base];
  }
}
/** มอนประจำแมพในหอคอย (ผู้ใช้สั่ง 2026-10-27 "ใช้มอนของแมพนั้น ๆ เพิ่มเลือด 2 เท่า ตีแรง 2 เท่า" · แทนยักษ์หอคอย):
 *  ชั้น 1–10 = มอนธรรมดาของแมพบอสชั้น 10 (แมพ 4) … ชั้น 91–100 = แมพ 13 · ค่าพลังเทียบเลเวลชั้น (เส้นมอนธรรมดาทั้งเกม) แล้วคูณเลือด/ตี
 *  id = tower_m<ชั้น>_<มอน> · ใช้ภาพ/ชื่อ/ธาตุของมอนเดิม · ไม่มีของดรอปประจำมอน (เหมือนยักษ์หอคอยเดิม) */
export const TOWER_MOB_HP_MUL = 2, TOWER_MOB_ATK_MUL = 2;
export const towerFloorMobId = (f: number, type: string): string => `tower_m${f}_${type}`;
const TOWER_SEG_MOBS: string[][] = [];   // [ช่วงที่ k-1] = มอนธรรมดาของแมพนั้น
{
  const ref = bossPool().sort((a, b) => (MOBS[a].level ?? 0) - (MOBS[b].level ?? 0));
  const norm = Object.entries(MOBS).filter(([k, d]) => !k.startsWith("gs_") && !d.boss && !d.dummy && !d.bossFight && !d.towerOnly && d.sheet && d.level && d.maxHp > 0).map(([, d]) => d).sort((a, b) => a.level! - b.level!);
  for (let k = 1; k * TOWER_BOSS_EVERY <= TOWER_FLOORS; k++) {
    const base = ref[TOWER_BOSS_FIRST_MAP - 2 + k], map = base ? Object.values(MAPS).find((g) => g.zones[base]) : undefined;
    const types = map ? Object.keys(map.zones).filter((id) => MOBS[id] && !MOBS[id].boss && !MOBS[id].dummy && !MOBS[id].towerOnly && MOBS[id].sheet && MOBS[id].maxHp > 0) : [];
    TOWER_SEG_MOBS.push(types);
    for (let f = (k - 1) * TOWER_BOSS_EVERY + 1; f <= k * TOWER_BOSS_EVERY; f++) {
      const lv = floorLevel(f), st = mobStatsAtLevel(norm, lv);
      for (const t of types) MOBS[towerFloorMobId(f, t)] = { ...MOBS[t], ...st, maxHp: Math.round((st.maxHp ?? MOBS[t].maxHp) * TOWER_MOB_HP_MUL), atk: Math.round((st.atk ?? MOBS[t].atk ?? 1) * TOWER_MOB_ATK_MUL), level: lv, count: 0, retaliate: true, towerOnly: true, drop: undefined };
    }
  }
}
/** มอนของชั้น f: ธรรมดา = มอนประจำแมพของช่วงชั้นนั้น เลเวลเท่าชั้น (เลือด/ตี ×2) แบ่งเท่า ๆ กัน · ชั้นบอส = บอสแมพตามลำดับ (towerBossId) + ลูกสมุน 1 ระลอก */
export function floorMobs(f: number, _opts: { rng?: () => number; exclude?: ReadonlySet<string> } = {}): FloorMob[] {   // opts เดิมใช้สุ่มบอส (ตอนนี้บอสเรียงตามแมพ ไม่สุ่ม)
  const ff = Math.min(TOWER_FLOORS, Math.max(1, Math.floor(f) || 1));
  const types = (TOWER_SEG_MOBS[Math.floor((ff - 1) / TOWER_BOSS_EVERY)] ?? []).map((t) => towerFloorMobId(ff, t)).filter((id) => MOBS[id]);
  if (!types.length) return [];
  const spread = (n: number): FloorMob[] => types.map((type, i) => ({ type, count: Math.floor(n / types.length) + (i < n % types.length ? 1 : 0) })).filter((m) => m.count > 0);
  if (isBossFloor(ff) && MOBS[towerBossId(ff)]) return [{ type: towerBossId(ff), count: 1 }, ...spread(TOWER_WAVE_SIZE)];
  return spread(TOWER_WAVES * TOWER_WAVE_SIZE);   // 1 ระลอก × 20 = 20 ตัว
}

// ---------- รางวัล ----------
/** กล่องที่ได้ตอนเคลียร์ชั้นบอส f (10, 20, …): ขั้น 1 = ชั้น 10–30 · 2 = 40–60 · 3 = 70–90 · 4 = ชั้น 100 */
export const boxTier = (f: number): number => (f >= 100 ? 4 : f >= 70 ? 3 : f >= 40 ? 2 : 1);
export const boxItem = (tier: number): string => `tower_box_${Math.min(4, Math.max(1, tier))}`;
export const isTowerBox = (item: string): boolean => /^tower_box_[1-4]$/.test(item);
export const towerBoxTier = (item: string): number => Number(item.slice(-1));

export interface TowerDrop { item: string; count: number }
/** เปิดกล่องขั้น tier: ตัวสุ่มส่งเข้ามา (rng → 0..1) เพื่อเทสต์ได้ · ได้เศษศิลาเสมอ + ยาหอคอย + แก่น/ตราตามโอกาส */
export function rollBox(tier: number, rng: () => number): TowerDrop[] {
  const t = Math.min(4, Math.max(1, Math.floor(tier)));
  const out: TowerDrop[] = [{ item: "tower_shard", count: 2 + t + Math.floor(rng() * (t + 2)) }];
  if (rng() < 0.7) out.push({ item: "tower_tonic", count: 1 + Math.floor(rng() * (t + 1)) });
  if (rng() < 0.12 + 0.04 * t) out.push({ item: "tower_core", count: 1 });
  if (t >= 3 && rng() < 0.03 * (t - 2)) out.push({ item: "tower_seal", count: 1 });
  return out;
}

/** ข้อความสถานะบนจอ */
export const floorTitle = (f: number): string => (isBossFloor(f) ? `ชั้น ${f} · บอส` : `ชั้น ${f}`);

// ---------- ตามดีไซน์ล็อบบี้หอคอย (art/ui/tower/*.dc.html · ผู้ใช้สั่ง "เป๊ะ ๆ" 2026-10-11) ----------
export const TOWER_WIPE_MS = 8000;           // ตายหมดทั้งปาร์ตี้: นับถอยหลังเท่านี้แล้วจบรอบ
export const TOWER_END_IDLE_MS = 60_000;     // จบรอบแล้วไม่กด "กลับเมือง" = ส่งกลับให้เอง
/** ชื่อโซนทุก 10 ชั้น (ชื่อตามดีไซน์ · ใช้แสดงผลอย่างเดียว) */
export const TOWER_ZONES = ["ชั้นดินแดง", "ชั้นหนองน้ำ", "ชั้นถ้ำหินงอก", "ชั้นป่าลึก", "ชั้นเถ้าถ่าน", "ชั้นหมอกขาว", "ชั้นสุสานโบราณ", "ชั้นพายุฟ้า", "ชั้นเงามืด", "ยอดหอคอย"];
export const zoneOfFloor = (f: number): number => Math.min(TOWER_ZONES.length - 1, Math.max(0, Math.floor((Math.max(f, 1) - 1) / 10)));
/** (เลิกใช้แสดงผล: บอสสุ่มทุกรอบ ล็อบบี้ขึ้น "บอสสุ่ม") ชื่อบอสตัวแรกของรายชื่อ ณ ชั้นบอส f — เก็บไว้ให้เทสต์ */
export const bossNameOf = (f: number): string => { const b = floorMobs(f)[0]; return b ? MOBS[b.type].name : ""; };

// ---------- อันดับ + ดาเมจในปาร์ตี้ ----------
/** อันดับ 1 หอคอยรายสัปดาห์ที่ไต่ครบ 100 ชั้นเร็วสุด ได้ของนี้ทางจดหมายตอนจบสัปดาห์ (ผู้ใช้สั่ง 2026-10-26) · ไม่ครบ 100 ชั้น = ไม่ได้ */
/** เคลียร์ครบ 100 ชั้น = หินแดง 1 เม็ด การันตี (ผู้ใช้สั่ง 2026-10-26 "ใส่หินแดงกลับ" ตามดีไซน์ tower_siam_pack) · เพิ่มจากกล่องสุ่ม */
export const TOWER_CLEAR_REWARD = { item: "stone_red", count: 1 } as const;
export const TOWER_WEEKLY_TOP_REWARD = { item: "wskin_tw_thunder_item", qty: 1 } as const;   // สกินอัสนีบาตจ้าวหอคอย (แทนสิงห์ทองคำ 2026-11-27 · คนที่ได้สิงห์ไปแล้วใช้ต่อได้)
export const TOWER_RANK_TOP = 20;            // จำนวนอันดับที่แสดง
export const TOWER_RANK_KEEP = 1000;         // เก็บอันดับสูงสุดกี่คน
export const TOWER_DMG_SEND_MS = 1000;       // ส่งตารางดาเมจปาร์ตี้ไม่ถี่กว่านี้

export interface ChestItem { item: string; count: number }
export interface Chest { floor: number; name: string; money: number; gold: number; items: ChestItem[] }   // money = 0 เสมอ (ผู้ใช้สั่ง 2026-10-26 ไม่ให้เบี้ยเป็นรางวัลหอคอย)
/** กล่องบอสชั้น bf (10, 20, … 100): ของตายตัวตามสูตรในดีไซน์ — เบี้ย bf×300 · แก่นเสริมแกร่ง ×(bf/10+2) · ยันต์กันลดระดับ ×⌊bf/30⌋ (ตั้งแต่ชั้น 30) · ชั้น 100 เพิ่มทอง 50 */
export function chestOf(bf: number): Chest {
  const f = Math.min(TOWER_FLOORS, Math.max(TOWER_BOSS_EVERY, Math.round(bf / TOWER_BOSS_EVERY) * TOWER_BOSS_EVERY));
  return { floor: f, name: f <= 30 ? "กล่องบอสทองแดง" : f <= 60 ? "กล่องบอสเงิน" : f < 100 ? "กล่องบอสทอง" : "กล่องยอดหอคอย", money: 0, gold: 0, items: [{ item: TOWER_LUCKY_BOX, count: 1 }] };   // ได้กล่องสุ่ม 1 กล่อง (เปิดในกระเป๋า = rollTowerBox)
}
/** กล่องสุ่มทุก 10 ชั้น (ผู้ใช้สั่ง 2026-10-26): เปิดได้ 1 อย่างตามน้ำหนัก w (%) · จำนวนสุ่ม min–max · ยันต์ = ผูกตัวละคร */
/** ไอเทมกล่องสุ่ม (ได้เข้ากระเป๋า กดเปิดเอง) */
export const TOWER_LUCKY_BOX = "tower_lucky_box";
/** ของในกล่องสุ่ม (ผู้ใช้สั่ง 2026-10-26 ตารางใหม่ · w = %) · item TOWER_BOX_MONEY = เบี้ย (count = จำนวนเบี้ย) */
export const TOWER_BOX_MONEY = "money";
/** จำนวนออกน้อยบ่อยกว่า (ผู้ใช้สั่ง 2026-10-26): สุ่มช่วงก่อน [ต่ำสุด, สูงสุด, %] แล้วสุ่มเท่า ๆ กันในช่วง */
const MAT_BANDS: readonly (readonly [number, number, number])[] = [[1, 5, 60], [6, 12, 30], [13, 20, 10]];   // เฉลี่ย ~x7
const MONEY_BANDS: readonly (readonly [number, number, number])[] = [[10_000, 20_000, 60], [20_001, 35_000, 30], [35_001, 50_000, 10]];   // เฉลี่ย ~21,000
export const TOWER_BOX_POOL: readonly { item: string; min: number; max: number; w: number; bands?: readonly (readonly [number, number, number])[] }[] = [
  { item: TOWER_BOX_MONEY, min: 10_000, max: 50_000, w: 40, bands: MONEY_BANDS },   // เบี้ย
  { item: "mat_enh_a", min: 1, max: 20, w: 30, bands: MAT_BANDS },         // เหล็กกล้า
  { item: "mat_enh_b", min: 1, max: 20, w: 28, bands: MAT_BANDS },         // เสริมแกร่ง
  { item: "charm_luck_cb", min: 1, max: 1, w: 1 },       // ยันต์เพิ่มโชค
  { item: "charm_protect_cb", min: 1, max: 1, w: 1 },    // ยันต์กันแตก (กันลดระดับ)
];
export function rollTowerBox(rng: () => number): ChestItem {
  const tot = TOWER_BOX_POOL.reduce((a, b) => a + b.w, 0);
  let r = rng() * tot;
  const e = TOWER_BOX_POOL.find((x) => (r -= x.w) < 0) ?? TOWER_BOX_POOL[TOWER_BOX_POOL.length - 1];
  let [lo, hi] = [e.min, e.max];
  if (e.bands) { let rb = rng() * e.bands.reduce((a, b) => a + b[2], 0); const b = e.bands.find((x) => (rb -= x[2]) < 0) ?? e.bands[e.bands.length - 1]; [lo, hi] = [b[0], b[1]]; }
  return { item: e.item, count: lo + Math.floor(rng() * (hi - lo + 1)) };
}
/** ช่วงชั้นที่ยังไม่ผ่านบอส ณ ชั้น f (ข้อความหน้าสรุปจบรอบ: "ชั้น 31–37 ยังไม่ผ่านบอส") */
export const unclearedRange = (f: number): [number, number] => [Math.floor((Math.max(f, 1) - 1) / 10) * 10 + 1, f];
