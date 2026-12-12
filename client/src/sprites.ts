
// ท่ายืน/ท่าเดินไม่ต้องมีครบ 8 ทิศ: ทิศที่ไม่มีใช้ภาพของทิศฝั่งตรงข้าม (ซ้าย↔ขวา) กลับซ้าย-ขวา
// (ภาพนิ่ง base ยังมีครบ 8 ทิศ ไม่ต้องกลับ)
export const MIRROR: Record<string, string> = {
  west: "east", east: "west",
  "south-west": "south-east", "south-east": "south-west",
  "north-west": "north-east", "north-east": "north-west",
};

/** ทิศนี้ใช้เฟรมของทิศไหน และต้องกลับซ้าย-ขวาไหม (null = ไม่มีท่านี้ในทิศนี้) */
export function animSource(available: readonly string[], dir: string): { dir: string; flip: boolean } | null {
  if (available.includes(dir)) return { dir, flip: false };
  const m = MIRROR[dir];
  return m && available.includes(m) ? { dir: m, flip: true } : null;
}

// ท่ายืน (idle): เฟรม 64×64 ตัวละครเลื่อน +8px จากภาพ base 48×48 (เท้าบรรทัด 53)
// ได้ทิศใหม่มา: วางไฟล์ที่ sprites/base-<เพศ>/idle-<ทิศ>/0..8.png แล้วเพิ่มทิศในลิสต์ของเพศนั้น
export const IDLE_DIRS: Record<string, readonly string[]> = {
  male: ["south", "south-west", "west", "north-east", "north"],
  female: ["south", "south-west", "west", "north-east", "north"],
};
export const idleDirs = (gender: string) => IDLE_DIRS[gender] ?? [];
export const IDLE_FRAMES = 9;
/** จำนวนเฟรมท่ายืนต่อทิศ (ไม่ระบุ = IDLE_FRAMES) · ชายทุกทิศ 9 · หญิง: ใต้ 9, ทิศอื่น 11 (ชีตหญิงทำมาแบบนี้) */
export const IDLE_COUNT: Record<string, Record<string, number>> = {
  female: { south: 9, "south-west": 11, west: 11, "north-east": 11, north: 11 },
};
export const idleFrames = (gender: string, dir: string) => IDLE_COUNT[gender]?.[dir] ?? IDLE_FRAMES;
export const IDLE_FPS = 5; // 200ms ต่อเฟรม ตามไฟล์ต้นฉบับ
export const IDLE_OFFSET = 8;

export const idleFrameUrl = (gender: string, dir: string, i: number) => `sprites/base-${gender}/idle-${dir}/${i}.png`;

// ได้ทิศใหม่มา: วางไฟล์ที่ sprites/base-<เพศ>/walk-<ทิศ>/0..N.png แล้วเพิ่ม ทิศ: จำนวนเฟรม ของเพศนั้น
// ทิศที่ยังไม่มีเลย ใช้ท่าเดินที่สร้างด้วยโค้ด (walkgen.ts) · ทุกทิศใช้ความเร็วเฟรมเท่ากัน (WALK_FRAME_MS) วนตามจำนวนเฟรมของตัวเอง
export const WALK_ANIMS: Record<string, Record<string, number>> = {
  male: { south: 9, "south-east": 11, east: 11, "north-east": 11, north: 11 },
  female: { south: 9, "south-east": 11, east: 11, "north-east": 11, north: 11 },
};
export const walkDirs = (gender: string) => Object.keys(WALK_ANIMS[gender] ?? {});
export const WALK_PAD = 8; // ระยะจากขอบภาพ 64 ถึงภาพยืน 48
export const walkFrameUrl = (gender: string, dir: string, i: number) => `sprites/base-${gender}/walk-${dir}/${i}.png`;

