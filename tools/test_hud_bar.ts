// เทสต์เมนูเหรียญแถวเดียว (?hudbar=1): โมเดลจัดวาง/ตัวรวม badge/ช่วงว่าง + ตรวจโค้ดที่ต่อเข้ากับของเดิม (ไม่มี DOM/เบราว์เซอร์ — ส่วนเบราว์เซอร์: tools/browser_test_hud_bar.mjs)
// รัน: node tools/run_test_hud_bar.mjs
import { readFileSync, readdirSync, statSync } from "node:fs";
import {
  ALL_FIT_MIN_S, ALWAYS_IDS as NEW_ALWAYS, panelOrder, BAR_ORDER as NEW_ORDER, barLayout, BTN_H, MIN_SLOTS, S_MAX, S_MIN, aggregateBadges, bandBlocked, freeIntervals, isLandscape, isPhone, placeBar, planRow, widestInterval, type Rect,
} from "../client/src/ui/coinBarModel";
import { hudBarEnabled } from "../client/src/ui/hudBarFlag";
import { COMPACT_MENU_MORE, COMPACT_MENU_ROW } from "../client/src/ui/compactHudFlag";
import { planCompactFixed } from "../client/src/ui/coinBarModel";

// ลำดับเดิม (?skillmenu=0) = ที่ส่วนเก่าของไฟล์นี้ทดสอบ · ลำดับใหม่ (สกิลซ้ายสุด) ทดสอบในหัวข้อ "สกิลซ้ายสุด"
const LEG = barLayout(false), ALWAYS_IDS = LEG.always, MORE_IDS = LEG.more, BAR_ORDER = LEG.order;
let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
const J = (v: unknown) => JSON.stringify(v);
const R = (x0: number, y0: number, x1: number, y1: number): Rect => ({ x0, y0, x1, y1 });
const read = (p: string) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");

