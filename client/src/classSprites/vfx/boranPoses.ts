// ท่าสกิลนักมวยของคอสตูมนักมวยโบราณ (แพ็ก costume_muay_boran · ผู้ใช้สั่ง 2026-11-08 · ต้นฉบับ art/costume/boran/anim_map.json)
// 1) สกิลชุดเก่าที่ใช้แถบท่านิ่ง (V1 หมัดรัว/จันทร์เสี้ยว/เข่าลอย): เล่นอนิเมชันจากแผ่นคอสตูม · หา id: per_skill[ชุด][สกิล]['*'|poseKey] → alias[poseKey] → poseKey → A (ยืน)
//    id เดิมต่อเนื่อง = เล่นต่อไม่รีเซ็ต (CH0→CH1→CH2 = CHG) · ไม่ loop = ค้างเฟรม b
// 2) สกิลชุดใหม่ที่ใช้แผ่นท่าหลายแถว (V2 ชุด C / V3 พยัคฆ์ ลมปราณ คชสาร · fx.poseRC): แถวในแผ่นท่า = แถวของแผ่นต้นแบบตามตาราง ROWS
//    → แผ่นคอสตูมแถวเดียวกัน (52 เข่า → 21 · 56 ศอก → 3) เฟรม = round(f×8/(N−1)) (ต้นแบบแถวนั้นมี N เฟรม · คอสตูม 9)
// ตารางท่าสร้างจาก anim_map.json ห้ามแก้ตัวเลขด้วยมือ
interface Km { r: number; a: number; b: number; fps: number; loop?: 1 }
const KM: Readonly<Record<string, Km>> = {"A":{"r":32,"a":0,"b":8,"fps":8,"loop":1},"B":{"r":3,"a":2,"b":6,"fps":20},"C":{"r":49,"a":2,"b":6,"fps":20},"D":{"r":59,"a":1,"b":6,"fps":18},"E":{"r":14,"a":1,"b":6,"fps":16},"F":{"r":20,"a":1,"b":6,"fps":16},"CHG":{"r":46,"a":2,"b":8,"fps":10,"loop":1},"LUNGE":{"r":40,"a":1,"b":8,"fps":14},"DOWN":{"r":19,"a":1,"b":8,"fps":12},"E2":{"r":22,"a":1,"b":6,"fps":12},"FKNEE":{"r":21,"a":1,"b":8,"fps":6.5},"KL":{"r":58,"a":1,"b":6,"fps":14},"GUARD":{"r":4,"a":1,"b":6,"fps":12},"WAI":{"r":13,"a":1,"b":8,"fps":10},"GIANT":{"r":42,"a":1,"b":8,"fps":9},"RUSH":{"r":38,"a":1,"b":8,"fps":16,"loop":1},"FKNEE_V1":{"r":21,"a":1,"b":8,"fps":5}};
const ALIAS: Readonly<Record<string, string>> = {"CH0":"CHG","CH1":"CHG","CH2":"CHG","L1":"LUNGE","L2":"LUNGE","L3":"LUNGE","L4":"LUNGE","D1":"DOWN","D2":"DOWN","K_A":"FKNEE","K_AIR":"FKNEE","K_AIR2":"FKNEE","K_LAND":"FKNEE","K_L":"KL","K_G":"GUARD"};
const PER: Readonly<Record<string, Record<string, Record<string, string>>>> = {"v1":{"rapid":{"B":"RUSH","C":"RUSH"},"giant":{"L1":"GIANT","L2":"GIANT","L3":"GIANT","L4":"GIANT"},"knee":{"K_A":"FKNEE_V1","K_L":"FKNEE_V1","K_AIR":"FKNEE_V1","K_AIR2":"FKNEE_V1","K_LAND":"FKNEE_V1"}},"v2":{"rage":{"*":"WAI"},"sun":{"L3":"GIANT","E":"GIANT"}},"elephant":{"rage":{"*":"WAI"}}};

/** แผ่นท่าหลายแถวของนักมวย (CLASSES ใน skillVfx.ts) → [แถวต้นแบบ, จำนวนเฟรมต้นแบบ] ต่อแถว (ตรงกับ tools/build_tiger_poses.py) */
export const BORAN_SHEET_ROWS: Readonly<Record<string, readonly [number, number][]>> = {
  muayV: [[22, 7], [14, 7], [16, 7], [52, 11], [56, 7], [42, 9], [59, 7], [13, 9]],
  muayK3: [[22, 7], [47, 9], [59, 7], [42, 9], [14, 7], [16, 7], [13, 9], [46, 7], [38, 9], [37, 7], [40, 7], [44, 7], [1, 9], [2, 9], [10, 9], [52, 11], [58, 7]],
  muayT: [[38, 9], [10, 9], [1, 9], [40, 7], [5, 9], [16, 7], [13, 9], [22, 7]],
  muayC: [[3, 7], [16, 7], [59, 7], [47, 9], [40, 7], [58, 7], [13, 9], [22, 7]],
  muayK: [[42, 9], [37, 7], [16, 7], [47, 9], [1, 9], [59, 7], [13, 9], [22, 7]],
};
const REMAP: Readonly<Record<number, number>> = { 52: 21, 56: 3 };
/** แถว/เฟรมของแผ่นต้นแบบ → แถว/เฟรมในแผ่นคอสตูม */
export const boranCell = (srcRow: number, n: number, f: number): [row: number, col: number] =>
  [REMAP[srcRow] ?? srcRow, Math.max(0, Math.min(8, Math.round((f * 8) / Math.max(1, n - 1))))];

const setOf = (kind: string): string | null => (kind === "rapid" || kind === "giant" || kind === "knee" ? "v1" : null);

/** ตัวเล่นท่าต่อการใช้สกิล 1 ครั้ง (สกิลแถบท่านิ่ง) · คืน [แถว, เฟรม] ในแผ่นคอสตูม */
export class BoranPoser {
  private ak: string | null = null; private at = 0;
  private per: Record<string, Record<string, string>> | null;
  constructor(kind: string) { const s = setOf(kind); this.per = s ? PER[s] ?? null : null; }
  frame(poseKey: string | undefined, skill: string | undefined, dt: number): [row: number, col: number] {
    const key = poseKey ?? "A";
    const P = skill && this.per ? this.per[skill] : undefined;
    let id = (P && (P["*"] || P[key])) || ALIAS[key] || key;
    if (!KM[id]) id = "A";
    if (id !== this.ak) { this.ak = id; this.at = 0; } else this.at += dt;
    const m = KM[id], n = m.b - m.a + 1;
    let f = Math.floor(this.at * m.fps);
    f = m.loop ? f % n : Math.min(f, n - 1);
    return [m.r, m.a + f];
  }
}
