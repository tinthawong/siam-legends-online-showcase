// วัดความโหดมอน: ผู้เล่นจริง (ค่าพลัง+อุปกรณ์ที่สวม ไม่รวมการ์ด/ปีก/ยันต์/บัฟ) โดนมอนแต่ละตัวตีกี่ทีตาย
// รัน: CHARS=<chars.json> ITEMS=<items.json> MUL=<ตัวคูณ ATK> node tools/run_test_puroi.mjs tools/calc_mob_threat.ts
import { readFileSync } from "node:fs";
import { gearOf, type Equipped, type SlotKey } from "../shared/equipment";
import { derive, MOBS, mobDodgePct, type Stats } from "../shared/game";
import { enhOf, instsOfRows, rollsOf } from "../server/src/gearStore";

const cf = process.env.CHARS!, itf = process.env.ITEMS!, mulS = process.env.MUL;
const MUL = Number(mulS ?? 1), HMUL = Number(process.env.HMUL ?? 1), HPX = Number(process.env.HPX ?? 1);   // HMUL = ตัวคูณ HIT มอน · HPX = เผื่อ HP จริง (การ์ด/ปีก/ยันต์ ที่สคริปต์นี้ไม่คิด)
const chars = JSON.parse(readFileSync(cf, "utf8")) as { uid: string; level: number; str: number; agi: number; vit: number; int: number; dex: number; luk: number; cls: string | null; gear_v: number }[];
const items = JSON.parse(readFileSync(itf, "utf8")) as { owner: string; id: string; item: string; enhance: number; slot: string | null; element: string | null; roll?: string | null }[];
const by = new Map<string, typeof items>();
for (const it of items) { const l = by.get(it.owner); if (l) l.push(it); else by.set(it.owner, [it]); }

const MOB_IDS = ["sakura_deer", "bamboo_leopard", "bamboo_stone_ape", "jade_bamboo_viper", "bamboo_stone_tortoise", "emerald_bamboo_stag", "emperor_stone_lion"];
const pl = chars.filter((c) => c.level >= 230).map((c) => {
  const base: Stats = { str: c.str, agi: c.agi, vit: c.vit, int: c.int, dex: c.dex, luk: c.luk };
  const worn = instsOfRows((by.get(c.uid) ?? []) as never, true).filter((i) => i.slot !== null);
  const eq: Equipped = {}; for (const i of worn) eq[i.slot as SlotKey] = i.item;
  const d = derive(c.level, base, gearOf(eq, enhOf(worn), undefined, undefined, rollsOf(worn)));
  return { lv: c.level, cls: c.cls, hp: Math.round(d.maxHp * HPX), defPct: d.defPct, defBonus: d.defBonus, flee: d.flee };
});
const q = (a: number[], p: number) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * (s.length - 1)))]; };
console.log(`ผู้เล่น Lv230+ : ${pl.length} คน · ตัวคูณ ATK มอน ×${MUL}`);
console.log(`HP  ต่ำ10% ${q(pl.map((p) => p.hp), 0.1)} · กลาง ${q(pl.map((p) => p.hp), 0.5)} · สูง10% ${q(pl.map((p) => p.hp), 0.9)} · สูงสุด ${Math.max(...pl.map((p) => p.hp))}`);
console.log(`DEF% ต่ำ10% ${q(pl.map((p) => p.defPct), 0.1)} · กลาง ${q(pl.map((p) => p.defPct), 0.5)} · สูง10% ${q(pl.map((p) => p.defPct), 0.9)}`);
console.log(`FLEE ต่ำ10% ${q(pl.map((p) => p.flee), 0.1)} · กลาง ${q(pl.map((p) => p.flee), 0.5)} · สูง10% ${q(pl.map((p) => p.flee), 0.9)}`);
console.log(`DEF+ ต่ำ10% ${q(pl.map((p) => p.defBonus), 0.1)} · กลาง ${q(pl.map((p) => p.defBonus), 0.5)} · สูง10% ${q(pl.map((p) => p.defBonus), 0.9)}`);
for (const id of MOB_IDS) {
  const m = MOBS[id], atk = (m.atk ?? 1) * MUL;
  const hits = pl.map((p) => { const dmg = Math.max(1, Math.round(atk * (1 - p.defPct / 100) - p.defBonus)); const dodge = mobDodgePct(p.flee, (m.hit ?? 0) * HMUL) / 100; return { dmg, n: Math.ceil(p.hp / dmg), dodge }; });
  const dps = (h: { dmg: number; dodge: number }) => h.dmg * (1 - h.dodge) / 1.5;
  const secs = pl.map((p, i) => p.hp / Math.max(0.01, dps(hits[i])));
  const secs3 = secs.map((x) => x / 3);   // โดน 3 ตัวรุม (เดินผ่านกลุ่มมอน)
  console.log(`${m.name} Lv${m.level} ATK ${Math.round(atk)} · ตีต่อที (กลาง) ${q(hits.map((h) => h.dmg), 0.5)} · ทีตาย: อ่อน10% ${q(hits.map((h) => h.n), 0.1)} กลาง ${q(hits.map((h) => h.n), 0.5)} เก่ง10% ${q(hits.map((h) => h.n), 0.9)} · 1 ตัวตีตาย (วิ) อ่อน ${Math.round(q(secs, 0.1))} กลาง ${Math.round(q(secs, 0.5))} · 3 ตัวรุม (วิ) อ่อน ${Math.round(q(secs3, 0.1))} กลาง ${Math.round(q(secs3, 0.5))} เก่ง ${Math.round(q(secs3, 0.9))} · หลบได้ อ่อน ${Math.round(q(hits.map((h) => h.dodge), 0.1) * 100)}% กลาง ${Math.round(q(hits.map((h) => h.dodge), 0.5) * 100)}%`);
}
