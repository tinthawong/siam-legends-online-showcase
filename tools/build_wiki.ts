// สร้าง wiki เกม (ผู้ใช้สั่ง 2026-10-24) → client/public/wiki/*.html เสิร์ฟที่ /wiki/
//   node tools/run_build_wiki.mjs
// หน้าคำอธิบายระบบ: wiki-src/sections/<slug>.html (บรรทัดแรก <!-- title | group | order | icon -->)
// หน้าตาราง (สร้างจากข้อมูลเกมจริงทุกครั้ง): มอนสเตอร์ · แมพ · อุปกรณ์ · วัตถุดิบ/ไอเทม
import { BOSS_DROP_DEFS } from "../shared/bossDropItems";
import { WBW_DEFS } from "../shared/worldBossWeapons";
import GEAR_SETS_Q from "../shared/data/gear_sets.json";
import fs from "node:fs";
import path from "node:path";
import { MOBS } from "../shared/game";
import { ITEMS } from "../shared/items";
import { MAPS } from "../shared/map";
import { EQUIP, SLOTS } from "../shared/equipment";
import { CLASS_NAME } from "../shared/classNames";
import { ELEMENT_NAME } from "../shared/elementScroll";
import { buildDb } from "./wiki_db";

const ROOT = process.cwd();
const PUB = path.join(ROOT, "client/public");
const OUT = path.join(PUB, "wiki");
const SRC = path.join(ROOT, "wiki-src/sections");
fs.mkdirSync(OUT, { recursive: true });

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
const fmt = (n: number) => Math.round(n).toLocaleString("en-US");
const has = (url: string) => fs.existsSync(path.join(PUB, url.replace(/^\//, "")));
const img = (url: string, alt: string, cls = "w-ic") => (has(url) ? `<img src="${url}" alt="${esc(alt)}" class="${cls}" loading="lazy">` : "");
const itemIcon = (id: string, size: 32 | 64 = 32) => {
  const d = ITEMS[id];
  if (!d) return "";
  if (d.eqIcon) return img(`/sprites/items/eq/${d.eqIcon}-48.png`, d.name);
  return d.icon ? img(`/sprites/items/${d.icon}-${size}.png`, d.name) : "";
};
const elIcon = (el?: string) => (el && (ELEMENT_NAME as Record<string, string>)[el] ? `${img(`/ui/element/orb_${el}.webp`, ELEMENT_NAME[el as keyof typeof ELEMENT_NAME], "w-el")}${ELEMENT_NAME[el as keyof typeof ELEMENT_NAME]}` : "—");
const mobImg = (sheet?: string) => {
  if (!sheet) return "";
  for (const f of ["idle_0.png", "walk_0.png", "idle/idle_0.png"]) if (has(`/sprites/monsters/${sheet}/${f}`)) return `/sprites/monsters/${sheet}/${f}`;
  return "";
};
const readJson = (p: string) => JSON.parse(fs.readFileSync(p, "utf8").replace(/^﻿/, ""));

// ---------- หน้า ----------
interface Page { slug: string; title: string; group: string; order: number; icon: string; body: string; text: string }
const pages: Page[] = [];
const GROUPS = ["เริ่มเล่นและตัวละคร", "อาชีพและสกิล", "อุปกรณ์และไอเทม", "โลกของเกม", "เนื้อหาและกิจกรรม", "สังคมและการค้า", "ร้านค้าและแฟชั่น"];
const plain = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

// คำอธิบายระบบ (เขียนจากโค้ด)
if (fs.existsSync(SRC)) for (const f of fs.readdirSync(SRC).filter((x) => x.endsWith(".html")).sort()) {
  const raw = fs.readFileSync(path.join(SRC, f), "utf8");
  const m = /<!--\s*title:\s*(.*?)\s*\|\s*group:\s*(.*?)\s*\|\s*order:\s*(\d+)\s*(?:\|\s*icon:\s*(.*?)\s*)?-->/.exec(raw);
  if (!m) { console.warn("ข้าม (ไม่มีหัว):", f); continue; }
  const body = raw.slice(m.index + m[0].length).trim();
  pages.push({ slug: f.replace(/\.html$/, ""), title: m[1], group: m[2], order: Number(m[3]), icon: m[4] && has(m[4]) ? m[4] : "", body, text: plain(body) });
}

// แมพ: จาก MAPS + ข้อมูลหน้าโหลด (loading/<id>/info.json) · มอนในแมพจาก zones
const mapMobs = (id: string) => Object.keys(((MAPS as Record<string, unknown>)[id] as { zones?: Record<string, unknown> }).zones ?? {}).filter((k) => MOBS[k] && !MOBS[k].dummy);   // ไม่นับหุ่นซ้อม
const mapOfMob = new Map<string, string[]>();
for (const id of Object.keys(MAPS)) for (const k of mapMobs(id)) mapOfMob.set(k, [...(mapOfMob.get(k) ?? []), id]);
const mapName = (id: string) => ((MAPS as Record<string, { name?: string }>)[id]?.name ?? id);
{
  const rows: string[] = [];
  const ids = Object.keys(MAPS).filter((id) => id !== "dungeon-lobby" && !id.startsWith("duel-") && id !== "guildwar-1");   // สนามศึกชิงเมือง = เข้าจากหน้าศึกเท่านั้น (หน้า siege.html)   // แมพดวลยังไม่มีทางเข้า (รอระบบดวล) = ไม่ลงวิกิ
  const info = (id: string) => { const p = path.join(PUB, "loading", id, "info.json"); return fs.existsSync(p) ? readJson(p) : null; };
  const lv = (id: string) => { const L = mapMobs(id).map((k) => MOBS[k].level ?? 1); const i = info(id); return L.length ? [Math.min(...L), Math.max(...L)] : i?.levelMin ? [i.levelMin, i.levelMax] : null; };
  ids.sort((a, b) => (lv(a)?.[0] ?? 0) - (lv(b)?.[0] ?? 0));
  for (const id of ids) {
    const i = info(id), L = lv(id), mobs = mapMobs(id).sort((a, b) => (MOBS[a].level ?? 0) - (MOBS[b].level ?? 0));
    const pic = i?.image ? img(`/loading/${id}/${i.image}`, mapName(id), "w-map") : "";
    const exits = [...new Set((((MAPS as Record<string, { exits?: { to: string }[] }>)[id]).exits ?? []).map((e) => e.to).filter((t) => (MAPS as Record<string, unknown>)[t]))];
    rows.push(`<article class="w-card" id="map-${id}"><h3>${esc(mapName(id))}${L ? ` <span class="w-tag">Lv.${L[0]}–${L[1]}</span>` : id === "nakhon-suwan" ? ' <span class="w-tag">เมืองหลัก</span>' : ""}</h3>${pic}
${i?.subtitle ? `<p>${esc(i.subtitle)}</p>` : ""}
${mobs.length ? `<p><b>มอนสเตอร์:</b> ${mobs.map((k) => `<a href="mob/${k}.html">${esc(MOBS[k].name)} Lv.${MOBS[k].level}</a>${MOBS[k].boss ? " 👑" : ""}`).join(" · ")}</p>` : ""}
${exits.length ? `<p><b>เดินทางไป:</b> ${exits.map((t) => `<a href="#map-${t}">${esc(mapName(t))}</a>`).join(" · ")}</p>` : ""}
${Array.isArray(i?.tips) && i.tips.length ? `<ul class="w-tips">${i.tips.slice(0, 3).map((t: string) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}</article>`);
  }
  const body = `<section id="maps"><h2>แมพ</h2><p>แมพทั้งหมด ${ids.length} แมพ เรียงตามเลเวลมอนสเตอร์ · 👑 = บอสประจำแมพ · กดชื่อมอนเพื่อดูข้อมูล</p><div class="w-grid w-grid-map">${rows.join("\n")}</div></section>`;
  pages.push({ slug: "maps", title: "แมพ", group: "โลกของเกม", order: 1, icon: "/ui/hud/coin-menu/map_256.png", body, text: plain(body) });
}

// มอนสเตอร์ + ฐานข้อมูลไอเทม + หน้ารายตัว (tools/wiki_db.ts)
const db = buildDb({ pub: PUB, has, mapName, mapOfMob });
pages.push(...db.pages);

// อุปกรณ์: ตามเลเวลที่ใส่ได้ · ช่อง · อาชีพ (ไม่รวมของเก่าที่ถอดออก)
{
  const slotName = (s: string) => SLOTS.find((x) => x.key === s)?.name ?? (s === "accessory" ? "เครื่องประดับ" : s);
  const clsName = (c?: string) => (!c || c === "all" ? "ทุกอาชีพ" : (CLASS_NAME as Record<string, string>)[c] ?? c);
  const list = Object.values(EQUIP).filter((e) => ITEMS[e.item] && !(ITEMS[e.item] as { legacy?: boolean }).legacy)   // ป้าย unobtainable ไม่อัปเดตแล้ว (อุปกรณ์เทียร์ดรอปได้จริง) · ตัดเฉพาะของที่ถอดออกจากเกม.sort((a, b) => a.level - b.level || a.slot.localeCompare(b.slot));
  const byLv = new Map<number, typeof list>();
  for (const e of list) byLv.set(e.level, [...(byLv.get(e.level) ?? []), e]);
  const stat = (e: (typeof list)[number]) => [e.atk ? `ATK ${fmt(e.atk)}` : "", e.matk ? `MATK ${fmt(e.matk)}` : "", e.def ? `DEF ${fmt(e.def)}` : e.defPct ? `DEF ${e.defPct}%` : "", e.mdef ? `MDEF ${fmt(e.mdef)}` : e.mdefPct ? `MDEF ${e.mdefPct}%` : "", e.maxHp ? `HP +${fmt(e.maxHp)}` : "", e.maxSp ? `SP +${fmt(e.maxSp)}` : "", e.flee ? `FLEE +${fmt(e.flee)}` : "", ...Object.entries(e.bonus ?? {}).filter(([, v]) => v).map(([k, v]) => `${k.toUpperCase()} +${v}`)].filter(Boolean).join(" · ");
  // ATK/MATK สูงสุดที่ดรอปได้ (ส้ม ×1.35 · gear_sets.json quality.mult) · อาวุธบอสดันเจี้ยน/บอสโลก ค่าคงที่ (ผู้เล่นขอ 2026-11-10)
  const fixedW = new Set<string>([...BOSS_DROP_DEFS.map((d) => d.item), ...WBW_DEFS.map((d) => d.item)]);
  const oMax = (GEAR_SETS_Q as { quality: { mult: [number, number][] } }).quality.mult[3][1];
  const topAtk = (e: (typeof list)[number]) => { const v = e.atk || e.matk; if (!v || e.slot !== "weapon") return ""; const k = e.atk ? "ATK" : "MATK"; return fixedW.has(e.item) ? `${k} ${fmt(v)} (คงที่)` : `${k} <b>${fmt(Math.round(v * oMax))}</b>`; };
  const groups = [...byLv.entries()].map(([lv, l]) => `<details class="w-det"${lv <= 1 ? " open" : ""}><summary>เลเวล ${lv} <span class="w-small">(${l.length} ชิ้น)</span></summary>
<table class="w-table"><thead><tr><th></th><th>ชื่อ</th><th>ช่อง</th><th>อาชีพ</th><th>ค่าพื้นฐาน</th><th>อาวุธ: สูงสุดที่ดรอป (ส้ม)</th></tr></thead><tbody>
${l.map((e) => `<tr data-q="${esc(ITEMS[e.item].name)}"><td>${itemIcon(e.item)}</td><td><a href="item/${e.item}.html">${esc(ITEMS[e.item].name)}</a></td><td>${esc(slotName(e.slot))}</td><td>${esc(clsName(e.cls))}</td><td class="w-small">${stat(e)}</td><td class="w-small">${topAtk(e)}</td></tr>`).join("\n")}</tbody></table></details>`).join("\n");
  const body = `<section id="equipment-list"><h2>รายการอุปกรณ์</h2><p>อุปกรณ์ที่หาได้ในเกม ${list.length} ชิ้น แบ่งตามเลเวลที่ใส่ได้ · ค่าในตารางเป็นค่าพื้นฐาน (ยังไม่รวมคุณภาพ ออฟสุ่ม และระดับตีบวก — ดูหน้า <a href="equipment.html">อุปกรณ์</a> และ <a href="enhance.html">ตีบวก</a>)</p>
<input class="w-filter" type="search" placeholder="ค้นหาชื่ออุปกรณ์" data-filter=".w-det tr[data-q]">${groups}</section>`;
  pages.push({ slug: "equipment-list", title: "รายการอุปกรณ์", group: "อุปกรณ์และไอเทม", order: 9, icon: "/ui/hud/coin-menu/bag_256.png", body, text: plain(body).slice(0, 3000) });
}

// วัตถุดิบ/ของดรอป (ไอเทมชนิด material ที่มีรูป)
{
  const dropFrom = new Map<string, string[]>();
  for (const [k, m] of Object.entries(MOBS)) if (m.drop) dropFrom.set(m.drop.item, [...(dropFrom.get(m.drop.item) ?? []), k]);
  const mats = Object.entries(ITEMS).filter(([id, d]) => d.kind === "material" && d.icon && !/^candy_/.test(id) && has(`/sprites/items/${d.icon}-32.png`));
  const body = `<section id="materials"><h2>วัตถุดิบและของดรอป</h2><p>วัตถุดิบในเกม ${mats.length} ชนิด · ของดรอปประจำมอนบอกว่าได้จากมอนตัวไหน</p>
<input class="w-filter" type="search" placeholder="ค้นหาวัตถุดิบหรือมอน" data-filter=".w-mat">
<table class="w-table"><thead><tr><th></th><th>ชื่อ</th><th>ได้จาก</th></tr></thead><tbody>
${mats.map(([id, d]) => { const src = dropFrom.get(id) ?? []; return `<tr class="w-mat" data-q="${esc(`${d.name} ${src.map((k) => MOBS[k].name).join(" ")}`)}"><td>${itemIcon(id)}</td><td><a href="item/${id}.html">${esc(d.name)}</a></td><td class="w-small">${src.length ? src.map((k) => `<a href="mob/${k}.html">${esc(MOBS[k].name)}</a>`).join(" · ") : "—"}</td></tr>`; }).join("\n")}</tbody></table></section>`;
  pages.push({ slug: "materials", title: "วัตถุดิบและของดรอป", group: "อุปกรณ์และไอเทม", order: 10, icon: "/sprites/items/crab-claw-64.png", body, text: plain(body).slice(0, 3000) });
}

// ---------- เขียนไฟล์ ----------
// ไอคอนหน้าวิกิชุดใหม่ (ผู้ใช้ส่ง 2026-10-25 · tools/import_wiki_icons.py): มีไฟล์ ui/wiki-icons/<slug>.png = ใช้แทนไอคอนเดิม
for (const p of pages) if (has(`/ui/wiki-icons/${p.slug}.png`)) p.icon = `/ui/wiki-icons/${p.slug}.png`;
const groupsSorted = GROUPS.filter((g) => pages.some((p) => p.group === g)).concat([...new Set(pages.map((p) => p.group))].filter((g) => !GROUPS.includes(g)));
const inGroup = (g: string) => pages.filter((p) => p.group === g).sort((a, b) => a.order - b.order);
const nav = (cur: string) => groupsSorted.map((g) => `<div class="w-navg"><b>${esc(g)}</b>${inGroup(g).map((p) => `<a href="/wiki/${p.slug}.html"${p.slug === cur ? ' class="on" aria-current="page"' : ""}>${p.icon ? `<img src="${p.icon}" alt="" loading="lazy">` : ""}${esc(p.title)}</a>`).join("")}</div>`).join("");
const shell = (title: string, cur: string, main: string) => `<!doctype html>
<html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} · Siam Legends Online Wiki</title><meta name="description" content="คู่มือและข้อมูลเกม Siam Legends Online">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Sarabun:wght@400;600;700;800&family=Pridi:wght@600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/wiki/wiki.css"></head><body>
<header class="w-top"><button class="w-burger" aria-label="เมนู">☰</button><a class="w-brand" href="/wiki/index.html"><img src="/ui/logo.webp" alt="Siam Legends Online"><span>วิกิ</span></a>
<input class="w-search" type="search" placeholder="ค้นหาในวิกิ…" aria-label="ค้นหา"><a class="w-play" href="/play">เข้าเกม ▸</a></header>
<div class="w-wrap"><nav class="w-nav" aria-label="หมวดหมู่">${nav(cur)}</nav><main class="w-main">${main}</main></div>
<div class="w-results" hidden></div>
<footer class="w-foot">ข้อมูลในวิกินี้สร้างจากข้อมูลเกมจริง อัปเดตทุกครั้งที่เกมอัปเดต · <a href="/">Siam Legends Online</a></footer>
<script src="/wiki/wiki.js"></script></body></html>`;

for (const p of pages) fs.writeFileSync(path.join(OUT, `${p.slug}.html`), shell(p.title, p.slug, p.body));
for (const dir of ["mob", "item"]) { fs.rmSync(path.join(OUT, dir), { recursive: true, force: true }); fs.mkdirSync(path.join(OUT, dir), { recursive: true }); }   // หน้ารายตัวสร้างใหม่หมดทุกครั้ง (ไอเทม/มอนที่ถูกเอาออกไม่ค้าง)
for (const d of db.details) fs.writeFileSync(path.join(OUT, d.file), shell(d.title, d.cur, d.body));
// หน้าแรก
const home = `<section class="w-hero"><img src="/ui/logo.webp" alt="Siam Legends Online"><div><h1>วิกิ Siam Legends Online</h1><p>คู่มือเกม MMORPG ธีมไทย เล่นผ่านเว็บทั้งมือถือและคอม · รวมข้อมูลอาชีพ สกิล แมพ มอนสเตอร์ อุปกรณ์ ตีบวก ดันเจี้ยน บอสโลก และระบบต่าง ๆ</p><a class="w-btn" href="start.html">เริ่มต้นเล่น ▸</a></div></section>
${groupsSorted.map((g) => `<h2 class="w-gh">${esc(g)}</h2><div class="w-tiles">${inGroup(g).map((p) => `<a class="w-tile" href="${p.slug}.html">${p.icon ? `<img src="${p.icon}" alt="" loading="lazy">` : ""}<b>${esc(p.title)}</b><small>${esc(p.text.slice(0, 70))}…</small></a>`).join("")}</div>`).join("\n")}`;
fs.writeFileSync(path.join(OUT, "index.html"), shell("หน้าแรก", "", home));
fs.writeFileSync(path.join(OUT, "search.json"), JSON.stringify([...pages.map((p) => ({ s: p.slug, t: p.title, g: p.group, x: p.text.slice(0, 4000) })), ...db.details.map((d) => ({ ...d.search, x: d.search.x.slice(0, 300) }))]));
for (const f of ["wiki.css", "wiki.js"]) fs.copyFileSync(path.join(ROOT, "wiki-src", f), path.join(OUT, f));
console.log(`วิกิ ${pages.length} หน้า + มอน/ไอเทม ${db.details.length} หน้า → client/public/wiki/ ·`, groupsSorted.map((g) => `${g} ${inGroup(g).length}`).join(" · "));
