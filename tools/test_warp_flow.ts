// เทสต์ตัวควบคุมเปลี่ยนแมพ (client/src/warpFlow.ts) ด้วยนาฬิกาปลอม + Net ปลอม: วาปซ้อน/ซ้ำ, net เก่าปิดช้า, สร้าง net ล้ม/ช้า, ไม่เข้าแมพภายในเวลา, หลุดกลางทาง, ถูกเตะ
import { CLOSE_KICKED, CLOSE_UPDATE, CLOSE_WARP } from "../shared/protocol";
import { JOIN_MAX_MS, JOIN_TIMEOUT_MS, MAX_DROP_RETRIES, MAX_REFUSED_RETRIES, REFUSED_RETRY_MS, dropDelayMs, MAX_JOIN_ATTEMPTS, WarpFlow, type NetLike } from "../client/src/warpFlow";
let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);

class FNet implements NetLike { onClose: ((c: number) => void) | null = null; onOpen: (() => void) | null = null; closed = false; constructor(public id: number) {} }
function rig(opts: { makeDelay?: number[]; makeFail?: number[] } = {}) {
  let t = 0, tid = 0, made = 0;
  const view = { hidden: false };
  const timers = new Map<number, { at: number; fn: () => void }>();
  const pendingMakes: (() => void)[] = [];
  const ev: string[] = [];
  const nets: FNet[] = [];
  const flow = new WarpFlow<FNet>({
    hidden: () => view.hidden,
    setTimer: (fn, ms) => { const id = ++tid; timers.set(id, { at: t + ms, fn }); return id; },
    clearTimer: (id) => { timers.delete(id); },
    makeNet: () => new Promise((res, rej) => {
      const k = ++made, n = new FNet(k); nets.push(n);
      const go = () => { if (opts.makeFail?.includes(k)) rej(new Error("x")); else res(n); };
      if (opts.makeDelay?.[k - 1]) pendingMakes.push(go); else go();
    }),
    closeNet: (n) => { n.closed = true; ev.push(`close${n.id}`); },
    restartScene: (map, n) => ev.push(`scene(${map},net${n.id})`),
    showLoading: (tx) => ev.push(`show:${tx}`), hideLoading: () => ev.push("hide"), fail: (k) => ev.push(`fail:${k}`), now: () => t,
  });
  const advance = (ms: number) => { const end = t + ms; for (;;) { const next = [...timers.entries()].filter(([, v]) => v.at <= end).sort((a, b) => a[1].at - b[1].at)[0]; if (!next) break; t = next[1].at; timers.delete(next[0]); next[1].fn(); } t = end; };
  const flush = () => new Promise<void>((r) => setTimeout(r, 0));
  return { view, flow, ev, nets, advance, flush, release: () => pendingMakes.shift()?.() };
}

