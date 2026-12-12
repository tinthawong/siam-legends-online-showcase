// เทสต์ระบบอาชีพ ฝั่ง server (ขั้น 1–3): choose_class / ร้านชุด T1 / หน้าคุยครู / ด่านสวมอาวุธตามอาชีพ
// ใช้ MapRoom จริง + SQLite จริงในหน่วยความจำ (node:sqlite) กับ migrations/*.sql ทั้งชุดรวม 0018 — ไม่แตะ D1 ของเกม ไม่ใช้ wrangler
// รัน 2 รอบ (สวิตช์ปิด = เท่าเดิม · เปิดจำลองด้วย esbuild ไม่แก้ไฟล์จริง): node tools/run_test_class.mjs
import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { MapRoom } from "../server/src/MapRoom";
import { getMap } from "../shared/map";
import { derive, newStats, statPointsTotal } from "../shared/game";
import { MALL_PRODUCTS, mallProductById } from "../shared/mallConfig";
import { NPCS } from "../shared/quests";
import { CLASS_ACTIVE, CLASS_IDS as ALL_CLASS_IDS, CLASS_SYSTEM_ENABLED } from "../shared/classConfig";
const CLASS_IDS = ALL_CLASS_IDS.filter((c) => c !== "shaman");   // 4 สายเดิม · หมอผีมีเทสต์ของตัวเอง (tools/test_shaman.ts)
import { CLASSES, CLASS_KIT, CLASS_SHOP, classOfTeacher, kitInstanceId, kitOf, planChoose, planShopBuy, teacherState } from "../shared/classRules";
import { CLASS_NAME, classNameOf } from "../shared/classNames";
import { CLASS_ERROR_TH, SHOP_ERROR_TH } from "../shared/classErrors";
import { EQUIP, STAT_ROWS, buildEquip, classRuleOf, equipDenied, equipDeniedFor, equipDeniedText, gearOf, pctOfRaw } from "../shared/equipment";
import { ITEMS } from "../shared/items";
import { chooseStatements } from "../server/src/classStore";
import { NO_GEAR } from "../shared/equipment";
import { equipOf, type D1Like, type ItemInst } from "../server/src/gearStore";
import { SKILL_LEARN_ENABLED } from "../shared/skillConfig";
import { LEARNABLE, LEARNABLE_V1 } from "../shared/skillData";
import { planLearn, skillAllowed, skillClassOf, wireFor } from "../shared/skillRules";
import { SKILL_ERROR_TH } from "../shared/skillErrors";

let pass = 0, fail = 0;
/** พาผู้เล่นไปยืนที่ NPC (สลับห้องเป็นแมพของ NPC นั้น · NPC อยู่หลายแมพ 2026-10-20) */
const goNpc = (r: { room: Record<string, any>; p: Record<string, any> }, id: string) => { const n = NPCS[id]; r.room.map = getMap(n.map); r.p.mapId = n.map; r.p.x = n.x; r.p.y = n.y; };

const ok = (c: boolean, n: string, info?: unknown) => { if (c) pass++; else { fail++; console.log(`  ✗ ${n}`, info ?? ""); } };
const group = (s: string) => console.log(`• ${s}`);
const J = JSON.stringify;
const ON = CLASS_ACTIVE;
console.log(`โหมดสวิตช์อาชีพ: ${ON ? "เปิด" : "ปิด"} (CLASS_SYSTEM_ENABLED=${CLASS_SYSTEM_ENABLED})`);

// ---------- SQLite จริง ห่อให้หน้าตาเหมือน D1 ----------
const D1_MAX_VARS = 100;
type S = { sql: string; params: unknown[]; bind(...v: unknown[]): S; all<T>(): Promise<{ results: T[] }>; first<T>(): Promise<T | null> };
function makeDb() {
  const db = new DatabaseSync(":memory:");
  for (const f of readdirSync("migrations").filter((x) => x.endsWith(".sql")).sort()) db.exec(readFileSync(`migrations/${f}`, "utf8"));
  const state = { failNextBatch: false, batches: 0 };
  const mk = (sql: string, params: unknown[] = []): S => ({
    sql, params,
    bind: (...v) => { if (v.length > D1_MAX_VARS) throw new Error("D1_ERROR: too many SQL variables"); return mk(sql, v.map((x) => (x === undefined ? null : x))); },
    all: async <T,>() => ({ results: db.prepare(sql).all(...(params as never[])) as T[] }),
    first: async <T,>() => ((db.prepare(sql).get(...(params as never[])) as T | undefined) ?? null),
  });
  const d1 = {
    prepare: (sql: string) => mk(sql),
    batch: async (stmts: S[]) => {
      state.batches++;
      db.exec("BEGIN");
      try {
        for (const s of stmts) db.prepare(s.sql).run(...(s.params as never[]));
        if (state.failNextBatch) { state.failNextBatch = false; throw new Error("จำลองบันทึกล้มกลางทาง"); }
        db.exec("COMMIT");
      } catch (e) { db.exec("ROLLBACK"); throw e; }
    },
  };
  const q = <T,>(sql: string, ...p: unknown[]) => db.prepare(sql).all(...(p as never[])) as T[];
  return { db, d1: d1 as unknown as D1Like & { batch: (s: unknown[]) => Promise<void> }, state, q };
}
const seedChar = (db: DatabaseSync, uid: string, level: number, cls: string | null = null) => {
  db.prepare("INSERT INTO characters (user_id, name, level, exp, map, x, y, gender, hair, eyes, str, agi, vit, int, dex, luk, stat_points, created_at, updated_at, equip, money, \"class\") VALUES (?, ?, ?, 0, 'ban-pak-ao', 5, 5, 'male', 'black', 'brown', 5, 5, 5, 5, 5, 5, 0, 0, 0, '{}', 0, ?)").run(uid, "ชื่อ" + uid, level, cls);
};
type Row = { id: string; item: string; slot: string | null };
const rowsOf = (q: ReturnType<typeof makeDb>["q"], uid: string) => q<Row>("SELECT id, item, slot FROM item_instances WHERE owner_id = ? ORDER BY id", uid);
const classOfDb = (q: ReturnType<typeof makeDb>["q"], uid: string) => q<{ class: string | null }>("SELECT \"class\" FROM characters WHERE user_id = ?", uid)[0]?.class ?? null;

const origErr = console.error; let saveFailed = 0;
console.error = (...a: unknown[]) => { const t = String(a[0]); if (t.includes("save failed")) saveFailed++; else origErr(...a); };

/** ห้องจริง + ผู้เล่นเลเวล level ยืนที่ตำแหน่งของ npc (ใกล้ครู) · worn = ของที่สวมอยู่เดิม */
function makeRoom(d1: D1Like, uid: string, level: number, o: { at?: string; money?: number; worn?: Record<string, string>; bag?: string[]; cls?: string | null } = {}) {
  const room = new MapRoom({ getWebSockets: () => [] } as never, { DB: d1 } as never) as unknown as Record<string, any>;
  room.map = getMap(NPCS[(o as { at?: string } | undefined)?.at ?? "npc_muay"]?.map ?? "nakhon-suwan");   // ห้อง = แมพของ NPC (NPC เมืองย้ายมานครสุวรรณ 2026-10-20 · ฤๅษี/พ่อค้าอาวุธยังอยู่บ้านปากอ่าว)
  const log: Record<string, any>[] = [];
  const ws = { send: (s: string) => log.push(JSON.parse(s)), deserializeAttachment: () => ({ id: "p1" }), close: () => {} };
  const items: ItemInst[] = [];
  let n = 0;
  for (const [slot, item] of Object.entries(o.worn ?? {})) items.push({ id: `w${++n}`, item, enhance: 0, slot: slot as never });
  for (const item of o.bag ?? []) items.push({ id: `b${++n}`, item, enhance: 0, slot: null });
  const st = newStats(), gear = gearOf(equipOf(items), {});
  const der = derive(level, st, gear);
  const at = NPCS[o.at ?? "npc_muay"];
  const p: Record<string, any> = {
    id: "p1", kind: "player", name: "เทสต์", userId: uid, x: at.x, y: at.y, hp: der.maxHp, maxHp: der.maxHp, sp: der.maxSp, maxSp: der.maxSp, level, dead: false,
    ws, der, st: { ...st }, points: 0, gear, money: o.money ?? 0, quests: { active: {}, done: [] }, inv: new Map(), equip: equipOf(items), items, gearV: 1, gearRemoved: new Set(),
    exp: 0, path: [], target: null, auto: false, skillReady: {}, skill: null, mapId: "nakhon-suwan", cls: o.cls ?? null,
  };
  room.players.set(p.id, p);
  const errors: unknown[] = [];
  // choose_class ทำงานต่อหลังตอบ (void) → รอจน clsBusy หมดก่อนคืน (ส่วนที่เหลือหลังนั้นเป็นโค้ดซิงโครนัส)
  const send = async (m: unknown) => { log.length = 0; try { await room.webSocketMessage(ws, J(m)); for (let i = 0; i < 500 && p.clsBusy; i++) await new Promise((r) => setTimeout(r, 1)); } catch (e) { errors.push(e); } };
  const sendRaw = (m: unknown) => room.webSocketMessage(ws, J(m));
  return { room, p, log, send, sendRaw, errors, save: () => room.save([p]) as Promise<void>, types: () => log.map((m) => m.t) };
}
const wornOf = (p: Record<string, any>) => equipOf(p.items) as Record<string, string>;
let rq = 0; const rid = () => `r${++rq}`;

