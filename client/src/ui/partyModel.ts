// โมเดลล้วนของ UI ปาตี้ (ไม่มี DOM — ทดสอบด้วย node: tools/test_party_ui.ts) · partyUi.ts เอาไปวาด
// ตัวเลข/กติกามาจาก shared/chatConfig.ts · สถานะปาตี้จริงอยู่ที่ server (party_state/party_vitals) ที่นี่แค่แปลงเป็นสิ่งที่จอแสดง
import { partyExpBonus, PARTY_MAX, type PartyErrorCode } from "../../../shared/chatConfig";
import type { PartyMemberView, PartyView } from "../../../shared/protocol";

const ERR: Record<PartyErrorCode, string> = {
  DISABLED: "ระบบปาตี้ปิดอยู่",
  BAD_REQUEST: "คำสั่งไม่ถูกต้อง",
  NOT_FOUND: "ไม่พบผู้เล่นนี้ (ออฟไลน์แล้ว หรือไม่ได้อยู่ในปาตี้)",
  SELF: "ทำกับตัวเองไม่ได้",
  ALREADY_IN_PARTY: "คุณอยู่ในปาตี้แล้ว",
  TARGET_IN_PARTY: "ผู้เล่นนี้อยู่ในปาตี้แล้ว",
  PARTY_FULL: `ปาตี้เต็มแล้ว (สูงสุด ${PARTY_MAX} คน)`,
  NOT_LEADER: "เฉพาะหัวหน้าปาตี้เท่านั้นที่ทำได้",
  NOT_IN_PARTY: "คุณไม่ได้อยู่ในปาตี้",
  INVITE_PENDING: "เพิ่งเชิญคนนี้ไป รอให้เขาตอบหรือหมดเวลาก่อน",
  INVITE_EXPIRED: "คำเชิญหมดอายุหรือใช้ไม่ได้แล้ว",
  INVITE_REFUSED: "ผู้เล่นนี้ไม่รับคำเชิญตอนนี้",
  RATE_LIMITED: "เชิญถี่เกินไป โปรดรอสักครู่",
  NOT_OPEN: "ปาร์ตี้นี้ปิดรับสมาชิกแล้ว",
  LEVEL_RANGE: "เลเวลของคุณไม่อยู่ในช่วงที่ปาร์ตี้รับ",
  REQUEST_PENDING: "ส่งคำขอเข้าปาร์ตี้นี้ไปแล้ว รอหัวหน้ากดรับ",
  REQUEST_EXPIRED: "คำขอเข้าปาร์ตี้หมดอายุแล้ว",
  REQUEST_FULL: "ปาร์ตี้นี้มีคำขอรออยู่เต็มแล้ว ลองใหม่ภายหลัง",
};
/** ข้อความสั้น ๆ เมื่อ server ตอบ party_error */
export function partyErrorText(code: PartyErrorCode, extra?: Record<string, unknown>): string {
  if (code === "LEVEL_RANGE" && typeof extra?.min === "number" && typeof extra?.max === "number") return `ปาร์ตี้นี้รับเลเวล ${extra.min}–${extra.max} เท่านั้น`;
  if (code === "RATE_LIMITED" && typeof extra?.retryAfter === "number") return `เชิญถี่เกินไป รออีก ${Math.max(1, Math.ceil(extra.retryAfter / 1000))} วินาที`;
  return ERR[code] ?? "ทำรายการปาตี้ไม่สำเร็จ";
}

// ---------------- แถวสมาชิกในกรอบ ----------------
export interface RowView {
  id: string; name: string; level: number;
  isLeader: boolean; isMe: boolean; online: boolean;
  /** อยู่คนละแมพกับเรา (ออนไลน์อยู่แต่ไม่ใช่แมพนี้) */
  otherMap: boolean; mapName: string;
  /** ไม่ได้รับ EXP แบ่งตอนนี้ (หลุด / คนละแมพ / สลบ) — ระยะไม่จำกัด (ทั้งแมพ) เป็นเรื่องฝั่ง server ที่ client ไม่รู้ */
  noExp: boolean; down: boolean;
  hpPct: number; hpText: string; sub: string;
  /** คำอธิบายเต็มเมื่อแตะค้าง/ชี้ (title): ชื่อ · Lv · HP จริง · แมพ — แถวคนละแมพโชว์ HP ล่าสุดที่นี่ (ในแถวมีที่ไม่พอวางตัวเลขคู่กับ "ไม่ได้รับ EXP") */
  tip: string;
}
const fmt = (n: number) => n.toLocaleString("en-US");

