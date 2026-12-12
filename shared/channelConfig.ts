// ช่องเซิร์ฟเวอร์เกม (CH1, CH2, …): แต่ละแมพมีหลายห้อง (Durable Object ต่อ "แมพ+ช่อง") กระจายผู้เล่น · ช่องเดียวกันเท่านั้นที่เห็นกัน/ตีมอนด้วยกัน
// แชทโลก/ปาร์ตี้/เพื่อน/ผู้เล่นออนไลน์รวม อยู่ที่ ChatHub ตัวเดียว จึงข้ามช่องได้ · แก้จำนวนช่องที่นี่ที่เดียว (ไม่จำกัดคนต่อช่อง — ผู้ใช้เลือก)
export const CHANNEL_COUNT = 20;   // ผู้ใช้สั่ง 2026-10-23 เพิ่มจาก 15 (เดิม 2026-10-21 ลดจาก 25) · แก้แล้วต้องสร้าง nginx ใหม่ (vps/deploy/gen-nginx.mjs)
/** เพดานผู้เล่นต่อห้อง (แมพ × ช่อง): เต็มแล้วผู้เล่นใหม่ถูกพาไปช่องอื่น · 100 คน (ผู้ใช้สั่ง 2026-10-19) */
export const ROOM_CAP = 100;
/** ลานบอสโลกจำกัดคนต่อช่อง (ผู้ใช้สั่ง 2026-10-30 "แชแนลนึงตีได้ 10 คน" · เดิม 25) ช่องเต็ม = กดเข้าลานแล้วพาไปช่องที่ว่างเอง · กดย้ายเข้าช่องเต็มไม่ได้ · เลือดบอสก้อนเดียวทุกช่อง (wbShared) */
export const WB_ROOM_CAP = 10;
export const roomCapOf = (mapId: string): number => (/^world-boss-/.test(mapId) ? WB_ROOM_CAP : ROOM_CAP);
/** เพดานแบบนุ่ม: ตอนเข้าแมพโดยไม่ได้เลือกช่องเอง (เปิดเกมใหม่) เซิร์ฟเวอร์พาไปช่องต่ำสุดที่ยังมีคนน้อยกว่านี้ — รวมคนไว้ไม่กี่ห้อง (ค่า Durable Objects คิดตามจำนวนห้องที่ตื่น) */
export const SOFT_CAP = 15;
/** ช่องที่ใช้เมื่อไม่ได้ระบุ (ช่อง 1 ใช้ชื่อห้อง = id แมพล้วน เหมือนก่อนมีระบบช่อง จึงไม่กระทบห้องเดิม) */
export const DEFAULT_CHANNEL = 1;

/** ช่อง PK (ผู้ใช้สั่ง 2026-10-21): ช่องถัดจากช่องปกติ · เข้าได้เฉพาะเลือกเอง (ระบบไม่พาไป) · ตีผู้เล่นได้ · EXP/ดรอป ×2
 *  ห้ามตี: ปาร์ตี้เดียวกัน · กิลด์เดียวกัน · ในเมืองหลัก · เลเวลต่ำกว่า PK_MIN_LEVEL เข้าไม่ได้ · ตายจากผู้เล่น = เสียเบี้ย 1% (ไม่เกิน 10,000) ให้คนฆ่า */
