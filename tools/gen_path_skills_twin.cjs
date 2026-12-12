// สร้าง shared/data/skills_path_twin.json (สกิลสายดาบคู่ 3 สาย · เฟส 1 = เลเวล 60–140 สายละ 10 ตัว)
// ไม่แก้ JSON ด้วยมือ: แก้ตารางในไฟล์นี้แล้วรัน node tools/gen_path_skills_twin.cjs · ตัวเลขเป็นค่าเสนอ (DRAFT รอผู้ใช้รีวิว) เช็กสมดุลด้วย tools/test_class_paths.ts
// สเปก docs/class-paths.md ข้อ 5
const fs = require("fs");
const lin = (a, b, n) => Array.from({ length: n }, (_, i) => Math.round(a + ((b - a) * i) / (n - 1)));
const lin1 = (a, b, n) => Array.from({ length: n }, (_, i) => Math.round((a + ((b - a) * i) / (n - 1)) * 10) / 10);
const eff = (stat, label, values, unit, prefix) => ({ stat, label, base: values[0], perLevel: Math.round(((values[values.length - 1] - values[0]) / Math.max(1, values.length - 1)) * 100) / 100, values, unit, ...(prefix ? { prefix } : {}) });

// กลุ่ม: core (ท่าหลัก 10 ระดับ · 2 แต้ม) · ult (ไม้ตาย 5 · 4) · alt (ทางเลือก 5 · 3) · buff (5 · 3) · pas (พาสซีฟ 5 · 2)
const GROUP = { core: { max: 10, cost: 2 }, ult: { max: 5, cost: 4 }, alt: { max: 5, cost: 3 }, buff: { max: 5, cost: 3 }, pas: { max: 5, cost: 2 } };

