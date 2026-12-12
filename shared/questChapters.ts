// ตอนของเควสหลัก (สมุดเควสต์ต้นแบบ 2026-10-19): 1 แมพ = 1 ตอน · ปลดล็อกที่เลเวลเริ่มต้นของมอนในแมพนั้น
// เควสอยู่ตอนไหน = แมพของ NPC ที่ให้เควส (NPC ในเมือง/แมพที่ไม่มีเลขตอน = ตอนที่ช่วงเลเวลครอบ minLevel ของเควส)
import { MAP_NO } from "./aggroConfig";
import { MAPS } from "./map";

export interface QuestChapter { n: number; map: string; name: string; lo: number; hi: number; desc: string }

const RANGE: Record<number, [number, number, string]> = {
  1: [1, 12, "หมู่บ้านชายทะเลที่ปูและกบเริ่มป่วนผืนนา ช่วยลุงทิศดูแลหมู่บ้านให้เรียบร้อย"],
  2: [12, 20, "ทุ่งนาริมคลองที่หนูนาและหุ่นไล่กาผีสิงออกอาละวาด"],
  3: [20, 30, "ป่าโกงกางที่น้ำขึ้นน้ำลง ซ่อนสัตว์ร้ายและเรื่องเล่าของชาวประมงเก่า"],
  4: [30, 45, "ป่าพรุและสวนยางที่ชื้นแฉะ ยุงยักษ์และกระสือออกหากินยามค่ำ"],
  5: [45, 60, "ถ้ำหินปูนที่ส่องแสงสีมรกต เล่าลือกันว่ามีของวิเศษซ่อนอยู่"],
  6: [60, 80, "ป่าดิบชื้นริมน้ำตก สัตว์ป่าที่นี่ดุร้ายและเข้าโจมตีก่อน"],
  7: [80, 100, "ทุ่งดินแดงกว้างไกล ร้อนระอุและเต็มไปด้วยอันตราย"],
  8: [100, 120, "ซากเมืองโบราณกลางป่าที่ถูกลืม"],
  9: [120, 140, "ดอยสูงที่ปกคลุมด้วยหมอกตลอดปี"],
  10: [140, 160, "แม่น้ำศักดิ์สิทธิ์ที่นาคาเฝ้ารักษา"],
  11: [160, 180, "ป่าในตำนานที่สัตว์หิมพานต์อาศัยอยู่"],
  12: [180, 200, "ภูผาที่เหล่ายักษ์ยึดเป็นที่มั่น"],
  13: [200, 225, "ยอดเขาแห่งราหู ด่านสุดท้ายของผู้กล้า"],
};

export const QUEST_CHAPTERS: readonly QuestChapter[] = Object.entries(MAP_NO)
  .map(([map, n]) => ({ n, map, name: MAPS[map]?.name ?? map, lo: RANGE[n]?.[0] ?? 1, hi: RANGE[n]?.[1] ?? 1, desc: RANGE[n]?.[2] ?? "" }))
  .sort((a, b) => a.n - b.n);

/** ตอนของเควส: แมพของ NPC ที่ให้ → เลขตอน · ไม่มี = ตอนที่ช่วงเลเวลครอบ minLevel */
export function chapterOf(npcMap: string | undefined, minLevel: number): QuestChapter {
  const byMap = npcMap ? QUEST_CHAPTERS.find((c) => c.map === npcMap) : undefined;
  if (byMap) return byMap;
  return QUEST_CHAPTERS.find((c) => minLevel >= c.lo && minLevel < c.hi) ?? (minLevel >= QUEST_CHAPTERS[QUEST_CHAPTERS.length - 1].lo ? QUEST_CHAPTERS[QUEST_CHAPTERS.length - 1] : QUEST_CHAPTERS[0]);
}

/** ปลดล็อกตอนแล้วหรือยัง (เลเวลถึงเลเวลเริ่มต้นของแมพ) */
export const chapterUnlocked = (c: QuestChapter, level: number): boolean => level >= c.lo;
