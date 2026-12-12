// ตรึงตัวเลขดาเมจของ 8 สกิลไว้ที่ค่าก่อนปรับสมดุล (2026-10-11) สำหรับเทสต์ "กลไก" (จังหวะ/การแบ่งดาเมจ/ระยะ/DEF) ที่เขียนเลขคาดหวังตายตัวไว้
// ตัวเลขสมดุลจริงอยู่ที่ docs/skills_table_v1.csv → shared/data/skills.json (ปรับได้โดยไม่ต้องแก้เทสต์กลไก) · เรียก pinSkillTable() ต้นไฟล์เทสต์ก่อนสร้างห้อง
import { LEARNABLE } from "../shared/skillData";

export const PIN: Record<string, number[]> = {"muay_v1_a1": [280, 300, 320, 340, 360], "muay_v1_a2": [320, 350, 380, 410, 440], "muay_v1_a3": [200, 220, 240, 260, 280], "gunner_v1_a1": [750, 800, 850, 900, 950], "hermit_v1_a2": [280, 310, 340, 370, 400], "dual_v1_a1": [135, 145, 155, 165, 175], "dual_v1_a2": [80, 87, 94, 101, 108], "dual_v1_a3": [330, 360, 390, 420, 450]};
export function pinSkillTable() {
  for (const d of LEARNABLE as any[]) {
    const v = PIN[d.id]; if (!v) continue;
    const e = d.effects.find((x: any) => x.stat === "damagePct"); if (e) { e.values = [...v]; e.base = v[0]; e.perLevel = v[1] - v[0]; }
  }
}
