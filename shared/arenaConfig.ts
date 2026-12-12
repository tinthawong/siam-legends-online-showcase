// แมพนัว (ลานประลอง PK ทั้งแมพ · ผู้ใช้สั่ง 2026-10-31) — ค่าคงที่ล้วน ใช้ร่วม client/server
// กติกา (ผู้ใช้เลือก): ตีได้ทุกคน ไม่สนเลเวล/ปาร์ตี้/กิลด์ · เข้าได้ Lv.ARENA_MIN_LEVEL+ · ตายไม่เสียเบี้ย · คืนชีพฟรีที่จุดเกิดสุ่มในแมพ · เกราะอมตะ ARENA_SHIELD_MS
// ขึ้นชื่อใครฆ่าใคร (arena_kill) · อันดับคนฆ่าเยอะสุดรายวัน รีเซ็ตเที่ยงคืนเวลาไทย (ตาราง arena_kills · migrations/0049_arena_kills.sql)
import { isPkChannel } from "./channelConfig";
import { isDuelMap } from "./duelRanked";
import { isGsMap } from "./guildSiege";

/** เปิด/ปิดแมพนัว (ปิด 2026-11-01 · ผู้ใช้สั่งเปิด 2026-12-08) · false = ปุ่มขึ้นเร็ว ๆ นี้ · server ไม่ให้วาปเข้า */
export const ARENA_ENABLED = true;
export const ARENA_MAP = "pvp-arena";
export const ARENA_NAME = "แมพนัว";
export const ARENA_MIN_LEVEL = 30;
export const ARENA_SHIELD_MS = 3000;
export const ARENA_BOARD_TOP = 10;
/** จุดเกิด/คืนชีพ (ช่อง): วงเหลือง ฟ้า ส้ม ชมพู ม่วง + เวทีกลาง — ตรงกับ tools/assemble_pvp_arena.py SPAWNS */
export const ARENA_SPAWNS: readonly (readonly [number, number])[] = [[12, 7], [36, 7], [9, 17], [39, 17], [24, 22], [24, 13]];
export const isArenaMap = (mapId: string | null | undefined): boolean => mapId === ARENA_MAP;
/** ตีผู้เล่นได้ไหม (ช่อง PK หรืออยู่ในแมพนัว) */
export const isPkZone = (channel: number, mapId: string | null | undefined): boolean => isPkChannel(channel) || isArenaMap(mapId) || isDuelMap(mapId) || isGsMap(mapId);   // สนามดวล 1v1 = แตะคู่ดวลแล้วตี
