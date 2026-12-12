// ส่งออกรายละเอียดมอนทั้งหมด (ข้อมูลเดียวกับสมุดมอนในเกม · shared/monsterBook.ts) สำหรับทำการ์ดสมุดมอน (ผู้ใช้ขอ 2026-10-31)
// ใช้: node tools/run_ts.mjs tools/export_monster_cards.ts → docs/monster-cards/monsters.json + monsters.csv
import { writeFileSync, existsSync } from "node:fs";
import { buildMonsterBook, fmtChance } from "../shared/monsterBook";
import MONSTERS from "../shared/data/monsters.json";
import { MOBS } from "../shared/game";

const EL: Record<string, string> = { fire: "ไฟ", water: "น้ำ", wind: "ลม", earth: "ดิน", light: "แสง", dark: "มืด" };
const raw = new Map(MONSTERS.map((m) => [m.id, m]));
const keyOf = new Map(Object.entries(MOBS).map(([k, d]) => [d.sheet ?? "", k]));
const rows = buildMonsterBook().flatMap((g) => g.mobs.map((m) => {
  const r = raw.get(m.id)!;
  const dir = `client/public/sprites/monsters/${m.sheet}/`;
  const img = m.sheet ? [`${dir}idle_0.png`, `${dir}idle/idle_0.png`, `${dir}walk_0.png`].find((f) => existsSync(f)) ?? "" : "";   // ภาพท่ายืนเฟรมแรก (ไม่มี = เฟรมแรกท่าเดิน)
  return {
    id: m.id, key: keyOf.get(m.sheet ?? "") ?? "", name: m.name, map: g.map, level: m.level, boss: m.boss, aggressive: r.aggressive === true,
    element: m.element ? EL[m.element] ?? m.element : "ไร้ธาตุ", hp: m.hp, atk: m.atk, def: r.def, exp: m.exp, money: `${m.money[0]}–${m.money[1]}`,
    hit: r.hit, flee: r.flee, defPct: r.defPct, mdefPct: r.mdefPct, image: img,
    drops: m.drops.map((d) => ({ item: d.label, chance: d.text ?? fmtChance(d.chance), note: d.note ?? "" })),
  };
}));
writeFileSync("docs/monster-cards/monsters.json", JSON.stringify(rows, null, 1) + "\n");
const q = (v: unknown) => `"${String(v).replace(/"/g, '""')}"`;
const head = ["id", "ชื่อ", "แมพ", "เลเวล", "บอส", "ตีก่อน", "ธาตุ", "HP", "ATK", "DEF", "EXP", "เบี้ย", "HIT", "FLEE", "DEF%", "MDEF%", "ภาพ", "ของดรอป"];
const csv = [head.map(q).join(","), ...rows.map((r) => [r.id, r.name, r.map, r.level, r.boss ? "ใช่" : "", r.aggressive ? "ใช่" : "", r.element, r.hp, r.atk, r.def, r.exp, r.money, r.hit, r.flee, r.defPct, r.mdefPct, r.image,
  r.drops.map((d) => `${d.item} ${d.chance}`).join(" | ")].map(q).join(","))].join("\r\n");
writeFileSync("docs/monster-cards/monsters.csv", "﻿" + csv + "\r\n");
console.log("มอน", rows.length, "ตัว ·", new Set(rows.map((r) => r.map)).size, "แมพ · ไม่มีภาพ", rows.filter((r) => !r.image).length);
