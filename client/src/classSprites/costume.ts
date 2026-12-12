// สกินชุดครุฑ (ร้านทอง · ผู้ใช้สั่ง 2026-10-22): ดาบคู่ชายที่ใส่ชุด ใช้แผ่น sprites/class/garuda/sheet.png แทนแผ่นดาบคู่
// แผ่นครุฑเป็นรูปแบบเดียวกับแผ่นดาบคู่ (ช่อง 64 px · 11 คอลัมน์ · เท้าแถว 53 · หัวแถว 10 วัดจากท่ายืนแล้ว) แต่ลำดับแถวต่างกัน
// → สร้างข้อมูลอาชีพ "twinblade_garuda" ตอนโหลด class_anims.json จากข้อมูลดาบคู่ + ตารางแถวด้านล่าง
//   (ไม่เขียนลง class_anims.json เพราะไฟล์นั้น tools/build_class_sprites.py สร้างทับทุกครั้ง)
// ตารางแถวจาก GarudaFX.ANIMS ในแพ็กของผู้ใช้ (garuda_phaser_fx.zip) · จำนวนเฟรมจาก garuda_fx_data.json frameCounts
import type { AnimLeaf, ClassAnimsFile, ClassCfg, ClassKey } from "./types";

export const GARUDA_KEY = "twinblade_garuda" as const;
const SHEET = "sprites/class/garuda/sheet.png";
type Rows = Record<string, [row: number, frames: number]>;
const S5 = (s: number, se: number, e: number, ne: number, n: number, f: [number, number, number, number, number]): Rows =>
  ({ south: [s, f[0]], "south-east": [se, f[1]], east: [e, f[2]], "north-east": [ne, f[3]], north: [n, f[4]] });
const S4 = (s: number, se: number, e: number, ne: number, f: [number, number, number, number]): Rows =>
  ({ south: [s, f[0]], "south-east": [se, f[1]], east: [e, f[2]], "north-east": [ne, f[3]] });
const IDLE = S5(48, 49, 50, 51, 52, [9, 11, 11, 11, 11]);
const ROWS: Record<string, Rows> = {
  idle: IDLE,
  walk: S5(24, 25, 26, 27, 28, [9, 11, 11, 11, 11]),
  combo1: S4(1, 2, 3, 4, [9, 11, 11, 11]),        // ฟันเสยขึ้น
  combo2: S4(30, 31, 32, 33, [9, 11, 11, 11]),    // ฟันเฉียงลง
  combo3: S4(35, 36, 37, 38, [9, 11, 11, 11]),    // ฟันแนวนอน
  combo4: S4(56, 57, 58, 59, [9, 11, 11, 11]),    // ฟันไขว้สองดาบ
  skill_a1: { east: [19, 9] },                    // แทงต่ำสองดาบ
  skill_a2: { east: [23, 9] },                    // หมุนฟัน
  skill_a3: { east: [58, 11] },                   // ฟันไขว้ (ทิศตะวันออก)
  skill_buff: { east: [58, 11] },
  dash: { east: [53, 9] },                        // พุ่งต่ำ
  hurt: IDLE, pickup: IDLE,                       // แพ็กไม่มีท่าโดนตี/ก้มเก็บ = ใช้ท่ายืน
};

/** ข้อมูลอาชีพของชุดครุฑ: ค่าจังหวะ/คอมโบ/เหตุการณ์เหมือนดาบคู่ เปลี่ยนแค่แผ่นและแถว · ไม่มีข้อมูลดาบคู่ = null */
export function garudaCfg(base: ClassCfg): ClassCfg {
  const anims: ClassCfg["anims"] = {};
  for (const [anim, dirs] of Object.entries(ROWS)) {
    const src = base.anims[anim] ?? base.anims.idle ?? {};
    anims[anim] = {};
    for (const [dir, [row, frames]] of Object.entries(dirs)) {
      const like: AnimLeaf | undefined = src[dir] ?? src.east ?? Object.values(src)[0];
      anims[anim][dir] = { anim, row, frames, frameMs: like?.frameMs ?? 100, loop: like?.loop ?? (anim === "idle" || anim === "walk"), events: like?.events ?? {}, holds: {}, move: null };
    }
  }
  return { ...base, art: "garuda", rows: 64, sheet: SHEET, foot: 53, head: 10, reuse: {}, anims };
}

