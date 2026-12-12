// เลขดาเมจแบบ "แผ่นตัวอักษรสำเร็จรูป": วาดตัวเลข/ลูกศรแต่ละตัวลงแคนวาสแค่ครั้งเดียวต่อสไตล์ (สี/ขนาด) แล้วต่อเป็นเลขด้วยภาพเล็ก ๆ (Phaser Image · ส่งการ์ดจอเป็นก้อนเดียว)
// เดิมเลขทุกตัวเป็น Phaser Text = ทุกครั้งที่เลขขึ้นต้องวาดข้อความ+ขอบ+เงาลงแคนวาสใหม่แล้วอัปโหลดเป็นเท็กซ์เจอร์ใหม่ (หนักบนมือถือ เลขขึ้นรัว ๆ แล้วเฟรมตก)
// หน้าตาเหมือนเดิม: ขอบเข้ม + เงาใต้ขอบ · มีเพดานจำนวนเลขที่ลอยพร้อมกัน (มือถือ/ประหยัดเครื่อง 20 ของเรา / 6 ของคนอื่น · คอม 48 / 16)
import Phaser from "phaser";
import { textRes } from "./textCrisp";
import { lowGfx } from "./liteMode";

const CHARS = "0123456789!▲▼×%+.,-";

export interface GlyphStyle { font: string; px: number; color: string; stroke: string; strokePx: number; shadowY: number; weight?: string }
interface Atlas { key: string; res: number; adv: Record<string, number>; pad: number; h: number }
const atlases = new Map<string, Atlas>();

function atlasFor(scene: Phaser.Scene, st: GlyphStyle): Atlas | null {
  const res = textRes(scene), key = `ngl|${st.font}|${st.weight ?? "700"}|${st.px}|${st.color}|${st.stroke}|${st.strokePx}|${st.shadowY}|${res}`;
  const cached = atlases.get(key);
  if (cached && scene.textures.exists(cached.key)) return cached;
  try {
    const pad = Math.ceil(st.strokePx + st.shadowY + 2), h = Math.ceil(st.px * 1.35) + pad * 2;
    const meas = document.createElement("canvas").getContext("2d");
    if (!meas) return null;
    const font = `${st.weight ?? "700"} ${st.px}px ${st.font}`;
    meas.font = font;
    const adv: Record<string, number> = {};
    let total = 0;
    for (const ch of CHARS) { adv[ch] = Math.ceil(meas.measureText(ch).width); total += adv[ch] + pad * 2; }
    const tex = scene.textures.createCanvas(key, Math.ceil(total * res), Math.ceil(h * res));
    if (!tex) return null;
    const ctx = tex.getContext();
    ctx.scale(res, res);
    ctx.font = font; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
    let x = 0;
    for (const ch of CHARS) {
      const cx = x + pad, cy = h / 2;
      ctx.lineWidth = st.strokePx * 2; ctx.strokeStyle = st.stroke;
      ctx.shadowColor = "#000"; ctx.shadowOffsetX = 0; ctx.shadowOffsetY = st.shadowY * res; ctx.shadowBlur = 0;   // เงาเฉพาะขอบ (เหมือนเดิม)
      ctx.strokeText(ch, cx, cy);
      ctx.shadowColor = "transparent"; ctx.shadowOffsetY = 0;
      ctx.fillStyle = st.color; ctx.fillText(ch, cx, cy);
      tex.add(ch, 0, Math.floor(x * res), 0, Math.ceil((adv[ch] + pad * 2) * res), Math.ceil(h * res));
      x += adv[ch] + pad * 2;
    }
    tex.refresh();
    tex.setFilter(Phaser.Textures.FilterMode.LINEAR);
    const a: Atlas = { key, res, adv, pad, h };
    atlases.set(key, a);
    return a;
  } catch { return null; }
}

/** สร้างเลข/สัญลักษณ์ 1 ชุดจากแผ่นตัวอักษร · ตำแหน่ง (0,0) = ซ้าย-กลางแนวตั้งของชุดอักษร · คืน null = ใช้ไม่ได้ (ให้ผู้เรียกถอยกลับไปใช้ Text เดิม) */
export function glyphRun(scene: Phaser.Scene, text: string, st: GlyphStyle): { box: Phaser.GameObjects.Container; width: number } | null {
  if (![...text].every((c) => CHARS.includes(c))) return null;
  const a = atlasFor(scene, st);
  if (!a) return null;
  const box = scene.add.container(0, 0);
  let x = 0;
  for (const ch of text) {
    const im = scene.add.image(x - a.pad, 0, a.key, ch).setOrigin(0, 0.5).setScale(1 / a.res);
    box.add(im);
    x += a.adv[ch];
  }
  return { box, width: x };
}

// ---------- เพดานจำนวนเลขที่ลอยพร้อมกัน ----------
const live = { mine: 0, other: 0 };
const coarse = () => { try { return matchMedia("(pointer: coarse)").matches; } catch { return false; } };
/** เพดาน [ของเรา, ของคนอื่น] · มือถือ/โหมดประหยัด = ต่ำ */
export const numberCaps = (): [number, number] => (lowGfx() || coarse() ? [20, 6] : [48, 16]);
/** ขอที่ให้เลขใหม่ 1 ตัว: คืนฟังก์ชันคืนที่ (เรียกตอนเลขหาย) หรือ null = เต็ม (ข้ามเลขนี้) · critical = ได้เกินเพดานอีก 50% */
export function reserveNumber(other: boolean, critical = false): (() => void) | null {
  const caps = numberCaps(), k: "mine" | "other" = other ? "other" : "mine";
  const cap = caps[other ? 1 : 0] * (critical ? 1.5 : 1);
  if (live[k] >= cap) return null;
  live[k]++;
  let done = false;
  return () => { if (!done) { done = true; live[k] = Math.max(0, live[k] - 1); } };
}
