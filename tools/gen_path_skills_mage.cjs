// สร้าง shared/data/skills_path_mage.json (สกิลสายฤาษี 3 สาย · เฟส 1 = เลเวล 60–140 สายละ 10 ตัว)
// ไม่แก้ JSON ด้วยมือ: แก้ตารางในไฟล์นี้แล้วรัน node tools/gen_path_skills_mage.cjs · ตัวเลขเป็นค่าเสนอ (DRAFT รอผู้ใช้รีวิว) เช็กสมดุลด้วย tools/test_class_paths.ts
// สเปก docs/class-paths.md ข้อ 5
const fs = require("fs");
const lin = (a, b, n) => Array.from({ length: n }, (_, i) => Math.round(a + ((b - a) * i) / (n - 1)));
const lin1 = (a, b, n) => Array.from({ length: n }, (_, i) => Math.round((a + ((b - a) * i) / (n - 1)) * 10) / 10);
const eff = (stat, label, values, unit, prefix) => ({ stat, label, base: values[0], perLevel: Math.round(((values[values.length - 1] - values[0]) / Math.max(1, values.length - 1)) * 100) / 100, values, unit, ...(prefix ? { prefix } : {}) });

// กลุ่ม: core (ท่าหลัก 10 ระดับ · 2 แต้ม) · ult (ไม้ตาย 5 · 4) · alt (ทางเลือก 5 · 3) · buff (5 · 3) · pas (พาสซีฟ 5 · 2)
const GROUP = { core: { max: 10, cost: 2 }, ult: { max: 5, cost: 4 }, alt: { max: 5, cost: 3 }, buff: { max: 5, cost: 3 }, pas: { max: 5, cost: 2 } };

