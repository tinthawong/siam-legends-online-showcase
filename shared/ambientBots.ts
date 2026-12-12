// ตัวละครประกอบฉาก (ผู้ใช้สั่ง 2026-12-03 "ambient filler characters"): ตัวละครหน้าตาเหมือนผู้เล่นที่ server สร้างเอง เดินเล่นในแมพให้เกมดูคึกคัก
// อยู่เฉพาะช่อง 1 (ช่องปกติ) ของแมพในตาราง AMBIENT_MAPS · ไม่อยู่ในห้องดันเจี้ยน/หอคอย/ดวล/แมพนัว/บอสโลก/ช่อง PK
// ไม่ตีมอน ไม่เก็บของ ไม่แชท ไม่บันทึก D1 ไม่อยู่ในอันดับ/เพื่อน/ปาร์ตี้/กิลด์/เทรด/ดวล (ตัวทำงานอยู่ที่ server/src/ambientCrowd.ts)
// ข้อมูลตัวละครสร้างแบบกำหนดได้จาก seed ต่อช่อง (ชื่อ/เลเวล/อาชีพ/หน้าตาเหมือนเดิมทุกครั้งที่ห้องเริ่ม) · ชื่อที่ชนตัวละครจริงใช้ชื่อสำรองถัดไป
import { NAME_RE } from "./constants";
import { CLASS_IDS, CLASS_MIN_LEVEL, type ClassId } from "./classConfig";
import { EYE_COLORS, HAIR_COLORS, type Look } from "./appearance";

/** สวิตช์หลัก: false = ไม่มีตัวละครประกอบฉากเลย */
export const AMBIENT_BOTS_ENABLED = false;   // ปิดทั้งหมด (ผู้ใช้สั่ง 2026-12-08 "เอาบอทออกให้หมด")
/** ช่องที่มีตัวละครประกอบฉาก (ช่อง 1 = ช่องปกติ) */
export const AMBIENT_CHANNEL = 1;
/** จำนวนต่อแมพ + ช่วงเลเวล (ตามเลเวลมอนในแมพ) · town = เมือง: เดินวนแถว NPC/ลานกลาง · รวม 80 ตัว (30 → 80 ผู้ใช้สั่ง 2026-12-08) */
export const AMBIENT_MAPS: readonly { map: string; count: number; lv: readonly [number, number]; town?: boolean }[] = [
  { map: "nakhon-suwan", count: 22, lv: [15, 300], town: true },
  { map: "ban-pak-ao", count: 10, lv: [3, 14] },
  { map: "thung-na", count: 8, lv: [12, 22] },
  { map: "pa-chai-len", count: 7, lv: [20, 32] },
  { map: "emerald-cave", count: 7, lv: [45, 62] },
  { map: "red-field", count: 8, lv: [80, 102] },
  { map: "bamboo-lion", count: 6, lv: [250, 268] },
  { map: "golden-lotus-marsh", count: 6, lv: [270, 288] },
  { map: "flame-barge", count: 6, lv: [310, 328] },
];
/** ชื่อสำรองต่อตัว (ชื่อแรกชนตัวละครจริง = ใช้ชื่อถัดไป) */
export const AMBIENT_NAME_TRIES = 8;
/** รอบตัดสินใจ/เดินของตัวละครประกอบฉาก (ms) · หยุดยืนนานเท่าไรหลังเดินถึง */
export const AMBIENT_TICK_MS = 250;
export const AMBIENT_IDLE_MS: readonly [number, number] = [3000, 15000];

export interface AmbientSpec {
  /** id ใน entity (ผู้เล่นจริง = "p" + เลขฐาน 16 · มอน "m…" จึงไม่ชน) */
  id: string;
  map: string;
  /** ลำดับในแมพ */
  idx: number;
  town: boolean;
  /** ชื่อตามลำดับที่ลอง (ไม่ซ้ำกันทั้งตาราง) */
  names: readonly string[];
  level: number;
  cls: ClassId | null;
  look: Look;
  /** จำนวนครั้งที่จุติ (เลเวลเกิน 250) */
  rb: number;
  /** 0–99 สุ่มคงที่ต่อตัว (ใช้เลือกของประดับ เช่น ปีก) */
  flair: number;
}

