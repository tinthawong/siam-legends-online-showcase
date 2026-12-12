// หลายตัวละครต่อบัญชี (หน้าเลือกตัวละคร): สร้าง/สลับ/ลบ/เปลี่ยนชื่อ/ปลดล็อกช่อง — คำสั่ง D1 ทั้งหมดอยู่ที่นี่
// แนวคิด (shared/charSlots.ts): ตัวที่เล่นอยู่ = แถวใน characters เหมือนเดิม · ตัวอื่นเก็บเป็นก้อน JSON ใน char_vault
//   สลับ = db.batch เดียว (transaction): เก็บตัวที่เล่นอยู่เข้าตู้ → ล้างกระเป๋า/สกิล/อุปกรณ์ของมัน → UPDATE แถว characters เดิมเป็นข้อมูลตัวที่เลือก → ใส่ของตัวที่เลือก
//   ไม่ลบแถว characters (friendships อ้าง FK ON DELETE CASCADE ลบแล้วเพื่อนหาย) · ทอง/ล็อกอินรายวัน/เวลาแก้ล่าสุดเป็นของบัญชี ไม่ถูกสลับ
// ตาราง: migrations_pending/0027_char_slots.sql (ยังไม่รัน = ready=false: มีได้แค่ตัวที่เล่นอยู่ ช่องอื่นสร้างไม่ได้)
import { NAME_RE } from "../../shared/constants";
import { gmNameReserved, GM_NAME_RESERVED_TEXT } from "./gmUsers";
import { BAD_NAME_TEXT, isBadName } from "./badWords";
import { STAT_START } from "../../shared/game";
import { DEFAULT_MAP, NEW_CHAR_MAP, getMap, newCharSpawn } from "../../shared/map";
import { parseLook, type Look } from "../../shared/appearance";
import { CHAR_DELETE_COOLDOWN_MS, CHAR_RENAME_COST, CHAR_SLOT_FREE, cooldownText, CHAR_SLOT_MAX, unlockDecision, validSlot, type CharSlotsView, type SlotInfo } from "../../shared/charSlots";
import type { PDb, PStmt } from "./premiumStore";

export type CDb = PDb;
type Row = Record<string, unknown>;

/** คอลัมน์ของ characters ที่เป็นของ "บัญชี" ไม่สลับตามตัวละคร */
const ACCOUNT_COLS = new Set(["user_id", "gold", "login_claims", "login_last", "updated_at"]);

export type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string; status: number };
const fail = (error: string, status = 400): { ok: false; error: string; status: number } => ({ ok: false, error, status });

// ---------- อ่าน ----------
async function tryAll<T>(db: CDb, sql: string, ...v: unknown[]): Promise<T[] | null> {
  try { return (await db.prepare(sql).bind(...v).all<T>()).results; } catch { return null; }
}
async function tryFirst<T>(db: CDb, sql: string, ...v: unknown[]): Promise<T | null | undefined> {
  try { return await db.prepare(sql).bind(...v).first<T>(); } catch { return undefined; }
}

interface Acct { active: number; unlocked: number }
async function acctOf(db: CDb, uid: string): Promise<{ ready: boolean; acct: Acct | null }> {
  const a = await tryFirst<{ active: number; unlocked: number }>(db, "SELECT active, unlocked FROM account_slots WHERE user_id = ?", uid);
  if (a === undefined) return { ready: false, acct: null };   // ไม่มีตาราง = ยังไม่รัน migration
  const v = await tryFirst<{ n: number }>(db, "SELECT COUNT(*) AS n FROM char_vault WHERE user_id = ?", uid);
  if (v === undefined) return { ready: false, acct: null };
  return { ready: true, acct: a ? { active: a.active | 0, unlocked: a.unlocked | 0 } : null };
}

const toInfo = (slot: number, r: Row): SlotInfo => ({
  slot, state: "filled", name: String(r.name), level: Number(r.level) | 0, exp: Number(r.exp) || 0, cls: (r.class ?? r.cls ?? null) as string | null,
  gender: String(r.gender ?? "male"), hair: String(r.hair ?? "black"), eyes: String(r.eyes ?? "grey"), map: getMap(String(r.map)).id, updatedAt: Number(r.updated_at) || 0,
});

