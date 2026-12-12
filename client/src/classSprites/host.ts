// ClassHost — จุดเข้าเดียวของสไปรต์รายอาชีพ: โหลดข้อมูล class_anims.json + แผ่นภาพต่ออาชีพ (โหลดเมื่อต้องใช้) + สร้าง ClassActor
// main.ts โหลดโมดูลนี้ด้วย dynamic import เมื่อเปิด ?class=1 เท่านั้น แล้วส่งให้ GameScene (scene.classHost) · ไม่เปิด = ไม่มีโค้ด/ข้อมูล/ภาพของระบบนี้ถูกโหลด
import type Phaser from "phaser";
import type { ClassKey as ClassId } from "./types";
import type { Look } from "../../../shared/appearance";
import { recolorSheetCanvas, variantOf } from "./variant";
import { ClassActor, ensureAnims, sheetKey } from "./actor";
import { pickDir } from "./poses";
import { addCostumes } from "./costume";
import type { ClassAnimsFile, ClassCfg } from "./types";

export const CLASS_ANIMS_URL = "sprites/class/class_anims.json";

export class ClassHost {
  private waiting = new Map<string, (() => void)[]>();
  constructor(readonly file: ClassAnimsFile) {}

  variantOf = variantOf;
  has(cls: ClassId): boolean { return !!this.file.classes[cls]; }
  cfg(cls: ClassId): ClassCfg | undefined { return this.file.classes[cls]; }

  /** แผ่นภาพของอาชีพนี้พร้อมใช้ (โหลดแล้ว + สร้าง animation แล้ว) เรียก done · โหลดไม่ได้ = ไม่เรียก (ตัวละครใช้ภาพเดิมต่อ) */
  ensure(scene: Phaser.Scene, cls: ClassId, done: () => void, look?: Look | null): void {
    const cfg = this.cfg(cls);
    if (!cfg) return;
    const variant = variantOf(look);
    if (variant) {   // สีผม/ตาที่เลือก: ทำแผ่นใหม่จากแผ่นต้นฉบับ (ครั้งเดียวต่อ อาชีพ+สี) แล้วค่อยเรียก done
      this.ensure(scene, cls, () => { this.makeVariant(scene, cls, variant, look!); done(); });
      return;
    }
    const key = sheetKey(cls);
    if (scene.textures.exists(key)) { ensureAnims(scene, this.file, cls); done(); return; }
    const list = this.waiting.get(key);
    if (list) { list.push(done); return; }
    this.waiting.set(key, [done]);
    scene.load.spritesheet(key, cfg.sheet, { frameWidth: cfg.cell, frameHeight: cfg.cell });
    scene.load.once(`filecomplete-spritesheet-${key}`, () => {
      ensureAnims(scene, this.file, cls);
      const cbs = this.waiting.get(key) ?? [];
      this.waiting.delete(key);
      for (const cb of cbs) cb();
    });
    scene.load.on(`loaderror`, (f: { key?: string }) => { if (f?.key === key) this.waiting.delete(key); });   // เฉพาะแผ่นของเราที่โหลดไม่ได้ (ไฟล์อื่นพังไม่เกี่ยว)
    if (!scene.load.isLoading()) scene.load.start();
  }

  /** แผ่นสไปรต์อาชีพที่เปลี่ยนสีผม/ตาแล้ว: ทุกช่อง cell×cell หาผม/ตาใหม่ (รูปทรงหัวต่างกันตามท่า) แล้ววางเป็น texture เฟรมเลขเดียวกับแผ่นต้นฉบับ */
  private makeVariant(scene: Phaser.Scene, cls: ClassId, variant: string, look: Look): void {
    const key = sheetKey(cls, variant);
    if (scene.textures.exists(key)) { ensureAnims(scene, this.file, cls, variant); return; }
    const cfg = this.cfg(cls)!, src = scene.textures.get(sheetKey(cls)).getSourceImage() as HTMLImageElement;
    let cv: HTMLCanvasElement;
    try { cv = recolorSheetCanvas(src, cfg.cell, look, cls === "twinblade_f"); }
    catch {   // Safari: อ่านพิกเซลจากภาพไม่ได้ (InvalidStateError) = ใช้ภาพสีเดิมเป็นแผ่นนี้แทน ตัวละครยังขึ้นครบ (เดิมพังทั้งตัว · OBT 2026-11-02)
      scene.textures.addSpriteSheet(key, src, { frameWidth: cfg.cell, frameHeight: cfg.cell });
      ensureAnims(scene, this.file, cls, variant);
      return;
    }
    const cols = Math.floor(src.width / cfg.cell), rows = Math.floor(src.height / cfg.cell);
    const tex = scene.textures.addCanvas(key, cv);
    if (!tex) return;
    let n = 0;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) tex.add(n++, 0, c * cfg.cell, r * cfg.cell, cfg.cell, cfg.cell);   // ชื่อเฟรม = ลำดับ เหมือน spritesheet
    ensureAnims(scene, this.file, cls, variant);
  }

  /** ท่าแดชของอาชีพนี้ในทิศ (vx,vy) ที่พุ่ง: ท่า dash มีทิศเดียว (east · ฤๅษี = south) ใช้ทุกทิศ กลับภาพตามฝั่งที่พุ่ง
   *  ระยะ/คูลดาวน์/จังหวะพุ่งใช้กติกาแดชเดิม (shared/dash.ts) · คืนข้อมูลให้ GameScene วางภาพแดช */
  dashOf(actor: ClassActor, vx: number, vy: number): { texture: string; row: number; frames: number; cols: number; flip: boolean; cell: number; feet: number; originY: number } | null {
    const cfg = actor.cfg, dirs = cfg.anims.dash;
    if (!dirs) return null;
    const name = vx === 0 ? (vy < 0 ? "north" : "south") : vy === 0 ? (vx > 0 ? "east" : "west") : `${vy < 0 ? "north" : "south"}-${vx > 0 ? "east" : "west"}`;
    const d = pickDir(Object.keys(dirs), name, actor.side);
    if (!d) return null;
    const leaf = dirs[d.dir];
    return { texture: sheetKey(actor.cls, actor.variant), row: leaf.row, frames: leaf.frames, cols: cfg.columns, flip: d.flip, cell: cfg.cell, feet: cfg.foot + 1 - cfg.cell / 2, originY: cfg.foot / cfg.cell };
  }

  create(scene: Phaser.Scene, body: Phaser.GameObjects.Sprite, cls: ClassId, onFree: () => void, variant = ""): ClassActor {
    return new ClassActor(scene, body, this.file, cls, onFree, variant);
  }
}

/** อ่านข้อมูลท่า (ล้มเหลว/เวอร์ชันไม่ตรง = null → เกมใช้สไปรต์เดิม) */
export async function loadClassHost(url = CLASS_ANIMS_URL): Promise<ClassHost | null> {
  try {
    const r = await fetch(url, { cache: "no-cache" });   // ไฟล์นี้ไม่มีแฮชในชื่อ (เซิร์ฟเวอร์ให้แคช 1 ชม.) · ต้องตรวจ ETag ทุกครั้ง ไม่งั้นหลัง deploy ผู้เล่นได้ไฟล์เก่า (เช่นไม่มีชุดหญิง) จนกว่าแคชหมด
    if (!r.ok) return null;
    const file = (await r.json()) as ClassAnimsFile;
    if (!(file.version === 1 && file.classes)) return null;
    addCostumes(file);   // สกินชุด (ชุดครุฑ) สร้างจากข้อมูลดาบคู่
    return new ClassHost(file);
  } catch { return null; }
}
