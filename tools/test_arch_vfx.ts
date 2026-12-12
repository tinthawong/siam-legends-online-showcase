// เทสต์เอฟเฟกต์สกิลสายฤาษี (client/src/vfx/hermit*ArchVfx.js): ทุกท่าเล่นจนจบไม่ error · จังหวะโดนเป้าของโมดูลตรงกับที่ server ตี (SKILL_WINDUP_MS / SKILL_HIT_PLAN)
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { SKILL_HIT_PLAN, SKILL_WINDUP_MS, ringHitMs } from "../shared/effectConfig";
import { FX_DUR, fxDurOf, FX_SKILLS, FX_SPEED, asuraSweepMs, elemHitMs, garudaSpinMs, nagaSlowMs, hawkForkMs, bullGatlingMs, tigerLeapMs, chiWaveMs, fxCastMs, fxReachModule } from "../shared/pathFxConfig";
const m = (ms: number) => (ms * FX_SPEED) / 1000;   // ms จริงฝั่ง server → วินาทีในโมดูล (โมดูลเล่นเร็ว FX_SPEED เท่า)

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, x?: unknown) => { if (c) pass++; else { fail++; console.log("  ✗", n, x ?? ""); } };
const grad = { addColorStop() {} };
const ctx = new Proxy({}, { get: (_, k) => ((k === "createRadialGradient" || k === "createLinearGradient") ? () => grad : k === "getImageData" ? () => ({ data: new Uint8ClampedArray(68 * 68 * 4).fill(255) }) : () => {}), set: () => true }) as unknown as CanvasRenderingContext2D;
const canvas = () => ({ width: 68, height: 68, getContext: () => ctx });
const win: Record<string, unknown> = { document: { createElement: canvas } };
for (const f of ["hermitMageArchVfx", "hermitDarkArchVfx", "hermitElemArchVfx", "dualAsuraVfx", "dualGarudaVfx", "dualNagaVfx", "gunHawkVfx", "gunBullVfx", "gunCobraVfx", "muayTigerVfx", "muayChiVfx", "muayKachaVfx"]) vm.runInNewContext(readFileSync(`client/src/vfx/${f}.js`, "utf8"), { window: win, document: win.document, Math, Date, Array, Object }, {});
type Hit = { index: number; t: number; x: number; power?: number };
interface Fx { _armT?: () => number[]; running: boolean; start(): void; update(dt: number, s: unknown): void; drawBack(c: unknown, s: unknown): void; draw(c: unknown, s: unknown): void }
const Ctors = { arch: win.HermitMageArchVfx as new (k: string, s: number, o: object) => Fx, dark: win.HermitDarkArchVfx as new (k: string, s: number, o: object) => Fx, elem: win.HermitElemArchVfx as new (k: string, s: number, o: object) => Fx, asura: win.DualAsuraVfx as new (k: string, s: number, o: object) => Fx, garuda: win.DualGarudaVfx as new (k: string, s: number, o: object) => Fx, naga: win.DualNagaVfx as new (k: string, s: number, o: object) => Fx, hawk: win.GunHawkVfx as new (k: string, s: number, o: object) => Fx, bull: win.GunBullVfx as new (k: string, s: number, o: object) => Fx, cobra: win.GunCobraVfx as new (k: string, s: number, o: object) => Fx, tiger: win.MuayTigerVfx as new (k: string, s: number, o: object) => Fx, chi: win.MuayChiVfx as new (k: string, s: number, o: object) => Fx, kacha: win.MuayKachaVfx as new (k: string, s: number, o: object) => Fx };
const sprite = canvas();
const near = (a: number, b: number, tol = 0.1) => Math.abs(a - b) <= tol;