group("วาปปกติ: หน้าจอโหลดอยู่จนเข้าแมพสำเร็จ");
{
  const r = rig(); r.flow.warp("thung-na", "ทุ่งนา"); await r.flush();
  ok(r.ev[0].startsWith("show:") && r.ev.includes("scene(thung-na,net1)") && !r.ev.includes("hide"), "แสดงหน้าโหลด → เริ่มฉาก ยังไม่ซ่อน", r.ev);
  r.flow.joined();
  ok(r.ev.at(-1) === "hide" && r.flow.state === "joined", "เข้าแมพสำเร็จ → ซ่อนหน้าโหลด");
  r.flow.joined(); ok(r.ev.filter((e) => e === "hide").length === 1, "joined ซ้ำไม่ซ่อนซ้ำ");
}
group("วาปซ้อน 3 แมพใน 1–2 วินาที (เหมือนแชทจริง: เข้าสู่ ทุ่งนา ×2): ต้องจบที่รุ่นสุดท้ายเท่านั้น");
{
  const r = rig({ makeDelay: [1, 1, 0] });   // net ตัวที่ 1–2 สร้างช้า
  r.flow.warp("A", "เอ"); r.flow.warp("B", "บี"); r.flow.warp("C", "ซี"); await r.flush();
  r.release(); r.release(); await r.flush();
  const scenes = r.ev.filter((e) => e.startsWith("scene("));
  ok(scenes.length === 1 && scenes[0] === "scene(C,net3)", "เริ่มฉากแค่ครั้งเดียว = แมพสุดท้าย (C)", scenes);
  ok(r.nets[0].closed && r.nets[1].closed && !r.nets[2].closed, "net ของรุ่นเก่า (ที่สร้างเสร็จหลังถูกแทนที่) ถูกปิดทิ้งหมด", r.nets.map((n) => n.closed));
  r.flow.joined(); ok(r.ev.filter((e) => e === "hide").length === 1, "ซ่อนหน้าโหลดครั้งเดียว");
}
group("วาปซ้ำแมพเดียวกันสองครั้ง (ข้อความ warp มาซ้ำ)");
{
  const r = rig(); r.flow.warp("thung-na", "ทุ่งนา"); await r.flush(); r.flow.warp("thung-na", "ทุ่งนา"); await r.flush();
  ok(r.ev.filter((e) => e.startsWith("scene(")).length === 2 && r.nets[0].closed && !r.nets[1].closed, "รุ่นหลังชนะ รุ่นแรกถูกปิด (ไม่มี net ซ้อนสองตัว)", r.ev);
}
group("การปิดของ net เก่า (มาช้า) ต้องไม่รบกวนรุ่นใหม่");
{
  const r = rig(); r.flow.warp("A", "เอ"); await r.flush(); const old = r.nets[0]; const oldClose = old.onClose; r.flow.warp("B", "บี"); await r.flush();
  oldClose?.(1006);
  ok(r.nets.length === 2 && r.ev.filter((e) => e.startsWith("show:")).length === 2, "ไม่มีการต่อใหม่จากการปิดของ net เก่า", r.ev);
}
group("วาปไม่ดีดตัวเองด้วย CLOSE_WARP");
{
  const r = rig(); r.flow.warp("A", "เอ"); await r.flush(); r.flow.joined();
  r.nets[0].onClose?.(CLOSE_WARP);
  ok(r.nets.length === 1 && !r.ev.includes("fail:drop"), "CLOSE_WARP ไม่ทำให้ต่อใหม่");
}
group("ไม่เข้าแมพภายในเวลา: ลองใหม่ แล้วขึ้นหน้าต่าง (ไม่ค้างเงียบ)");
{
  const r = rig(); r.flow.warp("A", "เอ"); await r.flush();
  r.advance(JOIN_TIMEOUT_MS + 10); await r.flush();
  ok(r.nets.length === 2 && r.nets[0].closed && r.ev.filter((e) => e.startsWith("scene(")).length === 2, "หมดเวลา → สร้าง net ใหม่ ลองอีกครั้ง", r.ev);
  r.advance(JOIN_TIMEOUT_MS + 10); await r.flush();
  ok(r.nets.length === 3, "ลองครั้งที่ 3");
  r.advance(JOIN_TIMEOUT_MS + 10); await r.flush();
  ok(r.ev.at(-1) === "fail:join" && r.ev.includes("hide") && r.flow.state === "failed" && r.nets.length === MAX_JOIN_ATTEMPTS, "ครบ 3 ครั้งยังไม่เข้า → ซ่อนโหลด + หน้าต่างบอกผู้เล่น", r.ev);
}
group("สร้าง net ล้ม (ขอ token ไม่ได้/เครือข่าย): ลองใหม่แล้วบอกผู้เล่น");
{
  const r = rig({ makeFail: [1, 2, 3] }); r.flow.warp("A", "เอ"); await r.flush(); await r.flush(); await r.flush();
  ok(r.ev.at(-1) === "fail:join" && r.flow.state === "failed", "ล้ม 3 รอบ → fail:join", r.ev);
  const r2 = rig({ makeFail: [1] }); r2.flow.warp("A", "เอ"); await r2.flush(); await r2.flush();
  r2.flow.joined(); ok(r2.flow.state === "joined" && r2.ev.includes("hide"), "ล้มครั้งแรกแล้วรอบสองสำเร็จ → เข้าแมพได้");
}
group("หลุดกลางเกม: ต่อใหม่ตามเดิม · ถูกเตะ = ไม่ต่อ");
{
  const r = rig(); r.flow.adopt(new FNet(0)); const first = r.flow.net!; r.flow.joined();
  (first.onOpen?.(), first.onClose?.(1006)); r.advance(800); await r.flush();
  ok(r.nets.length === 1 && r.ev.some((e) => e === "scene(null,net1)"), "หลุด → รอ 0.8 วิ แล้วต่อใหม่ (ฉากใช้แมพเดิม)", r.ev);
  r.nets[0].onClose?.(CLOSE_KICKED);
  ok(r.ev.at(-1) === "fail:kicked", "ถูกเตะ → หน้าต่างถูกเตะ ไม่ต่อใหม่");
  const q = rig(); q.flow.adopt(new FNet(0)); q.flow.joined();
  for (let i = 0; i < MAX_DROP_RETRIES; i++) { (q.flow.net!.onOpen?.(), q.flow.net!.onClose?.(1006)); q.advance(dropDelayMs(i + 1) + 5); await q.flush(); q.flow.joined(); }
  ok(q.nets.length === MAX_DROP_RETRIES, "หลุดซ้ำ 5 ครั้งต่อใหม่ครบ (joined ทุกรอบ ตัวนับรีเซ็ต)", q.nets.length);
  const z = rig(); z.flow.adopt(new FNet(0));
  for (let i = 0; i < MAX_REFUSED_RETRIES + MAX_DROP_RETRIES; i++) { z.flow.net!.onClose?.(1006); z.advance(60_000); await z.flush(); }   // ต่อไม่ติดเลย: ลองแบบรอ server พร้อมก่อน แล้วค่อยกติกาหลุด
  z.flow.net!.onClose?.(1006);
  ok(z.ev.at(-1) === "fail:drop", "หลุดต่อเนื่องไม่เคยเข้าแมพได้เกิน 5 ครั้ง → หน้าต่างหลุดการเชื่อมต่อ", z.ev.slice(-3));
}
group("วาประหว่างรอต่อใหม่หลังหลุด: รุ่นวาปชนะ ตัวจับเวลาต่อใหม่ถูกยกเลิก");
{
  const r = rig(); r.flow.adopt(new FNet(0)); r.flow.joined(); (r.flow.net!.onOpen?.(), r.flow.net!.onClose?.(1006));
  r.flow.warp("B", "บี"); await r.flush(); r.advance(5000); await r.flush();
  ok(r.nets.length === 1 && r.ev.filter((e) => e.startsWith("scene(")).length === 1, "ต่อใหม่ครั้งเดียว (แมพ B)", r.ev);
}

