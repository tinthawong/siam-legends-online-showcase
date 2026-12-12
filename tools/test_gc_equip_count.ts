// เทสต์บัคผู้เล่นแจ้ง (2026-12-02): มีการ์ดเทพ 2 ใบ ใส่อุปกรณ์ 1 ใบ แล้วอีกใบหายจากคลังการ์ด (หน้ากาชา) · ถอดแล้วกลับมาเป็น 2
// ไล่ข้อความจริงจาก server (CardGachaSrv + changed() ลำดับเดียวกับ MapRoom: stats → inv → book_state แล้วค่อย gc_done/gc_result)
// ป้อนเข้าหน้ากาชาจริง (client/src/ui/cardGacha.ts) บน DOM ปลอม แล้วอ่านตัวเลข ×N จาก HTML แท็บคลังการ์ด
// รัน: node tools/run_test_gc_equip_count.mjs
import { cardDefOf, isBoundCard, boundCardId } from "../shared/cardConfig";
import { gcItemId } from "../shared/cardGachaConfig";
import { CardGachaSrv, type GcHost, type GcPlayer } from "../server/src/cardGachaServer";

// ---------- DOM ปลอม: ทุกอย่างเป็น proxy · เก็บค่าที่ตั้ง · เรียกฟังก์ชันด้วยอาร์กิวเมนต์เดิม = ได้ object เดิม (querySelector(".cg-pane") ได้ตัวเดิมทุกครั้ง) ----------
const fake = (): any => {
  const store = new Map<PropertyKey, unknown>(), calls = new Map<string, unknown>();
  return new Proxy(function () { /* */ }, {
    get(_t, k) {
      if (k === Symbol.toPrimitive) return () => "";
      if (k === "then") return undefined;
      if (!store.has(k)) store.set(k, fake());
      return store.get(k);
    },
    set(_t, k, v) { store.set(k, v); return true; },
    apply(_t, _th, args) { const key = JSON.stringify(args.map((a) => (typeof a === "string" ? a : typeof a))); if (!calls.has(key)) calls.set(key, fake()); return calls.get(key); },
  });
};
const g = globalThis as any;
g.document = fake(); g.window = { setTimeout, clearTimeout, addEventListener() { /* */ } };
g.Image = class { onload: unknown; onerror: unknown; src = ""; };
g.requestAnimationFrame = () => 0; g.cancelAnimationFrame = () => { /* */ };
const { mountCardGacha } = await import("../client/src/ui/cardGacha");

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, i?: unknown) => { if (c) { pass++; console.log("  ✓", n); } else { fail++; console.log("  ✗", n, i === undefined ? "" : JSON.stringify(i)); } };

const BRAHMA = gcItemId("brahma"), BRAHMA_CB = boundCardId(BRAHMA);
const now = Date.UTC(2026, 11, 2, 5);

