// ระบบแยกสายอาชีพ (Class Path) · สเปก docs/class-paths.md · ผู้ใช้สั่ง 2026-10-16: แยกสายที่เลเวล 60 ทั้ง 4 อาชีพ (เฟส 1 = ฤาษี 3 สาย · เปิดสกิลเลเวล 60–140 ก่อน)
// สวิตช์ปิดเป็นค่าเริ่มต้น = เกมทำงานเหมือนเดิม 100% (ไม่โหลดสกิลสาย ไม่ส่งข้อความสาย)
// ไม่มี migration: สายที่เลือกเก็บเป็นแถวพิเศษ `path:<id>` (ระดับ 1) ในตาราง character_skills เดิม → รีเซ็ตสกิลล้างสายเอง · ตู้เก็บตัวละครพาไปด้วยเอง · ไม่นับแต้ม (ไม่อยู่ใน LEARNABLE)
export const CLASS_PATH_ENABLED = true;
/** เลเวลที่เลือกสายได้ */
export const PATH_UNLOCK_LEVEL = 100;   // ขั้น 3 (ผู้ใช้สั่ง 2026-10-20 · เดิม 60 = ขั้น 2) · ตัวที่เลือกไว้ก่อนถึง = ถอนสายคืนแต้ม (MapRoom.revokeEarlyPath)
export const PATH_ROW_PREFIX = "path:";
/** Mastery: แต้มที่ลงในสกิลของสายนั้น (ไม่นับขั้น 1–2) ถึงเกณฑ์ปลดโบนัสอัตโนมัติ (M1 / M2 / M3) */
export const MASTERY_STEPS = [20, 60, 120] as const;
/** ค่าแปลงสเตตัสรองของพาสซีฟประจำสาย: % ต่อ 1 แต้มสเตตัส ต่อ 1 ระดับพาสซีฟ · สูงสุด (ผลรวม) */
export const KEYSTONE_PER_POINT = 0.03;
export const KEYSTONE_CAP = 12;
/** จุติครั้งที่ 2 ขึ้นไป: เพดาน Keystone ×1.25 (12 → 15 · สายที่มีเพดานเอง 5 → 6.25, 8 → 10 · แพ็ก rebirth_ui v2) */
export const REBIRTH_KEYSTONE_MUL = 1.25;
/** Mastery M4 (จุติครั้งที่ 3): แต้มในสายครบ 155 (เต็มสาย) → ATK/MATK +4% และดาเมจใส่บอส +5% (บอสไม่มีผลใน PK) */
export const MASTERY_M4 = { rebirth: 3, need: 155, atkPct: 4, bossPct: 5 } as const;
/** เพดานลดคูลดาวน์สกิลรวมจากสายทั้งหมด (%) */
export const CDR_CAP = 25;

export type PathTag = "power" | "sweep" | "control";
export type StatName = "str" | "agi" | "vit" | "int" | "dex" | "luk";
/** โบนัสที่ระบบสายให้ (รวมจาก Mastery + พาสซีฟสาย) — server (MapRoom) คิดเป็น StatMods/ค่าอื่นเอง */
export interface PathBonus {
  matkPct?: number; atkPct?: number;
  aspdPct?: number;       // ความเร็วโจมตี (%)
  critPct?: number;       // โอกาสคริ (%)
  cdrPct?: number;        // ลดคูลดาวน์สกิลทุกท่า (%)
  dotPct?: number;        // ดาเมจต่อเนื่อง (พิษ) แรงขึ้น (%)
  lifestealPct?: number;  // ดูดเลือดจากดาเมจสกิล (% ของดาเมจ)
  elemPct?: number;       // ดาเมจธาตุตรงข้ามศัตรูแรงขึ้น (%)
  stat?: number;          // + ให้สเตตัสแนะนำของสายทุกตัว (M3)
}
export const PATH_BONUS_KEYS: readonly (keyof PathBonus)[] = ["matkPct", "atkPct", "aspdPct", "critPct", "cdrPct", "dotPct", "lifestealPct", "elemPct", "stat"];

export interface PathDef {
  id: string; cls: string; name: string; tag: PathTag;
  blurb: string;             // คำอธิบายบนการ์ดสาย
  stats: StatName[];         // สเตตัสแนะนำ (แสดงบนการ์ด)
  keystone: { stat: StatName; to: keyof PathBonus; cap?: number };   // พาสซีฟประจำสาย: แปลงสเตตัสรอง → โบนัส
  m2: PathBonus; m3: PathBonus;   // โบนัสเฉพาะสายที่ Mastery ขั้น 2 / 3 (ต่อจากโบนัสทั่วไป)
  masteryText: [string, string, string];
}