const hash = (s: string): number => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
/** ตัวสุ่มกำหนดได้ (mulberry32) */
export function seeded(seed: string): () => number {
  let a = hash(seed);
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pick = <T,>(r: () => number, a: readonly T[]): T => a[Math.floor(r() * a.length)];

const EN_A = ["Dark", "Moon", "Sun", "Star", "Night", "Ice", "Fire", "Storm", "Tiger", "Naga", "Lotus", "Jade", "Shadow", "Silver", "Gold", "Red", "Blue", "Mint", "Kitty", "Neko", "Pixel", "Lucky", "Sweet", "Crazy", "Lord", "Baby", "Sky", "Cloud", "Thunder", "Mango", "Coco", "Pepper", "Frost", "Wild", "Little", "Big"];
const EN_B = ["Blade", "Knight", "Hunter", "Slayer", "Fox", "Wolf", "Cat", "Bear", "Panda", "Boy", "Girl", "Rider", "Mage", "Ninja", "Ace", "Hero", "Lady", "Prince", "Dragon", "Phoenix", "Lion", "Fang", "Arrow", "Fist", "Soul", "Bunny", "Shot"];
const EN_SUF = ["", "", "", "", "TH", "_th", "X", "x", "z", "_"];
const TH_A = ["น้อง", "พี่", "จอม", "ขุน", "เจ้า", "หนู", "ลูก", "สาว", "หนุ่ม", "ไอ้", "อ้าย", "นาย", "แม่"];
const TH_B = ["เสือ", "มังกร", "ฟ้า", "ดาว", "ไฟ", "ลม", "หมอก", "ทอง", "เพชร", "พลอย", "บัว", "แมว", "หมี", "สิงห์", "ครุฑ", "พราน", "ยุทธ", "ดาบ", "ปืน", "หมัด", "ข้าวเหนียว", "ส้มตำ", "ไก่ทอด", "มะนาว", "ปลาทู", "นาคา", "เมฆ", "จันทร์", "ตะวัน", "ส้มโอ"];
const TH_SUF = ["", "", "", "น้อย", "ใหญ่", "จัง", "ซ่า", "ซิ่ง", "เทพ", "สายฟ้า"];
const TH_ONE = ["แมวส้ม", "หมูกรอบ", "ข้าวปั้น", "ลูกชิ้น", "มดแดง", "เสือดำ", "ปลาหมึก", "ชาไทย", "กาแฟเย็น", "น้ำแข็งใส", "ทุเรียน", "มะขาม", "ฟ้าใส", "ขนมครก", "ปาท่องโก๋", "หมาป่า", "เหยี่ยว", "นกฮูก"];

/** คำที่บอกเพศ (ไม่ใช้กับตัวละครเพศตรงข้าม) */
const MALE_ONLY = new Set(["Boy", "Prince", "Lord", "หนุ่ม", "ไอ้", "อ้าย", "นาย"]), FEMALE_ONLY = new Set(["Girl", "Lady", "Miss", "Bunny", "Kitty", "สาว", "แม่"]);
/** ชื่อผู้เล่นแบบสุ่ม 1 ชื่อ (ผ่าน NAME_RE เสมอ) */
export function ambientName(r: () => number, gender: "male" | "female" = "male"): string {
  const bad = gender === "male" ? FEMALE_ONLY : MALE_ONLY;
  for (let i = 0; i < 20; i++) {
    const k = r(), d = r() < 0.4 ? String(Math.floor(r() * 100)) : r() < 0.2 ? String(1990 + Math.floor(r() * 20)) : "";
    let n: string;
    if (k < 0.4) n = pick(r, EN_A) + pick(r, EN_B) + (d || pick(r, EN_SUF));
    else if (k < 0.55) n = (r() < 0.5 ? pick(r, EN_A) : pick(r, EN_B)).toLowerCase() + (d || String(10 + Math.floor(r() * 90)));
    else if (k < 0.85) n = pick(r, TH_A) + pick(r, TH_B) + (d && r() < 0.5 ? d : pick(r, TH_SUF));
    else n = pick(r, TH_ONE) + (d || "");
    if (n.endsWith("_")) n = n.slice(0, -1);
    if ([...bad].some((w) => n.toLowerCase().includes(w.toLowerCase()))) continue;
    if (NAME_RE.test(n)) return n;
  }
  return "Player" + Math.floor(1000 + r() * 9000);
}

const HAIRS = Object.keys(HAIR_COLORS), EYES = Object.keys(EYE_COLORS);
const rbOf = (lv: number): number => (lv >= 250 ? Math.max(1, Math.min(5, Math.ceil((lv - 250) / 30))) : 0);

let SPECS: readonly AmbientSpec[] | null = null;
/** ทุกตัวในตาราง (สร้างครั้งเดียว กำหนดได้ · ชื่อไม่ซ้ำกันทั้งตาราง ไม่สนตัวพิมพ์) */
export function ambientSpecs(): readonly AmbientSpec[] {
  if (SPECS) return SPECS;
  const used = new Set<string>(), out: AmbientSpec[] = [];
  AMBIENT_MAPS.forEach((m, mi) => {
    for (let i = 0; i < m.count; i++) {
      const r = seeded(`ambient:${m.map}#${i}`);
      const gender = r() < 0.35 ? "female" : "male";
      const names: string[] = [];
      for (let t = 0; names.length < AMBIENT_NAME_TRIES && t < 200; t++) { const n = ambientName(r, gender); const k = n.toLowerCase(); if (used.has(k)) continue; used.add(k); names.push(n); }
      const [lo, hi] = m.lv, u = r();
      const level = m.town ? Math.round(lo + (hi - lo) * u * u) : lo + Math.floor(r() * (hi - lo + 1));   // เมือง: เลเวลต่ำ-กลางมากกว่าสูง
      const look: Look = { gender, hair: pick(r, HAIRS), eyes: pick(r, EYES) };
      const cls = level >= CLASS_MIN_LEVEL ? pick(r, CLASS_IDS) : null;
      out.push({ id: `pz${mi.toString(36)}${i.toString(36)}`, map: m.map, idx: i, town: !!m.town, names, level, cls, look, rb: rbOf(level), flair: Math.floor(r() * 100) });
    }
  });
  return (SPECS = out);
}
export const ambientSpecsFor = (map: string): AmbientSpec[] => ambientSpecs().filter((s) => s.map === map);
export const isAmbientId = (id: string): boolean => /^pz[0-9a-z]{2}$/.test(id);
/** ตัวละครประกอบฉากที่อาจใช้ชื่อนี้ (ชื่อใดก็ได้ในรายการสำรอง · ไม่สนตัวพิมพ์) · ไม่ใช่ = null (โปรไฟล์/กระซิบใช้ตอบให้ดูเหมือนผู้เล่นทั่วไป) */
export function ambientByName(name: string): AmbientSpec | null {
  const k = name.trim().toLowerCase();
  if (!k || !AMBIENT_BOTS_ENABLED) return null;   // สวิตช์ปิด = ไม่มีตัวละครประกอบฉาก (โปรไฟล์/กระซิบตามปกติ)
  return ambientSpecs().find((s) => s.names[0]?.toLowerCase() === k) ?? null;   // เฉพาะชื่อหลัก (ชื่อสำรองใช้เมื่อชนชื่อจริงเท่านั้น · ไม่ให้ชื่อจริงที่ออฟไลน์ตอบเป็นบอท)
}
