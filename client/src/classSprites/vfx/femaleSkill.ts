// ตัวละครหญิง: ตารางท่า/จุดอ้างอิงของเอฟเฟกต์สกิล (คลาสเอฟเฟกต์ตัวเดียวกับชาย เปลี่ยนเฉพาะท่าตัวละคร + จุดปากกระบอก/มือ/ไม้เท้า)
// ข้อมูลตัวเลขมาจากแพ็กสกิลหญิง (femaleSkillData.ts สร้างอัตโนมัติ) · rXfY = แถว X เฟรม Y ของชีตหญิง · ใช้เมื่อ opts.female = true
import { F_DATA } from "./femaleSkillData";

type Seq = readonly (readonly [number, string])[];
/** ลำดับท่าตามเวลา: [[หมดเวลา, ท่า], ...] หลังจากนั้นกลับท่ายืน */
export const seqKey = (q: Seq | undefined, t: number): string => { if (q) for (const e of q) if (t < e[0]) return e[1]; return "IDLE"; };
const win = (t: number, L: Seq): string => seqKey(L, t);

export const F_GUN1 = F_DATA.gun.v1, F_GUN2 = F_DATA.gun.v2;
export const F_HM = F_DATA.hermit.HM as Record<string, readonly [number, number]>;
export const F_HP = F_DATA.hermit.HP as Record<string, readonly [number, number]>;
export const F_HEAD = F_DATA.hermit.HEAD;

/** ฤๅษีหญิง V1 (น้ำทิพย์/ลูกแก้ว/ฟาดแสง): ช่วงเวลาเท่าของชาย */
export function hermit1Key(skill: string, t: number): string {
  if (skill === "smite") return win(t, [[0.65, "r26f3"], [1.3, "r26f4"], [1.55, "r32f5"], [2.05, "r32f6"], [2.6, "r32f7"], [3.1, "r32f8"]]);
  if (skill === "orb") return win(t, [[0.5, "r12f1"], [0.95, "r12f5"], [1.95, "r12f6"], [2.3, "r12f5"], [2.55, "r12f7"], [2.8, "r12f8"]]);
  if (skill === "heal") return win(t, [[0.45, "r13f1"], [0.9, "r13f2"], [1.3, "r13f3"], [1.9, "r13f4"], [2.5, "r13f5"], [2.75, "r13f6"], [3.0, "r13f7"]]);
  return "IDLE";
}
/** ฤๅษีหญิง V2: orb=r12 · bloom=r26 · storm=r6 · aura=r14 */
export function hermit2Key(s: string, t: number): string {
  if (s === "orb") return win(t, [[0.08, "r12f1"], [0.22, "r12f5"], [0.5, "r12f6"], [0.7, "r12f7"], [0.9, "r12f8"]]);
  if (s === "bloom") return win(t, [[0.08, "r26f1"], [0.4, "r26f3"], [0.9, "r26f4"], [1.15, "r26f7"], [1.4, "r26f8"]]);
  if (s === "storm") { if (t < 0.1) return "r6f1"; if (t < 1.25) return "r6f" + (2 + Math.floor((t - 0.1) / 0.085) % 5); return win(t, [[1.4, "r6f7"], [1.75, "r6f8"]]); }
  if (s === "aura") return win(t, [[0.1, "r14f3"], [0.2, "r14f5"], [0.3, "r14f6"], [0.4, "r14f7"]]);
  return "IDLE";
}

/** ดาบคู่หญิง: ท่าเป็นแถว/เฟรมในตารางแผ่น (แถวของแผ่น = AR[แถวต้นฉบับ]) · [เริ่ม, แถวต้นฉบับ, เฟรม] */
const DUAL_POSE: Record<string, { end: number; w: [number, number, number][]; cyc?: { t0: number; t1: number; dt: number; f: [number, number][] } }> = {
  sky: { end: 1.5, w: [[0, 16, 1], [0.11, 16, 2], [0.22, 16, 3], [0.62, 3, 3], [0.82, 16, 6], [1.02, 16, 7], [1.25, 16, 8]] },
  rush: { end: 1.75, w: [[0, 34, 1], [0.2, 34, 2], [1.3, 3, 4], [1.42, 3, 5], [1.55, 3, 7]], cyc: { t0: 0.34, t1: 1.3, dt: 0.05, f: [[34, 2], [34, 3], [34, 4], [34, 5]] } },
  nova: { end: 1.75, w: [[0, 2, 1], [0.14, 2, 2], [0.88, 2, 4], [0.98, 2, 5], [1.08, 2, 6], [1.25, 2, 7], [1.45, 2, 8]] },
  spirit: { end: 3.2, w: [[0, 17, 1], [0.15, 17, 2], [0.3, 17, 3], [0.45, 17, 4], [0.6, 17, 5], [1.6, 17, 6], [2.1, 17, 7], [2.5, 17, 8]] },
};
const AR = F_DATA.dual.AR as Record<string, number>, DY = F_DATA.dual.DY as Record<string, number>;
/** ท่าชาย (poseKey ของโมดูลสายดาบคู่ อสุรา/ครุฑ/นาคา) → แถว/เฟรมหญิง [R, F] · เทียบจากไทม์ไลน์ V2 ที่จับคู่ไว้แล้ว (sky/rush/nova) ผู้ใช้สั่ง 2026-10-19
 *  DW_A ย่อ = 16:1 · DW_B กางแขน = 16:3 · DW_C ไขว้ = 3:3 · DW_D ฟันลง = 16:6 · BF/CF (กลับด้าน) = แถวรัว 34 */
