// โหลดภาพจากแผ่นรวม (atlas · tools/pack_atlases.py) แทนไฟล์เดี่ยวหลายร้อยไฟล์ (ผู้ใช้สั่ง 2026-10-25 ลดคำขอตอนเข้าเกม)
// ใช้แทน scene.load.image(key, url): ไฟล์อยู่ในแผ่นรวม = โหลดแผ่นนั้นครั้งเดียว แล้วตัดเป็น texture ชื่อเดิม (key เดิม) ทีละชิ้นตอนแผ่นโหลดเสร็จ
// โค้ดที่ใช้ texture ต่อ (recolor/ท่าเดิน/ภาพทับอุปกรณ์) ไม่ต้องแก้ · ไฟล์ที่ไม่อยู่ในแผ่นรวม = โหลดแยกเหมือนเดิม
// ตัดด้วย drawImage 1:1 (ไม่ย่อ/ขยาย) พิกเซลตรงกับไฟล์เดิม · แผ่นรวมเก็บไว้จนเรียก releaseAtlases (ภาพท่าทีหลังยังตัดจากแผ่นที่โหลดแล้วได้)
import type Phaser from "phaser";
import INDEX from "./atlas/index.json";

type Entry = [string, number, number, number, number];
const IDX = INDEX as unknown as { atlases: Record<string, { v: string }>; files: Record<string, Entry> };
const texKey = (name: string) => `atlas_${name}`;
const pending = new WeakMap<Phaser.Scene, Map<string, { key: string; e: Entry }[]>>();

function cut(scene: Phaser.Scene, key: string, e: Entry) {
  if (scene.textures.exists(key)) return;
  const [name, x, y, w, h] = e;
  const src = scene.textures.get(texKey(name)).getSourceImage() as HTMLImageElement;
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  c.getContext("2d")!.drawImage(src, x, y, w, h, 0, 0, w, h);
  scene.textures.addImage(key, c as unknown as HTMLImageElement);   // ภาพนิ่งที่ไม่แก้ภายหลัง (แบบ addLookTex)
}

/** แทน scene.load.image(key, url) · url แบบที่เกมใช้อยู่ (ไม่มี / นำหน้า เช่น "sprites/base-male/south.png") */
export function packedImage(scene: Phaser.Scene, key: string, url: string): void {
  if (scene.textures.exists(key)) return;
  const e = IDX.files[url.replace(/^\//, "").split("?")[0]];
  if (!e) { scene.load.image(key, url); return; }
  const name = e[0];
  if (scene.textures.exists(texKey(name))) { cut(scene, key, e); return; }
  let byName = pending.get(scene);
  if (!byName) pending.set(scene, (byName = new Map()));
  let q = byName.get(name);
  if (!q) {
    byName.set(name, (q = []));
    const list = q;
    scene.load.once(`filecomplete-image-${texKey(name)}`, () => { byName!.delete(name); for (const w of list) cut(scene, w.key, w.e); });
    scene.load.image(texKey(name), `atlas/${name}.png?v=${IDX.atlases[name]?.v ?? ""}`);
  }
  q.push({ key, e });
}

/** มีในแผ่นรวมไหม (ไว้ตัดสินว่าต้องรอโหลดหรือมี texture แล้ว) */
export const inAtlas = (url: string): boolean => !!IDX.files[url.replace(/^\//, "").split("?")[0]];

/** คืนหน่วยความจำแผ่นรวม (ตัดชิ้นที่ต้องใช้ไปหมดแล้ว) · ภาพที่ตัดแล้วยังอยู่ · ต้องใช้ชิ้นใหม่ทีหลัง = โหลดแผ่นใหม่ (มีแคช) */
export function releaseAtlases(scene: Phaser.Scene, prefix = ""): void {
  for (const name of Object.keys(IDX.atlases)) if (name.startsWith(prefix) && !pending.get(scene)?.has(name) && scene.textures.exists(texKey(name))) scene.textures.remove(texKey(name));
}
