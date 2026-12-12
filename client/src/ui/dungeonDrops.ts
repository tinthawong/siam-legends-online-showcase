// ของดรอปบอสระดับแดง 8 ชิ้น (ถ้ำกระจกมายา) — ตามต้นแบบ dungeon_party_ui: กริด 4 คอลัมน์ กรอบแดงเรืองแสง ป้ายชื่ออาวุธใต้ไอคอน
// ชื่อ/สายอาชีพ/ไอคอนอยู่ที่ shared/data/bossDrops.json (แก้ชื่ออาชีพได้ที่ไฟล์นั้น) · ภาพ client/public/ui/dungeon/drops/<icon>.png
import { attachItemTooltip } from "./itemTooltipHook";
import DATA from "../../../shared/data/bossDrops.json";
const TOP_RATE: number = DATA.topDropRate;

export interface BossDropItem { icon: string; name: string; short: string; cls: string; item: string; dropRate?: number }
/** อัตราดรอปต่อชิ้น (เศษส่วน 0.15 = 15%) ตั้งรวมที่ dropRate ใน bossDrops.json หรือใส่ dropRate รายชิ้น */
/** ข้อความเกรดในทูลทิปของชุดนี้ (แทน T10) */
export const TIER_LABEL: string = DATA.tierLabel;
export const BOSS_DROP_RATE: number = DATA.dropRate;
export const dropPct = (d: BossDropItem): string => `${+((d.dropRate ?? BOSS_DROP_RATE) * 100).toFixed(2)}%`;
export const BOSS_DROPS: BossDropItem[] = DATA.items;

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

export const bossDropsHtml = (items: BossDropItem[] = BOSS_DROPS): string =>
  `<div class="drops">${items.map((d) =>
    `<div class="drop" data-item="${d.item}" title="${esc(d.name)} · ${esc(d.cls)} · ดรอป ${dropPct(d)}"><img src="/ui/dungeon/drops/${d.icon}.png" alt="${esc(d.name)}" draggable="false"><small>${esc(d.short)}</small><em class="drop-rate">${dropPct(d)}</em></div>`).join("")}</div>`;

/** ผูกทูลทิปไอเทมกับช่องของดรอป (เมาส์ชี้ = ข้อมูลไอเทมจริงจาก ITEMS) · ต้องเปิดระบบทูลทิป (enableItemTooltips / ?tooltip=1) ไม่เปิด = เหลือแค่ title */
export function attachBossDropTips(root: ParentNode): void {
  root.querySelectorAll<HTMLElement>(".drop[data-item]").forEach((el) => {
    const item = el.dataset.item!;
    attachItemTooltip(el, () => ({ item, tierLabel: TIER_LABEL, hint: `ดรอปจากบอส ${dropPctOf(item)} · ดาเมจสูงสุดในห้อง ${+(TOP_RATE * 100).toFixed(2)}%` }));
  });
}
const dropPctOf = (item: string): string => { const d = BOSS_DROPS.find((x) => x.item === item); return d ? dropPct(d) : ""; };