// สกินชุดพระ (ร้านทอง · ผู้ใช้สั่ง 2026-10-29): ฤๅษีทุกเพศที่ใส่ชุด ใช้แผ่น sprites/class/monk/sheet.png (Downloads/พระคอสตูม.zip)
// แผ่นมีท่าตีชุดเดียว (ตบฝ่ามือ แถว 6–10) = ใช้ทั้ง 3 คอมโบ · จังหวะ/เหตุการณ์ของท่าเหมือนฤๅษีชาย
export const MONK_KEY = "mage_monk" as const;
const MONK_SHEET = "sprites/class/monk/sheet.png";
const MONK_SLAM = S5(6, 7, 8, 9, 10, [9, 11, 11, 11, 11]);
const MONK_IDLE = S5(11, 12, 13, 14, 15, [9, 11, 11, 11, 11]);
const MONK_ROWS: Record<string, Rows> = {
  idle: MONK_IDLE,
  walk: S5(16, 17, 18, 19, 20, [9, 11, 11, 11, 11]),
  pickup: S5(21, 22, 23, 24, 25, [9, 11, 11, 11, 11]),
  hurt: S5(32, 33, 34, 35, 36, [9, 11, 11, 11, 11]),
  combo1: MONK_SLAM, combo2: MONK_SLAM, combo3: MONK_SLAM,
  skill_a3: { east: [4, 9] },        // ผลักฝ่ามือ
  skill_buff: { east: [26, 9] },     // พนมมือร่ายบัฟ
  dash: { south: [37, 9] },
};

/** ข้อมูลอาชีพของชุดพระ: จังหวะ/คอมโบ/เหตุการณ์เหมือนฤๅษีชาย เปลี่ยนแผ่นและแถว · ท่าที่แผ่นไม่มี (skill_a1/a2) ใช้ reuse เดิมของฤๅษี */
export function monkCfg(base: ClassCfg): ClassCfg {
  const anims: ClassCfg["anims"] = {};
  for (const [anim, dirs] of Object.entries(MONK_ROWS)) {
    const src = base.anims[anim] ?? base.anims.idle ?? {};
    anims[anim] = {};
    for (const [dir, [row, frames]] of Object.entries(dirs)) {
      const like: AnimLeaf | undefined = src[dir] ?? src["north-east"] ?? src.east ?? Object.values(src)[0];
      anims[anim][dir] = { anim, row, frames, frameMs: like?.frameMs ?? 100, loop: like?.loop ?? (anim === "idle" || anim === "walk"), events: like?.events ?? {}, holds: {}, move: null };
    }
  }
  return { ...base, art: "monk", cell: 64, columns: 11, rows: 39, sheet: MONK_SHEET, foot: 53, head: 10, anims };
}

// คอสตูมนายจันทร์หนวดเขี้ยว (ร้านทอง 500 ทอง · ผู้ใช้สั่ง 2026-11-08 · แพ็ก costume_dual_sword_bangrachan · ต้นฉบับ art/costume/bangrachan/)
// ดาบคู่ทุกเพศที่ใส่ชุด ใช้แผ่น sprites/class/bangrachan/sheet.png (ช่อง 64 · 11 คอลัมน์ · 73 แถว · เท้าแถว 53 · หัวแถว 10)
// แถว 0–63 ตรงกับแผ่นต้นแบบดาบคู่ (ผังเดียวกับชุดครุฑ) · แถว 64–72 ท่าสกิลเสริม (vfx/bangPoses.ts) · จำนวนเฟรมจาก costume_dual_sword_bangrachan.json
export const BANG_KEY = "twinblade_bangrachan" as const;
const BANG_SHEET = "sprites/class/bangrachan/sheet.png";
const BANG_IDLE = S5(48, 49, 50, 51, 52, [9, 9, 9, 9, 9]);
const BANG_ROWS: Record<string, Rows> = {
  idle: BANG_IDLE,
  walk: S5(24, 25, 26, 27, 28, [9, 9, 9, 9, 9]),
  combo1: S4(1, 2, 3, 4, [9, 9, 9, 7]),         // ฟันเสยขึ้น
  combo2: S4(30, 31, 32, 33, [9, 9, 9, 9]),     // ฟันเฉียงลง
  combo3: S4(35, 36, 37, 38, [9, 9, 9, 9]),     // ฟันแนวนอน
  combo4: S4(56, 57, 58, 59, [9, 9, 9, 9]),     // ฟันไขว้สองดาบ (แพ็ก: ชั่วคราวเป็นท่าฟันแนวนอน)
  hurt: S5(10, 11, 12, 13, 14, [9, 9, 9, 9, 9]),
  pickup: S5(39, 40, 41, 42, 43, [9, 9, 9, 9, 9]),
  skill_a1: { east: [19, 9] },                  // แทงต่ำสองดาบ
  skill_a2: { east: [23, 9] },                  // หมุนฟัน
  skill_a3: { east: [71, 9] },                  // ปิดท่าฟัน X ใหญ่
  skill_buff: { east: [72, 7] },                // ไหว้พนมมือ (เฟรม 0–6: ยกมือพนม → ก้มไหว้)
  dash: { east: [53, 9] },                      // พุ่งต่ำ
};

