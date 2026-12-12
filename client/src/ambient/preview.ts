// หน้าพรีวิวแมพมีชีวิต (dev เท่านั้น · ไม่อยู่ใน build จริง): http://localhost:<พอร์ต vite>/ambient-preview.html
// ไม่ต้องล็อกอิน/เซิร์ฟเวอร์ · วาดพื้น + ของประดับแบบเดียวกับ GameScene.drawMap (ย่อ) แล้วต่อ createAmbient จริง
// พารามิเตอร์: ?map=himmapan-forest &level=off|low|high (off = เงาวงรีเดิม = ภาพ "ก่อน") &zoom=2 &x=1145 &y=360
//   &t=4000 (มิลลิวินาทีก่อนตั้ง title = READY ให้เครื่องถ่ายภาพรอ) &reduce=1 (ลดการเคลื่อนไหว) &renderer=canvas (ทดสอบ Canvas) &chars=0 (ไม่มีตัวจำลอง)
// ปุ่ม: ลากเมาส์ = เลื่อนกล้อง · ล้อเมาส์ = ซูม · 0/1/2 = โหลดใหม่ระดับ off/low/high
import Phaser from "phaser";
import { ARCH_BRIDGES, FLAT_PROPS, MIST_PROPS, PROP_SET_OF, getMap, isSolidProp } from "../../../shared/map";
import { TILE } from "../../../shared/constants";
import { ambCfgOf } from "./config";
import type { AmbLevel, AmbProp } from "./types";
import type { AmbientFx } from "./index";

const q = new URLSearchParams(location.search);
const MAP_ID = q.get("map") ?? "himmapan-forest";
const LEVEL: AmbLevel = (["off", "low", "high"] as const).find((l) => l === q.get("level")) ?? "high";
const num = (k: string, d: number) => { const v = Number(q.get(k)); return q.has(k) && Number.isFinite(v) ? v : d; };
const ZOOM = num("zoom", 2), CX = num("x", 1145), CY = num("y", 360), READY_MS = num("t", 4000);
const REDUCE = q.get("reduce") === "1";
const info = document.getElementById("amb-info");
const W0 = window as unknown as Record<string, unknown>;

type PropMeta = { width: number; height: number; anchor: { x: number; y: number }; shadowWidth: number };

function fail(msg: string, e?: unknown) {
  console.error(`[ambient-preview] ${msg}`, e);
  document.title = `ERROR: ${msg}`;
  if (info) info.textContent += `\n${msg}: ${e instanceof Error ? e.message : String(e ?? "")}`;
}

/** เงาวงรีนุ่มแบบเดิม (เหมือน shadow_soft ใน GameScene.makeTextures) 64×20 */
function softEllipse(): HTMLCanvasElement {
  const cv = document.createElement("canvas");
  cv.width = 64; cv.height = 20;
  const cx = cv.getContext("2d")!;
  cx.translate(32, 10);
  cx.scale(1, 10 / 32);
  const gr = cx.createRadialGradient(0, 0, 0, 0, 0, 32);
  gr.addColorStop(0, "rgba(0,0,0,0.35)");
  gr.addColorStop(0.6, "rgba(0,0,0,0.22)");
  gr.addColorStop(1, "rgba(0,0,0,0)");
  cx.fillStyle = gr;
  cx.beginPath(); cx.arc(0, 0, 32, 0, Math.PI * 2); cx.fill();
  return cv;
}

class PreviewScene extends Phaser.Scene {
  private gm = getMap(MAP_ID);
  private amb: AmbientFx | null = null;
  private fpsAcc = 0; private fpsN = 0; private fpsT = 0;

  constructor() { super("ambient-preview"); }

  preload() {
    this.load.image("amb_pv_ground", `/maps/${MAP_ID}/ground.webp`);
    const sets = new Set<string>();
    for (const p of this.gm.props) {
      const set = PROP_SET_OF[p.kind];
      if (!set || ARCH_BRIDGES.has(p.kind)) continue;
      sets.add(set);
      if (!this.textures.exists(`prop_${p.kind}`)) this.load.image(`prop_${p.kind}`, `/sprites/props/${set}/${p.kind}.png`);
    }
    for (const set of sets) this.load.json(`props_${set}`, `/sprites/props/${set}/props.json`);
    this.load.on("loaderror", (f: Phaser.Loader.File) => console.warn("[ambient-preview] โหลดไม่ได้", f.src));
  }