export const PATHS: readonly PathDef[] = [
  {
    id: "mage_arch", cls: "mage", name: "นักบุญจอมเวท", tag: "power",
    blurb: "มุ่งเวทบริสุทธิ์ ดาเมจเดี่ยวสูงสุดของฤาษี เหมาะตีบอส · ฟาร์มกลุ่มช้า ฟื้นตัวเองต่ำ",
    stats: ["int", "dex"], keystone: { stat: "dex", to: "matkPct" },
    m2: { matkPct: 2 }, m3: { matkPct: 4 },
    masteryText: ["+5% MATK", "ลดคูลดาวน์ 5% · +2% MATK", "สเตตัสแนะนำ +3 · +4% MATK"],
  },
  {
    id: "mage_dark", cls: "mage", name: "ฤาษีมนตร์ดำ", tag: "sweep",
    blurb: "คำสาป ดาเมจต่อเนื่อง และดูดชีวิต กวาดกลุ่มได้ดี เหมาะฟาร์ม · ตีบอสเดี่ยวต้องใช้เวลาให้พิษทำงาน",
    stats: ["int", "luk", "vit"], keystone: { stat: "luk", to: "dotPct" },
    m2: { dotPct: 5 }, m3: { dotPct: 15, lifestealPct: 3 },
    masteryText: ["+5% MATK", "ลดคูลดาวน์ 5% · พิษแรงขึ้น 5%", "สเตตัสแนะนำ +3 · พิษแรงขึ้น 15% · ดูดเลือด 3%"],
  },
  {
    id: "mage_elem", cls: "mage", name: "ฤาษีผู้ควบคุมธาตุ", tag: "control",
    blurb: "ใช้ธาตุทั้งหก ชนะศัตรูที่แพ้ธาตุ ชะลอและช่วยปาร์ตี้ · ดาเมจดิบต่ำถ้าไม่ตรงธาตุ",
    stats: ["int", "dex", "agi"], keystone: { stat: "agi", to: "elemPct" },
    m2: { elemPct: 5 }, m3: { elemPct: 10 },
    masteryText: ["+5% MATK", "ลดคูลดาวน์ 5% · ดาเมจธาตุตรงข้าม +5%", "สเตตัสแนะนำ +3 · ดาเมจธาตุตรงข้าม +10%"],
  },
  {
    id: "muay_kacha", cls: "muay", name: "นักมวยคชสาร", tag: "power",
    blurb: "กำลังช้างสาร ดาเมจเดี่ยวหนักและทลายเกราะ เหมาะตีบอส · กวาดกลุ่มช้า ท่าหนักต้องจังหวะ",
    stats: ["str", "vit"], keystone: { stat: "vit", to: "atkPct" },
    m2: { atkPct: 2 }, m3: { atkPct: 4 },
    masteryText: ["+5% ATK", "ลดคูลดาวน์ 5% · +2% ATK", "สเตตัสแนะนำ +3 · +4% ATK"],
  },
  {
    id: "muay_tiger", cls: "muay", name: "นักมวยพยัคฆ์", tag: "sweep",
    blurb: "เร็ว ต่อเนื่อง วนกวาดทุกทิศ เหมาะฟาร์มกลุ่ม · อึดน้อย ท่าหนักเดี่ยวต่ำ",
    stats: ["agi", "str", "luk"], keystone: { stat: "agi", to: "atkPct" },
    m2: { aspdPct: 3 }, m3: { aspdPct: 7 },
    masteryText: ["+5% ATK", "ลดคูลดาวน์ 5% · ความเร็วโจมตี +3%", "สเตตัสแนะนำ +3 · ความเร็วโจมตี +7%"],
  },
  {
    id: "muay_chi", cls: "muay", name: "นักมวยลมปราณ", tag: "control",
    blurb: "ปราณใน ฟื้นตัวเอง ชะลอและตรึงศัตรู เล่นนานอึด · ดาเมจดิบต่ำกว่าสองสายแรก",
    stats: ["vit", "int", "dex"], keystone: { stat: "int", to: "lifestealPct", cap: 5 },
    m2: { lifestealPct: 1 }, m3: { lifestealPct: 2 },
    masteryText: ["+5% ATK", "ลดคูลดาวน์ 5% · ดูดเลือด 1%", "สเตตัสแนะนำ +3 · ดูดเลือด 2%"],
  },
  {
    id: "twin_raja", cls: "twinblade", name: "ดาบราชสีห์", tag: "power",
    blurb: "ตัวร้ายคลั่ง ดาบคู่ฟันหนักดาเมจเดี่ยวสูงสุดของดาบคู่ เหมาะตีบอส · กวาดกลุ่มช้า ท่าหนักต้องจังหวะ",
    stats: ["str", "vit"], keystone: { stat: "vit", to: "atkPct" },
    m2: { atkPct: 2 }, m3: { atkPct: 4 },
    masteryText: ["+5% ATK", "ลดคูลดาวน์ 5% · +2% ATK", "สเตตัสแนะนำ +3 · +4% ATK"],
  },
  {
    id: "twin_garuda", cls: "twinblade", name: "ดาบครุฑ", tag: "sweep",
    blurb: "หมุนวนฟันกว้าง เคลื่อนที่เร็ว เหมาะฟาร์มกลุ่ม · ท่าเดี่ยวอ่อน",
    stats: ["agi", "str", "dex"], keystone: { stat: "agi", to: "atkPct" },
    m2: { aspdPct: 3 }, m3: { aspdPct: 7 },
    masteryText: ["+5% ATK", "ลดคูลดาวน์ 5% · ความเร็วโจมตี +3%", "สเตตัสแนะนำ +3 · ความเร็วโจมตี +7%"],
  },
  {
    id: "twin_naga", cls: "twinblade", name: "ดาบนาคา", tag: "control",
    blurb: "หลบเก่ง ใส่พิษและเลือดไหล ต่อบอสด้วยดาเมจต่อเนื่อง · เริ่มช้า ต้องสะสมสถานะ",
    stats: ["agi", "luk", "dex"], keystone: { stat: "luk", to: "dotPct" },
    m2: { dotPct: 5 }, m3: { dotPct: 15 },
    masteryText: ["+5% ATK", "ลดคูลดาวน์ 5% · พิษแรงขึ้น 5%", "สเตตัสแนะนำ +3 · พิษแรงขึ้น 15%"],
  },
  {
    id: "gun_hawk", cls: "gun", name: "พรานเหยี่ยวฟ้า", tag: "power",
    blurb: "ยิงไกล แม่นยำ คริหนัก ดาเมจเดี่ยวสูงสุดของนักปืน เหมาะตีบอส · ฟาร์มกลุ่มช้า ถูกประชิดลำบาก",
    stats: ["dex", "luk", "agi"], keystone: { stat: "luk", to: "critPct", cap: 8 },
    m2: { atkPct: 2 }, m3: { atkPct: 4 },
    masteryText: ["+5% ATK", "ลดคูลดาวน์ 5% · +2% ATK", "สเตตัสแนะนำ +3 · +4% ATK"],
  },
  {
    id: "gun_bull", cls: "gun", name: "พรานกระทิงคลั่ง", tag: "sweep",
    blurb: "ยิงเป็นพื้นที่ ถล่มทั้งวง เหมาะฟาร์มกลุ่ม · เดี่ยวต่ำ ยืนนิ่งเสี่ยง",
    stats: ["dex", "str", "vit"], keystone: { stat: "str", to: "atkPct" },
    m2: { atkPct: 2 }, m3: { atkPct: 5 },
    masteryText: ["+5% ATK", "ลดคูลดาวน์ 5% · +2% ATK", "สเตตัสแนะนำ +3 · +5% ATK"],
  },
  {
    id: "gun_cobra", cls: "gun", name: "พรานจงอางซ่อน", tag: "control",
    blurb: "กับดัก ระเบิดหน่วง คุมกลุ่ม ช่วยปาร์ตี้ · ต้องเตรียมกับดัก ดาเมจตรง ๆ ไม่สูง",
    stats: ["dex", "int", "luk"], keystone: { stat: "int", to: "dotPct" },
    m2: { dotPct: 5 }, m3: { dotPct: 15 },
    masteryText: ["+5% ATK", "ลดคูลดาวน์ 5% · ดาเมจต่อเนื่องแรงขึ้น 5%", "สเตตัสแนะนำ +3 · ดาเมจต่อเนื่องแรงขึ้น 15%"],
  },
];
export const PATH_BY_ID: ReadonlyMap<string, PathDef> = new Map(PATHS.map((p) => [p.id, p]));
export const pathById = (id: unknown): PathDef | undefined => (typeof id === "string" ? PATH_BY_ID.get(id) : undefined);
export const pathsOfClass = (cls: string | null | undefined): PathDef[] => (cls ? PATHS.filter((p) => p.cls === cls) : []);
/** เลือกสายได้ไหม: สวิตช์เปิด · อาชีพมีสาย · เลเวลถึง */
export const canChoosePath = (cls: string | null | undefined, level: number): boolean => CLASS_PATH_ENABLED && pathsOfClass(cls).length > 0 && level >= PATH_UNLOCK_LEVEL;

