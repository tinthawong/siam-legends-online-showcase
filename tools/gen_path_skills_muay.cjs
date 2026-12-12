// สร้าง shared/data/skills_path_muay.json (สกิลสายนักมวย 3 สาย · เฟส 1 = เลเวล 60–140 สายละ 10 ตัว)
// ไม่แก้ JSON ด้วยมือ: แก้ตารางในไฟล์นี้แล้วรัน node tools/gen_path_skills_muay.cjs · ตัวเลขเป็นค่าเสนอ (DRAFT รอผู้ใช้รีวิว) เช็กสมดุลด้วย tools/test_class_paths.ts
// สเปก docs/class-paths.md ข้อ 5
const fs = require("fs");
const lin = (a, b, n) => Array.from({ length: n }, (_, i) => Math.round(a + ((b - a) * i) / (n - 1)));
const lin1 = (a, b, n) => Array.from({ length: n }, (_, i) => Math.round((a + ((b - a) * i) / (n - 1)) * 10) / 10);
const eff = (stat, label, values, unit, prefix) => ({ stat, label, base: values[0], perLevel: Math.round(((values[values.length - 1] - values[0]) / Math.max(1, values.length - 1)) * 100) / 100, values, unit, ...(prefix ? { prefix } : {}) });

// กลุ่ม: core (ท่าหลัก 10 ระดับ · 2 แต้ม) · ult (ไม้ตาย 5 · 4) · alt (ทางเลือก 5 · 3) · buff (5 · 3) · pas (พาสซีฟ 5 · 2)
const GROUP = { core: { max: 10, cost: 2 }, ult: { max: 5, cost: 4 }, alt: { max: 5, cost: 3 }, buff: { max: 5, cost: 3 }, pas: { max: 5, cost: 2 } };

