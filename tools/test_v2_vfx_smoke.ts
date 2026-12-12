// เทสต์ควัน: เอฟเฟกต์ดาบคู่/มวย V2 สร้างและเล่นได้ครบทุกท่าโดยไม่ error (จับบั๊กอย่าง "rest is not defined") · รัน: node tools/run_ts.mjs tools/test_v2_vfx_smoke.ts
import { DualV2SkillVfx } from "../client/src/classSprites/vfx/dualV2Skill";
import { MuayV2ThunderVfx } from "../client/src/classSprites/vfx/muayV2Skill";
import { GunV2ThunderVfx } from "../client/src/classSprites/vfx/gunV2Skill";
import { HermitV2ThunderVfx } from "../client/src/classSprites/vfx/hermitV2Skill";
const ctx: any = new Proxy(function () {}, { get: (t, k) => (k === "createLinearGradient" || k === "createRadialGradient" ? () => ({ addColorStop() {} }) : k === "getImageData" ? () => ({ data: new Uint8ClampedArray(64 * 64 * 4) }) : typeof k === "string" && /^(canvas)$/.test(k) ? { width: 192, height: 112 } : () => {}), set: () => true, apply: () => undefined });
(globalThis as any).document = { createElement: () => ({ width: 0, height: 0, getContext: () => ctx }) };
const sc: any = { width: 64, height: 64, getContext: () => ctx };
for (const [C, names] of [[DualV2SkillVfx, ["sky", "rush", "nova", "spirit"]], [MuayV2ThunderVfx, ["knee", "elbow", "sun", "rage"]], [GunV2ThunderVfx, ["rain", "lance", "lock", "fury"]], [HermitV2ThunderVfx, ["orb", "root", "storm", "aura"]]] as any) for (const n of names) {
  try {
    const fx = new C(n, 5, { targets: [{ x: 40, y: 16 }, { x: 80, y: 16 }], tilePx: 32, reach: 224, hostScreenFx: true, w: 312, h: 112, loop: n === "spirit" || n === "rage" || n === "fury" || n === "aura", primaryFirst: true });
    fx.start();
    for (let i = 0; i < 200; i++) { fx.update(0.016, sc); fx.poseKey(); fx.drawBack(ctx, sc); fx.draw(ctx, sc); }
    console.log("ผ่าน", n, "เล่นครบ 200 เฟรมไม่พัง");
  } catch (e: any) { console.log(n, "ERR", e.message, e.stack.split("\n")[1]); }
}
