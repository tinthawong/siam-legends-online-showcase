import { equippedTitle, parseAch } from "../../../shared/achievements";
// รายละเอียดโปรไฟล์ผู้เล่น (หน้าโปรไฟล์ใหม่): ค่าพลัง · อุปกรณ์ที่สวม · สกิล · สัตว์เลี้ยง · สถิติ · ตำแหน่งกิลด์ ฯลฯ
// อ่านอย่างเดียวจาก D1 (ตารางที่ยังไม่มี/ข้อมูลเสีย = ข้ามส่วนนั้น ไม่ทำให้ทั้งโปรไฟล์พัง) · ProfileEngine เรียกตอนตอบ profile_get
import { EQUIP, SLOTS, gearOf, type Equipped, type SlotKey } from "../../../shared/equipment";
import { physAtkOf, derive, STAT_KEYS, type Stats } from "../../../shared/game";
import { ITEMS } from "../../../shared/items";
import { QUALITY_NAMES } from "../../../shared/gearRoll";
import { rollLineText } from "../../../shared/gearText";
import { LEARNABLE } from "../../../shared/skillData";
import { GUILD_RANK_NAME, rankOf } from "../../../shared/guild2";
import PETS from "../../../shared/data/pets.json";
import { WEAPON_SKINS, WINGS, wingByKind } from "../../../shared/mallConfig";
import type { Profile2, ProfileEquipSlot } from "../../../shared/protocol";
import { enhOf, instsOfRows, loadGear, probeRolls, rollsOf, type D1Like, type ItemInst } from "../gearStore";
import { parseEquip } from "./profileRank";

interface DetailRow {
  rid: number; str: number; agi: number; vit: number; int: number; dex: number; luk: number;
  level: number; updated_at: number; created_at?: number; quests: string | null; pet: string | null; pet_name: string | null; equip: string | null; class?: string | null;
}
const num = (v: unknown, d = 0): number => (typeof v === "number" && Number.isFinite(v) ? v : d);
/** ค่าของชิ้นเดียว (รวมค่าสุ่ม + ตีบวก · ไม่รวมโบนัสเซ็ต) ไว้เทียบในหน้าโปรไฟล์ · เฉพาะค่าที่ไม่เป็น 0 */
function slotStats(slot: SlotKey, item: string, enh: number, roll: unknown): Record<string, number> {
  const g = gearOf({ [slot]: item } as Equipped, { [slot]: enh }, EQUIP, false, (roll ? { [slot]: roll } : {}) as never);
  const out: Record<string, number> = { ATK: g.atk, MATK: g.matk, DEF: g.rawDef ?? 0, MDEF: g.rawMdef ?? 0, HP: g.maxHp, SP: g.maxSp, FLEE: g.flee, HIT: g.hit ?? 0, CRIT: g.crit ?? 0 };
  for (const k of STAT_KEYS) out[k.toUpperCase()] = g.bonus[k] ?? 0;
  for (const k of Object.keys(out)) if (!out[k]) delete out[k];
  return out;
}
const safe = async <T>(f: () => Promise<T>): Promise<T | null> => { try { return await f(); } catch { return null; } };

/** บรรทัดค่าของอุปกรณ์ 1 ชิ้น (ค่าฐานจากตารางอุปกรณ์ + บรรทัดสุ่ม) */
function linesOf(item: string, roll: { x: { k: never; v: number }[] } | null | undefined): string[] {
  const d = EQUIP[item]; const out: string[] = [];
  if (d) {
    if (d.atk) out.push(`ATK +${d.atk}`);
    if (d.matk) out.push(`MATK +${d.matk}`);
    if (d.def) out.push(`DEF +${d.def}`);
    if (d.mdef) out.push(`MDEF +${d.mdef}`);
    if (d.maxHp) out.push(`MAX HP +${d.maxHp}`);
    if (d.maxSp) out.push(`MAX SP +${d.maxSp}`);
    if (d.flee) out.push(`FLEE +${d.flee}`);
    for (const k of STAT_KEYS) if (d.bonus?.[k]) out.push(`${k.toUpperCase()} +${d.bonus[k]}`);
  }
  for (const l of roll?.x ?? []) out.push(rollLineText(l));
  return out;
}

