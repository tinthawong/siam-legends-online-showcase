// เทสต์หน้าเลือกอาชีพ / ร้านชุดมือใหม่ฝั่ง client (client/src/ui/classUi.ts) ด้วย DOM จำลองเล็ก ๆ (ไม่มี jsdom) · ไม่ใช้เบราว์เซอร์/พอร์ต
// รัน: node tools/run_test_class_ui.mjs
import type { ClientMsg, PlayerStats } from "../shared/protocol";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);

class FakeEl {
  tag: string; className = ""; id = ""; textContent = ""; type = ""; disabled = false; alt = ""; src = ""; srcset = ""; sizes = ""; width = 0; height = 0;
  children: FakeEl[] = []; parent: FakeEl | null = null; attrs: Record<string, string> = {}; listeners: Record<string, ((e: unknown) => void)[]> = {};
  constructor(tag: string) { this.tag = tag; }
  appendChild(c: FakeEl) { c.parent = this; this.children.push(c); return c; }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter((x) => x !== this); this.parent = null; }
  setAttribute(k: string, v: string) { this.attrs[k] = v; }
  addEventListener(t: string, fn: (e: unknown) => void) { (this.listeners[t] ??= []).push(fn); }
  fire(t: string, e: unknown = {}) { for (const f of this.listeners[t] ?? []) f(e); }
  walk(): FakeEl[] { return [this, ...this.children.flatMap((c) => c.walk())]; }
}
const body = new FakeEl("body"), head = new FakeEl("head");
const docListeners: Record<string, ((e: unknown) => void)[]> = {};
const g = globalThis as Record<string, unknown>;
g.document = {
  createElement: (t: string) => new FakeEl(t), body, head,
  getElementById: (id: string) => [...head.walk(), ...body.walk()].find((e) => e.id === id) ?? null,
  addEventListener: (t: string, fn: (e: unknown) => void) => { (docListeners[t] ??= []).push(fn); },
  removeEventListener: (t: string, fn: (e: unknown) => void) => { docListeners[t] = (docListeners[t] ?? []).filter((f) => f !== fn); },
};
const pressEsc = () => { let stopped = false; for (const f of [...(docListeners.keydown ?? [])]) f({ key: "Escape", stopImmediatePropagation() { stopped = true; }, preventDefault() {} }); return stopped; };

const { createClassUi } = await import("../client/src/ui/classUi");
const sent: ClientMsg[] = [], toasts: string[] = [];
let money = 100, level = 1;
const ui = createClassUi({ send: (m) => sent.push(m), toast: (t) => toasts.push(t), stats: () => ({ money, level } as PlayerStats) });
const texts = () => body.walk().filter((e) => e.textContent).map((e) => e.textContent);
const btn = (label: string) => body.walk().find((e) => e.tag === "button" && e.textContent.includes(label));
const card = () => body.walk().find((e) => e.className === "cls-card");
const click = (label: string) => { const b = btn(label); if (!b) throw new Error("ไม่พบปุ่ม " + label); if (!b.disabled) b.fire("click"); return b; };

group("หน้าคุยครู: 4 สถานะ");
ui.handle({ t: "class_dialog", npc: "npc_muay", state: "low", cls: "muay", have: null });
ok(!!card() && texts().some((t) => t.includes("เลเวล 10")) && !btn("เลือก") && !!btn("ปิด"), "ยังไม่ถึงเลเวล: มีคำพูดครูมวย ไม่มีปุ่มเลือก มีปุ่มปิด", texts());
ok(card()!.attrs.role === "dialog" && card()!.attrs["aria-modal"] === "true", "เป็น dialog (a11y)");
ok(head.walk().filter((e) => e.id === "cls-css").length === 1, "ใส่ CSS ครั้งเดียว");
click("ปิด");
ok(!card(), "ปิดแล้วการ์ดหาย");
for (const [state, have, expectBtn] of [["offer", null, true], ["own", "muay", false], ["other", "gun", false]] as const) {
  ui.handle({ t: "class_dialog", npc: "npc_muay", state, cls: "muay", have });
  ok(!!btn("เลือกนักมวยไทย") === expectBtn, `สถานะ ${state}: ปุ่มเลือกอาชีพ ${expectBtn ? "มี" : "ไม่มี"}`);
  ui.close();
}
ui.handle({ t: "class_dialog", npc: "npc_muay", state: "offer", cls: "muay", have: null });
ui.handle({ t: "class_dialog", npc: "npc_gunner", state: "offer", cls: "gun", have: null });
ok(body.children.filter((e) => e.className === "cls-ov").length === 1 && texts().some((t) => t.includes("พลแม่นปืน")), "เปิดการ์ดใหม่แทนอันเดิม ไม่ซ้อนกัน");
ui.close();