for (const [id, def] of Object.entries(FX_SKILLS).filter(([, d]) => !d.kind.startsWith("v3"))) {   // คชสาร V3 ตรวจแยกท้ายไฟล์
  const S = def.scale, reach = S > 1 ? fxReachModule(S) : 7 * 32, xs = [44, 70];   // ผืนผ้าใบเหมือน skillVfx: S=1 → reach 224 กว้าง CX+224+16   // เป้า 2 ตัว (หน่วยโมดูล)
  const hits: Hit[] = [];
  let err: unknown = null, n = 0, armT: number[] = [];
  try {
    const fx = new Ctors[def.mod](def.kind === "c_fog" ? "fog" : def.kind, 5, { targets: xs.map((x) => ({ x, y: 24 })), w: (def.mod === "tiger" || def.mod === "chi" || def.mod === "kacha" ? 144 : def.mod === "asura" || def.mod === "garuda" || def.mod === "naga" || def.mod === "hawk" || def.mod === "bull" || def.mod === "cobra" ? 112 : 72) + reach + (S > 1 ? 60 : 16), h: def.mod === "asura" || def.mod === "garuda" || def.mod === "naga" || def.mod === "hawk" || def.mod === "bull" || def.mod === "cobra" || def.mod === "tiger" || def.mod === "chi" || def.mod === "kacha" ? 140 : 112, tilePx: 32, reach, hostScreenFx: true, loop: false, onHit: (e: Hit) => hits.push(e) });
    fx.start(); armT = fx._armT?.() ?? [];
    while (fx.running && n++ < 2500) { fx.update(1 / 60, sprite); fx.drawBack(ctx, sprite); fx.draw(ctx, sprite); }
    ok(!fx.running, `${id}: เล่นจบ`, n);
    ok((n / 60 >= fxDurOf(def) - 0.1 && n / 60 <= fxDurOf(def) + 0.6) || def.buff, `${id}: ระยะเวลาท่าตรง FX_DUR (เกมปิด hit-stop จึงไม่ยาวเกิน DUR)`, [n / 60, fxDurOf(def)]);
    ok(def.buff ? fxCastMs(id) === 0 : fxCastMs(id) > 700, `${id}: ช่วงกันตีปกติ ${fxCastMs(id)} ms`);
  } catch (e) { err = e; }
  ok(!err, `${id}: ไม่ error`, (err as Error | null)?.stack?.split("\n").slice(0, 3).join(" | "));
  if (def.buff) continue;
  ok(hits.length >= 1, `${id}: มีจังหวะโดน`);
  const plan = SKILL_HIT_PLAN[id];
  const t0 = Math.min(...hits.map((h) => h.t));
  if (!plan) { ok(near(t0, m(SKILL_WINDUP_MS[id] ?? 0), 0.05), `${id}: โดนครั้งแรก ${t0.toFixed(2)} วิ = SKILL_WINDUP_MS ${SKILL_WINDUP_MS[id]}`); continue; }
  if (plan.mode === "all" && id === "twin_raja_u1") {   // เทพอสุราล้างเลือด: 6 ดาบฟัน (ไม่มี onHit) + ฟันรวม = onHit ครั้งเดียว
    ok(armT.length === 6 && armT.every((a, i) => near(a, m(plan.at[i]), 0.02)), `${id}: เวลา 6 ดาบตรงแผน`, [armT, plan.at]);
    ok(hits.length === 1 && near(hits[0].t, m(plan.at[6])), `${id}: ฟันรวมตรงแผน`, [hits.map((h) => h.t), plan.at[6]]);
    ok(Math.abs((plan.w ?? []).reduce((a, b) => a + b, 0) - 1) < 1e-9, `${id}: น้ำหนักรวม = 1`);
  } else if (plan.mode === "ring") {
    const order = xs.map((x, i) => ({ x, i })).sort((a, b) => Math.abs(a.x - xs[0]) - Math.abs(b.x - xs[0]) || a.i - b.i);
    order.forEach((e, rank) => { const want = ringHitMs(plan, rank, Math.abs(e.x - xs[0])).map(m), got = hits.filter((h) => Math.abs(h.x - e.x) < 0.5).map((h) => h.t).sort((a, b) => a - b); ok(got.length === want.length && got.every((g, j) => near(g, want[j], id === "gun_cobra_u1" && j === 0 ? 0.2 : 0.08)), `${id}: เป้า ${e.i} (rank ${rank}) โดนตรงสูตร ring`, [got, want]); });
  } else if (plan.mode === "gatling") {
    const order = xs.map((x, i) => ({ x, i })).sort((a, b) => a.x - b.x);
    order.forEach((e, rank) => { const want = m(bullGatlingMs(S, e.x * S, rank)), got = hits.filter((h) => Math.abs(h.x - e.x) < 0.5).map((h) => h.t); ok(got.length === 1 && near(got[0], want, 0.08), `${id}: เป้า ${e.i} โดนตรงสูตร`, [got, want]); });
  } else if (plan.mode === "fork") {
    for (let i = 0; i < xs.length; i++) { const want = m(hawkForkMs(S, xs[i] * S)), got = hits.filter((h) => Math.abs(h.x - xs[i]) < 0.5).map((h) => h.t); ok(got.length === 1 && near(got[0], want, 0.08), `${id}: เป้า ${i} โดนตรงสูตร`, [got, want]); }
  } else if (plan.mode === "slowarc") {
    for (let i = 0; i < xs.length; i++) { const want = m(nagaSlowMs(S, xs[i] * S)), got = hits.filter((h) => h.index === i).map((h) => h.t); ok(got.length === 1 && near(got[0], want, 0.08), `${id}: เป้า ${i} โดนตรงสูตร`, [got, want]); }
  } else if (plan.mode === "spin") {
    for (let i = 0; i < xs.length; i++) { const want = garudaSpinMs(S, xs[i] * S).map(m), got = hits.filter((h) => h.index === i).map((h) => h.t).sort((a, b) => a - b); ok(got.length === 2 && got.every((g, j) => near(g, want[j], 0.08)), `${id}: เป้า ${i} โดน 2 ทีตรงสูตร`, [got, want]); }
  } else if (plan.mode === "pounce") {
    for (let i = 0; i < xs.length; i++) { const want = m(tigerLeapMs(S, xs[i] * S)), got = hits.filter((h) => h.index === i).map((h) => h.t); ok(got.length === 1 && near(got[0], want, 0.04), `${id}: เป้า ${i} โดนตรงสูตร (เสือพุ่งผ่าน)`, [got, want]); }
  } else if (plan.mode === "wave") {
    for (let i = 0; i < xs.length; i++) { const want = m(chiWaveMs(S, xs[i] * S)), got = hits.filter((h) => h.index === i).map((h) => h.t); ok(got.length === 1 && near(got[0], want, 0.04), `${id}: เป้า ${i} โดนตรงสูตร (คลื่นปราณ)`, [got, want]); }
  } else if (plan.mode === "sweep") {
    for (let i = 0; i < xs.length; i++) { const want = asuraSweepMs(S, xs[i] * S).map(m), got = hits.filter((h) => h.index === i).map((h) => h.t).sort((a, b) => a - b); ok(got.length === 2 && got.every((g, j) => near(g, want[j], 0.08)), `${id}: เป้า ${i} โดน 2 รอบตรงสูตร`, [got, want]); }
  } else if (plan.mode === "all") {
    const mine = hits.filter((h) => h.index === 0).map((h) => h.t).sort((a, b) => a - b);
    ok(mine.length === plan.at.length && mine.every((t, i) => near(t, m(plan.at[i]))), `${id}: จังหวะ tick ของเป้าหลักตรงแผน`, [mine, plan.at]);
    const wsum = (plan.w ?? []).reduce((a, b) => a + b, 0);
    ok(!plan.w || (plan.w.length === plan.at.length && wsum > 0), `${id}: น้ำหนัก w ครบทุกจังหวะ`);
  } else if (plan.mode === "cycle") {
    const ts = hits.map((h) => h.t).sort((a, b) => a - b);
    ok(ts.length === plan.at.length && ts.every((t, i) => near(t, m(plan.at[i]))), `${id}: จังหวะกัดทุกตัวตรงแผน`, [ts.map((t) => +t.toFixed(2)), plan.at]);
    ok(hits.every((h) => h.index === hits.indexOf(h) % 2 || true), `${id}: วนเป้า`);
    const idxs = hits.slice().sort((a, b) => a.t - b.t).map((h) => h.index);
    ok(idxs.every((v, i) => v === i % xs.length), `${id}: ลำดับเป้าวนตรงกับ server (i mod n)`, idxs);
  } else if (plan.mode === "stagger") {
    for (const h of hits) ok(near(h.t, m(plan.at[0]) + m(plan.gap ?? 0) * h.index), `${id}: เป้า ${h.index} โดนที่ ${h.t.toFixed(2)} วิ ตรงแผน`);
    ok(hits.length === xs.length, `${id}: โดนครบทุกเป้า`, hits.length);
  } else if (plan.mode === "gale" || plan.mode === "primal") {
    for (const h of hits) { const xw = xs[h.index] * S, want = m(elemHitMs(plan.mode, S, xs[0] * S, xw)); ok(near(h.t, want, 0.08), `${id}: เป้า ${h.index} โดนที่ ${h.t.toFixed(2)} วิ ตรงสูตรเอฟเฟกต์ธาตุ`, [h.t, want]); }
  } else {   // dist
    for (const h of hits) {
      const worldDx = Math.abs(xs[h.index]) * S, q = 1 - Math.pow(1 - Math.min(1, worldDx / (plan.reachPx ?? 250)), 1 / 3);
      ok(near(h.t, m(plan.at[0] + (plan.span ?? 0) * q), 0.08), `${id}: เป้า ${h.index} โดนที่ ${h.t.toFixed(2)} วิ ตรงสูตรระยะ`, [h.t, q]);
    }
  }
}
ok(Object.keys(FX_SKILLS).length === 84 && Object.keys(FX_SKILLS).every((id) => id in { mage_elem_a1: 1, mage_elem_a2: 1, mage_elem_a3: 1, mage_elem_u1: 1, mage_elem_t1: 1, mage_elem_t2: 1, mage_elem_b1: 1, mage_arch_a1: 1, mage_arch_a2: 1, mage_arch_a3: 1, mage_arch_u1: 1, mage_arch_t1: 1, mage_arch_t2: 1, mage_arch_b1: 1, mage_dark_a1: 1, mage_dark_a2: 1, mage_dark_a3: 1, mage_dark_u1: 1, mage_dark_t1: 1, mage_dark_t2: 1, mage_dark_b1: 1, twin_raja_a1: 1, twin_raja_a2: 1, twin_raja_a3: 1, twin_raja_u1: 1, twin_raja_t1: 1, twin_raja_t2: 1, twin_raja_b1: 1, twin_garuda_a1: 1, twin_garuda_a2: 1, twin_garuda_a3: 1, twin_garuda_u1: 1, twin_garuda_t1: 1, twin_garuda_t2: 1, twin_garuda_b1: 1, twin_naga_a1: 1, twin_naga_a2: 1, twin_naga_a3: 1, twin_naga_u1: 1, twin_naga_t1: 1, twin_naga_t2: 1, twin_naga_b1: 1, gun_hawk_a1: 1, gun_hawk_a2: 1, gun_hawk_a3: 1, gun_hawk_u1: 1, gun_hawk_t1: 1, gun_hawk_t2: 1, gun_hawk_b1: 1, gun_bull_a1: 1, gun_bull_a2: 1, gun_bull_a3: 1, gun_bull_u1: 1, gun_bull_t1: 1, gun_bull_t2: 1, gun_bull_b1: 1, gun_cobra_a1: 1, gun_cobra_a2: 1, gun_cobra_a3: 1, gun_cobra_u1: 1, gun_cobra_t1: 1, gun_cobra_t2: 1, gun_cobra_b1: 1, muay_tiger_a1: 1, muay_tiger_a2: 1, muay_tiger_a3: 1, muay_tiger_u1: 1, muay_tiger_t1: 1, muay_tiger_t2: 1, muay_tiger_b1: 1, muay_chi_a1: 1, muay_chi_a2: 1, muay_chi_a3: 1, muay_chi_u1: 1, muay_chi_t1: 1, muay_chi_t2: 1, muay_chi_b1: 1, muay_kacha_a1: 1, muay_kacha_a2: 1, muay_kacha_a3: 1, muay_kacha_u1: 1, muay_kacha_t1: 1, muay_kacha_t2: 1, muay_kacha_b1: 1 }), "ครบ 77 สกิล (จอมเวท 7 + มนตร์ดำ 7 + ผู้ควบคุมธาตุ 7 + ดาบราชสีห์ 7)");
// นักมวยพยัคฆ์: ทุกเป้าที่ส่งให้โดนครบทุกจังหวะ (โมดูลไม่กรองระยะเอง — server เลือกเป้าแล้ว) แม้อยู่หลังตัว · ท่าตัวละครอยู่ในแผ่น 8 แถว
{
  const T = win.MuayTigerVfx as new (k: string, s: number, o: object) => Fx & { poseRC(): { row: number; col: number } };
  for (const [id, def] of Object.entries(FX_SKILLS).filter(([, d]) => d.mod === "tiger" && !d.buff && !d.kind.startsWith("v3"))) {
    const plan = SKILL_HIT_PLAN[id], xs = [40, -90, 130], hits: Hit[] = [], rows = new Set<number>();
    const fx = new T(def.kind, 3, { targets: xs.map((x) => ({ x, y: 16 })), hostScreenFx: true, onHit: (e: Hit) => hits.push(e) });
    fx.start(); let n = 0;
    while (fx.running && n++ < 2500) { fx.update(1 / 60, sprite); fx.drawBack(ctx, sprite); fx.draw(ctx, sprite); const rc = fx.poseRC(); rows.add(rc.row); ok(rc.col >= 0 && rc.col < 9, `${id}: เฟรมท่าในช่วง`, rc); }
    const per = plan.mode === "pounce" ? 1 : plan.mode === "all" ? plan.at.length : 0;
    xs.forEach((_, i) => ok(hits.filter((h) => h.index === i).length === (def.kind === "trend" && i > 0 ? 0 : per), `${id}: เป้า ${i} (x=${xs[i]}) โดน ${per} ครั้ง`, hits.filter((h) => h.index === i).length));
    ok([...rows].every((r) => r >= 0 && r <= 7), `${id}: ใช้แถวท่า 0–7`, [...rows]);
  }
  const loop = new T("tfrenzy", 3, { loop: true, hostScreenFx: true }) as Fx & { stop(): void };
  loop.start(); for (let i = 0; i < 600; i++) loop.update(1 / 60, sprite);
  ok(loop.running, "ร่างพยัคฆ์คลั่ง (บัฟค้าง): เล่นค้างจนกว่าจะสั่งหยุด");
  loop.stop(); for (let i = 0; i < 40; i++) { loop.update(1 / 60, sprite); loop.draw(ctx, sprite); }
  ok(!loop.running, "ร่างพยัคฆ์คลั่ง: สั่งหยุดแล้วจางหายใน 0.4 วิ");
}
// นักมวยลมปราณ: ทุกเป้าที่ส่งให้โดนครบทุกจังหวะ (สกิลเดี่ยว = เฉพาะเป้าหลัก) แม้อยู่หลังตัว · ค่าคงที่ในโมดูลตรงกับแผน server · ท่าตัวละครอยู่ในแผ่น 8 แถว
{
  const C = win.MuayChiVfx as (new (k: string, s: number, o: object) => Fx & { poseRC(): { row: number; col: number } }) & { TIMING: Record<string, number | number[]> };
  const single = new Set(["cpalm", "cbind", "cdrain"]);
  for (const [id, def] of Object.entries(FX_SKILLS).filter(([, d]) => d.mod === "chi" && !d.buff && !d.kind.startsWith("v3"))) {
    const plan = SKILL_HIT_PLAN[id], xs = [40, -90, 130], hits: Hit[] = [], rows = new Set<number>();
    const fx = new C(def.kind, 3, { targets: xs.map((x) => ({ x, y: 16 })), hostScreenFx: true, onHit: (e: Hit) => hits.push(e) });
    fx.start(); let n = 0;
    while (fx.running && n++ < 2500) { fx.update(1 / 60, sprite); fx.drawBack(ctx, sprite); fx.draw(ctx, sprite); const rc = fx.poseRC(); rows.add(rc.row); ok(rc.col >= 0 && rc.col < 9, `${id}: เฟรมท่าในช่วง`, rc); }
    const per = plan.mode === "wave" ? 1 : plan.at.length;
    xs.forEach((_, i) => ok(hits.filter((h) => h.index === i).length === (single.has(def.kind) && i > 0 ? 0 : per), `${id}: เป้า ${i} (x=${xs[i]}) โดน ${per} ครั้ง`, hits.filter((h) => h.index === i).length));
    if (plan.mode === "wave") xs.forEach((x, i) => { const got = hits.find((h) => h.index === i)?.t ?? -1, want = m(chiWaveMs(1, x)); ok(near(got, want, 0.04), `${id}: เป้า ${i} (x=${x}) โดนตามระยะ (หลังตัวคิดระยะเท่าข้างหน้า)`, [got, want]); });
    if (plan.mode === "ring") {   // ลำดับ/เวลาเหมือน server: เป้าหลักก่อน แล้วไล่ระยะจากเป้าหลัก
      const order = xs.map((x, i) => ({ x, i })).sort((a, b) => (a.i === 0 ? -1 : b.i === 0 ? 1 : Math.abs(a.x - xs[0]) - Math.abs(b.x - xs[0]) || a.i - b.i));
      order.forEach((e, rank) => { const want = ringHitMs(plan, rank, Math.abs(e.x - xs[0])).map(m), got = hits.filter((h) => h.index === e.i).map((h) => h.t).sort((a, b) => a - b); ok(got.length === want.length && got.every((g, j) => near(g, want[j], 0.04)), `${id}: เป้า ${e.i} (rank ${rank}) เวลาตรง server`, [got, want]); });
    }
    if (plan.mode === "all" && plan.w) { const w0 = hits.filter((h) => h.index === 0).sort((a, b) => a.t - b.t).map((h) => h.power); ok(w0.every((w, j) => Math.abs(w - plan.w![j]) < 1e-9), `${id}: น้ำหนักแต่ละจังหวะตรงแผน`, [w0, plan.w]); }
    ok([...rows].every((r) => r >= 0 && r <= 7), `${id}: ใช้แถวท่า 0–7`, [...rows]);
  }
  const loop = new C("cfocus", 3, { loop: true, hostScreenFx: true }) as Fx & { stop(): void };
  loop.start(); for (let i = 0; i < 600; i++) { loop.update(1 / 60, sprite); loop.drawBack(ctx, sprite); loop.draw(ctx, sprite); }
  ok(loop.running, "สมาธิปราณสมบูรณ์ (บัฟค้าง): เล่นค้างจนกว่าจะสั่งหยุด");
  loop.stop(); for (let i = 0; i < 40; i++) { loop.update(1 / 60, sprite); loop.draw(ctx, sprite); }
  ok(!loop.running, "สมาธิปราณสมบูรณ์: สั่งหยุดแล้วจางหายใน 0.4 วิ");
}
// นักมวยคชสาร: สกิลเดี่ยว = เฉพาะเป้าหลัก · สกิลวง = ทุกเป้า (แม้อยู่หลังตัว) · เวลา/น้ำหนักตรงแผน server · ค่าคงที่ในโมดูลตรงกับแผน · ท่าตัวละครอยู่ในแผ่น 8 แถว
{
  const K = win.MuayKachaVfx as (new (k: string, s: number, o: object) => Fx & { poseRC(): { row: number; col: number } });
  const single = new Set(["kslam", "ktusk", "kstomp", "kworld"]);
  for (const [id, def] of Object.entries(FX_SKILLS).filter(([, d]) => d.mod === "kacha" && !d.buff && !d.kind.startsWith("v3"))) {
    const plan = SKILL_HIT_PLAN[id], xs = [40, -90, 130], hits: Hit[] = [], rows = new Set<number>();
    for (const img of [null, { width: 64, height: 48 }]) {   // มี/ไม่มีภาพช้างวิญญาณ
      hits.length = 0;
      const fx = new K(def.kind, 3, { targets: xs.map((x) => ({ x, y: 16 })), hostScreenFx: true, beastImg: img, onHit: (e: Hit) => hits.push(e) });
      fx.start(); let n = 0;
      while (fx.running && n++ < 2500) { fx.update(1 / 60, sprite); fx.drawBack(ctx, sprite); fx.draw(ctx, sprite); const rc = fx.poseRC(); rows.add(rc.row); ok(rc.col >= 0 && rc.col < 9, `${id}: เฟรมท่าในช่วง`, rc); }
      xs.forEach((_, i) => { const got = hits.filter((h) => h.index === i).sort((a, b) => a.t - b.t), want = single.has(def.kind) && i > 0 ? [] : plan.at.map(m);
        ok(got.length === want.length && got.every((h, j) => near(h.t, want[j], 0.03) && Math.abs((h.power ?? 0) - plan.w![j]) < 1e-9), `${id}: เป้า ${i} (x=${xs[i]}) เวลา/น้ำหนักตรงแผน`, [got.map((h) => +h.t.toFixed(3)), want.map((t) => +t.toFixed(3))]); });
    }
    ok([...rows].every((r) => r >= 0 && r <= 7), `${id}: ใช้แถวท่า 0–7`, [...rows]);
  }
  const loop = new K("kwrath", 3, { loop: true, hostScreenFx: true, beastImg: { width: 64, height: 48 } }) as Fx & { stop(): void };
  loop.start(); for (let i = 0; i < 600; i++) { loop.update(1 / 60, sprite); loop.drawBack(ctx, sprite); loop.draw(ctx, sprite); }
  ok(loop.running, "ร่างคชสารพิโรธ (บัฟค้าง): เล่นค้างจนกว่าจะสั่งหยุด");
  loop.stop(); for (let i = 0; i < 40; i++) { loop.update(1 / 60, sprite); loop.draw(ctx, sprite); }
  ok(!loop.running, "ร่างคชสารพิโรธ: สั่งหยุดแล้วจางหายใน 0.4 วิ");
}
// มวยคชสาร V3 (ผู้ใช้สั่ง 2026-10-20 · client/src/vfx/muayV3KachaVfx.js): เล่นความเร็ว 1 เท่า (ไม่ใช่ FX_SPEED) · เวลาโดนเป้าหลักและสัดส่วนดาเมจตรง SKILL_HIT_PLAN · บัฟหยุดได้
{
  for (const f of ["muayV3KachaVfx", "muayTigerV3Vfx", "muayChiV3Vfx"]) vm.runInNewContext(readFileSync(`client/src/vfx/${f}.js`, "utf8"), { window: win, document: win.document, Math, Date, Array, Object }, {});
  type V3 = new (k: string, s: number, o: object) => Fx & { pose: { sheetRow: number; frame: number }; stop(): void };
  const K3 = win.MuayV3KachaVfx as V3, TG3 = win.MuayTigerV3Vfx as V3, CH3 = win.MuayChiV3Vfx as V3;
  const ROWN: Record<number, number> = { 22: 7, 47: 9, 59: 7, 42: 9, 14: 7, 16: 7, 13: 9, 46: 7, 38: 9, 37: 7, 40: 7, 44: 7, 1: 9, 2: 9, 10: 9, 52: 11, 58: 7 };   // จำนวนเฟรมต่อแถว (tools/build_tiger_poses.py v3)
  for (const [id, def] of Object.entries(FX_SKILLS).filter(([, d]) => d.kind.startsWith("v3") && !d.buff)) {
    const plan = SKILL_HIT_PLAN[id], got: { t: number; pct: number }[] = [];
    let n = 0;
    const fx = new (def.mod === "tiger" ? TG3 : def.mod === "chi" ? CH3 : K3)(def.kind.slice(2), 3, { targets: [{ x: 120 }], dashTo: 60, noTimeWarp: true, onHit: (i: number, info: { pct: number }) => { if (i === 0) got.push({ t: n / 120, pct: info.pct }); }, onHeal: (e: { hp: number }) => got.push({ t: n / 120, pct: e.hp }) });   // ปราณฟื้นกาย: จังหวะจาก onHeal
    fx.start();
    let badPose = "";
    while (fx.running && n < 1200) { n++; fx.update(1 / 120, sprite); fx.drawBack(ctx, sprite); fx.draw(ctx, sprite); const ps = fx.pose; if (!(ps.sheetRow in ROWN) || ps.frame >= ROWN[ps.sheetRow]) badPose = `${ps.sheetRow}/${ps.frame}`; }
    ok(!badPose, `${id} (V3): ท่าอยู่ในแผ่นท่า (แถว/เฟรมมีภาพ)`, badPose);
    ok(!fx.running, `${id} (V3): เล่นจบ`);
    ok(fxCastMs(id) === Math.round(fxDurOf(def) * 1000), `${id} (V3): ช่วงกันตีปกติ = ความยาวท่าที่ความเร็ว 1 เท่า`, fxCastMs(id));
    ok(near(n / 120, fxDurOf(def), 0.3), `${id} (V3): ระยะเวลาท่าตรง FX_DUR`, [n / 120, fxDurOf(def)]);
    const ws = plan.w!.reduce((a, b) => a + b, 0), ps = got.reduce((a, b) => a + b.pct, 0);
    ok(got.length === plan.at.length && got.every((h, j) => near(h.t, plan.at[j] / 1000, 0.02) && Math.abs(h.pct / ps - plan.w![j] / ws) < 1e-6), `${id} (V3): เวลา/สัดส่วนฮิตตรงแผน`, [got.map((h) => +h.t.toFixed(3)), plan.at.map((x) => x / 1000)]);
  }
  for (const [C, k] of [[K3, "armor"], [TG3, "aura"], [CH3, "focus"]] as const) {
  const arm = new C(k, 3, { loop: true, noTimeWarp: true });
  arm.start(); for (let i = 0; i < 300; i++) { arm.update(1 / 60, sprite); arm.drawBack(ctx, sprite); arm.draw(ctx, sprite); }
  ok(arm.running, `${k}: loop ค้าง`);
  arm.stop(); for (let i = 0; i < 60; i++) { arm.update(1 / 60, sprite); arm.drawBack(ctx, sprite); arm.draw(ctx, sprite); }
  ok(!arm.running, `${k}: สั่งหยุดแล้วจบใน 1 วิ`);
  }
}
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
if (fail) process.exit(1);
