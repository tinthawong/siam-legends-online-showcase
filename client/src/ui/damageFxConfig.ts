// ค่าตั้งของเลขดาเมจ/คริติคอล (ข้อมูลล้วน ไม่แตะ Phaser · ทดสอบด้วย node: tools/test_damage_fx.ts) — ตรงกับตาราง TY ในไฟล์ดีไซน์ crit_fx.html (ผู้ใช้ 2026-10-16)
export type NumKind = "hit" | "crit" | "mega" | "magic" | "hurt" | "hurtcrit" | "heal" | "miss";

/** คริติคอลตั้งแต่ค่านี้ขึ้นไป = "คริสุดยอด" (ดาวทอง) — ปรับได้ */
export const MEGA_CRIT_MIN = 100_000;

export type Stops = readonly (readonly [number, string])[];
interface Burst { outer: Stops; inner: Stops; edge: string; n: number; sc: number; sy: number; is: number; rays?: boolean }
interface Def {
  fs: number; fill: Stops; so: string; si?: string; dur: number; prefix?: string; text?: string;
  shake?: number; flash?: string; stk?: Stops; spark?: string; bst?: Burst;
}
const OUT: Record<string, Stops> = {
  bR: [[0, "#ffb04a"], [0.4, "#ff4a22"], [0.8, "#c8161a"], [1, "#7c0b10"]], bR2: [[0, "#fff0a0"], [0.5, "#ffa63a"], [1, "#ff4a22"]],
  bG: [[0, "#fff2a8"], [0.4, "#ffc02a"], [0.8, "#e0701a"], [1, "#a43a08"]], bG2: [[0, "#ffffff"], [0.5, "#fff0a0"], [1, "#ffd24a"]],
  bB: [[0, "#d8f0ff"], [0.35, "#6aa8ff"], [0.8, "#3a46d0"], [1, "#1a1a78"]], bB2: [[0, "#ffffff"], [0.5, "#cfe6ff"], [1, "#8fb4ff"]],
  bD: [[0, "#ff6a4a"], [0.35, "#b01820"], [0.8, "#5a0a10"], [1, "#1a0206"]], bD2: [[0, "#ff9a7a"], [0.5, "#d02a2a"], [1, "#7a1018"]],
};
const STK: Record<string, Stops> = {
  gold: [[0, "rgba(255,200,40,0)"], [0.22, "rgba(255,200,40,.9)"], [0.5, "#fffbe0"], [0.78, "rgba(255,200,40,.9)"], [1, "rgba(255,200,40,0)"]],
  blue: [[0, "rgba(122,208,255,0)"], [0.22, "rgba(138,216,255,.9)"], [0.5, "#f2fcff"], [0.78, "rgba(138,216,255,.9)"], [1, "rgba(122,208,255,0)"]],
  red: [[0, "rgba(255,90,58,0)"], [0.22, "rgba(255,90,58,.85)"], [0.5, "#ffd0a8"], [0.78, "rgba(255,90,58,.85)"], [1, "rgba(255,90,58,0)"]],
};
export const TY: Record<NumKind, Def> = {
  hit: { fs: 30, fill: [[0, "#fff"], [1, "#dcdcdc"]], so: "#1a1a1a", dur: 950 },
  crit: { fs: 44, fill: [[0, "#fff"], [0.55, "#fff4d6"], [1, "#ffd27a"]], so: "#4a0608", si: "#ff4a2a", dur: 1500, shake: 5, flash: "rgba(255,205,130,.25)", stk: STK.gold, spark: "#ffd45a",
    bst: { outer: OUT.bR, inner: OUT.bR2, edge: "#6a0a0e", n: 13, sc: 1, sy: 1, is: 0.62 } },
  mega: { fs: 58, fill: [[0, "#fffbd0"], [0.5, "#ffd93a"], [1, "#ff9a18"]], so: "#4a1c00", si: "#ffb21e", dur: 2000, shake: 11, flash: "rgba(255,240,170,.42)", stk: STK.gold, spark: "#fff2a0",
    bst: { outer: OUT.bG, inner: OUT.bG2, edge: "#8a3a00", n: 17, sc: 1.12, sy: 1.05, is: 0.66, rays: true } },
  magic: { fs: 44, fill: [[0, "#fff"], [0.5, "#e0efff"], [1, "#a9c8ff"]], so: "#0f1a66", si: "#5a8cff", dur: 1500, shake: 4, flash: "rgba(150,190,255,.28)", stk: STK.blue, spark: "#cfe6ff",
    bst: { outer: OUT.bB, inner: OUT.bB2, edge: "#10105a", n: 12, sc: 1, sy: 1, is: 0.6 } },
  hurt: { fs: 32, fill: [[0, "#ffd6cc"], [0.5, "#ff7766"], [1, "#e23a2c"]], so: "#2a0505", dur: 1000 },
  hurtcrit: { fs: 44, fill: [[0, "#fff0ee"], [0.5, "#ff8a7a"], [1, "#ff3b30"]], so: "#14000a", si: "#ff3b30", dur: 1500, shake: 7, flash: "rgba(255,0,0,.22)", stk: STK.red, spark: "#ff7a5a",
    bst: { outer: OUT.bD, inner: OUT.bD2, edge: "#0a0004", n: 11, sc: 0.98, sy: 1, is: 0.6 } },
  heal: { fs: 34, fill: [[0, "#f4ffe0"], [0.5, "#a8f08a"], [1, "#43c85e"]], so: "#0d3a1a", dur: 1100, prefix: "+" },
  miss: { fs: 26, fill: [[0, "#f4f4f4"], [1, "#99a0a8"]], so: "#262a30", dur: 950, text: "MISS" },
};
export const NUM_KINDS = Object.keys(TY) as NumKind[];
/** ชนิดตัวเลขของฮิตหนึ่งครั้ง (ฟังก์ชันล้วน ทดสอบได้): mine = ผู้ตีคือเรา · magic = ผู้ตีเป็นสายเวท */
export function damageKind(o: { victimPlayer: boolean; crit: boolean; magic?: boolean; value: number; mine: boolean }): NumKind {
  if (o.victimPlayer) return o.crit ? "hurtcrit" : "hurt";
  if (!o.crit) return "hit";
  if (!o.mine) return "crit";   // ผู้เล่นอื่นคริ: ใช้ชนิดคริธรรมดา (ตัวเลือกเงียบ ไม่มีจอสั่น/แฟลช ผู้เรียกกำหนด quiet)
  if (o.value >= MEGA_CRIT_MIN) return "mega";
  return o.magic ? "magic" : "crit";
}

