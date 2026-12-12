// เทสต์: แบบอัพค่าพลังอัตโนมัติทุกอาชีพ/ทุกสาย (shared/statAuto.ts) · รัน: node tools/run_ts.mjs tools/test_stat_auto.ts
// ตรวจ: มีแบบครบทุกอาชีพ + ทุกสาย · คิดแต้มตรง statCost ของเกม (ตอนนี้ 1 แต้ม/ขั้น · เดิม floor((x-1)/10)+2) · ไม่เกินเพดาน STAT_MAX (ตอนนี้ 100 · เดิม 150)
//       ค่าหลักได้มากสุด · server ใช้แผนเดียวกับที่พรีวิว (expect) · ราคา/เพดานอ่านจาก shared/game.ts เสมอ ไม่เขียนเลขตายตัว
import { readFileSync } from "node:fs";
import { CLASS_IDS } from "../shared/classConfig";
import { PATHS } from "../shared/classPathConfig";
import { STAT_KEYS, STAT_MAX, statCost, statCostN, type Stats } from "../shared/game";
import { STAT_AUTO_PRESETS, STAT_AUTO_WEIGHTS, defaultStatAutoPreset, planStatAuto, planStatAutoWeights, resolveStatAutoPreset, statAutoMatches, statAutoPresetsFor, statAutoSummary } from "../shared/statAuto";

