// รูปลักษณ์ตัวละคร — ใช้ทั้ง client (แสดงผล/หน้าสร้างตัวละคร) และ server (ตรวจค่า)
export type Gender = "male" | "female";
export type RGB = [number, number, number];

export interface Look {
  gender: Gender;
  hair: string;
  eyes: string;
}

export interface ColorOption {
  name: string;         // ชื่อที่แสดงในหน้าสร้างตัวละคร
  swatch: string;       // สีปุ่มตัวอย่าง
  ramp: [RGB, RGB] | null; // [สีเงา, สีสว่าง] / null = ใช้สีเดิมของภาพ
}

export const GENDERS: Record<Gender, string> = { male: "ชาย", female: "หญิง" };

export const HAIR_COLORS: Record<string, ColorOption> = {
  black:   { name: "ดำ",      swatch: "#23202f", ramp: null },
  brown:   { name: "น้ำตาล",  swatch: "#8a5530", ramp: [[40, 20, 12], [170, 110, 70]] },
  blonde:  { name: "ทอง",     swatch: "#e2bd62", ramp: [[120, 75, 25], [255, 230, 150]] },
  crimson: { name: "แดง",     swatch: "#b8243f", ramp: [[60, 5, 20], [235, 80, 100]] },
  silver:  { name: "เงิน",    swatch: "#c9ccd8", ramp: [[70, 75, 95], [245, 245, 255]] },
  blue:    { name: "น้ำเงิน", swatch: "#2f5fc9", ramp: [[10, 25, 80], [110, 170, 255]] },
};

export const EYE_COLORS: Record<string, ColorOption> = {
  grey:   { name: "เทาฟ้า",  swatch: "#6a86a8", ramp: null },
  brown:  { name: "น้ำตาล",  swatch: "#8a5a30", ramp: [[60, 30, 12], [185, 125, 70]] },
  green:  { name: "เขียว",   swatch: "#3aa35a", ramp: [[15, 70, 35], [120, 215, 130]] },
  gold:   { name: "ทอง",     swatch: "#e0a92a", ramp: [[120, 70, 10], [255, 215, 90]] },
  red:    { name: "แดง",     swatch: "#c93a3a", ramp: [[90, 10, 15], [240, 100, 95]] },
  violet: { name: "ม่วง",    swatch: "#8a5ad6", ramp: [[50, 20, 95], [195, 140, 255]] },
};

export const DEFAULT_LOOK: Look = { gender: "male", hair: "black", eyes: "grey" };

/**
 * สีอิสระ (ผู้ใช้สั่ง 2026-10-25 "สีผม/สีตาเลือกสีไหนก็ได้ · ตอนสร้างตัวละครอย่างเดียว"): เก็บเป็น "#rrggbb" ในช่องเดิม (hair/eyes) แทนชื่อสีสำเร็จรูป
 * ปัดแต่ละช่องสีเป็น 8 ระดับ (512 สี · ตาแยกไม่ออก) ให้คนที่สีใกล้กันใช้แผ่นภาพเปลี่ยนสีร่วมกัน ไม่เปลืองหน่วยความจำเครื่องผู้เล่น
 */
export const COLOR_LEVELS = 8;
const HEX_RE = /^#[0-9a-f]{6}$/;
export const isCustomColor = (k: string | null | undefined): boolean => !!k && HEX_RE.test(k);
const q8 = (c: number) => Math.round((Math.round((Math.min(255, Math.max(0, c)) * (COLOR_LEVELS - 1)) / 255) * 255) / (COLOR_LEVELS - 1));
const hex2 = (n: number) => n.toString(16).padStart(2, "0");
/** "#RRGGBB" ใด ๆ → สีที่ปัดแล้ว (ตัวพิมพ์เล็ก) · ไม่ใช่รหัสสี = null */
export function quantizeColor(x: unknown): string | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(x ?? "").trim());
  if (!m) return null;
  const v = parseInt(m[1], 16);
  return `#${hex2(q8((v >> 16) & 255))}${hex2(q8((v >> 8) & 255))}${hex2(q8(v & 255))}`;
}
const rgbOf = (hex: string): RGB => { const v = parseInt(hex.slice(1), 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; };
/** ไล่เงา→สว่างจากสีที่เลือก (เทียบสีสำเร็จรูป: เงา ≈ 0.32 เท่า · สว่าง ≈ 1.25 เท่า + 20) */
export const rampFromColor = (hex: string): [RGB, RGB] => {
  const c = rgbOf(hex), cl = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return [c.map((x) => cl(x * 0.32)) as RGB, c.map((x) => cl(x * 1.25 + 20)) as RGB];
};
/** ไล่สีผม/ตาของ look (สีสำเร็จรูป หรือสีอิสระ) · null = ใช้สีเดิมของภาพ */
export const hairRampOf = (k: string): [RGB, RGB] | null => (isCustomColor(k) ? rampFromColor(k) : HAIR_COLORS[k]?.ramp ?? null);
export const eyeRampOf = (k: string): [RGB, RGB] | null => (isCustomColor(k) ? rampFromColor(k) : EYE_COLORS[k]?.ramp ?? null);
/** สีปุ่มตัวอย่าง */
export const hairSwatchOf = (k: string): string => (isCustomColor(k) ? k : HAIR_COLORS[k]?.swatch ?? "#000");
export const eyeSwatchOf = (k: string): string => (isCustomColor(k) ? k : EYE_COLORS[k]?.swatch ?? "#000");

/** ตรวจค่าจาก client — คืน null ถ้าไม่ถูกต้อง */
export function parseLook(x: unknown): Look | null {
  const o = (x ?? {}) as Record<string, unknown>;
  const gender = String(o.gender);
  const own = (t: object, k: unknown) => typeof k === "string" && Object.prototype.hasOwnProperty.call(t, k);
  const hair = own(HAIR_COLORS, o.hair) ? String(o.hair) : quantizeColor(o.hair);   // ชื่อสีสำเร็จรูป หรือรหัสสีอิสระ (ปัดเป็น 512 สี)
  const eyes = own(EYE_COLORS, o.eyes) ? String(o.eyes) : quantizeColor(o.eyes);
  if (!(gender in GENDERS) || !hair || !eyes) return null;
  return { gender: gender as Gender, hair, eyes };
}

export const lookKey = (l: Look) => `${l.gender}_${l.hair}_${l.eyes}`.replace(/#/g, "c");   // ใช้เป็นชื่อ texture: ตัด "#" ของสีอิสระ (texture ชื่อมี # แสดงไม่ขึ้น)
