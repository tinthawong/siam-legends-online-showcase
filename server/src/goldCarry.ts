// ทองยกยอดตอนย้ายไป VPS เปิด CBT (ผู้ใช้ยืนยัน 2026-10-18): ทองเริ่มต้นของบัญชี = ทองทั้งหมดที่เคยเติมด้วยเงินจริงบน Cloudflare (Stripe cs_live_)
// ข้อมูลอยู่ในตาราง gold_carry (migration 0040 · นำเข้าจากไฟล์ที่ export จาก D1) · เข้าตัวละครแรกที่บัญชีสร้าง ครั้งเดียวต่อบัญชี (claimed_at)
// ไม่มีตาราง (Cloudflare เดิม) / ไม่มีแถวของบัญชีนี้ = ไม่ทำอะไร
import type { PDb } from "./premiumStore";

/** เติมทองยกยอดให้ตัวละครที่เล่นอยู่ของบัญชี (แถว characters) · คืนจำนวนทองที่เติม (0 = ไม่มี/รับไปแล้ว) */
export async function claimGoldCarry(db: PDb, uid: string, now: number): Promise<number> {
  try {
    const row = await db.prepare("SELECT gold FROM gold_carry WHERE user_id = ? AND claimed_at = 0").bind(uid).first<{ gold: number }>();
    const gold = Math.floor(Number(row?.gold ?? 0));
    if (!(gold > 0)) return 0;
    // ทรานแซกชันเดียว: ทำเครื่องหมายรับแล้วด้วยรหัสสุ่มของรอบนี้ (เฉพาะแถวที่ยังไม่รับ) แล้วเติมทองเฉพาะเมื่อรหัสนั้นติดอยู่ — คำขอซ้ำ/ซ้อนกันไม่ได้ทองสองรอบ
    const claim = crypto.randomUUID();
    const out = await db.batch([
      db.prepare("UPDATE gold_carry SET claimed_at = ?, claim = ? WHERE user_id = ? AND claimed_at = 0").bind(now, claim, uid),
      db.prepare("UPDATE characters SET gold = gold + ? WHERE user_id = ? AND EXISTS (SELECT 1 FROM gold_carry WHERE user_id = ? AND claim = ?)").bind(gold, uid, uid, claim),
    ]);
    if (!out[1]?.meta?.changes) return 0;   // คำขออื่นรับไปก่อน / ไม่มีตัวละคร
    console.info("[gold-carry] เติมทองยกยอด", uid.slice(0, 8), gold);
    return gold;
  } catch (e) {
    if (!/no such table/i.test(String(e))) console.error("[gold-carry] ล้ม", uid.slice(0, 8), String(e));
    return 0;
  }
}
