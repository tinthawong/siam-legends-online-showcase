// ศึกชิงเมือง: ป้ายเจ้าเมืองในเมืองหลัก (nakhon-suwan) · ภาพ ui/siege/hud/city_sign.webp 711×536 (ย่อครึ่งจากแพ็ก ประหยัดหน่วยความจำ) ข้อความกลาง y 0.56
// ชื่อกิลด์เจ้าเมืองมาจากฝั่ง UI: ฟัง DOM event "gs-owner" (detail { name: string | null }) · เข้าเมือง = ส่ง "gs-need-owner" ให้ UI ขอ gs_get
// ป้ายเป็นของตกแต่ง ไม่ขวางทาง เรียงความลึกกับตัวละครตามฐาน y
import Phaser from "phaser";

export const CITY_SIGN_MAP = "nakhon-suwan";
const KEY = "gs_city_sign";
const W = 711, H = 536;
const SIGN_X = 1000, SIGN_Y = 470;   // ลานกลางเมืองฝั่งขวาของวงลายกลางลาน (จุดเกิด 752,496) · พื้นโล่ง ไม่ทับ NPC
const SCALE = 0.32;                   // ราว 228×172 px ในโลก
const TEXT_Y = 0.56;                  // กลางป้ายแดง (สัดส่วนของภาพ)
const TEXT_MAX_W = 0.66;              // ความกว้างข้อความไม่เกินป้ายแดง (สัดส่วนของภาพ)
const TEXT_PX = 96;                   // วาดตัวใหญ่แล้วย่อลง = คมตอนซูม
let lastOwner: string | null | undefined, lastAt = 0;   // จำชื่อล่าสุดไว้ (เข้าเมืองครั้งหน้าขึ้นทันที · ขอใหม่ไม่ถี่กว่า 5 นาที)

export function mountCitySign(scene: Phaser.Scene, q: string): void {
  let img: Phaser.GameObjects.Image | null = null, txt: Phaser.GameObjects.Text | null = null, dead = false;
  const render = () => {
    if (dead || !txt || !txt.active) return;
    txt.setText(lastOwner ? `กิลด์ ${lastOwner}` : "ยังไม่มีเจ้าเมือง");
    const maxW = W * SCALE * TEXT_MAX_W, base = (H * SCALE * 0.1) / TEXT_PX;   // ความสูงตัวอักษรราว 10% ของป้าย
    txt.setScale(Math.min(base, maxW / Math.max(1, txt.width)));
  };
  const build = () => {
    if (dead || !scene.sys.isActive() || !scene.textures.exists(KEY)) return;
    img = scene.add.image(SIGN_X, SIGN_Y, KEY).setOrigin(0.5, 1).setScale(SCALE).setDepth(SIGN_Y);
    const ty = SIGN_Y - H * SCALE + H * SCALE * TEXT_Y;
    txt = scene.add.text(SIGN_X, ty, "", { fontFamily: 'Sarabun, Kanit, "Noto Sans Thai", sans-serif', fontSize: `${TEXT_PX}px`, fontStyle: "800", color: "#ffe9a8", stroke: "#3a0a06", strokeThickness: 14 }).setOrigin(0.5, 0.5).setDepth(SIGN_Y + 0.1);
    render();
  };
  const onOwner = (e: Event) => {
    const n = (e as CustomEvent<{ name?: string | null } | null>).detail?.name;
    lastOwner = typeof n === "string" && n.trim() ? n.trim() : null; lastAt = Date.now();
    render();
  };
  document.addEventListener("gs-owner", onOwner);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { dead = true; document.removeEventListener("gs-owner", onOwner); img = null; txt = null; });
  if (scene.textures.exists(KEY)) build();
  else {
    scene.load.image(KEY, `ui/siege/hud/city_sign.webp${q}`);
    scene.load.once(Phaser.Loader.Events.COMPLETE, build);
    if (!scene.load.isLoading()) scene.load.start();
  }
  if (lastOwner === undefined || Date.now() - lastAt > 5 * 60_000) document.dispatchEvent(new CustomEvent("gs-need-owner"));   // chat.ts ส่ง gs_owner_get (เบา ไม่สร้างล็อบบี้)
}
