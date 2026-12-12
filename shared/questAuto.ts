// ระบบเควสแบบ "เด้งเอง" — ตรรกะตัดสินที่ใช้ร่วมกัน (server ตัดสินจริง · client ใช้แสดงผลเท่านั้น)
// ค่าเริ่มต้นของเควสใหม่: auto_offer=true need_npc=false claim_remote=true · เควสเดิม (quests.json) คงแบบต้องคุย NPC ไม่เปลี่ยนพฤติกรรม
import type { QuestDef, QuestLog } from "./quests";
import { canAccept } from "./quests";

export type QuestErrorCode = "NOT_COMPLETE" | "ALREADY_CLAIMED" | "INVENTORY_FULL" | "BAD_REQUEST" | "RATE_LIMITED";

/** จำกัดอัตรา: quest_accept (แบบเด้งเอง) + quest_claim รวมกันไม่เกิน max ครั้งต่อ ms ต่อผู้เล่น (แบบเดียวกับ stat_batch) */
export const QUEST_AUTO_RATE = { max: 8, ms: 5_000 } as const;

/** เพดานช่องกระเป๋า (ชนิดไอเทมที่ต่างกัน) — null = ไม่จำกัด (ตอนนี้เกมยังไม่มีเพดาน รหัส INVENTORY_FULL จึงยังไม่ทริกเกอร์) */
export const INV_SLOT_LIMIT: number | null = null;

/** เควสนี้ควรเสนอ (เด้ง) ให้ผู้เล่นตอนนี้ไหม: เปิดใช้ · auto_offer · ไม่ต้องคุย NPC · รับได้ (เลเวล/เควสก่อนหน้า/ยังไม่เคยรับ) · อยู่แมพที่กำหนด */
export function offerable(q: QuestDef, level: number, log: QuestLog, mapId: string): boolean {
  if (!q.enabled || !q.autoOffer || q.needNpc) return false;
  if (q.offerWhen?.map && q.offerWhen.map !== mapId) return false;
  if (q.offerWhen?.minLevel && level < q.offerWhen.minLevel) return false;
  return canAccept(q, level, log);
}

/** รับรางวัลจากที่ไหนก็ได้ไหม (ไม่ต้องอยู่ใกล้ NPC): เปิดใช้ · claim_remote · ไม่ใช่เควสคุย (ต้องไปคุยกับเป้าหมายจริง) */
export const remoteClaimable = (q: QuestDef): boolean => q.enabled && q.claimRemote && q.type !== "talk";

/** ใส่ของรางวัลแล้วจำนวนชนิดไอเทมเกินเพดานไหม (เพดาน null = ไม่เกินเสมอ) */
export function wouldOverflow(inv: ReadonlyMap<string, number>, add: { item: string; count: number }[], limit: number | null = INV_SLOT_LIMIT): boolean {
  if (limit === null) return false;
  const kinds = new Set<string>();
  for (const [k, n] of inv) if (n > 0) kinds.add(k);
  for (const a of add) if (a.count > 0) kinds.add(a.item);
  return kinds.size > limit;
}
