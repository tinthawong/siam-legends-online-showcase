// ชนิดของโมดูลเอฟเฟกต์หมอผี (shared/shamanVfx.js) — ใช้เท่าที่เกมเรียก
export interface ShamanHit { skill: string; index: number; x: number; y: number; power: number; t: number }
export interface ShamanSummon { skill: string; index: number; x: number; y: number; t: number }
export declare class ShamanVfx {
  constructor(skill: string, seed?: number, opts?: Record<string, unknown>);
  static readonly DURATION: Record<string, number>;
  static readonly SKIP: Record<string, number>;
  static readonly IDX: Record<string, number>;
  static readonly HP: Record<string, [number, number]>;   // มือ/จุดปล่อยเอฟเฟกต์ต่อชื่อท่า (ช่อง 64)
  static readonly NAMES: Record<string, string>;
  static assets: Record<string, unknown> | null;
  t: number; running: boolean; duration: number; active: boolean;
  shake: { x: number; y: number }; offset: { x: number; y: number }; spriteAlpha: number;
  screenFx: { flash: number; tint: string; desat: number; dim: number; skyDim: number };
  start(): void; stop(): void; update(dt: number): void;
  drawBack(ctx: CanvasRenderingContext2D): void; draw(ctx: CanvasRenderingContext2D): void;
  poseKey(): string; poseBlend(): { from: string; to: string; mix: number };
  setTargets(list: { x: number; y: number }[]): void;
}
