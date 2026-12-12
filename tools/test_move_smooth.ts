// เทสต์หน่วย + จำลองการเดิน: client/src/moveSmooth.ts (ฉายตำแหน่งลงเส้นทางใหม่ ไม่ถอยหลัง) · รัน: node tools/run_test_move_smooth.mjs
import { reconcile, MOVE_TUNE } from "../client/src/moveSmooth";
const TILE = 32, ctr = (n: number) => n * TILE + TILE / 2;
let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
const SPEED = TILE / 150;

group("อยู่บนเส้น ล้ำหน้า from");
{ // เดินตรงไปขวา from=(5,5) path 6..10 · ตัวอยู่ที่ x กลางช่อง 6→7 (ล้ำหน้า 1.5 ช่อง)
  const r = reconcile({ x: ctr(5) + 48, y: ctr(5) }, { x: 5, y: 5 }, [6, 7, 8, 9, 10].map((x) => ({ x, y: 5 })), SPEED);
  ok(r.cause === "on-path" && !r.snap, "ล้ำหน้า 1.5 ช่อง = on-path ไม่วาร์ป", r);
  ok(r.path[0].x === 7, "ตัดก้าวที่อยู่ข้างหลังทิ้งทั้งหมด (ก้าวถัดไปคือช่อง 7)", r.path);
  ok(Math.abs(r.lead - 48) < 0.01 && r.wp === null, "lead = 48px ไม่มีจุดเล็ง", r);
}
group("กรณีจริงจากไฟล์วัด: ภาพล้ำหน้า from 49–69px บนเส้นตรง");
for (const lead of [49, 56, 69]) {
  const r = reconcile({ x: ctr(5) + lead, y: ctr(5) }, { x: 5, y: 5 }, [6, 7, 8, 9].map((x) => ({ x, y: 5 })), SPEED);
  ok(!r.snap && r.cause === "on-path" && r.wp === null, `lead ${lead}px = ไม่วาร์ป (เดิมวาร์ปที่ >48px)`, r);
  ok(r.path[0].x === (lead > 64 ? 8 : 7), `lead ${lead}px: ตัดก้าวหลังจุดฉายครบ`, r.path);
}
group("ตัวอยู่หลังก้าวแรก = ไม่ถอย (ตัวอยู่ข้างหน้าช่อง from เล็กน้อย)");
{ const r = reconcile({ x: ctr(5) + 10, y: ctr(5) }, { x: 5, y: 5 }, [6, 7].map((x) => ({ x, y: 5 })), SPEED);
  ok(r.path[0].x === 6, "ยังอยู่ก่อนช่อง 6 → ก้าวแรกยังเป็นช่อง 6", r.path); }
group("นอกเส้น ≤ 2 ช่อง = ไล่เข้าอย่างนุ่ม");
{ const c = { x: ctr(5) + 40, y: ctr(5) + 20 };
  const r = reconcile(c, { x: 5, y: 5 }, [6, 7, 8, 9].map((x) => ({ x, y: 5 })), SPEED);
  ok(r.cause === "off-path" && !r.snap && r.wp !== null, "off-path มีจุดเล็ง", r);
  ok(r.wp!.x > c.x, "จุดเล็งอยู่ข้างหน้า (ไม่ถอยหลัง)", r.wp);
  ok(Math.abs(r.wp!.y - ctr(5)) < 0.01, "จุดเล็งอยู่บนเส้น", r.wp);
  ok(Math.hypot(r.wp!.x - c.x, r.wp!.y - c.y) < TILE * 2, "ระยะไปจุดเล็งสั้น (เข้าเส้นใน ~BLEND_MS)"); }
group("ห่างเกิน SNAP_TILES = วาร์ป");
{ const r = reconcile({ x: ctr(5), y: ctr(5) + TILE * (MOVE_TUNE.SNAP_TILES + 0.5) }, { x: 5, y: 5 }, [6, 7].map((x) => ({ x, y: 5 })), SPEED);
  ok(r.snap && r.cause === "snap", "ห่าง 3.5 ช่อง วาร์ป", r); }
