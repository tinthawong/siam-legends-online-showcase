// ท่าสกิลดาบคู่ของคอสตูมนายจันทร์หนวดเขี้ยว (แพ็ก costume_dual_sword_bangrachan · ผู้ใช้สั่ง 2026-11-08 · ต้นฉบับ art/costume/bangrachan/)
// เล่นอนิเมชันจริงจากแผ่นคอสตูม (ช่อง 64) แทนแถบท่านิ่ง 19 ช่องของดาบคู่ ให้ท่าลื่นไม่กระตุก
// ตัวเลขคัดลอกจากแพ็ก ห้ามแก้ด้วยมือ

interface Km { r: number; a: number; b: number; fps: number; loop?: 1; fl?: 0 | 1 }
const KM: Readonly<Record<string, Km>> = {
  DW_A: { r: 64, a: 1, b: 6, fps: 18 }, DW_B: { r: 63, a: 3, b: 8, fps: 18 }, DW_C: { r: 71, a: 2, b: 5, fps: 18 }, DW_D: { r: 65, a: 1, b: 5, fps: 20 },
  IDLE: { r: 50, a: 0, b: 8, fps: 8, loop: 1 },
  DS_A: { r: 29, a: 2, b: 6, fps: 20, fl: 0 }, DS_B: { r: 47, a: 2, b: 6, fps: 20, fl: 0 }, DS_C: { r: 44, a: 2, b: 6, fps: 20, fl: 0 }, DS_D: { r: 46, a: 4, b: 8, fps: 20, fl: 0 },
  DV_A: { r: 17, a: 1, b: 5, fps: 20, fl: 0 }, DV_B: { r: 22, a: 4, b: 8, fps: 20, fl: 0 }, DV_C: { r: 62, a: 4, b: 8, fps: 20, fl: 0 }, DV_D: { r: 6, a: 4, b: 8, fps: 20, fl: 0 },
  DR_A: { r: 69, a: 1, b: 5, fps: 20 }, DR_D: { r: 71, a: 2, b: 7, fps: 18 },
  SPIN: { r: 23, a: 2, b: 8, fps: 16, loop: 1 }, RUSH: { r: 70, a: 1, b: 8, fps: 20, loop: 1 },
};

/** ไทม์ไลน์สกิลชั้น 1: [เริ่มวิ, จบวิ, แถว (-1 = ล่องหน), เฟรมแรก, เฟรมสุดท้าย, fps วนลูป (0 = กระจายเฟรมเท่า ๆ กันตามช่วง)] · หมดไทม์ไลน์ = ยืน */
type Seg = [number, number, number, number, number, number];
const V1: Readonly<Record<string, Seg[]>> = {
  d_whirl: [[0, 0.3, 64, 1, 8, 0], [0.3, 1.6, 23, 2, 8, 16], [1.6, 2.25, 65, 1, 8, 0]],
  d_shadow: [[0, 0.28, 66, 1, 8, 0], [0.28, 0.5, -1, 0, 0, 0], [0.5, 1.55, 67, 1, 8, 0], [1.55, 1.75, -1, 0, 0, 0], [1.75, 2.35, 68, 1, 8, 0]],
  d_flurry: [[0, 0.06, 69, 5, 8, 0], [0.06, 0.98, 70, 1, 8, 20], [0.98, 1.3, 71, 2, 8, 0]],
};

/** เฟรมที่จะวาด: แถว (-1 = ไม่วาดตัว) · คอลัมน์ · กลับด้าน */
export type BangFrame = [row: number, col: number, flip: boolean];

const idleAt = (t: number): BangFrame => [KM.IDLE.r, Math.floor(Math.max(0, t) * KM.IDLE.fps) % 9, false];

/** ตัวเล่นท่าต่อการใช้สกิล 1 ครั้ง (เก็บสถานะท่าปัจจุบัน/ท่าหมุนต่อเนื่องเหมือน ANIM() ในแพ็ก) */
export class BangPoser {
  private ak: string | null = null; private at = 0; private pk: string | null = null; private chg = 0; private clk = 0;
  constructor(private kind: string) {}
  frame(poseKey: string | undefined, t: number, dt: number): BangFrame {
    const tl = V1[this.kind];
    if (tl) {
      for (const g of tl) {
        if (t < g[0] || t >= g[1]) continue;
        if (g[2] < 0) return [-1, 0, false];
        const n = g[4] - g[3] + 1;
        if (g[5] > 0) return [g[2], g[3] + (Math.floor((t - g[0]) * g[5]) % n), false];
        const q = Math.max(0, Math.min(0.9999, (t - g[0]) / Math.max(0.001, g[1] - g[0])));
        return [g[2], g[3] + Math.floor(q * n), false];
      }
      return idleAt(t - (tl[tl.length - 1]?.[1] ?? 0));
    }
    this.clk += dt;
    const key = poseKey ?? "IDLE";
    if (key !== this.pk) { this.pk = key; this.chg = this.clk; }
    let id = key;
    if (key === "DR_B" || key === "DR_C") id = "RUSH";
    else if (key === "DW_BF" || key === "DW_CF" || key === "DT_BF" || key === "DT_CF") id = "SPIN";
    else if ((key === "DW_B" || key === "DW_C") && this.ak === "SPIN" && this.clk - this.chg < 0.2) id = "SPIN";   // สลับกลับภายใน 0.2 วิระหว่างหมุน = หมุนต่อ
    if (!KM[id]) id = "IDLE";
    if (id !== this.ak) { this.ak = id; this.at = 0; } else this.at += dt;
    const m = KM[id], n = m.b - m.a + 1;
    let f = Math.floor(this.at * m.fps);
    f = m.loop ? f % n : Math.min(f, n - 1);
    return [m.r, m.a + f, !!m.fl];
  }
}