export async function listSlots(db: CDb, uid: string): Promise<CharSlotsView> {
  const live = (await tryFirst<Row>(db, "SELECT * FROM characters WHERE user_id = ?", uid)) ?? null;
  const { ready, acct } = await acctOf(db, uid);
  const vault = ready ? (await tryAll<Row>(db, "SELECT slot, name, level, cls, gender, hair, eyes, map, updated_at, json_extract(data, '$.char.exp') AS exp FROM char_vault WHERE user_id = ?", uid)) ?? [] : [];
  const active = live ? (acct?.active && validSlot(acct.active) ? acct.active : 1) : 0;
  const unlocked = Math.max(CHAR_SLOT_FREE, Math.min(CHAR_SLOT_MAX, acct?.unlocked ?? CHAR_SLOT_FREE));
  const gold = live ? Number(live.gold) | 0 : 0;
  const slots: SlotInfo[] = [];
  for (let n = 1; n <= CHAR_SLOT_MAX; n++) {
    const v = vault.find((r) => Number(r.slot) === n);
    if (live && n === active) slots.push(toInfo(n, live));
    else if (v) { const info = toInfo(n, v); if (await tryFirst<{ x: number }>(db, "SELECT 1 AS x FROM characters WHERE name = ? COLLATE NOCASE AND user_id <> ?", info.name, uid)) info.clash = true; slots.push(info); }
    else if (n <= unlocked) slots.push({ slot: n, state: "empty" });
    else slots.push({ slot: n, state: "locked", price: unlockDecision(unlocked, n, 0).price });
  }
  const del = await deletedAt(db, uid);
  return { ready, active, unlocked, gold, slots, ...(del ? { deleteReadyAt: del + CHAR_DELETE_COOLDOWN_MS } : {}) };
}
/** เวลาลบตัวละครล่าสุดของบัญชี (ไม่มีคอลัมน์ = migration 0052 ยังไม่ลง = 0 ไม่มีคูลดาวน์) */
async function deletedAt(db: CDb, uid: string): Promise<number> {
  const r = await tryFirst<{ d: number | null }>(db, "SELECT deleted_at AS d FROM account_slots WHERE user_id = ?", uid);
  return Number(r?.d) || 0;
}
const markDeleted = (db: CDb, uid: string, now: number) => db.prepare("INSERT INTO account_slots (user_id, active, deleted_at) VALUES (?1, 1, ?2) ON CONFLICT (user_id) DO UPDATE SET deleted_at = excluded.deleted_at").bind(uid, now);

// ---------- ตัวช่วย ----------
function parseDflt(s: string | null): unknown {
  if (s === null || s === undefined) return null;
  const t = String(s).trim();
  if (/^null$/i.test(t)) return null;
  const q = /^'(.*)'$/s.exec(t);
  if (q) return q[1].replace(/''/g, "'");
  const n = Number(t);
  return Number.isFinite(n) ? n : t;
}
/** ค่าเริ่มต้นของทุกคอลัมน์ characters (จาก PRAGMA table_info: เพิ่มคอลัมน์ในอนาคตก็ตามเอง) */
export async function columnDefaults(db: CDb): Promise<Record<string, unknown>> {
  const cols = (await tryAll<{ name: string; dflt_value: string | null }>(db, "PRAGMA table_info(characters)")) ?? [];
  const out: Record<string, unknown> = {};
  for (const c of cols) out[c.name] = parseDflt(c.dflt_value);
  return out;
}
/** ชื่อซ้ำไหม (ทั้งตัวที่เล่นอยู่ของทุกบัญชี และตัวในตู้) · own = ตัวละครที่กำลังแก้ชื่ออยู่ (ไม่นับตัวเอง) */
export const nameTaken = async (db: CDb, name: string, own?: { uid: string; live: boolean; slot: number }): Promise<boolean> => {
  const a = own?.live
    ? await tryFirst<{ x: number }>(db, "SELECT 1 AS x FROM characters WHERE name = ? COLLATE NOCASE AND user_id <> ?", name, own.uid)
    : await tryFirst<{ x: number }>(db, "SELECT 1 AS x FROM characters WHERE name = ? COLLATE NOCASE", name);
  if (a) return true;
  const b = await tryFirst<{ user_id: string; slot: number }>(db, "SELECT user_id, slot FROM char_vault WHERE name = ? COLLATE NOCASE", name);
  return !!b && !(own && !own.live && b.user_id === own.uid && Number(b.slot) === own.slot);
};

