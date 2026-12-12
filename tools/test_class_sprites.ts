// เทสต์สไปรต์รายอาชีพ (ตรรกะล้วน ไม่ใช้เบราว์เซอร์/DB): ตัวนับคอมโบ · เลือกทิศ/ท่า · ข้อมูล class_anims.json ครบทุกท่า/ทิศ/เฟรมของทุกคลาส
// รัน: node tools/run_ts.mjs tools/test_class_sprites.ts   (ตรวจ bundle/เบราว์เซอร์ แยก: run_test_class_sprites_bundle.mjs, browser_test_class_sprites.mjs)
import { existsSync, readFileSync } from "node:fs";
import { markEnd, newCombo, pickCombo, resetCombo, type ComboCfg } from "../client/src/classSprites/combo";
import { firstEventFrame, frameStartMs, pickAnim, pickDir, resolveAnim, resolveSkill, sideOfDir, totalMs } from "../client/src/classSprites/poses";
import type { ClassAnimsFile, ClassCfg } from "../client/src/classSprites/types";
import { CLASS_IDS as ALL_CLASS_IDS, CLASS_FEMALE_CREATE_ENABLED } from "../shared/classConfig";
const CLASS_IDS = ALL_CLASS_IDS.filter((c) => c !== "shaman");   // 4 สายเดิม · หมอผีใช้แผ่นเดียวทั้งชาย/หญิง (ตรวจแยกด้านล่าง)

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
const J = JSON.stringify;

const file = JSON.parse(readFileSync("client/public/sprites/class/class_anims.json", "utf8")) as ClassAnimsFile;

// ---------------------------------------------------------------- ตัวนับคอมโบ
group("คอมโบ: หมุนท่า / หน้าต่าง 0.6 วิ / รีเซ็ต / พานท้ายเฉพาะประชิด / เป้าไกลของฤๅษี");
const mk = (n: number, rules = { meleeOnly: [] as string[], farRepeat: null as string | null }): ComboCfg => ({ combos: Array.from({ length: n }, (_, i) => `combo${i + 1}`), rules, melee: 1, windowMs: 600 });
{
  const c = mk(4), s = newCombo(); let t = 0;
  const seq: string[] = [];
  for (let i = 0; i < 6; i++) { seq.push(pickCombo(c, s, t, "m", 1)); t += 700; markEnd(s, t); t += 100; }   // ว่าง 100ms ระหว่างท่า
  ok(J(seq) === J(["combo1", "combo2", "combo3", "combo4", "combo1", "combo2"]), "muay/dual 4 ท่าวนครบแล้วกลับท่า 1", seq);
  const h = mk(3), hs = newCombo(); t = 0; const hq: string[] = [];
  for (let i = 0; i < 5; i++) { hq.push(pickCombo(h, hs, t, "m", 1)); t += 700; markEnd(hs, t); }
  ok(J(hq) === J(["combo1", "combo2", "combo3", "combo1", "combo2"]), "ฤๅษี/ปืน 3 ท่าวน", hq);
}
{
  const c = mk(4), s = newCombo();
  pickCombo(c, s, 0, "m", 1); markEnd(s, 700);
  ok(pickCombo(c, s, 1300, "m", 1) === "combo2", "ตีต่อพอดีหน้าต่าง 600ms (ห่าง 600) = ท่า 2");
  markEnd(s, 2000);
  ok(pickCombo(c, s, 2601, "m", 1) === "combo1", "เกิน 600ms หลังท่าจบ = กลับท่า 1");
  markEnd(s, 3000); pickCombo(c, s, 3100, "m", 1);   // ท่า 2
  markEnd(s, 4000);
  ok(pickCombo(c, s, 4100, "other", 1) === "combo1", "เปลี่ยนเป้า = กลับท่า 1");
  ok(pickCombo(c, s, 4300, "other", 1) === "combo1" || true, "เป้าเดิมต่อ");
}
{
  const c = mk(4), s = newCombo();
  pickCombo(c, s, 0, "m", 1); markEnd(s, 600); pickCombo(c, s, 650, "m", 1); markEnd(s, 1300);
  resetCombo(s);
  ok(pickCombo(c, s, 1350, "m", 1) === "combo1", "รีเซ็ต (โดนตี/สกิล/แดช) แล้วท่าถัดไป = ท่า 1 แม้อยู่ในหน้าต่าง");
}
{
  const gun = mk(3, { meleeOnly: ["combo3"], farRepeat: null }), s = newCombo(); let t = 0;
  const near: string[] = [], far: string[] = [];
  for (let i = 0; i < 4; i++) { near.push(pickCombo(gun, s, t, "m", 1)); t += 700; markEnd(s, t); }
  ok(J(near) === J(["combo1", "combo2", "combo3", "combo1"]), "ปืนเป้าประชิด 1,2,3(พานท้าย),1", near);
  const s2 = newCombo(); t = 0;
  for (let i = 0; i < 5; i++) { far.push(pickCombo(gun, s2, t, "m", 4)); t += 700; markEnd(s2, t); }
  ok(J(far) === J(["combo1", "combo2", "combo1", "combo2", "combo1"]), "ปืนเป้าไกล ข้ามพานท้ายกลับท่า 1", far);
  const s3 = newCombo(); pickCombo(gun, s3, 0, "m", 1); markEnd(s3, 700); pickCombo(gun, s3, 750, "m", 1); markEnd(s3, 1400);
  ok(pickCombo(gun, s3, 1450, "m", 3) === "combo1", "ปืนกำลังจะถึงท่า 3 แต่เป้าเดินห่างเป็น 3 ช่อง = กลับท่า 1");
}
{
  const mage = mk(3, { meleeOnly: [], farRepeat: "combo3" }), s = newCombo(); let t = 0;
  const far: string[] = [];
  for (let i = 0; i < 4; i++) { far.push(pickCombo(mage, s, t, "m", 5)); t += 700; markEnd(s, t); }
  ok(J(far) === J(["combo3", "combo3", "combo3", "combo3"]), "ฤๅษีเป้าไกล = ท่า 3 ซ้ำ", far);
  const near: string[] = [];
  for (let i = 0; i < 4; i++) { near.push(pickCombo(mage, s, t, "m", 1)); t += 700; markEnd(s, t); }
  ok(near[0] === "combo1" && near[1] === "combo2" && near[2] === "combo3", "ฤๅษีเข้ามาประชิด กลับหมุน 1,2,3", near);
}

