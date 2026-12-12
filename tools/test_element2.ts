// เทสต์หน่วยระบบธาตุ ช่วง S2 (ออร่า/คอมโบ/สถานะ): server/src/elementEngine.ts + elementConfig.ts · รันด้วย node tools/run_test_element2.mjs
import {
  AURA_MS, BURN_MS, BURN_PCT, COMBO_MUL, ELEMENTS, FREEZE_COOLDOWN_MS, FREEZE_MAGIC_BONUS, FREEZE_MS, LEADER, MAX_AURAS, WILDFIRE_RADIUS,
  comboFor, elementMultiplier, type ComboKind, type Element,
} from "../shared/elementConfig";
import { physicalAttack } from "../shared/game";
import type { ServerMsg, EntityState } from "../shared/protocol";
import { clearElem, commitHit, isElemActive, newElemState, planHit, snapshotElem, startBurn, tickElem, type ElemState } from "../server/src/elementEngine";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
const T0 = 1_000_000;

/** ตี 1 ครั้งที่เวลา t ด้วยธาตุ el แล้วคืนแผน+ผล commit (เลียนแบบ MapRoom: plan → ทอยดาเมจ → commit ถ้าโดน) */
function hit(s: ElemState, el: Element | null, t: number, o: { kind?: "physical" | "magic"; pvp?: boolean; leader?: boolean; dot?: boolean; landed?: boolean } = {}) {
  const ctx = { now: t, element: el, kind: o.kind, pvp: o.pvp, leader: o.leader, dot: o.dot };
  const plan = planHit(s, ctx);
  const res = o.landed === false ? null : commitHit(s, plan, ctx, "p1");
  return { plan, res };
}
const names = (s: ElemState, t: number) => snapshotElem(s, t).auras.map((a) => a.element).join(",");

group("คู่ธาตุทุกคู่ × ทั้งสองทิศ");
{
  const want: Record<string, ComboKind> = { "fire+water": "vaporize", "water+wind": "freeze", "fire+wind": "wildfire", "earth+fire": "lava", "earth+water": "crystallize", "earth+wind": "crystallize", "dark+light": "eclipse" };
  let bad = 0, n = 0;
  for (const a of ELEMENTS) for (const b of ELEMENTS) {
    const key = [a, b].sort().join("+"), exp = a !== b ? want[key] ?? null : null;
    const s = newElemState(); hit(s, b, T0);              // ออร่า b ติดอยู่แล้ว
    const { plan } = hit(s, a, T0 + 1000);                 // ตีด้วย a
    n++; if ((plan.combo?.kind ?? null) !== exp || comboFor(a, b) !== exp) { bad++; console.log("   ", a, b, plan.combo?.kind, exp); }
  }
  ok(bad === 0, `ทุกคู่ (${n} ทิศทาง) ตรงกติกา: 7 คู่เกิดคอมโบ ที่เหลือไม่เกิด`);
  ok(ELEMENTS.every((e) => { const s = newElemState(); hit(s, e, T0); return hit(s, e, T0 + 100).plan.combo === null; }), "ธาตุเดียวกันไม่เกิดคอมโบ");
  ok(["fire", "water", "wind", "earth"].every((e) => { const s = newElemState(); hit(s, "light", T0); return hit(s, e as Element, T0 + 10).plan.combo === null; }), "แสงจับคู่กับธาตุหลักไม่ได้ (เฉพาะมืด)");
  const s = newElemState(); hit(s, "fire", T0); const r = hit(s, "water", T0 + 1000);
  ok(r.plan.combo?.a === "water" && r.plan.combo?.b === "fire", "a = ธาตุที่ตี, b = ธาตุของออร่าที่ใช้", r.plan.combo);
}