let pass = 0, fail = 0;
const ok = (c: boolean, name: string, extra?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", name, extra ?? ""); } };
const base: Stats = { str: 5, agi: 5, vit: 5, int: 5, dex: 5, luk: 5 };
const costOf = (from: number, n: number) => { let c = 0; for (let i = 0; i < n; i++) c += statCost(from + i); return c; };

// ---------- สูตรราคา ----------
ok([1, 5, 10, 11, 57, 99].every((x) => statCostN(x, 7) === costOf(x, 7) && statCost(x) >= 1), "statCostN = ผลรวม statCost ทีละขั้น (ราคาเดียวกับ stat_add/stat_batch)");

// ---------- ครบทุกอาชีพ/สาย ----------
for (const c of CLASS_IDS) {
  const list = statAutoPresetsFor(c);
  ok(list.filter((p) => !p.path).length === 1, `${c}: มีแบบพื้นฐาน 1 แบบ`, list.map((p) => p.id));
  const paths = PATHS.filter((p) => p.cls === c);
  ok(paths.every((pd) => list.some((p) => p.path === pd.id && p.name === pd.name)), `${c}: มีแบบของทุกสาย (ชื่อตรงกับสาย)`, paths.map((p) => p.id));
  ok(list.length === 1 + paths.length, `${c}: จำนวนแบบ = 1 + จำนวนสาย`, list.length);
  ok(STAT_AUTO_WEIGHTS[c] !== undefined, `${c}: STAT_AUTO_WEIGHTS มีแบบพื้นฐาน`);
}
ok(statAutoPresetsFor(null).map((p) => p.id).join() === "none" && statAutoPresetsFor("ไม่มี").map((p) => p.id).join() === "none", "ยังไม่มีอาชีพ/ไม่รู้จัก = แบบ none แบบเดียว");
ok(new Set(STAT_AUTO_PRESETS.map((p) => p.id)).size === STAT_AUTO_PRESETS.length, "รหัสแบบไม่ซ้ำ");
for (const p of STAT_AUTO_PRESETS) {
  const ks = Object.keys(p.w);
  ok(ks.every((k) => (STAT_KEYS as readonly string[]).includes(k)) && ks.every((k) => (p.w as Record<string, number>)[k] > 0), `${p.id}: น้ำหนักเป็นค่าที่มีจริงและเป็นบวก`, p.w);
  ok(Object.values(p.w).reduce((a, b) => a + (b ?? 0), 0) === 100, `${p.id}: น้ำหนักรวม 100`, p.w);
  ok(p.name.length > 0 && p.line.length > 0 && p.line.length <= 120 && !p.line.includes("—") && !p.name.includes("—"), `${p.id}: มีชื่อ + คำอธิบายบรรทัดเดียว (ไม่มี em dash)`, p.line.length);
  if (p.path) {
    const pd = PATHS.find((x) => x.id === p.path)!;
    ok(!!pd && pd.cls === p.cls, `${p.id}: สายเป็นของอาชีพเดียวกัน`);
    ok((p.w[pd.keystone.stat] ?? 0) > 0, `${p.id}: ลงค่าที่พาสซีฟสาย (${pd.keystone.stat}) ใช้`, p.w);
  }
}
// ค่าหลักของอาชีพได้น้ำหนักสูงสุด (สกิลสายทุกท่าคิดเป็น % ของพลังโจมตีหลัก)
const MAIN: Record<string, keyof Stats> = { muay: "str", twinblade: "str", gun: "dex", mage: "int", shaman: "int" };
for (const p of STAT_AUTO_PRESETS) {
  const m = MAIN[p.cls]; if (!m) continue;
  const top = Math.max(...Object.values(p.w).map((v) => v ?? 0));
  if (p.cls === "twinblade") ok((p.w.str ?? 0) >= top - 10, `${p.id}: STR ใกล้ค่าสูงสุด (ดาบคู่ AGI/STR)`, p.w);
  else ok((p.w[m] ?? 0) === top, `${p.id}: ${m} น้ำหนักสูงสุด`, p.w);
}
ok(!("agi" in STAT_AUTO_WEIGHTS.shaman), "หมอผีไม่ลง AGI (FLEE −100%)", STAT_AUTO_WEIGHTS.shaman);

// ---------- แผนถูกต้องทุกแบบ หลายสถานการณ์ ----------
const M = STAT_MAX;   // ตัวที่ค่าเกินเพดาน (ก่อนลดเพดาน) ต้องไม่ได้เพิ่ม
const starts: Stats[] = [base, { str: 40, agi: 12, vit: 30, int: 5, dex: 18, luk: 9 }, { str: M, agi: M - 1, vit: 5, int: M - 2, dex: M, luk: 60 }, { str: M, agi: M, vit: M, int: M, dex: M, luk: M - 1 }, { str: 150, agi: 120, vit: 5, int: 150, dex: 150, luk: 5 }];
for (const p of STAT_AUTO_PRESETS) for (const st of starts) for (const pts of [0, 1, 7, 50, 333, 1240, 99999]) {
  const r = planStatAuto(st, pts, p.cls === "none" ? null : p.cls, p.id);
  const spent = STAT_KEYS.reduce((a, k) => a + costOf(st[k], r.add[k]), 0);
  const tag = `${p.id} st=${STAT_KEYS.map((k) => st[k]).join("/")} pts=${pts}`;
  ok(r.preset.id === p.id, `${tag}: ใช้แบบที่ขอ`);
  ok(r.used === spent && r.used <= pts, `${tag}: ใช้แต้มตรงราคาจริงและไม่เกินที่มี`, [r.used, spent]);
  ok(STAT_KEYS.every((k) => r.add[k] >= 0 && (r.add[k] === 0 || st[k] + r.add[k] <= STAT_MAX)), `${tag}: ไม่เกินเพดาน ${STAT_MAX}`, r.add);
  ok(STAT_KEYS.every((k) => (p.w[k] ?? 0) > 0 || r.add[k] === 0), `${tag}: ไม่ลงค่าที่แบบไม่ได้เน้น`, r.add);
  const left = pts - r.used;
  ok(STAT_KEYS.every((k) => !(p.w[k] ?? 0) || st[k] + r.add[k] >= STAT_MAX || statCost(st[k] + r.add[k]) > left), `${tag}: แจกจนแต้มไม่พอขั้นถัดไปของทุกค่าที่เน้น`, [left, r.add]);
}
{   // จากค่าเริ่ม: ค่าหลักของแบบได้มากสุด
  for (const p of STAT_AUTO_PRESETS) {
    const r = planStatAutoWeights(base, 600, p.w);
    const top = [...STAT_KEYS].sort((a, b) => (p.w[b] ?? 0) - (p.w[a] ?? 0))[0];
    ok(STAT_KEYS.every((k) => r.add[top] >= r.add[k]), `${p.id}: ค่าหลัก ${top} ได้มากสุด`, r.add);
  }
}

// ---------- เลือกแบบ (server ไม่เชื่อ client) ----------
ok(defaultStatAutoPreset("muay", null).id === "muay" && defaultStatAutoPreset("muay", "muay_tiger").id === "muay_tiger", "แบบเริ่มต้น = สายที่เลือก ไม่งั้นแบบพื้นฐาน");
ok(defaultStatAutoPreset("gun", "mage_arch").id === "gun", "สายของอาชีพอื่น = แบบพื้นฐานของอาชีพตัวเอง");
ok(defaultStatAutoPreset("shaman", null).id === "shaman" && defaultStatAutoPreset(null, null).id === "none", "หมอผี/ไม่มีอาชีพ มีแบบของตัวเอง");
ok(resolveStatAutoPreset("muay", null, "muay_kacha").id === "muay_kacha", "ขอแบบสายของอาชีพตัวเองก่อนถึงสายได้ (วางแผนล่วงหน้า)");
ok(resolveStatAutoPreset("muay", "muay_chi", "mage_arch").id === "muay_chi", "ขอแบบของอาชีพอื่น = ใช้แบบเริ่มต้น");
ok(resolveStatAutoPreset("mage", null, 42).id === "mage" && resolveStatAutoPreset("mage", null, "__proto__").id === "mage", "ค่าขยะ = แบบเริ่มต้น");
ok(planStatAuto(base, 100, "shaman").add.str === 0, "หมอผีไม่ตกไปใช้แบบ STR/AGI/VIT (บั๊กเดิม: ลงแต่สามค่าบน)", planStatAuto(base, 100, "shaman").add);
{   // ของเดิม (ไม่ส่ง preset) ยังทำงานเหมือนเดิมกับแบบพื้นฐาน
  for (const c of ["muay", "twinblade", "gun", "mage"]) ok(JSON.stringify(planStatAuto(base, 200, c).add) === JSON.stringify(planStatAutoWeights(base, 200, STAT_AUTO_WEIGHTS[c]).add), `${c}: ไม่ส่ง preset = แบบพื้นฐาน`);
}

// ---------- server ใช้แผนเดียวกับที่ผู้เล่นเห็น ----------
for (const p of STAT_AUTO_PRESETS) {
  const cls = p.cls === "none" ? null : p.cls, st: Stats = { ...base, str: 22, luk: 13 }, pts = 211;
  const shown = planStatAuto(st, pts, cls, p.id, null);   // ฝั่ง client (หน้ายืนยัน)
  const expect: Partial<Stats> = {}; for (const k of STAT_KEYS) if (shown.add[k] > 0) expect[k] = shown.add[k];
  const srv = planStatAuto({ ...st }, pts, cls, p.id, null);   // ฝั่ง server (ค่าเดิม)
  ok(statAutoMatches(srv.add, expect) && srv.used === shown.used, `${p.id}: server คิดแผนตรงกับที่พรีวิว`);
  const after = { ...st }; for (const k of STAT_KEYS) after[k] += srv.add[k];
  ok(STAT_KEYS.every((k) => after[k] === st[k] + (expect[k] ?? 0)), `${p.id}: ค่าหลังอัพ = ค่าเดิม + ที่พรีวิวเป๊ะ`);
  const moved = planStatAuto({ ...st, [Object.keys(p.w)[0]]: st[Object.keys(p.w)[0] as keyof Stats] + 9 }, pts - 20, cls, p.id, null);   // ค่า/แต้มเปลี่ยนระหว่างรอ
  ok(!statAutoMatches(moved.add, expect), `${p.id}: ค่าเปลี่ยนระหว่างรอ = ไม่ตรง (server ไม่อัพ)`);
}
ok(!statAutoMatches(planStatAuto(base, 50, "muay").add, null) && !statAutoMatches(planStatAuto(base, 50, "muay").add, []) && !statAutoMatches(planStatAuto(base, 50, "muay").add, { ...planStatAuto(base, 50, "muay").add, hp: 1 }), "expect รูปแบบผิด = ไม่ตรง");
ok(!statAutoMatches(planStatAuto(base, 50, "muay").add, { str: "12" }), "expect เป็นข้อความ = ไม่ตรง");
ok(statAutoSummary({ ...base, str: 3, agi: 0, vit: 1, int: 0, dex: 0, luk: 0 } as Stats) === "STR +3 · VIT +1", "ข้อความสรุป");
{   // MapRoom ตรวจ expect และส่ง preset/สายจริง
  const src = readFileSync("server/src/MapRoom.ts", "utf8");   // รันจากรากโปรเจกต์
  const i = src.indexOf('case "stat_auto"'), body = src.slice(i, src.indexOf("case \"auto_equip\"", i));
  ok(i > 0 && body.includes("msg.preset") && body.includes("statAutoMatches(plan.add, msg.expect)") && body.includes("chosenPathOf"), "MapRoom stat_auto ใช้ preset + ตรวจ expect + สายที่เลือก");
  ok(body.indexOf("statAutoMatches") < body.indexOf("p.points -= plan.used"), "ตรวจ expect ก่อนหักแต้ม");
}
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
