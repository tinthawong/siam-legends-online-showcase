// หมอผี: เวลาดาเมจ/เวลาผีเกิด "ตรงเฟรม" — รันโมดูลเอฟเฟกต์ตัวเดียวกับที่ client วาด (shared/shamanVfx.js) แบบไม่วาดภาพ
// ด้วยตำแหน่งเป้าจริง แล้วอ่านเวลาที่โมดูลแจ้ง onHit / onSummon (ผู้ใช้สั่ง 2026-10-28 "ดาเมจตรงเฟรม เช็คให้ละเอียด")
// โมดูลสุ่มด้วย seed คงที่และไม่ขึ้นกับการวาด → server กับ client ได้เวลาเดียวกัน (client 60 fps · ต่างกันไม่เกินหนึ่งเฟรม)
import { ShamanVfx } from "./shamanVfx.js";
import "./shamanV3.js";   // สกิลขั้น 3 (devour/ritual/ghost_parade/kuman_buff/blood_yaksha) ลงทะเบียนเข้าโมดูลเดียวกัน

/** id สกิล → ชื่อเอฟเฟกต์ในโมดูล (client/src/classSprites/skillVfx.ts ใช้แมปเดียวกัน) */
// ฝูงผีพราย (phrai) / พิธีเรียกปอบ (pop) ถูกแทนด้วยวิญญาณหิวกระหาย / คำสาปทุกข์ทรมาน (ผู้ใช้สั่ง 2026-10-29) → ใช้เอฟเฟกต์สายมนตร์ดำ (SHAMAN_DARK_FX ใน pathFxConfig.ts) · โมดูลยังมี phrai/pop
export const SHAMAN_SKILL_FX: Readonly<Record<string, string>> = {
  shaman_v1_a1: "kuman", shaman_v1_a2: "phong", shaman_v1_b1: "guard",
  shaman_v3_a1: "devour", shaman_v3_a2: "ritual", shaman_v3_a3: "ghost_parade", shaman_v3_b1: "kuman_buff",   // ขั้น 3 (shaman_v3_pack 2026-10-29)
  shaman_v2_a1: "horde", shaman_v2_a2: "vengeful", shaman_v2_b1: "talisman",
};
/** ระยะที่เอฟเฟกต์วิ่งได้ (px) · ความสูงกลางตัวเป้า (px) — client ส่งค่าเดียวกันให้โมดูล */
export const SHAMAN_FX_REACH = 7 * 32, SHAMAN_FX_TARGET_Y = 16;
/** seed สุ่มของโมดูล: client ต้องใช้ค่าเดียวกัน (ผีพราย/ผีอาฆาตสุ่มจังหวะ — seed ต่าง = เวลาโดนต่าง) */
export const SHAMAN_FX_SEED = 5;
const STEP = 1 / 60, SEED = SHAMAN_FX_SEED;
/** ภาพประกอบที่ client โหลด (client/src/classSprites/vfx/shamanSkill.ts) — โมดูลเลือกทาง/ตำแหน่ง/ปริมาณควันตาม "มีภาพไหม" (เช่น ตำแหน่งปอบ · หัวผีอาฆาต)
 *  server ไม่วาด จึงส่งแค่ธงว่ามีครบ ให้คิดแบบเดียวกับ client ที่โหลดภาพเสร็จแล้ว (ส่วนคำนวณเช็คแค่มี/ไม่มี ไม่ใช้ขนาดภาพ) */
export const SHAMAN_FX_ASSET_KEYS = ["phongAnim", "popAnim", "guard", "phrai", "phong", "pop", "vhead", "talis", "yaksha", "yaksha8"] as const;
const AS: Record<string, unknown> = Object.fromEntries(SHAMAN_FX_ASSET_KEYS.map((k) => [k, true]));

type Ev = { index: number; ms: number; power?: number };
function run(fx: string, targets: { x: number; y: number }[]): { hits: Ev[]; summons: Ev[] } {
  const hits: Ev[] = [], summons: Ev[] = [], skip = ShamanVfx.SKIP[fx] ?? 0;
  const ms = (t: number) => Math.max(0, Math.round((t - skip) * 1000));
  const v = new ShamanVfx(fx, SEED, {
    targets: targets.length ? targets : [{ x: 44, y: SHAMAN_FX_TARGET_Y }], primaryFirst: true, showSummon: false, loop: false, noHitStop: true, assets: AS, reach: SHAMAN_FX_REACH,
    onHit: (e: { index: number; t: number; power?: number; drain?: number }) => { if (e.drain !== undefined && !e.power) return; hits.push({ index: Math.max(0, e.index), ms: ms(e.t), ...(e.power !== undefined ? { power: e.power } : {}) }); },   // drain (index 99 power 0) = จังหวะภาพดูดเลือด ไม่ใช่ดาเมจ (ดูดเลือดจริงคิดจาก lifestealPct ตอนโดน)
    onSummon: (e: { index: number; t: number }) => summons.push({ index: e.index, ms: ms(e.t) }),
  });
  v.start();
  for (let k = 0; v.running && k < 1200; k++) v.update(STEP);
  return { hits, summons };
}

/** เวลาโดนของแต่ละจังหวะ (ms นับจากกด) · index = ลำดับเป้าใน targets (ตัวแรก = เป้าหลัก) · x = พิกเซลข้างหน้าผู้ร่าย */
export const shamanHits = (fx: string, aheadPx: number[]): Ev[] => run(fx, aheadPx.map((x) => ({ x: Math.round(x), y: SHAMAN_FX_TARGET_Y }))).hits;

const summonCache = new Map<string, number[]>();
/** เวลาผีเกิดของสกิลเรียกผี (ms นับจากกด เรียงตามตนที่ 1, 2, …) · ไม่ขึ้นกับเป้า */
export function shamanSummonMs(fx: string): number[] {
  let c = summonCache.get(fx);
  if (!c) { c = run(fx, []).summons.sort((a, b) => a.index - b.index).map((e) => e.ms); summonCache.set(fx, c); }
  return c;
}
