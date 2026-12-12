// สไปรต์ 3 ร่างของบอสถ้ำกระจกมายา (mirror_boss) — ปรับค่าได้ที่นี่ที่เดียว
//   ร่าง 1 mirror_boss  : ยืน/เดิน/ตี(ทุบค้อน)/โดนตี/ตาย ครบ
//   ร่าง 2 mirror_boss2 : เดิน/ตี(ฟาดกรงเล็บ)/โดนตี/ตาย — ไม่มีท่ายืน (ใช้เฟรมแรกของท่าเดิน + ขยับขึ้นลงด้วยโค้ด)
//   ร่าง 3 mirror_boss3 : เดิน/โดนตี/ตาย — **ไม่มีท่าตี/ท่ายืน**
export interface BossFormSprite {
  /** โฟลเดอร์ sprites/monsters/<sheet> */
  sheet: string;
  /** สเกลภาพ (ดีโมใช้ร่างสามใหญ่กว่า 1.175 เท่า แต่เกมห้ามขยาย pixel art ด้วยอัตราส่วนไม่ลงตัว จึงตั้ง 1 ไว้ — แก้ได้ถ้าผู้ใช้ต้องการ) */
  scale: number;
  /**
   * ท่าที่ใช้เป็น "ท่าตีตอนร่ายสกิล" (ยืดเฟรมก่อนโดนให้พอดีเวลาเตือน)
   * "attack" = ท่าตีจริง · "hit" = ภาพชั่วคราว (ร่างสามไม่มีท่าตี ยืมท่า "โดนตี" ที่กรงเล็บเหวี่ยงแทน — จุดสลับ: เปลี่ยนเป็น "attack" เมื่อได้ภาพจริง)
   */
  attackAnim: "attack" | "hit";
  /** เฟรมที่ฟาดโดน (นับจาก 0) ตรงกับจังหวะ hits[0].at ของ server · ไม่ใส่ = กลางท่า */
  impactFrame: number;
}

// ขนาดตัวปานกลาง (scale 1 · ผู้ใช้สั่ง 2026-10-21 พร้อมลานใหม่ 48×32 · เดิม 2)
export const BOSS_FORMS: BossFormSprite[] = [
  { sheet: "mirror_boss", scale: 1, attackAnim: "attack", impactFrame: 6 },
  { sheet: "mirror_boss2", scale: 1, attackAnim: "attack", impactFrame: 6 },
  { sheet: "mirror_boss3", scale: 1, attackAnim: "hit", impactFrame: 3 },   // ภาพชั่วคราว: ท่า "hit" แทนท่าตี
];

export const BOSS_MOB = "mirror_boss";
/** บอสเจ้าพยัคฆ์ยันต์ทอง (ดันเจี้ยนหินสี 4 ระดับ ใช้ภาพเดียวกัน) · ร่างเดียว · sheet 168×168 จาก tools/slice_tiger_boss.py · สเกล 2 (จำนวนเต็ม) */
export const TIGER_FORMS: BossFormSprite[] = [{ sheet: "tiger_boss", scale: 2, attackAnim: "attack", impactFrame: 4 }];
/** ปู่ร้อยพระ (4 ระดับภาพเดียวกัน) · sheet 168×168 จาก tools/slice_puroi_boss.py · สเกล 2 เท่าบอสเสือ (แพ็กให้ 1.6 แต่เกมห้ามขยาย pixel art อัตราส่วนไม่ลงตัว) · ท่าสกิลเลือกผ่าน setAttackAnim (client/src/bossFx/puroiSkills.ts) */
export const PUROI_FORMS: BossFormSprite[] = [{ sheet: "puroi_boss", scale: 2, attackAnim: "attack", impactFrame: 6 }];
/** พญาชาละวัน (4 ระดับภาพเดียวกัน) · sheet 172×172 จาก tools/slice_chalawan_boss.py · สเกล 2 (ขนาดเทียบลานตามภาพตัวอย่างในแพ็ก) · เดินแยกทิศ walk@<ทิศ> · ท่าสกิลผ่าน setAttackAnim (client/src/bossFx/chalawanSkills.ts) */
export const CHALAWAN_FORMS: BossFormSprite[] = [{ sheet: "chalawan_boss", scale: 2, attackAnim: "attack", impactFrame: 6 }];
/** พญามกรบัว 2 ร่าง (4 ระดับภาพเดียวกัน) · ร่าง 1 ช่อง 168 / ร่าง 2 ช่อง 180 จาก tools/import_anodat.py · วาด 2 เท่าแบบ nearest (สเปกแพ็ก) · ไม่มีเงา · ท่าสกิลผ่าน setAttackAnim (client/src/bossFx/makaraSkills.ts) */
export const MAKARA_FORMS: BossFormSprite[] = [{ sheet: "makara_f1", scale: 2, attackAnim: "attack", impactFrame: 5 }, { sheet: "makara_f2", scale: 2, attackAnim: "attack", impactFrame: 4 }];
/** ชนิดมอน → ภาพร่างบอส (มอนที่อยู่ในนี้ = บอสระบบสกิล bossFx) */
/** บอสโลก 3 ตัว (shared/worldBoss.ts) · ร่างเดียว · ท่าสกิลแถว r1..r6 เลือกผ่าน setAttackAnim (client/src/bossFx/wbSkills.ts) · ขยาย 2 เท่าแบบลงตัว */
export const WB_FORMS: Record<string, BossFormSprite[]> = {
  wb_elephant: [{ sheet: "wb-elephant", scale: 2, attackAnim: "attack", impactFrame: 5 }],
  wb_naga: [{ sheet: "wb-naga", scale: 2, attackAnim: "attack", impactFrame: 5 }],
  wb_demon: [{ sheet: "wb-demon", scale: 2, attackAnim: "attack", impactFrame: 5 }],
};
export const BOSS_VIS: Record<string, BossFormSprite[]> = {
  [BOSS_MOB]: BOSS_FORMS,
  ...Object.fromEntries(["easy", "normal", "hard"].map((k) => [`mirror_boss_${k}`, BOSS_FORMS])),   // ถ้ำกระจกมายาระดับง่าย/ปกติ/ยาก (ภาพเดียวกับบอสเดิม)
  ...WB_FORMS,
  ...Object.fromEntries(["easy", "normal", "hard", "hell"].map((k) => [`tiger_boss_${k}`, TIGER_FORMS])),
  ...Object.fromEntries(["easy", "normal", "hard", "hell"].map((k) => [`puroi_boss_${k}`, PUROI_FORMS])),
  ...Object.fromEntries(["easy", "normal", "hard", "hell"].map((k) => [`chalawan_boss_${k}`, CHALAWAN_FORMS])),
  ...Object.fromEntries(["easy", "normal", "hard", "hell"].map((k) => [`makara_boss_${k}`, MAKARA_FORMS])),
};
export const isBossVis = (mob: string | null | undefined): boolean => !!mob && !!BOSS_VIS[mob];
export const bossForm = (i: number, mob: string | null | undefined = BOSS_MOB): BossFormSprite => { const fs = BOSS_VIS[mob ?? ""] ?? BOSS_FORMS; return fs[Math.max(0, Math.min(fs.length - 1, i))]; };
