// สร้างข่าวอัปเดตล่าสุดสำหรับหน้าเว็บเกม (client/public/landing.html) จาก shared/data/announcements.json
// ใช้: node tools/build_landing_news.mjs → client/public/landing/news.json (6 รายการล่าสุด: หัวข้อ วันที่ แท็ก และ 3 บรรทัดแรกของเนื้อหา)
import { readFileSync, writeFileSync } from "node:fs";
const A = JSON.parse(readFileSync("shared/data/announcements.json", "utf8"));
const clean = (s) => s.replace(/^[-#]\s*/, "").replace(/\*\*/g, "").trim();
const items = A.items.slice(0, 6).map((x) => ({
  id: x.id, title: x.title, date: x.date, tag: x.tag,
  lines: String(x.body ?? "").split("\n").filter((l) => /^- /.test(l) && !/F5/.test(l)).slice(0, 3).map(clean),
}));
writeFileSync("client/public/landing/news.json", JSON.stringify({ items }, null, 1) + "\n");
console.log("ข่าว", items.length, "รายการ");
