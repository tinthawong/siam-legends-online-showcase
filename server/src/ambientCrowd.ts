// ตัวละครประกอบฉาก (ค่าตั้งใน shared/ambientBots.ts): ห้องแมพถือ AmbientCrowd 1 ตัว · ตัวละครไม่อยู่ใน MapRoom.players (ระบบที่วนผู้เล่นจึงไม่เห็น)
// เดินเล่นแบบผู้เล่น: server หาเส้นทาง (A* เดียวกับผู้เล่น) แล้วส่ง move ครั้งเดียว client เดินตามเอง · ยืนพัก 3–15 วิ · หันหน้า/หันหามอนใกล้ ๆ บ้าง (ไม่ตี)
// ไม่ตีมอน ไม่เก็บของ ไม่ดึงมอน ไม่แชท ไม่บันทึก D1 · ห้องไม่มีผู้เล่นจริง = ล้างทิ้ง (MapRoom.stopLoop) ไม่กิน CPU
import { AMBIENT_IDLE_MS, AMBIENT_TICK_MS, seeded, type AmbientSpec } from "../../shared/ambientBots";
import { DUMMY_MOB, type GameMap } from "../../shared/map";
import { pathTo, nearestWalkable, type Cell } from "../../shared/pathfind";
import { PLAYER_MOVE_MS, cheb, stepMs } from "../../shared/constants";
import { MOBS, derive } from "../../shared/game";
import { CLASS_ACTIVE } from "../../shared/classConfig";
import { GACHA_WINGS } from "../../shared/wingGacha";
import type { EntityState, ServerMsg } from "../../shared/protocol";

export interface AmbientBot {
  id: string; name: string; spec: AmbientSpec;
  x: number; y: number; hp: number; maxHp: number; moveMs: number; path: Cell[]; nextStepAt: number;
  idleUntil: number;
  /** กรอบที่เดินเล่น (มอนโซน/รอบ NPC) */
  home: { x0: number; y0: number; x1: number; y1: number };
  wing?: string;
  rnd: () => number;
}

export interface AmbientHost {
  map: GameMap;
  broadcast(msg: ServerMsg): void;
  /** มอนที่ยังมีชีวิต (อ่านอย่างเดียว · ใช้หันหน้าหามอน) */
  mobs(): Iterable<{ x: number; y: number; alive: boolean }>;
  /** ชื่อตัวละครจริงที่ชนกับรายการนี้ (ตัวพิมพ์เล็ก) · ล้ม = throw */
  takenNames(names: string[]): Promise<Set<string>>;
  hasPlayers(): boolean;
}

/** ปีกกาชาขั้นต่ำสุดที่ไม่ใช่ของจำกัด (ประดับตัวเลเวลสูงบางตัว) */
const PLAIN_WINGS = GACHA_WINGS.filter((w) => !w.limited).sort((a, b) => a.tier - b.tier).filter((w, _i, a) => w.tier === a[0]?.tier).map((w) => w.kind);
const MAX_PATH = 40;
const RETRY_MS = 60_000;

export class AmbientCrowd {
  private bots = new Map<string, AmbientBot>();
  private names: Map<string, string> | null = null;   // spec.id → ชื่อที่ใช้ (ไม่ชนตัวละครจริง) · หาครั้งเดียวต่ออายุห้อง
  private pending = false;
  private failAt = -Infinity;
  private nextAt = 0;
  private anchors: Cell[] | null = null;
  constructor(private host: AmbientHost, private specs: readonly AmbientSpec[]) {}

  get size(): number { return this.bots.size; }
  get(id: string): AmbientBot | undefined { return this.bots.get(id); }
  all(): IterableIterator<AmbientBot> { return this.bots.values(); }

  view(b: AmbientBot): EntityState {
    return {
      id: b.id, kind: "player", name: b.name, x: b.x, y: b.y, hp: b.hp, maxHp: b.maxHp, moveMs: b.moveMs, path: b.path,
      look: b.spec.look,
      cls: CLASS_ACTIVE && b.spec.cls ? b.spec.cls : undefined,
      rb: b.spec.rb || undefined,
      wing: b.wing,
    };
  }
  views(): EntityState[] { return [...this.bots.values()].map((b) => this.view(b)); }

