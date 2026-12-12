// แปลงข้อความเกม → เหตุการณ์เสียง (ตรรกะล้วน ไม่แตะ DOM/เสียง) · จุดเดียวที่รู้ว่า "เกมเกิดอะไร = เสียงอะไร"
// ใช้กับข้อความ server→client (Net.tapRecv) และ client→server (Net.tapSend) ไม่ต้องแก้ตรรกะเกมเดิม
import type { ChatServerMsg, ClientMsg, ServerMsg } from "../../../shared/protocol";
import { FX_SKILLS, fxMs, isGunFx } from "../../../shared/pathFxConfig";

export type Cue = { play: string; at?: number; off?: number } | { bgm: string | null };   // off = ข้ามต้นคลิปกี่ ms (ไม่ใส่ = SOUND_TRIM ของไฟล์นั้น)   // at = หน่วงกี่ ms หลังเหตุการณ์ (ให้ตรงจังหวะเอฟเฟกต์ของสกิล)
export interface RouteState { me: string | null }

/** ชื่อเพลงของแมพ (แมพที่ไม่มีใน manifest = เงียบ) */
export const bgmOfMap = (map: string): string => `bgm_${map}`;
export const BGM_LOGIN = "bgm_login";

/** เสียงตีตามคลาส · ยังไม่มีระบบคลาสฝั่ง client: มือเปล่า = นักมวย (muay) อื่น ๆ = default */
export const ATTACK_BY_CLASS: Record<string, string> = { shaman: "shaman_attack_hit", muay: "attack_muay", gunner: "attack_gunner", hermit: "attack_hermit", dual: "attack_dual", gun: "attack_gunner", mage: "attack_hermit", twinblade: "attack_dual" };   // คีย์หลังคือ id อาชีพจริงที่ server ส่ง (gun/mage/twinblade)
/** เสียงที่มีหลายไฟล์สุ่มเล่น: ดาบคู่ตีปกติ 4 แบบ · คริ 4 แบบ (ผู้ใช้ส่งไฟล์เอง) */
export const SOUND_VARIANTS: Record<string, string[]> = {
  attack_dual: ["attack_dual_1", "attack_dual_2", "attack_dual_3", "attack_dual_4"],
  hit_crit: ["hit_crit_1", "hit_crit_2", "hit_crit_3", "hit_crit_4"],
  kuman_attack: ["kuman_attack_1", "kuman_attack_2"],   // กุมารทองฟัน 2 แบบ
};
export const pickVariant = (name: string, rng: () => number = Math.random): string => { const v = SOUND_VARIANTS[name]; return v ? v[Math.min(v.length - 1, Math.floor(rng() * v.length))] : name; };
export const attackEvent = (cls: string | null | undefined, _unarmed: boolean): string =>
  cls ? ATTACK_BY_CLASS[cls] ?? "attack_default" : "attack_starter";   // ยังไม่มีอาชีพ (ก่อนเลเวล 10) = เสียงตีปกติของตัวเริ่มต้น

