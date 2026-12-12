// เทสต์โมเดลกล่องเควสแบบใหม่ (client/src/ui/questTrackerModel.ts) — ฟังก์ชันล้วน + ตรวจว่าการต่อเข้า questAuto.ts ไม่แตะตรรกะเดิม · รัน: node tools/run_test_quest_tracker.mjs
import { readFileSync } from "node:fs";
import { EMPTY_TEXT, badgeOf, buttonsFor, compactTag, nextSelection, progressPct, questUiEnabled, ribbonFor, type ActionKind, type TrackerRow } from "../client/src/ui/questTrackerModel";
import {
  DEFAULT_CHROME, QT_OPEN_KEY, _resetMemForTest, anchorMinH, collapseOnOutsideTap, collapsedHeight, collapsedWidth, defaultOpen, expandedWidth, isFloating, readOpen, rowsMax, trackerMode, widthFor, writeOpen,
  type OpenStore,
} from "../client/src/ui/questTrackerLayout";
import { bottomLimit, chooseSlot, type SlotEnv } from "../client/src/ui/questTrackSlot";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
const J = JSON.stringify;
const row = (o: Partial<TrackerRow> = {}): TrackerRow => ({ id: "q1", name: "เควส", state: "doing", objective: "กำจัดกบบัว", cur: 3, total: 8, talk: false, away: false, busy: false, full: false, bot: false, viaNpc: false, ...o });
const sig = (r: TrackerRow) => buttonsFor(r).map((b) => `${b.label}|${b.kind}|${b.action}|${b.disabled ? "x" : "-"}`).join(" ; ");

group("ปุ่มของแต่ละสถานะ ตรงกับกิ่งเงื่อนไขใน questAuto.renderTrack เดิม");
{
  ok(sig(row()) === "นำไป|p|startBot|- ; ไป|s|go|-", "กำลังทำ: นำไป (บอท · ทอง) + ไป (เดิน · รอง)", sig(row()));
  ok(sig(row({ state: "ready" })) === "รับรางวัล|claim|claim|-", "ครบรอรับรางวัล: รับรางวัล (เขียว) → quest_claim ทางเดิม");
  ok(sig(row({ state: "ready", busy: true })) === "กำลังรับ…|claim|claim|x", "ครบ + รอ server: กำลังรับ… กดไม่ได้");
  ok(sig(row({ state: "ready", full: true })) === "กระเป๋าเต็ม|claim|claim|x", "ครบ + กระเป๋าเต็ม: กดไม่ได้");
  ok(sig(row({ state: "ready", busy: true, full: true })) === "กำลังรับ…|claim|claim|x", "รอ server มาก่อนกระเป๋าเต็ม (เหมือนเดิม)");
  ok(sig(row({ state: "offer" })) === "รับเควส|p|accept|-", "เควสใหม่ (รับระยะไกลได้): รับเควส → quest_accept");
  ok(sig(row({ state: "offer", busy: true })) === "กำลังรับ…|p|accept|x", "เควสใหม่ + รอ server: กำลังรับ…");
  ok(sig(row({ state: "offer", viaNpc: true })) === "ไปรับเควส|p|goNpc|-", "เควสต้องรับที่ NPC: ไปรับเควส (เดินไปหา NPC)");
  ok(sig(row({ state: "offer", viaNpc: true, busy: true })) === "ไปรับเควส|p|goNpc|-", "เควสรับที่ NPC ไม่ติดสถานะรอ (เหมือนเดิม)");
  ok(sig(row({ away: true })) === "ไปทางออก|s|goExit|-", "อยู่คนละแมพ: ไปทางออก (ปุ่มรองปุ่มเดียว)");
  ok(sig(row({ talk: true, total: 1, cur: 0 })) === "ไป|s|go|-", "เควสคุย: ไป (ต้องไปคุย NPC)");
  ok(sig(row({ bot: true })) === "หยุดบอท|s|stopBot|-", "บอทกำลังทำเควสนี้: หยุดบอท");
  ok(sig(row({ away: true, bot: true })) === "ไปทางออก|s|goExit|-" && sig(row({ talk: true, bot: true })) === "ไป|s|go|-", "ลำดับความสำคัญเหมือนเดิม: อยู่คนละแมพ > คุย > บอท");
  ok(sig(row({ state: "ready", away: true, talk: false })) === "รับรางวัล|claim|claim|-", "ครบรอรับรางวัลยังรับได้แม้อยู่คนละแมพ");
  ok(sig(row({ state: "offer", away: true })) === "รับเควส|p|accept|-", "เควสใหม่ที่อยู่คนละแมพยังรับได้ (กิ่งรับมาก่อนกิ่งไปทางออก)");
  const acts = new Set<ActionKind>(); for (const o of [{}, { state: "ready" }, { state: "offer" }, { state: "offer", viaNpc: true }, { away: true }, { talk: true }, { bot: true }] as Partial<TrackerRow>[]) for (const b of buttonsFor(row(o))) acts.add(b.action);
  ok(acts.size === 7, "ครบทั้ง 7 การกระทำ (claim accept goNpc go goExit startBot stopBot)", [...acts]);
  ok(buttonsFor(row({ state: "ready" })).every((b) => b.kind === "claim") && buttonsFor(row()).filter((b) => b.kind === "p").length === 1, "ปุ่มหลักมีได้ปุ่มเดียวต่อแถว");
}