  /** มีผู้เล่นจริงเข้าห้อง: สร้างตัวละคร (ชื่อรู้แล้ว = ทันที ก่อน welcome) · ยังไม่รู้ = ถามฐานครั้งเดียว แล้วส่ง spawn ให้คนที่อยู่ */
  wake(now = Date.now()): void {
    if (this.bots.size || !this.specs.length) return;
    if (this.names) { this.spawnAll(now, false); return; }
    if (this.pending || now - this.failAt < RETRY_MS) return;
    this.pending = true;
    const all = this.specs.flatMap((s) => s.names);
    void this.host.takenNames(all).then((taken) => {
      const m = new Map<string, string>();
      for (const s of this.specs) { const n = s.names.find((x) => !taken.has(x.toLowerCase())); if (n) m.set(s.id, n); }   // ชนทุกชื่อ = ไม่สร้างตัวนั้น
      this.names = m;
      if (this.host.hasPlayers() && !this.bots.size) this.spawnAll(Date.now(), true);
    }).catch((e) => { this.failAt = Date.now(); console.warn("[ambient] ตรวจชื่อไม่สำเร็จ ยังไม่สร้างตัวละครประกอบฉาก", this.host.map.id, e instanceof Error ? e.message : String(e)); })
      .finally(() => { this.pending = false; });
  }

  /** ห้องว่าง: ลบทิ้งทั้งหมด (ไม่มีใครเห็น ไม่ต้องส่ง despawn) · ชื่อที่ตรวจแล้วจำไว้ */
  clear(): void { this.bots.clear(); }

  private homeOf(s: AmbientSpec, r: () => number): AmbientBot["home"] {
    const map = this.host.map;
    if (s.town) {
      const a = this.anchorsOf(), c = a[Math.floor(r() * a.length)];
      return { x0: c.x - 4, y0: c.y - 3, x1: c.x + 4, y1: c.y + 3 };
    }
    const zs = Object.entries(map.zones).filter(([k]) => k !== DUMMY_MOB && !MOBS[k]?.boss).map(([, z]) => z);
    const z0 = zs.length ? zs[Math.floor(r() * zs.length)] : null;
    const z = z0?.parts?.length ? z0.parts[Math.floor(r() * z0.parts.length)] : z0;
    if (z) return { x0: z.x0 - 2, y0: z.y0 - 2, x1: z.x1 + 2, y1: z.y1 + 2 };
    const sp = map.spawn;
    return { x0: sp.x - 10, y0: sp.y - 8, x1: sp.x + 10, y1: sp.y + 8 };
  }
  /** จุดที่คนชอบยืนในเมือง: หน้า NPC + จุดเกิด (ลานกลาง) */
  private anchorsOf(): Cell[] {
    if (this.anchors) return this.anchors;
    const map = this.host.map, out: Cell[] = [{ ...map.spawn }];
    for (const p of Object.values(map.npcPos)) out.push({ x: p.x, y: p.y + 1 });
    return (this.anchors = out);
  }
  /** ช่องเดินได้ในกรอบ (ไม่ใช่ทางออกแมพ) · ไม่เจอ = null */
  private cellIn(h: AmbientBot["home"], r: () => number): Cell | null {
    const map = this.host.map;
    for (let i = 0; i < 30; i++) {
      const x = h.x0 + Math.floor(r() * (h.x1 - h.x0 + 1)), y = h.y0 + Math.floor(r() * (h.y1 - h.y0 + 1));
      if (map.isWalkable(x, y) && !map.exitAt(x, y)) return { x, y };
    }
    return null;
  }

  private spawnAll(now: number, announce: boolean): void {
    if (!this.names) return;
    const map = this.host.map;
    for (const s of this.specs) {
      const name = this.names.get(s.id);
      if (!name) continue;
      const r = seeded(`ambient-rt:${s.id}:${now}`);   // ตำแหน่ง/จังหวะเปลี่ยนทุกรอบที่ห้องตื่น (หน้าตา/ชื่อคงที่)
      const home = this.homeOf(s, r);
      const c = this.cellIn(home, r) ?? nearestWalkable(map, map.spawn.x, map.spawn.y, 6) ?? map.spawn;
      const st = { str: 5, agi: 5, vit: Math.min(150, 5 + Math.floor(s.level / 3)), int: 5, dex: 5, luk: 5 };
      const hp = derive(Math.min(s.level, 250), st).maxHp;
      const b: AmbientBot = {
        id: s.id, name, spec: s, x: c.x, y: c.y, hp, maxHp: hp, moveMs: PLAYER_MOVE_MS, path: [], nextStepAt: 0,
        idleUntil: now + 500 + Math.floor(r() * 6000), home, rnd: r,
        wing: s.level >= 100 && s.flair < 25 && PLAIN_WINGS.length ? PLAIN_WINGS[s.flair % PLAIN_WINGS.length] : undefined,
      };
      this.bots.set(b.id, b);
      if (announce) this.host.broadcast({ t: "spawn", e: this.view(b) });
    }
  }

