import { DROP_BOOST, EXP_BOOST } from "../../shared/eventConfig";
import { banText } from "../../shared/bans";
import { convertTierStones } from "./stoneConvert";
import RELEASE from "../../shared/data/release.json";
import { MapRoom } from "./MapRoom";
import { ChatHub } from "./ChatHub";
import { handleAvatar } from "./avatar";
import { NAME_RE } from "../../shared/constants";
import { gmNameReserved, GM_NAME_RESERVED_TEXT } from "./gmUsers";
import { BAD_NAME_TEXT, isBadName } from "./badWords";
import { MAX_LEVEL, STAT_START, normalizeStatsForRule } from "../../shared/game";
import { rebirthStatBonus, rebirthStatBonusPrev } from "../../shared/rebirthConfig";
import { DEFAULT_MAP, MAPS, NEW_CHAR_MAP, getMap, newCharSpawn } from "../../shared/map";
import { TOWER_ID } from "../../shared/tower";
import { WB_CHANNEL, WB_RETURN_MAP, isWbMap, wbOpen, wbWindow } from "../../shared/worldBoss";
import { PK_MIN_LEVEL, isPkChannel } from "../../shared/channelConfig";
import { DUNGEON_DEFS, isDungeonMap } from "../../shared/dungeon";
import { isDuelMap } from "../../shared/duelRanked";
import { isGsMap } from "../../shared/guildSiege";
import { normChannel, roomName } from "../../shared/channelConfig";
import type { JoinCharacter } from "../../shared/protocol";
import { CLASS_FEMALE_CREATE_ENABLED, isClassId } from "../../shared/classConfig";
import { parseLook, DEFAULT_LOOK, type Look } from "../../shared/appearance";
import { parseLog } from "../../shared/quests";
import { parseEquip } from "../../shared/equipment";
import { asElement } from "../../shared/elementConfig";
import { ipOf } from "./referral";
import { createChar, deleteSlot, listSlots, nameTaken, renameSlot, selectSlot, unlockSlot, type CDb } from "./charSlots";
import { claimGoldCarry } from "./goldCarry";
import { JOIN_COMMIT_MS, JOIN_WAIT_MS } from "./sessionLock";
import { DIAG_KEEP_CHARS, DIAG_LOG_CHARS, DIAG_MAX_BODY, diagAllowed, publicApiPerIp } from "./rateLimit";
export { MapRoom, ChatHub };

export interface Env {
  MAP_ROOM: DurableObjectNamespace<MapRoom>;
  CHAT_HUB: DurableObjectNamespace<ChatHub>;
  DB: D1Database;
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
  OWNED_CHANNELS?: number[];   // โหมดหลายโปรเซส (VPS): ช่องที่โปรเซสนี้ดูแล · Cloudflare ไม่มีค่านี้ = ไม่จำกัด
  LOY_TEST?: string;   // dev-only "1" = เปิดกิจกรรมลอยกระทง (ลอย/ภารกิจ/ร้าน/ดรอปวัตถุดิบ) นอกช่วง · ห้ามตั้งใน production
  HW_TEST?: string;   // dev-only "1" = เปิดหน้ากิจกรรมฮาโลวีน (กาชา/ซื้อแต้ม/ร้าน) แม้ยังไม่ตั้งวันเริ่ม HW_START · ห้ามตั้งใน production
  MAINTENANCE_MSG?: string;   // ข้อความตอนปิดปรับปรุง (ไม่ตั้ง = "ปิดปรับปรุงชั่วคราว ประมาณ 10–15 นาที") · เช่นปิด CBT รอเปิด OBT (2026-11-01)
  BUILD_RESTART?: string;   // "0" = ห้องเกมไม่รีสตาร์ตตัวเองเมื่อเห็น X-Build ใหม่กว่า (VPS ตั้งให้เอง: ตัวจำลอง abort ไม่สร้างห้องใหม่) · ไม่ตั้ง = แบบ Cloudflare (MapRoom.restartIfStale)
  HUB_BOOT_GATE?: string;   // "0" = ปิดช่วงกันเข้าเกม 70 วิหลัง ChatHub เปิด (VPS โปรเซสเดียวตั้งให้เอง) · ไม่ตั้ง = เปิด (server/src/sessionLock.ts)
  MAINTENANCE?: string;   // "1" = ปิดปรับปรุง: ไม่รับ /ws /chat /api (ยกเว้น /api/config) ตอบ 503 — ใช้ตอนต้องหยุดการเขียน D1 ทั้งหมด (เช่นย้อนอ่านฐานข้อมูลด้วย time travel) · ตั้งใน [vars] ของ config ที่ deploy ชั่วคราว
  DEBUG_SAVE_FULL?: string;    // dev-only: ตั้งใน .dev.vars เพื่อให้ save เขียนเต็มทุกรอบ (เทียบกับก่อนแก้) · ห้ามตั้งใน production
  DEBUG_SAVE_STATS?: string;   // dev-only: ตั้งใน .dev.vars (เช่น "1") เพื่อพิมพ์ rows_written ของ save ต่อรอบ · ห้ามตั้งใน production
}

