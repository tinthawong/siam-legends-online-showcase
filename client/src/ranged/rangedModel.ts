// ตรรกะล้วนของกระสุน/ลำแสง (ไม่ใช้ Phaser · เทสต์ด้วย node ได้): ใครยิงด้วยสีอะไร เวลาบินเท่าไร
// โหลดด้วย dynamic import หลัง ?ranged=1 เท่านั้น — main chunk ห้าม import ไฟล์ในโฟลเดอร์ ranged/ (ใช้ import type ได้)
import { PROJECTILE_PX_PER_SEC } from "../../../shared/rangedConfig";
import { PLAYER_RANGE, cheb } from "../../../shared/constants";

export interface ShotStyle { core: number; glow: number; tail: number; radius: number }
/** สีกระสุนต่ออาชีพ: ปืน = เหลือง · ฤๅษี = ฟ้าขาว (ภาพวาดด้วยโค้ด ไม่มีอาร์ตใหม่) */
export const SHOT_STYLE: Readonly<Record<string, ShotStyle>> = {
  gun: { core: 0xfff3b0, glow: 0xffc62a, tail: 0xffe27a, radius: 3 },
  mage: { core: 0xffffff, glow: 0x7fd0ff, tail: 0xbfe8ff, radius: 4 },
  shaman: { core: 0xe9fbff, glow: 0x4db8ff, tail: 0x2a6fd8, radius: 3 },   // หมอผี: ลูกไฟวิญญาณสีฟ้า (วาดแบบ ShamanBolt ใน rangedFx · สีนี้ใช้แค่บอกว่ายิงไกล)
};

/** หมอผี: จุดมือที่ปล่อยลูกไฟ (px จากจุดกลางเท้า) ต่อทิศที่หัน — ตาราง hand ของ shaman_skills_pack (hero_meta.json ท่า attack) ตรงกับมือในสไปรต์เกม */
export const SHAMAN_HAND: Readonly<Record<string, readonly [number, number]>> = {
  east: [17, -21], "south-east": [-20, -24], south: [-19, -25], "south-west": [20, -24],
  west: [-17, -21], "north-west": [-14, -24], north: [14, -24], "north-east": [14, -24],
};
/** ความเร็วลูกไฟหมอผี (px/วินาที) เท่า ShamanBolt ในแพ็ก (ช้ากว่ากระสุนปืน/ฤๅษี · ภาพเท่านั้น server ไม่รอ) */
export const SHAMAN_BOLT_PX_PER_SEC = 230;

/** อาชีพนี้ยิงกระสุนไหม: มีสีกำหนดเฉพาะสายยิง (gun/mage) · ไม่ import classes.json เพื่อไม่ให้ข้อมูลอาชีพแยกออกจาก chunk หน้าเลือกอาชีพ — ระยะจริง server ตัดสิน */
export function shotStyleOf(cls: string | null | undefined): ShotStyle | null {
  return cls ? SHOT_STYLE[cls] ?? null : null;
}

/** ต้องปล่อยกระสุนไหม: อาชีพยิงไกล และเป้าอยู่ห่างกว่าประชิด (ช่อง) — ปืนที่ตีประชิดด้วยพานท้ายไม่มีกระสุน */
export function isShot(cls: string | null | undefined, ax: number, ay: number, bx: number, by: number): boolean {
  return !!shotStyleOf(cls) && (cls === "shaman" || cheb(ax, ay, bx, by) > PLAYER_RANGE);   // หมอผียิงลูกไฟจากมือทุกครั้ง แม้เป้าติดตัว (แบบ shaman_skills_pack)
}

/** เวลาบิน (ms) ที่ความเร็วคงที่ · ระยะ 0 ยังบินอย่างน้อย 1 ms (ไม่คืน 0 เพราะ 0 = ไม่มีกระสุน) */
export function flightMs(distPx: number, pxPerSec: number = PROJECTILE_PX_PER_SEC): number {
  return Math.max(1, Math.round((Math.max(0, distPx) / pxPerSec) * 1000));
}
