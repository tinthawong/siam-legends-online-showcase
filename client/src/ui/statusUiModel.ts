// โมเดลแสดงสถานะ (ล้วน ไม่แตะ DOM/Phaser): server ส่ง "เหลืออีกกี่ ms ณ ตอนส่ง" → เก็บเวลาหมดตามนาฬิกาเครื่อง (ไม่ใช้เวลา server) แล้วนับถอยหลังเอง
// หน้าจอ "แสดงผล" อย่างเดียว ไม่คำนวณผลของสถานะ · ชื่อบัฟของสกิลมากับข้อความ fx/cast จาก server (nm/name) — client ไม่มีตารางสกิลเอง (ไม่ลาก skills.json เข้า bundle)
import type { StatusWire } from "../../../shared/statusModel";
import { isDebuffKind } from "../../../shared/effectConfig";

export const DEBUFF_NAME: Record<string, string> = { stun: "มึน", slow: "ช้า", poison: "พิษ", armor_break: "เกราะแตก", silence: "ใบ้", heal_cut: "ฮีลลด", root: "ตรึงขา", hit_down: "ความแม่นลด", bleed: "เลือดไหล", burn: "ติดไฟ" };

export const labelOf = (k: string, nm?: string): string => DEBUFF_NAME[k] ?? (typeof nm === "string" && nm ? nm : "บัฟ");
export const isDebuff = (k: string): boolean => isDebuffKind(k);

/** ic = iconId ของสกิลที่ server ส่งมา (บัฟจากเพื่อนต่างอาชีพ) · by = ชื่อผู้ร่าย (เฉพาะบัฟที่คนอื่นให้) */
export interface Chip { k: string; label: string; debuff: boolean; sec: number; frac: number; n: number; ic?: string; by?: string; md?: string }
interface Rec { until: number; total: number; n: number; nm?: string; ic?: string; by?: string; md?: string }

/** สถานะของ entity ทุกตัวที่รู้ (id → ชนิด → เวลาหมด) */
export class StatusBook {
  private m = new Map<string, Map<string, Rec>>();
  /** รับรายการทั้งชุดจาก server (ว่าง = ล้าง) · total = ระยะเวลาเต็มที่เคยเห็นของชนิดนั้น (ไว้ทำแถบ) */
  set(id: string, list: readonly StatusWire[] | undefined, now: number) {
    const old = this.m.get(id), next = new Map<string, Rec>();
    for (const s of list ?? []) {
      if (!s || typeof s.k !== "string" || !(Number(s.ms) > 0)) continue;
      const ms = Number(s.ms), prev = old?.get(s.k);
      next.set(s.k, { until: now + ms, total: Math.max(ms, prev && prev.until > now ? prev.total : 0), n: s.n && s.n > 1 ? s.n : 1, nm: typeof s.nm === "string" ? s.nm.slice(0, 40) : undefined,
        ic: typeof s.ic === "string" && /^[\w-]{1,64}$/.test(s.ic) ? s.ic : undefined, by: typeof s.by === "string" && s.by ? s.by.slice(0, 24) : undefined, md: typeof s.md === "string" && s.md ? s.md.slice(0, 80) : undefined });
    }
    if (next.size) this.m.set(id, next); else this.m.delete(id);
  }
  drop(id: string) { this.m.delete(id); }
  clear() { this.m.clear(); }
  has(id: string) { return this.m.has(id); }
  ids(): string[] { return [...this.m.keys()]; }
  /** ชิปตอนนี้ (ตัดที่หมดเวลา · เรียง: ดีบัฟก่อน แล้วบัฟ · ในกลุ่มเรียงตามเวลาเหลือน้อย→มาก) */
  chips(id: string, now: number): Chip[] {
    const r = this.m.get(id);
    if (!r) return [];
    const out: Chip[] = [];
    for (const [k, v] of r) {
      const left = v.until - now;
      if (left <= 0) { r.delete(k); continue; }
      out.push({ k, label: labelOf(k, v.nm), debuff: isDebuff(k), sec: Math.ceil(left / 1000), frac: Math.max(0, Math.min(1, left / v.total)), n: v.n, ...(v.ic ? { ic: v.ic } : {}), ...(v.by ? { by: v.by } : {}), ...(v.md ? { md: v.md } : {}) });
    }
    if (!r.size) this.m.delete(id);
    return out.sort((a, b) => Number(b.debuff) - Number(a.debuff) || a.sec - b.sec || (a.k < b.k ? -1 : 1));
  }
}

/** ข้อความบนชิป: "ชื่อ ×ชั้น วินาที" (ชั้นเดียวไม่แสดง ×) · short = ไม่ใส่วินาที */
export const chipText = (c: Chip, short = false): string => `${c.label}${c.n > 1 ? ` ×${c.n}` : ""}${short ? "" : ` ${c.sec}`}`;
