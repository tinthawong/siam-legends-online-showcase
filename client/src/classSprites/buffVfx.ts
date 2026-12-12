// เอฟเฟกต์ "บัฟ" ของสไปรต์รายอาชีพ (ตาลุกเป็นไฟ / ตาเหยี่ยว / เงาพราง / ให้พร) — ผูกกับสถานะบัฟจริงจาก server (ข้อความ fx) ไม่ใช่การกดปุ่ม
//   เริ่มเมื่อสถานะบัฟขึ้นในรายการ fx ของตัวละคร (ตัวเราและคนอื่นในแมพ เห็นตอนเข้าแมพ/เห็นตอนคนอื่นใช้) · จางออกเมื่อสถานะหมด/ตาย/ออกแมพ
//   วาดทับตัวละครด้วย Canvas 2D ความละเอียดเท่าเซลล์สไปรต์ (64/68) ต่อตัวละครที่มีบัฟ: ชั้นหลังตัว + ชั้นหน้าตัว เป็น Phaser Image ใน view.inner ตามตัวทุกเฟรม
//   ไม่ตัดสินอะไร (server เป็นผู้ให้บัฟ/คิดเวลา) · ไม่มีไฟล์ภาพ ใช้ได้เฉพาะตัวที่ใช้สไปรต์อาชีพ (view.cls) · โหลดด้วย dynamic import หลัง ?class=1 เท่านั้น
import { heatDraw, heatTick } from "../ui/mobileHeat";
import Phaser from "phaser";
import type { ServerMsg } from "../../../shared/protocol";
import type { ClassActor } from "./actor";   // import type เท่านั้น: ไม่ดึง actor เข้ามาเป็น chunk ร่วม (ให้ chunk ของ classSprites/host เป็นก้อนเดียวตามเทสต์ bundle)
import { ClassBuffVfx } from "./vfx/classBuff";
import { EyeFlameBuff } from "./vfx/eyeFlame";
import { SKILL_BURST, SKILL_CHAIN, SKILL_DASH_LINE, SKILL_RAIN, SKILL_SPRAY } from "../../../shared/effectConfig";
import { createSkillVfx, fxRedraw, isOwnId, OTHERS_AURA_MAX, type SkillView } from "./skillVfx";
import { classEyeMask } from "../recolor";

/** สถานะบัฟ (id สกิลที่เรียน = ชนิดสถานะใน fx) → เอฟเฟกต์ */
export const BUFF_VFX = {
  muay_v1_b1: "eye",       // ปลุกลมปราณ — ตาลุกเป็นไฟ (นักมวย)
  gunner_v1_b1: "gun",     // ตาเหยี่ยว (สายปืน)
  dual_v1_b1: "dual",      // เงาพราง (ดาบคู่)
  hermit_v1_b1: "hermit",  // ให้พร (ฤๅษี · ปาร์ตี้)
  hermit_v1_b2: "hermit",  // พรปราบมาร (ฤๅษี · ปาร์ตี้ · ใช้เอฟเฟกต์เดียวกับให้พรไปก่อน 2026-10-26)
} as const;
type Key = (typeof BUFF_VFX)[keyof typeof BUFF_VFX];   // eye | gun | dual | hermit
export const isBuffSkill = (id: string): boolean => Object.prototype.hasOwnProperty.call(BUFF_VFX, id);

/** ส่วนของ View ที่ต้องใช้ (โครงเดียวกับ GameScene.View) */
export interface BuffView { id: string; cls: ClassActor | null; body: Phaser.GameObjects.Sprite; inner: Phaser.GameObjects.Container; dir: string; dead: boolean }

/** ชื่อ texture แผ่นสไปรต์ของอาชีพ (ต้องตรงกับ actor.ts sheetKey) */
const sheetKey = (cls: string, variant = "") => `clssheet_${cls}${variant ? `_${variant}` : ""}`;

