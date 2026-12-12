// ตัวรวมชั้นเอฟเฟกต์แมพ (แมพมีชีวิต · สัญญา client/src/ambient/types.ts · ค่าต่อแมพ config.ts)
// GameScene สร้างตอนเข้าแมพ (ระดับ ≠ off และแมพมีค่าตั้ง) · ทำลายตอนออกแมพ/เปลี่ยนระดับ · เรียก update ทุกเฟรม
// ชั้นไหนพังตอนสร้าง/อัปเดต = ปิดเฉพาะชั้นนั้น (เกมเล่นต่อได้ ไม่ล้ม)
import type Phaser from "phaser";
import { ambCfgOf } from "./config";
import type { AmbCtx, AmbLayer, AmbOnLevel, AmbProp } from "./types";
import { ensureAmbTextures } from "./textures";
import { createClouds } from "./clouds";
import { createSparkles } from "./sparkles";
import { createAir } from "./air";
import { createSway } from "./sway";
import { createLights } from "./lights";
import { createWater } from "./water";
import { screenResting } from "../ui/screenRest";

export interface AmbientFx { readonly level: AmbOnLevel; update(time: number, dt: number, view: Phaser.Geom.Rectangle): void; destroy(): void }
export interface AmbientOpts { mapId: string; W: number; H: number; props: readonly AmbProp[]; level: AmbOnLevel; reduceMotion: boolean }

/** แมพนี้มีเอฟเฟกต์ไหม (ไม่มีค่าตั้ง = ไม่มี) */
export const hasAmbient = (mapId: string): boolean => !!ambCfgOf(mapId);

export function createAmbient(scene: Phaser.Scene, o: AmbientOpts): AmbientFx | null {
  const cfg = ambCfgOf(o.mapId);
  if (!cfg) return null;
  ensureAmbTextures(scene);
  const ctx: AmbCtx = { scene, mapId: o.mapId, W: o.W, H: o.H, level: o.level, props: o.props, cfg, data: cfg.data ?? null, reduceMotion: o.reduceMotion };
  const layers: { name: string; l: AmbLayer }[] = [];
  const make = (name: string, f: (c: AmbCtx) => AmbLayer | null) => {
    try { const l = f(ctx); if (l) layers.push({ name, l }); } catch (e) { console.error(`[ambient] สร้าง ${name} ไม่ได้`, e); }
  };
  make("clouds", createClouds);
  make("sparkles", createSparkles);
  make("water", createWater);
  make("lights", createLights);
  make("sway", createSway);
  make("air", createAir);
  let dead = false;
  return {
    level: o.level,
    update(time, dt, view) {
      if (dead || document.hidden || screenResting()) return;
      for (let i = layers.length - 1; i >= 0; i--) {
        try { layers[i].l.update(time, dt, view); }
        catch (e) { console.error(`[ambient] ${layers[i].name} พัง ปิดชั้นนี้`, e); try { layers[i].l.destroy(); } catch { /* ไม่สน */ } layers.splice(i, 1); }
      }
    },
    destroy() {
      if (dead) return;
      dead = true;
      for (const x of layers) { try { x.l.destroy(); } catch { /* ไม่สน */ } }
      layers.length = 0;
    },
  };
}