const PATHS = {
  twin_raja: { tag: "ราชสีห์", skills: [
    { k: "a1", g: "core", req: 60, name: "ฟันอสุราผ่าครึ่ง", short: "ฟันคู่หนักผ่าเป้าหมายเดียว", sh: "single", sp: 40, cd: 8, range: 5, dmg: lin(650, 1100, 10) },
    { k: "a2", g: "core", req: 80, name: "ดาบคู่ปีศาจกรีดเลือด", short: "กรีดคู่ทะลวงเกราะเป้าหมายเดียว ลด DEF ชั่วคราว", sh: "single", sp: 70, cd: 12, range: 5, dmg: lin(1000, 1700, 10), brk: lin(12, 24, 10), brkSec: lin(8, 12, 10), after: "a1" },
    { k: "a3", g: "core", req: 100, name: "อสุราสวมร่าง", short: "พุ่งฟันเดี่ยวหนัก ติดมึน", sh: "single", sp: 110, cd: 18, range: 5, dmg: lin(2000, 3300, 10), stun: lin(0.6, 1.4, 10), after: "a2" },
    { k: "u1", g: "ult", req: 140, name: "เทพอสุราล้างเลือด", short: "ไม้ตาย: ฟันล้างเลือดใส่เป้าหมายเดียวหนักมาก", sh: "single", sp: 220, cd: 60, range: 5, dmg: lin(6500, 9000, 5), after: "a3", afterLv: 5 },
    { k: "t1", g: "alt", req: 70, name: "ฟันกวาดสองสาย", short: "เหวี่ยงดาบคู่รอบตัว ตีศัตรูรอบข้างเบา ๆ", sh: "aoe_self", sp: 50, cd: 12, radius: 2, maxT: 5, dmg: lin(300, 520, 5), after: "a1" },
    { k: "t2", g: "alt", req: 110, name: "อสุราถล่มพื้น", short: "ปักดาบถล่มวงรอบเป้าหมาย", sh: "aoe_target", sp: 90, cd: 15, range: 5, radius: 3, maxT: 5, dmg: lin(380, 700, 5), after: "a2" },
    { k: "b1", g: "buff", req: 120, name: "บ้าคลั่งอสุรา", short: "บัฟตัวเอง: ATK สูงขึ้นมาก แลกกับป้องกันลด", sh: "buff", sp: 60, cd: 45, target: "self", dur: lin(20, 28, 5), mods: [["atkPct", "ATK", lin(18, 28, 5), "+"], ["defPct", "DEF", [-6, -6, -6, -6, -6], ""]], after: "a1" },
    { k: "p1", g: "pas", req: 60, name: "เลือดอสุรา", short: "พาสซีฟประจำสาย: ATK เพิ่ม และแปลง VIT เป็น ATK", mods: [["atkPct", "ATK", lin(2, 10, 5), "+"]], keystone: true },
    { k: "p2", g: "pas", req: 90, name: "คมดาบอสุรา", short: "พาสซีฟ: โอกาสคริเพิ่ม", mods: [["critPct", "คริ", lin(2, 10, 5), "+"]], after: "p1" },
    { k: "p3", g: "pas", req: 130, name: "สองมือพิโรธ", short: "พาสซีฟ: ATK เพิ่ม", mods: [["atkPct", "ATK", lin(2, 10, 5), "+"]], after: "p2" },
  ] },
  twin_garuda: { tag: "ครุฑ", skills: [
    { k: "a1", g: "core", req: 60, name: "ฟันหมุนวายุ", short: "หมุนฟันคู่ศัตรูรอบตัว", sh: "aoe_self", sp: 55, cd: 10, radius: 2, maxT: 6, dmg: lin(260, 520, 10) },
    { k: "a2", g: "core", req: 80, name: "พายุดาบสองสาย", short: "พายุดาบกวาดศัตรูรอบเป้าหมาย", sh: "aoe_target", sp: 80, cd: 13, range: 5, radius: 3, maxT: 6, dmg: lin(420, 800, 10), after: "a1" },
    { k: "a3", g: "core", req: 100, name: "ทอร์นาโดดาบคู่", short: "เกลียวพายุตั้งอยู่บนพื้น ฟันต่อเนื่องศัตรูในวง", sh: "zone", sp: 120, cd: 18, range: 5, radius: 3, maxT: 6, hits: 6, dur: 6, dmg: lin(95, 175, 10), after: "a2" },
    { k: "u1", g: "ult", req: 140, name: "วายุสังหารหมื่นดาบ", short: "ไม้ตาย: ดาบนับหมื่นกวาดทุกตัวรอบตัว", sh: "aoe_self", sp: 260, cd: 60, radius: 4, maxT: 8, dmg: lin(2600, 3600, 5), after: "a3", afterLv: 5 },
    { k: "t1", g: "alt", req: 70, name: "ฟันลมเฉียบ", short: "ฟันเดี่ยวรวดเร็ว", sh: "single", sp: 40, cd: 8, range: 5, dmg: lin(340, 560, 5), after: "a1" },
    { k: "t2", g: "alt", req: 110, name: "ลมกรรโชก", short: "ลมกรรโชกรอบตัว ศัตรูมึนชะงัก", sh: "aoe_self", sp: 85, cd: 18, radius: 3, maxT: 5, dmg: lin(200, 360, 5), stun: lin(0.6, 1.4, 5), after: "a2" },
    { k: "b1", g: "buff", req: 120, name: "จิตวายุพัด", short: "บัฟตัวเอง: ความเร็วโจมตีสูงขึ้นมาก แลกกับป้องกันลด", sh: "buff", sp: 70, cd: 50, target: "self", dur: lin(20, 28, 5), mods: [["aspdPct", "ความเร็วโจมตี", lin(14, 24, 5), "+"], ["defPct", "DEF", [-8, -8, -8, -8, -8], ""]], after: "a1" },
    { k: "p1", g: "pas", req: 60, name: "ลมใต้เท้า", short: "พาสซีฟประจำสาย: ATK เพิ่ม และแปลง AGI เป็น ATK", mods: [["atkPct", "ATK", lin(2, 10, 5), "+"]], keystone: true },
    { k: "p2", g: "pas", req: 90, name: "ปีกครุฑ", short: "พาสซีฟ: โอกาสคริเพิ่ม", mods: [["critPct", "คริ", lin(2, 10, 5), "+"]], after: "p1" },
    { k: "p3", g: "pas", req: 130, name: "ข้อมือวายุ", short: "พาสซีฟ: ความเร็วโจมตีเพิ่ม", mods: [["aspdPct", "ความเร็วโจมตี", lin(2, 8, 5), "+"]], after: "p2" },
  ] },
  twin_naga: { tag: "นาคา", skills: [
    { k: "a1", g: "core", req: 60, name: "แทงเงาพิษ", short: "แทงเงาพิษเป้าหมายเดียว ติดพิษ", sh: "single", sp: 45, cd: 8, range: 5, dmg: lin(500, 850, 10), poison: lin(14, 28, 10), poisonSec: lin(6, 9, 10) },
    { k: "a2", g: "core", req: 80, name: "ฟันเลือดไหลไม่หยุด", short: "ฟันให้เลือดไหลต่อเนื่องเป้าหมายเดียว", sh: "single", sp: 80, cd: 12, range: 5, dmg: lin(450, 800, 10), poison: lin(22, 44, 10), poisonSec: lin(8, 12, 10), after: "a1" },
    { k: "a3", g: "core", req: 100, name: "ลอบสังหารหลังเงา", short: "โผล่หลังเงาฟันหนักเป้าหมายเดียว", sh: "single", sp: 110, cd: 16, range: 5, dmg: lin(900, 1500, 10), after: "a2" },
    { k: "u1", g: "ult", req: 140, name: "เงาพิษแปดทิศ", short: "ไม้ตาย: เงาพิษพุ่งแปดทิศรอบตัว ศัตรูติดพิษหนัก", sh: "aoe_self", sp: 250, cd: 60, radius: 4, maxT: 8, dmg: lin(1900, 2700, 5), poison: lin(40, 70, 5), poisonSec: lin(8, 12, 5), after: "a3", afterLv: 5 },
    { k: "t1", g: "alt", req: 70, name: "ปาดเงาชะลอ", short: "ปาดรอบตัว ศัตรูโดนชะลอ", sh: "aoe_self", sp: 50, cd: 12, radius: 2, maxT: 5, dmg: lin(240, 420, 5), slow: lin(20, 35, 5), slowSec: lin(5, 8, 5), after: "a1" },
    { k: "t2", g: "alt", req: 110, name: "ตรึงเงาศัตรู", short: "ตรึงเงาศัตรูในวง ลดเกราะและชะลอ", sh: "aoe_target", sp: 85, cd: 18, range: 5, radius: 3, maxT: 5, dmg: lin(200, 360, 5), brk: lin(12, 24, 5), brkSec: lin(8, 12, 5), slow: lin(20, 35, 5), slowSec: [6, 6, 6, 6, 6], after: "a2" },
    { k: "b1", g: "buff", req: 120, name: "เงากลืนกาย", short: "บัฟตัวเอง: หลบและคริสูงขึ้น", sh: "buff", sp: 60, cd: 50, target: "self", dur: lin(18, 26, 5), mods: [["flee", "FLEE", lin(30, 70, 5), "+"], ["critPct", "คริ", lin(6, 14, 5), "+"]], after: "a1" },
    { k: "p1", g: "pas", req: 60, name: "เงาพิษ", short: "พาสซีฟประจำสาย: พิษ/เลือดไหลแรงขึ้น และแปลง LUK เป็นพลังพิษ", pathStat: [["dotPct", "พิษ/ดาเมจต่อเนื่อง", lin(4, 20, 5), "+"]], keystone: true },
    { k: "p2", g: "pas", req: 90, name: "ก้าวงู", short: "พาสซีฟ: หลบเพิ่ม", mods: [["flee", "FLEE", lin(8, 40, 5), "+"]], after: "p1" },
    { k: "p3", g: "pas", req: 130, name: "ฟันบางเฉียบ", short: "พาสซีฟ: ATK เพิ่ม", mods: [["atkPct", "ATK", lin(2, 10, 5), "+"]], after: "p2" },
  ] },
};