const DIR_KEY: Record<string, string> = { south: "S", "south-east": "SE", east: "E", west: "W", "south-west": "SW" };   // ทิศเหนือไม่มีตำแหน่งตา (เห็นแต่ออร่า)
const HINT_MS = 600;   // ข้อความ fx ที่มาหลัง cast ไม่เกินเท่านี้ = จังหวะใช้บัฟจริง (เริ่มเอฟเฟกต์ที่เฟรมเกิดผลของท่า)

interface Fx { start(): void; stop(): void; update(dt: number): void; draw(ctx: CanvasRenderingContext2D, sprite: HTMLCanvasElement, dir: string): void; drawBack?(ctx: CanvasRenderingContext2D, sprite: HTMLCanvasElement, dir: string): void; active: boolean }
interface State {
  key: Key; fx: Fx; W: number; sc: HTMLCanvasElement; sctx: CanvasRenderingContext2D;
  back: Phaser.GameObjects.Image | null; front: Phaser.GameObjects.Image; backTex: Phaser.Textures.CanvasTexture | null; frontTex: Phaser.Textures.CanvasTexture;
  own?: boolean;   // ตัวละครของเรา (ไม่นับในเพดานของผู้เล่นอื่น)
  fem?: boolean; tick?: number;   // ตัวหญิง: ตำแหน่งตาหาจากพิกเซลจริงของเฟรม (ไม่มีตารางต่อทิศ)
  host: Phaser.GameObjects.Container;   // inner ที่เก็บภาพไว้ (ตัวละครถูกสร้างใหม่ = ย้ายตามได้)
}

let seq = 0;

/** ตำแหน่งตา (หลายตา) ของตัวละครหญิงจากพิกเซลเฟรมที่แสดงอยู่: จุดตาจาก classEyeMask จับกลุ่มตามแกน x (ห่างเกิน 3 พิกเซล = คนละตา) → [x,y] กึ่งกลาง · ไม่เจอ (หันหลัง) = [] */
function eyeAnchors(d: ImageData): number[][] {
  const pts = [...classEyeMask(d)].map((i) => [i % d.width, Math.floor(i / d.width)]).sort((a, b) => a[0] - b[0]);
  const out: number[][] = [];
  let g: number[][] = [];
  const flush = () => { if (g.length) out.push([g.reduce((s, p) => s + p[0], 0) / g.length + 0.5, g.reduce((s, p) => s + p[1], 0) / g.length + 0.5]); g = []; };
  for (const p of pts) { if (g.length && p[0] - g[g.length - 1][0] > 3) flush(); g.push(p); }
  flush();
  return out.slice(0, 2);
}

