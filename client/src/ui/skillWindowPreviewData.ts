// ข้อมูลจำลองของหน้าพรีวิวหน้าต่างสกิล (ขั้น A) — ใช้โดยหน้าพรีวิวและเทสต์เท่านั้น ห้าม import จาก main.ts / โค้ดเกม (มีเทสต์ตรวจ)
// ตัวเลขทั้งหมดเป็นตัวอย่างที่ผู้ใช้กำหนดสำหรับพรีวิว ไม่ใช่สมดุลจริง
import type { SkillSnapshot, SkillView, TierInfo } from "./skillWindowModel";

const E = (label: string, base: number, perLevel: number, unit: string, prefix = "") => ({ label, base, perLevel, unit, prefix });
const common = { tier: 1, maxLevel: 5, reqLevel: 10, costPerLevel: 1 } as const;

export const MOCK_TIERS: TierInfo[] = [{ tier: 1, reqLevel: 1 }, { tier: 2, reqLevel: 60 }, { tier: 3, reqLevel: 100 }];

export const MOCK_SKILLS: SkillView[] = [
  { ...common, id: "a1", slot: "a1", kind: "active", name: "หมัดตรง", iconId: "fist", short: "หมัดตรงเข้าเป้าหมายเดียว ร่ายเร็ว เหมาะเปิดการต่อสู้",
    desc: "ชกตรงเข้าที่เป้าหมายด้วยแรงเต็มหมัด ร่ายเร็วและคูลดาวน์สั้น", sp: 8, cooldownSec: 3, effects: [E("ดาเมจ", 150, 20, "%")] },
  { ...common, id: "a2", slot: "a2", kind: "active", name: "เข่ากระแทก", iconId: "knee", short: "กระโดดเข่าใส่เป้าหมาย ทำให้มึนชั่วครู่",
    desc: "กระแทกเข่าเข้าลำตัวเป้าหมายอย่างจัง ทำให้เป้าหมายมึนงงขยับไม่ได้", sp: 12, cooldownSec: 6, notes: ["มึน 1 วินาที"], effects: [E("ดาเมจ", 220, 25, "%")] },
  { ...common, id: "a3", slot: "a3", kind: "active", name: "เตะวงกว้าง", iconId: "sweep", short: "หมุนตัวเตะรอบตัว โดนศัตรูหลายตัวพร้อมกัน",
    desc: "หมุนตัวเตะกวาดรอบตัว ศัตรูทุกตัวที่อยู่ในระยะได้รับดาเมจ", sp: 18, cooldownSec: 10, notes: ["โจมตีรอบตัว"], effects: [E("ดาเมจ", 180, 20, "%")] },
  { ...common, id: "p1", slot: "p1", kind: "passive", name: "ร่างกายแกร่ง", iconId: "body", short: "ฝึกร่างกายจนอึดขึ้น เลือดสูงสุดเพิ่ม",
    desc: "การฝึกหนักทำให้ร่างกายทนทานขึ้นอย่างถาวร", effects: [E("HP สูงสุด", 3, 3, "%", "+")] },
  { ...common, id: "p2", slot: "p2", kind: "passive", name: "หมัดหนัก", iconId: "power", short: "ออกแรงหนักขึ้น พลังโจมตีเพิ่ม",
    desc: "ฝึกการถ่ายน้ำหนักเข้าหมัด ทุกการโจมตีหนักขึ้น", effects: [E("พลังโจมตี (ATK)", 4, 4, "", "+")] },
  { ...common, id: "p3", slot: "p3", kind: "passive", name: "หลบไว", iconId: "dodge", short: "ก้าวเท้าคล่องแคล่ว หลบหลีกได้มากขึ้น",
    desc: "ฝึกฝีเท้าให้ว่องไว หลบการโจมตีได้ดีขึ้น", effects: [E("หลบหลีก", 3, 3, "", "+")] },
  { ...common, id: "b1", slot: "b1", kind: "buff", name: "ตั้งการ์ด", iconId: "guard", short: "ตั้งการ์ดแน่น เพิ่มป้องกันชั่วคราว",
    desc: "ยกการ์ดป้องกันตัวเต็มที่ เพิ่มค่าป้องกันตลอดช่วงเวลา", reqLevel: 15, sp: 20, cooldownSec: 30, durationSec: 20, effects: [E("DEF", 8, 0, "%", "+")] },
];

/** ผู้เล่นจำลอง: นักมวยไทย ขั้น 1 Lv.12 แต้มรวม 6 ที่บันทึก a1=2 a2=1 a3=0 p1=1 p2=0 p3=0 b1=0 (ใช้ 4 เหลือ 2) */
export const MOCK_SNAPSHOT: SkillSnapshot = { className: "นักมวยไทย", level: 12, totalPoints: 6, saved: { a1: 2, a2: 1, a3: 0, p1: 1, p2: 0, p3: 0, b1: 0 } };
