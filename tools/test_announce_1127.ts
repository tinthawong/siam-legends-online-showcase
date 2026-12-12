// ประกาศ 27 พ.ย. (แพ็ก announce_1127 + announce_1125): ลำดับ · ป้าย NEW ค้าง · ปุ่มมีตัวฟัง · ข้อความตรงเกม · ภาพครบ
// รัน: bundle แบบ tools/run_test_*.mjs
import { existsSync, readFileSync } from "node:fs";
import ANN from "../shared/data/announcements.json";
import { ANN_EVENTS, goOk, parseNotices, visibleNotices, firstPick } from "../client/src/ui/announceModel";
import { MOBS } from "../shared/game";
import { ITEMS } from "../shared/items";
import { TOWER_WEEKLY_TOP_REWARD } from "../shared/tower";

let pass = 0, fail = 0;
const ok = (c: boolean, m: string, ...x: unknown[]) => { if (c) pass++; else { fail++; console.log("  ✗", m, ...x); } };
const all = parseNotices(ANN)!.filter((n) => n.id !== "fix_1203b" && n.id !== "preset_1203"), LATER = new Set(["duel_open", "heaven_book", "pass_s2"]);   // fix_1203b = ข่าวแก้ไขด่วนรุ่น 193   // ข่าวที่ใส่ทีหลัง (3 ธ.ค.) อยู่บนสุด
const list = all.filter((n) => !LATER.has(n.id));
const ORDER = ["skin_tw_thunder", "item_potion2k5k", "soon_guildwar", "soon_yutthahatthi", "soon_guildhouse", "soon_graphics",
  "map_heaven11", "map_heaven10", "map_heaven9", "map_heaven8", "map_heaven7", "map_heaven6", "map_heaven5", "map_heaven4"];
ok(list.slice(0, 14).map((n) => n.id).join() === ORDER.join(), "ลำดับบนลงล่างตามแพ็ก (ไม่นับข่าว 3 ธ.ค. · ข่าวเร็วๆ นี้สนามดวลลบแล้ว)", list.slice(0, 14).map((n) => n.id));
ok(list.slice(0, 14).every((n) => n.isNew === 1) && list.slice(14).every((n) => n.isNew === undefined), "NEW ค้างเฉพาะ 14 ข่าวนี้ · ข่าวอื่นไม่มี NEW");
ok(all.slice(0, 3).map((n) => n.id).join() === "heaven_book,duel_open,pass_s2" && all[1].go?.event === "open-duel" && all[1].isNew === 1 && !all.some((n) => n.id === "soon_duel1v1"), "3 ธ.ค.: ข่าวเปิดสนามดวลบนสุด (ปุ่มไปสนามดวล) · ลบข่าวเร็วๆ นี้สนามดวล");
ok(firstPick(visibleNotices(all, () => true), new Set()) === all[0].id, "ข่าวแรกเปิดค้าง = ข่าวบนสุด");
const win = readFileSync("client/src/ui/announceWindow.ts", "utf8");
ok(win.includes("n.isNew === 1 ? '<span class=\"an-new\">NEW</span>'") && !win.includes("read.has(n.id) ? \"\" : '<span class=\"an-new\">"), "ป้าย NEW ขึ้นตาม isNew (ไม่หายเมื่ออ่าน)");
const main = readFileSync("client/src/main.ts", "utf8"), shop = readFileSync("client/src/ui/shopWindow.ts", "utf8");
ok(ANN_EVENTS.has("go-map") && ANN_EVENTS.has("go-potion-shop") && main.includes('addEventListener("go-map"') && main.includes('addEventListener("go-potion-shop"') && shop.includes("__shopFocus"), "ปุ่มวาป/ไปร้านยามีตัวฟัง + เลื่อนไปยาใหม่");
const by = (id: string) => list.find((n) => n.id === id)!;
const MAP = { map_heaven4: ["golden-lotus-marsh", "บึงบัวมังกรทอง"], map_heaven5: ["golden-tree", "ต้นไม้ทองคำ"], map_heaven6: ["flame-barge", "ลานเพลิงเรือทอง"], map_heaven7: ["asura-crystal", "ผลึกอสุรา"],
  map_heaven8: ["violet-storm", "พายุฟ้าม่วง"], map_heaven9: ["wind-gate", "ซากประตูลม"], map_heaven10: ["frost-isle", "เกาะน้ำแข็งทิพย์"], map_heaven11: ["golden-falls", "ภูผาน้ำตกทอง"] } as const;
