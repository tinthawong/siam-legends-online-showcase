// ฐานข้อมูลวิกิ (ผู้ใช้สั่ง 2026-10-25 "ข้อมูลครบทุกอย่าง ไอเทมทุกชิ้น หน้าตามอนทุกตัว ดูได้ว่าดรอปอะไร ทำให้ Professional")
// สร้างจากข้อมูลเกมจริงทุกครั้ง (tools/build_wiki.ts เรียก):
//   หน้าดัชนี monsters.html (กรองแมพ/ธาตุ/บอส/ค้นหา) · item-db.html (หมวด/ค้นหา)
//   หน้ารายตัว mob/<id>.html (ภาพเคลื่อนไหว ค่าพลัง แมพที่พบ ตารางดรอป + โอกาส) · item/<id>.html (ค่าพื้นฐาน วิธีได้ มอนที่ดรอป ร้านที่ขาย ราคาขายคืน)
// โอกาสดรอปอุปกรณ์: คำนวณตรงตามกติกา shared/gearDrops.ts (gearOdds) · tools/test_wiki_drops.ts เทียบกับการสุ่มจริงของ server
import { mobCountMulOf } from "../shared/monsterTuningConfig";
import fs from "node:fs";
import path from "node:path";
import { MOBS, type MobDef } from "../shared/game";
import { ITEMS, RED_STONE, type ItemDef } from "../shared/items";
import { EQUIP, SLOTS, STAT_ROWS } from "../shared/equipment";
import { CLASS_NAME } from "../shared/classNames";
import { ELEMENT_NAME } from "../shared/elementScroll";
import { accDropPlan, bossDropTierCap, DROP_LEVEL_MARGIN, dropLevelFloor, mapDropLevelCap, normalDropPct, tierDropPlan } from "../shared/gearDrops";
import { CATALOG, dropGroups, shopNpcIds, shopRows, shopTitle } from "../shared/itemSources";
import { GEAR_RETIER_ENABLED } from "../shared/gearTiers";
import GEAR_SETS from "../shared/data/gear_sets.json";
import { KILL_DROP_PCT, Q_COLOR_NAME, RED_STONE_DUNGEON_PCT } from "../shared/forgeConfig";
import { MATERIAL_DROPS } from "../shared/dropTables";
import { sellPriceOf, gearSellPrice } from "../shared/lootSell";
import { MONSTER_MONEY_ENABLED, mobMoneyRange } from "../shared/lootSellConfig";
import { MALL_PRODUCTS, REROLL_SCROLL_ITEM } from "../shared/mallConfig";
import { WBW_DEFS, WBW_DROP_PCT } from "../shared/worldBossWeapons";
import { WG_LIMITED, WG_POOL } from "../shared/wingGacha";
import BOSS_DROPS from "../shared/data/bossDrops.json";
import { chestOf, TOWER_FLOORS } from "../shared/tower";

export interface DbCtx {
  pub: string;
  has: (url: string) => boolean;
  mapName: (id: string) => string;
  mapOfMob: Map<string, string[]>;
}
export interface DbPage { slug: string; title: string; group: string; order: number; icon: string; body: string; text: string }
export interface DbDetail { file: string; title: string; cur: string; body: string; search: { s: string; t: string; g: string; x: string } }

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
const W = "/wiki";
const mobUrl = (k: string) => `${W}/mob/${k}.html`;
const itemUrl = (id: string) => `${W}/item/${id}.html`;
/** % อ่านง่าย: ≥10 ไม่มีทศนิยม · ≥1 ทศนิยม 1 · น้อยกว่านั้นเลขนัยสำคัญ 2 ตัว */
const pct = (p: number) => (p >= 99.95 ? "100%" : p >= 10 ? `${p.toFixed(0)}%` : p >= 1 ? `${p.toFixed(1).replace(/\.0$/, "")}%` : p >= 0.0001 ? `${Number(p.toPrecision(2))}%` : "<0.0001%");

const KILL_GEAR_PCT = Object.values(KILL_DROP_PCT).reduce((a, b) => a + b, 0);   // มอนธรรมดา: โอกาสได้อุปกรณ์ 1 ชิ้นต่อการล้ม
const itemLevel = (id: string): number => CATALOG.find((e) => e.id === id)?.level ?? STAT_ROWS[id]?.level ?? 0;
const ARMOR_SLOTS = (GEAR_SETS.drop.groups as Record<string, { slots: string[] }>).armor.slots;
const tierArmorLevel = (t: number): number => { const ls = CATALOG.filter((e) => e.tier === `T${t}` && ARMOR_SLOTS.includes(e.slot)).map((e) => e.level).filter((l) => l > 0); return ls.length ? Math.min(...ls) : 0; };
const accItems = (items: string[]) => (GEAR_RETIER_ENABLED ? items.filter((id) => !STAT_ROWS[id]?.tier) : items);
const gearCache = new Map<string, Map<string, number>>();
/**
 * โอกาส (%) ต่อการล้ม 1 ตัว ที่จะได้อุปกรณ์แต่ละชิ้น — คำนวณตรงตามกติกา shared/gearDrops.ts (rollMapGearDrops)
 * มอนธรรมดา (rollKillGear): ได้ของ KILL_GEAR_PCT% แล้วเลือกกลุ่มถ่วงน้ำหนักตามโอกาสกลุ่ม → สุ่ม 1 ชิ้นในกลุ่มเท่า ๆ กัน
 * บอส: สุ่มแยกทุกกลุ่ม (โอกาสกลุ่ม% → 1 ชิ้นในกลุ่ม) · ตาราง/สวิตช์ในไฟล์นั้นเปลี่ยน = แก้ที่นี่ด้วย (tools/test_wiki_drops.ts เทียบกับการสุ่มจริง)
 */