group("ริบบิ้น / แท็กแถวย่อ / หลอด");
{
  ok(J(ribbonFor(row({ state: "ready" }))) === J({ text: "สำเร็จ", tone: "done" }) && J(ribbonFor(row({ state: "offer" }))) === J({ text: "เควสใหม่", tone: "new" }) && ribbonFor(row()) === null, "ริบบิ้น: ครบ=สำเร็จ · ใหม่=เควสใหม่ · กำลังทำ=ไม่มี");
  ok(J(compactTag(row({ state: "ready" }))) === J({ text: "✓ ครบ", tone: "ok" }) && compactTag(row({ state: "offer" })).text === "ใหม่" && compactTag(row({ talk: true })).text === "คุย" && compactTag(row()).text === "3/8", "แท็กแถวย่อ: ✓ ครบ / ใหม่ / คุย / n/m");
  ok(progressPct(row({ state: "ready" })) === 100 && progressPct(row({ cur: 4, total: 8 })) === 50 && progressPct(row({ cur: 99, total: 8 })) === 100 && progressPct(row({ cur: -2 })) === 0 && progressPct(row({ cur: 1, total: 0 })) === 100, "หลอด: ครบ 100% · ครึ่ง 50% · ไม่ล้น/ไม่ติดลบ/ไม่หารศูนย์");
  ok(EMPTY_TEXT === "ยังไม่มีเควสที่รับอยู่", "ข้อความตอนไม่มีเควส");
}

