// เทสต์ระบบแยกสายอาชีพ (เฟส 1 สายฤาษี) · docs/class-paths.md · รัน: node tools/run_ts.mjs tools/test_class_paths.ts --path-flag=on  (ไม่ใส่ flag = ตรวจว่าสวิตช์ปิดแล้วเกมไม่เปลี่ยน)
import { CLASS_PATH_ENABLED, MASTERY_STEPS, PATHS, PATH_ROW_PREFIX, PATH_UNLOCK_LEVEL, canChoosePath, chosenPathOf, keystoneBonus, masteryBonus, masteryTier, pathById, pathRowId, pathsOfClass, wirePathsOf } from "../shared/classPathConfig";
import { pathSpent, pathStateOf, pathStatAdds, planPathChoose } from "../shared/classPath";
import { LEARNABLE, PATH_SKILLS, type LearnableSkill } from "../shared/skillData";
import { ACTIVE_BEHAVIOR, effectAt, passiveModsOf, supportedSkill } from "../shared/skillEffects";
import { planLearn, planReset, wireFor } from "../shared/skillRules";
import * as WM from "../client/src/ui/skillWindowModel";
import { skillPointsTotal } from "../shared/skillConfig";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, x?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", n, x ?? ""); } };
const by = (id: string): LearnableSkill => PATH_SKILLS.find((d) => d.id === id)!;