/** ข้อมูลอาชีพของคอสตูมนายจันทร์: จังหวะ/คอมโบ/เหตุการณ์เหมือนดาบคู่ชาย เปลี่ยนแผ่นและแถว */
export function bangCfg(base: ClassCfg): ClassCfg {
  const anims: ClassCfg["anims"] = {};
  for (const [anim, dirs] of Object.entries(BANG_ROWS)) {
    const src = base.anims[anim] ?? base.anims.idle ?? {};
    anims[anim] = {};
    for (const [dir, [row, frames]] of Object.entries(dirs)) {
      const like: AnimLeaf | undefined = src[dir] ?? src["north-east"] ?? src.east ?? Object.values(src)[0];
      const events: Record<string, string> = {};   // เฟรมเกิดผลตามสัดส่วนจำนวนเฟรมจริง (แผ่นต้นแบบบางแถวมี 11 เฟรม)
      for (const [k, e] of Object.entries(like?.events ?? {})) events[String(Math.max(1, Math.min(frames, Math.round((Number(k) * frames) / Math.max(1, like?.frames ?? frames)))))] = e;
      anims[anim][dir] = { anim, row, frames, frameMs: anim === "skill_buff" ? 120 : like?.frameMs ?? 100, loop: like?.loop ?? (anim === "idle" || anim === "walk"), events, holds: {}, move: null };
    }
  }
  return { ...base, art: "bangrachan", cell: 64, columns: 11, rows: 73, sheet: BANG_SHEET, foot: 53, head: 10, reuse: {}, anims };
}

// คอสตูมพระนเรศวร (ร้านทอง 500 ทอง · ผู้ใช้สั่ง 2026-11-08 · แพ็ก costume_gunner_royal · ต้นฉบับ art/costume/royal/)
// นักปืนทุกเพศที่ใส่ชุด ใช้แผ่น sprites/class/royal/sheet.png (ช่อง 68 · 11 คอลัมน์ · 58 แถว · เท้าแถว 55 · หัวแถว 12 เท่านักปืน)
// แถวตามแผ่นต้นแบบนักปืน (ลำดับต่างจากแผ่นนักปืนในเกม) · ทุกแถว 9 เฟรม · ท่าสกิลในเอฟเฟกต์ = vfx/royalPoses.ts
// แพ็กข้อ 0: ใส่คอสตูมแล้วโจมตีปกติมีท่าเดียว = ยิงจากสะโพก (แถว 19–22) ทุกครั้งที่กด
export const ROYAL_KEY = "gun_royal" as const;
const ROYAL_SHEET = "sprites/class/royal/sheet.png";
const N9 = [9, 9, 9, 9, 9] as [number, number, number, number, number];
const ROYAL_ROWS: Record<string, Rows> = {
  idle: S5(14, 15, 16, 17, 18, N9),
  walk: S5(43, 44, 45, 46, 47, N9),
  hurt: S5(1, 2, 3, 4, 5, N9),
  pickup: S5(29, 30, 31, 32, 33, N9),
  combo1: S4(19, 20, 21, 22, [9, 9, 9, 9]),     // ยิงจากสะโพก (ท่าเดียวของคอสตูม)
  skill_a2: { east: [26, 9] },                  // ยิงชาร์จหนัก
  skill_a3: { east: [25, 9] },                  // ยิงกวาดจากสะโพก
  skill_buff: { east: [6, 9] },                 // บรรจุกระสุน
  dash: { east: [27, 9] },
};

