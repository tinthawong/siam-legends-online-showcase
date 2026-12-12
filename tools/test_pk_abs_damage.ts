// ดาเมจ PK แบบตัวเลขจริง (ผู้ใช้สั่ง 2026-12-12: ผู้เล่นแจ้ง "ยิ่งทำเลือดเยอะยิ่งโดนตีแรง เลือด/ป้องกันไม่มีผล")
// รัน: node tools/run_ts.mjs tools/test_pk_abs_damage.ts
import { pkCurve, pkPlayerCurve, pkRefHp, PK_DMG_ABS_ENABLED, PK_NORMAL_CAP_PCT, PK_SKILL_CAP_PCT } from "../shared/channelConfig";

let pass = 0, fail = 0;
const ok = (c: unknown, name: string, extra?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", name, extra === undefined ? "" : JSON.stringify(extra)); } };

ok(PK_DMG_ABS_ENABLED, "สวิตช์เปิด");
// เลือดอ้างอิงเพิ่มตามเลเวล ไม่สะดุด
let prev = 0; for (let l = 1; l <= 400; l++) { const r = pkRefHp(l); if (r < prev) { ok(false, "ref ลดลงที่ Lv" + l); break; } prev = r; }
ok(pkRefHp(250) === 45000 && pkRefHp(400) === 220000 && pkRefHp(999) === 220000 && pkRefHp(0) === 1500, "จุดอ้างอิง", [pkRefHp(250), pkRefHp(400)]);

// เลือดเท่าค่าอ้างอิง = เท่าสูตรเดิม
for (const [raw, skill] of [[3000, false], [12000, false], [40000, true], [150000, true]] as const) {
  const ref = pkRefHp(250);
  ok(Math.abs(pkPlayerCurve(raw, ref, 250, skill) - pkCurve(raw, ref, skill)) <= 1, `เลือด = ref ได้เท่าเดิม raw ${raw}`, [pkPlayerCurve(raw, ref, 250, skill), pkCurve(raw, ref, skill)]);
}
// เลือดมากขึ้น ดาเมจไม่เพิ่ม (ใต้เพดาน) → ทนนานขึ้นตามเลือด
{
  const a = pkPlayerCurve(12000, 45000, 250, false), b = pkPlayerCurve(12000, 90000, 250, false), c = pkPlayerCurve(12000, 180000, 250, false);
  ok(a === b && b === c, "เลือด 45k/90k/180k โดนเท่ากัน", [a, b, c]);
  ok(pkCurve(12000, 180000, false) > pkCurve(12000, 45000, false), "(สูตรเดิมเลือดเยอะโดนแรงกว่า = บัคที่แก้)");
}
// เพดานยังเป็น % ของเลือดจริง (เลือดน้อยไม่ตายทีเดียว)
{
  const hp = 20000, d = pkPlayerCurve(900000, hp, 250, true);
  ok(d === Math.round(hp * PK_SKILL_CAP_PCT / 100), "สกิลแรงมาก เลือดน้อย = ชนเพดาน 35%", d);
  ok(pkPlayerCurve(900000, hp, 250, false) === Math.round(hp * PK_NORMAL_CAP_PCT / 100), "ตีธรรมดาชนเพดาน 15%");
  ok(pkPlayerCurve(900000, hp, 250, true, 0.8) === Math.round(hp * PK_SKILL_CAP_PCT * 0.8 / 100), "capMul ยังใช้ได้ (ฤๅษี)");
}
// ตีเบามากได้ไม่เกินดาเมจจริง
ok(pkPlayerCurve(5, 45000, 250, false) <= 5, "ตีเบาไม่เกินดาเมจจริง");
ok(pkPlayerCurve(0, 45000, 250, false) === 0, "0 = 0");

// ตารางเทียบ (ยังไม่หัก DEF)
const fmt = (n: number) => n.toLocaleString("en-US");
console.log("\nเทียบก่อน/หลัง (ยังไม่หัก DEF) · ATK × ตัวคูณสกิล × 30% = raw");
for (const [lv, atk] of [[250, 50000], [400, 150000]] as const) {
  for (const [lab, pow, skill] of [["ตีธรรมดา", 1, false], ["สกิล ×800%", 8, true]] as const) {
    const raw = atk * pow * 0.3, ref = pkRefHp(lv);
    const row = [0.5, 1, 2, 4].map((k) => { const hp = Math.round(ref * k), o = pkCurve(raw, hp, skill), n = pkPlayerCurve(raw, hp, lv, skill); return `HP ${fmt(hp)}: ${fmt(o)}→${fmt(n)} (ตาย ${Math.ceil(hp / o)}→${Math.ceil(hp / n)} ที)`; });
    console.log(`Lv${lv} ATK ${fmt(atk)} ${lab}: ` + row.join(" | "));
  }
}
console.log(`\nPK ดาเมจตัวเลขจริง: ผ่าน ${pass} ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
