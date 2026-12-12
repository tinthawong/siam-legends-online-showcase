// สกิลบอส (มอนร่ายสกิลแรง ๆ): ล็อกเป้าที่ตัวบอส ร่ายนิ่ง ๆ windupMs (วงเตือนสีแดงบนพื้น) แล้วดาเมจทุกคนในรัศมีพร้อมกัน — ผู้เล่นเดินหนีออกนอกวงทันเวลาก็ไม่โดน
// server ตัดสินทั้งหมด (MapRoom.mobCast*) · client แสดงท่า (anim ใน sheet.json ของมอน) + วงเตือนตามข้อความ mob_skill
// ดาเมจ = ATK ของมอน × mult หัก DEF ผู้เล่นตามปกติ (ไม่พลาด ไม่คริ) · ท่าเล่นจนจบ animMs แล้วบอสกลับไปตีธรรมดา

export interface MobSkill {
  id: string;
  name: string;        // ชื่อที่ลอยเหนือหัวบอสตอนร่าย
  anim: string;        // ชื่อท่าใน sheet.json ของมอน
  animMs: number;      // ความยาวท่า (เฟรม × ms) — บอสยืนร่ายจนจบ
  windupMs: number;    // ถึงเฟรมที่เกิดผล (ดาเมจ) นับจากเริ่มท่า
  radius: number;      // รัศมีวง (ช่อง · ระยะแบบสี่เหลี่ยม เหมือนระยะตีทั่วเกม)
  mult: number;        // ตัวคูณ ATK มอน
  cooldownMs: number;  // เวลาพักของสกิลนี้
  shape?: "cone" | "each" | "rand" | "far" | "farline" | "chain" | "mark" | "safe" | "tornado" | "venom" | "lanes";   // venom = ลูกพิษ count ลูกเป็นพัดไปทางคนไกลสุด (ห่าง rangeMin–rangeMax) · lanes = แถบแนวนอนทั้งลาน (ดู lanes)   // tornado = ปล่อยพายุหมุน count ลูกไล่ผู้เล่นคนละคน (ไม่มีดาเมจตอนร่าย · ดู tornadoMs/speed)   // safe = ทั้งลาน (ในระยะ reach) โดน ยกเว้นคนที่ยืนในวงปลอดภัย count วง (ราหูอมจันทร์)   // chain = ฟ้าผ่าคนไกลสุดแล้วโยงไปคนใกล้สุดใน jump ช่อง (สูงสุด count คน) · mark = ติดตัวผู้เล่น count คน ระเบิดวง radius รอบตัวคนนั้นตอนจังหวะ   // farline = เส้น len ช่องไปทางผู้เล่นที่ไกลสุดในระยะ reach (จักรทอง)   // ไม่ใส่ = วงรอบตัวบอส (หรือเส้นถ้ามี len) · cone = กรวยไปทางเป้า (radius = ระยะ · angle) · each = วงใต้ผู้เล่นทุกคนในระยะ · rand = วงสุ่ม count วง (วงแรกที่เป้า) · far = วงที่ผู้เล่นไกลสุด
  angle?: number;      // cone: องศาเปิด
  count?: number;      // rand: จำนวนวง
  reach?: number;      // ระยะที่เริ่มร่ายได้ (ช่อง · ไม่ใส่ = radius) ใช้กับ each/rand/far ที่วงไม่ได้อยู่รอบตัวบอส
  knock?: number;      // โดนแล้วผลักออกจากบอสกี่ช่อง
  bindMs?: number;     // โดนแล้วตรึงขา (root) นานเท่านี้
  hits?: number;       // ตีกี่ครั้ง (พายุศาสตรา 5 · จักรทองไป-กลับ 2) ห่างกัน hitGapMs · คนที่ยังอยู่ในพื้นที่ตอนแต่ละครั้งโดน
  hitGapMs?: number;
  jump?: number;       // chain: ระยะโยงไปคนถัดไป (ช่อง)
  burnMs?: number;     // ฝนเพลิง/ขวานผ่าปฐพี: วงไฟ/ไฟฟ้าค้างบนพื้นนานเท่านี้ (กรวย = ทุกช่องในกรวย) เผาทุก 1 วิ ตัวคูณ ATK burnMul
  burnMul?: number;
  pull?: number;       // ตอนเริ่มร่าย ดูดผู้เล่นในระยะนี้ (ช่อง) เข้าหาบอส (วังวนคราส)
  pullRate?: number;   // ระหว่างเตือน ดูดผู้เล่นในระยะ reach เข้าหาบอส (ช่อง/วิ · เดินสวนได้แต่ช้าลง) (วังวนดูดกลืน)
  stunIfWallMs?: number;   // ผลัก (knock) แล้วชนขอบเดินได้ = มึนเท่านี้ (พัดโบกพายุ)
  tornadoMs?: number;  // tornado: อยู่นานเท่านี้
  speed?: number;      // tornado: วิ่งไล่ (ช่อง/วิ)
  airborneMs?: number; // tornado: โดนแล้วลอย (ทำอะไรไม่ได้ = มึน) นานเท่านี้ · ดาเมจ mult ต่อครั้ง (ซ้ำคนเดิมได้ทุก 1 วิ)
  spread?: number;     // venom: องศาพัด
  rangeMin?: number;   // venom: ระยะลูกใกล้สุด/ไกลสุด (ช่อง)
  rangeMax?: number;
  lanes?: readonly { ys: readonly number[]; dir: 1 | -1 }[];   // lanes: ระลอกละชุดแถว (y เทียบบอส) · ระลอกที่ n = ครั้งตีที่ n (hits/hitGapMs) · โดนแล้วถูกซัดไปทาง dir knock ช่อง
  laneH?: number;      // lanes: ความสูงแถบ (ช่อง)
  laneW?: number;      // lanes: ครึ่งความกว้างลาน (ช่องจากบอสไปซ้าย/ขวา)
  markRootMs?: number; // shape mark: แทนระเบิด = ตรึงคนที่ถูกตรา markRootMs แล้วน้ำพุทองใต้ตัว (โดน mult) ตอนจบ
  slowPct?: number;    // โดนแล้วช้าลง slowPct% นาน slowMs (คลื่นหนามน้ำแข็ง)
  slowMs?: number;
  iceFloor?: boolean;  // พื้นค้าง (burnMs) เป็นน้ำแข็งลื่น: ผู้เล่นในวงไถลตามทิศที่เดินจนออกนอกวง · mult 0 = ไม่มีดาเมจตอนลง (เผาทุกวิด้วย burnMul)
  statueMs?: number;   // shape mark: แทนระเบิด = แช่แข็งคนที่ถูกสาปเป็นรูปปั้น statueMs · เพื่อนตีครบ statueHits = แตกก่อน (โดน mult) ไม่งั้นแตกเอง (โดน mult ×2)
  statueHits?: number;
  silenceMs?: number;  // โดนแล้วใบ้ ใช้สกิลไม่ได้นานเท่านี้ (ราหูอมจันทร์)
  len?: number;        // สกิลแทงเป็นเส้น: ยาวกี่ช่องจากตัวบอสไปทางเป้า (8 ทิศ · กว้าง 1 ช่อง) · ไม่ใส่ = วงสี่เหลี่ยมรัศมี radius
}