const PATHS = {
  mage_arch: { tag: "จอมเวท", skills: [
    { k: "a1", g: "core", req: 60, name: "ลูกแก้วสุริยันจันทรา", short: "ยิงลูกแก้วเวทหนักใส่เป้าหมายเดียว", sh: "single", sp: 56, cd: 9, range: 7, dmg: lin(650, 1100, 10) },
    { k: "a2", g: "core", req: 80, name: "สายฟ้าพิโรธ", short: "ฟ้าผ่าเป้าหมายเดียว ติดมึนสั้น", sh: "single", sp: 96, cd: 15, range: 7, dmg: lin(1050, 1750, 10), stun: lin1(0.6, 1.5, 10), after: "a1" },
    { k: "a3", g: "core", req: 100, name: "ดาบเวทแยกฟ้า", short: "ชาร์จเวทแล้วฟันแยกฟ้า ดาเมจเดี่ยวสูง", sh: "single", sp: 150, cd: 20, range: 7, dmg: lin(2000, 3300, 10), after: "a2" },
    { k: "u1", g: "ult", req: 140, name: "มหาอัสนีบาต", short: "ไม้ตาย: อสนีบาตลงเป้าหมายเดียวหนักมาก", sh: "single", sp: 280, cd: 60, range: 7, dmg: lin(6500, 9000, 5), after: "a3", afterLv: 5 },
    { k: "t1", g: "alt", req: 70, name: "เวทผนึกเป้า", short: "ผนึกเวทใส่เป้าหมาย ชะลอการเคลื่อนไหว", sh: "single", sp: 40, cd: 12, range: 7, dmg: lin(350, 550, 5), slow: lin(25, 45, 5), slowSec: lin(6, 10, 5), after: "a1" },
    { k: "t2", g: "alt", req: 110, name: "วงเวทกวาดฟ้า", short: "วงเวทรอบเป้าหมาย กวาดศัตรูหลายตัวเบา ๆ", sh: "aoe_target", sp: 90, cd: 14, range: 7, radius: 3, maxT: 5, dmg: lin(380, 700, 5), after: "a2" },
    { k: "b1", g: "buff", req: 120, name: "สมาธิเวทสูงสุด", short: "บัฟตัวเอง: MATK สูงขึ้นมาก แลกกับป้องกันลด", sh: "buff", sp: 60, cd: 45, target: "self", dur: lin(20, 28, 5), mods: [["matkPct", "MATK", lin(18, 28, 5), "+"], ["defPct", "DEF", [-6, -6, -6, -6, -6], ""]], after: "a1" },
    { k: "p1", g: "pas", req: 60, name: "ปัญญาจอมเวท", short: "พาสซีฟประจำสาย: MATK เพิ่ม และแปลง DEX เป็น MATK", mods: [["matkPct", "MATK", lin(2, 10, 5), "+"]], keystone: true },
    { k: "p2", g: "pas", req: 90, name: "สมาธิลึกซึ้ง", short: "พาสซีฟ: SP สูงสุดเพิ่ม", mods: [["maxSpPct", "SP สูงสุด", lin(3, 15, 5), "+"]], after: "p1" },
    { k: "p3", g: "pas", req: 130, name: "เวทเฉียบคม", short: "พาสซีฟ: ลดคูลดาวน์สกิลทุกท่า", pathStat: [["cdrPct", "ลดคูลดาวน์", lin(1, 5, 5), "+"]], after: "p2" },
  ] },
  mage_dark: { tag: "มนตร์ดำ", skills: [
    { k: "a1", g: "core", req: 60, name: "หมอกพิษมรณะ", short: "วงหมอกพิษที่พื้น ดาเมจต่อเนื่องกว้าง ติดกลุ่ม", sh: "aoe_target", sp: 70, cd: 14, range: 7, radius: 3, maxT: 6, dmg: lin(360, 760, 10) },   // 4 tick ตามเฟรมเอฟเฟกต์หมอก (SKILL_HIT_PLAN) · ดาเมจรวมต่อการใช้
    { k: "a2", g: "core", req: 80, name: "คำสาปทุกข์ทรมาน", short: "สาปศัตรูในวง ดาเมจและพิษต่อเนื่อง", sh: "aoe_target", sp: 80, cd: 12, range: 7, radius: 3, maxT: 6, dmg: lin(260, 520, 10), poison: lin(18, 36, 10), poisonSec: lin(8, 12, 10), after: "a1" },
    { k: "a3", g: "core", req: 100, name: "วิญญาณหิวกระหาย", short: "วิญญาณไล่กัดศัตรูหลายตัว ดูดเลือดคืนผู้ร่าย", sh: "aoe_target", sp: 120, cd: 16, range: 7, radius: 4, maxT: 6, dmg: lin(480, 900, 10), steal: lin(8, 15, 10), after: "a2" },
    { k: "u1", g: "ult", req: 140, name: "พิธีสังเวยวิญญาณ", short: "ไม้ตาย: พิธีกวาดทุกตัวรอบตัวผู้ร่าย", sh: "aoe_self", sp: 260, cd: 60, radius: 5, maxT: 8, dmg: lin(2600, 3600, 5), after: "a3", afterLv: 5 },
    { k: "t1", g: "alt", req: 70, name: "เวทกลืนกิน", short: "เวทดูดชีวิตเป้าหมายเดียว ฟื้นเลือดตัวเอง", sh: "single", sp: 45, cd: 10, range: 7, dmg: lin(300, 480, 5), steal: lin(25, 40, 5), after: "a1" },
    { k: "t2", g: "alt", req: 110, name: "ตรึงวิญญาณ", short: "ตรึงศัตรูในวง ลดเกราะและชะลอ", sh: "aoe_target", sp: 85, cd: 18, range: 7, radius: 3, maxT: 5, dmg: lin(200, 360, 5), brk: lin(12, 24, 5), brkSec: lin(8, 12, 5), slow: lin(20, 35, 5), slowSec: [6, 6, 6, 6, 6], after: "a2" },
    { k: "b1", g: "buff", req: 120, name: "พิธีกรรมต้องห้าม", short: "บัฟตัวเอง: MATK สูงขึ้น แลกกับ HP สูงสุดลด", sh: "buff", sp: 70, cd: 50, target: "self", dur: lin(20, 28, 5), mods: [["matkPct", "MATK", lin(14, 22, 5), "+"], ["maxHpPct", "HP สูงสุด", [-10, -10, -10, -10, -10], ""]], after: "a1" },
    { k: "p1", g: "pas", req: 60, name: "พลังต้องห้าม", short: "พาสซีฟประจำสาย: พิษแรงขึ้น และแปลง LUK เป็นพลังพิษ", pathStat: [["dotPct", "พิษ/ดาเมจต่อเนื่อง", lin(4, 20, 5), "+"]], keystone: true },
    { k: "p2", g: "pas", req: 90, name: "ดูดซับวิญญาณ", short: "พาสซีฟ: ดูดเลือดจากดาเมจสกิล", pathStat: [["lifestealPct", "ดูดเลือด", lin(1, 5, 5), "+"]], after: "p1" },
    { k: "p3", g: "pas", req: 130, name: "คำสาปแน่นหนา", short: "พาสซีฟ: MATK เพิ่ม", mods: [["matkPct", "MATK", lin(2, 10, 5), "+"]], after: "p2" },
  ] },
  mage_elem: { tag: "ผู้ควบคุมธาตุ", skills: [
    { k: "a1", g: "core", req: 60, name: "เปลวผนึกธาตุ", short: "เปลวไฟธาตุไฟใส่เป้าหมาย ติดผลธาตุ", sh: "single", sp: 54, cd: 8, range: 7, el: "fire", dmg: lin(500, 850, 10) },
    { k: "a2", g: "core", req: 80, name: "คลื่นธาตุประสาน", short: "คลื่นธาตุน้ำรอบเป้าหมาย ประสานผลธาตุ", sh: "aoe_target", sp: 90, cd: 13, range: 7, radius: 3, maxT: 5, el: "water", dmg: lin(420, 750, 10), after: "a1" },
    { k: "a3", g: "core", req: 100, name: "เกลียวลมธาตุ", short: "เกลียวลมธาตุลมพุ่งทะลุเป็นเส้น", sh: "line", sp: 120, cd: 16, range: 7, maxT: 6, el: "wind", dmg: lin(600, 1000, 10), after: "a2" },
    { k: "u1", g: "ult", req: 140, name: "มหาปฐมธาตุ", short: "ไม้ตาย: ธาตุดินถล่มกว้าง ดาเมจตามธาตุที่ศัตรูแพ้", sh: "aoe_target", sp: 270, cd: 60, range: 7, radius: 5, maxT: 8, el: "earth", dmg: lin(2400, 3300, 5), after: "a3", afterLv: 5 },
    { k: "t1", g: "alt", req: 70, name: "วงเวทหน่วงธาตุ", short: "วงธาตุน้ำหน่วงศัตรูในวง ชะลอ", sh: "aoe_target", sp: 60, cd: 14, range: 7, radius: 3, maxT: 5, el: "water", dmg: lin(200, 340, 5), slow: lin(30, 50, 5), slowSec: lin(6, 10, 5), after: "a1" },
    { k: "t2", g: "alt", req: 110, name: "ผนึกธาตุแสง", short: "ธาตุแสงเป้าหมายเดียว ชนะศัตรูธาตุมืด", sh: "single", sp: 70, cd: 12, range: 7, el: "light", dmg: lin(500, 850, 5), after: "a2" },
    { k: "b1", g: "buff", req: 120, name: "จิตผู้ควบคุมธาตุ", short: "บัฟปาร์ตี้: MATK และ SP สูงสุดเพิ่ม", sh: "buff", sp: 70, cd: 50, target: "party", radius: 6, dur: lin(25, 35, 5), mods: [["matkPct", "MATK", lin(10, 18, 5), "+"], ["maxSpPct", "SP สูงสุด", lin(8, 16, 5), "+"]], after: "a1" },
    { k: "p1", g: "pas", req: 60, name: "หัวใจธาตุ", short: "พาสซีฟประจำสาย: ดาเมจธาตุตรงข้ามแรงขึ้น และแปลง AGI เป็นพลังธาตุ", pathStat: [["elemPct", "ดาเมจธาตุที่ศัตรูแพ้", lin(2, 10, 5), "+"]], keystone: true },
    { k: "p2", g: "pas", req: 90, name: "กายาธาตุ", short: "พาสซีฟ: HP สูงสุดเพิ่ม", mods: [["maxHpPct", "HP สูงสุด", lin(2, 10, 5), "+"]], after: "p1" },
    { k: "p3", g: "pas", req: 130, name: "ธาตุประสานพลัง", short: "พาสซีฟ: MATK เพิ่ม", mods: [["matkPct", "MATK", lin(2, 10, 5), "+"]], after: "p2" },
  ] },
};