// hit = เฟรมที่หมัดโดน (นับจาก 1) → เอฟเฟกต์/ตัวเลข/มอนโดนตีขึ้นตอนนี้ · ทิศฝั่งตรงข้ามที่ไม่มีใช้ภาพนี้กลับด้าน
// south = ท่าถีบ (teep) แทนต่อย: folder ภาพ teep-<ทิศ>
// ทิศที่ไม่มี south/north ยืมท่าทแยง (GameScene.punchAnim)
export interface PunchAnim { frames: number; hit: number; frameMs?: number; folder?: string }
export const PUNCH_ANIMS: Record<string, Record<string, PunchAnim>> = {
  male: {
    east: { frames: 11, hit: 7 }, "south-east": { frames: 13, hit: 8 }, "north-east": { frames: 13, hit: 8 },
    south: { frames: 13, hit: 10, folder: "teep" },
  },
  // หญิง: ท่าต่อยปกติ 4 ทิศ (ใต้ = ต่อยตรง ไม่มีท่าถีบ) · hit = เฟรมที่ตัวยื่นไปด้านหน้ามากสุด (วัดจากพิกเซลโดย tools/build_female_base.py)
  female: {
    east: { frames: 11, hit: 9 }, "south-east": { frames: 11, hit: 7 }, "north-east": { frames: 11, hit: 9 },
    south: { frames: 9, hit: 7 },
  },
};
// ไม่ระบุ frameMs: ทั้งท่าใช้เวลาเท่าท่าต่อยด้วยโค้ดเดิม (ง้าง 80 + ต่อย 55 + กลับ 120 ms) เวลาต่อเฟรม = PUNCH_MS / จำนวนเฟรม
// skill1 = หมัดรัว (flurry) · skill2 = หมัดทอง (golden_fist) · hit = เฟรมที่หมัดโดน (นับจาก 1) · frameMs = เวลาต่อเฟรม
export const SKILL_ANIMS: Record<"skill1" | "skill2", Record<string, Record<string, PunchAnim>>> = {
  skill1: { male: { east: { frames: 9, hit: 6, frameMs: 70, folder: "skill-flurry" } }, female: { east: { frames: 9, hit: 7, frameMs: 70, folder: "skill-flurry" } } },
  skill2: { male: { east: { frames: 13, hit: 13, frameMs: 60, folder: "skill-golden" } }, female: { east: { frames: 9, hit: 9, frameMs: 85, folder: "skill-golden" } } },   // หญิง 9 เฟรม × 85ms ≈ ชาย 13 × 60ms
};
export const skillAnimFrameUrl = (kind: "skill1" | "skill2") => (gender: string, dir: string, i: number) => `sprites/base-${gender}/${SKILL_ANIMS[kind][gender][dir].folder}-${dir}/${i}.png`;
export const PUNCH_MS = 255;
export const punchFrameMs = (p: PunchAnim) => p.frameMs ?? PUNCH_MS / p.frames;
export const punchDirs = (gender: string) => Object.keys(PUNCH_ANIMS[gender] ?? {});
export const punchFrameUrl = (gender: string, dir: string, i: number) =>
  `sprites/base-${gender}/${PUNCH_ANIMS[gender][dir].folder ?? "punch"}-${dir}/${i}.png`;

export const PICKUP_ANIMS: Record<string, Record<string, { frames: number; hand: [number, number] }>> = {
  male: {
    south: { frames: 9, hand: [32, 49] }, "south-east": { frames: 11, hand: [28, 49] }, east: { frames: 11, hand: [40, 49] },
    "north-east": { frames: 11, hand: [27, 49] }, north: { frames: 11, hand: [25, 49] },
  },
  // หญิง: ไม่มีท่าทิศเหนือ (ใช้ท่าของทิศใกล้เคียงตาม animSource/ค่าเดิมของเกม) · hand วัดจากพิกเซลของเฟรมที่มือถึงพื้น
  female: {
    south: { frames: 9, hand: [28, 49] }, "south-east": { frames: 11, hand: [42, 49] }, east: { frames: 11, hand: [45, 49] },
    "north-east": { frames: 11, hand: [27, 49] },
  },
};
export const pickupDirs = (gender: string) => Object.keys(PICKUP_ANIMS[gender] ?? {});
export const pickupFrameUrl = (gender: string, dir: string, i: number) => `sprites/base-${gender}/pickup-${dir}/${i}.png`;

// ทิศเหนือ 3 ทิศใช้ท่าโดนตีด้วยโค้ด (GameScene HURT_STEPS) · ทุกทิศอมแดงตอนเริ่มท่า (HURT_RED)
export const HURT_ANIMS: Record<string, Record<string, { frames: number }>> = {
  male: { south: { frames: 9 }, "south-east": { frames: 11 }, east: { frames: 11 } },
  female: { south: { frames: 9 }, "south-east": { frames: 11 }, east: { frames: 11 }, "north-east": { frames: 11 } },
};
export const HURT_FRAME_MS = 60;
export const hurtDirs = (gender: string) => Object.keys(HURT_ANIMS[gender] ?? {});
export const hurtFrameUrl = (gender: string, dir: string, i: number) => `sprites/base-${gender}/hurt-${dir}/${i}.png`;
