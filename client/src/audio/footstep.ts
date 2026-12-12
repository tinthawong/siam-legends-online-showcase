// เสียงเดินตามพื้น (ผู้ใช้ส่งไฟล์ 5 ชนิด): เดินครบระยะ STEP_PX แล้วเล่น 1 ครั้ง · ตรรกะล้วน ทดสอบด้วย node (tools/test_audio.ts)
// ชนิดพื้น → เสียง: หญ้า/ดินถนน = step_grass · ทราย = step_sand · นา/โคลน (paddy) = step_mud · ป่า = step_forest · น้ำที่เดินได้ (สะพาน/ทางไม้) = ไม่มีเสียง (ยังไม่มีไฟล์เสียงไม้)
// step_shallow (น้ำตื้น) เตรียมไว้ใน manifest แต่ยังไม่ผูก: ในแมพตอนนี้ไม่มีพื้น "น้ำตื้น" ที่เดินได้ (รอผู้ใช้บอกว่าจะใช้กับพื้นไหน)
import { DIRT, FOREST, GRASS, PADDY, SAND, WATER } from "../../../shared/map";

export const STEP_PX = 64;       // ระยะเดินต่อ 1 เสียง (2 ช่อง ≈ 0.3 วิที่ความเร็วเดินปกติ)
export const STEP_JUMP_PX = 96;  // เฟรมเดียวขยับเกินนี้ = วาป/แดช/วางใหม่ → ไม่นับระยะ

export function footstepEvent(terrain: number, onBridge: boolean): string | null {
  if (onBridge) return null;
  switch (terrain) {
    case GRASS: case DIRT: return "step_grass";
    case SAND: return "step_sand";
    case PADDY: return "step_mud";
    case FOREST: return "step_forest";
    case WATER: return null;
    default: return "step_grass";
  }
}

/** ตัวนับระยะเดิน: update(x, y) ทุกเฟรม → คืน true เมื่อครบระยะต้องเล่นเสียง (หยุดนิ่ง/แดช/ตาย = รีเซ็ตตำแหน่ง ไม่นับ) */
export class FootstepTracker {
  private last: { x: number; y: number } | null = null;
  private acc = 0;
  reset(): void { this.last = null; this.acc = 0; }
  update(x: number, y: number, active: boolean): boolean {
    if (!active) { this.last = null; return false; }
    const prev = this.last; this.last = { x, y };
    if (!prev) return false;
    const d = Math.hypot(x - prev.x, y - prev.y);
    if (d > STEP_JUMP_PX) { this.acc = 0; return false; }
    this.acc += d;
    if (this.acc >= STEP_PX) { this.acc -= STEP_PX; return true; }
    return false;
  }
}
