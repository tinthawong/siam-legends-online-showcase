// ข้อมูลการ์ด 5 สายของหน้าเลือกสายอาชีพ: ชื่อสาย/ครูมาจากข้อมูลเกม (classes.json + npcs.json) · บทบาท/คำอธิบาย/ป้ายเป็นข้อความตามดีไซน์ (เกมยังไม่มีข้อมูลส่วนนี้)
import { CLASSES } from "../../../shared/classRules";
import type { ClassId } from "../../../shared/classConfig";
import { NPCS } from "../../../shared/quests";

export interface PickCard {
  cls: ClassId;
  img: string;
  role: string; line1: string; line2: string; line1m: string;   // line1m = บรรทัดเดียวของการ์ดมือถือ
  chipA: string; chipB: string;
}

const IMG = "/ui/classpick/";
/** ลำดับตามดีไซน์: นักมวย · นักปืน · ดาบคู่ · ฤๅษี · หมอผี (เปิด 2026-10-29) */
export const PICKS: readonly PickCard[] = [
  { cls: "muay", img: `${IMG}muay.webp`, role: "สายประชิดตัว", line1: "หมัด ศอก เข่า เตะ", line2: "สายบู๊ ลุยใกล้ ตีต่อเนื่อง", line1m: "หมัด ศอก เข่า เตะ", chipA: "ระยะใกล้", chipB: "ผ้าพันมือ" },
  { cls: "gun", img: `${IMG}gun.webp`, role: "สายระยะไกล", line1: "ยิง ถอย ยิง", line2: "อยู่ห่าง ยิงจากระยะไกล", line1m: "ยิง ถอย ยิง", chipA: "ระยะไกล", chipB: "ปืนยาว" },
  { cls: "twinblade", img: `${IMG}twinblade.webp`, role: "สายฟันเร็ว", line1: "ฟันเฉียง ฟันตัด ฟันไขว้", line2: "เคลื่อนไหวคล่องแคล่ว", line1m: "ฟันเฉียง ฟันตัด ฟันไขว้", chipA: "ระยะใกล้", chipB: "ดาบคู่" },
  { cls: "mage", img: `${IMG}mage.webp`, role: "สายซัพพอร์ต", line1: "คัมภีร์เวท หนุนเพื่อนในปาตี้", line2: "หนุนเพื่อนร่วมปาตี้", line1m: "คัมภีร์เวท หนุนเพื่อนในปาตี้", chipA: "ซัพพอร์ต", chipB: "คัมภีร์เวท" },
  { cls: "shaman", img: `${IMG}shaman.webp`, role: "สายเรียกผี", line1: "กุมารทอง ผีพราย ผีโพง", line2: "เรียกผีช่วยสู้ ร่ายจากระยะไกล", line1m: "เรียกผีช่วยสู้ ร่ายจากระยะไกล", chipA: "เรียกผี", chipB: "ไม้เท้า" },
];

export const className = (c: ClassId): string => CLASSES[c].name;
export const teacherId = (c: ClassId): string => CLASSES[c].teacher;
export const teacherName = (c: ClassId): string => NPCS[teacherId(c)]?.name ?? "ครู";

/** ความคืบหน้าการเดินไปหาครู 0..1 (d0 = ระยะตอนเริ่ม, d = ระยะตอนนี้ · ช่อง) */
export const walkProgress = (d0: number, d: number): number => (d0 <= 0 ? 1 : Math.max(0, Math.min(1, 1 - d / d0)));
export const cheb = (ax: number, ay: number, bx: number, by: number): number => Math.max(Math.abs(ax - bx), Math.abs(ay - by));