export function gearOdds(mapId: string, level: number, boss: boolean): Map<string, number> {
  const key = `${mapId}|${level}|${boss}`;
  const hit = gearCache.get(key);
  if (hit) return hit;
  const out = new Map<string, number>(), add = (id: string, p: number) => out.set(id, (out.get(id) ?? 0) + p);
  if (!boss) {
    const cands: { w: number; items: string[] }[] = tierDropPlan(mapId, level, false).map((p) => ({ w: p.chance, items: p.items }));
    const ap = accDropPlan(mapId, level, false);
    if (ap) cands.push({ w: ap.chance, items: ap.items });
    const cap = mapDropLevelCap(mapId), floor = dropLevelFloor(level);
    for (const g of dropGroups(level, false, null)) {
      if (g.group !== "acc") continue;
      const items = accItems(g.items).filter((id) => itemLevel(id) <= cap && itemLevel(id) >= floor);
      if (items.length) cands.push({ w: normalDropPct(g.chance), items });
    }
    const tot = cands.reduce((a, c) => a + c.w, 0);
    if (tot > 0) for (const c of cands) for (const id of c.items) add(id, (KILL_GEAR_PCT * c.w) / tot / c.items.length);
  } else {
    for (const p of tierDropPlan(mapId, level, true)) for (const id of p.items) add(id, Math.min(100, p.chance) / p.items.length);
    const ap = accDropPlan(mapId, level, true);
    if (ap) for (const id of ap.items) add(id, Math.min(100, ap.chance) / ap.items.length);
    const lvCap = tierArmorLevel(bossDropTierCap(level)) + DROP_LEVEL_MARGIN;
    for (const g of dropGroups(level, true, null)) {
      if (g.group !== "acc") continue;
      const items = accItems(g.items).filter((id) => itemLevel(id) <= lvCap && itemLevel(id) >= dropLevelFloor(level));
      if (items.length) for (const id of items) add(id, Math.min(100, g.chance) / items.length);
    }
  }
  gearCache.set(key, out);
  return out;
}

interface Drop { item: string; pct: number; note?: string; kind: "sig" | "mat" | "gear" | "boss" | "extra" }
const DUNGEON_BOSS = "mirror_boss";
/** เบี้ยต่อตัว ตามที่ server ให้จริง (mobMoneyRange · VIP +20% ไม่รวม) */
const money = (m: MobDef): string => { if (!m.money || !MONSTER_MONEY_ENABLED) return "—"; const [a, b] = mobMoneyRange(m.money[0], m.money[1], m.level ?? 1); return b > 0 ? (a === b ? fmt(a) : `${fmt(a)}–${fmt(b)}`) : "—"; };
const wbBossOf = (k: string) => WBW_DEFS.filter((d) => d.boss === k);

function dropsOf(k: string, ctx: DbCtx): Drop[] {
  const m = MOBS[k], out: Drop[] = [];
  if (m.dummy) return out;
  if (m.drop && ITEMS[m.drop.item]) out.push({ item: m.drop.item, pct: m.drop.chance * 100, kind: "sig" });
  const wb = wbBossOf(k);
  if (wb.length) { for (const d of wb) if (ITEMS[d.item]) out.push({ item: d.item, pct: WBW_DROP_PCT / wb.length, kind: "boss", note: "ผู้ติดอันดับดาเมจ · ส่งเข้าจดหมาย" }); return out; }
  if (k === DUNGEON_BOSS) {
    if (ITEMS[REROLL_SCROLL_ITEM]) out.push({ item: REROLL_SCROLL_ITEM, pct: 100, kind: "extra", note: "ทุกคนในห้อง" });
    if (ITEMS[RED_STONE]) out.push({ item: RED_STONE, pct: RED_STONE_DUNGEON_PCT, kind: "extra" });
    for (const b of (BOSS_DROPS as { items: { item: string }[]; dropRate: number; topDropRate: number }).items) if (ITEMS[b.item]) out.push({ item: b.item, pct: BOSS_DROPS.dropRate * 100, kind: "boss", note: `คนทำดาเมจสูงสุด ${pct(BOSS_DROPS.topDropRate * 100)}` });
    return out;
  }
  if (!m.boss) for (const d of MATERIAL_DROPS) if (ITEMS[d.item]) out.push({ item: d.item, pct: d.chance * 100, kind: "mat" });
  const map = ctx.mapOfMob.get(k)?.[0];
  if (map) for (const [id, p] of gearOdds(map, m.level ?? 1, m.boss === true)) if (ITEMS[id]) out.push({ item: id, pct: p, kind: "gear" });
  if (!m.boss && !m.bossFight) for (const d of out) d.pct /= mobCountMulOf(map);   // มอนปกติในแมพเกิด ×MOB_COUNT_MUL → server หารโอกาสดรอปเท่ากัน (MapRoom.fieldDropMul)
  return out;
}