group("ข้อมูลอาชีพ (classes.json) ครบถ้วนและตรงกับข้อมูลอุปกรณ์");
{
  ok(CLASS_IDS.length === 4 && CLASS_IDS.every((c) => !!CLASSES[c]), "อาชีพ 4 สาย: muay / gun / mage / twinblade");
  ok(CLASSES.muay.teacher === "npc_muay" && CLASSES.gun.teacher === "npc_gunner" && CLASSES.mage.teacher === "npc_hermit" && CLASSES.twinblade.teacher === "npc_dual_sword", "ครูประจำสายตามที่กำหนด (ฤๅษี = ครู mage)");
  ok(CLASSES.muay.weapon === "wpn_muay_wrap_t1" && CLASSES.gun.weapon === "wpn_gun_rifle_t1" && CLASSES.mage.weapon === "wpn_mage_staff_t1" && CLASSES.twinblade.weapon === "wpn_twinblade_twin-sword_t1", "อาวุธเริ่มต้น: ผ้าพันมือ / ปืนยาว / ไม้เท้า / กระบี่คู่");
  ok(J(CLASS_KIT) === J(["armor_t1", "cloak_t1", "shoes_t1"]) && !CLASS_KIT.some((id) => ["straw_hat", "iron_helmet", "sai_sin"].includes(id)), "ชุด: เสื้อ ผ้าคลุม รองเท้า T1 (ไม่มีหมวก ไม่มีของเดิม 3 ชิ้น)");
  ok(CLASSES.mage.weapon === "wpn_mage_staff_t1" && !kitOf("mage").includes("wpn_mage_scripture_t1") && STAT_ROWS.wpn_mage_staff_t1.level === 10 && STAT_ROWS.wpn_mage_staff_t1.matk === 10 && STAT_ROWS.wpn_mage_staff_t1.cls === "mage" && ITEMS.wpn_mage_staff_t1.name === "ไม้เท้าผูกเชือก", "ฤๅษี (mage): อาวุธเริ่มต้นเป็นไม้เท้า wpn_mage_staff_t1 (Lv10 MATK 10) ไม่ใช่คัมภีร์");
  ok(!JSON.stringify(CLASSES.mage.text).includes("คัมภีร์") && JSON.stringify(CLASSES.mage.text).includes("ไม้เท้า"), "คำพูดครูฤๅษีพูดถึงไม้เท้า ไม่พูดถึงคัมภีร์");
  ok(CLASS_IDS.every((c) => kitOf(c).length === 4 && new Set(kitOf(c)).size === 4 && !kitOf(c).includes("straw_hat")), "ชุดเต็มต่ออาชีพ 4 ชิ้น (อาวุธ+เสื้อ+ผ้าคลุม+รองเท้า) ไม่ซ้ำ ไม่มีหมวกฟาง");
  {
    // DEF ชุด T1 (เสื้อ+ผ้าคลุม+รองเท้า) คำนวณจากข้อมูลจริง ผ่านสูตรเกม gearOf (เปิดอุปกรณ์ฐาน) — ไม่ฮาร์ดโค้ดผลลัพธ์
    const T = buildEquip(true, STAT_ROWS);
    const raw = CLASS_KIT.reduce((s, id) => s + (STAT_ROWS[id].def ?? 0), 0);
    const g = gearOf({ armor: "armor_t1", garment: "cloak_t1", shoes: "shoes_t1" }, {}, T);
    const expect = Math.round(((40 * raw) / (raw + 100)) * 10) / 10;
    ok(raw === 18 && g.defPct === expect && g.defPct === 6.1, `DEF ชุด T1 (เทียร์ใหม่ Lv10: 10+4+4 = ${raw}) = ${g.defPct}% (40×18÷118 = 6.10 → 6.1)`, g.defPct);
    const g5 = gearOf({ armor: "armor_t1", garment: "cloak_t1", shoes: "shoes_t1", head_top: "straw_hat" }, {}, T);
    ok(g5.defPct > g.defPct, "ชุดเดิมที่มีหมวกฟางยังคำนวณได้ (ตัวละครเดิมไม่พัง) และสูงกว่าชุดใหม่", g5.defPct);
  }
  ok(["straw_hat", "iron_helmet", "sai_sin"].every((id) => ITEMS[id].legacy === true && ITEMS[id].unobtainable === true && !!EQUIP[id] && !CLASS_KIT.includes(id) && !CLASS_SHOP.items.some((x) => x.item === id) && ITEMS[id].price === undefined), "หมวกฟาง/หมวกเหล็ก/สายสิญจน์: legacy+unobtainable ไม่อยู่ในชุด/ร้าน/มีราคา แต่ข้อมูลโหลดได้ (EQUIP ยังมี)");
  ok(CLASS_IDS.every((c) => kitOf(c).every((id) => !!STAT_ROWS[id] && ITEMS[id]?.kind === "equip" && STAT_ROWS[id].level <= 10)), "ทุกชิ้นอยู่ในข้อมูลอุปกรณ์ฐาน (equipment_stats) และเลเวลสวมไม่เกิน 10");
  ok(CLASS_IDS.every((c) => STAT_ROWS[CLASSES[c].weapon].cls === c && STAT_ROWS[CLASSES[c].weapon].slot === "weapon"), "อาวุธเริ่มต้นเป็นสายเดียวกับอาชีพ (cls ตรง)");
  ok(CLASS_IDS.every((c) => CLASSES[c].name === CLASS_NAME[c]), "ชื่ออาชีพใน classes.json ตรง classNames.ts");
  ok(CLASS_IDS.every((c) => Object.values(CLASSES[c].text).every((t) => t.length > 20)), "ครูแต่ละท่านมีคำพูดครบ 4 แบบ (ยังเด็ก / เสนอ / ศิษย์ / เลือกทางอื่น)");
  ok(new Set(CLASS_IDS.map((c) => CLASSES[c].text.offer)).size === 4, "คำพูดของครูแต่ละท่านไม่ซ้ำกัน");
  ok(CLASS_IDS.every((c) => !!NPCS[CLASSES[c].teacher]), "ครูทั้ง 4 อยู่ใน npcs.json");
  ok(CLASS_IDS.every((c) => classOfTeacher(CLASSES[c].teacher) === c) && classOfTeacher("npc_potion") === null, "classOfTeacher");
  ok(CLASS_SHOP.npc === "npc_weapon" && CLASS_SHOP.maxLevel === 9 && !!NPCS.npc_weapon, "ร้านชุดมือใหม่ที่ npc_weapon เลเวล 1–9");
  ok(CLASS_SHOP.items.length === 3 && CLASS_SHOP.items.every((x) => CLASS_KIT.includes(x.item) && x.price >= 30 && x.price <= 40) && !CLASS_SHOP.items.some((x) => ITEMS[x.item]?.legacy), "ร้านขาย 3 ชิ้นของชุด (ไม่มีหมวก/ของเดิม) ราคา 30–40 เบี้ย", CLASS_SHOP.items);
  ok(CLASS_SHOP.items.find((x) => x.item === "armor_t1")!.price === 40 && CLASS_SHOP.items.filter((x) => x.price === 30).length === 2, "เสื้อ 40 · ผ้าคลุม/รองเท้า 30 (ต่ำสุด 30 ตามสูตรเดิม)");
  ok(classNameOf(undefined) === "นักมวยไทย" && classNameOf(null) === "ยังไม่มีอาชีพ" && classNameOf("gun") === "พลแม่นปืน", "ชื่ออาชีพในหน้าต่างสกิล: ไม่ส่ง = นักมวยไทย (เดิม)");
  // SHOP_ERROR_TH 16 รหัส: เพิ่ม LOCKED (ล็อกไอเทม บังคับที่ server · commit b21b1ceb)
  ok(Object.keys(CLASS_ERROR_TH).length === 10 && Object.keys(SHOP_ERROR_TH).length === 16, "ข้อความผิดพลาดครบทุกรหัส");
  ok([...Object.values(CLASS_ERROR_TH), ...Object.values(SHOP_ERROR_TH)].every((m) => /[฀-๿]/.test(m)), "ข้อความผิดพลาดทุกรหัสเป็นภาษาไทย");
}