  async create() {
    const W = this.gm.W * TILE, H = this.gm.H * TILE;
    const meta = Object.assign({}, ...[...new Set(this.gm.props.map((p) => PROP_SET_OF[p.kind]))].map((s) => (s && this.cache.json.get(`props_${s}`)) || {})) as Record<string, PropMeta>;
    const cfg = ambCfgOf(MAP_ID);
    const cs = LEVEL !== "off" ? cfg?.castShadow ?? null : null;
    const shadowMod = cs ? await import("./castShadow").catch((e) => { fail("โหลด castShadow ไม่ได้", e); return null; }) : null;

    // พื้น: คัดลอกภาพพื้นลง canvas แล้วอบเงา (เหมือน map_ground ในเกม)
    const ground = document.createElement("canvas");
    ground.width = W; ground.height = H;
    const g = ground.getContext("2d")!;
    if (this.textures.exists("amb_pv_ground")) g.drawImage(this.textures.get("amb_pv_ground").getSourceImage() as HTMLImageElement, 0, 0, W, H);
    else { g.fillStyle = "#2c4a2a"; g.fillRect(0, 0, W, H); fail(`ไม่มีภาพพื้น maps/${MAP_ID}/ground.webp`); }
    const ell = softEllipse();
    const ellipse = (x: number, y: number, w: number, a: number) => {
      if (a <= 0) return;
      const h = Math.max(3, Math.round(w * 0.3));
      g.save(); g.globalAlpha = Math.min(1, a); g.imageSmoothingEnabled = true;
      g.drawImage(ell, x - w / 2, y - h / 2, w, h);
      g.restore();
    };
    let nCast = 0;
    for (const p of this.gm.props) {
      const m = meta[p.kind];
      if (!m || ARCH_BRIDGES.has(p.kind) || FLAT_PROPS.has(p.kind) || MIST_PROPS.has(p.kind) || !this.textures.exists(`prop_${p.kind}`)) continue;
      const sw = m.shadowWidth * p.scale;
      if (cs && shadowMod && !shadowMod.castShadowSkip(p.kind, cs)) {
        const src = this.textures.get(`prop_${p.kind}`).getSourceImage() as HTMLImageElement;
        g.imageSmoothingEnabled = true;
        shadowMod.drawCastShadow(g, src, { x: 0, y: 0, w: src.width, h: src.height }, { x: m.anchor.x, y: m.anchor.y + 1 }, p.px, p.py, p.scale, p.flip, cs);
        nCast++;
        if (m.shadowWidth > 0) ellipse(p.px, p.py, sw, cs.contact);
      } else if (m.shadowWidth > 0) ellipse(p.px, p.py, sw, 1);
    }
    if (this.textures.exists("amb_pv_map")) this.textures.remove("amb_pv_map");
    this.textures.addCanvas("amb_pv_map", ground);
    this.add.image(0, 0, "amb_pv_map").setOrigin(0, 0).setDepth(-3);

    // ของประดับ: จุดยึด = anchor (เหมือน GameScene.drawMap) · ย่อ/ขยายด้วย setScale (เกมจริงใช้ texture ย่อล่วงหน้า)
    const props: AmbProp[] = [];
    for (const p of this.gm.props) {
      const m = meta[p.kind], key = `prop_${p.kind}`;
      if (!m || ARCH_BRIDGES.has(p.kind) || !this.textures.exists(key)) continue;
      const block = !FLAT_PROPS.has(p.kind) && (isSolidProp(p.kind) || PROP_SET_OF[p.kind] !== "set1");
      const depth = MIST_PROPS.has(p.kind) ? 89000 : block ? p.py - 8 : -1;
      if (Math.abs(p.scale - 1) > 0.01) this.textures.get(key).setFilter(Phaser.Textures.FilterMode.LINEAR);
      const img = this.add.image(p.px, p.py, key).setOrigin(m.anchor.x / m.width, (m.anchor.y + 1) / m.height)
        .setScale(p.scale).setFlipX(p.flip).setDepth(depth);
      props.push({ img, kind: p.kind, x: p.px, y: p.py, scale: p.scale, flip: p.flip });
    }

    // กล้อง
    const cam = this.cameras.main;
    cam.setBounds(0, 0, W, H).setZoom(ZOOM).centerOn(CX, CY);
    this.bindControls(cam);

    // ตัวละครจำลอง (วงกลมสี + เงาวงรี) ไว้เทียบขนาด
    if (q.get("chars") !== "0") {
      const pts: [number, number, number][] = [[CX - 40, CY + 10, 0xe85d5d], [CX + 10, CY + 30, 0x5d9be8], [CX + 55, CY - 5, 0xf0c94a]];
      for (const [x, y, c] of pts) {
        this.add.ellipse(x, y, 22, 8, 0x000000, 0.4).setDepth(-0.5);
        this.add.circle(x, y - 12, 9, c).setStrokeStyle(1.5, 0x20140a).setDepth(y);
        this.add.circle(x, y - 26, 6, 0xf2c9a0).setStrokeStyle(1.5, 0x20140a).setDepth(y + 0.1);
      }
    }

    // เอฟเฟกต์แมพจริง (โหลดแบบ dynamic: ชั้นไหนยังไม่เสร็จ = หน้าแสดงภาพ "ก่อน" ต่อได้)
    let ambMsg = "off";
    if (LEVEL !== "off") {
      try {
        const [{ createAmbient }, { ensureAmbTextures }] = await Promise.all([import("./index"), import("./textures")]);
        ensureAmbTextures(this);
        this.amb = createAmbient(this, { mapId: MAP_ID, W, H, props, level: LEVEL, reduceMotion: REDUCE });
        ambMsg = this.amb ? LEVEL : "ไม่มีค่าตั้งแมพนี้";
      } catch (e) { ambMsg = "พัง"; fail("createAmbient พัง", e); }
    }
    W0.__ambPreview = { scene: this, amb: this.amb, props };
    this.infoBase = `${MAP_ID} · ระดับ ${LEVEL} (${ambMsg}) · เงาทอด ${nCast} ชิ้น · ${this.game.renderer.type === Phaser.CANVAS ? "Canvas" : "WebGL"}`;
    if (info) info.textContent = this.infoBase;
    setTimeout(() => { if (!document.title.startsWith("ERROR")) document.title = "READY"; }, READY_MS);
  }

