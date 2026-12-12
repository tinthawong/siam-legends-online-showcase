// กล่องเควสแบบใหม่ (ค่าเริ่มต้น · ?questui=0 = กล่องเดิม) — โมเดลล้วน (ไม่มี DOM/CSS): ตัดสินว่าแต่ละแถวเควสมีปุ่มอะไร ข้อความอะไร และเควสไหนเป็น "ตัวที่เลือก"
// ข้อมูลและ event ทั้งหมดมาจาก questAuto.ts เดิม (log / state / deps) — ที่นี่ไม่แก้ตรรกะเควส ปุ่มและเงื่อนไขตรงกับ renderTrack เดิมทุกกรณี
//   นำไป = บอทพาทำเควส (startBot) · ไป = เดินไปโซน/NPC (go) · ไปทางออก = เดินไปใกล้ทางออกของแมพที่เควสอยู่ (goExit) · รับรางวัล/รับเควส ส่ง quest_claim/quest_accept ทางเดิม

/** ready = ครบรอรับรางวัล · doing = กำลังทำ · offer = server เสนอ ยังไม่รับ */
export type RowState = "ready" | "doing" | "offer";

export interface TrackerRow {
  id: string;
  name: string;
  state: RowState;
  /** ข้อความใต้ชื่อ เช่น "กำจัดกบบัว" · "อยู่ที่ทุ่งนาริมคลอง" (เควสอยู่คนละแมพ) · "คุยกับลุงทิศ" */
  objective: string;
  cur: number;
  total: number;
  /** เควสคุย (talk) ไม่มีตัวนับ ไม่มีสถานะ "ครบ" ต้องไปคุย NPC */
  talk: boolean;
  /** เควสนี้อยู่คนละแมพกับที่ยืนอยู่ (ปุ่ม "ไปทางออก") */
  away: boolean;
  /** กำลังรอ server ตอบ (กดรับ/รับรางวัลไปแล้ว) */
  busy: boolean;
  /** รับรางวัลไม่ได้เพราะกระเป๋าเต็ม */
  full: boolean;
  /** บอทกำลังทำเควสนี้อยู่ (ปุ่ม "หยุดบอท") */
  bot: boolean;
  /** เควสที่ต้องเดินไปรับที่ NPC เอง (ไม่เด้งรับระยะไกล) */
  viaNpc: boolean;
}

export type ActionKind = "claim" | "accept" | "goNpc" | "goExit" | "go" | "startBot" | "stopBot";
export interface ButtonSpec {
  action: ActionKind;
  label: string;
  /** p = ปุ่มหลักสีทอง · claim = ปุ่มหลักสีเขียว (รับรางวัล) + glow · s = ปุ่มรอง */
  kind: "p" | "claim" | "s";
  disabled: boolean;
}

/** ปุ่มของแถวที่เลือก (เรียงซ้าย→ขวา) — ตรงกับกิ่งเงื่อนไขใน questAuto.renderTrack เดิมทุกกิ่ง */
export function buttonsFor(r: TrackerRow): ButtonSpec[] {
  if (r.state === "ready") {
    return [{ action: "claim", kind: "claim", disabled: r.busy || r.full, label: r.busy ? "กำลังรับ…" : r.full ? "กระเป๋าเต็ม" : "รับรางวัล" }];
  }
  if (r.state === "offer") {
    if (r.viaNpc) return [{ action: "goNpc", kind: "p", disabled: false, label: "ไปรับเควส" }];
    return [{ action: "accept", kind: "p", disabled: r.busy, label: r.busy ? "กำลังรับ…" : "รับเควส" }];
  }
  if (r.away) return [{ action: "goExit", kind: "s", disabled: false, label: "ไปทางออก" }];
  if (r.talk) return [{ action: "go", kind: "s", disabled: false, label: "ไป" }];
  if (r.bot) return [{ action: "stopBot", kind: "s", disabled: false, label: "หยุดบอท" }];
  return [{ action: "startBot", kind: "p", disabled: false, label: "นำไป" }, { action: "go", kind: "s", disabled: false, label: "ไป" }];
}

/** ป้ายริบบิ้นของแถวที่เลือก: ครบ = "สำเร็จ" · เควสใหม่ที่ยังไม่รับ = "เควสใหม่" · นอกนั้นไม่มี */
export function ribbonFor(r: TrackerRow): { text: string; tone: "done" | "new" } | null {
  if (r.state === "ready") return { text: "สำเร็จ", tone: "done" };
  if (r.state === "offer") return { text: "เควสใหม่", tone: "new" };
  return null;
}