// ---------- ไอเทม: หมวด / คำอธิบาย ----------
type Cat = "weapon" | "armor" | "acc" | "potion" | "use" | "fashion" | "material";
const CAT_NAME: Record<Cat, string> = { weapon: "อาวุธ", armor: "ชุดเกราะ", acc: "เครื่องประดับ", potion: "ยา", use: "ของใช้/บัตร", fashion: "แฟชั่น", material: "วัตถุดิบ" };
const catOf = (id: string, d: ItemDef): Cat => {
  if (d.kind === "equip") { const s = EQUIP[id]?.slot; return s === "weapon" ? "weapon" : s === "accessory" ? "acc" : "armor"; }
  if (d.kind === "material") return "material";
  if (d.wingToggle || d.wskinToggle || d.costumeToggle || d.npToggle || d.petCard) return "fashion";
  if (d.heal || d.sp) return "potion";
  return "use";
};
const slotName = (s: string) => SLOTS.find((x) => x.key === s)?.name ?? (s === "accessory" ? "เครื่องประดับ" : s);
const clsName = (c?: string) => (!c || c === "all" ? "ทุกอาชีพ" : (CLASS_NAME as Record<string, string>)[c] ?? c);
const bound = (id: string, d: ItemDef) => !!(d.charBound || d.bound || /_cb$/.test(id));
function useText(d: ItemDef): string[] {
  const t: string[] = [];
  if (d.heal) t.push(`ฟื้น HP ${fmt(d.heal)}`);
  if (d.sp) t.push(`ฟื้น SP ${fmt(d.sp)}`);
  if (d.vipDays) t.push(`VIP ${d.vipDays} วัน`);
  if (d.expTicket) t.push(`EXP x2 ${d.ticketMs ? `${Math.round(d.ticketMs / 3600_000)} ชม.` : ""} (นับเวลาออนไลน์)`);
  if (d.dropTicket) t.push(`ดรอป x2 ${d.ticketMs ? `${Math.round(d.ticketMs / 3600_000)} ชม.` : ""} (นับเวลาออนไลน์)`);
  if (d.wingToggle) t.push("ปีก · กดใช้เพื่อสวม/ถอด");
  if (d.wskinToggle) t.push("สกินอาวุธ · กดใช้เพื่อสวม/ถอด");
  if (d.costumeToggle) t.push("สกินชุด · กดใช้เพื่อสวม/ถอด");
  if (d.npToggle) t.push("กรอบชื่อ · กดใช้เพื่อสวม/ถอด");
  if (d.petCard) t.push("บัตรสัตว์เลี้ยง");
  if (d.classCard) t.push("เปลี่ยนอาชีพ");
  if (d.genderCard) t.push("เปลี่ยนเพศตัวละคร");
  if (d.renameCard) t.push("เปลี่ยนชื่อตัวละคร");
  if (d.rerollScroll) t.push("สุ่มค่าออฟอุปกรณ์ใหม่");
  if (d.scroll) t.push(`ใส่ธาตุ${(ELEMENT_NAME as Record<string, string>)[d.scroll] ?? ""}ให้อาวุธ (หน้าตีบวก)`);
  if (d.box) t.push("กล่องสุ่ม · กดใช้เพื่อเปิด");
  return t;
}
function statText(id: string): [string, string][] {
  const e = EQUIP[id];
  if (!e) return [];
  const r: [string, string][] = [];
  if (e.atk) r.push(["ATK", fmt(e.atk)]);
  if (e.matk) r.push(["MATK", fmt(e.matk)]);
  if (e.def) r.push(["DEF", fmt(e.def)]); else if (e.defPct) r.push(["DEF", `${e.defPct}%`]);
  if (e.mdef) r.push(["MDEF", fmt(e.mdef)]); else if (e.mdefPct) r.push(["MDEF", `${e.mdefPct}%`]);
  if (e.maxHp) r.push(["HP", `+${fmt(e.maxHp)}`]);
  if (e.maxSp) r.push(["SP", `+${fmt(e.maxSp)}`]);
  if (e.flee) r.push(["FLEE", `+${fmt(e.flee)}`]);
  for (const [k, v] of Object.entries(e.bonus ?? {})) if (v) r.push([k.toUpperCase(), `+${v}`]);
  return r;
}