interface CharacterRow {
  user_id: string;
  name: string;
  level: number;
  exp: number;
  map: string;
  x: number;
  y: number;
  gender: string;
  hair: string;
  eyes: string;
  money: number;
  str: number;
  agi: number;
  vit: number;
  int: number;
  dex: number;
  luk: number;
  stat_points: number;
  quests: string;
  equip: string;
  class?: string | null;   // อาชีพ (migration 0018 · ยังไม่รัน = ไม่มีคอลัมน์ = undefined)
}

const lookOf = (r: { gender: string; hair: string; eyes: string }): Look =>
  parseLook(r) ?? DEFAULT_LOOK;


const json = (data: unknown, status = 200) => Response.json(data, { status });
/** JSON สำหรับ header ภายใน (X-Character ฯลฯ): ตัวอักษรนอก ASCII (ชื่อไทย) เป็น \uXXXX — Node/VPS ไม่รับ header ที่ไม่ใช่ ByteString · ฝั่งรับ JSON.parse ได้ค่าเดิม */
const hdrJson = (v: unknown) => JSON.stringify(v).replace(/[^ -~]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));

async function authUser(env: Env, token: string | null | undefined): Promise<string | null> {
  void env; void token;
  return null;
}

const bearer = (req: Request) => req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");

/** ห้องที่ผู้เล่นอยู่จริงตอนนี้ (หลายช่อง): ถาม ChatHub · ไม่รู้ = ช่อง 1 ของแมพที่บันทึกไว้ */
async function roomOfUser(env: Env, userId: string, fallback: string): Promise<string> {
  try { return (await env.CHAT_HUB.get(env.CHAT_HUB.idFromName("world")).roomOf(userId)) ?? fallback; } catch { return fallback; }
}

/** ล็อกการเข้าเกม/สลับตัวของบัญชีใน ChatHub (บัญชีเดียวเข้าได้ทีละที่ · 2026-11-01) · รอได้ JOIN_WAIT_MS
 *  ok = ได้ล็อก · busy = มีการเข้าเกมอื่นของบัญชีนี้อยู่ · down = ChatHub ไม่ตอบ/เพิ่งเปิดใหม่ยังไม่รู้ห้อง → ปฏิเสธ (ไม่ไปต่อ: กันตัวซ้อน 2 ห้อง) */
