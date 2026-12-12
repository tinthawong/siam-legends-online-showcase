// เอฟเฟกต์สกิลสายฤาษี (จอมเวท mage_arch + มนตร์ดำ mage_dark) จากชุดภาพ Canvas พิกเซลอาร์ต `vfx/hermit*ArchVfx.js` (ผู้ใช้ส่งมา · 1 หน่วย = 1 พิกเซลโลก · ออกแบบหันขวา)
// ตัวห่อ: วาดเอฟเฟกต์ลง CanvasTexture แล้ววางเป็น Image ที่เท้าผู้ร่าย · เป้าอยู่ซ้ายก็กลับด้านทั้งภาพ · ขยายภาพตาม scale (shared/pathFxConfig.ts) ให้ใหญ่อลังการ
// เป้าอยู่สูง/ต่ำกว่า (แกน y ของมุมมองเอียง) เลื่อนภาพลงตามเวลาที่เอฟเฟกต์เดินทางไปถึงเป้า · บัฟ (b1) วนค้างตามระยะเวลาบัฟและตามตัวผู้ร่าย
// ตัวละครจริงไม่ถูกวาดใหม่ (เกมวาดเอง) · ดาเมจ/ตัวเลขมาจาก server ตามแผน SKILL_HIT_PLAN / SKILL_WINDUP_MS (shared/effectConfig.ts) ให้ตรงเฟรมที่เอฟเฟกต์โดน
import Phaser from "phaser";
import { FX_SKILLS, FX_SPEED, fxReachModule, type FxMod } from "../../shared/pathFxConfig";

const CX = 72, FY = 88, CH = 112;
/** เวลา (วินาที) ที่เอฟเฟกต์โดนเป้าครั้งแรก — ใช้เลื่อนภาพไปหาเป้า (ต้องตรงกับ server: SKILL_WINDUP_MS / SKILL_HIT_PLAN) */
const HIT_S: Record<string, number> = { orb: 1.4, wrath: 0.78, blade: 1.3, thunder: 1.72, seal: 0.36, circle: 0.95, fog: 1.0, curse: 0.95, spirit: 1.45, ritual: 2.0, devour: 0.7, bind: 1.1, flame: 1.2, tide: 1.3, gale: 0.7, primal: 2.5, chill: 1.1, lumin: 1.05 };

interface Fx { running: boolean; t: number; shake: { x: number; y: number }; screenFx: { flash: number; tint: string; skyDim: number }; start(): void; stop(): void; update(dt: number, sprite: HTMLCanvasElement): void; drawBack(ctx: CanvasRenderingContext2D, sprite: HTMLCanvasElement): void; draw(ctx: CanvasRenderingContext2D, sprite: HTMLCanvasElement): void }
type FxCtor = new (skill: string, seed: number, opts: Record<string, unknown>) => Fx;

export const isArchFx = (skill: string): boolean => skill in FX_SKILLS;

const ctors: Partial<Record<FxMod, FxCtor>> = {};
const loading: Partial<Record<FxMod, Promise<void>>> = {};
/** โหลดโมดูลเอฟเฟกต์ของสาย (แยก chunk · ครั้งแรกใช้ ครั้งถัดไปเล่นได้) */
export function preloadArchFx(mod: FxMod = "arch"): Promise<void> {
  loading[mod] ??= (async () => {
    try {
      if (mod === "arch") {
        // @ts-ignore ไฟล์ .js ไม่มี type (IIFE ตั้ง window.HermitMageArchVfx)
        await import("./vfx/hermitMageArchVfx.js");
        ctors.arch = (globalThis as unknown as { HermitMageArchVfx?: FxCtor }).HermitMageArchVfx;
      } else if (mod === "elem") {
        // @ts-ignore ไฟล์ .js ไม่มี type (IIFE ตั้ง window.HermitElemArchVfx)
        await import("./vfx/hermitElemArchVfx.js");
        ctors.elem = (globalThis as unknown as { HermitElemArchVfx?: FxCtor }).HermitElemArchVfx;
      } else {
        // @ts-ignore ไฟล์ .js ไม่มี type (IIFE ตั้ง window.HermitDarkArchVfx)
        await import("./vfx/hermitDarkArchVfx.js");
        ctors.dark = (globalThis as unknown as { HermitDarkArchVfx?: FxCtor }).HermitDarkArchVfx;
      }
    } catch { /* โหลดไม่ได้ = ใช้เอฟเฟกต์สำรอง (pathFx.ts) */ }
  })();
  return loading[mod]!;
}

let silhouette: HTMLCanvasElement | null = null;
/** โครงร่างตัวละคร 68×68 (เท้าที่ y=55) — โมดูลใช้หาขอบสำหรับออร่า/เงาเรืองของบัฟ · เป็นเส้นขอบบางเพื่อไม่ทึบทับตัวจริง */
function sil(): HTMLCanvasElement {
  if (silhouette) return silhouette;
  const c = document.createElement("canvas"); c.width = c.height = 68;
  const x = c.getContext("2d")!;
  x.strokeStyle = "#fff"; x.lineWidth = 2;
  x.beginPath(); x.arc(34, 20, 8, 0, Math.PI * 2); x.stroke();
  x.beginPath(); x.moveTo(26, 30); x.lineTo(26, 52); x.lineTo(42, 52); x.lineTo(42, 30); x.closePath(); x.stroke();
  return (silhouette = c);
}