/** ข้อมูลอาชีพของคอสตูมพระนเรศวร: จังหวะ/เหตุการณ์เหมือนนักปืนชาย เปลี่ยนแผ่น/แถว · คอมโบเหลือท่าเดียว */
export function royalCfg(base: ClassCfg): ClassCfg {
  const anims: ClassCfg["anims"] = {};
  for (const [anim, dirs] of Object.entries(ROYAL_ROWS)) {
    const src = base.anims[anim] ?? base.anims.idle ?? {};
    anims[anim] = {};
    for (const [dir, [row, frames]] of Object.entries(dirs)) {
      const like: AnimLeaf | undefined = src[dir] ?? src["north-east"] ?? src.east ?? Object.values(src)[0];
      const events: Record<string, string> = {};   // เฟรมเกิดผลตามสัดส่วนจำนวนเฟรมจริง (แผ่นนักปืนในเกมบางแถวมี 11 เฟรม)
      for (const [k, e] of Object.entries(like?.events ?? {})) events[String(Math.max(1, Math.min(frames, Math.round((Number(k) * frames) / Math.max(1, like?.frames ?? frames)))))] = e;
      anims[anim][dir] = { anim, row, frames, frameMs: like?.frameMs ?? 100, loop: like?.loop ?? (anim === "idle" || anim === "walk"), events, holds: {}, move: null };
    }
  }
  return { ...base, art: "royal", cell: 68, columns: 11, rows: 58, sheet: ROYAL_SHEET, foot: 55, head: 12, combos: ["combo1"], comboRules: { meleeOnly: [], farRepeat: null }, anims };
}

// คอสตูมนักมวยโบราณ (ร้านทอง 500 ทอง · ผู้ใช้สั่ง 2026-11-08 · แพ็ก costume_muay_boran · ต้นฉบับ art/costume/boran/)
// นักมวยทุกเพศที่ใส่ชุด ใช้แผ่น sprites/class/boran/sheet.png (ช่อง 64 · 11 คอลัมน์ · 65 แถว · เท้าแถว 54 · หัวแถว 9)
// แถว 0–59 ตามแผ่นต้นแบบนักมวย (ลำดับต่างจากแผ่นนักมวยในเกม) · ทุกแถว 9 เฟรม · แถว 60–64 ต่อย N / เก็บของ N SW W NW · ท่าสกิล = vfx/boranPoses.ts
// แพ็กข้อ 0: ใส่คอสตูมแล้วโจมตีปกติมีท่าเดียว = ต่อย jab-cross (S 24 · SE 25 · E 26 · NE 27 · N 60)
export const BORAN_KEY = "muay_boran" as const;
const BORAN_SHEET = "sprites/class/boran/sheet.png";
const BORAN_ROWS: Record<string, Rows> = {
  idle: S5(30, 31, 32, 33, 34, N9),
  walk: S5(18, 43, 48, 29, 28, N9),
  hurt: S4(39, 11, 12, 35, [9, 9, 9, 9]),         // ไม่มีท่าโดนตีทิศ N (ต้นแบบก็ไม่มี) = ใช้กติกาเดิม
  pickup: S5(23, 41, 45, 15, 61, N9),
  combo1: S5(24, 25, 26, 27, 60, N9),             // ต่อย (ท่าเดียวของคอสตูม)
  skill_a1: { east: [3, 9] },                     // หมัดตรง
  skill_a2: { east: [42, 9] },                    // หมัดยักษ์
  skill_a3: { east: [21, 9] },                    // เข่าลอย
  skill_flurry: { east: [38, 9] },                // หมัดรัว
  skill_buff: { east: [13, 9] },                  // ไหว้พนมมือ
  dash: { east: [47, 9] },
};

