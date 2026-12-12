// ไอคอนดีบัฟ (ภาพจากผู้ใช้ 2026-10-19 ตัดด้วย tools/import_debuff_icons.py) → client/public/ui/status/<ชนิด>-{32,64}.png
// ชื่อชนิดตรงกับ server: statusFx (stun/slow/poison/armor_break) · elementFx (frozen/burn/lava) · aura = ออร่าธาตุ (สำรองไว้ ยังไม่ใช้ — ออร่าบนมอนแสดงลูกแก้วธาตุแยกรายธาตุ)
import Phaser from "phaser";

export const STATUS_ICON_KINDS = ["stun", "slow", "poison", "armor_break", "frozen", "burn", "lava", "aura"] as const;
const HAS = new Set<string>(STATUS_ICON_KINDS);

export const hasStatusIcon = (k: string): boolean => HAS.has(k);
export const statusIconUrl = (k: string): string | null => (HAS.has(k) ? `/ui/status/${k}-64.png` : null);
export const statusIconKey = (k: string): string => `status_ic_${k}`;

/** โหลดไอคอนทั้งชุดเข้า scene ครั้งเดียว (กรองแบบ LINEAR — ย่อ 64 → ~16 px บนจอไม่ให้แตกเป็นขั้น) */
export function loadStatusIcons(scene: Phaser.Scene): void {
  const need = STATUS_ICON_KINDS.filter((k) => !scene.textures.exists(statusIconKey(k)));
  if (!need.length) return;
  for (const k of need) scene.load.image(statusIconKey(k), statusIconUrl(k)!);
  scene.load.on(Phaser.Loader.Events.FILE_COMPLETE, (key: string) => {
    if (key.startsWith("status_ic_")) scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.LINEAR);
  });
  if (!scene.load.isLoading()) scene.load.start();
}

/** texture ของชนิดนี้พร้อมใช้หรือยัง (ยังโหลดไม่เสร็จ = null → ใช้ป้ายข้อความไปก่อน) */
export const statusIconReady = (scene: Phaser.Scene, k: string): string | null => {
  const key = statusIconKey(k);
  return HAS.has(k) && scene.textures.exists(key) ? key : null;
};