export function createBuffVfx(scene: Phaser.Scene, getView: (id: string) => BuffView | undefined) {
  const skill = createSkillVfx(scene, (id) => getView(id) as unknown as SkillView | undefined);   // ท่าสกิลที่วาดตัวละครเอง (หมัดยักษ์) อยู่ในก้อนเดียวกัน
  const states = new Map<string, State>();
  const hints = new Map<string, { at: number; wait: number }>();
  const timers = new Map<string, Phaser.Time.TimerEvent>();
  const lists = new Map<string, readonly { k: string }[]>();   // รายการสถานะล่าสุดของแต่ละตัว (ตัวละครที่สไปรต์อาชีพโหลดทีหลังใช้ซ้ำได้)

  const clsOf = (key: Key): { fx: Fx; W: number } => key === "eye" ? { fx: new EyeFlameBuff(7 + (seq++ % 5)) as unknown as Fx, W: 64 } : { fx: new ClassBuffVfx(key, 11 + (seq++ % 5)) as unknown as Fx, W: key === "dual" ? 64 : 68 };

  function destroyState(id: string) {
    const s = states.get(id);
    if (!s) return;
    s.back?.destroy(); s.front.destroy();
    for (const t of [s.backTex, s.frontTex]) if (t) scene.textures.remove(t.key);
    states.delete(id);
  }

  function begin(id: string, key: Key) {
    const v = getView(id);
    if (!v || !v.cls || !v.body.active) return;
    let s = states.get(id);
    if (s && s.key === key && s.fx.active) { const f = s.fx as unknown as { on: boolean; fade: number }; f.on = true; f.fade = 1; return; }   // ต่ออายุ: ไม่ปะทุซ้ำ
    destroyState(id);
    const own = isOwnId(scene, id);
    if (!own) { let n = 0; for (const x of states.values()) if (!x.own) n++; if (n >= OTHERS_AURA_MAX) return; }   // เอฟเฟกต์บัฟคนอื่นเต็มแล้ว = ไม่วาด (เหมือนสกิลคนอื่น OTHERS_FX_MAX)
    const { fx, W } = clsOf(key);
    const sc = document.createElement("canvas"); sc.width = sc.height = W;
    const sctx = sc.getContext("2d", { willReadFrequently: true })!; sctx.imageSmoothingEnabled = false;
    const mk = (suffix: string) => scene.textures.createCanvas(`bfx_${id}_${++seq}${suffix}`, W, W)!;
    const frontTex = mk("f"), backTex = fx.drawBack ? mk("b") : null;
    const front = scene.add.image(0, 0, frontTex.key);
    const back = backTex ? scene.add.image(0, 0, backTex.key) : null;
    if (back) v.inner.addAt(back, v.inner.getIndex(v.body));
    v.inner.add(front);
    fx.start();
    s = { key, fx, W, sc, sctx, back, front, backTex, frontTex, host: v.inner, own, fem: v.cls.cls.endsWith("_f") };
    states.set(id, s);
  }

  function endFx(id: string) {
    timers.get(id)?.remove(false); timers.delete(id);
    const s = states.get(id);
    if (s && s.fx.active) s.fx.stop();   // จางใน 0.5 วินาที แล้ว update() ทิ้งเอง
  }

  /** รายการสถานะของ entity มีบัฟที่มีเอฟเฟกต์ไหม */
  function apply(id: string, list: readonly { k: string }[] | undefined) {
    if (list) lists.set(id, list); else lists.delete(id);
    skill.spirit(id, list?.find((x) => x.k === "dual_v2_b1" || x.k === "muay_v2_b1" || x.k === "gun_v2_b1" || x.k === "hermit_v2_b1" || x.k === "mage_arch_b1" || x.k === "mage_dark_b1" || x.k === "mage_elem_b1" || x.k === "twin_raja_b1" || x.k === "twin_garuda_b1" || x.k === "twin_naga_b1" || x.k === "gun_hawk_b1" || x.k === "gun_bull_b1" || x.k === "gun_cobra_b1" || x.k === "muay_tiger_b1" || x.k === "muay_chi_b1" || x.k === "muay_kacha_b1" || x.k === "shaman_v1_b1")?.k ?? null);   // ดาบวิญญาณคู่ (V2): ดาบลอยค้างตลอดอายุบัฟ
    skill.spirit(id, list?.some((x) => x.k === "shaman_v3_s1") ? "shaman_v3_s1" : null, false, "~y");   // ผียักษ์ดูดเลือด: ช่องแยก (ค้างพร้อมผีเฝ้ากาย/บัฟอื่นได้ · ผู้ใช้แจ้ง "ผียักษ์หาย")
    skill.summonTalisman(id, !!list?.some((x) => x.k === "shaman_v2_b1"));   // ยันต์สะกดผี (หมอผี): ยันต์วนบนตัวผีที่เรียก
    const hit = list?.find((x) => isBuffSkill(x.k));
    if (!hit) { endFx(id); return; }
    const key = BUFF_VFX[hit.k as keyof typeof BUFF_VFX];
    const h = hints.get(id);
    hints.delete(id);
    timers.get(id)?.remove(false);
    if (h && scene.time.now - h.at < HINT_MS && h.wait > 0) {   // เพิ่งใช้บัฟ: รอเฟรมเกิดผลของท่า แล้วค่อยปะทุ
      const ex = states.get(id);
      if (!ex || !ex.fx.active) timers.set(id, scene.time.delayedCall(h.wait, () => { timers.delete(id); begin(id, key); }));
      else begin(id, key);
      return;
    }
    begin(id, key);
  }

  return {
    isBuff: isBuffSkill,
    isSkill: skill.isSkill,
    /** โหลดแผ่นท่าสกิลตัวหญิง (เรียกเมื่อมีผู้เล่นหญิงมีอาชีพในฉาก) */
    warmFemale: skill.warmFemale,
    /** สกิลเลือกจุดลงเอง (มณฑลแสง): คืนระยะ/รัศมี (ช่อง) · ไม่ใช่ = null */
    ground: (id: string): { range: number; radius: number } | null => { const g = (SKILL_BURST as Record<string, { range: number; radius: number }>)[id]; return g ? { range: g.range, radius: g.radius } : null; },
    /** สกิลยิงรัวตามเฟรม (ท่าสกิลของอาชีพเล่นจนจบ · hit ทุกนัดออกทันที) */
    isSpray: (id: string): boolean => Object.prototype.hasOwnProperty.call(SKILL_SPRAY, id) || !!(SKILL_CHAIN as Record<string, { anim?: true }>)[id]?.anim || Object.prototype.hasOwnProperty.call(SKILL_DASH_LINE, id),
    /** ท่าสกิลของนักมวย (หมัดยักษ์): คืน ms ถึงจังหวะกระแทก · null = เล่นไม่ได้ */
    othersFull: skill.othersFull,
    playSkill: skill.play as (id: string, skillId: string, dx: number, tw?: { x: number; y: number }, ground?: boolean, extra?: { tg?: { x: number; y: number; el?: string }[]; own?: boolean; land?: { x: number; y: number } }) => number | null,
    /** สกิลฝนกระสุน: ถ้า id นี้ใช่ เล่นภาพกระสุนตก (x,y = จุดเป้า พิกเซลโลก) แล้วคืน true */
    playRain(id: string, x: number, y: number, shots: number, radiusPx: number): boolean {
      const c = (SKILL_RAIN as Record<string, { flightMs: number; gapMs: number }>)[id];
      if (!c) return false;
      skill.rain(x, y, shots, c.flightMs, c.gapMs, radiusPx);
      return true;
    },
    isRain: (id: string): boolean => Object.prototype.hasOwnProperty.call(SKILL_RAIN, id),
    faceSkill: skill.face,
    /** GameScene.cast: ท่าบัฟของ src ถูกเล่น · wait = ms ถึงเฟรมเกิดผล */
    hint(id: string, wait: number) { hints.set(id, { at: scene.time.now, wait }); },
    /** สไปรต์อาชีพของ id เพิ่งพร้อม: ถ้ามีบัฟค้างอยู่ให้เริ่มเอฟเฟกต์ */
    refresh(id: string) { const l = lists.get(id); if (l) apply(id, l); },
    onMsg(m: ServerMsg) {
      switch (m.t) {
        case "welcome": for (const id of lists.keys()) skill.summonTalisman(id, false); lists.clear(); for (const id of [...states.keys()]) { destroyState(id); } for (const e of m.entities) if (e.fx) apply(e.id, e.fx); break;
        case "spawn": if (m.e.fx) apply(m.e.id, m.e.fx); break;
        case "fx": apply(m.id, m.list); break;
        case "die": case "despawn": skill.summonTalisman(m.id, false); timers.get(m.id)?.remove(false); timers.delete(m.id); lists.delete(m.id); destroyState(m.id); break;
        default: break;
      }
    },
    update(dtMs: number) {
      // กันภาพค้างทั้งเกม: ข้อผิดพลาดในเอฟเฟกต์ห้ามหลุดไปขัด update ของฉาก (ลูป Phaser หยุด → ภาพนิ่งแต่เสียง/EXP จาก server ยังเข้า) · พลาดแล้วเลิกเอฟเฟกต์ทั้งหมดและคืนตัวละคร
      try { skill.update(dtMs); } catch (e) { console.error("skillVfx", e); try { skill.clear(); } catch { /* ทิ้ง */ } }
      heatTick();
      if (!states.size) return;
      const dt = Math.min(0.05, dtMs / 1000);
      let n = 0;
      try {
      for (const [id, s] of [...states]) {
        const v = getView(id);
        if (!v || !v.body.active) { destroyState(id); continue; }
        s.fx.update(dt);
        if (!s.fx.active) { destroyState(id); continue; }
        // ตัวละครใช้ท่าจากแผ่นอาชีพเท่านั้น (ตอนแดช/สลบ/ภาพอื่น ซ่อนไว้ชั่วคราว)
        const body = v.body, ok = !!v.cls && !v.dead && body.texture.key === sheetKey(v.cls.cls, v.cls.variant) && body.visible;
        s.front.setVisible(ok); s.back?.setVisible(ok);
        if (!ok) continue;
        if (s.host !== v.inner) { s.host = v.inner; v.inner.add(s.front); if (s.back) v.inner.addAt(s.back, v.inner.getIndex(body)); }
        if (!heatDraw(n++) || !fxRedraw(scene, !!s.own, body, n)) { for (const im of [s.back, s.front]) if (im) im.setPosition(body.x, body.y).setOrigin(body.originX, body.originY).setScale(body.scaleX, body.scaleY); continue; }   // มือถือ: วาดออร่าใหม่ทุก 2 เฟรม (ตำแหน่งตามตัวทุกเฟรม)
        // วาดเฟรมปัจจุบันของตัวละคร (ตามทิศกลับภาพจริง) ลง canvas ชั่วคราว แล้วให้เอฟเฟกต์อ่านพิกเซล
        const f = body.frame, img = body.texture.getSourceImage() as CanvasImageSource, W = s.W;
        s.sctx.clearRect(0, 0, W, W);
        s.sctx.save();
        if (body.flipX) { s.sctx.translate(W, 0); s.sctx.scale(-1, 1); }
        if (f.cutWidth !== W) { const o = Math.round((f.cutWidth - W) / 2); s.sctx.drawImage(img, f.cutX + o, f.cutY + o, W, W, 0, 0, W, W); }   // มวยหญิง: เซลล์ 68 → ตัดกลาง 64 (เท้าแถว 53 เหมือนชาย)
        else s.sctx.drawImage(img, f.cutX, f.cutY, f.cutWidth, f.cutHeight, 0, 0, W, W);
        s.sctx.restore();
        const dir = DIR_KEY[v.dir] ?? "N";
        if (s.fem && ((s.tick = (s.tick ?? 0) + 1) % 4 === 1)) (s.fx as unknown as { eyeOverride: number[][] | null }).eyeOverride = eyeAnchors(s.sctx.getImageData(0, 0, W, W));
        if (s.back && s.backTex) { const c = s.backTex.getContext(); c.clearRect(0, 0, W, W); s.fx.drawBack!(c, s.sc, dir); s.backTex.refresh(); }
        const fc = s.frontTex.getContext(); fc.clearRect(0, 0, W, W); s.fx.draw(fc, s.sc, dir); s.frontTex.refresh();
        for (const im of [s.back, s.front]) if (im) im.setPosition(body.x, body.y).setOrigin(body.originX, body.originY).setScale(body.scaleX, body.scaleY);
      }
      } catch (e) { console.error("buffVfx", e); try { for (const id of [...states.keys()]) destroyState(id); } catch { /* ทิ้ง */ } }
    },
    drop(id: string) { skill.drop(id); timers.get(id)?.remove(false); timers.delete(id); hints.delete(id); lists.delete(id); destroyState(id); },
    clear() { skill.clear(); for (const t of timers.values()) t.remove(false); timers.clear(); hints.clear(); lists.clear(); for (const id of [...states.keys()]) destroyState(id); },
    /** เทสต์/ดีบัก */
    get activeIds(): string[] { return [...states.keys()]; },
  };
}
export type BuffVfx = ReturnType<typeof createBuffVfx>;