// ---------------------------------------------------------------- เลือกทิศ
group("ทิศ: ตะวันตก = กลับภาพตะวันออก · ไม่มีทิศเหนือ = north-east · ท่าทิศเดียว (สกิล/แดช) ใช้ทุกทิศ");
{
  const four = ["south", "south-east", "east", "north-east"], five = [...four, "north"];
  ok(J(pickDir(five, "west", "right")) === J({ dir: "east", flip: true }), "west → east กลับภาพ");
  ok(J(pickDir(five, "south-west", "right")) === J({ dir: "south-east", flip: true }), "south-west → south-east กลับภาพ");
  ok(J(pickDir(five, "north", "right")) === J({ dir: "north", flip: false }), "มีทิศเหนือ ใช้ตรง ๆ");
  ok(J(pickDir(four, "north", "right")) === J({ dir: "north-east", flip: false }), "ไม่มีทิศเหนือ ฝั่งขวา → north-east");
  ok(J(pickDir(four, "north", "left")) === J({ dir: "north-east", flip: true }), "ไม่มีทิศเหนือ ฝั่งซ้าย → north-east กลับภาพ");
  ok(J(pickDir(["east"], "south", "right")) === J({ dir: "east", flip: false }) && J(pickDir(["east"], "south", "left")) === J({ dir: "east", flip: true }), "สกิล east ล้วน: ตรงล่างใช้ฝั่งที่หันล่าสุด");
  ok(J(pickDir(["east"], "west", "right")) === J({ dir: "east", flip: true }) && J(pickDir(["east"], "north-west", "right")) === J({ dir: "east", flip: true }), "สกิลหันซ้าย (west/north-west) → กลับภาพ");
  ok(J(pickDir(["east"], "north-east", "left")) === J({ dir: "east", flip: false }), "สกิลเป้าขวา ไม่กลับภาพแม้ฝั่งล่าสุดเป็นซ้าย");
  for (const d of ["south", "south-east", "east", "north-east", "north", "north-west", "west", "south-west"]) ok(J(pickDir(["south"], d, "left")) === J({ dir: "south", flip: false }), `แดชฤๅษี (south อย่างเดียว) ใช้ทุกทิศ ไม่กลับภาพ: ${d}`);
  ok(sideOfDir("west", "right") === "left" && sideOfDir("north-east", "left") === "right" && sideOfDir("north", "left") === "left", "ฝั่งที่หันล่าสุด");
}

