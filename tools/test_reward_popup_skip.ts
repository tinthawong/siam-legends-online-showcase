// เทสต์ป๊อปอัพรางวัลเควสเดิม (rewardPopup) กับ dep skip(id): เควสที่ระบบเควสเด้งเอง (qa.handles) ดูแล → ไม่เข้าคิว/ไม่เปิดซ้ำ · ที่ไม่ดูแล → ทำงานเหมือนเดิม
// ใช้ DOM จำลองเล็ก ๆ (ไม่มี jsdom) · รัน: node tools/run_test_reward_popup_skip.mjs
let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);

// ---------- DOM จำลอง ----------
class FakeEl {
  tag: string; className = ""; hidden = false; id = ""; style: Record<string, string> & { setProperty(k: string, v: string): void } = { setProperty() {} } as never;
  children: FakeEl[] = []; textContent = ""; onclick: (() => void) | null = null; onload: (() => void) | null = null; disabled = false;
  classList = { add() {}, remove() {} };
  constructor(tag: string) { this.tag = tag; }
  appendChild(c: FakeEl) { this.children.push(c); return c; }
  append(...c: FakeEl[]) { this.children.push(...c); }
  replaceChildren(...c: FakeEl[]) { this.children = c; }
  setAttribute() {} addEventListener() {} remove() {} animate() { return { onfinish: null }; }
  querySelector() { return null; } getBoundingClientRect() { return { left: 0, top: 0, width: 0, height: 0 }; }
  cloneNode() { return new FakeEl(this.tag); }
  set innerHTML(_v: string) {}
}
const all: FakeEl[] = [];
const g = globalThis as Record<string, unknown>;
g.document = {
  createElement: (t: string) => { const e = new FakeEl(t); all.push(e); return e; },
  createElementNS: (_n: string, t: string) => new FakeEl(t),
  body: new FakeEl("body"), getElementById: () => null, querySelector: () => null,
};
g.window = { innerWidth: 1000, innerHeight: 800, devicePixelRatio: 1, addEventListener() {}, setInterval: () => 0, setTimeout, clearTimeout };

const { createRewardPopup } = await import("../client/src/ui/rewardPopup");
const { QUESTS } = await import("../shared/quests");
type Log = { active: Record<string, number>; done: string[] };

/** สร้างป๊อปอัพใหม่ (DOM จำลองชุดใหม่) · skipIds = เควสที่ qa ดูแล */
function make(log: Log, skipIds: Set<string> | null) {
  const claims: string[] = [];
  all.length = 0;
  const p = createRewardPopup({
    log: () => log, inv: () => 0, level: () => 20, claim: (id) => claims.push(id), inCombat: () => false, levelUpShowing: () => false, onClaimed: () => {},
    ...(skipIds ? { skip: (id: string) => skipIds.has(id) } : {}),
  });
  const back = all.find((e) => e.id === "qreward")!;
  const ribbonText = () => { const rb = all.find((e) => e.className === "qr-ribbon")!; return rb.children[1]?.textContent ?? ""; };
  const press = () => all.find((e) => e.className === "qr-btn")!.onclick?.();
  return { p, claims, shown: () => !back.hidden, ribbonText, press };
}
const kill = (id: string) => ({ id, n: QUESTS[id].count });
const FROG = kill("q103"), CRAB = kill("q101");   // เควสเดิม claim:"popup" ทั้งคู่ (kill ครบ = พร้อมรับ)
ok(QUESTS[FROG.id].claim === "popup" && QUESTS[CRAB.id].claim === "popup" && QUESTS[FROG.id].autoOffer, "เควสที่ใช้เทสต์ = claim popup + autoOffer (ระบบเด้งเองดูแลได้)");
const done = (...qs: { id: string; n: number }[]): Log => ({ active: Object.fromEntries(qs.map((q) => [q.id, q.n])), done: [] });