group("เลือกเควสที่แสดงเต็ม");
{
  const a = row({ id: "a" }), b = row({ id: "b" }), c = row({ id: "c", state: "offer" }), rdy = row({ id: "r", state: "ready" });
  const s0 = nextSelection([a, b, c], { selected: null, ready: [] });
  ok(s0.selected === "a" && s0.ready.length === 0, "ไม่มีตัวที่เลือก = แถวแรก");
  ok(nextSelection([a, b, c], { selected: "b", ready: [] }).selected === "b", "คงตัวที่เลือกไว้");
  ok(nextSelection([a, b, c], { selected: "zzz", ready: [] }).selected === "a", "ตัวที่เลือกหายไป = แถวแรก");
  ok(nextSelection([a, b, c], { selected: "a", ready: [] }, "c").selected === "c", "ผู้ใช้แตะเลือก = ตามที่แตะ");
  ok(nextSelection([a, b, c], { selected: "a", ready: [] }, "ไม่มี").selected === "a", "แตะแถวที่ไม่มีแล้ว = ไม่เปลี่ยน");
  const withReady = nextSelection([rdy, a, b], { selected: "b", ready: [] });
  ok(withReady.selected === "r" && J(withReady.ready) === J(["r"]), "เควสที่เพิ่งครบ ถูกดึงขึ้นมาแสดงเต็ม (ให้เห็นปุ่มรับรางวัล)");
  ok(nextSelection([rdy, a, b], { selected: "b", ready: ["r"] }).selected === "b", "ครบมาก่อนแล้ว = ไม่แย่งตัวที่ผู้ใช้เลือก");
  ok(nextSelection([rdy, a], { selected: "a", ready: ["r"] }, "a").selected === "a", "ผู้ใช้เลือกเองชนะการดึงอัตโนมัติ");
  ok(nextSelection([], { selected: "a", ready: ["r"] }).selected === null, "ไม่มีเควส = null");
  const r2 = row({ id: "r2", state: "ready" });
  ok(nextSelection([rdy, r2, a], { selected: "a", ready: ["r"] }).selected === "r2", "ครบเพิ่มอีกอัน = ดึงอันที่เพิ่งครบ");
}

group("แฟลก ?questui — กล่องใหม่เป็นค่าเริ่มต้น · ?questui=0 = กล่องเดิม");
{
  ok(questUiEnabled("") && questUiEnabled("?") && questUiEnabled("?a=1") && questUiEnabled("?worldmap=2"), "ไม่ใส่ flag = กล่องใหม่");
  ok(questUiEnabled("?questui=2") && questUiEnabled("?a=1&questui=2") && questUiEnabled("questui=2"), "?questui=2 ยังใช้ได้ = กล่องใหม่");
  ok(questUiEnabled("?questui=1") && questUiEnabled("?questui=") && questUiEnabled("?questui=abc") && questUiEnabled("?QUESTUI=0"), "ค่าอื่น (และชื่อพารามิเตอร์พิมพ์ใหญ่) = กล่องใหม่");
  ok(!questUiEnabled("?questui=0") && !questUiEnabled("?a=1&questui=0") && !questUiEnabled("questui=0"), "?questui=0 = กล่องเดิม (ปิดกล่องใหม่เฉพาะค่านี้)");
  const m = readFileSync("client/src/ui/questTrackerModel.ts", "utf8");
  ok(/get\("questui"\) !== "0"/.test(m), "เงื่อนไขในโค้ดเป็น !== \"0\" (ไม่ใช่ === \"2\")");
}