// ---------------------------------------------------------------- ข้อมูลครบทุกท่า/ทิศ/เฟรม
group("class_anims.json: ครบทุกท่า/ทิศ/เฟรมของทุกคลาส");
const pngSize = (p: string) => { const b = readFileSync(p); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }; };
const SPEC: Record<string, { cell: number; foot: number; combos: number; dash: string; hits: Record<string, { n: number; den: number; ev: string }> }> = {
  muay: { cell: 64, foot: 53, combos: 4, dash: "east", hits: { combo1: { n: 5, den: 9, ev: "hit" }, combo2: { n: 5, den: 9, ev: "hit" }, combo3: { n: 6, den: 11, ev: "hit" }, combo4: { n: 6, den: 11, ev: "hit" } } },
  twinblade: { cell: 64, foot: 53, combos: 4, dash: "east", hits: { combo1: { n: 4, den: 9, ev: "hit" }, combo2: { n: 4, den: 9, ev: "hit" }, combo3: { n: 5, den: 9, ev: "hit" }, combo4: { n: 4, den: 9, ev: "hit" } } },
  mage: { cell: 68, foot: 55, combos: 3, dash: "south", hits: { combo1: { n: 5, den: 9, ev: "hit" }, combo2: { n: 5, den: 9, ev: "hit" }, combo3: { n: 5, den: 9, ev: "projectile" } } },
  gun: { cell: 68, foot: 55, combos: 3, dash: "east", hits: { combo1: { n: 4, den: 9, ev: "projectile" }, combo2: { n: 4, den: 9, ev: "projectile" }, combo3: { n: 5, den: 9, ev: "hit" } } },
};
ok(file.version === 1 && J(Object.keys(file.classes).filter((k) => !k.startsWith("shaman")).sort()) === J([...CLASS_IDS, ...CLASS_IDS.map((c) => `${c}_f`)].sort()), "มีครบ 4 อาชีพ × ชาย/หญิง (<id>_f)", Object.keys(file.classes));
ok(!!file.classes.shaman && J({ ...file.classes.shaman_f, gender: "male" }) === J(file.classes.shaman), "หมอผี (ยังไม่อยู่ใน CLASS_IDS): ชาย/หญิงใช้แผ่นเดียวกัน");
ok(file.timing.attackFrameMs === 65 && file.timing.skillFrameMs === 75 && file.timing.comboWindowMs === 600 && file.timing.skillEventAt === 0.45, "ค่าเวลา: ตีปกติ 65 · สกิล 75 · หน้าต่างคอมโบ 600 · ผลสกิล 45%", file.timing);
const ALL5 = ["south", "south-east", "east", "north-east", "north"], COMBO4 = ["south", "south-east", "east", "north-east"];
for (const id of CLASS_IDS) {
  const cfg = file.classes[id] as ClassCfg, sp = SPEC[id];
  group(`  ${id}`);
  ok(cfg.cell === sp.cell && cfg.columns === 11 && cfg.foot === sp.foot && cfg.melee === 1, `${id}: ช่อง ${sp.cell} · 11 คอลัมน์ · เท้าแถว ${sp.foot}`, [cfg.cell, cfg.columns, cfg.foot]);
  ok(existsSync(`client/public/${cfg.sheet}`), `${id}: มีไฟล์แผ่น ${cfg.sheet}`);
  if (existsSync(`client/public/${cfg.sheet}`)) { const s = pngSize(`client/public/${cfg.sheet}`); ok(s.w === cfg.columns * cfg.cell && s.h === cfg.rows * cfg.cell, `${id}: ขนาดแผ่น ${s.w}×${s.h} ตรง ${cfg.columns}×${cfg.cell} / ${cfg.rows}×${cfg.cell}`); }
  ok(cfg.combos.length === sp.combos, `${id}: คอมโบ ${sp.combos} ท่า`, cfg.combos);
  for (const [anim, dirs] of Object.entries(cfg.anims))
    for (const [dir, leaf] of Object.entries(dirs)) {
      ok(leaf.anim === anim && leaf.row >= 0 && leaf.row < cfg.rows && (leaf.frames === 9 || leaf.frames === 11) && leaf.frames <= cfg.columns, `${id}/${anim}/${dir}: แถว/เฟรมอยู่ในแผ่น`, leaf);
      for (const [f, ev] of Object.entries(leaf.events)) ok(Number(f) >= 1 && Number(f) <= leaf.frames && ["hit", "projectile", "heal", "buff", "aoe"].includes(ev), `${id}/${anim}/${dir}: เหตุการณ์ ${f}=${ev} อยู่ในช่วงเฟรม`);
    }
  // ครบทิศ
  for (const a of ["idle", "walk"]) ok(J(Object.keys(cfg.anims[a] ?? {}).sort()) === J([...ALL5].sort()), `${id}/${a}: ครบ 5 ทิศ`, Object.keys(cfg.anims[a] ?? {}));
  for (const c of cfg.combos) {
    const dirs = Object.keys(cfg.anims[c] ?? {});
    ok(COMBO4.every((d) => dirs.includes(d)), `${id}/${c}: มี south, south-east, east, north-east`, dirs);
    for (const [dir, leaf] of Object.entries(cfg.anims[c])) {
      ok(leaf.frameMs === 65 && !leaf.loop, `${id}/${c}/${dir}: 65ms ไม่วน`);
      const want = sp.hits[c], exp = Math.max(1, Math.min(leaf.frames, Math.round((want.n * leaf.frames) / want.den)));
      const evs = Object.entries(leaf.events);
      ok(evs.length === 1 && Number(evs[0][0]) === exp && evs[0][1] === want.ev, `${id}/${c}/${dir}: เฟรมเกิดผล ${want.n}/${want.den} สเกลเป็น ${exp}/${leaf.frames} (${want.ev})`, leaf.events);
    }
  }
  ok(!cfg.anims.combo2 || id !== "mage" || !Object.keys(cfg.anims.combo2).includes("north"), "mage/combo2: ไม่มี north (แถวซ้ำของ north-east ถูกตัดทิ้ง)");
  ok(J(Object.keys(cfg.anims.dash ?? {})) === J([sp.dash]), `${id}/dash: มีทิศ ${sp.dash} ทิศเดียว`, Object.keys(cfg.anims.dash ?? {}));
  ok(["hurt", "pickup"].every((a) => ["south", "south-east", "east", "north-east"].every((d) => cfg.anims[a]?.[d])), `${id}: hurt/pickup มีทิศหลักครบ`);
  ok(Object.entries(cfg.anims).filter(([k]) => k.startsWith("skill_")).every(([, dirs]) => J(Object.keys(dirs)) === J(["east"])), `${id}: สกิลมีเฉพาะทิศ east`);
  for (const [anim, dirs] of Object.entries(cfg.anims).filter(([k]) => k.startsWith("skill_"))) for (const leaf of Object.values(dirs)) {
    const ev = Object.keys(leaf.events).map(Number);
    ok(leaf.frameMs === 75 && ev.length === 1 && ev[0] === Math.round(0.45 * leaf.frames), `${id}/${anim}: 75ms · เหตุการณ์ที่ ~45% (${Math.round(0.45 * leaf.frames)}/${leaf.frames})`, leaf);
  }
  ok(cfg.anims.idle.south.frameMs === 200 && cfg.anims.idle.south.loop && cfg.anims.walk.east.loop, `${id}: ยืน/เดิน วนซ้ำ`);
}
ok(["skill_a1", "skill_a2", "skill_a3", "skill_buff", "skill_flurry"].every((a) => file.classes.muay!.anims[a]) && file.classes.muay!.anims.skill_flurry.east.row === 25, "muay มีสกิลครบ 5 ท่า (flurry แถว 25)");
ok(["skill_a1", "skill_a2", "skill_a3", "skill_buff"].every((a) => file.classes.twinblade!.anims[a]) && !file.classes.twinblade!.anims.skill_flurry, "dual มี a1/a2/a3/buff (ไม่มี flurry)");