group("ลำดับปุ่ม (ค่าคงที่สลับได้บรรทัดเดียว)");
{
  ok(J(ALWAYS_IDS) === J(["emblem", "bag", "map", "notice"]), "แสดงตลอด = สเตตัส กระเป๋า แผนที่ เควสต์ (คลังอยู่บนสุดของเพิ่มเติม)", ALWAYS_IDS);
  // ปุ่มเพิ่มทีหลังใน coinMenu.ts/coinBarModel.ts: กิจกรรม (event) ธาตุ (element) วิกิ (wiki) หอคอย (tower) แมพนัว (arena 2026-11-01) → 29 ปุ่ม
  ok(J(MORE_IDS) === J(["spellbook", "siampack", "announce", "mail", "gacha", "cardgacha", "worldboss", "event", "element", "wiki", "party", "elephant", "friends", "referral", "rank", "chest", "mall", "market", "shop", "topup", "dungeon", "tower", "arena", "pet", "bot", "mount", "rebirth", "collection", "achievement", "guildwar", "yuttha", "pass", "report", "discord", "facebook", "gear", "storage"]), "เพิ่มเติม (+จุติ 2026-11-14) = สกิล Siam Pack ประกาศ จดหมาย กาชา บอสโลก กิจกรรม ธาตุ วิกิ ปาร์ตี้ กิลด์ เพื่อน … หอคอย สัตว์เลี้ยง บอท Discord เฟซบุ๊ก ตั้งค่า คลัง", MORE_IDS);
  ok(BAR_ORDER.length === 41 && new Set(BAR_ORDER).size === 41, "ครบ 41 ปุ่ม (จุติแทนเปลี่ยนอาชีพ 2026-11-16) (+จุติ 2026-11-14) (+สุ่มการ์ด 2026-11-12) (+ชวนเพื่อน 2026-11-03) (+Siam Pack/ความสำเร็จ 2026-11-01) (+ซื้อ/ขาย) (+7 ปุ่มรอหน้าต่าง 2026-11-01) ไม่ซ้ำ (+ประกาศ/จดหมาย/กาชา 2026-10-20 · +บอสโลก 2026-10-23 · +กิจกรรม/ธาตุ/วิกิ/หอคอย)", BAR_ORDER.length);
  const cm = read("client/src/ui/coinMenu.ts"), ids = [...cm.matchAll(/\{ id: "([a-z]+)", panel:/g)].map((m) => m[1]);
  ok(ids.length === 40 && ids.every((i) => BAR_ORDER.includes(i)) && BAR_ORDER.includes("gear"), "id ในโมเดลตรงกับปุ่มใน coinMenu.ts (28 ปุ่ม + gear)", ids);
}

group("สกิลซ้ายสุด (?skillmenu ค่าเริ่มต้น)");
{
  const N = barLayout(true);
  ok(J(NEW_ALWAYS) === J(["spellbook", "emblem", "bag", "map", "notice"]), "แสดงตลอด = สกิล สเตตัส กระเป๋า แผนที่ เควสต์ (คลังอยู่บนสุดของเพิ่มเติม)", NEW_ALWAYS);
  ok(J(NEW_ORDER) === J(N.order) && NEW_ORDER.length === 41 && new Set(NEW_ORDER).size === 41 && NEW_ORDER[0] === "spellbook", "ลำดับค่าเริ่มต้น 29 ปุ่ม ไม่ซ้ำ สกิลแรก");
  ok(J([...NEW_ORDER].sort()) === J([...BAR_ORDER].sort()), "ปุ่มชุดเดียวกับลำดับเดิม (แค่ย้ายสกิล)");
  const p = (avail: number, sMax = S_MAX) => planRow(avail, NEW_ORDER, { ...N.opts, sMax });
  const p1366 = p(342);
  ok(p1366.more && p1366.shown.length === 5 && J(p1366.shown) === J(NEW_ALWAYS) && p1366.s >= 0.65 && p1366.s * BTN_H >= 44 && p1366.width <= 342, "1366 (ว่าง 342): 5 ปุ่ม + เพิ่มเติม ปุ่มสูง ≥ 44", p1366);
  const pp = p(370, 1.0);
  ok(pp.more && pp.shown.length === 5 && pp.s * BTN_H >= 44 && pp.width <= 370, "มือถือแนวตั้ง (ว่าง 370): 5 ปุ่ม + เพิ่มเติม สูง ≥ 44", pp);
  const p360 = p(340, 1.0);
  ok(p360.more && p360.shown.length === 5 && p360.s * BTN_H >= 44 && p360.width <= 340, "360 (ว่าง 340): 5 ปุ่ม + เพิ่มเติม สูง ≥ 44", p360);
  ok(p(617).shown.length >= 6 && p(617).s === S_MAX, "1917 (ว่าง 617): ขนาดเต็ม", p(617));
  ok(J(barLayout(false).always) === J(["emblem", "bag", "map", "notice"]) && J(barLayout(false).opts) === "{}", "barLayout(false) = ลำดับ/ตัวเลือกเดิม");
  const coin = read("client/src/ui/coinBar.ts"), main = read("client/src/main.ts");
  ok(coin.includes("barLayout(skillMenuEnabled(location.search))"), "coinBar ใช้ลำดับตามสวิตช์ skillmenu");
  ok(main.includes("points.left") && main.includes("skillMenuEnabled"), "ป้ายแต้มสกิลมาจาก points.left ของข้อความ skills เดิม · ปิดด้วยสวิตช์");
}

group("planRow: จำนวนปุ่ม/ขนาดตามความกว้างว่าง (ค่าที่วัดจริงจากหน้าพรีวิว)");
{
  const all = [...BAR_ORDER];
  const p1366 = planRow(342, all);
  ok(p1366.more && p1366.shown.length === 5 && J(p1366.shown.slice(0, 4)) === J(ALWAYS_IDS) && !p1366.shown.includes("storage") && p1366.s >= 0.8 && p1366.s <= 0.82 && p1366.width <= 342, "1366 มินิแมพขวา (ว่าง 342): 5 ปุ่ม + เพิ่มเติม ขนาด ~0.81", p1366);
  const p1600 = planRow(459, all);
  ok(p1600.more && p1600.slots >= MIN_SLOTS && p1600.s >= 1.0 && p1600.width <= 459, "1600 (ว่าง 459): มีเพิ่มเติม ≥ 6 ช่อง ปุ่มไม่เล็ก", p1600);
  const p1917 = planRow(617, all);
  ok(p1917.more && p1917.s === S_MAX && p1917.slots === 8 && p1917.shown.length === 7 && p1917.shown[4] === "spellbook" && !p1917.shown.includes("storage"), "1917 (ว่าง 617): ขนาดเต็ม 1.0 → 7 ปุ่ม (รวมสกิล) + เพิ่มเติม", p1917);
  const pLeft = planRow(783, all);
  ok(pLeft.shown.length + pLeft.hidden.length === BAR_ORDER.length && pLeft.width <= 783 && (pLeft.more ? pLeft.hidden.length > 0 : pLeft.s >= ALL_FIT_MIN_S), "1917 มินิแมพซ้าย (ว่าง 783): 13 ปุ่มครบ (ที่ไม่พอเข้า เพิ่มเติม)", pLeft);
  const phoneP = planRow(370, all, { sMax: 1.0 });
  ok(phoneP.more && phoneP.shown.length === 5 && phoneP.slots === 6 && phoneP.s === 0.88, "มือถือแนวตั้ง (ว่าง 370): 6 ช่อง ขนาด 0.88 = 5 ปุ่ม + เพิ่มเติม", phoneP);
  const phoneL = planRow(824, all, { sMax: 1.0 });
  ok(phoneL.shown.length + phoneL.hidden.length === BAR_ORDER.length && phoneL.s >= 0.75 && (phoneL.more ? phoneL.hidden.length > 0 : true), "มือถือแนวนอน (ว่าง 824): 15 ปุ่มครบ (ที่ไม่พอเข้า เพิ่มเติม)", phoneL);
  const tiny = planRow(60, all);
  ok(tiny.more && tiny.shown.length === 0 && tiny.hidden.length === BAR_ORDER.length && tiny.s === S_MIN, "ที่แคบมาก: เหลือแค่ปุ่มเพิ่มเติม (ทุกปุ่มอยู่ในแผง)", tiny);
  ok(J(planRow(500, [])) === J({ s: S_MAX, slots: 0, shown: [], hidden: [], more: false, width: 0 }), "ไม่มีปุ่มเลย = แถวว่าง");
  const few = planRow(342, ["emblem", "bag", "storage", "map", "notice", "gear"]);
  ok(few.more && few.shown.length === 5 && J(few.hidden) === J(["gear"]), "ปุ่มไม่ครบ (6 ปุ่ม): 5 + เพิ่มเติม(ตั้งค่า)", few);
  const four = planRow(342, ["emblem", "bag", "storage", "map"]);
  ok(!four.more && four.shown.length === 4, "ปุ่มน้อยกว่า 5: ไม่มีเพิ่มเติม", four);
  let bad = 0, firstBad: unknown = null;
  for (let avail = 120; avail <= 1400; avail += 7) for (let n = 1; n <= 11; n++) for (const phone of [false, true]) {
    const order = BAR_ORDER.slice(0, n), p = planRow(avail, order, phone ? { sMax: 1.0 } : {});
    const part = J([...p.shown, ...p.hidden]) === J(order);
    const widthOk = p.width <= avail + 0.001 || p.slots <= 1;
    const moreOk = p.more === (p.hidden.length > 0) && (!p.more || p.slots === p.shown.length + 1);
    const sizeOk = p.more ? (p.s >= S_MIN - 1e-9 && p.s <= S_MAX + 1e-9 && (p.slots >= MIN_SLOTS || p.s <= S_MIN + 1e-9 || avail < 70 * S_MIN * MIN_SLOTS)) : p.s >= ALL_FIT_MIN_S - 1e-9 || n < 5;
    if (!(part && widthOk && moreOk && sizeOk)) { bad++; firstBad ??= { avail, n, phone, p }; }
  }
  ok(bad === 0, "ทุกความกว้าง 120–1400 × ปุ่ม 1–11: แบ่งแถว/แผงถูก ไม่เกินความกว้าง ขนาดอยู่ในช่วง มี ≥ 6 ช่องเมื่อทำได้", firstBad);
  ok(planRow(342, all).shown.length >= 5 && planRow(all.length * 70 + 20, all).hidden.length === 0, "ที่กว้างพอ (ทุกปุ่ม × 70 · เดิม 24 ปุ่ม = 1700) ไม่ซ่อนปุ่ม");
}

group("ช่วงว่างในแถบบน / ตำแหน่งแถว");
{
  const status1366 = R(528, 6, 838, 32), card = R(18, 12, 358, 136), mmR = R(1204, 12, 1354, 162);
  const iv = widestInterval(freeIntervals(1366, [status1366, card, mmR], { y0: 4, y1: 106 }));
  ok(J(iv) === J([850, 1192]), "1366 มินิแมพขวา: ช่วงกว้างสุด = [850, 1192] (ขวาของแถบข้อมูล → ซ้ายมินิแมพ)", iv);
  const ivL = widestInterval(freeIntervals(1366, [status1366, card], { y0: 4, y1: 106 }));
  ok(J(ivL) === J([850, 1358]), "มินิแมพซ้าย: ช่วงกว้างสุด = [850, 1358] (ถึงขอบขวา)", ivL);
  ok(J(freeIntervals(1366, [], { y0: 0, y1: 100 })) === J([[8, 1358]]), "ไม่มีสิ่งกีดขวาง = ทั้งจอลบขอบ");
  ok(J(freeIntervals(1366, [R(0, 300, 1366, 400)], { y0: 4, y1: 106 })) === J([[8, 1358]]), "สิ่งกีดขวางที่แนวตั้งไม่ทับแถบ = ไม่นับ");
  ok(freeIntervals(400, [R(0, 0, 400, 100)], { y0: 4, y1: 106 }).length === 0 && widestInterval([]) === null, "กีดขวางเต็มแถบ = ไม่มีช่วงว่าง");
  ok(J(widestInterval([[0, 100], [200, 300]])) === J([200, 300]), "กว้างเท่ากัน: เอาช่วงที่อยู่ขวากว่า");
  const adj = freeIntervals(1000, [R(100, 0, 300, 50), R(280, 0, 500, 50)], { y0: 0, y1: 50 });
  ok(J(adj) === J([[8, 88], [512, 992]]), "สิ่งกีดขวางที่ซ้อน/ติดกันรวมเป็นก้อนเดียว", adj);
  const pc = placeBar(1366, false, [status1366, card, mmR], BTN_H * S_MAX, 0);
  ok(!!pc && pc.top === 4 && pc.align === "right" && pc.avail === 342, "PC: ชิดขอบบน top=4 ชิดขวาของช่วง ว่าง 342", pc);
  ok(placeBar(1366, false, [status1366, card, mmR], BTN_H * S_MAX, 20)!.top === 24, "PC: บวกขอบปลอดภัยด้านบน (notch)");
  const portrait = placeBar(390, true, [R(61, 6, 329, 30), R(18, 12, 258, 115), R(278, 12, 378, 112)], BTN_H, 0);
  ok(!!portrait && portrait.top === 123 && portrait.align === "left" && portrait.avail === 370 && J(portrait.interval) === J([10, 380]), "มือถือแนวตั้ง: ใต้การ์ด (115+8) เต็มความกว้าง 370 ชิดซ้าย", portrait);
  const land = placeBar(844, true, [R(267, 6, 577, 32), R(18, 12, 238, 115), R(732, 12, 832, 112)], BTN_H, 0);
  ok(!!land && land.top === 123 && land.avail === 824, "มือถือแนวนอน: ใต้การ์ด/มินิแมพ กว้าง 824", land);
  const track = placeBar(844, true, [R(267, 6, 577, 32), R(18, 12, 238, 115), R(732, 12, 832, 112), R(270, 130, 520, 208)], BTN_H, 0);
  ok(!!track && track.avail < 824, "สิ่งกีดขวางที่ทับแถว (เช่น กรอบอื่นใต้การ์ด) ทำให้ช่วงแคบลง", track);
  ok(placeBar(300, false, [R(0, 0, 300, 120)]) === null, "ไม่มีที่ว่างเลย = null (ไม่วางผิดที่)");
  ok(isPhone(390, false) && isPhone(844, true) && !isPhone(844, false) && !isPhone(1366, true) && isPhone(560, false) && !isPhone(561, false), "isPhone ตรงกับ media query เดิม");
}

group("badge รวมบนปุ่ม เพิ่มเติม");
{
  ok(J(aggregateBadges([])) === J({ text: null, dot: false }) && J(aggregateBadges([null, null])) === J({ text: null, dot: false }), "ไม่มี badge ที่ซ่อน = ไม่แสดง");
  ok(J(aggregateBadges(["2", "+3"])) === J({ text: "5", dot: false }), "ตัวเลข/+N รวมกัน (2 + 3 = 5)");
  ok(J(aggregateBadges(["+3"])) === J({ text: "3", dot: false }), "สกิล +3 → 3");
  ok(J(aggregateBadges([""])) === J({ text: "", dot: true }) && J(aggregateBadges(["!"])) === J({ text: "", dot: true }), "จุด/! อย่างเดียว = จุดแดง");
  ok(J(aggregateBadges(["", "+2"])) === J({ text: "2", dot: false }), "มีทั้งจุดและตัวเลข = ตัวเลขชนะ");
  ok(J(aggregateBadges(["+60", "50"])) === J({ text: "99+", dot: false }), "เกิน 99 = 99+");
  ok(J(aggregateBadges(["0", null])) === J({ text: null, dot: false }), "ศูนย์ = ไม่แสดง");
  ok(J(aggregateBadges([null, "+4", null, ""])) === J({ text: "4", dot: false }), "ข้ามปุ่มที่ไม่มี badge");
}

group("flag: ปิดเป็นค่าเริ่มต้น");
{
  ok(hudBarEnabled("") && hudBarEnabled("?") && hudBarEnabled("?hudbar=2") && hudBarEnabled("?hudbar=true") && hudBarEnabled("?menu=classic"), "รอบ 2: ไม่ใส่/2/true = เปิด");
  ok(!hudBarEnabled("?hudbar=0") && !hudBarEnabled("?a=1&hudbar=0"), "?hudbar=0 = ปิด (กู้เร็ว)");
  ok(hudBarEnabled("?hudbar=1") && hudBarEnabled("?a=1&hudbar=1"), "?hudbar=1 = เปิด");
}

group("การต่อเข้ากับของเดิม: แตะน้อย ปิด flag = เหมือนเดิม");
{
  const main = read("client/src/main.ts"), cm = read("client/src/ui/coinMenu.ts"), css = read("client/src/ui/coinBar.css"), bar = read("client/src/ui/coinBar.ts");
  ok((main.match(/import\("\.\/ui\/coinBar"\)/g) ?? []).length === 1 && /hudBarEnabled\(location\.search\) && coin\.enabled && !hud2Enabled\(\)\) void import\("\.\/ui\/coinBar"\)/.test(main), "main.ts: โหลด coinBar แบบ dynamic import จุดเดียว เฉพาะเมื่อเปิด flag และเมนูเหรียญเปิดอยู่ (และไม่ได้ใช้ HUD2 · hud2Enabled เพิ่มทีหลัง)");
  const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = `${d}/${f}`; return statSync(p).isDirectory() ? walk(p) : [p]; });
  const files = walk("client/src").filter((f) => /\.(ts|css)$/.test(f));
  const staticImp = files.filter((f) => /^import [^\n]*["'][^"']*coinBar(Model)?(\.css)?["']/m.test(read(f)) && !/(\/coinBar\.ts|\/hudBarBrowserTests\.ts|\/hudMobilePreview\.ts)$/.test(f));   // hudMobilePreview.ts = หน้าทดสอบ dev (hud-mobile-preview.html ไม่อยู่ใน input ของ vite build)
  ok(staticImp.length === 0, "ไม่มีไฟล์ใด import coinBar/coinBarModel/coinBar.css แบบ static นอกจากตัวโมดูลเองและหน้าเทสต์/พรีวิว (dev)", staticImp);
  const dynImp = files.filter((f) => /import\(["'][^"']*coinBar["']\)/.test(read(f))).sort();
  ok(J(dynImp) === J(["client/src/main.ts", "client/src/ui/questTrackerHudPreview.ts"]), "ที่อ้าง coinBar แบบ dynamic มีแต่ main.ts และหน้าพรีวิว dev", dynImp);
  ok(!/^\s*import[^\n]*coinBar/m.test(cm) &&!/coinBar/.test(read("client/index.html")), "coinMenu.ts ไม่ import โมดูลใหม่ และ index.html ไม่อ้างโมดูล/CSS ใหม่ (index.html ไม่ถูกแก้)");
  ok(cm.includes("b.dataset.cm = it.id") && cm.includes('gear.dataset.cm = "gear"'), "coinMenu.ts: ใส่ data-cm ให้ปุ่ม (ตัวระบุสำหรับโหมดใหม่)");
  ok(/const row = document\.body\.classList\.contains\("menu-bottom"\) \|\| document\.body\.classList\.contains\("hudbar"\)/.test(cm) && /if \(document\.body\.classList\.contains\("hudbar"\)\) return;/.test(cm), "coinMenu.ts: เงื่อนไขแถวเดียว/ข้ามการตั้งขนาดเฉพาะเมื่อ body.hudbar");
  ok((cm.match(/hudbar/g) ?? []).length <= 5, "coinMenu.ts แตะ hudbar ไม่เกินที่จำเป็น", (cm.match(/hudbar/g) ?? []).length);
  const sel = [...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/(^|\})\s*([^{}@]+)\{/g)].map((m) => m[2].trim()).filter(Boolean);
  const loose = sel.filter((s) => !/hudbar|\.cm-more|\.cm-panel|\.cm-open/.test(s));
  ok(sel.length > 5 && loose.length === 0, "coinBar.css: ทุกกฎผูกกับ body.hudbar / .cm-more / .cm-panel / .cm-open", loose);
  ok(/data-hud-avoid/.test(bar) && /__hudbar/.test(bar) && /stopImmediatePropagation/.test(bar) && /keydown", onKey, true/.test(bar) && /pointerdown", onDown, true/.test(bar), "coinBar.ts: กรอบที่ลงทะเบียนเอง (data-hud-avoid) · resize ของตัวเองไม่ฟังซ้ำ · Esc ดักก่อน (capture) · แตะนอกแผง");
  ok(/body\.hudbar\.coin-menu #qa-card/.test(css) && /body\.hudbar\.coin-menu #lvup/.test(css) && /body\.hudbar\.coin-menu #quest-guide/.test(css) && /body\.hudbar\.coin-menu #loot-log/.test(css) && /--hudbar-bottom/.test(css), "ป้ายมือถือ (lvup/quest-guide/loot-log/qa-card) ใช้ความสูงเมนูจริง เฉพาะเมื่อ body.hudbar");
  ok(!/\b(?:#qa-track|#coin-menu)\b/.test(read("client/src/ui/hudBarFlag.ts")), "ตัวตรวจ flag ใน main chunk เล็กและไม่มี selector ของเมนู");
}

group("มือถือแนวนอน: แถวใต้การ์ดชนตัวควบคุมไหม (bandBlocked, วัดสด)");
{
  const iv: [number, number] = [10, 780];
  ok(bandBlocked(iv, 123, 82, [R(776, 134, 836, 194)]) === true, "AUTO อยู่ในแถบแถว (852×300) = ชน");
  ok(bandBlocked(iv, 123, 82, [R(768, 204, 828, 264)]) === false, "AUTO ล้ำแถบ 1px (844×390) = ไม่นับ (ขอบโปร่งใส)");
  ok(bandBlocked(iv, 123, 82, [R(12, 251, 121, 364), R(616, 240, 736, 360)]) === false, "จอย/สกิลที่อยู่ใต้แถบ (844×390) = ไม่ชน");
  ok(bandBlocked(iv, 123, 82, [R(906, 134, 960, 194)]) === false, "ตัวควบคุมอยู่นอกช่วงแนวนอนของแถว = ไม่ชน");
  ok(bandBlocked(iv, 123, 82, [R(644, 150, 764, 270)]) === true, "แถบสกิลทับแถบแถว (852×300) = ชน");
  ok(bandBlocked(iv, 123, 82, []) === false, "ไม่มีตัวควบคุม = ไม่ชน");
  ok(isLandscape(852, 300) && !isLandscape(390, 660) && !isLandscape(500, 500), "isLandscape: กว้างกว่าสูงเท่านั้น");
}

group("คลังอยู่บนสุดของแผง เพิ่มเติม (ผู้ใช้สั่ง 2026-10-17)");
{
  ok(J(panelOrder(["party", "gear", "storage"])) === J(["storage", "party", "gear"]) && J(panelOrder(["party"])) === J(["party"]), "panelOrder: คลังขึ้นบนสุด · ไม่มีคลัง = ลำดับเดิม");
  ok(NEW_ORDER[NEW_ORDER.length - 1] === "storage" && !NEW_ALWAYS.includes("storage"), "ลำดับเติมแถว: คลังท้ายสุด (ล้นเข้าแผงก่อน) ไม่อยู่ในแถวที่แสดงตลอด");
  for (const w of [342, 370, 600, 783]) { const p = planRow(w, [...NEW_ORDER], { sMin: 0.65, minSlots: 6 }); ok(!p.more || p.hidden.includes("storage"), `กว้าง ${w}: มีเพิ่มเติม = คลังอยู่ในแผง`, p.shown); }
}

group("HUD มือถือกะทัดรัด: แถวคงที่ 5 ปุ่ม (สกิล สเตตัส กระเป๋า อุปกรณ์ + เพิ่มเติม) ตาม config");
{
  const all = ["spellbook", "emblem", "bag", "storage", "map", "notice", "party", "elephant", "friends", "chest", "mall", "market", "topup", "dungeon", "pet", "bot", "discord", "gear"];
  for (const avail of [248, 290, 380, 750]) {
    const p = planCompactFixed(avail, all, COMPACT_MENU_ROW, COMPACT_MENU_MORE, 40);
    ok(p.shown.join() === "spellbook,emblem,bag" && p.more && p.slots === 4, `กว้าง ${avail}: แถว 3 ปุ่ม + เพิ่มเติม = 4 ช่อง`, p);
    ok(p.hidden.join() === "storage,map,notice,party,elephant,friends,chest,mall,market,topup,dungeon,pet,bot,discord,gear", `กว้าง ${avail}: คลัง (บนสุด)/แผนที่/เควสต์/ปาร์ตี้ อยู่ใน เพิ่มเติม ตามลำดับ config`, p.hidden);
    ok(p.tile >= 40 && p.tile <= 64, `กว้าง ${avail}: ช่อง ≥ 40px`, p.tile);
  }
  const locked = planCompactFixed(248, ["spellbook", "bag", "gear", "party"], COMPACT_MENU_ROW, COMPACT_MENU_MORE, 40);   // สเตตัส/อุปกรณ์ยังล็อก
  ok(locked.shown.join() === "spellbook,bag" && locked.hidden.join() === "party,gear", "ปุ่มที่ยังล็อกไม่โผล่ ที่เหลือเข้า เพิ่มเติม", locked);
  const tiny = planCompactFixed(170, all, COMPACT_MENU_ROW, COMPACT_MENU_MORE, 40);   // แคบมาก: 4 ช่อง → ปุ่มท้ายแถวเข้า เพิ่มเติม ก่อน
  ok(tiny.slots === 4 && tiny.shown.length === 3 && tiny.hidden[0] === "storage", "แคบมาก: ย้ายปุ่มท้ายแถวเข้า เพิ่มเติม ไม่ย่อพื้นที่กด", tiny);
  const spk = planCompactFixed(290, [...all, "siampack"], COMPACT_MENU_ROW, COMPACT_MENU_MORE, 40);   // Siam Pack ยังไม่ซื้อ = ต่อท้ายแถว · ซื้อแล้ว (ปุ่มซ่อน ไม่อยู่ใน present) = แถวเดิม 3 ปุ่ม (เทสต์ด้านบน)
  ok(spk.shown.join() === "spellbook,emblem,bag,siampack" && spk.more && !spk.hidden.includes("siampack"), "Siam Pack ยังไม่ซื้อ: แถว 4 ปุ่ม + เพิ่มเติม", spk);
  const none = planCompactFixed(248, ["spellbook", "emblem", "bag"], COMPACT_MENU_ROW, COMPACT_MENU_MORE, 40);
  ok(!none.more && none.slots === 3, "ไม่มีปุ่มเหลือให้ใส่ เพิ่มเติม = ไม่มีปุ่ม เพิ่มเติม", none);
}

{ const w = planRow(1980, [...NEW_ORDER], { maxSlots: 9 });   // จอคอมกว้าง (2016px · ผู้ใช้แจ้ง 2026-11-01)
  ok(w.more && w.slots <= 9 && w.shown.length === 8, "จอคอมกว้าง 1980px: ไม่กางครบ 29 ปุ่ม · 8 ปุ่ม + เพิ่มเติม", w); }

console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