  private infoBase = "";

  private bindControls(cam: Phaser.Cameras.Scene2D.Camera) {
    this.input.on("pointermove", (p: Phaser.Input.Pointer) => {
      if (!p.isDown) return;
      cam.scrollX -= (p.x - p.prevPosition.x) / cam.zoom;
      cam.scrollY -= (p.y - p.prevPosition.y) / cam.zoom;
    });
    this.input.on("wheel", (_p: unknown, _o: unknown, _dx: number, dy: number) => {
      cam.setZoom(Phaser.Math.Clamp(cam.zoom * (dy > 0 ? 0.9 : 1.1), 0.5, 4));
    });
    this.input.keyboard?.on("keydown", (e: KeyboardEvent) => {
      const lv = ({ "0": "off", "1": "low", "2": "high" } as Record<string, string>)[e.key];
      if (!lv) return;
      const u = new URL(location.href);
      const c = cam.worldView;
      u.searchParams.set("level", lv);
      u.searchParams.set("x", String(Math.round(c.centerX))); u.searchParams.set("y", String(Math.round(c.centerY)));
      u.searchParams.set("zoom", String(Math.round(cam.zoom * 100) / 100));
      location.href = u.toString();
    });
  }

  update(time: number, delta: number) {
    if (this.amb) this.amb.update(time, Math.min(delta, 100), this.cameras.main.worldView);
    this.fpsAcc += delta; this.fpsN++;
    if (time - this.fpsT > 500 && info && this.infoBase) {
      this.fpsT = time;
      info.textContent = `${this.infoBase}\nfps ${Math.round((1000 * this.fpsN) / Math.max(1, this.fpsAcc))} · วัตถุ ${this.children.length}`;
      this.fpsAcc = 0; this.fpsN = 0;
    }
  }
}

window.addEventListener("error", (e) => fail("error", e.error ?? e.message));
window.addEventListener("unhandledrejection", (e) => fail("promise", e.reason));
new Phaser.Game({
  type: q.get("renderer") === "canvas" ? Phaser.CANVAS : Phaser.AUTO,
  parent: document.body,
  width: innerWidth, height: innerHeight,
  backgroundColor: "#000000",
  pixelArt: true,
  scale: { mode: Phaser.Scale.RESIZE },
  scene: PreviewScene,
});
