// เทสต์ตรรกะหน้าต่างประกาศข่าวสาร (ui/announceModel.ts) + ไฟล์ประกาศ · รัน: node tools/run_ts.mjs tools/test_announce_window.ts
import { ANN_EVENTS, FB_EVENT, bannerUrl, bodyHtml, catOf, firstPick, goOk, parseNotices, shouldAutoPop, tabCounts, tagText, thaiDay, unreadIds, visibleNotices, type Notice } from "../client/src/ui/announceModel";
import { ANN_FEATURES, annFeatureOn } from "../client/src/ui/announceFeatures";
import { CARD_BOOK_ENABLED } from "../shared/cardBookConfig";
import { VIP_AUTOSELL_ENABLED } from "../shared/vipAutoSell";
import { LOOT_SELL_ENABLED } from "../shared/lootSellConfig";
import { MAPS } from "../shared/map";
import { ELEPH_GIFT_ENABLED } from "../shared/mountConfig";
import DATA from "../shared/data/announcements.json";
import { existsSync, readFileSync } from "node:fs";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, i?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", n, i ?? ""); } };

// ---- ไม่แสดงอีกวันนี้: หมดตอนเที่ยงคืนเวลาไทย ----
const T = (iso: string) => Date.parse(iso);
ok(thaiDay(T("2026-11-03T16:59:59Z")) === "2026-11-03", "23:59:59 ไทย ยังเป็นวันที่ 3");
ok(thaiDay(T("2026-11-03T17:00:00Z")) === "2026-11-04", "เที่ยงคืนไทย = วันที่ 4");
ok(thaiDay(T("2026-11-02T18:00:00Z")) === "2026-11-03", "01:00 ไทยวันที่ 3 (ยังเป็นวันที่ 2 ตาม UTC)");
const hide = thaiDay(T("2026-11-03T05:00:00Z"));
ok(!shouldAutoPop(5, hide, T("2026-11-03T16:59:00Z")), "ติ๊กวันนี้: ไม่เด้งจนถึงก่อนเที่ยงคืนไทย");
ok(shouldAutoPop(5, hide, T("2026-11-03T17:00:01Z")), "พ้นเที่ยงคืนไทย: เด้งอีก");
ok(shouldAutoPop(5, null, T("2026-11-03T05:00:00Z")) && shouldAutoPop(5, "", T("2026-11-03T05:00:00Z")), "ไม่ติ๊ก: เด้งทุกครั้งที่เข้าเกม");
ok(!shouldAutoPop(0, null, Date.now()), "ไม่มีประกาศ: ไม่เด้ง");

// ---- ยังไม่อ่าน / ตัวเลขแท็บ ----
const L: Notice[] = [
  { id: "a", tab: "ev", tag: "ev", title: "A", date: "", body: "" },
  { id: "b", tab: "up", tag: "fx", title: "B", date: "", body: "" },
  { id: "c", tab: "up", tag: "nw", title: "C", date: "", body: "" },
  { id: "d", tab: "mt", tag: "mt", title: "D", date: "", body: "" },
  { id: "e", tab: "up", tag: "up", title: "E", date: "", body: "" },
];
ok(catOf(L[1]) === "up" && catOf(L[2]) === "ev" && catOf(L[3]) === "nt" && catOf(L[4]) === "up", "จับคู่ประเภท: แก้บั๊ก→อัปเดต ใหม่→กิจกรรม ซ่อมบำรุง→ประกาศ");
ok(tagText(L[1]) === "อัปเดต" && tagText(L[2]) === "กิจกรรม" && tagText(L[3]) === "ประกาศ", "ป้ายใช้ชื่อแท็บ");
const read = new Set(["a", "e"]);
ok(unreadIds(L, read).join() === "b,c,d", "ยังไม่อ่าน = ที่ไม่มีใน read", unreadIds(L, read));
const c = tabCounts(L, read);
ok(c.all === 3 && c.ev === 1 && c.up === 1 && c.nt === 1, "ตัวเลขแท็บ", c);
ok(firstPick(L, read) === "b" && firstPick(L, new Set(L.map((n) => n.id))) === "a" && firstPick([], read) === null, "เลือกตอนเปิด: ยังไม่อ่านอันแรก/ไม่มีก็อันแรก");