/** รหัสมอนใน MOBS → รายการสกิล */
export const MOB_SKILLS: Record<string, readonly MobSkill[]> = {
  // อสูรราหูอมจันทร์ (บอสเขาราหู): ภาพท่าจากผู้ใช้ 9 เฟรม 200ms · เฟรมที่ 7 (1400ms) เป็นจังหวะระเบิด
  rahu_asura: [
    { id: "eclipse", name: "จันทรุปราคา", anim: "skill1", animMs: 1800, windupMs: 1400, radius: 5, mult: 3, cooldownMs: 15000 },
    { id: "moonbeam", name: "รังสีจันทร์", anim: "skill2", animMs: 1800, windupMs: 1400, radius: 7, mult: 2.5, cooldownMs: 12000 },
  ],
  // ทหารเกล็ดมังกร (บอสบึงบัวมังกรทอง · แพ็ก heaven4 2026-11-23): แทงตรีศูลเป็นเส้น 4 ช่อง ทุก 8 วิ · กวาดรอบตัว 3 ช่อง ทุก 15 วิ · ใช้ท่า attack (แพ็กไม่มีท่าสกิล) · ตัวคูณดาเมจตั้งเอง
  dragon_scale_guard: [
    { id: "trident", name: "แทงตรีศูลมังกร", anim: "attack", animMs: 1500, windupMs: 1100, radius: 4, len: 4, mult: 1.5, cooldownMs: 8000 },
    { id: "sweep", name: "กวาดเกล็ดมังกร", anim: "attack", animMs: 1800, windupMs: 1400, radius: 3, mult: 1.3, cooldownMs: 15000 },
  ],
  // ท้าวยักษ์ทองพิทักษ์พฤกษ์ (บอสต้นไม้ทองคำ · boss_skills.json แพ็ก heaven5 2026-11-24): mult = dmgPct/100 · windupMs = telegraphMs · animMs = เตือน + ท่า 9 เฟรม · วนท่าตาม MOB_SKILL_LOOP
  golden_giant_guardian: [
    { id: "smash", name: "ทุบกระบองทอง", anim: "attack", animMs: 1900, windupMs: 1000, radius: 5, shape: "cone", angle: 90, mult: 1.5, cooldownMs: 6000 },
    { id: "spin", name: "กระบองพายุใบทอง", anim: "spin", animMs: 2100, windupMs: 1200, radius: 3, mult: 1.8, cooldownMs: 12000, knock: 2 },
    { id: "roots", name: "คำรามเรียกราก", anim: "roar", animMs: 2400, windupMs: 1500, radius: 1, reach: 10, shape: "each", mult: 1, cooldownMs: 20000, bindMs: 2000 },
    { id: "rain", name: "ฝนใบทองคมกริบ", anim: "roar", animMs: 2300, windupMs: 1400, radius: 2, reach: 8, shape: "rand", count: 8, mult: 1.2, cooldownMs: 15000 },
    { id: "leap", name: "กระโดดทุบแสงทอง", anim: "attack", animMs: 2100, windupMs: 1200, radius: 3, reach: 10, shape: "far", mult: 2, cooldownMs: 18000 },
  ],
  // ทศกัณฐ์ราชันเพลิง (บอสลานเพลิงเรือทอง · boss_skills.json แพ็ก heaven6 2026-11-25): mult = dmgPct/100 · windupMs = telegraphMs · ฝนเพลิงเผาพื้น 10% ATK ต่อวิ 3 วิ
  thotsakan_flame_king: [
    { id: "slash", name: "ฟันดาบเพลิงทศกัณฐ์", anim: "attack", animMs: 1900, windupMs: 1000, radius: 5, shape: "cone", angle: 90, mult: 1.6, cooldownMs: 6000 },
    { id: "flurry", name: "พายุศาสตราสิบแขน", anim: "flurry", animMs: 2200, windupMs: 1200, radius: 3, mult: 0.45, hits: 5, hitGapMs: 180, cooldownMs: 12000 },
    { id: "rain", name: "ฝนเพลิงลงกา", anim: "roar", animMs: 2600, windupMs: 1500, radius: 2, reach: 8, shape: "rand", count: 10, mult: 1.3, cooldownMs: 16000, burnMs: 3000, burnMul: 0.1 },
    { id: "disc", name: "จักรทองพิฆาต", anim: "attack", animMs: 2200, windupMs: 1000, radius: 1, reach: 8, len: 8, shape: "farline", mult: 1.4, hits: 2, hitGapMs: 600, cooldownMs: 14000 },
  ],
  // รามสูรเทพอสูรอัสนี (บอสพายุฟ้าม่วง · boss_skills.json แพ็ก heaven8 2026-11-25): mult = dmgPct/100 · windupMs = telegraphMs
  ramasun_storm_lord: [
    { id: "cleave", name: "ขวานผ่าปฐพี", anim: "attack", animMs: 1900, windupMs: 1000, radius: 5, shape: "cone", angle: 90, mult: 1.7, cooldownMs: 6000, burnMs: 2000, burnMul: 0.1 },
    { id: "throw", name: "ขวานอัสนีบาต", anim: "throw", animMs: 2400, windupMs: 1000, radius: 1, reach: 9, len: 9, shape: "farline", mult: 1.5, hits: 2, hitGapMs: 700, cooldownMs: 12000 },
    { id: "chain", name: "สายฟ้าโยงตัว", anim: "storm", animMs: 2000, windupMs: 1200, radius: 0, reach: 9, shape: "chain", jump: 3, count: 4, mult: 1.2, cooldownMs: 14000 },
    { id: "prison", name: "กรงอัสนี", anim: "storm", animMs: 3400, windupMs: 3000, radius: 2, reach: 9, shape: "mark", count: 2, mult: 2, cooldownMs: 18000 },
  ],
  // พระราหูอสุราผลึก (บอสผลึกอสุรา · boss_skills.json แพ็ก heaven7 2026-11-25): mult = dmgPct/100 · windupMs = telegraphMs · ท่า 9 เฟรม 110ms · id ไม่ซ้ำบอสอื่น (สีวงเตือนผูกกับ id)
  rahu_eclipse_lord: [
    { id: "rahu_claw", name: "กรงเล็บราหู", anim: "attack", animMs: 1900, windupMs: 1000, radius: 5, shape: "cone", angle: 90, mult: 1.6, cooldownMs: 6000 },
    { id: "crystal_rain", name: "ฝนผลึกอสุรา", anim: "crystalrain", animMs: 2400, windupMs: 1400, radius: 2, reach: 8, shape: "rand", count: 12, mult: 1.3, cooldownMs: 15000 },
    { id: "eclipse_vortex", name: "วังวนคราส", anim: "devour", animMs: 2500, windupMs: 1500, radius: 3, reach: 6, pull: 6, mult: 1.8, cooldownMs: 18000 },
    { id: "devour", name: "ราหูอมจันทร์", anim: "devour", animMs: 4000, windupMs: 3000, radius: 1, reach: 10, shape: "safe", count: 3, mult: 2.5, cooldownMs: 25000, silenceMs: 3000 },
  ],
  // พระพายเทพวายุ (บอสซากประตูลม · boss_skills.json แพ็ก heaven9 2026-11-26): mult = dmgPct/100 · windupMs = telegraphMs · ท่า 9 เฟรม 110ms
  phraphai_wind_god: [
    { id: "wind_spear", name: "หอกวายุทะลวง", anim: "attack", animMs: 1900, windupMs: 1000, radius: 7, len: 7, mult: 1.7, cooldownMs: 6000 },
    { id: "wind_gale", name: "พัดโบกพายุ", anim: "gale", animMs: 2200, windupMs: 1200, radius: 6, shape: "cone", angle: 120, mult: 1.4, cooldownMs: 12000, knock: 4, stunIfWallMs: 1500 },
    { id: "wind_tornado", name: "พายุหมุนไล่ล่า", anim: "tornado", animMs: 2000, windupMs: 1000, radius: 1, reach: 10, shape: "tornado", count: 3, mult: 0.6, cooldownMs: 18000, tornadoMs: 6000, speed: 1.6, airborneMs: 1000 },
    { id: "wind_vortex", name: "วังวนดูดกลืน", anim: "tornado", animMs: 2900, windupMs: 2000, radius: 3, reach: 10, pullRate: 2.2, mult: 2.2, cooldownMs: 22000 },
  ],
  // นางพญาหิมวันต์ (บอสเกาะน้ำแข็งทิพย์ · boss_skills.json แพ็ก heaven10 2026-11-26): mult = dmgPct/100 · windupMs = telegraphMs · ท่า 9 เฟรม 110ms
  himavanta_frost_queen: [
    { id: "frost_slash", name: "ฟันพระขรรค์หิมะ", anim: "attack", animMs: 1900, windupMs: 1000, radius: 5, shape: "cone", angle: 90, mult: 1.7, cooldownMs: 6000 },
    { id: "frost_wave", name: "คลื่นหนามน้ำแข็ง", anim: "wave", animMs: 2100, windupMs: 1000, radius: 1, reach: 9, len: 9, shape: "farline", mult: 1.6, cooldownMs: 12000, slowPct: 40, slowMs: 3000 },
    { id: "frost_floor", name: "ปฐพีเยือกแข็ง", anim: "blizzard", animMs: 2200, windupMs: 1200, radius: 3, reach: 8, shape: "rand", count: 4, mult: 0, cooldownMs: 16000, burnMs: 8000, burnMul: 0.4, iceFloor: true },
    { id: "frost_statue", name: "สาปรูปปั้นน้ำแข็ง", anim: "blizzard", animMs: 3400, windupMs: 3000, radius: 0, reach: 9, shape: "mark", count: 2, mult: 1, cooldownMs: 20000, statueMs: 3000, statueHits: 5 },
  ],
  // พญานาคราชเจ็ดเศียรธารทอง (บอสภูผาน้ำตกทอง · boss_skills.json แพ็ก heaven11 2026-11-26): mult = dmgPct/100 · windupMs = telegraphMs · ท่า 9 เฟรม 110ms
  seven_head_naga_king: [
    { id: "naga_tail", name: "ฟาดหางทองคำ", anim: "attack", animMs: 1900, windupMs: 1000, radius: 5, shape: "cone", angle: 100, mult: 1.8, cooldownMs: 6000 },
    { id: "naga_venom", name: "พิษเจ็ดเศียร", anim: "venom", animMs: 2000, windupMs: 900, radius: 1, reach: 10, shape: "venom", count: 7, spread: 120, rangeMin: 4, rangeMax: 7.5, mult: 1.3, cooldownMs: 12000, burnMs: 6000, burnMul: 0.3 },
    { id: "naga_flood", name: "ธารทองท่วมลาน", anim: "flood", animMs: 3600, windupMs: 1400, radius: 16, reach: 12, shape: "lanes", lanes: [{ ys: [-6.4, -0.8, 4.8], dir: 1 }, { ys: [-3.6, 2, 7.4], dir: -1 }], laneH: 2.3, laneW: 16, hits: 2, hitGapMs: 1900, knock: 4, mult: 1.5, cooldownMs: 16000 },
    { id: "naga_bind", name: "นาคพันธนาการ", anim: "flood", animMs: 2400, windupMs: 2000, radius: 0, reach: 9, shape: "mark", count: 2, mult: 2.2, cooldownMs: 20000, markRootMs: 2500 },
  ],
};

