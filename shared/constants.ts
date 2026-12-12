export const TILE = 32;              // ขนาดช่องเป็นพิกเซล
export const TICK_MS = 100;          // server tick 10 ครั้ง/วินาที
/** ส่งข้อความหาผู้เล่นเป็นรอบ (รวมหลายข้อความเป็นก้อนเดียว): ปกติ 15 รอบ/วิ · ผู้เล่นรวมในกลุ่ม (โปรเซส VPS) เกิน SEND_BUSY_PLAYERS = 10 รอบ/วิ ทุกช่องในกลุ่ม (ผู้ใช้สั่ง 2026-10-19) */
export const SEND_HZ = 15, SEND_HZ_BUSY = 10, SEND_BUSY_PLAYERS = 30;
export const MAP_ID = "ban_pak_ao"; // บ้านปากอ่าว (migration 0005 ย้ายตัวละครจาก prontera_field)
/** แฟนเพจ Facebook (ปุ่มในเมนูเพิ่มเติม) — ตั้งที่เดียวตรงนี้ */
export const FANPAGE_URL = "https://www.facebook.com/profile.php?id=61595146479959";
// ชื่อตัวละคร/กิลด์: ไทย/อังกฤษ/ตัวเลข/_ ยาว 2–16 (2026-11-01 ช่องโหว่: เดิม \p{L} รับทุกภาษา → ตัวหน้าตาเหมือนอังกฤษ เช่น K เคลวิน U+212A
// ผ่าน UNIQUE NOCASE ของ SQLite แต่ toLowerCase() = "k" ตรงชื่อ GM · ตัวล่องหน U+3164/U+034F ก็ผ่าน) · สระ/วรรณยุกต์บนล่างซ้อนกันไม่เกิน 2
export const NAME_RE = /^(?!.*[ัิ-ฺ็-๎]{3})[A-Za-z0-9_ก-ฺเ-๎๐-๙]{2,16}$/u;

export const PLAYER_MOVE_MS = 150;   // เวลาเดิน 1 ช่อง (แนวตรง)
// ความเร็วตีของผู้เล่นคิดจาก AGI/DEX (derive ใน shared/game.ts)
export const PLAYER_RANGE = 1;       // ระยะตี (ช่อง)
export const MISS_LEVEL_GAP = 30;    // ผู้เล่นตีมอนไม่พลาด ยกเว้นมอนเลเวลสูงกว่าเราตั้งแต่เท่านี้ขึ้นไป (ใช้สูตร HIT/FLEE)
export const AUTO_RADIUS = 12;       // รัศมีหามอนของระบบ auto (ช่อง) · ค่าเริ่มต้นของ "วงบอท"
export const BOT_RADIUS_MIN = 3;      // วงบอท (ผู้เล่นตั้งเอง): รัศมีต่ำสุด/สูงสุด (ช่อง · ระยะแบบวงกลมจริง)
export const BOT_RADIUS_MAX = 30;
/** วงบอทรัศมี 0 = ไม่จำกัด (หาทั้งแมพ) */
export const BOT_RADIUS_UNLIMITED = 999;
/** บอทกินยาเลือกขวดไหน (ผู้ใช้สั่ง): เล็กก่อนแล้วค่อยใหญ่ (ค่าเริ่มต้น) / ใหญ่ก่อน / เฉพาะเล็ก / เฉพาะใหญ่ · ขวดใหญ่ = ยาที่มี cdMs */
export type PotionPref = "small_first" | "big_first" | "small" | "big";
export const POTION_PREFS: readonly PotionPref[] = ["small_first", "big_first", "small", "big"];
/** บอสในแมพ (ไม่ใช่ดันเจี้ยน/หอคอย) เกิดใหม่หลังตายกี่ ms — ผู้ใช้สั่ง 2026-10-16: 1 นาที */
export const BOSS_RESPAWN_MS = 60_000;
export const MOB_RESPAWN_MS = 2300;  // เกิดใหม่หลังตาย: ท่าตาย ~1.26 วิ + ซากสีเทา 1 วิ (CORPSE_GREY_MS ใน GameScene) แล้วเกิดตัวใหม่ทันที
export const GROUND_ITEM_MS = 20_000; // ของบนพื้นหายเองหลัง 20 วินาที ถ้าไม่เก็บ (ผู้ใช้กำหนด · เดิม 20 นาที)
export const MAX_GROUND_ITEMS = 60; // ของบนพื้นต่อผู้เล่นไม่เกินนี้ เกินแล้วของที่หล่นนานสุดของคนนั้นหายก่อน (กันรกจอ/แลค)