/** สายที่เลือกจากระดับสกิลที่เก็บ (แถวพิเศษ path:<id>) · ไม่มี/ไม่รู้จัก = null */
export function chosenPathOf(levels: Readonly<Record<string, number>> | undefined): PathDef | null {
  if (!levels) return null;
  for (const k of Object.keys(levels)) if (k.startsWith(PATH_ROW_PREFIX) && (levels[k] ?? 0) > 0) { const p = pathById(k.slice(PATH_ROW_PREFIX.length)); if (p) return p; }
  return null;
}
export const pathRowId = (pathId: string): string => PATH_ROW_PREFIX + pathId;

const addBonus = (a: PathBonus, b: PathBonus): PathBonus => {
  const out: Record<string, number> = { ...(a as Record<string, number>) };
  for (const k of PATH_BONUS_KEYS) { const v = (b as Record<string, number | undefined>)[k]; if (v) out[k] = (out[k] ?? 0) + v; }
  return out as PathBonus;
};
/** ขั้น Mastery ที่ปลดแล้ว (0–3) จากแต้มที่ลงในสาย */
export const masteryTier = (spentInPath: number): number => MASTERY_STEPS.filter((n) => spentInPath >= n).length;
/** ขั้น Mastery รวม M4 (จุติครั้งที่ 3 + แต้มสายครบ 155) · rb = จุติแล้วกี่ครั้ง */
export const masteryTierRb = (spentInPath: number, rb: number): number => masteryTier(spentInPath) + (rb >= MASTERY_M4.rebirth && spentInPath >= MASTERY_M4.need ? 1 : 0);
/** โบนัส Mastery สะสมถึงขั้นที่ปลด: M1 = +5% ดาเมจหลักของอาชีพ · M2 = ลดคูลดาวน์ 5% + โบนัสสาย · M3 = สเตตัสแนะนำ +3 + โบนัสสาย */
export function masteryBonus(path: PathDef, spentInPath: number, rb = 0): PathBonus {
  const t = masteryTierRb(spentInPath, rb);
  let out: PathBonus = {};
  if (t >= 1) out = addBonus(out, path.cls === "mage" ? { matkPct: 5 } : { atkPct: 5 });
  if (t >= 2) out = addBonus(addBonus(out, { cdrPct: 5 }), path.m2);
  if (t >= 3) out = addBonus(addBonus(out, { stat: 3 }), path.m3);
  if (t >= 4) out = addBonus(out, path.cls === "mage" ? { matkPct: MASTERY_M4.atkPct } : { atkPct: MASTERY_M4.atkPct });   // M4 (จุติ 3) · ดาเมจบอส +5% คิดใน MapRoom.recalc
  return out;
}
/** พาสซีฟประจำสาย: ทุก 1 แต้มสเตตัสรอง × ระดับพาสซีฟ → % โบนัส (ไม่เกิน KEYSTONE_CAP) */
export function keystoneBonus(path: PathDef, keystoneLevel: number, statValue: number, rb = 0): PathBonus {
  if (keystoneLevel < 1 || statValue <= 0) return {};
  const pct = Math.min((path.keystone.cap ?? KEYSTONE_CAP) * (rb >= 2 ? REBIRTH_KEYSTONE_MUL : 1), Math.round(statValue * KEYSTONE_PER_POINT * keystoneLevel * 10) / 10);
  return pct > 0 ? { [path.keystone.to]: pct } as PathBonus : {};
}
export { addBonus as addPathBonus };

/** ข้อมูลสายที่ส่งให้ client (การ์ดเลือกสาย) */
export interface PathWire { id: string; name: string; tag: PathTag; blurb: string; stats: StatName[]; masteryText: [string, string, string]; keystone: StatName }
export const wirePath = (p: PathDef): PathWire => ({ id: p.id, name: p.name, tag: p.tag, blurb: p.blurb, stats: [...p.stats], masteryText: [...p.masteryText] as [string, string, string], keystone: p.keystone.stat });
export const wirePathsOf = (cls: string | null | undefined): PathWire[] => pathsOfClass(cls).map(wirePath);