group("การต่อเข้า questAuto.ts: ไม่แตะตรรกะเดิม");
{
  const qa = readFileSync("client/src/ui/questAuto.ts", "utf8");
  const count = (re: RegExp) => (qa.match(re) ?? []).length;
  ok(count(/handles: \(id: string\) => state\.prefs\.card && !!QUESTS\[id\]\?\.autoOffer && !QUESTS\[id\]\.needNpc,/g) === 1, "qa.handles ไม่เปลี่ยน");
  ok(count(/import\("\.\/questTrackerView"\)/g) === 1 && !/^import [^\n]* from "\.\/questTrackerView"/m.test(qa.replace(/^import type [^\n]*\n/gm, "")), "กล่องใหม่โหลดแบบ dynamic เฉพาะตอนเปิดแฟลก (ไม่โหลด CSS/ภาพถ้าไม่เปิด)");
  ok(count(/if \(tv\) \{ trackEl\.dataset\.sig = sig; tv\.update\(/g) === 1, "จุดเรียกวาดแบบใหม่จุดเดียวใน renderTrack");
  ok(count(/apply\(state\.claim\(/g) >= 3 && count(/apply\(state\.accept\(/g) >= 3, "ปุ่มรับรางวัล/รับเควสยังส่งผ่าน state.claim / state.accept เดิม (ทั้งกล่องเดิม การ์ด และกล่องใหม่)");
  const fn = qa.slice(qa.indexOf("function trackAction"), qa.indexOf("function rowOf"));
  ok(/state\.claim\(id/.test(fn) && /state\.accept\(id/.test(fn) && /deps\.go\(id\)/.test(fn) && /deps\.goExit\(where\)/.test(fn) && /deps\.startBot\(id\)/.test(fn) && /deps\.stopBot\(\)/.test(fn), "trackAction เรียกตรรกะเดิมครบ 7 การกระทำ");
  ok(!/deps\.send\(/.test(fn) && !/QUESTS\[[^\]]+\]\s*=/.test(fn), "trackAction ไม่ส่ง/แก้ข้อมูลเควสเอง");
}

group("ขั้น B: โหมดจอ / ความกว้าง / ความสูง");
{
  ok(trackerMode(1917, 910) === "pc" && trackerMode(1366, 768) === "pc" && trackerMode(390, 844) === "portrait" && trackerMode(844, 390) === "landscape" && trackerMode(560, 800) === "portrait" && trackerMode(561, 800) === "pc" && trackerMode(450, 450) === "landscape" && trackerMode(1000, 451) === "pc", "โหมดตามเงื่อนไขเดียวกับ media query ใน CSS (สูง ≤ 450 = แนวนอน มาก่อน · กว้าง ≤ 560 = แนวตั้ง)");
  ok(expandedWidth(1917, 910) === 320 && expandedWidth(1366, 768) === 320 && expandedWidth(390, 844) === 250 && expandedWidth(844, 390) === 240, "ความกว้างตอนขยาย: PC 320 / มือถือแนวตั้ง 250 แนวนอน 240 (เล็กลงตามที่ผู้ใช้แจ้งบังจอ · เดิม 300 ตามที่สั่ง แทนค่า 250)");
  ok(expandedWidth(320, 700) === 250 && expandedWidth(200, 700) === 172, "จอแคบมาก: min(250, จอ − 28) · ไม่แคบกว่า 170");
  ok(collapsedWidth(844, 390) === 150 && collapsedWidth(390, 844) === 140 && collapsedWidth(390, 660) === 140 && collapsedWidth(320, 700) === 120 && collapsedWidth(1366, 768) === 320, "ตอนพับ: มือถือเป็นปุ่มเล็ก กว้าง min(150, 36% ของจอ) ไม่แคบกว่า 120 · PC เท่าตอนขยาย");
  ok([[390, 844], [390, 660], [320, 700], [844, 390], [852, 300], [932, 320]].every(([w, h]) => collapsedWidth(w, h) <= Math.max(150, w * 0.45) || collapsedWidth(w, h) === 190), "ตอนพับบนมือถือไม่กว้างเกิน ~45% ของจอ (หรือ 190 ที่จอกว้าง)");
  ok(widthFor(844, 390, true) === 240 && widthFor(844, 390, false) === 150, "widthFor ตามพับ/ขยาย");
  ok(defaultOpen("pc") && !defaultOpen("portrait") && !defaultOpen("landscape"), "เริ่มต้น: PC ขยาย · มือถือพับ");
  ok(collapsedHeight("pc") === 106 && collapsedHeight("portrait") === 46 && collapsedHeight("landscape") === 46 && collapsedHeight("portrait") <= 48, "ความสูงตอนพับ: PC 106 · มือถือเป็นปุ่มเล็ก 46 (≤ 48)");
  { const m = { mode: "portrait" as const, open: true, top: 200, slotMaxBottom: 600, vh: 660, safeBottom: 0, chrome: 118 };
    ok(rowsMax(m) === 80 && 118 + rowsMax(m) <= 660 * 0.3, "มือถือแนวตั้งตอนขยาย: กล่องสูง ≤ 30% ของจอ (660 → เนื้อหา 80)", rowsMax(m));
    ok(rowsMax({ ...m, mode: "landscape", vh: 300, top: 100, slotMaxBottom: 290 }) === 44, "แนวนอนจอเตี้ย 300: เหลือเนื้อหาอย่างน้อย 1 แถว 44px (30% ของจอไม่พอใส่หัวกล่องอยู่แล้ว)");
    ok(rowsMax({ ...m, open: false }) === 600 - 200 - 118 && rowsMax({ ...m, mode: "pc", vh: 768, slotMaxBottom: 700 }) === 700 - 200 - 118, "ตอนพับ/PC ไม่จำกัดเพิ่ม (คงสูตรเดิม)"); }
  ok(anchorMinH("pc") === 150 && anchorMinH("portrait") === collapsedHeight("portrait") && anchorMinH("landscape") === collapsedHeight("landscape"), "ที่ว่างขั้นต่ำ: PC 150 · มือถือ = ความสูงแถบที่พับ (ขยายแล้วเป็นเลเยอร์ลอย)");
  ok(!isFloating("pc", true) && !isFloating("pc", false) && isFloating("portrait", true) && !isFloating("portrait", false) && isFloating("landscape", true) && !isFloating("landscape", false), "เลเยอร์ลอยเฉพาะมือถือตอนขยาย");
  ok(collapseOnOutsideTap("portrait", true, false) && collapseOnOutsideTap("landscape", true, false) && !collapseOnOutsideTap("portrait", true, true) && !collapseOnOutsideTap("portrait", false, false) && !collapseOnOutsideTap("pc", true, false), "แตะนอกกล่องพับกลับ: มือถือที่ขยายอยู่เท่านั้น (แตะในกล่อง/พับอยู่/PC = ไม่)");
  const base = { mode: "pc" as const, open: true, top: 250, slotMaxBottom: 530, vh: 768, safeBottom: 0, chrome: 118 };
  ok(rowsMax(base) === 530 - 250 - 118, "ความสูงเนื้อหา = ขอบล่างที่ว่าง − ตำแหน่งบน − กรอบ (หยุดเหนือแชท)", rowsMax(base));
  ok(rowsMax({ ...base, slotMaxBottom: 9999 }) === 768 - 12 - 250 - 118, "ไม่เกินขอบล่างจอ (เว้น 12px)");
  ok(rowsMax({ ...base, safeBottom: 20 }) === Math.min(530, 768 - 12 - 20) - 250 - 118, "รวมขอบปลอดภัยด้านล่าง");
  ok(rowsMax({ ...base, slotMaxBottom: 300 }) === 0 && rowsMax({ ...base, chrome: 9999 }) === 0, "ที่ว่างไม่พอ = 0 (ไม่ติดลบ)");
  ok(DEFAULT_CHROME > 100 && DEFAULT_CHROME < 140, "ค่ากรอบสำรองก่อนวัดจริง อยู่ในช่วงเหมาะสม");
}

group("ขั้น B: จำสถานะพับ/ขยายตลอดเซสชัน (storage ครอบ try/catch)");
{
  const mkStore = (): OpenStore & { data: Record<string, string> } => { const data: Record<string, string> = {}; return { data, getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = v; } }; };
  _resetMemForTest();
  const st = mkStore();
  ok(readOpen(st, "pc") === true && readOpen(st, "portrait") === false && readOpen(st, "landscape") === false, "ไม่มีค่า = ค่าเริ่มต้นตามโหมด");
  writeOpen(st, "portrait", true);
  ok(readOpen(st, "portrait") === true && readOpen(st, "pc") === true && readOpen(st, "landscape") === false && JSON.parse(st.data[QT_OPEN_KEY]).portrait === true, "เขียนแล้วอ่านกลับ · แต่ละโหมดเก็บแยกกัน (หมุนจอไม่ทับกัน)");
  writeOpen(st, "pc", false);
  ok(readOpen(st, "pc") === false && readOpen(st, "portrait") === true, "PC พับแล้ว มือถือไม่เปลี่ยน");
  const bad = mkStore(); bad.data[QT_OPEN_KEY] = "{ไม่ใช่ json"; _resetMemForTest();
  ok(readOpen(bad, "pc") === true && readOpen(bad, "portrait") === false, "ข้อมูลใน storage เสีย = ค่าเริ่มต้น ไม่พัง");
  const weird = mkStore(); weird.data[QT_OPEN_KEY] = JSON.stringify({ pc: "yes", portrait: 1, landscape: null }); _resetMemForTest();
  ok(readOpen(weird, "pc") === true && readOpen(weird, "portrait") === false && readOpen(weird, "landscape") === false, "ค่าที่ไม่ใช่ boolean ถูกมองข้าม");
  _resetMemForTest();
  const boom: OpenStore = { getItem: () => { throw new Error("denied"); }, setItem: () => { throw new Error("denied"); } };
  let threw = false; try { writeOpen(boom, "pc", false); } catch { threw = true; }
  ok(!threw && readOpen(boom, "pc") === false, "storage โยน error: ไม่พัง และจำใน หน่วยความจำของหน้าแทน");
  writeOpen(null, "landscape", true);
  ok(readOpen(null, "landscape") === true && readOpen(null, "portrait") === false, "ไม่มี storage เลย (null): ใช้หน่วยความจำ");
  _resetMemForTest();
}

group("ขั้น B: เควสที่เพิ่งครบ ไม่แย่งตัวที่ผู้ใช้เลือกเอง + ตัวเลขเตือน");
{
  const a = row({ id: "a" }), b = row({ id: "b" }), c = row({ id: "c" }), r = row({ id: "r", state: "ready" }), r2 = row({ id: "r2", state: "ready" });
  let s = nextSelection([a, b, c], { selected: "a", ready: [] }, "b");
  ok(s.selected === "b" && s.manual === "b", "แตะเลือกเอง = ล็อก");
  s = nextSelection([r, a, b, c], s);
  ok(s.selected === "b" && s.manual === "b" && J(s.ready) === J(["r"]), "เควสที่เพิ่งครบ ไม่แย่งตัวที่ล็อกไว้");
  s = nextSelection([r, r2, a, b, c], s);
  ok(s.selected === "b", "ครบเพิ่มอีกอัน ก็ไม่แย่ง");
  s = nextSelection([r, r2, a, c], s);
  ok(s.selected === "r" || s.selected === "r2", "ตัวที่ล็อกหายไป (เลิกล็อก) → ดึงตัวที่ครบขึ้นมา", s);
  ok(s.manual === null, "ล็อกถูกล้าง");
  const free = nextSelection([a, b], { selected: null, ready: [] });
  ok(free.selected === "a" && free.manual === null, "ไม่เคยเลือกเอง = ไม่ล็อก");
  const f2 = nextSelection([r, a, b], free);
  ok(f2.selected === "r", "ไม่เคยเลือกเอง: ตัวที่เพิ่งครบถูกดึงขึ้นมา (เห็นปุ่มรับรางวัล)");
  ok(J(badgeOf([a, b])) === J({ n: 2, attn: false }) && J(badgeOf([r, a, row({ id: "o", state: "offer" })])) === J({ n: 2, attn: true }) && J(badgeOf([])) === J({ n: 0, attn: false }), "ตัวเลขบนหัว: มีเควสต้องจัดการ (ครบ+ใหม่) = เลขนั้น + เตือน · ไม่มี = จำนวนทั้งหมด");
}

group("ขั้น B: ที่ว่างของกล่อง (questTrackSlot) — กล่องใหม่กว้าง 320/300 หลบ HUD");
{
  const env = (o: Partial<SlotEnv> = {}): SlotEnv => ({ vw: 1366, vh: 768, stack: [[12, 8, 330, 120]], fixed: [[237, 538, 617, 738]], width: 320, minH: 150, leftEdge: 12, desktopTop: null, ...o });
  const s = chooseSlot(env());
  ok(s.left === 12 && s.top === 128 && s.mode === "column" && s.fits && s.maxBottom === 530 && s.width === 320, "PC 1366: คอลัมน์ซ้ายใต้การ์ด หยุดเหนือแชท (กว้าง 320)", s);
  const wide = chooseSlot(env({ fixed: [[250, 538, 617, 738]] })), narrowOverlap = chooseSlot(env({ width: 250, fixed: [[300, 538, 617, 738]] }));
  ok(wide.maxBottom === 530 && narrowOverlap.maxBottom === 768 - 12, "ความกว้างมีผล: กล่อง 320 ชนแชทที่เริ่ม x=250 · กล่อง 250 ไม่ชนแชทที่เริ่ม x=300 (จึงต้องใช้ความกว้างจริง)", [wide.maxBottom, narrowOverlap.maxBottom]);
  const e1 = env({ fixed: [[12, 300, 100, 380], [237, 538, 617, 738]] });
  ok(bottomLimit(e1, 12, 128, 320) === 292 && bottomLimit(e1, 12, 128, 320, [[237, 538, 617, 738]]) === 530, "bottomLimit: หยุดเหนือของห้ามทับที่ซ้อนกันทางแนวนอน · เลือกรายการที่ใช้ได้");
  const e2 = env({ vw: 390, vh: 844, stack: [[12, 8, 245, 120], [10, 126, 330, 262]], fixed: [[10, 385, 380, 570], [18, 715, 140, 830], [300, 725, 372, 820]], width: 300, minH: collapsedHeight("portrait"), leftEdge: 12 });
  const p = chooseSlot(e2);
  ok(p.mode === "column" && p.fits && p.top === 270 && p.top + collapsedHeight("portrait") <= 385 - 8, "มือถือแนวตั้ง: แถบที่พับอยู่ระหว่างเมนูกับแชท (ไม่ทับ)", p);
  const noChat = bottomLimit(e2, p.left, p.top, 300, [[18, 715, 140, 830], [300, 725, 372, 820]]);
  ok(noChat === 715 - 8 && bottomLimit(e2, p.left, p.top, 300) === 385 - 8, "เลเยอร์ลอยขยายได้ถึงเหนือจอย (ทับแชทได้) · แผงทั่วไปหยุดเหนือแชท", noChat);
}

group("กันแวบ: รอตัววาดใหม่โหลดก่อน ไม่วาดกล่องเดิมคั่น");
{
  const qa = readFileSync("client/src/ui/questAuto.ts", "utf8").replace(/\r\n/g, "\n");
  const has = (s: string) => qa.includes(s);
  ok(has("let tvPending = false;") && has("questUiEnabled(location.search)) {   // ไม่มี location (เทสต์ node) = กล่องเดิม\n    tvPending = true;"), "เปิดกล่องใหม่ (ไม่ใช่ ?questui=0) = ตั้งสถานะรอโหลดทันทีที่สร้าง ก่อนมีการวาดใด ๆ");
  ok(has('tvPending = false; trackEl.dataset.sig = ""; render(true); }).catch(() => { tvPending = false; trackEl.dataset.sig = ""; render(true);'), "โหลดเสร็จ/โหลดพัง: เลิกรอแล้ววาดใหม่ (พัง = ใช้กล่องเดิม ไม่ค้างซ่อน)");
  // ภายหลังมีบรรทัดข้ามการวัดซ้ำ (sig เดิม < 1 วิ) แทรกระหว่าง guard กับ placeTrack() → ตรวจลำดับแทนการอยู่ติดกัน: guard มาก่อนการวาง/วาดกล่อง
  const hid0 = qa.indexOf("trackEl.hidden = !show || tvPending;"), g0 = qa.indexOf("if (!show || tvPending) return;"), pt0 = qa.indexOf("placeTrack();", g0), draw0 = qa.indexOf("trackEl.replaceChildren();", g0);
  ok(hid0 > 0 && g0 > hid0 && g0 - hid0 < 200 && pt0 > g0 && draw0 > pt0, "ระหว่างรอ: ซ่อนกล่องและไม่วาดกล่องเดิม (guard อยู่ก่อนวาง/วาดกล่อง)", { hid0, g0, pt0, draw0 });
  const decl = qa.indexOf("let tvPending = false;"), setTrue = qa.indexOf("tvPending = true;"), guard = qa.indexOf("if (!show || tvPending) return;");
  ok(decl > 0 && decl < setTrue && setTrue < guard, "ลำดับ: ประกาศ → ตั้งรอ → (ถึงค่อยมีตัววาด renderTrack)");
  ok((qa.match(/tvPending = true/g) ?? []).length === 1, "ตั้งรอที่เดียว (ในกิ่งที่ flag เปิดเท่านั้น → ?questui=0 ไม่เคยรอ/ไม่โหลดตัววาดใหม่)");
}

group("ขั้น B: การต่อเข้า questAuto.ts — ของเดิมต้องเหมือนเดิม (ไม่มี flag)");
{
  const qa = readFileSync("client/src/ui/questAuto.ts", "utf8"), css = readFileSync("client/src/ui/questTracker.css", "utf8");
  const has = (s: string) => qa.includes(s);
  ok(has("width: tv ? expandedWidth(innerWidth, innerHeight) : Math.min(innerWidth * 0.6, 250), minH: tv ? anchorMinH(tvMode()) : 100,") && has("desktopTop: tv ? null : desktop ? Math.round(innerHeight * 0.33) : null"), "slotEnv: ค่าเดิม (250 / 100 / 1/3 จอ) ยังอยู่ในกิ่งที่ไม่มีกล่องใหม่");
  ok(has('trackEl.style.width = slot.mode === "band" ? `${Math.round(slot.width)}px` : "";') && has("Math.floor(Math.min(slot.maxBottom, innerHeight - 12) - top - 44)"), "placeTrack: บรรทัดเดิมของแผงเดิมไม่ถูกแก้");
  ok(has('(tv ? `#${tvMode()}` : "")') && has("`#${effOpen}#${badge}#${deps.mapId()}`"), "ลายเซ็นการวาดของแผงเดิมไม่เปลี่ยน (ส่วนเพิ่มเฉพาะเมื่อมีกล่องใหม่)");
  ok(has("if (tv) {   // กล่องใหม่: ความกว้างจริง") && /return;\r?\n    \}\r?\n    trackEl\.style\.top = `\$\{Math\.round\(top\)\}px`;/.test(qa), "placeTrack: กิ่งกล่องใหม่ return ก่อนถึงโค้ดเดิม");
  ok(/z-index: var\(--z-track, var\(--z-chat, 5\)\)/.test(css) && !/z-index:\s*(6|7|8|9|10)\b/.test(css.replace(/\/\*[\s\S]*?\*\//g, "")), "CSS: ชั้น z ใช้ตัวแปร --z-* (ค่าสำรอง 5 = ของเดิม) ไม่มีเลขตายตัวที่สูงกว่าหน้าต่างหลัก");
  ok(has("document.addEventListener(\"pointerdown\", onOutsideTap, true)") && has("collapseOnOutsideTap(m, o, trackEl.contains("), "แตะนอกกล่อง: ผูกตอนเปิดกล่องใหม่เท่านั้น ผ่านตรรกะล้วน");
  ok(has("writeOpen(tvStore(), tvMode(), !tvOpen())") && !/localStorage[^\n]*tv/.test(qa), "พับ/ขยายของกล่องใหม่เก็บใน sessionStorage ผ่าน writeOpen (ไม่ยุ่ง localStorage ของแผงเดิม)");
  ok(/handles: \(id: string\) => state\.prefs\.card && !!QUESTS\[id\]\?\.autoOffer && !QUESTS\[id\]\.needNpc,/.test(qa), "qa.handles ยังไม่เปลี่ยน");
}

console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