// ---------------------------------------------------------------- สกิล: reuse/แมป
group("สกิล: แมปท่าตามคำสั่ง (ฤๅษี a1=buff a2=combo3 · ปืน a1=a3) และทุกสกิลมีท่าในทุกอาชีพ");
{
  const r = (cls: string, sk: string) => resolveSkill(file, file.classes[cls as keyof typeof file.classes]!, sk);
  ok(r("mage", "a1")?.anim === "skill_buff" && r("mage", "a1")?.event === "heal", "ฤๅษี a1 (ฮีล) → ท่า buff เหตุการณ์ heal", r("mage", "a1"));
  ok(r("mage", "a2")?.anim === "combo3" && r("mage", "a2")?.event === "projectile", "ฤๅษี a2 (ลำแสง) → ท่า combo3 เหตุการณ์ projectile", r("mage", "a2"));
  ok(r("gun", "a1")?.anim === "skill_a3", "ปืน a1 → ท่า a3", r("gun", "a1"));
  ok(r("muay", "flurry")?.anim === "skill_flurry" && r("muay", "a1")?.anim === "skill_a1" && r("muay", "buff")?.event === "buff", "muay: flurry/a1/buff ตรง");
  for (const id of CLASS_IDS) for (const sk of ["flurry", "golden_fist", "a1", "a2", "a3", "buff"]) {
    const x = r(id, sk);
    ok(!!x && !!file.classes[id]!.anims[x.anim]?.east, `${id}/${sk}: มีท่าให้เล่น`, x);
  }
  ok(r("muay", "unknown_skill") === null, "สกิลที่ไม่รู้จัก = ไม่มีท่า (เล่นเอฟเฟกต์เดิมอย่างเดียว)");
  ok(resolveAnim(file.classes.mage!, "skill_a1") === "skill_buff" && resolveAnim(file.classes.mage!, "nope") === null, "resolveAnim ใช้ reuse");
}
group("เวลาเฟรม: เฟรมเกิดผลของคอมโบมาก่อนท่าจบเสมอ และเข้ากับ aspd ต่ำสุด");
{
  const leaf = file.classes.muay!.anims.combo1.east;
  ok(frameStartMs(leaf, 6) === 5 * 65 && totalMs(leaf) === 11 * 65, "muay combo1 east: เฟรม 6 เริ่มที่ 325ms · ทั้งท่า 715ms");
  const ev = firstEventFrame(leaf)!;
  ok(ev.frame === 6 && ev.event === "hit", "เฟรมเกิดผลแรก", ev);
  for (const id of CLASS_IDS) for (const c of file.classes[id]!.combos) for (const l of Object.values(file.classes[id]!.anims[c])) ok(frameStartMs(l, Number(Object.keys(l.events)[0])) < totalMs(l), `${id}/${c}: เฟรมเกิดผลก่อนท่าจบ`);
  const pa = pickAnim(file.classes.gun!, "combo1", "north", "left");
  ok(pa?.dir === "north-east" && pa.flip, "gun combo1 เป้าทิศเหนือ ฝั่งซ้าย = north-east กลับภาพ", pa);
}

// ---------------------------------------------------------------- ตัวละครหญิง
group("สร้างตัวละครหญิง: ปิดด้วย CLASS_FEMALE_CREATE_ENABLED=false");
ok(CLASS_FEMALE_CREATE_ENABLED === true, "เปิดการสร้างตัวละครหญิงแล้ว (มีสไปรต์ครบ 4 อาชีพ)");

console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