/** guild = แถว guild_members ของตัวละครนี้ (ไม่มี user_id · ผู้ใช้สั่ง 2026-10-25 "สร้างตัวใหม่แต่อยู่กิลด์เดิม ให้แยกไปแต่ละตัว") · ไม่มี/null = ไม่มีกิลด์ */
interface Dump { v: 1; char: Row; inv: { item: string; count: number }[]; skills: { skill_id: string; level: number }[]; insts: Row[]; guild?: Row | null }

async function dumpLive(db: CDb, uid: string, live: Row): Promise<Dump> {
  const char: Row = {};
  for (const [k, v] of Object.entries(live)) if (!ACCOUNT_COLS.has(k)) char[k] = v;
  const inv = (await tryAll<{ item: string; count: number }>(db, "SELECT item, count FROM inventory WHERE user_id = ? AND count > 0", uid)) ?? [];
  const skills = (await tryAll<{ skill_id: string; level: number }>(db, "SELECT skill_id, level FROM character_skills WHERE user_id = ?", uid)) ?? [];
  const insts = (await tryAll<Row>(db, "SELECT * FROM item_instances WHERE owner_id = ?", uid)) ?? [];
  const g = (await tryFirst<Row>(db, "SELECT * FROM guild_members WHERE user_id = ?", uid)) ?? null;   // ไม่มีตาราง (undefined) = ไม่มีกิลด์
  let guild: Row | null = null;
  if (g) { guild = { ...g }; delete guild.user_id; }
  return { v: 1, char, inv, skills, insts, guild };
}

const vaultRow = (db: CDb, uid: string, slot: number, d: Dump, now: number): PStmt =>
  db.prepare("INSERT INTO char_vault (user_id, slot, name, level, cls, gender, hair, eyes, map, data, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12) ON CONFLICT (user_id, slot) DO UPDATE SET name = excluded.name, level = excluded.level, cls = excluded.cls, gender = excluded.gender, hair = excluded.hair, eyes = excluded.eyes, map = excluded.map, data = excluded.data, updated_at = excluded.updated_at")
    .bind(uid, slot, String(d.char.name), Number(d.char.level) | 0, (d.char.class ?? null) as string | null, String(d.char.gender ?? "male"), String(d.char.hair ?? "black"), String(d.char.eyes ?? "grey"), String(d.char.map ?? DEFAULT_MAP), JSON.stringify(d), Number(d.char.created_at) || now, Number(d.char.updated_at) || now);

/** statement ที่ล้างของตัวละครที่กำลังเล่น (กระเป๋า/สกิล/ไอเทม) แล้วใส่ของ d แทน + ตั้งค่าแถว characters เป็นของ d */
function installStatements(db: CDb, uid: string, d: Dump, defaults: Record<string, unknown>, now: number, guildTable: string[] | null = null): PStmt[] {
  const out: PStmt[] = [
    db.prepare("DELETE FROM inventory WHERE user_id = ?").bind(uid),
    db.prepare("DELETE FROM item_instances WHERE owner_id = ?").bind(uid),
  ];
  out.push(db.prepare("DELETE FROM character_skills WHERE user_id = ?").bind(uid));
  // กิลด์เป็นของตัวละคร: ล้างสมาชิกภาพของตัวก่อนหน้า (เก็บในก้อนแล้ว) แล้วคืนของตัวที่เลือก · กิลด์ถูกยุบระหว่างเก็บในตู้ = ไม่คืน (ไม่ทำให้สลับตัวล้ม)
  if (guildTable) out.push(db.prepare("DELETE FROM guild_members WHERE user_id = ?").bind(uid));
  if (guildTable && d.guild && typeof d.guild.guild_id === "string") {
    const keys = Object.keys(d.guild).filter((k) => k !== "user_id" && guildTable.includes(k));
    out.push(db.prepare(`INSERT INTO guild_members (user_id, ${keys.map((k) => `"${k}"`).join(", ")}) SELECT ?${keys.map(() => ", ?").join("")} WHERE EXISTS (SELECT 1 FROM guilds WHERE id = ?)`).bind(uid, ...keys.map((k) => d.guild![k]), d.guild.guild_id));
  }
  // คอลัมน์ที่ก้อนไม่มี (เพิ่มทีหลัง) = ค่าเริ่มต้น ไม่ใช่ค่าของตัวละครก่อนหน้า
  const cols = Object.keys(defaults).filter((c) => !ACCOUNT_COLS.has(c));
  const sets = cols.map((c, i) => `"${c}" = ?${i + 1}`).join(", ");
  const vals = cols.map((c) => (c in d.char ? d.char[c] : defaults[c]));
  out.push(db.prepare(`UPDATE characters SET ${sets}, updated_at = ?${cols.length + 1} WHERE user_id = ?${cols.length + 2}`).bind(...vals, now, uid));
  for (const i of d.inv) out.push(db.prepare("INSERT INTO inventory (user_id, item, count) VALUES (?, ?, ?) ON CONFLICT (user_id, item) DO UPDATE SET count = excluded.count").bind(uid, i.item, i.count));
  for (const s of d.skills) out.push(db.prepare("INSERT INTO character_skills (user_id, skill_id, level) VALUES (?, ?, ?) ON CONFLICT (user_id, skill_id) DO UPDATE SET level = excluded.level").bind(uid, s.skill_id, s.level));
  for (const r of d.insts) {
    const keys = Object.keys(r).filter((k) => k !== "owner_id");
    out.push(db.prepare(`INSERT OR REPLACE INTO item_instances (owner_id, ${keys.map((k) => `"${k}"`).join(", ")}) VALUES (?${keys.map(() => ", ?").join("")})`).bind(uid, ...keys.map((k) => r[k])));
  }
  return out;
}
const setActive = (db: CDb, uid: string, active: number): PStmt =>
  db.prepare("INSERT INTO account_slots (user_id, active) VALUES (?1, ?2) ON CONFLICT (user_id) DO UPDATE SET active = excluded.active").bind(uid, active);

