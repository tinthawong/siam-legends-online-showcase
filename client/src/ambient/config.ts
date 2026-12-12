// ค่าตั้งเอฟเฟกต์ต่อแมพ (แมพมีชีวิต · client/src/ambient/types.ts) · แมพที่ไม่มีในนี้ = ไม่มีเอฟเฟกต์ (เงาของแบบเดิม)
// นำร่อง: ป่าหิมพานต์ (ผู้ใช้สั่ง 2026-11-21) · แมพอื่นเพิ่มทีหลังเมื่อผู้ใช้ดูแล้วชอบ
// สี = เลขฐาน 16 (0xRRGGBB) · ByLevel = [ต่ำ, สูง]
import type { AmbData, ByLevel } from "./types";
import HIMMAPAN from "../../../shared/data/ambient/himmapan-forest.json";

/** เงาเมฆก้อนใหญ่ลอยผ่านพื้น (ภาพตัวอย่างผู้ใช้) */
export interface CloudCfg { count: ByLevel<number>; alpha: number; /** ขนาดก้อน (พิกเซลโลก ด้านยาว) */ size: [number, number]; /** ความเร็ว px/วินาที */ speed: number; /** ทิศเลื่อน (องศา 0 = ขวา 90 = ลง) */ dir: number; tint: number }
/** ประกายจุดเล็กกระพริบบนพื้นหญ้า (ใช้ AmbData.ground) */
export interface SparkleCfg { count: ByLevel<number>; colors: number[]; /** ขนาดจุด px */ size: [number, number] }
/** ของลอยในอากาศ · mote = ละอองแสงลอยขึ้นช้า · petal = กลีบดอกปลิวเฉียงลง · leaf = ใบไม้ปลิว · firefly = หิ่งห้อยวนรอบของที่ match (near) หรือทั่วจอ · ember = ประกายไฟลอยขึ้น */
export interface AirCfg { kind: "mote" | "petal" | "leaf" | "firefly" | "ember"; count: ByLevel<number>; colors: number[]; size: [number, number]; /** firefly: วนใกล้ของชนิดนี้ (คำนำหน้า kind) */ near?: string[]; /** ทิศลม องศา (petal/leaf) */ wind?: number; speed?: number }
/** ต้นไม้/พืชไหวตามลม (หมุนรอบฐาน) · match = คำนำหน้า kind หรือชื่อเต็ม · amp = องศาสูงสุด · period = วินาทีต่อรอบ */
export interface SwayCfg { match: string[]; amp: number; period: number }
/** แสงเรือง/ไฟวูบ ของโคม กองไฟ คริสตัล · dy = ความสูงจุดแสงเหนือฐาน (px ก่อนคูณ scale ของของ) · flicker 0..1 = วูบวาบแบบไฟ · pulse = วินาทีต่อรอบหายใจ (0 = ไม่หายใจ) · embers = มีประกายไฟลอยขึ้น
 *  ของ 1 ชิ้นจับได้หลายค่าตั้ง (เช่น โคม + แอ่งแสงบนพื้น) */
export interface LightCfg {
  match: string[]; color: number; radius: number; dy: number; alpha: number; flicker: number; pulse: number; embers?: boolean;
  /** เลื่อนจุดแสงแนวนอนจากฐาน (px ก่อนคูณ scale · ของกลับด้าน = กลับทิศ) เช่นโคมแขวนปลายแขนเสา */
  dx?: number;
  /** "prop" = ทับตัวของ (ความลึกของ + AMB_LIGHT_DZ) · "ground" = แอ่งแสงบนพื้น (AMB_DEPTH.glow ใต้ของ/ตัวละคร ไม่ย้อมตัวละคร)
   *  ไม่ตั้ง = ไฟวูบ (flicker > 0) ทับตัวของ · แสงหายใจล้วน: ระดับสูงทับตัวของ ระดับต่ำลงพื้น (ลดการสลับโหมดผสม) */
  layer?: "prop" | "ground";
}
/** น้ำ: ประกายผิวน้ำ (AmbData.glints) · ละอองน้ำตก/ฟอง (AmbData.falls/foam) */
export interface WaterCfg { glints: ByLevel<number>; glintColor: number; mist: ByLevel<number>; mistColor: number }
/** เงาทอดยาวรูปทรงของ (แทนเงาวงรีเดิม · อบลงพื้นครั้งเดียวตอนเข้าแมพ ไม่มีต้นทุนต่อเฟรม)
 *  จุดบนภาพที่สูงจากฐาน h px → ไปตกที่ (ฐาน.x + h·dx, ฐาน.y + h·dy) · dx ลบ = เงาทอดไปซ้าย · dy บวก = ทอดลงล่าง (ค่าน้อย = เงาแบนยาว) */
export interface CastShadowCfg {
  dx: number; dy: number; alpha: number;
  /** ขอบนุ่ม: > 0 = วาดภาพร่างครึ่งขนาดแล้วขยายแบบเกลี่ย (ไม่ใช้ ctx.filter ที่ช้ามากบนเครื่องไม่มี GPU canvas) */
  blur: number;
  color: string; /** kind ที่ไม่ทำเงาทอด (ของแบน/หมอก) ใช้เงาเดิม */ skip: string[]; /** คงเงาวงรีเดิมที่ฐานไว้ด้วยกี่ส่วน (0 = ไม่มี) */ contact: number;
  /** ความสูงสูงสุดที่คิดความยาวเงา (px โลก) · ของสูงกว่านี้ (ยอดเขา หินสูง) เงาถูกบีบให้ยาวเท่านี้ ไม่พาดข้ามสนาม */
  maxLen?: number;
}

