// เลือกทิศ/ท่าของสไปรต์รายอาชีพ — ตรรกะล้วน (ไม่ใช้ Phaser) เทสต์ด้วย node ได้
import type { AnimLeaf, ClassAnimsFile, ClassCfg, Side } from "./types";

// ทิศฝั่งตะวันตก = ภาพทิศตะวันออกกลับซ้าย-ขวา (ตรงกับ MIRROR ใน ../sprites.ts · คัดลอกไว้เพื่อให้เทสต์ node ไม่ต้องลากไฟล์อื่น)
const MIRROR: Record<string, string> = {
  west: "east", east: "west",
  "south-west": "south-east", "south-east": "south-west",
  "north-west": "north-east", "north-east": "north-west",
};
// องศาบนจอ (แกน y ชี้ลง): east 0, south-east 45, south 90 …
const ANG: Record<string, number> = {
  east: 0, "south-east": 45, south: 90, "south-west": 135, west: 180, "north-west": 225, north: 270, "north-east": 315,
};
const circ = (a: number) => { const d = Math.abs(a) % 360; return d > 180 ? 360 - d : d; };

export const sideOfDir = (dir: string, prev: Side): Side => (dir.includes("east") ? "right" : dir.includes("west") ? "left" : prev);

/**
 * เลือกทิศของท่าที่มีให้ใกล้ทิศที่ขอที่สุด (ทิศฝั่งตะวันตก = กลับภาพฝั่งตะวันออก)
 *  - ทิศที่ขอมีในแผ่น/กลับภาพได้ = ใช้ตรง ๆ
 *  - ไม่มี (เช่นไม่มีทิศเหนือ) = ทิศใกล้สุด เหนือพอดีใช้ north-east ตาม side (ฝั่งที่หันล่าสุด)
 *  - ท่าที่มีทิศเดียว (สกิล/แดช = east) = ใช้ทิศนั้นทุกทิศ กลับภาพตาม side · ท่าที่มีแต่ south (แดชฤๅษี) = ใช้ south ไม่กลับ
 */
export function pickDir(avail: readonly string[], dir: string, side: Side): { dir: string; flip: boolean } | null {
  const want = ANG[dir];
  if (want === undefined) return null;
  let best: { dir: string; flip: boolean; score: [number, number, number] } | null = null;
  for (const a of avail) {
    const cands: [string, boolean][] = [[a, false]];
    if (MIRROR[a]) cands.push([MIRROR[a], true]);
    for (const [shown, flip] of cands) {
      const ang = ANG[shown];
      if (ang === undefined) continue;
      const horiz = shown.includes("west") ? "left" : shown.includes("east") ? "right" : null;
      const score: [number, number, number] = [circ(ang - want), horiz && horiz !== side ? 1 : 0, flip ? 1 : 0];
      if (!best || score[0] < best.score[0] || (score[0] === best.score[0] && (score[1] < best.score[1] || (score[1] === best.score[1] && score[2] < best.score[2]))))
        best = { dir: a, flip, score };
    }
  }
  return best ? { dir: best.dir, flip: best.flip } : null;
}

/** ท่านี้ของอาชีพ (ไม่มีในแผ่น → ใช้ท่าแทนตาม reuse) · ไม่มีเลย = null */
export function resolveAnim(cfg: ClassCfg, name: string): string | null {
  if (cfg.anims[name]) return name;
  const r = cfg.reuse[name];
  return r && cfg.anims[r] ? r : null;
}

export interface PickedAnim { anim: string; dir: string; flip: boolean; leaf: AnimLeaf }

/** เลือกท่า+ทิศ (ผ่าน reuse) พร้อมกลับภาพถ้าต้อง */
export function pickAnim(cfg: ClassCfg, name: string, dir: string, side: Side): PickedAnim | null {
  const anim = resolveAnim(cfg, name);
  if (!anim) return null;
  const dirs = Object.keys(cfg.anims[anim]);
  const d = pickDir(dirs, dir, side);
  return d ? { anim, dir: d.dir, flip: d.flip, leaf: cfg.anims[anim][d.dir] } : null;
}

/** สกิลนี้ใช้ท่าไหนของอาชีพ (id สกิล → ท่า → reuse → ท่าสำรอง) + เหตุการณ์ที่เฟรมเกิดผล · ไม่รู้จักสกิล/ไม่มีท่า = null */
export function resolveSkill(file: ClassAnimsFile, cfg: ClassCfg, skillId: string): { anim: string; event: string } | null {
  const pose = file.skillPose[skillId];
  if (!pose) return null;
  for (const cand of [pose, ...(file.skillFallback[pose] ?? [])]) {
    const anim = resolveAnim(cfg, cand);
    if (anim) return { anim, event: cfg.skillEvents[skillId] ?? "hit" };
  }
  return null;
}

/** เวลา (ms) จากเริ่มท่าถึงเฟรมที่ n (นับจาก 1) = เฟรมก่อนหน้าทั้งหมดรวม holds */
export function frameStartMs(leaf: AnimLeaf, n: number): number {
  let t = 0;
  for (let f = 1; f < n; f++) t += leaf.frameMs + (leaf.holds[String(f)] ?? 0);
  return t;
}
export function totalMs(leaf: AnimLeaf): number { return frameStartMs(leaf, leaf.frames + 1); }

/** เฟรมเกิดผลแรกของท่า (เหตุการณ์ที่ใช้จริงตามลำดับเฟรม) — ไม่มี = null */
export function firstEventFrame(leaf: AnimLeaf, kinds?: readonly string[]): { frame: number; event: string } | null {
  const fs = Object.keys(leaf.events).map(Number).sort((a, b) => a - b);
  for (const f of fs) { const ev = leaf.events[String(f)]; if (!kinds || kinds.includes(ev)) return { frame: f, event: ev }; }
  return null;
}
