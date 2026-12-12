// ภาพตัวละครจริงของผู้เล่น ท่ายืนหายใจหันหน้าลง (ใช้ในช่องตัวละครหน้าจุติ + คัทซีน) · วิธีเดียวกับหน้าโปรไฟล์ (ui/profileWindow.ts classIdleFrames)
// มีอาชีพ = สไปรต์รายอาชีพ (class_anims.json · สีผม/ตาของเจ้าของ) · ไม่มีอาชีพ/โหลดไม่ได้ = ภาพ base
import type { Look } from "../../../shared/appearance";
import { isClassId, type ClassId } from "../../../shared/classConfig";
import { recolorCellData, recolorSprite } from "../recolor";
import { CLASS_ANIMS_URL } from "../classSprites/host";
import { pickAnim, sideOfDir } from "../classSprites/poses";
import { classKey, type ClassAnimsFile } from "../classSprites/types";
import { variantOf } from "../classSprites/variant";
import { IDLE_FPS, animSource, idleDirs, idleFrameUrl, idleFrames } from "../sprites";

export interface IdleFrames { frames: HTMLCanvasElement[]; flip: boolean; ms: number }
let animsP: Promise<ClassAnimsFile | null> | null = null;
const loadImg = (src: string) => new Promise<HTMLImageElement>((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = bad; i.src = src.startsWith("/") ? src : `/${src}`; });

async function classFrames(cls: ClassId, look: Look, dir: string): Promise<IdleFrames | null> {
  animsP ??= fetch(`/${CLASS_ANIMS_URL}`).then((r) => (r.ok ? (r.json() as Promise<ClassAnimsFile>) : null)).catch(() => null);
  const file = await animsP, key = classKey(cls, look.gender), cfg = file?.classes[key];
  if (!file || !cfg) return null;
  const pk = pickAnim(cfg, "idle", dir, sideOfDir(dir, "right"));
  if (!pk) return null;
  const img = await loadImg(cfg.sheet), recol = !!variantOf(look), out: HTMLCanvasElement[] = [];
  for (let i = 0; i < pk.leaf.frames; i++) {
    const idx = pk.leaf.row * cfg.columns + i, cv = document.createElement("canvas"); cv.width = cfg.cell; cv.height = cfg.cell;
    const g = cv.getContext("2d", { willReadFrequently: recol })!;
    g.drawImage(img, (idx % cfg.columns) * cfg.cell, Math.floor(idx / cfg.columns) * cfg.cell, cfg.cell, cfg.cell, 0, 0, cfg.cell, cfg.cell);
    if (recol) { const d = g.getImageData(0, 0, cfg.cell, cfg.cell); recolorCellData(d, look, key === "twinblade_f"); g.putImageData(d, 0, 0); }
    out.push(cv);
  }
  return { frames: out, flip: pk.flip, ms: pk.leaf.frameMs || file.timing.idleFrameMs };
}

async function baseFrames(look: Look, dir: string): Promise<IdleFrames | null> {
  const src = animSource(idleDirs(look.gender), dir);
  if (!src) return null;
  const n = idleFrames(look.gender, src.dir);
  const imgs = await Promise.all(Array.from({ length: n }, (_, i) => loadImg(idleFrameUrl(look.gender, src.dir, i))));
  return { frames: imgs.map((im) => recolorSprite(im, look)), flip: src.flip, ms: 1000 / IDLE_FPS };
}

const cache = new Map<string, Promise<IdleFrames | null>>();
/** ท่ายืนหันหน้าลง (south) ของตัวละคร · แคชตามอาชีพ+รูปลักษณ์ */
export function idleFramesOf(cls: string | null | undefined, look: Look): Promise<IdleFrames | null> {
  const k = `${cls ?? "-"}|${look.gender}|${look.hair}|${look.eyes}`;
  let p = cache.get(k);
  if (!p) {
    p = (cls && isClassId(cls) ? classFrames(cls, look, "south").catch(() => null) : Promise.resolve(null)).then((r) => r ?? baseFrames(look, "south").catch(() => null));
    cache.set(k, p);
  }
  return p;
}