// มอนตีกลับ (เฉพาะมอนที่ตั้ง retaliate ใน MOBS)
export const MOB_ASPD_MS = 1500;     // มอนตีได้ทุก ๆ กี่ ms
export const MOB_RANGE = 1;          // ระยะตีของมอน (ช่อง)
export const MOB_CHASE_RANGE = 8;    // ไล่ตามได้ไกลสุดกี่ช่องจากจุดที่โดนตีครั้งแรก เกินนี้เลิกไล่


// ยา
// ฟื้น HP/SP (docs/stat-system.md): ทุก REGEN_MS ได้ REGEN_PCT ของค่าสูงสุด + โบนัส VIT/INT (hpRegen/spRegen)
// ยืนนิ่ง = เต็มจากศูนย์ ~1 นาที · เดิน/ต่อสู้ = ครึ่งหนึ่ง
export const REGEN_MS = 3000;
export const REGEN_PCT = 0.05;
/** เลือดฟื้นตามเวลา (ผู้ใช้สั่ง 2026-10-26 "เอารีเลือดออก รี sp ยังคงเดิม" ทั้งเกม): false = ไม่ฟื้นเลือดเอง (ยา/ฮีล/ฟื้นตอนเกิดใหม่ยังได้) · SP ฟื้นเหมือนเดิม */
export const HP_REGEN_ENABLED = false;
export const REGEN_MOVING = 0.5;
/** ฟื้น SP: เปอร์เซ็นต์ของ SP สูงสุดต่อรอบ และไม่ลดครึ่งตอนเดิน/ตี (ผู้ใช้แจ้ง 2026-10-16: บอทใช้สกิลไม่ได้เพราะ SP น้อยหลังรีเซ็ตค่าพลัง INT 5 · เดิม 5% × 0.5 ตอนสู้) */
export const SP_REGEN_PCT = 0.10;
export const POTION_COOLDOWN_MS = 2000; // กินยาได้ทุก ๆ กี่ ms (ทั้งกดเองและกินอัตโนมัติ)
export const MAX_BUY = 99;              // ซื้อได้ครั้งละไม่เกิน (อุปกรณ์/อื่น ๆ)
/** ของใช้ (ยา ฯลฯ kind "use") ซื้อได้ครั้งละไม่เกิน (ผู้ใช้สั่ง 2026-11-06 "ยาในร้านซื้อได้มากกว่า 99 เช่น 999") */
export const MAX_BUY_USE = 999;
export const maxBuyOf = (kind: string | undefined): number => (kind === "use" ? MAX_BUY_USE : MAX_BUY);

export const DIAG = 1.4142;

/** เวลาที่ใช้เดิน 1 ก้าว — แนวทแยงช้ากว่าแนวตรง */
export function stepMs(dx: number, dy: number, moveMs: number): number {
  return dx !== 0 && dy !== 0 ? moveMs * DIAG : moveMs;
}

/** ระยะแบบกระดานหมากรุก (ทแยงนับ 1 ช่อง) */
export function cheb(ax: number, ay: number, bx: number, by: number): number {
  return Math.max(Math.abs(ax - bx), Math.abs(ay - by));
}

// ท่าก้มเก็บของ: เฟรมละ 60 ms, ของเข้ากระเป๋าตอนเฟรมที่ 5 (นับจาก 1) → server รอ (5-1) × 60 ms หลังเริ่มท่า
export const PICKUP_FRAME_MS = 60;
export const PICKUP_HIT_FRAME = 5;
export const PICKUP_HIT_MS = (PICKUP_HIT_FRAME - 1) * PICKUP_FRAME_MS;
