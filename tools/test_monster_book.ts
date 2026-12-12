import "../shared/tower";   // เหมือนในเกม: หอคอยเติมร่างมอนชื่อเดียวกัน (เลือด ×2) ลง MOBS
import { MOBS } from "../shared/game";
import MONSTERS from "../shared/data/monsters.json";
import { buildMonsterBook, fmtChance } from "../shared/monsterBook";
const b = buildMonsterBook();
let bad = 0; const ok = (n: string, c: boolean) => { console.log((c ? "PASS " : "FAIL ") + n); if (!c) bad++; };
ok("มีแมพในสมุด", b.length >= 1);
ok("มอนทุกตัวมีชื่อ/เลเวล/HP", b.every((g) => g.mobs.every((m) => m.name && m.level > 0 && m.hp > 0)));
ok("เปอร์เซ็นต์ดรอป 0–100", b.every((g) => g.mobs.every((m) => m.drops.every((d) => d.chance >= 0 && d.chance <= 100))));
ok("มอนทุกตัวมีของดรอปอย่างน้อย 1 อย่าง (วัตถุดิบ)", b.every((g) => g.mobs.every((m) => m.drops.length > 0)));
{ const all = b.flatMap((g) => g.mobs), sw = all.find((m) => m.name === "เงามืด");
  ok("ค่ามอนในแมพ ไม่ใช่ร่างหอคอย (เงามืด HP = MOBS.shadow_wisp)", sw?.hp === MOBS.shadow_wisp.maxHp && sw?.level === 200);
  ok("มอนใน monsters.json อยู่ในสมุดครบ (รวมบอสที่ชื่อในเกมเติมวงเล็บ)", all.length === MONSTERS.length); }
ok("fmtChance", fmtChance(100) === "100%" && fmtChance(2.5) === "2.5%" && fmtChance(0.25) === "0.25%");
ok("fmtChance โอกาสเล็กมาก (T+)", fmtChance(0.002) === "0.002%" && fmtChance(0.0005) === "0.0005%" && fmtChance(0.0001) === "0.0001%" && fmtChance(0.0015) === "0.0015%");
{ // ดรอป T+ แมพสวรรค์ แสดงในสมุดทุกตัว (รวมบอส) ของแมพนั้น
  const tp = (name: string) => b.find((g) => g.map === name)?.mobs.map((m) => m.drops.filter((d) => d.label.startsWith("อุปกรณ์ T") && d.label.includes("+")).map((d) => `${d.label}=${fmtChance(d.chance)}`).join(",")) ?? [];
  const vs = tp("พายุฟ้าม่วง"), sk = tp("สวนซากุระทิพย์"), bl = tp("ป่าไผ่สิงห์หิน");
  ok("T+ ในสมุด: h8 ทุกตัวมี T2+/T3+/T4+ ส้ม 0.0001%", vs.length === 6 && vs.every((x) => x.includes("T2+ (ฟ้า)=0.002%") && x.includes("T3+ (ม่วง)=0.0005%") && x.includes("T4+ (ส้ม)=0.0001%")));
  ok("T+ ในสมุด: ซากุระไม่มี", sk.length > 0 && sk.every((x) => x === ""));
  void bl;
}
console.log(b.map((g) => `${g.map}:${g.mobs.length}`).join(" "));
console.log(`ผ่าน/ตก: ${bad === 0 ? "ผ่านหมด" : bad + " ตก"}`);
process.exit(bad ? 1 : 0);
