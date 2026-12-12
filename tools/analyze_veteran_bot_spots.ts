// วิเคราะห์ "จุดยืนของบอทฟาร์ม" ในแมพ ban-pak-ao จากข้อมูลจริง (อ่านอย่างเดียว ไม่แตะ server/DB)
//   node tools/run_analyze_veteran_bot_spots.mjs
// จำลองวิธีเลือกเป้าหมายของ server จริง (MapRoom.updatePlayer): ไม่มีเป้าหมาย → nearestLoot แล้ว nearestMob = มอนที่ "ใกล้ที่สุดแบบ cheb" ในรัศมี AUTO_RADIUS (ไม่ดูเลเวล/บอส/ชนิด)
// มอนเดินสุ่มในโซนตัวเอง (wander) · เกิดใหม่ MOB_RESPAWN_MS ที่ช่องสุ่มในโซน · ผู้เล่นเดินไล่ไปตีแล้ว "ตัวขยับตามมอน" (จึงอาจลอยออกนอกโซนได้ — นี่คือสิ่งที่ตรวจ)
import { MAPS } from "../shared/map";
import { MOBS } from "../shared/game";
import { pathNear } from "../shared/pathfind";
import { AUTO_RADIUS, MOB_RESPAWN_MS, PLAYER_MOVE_MS, PLAYER_RANGE } from "../shared/constants";
import { FARM_TABLE, killRisk } from "../client/src/ui/veteranBotModel";

const map = MAPS["ban-pak-ao"];
const cheb = (ax: number, ay: number, bx: number, by: number) => Math.max(Math.abs(ax - bx), Math.abs(ay - by));
// สุ่มแบบ seed คงที่ (ผลซ้ำได้)
let seed = 12345; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);

type Z = { x0: number; y0: number; x1: number; y1: number; count: number };
const zones = map.zones as Record<string, Z>;
const distToRect = (x: number, y: number, z: Z) => Math.max(z.x0 - x, 0, x - z.x1, z.y0 - y, 0, y - z.y1);
const farToRect = (x: number, y: number, z: Z) => Math.max(Math.abs(x - z.x0), Math.abs(x - z.x1), Math.abs(y - z.y0), Math.abs(y - z.y1));

/** จุดที่บอทไปยืนจริง: GameScene.walkNear(ศูนย์กลางโซน) → ช่องเดินได้ที่ใกล้ที่สุดถ้าศูนย์กลางเดินไม่ได้ */
function standing(mob: string, spot?: { x: number; y: number }): { x: number; y: number; centerWalkable: boolean } {
  const z = zones[mob], cx = spot?.x ?? Math.round((z.x0 + z.x1) / 2), cy = spot?.y ?? Math.round((z.y0 + z.y1) / 2);
  if (map.isWalkable(cx, cy)) return { x: cx, y: cy, centerWalkable: true };
  let best = { x: cx, y: cy }, bd = 1e9;
  for (let y = 0; y < map.H; y++) for (let x = 0; x < map.W; x++) if (map.isWalkable(x, y)) { const d = cheb(x, y, cx, cy); if (d < bd) { bd = d; best = { x, y }; } }
  return { ...best, centerWalkable: false };
}

interface Mob { type: string; x: number; y: number; alive: boolean; respawnAt: number; nextWanderAt: number; path: { x: number; y: number }[]; stepAt: number }
const randomCell = (type: string) => {
  const z = zones[type];
  for (let i = 0; i < 2000; i++) {
    const x = z.x0 + Math.floor(rnd() * (z.x1 - z.x0 + 1)), y = z.y0 + Math.floor(rnd() * (z.y1 - z.y0 + 1));
    if (map.isWalkable(x, y) && cheb(x, y, map.spawn.x, map.spawn.y) > 4) return { x, y };
  }
  return { ...map.spawn };
};
const mkMobs = (): Mob[] => { const a: Mob[] = []; for (const [t, z] of Object.entries(zones)) if (MOBS[t]) for (let i = 0; i < z.count; i++) { const c = randomCell(t); a.push({ type: t, ...c, alive: true, respawnAt: 0, nextWanderAt: rnd() * 3000, path: [], stepAt: 0 }); } return a; };
function wander(m: Mob, now: number) {
  m.nextWanderAt = now + 2500 + rnd() * 4000;
  for (let i = 0; i < 6; i++) {
    const x = m.x + Math.floor(rnd() * 7) - 3, y = m.y + Math.floor(rnd() * 7) - 3;
    if ((x === m.x && y === m.y) || !map.isWalkable(x, y) || !map.inZone(m.type, x, y)) continue;
    const p = pathNear(map, m.x, m.y, x, y, 0); if (p && p.length <= 8) { m.path = p; return; }
  }
}
function stepMobs(mobs: Mob[], now: number, dt: number) {
  for (const m of mobs) {
    if (!m.alive) { if (now >= m.respawnAt) { const c = randomCell(m.type); m.x = c.x; m.y = c.y; m.alive = true; m.path = []; m.nextWanderAt = now + 2000; } continue; }
    if (m.path.length) { m.stepAt += dt; const ms = MOBS[m.type].moveMs || 400; while (m.stepAt >= ms && m.path.length) { m.stepAt -= ms; const c = m.path.shift()!; m.x = c.x; m.y = c.y; } }
    else if (now >= m.nextWanderAt) wander(m, now);
  }
}