/** ค่าตัวเอง (HP/เลเวล) จากสถานะตัวละครในเกม — แถวของเราใช้ค่านี้แทนค่าจาก server เสมอ (server ไม่ส่ง party_vitals กลับหาเจ้าตัว และ party_state ตอนเข้าปาตี้ยังไม่มี HP) */
export interface SelfVitals { hp: number; maxHp: number; level: number; }
/** party_vitals ที่มาก่อน party_state (หรือมาก่อนสมาชิกถูกเติมค่า) */
export interface VitalsEntry { hp: number; maxHp: number; level: number; map: string | null; }
export const MAX_VITALS_STASH = 16;

/** เก็บ party_vitals ตาม id (ใหม่สุดชนะ) · เกินเพดานทิ้งอันที่เก่าสุด กันโตไม่จำกัดเมื่อมีข้อความมาโดยไม่มีปาตี้ */
export function stashVitals(stash: Map<string, VitalsEntry>, id: string, v: VitalsEntry): void {
  stash.delete(id); stash.set(id, v);
  while (stash.size > MAX_VITALS_STASH) stash.delete(stash.keys().next().value as string);
}
/**
 * เรียกทุกครั้งที่ได้ party_state: ล้างค่าของ id ที่ไม่ได้อยู่ในปาตี้ (ออก/ถูกไล่/ยุบ → ไม่มีค่าเก่าค้าง) แล้วเติมให้สมาชิกที่ server ยังไม่มี HP (hp = null)
 * ค่าที่ server ใส่มาใน party_state ไม่ถูกทับ · party = null ล้างทั้งหมด
 */
export function reconcileVitals(party: PartyView | null, stash: Map<string, VitalsEntry>): PartyView | null {
  if (!party) { stash.clear(); return null; }
  const ids = new Set(party.members.map((m) => m.id));
  for (const k of [...stash.keys()]) if (!ids.has(k)) stash.delete(k);
  for (const m of party.members) {
    const v = stash.get(m.id);
    if (v && m.hp === null) { m.hp = v.hp; m.maxHp = v.maxHp; m.level = v.level; m.map = v.map; }
  }
  return party;
}

export function memberRows(party: PartyView, myId: string, myMap: string | null, mapNameOf: (id: string | null) => string, self?: SelfVitals | null): RowView[] {
  return party.members.map((m0: PartyMemberView) => {
    // แถวของเรา: แมพและ HP/เลเวลมาจาก client เสมอ (แมพ = myMap ที่ GameScene แจ้งตอนเข้าแมพ) — ค่าที่ server เก็บไว้ในแถวเรามักค้างแมพเก่า (hub ไม่ส่ง party_vitals กลับหาเจ้าตัว และ party_state ส่งเฉพาะตอนสมาชิกเปลี่ยน)
    // จึงไม่เอาไปเทียบกับ myMap (จะได้ "อยู่คนละแมพ" กับตัวเอง)
    const m: PartyMemberView = m0.id === myId
      ? { ...m0, map: myMap ?? m0.map, ...(self ? { hp: self.hp, maxHp: self.maxHp, level: self.level } : {}) }
      : m0;
    const otherMap = m.online && !!m.map && !!myMap && m.map !== myMap;
    const down = m.online && m.hp === 0;
    const hasHp = m.hp !== null && !!m.maxHp;
    const mapName = mapNameOf(m.map);
    const noExp = !m.online || otherMap || down;
    const hpText = hasHp ? `${fmt(m.hp!)} / ${fmt(m.maxHp!)}` : "";
    let sub: string;
    if (!m.online) sub = `Lv.${m.level} · หลุดการเชื่อมต่อ · ไม่ได้รับ EXP`;
    else if (otherMap) sub = `Lv.${m.level} · อยู่คนละแมพ ไม่ได้รับ EXP`;
    else if (down) sub = `Lv.${m.level} · สลบอยู่ ไม่ได้รับ EXP`;
    else sub = hpText;
    return {
      id: m.id, name: m.name || "ผู้เล่น", level: m.level,
      isLeader: m.id === party.leader, isMe: m.id === myId, online: m.online,
      otherMap, mapName, noExp, down,
      hpPct: hasHp ? Math.max(0, Math.min(100, (m.hp! / m.maxHp!) * 100)) : 0, hpText, sub,
      tip: [m.id === myId ? "คุณ" : (m.name || "ผู้เล่น"), m.level ? `Lv.${m.level}` : "", hpText ? `HP ${hpText}` : "", mapName, noExp ? "ไม่ได้รับ EXP" : ""].filter(Boolean).join(" · "),
    };
  });
}

export const slotsLeft = (party: PartyView | null) => PARTY_MAX - (party?.members.length ?? 0);