/** ช่วงค่าหลักตามสี (สูตรเดียวกับเกม: ค่าพื้นฐาน × ตัวคูณคุณภาพ gear_sets.json quality.mult · ปัดแบบ scaleStat) · ผู้เล่นขอ 2026-11-10 "ATK อาวุธสูงสุดเท่าไร ดรอปมาจะได้รู้ว่าใกล้สูงสุดแค่ไหน" */
/** อาวุธบอสดันเจี้ยน/บอสโลก: ค่าหลักคงที่ (ตัวคูณ 1 ไม่สุ่มตามสี) */
const fixedRoll = new Set<string>([...(BOSS_DROPS as { items: { item: string }[] }).items.map((b) => b.item), ...WBW_DEFS.map((d) => d.item)]);
const Q_ORDER: [number, string, string][] = [[0, "ขาว", ""], [4, "เขียว", ""], [1, "ฟ้า", ""], [2, "ม่วง", ""], [3, "ส้ม", "สูงสุดที่ดรอปได้"], [5, "แดง", "อัพสีจากส้มที่ช่างตีบวก (ได้ค่าไม่ต่ำกว่าเดิม)"]];
const Q_CSS: Record<number, string> = { 0: "#cfcfcf", 4: "#4cc46a", 1: "#4aa8ff", 2: "#b46cff", 3: "#ffb347", 5: "#ff4a4a" };
function qRangeHtml(id: string, fixed: boolean): string {
  const e = EQUIP[id];
  if (!e || fixed) return "";
  const keys: [string, number][] = ([["ATK", e.atk], ["MATK", e.matk], ["DEF", e.def], ["MDEF", e.mdef], ["HP", e.maxHp]] as [string, number | undefined][]).filter(([, v]) => !!v && v > 0) as [string, number][];
  if (!keys.length) return "";
  const M = (GEAR_SETS as { quality: { mult: [number, number][] } }).quality.mult;
  const sc = (v: number, m: number) => Math.max(1, Math.round(v * Math.round(m * 100) / 100));
  const rows = Q_ORDER.map(([q, name, note]) => { const [m0, m1] = M[q]; return `<tr><td><b style="color:${Q_CSS[q]}">${name}</b>${note ? `<div class="w-small">${note}</div>` : ""}</td><td class="w-small">×${m0.toFixed(2)}–${m1.toFixed(2)}</td>${keys.map(([, v]) => `<td class="w-r">${fmt(sc(v, m0))}–<b>${fmt(sc(v, m1))}</b></td>`).join("")}</tr>`; }).join("\n");
  const top = keys[0], pk = Math.round(top[1] * 1.45 * 1.15);
  return `<h3>ช่วงค่าตามสี (ก่อนตีบวก)</h3><table class="w-table"><thead><tr><th>สี</th><th>ตัวคูณ</th>${keys.map(([k]) => `<th class="w-r">${k}</th>`).join("")}</tr></thead><tbody>
${rows}</tbody></table>
<p class="w-small">ทุกชิ้นที่ดรอปสุ่มตัวคูณในช่วงของสีนั้น · ตัวเลขตัวหนา = สูงสุดของสี · ${top[0]} ส้มสูงสุด <b>${fmt(sc(top[1], M[3][1]))}</b> คือค่าที่ดีที่สุดที่ดรอปได้ · อัพเป็นแดงแล้ว<a href="${W}/enhance.html">ปลุกเสก</a>ครบ 5 ขั้น (+15%) ได้สูงสุดราว <b>${fmt(pk)}</b> (ยังไม่รวมตีบวก)</p>`;
}

