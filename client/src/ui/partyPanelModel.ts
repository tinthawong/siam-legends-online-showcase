// โมเดลล้วนของแผง "ปาร์ตี้" (เปิดจากปุ่มในเมนูมุมขวาบน · ?party=1) — ไม่มี DOM ไม่มี network · เทสต์ tools/test_party_panel.ts
// ใช้ข้อความเดิมของปาตี้เท่านั้น (party_invite {name} / party_leave) ไม่มีข้อความ WS ใหม่
import { NAME_RE } from "../../../shared/constants";
import { PARTY_INVITE_TTL_MS } from "../../../shared/chatConfig";
import type { PartyView } from "../../../shared/protocol";

export const MAX_NEARBY = 40;   // รายชื่อผู้เล่นในแมพที่แสดงสูงสุด (แมพเต็มก็ไม่ล้นแผง)
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();   // server ไม่สนตัวพิมพ์ใหญ่/เล็กของชื่อ

/** ผู้เล่นอื่นในแมพนี้ที่ชวนได้: ตัดตัวเอง · ตัดคนที่อยู่ในปาตี้เราแล้ว · ตัดชื่อซ้ำ/ว่าง · เรียงชื่อ · จำกัดจำนวน */
export function nearbyList(names: readonly string[], myName: string, party: PartyView | null, max = MAX_NEARBY): string[] {
  const inParty = new Set((party?.members ?? []).map((m) => m.name.toLowerCase()));
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of names) {
    const n = (raw ?? "").trim(), k = n.toLowerCase();
    if (!n || same(n, myName) || inParty.has(k) || seen.has(k)) continue;
    seen.add(k); out.push(n);
  }
  return out.sort((a, b) => a.localeCompare(b, "th")).slice(0, Math.max(0, max));
}

export type NameCheck = { ok: true; name: string } | { ok: false; reason: string };
/** ตรวจชื่อที่พิมพ์ก่อนส่ง party_invite (server ตรวจซ้ำและตัดสินจริง: ออนไลน์ไหม/บล็อก/อยู่ปาตี้อื่น) */
export function checkNameInput(text: string, myName: string, party: PartyView | null): NameCheck {
  const name = text.trim();
  if (!name) return { ok: false, reason: "พิมพ์ชื่อผู้เล่นที่จะชวน" };
  if (!NAME_RE.test(name)) return { ok: false, reason: "ชื่อต้องยาว 2–16 ตัว ใช้ได้เฉพาะตัวอักษร ตัวเลข และ _" };
  if (same(name, myName)) return { ok: false, reason: "ชวนตัวเองไม่ได้" };
  if ((party?.members ?? []).some((m) => same(m.name, name))) return { ok: false, reason: "คนนี้อยู่ในปาตี้แล้ว" };
  return { ok: true, name };
}

/** กันกดชวนรัวคนเดิม: หลังส่งคำเชิญ ปุ่มของชื่อนั้นปิดจนคำเชิญหมดอายุ (30 วิ ตรงกับ server) · คืนเวลาที่เหลือ ms (0 = ชวนได้) */
export function inviteCooldownLeft(sentAt: Readonly<Record<string, number>>, name: string, now: number, ttl = PARTY_INVITE_TTL_MS): number {
  const t = sentAt[name.toLowerCase()];
  return t === undefined ? 0 : Math.max(0, t + ttl - now);
}
export const markInvited = (sentAt: Record<string, number>, name: string, now: number): void => { sentAt[name.toLowerCase()] = now; };
/** ล้างรายการที่พ้นเวลาแล้ว (ไม่ให้โตไม่จำกัด) */
export function pruneInvited(sentAt: Record<string, number>, now: number, ttl = PARTY_INVITE_TTL_MS): void {
  for (const k of Object.keys(sentAt)) if (now - sentAt[k] >= ttl) delete sentAt[k];
}

export type PanelMode = "party" | "solo";
export const panelMode = (party: PartyView | null): PanelMode => (party ? "party" : "solo");

/** ลายเซ็นของสิ่งที่แผงแสดง — ถ้าไม่เปลี่ยนไม่ต้องวาดรายการใหม่ (ช่องพิมพ์ชื่อและโฟกัสไม่หลุดระหว่างรีเฟรชทุกวินาที) */
export function panelSig(mode: PanelMode, nearby: readonly string[], party: PartyView | null, self: { hp: number; maxHp: number; level: number } | null, cooling: readonly string[]): string {
  const mem = (party?.members ?? []).map((m) => `${m.id}:${m.online ? 1 : 0}:${m.hp ?? "-"}:${m.maxHp ?? "-"}:${m.level}:${m.map ?? "-"}`).join(",");
  return [mode, party?.leader ?? "", mem, nearby.join("|"), self ? `${self.hp}/${self.maxHp}/${self.level}` : "-", [...cooling].sort().join("|")].join("#");
}