const PATHS = {
  muay_kacha: { tag: "คชสาร", skills: [
    { k: "a1", g: "core", req: 60, name: "งวงกระแทกภูผา", short: "หมัดหนักกระแทกเป้าหมายเดียว", sh: "single", sp: 40, cd: 8, range: 5, dmg: lin(650, 1100, 10) },
    { k: "a2", g: "core", req: 80, name: "งาช้างทะลวงเกราะ", short: "ทะลวงเกราะเป้าหมายเดียว ลด DEF ชั่วคราว", sh: "single", sp: 70, cd: 12, range: 5, dmg: lin(1000, 1700, 10), brk: lin(12, 24, 10), brkSec: lin(8, 12, 10), after: "a1" },
    { k: "a3", g: "core", req: 100, name: "ช้างเหยียบพื้นสะเทือน", short: "กระทืบหนักเดี่ยว ติดมึน", sh: "single", sp: 110, cd: 18, range: 5, dmg: lin(2000, 3300, 10), stun: lin(0.8, 1.8, 10), after: "a2" },
    { k: "u1", g: "ult", req: 140, name: "คชสารทลายโลก", short: "ไม้ตาย: ทุ่มพลังช้างสารใส่เป้าหมายเดียวหนักมาก", sh: "single", sp: 220, cd: 60, range: 5, dmg: lin(6500, 9000, 5), after: "a3", afterLv: 5 },
    { k: "t1", g: "alt", req: 70, name: "เหวี่ยงงวงกวาด", short: "เหวี่ยงรอบตัว ตีศัตรูรอบข้างเบา ๆ", sh: "aoe_self", sp: 50, cd: 12, radius: 2, maxT: 5, dmg: lin(300, 520, 5), after: "a1" },
    { k: "t2", g: "alt", req: 110, name: "ศิลาถล่มคชสาร", short: "ทุบพื้นแรงสะเทือนวงรอบเป้าหมาย", sh: "aoe_target", sp: 90, cd: 15, range: 5, radius: 3, maxT: 5, dmg: lin(380, 700, 5), after: "a2" },
    { k: "b1", g: "buff", req: 120, name: "ร่างคชสารพิโรธ", short: "บัฟตัวเอง: ATK สูงขึ้นมาก แลกกับป้องกันลด", sh: "buff", sp: 60, cd: 45, target: "self", dur: lin(20, 28, 5), mods: [["atkPct", "ATK", lin(18, 28, 5), "+"], ["defPct", "DEF", [-6, -6, -6, -6, -6], ""]], after: "a1" },
    { k: "p1", g: "pas", req: 60, name: "กำลังคชสาร", short: "พาสซีฟประจำสาย: ATK เพิ่ม และแปลง VIT เป็น ATK", mods: [["atkPct", "ATK", lin(2, 10, 5), "+"]], keystone: true },
    { k: "p2", g: "pas", req: 90, name: "หนังช้างสาร", short: "พาสซีฟ: HP สูงสุดเพิ่ม", mods: [["maxHpPct", "HP สูงสุด", lin(3, 15, 5), "+"]], after: "p1" },
    { k: "p3", g: "pas", req: 130, name: "หมัดหนักแน่น", short: "พาสซีฟ: ATK เพิ่ม", mods: [["atkPct", "ATK", lin(2, 10, 5), "+"]], after: "p2" },
  ] },
  muay_tiger: { tag: "พยัคฆ์", skills: [
    { k: "a1", g: "core", req: 60, name: "กรงเล็บพยัคฆ์", short: "ชุดฟันสั้นรัวศัตรูรอบตัว", sh: "aoe_self", sp: 55, cd: 10, radius: 2, maxT: 6, dmg: lin(260, 520, 10) },
    { k: "a2", g: "core", req: 80, name: "กระโจนข้ามฟ้า", short: "พุ่งทะลุแถวศัตรูเป็นเส้น", sh: "line", sp: 80, cd: 13, range: 5, maxT: 6, dmg: lin(420, 800, 10), after: "a1" },
    { k: "a3", g: "core", req: 100, name: "พายุเข่าพยัคฆ์", short: "วนกวาดเข่ารอบตัวทุกทิศ", sh: "aoe_self", sp: 120, cd: 16, radius: 3, maxT: 6, dmg: lin(480, 900, 10), after: "a2" },
    { k: "u1", g: "ult", req: 140, name: "พยัคฆ์หมื่นกรงเล็บ", short: "ไม้ตาย: ฉีกทุกตัวรอบตัวด้วยกรงเล็บนับไม่ถ้วน", sh: "aoe_self", sp: 260, cd: 60, radius: 4, maxT: 8, dmg: lin(2600, 3600, 5), after: "a3", afterLv: 5 },
    { k: "t1", g: "alt", req: 70, name: "ตะปบฉีกเดี่ยว", short: "ตะปบเป้าหมายเดียวรวดเร็ว", sh: "single", sp: 40, cd: 8, range: 5, dmg: lin(340, 560, 5), after: "a1" },
    { k: "t2", g: "alt", req: 110, name: "คำรามพยัคฆ์", short: "คำรามสะเทือนรอบตัว ศัตรูมึนชะงัก", sh: "aoe_self", sp: 85, cd: 18, radius: 3, maxT: 5, dmg: lin(200, 360, 5), stun: lin(0.6, 1.4, 5), after: "a2" },
    { k: "b1", g: "buff", req: 120, name: "ร่างพยัคฆ์คลั่ง", short: "บัฟตัวเอง: ความเร็วโจมตีสูงขึ้นมาก แลกกับป้องกันลด", sh: "buff", sp: 70, cd: 50, target: "self", dur: lin(20, 28, 5), mods: [["aspdPct", "ความเร็วโจมตี", lin(14, 24, 5), "+"], ["defPct", "DEF", [-8, -8, -8, -8, -8], ""]], after: "a1" },
    { k: "p1", g: "pas", req: 60, name: "สายตาพยัคฆ์", short: "พาสซีฟประจำสาย: ATK เพิ่ม และแปลง AGI เป็น ATK", mods: [["atkPct", "ATK", lin(2, 10, 5), "+"]], keystone: true },
    { k: "p2", g: "pas", req: 90, name: "เล็บคม", short: "พาสซีฟ: โอกาสคริเพิ่ม", mods: [["critPct", "คริ", lin(2, 10, 5), "+"]], after: "p1" },
    { k: "p3", g: "pas", req: 130, name: "ฝีเท้าพยัคฆ์", short: "พาสซีฟ: ความเร็วโจมตีเพิ่ม", mods: [["aspdPct", "ความเร็วโจมตี", lin(2, 8, 5), "+"]], after: "p2" },
  ] },
  muay_chi: { tag: "ลมปราณ", skills: [
    { k: "a1", g: "core", req: 60, name: "ฝ่ามือสะท้านปราณ", short: "ฝ่ามือปราณใส่เป้าหมาย ชะลอการเคลื่อนไหว", sh: "single", sp: 45, cd: 8, range: 5, dmg: lin(500, 850, 10), slow: lin(15, 25, 10), slowSec: lin(4, 6, 10) },
    { k: "a2", g: "core", req: 80, name: "คลื่นปราณกระแทกกลับ", short: "คลื่นปราณรอบตัว ศัตรูโดนชะลอ", sh: "aoe_self", sp: 85, cd: 13, radius: 3, maxT: 5, dmg: lin(380, 700, 10), slow: lin(15, 30, 10), slowSec: lin(4, 6, 10), after: "a1" },
    { k: "a3", g: "core", req: 100, name: "ตรึงปราณชีพจร", short: "กดจุดตรึงเป้าหมายเดียว ติดมึนยาว", sh: "single", sp: 110, cd: 16, range: 5, dmg: lin(600, 1000, 10), stun: lin(1.2, 2.2, 10), after: "a2" },
    { k: "u1", g: "ult", req: 140, name: "ฝ่ามือมหาปราณ", short: "ไม้ตาย: ปราณระเบิดวงกว้าง ศัตรูมึนและชะลอ", sh: "aoe_target", sp: 250, cd: 60, range: 5, radius: 4, maxT: 8, dmg: lin(2200, 3100, 5), stun: lin(1.0, 1.8, 5), after: "a3", afterLv: 5 },
    { k: "t1", g: "alt", req: 70, name: "ปราณฟื้นกาย", short: "ฝ่ามือดูดปราณเป้าหมายเดียว ฟื้นเลือดตัวเอง", sh: "single", sp: 45, cd: 10, range: 5, dmg: lin(300, 480, 5), steal: lin(6, 12, 5), after: "a1" },
    { k: "t2", g: "alt", req: 110, name: "สะกดปราณศัตรู", short: "กดปราณศัตรูในวง ลดเกราะและชะลอ", sh: "aoe_target", sp: 85, cd: 18, range: 5, radius: 3, maxT: 5, dmg: lin(200, 360, 5), brk: lin(12, 24, 5), brkSec: lin(8, 12, 5), slow: lin(20, 35, 5), slowSec: [6, 6, 6, 6, 6], after: "a2" },
    { k: "b1", g: "buff", req: 120, name: "สมาธิปราณสมบูรณ์", short: "บัฟตัวเอง: ป้องกันสูงขึ้น SP สูงสุดเพิ่ม", sh: "buff", sp: 60, cd: 50, target: "self", dur: lin(25, 35, 5), mods: [["defPct", "DEF", lin(8, 14, 5), "+"], ["maxSpPct", "SP สูงสุด", lin(8, 16, 5), "+"]], after: "a1" },
    { k: "p1", g: "pas", req: 60, name: "ลมปราณหมุนเวียน", short: "พาสซีฟประจำสาย: ดูดเลือดจากดาเมจสกิล และแปลง INT เป็นการฟื้นตัว", pathStat: [["lifestealPct", "ดูดเลือด", lin(1, 3, 5), "+"]], keystone: true },
    { k: "p2", g: "pas", req: 90, name: "กายาปราณ", short: "พาสซีฟ: HP สูงสุดเพิ่ม", mods: [["maxHpPct", "HP สูงสุด", lin(3, 15, 5), "+"]], after: "p1" },
    { k: "p3", g: "pas", req: 130, name: "จิตนิ่งปราณแน่น", short: "พาสซีฟ: ลดคูลดาวน์สกิลทุกท่า", pathStat: [["cdrPct", "ลดคูลดาวน์", lin(1, 5, 5), "+"]], after: "p2" },
  ] },
};

