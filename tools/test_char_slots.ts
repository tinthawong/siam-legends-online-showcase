// เทสต์หลายตัวละครต่อบัญชี (server/src/charSlots.ts) บน SQLite ในหน่วยความจำ + migration จริง (รวม 0027 ที่ยังไม่รันบนฐานจริง)
import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { createChar, deleteSlot, listSlots, renameSlot, selectSlot, unlockSlot } from "../server/src/charSlots";
import { CHAR_RENAME_COST, unlockDecision, lastPlayedText } from "../shared/charSlots";

let pass = 0, fail = 0;
const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };

function mkDb(withVault = true) {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  const slotMig = (x: string) => x.startsWith("0027_") || x.startsWith("0028_") || x.startsWith("0052_");   // 0052 = คูลดาวน์ลบ (ALTER account_slots)   // ตู้ตัวละคร (0028 ต่อจาก 0027) · ไม่มีตู้ = ข้ามทั้งคู่
  for (const f of readdirSync("migrations").filter((x) => x.endsWith(".sql") && (withVault || !slotMig(x))).sort()) db.exec(readFileSync(`migrations/${f}`, "utf8"));
  const mk = (sql: string, params: unknown[] = []) => ({
    bind: (...v: unknown[]) => mk(sql, v.map((x) => (x === undefined ? null : x))),
    all: async <T,>() => ({ results: db.prepare(sql).all(...(params as never[])) as T[] }),
    first: async <T,>() => ((db.prepare(sql).get(...(params as never[])) as T | undefined) ?? null),
    sql, params,
  });
  const d1 = {
    prepare: (sql: string) => mk(sql),
    batch: async (stmts: ReturnType<typeof mk>[]) => {
      db.exec("BEGIN");
      try { const out = []; for (const s of stmts) { const r = db.prepare(s.sql).run(...(s.params as never[])); out.push({ meta: { changes: Number(r.changes) } }); } db.exec("COMMIT"); return out; }
      catch (e) { db.exec("ROLLBACK"); throw e; }
    },
  };
  return { db, d1: d1 as never };
}
const LOOK = { gender: "male", hair: "black", eyes: "grey" };
const T = 1_700_000_000_000;
const OPT = { femaleOk: false };

// ---- ฟังก์ชันล้วน
ok(unlockDecision(4, 5, 460).ok && unlockDecision(4, 5, 460).price === 200, "ปลดล็อกช่อง 5 ราคา 200");
ok(!unlockDecision(4, 6, 1e9).ok && /ช่อง 5 ก่อน/.test(unlockDecision(4, 6, 1e9).reason ?? ""), "ต้องไล่ตามลำดับ");
ok(!unlockDecision(4, 5, 100).ok && /ขาดอีก 100/.test(unlockDecision(4, 5, 100).reason ?? ""), "ทองไม่พอ บอกว่าขาดเท่าไร");
ok(lastPlayedText(T, T + 1000).startsWith("วันนี้") && lastPlayedText(T, T + 86_400_000) === "เมื่อวาน" && lastPlayedText(T, T + 3 * 86_400_000) === "3 วันก่อน", "เล่นล่าสุด");

// ---- ยังไม่รัน migration: มีได้แค่ตัวเดียว ไม่พัง
{
  const { d1 } = mkDb(false);
  let v = await listSlots(d1, "u1");
  ok(!v.ready && v.active === 0 && v.slots.length === 6 && v.slots[0].state === "empty" && v.slots[4].state === "locked", "ไม่มีตู้: รายการช่องไม่พัง (ช่อง 5–6 ล็อก)", v);
  const r1 = await createChar(d1, "u1", 1, "กล้าหาญ", LOOK, T, OPT);
  ok(r1.ok, "ไม่มีตู้: สร้างตัวแรกที่ช่อง 1 ได้ (เหมือนเดิม)", r1);
  v = await listSlots(d1, "u1");
  ok(v.active === 1 && v.slots[0].state === "filled" && v.slots[0].name === "กล้าหาญ", "ไม่มีตู้: ช่อง 1 มีตัวละคร");
  const r2 = await createChar(d1, "u1", 2, "ใบบัว", LOOK, T, OPT);
  ok(!r2.ok && r2.status === 503, "ไม่มีตู้: สร้างช่องอื่นไม่ได้ (ยังไม่เปิดใช้งาน)", r2);
}