group("แท็บถูกซ่อน (พื้นหลัง/ปิดจอ): ไม่นับหมดเวลาเข้าแมพ · กลับมาเห็นแล้วนับใหม่ (ไม่ขึ้น 'เข้าแมพไม่สำเร็จ' ตอนกลับมา)");
{
  const r = rig(); r.flow.warp("A", "เอ"); await r.flush();
  r.view.hidden = true; r.advance(JOIN_TIMEOUT_MS * 6); await r.flush();
  ok(r.flow.state === "connecting" && r.ev.filter((e) => e.startsWith("scene(")).length === 1 && !r.ev.some((e) => e.startsWith("fail")), "ซ่อนนาน 2 นาที: ยังรอ ไม่ลองใหม่ ไม่ขึ้นหน้าต่างล้มเหลว", r.ev);
  r.view.hidden = false; r.flow.resume(); r.advance(JOIN_TIMEOUT_MS - 1000); await r.flush();
  ok(r.flow.state === "connecting" && r.ev.filter((e) => e.startsWith("scene(")).length === 1, "กลับมาเห็น: นับใหม่ ยังมีเวลาให้ภาพโหลดอีกเต็ม JOIN_TIMEOUT_MS", r.ev);
  r.advance(2000); await r.flush();
  ok(r.ev.filter((e) => e.startsWith("scene(")).length === 2, "เห็นอยู่แล้วเงียบเกินเวลา = ลองใหม่ตามเดิม", r.ev);
}