export function buildDb(ctx: DbCtx): { pages: DbPage[]; details: DbDetail[] } {
  const { has } = ctx;
  const img = (url: string, alt: string, cls: string) => (has(url) ? `<img src="${url}" alt="${esc(alt)}" class="${cls}" loading="lazy">` : "");
  const iconUrl = (id: string, big = false): string => {
    const d = ITEMS[id];
    if (!d) return "";
    if (d.eqIcon) { const u = `/sprites/items/eq/${d.eqIcon}-${big ? 144 : 48}.png`; return has(u) ? u : has(`/sprites/items/eq/${d.eqIcon}-48.png`) ? `/sprites/items/eq/${d.eqIcon}-48.png` : ""; }
    if (!d.icon) return "";
    for (const s of big ? [64, 32] : [32, 64]) { const u = `/sprites/items/${d.icon}-${s}.png`; if (has(u)) return u; }
    for (const u of [`/sprites/items/${d.icon}.png`, `/sprites/items/${d.icon}.webp`, `/ui/mall/${d.icon}.webp`]) if (has(u)) return u;
    return "";
  };
  const ic = (id: string, cls = "w-ic") => { const u = iconUrl(id); return u ? `<img src="${u}" alt="" class="${cls}" loading="lazy">` : `<span class="${cls} w-noic"></span>`; };
  const itemLink = (id: string) => `<a class="w-il" href="${itemUrl(id)}">${ic(id)}<span>${esc(ITEMS[id]?.name ?? id)}</span></a>`;
  const elTxt = (el?: string) => (el && (ELEMENT_NAME as Record<string, string>)[el] ? `${img(`/ui/element/orb_${el}.webp`, "", "w-el")}${(ELEMENT_NAME as Record<string, string>)[el]}` : "ไร้ธาตุ");
  const mobFrames = (sheet?: string): { frames: string[]; ms: number } => {
    if (!sheet) return { frames: [], ms: 150 };
    const dir = `/sprites/monsters/${sheet}`;
    for (const [j, sub] of [[`${dir}/idle/sheet.json`, `${dir}/idle/`], [`${dir}/sheet.json`, `${dir}/`]] as const) {
      const p = path.join(ctx.pub, j.replace(/^\//, ""));
      if (!fs.existsSync(p)) continue;
      try {
        const sj = JSON.parse(fs.readFileSync(p, "utf8").replace(/^﻿/, "")) as { animations?: Record<string, { frames: string[]; frameMs?: number }> };
        const a = sj.animations?.idle ?? sj.animations?.walk;
        if (a?.frames?.length) return { frames: a.frames.map((f) => sub + f).filter((u) => has(u)), ms: a.frameMs ?? 150 };
      } catch { /* ข้าม */ }
    }
    for (const f of ["idle_0.png", "walk_0.png"]) if (has(`${dir}/${f}`)) return { frames: [`${dir}/${f}`], ms: 150 };
    return { frames: [], ms: 150 };
  };
  const mobThumb = (k: string) => mobFrames(MOBS[k].sheet).frames[0] ?? "";
  const mapBanner = (id: string) => {
    const p = path.join(ctx.pub, "loading", id, "info.json");
    if (!fs.existsSync(p)) return "";
    try { const i = JSON.parse(fs.readFileSync(p, "utf8").replace(/^﻿/, "")) as { image?: string }; return i.image ? `/loading/${id}/${i.image}` : ""; } catch { return ""; }
  };

  // ---------- มอนสเตอร์ ----------
  const mobIds = Object.keys(MOBS).filter((k) => !MOBS[k].dummy && (ctx.mapOfMob.has(k) || MOBS[k].bossFight || /^wb_/.test(k) || k === DUNGEON_BOSS) && mobThumb(k));
  const mobKind = (k: string) => (/^wb_/.test(k) ? "บอสโลก" : MOBS[k].bossFight || k === DUNGEON_BOSS ? "บอสดันเจี้ยน" : MOBS[k].boss ? "บอสแมพ" : "มอนสเตอร์");
  const drops = new Map(mobIds.map((k) => [k, dropsOf(k, ctx).sort((a, b) => b.pct - a.pct)]));
  const droppedBy = new Map<string, { mob: string; pct: number; note?: string }[]>();
  for (const [k, l] of drops) for (const d of l) droppedBy.set(d.item, [...(droppedBy.get(d.item) ?? []), { mob: k, pct: d.pct, note: d.note }]);

  const details: DbDetail[] = [];
  for (const k of mobIds) {
    const m: MobDef = MOBS[k], maps = ctx.mapOfMob.get(k) ?? [], an = mobFrames(m.sheet), banner = maps[0] ? mapBanner(maps[0]) : "";
    const dl = drops.get(k) ?? [];
    const sec = (title: string, kinds: Drop["kind"][], hint = "") => {
      const l = dl.filter((d) => kinds.includes(d.kind));
      if (!l.length) return "";
      return `<h3>${title}</h3>${hint ? `<p class="w-small">${hint}</p>` : ""}<table class="w-table w-drops"><thead><tr><th>ไอเทม</th><th>ประเภท</th><th class="w-r">โอกาส/ตัว</th></tr></thead><tbody>
${l.map((d) => `<tr><td>${itemLink(d.item)}${d.note ? `<div class="w-small">${esc(d.note)}</div>` : ""}</td><td class="w-small">${esc(itemType(d.item))}</td><td class="w-r"><b>${pct(d.pct)}</b></td></tr>`).join("\n")}</tbody></table>`;
    };
    const gear = dl.filter((d) => d.kind === "gear");
    const body = `<nav class="w-crumb"><a href="${W}/monsters.html">มอนสเตอร์</a> › ${esc(m.name)}</nav>
<section class="w-dhero"${banner ? ` style="--bg:url('${banner}')"` : ""}>
<div class="w-dpic" data-anim="${esc(an.frames.join("|"))}" data-ms="${an.ms}">${an.frames[0] ? `<img src="${an.frames[0]}" alt="${esc(m.name)}">` : ""}</div>
<div class="w-dinfo"><h1>${esc(m.name)}</h1><div class="w-badges"><span class="w-tag">Lv.${m.level ?? 1}</span><span class="w-tag ${m.boss || m.bossFight || /^wb_/.test(k) ? "w-boss" : "w-soft"}">${mobKind(k)}</span><span class="w-tag w-soft">${elTxt(m.element)}</span>${m.retaliate ? '<span class="w-tag w-soft">ตีกลับเมื่อโดนตี</span>' : ""}</div>
${maps.length ? `<p>พบที่ ${maps.map((id) => `<a href="${W}/maps.html#map-${id}">${esc(ctx.mapName(id))}</a>`).join(" · ")}</p>` : ""}</div></section>
<h3>ค่าพลัง</h3>
<div class="w-stats">${[["HP", fmt(m.maxHp)], ["ATK", fmt(m.atk ?? 0)], ["DEF", `${m.defPct ?? 0}%${m.defBonus ? ` +${fmt(m.defBonus)}` : ""}`], ["MDEF", `${m.mdefPct ?? 0}%`], ["HIT", fmt(m.hit ?? 0)], ["FLEE", fmt(m.flee ?? 0)], ["EXP", fmt(m.exp ?? 0)], ["เบี้ย", money(m)]].map(([a, b]) => `<div><small>${a}</small><b>${b}</b></div>`).join("")}</div>
<h2 class="w-h2s">ของดรอป</h2>
${dl.length ? "" : "<p>มอนตัวนี้ไม่มีของดรอป</p>"}
${sec("ของประจำตัวและรางวัลพิเศษ", ["sig", "extra", "boss"])}
${sec("วัตถุดิบ", ["mat"])}
${gear.length ? sec(`อุปกรณ์ (${gear.length} ชิ้น)`, ["gear"], m.boss ? "บอสสุ่มแยกแต่ละกลุ่ม ได้หลายชิ้นต่อครั้ง · สีของอุปกรณ์สุ่มตอนดรอป" : `ล้ม 1 ตัวมีโอกาสได้อุปกรณ์ ${pct(KILL_GEAR_PCT)} (สุ่ม 1 ชิ้นจากรายการ) · สีที่ได้: ${Object.entries(KILL_DROP_PCT).map(([q, p]) => `${Q_COLOR_NAME[Number(q)]} ${pct(p)}`).join(" · ")}`) : ""}
<p class="w-small w-note">โอกาสเป็นค่าต่อการล้ม 1 ตัว ยังไม่รวมโบนัสดรอป (VIP +20% · บัตรดรอป x2 · กิจกรรม) · ของดรอปหล่นให้ผู้ฆ่าเท่านั้น</p>`;
    details.push({ file: `mob/${k}.html`, title: m.name, cur: "monsters", body, search: { s: `mob/${k}`, t: `${m.name} Lv.${m.level ?? 1}`, g: mobKind(k), x: `${m.name} ${maps.map(ctx.mapName).join(" ")} ${dl.slice(0, 12).map((d) => ITEMS[d.item]?.name).join(" ")}` } });
  }

  // หน้าดัชนีมอน
  const mapsWithMobs = [...new Set(mobIds.flatMap((k) => ctx.mapOfMob.get(k) ?? []))].sort((a, b) => Math.min(...mobIds.filter((k) => ctx.mapOfMob.get(k)?.includes(a)).map((k) => MOBS[k].level ?? 0)) - Math.min(...mobIds.filter((k) => ctx.mapOfMob.get(k)?.includes(b)).map((k) => MOBS[k].level ?? 0)));
  const els = [...new Set(mobIds.map((k) => MOBS[k].element ?? "none"))];
  const mobRows = [...mobIds].sort((a, b) => (MOBS[a].level ?? 0) - (MOBS[b].level ?? 0)).map((k) => {
    const m = MOBS[k], maps = ctx.mapOfMob.get(k) ?? [], sig = (drops.get(k) ?? []).find((d) => d.kind === "sig" || d.kind === "boss");
    return `<a class="w-mcard" href="${mobUrl(k)}" data-q="${esc(`${m.name} ${maps.map(ctx.mapName).join(" ")}`)}" data-map="${esc(maps.join(" "))}" data-el="${m.element ?? "none"}" data-kind="${esc(mobKind(k))}">
<span class="w-mthumb"><img src="${mobThumb(k)}" alt="" loading="lazy"></span><span class="w-mtx"><b>${esc(m.name)}</b><small>Lv.${m.level ?? 1} · ${mobKind(k)} · ${elTxt(m.element)}</small><small>${maps.length ? esc(maps.map(ctx.mapName).join(" · ")) : "ดันเจี้ยน/กิจกรรม"}</small>${sig ? `<small class="w-msig">${ic(sig.item, "w-ic16")}${esc(ITEMS[sig.item].name)}</small>` : ""}</span></a>`;
  }).join("\n");
  const chips = (name: string, opts: [string, string][]) => `<div class="w-chips" data-chip="${name}"><button class="on" data-v="">ทั้งหมด</button>${opts.map(([v, t]) => `<button data-v="${esc(v)}">${t}</button>`).join("")}</div>`;
  const monBody = `<section id="monsters"><h2>มอนสเตอร์</h2><p>มอนสเตอร์ทั้งหมด ${mobIds.length} ตัว · กดที่มอนเพื่อดูค่าพลัง แมพที่พบ และของดรอปทุกชิ้นพร้อมโอกาส</p>
<div class="w-tools" data-list=".w-mcard"><input class="w-filter2" type="search" placeholder="ค้นหาชื่อมอนหรือแมพ" aria-label="ค้นหามอน">
${chips("kind", [["มอนสเตอร์", "มอนทั่วไป"], ["บอสแมพ", "บอสแมพ"], ["บอสดันเจี้ยน", "บอสดันเจี้ยน"], ["บอสโลก", "บอสโลก"]])}
${chips("el", els.map((e) => [e, e === "none" ? "ไร้ธาตุ" : `${img(`/ui/element/orb_${e}.webp`, "", "w-el")}${(ELEMENT_NAME as Record<string, string>)[e] ?? e}`]))}
<select class="w-sel" data-sel="map" aria-label="แมพ"><option value="">ทุกแมพ</option>${mapsWithMobs.map((id) => `<option value="${id}">${esc(ctx.mapName(id))}</option>`).join("")}</select>
<span class="w-count"></span></div>
<div class="w-mgrid">${mobRows}</div></section>`;

  // ---------- ไอเทม ----------
  const itemIds = Object.keys(ITEMS).filter((id) => !ITEMS[id].legacy && !/^candy_/.test(id));
  const shopOf = new Map<string, { npc: string; price: number; minLevel: number }[]>();
  for (const npc of shopNpcIds()) for (const r of shopRows(npc)) shopOf.set(r.item, [...(shopOf.get(r.item) ?? []), { npc, price: r.price, minLevel: r.minLevel }]);
  const mallOf = new Map<string, { name: string; price: number; count: number }[]>();
  for (const p of MALL_PRODUCTS as readonly { id: string; name: string; price: number; item?: string; grant?: { item: string; count: number }[] }[]) {
    for (const g of p.grant ?? (p.item ? [{ item: p.item, count: 1 }] : [])) if (ITEMS[g.item]) mallOf.set(g.item, [...(mallOf.get(g.item) ?? []), { name: p.name, price: p.price, count: g.count }]);
  }
  const towerOf = new Map<string, number[]>();
  for (let f = 10; f <= TOWER_FLOORS; f += 10) { try { for (const it of chestOf(f).items) towerOf.set(it.item, [...(towerOf.get(it.item) ?? []), f]); } catch { /* ไม่มีกล่อง */ } }
  const wingGacha = new Set(WG_POOL.map((w) => w.item)), wingLimited = new Set(WG_LIMITED.map((w) => w.item));   // ชุดแรก = ลิมิเต็ด (2026-11-01)
  function itemType(id: string): string {
    const d = ITEMS[id]; if (!d) return "";
    const c = catOf(id, d), e = EQUIP[id];
    return e ? `${slotName(e.slot)}${e.tier ? ` ${e.tier}` : ""}` : CAT_NAME[c];
  }
  for (const id of itemIds) {
    const d = ITEMS[id], c = catOf(id, d), e = EQUIP[id], big = iconUrl(id, true);
    const by = (droppedBy.get(id) ?? []).sort((a, b) => b.pct - a.pct);
    const shops = shopOf.get(id) ?? [], mall = mallOf.get(id) ?? [], tw = towerOf.get(id) ?? [];
    const sell = e ? gearSellPrice(id) : sellPriceOf(id);
    const src: string[] = [];
    if (shops.length) src.push(`<h3>ร้านค้า NPC</h3><table class="w-table"><thead><tr><th>ร้าน</th><th class="w-r">ราคา</th><th>เลเวลที่ซื้อได้</th></tr></thead><tbody>${shops.map((s) => `<tr><td>${esc(shopTitle(s.npc) || s.npc)}</td><td class="w-r">${fmt(s.price)} เบี้ย</td><td>${s.minLevel > 1 ? `Lv.${s.minLevel}+` : "ทุกเลเวล"}</td></tr>`).join("")}</tbody></table>`);
    if (by.length) src.push(`<h3>ดรอปจากมอนสเตอร์ (${by.length})</h3><table class="w-table w-drops"><thead><tr><th>มอนสเตอร์</th><th>แมพ</th><th class="w-r">โอกาส/ตัว</th></tr></thead><tbody>${by.map((b) => `<tr><td><a class="w-il" href="${mobUrl(b.mob)}"><img src="${mobThumb(b.mob)}" alt="" class="w-ic w-pix" loading="lazy"><span>${esc(MOBS[b.mob].name)} <small>Lv.${MOBS[b.mob].level ?? 1}</small></span></a>${b.note ? `<div class="w-small">${esc(b.note)}</div>` : ""}</td><td class="w-small">${esc((ctx.mapOfMob.get(b.mob) ?? []).map(ctx.mapName).join(" · ") || mobKind(b.mob))}</td><td class="w-r"><b>${pct(b.pct)}</b></td></tr>`).join("")}</tbody></table>`);
    if (mall.length) src.push(`<h3>ร้านทอง</h3><ul>${mall.map((x) => `<li>${esc(x.name)}${x.count > 1 ? ` (×${fmt(x.count)})` : ""} · ${fmt(x.price)} ทอง</li>`).join("")}</ul>`);
    if (tw.length) src.push(`<h3>หอคอย</h3><p>กล่องรางวัลชั้นบอส ${tw.map((f) => `ชั้น ${f}`).join(" · ")}</p>`);
    if (wingGacha.has(id)) src.push(`<h3>กาชาปีก</h3><p>สุ่มได้จากกาชาปีก (รวมชิ้นส่วนครบแล้วประกอบเป็นปีก)</p>`);
    if (wingLimited.has(id)) src.push(`<h3>ปีกลิมิเต็ด</h3><p>ปีกกาชาชุดแรก เลิกสุ่มแล้ว (ผู้ที่มีชิ้นส่วนเหลือยังประกอบได้)</p>`);
    const info: [string, string][] = [["ประเภท", itemType(id)]];
    if (e) { info.push(["เลเวลที่ใส่ได้", `Lv.${e.level}`], ["อาชีพ", clsName(e.cls)]); if (e.tier) info.push(["เทียร์", e.tier]); }
    for (const u of useText(d)) info.push(["ผลการใช้", u]);
    if (d.price && !shops.length) info.push(["ราคาซื้อ", `${fmt(d.price)} เบี้ย`]);
    if (sell) info.push(["ขายให้ NPC", `${fmt(sell)} เบี้ย${e ? " (ชิ้นธรรมดา +0)" : ""}`]);
    info.push(["เทรด/ขาย", bound(id, d) ? "ผูกตัวละคร (เทรด/ขาย/ลงตลาดไม่ได้)" : "ได้"]);
    const st = statText(id);
    const body = `<nav class="w-crumb"><a href="${W}/item-db.html">ไอเทม</a> › <a href="${W}/item-db.html#${c}">${CAT_NAME[c]}</a> › ${esc(d.name)}</nav>
<section class="w-dhero w-ihero"><div class="w-dpic w-ipic">${big ? `<img src="${big}" alt="${esc(d.name)}">` : '<span class="w-noic"></span>'}</div>
<div class="w-dinfo"><h1>${esc(d.name)}</h1><div class="w-badges"><span class="w-tag">${esc(itemType(id))}</span>${e ? `<span class="w-tag w-soft">Lv.${e.level}</span><span class="w-tag w-soft">${esc(clsName(e.cls))}</span>` : ""}${bound(id, d) ? '<span class="w-tag w-soft">ผูกตัวละคร</span>' : ""}</div></div></section>
${st.length ? `<h3>ค่าพื้นฐาน</h3><div class="w-stats">${st.map(([a, b]) => `<div><small>${a}</small><b>${b}</b></div>`).join("")}</div><p class="w-small">ค่าพื้นฐานของชิ้นสีขาว +0 · สีที่สูงขึ้นมีออฟเพิ่ม · ตีบวกเพิ่มค่า (ดู <a href="${W}/equipment.html">อุปกรณ์</a> · <a href="${W}/enhance.html">ตีบวก</a>)</p>` : ""}
${qRangeHtml(id, fixedRoll.has(id))}
<h3>ข้อมูล</h3><table class="w-kv w-kv2">${info.map(([a, b]) => `<tr><th>${a}</th><td>${b}</td></tr>`).join("")}</table>
<h2 class="w-h2s">วิธีได้รับ</h2>${src.length ? src.join("\n") : "<p>ยังไม่มีแหล่งได้รับประจำในเกม (ของจากกิจกรรม/แพ็กพิเศษ/รางวัลเฉพาะ)</p>"}`;
    details.push({ file: `item/${id}.html`, title: d.name, cur: "item-db", body, search: { s: `item/${id}`, t: d.name, g: `ไอเทม · ${itemType(id)}`, x: `${d.name} ${itemType(id)} ${by.slice(0, 8).map((b) => MOBS[b.mob].name).join(" ")}` } });
  }
  const cats = Object.keys(CAT_NAME) as Cat[];
  const byCat = (c: Cat) => itemIds.filter((id) => catOf(id, ITEMS[id]) === c).sort((a, b) => (EQUIP[a]?.level ?? 0) - (EQUIP[b]?.level ?? 0) || ITEMS[a].name.localeCompare(ITEMS[b].name, "th"));
  const isGear = (c: Cat) => c === "weapon" || c === "armor" || c === "acc";
  const itemRow = (id: string) => {
    const d = ITEMS[id], e = EQUIP[id], by = droppedBy.get(id)?.length ?? 0, shop = shopOf.has(id);
    const src = [shop ? "ร้าน NPC" : "", by ? `ดรอป ${by} ตัว` : "", mallOf.has(id) ? "ร้านทอง" : "", towerOf.has(id) ? "หอคอย" : "", wingGacha.has(id) ? "กาชา" : ""].filter(Boolean).join(" · ");
    const mid = isGear(catOf(id, d))
      ? `<td>${e ? `Lv.${e.level}` : "—"}</td><td class="w-small">${esc(clsName(e?.cls))}</td><td class="w-small">${statText(id).slice(0, 3).map(([a, b]) => `${a} ${b}`).join(" · ")}</td>`
      : `<td class="w-small">${esc(useText(d).join(" · ") || "—")}</td>`;
    return `<tr data-q="${esc(`${d.name} ${itemType(id)} ${e ? clsName(e.cls) : ""}`)}" data-cls="${e?.cls ?? ""}"><td>${itemLink(id)}</td><td class="w-small">${esc(itemType(id))}</td>${mid}<td class="w-small">${src || "—"}</td></tr>`;
  };
  const head = (c: Cat) => (isGear(c) ? "<th>ไอเทม</th><th>ประเภท</th><th>เลเวล</th><th>อาชีพ</th><th>ค่าหลัก</th><th>วิธีได้รับ</th>" : "<th>ไอเทม</th><th>ประเภท</th><th>ผลการใช้</th><th>วิธีได้รับ</th>");
  const itemBody = `<section id="item-db"><h2>ฐานข้อมูลไอเทม</h2><p>ไอเทมทั้งหมด ${itemIds.length} ชิ้น · กดชื่อไอเทมเพื่อดูค่าพื้นฐาน มอนที่ดรอปพร้อมโอกาส ร้านที่ขาย และราคาขายคืน</p>
<div class="w-tabs" role="tablist">${cats.map((c, i) => `<button role="tab" data-tab="${c}"${i ? "" : ' class="on"'}>${CAT_NAME[c]} <small>${byCat(c).length}</small></button>`).join("")}</div>
<div class="w-tools" data-list=".w-tabp:not([hidden]) tr[data-q]"><input class="w-filter2" type="search" placeholder="ค้นหาชื่อไอเทม" aria-label="ค้นหาไอเทม">
<select class="w-sel" data-sel="cls" aria-label="อาชีพ"><option value="">ทุกอาชีพ</option>${["all", ...Object.keys(CLASS_NAME)].map((c) => `<option value="${c}">${esc(clsName(c))}</option>`).join("")}</select><span class="w-count"></span></div>
${cats.map((c, i) => `<div class="w-tabp" data-tabp="${c}"${i ? " hidden" : ""}><table class="w-table w-items"><thead><tr>${head(c)}</tr></thead><tbody>${byCat(c).map(itemRow).join("\n")}</tbody></table></div>`).join("\n")}</section>`;

  const plain = (h: string) => h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  return {
    pages: [
      { slug: "monsters", title: "มอนสเตอร์", group: "โลกของเกม", order: 2, icon: "/ui/hud/coin-menu/dungeon_256.png", body: monBody, text: plain(monBody).slice(0, 3000) },
      { slug: "item-db", title: "ฐานข้อมูลไอเทม", group: "อุปกรณ์และไอเทม", order: 8, icon: "/ui/hud/coin-menu/bag_256.png", body: itemBody, text: plain(itemBody).slice(0, 3000) },
    ],
    details,
  };
}