group("planChoose / planShopBuy / teacherState (ฟังก์ชันล้วน)");
{
  const near = (npc: string) => npc === "npc_muay";
  const base = { cls: "muay", have: null, level: 10, nearNpc: near, invLimit: null, haveKinds: [] as string[] };
  ok(planChoose(base).ok === true, "เลเวล 10 ใกล้ครู ยังไม่มีอาชีพ = ผ่าน");
  ok(!planChoose({ ...base, level: 9 }).ok && (planChoose({ ...base, level: 9 }) as { code: string }).code === "LEVEL_TOO_LOW", "เลเวล 9 = LEVEL_TOO_LOW");
  ok((planChoose({ ...base, cls: "wizard" }) as { code: string }).code === "BAD_CLASS" && (planChoose({ ...base, cls: undefined }) as { code: string }).code === "BAD_CLASS", "สายผิด/ไม่ระบุ = BAD_CLASS");
  ok((planChoose({ ...base, have: "gun" }) as { code: string }).code === "ALREADY_HAS_CLASS", "มีอาชีพแล้ว = ALREADY_HAS_CLASS");
  ok((planChoose({ ...base, cls: "gun" }) as { code: string }).code === "TOO_FAR", "ใกล้ครูผิดคน = TOO_FAR");
  ok((planChoose({ ...base, invLimit: 3 }) as { code: string }).code === "INV_FULL" && planChoose({ ...base, invLimit: 20 }).ok, "เพดานกระเป๋า: เกิน = INV_FULL · พอ = ผ่าน");
  ok((planChoose({ ...base, have: "gun", level: 1, cls: "wizard" }) as { code: string }).code === "BAD_CLASS", "ลำดับตรวจ: สายถูกก่อน");
  ok(teacherState("muay", null, 9) === "low" && teacherState("muay", null, 10) === "offer" && teacherState("muay", "muay", 50) === "own" && teacherState("muay", "gun", 50) === "other", "teacherState 4 แบบ");
  const sb = { npc: "npc_weapon", item: "armor_t1", count: 1, level: 5, money: 100, nearNpc: (n: string) => n === "npc_weapon", maxCount: 99 };
  const code = (o: object) => { const r = planShopBuy({ ...sb, ...o }); return r.ok ? "ok" : r.code; };
  ok(code({}) === "ok" && (planShopBuy(sb) as { cost: number }).cost === 40, "ซื้อเสื้อ T1 = 40 เบี้ย");
  ok(code({ count: 3, item: "cloak_t1" }) === "ok" && (planShopBuy({ ...sb, count: 3, item: "cloak_t1" }) as { cost: number }).cost === 90, "ซื้อ ×3 = ราคา × 3");
  ok(code({ level: 10 }) === "LEVEL_TOO_HIGH" && code({ level: 9 }) === "ok" && code({ level: 1 }) === "ok" && code({ level: 0 }) === "LEVEL_TOO_HIGH", "เลเวล 1–9 เท่านั้น");
  ok(code({ money: 39 }) === "NOT_ENOUGH_MONEY" && code({ money: 40 }) === "ok", "เบี้ยพอดีผ่าน ขาด 1 ไม่ผ่าน");
  ok(code({ item: "potion_red" }) === "NOT_FOR_SALE" && code({ item: "wpn_muay_wrap_t1" }) === "NOT_FOR_SALE" && code({ npc: "npc_potion" }) === "NOT_FOR_SALE", "ของนอกรายการ / ร้านผิด = NOT_FOR_SALE");
  ok(code({ nearNpc: () => false }) === "TOO_FAR", "ไกลร้าน = TOO_FAR");
  ok(["x", 0, -1, 1.5, 100, NaN, null].every((c) => code({ count: c }) === "BAD_REQUEST") && code({ npc: 5 }) === "BAD_REQUEST" && code({ item: 5 }) === "BAD_REQUEST", "จำนวน/ชนิดข้อมูลผิด = BAD_REQUEST");
}

if (!ON) {
  group("สวิตช์ปิด · ทุกคำสั่งอาชีพไม่ทำอะไร ไม่เขียน D1 ข้อความผู้เล่นเท่าเดิม");
  const { db, d1, q, state } = makeDb(); seedChar(db, "u1", 10);
  const r = makeRoom(d1, "u1", 10);
  await r.send({ t: "choose_class", reqId: rid(), cls: "muay" });
  ok(J(r.types()) === J(["class_error"]) && r.log[0].code === "DISABLED", "choose_class → class_error DISABLED", r.log);
  ok(classOfDb(q, "u1") === null && rowsOf(q, "u1").length === 0 && state.batches === 0, "D1 ไม่ถูกเขียน (class ยัง NULL, ไม่มี instance, ไม่เรียก batch)");
  const r2 = makeRoom(d1, "u1", 5, { at: "npc_weapon", money: 500 });
  await r2.send({ t: "shop_buy", npc: "npc_weapon", item: "armor_t1", count: 1 });
  ok(J(r2.types()) === J(["shop_error"]) && r2.log[0].code === "DISABLED" && r2.p.money === 500 && r2.p.items.length === 0, "shop_buy → shop_error DISABLED เงินและของไม่เปลี่ยน");
  const st = r.room.stats(r.p);
  ok(!("cls" in st), "ข้อความ stats ไม่มีฟิลด์ cls (เท่าเดิม)", Object.keys(st));
  for (const npc of ["npc_muay", "npc_gunner", "npc_hermit", "npc_dual_sword", "npc_weapon"]) {
    r.log.length = 0; r.room.openDialog(r.p, npc);
    ok(r.log.length === 1 && r.log[0].t === "dialog" && r.log[0].stage === "idle", `${npc}: ยังเป็นบทสนทนาเควสเดิม (dialog idle)`, r.log);
  }
  const rj = makeRoom(d1, "u1", 10, { cls: "gun" });
  ok(rj.room.stats(rj.p).cls === undefined, "แม้ผู้เล่นมี cls ในหน่วยความจำ ก็ไม่ส่งออกเมื่อสวิตช์ปิด");
  ok(r.errors.length === 0 && r2.errors.length === 0, "ไม่มี exception", [...r.errors, ...r2.errors]);
}

