// ทดสอบตำหนักปู่ร้อยพระ: ข้อมูลบอส/ดัน/พระเครื่อง/แผนท่า (ไม่ต้องเปิดเซิร์ฟ) · npx tsx tools/test_puroi_dungeon.ts
import { ITEMS } from "../shared/items";
import { EQUIP, gearOf, slotsFor } from "../shared/equipment";
import { MOBS, minionTypesOf } from "../shared/game";
import { DUNGEON_DEFS, dungeonByMap, isDungeonMap } from "../shared/dungeon";
import { BOSS_CFGS, BOSS_SKILL, bossCfgFor, inBossShape, mulberry32, planBossCast, PUROI_TIERS, isPuroiCfg, puroiTierOf } from "../shared/bossSkills";
import { PUROI_AMULETS, PUROI_AMULET_BY_ITEM, PUROI_PITY_RUNS, PUROI_RATE, emptyPuroiAbil, puroiAbilOf, puroiApplyAbil, puroiDupBlocked, puroiGcLines, puroiRoll, rollPuroiAmulet, type PuroiTierKey } from "../shared/puroiAmulets";
import { plukFields, rollJson, sanitizeRoll } from "../shared/gearRoll";
import { gcApplyFx, emptyGcFx } from "../shared/cardGachaConfig";
import { getMap, MOB_ID } from "../shared/map";
import { DEBUFF_KINDS } from "../shared/effectConfig";

let pass = 0, fail = 0;
const ok = (c: unknown, msg: string, extra?: unknown) => { if (c) pass++; else { fail++; console.log("ไม่ผ่าน:", msg, extra ?? ""); } };

// ---- ดัน + แมพ ----
const def = DUNGEON_DEFS.puroi;
ok(def && def.mapId === "puroi-boss" && def.name === "ตำหนักปู่ร้อยพระ", "ดันเจี้ยน puroi ลงทะเบียน");
ok(def.tiers.map((t) => t.minLevel).join() === "90,140,190,240", "เลเวล 4 ระดับ 90/140/190/240");
ok(isDungeonMap("puroi-boss") && dungeonByMap("puroi-boss")?.key === "puroi", "แมพเป็นดันเจี้ยน");
const gm = getMap("puroi-boss");
ok(gm.id === "puroi-boss", "getMap คืนแมพลานบอส", gm.id);
ok(MOB_ID["puroi-boss"] === "puroi_boss_easy" && !!gm.zones["puroi_boss_easy"], "บอสอยู่ใน spawns ของแมพ");
ok(gm.isWalkable(24, 15) && gm.isWalkable(24, 23), "จุดบอส/จุดเริ่มเดินได้");
ok(isDungeonMap("chalawan-boss"), "ชาละวันเปิดแล้ว (แพ็ก dungeon_chalawan)");

// ---- บอส ----
for (const k of ["easy", "normal", "hard", "hell"] as const) {
  const m = MOBS[`puroi_boss_${k}`], c = BOSS_CFGS[`puroi_${k}`];
  ok(m?.bossFight && m.boss && m.exp === 0 && !m.drop, `บอส ${k} เป็นบอสสกิล ไม่ให้ EXP/ของ`);
  ok(m.maxHp === PUROI_TIERS[k].hp, `เลือดบอส ${k} ตามที่ผู้ใช้เลือก`, m.maxHp);
  ok(bossCfgFor(m && `puroi_boss_${k}`) === c && isPuroiCfg(c) && puroiTierOf(c) === PUROI_TIERS[k], `ชุดสกิล ${k}`);
  ok(MOBS[`puroi_ghost_${k}`]?.minion && MOBS[`puroi_ghost_${k}`].exp === 0, `ผีพราย ${k} เป็นลูกน้อง`);
}
ok([2_500_000, 7_000_000, 11_400_000, 15_500_000].join() === (["easy", "normal", "hard", "hell"] as const).map((k) => PUROI_TIERS[k].hp).join(), "เลือด 2.5M/7M/11.4M/15.5M");
ok(PUROI_TIERS.easy.deathPct === 30 && !PUROI_TIERS.normal.deathPct, "ง่ายตายที่ 30% (ไม่มีเฟส 3)");
ok(minionTypesOf("puroi_boss_hell").length === 4 + 8, "client โหลดภาพผีพราย 4 + พระคุ้มกาย 8", minionTypesOf("puroi_boss_hell").length);
ok(DEBUFF_KINDS.includes("silence") && DEBUFF_KINDS.includes("heal_cut"), "สถานะใหม่ silence/heal_cut");