// ---------- สร้าง ----------
function starterChar(defaults: Record<string, unknown>, a: { name: string; look: Look; now: number }): Row {
  const sp = newCharSpawn();
  const c: Row = { ...defaults };
  Object.assign(c, { name: a.name, level: 1, exp: 0, map: NEW_CHAR_MAP, x: sp.x, y: sp.y, gender: a.look.gender, hair: a.look.hair, eyes: a.look.eyes,
    str: STAT_START, agi: STAT_START, vit: STAT_START, int: STAT_START, dex: STAT_START, luk: STAT_START, stat_points: 0, created_at: a.now, updated_at: a.now });
  for (const k of ACCOUNT_COLS) delete c[k];
  return c;
}

export async function createChar(db: CDb, uid: string, slot: unknown, nameRaw: unknown, lookRaw: unknown, now: number, opts: { femaleOk: boolean }): Promise<Result<{ name: string; look: Look; activated: boolean }>> {
  const name = String(nameRaw ?? "").trim();
  if (!NAME_RE.test(name)) return fail("ชื่อต้องยาว 2–16 ตัว ใช้ได้เฉพาะตัวอักษร ตัวเลข และ _");
  if (isBadName(name)) return fail(BAD_NAME_TEXT);
  if (gmNameReserved(name, uid)) return fail(GM_NAME_RESERVED_TEXT);
  const look = parseLook(lookRaw);
  if (!look) return fail("ข้อมูลรูปลักษณ์ไม่ถูกต้อง");
  if (look.gender === "female" && !opts.femaleOk) return fail("ตอนนี้สร้างได้เฉพาะตัวละครชาย");
  const sl = slot === undefined || slot === null ? 1 : slot;
  if (!validSlot(sl)) return fail("ช่องตัวละครไม่ถูกต้อง");
  const view = await listSlots(db, uid);
  const info = view.slots.find((s) => s.slot === sl)!;
  if (info.state === "locked") return fail("ช่องนี้ยังล็อกอยู่ ปลดล็อกก่อน", 403);
  if (info.state === "filled") return fail("ช่องนี้มีตัวละครแล้ว", 409);
  if (await nameTaken(db, name)) return fail("ชื่อนี้มีคนใช้แล้ว", 409);
  const defaults = await columnDefaults(db);
  const hasLive = view.active > 0;
  if (!hasLive) {   // บัญชีใหม่: ตัวแรกเป็นตัวที่เล่นอยู่เลย
    if (sl !== 1 && !view.ready) return fail("ระบบหลายตัวละครยังไม่เปิดใช้งาน", 503);
    const c = starterChar(defaults, { name, look, now });
    c.updated_at = now;   // ตัวที่เล่นอยู่ = แถว characters (updated_at NOT NULL)
    const cols = Object.keys(c);
    const stmts: PStmt[] = [db.prepare(`INSERT INTO characters (user_id, ${cols.map((k) => `"${k}"`).join(", ")}) VALUES (?${cols.map(() => ", ?").join("")})`).bind(uid, ...cols.map((k) => c[k]))];
    if (view.ready) stmts.push(setActive(db, uid, sl));
    try { await db.batch(stmts); } catch (e) { return mapInsertError(e); }
    return { ok: true, name, look, activated: true };
  }
  if (!view.ready) return fail("ระบบหลายตัวละครยังไม่เปิดใช้งาน", 503);
  const c = starterChar(defaults, { name, look, now });
  try { await db.batch([vaultRow(db, uid, sl, { v: 1, char: c, inv: [], skills: [], insts: [] }, now)]); } catch (e) { return mapInsertError(e); }
  return { ok: true, name, look, activated: false };
}
function mapInsertError(e: unknown): { ok: false; error: string; status: number } {
  const m = String(e);
  if (/name/i.test(m) && /unique/i.test(m)) return fail("ชื่อนี้มีคนใช้แล้ว", 409);
  if (/user_id|PRIMARY/i.test(m)) return fail("ช่องนี้มีตัวละครแล้ว", 409);
  throw e;
}

