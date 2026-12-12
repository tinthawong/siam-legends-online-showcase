// เอฟเฟกต์สกิลสายฤาษี (จอมเวท HermitMageArchVfx / มนตร์ดำ HermitDarkArchVfx) เข้าระบบท่าสกิลของสไปรต์อาชีพ (skillVfx.ts): ตัวละครทำท่าจากแถบท่า skill-poses-v2.png ตรงกับเฟรมเอฟเฟกต์
// ไฟล์ .js ของผู้ใช้ตั้งตัวแปร global (IIFE) · ที่นี่ห่อให้เล่นเร็วขึ้น FX_SPEED เท่า (เวลาโมดูล = เวลาจริง × FX_SPEED) ให้ตรงกับเวลาดาเมจฝั่ง server (shared/effectConfig.ts)
// @ts-ignore ไฟล์ .js ไม่มี type
import "../../vfx/hermitMageArchVfx.js";
// @ts-ignore ไฟล์ .js ไม่มี type
import "../../vfx/hermitDarkArchVfx.js";
// มนตร์ดำชุดใหม่ของหมอผี (shaman_dark_v2_pack · ผู้ใช้ส่ง 2026-10-29): ลงทะเบียน curse2 spirit2 devour2 ritual2 (+fog2 bind2 forbid2) ผ่าน HermitDarkArchVfx.register · ต้อง import หลังเอนจิน · ภาพกะโหลก/ปาก/ตาฝัง base64 ในไฟล์
// @ts-ignore ไฟล์ .js ไม่มี type
import "../../vfx/hermitDarkV2_0spr.js";
// @ts-ignore ไฟล์ .js ไม่มี type
import "../../vfx/hermitDarkV2_0eye.js";
// @ts-ignore ไฟล์ .js ไม่มี type
import "../../vfx/hermitDarkV2_a.js";
// @ts-ignore ไฟล์ .js ไม่มี type
import "../../vfx/hermitDarkV2_b.js";
// @ts-ignore ไฟล์ .js ไม่มี type
import "../../vfx/hermitElemArchVfx.js";
// @ts-ignore ไฟล์ .js ไม่มี type
import "../../vfx/dualAsuraVfx.js";
// @ts-ignore ไฟล์ .js ไม่มี type
import "../../vfx/dualGarudaVfx.js";
// @ts-ignore ไฟล์ .js ไม่มี type
import "../../vfx/dualNagaVfx.js";
// @ts-ignore ไฟล์ .js ไม่มี type
import "../../vfx/gunHawkVfx.js";
// @ts-ignore ไฟล์ .js ไม่มี type
import "../../vfx/gunBullVfx.js";
// @ts-ignore ไฟล์ .js ไม่มี type
import "../../vfx/gunCobraVfx.js";
// @ts-ignore ไฟล์ .js ไม่มี type
import "../../vfx/muayTigerVfx.js";
// @ts-ignore ไฟล์ .js ไม่มี type
import "../../vfx/muayChiVfx.js";
// @ts-ignore ไฟล์ .js ไม่มี type
import "../../vfx/muayKachaVfx.js";
import { FX_SPEED } from "../../../../shared/pathFxConfig";

type Ctor = (new (kind: string, seed: number, opts: object) => Record<string, any>) & { DURATION: Record<string, number> };
type Mod = "arch" | "dark" | "elem" | "asura" | "garuda" | "naga" | "hawk" | "bull" | "cobra" | "tiger" | "chi" | "kacha";
const G = globalThis as unknown as { HermitMageArchVfx: Ctor; HermitDarkArchVfx: Ctor; HermitElemArchVfx: Ctor; DualAsuraVfx: Ctor; DualGarudaVfx: Ctor; DualNagaVfx: Ctor; GunHawkVfx: Ctor; GunBullVfx: Ctor; GunCobraVfx: Ctor; MuayTigerVfx: Ctor; MuayChiVfx: Ctor; MuayKachaVfx: Ctor };
const ctor = (mod: Mod): Ctor => (mod === "arch" ? G.HermitMageArchVfx : mod === "dark" ? G.HermitDarkArchVfx : mod === "elem" ? G.HermitElemArchVfx : mod === "asura" ? G.DualAsuraVfx : mod === "garuda" ? G.DualGarudaVfx : mod === "naga" ? G.DualNagaVfx : mod === "hawk" ? G.GunHawkVfx : mod === "bull" ? G.GunBullVfx : mod === "tiger" ? G.MuayTigerVfx : mod === "chi" ? G.MuayChiVfx : mod === "kacha" ? G.MuayKachaVfx : G.GunCobraVfx);
/** รูปเทพอสุราหกกร (ไม้ตาย/บัฟ) · โหลดครั้งเดียว ยังไม่พร้อม = โมดูลวาดเงาด้วยโค้ดแทน */
const PH = typeof Image !== "undefined" ? { raise: new Image(), slash: new Image(), garuda: new Image(), bull: new Image(), cobra: new Image(), tLeap: new Image(), tHead: new Image(), tProwl: new Image(), cPalm: new Image(), cMark: new Image(), cBig: new Image(), kEle: new Image() } : null;
if (PH) { PH.raise.src = "sprites/class/dual/phantom_raise.png"; PH.slash.src = "sprites/class/dual/phantom_slash.png"; PH.garuda.src = "sprites/class/dual/garuda_img.png"; PH.bull.src = "sprites/class/gun/bull_img.png"; PH.cobra.src = "sprites/class/gun/cobra_img.png"; PH.tLeap.src = "sprites/class/muay/tiger_leap.png"; PH.tHead.src = "sprites/class/muay/tiger_head.png"; PH.tProwl.src = "sprites/class/muay/tiger_prowl.png"; PH.cPalm.src = "sprites/class/muay/chi_palm.png"; PH.cMark.src = "sprites/class/muay/chi_palm_mark.png"; PH.cBig.src = "sprites/class/muay/chi_palm_big.png"; PH.kEle.src = "sprites/class/muay/ele_spirit.png"; }