// ---- แผนท่าทุกท่า ทุกระดับ ----
const ctxOf = (k: string, speed = 1) => ({ bx: 784, by: 496, tx: 900, ty: 640, rnd: mulberry32(7), element: "dark" as const, aggro: { x: 700, y: 600 }, far: { x: 1200, y: 760 }, others: [{ x: 900, y: 640 }], walk: (x: number, y: number) => gm.isWalkable(Math.floor(x / 32), Math.floor(y / 32)), speed, bossMaxHp: PUROI_TIERS[k as PuroiTierKey].hp, tier: PUROI_TIERS[k as PuroiTierKey] });
const ids = Object.keys(BOSS_SKILL).filter((s) => s.startsWith("pr_"));
ok(ids.length === 12, "12 ท่า", ids.length);
for (const k of ["easy", "normal", "hard", "hell"]) for (const id of ids) {
  let plan;
  try { plan = planBossCast(id, ctxOf(k), BOSS_CFGS[`puroi_${k}`]); } catch (e) { ok(false, `วางแผน ${id} ${k}`, String(e)); continue; }
  const dmg = plan.shapes.filter((s) => s.hits.length);
  ok(dmg.every((s) => s.hits.every((h) => h.at - s.showAt >= 250)), `${id} ${k}: วงเตือนขึ้นก่อนโดนอย่างน้อย 0.25 วิ`);
  ok(plan.durMs >= Math.max(0, ...plan.shapes.flatMap((s) => s.hits.map((h) => h.at))), `${id} ${k}: ท่าจบหลังจังหวะโดนสุดท้าย`);
  ok(plan.durMs < 8000, `${id} ${k}: ท่าไม่ยาวเกิน`, plan.durMs);
}
const throwHell = planBossCast("pr_throw", ctxOf("hell"), BOSS_CFGS.puroi_hell), throwN = planBossCast("pr_throw", ctxOf("normal"), BOSS_CFGS.puroi_normal);
ok(throwHell.shapes.length === 16 && throwN.shapes.length === 8, "ปาพระ: นรก 2 รอบ (16 แนว) ปกติ 8 แนว");
ok(throwN.shapes.filter((s) => s.fx === "burn").length === 1 && throwN.shapes.filter((s) => s.fx === "silence").length === 1 && throwN.shapes.filter((s) => s.fx === "slow30").length === 1, "พระแดงเผา ม่วงเงียบ ฟ้าช้า อย่างละองค์");
const hard = planBossCast("pr_strike", ctxOf("hard"), BOSS_CFGS.puroi_hard), norm = planBossCast("pr_strike", ctxOf("normal"), BOSS_CFGS.puroi_normal);
ok(norm.shapes[0].hits[0].at - hard.shapes[0].hits[0].at === 100, "ยาก: วงเตือนสั้นลง 0.1 วิ");
const rage = planBossCast("pr_rage", ctxOf("normal", 0.77), BOSS_CFGS.puroi_normal);
ok(rage.shapes.length === 3 && rage.shapes.every((s) => s.shape.k === "g"), "สร้อยพระคลั่ง 3 วงมีช่องว่าง");
{ const g = rage.shapes[2].shape as Extract<typeof rage.shapes[0]["shape"], { k: "g" }>, mid = (g.r0 + g.r1) / 2, PY = g.py ?? 0.62;
  ok(!inBossShape(g, g.x + Math.cos(g.ga) * mid, g.y + Math.sin(g.ga) * mid * PY), "ยืนในช่องว่าง = ไม่โดน");
  ok(inBossShape(g, g.x + Math.cos(g.ga + Math.PI) * mid, g.y + Math.sin(g.ga + Math.PI) * mid * PY), "ฝั่งตรงข้ามช่องว่าง = โดน"); }