group("ยืนยันเลือกอาชีพ: เตือนถาวร + แสดงชุด + ส่งคำขอครั้งเดียว");
ui.handle({ t: "class_dialog", npc: "npc_hermit", state: "offer", cls: "mage", have: null });
click("เลือกนักบุญ");
ok(texts().some((t) => t.includes("เปลี่ยนไม่ได้")) && texts().some((t) => t.includes("นักบุญ")), "กล่องยืนยันเตือน 'เลือกแล้วเปลี่ยนไม่ได้' และชื่ออาชีพ");
ok(body.walk().filter((e) => e.className === "cls-row").length === 4, "แสดงชุดเริ่มต้น 4 ชิ้น (อาวุธ+เสื้อ+ผ้าคลุม+รองเท้า)");
ok(body.walk().filter((e) => e.tag === "img").every((i) => i.srcset.includes("48w") && i.src.endsWith("-96.png")), "ไอคอนใช้ eqIcon (srcset 48/96/144)");
ok(texts().some((t) => t.includes("ไม้เท้าผูกเชือก")) && sent.length === 0, "ยังไม่ส่งอะไรจนกว่าจะกดยืนยัน");
const yes = click("ยืนยัน");
ok(sent.length === 1 && sent[0].t === "choose_class" && (sent[0] as { cls: string }).cls === "mage" && typeof (sent[0] as { reqId: string }).reqId === "string", "กดยืนยัน = ส่ง choose_class สายฤๅษี 1 ครั้ง", sent);
yes.fire("click"); yes.fire("click");
ok(sent.length === 1 && yes.disabled, "กดซ้ำระหว่างรอ = ไม่ส่งซ้ำ ปุ่มถูกล็อก");
ok(pressEsc() === true && !!card(), "Esc ระหว่างรอผล = ไม่ปิด (กันปิดกลางคัน)");
const rid = (sent[0] as { reqId: string }).reqId;
ui.handle({ t: "class_error", reqId: "ไม่ใช่คำขอนี้", code: "TOO_FAR" });
ok(yes.disabled && !texts().some((t) => t.includes("ใกล้ครู")), "ผลของ reqId อื่นถูกเมิน (ปุ่มยังล็อก ไม่มีข้อความผิดพลาด)");
ui.handle({ t: "class_error", reqId: rid, code: "TOO_FAR" });
ok(!yes.disabled && texts().some((t) => t.includes("ใกล้ครู")) && !!card(), "TOO_FAR: แสดงข้อความไทย ปุ่มกลับมากดใหม่ได้ การ์ดยังอยู่");
click("ยืนยัน");
ok(sent.length === 2 && (sent[1] as { reqId: string }).reqId !== rid, "ลองใหม่ = reqId ใหม่");
ui.handle({ t: "class_error", reqId: (sent[1] as { reqId: string }).reqId, code: "ALREADY_HAS_CLASS" });
ok(btn("ยืนยัน")!.disabled && texts().some((t) => t.includes("เปลี่ยนไม่ได้")), "ALREADY_HAS_CLASS: ปุ่มยืนยันถูกล็อกถาวร");
click("ยกเลิก");
ok(!card(), "ยกเลิก = ปิด");
ui.handle({ t: "class_dialog", npc: "npc_hermit", state: "offer", cls: "mage", have: null });
click("เลือกนักบุญ"); click("ยืนยัน");
ui.handle({ t: "class_ok", reqId: (sent[2] as { reqId: string }).reqId, cls: "mage" });
ok(!card() && toasts.some((t) => t.includes("นักบุญ")), "class_ok: ปิดการ์ด + แจ้งสำเร็จ", toasts);
ok(pressEsc() === false, "ปิดแล้ว ตัวฟัง Esc ถูกถอด");

