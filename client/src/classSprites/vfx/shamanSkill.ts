// เอฟเฟกต์สกิลหมอผี: โมดูลเดียวกับที่ server ใช้หาเวลาดาเมจ (shared/shamanVfx.js · shared/shamanFx.ts) — ภาพตรงกับดาเมจทุกเฟรม
// ภาพประกอบ (ผีโพง/ปอบ/ผีเฝ้ากาย/ผีพราย) โหลดครั้งแรกที่ใช้ · ยังโหลดไม่เสร็จ = โมดูลวาดผีพิกเซลสำรองของตัวเอง
import { ShamanVfx } from "../../../../shared/shamanVfx.js";
import "../../../../shared/shamanV3.js";   // สกิลขั้น 3 (shaman_v3_pack) ลงทะเบียนเข้าโมดูลเดียวกับ server
// @ts-ignore ไฟล์ .js ไม่มี type — สไปรต์ปากผี/กะโหลก (window.__SPR.maw/skull) และขบวนผี (gskull/gphrai/gphong/gpob/gkra) ฝัง base64
import "../../vfx/shamanV3Spr_maw.js";
// @ts-ignore ไฟล์ .js ไม่มี type
import "../../vfx/shamanV3Spr_ghost.js";
import { SHAMAN_FX_ASSET_KEYS, SHAMAN_FX_SEED } from "../../../../shared/shamanFx";

const BASE = "sprites/class/shaman/fx/";
const FILES: Record<(typeof SHAMAN_FX_ASSET_KEYS)[number], string> = { phongAnim: "phong_anim.png", popAnim: "pop_anim.png", guard: "guard_s.png", phrai: "phrai_e.png", phong: "phong_e.png", pop: "pop_e.png", vhead: "vhead.png", talis: "talis.png", yaksha: "yaksha.png", yaksha8: "yaksha8.png" };   // yaksha/yaksha8 = ผียักษ์ดูดเลือด (ขั้น 3)   // vhead = หัวผีอาฆาต 8 ทิศ · talis = ยันต์หมุน (แพ็กใหม่ 2026-10-28)
let loading = false;
/** โหลดภาพประกอบล่วงหน้า (เรียกตอนเห็นหมอผีในแมพ) — โมดูลคิดตำแหน่งบางอย่างตาม "มีภาพไหม" เหมือน server ที่ถือว่ามีครบ */
export function loadAssets(): void {
  if (loading || typeof Image === "undefined") return;
  loading = true;
  const a: Record<string, unknown> = (ShamanVfx.assets ??= {});
  for (const [k, f] of Object.entries(FILES)) { const im = new Image(); im.onload = () => { a[k] = im; }; im.src = BASE + f; }   // ใส่เมื่อโหลดเสร็จ (drawImage ภาพที่ยังไม่พร้อม/เสียไม่ได้)
}

/** แถบท่าหมอผี 16 เฟรม (sprites/class/shaman/skill-poses.png) → index ตามชื่อท่าที่โมดูลคืน */
export const SHAMAN_POSE_IDX: Record<string, number> = ShamanVfx.IDX;
export const SHAMAN_DUR: Record<string, number> = ShamanVfx.DURATION;
/** มือของแถบท่าหมอผีต่อชื่อท่า (ช่อง 64 · จุดปล่อยเอฟเฟกต์) — ใช้กับเอฟเฟกต์มนตร์ดำของหมอผี (skillVfx s3_*) */
export const SHAMAN_HP: Record<string, [number, number]> = ShamanVfx.HP;
/** สร้างเอฟเฟกต์: ไม่มีกุมารในเอฟเฟกต์ (กุมารจริงมาจาก server) · บัฟเล่นครั้งเดียว (ไม่ค้าง) · ลำดับเป้าตาม server
 *  seed ของโฮสต์ไม่ใช้: ต้องเท่ากับ server (SHAMAN_FX_SEED) ไม่งั้นจังหวะผีพราย/ผีอาฆาตคลาดจากดาเมจ */
export const makeShamanVfx = (skill: string, _seed: number, opts: Record<string, unknown>) => { loadAssets(); return new ShamanVfx(skill, SHAMAN_FX_SEED, { ...opts, showSummon: false, loop: opts.loop === true, primaryFirst: true, noHitStop: true }); };   // loop: true เฉพาะผู้เรียกที่ stop() เอง (ผียักษ์ดูดเลือด)   // noHitStop: เวลาเอฟเฟกต์ = เวลาจริง ตรงกับ server

/** บัฟค้างตลอดอายุสถานะ (ผู้ใช้สั่ง 2026-10-29 "บัฟไม่ขึ้นที่ตัว"): โหมดวนของโมดูล (loop จนกว่า stop()) · ผีเฝ้ากาย = บนตัวหมอผี · ยันต์สะกดผี = บนตัวผีที่เรียก
 *  ภาพเท่านั้น ไม่เกี่ยวกับเวลาดาเมจ จึงใช้ seed ไหนก็ได้ · เริ่มที่ช่วงคงที่ (ข้ามท่าร่าย/ขว้างยันต์ ซึ่งภาพตอนร่ายเล่นไปแล้ว) ด้วย warmShamanLoop หลัง start() */
export const SHAMAN_LOOP_FROM: Readonly<Record<string, number>> = { guard: 1.2, talisman: 2.6, blood_yaksha: 0 };   // ผียักษ์: เล่นตั้งแต่พิธีผุด (ไม่มีภาพร่ายแยก)
export const makeShamanLoop = (skill: "guard" | "talisman" | "blood_yaksha", seed: number, opts: Record<string, unknown>) => { loadAssets(); return new ShamanVfx(skill, seed, { ...opts, showSummon: false, loop: true, noHitStop: true }); };
export type ShamanLoopFx = { t: number; update(dt: number): void };
export function warmShamanLoop(fx: ShamanLoopFx, skill: "guard" | "talisman" | "blood_yaksha"): void {
  for (let k = 0; fx.t < SHAMAN_LOOP_FROM[skill] && k < 300; k++) fx.update(1 / 30);
}
