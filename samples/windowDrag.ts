export const canMulti = (): boolean => innerWidth >= 1000 && matchMedia("(pointer: fine)").matches;

export const windowDragEnabled = (): boolean => {
  try { return new URLSearchParams(location.search).get("drag") !== "0" && canMulti(); } catch { return false; }
};

export interface DragWindow { el: HTMLElement; id: string; target?: () => HTMLElement | null }

const KEY = "winpos";
const Z_BASE = 6, Z_LEVELS = 4;
const EDGE = 80;
const INTERACTIVE = "button, input, select, textarea, a, label, canvas, [data-nodrag], .scroll";
const read = (): Record<string, [number, number]> => { try { return JSON.parse(localStorage.getItem(KEY) ?? "{}") ?? {}; } catch { return {}; } };
const write = (m: Record<string, [number, number]>) => { try { localStorage.setItem(KEY, JSON.stringify(m)); } catch { return; } };

export function enableWindowDrag(wins: DragWindow[], enabled: () => boolean = windowDragEnabled): { front(id: string): void } {
  const order: string[] = [];
  const pos = new Map<string, [number, number]>(Object.entries(read()));
  const targetOf = (w: DragWindow) => w.target?.() ?? w.el;
  const apply = (w: DragWindow) => { const t = targetOf(w), p = pos.get(w.id); t.style.translate = enabled() && p ? `${p[0]}px ${p[1]}px` : ""; };
  const restack = () => {
    order.forEach((id, i) => {
      const w = wins.find((x) => x.id === id);
      if (w) w.el.style.zIndex = String(Z_BASE + Math.max(0, i - (order.length - Z_LEVELS)));
    });
  };
  const front = (id: string) => { const i = order.indexOf(id); if (i >= 0) order.splice(i, 1); order.push(id); restack(); };
  const baseRect = (t: HTMLElement) => {
    const prev = t.style.translate; t.style.translate = "0px 0px";
    const r = t.getBoundingClientRect(); t.style.translate = prev;
    return r;
  };
  const bound = (r: DOMRect, x: number, y: number): [number, number] => [
    Math.min(Math.max(x, EDGE - (r.left + r.width)), innerWidth - EDGE - r.left),
    Math.min(Math.max(y, -r.top), innerHeight - EDGE - r.top),
  ];

  const clamp = (w: DragWindow) => {
    const t = targetOf(w), p = pos.get(w.id); if (!p) return;
    const [x, y] = bound(baseRect(t), p[0], p[1]);
    if (x !== p[0] || y !== p[1]) { pos.set(w.id, [x, y]); apply(w); }
  };

  for (const w of wins) {
    apply(w);
    w.el.addEventListener("pointerdown", (e) => {
      if (!enabled() || e.button !== 0) return;
      front(w.id);
      const tg = e.target as HTMLElement;
      if (tg.closest(INTERACTIVE)) return;
      const t = targetOf(w); if (!t.contains(tg) && t !== tg) return;
      const [bx, by] = pos.get(w.id) ?? [0, 0], sx = e.clientX, sy = e.clientY;
      let moving = false;
      const r0 = baseRect(t);
      const move = (ev: PointerEvent) => {
        const dx = ev.clientX - sx, dy = ev.clientY - sy;
        if (!moving && Math.hypot(dx, dy) < 4) return;
        moving = true; ev.preventDefault();
        const [x, y] = bound(r0, bx + dx, by + dy);
        pos.set(w.id, [x, y]); t.style.translate = `${x}px ${y}px`;
      };
      const up = () => {
        removeEventListener("pointermove", move, true); removeEventListener("pointerup", up, true); removeEventListener("pointercancel", up, true);
        if (moving) { const o = read(); o[w.id] = pos.get(w.id)!; write(o); }
      };
      addEventListener("pointermove", move, true); addEventListener("pointerup", up, true); addEventListener("pointercancel", up, true);
    }, true);
    new MutationObserver(() => {
      if (w.el.hidden) {
        const i = order.indexOf(w.id);
        if (i >= 0) { order.splice(i, 1); restack(); }
        w.el.style.zIndex = "";
      } else {
        front(w.id);
        requestAnimationFrame(() => { apply(w); clamp(w); });
      }
    }).observe(w.el, { attributes: true, attributeFilter: ["hidden"] });
  }
  addEventListener("resize", () => { for (const w of wins) if (!w.el.hidden) clamp(w); });
  return { front };
}