if (ON) {
  group("choose_class · เส้นทางสำเร็จ (ทุกอาชีพ)");
  for (const cls of CLASS_IDS) {
    const { db, d1, q, state } = makeDb(); seedChar(db, "u1", 10);
    const r = makeRoom(d1, "u1", 10, { at: CLASSES[cls].teacher });
    const id = rid();
    await r.send({ t: "choose_class", reqId: id, cls });
    ok(r.types()[0] === "class_ok" && r.log[0].cls === cls && r.log[0].reqId === id, `${cls}: ตอบ class_ok`, r.log.map((m) => m.t));
    ok(classOfDb(q, "u1") === cls && state.batches === 1, `${cls}: D1 ตั้ง class + เรียก batch ครั้งเดียว`);
    const rows = rowsOf(q, "u1");
    ok(rows.length === 4 && rows.every((x) => x.id === kitInstanceId("u1", x.item) && x.slot === null) && J(rows.map((x) => x.item).sort()) === J(kitOf(cls).sort()), `${cls}: D1 มี instance ชุด 4 ชิ้น รหัสคงที่ อยู่ในกระเป๋า`, rows);
    const w = wornOf(r.p);
    ok(w.weapon === CLASSES[cls].weapon && w.armor === "armor_t1" && w.garment === "cloak_t1" && w.shoes === "shoes_t1" && w.head_top === undefined, `${cls}: สวมให้เลยครบ 4 ช่อง (ไม่มีหมวก)`, w);
    ok(r.p.cls === cls && r.room.stats(r.p).cls === cls && r.log.some((m) => m.t === "stats" && m.self.cls === cls) && r.log.some((m) => m.t === "inv"), `${cls}: หน่วยความจำ/stats/inv อัปเดต`);
    ok(r.p.gear.defPct === pctOfRaw(18, 40) && r.p.gear.mdefPct === pctOfRaw(10, 30), `${cls}: ค่า DEF/MDEF จากชุด T1 4 ชิ้นนับแล้ว (เทียร์ใหม่: DEF ดิบ 18 → ${pctOfRaw(18, 40)}% / MDEF ดิบ 10 → ${pctOfRaw(10, 30)}%)`, [r.p.gear.defPct, r.p.gear.mdefPct]);
    await r.save();
    const after = rowsOf(q, "u1");
    ok(saveFailed === 0 && after.length === 4 && after.filter((x) => x.slot).length === 4, `${cls}: save รอบถัดไปไม่ซ้ำ ไม่ชน unique ช่อง (4 แถว สวมครบ)`, after);
    ok(classOfDb(q, "u1") === cls, `${cls}: save ไม่ทับ class`);
  }

  group("choose_class · ไม่แจกซ้ำ / เปลี่ยนไม่ได้");
  {
    const { db, d1, q, state } = makeDb(); seedChar(db, "u1", 10);
    const r = makeRoom(d1, "u1", 10);
    const id = rid();
    await r.send({ t: "choose_class", reqId: id, cls: "muay" });
    const first = J(r.log);
    await r.send({ t: "choose_class", reqId: id, cls: "muay" });
    ok(r.types()[0] === "class_ok" && state.batches === 1 && rowsOf(q, "u1").length === 4, "reqId ซ้ำ = ตอบผลเดิม ไม่เขียน D1 ซ้ำ ไม่แจกซ้ำ", J(r.log));
    await r.send({ t: "choose_class", reqId: rid(), cls: "muay" });
    ok(r.log[0].t === "class_error" && r.log[0].code === "ALREADY_HAS_CLASS" && state.batches === 1 && rowsOf(q, "u1").length === 4, "reqId ใหม่ สายเดิม = ALREADY_HAS_CLASS ไม่แจกซ้ำ");
    await r.send({ t: "choose_class", reqId: rid(), cls: "gun" });
    ok(r.log[0].code === "ALREADY_HAS_CLASS" && classOfDb(q, "u1") === "muay" && r.p.cls === "muay" && wornOf(r.p).weapon === "wpn_muay_wrap_t1", "ขอเปลี่ยนเป็นสายอื่น = ปฏิเสธ อาชีพ/อาวุธเดิมไม่เปลี่ยน");
    ok(first.includes("class_ok"), "ผลครั้งแรกเป็น class_ok");
  }
  group("choose_class · เงื่อนไข: เลเวล ระยะครู สายถูก คำขอผิดรูป");
  {
    const { db, d1, q, state } = makeDb(); seedChar(db, "u1", 9);
    const r = makeRoom(d1, "u1", 9);
    await r.send({ t: "choose_class", reqId: rid(), cls: "muay" });
    ok(r.log[0].code === "LEVEL_TOO_LOW" && r.p.cls === null && classOfDb(q, "u1") === null && rowsOf(q, "u1").length === 0 && state.batches === 0, "เลเวล 9 = LEVEL_TOO_LOW ไม่เขียน D1 ไม่แตะหน่วยความจำ");
    r.p.level = 10;
    await r.send({ t: "choose_class", reqId: rid(), cls: "gun" });
    ok(r.log[0].code === "TOO_FAR" && state.batches === 0, "ยืนที่ครูมวยแต่ขอสายปืน = TOO_FAR");
    r.p.x = 3; r.p.y = 3;
    await r.send({ t: "choose_class", reqId: rid(), cls: "muay" });
    ok(r.log[0].code === "TOO_FAR" && state.batches === 0, "ไกลครู = TOO_FAR");
    goNpc(r, "npc_muay");
    await r.send({ t: "choose_class", cls: "muay" });
    ok(r.log[0].code === "BAD_REQUEST" && r.log[0].reqId === "", "ไม่มี reqId = BAD_REQUEST");
    await r.send({ t: "choose_class", reqId: "x".repeat(65), cls: "muay" });
    ok(r.log[0].code === "BAD_REQUEST", "reqId ยาวเกิน = BAD_REQUEST");
    await r.send({ t: "choose_class", reqId: rid(), cls: "wizard" });
    await r.send({ t: "choose_class", reqId: rid(), cls: 5 });
    ok(r.log[0].code === "BAD_CLASS" && state.batches === 0 && r.errors.length === 0, "สายผิด = BAD_CLASS ไม่ล้ม");
    r.p.dead = true;
    await r.send({ t: "choose_class", reqId: rid(), cls: "muay" });
    ok(r.log.length === 0 && classOfDb(q, "u1") === null, "ผู้เล่นสลบอยู่: ไม่ทำอะไร (ด่านกลางของ webSocketMessage)");
  }
  group("choose_class · บันทึกล้ม = ไม่แตะหน่วยความจำ ลองใหม่ได้");
  {
    const { db, d1, q, state } = makeDb(); seedChar(db, "u1", 10);
    const r = makeRoom(d1, "u1", 10, { worn: { weapon: "sickle" } });
    const before = J(r.p.items);
    state.failNextBatch = true; saveFailed = 0;
    const id = rid();
    await r.send({ t: "choose_class", reqId: id, cls: "muay" });
    ok(r.log.length === 1 && r.log[0].t === "class_error" && r.log[0].code === "SAVE_FAILED", "batch ล้ม → class_error SAVE_FAILED", r.log);
    ok(r.p.cls === null && J(r.p.items) === before && r.p.clsBusy === null && classOfDb(q, "u1") === null && rowsOf(q, "u1").length === 0, "หน่วยความจำไม่เปลี่ยน · D1 ย้อนทั้งก้อน (ไม่มี instance ค้าง) · ไม่ค้าง busy");
    await r.send({ t: "choose_class", reqId: id, cls: "muay" });
    ok(r.log[0].t === "class_ok" && classOfDb(q, "u1") === "muay" && rowsOf(q, "u1").length === 4, "ลองใหม่ด้วย reqId เดิมสำเร็จ");
    const w = wornOf(r.p);
    ok(w.weapon === "wpn_muay_wrap_t1" && r.p.items.some((i: ItemInst) => i.item === "sickle" && i.slot === null), "เคียวที่สวมอยู่เดิมถูกสลับกลับกระเป๋า ไม่หาย");
  }
  group("choose_class · แข่งกัน (สองคำขอพร้อมกัน) · D1 กันซ้ำเอง");
  {
    const { db, d1, q } = makeDb(); seedChar(db, "u1", 10);
    const r = makeRoom(d1, "u1", 10);
    const a = r.sendRaw({ t: "choose_class", reqId: "A", cls: "muay" });
    const b = r.sendRaw({ t: "choose_class", reqId: "B", cls: "gun" });
    await Promise.all([a, b]);
    for (let i = 0; i < 500 && r.p.clsBusy; i++) await new Promise((x) => setTimeout(x, 1));
    // คิวข้อความต่อ socket (2026-11-01): คำขอที่สองรอตัวแรกจบ แล้วโดนกัน ALREADY_HAS_CLASS
    ok(r.log.filter((m) => m.t === "class_ok").length === 1 && r.log.some((m) => m.t === "class_error" && m.code === "ALREADY_HAS_CLASS" && m.reqId === "B"), "คำขอที่สองรอคิว = ALREADY_HAS_CLASS (ผ่านได้คำขอเดียว)", r.log.map((m) => m.t + (m.code ?? "")));
    ok(classOfDb(q, "u1") === "muay" && rowsOf(q, "u1").length === 4, "สองคำขอพร้อมกัน: D1 มีอาชีพเดียว ชุด 4 ชิ้น ไม่ซ้ำ", rowsOf(q, "u1").length);
    ok(r.p.items.length === 4, "หน่วยความจำมี 4 ชิ้น ไม่ซ้ำ", r.p.items.length);
    // ระดับ D1: เรียก chooseStatements ซ้ำ/อีกสาย ตรง ๆ = ไม่เปลี่ยนอะไร (WHERE "class" IS NULL + INSERT OR IGNORE)
    await d1.batch(chooseStatements(d1, "u1", "gun", kitOf("gun"), 1) as never);
    ok(classOfDb(q, "u1") === "muay", "เรียก SQL เลือกสายอื่นตรง ๆ: class ไม่ถูกทับ", classOfDb(q, "u1"));
    await d1.batch(chooseStatements(d1, "u1", "muay", kitOf("muay"), 2) as never);
    ok(classOfDb(q, "u1") === "muay" && rowsOf(q, "u1").length === 4 && rowsOf(q, "u1").every((x) => x.item !== "wpn_gun_rifle_t1"), "เรียก SQL ซ้ำ/อีกสายตรง ๆ: class ไม่ถูกทับ ไม่เพิ่มชุดอีกสาย", rowsOf(q, "u1"));
    // คนละผู้เล่น ไม่กระทบกัน
    seedChar(db, "u2", 10);
    await d1.batch(chooseStatements(d1, "u2", "mage", kitOf("mage"), 3) as never);
    ok(classOfDb(q, "u2") === "mage" && rowsOf(q, "u2").length === 4 && rowsOf(q, "u1").length === 4, "ผู้เล่นคนอื่นแยกกัน");
  }
  group("choose_class · รหัสชิ้นชุดเริ่มต้นแยกตามตัวละคร (created_at · ตรวจบั๊ก 2026-11-15)");
  {
    const { db, d1, q } = makeDb(); seedChar(db, "u1", 10);
    db.prepare("UPDATE characters SET created_at = 1700000000123 WHERE user_id = 'u1'").run();
    const r = makeRoom(d1, "u1", 10, { at: CLASSES.muay.teacher });
    await r.send({ t: "choose_class", reqId: rid(), cls: "muay" });
    const rows = rowsOf(q, "u1");
    ok(rows.length === 4 && rows.every((x) => x.id === kitInstanceId("u1", x.item, 1700000000123) && x.id.startsWith("cls:u1:1700000000123:")), "D1: รหัสชิ้นมีเวลาสร้างตัวละคร (ตัวอื่นในบัญชีเดียวกันไม่ชน)", rows);
    ok(r.p.items.length === 4 && r.p.items.every((i) => rows.some((x) => x.id === i.id)), "หน่วยความจำใช้รหัสเดียวกับ D1", r.p.items.map((i) => i.id));
    ok(kitInstanceId("u1", "armor_t1") === "cls:u1:armor_t1", "ไม่มีเวลาสร้าง = รหัสแบบเดิม");
  }
  group("choose_class · ตัวละครเดิมที่สวมของอยู่ในช่องเดียวกับชุด (ไม่ชน unique)");
  {
    const { db, d1, q } = makeDb(); seedChar(db, "u1", 30);
    for (const [slot, item, id] of [["armor", "armor_t1", "old1"], ["weapon", "sickle", "old2"], ["head_top", "straw_hat", "old3"]] as const)
      db.prepare("INSERT INTO item_instances (id, owner_id, item, enhance, slot, created_at) VALUES (?, 'u1', ?, 0, ?, 0)").run(id, item, slot);
    db.prepare("UPDATE characters SET gear_v = 1 WHERE user_id = 'u1'").run();
    const r = makeRoom(d1, "u1", 30, { at: "npc_gunner", worn: { armor: "armor_t1", weapon: "sickle", head_top: "straw_hat" } });
    r.p.items[0].id = "old1"; r.p.items[1].id = "old2"; r.p.items[2].id = "old3";
    saveFailed = 0;
    await r.send({ t: "choose_class", reqId: rid(), cls: "gun" });
    ok(r.log[0].t === "class_ok" && classOfDb(q, "u1") === "gun", "ตัวละครเดิม Lv30 ที่สวมเสื้อ/อาวุธ/หมวกอยู่: เลือกอาชีพสำเร็จ (ไม่ชน unique ช่อง)");
    await r.save();
    const rows = rowsOf(q, "u1");
    ok(saveFailed === 0 && rows.length === 7 && rows.filter((x) => x.slot).length === 5 && wornOf(r.p).weapon === "wpn_gun_rifle_t1", "save แล้ว: 7 แถว (เก่า 3 + ชุด 4) สวม 5 ช่อง (หมวกฟางเดิมที่ถืออยู่ไม่ถูกถอด) ของเก่ากลับกระเป๋า", rows);
  }
  group("choose_class · จำกัดอัตรา กระเป๋าเต็ม");
  {
    const { db, d1, q, state } = makeDb(); seedChar(db, "u1", 10);
    const r = makeRoom(d1, "u1", 10);
    const codes: string[] = [];
    for (let i = 0; i < 8; i++) { await r.send({ t: "choose_class", reqId: rid(), cls: "wizard" }); codes.push(r.log[0].code); }
    ok(codes.slice(0, 6).every((c) => c === "BAD_CLASS") && codes.slice(6).every((c) => c === "RATE_LIMITED"), "ยิงถี่เกิน 6 ครั้ง/10 วิ = RATE_LIMITED", codes);
    const r2 = makeRoom(d1, "u1", 10);
    r2.room.invLimit = 3;
    await r2.send({ t: "choose_class", reqId: rid(), cls: "muay" });
    ok(r2.log[0].code === "INV_FULL" && classOfDb(q, "u1") === null && state.batches === 0, "กระเป๋าเต็ม (มีเพดาน) = INV_FULL ไม่ตั้งอาชีพครึ่งทาง");
  }
  group("หน้าคุยครู / ร้านชุดมือใหม่ (server เปิดให้ตามสถานะ)");
  {
    const { db, d1 } = makeDb(); seedChar(db, "u1", 5);
    const r = makeRoom(d1, "u1", 5);
    r.log.length = 0; r.room.openDialog(r.p, "npc_muay");
    ok(r.log.length === 1 && r.log[0].t === "class_dialog" && r.log[0].state === "low" && r.log[0].cls === "muay" && r.log[0].have === null, "Lv5 คุยครูมวย → class_dialog low", r.log);
    r.p.level = 10; r.log.length = 0; r.room.openDialog(r.p, "npc_gunner");
    ok(r.log[0].t === "class_dialog" && r.log[0].state === "offer" && r.log[0].cls === "gun", "Lv10 คุยครูปืน → offer");
    r.p.cls = "gun"; r.log.length = 0; r.room.openDialog(r.p, "npc_gunner");
    ok(r.log[0].state === "own", "อาชีพปืนคุยครูปืน → own"); r.log.length = 0; r.room.openDialog(r.p, "npc_hermit");
    ok(r.log[0].state === "other" && r.log[0].have === "gun", "อาชีพปืนคุยฤๅษี → other");
    r.p.level = 5; r.log.length = 0; r.room.openDialog(r.p, "npc_weapon");
    ok(r.log.length === 1 && r.log[0].t === "shop_open" && r.log[0].items.length === 3 && r.log[0].items.every((x: { price: number }) => x.price >= 30), "Lv5 คุยพ่อค้าอาวุธ → shop_open 3 ชิ้น");
    r.p.level = 10; r.log.length = 0; r.room.openDialog(r.p, "npc_weapon");
    ok(r.log.length === 1 && r.log[0].t === "dialog", "Lv10 คุยพ่อค้าอาวุธ → บทสนทนาเควสเดิม (ไม่เปิดร้าน)");
    r.log.length = 0; r.room.openDialog(r.p, "npc_smith");
    ok(r.log[0].t !== "shop_open", "NPC อื่น (ไม่ใช่ร้าน/ไม่ใช่ผู้ซื้อ) ไม่เปิดหน้าร้าน");
    r.log.length = 0; r.room.openDialog(r.p, "npc_smith");
    ok(r.log.length === 1 && r.log[0].t === "enhance_open" && r.log[0].npc === "npc_smith", "คุยช่างตีบวก (npc_smith) → server ส่ง enhance_open (เปิดหน้าตีบวก) ไม่ใช่บทสนทนา");
    r.log.length = 0; r.room.openDialog(r.p, "npc_storage");
    ok(r.log.length === 1 && r.log[0].t === "storage_ui" && r.log[0].npc === "npc_storage", "คุยยักษ์เฝ้าคลัง (npc_storage) → server ส่ง storage_ui (เปิดหน้าคลัง) ไม่ใช่บทสนทนา");
    ok(!!NPCS.npc_storage && NPCS.npc_storage.map === "nakhon-suwan" && NPCS.npc_storage.sprite === "npcs/storage-orc" && NPCS.npc_storage.x > 0, "ยักษ์เฝ้าคลังอยู่ในแมพนครสุวรรณ มีตำแหน่ง/ภาพ");
    r.p.level = 5; goNpc(r, "npc_muay"); r.log.length = 0;
    await r.send({ t: "talk", npc: "npc_muay" });
    r.room.updateTalk(r.p, Date.now());
    ok(r.log.some((m) => m.t === "class_dialog"), "ผ่านเส้นทางจริง talk → updateTalk → class_dialog", r.types());
    ok(r.room.stats(r.p).cls === "gun", "stats มี cls เมื่อสวิตช์เปิด");
    const r0 = makeRoom(d1, "u1", 5); ok(r0.room.stats(r0.p).cls === null, "ยังไม่มีอาชีพ = cls null (ไม่ใช่ undefined)");
  }
  group("shop_buy · ร้านชุดมือใหม่ที่ npc_weapon");
  {
    const { db, d1 } = makeDb(); seedChar(db, "u1", 5);
    const r = makeRoom(d1, "u1", 5, { at: "npc_weapon", money: 100 });
    await r.send({ t: "shop_buy", npc: "npc_weapon", item: "armor_t1", count: 1 });
    ok(r.log.some((m) => m.t === "shop_ok" && m.item === "armor_t1") && r.p.money === 60 && r.p.items.filter((i: ItemInst) => i.item === "armor_t1" && i.slot === null).length === 1, "ซื้อเสื้อ T1: หัก 40 เบี้ย ได้ 1 ชิ้นในกระเป๋า", [r.p.money, r.types()]);
    ok(r.log.some((m) => m.t === "inv") && r.log.some((m) => m.t === "stats" && m.self.money === 60), "ส่ง inv + stats ใหม่");
    await r.send({ t: "shop_buy", npc: "npc_weapon", item: "cloak_t1", count: 2 });
    ok(r.p.money === 0 && r.p.items.filter((i: ItemInst) => i.item === "cloak_t1").length === 2, "ซื้อผ้าคลุม ×2 = 60 เบี้ย ได้ 2 ชิ้น");
    r.log.length = 0; r.p.money = 500;
    await r.send({ t: "shop_buy", npc: "npc_weapon", item: "straw_hat", count: 1 });
    ok(r.log[0].t === "shop_error" && r.p.money === 500 && r.p.items.filter((i: ItemInst) => i.item === "straw_hat").length === 0, "ร้านไม่ขายหมวกฟางอีกแล้ว (ไม่หักเบี้ย ไม่ได้ของ)", r.log);
    r.p.money = 0; r.log.length = 0;
    await r.send({ t: "shop_buy", npc: "npc_weapon", item: "shoes_t1", count: 1 });
    ok(r.log[0].t === "shop_error" && r.log[0].code === "NOT_ENOUGH_MONEY" && r.p.money === 0, "เบี้ยหมด = NOT_ENOUGH_MONEY");
    r.p.money = 500; r.p.x = 3; r.p.y = 3;
    await r.send({ t: "shop_buy", npc: "npc_weapon", item: "shoes_t1", count: 1 });
    ok(r.log[0].code === "TOO_FAR" && r.p.money === 500, "ไกลร้าน = TOO_FAR เงินไม่หัก");
    goNpc(r, "npc_weapon"); r.p.level = 10;
    await r.send({ t: "shop_buy", npc: "npc_weapon", item: "shoes_t1", count: 1 });
    ok(r.log[0].code === "LEVEL_TOO_HIGH" && r.p.money === 500, "เลเวล 10 = LEVEL_TOO_HIGH (ร้านนี้เลเวล 1–9)");
    r.p.level = 9;
    await r.send({ t: "shop_buy", npc: "npc_weapon", item: "wpn_muay_wrap_t1", count: 1 });
    ok(r.log[0].code === "NOT_FOR_SALE" && r.p.money === 500, "อาวุธไม่ขายที่นี่ = NOT_FOR_SALE");
    await r.send({ t: "shop_buy", npc: "npc_weapon", item: "shoes_t1", count: 1 });
    ok(r.log.some((m) => m.t === "shop_ok") && r.p.money === 470, "เลเวล 9 ซื้อได้ (รองเท้า 30)");
    await r.send({ t: "buy", item: "armor_t1", count: 1 });
    ok(r.p.money === 470 && !r.log.some((m) => m.t === "inv"), "คำสั่ง buy เดิมยังซื้อชุดไม่ได้ (ไม่มีราคาใน ITEMS)");
    ok(r.errors.length === 0, "ไม่มี exception", r.errors);
    // ชุดที่ซื้อมา: เทียร์ใหม่ T1 สวมได้ที่ Lv10 (ผ่านด่านสวม) · เลเวลต่ำกว่ายังสวมไม่ได้ (ชุดสวมได้ตั้งแต่ Lv1 = ชุดมือใหม่ T0)
    r.p.level = 1;
    await r.send({ t: "equip", item: "armor_t1" });
    const before10 = wornOf(r.p).armor;
    r.p.level = 10;
    await r.send({ t: "equip", item: "armor_t1" });
    ok(before10 === undefined && wornOf(r.p).armor === "armor_t1", "ชุด T1 จากร้าน (เทียร์ใหม่) สวมได้ที่เลเวล 10 · เลเวล 1 ยังสวมไม่ได้", [before10, wornOf(r.p).armor]);
  }
}