group("ร้านชุดมือใหม่");
sent.length = 0; toasts.length = 0;
ui.handle({ t: "shop_open", npc: "npc_weapon", items: [{ item: "armor_t1", price: 40 }, { item: "cloak_t1", price: 30 }, { item: "shoes_t1", price: 30 }] });
ok(body.walk().filter((e) => e.className === "cls-row").length === 3 && texts().some((t) => t.includes("40 เบี้ย")) && texts().some((t) => t.includes("เบี้ยของท่าน 100")), "แสดง 3 รายการ ราคา และเบี้ยที่มี");
ok(body.walk().filter((e) => e.tag === "img").every((i) => i.srcset.includes("144w")), "ร้านใช้ eqIcon (srcset)");
const buys = body.walk().filter((e) => e.tag === "button" && e.textContent === "ซื้อ");
ok(buys.length === 3, "ปุ่มซื้อต่อรายการ");
buys[0].fire("click");
ok(sent.length === 1 && (({ reqId, ...rest }) => typeof reqId === "string" && reqId.length > 3 && J(rest) === J({ t: "shop_buy", npc: "npc_weapon", item: "armor_t1", count: 1 }))(sent[0] as ClientMsg & { reqId: string }) && buys.every((b) => b.disabled), "ซื้อ = ส่ง shop_buy จำนวน 1 · ล็อกปุ่มระหว่างรอ");
buys[1].fire("click");
ok(sent.length === 1, "ระหว่างรอผล ปุ่มอื่นส่งซ้ำไม่ได้");
money = 60;
ui.handle({ t: "shop_ok", item: "armor_t1", count: 1 });
ok(buys.every((b) => !b.disabled) && toasts.some((t) => t.includes("เสื้อ")) && texts().some((t) => t.includes("เบี้ยของท่าน 60")), "shop_ok: แจ้ง ปลดล็อก อัปเดตเบี้ย", [toasts, texts()]);
buys[2].fire("click");
ui.handle({ t: "shop_error", code: "NOT_ENOUGH_MONEY" });
ok(texts().some((t) => t === "เบี้ยไม่พอ") && buys.every((b) => !b.disabled), "shop_error: ข้อความไทย ปุ่มกลับมา");
click("ปิด");
ok(!card(), "ปิดร้าน");
ui.handle({ t: "shop_ok", item: "armor_t1", count: 1 });
ok(!card(), "ผลที่มาช้าหลังปิดร้าน ไม่ทำให้เกิดการ์ดใหม่/ไม่ล้ม");

group("ร้านตามกฎใหม่ (T1 + T2): ชื่อร้าน · เลเวลที่ใส่ได้ · reqId");
{
  ui.close(); sent.length = 0; toasts.length = 0; money = 500000; level = 10;
  ui.handle({ t: "shop_open", npc: "npc_weapon", title: "ร้านพ่อค้าอาวุธ", items: [{ item: "armor_t1", price: 40, minLevel: 1 }, { item: "armor_t2", price: 210000, minLevel: 10 }, { item: "wpn_muay_wrap_t2", price: 730000, minLevel: 20 }] });
  ok(texts().includes("ร้านพ่อค้าอาวุธ") && texts().some((t) => t.includes("210,000 เบี้ย") && t.includes("ใส่ได้ Lv.10")) && texts().some((t) => t.includes("730,000") && t.includes("Lv.20")), "แสดงชื่อร้าน ราคาคั่นหลัก และเลเวลที่ใส่ได้", texts());
  const bs = body.walk().filter((e) => e.tag === "button" && e.textContent === "ซื้อ");
  ok(bs.length === 3 && !bs[0].disabled && !bs[1].disabled && bs[2].disabled, "Lv10: ซื้อเสื้อ T1/T2 ได้ · อาวุธ Lv20 ปุ่มปิด");
  if (!bs[2].disabled) bs[2].fire("click");   // เบราว์เซอร์ไม่ยิง click ใส่ปุ่มที่ disabled
  ok(sent.length === 0, "ปุ่มที่ปิดอยู่ส่งอะไรไม่ได้");
  bs[1].fire("click");
  const rq = (sent[0] as { reqId: string }).reqId;
  ui.handle({ t: "shop_ok", item: "armor_t2", count: 1, reqId: "อื่น" });
  ok(bs.every((b) => b.disabled), "shop_ok ของ reqId อื่นถูกเมิน (ยังรอ)");
  ui.handle({ t: "shop_ok", item: "armor_t2", count: 1, reqId: rq });
  ok(!bs[0].disabled && !bs[1].disabled && bs[2].disabled && toasts.some((t) => t.includes("เสื้อ")), "ผลถูก reqId: ปลดล็อกเฉพาะปุ่มที่เลเวลถึง (อาวุธ Lv20 ยังปิด)");
  bs[0].fire("click");
  ui.handle({ t: "shop_error", code: "WRONG_CLASS", reqId: (sent[1] as { reqId: string }).reqId });
  ok(texts().includes("อาวุธชิ้นนี้ไม่ใช่สายอาชีพของท่าน"), "รหัสผิดพลาดใหม่ (WRONG_CLASS) มีข้อความไทย");
  ui.close(); level = 1;
}

function J(x: unknown) { return JSON.stringify(x); }
console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
