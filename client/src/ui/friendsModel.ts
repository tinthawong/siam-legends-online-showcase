// โมเดลล้วนของ UI เพื่อน (ไม่มี DOM ไม่มี network — เทสต์ tools/test_friends_ui.ts) · friendsPanel.ts / friendsUi.ts เอาไปวาด
// สถานะจริงอยู่ที่ server (friend_state) ที่นี่แค่แสดงผลและส่งความตั้งใจ · ตัวเลข/กติกามาจาก shared/friendsConfig.ts
import { NAME_RE } from "../../../shared/constants";
import { FRIEND_MAX, FRIEND_OUTGOING_MAX, type FriendErrorCode } from "../../../shared/friendsConfig";
import { PARTY_MAX, type PartyErrorCode } from "../../../shared/chatConfig";
import type { FriendState, FriendView, PartyView } from "../../../shared/protocol";
// หมายเหตุ: ไม่ import จาก partyModel.ts ตั้งใจ — ถ้า chunk เพื่อนกับ chunk ปาร์ตี้ใช้ไฟล์เดียวกัน Vite จะแยกเป็น chunk ร่วมและเทสต์ bundle ของปาร์ตี้ (ที่คาดว่าข้อความอยู่ใน chunk ปาร์ตี้) จะพัง
// จึงมีสำเนาเล็ก ๆ ของ canInvite / ข้อความ party_error ด้านล่าง (กติกาตรงกับ server: ชวนได้เฉพาะผู้ที่ไม่มีปาร์ตี้หรือหัวหน้า · ปาร์ตี้เต็มชวนไม่ได้)

const ERR: Record<FriendErrorCode, string> = {
  DISABLED: "ระบบเพื่อนยังไม่เปิดให้ใช้งาน",
  BAD_REQUEST: "คำสั่งไม่ถูกต้อง",
  NOT_FOUND: "ไม่พบตัวละครชื่อนี้",
  SELF: "เพิ่มตัวเองเป็นเพื่อนไม่ได้",
  ALREADY_FRIENDS: "เป็นเพื่อนกันอยู่แล้ว",
  ALREADY_SENT: "ส่งคำขอไปแล้ว รอเขาตอบรับ",
  FRIEND_LIMIT: `เพื่อนของคุณเต็มแล้ว (สูงสุด ${FRIEND_MAX} คน)`,
  TARGET_FRIEND_LIMIT: "ผู้เล่นคนนี้มีเพื่อนเต็มแล้ว",
  OUTGOING_LIMIT: `ส่งคำขอค้างไว้เต็มแล้ว (สูงสุด ${FRIEND_OUTGOING_MAX} คำขอ) รอให้มีคนตอบหรือยกเลิกบางคำขอ`,
  RATE_LIMITED: "ส่งคำขอถี่เกินไป โปรดรอสักครู่",
  NO_REQUEST: "คำขอนี้ไม่มีแล้ว (ถูกตอบไปแล้วหรือหมดอายุ)",
  NOT_FRIENDS: "ไม่ได้เป็นเพื่อนกันแล้ว",
  BUSY: "ระบบไม่ว่างชั่วคราว ลองใหม่อีกครั้ง",
};
export function friendErrorText(code: FriendErrorCode, extra?: Record<string, unknown>): string {
  if (code === "RATE_LIMITED" && typeof extra?.retryAfter === "number") return `ส่งคำขอถี่เกินไป รออีก ${Math.max(1, Math.ceil(extra.retryAfter / 1000))} วินาที`;
  return ERR[code] ?? "ทำรายการเพื่อนไม่สำเร็จ";
}
export function friendOkText(what: string, name?: string): string {
  const n = name ? ` ${name}` : "";
  switch (what) {
    case "sent": return `ส่งคำขอเป็นเพื่อนถึง${n} แล้ว`;
    case "auto_accepted": return `คุณกับ${n} เป็นเพื่อนกันแล้ว (เขาส่งคำขอมาก่อน)`;
    case "accepted": return `เป็นเพื่อนกับ${n} แล้ว`;
    case "declined": return "ปฏิเสธคำขอแล้ว";
    case "removed": return name ? `ลบ ${name} ออกจากเพื่อนแล้ว` : "ลบแล้ว";
    default: return "";
  }
}