/** ประกอบอุปกรณ์ที่สวม + ค่ารอง (derive) ของผู้เล่น — ใช้ร่วมกันระหว่างหน้าโปรไฟล์กับอันดับพลังรบ */
async function gearDerive(db: D1Like, uid: string, level: number, row: DetailRow | null, pre?: { gearV: number; insts: ItemInst[] }) {
  const base: Stats = { str: num(row?.str, 5), agi: num(row?.agi, 5), vit: num(row?.vit, 5), int: num(row?.int, 5), dex: num(row?.dex, 5), luk: num(row?.luk, 5) };
  // อุปกรณ์ที่สวมอยู่: ตาราง item_instances (gear_v = 1) · ข้อมูลเดิม (ยังไม่แปลง) อ่านจาก characters.equip
  const g = pre ?? (await safe(() => loadGear(db, uid)));
  const eq: Equipped = {}; const enhBy: Partial<Record<SlotKey, number>> = {};
  const worn = (g?.insts ?? []).filter((i) => i.slot !== null);
  let rolls: ReturnType<typeof rollsOf> = {}; let enhLv = {};
  if (g && g.gearV >= 1) { for (const i of worn) eq[i.slot as SlotKey] = i.item; rolls = rollsOf(worn); enhLv = enhOf(worn); for (const i of worn) enhBy[i.slot as SlotKey] = i.enhance; }
  else if (row?.equip) { try { const o = JSON.parse(row.equip) as Record<string, unknown>; for (const [k, v] of Object.entries(o)) { const id = typeof v === "string" ? v : (v as { item?: string } | null)?.item; if (id && SLOTS.some((s) => s.key === k)) eq[k as SlotKey] = id; } } catch { /* ข้อมูลเสีย = ไม่มีอุปกรณ์ */ } }
  const gear = gearOf(eq, enhLv, undefined, undefined, rolls);
  const d = derive(level, base, gear);
  const atkMain = physAtkOf(row?.class, d);   // มือปืน: max(พลังยิง, ATK)
  const power = Math.round(atkMain + (d.matkMin + d.matkMax) / 2 + Math.floor(d.maxHp / 10) + d.defBonus);
  let live = 0; try { live = Math.floor(Number((JSON.parse(row?.quests ?? "{}") as { pw?: unknown }).pw)) || 0; } catch { /* ไม่มี */ }
  if (live > 0 && live < 1e9) return { base, eq, enhBy, worn, gear, d, power: live };   // ค่าจริงที่ห้องเกมคิดไว้ (รวมการ์ด/สมุด/ปีก/ยันต์) · ยังไม่เคยเข้าเกมหลังอัปเดต = คิดจากอุปกรณ์เหมือนเดิม
  return { base, eq, enhBy, worn, gear, d, power };
}

/** ค่าพลังรบของผู้เล่นคนเดียว (อันดับพลังรบ) · อ่านค่าพลังฐานจาก characters ก่อน · ล้ม = null */
export async function loadPower(db: D1Like, uid: string, level: number): Promise<number | null> {
  try {
    const row = await db.prepare(`SELECT rowid AS rid, str, agi, vit, "int", dex, luk, level, updated_at, quests, pet, pet_name, equip, "class" FROM characters WHERE user_id = ?`).bind(uid).first<DetailRow>();
    return (await gearDerive(db, uid, level, row ?? null)).power;
  } catch { return null; }
}

