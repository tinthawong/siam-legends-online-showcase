// เดินทางข้ามแมพอัตโนมัติ: ไล่ตามเส้นทางสั้นสุดบนกราฟแมพที่เปิดอยู่ (shared/worldmap.ts mapGraph/nextHop)
// ทำทีละช่วง: เดินเข้าทางออกของแมพนี้ → server พาวาป → ฉากโหลดแมพใหม่ → ทำช่วงถัดไป จนถึงแมพปลายทางแล้วเรียก onArrive
// ใช้กับ: ปุ่ม "นำไป" ในแผนที่โลก (ทุกแมพ ไม่ต้องอยู่ติดกัน) และบอทพาไปครูอาชีพตอนอยู่คนละแมพ · ผู้เล่นสั่งเดิน/กด AUTO เอง = เลิก
import { nextHop } from "../../shared/worldmap";

export interface TravelDeps {
  graph: () => Record<string, string[]>;
  mapId: () => string;
  /** ตัวละครพร้อม (เข้าแมพแล้ว ยังไม่ตาย ไม่ได้อยู่ระหว่างโหลด) + กำลังเดินอยู่ไหม */
  me: () => { moving: boolean; dead: boolean } | null;
  /** สั่งเดินเข้าทางออกไปแมพ to (GameScene.enterExitTo) */
  enter: (to: string) => boolean;
  toast: (t: string) => void;
  now?: () => number;
}
export interface Travel {
  /** เริ่มเดินทางไป target (false = ไม่มีเส้นทาง/อยู่ที่นั่นแล้ว) · onArrive เรียกเมื่อถึงแมพนั้น */
  start(target: string, onArrive?: () => void, label?: string): boolean;
  stop(): void;
  active(): string | null;
  /** เรียกซ้ำ ๆ (ทุก ~0.5 วิ) — ทดสอบเรียกเองได้ */
  tick(): void;
}
const RESEND_MS = 1500;     // ส่งคำสั่งเดินเข้าทางออกซ้ำไม่ถี่กว่านี้
const MAX_STUCK_MS = 25000; // ติดอยู่แมพเดิมเกินนี้ (เดินไม่ถึง/โดนขวาง) = เลิก

export function createTravel(d: TravelDeps): Travel {
  const now = d.now ?? Date.now;
  let st: { target: string; onArrive?: () => void; lastSend: number; mapSince: number; map: string } | null = null;
  const stop = () => { st = null; };
  return {
    start(target, onArrive, label) {
      const cur = d.mapId();
      if (cur === target) return false;
      if (!nextHop(d.graph(), cur, target)) return false;
      st = { target, onArrive, lastSend: -Infinity, mapSince: now(), map: cur };
      void label;
      this.tick();
      return true;
    },
    stop,
    active: () => st?.target ?? null,
    tick() {
      if (!st) return;
      const me = d.me();
      if (!me) return;                                   // กำลังโหลด/วาป: รอ
      const cur = d.mapId();
      if (cur !== st.map) { st.map = cur; st.mapSince = now(); st.lastSend = -Infinity; }
      if (cur === st.target) { const f = st.onArrive; st = null; f?.(); return; }
      if (me.dead) return;
      const hop = nextHop(d.graph(), cur, st.target);
      if (!hop) { st = null; d.toast("ไม่มีเส้นทางไปแมพนั้นแล้ว"); return; }
      if (now() - st.mapSince > MAX_STUCK_MS) { st = null; d.toast("เดินทางไม่สำเร็จ (ติดสิ่งกีดขวาง) ลองเดินเองแล้วกดใหม่"); return; }
      if (me.moving || now() - st.lastSend < RESEND_MS) return;
      st.lastSend = now();
      d.enter(hop);
    },
  };
}