/** ข้อมูลอาชีพของคอสตูมนักมวยโบราณ: จังหวะ/เหตุการณ์เหมือนนักมวยชาย เปลี่ยนแผ่น/แถว · คอมโบเหลือท่าเดียว */
export function boranCfg(base: ClassCfg): ClassCfg {
  const anims: ClassCfg["anims"] = {};
  for (const [anim, dirs] of Object.entries(BORAN_ROWS)) {
    const src = base.anims[anim] ?? base.anims.idle ?? {};
    anims[anim] = {};
    for (const [dir, [row, frames]] of Object.entries(dirs)) {
      const like: AnimLeaf | undefined = src[dir] ?? src["north-east"] ?? src.east ?? Object.values(src)[0];
      const events: Record<string, string> = {};   // เฟรมเกิดผลตามสัดส่วนจำนวนเฟรมจริง
      for (const [k, e] of Object.entries(like?.events ?? {})) events[String(Math.max(1, Math.min(frames, Math.round((Number(k) * frames) / Math.max(1, like?.frames ?? frames)))))] = e;
      anims[anim][dir] = { anim, row, frames, frameMs: like?.frameMs ?? 100, loop: like?.loop ?? (anim === "idle" || anim === "walk"), events, holds: {}, move: null };
    }
  }
  return { ...base, art: "boran", cell: 64, columns: 11, rows: 65, sheet: BORAN_SHEET, foot: 54, head: 9, combos: ["combo1"], comboRules: { meleeOnly: [], farRepeat: null }, reuse: {}, anims };
}

/** เติมสกินชุดลงข้อมูลที่โหลดมา (ไม่มีอาชีพฐาน = ไม่เติม) */
export function addCostumes(file: ClassAnimsFile): void {
  const base = file.classes.twinblade;
  if (base && !file.classes[GARUDA_KEY]) file.classes[GARUDA_KEY] = garudaCfg(base);
  const mage = file.classes.mage;
  if (mage && !file.classes[MONK_KEY]) file.classes[MONK_KEY] = monkCfg(mage);
  if (base && !file.classes[BANG_KEY]) file.classes[BANG_KEY] = bangCfg(base);
  const gun = file.classes.gun;
  if (gun && !file.classes[ROYAL_KEY]) file.classes[ROYAL_KEY] = royalCfg(gun);
  const muay = file.classes.muay;
  if (muay && !file.classes[BORAN_KEY]) file.classes[BORAN_KEY] = boranCfg(muay);
}

/** คีย์แผ่นที่ใช้จริง: ดาบคู่ชาย + ชุดครุฑ = twinblade_garuda · ฤๅษี (ชาย/หญิง) + ชุดพระ = mage_monk · อื่น ๆ = เดิม */
export const costumeKey = (cls: ClassKey, costume: string | null | undefined): ClassKey =>
  cls === "twinblade" && costume === "garuda" ? GARUDA_KEY : (cls === "mage" || cls === "mage_f") && costume === "monk" ? MONK_KEY : (cls === "twinblade" || cls === "twinblade_f") && costume === "bangrachan" ? BANG_KEY : (cls === "gun" || cls === "gun_f") && costume === "royal" ? ROYAL_KEY : (cls === "muay" || cls === "muay_f") && costume === "boran" ? BORAN_KEY : cls;
/** อาชีพฐานของคีย์ (ชุดครุฑ = ดาบคู่ · ชุดพระ = ฤๅษีชาย) ใช้กับการเทียบอาชีพในเอฟเฟกต์สกิล */
export const baseClassKey = (k: string): string => (k === GARUDA_KEY || k === BANG_KEY ? "twinblade" : k === MONK_KEY ? "mage" : k === ROYAL_KEY ? "gun" : k === BORAN_KEY ? "muay" : k);
/** แผ่นของสกินชุด (ใช้สีผม/ตาของชุดเอง ไม่เปลี่ยนสี) */
export const isCostumeKey = (k: string): boolean => k === GARUDA_KEY || k === MONK_KEY || k === BANG_KEY || k === ROYAL_KEY || k === BORAN_KEY;