group("ออร่า: ติด ต่ออายุ หมดอายุ");
{
  const s = newElemState(); hit(s, "fire", T0);
  ok(snapshotElem(s, T0).auras[0].remainMs === AURA_MS && AURA_MS === 6000, "ติด 6 วินาที");
  hit(s, "fire", T0 + 4000);
  const snap = snapshotElem(s, T0 + 4000);
  ok(snap.auras.length === 1 && snap.auras[0].remainMs === AURA_MS, "ตีธาตุเดิมซ้ำ = ต่ออายุเต็ม 6 วินาที (ยังมีอันเดียว)", snap);
  const r = hit(s, "fire", T0 + 5000);
  ok(r.res!.refreshed === "fire" && r.res!.auraChanged, "commit บอกว่าต่ออายุ (refreshed) และออร่าเปลี่ยน");
  ok(snapshotElem(s, T0 + 5000 + AURA_MS - 1).auras.length === 1 && snapshotElem(s, T0 + 5000 + AURA_MS).auras.length === 0, "หมดอายุตรง 6 วินาทีหลังครั้งล่าสุด");
  const t = tickElem(s, T0 + 5000 + AURA_MS, 1000, false);
  ok(t.auraExpired && s.auras.length === 0 && !isElemActive(s), "tick ลบออร่าที่หมดอายุและเลิกติดตามมอน");
  const n = newElemState(); hit(n, "water", T0);
  ok(tickElem(n, T0 + 1000, 1000, false).auraExpired === false && tickElem(n, T0 + 2000, 1000, false).burnDamage.length === 0, "ไม่เปลี่ยน = tick ไม่รายงานอะไร (ไม่ส่งข้อความซ้ำ)");
  const m = newElemState(); hit(m, "fire", T0); hit(m, "water", T0 + 1000); hit(m, "earth", T0 + 2000);
  ok(names(m, T0 + 2000) === "fire,water,earth", "ออร่าหลายธาตุเรียงเก่า→ใหม่", names(m, T0 + 2000));
  for (const e of ELEMENTS) hit(m, e, T0 + 3000);
  ok(snapshotElem(m, T0 + 3000).auras.length <= MAX_AURAS && MAX_AURAS === 6, "ออร่าต่อมอนไม่เกิน 6 (หนึ่งต่อธาตุ)");
  const e = newElemState(); const x = hit(e, null, T0), y = hit(e, "fire", T0, { landed: false });
  ok(e.auras.length === 0 && x.res!.auraChanged === false && y.res === null, "ไร้ธาตุไม่ติด · ตีพลาด (ไม่ commit) ไม่ติด");
}

group("ออร่าหลายตัว: เลือกอันที่ติดล่าสุด");
{
  const s = newElemState(); hit(s, "fire", T0); hit(s, "wind", T0 + 1000);          // ออร่า ไฟ(เก่า) ลม(ใหม่)
  ok(hit(s, "water", T0 + 2000).plan.combo?.kind === "freeze", "น้ำตี: คู่ได้ทั้งไฟ (ไอระเหย) และลม (แช่แข็ง) → ใช้ลมที่ติดล่าสุด");
  const s2 = newElemState(); hit(s2, "wind", T0); hit(s2, "fire", T0 + 1000);
  ok(hit(s2, "water", T0 + 2000).plan.combo?.kind === "vaporize", "สลับลำดับ → ไฟล่าสุด = ไอระเหย");
  const s3 = newElemState(); hit(s3, "wind", T0); hit(s3, "fire", T0 + 1000); hit(s3, "wind", T0 + 2000);   // ต่ออายุลมให้ใหม่สุด
  ok(hit(s3, "water", T0 + 3000).plan.combo?.kind === "freeze", "ต่ออายุทำให้ธาตุนั้นเป็นอันล่าสุด");
  const d = newElemState(); hit(d, "fire", T0);
  const c = hit(d, "water", T0 + 500);
  ok(d.auras.map((a) => a.element).join() === "fire,water", "หลังคอมโบ ออร่าเดิมไม่ถูกใช้หมด + ธาตุที่ตีติดต่อ");
  ok(hit(d, "water", T0 + 800).plan.combo?.kind === "vaporize", "ตีต่อเนื่องเกิดคอมโบซ้ำได้ (ไอระเหย)");
  void c;
}