/** ลำดับวนท่า (ไม่มี = สุ่มจากท่าที่พร้อม) · ท่าที่ยังติดคูลดาวน์/เป้าไม่อยู่ในระยะ = ข้ามไปท่าถัดไป */
export const MOB_SKILL_LOOP: Record<string, readonly string[]> = { golden_giant_guardian: ["smash", "spin", "rain", "roots", "smash", "leap"], thotsakan_flame_king: ["slash", "flurry", "disc", "rain", "slash", "flurry"], ramasun_storm_lord: ["cleave", "throw", "chain", "cleave", "prison", "throw"], rahu_eclipse_lord: ["rahu_claw", "crystal_rain", "eclipse_vortex", "rahu_claw", "devour", "crystal_rain"], phraphai_wind_god: ["wind_spear", "wind_gale", "wind_tornado", "wind_spear", "wind_vortex", "wind_gale"], himavanta_frost_queen: ["frost_slash", "frost_wave", "frost_floor", "frost_slash", "frost_statue", "frost_wave"], seven_head_naga_king: ["naga_tail", "naga_venom", "naga_flood", "naga_tail", "naga_bind", "naga_venom"] };
/** ร่างคลั่ง: เลือดเหลือไม่เกิน hpPct% ครั้งเดียวต่อชีวิต · ATK ×atkMul · ความเร็วตี ×aspdMul · คูลดาวน์สกิล ×cdMul · ออร่าค้างจนตาย */
export const MOB_RAGE: Record<string, { hpPct: number; name: string; anim: string; atkMul: number; aspdMul: number; cdMul: number }> = {
  golden_giant_guardian: { hpPct: 30, name: "ร่างคลั่งพิทักษ์พฤกษ์", anim: "roar", atkMul: 1.3, aspdMul: 1.2, cdMul: 0.7 },
  thotsakan_flame_king: { hpPct: 30, name: "ร่างทศพักตร์คลั่ง", anim: "roar", atkMul: 1.35, aspdMul: 1, cdMul: 0.7 },   // + เดินทิ้งรอยไฟ (ภาพเท่านั้น)
  ramasun_storm_lord: { hpPct: 30, name: "เทพอสูรพายุคลั่ง", anim: "storm", atkMul: 1.35, aspdMul: 1, cdMul: 0.7 },   // + ฟ้าผ่าสุ่มทั้งลาน (MOB_RAGE_STRIKE)
  rahu_eclipse_lord: { hpPct: 30, name: "จันทร์เลือดคราส", anim: "devour", atkMul: 1.35, aspdMul: 1, cdMul: 0.7 },   // ออร่าจันทร์เลือดค้างจนตาย (ภาพ)
  phraphai_wind_god: { hpPct: 30, name: "เทพวายุพิโรธ", anim: "gale", atkMul: 1.35, aspdMul: 1, cdMul: 0.7 },   // + ลมพัดทั้งลาน (MOB_RAGE_WIND)
  himavanta_frost_queen: { hpPct: 30, name: "พายุหิมะหิมวันต์", anim: "blizzard", atkMul: 1.35, aspdMul: 1, cdMul: 0.7 },   // + ลูกเห็บสุ่ม (MOB_RAGE_STRIKE)
  seven_head_naga_king: { hpPct: 30, name: "ทองหลอมถล่มฟ้า", anim: "flood", atkMul: 1.35, aspdMul: 1, cdMul: 0.7 },   // + น้ำพุทองสุ่ม (MOB_RAGE_STRIKE)
};
/** ร่างคลั่ง: ฟ้าผ่าสุ่ม count จุดทุก everyMs (เตือน warnMs · วงรัศมี radius · ตัวคูณ ATK mult) จนตาย · จุดแรก ๆ ลงที่ผู้เล่น */
export const MOB_RAGE_STRIKE: Record<string, { everyMs: number; count: number; warnMs: number; radius: number; mult: number; skill?: string }> = {   // skill = id ข้อความ (สี/ภาพฝั่ง client · ไม่ใส่ = rage_bolt)
  ramasun_storm_lord: { everyMs: 3000, count: 3, warnMs: 1000, radius: 1, mult: 1 },
  himavanta_frost_queen: { everyMs: 4000, count: 4, warnMs: 1000, radius: 1, mult: 1.2, skill: "hail_bolt" },   // ลูกเห็บตก 4 จุดทุก 4 วิ
  seven_head_naga_king: { everyMs: 4000, count: 4, warnMs: 1000, radius: 1, mult: 1.2, skill: "gold_bolt" },   // น้ำพุทองพุ่ง 4 จุดทุก 4 วิ
};
/** ร่างคลั่ง: ลมพัดทั้งลาน ดันผู้เล่นในระยะ reach ไป 1 ช่องทุก everyMs (0.8 ช่อง/วิ = 1250) · เปลี่ยนทิศ (8 ทิศสุ่ม) ทุก changeMs · จนตาย */
export const MOB_RAGE_WIND: Record<string, { everyMs: number; changeMs: number; reach: number }> = {
  phraphai_wind_god: { everyMs: 1250, changeMs: 5000, reach: 14 },
};
/** เรียกลูกน้อง: เลือดเหลือไม่เกิน hpPct% ครั้งเดียวต่อชีวิต · เตือน windupMs (วงตรงจุดเกิด) แล้วเกิด type count ตัว (minion: ไม่ให้ EXP/ของ · บอสตาย = หายไป) */
export const MOB_SUMMON: Record<string, { hpPct: number; name: string; anim: string; type: string; count: number; windupMs: number }> = {
  thotsakan_flame_king: { hpPct: 60, name: "เรียกพลยักษ์", anim: "roar", type: "flame_soldier_minion", count: 4, windupMs: 2000 },
  ramasun_storm_lord: { hpPct: 50, name: "เมฆพายุแยกร่าง", anim: "storm", type: "rain_cloud_minion", count: 4, windupMs: 2000 },
  rahu_eclipse_lord: { hpPct: 50, name: "เงาราหูแยกร่าง", anim: "crystalrain", type: "six_arm_minion", count: 4, windupMs: 2000 },
  phraphai_wind_god: { hpPct: 50, name: "ม้าลมแยกร่าง", anim: "tornado", type: "wind_garuda_minion", count: 4, windupMs: 2000 },
  himavanta_frost_queen: { hpPct: 50, name: "เทียนหิมะแยกร่าง", anim: "blizzard", type: "ice_candle_minion", count: 4, windupMs: 2000 },
  seven_head_naga_king: { hpPct: 50, name: "เรียกนาคบริวาร", anim: "flood", type: "black_naga_minion", count: 4, windupMs: 2000 },
};