group("ขั้น 2 · equipDenied ผูกอาชีพ (ฟังก์ชันล้วน · ระบุตารางและกติกาเอง)");
{
  const T1 = buildEquip(true, STAT_ROWS);
  const weapons = Object.entries(STAT_ROWS).filter(([id, r]) => r.slot === "weapon" && !/^tp_/.test(id));   // T+ = ชุดตามอาชีพ (เทสต์แยก tools/test_tplus.ts)
  // T1–T26 = 208 ชิ้น + ไม้กระบอง T0 (cls all) 1 + อาวุธบอส (boss_*) 8 + อาวุธบอสโลก (wbw_* 3 ชุด × 8) 24 = 241
  ok(weapons.length === 241 && weapons.filter(([id]) => /_t\d+$/.test(id) && !id.startsWith("t0_")).length === 208, "อาวุธ 241 ชิ้นในตาราง (T1–T26 208 + T0 1 + บอส 8 + บอสโลก 24)");
  // ทุกชิ้น × ทุกอาชีพ: สวมได้ก็ต่อเมื่อสายตรง (เลเวลสูงสุด)
  let bad = 0;
  for (const [id, r] of weapons) for (const c of CLASS_IDS) {
    const want = r.cls === c || r.cls === "all" ? null : "CLASS";   // ไม้กระบอง T0 (cls all) ใช้ได้ทุกอาชีพ
    if (equipDenied(id, 999, true, T1, { cls: c }) !== want) bad++;
  }
  ok(bad === 0, "อาวุธ 72 ชิ้น × 4 อาชีพ: ผ่านเฉพาะสายตรงอาชีพ นอกนั้น CLASS (ไม้กระบอง T0 สาย all ผ่านทุกอาชีพ)", bad);
  ok(weapons.every(([id, r]) => equipDenied(id, 999, true, T1, { cls: null }) === (r.cls === "all" ? null : "NO_CLASS")), "ยังไม่มีอาชีพ: อาวุธสายทุกชิ้น = NO_CLASS (ใช้ได้แต่มือเปล่า + ไม้กระบอง T0 สาย all)");
  ok(weapons.every(([id, r]) => equipDenied(id, r.level - 1, true, T1, { cls: r.cls }) === "LEVEL"), "ตรวจเลเวลก่อนสาย: เลเวลต่ำกว่า = LEVEL แม้สายตรง");
  const nonWeapon = Object.entries(STAT_ROWS).filter(([id, r]) => r.slot !== "weapon" && !/^tp_/.test(id));   // T+ ทุกช่องผูกอาชีพ (tools/test_tplus.ts)
  ok(nonWeapon.every(([id, r]) => equipDenied(id, r.level, true, T1, { cls: null }) === null && equipDenied(id, r.level, true, T1, { cls: "gun" }) === null), "เสื้อ/หมวก/ผ้าคลุม/รองเท้า/เครื่องประดับ ใช้ได้ทุกคน (ไม่มีอาชีพก็ใส่ได้) เมื่อเลเวลถึง");
  ok(equipDenied("sickle", 10, true, T1, { cls: null }) === null && equipDenied("sickle", 9, true, T1, { cls: null }) === "LEVEL", "เคียว (legacy ไม่มีสาย) ไม่ถูกล็อกสาย ตรวจเลเวลอย่างเดียว");
  ok(equipDenied("wpn_gun_rifle_t1", 10, true, T1) === "CLASS" && equipDenied("wpn_muay_wrap_t1", 10, true, T1) === null, "ไม่ส่ง rule = ลำดับเปิดตายตัวแบบเดิม (มวยผ่าน ปืนไม่ผ่าน)");
  ok(equipDenied("wpn_gun_rifle_t1", 1, false, T1, { cls: null }) === null, "สวิตช์ปิด = ไม่ตรวจอะไร แม้ส่ง rule");
  ok(equipDeniedText("NO_CLASS", "x").includes("ต้องเลือกอาชีพ") && equipDeniedText("LEVEL", "sickle").includes(`Lv.${EQUIP.sickle.level}`), "ข้อความไทยของ NO_CLASS / LEVEL");
  ok(ON ? classRuleOf("gun")?.cls === "gun" && classRuleOf(undefined)?.cls === null : classRuleOf("gun") === undefined, "classRuleOf: เปิด = ตามอาชีพ · ปิด = undefined");
  ok(ON ? equipDeniedText("CLASS", "wpn_gun_rifle_t1") === "อาวุธสายนี้ใช้กับอาชีพของท่านไม่ได้" : equipDeniedText("CLASS", "wpn_gun_rifle_t1") === "อาวุธสายนี้ยังไม่เปิดให้ใช้", "ข้อความ CLASS: ปิด = ข้อความเดิม");
  ok(!ON ? equipDeniedFor("wpn_gun_rifle_t1", 99, "gun") === equipDenied("wpn_gun_rifle_t1", 99) : equipDeniedFor("wpn_gun_rifle_t1", 99, "gun") === null, "equipDeniedFor ตามสวิตช์จริง");
}
if (ON) {
  group("ขั้น 2 · server สวมอาวุธตามอาชีพ");
  const { db, d1 } = makeDb(); seedChar(db, "u1", 10);
  const bag = ["wpn_muay_wrap_t1", "wpn_muay_knuckle_t1", "wpn_gun_rifle_t1", "wpn_mage_staff_t1", "wpn_twinblade_twin-sword_t1", "armor_t1", "cloak_t1", "sickle"];
  const r = makeRoom(d1, "u1", 10, { bag });
  const w = () => wornOf(r.p).weapon;
  for (const id of ["wpn_muay_wrap_t1", "wpn_gun_rifle_t1", "wpn_mage_staff_t1", "wpn_twinblade_twin-sword_t1"]) {
    await r.send({ t: "equip", item: id });
    ok(w() === undefined && r.log.some((m) => m.t === "notice" && m.text.includes("ต้องเลือกอาชีพ")), `ไม่มีอาชีพ: ${id} สวมไม่ได้ (แจ้งให้เลือกอาชีพก่อน)`, r.log);
  }
  await r.send({ t: "equip", item: "armor_t1" });
  await r.send({ t: "equip", item: "cloak_t1" });
  ok(wornOf(r.p).armor === "armor_t1" && wornOf(r.p).garment === "cloak_t1", "ไม่มีอาชีพ: เสื้อ/ผ้าคลุมสวมได้ปกติ");
  await r.send({ t: "equip", item: "sickle" });
  ok(w() === "sickle", "เคียวเดิม (legacy) ไม่มีอาชีพก็สวมได้ (ไม่เปลี่ยนของเดิม)");
  r.p.cls = "gun"; r.p.equip = {}; for (const i of r.p.items) i.slot = null;
  for (const [id, expect] of [["wpn_muay_wrap_t1", false], ["wpn_muay_knuckle_t1", false], ["wpn_gun_rifle_t1", true], ["wpn_mage_staff_t1", false], ["wpn_twinblade_twin-sword_t1", false]] as const) {
    r.p.items.forEach((i: ItemInst) => { if (i.slot === "weapon") i.slot = null; });
    await r.send({ t: "equip", item: id });
    ok((w() === id) === expect, `อาชีพปืน: ${id} ${expect ? "สวมได้" : "ถูกปฏิเสธ"}`, [w(), r.log]);
    if (!expect) ok(r.log.some((m) => m.t === "notice" && m.text === "อาวุธสายนี้ใช้กับอาชีพของท่านไม่ได้"), `  แจ้งข้อความสายไม่ตรงอาชีพ (${id})`);
  }
  r.p.level = 9;
  r.p.items.forEach((i: ItemInst) => { if (i.slot === "weapon") i.slot = null; });
  await r.send({ t: "equip", item: "wpn_gun_rifle_t1" });
  ok(w() === undefined && r.log.some((m) => m.t === "notice" && m.text.includes("Lv.10")), "อาชีพปืนแต่เลเวล 9: ปฏิเสธเพราะเลเวล (ตรวจเลเวลก่อนสาย)");
  // ของที่สวมอยู่เดิมไม่ถูกบังคับถอด แม้สายไม่ตรงอาชีพ
  const r2 = makeRoom(d1, "u1", 20, { worn: { weapon: "wpn_muay_knuckle_t1" }, bag: ["wpn_gun_rifle_t1"], cls: "gun" });
  await r2.send({ t: "equip", item: "wpn_gun_rifle_t1" });
  ok(wornOf(r2.p).weapon === "wpn_gun_rifle_t1", "ตัวละครสวมอาวุธผิดสายอยู่เดิม: สวมอาวุธสายตรงสลับได้");
  const r3 = makeRoom(d1, "u1", 20, { worn: { weapon: "wpn_muay_knuckle_t1" }, bag: ["wpn_mage_staff_t1", "cloak_t1"], cls: "gun" });
  await r3.send({ t: "equip", item: "wpn_mage_staff_t1" });
  await r3.send({ t: "equip", item: "cloak_t1" });
  ok(wornOf(r3.p).weapon === "wpn_muay_knuckle_t1" && wornOf(r3.p).garment === "cloak_t1" && r3.p.gear.atk === EQUIP.wpn_muay_knuckle_t1.atk, "สวมอาวุธสายอื่นไม่สำเร็จ อาวุธเดิมยังอยู่และยังนับค่า · สวมช่องอื่นได้");
  // จบการเลือกอาชีพจริง → สวมอาวุธตามสายได้ต่อ (เส้นทางเต็ม)
  const r4 = makeRoom(d1, "u1", 10, { at: "npc_hermit", bag: ["wpn_mage_scripture_t1"] });
  await r4.send({ t: "choose_class", reqId: rid(), cls: "mage" });
  ok(r4.p.cls === "mage" && wornOf(r4.p).weapon === "wpn_mage_staff_t1", "เลือกฤๅษี: ได้ไม้เท้าสวมให้");
  await r4.send({ t: "equip", item: "wpn_mage_scripture_t1" });
  ok(wornOf(r4.p).weapon === "wpn_mage_scripture_t1", "ฤๅษีสลับเป็นคัมภีร์ (อาวุธสาย mage เหมือนกัน) ได้");
}