const DW_F: Record<string, readonly [number, number]> = { DW_A: [16, 1], DW_B: [16, 3], DW_C: [3, 3], DW_D: [16, 6], DW_BF: [34, 3], DW_CF: [34, 5] };
export const hasDualPose = (skill: string): boolean => skill in DUAL_POSE;
/** ท่าของโมดูลที่ไม่มีตารางหญิงเฉพาะ: แปลงชื่อท่าชาย → เซลล์หญิง (ไม่รู้จัก/IDLE = ท่ายืนวน) */
export function dualKeyCell(key: string | null | undefined, t: number): { col: number; row: number; dy: number } {
  const m = key ? DW_F[key] : undefined;
  const R = m ? m[0] : 31, Fr = m ? m[1] : Math.floor(t * 7) % 11;
  return { col: Fr, row: AR[R] ?? 0, dy: DY[`${R}:${Fr}`] ?? 0 };
}
/** ท่าชาย (แถบ 16 ท่า skill-poses-v2 ที่โมดูลสายนักบุญ จอมเวท/มนตร์ดำ/ธาตุ ใช้) → ชื่อเซลล์ในแผ่นหญิง · เลือกท่าที่ใกล้เคียงจากภาพ (ผู้ใช้สั่ง 2026-10-19) */
export const HERMIT_F_ALIAS: Record<string, string> = {
  PREP: "r12f1", LOW: "r12f7", LOW2: "r12f8", CAST: "r26f4", CAST2: "r26f3", RAISE: "r26f7", RAISE2: "r26f8",
  POINT: "r32f5", POINT2: "r32f6", THRUST: "r6f4", THRUST2: "r6f5", SWING: "r6f3", SWING2: "r32f7", THROW: "r13f3", THROW2: "r13f5",
};
/** คืน {col,row,dy} ในแผ่นดาบคู่หญิง ณ เวลา t ของเอฟเฟกต์ (หมดท่า = ท่ายืน) */
export function dualCell(skill: string, t: number): { col: number; row: number; dy: number } {
  const p = DUAL_POSE[skill];
  let R: number, Fr: number;
  if (!p || t >= p.end) { R = 31; Fr = Math.floor(t * 7) % 11; }
  else if (p.cyc && t >= p.cyc.t0 && t < p.cyc.t1) { const c = p.cyc.f[Math.floor((t - p.cyc.t0) / p.cyc.dt) % p.cyc.f.length]; R = c[0]; Fr = c[1]; }
  else { let r = p.w[0]; for (const e of p.w) if (t >= e[0]) r = e; R = r[1]; Fr = r[2]; }
  return { col: Fr, row: AR[R] ?? 0, dy: DY[`${R}:${Fr}`] ?? 0 };
}

/** นักปืนหญิง V2 — สกิลของเกม (ห่ากระสุนฟ้าถล่ม=rain · กระสุนทะลวงพสุธา=lance · ล็อกเป้าสังหาร=lock · เพลิงพิโรธ=fury) ใช้ช่วงเวลาเดิมของชาย
 *  แต่ท่าเลือกจากแถวชีตหญิงที่ใกล้เคียงกัน: rain=ปืนชี้ฟ้ายิงรัว (r11 ฝูงเหยี่ยว) · lance=ยิงกระสุนหนักเล็งตรง (r12) · lock=ลั่นไกครั้งเดียว (r21) · fury=ท่าเรืองไฟ (r20)  */
export function gun2Key(s: string, t: number, tf: number): string {
  if (s === "rain") { if (t < 0.08) return "r11f1"; if (t < 0.9) return (Math.floor(t / 0.07) % 2) ? "r11f4" : "r11f5"; }
  else if (s === "lance") { if (t < 0.12) return "r12f1"; if (t < 0.45) return "r12f4"; if (t < 1.0) return "r12f6"; }
  else if (s === "lock") { if (t < 0.1) return "r21f1"; if (t < tf + 0.1) return "r21f3"; if (t < tf + 0.6) return "r21f5"; }
  else if (s === "fury") { if (t < 0.1) return "r20f1"; if (t < 0.2) return "r20f2"; if (t < 0.3) return "r20f3"; }
  return "IDLE";
}
export const F_MZP2 = { ...F_DATA.gun.v1.MZP, ...F_DATA.gun.v2.MZP } as Record<string, readonly [number, number]>;