// ชื่ออาชีพ (id ตรงกับ shared/classNames ของระบบอาชีพ — ที่นี่ใส่สำเนาเล็ก ๆ เพราะฐานนี้ยังไม่มีไฟล์นั้น · id ที่ไม่รู้จักแสดงตามที่ server ส่ง)
const CLASS_TH: Record<string, string> = { muay: "นักมวยไทย", gun: "พลแม่นปืน", mage: "นักบุญ", twinblade: "นักดาบคู่" };
export const classLabel = (cls: string | undefined): string => (cls ? CLASS_TH[cls] ?? cls : "");

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

export type NameCheck = { ok: true; name: string } | { ok: false; reason: string };
/** ตรวจชื่อที่พิมพ์ก่อนส่ง friend_request (server ตรวจซ้ำและตัดสินจริง) · ถ้าเขาส่งคำขอมาก่อนแล้ว ยังส่งได้ — server ถือเป็นการตอบรับอัตโนมัติ */
export function checkFriendName(text: string, myName: string, st: FriendState | null): NameCheck {
  const name = text.trim();
  if (!name) return { ok: false, reason: "พิมพ์ชื่อตัวละครที่จะขอเป็นเพื่อน" };
  if (!NAME_RE.test(name)) return { ok: false, reason: "ชื่อต้องยาว 2–16 ตัว ใช้ได้เฉพาะตัวอักษร ตัวเลข และ _" };
  if (same(name, myName)) return { ok: false, reason: "เพิ่มตัวเองเป็นเพื่อนไม่ได้" };
  if (st?.friends.some((f) => same(f.name, name))) return { ok: false, reason: "เป็นเพื่อนกันอยู่แล้ว" };
  if (st?.outgoing.some((f) => same(f.name, name))) return { ok: false, reason: "ส่งคำขอไปแล้ว รอเขาตอบรับ" };
  return { ok: true, name };
}

export type Relation = "none" | "friend" | "sent" | "incoming";
export function relationOf(st: FriendState | null, name: string): Relation {
  if (st?.friends.some((f) => same(f.name, name))) return "friend";
  if (st?.outgoing.some((f) => same(f.name, name))) return "sent";
  if (st?.incoming.some((f) => same(f.name, name))) return "incoming";
  return "none";
}

export const MAX_NEARBY = 30;
/** ผู้เล่นในแมพที่ขอเป็นเพื่อนได้ตอนนี้: ตัดตัวเอง · ตัดคนที่เป็นเพื่อน/ส่งคำขอไปแล้ว/ส่งมาแล้ว · ตัดชื่อซ้ำ · เรียงชื่อ · จำกัดจำนวน */
export function nearbyCandidates(names: readonly string[], myName: string, st: FriendState | null, max = MAX_NEARBY): string[] {
  const seen = new Set<string>(), out: string[] = [];
  for (const raw of names) {
    const n = (raw ?? "").trim(), k = n.toLowerCase();
    if (!n || same(n, myName) || seen.has(k) || relationOf(st, n) !== "none") continue;
    seen.add(k); out.push(n);
  }
  return out.sort((a, b) => a.localeCompare(b, "th")).slice(0, Math.max(0, max));
}

/** ป้ายแจ้งจำนวนคำขอค้าง (ตัวเลขที่ปุ่มในเมนู): 0 = ไม่แสดง · มากกว่า 99 แสดง 99+ */
export const badgeText = (st: FriendState | null): string | null => { const n = st?.incoming.length ?? 0; return n <= 0 ? null : n > 99 ? "99+" : String(n); };