/** ค่าพลังรบของผู้เล่นหลายคนพร้อมกัน (อันดับพลังรบ) — อ่านเป็นก้อนละ 50 คน (2 คำสั่งต่อก้อน) ไม่ยิง D1 ทีละคน · คนที่อ่านไม่ได้ = ไม่มีในผลลัพธ์ */
export async function loadPowers(db: D1Like, who: { id: string; level: number }[]): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  const rollsOn = await probeRolls(db as never).catch(() => false);
  for (let i = 0; i < who.length; i += 50) {
    const chunk = who.slice(i, i + 50), ph = chunk.map(() => "?").join(",");
    try {
      const rows = (await db.prepare(`SELECT user_id AS uid, rowid AS rid, str, agi, vit, "int", dex, luk, level, updated_at, quests, pet, pet_name, equip, "class", gear_v FROM characters WHERE user_id IN (${ph})`).bind(...chunk.map((c) => c.id)).all<DetailRow & { uid: string; gear_v: number }>()).results;
      const items = (await db.prepare(`SELECT owner_id AS owner, id, item, enhance, slot, element${rollsOn ? ", roll" : ""} FROM item_instances WHERE owner_id IN (${ph}) AND slot IS NOT NULL`).bind(...chunk.map((c) => c.id)).all<{ owner: string; id: string; item: string; enhance: number; slot: string | null; element: string | null; roll?: string | null }>()).results;
      const byOwner = new Map<string, typeof items>();
      for (const it of items) { const l = byOwner.get(it.owner); if (l) l.push(it); else byOwner.set(it.owner, [it]); }
      for (const r of rows) {
        const lv = chunk.find((c) => c.id === r.uid)?.level ?? r.level;
        try { out.set(r.uid, (await gearDerive(db, r.uid, lv, r, { gearV: r.gear_v ?? 0, insts: instsOfRows(byOwner.get(r.uid) ?? [], rollsOn) })).power); } catch { /* ข้ามคนนี้ */ }
      }
    } catch { /* ก้อนนี้อ่านไม่ได้ = ข้าม (พลังรบของคนในก้อนว่าง) */ }
  }
  return out;
}