/** คอลัมน์ของ guild_members (ไม่มีตารางกิลด์ = null = ไม่แตะ) */
async function guildCols(db: CDb): Promise<string[] | null> {
  const gcols = (await tryAll<{ name: string }>(db, "PRAGMA table_info(guild_members)")) ?? [];
  return gcols.length ? gcols.map((c) => c.name) : null;
}
/** ตัวละครในช่องนี้เป็นหัวกิลด์ (กิลด์ยังอยู่และ guilds.leader = บัญชีนี้) — ลบไม่ได้จนกว่าจะโอนหัวกิลด์/ยุบกิลด์
 *  เดิมลบได้ → กิลด์ไม่มีหัวกิลด์ (guilds.leader ชี้บัญชีที่ไม่มีแถวสมาชิก · บั๊ก 2026-11-05 GuildA/GuildB/GuildC) */
async function leadsGuild(db: CDb, uid: string, live: boolean, slot: number): Promise<string | null> {
  const g = live
    ? await tryFirst<{ guild_id: string; role: string }>(db, "SELECT guild_id, role FROM guild_members WHERE user_id = ?", uid)
    : await tryFirst<{ guild_id: string; role: string }>(db, "SELECT json_extract(data, '$.guild.guild_id') AS guild_id, json_extract(data, '$.guild.role') AS role FROM char_vault WHERE user_id = ? AND slot = ?", uid, slot);
  if (!g || g.role !== "leader" || typeof g.guild_id !== "string") return null;
  const row = await tryFirst<{ name: string }>(db, "SELECT name FROM guilds WHERE id = ? AND leader = ?", g.guild_id, uid);
  return row ? String(row.name) : null;
}

// ---------- สลับ ----------
export async function selectSlot(db: CDb, uid: string, slot: unknown, now: number): Promise<Result<{ active: number; guilds?: string[] }>> {
  if (!validSlot(slot)) return fail("ช่องตัวละครไม่ถูกต้อง");
  const view = await listSlots(db, uid);
  if (!view.ready) return slot === view.active ? { ok: true, active: view.active } : fail("ระบบหลายตัวละครยังไม่เปิดใช้งาน", 503);
  if (slot === view.active) return { ok: true, active: slot };
  const target = await tryFirst<{ data: string }>(db, "SELECT data FROM char_vault WHERE user_id = ? AND slot = ?", uid, slot);
  if (!target) return fail("ช่องนี้ไม่มีตัวละคร", 404);
  const want = view.slots.find((s) => s.slot === slot);
  if (want?.clash) return fail(`ชื่อ "${want.name}" ซ้ำกับตัวละครของผู้เล่นอื่น กรุณากด "เปลี่ยนชื่อ" ก่อน (เปลี่ยนชื่อตัวนี้ฟรี)`, 409);
  const live = (await tryFirst<Row>(db, "SELECT * FROM characters WHERE user_id = ?", uid)) ?? null;
  let d: Dump;
  try { d = JSON.parse(target.data) as Dump; } catch { return fail("ข้อมูลตัวละครเสีย กรุณาติดต่อทีมงาน", 500); }
  const defaults = await columnDefaults(db);
  const guildTable = await guildCols(db);
  const stmts: PStmt[] = [db.prepare("DELETE FROM char_vault WHERE user_id = ? AND slot = ?").bind(uid, slot)];
  const old = live ? await dumpLive(db, uid, live) : null;
  if (live && old) stmts.unshift(vaultRow(db, uid, view.active, old, now));   // เก็บตัวที่เล่นอยู่เข้าตู้ก่อน (ชื่อต่างกับตัวที่เลือกเสมอ)
  stmts.push(...installStatements(db, uid, d, defaults, now, guildTable), setActive(db, uid, slot));
  // ลำดับ: เก็บเก่าเข้าตู้ → ลบแถวตู้ของตัวที่เลือก → ติดตั้งตัวที่เลือก → ตั้งช่องที่เล่น
  try { await db.batch(stmts); } catch (e) { return fail(`สลับตัวละครไม่สำเร็จ: ${String(e).slice(0, 120)}`, 500); }
  const guilds = [old?.guild?.guild_id, d.guild?.guild_id].filter((x): x is string => typeof x === "string");
  return { ok: true, active: slot, guilds };   // guilds = กิลด์ที่สมาชิกเปลี่ยน (ให้ ChatHub โหลดแคชใหม่)
}

