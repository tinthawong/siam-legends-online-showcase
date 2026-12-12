// เลขดาเมจสไตล์ธาตุ (Phaser Text) ตามดีไซน์ element_vfx · ใช้เมื่อเหตุการณ์โจมตีมี field element (แม้เป็น null = ไร้ธาตุ) · ไม่มี field = GameScene ใช้เลขแบบเดิม
// หน้าจอไม่คำนวณแพ้ชนะ: ลูกศรมาจาก advantage ที่ server ส่งมาเท่านั้น
import Phaser from "phaser";
import { crisp } from "./textCrisp";
import { glyphRun, reserveNumber } from "./numberGlyphs";
import { FX, VFX, VFX_ELEMENTS, asAdvantage, asVfxElement, gemTextureKey, pickGemSize } from "./elementVfxTheme";

export interface DmgTarget { c: Phaser.GameObjects.Container; lift: number; topY: number; body: Phaser.GameObjects.Sprite; }
/** big = ลูกที่จุดคอมโบ (34px) · mulText = ตัวคูณเล็กใต้เลข (×1.5) · tag = ป้ายเล็ก (+55% เวท) · tick = ดาเมจต่อเนื่อง (ไหม้) 16px */
export interface DmgStyle { element: unknown; advantage?: unknown; crit: boolean; other: boolean; font: string; big?: boolean; mulText?: string; tag?: string; tick?: boolean; }

const live = new WeakMap<object, Phaser.GameObjects.Container[]>();   // เลขที่ลอยอยู่ต่อมอน (จำกัด maxPerMonster ลบตัวเก่าสุด)
const calm = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export function spawnElementDamage(scene: Phaser.Scene, v: DmgTarget, dmg: number, s: DmgStyle) {
  const el = asVfxElement(s.element), adv = asAdvantage(s.advantage);
  const zoom = scene.cameras.main.zoom || 1, dpr = window.devicePixelRatio || 1;
  const px = s.tick ? FX.number.tick : s.big ? FX.number.combo : (adv > 0 ? VFX.size.up : adv < 0 ? VFX.size.down : VFX.size.neutral) + (s.crit ? VFX.size.critBonus : 0);
  const k = (s.other ? VFX.otherScale : 1) / zoom;   // ขนาดบนจอคงที่ทุกซูม
  const mk = (txt: string, size: number) => crisp(scene.add.text(0, 0, txt, {
    fontFamily: s.font, fontStyle: "700", fontSize: `${size}px`, color: VFX.numColor[el ?? "none"], stroke: "#12070a", strokeThickness: VFX.outlinePx,
    shadow: { offsetX: 0, offsetY: VFX.shadowOffset, color: "#000", blur: 0, fill: false, stroke: true },
  }).setOrigin(0, 0.5), scene);
  const release = reserveNumber(s.other, s.crit || !!s.big);   // เพดานจำนวนเลขที่ลอยพร้อมกัน (เต็ม = ข้ามเลขนี้ · เอฟเฟกต์ฟาดยังเล่นปกติ)
  if (!release) return;
  const gs = (size: number) => ({ font: s.font, px: size, color: VFX.numColor[el ?? "none"], stroke: "#12070a", strokePx: VFX.outlinePx, shadowY: VFX.shadowOffset });
  // เลข/ลูกศร: ต่อจากแผ่นตัวอักษรสำเร็จรูป (ไม่ต้องวาดข้อความใหม่ทุกครั้ง) · ใช้ไม่ได้ = ถอยไปใช้ Text เดิม
  const run = (txt: string, size: number): { obj: Phaser.GameObjects.Text | Phaser.GameObjects.Container; w: number } => {
    const g = glyphRun(scene, txt, gs(size));
    if (g) return { obj: g.box, w: g.width };
    const t = mk(txt, size);
    return { obj: t, w: t.width };
  };
  const num = run(String(dmg), px);
  const main: { obj: Phaser.GameObjects.Text | Phaser.GameObjects.Container; w: number; x: number }[] = [{ ...num, x: 0 }];
  if (adv !== 0) main.push({ ...run(adv > 0 ? VFX.arrowUp : VFX.arrowDown, px * VFX.arrowScale), x: num.w + 3 });
  const w = Math.max(...main.map((p) => p.x + p.w));
  main.forEach((p) => { p.obj.x = p.x - w / 2; });
  const parts: Phaser.GameObjects.GameObject[] = main.map((p) => p.obj);
  // บรรทัดเล็กใต้เลข: ตัวคูณ (×1.5) และป้าย "+55% เวท" (ขอบดำ ตัวหนา 12px)
  let subY = px * 0.5 + 7;
  for (const [txt, color] of [[s.mulText, VFX.numColor[el ?? "none"]], [s.tag, FX.number.tagColor]] as [string | undefined, string][]) {
    if (!txt) continue;
    parts.push(crisp(scene.add.text(0, subY, txt, { fontFamily: s.font, fontStyle: "600", fontSize: `${FX.number.mulFont}px`, color, stroke: "#12070a", strokeThickness: 3 }).setOrigin(0.5), scene));
    subY += FX.number.mulFont + 3;
  }
  const bodyH = v.body.displayHeight || 32;
  const x0 = v.c.x + ((Math.random() * 2 - 1) * VFX.jitterPx) / zoom;   // เยื้องซ้าย-ขวา ±22px บนจอ
  const y0 = v.c.y - v.lift + v.topY + bodyH * VFX.startFracFromTop;
  const box = scene.add.container(x0, y0, parts).setDepth(100000).setScale(k * (calm() ? 1 : VFX.popScale)).setAlpha(0);
  box.once(Phaser.GameObjects.Events.DESTROY, release);
  const targetAlpha = adv < 0 ? VFX.downAlpha : 1;
  let list = live.get(v); if (!list) { list = []; live.set(v, list); }
  list.push(box);
  while (list.length > VFX.maxPerMonster) { const old = list.shift()!; scene.tweens.killTweensOf(old); old.destroy(); }
  const done = () => { box.destroy(); const i = list!.indexOf(box); if (i >= 0) list!.splice(i, 1); };
  if (calm()) {   // ลดการเคลื่อนไหว: ไม่ลอย ไม่เด้ง แสดงเลขนิ่งแล้วหายเร็ว
    box.setAlpha(targetAlpha).setY(y0 - 30 / zoom);
    scene.tweens.add({ targets: box, alpha: 0, delay: 300, duration: 200, onComplete: done });
    return;
  }
  const pop = VFX.riseMs * VFX.popPct;
  scene.tweens.chain({
    targets: box,
    tweens: [
      { scale: k, alpha: targetAlpha, duration: pop, ease: "Quad.easeOut" },
      { y: y0 - VFX.risePx / zoom, alpha: 0, duration: VFX.riseMs - pop, ease: "Sine.easeIn" },
    ],
    onComplete: done,
  });
}