group("เควสที่ระบบเด้งเองดูแล → ป๊อปอัพเดิมไม่เปิด (มีการ์ดเดียวคือการ์ด qa)");
{
  const t = make(done(FROG), new Set([FROG.id]));
  t.p.refresh();
  ok(!t.shown(), "refresh: ไม่เปิดป๊อปอัพ");
  ok(!t.p.isReady(FROG.id), "isReady = false");
  t.p.open(FROG.id);
  ok(!t.shown(), "open() ตรง ๆ ก็ไม่เปิด");
  t.p.refresh(); t.p.refresh();
  ok(!t.shown() && t.claims.length === 0, "refresh ซ้ำ ๆ ก็ไม่เปิด ไม่ส่ง claim");
}
group("เควสที่ระบบเด้งเองไม่ดูแล → ป๊อปอัพเดิมทำงานเหมือนเดิม");
{
  const a = make(done(FROG), null);   // ไม่มี skip เลย (เหมือนเดิมก่อนแก้)
  a.p.refresh();
  ok(a.shown() && a.ribbonText() === `เควสสำเร็จ · ${QUESTS[FROG.id].name}` && a.p.isReady(FROG.id), "ไม่มี dep skip: เปิดการ์ดของเควสนั้น");
  a.press();
  ok(a.claims.join() === FROG.id, "กดรับรางวัล → ส่ง claimQuest ของเควสนั้น", a.claims);
  const b = make(done(FROG), new Set());   // skip ให้ false ทุกเควส
  b.p.refresh();
  ok(b.shown() && b.ribbonText().includes(QUESTS[FROG.id].name), "skip คืน false: เปิดเหมือนเดิม");
  const c = make({ active: { [FROG.id]: FROG.n - 1 }, done: [] }, new Set());
  c.p.refresh();
  ok(!c.shown(), "ยังไม่ครบ: ไม่เปิด (เหมือนเดิม)");
}
group("เควสสองอันครบพร้อมกัน → ไม่เปิดซ้ำซ้อน");
{
  const both = new Set([FROG.id, CRAB.id]);
  const t = make(done(FROG, CRAB), both);
  t.p.refresh();
  ok(!t.shown() && t.claims.length === 0, "ทั้งคู่ qa ดูแล: ป๊อปอัพเดิมไม่เปิดเลย");
  const m = make(done(FROG, CRAB), new Set([FROG.id]));   // qa ดูแลกบบัว · ปูนาไม่
  m.p.refresh();
  ok(m.shown() && m.ribbonText().includes(QUESTS[CRAB.id].name) && !m.ribbonText().includes(QUESTS[FROG.id].name), "ผสม: เปิดเฉพาะเควสที่ qa ไม่ดูแล (ปูนา) ไม่เปิดของกบบัว", m.ribbonText());
  m.press();
  ok(m.claims.join() === CRAB.id, "ส่ง claim เฉพาะเควสของป๊อปอัพ", m.claims);
  const none = make(done(FROG, CRAB), null);   // ไม่ดูแลทั้งคู่: เหมือนเดิม = ทีละใบ (ใบแรกเปิด ใบสองรอคิว)
  none.p.refresh();
  ok(none.shown() && none.claims.length === 0, "ไม่มี skip: เปิดทีละใบตามคิวเดิม");
}
group("ผู้เล่นปิดการ์ดอัตโนมัติภายหลัง (skip กลับเป็น false) → ป๊อปอัพเดิมกลับมารับช่วง");
{
  const ids = new Set([FROG.id]);
  const t = make(done(FROG), ids);
  t.p.refresh();
  ok(!t.shown(), "ตอนแรก qa ดูแล: ไม่เปิด");
  ids.delete(FROG.id);
  t.p.refresh();
  ok(t.shown(), "เลิกดูแลแล้ว refresh: เปิด (ไม่ถูกจำว่าเคยเด้งไปแล้ว)");
}

console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