async function scenario(title: string, inv0: [string, number][]) {
  console.log("•", title);
  const mk = (sql: string): any => ({ sql, args: [] as unknown[], bind(...a: unknown[]) { this.args = a; return this; }, async first() { if (/SELECT card_gacha/.test(sql)) return { card_gacha: null }; if (/SELECT gold/.test(sql)) return { gold: 0 }; return null; } });
  const db: any = { prepare: mk, batch: async (st: unknown[]) => st.map(() => ({ meta: { changes: 1 } })) };
  const p: GcPlayer = { id: "p1", userId: "u1", name: "ทดสอบ", dead: false, money: 50_000_000, inv: new Map(inv0), quests: { cardSeen: [] } };
  let ui: ReturnType<typeof mountCardGacha> | null = null;
  // book_state แบบ MapRoom.bookState: นับการ์ดในกระเป๋าตามรหัสปกติ (รวมใบผูก _cb)
  const bookState = () => {
    const cards: Record<string, number> = {}, bound: Record<string, number> = {};
    for (const [item, n] of p.inv) { const d = n > 0 ? cardDefOf(item) : undefined; if (!d) continue; cards[d.id] = (cards[d.id] ?? 0) + n; if (isBoundCard(item)) bound[d.id] = (bound[d.id] ?? 0) + n; }
    return { cards, bound, seen: [...(p.quests.cardSeen ?? [])], equip: [], wings: { registered: [], inBag: [] }, bonus: { hp: 0, statPct: 0 }, ...(p.gc ? { gcEq: { ...p.gc.eq } } : {}) };
  };
  const send = (m: any) => {
    if (!ui) return;
    if (m.t === "book_state") ui.book(m);
    else if (m.t === "gc_state" || m.t === "gc_result" || m.t === "gc_done" || m.t === "gc_err") ui.handle(m);
  };
  const host: GcHost = {
    db: () => db, send: (_p, m) => send(m), here: () => true, otherBusy: () => false, owner: async () => "u1#1",
    give: (q, item, n) => { q.inv.set(item, (q.inv.get(item) ?? 0) + n); },
    money: (q, d) => { q.money += d; }, gold: async () => 0, dust: () => 0,
    changed: () => { send({ t: "stats" }); send({ t: "inv" }); send({ t: "book_state", s: bookState() }); },   // ลำดับเดียวกับ MapRoom.gcSrv.changed
    goldChanged: () => { /* */ },
  };
  const srv = new CardGachaSrv(host, () => 0.5);
  await srv.welcome(p);
  ui = mountCardGacha({ send: (m) => { if (m.t === "gc_open") { void srv.open(p, now); send({ t: "book_state", s: bookState() }); } }, toast: () => { /* */ }, isLocked: () => false });
  ui.open();
  await new Promise((r) => setTimeout(r, 0));
  const pane = (document as any).createElement("div").querySelector(".cg-pane");
  const shown = (id: string): number => {
    const html = String(pane.innerHTML), i = html.indexOf(`data-view="${id}"`);
    if (i < 0) return -1;
    const m = /<b class="cg-cnt">×(\d+)<\/b>/.exec(html.slice(i, html.indexOf("</button>", i)));
    return m ? Number(m[1]) : 0;
  };
  const bagTotal = () => (p.inv.get(BRAHMA) ?? 0) + (p.inv.get(BRAHMA_CB) ?? 0);
  ok(shown(BRAHMA) === 2 && bagTotal() === 2, "ก่อนใส่: คลังการ์ดโชว์ ×2", { shown: shown(BRAHMA), bag: bagTotal() });
  await srv.equip(p, BRAHMA, now);
  ok(bagTotal() === 1 && !!p.gc && Object.values(p.gc.eq).length === 1, "server: ใส่แล้วกระเป๋าเหลือ 1 ใบ (หักใบเดียว)", { inv: [...p.inv] });
  ok(shown(BRAHMA) === 1, "หลังใส่: คลังการ์ดโชว์ ×1 (ไม่ใช่ใบที่สองหายไปด้วย)", { shown: shown(BRAHMA) });
  await srv.unequip(p, Object.keys(p.gc!.eq)[0], now);
  ok(bagTotal() === 2, "server: ถอดแล้วกระเป๋ากลับเป็น 2", { inv: [...p.inv] });
  ok(shown(BRAHMA) === 2, "หลังถอด: คลังการ์ดโชว์ ×2 (ไม่ใช่ ×3)", { shown: shown(BRAHMA) });
  // สุ่ม 1 ครั้ง: ตัวเลขต้องเพิ่มเท่าจำนวนใบที่ได้จริง (book_state มาก่อน gc_result เหมือนกัน)
  const before = new Map(p.inv);
  await srv.pull(p, "coin", 1, `r-${title}`, now);
  const got = [...p.inv].find(([k, n]) => n > (before.get(k) ?? 0))?.[0];
  const gotId = got ? cardDefOf(got)!.id : "";
  const want = [...p.inv].reduce((a, [k, n]) => a + (cardDefOf(k)?.id === gotId ? n : 0), 0);
  ok(!!got && shown(gotId) === want, "หลังสุ่ม: จำนวนการ์ดที่ได้ตรงกับกระเป๋า (ไม่นับซ้ำ)", { got, shown: shown(gotId), want });
}

await scenario("การ์ดปกติ 2 ใบ", [[BRAHMA, 2]]);
await scenario("การ์ดปกติ 1 + ใบผูกตัวละคร 1", [[BRAHMA, 1], [BRAHMA_CB, 1]]);

console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
