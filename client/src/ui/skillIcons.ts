// ไอคอนสกิล: icon_id → ภาพ: เพิ่มบรรทัดใน SKILL_ICON_URLS (หรือเรียก registerSkillIcons) โดยไม่ต้องแก้ตรรกะ/หน้าต่าง
// ยังไม่มีภาพ = ไอคอนเส้นพื้นฐาน (SVG ในโค้ด สีตาม currentColor) · icon_id ที่ไม่รู้จัก = ไอคอนกลาง ๆ · ไม่มี id = ช่องว่าง
export const SKILL_ICON_URLS: Record<string, string> = {
  // ตัวอย่าง: fist: "/ui/skill/icons/fist.webp",
};

export function registerSkillIcons(map: Record<string, string>): void { Object.assign(SKILL_ICON_URLS, map); }

const SVG = (body: string) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const PLACEHOLDER: Record<string, string> = {
  fist: SVG('<path d="M7 11V7.5a1.6 1.6 0 0 1 3.2 0V10M10.2 9.5V6.8a1.6 1.6 0 0 1 3.2 0V10M13.4 9.5V7.6a1.6 1.6 0 0 1 3.2 0V12c0 4-2 7-5.6 7-3 0-5-2-5-5v-2a1.6 1.6 0 0 1 3.2 0"/>'),
  knee: SVG('<path d="M6 4l3.5 7L6 20M9.5 11H15a3 3 0 0 1 3 3v6"/><circle cx="15.5" cy="6.5" r="1.8"/>'),
  sweep: SVG('<circle cx="12" cy="12" r="2.2"/><path d="M12 3.5a8.5 8.5 0 0 1 8.5 8.5M3.5 12A8.5 8.5 0 0 1 12 3.5M12 20.5A8.5 8.5 0 0 0 20.5 12M20.5 12l-2-2M3.5 12l2 2"/>'),
  body: SVG('<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.4A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>'),
  power: SVG('<path d="M13 3L5 13h6l-1 8 8-10h-6l1-8z"/>'),
  dodge: SVG('<path d="M4 8h9a3 3 0 1 0-3-3M3 12h14a3 3 0 1 1-3 3M5 16h6"/>'),
  guard: SVG('<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6l7-3z"/>'),
  generic: SVG('<path d="M12 3l2.4 5.6L20 9.3l-4.2 3.9L17 19l-5-3-5 3 1.2-5.8L4 9.3l5.6-.7L12 3z"/>'),
};

// ไอคอนสกิลชุดตาราง v1 (28 ชิ้น) = ไฟล์ภาพจริง client/public/ui/skill/icons/<icon_id>-48.png และ -96.png (เสิร์ฟเป็นไฟล์ ไม่ฝังใน bundle)
// ขนาด: การ์ด/ช่องเล็ก ใช้ 48 (จอความละเอียดสูง 2x ใช้ 96 ผ่าน srcset) · แผงรายละเอียดใช้ 96
export const SKILL_ICON_DIR = "/ui/skill/icons/";
export const skillIconFile = (iconId: string, px: 48 | 96): string => `${SKILL_ICON_DIR}${iconId}-${px}.png`;
/** icon_id ทั้ง 28 ของตารางสกิล v1 (ตรวจใน tools/test_skill_window.ts ว่าตรงกับ skills.json และมีไฟล์ภาพจริงครบ) */
export const SKILL_ICON_IDS_V1: readonly string[] = ["muay", "gunner", "hermit", "dual"].flatMap((c) => ["a1", "a2", "a3", "p1", "p2", "p3", "buff"].map((s) => `icon_${c}_${s}`));
for (const id of SKILL_ICON_IDS_V1) SKILL_ICON_URLS[id] = skillIconFile(id, 96);
/** ไอคอนสกิล V2 (ชีตภาพจากผู้ใช้ 2026-10-16 · tools/cut_skill_icons_v2.py): ชิ้น 1–4 ของแต่ละสายใช้กับสกิล a1 a2 a3 บัฟ ตามไฟล์ skills_*_v2.json · ชิ้น 5–7 เก็บไว้ใช้ภายหลัง */
export const SKILL_ICON_IDS_V2: readonly string[] = ["muay", "gunner", "hermit", "dual"].flatMap((c) => [1, 2, 3, 4, 5, 6, 7].map((n) => `icon_${c}_v2_${n}`));
for (const id of SKILL_ICON_IDS_V2) SKILL_ICON_URLS[id] = skillIconFile(id, 96);

/** ไอคอนสกิลสาย (tools/cut_path_icons.py): icon_path_<สาย>_<ท่า> · ยังไม่มีภาพของสายอื่น = ใช้ไอคอนกลาง */
export const SKILL_ICON_IDS_PATH: readonly string[] = ["a1", "a2", "a3", "u1", "t1", "t2", "b1", "p1", "p2", "p3"].flatMap((s) => ["mage_arch", "mage_elem", "mage_dark", "twin_raja", "twin_garuda", "twin_naga", "gun_hawk", "gun_bull", "gun_cobra", "muay_tiger", "muay_chi", "muay_kacha"].map((p) => `icon_path_${p}_${s}`));
for (const id of SKILL_ICON_IDS_PATH) SKILL_ICON_URLS[id] = skillIconFile(id, 96);
/** หมอผี (tools/cut_shaman_icons.py): ขั้น 1 icon_shaman_<a1|a2|a3|buff|p1|p2|p3> · ขั้น 2 icon_shaman_v2_<a1|a2|a3|buff|p1> */
export const SKILL_ICON_IDS_SHAMAN: readonly string[] = [...["a1", "a2", "a3", "buff", "p1", "p2", "p3"].map((s) => `icon_shaman_${s}`), ...["a1", "a2", "a3", "buff", "p1"].map((s) => `icon_shaman_v2_${s}`), ...["a1", "a2", "a3", "buff", "s1", "spirit", "curse", "drain"].map((s) => `icon_shaman_v3_${s}`)];   // ขั้น 3 (2026-10-29) · spirit = วิญญาณหิวกระหาย (ขั้น 1) · curse = คำสาปทุกข์ทรมาน (ขั้น 2) · drain = สำรอง
for (const id of SKILL_ICON_IDS_SHAMAN) SKILL_ICON_URLS[id] = skillIconFile(id, 96);

/** HTML ของไอคอน: มีภาพในแมป = <img> · ไม่มี = SVG พื้นฐาน · iconId ว่าง = "" (ช่องว่าง) */
export function skillIconHtml(iconId: string | null | undefined, size: "sm" | "lg" = "lg"): string {
  if (!iconId) return "";
  const url = SKILL_ICON_URLS[iconId];
  if (url) {
    const q = (u: string) => u.replace(/"/g, "&quot;");
    // ไฟล์ชุด -96.png: ขนาด sm ใช้ -48 (และ -96 สำหรับจอ 2x) · lg ใช้ -96 · URL อื่นที่ลงทะเบียนเอง (registerSkillIcons) ใช้ตามที่ให้
    if (url.endsWith("-96.png")) {
      const small = url.replace(/-96\.png$/, "-48.png");
      if (size === "sm") return `<img src="${q(small)}" srcset="${q(small)} 1x, ${q(url)} 2x" alt="" draggable="false" />`;
    }
    return `<img src="${q(url)}" alt="" draggable="false" />`;
  }
  return PLACEHOLDER[iconId] ?? PLACEHOLDER.generic;
}
