// คิดรายการโบนัสต่อเนื่อง (บัฟกิลด์ · ปีกที่สวม) จากสถานะผู้เล่น เพื่อส่งให้ client "แสดง" (ข้อความ perks) — ฝั่ง server ใช้
// ใช้ฟังก์ชันเดียวกับสูตรจริงใน MapRoom (wgDropExpPct / wgHpPct / wgAtkPct / wgStatBonus / wbWing* / HW_WING_PCT / gBuff) แต่ไม่ได้เข้าสูตร: แก้ไฟล์นี้ไม่เปลี่ยนผลในเกม
import type { GuildBuffs } from "./guild2";
import type { PerkWire } from "./perkModel";
import { wingByKind } from "./mallConfig";
import { gachaWingByKind, wgAtkPct, wgDropExpPct, wgHpPct, wgStatBonus } from "./wingGacha";
import { wbWingDropPct, wbWingHpPct } from "./worldBoss";
import { HW_WING_PCT, isHwWing } from "./halloweenGacha";
import { spassWingStats } from "./spassWing";

/** guildOn = สวิตช์ GUILD_V2_ENABLED (ปิด = บัฟกิลด์ไม่มีผล ไม่แสดง) */
export function perksOf(gBuff: GuildBuffs | undefined, wingKind: string | undefined, guildOn: boolean): PerkWire[] {
  const out: PerkWire[] = [];
  if (guildOn && gBuff && (gBuff.exp || gBuff.drop || gBuff.atk || gBuff.hp)) {
    out.push({ k: "guild", nm: "บัฟกิลด์", ...(gBuff.exp > 0 ? { exp: gBuff.exp } : {}), ...(gBuff.drop > 0 ? { drop: gBuff.drop } : {}), ...(gBuff.atk > 0 ? { atk: gBuff.atk } : {}), ...(gBuff.hp > 0 ? { hp: gBuff.hp } : {}) });
  }
  if (wingKind) {
    const de = wgDropExpPct(wingKind), drop = de + wbWingDropPct(wingKind), sw = spassWingStats(wingKind), hp = wbWingHpPct(wingKind) + (isHwWing(wingKind) ? HW_WING_PCT : 0) + wgHpPct(wingKind) + (sw?.hp ?? 0);
    const atkm = wgAtkPct(wingKind) + (sw?.atk ?? 0), stat = gachaWingByKind(wingKind) ? wgStatBonus(wingKind) : 0, int = isHwWing(wingKind) ? HW_WING_PCT : 0, statN = sw?.stat ?? 0;   // ปีก Siam Pass: ATK/MATK % (ฤดู 2 ATK = MATK) · ฤดู 2 ทุกสเตตัส +N
    const w: PerkWire = { k: "wing", nm: wingByKind(wingKind)?.name ?? "ปีก", ...(de > 0 ? { exp: de } : {}), ...(drop > 0 ? { drop } : {}), ...(atkm > 0 ? { atkm } : {}), ...(hp > 0 ? { hp } : {}), ...(stat > 0 ? { stat } : {}), ...(int > 0 ? { int } : {}), ...(statN > 0 ? { statN } : {}) };
    if (de > 0 || drop > 0 || atkm > 0 || hp > 0 || stat > 0 || int > 0 || statN > 0) out.push(w);
  }
  return out;
}