export const PK_CHANNEL = CHANNEL_COUNT + 1;
/** ช่อง PK ทั้งหมด: ช่อง PK เดิม (ท้ายสุด) + CH10 (ผู้ใช้สั่ง 2026-10-30 "เพิ่มแนล PK อีกแนลนึงคือ CH 10") · กติกาเดียวกันทุกช่อง · ระบบไม่พาเข้าเอง (เลือกเองเท่านั้น) */
export const PK_CHANNELS: readonly number[] = [PK_CHANNEL, 10];
export const PK_MIN_LEVEL = 30;
/** ตี/โดนผู้เล่นตีภายในเวลานี้ = วาป/ย้ายช่อง/ไปหอคอย-ดันเจี้ยน-แมพนัวไม่ได้ (กันกดหนีกลางการต่อสู้ · ชุด B 2026-11-01) · เดินออกทางออกแมพได้ตามปกติ */
export const PK_WARP_LOCK_MS = 10_000;
/** ตายจากผู้เล่น (PK) แล้วเกิดใหม่/ฟื้น: เกราะอมตะ ผู้เล่นและมอนทำดาเมจไม่ได้ (ผู้ใช้สั่ง 2026-10-21) */
export const PK_REVIVE_SHIELD_MS = 5000;
/** ตายจากผู้เล่น (PK) ครบกี่ครั้ง = คืนชีพที่เดิมไม่ได้ ต้องกลับเมือง (นับใหม่เมื่อกลับเมือง · ผู้ใช้สั่ง 2026-10-31 ตามที่ผู้เล่นเสนอ "โดน 2-3 ครั้งละกลับเมือง") */
export const PK_DEATHS_TO_TOWN = 3;
/** ดาเมจใส่ผู้เล่น = % ของดาเมจปกติ (ผู้ใช้สั่ง 2026-10-21 "PK ใครเปิดก่อนคือตายก่อน" → เหลือ 30%) */
export const PK_DAMAGE_PCT = 30;
/** เลเวลห่างกันเกินนี้ตีกันไม่ได้ (ผู้ใช้สั่ง 2026-10-21 กันคนป่วน) */
export const PK_LEVEL_GAP = 50;
/** ดาเมจใส่ผู้เล่น (ผู้ใช้สั่ง 2026-10-25 "ATK 4400 ยิง 690 · ATK 16153 ยิง 879 ห่างกันน้อยเกิน"): โตตามพลังแบบลดหลั่น (ยกกำลัง PK_DMG_EXP) แทนเพดานแบบค่อย ๆ ตึงที่บีบทุกคนเข้าหาเพดานเดียวกัน
 *  x = ดาเมจ (หัก DEF ×30% แล้ว) ÷ เลือดสูงสุดเป้า → ได้ min(เพดานแข็ง, A × x^PK_DMG_EXP) ของเลือดเป้า · ATK ×2 = ดาเมจ ×1.46 · ×4 = ×2.1
 *  A ตั้งให้ของกลาง ๆ (ATK ~4,400 ตีเลือด 12,000) ได้ดาเมจเท่ารุ่นก่อน (ตีธรรมดา ~5% · สกิล ~12%) · เพดานแข็งกันตายเร็ว */
export const PK_DMG_EXP = 0.55;
export const PK_NORMAL_A = 0.128, PK_SKILL_A = 0.157;
export const PK_NORMAL_CAP_PCT = 15, PK_SKILL_CAP_PCT = 35;
/** capMul = ตัวคูณเพดานแข็ง = ATK ของอาชีพคนตี (CLASS_TRAITS.atk · ผู้ใช้ 2026-10-26 "มวยแรงไปมาก ๆ": สกิลใหญ่ชนเพดานจน ATK ×0.5 ไม่มีผล → มวย/พระเพดานครึ่งเดียว) */
export const pkCurve = (dmg: number, maxHp: number, skill: boolean, capMul = 1): number => {
  if (dmg <= 0 || maxHp <= 0) return Math.max(0, dmg);
  const x = dmg / maxHp, pct = Math.min(((skill ? PK_SKILL_CAP_PCT : PK_NORMAL_CAP_PCT) * capMul) / 100, (skill ? PK_SKILL_A : PK_NORMAL_A) * x ** PK_DMG_EXP);
  return Math.max(1, Math.round(maxHp * Math.min(pct, x)));   // ไม่เกินดาเมจจริง (ตีเบามากได้ตามจริง)
};
/** ดาเมจ PK ใส่ผู้เล่นแบบตัวเลขจริง (ผู้ใช้สั่ง 2026-12-12 ผู้เล่นแจ้ง "ยิ่งทำเลือดเยอะยิ่งโดนตีแรง เลือด/ป้องกันไม่มีผล"):
 *  สูตรเดิม (pkCurve) คิดเป็น % ของเลือดเป้า → ดาเมจโตตามเลือดเป้า^0.45 และชนเพดานแล้วเลือดไม่มีผล
 *  สูตรใหม่: ลดหลั่นตามพลังคนตีเหมือนเดิม แต่เทียบกับ "เลือดอ้างอิงตามเลเวลของคนโดน" (pkRefHp) แทนเลือดจริง → เลือดมากกว่าเพื่อนเลเวลเดียวกัน 2 เท่า = ทน 2 เท่า
 *  คนที่เลือดเท่าค่าอ้างอิงโดนเท่าสูตรเดิมพอดี · เพดานต่อทียังเป็น % ของเลือดจริง (กันตายทีเดียว) · false = สูตรเดิม */