group("ตัวคูณและลำดับ (ธาตุ → คอมโบ → แช่แข็ง → ปัดครั้งเดียว)");
{
  const s = newElemState(); hit(s, "fire", T0);
  const { plan } = hit(s, "water", T0 + 1000);
  const m = elementMultiplier("water", "fire").mul;                     // น้ำตีมอนธาตุไฟ 1.25
  const total = m * plan.comboMul * plan.magicMul;
  const r = physicalAttack({ atk: 100, hit: 0, crit: 0, noMiss: true, elemMul: total }, { flee: 0, defPct: 0, defBonus: 0 }, (() => { const v = [0.99, 0.5, 0.5]; let i = 0; return () => v[i++ % 3]; })());
  ok(plan.comboMul === 1.5 && total === 1.875 && r.dmg === Math.round(100 * 1.25 * 1.5), "แพ้ชนะ 1.25 × ไอระเหย 1.5 = 187.5 → ปัดครั้งเดียว", { total, r });
  ok(elementMultiplier("water", "fire", { bonus: 2 }).mul === 1.5 && plan.comboMul * 1 === 1.5, "เพดาน 0.6–1.5 บีบเฉพาะแพ้ชนะ×โบนัสของ ไม่บีบตัวคูณคอมโบ");
  const e = newElemState(); hit(e, "light", T0); const ec = hit(e, "dark", T0 + 100);
  ok(ec.plan.comboMul === COMBO_MUL.eclipse && COMBO_MUL.eclipse === 2 && ec.plan.combo?.mul === 2, "สุริยุปราคา ×2");
}

