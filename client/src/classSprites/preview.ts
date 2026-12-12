// หน้าทดสอบสไปรต์รายอาชีพ (dev เท่านั้น: vite แล้วเปิด /class-sprite-preview.html?class=1) — ใช้ GameScene จริง + Net ปลอม (ป้อนข้อความ server เอง)
// ?class=1 เปิดสไปรต์อาชีพ (ไม่ใส่ = ระบบเดิม) · tools/browser_test_class_sprites.mjs ขับหน้านี้ผ่าน window.__t
import Phaser from "phaser";
import { GameScene } from "../GameScene";
import type { Net } from "../net";
import { classEnabled } from "../ui/classFlag";
import { rangedEnabled } from "../ui/rangedFlag";
import type { ClientMsg, EntityState, ServerMsg } from "../../../shared/protocol";
import type { ClassId } from "../../../shared/classConfig";

const sent: ClientMsg[] = [];
let handler: ((m: ServerMsg) => void) | null = null;
const queue: ServerMsg[] = [];
const net = {
  listen(h: (m: ServerMsg) => void) { handler = h; for (const m of queue.splice(0)) h(m); },
  send(m: ClientMsg) { sent.push(m); },
  requeue(m: ServerMsg) { queue.push(m); },   // welcome ของแมพอื่น: ฉากวาปแล้วรับข้อความนี้อีกครั้ง (เหมือน net.ts)
  close() {},
} as unknown as Net;

const scene = new GameScene(net, "ban-pak-ao");
const push = (m: ServerMsg) => { if (handler) handler(m); else queue.push(m); };

const player = (id: string, name: string, x: number, y: number, cls?: ClassId, gender: "male" | "female" = "male"): EntityState => ({
  id, kind: "player", name, x, y, hp: 100, maxHp: 100, moveMs: 220, path: [], look: { gender, hair: "black", eyes: "grey" }, ...(cls ? { cls } : {}),
});
const stats = (cls?: ClassId | null) => ({
  level: 12, exp: 0, expNeed: 100, hp: 100, maxHp: 100, sp: 50, maxSp: 50, money: 0, points: 0,
  base: { str: 5, agi: 5, vit: 5, int: 5, dex: 5, luk: 5 }, bonus: { str: 0, agi: 0, vit: 0, int: 0, dex: 0, luk: 0 }, equip: {},
  derived: {} as never, ...(cls !== undefined ? { cls } : {}),
}) as never;

const q = new URLSearchParams(location.search);
(async () => {
  if (classEnabled(location.search)) {
    const { loadClassHost } = await import("./host");
    scene.classHost = await loadClassHost();
    if (scene.classHost && q.get("fx") === "1") scene.buffVfx = await import("./buffVfx").then((m) => m.createBuffVfx(scene, (id) => scene.vfxView(id)));   // ?fx=1: เอฟเฟกต์สกิล/บัฟ (ทดสอบตัวหญิง)
  }
  if (rangedEnabled(location.search)) scene.ranged = await import("../ranged/rangedFx").then((m) => m.createRangedFx(scene));
  new Phaser.Game({
    type: Phaser.AUTO, parent: "game", width: innerWidth, height: innerHeight, pixelArt: true, backgroundColor: "#1c2a1c",
    scale: { mode: Phaser.Scale.RESIZE }, scene: [scene],
  });
  const api = {
    scene, sent, push, player, stats,
    cell(id: string) { const v = (scene as never as { views: Map<string, { c: { x: number; y: number } }> }).views.get(id); return v ? { x: v.c.x, y: v.c.y } : null; },
    view(id: string) { return (scene as never as { views: Map<string, Record<string, unknown>> }).views.get(id) ?? null; },
    /** สถานะภาพของผู้เล่น: ท่าที่เล่นอยู่ / เฟรม / กลับภาพ / texture / มีสไปรต์อาชีพไหม */
    info(id: string) {
      const v = api.view(id) as unknown as { body: Phaser.GameObjects.Sprite; cls: { cls: string; busy: boolean } | null; clsWant: string | null; topY: number; dir: string } | null;
      if (!v) return null;
      const a = v.body.anims;
      return { cls: v.cls?.cls ?? null, want: v.clsWant, busy: v.cls?.busy ?? false, anim: a.currentAnim?.key ?? null, frame: a.currentFrame?.index ?? null, flip: v.body.flipX, tex: v.body.texture.key, dir: v.dir, topY: v.topY, visible: v.body.visible };
    },
    /** บันทึกชื่อท่าที่เริ่มเล่นของผู้เล่น id (เรียงตามเวลา) + จังหวะ (ms จาก performance.now) */
    rec(id: string) {
      const v = api.view(id) as unknown as { body: Phaser.GameObjects.Sprite };
      const log: { key: string; t: number; flip: boolean }[] = [];
      v.body.on(Phaser.Animations.Events.ANIMATION_START, (a: Phaser.Animations.Animation) => log.push({ key: a.key, t: Math.round(performance.now()), flip: v.body.flipX }));
      return log;
    },
    /** ป้อนข้อความตามเวลาที่กำหนดในหน้าเอง (ms จากตอนเรียก) — ไม่ผ่านการสื่อสารกับเทสต์ จึงไม่มีความหน่วง */
    plan(items: [number, ServerMsg][]) { for (const [ms, m] of items) setTimeout(() => push(m), ms); },
    /** นับครั้งที่ดาเมจขึ้น (impact) พร้อมเวลา */
    spyDamage() {
      const log: { t: number; dmg: number }[] = [];
      const sc = scene as unknown as { floatDamage: (...a: unknown[]) => void };
      const orig = sc.floatDamage.bind(scene);
      sc.floatDamage = (dst: unknown, dmg: unknown, ...rest: unknown[]) => { log.push({ t: Math.round(performance.now()), dmg: dmg as number }); return orig(dst, dmg, ...rest); };
      return log;
    },
    get ready() { return !!scene.sys && scene.sys.settings.status === Phaser.Scenes.RUNNING; },
  };
  (window as never as { __t: unknown }).__t = api;
  void q;
})();