const heal = planBossCast("pr_heal", ctxOf("normal"), BOSS_CFGS.puroi_normal);
ok(heal.extra.cutNeed === Math.round(7_000_000 * 0.05) && heal.extra.stunCut, "ร่ายฮีล: เกจขัด 5% เลือดบอส + มึนขัดได้", heal.extra.cutNeed);
const sum = planBossCast("pr_summon", ctxOf("hard"), BOSS_CFGS.puroi_hard);
ok(sum.extra.acts?.find((a) => a.k === "summon")?.pts?.length === 5, "ยาก: ผีพราย 5 ตัว");
ok(planBossCast("pr_summon", ctxOf("normal"), BOSS_CFGS.puroi_normal).extra.acts?.find((a) => a.k === "summon")?.pts?.length === 3, "ปกติ: ผีพราย 3 ตัว");
const jump = planBossCast("pr_jump", ctxOf("normal"), BOSS_CFGS.puroi_normal);
ok(jump.extra.acts?.[0]?.k === "jump" && Math.abs((jump.shapes[0].shape as { x: number }).x - 1200) < 1, "กระโดดทุบเป้าคนไกลสุด");

// ---- พระเครื่อง ----
ok(PUROI_AMULETS.length === 32, "พระ 8 ชนิด × 4 ระดับ", PUROI_AMULETS.length);
for (const d of PUROI_AMULETS) {
  ok(ITEMS[d.item]?.kind === "equip" && EQUIP[d.item]?.slot === "accessory", `${d.item} เป็นของประดับ`);
  ok(slotsFor(d.item).join() === "acc1,acc2", `${d.item} ใส่ช่องประดับ`);
  ok(EQUIP[d.item].level === d.level, `${d.item} เลเวลที่ใส่ได้`);
  const rr = puroiRoll(d.item, mulberry32(d.item.length * 7)), fx = emptyGcFx(), lines = puroiGcLines(d.item, rr);
  ok(lines.length === 1 && lines.every((l) => gcApplyFx(fx, l)), `${d.item} ออปชั่นประจำพระอ่านได้`, lines);
  ok(d.abil.length === 2 && d.abil.every(([e, v]) => puroiApplyAbil(emptyPuroiAbil(), e, v)), `${d.item} ความสามารถ 2 อย่างรู้จักทุกอย่าง`, d.abil);
  ok(rr.q === d.q && rr.m === 1 && rr.x.length === d.rows && new Set(rr.x.map((l) => l.k)).size === d.rows, `${d.item} คุณภาพ/ออปชั่นสุ่ม ${d.rows} แถวไม่ซ้ำ`, rr);
  ok(!!rr.pa && rr.pa.mv >= d.main[1] && rr.pa.mv <= d.main[2] && rr.pa.b >= d.base[1] && rr.pa.b <= d.base[2] && rr.pa.s >= d.sig[1] && rr.pa.s <= d.sig[2], `${d.item} ค่าสุ่มอยู่ในช่วงแพ็ก`, rr.pa);
  ok(rr.x.every((l) => l.v >= 1 && l.v <= (l.k === "atkPct" ? d.rowMax[1] : d.rowMax[0])), `${d.item} ออปชั่นสุ่มไม่เกินเพดาน`, rr.x);
}
{   // ค่าหลัก/สเตตัสพื้นฐานของชิ้นเข้า gearOf · roll ผ่าน DB (sanitizeRoll/rollJson) ไม่หาย · รีออฟ (plukFields) ไม่ล้าง
  const it = "amulet_pr_red_hell", d = PUROI_AMULET_BY_ITEM.get(it)!, r = puroiRoll(it, () => 0);
  ok(d.main[0] === "ATK" && d.main[1] === 80 && d.main[2] === 90 && d.base[0] === "STR" && d.sig[0] === "ดาเมจกับบอส" && d.sig[2] === 14 && d.rows === 4, "พระผงเพลิงกาฬ นรก ตามแพ็ก 3", d);
  const g = gearOf({ acc1: it }, {}, EQUIP, false, { acc1: r });
  ok(g.atk === r.pa!.mv && g.bonus.str >= r.pa!.b, "gearOf: ATK = ค่าหลักของชิ้น · STR พื้นฐานของชิ้น", { atk: g.atk, mv: r.pa!.mv, str: g.bonus.str });
  ok(gearOf({ acc1: it }, {}, EQUIP, false, {}).atk === 90 && EQUIP[it].atk === 90, "ไม่มี roll = ค่าสูงสุด และตาราง EQUIP ไม่ถูกแก้");
  const back = sanitizeRoll(rollJson(r));
  ok(!!back?.pa && back.pa.mv === r.pa!.mv && back.pa.b === r.pa!.b && back.pa.s === r.pa!.s && back.x.length === 4, "roll ผ่านฐานข้อมูลแล้วค่าพระไม่หาย", back);
  ok(JSON.stringify(plukFields(r).pa) === JSON.stringify(r.pa), "รีออฟ/ปลุกเสก (plukFields) คงค่าพระ");
  ok(sanitizeRoll({ ...r, pa: { mv: -5, b: 1, s: 1 } })?.pa === undefined, "ค่าพระผิดรูป = ทิ้ง (ไม่เชื่อข้อมูล)");
}
{   // ใส่ชนิดเดียวกันซ้ำ 2 ช่องไม่ได้
  ok(puroiDupBlocked("amulet_pr_red_hell", "acc2", { acc1: "amulet_pr_red_easy" }) && !puroiDupBlocked("amulet_pr_red_hell", "acc1", { acc1: "amulet_pr_red_easy" }) && !puroiDupBlocked("amulet_pr_blue_hell", "acc2", { acc1: "amulet_pr_red_easy" }), "ห้ามพระชนิดเดียวกัน 2 ช่อง (ต่างระดับก็ห้าม) · ใส่แทนช่องเดิมได้ · ต่างชนิดได้");
  const ab = puroiAbilOf("amulet_pr_red_hell"); ok(ab.elemDmg.fire === 12 && ab.vsEl.wind === 12, "ความสามารถนรก: ดาเมจธาตุไฟ 12% + ตีมอนธาตุลม 12%", ab);
  const ab2 = puroiAbilOf("amulet_pr_yellow_easy"); ok(ab2.bossMoney === 3 && ab2.cardDrop === 3, "เหรียญมหาลาภ ง่าย: เบี้ยจากบอส 3% + ดรอปการ์ด 3%", ab2);
}// อัตรา + pity
for (const t of ["easy", "normal", "hard", "hell"] as PuroiTierKey[]) {
  let got = 0, pity = 0, maxGap = 0, gap = 0;
  const rng = mulberry32(99);
  const N = 200_000;
  for (let i = 0; i < N; i++) { const r = rollPuroiAmulet(t, pity, rng); pity = r.pity; if (r.item) { got++; maxGap = Math.max(maxGap, gap); gap = 0; } else gap++; }
  const pct = (got / N) * 100;
  ok(pct >= PUROI_RATE[t].total - 0.6 && pct <= PUROI_RATE[t].total + 1.6, `${t}: อัตราได้พระต่อรอบใกล้ ${PUROI_RATE[t].total}% (pity ดันขึ้นเล็กน้อย)`, pct.toFixed(2));
  ok(maxGap <= PUROI_PITY_RUNS, `${t}: ไม่ได้ติดกันไม่เกิน ${PUROI_PITY_RUNS} รอบ`, maxGap);
}
ok(rollPuroiAmulet("hell", PUROI_PITY_RUNS, () => 0.999).item !== null, "pity ครบ 40 = ได้แน่");
ok(rollPuroiAmulet("hell", 39, () => 0.999).item === null, "pity 39 ยังสุ่มตามปกติ");

console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
