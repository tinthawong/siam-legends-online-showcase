// อัพค่าพลังอัตโนมัติ: แจกแต้มว่างทั้งหมดตามสัดส่วนของ "แบบแนะนำ" (preset) ที่ผู้เล่นเลือก (server ตัดสินและหักแต้มเอง · ใช้ราคา/เพดานเดียวกับ stat_add)
// แบบแนะนำมีครบทุกอาชีพ (แบบพื้นฐานก่อนเลือกสาย) และทุกสาย Lv.100 (shared/classPathConfig.ts) · ปรับตัวเลขที่ STAT_AUTO_PRESETS ที่เดียว
//
// เหตุผลของสัดส่วน (สูตรจาก shared/game.ts derive() + CLASS_TRAITS · docs/stat-system.md):
//   STR = ATK ประชิด (ATK ยิงได้ STR/5) · DEX = ATK ยิง/HIT + ร่ายเร็ว (castMul) · INT = MATK/SP/MDEF · AGI = ตีเร็ว (ASPD) + FLEE
//   VIT = HP/DEF/ฟื้น HP · LUK = คริ 0.3%/แต้ม (เวทติดคริได้ทุกอาชีพ) · สกิลสายทุกท่าคิดดาเมจเป็น % ของพลังโจมตีหลักของอาชีพ
//   (มวย/ดาบคู่ = ATK, ปืน = ATK ยิง, ฤาษี/หมอผี = MATK) จึงทุกแบบลงค่าหลักของอาชีพมากสุดเสมอ
//   พาสซีฟประจำสาย (keystone) แปลงค่ารองเป็นโบนัส จึงให้น้ำหนักค่ารองของสายนั้นเป็นอันดับ 2
//   เวทไม่พลาดเป้า (HIT ไม่มีผลกับฤาษี/หมอผี) · หมอผี FLEE −100% (AGI ไม่ช่วยหลบ) · มวย/ปืน FLEE −50% (AGI ได้แค่ตีเร็ว)
//   สัดส่วนสายตี/สายหลบ/สายอึดในชีตสมดุล (ชีต "สายเลี้ยงตัว") ใช้เป็นแนวของแบบพื้นฐาน
import { STAT_KEYS, STAT_MAX, STAT_START, statCost, type StatKey, type Stats } from "./game";
import { pathById } from "./classPathConfig";

export type StatWeights = Partial<Record<StatKey, number>>;
export interface StatAutoPreset {
  id: string;            // แบบพื้นฐาน = รหัสอาชีพ (muay …) / ยังไม่มีอาชีพ = "none" · แบบสาย = รหัสสาย (muay_kacha …)
  cls: string;           // อาชีพเจ้าของแบบ ("none" = ยังไม่มีอาชีพ)
  path: string | null;   // สายที่แบบนี้เหมาะ (null = แบบพื้นฐานก่อนเลือกสาย)
  name: string;          // ชื่อที่แสดง (ภาษาไทย)
  line: string;          // คำอธิบายหนึ่งบรรทัด: แบบนี้เน้นอะไร
  w: StatWeights;        // น้ำหนักสัมพัทธ์ (รวม 100)
}

const P = (id: string, cls: string, path: string | null, name: string, line: string, w: StatWeights): StatAutoPreset => ({ id, cls, path, name, line, w });
const pathName = (id: string): string => pathById(id)?.name ?? id;

