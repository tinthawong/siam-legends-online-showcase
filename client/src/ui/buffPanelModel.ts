// โมเดลหน้าต่าง "บัฟที่กำลังมีผล" (ล้วน ไม่แตะ DOM): รวมทุกอย่างที่มีผลกับตัวเองเป็นรายการเดียว
// แสดงผลอย่างเดียว: ค่าจริงคิดที่ server ทั้งหมด (MapRoom) · ข้อมูลมาจากสิ่งที่ client มีอยู่แล้ว (ชิปสถานะ · perks · ป้ายกิจกรรม/บัตร/VIP · ช่อง PK)
import type { Chip } from "./statusUiModel";
import { perkParts, type PerkWire } from "../../../shared/perkModel";

export interface Boost { mult: number; until: number }
export interface BuffPanelInput {
  /** Date.now() ของเครื่อง */
  now: number;
  /** นาฬิกา server − นาฬิกาเครื่อง (ms) · เวลาของกิจกรรม/VIP เป็นเวลา server */
  skew: number;
  /** ชิปบัฟ/ดีบัฟของตัวเอง (StatusBook.chips) */
  skills: readonly Chip[];
  perks: readonly PerkWire[];
  expEvent?: Boost; dropEvent?: Boost;
  /** บัตร EXP / บัตรดรอป: เวลาหมดตามนาฬิกาเครื่อง (0 = ไม่มี) */
  expTicketUntil: number; dropTicketUntil: number;
  /** บัตร VIP: เวลาหมดตามนาฬิกา server (0 = ไม่มี) */
  vipUntil: number;
  pk: boolean;
  /** ค่าคงที่จาก shared (ส่งเข้ามาให้เทสต์ได้โดยไม่ต้องรู้ค่าจริง) */
  pct: { expTicket: number; dropTicketMult: number; vipExp: number; vipDrop: number; vipMoney: number; pkExp: number; pkDrop: number };
}
export type RowGroup = "debuff" | "skill" | "card" | "vip" | "event" | "pk" | "guild" | "wing";
export interface BuffRow { group: RowGroup; key: string; name: string; value: string; time: string; sub?: string; ic?: string; skillKey?: string }

const NEVER = 365 * 86_400_000;   // กิจกรรมไม่มีกำหนดหมด (until ไกลเกิน 1 ปี) เหมือนป้ายกิจกรรม
const pad = (n: number) => String(n).padStart(2, "0");
/** เวลาเหลือ: ไม่ถึงนาที = "N วิ" · ไม่ถึงชั่วโมง = นาที:วินาที · ไม่ถึงวัน = ชม.:นาที:วินาที · เกิน = "D วัน H ชม." */
export function fmtLeft(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  if (s < 60) return `${s} วิ`;
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  if (d > 0) return `${d} วัน ${h} ชม.`;
  return h > 0 ? `${h}:${pad(m)}:${pad(r)}` : `${m}:${pad(r)}`;
}

/** แถวทั้งหมด เรียงตามหมวด: ดีบัฟ → บัฟสกิล → บัตร → VIP → กิจกรรม → ช่อง PK → กิลด์ → ปีก */
export function buildBuffRows(i: BuffPanelInput): BuffRow[] {
  const out: BuffRow[] = [], srv = i.now + i.skew;
  for (const c of i.skills) {
    out.push({ group: c.debuff ? "debuff" : "skill", key: `s:${c.k}`, name: c.label, value: [c.md, c.n > 1 ? `×${c.n}` : ""].filter(Boolean).join(" · "), time: fmtLeft(c.sec * 1000),
      ...(c.by ? { sub: `จาก ${c.by}` } : {}), ...(c.ic ? { ic: c.ic } : {}), skillKey: c.k });
  }
  const expT = i.expTicketUntil - i.now, dropT = i.dropTicketUntil - i.now;
  const evDropOn = !!i.dropEvent && i.dropEvent.mult > 1 && i.dropEvent.until > srv;
  if (expT > 0) out.push({ group: "card", key: "c:exp", name: "บัตร EXP", value: `EXP +${i.pct.expTicket}%`, time: fmtLeft(expT), sub: "บัตรรายชั่วโมงนับเฉพาะตอนออนไลน์ · บัตรรายวันนับเวลาจริง" });
  if (dropT > 0) out.push({ group: "card", key: "c:drop", name: "บัตรดรอป", value: `ดรอป x${i.pct.dropTicketMult}`, time: fmtLeft(dropT), ...(evDropOn ? { sub: "ไม่ซ้อนกับกิจกรรมดรอป (ใช้ค่าที่สูงกว่า)" } : {}) });
  const vip = i.vipUntil - srv;
  if (vip > 0) out.push({ group: "vip", key: "vip", name: "VIP", value: `EXP +${i.pct.vipExp}% · ดรอป +${i.pct.vipDrop}% · เบี้ย +${i.pct.vipMoney}%`, time: fmtLeft(vip), sub: "ดรอปไม่มีผลในดันเจี้ยน" });
  for (const [k, nm, b] of [["exp", "กิจกรรม EXP", i.expEvent], ["drop", "กิจกรรมดรอป", i.dropEvent]] as const) {
    if (!b || !(b.mult > 1) || b.until <= srv) continue;
    const left = b.until - srv;
    out.push({ group: "event", key: `e:${k}`, name: nm, value: `${k === "exp" ? "EXP" : "ดรอป"} x${b.mult}`, time: left > NEVER ? "ไม่มีกำหนด" : fmtLeft(left), sub: "ทั้งเซิร์ฟเวอร์" });
  }
  if (i.pk) out.push({ group: "pk", key: "pk", name: "ช่อง PK", value: `EXP x${i.pct.pkExp} · ดรอป x${i.pct.pkDrop}`, time: "ขณะอยู่ช่องนี้" });
  for (const p of i.perks) {
    const parts = perkParts(p);
    if (!parts.length) continue;
    out.push({ group: p.k, key: `p:${p.k}`, name: p.nm, value: parts.join(" · "), time: p.k === "wing" ? "ตลอดที่สวม" : "ถาวร", ...(p.k === "guild" ? { sub: "ขณะอยู่ในกิลด์" } : {}) });
  }
  return out;
}

/** ข้อความสั้นบนชิปของ perk: ส่วนแรก ตัดช่องว่าง (เช่น "EXP+5%") + "…" เมื่อมีหลายส่วน */
export function perkChipText(p: PerkWire): string {
  const parts = perkParts(p);
  return parts.length ? parts[0].replace(/\s+/g, "") + (parts.length > 1 ? "…" : "") : "";
}