// ตัวคูณปรับสมดุลดาเมจต่อสาย/ต่อท่า (ปรับที่นี่ แล้วเช็กด้วย tools/test_class_paths.ts)
const PATH_MUL = { mage_arch: 1.14, mage_dark: 1, mage_elem: 1.12 };
const SKILL_MUL = { mage_dark_a1: 0.72, mage_dark_a2: 0.88, mage_dark_a3: 0.88, mage_dark_u1: 0.75, mage_dark_t1: 1.7, mage_dark_t2: 0.85 };
const out = [];
for (const [pid, P] of Object.entries(PATHS)) {
  for (const s of P.skills) {
    const G = GROUP[s.g], id = `${pid}_${s.k}`;
    const kind = s.g === "pas" ? "passive" : s.g === "buff" ? "buff" : "active";
    const effects = [];
    const mul = (PATH_MUL[pid] ?? 1) * (SKILL_MUL[id] ?? 1);
    if (s.dmg) effects.push(eff("damagePct", s.sh === "zone" ? "ดาเมจ/ครั้ง" : "ดาเมจ", s.dmg.map((v) => Math.round(v * mul)), "%"));
    if (s.stun) effects.push(eff("stunSec", "มึน", s.stun, " วิ"));
    if (s.slow) { effects.push(eff("slowPct", "ชะลอ", s.slow, "%")); effects.push(eff("slowSec", "ชะลอนาน", s.slowSec, " วิ")); }
    if (s.poison) { effects.push(eff("poisonPct", "พิษ (ของพลังโจมตี/วิ)", s.poison, "%")); effects.push(eff("poisonSec", "พิษนาน", s.poisonSec, " วิ")); }
    if (s.brk) { effects.push(eff("breakPct", "ลดเกราะ", s.brk, "%")); effects.push(eff("breakSec", "ลดเกราะนาน", s.brkSec, " วิ")); }
    if (s.steal) effects.push(eff("lifestealPct", "ดูดเลือด (ของดาเมจ)", s.steal, "%"));
    if (s.dur && kind === "buff") effects.push(eff("durationSec", "ระยะเวลา", s.dur, " วิ"));
    for (const [stat, label, values, prefix] of s.mods ?? []) effects.push(eff(stat, label, values, "%", prefix));
    for (const [stat, label, values, prefix] of s.pathStat ?? []) effects.push(eff(stat, label, values, "%", prefix));
    const target = kind === "passive" || s.target === "self" ? "self" : s.target === "party" ? "party" : (s.sh === "aoe_self" || s.sh === "aoe_target" || s.sh === "zone") ? "area" : s.sh === "line" ? "line" : "mob";
    const d = {
      id, slot: `s_${pid}_${s.k}`, tier: 4, kind, class: "mage", path: pid, implemented: true,
      name: s.name, iconId: `icon_path_${id}`, short: s.short, desc: s.short,
      maxLevel: G.max, reqLevel: s.req, costPerLevel: G.cost,
      ...(s.sp !== undefined ? { sp: s.sp } : {}), ...(s.cd !== undefined ? { cooldownSec: s.cd } : {}),
      ...(s.dur && kind === "active" ? { durationSec: s.dur } : {}), ...(s.dur && kind === "buff" ? { durationSec: s.dur[0] } : {}),
      target,
      ...(s.range ? { range: s.range } : {}), ...(s.radius ? { radius: s.radius } : {}), ...(s.hits ? { hits: s.hits } : {}), ...(s.maxT ? { maxTargets: s.maxT } : {}),
      ...(kind === "active" ? { basis: "matk", shape: s.sh } : {}), ...(s.el ? { element: s.el } : {}),
      ...(s.after ? { requires: [{ skill: `${pid}_${s.after}`, level: s.afterLv ?? 3 }] } : {}),
      ...(s.keystone ? { keystone: true } : {}),
      notes: ["DRAFT รอผู้ใช้รีวิว (ตัวเลข/ชื่อ/ไอคอนชั่วคราว) · เฟส 1 สายฤาษี", `สาย${P.tag} · ท่าอื่นของสาย (เลเวล 150–210) ทยอยเพิ่มทีหลัง`],
      effects,
    };
    out.push(d);
  }
}
fs.writeFileSync("shared/data/skills_path_mage.json", JSON.stringify(out, null, 1) + "\n");
console.log("เขียน shared/data/skills_path_mage.json", out.length, "สกิล · แต้มต่อสาย:", Object.keys(PATHS).map((p) => `${p}=${out.filter((d) => d.path === p).reduce((a, d) => a + d.costPerLevel * d.maxLevel, 0)}`).join(" "));