// ตัวคูณปรับสมดุลดาเมจต่อสาย/ต่อท่า (ปรับที่นี่ แล้วเช็กด้วย tools/test_class_paths.ts)
const PATH_MUL = { twin_raja: 0.9, twin_garuda: 1.38, twin_naga: 0.92 };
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
    for (const [stat, label, values, prefix] of s.mods ?? []) effects.push(eff(stat, label, values, stat === "flee" || stat === "hit" ? "" : "%", prefix));
    for (const [stat, label, values, prefix] of s.pathStat ?? []) effects.push(eff(stat, label, values, "%", prefix));
    const target = kind === "passive" || s.target === "self" ? "self" : s.target === "party" ? "party" : (s.sh === "aoe_self" || s.sh === "aoe_target" || s.sh === "zone") ? "area" : s.sh === "line" ? "line" : "mob";
    const d = {
      id, slot: `s_${pid}_${s.k}`, tier: 4, kind, class: "twinblade", path: pid, implemented: true,
      name: s.name, iconId: `icon_path_${id}`, short: s.short, desc: s.short,
      maxLevel: G.max, reqLevel: s.req, costPerLevel: G.cost,
      ...(s.sp !== undefined ? { sp: s.sp } : {}), ...(s.cd !== undefined ? { cooldownSec: s.cd } : {}),
      ...(s.dur && kind === "active" ? { durationSec: s.dur } : {}), ...(s.dur && kind === "buff" ? { durationSec: s.dur[0] } : {}),
      target,
      ...(s.range ? { range: s.range } : {}), ...(s.radius ? { radius: s.radius } : {}), ...(s.hits ? { hits: s.hits } : {}), ...(s.maxT ? { maxTargets: s.maxT } : {}),
      ...(kind === "active" ? { basis: "atk", shape: s.sh } : {}), ...(s.el ? { element: s.el } : {}),
      ...(s.after ? { requires: [{ skill: `${pid}_${s.after}`, level: s.afterLv ?? 3 }] } : {}),
      ...(s.keystone ? { keystone: true } : {}),
      notes: ["DRAFT รอผู้ใช้รีวิว (ตัวเลข/ชื่อ/ไอคอนชั่วคราว) · สายดาบคู่", `สาย${P.tag} · ท่าอื่นของสาย (เลเวล 150–210) ทยอยเพิ่มทีหลัง`],
      effects,
    };
    out.push(d);
  }
}
fs.writeFileSync("shared/data/skills_path_twin.json", JSON.stringify(out, null, 1) + "\n");
console.log("เขียน shared/data/skills_path_twin.json", out.length, "สกิล · แต้มต่อสาย:", Object.keys(PATHS).map((p) => `${p}=${out.filter((d) => d.path === p).reduce((a, d) => a + d.costPerLevel * d.maxLevel, 0)}`).join(" "));
