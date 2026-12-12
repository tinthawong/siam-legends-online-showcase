// เดินเข้าทางออก (วาป) ด้วยการสั่งเดินอัตโนมัติ: เลือกช่องที่อยู่ "ในกรอบทางออก" ที่เดินถึงได้ใกล้ที่สุด
// เดิม (GameScene.goToExitTo) หยุดห่างทางออก 3 ช่องโดยตั้งใจ (ให้บอทเดินมาใกล้แต่ไม่วาปเอง) แต่ปุ่มของผู้เล่น (แผนที่โลก "นำไป" / เควส "ไปทางออก") ใช้ตัวเดียวกัน → ตัวละครไปหยุดหน้าวาป
import { MAPS, type GameMap } from "./map";
import { pathTo, type Cell } from "./pathfind";

/** ช่องในทางออกที่ไปแมพ `to` ซึ่งเดินถึงได้ใกล้สุดจาก from (ทางออกไปแมพที่ยังไม่เปิด = null: ไม่เดินเข้า) */
export function exitEntryCell(m: GameMap, to: string, from: Cell): Cell | null {
  if (!MAPS[to]) return null;
  let best: Cell | null = null, bestLen = Infinity;
  for (const e of m.exits) {
    if (e.to !== to) continue;
    for (let y = e.y0; y <= e.y1; y++) for (let x = e.x0; x <= e.x1; x++) {
      if (!m.isWalkable(x, y)) continue;
      const p = x === from.x && y === from.y ? [] : pathTo(m, from.x, from.y, x, y);
      if (p && p.length < bestLen) { bestLen = p.length; best = { x, y }; }
    }
  }
  return best;
}