export const STAT_AUTO_PRESETS: readonly StatAutoPreset[] = [
  // ---- นักมวยไทย (ATK ประชิด · HIT +40% ติดตัวจึงไม่ต้องลง DEX มาก · FLEE −50%)
  P("muay", "muay", null, "นักมวยไทย (พื้นฐาน)", "ตีแรงด้วย STR ตีเร็วด้วย AGI และลง VIT ให้ทนตอนบุกประชิด", { str: 45, agi: 25, vit: 20, dex: 10 }),
  P("muay_kacha", "muay", "muay_kacha", pathName("muay_kacha"), "ตีบอสหนัก: STR มากสุด VIT รองลงมา (พาสซีฟสายแปลง VIT เป็น ATK%) ทนสุด", { str: 50, vit: 35, agi: 10, dex: 5 }),
  P("muay_tiger", "muay", "muay_tiger", pathName("muay_tiger"), "ฟาร์มกลุ่มเร็ว: STR กับ AGI เท่ากัน (พาสซีฟสายแปลง AGI เป็น ATK%) เสริม LUK ให้คริ", { str: 40, agi: 40, luk: 15, vit: 5 }),
  P("muay_chi", "muay", "muay_chi", pathName("muay_chi"), "เล่นนานอึด: STR กับ VIT เท่ากัน INT ปลุกดูดเลือดของพาสซีฟสาย DEX เล็กน้อย", { str: 35, vit: 35, int: 15, dex: 15 }),
  // ---- นักดาบคู่ (ATK ประชิด · ตีเร็ว/คริ/หลบติดตัว)
  P("twinblade", "twinblade", null, "นักดาบคู่ (พื้นฐาน)", "ตีรัวและหลบ: AGI มากสุด STR ตามติด DEX ให้ตีโดน VIT นิดหน่อย", { agi: 40, str: 35, dex: 15, vit: 10 }),
  P("twin_raja", "twinblade", "twin_raja", pathName("twin_raja"), "ฟันหนักใส่บอส: STR มากสุด VIT รองลงมา (พาสซีฟสายแปลง VIT เป็น ATK%)", { str: 50, vit: 30, agi: 15, dex: 5 }),
  P("twin_garuda", "twinblade", "twin_garuda", pathName("twin_garuda"), "หมุนฟันกวาดกลุ่ม: AGI กับ STR เท่ากัน (พาสซีฟสายแปลง AGI เป็น ATK%) DEX ให้ตีโดน", { agi: 40, str: 40, dex: 15, vit: 5 }),
  P("twin_naga", "twinblade", "twin_naga", pathName("twin_naga"), "หลบเก่ง ใส่พิษ: AGI มากสุด STR รองลงมา LUK เร่งพิษ (พาสซีฟสายแปลง LUK เป็นพิษ%)", { agi: 40, str: 30, luk: 20, dex: 10 }),
  // ---- พลแม่นปืน (ATK ยิง = DEX หลัก + STR/5 · FLEE −50% · เลือดน้อย)
  P("gun", "gun", null, "พลแม่นปืน (พื้นฐาน)", "ยิงแรงและแม่นด้วย DEX ยิงเร็วด้วย AGI เสริม VIT และ LUK", { dex: 55, agi: 25, vit: 10, luk: 10 }),
  P("gun_hawk", "gun", "gun_hawk", pathName("gun_hawk"), "ยิงเดี่ยวคริหนัก: DEX มากสุด LUK รองลงมา (พาสซีฟสายแปลง LUK เป็นคริ%) AGI ยิงเร็ว", { dex: 50, luk: 30, agi: 15, vit: 5 }),
  P("gun_bull", "gun", "gun_bull", pathName("gun_bull"), "ยิงถล่มทั้งวง: DEX มากสุด STR รองลงมา (พาสซีฟสายแปลง STR เป็น ATK%) VIT ให้ยืนยิงได้", { dex: 50, str: 25, vit: 20, agi: 5 }),
  P("gun_cobra", "gun", "gun_cobra", pathName("gun_cobra"), "กับดักและดาเมจต่อเนื่อง: DEX มากสุด INT เร่งดาเมจต่อเนื่อง (พาสซีฟสาย) LUK ให้คริ", { dex: 50, int: 20, luk: 20, vit: 10 }),
  // ---- นักบุญ/ฤาษี (MATK = INT · เวทไม่พลาด HIT ไม่มีผล · DEX = ร่ายเร็ว · เลือดเยอะติดตัว)
  P("mage", "mage", null, "นักบุญ (พื้นฐาน)", "เวทแรงด้วย INT ร่ายเร็วด้วย DEX ลง VIT กันตายเร็ว AGI ตีปกติเร็วขึ้นเล็กน้อย", { int: 55, dex: 20, vit: 15, agi: 10 }),
  P("mage_arch", "mage", "mage_arch", pathName("mage_arch"), "เวทเดี่ยวแรงสุด: INT มากสุด DEX รองลงมา (ร่ายเร็ว + พาสซีฟสายแปลง DEX เป็น MATK%)", { int: 55, dex: 35, vit: 10 }),
  P("mage_dark", "mage", "mage_dark", pathName("mage_dark"), "คำสาปและพิษ: INT มากสุด LUK เร่งพิษ (พาสซีฟสายแปลง LUK เป็นพิษ%) VIT ให้อึด", { int: 50, luk: 25, vit: 20, dex: 5 }),
  P("mage_elem", "mage", "mage_elem", pathName("mage_elem"), "คุมธาตุ: INT มากสุด AGI รองลงมา (พาสซีฟสายแปลง AGI เป็นดาเมจธาตุ%) DEX ร่ายเร็ว", { int: 50, agi: 25, dex: 15, vit: 10 }),
  // ---- หมอผี (MATK = INT · เวทติดคริ · FLEE −100% AGI ไม่ช่วยหลบ · DEF/MDEF −30% เลือดเท่าปืน · ยังไม่มีสาย)
  P("shaman", "shaman", null, "หมอผี (พื้นฐาน)", "เวทแรงด้วย INT ร่ายเร็วด้วย DEX ลง VIT ชดเชยเลือดน้อย LUK ให้เวทคริ (ไม่ลง AGI เพราะหลบไม่ได้)", { int: 55, dex: 20, vit: 15, luk: 10 }),
  // ---- ยังไม่มีอาชีพ (แนวสายตี/สายอึดของชีตสมดุล)
  P("none", "none", null, "ยังไม่มีอาชีพ (สมดุล)", "ยังไม่ได้เลือกอาชีพ: STR ตีแรง VIT อึด AGI ตีเร็ว (เลือกอาชีพแล้วค่อยเปลี่ยนแบบ)", { str: 40, vit: 30, agi: 30 }),
];
export const STAT_AUTO_PRESET_BY_ID: ReadonlyMap<string, StatAutoPreset> = new Map(STAT_AUTO_PRESETS.map((p) => [p.id, p]));