export const PK_DMG_ABS_ENABLED = true;
/** เลือดอ้างอิงตามเลเวล (ค่ากลางของผู้เล่นจริงบนเซิร์ฟ 2026-12-12 · ประมาณจากอุปกรณ์ × พลังรบ) · ระหว่างจุดคิดแบบลอการิทึม */
export const PK_REF_HP: readonly (readonly [number, number])[] = [[1, 1500], [100, 4000], [150, 8500], [200, 17000], [250, 45000], [300, 120000], [350, 190000], [400, 220000]];
export const pkRefHp = (level: number): number => {
  const t = PK_REF_HP, l = Math.max(t[0][0], Math.min(t[t.length - 1][0], level || 1));
  for (let i = 1; i < t.length; i++) if (l <= t[i][0]) { const [l0, h0] = t[i - 1], [l1, h1] = t[i]; return Math.round(h0 * (h1 / h0) ** ((l - l0) / (l1 - l0))); }
  return t[t.length - 1][1];
};
/** ดาเมจใส่ผู้เล่น (สูตรใหม่): ref = pkRefHp(เลเวลคนโดน) · ได้ min(ดาเมจจริง, A × (dmg/ref)^PK_DMG_EXP × ref, เพดาน % ของเลือดจริง × capMul) */
export const pkPlayerCurve = (dmg: number, maxHp: number, level: number, skill: boolean, capMul = 1): number => {
  if (!PK_DMG_ABS_ENABLED) return pkCurve(dmg, maxHp, skill, capMul);
  if (dmg <= 0 || maxHp <= 0) return Math.max(0, dmg);
  const ref = pkRefHp(level), x = dmg / ref;
  const v = Math.min(dmg, ref * (skill ? PK_SKILL_A : PK_NORMAL_A) * x ** PK_DMG_EXP, (maxHp * (skill ? PK_SKILL_CAP_PCT : PK_NORMAL_CAP_PCT) * capMul) / 100);
  return Math.max(1, Math.round(v));
};
/** สมดุลอาชีพใน PK (ผู้ใช้สั่ง 2026-10-25: หมัดถึก · แอสหลบ ตีแรง เลือด/ป้องกันน้อย · ปืนเลือดน้อย ยิงแรง · ฤๅษีตีเบา ฮีลแรง)
 *  dealt = ตัวคูณดาเมจที่ทำใส่ผู้เล่น · taken = ตัวคูณดาเมจที่โดน · dodge = % หลบการโจมตีผู้เล่น · heal = ตัวคูณฮีลในช่อง PK · ใช้เฉพาะช่อง PK (ตีมอน/บอสเหมือนเดิม) */