group("คอมโบแต่ละแบบทำผลตามกติกา");
{
  // vaporize
  const v = newElemState(); hit(v, "fire", T0); const vr = hit(v, "water", T0 + 10);
  ok(vr.res!.combo?.kind === "vaporize" && vr.plan.comboMul === 1.5, "ไอระเหย ×1.5");
  const vl = newElemState(); hit(vl, "fire", T0);
  ok(hit(vl, "water", T0 + 10, { leader: true }).plan.comboMul === 1.25 && LEADER.comboMul.vaporize === 1.25, "ไอระเหยกับบอส ×1.25");
  // freeze
  const f = newElemState(); hit(f, "wind", T0); const fr = hit(f, "water", T0 + 100);
  ok(fr.res!.freeze && f.frozenUntil === T0 + 100 + FREEZE_MS && FREEZE_MS === 2000 && fr.plan.combo?.magicBonus === FREEZE_MAGIC_BONUS, "แช่แข็ง 2 วินาที พร้อม magicBonus 0.55", f);
  ok(planHit(f, { now: T0 + 500, element: null, kind: "magic" }).magicMul === 1.55, "ระหว่างแช่แข็ง เวทรับ +55%");
  ok(planHit(f, { now: T0 + 500, element: null, kind: "physical" }).magicMul === 1, "กายภาพไม่เพิ่ม");
  ok(planHit(f, { now: T0 + 100 + FREEZE_MS, element: null, kind: "magic" }).magicMul === 1, "พ้น 2 วินาทีแล้วไม่เพิ่ม");
  ok(tickElem(f, T0 + 100 + FREEZE_MS, 1000, false).frozenEnded && f.frozenUntil === 0, "แช่แข็งหมดอายุเองใน tick");
  // แช่แข็งซ้ำ
  const f2 = newElemState(); hit(f2, "wind", T0); hit(f2, "water", T0 + 100);
  const again = hit(f2, "wind", T0 + 2500);   // ออร่าน้ำยังอยู่ ลมตีซ้ำ → คู่แช่แข็ง แต่ยังไม่ครบ 6 วินาที
  ok(again.plan.combo === null && !again.res!.freeze, "แช่แข็งติดซ้ำภายใน 6 วินาทีไม่ได้");
  const later = hit(f2, "wind", T0 + 100 + FREEZE_COOLDOWN_MS + 1);
  ok(later.plan.combo === null || later.plan.combo.kind === "freeze", "เช็กหลัง 6 วินาที (ออร่าน้ำอาจหมดไปแล้ว)");
  const f3 = newElemState(); hit(f3, "wind", T0); hit(f3, "water", T0 + 100);
  hit(f3, "water", T0 + 5000);   // ต่ออายุออร่าน้ำให้ยังมีตอน 6.1 วินาที
  const f3b = hit(f3, "wind", T0 + 100 + FREEZE_COOLDOWN_MS);
  ok(f3b.plan.combo?.kind === "freeze" && f3b.res!.freeze, "ครบ 6 วินาทีนับจากเริ่มแช่ครั้งก่อน → แช่ได้อีก", f3b.plan);
  const fb = newElemState(); hit(fb, "wind", T0);
  ok(hit(fb, "water", T0 + 100, { leader: true }).plan.combo === null && fb.frozenUntil === 0 && LEADER.canFreeze === false, "บอส/ผู้นำแมพไม่โดนแช่แข็ง");
  // wildfire
  const w = newElemState(); hit(w, "wind", T0); const wr = hit(w, "fire", T0 + 100);
  ok(wr.res!.combo?.kind === "wildfire" && wr.res!.wildfireRadius === WILDFIRE_RADIUS && WILDFIRE_RADIUS === 2 && wr.res!.burn && w.burnUntil === T0 + 100 + BURN_MS, "ไฟลามทุ่ง: รัศมี 2 ช่อง ไหม้ 5 วินาที", wr.res);
  const o = newElemState();
  ok(startBurn(o, T0, "p1") === true && o.burnUntil === T0 + BURN_MS && startBurn(o, T0 + 2000, "p2") === false && o.burnUntil === T0 + 2000 + BURN_MS, "มอนรอบข้างไหม้ (ต่อเวลาถ้าไหม้อยู่แล้ว ไม่เริ่มจังหวะใหม่)");
  // burn tick
  const b = newElemState(); startBurn(b, T0, "p1");
  let total = 0, ticks = 0;
  for (let t = T0; t <= T0 + 6000; t += 100) { const r = tickElem(b, t, 1000, false); for (const d of r.burnDamage) { total += d; ticks++; } }
  ok(ticks === 5 && total === 5 * Math.round(1000 * BURN_PCT) && b.burnUntil === 0, "ไหม้ 5 จังหวะ ๆ ละ 3% ของ MaxHP รวม 15%", { ticks, total });
  const bl = newElemState(); startBurn(bl, T0, "p1");
  let lt = 0; for (let t = T0; t <= T0 + 6000; t += 100) tickElem(bl, t, 1000, true).burnDamage.forEach((d) => (lt += d));
  ok(lt === 5 * Math.round(1000 * BURN_PCT * LEADER.burnDamageMul) && LEADER.burnDamageMul === 0.1, "ไหม้บอสเหลือ 10% ของปกติ", lt);
  const bmin = newElemState(); startBurn(bmin, T0, null);
  ok(tickElem(bmin, T0 + 1000, 10, true).burnDamage[0] === 1, "ดาเมจไหม้ต่ำสุด 1");
  // lava
  const l = newElemState(); hit(l, "fire", T0); const lr = hit(l, "earth", T0 + 100);
  ok(lr.res!.combo?.kind === "lava" && lr.res!.lava && lr.res!.burn && l.lavaUntil === T0 + 100 + BURN_MS && l.burnUntil === T0 + 100 + BURN_MS, "ศิลาหลอมเหลว: ไหม้ 5 วินาที + ลาวา (ATK −25%) 5 วินาที");
  ok(tickElem(l, T0 + 100 + BURN_MS, 1000, false).lavaEnded && l.lavaUntil === 0, "ลาวาหมดอายุ");
  // crystallize
  for (const other of ["water", "wind"] as Element[]) { const c = newElemState(); hit(c, other, T0); const cr = hit(c, "earth", T0 + 10); ok(cr.res!.combo?.kind === "crystallize" && cr.res!.crystallizePending && !cr.res!.freeze && !cr.res!.burn, `ผลึกศิลา (ดิน+${other}) รับเหตุการณ์ บันทึกรอปาร์ตี้ ไม่ล้ม ไม่มีผลอื่น`); }
  // eclipse
  const ec = newElemState(); hit(ec, "dark", T0); const er = hit(ec, "light", T0 + 10);
  ok(er.res!.combo?.kind === "eclipse" && er.res!.blast && er.plan.comboMul === 2, "สุริยุปราคา ×2 + แรงระเบิด");
  const el = newElemState(); hit(el, "dark", T0);
  ok(hit(el, "light", T0 + 10, { leader: true }).plan.comboMul === 1.5 && LEADER.comboMul.eclipse === 1.5, "สุริยุปราคากับบอส ×1.5");
}

