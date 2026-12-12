// ชุดสกิลสำเร็จรูป (preset · ผู้เล่นขอ 2026-11-13 "ขอ preset สกิล เพื่อให้สะดวกกับการใช้สกิลกับกิจกรรมต่าง ๆ")
// เก็บรายการสกิลที่ใส่ช่อง (ลำดับ = ช่อง/คีย์ลัด) ไว้ 3 ชุดในเครื่อง (localStorage แยกตามอาชีพ) · กดใช้ = ส่ง skill_loadout เดิม server ตรวจ/ตัดสกิลที่ใช้ไม่ได้เอง
// ไฟล์ล้วน (ไม่มี DOM) ทดสอบด้วย tools/test_skill_presets.ts

export const PRESET_COUNT = 3;
export type Presets = (string[] | null)[];

export const presetKey = (cls: string | null | undefined): string => `sk.presets:${cls || "none"}`;

/** อ่านค่าที่เก็บไว้: เสีย/ไม่มี = ว่างทุกชุด · ตัดค่าที่ไม่ใช่ข้อความ/ซ้ำ */
export function parsePresets(raw: string | null): Presets {
  const out: Presets = Array.from({ length: PRESET_COUNT }, () => null);
  let a: unknown;
  try { a = JSON.parse(raw ?? "[]"); } catch { return out; }
  if (!Array.isArray(a)) return out;
  for (let i = 0; i < PRESET_COUNT; i++) {
    const v = a[i];
    if (!Array.isArray(v)) continue;
    const ids = [...new Set(v.filter((x): x is string => typeof x === "string"))].slice(0, 32);
    out[i] = ids.length ? ids : null;
  }
  return out;
}

export const withPreset = (cur: Presets, i: number, ids: readonly string[]): Presets =>
  cur.map((v, j) => (j === i ? (ids.length ? [...ids] : null) : v));

/** ชุดที่ตรงกับช่องที่ใส่อยู่ตอนนี้ (ลำดับต้องตรง) · ไม่มี = -1 */
export const activePreset = (cur: Presets, ids: readonly string[] | null): number =>
  ids ? cur.findIndex((v) => !!v && v.length === ids.length && v.every((x, k) => x === ids[k])) : -1;

export function loadPresets(cls: string | null | undefined): Presets {
  try { return parsePresets(localStorage.getItem(presetKey(cls))); } catch { return parsePresets(null); }
}
export function savePresets(cls: string | null | undefined, p: Presets): void {
  try { localStorage.setItem(presetKey(cls), JSON.stringify(p)); } catch { /* ไม่มี storage = ข้าม */ }
}
