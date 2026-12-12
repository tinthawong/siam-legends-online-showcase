// เทสต์ตัวเดินทางข้ามแมพ (client/src/travel.ts) + เส้นทางบนกราฟแมพจริง
import { createTravel } from "../client/src/travel";
import { mapGraph, nextHop } from "../shared/worldmap";
import { MAPS } from "../shared/map";
import { NPCS } from "../shared/quests";
import { CLASSES } from "../shared/classRules";
import { CLASS_IDS } from "../shared/classConfig";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);

function sim(graph: Record<string, string[]>, start: string) {
  let t = 0, map = start, moving = false, dead = false, loading = false;
  const sent: string[] = [], toasts: string[] = [];
  const tv = createTravel({ graph: () => graph, mapId: () => map, me: () => (loading ? null : { moving, dead }), enter: (to) => { sent.push(`${map}>${to}`); moving = true; return true; }, toast: (x) => toasts.push(x), now: () => t });
  /** จำลอง: เดินถึงทางออกแล้ววาป (โหลดแมพใหม่ 1.2 วิ) */
  const warp = (to: string) => { moving = false; loading = true; map = to; t += 1200; loading = false; };
  return { tv, sent, toasts, step: (ms = 500) => { t += ms; tv.tick(); }, warp, setDead: (v: boolean) => { dead = v; }, setMoving: (v: boolean) => { moving = v; }, now: () => t, map: () => map };
}