/** เสียงสกิลปืน (ชุดเอฟเฟกต์ใหม่ client/src/classSprites/vfx/gunV1Skill.ts): ms จากกดถึงเสียงแต่ละนัด = ตรงจังหวะปากกระบอกของเอฟเฟกต์ (ยิงรัว 0.2/0.34/0.48 วิ · ทะลวงเกราะ 0.28 วิ · แตกกระจาย 0.15 วิ) */
export const GUN_SKILL_SOUND: Record<string, Cue[]> = {
  gunner_v1_a1: [{ play: "gun_shot_small", at: 200 }, { play: "gun_shot_small", at: 340 }, { play: "gun_shot_big", at: 480 }],
  gunner_v1_a2: [{ play: "gun_pierce", at: 280 }],
  gunner_v1_a3: [{ play: "gun_shot_big", at: 150 }],
  // นักปืน V2 (สายฟ้า): คลิปฟ้าผ่า 1 วิ ตัดให้ "ปลายเสียงเริ่มที่ต้นไฟล์พอดี" (ตัดช่วงไต่ก่อนฟ้าผ่าทิ้ง) → at = ms ที่เอฟเฟกต์ปล่อยสายฟ้า (ตรง IMPACT_MS ใน skillVfx.ts)
  gun_v2_a1: [{ play: "gun_v2_sky", at: 430 }],   // ห่ากระสุนฟ้าถล่ม: คลิปยิงรัว 0.85 วิ เริ่มที่นัดแรกที่ยิงขึ้นฟ้า (430 ms · นัดห่างกัน 150 ms ×6) จบพอดีกับกระสุนยักษ์ตกที่ 1260 ms
  gun_v2_a2: [{ play: "gun_v2_thunder", at: 140 }],    // กระสุนทะลวงพสุธา: ปล่อยกระสุนสายฟ้าเฟรม fire 0.14 วิ
  gun_v2_a3: [{ play: "gun_v2_thunder", at: 580 }],    // ล็อกเป้าสังหาร: ลำแสงตกจากฟ้า
};

/** เสียงสกิลชุด v2 ของ นักมวย / ดาบคู่ / ฤๅษี (ผู้ใช้ส่ง 2 ไฟล์ต่อสาย: a กับ b) + ฮีลของฤๅษี · ท่าโจมตีสุ่มเล่นไฟล์ a หรือ b */
export const CLASS_V2_ATTACK_SOUND: Record<string, [string, string]> = {
  muay_v2_a1: ["muay_v2_a", "muay_v2_b"], muay_v2_a2: ["muay_v2_a", "muay_v2_b"], muay_v2_a3: ["muay_v2_a", "muay_v2_b"],
  dual_v2_a1: ["dual_v2_a", "dual_v2_b"], dual_v2_a2: ["dual_v2_a", "dual_v2_b"], dual_v2_a3: ["dual_v2_a", "dual_v2_b"],
  hermit_v2_a1: ["hermit_v2_a", "hermit_v2_b"], hermit_v2_a3: ["hermit_v2_a", "hermit_v2_b"],
};
export const HEAL_SKILL_SOUND: Record<string, string> = { hermit_v1_a1: "hermit_v1_heal", hermit_v2_a2: "hermit_v1_heal" };

/**
 * หมอผี (ผู้ใช้ส่งไฟล์ 2026-10-28 · "เสียงต้องตรงเฟรม"): เวลาเทียบกับโมดูลเอฟเฟกต์ shared/shamanVfx.js (ตัวเดียวกับที่ server ใช้ลงดาเมจ)
 * วัดคลิปด้วย Web Audio (ความดังทุก 10 ms): จุดดังสุด (peak) ของคลิปวางตรงจังหวะสำคัญของเอฟเฟกต์ · ถ้า peak มาช้ากว่าจังหวะ = ข้ามต้นคลิป (off)
 *   เรียกกุมาร: peak 470 → กุมารผุด 350 (off 120) · ลูกไฟผีโพง: peak 300 → ปล่อยลูกไฟ 220 (off 80) + เสียงระเบิดเริ่มตอนลูกไฟโดน 633
 *   ฝูงผีพราย: peak 2300 → ระเบิดปิด 2317 · ปลุกผีพราย: peak 480 → ผีพรายตนแรกผุด 800 · วิญญาณอาฆาต: ช่วงดังขึ้น (1640) → หัวผีตัวแรกโดน ~600 (off 1040)
 *   ผีปอบ: peak 2340 → ปอบตบโดนเป้าแรก 1017 (off 1323)
 */