/* 2026-10-26 ผู้ใช้สั่ง "เอา x ออก อยากให้แพ้ทางกันแบบของเฉย ๆ": ตัวคูณดาเมจทำ/รับ และโบนัสแพ้ทาง = 1 ทั้งหมด (แพ้ทางเกิดจากตัวอาชีพเอง: ระยะยิง สกิล เลือด หลบ) · เหลือแอสหลบ 15% และบัฟฤๅษี ×1.5 · โครงสร้างเก็บไว้ปรับทีหลัง */
export const PK_CLASS: Readonly<Record<string, { dealt: number; taken: number; dodge?: number; buff?: number }>> = {
  muay: { dealt: 1, taken: 1 },
  twinblade: { dealt: 1, taken: 1, dodge: 15 },
  gun: { dealt: 1, taken: 1 },
  mage: { dealt: 1, taken: 1, buff: 1.5 },   // buff = ตัวคูณบัฟของฤๅษีในช่อง PK (ผู้ใช้สั่ง 2026-10-25 "พระ บัฟแรงฮีลแรง") · ฮีลใช้ PK_HEAL แทน
};
/** ฮีลในช่อง PK (ผู้ใช้สั่ง 2026-10-25 "ลดฮีลพระ ดีเลย์ฮีล เทสแล้วฆ่าไม่ตาย เลือดเด้ง": เดิมฮีล MATK×240–520% ×1.5 = 3–5 เท่าของเลือดทั้งหลอด)
 *  capPct = ฮีลต่อครั้งต่อคนไม่เกิน % ของเลือดสูงสุดคนรับ · pulseCapPct = คลื่นฮีลต่อเนื่องต่อคลื่น · cdMul = คูณคูลดาวน์สกิลฮีล · pulseGapMul = คูณระยะห่างคลื่น */
export const PK_HEAL = { capPct: 17,   // 15 → 17 (ผู้ใช้สั่ง 2026-10-26 "เพิ่มฮีลพระอีกนิดนึงสัก 2%")
  pulseCapPct: 2, cdMul: 2, pulseGapMul: 2 };
/** แพ้ทางใน PK (ผู้ใช้สั่ง 2026-10-25): แอสฆ่าปืนไว · ปืนฆ่ามวยไว · มวยฆ่าแอสได้ · ฤๅษีไม่มีคู่แพ้ทาง
 *  ตีคู่ที่ชนะทาง = ×PK_COUNTER_WIN · ตีคู่ที่แพ้ทาง (ทิศกลับ) = ×PK_COUNTER_LOSE · ซ้อนกับ PK_CLASS */
export const PK_COUNTER: Readonly<Record<string, string>> = { twinblade: "gun", gun: "muay", muay: "twinblade" };
export const PK_COUNTER_WIN = 1, PK_COUNTER_LOSE = 1;
export const pkCounterMul = (att: string | null | undefined, def: string | null | undefined): number =>
  !att || !def ? 1 : PK_COUNTER[att] === def ? PK_COUNTER_WIN : PK_COUNTER[def] === att ? PK_COUNTER_LOSE : 1;
/** DEF เสริมจาก VIT ใน PK (ผู้ใช้สั่ง 2026-10-25 เลือกข้อ 1 = เฉพาะ PK): จากลบตรง (VIT÷2 หน่วย แทบไม่มีผลกับดาเมจหลักพัน) เป็น % ลดดาเมจ
 *  VIT ทุก PK_VIT_PER_DEF_PCT แต้ม = ลด 1% (defBonus = VIT÷2 → +defBonus×2/10 %) ซ้อนกับ DEF% จากชุด · เพดานรวม DEF_PCT_MAX เท่าเดิม */
export const PK_VIT_PER_DEF_PCT = 10;
export const pkDefense = (d: { defPct: number; defBonus: number }, cap = 90): { defPct: number; defBonus: number } =>
  ({ defPct: Math.min(cap, d.defPct + (Math.max(0, d.defBonus) * 2) / PK_VIT_PER_DEF_PCT), defBonus: 0 });