interface Result { sel: Map<string, number>; fallbackSel: Map<string, { n: number; minD: number; maxD: number }>; maxOut: number; outTicks: number; ticks: number; minDangerD: number; dangerWithin12: Map<string, number>; farthest: { x: number; y: number }; kills: number }
export function simulate(mob: string, level: number, minutes: number, spot?: { x: number; y: number }): Result {
  const st = standing(mob, spot ?? FARM_TABLE.find((f) => f.mob === mob)?.spot), z = zones[mob], mobs = mkMobs();
  let px = st.x, py = st.y, now = 0, target: Mob | null = null, attackLeft = 0, stepLeft = 0;
  const R: Result = { sel: new Map(), fallbackSel: new Map(), maxOut: 0, outTicks: 0, ticks: 0, minDangerD: 1e9, dangerWithin12: new Map(), farthest: { x: px, y: py }, kills: 0 };
  const killMs = Math.min(60_000, killRisk(level, MOBS[mob]).killSec * 1000);
  const DT = 100;
  for (now = 0; now < minutes * 60_000; now += DT) {
    stepMobs(mobs, now, DT);
    if (!target || !target.alive) {
      target = null;
      let bd = 1e9;
      for (const m of mobs) { if (!m.alive) continue; const d = cheb(px, py, m.x, m.y); if (d <= AUTO_RADIUS && d < bd) { bd = d; target = m; } }
      if (target) {
        R.sel.set(target.type, (R.sel.get(target.type) ?? 0) + 1);
        const alive = mobs.some((m) => m.alive && m.type === mob && cheb(px, py, m.x, m.y) <= AUTO_RADIUS);
        if (target.type !== mob || !alive) { const f = R.fallbackSel.get(target.type) ?? { n: 0, minD: 1e9, maxD: 0 }; f.n++; f.minD = Math.min(f.minD, bd); f.maxD = Math.max(f.maxD, bd); R.fallbackSel.set(target.type, f); }
        attackLeft = (target.type === mob ? killMs : Math.min(60_000, killRisk(level, MOBS[target.type]).killSec * 1000));
      }
    }
    if (target) {
      if (cheb(px, py, target.x, target.y) > PLAYER_RANGE) {
        stepLeft -= DT;
        if (stepLeft <= 0) { const p = pathNear(map, px, py, target.x, target.y, PLAYER_RANGE); if (p && p.length) { px = p[0].x; py = p[0].y; } stepLeft = PLAYER_MOVE_MS; }
      } else { attackLeft -= DT; if (attackLeft <= 0) { target.alive = false; target.respawnAt = now + MOB_RESPAWN_MS; R.kills++; target = null; } }
    }
    R.ticks++; const out = distToRect(px, py, z); if (out > 0) R.outTicks++; if (out > R.maxOut) { R.maxOut = out; R.farthest = { x: px, y: py }; }
    for (const [t, zz] of Object.entries(zones)) { if (t === mob || !MOBS[t]) continue; const d = distToRect(px, py, zz); if ((MOBS[t].level ?? 0) > (MOBS[mob].level ?? 0) + 0 || MOBS[t].boss) { if (d < R.minDangerD) R.minDangerD = d; if (d <= AUTO_RADIUS) R.dangerWithin12.set(t, (R.dangerWithin12.get(t) ?? 0) + 1); } }
  }
  return R;
}

