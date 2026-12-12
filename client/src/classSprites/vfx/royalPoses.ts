// ท่าสกิลนักปืนของคอสตูมพระนเรศวร (แพ็ก costume_gunner_royal · ผู้ใช้สั่ง 2026-11-08 · ต้นฉบับ art/costume/royal/anim_map.json)
// เล่นอนิเมชันจริงจากแผ่นคอสตูม (ช่อง 68) แทนแถบท่านิ่ง 14 ช่องของนักปืน · ตรรกะตาม ANIM() ใน reference_demo ของแพ็ก
//   ลำดับ: ท่าเฉพาะสกิล (PER: ชุด → สกิล → poseKey|* → ท่า) → กติกาทั่วไป (ยิงรัว G_* สลับเร็ว = RAPID · BR_A = BARR · BR_A2 เดี่ยว = THROW · SN_E ต่อจาก SN_A = SN_FIRE)
// ตารางสร้างจาก anim_map.json ห้ามแก้ตัวเลขด้วยมือ
interface Km { r: number; a: number; b: number; fps: number; loop?: 1 }
const KM: Readonly<Record<string, Km>> = {"G_A":{"r":42,"a":1,"b":4,"fps":18},"G_A2":{"r":42,"a":1,"b":5,"fps":18},"G_B":{"r":42,"a":1,"b":4,"fps":18},"RAPID":{"r":48,"a":1,"b":8,"fps":18,"loop":1},"G_C":{"r":7,"a":4,"b":7,"fps":18},"G_D":{"r":48,"a":1,"b":8,"fps":16},"SN_L":{"r":24,"a":1,"b":3,"fps":14},"SN_A":{"r":24,"a":3,"b":6,"fps":8},"SN_R":{"r":34,"a":2,"b":6,"fps":18},"SN_FIRE":{"r":34,"a":2,"b":8,"fps":16},"SN_E":{"r":23,"a":1,"b":8,"fps":14},"BR_L":{"r":8,"a":1,"b":4,"fps":16},"THROW":{"r":8,"a":1,"b":8,"fps":16},"BARR":{"r":13,"a":1,"b":8,"fps":12,"loop":1},"BR_E":{"r":39,"a":2,"b":8,"fps":14},"IDLE":{"r":16,"a":0,"b":8,"fps":8,"loop":1},"HIP25":{"r":25,"a":2,"b":8,"fps":16,"loop":1},"CHG26":{"r":26,"a":1,"b":8,"fps":12},"HIP21":{"r":21,"a":1,"b":8,"fps":18,"loop":1},"SHOT21":{"r":21,"a":1,"b":8,"fps":16},"BUTT11":{"r":11,"a":1,"b":8,"fps":16},"RELOAD6":{"r":6,"a":1,"b":8,"fps":10},"KH34":{"r":34,"a":1,"b":8,"fps":10},"AIM42":{"r":42,"a":1,"b":8,"fps":8},"KNEEL28":{"r":28,"a":1,"b":8,"fps":12},"RAISE8S":{"r":8,"a":1,"b":8,"fps":7},"TWOHAND":{"r":50,"a":1,"b":8,"fps":16,"loop":1},"LONG":{"r":51,"a":1,"b":8,"fps":7},"LONGS":{"r":51,"a":1,"b":8,"fps":4.5},"BRACE":{"r":52,"a":1,"b":8,"fps":10},"TRAP":{"r":53,"a":1,"b":8,"fps":12},"SALUTE":{"r":54,"a":1,"b":8,"fps":8},"THROW2":{"r":55,"a":1,"b":8,"fps":14},"BUTTSHOT":{"r":56,"a":1,"b":8,"fps":12},"TWIRL":{"r":57,"a":1,"b":8,"fps":9},"TWOHAND3":{"r":50,"a":1,"b":8,"fps":10},"KH34F":{"r":34,"a":1,"b":8,"fps":11},"BRACE11":{"r":52,"a":1,"b":8,"fps":11},"LONG7":{"r":51,"a":1,"b":8,"fps":7}};
const PER: Readonly<Record<string, Record<string, Record<string, string>>>> = {"v1":{"rapid":{"G_A":"HIP25","G_A2":"HIP25","G_B":"G_B","G_C":"G_C","G_D":"BR_E"}},"hawk":{"armor":{"*":"CHG26"},"head":{"*":"LONG"},"last":{"*":"LONGS"},"rapid":{"*":"TWOHAND"},"fork":{"*":"KH34"},"focus":{"*":"SALUTE"}},"bull":{"barrage":{"G_A2":"HIP25","G_D":"G_D"},"gatling":{"G_A2":"BARR","G_B":"BARR","G_C":"BARR","G_D":"BR_E"},"napalm":{"*":"BRACE"},"quake":{"BR_A":"RAISE8S","BR_A2":"BARR"},"bullshot":{"*":"SHOT21"},"shock":{"*":"BUTTSHOT"},"turret":{"*":"TWIRL"}},"cobra":{"mine":{"*":"TRAP"},"smoke":{"*":"THROW2"},"snare":{"*":"KNEEL28"},"fog":{"*":"AIM42"},"chain":{"*":"RAISE8S"},"venom":{"*":"SHOT21"},"support":{"*":"RELOAD6"}},"v1n":{"rapid":{"SN_L":"TWOHAND3","SN_A":"TWOHAND3","SN_R":"TWOHAND3","SN_E":"BR_E"},"pierce":{"*":"KH34F"},"scatter":{"*":"BRACE11"},"hawk":{"*":"SALUTE"}},"v2":{"lance":{"*":"CHG26"},"lock":{"*":"LONG7"},"fury":{"*":"TWIRL"}}};
const G = ["G_A", "G_A2", "G_B", "G_C"];