export const SHAMAN_SKILL_SOUND: Record<string, Cue[]> = {
  shaman_v1_a1: [{ play: "shaman_kuman_call", off: 120 }],
  shaman_v1_a2: [{ play: "shaman_phong", off: 80 }, { play: "shaman_phong_boom", at: 633 }],
  shaman_v1_a3: [{ play: "hermit_v2_a" }],   // วิญญาณหิวกระหาย (แทนฝูงผีพราย 2026-10-29): เสียงแบบสายมนตร์ดำ
  shaman_v2_a1: [{ play: "shaman_horde", at: 320 }],
  shaman_v2_a2: [{ play: "shaman_vengeful", off: 1040 }],
  shaman_v2_a3: [{ play: "hermit_v2_b" }],   // คำสาปทุกข์ทรมาน (แทนพิธีเรียกปอบ 2026-10-29): เสียงแบบสายมนตร์ดำ
};
/** ข้ามต้นคลิปที่เงียบ/ค่อย ๆ ดัง ให้เสียงกระแทกตรงเฟรมที่เล่น (ms · วัดแบบเดียวกัน) — ใช้เมื่อ cue ไม่ได้ระบุ off */
export const SOUND_TRIM: Record<string, number> = { shaman_attack_hit: 210, phrai_attack: 920, phrai_death: 170 };

/** เสียงสกิลนักมวยที่ใช้เสียงเฉพาะ: เข่าลอยทะลวง (ท่าเตะ · เอฟเฟกต์ knee ปะทะที่ ~550 ms) */
export const MUAY_SKILL_SOUND: Record<string, Cue[]> = { muay_v1_a3: [{ play: "muay_kick", at: 200 }] };

/** สกิลสายอาชีพ (ชุดใหม่ · ยังไม่มีไฟล์เสียงเฉพาะ): ใช้เสียงสกิล v2 ของอาชีพนั้นสุ่ม a/b · บัฟ (b1) = เสียงพลังเรืองของฤๅษี */
const PATH_CLASS_SOUND: [RegExp, [string, string]][] = [
  [/^muay_(tiger|kacha|chi)_/, ["muay_v2_a", "muay_v2_b"]],
  [/^mage_(arch|dark|elem)_/, ["hermit_v2_a", "hermit_v2_b"]],
  [/^twin_(raja|garuda|naga)_/, ["dual_v2_a", "dual_v2_b"]],
];
/** นักปืนสายใหม่ (เหยี่ยว/กระทิง/งู): เสียงยิงตรงจังหวะปากกระบอก/ของหลุดมือในเอฟเฟกต์ (วินาทีในโมดูล → ms จริงด้วย fxMs · ค่าเดียวกับ GUN_FIRE_END ใน shared/pathFxConfig.ts) */
const shots = (name: string, secs: number[]): Cue[] => secs.map((s) => ({ play: name, at: fxMs(s) }));
const PATH_GUN_SOUND: Record<string, Cue[]> = {
  pierce: shots("gun_pierce", [0.15]), armor: shots("gun_pierce", [0.18]), head: shots("gun_shot_big", [0.19]), last: shots("gun_v2_thunder", [0.26]),
  rapid: shots("gun_shot_small", [0.1, 0.2, 0.3, 0.4, 0.5]), fork: shots("gun_shot_big", [0.12]),
  barrage: shots("gun_shot_big", [0.1]), gatling: shots("gun_shot_small", [0.12, 0.24, 0.36, 0.48, 0.6, 0.72]), napalm: shots("gun_shot_big", [0.1]),
  quake: shots("gun_v2_thunder", [0.1]), bullshot: shots("gun_shot_big", [0.11]), shock: shots("gun_pierce", [0.08]),
  mine: shots("gun_shot_small", [0.1]), smoke: shots("gun_shot_small", [0.1]), snare: shots("gun_shot_small", [0.1]), chain: shots("gun_shot_big", [0.1]),
  venom: shots("gun_shot_small", [0.16]), c_fog: shots("gun_shot_small", [0.1]),
};
/** นักมวย 3 สาย (พยัคฆ์/คชสาร/ลมปราณ V3 · ผู้ใช้ส่งไฟล์เสียง 2026-10-20): เสียงตามเฟรมฮิตของท่า (ms เท่ากับ SKILL_HIT_PLAN ใน shared/effectConfig.ts · ความเร็ว 1 เท่า)
 *  คลิปตัดจากไฟล์ผู้ใช้ (client/public/audio/sfx/muay3/README.txt) · M3_PEAK = ms จากต้นคลิปถึงจุดดังสุด → on(t, คลิป) เล่นให้จุดดังสุดตรงเฟรม t */