/** อ่านโปรไฟล์ละเอียดของผู้เล่น (uid = บัญชี) · level จากแถวตัวละครที่ ProfileEngine อ่านไว้แล้ว */
export async function loadProfile2(db: D1Like, uid: string, level: number, cls: string | null, mapName: string | null): Promise<Profile2> {
  const row = await safe(() => db.prepare(`SELECT rowid AS rid, str, agi, vit, "int", dex, luk, level, updated_at, created_at, quests, pet, pet_name, equip, "class" FROM characters WHERE user_id = ?`).bind(uid).first<DetailRow>());
  const { base, eq, enhBy, worn, gear, d, power } = await gearDerive(db, uid, level, row);
  const bonus = STAT_KEYS.map((k) => gear.bonus[k] ?? 0);
  void parseEquip;
  const equip: ProfileEquipSlot[] = SLOTS.map((s) => {
    const item = eq[s.key] ?? null; const inst = worn.find((i) => i.slot === s.key);
    if (!item) return { slot: s.key, slotName: s.name, item: null };
    const q = inst?.roll?.q ?? 0;
    return { slot: s.key, slotName: s.name, item, name: ITEMS[item]?.name ?? item, enhance: enhBy[s.key] ?? 0, q, qName: QUALITY_NAMES[Math.min(QUALITY_NAMES.length - 1, q)] ?? "", element: inst?.element ?? null, lines: linesOf(item, inst?.roll as never), st: slotStats(s.key, item, enhBy[s.key] ?? 0, inst?.roll), ...(inst?.roll ? { roll: inst.roll as never } : {}) };
  });

  // สกิลที่เรียน
  const sk = await safe(() => db.prepare("SELECT skill_id, level FROM character_skills WHERE user_id = ?").bind(uid).all<{ skill_id: string; level: number }>());
  const skills: Profile2["skills"] = [];
  for (const r of sk?.results ?? []) { const def = LEARNABLE.find((x) => x.id === r.skill_id); if (def && r.level > 0) skills.push({ id: def.id, name: def.name, kind: def.kind, lv: Math.min(r.level, def.maxLevel), max: def.maxLevel }); }
  skills.sort((a, b) => a.kind.localeCompare(b.kind) || b.lv - a.lv);

  // สัตว์เลี้ยง: ระบบเต็ม (pet_roster ตัวที่ออกอยู่) · ไม่มี = ข้อมูลเดิม (characters.pet)
  let pet: Profile2["pet"] = null;
  const owner = `${uid}#${Number((row as { created_at?: number } | null)?.created_at) || 0}`;   // ของจากร้านทอง/สัตว์เลี้ยงผูกตัวละคร (mallStore.charOwner · 2026-10-21)
  const pr = await safe(() => db.prepare("SELECT kind, name, level FROM pet_roster WHERE user_id = ? AND is_out = 1").bind(owner).first<{ kind: string; name: string; level: number }>());
  const petName = (kind: string) => (PETS as { id: string; name: string }[]).find((p) => p.id === kind)?.name ?? kind;
  if (pr) pet = { kind: pr.kind, name: pr.name || petName(pr.kind), type: petName(pr.kind), level: pr.level };
  else if (row?.pet) pet = { kind: row.pet, name: row.pet_name || petName(row.pet), type: petName(row.pet), level: 0 };

  // สถิติ
  let quests = 0; try { const q = JSON.parse(row?.quests ?? "{}") as { done?: unknown[] }; quests = Array.isArray(q.done) ? q.done.length : 0; } catch { /* ว่าง */ }
  const pvp = await safe(() => db.prepare("SELECT rating, wins, losses FROM pvp_stats WHERE user_id = ?").bind(uid).first<{ rating: number; wins: number; losses: number }>());
  const gm = await safe(() => db.prepare("SELECT m.role AS role, m.elder AS elder FROM guild_members m WHERE m.user_id = ?").bind(uid).first<{ role: "leader" | "officer" | "member"; elder: number }>());
  // ชุดแฟชั่น: ปีก/สกินอาวุธที่สวมอยู่ (ซื้อไว้ใน mall_log · เลือกไว้ใน quests.wingSel/wskinSel · ไม่เลือก = ชิ้นแรกที่ซื้อ เหมือน MapRoom)
  const ml = await safe(() => db.prepare("SELECT product, SUM(qty) AS n FROM mall_log WHERE user_id = ? GROUP BY product").bind(owner).all<{ product: string; n: number }>());
  const bought = new Set((ml?.results ?? []).filter((r) => r.n > 0).map((r) => r.product));
  let sel: { wingSel?: string; wskinSel?: string } = {}; try { sel = JSON.parse(row?.quests ?? "{}") ?? {}; } catch { /* ว่าง */ }
  const pickOf = <T extends { kind: string; product: string; name: string }>(list: readonly T[], s: string | undefined) => { const own = list.filter((w) => bought.has(w.product)); return s === "off" ? undefined : own.find((w) => w.kind === s) ?? own[0]; };
  // ปีกที่ความเป็นเจ้าของ = มีไอเทมในกระเป๋า ไม่อยู่ใน mall_log (Siam Pass 6 สี · บอสโลก · ฮาโลวีน · ผู้ใช้สั่ง 2026-11-03): แบบที่เลือกไว้ + ไอเทมยังอยู่ = แสดง (ลำดับเดียวกับ MapRoom.mallWelcome)
  const ownW = WINGS.filter((w) => bought.has(w.product)), selW = sel.wingSel && sel.wingSel !== "off" && !ownW.some((w) => w.kind === sel.wingSel) ? wingByKind(sel.wingSel) : undefined;
  const bagW = selW ? await safe(() => db.prepare("SELECT SUM(count) AS n FROM inventory WHERE user_id = ? AND item IN (?, ?)").bind(uid, selW.item, `${selW.item}_cb`).first<{ n: number | null }>()) : null;
  const wing = sel.wingSel === "off" ? undefined : ownW.find((w) => w.kind === sel.wingSel) ?? (selW && num(bagW?.n) > 0 ? selW : undefined) ?? ownW[0], wskin = pickOf(WEAPON_SKINS, sel.wskinSel);
  void cls;
  return {
    title: (() => { try { return equippedTitle(parseAch((JSON.parse(row?.quests ?? "{}") as { ach?: unknown }).ach)) ?? null; } catch { return null; } })(),   // ฉายาที่ใส่ (โปรไฟล์แสดงป้ายฉายา)
    createdAt: num(row?.created_at), wing: wing ? { kind: wing.kind, name: wing.name } : null, wskin: wskin ? { kind: wskin.kind, name: wskin.name } : null,
    id: num(row?.rid), power, map: mapName, lastSeen: num(row?.updated_at),
    guildRank: gm ? GUILD_RANK_NAME[rankOf(gm.role, gm.elder === 1)] : null,
    stats: { base: STAT_KEYS.map((k) => base[k]), bonus },
    hp: d.maxHp, sp: d.maxSp, atk: physAtkOf(cls, d), matk: [d.matkMin, d.matkMax],
    equip, skills, pet, quests, pvp: pvp ? { rating: pvp.rating, wins: pvp.wins, losses: pvp.losses } : null,
  };
}