// ตัวคูณปรับสมดุลดาเมจต่อสาย/ต่อท่า (ปรับที่นี่ แล้วเช็กด้วย tools/test_class_paths.ts)
const PATH_MUL = { muay_kacha: 1, muay_tiger: 1.75, muay_chi: 0.85 };
const SKILL_MUL = {};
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
      id, slot: `s_${pid}_${s.k}`, tier: 4, kind, class: "muay", path: pid, implemented: true,
      name: s.name, iconId: `icon_path_${id}`, short: s.short, desc: s.short,
      maxLevel: G.max, reqLevel: s.req, costPerLevel: G.cost,
      ...(s.sp !== undefined ? { sp: s.sp } : {}), ...(s.cd !== undefined ? { cooldownSec: s.cd } : {}),
      ...(s.dur && kind === "active" ? { durationSec: s.dur } : {}), ...(s.dur && kind === "buff" ? { durationSec: s.dur[0] } : {}),
      target,
      ...(s.range ? { range: s.range } : {}), ...(s.radius ? { radius: s.radius } : {}), ...(s.hits ? { hits: s.hits } : {}), ...(s.maxT ? { maxTargets: s.maxT } : {}),
      ...(kind === "active" ? { basis: "atk", shape: s.sh } : {}), ...(s.el ? { element: s.el } : {}),
      ...(s.after ? { requires: [{ skill: `${pid}_${s.after}`, level: s.afterLv ?? 3 }] } : {}),
      ...(s.keystone ? { keystone: true } : {}),
      notes: ["DRAFT รอผู้ใช้รีวิว (ตัวเลข/ชื่อ/ไอคอนชั่วคราว) · สายนักมวย", `สาย${P.tag} · ท่าอื่นของสาย (เลเวล 150–210) ทยอยเพิ่มทีหลัง`],
      effects,
    };
    out.push(d);
  }
}
fs.writeFileSync("shared/data/skills_path_muay.json", JSON.stringify(out, null, 1) + "\n");
console.log("เขียน shared/data/skills_path_muay.json", out.length, "สกิล · แต้มต่อสาย:", Object.keys(PATHS).map((p) => `${p}=${out.filter((d) => d.path === p).reduce((a, d) => a + d.costPerLevel * d.maxLevel, 0)}`).join(" "));