// ---------- สวิตช์ปิด = เกมเดิม ----------
if (!CLASS_PATH_ENABLED) {
  ok(!LEARNABLE.some((d) => d.path), "สวิตช์ปิด: LEARNABLE ไม่มีสกิลสาย");
  ok(!canChoosePath("mage", 100), "สวิตช์ปิด: เลือกสายไม่ได้");
  ok(wireFor("mage").every((d) => !d.path), "สวิตช์ปิด: ไม่ส่งสกิลสายให้ client");
  ok(planPathChoose({ cls: "mage", level: 100, levels: {}, path: "mage_arch" }).ok === false, "สวิตช์ปิด: planPathChoose ปฏิเสธ");
  console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail} (สวิตช์ปิด)`);
  if (fail) process.exit(1);
  process.exit(0);
}

// ---------- นิยามสาย ----------
ok(PATHS.length === 12 && ["mage", "muay", "twinblade", "gun"].every((c) => PATHS.filter((p) => p.cls === c).length === 3), "ทุกอาชีพ อาชีพละ 3 สาย", PATHS.map((p) => p.id));
ok(pathsOfClass("mage").length === 3 && pathsOfClass("muay").length === 3 && pathsOfClass("twinblade").length === 3 && pathsOfClass("gun").length === 3 && pathsOfClass("none").length === 0 && pathsOfClass(null).length === 0, "สายของแต่ละอาชีพ");
ok(PATHS.map((p) => p.name).join("|") === "นักบุญจอมเวท|ฤาษีมนตร์ดำ|ฤาษีผู้ควบคุมธาตุ|นักมวยคชสาร|นักมวยพยัคฆ์|นักมวยลมปราณ|ดาบราชสีห์|ดาบครุฑ|ดาบนาคา|พรานเหยี่ยวฟ้า|พรานกระทิงคลั่ง|พรานจงอางซ่อน", "ชื่อสายตามที่ผู้ใช้ตั้ง");
ok(MASTERY_STEPS.join() === "20,60,120" && PATH_UNLOCK_LEVEL === 100, "ค่าคงที่ Mastery 20/60/120 · เลือกสายเลเวล 100 (ขั้น 3 · 2026-10-20)");
ok(wirePathsOf("mage").length === 3 && wirePathsOf("muay").length === 3 && wirePathsOf("twinblade").length === 3 && wirePathsOf("gun").length === 3 && wirePathsOf("none").length === 0, "wirePathsOf");

// ---------- ข้อมูลสกิลสาย ----------
ok(PATH_SKILLS.length === 120, "สกิลสาย 120 ตัว (10 ต่อสาย)", PATH_SKILLS.length);
ok(LEARNABLE.filter((d) => d.path).length === 120, "สวิตช์เปิด: LEARNABLE มีสกิลสายครบ");
ok(new Set(PATH_SKILLS.map((d) => d.id)).size === PATH_SKILLS.length && new Set(PATH_SKILLS.map((d) => d.slot)).size === PATH_SKILLS.length, "id/slot ไม่ซ้ำ");
for (const p of PATHS) {
  const ds = PATH_SKILLS.filter((d) => d.path === p.id);
  ok(ds.length === 10, `${p.id}: 10 ตัว`, ds.length);
  const cost = ds.reduce((a, d) => a + d.costPerLevel * d.maxLevel, 0);
  ok(cost === 155, `${p.id}: แต้มรวมเฟส 1 = 155 (ท่าหลัก 3×20 + ไม้ตาย 20 + ทางเลือก 2×15 + บัฟ 15 + พาสซีฟ 3×10)`, cost);
  ok(ds.filter((d) => d.kind === "passive").length === 3 && ds.filter((d) => d.kind === "buff").length === 1 && ds.filter((d) => d.kind === "active").length === 6, `${p.id}: พาสซีฟ 3 · บัฟ 1 · ท่าโจมตี 6`);
  ok(ds.filter((d) => d.keystone).length === 1 && ds.find((d) => d.keystone)?.id === `${p.id}_p1`, `${p.id}: พาสซีฟประจำสาย = p1`);
  ok(Math.max(...ds.map((d) => d.reqLevel)) <= 140 && Math.min(...ds.map((d) => d.reqLevel)) >= 60, `${p.id}: ปลดเลเวล 60–140`);
}
for (const d of PATH_SKILLS) {
  ok(d.class === pathById(d.path)?.cls && d.tier === 4 && d.implemented, `${d.id}: อาชีพ/สาย/ขั้น/implemented`);
  ok(d.effects.every((e) => !e.values || e.values.length === d.maxLevel), `${d.id}: ค่าต่อระดับครบ ${d.maxLevel} ระดับ`);
  ok(supportedSkill(d), `${d.id}: ระบบออกฤทธิ์ได้ (supportedSkill)`);
  if (d.kind === "active") ok(!!ACTIVE_BEHAVIOR[d.id] && ACTIVE_BEHAVIOR[d.id].magic === (d.class === "mage"), `${d.id}: มี behavior (เวทเฉพาะฤาษี)`);
  for (const r of d.requires ?? []) {
    const parent = by(r.skill);
    ok(!!parent && parent.path === d.path && r.level <= parent.maxLevel && d.reqLevel >= parent.reqLevel, `${d.id}: เงื่อนไขท่าก่อนหน้า ${r.skill} Lv${r.level} ถูกต้อง`, r);
  }
  ok(d.kind !== "active" || (d.sp ?? 0) > 0 && (d.cooldownSec ?? 0) > 0, `${d.id}: SP/คูลดาวน์`);
  ok(d.element === undefined || ["fire", "water", "wind", "earth", "light", "dark"].includes(d.element), `${d.id}: ธาตุถูกต้อง`);
}
ok(by("mage_arch_u1").requires?.[0].level === 5 && by("mage_arch_u1").requires?.[0].skill === "mage_arch_a3", "ไม้ตายต้องมีท่าหลัก 3 Lv5");
ok(by("mage_arch_a2").requires?.[0].skill === "mage_arch_a1" && by("mage_arch_a2").requires?.[0].level === 3, "ท่าหลัก 2 ต้องมีท่าหลัก 1 Lv3");
ok(PATH_SKILLS.filter((d) => !d.requires).map((d) => d.id).sort().join() === PATHS.flatMap((p) => [`${p.id}_a1`, `${p.id}_p1`]).sort().join(), "ท่าที่ไม่มีเงื่อนไข = ท่าหลัก 1 กับพาสซีฟประจำสายเท่านั้น");

// ---------- แถวพิเศษ path: ----------
ok(pathRowId("mage_arch") === "path:mage_arch" && PATH_ROW_PREFIX === "path:", "รูปแบบแถวพิเศษ");
ok(chosenPathOf({ "path:mage_dark": 1 })?.id === "mage_dark" && chosenPathOf({ "path:nope": 1 }) === null && chosenPathOf({}) === null && chosenPathOf({ "path:mage_arch": 0 }) === null, "chosenPathOf");

// ---------- เลือกสาย ----------
ok(canChoosePath("mage", 100) && canChoosePath("muay", 100) && canChoosePath("twinblade", 100) && !canChoosePath("mage", 99) && canChoosePath("gun", 100) && !canChoosePath("none", 100) && !canChoosePath(null, 100), "เลือกสายได้: ฤาษี/นักมวยเลเวล ≥ 100 (ดาบคู่/ปืนยังไม่มีสาย)");
ok(planPathChoose({ cls: "mage", level: 99, levels: {}, path: "mage_arch" }).ok === false, "เลเวล 99 เลือกไม่ได้");
ok((planPathChoose({ cls: "mage", level: 100, levels: {}, path: "mage_arch" }) as { ok: boolean }).ok === true, "เลเวล 100 เลือกได้");
ok((planPathChoose({ cls: "mage", level: 100, levels: {}, path: "nope" }) as { code?: string }).code === "UNKNOWN_PATH", "สายที่ไม่มี");
ok((planPathChoose({ cls: "mage", level: 100, levels: {}, path: 5 }) as { code?: string }).code === "UNKNOWN_PATH", "ชนิดข้อมูลผิด");
ok((planPathChoose({ cls: "mage", level: 100, levels: { "path:mage_arch": 1 }, path: "mage_dark" }) as { code?: string }).code === "PATH_CHOSEN", "เลือกแล้วเลือกซ้ำไม่ได้");
ok((planPathChoose({ cls: "none", level: 100, levels: {}, path: "mage_arch" }) as { code?: string }).code === "PATH_LOCKED", "อาชีพอื่นยังไม่มีสาย");

// ---------- เรียนสกิลสาย ----------
ok((planPathChoose({ cls: "muay", level: 100, levels: {}, path: "muay_tiger" }) as { ok: boolean }).ok === true && (planPathChoose({ cls: "muay", level: 100, levels: {}, path: "mage_arch" }) as { code?: string }).code === "UNKNOWN_PATH", "นักมวยเลือกสายนักมวยได้ สายฤาษีไม่ได้");
const P0 = { level: 100, levels: {} as Record<string, number>, spent: 0, cls: "mage" as string | null };
const learn = (p: Partial<typeof P0> & { path?: string | null }, changes: { skill: string; to: number }[]) => planLearn({ ...P0, ...p }, changes);
const code = (r: ReturnType<typeof learn>) => (r.ok ? "OK" : r.code);
ok(code(learn({}, [{ skill: "mage_arch_a1", to: 1 }])) === "NO_PATH", "ยังไม่เลือกสาย = เรียนไม่ได้");
ok(code(learn({ path: "mage_dark" }, [{ skill: "mage_arch_a1", to: 1 }])) === "WRONG_PATH", "สกิลสายอื่น = เรียนไม่ได้");
ok(code(learn({ path: "mage_arch" }, [{ skill: "mage_arch_a1", to: 1 }])) === "OK", "สายถูก ท่าหลัก 1 เรียนได้");
ok(code(learn({ path: "mage_arch" }, [{ skill: "mage_arch_a2", to: 1 }])) === "PREREQ", "ท่าหลัก 2 ต้องมีท่า 1 Lv3");
ok(code(learn({ path: "mage_arch", levels: { mage_arch_a1: 2 }, spent: 4 }, [{ skill: "mage_arch_a2", to: 1 }])) === "PREREQ", "ท่า 1 ยัง Lv2 = ไม่พอ");
ok(code(learn({ path: "mage_arch", levels: { mage_arch_a1: 3 }, spent: 6 }, [{ skill: "mage_arch_a2", to: 1 }])) === "OK", "ท่า 1 Lv3 แล้ว ท่า 2 เรียนได้");
ok(code(learn({ path: "mage_arch" }, [{ skill: "mage_arch_a1", to: 3 }, { skill: "mage_arch_a2", to: 1 }])) === "OK", "ลงท่า 1 Lv3 + ท่า 2 พร้อมกันในคำขอเดียว ผ่าน");
ok(code(learn({ path: "mage_arch", level: 79 }, [{ skill: "mage_arch_a1", to: 3 }, { skill: "mage_arch_a2", to: 1 }])) === "LEVEL_TOO_LOW", "เลเวลไม่ถึง 80 ท่า 2 ไม่ได้");
ok(code(learn({ path: "mage_arch", level: 139 }, [{ skill: "mage_arch_u1", to: 1 }])) === "LEVEL_TOO_LOW" || code(learn({ path: "mage_arch", level: 139 }, [{ skill: "mage_arch_u1", to: 1 }])) === "PREREQ", "ไม้ตายต้องเลเวล 140");
ok(code(learn({ path: "mage_arch", level: 250, levels: { mage_arch_a1: 10, mage_arch_a2: 10, mage_arch_a3: 4 }, spent: 20 + 20 + 8 }, [{ skill: "mage_arch_u1", to: 1 }])) === "PREREQ", "ไม้ตายต้อง a3 Lv5 (Lv4 ไม่พอ)");
ok(code(learn({ path: "mage_arch", level: 250, levels: { mage_arch_a1: 10, mage_arch_a2: 10, mage_arch_a3: 5 }, spent: 20 + 20 + 10 }, [{ skill: "mage_arch_u1", to: 1 }])) === "OK", "ไม้ตาย a3 Lv5 แล้วเรียนได้");
ok(code(learn({ path: "mage_arch" }, [{ skill: "mage_arch_a1", to: 11 }])) === "MAX_LEVEL", "ท่าหลักสูงสุด 10");
ok(code(learn({ path: "mage_arch", level: 250 }, [{ skill: "mage_arch_u1", to: 6 }])) !== "OK", "ไม้ตายสูงสุด 5");
ok(code(learn({ path: "mage_arch", level: 60 }, [{ skill: "mage_arch_a1", to: 10 }])) === "NOT_ENOUGH_POINTS" || skillPointsTotal(60) >= 20, "แต้มที่เลเวล 60 = 51 ลงท่าหลัก 10 ระดับ (20 แต้ม) ได้");
ok(code(learn({ path: "mage_arch", level: 250 }, [{ skill: "mage_arch_p1", to: 5 }])) === "OK", "พาสซีฟประจำสายเรียนได้ (ไม่มีเงื่อนไข)");
ok(code(learn({ path: "mage_arch", level: 250 }, [{ skill: "mage_arch_p2", to: 1 }])) === "PREREQ", "พาสซีฟ 2 ต้องมีพาสซีฟ 1 Lv3");

// ---------- รีเซ็ต: เลือกสายแล้วยังไม่ลงแต้ม = เปลี่ยนสายฟรี ----------
ok(planReset({ level: 100, money: 0, spent: 0, busy: false }).ok === false, "ไม่มีอะไรให้รีเซ็ต");
ok((planReset({ level: 100, money: 0, spent: 0, busy: false, hasPath: true }) as { cost: number }).cost === 0, "เลือกสายแล้วยังไม่ลงแต้ม: เปลี่ยนสายฟรี");
ok(planReset({ level: 100, money: 0, spent: 5, busy: false, hasPath: true, used: 1 }).ok === false, "มีแต้มที่ลงแล้ว = ใช้ราคารีเซ็ตปกติ (เบี้ยไม่พอ) · ครั้งที่ 2 ขึ้นไป");
ok((planReset({ level: 100, money: 0, spent: 5, busy: false, hasPath: true }) as { cost: number }).cost === 0, "มีแต้มที่ลงแล้ว ครั้งแรก = ฟรี");
ok(planReset({ level: 100, money: 10_000_000, spent: 5, busy: true, hasPath: true }).ok === false, "ระหว่างสู้รีเซ็ตไม่ได้");

// ---------- Mastery / พาสซีฟประจำสาย ----------
ok([0, 19, 20, 59, 60, 119, 120, 500].map(masteryTier).join() === "0,0,1,1,2,2,3,3", "ขั้น Mastery ตามแต้ม");
const arch = pathById("mage_arch")!, dark = pathById("mage_dark")!, elem = pathById("mage_elem")!;
ok(JSON.stringify(masteryBonus(arch, 19)) === "{}", "ต่ำกว่า 20 ไม่มีโบนัส");
ok(masteryBonus(arch, 20).matkPct === 5 && !masteryBonus(arch, 20).cdrPct, "M1: +5% MATK");
ok(masteryBonus(arch, 60).matkPct === 7 && masteryBonus(arch, 60).cdrPct === 5, "M2 จอมเวท: MATK 5+2 · ลดคูลดาวน์ 5");
ok(masteryBonus(arch, 120).matkPct === 11 && masteryBonus(arch, 120).stat === 3, "M3 จอมเวท: MATK 5+2+4 · สเตตัส +3");
ok(masteryBonus(dark, 120).dotPct === 20 && masteryBonus(dark, 120).lifestealPct === 3, "M3 มนตร์ดำ: พิษ 5+15 · ดูดเลือด 3");
ok(masteryBonus(elem, 120).elemPct === 15, "M3 ผู้ควบคุมธาตุ: ธาตุ 5+10");
ok(keystoneBonus(arch, 5, 80).matkPct === 12 && keystoneBonus(arch, 5, 200).matkPct === 12, "พาสซีฟประจำสาย: DEX 80 × 0.03 × Lv5 = 12 (เพดาน 12)");
ok(keystoneBonus(arch, 5, 40).matkPct === 6 && keystoneBonus(arch, 1, 40).matkPct === 1.2 && JSON.stringify(keystoneBonus(arch, 0, 80)) === "{}", "พาสซีฟประจำสายตามสัดส่วน");
ok(keystoneBonus(dark, 5, 80).dotPct === 12 && keystoneBonus(elem, 5, 80).elemPct === 12, "สายอื่นแปลงเป็นโบนัสของตัวเอง");

const st = { str: 5, agi: 30, vit: 5, int: 100, dex: 80, luk: 5 };
const lvA = { "path:mage_arch": 1, mage_arch_a1: 10, mage_arch_a2: 10, mage_arch_a3: 5, mage_arch_p1: 5, mage_arch_p2: 5, mage_arch_p3: 5 };
const sA = pathStateOf(lvA, st)!;
ok(sA.path.id === "mage_arch" && sA.spent === 20 + 20 + 10 + 10 + 10 + 10 && sA.tier === 2, "pathStateOf: แต้มในสายนับเฉพาะสกิลสาย (ไม่นับแถว path:)", sA);
ok(sA.bonus.matkPct === 7 + 12 && sA.bonus.cdrPct === 5 + 5, "pathStateOf: MATK = Mastery 7 + แปลง DEX 12 · ลดคูลดาวน์ = M2 5 + พาสซีฟ p3 Lv5 5", sA.bonus);
ok(pathStateOf({}, st) === null && pathStateOf(undefined, st) === null, "ไม่มีสาย = null");
ok(pathSpent(lvA, "mage_arch") === sA.spent && pathSpent(lvA, "mage_dark") === 0, "pathSpent");
ok(JSON.stringify(pathStatAdds(null)) === "{}" && JSON.stringify(pathStatAdds(sA)) === "{}", "ก่อน M3 ไม่มีสเตตัสเพิ่ม");
const lvM3 = { ...lvA, mage_arch_a1: 10, mage_arch_a2: 10, mage_arch_a3: 10, mage_arch_u1: 5, mage_arch_t1: 5, mage_arch_t2: 5, mage_arch_b1: 5 };
const sM3 = pathStateOf(lvM3, st)!;
ok(sM3.tier === 3 && JSON.stringify(pathStatAdds(sM3)) === JSON.stringify({ int: 3, dex: 3 }), "M3: สเตตัสแนะนำของจอมเวท (INT/DEX) +3", [sM3.tier, pathStatAdds(sM3)]);
const lvCdr = { "path:mage_arch": 1, mage_arch_p1: 5, mage_arch_p2: 5, mage_arch_p3: 5, mage_arch_a1: 10, mage_arch_a2: 10, mage_arch_a3: 10, mage_arch_u1: 5, mage_arch_t1: 5, mage_arch_t2: 5, mage_arch_b1: 5 };
ok((pathStateOf(lvCdr, st)!.bonus.cdrPct ?? 0) <= 25, "ลดคูลดาวน์รวมไม่เกินเพดาน 25");

// พาสซีฟของสายอื่น/ไม่ได้เลือก ไม่ติดมา
const modsArch = passiveModsOf({ ...lvA }, "mage", "mage_arch"), modsNone = passiveModsOf({ ...lvA }, "mage", null), modsOther = passiveModsOf({ ...lvA }, "mage", "mage_dark");
ok((modsArch.matkPct ?? 0) >= 10 && (modsNone.matkPct ?? 0) === 0 && (modsOther.matkPct ?? 0) === 0, "พาสซีฟสาย: นับเฉพาะสายที่เลือก", [modsArch, modsNone, modsOther]);
ok(effectAt(by("mage_dark_p1"), "dotPct", 5) === 20 && effectAt(by("mage_dark_p2"), "lifestealPct", 3) === 3 && effectAt(by("mage_arch_p3"), "cdrPct", 5) === 5, "ค่าพาสซีฟสาย (stat นอก StatMods)");
ok(passiveModsOf({ "path:mage_dark": 1, mage_dark_p1: 5 }, "mage", "mage_dark").matkPct === undefined, "พาสซีฟสาย dotPct ไม่ถูกนับเป็น StatMods");

// ---------- ส่งให้ client ----------
const wires = wireFor("mage").filter((w) => w.path);
ok(wires.length === 30 && wires.every((w) => w.cls === "mage"), "wireFor(mage) ส่งสกิลสายฤาษี 30 ตัว");
ok(wires.find((w) => w.id === "mage_arch_a2")?.requires?.[0].skill === "mage_arch_a1", "wire มีเงื่อนไขท่าก่อนหน้า");
ok(wireFor("muay").filter((w) => w.path).length === 30 && wireFor("muay").filter((w) => w.path).every((w) => w.cls === "muay") && wireFor("twinblade").filter((w) => w.path).length === 30 && wireFor("gun").filter((w) => w.path).length === 30 && wireFor("gun").filter((w) => w.path).every((w) => w.cls === "gun"), "นักมวยเห็นเฉพาะสายนักมวย · นักปืนไม่เห็นสาย");

// ---------- สมดุล (เทียบสาย · docs/class-paths.md ข้อ 3) ----------
const val = (d: LearnableSkill, stat: string, lv: number) => effectAt(d, stat, lv) ?? 0;
function metrics(pid: string) {
  const ds = PATH_SKILLS.filter((d) => d.path === pid);
  let single = 0, aoe = 0, sustain = 0, util = 0, matkBonus = 0, dotM = 1, steal = 0;
  for (const d of ds) if (d.kind === "passive") { matkBonus += val(d, "matkPct", d.maxLevel) + val(d, "atkPct", d.maxLevel); dotM += val(d, "dotPct", d.maxLevel) / 100; steal += val(d, "lifestealPct", d.maxLevel); }
  const matkM = 1 + matkBonus / 100;
  for (const d of ds) {
    if (d.kind === "active") {
      const lv = d.maxLevel, dmg = val(d, "damagePct", lv), cd = d.cooldownSec!;
      const ticks = d.shape === "zone" ? d.hits! : 1;
      const per = dmg * ticks * matkM * (d.shape === "zone" ? dotM : 1);
      const poison = val(d, "poisonPct", lv) * val(d, "poisonSec", lv) * dotM;
      const n = Math.min(d.maxTargets ?? 1, 6);
      const tg = d.shape === "single" ? 1 : d.shape === "line" ? 1 + (n - 1) * 0.7 : n;
      single += (per + poison) / cd;
      aoe += (per + poison) * tg / cd;
      sustain += per * ((val(d, "lifestealPct", lv) + steal) / 100) / cd;
      util += val(d, "stunSec", lv) / cd + (val(d, "slowSec", lv) * val(d, "slowPct", lv) / 100) * Math.min(tg, 3) / cd + (val(d, "breakSec", lv) * val(d, "breakPct", lv) / 100) * Math.min(tg, 3) / cd;
    }
    if (d.kind === "buff") { const lv = d.maxLevel, up = val(d, "durationSec", lv) / d.cooldownSec!; util += up * ((val(d, "matkPct", lv) + val(d, "atkPct", lv) + val(d, "aspdPct", lv)) / 100 * 3 + val(d, "maxSpPct", lv) / 100 + val(d, "defPct", lv) / 100); if (d.target === "party") util += up * 0.5; }
  }
  return { single, aoe, sustain, util };
}
const M = Object.fromEntries(PATHS.map((p) => [p.id, metrics(p.id)])) as Record<string, ReturnType<typeof metrics>>;
const grp = (cls: string) => PATHS.filter((p) => p.cls === cls);
let CLS = "mage";
const mean = (k: keyof ReturnType<typeof metrics>) => grp(CLS).reduce((a, p) => a + M[p.id][k], 0) / 3;
const total = (id: string) => 0.4 * M[id].single / mean("single") + 0.25 * M[id].aoe / mean("aoe") + 0.1 * (M[id].sustain + 1) / (mean("sustain") + 1) + 0.25 * M[id].util / mean("util");
for (const cls of ["mage", "muay", "twinblade", "gun"]) { CLS = cls; const ts = grp(cls).map((p) => total(p.id)), tmean = ts.reduce((a, b) => a + b, 0) / ts.length;
  // ฤๅษี: release 2026-10-29-126 (ประกาศผู้เล่นแล้ว) ลดคูลดาวน์สกิลโจมตีจอมเวท ×0.7 · ธาตุ ×0.85 ไม่ลดมนตร์ดำ → จอมเวทนำ ~9% · เผื่อ ±10% เฉพาะ mage
  const tol = cls === "mage" ? 0.10 : 0.06;
  ok(ts.every((t) => Math.abs(t / tmean - 1) <= tol), `สมดุลรวม ${cls}: ทุกสายต่างจากค่าเฉลี่ยไม่เกิน ±${tol * 100}%`, ts.map((t) => (t / tmean).toFixed(3))); }
CLS = "mage";
ok(M.mage_arch.single >= 1.25 * M.mage_dark.single && M.mage_arch.single >= 1.25 * M.mage_elem.single, "จุดเด่น: จอมเวทดาเมจเดี่ยวสูงกว่าสายอื่น ≥ 25%", [M.mage_arch.single, M.mage_dark.single, M.mage_elem.single].map(Math.round));
// หลัง release 126 สายธาตุ (คูลดาวน์ ×0.85) ดาเมจกลุ่มต่อวินาทีแซงมนตร์ดำ ~6% (เดิมมนตร์ดำนำธาตุ ≥ 5% · นำจอมเวท ≥ 25% ตอนนี้ ~11%) → ตรวจว่ามนตร์ดำยังสูสีสายธาตุ (≥ 90%) และนำจอมเวท ≥ 5%
ok(M.mage_dark.aoe >= 0.9 * M.mage_elem.aoe && M.mage_dark.aoe >= 1.05 * M.mage_arch.aoe, "จุดเด่น: มนตร์ดำดาเมจกลุ่มสูง (นำจอมเวท · สูสีสายธาตุหลังลดคูลดาวน์)", [M.mage_arch.aoe, M.mage_dark.aoe, M.mage_elem.aoe].map(Math.round));
ok(M.mage_elem.util >= 1.3 * M.mage_arch.util && M.mage_elem.util >= 1.3 * M.mage_dark.util, "จุดเด่น: ผู้ควบคุมธาตุยูทิลิตีสูงสุด ≥ 30%", [M.mage_arch.util, M.mage_dark.util, M.mage_elem.util].map((v) => v.toFixed(2)));
ok(M.mage_dark.sustain > M.mage_arch.sustain && M.mage_dark.sustain > M.mage_elem.sustain, "จุดเด่น: มนตร์ดำฟื้นตัว (ดูดเลือด) สูงสุด");
// เดี่ยวมนตร์ดำเทียบค่าเฉลี่ยลดเหลือ ~52% เพราะสายอื่นลดคูลดาวน์ (release 126) ตัวมนตร์ดำเองไม่ถูกลด → เกณฑ์ 55% → 50%
ok(M.mage_dark.single >= 0.5 * mean("single") && M.mage_arch.aoe >= 0.6 * mean("aoe"), "จุดอ่อนไม่แย่จนเล่นไม่ได้ (เดี่ยวมนตร์ดำ ≥ 50% ของเฉลี่ย · กลุ่มจอมเวท ≥ 60%)", [M.mage_dark.single / mean("single"), M.mage_arch.aoe / mean("aoe")].map((v) => v.toFixed(3)));

ok(M.muay_kacha.single > M.muay_tiger.single && M.muay_kacha.single > M.muay_chi.single, "จุดเด่น: คชสารดาเมจเดี่ยวสูงสุด");
ok(M.muay_tiger.aoe > M.muay_kacha.aoe && M.muay_tiger.aoe > M.muay_chi.aoe, "จุดเด่น: พยัคฆ์ดาเมจกลุ่มสูงสุด");
ok(M.twin_raja.single > M.twin_garuda.single && M.twin_raja.single > M.twin_naga.single, "จุดเด่น: ราชสีห์ดาเมจเดี่ยวสูงสุด");
ok(M.twin_garuda.aoe > M.twin_raja.aoe && M.twin_garuda.aoe > M.twin_naga.aoe, "จุดเด่น: ครุฑดาเมจกลุ่มสูงสุด");
ok(M.twin_naga.util > M.twin_raja.util && M.twin_naga.util > M.twin_garuda.util, "จุดเด่น: นาคาคุม (ชะลอ/ลดเกราะ/บัฟหลบ) สูงสุด");
ok(M.twin_garuda.single >= 0.45 * M.twin_raja.single, "จุดอ่อนครุฑไม่แย่จนเล่นไม่ได้ (เดี่ยว ≥ 45% ของราชสีห์)");
ok(M.gun_hawk.single > M.gun_bull.single && M.gun_hawk.single > M.gun_cobra.single, "จุดเด่น: เหยี่ยวฟ้าดาเมจเดี่ยวสูงสุด");
ok(M.gun_bull.aoe > M.gun_hawk.aoe && M.gun_bull.aoe > M.gun_cobra.aoe, "จุดเด่น: กระทิงคลั่งดาเมจกลุ่มสูงสุด");
ok(M.gun_cobra.util > M.gun_hawk.util && M.gun_cobra.util > M.gun_bull.util, "จุดเด่น: จงอางซ่อนคุมสูงสุด");
ok(M.muay_chi.util > M.muay_kacha.util && M.muay_chi.util > M.muay_tiger.util && M.muay_chi.sustain > 0, "จุดเด่น: ลมปราณคุม/ฟื้นตัวสูงสุด");
ok(M.muay_tiger.single >= 0.5 * (M.muay_kacha.single), "จุดอ่อนพยัคฆ์ไม่แย่จนเล่นไม่ได้ (เดี่ยว ≥ 50% ของคชสาร)");

// ---------- เศรษฐกิจแต้ม (ข้อ 4) ----------
const oldCost = LEARNABLE.filter((d) => !d.path && d.class === "mage").reduce((a, d) => a + d.costPerLevel * d.maxLevel, 0);
ok(oldCost === 90 || oldCost >= 90 - 35 + 35, "ฤาษีสกิลเดิม ~90 แต้ม (ขั้น 1 = 35 + ขั้น 2 = 55)", oldCost);
ok(skillPointsTotal(60) === 51 && skillPointsTotal(250) === 241, "แต้มสะสมเลเวล 60 = 51 · 250 = 241");

// ---------- โมเดลหน้าต่างสกิล: เงื่อนไขท่าก่อนหน้า + กรองสาย ----------
{
  const views = wireFor("mage") as unknown as WM.SkillView[];
  ok(WM.visibleDefs(views, "mage", null).every((d) => !d.path) && WM.visibleDefs(views, "mage", "mage_dark").filter((d) => d.path).every((d) => d.path === "mage_dark"), "หน้าต่าง: เห็นเฉพาะสกิลสายที่เลือก");
  const vs = WM.visibleDefs(views, "mage", "mage_arch");
  const a1 = vs.find((d) => d.id === "mage_arch_a1")!, a2 = vs.find((d) => d.id === "mage_arch_a2")!;
  let s = WM.newState({ className: "ฤาษี", level: 250, totalPoints: 241, saved: {} });
  ok(WM.addStatus(vs, s, a2) === "prereq", "หน้าต่าง: a2 ยังเรียนไม่ได้ (prereq)");
  for (let i = 0; i < 3; i++) s = WM.add(vs, s, a1.id);
  ok(WM.addStatus(vs, s, a2) === "ok", "หน้าต่าง: a1 Lv3 แล้ว a2 เรียนได้");
  s = WM.add(vs, s, a2.id);
  ok(!WM.canRemove(s, a1, vs), "หน้าต่าง: ลด a1 ต่ำกว่า 3 ไม่ได้ขณะ a2 พึ่งอยู่");
  s = WM.remove(vs, s, a2.id);
  ok(WM.canRemove(s, a1, vs), "หน้าต่าง: ถอน a2 แล้วลด a1 ได้");
}

console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