/** ตัวบอกท้ายแถวย่อ: ครบ = "✓ ครบ" · เควสใหม่ = "ใหม่" · เควสคุย = "คุย" · นอกนั้น n/m */
export function compactTag(r: TrackerRow): { text: string; tone: "ok" | "new" | "cnt" } {
  if (r.state === "ready") return { text: "✓ ครบ", tone: "ok" };
  if (r.state === "offer") return { text: "ใหม่", tone: "new" };
  if (r.talk) return { text: "คุย", tone: "cnt" };
  return { text: `${r.cur}/${r.total}`, tone: "cnt" };
}

export const progressPct = (r: TrackerRow): number => (r.state === "ready" ? 100 : Math.max(0, Math.min(100, Math.round((r.cur / Math.max(1, r.total)) * 100))));

/** ข้อความหัวกล่องเมื่อยังไม่มีเควส (กล่องจริงซ่อนเมื่อไม่มีแถว — ข้อความนี้ใช้ในหน้าพรีวิวและเผื่อไว้) */
export const EMPTY_TEXT = "ยังไม่มีเควสที่รับอยู่";

/** manual = เควสที่ผู้ใช้แตะเลือกเอง (ล็อกไว้: เควสที่เพิ่งครบจะไม่แย่งตัวนี้) */
export interface SelectionState { selected: string | null; ready: string[]; manual?: string | null }

/** ตัวเลขบนหัวกล่อง: มีเควสที่ต้องจัดการ (ครบรอรับรางวัล/เควสใหม่ที่ยังไม่รับ) = เลขนั้น + สีเตือน · ไม่มี = จำนวนเควสทั้งหมด */
export function badgeOf(rows: readonly TrackerRow[]): { n: number; attn: boolean } {
  const attn = rows.filter((r) => r.state !== "doing").length;
  return attn > 0 ? { n: attn, attn: true } : { n: rows.length, attn: false };
}
/**
 * เลือกแถวที่แสดงเต็ม: ผู้ใช้แตะเลือกเอง = ล็อกตัวนั้น (manual) · เควสที่เพิ่ง "ครบ" ดึงขึ้นมาแสดงเต็มเพื่อให้เห็นปุ่มรับรางวัล
 * **แต่ไม่แย่งตัวที่ผู้ใช้เลือกเอง** (ยังอยู่ในรายการ = ตัวนั้นยังคงแสดงเต็ม ส่วนตัวที่ครบเป็นแถวย่อ "✓ ครบ" ให้แตะเอง) ·
 * ไม่มีตัวที่เลือก/ตัวที่เลือกหายไป = แถวแรก (แถวถูกเรียง ครบ → กำลังทำ → เสนอใหม่ โดย questAuto) · ไม่มีแถว = null
 */
export function nextSelection(rows: readonly TrackerRow[], prev: SelectionState, userPicked: string | null = null): SelectionState {
  const ready = rows.filter((r) => r.state === "ready").map((r) => r.id);
  if (!rows.length) return { selected: null, ready, manual: null };
  const has = (id: string | null | undefined): id is string => !!id && rows.some((r) => r.id === id);
  if (has(userPicked)) return { selected: userPicked, ready, manual: userPicked };
  const manual = has(prev.manual) ? prev.manual : null;   // ตัวที่ผู้ใช้เลือกเองหายไป (ส่งแล้ว/เปลี่ยนแมพ) = เลิกล็อก
  if (manual) return { selected: manual, ready, manual };
  const newlyReady = ready.find((id) => !prev.ready.includes(id));
  if (newlyReady) return { selected: newlyReady, ready, manual: null };
  if (has(prev.selected)) return { selected: prev.selected, ready, manual: null };
  return { selected: rows[0].id, ready, manual: null };
}

/** กล่องเควสแบบใหม่เป็นค่าเริ่มต้น · ?questui=0 = กลับไปใช้กล่องเดิม (ทางถอย) · ไม่ใส่/=2/ค่าอื่น = ใช้แบบใหม่ (เหมือน ?worldmap=0) */
export const questUiEnabled = (search: string): boolean => {
  try { return new URLSearchParams(search).get("questui") !== "0"; } catch { return true; }
};