// ---------- ลบ ----------
export async function deleteSlot(db: CDb, uid: string, slot: unknown, now: number): Promise<Result<{ active: number; guilds?: string[] }>> {
  if (!validSlot(slot)) return fail("ช่องตัวละครไม่ถูกต้อง");
  const view = await listSlots(db, uid);
  const info = view.slots.find((s) => s.slot === slot)!;
  if (info.state !== "filled") return fail("ช่องนี้ไม่มีตัวละคร", 404);
  if (view.deleteReadyAt && now < view.deleteReadyAt) return fail(`ลบตัวละครได้ทุก 3 ชม. ลบได้อีกครั้งใน ${cooldownText(view.deleteReadyAt - now)}`, 429);   // คูลดาวน์ต่อบัญชี (ผู้ใช้สั่ง 2026-11-01)
  const lead = await leadsGuild(db, uid, slot === view.active, slot);
  if (lead) return fail(`ตัวละครนี้เป็นหัวกิลด์ "${lead}" กรุณาโอนหัวกิลด์หรือยุบกิลด์ก่อนลบตัวละคร`, 409);
  const mark = view.ready && (await tryFirst(db, "SELECT deleted_at FROM account_slots LIMIT 1")) !== undefined ? [markDeleted(db, uid, now)] : [];   // คอลัมน์ยังไม่มี = ไม่บันทึก (ไม่ทำให้ลบพัง)
  if (slot !== view.active) {
    try { await db.batch([db.prepare("DELETE FROM char_vault WHERE user_id = ? AND slot = ?").bind(uid, slot), ...mark]); } catch { return fail("ลบไม่สำเร็จ", 500); }
    return { ok: true, active: view.active };
  }
  // ลบตัวที่กำลังเล่น: มีตัวอื่นในตู้ = ใส่ตัวที่ช่องน้อยสุดแทน (ไม่ลบแถว characters เพื่อไม่ให้เพื่อนหาย) · ไม่มี = ลบทั้งหมด
  const next = view.ready ? view.slots.find((s) => s.state === "filled" && s.slot !== slot) : undefined;
  if (next) {
    const target = await tryFirst<{ data: string }>(db, "SELECT data FROM char_vault WHERE user_id = ? AND slot = ?", uid, next.slot);
    if (!target) return fail("ลบไม่สำเร็จ", 500);
    let d: Dump;
    try { d = JSON.parse(target.data) as Dump; } catch { return fail("ข้อมูลตัวละครเสีย กรุณาติดต่อทีมงาน", 500); }
    const defaults = await columnDefaults(db);
    // ต้องส่ง guildTable: ล้างสมาชิกภาพของตัวที่ลบ + คืนกิลด์ของตัวที่ขึ้นมาแทน (เดิมไม่ส่ง → ตัวที่ขึ้นมาแทนเสียกิลด์ของตัวเอง/รับกิลด์ของตัวที่ลบ · หัวกิลด์ GuildA หลุดกิลด์ 2026-11-05)
    const guildTable = await guildCols(db);
    const gone = guildTable ? await tryFirst<{ guild_id: string }>(db, "SELECT guild_id FROM guild_members WHERE user_id = ?", uid) : undefined;
    try { await db.batch([db.prepare("DELETE FROM char_vault WHERE user_id = ? AND slot = ?").bind(uid, next.slot), ...installStatements(db, uid, d, defaults, now, guildTable), setActive(db, uid, next.slot), ...mark]); } catch (e) { return fail(`ลบไม่สำเร็จ: ${String(e).slice(0, 120)}`, 500); }
    const guilds = [gone?.guild_id, d.guild?.guild_id].filter((x): x is string => typeof x === "string");
    return { ok: true, active: next.slot, guilds };
  }
  const guildTable = await guildCols(db);
  const gone = guildTable ? await tryFirst<{ guild_id: string }>(db, "SELECT guild_id FROM guild_members WHERE user_id = ?", uid) : undefined;
  try {
    await db.batch([
      db.prepare("DELETE FROM inventory WHERE user_id = ?").bind(uid),
      db.prepare("DELETE FROM item_instances WHERE owner_id = ?").bind(uid),
      db.prepare("DELETE FROM character_skills WHERE user_id = ?").bind(uid),
      // VPS ปิด foreign_keys (CASCADE ไม่ทำงาน): ลบสมาชิกภาพเอง ไม่งั้นตัวใหม่ของบัญชีนี้ได้กิลด์ของตัวที่ลบไปติดมา
      ...(guildTable ? [db.prepare("DELETE FROM guild_members WHERE user_id = ?").bind(uid)] : []),
      db.prepare("DELETE FROM characters WHERE user_id = ?").bind(uid),
      ...mark,
    ]);
  } catch { return fail("ลบไม่สำเร็จ", 500); }
  return { ok: true, active: 0, guilds: gone?.guild_id ? [gone.guild_id] : [] };
}