export const M3_PEAK: Record<string, number> = { tiger_hit_1: 30, tiger_hit_2: 30, tiger_hit_3: 30, tiger_hit_4: 30, tiger_roar_1: 895, tiger_roar_2: 535, tiger_roar_3: 665, tiger_roar_4: 320, tiger_roar_5: 135, tiger_roar_6: 65, tiger_roar_7: 365, tiger_roar_8: 280, ele_hit_1: 5, ele_hit_2: 30, ele_roar_1: 15, ele_roar_2: 180, ele_roar_3: 220, ele_roar_4: 715, ele_roar_5: 35, ele_roar_6: 175, chi_tap_1: 30, chi_tap_2: 30, chi_tap_3: 30, chi_heal_1: 115, chi_heal_2: 180, chi_big_1: 30, chi_big_2: 30, chi_big_3: 30, chi_big_4: 30, chi_big_5: 30, chi_hum: 665, chi_charge: 690, swing_1: 70, swing_2: 30, swing_3: 20, swing_4: 60 };
const m3 = (n: string): string => `m3_${n}`;
const on = (t: number, n: string): Cue => ({ play: m3(n), at: Math.max(0, t - (M3_PEAK[n] ?? 0)) });
const m3hits = (ms: number[], vs: string[], rng: () => number): Cue[] => { const o = Math.floor(rng() * vs.length); return ms.map((t, i) => on(t, vs[(o + i) % vs.length])); };
const pick = (vs: string[], rng: () => number): string => vs[Math.min(vs.length - 1, Math.floor(rng() * vs.length))];
const range = (n: number, t0: number, gap: number): number[] => Array.from({ length: n }, (_, i) => Math.round(t0 + i * gap));
const TH = ["tiger_hit_1", "tiger_hit_2", "tiger_hit_3", "tiger_hit_4"], EH = ["ele_hit_1", "ele_hit_2"], CT = ["chi_tap_1", "chi_tap_2"];
const SW = ["swing_1", "swing_2", "swing_3", "swing_4"];
/** เสียงเริ่มท่า (ลมวืด) เล่นทันที · ฮิตย่อยสลับคลิป · ฮิตปิดท้าย = กระแทก + คำราม (จุดดังสุดตรงเฟรม) */
const start = (r: () => number, t = 0): Cue => ({ play: m3(pick(SW, r)), at: t });
export const MUAY3_SOUND: Record<string, (rng: () => number) => Cue[]> = {
  // พยัคฆ์
  muay_tiger_a1: (r) => [start(r), ...m3hits([140, 260, 380], TH, r), on(620, "tiger_hit_2"), on(620, "tiger_roar_4")],
  muay_tiger_a2: (r) => [start(r), ...m3hits([340], TH, r), on(520, "tiger_hit_2"), on(520, "tiger_roar_6")],
  muay_tiger_a3: (r) => [start(r), ...m3hits(range(6, 150, 75), TH, r), on(780, "tiger_hit_2"), on(780, "tiger_roar_8")],
  muay_tiger_u1: (r) => [on(140, "tiger_roar_7"), ...m3hits(range(10, 140, 85), TH, r), on(1150, "tiger_hit_2"), on(1150, "tiger_roar_4")],
  muay_tiger_t1: (r) => [start(r, 140), on(640, "tiger_hit_2"), on(640, "tiger_roar_2")],
  muay_tiger_t2: () => [on(340, "tiger_roar_5"), on(560, "tiger_roar_6"), on(800, "tiger_roar_3")],
  muay_tiger_b1: () => [{ play: m3("tiger_roar_1") }],
  // คชสาร
  muay_kacha_a1: (r) => [start(r), ...m3hits(range(8, 130, 65), EH, r), on(760, "ele_hit_1"), on(760, "ele_roar_5")],
  muay_kacha_a2: (r) => [start(r), ...m3hits([140, 300], EH, r), on(520, "ele_hit_1"), on(520, "ele_roar_3")],
  muay_kacha_a3: (r) => [start(r), ...m3hits([200], EH, r), on(500, "ele_hit_1"), on(500, "ele_roar_6")],
  muay_kacha_u1: (r) => [start(r), ...m3hits([...range(12, 140, 50), ...range(4, 740, 35)], EH, r), on(1100, "ele_roar_4"), on(1100, "ele_hit_1"), on(1100, "ele_roar_5")],
  muay_kacha_t1: (r) => [start(r, 140), ...m3hits([140, 300], EH, r), on(500, "ele_hit_1"), on(500, "ele_roar_2")],
  muay_kacha_t2: (r) => [...m3hits([200], EH, r), on(620, "ele_hit_1"), on(800, "ele_hit_2"), on(1080, "ele_hit_1"), on(1080, "ele_roar_6")],
  muay_kacha_b1: () => [{ play: m3("ele_roar_3") }],
  // ลมปราณ
  muay_chi_a1: (r) => [start(r), ...m3hits([140, 300], CT, r), on(520, "chi_big_1")],
  muay_chi_a2: () => [on(340, "chi_big_3"), on(620, "chi_big_2")],
  muay_chi_a3: (r) => [start(r), ...m3hits(range(5, 140, 75), CT, r), on(620, "chi_big_4")],
  muay_chi_u1: () => [on(600, "chi_charge"), on(360, "chi_tap_3"), on(600, "chi_big_1"), on(600, "chi_big_5")],   // รวมพลังดังสุดตอนฝ่ามือยักษ์ลง
  muay_chi_t1: () => [on(500, "chi_heal_1"), on(1000, "chi_heal_2"), on(1500, "chi_heal_1")],   // ปราณไหลขึ้น 3 จังหวะ
  muay_chi_t2: (r) => [...m3hits([200, 340], CT, r), on(580, "chi_big_3")],
  muay_chi_b1: () => [{ play: m3("chi_hum") }],
};
/** ใช้เสียงชุดนี้ = ปิดเสียงตีปกติของฮิตสกิลระหว่างท่า (กันเสียงซ้อน) นานเท่าไหร่ (ms) */
export const muay3QuietMs = (skill: string): number => (MUAY3_SOUND[skill] && !/_b\d$/.test(skill) ? 2400 : 0);
export function pathSkillSound(skill: string, rng: () => number = Math.random): Cue[] {
  const d = FX_SKILLS[skill];
  if (/_b\d$/.test(skill)) return /^(muay_(tiger|kacha|chi)|mage_(arch|dark|elem)|twin_(raja|garuda|naga)|gun_(hawk|bull|cobra))_/.test(skill) ? [{ play: "hermit_v1_heal" }] : [];   // บัฟ: เสียงพลังเรือง (ไฟล์จริงเดียวที่มี · skill_cast ยังเป็นเสียงชั่วคราว)
  if (d && isGunFx(d)) return PATH_GUN_SOUND[d.kind] ?? [{ play: "gun_shot_big" }];
  const c = PATH_CLASS_SOUND.find(([re]) => re.test(skill));
  return c ? [{ play: c[1][rng() < 0.5 ? 0 : 1] }] : [];
}