/** สัดส่วนแบบพื้นฐานของแต่ละอาชีพ (ชื่อเดิม · เทสต์/โค้ดเก่าใช้) */
export const STAT_AUTO_WEIGHTS: Record<string, StatWeights> = Object.fromEntries(STAT_AUTO_PRESETS.filter((p) => !p.path).map((p) => [p.cls, p.w]));

const clsKey = (cls: string | null | undefined): string => (cls && STAT_AUTO_PRESETS.some((p) => p.cls === cls) ? cls : "none");
/** แบบที่อาชีพนี้เลือกได้: แบบพื้นฐาน + แบบของทุกสายของอาชีพ (ยังไม่มีอาชีพ/ไม่รู้จัก = แบบ none) */
export const statAutoPresetsFor = (cls: string | null | undefined): StatAutoPreset[] => STAT_AUTO_PRESETS.filter((p) => p.cls === clsKey(cls));
/** แบบเริ่มต้น: สายที่เลือกแล้ว (ถ้าเป็นของอาชีพนี้) ไม่งั้นแบบพื้นฐานของอาชีพ */
export function defaultStatAutoPreset(cls: string | null | undefined, path: string | null | undefined): StatAutoPreset {
  const list = statAutoPresetsFor(cls);
  return (path && list.find((p) => p.path === path)) || list.find((p) => !p.path) || STAT_AUTO_PRESET_BY_ID.get("none")!;
}
/** แบบที่จะใช้จริง: ที่ขอมาถ้าเป็นของอาชีพนี้ · ไม่ส่ง/ไม่รู้จัก/ของอาชีพอื่น = แบบเริ่มต้น (server ไม่เชื่อ client) */
export function resolveStatAutoPreset(cls: string | null | undefined, path: string | null | undefined, requested: unknown): StatAutoPreset {
  const p = typeof requested === "string" ? STAT_AUTO_PRESET_BY_ID.get(requested) : undefined;
  return p && p.cls === clsKey(cls) ? p : defaultStatAutoPreset(cls, path);
}

/** แจกทีละแต้มตามน้ำหนัก: เลือกค่าที่ "คืบหน้าตามสัดส่วนน้อยสุด" (จำนวนที่เพิ่มจากค่าเริ่ม ÷ น้ำหนัก) ที่ยังจ่ายไหวและไม่เกินเพดาน · คืนแต้มที่เพิ่มต่อค่า + แต้มที่ใช้ */
export function planStatAutoWeights(st: Stats, points: number, w: StatWeights): { add: Stats; used: number } {
  const cur: Stats = { ...st }, add: Stats = { str: 0, agi: 0, vit: 0, int: 0, dex: 0, luk: 0 };
  let left = Math.max(0, Math.floor(Number(points) || 0)), used = 0;
  for (;;) {
    let best: StatKey | null = null, bestR = Infinity;
    for (const k of STAT_KEYS) {
      const wk = w[k] ?? 0;
      if (wk <= 0 || cur[k] >= STAT_MAX || statCost(cur[k]) > left) continue;
      const r = (cur[k] - STAT_START) / wk;
      if (r < bestR - 1e-12 || (Math.abs(r - bestR) <= 1e-12 && best !== null && wk > (w[best] ?? 0))) { bestR = r; best = k; }
    }
    if (!best) break;
    const c = statCost(cur[best]);
    left -= c; used += c; cur[best] += 1; add[best] += 1;
  }
  return { add, used };
}

/** แผนอัพออโต้ตามแบบ (preset ไม่ส่ง = แบบเริ่มต้นของอาชีพ/สาย) · ใช้ร่วม client (พรีวิว) / server (ใช้จริง) ผลจึงตรงกันเมื่อค่าเท่ากัน */
export function planStatAuto(st: Stats, points: number, cls: string | null | undefined, preset?: unknown, path?: string | null): { add: Stats; used: number; preset: StatAutoPreset } {
  const p = resolveStatAutoPreset(cls, path, preset);
  return { ...planStatAutoWeights(st, points, p.w), preset: p };
}

/** แผนของ server ตรงกับที่ client พรีวิวไหม (ค่าที่ไม่ส่ง = 0 · ค่าแปลก = ไม่ตรง) */
export function statAutoMatches(add: Stats, expect: unknown): boolean {
  if (!expect || typeof expect !== "object" || Array.isArray(expect)) return false;
  const e = expect as Record<string, unknown>;
  for (const k of Object.keys(e)) if (!STAT_KEYS.includes(k as StatKey)) return false;
  return STAT_KEYS.every((k) => (e[k] === undefined ? 0 : e[k]) === add[k]);
}

/** ข้อความสรุปหลังอัพ เช่น "STR +37 · VIT +20" */
export const statAutoSummary = (add: Stats): string => STAT_KEYS.filter((k) => add[k] > 0).map((k) => `${k.toUpperCase()} +${add[k]}`).join(" · ");
