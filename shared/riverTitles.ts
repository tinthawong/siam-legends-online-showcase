// ฉายา "เจ้ามหานที" + กรอบชื่อสายน้ำ (Siam Pass ฤดู 2 · แพ็ก update_20261203/6_river_title_namebar) · ข้อมูลล้วน ใช้ร่วม client/server
// ชื่อ/สี/ตำแหน่งข้อความ = shared/data/river_titles.json (ไฟล์แพ็ก ไม่แก้) · ขั้นรางวัล = shared/data/siam_pass_s2.json (ฉายาขั้น 45 · กรอบชื่อขั้น 35 พรีเมียม)
// ภาพ: tools/import_river_plates.py → /ui/titles/lord_river-s|l.webp · /ui/nameplate/np-river-s|l.webp (s = ภาพ -300 ใช้ในแมพ · l = ภาพ -600)
import RT from "./data/river_titles.json";

interface RtItem { id: string; type: string; name: string; source: string; textColor: string; stroke: string; glow: string; shine: string; textCenter: [number, number] }
const items = (RT as unknown as { items: RtItem[] }).items;
const pick = (id: string): RtItem => {
  const x = items.find((i) => i.id === id);
  if (!x) throw new Error(`river_titles.json ไม่มี ${id}`);
  return x;
};

export const RIVER_TITLE_ITEM = "title_lord_river";
export const RIVER_NAMEBAR_ITEM = "namebar_river";
/** id ความสำเร็จของฉายา (หมวด Siam Pass · 1400 + ฤดูกาล) ไม่ชน 0–92 / 1000+ / 1100 / 1200+ / 1300+ */
export const RIVER_TITLE_ACH_ID = 1402;
/** ชนิดกรอบชื่อ (quests.npSel · ข้อความ nameplate) */
export const RIVER_NAMEBAR_KIND = "river";

/** ช่องข้อความของป้าย (สัดส่วนภาพ): จุดกึ่งกลาง y จาก textCenter ใน json · ความกว้าง/สูงของช่องสีน้ำเงิน วัดจากภาพ -600 */
export interface RiverText { color: string; stroke: string; glow: string; shine: "none" | "slow" | "fast"; cx: number; cy: number; x: readonly [number, number]; h: number }
const textOf = (r: RtItem, half: number, h: number): RiverText => ({
  color: r.textColor, stroke: r.stroke, glow: r.glow, shine: r.shine === "fast" || r.shine === "slow" ? r.shine : "none",
  cx: r.textCenter[0], cy: r.textCenter[1], x: [r.textCenter[0] - half, r.textCenter[0] + half], h,
});
const T = pick(RIVER_TITLE_ITEM), N = pick(RIVER_NAMEBAR_ITEM);
export const RIVER_TITLE = { item: T.id, name: T.name, source: T.source, text: textOf(T, 0.33, 0.26), ar: 99 / 300 } as const;
export const RIVER_NAMEBAR = { item: N.id, name: N.name, source: N.source, text: textOf(N, 0.3, 0.3), ar: 94 / 300 } as const;
/** ความกว้างป้ายกรอบชื่อในแมพ (CSS px · แพ็ก: ใช้ภาพ -300 ย่อเหลือ 140–150) */
export const RIVER_NAMEBAR_W = 146;