/** เจาะเกราะใน PK (ผู้ใช้สั่ง 2026-10-26 "เอาเข้า PK"): สกิลลดเกราะ + ปืนติดตัว "เจาะเกราะ!" ใช้กับผู้เล่นได้ แรง ×PK_BREAK_MUL ของค่าตีมอน · ไม่ซ้อน (ใช้ค่าสูงสุดตัวเดียว) */
export const PK_BREAK_MUL = 0.5;
export const pkClassOf = (cls: string | null | undefined) => PK_CLASS[cls ?? ""] ?? { dealt: 1, taken: 1 };
export const pkScaleDamage = (dmg: number): number => (dmg > 0 ? Math.max(1, Math.round((dmg * PK_DAMAGE_PCT) / 100)) : 0);
export const PK_SAFE_MAPS: readonly string[] = ["nakhon-suwan", "lotus-landing"];   // ลานบัวทิพย์ = ลานพักปลอดภัย (ผู้ใช้สั่ง 2026-10-28)
/** บอสแมพในช่อง PK (ผู้ใช้สั่ง 2026-10-26 "บอสแมพ PK ตีแรงขึ้น 2 เท่า เลือดเยอะขึ้น 2 เท่า เกิด 5 นาที") · ไม่รวมหอคอย/ดันเจี้ยน/บอสโลก */
export const PK_BOSS = { atkMul: 2, hpMul: 2, respawnMs: 5 * 60_000 } as const;
export const PK_EXP_MULT = 1.25, PK_DROP_MULT = 1.25;   // ผู้ใช้สั่ง 2026-11-01 ลดเหลือ x1.25 (เดิม 1.5 · กันคนไปรวมช่อง PK)
export const PK_MONEY_PCT = 1, PK_MONEY_MAX = 10_000;
export const isPkChannel = (ch: number): boolean => PK_CHANNELS.includes(ch);
export const pkMoneyLoss = (money: number): number => Math.max(0, Math.min(PK_MONEY_MAX, Math.floor((money * PK_MONEY_PCT) / 100)));
export const channelLabel = (ch: number): string => (ch === PK_CHANNEL ? "PK" : isPkChannel(ch) ? `CH${ch} PK` : `CH${ch}`);

export const normChannel = (v: unknown): number => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) && ((n >= 1 && n <= CHANNEL_COUNT) || n === PK_CHANNEL) ? n : DEFAULT_CHANNEL;
};
/** ชื่อห้อง: ช่อง 1 = id แมพ · ช่อง 2+ = "<แมพ>~<ช่อง>" */
export const roomName = (map: string, ch: number): string => (ch <= 1 ? map : `${map}~${ch}`);
export const parseRoom = (room: string): { map: string; ch: number } => {
  const t = room.indexOf("^");   // ห้องหอคอย "tower^<รหัสห้อง>" (1 ปาร์ตี้ = 1 ห้อง · ไม่มีช่อง)
  if (t > 0) return { map: room.slice(0, t), ch: DEFAULT_CHANNEL };
  const i = room.lastIndexOf("~");
  if (i < 0) return { map: room, ch: DEFAULT_CHANNEL };
  return { map: room.slice(0, i), ch: normChannel(room.slice(i + 1)) };
};
/** id แมพจากชื่อห้อง (ไว้ใช้กับ MAPS[...] ฝั่งแสดงผล) */
export const mapOfRoom = (room: string | null): string => (room ? parseRoom(room).map : "");

/** เลือกช่องให้ผู้เล่นที่เข้าแมพ: ช่องที่ต้องการยังไม่เต็ม = ช่องนั้น · เต็ม = ช่องแรกที่ยังไม่เต็ม · เต็มหมด = ช่องที่คนน้อยสุด
 *  counts[i] = จำนวนคนในช่อง i+1 (ไม่รู้ = 0) · เลือกช่องต่ำกว่าก่อนเพื่อรวมคน ไม่เปิดห้องใหม่โดยไม่จำเป็น (ค่า Durable Objects ต่อห้องที่ตื่น) */
