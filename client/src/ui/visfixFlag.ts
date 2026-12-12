// ?visfix : เปิดเป็นค่าเริ่มต้น · ปิดด้วย ?visfix=0 เพื่อกลับพฤติกรรมเดิม
// แก้อาการ: เปิด AUTO แล้วสลับแท็บ/ออกจากแอป พอกลับมามอนตายพร้อมกันหลายตัว
// สาเหตุ: server ฆ่ามอนต่อไปตามปกติ (auto อยู่ฝั่ง server) ข้อความ die/hit ยังเข้ามาตอนหน้าถูกซ่อน แต่ Phaser หยุดเดินเฟรม
// → ท่าตาย/ตัวเลขดาเมจ/tween ค้างคิวแล้วเล่นพร้อมกันตอนกลับมา · ตรรกะล้วนอยู่ที่นี่ GameScene เรียกใช้

export const visfixEnabled = (search: string): boolean => {
  try { return new URLSearchParams(search).get("visfix") !== "0"; } catch { return true; }
};

/** เพดาน delta ต่อเฟรม (ms) ของทุกอย่างที่ขยับตามเวลาเฟรม */
export const VIS_DT_MAX_MS = 100;

export const clampFrameDt = (dt: number, on: boolean): number => (on ? Math.min(Math.max(dt, 0), VIS_DT_MAX_MS) : dt);

/** ข้อความที่รับตอนหน้าถูกซ่อน: ปรับสถานะจริงทันที แต่ข้ามภาพที่ต้องเล่นตามเวลา (ท่าตาย ตัวเลขดาเมจ ประกาย) */
export const skipVisuals = (hidden: boolean, on: boolean): boolean => on && hidden;

/** เฟรมไม่เดินนานเกินนี้ (ms) = ถือว่าหน้าถูกซ่อน แม้ document.hidden ยังเป็น false
 *  (เบราว์เซอร์ในแอป LINE/FB ไม่ยิง visibilitychange · แท็บถูกแช่แข็งแล้วข้อความค้างท่อไหลเข้ามาทีเดียวหลัง visible ก่อนเฟรมแรก)
 *  ผู้เล่นแจ้ง 2026-11-21: ทิ้งแท็บนาน กลับมามอนค้างเต็มจอ เกมค้างนานกว่าจะลื่น (ซากมอน/ตัวเลข/tween ของทุกข้อความที่ค้างเล่นพร้อมกัน) */
export const VIS_STALL_MS = 1000;

/** lastFrameAt = performance.now() ของเฟรมล่าสุด (0 = ยังไม่เคยมีเฟรม · ไม่นับว่าค้าง) */
export const frameStalled = (now: number, lastFrameAt: number, on: boolean): boolean => on && lastFrameAt > 0 && now - lastFrameAt > VIS_STALL_MS;