// ---- เนื้อหา: escape · ตาราง · แถวรางวัล ----
const h = bodyHtml('# หัว <x>\n- รายการ **หนา**\n| ง่าย | Lv.50 |\n<rewards>[["gold","ทอง 300"],["../x","<b>"]]</rewards>\nข้อความ<script>');
ok(h.includes("<h3>หัว &lt;x&gt;</h3>") && h.includes("<li>รายการ <b>หนา</b></li>") && h.includes("<td>ง่าย</td><td>Lv.50</td>"), "หัวข้อ/รายการ/ตาราง", h);
ok(h.includes('src="/ui/announce/icons/gold.webp"') && !h.includes("../x") && h.includes("&lt;b&gt;") && !h.includes("<script>"), "แถวรางวัล + escape + ไอคอนแปลก ๆ ไม่ใส่ภาพ", h);
ok(bannerUrl("b_ref.jpg") === "/ui/announce/banners/b_ref.webp" && bannerUrl("/ui/x/y.webp") === "/ui/x/y.webp" && bannerUrl("javascript:alert(1)") === null && bannerUrl("//evil.com/a.png") === null && bannerUrl('/a".png') === null, "พาธแบนเนอร์ปลอดภัย");
ok(!goOk({ ...L[0], go: { label: "x", event: "open-anything" } }) && goOk({ ...L[0], go: { label: "x", event: "open-referral" } }), "ปุ่ม cta เฉพาะเหตุการณ์ที่มีจริง");