for (const [id, [map, name]] of Object.entries(MAP)) {
  const n = by(id);
  ok(goOk(n) && n.go!.event === "go-map" && n.go!.map === map && n.go!.label === `วาปไป${name}`, `${id}: ปุ่ม วาปไป${name}`, n.go);
  ok(n.title.startsWith("แมพใหม่!") && n.body.trim().endsWith("**เปิดให้เล่นแล้ววันนี้!**") && !/เร็วๆ นี้|วันที่เปิด/.test(n.body), `${id}: แมพใหม่ · เปิดให้เล่นแล้ววันนี้!`);
}
const LV: [string, string, string][] = [["map_heaven9", "wind_garuda", "phraphai_wind_god"], ["map_heaven10", "frost_kilen", "himavanta_frost_queen"], ["map_heaven11", "golden_makara", "seven_head_naga_king"], ["map_heaven6", "flame_soldier", "thotsakan_flame_king"], ["map_heaven7", "six_arm_crawler", "rahu_eclipse_lord"]];
for (const [id, lo, hi] of LV) ok(by(id).title.includes(`Lv.${MOBS[lo].level} ถึง ${MOBS[hi].level}`), `${id}: เลเวลตรงมอนในเกม`, by(id).title);
for (const [id, mobs] of [["map_heaven9", ["wind_garuda", "conch_giant", "wind_flag_spirit", "golden_wheel_asura", "wind_gate_golem", "phraphai_wind_god"]], ["map_heaven10", ["frost_kilen", "snow_swan", "snow_yaksha", "ice_candle_spirit", "himmapan_ice_bear", "himavanta_frost_queen"]], ["map_heaven11", ["golden_makara", "gold_guardian_yaksha", "black_gold_naga", "golden_demon_lion", "amber_titan", "seven_head_naga_king"]]] as const)
  for (const k of mobs) ok(by(id).body.includes(MOBS[k].name), `${id}: ชื่อ ${MOBS[k].name} ตรงเกม`);
ok(!by("map_heaven6").body.includes("แร่รุ้ง") && !by("map_heaven6").body.includes("การ์ดทศกัณฐ์"), "ลานเพลิง: ไม่อ้างของที่ยังไม่ดรอป (แร่รุ้ง/การ์ด)");
ok(!list.some((n) => n.body.includes("รุกขเทพพิทักษ์ทอง")) && by("map_heaven5").body.includes(MOBS.golden_giant_guardian.name.replace(/\s*\(.*\)$/, "")), "ชื่อบอสต้นไม้ทองคำแก้แล้ว");
{   // ยาใหม่: ชื่อ/ฟื้น/ราคาตรงเกม
  const b = by("item_potion2k5k");
  ok(goOk(b) && b.go!.event === "go-potion-shop" && b.go!.label === "ไปร้านยา", "ยาใหม่: ปุ่มไปร้านยา");
  for (const id of ["potion_hp2000", "potion_hp5000", "potion_sp2000", "potion_sp5000"]) { const d = ITEMS[id]; ok(b.body.includes(d.name) && b.body.includes(d.price!.toLocaleString("en-US")) && b.body.includes(`+${(d.heal ?? d.sp)!.toLocaleString("en-US")}`), `ยาใหม่: ${d.name} ฟื้น/ราคาตรงเกม`); }
}
{   // สกินอัสนีบาต TOP 1: หมวดกิจกรรม · ปุ่มไปหอคอย = เปิดหน้ารางวัล · รางวัลจริงในเกมตรงข่าว
  const n = by("skin_tw_thunder"), tw = readFileSync("client/src/ui/towerWin.ts", "utf8");
  ok(n.tag === "ev" && goOk(n) && n.go!.event === "open-tower-rewards" && n.go!.label === "ไปหอคอย" && main.includes('addEventListener("open-tower-rewards"') && tw.includes("showRewards()"), "สกิน: หมวดกิจกรรม ปุ่มไปหอคอยเปิดหน้ารางวัล", n.go);
  ok(TOWER_WEEKLY_TOP_REWARD.item === "wskin_tw_thunder_item" && ITEMS.wskin_tw_thunder_item.name === "สกินอัสนีบาตจ้าวหอคอย" && n.body.includes("สกินอัสนีบาตจ้าวหอคอย"), "สกิน: รางวัลอันดับ 1 ในเกม = อัสนีบาต ตรงข่าว");
}
for (const id of ["soon_guildwar", "soon_yutthahatthi", "soon_guildhouse", "soon_graphics"]) ok(!by(id).go && by(id).tag === (id === "soon_graphics" ? "nt" : "up"), `${id}: ไม่มีปุ่ม · หมวดถูก`);
for (const n of list.slice(0, 15)) {
  ok(!!n.banner && existsSync(`client/public/ui/announce/banners/${n.banner}`), `${n.id}: มีแบนเนอร์`, n.banner);
  for (const m of n.body.matchAll(/"(ic_[a-z0-9_]+)"/g)) ok(existsSync(`client/public/ui/announce/icons/${m[1]}.webp`), `${n.id}: ไอคอน ${m[1]}`);
  ok(!(n.title + n.body).includes("—"), `${n.id}: ไม่มีขีดยาว`);
}
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
