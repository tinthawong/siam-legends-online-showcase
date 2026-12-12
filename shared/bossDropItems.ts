// ดรอปบอสระดับแดง "Special" 8 ชิ้น (ถ้ำกระจกมายา) — ข้อมูลจาก shared/data/bossDrops.json (ATK/MATK ตั้งเอง ปรับที่ไฟล์นั้น)
// ลงทะเบียนเข้า ITEMS (shared/items.ts) และตารางค่าอุปกรณ์ (shared/equipment.ts) · ยังไม่มีทางได้ในเกมจริง (unobtainable) จนกว่าระบบดรอปบอสจะเสร็จ
import DATA from "./data/bossDrops.json";

export interface BossDropDef { icon: string; name: string; short: string; cls: string; item: string; slot: string; level: number; weaponCls: string; atk?: number; matk?: number }
export const BOSS_DROP_DEFS = DATA.items as unknown as BossDropDef[];
export const BOSS_DROP_TIER_LABEL: string = DATA.tierLabel;

/** แถวค่าอุปกรณ์ (รูปแบบเดียวกับ equipment_stats.json) */
export const BOSS_DROP_ROWS = Object.fromEntries(BOSS_DROP_DEFS.map((d) => [d.item, { slot: d.slot, level: d.level, cls: d.weaponCls, ...(d.atk ? { atk: d.atk } : {}), ...(d.matk ? { matk: d.matk } : {}) }]));