export const pickChannel = (want: number, counts: readonly number[], cap: number = ROOM_CAP): number => {
  const at = (c: number) => counts[c - 1] ?? 0;
  if (at(want) < cap) return want;
  for (let c = 1; c <= CHANNEL_COUNT; c++) if (!isPkChannel(c) && at(c) < cap) return c;   // เต็ม: ไม่พาไปช่อง PK เอง
  let best = isPkChannel(want) ? DEFAULT_CHANNEL : want;
  for (let c = 1; c <= CHANNEL_COUNT; c++) if (!isPkChannel(c) && at(c) < at(best)) best = c;
  return best;
};

/**
 * เข้าแมพโดยไม่ได้กดเลือกช่องเอง (เดินผ่านประตู/ล็อกอิน/หลุดแล้วต่อใหม่ · ผู้ใช้สั่ง 2026-10-19):
 *  1) มีสมาชิกปาร์ตี้อยู่แมพนี้ = ช่องที่มีสมาชิกมากสุด (ที่ยังไม่เต็ม)  2) ไม่งั้น = ช่องที่คนน้อยที่สุด
 *  partyCounts[i] = สมาชิกปาร์ตี้ในช่อง i+1 · prefer = ช่องที่เลือกก่อนเมื่อคนเท่ากัน (VPS: ช่องของโปรเซสนี้ ไม่ต้องส่งต่อข้ามโปรเซส) แล้วค่อยช่องเลขต่ำ
 */
export const leastChannel = (counts: readonly number[], partyCounts: readonly number[] = [], prefer: readonly number[] = [], cap: number = ROOM_CAP): number => {
  const at = (c: number) => counts[c - 1] ?? 0;
  let party = 0;
  for (let c = 1; c <= CHANNEL_COUNT; c++) if (!isPkChannel(c) && (partyCounts[c - 1] ?? 0) > 0 && at(c) < cap && (!party || (partyCounts[c - 1] ?? 0) > (partyCounts[party - 1] ?? 0))) party = c;
  if (party) return party;
  let best = 0;
  const better = (c: number) => !best || at(c) < at(best) || (at(c) === at(best) && prefer.includes(c) && !prefer.includes(best));
  for (let c = 1; c <= CHANNEL_COUNT; c++) if (!isPkChannel(c) && better(c)) best = c;
  return best || DEFAULT_CHANNEL;
};

/** (เลิกใช้แล้ว · ใช้ leastChannel) เข้าเกมโดยไม่ได้เลือกช่องเอง: สุ่มจากช่องที่คนน้อยกว่า SOFT_CAP · เต็มหมดใช้กติกาเพดานห้องปกติ */
export const autoChannel = (counts: readonly number[], soft: number = SOFT_CAP, rnd: () => number = Math.random): number => {
  // สุ่มทุกช่องที่คนยังไม่ถึงเพดานนุ่ม (ผู้ใช้สั่ง 2026-10-17: เข้าเกมแล้วไม่ไปกองที่ช่อง 1 อย่างเดียว) · rnd ใส่ได้ตอนทดสอบ
  const open: number[] = [];
  for (let c = 1; c <= CHANNEL_COUNT; c++) if (!isPkChannel(c) && (counts[c - 1] ?? 0) < soft) open.push(c);
  if (open.length) return open[Math.min(open.length - 1, Math.floor(rnd() * open.length))];
  return pickChannel(DEFAULT_CHANNEL, counts);
};
export const TEST_HP_FLOOR: Readonly<Record<string, number>> = {};
export const testHpFloor = (name: string | null | undefined): number => TEST_HP_FLOOR[(name ?? "").toLowerCase()] ?? 0;
export const IMMORTAL_NAMES: readonly string[] = [];
export const isImmortal = (name: string | null | undefined): boolean => IMMORTAL_NAMES.includes((name ?? "").toLowerCase());