let seq = 0;
const buffs = new Map<string, () => void>();   // บัฟที่กำลังวนอยู่ (ตัวผู้ร่าย+สกิล) → สั่งหยุด
export interface ArchView { c: { x: number; y: number; active?: boolean } }
export interface ArchPlay { scene: Phaser.Scene; skill: string; srcId: string; src: ArchView; dst?: ArchView; others?: ArchView[]; reduce?: boolean; shakeScale?: number; buffSec?: number }

/** เล่นเอฟเฟกต์ · false = เล่นไม่ได้ (โมดูลยังไม่โหลด/ไม่รู้จักท่า) ผู้เรียกใช้เอฟเฟกต์สำรองแทน */
export function playArchFx(p: ArchPlay): boolean {
  const def = FX_SKILLS[p.skill];
  if (!def || def.mod === "asura" || def.mod === "garuda" || def.mod === "naga" || def.mod === "hawk" || def.mod === "bull" || def.mod === "cobra" || def.mod === "tiger" || def.mod === "chi" || def.mod === "kacha") return false;   // ดาบคู่อสุรา: ใช้เฉพาะระบบสไปรต์อาชีพ (skillVfx.ts) · ตัวที่ไม่มีสไปรต์อาชีพใช้เอฟเฟกต์โค้ดสำรอง (pathFx.ts)
  if (p.reduce) return true;
  const Ctor = ctors[def.mod];
  if (!Ctor) { void preloadArchFx(def.mod); return false; }
  const { scene, src, dst } = p, S = def.scale;
  const dxw = dst ? dst.c.x - src.c.x : 0, dyw = dst ? dst.c.y - src.c.y : 0;
  const sign = dxw < 0 ? -1 : 1;
  const reach = fxReachModule(S), W = CX + reach + 60;
  const mk = (v: ArchView) => ({ x: Math.max(14, Math.min(reach, ((v.c.x - src.c.x) * sign) / S)), y: 24 });
  const targets = dst ? [mk(dst), ...(p.others ?? []).map(mk)] : [{ x: 44, y: 24 }];
  const loop = !!def.buff;
  const fx = new Ctor(def.kind, 5 + (seq % 7), { targets, w: W, h: CH, tilePx: 32, reach, hostScreenFx: true, loop });
  const key = `archfx_${seq++}`;
  const tex = scene.textures.createCanvas(key, W, CH);
  if (!tex) return false;
  tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
  const ctx = tex.getContext();
  ctx.imageSmoothingEnabled = false;
  const depth = Math.max(src.c.y, dst?.c.y ?? 0) + 120;
  const img = scene.add.image(src.c.x, src.c.y, key).setOrigin(CX / W, FY / CH).setScale(sign * S, S).setDepth(depth);
  const dim = scene.add.rectangle(0, 0, 4000, 4000, 0x0e0622, 0).setOrigin(0, 0).setScrollFactor(0).setDepth(depth + 1);
  const glow = scene.add.rectangle(0, 0, 4000, 4000, 0xffffff, 0).setOrigin(0, 0).setScrollFactor(0).setDepth(depth + 2).setBlendMode(Phaser.BlendModes.ADD);
  const hit = HIT_S[def.kind] ?? 0, shakeOn = (p.shakeScale ?? 1) > 0;
  const ax = src.c.x, ay = src.c.y;
  const bkey = `${p.srcId}:${p.skill}`;
  const stopper = () => fx.stop();
  if (loop) {   // บัฟ: ปิดรอบเก่าของสกิลเดียวกัน · วนจนครบระยะเวลาบัฟ (ไม่ทราบ = 3 วิ) แล้วค่อยหยุด
    buffs.get(bkey)?.();
    buffs.set(bkey, stopper);
    scene.time.delayedCall(Math.max(300, (p.buffSec ?? 3) * 1000), () => { if (buffs.get(bkey) === stopper) fx.stop(); });
  }
  fx.start();
  const tick = (_t: number, ms: number) => {
    const dt = Math.min(0.05, ms / 1000) * FX_SPEED;   // เล่นเร็วขึ้น FX_SPEED เท่า (ตรงเวลาดาเมจ server)
    fx.update(dt, sil());
    ctx.clearRect(0, 0, W, CH);
    ctx.save();
    if (shakeOn) ctx.translate(fx.shake.x, fx.shake.y);
    fx.drawBack(ctx, sil());
    fx.draw(ctx, sil());
    ctx.restore();
    tex.refresh();
    if (loop) {   // บัฟตามตัวผู้ร่าย · ตัวหายไป = หยุด
      if (src.c.active === false) fx.stop();
      img.setPosition(src.c.x, src.c.y);
    } else {
      const ramp = hit > 0 ? Math.max(0, Math.min(1, (fx.t - hit * 0.45) / (hit * 0.55))) : 0;
      img.setPosition(ax, ay + dyw * ramp * ramp * (3 - 2 * ramp));
    }
    const sf = fx.screenFx;
    dim.setAlpha(Math.min(0.6, sf.skyDim * 0.55));
    glow.setFillStyle(Phaser.Display.Color.GetColor(...(sf.tint.split(",").map(Number) as [number, number, number])), 0);   // แสงวาบเต็มจอปิด (ผู้ใช้สั่ง 2026-10-19)
    if (!fx.running) {
      scene.events.off(Phaser.Scenes.Events.UPDATE, tick);
      if (loop && buffs.get(bkey) === stopper) buffs.delete(bkey);
      img.destroy(); dim.destroy(); glow.destroy();
      scene.textures.remove(key);
    }
  };
  scene.events.on(Phaser.Scenes.Events.UPDATE, tick);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.UPDATE, tick));
  return true;
}