group("ดาเมจต่อเนื่อง / PVP / ตีพลาด ไม่ติดออร่าและไม่จุดคอมโบ");
{
  const s = newElemState(); hit(s, "fire", T0);
  const dot = hit(s, "water", T0 + 100, { dot: true });
  ok(dot.plan.combo === null && s.auras.length === 1 && dot.res!.auraChanged === false, "ดาเมจต่อเนื่อง/แรงระเบิด: ไม่จุดคอมโบ ไม่ทิ้งออร่า");
  const p = newElemState(); hit(p, "fire", T0);
  const pv = hit(p, "water", T0 + 100, { pvp: true });
  ok(pv.plan.combo === null && p.auras.length === 1, "PVP/ดวล: ไม่เกิดคอมโบ ไม่ติดออร่า");
  const pf = newElemState(); pf.frozenUntil = T0 + 5000;
  ok(planHit(pf, { now: T0, element: null, kind: "magic", pvp: true }).magicMul === 1, "PVP ไม่เพิ่มดาเมจเวทจากแช่แข็ง");
  const miss = newElemState(); hit(miss, "fire", T0); const mr = hit(miss, "water", T0 + 100, { landed: false });
  ok(mr.res === null && miss.auras.length === 1 && mr.plan.combo !== null, "ตีพลาด: แผนมีคอมโบแต่ไม่ถูก commit → ออร่า/สถานะไม่เปลี่ยน (MapRoom ไม่ commit และไม่ส่ง comboPoint)");
}

group("มอนตาย: ล้างออร่า/สถานะ");
{
  const s = newElemState(); hit(s, "wind", T0); hit(s, "water", T0 + 10); startBurn(s, T0, "p1"); s.lavaUntil = T0 + 5000;
  ok(isElemActive(s), "ก่อนตายมีสถานะ");
  clearElem(s);
  ok(!isElemActive(s) && s.auras.length === 0 && s.frozenUntil === 0 && s.burnUntil === 0 && s.lavaUntil === 0 && s.nextFreezeAt === 0 && snapshotElem(s, T0 + 20).auras.length === 0 && snapshotElem(s, T0 + 20).status.length === 0, "หลังตาย/เกิดใหม่: สะอาด แช่แข็งใหม่ได้ทันที");
}