  /** เรียกจาก tick ของห้อง (ทุก 100 ms) · ทำงานจริงทุก AMBIENT_TICK_MS */
  tick(now: number): void {
    if (!this.bots.size || now < this.nextAt) return;
    this.nextAt = now + AMBIENT_TICK_MS;
    for (const b of this.bots.values()) {
      this.advance(b, now);
      if (b.path.length || now < b.idleUntil) continue;
      this.decide(b, now);
    }
  }

  private advance(b: AmbientBot, now: number): void {
    while (b.path.length && now >= b.nextStepAt) {
      const c = b.path.shift()!;
      b.x = c.x; b.y = c.y;
      if (b.path.length) b.nextStepAt += stepMs(b.path[0].x - b.x, b.path[0].y - b.y, b.moveMs);
    }
  }

  private setPath(b: AmbientBot, path: Cell[], now: number): void {
    b.path = path;
    b.nextStepAt = now + stepMs(path[0].x - b.x, path[0].y - b.y, b.moveMs);
    this.host.broadcast({ t: "move", id: b.id, from: { x: b.x, y: b.y }, path, moveMs: b.moveMs });
    let ms = 0, px = b.x, py = b.y;
    for (const c of path) { ms += stepMs(c.x - px, c.y - py, b.moveMs); px = c.x; py = c.y; }
    const [lo, hi] = AMBIENT_IDLE_MS;
    b.idleUntil = now + ms + lo + Math.floor(b.rnd() * (hi - lo));
  }

  /** ก้าวเดียวไปทาง (dx,dy) = หันหน้า */
  private turn(b: AmbientBot, dx: number, dy: number, now: number): boolean {
    const map = this.host.map, x = b.x + Math.sign(dx), y = b.y + Math.sign(dy);
    if ((x === b.x && y === b.y) || !map.isWalkable(x, y) || map.exitAt(x, y)) return false;
    if (x !== b.x && y !== b.y && (!map.isWalkable(x, b.y) || !map.isWalkable(b.x, y))) return false;
    this.setPath(b, [{ x, y }], now);
    return true;
  }

  private decide(b: AmbientBot, now: number): void {
    const r = b.rnd, k = r();
    if (k < 0.15 && this.turn(b, Math.floor(r() * 3) - 1, Math.floor(r() * 3) - 1, now)) return;   // หันไปมา
    if (!b.spec.town && k < 0.3) {   // หันหามอนใกล้ ๆ (ดูเหมือนกำลังเล็ง · ไม่ตี)
      let best: { x: number; y: number } | null = null, bd = 7;
      for (const m of this.host.mobs()) { if (!m.alive) continue; const d = cheb(m.x, m.y, b.x, b.y); if (d < bd && d > 1) { bd = d; best = m; } }
      if (best && this.turn(b, best.x - b.x, best.y - b.y, now)) return;
    }
    const map = this.host.map;
    const near = r() < 0.6;   // ส่วนใหญ่เดินใกล้ ๆ ตัว · บางทีข้ามไปอีกฝั่งของกรอบ
    const box = near ? { x0: Math.max(b.home.x0, b.x - 8), y0: Math.max(b.home.y0, b.y - 6), x1: Math.min(b.home.x1, b.x + 8), y1: Math.min(b.home.y1, b.y + 6) } : b.home;
    if (b.spec.town && r() < 0.25) { const a = this.anchorsOf(), c = a[Math.floor(r() * a.length)]; b.home = { x0: c.x - 4, y0: c.y - 3, x1: c.x + 4, y1: c.y + 3 }; }   // เมือง: ย้ายไปแถว NPC อื่นบ้าง
    const dst = box.x0 <= box.x1 && box.y0 <= box.y1 ? this.cellIn(box, r) : this.cellIn(b.home, r);
    const path = dst && cheb(dst.x, dst.y, b.x, b.y) > 0 ? pathTo(map, b.x, b.y, dst.x, dst.y) : null;
    const ok = path && path.length && !path.some((c) => map.exitAt(c.x, c.y));
    if (ok) { this.setPath(b, path.slice(0, MAX_PATH), now); return; }
    b.idleUntil = now + 1000 + Math.floor(r() * 3000);   // ไปไม่ได้ = ยืนรอแล้วลองใหม่
  }
}
