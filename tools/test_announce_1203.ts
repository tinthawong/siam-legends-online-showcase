// ประกาศ 3 ธ.ค. (แพ็ก announce_1203): เปิดสนามดวล 1 ต่อ 1 + Siam Pass ฤดูกาล 2 บนสุด · ลบข่าวเร็วๆ นี้สนามดวล · ปุ่มมีตัวฟัง · ตัวเลขตรงเกม
// รัน: node tools/run_test_announce_1203.mjs
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { execSync } from "node:child_process";
import ANN from "../shared/data/announcements.json";
import { ANN_EVENTS, bodyHtml, firstPick, goOk, parseNotices, visibleNotices } from "../client/src/ui/announceModel";
import { RD_RULES, RD_WIN_ROUNDS, RD_ROUND_MS, RD_POTIONS, RD_RANKED_PER_DAY, rdApply, rdNewState, rdOpen, RD_SEASON_START } from "../shared/duelRanked";
import { seasonAt, spRewards, spRewardName, thaiTime } from "../shared/siamPass";
import S2 from "../shared/data/siam_pass_s2.json";
import { ITEMS } from "../shared/items";
import { ANON_ITEM, ANON_SPEED_PCT } from "../shared/mountConfig";
import { petCardMsOf } from "../shared/petConfig";
import { CARDS } from "../shared/cardConfig";

let pass = 0, fail = 0;
const ok = (c: boolean, m: string, ...x: unknown[]) => { if (c) pass++; else { fail++; console.log("  ✗", m, ...x); } };
const HOTFIX = new Set(["fix_1203b", "preset_1203"]);   // ข่าวแก้ไขด่วนที่ใส่ทีหลัง (รุ่น 193) อยู่บนสุด
const list = parseNotices(ANN)!.filter((n) => !HOTFIX.has(n.id));
const by = (id: string) => list.find((n) => n.id === id)!;
const main = readFileSync("client/src/main.ts", "utf8");