export { standing, zones };
export function analyze(log: (s: string) => void = console.log) {
  const out: { mob: string; level: number; st: ReturnType<typeof standing>; r: Result }[] = [];
  log(`แมพ ${map.id} ${map.W}×${map.H} · จุดเกิด (${map.spawn.x},${map.spawn.y}) · รัศมี auto = ${AUTO_RADIUS} ช่อง (cheb)`);
  log("\n== ตารางโซน ==");
  for (const [t, z] of Object.entries(zones)) log(`  ${t.padEnd(15)} ${MOBS[t]?.name ?? "?"} Lv.${MOBS[t]?.level}${MOBS[t]?.boss ? " (บอส)" : ""} โซน x${z.x0}-${z.x1} y${z.y0}-${z.y1} จำนวน ${z.count}`);
  for (const s of FARM_TABLE) {
    const st = standing(s.mob, s.spot);
    log(`\n== จุดยืนบอท: ${MOBS[s.mob].name} (${s.mob}) → (${st.x},${st.y})${st.centerWalkable ? "" : " [ศูนย์กลางเดินไม่ได้ ใช้ช่องใกล้สุด]"} ==`);
    log("  มอนชนิดอื่น: ระยะ cheb จากจุดยืนถึงขอบโซน (ใกล้สุด–ไกลสุด) · ตัวที่อยู่ในรัศมี 12 ได้ = ใกล้สุด ≤ 12");
    for (const [t, z] of Object.entries(zones)) {
      if (!MOBS[t]) continue; const mn = distToRect(st.x, st.y, z), mx = farToRect(st.x, st.y, z);
      log(`  ${t === s.mob ? "★" : " "} ${MOBS[t].name.padEnd(12)} Lv.${String(MOBS[t].level).padEnd(3)}${MOBS[t].boss ? "บอส " : "    "} ${String(mn).padStart(3)}–${String(mx).padEnd(3)} ${mn <= AUTO_RADIUS ? "← อยู่ในรัศมี 12 (เลือกเป็นเป้าได้)" : ""}`);
    }
    const lvls = [s.fromLevel, (FARM_TABLE[FARM_TABLE.indexOf(s) + 1]?.fromLevel ?? 10) - 1];
    for (const lv of lvls) {
      seed = 777 + lv; const R: Result[] = []; for (let i = 0; i < 40; i++) R.push(simulate(s.mob, lv, 15));
      const sel = new Map<string, number>(), fb = new Map<string, { n: number; minD: number; maxD: number }>(); let maxOut = 0, outT = 0, tk = 0, minD = 1e9; const dw = new Map<string, number>(); let kills = 0, far = R[0].farthest;
      for (const r of R) { for (const [k, v] of r.sel) sel.set(k, (sel.get(k) ?? 0) + v); for (const [k, v] of r.fallbackSel) { const f = fb.get(k) ?? { n: 0, minD: 1e9, maxD: 0 }; f.n += v.n; f.minD = Math.min(f.minD, v.minD); f.maxD = Math.max(f.maxD, v.maxD); fb.set(k, f); } if (r.maxOut > maxOut) { maxOut = r.maxOut; far = r.farthest; } outT += r.outTicks; tk += r.ticks; minD = Math.min(minD, r.minDangerD); for (const [k, v] of r.dangerWithin12) dw.set(k, (dw.get(k) ?? 0) + v); kills += r.kills; }
      const tot = [...sel.values()].reduce((a, b) => a + b, 0);
      log(`  -- จำลอง 40 รอบ × 15 นาที ที่ Lv.${lv} (ฆ่ารวม ${kills} ตัว):`);
      log(`     เลือกเป้า: ${[...sel].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${MOBS[k].name} ${(100 * v / tot).toFixed(1)}%`).join(" · ")}`);
      log(`     เป้าที่ "ไม่ใช่ชนิดเป้าหมาย/ไม่มีตัวเป้าหมายในรัศมี" (ช่วงเกิดใหม่): ${fb.size ? [...fb].map(([k, v]) => `${MOBS[k].name} ${v.n} ครั้ง ระยะ ${v.minD}–${v.maxD}`).join(" · ") : "ไม่มีเลย"}`);
      log(`     ตัวละครลอยออกนอกโซนไกลสุด ${maxOut} ช่อง (ที่ ${far.x},${far.y}) · เวลาอยู่นอกโซน ${(100 * outT / tk).toFixed(1)}% · ใกล้โซนอันตรายสุด ${minD} ช่อง`);
      out.push({ mob: s.mob, level: lv, st, r: { sel, fallbackSel: fb, maxOut, outTicks: outT, ticks: tk, minDangerD: minD, dangerWithin12: dw, farthest: far, kills } });
    }
  }
  return out;
}
if (process.argv[1] && /analyze_veteran_bot_spots|run_analyze/.test(process.argv[1] + (process.argv[2] ?? "")) || process.env.VB_ANALYZE === "1") analyze();
