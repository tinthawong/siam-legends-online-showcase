// ชุดสกิลที่ใส่ช่อง (ผู้ใช้สั่ง 2026-10-22 "เลือกสกิลใส่สล็อตได้แค่ 6 บัฟได้แค่ 2"): สกิลโจมตี (kind active) ≤ 6 · บัฟ (kind buff) ≤ 2 · พาสซีฟไม่นับ
// server ใช้ได้เฉพาะสกิลในชุด (กดเองและบอท · MapRoom.learnedLevel) · ไฟล์ล้วน ไม่มี I/O ใช้ร่วม client/server

export const LOADOUT_ATTACK = 6;
export const LOADOUT_BUFF = 2;
export type LoadKind = "attack" | "buff";
/** บัฟที่ใส่ช่องสกิลโจมตี (ปุ่มกดแยก ไม่กินช่องบัฟ · ผู้ใช้สั่ง 2026-10-29 "ผียักษ์เป็นปุ่มกดสกิลแยก") */
export const LOADOUT_AS_ATTACK: ReadonlySet<string> = new Set(["shaman_v3_s1"]);
export const loadKindOf = (kind: string, id?: string): LoadKind | null => (id && LOADOUT_AS_ATTACK.has(id) ? "attack" : kind === "buff" ? "buff" : kind === "active" ? "attack" : null);
/** ช่องบัฟตามอาชีพ (ผู้ใช้สั่ง 2026-10-26 "พระใช้บัฟได้ 4 บัฟ") · อาชีพอื่น = LOADOUT_BUFF */
export const LOADOUT_BUFF_OF: Readonly<Record<string, number>> = { mage: 4 };
/** buffExtra = ช่องบัฟเพิ่ม (จุติครั้งที่ 4 +1 · shared/rebirthConfig.ts) */
export const loadCap = (k: LoadKind, cls?: string | null, buffExtra = 0): number => (k === "buff" ? (LOADOUT_BUFF_OF[cls ?? ""] ?? LOADOUT_BUFF) + buffExtra : LOADOUT_ATTACK);

/**
 * ชุดที่ใช้จริง: saved = ที่ผู้เล่นตั้งไว้ (ไม่มี = ยังไม่เคยตั้ง) · learned = สกิลที่เรียนแล้วและใช้ได้ เรียงตามลำดับค่าเริ่มต้น
 * ตัดตัวที่ไม่ได้เรียน/ซ้ำ/เกินโควตา แล้วเติมช่องที่ว่างด้วยสกิลที่เรียนแล้วแต่ยังไม่อยู่ในชุด (ขั้นสูงก่อน) ยกเว้นที่อยู่ใน off (เรียนสกิลใหม่ = เข้าช่องว่างเอง · ช่องเต็ม = ต้องสลับเอง)
 */
export function effectiveLoadout(saved: readonly unknown[] | undefined, learned: readonly { id: string; kind: string; tier?: number }[], off: readonly string[] = [], cls?: string | null, buffExtra = 0): string[] {
  const kindOf = new Map(learned.map((d) => [d.id, loadKindOf(d.kind, d.id)]));
  const out: string[] = [];
  const n: Record<LoadKind, number> = { attack: 0, buff: 0 };
  const push = (id: unknown, to: string[] = out) => {
    if (typeof id !== "string") return;
    const k = kindOf.get(id);
    if (!k || out.includes(id) || to.includes(id) || n[k] >= loadCap(k, cls, buffExtra)) return;
    to.push(id); n[k]++;
  };
  (saved ?? []).forEach((id) => push(id));
  // เติมช่องว่าง: ขั้นสูงก่อน (tier มาก = สกิลสาย Lv.100 / ขั้น 2 Lv.60) · ทุกอาชีพมีสกิลโจมตีพื้นฐาน 6 ท่าเต็มโควตาพอดี
  // เดิมเติมตามลำดับข้อมูล (พื้นฐานก่อน) → สกิลสายไม่เคยได้เข้าช่อง กดเอง/บอทใช้ไม่ได้ (ผู้เล่นดาบคู่แจ้ง 2026-11-05: แทงเงาพิษ/ฟันเลือดไหลไม่หยุดไม่ขึ้นในช่อง)
  const fill: string[] = [];
  learned.map((d, i) => ({ d, i })).sort((a, b) => (b.d.tier ?? 0) - (a.d.tier ?? 0) || a.i - b.i)
    .forEach(({ d }) => { if (!off.includes(d.id)) push(d.id, fill); });   // off = สกิลที่ผู้เล่นเอาออกจากช่องเอง (ไม่เติมกลับอัตโนมัติ · เรียนสกิลใหม่ยังเข้าช่องว่างเอง)
  learned.forEach((d) => { if (fill.includes(d.id)) out.push(d.id); });   // ลำดับในช่อง (คีย์ลัด) ยังตามลำดับเดิม
  return out;
}