/** สร้างเอฟเฟกต์ที่เล่นเร็ว FX_SPEED เท่า: update ใช้ dt × FX_SPEED · duration (เวลาจริง) = เวลาโมดูล ÷ FX_SPEED */
export function makeArchFx(mod: Mod, kind: string, seed: number, opts: object) {
  const ph = mod === "asura" && PH && PH.raise.complete && PH.raise.naturalWidth && PH.slash.complete && PH.slash.naturalWidth ? { phantomImg: PH.raise, phantomSlash: PH.slash } : {};
  const gr = mod === "garuda" && PH && PH.garuda.complete && PH.garuda.naturalWidth ? { garudaImg: PH.garuda } : {};
  const bl = mod === "bull" && PH && PH.bull.complete && PH.bull.naturalWidth ? { bullImg: PH.bull } : {};
  const cb = mod === "cobra" && PH && PH.cobra.complete && PH.cobra.naturalWidth ? { cobraImg: PH.cobra } : {};
  const okImg = (im: HTMLImageElement) => im.complete && im.naturalWidth > 0;   // นักมวยพยัคฆ์: ภาพเสือ 3 รูป (ยังไม่พร้อม = โมดูลวาดเสือด้วยโค้ดแทน)
  const tg = mod === "tiger" && PH ? { ...(okImg(PH.tLeap) ? { tigerImg: PH.tLeap } : {}), ...(okImg(PH.tHead) ? { tigerHeadImg: PH.tHead } : {}), ...(okImg(PH.tProwl) ? { tigerBuffImg: PH.tProwl } : {}) } : {};
  const ch = mod === "chi" && PH ? { ...(okImg(PH.cPalm) ? { palmImg: PH.cPalm } : {}), ...(okImg(PH.cMark) ? { palmMarkImg: PH.cMark } : {}), ...(okImg(PH.cBig) ? { palmBigImg: PH.cBig } : {}) } : {};   // นักมวยลมปราณ: ภาพฝ่ามือ 3 รูป (ยังไม่พร้อม = ฝ่ามือวาดด้วยโค้ด)
  const ka = mod === "kacha" && PH && okImg(PH.kEle) ? { beastImg: PH.kEle } : {};   // นักมวยคชสาร: ภาพช้างวิญญาณ (ยังไม่พร้อม = ไม่วาดช้าง · เท้าช้างเป็นแท่งสีดิน)
  const fx = new (ctor(mod))(kind === "c_fog" ? "fog" : kind, seed, { ...opts, ...ph, ...gr, ...bl, ...cb, ...tg, ...ch, ...ka });
  return new Proxy(fx, {
    get(t, k) {
      if (k === "update") return (dt: number, s: unknown) => t.update(dt * FX_SPEED, s);
      if (k === "duration") return t.duration / FX_SPEED;
      const v = t[k as string];
      return typeof v === "function" ? v.bind(t) : v;
    },
    set(t, k, v) { t[k as string] = v; return true; },
  });
}
/** ระยะเวลาเล่น (วินาทีจริง) */
export const archDur = (mod: Mod, kind: string): number => ctor(mod).DURATION[kind === "c_fog" ? "fog" : kind] / FX_SPEED;