group("เน็ตช้า: ภาพยังโหลดคืบหน้าอยู่ = ไม่ถือว่าหมดเวลา (ต่ออายุได้ แต่ไม่เกินเพดาน)");
{
  const r = rig(); r.flow.warp("A", "เอ"); await r.flush();
  r.advance(15_000); r.flow.progress(0.2); r.advance(15_000); r.flow.progress(0.5); r.advance(15_000);
  ok(r.flow.state === "connecting" && r.ev.filter((e) => e.startsWith("scene(")).length === 1, "45 วิแล้วยังคืบหน้าอยู่: ยังไม่ลองใหม่", r.ev);
  r.advance(JOIN_TIMEOUT_MS + 100); await r.flush();
  ok(r.ev.filter((e) => e.startsWith("scene(")).length === 2, "เงียบเกิน JOIN_TIMEOUT_MS = ลองใหม่ตามเดิม", r.ev);
  ok(r.flow.diag.progress === 0 && !r.flow.diag.opened, "รอบใหม่ล้างข้อมูลวินิจฉัย");
}
{
  const r = rig(); r.flow.warp("A", "เอ"); await r.flush();
  for (let i = 0; i < 20; i++) { r.advance(10_000); r.flow.progress(0.1 + i / 100); }   // คืบหน้าทุก 10 วิ ตลอด 200 วิ
  await r.flush();
  ok(r.ev.filter((e) => e.startsWith("scene(")).length >= 2 && JOIN_MAX_MS < 200_000, "คืบหน้าไม่หยุดก็ไม่ค้างตลอดไป: เกินเพดาน JOIN_MAX_MS = ลองใหม่", r.ev);
}
{
  const r = rig(); r.flow.warp("A", "เอ"); await r.flush(); r.flow.net!.onOpen?.(); r.flow.progress(0.4);
  ok(r.flow.diag.opened && r.flow.diag.progress === 0.4, "บันทึกว่า WebSocket เปิดแล้วและภาพโหลดถึง 40% (ไว้ขึ้นในข้อความตอนล้มเหลว)");
  r.flow.joined(); r.flow.progress(0.9); r.advance(JOIN_TIMEOUT_MS * 2);
  ok(r.ev.filter((e) => e.startsWith("scene(")).length === 1 && !r.ev.some((e) => e.startsWith("fail")), "เข้าแมพแล้ว progress ที่มาช้าไม่ทำให้เกิดอะไร");
}

group("หลุดแล้วระหว่างรอต่อใหม่ มีภาพโหลดคืบหน้า/กลับมาเห็นหน้า: ต้องต่อใหม่จริง (บั๊ก 2026-10-19 ค้างหน้าโหลด 95%)");
for (const poke of ["progress", "resume", "update"] as const) {
  const r = rig(); r.flow.warp("A", "เอ"); await r.flush();   // ยังไม่ joined (ภาพยังโหลด) แล้ว net หลุด
  (r.flow.net!.onOpen?.(), r.flow.net!.onClose?.(poke === "update" ? CLOSE_UPDATE : 1006));
  if (poke === "resume") r.flow.resume(); else r.flow.progress(1);
  r.advance(2_000); await r.flush();
  ok(r.ev.filter((e) => e.startsWith("scene(")).length === 2, `หลุด → ${poke} ระหว่างรอ → ยังเริ่มรุ่นใหม่ภายใน 2 วิ`, r.ev);
}

group("server ปฏิเสธก่อนเปิด (503 ช่วง ChatHub เพิ่งเปิด 70 วิ): ลองซ้ำทุก 3 วิ ไม่กินโควตาหลุด ไม่ค้างหน้าโหลด");
{
  const r = rig(); r.flow.adopt(new FNet(0));
  r.flow.net!.onClose?.(1006);   // ไม่เคยเปิด
  ok(r.ev.at(-1)?.startsWith("show:เซิร์ฟเวอร์กำลังเตรียมพร้อม") ?? false, "ขึ้นข้อความรอเซิร์ฟเวอร์พร้อม", r.ev);
  for (let i = 0; i < 25; i++) { r.advance(REFUSED_RETRY_MS + 5); await r.flush(); if (i < 24) r.flow.net!.onClose?.(1006); }   // ถูกปฏิเสธ 25 ครั้ง (~75 วิ เกินช่วงกัน 70 วิ)
  ok(!r.ev.some((e) => e.startsWith("fail:")), "ยังไม่ยอมแพ้ระหว่างช่วงกัน 70 วิ", r.ev.filter((e) => e.startsWith("fail")));
  r.flow.net!.onOpen?.(); r.flow.joined();
  ok(r.flow.state === "joined" && r.ev.at(-1) === "hide", "server พร้อมแล้วเข้าได้ ซ่อนหน้าโหลด");
  r.flow.net!.onClose?.(1006); r.advance(dropDelayMs(1) + 5); await r.flush();
  ok(r.ev.some((e) => e.includes("กำลังเชื่อมต่อใหม่")), "เปิดได้แล้วหลุดกลางเกม = กติกาหลุดเดิม (ไม่ใช่รอ server พร้อม)", r.ev.slice(-3));
}

console.log(`\nผ่าน ${pass} ข้อ ไม่ผ่าน ${fail} ข้อ`); process.exit(fail ? 1 : 0);