group("เส้นทางหักมุม: ตัดก้าวหลังจุดฉาย");
{ // from (5,5) → (6,5) → (6,6) → (6,7) · ตัวอยู่ที่ (6,5) ล้ำไปทางล่างเล็กน้อย
  const r = reconcile({ x: ctr(6), y: ctr(5) + 8 }, { x: 5, y: 5 }, [{ x: 6, y: 5 }, { x: 6, y: 6 }, { x: 6, y: 7 }], SPEED);
  ok(r.path[0].x === 6 && r.path[0].y === 6, "ตัดช่อง (6,5) ที่ผ่านแล้ว เหลือเริ่มที่ (6,6)", r.path); }
group("server สั่งหยุด (path ว่าง)");
{ const fin = reconcile({ x: ctr(5) + 12, y: ctr(5) }, { x: 5, y: 5 }, [], SPEED, { x: 6, y: 5 });
  ok(fin.cause === "stop-finish" && fin.path[0].x === 6, "ตัวเลย from ไปแล้ว → เดินให้จบก้าว ไม่ถอยกลับ", fin);
  const back = reconcile({ x: ctr(5) - 6, y: ctr(5) }, { x: 5, y: 5 }, [], SPEED, { x: 6, y: 5 });
  ok(back.cause === "stop" && back.path[0].x === 5, "ตัวยังไม่ถึง from → ไปที่ from", back);
  const far = reconcile({ x: ctr(5) + 200, y: ctr(5) }, { x: 5, y: 5 }, [], SPEED, null);
  ok(far.snap, "หยุดแต่ห่างเกิน 3 ช่อง วาร์ป", far); }