/** เลขสไตล์ธาตุหรือเลขเดิม: มี field element ในเหตุการณ์ (แม้เป็น null) และเป้าเป็นมอน = สไตล์ธาตุ · ไม่มี field = แบบเดิม */
export const useElementStyle = (ext: object | undefined, targetKind: string) => !!ext && "element" in ext && targetKind === "mob";

/** ลูกแก้วธาตุข้างหน้าชื่อ (ป้ายชื่อมอน): เรียงให้ลูกแก้ว+ชื่ออยู่กึ่งกลาง · element ไม่มี/ไม่รู้จัก = ไม่ทำอะไร คืนลูกแก้วหรือ null
 *  ขนาด = gemPx × (ฟอนต์ป้ายชื่อ / ฟอนต์อ้างอิงของดีไซน์) · เลือกไฟล์ 24/48/72 ตามพิกเซลจริงบนจอ (ซูม × ความหนาแน่นจอ) */
export function attachElementGem(scene: Phaser.Scene, parent: Phaser.GameObjects.Container, label: Phaser.GameObjects.Text, element: unknown, labelFontPx: number, labelTopY: number) {
  const el = asVfxElement(element);
  if (!el) return null;
  const zoom = scene.cameras.main.zoom || 1, dpr = window.devicePixelRatio || 1;
  const g = VFX.gemPx * (labelFontPx / VFX.gemRefFont);
  const cy = labelTopY + label.height / 2;
  const back = scene.add.graphics().fillStyle(0x10192a, 0.7).fillCircle(0, cy, g / 2 + 1.2);   // วงมืดบาง ๆ รองหลัง ให้ลูกแก้วแยกจากพื้นหญ้า/ทรายชัดขึ้น
  const gem = scene.add.image(0, cy, gemTextureKey(el, pickGemSize(g * zoom * dpr))).setDisplaySize(g, g);
  const total = g + VFX.gemGap + label.width;
  gem.x = -total / 2 + g / 2; back.x = gem.x; label.x = -total / 2 + g + VFX.gemGap + label.width / 2;
  parent.add([back, gem]);
  return gem;
}

/** ลูกแก้วธาตุเป็นภาพเรียบ (ไม่ใช่พิกเซลอาร์ต) แต่เกมตั้ง pixelArt = ใช้ตัวกรอง nearest ทั้งหมด → ย่อ/ขยายไม่ลงตัวแล้วขอบหยัก/แตก
 *  ตั้งตัวกรองเป็น LINEAR เฉพาะลูกแก้วธาตุ (24/48/72) หลังโหลดเสร็จ · เรียกครั้งเดียวตอน create ของฉาก */
export function smoothGems(scene: Phaser.Scene) {
  for (const el of VFX_ELEMENTS) for (const sz of VFX.gemSizes) scene.textures.exists(gemTextureKey(el, sz)) && scene.textures.get(gemTextureKey(el, sz)).setFilter(Phaser.Textures.FilterMode.LINEAR);
}