// ---- ระบบเต็ม
const { db, d1 } = mkDb(true);
const setNum = (uid: string, col: string, v: number) => db.prepare(`UPDATE characters SET ${col} = ? WHERE user_id = ?`).run(v, uid);
const n = (sql: string, ...p: unknown[]) => (db.prepare(sql).get(...(p as never[])) as { n: number }).n;
{
  const a = await createChar(d1, "u1", 1, "กล้าหาญ", LOOK, T, OPT);
  ok(a.ok && (a as { activated: boolean }).activated, "สร้างตัวแรก = ตัวที่เล่นอยู่");
  ok(!(await createChar(d1, "u1", 1, "ซ้ำช่อง", LOOK, T, OPT)).ok, "ช่องที่มีตัวละครแล้วสร้างทับไม่ได้");
  ok(!(await createChar(d1, "u1", 9, "x1", LOOK, T, OPT)).ok && !(await createChar(d1, "u1", 5, "ล็อกอยู่", LOOK, T, OPT)).ok, "ช่องผิด/ช่องล็อกสร้างไม่ได้");
  ok(!(await createChar(d1, "u1", 2, "x", LOOK, T, OPT)).ok, "ชื่อสั้นเกินไม่ผ่าน");
  ok(!(await createChar(d1, "u1", 2, "กล้าหาญ", LOOK, T, OPT)).ok && !(await createChar(d1, "u2", 1, "กล้าหาญ", LOOK, T, OPT)).ok, "ชื่อซ้ำ (ตัวที่เล่นอยู่) ไม่ได้ ทั้งบัญชีเดียวกันและอื่น");
  // ตัวละคร 1 มีของ/สกิล/เบี้ย/ทอง
  setNum("u1", "money", 5000); setNum("u1", "level", 62); setNum("u1", "gold", 460);
  db.prepare("INSERT INTO inventory (user_id, item, count) VALUES ('u1', 'potion_red', 7)").run();
  db.prepare("INSERT INTO character_skills (user_id, skill_id, level) VALUES ('u1', 'muay_v1_a1', 3)").run();
  db.prepare("INSERT INTO item_instances (id, owner_id, item, enhance, slot, created_at) VALUES ('i1', 'u1', 'armor_t5', 4, NULL, 1)").run();
  db.prepare("UPDATE characters SET quests = '{\"done\":[\"q1\"]}', \"class\" = 'muay' WHERE user_id = 'u1'").run();

  const b = await createChar(d1, "u1", 2, "ใบบัว", { gender: "male", hair: "brown", eyes: "grey" }, T, OPT);
  ok(b.ok && !(b as { activated: boolean }).activated, "ตัวที่สองเข้าตู้ ไม่แตะตัวที่เล่นอยู่", b);
  ok((db.prepare("SELECT name FROM characters WHERE user_id = 'u1'").get() as { name: string }).name === "กล้าหาญ", "ตัวที่เล่นอยู่ไม่เปลี่ยน");
  ok(!(await createChar(d1, "u3", 1, "ใบบัว", LOOK, T, OPT)).ok && !(await createChar(d1, "u1", 3, "ใบบัว", LOOK, T, OPT)).ok, "ชื่อซ้ำกับตัวในตู้ไม่ได้");
  let v = await listSlots(d1, "u1");
  ok(v.ready && v.active === 1 && v.slots[0].state === "filled" && v.slots[1].name === "ใบบัว" && v.slots[1].level === 1 && v.slots[2].state === "empty" && v.slots[4].state === "locked" && v.gold === 460, "รายการช่อง: 1 กำลังเล่น · 2 ในตู้ · 3 ว่าง · 5 ล็อก · ทอง 460", v.slots);

  // สลับไปช่อง 2
  const s = await selectSlot(d1, "u1", 2, T + 1000);
  ok(s.ok, "สลับไปช่อง 2", s);
  const live = db.prepare("SELECT * FROM characters WHERE user_id = 'u1'").get() as Record<string, unknown>;
  ok(live.name === "ใบบัว" && live.level === 1 && live.money === 0 && live.hair === "brown" && live.quests === "{}" && live.class === null, "ตัวที่เล่นอยู่กลายเป็นใบบัว (ค่าเริ่มต้นสะอาด ไม่ติดของตัวก่อน)", live);
  ok(live.gold === 460, "ทองเป็นของบัญชี ไม่ถูกสลับ");
  ok(n("SELECT COUNT(*) AS n FROM inventory WHERE user_id = 'u1'") === 0 && n("SELECT COUNT(*) AS n FROM item_instances WHERE owner_id = 'u1'") === 0 && n("SELECT COUNT(*) AS n FROM character_skills WHERE user_id = 'u1'") === 0, "กระเป๋า/อุปกรณ์/สกิลของกล้าหาญถูกเก็บเข้าตู้ ไม่ปนกับใบบัว");
  v = await listSlots(d1, "u1");
  ok(v.active === 2 && v.slots[0].name === "กล้าหาญ" && v.slots[0].level === 62 && v.slots[0].cls === "muay" && v.slots[1].name === "ใบบัว", "รายการช่องหลังสลับ", v.slots.slice(0, 2));

  // ใบบัวมีของ แล้วสลับกลับ
  db.prepare("INSERT INTO inventory (user_id, item, count) VALUES ('u1', 'crab_claw', 3)").run();
  const back = await selectSlot(d1, "u1", 1, T + 2000);
  ok(back.ok, "สลับกลับช่อง 1", back);
  const l1 = db.prepare("SELECT * FROM characters WHERE user_id = 'u1'").get() as Record<string, unknown>;
  ok(l1.name === "กล้าหาญ" && l1.level === 62 && l1.money === 5000 && l1.class === "muay" && l1.quests === '{"done":["q1"]}' && l1.gold === 460, "กล้าหาญกลับมาครบ (เลเวล/เบี้ย/อาชีพ/เควส) ทองเหมือนเดิม", l1);
  ok((db.prepare("SELECT count FROM inventory WHERE user_id = 'u1' AND item = 'potion_red'").get() as { count: number })?.count === 7 && !db.prepare("SELECT 1 FROM inventory WHERE user_id = 'u1' AND item = 'crab_claw'").get(), "กระเป๋ากลับครบ ไม่มีของใบบัวติดมา");
  ok((db.prepare("SELECT enhance FROM item_instances WHERE id = 'i1' AND owner_id = 'u1'").get() as { enhance: number })?.enhance === 4 && (db.prepare("SELECT level FROM character_skills WHERE user_id = 'u1' AND skill_id = 'muay_v1_a1'").get() as { level: number })?.level === 3, "อุปกรณ์และสกิลกลับครบ");
  ok((await selectSlot(d1, "u1", 1, T)).ok && !(await selectSlot(d1, "u1", 3, T)).ok, "เลือกช่องที่เล่นอยู่ = ไม่ทำอะไร · ช่องว่าง = เลือกไม่ได้");

  // กิลด์แยกตามตัวละคร (ผู้ใช้สั่ง 2026-10-25): ตัวที่ 1 อยู่กิลด์ · สลับไปตัว 2 = ไม่มีกิลด์ · สลับกลับ = กิลด์เดิม (ตำแหน่ง/แต้มครบ)
  db.prepare("INSERT INTO guilds (id, name, leader, created_at) VALUES ('g1', 'กิลด์ทอง', 'u1', 1)").run();
  db.prepare("INSERT INTO guild_members (user_id, guild_id, role, joined_at) VALUES ('u1', 'g1', 'leader', 5)").run();
  try { db.prepare("UPDATE guild_members SET week_pts = 77 WHERE user_id = 'u1'").run(); } catch { /* คอลัมน์ v2 ไม่มีใน migration ที่ทดสอบ */ }
  const gs = await selectSlot(d1, "u1", 2, T + 2500);
  ok(gs.ok && n("SELECT COUNT(*) AS n FROM guild_members WHERE user_id = 'u1'") === 0 && JSON.stringify((gs as { guilds?: string[] }).guilds) === '["g1"]', "สลับไปตัวที่สร้างใหม่ = ไม่อยู่กิลด์ของตัวเดิม", gs);
  const gb = await selectSlot(d1, "u1", 1, T + 2600);
  const gm = db.prepare("SELECT * FROM guild_members WHERE user_id = 'u1'").get() as Record<string, unknown> | undefined;
  ok(gb.ok && gm?.guild_id === "g1" && gm.role === "leader" && gm.joined_at === 5 && (gm.week_pts === undefined || gm.week_pts === 77), "สลับกลับ = อยู่กิลด์เดิม ตำแหน่ง/วันเข้าครบ", gm);
  await selectSlot(d1, "u1", 2, T + 2700);
  db.prepare("INSERT INTO guilds (id, name, leader, created_at) VALUES ('g2', 'กิลด์เงิน', 'f9', 1)").run();
  db.prepare("INSERT INTO guild_members (user_id, guild_id, role, joined_at) VALUES ('u1', 'g2', 'member', 9)").run();   // ตัว 2 เข้ากิลด์อื่น
  db.prepare("DELETE FROM guilds WHERE id = 'g1'").run();   // กิลด์ของตัว 1 ถูกยุบระหว่างอยู่ในตู้
  const gd = await selectSlot(d1, "u1", 1, T + 2800);
  ok(gd.ok && n("SELECT COUNT(*) AS n FROM guild_members WHERE user_id = 'u1'") === 0, "กิลด์ถูกยุบระหว่างเก็บในตู้ = สลับได้ ไม่มีกิลด์", gd);
  const g2 = await selectSlot(d1, "u1", 2, T + 2900);
  ok(g2.ok && (db.prepare("SELECT guild_id FROM guild_members WHERE user_id = 'u1'").get() as { guild_id: string } | undefined)?.guild_id === "g2", "ตัว 2 ยังอยู่กิลด์ของตัวเอง", g2);
  await selectSlot(d1, "u1", 1, T + 2950);
  db.prepare("DELETE FROM guild_members").run(); db.prepare("DELETE FROM guilds").run();

  // เพื่อนไม่หายตอนสลับ (friendships อ้าง characters FK)
  db.prepare("INSERT INTO characters (user_id, name, level, exp, map, x, y, created_at, updated_at) VALUES ('f1', 'เพื่อน', 1, 0, 'ban-pak-ao', 1, 1, 1, 1)").run();
  const [a1, b1] = ["f1", "u1"].sort();
  db.prepare("INSERT INTO friendships (a_id, b_id, requester, status, created_at) VALUES (?, ?, ?, 'accepted', 1)").run(a1, b1, "u1");
  await selectSlot(d1, "u1", 2, T + 3000); await selectSlot(d1, "u1", 1, T + 4000);
  ok(n("SELECT COUNT(*) AS n FROM friendships") === 1, "สลับตัวละครไม่ทำให้เพื่อนหาย");

  // เปลี่ยนชื่อ (ทองพอเปลี่ยน 2 ครั้ง + 260 เหลือ)
  setNum("u1", "gold", 260 + 2 * CHAR_RENAME_COST);
  ok((await renameSlot(d1, "u1", 1, "กล้าหาญ2")).ok && (db.prepare("SELECT name FROM characters WHERE user_id = 'u1'").get() as { name: string }).name === "กล้าหาญ2", "เปลี่ยนชื่อตัวที่เล่นอยู่");
  ok((await renameSlot(d1, "u1", 2, "ใบบัวใหม่")).ok, "เปลี่ยนชื่อตัวในตู้");
  await selectSlot(d1, "u1", 2, T + 5000);
  ok((db.prepare("SELECT name FROM characters WHERE user_id = 'u1'").get() as { name: string }).name === "ใบบัวใหม่", "ชื่อใหม่ของตัวในตู้ติดตามตอนสลับออกมา");
  ok(!(await renameSlot(d1, "u1", 2, "เพื่อน")).ok && !(await renameSlot(d1, "u1", 1, "ใบบัวใหม่")).ok, "เปลี่ยนเป็นชื่อซ้ำไม่ได้ (ทั้งตัวเล่นอยู่ของคนอื่น และตัวอื่นของตัวเอง)");
  ok((await renameSlot(d1, "u1", 2, "ใบบัวใหม่")).ok, "ชื่อเดิมของตัวเอง ไม่ถือว่าซ้ำ");
  await selectSlot(d1, "u1", 1, T + 6000);

  const goldNow = () => (db.prepare("SELECT gold FROM characters WHERE user_id = 'u1'").get() as { gold: number }).gold;
  ok(goldNow() === 260, `เปลี่ยนชื่อ 2 ครั้ง (ตัวที่เล่นอยู่ + ตัวในตู้) หักครั้งละ ${CHAR_RENAME_COST} ทอง · ชื่อซ้ำ/ชื่อเดิมไม่เสียทอง`, goldNow());
  setNum("u1", "gold", CHAR_RENAME_COST - 1);
  const poor = await renameSlot(d1, "u1", 1, "ยากจน");
  ok(!poor.ok && /ทองไม่พอ/.test((poor as { error: string }).error) && goldNow() === CHAR_RENAME_COST - 1 && (db.prepare("SELECT name FROM characters WHERE user_id = 'u1'").get() as { name: string }).name === "กล้าหาญ2", `ทองไม่พอเปลี่ยนชื่อ (${CHAR_RENAME_COST}): ไม่เปลี่ยนชื่อ ไม่หักทอง`, poor);
  setNum("u1", "gold", CHAR_RENAME_COST);
  ok((await renameSlot(d1, "u1", 1, "พอดี")).ok && goldNow() === 0, `ทอง ${CHAR_RENAME_COST} พอดี = เปลี่ยนชื่อได้ เหลือ 0`);
  ok((db.prepare("SELECT COUNT(*) AS n FROM premium_purchases WHERE product LIKE 'char_rename_%'").get() as { n: number }).n === 3, "บันทึกประวัติการจ่ายค่าเปลี่ยนชื่อ");
  setNum("u1", "gold", 460);

  // ปลดล็อกช่อง 4 → 5 (ช่อง 4 เสียทอง 100 ตั้งแต่ผู้ใช้สั่ง 2026-10-11 · CHAR_SLOT_FREE = 3 · migration 0028 · เดิมฟรี 4 ช่อง)
  ok(!(await unlockSlot(d1, "u1", 5, T)).ok && !(await unlockSlot(d1, "u1", 6, T)).ok, "ปลดล็อกข้ามช่องไม่ได้");
  const u4 = await unlockSlot(d1, "u1", 4, T);
  ok(u4.ok && (u4 as { unlocked: number }).unlocked === 4 && (u4 as { gold: number }).gold === 360, "ปลดล็อกช่อง 4: หัก 100 ทอง (460→360)", u4);
  const u = await unlockSlot(d1, "u1", 5, T);
  ok(u.ok && (u as { unlocked: number }).unlocked === 5 && (u as { gold: number }).gold === 160, "ปลดล็อกช่อง 5: หัก 200 ทอง (360→160)", u);
  ok((db.prepare("SELECT group_concat(product) AS p FROM (SELECT product FROM premium_purchases WHERE user_id = 'u1' AND product LIKE 'char_slot_%' ORDER BY product)").get() as { p: string })?.p === "char_slot_4,char_slot_5", "บันทึกการซื้อ");
  const u6 = await unlockSlot(d1, "u1", 6, T);
  ok(!u6.ok && /ทองไม่พอ/.test((u6 as { error: string }).error), "ช่อง 6 ราคา 300 ทองเหลือ 160 = ทองไม่พอ", u6);
  ok((db.prepare("SELECT gold FROM characters WHERE user_id = 'u1'").get() as { gold: number }).gold === 160, "ไม่หักทองเมื่อปลดล็อกไม่สำเร็จ");
  const c5 = await createChar(d1, "u1", 5, "ช่องห้า", LOOK, T, OPT);
  ok(c5.ok, "ช่อง 5 สร้างตัวละครได้หลังปลดล็อก", c5);
  ok((await listSlots(d1, "u1")).active === 1, "การสร้าง/ปลดล็อกไม่เปลี่ยนช่องที่เล่นอยู่");

  // ลบ
  const dv = await deleteSlot(d1, "u1", 5, T);
  ok(dv.ok && !db.prepare("SELECT 1 FROM char_vault WHERE slot = 5 AND user_id = 'u1'").get(), "ลบตัวในตู้", dv);
  const cd = await deleteSlot(d1, "u1", 1, T + 7000);
  ok(!cd.ok && /ลบตัวละครได้ทุก 3 ชม\. ลบได้อีกครั้งใน 3 ชม\./.test((cd as { error?: string }).error ?? "") && (await listSlots(d1, "u1")).deleteReadyAt === T + 3 * 3_600_000, "คูลดาวน์ลบ 3 ชม. ต่อบัญชี (ผู้ใช้สั่ง 2026-11-01)", cd);
  const da = await deleteSlot(d1, "u1", 1, T + 3 * 3_600_000);   // ลบตัวที่เล่นอยู่ (มีใบบัวในตู้ช่อง 2) · ครบคูลดาวน์แล้ว
  const lv = await listSlots(d1, "u1");
  ok(da.ok && (da as { active: number }).active === 2 && lv.active === 2 && lv.slots[0].state === "empty" && lv.slots[1].name === "ใบบัวใหม่", "ลบตัวที่เล่นอยู่ → ใบบัวขึ้นมาเล่นแทน ช่อง 1 ว่าง", lv.slots);
  ok(n("SELECT COUNT(*) AS n FROM inventory WHERE user_id = 'u1'") === 1 && !db.prepare("SELECT 1 FROM inventory WHERE item = 'potion_red'").get() && !db.prepare("SELECT 1 FROM item_instances WHERE id = 'i1'").get(), "ของของตัวที่ลบหายไปด้วย เหลือเฉพาะของใบบัว (ก้ามปู) ไม่มียา/เกราะของกล้าหาญ");
  ok(n("SELECT COUNT(*) AS n FROM friendships") === 1, "ลบตัวที่เล่นอยู่ (ยังมีตัวอื่น) เพื่อนไม่หาย");
  const last = await deleteSlot(d1, "u1", 2, T + 2 * 3 * 3_600_000);
  ok(last.ok && (last as { active: number }).active === 0 && !db.prepare("SELECT 1 FROM characters WHERE user_id = 'u1'").get(), "ลบตัวสุดท้าย = ไม่มีตัวละครเหลือ", last);
  ok((await listSlots(d1, "u1")).active === 0, "บัญชีที่ไม่มีตัวละคร = active 0");
  const again = await createChar(d1, "u1", 3, "เริ่มใหม่", LOOK, T, OPT);
  ok(again.ok && (again as { activated: boolean }).activated && (await listSlots(d1, "u1")).active === 3, "บัญชีว่างสร้างที่ช่อง 3 → ตัวนั้นเป็นตัวที่เล่นอยู่ ช่อง 3", again);
  ok(!(await deleteSlot(d1, "u1", 1, T)).ok, "ลบช่องว่างไม่ได้");
}
// ---- ชื่อชน (บั๊กเก่า: บัญชีใหม่สร้างตัวแรกผ่าน POST /api/character ชื่อซ้ำตัวในตู้): สลับเข้าไม่ได้ → แจ้งให้เปลี่ยนชื่อ · เปลี่ยนฟรี
{
  const { db, d1 } = mkDb();
  await createChar(d1, "u1", 1, "กล้าหาญ", LOOK, T, OPT);
  await createChar(d1, "u1", 2, "ใบบัว", LOOK, T, OPT);   // ช่อง 2 เก็บในตู้
  db.prepare("UPDATE characters SET gold = 350 WHERE user_id = 'u1'").run();
  db.prepare("INSERT INTO characters (user_id, name, level, exp, map, x, y, gender, hair, eyes, created_at, updated_at) VALUES ('u2', 'ใบบัว', 1, 0, 'ban-pak-ao', 1, 1, 'male', 'black', 'grey', 0, 0)").run();   // ชนแบบที่เกิดจริง
  const v = await listSlots(d1, "u1"), s2 = v.slots.find((x) => x.slot === 2)!;
  ok(s2.clash === true && !v.slots.find((x) => x.slot === 1)!.clash, "ช่องที่ชื่อชนถูกทำเครื่องหมาย clash", v.slots);
  const sel = await selectSlot(d1, "u1", 2, T);
  ok(!sel.ok && sel.status === 409 && /เปลี่ยนชื่อ/.test(sel.ok ? "" : sel.error), "สลับเข้าไม่ได้: ข้อความบอกให้เปลี่ยนชื่อ (ไม่ใช่ error ดิบของฐานข้อมูล)", sel);
  const rn = await renameSlot(d1, "u1", 2, "ใบบัวใหม่", T);
  ok(rn.ok && rn.gold === 350, "เปลี่ยนชื่อฟรีแม้ทองไม่พอ 500 (ไม่หักทอง)", rn);
  ok(!(await listSlots(d1, "u1")).slots.find((x) => x.slot === 2)!.clash, "เปลี่ยนแล้วไม่ชนอีก");
  const sel2 = await selectSlot(d1, "u1", 2, T);
  ok(sel2.ok, "เปลี่ยนชื่อแล้วสลับเข้าเล่นได้", sel2);
  const rn2 = await renameSlot(d1, "u1", 1, "กล้าหาญใหม่", T);   // ช่องที่ไม่ชน: ยังคิด 500 ทอง (มี 350 = ไม่พอ)
  ok(!rn2.ok && /ทองไม่พอ/.test(rn2.ok ? "" : rn2.error), "ช่องที่ไม่ชนยังคิดค่าเปลี่ยนชื่อปกติ", rn2);
}
// ---- หัวกิลด์หลุดกิลด์ (บั๊ก 2026-11-05 GuildA): สร้างตัวรอง → สลับไปตัวรอง → ลบตัวรอง (ตัวที่เล่นอยู่) → ตัวหลักกลับมาแต่ไม่ได้แถวสมาชิกคืน
{
  const { db, d1 } = mkDb();
  const H = 3 * 3_600_000;
  const gm = (uid = "u1") => db.prepare("SELECT guild_id, role, joined_at FROM guild_members WHERE user_id = ?").get(uid) as { guild_id: string; role: string; joined_at: number } | undefined;
  await createChar(d1, "u1", 1, "หัวกิลด์", LOOK, T, OPT);
  db.prepare("INSERT INTO guilds (id, name, leader, created_at) VALUES ('g1', 'GuildA', 'u1', 1)").run();
  db.prepare("INSERT INTO guild_members (user_id, guild_id, role, joined_at) VALUES ('u1', 'g1', 'leader', 5)").run();
  await createChar(d1, "u1", 2, "wwww", LOOK, T, OPT);
  ok((await selectSlot(d1, "u1", 2, T + 1)).ok && !gm(), "สลับไปตัวรอง = ไม่มีกิลด์");
  const del = await deleteSlot(d1, "u1", 2, T + 2);
  const g = gm();
  ok(del.ok && (del as { active: number }).active === 1 && g?.guild_id === "g1" && g.role === "leader" && g.joined_at === 5, "ลบตัวรองที่เล่นอยู่ → ตัวหลักกลับมาเป็นหัวกิลด์เหมือนเดิม", { del, g });
  ok(JSON.stringify((del as { guilds?: string[] }).guilds) === '["g1"]', "ลบแล้วแจ้งกิลด์ที่ต้องโหลดแคชใหม่", del);

  // หัวกิลด์ลบตัวเองไม่ได้ (ทั้งตัวที่เล่นอยู่และตัวในตู้) จนกว่าจะโอน/ยุบ
  await createChar(d1, "u1", 2, "ตัวรอง", LOOK, T, OPT);
  const dl = await deleteSlot(d1, "u1", 1, T + H + 10);
  ok(!dl.ok && dl.status === 409 && /หัวกิลด์ "GuildA"/.test(dl.ok ? "" : dl.error) && gm()?.role === "leader", "ลบตัวที่เป็นหัวกิลด์ (เล่นอยู่) ไม่ได้", dl);
  await selectSlot(d1, "u1", 2, T + H + 11);
  const dv = await deleteSlot(d1, "u1", 1, T + H + 12);
  ok(!dv.ok && dv.status === 409 && !!db.prepare("SELECT 1 FROM char_vault WHERE user_id = 'u1' AND slot = 1").get(), "ลบตัวหัวกิลด์ที่อยู่ในตู้ไม่ได้", dv);

  // ตัวรองที่เป็นสมาชิกกิลด์อื่น ถูกลบตอนเล่นอยู่ → ตัวหลักไม่ได้กิลด์ของตัวรองติดมา และได้กิลด์ตัวเองคืน
  db.prepare("INSERT INTO characters (user_id, name, level, exp, map, x, y, created_at, updated_at) VALUES ('f2', 'หัวอีกกิลด์', 1, 0, 'ban-pak-ao', 1, 1, 1, 1)").run();
  db.prepare("INSERT INTO guilds (id, name, leader, created_at) VALUES ('g2', 'อื่น', 'f2', 1)").run();
  db.prepare("INSERT INTO guild_members (user_id, guild_id, role, joined_at) VALUES ('u1', 'g2', 'member', 9)").run();
  const d2 = await deleteSlot(d1, "u1", 2, T + 2 * H + 20);
  ok(d2.ok && gm()?.guild_id === "g1" && gm()?.role === "leader" && JSON.stringify((d2 as { guilds?: string[] }).guilds) === '["g2","g1"]', "ลบตัวรอง (สมาชิกกิลด์อื่น) → ตัวหลักกลับกิลด์ตัวเอง ไม่รับกิลด์ของตัวรอง", { d2, g: gm() });

  // ลบตัวสุดท้ายที่เป็นสมาชิก → แถวสมาชิกหายด้วย (VPS ปิด foreign_keys) · ตัวใหม่ไม่ได้กิลด์ติดมา
  db.exec("PRAGMA foreign_keys = OFF");
  db.prepare("UPDATE guild_members SET guild_id = 'g2', role = 'member' WHERE user_id = 'u1'").run();
  db.prepare("UPDATE guilds SET leader = 'f2' WHERE id = 'g1'").run();
  const d3 = await deleteSlot(d1, "u1", 1, T + 3 * H + 30);
  ok(d3.ok && (d3 as { active: number }).active === 0 && !gm(), "ลบตัวสุดท้าย (สมาชิก) = แถวสมาชิกถูกลบ แม้ปิด foreign_keys", { d3, g: gm() });
}
console.log(`ผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