group("จำลองการเดิน: ไม่มีการถอยหลังที่มองเห็น (ก่อน/หลัง)");
{
  // server จริงนับเป็นช่อง + tick 100 ms · client เดินตาม path ด้วย dt=6ms (165fps) · จอยสติ๊กส่งปลายทางใหม่ทุก 150ms เดินตรงไปขวา 4 ช่องข้างหน้า
  const sim = (mode: "old" | "new", rtt: number) => {
    const speedMs = 150, TICK = 100;
    let sx = 5, sPath: number[] = [], nextStep = 0;              // server (แกน x อย่างเดียว)
    const cli = { x: ctr(5), path: [] as number[], wp: null as number | null };
    let back = 0, snaps = 0, pulls = 0, prevMove = 0, maxLead = 0;
    const inflight: { at: number; from: number; path: number[] }[] = [];
    const dt = 6; let lastSend = -1e9;
    for (let t = 0; t < 30000; t += dt) {
      // server tick
      if (Math.floor(t / TICK) !== Math.floor((t - dt) / TICK)) {
        const now = Math.floor(t / TICK) * TICK;
        while (sPath.length && now >= nextStep) { sx = sPath.shift()!; if (sPath.length) nextStep += speedMs; }
      }
      // client ส่ง move (จอยสติ๊ก): เมื่อเหลือก้าว ≤ 2 และผ่าน 150ms
      if (t - lastSend >= 150 && cli.path.length <= 2) {
        lastSend = t;
        const goal = Math.floor((cli.x - TILE / 2) / TILE + 0.5) + 4;
        // server รับหลัง rtt/2 → repath: เก็บก้าวที่ค้างอยู่ แล้วต่อไปยังเป้าหมาย
        setTimeout0(t + rtt / 2, () => {
          const pend = sPath[0]; const startX = pend ?? sx;
          const np: number[] = []; for (let x = startX + (pend === undefined ? 1 : 1); x <= goal; x++) np.push(x);
          if (pend === undefined) { sPath = np; nextStep = Math.floor(t / 1) + rtt / 2 + speedMs; } else sPath = [pend, ...np];
          inflight.push({ at: t + rtt, from: sx, path: sPath.slice() });
        });
      }
      runTimers(t);
      // client รับ move
      while (inflight.length && inflight[0].at <= t) {
        const m = inflight.shift()!;
        const drift = Math.abs(cli.x - ctr(m.from));
        if (mode === "new") {
          const r = reconcile({ x: cli.x, y: ctr(5) }, { x: m.from, y: 5 }, m.path.map((x) => ({ x, y: 5 })), SPEED, !m.path.length ? (cli.path[0] !== undefined ? { x: cli.path[0], y: 5 } : null) : null);
          if (r.snap) { snaps++; cli.x = ctr(m.from); }
          cli.path = r.path.map((c) => c.x); cli.wp = r.wp ? r.wp.x : null;
        } else {
          if (drift > TILE * 1.5) { snaps++; cli.x = ctr(m.from); } else if (drift > 4) pulls++;
          const path = m.path.slice();
          if (cli.path.length && path.length > 1 && (path[1] - path[0]) * (cli.x - ctr(path[0])) > 0) path.shift();
          cli.path = path;
        }
        maxLead = Math.max(maxLead, cli.x - ctr(m.from));
      }
      // client เดิน
      let rest = SPEED * dt; const x0 = cli.x;
      while ((cli.path.length || cli.wp !== null) && rest > 0) {
        const tx = cli.wp !== null ? cli.wp : ctr(cli.path[0]); const d = tx - cli.x, a = Math.abs(d);
        if (a <= rest) { cli.x = tx; if (cli.wp !== null) cli.wp = null; else cli.path.shift(); rest -= a; } else { cli.x += Math.sign(d) * rest; rest = 0; }
      }
      const mv = cli.x - x0; if (mv < -0.3 && prevMove > 0.3) back++; if (Math.abs(mv) > 0.01) prevMove = mv;
    }
    return { back, snaps, pulls, maxLead: Math.round(maxLead) };
  };
  const timers: { at: number; fn: () => void }[] = [];
  function setTimeout0(at: number, fn: () => void) { timers.push({ at, fn }); }
  function runTimers(t: number) { for (let i = timers.length - 1; i >= 0; i--) if (timers[i].at <= t) { const f = timers[i].fn; timers.splice(i, 1); f(); } }
  for (const rtt of [5, 100]) {
    const o = sim("old", rtt), n = sim("new", rtt);
    console.log(`  RTT ${rtt}ms  เดิม: ถอยเห็น ${o.back} วาร์ป ${o.snaps} ดึง>4px ${o.pulls} ล้ำหน้าสูงสุด ${o.maxLead}px | ใหม่: ถอยเห็น ${n.back} วาร์ป ${n.snaps} ล้ำหน้าสูงสุด ${n.maxLead}px`);
    ok(n.back === 0, `RTT ${rtt}: โหมดใหม่ไม่มีถอยหลังที่มองเห็น`, n);
    ok(n.snaps === 0, `RTT ${rtt}: โหมดใหม่ไม่วาร์ป`, n);
  }
}
group("เน็ตแกว่ง (2026-10-19): ข้อความหยุดมาช้า ไม่ดึงถอยหลัง · ตามหลัง = เร่งตาม");
{
  // เดินไปทางขวา ตัวอยู่ช่อง 6 แล้ว server เพิ่งบอกหยุดที่ช่อง 5 (มาช้า) → หยุดในช่องที่ยืน ไม่เดินกลับช่อง 5
  const r = reconcile({ x: ctr(6), y: ctr(3) }, { x: 5, y: 3 }, [], SPEED, null, { x: 1, y: 0 });
  ok(r.cause === "stop-ahead" && r.path[0].x === 6 && !r.snap, "หยุดช่องที่ยืนอยู่ (6) ไม่ถอยไป 5", r);
  const back = reconcile({ x: ctr(4), y: ctr(3) }, { x: 5, y: 3 }, [], SPEED, null, { x: 1, y: 0 });
  ok(back.cause === "stop" && back.path[0].x === 5, "ยังไม่ถึง from = เดินต่อไปให้ถึง (ไปข้างหน้า)");
  // ตัวอยู่ช่อง 3 แต่ server อยู่ช่อง 5 แล้วเดินต่อ → เร่งตาม behind ≈ 2 ช่อง ไม่วาร์ป
  const c = reconcile({ x: ctr(3), y: ctr(3) }, { x: 5, y: 3 }, [{ x: 6, y: 3 }, { x: 7, y: 3 }], SPEED, null, { x: 1, y: 0 });
  ok(!c.snap && Math.abs(c.behind - 2 * TILE) < 1 && MOVE_TUNE.CATCHUP_MUL > 1, "ตามหลัง 2 ช่อง = เร่งตาม (ไม่วาร์ป)", c);
  const on = reconcile({ x: ctr(5), y: ctr(3) }, { x: 5, y: 3 }, [{ x: 6, y: 3 }], SPEED);
  ok(on.behind === 0, "อยู่ตรงตำแหน่ง server = ไม่เร่ง");
}
console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