export function routeServer(st: RouteState, m: ServerMsg, rng: () => number = Math.random): Cue[] {
  switch (m.t) {
    case "cast": {   // เสียงสกิลเฉพาะที่เราใช้เอง (ปืน/นักมวย/v2 ของแต่ละสาย/ฮีลฤๅษี)
      if (m.src !== st.me) return [];
      const v2 = CLASS_V2_ATTACK_SOUND[m.skill];
      if (v2) return [{ play: v2[rng() < 0.5 ? 0 : 1] }];
      const heal = HEAL_SKILL_SOUND[m.skill];
      if (heal) return [{ play: heal }];
      const m3s = MUAY3_SOUND[m.skill];
      if (m3s) return m3s(rng);
      return GUN_SKILL_SOUND[m.skill] ?? MUAY_SKILL_SOUND[m.skill] ?? SHAMAN_SKILL_SOUND[m.skill] ?? pathSkillSound(m.skill, rng);
    }
    case "warp": return [{ play: "warp" }];   // เดินเข้าทางออก → ย้ายแมพ
    case "welcome": st.me = m.you; return [{ bgm: bgmOfMap(m.map) }];
    case "skill_hit": return m.src === st.me ? [{ play: "skill_cast" }] : [];
    case "dead": return m.id === st.me ? [{ play: "death" }] : [];
    case "dash": return m.id === st.me ? [{ play: "dash" }] : [];
    case "level_up": return m.id === st.me ? [{ play: "levelup" }] : [];
    case "heal": return m.id === st.me ? [{ play: "potion" }] : [];
    case "picked": return m.by === st.me ? [{ play: "pickup_item" }] : [];
    case "exp": return m.money ? [{ play: "pickup_coin" }] : [];
    case "quest_claimed": case "quest_reward": return [{ play: "quest_complete" }];
    default: return [];
  }
}