export interface MapAmbCfg {
  data?: AmbData;
  clouds?: CloudCfg;
  sparkles?: SparkleCfg;
  air?: AirCfg[];
  sway?: SwayCfg[];
  lights?: LightCfg[];
  water?: WaterCfg;
  castShadow?: CastShadowCfg;
}

export const AMB_MAPS: Readonly<Record<string, MapAmbCfg>> = {
  // ป่าหิมพานต์: ป่าวิเศษ ต้นไม้หลากสี คริสตัล เฟิร์นเรืองแสง แม่น้ำเทอร์ควอยซ์ น้ำตก 2 สาย
  "himmapan-forest": {
    data: HIMMAPAN as unknown as AmbData,
    // ก้อนเล็กกว่าจอ (ซูม 2 เห็นขอบก้อน 2–4 ก้อน) เข้มพอเห็นชัด · สีเย็น ไม่ทำดินน้ำตาลเป็นเขียวขุ่น
    clouds: { count: [5, 9], alpha: 0.5, size: [520, 1000], speed: 11, dir: 160, tint: 0x06100c },   // ผู้ใช้ดูแล้ว "ไม่เห็นเปลี่ยน" (2026-11-21) → ก้อนใหญ่ เข้มขึ้น แบบภาพตัวอย่าง
    sparkles: { count: [60, 160], colors: [0xffffff, 0xfff4b0, 0xcff8ff, 0xffffff], size: [3.5, 6] },
    air: [
      { kind: "mote", count: [26, 70], colors: [0x9ff6ff, 0xffe9a0, 0xd8b8ff], size: [4, 8] },
      { kind: "petal", count: [10, 30], colors: [0xffb6d5, 0xffd0e4, 0xfff0a8], size: [6, 10], wind: 150, speed: 22 },
      { kind: "firefly", count: [0, 18], colors: [0xb6ffb0, 0xe8ff9a], size: [3, 5], near: ["him-glow-fern", "him-lily-bush", "him-mushroom-"] },
    ],
    sway: [
      { match: ["him-tree-"], amp: 1.6, period: 4.2 },
      { match: ["him-glow-fern", "him-lily-bush", "him-giant-leaf"], amp: 2.4, period: 3.1 },
    ],
    lights: [
      // โคมแขวนปลายแขนเสา (ภาพ 90×129 ฐาน (45,125) ตัวโคม ~(73,45)) + แอ่งแสงอุ่นบนพื้นรอบเสา
      { match: ["him-lantern-pole"], color: 0xffb35c, radius: 60, dy: 80, dx: 28, alpha: 0.8, flicker: 0.35, pulse: 0 },
      { match: ["him-lantern-pole"], color: 0xff9a40, radius: 95, dy: 6, dx: 14, alpha: 0.32, flicker: 0.25, pulse: 0, layer: "ground" },
      { match: ["decor-him-campfire"], color: 0xff7a2e, radius: 90, dy: 8, alpha: 0.85, flicker: 0.6, pulse: 0, embers: true },
      // บ่อเรือง: ลงพื้นเสมอ (เดิมทับตัวละครที่ยืนหลังบ่อจนเป็นสีฟ้าจ้า)
      { match: ["him-glow-well"], color: 0x6fe8ff, radius: 68, dy: 30, alpha: 0.45, flicker: 0, pulse: 3.6, layer: "ground" },
      { match: ["him-crystal-teal"], color: 0x5ff0e0, radius: 40, dy: 26, alpha: 0.5, flicker: 0, pulse: 3.2 },
      { match: ["him-crystal-amber"], color: 0xffc35a, radius: 40, dy: 26, alpha: 0.5, flicker: 0, pulse: 3.8 },
      { match: ["him-crystal-violet", "him-crystal-rock"], color: 0xc59bff, radius: 40, dy: 26, alpha: 0.5, flicker: 0, pulse: 3.5 },
      { match: ["him-glow-fern"], color: 0x7dffb6, radius: 30, dy: 22, alpha: 0.38, flicker: 0, pulse: 4.4 },
      { match: ["him-mushroom-"], color: 0x7fb8ff, radius: 34, dy: 24, alpha: 0.4, flicker: 0, pulse: 5 },
    ],
    water: { glints: [20, 60], glintColor: 0xeaffff, mist: [8, 20], mistColor: 0xeaf8ff },
    // แสงมาจากซ้ายบน (ตรงกับแสงที่วาดไว้ในภาพพื้น/หิน) → เงาทอดลงขวาค่อนข้างชัน · ของแบนติดพื้น/เนินเขา ไม่ทำเงาทอด
    castShadow: {
      dx: 0.7, dy: 0.45, alpha: 0.58, blur: 1, color: "#08120c", contact: 0.45, maxLen: 300,
      skip: ["decor-him-rune-slab", "decor-him-campfire", "him-rock-flat", "him-pillars-fallen", "him-ruin-steps", "him-log-gold-mushrooms", "him-mtn-hill"],
    },
  },
};

export const ambCfgOf = (mapId: string): MapAmbCfg | null => AMB_MAPS[mapId] ?? null;