// ---------- เปลี่ยนชื่อ ----------
export async function renameSlot(db: CDb, uid: string, slot: unknown, nameRaw: unknown, now = Date.now()): Promise<Result<{ name: string; gold: number }>> {
  const name = String(nameRaw ?? "").trim();
  if (!NAME_RE.test(name)) return fail("ชื่อต้องยาว 2–16 ตัว ใช้ได้เฉพาะตัวอักษร ตัวเลข และ _");
  if (isBadName(name)) return fail(BAD_NAME_TEXT);
  if (gmNameReserved(name, uid)) return fail(GM_NAME_RESERVED_TEXT);
  if (!validSlot(slot)) return fail("ช่องตัวละครไม่ถูกต้อง");
  const view = await listSlots(db, uid);
  const info = view.slots.find((s) => s.slot === slot)!;
  if (info.state !== "filled") return fail("ช่องนี้ไม่มีตัวละคร", 404);
  if (info.name === name) return { ok: true, name, gold: view.gold };   // ชื่อเดิมเป๊ะ = ไม่ทำอะไร ไม่เสียทอง
  if (view.active === 0) return fail("ต้องมีตัวละครก่อน", 400);
  const cost = info.clash ? 0 : CHAR_RENAME_COST;   // ชื่อชนจากบั๊กเก่า = เปลี่ยนฟรี
  if (view.gold < cost) return fail(`ทองไม่พอ (เปลี่ยนชื่อ ${CHAR_RENAME_COST} ทอง · ขาดอีก ${(CHAR_RENAME_COST - view.gold).toLocaleString("en-US")} ทอง)`, 400);
  const live = slot === view.active;
  if (await nameTaken(db, name, { uid, live, slot })) return fail("ชื่อนี้มีคนใช้แล้ว", 409);
  // หักทอง + เปลี่ยนชื่อ ใน transaction เดียว (ชื่อชน = ย้อนทั้งหมด ไม่เสียทอง) · เปลี่ยนชื่อเฉพาะเมื่อหักทองสำเร็จ (changes() > 0)
  try {
    await db.batch([
      db.prepare("UPDATE characters SET gold = gold - ?1 WHERE user_id = ?2 AND gold >= ?1").bind(cost, uid),
      live
        ? db.prepare("UPDATE characters SET name = ? WHERE user_id = ? AND changes() > 0").bind(name, uid)
        : db.prepare("UPDATE char_vault SET name = ?1, data = json_set(data, '$.char.name', ?1) WHERE user_id = ?2 AND slot = ?3 AND changes() > 0").bind(name, uid, slot),
    ]);
  } catch (e) { if (/unique/i.test(String(e))) return fail("ชื่อนี้มีคนใช้แล้ว", 409); return fail("เปลี่ยนชื่อไม่สำเร็จ", 500); }
  const after = await listSlots(db, uid);
  if (after.slots.find((s) => s.slot === slot)?.name !== name) return fail("ทองไม่พอ", 400);   // หักทองไม่ติด = ไม่เปลี่ยนชื่อ
  if (cost > 0) try { await db.batch([db.prepare("INSERT INTO premium_purchases (user_id, product, gold, created_at) VALUES (?, ?, ?, ?)").bind(uid, `char_rename_${slot}`, cost, now)]); } catch { /* บันทึกประวัติไม่ได้ ไม่กระทบการเปลี่ยนชื่อ */ }
  return { ok: true, name, gold: after.gold };
}