export interface FriendRow { id: string; name: string; level: number; online: boolean; cls: string; sub: string; tip: string; }
/** แถวเพื่อน: ออนไลน์ = แสดงแมพ (ถ้ารู้) · ออฟไลน์ = "ออฟไลน์" และไม่แสดงแมพ */
export function friendRows(st: FriendState | null, mapNameOf: (id: string | null) => string): FriendRow[] {
  return (st?.friends ?? []).map((f: FriendView) => {
    const cls = classLabel(f.cls);
    const where = f.online ? (f.map ? mapNameOf(f.map) || "ออนไลน์" : "กำลังย้ายแมพ") : "ออฟไลน์";
    return { id: f.id, name: f.name, level: f.level, online: f.online, cls, sub: [cls, where].filter(Boolean).join(" · "), tip: `${f.name} · Lv.${f.level}${cls ? ` · ${cls}` : ""} · ${where}` };
  });
}

/** ปุ่ม "ชวนเข้าปาร์ตี้" ของเพื่อนแต่ละคน: ออฟไลน์ = ปิด · เราเป็นสมาชิกที่ไม่ใช่หัวหน้า/ปาตี้เต็ม = ปิดพร้อมเหตุผล (ตรงกับ server) · อยู่ปาตี้เดียวกันแล้ว = ปิด */
export function partyInviteState(f: { id: string; online: boolean }, party: PartyView | null, myId: string): { disabled: boolean; label: string; reason?: string } {
  if (!f.online) return { disabled: true, label: "ชวนเข้าปาร์ตี้", reason: "เพื่อนออฟไลน์" };
  if (party?.members.some((m) => m.id === f.id)) return { disabled: true, label: "อยู่ในปาร์ตี้แล้ว", reason: "อยู่ในปาร์ตี้ของคุณแล้ว" };
  const c = canInvite(party, myId);
  if (!c.ok) return { disabled: true, label: "ชวนเข้าปาร์ตี้", reason: c.reason };
  return { disabled: false, label: "ชวนเข้าปาร์ตี้" };
}

/** กันกดชวนรัวคนเดิม (ตรงกับอายุคำเชิญปาตี้ฝั่ง server) */
export function cooldownLeft(sentAt: Readonly<Record<string, number>>, id: string, now: number, ttl: number): number {
  const t = sentAt[id]; return t === undefined ? 0 : Math.max(0, t + ttl - now);
}

/** ลายเซ็นของสิ่งที่แผงแสดง — ไม่เปลี่ยน = ไม่ต้องวาดใหม่ (ช่องพิมพ์ชื่อและโฟกัสไม่หลุดตอนรีเฟรช) */
export function panelSig(st: FriendState | null, nearby: readonly string[], cooling: readonly string[], party: PartyView | null, myMap: string | null, disabled: boolean): string {
  return [disabled ? "off" : "on", JSON.stringify(st), nearby.join("|"), [...cooling].sort().join("|"), party ? `${party.leader}:${party.members.map((m) => m.id).join(",")}` : "-", myMap ?? "-"].join("#");
}

// ---------------- ชวนเข้าปาร์ตี้ (สำเนาเล็กของกติกา/ข้อความในโมเดลปาร์ตี้ ดูหมายเหตุด้านบน) ----------------
function canInvite(party: PartyView | null, myId: string): { ok: true } | { ok: false; reason: string } {
  if (!party) return { ok: true };
  if (party.leader !== myId) return { ok: false, reason: "เฉพาะหัวหน้า" };
  if (party.members.length >= PARTY_MAX) return { ok: false, reason: `เต็ม ${PARTY_MAX} คน` };
  return { ok: true };
}
const PARTY_ERR: Record<PartyErrorCode, string> = {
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
/** ข้อความสั้น ๆ เมื่อ server ตอบ party_error ของการชวนจากแผงเพื่อน (เมื่อไม่ได้เปิด UI ปาร์ตี้ที่แสดงข้อความนี้เอง) */
export function partyInviteErrorText(code: PartyErrorCode, extra?: Record<string, unknown>): string {
  if (code === "RATE_LIMITED" && typeof extra?.retryAfter === "number") return `เชิญถี่เกินไป รออีก ${Math.max(1, Math.ceil(extra.retryAfter / 1000))} วินาที`;
  return PARTY_ERR[code] ?? "ทำรายการปาตี้ไม่สำเร็จ";
}
