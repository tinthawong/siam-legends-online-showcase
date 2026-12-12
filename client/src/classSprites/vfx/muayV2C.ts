// โมดูลเอฟเฟกต์นักมวยแบบ "แถวสไปรต์ต้นฉบับ" (ผู้ใช้ส่ง 2026-10-20) ห่อให้เข้ากับโฮสต์ skillVfx.ts (poseRC · active · update(dt, sprite) · stopAt)
//   มวย V2 ชุด C (client/src/vfx/muayV2CVfx.js) แทนชุดเดิม muayV2Skill.ts · แผ่นท่า sprites/class/muay(_f)/v2c-poses.png แถวตาม V2C_ROWS
//   มวยคชสาร V3 (client/src/vfx/muayV3KachaVfx.js) แทนสายคชสาร · แผ่นท่า sprites/class/muay(_f)/kacha3-poses.png แถวตาม V3_ROWS
//   มวยพยัคฆ์ V3 (client/src/vfx/muayTigerV3Vfx.js) แทนสายพยัคฆ์ · ใช้แผ่นท่าเดียวกับคชสาร V3 (แถวสไปรต์ชุดเดียวกัน)
//   แผ่นท่าสร้างด้วย tools/build_tiger_poses.py v2c / v3
import { startLazyVfxImages } from "../../vfx/lazyImages";
// @ts-ignore ไฟล์ .js ไม่มี type
import "../../vfx/muayV2CVfx.js";
// @ts-ignore ไฟล์ .js ไม่มี type
import "../../vfx/muayV3KachaVfx.js";
// @ts-ignore ไฟล์ .js ไม่มี type
import "../../vfx/muayTigerV3Vfx.js";
// @ts-ignore ไฟล์ .js ไม่มี type
import "../../vfx/muayChiV3Vfx.js";

type Raw = Record<string, any>;
type Ctor = (new (skill: string, seed: number, opts: object) => Raw) & { DURATION: Record<string, number> };
const G = globalThis as unknown as { MuayV2CSkillVfx: Ctor; MuayV3KachaVfx: Ctor; MuayTigerV3Vfx: Ctor; MuayChiV3Vfx: Ctor };
/** แถวในแผ่นต้นฉบับ 60 แถว (SHEET_ROW ในโมดูล) → แถวในแผ่นท่า */
export const V2C_ROWS = [22, 14, 16, 52, 56, 42, 59, 13];
export const V3_ROWS = [22, 47, 59, 42, 14, 16, 13, 46, 38, 37, 40, 44, 1, 2, 10, 52, 58];
export const DUR: Record<string, number> = { knee: 1.5, elbow: 1.7, sun: 1.9, buff: 3.6 };
/** ghost(ctx, แถวต้นฉบับ, เฟรม, x เท้า, y เท้า, alpha) → ให้โฮสต์วาดภาพตามหลังจากแผ่นท่า */
export type V2CGhost = (ctx: CanvasRenderingContext2D, row: number, frame: number, x: number, y: number, alpha: number) => void;

class RowSheetVfx {
  protected fx: Raw;
  stopAt: number | null = null;
  hs = 0;   // โฮสต์ตั้ง 0 ทุกเฟรม (โมดูลปิดหน่วงเวลาด้วย noTimeWarp อยู่แล้ว)
  readonly skill: string;
  /** speed = เล่นเร็วกี่เท่า (เวลาโมดูล = เวลาจริง × speed) */
  constructor(ctor: Ctor, private rows: number[], skill: string, seed: number, opts: Record<string, unknown>, private speed = 1) {
    startLazyVfxImages();   // ภาพเอฟเฟกต์โหลดเมื่อใช้จริง (ปกติเริ่มไปแล้วตอนนักมวยเข้าฉาก)
    this.skill = skill;
    this.fx = new ctor(skill, seed, { ...opts, noTimeWarp: true, numbers: false });
  }
  get active(): boolean { return !!this.fx.running; }
  /** วินาทีจริง */
  get duration(): number { return this.fx.duration / this.speed; }
  /** เวลาโมดูล (โฮสต์ใช้คู่กับ IMPACT_MS × FX_SPEED) */
  get t(): number { return this.fx.t; }
  get offset(): { x: number; y: number } { return this.fx.offset; }
  get screenFx() { const s = this.fx.screenFx; return { flash: 0, tint: s.flashRGB, desat: 0, dim: 0, skyDim: 0 }; }   // มวย V3: ไม่ทำจอวาบ/จอมืด (ผู้ใช้สั่ง 2026-10-22 "สกิลมวย v3 ทำจอกระพริบ ไม่ต้องกระพริบ") · เอฟเฟกต์ที่ตัวละคร/พื้นยังอยู่ครบ
  /** แถว/เฟรมในแผ่นท่า */
  poseRC(): { row: number; col: number } { const p = this.fx.pose; return { row: Math.max(0, this.rows.indexOf(p.sheetRow)), col: p.frame | 0 }; }
  start() { this.stopAt = null; this.fx.start(); }
  stop() { if (this.stopAt === null) this.stopAt = this.fx.t; this.fx.stop(); }
  update(dt: number) { this.fx.update(dt * this.speed); }
  drawBack(ctx: CanvasRenderingContext2D) { this.fx.drawBack(ctx); }
  draw(ctx: CanvasRenderingContext2D) { this.fx.draw(ctx); }
}

export class MuayV2CVfx extends RowSheetVfx {
  constructor(skill: string, seed: number, opts: Record<string, unknown>) { super(G.MuayV2CSkillVfx, V2C_ROWS, skill, seed, opts); }
  /** บัฟ: เป้าจริงรอบตัว (x = พิกเซลข้างหน้า(+)/หลัง(−) · dy = ต่างแนวตั้ง) */
  setTargets(list: { x: number; dy: number }[]) { this.fx.setTargets(list); }
}

/** มวยคชสาร V3: rush / tusk / sweep / stomp / crush / armor · speed = FX_SPEED (เหมือนโมดูลสายอื่น) */
export class MuayV3Vfx extends RowSheetVfx {
  constructor(skill: string, seed: number, opts: Record<string, unknown>, speed: number) { super(G.MuayV3KachaVfx, V3_ROWS, skill, seed, opts, speed); }
}
export const v3Dur = (skill: string): number => G.MuayV3KachaVfx.DURATION[skill];
/** มวยพยัคฆ์ V3: claw / leap / knee / pounce / swarm / roar / aura */
export class MuayTigerV3 extends RowSheetVfx {
  constructor(skill: string, seed: number, opts: Record<string, unknown>, speed: number) { super(G.MuayTigerV3Vfx, V3_ROWS, skill, seed, opts, speed); }
}
export const tigerV3Dur = (skill: string): number => G.MuayTigerV3Vfx.DURATION[skill];
/** มวยลมปราณ V3: palm / wave / bind / great / heal / seal / focus */
export class MuayChiV3 extends RowSheetVfx {
  constructor(skill: string, seed: number, opts: Record<string, unknown>, speed: number) { super(G.MuayChiV3Vfx, V3_ROWS, skill, seed, opts, speed); }
}
export const chiV3Dur = (skill: string): number => G.MuayChiV3Vfx.DURATION[skill];