/** ชุดท่าเฉพาะตามชนิดเอฟเฟกต์ของเกม (KIND ใน skillVfx.ts) · g_ = V1 ชุดปัจจุบัน (v1n) · g2_ = V2 · d2_hawk/bull/cobra_ = สายเหยี่ยว/กระทิง/งูเห่า */
export const royalSet = (kind: string): string | null =>
  kind.startsWith("g_") ? "v1n" : kind.startsWith("g2_") ? "v2" : kind.startsWith("d2_hawk_") ? "hawk" : kind.startsWith("d2_bull_") ? "bull" : kind.startsWith("d2_cobra_") ? "cobra" : null;

/** ตัวเล่นท่าต่อการใช้สกิล 1 ครั้ง (สถานะเหมือน ANIM() ในแพ็ก) · คืน [แถว, เฟรม] */
export class RoyalPoser {
  private ak: string | null = null; private at = 0; private pk: string | null = null; private pk2: string | null = null; private chg = 0; private clk = 0;
  private per: Record<string, Record<string, string>> | null;
  constructor(kind: string) { const s = royalSet(kind); this.per = s ? PER[s] ?? null : null; }
  frame(poseKey: string | undefined, skill: string | undefined, dt: number): [row: number, col: number] {
    this.clk += dt;
    const key = poseKey ?? "IDLE";
    let fast = false;
    if (key !== this.pk) { fast = this.clk - this.chg < 0.13; this.pk2 = this.pk; this.pk = key; this.chg = this.clk; }
    let id = key;
    const P = skill && this.per ? this.per[skill] : undefined;
    if (P && (P["*"] || P[key])) id = P["*"] || P[key];
    else if (G.includes(key) && (this.ak === "RAPID" || (fast && G.includes(this.pk2 ?? "")))) id = "RAPID";
    else if (key === "BR_A" || (key === "BR_A2" && this.ak === "BARR")) id = "BARR";
    else if (key === "BR_A2") id = "THROW";
    else if (key === "SN_E" && (this.ak === "SN_A" || this.ak === "SN_FIRE")) id = "SN_FIRE";
    if (!KM[id]) id = "IDLE";
    if (id !== this.ak) { this.ak = id; this.at = 0; } else this.at += dt;
    const m = KM[id], n = m.b - m.a + 1;
    let f = Math.floor(this.at * m.fps);
    f = m.loop ? f % n : Math.min(f, n - 1);
    return [m.r, m.a + f];
  }
}
