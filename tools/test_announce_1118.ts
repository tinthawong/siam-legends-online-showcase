// ข่าว 5 รายการ 18 พ.ย. 2569 (แพ็ก announce_1118): บนสุดตามลำดับ · ภาพ/ไอคอนมีจริง · ปุ่มมีตัวฟัง · ไม่มีวันที่ค้าง · ตัวเลขตรงค่าจริง
import { existsSync, readFileSync } from "node:fs";
import ANN from "../shared/data/announcements.json";
import { ANN_EVENTS, bannerUrl, bodyHtml, firstPick, goOk, parseNotices, visibleNotices } from "../client/src/ui/announceModel";
import { REBIRTH_TIERS } from "../shared/rebirthConfig";
import { SMELT_BIA, SMELT_ORE } from "../shared/tplus";

let pass = 0, fail = 0;
const ok = (c: boolean, m: string, ...x: unknown[]) => { if (c) pass++; else { fail++; console.log("  ✗", m, ...x); } };
const list = parseNotices(ANN)!, vis = visibleNotices(list, () => true);
const IDS = ["loy_event", "loy_topup", "sys_rebirth", "dungeon_anodat", "sys_tplus"];
{ const i0 = list.findIndex((n) => n.id === IDS[0]); ok(i0 > 0 && list.slice(i0, i0 + 5).map((n) => n.id).join() === IDS.join(), "5 ข่าวตามลำดับแพ็ก (ต่อกัน ใต้ข่าวที่ใหม่กว่า)", list.slice(i0, i0 + 5).map((n) => n.id)); }
ok(firstPick(vis, new Set()) === list[0].id, "ข่าวแรกเปิดค้างตอนเข้าหน้า (ข่าวบนสุด)", firstPick(vis, new Set()));
ok(!vis.some((n) => n.id === "loy_teaser"), "ทีเซอร์ลอยกระทงซ่อนเมื่อข่าวกิจกรรมขึ้น");
const main = readFileSync("client/src/main.ts", "utf8");
for (const id of IDS) {
  const n = list.find((x) => x.id === id)!;
  const b = bannerUrl(n.banner);
  ok(!!b && existsSync(`client/public${b}`), `${id}: แบนเนอร์มีไฟล์`, b);
  const icons = [...n.body.matchAll(/\["([a-z0-9_]+)",/g)].map((m) => m[1]);
  ok(icons.length > 0 && icons.every((i) => existsSync(`client/public/ui/announce/icons/${i}.webp`)), `${id}: ไอคอนรางวัลมีจริง`, icons);
  ok(goOk(n) && ANN_EVENTS.has(n.go!.event), `${id}: ปุ่ม cta ใช้ได้`, n.go);
  ok(!/วันที่เปิด|—/.test(n.body + n.title), `${id}: ไม่มีวันที่ค้าง / ขีดยาว`);
  ok(!bodyHtml(n.body).includes("&lt;"), `${id}: แปลงเนื้อหาครบ ไม่มีแท็กหลุด`);
}
for (const ev of ["open-rebirth", "open-tsmith", "open-dungeon"]) ok(main.includes(`"${ev}"`), `${ev} มีตัวฟังใน main.ts`);
const by = (id: string) => list.find((x) => x.id === id)!.body;
ok(by("sys_rebirth").includes(REBIRTH_TIERS.map((t) => t.costLotus).join(" / ")) && !by("sys_rebirth").includes("บึงบัวมังกรทอง") && by("sys_rebirth").includes("ยายทิพย์"), "จุติ: ดอกบัว 1/3/5/8/12 · ไม่อ้างแมพที่ยังไม่มี · ชื่อ NPC ตรงเกม");
ok(by("sys_tplus").includes(`แร่รุ้ง ${SMELT_ORE} ก้อน + ${SMELT_BIA.toLocaleString("en-US")} เบี้ย`), "T+: ค่าหลอมตรงค่าจริง");
ok(by("dungeon_anodat").includes("250 / 265 / 280 / 310") && by("dungeon_anodat").includes("0.5% ถึง 3%"), "ดันอโนดาต: เลเวล/โอกาสกลีบตรงแพ็ก");
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
