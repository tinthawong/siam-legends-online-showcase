// แมพมีชีวิต (เอฟเฟกต์แมพ · ผู้ใช้สั่ง 2026-11-21 "กราฟิกแมพแข็ง ๆ" + ภาพตัวอย่าง: เงาเมฆ · เงาทอดยาว · ประกายพื้น · โคมเรือง)
// สัญญากลางของทุกชั้นเอฟเฟกต์ใน client/src/ambient/ · ทุกชั้นเป็นของแต่งล้วน ไม่แตะตรรกะเกม/เซิร์ฟ
// กติกาประสิทธิภาพ (มือถือรุ่นเก่า): ห้าม getImageData ตอนรัน · ห้าม canvas/texture ขนาดเต็มแมพเพิ่ม · ห้ามสร้าง/ทำลาย GameObject ทุกเฟรม (ใช้พูล)
//   ห้าม preFX/postFX · texture สร้างด้วยโค้ดครั้งเดียว (textures.exists กันซ้ำ) กรอง LINEAR · ทำงานเฉพาะในกรอบกล้อง (+ขอบ)
import type Phaser from "phaser";

/** ระดับเอฟเฟกต์แมพจากตั้งค่า (ui/mapFxPref.ts) */
export type AmbLevel = "off" | "low" | "high";
/** ระดับที่สร้างชั้นจริง (off = ไม่สร้างอะไรเลย) */
export type AmbOnLevel = Exclude<AmbLevel, "off">;
/** [ต่ำ, สูง] เลือกตามระดับ */
export type ByLevel<T> = readonly [T, T];
export const byLevel = <T>(v: ByLevel<T>, level: AmbOnLevel): T => (level === "high" ? v[1] : v[0]);

/** ของประดับในแมพที่วาดเป็น Image แยก (GameScene.drawMap เก็บให้) · img มีจุดยึดที่ฐาน (origin ตาม anchor) · alpha ของ img ถูกระบบจางหลังของ (updatePropFade) คุม ห้ามแตะ */
export interface AmbProp { img: Phaser.GameObjects.Image; kind: string; x: number; y: number; scale: number; flip: boolean }

/** ข้อมูลน้ำของแมพ (สร้างล่วงหน้าด้วย tools/build_ambient_data.py จากสีภาพพื้น · shared/data/ambient/<แมพ>.json) · พิกัดพิกเซลโลก */
export interface AmbFall { x: number; y: number; w: number; h: number; splash: [number, number] }
export interface AmbData {
  /** จุดบนผิวน้ำสำหรับประกายระยิบ (สุ่มกระจายทั่วผิวน้ำ ~200–600 จุด) */
  glints: [number, number][];
  /** น้ำตก: กรอบสายน้ำตก + จุดกระเซ็นที่ฐาน */
  falls: AmbFall[];
  /** ฟองขาว/แก่งน้ำเชี่ยว [x, y, w, h] */
  foam: [number, number, number, number][];
  /** จุดบนพื้นเดินได้ที่ไม่ใช่น้ำ/หิน สำหรับประกายพื้น (~300–800 จุด) */
  ground: [number, number][];
}

/** ข้อมูลที่ทุกชั้นได้ตอนสร้าง */
export interface AmbCtx {
  scene: Phaser.Scene;
  mapId: string;
  /** ขนาดโลกเป็นพิกเซล */
  W: number; H: number;
  level: AmbOnLevel;
  props: readonly AmbProp[];
  cfg: import("./config").MapAmbCfg;
  data: AmbData | null;
  /** ผู้เล่นตั้งลดการเคลื่อนไหว (devicePrefs.getReduceMotion) = ชั้นที่ขยับมาก (ใบไม้ปลิว ต้นไม้ไหว) ลดลง/ปิด */
  reduceMotion: boolean;
}

/** ชั้นเอฟเฟกต์ 1 ชั้น · update ถูกเรียกทุกเฟรมเฉพาะตอนหน้าเห็นอยู่ (ซ่อน/พักจอ/เฟรมค้าง = ไม่เรียก) · dt มิลลิวินาที (ถูกจำกัด ≤100) · view = กรอบกล้องในพิกัดโลก */
export interface AmbLayer { update(time: number, dt: number, view: Phaser.Geom.Rectangle): void; destroy(): void }

/** ความลึก (depth) ของแต่ละชั้น · พื้น -3 · เงาของที่อบไว้ในพื้น · ของแบน -1 · ตัวละคร = y · ของขวาง = y-8 · หมอก mh-mist 89000 · เช้าค่ำ 89990 · แถบเลือด 90000+ */
export const AMB_DEPTH = {
  /** เงาเมฆบนพื้น (เหนือพื้น ใต้ของแบนและตัวละคร) */
  cloud: -2.6,
  /** ประกายผิวน้ำ */
  glint: -2.4,
  /** แอ่งแสงเรืองบนพื้น (LightCfg layer "ground") · ต่อท้ายกลุ่ม ADD ของน้ำ = วาดรวดเดียว ไม่สลับโหมดผสมแทรกกลางของ/ตัวละคร */
  glow: -2.37,
  /** ประกายบนพื้นหญ้า */
  sparkle: -2.3,
  /** หมอก/ละอองน้ำตก (ทับตัวละคร) */
  mist: 89300,
  /** ของลอยในอากาศ (ใบไม้ กลีบ หิ่งห้อย ละออง) */
  air: 89500,
} as const;
/** แสงเรืองของโคม/คริสตัล: ความลึกของของชิ้นนั้น + ค่านี้ (ทับตัวของ ADD) */
export const AMB_LIGHT_DZ = 0.5;