// ---------- ลำดับ / NEW / ลบข่าวเร็วๆ นี้ ----------
ok(list[0]?.id === "heaven_book" && list[1]?.id === "duel_open" && list[2]?.id === "pass_s2", "3 ข่าวใหม่บนสุด: สมุดสวรรค์ → สนามดวล → Siam Pass", list.slice(0, 3).map((n) => n.id));
ok(by("duel_open").isNew === 1 && by("pass_s2").isNew === 1, "ทั้งสองข่าว isNew: 1");
ok(firstPick(visibleNotices(list, () => true), new Set()) === "heaven_book", "เปิดหน้าประกาศครั้งแรก = ข่าวบนสุด (สมุดสวรรค์)");
ok(!list.some((n) => n.id === "soon_duel1v1"), "ลบข่าวเร็วๆ นี้ สนามดวล แล้ว");
ok(!list.some((n) => n.banner === "b_duel1v1.webp") && !existsSync("client/public/ui/announce/banners/b_duel1v1.webp"), "ลบภาพ b_duel1v1 แล้ว (ไม่มีข่าวใช้)");
{
  let refs = "";   // git grep ไม่เจอ = exit 1
  try { refs = execSync('git grep -l "b_duel1v1" -- client/src client/index.html shared server wiki-src', { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).toString().trim(); } catch { refs = ""; }
  ok(refs === "", "ไม่มีโค้ด/หน้าอื่นอ้าง b_duel1v1", refs);
}
for (const id of ["soon_guildwar", "soon_yutthahatthi", "soon_guildhouse", "soon_graphics"]) ok(!!list.find((n) => n.id === id), `ข่าวเร็วๆ นี้ที่เหลือคงไว้: ${id}`);
{   // ข่าวเดิมคงลำดับและเนื้อหาเดิม (ยกเว้น soon_duel1v1 ที่ลบ)
  let head: { items: { id: string }[] } | null = null;
  try { head = JSON.parse(execSync("git show HEAD:shared/data/announcements.json", { encoding: "utf8", maxBuffer: 1 << 26 })); } catch { /* ไม่มี git = ข้าม */ }
  if (head) {
    const NEW = ["soon_duel1v1", "heaven_book", "duel_open", "pass_s2"];
    const was = head.items.filter((x) => !NEW.includes(x.id) && !HOTFIX.has(x.id));
    const now = (ANN as { items: { id: string }[] }).items.filter((x) => !HOTFIX.has(x.id)).slice(3);
    ok(JSON.stringify(now) === JSON.stringify(was), "ข่าวเดิมไม่เปลี่ยน (ลำดับ/เนื้อหา/ป้าย NEW)", now.length, was.length);
  }
}

// ---------- ปุ่ม / ภาพ / ข้อความ ----------
const duel = by("duel_open"), pass_ = by("pass_s2");
ok(goOk(duel) && duel.go!.event === "open-duel" && duel.go!.label === "ไปสนามดวล" && ANN_EVENTS.has("open-duel") && main.includes('document.addEventListener("open-duel"'), "ปุ่มไปสนามดวล → หน้าสนามดวล (rdUi)", duel.go);
ok(/addEventListener\("open-duel",[^\n]*rdGet\(\)/.test(main), "open-duel เปิดหน้าต่าง rdUi");
ok(goOk(pass_) && pass_.go!.event === "open-spass" && pass_.go!.label === "เปิด Siam Pass" && main.includes('addEventListener("open-spass"'), "ปุ่มเปิด Siam Pass → หน้าต่าง Siam Pass", pass_.go);
ok(duel.tag === "up" && pass_.tag === "ev", "หมวด: สนามดวล = อัปเดต · Siam Pass = กิจกรรม");
for (const n of [duel, pass_]) {
  ok(!!n.banner && existsSync(`client/public/ui/announce/banners/${n.banner}`), `${n.id}: มีแบนเนอร์ webp`, n.banner);
  ok(n.date === "3 ธ.ค. 2569", `${n.id}: วันที่ 3 ธ.ค. 2569`);
  ok(!(n.title + n.body).includes("—"), `${n.id}: ไม่มีขีดยาว`);
  ok(!/<(?!\/?(p|h3|ul|li|b)>)/.test(bodyHtml(n.body)) && !n.body.includes("<"), `${n.id}: เนื้อหาแปลงเป็นรูปแบบประกาศครบ (ไม่มี HTML ดิบ)`);
  ok(!n.need && !n.hideAfter, `${n.id}: แสดงทันที (ระบบเปิดแล้ว)`);
}
{   // ไฟล์ภาพ: webp 1672×627 (8:3) ตามแพ็กก่อน ๆ
  for (const f of ["b_duel_open.webp", "b_pass_s2.webp"]) {
    const b = readFileSync(`client/public/ui/announce/banners/${f}`);
    const isWebp = b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP";
    ok(isWebp && b.length < 600_000, `${f}: webp ขนาดไม่ใหญ่เกิน`, b.length);
  }
}

// ---------- ตัวเลขสนามดวลตรงเกม (shared/data/duelRules.json + duelRanked.ts) ----------
{
  const b = duel.body;
  ok(b.includes(`แข่ง 3 ยก ชนะ ${RD_WIN_ROUNDS}`) && RD_RULES.match.rounds === "best_of_3", "3 ยก ชนะ 2");
  ok(b.includes(`ยกละ ${RD_ROUND_MS / 1000} วินาที`), "ยกละ 90 วินาที");
  ok(b.includes(`ยกละ ${RD_POTIONS} ขวด`), "ยาได้ยกละ 5 ขวด");
  for (const m of RD_RULES.maps) ok(b.includes(m.name), `สนาม ${m.name}`);
  ok(RD_RULES.maps.length === 3 && b.includes("สุ่มสนาม 1 ใน 3"), "สุ่มสนาม 1 ใน 3");
  const [o, c] = RD_RULES.open.daily.split("-");
  ok(b.includes(`${o} ถึง ${c}`) && b.includes(`วันละ ${RD_RANKED_PER_DAY} แมตช์`), "เวลาจัดอันดับ 18:00 ถึง 23:00 วันละ 10 แมตช์");
  ok(b.includes(`ชนะ +${RD_RULES.points.win} แต้ม แพ้ ${RD_RULES.points.lose} แต้ม`), "แต้ม +25 / -15");
  ok(b.includes(RD_RULES.ranks.map((r) => r.name).join(" · ")), "ชื่อ 5 แรงก์ตรงเกม");
  ok(b.includes(`ชนะ ${RD_RULES.tokens.win} แพ้ ${RD_RULES.tokens.lose}`) && b.includes("ทุกแมตช์จัดอันดับ"), "เหรียญดวล ชนะ 30 แพ้ 10 เฉพาะแมตช์จัดอันดับ");
  const s0 = rdNewState(1, 0), now = RD_SEASON_START + 3600_000;
  ok(rdApply(s0, "win", false, "x", now).d.tokens === 0 && rdApply(s0, "win", true, "x", now).d.tokens === RD_RULES.tokens.win && rdApply(s0, "lose", true, "x", now).d.tokens === RD_RULES.tokens.lose, "เกมจริง: เหรียญได้เฉพาะแมตช์จัดอันดับ");
  ok(rdApply(rdApply(rdApply(s0, "win", true, "a", now).s, "win", true, "b", now).s, "win", true, "c", now).d.points > RD_RULES.points.win, "เกมจริง: ชนะติดกันได้แต้มโบนัส");
  ok(b.includes(`ฤดูกาลละ ${RD_RULES.season.lengthDays} วัน`) && b.includes("รางวัลสิ้นฤดูกาลประกาศเร็วๆ นี้"), "ฤดูกาล 30 วัน · รางวัลสิ้นฤดูกาลประกาศเร็วๆ นี้");
  ok(rdOpen(thaiTime(2026, 12, 3, 18) + 60_000) && !rdOpen(thaiTime(2026, 12, 3, 17)), "จัดอันดับเปิดวันนี้ 18:00 (เวลาไทย)");
}

// ---------- ตัวเลข Siam Pass ฤดูกาล 2 ตรงเกม (siam_pass_s2.json + spRewards) ----------
{
  const b = pass_.body;
  const s = seasonAt(Date.UTC(2026, 11, 2, 17));
  ok(s?.id === 2 && seasonAt(Date.UTC(2026, 11, 2, 17) - 1)?.id !== 2, "ฤดูกาล 2 เปิด 3 ธ.ค. 00:00 เวลาไทย (ตรงวันข่าว)");
  const prem = (t: number) => spRewards(t, "p", 2).map((r) => r.item ?? r.kind);
  ok(prem(1).includes(ANON_ITEM) && b.includes("ขั้น 1 **สัตว์ขี่ ปลาอานนท์มหานที** ถาวร วิ่งเร็วขึ้น " + ANON_SPEED_PCT + "%"), "ขั้น 1 ปลาอานนท์ ถาวร +20%");
  const cardItem = prem(10).find((x) => x.startsWith("card_pass_anon"));
  const card = CARDS.find((c) => c.id === "card_pass_anon");
  ok(!!cardItem && card?.stars === 6 && card.tier === "d" && b.includes("ขั้น 10 **การ์ดปลาอานนท์มหานที** ★6") && CARDS.some((c) => c.dg && c.stars === 6 && c.tier === "d"), "ขั้น 10 การ์ด ★6 ระดับเดียวกับการ์ดบอสดันเจี้ยน");
  ok(prem(20).includes("skin_wave_weapon") && b.includes("ขั้น 20 **สกินอาวุธ คลื่นมหานที**") && ITEMS.skin_wave_weapon.name.includes("คลื่นมหานที"), "ขั้น 20 สกินคลื่นมหานที");
  ok(prem(25).includes("pet_golden_carp") && petCardMsOf("pet_golden_carp") === 30 * 86_400_000 && b.includes("ขั้น 25 **สัตว์เลี้ยง ปลาตะเพียนทองน้อย** 30 วัน"), "ขั้น 25 ปลาตะเพียนทอง 30 วัน");
  ok(prem(35).includes("namebar_river") && prem(45).includes("title_lord_river") && b.includes("ขั้น 35 **กรอบชื่อสายน้ำ** · ขั้น 45 **ฉายา เจ้ามหานที**"), "ขั้น 35 กรอบชื่อ · ขั้น 45 ฉายา");
  ok(spRewards(50, "p", 2).some((r) => r.kind === "wing") && S2.wings.colors.length === 4 && b.includes("ขั้น 50 **ปีกสายน้ำ 4 สี**"), "ขั้น 50 ปีกสายน้ำ 4 สี", S2.wings.colors.length);
  let bia = 0;
  for (let t = 1; t <= 50; t++) for (const r of spRewards(t, "f", 2)) if (r.kind === "money") bia += r.qty;
  ok(bia === S2.totals.freeBia && b.includes(`เบี้ยรวม **${bia.toLocaleString("en-US")}**`), "สายฟรีเบี้ยรวม 1,500,000 ตรงเกม", bia);
  // หินตีบวกในพาส = เหล็กกล้าในเกม → ข่าวใช้ชื่อที่ผู้เล่นเห็น
  const enh: number[] = [], pots: number[] = [];
  for (let t = 1; t <= 50; t++) for (const lane of ["f", "p"] as const) for (const r of spRewards(t, lane, 2)) {
    if (r.item === "mat_enh_a" || r.item === "mat_enh_b") enh.push(r.qty);
    if (r.item && /potion_(hp|sp)(2000|5000)/.test(r.item)) pots.push(r.qty);
  }
  ok(enh.length > 0 && Math.min(...enh) === 20 && Math.max(...enh) === 30 && b.includes("วัสดุตีบวกขั้นละ 20 ถึง 30 ก้อน") && b.includes(`${ITEMS.mat_enh_a.name}/${ITEMS.mat_enh_b.name}`) && !b.includes("หินตีบวก"), "วัสดุตีบวก (เหล็กกล้า/แก่นเสริมแกร่ง) ขั้นละ 20 ถึง 30 ก้อน", enh);
  ok(pots.length > 0 && Math.min(...pots) === 30 && Math.max(...pots) === 40 && b.includes("ผอบยาและโกศยาขั้นละ 30 ถึง 40 ขวด"), "ผอบยา/โกศยาขั้นละ 30 ถึง 40", pots);
  ok(spRewards(6, "f", 2).some((r) => r.item === "pha_yant") && spRewardName(spRewards(6, "f", 2)[0], 2).includes("ผ้ายันต์"), "สายฟรีมีผ้ายันต์");
  const sp = readFileSync("client/src/ui/siamPass.ts", "utf8");
  ok(sp.includes("ลอง") && ["anonMountTry", "waveSkinTry", "riverTitleTry"].every((m) => existsSync(`client/src/ui/${m}.ts`)), "ปุ่มลองใส่ในหน้า Siam Pass มีจริง");
}
ok(readdirSync("client/public/ui/announce/banners").filter((f) => /^b_(duel_open|pass_s2)\.webp$/.test(f)).length === 2, "แบนเนอร์ 2 ไฟล์อยู่ในตาราง IMG");

console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