/** ข้อความจากซ็อกเก็ตแชท (/chat — แยกจากซ็อกเก็ตเกม) · me = id บัญชีของเราไม่รู้ฝั่งนี้ → ใช้ชื่อตัวละคร */
export function routeChat(myName: string | null, m: ChatServerMsg | { t: "party_invited" }): Cue[] {
  if (m.t === "party_invited") return [{ play: "notify_party" }];
  if (m.t !== "chat") return [];
  const l = m.line;
  if (!l || (myName && l.from.name === myName)) return [];
  // เฉพาะช่องที่ส่งถึงตัวเรา (กระซิบ/ปาตี้) — ช่องโลก/แมพคุยกันถี่ ไม่ส่งเสียง
  if (l.ch === "whisper") return [{ play: "notify_chat" }];
  if (l.ch === "party") return [{ play: "notify_party" }];
  return [];
}

export function routeClient(m: ClientMsg): Cue[] {
  switch (m.t) {
    case "buy": return [{ play: "buy" }];
    case "equip": return [{ play: "equip" }];
    case "shop_sell": return [{ play: "sell" }];   // ขายของให้ร้านค้า NPC
    case "quest_accept": return [{ play: "quest_accept" }];
    default: return [];
  }
}

/** ผลตีถึงเป้า (เรียกตอนเฟรมที่ตีโดนตามอนิเมชัน) */
export interface Impact { mine: boolean; victimMe: boolean; crit: boolean; miss: boolean; unarmed: boolean; cls?: string | null; skill?: boolean; /** เล่นเฉพาะเสียงคริ (ไม่เล่นเสียงตีปกติ): ฮิตของสกิลที่มีเสียงสกิลของตัวเองอยู่แล้ว */ critOnly?: boolean }
export function routeImpact(i: Impact, rng: () => number = Math.random): Cue[] {
  const out: Cue[] = [];
  if (i.mine) {
    if (!i.critOnly) out.push({ play: pickVariant(attackEvent(i.cls, i.unarmed), rng) });
    if (i.crit && !i.miss) out.push({ play: pickVariant("hit_crit", rng) });
  } else if (i.victimMe && !i.miss) out.push({ play: "hit_taken" });
  return out;
}