// token = รหัสของการเข้าครั้งนี้ ส่งคืนตอน joinEnd (ปลดได้เฉพาะล็อกของตัวเอง · ตรวจบั๊ก 2026-11-15)
async function joinLock(env: Env, uid: string, token: string): Promise<"ok" | "busy" | "down"> {
  const until = Date.now() + JOIN_WAIT_MS;
  for (;;) {
    let r: boolean | "boot";
    try { r = await env.CHAT_HUB.get(env.CHAT_HUB.idFromName("world")).joinBegin(uid, token); } catch { return "down"; }
    if (r === "boot") return "down";
    if (r) return "ok";
    if (Date.now() >= until) return "busy";
    await new Promise((res) => setTimeout(res, 250));
  }
}
/** ไล่ตัวเดิมของบัญชีออกจากห้องที่ถืออยู่ (บันทึกก่อน) · false = ChatHub/ห้องเก่าไม่ตอบ → ห้ามเข้าต่อ (ไม่รู้ว่าตัวเก่ายังอยู่ไหม) */
async function evictOld(env: Env, uid: string): Promise<boolean> {
  try {
    const there = await env.CHAT_HUB.get(env.CHAT_HUB.idFromName("world")).roomOf(uid);
    if (there) await env.MAP_ROOM.get(env.MAP_ROOM.idFromName(there)).evictUser(uid);
    return true;
  } catch (e) { console.warn("[join] evict failed", uid, String((e as Error)?.message ?? e)); return false; }
}
const HUB_DOWN_TEXT = "เซิร์ฟเวอร์กำลังเตรียมพร้อม ลองใหม่อีกครั้งในไม่กี่วินาที";
async function joinUnlock(env: Env, uid: string, room: string | null, token: string) {
  try { await env.CHAT_HUB.get(env.CHAT_HUB.idFromName("world")).joinEnd(uid, room, token); } catch { /* ล็อกหมดอายุเอง */ }
}
const joinToken = (): string => crypto.randomUUID();

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (env.MAINTENANCE === "1") {   // ปิดปรับปรุง: หยุดทุกทางที่เขียน D1 (เกม แชท API · Stripe webhook ได้ 503 แล้ว Stripe ส่งซ้ำเองภายหลัง)
      if (url.pathname === "/api/config") return Response.json({ supabaseUrl: env.SUPABASE_URL, supabaseAnonKey: env.SUPABASE_ANON_KEY, maintenance: true, ...(env.MAINTENANCE_MSG ? { maintenanceMsg: env.MAINTENANCE_MSG } : {}), release: RELEASE.id, now: Date.now() }, { headers: { "Cache-Control": "no-store" } });
      const gate = (url.pathname === "/ws" || url.pathname === "/chat" || url.pathname.startsWith("/api/")) && url.pathname !== "/api/online" && !(req.method === "GET" && url.pathname.startsWith("/api/avatar/"));   // จำนวนออนไลน์ + ดูรูปโปรไฟล์ (อ่านอย่างเดียว) ได้ตอนปิดปรับปรุง
      if (gate) return Response.json({ error: env.MAINTENANCE_MSG || "ปิดปรับปรุงชั่วคราว ประมาณ 10–15 นาที" }, { status: 503, headers: { "Retry-After": "300" } });
    }

    // client ดึงค่า Supabase จากที่นี่ ตั้งค่าจุดเดียวใน wrangler.toml
    // วินิจฉัยหน้าโหลดค้างจากเครื่องผู้เล่น (ไม่ต้องล็อกอิน ไม่เขียน DB): log ไว้ดูผ่าน wrangler tail · จำกัดขนาด
    // ไม่ต้องล็อกอิน = จำกัดอัตราต่อ IP + รวมทั้งเซิร์ฟ (server/src/rateLimit.ts · 2026-11-05 เดิมยิงรัวได้ไม่จำกัด แต่ละครั้งอ่าน/เขียน storage ~100KB)
    if (url.pathname === "/api/diag" && req.method === "POST") {
      if (!diagAllowed(ipOf(req), Date.now())) return new Response(null, { status: 429, headers: { "Retry-After": "60" } });
      const len = Number(req.headers.get("content-length") ?? "0");
      if (!(len <= DIAG_MAX_BODY)) return new Response(null, { status: 413 });
      const raw = await req.text().catch(() => "");
      if (raw.length > DIAG_MAX_BODY) return new Response(null, { status: 413 });   // ไม่มี content-length (chunked) = ตรวจหลังอ่าน
      const txt = raw.slice(0, DIAG_KEEP_CHARS);
      console.warn("[diag]", txt.slice(0, DIAG_LOG_CHARS));   // log แค่ต้น ๆ · ตัวเต็มอยู่ในร่องรอยแครช (GET /api/diag-last/<รหัสลับ>)
      if (/"kind":"(crash|loading-screen|slow-load|ws-drop|death)"/.test(txt)) { try { await env.CHAT_HUB.get(env.CHAT_HUB.idFromName("world")).crashAdd(txt); } catch { /* ข้าม */ } }   // เก็บไว้ให้อ่านย้อนหลัง
      return new Response(null, { status: 204 });
    }
    if ((url.pathname === "/api/config" || url.pathname === "/api/online") && !publicApiPerIp.take(ipOf(req) || "?", Date.now())) {
      return new Response(JSON.stringify({ error: "ส่งคำขอถี่เกินไป ลองใหม่อีกครั้ง" }), { status: 429, headers: { "Content-Type": "application/json", "Retry-After": "5" } });
    }

    if (url.pathname === "/api/config") {
      return json({ supabaseUrl: env.SUPABASE_URL, supabaseAnonKey: env.SUPABASE_ANON_KEY, expBoost: { mult: EXP_BOOST.mult, until: EXP_BOOST.until }, dropBoost: { mult: DROP_BOOST.mult, until: DROP_BOOST.until }, release: RELEASE.id, now: Date.now() });   // expBoost/now: ป้ายนับถอยหลังกิจกรรม EXP (ภาพเท่านั้น)
    }

    // จำนวนคนออนไลน์ (หน้าเข้าเล่น · แพ็ก play_pack 2026-11-01) · สาธารณะ ไม่ต้องล็อกอิน
    if (url.pathname === "/api/online") {
      let online = 0;
      try { online = await env.CHAT_HUB.get(env.CHAT_HUB.idFromName("world")).onlineCount(); } catch { /* hub ไม่ตอบ = 0 */ }
      return Response.json({ online }, { headers: { "Cache-Control": "public, max-age=15" } });
    }
    // รูปโปรไฟล์บัญชี (server/src/avatar.ts)
    { const r = await handleAvatar(req, url, env.DB as never, () => authUser(env, bearer(req)), Date.now()); if (r) return r; }

    // หน้าเลือกตัวละคร (หลายตัวละครต่อบัญชี · server/src/charSlots.ts): GET = รายการช่อง · POST /create|select|delete|rename|unlock
    if (url.pathname === "/api/characters" || url.pathname.startsWith("/api/characters/")) {
      const uid = await authUser(env, bearer(req));
      if (!uid) return json({ error: "กรุณาเข้าสู่ระบบใหม่" }, 401);
      { const bt = banText(uid); if (bt) return json({ error: bt, banned: true }, 403); }   // แบนชั่วคราว (shared/bans.ts)
      const db = env.DB as unknown as CDb;
      if (url.pathname === "/api/characters") {
        if (req.method !== "GET") return json({ error: "method not allowed" }, 405);
        return json(await listSlots(db, uid));
      }
      if (req.method !== "POST") return json({ error: "method not allowed" }, 405);
      const act = url.pathname.slice("/api/characters/".length);
      const body = (await req.json().catch(() => ({}))) as { slot?: unknown; name?: unknown; look?: unknown };
      const now = Date.now();
      // สลับ/ลบตัวที่กำลังเล่นอยู่: ให้ผู้เล่นออกจากห้องเกมก่อน (ห้องบันทึกสถานะล่าสุดลงฐานข้อมูลแล้วค่อยแก้ ไม่งั้นรอบบันทึกถัดไปเขียนทับ)
      const locked = act === "select" || act === "delete" || act === "rename";
      const tok = joinToken();
      if (locked) {
        const lk = await joinLock(env, uid, tok);
        if (lk === "busy") return json({ error: "กำลังเข้าเกมอยู่ ลองใหม่อีกครั้ง" }, 409);
        if (lk === "down") return Response.json({ error: HUB_DOWN_TEXT }, { status: 503, headers: { "Retry-After": "5" } });
      }
      try {
      if (locked && !(await evictOld(env, uid))) return Response.json({ error: HUB_DOWN_TEXT }, { status: 503, headers: { "Retry-After": "5" } });   // ห้องเก่าไม่ตอบ = ไม่แก้ตัวละคร (รอบบันทึกของห้องเก่าจะเขียนทับ)
      const prevActive = act === "select" || act === "delete" ? (await listSlots(db, uid)).active : null;   // ช่องที่เล่นอยู่ก่อนสั่ง (ล้างสถานะต่อสู้เฉพาะเมื่อตัวที่เล่นเปลี่ยนจริง)
      const res = act === "create" ? await createChar(db, uid, body.slot, body.name, body.look, now, { femaleOk: CLASS_FEMALE_CREATE_ENABLED })
        : act === "select" ? await selectSlot(db, uid, body.slot, now)
        : act === "delete" ? await deleteSlot(db, uid, body.slot, now)
        : act === "rename" ? await renameSlot(db, uid, body.slot, body.name)
        : act === "unlock" ? await unlockSlot(db, uid, body.slot, now)
        : null;
      if (!res) return json({ error: "ไม่รู้จักคำสั่ง" }, 404);
      if (!res.ok) { if (res.status >= 500) console.error("[characters]", act, uid, String(body.slot), res.error); return json({ error: res.error }, res.status); }   // ดูสาเหตุผ่าน wrangler tail
      if (act === "create" && "activated" in res && res.activated) await claimGoldCarry(db, uid, now);
      // เลือกช่องเดิม = ไม่ล้าง (เดิมล้างทุกครั้ง = ยิงคำสั่งกลางการต่อสู้ได้เลือดเต็ม/คูลดาวน์หาย/นับตาย PK เป็น 0 · ตรวจบั๊ก 2026-11-15) · ลบช่องอื่น = ไม่ล้าง · สร้างตัวที่ไม่ได้เปิดใช้ = ไม่ล้าง
      const charChanged = act === "select" ? body.slot !== prevActive : act === "delete" ? body.slot === prevActive : act === "create" && "activated" in res && !!res.activated;
      if (charChanged) { try { await env.CHAT_HUB.get(env.CHAT_HUB.idFromName("world")).combatClear(uid); } catch { /* หมดอายุเอง 5 นาที */ } }   // เลือด/คูลดาวน์ของตัวเก่าไม่ติดตัวใหม่
      if ((act === "select" || act === "delete") && "guilds" in res) { try { await env.CHAT_HUB.get(env.CHAT_HUB.idFromName("world")).guildReload(uid, (res.guilds as string[] | undefined) ?? []); } catch { /* แคชกิลด์เก่าค้าง = รีเฟรชเองตอนต่อแชทใหม่ */ } }   // กิลด์แยกตามตัวละคร: สลับตัวแล้วโหลดสถานะกิลด์ใหม่   // ตัวแรกของบัญชี = รับทองยกยอด (VPS)
      return json({ ...res, view: await listSlots(db, uid) });
      } finally { if (locked) await joinUnlock(env, uid, null, tok); }
    }

    if (url.pathname === "/api/character") {
      const uid = await authUser(env, bearer(req));
      if (!uid) return json({ error: "กรุณาเข้าสู่ระบบใหม่" }, 401);
      { const bt = banText(uid); if (bt) return json({ error: bt, banned: true }, 403); }   // แบนชั่วคราว (shared/bans.ts)

      if (req.method === "GET") {
        const row = await env.DB.prepare(
          "SELECT name, level, exp, gender, hair, eyes, map FROM characters WHERE user_id = ?",
        ).bind(uid).first<{ name: string; level: number; exp: number; gender: string; hair: string; eyes: string; map: string }>();
        if (!row) return json({ character: null });
        return json({ character: { name: row.name, level: row.level, exp: row.exp, look: lookOf(row), map: getMap(row.map).id } });
      }

      if (req.method === "POST") {
        const body = (await req.json().catch(() => ({}))) as { name?: unknown; look?: unknown };
        const name = String(body.name ?? "").trim();
        if (!NAME_RE.test(name)) {
          return json({ error: "ชื่อต้องยาว 2–16 ตัว ใช้ได้เฉพาะตัวอักษร ตัวเลข และ _" }, 400);
        }
        if (isBadName(name)) return json({ error: BAD_NAME_TEXT }, 400);
        if (gmNameReserved(name, uid)) return json({ error: GM_NAME_RESERVED_TEXT }, 400);
        const look = parseLook(body.look);
        if (!look) return json({ error: "ข้อมูลรูปลักษณ์ไม่ถูกต้อง" }, 400);
        // ตอนนี้สร้างได้เฉพาะตัวละครชาย (สไปรต์รายอาชีพยังไม่มีหญิง) · ตัวหญิงที่มีอยู่ไม่กระทบ (CLASS_FEMALE_CREATE_ENABLED)
        if (look.gender === "female" && !CLASS_FEMALE_CREATE_ENABLED) return json({ error: "ตอนนี้สร้างได้เฉพาะตัวละครชาย" }, 400);
        // ชื่อต้องไม่ซ้ำตัวที่เก็บในตู้ (char_vault) ด้วย — เดิมตรวจแค่ UNIQUE ของ characters ทำให้บัญชีใหม่ตั้งชื่อชนตัวในตู้ แล้วเจ้าของสลับตัวนั้นเข้าเล่นไม่ได้
        if (await nameTaken(env.DB as unknown as CDb, name)) return json({ error: "ชื่อนี้มีคนใช้แล้ว" }, 409);
        const now = Date.now();
        try {
          await env.DB.prepare(
            // ค่าพลังทุกค่าเริ่มที่ STAT_START (5) — ต้องใส่เอง เพราะคอลัมน์ str/agi/vit/luk (migration 0007) ค่าเริ่มต้นเป็น 0
            "INSERT INTO characters (user_id, name, level, exp, map, x, y, gender, hair, eyes, str, agi, vit, int, dex, luk, stat_points, created_at, updated_at) VALUES (?, ?, 1, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)",
          ).bind(uid, name, NEW_CHAR_MAP, newCharSpawn().x, newCharSpawn().y, look.gender, look.hair, look.eyes,
            STAT_START, STAT_START, STAT_START, STAT_START, STAT_START, STAT_START, now, now).run();
        } catch (e) {
          const msg = String(e);
          if (msg.includes("characters.name")) return json({ error: "ชื่อนี้มีคนใช้แล้ว" }, 409);
          if (msg.includes("characters.user_id")) return json({ error: "บัญชีนี้มีตัวละครแล้ว" }, 409);
          throw e;
        }
        await claimGoldCarry(env.DB as unknown as CDb, uid, now);   // ตัวแรกของบัญชี = รับทองยกยอด (VPS)
        return json({ character: { name, level: 1, exp: 0, look, map: NEW_CHAR_MAP } });
      }
      return json({ error: "method not allowed" }, 405);
    }

    if (url.pathname === "/ws") {
      if (req.headers.get("Upgrade") !== "websocket") {
        return new Response("ต้องเชื่อมต่อด้วย WebSocket", { status: 426 });
      }
      // เบราว์เซอร์ใส่ header ให้ WebSocket ไม่ได้ จึงส่ง token มาทาง query
      const wsT0 = Date.now(), wsStage: string[] = [], mark = (s: string) => { wsStage.push(`${s} ${Date.now() - wsT0}`); };   // วินิจฉัยหน้าโหลดค้าง 96%: เข้าห้องช้าเกิน 3 วิ = log ขั้นที่ช้า
      const uid = await authUser(env, url.searchParams.get("token"));
      mark("auth");
      if (!uid) return new Response("unauthorized", { status: 401 });
      if (banText(uid)) return new Response("banned", { status: 403 });   // แบนชั่วคราว (shared/bans.ts)
      // ล็อกบัญชีตั้งแต่ก่อนเตะห้องเก่าจนห้องใหม่รับตัวเสร็จ (2 การเชื่อมต่อพร้อมกัน = อันหลังรออันแรกจบ แล้วเตะอันแรกตามปกติ)
      const tok = joinToken(), lockAt = Date.now();
      const lk = await joinLock(env, uid, tok);
      mark(`lock:${lk}`);
      if (lk === "busy") return new Response("busy", { status: 409 });
      if (lk === "down") return new Response("hub unavailable", { status: 503, headers: { "Retry-After": "5" } });   // ChatHub ไม่ตอบ/เพิ่งเปิด = ไม่เข้า (client ต่อใหม่เอง)
      let joined: string | null = null, handoff = false;
      try {

      // บัญชีเดียวอยู่ได้ห้องเดียวทั้งระบบ (หลายช่อง/หลายแมพ): ถ้า ChatHub บอกว่ายังอยู่ห้องไหน ให้ห้องนั้นบันทึกแล้วเตะออกก่อน → ค่อยอ่าน D1 (ได้ค่าสด ไม่ทับกัน/ไม่ดูปของซ้ำ)
      // ChatHub/ห้องเก่าไม่ตอบ = ปฏิเสธ (เดิมไปต่อ → ตัวเก่ายังอยู่ในห้องเดิม + ตัวใหม่อีกห้อง = ดูปของ)
      if (!(await evictOld(env, uid))) return new Response("hub unavailable", { status: 503, headers: { "Retry-After": "5" } });
      // สถานะต่อสู้ตอนออกล่าสุด (ห้องเก่าเขียนก่อนบันทึกตอนออกจบ · อ่านหลังเตะ/รอห้องเก่าแล้ว)
      mark("evict");
      const combat = await env.CHAT_HUB.get(env.CHAT_HUB.idFromName("world")).combatOf(uid).catch(() => null);

      const row = await env.DB.prepare("SELECT * FROM characters WHERE user_id = ?")
        .bind(uid).first<CharacterRow>();
      if (!row) return new Response("no character", { status: 404 });

      const inv = await env.DB.prepare("SELECT item, count FROM inventory WHERE user_id = ? AND count > 0")
        .bind(uid).all<{ item: string; count: number }>();
      inv.results = await convertTierStones(env.DB as never, uid, inv.results);   // หินสี T ออกจากเกม: 20 เม็ด = หินแดง 1 (กระเป๋า+คลัง · server/src/stoneConvert.ts)
      const join: JoinCharacter = {
        userId: row.user_id, name: row.name, level: Math.min(Math.max(1, row.level), MAX_LEVEL), exp: row.level > MAX_LEVEL ? 0 : row.exp, x: row.x, y: row.y,
        look: lookOf(row), inv: inv.results, money: row.money ?? 0,
        // ค่าพลังต่ำสุด STAT_START (กันข้อมูลเก่าที่เคยได้ 0 จากบั๊กตอนสร้างตัวละคร ดู migration 0011)
        // ค่าพลังต่ำสุด STAT_START + รีเซ็ตฟรีถ้าเป็นข้อมูลสูตรแต้มเก่า (normalizeStatsForRule ใน shared/game.ts)
        ...(() => { const lv = Math.min(Math.max(1, row.level), MAX_LEVEL); const n = normalizeStatsForRule(lv, { str: Math.max(row.str, STAT_START), agi: Math.max(row.agi, STAT_START), vit: Math.max(row.vit, STAT_START), int: Math.max(row.int, STAT_START), dex: Math.max(row.dex, STAT_START), luk: Math.max(row.luk, STAT_START) }, row.stat_points, rebirthStatBonus(parseLog(row.quests)), rebirthStatBonusPrev(parseLog(row.quests))); return { stats: n.st, points: n.points, ...(n.reset ? { statReset: true } : {}) }; })(),
        map: getMap(row.map).id,
        quests: parseLog(row.quests),
        equip: parseEquip(row.equip),
        class: isClassId(row.class) ? row.class : null,
        combat,
      };
      // หอคอย 100 ชั้น: แมพที่บันทึกไว้เป็นหอคอย → ต้องมีสิทธิ์จาก ChatHub (หัวหน้าปาร์ตี้เปิดห้อง) ไม่มี/หมดอายุ = กลับแมพเริ่มต้น (ตำแหน่งในหอคอยใช้ต่อไม่ได้)
      let towerRoom: string | null = null;
      const headers = new Headers(req.headers);
      if (join.map === TOWER_ID) {
        const t = await env.CHAT_HUB.get(env.CHAT_HUB.idFromName("world")).towerOf(uid).catch(() => null);
        if (t) { towerRoom = `${TOWER_ID}^${t.inst}`; headers.set("X-Tower", hdrJson(t)); }
        else { join.map = DEFAULT_MAP; join.x = getMap(DEFAULT_MAP).spawn.x; join.y = getMap(DEFAULT_MAP).spawn.y; }
      }
      let dungeonRoom: string | null = null;   // ดันเจี้ยนถ้ำกระจกมายา: ต้องมีสิทธิ์จาก ChatHub เหมือนหอคอย (ไม่มี = กลับเมืองหลัก)
      if (isDungeonMap(join.map)) {   // ทุกดันเจี้ยน (shared/dungeon.ts DUNGEON_DEFS): สิทธิ์ต้องเป็นของแมพนี้
        const d = await env.CHAT_HUB.get(env.CHAT_HUB.idFromName("world")).dungeonOf(uid).catch(() => null);
        if (d && (DUNGEON_DEFS[d.dg] ?? DUNGEON_DEFS.mirror).mapId === join.map) { dungeonRoom = `${join.map}^${d.inst}`; headers.set("X-Dungeon", hdrJson(d)); }
        else { join.map = DEFAULT_MAP; join.x = getMap(DEFAULT_MAP).spawn.x; join.y = getMap(DEFAULT_MAP).spawn.y; }
      }
      let duelRoom: string | null = null;   // ดวล 1v1: ห้องแยกต่อแมตช์ "<duel-N>^<inst>" ตามสิทธิ์จาก ChatHub · ไม่มีสิทธิ์ (แมตช์จบแล้ว) = กลับจุดเดิมก่อนเข้าดวล
      if (isDuelMap(join.map)) {
        const r = await env.CHAT_HUB.get(env.CHAT_HUB.idFromName("world")).rdOf(uid).catch(() => null);
        if (r && r.m.map === join.map) { duelRoom = `${join.map}^${r.m.inst}`; headers.set("X-Duel", hdrJson(r)); }
        else {
          const b = join.quests.rdBack, ok = !!b && !!MAPS[b.map] && !isDuelMap(b.map) && !isDungeonMap(b.map) && b.map !== TOWER_ID;
          join.map = ok ? b!.map : DEFAULT_MAP;
          const sp = getMap(join.map).spawn; join.x = ok ? b!.x : sp.x; join.y = ok ? b!.y : sp.y;
        }
      }
      let siegeRoom: string | null = null;   // ศึกชิงเมือง: ห้องแยกต่อแมตช์ "guildwar-1^<inst>" ตามสิทธิ์จาก ChatHub · ไม่มีสิทธิ์ (จบแล้ว) = กลับจุดเดิมก่อนเข้าสนาม
      headers.delete("X-Siege");   // client ปลอมสิทธิ์ห้องศึกเองไม่ได้ (ตั้งได้ที่นี่ที่เดียว)
      if (isGsMap(join.map)) {
        const p = await env.CHAT_HUB.get(env.CHAT_HUB.idFromName("world")).gsOf(uid).catch(() => null);
        if (p) { siegeRoom = `${join.map}^${p.inst}`; headers.set("X-Siege", hdrJson(p)); }   // hdrJson หนีอักษรนอก ASCII (ชื่อกิลด์ภาษาไทย) ห้องอ่านด้วย JSON.parse ได้ชื่อเดิม
        else {
          const b = join.quests.gsBack, ok = !!b && !!MAPS[b.map] && !isGsMap(b.map) && !isDuelMap(b.map) && !isDungeonMap(b.map) && b.map !== TOWER_ID;
          join.map = ok ? b!.map : DEFAULT_MAP;
          const sp = getMap(join.map).spawn; join.x = ok ? b!.x : sp.x; join.y = ok ? b!.y : sp.y;
        }
      }
      // สร้าง request ใหม่ทั้งก้อน client จึงปลอม X-Character มาเองไม่ได้
      headers.set("X-Character", hdrJson(join));
      headers.set("X-Build", RELEASE.id);   // ห้องเกมที่ยังรันโค้ดเก่า (Durable Object ไม่ถูกรีสตาร์ตเองหลัง deploy ถ้ามีคนอยู่) เห็นแล้วรีสตาร์ตตัวเอง · ดู MapRoom.restartIfStale
      // 1 Durable Object = 1 แมพ × 1 ช่อง (ช่อง 1 = ชื่อเดิม) · client บอกช่องผ่าน ?ch= (ตรวจช่วงที่นี่)
      let ch = normChannel(url.searchParams.get("ch"));
      if (isWbMap(join.map) && (!wbOpen(Date.now()) || wbWindow(Date.now()).slot.map !== join.map)) { join.map = WB_RETURN_MAP; const sp = getMap(WB_RETURN_MAP).spawn; join.x = sp.x; join.y = sp.y; }   // บอสโลกปิดแล้ว: เข้าเกมใหม่ = กลับเมือง
      if (isWbMap(join.map) && isPkChannel(ch)) ch = WB_CHANNEL;
      const swOk = url.searchParams.get("sw") === "1" && !(isPkChannel(ch) && join.level < PK_MIN_LEVEL);   // ขอช่อง PK เองแต่เลเวลไม่ถึง = เลือกช่องให้ตามปกติ (ชุด B 2026-11-01: เดิมต่อ ?ch= ตรงเข้าช่อง PK ได้)   // ลานบอสโลก: เลือกช่องได้ (ทุกช่องตีบอสตัวเดียวกัน เลือดก้อนเดียว · 2026-10-26) · ช่อง PK = ไปช่อง 1 (ห้ามตีกันในลานบอส)
      if (!towerRoom && !dungeonRoom && !duelRoom && !siegeRoom) {   // ห้องเต็ม (ROOM_CAP) = พาไปช่องที่ยังไม่เต็ม · ChatHub ไม่ตอบ = ใช้ช่องที่ขอ
        try { ch = await env.CHAT_HUB.get(env.CHAT_HUB.idFromName("world")).pickRoomChannel(join.map, swOk ? ch : null, url.searchParams.get("kp") === "1", env.OWNED_CHANNELS, uid); } catch { /* ไม่ตอบ = ไปต่อ */ }   // sw=1 = กดเลือกช่องเองจากปุ่ม CH (อยู่ช่องนั้นถ้าไม่เต็ม) · ไม่งั้น = ช่องปาร์ตี้ หรือช่องที่คนน้อยที่สุด
      }
      const roomId = towerRoom ?? dungeonRoom ?? duelRoom ?? siegeRoom ?? roomName(join.map, ch);
      headers.set("X-Channel", String(ch));
      const room = env.MAP_ROOM.get(env.MAP_ROOM.idFromName(roomId));
      mark("db");
      // ช้าเกินก่อนถึงขั้นเข้าห้อง (ไล่ห้องเก่า/ฐานข้อมูลค้าง) = ยกเลิก ไม่เสี่ยงเข้าห้องตอนล็อกใกล้หมดอายุ (การเข้าอันอื่นจะได้ล็อกซ้อน · ตรวจบั๊ก 2026-11-15)
      if (Date.now() - lockAt > JOIN_COMMIT_MS) return new Response("hub unavailable", { status: 503, headers: { "Retry-After": "5" } });
      headers.set("X-Join-Uid", uid);   // ห้องอยู่โปรเซสอื่น (VPS): โปรเซสเจ้าของห้องปลดล็อกเองหลังรับตัวเสร็จ (ตั้งที่นี่ทับค่าที่ client ส่งมา)
      headers.set("X-Join-Token", tok);   // ปลดล็อกได้เฉพาะของการเข้าครั้งนี้ (ทับค่าที่ client ส่งมาเช่นกัน)
      const res = await room.fetch(new Request(req.url, { headers }));
      mark(`room:${res.status}`);
      const ws = (res as unknown as { webSocket?: { proxy?: unknown } }).webSocket;
      // VPS: ตัวจำลองตอบ status 200 พร้อม webSocket (ไม่ใช่ 101) · เดิมเช็ก 101 อย่างเดียว = ไม่จำห้อง/ช่องล่าสุด/IP ชวนเพื่อน (ตรวจบั๊ก 2026-11-15)
      if (res.status === 101 || ws) { joined = roomId; }
      // ห้องอยู่โปรเซสอื่น: ได้แค่ข้อมูลต่อท่อ ห้องปลายทางยังไม่รับตัว → ห้ามปลดล็อกที่นี่ (เดิมปลดทันที = การเชื่อมต่อที่ 2 เข้าอีกห้องได้ = ตัวซ้อน 2 ห้อง ดูปของ · ตรวจบั๊ก 2026-11-15)
      //   โปรเซสเจ้าของปลดใน vps/src/main.ts (/__room) · ท่อล้ม = ปลดใน pipeToOwner · ไม่มีใครปลด = หมดอายุเอง JOIN_LOCK_MS
      if (ws?.proxy) handoff = true;
      return res;
      } finally { if (!handoff) await joinUnlock(env, uid, joined, tok); if (Date.now() - wsT0 > 3000) console.warn("[ws-slow]", uid.slice(0, 8), `${Date.now() - wsT0}ms`, wsStage.join(" · ")); }
    }

    // แชท: ตรวจ token + อ่านชื่อ/เลเวลตัวละคร (SELECT อย่างเดียว) แล้วส่งต่อ ChatHub ตัวเดียวของทั้งเกม
    if (url.pathname === "/chat") {
      if (req.headers.get("Upgrade") !== "websocket") return new Response("ต้องเชื่อมต่อด้วย WebSocket", { status: 426 });
      const uid = await authUser(env, url.searchParams.get("token"));
      if (!uid) return new Response("unauthorized", { status: 401 });
      if (banText(uid)) return new Response("banned", { status: 403 });   // แบนชั่วคราว
      const row = await env.DB.prepare("SELECT name, level FROM characters WHERE user_id = ?").bind(uid).first<{ name: string; level: number }>();
      if (!row) return new Response("no character", { status: 404 });
      const headers = new Headers(req.headers);
      headers.set("X-Chat-User", hdrJson({ userId: uid, name: row.name, level: row.level }));
      return env.CHAT_HUB.get(env.CHAT_HUB.idFromName("world")).fetch(new Request(req.url, { headers }));
    }

    return new Response("Not found", { status: 404 });
  },
};
