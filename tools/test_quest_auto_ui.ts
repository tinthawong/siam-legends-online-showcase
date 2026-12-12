// ทดสอบตรรกะการ์ดเควสเด้ง (คิว/ปุ่มกดซ้ำไม่ได้/ข้อความผิดพลาด/สวิตช์) — ไม่มี DOM · node tools/run_test_quest_auto_ui.mjs
import assert from "node:assert/strict";
import { ERROR_TEXT, QA, QaState, QA_DEFAULTS } from "../client/src/ui/questAutoState";

let n = 0;
const pass = (s: string) => console.log(`PASS ${++n}. ${s}`);
const mk = (p: Partial<typeof QA_DEFAULTS> = {}) => new QaState({ ...QA_DEFAULTS, ...p });

// ---- คิว: เควสสำเร็จมาก่อนเควสใหม่ · ทีละใบ · ป้ายตัวเลข
{
  const s = mk();
  s.onMsg({ t: "quest_offer", id: "a" }, 0); s.onMsg({ t: "quest_offer", id: "b" }, 0);
  assert.deepEqual(s.current(0), { kind: "offer", id: "a" }); assert.equal(s.waiting(0), 1);
  s.onMsg({ t: "quest_complete", id: "x" }, 10);
  assert.deepEqual(s.current(10), { kind: "complete", id: "x" }); assert.equal(s.waiting(10), 2); assert.equal(s.badge(), 3);
  pass("คิว: เควสสำเร็จมาก่อนเควสใหม่ · แสดงทีละใบ · ที่เหลือเป็นตัวเลข (waiting) · badge นับทั้งหมดที่รอ");
}
// ---- รับเควส: ส่งครั้งเดียว กดซ้ำไม่ได้ระหว่างรอ ปลดเมื่อ server ตอบ
{
  const s = mk(); s.onMsg({ t: "quest_offer", id: "a" }, 0);
  assert.deepEqual(s.accept("a", 5), { t: "quest_accept", id: "a" });
  assert.equal(s.accept("a", 6), null); assert.equal(s.canAct("a", "accept", 7), false);
  s.onMsg({ t: "quest_progress", id: "a", n: 0 }, 100);
  assert.equal(s.offers.includes("a"), false); assert.equal(s.isBusy("a", 101), false); assert.equal(s.current(101), null);
  pass("รับเควส: กดซ้ำไม่ได้ระหว่างรอ · quest_progress = รับแล้ว (เลิกค้างในคิว/ปลดปุ่ม)");
  const t = mk(); t.onMsg({ t: "quest_offer", id: "z" }, 0); t.accept("z", 0);
  assert.equal(t.isBusy("z", QA.BUSY_MS - 1), true); assert.equal(t.isBusy("z", QA.BUSY_MS + 1), false);
  pass(`ถ้า server ไม่ตอบ ปุ่มปลดล็อกหลัง ${QA.BUSY_MS / 1000} วินาที (กันค้าง)`);
}
// ---- รับรางวัล → ผลลัพธ์
{
  const s = mk(); s.onMsg({ t: "quest_complete", id: "q" }, 0);
  assert.deepEqual(s.claim("q", 1), { t: "quest_claim", id: "q" }); assert.equal(s.claim("q", 2), null);
  s.onMsg({ t: "quest_claimed", id: "q", rewards: { exp: 7400, money: 3700, items: [{ item: "potion_red", count: 5 }] } }, 50);
  const c = s.current(60); assert.equal(c?.kind, "result"); assert.equal((c as any).rewards.exp, 7400);
  assert.equal(s.ready.includes("q"), false); assert.equal(s.current(60 + QA.RESULT_MS + 1), null);
  pass("รับรางวัล: กดซ้ำไม่ได้ · quest_claimed → การ์ดผลลัพธ์แสดงรางวัลจาก server แล้วหายเอง");
}
// ---- ข้อผิดพลาด
{
  const s = mk(); s.onMsg({ t: "quest_complete", id: "q" }, 0); s.claim("q", 1);
  s.onMsg({ t: "quest_error", id: "q", code: "NOT_COMPLETE" }, 10);
  assert.equal(s.isBusy("q", 11), false); const e = s.current(11) as any; assert.equal(e.kind, "error"); assert.equal(ERROR_TEXT[e.code as keyof typeof ERROR_TEXT], "ยังทำเควสไม่ครบ");
  s.onMsg({ t: "quest_error", id: "q", code: "ALREADY_CLAIMED" }, 20); assert.equal(s.ready.includes("q"), false);
  for (const code of Object.keys(ERROR_TEXT)) assert.ok(/[ก-๙]/.test(ERROR_TEXT[code as keyof typeof ERROR_TEXT]), code);
  assert.deepEqual(Object.keys(ERROR_TEXT).sort(), ["ALREADY_CLAIMED", "BAD_REQUEST", "INVENTORY_FULL", "NOT_COMPLETE", "RATE_LIMITED"]);
  pass("quest_error: ข้อความไทยครบทั้ง 5 รหัส · ปลดปุ่ม · ALREADY_CLAIMED เอาออกจากรายการรอรับ");
}
// ---- กระเป๋าเต็ม: ปิดปุ่มจนกระเป๋าเปลี่ยน · RATE_LIMITED: ล็อกชั่วคราว
{
  const s = mk(); s.onMsg({ t: "quest_complete", id: "q" }, 0); s.claim("q", 1);
  s.onMsg({ t: "quest_error", id: "q", code: "INVENTORY_FULL" }, 5);
  assert.equal(s.canAct("q", "claim", 6), false); assert.equal(s.claim("q", 6), null); assert.equal(s.ready.includes("q"), true);
  s.inventoryChanged(); assert.equal(s.canAct("q", "claim", 7), true);
  s.claim("q", 8); s.onMsg({ t: "quest_error", id: "q", code: "RATE_LIMITED" }, 9);
  assert.equal(s.canAct("q", "claim", 10), false); assert.equal(s.canAct("q", "claim", 9 + QA.RATE_COOL_MS + 1), true);
  pass("INVENTORY_FULL: ปิดปุ่มรับ คงสถานะรอรับ จนกว่ากระเป๋าเปลี่ยน · RATE_LIMITED: ล็อกปุ่ม 3 วินาทีแล้วปลด");
}
// ---- รับอัตโนมัติ
{
  const s = mk({ auto: true });
  const out = s.onMsg({ t: "quest_complete", id: "q" }, 0); assert.deepEqual(out, [{ t: "quest_claim", id: "q" }]);
  assert.deepEqual(s.onMsg({ t: "quest_complete", id: "q" }, 1), []);   // ซ้ำ: ไม่ส่งซ้ำ (busy)
  const t = mk({ auto: false }); assert.deepEqual(t.onMsg({ t: "quest_complete", id: "q" }, 0), []);
  const u = mk({ auto: true }); u.onMsg({ t: "quest_error", id: "z", code: "RATE_LIMITED" }, 0); assert.deepEqual(u.onMsg({ t: "quest_complete", id: "q" }, 1), []);
  pass("รับรางวัลอัตโนมัติ: เปิดแล้วส่ง quest_claim เองครั้งเดียว · ปิด (ค่าเริ่มต้น) ไม่ส่ง · ติด RATE_LIMITED ไม่ส่ง");
}
// ---- การ์ดค้างได้ ~10 วินาทีแล้วยุบ (ไม่หาย)
{
  const s = mk(); s.onMsg({ t: "quest_offer", id: "a" }, 0); s.onMsg({ t: "quest_offer", id: "b" }, 0);
  assert.equal(s.tick(0), true); assert.equal((s.current(0) as any).id, "a");
  assert.equal(s.tick(QA.CARD_MS - 1), false); assert.equal((s.current(QA.CARD_MS - 1) as any).id, "a");
  assert.equal(s.tick(QA.CARD_MS + 1), true);
  assert.equal((s.current(QA.CARD_MS + 1) as any).id, "b"); assert.equal(s.offers.includes("a"), true); assert.equal(s.badge(), 2);
  pass("การ์ดค้างได้ 10 วินาทีแล้วยุบเข้าแผงติดตาม (ยังอยู่ในรายการ + ป้ายตัวเลข) แล้วแสดงใบถัดไป");
}
// ---- ภายหลัง + เชื่อมต่อใหม่ (reset) → server เสนอใหม่
{
  const s = mk(); s.onMsg({ t: "quest_offer", id: "a" }, 0); s.later("a");
  assert.equal(s.current(1), null); assert.equal(s.badge(), 1);
  s.reset(); assert.equal(s.badge(), 0);
  s.onMsg({ t: "quest_offer", id: "a" }, 100); assert.deepEqual(s.current(101), { kind: "offer", id: "a" });
  pass("ภายหลัง: ยุบเข้าแผงติดตามไม่ถามซ้ำในรอบนี้ · เข้าแมพ/เชื่อมต่อใหม่ (reset) server เสนอใหม่ → การ์ดขึ้นอีก");
}
// ---- ไม่รบกวนการต่อสู้
{
  const s = mk(); s.onMsg({ t: "quest_offer", id: "a" }, 0); s.fighting(0);
  assert.equal(s.current(100), null); assert.equal(s.current(QA.CALM_MS - 1), null); assert.equal(s.badge(), 1);
  assert.equal((s.current(QA.CALM_MS + 1) as any).id, "a");
  pass("ไม่เด้งการ์ดเควสใหม่ขณะสู้: หน่วงจนสงบ (CALM_MS) ยังมีป้ายตัวเลข แล้วจึงแสดง");
}
// ---- ตัวเลือก
{
  const off = mk({ card: false }); off.onMsg({ t: "quest_offer", id: "a" }, 0); off.onMsg({ t: "quest_complete", id: "b" }, 0);
  assert.equal(off.current(1), null);
  const noOffer = mk({ offer: false }); noOffer.onMsg({ t: "quest_offer", id: "a" }, 0); assert.equal(noOffer.current(1), null); assert.equal(noOffer.badge(), 1);
  const noDone = mk({ done: false }); noDone.onMsg({ t: "quest_complete", id: "b" }, 0); assert.equal(noDone.current(1), null); assert.equal(noDone.badge(), 1);
  const mixed = mk({ offer: false }); mixed.onMsg({ t: "quest_offer", id: "a" }, 0); mixed.onMsg({ t: "quest_complete", id: "b" }, 0); assert.deepEqual(mixed.current(1), { kind: "complete", id: "b" });
  pass("ตัวเลือก: ปิดการ์ดทั้งหมด = ไม่มีการ์ดเลย (ใช้ป้ายนำทางเดิม) · ปิดเด้งใหม่/เด้งสำเร็จ = ไม่เด้งชนิดนั้นแต่ยังนับในป้ายตัวเลข");
}
// ---- รับทั้งหมด
{
  const s = mk(); for (const id of ["a", "b", "c"]) s.onMsg({ t: "quest_offer", id }, 0);
  const msgs = s.acceptAll(1); assert.deepEqual(msgs.map((m: any) => m.id), ["a", "b", "c"]); assert.deepEqual(s.acceptAll(2), []);
  pass("รับทั้งหมด: ส่ง quest_accept ครบทุกใบครั้งเดียว กดซ้ำไม่ส่งอีก");
}
// ---- รับรางวัลแล้วเด้งเควสต่อไปทันที (แนบรางวัลที่ได้) · ข้ามได้ · acceptedBy ใช้สั่งบอท
{
  const s = mk(); const t = 1_000_000;
  s.onMsg({ t: "quest_offer", id: "tn_q1" } as any, t);
  assert.equal(s.acceptedBy({ t: "quest_progress", id: "tn_q1", n: 0 } as any), false);
  s.accept("tn_q1", t);
  assert.equal(s.acceptedBy({ t: "quest_progress", id: "tn_q1", n: 0 } as any), true);
  assert.equal(s.acceptedBy({ t: "quest_progress", id: "other", n: 0 } as any), false);
  s.onMsg({ t: "quest_progress", id: "tn_q1", n: 0 } as any, t + 10);
  s.onMsg({ t: "quest_complete", id: "tn_q1" } as any, t + 20);
  s.onMsg({ t: "quest_offer", id: "tn_q2" } as any, t + 30);
  s.claim("tn_q1", t + 40);
  s.onMsg({ t: "quest_claimed", id: "tn_q1", rewards: { exp: 5, money: 7, items: [] } } as any, t + 50);
  const c: any = s.current(t + 60);
  assert.equal(c.kind, "offer"); assert.equal(c.id, "tn_q2"); assert.equal(c.got.exp, 5);   // เควสต่อไปเด้งเลยพร้อมสรุปรางวัล
  s.later("tn_q2"); assert.equal(s.current(t + 70)?.kind, "result");                        // ข้าม → เหลือแต่สรุปรางวัล
  assert.equal(QA_DEFAULTS.bot, true);
  pass("รับรางวัลแล้วเควสต่อไปเด้งทันทีพร้อมสรุปรางวัล · กดข้ามได้ · acceptedBy แยกการรับสำเร็จ · บอทเปิดเป็นค่าเริ่มต้น");
}
// ---- เควสต่อไปแบบต้องคุย NPC: client แนะนำการ์ด · ตัดทิ้งเมื่อรับแล้ว · acceptAll ข้ามเควสที่ไม่ผ่านตัวกรอง
{
  const s = mk(); const t = 2_000_000;
  s.suggest("q_next"); s.suggest("q_next");
  assert.deepEqual(s.offers, ["q_next"]);
  assert.equal(s.current(t)?.kind, "offer");
  s.later("q_next"); s.suggest("q_next"); assert.equal(s.current(t + 10)?.kind, "offer");   // แนะนำซ้ำ = เด้งใหม่
  assert.deepEqual(s.acceptAll(t, () => false), []);                                        // ตัวกรองกัน quest_accept ของเควสแบบคุย NPC
  s.prune((id) => id === "q_next"); assert.equal(s.offers.length, 0); assert.equal(s.current(t + 20), null);
  pass("เควสต่อไปแบบคุย NPC: แนะนำ/เด้งการ์ด (ซ้ำไม่ซ้อน, แนะนำใหม่เด้งอีก) · ตัดทิ้งเมื่อรับแล้ว · รับทั้งหมดไม่ส่ง quest_accept ของเควสที่ไม่เข้าตัวกรอง");
}
// ---- ส่งเควสผ่านทางอื่น (quest_reward ไม่มี quest_claimed): ล้าง "รอรับรางวัล" · เควสต่อไปที่ server รับให้เด้งการ์ด นำไป/ข้าม
{
  const s = mk(); const t = 3_000_000;
  s.onMsg({ t: "quest_progress", id: "a", n: 6 } as any, t); s.onMsg({ t: "quest_complete", id: "a" } as any, t + 1);
  assert.deepEqual(s.ready, ["a"]);
  s.onMsg({ t: "quest_reward", id: "a", exp: 5, money: 7, items: [], next: ["b"] } as any, t + 2);
  assert.deepEqual(s.ready, []); assert.equal(s.badge(), 0);
  const c: any = s.current(t + 3);
  assert.equal(c.kind, "offer"); assert.equal(c.id, "b"); assert.equal(c.started, true); assert.equal(c.got.exp, 5);
  s.pruneRun(() => false, () => false); assert.equal(s.nexts.length, 0);                    // ไม่ได้ทำอยู่แล้ว = เลิกค้าง
  s.addNext("b"); s.later("b"); assert.equal(s.current(t + 4)?.kind, "result");              // ข้าม → เหลือสรุปรางวัล
  pass("ส่งเควสผ่านทางอื่น: ล้างสถานะรอรับรางวัล (ไม่ค้างในแผง) · เควสต่อไปที่ server รับให้เด้งการ์ด (started) พร้อมสรุปรางวัล · ข้ามได้ · ไม่ค้างเมื่อไม่ได้ทำอยู่");
}
// ---- ลื่น: เควสสำเร็จขึ้นการ์ดทันทีแม้กำลังสู้ · สรุปรางวัลสั้น + แตะปิดได้
{
  const s = mk(); const t = 4_000_000;
  s.fighting(t); s.onMsg({ t: "quest_progress", id: "a", n: 6 } as any, t); s.onMsg({ t: "quest_complete", id: "a" } as any, t + 1);
  assert.equal((s.current(t + 2) as any)?.kind, "complete");                                  // ไม่รอสงบ
  s.onMsg({ t: "quest_offer", id: "b" } as any, t + 3); s.later("a");
  assert.equal(s.current(t + 4), null);                                                      // เควสใหม่ยังรอสงบ
  assert.ok(QA.RESULT_MS <= 1_600 && QA.CALM_MS <= 1_500);
  s.onMsg({ t: "quest_claimed", id: "a", rewards: { exp: 1, money: 2, items: [] } } as any, t + 5); s.collapsed.add("b");
  assert.equal((s.current(t + 6) as any)?.kind, "result"); s.dismissResult(); assert.equal(s.current(t + 7), null);
  pass("ลื่น: เควสสำเร็จขึ้นการ์ดทันทีแม้กำลังสู้ · เควสใหม่รอสงบสั้น ๆ · สรุปรางวัลสั้น (≤ 1.6 วิ) และแตะปิดได้");
}
console.log(`\nผ่านทั้งหมด ${n} กลุ่ม`);