// ---- ไฟล์ประกาศจริง ----
const items = parseNotices(DATA);   // (บรรทัด splice ด้านล่างตัดข่าว 14 พ.ย. ออกให้เทสต์ชุดเดิมนับตำแหน่งเหมือนเดิม)
ok(!!items && items.length === (DATA as { items: unknown[] }).items.length, "ทุกรายการในไฟล์ผ่านการตรวจ");
ok(new Set(items!.map((n) => n.id)).size === items!.length, "id ไม่ซ้ำ");
for (const n of items!) {
  ok(!/—/.test(n.title + n.body), `ไม่มีขีดยาว: ${n.id}`);
  if (n.go) ok(goOk(n), `ปุ่ม go มีตัวฟังในเกม: ${n.id}`, n.go);
  if (n.banner) { const u = bannerUrl(n.banner); ok(!!u && existsSync(`client/public${u}`), `ภาพแบนเนอร์มีจริง: ${n.id}`, u); }
}
ok(items!.every((n) => !!n.banner), "ทุกประกาศมีแบนเนอร์");
ok(items![0].id === "update_1115b" && items![0].tag === "up", "อัปเดต 15 พ.ย. ค่ำ บนสุด");
items!.splice(0, 1);
ok(items![0].id === "sorry_dungeon_1115" && items![0].tag === "nt", "ประกาศขออภัย/ชดเชย 15 พ.ย. บนสุด");
ok(items![1].id === "fix_1115" && items![1].tag === "fx", "แก้บั๊ก 15 พ.ย. ถัดมา");
items!.splice(0, 2);   // ด้านล่างนับตำแหน่งจากข่าว 14 พ.ย.
// ---- ประกาศ 14 พ.ย. (แพ็ก announce_dungeon2): ดันเจี้ยนใหม่ 2 แห่ง บนสุด เปิดค้าง · ปุ่มไปดันเจี้ยน · ไอคอนรางวัลมีจริง ----
{
  const n0 = items![0];
  ok(n0.id === "dungeon_new2" && n0.tag === "up" && firstPick(items!, new Set()) === "dungeon_new2", "ดันเจี้ยนใหม่ บนสุด เปิดค้างตอนเข้าหน้า");
  ok(goOk(n0) && n0.go!.event === "open-dungeon", "ดันเจี้ยนใหม่: ปุ่มไปดันเจี้ยน");
  ok(!/วันที่เปิด/.test(n0.body) && /70 \/ 120 \/ 170 \/ 220/.test(n0.body) && /90 \/ 140 \/ 190 \/ 240/.test(n0.body) && /1,500/.test(n0.body) && /100 \/ 500 \/ 1,000/.test(n0.body), "ดันเจี้ยนใหม่: ตัวเลขตรงค่าจริง ไม่มีวันที่ค้าง");
  const icons = [...n0.body.matchAll(/\["([a-z_]+)",/g)].map((m) => m[1]);
  ok(icons.length === 8 && icons.every((i) => existsSync(`client/public/ui/announce/icons/${i}.webp`)), "ดันเจี้ยนใหม่: ไอคอนรางวัล 8 อันมีจริง", icons);
}
ok(items![1].id === "update_1114" && items![1].tag === "up", "อัปเดต 14 พ.ย. ถัดจากข่าวดันเจี้ยน");
items!.splice(0, 2);   // ด้านล่างเป็นเทสต์ชุดเดิม (ตำแหน่งนับจากข่าวก่อน 14 พ.ย.)
// ชุด 4 พ.ย. 2569 (แพ็ก announce_ui ครั้งที่ 3): 12 ประกาศตามลำดับไฟล์ · id 7 อันเดิมคงไว้ (สถานะอ่านแล้วไม่หาย)
ok(items!.map((n) => n.id).join() === "sys_cardgacha,sys_cardgacha_box,loy_teaser,update_1112,update_1110,sys_pluk,sys_yan,sys_tooltip,bal_r2,bal_morphi,costume_reveal3,costume_teaser_muay,costume_teaser_gun,update_1108,bigfix_1106,costume_teaser,2026-11-04-n-fix,2026-11-04-n-book,2026-11-04-n-vip-autosell,2026-11-04-n-hv3,2026-11-04-n-eleph,2026-11-03-n-ref,2026-11-03-n-dungeon,2026-11-03-n-friend,2026-11-03-n-hw,2026-11-03-n-mount,2026-11-03-n-city,2026-11-03-n-wing", "26 ประกาศ (12 พ.ย.: อัปเดตเล็ก · 10 พ.ย.: ทีเซอร์ลอยกระทง · อัปเดต 10 พ.ย. · ปรับสมดุลรอบ 2 · 9 พ.ย.: ปลุกเสก/ลงยันต์/ทูลทิป/หมอผี บนสุด · 8 พ.ย.: เฉลยคอสตูม 3 ชุด + ทีเซอร์ 2 อัน · อัปเดต 8 พ.ย. · ตามด้วย 6 พ.ย.)", items!.map((n) => n.id));
const needOf = (id: string) => items!.find((n) => n.id === id)?.need;
ok(needOf("2026-11-04-n-book") === "card_book" && needOf("2026-11-04-n-vip-autosell") === "vip_autosell" && needOf("2026-11-04-n-hv3") === "map:bamboo-lion" && needOf("2026-11-04-n-eleph") === "eleph_gift", "ประกาศระบบใหม่ผูกกับสวิตช์");
for (const n of items!) if (n.need) ok(n.need.startsWith("map:") || n.need in ANN_FEATURES, `need รู้จัก: ${n.id}`, n.need);

// ---- ประกาศ 6 พ.ย. (แพ็ก announce_ui 5): อัปเดตครั้งใหญ่บนสุด · ทีเซอร์ซ่อนเมื่อประกาศเปิดตัวขึ้น ----
ok(items![14].id === "bigfix_1106" && items![14].need === "r169" && items![15].id === "costume_teaser", "อัปเดต 6 พ.ย. ถัดจากประกาศ 8 พ.ย. ตามด้วยทีเซอร์", items!.slice(14, 16).map((n) => n.id));
// ---- ประกาศ 8 พ.ย. (แพ็ก announce_costume3): เฉลยคอสตูม 3 ชุด เปิดค้างเป็นอันแรก · ปุ่มไปมอลล์หมวดคอสตูม ----
ok(items![10].id === "costume_reveal3" && items![10].tag === "ev", "เฉลยคอสตูม (กิจกรรม) ถัดจากข่าว 9 พ.ย.");
ok(goOk(items![10]) && items![10].go!.event === "open-mall" && items![10].go!.cat === "costume", "เฉลยคอสตูม: ปุ่มไปมอลล์หมวดคอสตูม");
// ---- ประกาศ 9 พ.ย. (แพ็ก announce_systems_1109): ปลุกเสก เปิดค้างเป็นอันแรก · ปุ่มไปช่างตีบวก · หมอผีไม่มีข้อความ placeholder ----
ok(items![5].id === "sys_pluk" && items![5].tag === "up" && items![2].id === "loy_teaser" && items![2].tag === "ev" && items![0].id === "sys_cardgacha" && items![0].tag === "up" && items![1].id === "sys_cardgacha_box" && firstPick(items!, new Set()) === "sys_cardgacha", "กาชาการ์ด 2 ข่าวบนสุด (อัปเดต) เปิดค้างเป็นอันแรก · ทีเซอร์ลอยกระทง · ปลุกเสกถัดมา");
ok(goOk(items![0]) && items![0].go!.event === "open-cardgacha" && goOk(items![1]) && items![1].go!.cat === "coin", "ข่าวกาชาการ์ด: ปุ่มไปที่กาชาการ์ด (ข่าวตู้เปิดตู้เบี้ย)");
ok(goOk(items![5]) && items![5].go!.event === "open-smith" && items![5].go!.page === "pluk" && goOk(items![6]) && items![6].go!.page === "yan", "ปลุกเสก/ลงยันต์: ปุ่มไปช่างตีบวกหน้านั้น");
ok(items![9].id === "bal_morphi" && items![9].tag === "nt" && items![9].hideAfter === "bal_r2" && /1\.15/.test(items![9].body), "หมอผี รอบ 1: ซ่อนเมื่อรอบ 2 ขึ้น (แท็บประกาศ)");
ok(items![8].id === "bal_r2" && items![8].tag === "nt" && /×1\.15 ❯ ×1\.25/.test(items![8].body) && /×1\.25 ❯ ×1\.5\*/.test(items![8].body) && /×1\.35 ❯ ×1\.65/.test(items![8].body), "ปรับสมดุลรอบ 2: หมอผี 1.25 · มวย 1.5 · ดาบคู่ 1.65");
ok(["costume_teaser_muay", "costume_teaser_gun"].every((id) => items!.find((n) => n.id === id)?.tag === "ev"), "ทีเซอร์มวย/ปืน อยู่แท็บกิจกรรม");
ok(items!.length === 28, "ประกาศ 28 อัน", items!.length);
ok(!/0 ทอง ราคาจริงคือ 500/.test(items![7].body), "ข้อความชุดพระตรงกับของจริง (ฟรี + คืนเงิน)");
{
  const launch = { id: "costume_launch", tab: "ev", tag: "ev", title: "เปิดตัว", date: "", body: "x" } as Notice;
  ok(visibleNotices(items!, () => true).some((n) => n.id === "costume_teaser"), "ยังไม่มีประกาศเปิดตัว: ทีเซอร์แสดง");
  ok(!visibleNotices([launch, ...items!], () => true).some((n) => n.id === "costume_teaser"), "ประกาศเปิดตัวขึ้น: ทีเซอร์ซ่อน");
  ok(visibleNotices([{ ...launch, need: "unknown" }, ...items!], annFeatureOn).some((n) => n.id === "costume_teaser"), "ประกาศเปิดตัวยังถูกซ่อน (need ปิด): ทีเซอร์ยังแสดง");
}

// ---- ซ่อนประกาศของระบบที่ยังไม่เปิด (need) ----
const off = visibleNotices(items!, () => false);
ok(off.length === items!.length - 6 && off.every((n) => !n.need), "สวิตช์ปิดหมด: ซ่อน 5 ประกาศ (อัปเดต 6 พ.ย./สมุด/ขายอัตโนมัติ/แมพใหม่/ช้าง) + ปรับสมดุลรอบ 1 (มีรอบ 2 แทน)", off.map((n) => n.id));
ok(unreadIds(off, new Set()).length === 22 && tabCounts(off, new Set()).all === 22, "ประกาศที่ซ่อนไม่นับยังไม่อ่าน");
ok(visibleNotices(items!, () => true).length === 27, "สวิตช์เปิดหมด: ครบ 27");
for (const need of ["r169", "card_book", "vip_autosell", "map:bamboo-lion", "eleph_gift"]) {
  const v = visibleNotices(items!, (x) => x !== need);
  ok(v.length === 26 && !v.some((n) => n.need === need), `ปิดเฉพาะ ${need}: ซ่อนอันเดียว`);
}
ok(annFeatureOn("card_book") === CARD_BOOK_ENABLED && annFeatureOn("vip_autosell") === (VIP_AUTOSELL_ENABLED && LOOT_SELL_ENABLED), "อ่านค่าจากสวิตช์จริง");
ok(annFeatureOn("map:bamboo-lion") === ("bamboo-lion" in MAPS) && !annFeatureOn("map:no-such-map") && !annFeatureOn("map:toString") && !annFeatureOn("toString") && !annFeatureOn("unknown"), "แมพไม่มี/need ไม่รู้จัก = ซ่อน");
ok(annFeatureOn("eleph_gift") === ELEPH_GIFT_ENABLED, "แจกช้างเผือกน้อย: อ่านจากสวิตช์ ELEPH_GIFT_ENABLED");
ok(parseNotices({ items: [{ id: "x", title: "x", body: "", need: 5 }] })!.length === 0, "need ผิดรูป = ไม่แสดง");
ok(goOk({ ...L[0], go: { label: "x", event: "open-worldmap", map: "bamboo-lion" } }) && !goOk({ ...L[0], go: { label: "x", event: "open-worldmap", map: 5 as unknown as string } }), "ปุ่มเปิดแผนที่ + map");
const winSrc = readFileSync("client/src/ui/announceWindow.ts", "utf8");
ok(winSrc.includes("annRead2:") && !winSrc.includes('store.get("noticeRead")'), "สถานะอ่านแล้วรุ่นใหม่ ไม่ดึงจากหน้าประกาศเดิม");
const main = readFileSync("client/src/main.ts", "utf8");
for (const e of ANN_EVENTS) if (e !== FB_EVENT) ok(main.includes(`addEventListener("${e}"`), `เหตุการณ์ ${e} มีตัวฟังใน main.ts`);
{ const w = readFileSync("client/src/ui/announceWindow.ts", "utf8"), t = items!.find((n) => n.id === "costume_teaser")!;
  ok(w.includes("FANPAGE_URL") && w.includes("FB_EVENT"), "ปุ่มเพจ Facebook จัดการในหน้าต่างประกาศเอง (เปิดเพจแท็บใหม่)");
  ok(goOk(t) && t.go!.event === FB_EVENT && t.go!.label === "ไปที่เพจ Facebook", "ทีเซอร์: ปุ่มล่างเป็น ไปที่เพจ Facebook", t.go); }

console.log(`test_announce_window: ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);