/** แยกเป็นช่องโจมตี/บัฟตามลำดับ (แถบสกิล: โจมตี 6 ช่องแรก แล้วบัฟ 2 ช่อง) */
export const splitLoadout = (ids: readonly string[], kindOf: (id: string) => string | undefined): { attack: string[]; buff: string[] } => ({
  attack: ids.filter((id) => loadKindOf(kindOf(id) ?? "", id) === "attack"),
  buff: ids.filter((id) => loadKindOf(kindOf(id) ?? "", id) === "buff"),
});

/**
 * ปุ่ม "ใส่สกิลสายแทนสกิลพื้นฐาน" (ผู้เล่นแจ้ง 2026-11-05: ชุดที่บันทึกไว้เต็มด้วยสกิลขั้น 1–2 สกิลสายเข้าช่องไม่ได้)
 * ต่อชนิด (โจมตี/บัฟ): เก็บสกิลที่ tier สูงสุดไว้ตามโควตา · สกิลเดิมที่ยังอยู่คงช่องเดิม ช่องของตัวที่ถูกแทนให้ตัวใหม่ (tier สูงก่อน)
 */
export function promoteHighTier(ids: readonly string[], learned: readonly { id: string; kind: string; tier?: number }[], cls?: string | null, buffExtra = 0): string[] {
  const by = new Map(learned.map((d, i) => [d.id, { d, i }]));
  const cur = ids.filter((id) => by.has(id));
  const out: string[] = [];
  for (const k of ["attack", "buff"] as const) {
    const of = (id: string) => loadKindOf(by.get(id)!.d.kind, id) === k;
    const rank = (id: string) => [-(by.get(id)!.d.tier ?? 0), by.get(id)!.i] as const;
    const cmp = (a: string, b: string) => { const x = rank(a), y = rank(b); return x[0] - y[0] || x[1] - y[1]; };
    const all = learned.map((d) => d.id).filter(of).sort(cmp), keep = new Set(all.slice(0, loadCap(k, cls, buffExtra)));
    const slots = cur.filter(of);
    const incoming = all.filter((id) => keep.has(id) && !slots.includes(id));
    const next = slots.map((id) => (keep.has(id) ? id : incoming.shift())).filter((x): x is string => !!x);
    out.push(...next, ...incoming);
  }
  return out;
}
/** สกิลที่ promoteHighTier จะใส่เพิ่ม (ว่าง = ไม่ต้องแสดงปุ่ม) */
export const promotable = (ids: readonly string[], learned: readonly { id: string; kind: string; tier?: number }[], cls?: string | null, buffExtra = 0): string[] =>
  promoteHighTier(ids, learned, cls, buffExtra).filter((id) => !ids.includes(id));

/**
 * ใส่ชุดสกิลที่บันทึกไว้ (preset): ชุดเก่ามีสกิลที่ไม่ได้เรียนแล้ว (รีเซ็ตสกิล/เปลี่ยนสาย) = ตัดออกแล้วเติมช่องที่ว่างด้วยสกิลที่เรียนแล้ว (ขั้นสูงก่อน)
 * ผู้เล่นแจ้ง 2026-11-18: รีเซ็ตเปลี่ยนสายแล้วกดชุดเก่า ชุดเหลือบัฟ 1 ท่า สกิลสายใหม่ไม่อยู่ในช่อง = ใช้ไม่ได้ · ชุดที่สกิลยังเรียนอยู่ครบ = ใส่ตามเดิมทุกช่อง
 */
export function presetLoadout(ids: readonly string[], learned: readonly { id: string; kind: string; tier?: number }[], cls?: string | null, buffExtra = 0): string[] {
  const have = new Set(learned.filter((d) => loadKindOf(d.kind, d.id)).map((d) => d.id)), kept = ids.filter((id) => have.has(id));
  return kept.length === ids.length ? [...ids] : effectiveLoadout(kept, learned, [], cls, buffExtra);
}