group("เดินทางข้ามหลายแมพ");
{
  const g = { a: ["b"], b: ["a", "c"], c: ["b", "d"], d: ["c"] };
  const s = sim(g, "d");
  let arrived = 0;
  ok(s.tv.start("a", () => arrived++), "เริ่มจาก d ไป a สำเร็จ");
  ok(s.sent.join() === "d>c", "ช่วงแรก: เดินเข้าทางออก d→c", s.sent);
  s.step(300); ok(s.sent.length === 1, "กำลังเดิน: ไม่ส่งซ้ำ");
  s.warp("c"); s.step(); ok(s.sent.join() === "d>c,c>b", "ถึง c แล้วเดินต่อไป b", s.sent);
  s.warp("b"); s.step(); ok(s.sent.join() === "d>c,c>b,b>a", "ถึง b แล้วเดินต่อไป a", s.sent);
  s.warp("a"); s.step();
  ok(arrived === 1 && s.tv.active() === null, "ถึงแมพปลายทาง: เรียก onArrive ครั้งเดียว แล้วจบ");
  s.step(); s.step(); ok(arrived === 1, "ไม่เรียก onArrive ซ้ำ");
}
group("ต้นไปปลาย / ปลายไปต้น (ทั้งสองทาง)");
{
  const g = { a: ["b"], b: ["a", "c"], c: ["b"] };
  for (const [from, to] of [["a", "c"], ["c", "a"], ["b", "a"], ["a", "b"]] as const) {
    const s = sim(g, from); let ok1 = false;
    s.tv.start(to, () => { ok1 = true; });
    for (let i = 0; i < 6 && !ok1; i++) { const last = s.sent.at(-1); if (last) s.warp(last.split(">")[1]); s.step(); }
    ok(ok1 && s.map() === to, `${from} → ${to}`, s.sent);
  }
}
group("กันพลาด");
{
  const g = { a: ["b"], b: ["a"], x: [] as string[] };
  const s = sim(g, "a");
  ok(!s.tv.start("a"), "อยู่ที่นั่นแล้ว = false") ; ok(!s.tv.start("x"), "ไม่มีเส้นทาง = false") ; ok(s.sent.length === 0, "ไม่ส่งอะไร");
  const s2 = sim({ a: ["b"], b: ["a"] }, "a"); s2.tv.start("b"); s2.tv.stop(); s2.setMoving(false); s2.step(2000);
  ok(s2.sent.length === 1 && s2.tv.active() === null, "stop(): เลิกทันที ไม่ส่งซ้ำ", s2.sent);
  const s3 = sim({ a: ["b"], b: ["a"] }, "a"); s3.tv.start("b"); s3.setDead(true); s3.setMoving(false); s3.step(3000);
  ok(s3.sent.length === 1, "ตายอยู่ = ไม่สั่งเดิน", s3.sent); s3.setDead(false); s3.step(); ok(s3.sent.length === 2, "ฟื้นแล้วทำต่อ");
  const s4 = sim({ a: ["b"], b: ["a"] }, "a"); s4.tv.start("b"); s4.setMoving(false);
  for (let i = 0; i < 4; i++) { s4.setMoving(false); s4.step(1600); }
  ok(s4.sent.length >= 3 && s4.sent.every((x) => x === "a>b"), "เดินไม่ถึง/ถูกขวาง: ส่งซ้ำทุก 1.5 วิ", s4.sent);
  for (let i = 0; i < 20; i++) { s4.setMoving(false); s4.step(1600); }
  ok(s4.tv.active() === null && s4.toasts.some((x) => /ไม่สำเร็จ/.test(x)), "ติดเกิน 25 วิ = เลิก + แจ้ง", s4.toasts);
  const s5 = sim({ a: ["b"], b: ["a"] }, "a"); s5.tv.start("b"); const g5 = (s5 as unknown as { tv: unknown }).tv; void g5;
  s5.warp("b"); s5.step();
  ok(s5.tv.active() === null, "ถึงทันทีหลังวาปแม้ไม่มี onArrive ก็ไม่พัง");
}
group("กราฟแมพจริงของเกม");
{
  const g = mapGraph(MAPS), ids = Object.keys(MAPS);
  // แมพที่เข้าได้ด้วยการวาปเท่านั้น (ไม่มีทางออกจากแมพอื่นเดินเข้า): ล็อบบี้ดันเจี้ยน/หอคอย (ปุ่ม/NPC วาป 2026-10-25)
  // และเกาะสวรรค์ ลานบัวทิพย์ (เทพธิดาวาป Lv.180 · commit 52f6ff87 2026-10-28) + สวนซากุระทิพย์ต่อจากลานบัว — เดินออกกลับนครสุวรรณได้
  const main = new Set<string>(["nakhon-suwan"]); for (const id of ids) if (id !== "nakhon-suwan" && nextHop(g, "nakhon-suwan", id)) main.add(id);
  const warpOnly = ids.filter((id) => !main.has(id)).sort();
  ok(JSON.stringify(warpOnly) === JSON.stringify(["bamboo-lion", "dungeon-lobby", "asura-crystal", "flame-barge", "golden-lotus-marsh", "golden-tree", "lotus-landing", "sakura-garden", "tower-lobby", "violet-storm", "wind-gate", "frost-isle", "golden-falls"]), "แมพวาปอย่างเดียว = ล็อบบี้ดันเจี้ยน/หอคอย + ลานบัวทิพย์/สวนซากุระ", warpOnly);
  let bad = 0, n = 0;
  for (const a of ids) for (const b of main) if (a !== b) { n++; if (!nextHop(g, a, b)) bad++; }
  ok(bad === 0, `ทุกคู่แมพ ${n} คู่ (ปลายทางเป็นแมพที่เดินถึง) มีเส้นทางถึงกัน · รวมเดินออกจากแมพวาปกลับเครือข่ายหลัก`, bad);
  ok(!!nextHop(g, "lotus-landing", "sakura-garden") && !!nextHop(g, "sakura-garden", "lotus-landing"), "ลานบัวทิพย์ ↔ สวนซากุระ เดินถึงกัน");
  ok(nextHop(g, "rainforest-waterfall", "ban-pak-ao") === "emerald-cave", "น้ำตก → ปากอ่าว: ก้าวแรก = ถ้ำมรกต");
  ok(nextHop(g, "ban-pak-ao", "rainforest-waterfall") === "nakhon-suwan", "ปากอ่าว → น้ำตก: ก้าวแรก = นครสุวรรณ (เส้นทางใหม่ 2026-10-20)");
  // ครูอาชีพทุกคนอยู่แมพที่เดินถึงได้จากทุกแมพ
  for (const c of CLASS_IDS) { const t = NPCS[CLASSES[c].teacher]; ok(!!t && ids.every((m) => m === t.map || !!nextHop(g, m, t.map)), `ครู ${c} (${t?.map}): ไปถึงได้จากทุกแมพ`); }
}
console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