/** ร่ายครั้งแรกหลังโดนตีกี่ ms (ให้ผู้เล่นมีเวลาตั้งตัว) */
export const MOB_SKILL_FIRST_MS = 3000;
/** ระยะที่บอสเริ่มร่ายได้ = รัศมีวงที่ใหญ่สุดของบอส (ช่อง) */
export const mobSkillReach = (type: string): number => Math.max(0, ...(MOB_SKILLS[type] ?? []).map((s) => s.reach ?? s.radius));
/** วงพื้นที่ของสกิล (ระยะแบบสี่เหลี่ยม) */
export interface SkillArea { x: number; y: number; r: number }
/** ผู้เล่นที่ (px,py) โดนกรวยจาก (x,y) ทาง (dx,dy) ระยะ range องศาเปิด angle ไหม (ยืนทับบอส = โดน) */
export const inSkillCone = (x: number, y: number, dx: number, dy: number, range: number, angle: number, px: number, py: number): boolean => {
  const vx = px - x, vy = py - y;
  if (!vx && !vy) return true;
  if (Math.max(Math.abs(vx), Math.abs(vy)) > range) return false;
  if (!dx && !dy) dy = 1;
  const cos = (vx * dx + vy * dy) / (Math.hypot(vx, vy) * Math.hypot(dx, dy));
  return cos >= Math.cos(((angle / 2) * Math.PI) / 180) - 1e-9;
};

/** ช่องที่สกิลเส้นโดน: จาก (x,y) พุ่งผ่านจุดเป้า (x+dx, y+dy) ยาว len ช่อง (เส้นตรงไม่จำกัด 8 ทิศ · ยืนเฉียงแบบม้าหมากรุกก็โดน) · เป้าทับตัวบอส = ลงใต้ */
export const mobSkillLine = (x: number, y: number, dx: number, dy: number, len: number): { x: number; y: number }[] => {
  if (!dx && !dy) dy = 1;
  const n = Math.max(Math.abs(dx), Math.abs(dy));
  return Array.from({ length: len }, (_, i) => ({ x: x + Math.round((dx * (i + 1)) / n), y: y + Math.round((dy * (i + 1)) / n) }));
};