group("รูปแบบข้อความถึงหน้าจอ");
{
  const s = newElemState(); hit(s, "wind", T0); const r = hit(s, "water", T0 + 100);
  const snap = snapshotElem(s, T0 + 100);
  const aura: ServerMsg = { t: "aura", id: "m1", auras: snap.auras.map((a) => (a.element === "water" ? { ...a, refreshed: true } : a)) };
  const c = r.res!.combo!;
  const combo: ServerMsg = { t: "combo", id: "m1", kind: c.kind, a: c.a, b: c.b, mul: c.mul, magicBonus: c.magicBonus, by: "p1" };
  const st: ServerMsg = { t: "status", id: "m1", kind: snap.status[0].kind, remainMs: snap.status[0].remainMs };
  const shield: ServerMsg = { t: "shield", id: "p1", remain: 120, remainMs: 8000 };
  const tickHit: ServerMsg = { t: "hit", src: "p1", dst: "m1", dmg: 30, crit: false, hp: 100, element: "fire", tick: true };
  const pointHit: ServerMsg = { t: "hit", src: "p1", dst: "m1", dmg: 150, crit: false, hp: 100, element: "water", advantage: 0, comboPoint: true, absorbed: 0 };
  const ent: EntityState = { id: "m1", kind: "mob", name: "x", x: 1, y: 1, hp: 1, maxHp: 1, moveMs: 1, path: [], auras: snap.auras, status: snap.status };
  const j = (m: unknown) => JSON.parse(JSON.stringify(m));
  ok(Object.keys(j(aura)).sort().join() === "auras,id,t" && j(aura).auras.every((a: { element: string; remainMs: number }) => typeof a.element === "string" && typeof a.remainMs === "number"), "aura: { t, id, auras:[{ element, remainMs, refreshed? }] }");
  ok(j(aura).auras.length === 2 && j(aura).auras[0].element === "wind" && j(aura).auras[1].refreshed === true, "aura เรียงเก่า→ใหม่ + refreshed เฉพาะที่ต่ออายุ");
  ok(Object.keys(j(combo)).sort().join() === "a,b,by,id,kind,magicBonus,t" && j(combo).kind === "freeze" && j(combo).magicBonus === 0.55, "combo: { t, id, kind, a, b, mul?, magicBonus?, by }");
  ok(JSON.stringify(j(st)) === '{"t":"status","id":"m1","kind":"frozen","remainMs":2000}', "status: { t, id, kind, remainMs }", j(st));
  ok(JSON.stringify(j(shield)) === '{"t":"shield","id":"p1","remain":120,"remainMs":8000}', "shield: { t, id, remain, remainMs } (กำหนดรูปแบบไว้สำหรับ S3)");
  ok(j(tickHit).tick === true && j(tickHit).element === "fire" && j(pointHit).comboPoint === true && j(pointHit).absorbed === 0, "hit: tick / comboPoint / absorbed");
  ok(j(ent).auras.length === 2 && j(ent).status[0].kind === "frozen" && snapshotElem(newElemState(), T0).auras.length === 0 && snapshotElem(newElemState(), T0).status.length === 0, "ข้อมูลมอนที่เข้าสายตามีออร่า/สถานะปัจจุบัน (ไม่มี = ว่าง)");
  const endOnly = tickElem(s, T0 + 100 + FREEZE_MS, 1000, false);
  ok(endOnly.frozenEnded && snapshotElem(s, T0 + 100 + FREEZE_MS).status.length === 0, "สถานะเลิก: tick รายงาน frozenEnded (MapRoom ส่ง remainMs 0)");
}

group("ประสิทธิภาพ: มอน 50 ตัวโดนตีรัว");
{
  const mobs = Array.from({ length: 50 }, () => newElemState());
  const t0 = performance.now();
  let hits = 0, ticks = 0, combos = 0, maxActive = 0;
  for (let step = 0; step < 600; step++) {          // 60 วินาทีจำลอง (tick 100ms) ผู้เล่นตีรัวทุก tick ทุกตัว
    const now = T0 + step * 100;
    for (let i = 0; i < mobs.length; i++) {
      const el = ELEMENTS[(step + i) % 6];
      const ctx = { now, element: el, leader: i % 25 === 0 }, plan = planHit(mobs[i], ctx); const r = commitHit(mobs[i], plan, ctx, "p1"); hits++; if (r.combo) combos++;
    }
    const active = mobs.filter(isElemActive); maxActive = Math.max(maxActive, active.length);
    for (const s of active) { tickElem(s, now, 1000, false); ticks++; }
  }
  const ms = performance.now() - t0;
  ok(ms < 500, `${hits} ครั้งตี + ${ticks} tick (มอน 50 ตัว 60 วินาที) ใช้ ${ms.toFixed(1)} ms (<500)`, ms);
  ok(mobs.every((s) => s.auras.length <= MAX_AURAS), "ออร่าต่อมอนไม่เกินเพดานตลอด");
  console.log(`  ℹ ตี ${hits} ครั้ง คอมโบ ${combos} ครั้ง · ใช้ ${ms.toFixed(1)} ms รวม (${((ms / hits) * 1000).toFixed(2)} µs ต่อครั้งตี) · สถานะสูงสุดพร้อมกัน ${maxActive} ตัว`);
}

console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