/** บรรทัดบอกใบ้ใต้กรอบ */
export function frameHint(party: PartyView | null, myId: string): string {
  if (!party) return "ยังไม่ได้อยู่ในปาตี้ · แตะผู้เล่นในแมพเพื่อชวนเข้าปาตี้";
  if (party.leader !== myId) return "เฉพาะหัวหน้าปาตี้ที่ชวนคนเพิ่มได้";
  const n = slotsLeft(party);
  return n > 0 ? `มี ${n} ช่องว่าง · แตะผู้เล่นในแมพเพื่อชวนเข้าปาตี้` : "ปาตี้เต็มแล้ว";
}

// ---------------- สิทธิ์ชวน (ตรงกับ server: ผู้ที่ยังไม่มีปาตี้ หรือหัวหน้าเท่านั้น) ----------------
export function canInvite(party: PartyView | null, myId: string): { ok: true } | { ok: false; reason: string } {
  if (!party) return { ok: true };
  if (party.leader !== myId) return { ok: false, reason: "เฉพาะหัวหน้า" };
  if (party.members.length >= PARTY_MAX) return { ok: false, reason: `เต็ม ${PARTY_MAX} คน` };
  return { ok: true };
}

// ---------------- เมนูแตะผู้เล่น ----------------
export type MenuKey = "whisper" | "invite" | "block" | "report";
export interface MenuItem { key: MenuKey; label: string; disabled?: boolean; reason?: string; }
/**
 * รายการเมนูแตะผู้เล่นในฉาก (ลำดับตามภาพอ้างอิง: กระซิบ · ชวนเข้าปาตี้ · [เพิ่มเป็นเพื่อน ซ่อนไว้จนกว่ามีระบบเพื่อน] · ปิดเสียง · รายงาน)
 * ชวนเข้าปาตี้: สมาชิกที่ไม่ใช่หัวหน้า = ปิดใช้งานพร้อมเหตุผล · รายงาน: ต้องมีข้อความของผู้เล่นนี้ที่เห็นในแชท (server รับรายงานโดยรหัสข้อความเท่านั้น)
 */
export function menuItems(ctx: { party: PartyView | null; myId: string; canReport: boolean; withWhisper?: boolean; withBlock?: boolean }): MenuItem[] {
  const out: MenuItem[] = [];
  if (ctx.withWhisper !== false) out.push({ key: "whisper", label: "กระซิบ" });
  const inv = canInvite(ctx.party, ctx.myId);
  out.push(inv.ok ? { key: "invite", label: "ชวนเข้าปาตี้" } : { key: "invite", label: "ชวนเข้าปาตี้", disabled: true, reason: inv.reason });
  if (ctx.withBlock !== false) out.push({ key: "block", label: "ปิดเสียง" });
  if (ctx.canReport) out.push({ key: "report", label: "รายงาน" });
  return out;
}

// ---------------- คำเชิญ ----------------
export interface InviteEntry { from: string; name: string; until: number; ttlMs: number; }
export const MAX_PENDING_INVITES = 5;

/** เติมคำเชิญใหม่ (ซ้ำจากคนเดิมแทนที่ใบเก่า · เกิน MAX_PENDING_INVITES ทิ้งใบเก่าสุด) */
export function addInvite(list: InviteEntry[], e: InviteEntry): InviteEntry[] {
  const next = list.filter((x) => x.from !== e.from).concat(e);
  return next.slice(Math.max(0, next.length - MAX_PENDING_INVITES));
}
/** ตัดใบที่หมดอายุออก */
export const liveInvites = (list: InviteEntry[], now: number): InviteEntry[] => list.filter((x) => x.until > now);
/** แถบนับถอยหลัง: เต็ม → ว่างเมื่อหมดเวลา */
export function inviteCountdown(e: InviteEntry, now: number): { pct: number; seconds: number } {
  const left = Math.max(0, e.until - now);
  return { pct: e.ttlMs > 0 ? Math.max(0, Math.min(100, (left / e.ttlMs) * 100)) : 0, seconds: Math.ceil(left / 1000) };
}

// ---------------- ข้อความ EXP ปาตี้ลอย ----------------
/** n = จำนวนสมาชิกที่หารกัน (รวมตัวเอง) · ใช้เมื่อ server แจ้งว่าได้ EXP แบบแบ่ง (ดูรายงาน A2 ข้อ 5) */
export function partyExpText(amount: number, n: number): { title: string; sub: string } {
  const b = Math.round(partyExpBonus(n) * 100);   // โบนัสกองกลาง (10 / 20 / 30) ก่อนหาร
  return { title: `+${fmt(amount)} EXP ปาตี้`, sub: `โบนัสปาตี้ +${b}% · หาร ${n} คน` };
}