// ---------- เปลี่ยนชื่อตัวละครที่เล่นอยู่ (บัตรเปลี่ยนชื่อ · ไม่หักทอง) ----------
export async function renameLive(db: CDb, uid: string, curName: string, nameRaw: unknown): Promise<Result<{ name: string }>> {
  const name = String(nameRaw ?? "").trim();
  if (!NAME_RE.test(name)) return fail("ชื่อต้องยาว 2–16 ตัว ใช้ได้เฉพาะตัวอักษร ตัวเลข และ _");
  if (isBadName(name)) return fail(BAD_NAME_TEXT);
  if (gmNameReserved(name, uid)) return fail(GM_NAME_RESERVED_TEXT);
  if (name === curName) return fail("เป็นชื่อเดิมอยู่แล้ว");
  if (await nameTaken(db, name, { uid, live: true, slot: 0 })) return fail("ชื่อนี้มีคนใช้แล้ว", 409);
  try {
    const r = await db.batch([db.prepare("UPDATE characters SET name = ?1 WHERE user_id = ?2 AND LOWER(name) = LOWER(?3)").bind(name, uid, curName)]);
    if ((r[0]?.meta?.changes ?? 0) < 1) return fail("เปลี่ยนชื่อไม่สำเร็จ ลองใหม่อีกครั้ง", 409);
  } catch (e) { if (/unique/i.test(String(e))) return fail("ชื่อนี้มีคนใช้แล้ว", 409); return fail("เปลี่ยนชื่อไม่สำเร็จ", 500); }
  return { ok: true, name };
}

// ---------- ปลดล็อกช่อง (ทอง) ----------
export async function unlockSlot(db: CDb, uid: string, slot: unknown, now: number): Promise<Result<{ unlocked: number; gold: number }>> {
  if (!validSlot(slot)) return fail("ช่องตัวละครไม่ถูกต้อง");
  const view = await listSlots(db, uid);
  if (!view.ready) return fail("ระบบหลายตัวละครยังไม่เปิดใช้งาน", 503);
  if (view.active === 0) return fail("ต้องมีตัวละครก่อนจึงปลดล็อกช่องได้", 400);
  const dec = unlockDecision(view.unlocked, slot, view.gold);
  if (!dec.ok) return fail(dec.reason ?? "ปลดล็อกไม่ได้", 400);
  try {
    await db.batch([
      db.prepare("UPDATE characters SET gold = gold - ?1 WHERE user_id = ?2 AND gold >= ?1").bind(dec.price, uid),
      db.prepare("INSERT INTO account_slots (user_id, active, unlocked) SELECT ?1, ?2, ?3 WHERE changes() > 0 ON CONFLICT (user_id) DO UPDATE SET unlocked = excluded.unlocked").bind(uid, view.active, slot),
      db.prepare("INSERT INTO premium_purchases (user_id, product, gold, created_at) SELECT ?1, ?2, ?3, ?4 WHERE EXISTS (SELECT 1 FROM account_slots WHERE user_id = ?1 AND unlocked = ?5)").bind(uid, `char_slot_${slot}`, dec.price, now, slot),
    ]);
  } catch (e) { return fail(`ปลดล็อกไม่สำเร็จ: ${String(e).slice(0, 100)}`, 500); }
  const after = await listSlots(db, uid);
  if (after.unlocked < slot) return fail("ทองไม่พอ", 400);   // UPDATE ไม่ติด (ทองถูกใช้ไปก่อน) = ไม่ปลดล็อก ไม่หักทอง
  return { ok: true, unlocked: after.unlocked, gold: after.gold };
}