group("ขั้น 5 · กรองสกิลตามอาชีพ (ฟังก์ชันล้วน · ทุกรอบ)");
{
  const P = (cls: string | null | undefined, level = 30) => ({ level, levels: {}, spent: 0, cls });
  const code = (r: ReturnType<typeof planLearn>) => (r.ok ? "OK" : r.code);
  const first = (c: string) => LEARNABLE.find((d) => d.class === c)!.id;
  ok(skillClassOf("gun", true) === "gun" && skillClassOf(null, true) === null && skillClassOf(undefined, true) === null, "ระบบอาชีพเปิด: อาชีพของผู้เล่นตามจริง (ไม่มี = null)");
  ok(skillClassOf("gun", false) === "muay" && skillClassOf(null, false) === "muay", "ระบบอาชีพปิด: ทุกคนเป็นสายมวย (พฤติกรรมเดิม)");
  // V1 44 = 4 สายเดิม × 7 (28) + ฤๅษีมี b2 พรปราบมาร (skills.json hermit_v1_b2) + หมอผี 15 (อาชีพใหม่)
  ok(LEARNABLE_V1.length === 44 && LEARNABLE_V1.filter((d) => d.class !== "shaman" && d.id !== "hermit_v1_b2").length === 28 && skillAllowed({ class: "all" }, null) && !skillAllowed({ class: "muay" }, null) && skillAllowed({ class: "muay" }, "muay") && !skillAllowed({ class: "muay" }, "gun"), "skillAllowed: all ทุกคน · สายต้องตรง · ไม่มีอาชีพเรียนสายไม่ได้");
  let bad = 0;
  for (const own of CLASS_IDS) for (const c of CLASS_IDS) {
    const want = own === c ? "OK" : "WRONG_CLASS";
    if (code(planLearn(P(own), [{ skill: first(c), to: 1 }])) !== want) bad++;
  }
  ok(bad === 0, "4 อาชีพ × 4 สาย: เรียนได้เฉพาะสกิลสายตัวเอง ที่เหลือ WRONG_CLASS");
  ok(LEARNABLE.every((d) => code(planLearn(P(null, 250), [{ skill: d.id, to: 1 }])) === "NO_CLASS"), "ไม่มีอาชีพ: สกิลทั้ง 28 ตัวเรียนไม่ได้ (NO_CLASS)");
  ok(code(planLearn(P("muay"), [{ skill: first("muay"), to: 1 }, { skill: first("gun"), to: 1 }])) === "WRONG_CLASS", "ชุดที่ปน 2 สาย: ปฏิเสธทั้งชุด");
  ok(code(planLearn({ level: 30, levels: {}, spent: 0 }, [{ skill: first("gun"), to: 1 }])) === "OK", "ผู้เรียกที่ไม่ส่ง cls (ฟังก์ชันล้วนแบบเดิม) ไม่ถูกกรอง");
  ok(code(planLearn(P("muay", 9), [{ skill: first("gun"), to: 1 }])) === "WRONG_CLASS", "ตรวจสายก่อนเลเวล/แต้ม");
  // มวย 42 = V1 7 + V2 5 (เพิ่ม muay_v2_b1/p1) + สาย V3 คชสาร/เสือ/จี้ สายละ 10
  ok(wireFor("muay").length === 42 && wireFor("gun").every((w) => w.cls === "gun") && wireFor(null).length === 0, "wireFor: มวย 42 (V1 7 + V2 5 + V3 3 สาย × 10) · ไม่มีอาชีพ = ว่าง");
  ok(SKILL_ERROR_TH.NO_CLASS.includes("เลือกอาชีพ") && SKILL_ERROR_TH.WRONG_CLASS.length > 8, "ข้อความไทยของรหัสใหม่");
}
if (ON && SKILL_LEARN_ENABLED) {
  group("ขั้น 5 · server กรองสกิลตามอาชีพ (skill_learn / skills / skill_reset)");
  const learn = (reqId: string, ...c: [string, number][]) => ({ t: "skill_learn", reqId, changes: c.map(([skill, to]) => ({ skill, to })) });
  const skillRows = (q: ReturnType<typeof makeDb>["q"], uid: string) => q<{ skill_id: string; level: number }>("SELECT skill_id, level FROM character_skills WHERE user_id = ? ORDER BY skill_id", uid);
  const lastOf = (r: ReturnType<typeof makeRoom>, t: string) => [...r.log].reverse().find((m) => m.t === t);
  // จำนวนสกิลต่ออาชีพที่ server ส่ง (เดิม 11 = V1 7 + V2 4): V1 7 + V2 5 + สาย V3 3 สาย × 10 = 42 · ฤๅษีมี b2 พรปราบมาร เพิ่ม 1 = 43
  const DEFS_N: Record<string, number> = { muay: 42, gun: 42, mage: 43, twinblade: 42 };
  {
    const { db, d1, q, state } = makeDb(); seedChar(db, "u1", 30);
    const r = makeRoom(d1, "u1", 30);
    await r.room.skillWelcome(r.p);
    const sk = r.log.find((m) => m.t === "skills");
    ok(!!sk && sk.defs.length === 0, "ไม่มีอาชีพ: server ส่ง skills ว่าง (หน้าต่างขึ้นข้อความให้เลือกอาชีพ)", sk?.defs?.length);
    await r.send(learn("a", ["muay_v1_a1", 1]));
    ok(r.log[0].t === "skill_error" && r.log[0].code === "NO_CLASS" && skillRows(q, "u1").length === 0 && r.p.skl.spent === 0, "ไม่มีอาชีพเรียนสกิลสายไม่ได้ (NO_CLASS) ไม่เขียน D1");
    // เลือกอาชีพกลางเกม → server ส่งสกิลสายนั้นให้ใหม่
    goNpc(r, "npc_gunner");
    r.log.length = 0;
    await r.send({ t: "choose_class", reqId: rid(), cls: "gun" });
    const sk2 = lastOf(r, "skills");
    ok(!!sk2 && sk2.defs.length === DEFS_N.gun && sk2.defs.every((w: { cls: string }) => w.cls === "gun"), `เลือกอาชีพปืนแล้ว server ส่งสกิลสายปืน ${DEFS_N.gun} ตัวให้ใหม่`, sk2?.defs?.length);
    await r.send(learn("b", ["muay_v1_a1", 1]));
    ok(r.log[0].code === "WRONG_CLASS" && skillRows(q, "u1").length === 0, "สายปืนเรียนสกิลสายมวยไม่ได้ (WRONG_CLASS)");
    await r.send(learn("c", ["gunner_v1_a1", 2], ["muay_v1_p1", 1]));
    ok(r.log[0].code === "WRONG_CLASS" && skillRows(q, "u1").length === 0 && r.p.skl.spent === 0, "ชุดปนสายอื่น: ปฏิเสธทั้งชุด ไม่เขียนอะไรเลย");
    state.batches = 0;
    await r.send(learn("d", ["gunner_v1_a1", 2], ["gunner_v1_p1", 1]));
    ok(r.log[0].t === "skill_ok" && eq2(skillRows(q, "u1"), [{ skill_id: "gunner_v1_a1", level: 2 }, { skill_id: "gunner_v1_p1", level: 1 }]) && r.p.skl.spent === 3, "เรียนสกิลสายตัวเองสำเร็จ (ปืน 2+1 แต้ม) บันทึก D1");
    const sk3 = lastOf(r, "skills");
    ok(sk3.levels.gunner_v1_a1 === 2 && sk3.points.spent === 3, "ข้อความ skills ใหม่มีระดับที่เรียน");
    // รีเซ็ตครั้งแรกฟรี ครั้งต่อไป 100,000 เบี้ย (skillConfig.ts skillResetCost · ผู้ใช้สั่ง 2026-10-23) · เดิมครั้งแรกก็เสียเงิน
    r.log.length = 0;
    await r.send({ t: "skill_reset", reqId: rid() });
    ok(r.log.some((m) => m.t === "skill_ok" && m.what === "reset") && r.p.skl.spent === 0, "รีเซ็ตครั้งแรกฟรี (ไม่เกี่ยวสาย)", r.log.map((m) => m.t));
    r.p.skl.times = [];   // จำลองเวลาผ่านไป (SKILL_RATE 5 ครั้ง/10 วิ) ไม่ให้ชน RATE_LIMITED — ส่วนนี้ทดสอบเรื่องเงิน ไม่ใช่อัตรา
    await r.send(learn("e", ["gunner_v1_a1", 1]));
    r.log.length = 0;
    await r.send({ t: "skill_reset", reqId: rid() });
    ok(r.log.some((m) => m.t === "skill_error" && m.code === "NOT_ENOUGH_MONEY") && r.p.skl.spent === 1, "รีเซ็ตครั้งที่ 2: เงินไม่พอ/ตามกติกาเดิม (ไม่เกี่ยวสาย)", r.log.map((m) => m.code ?? m.t));
  }
  for (const own of CLASS_IDS) {
    const { db, d1, q } = makeDb(); seedChar(db, "u1", 30, own);
    const r = makeRoom(d1, "u1", 30, { cls: own });
    await r.room.skillWelcome(r.p);
    const sk = r.log.find((m) => m.t === "skills");
    ok(sk.defs.length === DEFS_N[own] && sk.defs.every((w: { cls: string }) => w.cls === own), `${own}: server ส่งเฉพาะสกิลสาย ${own} ${DEFS_N[own]} ตัว`, sk.defs.length);
    for (const other of CLASS_IDS.filter((c) => c !== own)) {
      await r.send(learn("x" + other, [LEARNABLE.find((d) => d.class === other)!.id, 1]));
      if (r.log[0]?.code !== "WRONG_CLASS") ok(false, `${own} เรียนสกิลสาย ${other} ต้องถูกปฏิเสธ`, r.log);
    }
    await r.send(learn("own", [LEARNABLE.find((d) => d.class === own)!.id, 1]));
    ok(r.log[0].t === "skill_ok" && skillRows(q, "u1").length === 1, `${own}: เรียนสกิลสายตัวเองได้`);
  }
  {
    // สกิลที่ D1 เก็บไว้เป็น id เก่า (a1…) หรือสายอื่น: ไม่พัง ไม่โผล่ใน defs, แต้มที่ใช้ไปยังนับ
    const { db, d1 } = makeDb(); seedChar(db, "u1", 30, "muay");
    db.prepare("INSERT INTO character_skills VALUES ('u1','a1',2),('u1','p1',1)").run();
    db.prepare("UPDATE characters SET skill_points_spent = 3 WHERE user_id = 'u1'").run();
    const r = makeRoom(d1, "u1", 30, { cls: "muay" });
    await r.room.skillWelcome(r.p);
    const sk = r.log.find((m) => m.t === "skills");
    ok(!!sk && sk.defs.length === DEFS_N.muay && sk.points.spent === 3 && sk.points.left === sk.points.total - 3, "แถวสกิล id เก่า (a1, p1) ใน D1: โหลดไม่พัง แต้มที่ใช้ไปยังนับ (ไม่หาย)", J(sk?.points));
    await r.send(learn("z", ["muay_v1_a1", 1]));
    ok(r.log[0].t === "skill_ok", "แล้วเรียนสกิล id ใหม่ได้ตามปกติ");
  }
}
group("กันบันทึกทับตัวละครอื่นหลังสลับตัว (save-guard): D1 เป็นตัวอื่นแล้ว = ข้ามบันทึก + เตะ · ยังเป็นตัวเดิม = บันทึกปกติ");
{
  const { db, d1, q } = makeDb(); seedChar(db, "g1", 30, "muay");
  const r = makeRoom(d1, "g1", 30, { cls: "muay" });
  r.p.dbName = "ชื่อg1";
  r.p.money = 777; await r.room.save([r.p], { full: true });
  ok(q<{ money: number }>("SELECT money FROM characters WHERE user_id = 'g1'")[0].money === 777, "ชื่อใน D1 ตรงตัวที่เล่น: บันทึกปกติ");
  db.prepare("UPDATE characters SET name = 'ตัวอื่น', money = 5 WHERE user_id = 'g1'").run();   // จำลองสลับตัวละครเสร็จแล้ว (ตัวใหม่ลงแถวเดิม)
  let closed = false; (r.p.ws as { close: () => void }).close = () => { closed = true; };
  r.p.money = 999; r.p.inv.set("potion_red", 5);
  const okRet = await r.room.save([r.p], { full: true });
  ok(okRet === true, "ข้ามบันทึกไม่ถือว่าล้ม");
  const row = q<{ money: number; name: string }>("SELECT money, name FROM characters WHERE user_id = 'g1'")[0];
  ok(row.money === 5 && row.name === "ตัวอื่น", "ตัวละครใหม่ใน D1 ไม่ถูกทับด้วยค่าของตัวเก่า", row);
  ok(q("SELECT 1 FROM inventory WHERE user_id = 'g1' AND item = 'potion_red'").length === 0, "กระเป๋าของตัวเก่าไม่ถูกเขียนลง D1");
  ok(closed && r.room.players.size === 0, "ตัวเก่าที่ค้างถูกเตะออกจากห้อง");
}
group("บัตรเปลี่ยนอาชีพ (ผู้ใช้สั่ง 2026-10-21)");
{
  // useClassCard ต้องการ CLASS_ACTIVE (MapRoom.useClassCard) — รอบ --all-off ระบบอาชีพปิด = ข้ามส่วนใช้บัตร (เทสต์ร้านด้านล่างยังรันทุกรอบ)
  if (ON) {
  const { db, d1, q } = makeDb(); seedChar(db, "u9", 30, "muay");
  db.exec("INSERT INTO character_skills (user_id, skill_id, level) VALUES ('u9', 'x_skill', 3)");
  db.exec("UPDATE characters SET skill_points_spent = 3 WHERE user_id = 'u9'");
  const r = makeRoom(d1, "u9", 30, { cls: "muay", worn: { weapon: "wpn_muay_wrap_t1", armor: "armor_t1" } });
  r.p.st = { str: 40, agi: 5, vit: 20, int: 5, dex: 5, luk: 5 }; r.p.points = 0;
  r.p.inv.set("class_card", 2);
  await r.send({ t: "use", item: "class_card", cls: "muay" });
  ok(r.p.cls === "muay" && r.p.inv.get("class_card") === 2, "อาชีพเดิม = ไม่เปลี่ยน ไม่หักบัตร");
  r.p.target = "m1"; await r.send({ t: "use", item: "class_card", cls: "gun" }); r.p.target = null;
  ok(r.p.cls === "muay" && r.p.inv.get("class_card") === 2, "ระหว่างต่อสู้ใช้ไม่ได้");
  await r.send({ t: "use", item: "class_card", cls: "gun" }); await new Promise((res) => setTimeout(res, 20));
  ok(r.p.cls === "gun" && classOfDb(q, "u9") === "gun" && r.p.inv.get("class_card") === 1, "เปลี่ยนเป็นนักปืนทันที (บันทึก D1) · หักบัตร 1", [r.p.cls, classOfDb(q, "u9")]);
  ok(J(r.p.st) === J(newStats()) && r.p.points === statPointsTotal(30), "ค่าพลังรีเซ็ตเป็น 5 · คืนแต้มตามเลเวล", [r.p.st, r.p.points]);
  ok(q<{ n: number }>("SELECT COUNT(*) AS n FROM character_skills WHERE user_id = 'u9'")[0].n === 0 && q<{ s: number }>("SELECT skill_points_spent AS s FROM characters WHERE user_id = 'u9'")[0].s === 0, "สกิล/สายรีเซ็ต คืนแต้มสกิล");
  const w = wornOf(r.p);
  ok(!w.weapon && w.armor === "armor_t1" && r.p.items.some((i: ItemInst) => i.item === "wpn_muay_wrap_t1" && i.slot === null), "อาวุธนักมวยถอดเข้ากระเป๋า · ชุดที่ใส่ได้ทุกอาชีพยังสวมอยู่", w);
  }
  // หมวดของใช้เสริมมีของเพิ่มภายหลัง (ขยายกระเป๋า bag10 2026-10-21 · ยันต์รีออฟ/กันลดระดับ/เสริมโชค 2026-10-22 แทรกหลังบัตรอาชีพ) → ตรวจลำดับอาชีพ→เพศ→ชื่อ แทน 3 ตัวแรกเป๊ะ · ราคา 50 ทอง (ผู้ใช้สั่ง 2026-10-28 เดิม 100)
  const sup = MALL_PRODUCTS.filter((x) => x.cat === "supply").map((x) => x.id), si = (id: string) => sup.indexOf(id);
  ok(!mallProductById("vault") && mallProductById("classcard")?.price === 50 && si("gender") >= 0 && si("gender") < si("rename"), "ร้าน: เอาขยายคลังออก · บัตรเปลี่ยนอาชีพกลับเข้ามอลล์ 50 ทอง (ผู้ใช้สั่ง 2026-11-01) · ลำดับ อาชีพ/เพศ/ชื่อ", sup);
}
function eq2(a: unknown, b: unknown) { return J(a) === J(b); }
console.error = origErr;
console.log(`\nผ่าน ${pass} · ไม่ผ่าน ${fail}`);
process.exit(fail ? 1 : 0);
